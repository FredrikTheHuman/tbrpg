/** Saltbroen: hvor den står, hvor langt den når, og hva som skjer når glassene flyttes fra hverandre. */
import { anker, hoydeAv, profilAv } from './catalog.ts';
import { qY, type Quat } from './geom.ts';
import { kolliderer, ledigPlass } from './placement.ts';
import type { LabObject, ObjId, Pose } from './types.ts';
import { Avbrudd, type World } from './world.ts';

const cm = 0.01, FLYTT = 0.7;
/** Avstanden mellom de to beina, m. */
const SPENN = Math.abs(anker('saltbro', 'hoyre')[0] - anker('saltbro', 'venstre')[0]) || 0.1;
const rYtre = (o: LabObject) => Math.max(...profilAv(o)!.outer.map((q) => q[0])) * cm, rInni = (o: LabObject) => profilAv(o)!.inner.at(-1)![0] * cm;
const vannrett = (w: World, a: LabObject, b: LabObject) => { const p = w.worldPose(a.id).pos, q = w.worldPose(b.id).pos; return Math.hypot(q[0] - p[0], q[2] - p[2]); };

/** Kommer det et bein ned i hvert av glassene slik de står nå? */
export const rekker = (w: World, a: LabObject, b: LabObject): boolean => { const d = vannrett(w, a, b); return d <= SPENN + rInni(a) + rInni(b) - 0.012 && d >= rYtre(a) + rYtre(b) - 0.004 && Math.abs(w.worldPose(a.id).pos[1] - w.worldPose(b.id).pos[1]) < 0.03; };

/** Der broen står, med ett bein i hvert glass. null når den ikke er satt i. */
export function brostilling(w: World, bro: LabObject): { pos: Pose['pos']; quat: Quat } | null {
  const a = w.objekt(bro.state.fra), b = w.objekt(bro.state.til); if (!a?.mix || !b?.mix) return null;
  const A = w.worldPose(a.id).pos, B = w.worldPose(b.id).pos, bunn = Math.max(A[1] + profilAv(a)!.inner[0][1] * cm, B[1] + profilAv(b)!.inner[0][1] * cm), kant = Math.max(A[1] + hoydeAv(a), B[1] + hoydeAv(b));
  return { pos: [(A[0] + B[0]) / 2, Math.max(bunn + 0.008, kant - 0.078), (A[2] + B[2]) / 2], quat: qY(Math.atan2(-(B[2] - A[2]), B[0] - A[0])) };
}

/** Glassene må stå tett nok til at broen når ned i begge. Det som kan flyttes, settes inntil det andre, der det er plass. */
export function samleGlass(w: World, A: LabObject, B: LabObject, straks: boolean, bro?: ObjId): void {
  if (rekker(w, A, B)) return;
  if (A.parent && B.parent) throw new Avbrudd('Glassene står for langt fra hverandre, så saltbroen når ikke ned i begge. Sving klemmene så glassene står inntil hverandre.');
  const onsket = Math.max(rYtre(A) + rYtre(B) + 0.006, SPENN - (rInni(A) + rInni(B)) + 0.024);
  for (const [fast, flyt] of B.parent ? [[B, A]] : A.parent ? [[A, B]] : [[A, B], [B, A]]) {
    const p = w.worldPose(fast.id).pos, q = w.worldPose(flyt.id).pos, side = q[0] >= p[0] ? 0 : Math.PI;
    for (const v of [0, Math.PI, 0.5, -0.5, Math.PI - 0.5, Math.PI + 0.5, 1, -1, Math.PI - 1, Math.PI + 1, Math.PI / 2, -Math.PI / 2]) {
      const x = p[0] + Math.cos(side + v) * onsket, z = p[2] + Math.sin(side + v) * onsket;
      if (kolliderer(w, flyt, x, z, bro)) continue;
      if (!straks) w.rt(flyt.id).anim = { fra: w.worldPose(flyt.id), t: 0, T: FLYTT };
      flyt.pos = [x, 0, z]; return;
    }
  }
  throw new Avbrudd('Det er ikke plass til å sette de to glassene inntil hverandre, og saltbroen når ikke ned i begge der de står. Flytt det som er i veien.');
}

/** Broen løftes opp av glassene og legges ved siden av. */
export function taOpp(w: World, bro: LabObject): void {
  const p = w.worldPose(bro.id), { fra, til } = bro.state;
  bro.state.fra = bro.state.til = null; bro.pos = p.pos;
  const [x, z] = ledigPlass(w, bro, [p.pos[0], p.pos[2]]);
  bro.pos = [x, 0, z]; w.rt(bro.id).anim = { fra: p, t: 0, T: FLYTT };
  w.tubes = w.tubes.filter((s) => s.med !== 'saltbro' || s.fra !== fra || s.til !== til); w.kretsNa = true;
}

/** Flyttes glassene fra hverandre, eller tas ett av dem bort, kommer beina opp av væska og kretsen brytes. */
export function brovakt(w: World): void {
  for (const o of w.objects.values()) {
    if (o.type !== 'saltbro' || !o.state.fra) continue;
    const a = w.objekt(o.state.fra), b = w.objekt(o.state.til), ute = !a || !b;
    if (!ute && ([a, b].some((x) => w.rt(x.id).anim || w.rt(x.id).holdt || (x.parent && w.rt(x.parent.id).anim)) || rekker(w, a, b))) continue;
    taOpp(w, o); if (!ute) w.melding('advarsel', 'Saltbroen når ikke lenger ned i begge glassene, så den er tatt opp. Sett glassene inntil hverandre før du setter den i igjen.', o.id);
  }
}
