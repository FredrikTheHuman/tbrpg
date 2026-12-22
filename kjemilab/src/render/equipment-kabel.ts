/**
 * Bøyelige ledninger, slanger og sensorkabler mellom to ankere.
 *
 *   const k = makeCable(multimeter.anker('pluss')!, elektrode.anker('klemme')!, 0.25, 'ledning');
 *   scene.add(k.object);   k.update();   // hver gang ankerne kan ha flyttet seg
 *
 * Formen kommer fra en liten tausimulering (tyngde, lengde, bøyestivhet, benken som gulv) som bare kjører når endene har flyttet
 * seg. Ledningen får bananplugg der ankeret sitter på et instrument, ellers krokodilleklemme. Slangen træs på stussen.
 */
import { BufferAttribute, BufferGeometry, Color, Group, Mesh, MeshStandardMaterial, Object3D, Quaternion, Vector3, type Material } from 'three';
import type { UtstyrInstans, UtstyrKatalog } from './equipment.ts';
import { utstyrsglass } from './equipment-glass.ts';

export type KabelType = 'ledning' | 'slange' | 'saltbro' | 'sensor';
export type Ende = Vector3 | Object3D;
export interface Kabelvalg {
  farge?: number | string; /** Benkehøyde, m. */ benk?: number; /** Retning ut fra enden når den er gitt som punkt. */ retnA?: Vector3; retnB?: Vector3;
  endeA?: 'banan' | 'krokodille' | 'ingen'; endeB?: 'banan' | 'krokodille' | 'ingen';
}
export interface Kabel { readonly object: Group; update(a?: Ende, b?: Ende): void; settFarge(f: number | string): void; dispose(): void }

const DATA: Record<KabelType, { r: number; ru: number; farge: number; stiv: number }> = {
  ledning: { r: 0.0017, ru: 0.42, farge: 0xb3161a, stiv: 0.35 }, sensor: { r: 0.0021, ru: 0.5, farge: 0x17181a, stiv: 0.45 },
  slange: { r: 0.0048, ru: 0.6, farge: 0xc27a4a, stiv: 0.8 }, saltbro: { r: 0.005, ru: 0.05, farge: 0xffffff, stiv: 1 },
};
const N = 30, M = 12, UT = 5;  // simulerte ledd, sider, kurvepunkter per ledd
let katalog: UtstyrKatalog | null = null;
export const settKabelkatalog = (k: UtstyrKatalog): void => { katalog = k; };

const Y = new Vector3(0, 1, 0), q0 = new Quaternion();
interface Feste { p: Vector3; d: Vector3 }
function feste(e: Ende, retn: Vector3 | undefined, ut: Feste): void {
  if (e instanceof Vector3) { ut.p.copy(e); ut.d.copy(retn ?? Y).normalize(); return; }
  e.updateWorldMatrix(true, false); ut.p.setFromMatrixPosition(e.matrixWorld); ut.d.copy(retn ?? Y); if (!retn) ut.d.transformDirection(e.matrixWorld);
}
/** Instrumentene har bøssinger; alt annet får klemme. */
const standardende = (e: Ende): 'banan' | 'krokodille' => (e instanceof Object3D && /^(multimeter|stromforsyning)\./.test(String(e.userData.name ?? e.name)) ? 'banan' : 'krokodille');

/** Parametrisk rør som bygges om på stedet. */
class Ror {
  readonly geo = new BufferGeometry(); private pos: Float32Array; private nor: Float32Array;
  constructor(readonly n: number, readonly r: number) {
    this.pos = new Float32Array(n * M * 3); this.nor = new Float32Array(n * M * 3); const idx: number[] = [];
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < M; j++) { const a = i * M + j, b = i * M + ((j + 1) % M), c = a + M, d = b + M; idx.push(a, b, c, b, d, c); }
    this.geo.setAttribute('position', new BufferAttribute(this.pos, 3)); this.geo.setAttribute('normal', new BufferAttribute(this.nor, 3)); this.geo.setIndex(idx);
  }
  bygg(P: Vector3[]): void {
    const t = new Vector3(), u = new Vector3(), w = new Vector3(), n = this.n; u.set(0, 0, 1);
    for (let i = 0; i < n; i++) {
      t.copy(P[Math.min(n - 1, i + 1)]).sub(P[Math.max(0, i - 1)]).normalize(); u.addScaledVector(t, -u.dot(t)); if (u.lengthSq() < 1e-8) u.set(1, 0, 0).addScaledVector(t, -t.x); u.normalize(); w.crossVectors(t, u);
      for (let j = 0; j < M; j++) { const a = (j / M) * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a), k = (i * M + j) * 3; for (const [o, x] of [[0, u.x * c + w.x * s], [1, u.y * c + w.y * s], [2, u.z * c + w.z * s]] as const) { this.nor[k + o] = x; this.pos[k + o] = P[i].getComponent(o) + x * this.r; } }
    }
    for (const a of ['position', 'normal']) this.geo.getAttribute(a).needsUpdate = true; this.geo.computeBoundingSphere(); this.geo.computeBoundingBox();
  }
}

/** Trekker tauet på plass. x er punktene, endene (to og to) er låst langs stussenes retning. */
function slapp(x: Vector3[], a: Feste, b: Feste, L: number, r: number, stiv: number, gulv: number, runder: number, fra: Vector3[]): void {
  const n = x.length, l = L / (n - 1), d = new Vector3(), g = 0.0009;
  for (let k = 0; k < runder; k++) {
    for (let i = 2; i < n - 2; i++) { d.copy(x[i]).sub(fra[i]).multiplyScalar(0.94); fra[i].copy(x[i]); x[i].add(d); x[i].y -= g; }
    for (let q = 0; q < 14; q++) {
      x[0].copy(a.p); x[1].copy(a.p).addScaledVector(a.d, l); x[n - 1].copy(b.p); x[n - 2].copy(b.p).addScaledVector(b.d, l);
      for (let i = 0; i < n - 1; i++) { d.copy(x[i + 1]).sub(x[i]); const len = d.length() || 1e-9, f = (len - l) / len / 2; x[i].addScaledVector(d, f); x[i + 1].addScaledVector(d, -f); }
      for (let i = 1; i < n - 1; i++) { d.copy(x[i - 1]).add(x[i + 1]).multiplyScalar(0.5).sub(x[i]); x[i].addScaledVector(d, stiv * 0.3); x[i - 1].addScaledVector(d, -stiv * 0.15); x[i + 1].addScaledVector(d, -stiv * 0.15); }
      if (stiv > 0.6) for (let i = 3; i < n - 3; i++) { d.copy(x[i - 3]).add(x[i + 3]).multiplyScalar(0.5).sub(x[i]); x[i].addScaledVector(d, 0.12); x[i - 3].addScaledVector(d, -0.06); x[i + 3].addScaledVector(d, -0.06); }
      for (let i = 0; i < n; i++) if (x[i].y < gulv + r) { x[i].y = gulv + r; fra[i].x += (x[i].x - fra[i].x) * 0.5; fra[i].z += (x[i].z - fra[i].z) * 0.5; }
    }
  }
  x[0].copy(a.p); x[n - 1].copy(b.p);
}
/** Catmull–Rom gjennom leddene. */
function glatt(x: Vector3[], ut: Vector3[]): void {
  const n = x.length; let k = 0; const h = (i: number) => x[Math.min(n - 1, Math.max(0, i))];
  for (let i = 0; i < n - 1; i++) for (let s = 0; s < UT; s++) {
    const t = s / UT, t2 = t * t, t3 = t2 * t, [a, b, c, d] = [h(i - 1), h(i), h(i + 1), h(i + 2)];
    ut[k++].set(0, 0, 0).addScaledVector(a, -0.5 * t3 + t2 - 0.5 * t).addScaledVector(b, 1.5 * t3 - 2.5 * t2 + 1).addScaledVector(c, -1.5 * t3 + 2 * t2 + 0.5 * t).addScaledVector(d, 0.5 * t3 - 0.5 * t2);
  }
  ut[k].copy(x[n - 1]);
}

/** slakk: ekstra lengde i forhold til rett linje (0,2 = 20 %). For saltbro: høyden broen går over kanten, m. */
export function makeCable(a: Ende, b: Ende, slakk = 0.25, type: KabelType = 'ledning', v: Kabelvalg = {}): Kabel {
  const D = DATA[type], g = new Group(), bro = type === 'saltbro', n = (N - 1) * UT + 1, ror = new Ror(n, D.r), P = Array.from({ length: n }, () => new Vector3());
  const mat = bro ? utstyrsglass() : new MeshStandardMaterial({ color: new Color(v.farge ?? D.farge), roughness: D.ru }); mat.name = 'kabel:' + type;
  const m = new Mesh(ror.geo, mat); m.castShadow = !bro; m.receiveShadow = !bro; m.name = 'kabel'; g.add(m); g.name = 'kabel:' + type; g.userData.kabel = type;
  const indre = bro ? new Ror(n, 0.0039) : null; let gele: MeshStandardMaterial | null = null;
  if (indre) { gele = new MeshStandardMaterial({ color: 0xdfe4e2, roughness: 0.3, transparent: true, opacity: 0.6, depthWrite: false }); const q = new Mesh(indre.geo, gele); q.renderOrder = 1; m.renderOrder = 2; g.add(q); }
  const fA: Feste = { p: new Vector3(), d: new Vector3() }, fB: Feste = { p: new Vector3(), d: new Vector3() }, ender: (UtstyrInstans | null)[] = [null, null], isol: Material[] = [];
  const lagEnde = (e: Ende, onske: Kabelvalg['endeA']): UtstyrInstans | null => {
    const t = type !== 'ledning' ? 'ingen' : onske ?? standardende(e); if (t === 'ingen' || !katalog?.har(t)) return null;
    const i = katalog.make(t); i.object.traverse((o) => { if (o instanceof Mesh && (o.material as Material).name === 'isolasjon') { const k = (o.material as MeshStandardMaterial).clone(); k.onBeforeCompile = (o.material as Material).onBeforeCompile; k.customProgramCacheKey = (o.material as Material).customProgramCacheKey; k.color.set(v.farge ?? D.farge); o.material = k; isol.push(k); } });
    g.add(i.object); return i;
  };
  let eA = a, eB = b; ender[0] = lagEnde(a, v.endeA); ender[1] = lagEnde(b, v.endeB);
  const x = Array.from({ length: N }, () => new Vector3()), fra = Array.from({ length: N }, () => new Vector3()), sist = [new Vector3(NaN), new Vector3(NaN), new Vector3(), new Vector3()];
  /** Plasserer pluggen eller klemmen og flytter ledningsfestet til enden av den. */
  const monter = (i: UtstyrInstans | null, f: Feste, annen: Vector3, e: Ende): void => {
    if (!i) return;
    if (i.modell === 'banan') { i.object.position.copy(f.p); i.object.quaternion.copy(q0.setFromUnitVectors(Y, f.d)); f.p.addScaledVector(f.d, 0.04); return; }
    // Klemma griper fra siden: ut fra midten av tingen den sitter på, og ellers mot den andre enden.
    const r = annen.clone().sub(f.p); r.addScaledVector(f.d, -r.dot(f.d)).normalize();
    if (e instanceof Object3D && e.parent) { const u = f.p.clone().sub(new Vector3().setFromMatrixPosition(e.parent.matrixWorld)); u.addScaledVector(f.d, -u.dot(f.d)); if (u.length() > 0.008) r.multiplyScalar(0.45).add(u.normalize()); }
    if (r.lengthSq() < 1e-6) r.set(1, 0, 0).addScaledVector(f.d, -f.d.x); r.normalize().addScaledVector(f.d, 0.35).normalize();
    i.object.quaternion.copy(q0.setFromUnitVectors(Y, r.clone().negate())); i.object.position.copy(f.p).addScaledVector(r, 0.038); f.p.addScaledVector(r, 0.044); f.d.copy(r);
  };
  const k: Kabel = {
    object: g,
    update(na, nb) {
      if (na) eA = na; if (nb) eB = nb; feste(eA, v.retnA, fA); feste(eB, v.retnB, fB);
      if (sist[0].distanceToSquared(fA.p) < 1e-9 && sist[1].distanceToSquared(fB.p) < 1e-9 && sist[2].distanceToSquared(fA.d) < 1e-6 && sist[3].distanceToSquared(fB.d) < 1e-6) return;
      const ny = Number.isNaN(sist[0].x); sist[0].copy(fA.p); sist[1].copy(fB.p); sist[2].copy(fA.d); sist[3].copy(fB.d);
      if (bro) {
        const topp = Math.max(fA.p.y, fB.p.y) + Math.max(0.03, slakk), R = Math.min(0.022, fA.p.distanceTo(fB.p) * 0.3), h = fB.p.clone().sub(fA.p).setY(0).normalize(), c = [fA.p.clone().setY(topp - R).addScaledVector(h, R), fB.p.clone().setY(topp - R).addScaledVector(h, -R)];
        const pts: Vector3[] = [fA.p.clone()]; for (let i = 0; i <= 10; i++) { const w = (i / 20) * Math.PI; pts.push(c[0].clone().addScaledVector(h, -R * Math.cos(w)).add(new Vector3(0, R * Math.sin(w), 0))); } for (let i = 0; i <= 10; i++) { const w = (i / 20) * Math.PI; pts.push(c[1].clone().addScaledVector(h, R * Math.sin(w)).add(new Vector3(0, R * Math.cos(w), 0))); } pts.push(fB.p.clone());
        const s = [0]; for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + pts[i].distanceTo(pts[i - 1])); let j = 1;
        P.forEach((p, i) => { const w = (i / (n - 1)) * s[s.length - 1]; while (j < s.length - 1 && s[j] < w) j++; p.copy(pts[j - 1]).lerp(pts[j], Math.min(1, (w - s[j - 1]) / Math.max(1e-9, s[j] - s[j - 1]))); });
        ror.bygg(P); indre!.bygg(P); return;
      }
      const pA = fA.p.clone(); monter(ender[0], fA, fB.p, eA); monter(ender[1], fB, pA, eB);
      if (type === 'slange') { fA.p.addScaledVector(fA.d, -0.012); fB.p.addScaledVector(fB.d, -0.012); }
      const rett = fA.p.distanceTo(fB.p), L = Math.max(rett * (1 + slakk), rett + 0.06), gulv = v.benk ?? 0;
      if (ny || x[0].distanceTo(fA.p) + x[N - 1].distanceTo(fB.p) > 0.15) { // ny start: bue ut fra festene, litt til siden så den ikke ligger rett
        const side = new Vector3().crossVectors(fB.p.clone().sub(fA.p), Y).normalize().multiplyScalar(Math.min(0.06, L * 0.09));
        x.forEach((p, i) => { const t = i / (N - 1), w = 4 * t * (1 - t); p.copy(fA.p).lerp(fB.p, t).addScaledVector(fA.d, 0.05 * w * (1 - t)).addScaledVector(fB.d, 0.05 * w * t).addScaledVector(side, w * Math.sin(t * 5)); p.y = Math.max(gulv + D.r, p.y); fra[i].copy(p); });
        slapp(x, fA, fB, L, D.r, D.stiv, gulv, 90, fra);
      } else slapp(x, fA, fB, L, D.r, D.stiv, gulv, 8, fra);
      glatt(x, P); ror.bygg(P);
    },
    settFarge(f) { if (!bro) mat.color.set(f); for (const i of isol) (i as MeshStandardMaterial).color.set(f); },
    dispose() { ror.geo.dispose(); indre?.geo.dispose(); mat.dispose(); gele?.dispose(); isol.forEach((i) => i.dispose()); ender.forEach((e) => e?.dispose()); g.removeFromParent(); },
  };
  k.update(); return k;
}
