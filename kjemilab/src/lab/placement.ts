/** Plassering på benken, forslag til spor for dra-og-slipp, og hvilke handlinger som gir mening mellom to ting. */
import { CATALOG, erBeholder, erPropp, hvile, utstyr } from './catalog.ts';
import { kanFlyttePapir, skrapes } from './filterpapir.ts';
import { klem, qY, rot } from './geom.ts';
import { frossetFast, kanBoyes, kanGnis, kanMerkes, kanPusses, kanSkylles, kanTorkes, maalStreker, spatelNaa } from './grep.ts';
import { harBiter } from './gripe.ts';
import { blyantjobb, erArk } from './skrive.ts';
import type { Action, LabObject, ObjId, SlotDef, Vec3 } from './types.ts';
import { brennbartStov } from './uhell-regler.ts';
import { stor, type World } from './world.ts';

/** Arbeidsflaten på benken, m. */
export const BENK = { x: [-0.95, 0.95], z: [-0.32, 0.34] } as const;
const LUFT = 0.012;

/** Fotavtrykk som kapsel: linjestykke fra a til b med radius r. */
interface Avtrykk { a: [number, number]; b: [number, number]; r: number; /** Ligger flatt og skjuler ingenting. */ lav: boolean }
function avtrykk(o: LabObject, x: number, z: number, rotY = o.rotY): Avtrykk {
  const h = hvile(o), d = rot(qY(rotY), [h.halvlengde, 0, 0]);
  const r = h.halvlengde > 0 ? h.halvbredde : storsteRadius(o);
  return { a: [x - d[0], z - d[2]], b: [x + d[0], z + d[2]], r, lav: h.halvlengde > 0 || o.type === 'ark' };
}
const storsteRadius = (o: LabObject) => {
  const d = utstyr(o.type), p = d.profil?.(o.storrelse ?? '');
  return p ? Math.max(...p.outer.map((q) => q[0])) * 0.01 : d.radius;
};
function avstand(p: Avtrykk, q: Avtrykk): number {
  const til = (a: [number, number], b: [number, number], c: [number, number]) => {
    const dx = b[0] - a[0], dz = b[1] - a[1], l = dx * dx + dz * dz, t = l > 0 ? klem(((c[0] - a[0]) * dx + (c[1] - a[1]) * dz) / l, 0, 1) : 0;
    return Math.hypot(a[0] + t * dx - c[0], a[1] + t * dz - c[1]);
  };
  return Math.min(til(p.a, p.b, q.a), til(p.a, p.b, q.b), til(q.a, q.b, p.a), til(q.a, q.b, p.b)) - p.r - q.r;
}
/**
 * Alt på bordet som er i veien for `for_`, også det som står under en byrette eller i en klemme. Et papirark er ikke i veien for noe:
 * glass og stativ står oppå det, og det skyves inn under dem. Bare to ark kan ikke ligge på samme sted. `alt` tar med alt som ligger der.
 */
function opptatt(w: World, for_: LabObject, alt = false, uten?: ObjId): Avtrykk[] {
  const ut: Avtrykk[] = [], unntatt = for_.id;
  for (const o of w.objects.values()) {
    if (o.id === unntatt || o.id === uten || (o.type === 'saltbro' && o.state.fra) || (!alt && (o.type === 'ark') !== (for_.type === 'ark'))) continue;
    if (!o.parent) { ut.push(avtrykk(o, o.pos[0], o.pos[2])); continue; }
    if (tilhorer(w, o, unntatt)) continue;
    if (w.spor(o)?.kind === 'under') { const p = w.worldPose(o.id).pos; ut.push(avtrykk(o, p[0], p[2])); }
  }
  return ut;
}
function tilhorer(w: World, o: LabObject, id: ObjId): boolean { for (let x: LabObject | undefined = o; x?.parent; x = w.objekt(x.parent.id)) if (x.parent.id === id) return true; return false; }
const paaBenken = (f: Avtrykk) => [f.a, f.b].every(([x, z]) => x - f.r >= BENK.x[0] - 0.01 && x + f.r <= BENK.x[1] + 0.01 && z - f.r >= BENK.z[0] - 0.02 && z + f.r <= BENK.z[1] + 0.02);

/** `uten`: noe som er på vei bort derfra og ikke teller. */
export function kolliderer(w: World, o: LabObject, x: number, z: number, uten?: ObjId): boolean {
  const f = avtrykk(o, x, z);
  return !paaBenken(f) || opptatt(w, o, false, uten).some((q) => avstand(f, q) < 0.001);
}

/** Hvor mye som står rett foran eller bak hverandre sett fra den som jobber ved benken, 0–1. */
function skjuler(f: Avtrykk, andre: Avtrykk[]): number {
  if (f.lav) return 0; let mest = 0;
  for (const q of andre) if (!q.lav) mest = Math.max(mest, (f.r + q.r + 0.01 - Math.abs((f.a[0] + f.b[0] - q.a[0] - q.b[0]) / 2)) / (2 * Math.min(f.r, q.r) + 0.01));
  return klem(mest, 0, 1);
}
/** Første ledige plass, nærmest `naer` eller i sonen der slikt utstyr pleier å stå. */
export function ledigPlass(w: World, o: LabObject, naer?: [number, number]): [number, number] {
  const d = utstyr(o.type), h = hvile(o);
  const zPref = h.halvlengde > 0 || d.kategori === 'Verktøy' ? 0.24 : d.tags.includes('beholder') || d.tags.includes('varmekilde') ? 0.08 : -0.08;
  const [x0, z0] = naer ?? [0, zPref], andre = opptatt(w, o, o.type === 'ark' && !naer), kx = 1, kz = naer ? 1.15 : 2.2;
  let best: [number, number] = [klem(x0, -0.8, 0.8), klem(z0, -0.2, 0.25)], kost = Infinity, reserve = -Infinity;
  for (let i = -47; i <= 47; i++) for (let j = -16; j <= 17; j++) {
    const x = i * 0.02 + (naer ? x0 - Math.round(x0 / 0.02) * 0.02 : 0), z = j * 0.02 + (naer ? z0 - Math.round(z0 / 0.02) * 0.02 : 0);
    const k = Math.hypot((x - x0) * kx, (z - z0) * kz);
    if (k >= kost) continue;
    const f = avtrykk(o, x, z);
    if (!paaBenken(f)) continue;
    let min = Infinity;
    for (const q of andre) { min = Math.min(min, avstand(f, q)); if (min < LUFT && kost < Infinity) break; }
    const K = min >= LUFT && !naer ? k + 0.2 * skjuler(f, andre) : k; if (K >= kost) continue;
    if (min >= LUFT) { kost = K; best = [x, z]; } else if (kost === Infinity && min > reserve) { reserve = min; best = [x, z]; }
  }
  return [+best[0].toFixed(4), +best[1].toFixed(4)];
}

/** Et glass settes på arket, og et ark skyves inn under et glass. Gir hvor `b` skal: i et spor på et stativ, eller til et punkt på benken. */
export function plassPaaArk(w: World, b: LabObject, f: LabObject): { i: ObjId } | { til: [number, number] } | null {
  if ((b.type === 'ark') === (f.type === 'ark') || (b.type === 'ark' && f.type === 'stativ')) return null;
  let nederst: LabObject = f; while (nederst.parent) nederst = w.krev(nederst.parent.id);
  if (nederst === b) return null;
  if (nederst.type === 'stativ') return { i: nederst.id };
  const p = w.worldPose(f.id).pos; return { til: [p[0], p[2]] };
}

/** «ned i» + begerglasset, men «på vekta» og «i åpningen til kolben». */
/** «under glasset», men holder klemma en elektrode, er det den det står under. */
export function spornavn(w: World, f: LabObject, s: SlotDef | undefined): string | undefined {
  if (s?.navn !== 'under glasset') return s?.navn; const h = w.barn(f.id).find((b) => w.spor(b)?.kind === 'klemme');
  return !h ? 'under' : h.mix ? s.navn : `under ${w.navnB(h)}`;
}
function sted(navn: string | undefined, nb: string): string {
  if (!navn) return `i ${nb}`; if (/(^| )(i|på|rundt|over)$/.test(navn) || navn === 'under') return `${navn} ${nb}`; if (/^under .* /.test(navn)) return navn;
  return nb.includes(navn.slice(navn.lastIndexOf(' ') + 1)) ? navn : `${navn} til ${nb}`;
}
/** Staven på bøyd ledning står på bunnen av et glass og bærer seg selv. */
const krokfeil = (b: LabObject, F: ReturnType<typeof utstyr>, s: SlotDef): string | null => (b.type === 'elektrode' && b.storrelse === 'krok' && (s.kind === 'klemme' || (s.id === 'i' && !['begerglass', 'glasskar'].includes(F.id))) ? 'Karbonstaven på bøyd ledning står på bunnen og peker opp. Sett den rett ned i et begerglass eller et glasskar.' : null);
/** Kan `b` settes i `f`? Gir sporet, eller grunnen til at det ikke går. */
export function finnSpor(w: World, b: LabObject, f: LabObject, slot?: string): { slot: SlotDef } | { grunn: string } {
  const B = utstyr(b.type), F = utstyr(f.type), nb = w.navnB(b), nf = w.navnB(f);
  if (b === f) return { grunn: 'Kan ikke settes i seg selv.' };
  if (tilhorer(w, f, b.id)) return { grunn: `${stor(nf)} er allerede festet til ${nb}.` };
  if (slot && !F.slots.some((s) => s.id === slot)) return { grunn: `${F.navn} har ikke noe spor som heter «${slot}». Mulige: ${F.slots.map((s) => s.id).join(', ') || 'ingen'}.` };
  let grunn: string | null = null, fullt: string | null = null;
  for (const s of F.slots) {
    if (slot && s.id !== slot) continue;
    if (!s.accepts.some((t) => B.tags.includes(t))) continue;
    const k = s.stengt?.(f) ?? s.krav?.(f, b) ?? krokfeil(b, F, s);
    if (k) { grunn ??= k; continue; }
    const der = w.barn(f.id, s.id).filter((x) => x.id !== b.id);
    if (der.length >= (s.max ?? 1)) { fullt ??= `Det er ikke plass: ${w.navnB(der[0])} ${der.length > 1 ? `og ${der.length - 1} til ` : ''}er ${sted(s.navn, w.navnB(f)).replace(/^ned /, '')} allerede.`; continue; }
    if (s.bredde && der.length && [b, ...der].reduce((a, x) => a + (hvile(x).halvlengde ? 0 : 2 * hvile(x).halvbredde), 0) > s.bredde) { fullt ??= `Det er ikke plass til ${nb} ved siden av ${w.navnB(der[0])}.`; continue; }
    return { slot: s };
  }
  if (LYS.has(f.type) && HVELV.has(b.type)) grunn ??= `${stor(nb)} kan ikke stå på ${nf}. Hold det tomt og opp ned over flammen i stedet.`;
  return { grunn: grunn ?? fullt ?? `${B.navn} passer ikke ${slot ? `i sporet «${slot}» på` : 'i'} ${nf}.` };
}

export interface Sporforslag { i: ObjId; slot: string; navn: string; pos: Vec3; avstand: number }
/** Spor nær et punkt på benken der objektet kan festes, nærmeste først. */
export function forslagSpor(w: World, id: ObjId, naer?: Vec3, maks = 0.14): Sporforslag[] {
  const o = w.objekt(id);
  if (!o) return [];
  const p = naer ?? w.worldPose(id).pos, ut: Sporforslag[] = [];
  for (const f of w.objects.values()) {
    if (f === o || (o.parent?.id === f.id)) continue;
    for (const s of utstyr(f.type).slots) {
      const r = finnSpor(w, o, f, s.id);
      if (!('slot' in r)) continue;
      const P = w.worldPose(f.id), lokal = typeof s.pos === 'function' ? s.pos(f, o, w.slotverden) : s.pos, pos = rot(P.quat, lokal).map((v, i) => v + P.pos[i]) as Vec3;
      // Musa peker på benken: høyden teller lite.
      const d = Math.hypot(pos[0] - p[0], (pos[1] - p[1]) * 0.25, pos[2] - p[2]);
      if (d <= maks) ut.push({ i: f.id, slot: s.id, navn: sted(spornavn(w, f, s), w.navnB(f)), pos, avstand: d });
    }
  }
  return ut.sort((a, b) => a.avstand - b.avstand);
}

/** Handlingene som skal til for å ta fram noe med alt det trenger for å stå: byrette → stativ + klemme + byrette. */
export function taFramMedStotte(w: World, type: string, id: ObjId, ekstra: Partial<Extract<Action, { a: 'ta-fram' }>> = {}): Action[] {
  const d = utstyr(type), ut: Action[] = [];
  const ta: Action = { a: 'ta-fram', type: d.id, id, ...ekstra };
  if (!d.trenger) return [ta];
  const proto: LabObject = { id: '__ny', type: d.id, storrelse: ekstra.storrelse ?? d.standard ?? d.storrelser?.[0].id, pos: [0, 0, 0], rotY: 0, state: { ...d.state } };
  // Det stativet man nettopp tok fram, før et som alt er i bruk
  const holdere = [...w.objects.values()].reverse().sort((a, b) => Number(w.barn(a.id).length > 0) - Number(w.barn(b.id).length > 0));
  for (const f of holdere) if (f.type === d.trenger && 'slot' in finnSpor(w, proto, f)) return [ta, { a: 'plasser', id, i: f.id }];
  let n = 1; const ny = () => { while (w.objekt(`${d.trenger}${n}`)) n++; return `${d.trenger}${n}`; };
  const holder = ny();
  ut.push(...taFramMedStotte(w, d.trenger, holder), ta, { a: 'plasser', id, i: holder });
  return ut;
}

export interface Mulig { action: Action; navn: string }
/** Handlinger for ett objekt, eller for å bruke `a` på `b`. Mest nærliggende først. */
export function mulige(w: World, a: ObjId, b?: ObjId): Mulig[] { return b === undefined || a === b ? alene(w, a) : sammen(w, a, b); }

const annetRot = (w: World, id: ObjId): boolean => [...w.objects.values()].some((o) => o.id !== id && (o.state.knust || o.state.sprukket || (o.state.veltet && !o.parent)));
function alene(w: World, id: ObjId): Mulig[] {
  const o = w.objekt(id); if (!o) return [];
  const d = utstyr(o.type), ut: Mulig[] = [], legg = (action: Action, navn: string) => ut.push({ action, navn });
  const rot = o.state.knust || o.state.sprukket || (o.state.veltet && !o.parent);
  if (rot) { legg({ a: 'rydd-opp', id }, o.state.knust ? 'Fei opp skårene' : o.state.sprukket ? 'Kast det sprukne glasset' : 'Reis opp og tørk av'); if (annetRot(w, id)) legg({ a: 'rydd-opp' }, 'Rydd opp alt etter uhellet'); if (o.state.knust) return ut; }
  if (o.state.tent !== undefined && !d.kontroller?.some((k) => k.type === 'knapp' && k.navn.startsWith('Tenn'))) legg(o.state.tent ? { a: 'slukk', id } : { a: 'tenn', id }, o.state.tent ? 'Slukk' : 'Tenn');
  if (w.barn(id, 'ror').some((x) => !x.state.veltet)) legg({ a: 'tipp', id }, 'Tipp kolben, så det lille røret velter');
  for (const k of d.kontroller ?? []) if (k.type === 'knapp') { const action = k.action(o); legg(action, action.a === 'tenn' ? 'Tenn' : action.a === 'slukk' ? 'Slukk' : k.navn); }
  if (o.mix && !o.mix.isEmpty && d.profil && o.type !== 'gassproyte') {
    if (o.type !== 'morter' && o.type !== 'byrette') legg({ a: 'rør', id }, 'Rør om');
    if (d.tags.includes('kolbe') || d.tags.includes('reagensrør') || o.type === 'skilletrakt') legg({ a: 'rist', id }, o.type === 'skilletrakt' ? 'Rist' : 'Sving');
  }
  if (o.type === 'hoffmannapparat' && o.state.H2mL + o.state.O2mL >= 0.05) legg({ a: 'nullstill', id }, 'Slipp ut gassen');
  if (o.type === 'lyspaere' && o.state.rok) legg({ a: 'nullstill', id }, 'Skru i ny pære');
  if (w.reading(id)) legg({ a: 'les-av', id }, 'Les av og noter');
  const vaat = (o.state.vaat ?? 0) > 0.05;
  if (kanSkylles(o) && !o.state.bleket && !o.state.fuktet && !(o.type === 'saltbro' && o.state.fra)) legg({ a: 'skyll', id }, d.tags.includes('papir') ? 'Fukt papiret med vann' : 'Skyll med destillert vann');
  if (vaat || o.type === 'kyvette') legg({ a: 'tørk', id }, 'Tørk med papir');
  if (kanGnis(o) && Object.values((o.state.belegg ?? {}) as Record<string, number>).some((n) => n > 1e-6)) legg({ a: 'tørk', id, gni: true }, 'Gni på belegget med papir');
  if (kanPusses(o) && o.state.sub !== 'C') legg({ a: 'puss', id }, w.objekt(o.parent?.id ?? '')?.mix ? 'Ta opp og puss blankt' : 'Puss metallet blankt');
  if (kanBoyes(o)) legg({ a: 'bøy', id }, 'Bøy stykket');
  if (o.type === 'skilletrakt' && w.barn(id, 'munn').some(erPropp)) legg({ a: 'luft', id }, 'Luft ut med stilken opp');
  if (kanMerkes(o) && (o.mix?.volume ?? 0) > 0.05) legg({ a: 'merk', id }, 'Sett tusjstrek ved væskeflata');
  if (maalStreker(o).cm.length > 1) legg({ a: 'merk', id, del: 5 }, 'Del avstanden mellom strekene i fem');
  if (frossetFast(w, o)) legg({ a: 'løft', id }, 'Løft glasset');
  const fast = w.sitterFast(o);
  if (o.parent && !fast) legg({ a: 'løsne', id }, o.parent.slot === 'hylse' ? 'Ta av' : 'Ta ut');
  if (o.mix && !o.mix.isEmpty) legg({ a: 'tøm', id }, 'Tøm og skyll');
  for (const s of w.tubes) if (s.fra === id || s.til === id) legg({ a: 'koble-fra', fra: s.fra, til: s.til }, `Koble fra ${s.med === 'saltbro' ? 'saltbroen' : s.med === 'slange' ? 'slangen' : `ledningen til ${w.navnB(s.fra === id ? s.til : s.fra)}`}`);
  if (!fast) legg({ a: 'fjern', id }, 'Rydd bort');
  return ut;
}

const LEDER = (o: LabObject) => { const t = utstyr(o.type).tags; return t.includes('elektrode') || (t.includes('strøm') && o.type !== 'uvlampe'); };
const harPoler = (o: LabObject) => o.type !== 'elektrode';

/** Verktøy som tåler å holdes i flammen. */
const IFLAMMEN = new Set(['flammetrad', 'tang', 'digeltang', 'spatel']);
function sammen(w: World, ia: ObjId, ib: ObjId): Mulig[] {
  const a = w.objekt(ia), b = w.objekt(ib); if (!a || !b || a.state.knust || b.state.knust) return [];
  const A = utstyr(a.type), B = utstyr(b.type), na = w.navnB(a), nb = w.navnB(b), ut: Mulig[] = [], legg = (action: Action, navn: string) => ut.push({ action, navn });
  const flis = A.tags.includes('flis'), flammekilde = b.type === 'bunsenbrenner' || BRENNER.has(b.type), papir = a.type === 'lakmuspapir' || a.type === 'phpapir';

  if (flis && b.state.tent !== undefined && !b.state.tent) legg({ a: 'tenn', id: ib }, `Tenn ${nb}`);
  if (flammekilde && a.state.tent !== undefined && !a.state.tent && b.state.tent) legg({ a: 'tenn', id: ia }, `Tenn ${na} i flammen`);
  if (b.type === 'hoffmannapparat' && flis && (a.state.tent || a.state.glor)) for (const g of ['H2', 'O2'] as const) if ((b.state[`${g}mL`] ?? 0) >= 1) legg({ a: 'test', verktoy: ia, i: ib, hvor: 'munning', arm: g }, `Test gassen i ${g === 'H2' ? 'hydrogenarmen' : 'oksygenarmen'}`);
  if (flis && (a.state.tent || a.state.glor) && b.mix && B.profil) legg({ a: 'test', verktoy: ia, i: ib, hvor: 'munning' }, a.state.tent ? 'Før flammen til åpningen' : 'Før den glødende flisa til åpningen');
  if (papir && b.mix) { if (b.mix.volume > 0.05) legg({ a: 'test', verktoy: ia, i: ib, hvor: 'væske' }, 'Dypp papiret i væsken'); if (B.profil) legg({ a: 'test', verktoy: ia, i: ib, hvor: 'munning' }, 'Hold fuktet papir over åpningen'); }
  if (a.type === 'flammetrad' && b.mix && !b.mix.isEmpty) legg({ a: 'test', verktoy: ia, i: ib, hvor: 'væske' }, 'Dypp tråden');
  if (flammekilde && b.state.tent && a.mix && (IFLAMMEN.has(a.type) || a.type === 'reagensror')) legg({ a: 'test', verktoy: ia, i: ib, hvor: 'flamme', s: a.type === 'reagensror' ? 20 : 6 }, 'Hold i flammen');
  if (LYS.has(b.type) && b.state.tent && a.mix && A.profil && !w.barn(ia, 'munn').length && (a.mix.state.gas.CO2 ?? 0) > 1e-3) legg({ a: 'hell', fra: ia, til: ib }, `Hell gassen over ${nb}`);
  if ((LYS.has(b.type) || b.type === 'bunsenbrenner') && b.state.tent && a.mix && A.profil && brennbartStov(a.mix)) legg({ a: 'hell', fra: ia, til: ib }, `Dryss pulveret over ${nb}`);
  if (LYS.has(a.type) && a.state.tent && b.mix && B.profil && a.type !== 'alkoholbrenner') legg({ a: 'test', verktoy: ia, i: ib, hvor: 'munning' }, `Senk ${na} ned i ${nb}`);
  if (LYS.has(b.type) && b.state.tent && a.mix?.isEmpty && HVELV.has(a.type) && !a.parent) legg({ a: 'test', verktoy: ia, i: ib, s: 30 }, `Hold ${na} opp ned over flammen`);
  if (a.type === 'pinsett' && b.mix?.state.solids.some((l) => l.sub.startsWith('nylon'))) legg({ a: 'test', verktoy: ia, i: ib }, 'Grip hinnen og trekk opp en tråd');
  if (a.type === 'pinsett' && a.mix?.isEmpty && harBiter(b)) legg({ a: 'test', verktoy: ia, i: ib }, 'Ta opp bitene med pinsetten');
  if (a.type === 'pinsett' && a.mix && !a.mix.isEmpty && b.mix && (B.profil || B.tags.includes('skål'))) legg({ a: 'hell', fra: ia, til: ib }, `Legg bitene i ${nb}`);
  if (erArk(b) && a.type === 'blyant' && blyantjobb(b)) legg({ a: 'test', verktoy: ia, i: ib }, { front: 'Merk av fronten', ringer: 'Tegn en ring rundt hver flekk', linje: 'Tegn startlinja' }[blyantjobb(b)!]);
  if (a.type === 'linjal' && maalStreker(b).cm.length) legg({ a: 'test', verktoy: ia, i: ib }, 'Mål avstanden mellom tusjstrekene');
  if (a.type === 'tusj' && kanMerkes(b) && (b.mix?.volume ?? 0) > 0.05) legg({ a: 'merk', id: ib }, 'Sett strek ved væskeflata');
  if (a.type === 'sproyteflaske' && kanSkylles(b)) legg({ a: 'skyll', id: ib }, B.tags.includes('papir') ? 'Fukt papiret med vann' : `Skyll ${nb}`);
  if (kanSkylles(a) && !A.tags.includes('papir') && b.mix && B.profil && /avfall/i.test(b.etikett ?? '')) legg({ a: 'skyll', id: ia, over: ib }, `Skyll ${na} over ${nb}`);
  if (a.type === 'torkepapir' && kanTorkes(b)) { legg({ a: 'tørk', id: ib }, `Tørk ${nb}`); if (kanGnis(b)) legg({ a: 'tørk', id: ib, gni: true }, `Gni på ${nb}`); }
  if (a.type === 'sandpapir' && kanPusses(b)) legg({ a: 'puss', id: ib }, 'Puss metallet blankt');
  if (['digeltang', 'tang', 'spatel'].includes(a.type) && a.mix?.isEmpty && b.type === 'urglass' && kanPusses(b)) legg({ a: 'puss', id: ib, med: ia }, 'Skrap metallet blankt');
  if (erArk(b) && a.type === 'linjal') legg({ a: 'test', verktoy: ia, i: ib }, 'Mål fra startlinja');
  if (a.type === 'magnet' && b.mix) legg({ a: 'test', verktoy: ia, i: ib }, 'Før magneten bort til');

  for (const [ror, glass] of [[b, a], [a, b]]) if (ror.type === 'kapillarror' && glass.type !== 'kapillarror' && glass.mix?.state.solids.length && !ror.parent) legg({ a: 'hell', fra: glass.id, til: ror.id }, 'Stikk røret i stoffet og bank 3 mm ned i bunnen');
  const papirplate = b.type === 'tlcplate' || b.type === 'kromatografipapir';
  if (papirplate && a.mix && a.mix.volume > 0.05 && !b.parent && !(b.state.front > 0.05)) legg({ a: 'pipetter', fra: ia, til: ib, mL: b.type === 'tlcplate' ? 0.002 : 0.005 }, 'Sett av en liten flekk på startlinja');
  if (b.type === 'dryppbronn' && a.mix && a.type !== 'dryppbronn' && (A.profil || a.type === 'sproyteflaske') && a.type !== 'byrette') for (const n of [2, 5, 10]) if (n * 0.05 <= a.mix.volume && n * 0.05 <= w.ledigVolum(b)) legg({ a: 'pipetter', fra: ia, til: ib, mL: n * 0.05 }, `Ha ${n} dråper i ${nb}`);
  if ((a.type === 'ark' ? B : A).profil && plassPaaArk(w, a, b)) legg({ a: 'plasser', id: ia, i: ib }, a.type === 'ark' ? `Legg ${na} under ${nb}` : `Sett ${na} på ${nb}`);
  for (const s of B.slots) { const r = finnSpor(w, a, b, s.id); if ('slot' in r) legg({ a: 'plasser', id: ia, i: ib, slot: s.id }, `Sett ${na} ${sted(spornavn(w, b, s), nb)}`); }

  if (a.mix && b.mix && skrapes(a) && b.type === 'urglass' && !a.mix.isEmpty && a.mix.volume <= 1.5) legg({ a: 'hell', fra: ia, til: ib }, `Skrap stoffet av papiret og over på ${nb}`);
  if (a.mix && b.mix && (B.profil || B.tags.includes('skål')) && !B.tags.includes('trakt') && a.mix.fastVolum > 0.06 && spatelNaa(a, b)) legg({ a: 'hell', fra: ia, til: ib, mL: 0.05 }, `Ta litt av stoffet over i ${nb} med spatel`);
  if (a.mix && b.mix && kanFlyttePapir(a, b)) legg({ a: 'hell', fra: ia, til: ib, medPapir: true }, `Løft filterpapiret over i ${nb}`);
  if (a.mix && b.mix && !a.mix.isEmpty && a.type !== 'gassproyte' && b.type !== 'gassproyte' && !A.tags.includes('trakt') && (B.profil || B.tags.includes('trakt'))) {
    const V = a.mix.volume;
    if (B.tags.includes('trakt') && b.state.filterpapir) legg({ a: 'filtrer', fra: ia, trakt: ib }, `Filtrer gjennom ${nb}`);
    if (A.profil || a.type === 'sproyteflaske') {
      if (a.type !== 'sproyteflaske' && a.type !== 'byrette' && V <= w.ledigVolum(b)) legg({ a: 'hell', fra: ia, til: ib }, `Hell alt over i ${nb}`);
      for (const mL of [5, 10, 25, 50, 100]) if (mL < V && mL <= w.ledigVolum(b) && mL >= V / 25) legg({ a: 'hell', fra: ia, til: ib, mL }, `Hell ${mL} mL`);
      if (V > 1 && a.mix.state.solids.some((s) => s.susp < 0.5 && s.mol > 1e-7) && a.type !== 'sproyteflaske') legg({ a: 'hell', fra: ia, til: ib, dekanter: true }, 'Dekanter (la bunnfallet bli igjen)');
    }
    if (b.type === 'kyvette') { const mL = Math.min(3, Math.floor(Math.min(V, w.ledigVolum(b)) * 2) / 2); if (mL >= 0.5) legg({ a: 'pipetter', fra: ia, til: ib, mL }, `Ha ${String(mL).replace('.', ',')} mL i kyvetten med dråpepipette`); }
    else for (const mL of [1, 5, 10, 25]) if (mL <= V && mL <= w.ledigVolum(b) && A.profil && a.type !== 'byrette') legg({ a: 'pipetter', fra: ia, til: ib, mL }, `Pipettér ${mL},00 mL`);
  }
  const gass = (o: LabObject) => o.type === 'gummipropp' || o.type === 'gassproyte' || o.type === 'lighter' || (!!o.mix && w.barn(o.id, 'munn').some((x) => x.type === 'gummipropp'));
  const mottar = (o: LabObject) => gass(o) || (!!o.mix && !!utstyr(o.type).profil);
  if ((gass(a) && mottar(b)) || (gass(b) && mottar(a))) legg({ a: 'koble', fra: gass(a) ? ia : ib, til: gass(a) ? ib : ia, med: 'slange' }, 'Koble med slange');
  if (LEDER(a) && LEDER(b)) {
    const pa: ('+' | '-')[] = ['+', '-'];
    if (harPoler(a) && !harPoler(b)) for (const p of pa) legg({ a: 'koble', fra: ia, til: ib, med: 'ledning', polFra: p }, `Ledning fra ${p === '+' ? 'pluss' : 'minus'} på ${na}`);
    else if (!harPoler(a) && harPoler(b)) for (const p of pa) legg({ a: 'koble', fra: ia, til: ib, med: 'ledning', polTil: p }, `Ledning til ${p === '+' ? 'pluss' : 'minus'} på ${nb}`);
    else if (!harPoler(a)) legg({ a: 'koble', fra: ia, til: ib, med: 'ledning' }, 'Koble sammen med ledning');
    else for (const p of pa) for (const q of pa) legg({ a: 'koble', fra: ia, til: ib, med: 'ledning', polFra: p, polTil: q }, `Ledning ${p === '+' ? 'pluss' : 'minus'} → ${q === '+' ? 'pluss' : 'minus'}`);
  }
  if (a.mix && b.mix && a.type === 'begerglass' && b.type === 'begerglass' && a.mix.volume > 5 && b.mix.volume > 5) legg({ a: 'koble', fra: ia, til: ib, med: 'saltbro' }, 'Sett saltbro mellom glassene');
  if (a.type === 'phelektrode' && b.type === 'phmeter') legg({ a: 'koble', fra: ia, til: ib, med: 'ledning' }, 'Koble elektroden til pH-meteret');
  return ut;
}
/** Flammer et tomt glass kan holdes over, for å se dugg, samle karbondioksid eller kvele flammen. */
const LYS = new Set(['telys', 'stearinlys', 'alkoholbrenner']), HVELV = new Set(['begerglass', 'erlenmeyerkolbe', 'rundkolbe', 'malesylinder', 'reagensror']);
const BRENNER = new Set(['telys', 'stearinlys', 'alkoholbrenner', 'fyrstikk', 'lighter', 'treflis']);

/** Utstyr som kan ha innhold, til UI-lister. */
export const beholdertyper = () => CATALOG.filter(erBeholder);
