/**
 * UHELL. Når noe virkelig er farlig, skjer det her: glass sprekker, væske kastes ut og ting velter. Tegningen og lyden leser World.uhell og
 * state.knust og avgjør ingenting selv. Utfallet følger bare av energi, mengde, glass og avstand, så det er likt hver gang.
 * Hva som utløser et uhell, står i uhell-regler.ts. Forklaringene eleven leser, står i uhell-tekst.ts og hentes med forklarUhell().
 */
import type { Mixture } from '../chem/mixture.ts';
import { stor } from '../chem/tekst.ts';
import { hoydeAv, hvile, profilAv, rRand } from './catalog.ts';
import { avstandXZ, klem, qY, rot } from './geom.ts';
import { fangkar } from './overlop.ts';
import { BENK, ledigPlass } from './placement.ts';
import { hellI, sol, stralefarge, tomUt } from './transfer.ts';
import type { Action, LabObject, ObjId, Vec3 } from './types.ts';
import { forklarUhell } from './uhell-tekst.ts';
import type { World } from './world.ts';

export { forklarUhell } from './uhell-tekst.ts';

type Beholder = LabObject & { mix: Mixture };

export type UhellSlag = 'eksplosjon' | 'utbrudd' | 'stikkflamme' | 'sprut' | 'sprekk' | 'propp';
export interface Uhell {
  id: number; slag: UhellSlag; t: number; kilde: ObjId;
  /**
   * 0–1, satt av energien som frigjøres på under 0,1 s. 0,1 = skarpt pop, 0,3 = glasset sprekker, 0,6 = glasset splintres og væska kastes ut
   * over benken, 1 = alt innen en halvmeter velter eller knuses. Bare en eksplosjon tar glasset: ved sprut, propp og stikkflamme sier styrken
   * hvor kraftig det ser ut og høres ut. Fasiten er `knust`, `veltet` og state.sprukket.
   */
  styrke: number;
  /** Energien reaksjonen frigjør i alt, kJ. */
  kJ: number;
  /** Der det skjedde, i verden (m). */
  sted: [number, number, number];
  /** Flamme eller glimt, sRGB-hex. */
  farge?: string;
  brennendeBiter?: { sub: string; antall: number };
  /** Kastet ut av glasset, mL. */
  vaeske_mL?: number;
  knust: ObjId[]; veltet: ObjId[];
  /** Verneskjoldene som tok imot det som ble kastet mot dem. */
  skjermetAv?: ObjId[];
  stoff?: string;
  /** Hvilken regel som slo til: 'alkalimetall', 'knallgass', 'vann-i-syre' … Velger forklaringen. */
  arsak?: string;
  /** Tallene forklaringen bruker: g, mm, mL, C, bar … */
  tall?: Record<string, number>;
  /** Glasset det skjedde i, i bestemt form: «begerglasset». */
  glass?: string;
}
/** Det eleven skal lære av uhellet. Hvert felt er to–tre korte setninger. */
export interface Uhellsforklaring {
  id: string; overskrift: string;
  /** Hva skjedde? */ hva: string;
  /** Hvorfor? */ hvorfor: string;
  /** Hva hadde det gjort i et ekte klasserom? */ klasserom: string;
  /** Slik gjøres det trygt */ trygt: string;
}

/**
 * Styrken av energien som frigjøres på under 0,1 s. Kurven er tilpasset tre punkter (anslag): 0,6 kJ, en ertestor natriumbit, sprekker et vanlig
 * begerglass. 4 kJ, et gram natrium, splintrer det. 16 kJ rydder benken. `trang` er hvor mye verre det er fordi glasset holder på trykket.
 */
export const styrkeAv = (kJ: number, trang = 1): number => klem(0.361 * Math.pow(Math.max(0, kJ * trang), 0.365), 0, 1);
const SPREKK = 0.3, SPLINT = 0.6;

/** Kanten av glasset, cm. Et begerglass på 250 mL er målestokken: et smalt glass gir trykket ingen vei ut, og i et bredt kar går det rett opp. */
export function trangt(o: LabObject): number { const p = profilAv(o); return p ? klem(Math.pow(3.5 / (rRand(p) * 100), 0.8), 0.5, 4) : 1; }
/** Gass som går av inne i glasset: trykket er det samme i et lite og et stort glass, men veggen strekkes i takt med radien (σ = P·R/t). */
export function trangtForGass(o: LabObject, lukket: boolean): number {
  const p = profilAv(o); if (!p) return 1;
  const R = Math.max(...p.outer.map((q) => q[0])), apent = rRand(p) * 100 > 0.75 * R && p.height < 4 * R;
  return klem(R / 1.2, 0.5, 4) * (lukket ? 1.5 : apent ? 0.5 : 1);
}

export interface Hending {
  slag: UhellSlag; arsak: string; kJ: number; styrke: number;
  farge?: string; stoff?: string; biter?: { sub: string; antall: number }; tall?: Record<string, number>;
  /** mL som kastes ut når glasset holder. */
  ut_mL?: number;
  /** Glasset går uansett styrke ('knuser'), sprekker bare ('sprekker') eller holder ('holder'). Uten: det følger av styrken. */
  glass?: 'knuser' | 'sprekker' | 'holder';
  sted?: Vec3;
  /** Det som alt er skutt løs, som en propp. */
  loste?: ObjId[];
}

const roten = (w: World, o: LabObject): LabObject => { let x = o; while (x.parent) { const f = w.objekt(x.parent.id); if (!f) break; x = f; } return x; };
const skjort = (o: LabObject): boolean => { const p = profilAv(o); return !!p && (p.material === 'glass' || p.material === 'porselen'); };
/** Høye og lette ting som står fritt, velter. Flate skåler, stativ og tunge apparater blir stående. */
const LETT = new Set(['bunsenbrenner', 'telys', 'stearinlys', 'alkoholbrenner', 'sproyteflaske', 'reagensrorstativ']);
function vippbar(w: World, o: LabObject): boolean {
  if (o.state.veltet || o.state.knust || (o.parent && w.spor(o)?.kind !== 'på')) return false;
  if (w.sitterFast(o) || hvile(o).halvlengde > 0) return false;
  if (LETT.has(o.type)) return !o.parent;
  const p = profilAv(o); return !!p && p.material !== 'metall' && p.height > 1.2 * Math.max(...p.outer.map((q) => q[0]));
}

/** Verneskjoldet som står mellom a og b, sett ovenfra. */
export function skjoldMellom(w: World, a: Vec3, b: Vec3): LabObject | undefined {
  for (const s of w.objects.values()) {
    if (s.type !== 'verneskjold') continue;
    const h = hvile(s), P = w.worldPose(s.id).pos, B = h.halvlengde + h.halvbredde, d = rot(qY(s.rotY), [B, 0, 0]);
    const p: Vec3 = [P[0] - d[0], 0, P[2] - d[2]], q: Vec3 = [P[0] + d[0], 0, P[2] + d[2]];
    const kryss = (u: Vec3, v: Vec3, x: Vec3) => (v[0] - u[0]) * (x[2] - u[2]) - (v[2] - u[2]) * (x[0] - u[0]);
    if (kryss(a, b, p) * kryss(a, b, q) < 0 && kryss(p, q, a) * kryss(p, q, b) < 0) return s;
  }
  return undefined;
}

/** Velt o bort fra `fra`. Det som er i, renner ut på benken. */
function velt(w: World, o: LabObject, fra: Vec3): void {
  const f = w.worldPose(o.id), dx = f.pos[0] - fra[0], dz = f.pos[2] - fra[2], v = Math.hypot(dx, dz) > 1e-3 ? Math.atan2(-dz, dx) : 0;
  if (o.parent) { const p = f.pos; w.los(o, [p[0], p[2]], false); o.pos = [klem(p[0], BENK.x[0] + 0.05, BENK.x[1] - 0.05), 0, klem(p[2], BENK.z[0] + 0.03, BENK.z[1] - 0.03)]; }
  for (const b of w.barn(o.id)) if (b.parent!.slot !== 'munn') { w.los(b, undefined, true); if (vippbar(w, b)) velt(w, b, fra); }
  const L = hoydeAv(o) / 2; // toppen faller utover, så midten havner en halv høyde lenger ut
  o.pos = [klem(o.pos[0] + L * Math.cos(v), BENK.x[0] + 0.03, BENK.x[1] - 0.03), 0, klem(o.pos[2] - L * Math.sin(v), BENK.z[0] + 0.03, BENK.z[1] - 0.03)];
  o.rotY = v; o.state.veltet = true;
  if (o.state.tent) o.state.tent = false;
  if (o.mix && !o.mix.isEmpty && !w.barn(o.id, 'munn').length && !o.state.kork) {
    const farge = stralefarge(w, o.id).farge, ut = tomUt(w, o as Beholder), d = rot(qY(v), [0.05, 0, 0]);
    sol(w, [o.pos[0] + d[0], 0, o.pos[2] + d[2]], ut.volume, farge);
  }
  w.rt(o.id).anim = { fra: f, t: 0, T: 0.35, bue: 0 };
}

/** Knus o. Væska blir en dam, det som sto i glasset, faller ut, og skårene blir liggende. Gir mL som rant ut. */
export function knus(w: World, o: LabObject, fra: Vec3, veltet: ObjId[]): number {
  const p = w.worldPose(o.id).pos, s = o.parent && w.spor(o), kar = fangkar(w, o);
  let mL = 0;
  if (o.mix) {
    const farge = stralefarge(w, o.id).farge, alt = tomUt(w, o as Beholder); mL = alt.volume; alt.state.gas = {};
    if (kar) hellI(w, kar, alt); else spre(w, p, fra, mL, farge);
  }
  for (const b of w.barn(o.id)) { w.los(b, undefined, true); veltet.push(b.id); }
  w.tubes = w.tubes.filter((t) => t.fra !== o.id && t.til !== o.id);
  if (s && s.kind !== 'på' || kar) w.los(o, ledigPlass(w, o, [p[0], p[2]]), true);
  for (const k of ['tett', 'kork', 'lokk', 'sprukket', 'veltet', 'invertert', 'glassT', 'kran', '_biter']) delete o.state[k];
  o.state.knust = true;
  const r = w.rt(o.id); r.Tvegg = undefined; r.tentTil = -1; r.trykk = w.P; r.gassMLs = 0;
  return mL;
}
/** En stor dam der glasset sto, og fem skvetter rundt. Vinklene er faste, og et verneskjold stanser dem. */
function spre(w: World, p: Vec3, sentrum: Vec3, mL: number, farge: [number, number, number], avstand = 0.16): void {
  if (mL <= 0) return;
  let ute = 0;
  for (let i = 0; i < 5; i++) {
    const v = 0.7 + i * 2.4, R = avstand * (0.75 + 0.25 * ((i * 3) % 5) / 2), q: Vec3 = [p[0] + R * Math.cos(v), 0, p[2] + 0.8 * R * Math.sin(v)];
    if (q[0] < BENK.x[0] || q[0] > BENK.x[1] || q[2] < BENK.z[0] || q[2] > BENK.z[1] || skjoldMellom(w, sentrum, q)) continue;
    const d = Math.min(0.08 * mL, 12); ute += d; sol(w, q, d, farge);
  }
  sol(w, p, mL - ute, farge);
}

/** Rør handlingen ved et av disse glassene? */
const gjelder = (a: Action, ider: ObjId[]): boolean => Object.entries(a).some(([k, v]) => ['id', 'fra', 'til', 'i', 'byrette', 'trakt', 'verktoy'].includes(k) && ider.includes(v as string));

/** Uhellet skjer: glasset, naboene, sølet, meldingen og hendelsen. */
export function skje(w: World, o: LabObject, v: Hending): Uhell {
  const s = klem(v.styrke, 0, 1), blaser = v.slag === 'eksplosjon', P = w.worldPose(o.id), sted = v.sted ?? w.verdenspunkt(o.id, [0, Math.max(0.01, w.niva(o)), 0]);
  const u: Uhell = { id: w.nesteUhell++, slag: v.slag, t: w.t, kilde: o.id, styrke: +s.toFixed(3), kJ: +v.kJ.toPrecision(3), sted, farge: v.farge, brennendeBiter: v.biter, knust: [], veltet: [...(v.loste ?? [])], stoff: v.stoff, arsak: v.arsak, tall: v.tall, glass: w.navnB(o) };
  const V = o.mix?.volume ?? 0, brytes = skjort(o);
  const utfall = v.glass ?? (!blaser || s < SPREKK ? 'holder' : s < SPLINT ? 'sprekker' : 'knuser');
  if (utfall === 'knuser' && brytes) { u.vaeske_mL = knus(w, o, P.pos, u.veltet); u.knust.push(o.id); }
  else {
    if (utfall !== 'holder' && brytes) { o.state.sprukket = true; w.rt(o.id).aktivTil = w.t + 4; }
    const ut = Math.min(V, v.ut_mL ?? (blaser ? Math.min(V * klem((s - 0.1) / 0.6, 0, 0.9), 12 * Math.pow(v.kJ, 0.9)) : 0));
    if (ut > 0.01 && o.mix) { const farge = stralefarge(w, o.id).farge; o.mix.takeVolume(ut, { medFast: false }); w.endret(o.id); spre(w, P.pos, P.pos, ut, farge, 0.06 + rKant(o)); }
    u.vaeske_mL = ut;
    // Et lokk, et urglass eller en propp over åpningen blir slengt av.
    if (blaser) for (const b of w.barn(o.id, 'munn')) { w.los(b, undefined, true); u.veltet.push(b.id); }
    if (blaser && o.state.lokk) o.state.lokk = false;
  }
  const skjold = new Set<ObjId>(), rekke = 0.25 + 0.6 * s;
  for (const k of w.objects.values()) if (k.type === 'verneskjold' && v.slag !== 'sprekk') { const q = w.worldPose(k.id).pos; if (avstandXZ(q, P.pos) < rekke) skjold.add(k.id); }
  if (blaser && s > SPREKK) { // trykket og skårene treffer det som står nær
    const Rv = 0.5 * Math.pow((s - SPREKK) / 0.7, 0.8), Rk = 0.5 * Rv, mine = roten(w, o);
    for (const b of [...w.objects.values()]) {
      if (b === o || b === mine || b.state.knust || b.type === 'verneskjold' || u.veltet.includes(b.id) || w.objekt(b.id) !== b) continue;
      const q = w.worldPose(b.id).pos, d = avstandXZ(q, P.pos); if (d > Rv) continue;
      const vern = skjoldMellom(w, P.pos, q); if (vern) { skjold.add(vern.id); continue; }
      if (d < Rk && skjort(b) && !w.sitterFast(b)) { knus(w, b, P.pos, u.veltet); u.knust.push(b.id); }
      else if (vippbar(w, b)) { velt(w, b, P.pos); u.veltet.push(b.id); }
    }
  }
  if (skjold.size) u.skjermetAv = [...skjold];
  if (v.farge && (blaser || v.slag === 'stikkflamme')) for (const b of w.beholdere()) { // flammer og glødende dråper tenner det som er brennbart i åpne glass
    if (b === o || b.state.knust || w.barn(b.id, 'munn').length || b.state.kork) continue;
    const q = w.worldPose(b.id).pos; if (avstandXZ(q, P.pos) < 0.12 + 0.3 * s && !skjoldMellom(w, P.pos, q)) w.rt(b.id).tentTil = w.t + 0.3;
  }
  u.veltet = [...new Set(u.veltet)].filter((id) => !u.knust.includes(id));
  if (u.knust.length) for (const x of [...w.activities]) if (gjelder(x.action, u.knust)) w.avbryt(x, `${stor(w.navnB(u.knust[0]))} er knust.`);
  w.uhell.push(u); if (w.uhell.length > 12) w.uhell.shift();
  const f = forklarUhell(u);
  w.kjemi(o.id, { t: w.t, kind: 'fare', id: `uhell:${v.arsak}`, navn: f.overskrift, tekst: f.hva, forklaring: f.hvorfor });
  w.send({ type: 'uhell', obj: o.id, uhell: u });
  return u;
}
const rKant = (o: LabObject): number => { const p = profilAv(o); return p ? Math.max(...p.outer.map((q) => q[0])) * 0.01 : 0.03; };

/** Reis noe som ligger veltet. */
export function reis(w: World, o: LabObject, animert = true): void {
  const fra = w.worldPose(o.id); delete o.state.veltet;
  if (animert) w.rt(o.id).anim = { fra, t: 0, T: 0.5 };
}
/** Er det noe å rydde opp etter? */
export const rotete = (w: World): boolean => w.sol.length > 0 || [...w.objects.values()].some((o) => o.state.knust || o.state.sprukket || (o.state.veltet && !o.parent));
/** Fei opp skårene, tørk opp sølet og reis det som har veltet. Med id: bare den tingen og sølet rundt den. */
export function ryddOpp(w: World, id?: ObjId): void {
  const p = id === undefined ? undefined : w.worldPose(id).pos;
  for (const o of [...w.objects.values()]) {
    if (id !== undefined && o.id !== id) continue;
    if (o.state.knust || o.state.sprukket) w.slett(o.id); else if (o.state.veltet && !o.parent) reis(w, o);
  }
  w.sol = p ? w.sol.filter((s) => avstandXZ(s.pos, p) > 0.2) : [];
}
/** Alt handlingen peker på, må være helt. Det som ligger veltet, reises av den som tar i det. */
export function heltOgOppreist(w: World, a: Action): string | null {
  if (['fjern', 'rydd-opp', 'kamera', 'si', 'vent', 'ta-fram'].includes(a.a)) return null;
  const x = a as unknown as Record<string, unknown>;
  for (const k of ['id', 'fra', 'til', 'i', 'byrette', 'trakt', 'verktoy', 'over', 'med']) {
    const o = typeof x[k] === 'string' ? w.objekt(x[k] as string) : undefined; if (!o) continue;
    if (o.state.knust) return `${stor(w.navnB(o))} er knust. Rydd opp skårene, og ta fram et nytt glass.`;
    if (o.state.veltet && !o.parent) reis(w, o);
  }
  return null;
}
