/**
 * Metall som felles ut på et uedlere metall, vokser utover som krystaller: glitrende nåler med sidegreiner av sølv, brun mose av kobber,
 * grå blader av bly og blanke spyd av tinn. Lengden følger tykkelsen modellen har regnet ut.
 */
import { BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, IcosahedronGeometry, InstancedMesh, Matrix4, MeshStandardMaterial, OctahedronGeometry, Quaternion, Vector3 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { slump } from './felles.ts';

type Vokseform = 'fjaer' | 'mose' | 'blad' | 'spyd';
interface Slag { form: Vokseform; /** Lengste krystall, mm, og tykkelsen (µm) der de er to tredeler så lange. */ mm: number; um: number; /** Krystaller per cm². */ tett: number; farge: [number, number, number]; ru: number; metall: number }
const SLAG: Record<string, Slag> = {
  Ag: { form: 'fjaer', mm: 9, um: 5, tett: 34, farge: [0.86, 0.86, 0.84], ru: 0.16, metall: 1 },
  Cu: { form: 'mose', mm: 1.6, um: 3.5, tett: 120, farge: [0.34, 0.115, 0.055], ru: 0.72, metall: 0.45 },
  Pb: { form: 'blad', mm: 6, um: 9, tett: 40, farge: [0.33, 0.34, 0.37], ru: 0.34, metall: 1 },
  Sn: { form: 'spyd', mm: 8, um: 9, tett: 34, farge: [0.70, 0.70, 0.69], ru: 0.22, metall: 1 },
};
const MOSE: Slag = { form: 'mose', mm: 1, um: 8, tett: 110, farge: [0.13, 0.13, 0.14], ru: 0.75, metall: 0.4 };
/** Metaller som lager krystaller å se på. Resten blir et jevnt lag. */
export const vokser = (sub: string): boolean => sub in SLAG || sub === 'Zn' || sub === 'Ni' || sub === 'Fe' || sub === 'Cd';

const former = new Map<Vokseform, BufferGeometry>();
/** Én krystall med roten i origo og lengden 1 langs +y. */
function form(f: Vokseform): BufferGeometry {
  let g = former.get(f); if (g) return g; const D: BufferGeometry[] = [], r = slump(17);
  const naal = (y: number, L: number, b: number, d: number, vinkel: number, rundt: number) => { const n = new OctahedronGeometry(0.5, 0); n.scale(b, L, d); n.translate(0, L * 0.5, 0); n.rotateZ(vinkel); n.rotateY(rundt); n.translate(0, y, 0); D.push(n); };
  if (f === 'fjaer') {
    naal(0, 1, 0.1, 0.05, 0, 0);
    for (let i = 0; i < 11; i++) { const h = 0.12 + 0.07 * i, L = (0.42 - 0.34 * h) * (0.7 + 0.6 * r()), s = i % 2 ? 1 : -1; naal(h, L, 0.075, 0.03, s * 0.95, 0); if (i % 3 === 1) naal(h, L * 0.7, 0.065, 0.03, s * 0.9, Math.PI / 2); }
  } else if (f === 'spyd') { naal(0, 1, 0.085, 0.05, 0, 0); naal(0.05, 0.62, 0.065, 0.045, 0.42, 1); naal(0.02, 0.5, 0.065, 0.045, -0.55, 2.2); }
  else if (f === 'blad') { naal(0, 1, 0.24, 0.022, 0, 0); naal(0.15, 0.6, 0.2, 0.02, 0.75, 0.2); naal(0.2, 0.55, 0.2, 0.02, -0.7, -0.25); naal(0.05, 0.5, 0.16, 0.02, 0.5, 1.6); }
  else for (let i = 0; i < 7; i++) { const k = new IcosahedronGeometry(0.16 + 0.12 * r(), 0); k.scale(1, 1.2, 1); k.translate((r() - 0.5) * 0.7, 0.12 + r() * 0.72, (r() - 0.5) * 0.7); D.push(k); }
  g = mergeGeometries(D.map((x) => (x.index ? x.toNonIndexed() : x)))!; g.computeVertexNormals(); former.set(f, g); return g;
}

const _a = new Vector3(), _b = new Vector3(), _c = new Vector3(), _n = new Vector3(), _o = new Vector3(0, 1, 0), _q = new Quaternion(), _q2 = new Quaternion(), _s = new Vector3(), _M = new Matrix4(), _L = new Matrix4();
interface Rot { p: Vector3; q: Quaternion; /** Lengden i forhold til de lengste. */ l: number; /** Hvor tidlig den kommer, 0–1. */ t: number; nr: number }

export class Metallvekst {
  readonly mesh: InstancedMesh; private readonly S: Slag; private readonly R: Rot[] = []; private readonly enhet: number; private nokkel = '';
  /** `g`: stykket det vokser på. `enhet`: lengden av 1 i den, i meter. `M`: plasseringen av hvert stykke (utelatt = ett stykke i origo). */
  constructor(g: BufferGeometry | readonly BufferGeometry[], readonly sub: string, enhet: number, private readonly M: readonly Matrix4[] = [new Matrix4()], maks = 900) {
    this.S = SLAG[sub] ?? MOSE; this.enhet = enhet; const r = slump(sub.charCodeAt(0) * 31 + 5), G = Array.isArray(g) ? (g as BufferGeometry[]) : [g as BufferGeometry];
    // Trekantene vektes litt mindre enn arealet, så de smale kantene får flere. Der er det mest plass til ioner, og der vokser det først.
    const T: { P: BufferAttribute; N: BufferAttribute; i: [number, number, number]; v: number }[] = []; let A = 0, W = 0;
    for (const x of G) {
      const P = x.getAttribute('position') as BufferAttribute, N = x.getAttribute('normal') as BufferAttribute, I = x.index, n = I ? I.count : P.count;
      for (let k = 0; k < n; k += 3) {
        const i: [number, number, number] = I ? [I.getX(k), I.getX(k + 1), I.getX(k + 2)] : [k, k + 1, k + 2], a = _a.fromBufferAttribute(P, i[0]), ar = _b.fromBufferAttribute(P, i[1]).sub(a).cross(_c.fromBufferAttribute(P, i[2]).sub(a)).length() * 0.5; if (!(ar > 0)) continue;
        A += ar; W += ar ** 0.62; T.push({ P, N, i, v: W });
      }
    }
    const cm2 = A * enhet * enhet * 1e4 * this.M.length, n = Math.max(24, Math.min(maks, Math.round(cm2 * this.S.tett)));
    for (let k = 0; k < n && T.length; k++) {
      const v = r() * W; let lo = 0, hi = T.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (T[m].v < v) lo = m + 1; else hi = m; }
      const t = T[lo]; let u = r(), w = r(); if (u + w > 1) { u = 1 - u; w = 1 - w; }
      const p = new Vector3().fromBufferAttribute(t.P, t.i[0]).multiplyScalar(1 - u - w).addScaledVector(_b.fromBufferAttribute(t.P, t.i[1]), u).addScaledVector(_c.fromBufferAttribute(t.P, t.i[2]), w);
      _n.fromBufferAttribute(t.N, t.i[0]).normalize(); const spred = this.S.form === 'mose' ? 0.5 : 0.95; _n.x += (r() - 0.5) * 2 * spred; _n.y += (r() - 0.5) * 2 * spred; _n.z += (r() - 0.5) * 2 * spred; _n.normalize();
      const q = new Quaternion().setFromUnitVectors(_o, _n).multiply(_q.setFromAxisAngle(_o, r() * 6.283)); this.R.push({ p, q, l: 0.22 + 0.78 * r() ** 1.7, t: r() * 0.55, nr: k % this.M.length });
    }
    const m = new MeshStandardMaterial({ color: new Color().setRGB(...this.S.farge), roughness: this.S.ru, metalness: this.S.metall, flatShading: true });
    this.mesh = new InstancedMesh(form(this.S.form), m, this.R.length); this.mesh.instanceMatrix.setUsage(DynamicDrawUsage); this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.visible = false; this.mesh.raycast = () => {}; this.mesh.name = 'metallvekst';
    const c = new Color(); for (let k = 0; k < this.R.length; k++) { const v = this.S.metall > 0.9 ? 0.5 + 0.9 * r() ** 1.5 : 0.7 + 0.5 * r(); /* noen flater er blanke, andre i skygge */ this.mesh.setColorAt(k, c.setRGB(v, v, v)); }
  }
  /** Lengden på de lengste krystallene, m. */
  lengde(um: number): number { return (this.S.mm / 1000) * (1 - Math.exp(-um / this.S.um)); }
  /** `um`: tykkelsen metallet ville hatt som et jevnt lag. `vaat`: er dette punktet (i rommet til `M`) i løsningen? `mykt` 0–1: 1 = tett og blankt uten krystaller. */
  sett(um: number, vaat: ((p: Vector3) => boolean) | null = null, merke = '', mykt = 0): void {
    const L = this.lengde(um) * (1 - mykt), n = `${L < 1e-4 ? 0 : Math.round(Math.log(L) * 22)}|${merke}`; if (n === this.nokkel) return; this.nokkel = n; this.mesh.visible = L > 5e-5; if (!this.mesh.visible) return;
    const frem = L / (this.S.mm / 1000);
    this.R.forEach((r, k) => {
      const l = L * r.l * Math.max(0, Math.min(1, (frem * 1.8 - r.t) * 3)) / this.enhet, M = this.M[r.nr]; let s = l;
      if (s > 0 && vaat && !vaat(_a.copy(r.p).applyMatrix4(M))) s = 0;
      // Stykket kan være skalert (M har cm → m), men ikke skjevt, så lengden følger med.
      this.mesh.setMatrixAt(k, _M.multiplyMatrices(M, _L.compose(r.p, _q2.copy(r.q), _s.setScalar(Math.max(s, 1e-7)))));
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  dispose(): void { this.mesh.removeFromParent(); (this.mesh.material as MeshStandardMaterial).dispose(); this.mesh.dispose(); }
}
