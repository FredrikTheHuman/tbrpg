/**
 * Ting som står nede i en beholder, forenklet til sylindere, kjegler og flate stykker som strålesporingen kan skjære eksakt.
 * Formen avgjør hvor tingen ses gjennom glass og væske. Fargen hentes fra det tegnede bildet der tingen er synlig, og regnes ut
 * fra `farge` ellers (undersiden, speilbildet i væskeflaten).
 */
import { Matrix4, Vector3, Vector4, type BufferAttribute, type Material, type Mesh, type MeshStandardMaterial, type Object3D } from 'three';
import type { GlassProfile } from '../../lab/profiles.ts';

/** Plass til så mange stykker per beholder. */
export const MAKS_KROPP = 12;
export const enum Slag { matt = 0, metall = 1, glass = 2 }
/** Fra a til b i meter. Rundt: radius ra → rb. Flatt: halv bredde ra langs `bredde` og halv tykkelse `flat`. */
export interface Stykke { a: Vector3; b: Vector3; ra: number; rb: number; flat?: number; bredde?: Vector3; farge: readonly [number, number, number]; slag: Slag }

export interface KroppUniforms { uGA: { value: Vector4[] }; uGB: { value: Vector4[] }; uGF: { value: Vector4[] }; uNG: { value: number } }
export const kroppUniforms = (): KroppUniforms => { const v = () => ({ value: Array.from({ length: MAKS_KROPP }, () => new Vector4()) }); return { uGA: v(), uGB: v(), uGF: v(), uNG: { value: 0 } }; };

const _a = new Vector3(), _b = new Vector3(), _u = new Vector3(), _n = new Vector3(), _r = new Vector3(), _w = new Vector3(), _p = new Vector3();
/** Legger til stykker gitt i rommet til `M` (lokalt → karets cm). Bare det som er innenfor karet, tas med. Gir antallet etterpå. */
export function leggKropper(u: KroppUniforms, S: readonly Stykke[], M: Matrix4, R: number, H: number): number {
  let n = u.uNG.value;
  for (const s of S) {
    if (n >= MAKS_KROPP) break;
    _a.copy(s.a).applyMatrix4(M); _b.copy(s.b).applyMatrix4(M); let inne = false;
    for (let i = 0; i <= 6 && !inne; i++) { _p.lerpVectors(_a, _b, i / 6); inne = _p.y > 0 && _p.y < H && Math.hypot(_p.x, _p.z) < R; }
    if (!inne) continue;
    let v = 0;
    if (s.flat) { // breddens vinkel om lengdeaksen, regnet fra samme hjelpeakse som skyggeleggeren bruker
      _u.subVectors(_b, _a).normalize(); _n.copy(s.bredde!).transformDirection(M); if (Math.abs(_u.y) < 0.9) _r.set(-_u.z, 0, _u.x); else _r.set(0, _u.z, -_u.y); _r.normalize(); _w.crossVectors(_u, _r);
      v = Math.atan2(_n.dot(_w), _n.dot(_r)); v = ((v % Math.PI) + Math.PI) % Math.PI;
    }
    u.uGA.value[n].set(_a.x, _a.y, _a.z, s.ra * 100); u.uGB.value[n].set(_b.x, _b.y, _b.z, s.flat ? s.flat * 100 : -s.rb * 100);
    u.uGF.value[n].set(s.farge[0], s.farge[1], s.farge[2], s.slag + (v / Math.PI) * 0.999); n++;
  }
  return (u.uNG.value = n);
}

const erMesh = (o: Object3D): o is Mesh => (o as Mesh).isMesh === true;
/** Deler en lang gjenstand i opptil fire stykker langs y ut fra nettet. Til glasstav, termometer, sonder og spatel. */
export function stykkerFraNett(rot: Object3D, maks = 4): Stykke[] {
  rot.updateWorldMatrix(true, true); const inv = new Matrix4().copy(rot.matrixWorld).invert(), M = new Matrix4(), P: number[] = [], farge = [0, 0, 0]; let vekt = 0, metall = 0, glass = 0, y0 = Infinity, y1 = -Infinity;
  rot.traverseVisible((o) => {
    if (!erMesh(o) || o.name === 'kontaktskygge' || (o as unknown as { isInstancedMesh?: boolean }).isInstancedMesh) return; const m = o.material as MeshStandardMaterial & Material, g = o.geometry, q = g.getAttribute('position') as BufferAttribute; if (!q) return;
    M.multiplyMatrices(inv, o.matrixWorld); const I = g.index, n = I ? I.count : q.count;
    for (let i = 0; i < n; i += 3) {
      const h = [0, 1, 2].map((k) => _p.fromBufferAttribute(q, I ? I.getX(i + k) : i + k).applyMatrix4(M).toArray());
      const A = _a.fromArray(h[1]).sub(_w.fromArray(h[0])).cross(_b.fromArray(h[2]).sub(_w)).length(); if (m.color) { farge[0] += m.color.r * A; farge[1] += m.color.g * A; farge[2] += m.color.b * A; } vekt += A; metall += (m.metalness ?? 0) * A; if (m.transparent) glass += A;
      for (let k = 0; k < 3; k++) { const a = h[k], b = h[(k + 1) % 3]; P.push(...a, ...b); y0 = Math.min(y0, a[1]); y1 = Math.max(y1, a[1]); }
    }
  });
  if (!P.length || y1 - y0 < 1e-3) return [];
  const N = 64, dy = (y1 - y0) / N, B = Array.from({ length: N }, () => [Infinity, -Infinity, Infinity, -Infinity]);
  const legg = (i: number, x: number, z: number) => { const b = B[Math.max(0, Math.min(N - 1, i))]; b[0] = Math.min(b[0], x); b[1] = Math.max(b[1], x); b[2] = Math.min(b[2], z); b[3] = Math.max(b[3], z); };
  for (let i = 0; i < P.length; i += 6) { const [ax, ay, az, bx, by, bz] = P.slice(i, i + 6), n = Math.max(1, Math.ceil(Math.abs(by - ay) / dy * 1.5)); for (let k = 0; k <= n; k++) { const t = k / n; legg(Math.floor((ay + (by - ay) * t - y0) / dy), ax + (bx - ax) * t, az + (bz - az) * t); } }
  // Slå sammen nabobånd som er omtrent like brede, til det er få nok igjen.
  let L = B.map((b, i) => ({ i0: i, i1: i + 1, b })).filter((q) => q.b[1] >= q.b[0]); const bred = (b: number[]) => [b[1] - b[0], b[3] - b[2]];
  while (L.length > maks) {
    let best = 1e9, k = 0; for (let i = 0; i + 1 < L.length; i++) { const [p, q] = [bred(L[i].b), bred(L[i + 1].b)], e = (Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1])) * Math.min(L[i].i1 - L[i].i0, L[i + 1].i1 - L[i + 1].i0); if (e < best) { best = e; k = i; } }
    const p = L[k], q = L[k + 1], a = p.i1 - p.i0 >= q.i1 - q.i0 ? p.b : q.b; L.splice(k, 2, { i0: p.i0, i1: q.i1, b: a });
  }
  const f = farge.map((x) => x / Math.max(vekt, 1e-12)) as [number, number, number], slag = glass > vekt * 0.4 ? Slag.glass : metall > vekt * 0.5 ? Slag.metall : Slag.matt;
  return L.map(({ i0, i1, b }) => {
    const [w, d] = bred(b), x = (b[0] + b[1]) / 2, z = (b[2] + b[3]) / 2, a = new Vector3(x, y0 + i0 * dy, z), c = new Vector3(x, y0 + i1 * dy, z), rund = Math.min(w, d) > 0.7 * Math.max(w, d);
    return rund ? { a, b: c, ra: (w + d) / 4, rb: (w + d) / 4, farge: f, slag } : { a, b: c, ra: Math.max(w, d) / 2, rb: 0, flat: Math.max(1e-4, Math.min(w, d) / 2), bredde: w > d ? new Vector3(1, 0, 0) : new Vector3(0, 0, 1), farge: f, slag };
  });
}

/** Utsiden av et kar som står nede i et annet, som inntil fire kjeglestubber. Glasset er alt tegnet, så bare omrisset trengs. */
export function stykkerFraProfil(p: GlassProfile, maks = 4): Stykke[] {
  const o = p.outer.filter((q) => q[0] > 0.02), tett = p.material === 'porselen' || p.material === 'metall' || p.material === 'isopor' || p.material === 'plast'; if (o.length < 2 || p.form) return [];
  let L = o.map((q) => [q[0], q[1]] as [number, number]).filter((q, i, a) => i === 0 || q[1] > a[i - 1][1] + 1e-3); if (L.length < 2) return [];
  while (L.length > maks + 1) { let best = 1e9, k = 1; for (let i = 1; i < L.length - 1; i++) { const [a, b, c] = [L[i - 1], L[i], L[i + 1]], t = (b[1] - a[1]) / (c[1] - a[1]), e = Math.abs(a[0] + (c[0] - a[0]) * t - b[0]) * (c[1] - a[1]); if (e < best) { best = e; k = i; } } L.splice(k, 1); }
  return L.slice(1).map((q, i) => ({ a: new Vector3(0, L[i][1] / 100, 0), b: new Vector3(0, q[1] / 100, 0), ra: L[i][0] / 100, rb: q[0] / 100, farge: tett ? [0.8, 0.79, 0.76] : [1, 1, 1], slag: tett ? Slag.matt : Slag.glass }));
}

export const KROPP_GLSL = /* glsl */ `
uniform vec4 uGA[${MAKS_KROPP}], uGB[${MAKS_KROPP}], uGF[${MAKS_KROPP}]; // ende a og radius · ende b og halv tykkelse (< 0: rund, −radius i b) · farge og slag + vinkel
uniform int uNG;
/** Nærmeste av tingene som står i karet, nærmere enn t. */
bool treffKropp(vec3 o, vec3 d, inout float t, out vec3 n, out int nr) {
  nr = -1; n = vec3(0., 1., 0.);
  for (int i = 0; i < ${MAKS_KROPP}; i++) {
    if (i >= uNG) break;
    vec3 a = uGA[i].xyz, u = uGB[i].xyz - a, q = o - a; float h = length(u), r = uGA[i].w, f = uGB[i].w; u /= h; float y = dot(q, u), dy = dot(d, u);
    if (f > 0.) {
      vec3 ref = normalize(abs(u.y) < .9 ? vec3(-u.z, 0., u.x) : vec3(0., u.z, -u.y)); float v = fract(uGF[i].w) / .999 * PI; vec3 w = ref * cos(v) + cross(u, ref) * sin(v), k = cross(u, w);
      vec3 O = vec3(dot(q, w), y - .5 * h, dot(q, k)), D = vec3(dot(d, w), dy, dot(d, k)), B = vec3(r, .5 * h, f), m = 1. / (D + vec3(equal(D, vec3(0.))) * 1e-6), e = abs(m) * B, t1 = -m * O - e, t2 = -m * O + e;
      float s = max(t1.x, max(t1.y, t1.z)), z = min(t2.x, min(t2.y, t2.z));
      if (s < z && s > EPS && s < t) { t = s; nr = i; vec3 N = -sign(D) * step(t1.yzx, t1) * step(t1.zxy, t1); n = N.x * w + N.y * u + N.z * k; }
    } else {
      float R1 = -f, K = (R1 - r) / h, ry = r + K * y, dr = K * dy; vec3 qp = q - u * y, dp = d - u * dy;
      float A = dot(dp, dp) - dr * dr, B = dot(qp, dp) - ry * dr, C = dot(qp, qp) - ry * ry, D = B * B - A * C;
      if (D > 0. && abs(A) > 1e-9) { float s = (-B - sqrt(D)) / A, ys = y + dy * s; if (s > EPS && s < t && ys > 0. && ys < h) { t = s; nr = i; n = normalize(normalize(qp + dp * s) - u * K); } }
      if (abs(dy) > 1e-5) { bool ned = dy > 0.; float s = ((ned ? 0. : h) - y) / dy, rc = ned ? r : R1; vec3 e = qp + dp * s; if (s > EPS && s < t && dot(e, e) < rc * rc) { t = s; nr = i; n = ned ? -u : u; } }
    }
  }
  return nr >= 0;
}
`;
