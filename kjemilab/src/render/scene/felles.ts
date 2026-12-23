/** Det delene av scenen deler: tilgang til verden og modellene, bevegelse med tyngde, og et fast sett punktlys. */
import { Color, Group, PointLight, Quaternion, Vector3, type Object3D, type PerspectiveCamera, type Scene } from 'three';
import type { Pose } from '../../lab/types.ts';
import type { World } from '../../lab/world.ts';
import type { UtstyrKatalog } from '../equipment.ts';
import type { Lyd } from '../lyd.ts';
import type { Film } from './film.ts';
import type { Ting } from './ting.ts';

export interface Ctx {
  readonly world: World;
  /** Det som står på benken, ikke hele scenen. */
  readonly scene: Scene;
  readonly kat: UtstyrKatalog;
  readonly kamera: PerspectiveCamera;
  readonly ting: Map<string, Ting>;
  readonly lys: Lyspool;
  readonly lyd: Lyd;
  /** Den sakte filmen som spilles, og som `world` da er kulissen fra. */
  readonly film: Film | null;
  /** Sann på de laveste nivåene: færre partikler og ingen varmeflimmer. */
  enkel: boolean;
  /** −1 venstre … 1 høyre i bildet, til lyd. */
  pan(p: Vector3): number;
}

export const klem = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const mykt = (a: number, b: number, x: number) => { const t = klem((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const NED = new Vector3(0, -1, 0);

/**
 * Følger et mål slik en hånd gjør: kritisk dempet, uten rykk. Dreiningen har egen treghet, så et glass løftes før det vippes
 * når `wq` er lavere enn `wp`.
 */
export class Fjaer {
  readonly p = new Vector3(); readonly q = new Quaternion();
  private v = new Vector3(); private q1 = new Quaternion(); private d = new Vector3(); private a = new Vector3();
  settes(p: Vector3, q: Quaternion) { this.p.copy(p); this.q.copy(q); this.q1.copy(q); this.v.set(0, 0, 0); }
  mot(p: Vector3, q: Quaternion, dt: number, wp = 16, wq = 16) {
    if (dt <= 0) return;
    const e = Math.exp(-wp * dt); this.d.copy(this.p).sub(p); this.a.copy(this.v).addScaledVector(this.d, wp);
    this.p.copy(p).addScaledVector(this.d.addScaledVector(this.a, dt), e); this.v.addScaledVector(this.a, -wp * dt).multiplyScalar(e);
    const f = 1 - Math.exp(-wq * 1.6 * dt); this.q1.slerp(q, f); this.q.slerp(this.q1, f);
  }
  /** Avstanden til målet, m. Vinkelen teller 5 cm per radian. */
  avvik(p: Vector3, q: Quaternion) { return this.p.distanceTo(p) + this.q.angleTo(q) * 0.05 + this.v.length() * 0.02; }
  get fart() { return this.v.length(); }
}

export const tilV = (p: readonly number[], ut = new Vector3()) => ut.set(p[0], p[1], p[2]);
export const tilQ = (p: Pose, ut = new Quaternion()) => ut.set(p.quat[0], p.quat[1], p.quat[2], p.quat[3]);

/**
 * Et fast antall punktlys. Nye lys i scenen ville tvunget fram ny kompilering av alle materialer, så flammer og pærer melder inn
 * lyset sitt hvert bilde, og de sterkeste får plass.
 */
export class Lyspool {
  readonly gruppe = new Group();
  readonly lys: PointLight[] = []; private inn: { p: Vector3; f: Color; i: number }[] = []; private n = 0; private skala = 1;
  constructor(antall = 3) { for (let i = 0; i < antall; i++) { const l = new PointLight(0xffffff, 0, 3, 2); this.lys.push(l); this.gruppe.add(l); } }
  meld(p: Vector3, f: Color, intensitet: number) {
    if (intensitet <= 1e-6) return;
    const x = this.inn[this.n] ?? (this.inn[this.n] = { p: new Vector3(), f: new Color(), i: 0 }); this.n++; x.p.copy(p); x.f.copy(f); x.i = intensitet;
  }
  private w = new Vector3();
  /** Lyset til en effekt. Den må være tatt ut av scenen med `losne`. */
  fra(o: Object3D, l: PointLight) { if (l.intensity > 1e-6 && o.visible) this.meld(o.localToWorld(this.w.copy(l.position)), l.color, l.intensity); }
  static losne<T extends { lys: PointLight }>(e: T): T { e.lys.removeFromParent(); return e; }
  fordel(dt: number) {
    const L = this.inn.slice(0, this.n).sort((a, b) => b.i - a.i), f = dt > 0 ? 1 - Math.exp(-dt / 0.03) : 1; this.n = 0;
    this.lys.forEach((l, i) => { const x = L[i]; if (!x) { l.intensity *= 1 - f; return; } if (l.intensity < 1e-5) l.position.copy(x.p); l.position.lerp(x.p, l.position.distanceTo(x.p) > 0.3 ? 1 : f); l.color.copy(x.f); l.intensity += (x.i * this.skala - l.intensity) * f; });
  }
}
