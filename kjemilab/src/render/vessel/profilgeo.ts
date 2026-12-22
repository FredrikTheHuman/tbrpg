/** Fra glassprofil (cm) til segmentliste for strålesporingen og trekantnett (m) som dekker silhuetten. */
import { BufferAttribute, BufferGeometry, Vector4 } from 'three';
import type { GlassProfile, P2 } from '../../lab/profiles.ts';

export const MAKS_SEG = 56;

/** Douglas–Peucker: færre segmenter der profilen er nesten rett. Glatte normaler skjuler resten. */
function forenkle(p: readonly P2[], tol: number): P2[] {
  if (p.length < 3) return [...p];
  const [ax, ay] = p[0], [bx, by] = p[p.length - 1], l2 = (bx - ax) ** 2 + (by - ay) ** 2 || 1e-9;
  let m = 0, k = 0;
  for (let i = 1; i < p.length - 1; i++) {
    const t = Math.max(0, Math.min(1, ((p[i][0] - ax) * (bx - ax) + (p[i][1] - ay) * (by - ay)) / l2));
    const d = Math.hypot(p[i][0] - ax - t * (bx - ax), p[i][1] - ay - t * (by - ay));
    if (d > m) { m = d; k = i; }
  }
  return m < tol ? [p[0], p[p.length - 1]] : [...forenkle(p.slice(0, k + 1), tol).slice(0, -1), ...forenkle(p.slice(k), tol)];
}

/** Halvsirkel fra ytterkant til innerkant: den smeltede kanten. */
function kantbue(o: P2, i: P2, n = 4): P2[] {
  const mx = (o[0] + i[0]) / 2, my = (o[1] + i[1]) / 2, dx = (o[0] - i[0]) / 2, dy = (o[1] - i[1]) / 2;
  return Array.from({ length: n - 1 }, (_, k) => {
    const a = (Math.PI * (k + 1)) / n, c = Math.cos(a), s = Math.sin(a);
    return [mx + dx * c - dy * s, my + dy * c + dx * s] as const;
  });
}

export interface Snitt { pts: P2[]; nor: P2[]; }

/** Normaler til høyre for gangretningen, glattet der knekken er mindre enn ca. 60°. Doble punkter ved skarpe kanter. */
function medNormaler(p: readonly P2[]): Snitt[] {
  const nn = p.slice(1).map((b, i) => { const dx = b[0] - p[i][0], dy = b[1] - p[i][1], l = Math.hypot(dx, dy) || 1; return [dy / l, -dx / l, l] as const; });
  return nn.map((n, i) => {
    const ende = (o?: readonly [number, number, number]): P2 => {
      if (!o || o[0] * n[0] + o[1] * n[1] < 0.5) return [n[0], n[1]];
      // Lange, rette stykker skal beholde sin egen normal; buen ved siden av tar overgangen.
      const wa = n[2], wb = o[2], x = n[0] * wa + o[0] * wb, y = n[1] * wa + o[1] * wb, l = Math.hypot(x, y) || 1;
      return [x / l, y / l];
    };
    return { pts: [p[i], p[i + 1]], nor: [ende(nn[i - 1]), ende(nn[i + 1])] };
  });
}

export interface ProfilData { S: Vector4[]; N: Vector4[]; nYtre: number; nAlle: number; ytre: P2[]; indre: P2[]; Rmaks: number; topp: number; }

export function profilData(p: GlassProfile): ProfilData {
  const start = (q: readonly P2[]): P2[] => (q[0][0] > 1e-3 ? [[0, q[0][1]], ...q] : [...q]);
  let tol = 0.006, ytre: P2[], indre: P2[];
  do {
    const o = forenkle(start(p.outer), tol), i = forenkle(start(p.inner), tol);
    ytre = [...o, ...kantbue(o[o.length - 1], i[i.length - 1])]; indre = i; tol *= 1.35;
  } while (ytre.length + indre.length > MAKS_SEG - 1);
  const a = medNormaler([...ytre, indre[indre.length - 1]]), b = medNormaler([...indre].reverse());
  const S: Vector4[] = [], N: Vector4[] = [];
  for (const s of [...a, ...b]) {
    let [[r0, y0], [r1, y1]] = s.pts as [P2, P2], [n0, n1] = s.nor as [P2, P2];
    const side = Math.sign(y1 - y0);
    if (Math.abs(y1 - y0) < 1e-4) {
      if (r1 < r0) { [r0, r1] = [r1, r0]; [n0, n1] = [n1, n0]; }
      S.push(new Vector4((y0 + y1) / 2, (y0 + y1) / 2, r0, r1));
    } else {
      if (y1 < y0) { [r0, r1, y0, y1] = [r1, r0, y1, y0]; [n0, n1] = [n1, n0]; }
      const k = (r1 - r0) / (y1 - y0);
      S.push(new Vector4(y0, y1, r0 - k * y0, k));
      // Skyggeleggeren leser hvilken side som er ute av fortegnet på n_r.
      if (Math.sign(n0[0] + n1[0]) !== side) { n0 = [side * 1e-3, n0[1]]; n1 = [side * 1e-3, n1[1]]; }
    }
    N.push(new Vector4(n0[0], n0[1], n1[0], n1[1]));
  }
  while (S.length < MAKS_SEG) { S.push(new Vector4(1e6, 1e6, 0, 0)); N.push(new Vector4()); }
  return { S, N, nYtre: a.length, nAlle: a.length + b.length, ytre: [...ytre, indre[indre.length - 1]], indre, Rmaks: Math.max(...p.outer.map((q) => q[0])), topp: indre[indre.length - 1][1] };
}

/** Tutens forskyvning av kanten ved vinkel fi (0 = +x) og høyde y. Tuten peker mot +x. */
export function tut(p: GlassProfile, fi: number, y: number, r: number): [dr: number, dy: number] {
  if (!p.spout) return [0, 0];
  const a = Math.atan2(Math.sin(fi), Math.cos(fi)) / p.spout.width;
  const H = p.height, L = Math.min(1.5, p.spout.out * 2.6 + 0.35), h = Math.max(0, Math.min(1, (y - (H - L)) / L));
  // Tuten er en smal renne: utover i midten og litt innover på hver side der glasset er trykket.
  const g = Math.exp(-a * a * 1.6) - 0.22 * Math.exp(-((Math.abs(a) - 1.75) ** 2) * 2.2), s = h * h * (3 - 2 * h) * h;
  return [p.spout.out * g * s * Math.min(1, r), 0.1 * p.spout.out * g * s];
}

/**
 * Omslutningsnett: yttervegg + kant (aDel 0) og et lokk over munningen (aDel 1). Stråler gjennom åpningen starter på
 * lokket, så gjenstander som stikker ned i beholderen blir sett gjennom væsken også ovenfra.
 */
export function omslutning(p: GlassProfile, d: ProfilData, N = 96): BufferGeometry {
  const pos: number[] = [], nor: number[] = [], hv: number[] = [], del: number[] = [], idx: number[] = [];
  const form = p.form;
  if (form?.type === 'kasse') return kasse(form.side / 2 + form.vegg, form.side / 2, p.height);
  if (form?.type === 'u') return uror(form.a, form.r, form.R, p.height);
  const fi = Array.from({ length: N + 1 }, (_, i) => {
    // Tettere rundt tuten.
    const u = (i / N) * 2 * Math.PI - Math.PI;
    return p.spout ? u - 0.62 * Math.sin(u) : u;
  });
  const punkt = (r: number, y: number, a: number): [number, number, number] => { const [dr, dy] = tut(p, a, y, r); return [(r + dr) * Math.cos(a), y + dy, (r + dr) * Math.sin(a)]; };
  const seg = medNormaler(d.ytre);
  for (const s of seg) {
    // Høye segmenter deles nær kanten så tuten får form.
    const [q0, q1] = s.pts, dele = p.spout && q0[1] < p.height && q1[1] - q0[1] > 0.3 ? 8 : 1;
    for (let k = 0; k < dele; k++) {
      const f0 = dele === 1 ? 0 : 1 - (1 - k / dele) ** 2, f1 = dele === 1 ? 1 : 1 - (1 - (k + 1) / dele) ** 2, base = pos.length / 3;
      for (const f of [f0, f1]) {
        const r = q0[0] + (q1[0] - q0[0]) * f, y = q0[1] + (q1[1] - q0[1]) * f, nr = s.nor[0][0] + (s.nor[1][0] - s.nor[0][0]) * f, ny = s.nor[0][1] + (s.nor[1][1] - s.nor[0][1]) * f;
        for (const a of fi) {
          const P = punkt(r, y, a);
          let n = [nr * Math.cos(a), ny, nr * Math.sin(a)];
          if (p.spout && y > p.height * 0.55 && r > 0.2) {
            const e = 1e-3, A = punkt(r, y, a - e), B = punkt(r, y, a + e), tr = -ny, ty = nr, C = punkt(r - tr * e, y - ty * e, a), D = punkt(r + tr * e, y + ty * e, a);
            const u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], v = [D[0] - C[0], D[1] - C[1], D[2] - C[2]];
            const m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(m[0], m[1], m[2]) || 1, sg = m[0] * n[0] + m[1] * n[1] + m[2] * n[2] < 0 ? -1 : 1;
            n = m.map((x) => (x / l) * sg);
          }
          pos.push(P[0] / 100, P[1] / 100, P[2] / 100); nor.push(n[0], n[1], n[2]); hv.push(r * Math.cos(a), y, r * Math.sin(a)); del.push(0);
        }
      }
      for (let i = 0; i < N; i++) { const a = base + i, b = a + N + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    }
  }
  const [ri, yi] = d.indre[d.indre.length - 1], c = pos.length / 3;
  pos.push(0, yi / 100, 0); nor.push(0, 1, 0); hv.push(0, yi, 0); del.push(1);
  for (const a of fi) { const P = punkt(ri, yi, a); pos.push(P[0] / 100, P[1] / 100, P[2] / 100); nor.push(0, 1, 0); hv.push(ri * 0.9995 * Math.cos(a), yi, ri * 0.9995 * Math.sin(a)); del.push(1); }
  for (let i = 0; i < N; i++) idx.push(c, c + i + 2, c + i + 1);
  return bygg(pos, nor, hv, del, idx);
}

function bygg(pos: number[], nor: number[], hv: number[], del: number[], idx: number[]): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
  g.setAttribute('aHvile', new BufferAttribute(new Float32Array(hv), 3)); g.setAttribute('aDel', new BufferAttribute(new Float32Array(del), 1));
  g.setIndex(idx); g.computeBoundingSphere(); g.computeBoundingBox();
  return g;
}

function kasse(H: number, h: number, topp: number): BufferGeometry {
  const pos: number[] = [], nor: number[] = [], hv: number[] = [], del: number[] = [], idx: number[] = [];
  const flate = (q: number[][], n: number[], d: number) => { const b = pos.length / 3; for (const v of q) { pos.push(v[0] / 100, v[1] / 100, v[2] / 100); nor.push(...n); hv.push(...v); del.push(d); } idx.push(b, b + 1, b + 2, b, b + 2, b + 3); };
  flate([[-H, 0, H], [H, 0, H], [H, topp, H], [-H, topp, H]], [0, 0, 1], 0); flate([[H, 0, -H], [-H, 0, -H], [-H, topp, -H], [H, topp, -H]], [0, 0, -1], 0);
  flate([[H, 0, H], [H, 0, -H], [H, topp, -H], [H, topp, H]], [1, 0, 0], 0); flate([[-H, 0, -H], [-H, 0, H], [-H, topp, H], [-H, topp, -H]], [-1, 0, 0], 0);
  flate([[-H, 0, -H], [H, 0, -H], [H, 0, H], [-H, 0, H]], [0, -1, 0], 0);
  const t = topp;
  flate([[-H, t, H], [H, t, H], [h, t, h], [-h, t, h]], [0, 1, 0], 0); flate([[H, t, H], [H, t, -H], [h, t, -h], [h, t, h]], [0, 1, 0], 0);
  flate([[H, t, -H], [-H, t, -H], [-h, t, -h], [h, t, -h]], [0, 1, 0], 0); flate([[-H, t, -H], [-H, t, H], [-h, t, h], [-h, t, -h]], [0, 1, 0], 0);
  flate([[-h, t - 1e-3, h], [h, t - 1e-3, h], [h, t - 1e-3, -h], [-h, t - 1e-3, -h]], [0, 1, 0], 1);
  return bygg(pos, nor, hv, del, idx);
}

function uror(a: number, r: number, R: number, topp: number, N = 40, M = 40): BufferGeometry {
  const pos: number[] = [], nor: number[] = [], hv: number[] = [], del: number[] = [], idx: number[] = [], yc = a + R;
  const vei: [number, number, number, number][] = [[-a, topp, 0, -1]]; // x, y, tangent
  for (let i = 0; i <= M; i++) { const v = Math.PI + (Math.PI * i) / M; vei.push([a * Math.cos(v), yc + a * Math.sin(v), -Math.sin(v), Math.cos(v)]); }
  vei.push([a, topp, 0, 1]);
  vei.forEach(([x, y, tx, ty], i) => {
    for (let j = 0; j <= N; j++) {
      const w = (2 * Math.PI * j) / N, nx = -ty * Math.cos(w), ny = tx * Math.cos(w), nz = Math.sin(w), P = [x + R * nx, y + R * ny, R * nz];
      pos.push(P[0] / 100, P[1] / 100, P[2] / 100); nor.push(nx, ny, nz); hv.push(P[0], P[1], P[2]); del.push(0);
      if (i && j) { const b = i * (N + 1) + j, c = b - N - 1; idx.push(c - 1, b - 1, c, b - 1, b, c); }
    }
  });
  for (const s of [-1, 1]) for (const [r0, r1, d] of [[r, R, 0], [0, r, 1]] as const) {
    const b = pos.length / 3;
    for (let j = 0; j <= N; j++) for (const q of [r0, r1]) { const w = (2 * Math.PI * j) / N, P = [s * a + q * Math.cos(w), topp - d * 1e-3, q * Math.sin(w)]; pos.push(P[0] / 100, P[1] / 100, P[2] / 100); nor.push(0, 1, 0); hv.push(P[0], P[1], P[2]); del.push(d); }
    for (let j = 0; j < N; j++) { const k = b + j * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
  }
  // Snu trekanter som vender feil vei.
  for (let i = 0; i < idx.length; i += 3) {
    const [A, B, C] = [idx[i], idx[i + 1], idx[i + 2]].map((k) => k * 3), u = [0, 1, 2].map((k) => pos[B + k] - pos[A + k]), v = [0, 1, 2].map((k) => pos[C + k] - pos[A + k]);
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    if (n[0] * nor[B] + n[1] * nor[B + 1] + n[2] * nor[B + 2] < 0) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
  }
  return bygg(pos, nor, hv, del, idx);
}
