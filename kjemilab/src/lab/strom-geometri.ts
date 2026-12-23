/** Hvor kontakter og elektroder er i rommet: kontaktpunkter, nedsenket flate, klemmer som senkes, og røret over en elektrode. */
import type { Mixture } from '../chem/mixture.ts';
import { ANCHOR_DIRS } from './anchors.ts';
import { anker, elektrodeBredde, elektrodeOmkrets, hoydeAv, klemmeRotY, krokX, KROK, kroklengde, profilAv, randvolum, rRand, utstyr } from './catalog.ts';
import { add, klem, rot, sub } from './geom.ts';
import { heightAt, profileRadius } from './profiles.ts';
import type { LabObject, ObjId, Tube, Vec3 } from './types.ts';
import type { World } from './world.ts';

type Beholder = LabObject & { mix: Mixture };
const cm = 0.01;

// ---------------------------------------------------------------- kontakter

export const kontakter = (o: LabObject): string[] => utstyr(o.type).kontakter ?? [];
export const erLeder = (o: LabObject): boolean => kontakter(o).length > 0;
export const polAv = (k: string | undefined): '+' | '-' | undefined => (k?.startsWith('pluss') ? '+' : k === 'minus' ? '-' : undefined);
/** Kontakten en ledning sitter i, ut fra navn eller pol. Pluss er den første kontakten, minus den andre. */
export function kontaktAv(o: LabObject, navn?: string, pol?: '+' | '-'): string {
  const k = kontakter(o);
  if (navn !== undefined && k.includes(navn)) return navn;
  return pol === '-' ? k[1] ?? k[0] : k[0];
}
export const iKontakt = (t: Tube, id: ObjId, o: LabObject): string[] => [...(t.fra === id ? [kontaktAv(o, t.kontaktFra, t.polFra)] : []), ...(t.til === id ? [kontaktAv(o, t.kontaktTil, t.polTil)] : [])];
/** Første kontakt uten ledning, ellers den første (elektroden har bare én, og flere ledninger kan sitte i samme kontakt). */
export function ledigKontakt(w: World, o: LabObject): string {
  const brukt = new Set(w.tubes.flatMap((t) => (t.med === 'ledning' ? iKontakt(t, o.id, o) : []))), k = kontakter(o);
  return k.find((x) => !brukt.has(x) && !x.startsWith('pluss_')) ?? k[0];
}
export const KONTAKTNAVN: Record<string, string> = { pluss: 'pluss', minus: 'minus', a: 'a', b: 'b', loper: 'løperen', felles: 'fellespunktet', klemme: 'klemma', pluss_a: 'A-inngangen', pluss_ma: 'mA-inngangen' };

/** Navnet på en kontakt til brukeren. Ei pære har ikke pluss og minus. */
export const kontaktnavn = (o: LabObject, k: string): string => (o.type === 'lyspaere' && k === 'pluss' ? 'den ene siden' : o.type === 'lyspaere' && k === 'minus' ? 'den andre siden' : KONTAKTNAVN[k] ?? k);

/** Plassen og retningen til en kontakt i verden. Til kabler og magnetfelt. */
export function kontaktpunkt(w: World, id: ObjId, kontakt?: string): { pos: Vec3; retn: Vec3 } {
  const o = w.krev(id), P = w.worldPose(id), m = utstyr(o.type).modell ?? o.type;
  let k = kontaktAv(o, kontakt);
  if (o.type === 'multimeter' && k === 'pluss') k = o.state.modus === 'A' ? 'pluss_a' : o.state.modus === 'mA' ? 'pluss_ma' : k;
  if (o.state.krok) { const b = krokbane(w, id); if (b.length > 1) return { pos: b[b.length - 1], retn: [0, 1, 0] }; }
  return { pos: add(P.pos, rot(P.quat, anker(m, k))), retn: rot(P.quat, ANCHOR_DIRS[m]?.[k] ?? [0, 1, 0]) };
}
/** Den isolerte bøylen til en elektrode som står opp ned i et glass: fra foten, langs bunnen, opp langs veggen og over kanten. */
export function krokbane(w: World, id: ObjId): Vec3[] {
  const o = w.krev(id), kar = o.parent && w.objekt(o.parent.id), p = kar && profilAv(kar);
  if (!o.state.krok || !kar || !p) return [];
  const P = w.worldPose(kar.id), r = rot([0, Math.sin(o.rotY / 2), 0, Math.cos(o.rotY / 2)], [1, 0, 0]), y0 = p.inner[0][1] * cm, x0 = krokX(kar, o), H = p.height * cm;
  const pkt = (x: number, y: number): Vec3 => add(P.pos, rot(P.quat, [r[0] * x, y, r[2] * x]));
  const vegg = (y: number) => profileRadius(p.inner, y / cm) * cm - 0.003;
  return [pkt(x0, y0 + KROK.fot), pkt(x0, y0 + 0.004), pkt(Math.max(x0, vegg(y0 + 0.012) - 0.006), y0 + 0.004), pkt(vegg(H * 0.3), y0 + 0.014), pkt(vegg(H * 0.95), H + 0.004), pkt(rRand(p) + 0.006, H + 0.01), pkt(rRand(p) + 0.012, H - 0.002)];
}

// ---------------------------------------------------------------- elektroder i væske

export interface Nedsenket {
  /** Blandingen elektroden står i, og navnet på løsningen i kretsen. */
  v: Beholder;
  /** Røret elektroden står inne i, når det er satt over den. */ ror?: Beholder;
  /** Våt lengde og lengde i gass inne i røret, cm, og våt flate, cm². */
  dyp: number; torr: number; A: number;
  /** −1 i venstre arm av et U-rør, +1 i høyre. */ arm: number;
  /** Fri tverrflate i røret eller fruktkjøttet, cm². 0: åpent glass. */ trang: number;
}
/** Høyden på vannsøylen i et omvendt rør, over åpningen, m. */
function omvendtSoyle(o: Beholder): number { const p = profilAv(o)!; return (p.height - heightAt(p.inner, randvolum(o) - o.mix.volume)) * cm; }

/** Beholderen spissen av en fritt hengende elektrode er nede i. */
export function karVed(w: World, p: Vec3): Beholder | null {
  for (const c of w.objects.values()) {
    if (!c.mix || c.state.invertert) continue;
    const q = profilAv(c); if (!q || c.type === 'gassproyte') continue;
    const P = w.worldPose(c.id), d = sub(p, P.pos);
    if (P.opp[1] < 0.98 || d[1] < q.inner[0][1] * cm - 0.004 || d[1] > q.height * cm) continue;
    if (Math.hypot(d[0], d[2]) < profileRadius(q.inner, d[1] / cm) * cm + 0.001) return c as Beholder;
  }
  return null;
}
/** Røret som står over en elektrode. */
const rorOver = (w: World, e: LabObject): Beholder | undefined => {
  if (!e.parent) return undefined;
  for (const o of w.objects.values()) if (o.state.over === e.id && o.state.invertert && o.parent?.id === e.parent.id) return o as Beholder;
  return undefined;
};

export function nedsenket(w: World, e: LabObject): Nedsenket | null {
  const f = e.parent && w.objekt(e.parent.id), omk = elektrodeOmkrets(e.state.sub, e.storrelse);
  if (!f) return null;
  if (f.type === 'frukt') return f.mix && f.mix.volume > 1 && e.parent!.slot === 'i' ? { v: f as Beholder, dyp: 3, torr: 0, A: omk * 3, arm: 0, trang: 1 } : null;
  if (e.state.krok) { // foten er isolert, resten av stanga peker opp
    if (!f.mix) return null;
    const ror = rorOver(w, e), L = kroklengde(e) * 100, bunn = (KROK.apning - KROK.fot) * 100; // bart fra åpningen på røret
    if (ror) {
      const h = omvendtSoyle(ror) * 100, dyp = klem(h, 0, L - bunn), p = profilAv(ror)!, r = p.inner[Math.max(0, p.inner.length - 3)][0];
      return { v: ror, ror, dyp, torr: L - bunn - dyp, A: omk * dyp, arm: 0, trang: Math.max(0.15, Math.PI * r * r - omk * omk * 0.05) };
    }
    const dyp = klem(w.niva(f) * 100 - (profilAv(f)?.inner[0][1] ?? 0) - KROK.apning * 100, 0, L - bunn);
    return { v: f as Beholder, dyp, torr: 0, A: omk * dyp, arm: 0, trang: 0 };
  }
  const tipp = w.worldPose(e.id).pos; let v: Beholder | null;
  if (f.mix && w.spor(e)?.kind === 'i') v = f as Beholder; else v = karVed(w, tipp);
  if (!v) return null;
  const dyp = klem((w.worldPose(v.id).pos[1] + w.niva(v) - tipp[1]) * 100, 0, 9.2);
  return { v, dyp, torr: 0, A: omk * dyp, arm: v.type === 'u-ror' ? (e.parent!.slot === 'venstre' ? -1 : 1) : 0, trang: v.type === 'u-ror' ? 3 : 0 };
}
/** Motstanden i løsningen fra elektroden og ut, ohm. kappa i S/cm. */
export function losningsmotstand(n: Nedsenket, kappa: number): number {
  if (n.v.type === 'frukt') return 4 / (kappa * 0.35 * Math.max(n.A, 0.3)); // cellevegger og hinner stenger det meste av tverrsnittet
  if (n.ror) return 0.5 / (kappa * Math.max(n.A, 0.2)) + Math.min(0.5 * n.dyp, 1) / (kappa * n.trang); // mesteparten av strømmen går fra enden nærmest åpningen
  if (n.arm) return 16 / (kappa * Math.max(n.A, 0.5));
  // Åpent glass: strømmen sprer seg fra staven (radius r) mot en stav 4,2 cm unna. Glassveggen gir leddet 0,86 (speilladninger, a = 3,3 cm).
  const L = Math.max(n.dyp, 0.3), r = Math.max(0.02, n.A / Math.max(n.dyp, 1e-3) / (2 * Math.PI));
  return (Math.log(Math.max(1.5, 4.2 / r)) + 0.86) / (2 * Math.PI * kappa * L);
}
/** Motstanden gjennom åpningen på et rør som står opp ned i karet, ohm. */
export const apningsmotstand = (ror: Beholder, kappa: number): number => { const r = rRand(profilAv(ror)!) * 100; return 1.6 / (kappa * Math.PI * r * r); };

// ---------------------------------------------------------------- elektrode i stativklemme

const KLARING = 0.012;
const elektrodeI = (w: World, kl: LabObject) => w.barn(kl.id).find((x) => x.type === 'elektrode' && w.spor(x)?.kind === 'klemme');
/** Beholderen under elektroden, også når den henger over kanten. */
function karUnder(w: World, p: Vec3): Beholder | null {
  let best: Beholder | null = null, topp = -1;
  for (const c of w.objects.values()) {
    if (!c.mix || c.state.invertert) continue;
    const q = profilAv(c); if (!q || rRand(q) < 0.006 || c.type === 'gassproyte') continue;
    const P = w.worldPose(c.id), y = P.pos[1] + q.height * cm;
    if (P.opp[1] > 0.98 && Math.hypot(p[0] - P.pos[0], p[2] - P.pos[2]) < rRand(q) - 0.001 && y > topp) { best = c as Beholder; topp = y; }
  }
  return best;
}
/** Laveste høyde klemma kan ha uten at elektroden går gjennom bunnen eller klemma treffer glasskanten. */
function lavest(w: World, kl: LabObject, e: LabObject, c: Beholder, luft: number): number {
  const p = profilAv(c)!, P = w.worldPose(c.id).pos[1], tipp = w.worldPose(e.id).pos[1], mal = Math.max(P + p.inner[0][1] * cm + luft, P + p.height * cm + KLARING - hoydeAv(e) * 0.93);
  return klem(kl.state.hoyde + mal - tipp, 0.05, 0.54);
}
/** Senk klemma til elektroden står nede i glasset under. */
export function senkElektrode(w: World, kl: LabObject): boolean {
  const e = elektrodeI(w, kl), c = e && karUnder(w, w.worldPose(e.id).pos);
  if (!e || !c || typeof kl.state.hoyde !== 'number') return false;
  kl.state.hoyde = lavest(w, kl, e, c, 0.012);
  return true;
}
/** Når høyden eller svingen er stilt for hånd: stopp mot bunnen og kanten av glasset. */
export function stoppMotGlass(w: World, kl: LabObject): void {
  const e = elektrodeI(w, kl), c = e && karUnder(w, w.worldPose(e.id).pos);
  if (e && c) kl.state.hoyde = Math.max(kl.state.hoyde, lavest(w, kl, e, c, 0.002));
}
/** Dreier klemma om stanga. */
export function settSving(kl: LabObject, grader: number): void { kl.state.sving = grader; kl.rotY = klemmeRotY(kl.type) + (grader * Math.PI) / 180; }

type P2 = [number, number];
const FLATE = new Set(['strimmel', 'plate']);
const erFlat = (e: LabObject) => FLATE.has(e.storrelse ?? 'strimmel') && e.state.sub !== 'C';
/** Elektroden sett ovenfra: linja fra kant til kant, og halve tykkelsen. En rund stang er et punkt med radius. */
function omriss(w: World, e: LabObject): { a: P2; b: P2; t: number } {
  const P = w.worldPose(e.id), h = elektrodeBredde(e.state.sub, e.storrelse), [x, , z] = P.pos;
  if (!erFlat(e)) return { a: [x, z], b: [x, z], t: h };
  const r = rot(P.quat, w.spor(e)?.kind === 'i' ? [0, 0, h] : [h, 0, 0]); // i et glass henger den bøyd over kanten, med flaten mot midten
  return { a: [x - r[0], z - r[2]], b: [x + r[0], z + r[2]], t: 0.0005 };
}
/** Korteste avstand mellom to linjestykker. */
function linjeavstand(a: P2, b: P2, c: P2, d: P2): number {
  const s = (p: P2, q: P2, r: P2) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  if (s(a, b, c) * s(a, b, d) < 0 && s(c, d, a) * s(c, d, b) < 0) return 0;
  const til = (p: P2, u: P2, v: P2) => { const x = v[0] - u[0], y = v[1] - u[1], L = x * x + y * y, t = L ? klem(((p[0] - u[0]) * x + (p[1] - u[1]) * y) / L, 0, 1) : 0; return Math.hypot(u[0] + t * x - p[0], u[1] + t * y - p[1]); };
  return Math.min(til(a, c, d), til(b, c, d), til(c, a, b), til(d, a, b));
}
/** Står to elektroder så tett at metallet berører hverandre? */
export function berorer(w: World, a: LabObject, b: LabObject): boolean {
  if (a.state.krok || b.state.krok || a.parent?.id === b.parent?.id) return false; // sporene holder dem fra hverandre
  const p = omriss(w, a), q = omriss(w, b);
  return linjeavstand(p.a, p.b, q.a, q.b) < p.t + q.t + 0.0008;
}
/**
 * Sving klemma så elektroden henger over nærmeste glass, og minst 2,4 cm fra elektrodene som er der fra før.
 * Gjør ingenting når den allerede henger fint.
 */
export function ordneElektrode(w: World, kl: LabObject): void {
  const e = elektrodeI(w, kl); if (!e) return;
  e.rotY = erFlat(e) ? Math.PI / 2 : 0; // klemma griper om flatene, så to plater på samme stativ står med flatene mot hverandre
  const S = w.worldPose(kl.id).pos;
  const P0 = w.worldPose(e.id).pos, R = Math.hypot(P0[0] - S[0], P0[2] - S[2]), v0 = Math.atan2(P0[0] - S[0], P0[2] - S[2]), s0 = (kl.state.sving as number) ?? 0;
  const andre = [...w.objects.values()].filter((x) => x.type === 'elektrode' && x !== e && x.parent).map((x) => w.worldPose(x.id).pos), b = elektrodeBredde(e.state.sub, e.storrelse);
  let best = NaN, kost = Infinity;
  for (let s = -75; s <= 75; s++) {
    const v = v0 + ((s - s0) * Math.PI) / 180, p: Vec3 = [S[0] + R * Math.sin(v), P0[1], S[2] + R * Math.cos(v)], c = karUnder(w, p);
    if (!c) continue;
    const C = w.worldPose(c.id).pos, ut = (r: number) => Math.hypot(p[0] + r * Math.sin(v) - C[0], p[2] + r * Math.cos(v) - C[2]);
    const fri = rRand(profilAv(c)!) - (erFlat(e) ? Math.max(ut(b), ut(-b)) : ut(0) + b), d = Math.min(1, ...andre.map((q) => Math.hypot(q[0] - p[0], q[2] - p[2])));
    if (fri < 0.002) continue;
    const k = Math.abs(s - s0) + (d < 0.024 ? 1e4 * (0.024 - d) + 50 : 0);
    if (k < kost) { kost = k; best = s; }
  }
  if (Number.isFinite(best) && best !== s0) settSving(kl, best);
}
