/**
 * Skvulping: overflatebølger i et rundt kar etter lineær teori, pluss det ikke-lineære som gjør det levende.
 *
 * Avviket fra den vannrette flaten er en sum av egenmoder  J_m(ξ_mn r/R)·cos/sin(mθ)  med J'_m(ξ) = 0 (null strøm gjennom
 * veggen). Hver mode er en dempet svingning med  ω² = (g k + σk³/ρ)·tanh(k h), k = ξ/R,  løst eksakt per tidssteg, og
 * drives av karets virkelige akselerasjon og vinkelakselerasjon. Frekvens og demping følger altså av R, h og viskositeten.
 * Dråper og stråler gir trykkstøt i det samme modesettet, så ringene brer seg, brytes av veggen og dør ut av seg selv.
 *
 * Ren regning uten three, i cm og sekunder. VesselView mater den og legger resultatet i en tekstur.
 */
import { slump } from '../effects/tilfeldig.ts';

export const G = 981;

// ---------------------------------------------------------------- Besselfunksjoner

/** J_0 … J_mMaks i x, med nedoverrekursjon (Miller). */
export function besselJ(mMaks: number, x: number, ut = new Float64Array(mMaks + 1)): Float64Array {
  ut.fill(0); if (x < 1e-9) { ut[0] = 1; return ut; }
  let a = 0, b = 1e-300, s = 0; const start = 2 * Math.ceil((Math.max(mMaks, x) + 14 + Math.sqrt(40 * Math.max(mMaks, x))) / 2);
  for (let n = start; n > 0; n--) { // b = J_n, a = J_{n+1}
    const c = (2 * n / x) * b - a; a = b; b = c;
    if (n - 1 <= mMaks) ut[n - 1] = b;
    if ((n - 1) % 2 === 0) s += n - 1 === 0 ? b : 2 * b;
    if (Math.abs(b) > 1e200) { a *= 1e-200; b *= 1e-200; s *= 1e-200; for (let i = 0; i <= mMaks; i++) ut[i] *= 1e-200; }
  }
  for (let i = 0; i <= mMaks; i++) ut[i] /= s;
  return ut;
}

export interface Mode { m: number; n: number; xi: number; /** ∫ψ² over skiven delt på R², med ψ = 1 ved veggen. */ N: number; /** ψ(r) i NR punkter fra 0 til 1. */ f: Float32Array; }
const NR = 129;

const cache = new Map<number, Mode[]>();
/** Alle moder med ξ < xiMaks, sortert etter ξ. */
export function moder(xiMaks: number): Mode[] {
  const h = cache.get(xiMaks); if (h) return h;
  const M = Math.ceil(xiMaks), J = new Float64Array(M + 2), ut: Mode[] = [];
  const dJ = (m: number, x: number) => { besselJ(M + 1, x, J); return m ? (J[m - 1] - J[m + 1]) / 2 : -J[1]; };
  // Alle ordener avsøkes samtidig: fortegnsskifte i J'_m mellom to nabopunkter gir en rot.
  const steg = 0.2, forrige = new Float64Array(M + 1), ant = new Int32Array(M + 1);
  for (let x = steg; x < xiMaks + steg; x += steg) {
    besselJ(M + 1, x, J); const naa = Float64Array.from({ length: M + 1 }, (_, m) => (m ? (J[m - 1] - J[m + 1]) / 2 : -J[1]));
    if (x > steg) for (let m = 0; m <= M; m++) if (forrige[m] * naa[m] < 0) {
      let a = x - steg, b = x; const fa = forrige[m];
      for (let i = 0; i < 40; i++) { const c = (a + b) / 2; if (dJ(m, c) * fa > 0) a = c; else b = c; }
      const xi = (a + b) / 2; if (xi >= xiMaks) continue;
      const f = new Float32Array(NR), v = besselJ(m, xi)[m]; for (let i = 0; i < NR; i++) f[i] = besselJ(m, (xi * i) / (NR - 1))[m] / v;
      ut.push({ m, n: ++ant[m], xi, N: m ? (Math.PI / 2) * (1 - (m * m) / (xi * xi)) : Math.PI, f });
    }
    forrige.set(naa);
  }
  ut.sort((a, b) => a.xi - b.xi); cache.set(xiMaks, ut); return ut;
}

// ---------------------------------------------------------------- frekvens og demping

export interface Kar { /** cm */ R: number; h: number; /** cm²/s */ nu: number; /** σ/ρ, cm³/s² */ sig: number; }
/** ω²/g for en fri overflate. */
export const omega2 = (k: number, h: number, sig: number, g = G) => (g * k + sig * k ** 3) * Math.tanh(k * h);
/**
 * Dempingsrate (1/s) for amplituden. Friksjon i grenselaget mot vegg og bunn (Case og Parkinson), friksjon i det indre 2νk²,
 * et overflatebelegg som gjør at vann i glass aldri er helt rent, og treghet i kontaktlinjen som betyr mest i trange rør.
 */
export function demping(xi: number, m: number, N: number, k: Kar, w: number): number {
  const { R, h, nu, sig } = k, q = xi / R, kh = Math.min(q * h, 40), c2 = Math.cosh(kh) ** 2, s2 = Math.sinh(2 * kh) / (4 * q), g2 = (G / w) ** 2, vinkel = m ? Math.PI : 2 * Math.PI;
  const vegg = vinkel * R * ((m / R) ** 2 * (s2 + h / 2) + q * q * (s2 - h / 2)) / c2, n = N * R * R, bunn = (q * q * n) / c2, belegg = 0.35 * q * q * n;
  const lag = (Math.sqrt((nu * w) / 2) * g2 * (vegg + bunn + belegg)) / (2 * G * n);
  return lag + 2 * nu * q * q + 0.09 * w * (sig / (G * R * R));
}

/** Ett sett moder: overflaten, eller grenseflaten mellom to væsker. */
class Modesett {
  /** cos- og sin-del: utslag og fart. */
  readonly q: Float64Array; readonly v: Float64Array; readonly w: Float64Array; readonly y: Float64Array; readonly K: Float64Array; readonly rot: Float64Array;
  readonly ant: number; stille = true; private sig = ''; private dt = -1;
  /** Utslag (cm) under dette regnes som ro. */
  constructor(readonly M: Mode[], maks: number) {
    this.ant = M.findIndex((x) => x.xi >= maks); if (this.ant < 0) this.ant = M.length;
    const n = this.ant; this.q = new Float64Array(2 * n); this.v = new Float64Array(2 * n); this.w = new Float64Array(n); this.y = new Float64Array(n); this.K = new Float64Array(n); this.rot = new Float64Array(4 * n);
  }
  /** Ny frekvens og demping når karet eller nivået er endret merkbart. */
  sett(signatur: string, f: (m: Mode) => [w: number, y: number, K: number]) {
    if (signatur === this.sig) return; this.sig = signatur; this.dt = -1;
    for (let i = 0; i < this.ant; i++) { const [w, y, K] = f(this.M[i]); this.w[i] = w; this.y[i] = Math.min(y, 25 * w); this.K[i] = K; }
  }
  /** Eksakt steg for den frie, dempede svingningen (også overdempet). F: konstant akselerasjon gjennom steget, per mode. */
  steg(dt: number, F: Float64Array, nF: number) {
    if (this.stille && !nF) return;
    const { q, v, w, y, rot, ant } = this;
    if (dt !== this.dt) {
      this.dt = dt;
      for (let i = 0; i < ant; i++) {
        const g = y[i], W = w[i], D = W * W - g * g, e = Math.exp(-g * dt); let c: number, s: number;
        if (D > 1e-6) { const d = Math.sqrt(D); c = e * Math.cos(d * dt); s = (e * Math.sin(d * dt)) / d; }
        else { const d = Math.sqrt(Math.max(-D, 1e-6)), a = Math.exp((d - g) * dt), b = Math.exp((-d - g) * dt); c = (a + b) / 2; s = (a - b) / (2 * d); }
        rot[i * 4] = c + g * s; rot[i * 4 + 1] = s; rot[i * 4 + 2] = -W * W * s; rot[i * 4 + 3] = c - g * s;
      }
    }
    let E = 0;
    for (let i = 0; i < ant; i++) for (let j = 2 * i; j < 2 * i + 2; j++) {
      const f = j < nF ? F[j] : 0; let a = q[j], b = v[j]; if (f === 0 && a === 0 && b === 0) continue;
      const q0 = f / (w[i] * w[i]); a -= q0;
      q[j] = q0 + rot[i * 4] * a + rot[i * 4 + 1] * b; v[j] = rot[i * 4 + 2] * a + rot[i * 4 + 3] * b;
      const e = Math.abs(q[j]) + Math.abs(v[j]) / w[i]; if (e < 2e-5 && f === 0) { q[j] = 0; v[j] = 0; } else E = Math.max(E, e);
    }
    this.stille = E < 6e-4; if (this.stille && !nF) { q.fill(0); v.fill(0); }
  }
}

export interface Bevegelse {
  /** Akselerasjonen (cm/s²) til midten av væskeflaten, og vinkelakselerasjonen (1/s²), i verdensakser. */
  ax: number; ay: number; az: number; bx: number; bz: number;
}
export interface Vaeske { /** cm²/s */ nu: number; /** σ/ρ */ sig: number; /** g/cm³ */ rho: number; }
/** Lagene nedenfra: tykkelse, radius ved oversiden, væskedata. */
export interface Lag extends Vaeske { h: number; R: number; }

/** Statisk utslag av mode (1, n) i en flate med helning 1: x = Σ c_n ψ_n. */
const cN = (m: Mode, R: number) => (2 * R) / (m.xi * m.xi - 1);

const FI = 64;
/** Midlere helning der korte bølger begynner å bryte. */
const BRATT = 0.2;

export class Bolgefelt {
  /** Øvre og nedre utslag i siste felt, cm. */
  readonly topp = [0, 0]; readonly bunn = [0, 0];
  /** Middelrotasjonen i væsken, rad/s (positiv mot +z fra +x). */
  spinn = 0;
  /** Virvel: dybde i midten og kjerneradius, cm. */
  virvel = 0; kjerne = 1; private midt = 0; private vMidt = 0;
  /** Sum over alt som skjer nå: 0 = blikkstille. */
  aktiv = false;
  /** Bølgetoppen langs veggen: høyde (cm), retning i kar-akser og fart oppover (cm/s), bratthet (1 = bryter). */
  readonly krone = { a: 0, fi: 0, v: 0, bratt: 0 };
  /** Fukt på veggen: høyde (lokal y, cm), alder (s), tykkelse ved start (cm), dråpemengde 0..1. FI retninger, start i θ = 0. */
  readonly film = new Float32Array(FI * 4); filmAktiv = false;
  readonly felt: Float32Array;
  private over: Modesett; private under: Modesett; private M: Mode[]; private F = new Float64Array(64); private mMaks: number;
  private pkt: { i: Int32Array; c: Float32Array; s: Float32Array; r: Float32Array; rf: Float32Array; ri: Int32Array; vekt: Float32Array };
  private fc: Float64Array; private fs: Float64Array; private R = 3; private h = 3; private nLag = 0; private lag: Lag[] = []; private forhold = new Float64Array(0); private r = slump(77); private filmHvile = 0;
  private uq = 0; private uv = 0;
  /** Midlere helning (rms) av de korte bølgene. */ uroBratt = 0;

  /** N: ruter i feltet. xi: korteste bølger, ξ = kR. u: U-rør med halv avstand a og rørradius r (egen svingning mellom beina). */
  constructor(readonly N = 64, xi = 36, readonly u: { a: number; r: number; L: number } | null = null) {
    this.M = moder(xi); this.over = new Modesett(this.M, xi); this.under = new Modesett(this.M, Math.min(xi, 13)); this.mMaks = this.M.reduce((a, m) => Math.max(a, m.m), 0);
    this.felt = new Float32Array(N * N * 4); this.fc = new Float64Array((this.mMaks + 1) * NR); this.fs = new Float64Array((this.mMaks + 1) * NR);
    const n = N * N, p = (this.pkt = { i: new Int32Array(n), c: new Float32Array(n), s: new Float32Array(n), r: new Float32Array(n), rf: new Float32Array(n), ri: new Int32Array(n), vekt: new Float32Array(n) });
    for (let i = 0; i < n; i++) {
      const [x, z] = this.rute(i), r = Math.hypot(x, z), k = Math.min(r, 1) * (NR - 1.001);
      p.c[i] = r > 1e-6 ? x / r : 1; p.s[i] = r > 1e-6 ? z / r : 0; p.r[i] = Math.min(r, 1); p.ri[i] = Math.floor(k); p.rf[i] = k - p.ri[i]; p.vekt[i] = Math.max(0, Math.min(1, (1 - r) * (N / 2) / FELTKANT + 0.5));
    }
    for (let i = 0; i < FI; i++) this.film[i * 4] = -1e3;
  }
  /** Midten av rute i, i enheter av R. */
  private rute(i: number): [number, number] { const N = this.N; return [(((i % N) + 0.5) / N * 2 - 1) * FELTKANT, ((Math.floor(i / N) + 0.5) / N * 2 - 1) * FELTKANT]; }

  /** Karet og væskene nå. Billig når ingenting er endret. */
  settKar(lag: Lag[]) {
    this.lag = lag; this.nLag = lag.length; if (!lag.length) return;
    const t = lag[lag.length - 1], H = lag.reduce((a, l) => a + l.h, 0), R = (this.R = Math.max(0.15, t.R)), h = (this.h = Math.max(0.05, H));
    this.over.sett(`${R.toFixed(2)}|${h.toPrecision(3)}|${t.nu.toPrecision(3)}|${t.sig.toFixed(1)}`, (m) => {
      const k = m.xi / R, w = Math.sqrt(omega2(k, h, t.sig)); return [w, demping(m.xi, m.m, m.N, { R, h, nu: t.nu, sig: t.sig }, w), (w * w) / G];
    });
    if (lag.length > 1) {
      // Grenseflaten: tyngden virker bare på tetthetsforskjellen, derfor den langsomme, dype gyngingen.
      const n = lag[lag.length - 2], h1 = Math.max(0.05, H - t.h), h2 = Math.max(0.05, t.h), Ri = Math.max(0.15, n.R), dr = Math.max(0.03, n.rho - t.rho), spenn = 35 / n.rho;
      this.under.sett(`${Ri.toFixed(2)}|${h1.toPrecision(3)}|${h2.toPrecision(3)}|${n.nu.toPrecision(3)}|${t.nu.toPrecision(3)}|${dr.toFixed(3)}`, (m) => {
        const k = m.xi / Ri, w = Math.sqrt((G * k * dr + spenn * n.rho * k ** 3) / (n.rho / Math.tanh(k * h1) + t.rho / Math.tanh(k * h2)));
        const nu = Math.max(n.nu, t.nu), flate = 0.5 * k * Math.sqrt((nu * w) / 2);
        return [w, 1.5 * demping(m.xi, m.m, m.N, { R: Ri, h: h1, nu, sig: 0 }, w) * (w / Math.sqrt(omega2(k, h1, 0))) ** 2 + flate, (w * w) / G];
      });
      this.forhold = Float64Array.from({ length: this.under.ant }, (_, i) => { const k = this.M[i].xi / R; return Math.sinh(Math.min(k * h1, 30)) / Math.sinh(Math.min(k * (h1 + h2), 30.001)); });
    }
  }
  /** Laveste egenfrekvens (rad/s) og dempingsrate (1/s), til tester og finjustering. */
  mode(m: number, n: number, flate: 'over' | 'under' = 'over') { const s = flate === 'over' ? this.over : this.under, i = this.M.findIndex((x) => x.m === m && x.n === n); return { w: s.w[i], y: s.y[i], q: s.q[2 * i], qs: s.q[2 * i + 1] }; }

  /** Trykkstøt i (x, z) (cm i verdensakser fra midten): volum som treffer (mL), fart ned (cm/s) og bredde (cm). */
  treff(x: number, z: number, mL: number, fart: number, bredde = 0.3) {
    if (!this.nLag) return;
    const R = this.R, S = this.over, r = Math.min(Math.hypot(x, z) / R, 1), f = Math.atan2(z, x), k = r * (NR - 1.001), i0 = Math.floor(k), t = k - i0, dempet = 1 / (1 + this.lag[this.nLag - 1].nu * 3);
    for (let i = 0; i < S.ant; i++) {
      const m = this.M[i], kb = (m.xi / R) * bredde, e = Math.exp(-kb * kb / 4); if (e < 1e-4) break;
      const psi = (m.f[i0] + (m.f[i0 + 1] - m.f[i0]) * t) * e / (m.N * R * R), c = Math.cos(m.m * f), s = Math.sin(m.m * f);
      const dv = -0.45 * mL * fart * S.K[i] * psi * dempet; S.v[2 * i] += dv * c; S.v[2 * i + 1] += dv * s;
    }
    S.stille = false; this.aktiv = true;
  }
  /** Støt i hele væsken, som når noen dytter til glasset. Fartsendring i cm/s. */
  dytt(dvx: number, dvz: number) { const S = this.over; for (let i = 0; i < S.ant; i++) { const m = this.M[i]; if (m.m !== 1) continue; const c = cN(m, this.R) * S.K[i]; S.v[2 * i] += dvx * c; S.v[2 * i + 1] += dvz * c; } S.stille = false; this.aktiv = true; }

  steg(dt: number, b: Bevegelse, o: { /** Ønsket virveldybde, cm. */ virvel?: number; kjerne?: number; spinn?: number } = {}) {
    if (dt <= 0 || !this.nLag) { this.aktiv = false; return; }
    const { R, h, over: S, F } = this, a2 = Math.hypot(b.ax, b.az), kast = a2 + Math.abs(b.ay) + 8 * Math.hypot(b.bx, b.bz), drives = kast > 0.4 && !this.u;
    if (this.u) this.stegU(dt, b);
    let nF = 0;
    if (drives) {
      F.fill(0);
      for (let i = 0; i < S.ant && 2 * i + 1 < F.length; i++) {
        const m = this.M[i]; nF = 2 * i + 2;
        if (m.m === 1) {
          const c = cN(m, R), k = m.xi / R, rot = 1 - 2 / Math.cosh(Math.min(k * h, 40)), K = S.K[i];
          // Tuten og ujevnheter i glasset gjør at en rett dytt alltid får litt på tvers.
          F[2 * i] = -c * (K * (b.ax + 0.03 * b.az) + rot * b.bz); F[2 * i + 1] = -c * (K * (b.az - 0.03 * b.ax) - rot * b.bx);
        } else if (m.m === 0) {
          // Menisken trekker seg opp eller ned når den tilsynelatende tyngden endres, og sender en ring innover fra kanten.
          F[2 * i] = -0.02 * S.w[i] * S.w[i] * Math.max(-2, Math.min(2, b.ay / G)) / (1 + m.xi * 0.15);
        }
      }
    }
    S.steg(dt, F, nF);
    // Første mode i to retninger. Når de svinger i utakt, går bølgen rundt, og bryting tar toppen av store utslag.
    const q = S.q, v = S.v, i1 = 0, w = S.w[i1], a = Math.hypot(q[0], q[1]), stor = Math.hypot(a, Math.hypot(v[0], v[1]) / w), brist = Math.min(0.5 * R + 0.16, 0.95 * h);
    const br = stor / brist - 0.62; if (br > 0) { const e = Math.exp(-dt * w * Math.min(1.2, 1.6 * br * br + 0.25 * br)); for (let i = 0; i < 2 * S.ant; i++) { q[i] *= e; v[i] *= e; } }
    if (stor > 1.25 * brist) { const e = (1.25 * brist) / stor; q[0] *= e; q[1] *= e; v[0] *= e; v[1] *= e; }
    // Korte bølger bryter når flaten blir for bratt. Uten dette ville en stråle bygd opp spisse topper av bølger som i virkeligheten faller sammen.
    if (!S.stille) {
      let s2 = 0; for (let i = 1; i < S.ant; i++) { const k = this.M[i].xi / R, j = 2 * i, W = S.w[i]; s2 += this.M[i].N * k * k * (q[j] * q[j] + q[j + 1] * q[j + 1] + (v[j] * v[j] + v[j + 1] * v[j + 1]) / (W * W)); }
      const bratt = Math.sqrt(s2 / (2 * Math.PI)); this.uroBratt = bratt;
      if (bratt > BRATT) { const over = bratt / BRATT - 1, hard = Math.min(1, (2.1 * BRATT) / bratt); for (let i = 1; i < S.ant; i++) { const e = Math.pow(hard, Math.min(1, this.M[i].xi / 16)) * Math.exp(-dt * S.w[i] * Math.min(1.5, 0.22 * over)), j = 2 * i; q[j] *= e; q[j + 1] *= e; v[j] *= e; v[j + 1] *= e; } }
    }
    // Kontaktlinjen hefter i glasset, som tørr friksjon: små bølger dør på endelig tid, og i trange rør nesten med en gang.
    if (stor > 0) { const e = Math.exp(-dt * Math.min(6, (0.09 * w * (this.lag[this.nLag - 1].sig / (G * R))) / (stor + 0.012))); for (let i = 0; i < 2 * S.ant; i++) { q[i] *= e; v[i] *= e; } }
    const L = (q[0] * v[1] - q[1] * v[0]) / (w * R * R);
    this.spinn += (L * w * 2.2 - this.spinn) * (1 - Math.exp(-dt * Math.min(1, 6 * Math.abs(L)) / 1.2));
    const nu = this.lag[this.nLag - 1].nu, tau = Math.max(0.15, (0.6 * Math.min(h, 2 * R)) / Math.sqrt(nu * (Math.abs(this.spinn) + 1.5)));
    this.spinn = o.spinn ? this.spinn + (o.spinn - this.spinn) * (1 - Math.exp(-dt / 1.1)) : this.spinn * Math.exp(-dt / tau);
    // Bølgene føres med væsken rundt, og en elliptisk bølge dreier av seg selv ved stort utslag.
    const drei = (0.55 * this.spinn + 0.8 * w * L * (stor / R)) * dt;
    if (Math.abs(drei) > 1e-6 && !S.stille) for (let i = 0; i < S.ant; i++) { const m = this.M[i].m; if (!m) continue; const c = Math.cos(m * drei), s = Math.sin(m * drei), j = 2 * i, x = q[j], z = v[j]; q[j] = c * x - s * q[j + 1]; q[j + 1] = s * x + c * q[j + 1]; v[j] = c * z - s * v[j + 1]; v[j + 1] = s * z + c * v[j + 1]; }

    // Virvelen bygges opp og faller sammen med rotasjonen. Etter svinging er kjernen bred, etter en rørermagnet smal.
    const egen = Math.min(0.5 * R, (this.spinn * R) ** 2 * 0.5 / G), mal = o.virvel ?? 0;
    this.kjerne += ((mal > 0.02 ? o.kjerne ?? 0.3 * R : 0.8 * R) - this.kjerne) * (1 - Math.exp(-dt / 0.8));
    this.virvel += (Math.max(mal, egen) - this.virvel) * (1 - Math.exp(-dt / (mal > this.virvel ? 0.75 : Math.min(2.2, 0.25 + tau * 0.35)))); if (this.virvel < 1e-3 && !mal) this.virvel = 0;
    this.midt += (0.42 * Math.max(4, Math.abs(this.spinn)) + 1.3) * dt * (Math.sign(this.spinn) || 1); this.vMidt += dt * 1.7;

    if (this.nLag > 1) {
      const U = this.under; let n = 0;
      if (drives) { F.fill(0); for (let i = 0; i < U.ant && 2 * i + 1 < F.length; i++) { const m = this.M[i]; n = 2 * i + 2; if (m.m === 1) { const c = cN(m, this.lag[this.nLag - 2].R) * (1 - this.forhold[i]) * U.K[i]; F[2 * i] = -c * b.ax; F[2 * i + 1] = -c * b.az; } } }
      U.steg(dt, F, n);
      const g = Math.hypot(U.q[0], U.q[1]), lim = 0.45 * R; if (g > lim) for (let i = 0; i < 2 * U.ant; i++) { U.q[i] *= lim / g; U.v[i] *= lim / g; }
    }
    this.aktiv = !S.stille || (this.nLag > 1 && !this.under.stille) || this.virvel > 0.002 || Math.abs(this.uq) > 5e-4;
    // Bølgetoppen: der den store bølgen står høyest mot veggen nå.
    const kr = this.krone; kr.a = a; kr.fi = Math.atan2(q[1], q[0]); kr.v = a > 1e-6 ? (q[0] * v[0] + q[1] * v[1]) / a : 0; kr.bratt = (stor * w * w) / G;
  }
  private stegU(dt: number, b: Bevegelse) {
    // U-rør: væskesøylen svinger som ett legeme mellom beina, ω² = 2g/L.
    const { a, r, L } = this.u!, w = Math.sqrt((2 * G) / L), nu = this.lag[0].nu, y = Math.min(20 * w, (4 * nu) / (r * r) + Math.sqrt((nu * w) / 2) / r), n = Math.max(1, Math.ceil(dt * (w + y) * 4)), e = dt / n;
    for (let i = 0; i < n; i++) { this.uv += (-w * w * this.uq - 2 * y * this.uv - (2 * a / L) * b.ax) * e; this.uq += this.uv * e; }
    this.uq = Math.max(-0.7 * this.h, Math.min(0.7 * this.h, this.uq));
  }

  /**
   * Regn ut feltet: N × N ruter over [−FELTKANT, FELTKANT]·R med overflate, grenseflate og overflatens helning i x og z.
   * yaw: karets dreining om loddlinjen, så feltet står i karets egne akser. opp/ned: plassen over og under flaten.
   */
  skriv(yaw: number, opp: number, ned: number) {
    const { N, felt, pkt: p } = this, n = N * N;
    if (this.u) { const { a, r } = this.u; for (let i = 0; i < n; i++) { const [x] = this.rute(i), t = Math.tanh((x * (a + r)) / (0.25 * a)); felt[i * 4] = this.uq * t; felt[i * 4 + 1] = 0; } }
    else { this.sum(this.over, 0, yaw); if (this.nLag > 1) this.sum(this.under, 1, yaw, true); else for (let i = 0; i < n; i++) felt[i * 4 + 1] = 0; }
    const R = this.u ? this.u.a + this.u.r : this.R;
    // Bratte topper og flate daler: andre ordens Stokes-ledd. Virvelen legges på med langsom slingring i midten.
    const kap = this.u ? 0 : Math.min(0.5, 0.92 / R / Math.tanh(Math.max(0.3, (1.84 * this.h) / R))), V = this.virvel, k2 = this.kjerne ** 2, sl = 0.05 * R * Math.min(1, V), cx = sl * Math.cos(this.midt - yaw), cz = sl * Math.sin(this.midt - yaw);
    let sum = 0, vekt = 0;
    for (let i = 0; i < n; i++) {
      let e = felt[i * 4]; e += kap * e * e;
      if (V > 0) {
        const x = p.c[i] * p.r[i] * R - cx, z = p.s[i] * p.r[i] * R - cz, r2 = x * x + z * z, f = 1 / (1 + r2 / k2);
        // Spiralarmer: bølger som skrus ut av virvelen.
        const arm = Math.sin(2 * Math.atan2(z, x) + 5.5 * Math.log(0.3 * R + Math.sqrt(r2)) * Math.sign(this.spinn || 1) - 2 * this.midt * 1.15) * 0.05 * V * f * (1 - f) * 4;
        e += arm - V * f;
      }
      felt[i * 4] = e; const w = p.vekt[i]; sum += w * e; vekt += w;
    }
    const mid = sum / vekt; let lo = 0, hi = 0, lo2 = 0, hi2 = 0, s2 = 0; const O = Math.max(0.02, opp), D = Math.max(0.02, ned);
    // Myk grense mot randen av glasset og bunnen, så volumet på nytt.
    const klem = (e: number) => (e > 0.6 * O ? O * (0.6 + 0.4 * Math.tanh((e / O - 0.6) / 0.4)) : e < -0.6 * D ? -D * (0.6 + 0.4 * Math.tanh((-e / D - 0.6) / 0.4)) : e);
    for (let i = 0; i < n; i++) { const e = (felt[i * 4] = klem(felt[i * 4] - mid)); s2 += p.vekt[i] * e; }
    const m2 = s2 / vekt, tykk = this.nLag > 1 ? this.lag[this.nLag - 1].h : 0;
    for (let i = 0; i < n; i++) {
      const e = (felt[i * 4] -= m2), g = tykk ? (felt[i * 4 + 1] = Math.min(felt[i * 4 + 1], e + tykk * 0.92)) : 0;
      if (e < lo) lo = e; else if (e > hi) hi = e; if (g < lo2) lo2 = g; else if (g > hi2) hi2 = g;
    }
    this.topp[0] = hi; this.bunn[0] = lo; this.topp[1] = hi2; this.bunn[1] = lo2;
    // Helningen ligger ferdig i teksturen, så normalen koster ett oppslag.
    const d = N / (4 * FELTKANT * R);
    for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
      const i = z * N + x, x0 = x ? i - 1 : i, x1 = x < N - 1 ? i + 1 : i, z0 = z ? i - N : i, z1 = z < N - 1 ? i + N : i;
      felt[i * 4 + 2] = (felt[x1 * 4] - felt[x0 * 4]) * d; felt[i * 4 + 3] = (felt[z1 * 4] - felt[z0 * 4]) * d;
    }
  }
  /** Σ over modene: først radielt per orden m, så rundt. */
  private sum(S: Modesett, kanal: number, yaw: number, medOver = false) {
    const { fc, fs, felt, pkt: p } = this, n = this.N * this.N; let mm = -1;
    if (S.stille && !(medOver && !this.over.stille)) { for (let i = 0; i < n; i++) felt[i * 4 + kanal] = 0; return; }
    const brukt = new Uint8Array(this.mMaks + 1);
    for (let i = 0; i < S.ant; i++) {
      let a = S.q[2 * i], b = S.q[2 * i + 1]; if (medOver) { a += this.over.q[2 * i] * this.forhold[i]; b += this.over.q[2 * i + 1] * this.forhold[i]; }
      if (Math.abs(a) + Math.abs(b) < 3e-5) continue;
      const { m, f } = this.M[i], o = m * NR; if (!brukt[m]) { brukt[m] = 1; fc.fill(0, o, o + NR); fs.fill(0, o, o + NR); if (m > mm) mm = m; }
      const c = Math.cos(m * yaw), s = Math.sin(m * yaw), A = a * c - b * s, B = a * s + b * c;
      for (let j = 0; j < NR; j++) { fc[o + j] += A * f[j]; fs[o + j] += B * f[j]; }
    }
    for (let i = 0; i < n; i++) {
      const C = p.c[i], D = p.s[i], j = p.ri[i], t = p.rf[i]; let c = 1, s = 0, e = 0;
      for (let m = 0; m <= mm; m++) {
        if (brukt[m]) { const o = m * NR + j; e += (fc[o] + (fc[o + 1] - fc[o]) * t) * c + (fs[o] + (fs[o + 1] - fs[o]) * t) * s; }
        const x = c * C - s * D; s = c * D + s * C; c = x;
      }
      felt[i * 4 + kanal] = e;
    }
  }
  /** Utslaget (cm) i overflaten ved (x, z) i kar-akser, enheter av R. Leser siste felt. */
  ved(x: number, z: number, kanal = 0): number {
    const N = this.N, u = Math.max(0, Math.min(N - 1.001, ((x / FELTKANT + 1) / 2) * N - 0.5)), v = Math.max(0, Math.min(N - 1.001, ((z / FELTKANT + 1) / 2) * N - 0.5)), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, o = (j * N + i) * 4 + kanal, F = this.felt;
    return (F[o] * (1 - a) + F[o + 4] * a) * (1 - b) + (F[o + 4 * N] * (1 - a) + F[o + 4 * N + 4] * a) * b;
  }
  /**
   * Fukten bølgene etterlater på veggen. kontakt(fi, η): lokal høyde der flaten med utslag η møter veggen.
   * Filmen tynnes ut etter Jeffreys, √(ν d / g t); det tar skyggeleggeren seg av ut fra alder.
   */
  stegFilm(dt: number, kontakt: (fi: number, eta: number) => number) {
    const F = this.film, nu = this.lag[this.nLag - 1]?.nu ?? 0.01, liv = 14 * Math.min(6, 1 + nu * 4); let pa = false;
    if (!this.aktiv && !this.filmAktiv) return;
    this.filmHvile += dt; if (!this.aktiv && this.filmHvile < 0.06) return; const d = this.filmHvile; this.filmHvile = 0;
    for (let i = 0; i < FI; i++) {
      const fi = (i / FI) * 2 * Math.PI, y = kontakt(fi, this.aktiv ? this.ved(Math.cos(fi), Math.sin(fi)) : 0), o = i * 4;
      if (y > F[o] - 0.004) {
        const fart = Math.max(0.5, (y - F[o]) / d), t = Math.min(0.06, 0.25 * Math.pow((nu / 72) * Math.min(fart, 60), 2 / 3)); // Landau–Levich
        F[o] = y; F[o + 1] = 0; F[o + 2] = Math.max(t, F[o + 2] * 0.97); F[o + 3] = 1;
      } else { F[o + 1] += d; F[o] -= d * Math.min(0.35, 0.06 / (0.3 + F[o + 1])) * 0.6; F[o + 3] = Math.max(0, 1 - F[o + 1] / liv); if (F[o] > y + 0.05 && F[o + 3] > 0) pa = true; else if (F[o + 3] <= 0) F[o] = y; }
    }
    // Kanten er sammenhengende: overflatespenningen jevner den ut.
    let forr = F[(FI - 1) * 4]; for (let i = 0; i < FI; i++) { const o = i * 4, x = F[o], n = F[((i + 1) % FI) * 4]; if (F[o + 1] > 0) F[o] += (0.5 * (forr + n) - x) * Math.min(0.3, d * 6); forr = x; }
    this.filmAktiv = pa;
  }
  /** Uro fra røring, koking eller gass: tilfeldige små støt i flaten. styrke 0..1. */
  uro(dt: number, styrke: number) {
    if (styrke <= 0) return; const n = 30 * dt * Math.min(1.5, 0.3 + styrke), r = this.r; let k = Math.floor(n) + (r() < n % 1 ? 1 : 0);
    while (k-- > 0) { const a = r() * 6.283, d = Math.sqrt(r()) * 0.92 * this.R; this.treff(d * Math.cos(a), d * Math.sin(a), 0.05 * styrke * (0.3 + r()) * Math.min(1, this.R / 2.5) ** 2, (r() < 0.7 ? -60 : 40), Math.min(0.35 + 0.5 * r(), 0.4 * this.R)); }
  }
  /** Horisontal fart (cm/s) i verdensakser i dybden d under flaten, til fargeskyer. */
  strom(d: number): [number, number] {
    const k = 1.841 / this.R, e = Math.exp(-k * Math.max(0, d)) * 0.86 / Math.tanh(Math.max(0.2, k * this.h)), v = this.over.v; return [v[0] * e, v[1] * e];
  }
}
/** Feltet dekker litt mer enn skiven, så bilineær avlesning ved veggen er trygg. */
export const FELTKANT = 1.06;
export const FILMPUNKTER = FI;
