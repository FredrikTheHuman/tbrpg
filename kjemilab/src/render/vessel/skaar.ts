/**
 * Et glass som går i stykker. Veggen deles langs takkete sprekker i skår med riktig tykkelse og krumning, og hvert skår kastes, tumler,
 * spretter og blir liggende. Alt er regnet ut på forhånd av profilen, styrken og frøet, så `sett(tau)` gir samme bilde hver gang.
 */
import { BufferAttribute, BufferGeometry, Color, DoubleSide, DynamicDrawUsage, Mesh, MeshStandardMaterial, Quaternion, Sphere, Vector3 } from 'three';
import { profileRadius, type GlassProfile } from '../../lab/profiles.ts';
import { Bane, slump, type Plate } from '../effects/index.ts';
import { utstyrsglass } from '../equipment-glass.ts';
import { GLASS_LAG } from '../pipeline.ts';

export interface Skaarvalg { styrke: number; /** Der trykket kom fra, i verden. */ senter: Vector3; plate?: Plate | null; enkel?: boolean; fro?: number; /** Sekunder fra uhellet til glasset ryker. */ forsink?: number }
interface Bit { fra: number; til: number; c: Vector3; bane: Bane; akse: Vector3; om: number; slutt: Quaternion | null; q1: Quaternion; ro: boolean }

const OPP = new Vector3(0, 1, 0), _p = new Vector3(), _q = new Quaternion(), _w = new Vector3();

export class Skaar {
  readonly mesh: Mesh<BufferGeometry, MeshStandardMaterial>;
  private bits: Bit[] = []; private L: Float32Array; private Nn: Float32Array; private ferdig = false; private forsink: number;
  /** Når alle skårene ligger stille, s etter uhellet. */
  readonly slutt: number;
  constructor(p: GlassProfile, pose: { p: Vector3; q: Quaternion }, v: Skaarvalg) {
    const r = slump(v.fro ?? 1), S = v.styrke, L: number[] = [], Nn: number[] = [], sterk = S > 0.45; this.forsink = v.forsink ?? 0;
    // Yttersiden som en kurve fra midt under bunnen og opp til kanten, cm.
    const ytre = p.outer, len = [0]; for (let i = 1; i < ytre.length; i++) len.push(len[i - 1] + Math.hypot(ytre[i][0] - ytre[i - 1][0], ytre[i][1] - ytre[i - 1][1]));
    const tot = len[len.length - 1], Rm = profileRadius(ytre.slice(1), p.height * 0.5), vegg = Math.max(0.08, Rm - profileRadius(p.inner, p.height * 0.5)), bunn = Math.max(0.1, p.inner[0][1] - ytre[0][1]);
    const punkt = (s: number): [number, number] => { const l = Math.min(Math.max(s, 0), 1) * tot; let i = 1; while (i < len.length - 1 && len[i] < l) i++; const k = (l - len[i - 1]) / (len[i] - len[i - 1] || 1), a = ytre[i - 1], b = ytre[i]; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; };
    const P = (a: number, s: number, inn: boolean, ut: Vector3, n: Vector3) => {
      const [x, y] = punkt(s), [x0, y0] = punkt(s - 0.012), [x1, y1] = punkt(s + 0.012), l = Math.hypot(x1 - x0, y1 - y0) || 1, nr = (y1 - y0) / l, ny = -(x1 - x0) / l, d = inn ? vegg + (bunn - vegg) * Math.max(0, -ny) : 0, R = Math.max(0, x - d * nr), c = Math.cos(a), q = Math.sin(a);
      ut.set(R * c, y - d * ny, R * q).multiplyScalar(0.01).applyQuaternion(pose.q).add(pose.p); n.set(nr * c, ny, nr * q).applyQuaternion(pose.q); if (inn) n.negate();
    };
    const fn = new Vector3(), e1 = new Vector3(), e2 = new Vector3();
    const tre = (a: Vector3, b: Vector3, c: Vector3, na: Vector3 | null, nb: Vector3 | null, nc: Vector3 | null, ut: Vector3) => {
      fn.crossVectors(e1.subVectors(b, a), e2.subVectors(c, a)); if (fn.lengthSq() < 1e-16) return; fn.normalize(); const snu = fn.dot(na ?? ut) < 0; if (snu) fn.negate();
      const T: [Vector3, Vector3 | null][] = snu ? [[a, na], [c, nc], [b, nb]] : [[a, na], [b, nb], [c, nc]]; for (const [q, n] of T) { const m = n ?? fn; L.push(q.x, q.y, q.z); Nn.push(m.x, m.y, m.z); }
    };
    const fire = (V: [Vector3, Vector3][][], i: number, j: number, glatt: boolean, ut: Vector3) => { const a = V[i][j], b = V[i + 1][j], c = V[i + 1][j + 1], d = V[i][j + 1]; tre(a[0], b[0], c[0], glatt ? a[1] : null, glatt ? b[1] : null, glatt ? c[1] : null, ut); tre(a[0], c[0], d[0], glatt ? a[1] : null, glatt ? c[1] : null, glatt ? d[1] : null, ut); };

    // Et skår: et felt i (vinkel, s) med takkete kanter, ytterside, innerside og bruddflater rundt.
    const lag = (N: number, M: number, felt: (u: number, w: number) => [number, number], heltRundt: boolean) => {
      const fra = L.length / 3, rute = (inn: boolean) => Array.from({ length: N + 1 }, (_, i) => Array.from({ length: M + 1 }, (_, j) => { const [a, s] = felt(i / N, j / M), q = new Vector3(), n = new Vector3(); P(a, s, inn, q, n); return [q, n] as [Vector3, Vector3]; })), Y = rute(false), I = rute(true);
      for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { fire(Y, i, j, true, OPP); fire(I, i, j, true, OPP); }
      const kant = (A: [Vector3, Vector3][], B: [Vector3, Vector3][], ut: Vector3) => { for (let k = 0; k + 1 < A.length; k++) fire([[A[k], B[k]], [A[k + 1], B[k + 1]]], 0, 0, false, ut); };
      const midt = Y[N >> 1][M >> 1][0], fraMidt = (q: Vector3) => new Vector3().subVectors(q, midt);
      kant(Y.map((c) => c[M]), I.map((c) => c[M]), heltRundt ? new Vector3(0, 1, 0).applyQuaternion(pose.q) : fraMidt(Y[N >> 1][M][0])); if (!heltRundt) { kant(Y.map((c) => c[0]), I.map((c) => c[0]), fraMidt(Y[N >> 1][0][0])); kant(Y[0], I[0], fraMidt(Y[0][M >> 1][0])); kant(Y[N], I[N], fraMidt(Y[N][M >> 1][0])); }
      return [fra, L.length / 3] as const;
    };
    const legg = ([fra, til]: readonly [number, number], fart: Vector3, om: number, staar: boolean, normal?: Vector3) => {
      if (til <= fra) return; const c = new Vector3(); for (let i = fra; i < til; i++) c.add(_p.fromArray(L, i * 3)); c.multiplyScalar(1 / (til - fra)); for (let i = fra; i < til; i++) { L[i * 3] -= c.x; L[i * 3 + 1] -= c.y; L[i * 3 + 2] -= c.z; }
      const bane = new Bane([c.x, c.y, c.z], [fart.x, fart.y, fart.z], 0.25, v.plate ?? null, staar ? 0 : 2, 0.3), akse = new Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(), q1 = new Quaternion().setFromAxisAngle(akse, om * bane.forste);
      let slutt: Quaternion | null = null; if (!staar && normal) { const n = normal.clone().applyQuaternion(q1); slutt = new Quaternion().setFromUnitVectors(n, n.y < 0 ? _w.set(0, -1, 0) : OPP).multiply(q1); }
      this.bits.push({ fra, til, c, bane, akse, om, slutt, q1, ro: false });
    };
    const kast = (c: Vector3, nedre: number) => { // jo sterkere smell, jo mer rett ut fra der trykket kom
      const d = new Vector3().subVectors(c, v.senter), v0 = sterk ? 0.65 + 1.35 * S : 0.18 + 0.7 * S; d.y = d.y * 0.5 + 0.012; d.normalize(); const f = v0 * (0.35 + 0.95 * r()) * (1 - 0.45 * nedre);
      return new Vector3(d.x * f + (r() - 0.5) * 0.25 * v0, Math.max(0, d.y) * f + v0 * (0.08 + 0.4 * r()) * (1 - nedre * 0.6), d.z * f + (r() - 0.5) * 0.25 * v0);
    };
    const zig = (fro: number, x: number) => { const h = (i: number) => { const q = Math.sin(i * 127.1 + fro * 311.7) * 43758.5453; return (q - Math.floor(q)) * 2 - 1; }, i = Math.floor(x); return h(i) + (h(i + 1) - h(i)) * (x - i); };

    const tetthet = (v.enkel ? 1.45 : 1) * (sterk ? 3.0 - 1.1 * S : 4.4), y0 = p.height * (sterk ? 0.13 : 0.24); let sB = 0; for (let i = 0; i <= 200; i++) if (punkt(i / 200)[1] >= y0) { sB = i / 200; break; }
    const rader = Math.max(1, Math.min(v.enkel ? 3 : 5, Math.round(((1 - sB) * tot) / tetthet))), grense = Array.from({ length: rader + 1 }, (_, i) => { const x = i / rader, amp = i === rader ? 0 : (0.34 * (1 - sB)) / rader, f = r() * 90; return (a: number) => sB + (1 - sB) * x + amp * zig(f, (a / 6.2832) * 11 + 40); });
    const oml = 2 * Math.PI, normal = (a: number, s: number) => { const n = new Vector3(); P(a, s, false, _p, n); return n; };
    // Bunnen blir ofte stående hel. Et kraftig smell deler den også.
    const biter = S > 0.7 ? 3 + Math.floor(r() * 2) : 1, vri = r() * oml;
    for (let k = 0; k < biter; k++) {
      const a0 = vri + (k / biter) * oml, a1 = vri + ((k + 1) / biter) * oml, N = Math.ceil(36 / biter), g = lag(N, 7, (u, w) => { const a = a0 + (a1 - a0) * u; return [a % oml, grense[0](a % oml) * w]; }, biter === 1);
      const am = (a0 + a1) / 2, c = new Vector3(), n = new Vector3(); P(am, sB * 0.6, false, c, n); legg(g, biter === 1 ? new Vector3() : kast(c, 0.75), biter === 1 ? 0 : 2 + 5 * r(), biter === 1, normal(am, 0.02));
    }
    for (let i = 0; i < rader; i++) {
      const s0 = (sB + ((i + 0.5) / rader) * (1 - sB)), R = Math.max(0.6, punkt(s0)[0]), n = Math.max(4, Math.min(v.enkel ? 6 : 11, Math.round((oml * R) / tetthet))), fase = r() * oml, B: { a: number; hell: number; f: number }[] = Array.from({ length: n }, (_, k) => ({ a: fase + ((k + (r() - 0.5) * 0.5) / n) * oml, hell: (r() - 0.5) * 0.85 * (oml / n), f: r() * 90 }));
      const linje = (k: number, w: number) => { const b = B[k % n]; return b.a + (k >= n ? oml : 0) + b.hell * (w - 0.5) + 0.07 * (oml / n) * zig(b.f, w * 3.4 + 9); };
      for (let k = 0; k < n; k++) {
        const bredde = (linje(k + 1, 0.5) - linje(k, 0.5)) / 0.24, N = Math.max(2, Math.min(5, Math.ceil(bredde))), g = lag(N, 2, (u, w) => { const a = linje(k, w) + (linje(k + 1, w) - linje(k, w)) * u, b = ((a % oml) + oml) % oml, lo = grense[i](b), hi = grense[i + 1](b); return [a, lo + (hi - lo) * w]; }, false);
        const am = (linje(k, 0.5) + linje(k + 1, 0.5)) / 2, c = new Vector3(), q = new Vector3(); P(am, s0, false, c, q); legg(g, kast(c, i === 0 ? 0.35 : 0), (3 + 13 * r()) * (sterk ? 1 : 0.45) * (r() < 0.5 ? -1 : 1), false, normal(am, s0));
      }
    }
    // Splinter
    const c = new Vector3(), n = new Vector3(), t1 = new Vector3(), t2 = new Vector3(), sp = Math.round((v.enkel ? 34 : 110) * (0.35 + 0.65 * S));
    for (let i = 0; i < sp; i++) {
      const s = sB + (1 - sB) * r(), a = r() * oml, st = 0.0006 + 0.0034 * r() ** 3, d = vegg * 0.01 * Math.min(1, 0.4 + r()); P(a, s, false, c, n); t1.crossVectors(n, Math.abs(n.y) > 0.9 ? _w.set(1, 0, 0) : OPP).normalize(); t2.crossVectors(n, t1);
      const h = [0, 1, 2].map((k) => { const v2 = k * 2.09 + (r() - 0.5) * 1.3, l = st * (0.5 + 1.1 * r()); return new Vector3().copy(c).addScaledVector(t1, Math.cos(v2) * l).addScaledVector(t2, Math.sin(v2) * l * 0.6); }), b = h.map((q) => q.clone().addScaledVector(n, -d)), fra = L.length / 3;
      tre(h[0], h[1], h[2], null, null, null, n); tre(b[0], b[1], b[2], null, null, null, n.clone().negate()); for (let k = 0; k < 3; k++) { const m = (k + 1) % 3, ut = new Vector3().addVectors(h[k], h[m]).multiplyScalar(0.5).sub(c); tre(h[k], h[m], b[m], null, null, null, ut); tre(h[k], b[m], b[k], null, null, null, ut); }
      legg([fra, L.length / 3], kast(c, 0).multiplyScalar(1.15), 10 + 25 * r(), false, n.clone());
    }

    this.L = new Float32Array(L); this.Nn = new Float32Array(Nn); this.slutt = this.forsink + Math.max(...this.bits.map((b) => b.bane.ro)) + 0.25;
    const g = new BufferGeometry(), pa = new BufferAttribute(new Float32Array(L.length), 3).setUsage(DynamicDrawUsage), na = new BufferAttribute(new Float32Array(L.length), 3).setUsage(DynamicDrawUsage); g.setAttribute('position', pa); g.setAttribute('normal', na); g.boundingSphere = new Sphere(pose.p.clone(), 0.12);
    const klar = p.material === undefined || p.material === 'glass', t = p.tint, mat = klar ? utstyrsglass({ bryt: true, ruhet: 0.03, farge: (t ? new Color(Math.exp(-t[0] * 0.3), Math.exp(-t[1] * 0.3), Math.exp(-t[2] * 0.3)) : new Color(0.97, 1.03, 1)).multiplyScalar(1.24) }) : new MeshStandardMaterial({ color: p.material === 'metall' ? 0xb8babd : 0xf1efea, roughness: 0.35, metalness: p.material === 'metall' ? 1 : 0, side: DoubleSide });
    this.mesh = new Mesh(g, mat); this.mesh.name = 'skår'; this.mesh.frustumCulled = false; if (klar) this.mesh.layers.set(GLASS_LAG); else this.mesh.castShadow = this.mesh.receiveShadow = true;
  }
  get antall() { return this.bits.length; }

  sett(tau: number) {
    this.mesh.visible = tau >= 0; this.mesh.userData.bakAlt = tau < 0.7 ? 9 : 0; /* ildskinnet og røyken tegnes oppå skår i lufta */ const T = tau - this.forsink; if (T >= this.slutt && this.ferdig) return; this.ferdig = tau >= this.slutt;
    const A = this.mesh.geometry.attributes, P = A.position.array as Float32Array, N = A.normal.array as Float32Array, { L, Nn } = this;
    for (const b of this.bits) {
      const t = Math.max(0, T), t1 = b.bane.forste, B = b.bane.pos(t, _p), ro = t > b.bane.ro + 0.2; if (ro && b.ro) continue; b.ro = ro; // ligger alt der det skal
      if (t < t1 || !b.slutt) _q.setFromAxisAngle(b.akse, b.om * Math.min(t, t1)); else { const x = Math.min(1, (t - t1) / Math.max(0.09, (b.bane.ro - t1) * 0.85)); _q.slerpQuaternions(b.q1, b.slutt, x * x * (3 - 2 * x)); }
      const fra = b.fra * 3, til = b.til * 3; if (ro && !b.bane.ligger) { for (let i = fra; i < til; i += 3) { P[i] = P[i + 2] = 0; P[i + 1] = -2; } continue; } // falt utenfor benken
      const { x, y, z, w } = _q, a = 1 - 2 * (y * y + z * z), c = 2 * (x * y - w * z), d = 2 * (x * z + w * y), e = 2 * (x * y + w * z), f = 1 - 2 * (x * x + z * z), g = 2 * (y * z - w * x), h = 2 * (x * z - w * y), k = 2 * (y * z + w * x), l = 1 - 2 * (x * x + y * y), X = B.x, Z = B.z; let lav = 1e9;
      for (let i = fra; i < til; i += 3) {
        const u = L[i], v = L[i + 1], q = L[i + 2], n = Nn[i], m = Nn[i + 1], o = Nn[i + 2], yy = e * u + f * v + g * q; if (yy < lav) lav = yy;
        P[i] = a * u + c * v + d * q + X; P[i + 1] = yy; P[i + 2] = h * u + k * v + l * q + Z; N[i] = a * n + c * m + d * o; N[i + 1] = e * n + f * m + g * o; N[i + 2] = h * n + k * m + l * o;
      }
      const dy = b.bane.ligger || B.y > 0 ? Math.max(B.y, 0.0003 - lav) : B.y; for (let i = fra + 1; i < til; i += 3) P[i] += dy;
    }
    A.position.needsUpdate = A.normal.needsUpdate = true;
  }
  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
