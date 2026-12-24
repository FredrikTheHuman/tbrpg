/** Utstyrskatalogen: alt i docs/UTSTYR.md, med spor, mål, startverdier og norsk tekst til UI. */
import { ANCHORS, ANCHOR_DIRS, MODELL_INFO } from './anchors.ts';
import { ANCHORS_STROM, ANCHOR_DIRS_STROM, MODELL_INFO_STROM } from './anchors-strom.ts';
import { BESTEMT_EKSTRA, lagEkstra, underLampa, VARIANTER_EKSTRA } from './catalog-ekstra.ts';
import { ARK, BESTEMT_FAG, DOTT, lagFag, proppMaal, SKJERM, VARIANTER_FAG } from './catalog-fag.ts';
import { BESTEMT_STROM, ELEKTRODEFORM, KONTAKTER, PAERESTR, STROMUTSTYR, VARIANTER as VARIANTER_STROM } from './catalog-strom.ts';
import { ALLONGE, allongeende, allongelengde } from './kjoling.ts';
import * as P from './profiles.ts';
import { add, ENHET, qInv, qMul, qY, qZ, rot, sub, type Quat } from './geom.ts';
import type { EquipmentDef, EquipmentId, LabObject, ObjId, SlotDef, SlotVerden, Tag, Vec3 } from './types.ts';

// ---------------------------------------------------------------- ankere

for (const k in ANCHORS_STROM) { ANCHORS[k] = { ...ANCHORS_STROM[k], ...ANCHORS[k] }; ANCHOR_DIRS[k] = { ...ANCHOR_DIRS_STROM[k], ...ANCHOR_DIRS[k] }; MODELL_INFO[k] ??= MODELL_INFO_STROM[k]; }

type Ankertabell = Record<string, Record<string, readonly number[]>>;
/** Anker i modellens lokale koordinater (m, underside i y = 0). */
export function anker(modell: string, navn: string): Vec3 {
  const ascii = (s: string) => s.replace(/ø/g, 'o').replace(/æ/g, 'ae').replace(/å/g, 'a');
  const finn = (t: Ankertabell) => { const m = t[modell]; return m && (m[navn] ?? m[ascii(navn)] ?? Object.entries(m).find(([k]) => ascii(k) === ascii(navn))?.[1]); };
  const v = finn(ANCHORS) ?? [0, 0, 0];
  return [v[0], v[1], v[2]];
}

// ---------------------------------------------------------------- mål og plassering

const cm = 0.01;
export const profilAv = (o: LabObject): P.GlassProfile | undefined => {
  const d = utstyr(o.type);
  return d.profil?.(o.storrelse ?? standardStorrelse(d) ?? '');
};
const rBunn = (p: P.GlassProfile) => Math.max(...p.inner.filter((q) => q[1] < p.height * 0.35).map((q) => q[0])) * cm;
/** Radien inni glasset i høyden y, i meter. */
const rInni = (p: P.GlassProfile, y: number): number => { const I = p.inner, h = y / cm; for (let i = 1; i < I.length; i++) if (I[i][1] >= h) { const [a, b] = [I[i - 1], I[i]], t = b[1] > a[1] ? Math.max(0, (h - a[1]) / (b[1] - a[1])) : 1; return (a[0] + (b[0] - a[0]) * t) * cm; } return I[I.length - 1][0] * cm; };
export const rRand = (p: P.GlassProfile) => p.inner[p.inner.length - 1][0] * cm;
/** 3D-modellen til denne tingen. Noen størrelser har sin egen. */
export const modellAv = (o: Pick<LabObject, 'type' | 'storrelse'>): string => { const d = utstyr(o.type); return d.modeller?.[o.storrelse ?? standardStorrelse(d) ?? ''] ?? d.modell ?? d.bygd ?? d.id; };
/** Propp i åpningen, med eller uten glassrør. */
export const erPropp = (o: Pick<LabObject, 'type'>): boolean => o.type === 'gummipropp' || o.type === 'propp';
/** Klemme med fingrer rundt glasset, som kan svinges og settes på skrå. */
export const erFingerklemme = (o: Pick<LabObject, 'type'>): boolean => o.type === 'klemme' || o.type === 'kolbeklemme';
const rYtre = (o: LabObject) => { const p = profilAv(o); return p ? Math.max(...p.outer.map((q) => q[0])) * cm : utstyr(o.type).radius; };
export const hoydeAv = (o: LabObject): number => { const p = profilAv(o), d = utstyr(o.type); return p ? p.height * cm : o.type === 'laboratorieloft' ? (o.state.hoyde as number) : d.modeller?.[o.storrelse ?? ''] ? MODELL_INFO[modellAv(o)].max[1] : d.hoyde; };

/** Punktet på barnet som skal ligge i sporet, i barnets egne koordinater. */
function festepunkt(b: LabObject): Vec3 {
  const m = modellAv(b);
  switch (b.type) {
    case 'termometer': return anker(m, 'kule');
    case 'temperatursensor': case 'phelektrode': case 'konduktivitetsmaler': return anker(m, 'spiss');
    case 'elektrode': case 'elektrodeholder': return anker(m, 'bunn');
    case 'destillasjonsbro': return anker(m, 'kolbe');
    case 'gummipropp': return anker(m, 'bunn');
    case 'trakt': case 'buchnertrakt': return anker(m, 'stilk');
    default: return [0, 0, 0];
  }
}

/** Origo for et barn med vinkel `tilt` når `punkt` på barnet skal havne i `mal` (begge lokale). */
function origo(b: LabObject | undefined, mal: Vec3, punkt: Vec3, tilt: number): Vec3 {
  return sub(mal, rot(qMul(qY(b?.rotY ?? 0), qZ(tilt)), punkt));
}
const omY = (b: LabObject | undefined, v: Vec3): Vec3 => rot(qY(b?.rotY ?? 0), v);

/** Elektrode i isolert, bøyd holder: foten 6 mm over bunnen, spissen opp, og åpningen på røret over den 2 cm over bunnen. Meter. */
export const KROK = { fot: 0.006, apning: 0.02, lengde: 0.1 };
/** Karbonstaven som er støpt fast på ledningen, er kort nok til å stå under vann i et begerglass. */
export const kroklengde = (e: Pick<LabObject, 'storrelse'>): number => (e.storrelse === 'krok' ? 0.055 : KROK.lengde);
/** Avstanden fra midten av glasset til en elektrode som står i krok, med plass til røret over den. */
export function krokX(kar: LabObject, e: LabObject): number {
  const p = profilAv(kar); if (!p) return 0;
  const R = (e.state.krokR as number) ?? 0.009, rb = rBunn(p);
  return Math.max(0, Math.min(Math.max(Math.min(rRand(p), rb) * 0.62, R + 0.002), rb - R - 0.001));
}

/** En flat elektrode som henger bøyd over kanten, settes litt på skrå (rad), så man ser flaten og ikke bare kanten når man står foran benken. */
export const PAA_SKRAA = 0.55;
export const hengerFlat = (e: Pick<LabObject, 'type' | 'storrelse' | 'state'>): boolean => e.type === 'elektrode' && ['strimmel', 'plate'].includes(e.storrelse ?? 'strimmel') && e.state.sub !== 'C';

/** En stav eller et rør som er satt ned i en beholder, lener seg mot kanten. */
/** I den lave krystallisasjonsskåla henger det en kolbe i midten, så føleren står langs veggen. */
const langsVeggen = (o: LabObject, b: LabObject) => o.type === 'glasskar' && o.storrelse === '900' && utstyr(b.type).tags.includes('sonde');
/** Med lokk på isoporkoppen står føleren gjennom hullet midt i lokket. Uten lokk lener den seg mot kanten. */
const gjennomLokket = (o: LabObject, b: LabObject) => o.type === 'kalorimeter' && !!o.state.lokk && utstyr(b.type).tags.includes('sonde');
function lener(o: LabObject, b?: LabObject): number {
  const p = profilAv(o);
  if (!p || !b) return 0;
  if (b.state.krok) return Math.PI;
  const t = utstyr(b.type).tags;
  if (t.includes('elektrode') || t.includes('magnet') || t.includes('flatbunn') || t.includes('papir') || t.includes('plante')) return 0;
  const bp = profilAv(b), rb = bp ? Math.max(...bp.outer.map((q) => q[0])) * cm : 0.004;
  const topp = Math.min(p.height * cm, hoydeAv(b)), y0 = p.inner[0][1] * cm;
  if (topp - y0 < 0.01) return 0;
  if (gjennomLokket(o, b)) return -Math.atan((0.25 * Math.max(0, rBunn(p) - rYtre(b))) / (p.height * cm - y0 - 0.008));
  if (langsVeggen(o, b)) return -Math.atan(Math.max(0, rRand(p) - rb - 0.92 * Math.max(0, rBunn(p) - rb)) / (topp - y0));
  return -Math.atan(Math.max(0, rRand(p) - rb + 0.25 * Math.max(0, rBunn(p) - rb)) / (topp - y0));
}
function nedi(o: LabObject, b?: LabObject): Vec3 {
  const p = profilAv(o), y0 = (p ? p.inner[0][1] : 0.3) * cm;
  if (!p || !b) return [0, y0, 0];
  const t = utstyr(b.type).tags, rb = rYtre(b);
  if (t.includes('magnet')) return [0, y0, 0];
  if (b.state.krok) return origo(b, omY(b, [krokX(o, b), y0 + KROK.fot, 0]), [0, kroklengde(b), 0], Math.PI);
  if (t.includes('elektrode')) return origo(b, omY(b, [Math.min(rRand(p), rBunn(p)) * 0.62, y0 + 0.008, 0]), festepunkt(b), 0);
  if (t.includes('flatbunn')) return b.state._nr > 0 ? omY(b, [Math.max(0, rBunn(p) - rb), y0, 0]) : [0, y0, 0];
  if (t.includes('papir') || t.includes('plante')) return [0, y0 + 0.002, 0];
  const bunn: Vec3 = [(langsVeggen(o, b) ? 0.92 : -0.25) * Math.max(0, rBunn(p) - rb), y0 + (t.includes('sonde') ? 0.008 : 0.001), 0];
  return origo(b, omY(b, bunn), festepunkt(b), lener(o, b));
}

/** Høyden der noe med avsmalnende form setter seg i en åpning med radius r. */
function iMunn(o: LabObject, b?: LabObject): Vec3 {
  const p = profilAv(o), H = p ? p.height * cm : hoydeAv(o);
  if (!b || !p) return [0, H, 0];
  const r = rRand(p);
  if (b.type === 'gummipropp') return sub([0, H - 0.014, 0], festepunkt(b));
  if (b.type === 'propp') return [0, H - proppMaal(2 * r).h / 2, 0];
  if (b.type === 'bomullsdott') return [0, H - DOTT.ned, 0];
  if (b.type === 'reagensror') return [0, H + hoydeAv(b) + 0.001, 0]; // opp ned, munning mot munning
  if (b.type === 'liebigkjoler') return sub([0, H - 0.02, 0], anker('liebigkjoler', 'ut')); // rett opp: tilbakeløp
  if (b.type === 'destillasjonsbro') return sub([0, H, 0], festepunkt(b));
  if (b.type === 'trakt') { // 60°-trakt med stilk: hviler der kjeglen er like vid som halsen
    const topp = anker('trakt', 'munn')[1], R = utstyr('trakt').radius, kjegle = Math.min(topp, (R - 0.004) / Math.tan(Math.PI / 6));
    return [0, H - (topp - kjegle + Math.max(0, r - 0.004) / Math.tan(Math.PI / 6)), 0];
  }
  if (b.type === 'buchnertrakt') return [0, H - 0.05, 0];
  const bp = profilAv(b);
  if (bp) { // skål, digel eller urglass oppå: synker ned til ytterveggen er like vid som kanten
    let y = 0;
    for (const [ro, yo] of [...bp.outer].sort((a, c) => a[1] - c[1])) if (ro * cm < r) y = yo * cm;
    return [0, H - y, 0];
  }
  return [0, H, 0];
}

/** Oversiden av ringen på trefoten, uten trådnett, m. */
const TREFOTRING = 0.209;
/** Oversiden av stativets fotplate, og fotavtrykket dens. */
export const FOTPLATE = 0.0158;
/** Under tuten på byrette, trakt, kjøler osv. Barnet står på underlaget, uansett hvor høyt tuten henger. */
const underTut = (tut: (o: LabObject, v?: SlotVerden, b?: LabObject) => Vec3): SlotDef['pos'] => (o, b, v?: SlotVerden) => {
  if (!v) return [0, 0, 0];
  const w = v.pose(o.id), t = add(w.pos, rot(w.quat, tut(o, v, b)));
  // På en magnetrører er det plata med glasset som skal stå under tuten, ikke midten av apparatet.
  if (b?.type === 'varmeplate') { const d = rot(qY(b.rotY), anker('varmeplate', 'topp')); t[0] -= d[0]; t[2] -= d[2]; }
  if (b && !(erTrakt(o, v) && inntilVeggen(o, b, t, v))) utAvKanten(o, b, t, v);
  return rot(qInv(w.quat), sub([t[0], underlag(o, t, v), t[2]], w.pos));
};
/** Et glass som ville stått halvt på fotplata, flyttes så det står helt på eller helt utenfor, så langt åpningen rekker under tuten. Under en elektrode må det også bli plass til den andre, 2,4 cm unna. */
function utAvKanten(o: LabObject, b: LabObject, t: Vec3, v: SlotVerden): void {
  const p = profilAv(b), st = stativTil(o, v); if (!p || !st) return;
  const w = v.pose(st.id), l = rot(qInv(w.quat), sub(t, w.pos)), m = MODELL_INFO.stativ.max, r = rYtre(b), rom = Math.max(0, rRand(p) - (v.barn?.(o.id).some((x) => x.type === 'elektrode') ? 0.036 : 0.012)), dx = Math.abs(l[0]) - m[0], dz = Math.abs(l[2]) - m[2], ut = dx > 0 || dz > 0;
  const i = dx > dz ? 0 : 2, d = Math.max(dx, dz), mangler = ut ? r + 0.002 - d : r * 0.6 + d; if (mangler <= 0 || mangler > rom + (ut ? 0 : r)) return;
  const s: Vec3 = [0, 0, 0]; s[i] = Math.sign(l[i]) * (ut ? 1 : -1) * Math.min(mangler, rom); const q = rot(w.quat, s); t[0] += q[0]; t[2] += q[2];
}
const stativTil = (o: LabObject, v: SlotVerden): LabObject | undefined => { let st: LabObject | undefined = o; while (st && st.type !== 'stativ') st = st.parent && v.objekt(st.parent.id); return st; };
/** Trakta selv, eller ringen den henger i. */
const erTrakt = (o: LabObject, v: SlotVerden): boolean => o.type === 'trakt' || (o.type === 'stativring' && !!v.barn?.(o.id).some((x) => x.type === 'trakt'));
/** Ytre radius på stilken der den berører glasset. */
export const STILK = 0.0037;
/** Radien glasset har der tuppen av trakta når ned, når veggen er loddrett. null i en kolbe: der drypper det fritt i midten. */
export function veggVed(b: LabObject): number | null {
  const p = profilAv(b); if (!p || p.form) return null; const H = p.height * cm, r = rInni(p, H - 0.012); return Math.abs(rInni(p, H * 0.5) - r) < 0.004 && r > STILK + 0.003 && r < 0.07 ? r : null;
}
/** Glasset under en trakt skyves til siden, så tuppen av stilken berører veggen og filtratet renner stille ned. Helst til høyre eller venstre, der glasset står støtt. */
function inntilVeggen(o: LabObject, b: LabObject, t: Vec3, v: SlotVerden): boolean {
  const R = veggVed(b); if (R === null) return false; const st = stativTil(o, v), w = st && v.pose(st.id), m = MODELL_INFO.stativ.max, r = rYtre(b); let best: Vec3 | null = null, pris = Infinity;
  for (const g of [0, 35, -35, 145, 215, 55, -55, 125, 235, 180]) { // ikke midt i tuten på begerglasset
    const a = (g * Math.PI) / 180, q: Vec3 = [t[0] + (R - STILK) * Math.cos(a), t[1], t[2] + (R - STILK) * Math.sin(a)]; let p = g === 180 ? 0.09 : 0.1 * Math.abs(Math.sin(a));
    if (w) { const l = rot(qInv(w.quat), sub(q, w.pos)), d = Math.max(Math.abs(l[0]) - m[0], Math.abs(l[2]) - m[2]); if (d > -0.6 * r && d < r + 0.001) p += 1 + Math.min(d + 0.6 * r, r - d); }
    if (p < pris - 1e-9) { pris = p; best = q; }
  }
  if (!best || pris >= 1) return false; t[0] = best[0]; t[2] = best[2]; return true;
}
/** Høyden på det som står under kjøleren, med det som eventuelt står oppå det. */
const medOppaa = (b: LabObject, v: SlotVerden): number => hoydeAv(b) + Math.max(0, ...(v.barn?.(b.id) ?? []).filter((x) => x.parent!.slot === 'topp').map((x) => medOppaa(x, v)));
/** Lengden allongen får med glasset b under kjøleren. */
export const allongeTil = (o: LabObject, b: LabObject, v: SlotVerden): number | null => { const p = v.pose(o.id).pos; return allongelengde(o, p[1], underlag(o, p, v) + medOppaa(b, v)); };
function underlag(o: LabObject, punkt: Vec3, v: SlotVerden): number {
  for (let x: LabObject | undefined = o; x; x = x.parent && v.objekt(x.parent.id)) {
    if (x.type !== 'stativ') continue;
    const w = v.pose(x.id), l = rot(qInv(w.quat), sub(punkt, w.pos)), m = MODELL_INFO.stativ;
    return w.pos[1] + (Math.abs(l[0]) < m.max[0] && Math.abs(l[2]) < m.max[2] ? FOTPLATE : 0);
  }
  return 0;
}

// ---------------------------------------------------------------- faste spor

/** Bredden på elektroden avgjør hvilke åpninger den går ned i. */
const SMATT: Tag[] = ['sonde', 'elektrode', 'verktøy', 'magnet', 'papir', 'plante'];
const BAD: Tag[] = ['reagensrør', 'kolbe', 'beholder', 'digel', 'skål'];
const munnSpor = (accepts: Tag[]): SlotDef => ({
  id: 'munn', kind: 'munn', navn: 'i åpningen', accepts, pos: iMunn, tilt: (_o, b) => (b?.type === 'reagensror' ? Math.PI : 0),
  krav: (o, b) => {
    const p = profilAv(o); if (!p) return null;
    const r = rRand(p), n = utstyr(o.type).navn.toLowerCase();
    if (b.type === 'bomullsdott' && r > 0.026) return `Dotten er for liten til åpningen på dette glasset (${n}).`;
    if (erPropp(b) && r > 0.024) return `Proppen er for liten til åpningen på dette glasset (${n}).`;
    if (b.type === 'trakt' && r > utstyr('trakt').radius) return `Åpningen er så vid at trakten faller ned i. Heng trakten i en stativring over glasset (${n}).`;
    if (b.type === 'buchnertrakt' && o.type !== 'sugekolbe') return 'Büchnertrakten må stå i en sugekolbe for at suget skal virke.';
    if (b.type === 'elektrodeholder' && (r < 0.023 || r > 0.05)) return 'Elektrodeholderen passer på begerglass fra 100 til 600 mL.';
    if (b.type === 'liebigkjoler' && !p.joint) return 'Kjøleren har slip og passer bare i en rundkolbe.';
    if (b.type === 'destillasjonsbro' && !p.joint) return 'Destillasjonshodet har slip og passer bare i en rundkolbe.';
    const bp = profilAv(b);
    if (b.type === 'reagensror' && bp && Math.abs(rRand(bp) - r) > 0.002) return 'Rørene må være like vide for å stå munning mot munning.';
    if (bp && Math.max(...bp.outer.map((q) => q[0])) * cm < r) return `${utstyr(b.type).navn} er mindre enn åpningen og faller ned i.`;
    return null;
  },
});
const iSpor: SlotDef = {
  id: 'i', kind: 'i', navn: 'ned i', accepts: SMATT, max: 6, pos: nedi, tilt: lener,
  krav: (o, b) => {
    const p = profilAv(o); if (!p) return null;
    const bredde = b.type === 'elektrode' ? elektrodeBredde(b.state.sub, b.storrelse) * 0.8 : b.type === 'rorermagnet' ? 0.004 : b.type === 'varmespiral' ? 0.015 : 0.005;
    return bredde > rRand(p) ? `${utstyr(b.type).navn} kommer ikke ned i den trange åpningen.` : null;
  },
};
const badSpor: SlotDef = {
  id: 'bad', kind: 'i', navn: 'ned i badet', accepts: BAD, max: 5, pos: nedi, tilt: lener,
  krav: (o, b) => {
    const p = profilAv(o); if (!p) return null;
    return rYtre(b) > rRand(p) - 0.002 ? `${utstyr(b.type).navn} er for vid til å stå nedi.` : null;
  },
};
/** Rør eller målesylinder opp ned i karet. Står det over en elektrode, følger det den. */
const oppsamlingSpor: SlotDef = {
  id: 'oppsamling', kind: 'i', navn: 'opp ned i', accepts: ['måleglass', 'reagensrør'], max: 3,
  tilt: () => Math.PI,
  pos: (o, b, v) => {
    const p = profilAv(o), y = (p ? p.inner[0][1] * cm : 0) + KROK.apning + (b ? hoydeAv(b) : 0.2), e = b?.state.over && v?.objekt(b.state.over as string);
    if (e) { const q = omY(e, [krokX(o, e), 0, 0]); return [q[0], y, q[2]]; }
    const nr = b?.state._nr ?? 0; return [nr ? (nr % 2 ? -0.05 : 0.05) : 0, y, 0];
  },
  krav: (o, b) => {
    if (b.type === 'byrette') return 'Byretta kan ikke snus opp ned i karet.';
    if (b.type === 'malekolbe') return 'Bruk en målesylinder eller et reagensrør til å samle gass.';
    const p = profilAv(o); return p && rYtre(b) > rRand(p) - 0.004 ? `${utstyr(b.type).navn} er for vid til å stå opp ned nedi.` : null;
  },
};
/** Et lite rør inne i en kolbe, så to stoffer kan holdes fra hverandre til proppen er satt i. `veltet` når kolben er tippet: da ligger røret skrått over bunnen. */
/** Den runde enden hviler mot bunnen og veggen, og røret ligger så flatt som veggen på den andre siden tillater. En kolbe smalner oppover. */
function liggestilling(o: LabObject, b: LabObject): { v: number; pos: Vec3 } {
  const p = profilAv(o)!, r = rYtre(b), L = hoydeAv(b) - r, luft = 0.0006, y = p.inner[0][1] * cm + r + luft, x = r + luft - rInni(p, y); let v = 1.54;
  for (; v > 0.1; v -= 0.01) { const s = Math.sin(v), c = Math.cos(v), mx = x + L * s, my = y + L * c; if (mx + r * c < rInni(p, my - r * s) - luft && mx - r * c < rInni(p, my + r * s) - luft) break; }
  return { v, pos: [x - r * Math.sin(v), y - r * Math.cos(v), 0] };
}
const rorSpor: SlotDef = {
  id: 'ror', kind: 'i', navn: 'ned i kolben', accepts: ['reagensrør'], max: 1,
  tilt: (o, b) => (b?.state.veltet ? -liggestilling(o, b).v : lener(o, b)),
  pos: (o, b) => {
    if (!b?.state.veltet) return nedi(o, b);
    const l = liggestilling(o, b); return origo(b, omY(b, l.pos), [0, 0, 0], -l.v);
  },
  krav: (o, b) => {
    const p = profilAv(o)!;
    if (rYtre(b) > rRand(p) - 0.0005) return `${utstyr(b.type).navn} kommer ikke ned i den trange åpningen. Bruk det lille røret på 10 × 75 mm.`;
    return hoydeAv(b) > hoydeAv(o) - p.inner[0][1] * cm - 0.018 ? 'Røret er for langt til at proppen kan settes i kolben. Bruk det lille på 10 × 75 mm.' : null;
  },
};
/** Foliehylsa trekkes på nedenfra, utenpå glasset. */
const hylseSpor: SlotDef = { id: 'hylse', kind: 'på', navn: 'rundt', accepts: ['hylse'], pos: () => [0, 0, 0], krav: (o) => (o.storrelse === '10x75' ? 'Foliehylsa passer til rør på 16 × 160 mm.' : null) };
/** Klypa griper like under kanten, og skaftet peker rett ut. */
const klypeSpor: SlotDef = { id: 'klype', kind: 'på', navn: 'rundt', accepts: ['klype'], pos: (o) => [0, hoydeAv(o) - 0.035 - anker('reagensrorklype', 'kjeft')[1], 0] };
const vid: SlotDef[] = [munnSpor(['propp', 'trakt', 'skål', 'skive', 'bro', 'dott']), iSpor, badSpor, oppsamlingSpor];
const smal: SlotDef[] = [munnSpor(['propp', 'trakt', 'bro', 'kjøler', 'dott']), iSpor, rorSpor];
const underSpor = (tut: (o: LabObject, v?: SlotVerden, b?: LabObject) => Vec3, navn = 'under tuten'): SlotDef =>
  ({ id: 'under', kind: 'under', navn, accepts: ['beholder', 'skål', 'digel', 'varmekilde', 'bad', 'løft'], pos: underTut(tut) });

/** Et ark på fotplata ligger ved siden av stanga, på den siden der glasset står. */
const arkPaaFot = (o: LabObject, _b?: LabObject, v?: SlotVerden): Vec3 => {
  const finn = (id: ObjId): LabObject | undefined => { for (const x of v?.barn?.(id) ?? []) { const g = profilAv(x) ? x : finn(x.id); if (g) return g; } return undefined; }, g = finn(o.id);
  let side = 1; if (g && v) { const w = v.pose(o.id); if (rot(qInv(w.quat), sub(v.pose(g.id).pos, w.pos))[0] < -0.01) side = -1; }
  return [side * (0.021 + ARK.d / 2), FOTPLATE, 0.012];
};

/** Alt som kan settes på en flat, liten flate. */
const PA_FLATE: Tag[] = ['beholder', 'skål', 'digel', 'skive', 'elektrode', 'holder', 'lys', 'verktøy', 'papir', 'propp', 'trakt', 'flis', 'magnet', 'kyvette', 'mat', 'kapillar', 'plante', 'hylse', 'dott'];
const velter = (_o: LabObject, b: LabObject): string | null => {
  const t = utstyr(b.type).tags;
  return t.includes('beholder') && !t.includes('flatbunn')
    ? `${utstyr(b.type).navn} har ikke flat bunn og velter. Sett ${b.type === 'reagensror' ? 'reagensrøret i et begerglass' : 'glasset i en klemme'} først.` : null;
};

/** Flere ting på vekta: det som står, på rad midt på plata, og det som ligger, foran. */
const radPaa = (slot: string, senter: (o: LabObject) => Vec3): SlotDef['pos'] => (o, b, v) => {
  const c = senter(o), alle = (v?.barn?.(o.id) ?? []).filter((x) => x.parent?.slot === slot).sort((x, y) => (x.state._nr ?? 0) - (y.state._nr ?? 0));
  if (!b || alle.length < 2) return c;
  const ligger = hvile(b).halvlengde > 0, rad = alle.filter((x) => hvile(x).halvlengde > 0 === ligger), br = rad.map((x) => 2 * hvile(x).halvbredde), k = rad.findIndex((x) => x.id === b.id);
  if (ligger) return [c[0], c[1], c[2] + 0.05 + 0.025 * Math.max(0, k)];
  let x = c[0] - br.reduce((a, q) => a + q, 0) / 2; for (let i = 0; i < k; i++) x += br[i];
  return k < 0 ? c : [x + br[k] / 2, c[1], c[2]];
};
const paRad = radPaa('skal', () => anker('vekt', 'skal'));

/** Høyde på gripepunktet når glasset sitter i klemme: rundt halsen eller en tredel fra toppen. */
function grep(b?: LabObject): number {
  if (!b) return 0;
  if (typeof b.state.grep === 'number') return b.state.grep;
  const H = hoydeAv(b);
  if (b.type === 'byrette') return H * 0.55;
  if (b.type === 'liebigkjoler') return H * 0.5;
  if (utstyr(b.type).tags.includes('sonde')) return H * 0.85;
  if (b.type === 'elektrode') return H * 0.93;
  return H - (b.type === 'reagensror' ? 0.03 : Math.min(0.02, H * 0.2));
}
const iKlemme = (ank: string): Pick<SlotDef, 'pos' | 'tilt'> => ({
  tilt: (o) => -((o.state.vinkel ?? 0) * Math.PI) / 180,
  pos: (o, b) => {
    return origo(b, anker(utstyr(o.type).modell!, ank), [0, grep(b), 0], -((o.state.vinkel ?? 0) * Math.PI) / 180);
  },
});

/**
 * Armene peker mot +z i modellen. Klemmer og ringer svinges 42° ut til siden, så det de holder, og det som står under,
 * havner over fotplata og ikke skjuler stanga. Den lange kolbeklemma svinges lenger, så en varmeplate får plass ved siden av fotplata. Byretteklemma holder byrettene på hver sin side av stanga fra før.
 */
export const klemmeRotY = (type: EquipmentId): number => (type === 'byretteklemme' ? 0 : type === 'kolbeklemme' ? 1.25 : 0.733);

const PAA_BREDSIDEN: Quat = qMul(qZ(-Math.PI / 2), qY(-Math.PI / 2));
/** Hvordan ting ligger når de ligger løst på benken: spisse og lange ting legges ned, midtpunktet i pos. */
export function hvile(o: LabObject): { quat: Quat; loft: number; forskyv: Vec3; halvlengde: number; halvbredde: number } {
  const d = utstyr(o.type), info = d.modell ? MODELL_INFO[modellAv(o)] : undefined;
  if (o.state.veltet && !o.parent) { const H = hoydeAv(o), r = info ? Math.max(-info.min[0], info.max[0], 0.004) : rYtre(o); return { quat: qZ(-Math.PI / 2), loft: r, forskyv: [-H / 2, 0, 0], halvlengde: H / 2, halvbredde: r }; } // slått over ende
  const ligger = info?.ligger ?? (LIGGER.has(o.type) && !(o.type === 'reagensror' && o.mix && !o.mix.isEmpty));
  if (o.type === 'reagensrorklype' && info) { const L = info.max[2] - info.min[2]; return { quat: qY(Math.PI / 2), loft: 0, forskyv: [-(info.max[2] + info.min[2]) / 2, 0, 0], halvlengde: L / 2, halvbredde: info.max[0] }; } // den flate siden ned og skaftet ut til siden
  if (o.type === 'linjal' && info) return { quat: ENHET, loft: 0, forskyv: [0, 0, 0], halvlengde: info.max[0], halvbredde: info.max[2] };
  if (o.type === 'verneskjold') return { quat: ENHET, loft: 0, forskyv: [0, 0, 0], halvlengde: (SKJERM.b - SKJERM.d) / 2, halvbredde: SKJERM.d / 2 };
  // Ingen trakt står på stilken. Er den tom, eller bare våt etter bruk, settes den med den vide siden ned. Med vått papir i legges den på siden.
  if (LEGG[o.type] && info) {
    const papir = !!o.state.filterpapir, V = o.mix?.volume ?? 0;
    if (!o.mix || o.mix.isEmpty || (!papir && V < 0.1 && !o.mix.state.solids.length)) return { quat: qZ(Math.PI), loft: info.max[1], forskyv: [0, 0, 0], halvlengde: 0, halvbredde: d.radius };
    if (V < 3) { const [h, l] = LEGG[o.type], L = (info.max[1] / 2) * Math.cos(h); return { quat: qZ(h - Math.PI / 2), loft: l, forskyv: [-L, 0, 0], halvlengde: L, halvbredde: info.max[0] }; }
  }
  if (o.type === 'ark') return { quat: ENHET, loft: 0, forskyv: [0, 0, 0], halvlengde: (ARK.b - ARK.d) / 2, halvbredde: ARK.d / 2 };
  if (!ligger) return { quat: ENHET, loft: 0, forskyv: [0, 0, 0], halvlengde: 0, halvbredde: d.radius };
  const H = info ? info.max[1] : hoydeAv(o), r = info ? Math.max(-info.min[0], 0.001) : rYtre(o);
  // Flate ting legger seg på bredsiden, med forsiden (+z) opp: strimler, papir, spatler, tenger og kjøleren med stussene ut til siden.
  const el = o.type === 'elektrode', b = info ? info.max[0] - info.min[0] : 0, t = info ? info.max[2] - info.min[2] : 0;
  if (el && o.storrelse !== 'krok') return { quat: PAA_BREDSIDEN, loft: elektrodeTykkelse(o.state.sub, o.storrelse), forskyv: [-H / 2, 0, 0], halvlengde: H / 2, halvbredde: elektrodeBredde(o.state.sub, o.storrelse) };
  if (info && !el && t < 0.75 * b) return { quat: PAA_BREDSIDEN, loft: Math.max(-info.min[2], 0.0004), forskyv: [-H / 2, 0, -(info.max[0] + info.min[0]) / 2], halvlengde: H / 2, halvbredde: b / 2 };
  if (el) return { quat: qZ(-Math.PI / 2), loft: elektrodeTykkelse(o.state.sub, o.storrelse), forskyv: [-H / 2, 0, 0], halvlengde: H / 2, halvbredde: 0.02 }; // karbonstav på bøyd ledning: ledningen ligger ved siden av den
  return { quat: qZ(-Math.PI / 2), loft: r, forskyv: [-H / 2, 0, 0], halvlengde: H / 2, halvbredde: Math.max(r, info ? info.max[2] : r) };
}
/** En trakt på siden: vinkelen aksen får, og hvor høyt enden av stilken er. Glasstrakta ligger på kanten og stilken, porselenstrakta på skåla. */
const LEGG: Record<string, [number, number]> = { trakt: [0.283, 0.0034], buchnertrakt: [0.079, 0.032] };
const LIGGER = new Set(['byrette', 'gassproyte', 'reagensror', 'phelektrode', 'temperatursensor', 'elektrode', 'liebigkjoler', 'glasstav', 'spatel', 'pinsett',
  'digeltang', 'drapeteller', 'pipette', 'fyrstikk', 'treflis', 'flammetrad', 'tusj']);
const armpunkt = (type: string) => (): Vec3 => anker(type, erFingerklemme({ type }) ? 'kjeft' : type === 'stativring' ? 'senter' : 'holder');

/**
 * Under en elektrode står glasset litt til siden, så det er plass til en elektrode til.
 * Henger glasset på skrå, skal brenneren stå under bunnen av det.
 */
const underKlemme = (type: string): SlotDef => underSpor((o, v) => {
  const glass = v?.barn?.(o.id).find((x) => x.mix && x.parent?.slot === 'kjeft');
  if (glass && o.state.vinkel) { const w = v!.pose(o.id); return rot(qInv(w.quat), sub(v!.pose(glass.id).pos, w.pos)); }
  const k = armpunkt(type)(); return [k[0] + ((o.state.forskyv as number) ?? 0), k[1], k[2]];
}, 'under glasset');
const KLEMMES: Tag[] = ['kolbe', 'reagensrør', 'beholder', 'kjøler', 'sonde', 'gassmåler', 'måleglass', 'lys', 'elektrode'];

const kjolerTilt = () => { // kjøleren skal helle 15° nedover, bort fra kolben
  const i = anker('liebigkjoler', 'inn'), u = anker('liebigkjoler', 'ut');
  return (-15 * Math.PI) / 180 - Math.atan2(u[1] - i[1], u[0] - i[0]);
};

// ---------------------------------------------------------------- profiler, med hurtiglager

const lager = new Map<string, P.GlassProfile>();
const prof = (navn: string, lag: (mL: number) => P.GlassProfile) => (s: string) => {
  const k = `${navn}/${s}`;
  let p = lager.get(k);
  if (!p) lager.set(k, (p = lag(parseFloat(s) || 0)));
  return p;
};
const mL = (...v: number[]) => v.map((x) => ({ id: String(x), navn: `${x} mL`, mL: x }));

/** Glassmasse ut fra veggtykkelsen i profilen og tettheten til materialet. */
const TETTHET = { glass: 2.23, porselen: 2.4, plast: 1.0, metall: 7.8, isopor: 0.03 };
const glassmasser = new WeakMap<P.GlassProfile, number>();
function glassmasse(o: LabObject): number {
  const p = profilAv(o)!;
  let g = glassmasser.get(p);
  if (g === undefined) {
    const v = P.volumeAt([...p.outer].sort((a, b) => a[1] - b[1]), p.height) - P.volumeAt(p.inner, p.height);
    glassmasser.set(p, (g = Math.max(1, v * TETTHET[p.material ?? 'glass'])));
  }
  return g;
}

const tennKnapp = { type: 'knapp' as const, navn: 'Tenn / slukk', action: (o: LabObject) => (o.state.tent ? { a: 'slukk' as const, id: o.id } : { a: 'tenn' as const, id: o.id }) };
const ALKOHOLER = [
  { id: 'metanol', navn: 'Metanol' }, { id: 'etanol', navn: 'Etanol' }, { id: 'propan-1-ol', navn: 'Propan-1-ol' },
  { id: 'butan-1-ol', navn: 'Butan-1-ol' }, { id: 'pentan-1-ol', navn: 'Pentan-1-ol' },
];
export const ELEKTRODER: { id: string; navn: string; tetthet: number }[] = [
  { id: 'Cu', navn: 'Kobber', tetthet: 8.96 }, { id: 'Zn', navn: 'Sink', tetthet: 7.13 }, { id: 'C', navn: 'Karbon (grafitt)', tetthet: 1.8 },
  { id: 'Pt', navn: 'Platina', tetthet: 21.45 }, { id: 'Fe', navn: 'Jern', tetthet: 7.87 }, { id: 'Ag', navn: 'Sølv', tetthet: 10.49 },
  { id: 'Pb', navn: 'Bly', tetthet: 11.34 }, { id: 'Ni', navn: 'Nikkel', tetthet: 8.91 }, { id: 'Mg', navn: 'Magnesium', tetthet: 1.74 },
  { id: 'Al', navn: 'Aluminium', tetthet: 2.7 },
];
/** Elektrodestrimmel 100 × 15 × 1 mm. Karbon er en 6 mm stang, platina en tynn folie. */
export const elektrodeVolum = (stoff: string, form?: string) => ELEKTRODEFORM[form ?? '']?.volum ?? (stoff === 'C' ? 2.83 : stoff === 'Pt' ? 0.08 : 1.5);
/** Nedsenket flate i cm² per cm dybde. */
export const elektrodeOmkrets = (stoff: string, form?: string) => ELEKTRODEFORM[form ?? '']?.omkrets ?? (stoff === 'C' ? 1.88 : stoff === 'Pt' ? 2.0 : 3.2);
/** Halve bredden, m. */
export const elektrodeBredde = (stoff: string, form = 'strimmel') => (form !== 'strimmel' ? ELEKTRODEFORM[form]?.bredde : stoff === 'C' ? 0.003 : stoff === 'Pt' ? 0.005 : undefined) ?? 0.0075;
/** Halve tykkelsen, m: så høyt over underlaget midten av den ligger. */
const elektrodeTykkelse = (stoff: string, form = 'strimmel') => (form === 'strimmel' && stoff === 'C' ? 0.003 : form === 'strimmel' && stoff === 'Pt' ? 0.0002 : ELEKTRODEFORM[form]?.tykkelse) ?? elektrodeBredde(stoff, form);
/** Masse i gram for en ny elektrode. */
export const elektrodeMasse = (stoff: string, form?: string) => elektrodeVolum(stoff, form) * (ELEKTRODER.find((e) => e.id === stoff)?.tetthet ?? 8);

/** Et rør som skal samle gass over en elektrode, må stå i det samme glasset og være vidt nok. */
function roroverKrav(e: LabObject, b: LabObject): string | null {
  if (!e.parent) return 'Sett elektroden ned i et glass med løsning først.';
  const p = profilAv(b); if (!p || b.type === 'byrette' || b.type === 'malekolbe') return 'Bruk en målesylinder eller et reagensrør til å samle gass.';
  return elektrodeBredde(e.state.sub, e.storrelse) > rRand(p) - 0.001 ? `Elektroden er for bred til ${b.type === 'reagensror' ? 'reagensrøret. Bruk en karbonstav, platina eller en spiker, eller en målesylinder på 50 mL.' : 'den smale målesylinderen. Bruk en på minst 50 mL.'}` : null;
}

// ---------------------------------------------------------------- katalogen

const G = 'Glass', M = 'Måling', V = 'Varme', S = 'Stativ og holdere', F = 'Separasjon', E = 'Elektrokjemi', GA = 'Gass', VK = 'Verktøy', A = 'Annet';

const STORTROR = P.testTube(), LITEROR = P.testTube(1.0, 7.5);
export const CATALOG: EquipmentDef[] = [
  // ---- glass
  { id: 'begerglass', navn: 'Begerglass', synonymer: ['beger', 'beaker', 'glassbeger'], kategori: G, tags: ['beholder', 'åpen', 'flatbunn', 'bad'],
    beskrivelse: 'Vidt glass med helletut til blanding, oppløsning og oppvarming. Strekene er bare omtrentlige (±5 %).',
    storrelser: mL(50, 100, 250, 400, 600, 1000), standard: '250', profil: prof('beaker', P.beaker), slots: vid, radius: 0.037, hoyde: 0.086, masse: glassmasse },
  { id: 'erlenmeyerkolbe', navn: 'Erlenmeyerkolbe', synonymer: ['e-kolbe', 'kolbe', 'konisk kolbe', 'erlenmeyer', 'titrerkolbe', 'flask'], kategori: G, tags: ['beholder', 'åpen', 'kolbe', 'flatbunn'],
    beskrivelse: 'Konisk kolbe som kan svinges uten å skvette. Brukes til titrering og til gassutvikling med propp og gassrør.',
    storrelser: mL(100, 250, 500), standard: '250', profil: prof('erlenmeyer', P.erlenmeyer), slots: smal, radius: 0.047, hoyde: 0.103, masse: glassmasse },
  { id: 'reagensror', navn: 'Reagensrør', synonymer: ['prøverør', 'test tube', 'rør'], kategori: G, tags: ['beholder', 'åpen', 'reagensrør'],
    beskrivelse: 'Lite glassrør til forsøk med noen få milliliter. Fyll aldri mer enn en tredel når det skal varmes. Det minste får plass inne i en kolbe med propp. Rørene er av borsilikatglass. Vanlig glass sprekker lettere når det blir kjølt brått.',
    storrelser: [{ id: '16x160', navn: '16 × 160 mm', mL: 20 }, { id: '10x75', navn: '10 × 75 mm', mL: 3 }, { id: '16x160-vanlig', navn: '16 × 160 mm, vanlig glass', mL: 20 }], standard: '16x160', profil: (s: string) => (s === '10x75' ? LITEROR : STORTROR), slots: [munnSpor(['propp', 'trakt', 'reagensrør', 'dott']), iSpor, hylseSpor, klypeSpor],
    radius: 0.009, hoyde: 0.16, masse: glassmasse, trenger: 'reagensrorstativ' },
  { id: 'malesylinder', navn: 'Målesylinder', synonymer: ['måleglass', 'graduated cylinder', 'sylinder'], kategori: M, tags: ['beholder', 'åpen', 'måleglass', 'flatbunn'],
    beskrivelse: 'Måler volum med ca. 1 % usikkerhet. Les av ved bunnen av menisken, i øyehøyde. Fylt med vann og snudd opp ned i et glasskar samler den opp gass.',
    storrelser: mL(10, 25, 50, 100, 250), standard: '100', profil: prof('cylinder', P.cylinder), slots: [munnSpor(['trakt', 'propp']), iSpor], radius: 0.027, hoyde: 0.234, masse: glassmasse, state: { invertert: false } },
  { id: 'malekolbe', navn: 'Målekolbe', synonymer: ['volumetrisk kolbe', 'volumetric flask'], kategori: M, tags: ['beholder', 'kolbe', 'måleglass', 'flatbunn'],
    beskrivelse: 'Til løsninger med nøyaktig stoffmengdekonsentrasjon. Løs stoffet i litt vann, fyll opp til merket og vend kolben.',
    storrelser: mL(50, 100, 250, 500), standard: '100', profil: prof('volumetric', P.volumetricFlask), slots: [munnSpor(['propp', 'trakt'])], radius: 0.03, hoyde: 0.122, masse: glassmasse },
  { id: 'rundkolbe', navn: 'Rundkolbe', synonymer: ['rundbunnet kolbe', 'round-bottom flask', 'destillasjonskolbe'], kategori: G, tags: ['beholder', 'åpen', 'kolbe'],
    beskrivelse: 'Kolbe med rund bunn og slip. Tåler jevn oppvarming og brukes til destillasjon og koking med tilbakeløp. Må holdes av en klemme.',
    storrelser: mL(100, 250), standard: '250', profil: prof('round', P.roundFlask), slots: smal, radius: 0.041, hoyde: 0.124, masse: glassmasse, trenger: 'klemme' },
  { id: 'sugekolbe', navn: 'Sugekolbe', synonymer: ['vakuumkolbe', 'büchnerkolbe', 'filter flask'], kategori: F, tags: ['beholder', 'åpen', 'kolbe', 'flatbunn'],
    beskrivelse: 'Tykkvegget kolbe med sidetut til vannstrålepumpe. Sammen med Büchnertrakten filtrerer den raskt og gir et nesten tørt bunnfall.',
    storrelser: mL(250), profil: prof('suge', P.suctionFlask), slots: [munnSpor(['propp', 'trakt']), iSpor], radius: 0.049, hoyde: 0.109, masse: glassmasse },
  { id: 'byrette', navn: 'Byrette', synonymer: ['burette', 'titrerrør'], kategori: M, tags: ['beholder', 'måleglass', 'byrette'],
    beskrivelse: 'Langt målerør med kran til titrering. Skalaen går nedover fra 0, og tilsatt volum er forskjellen mellom to avlesninger (±0,05 mL).',
    storrelser: mL(50), profil: prof('burette', () => P.burette()), slots: [munnSpor(['trakt']), underSpor(() => [0, 0, 0])], radius: 0.01, hoyde: 0.659, masse: glassmasse, trenger: 'byretteklemme',
    state: { kran: 0 }, kontroller: [{ type: 'skyver', felt: 'kran', navn: 'Kran', min: 0, max: 1, steg: 0.01 }] },
  { id: 'skilletrakt', navn: 'Skilletrakt', synonymer: ['separatory funnel', 'ekstraksjonstrakt', 'dråpetrakt'], kategori: F, tags: ['beholder', 'åpen'],
    beskrivelse: 'Skiller to væsker som ikke blander seg. Rist, la fasene skille lag og tapp den tyngste gjennom kranen. Henger i en stativring.',
    storrelser: mL(250), profil: prof('sep', P.separatoryFunnel), slots: [munnSpor(['propp', 'trakt']), underSpor(() => [0, 0, 0])], radius: 0.039, hoyde: 0.199, masse: glassmasse, trenger: 'stativring',
    state: { kran: 0 }, kontroller: [{ type: 'skyver', felt: 'kran', navn: 'Kran', min: 0, max: 1, steg: 0.01 }] },
  { id: 'urglass', navn: 'Urglass', synonymer: ['veieskip', 'veieskål', 'watch glass', 'klokkeglass'], kategori: G, tags: ['beholder', 'åpen', 'skål', 'skive', 'flatbunn'],
    beskrivelse: 'Grunt, buet glass til å veie opp, krystallisere eller brenne små stoffmengder på. Kan også ligge som lokk på et begerglass, og et filterpapir kan tørkes og veies på det.',
    profil: prof('urglass', () => P.dish('urglass')), slots: [iSpor], radius: 0.04, hoyde: 0.011, masse: 18, state: { papir: false }, kontroller: [{ type: 'bryter', felt: 'papir', navn: 'Filterpapir' }] },
  { id: 'petriskal', navn: 'Petriskål', synonymer: ['petri dish', 'skål'], kategori: G, tags: ['beholder', 'åpen', 'skål', 'flatbunn'],
    beskrivelse: 'Flat skål med stor overflate. Fin til å vise reaksjoner ovenfra, for eksempel natrium i vann eller diffusjon av ioner. Under ei full flaske fanger den opp det som renner over.',
    profil: prof('petri', () => P.dish('petriskål')), slots: [iSpor, { ...badSpor, navn: 'oppi skåla', accepts: ['flaske'], max: 1 }], radius: 0.046, hoyde: 0.015, masse: glassmasse },
  { id: 'inndampingsskal', navn: 'Inndampingsskål', synonymer: ['porselensskål', 'evaporating dish'], kategori: F, tags: ['beholder', 'åpen', 'skål', 'flatbunn'],
    beskrivelse: 'Porselensskål som tåler sterk varme. Brukes til å dampe inn løsninger så saltet krystalliserer.',
    profil: prof('inndamp', () => P.dish('inndampingsskål')), slots: [iSpor], radius: 0.044, hoyde: 0.034, masse: glassmasse },
  { id: 'digel', navn: 'Digel', synonymer: ['porselensdigel', 'crucible', 'glødedigel'], kategori: V, tags: ['beholder', 'åpen', 'digel', 'flatbunn'],
    beskrivelse: 'Liten porselensdigel til gløding ved høy temperatur, for eksempel av magnesium eller krystallvannholdige salter. Lokket slipper inn litt luft.',
    profil: prof('digel', () => P.dish('digel')), slots: [iSpor], radius: 0.02, hoyde: 0.032, masse: glassmasse,
    state: { lokk: false }, kontroller: [{ type: 'bryter', felt: 'lokk', navn: 'Lokk på' }] },
  { id: 'glasskar', navn: 'Glasskar', synonymer: ['vannbad', 'isbad', 'kar', 'pneumatisk kar', 'trough'], kategori: G, tags: ['beholder', 'åpen', 'bad', 'flatbunn'],
    beskrivelse: 'Kar på 3 L, 20 cm i diameter. Brukes som vannbad, isbad og til å samle opp gass over vann. Den lave krystallisasjonsskåla på 900 mL tåler varmeplata og passer til oljebad under en rundkolbe.',
    storrelser: [{ id: '3000', navn: '3000 mL', mL: 3000 }, { id: '900', navn: 'Krystallisasjonsskål, 900 mL', mL: 900 }], standard: '3000', profil: prof('kar', P.trough), radius: 0.101, hoyde: 0.11, masse: glassmasse,
    slots: [iSpor, badSpor, oppsamlingSpor] },
  { id: 'kalorimeter', navn: 'Kalorimeter', synonymer: ['isoporkopp', 'koppkalorimeter', 'calorimeter', 'termos'], kategori: M, tags: ['beholder', 'åpen', 'flatbunn'],
    beskrivelse: 'Isoporkopp med lokk. Slipper ut svært lite varme, så temperaturendringen gir reaksjonsentalpien.',
    storrelser: mL(200), profil: prof('kalorimeter', P.calorimeter), slots: [iSpor], radius: 0.043, hoyde: 0.088, masse: 4.5,
    state: { lokk: true }, kontroller: [{ type: 'bryter', felt: 'lokk', navn: 'Lokk på' }] },
  { id: 'kyvette', navn: 'Kyvette', synonymer: ['cuvette', 'prøvekyvette'], kategori: M, tags: ['beholder', 'åpen', 'kyvette', 'flatbunn'],
    beskrivelse: 'Firkantet prøvebeholder med 1 cm lysvei til spektrofotometeret. Hold bare på de matte sidene.',
    storrelser: mL(4), profil: prof('kyvette', P.cuvette), slots: [], radius: 0.008, hoyde: 0.045, masse: 5.5 },
  { id: 'u-ror', navn: 'U-rør', synonymer: ['u-tube', 'elektrolyserør', 'u-rør'], kategori: E, tags: ['beholder', 'åpen'],
    beskrivelse: 'U-formet rør til elektrolyse. Produktene ved de to elektrodene holdes fra hverandre i hver sin arm.',
    storrelser: mL(100), profil: prof('urør', P.uTube), radius: 0.05, hoyde: 0.205, masse: 90, trenger: 'klemme',
    slots: [...(['venstre', 'hoyre'] as const).map((id, i): SlotDef => ({ id, kind: 'i' as const, navn: i ? 'høyre arm' : 'venstre arm', accepts: ['elektrode', 'sonde'] as Tag[],
      pos: ((_o, b) => origo(b, [(i ? 1 : -1) * 0.042, 0.062, 0], b ? festepunkt(b) : [0, 0, 0], 0)) as SlotDef['pos'] })),
      ...(['propp_venstre', 'propp_hoyre'] as const).map((id, i): SlotDef => ({ id, kind: 'munn', navn: i ? 'i åpningen på høyre arm' : 'i åpningen på venstre arm', accepts: ['propp'], pos: (o, b) => sub([(i ? 1 : -1) * 0.042, hoydeAv(o) - 0.014, 0], b ? festepunkt(b) : [0, 0, 0]) }))] },
  { id: 'gassproyte', navn: 'Gassprøyte', synonymer: ['gas syringe', 'sprøyte', 'stempelprøyte'], kategori: GA, tags: ['gassmåler'],
    beskrivelse: 'Glassprøyte med lettløpende stempel. Koble den til gassrøret og les av gassvolumet direkte.',
    storrelser: mL(100), profil: prof('gassprøyte', P.gasSyringe), slots: [], radius: 0.05, hoyde: 0.04, masse: 140, state: { mL: 0 } },
  { id: 'reagensflaske', navn: 'Reagensflaske', synonymer: ['flaske', 'stoffflaske', 'bottle'], kategori: G, tags: ['beholder', 'flaske', 'flatbunn'],
    beskrivelse: 'Flaske med kork og etikett til oppbevaring av løsninger. Etiketten skal vise stoff, konsentrasjon og faresymboler.',
    storrelser: mL(100, 250, 500, 1000), standard: '100', profil: prof('flaske', P.reagentBottle), slots: [munnSpor(['propp', 'trakt'])], radius: 0.028, hoyde: 0.072, masse: glassmasse, state: { kork: true },
    kontroller: [{ type: 'bryter', felt: 'kork', navn: 'Kork på' }] },
  { id: 'morter', navn: 'Morter med pistill', synonymer: ['mortar', 'støter', 'pistill'], kategori: VK, tags: ['beholder', 'åpen', 'skål', 'flatbunn'],
    beskrivelse: 'Porselensmorter til å knuse krystaller til fint pulver. Pulveret får større overflate og reagerer raskere.',
    storrelser: mL(150), profil: prof('morter', P.mortar), slots: [], radius: 0.054, hoyde: 0.06, masse: glassmasse,
    kontroller: [{ type: 'knapp', navn: 'Knus', action: (o) => ({ a: 'rør', id: o.id, s: 8 }) }] },

  // ---- stativ og holdere
  { id: 'stativ', navn: 'Stativ', synonymer: ['stand', 'stativ med stang', 'retort stand'], kategori: S, tags: ['stativ'], modell: 'stativ',
    beskrivelse: 'Tung fotplate med 55 cm stang. Klemmer og ringer kan flyttes opp og ned.', radius: 0.11, hoyde: 0.55, masse: 1900,
    slots: [
      { id: 'stang', kind: 'klemme', navn: 'på stanga', accepts: ['klemme'], max: 4,
        pos: (_o, b) => { const s = anker('stativ', 'stang_bunn'), m = b && utstyr(b.type).modell; return origo(b, [s[0], b?.state.hoyde ?? 0.3, s[2]], m ? anker(m, 'stang') : [0, 0, 0], 0); } },
      { id: 'fot', kind: 'på', navn: 'på fotplata', accepts: ['beholder', 'skål', 'digel', 'varmekilde', 'bad'], krav: velter,
        pos: [0.05, FOTPLATE, 0.012] },
      { id: 'ark', kind: 'på', navn: 'på fotplata', accepts: ['ark'], pos: arkPaaFot, quat: () => qY(Math.PI / 2) },
    ] },
  { id: 'byretteklemme', navn: 'Byretteklemme', synonymer: ['dobbel byretteholder', 'burette clamp', 'sommerfuglklemme'], kategori: S, tags: ['klemme'], modell: 'byretteklemme',
    beskrivelse: 'Fjærklemme med gummi som holder én eller to byretter loddrett.', radius: 0.05, hoyde: 0.03, masse: 280, trenger: 'stativ', state: { hoyde: 0.52 },
    slots: [{ id: 'holder', kind: 'klemme', navn: 'i klemma', accepts: ['byrette', 'gassmåler'], ...iKlemme('holder') }, { id: 'holder2', kind: 'klemme', navn: 'i den andre klemma', accepts: ['byrette'], ...iKlemme('holder2') }, underSpor(armpunkt('byretteklemme'))],
    kontroller: [{ type: 'skyver', felt: 'hoyde', navn: 'Høyde', min: 0.1, max: 0.54, steg: 0.005, enhet: 'm' }] },
  { id: 'klemme', navn: 'Stativklemme', synonymer: ['klemme', 'clamp', 'muffe'], kategori: S, tags: ['klemme'], modell: 'klemme',
    beskrivelse: 'Trefingret klemme som holder kolber, rør og kjølere. Vinkelen kan stilles, for eksempel når et reagensrør skal varmes på skrå.', radius: 0.05, hoyde: 0.02, masse: 220, trenger: 'stativ',
    state: { hoyde: 0.32, vinkel: 0, sving: 0 },
    slots: [{ id: 'kjeft', kind: 'klemme', navn: 'i klemma', accepts: KLEMMES, ...iKlemme('kjeft') },
      underKlemme('klemme')],
    kontroller: [{ type: 'skyver', felt: 'hoyde', navn: 'Høyde', min: 0.05, max: 0.54, steg: 0.005, enhet: 'm' }, { type: 'skyver', felt: 'vinkel', navn: 'Vinkel', min: -60, max: 110, steg: 1, enhet: '°' },
      { type: 'skyver', felt: 'sving', navn: 'Sving om stanga', min: -180, max: 180, steg: 1, enhet: '°' }] },
  { id: 'stativring', navn: 'Stativring', synonymer: ['ring', 'ring clamp', 'traktring'], kategori: S, tags: ['klemme'], modell: 'stativring',
    beskrivelse: 'Ring på stativstanga til trakter og skilletrakt.', radius: 0.05, hoyde: 0.012, masse: 120, trenger: 'stativ', state: { hoyde: 0.27 },
    slots: [{ id: 'senter', kind: 'klemme', navn: 'i ringen', accepts: ['trakt', 'beholder', 'digel', 'skål', 'trekant'],
      pos: (_o, b) => {
        const a = anker('stativring', 'senter'), R = 0.037;
        if (!b) return a;
        if (b.type === 'leirtrekant') return [a[0], a[1] - anker('leirtrekant', 'hviler')[1], a[2]];
        const bp = profilAv(b); let y = 0;
        if (bp) { for (const [ro, yo] of [...bp.outer].sort((p, q) => p[1] - q[1])) { if (ro * cm > R) break; y = yo * cm; } return [a[0], a[1] - y, a[2]]; }
        const topp = anker(b.type, 'munn')[1]; return [a[0], a[1] - topp + 0.012, a[2]];
      },
      krav: (_o, b) => (utstyr(b.type).tags.includes('beholder') && rYtre(b) < 0.037 && b.type !== 'digel' ? `${utstyr(b.type).navn} faller gjennom ringen.` : null) }, underSpor(armpunkt('stativring'), 'under ringen')],
    kontroller: [{ type: 'skyver', felt: 'hoyde', navn: 'Høyde', min: 0.05, max: 0.54, steg: 0.005, enhet: 'm' }] },
  { id: 'reagensrorstativ', navn: 'Reagensrørstativ', synonymer: ['rørstativ', 'test tube rack', 'reagensglasstativ'], kategori: S, tags: ['stativ'], modell: 'reagensrorstativ',
    beskrivelse: 'Trestativ med plass til seks reagensrør.', radius: 0.11, hoyde: 0.08, masse: 160,
    slots: [1, 2, 3, 4, 5, 6].map((i) => ({ id: `hull${i}`, kind: 'på' as const, navn: `hull ${i}`, accepts: ['reagensrør'] as Tag[],
      pos: () => { const a = anker('reagensrorstativ', `hull${i}`); return [a[0], a[1] > 0.035 ? 0.012 : a[1], a[2]] as Vec3; } })) },
  { id: 'trefot', navn: 'Trefot med keramisk nett', synonymer: ['tripod', 'trådnett', 'trefot'], kategori: S, tags: ['stativ'], modell: 'trefot',
    beskrivelse: 'Holder glasset over brenneren. Nettet sprer varmen så glasset ikke sprekker. Til en digel bytter du nettet med en leirtrekant.', radius: 0.085, hoyde: 0.21, masse: 520,
    slots: [
      { id: 'topp', kind: 'på', navn: 'på nettet', accepts: ['beholder', 'skål', 'digel', 'bad', 'holder', 'trekant'], krav: velter,
        pos: (_o, b) => (b?.type === 'leirtrekant' ? [0, TREFOTRING - anker('leirtrekant', 'hviler')[1], 0] : anker('trefot', 'topp')) }, // trekanten ligger rett på ringen, uten nett
      { id: 'under', kind: 'under', navn: 'under trefoten', accepts: ['varmekilde', 'lys'], pos: () => { const a = anker('trefot', 'under'); return [a[0], 0, a[2]]; } },
    ] },

  // ---- varme
  { id: 'bunsenbrenner', navn: 'Bunsenbrenner', synonymer: ['brenner', 'gassbrenner', 'bunsen burner'], kategori: V, tags: ['varmekilde'], modell: 'bunsenbrenner',
    beskrivelse: 'Gassbrenner på ca. 1 kW. Stengt luftring gir gul, sotende flamme på ca. 1000 °C, åpen gir blå flamme på opptil 1500 °C.', radius: 0.05, hoyde: 0.15, masse: 420, slots: [],
    state: { tent: false, gass: 0.8, luft: 0.6, flammefarge: null },
    kontroller: [tennKnapp, { type: 'skyver', felt: 'gass', navn: 'Gass', min: 0, max: 1, steg: 0.01 }, { type: 'skyver', felt: 'luft', navn: 'Luftring', min: 0, max: 1, steg: 0.01 }] },
  { id: 'varmeplate', navn: 'Varmeplate med magnetrører', synonymer: ['kokeplate', 'magnetrører', 'hotplate', 'magnetic stirrer', 'rører'], kategori: V, tags: ['varmekilde'], modell: 'varmeplate',
    beskrivelse: 'Elektrisk plate med innstilt platetemperatur opptil 350 °C og magnetrører opptil 1500 omdreininger per minutt. Trygg ved brennbare væsker.', radius: 0.095, hoyde: 0.095, masse: 2600,
    state: { varme: 0, ror: 0, T: 20 },
    slots: [{ id: 'topp', kind: 'på', navn: 'på plata', accepts: ['beholder', 'skål', 'digel', 'bad', 'holder'], krav: velter, pos: () => anker('varmeplate', 'topp') }],
    kontroller: [{ type: 'skyver', felt: 'varme', navn: 'Platetemperatur', min: 0, max: 350, steg: 5, enhet: '°C' }, { type: 'skyver', felt: 'ror', navn: 'Omrøring', min: 0, max: 1500, steg: 50, enhet: 'o/min' }] },
  { id: 'rorermagnet', navn: 'Rørermagnet', synonymer: ['magnetloppe', 'loppe', 'stir bar'], kategori: V, tags: ['magnet'], modell: 'rorermagnet',
    beskrivelse: 'Teflonbelagt stavmagnet som roterer i væsken når glasset står på magnetrøreren.', radius: 0.015, hoyde: 0.007, masse: 4.5, slots: [] },
  { id: 'telys', navn: 'Telys', synonymer: ['tea light', 'lys'], kategori: V, tags: ['varmekilde', 'lys', 'holder'], modell: 'telys',
    beskrivelse: 'Parafinlys på ca. 35 W. Vei det før og etter for å finne forbrenningsentalpien.', radius: 0.02, hoyde: 0.017, masse: 1.5, slots: [],
    state: { tent: false, brensel: 'parafin', brenselG: 14 }, kontroller: [tennKnapp] },
  { id: 'stearinlys', navn: 'Stearinlys', synonymer: ['kronelys', 'candle'], kategori: V, tags: ['varmekilde', 'lys', 'holder'], modell: 'stearinlys',
    beskrivelse: 'Stearin er mest stearinsyre og palmitinsyre. Den gule flammen lyser fordi sotpartikler gløder.', radius: 0.015, hoyde: 0.15, masse: 0.5, slots: [],
    state: { tent: false, brensel: 'stearin', brenselG: 60 }, kontroller: [tennKnapp] },
  { id: 'alkoholbrenner', navn: 'Spritbrenner', synonymer: ['alkoholbrenner', 'spirit burner', 'spritlampe'], kategori: V, tags: ['varmekilde', 'holder'], modell: 'alkoholbrenner',
    beskrivelse: 'Liten brenner med veke. Fyll den med ulike alkoholer, vei før og etter, og sammenlign forbrenningsentalpiene.', radius: 0.04, hoyde: 0.09, masse: 95, slots: [],
    state: { tent: false, brensel: 'etanol', brenselG: 60 }, kontroller: [tennKnapp, { type: 'valg', felt: 'brensel', navn: 'Alkohol', valg: ALKOHOLER }] },

  // ---- måling
  { id: 'vekt', navn: 'Vekt', synonymer: ['balanse', 'digitalvekt', 'balance', 'scale'], kategori: M, tags: ['måler'], modell: 'vekt',
    beskrivelse: 'Digitalvekt som viser 0,01 g og tåler 2200 g, eller 0,001 g og 320 g. Nullstill (tarer) med beholderen på før du veier opp.', storrelser: [{ id: '0.01', navn: 'Viser 0,01 g' }, { id: '0.001', navn: 'Viser 0,001 g' }], radius: 0.11, hoyde: 0.07, masse: 1500,
    state: { tara: 0, vis: 0 }, slots: [{ id: 'skal', kind: 'på', navn: 'på vekta', accepts: PA_FLATE.concat('varmekilde', 'gassmåler'), krav: velter, max: 4, bredde: 0.24, pos: paRad }],
    kontroller: [{ type: 'knapp', navn: 'Nullstill', action: (o) => ({ a: 'nullstill', id: o.id }) }] },
  { id: 'termometer', navn: 'Termometer', synonymer: ['thermometer', 'væsketermometer'], kategori: M, tags: ['måler', 'sonde'], modell: 'termometer',
    beskrivelse: 'Væsketermometer fra −10 til 110 °C. Trenger omtrent et halvt minutt på å vise riktig temperatur.', radius: 0.01, hoyde: 0.3, masse: 25, slots: [], state: { vis: 20 } },
  { id: 'temperatursensor', navn: 'Digital temperatursensor', synonymer: ['digitalt termometer', 'temperaturføler', 'temperature probe'], kategori: M, tags: ['måler', 'sonde'], modell: 'temperatursensor',
    beskrivelse: 'Rask digital føler, −40 til 135 °C med 0,1 °C oppløsning. Målingene logges og kan vises som graf.', radius: 0.012, hoyde: 0.2, masse: 60, slots: [], state: { vis: 20 } },
  { id: 'phmeter', navn: 'pH-meter', synonymer: ['ph meter', 'peh-meter'], kategori: M, tags: ['måler'], modell: 'phmeter',
    beskrivelse: 'Apparatet som viser pH fra pH-elektroden. Kalibreres i bufferløsninger med kjent pH.', radius: 0.06, hoyde: 0.07, masse: 350, slots: [], state: { sonde: null, vis: null, avvik: 0 },
    kontroller: [{ type: 'knapp', navn: 'Kalibrer', action: (o) => ({ a: 'nullstill', id: o.id }) }] },
  { id: 'phelektrode', navn: 'pH-elektrode', synonymer: ['ph-sensor', 'glasselektrode', 'ph electrode'], kategori: M, tags: ['sonde', 'måler'], modell: 'phelektrode',
    beskrivelse: 'Glasselektrode som måler aktiviteten av H⁺. Settes ned i løsningen og kobles til pH-meteret.', radius: 0.01, hoyde: 0.16, masse: 40, slots: [], state: { vis: null, avvik: 0 } },
  { id: 'konduktivitetsmaler', navn: 'Ledningsevnemåler', synonymer: ['konduktivitetsmåler', 'konduktometer', 'conductivity meter', 'ledningsevne'], kategori: M, tags: ['måler', 'sonde'], modell: 'konduktivitetsmaler',
    beskrivelse: 'Måler elektrisk ledningsevne i mS/cm. Høy verdi betyr mange ioner i løsningen.', radius: 0.02, hoyde: 0.18, masse: 90, slots: [], state: { vis: 0 } },
  { id: 'spektrofotometer', navn: 'Spektrofotometer', synonymer: ['kolorimeter', 'fotometer', 'spectrophotometer', 'absorbansmåler'], kategori: M, tags: ['måler'], modell: 'spektrofotometer',
    beskrivelse: 'Måler absorbans ved valgt bølgelengde (380–730 nm) og kan ta opp hele spekteret. Nullstill med en blindprøve først.', radius: 0.12, hoyde: 0.11, masse: 3200,
    slots: [{ id: 'kyvette', kind: 'i', navn: 'i prøverommet', accepts: ['kyvette'], pos: (_o, b) => { const a = anker('spektrofotometer', 'kyvette'); return [a[0], a[1] - (b ? 0.02 : 0), a[2]]; } }],
    state: { nm: 525, modus: 'absorbans', blank: 0, vis: null },
    kontroller: [{ type: 'skyver', felt: 'nm', navn: 'Bølgelengde', min: 380, max: 730, steg: 1, enhet: 'nm' }, { type: 'valg', felt: 'modus', navn: 'Viser', valg: [{ id: 'absorbans', navn: 'Absorbans' }, { id: 'transmittans', navn: 'Transmittans' }] },
      { type: 'knapp', navn: 'Nullstill med blindprøve', action: (o) => ({ a: 'nullstill', id: o.id }) }, { type: 'knapp', navn: 'Ta opp spektrum', action: (o) => ({ a: 'les-av', id: o.id, navn: 'spektrum' }) }] },
  { id: 'stoppeklokke', navn: 'Stoppeklokke', synonymer: ['klokke', 'timer', 'stopwatch'], kategori: M, tags: ['måler'], modell: 'stoppeklokke',
    beskrivelse: 'Måler tiden i forsøk med reaksjonsfart.', radius: 0.03, hoyde: 0.02, masse: 60, slots: [], state: { gar: false, tid: 0 },
    kontroller: [{ type: 'bryter', felt: 'gar', navn: 'Start / stopp' }, { type: 'knapp', navn: 'Nullstill', action: (o) => ({ a: 'nullstill', id: o.id }) }] },

  // ---- separasjon
  { id: 'trakt', navn: 'Trakt med filterpapir', synonymer: ['trakt', 'filtertrakt', 'funnel', 'filter'], kategori: F, tags: ['trakt'], modell: 'trakt', kapasitet: 60,
    beskrivelse: 'Glasstrakt med foldet filterpapir. Bunnfallet blir igjen i papiret, og det klare filtratet renner gjennom. Uten papir er den en vanlig trakt.', radius: 0.0375, hoyde: 0.12, masse: 48,
    slots: [underSpor(() => anker('trakt', 'stilk'))], state: { filterpapir: true }, kontroller: [{ type: 'bryter', felt: 'filterpapir', navn: 'Filterpapir' }] },
  { id: 'buchnertrakt', navn: 'Büchnertrakt', synonymer: ['buchner', 'sugetrakt', 'büchner funnel'], kategori: F, tags: ['trakt'], modell: 'buchnertrakt', kapasitet: 100,
    beskrivelse: 'Porselenstrakt med flat, hullete bunn til filtrering med sug. Settes i sugekolben.', radius: 0.04, hoyde: 0.12, masse: 190, slots: [],
    state: { filterpapir: true, vakuum: true }, kontroller: [{ type: 'bryter', felt: 'filterpapir', navn: 'Filterpapir' }, { type: 'bryter', felt: 'vakuum', navn: 'Vannstrålepumpe' }] },
  { id: 'liebigkjoler', navn: 'Liebigkjøler', synonymer: ['kjøler', 'condenser', 'vannkjøler'], kategori: F, tags: ['kjøler'], modell: 'liebigkjoler',
    beskrivelse: 'Kjøler damp til væske. Kaldt vann går inn nederst og ut øverst.', radius: 0.03, hoyde: 0.36, masse: 190, trenger: 'klemme',
    slots: [underSpor((o, v, b) => (b && v && allongeTil(o, b, v) !== null ? allongeende(ALLONGE.min) : anker('liebigkjoler', 'ut')), 'under utløpet')], state: { vann: true }, kontroller: [{ type: 'bryter', felt: 'vann', navn: 'Kjølevann' }] },
  { id: 'destillasjonsbro', navn: 'Destillasjonshode', synonymer: ['destillasjonsbro', 'stillhead', 'claisenhode'], kategori: F, tags: ['bro'], modell: 'destillasjonsbro',
    beskrivelse: 'Leder dampen fra kolben over i kjøleren. Termometeret måler damptemperaturen, altså kokepunktet til det som destillerer over.', radius: 0.03, hoyde: 0.12, masse: 70,
    slots: [
      { id: 'kjoler', kind: 'munn', navn: 'i sidearmen', accepts: ['kjøler'], tilt: kjolerTilt, pos: (_o, b) => origo(b, anker('destillasjonsbro', 'kjoler'), anker('liebigkjoler', 'inn'), kjolerTilt()) },
      { id: 'termometer', kind: 'munn', navn: 'i termometerhylsa', accepts: ['sonde'], pos: (_o, b) => { const a = anker('destillasjonsbro', 'termometer'), k = anker('destillasjonsbro', 'kjoler'); return origo(b, [a[0], Math.min(a[1], k[1] + 0.0202 - 0.0125), a[2]], b ? festepunkt(b) : [0, 0, 0], 0); } },
    ] },
  { id: 'kromatografipapir', navn: 'Kromatografipapir', synonymer: ['papirkromatografi', 'filterpapirstrimmel'], kategori: F, tags: ['papir'], modell: 'kromatografipapir',
    beskrivelse: 'Papirstrimmel der fargestoffer skilles fordi de følger løpemiddelet ulikt langt.', radius: 0.02, hoyde: 0.12, masse: 0.8, slots: [], state: { front: 0, flekker: [] } },
  { id: 'tlcplate', navn: 'TLC-plate', synonymer: ['tynnsjiktsplate', 'tynnsjiktkromatografi', 'tlc'], kategori: F, tags: ['papir'], modell: 'tlcplate',
    beskrivelse: 'Plate med tynt lag silikagel til tynnsjiktskromatografi. Stoffer identifiseres med Rf-verdien.', radius: 0.02, hoyde: 0.08, masse: 2, slots: [], state: { front: 0, flekker: [] } },

  // ---- elektrokjemi
  { id: 'multimeter', navn: 'Multimeter', synonymer: ['voltmeter', 'amperemeter', 'spenningsmåler', 'ohmmeter'], kategori: 'Elektrisitet', tags: ['måler', 'strøm'], modell: 'multimeter',
    beskrivelse: 'Måler spenning, strøm og motstand. Voltmeteret kobles i parallell, amperemeteret i serie, og motstand måles uten spenning på.', radius: 0.05, hoyde: 0.035, masse: 320, slots: [], state: { modus: 'V', vis: 0, rok: false },
    kontroller: [{ type: 'valg', felt: 'modus', navn: 'Måleområde', valg: [{ id: 'V', navn: 'Spenning (V)' }, { id: 'mV', navn: 'Spenning (mV)' }, { id: 'A', navn: 'Strøm (A)' }, { id: 'mA', navn: 'Strøm (mA)' }, { id: 'ohm', navn: 'Motstand (Ω)' }] }] },
  { id: 'stromforsyning', navn: 'Strømforsyning 0–15 V', synonymer: ['spenningskilde', 'likestrømskilde', 'power supply'], kategori: 'Elektrisitet', tags: ['strøm'], modell: 'stromforsyning',
    beskrivelse: 'Likespenning opptil 15 V med strømbegrensning. Plusspolen gir anoden, minuspolen katoden i en elektrolyse.', radius: 0.11, hoyde: 0.13, masse: 2600, slots: [], state: { pa: false, U: 6, Imaks: 2, I: 0, Uut: 0, begrenset: false },
    kontroller: [{ type: 'bryter', felt: 'pa', navn: 'På' }, { type: 'skyver', felt: 'U', navn: 'Spenning', min: 0, max: 15, steg: 0.1, enhet: 'V' }, { type: 'skyver', felt: 'Imaks', navn: 'Strømgrense', min: 0.1, max: 3, steg: 0.1, enhet: 'A' }] },
  { id: 'elektrode', navn: 'Elektrodestang', synonymer: ['elektrode', 'metallstrimmel', 'grafittstang', 'electrode'], kategori: E, tags: ['elektrode'], modell: 'elektrode',
    beskrivelse: 'Metallstrimmel eller grafittstang til galvaniske celler og elektrolyse. Vei den før og etter for å kontrollere Faradays lov.', radius: 0.012, hoyde: 0.1,
    masse: (o) => o.state.masse ?? elektrodeMasse(o.state.sub, o.storrelse), storrelser: Object.entries(ELEKTRODEFORM).map(([id, f]) => ({ id, navn: f.navn })), state: { sub: 'Cu', belegg: {} },
    slots: [{ id: 'over', kind: 'i', navn: 'over', accepts: ['måleglass', 'reagensrør'], tilt: () => Math.PI, pos: (_o, b) => [0, b ? hoydeAv(b) : 0.16, 0], krav: roroverKrav }],
    kontroller: [{ type: 'valg', felt: 'sub', navn: 'Materiale', valg: ELEKTRODER.map(({ id, navn }) => ({ id, navn })) }] },
  { id: 'saltbro', navn: 'Saltbro', synonymer: ['ionebro', 'salt bridge', 'KNO3-bro', 'filterpapirbro'], kategori: E, tags: ['verktøy'], modell: 'saltbro', storrelser: [{ id: 'glass', navn: 'U-rør med gelé' }, { id: 'papir', navn: 'Filterpapir fuktet med KNO₃' }],
    beskrivelse: 'U-rør med kaliumnitrat i gelé. Lar ioner vandre mellom halvcellene så ladningene utjevnes, uten at løsningene blandes.', radius: 0.055, hoyde: 0.09, masse: 45, slots: [], state: { fra: null, til: null } },
  { id: 'lyspaere', navn: 'Lyspære i sokkel', synonymer: ['pære', 'lampe', 'glødelampe', 'light bulb'], kategori: 'Elektrisitet', tags: ['strøm'], modell: 'lyspaere',
    beskrivelse: 'Liten glødepære. Glødetråden får mye større motstand når den blir varm. Ryker hvis spenningen blir mye høyere enn merket på sokkelen.', radius: 0.035, hoyde: 0.06, masse: 35, slots: [], storrelser: PAERESTR, state: { lyser: 0, U: 0, I: 0, T: 20, rok: false } },
  { id: 'hoffmannapparat', navn: 'Hofmanns spaltingsapparat', synonymer: ['hofmann-apparat', 'vannspalting', 'hofmann voltameter', 'elektrolyseapparat'], kategori: E, tags: ['beholder', 'strøm'], modell: 'hoffmannapparat', kapasitet: 150,
    beskrivelse: 'Spalter vann med strøm og samler hydrogen og oksygen i hver sin arm. Volumforholdet blir 2 : 1. Fyll med fortynnet svovelsyre eller natriumsulfatløsning.', radius: 0.09, hoyde: 0.5, masse: 1300, slots: [],
    state: { H2mL: 0, O2mL: 0 } },

  // ---- gass
  { id: 'gummipropp', navn: 'Gummipropp med glassrør', synonymer: ['propp', 'propp med glassrør', 'propp med hull', 'propp med slange', 'gassrør', 'stopper', 'avledningsrør'], kategori: GA, tags: ['propp'], modell: 'gummipropp',
    beskrivelse: 'Tetter kolber og reagensrør. Gassen ledes ut gjennom røret og videre i en slange. Uten slange er røret lukket med en klype.', radius: 0.02, hoyde: 0.08, masse: 14, slots: [], state: { apen: false },
    kontroller: [{ type: 'bryter', felt: 'apen', navn: 'Åpent rør' }] },

  // ---- verktøy
  { id: 'spatel', navn: 'Spatel', synonymer: ['skje', 'spatula', 'kjemikalieskje'], kategori: VK, tags: ['verktøy', 'holder'], modell: 'spatel', beskrivelse: 'Til å ta ut faste stoffer med. Tørk av den mellom hvert stoff.', kapasitet: 2, radius: 0.02, hoyde: 0.18, masse: 18, slots: [] },
  { id: 'glasstav', navn: 'Glasstav', synonymer: ['rørepinne', 'glass rod', 'rørestav'], kategori: VK, tags: ['verktøy'], modell: 'glasstav', beskrivelse: 'Til å røre med og til å lede væsken når du heller.', radius: 0.01, hoyde: 0.2, masse: 14, slots: [] },
  { id: 'pinsett', navn: 'Pinsett', synonymer: ['tweezers', 'pinsett'], kategori: VK, tags: ['verktøy', 'holder'], modell: 'pinsett', modeller: { lang: 'pinsett_lang' }, storrelser: [{ id: 'kort', navn: 'Spiss, 13 cm' }, { id: 'lang', navn: 'Lang, 25 cm' }], beskrivelse: 'Til å gripe faste biter, for eksempel natrium, sinkbiter eller lodd, og ta dem ut igjen av glasset. Den lange når ned i reagensrør og kolber.', kapasitet: 2, radius: 0.015, hoyde: 0.13, masse: 16, slots: [] },
  { id: 'digeltang', navn: 'Digeltang', synonymer: ['tang', 'crucible tongs'], kategori: VK, tags: ['verktøy', 'holder'], modell: 'digeltang', beskrivelse: 'Lang tang til varme digler og til å holde magnesiumbånd i flammen.', kapasitet: 4, radius: 0.02, hoyde: 0.22, masse: 110, slots: [] },
  { id: 'drapeteller', navn: 'Dråpeteller', synonymer: ['pasteurpipette', 'dråpepipette', 'engangspipette', 'dropper'], kategori: VK, tags: ['verktøy', 'holder'], modell: 'drapeteller', beskrivelse: 'Plastpipette som gir dråper på ca. 0,05 mL.', kapasitet: 3, radius: 0.01, hoyde: 0.15, masse: 2, slots: [] },
  { id: 'pipette', navn: 'Helpipette med pipettefyller', synonymer: ['pipette', 'fullpipette', 'målepipette', 'volumetric pipette'], kategori: M, tags: ['verktøy', 'holder'], modell: 'pipette', modeller: { 1: 'pipette_liten', 5: 'pipette_liten' }, beskrivelse: 'Overfører et bestemt volum med liten usikkerhet: ±0,03 mL med 25 mL, ±0,015 mL med 5 mL og ±0,01 mL med 1 mL.',
    storrelser: mL(1, 5, 10, 25), standard: '25', kapasitet: 25, radius: 0.015, hoyde: 0.42, masse: 60, slots: [] },
  { id: 'sproyteflaske', navn: 'Sprøyteflaske', synonymer: ['vannflaske', 'spruteflaske', 'wash bottle', 'destillert vann'], kategori: VK, tags: ['flaske', 'flatbunn'], modell: 'sproyteflaske', beskrivelse: 'Plastflaske med destillert vann til skylling, fortynning og til å fylle opp til merket.', kapasitet: 500, radius: 0.035, hoyde: 0.2, masse: 45, slots: [] },
  { id: 'fyrstikk', navn: 'Fyrstikk', synonymer: ['match', 'fyrstikker'], kategori: V, tags: ['flis', 'lys'], modell: 'fyrstikk', beskrivelse: 'Brenner i omtrent 15 sekunder.', radius: 0.02, hoyde: 0.045, masse: 0.1, slots: [], state: { tent: false, glor: false, rest: 1 }, kontroller: [tennKnapp] },
  { id: 'treflis', navn: 'Treflis', synonymer: ['blomsterpinne', 'glødende trepinne', 'splint', 'flis'], kategori: GA, tags: ['flis', 'lys'], modell: 'treflis', beskrivelse: 'Til gassprøver. Glødende flis flammer opp i oksygen. Brennende flis gir pop med hydrogen og slukner i karbondioksid.', radius: 0.03, hoyde: 0.15, masse: 0.6, slots: [], state: { tent: false, glor: false, rest: 1 }, kontroller: [tennKnapp] },
  { id: 'lighter', navn: 'Lighter', synonymer: ['tenner', 'gasstenner'], kategori: V, tags: ['flis', 'lys'], modell: 'lighter', beskrivelse: 'Langskaftet gasslighter til å tenne brenneren med. Med en slange på tuten kan den også slippe butan uten flamme, for eksempel ned i en målesylinder med vann.', radius: 0.02, hoyde: 0.2, masse: 90, slots: [], state: { tent: false, glor: false, rest: 1, gass: false, brensel: 'butan', brenselG: 5 }, kontroller: [tennKnapp, { type: 'bryter', felt: 'gass', navn: 'Slipp gass uten flamme' }] },
  { id: 'flammetrad', navn: 'Platinatråd', synonymer: ['flammetråd', 'flammetest', 'magnesiastav'], kategori: VK, tags: ['verktøy', 'holder'], modell: 'flammetrad', beskrivelse: 'Dyppes i saltsyre og salt og holdes i den blå flammen. Metallionet viser seg på flammefargen.', kapasitet: 0.2, radius: 0.015, hoyde: 0.18, masse: 6, slots: [],
    kontroller: [{ type: 'knapp', navn: 'Rens tråden', action: (o) => ({ a: 'nullstill', id: o.id }) }] },
  { id: 'lakmuspapir', navn: 'Lakmuspapir', synonymer: ['litmus paper', 'rødt lakmus', 'blått lakmus', 'lakmus'], kategori: M, tags: ['papir', 'verktøy'], modell: 'lakmuspapir', beskrivelse: 'Blått papir blir rødt i syre, rødt papir blir blått i base. Fuktet papir kan også vise sure og basiske gasser.', radius: 0.01, hoyde: 0.06, masse: 0.1, slots: [],
    storrelser: [{ id: 'blått', navn: 'Blått' }, { id: 'rødt', navn: 'Rødt' }], state: { pH: null, farge: null } },
  { id: 'phpapir', navn: 'Universalindikatorpapir', synonymer: ['ph-papir', 'indikatorpapir', 'ph paper'], kategori: M, tags: ['papir', 'verktøy'], modell: 'phpapir', beskrivelse: 'Papir med flere indikatorer. Fargen sammenlignes med skalaen på esken og gir pH på omtrent én enhet nær.', radius: 0.01, hoyde: 0.06, masse: 0.1, slots: [], state: { pH: null, farge: null } },
  { id: 'magnet', navn: 'Stavmagnet', synonymer: ['magnet', 'bar magnet'], kategori: VK, tags: ['verktøy', 'holder'], modell: 'magnet', beskrivelse: 'Trekker til seg jern, nikkel og kobolt, men ikke jern(II)sulfid. Skiller jern fra blandinger.', kapasitet: 20, radius: 0.03, hoyde: 0.012, masse: 60, slots: [] },
  { id: 'uvlampe', navn: 'UV-lampe', synonymer: ['ultrafiolett lampe', 'blacklight', 'uv lamp'], kategori: A, tags: ['strøm'], modell: 'uvlampe', beskrivelse: 'UV-lys som får enkelte stoffer til å fluorescere og kan sette i gang radikalreaksjoner. Kortbølget lys (254 nm) viser fargeløse stoffer som mørke flekker på TLC-plater. Se aldri rett inn i lyset.', radius: 0.05, hoyde: 0.06, masse: 300, slots: [underLampa], state: { pa: false, nm: '365' },
    kontroller: [{ type: 'bryter', felt: 'pa', navn: 'På' }, { type: 'valg', felt: 'nm', navn: 'Bølgelengde', valg: [{ id: '365', navn: '365 nm (langbølget)' }, { id: '254', navn: '254 nm (kortbølget)' }] }] },
  { id: 'vernebriller', navn: 'Vernebriller og hansker', synonymer: ['briller', 'hansker', 'hms', 'verneutstyr', 'goggles'], kategori: A, tags: [], modell: 'verneskjold', beskrivelse: 'Bruk vernebriller i alle forsøk. Hansker trengs når stoffene er etsende eller giftige.', radius: 0.08, hoyde: 0.06, masse: 120, slots: [] },
];

const BESTEMT: Record<EquipmentId, string> = {
  begerglass: 'begerglasset', erlenmeyerkolbe: 'erlenmeyerkolben', reagensror: 'reagensrøret', malesylinder: 'målesylinderen', malekolbe: 'målekolben',
  rundkolbe: 'rundkolben', sugekolbe: 'sugekolben', byrette: 'byretta', skilletrakt: 'skilletrakten', urglass: 'urglasset', petriskal: 'petriskåla',
  inndampingsskal: 'inndampingsskåla', digel: 'digelen', glasskar: 'glasskaret', kalorimeter: 'kalorimeteret', kyvette: 'kyvetten', 'u-ror': 'U-røret',
  gassproyte: 'gassprøyta', reagensflaske: 'reagensflaska', morter: 'morteren', stativ: 'stativet', byretteklemme: 'byretteklemma', klemme: 'klemma',
  stativring: 'stativringen', reagensrorstativ: 'reagensrørstativet', trefot: 'trefoten', bunsenbrenner: 'bunsenbrenneren', varmeplate: 'varmeplata',
  rorermagnet: 'rørermagneten', telys: 'telyset', stearinlys: 'stearinlyset', alkoholbrenner: 'spritbrenneren', vekt: 'vekta', termometer: 'termometeret',
  temperatursensor: 'temperatursensoren', phmeter: 'pH-meteret', phelektrode: 'pH-elektroden', konduktivitetsmaler: 'ledningsevnemåleren',
  spektrofotometer: 'spektrofotometeret', stoppeklokke: 'stoppeklokka', trakt: 'trakten', buchnertrakt: 'Büchnertrakten', liebigkjoler: 'liebigkjøleren',
  destillasjonsbro: 'destillasjonshodet', kromatografipapir: 'kromatografipapiret', tlcplate: 'TLC-plata', multimeter: 'multimeteret',
  stromforsyning: 'strømforsyningen', elektrode: 'elektroden', saltbro: 'saltbroen', lyspaere: 'lyspæra', hoffmannapparat: 'Hofmann-apparatet',
  gummipropp: 'gummiproppen', spatel: 'spatelen', glasstav: 'glasstaven', pinsett: 'pinsetten', digeltang: 'digeltanga', drapeteller: 'dråpetelleren',
  pipette: 'pipetta', sproyteflaske: 'sprøyteflaska', fyrstikk: 'fyrstikka', treflis: 'treflisa', lighter: 'lighteren', flammetrad: 'platinatråden',
  lakmuspapir: 'lakmuspapiret', phpapir: 'universalindikatorpapiret', magnet: 'stavmagneten', uvlampe: 'UV-lampa', vernebriller: 'vernebrillene', ...BESTEMT_STROM, ...BESTEMT_EKSTRA, ...BESTEMT_FAG,
};

// Fotavtrykk og høyde følger av profilen eller 3D-modellen der de finnes.
const EKSTRA = lagEkstra({ PA_FLATE, velter, iSpor, tennKnapp, metaller: ELEKTRODER, radPaa, hoyde: hoydeAv, radius: rYtre, ligger: (o) => hvile(o).halvlengde > 0, navn: (o) => utstyr(o.type).navn }), VARIANTER = { ...VARIANTER_STROM, ...VARIANTER_EKSTRA, ...VARIANTER_FAG };
CATALOG.push(...STROMUTSTYR, ...EKSTRA.katalog, ...lagFag({ velter, iKlemme, under: () => underKlemme('kolbeklemme'), klemmer: KLEMMES.filter((t) => t !== 'elektrode'), radius: rYtre, navn: (o) => utstyr(o.type).navn, profil: profilAv, platesenter: () => anker('varmeplate', 'topp') }));
for (const d of CATALOG) {
  d.bestemt = BESTEMT[d.id];
  if (KONTAKTER[d.id]) d.kontakter = KONTAKTER[d.id];
  const p = d.profil?.(standardStorrelse(d) ?? ''), m = d.modell ? MODELL_INFO[d.modell] : undefined;
  if (p) { d.hoyde = p.height * cm; d.radius = Math.max(...p.outer.map((q) => q[0])) * cm; }
  else if (m) { d.hoyde = m.max[1]; d.radius = m.ligger || d.tags.includes('klype') || d.tags.includes('skrivesak') ? 0.015 : Math.max(m.max[0], -m.min[0], m.max[2]); }
}

const etterId = new Map([...CATALOG, ...EKSTRA.skjult].map((d) => [d.id, d])); // det skjulte utstyret finnes bare som del av noe annet
export function standardStorrelse(d: EquipmentDef): string | undefined { return d.standard ?? d.storrelser?.[0].id; }

/** Små bokstaver, uten æøå, bindestrek og mellomrom: 'Reagens-rør' → 'reagensror'. */
export const norm = (s: string) => s.toLowerCase().replace(/[æä]/g, 'ae').replace(/[øö]/g, 'o').replace(/å/g, 'a').replace(/ü/g, 'u').replace(/[^a-z0-9]/g, '');
const etterNavn = new Map<string, EquipmentDef>();
for (const d of CATALOG) for (const n of [...d.synonymer].reverse()) etterNavn.set(norm(n), d);
for (const d of CATALOG) for (const n of [d.navn, d.id]) etterNavn.set(norm(n), d);

/** Ting med eget navn som er en utgave av noe annet: 'sinkplate' er en elektrode, 'sitron' er en frukt. */
export const variant = (navn: string) => (etterId.has(navn) ? undefined : VARIANTER[norm(navn)]);
export function finnUtstyr(id: string): EquipmentDef | undefined { return etterId.get(id) ?? etterNavn.get(norm(id)) ?? etterId.get(VARIANTER[norm(id)]?.type ?? ''); }
/** Slår opp utstyr på id, navn eller synonym. Kaster hvis det ikke finnes. */
export function utstyr(id: EquipmentId): EquipmentDef {
  const d = finnUtstyr(id);
  if (!d) throw new Error(`Ukjent utstyr: ${id}`);
  return d;
}

/** Søk til utstyrspanelet: treff i starten av navnet først, så synonymer, så hvor som helst. */
export function sokUtstyr(q: string): EquipmentDef[] {
  const n = norm(q);
  if (!n) return CATALOG;
  const poeng = (d: EquipmentDef): number => {
    const navn = norm(d.navn), syn = d.synonymer.map(norm);
    if (navn === n || norm(d.id) === n) return 100;
    if (navn.startsWith(n)) return 80;
    if (syn.includes(n)) return 75;
    if (syn.some((s) => s.startsWith(n))) return 60;
    if (navn.includes(n)) return 50;
    if (syn.some((s) => s.includes(n))) return 40;
    if (norm(d.kategori).startsWith(n)) return 20;
    if (n.length > 3 && norm(d.beskrivelse).includes(n)) return 10;
    return 0;
  };
  return CATALOG.map((d, i) => ({ d, i, p: poeng(d) })).filter((x) => x.p > 0).sort((a, b) => b.p - a.p || a.i - b.i).map((x) => x.d);
}

/** Nominelt volum i mL (det som står på glasset). */
export const kapasitet = (o: LabObject): number => profilAv(o)?.capacity ?? (o.type === 'pipette' ? parseFloat(o.storrelse ?? '25') : utstyr(o.type).kapasitet ?? 0);
/** Volum opp til randen i mL. */
const randlager = new WeakMap<P.GlassProfile, number>();
export function randvolum(o: LabObject): number {
  const p = profilAv(o);
  if (!p) return kapasitet(o);
  let v = randlager.get(p);
  if (v === undefined) randlager.set(p, (v = P.volumeAt(p.inner, p.height)));
  return v;
}
export const erBeholder = (d: EquipmentDef) => !!d.profil || !!d.kapasitet;
export function tommasse(o: LabObject): number { const m = utstyr(o.type).masse; return typeof m === 'function' ? m(o) : m ?? 0; }
