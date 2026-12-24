/**
 * Hvor gasslanger og strømledninger går på benken. Ren geometri uten three, så det kan prøves i Node.
 *
 * Veien letes opp på et rutenett: helst bakover og langs bakkanten, utenom det som står der. Så glattes den til buer en slange kan
 * ta, og til slutt får den høyde: ut fra stussen, ned på benken og over det den må krysse. Alt i meter, benken i y = 0.
 */
export type P2 = [number, number];
export type P3 = [number, number, number];

// ------------------------------------------------------------------ gasskranene

/** Spissen på et utløp. `side` er retningen langs x det peker. Målene er fra gasskran() i tools/blender/rom_modell.py. */
export interface Utlop { x: number; y: number; z: number; side: 1 | -1 }
export const KRANER: readonly P2[] = [[-1.035, -0.355], [1.035, -0.355]];
export const UTLOP: readonly Utlop[] = KRANER.flatMap(([x, z]) => ([1, -1] as const).map((side) => ({ x: x + side * 0.08, y: 0.072, z, side })));
/** Så mye nærmere et annet utløp må være før slangen flyttes dit når brenneren er satt ned et nytt sted. */
const BYTTE = 0.45;

export interface Brenner { id: string; x: number; z: number; /** Holdes eller er på vei. */ loftet: boolean }
/** Hvert utløp har én slange. Den som har et utløp, beholder det til brenneren er satt ned langt nærmere et annet ledig. */
export function fordelUtlop(brennere: readonly Brenner[], forrige: ReadonlyMap<string, number> = new Map()): Map<string, number> {
  const ut = new Map<string, number>(), ledig = new Set(UTLOP.keys()), avst = (b: Brenner, n: number) => Math.hypot(UTLOP[n].x - b.x, UTLOP[n].z - b.z);
  const naermest = (b: Brenner) => { let best = -1; for (const n of ledig) if (best < 0 || avst(b, n) < avst(b, best)) best = n; return best; };
  for (const b of brennere) { const n = forrige.get(b.id); if (n !== undefined && ledig.delete(n)) ut.set(b.id, n); }
  for (const b of brennere) if (!ut.has(b.id)) { const n = naermest(b); if (n >= 0) { ledig.delete(n); ut.set(b.id, n); } }
  for (const b of brennere) { const n = ut.get(b.id), m = naermest(b); if (n === undefined || b.loftet || m < 0 || avst(b, m) > avst(b, n) - BYTTE) continue; ledig.delete(m); ledig.add(n); ut.set(b.id, m); }
  return ut;
}

// ------------------------------------------------------------------ hindre

/** Noe på benken sett ovenfra: en firkant med halve sider hx og hz langs u og på tvers, og runding r. En sirkel har hx = hz = 0. */
export interface Hinder2 { x: number; z: number; ux: number; uz: number; hx: number; hz: number; r: number; /** Høyden over benken. Det som er lavt, kan slangen ligge over. */ topp: number }
export const sirkel = (x: number, z: number, r: number, topp = 1): Hinder2 => ({ x, z, ux: 1, uz: 0, hx: 0, hz: 0, r, topp });
/** Lavere enn dette kan slangen ligge over tingen, om den må. */
export const LAV = 0.018;
/** Avstand fra kanten av hinderet, minus inne i det. `n` får retningen ut. */
export function utenfor(h: Hinder2, x: number, z: number, n?: P2): number {
  const dx = x - h.x, dz = z - h.z, a = dx * h.ux + dz * h.uz, b = -dx * h.uz + dz * h.ux, sa = a < 0 ? -1 : 1, sb = b < 0 ? -1 : 1, qa = Math.abs(a) - h.hx, qb = Math.abs(b) - h.hz;
  const ute = qa > 0 || qb > 0, ea = Math.max(qa, 0), eb = Math.max(qb, 0), l = Math.sqrt(ea * ea + eb * eb);
  if (n) { const na = (ute && l > 1e-9 ? ea / l : qa >= qb ? 1 : 0) * sa, nb = (ute && l > 1e-9 ? eb / l : qa >= qb ? 0 : 1) * sb; n[0] = na * h.ux - nb * h.uz; n[1] = na * h.uz + nb * h.ux; }
  return (ute ? l : Math.max(qa, qb)) - h.r;
}

/** Noe som alt ligger på benken: neste slange legger seg ved siden av, og over der de må krysse. */
export interface Linje { punkter: readonly { x: number; y: number; z: number }[]; r: number }

// ------------------------------------------------------------------ veien

const C = 0.02, X0 = -1.22, Z0 = -0.42, NX = 128, NZ = 41, BAK = -0.42;
const K = new Float32Array(NX * NZ), G = new Float32Array(NX * NZ), FRA = new Int32Array(NX * NZ), haug = new Int32Array(NX * NZ * 8), pri = new Float32Array(NX * NZ * 8);
const cx = (x: number) => Math.max(0, Math.min(NX - 1, Math.round((x - X0) / C))), cz = (z: number) => Math.max(0, Math.min(NZ - 1, Math.round((z - Z0) / C)));
const DI = [1, -1, 0, 0, 1, 1, -1, -1], DJ = [0, 0, 1, -1, 1, -1, 1, -1];

function kostnader(r: number, hindre: readonly Hinder2[], andre: readonly Linje[], gammel: readonly P2[] | undefined): void {
  for (let j = 0; j < NZ; j++) { const z = Z0 + j * C, k = 1 + 2.6 * Math.max(0, Math.min(1, (z + 0.3) / 0.5)) + (z < BAK + r + 0.006 || z > 0.37 ? 5 : 0); for (let i = 0; i < NX; i++) K[j * NX + i] = k + (X0 + i * C < -1.085 ? 5 : 0); }
  for (const p of gammel ?? []) K[cz(p[1]) * NX + cx(p[0])] *= 0.8;
  for (const l of andre) for (let q = 1; q < l.punkter.length; q++) { // langs en annen slange er det plass, men ikke oppå den
    const a = l.punkter[q - 1], b = l.punkter[q]; if (Math.min(a.y, b.y) > 0.05 || a.y < -0.005) continue; const m = r + l.r + 0.004, pris = 6 + 1500 * Math.max(0, Math.max(a.y, b.y) - l.r); // den krysser helst der den andre ligger flatt på benken
    for (let j = cz(Math.min(a.z, b.z) - m); j <= cz(Math.max(a.z, b.z) + m); j++) for (let i = cx(Math.min(a.x, b.x) - m); i <= cx(Math.max(a.x, b.x) + m); i++) K[j * NX + i] = Math.max(K[j * NX + i], pris);
  }
  for (const h of hindre) {
    const s = Math.hypot(h.hx, h.hz) + h.r + r + 0.05;
    for (let j = cz(h.z - s); j <= cz(h.z + s); j++) for (let i = cx(h.x - s); i <= cx(h.x + s); i++) {
      const d = utenfor(h, X0 + i * C, Z0 + j * C) - r; if (d > 0.05) continue; K[j * NX + i] += h.topp <= LAV ? (d < 0 ? 3 : 0) : d < 0.004 ? 90 : 3 * (1 - d / 0.05);
    }
  }
}
/** Billigste vei fra a til b, eller til bakkanten når b mangler: helst ved x. */
function let_(a: P2, b: P2 | null, x: number): P2[] {
  const s = cz(a[1]) * NX + cx(a[0]), m = b ? cz(b[1]) * NX + cx(b[0]) : -1; let n = 0, maal = -1; G.fill(Infinity); G[s] = 0; FRA[s] = -1;
  const inn = (v: number, p: number) => { let i = n++; while (i > 0) { const f = (i - 1) >> 1; if (pri[f] <= p) break; pri[i] = pri[f]; haug[i] = haug[f]; i = f; } pri[i] = p; haug[i] = v; };
  const mi = m % NX, mj = (m - mi) / NX, h = (i: number, j: number) => (b ? 0.8 * Math.sqrt((i - mi) * (i - mi) + (j - mj) * (j - mj)) : 0); inn(s, h(s % NX, Math.floor(s / NX)));
  while (n > 0) {
    const v = haug[0], p = pri[0]; n--; if (n > 0) { const x = pri[n], w = haug[n]; let i = 0; for (;;) { let k = 2 * i + 1; if (k >= n) break; if (k + 1 < n && pri[k + 1] < pri[k]) k++; if (pri[k] >= x) break; pri[i] = pri[k]; haug[i] = haug[k]; i = k; } pri[i] = x; haug[i] = w; }
    if (v < 0) { maal = -v - 1; break; } if (v === m) { maal = v; break; } const i = v % NX, j = (v - i) / NX, gv = G[v]; if (p > gv + h(i, j) + 1e-3) continue;
    if (!b && j <= 1) { const pris = gv + 1.2 * Math.abs(X0 + i * C - x) / C; inn(-v - 1, pris); continue; }
    for (let q = 0; q < 8; q++) { const I = i + DI[q], J = j + DJ[q]; if (I < 0 || J < 0 || I >= NX || J >= NZ) continue; const w = J * NX + I, g = gv + (q < 4 ? 0.5 : 0.7071) * (K[v] + K[w]); if (g < G[w] - 1e-4) { G[w] = g; FRA[w] = v; inn(w, g + h(I, J)); } }
  }
  const P: P2[] = []; for (let v = maal; v >= 0; v = FRA[v]) P.push([X0 + (v % NX) * C, Z0 + Math.floor(v / NX) * C]); return P.reverse();
}

/** Punkter med lik avstand langs en brukket linje. */
function jevnt(P: readonly P2[], n: number): { p: P2[]; L: number } {
  const s = [0]; for (let i = 1; i < P.length; i++) s.push(s[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const L = s[s.length - 1], ut: P2[] = []; let k = 1;
  for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * L; while (k < s.length - 1 && s[k] < x) k++; const t = Math.max(0, Math.min(1, (x - s[k - 1]) / Math.max(1e-9, s[k] - s[k - 1]))); ut.push([P[k - 1][0] + (P[k][0] - P[k - 1][0]) * t, P[k - 1][1] + (P[k][1] - P[k - 1][1]) * t]); }
  return { p: ut, L };
}
/** Minste sum av w·|p − q|² + k·|p″|²: en stiv strek trukket mot q. Båndmatrise med to naboer, løst med LDLᵀ. */
function stiv(q: readonly P2[], w: ArrayLike<number>, k: number): P2[] {
  const n = q.length, d = new Float64Array(n), e = new Float64Array(n), f = new Float64Array(n), x = q.map((p, i): P2 => [p[0] * w[i], p[1] * w[i]]);
  for (let i = 0; i < n; i++) d[i] = w[i]; for (let i = 1; i < n - 1; i++) { d[i - 1] += k; d[i] += 4 * k; d[i + 1] += k; e[i - 1] -= 2 * k; e[i] -= 2 * k; f[i - 1] += k; }
  for (let i = 0; i < n; i++) { const a = e[i] / d[i], b = f[i] / d[i]; if (i + 1 < n) { d[i + 1] -= a * e[i]; e[i + 1] -= a * f[i]; for (const c of [0, 1]) x[i + 1][c] -= a * x[i][c]; } if (i + 2 < n) { d[i + 2] -= b * f[i]; for (const c of [0, 1]) x[i + 2][c] -= b * x[i][c]; } e[i] = a; f[i] = b; }
  for (let i = n - 1; i >= 0; i--) for (const c of [0, 1]) x[i][c] = x[i][c] / d[i] - (i + 1 < n ? e[i] * x[i + 1][c] : 0) - (i + 2 < n ? f[i] * x[i + 2][c] : 0);
  return x;
}

export interface Ende3 { p: P3; /** Vannrett retning ut fra festet. */ d: P2 }
export interface Leggvalg {
  fra: Ende3; /** Utelatt: over bakkanten av benken. */ til?: Ende3; r: number; n: number;
  /** Lengden en bue trenger for å rette seg ut, m. */ stivhet: number;
  /** Så langt fram slangen er rett ved festene. */ rett: number;
  hindre: readonly Hinder2[]; andre: readonly Linje[]; /** Der den lå sist: den blir helst der. */ gammel?: readonly P2[]; /** 0–1, så to like slanger ikke ligger likt. */ fro?: number;
}
/** Et stivt rør som løftes ett sted, slipper benken lenge før: en bjelke med tyngde på flatt underlag. d er avstanden fra stedet, g er løftet. */
const loftet = (g: number, d: number, r: number): number => { const t = 1 - d / (5.1 * Math.sqrt(r) * g ** 0.25); return t > 0 ? g * t * t * t * (4 - 3 * t) : 0; };
const falle = (t: number) => (t <= 0 ? 1 : t >= 1 ? 0 : 1 - t * t * (3 - 2 * t));
/** Der ledningen henger ned bak benken og går inn i en gjennomføring i bakplata, som ligger 5–8 cm innenfor kanten. Første tall er z, det andre er fallet. */
const HENG: readonly P2[] = [[-0.4215, 0.0], [-0.4285, -0.012], [-0.4295, -0.04], [-0.4295, -0.085], [-0.427, -0.122], [-0.416, -0.146], [-0.397, -0.156], [0, -0.158]];
/** Utsiden av bakplata: skapene står utenfor x = ±0,58, og plata mellom dem litt lenger inn. */
export const bakplate = (x: number): number => (Math.abs(x) > 0.58 ? -0.375 : -0.345);
export const HENGENDE = HENG.length;

/** Krysser stykket fra punkt i − 1 til i en annen slange midt mellom punktene? Da løftes begge, så den ikke går rett gjennom. */
function loftIKryss(p: readonly P2[], i: number, andre: readonly Linje[], r: number, gulv: Float64Array): void {
  const ax = p[i - 1][0], az = p[i - 1][1], dx = p[i][0] - ax, dz = p[i][1] - az;
  for (const l of andre) for (let k = 1; k < l.punkter.length; k++) {
    const c = l.punkter[k - 1], e = l.punkter[k], ex = e.x - c.x, ez = e.z - c.z, D = dx * ez - dz * ex; if (Math.abs(D) < 1e-12) continue;
    const t = ((c.x - ax) * ez - (c.z - az) * ex) / D, u = ((c.x - ax) * dz - (c.z - az) * dx) / D; if (t < 0 || t > 1 || u < 0 || u > 1) continue;
    const y = c.y + (e.y - c.y) * u; if (y > -0.004 && y < 0.05) { const g = y + l.r + 0.0008; gulv[i - 1] = Math.max(gulv[i - 1], g); gulv[i] = Math.max(gulv[i], g); }
  }
}

/** n punkter fra det ene festet til det andre, pluss HENGENDE punkter når den går over bakkanten. */
export function legg(v: Leggvalg): P3[] {
  const { fra, til, r, n } = v, ut = (e: Ende3, l: number): P2 => [e.p[0] + e.d[0] * l, e.p[2] + e.d[1] * l], A = ut(fra, 0), a = ut(fra, v.rett + v.stivhet * 0.75), B = til && ut(til, 0), b = til && ut(til, v.rett + v.stivhet * 0.75);
  const kort = !til && a[1] < BAK + 0.03, vei: P2[] = [A, ut(fra, v.rett), a];
  // Ved festet må slangen ha plass til å snu i en vid nok bue.
  const vende = [fra, til].flatMap((e) => (e ? [{ ...sirkel(...ut(e, v.rett - 0.01), v.stivhet * 0.65), topp: 1 }] : []));
  if (kort) vei.push([a[0], BAK - 0.001]); else { kostnader(r, [...v.hindre, ...vende], v.andre, v.gammel); vei.push(...let_(a, b ?? null, a[0] + ((v.fro ?? 0.5) - 0.5) * 0.16 * Math.min(1, (a[1] - BAK) / 0.4)).slice(1, b ? -1 : undefined)); }
  if (til) vei.push(b!, ut(til, v.rett), B!); else if (!kort) { const x = vei[vei.length - 1][0]; vei.push([x, BAK + 0.03], [x, BAK + 0.004]); }
  const { p: q0, L } = jevnt(vei, n), h = L / (n - 1), q = q0.map((p): P2 => [...p]), w = new Float64Array(n).fill(1), fast = new Uint8Array(n), hoye = v.hindre.filter((x) => x.topp > LAV), N: P2 = [0, 0];
  // Små, naturlige svinger der det er plass, og festene holdes i retningen de peker.
  const f = (v.fro ?? 0) * 6.283, bolge = Math.min(0.022, L * 0.03);
  for (let i = 0; i < n; i++) {
    const s = i * h, t = L - s, k = Math.min(1, Math.max(0, Math.min(s, til ? t : t * 1.5) - 0.1) / 0.15); if (s < v.rett + h * 0.5 || i < 2) { q[i] = ut(fra, s); fast[i] = 1; } else if (til && (t < v.rett + h * 0.5 || i > n - 3)) { q[i] = ut(til, t); fast[i] = 1; } else if (!til && t < 0.02 + h * 0.5) { q[i] = [q0[n - 1][0], q0[n - 1][1] + t]; fast[i] = 1; }
    if (fast[i] || !k) continue; const j0 = q0[i - 1], j1 = q0[i + 1], dl = Math.hypot(j1[0] - j0[0], j1[1] - j0[1]) || 1, o = bolge * k * (Math.sin(s * 14 + f) + 0.6 * Math.sin(s * 23 + f * 2.7)); q[i][0] -= ((j1[1] - j0[1]) / dl) * o; q[i][1] += ((j1[0] - j0[0]) / dl) * o;
  }
  const K4 = (v.stivhet / h) ** 4, W = 1e5 * (1 + K4); for (let i = 0; i < n; i++) if (fast[i]) w[i] = W;
  let p = stiv(q, w, K4);
  for (let runde = 0; runde < 12; runde++) {
    let brudd = 0;
    for (let i = 0; i < n; i++) if (!fast[i]) {
      let x = p[i][0], z = p[i][1], truffet = false; for (let g = 0; g < 2; g++) for (const o of hoye) { const d = utenfor(o, x, z, N) - r - 0.004; if (d < 0) { x -= N[0] * d; z -= N[1] * d; truffet = true; brudd = Math.max(brudd, -d); } }
      const m = Math.max(BAK + r + 0.004, Math.min(0.375, z)); if (m !== z && (til || i < n - 3)) { z = m; truffet = true; } if (truffet) { q[i] = [x, z]; w[i] = Math.min(w[i] * 4 + 1, 4 * (1 + K4)); }
    }
    if (brudd < 5e-4) break; p = stiv(q, w, K4);
  }
  // Høyden: henger ut fra festet, ligger på benken, og løftes over det den krysser.
  const y = new Float64Array(n), gulv = new Float64Array(n), h0 = fra.p[1] - r, h1 = til ? til.p[1] - r : 0, L0 = Math.min(0.09 + 1.1 * h0, 0.5), L1 = 0.09 + 1.1 * h1, s = new Float64Array(n);
  for (let i = 1; i < n; i++) s[i] = s[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); const S = s[n - 1];
  for (let i = 0; i < n; i++) {
    const [x, z] = p[i]; let g = 0; for (const o of v.hindre) if (o.topp <= LAV && o.topp > g && utenfor(o, x, z) < r * 0.6) g = o.topp;
    for (const l of v.andre) { const m = r + l.r; for (let k = 1; k < l.punkter.length; k++) { const c = l.punkter[k - 1], e = l.punkter[k], ex = e.x - c.x, ez = e.z - c.z, l2 = ex * ex + ez * ez; if (Math.abs(x - c.x) > m + Math.abs(ex) || Math.abs(z - c.z) > m + Math.abs(ez)) continue; const t = l2 > 1e-12 ? Math.max(0, Math.min(1, ((x - c.x) * ex + (z - c.z) * ez) / l2)) : 0, d = Math.hypot(x - c.x - ex * t, z - c.z - ez * t), cy = c.y + (e.y - c.y) * t; if (d < m && cy < 0.05 && cy > -0.004) g = Math.max(g, cy + Math.sqrt(m * m - d * d) - r + 0.0008); } }
    gulv[i] = Math.max(gulv[i], g); if (i) loftIKryss(p, i, v.andre, r, gulv);
  }
  for (let i = 0; i < n; i++) { let g = 0; for (let k = 0; k < n; k++) if (gulv[k] > 0) g = Math.max(g, loftet(gulv[k], Math.abs(s[i] - s[k]), r)); y[i] = r + Math.max(g, h0 * falle((s[i] - v.rett) / L0) + h1 * falle((S - s[i] - v.rett) / L1)); }
  // Et søkk mellom to løft fylles, og knekkene der de møtes, rundes av.
  for (let runde = 0; runde < 10; runde++) { let a = y[0]; for (let i = 1; i < n - 1; i++) { const b = y[i]; if (!fast[i]) y[i] = Math.max(r + gulv[i], 0.5 * b + 0.25 * (a + y[i + 1])); a = b; } }
  const P = p.map((e, i): P3 => [e[0], y[i], e[1]]); if (til) return P;
  // Over kanten: høyden den kommer med, følger med litt ned.
  const X = p[n - 1][0], Y = y[n - 1], dx = X - p[n - 3][0], Zk = Math.min(0, p[n - 1][1] - BAK);
  const xe = X + dx * 0.25, sk = Math.abs(xe) - 0.58, Xe = Math.abs(sk) < 0.016 ? Math.sign(xe) * (0.58 + (sk < 0 ? -0.016 : 0.016)) : xe; // ikke i skjøten mellom platene
  HENG.forEach(([z, dy], i) => P.push([X + (Xe - X) * falle(1 - Math.min(1, i / 5)), Y + dy * (1 + Math.max(0, Y - r) * 4), i === HENGENDE - 1 ? bakplate(Xe) + 0.001 : z + Zk])); return P;
}

// ------------------------------------------------------------------ vannslangene til kjøleren

/** Tuten på vannkrana, som peker rett ned, og kanten av vasken. Målene er fra svanekran() og vask() i tools/blender/rom_modell.py. */
export const VANNKRAN: P3 = [1.44, 0.217, -0.185], VASK = { x: 1.24, bunn: -0.2 };
/** Så langt er slangen trædd inn på stussen på kjøleren og på krana. */
export const INNSTUSS = 0.022, INNVANN = 0.027;
/** Der slangene forlater benken på vei til krana og ned i vasken. */
const TILKRAN: P2 = [1.165, -0.245], TILVASK: P2 = [1.165, -0.175];
const N1 = 26, N2 = 40, N3 = 13;
/** Punktene i en vannslange, og hvor mange av dem som er i buen ned fra kjøleren og på vei til krana eller vasken. */
export const VANNPUNKTER = N1 + N2 - 1 + N3, VANNENDER = [N1, N3] as const;
/** Noe som står eller henger over benken: en loddrett sylinder fra y0 til y1. */
export interface Hinder3 { x: number; z: number; r: number; y0: number; y1: number }
export interface Vannvalg { fra: P3; /** Retningen stussen peker. */ d: P3; /** Til krana, eller ned i vasken. */ til: 'kran' | 'vask'; r: number; hindre: readonly Hinder2[]; luft: readonly Hinder3[]; /** Kjøleren selv: endene av kappa og radien. */ kappe: { a: P3; b: P3; r: number }; andre: readonly Linje[]; gammel?: readonly P2[]; fro?: number }

const hermite = (p: P3, m: P3, q: P3, n: P3, t: number): P3 => { const a = t * t * (2 * t - 3) + 1, b = t * (1 - t) ** 2, c = t * t * (3 - 2 * t), d = t * t * (t - 1); return [0, 1, 2].map((i) => a * p[i] + b * m[i] + c * q[i] + d * n[i]) as P3; };
function tilLinje(p: P3, a: P3, b: P3): number { const u = [0, 1, 2].map((i) => b[i] - a[i]), t = Math.max(0, Math.min(1, [0, 1, 2].reduce((s, i) => s + (p[i] - a[i]) * u[i], 0) / [0, 1, 2].reduce((s, i) => s + u[i] * u[i], 0))); return Math.hypot(...[0, 1, 2].map((i) => p[i] - a[i] - u[i] * t)); }
/** Så tett sjekkes buen ned fra stussen, og den minste bueradien en slange på 11 mm tåler uten å klappe sammen, m. */
const TETT = 20, BOY = 0.034;
/** Bue med radien R fra p, fra retningen d til retningen e. */
function bue3(p: P3, d: P3, e: P3, R: number): P3[] {
  const c = Math.max(-1, Math.min(1, d[0] * e[0] + d[1] * e[1] + d[2] * e[2])), A = Math.acos(c), v = [0, 1, 2].map((i) => e[i] - c * d[i]), l = Math.hypot(...v) || 1, n = Math.max(1, Math.ceil(A / 0.25)); // v: tvers på d, i buens plan
  return Array.from({ length: n + 1 }, (_, i) => { const a = (A * i) / n; return [0, 1, 2].map((j) => p[j] + R * (Math.sin(a) * d[j] + (1 - Math.cos(a)) * (v[j] / l))) as P3; });
}
/** Radien i buen gjennom tre punkter som følger på hverandre. */
function bueradius(a: P3, b: P3, c: P3): number { const u = [0, 1, 2].map((i) => b[i] - a[i]), v = [0, 1, 2].map((i) => c[i] - b[i]), U = Math.hypot(...u), V = Math.hypot(...v), k = (u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) / Math.max(1e-12, U * V), w = Math.acos(Math.max(-1, Math.min(1, k))); return w < 1e-4 ? 9 : (U + V) / 2 / w; }
/** Like langt mellom punktene, i rommet. */
function jevnt3(P: readonly P3[], n: number): P3[] { const S = [0]; for (let i = 1; i < P.length; i++) S.push(S[i - 1] + Math.hypot(...[0, 1, 2].map((j) => P[i][j] - P[i - 1][j]))); let k = 1; return Array.from({ length: n }, (_, i) => { const s = (S.at(-1)! * i) / (n - 1); while (k < P.length - 1 && S[k] < s) k++; const t = Math.min(1, (s - S[k - 1]) / Math.max(1e-9, S[k] - S[k - 1])); return [0, 1, 2].map((j) => P[k - 1][j] + (P[k][j] - P[k - 1][j]) * t) as P3; }); }
/** Buen fra stussen ned på benken: ut i retningen stussen peker, så ned, og flatt inn på benken der det er ledig. */
function ned(v: Vannvalg, mal: P2): { P: P3[]; q: P3; u: P2 } {
  const { fra, d, r } = v, p1 = [0, 1, 2].map((i) => fra[i] + d[i] * (INNSTUSS + 0.012)) as P3, start: P3[] = [0, 0.4, 0.75].map((k) => [0, 1, 2].map((i) => fra[i] + d[i] * (INNSTUSS + 0.012) * k) as P3); let best: { P: P3[]; q: P3; u: P2 } | null = null, pris = Infinity; const naere = v.hindre.filter((h) => h.topp > LAV && utenfor(h, p1[0], p1[2]) < 0.5);
  for (let g = 0; g < 16; g++) for (const D of [0.09, 0.14, 0.2, 0.27, 0.35]) for (const [b, R0] of [[0.75, 0.045], [1.05, 0.045], [1.3, 0.045], [1.3, 0.06]] as const) {
    const u: P2 = [Math.cos((g * Math.PI) / 8), Math.sin((g * Math.PI) / 8)], q: P3 = [p1[0] + u[0] * D, r, p1[2] + u[1] * D]; if (q[0] < -0.92 || q[0] > 1.1 || q[2] < -0.37 || q[2] > 0.34) continue;
    const e0: P3 = [u[0] * Math.cos(b), -Math.sin(b), u[1] * Math.cos(b)], P = bue3(p1, d, e0, R0), E = P.at(-1)!, L = Math.hypot(...[0, 1, 2].map((i) => q[i] - E[i])), m1 = e0.map((x) => x * L) as P3, m2: P3 = [u[0] * L, 0, u[1] * L]; let k = 0.8 * Math.hypot(q[0] - mal[0], q[2] - mal[1]) + 2.2 * Math.max(0, q[2] + 0.1) + 0.8 * Math.abs(D - 0.5 * p1[1]);
    for (const s of [0.03, 0.06, 0.09]) for (const h of naere) { const e = utenfor(h, q[0] + u[0] * s, q[2] + u[1] * s) - r - 0.006; if (e < 0) k += 0.6 - 10 * e; } // videre fremover må det være ledig
    for (let i = 1; i <= TETT; i++) P.push(hermite(E, m1, q, m2, i / TETT));
    for (let i = 1; i < P.length && k < pris; i++) {
      const [x, y, z] = P[i], sk = Math.min(1, i / 6); const a = i > 1 ? P[i - 2] : ([0, 1, 2].map((j) => p1[j] - 0.01 * d[j]) as P3), R = bueradius(a, P[i - 1], P[i]); if (R < BOY) k += 0.5 + 40 * (BOY - R); // slangen får ikke knekke
      k += 0.5 * Math.hypot(x - P[i - 1][0], y - P[i - 1][1], z - P[i - 1][2]); if (y < r - 0.0005) k += 4 + 100 * (r - y);
      for (const h of naere) if (y - r < h.topp) { const e = utenfor(h, x, z) - r - 0.006; if (e < 0) k += 1 - 25 * e; }
      for (const h of v.luft) if (y + r > h.y0 && y - r < h.y1) { const e = Math.hypot(x - h.x, z - h.z) - h.r - r - 0.008; if (e < 0) k += sk * (0.8 - 20 * e); }
      if (i > 5) { const e = tilLinje(P[i], v.kappe.a, v.kappe.b) - v.kappe.r - r - 0.006; if (e < 0) k += 1 - 25 * e; }
    }
    if (k < pris) { pris = k; best = { P, q, u }; }
  }
  const b = best ?? { P: Array.from({ length: N1 - 3 }, (_, i) => hermite(p1, d, [p1[0], r, p1[2] - 0.15], [0, 0, -0.2], i / (N1 - 4))), q: [p1[0], r, p1[2] - 0.15] as P3, u: [0, -1] as P2 }; return { ...b, P: [...start, ...jevnt3(b.P, N1 - 3)] };
}
/** Hele veien for en vannslange: fra stussen på kjøleren ned på benken, langs den, og opp til krana eller over kanten og ned i vasken. */
export function leggVann(v: Vannvalg): P3[] {
  const { r } = v, M = v.til === 'kran' ? TILKRAN : TILVASK, { P, q, u } = ned(v, M), E: P3 = [M[0], r, M[1]];
  const flat = legg({ fra: { p: q, d: u }, til: { p: E, d: [-1, 0] }, r, n: N2, stivhet: 0.05, rett: 0.02, hindre: v.hindre, andre: v.andre, gammel: v.gammel, fro: v.fro }), ut = [...P, ...flat.slice(1)];
  if (v.til === 'kran') { const T: P3 = [VANNKRAN[0], VANNKRAN[1], VANNKRAN[2]]; for (let i = 1; i <= N3 - 2; i++) ut.push(hermite(E, [0.38, 0, 0], T, [0, 0.36, 0], i / (N3 - 2))); ut.push([T[0], T[1] + INNVANN * 0.5, T[2]], [T[0], T[1] + INNVANN, T[2]]); return ut; }
  // Over kanten av vasken og ned langs veggen.
  const k = VASK.x; [[-0.058, 0], [-0.042, 0.0006], [-0.026, 0.0022], [-0.01, 0.0036], [0.005, 0.0016], [0.0165, -0.0065], [0.0235, -0.02], [0.027, -0.036], [0.029, -0.053], [0.0305, -0.069], [0.0315, -0.084], [0.0322, -0.098], [0.0326, -0.11]].forEach(([x, y], i) => ut.push([k + x, r + y, E[2] + 0.014 * (i / 12) ** 2])); return ut;
}

/** Minste bueradius i planet, m. Til tester. */
export function minsteBue(P: readonly P3[]): number {
  let R = Infinity; for (let i = 1; i < P.length - 1; i++) { const [a, b, c] = [P[i - 1], P[i], P[i + 1]], u = Math.hypot(b[0] - a[0], b[2] - a[2]), v = Math.hypot(c[0] - b[0], c[2] - b[2]), w = Math.hypot(c[0] - a[0], c[2] - a[2]), A = Math.abs((b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0])); if (A > 1e-9) R = Math.min(R, (u * v * w) / (2 * A)); } return R;
}
