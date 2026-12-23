/**
 * Løser for elektriske nett: nodeanalyse der hver gren er en strøm I(U) som bare øker med spenningen. Kilder er
 * Norton-ekvivalenter med indre motstand, og kondensator, spole, motor og glødetråd er grener med tilstand som regnes implisitt
 * i tid. Da er løsningen bunnpunktet i en konveks funksjon: den finnes alltid, er entydig, og Newton med linjesøk treffer den uansett
 * hvor bratte eksponentialene er. Ingen kobling (kortslutning, løse ender, parallelle kilder) kan få den til å feile.
 */

/** En gren fra node a til node b. regn(U) setter strømmen I (a → b, A) og helningen g = dI/dU (> 0) for U = V(a) − V(b). */
export interface Gren {
  a: string; b: string; I: number; g: number; U: number; regn(U: number): void;
  /** Tar vare på indre strømmer fra første deltrinn i et tidssteg (elektroder). */ merk?(): void;
}

/**
 * En gren med tilstand y som følger dy/dt = f(U, y). `start(y, gh)` gjør klar et implisitt Euler-steg med lengde gh fra y;
 * `ny()` gir tilstanden etter steget når nettet er løst.
 */
export interface Dynamisk {
  y: number; start(y: number, gh: number): void; ny(): number;
  /** Feil som godtas per steg, i samme enhet som y. */
  tol(y: number): number;
}

const LEKK = 1e-10;

export class Nett {
  /** Skrevet ut som felt: node kjører .ts uten å kompilere og godtar ikke `constructor(public …)`. */
  grener: Gren[];
  readonly nokkel: string;
  /** Antall ukjente spenninger. */
  readonly n: number;
  private navn: string[] = [];
  private ia: Int32Array; private ib: Int32Array;
  /** Ukjent nr. for hver node, −1 for den jordede i hver sammenhengende del. */
  private jord: Int32Array;
  private naboer: Int32Array[] = [];
  private A: Float64Array; private x: Float64Array; private y: Float64Array; private r: Float64Array; private d: Float64Array;
  runder = 0;

  constructor(grener: Gren[]) {
    this.grener = grener;
    this.nokkel = nettnokkel(grener);
    const idx = new Map<string, number>(), node = (k: string) => { let i = idx.get(k); if (i === undefined) { idx.set(k, (i = idx.size)); this.navn.push(k); } return i; };
    const m = grener.length, a = new Int32Array(m), b = new Int32Array(m);
    grener.forEach((g, i) => { a[i] = node(g.a); b[i] = node(g.b); });
    const N = this.navn.length, nab = Array.from({ length: N }, () => new Set<number>());
    for (let i = 0; i < m; i++) if (a[i] !== b[i]) { nab[a[i]].add(b[i]); nab[b[i]].add(a[i]); }
    // Noden med flest grener i hver del jordes. Spenninger mellom deler uten forbindelse har ingen mening.
    const del = new Int32Array(N).fill(-1), jord = this.jord = new Int32Array(N);
    for (let i = 0; i < N; i++) {
      if (del[i] >= 0) continue;
      const ko = [i]; let best = i; del[i] = i;
      for (let q = 0; q < ko.length; q++) { const k = ko[q]; if (nab[k].size > nab[best].size) best = k; for (const j of nab[k]) if (del[j] < 0) { del[j] = i; ko.push(j); } }
      for (const k of ko) jord[k] = best;
    }
    // Rekkefølgen med færrest naboer først holder matrisen tynn, så et vanlig nett løses i lineær tid.
    const igjen = new Set<number>(), ny = new Int32Array(N).fill(-1), rekke: number[] = [], lister: number[][] = [];
    for (let i = 0; i < N; i++) { if (jord[i] !== i) igjen.add(i); for (const j of [...nab[i]]) if (jord[j] === j) nab[i].delete(j); }
    while (igjen.size) {
      let k = -1; for (const i of igjen) if (k < 0 || nab[i].size < nab[k].size) k = i;
      const L = [...nab[k]]; igjen.delete(k); ny[k] = rekke.length; rekke.push(k); lister.push(L);
      for (const i of L) { nab[i].delete(k); for (const j of L) if (j !== i) nab[i].add(j); }
    }
    const n = (this.n = rekke.length);
    for (const L of lister) this.naboer.push(Int32Array.from(L.map((i) => ny[i])).sort());
    this.ia = a.map((i) => ny[i]); this.ib = b.map((i) => ny[i]); this.nr = ny;
    this.A = new Float64Array(n * n); this.x = new Float64Array(n); this.y = new Float64Array(n); this.r = new Float64Array(n); this.d = new Float64Array(n);
  }
  private nr: Int32Array;

  /** Strømmen inn mot hver node i r og ledningsevnen i A når den trengs. */
  private regn(v: Float64Array, r: Float64Array, medA: boolean): void {
    const { ia, ib, n, A, grener } = this;
    for (let i = 0; i < n; i++) r[i] = -LEKK * v[i];
    if (medA) { A.fill(0); for (let i = 0; i < n; i++) A[i * n + i] = LEKK; }
    for (let k = 0; k < grener.length; k++) {
      const e = grener[k], p = ia[k], q = ib[k], U = (p < 0 ? 0 : v[p]) - (q < 0 ? 0 : v[q]);
      if (p === q) { e.U = 0; e.regn(0); continue; }
      e.U = U; e.regn(U);
      if (p >= 0) r[p] -= e.I;
      if (q >= 0) r[q] += e.I;
      if (!medA) continue;
      if (p >= 0) A[p * n + p] += e.g;
      if (q >= 0) A[q * n + q] += e.g;
      if (p >= 0 && q >= 0) { A[p * n + q] -= e.g; A[q * n + p] -= e.g; }
    }
  }
  /** Løser A·d = b på plass. A er symmetrisk og positiv, så det trengs ingen pivotering. */
  private losLineart(b: Float64Array): void {
    const { A, n, naboer } = this;
    for (let k = 0; k < n; k++) {
      const L = naboer[k], p = A[k * n + k];
      for (let s = 0; s < L.length; s++) {
        const i = L[s], f = A[k * n + i] / p;
        if (f === 0) continue;
        for (let t = 0; t < L.length; t++) A[i * n + L[t]] -= f * A[k * n + L[t]];
        b[i] -= f * b[k];
      }
    }
    for (let k = n - 1; k >= 0; k--) { const L = naboer[k]; let s = b[k]; for (let t = 0; t < L.length; t++) s -= A[k * n + L[t]] * b[L[t]]; b[k] = s / A[k * n + k]; }
  }
  /** Hent startverdier fra spenningene i V (navn → V). */
  hent(V: Map<string, number>): void { this.navn.forEach((k, i) => { const q = this.nr[i]; if (q >= 0) this.x[q] = (V.get(k) ?? 0) - (V.get(this.navn[this.jord[i]]) ?? 0); }); }
  lagre(V: Map<string, number>): void { this.navn.forEach((k, i) => { const q = this.nr[i]; V.set(k, q < 0 ? 0 : this.x[q]); }); }

  /** Finner spenningene. Grenene har strømmen sin i I etterpå. Gir false hvis det ikke konvergerte. */
  los(): boolean {
    const { x, y, r, d, n } = this;
    for (let it = 0; it < 80; it++) {
      this.runder = it + 1;
      this.regn(x, r, true);
      d.set(r); this.losLineart(d);
      let mx = 0, s0 = 0;
      for (let i = 0; i < n; i++) { const q = Math.abs(d[i]); if (!(q < Infinity)) return false; if (q > mx) mx = q; s0 += r[i] * d[i]; }
      if (mx < 1e-7) { for (let i = 0; i < n; i++) x[i] += d[i]; this.regn(x, r, false); return true; }
      let s = Math.min(1, 8 / mx), lo = 0, hi = 0;
      for (let k = 0; k < 16; k++) { // stopp når stigningen langs retningen nesten er borte
        for (let i = 0; i < n; i++) y[i] = x[i] + s * d[i];
        this.regn(y, r, false);
        let t = 0; for (let i = 0; i < n; i++) t += r[i] * d[i];
        if (t >= -0.3 * s0 && (t <= 0.9 * s0 || !hi)) break;
        if (t < 0) hi = s; else lo = s;
        s = (lo + hi) / 2;
      }
      for (let i = 0; i < n; i++) x[i] += s * d[i];
    }
    this.regn(x, r, false);
    return false;
  }
}
export const nettnokkel = (g: Gren[]): string => { let s = ''; for (const x of g) s += `${x.a}|${x.b};`; return s; };

// ---------------------------------------------------------------- grenene

export interface Motstand extends Gren { R: number }
export const motstand = (a: string, b: string, R: number): Motstand => ({ a, b, R, I: 0, g: 0, U: 0, regn(U) { this.g = 1 / this.R; this.I = U * this.g; } });

/** Spenningskilde med indre motstand R. I er negativ når den leverer strøm ut av a (pluss). */
export const kilde = (a: string, b: string, E: number, R: number): Gren & { E: number; R: number } =>
  ({ a, b, E, R, I: 0, g: 0, U: 0, regn(U) { this.g = 1 / this.R; this.I = (U - this.E) * this.g; } });

/** Regulert strømforsyning: holder spenningen E til strømmen når Im, og slipper ingen strøm bakover. */
export const regulert = (a: string, b: string, E: number, Im: number): Gren => ({ a, b, I: 0, g: 0, U: 0, regn(U) {
  const s = (E - U) / 0.02;
  if (s <= 0) { this.I = 0; this.g = 1e-9; return; }
  const h = Math.pow(1 + Math.pow(s / Im, 6), -1 / 6);
  this.I = -s * h; this.g = Math.max(Math.pow(h, 7) / 0.02, 1e-9);
} });

/** Løser w + ln w = y (Lamberts W av e^y) uten overflyt. */
function lambert(y: number): number {
  if (y < -20) return Math.exp(y);
  let w = y > 1 ? y - Math.log(y) : Math.exp(y) / (1 + Math.exp(y) * 0.6);
  for (let i = 0; i < 8; i++) { const v = (w * (1 + y - Math.log(w))) / (1 + w); if (Math.abs(v - w) < 1e-12 * w) return v; w = v; }
  return w;
}
export interface Diodedata { /** Metningsstrøm, A. */ Is: number; /** n·kT/q, V. */ nVt: number; /** Seriemotstand, ohm. */ Rs: number }
/** Shockley-diode med seriemotstand, løst eksakt. */
export function diodestrom(U: number, d: Diodedata): { I: number; g: number } {
  const w = lambert(Math.log((d.Is * d.Rs) / d.nVt) + (U + d.Is * d.Rs) / d.nVt), I = (w * d.nVt) / d.Rs - d.Is;
  return { I, g: 1 / (d.Rs + d.nVt / Math.max(I + d.Is, 1e-300)) };
}
/** Diode med litt lekkasje. Iph er lysstrømmen i en solcelle. */
export const diode = (a: string, b: string, d: Diodedata, Glekk = 1e-9, Iph = 0): Gren => ({ a, b, I: 0, g: 0, U: 0, regn(U) { const q = diodestrom(U, d); this.I = q.I + U * Glekk - Iph; this.g = q.g + Glekk; } });

/** Kondensator med seriemotstand. Tilstanden er spenningen over selve kondensatoren. */
export function kondensator(a: string, b: string, C: number, Rs: number, u0: number): Gren & Dynamisk {
  let y0 = u0, k = 1;
  return { a, b, I: 0, g: 0, U: 0, y: u0, start(y, gh) { y0 = y; k = C / gh; }, ny() { return this.I / k + y0; }, tol: (y) => 1e-3 + 1e-3 * Math.abs(y),
    regn(U) { this.g = 1 / (Rs + 1 / k); this.I = (U - y0) * this.g; } };
}
/** Spole med viklingsmotstand. Tilstanden er strømmen. Isolasjonen (2 kΩ i parallell) lar strømmen dø ut når kretsen brytes. */
export function spole(a: string, b: string, L: number, R: number, i0: number): Gren & Dynamisk {
  let y0 = i0, k = 1, U1 = 0; const Gp = 1 / 2000;
  return { a, b, I: 0, g: 0, U: 0, y: i0, start(y, gh) { y0 = y; k = gh / L; }, ny() { return (y0 + k * U1) / (1 + k * R); }, tol: (y) => 1e-3 + 2e-3 * Math.abs(y),
    regn(U) { U1 = U; this.g = k / (1 + k * R) + Gp; this.I = (y0 + k * U) / (1 + k * R) + U * Gp; } };
}
export interface Motordata { /** V·s/rad = N·m/A */ k: number; R: number; /** kg·m² */ J: number; /** Tørr friksjon, N·m */ Tc: number; /** N·m·s */ b: number; /** Luftmotstand: c·ω², N·m·s² */ c: number }
/** Likestrømsmotor. Tilstanden er vinkelfarten, rad/s. Motspenningen er k·ω. */
export function motor(a: string, b: string, d: Motordata, w0: number): Gren & Dynamisk {
  let y0 = w0, h = 1, w1 = w0;
  return { a, b, I: 0, g: 0, U: 0, y: w0, start(y, gh) { y0 = y; h = gh; }, ny: () => w1, tol: (y) => 1 + 4e-3 * Math.abs(y),
    regn(U) {
      const kob = (h * d.k * d.k) / d.R, D = d.J + h * (d.b + d.c * Math.abs(y0)) + kob, driv = d.J * y0 + (h * d.k * U) / d.R, f = h * d.Tc;
      w1 = driv > f ? (driv - f) / D : driv < -f ? (driv + f) / D : 0;
      this.I = (U - d.k * w1) / d.R; this.g = w1 ? (1 - kob / D) / d.R : 1 / d.R;
    } };
}
export interface Glodedata { /** Motstand ved 293 K. */ R0: number; /** Stråling, W/K⁴, og varmeledning, W/K. */ s: number; l: number; /** J/K */ C: number; Ta: number }
/**
 * Glødetråd: motstanden øker som T^1,2 (wolfram), og effekten stråles ut. Tilstanden er temperaturen, K.
 * Motstanden holdes fast gjennom hvert deltrinn. Regnes den implisitt, faller strømmen med spenningen mens tråden varmes opp, og
 * da er ikke løsningen entydig lenger.
 */
export function glodetrad(a: string, b: string, d: Glodedata, T0: number): Gren & Dynamisk {
  let y0 = T0, k = 1, T1 = T0, U1 = 0; const Ta4 = d.Ta ** 4;
  return { a, b, I: 0, g: 0, U: 0, y: T0, tol: () => 12,
    start(y, gh) { this.g = 1 / (d.R0 * Math.pow((y === this.y ? y : T1) / 293, 1.2)); y0 = y; k = d.C / gh; },
    regn(U) { U1 = U; this.I = U * this.g; },
    ny() { // C·(T − y0)/gh + stråling + ledning = P
      const P = U1 * U1 * this.g + k * y0 + d.s * Ta4 + d.l * d.Ta; let T = Math.max(d.Ta, T1);
      for (let i = 0; i < 40; i++) { const dT = ((k + d.l) * T + d.s * T ** 4 - P) / (k + d.l + 4 * d.s * T ** 3); T = Math.max(1, T - dT); if (Math.abs(dT) < 1e-7 * T) break; }
      return (T1 = T);
    } };
}

// ---------------------------------------------------------------- tid

const GAMMA = 1 - Math.SQRT1_2;
/**
 * Fører grenene med tilstand `dt` sekunder fram med en L-stabil 2.-ordens metode (SDIRK2) og feilstyrt steglengde.
 * etter(sek, trinn) kalles for hvert av de to deltrinnene i et godtatt steg med strøm og spenning i grenene, så ladning og energi
 * kan summeres med riktig vekt. Gir steglengden å begynne med neste gang.
 */
export function gaaFram(nett: Nett, dyn: Dynamisk[], dt: number, h0: number, etter: (sek: number, trinn: 1 | 2) => void): { h: number; ok: boolean } {
  if (!dyn.length) { const ok = nett.los(); etter(dt, 2); return { h: h0, ok }; }
  const G = nett.grener, m = G.length, n = dyn.length, y1 = new Float64Array(n), I1 = new Float64Array(m), U1 = new Float64Array(m), I2 = new Float64Array(m), U2 = new Float64Array(m);
  const f = (1 - GAMMA) / GAMMA;
  let igjen = dt, h = Math.min(h0, dt), ok = true;
  for (let steg = 0; steg < 400 && igjen > 1e-9; steg++) {
    h = Math.min(h, igjen);
    const gh = GAMMA * h;
    for (const d of dyn) d.start(d.y, gh);
    ok = nett.los() && ok;
    for (let i = 0; i < m; i++) { I1[i] = G[i].I; U1[i] = G[i].U; G[i].merk?.(); }
    for (let i = 0; i < n; i++) { const d = dyn[i]; y1[i] = d.ny(); d.start(d.y + f * (y1[i] - d.y), gh); }
    ok = nett.los() && ok;
    let feil = 0;
    for (let i = 0; i < n; i++) { const d = dyn[i]; feil = Math.max(feil, Math.abs(d.ny() - d.y - (1 + f) * (y1[i] - d.y)) / d.tol(d.y)); }
    if (feil > 4 && h > 2e-5) { h *= Math.max(0.1, 0.8 / Math.sqrt(feil)); continue; }
    for (const d of dyn) d.y = d.ny();
    for (let i = 0; i < m; i++) { const g = G[i]; I2[i] = g.I; U2[i] = g.U; g.I = I1[i]; g.U = U1[i]; }
    etter(h * (1 - GAMMA), 1);
    for (let i = 0; i < m; i++) { G[i].I = I2[i]; G[i].U = U2[i]; }
    etter(h * GAMMA, 2);
    igjen -= h;
    h *= Math.min(4, 0.85 / Math.sqrt(Math.max(feil, 1e-6)));
  }
  return { h: Math.max(h, 1e-4), ok };
}
