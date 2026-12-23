/**
 * Bøyelige ledninger, slanger og sensorkabler mellom to ankere.
 *
 *   const k = makeCable(multimeter.anker('pluss')!, elektrode.anker('klemme')!, 0.25, 'ledning');
 *   scene.add(k.object);   k.update();   // hver gang ankerne kan ha flyttet seg
 *
 * Formen kommer fra en liten tausimulering (tyngde, lengde, bøyestivhet, benken som gulv) som bare kjører når endene har flyttet
 * seg. Ledningen får sikkerhetsplugg der ankeret sitter på et instrument, stablebar plugg i polskruene på strømlæresoklene (flere i
 * samme skrue stables) og ellers krokodilleklemme. Slangen træs på stussen.
 */
import { BufferAttribute, BufferGeometry, Color, Group, Matrix4, Mesh, MeshStandardMaterial, Object3D, Quaternion, Vector3, type Material } from 'three';
import { ANCHORS, ANCHOR_DIRS, MODELL_INFO } from '../lab/anchors.ts';
import type { UtstyrInstans, UtstyrKatalog } from './equipment.ts';
import { utstyrsglass } from './equipment-glass.ts';

export type KabelType = 'ledning' | 'slange' | 'saltbro' | 'sensor';
export type Ende = Vector3 | Object3D;
export interface Kabelvalg {
  farge?: number | string; /** Høyden på det ledningen ligger på, m. Kan være en funksjon av plassen, se kabelgulv(). */ benk?: number | Gulv; /** Retning ut fra enden når den er gitt som punkt. */ retnA?: Vector3; retnB?: Vector3;
  endeA?: Endetype; endeB?: Endetype;
  /** Ting ledningen må gå utenom. Skyver punktet p ut av tingen, med plass r til ledningen. */ hinder?: readonly Hinder[];
}
export type Hinder = (p: Vector3, r: number) => void;
/** Et stående glass: ledningen går rundt, eller over kanten når det er kortest. radius(y) og topp i m, regnet fra (x, y0, z). */
export const rundHinder = (x: number, y0: number, z: number, topp: number, radius: (y: number) => number): Hinder => (p, r) => {
  const y = p.y - y0; if (y > topp + r || y < -r) return; const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz), R = radius(Math.max(0, Math.min(topp, y))) + r; if (d >= R) return;
  if (topp + r - y < R - d) { p.y = y0 + topp + r; return; } const k = d > 1e-5 ? R / d : 0; if (k) { p.x = x + dx * k; p.z = z + dz * k; } else p.x = x + R;
};
/** En kasse som står på benken, etter modellens ytre mål. Er forsiden med displayet skrå, følger oversiden den. */
export function kassehinder(modell: string, w: Matrix4): Hinder | null {
  const I = MODELL_INFO[modell]; if (!I) return null; const M = w.clone(), m = M.clone().invert(), v = new Vector3(), D = ANCHORS[modell]?.display, R = ANCHOR_DIRS[modell]?.display, skraa = D && R && R[1] > 0.8 && R[1] < 0.995 ? R[2] / R[1] : 0;
  return (p, r) => {
    v.copy(p).applyMatrix4(m); const a = v.x - I.min[0] + r, b = I.max[0] - v.x + r, c = v.z - I.min[2] + r, d = I.max[2] - v.z + r, t = Math.min(I.max[1], skraa ? D[1] - skraa * (v.z - D[2]) + 0.003 : 9) - v.y + r; if (a <= 0 || b <= 0 || c <= 0 || d <= 0 || t <= 0 || v.y < I.min[1] - r) return;
    const k = Math.min(a, b, c, d, t); if (k === t) v.y += t; else if (k === a) v.x -= a; else if (k === b) v.x += b; else if (k === c) v.z -= c; else v.z += d; p.copy(v.applyMatrix4(M));
  };
}
/** En annen ledning: denne legger seg oppå den i stedet for gjennom den. */
export const kabelhinder = (annen: { readonly punkter: readonly { x: number; y: number; z: number }[]; readonly r: number }): Hinder => (p, r) => {
  const P = annen.punkter, s = r + annen.r;
  for (let i = 0; i < P.length - 1; i++) {
    const a = P[i], b = P[i + 1], dx = b.x - a.x, dz = b.z - a.z, l = dx * dx + dz * dz; if (Math.abs(p.x - a.x) > 0.03 || Math.abs(p.z - a.z) > 0.03) continue;
    const t = l > 1e-12 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / l)) : 0, d = Math.hypot(p.x - a.x - dx * t, p.z - a.z - dz * t), y = a.y + (b.y - a.y) * t; if (d >= s * 2.5) continue;
    const h = y + (d < s ? Math.sqrt(s * s - d * d) : 0) + (d < s ? 0 : -(d - s) * 0.7); if (p.y < h && p.y > y - s * 1.2) p.y = h;
  }
};
export type Gulv = (x: number, z: number) => number;
export type Endetype = 'banan' | 'stabelplugg' | 'krokodille' | 'ingen';
export interface Kabel {
  readonly object: Group; update(a?: Ende, b?: Ende): void; settFarge(f: number | string): void; dispose(): void;
  /** Underlaget eller tingene rundt er endret: ledningen legger seg til rette på nytt derfra den ligger. */ omgivelse(benk: Gulv, hinder: readonly Hinder[]): void;
  /** Punktene ledningen går gjennom, så andre kan legge seg over den. */ readonly punkter: readonly Vector3[]; readonly r: number;
  /** Sann når den ligger stille. */ readonly rolig: boolean;
}

const DATA: Record<KabelType, { r: number; ru: number; farge: number; stiv: number }> = {
  ledning: { r: 0.0017, ru: 0.42, farge: 0xb3161a, stiv: 0.35 }, sensor: { r: 0.0021, ru: 0.5, farge: 0x17181a, stiv: 0.45 },
  slange: { r: 0.0048, ru: 0.6, farge: 0xc27a4a, stiv: 0.8 }, saltbro: { r: 0.005, ru: 0.05, farge: 0xffffff, stiv: 1 },
};
const N = 30, M = 12, UT = 5;  // simulerte ledd, sider, kurvepunkter per ledd
let katalog: UtstyrKatalog | null = null;
export const settKabelkatalog = (k: UtstyrKatalog): void => { katalog = k; };

const Y = new Vector3(0, 1, 0), q0 = new Quaternion(), bm = new Matrix4();
interface Feste { p: Vector3; d: Vector3 }
function feste(e: Ende, retn: Vector3 | undefined, ut: Feste): void {
  if (e instanceof Vector3) { ut.p.copy(e); ut.d.copy(retn ?? Y).normalize(); return; }
  e.updateWorldMatrix(true, false); ut.p.setFromMatrixPosition(e.matrixWorld); ut.d.copy(retn ?? Y); if (!retn) ut.d.transformDirection(e.matrixWorld);
}
/** Instrumentene har bøssinger, soklene har polskruer med 4 mm hull i toppen, og alt annet får klemme. */
const POL = /\.(pluss|minus|a|b|loper|felles)$/;
function standardende(e: Ende): Endetype {
  if (!(e instanceof Object3D)) return 'krokodille'; const n = String(e.userData.name ?? e.name), [m] = n.split('.');
  return /^(multimeter|stromforsyning)$/.test(m) ? 'banan' : MODELL_INFO[m]?.fil && POL.test(n) && !/^(frukt|elektrodeholder)$/.test(m) ? 'stabelplugg' : 'krokodille';
}
/** Ledningen ligger oppå sokkelen den er koblet til, ikke gjennom den. */
const SOKKEL = 0.0155, STATIVFOT = 0.0155, inv = new Matrix4();
type Innenfor = (x: number, z: number) => boolean;
function fotavtrykk(modell: string, w: Matrix4): Innenfor {
  const I = MODELL_INFO[modell], m = inv.copy(w).invert().elements, [a, c, d, f, g, h] = [m[0], m[8], m[12], m[2], m[10], m[14]], k = 0.002;
  return (X, Z) => { const x = a * X + c * Z + d, z = f * X + g * Z + h; return x > I.min[0] - k && x < I.max[0] + k && z > I.min[2] - k && z < I.max[2] + k; };
}
const harSokkel = (modell: string): boolean => { const I = MODELL_INFO[modell]; return !!I?.fil && !I.ligger && !/^(frukt|elektrodeholder|propell|binders|kompass)$/.test(modell); };
function sokkel(e: Ende): Innenfor | null {
  if (!(e instanceof Object3D) || !e.parent) return null; const m = String(e.userData.name ?? e.name).split('.')[0]; return harSokkel(m) ? fotavtrykk(m, e.parent.matrixWorld) : null;
}
/** Gulv for ledninger på en benk med stativ og sokler: bruk som `benk` i makeCable, så ledningen legger seg over fotplata. Lag den på nytt når noe flyttes. */
export function kabelgulv(ting: readonly { modell: string; object: Object3D }[], benk = 0): Gulv {
  const L = ting.filter((t) => t.modell === 'stativ' || harSokkel(t.modell)).map((t) => { t.object.updateWorldMatrix(true, false); return [fotavtrykk(t.modell, t.object.matrixWorld), t.object.matrixWorld.elements[13] + (t.modell === 'stativ' ? STATIVFOT : SOKKEL)] as const; });
  return (x, z) => { let y = benk; for (const [i, h] of L) if (h > y && i(x, z)) y = h; return y; };
}
/** Pluggene som sitter i hver polskrue nå, nederst først. Neste plugg går ned i den forrige. */
const stabler = new WeakMap<Object3D, (object | null)[]>();
const STABEL = 0.0208;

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
function slapp(x: Vector3[], a: Feste, b: Feste, L: number, r: number, stiv: number, gulv: (p: Vector3) => number, runder: number, fra: Vector3[], hinder: readonly Hinder[], boy: number): number {
  const n = x.length, l = L / (n - 1), d = new Vector3(), g = 0.0009, glatting = Math.max(1, Math.min(12, Math.round((boy / l) ** 2))); // samme minste bøyeradius uansett hvor lang ledningen er
  let mest = 0; const x0 = new Vector3();
  for (let k = 0; k < runder; k++) {
    for (let i = 2; i < n - 2; i++) { d.copy(x[i]).sub(fra[i]).multiplyScalar(0.94); fra[i].copy(x[i]); x[i].add(d); x[i].y -= g; }
    for (let q = 0; q < 14; q++) {
      x[0].copy(a.p); x[1].copy(a.p).addScaledVector(a.d, l); x[n - 1].copy(b.p); x[n - 2].copy(b.p).addScaledVector(b.d, l);
      for (let i = 0; i < n - 1; i++) { d.copy(x[i + 1]).sub(x[i]); const len = d.length() || 1e-9, f = (len - l) / len / 2; x[i].addScaledVector(d, f); x[i + 1].addScaledVector(d, -f); }
      for (let w = 0; w < glatting; w++) for (let i = 1; i < n - 1; i++) { d.copy(x[i - 1]).add(x[i + 1]).multiplyScalar(0.5).sub(x[i]); x[i].addScaledVector(d, stiv * 0.3); x[i - 1].addScaledVector(d, -stiv * 0.15); x[i + 1].addScaledVector(d, -stiv * 0.15); }

      if (hinder.length && q % 4 === 3) for (let i = 3; i < n - 3; i++) for (const h of hinder) { x0.copy(x[i]); h(x[i], r + 0.0012); if (x0.y !== x[i].y || x0.x !== x[i].x || x0.z !== x[i].z) fra[i].lerp(x[i], 0.6); }
      for (let i = 0; i < n; i++) { const y = gulv(x[i]) + r; if (x[i].y >= y) continue; x[i].y = y; fra[i].x += (x[i].x - fra[i].x) * 0.5; fra[i].z += (x[i].z - fra[i].z) * 0.5; }
    }
  }
  x[0].copy(a.p); x[n - 1].copy(b.p); for (let i = 2; i < n - 2; i++) mest = Math.max(mest, x[i].distanceToSquared(fra[i])); return Math.sqrt(mest);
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
  const fA: Feste = { p: new Vector3(), d: new Vector3() }, fB: Feste = { p: new Vector3(), d: new Vector3() }, ender: (UtstyrInstans | null)[] = [null, null], isol: Material[] = []; let farge: number | string = v.farge ?? D.farge;
  const lagEnde = (e: Ende, onske: Kabelvalg['endeA']): UtstyrInstans | null => {
    const t = type !== 'ledning' ? 'ingen' : onske ?? standardende(e); if (t === 'ingen' || !katalog?.har(t)) return null;
    const i = katalog.make(t); i.naarKlar(() => i.object.traverse((o) => { if (o instanceof Mesh && (o.material as Material).name === 'isolasjon') { const k = (o.material as MeshStandardMaterial).clone(); k.onBeforeCompile = (o.material as Material).onBeforeCompile; k.customProgramCacheKey = (o.material as Material).customProgramCacheKey; k.color.set(farge); o.material = k; isol.push(k); } }));
    g.add(i.object); return i;
  };
  let eA = a, eB = b; ender[0] = lagEnde(a, v.endeA); ender[1] = lagEnde(b, v.endeB);
  const x = Array.from({ length: N }, () => new Vector3()), fra = Array.from({ length: N }, () => new Vector3()), sist = [new Vector3(NaN), new Vector3(NaN), new Vector3(), new Vector3()];
  /** Plassen i stabelen på en polskrue. Flyttes ledningen, slipper den den gamle plassen. */
  const plass: [Object3D | null, Object3D | null] = [null, null], merke = [{}, {}];
  const nivaa = (nr: 0 | 1, e: Ende | null): number => {
    const ny = e instanceof Object3D ? e : null; if (plass[nr] && plass[nr] !== ny) { const l = stabler.get(plass[nr]!)!; l[l.indexOf(merke[nr])] = null; plass[nr] = null; }
    if (!ny) return 0; let l = stabler.get(ny); if (!l) stabler.set(ny, (l = [])); if (!plass[nr]) { const q = l.indexOf(null); if (q < 0) l.push(merke[nr]); else l[q] = merke[nr]; plass[nr] = ny; } return l.indexOf(merke[nr]);
  };
  /** Plasserer pluggen eller klemmen og flytter ledningsfestet til enden av den. */
  const monter = (nr: 0 | 1, f: Feste, annen: Vector3, e: Ende): void => {
    const i = ender[nr]; if (!i) return;
    if (i.modell === 'stabelplugg') { // ledningen går ut til siden, mot den andre enden
      const n = nivaa(nr, e), ut = annen.clone().sub(f.p); ut.addScaledVector(f.d, -ut.dot(f.d)); if (ut.lengthSq() < 1e-8) ut.set(1, 0, 0).addScaledVector(f.d, -f.d.x); ut.normalize().applyAxisAngle(f.d, n * 0.7);
      i.object.quaternion.setFromRotationMatrix(bm.makeBasis(ut, f.d, new Vector3().crossVectors(ut, f.d))); i.object.position.copy(f.p).addScaledVector(f.d, n * STABEL);
      f.p.set(...ANCHORS.stabelplugg.kabel).applyQuaternion(i.object.quaternion).add(i.object.position); f.d.set(...ANCHOR_DIRS.stabelplugg.kabel).applyQuaternion(i.object.quaternion); return;
    }
    if (i.modell === 'banan') { i.object.position.copy(f.p); i.object.quaternion.copy(q0.setFromUnitVectors(Y, f.d)); f.p.addScaledVector(f.d, 0.04); return; }
    if (e instanceof Object3D && e.userData.anker === 'klemme') { // elektroden: ovenfra, kjevene på hver sin side av plata
      const ut = annen.clone().sub(f.p); ut.addScaledVector(f.d, -ut.dot(f.d)).normalize(); const r = f.d.clone().addScaledVector(ut, 0.3).normalize(), z = new Vector3().setFromMatrixColumn(e.matrixWorld, 2); z.addScaledVector(r, -z.dot(r)).normalize();
      const y = r.clone().negate(); i.object.quaternion.setFromRotationMatrix(bm.makeBasis(z, y, new Vector3().crossVectors(z, y))); i.object.position.copy(f.p).addScaledVector(r, 0.038); f.p.addScaledVector(r, 0.044); f.d.copy(r); return;
    }
    // Klemma griper fra siden: ut fra midten av tingen den sitter på, og ellers mot den andre enden.
    const r = annen.clone().sub(f.p); r.addScaledVector(f.d, -r.dot(f.d)).normalize();
    if (e instanceof Object3D && e.parent) { const u = f.p.clone().sub(new Vector3().setFromMatrixPosition(e.parent.matrixWorld)); u.addScaledVector(f.d, -u.dot(f.d)); if (u.length() > 0.008) r.multiplyScalar(0.45).add(u.normalize()); }
    if (r.lengthSq() < 1e-6) r.set(1, 0, 0).addScaledVector(f.d, -f.d.x); r.normalize().addScaledVector(f.d, 0.35).normalize();
    i.object.quaternion.copy(q0.setFromUnitVectors(Y, r.clone().negate())); i.object.position.copy(f.p).addScaledVector(r, 0.038); f.p.addScaledVector(r, 0.044); f.d.copy(r);
  };
  let benkv: number | Gulv = v.benk ?? 0, hinder: readonly Hinder[] = v.hinder ?? [], rester = 0, bygget = false;
  const k: Kabel = {
    object: g, punkter: x, r: D.r, get rolig() { return rester <= 0; },
    omgivelse(b, h) { benkv = b; hinder = h; rester = Math.max(rester, 24); },
    update(na, nb) {
      if (na) eA = na; if (nb) eB = nb; feste(eA, v.retnA, fA); feste(eB, v.retnB, fB);
      if (rester <= 0 && sist[0].distanceToSquared(fA.p) < 1e-9 && sist[1].distanceToSquared(fB.p) < 1e-9 && sist[2].distanceToSquared(fA.d) < 1e-6 && sist[3].distanceToSquared(fB.d) < 1e-6) return;
      const ny = !bygget, flyttet = ny || sist[0].distanceToSquared(fA.p) >= 1e-9 || sist[1].distanceToSquared(fB.p) >= 1e-9 || sist[2].distanceToSquared(fA.d) >= 1e-6 || sist[3].distanceToSquared(fB.d) >= 1e-6; bygget = true; sist[0].copy(fA.p); sist[1].copy(fB.p); sist[2].copy(fA.d); sist[3].copy(fB.d);
      if (bro) {
        const topp = Math.max(fA.p.y, fB.p.y) + Math.max(0.03, slakk), R = Math.min(0.022, fA.p.distanceTo(fB.p) * 0.3), h = fB.p.clone().sub(fA.p).setY(0).normalize(), c = [fA.p.clone().setY(topp - R).addScaledVector(h, R), fB.p.clone().setY(topp - R).addScaledVector(h, -R)];
        const pts: Vector3[] = [fA.p.clone()]; for (let i = 0; i <= 10; i++) { const w = (i / 20) * Math.PI; pts.push(c[0].clone().addScaledVector(h, -R * Math.cos(w)).add(new Vector3(0, R * Math.sin(w), 0))); } for (let i = 0; i <= 10; i++) { const w = (i / 20) * Math.PI; pts.push(c[1].clone().addScaledVector(h, R * Math.sin(w)).add(new Vector3(0, R * Math.cos(w), 0))); } pts.push(fB.p.clone());
        const s = [0]; for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + pts[i].distanceTo(pts[i - 1])); let j = 1;
        P.forEach((p, i) => { const w = (i / (n - 1)) * s[s.length - 1]; while (j < s.length - 1 && s[j] < w) j++; p.copy(pts[j - 1]).lerp(pts[j], Math.min(1, (w - s[j - 1]) / Math.max(1e-9, s[j] - s[j - 1]))); });
        ror.bygg(P); indre!.bygg(P); return;
      }
      const pA = fA.p.clone(); monter(0, fA, fB.p, eA); monter(1, fB, pA, eB);
      if (type === 'slange') { fA.p.addScaledVector(fA.d, -0.012); fB.p.addScaledVector(fB.d, -0.012); }
      const BOY = type === 'ledning' ? 0.021 : 0.0065 + D.r * 2.2, rett = fA.p.distanceTo(fB.p), L = Math.max(rett * (1 + slakk), rett + 0.06, type === 'ledning' ? 0.24 : 0), B = benkv, benk = typeof B === 'number' ? () => B : B, sokler = [sokkel(eA), sokkel(eB)].filter((q) => !!q), gulv = (p: Vector3) => { for (const q of sokler) if (q!(p.x, p.z)) return Math.max(SOKKEL + benk(1e3, 1e3), benk(p.x, p.z)); return benk(p.x, p.z); };
      if (ny || x[0].distanceTo(fA.p) + x[N - 1].distanceTo(fB.p) > 0.15) { // ny start: bue ut fra festene, litt til siden så den ikke ligger rett
        const side = new Vector3().crossVectors(fB.p.clone().sub(fA.p), Y).normalize().multiplyScalar(Math.min(0.06, L * 0.09));
        x.forEach((p, i) => { const t = i / (N - 1), w = 4 * t * (1 - t); p.copy(fA.p).lerp(fB.p, t).addScaledVector(fA.d, 0.05 * w * (1 - t)).addScaledVector(fB.d, 0.05 * w * t).addScaledVector(side, w * Math.sin(t * 5)); p.y = Math.max(gulv(p) + D.r, p.y); fra[i].copy(p); });
        slapp(x, fA, fB, L, D.r, D.stiv, gulv, 90, fra, hinder, BOY); rester = 0;
      } else { // følger med mens noe flytter seg, og siger på plass de neste bildene
        const e = slapp(x, fA, fB, L, D.r, D.stiv, gulv, flyttet ? 6 : 3, fra, hinder, BOY); rester = flyttet ? 40 : e < 6e-5 ? 0 : rester - 1;
      }
      glatt(x, P); ror.bygg(P);
    },
    settFarge(f) { farge = f; if (!bro) mat.color.set(f); for (const i of isol) (i as MeshStandardMaterial).color.set(f); },
    dispose() { nivaa(0, null); nivaa(1, null); ror.geo.dispose(); indre?.geo.dispose(); mat.dispose(); gele?.dispose(); isol.forEach((i) => i.dispose()); ender.forEach((e) => e?.dispose()); g.removeFromParent(); },
  };
  k.update(); return k;
}

export interface Krok { readonly object: Group; /** Den blanke enden utenfor glasset, der krokodilleklemma sitter. */ readonly klemme: Object3D; update(punkter: readonly (Vector3 | readonly number[])[]): void; dispose(): void }
/**
 * Den isolerte bøylen til en elektrode som står opp ned i et oppsamlingsrør: fra foten, langs bunnen, opp langs veggen og over
 * kanten. punkter = krokbane(w, id) fra lab/circuits.ts, i verdensmeter. Hjørnene rundes, og de siste 12 mm er blank tråd.
 */
export function makeKrok(punkter: readonly (Vector3 | readonly number[])[], farge: number | string = 0x1b1c1e): Krok {
  const g = new Group(), n = 90, blank = 0.012, iso = new Ror(n, 0.0019), traad = new Ror(12, 0.0008), P = Array.from({ length: n }, () => new Vector3()), Q = Array.from({ length: 12 }, () => new Vector3());
  const mi = new MeshStandardMaterial({ color: new Color(farge), roughness: 0.42 }), mt = new MeshStandardMaterial({ color: new Color(0.72, 0.68, 0.62), roughness: 0.28, metalness: 1 }), a = new Mesh(iso.geo, mi), b = new Mesh(traad.geo, mt), klemme = new Object3D();
  mi.name = 'krok:isolasjon'; mt.name = 'krok:traad'; for (const m of [a, b]) { m.castShadow = m.receiveShadow = true; g.add(m); } g.name = 'krok'; klemme.name = 'krok.klemme'; klemme.userData.anker = 'krok'; g.add(klemme); let sist = '';
  const k: Krok = {
    object: g, klemme,
    update(pts) {
      const V = pts.map((p) => (p instanceof Vector3 ? p.clone() : new Vector3(p[0], p[1], p[2]))), sig = V.map((p) => p.toArray().map((x) => x.toFixed(4)).join()).join(';'); if (V.length < 2 || sig === sist) return; sist = sig;
      const linje: Vector3[] = [V[0]]; for (let i = 1; i < V.length - 1; i++) { // kvadratisk runding i hvert hjørne
        const u = V[i - 1].clone().sub(V[i]), w = V[i + 1].clone().sub(V[i]), r = Math.min(0.008, u.length() * 0.48, w.length() * 0.48); u.setLength(r).add(V[i]); w.setLength(r).add(V[i]);
        for (let j = 0; j <= 8; j++) { const t = j / 8; linje.push(u.clone().multiplyScalar((1 - t) ** 2).addScaledVector(V[i], 2 * t * (1 - t)).addScaledVector(w, t * t)); }
      } linje.push(V[V.length - 1]);
      const s = [0]; for (let i = 1; i < linje.length; i++) s.push(s[i - 1] + linje[i].distanceTo(linje[i - 1])); const L = s[s.length - 1];
      const ved = (x: number, ut: Vector3) => { let j = 1; while (j < s.length - 1 && s[j] < x) j++; ut.copy(linje[j - 1]).lerp(linje[j], Math.min(1, (x - s[j - 1]) / Math.max(1e-9, s[j] - s[j - 1]))); };
      P.forEach((p, i) => ved((i / (n - 1)) * (L - blank), p)); Q.forEach((p, i) => ved(L - blank - 0.002 + (i / 11) * (blank + 0.002), p)); iso.bygg(P); traad.bygg(Q); ved(L - 0.006, klemme.position);
    },
    dispose() { iso.geo.dispose(); traad.geo.dispose(); mi.dispose(); mt.dispose(); g.removeFromParent(); },
  };
  k.update(punkter); return k;
}
