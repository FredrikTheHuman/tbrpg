/**
 * Regissøren: bestemmer hvor kameraet skal stå, så eleven ser det som skjer. Ren regning på World, uten DOM og three.
 *
 * Alt siktes inn i den frie delen av skjermen, altså det stegpanelet, knapperaden, menyen og et åpent panel ikke dekker.
 * En `Del` er noe man skal se: punktene som må være med, og hvor stort det må bli. `kamera` følger forsøkets egen kamerahandling,
 * og `start`, `underveis`, `slutt` og `stegslutt` flytter kameraet bare når det som skjer, ellers ville vært utenfor, for lite eller skjult.
 */
import { heightAt, profileRadius, type GlassProfile } from '../lab/profiles.ts';
import { anker, hoydeAv, modellAv, profilAv, rRand, utstyr } from '../lab/catalog.ts';
import { ELEKTRODEFORM } from '../lab/catalog-strom.ts';
import { ANCHOR_DIRS, ANCHORS, MODELL_INFO } from '../lab/anchors.ts';
import { add, klem, qInv, rot, sub } from '../lab/geom.ts';
import { apning, mottaker, tut } from '../lab/transfer.ts';
import type { Action, Activity, Cond, LabObject, ObjId, Pose, Vec3 } from '../lab/types.ts';
import type { World } from '../lab/world.ts';
import type { Steg } from './types.ts';

export type KameraHandling = Extract<Action, { a: 'kamera' }>;
/** Skjermen i CSS-piksler, og hvor mye av hver kant panelene dekker. */
export interface Skjerm { b: number; h: number; venstre: number; hoyre: number; topp: number; bunn: number; /** Bildevinkelen til hele bildet, i grader. */ fov: number }
export interface Bilde { pos: Vec3; mot: Vec3 }
/** Noe man skal se. */
export interface Del {
  id: ObjId;
  /** Ytterpunktene. Alle skal være innenfor den frie delen. */
  P: Vec3[];
  /** Minste mål på skjermen: andel av den frie delen, og piksler. Det holder at den ene leden er stor nok. */
  andel: number; px: number;
  /** Punktene man må kunne se inn til uten noe foran. Utelatt: P. */
  synlig?: Vec3[];
  /** Tingen er flat, og dette er retningen flatsida peker. */
  flate?: Vec3;
  /** Bare fra denne sida, som displayet på et instrument. */
  front?: Vec3;
  /** Bare innholdet. Det holder når forsøket har bedt om et nærbilde av akkurat denne tingen. */
  kjerne?: Vec3[];
  /** Målene tas av dette. Utelatt: P. */
  hel?: Vec3[];
  /** Et tett kar blant flere ting. Kameraet stiger ikke høyt opp for å se ned i det. */
  bifigur?: boolean;
  /** Hele tingen. Tas med når delen blir stor nok likevel. */
  helst?: Vec3[];
  /** Hvor nær kameraet får gå, i meter. Vanligvis 0,2. */
  naermest?: number;
}

const cm = 0.01, G = Math.PI / 180;
/** 1280 × 720 med stegpanelet framme. Skjermen som regnes med når ingen har sagt noe annet. */
export const SKJERM: Skjerm = { b: 1280, h: 720, venstre: 100, hoyre: 0, topp: 58, bunn: 200, fov: 32 };
/** Minste bredde på et display man skal lese av, i piksler. */
export const DISPLAY_PX = 64;
const SIKT = 0.35, UTE = 0.5;

// ---------------------------------------------------------------- stedet ting er

/** Der tingen er når den har falt til ro. Det som holdes i hånda, er der det holdes. */
export function stedet(w: World, id: ObjId, holdt = true): Pose {
  const satt: [{ anim?: unknown; holdt?: Pose }, unknown, Pose | undefined][] = [];
  for (let o = w.objekt(id); o; o = o.parent && w.objekt(o.parent.id)) { const r = w.rt(o.id) as { anim?: unknown; holdt?: Pose }; satt.push([r, r.anim, r.holdt]); r.anim = undefined; if (!holdt) r.holdt = undefined; }
  try { return w.worldPose(id); } finally { for (const [r, a, h] of satt) { r.anim = a; r.holdt = h; } }
}
const ut = (p: Pose, q: Vec3): Vec3 => add(p.pos, rot(p.quat, q));
const rYtre = (p: GlassProfile, y: number): number => profileRadius(p.outer.slice(1), y);
/** En ring av punkter i høyden y (cm) på et glass. */
function ring(p: GlassProfile, y: number, r = rYtre(p, y)): Vec3[] {
  const f = p.form, a = f?.type === 'u' ? f.a + r : f?.type === 'kasse' ? f.side / 2 : r, b = f?.type === 'kasse' ? f.side / 2 : r;
  return [[a * cm, y * cm, 0], [-a * cm, y * cm, 0], [0, y * cm, b * cm], [0, y * cm, -b * cm]];
}
const hjorner = (lo: Vec3, hi: Vec3): Vec3[] => Array.from({ length: 8 }, (_, i) => [i & 1 ? hi[0] : lo[0], i & 2 ? hi[1] : lo[1], i & 4 ? hi[2] : lo[2]] as Vec3);
/** Boksen rundt utstyr som ikke er glass, i egne koordinater. */
export function boks(o: LabObject): { min: Vec3; max: Vec3 } {
  const i = MODELL_INFO[modellAv(o)], r = Math.min(0.12, utstyr(o.type).radius), H = hoydeAv(o);
  return i ? { min: i.min, max: [i.max[0], o.type === 'laboratorieloft' ? H : i.max[1], i.max[2]] } : { min: [-r, 0, -r], max: [r, H, r] };
}
const FLAMME: Record<string, number> = { bunsenbrenner: 0.09, telys: 0.025, stearinlys: 0.03, alkoholbrenner: 0.04, lighter: 0.03, fyrstikk: 0.02, treflis: 0.02 };
/** Ytterpunktene på hele tingen, i verden. Med flammen når den brenner. */
export function omriss(w: World, id: ObjId, p = stedet(w, id)): Vec3[] {
  const o = w.krev(id), pr = profilAv(o);
  if (pr) { const y0 = pr.outer[0][1]; return [y0, y0 + (pr.height - y0) * 0.12, pr.height * 0.45, pr.height * 0.8, pr.height].flatMap((y) => ring(pr, y)).map((q) => ut(p, q)); }
  const b = boks(o), P = hjorner(b.min, b.max).map((q) => ut(p, q)), f = FLAMME[o.type];
  if (f && o.state.tent) P.push(add(ut(p, anker(modellAv(o), 'flamme')), [0, f, 0]));
  return P;
}
const kube = (c: Vec3, x: number, ned = x, opp = x): Vec3[] => hjorner([c[0] - x, c[1] - ned, c[2] - x], [c[0] + x, c[1] + opp, c[2] + x]);

// ---------------------------------------------------------------- innholdet i et glass

/** Hvor høyt innholdet når, i cm over bunnen av glasset. */
function innholdshoyde(w: World, o: LabObject, pr: GlassProfile): number {
  if (!o.mix || o.mix.isEmpty) return 0;
  const fast = w.visuell(o.id).faste.reduce((a, f) => a + (f.hvor === 'belegg' ? 0 : f.volum), 0);
  return heightAt(pr.inner, Math.min(pr.capacity, Math.max(w.nivamL(o), fast)));
}
/** Punktene i innholdet. `synlig` er det av dem man vil se inn til. */
function innhold(w: World, o: LabObject, pr: GlassProfile, p: Pose): { P: Vec3[]; synlig: Vec3[] } | null {
  const h = innholdshoyde(w, o, pr) || (tett(o) ? pr.inner[0][1] : 0); if (h <= 0) return null;
  const y0 = pr.inner[0][1], y1 = Math.max(h, y0 + Math.min(1.2, pr.height * 0.3)), r = (y: number) => profileRadius(pr.inner, y);
  if (o.state.invertert) return null;
  return { P: [y0, (y0 + y1) / 2, y1 + 0.3].flatMap((y) => ring(pr, y)).map((q) => ut(p, q)), synlig: tett(o) ? [[0, h * cm, 0], ...ring(pr, h, Math.max(0.3, r(h) * 0.5))].map((q) => ut(p, q as Vec3)) : [y0 + 0.2, (y0 + h) / 2, Math.max(y0 + 0.2, h - 0.2)].flatMap((y) => [[0, y, 0], [r(y) * 0.6, y, 0], [-r(y) * 0.6, y, 0]] as Vec3[]).map((q) => ut(p, q.map((x) => x * cm) as Vec3)) };
}
/** Porselen, metall og isopor: innholdet ses bare ovenfra, og ikke i det hele tatt med lokket på. */
export const tett = (o: LabObject): boolean => { const p = profilAv(o); return p ? !!p.material && !['glass', 'plast'].includes(p.material) : o.type === 'buchnertrakt'; };

export const erInstrument = (w: World, o: LabObject): boolean => !o.mix && (utstyr(o.type).tags.includes('måler') || !!anker_(o, 'display')) && o.type !== 'kompass' && o.type !== 'varmeplate';
/** Punktet på modellen, eller ingenting når den ikke har et slikt punkt. */
function anker_(o: LabObject, navn: string): Vec3 | undefined { return ANCHORS[modellAv(o)]?.[navn] && anker(modellAv(o), navn); }

/** Det man leser av: displayet, menisken i en byrette, eller høyden på gassen i et rør. */
export function skala(w: World, id: ObjId, px = DISPLAY_PX): Del | null {
  const o = w.krev(id), p = stedet(w, id), d = profilAv(o) ? undefined : anker_(o, 'display'), pr = profilAv(o);
  if (d) {
    const n = rot(p.quat, ANCHOR_DIRS[modellAv(o)]?.display ?? [0, 0.3, 0.95]), c = ut(p, d), x: Vec3 = rot(p.quat, [1, 0, 0]), y: Vec3 = [n[1] * x[2] - n[2] * x[1], n[2] * x[0] - n[0] * x[2], n[0] * x[1] - n[1] * x[0]].map((v) => -v) as Vec3, B = o.type === 'temperatursensor' || o.type === 'konduktivitetsmaler' ? 0.009 : 0.018;
    const P = [[-B, -0.007], [B, -0.007], [-B, 0.007], [B, 0.007]].map(([a, b]) => c.map((v, i) => v + x[i] * a + y[i] * b) as Vec3);
    return { id, P, andel: 0, px: B < 0.01 ? px * 0.75 : px, front: n };
  }
  if (pr && o.type !== 'reagensflaske') {
    const v = o.type === 'gassproyte' || o.state.invertert ? w.reading(id)?.verdi ?? 0 : null, y = (v !== null ? heightAt(pr.inner, v) : innholdshoyde(w, o, pr)) * cm;
    if (o.type !== 'byrette' && pr.height < 30) return { id, P: omriss(w, id, p), andel: 0.35, px: 0, synlig: [ut(p, [0, y, 0])] }; // høyden sier ingenting uten glasset rundt
    const r = 0.02; return { id, P: kube(ut(p, [0, klem(y, 0, pr.height * cm), 0]), 0.008, r, r), andel: 0, px: 90, synlig: [ut(p, [0, y, 0])] };
  }
  if (o.type === 'termometer') { const y = 0.062 + (klem(w.reading(id)?.verdi ?? 20, -10, 110) + 10) * 0.00175; return { id, P: kube(ut(p, [0, y, 0]), 0.004, 0.02, 0.02), andel: 0, px: 110 }; }
  if (o.type === 'hoffmannapparat') return { id, P: [[-0.06, 0.24, 0.01], [0.06, 0.24, 0.01], [-0.06, 0.47, 0.01], [0.06, 0.47, 0.01]].map((q) => ut(p, q as Vec3)), andel: 0.4, px: 0 };
  return { id, P: omriss(w, id, p), andel: 0, px: 60 };
}

// ---------------------------------------------------------------- det man skal se

const FLATE = new Set(['kromatografipapir', 'tlcplate', 'lakmuspapir', 'phpapir']);
/** Plater, strimler og nøkler er flate. Stenger, spiker og tråd er det ikke. */
const erPlate = (o: LabObject): boolean => o.type === 'elektrode' && o.state.sub !== 'C' && o.state.sub !== 'Pt' && !!ELEKTRODEFORM[o.storrelse ?? 'strimmel']?.tykkelse;
/** Retningen flatsida peker, for plater, strimler, papir og nøkler. */
function flatside(w: World, o: LabObject, p: Pose): Vec3 | undefined {
  return FLATE.has(o.type) || erPlate(o) ? rot(p.quat, [0, 0, 1]) : undefined;
}
const HOLDERE = new Set(['stativ', 'klemme', 'kolbeklemme', 'byretteklemme', 'stativring', 'elektrodeholder']);
/** Tingene det gjelder når et stativ, ei vekt eller et kar nevnes: det som står i eller på det. */
function medBarn(w: World, id: ObjId): ObjId[] {
  const o = w.objekt(id); if (!o) return [];
  const barn = w.barn(id).filter((b) => b.mix || HOLDERE.has(b.type) || utstyr(b.type).tags.some((t) => ['trakt', 'varmekilde', 'kjøler', 'bro'].includes(t))).flatMap((b) => medBarn(w, b.id));
  return HOLDERE.has(o.type) && barn.length ? barn : [id, ...barn];
}
/** Hele tingen, med det som står i eller på den. */
export function helt(w: World, id: ObjId, andel = 0.3): Del[] {
  return medBarn(w, id).flatMap((x) => {
    const o = w.krev(x), p = stedet(w, x), pr = profilAv(o), n = pr && !(tett(o) && o.state.lokk) && innhold(w, o, pr, p);
    const alt = omriss(w, x, p), P = o.type === 'liebigkjoler' && x !== id ? alt.map((q) => [q[0], Math.min(q[1], p.pos[1] + hoydeAv(o) * 0.5), q[2]] as Vec3) : alt; // nederst i kjøleren drypper det tilbake
    const d: Del = { id: x, P, andel: x === id ? andel : 0, px: 0, kjerne: n ? n.P : undefined, synlig: o.type === 'buchnertrakt' ? KAKE.map((q) => ut(p, q)) : n ? n.synlig : pr ? [ut(p, [0, pr.height * 0.3 * cm, 0]), ut(p, [0, pr.height * 0.7 * cm, 0])] : undefined, flate: flatside(w, o, p) };
    return [d, ...(pr && !tett(o) ? w.barn(x).filter((b) => ['elektrode', 'kromatografipapir', 'tlcplate', 'vannplante', 'varmespiral'].includes(b.type)).map((b) => nedi(w, b)) : [])];
  });
}
/** Flere ting på én gang: Ingen av dem må være store, men alle skal være med. */
const alle = (w: World, ider: readonly ObjId[]): Del[] => (ider.length === 1 ? helt(w, ider[0]) : ider.flatMap((id) => helt(w, id, 0).map((d) => (tett(w.krev(d.id)) ? { ...d, bifigur: true } : d))));
/** Kaka på filterpapiret, nede i Büchnertrakta. */
const KAKE: Vec3[] = [[0, 0.092, 0], [0.018, 0.092, 0], [-0.018, 0.092, 0], [0, 0.092, -0.018]];
/** Det faste på filteret i ei trakt. */
function kake(w: World, t: LabObject): Del {
  const p = stedet(w, t.id), pr = profilAv(t), n = pr && t.type !== 'buchnertrakt' ? innhold(w, t, pr, p) : null, R = 0.032;
  return { id: t.id, P: n ? n.P : [[R, 0.092, 0], [-R, 0.092, 0], [0, 0.092, R], [0, 0.092, -R], [0, 0.12, R]].map((q) => ut(p, q as Vec3)), andel: 0.35, px: 0, synlig: n ? n.synlig : KAKE.map((q) => ut(p, q)) };
}
/** Ei plate, en nøkkel eller et papir som står nede i et glass: den nederste halvdelen er det man ser på. */
function nedi(w: World, o: LabObject): Del {
  const p = stedet(w, o.id), H = hoydeAv(o), b = boks(o), x = Math.min(b.max[0], 0.008);
  return { id: o.id, P: [[0, 0, 0], [0, H * 0.8, 0]].map((q) => ut(p, q as Vec3)), andel: 0, px: 0, synlig: [0.08, 0.2, 0.32, 0.44].flatMap((h) => [[-x, h * H, 0], [x, h * H, 0]] as Vec3[]).map((q) => ut(p, q)), flate: flatside(w, o, p) };
}
/** Det i et glass som skal ses: innholdet, eller hele glasset når det er tomt. */
function kjerne(w: World, id: ObjId): Vec3[] {
  return medBarn(w, id).flatMap((x) => { const o = w.krev(x), p = stedet(w, x), pr = profilAv(o); return (pr && innhold(w, o, pr, p)?.P) || (erInstrument(w, o) && skala(w, x)?.P) || omriss(w, x, p); });
}
/** Glasset noe går ned i, med plass over åpningen til det som kommer. Av lange rør tas bare den øverste delen. */
function overApning(w: World, id: ObjId, rom: number, andel = 0.3): Del {
  const o = w.krev(id), a = apning(w, o), pr = profilAv(o), lang = !!pr && pr.height > 30, d = helt(w, id, andel)[0];
  const P = lang ? kube(a.pos, a.r + 0.01, 0.06, rom) : [...d.P, ...kube(a.pos, a.r, 0, rom)];
  return { ...d, P, kjerne: undefined, synlig: lang ? [a.pos] : d.synlig };
}
const GRIPER = new Set(['digeltang', 'pinsett']);
const LEVENDE = new Set(['lyspaere', 'led', 'elmotor', 'propell', 'kompass', 'lakmuspapir', 'phpapir', 'summer', 'varmespiral', 'spole', 'binders', 'sikring', 'kromatografipapir', 'tlcplate', 'elektrode', 'mat', 'telys', 'stearinlys', 'bunsenbrenner', 'alkoholbrenner']);
const flat = (c: Cond | undefined): Cond[] => (!c ? [] : c.t === 'og' || c.t === 'eller' ? c.av.flatMap(flat) : c.t === 'ikke' ? [] : [c]);
/** Tingene steget handler om: først det man ser, så det man leser av. */
export function stegmal(w: World, s: Steg): { se: ObjId[]; lese: ObjId[]; ellers: ObjId[] } {
  const se = new Set<ObjId>(), lese = new Set<ObjId>(), ellers = new Set<ObjId>();
  for (const c of [...(s.forvent ?? []).map((x) => x.c), s.ferdig].flatMap(flat)) {
    const o = 'obj' in c && c.obj ? w.objekt(c.obj) : undefined; if (!o || borte(w, o)) continue;
    if (c.t === 'maler') lese.add(o.id);
    else if (c.t === 'farge' || c.t === 'kryss' || c.t === 'hendelse' || (c.t === 'fast' && (c.minG ?? 0) >= 0.005) || (c.t === 'tilstand' && LEVENDE.has(o.type))) se.add(o.id);
    else if (o.mix && !/avfall|skyll/i.test(o.etikett ?? '')) ellers.add(o.id);
  }
  return { se: [...se], lese: [...lese], ellers: [...ellers] };
}
/** Innelukket i et skap eller en eksikkator med lokk. */
function borte(w: World, o: LabObject): boolean { for (let x = o.parent && w.objekt(o.parent.id); x; x = x.parent && w.objekt(x.parent.id)) if (['torkeskap', 'eksikkator', 'spektrofotometer'].includes(x.type)) return true; return false; }

/** Det som skjer mens en handling pågår. Tomt når den ikke er noe å se på. */
export function fokus(w: World, x: Activity): Del[] {
  const a = x.action, er = (id: ObjId | undefined): id is ObjId => !!id && !!w.objekt(id);
  switch (a.a) {
    case 'hell': case 'tilsett': case 'pipetter': {
      if (!er(a.til)) return [];
      if (GRIPER.has(w.krev(a.til).type)) return spissen(w, a.til); // tar noe opp
      if (w.krev(a.til).type === 'kromatografipapir' || w.krev(a.til).type === 'tlcplate') return [startlinje(w, a.til)];
      const o = w.krev(a.til), avfall = /avfall|skyll/i.test(o.etikett ?? ''), fra = 'fra' in a ? w.objekt(a.fra) : undefined, rom = klem(fra ? hoydeAv(fra) * 0.6 : 0.05, 0.03, 0.08), D = [overApning(w, a.til, rom, avfall ? 0 : 0.3)];
      if (fra?.state.kran !== undefined && fra.type !== 'byrette') D.push(...helt(w, fra.id, 0));
      return D;
    }
    case 'filtrer': return er(a.trakt) ? [overApning(w, a.trakt, 0.04), ...(mottaker(w, w.krev(a.trakt)) ? helt(w, mottaker(w, w.krev(a.trakt))!.id, 0) : [])] : [];
    case 'plasser': if (er(a.id) && x.varighet > 2) return [snus(w, a.id, a.i)];
      return er(a.id) && !erInstrument(w, w.krev(a.id)) && !HOLDERE.has(w.krev(a.id).type) ? helt(w, a.id, 0) : [];
    case 'test': return er(a.i) && er(a.verktoy) ? prove(w, x) : [];
    case 'titrer': {
      const b = er(a.byrette) ? w.krev(a.byrette) : undefined, k = b && mottaker(w, b); if (!b || !k) return [];
      return [overApning(w, k.id, 0.03, 0.4), { id: b.id, P: kube(tut(w, b), 0.006, 0, 0.03), andel: 0, px: 0 }];
    }
    case 'koble': return [a.fra, a.til].filter(er).filter((id) => !HOLDERE.has(w.krev(id).type)).flatMap((id) => midten(w, id));
    case 'rør': case 'rist': case 'tipp': case 'tørk': case 'puss': case 'luft': case 'merk': case 'løft': return er(a.id) ? [overApning(w, a.id, 0.03)] : [];
    case 'tenn': return er(a.id) && !['lighter', 'fyrstikk'].includes(w.krev(a.id).type) ? flammen(w, a.id) : []; // det er det de skal tenne, man ser på
    case 'bøy': return er(a.id) ? spissen(w, a.id) : [];
    case 'skyll': {
      if (!er(a.id)) return [];
      if (utstyr(w.krev(a.id).type).tags.some((t) => t === 'måler' || t === 'sonde') && /avfall|skyll/i.test((a.over && w.objekt(a.over)?.etikett) ?? '')) return []; // skylling av en føler over avfallsglasset er ikke verdt et blikk
      const d = x.data, kar = er(d.over) ? w.krev(d.over) : undefined, topp = kar ? apning(w, kar).pos : stedet(w, a.id).pos, L = Math.min(0.1, hoydeAv(w.krev(a.id)));
      return d.sprut && d.treff ? [{ id: a.id, P: [...kube(d.treff as Vec3, 0.015), ...kube(d.sprut as Vec3, 0.02), ...(kar ? kube(topp, apning(w, kar).r, 0.02, 0) : [])], andel: 0.3, px: 0 }] : [{ id: a.id, P: hjorner([topp[0] - 0.03, topp[1] - 0.02, topp[2] - 0.02], [topp[0] + 0.07, topp[1] + L + 0.02, topp[2] + 0.02]), andel: 0.3, px: 0 }];
    }
    case 'les-av': { const d = er(a.id) ? skala(w, a.id) : null; return d ? [d] : []; }
    case 'vent': return flat(a.til).flatMap((c) => { const o = 'obj' in c && c.obj ? w.objekt(c.obj) : undefined; return !o || borte(w, o) ? [] : (c.t === 'maler' && (o.type === 'byrette' || !profilAv(o))) || (o.type === 'byrette' && c.t === 'volum' && Math.abs((o.mix?.volume ?? 0) - (c.mL ?? 0)) < 3) ? [skala(w, o.id)!] : o.mix ? helt(w, o.id, ['mol', 'kons', 'temp', 'maler'].includes(c.t) ? 0.2 : 0.3) : []; });
    default: return [];
  }
}
/** Et rør som fylles, snus og senkes ned i karet. Det skal ha plass til å snu seg, og åpningen på karet skal være med. */
function snus(w: World, id: ObjId, i: ObjId): Del {
  const o = w.krev(id), H = hoydeAv(o), c = ut(stedet(w, id), [0, H / 2, 0]); let kar = w.objekt(i); while (kar && !kar.mix) kar = kar.parent && w.objekt(kar.parent.id);
  return { id, P: [...kube(c, H / 2), ...(kar ? kube(apning(w, kar).pos, 0.03, 0.03, 0) : [])], andel: 0.35, px: 0, synlig: [c] };
}
/** Bare midten av tingen. Til ledninger og alt annet der det holder at begge endene er med. */
function midten(w: World, id: ObjId): Del[] { const P = omriss(w, id), c = [0, 1, 2].map((i) => P.reduce((a, q) => a + q[i], 0) / P.length) as Vec3; return [{ id, P: P.map((q) => q.map((v, i) => c[i] + (v - c[i]) * 0.6) as Vec3), andel: 0, px: 0, synlig: [c] }]; }
/** Flammen og det som står over den. */
function flammen(w: World, id: ObjId): Del[] {
  const o = w.krev(id), f = FLAMME[o.type]; if (f === undefined) return helt(w, id);
  return [{ id, P: kube(ut(stedet(w, id), anker(modellAv(o), 'flamme')), 0.02, 0.03, f), andel: 0.16, px: 0 }];
}
function spissen(w: World, id: ObjId): Del[] { const o = w.krev(id), s = anker_(o, 'spiss') ?? [0, 0, 0]; return [{ id, P: kube(ut(stedet(w, id), s), 0.034), andel: 0.4, px: 0 }]; }
/** Startlinja på et papir eller ei plate, med flekkene på. */
function startlinje(w: World, id: ObjId): Del {
  const o = w.krev(id), p = stedet(w, id), b = boks(o), P = hjorner([b.min[0], 0, 0], [b.max[0], 0.03, b.max[2]]).map((q) => ut(p, q));
  return { id, P, andel: 0, px: 220, naermest: 0.15, flate: flatside(w, o, p), helst: omriss(w, id) };
}
/** Der prøven skjer: åpningen, væska eller flammen. */
function prove(w: World, x: Activity): Del[] {
  const a = x.action as Extract<Action, { a: 'test' }>, i = w.krev(a.i), v = w.krev(a.verktoy), P = stedet(w, a.i), pr = profilAv(i);
  if (v.type === 'blyant' && FLATE.has(i.type)) return [startlinje(w, i.id)];
  if (v.type === 'pinsett' && pr && pr.height > 5) return [overApning(w, i.id, 0.1, 0.35)]; // tråden trekkes opp av glasset
  if (['blyant', 'linjal', 'tusj', 'magnet', 'pinsett'].includes(v.type)) return helt(w, a.i, 0.45);
  if (i.state.tent !== undefined && !i.mix) return v.mix && profilAv(v) && !['reagensror'].includes(v.type) ? [...helt(w, a.i, 0.1), { id: v.id, P: kube(ut(P, [0, hoydeAv(i), 0]), 0.04, 0.02, hoydeAv(v)), andel: 0.3, px: 0 }] : flammen(w, a.i).map((d) => ({ ...d, andel: 0.35, P: [...d.P, ...kube(d.P[0], 0.03, 0, FLAMME[i.type] ?? 0.05)] }));
  if (i.type === 'hoffmannapparat') { const k = ut(P, anker(i.type, a.arm === 'O2' ? 'ror_o2' : 'ror_h2')); return [{ id: i.id, P: kube(k, 0.04, 0.04, 0.05), andel: 0.4, px: 0, synlig: [k] }]; }
  const ap = apning(w, i).pos; let c = ap;
  if (i.type === 'u-ror') { const q = ut(P, [(x.data.arm === 'hoyre' ? 1 : -1) * 0.042, 0, 0]); c = [q[0], ap[1], q[2]]; }
  if (x.data.hvor === 'væske' || (v.type === 'flammetrad' && pr)) return [overApning(w, i.id, 0.05, 0.35)];
  return [{ id: i.id, P: kube(c, 0.03, 0.04, 0.045), andel: 0.55, px: 0, synlig: [c, add(c, [0, 0.01, 0])] }];
}

// ---------------------------------------------------------------- bildet

interface Ramme { t: { x: number; y: number }; B: number; H: number; f: number }
function ramme(s: Skjerm): Ramme {
  const B = Math.max(s.b * 0.3, s.b - s.venstre - s.hoyre), H = Math.max(s.h * 0.3, s.h - s.topp - s.bunn), f = s.h / 2 / Math.tan((s.fov * G) / 2);
  return { t: { x: B / 2 / f, y: H / 2 / f }, B, H, f };
}
/** Grunnvektorene for en retning: til høyre, opp og mot øyet. */
function akser(az: number, el: number): [Vec3, Vec3, Vec3] {
  const ca = Math.cos(az * G), sa = Math.sin(az * G), ce = Math.cos(el * G), se = Math.sin(el * G);
  return [[ca, 0, -sa], [-sa * se, ce, -ca * se], [sa * ce, se, ca * ce]];
}
const prikk = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const vinkelTil = (b: Bilde): [number, number] => { const d = sub(b.pos, b.mot), r = Math.hypot(...d); return [Math.atan2(d[0], d[2]) / G, Math.asin(klem(d[1] / r, -1, 1)) / G]; };
export const avstandTil = (b: Bilde): number => Math.hypot(...sub(b.pos, b.mot));

/** Det nærmeste bildet der alle punktene er innenfor `fyll` av den frie delen. */
export function innramming(P: readonly Vec3[], [az, el]: readonly [number, number], s: Skjerm, fyll = 0.86, naermest = 0.2): { mot: Vec3; avstand: number } {
  const [X, Y, Z] = akser(az, el), t = ramme(s).t, tx = t.x * fyll, ty = t.y * fyll; let h = -9, v = -9, o = -9, n = -9, dyp = 0;
  for (const p of P) { const x = prikk(p, X), y = prikk(p, Y), z = prikk(p, Z); dyp += z / P.length; h = Math.max(h, x + z * tx); v = Math.max(v, z * tx - x); o = Math.max(o, y + z * ty); n = Math.max(n, z * ty - y); }
  const cx = (h - v) / 2, cy = (o - n) / 2, d = Math.max((h + v) / (2 * tx), (o + n) / (2 * ty)) - dyp;
  return { mot: [0, 1, 2].map((i) => cx * X[i] + cy * Y[i] + dyp * Z[i]) as Vec3, avstand: klem(d, naermest, 2.85) };
}
const fraVinkel = (mot: Vec3, d: number, [az, el]: readonly [number, number]): Bilde => { const Z = akser(az, el)[2]; return { mot, pos: [mot[0] + Z[0] * d, Math.max(0.03, mot[1] + Z[1] * d), mot[2] + Z[2] * d] }; };

/** Hvor delen havner: kantene som andel av den frie delen (1 er kanten), og størrelsen i piksler. */
export function plass(P: readonly Vec3[], b: Bilde, s: Skjerm): { x0: number; x1: number; y0: number; y1: number; px: number; andel: number } {
  const [X, Y, Z] = akser(...vinkelTil(b)), R = ramme(s); let x0 = 9e9, x1 = -9e9, y0 = 9e9, y1 = -9e9;
  for (const p of P) { const d = sub(p, b.pos), z = Math.max(0.01, -prikk(d, Z)), x = prikk(d, X) / z / R.t.x, y = prikk(d, Y) / z / R.t.y; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const bx = ((x1 - x0) / 2) * R.B, by = ((y1 - y0) / 2) * R.H; return { x0, x1, y0, y1, px: Math.max(bx, by), andel: Math.max((x1 - x0) / 2, (y1 - y0) / 2) };
}

// ---------------------------------------------------------------- det som står i veien

/** Tynt, gjennomsiktig eller fullt av hull: det skjuler ikke noe. */
const LETT = new Set(['glasstav', 'termometer', 'temperatursensor', 'phelektrode', 'konduktivitetsmaler', 'saltbro', 'liebigkjoler', 'destillasjonsbro', 'trakt', 'hoffmannapparat', 'spatel', 'pinsett', 'digeltang', 'pipette', 'drapeteller', 'fyrstikk', 'treflis', 'flammetrad', 'verneskjold',
  'klemme', 'kolbeklemme', 'byretteklemme', 'stativring', 'gummipropp', 'propp', 'rorermagnet', 'lakmuspapir', 'phpapir', 'ark', 'kapillarror', 'vannplante', 'binders', 'varmespiral', 'termistor', 'motstand', 'led', 'diode', 'tlckammer', 'dryppbronn', 'dryppebrett', 'glassplate', 'dott', 'hylse', 'tusj', 'blyant', 'linjal', 'lighter', 'magnet', 'eksikkator', 'analysevekt']);
interface Hinder { id: ObjId; p: Pose; q: [number, number, number, number]; bokser: { min: Vec3; max: Vec3 }[]; /** Etikett på glasset: vinkler og høyder i egne koordinater. */ lapp?: { fi0: number; fi1: number; y0: number; y1: number; r: number }; /** Tett kar: åpningen man må se ned gjennom. */ munn?: { y: number; r: number } }

/** Vinkelen og høyden etiketten dekker på et glass. Samme plass som i render/vessel/trykk.ts. */
export function etikettfelt(o: LabObject, p: GlassProfile): Hinder['lapp'] | undefined {
  if (!o.etikett || o.type === 'urglass') return undefined;
  const H = p.height, Rm = Math.max(...p.outer.map((q) => q[0])), lav = !p.felt && H < 4, smal = H / Rm > 7, y = p.felt?.y ?? H * (p.stopcock ? 0.5 : lav ? 0.56 : 0.36), R = rYtre(p, y), b = p.felt?.b ?? Math.min(R * 1.7, 3.2), h = p.felt?.h ?? (lav ? Math.min(b * 0.5, H * 0.56) : b * 0.5), fi1 = p.kork || smal || !p.felt ? b / 2 / R : -0.06;
  return { fi0: fi1 - b / R, fi1, y0: (y - h / 2) * cm, y1: (y + h / 2) * cm, r: R * cm };
}
export function hindre(w: World): Hinder[] {
  const L: Hinder[] = [];
  for (const o of w.objects.values()) {
    const p = stedet(w, o.id), pr = profilAv(o), q = qInv(p.quat), h: Hinder = { id: o.id, p, q, bokser: [] };
    if (pr) {
      h.lapp = etikettfelt(o, pr);
      if (tett(o)) { const r = Math.max(...pr.outer.map((x) => x[0])) * cm * 0.88; h.bokser = [{ min: [-r, 0, -r], max: [r, pr.height * cm, r] }]; if (!o.state.lokk) h.munn = { y: pr.height * cm, r: rRand(pr) }; }
      if (!h.lapp && !h.bokser.length) continue;
    } else if (o.type === 'stativ') { const b = boks(o); h.bokser = [{ min: b.min, max: [b.max[0], 0.03, b.max[2]] }, { min: [-0.006, 0, -0.051], max: [0.006, b.max[1], -0.039] }]; }
    else if (o.type === 'bunsenbrenner') h.bokser = [{ min: [-0.036, 0, -0.036], max: [0.036, 0.025, 0.036] }, { min: [-0.009, 0, -0.009], max: [0.009, 0.15, 0.009] }];
    else if (o.type === 'reagensrorstativ') h.bokser = [{ min: [-0.116, 0, -0.034], max: [0.116, 0.013, 0.034] }, { min: [-0.103, 0.075, -0.029], max: [0.103, 0.086, 0.029] }]; // åpent mellom bordene
    else if (o.type === 'trefot') h.bokser = [{ min: [-0.06, 0.205, -0.06], max: [0.06, 0.212, 0.06] }];
    else if (o.type === 'buchnertrakt') { h.bokser = [{ min: [-0.036, 0.07, -0.036], max: [0.036, 0.12, 0.036] }]; h.munn = { y: 0.12, r: 0.037 }; }
    else if (LETT.has(o.type) || (o.type === 'elektrode' && !erPlate(o))) continue;
    else if (o.type === 'elektrode') { const b = boks(o), x = ELEKTRODEFORM[o.storrelse ?? 'strimmel']?.bredde ?? 0.0075; h.bokser = [{ min: [-x, 0, -0.001], max: [x, b.max[1], 0.001] }]; }
    else h.bokser = [boks(o)];
    L.push(h);
  }
  return L;
}
/** Treffer linja fra a til b boksen? Svaret er hvor langt på vei, eller 2. */
function treffer(a: Vec3, b: Vec3, min: Vec3, max: Vec3): number {
  let t0 = 0, t1 = 1; for (let i = 0; i < 3; i++) { const d = b[i] - a[i]; if (Math.abs(d) < 1e-9) { if (a[i] < min[i] || a[i] > max[i]) return 2; continue; } let u = (min[i] - a[i]) / d, v = (max[i] - a[i]) / d; if (u > v) [u, v] = [v, u]; t0 = Math.max(t0, u); t1 = Math.min(t1, v); if (t0 > t1) return 2; } return t0;
}
/** Andelen av delen som ikke kan ses fra `oye`, 0–1. */
export function skjult(w: World, d: Del, oye: Vec3, H = hindre(w)): number {
  const S = d.synlig ?? d.P, egne = new Set<ObjId>(); for (let o = w.objekt(d.id); o?.parent; o = w.objekt(o.parent.id)) egne.add(o.parent.id);
  const o = w.objekt(d.id)!, inni = [...egne][0], iGlass = !!inni && !!profilAv(w.objekt(inni)!); let n = 0;
  // Etiketten på glasset er bare i veien når det er noe annet enn ei jevn væske bak den
  const eget = !!o.mix && !d.front && w.visuell(o.id).faste.some((f) => f.volum > 0.01);
  for (const p of S) {
    let dekt = false;
    for (const h of H) {
      const a = rot(h.q, sub(oye, h.p.pos)), b = rot(h.q, sub(p, h.p.pos));
      if (h.lapp && (h.id === d.id ? eget : egne.has(h.id) ? iGlass : false)) {
        const l = h.lapp, dx = b[0] - a[0], dz = b[2] - a[2], A = dx * dx + dz * dz, Bq = a[0] * dx + a[2] * dz, C = a[0] * a[0] + a[2] * a[2] - l.r * l.r, D = Bq * Bq - A * C;
        if (D > 0) { const t = (-Bq - Math.sqrt(D)) / A, y = a[1] + t * (b[1] - a[1]), fi = Math.atan2(a[0] + t * dx, a[2] + t * dz); if (t > 0 && t < 1 && fi > l.fi0 && fi < l.fi1 && y > l.y0 && y < l.y1) { dekt = true; break; } }
      }
      if (h.munn && (h.id === d.id || h.id === inni)) { if (b[1] < h.munn.y - 0.002) { const t = (h.munn.y - a[1]) / (b[1] - a[1]), x = a[0] + t * (b[0] - a[0]), z = a[2] + t * (b[2] - a[2]); if (t < 0 || t > 1 || Math.hypot(x, z) > h.munn.r) { dekt = true; break; } } continue; }
      if (h.id === d.id || egne.has(h.id)) continue;
      if (h.bokser.some((x) => treffer(a, b, x.min, x.max) < 0.995)) { dekt = true; break; }
    }
    if (dekt) n++;
  }
  return n / S.length;
}
/** Hvor skrått man ser på flatsida eller displayet: 0 er rett på, 1 er rett mot kanten eller bakfra. */
function skratt(d: Del, oye: Vec3): number {
  const n = d.front ?? d.flate; if (!n) return 0;
  const c = d.P.reduce<Vec3>((a, q) => add(a, q.map((x) => x / d.P.length) as Vec3), [0, 0, 0]), v = sub(oye, c), k = prikk(v, n) / Math.hypot(...v), x = d.front ? k : Math.abs(k);
  return klem((0.55 - x) / 0.55, 0, 1);
}

export interface Dom { ok: boolean; hvorfor?: 'utenfor' | 'liten' | 'skjult' | 'kant'; id?: ObjId; tall?: number }
/** Kan alt dette ses godt i bildet? `krav` over 1 er strengere om størrelsen. */
export function dom(w: World, D: readonly Del[], b: Bilde, s: Skjerm, krav = 1, H?: Hinder[]): Dom {
  for (const d of D) {
    const p = plass(d.P, b, s), ute = Math.max(-p.x0, p.x1, -p.y0, p.y1); if (ute > 1.03) return { ok: false, hvorfor: 'utenfor', id: d.id, tall: ute };
    const m = d.hel ? plass(d.hel, b, s) : p; if (m.andel < d.andel * krav || m.px < d.px) return { ok: false, hvorfor: 'liten', id: d.id, tall: m.px };
  }
  H ??= hindre(w);
  for (const d of D) { if (d.bifigur) continue; const n = skjult(w, d, b.pos, H); if (n > UTE) return { ok: false, hvorfor: 'skjult', id: d.id, tall: n }; const k = skratt(d, b.pos); if (k > 1 - SIKT) return { ok: false, hvorfor: 'kant', id: d.id, tall: k }; }
  return { ok: true };
}

const SIDER = [0, 14, -14, 26, -26, 38, -38, 52, -52, 66, -66], HOYDER = [0, 9, 20, 34, 48];
/** Snur seg så lite som mulig fra ønsket vinkel til ingenting viktig står bak noe annet. */
function besteVinkel(w: World, D: readonly Del[], [az, el]: readonly [number, number], lag: (v: [number, number]) => Bilde): Bilde {
  const H = hindre(w), mange = Math.max(1, D.length / 3); let best: Bilde | null = null, min = Infinity;
  for (const de of HOYDER) for (const da of SIDER) {
    const straff = Math.abs(da) * 0.0035 + de * 0.0046; if (straff >= min) continue;
    const v: [number, number] = [klem(az + da, -85, 85), Math.min(78, Math.max(el, el + de))], b = lag(v); let k = straff;
    for (const d of D) { k += ((skjult(w, d, b.pos, H) + skratt(d, b.pos) * 0.8) * (d.bifigur ? 0.15 : 1)) / mange; if (k >= min) break; }
    if (k < min - 1e-6) { min = k; best = b; }
  }
  return best!;
}
/** Bildet som viser alle delene, fra omtrent denne vinkelen. */
export function still(w: World, D: readonly Del[], vinkel: readonly [number, number], s: Skjerm, fyll = 0.8): Bilde {
  const P = D.flatMap((d) => d.P);
  return besteVinkel(w, D, vinkel, (v) => {
    const r = innramming(P, v, s, fyll, Math.min(...D.map((d) => d.naermest ?? 0.2)));
    // Et display alene skal ha litt av instrumentet rundt seg
    if (D.every((d) => d.px > 0)) { const m = Math.min(...D.map((d) => plass(d.P, fraVinkel(r.mot, r.avstand, v), s).px / d.px)); if (m > 2.2) r.avstand *= m / 2.2; }
    return fraVinkel(r.mot, r.avstand, v);
  });
}

// ---------------------------------------------------------------- regissøren

/** Kameraet blir stående når det som skjer, er nesten så stort som i et nytt bilde. Et nærbilde må være et nærbilde. */
export const mildt = (D: readonly Del[]): number => (D.some((d) => d.andel >= 0.5) ? 1 : 0.7);

/** Ber forsøket om å gå nærmere enn denne andelen av avstanden der alt får plass, vil det ha et nærbilde av innholdet. Ellers skal ingen glass være kuttet. */
const NAERBILDE = 0.5;
/** Her tas tingen opp i hånda først. `underveis` ser etter den når den er oppe, så kameraet slipper å flytte seg to ganger. */
const LOFTES = new Set(['bøy', 'løft', 'luft', 'puss', 'skyll', 'tørk']);

export class Regi {
  readonly world: World;
  skjerm: Skjerm = SKJERM;
  /** Der kameraet er på vei. Settes av den som tegner, så regissøren vet det når brukeren har flyttet det selv. */
  naa: (() => Bilde) | null = null;
  bilde: Bilde | null = null;
  /** Vinkelen i den siste kamerahandlingen. Alle nye bilder tas omtrent derfra. */
  private vinkel: [number, number] = [6, 14];
  /** Det eleven følger med på. */
  private emne: ObjId[] = [];
  /** Papiret som sist viste noe. Fargen ses på papiret, også etter at det er lagt fra seg. */
  private strimmel: ObjId | null = null;
  private stegetErFerdig = false;
  /** Tingene forsøket har bedt om et nærbilde av, så lenge det bildet står. */
  private naert: ObjId[] = [];
  /** Det som må være med for at bildet er godt nok nå. */
  maaMed(D: readonly Del[]): Del[] { return D.map((d) => (d.kjerne && this.naert.includes(d.id) ? { ...d, P: d.kjerne, hel: d.P } : d)); }
  constructor(world: World) { this.world = world; }

  private get her(): Bilde | null { return this.naa ? this.naa() : this.bilde; }
  /** Det som sist ble vist, og som skal fortsette å synes når stegpanelet vokser. */
  private sist: readonly Del[] = [];
  private sett(b: Bilde, D: readonly Del[] = [], naert: ObjId[] = []): Bilde { this.bilde = b; this.naert = naert; this.sist = D.length && dom(this.world, D, b, this.skjerm).ok ? D : []; return b; }
  /** Den frie delen av skjermen har fått en ny størrelse. Var alt med før, skal det være med fortsatt. */
  tilpass(): Bilde | null { const h = this.her; return !h || !this.sist.length || dom(this.world, this.sist, h, this.skjerm).hvorfor !== 'utenfor' ? null : this.sett(still(this.world, this.sist, this.vinkel, this.skjerm, 0.9), this.sist); }
  private finnes(ider: readonly ObjId[]): ObjId[] { return ider.filter((id) => this.world.objekt(id)); }
  private get emner(): Del[] { return alle(this.world, this.finnes(this.emne)); }

  /** Mens man venter, ses det på emnet. Får ikke alt plass på en mobil, holder det med det som alt er i bildet. */
  private vente(): Del[] {
    const w = this.world, h = this.her, L = this.finnes(this.emne), F = this.faarPlass(L, [], this.vinkel);
    return F.length < L.length && h && L.some((id) => dom(w, helt(w, id), h, this.skjerm, 0.7).ok) ? [] : alle(w, F);
  }

  /** Kamerahandlingen i forsøket. `videre` er det som skjer etterpå i steget: det skal helst også få plass, så kameraet slipper å flytte seg med en gang. */
  kamera(k: KameraHandling, videre: readonly Action[] = []): Bilde {
    const w = this.world, s = this.skjerm, el0 = k.vinkel ?? [10, 13], vinkel: [number, number] = [el0[0], el0[1]]; this.vinkel = vinkel; this.strimmel = null;
    if (typeof k.mot !== 'string' && typeof k.mot[0] === 'number') { this.emne = []; return this.sett(this.punkt(k.mot as Vec3, k.avstand ?? 0.6, vinkel)); }
    let ider = this.finnes([k.mot].flat() as ObjId[]); if (!ider.length) return this.sett(fraVinkel([0, 0.1, 0], 1, vinkel));
    ider = this.faarPlass(ider, videre, vinkel);
    const maaler = ider.every((id) => erInstrument(w, w.krev(id))); if (!maaler) this.emne = ider.filter((id) => !erInstrument(w, w.krev(id)));
    let D = maaler ? ider.flatMap((id) => [...helt(w, id, 0), skala(w, id)!]) : alle(w, ider);
    const naert = k.avstand !== undefined && k.avstand < NAERBILDE * innramming(D.flatMap((d) => d.P), vinkel, s, 0.88).avstand; this.naert = naert ? ider.flatMap((id) => medBarn(w, id)) : [];
    const lag = (D: Del[]) => { const alt = D.flatMap((d) => d.P), inn = ider.flatMap((id) => [...kjerne(w, id), ...(ider.length > 1 ? midten(w, id)[0].P : [])]); return besteVinkel(w, D, vinkel, (v) => this.nart(k.avstand, alt, inn, v, naert)); };
    let b = lag(D);
    // Ta med det som skjer rett etterpå, når alt fortsatt blir stort nok
    for (const a of videre) {
      if (a.a === 'kamera') break;
      const F = fokus(w, { action: a, data: {} } as unknown as Activity); if (!F.length || dom(w, this.maaMed(F), b, s, mildt(F)).ok) continue;
      const U = [...D, ...F], c = lag(U); if (!dom(w, U, c, s, 1.4).ok || !this.stort(ider, c)) break; D = U; b = c;
    }
    return this.sett(b, D, this.naert);
  }
  /** På en mobil får ikke hele benken plass i bredden. Da tas det som er lengst fra det neste som skjer, bort, og kameraet kommer til det når det trengs. */
  private faarPlass(ider: ObjId[], videre: readonly Action[], vinkel: [number, number]): ObjId[] {
    const w = this.world, s = this.skjerm, L = [...ider], sted = (id: ObjId) => stedet(w, id).pos, trangt = () => { const I = innramming(L.flatMap((id) => midten(w, id)[0].P), vinkel, s, 0.97), b = fraVinkel(I.mot, I.avstand, vinkel); return I.avstand > 2.8 || (s.b < 600 && L.some((id) => plass(omriss(w, id), b, s).px < 42)); };
    if (L.length < 2 || !trangt()) return L;
    const til = videre.slice(0, videre.findIndex((a) => a.a === 'kamera') >>> 0).flatMap((a) => fokus(w, { action: a, data: {} } as unknown as Activity)).map((d) => d.id).find((id) => L.includes(id)) ?? L[0], her = sted(til);
    while (L.length > 1 && trangt()) L.splice(L.reduce((m, id, i) => (Math.hypot(...sub(sted(id), her)) > Math.hypot(...sub(sted(L[m]), her)) ? i : m), 0), 1);
    return L;
  }
  /** Er det forsøket pekte på, fortsatt et ordentlig stykke av bildet? */
  private stort(ider: ObjId[], b: Bilde): boolean { return plass(ider.flatMap((id) => omriss(this.world, id)), b, this.skjerm).andel > 0.45; }
  /** Et punkt i lufta med en avstand. Den frie delen er mindre enn skjermen, så kameraet rygger tilsvarende. */
  private punkt(mot: Vec3, d: number, vinkel: [number, number]): Bilde { const s = this.skjerm, r = ramme(s), hel = Math.tan((s.fov * G) / 2); return fraVinkel(mot, d * klem(hel / Math.min(r.t.y, r.t.x), 1, 1.75), vinkel); }
  /** Alt skal være med. Bare når forsøket ber om et tydelig nærbilde, holder det med innholdet. */
  private nart(avstand: number | undefined, alt: Vec3[], inn: Vec3[], v: [number, number], naert: boolean): Bilde {
    const s = this.skjerm, A = innramming(alt, v, s, 0.88); if (avstand === undefined) return fraVinkel(A.mot, A.avstand, v);
    if (!naert) return fraVinkel(A.mot, klem(avstand, A.avstand, A.avstand * 1.3), v);
    const I = innramming(inn, v, s, 0.8), d = Math.min(A.avstand, Math.max(avstand, I.avstand)), t = A.avstand > I.avstand ? klem((d - I.avstand) / (A.avstand - I.avstand), 0, 1) : 1;
    return fraVinkel(I.mot.map((x, i) => x + (A.mot[i] - x) * t) as Vec3, d, v);
  }

  /** Flytter kameraet dit delene synes, om de ikke gjør det alt. Helst sammen med det eleven følger med på. */
  private sjekk(D: Del[], med = true): Bilde | null {
    const h = this.her, b = this.finn(D, med); return b && h && Math.hypot(...sub(b.pos, h.pos)) + Math.hypot(...sub(b.mot, h.mot)) < 0.01 ? null : b;
  }
  private finn(D: Del[], med: boolean): Bilde | null {
    const w = this.world, s = this.skjerm, h = this.her; if (!D.length || !h) return null;
    const krav = mildt(D); if (dom(w, this.maaMed(D), h, s, krav).ok) { this.sist = D; return null; }
    const E = med ? this.emner : []; if (E.length) { const U = [...E, ...D], b = still(w, U, this.vinkel, s, 0.88); if (dom(w, U, b, s, krav).ok && this.stort(this.finnes(this.emne), b)) return this.sett(b, U); }
    if (D.some((d) => d.helst)) { const papir = D.some((d) => d.px), b = still(w, D.map((d) => ({ ...d, P: d.helst ?? d.P, px: 0 })), this.vinkel, s, papir ? 0.92 : 0.8); if (dom(w, D, b, s, papir ? 0.8 : 1.2).ok) return this.sett(b, D); }
    return this.sett(still(w, D, this.vinkel, s, D.some((d) => d.andel > 0.3) ? 0.8 : 0.72), D);
  }
  /** Et rør som ligger, reises opp før det helles noe i det. Et kapillarrør blir liggende. */
  private ligger(a: Action): boolean { const o = a.a === 'hell' || a.a === 'tilsett' ? this.world.objekt(a.til) : undefined; if (o && (GRIPER.has(o.type) || o.type === 'kapillarror')) return false; return !!o?.mix && !o.parent && rot(stedet(this.world, o.id).quat, [0, 1, 0])[1] < 0.5; }
  /** En handling begynner. */
  start(x: Activity): Bilde | null {
    if (this.stegetErFerdig) { this.stegetErFerdig = false; this.strimmel = null; }
    const a = x.action, w = this.world; if (a.a === 'plasser' && x.varighet > 2) return null; if (a.a === 'kamera' || a.a === 'si' || LOFTES.has(a.a)) return null;
    if (this.ligger(a) || ('til' in a && typeof a.til === 'string' && GRIPER.has(w.objekt(a.til)?.type ?? ''))) return null;
    const F = fokus(w, x), b = this.sjekk(F.length ? F : a.a === 'vent' ? this.vente() : []);
    if ((a.a === 'hell' || a.a === 'tilsett' || a.a === 'pipetter' || a.a === 'filtrer' || a.a === 'test' || a.a === 'rist' || a.a === 'rør') && F.length && !/avfall|skyll/i.test(w.objekt(F[0].id)?.etikett ?? '') && !this.emne.includes(F[0].id) && b) this.emne = [F[0].id];
    if (a.a === 'test' && F.length && /^(lakmus|ph)papir$/.test(w.objekt(a.verktoy)?.type ?? '')) this.emne = [this.strimmel = a.verktoy];
    return b;
  }
  /** To ganger i sekundet mens handlingen pågår: Redskapet er framme, og glasset kan være løftet. Da ses det etter der det faktisk er. */
  underveis(x: Activity): Bilde | null {
    const a = x.action.a, h = this.her; if (!h || x.p > 0.8 || ['kamera', 'si', 'koble', 'les-av'].includes(a) || this.ligger(x.action)) return null; // på slutten er tingen på vei ned igjen
    // Glasset skal tilbake dit det sto. Får begge stedene plass, blir kameraet stående.
    const D = fokus(this.world, x).map((d) => (['rist', 'luft', 'løft'].includes(a) && this.world.rt(d.id).holdt ? { ...d, helst: [...d.P, ...omriss(this.world, d.id, stedet(this.world, d.id, false))] } : d)), redskap = LOFTES.has(a) || (x.action.a === 'hell' && GRIPER.has(this.world.objekt(x.action.til)?.type ?? '')) || (a === 'plasser' && x.varighet > 2);
    return D.length && (redskap || ['utenfor', 'skjult'].includes(dom(this.world, D, h, this.skjerm, 0).hvorfor ?? '')) ? this.sjekk(D, false) : null;
  }
  slutt(x: Activity): Bilde | null {
    const a = x.action, w = this.world, t = a.a === 'filtrer' ? w.objekt(a.trakt) : undefined;
    // Det faste som ble igjen på filteret, er det man skal se etter filtreringen
    if (t?.mix && w.visuell(t.id).faste.some((f) => f.volum > 0.02)) { this.emne = [t.id]; return this.sjekk([kake(w, t)], false); }
    const o = (a.a === 'løsne' || a.a === 'plasser' || a.a === 'flytt') ? w.objekt(a.id) : undefined;
    return o?.mix ? this.sjekk(helt(w, o.id, 0)) : null;
  }
  /** Steget er gjort. Nå skal eleven se på det det handlet om, og ikke på måleren som ble lest av sist. */
  stegslutt(s: Steg): Bilde | null { this.stegetErFerdig = true; return this.sjekk(this.stegdeler(s), false); }
  /** Det man skal se når steget er gjort: det forsøket sist pekte på, eller det kravene i steget gjelder. */
  stegdeler(s: Steg): Del[] {
    if (this.strimmel && this.world.objekt(this.strimmel)) return helt(this.world, this.strimmel, 0.3);
    const w = this.world, m = stegmal(w, s), k = s.handlinger.findLast((a): a is KameraHandling => a.a === 'kamera'), pekt = k ? this.finnes([k.mot].flat().filter((x): x is ObjId => typeof x === 'string')) : [];
    const ting = pekt.filter((id) => !erInstrument(w, w.krev(id))), se = m.se.length ? m.se : m.lese.length ? [] : m.ellers;
    const felles = ting.filter((id) => se.includes(id) || medBarn(w, id).some((b) => se.includes(b))), valgt = this.faarPlass(felles.length ? felles : ting.length ? ting : se, [], this.vinkel);
    if (valgt.length) {
      const D = alle(w, valgt), trangt = valgt.length === 1 && dom(w, D, still(w, D, this.vinkel, this.skjerm), this.skjerm).hvorfor === 'liten';
      return trangt ? D.filter((d) => d.id === valgt[0]) : D; // på en mobil er kolben med kjøler og forlag for bred
    }
    // Tallene er lest av, så displayene kan være mindre nå. Får de ikke plass sammen, tas det siste.
    const L = [...new Set([...m.lese, ...pekt])], D = L.flatMap((id) => { const d = skala(w, id, 40); return d ? [d] : []; });
    return D.length > 1 && dom(w, D, still(w, D, this.vinkel, this.skjerm), this.skjerm).hvorfor === 'liten' ? D.slice(-1) : D;
  }
}
