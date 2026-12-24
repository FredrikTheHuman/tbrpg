/** Flytting av væske: helling, søl, kraner og filtrering. */
import type { Mixture } from '../chem/mixture.ts';
import { fastsum, tettestVaeske, tettFast, vaeskeVed } from '../chem/nivaa.ts';
import type { RGB } from '../chem/types.ts';
import { anker, erPropp, hoydeAv, kapasitet, profilAv, rRand, randvolum, utstyr } from './catalog.ts';
import { avstandXZ, klem } from './geom.ts';
import { kjolertut } from './kjoling.ts';
import { fangkar } from './overlop.ts';
import type { LabObject, ObjId, Vec3 } from './types.ts';
import type { World } from './world.ts';

type Beholder = LabObject & { mix: Mixture };
export const DRAPE = 0.05;

/** Farge på en stråle av væsken: absorpsjon per cm, uklarhet og det man ser gjennom 4 mm. */
export function stralefarge(w: World, id: ObjId, topp = true): { sigma: RGB; turbiditet: number; farge: RGB } {
  const lag = w.visuell(id).lag, l = topp ? lag.at(-1) : lag[0];
  if (!l) return { sigma: [0, 0, 0], turbiditet: 0, farge: [1, 1, 1] };
  const u = 1 - Math.exp(-l.turbiditet * 0.4);
  return { sigma: l.sigma, turbiditet: l.turbiditet, farge: l.sigma.map((s, i) => Math.exp(-s * 0.4) * (1 - u) + l.spredfarge[i] * u) as RGB };
}

export function sol(w: World, pos: Vec3, mL: number, farge: RGB): void {
  if (mL <= 0) return;
  const n = w.sol.find((s) => avstandXZ(s.pos, pos) < 0.06);
  if (n) { const a = mL / (n.mL + mL); n.farge = n.farge.map((v, i) => v + (farge[i] - v) * a) as RGB; n.mL += mL; }
  else w.sol.push({ pos: [pos[0], 0, pos[2]], mL, farge });
}

/** Tøm en blanding over i en beholder. Returnerer mL som ikke fikk plass og ble sølt. */
export function hellI(w: World, til: Beholder, bit: Mixture): number {
  if (til.state.knust) { const f = w.nyMix(); f.merge(bit); sol(w, w.worldPose(til.id).pos, f.volume, [0.9, 0.9, 0.9]); return f.volume; }
  const rand = randvolum(til), f = fastsum(til.mix), n = bit.state.solids.length ? fastsum(bit, tettestVaeske(til.mix) || tettestVaeske(bit)) : null;
  if (n) for (const k in f) n[k as keyof typeof n] += f[k as keyof typeof f];
  const plass = Math.max(0, vaeskeVed(rand, n ?? f) - til.mix.volume), v = bit.volume;
  let solt = 0;
  if (v > plass + 1e-6 && v > 0) {
    solt = v - plass;
    if (plass > 1e-3) til.mix.merge(bit.takeVolume(plass, { medFast: true }));
    const kar = fangkar(w, til);
    if (kar) hellI(w, kar, bit); else sol(w, w.worldPose(til.id).pos, solt, stralefarge(w, til.id).farge);
  } else til.mix.merge(bit);
  if (n && til.mix.volume > 0) { // det faste stoffet løfter flaten, og det som var i glasset fra før, renner over
    const over = til.mix.volume - vaeskeVed(rand, fastsum(til.mix));
    if (over > 0.02) { const ut = til.mix.takeVolume(over), kar = fangkar(w, til); solt += over; if (kar) hellI(w, kar, ut); else sol(w, w.worldPose(til.id).pos, over, stralefarge(w, til.id).farge); }
  }
  w.endret(til.id);
  return solt;
}

/** Alt innholdet, væske og faste stoffer. Beholderen blir stående tom, men fuktig. */
export function tomUt(w: World, o: Beholder): Mixture {
  const alt = o.mix;
  o.mix = w.nyMix({ T: w.Tamb });
  w.endret(o.id);
  return alt;
}
export const faststoff = (o: Beholder) => o.mix.state.solids.filter((s) => s.mol > 1e-9);

/** Åpningen på toppen: senter i verden og radius. Trakter har munnen som anker. */
export function apning(w: World, o: LabObject): { pos: Vec3; r: number } {
  const p = profilAv(o);
  if (p) return { pos: w.verdenspunkt(o.id, [0, p.height * 0.01, 0]), r: rRand(p) };
  const a = utstyr(o.type).tags.includes('trakt') ? anker(o.type, 'munn') : ([0, hoydeAv(o), 0] as Vec3);
  return { pos: w.verdenspunkt(o.id, a), r: utstyr(o.type).radius };
}

/** Beholderen som fanger opp noe som renner ned fra `tut` (verdenspunkt). Den øverste som ligger rett under. */
export function beholderUnder(w: World, tut: Vec3, unntatt: ObjId[]): Beholder | null {
  let best: Beholder | null = null, hoyest = -1;
  for (const o of w.beholdere()) {
    if (unntatt.includes(o.id) || o.state.invertert || o.state.knust) continue;
    if (!profilAv(o) && !utstyr(o.type).tags.includes('trakt')) continue;
    const a = apning(w, o), bunn = w.worldPose(o.id);
    if (bunn.opp[1] < 0.7 || avstandXZ(a.pos, tut) > Math.max(a.r, 0.008) + 0.002 || bunn.pos[1] > tut[1] + 0.005) continue;
    if (a.pos[1] > hoyest) { hoyest = a.pos[1]; best = o; }
  }
  return best;
}
/** Tuten på byrette, skilletrakt, trakt og kjøler i verden. */
export function tut(w: World, o: LabObject): Vec3 {
  const d = utstyr(o.type);
  if (d.tags.includes('trakt')) return w.verdenspunkt(o.id, anker(o.type, 'stilk'));
  if (o.type === 'liebigkjoler') return w.verdenspunkt(o.id, kjolertut(o));
  return w.verdenspunkt(o.id, [0, 0, 0]);
}
export function mottaker(w: World, o: LabObject): Beholder | null {
  const f = o.parent?.slot === 'munn' ? w.objekt(o.parent.id) : undefined; // trakt i en kolbe
  if (f?.mix) return f as Beholder;
  return beholderUnder(w, tut(w, o), [o.id]);
}

/** Volumstrøm gjennom en åpen kran, mL/s. Øker med åpningen og med væskehøyden over kranen. */
export function kranstrom(o: Beholder): number {
  const a = klem(o.state.kran ?? 0, 0, 1);
  if (a <= 0 || o.mix.volume <= 0) return 0;
  const fyll = klem(o.mix.volume / kapasitet(o), 0, 1);
  return (o.type === 'byrette' ? 2.2 : 14) * Math.pow(a, 1.6) * Math.sqrt(0.35 + 0.65 * fyll);
}

/** Slipp `mL` fra byrette/skilletrakt ned i det som står under. */
export function slipp(w: World, o: Beholder, mL: number): number {
  const v = Math.min(mL, o.mix.volume);
  if (v <= 1e-9) return 0;
  const til = mottaker(w, o), farge = stralefarge(w, o.id, false).farge;
  const bit = o.mix.takeVolume(v, { fase: 'bunn', medFast: true });
  w.endret(o.id);
  if (til) {
    const solt = hellI(w, til, bit);
    if (solt > 0.01) w.meldSjelden('fullt', 5, 'advarsel', `Det er fullt i ${w.navnB(til)}, og væsken renner over.`, til.id);
  } else {
    sol(w, tut(w, o), v, farge);
    w.meldSjelden('sol', 5, 'advarsel', `Det står ingenting under ${w.navnB(o)}. Væsken renner ut på benken.`, o.id);
  }
  return v;
}

export function draKraner(w: World, dt: number): void {
  for (const o of w.beholdere()) {
    if (o.state.kran === undefined || o.state.auto) continue;
    const r = w.rt(o.id), q = kranstrom(o);
    r.strom = q;
    if (q <= 0) continue;
    if (o.type === 'skilletrakt' && w.barn(o.id, 'munn').some((b) => erPropp(b) && !b.state.apen)) {
      r.strom = 0;
      w.meldSjelden('undertrykk', 20, 'info', 'Det renner ikke fordi det blir undertrykk. Ta av proppen øverst først.', o.id);
      continue;
    }
    if (o.mix.isEmpty) continue;
    if (q >= 0.35) slipp(w, o, q * dt);
    else { // liten åpning: væsken samler seg til dråper
      r.drape += q * dt;
      while (r.drape >= DRAPE - 1e-9) { r.drape -= DRAPE; r.drypp++; slipp(w, o, DRAPE); w.lyd('drypp', o.id, 0.4); }
    }
    if (o.mix.volume <= 1e-6) { o.state.kran = 0; r.strom = 0; r.drape = 0; w.melding('advarsel', `Det er tomt i ${w.navnB(o)}.`, o.id); }
  }
}

/** Væske som blir hengende i papiret og bunnfallet. */
export const holdtIgjen = (o: Beholder): number => {
  let cm3 = 0;
  for (const v of fastVolum(o)) cm3 += v;
  return (o.type === 'buchnertrakt' && o.state.vakuum ? 0.15 : 0.6) + (o.type === 'buchnertrakt' ? 0.1 : 0.45) * cm3;
};
/**
 * Det faste stoffet holder på all væska selv: en filterkake som har rent av, eller en fuktig haug av korn. Da renner ingenting når glasset vippes,
 * og stoffet må skrapes ut eller tas med spatel. Ellers står det væske over stoffet, og den kan helles av.
 */
export function erHaug(o: Beholder): boolean {
  const m = o.mix, V = m.volume; if (!faststoff(o).length) return false;
  if (V < 1e-3) return true;
  if (o.state.papir || utstyr(o.type).tags.includes('trakt')) return V <= Math.max(1.5, 1.2 * holdtIgjen(o));
  let korn = 0; for (const l of m.state.solids) if (!l.paa && ['pulver', 'krystaller', 'bunnfall'].includes(l.form)) korn += (l.mol * m.db.info(l.sub).M * (1 - l.susp)) / tettFast(m, l);
  return V <= 0.7 * korn; // hulrommene i en haug av korn er omtrent så store
}
function fastVolum(o: Beholder): number[] { return o.mix.visual(3).faste.filter((f) => f.hvor !== 'belegg').map((f) => f.volum); }

/** Trakter slipper væsken videre. Med filterpapir blir det faste stoffet igjen. */
export function filtrer(w: World, dt: number): void {
  for (const o of w.beholdere()) {
    if (!utstyr(o.type).tags.includes('trakt')) continue;
    const r = w.rt(o.id), V = o.mix.volume;
    r.strom = 0;
    if (V <= 1e-4) continue;
    const papir = !!o.state.filterpapir;
    if (papir && (r.mem.neste ?? 0) <= w.t) { r.mem.igjen = holdtIgjen(o); r.mem.kake = fastVolum(o).reduce((a, b) => a + b, 0); r.mem.neste = w.t + 0.5; }
    const igjen = papir ? r.mem.igjen : 0.02;
    if (V <= igjen) continue;
    const sug = o.type === 'buchnertrakt' && o.state.vakuum && o.parent && w.objekt(o.parent.id)?.type === 'sugekolbe';
    // Papiret alene slipper gjennom ca. 1,5 mL/s; bunnfallet tetter porene etter hvert.
    const q = papir ? ((sug ? 12 : 1.6) * (V / (V + (sug ? 2 : 10)))) / (1 + (sug ? 0.08 : 0.35) * r.mem.kake) : 9 * Math.sqrt(Math.min(1, V / 20)) + 0.5;
    const til = mottaker(w, o), v = Math.min(q * dt, V - igjen);
    r.strom = q;
    const bit = o.mix.takeVolume(v, { medFast: !papir });
    w.endret(o.id);
    if (til) { if (hellI(w, til, bit) > 0.01) w.meldSjelden('fullt', 5, 'advarsel', `Det er fullt i ${w.navnB(til)}, og filtratet renner over.`, til.id); }
    else { sol(w, tut(w, o), v, stralefarge(w, o.id).farge); w.meldSjelden('sol', 5, 'advarsel', 'Det står ingen beholder under trakten.', o.id); }
  }
}
