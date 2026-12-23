/**
 * All lyd i laboratoriet, regnet ut fra fysikken bak: luftbobler som svinger (Minnaert), glass som ringer i sine
 * egensvingninger, turbulent gass som suser. Ingen lydfiler. Hver lyd er en ren funksjon av navn og frø.
 *
 *   const lyd = new Lyd();
 *   addEventListener('pointerdown', () => lyd.laasOpp(), { once: true });   // nettleseren krever et klikk først
 *   lyd.spill('pop', { styrke: 0.8, pan: -0.2 });
 *   lyd.sett('brenner', 'brenner1', luft * gass);                            // hvert bilde; dør ut når den ikke settes
 *   lyd.update();                                                            // hvert bilde
 */
import { slump } from './effects/felles.ts';

export type Enkeltlyd = 'drypp' | 'plask' | 'pop' | 'smell' | 'sus' | 'fres' | 'tenn' | 'gasstenn' | 'glass' | 'klirr' | 'klikk' | 'kork' | 'pulver' | 'metall' | 'skrap' | 'pip' | 'eksplosjon' | 'knus' | 'skvett' | 'sprekk' | 'blaff';
export type Sloyfelyd = 'helling' | 'bobler' | 'koking' | 'brenner' | 'flamme' | 'fresing' | 'rorer' | 'knitring' | 'gass';

// ================================================================ syntese (ren matematikk, virker også uten nettleser)

const PI2 = Math.PI * 2;
/** Andreordens filter. Kan endre frekvens underveis. */
class Filter {
  private a1 = 0; private a2 = 0; private b0 = 0; private b1 = 0; private b2 = 0; private x1 = 0; private x2 = 0; private y1 = 0; private y2 = 0;
  constructor(readonly type: 'lp' | 'hp' | 'bp', f: number, readonly sr: number, public q = 0.707) { this.f(f); }
  f(f: number) {
    const w = (PI2 * Math.min(f, this.sr * 0.45)) / this.sr, c = Math.cos(w), al = Math.sin(w) / (2 * this.q), a0 = 1 + al;
    if (this.type === 'lp') { this.b1 = (1 - c) / a0; this.b0 = this.b2 = this.b1 / 2; } else if (this.type === 'hp') { this.b1 = -(1 + c) / a0; this.b0 = this.b2 = -this.b1 / 2; } else { this.b0 = al / a0; this.b1 = 0; this.b2 = -this.b0; }
    this.a1 = (-2 * c) / a0; this.a2 = (1 - al) / a0;
  }
  k(x: number) { const y = this.b0 * x + this.b1 * this.x1 + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2; this.x2 = this.x1; this.x1 = x; this.y2 = this.y1; this.y1 = y; return y; }
}
/** Dempet svingning, lagt til fra tid t (s). Går rundt i sløyfer. */
function klang(ut: Float32Array, sr: number, t: number, f: number, tau: number, amp: number, stig = 0, rundt = false) {
  const N = ut.length, i0 = Math.floor(t * sr), n = Math.min(Math.ceil(tau * 7 * sr), rundt ? N : N - i0), an = Math.max(1, sr * 0.0004); let fase = 0;
  if (f > sr * 0.45) return;
  for (let i = 0; i < n; i++) { const s = i / sr; fase += (PI2 * f * (1 + stig * s)) / sr; ut[rundt ? (i0 + i) % N : i0 + i] += amp * Math.sin(fase) * Math.exp(-s / tau) * Math.min(1, i / an); }
}
/** Luftboble i vann med radius r mm: tonen er 3,26/r, og den stiger litt når boblen nærmer seg flaten. */
function boble(ut: Float32Array, sr: number, t: number, r: number, amp: number, rundt = false, xi = 0.1) {
  const m = r / 1000, d = 0.13 / m + 0.0072 * m ** -1.5; klang(ut, sr, t, 3.26 / m, 1 / d, amp, xi * d, rundt);
}
function bobler(ut: Float32Array, sr: number, r: () => number, perS: number, r0: number, r1: number, amp: number, potens = 1.6) {
  const n = Math.round((ut.length / sr) * perS); for (let i = 0; i < n; i++) { const q = r0 * (r1 / r0) ** (r() ** potens); boble(ut, sr, (r() * ut.length) / sr, q, amp * (q / r1) ** 0.8 * (0.15 + r() * r()), true, 0.05 + 0.12 * r()); }
}
/** Sløyfestøy: filteret kjøres en runde først, så skjøten ikke høres. */
function sus(ut: Float32Array, r: () => number, f: Filter[], amp: number, form: (u: number) => number = () => 1) {
  const N = ut.length, h = new Float32Array(N); for (let i = 0; i < N; i++) h[i] = r() * 2 - 1;
  for (let k = 0; k < 2; k++) for (let i = 0; i < N; i++) { let x = h[i]; for (const q of f) x = q.k(x); if (k) ut[i] += x * amp * form(i / N); }
}
/** Langsom, periodisk tilfeldig variasjon rundt 1. */
function vandring(r: () => number, n: number, dybde: number) { const p = Array.from({ length: n }, () => r() * 2 - 1); return (u: number) => { const x = u * n, i = Math.floor(x) % n, f = x - Math.floor(x), s = f * f * (3 - 2 * f); return 1 + dybde * (p[i] * (1 - s) + p[(i + 1) % n] * s); }; }
function klikk(ut: Float32Array, sr: number, r: () => number, t: number, f: number, amp: number, rundt = false) { klang(ut, sr, t, f, 0.0011 * (0.6 + r()), amp, 0, rundt); klang(ut, sr, t + 0.0002, f * 1.73, 0.0007, amp * 0.6, 0, rundt); }
/** Støystøt med fallende klangfarge. */
function stot(ut: Float32Array, sr: number, r: () => number, t: number, tau: number, f0: number, f1: number, amp: number, type: 'lp' | 'bp' | 'hp' = 'lp', an = 0.001, q = 0.7) {
  const F = new Filter(type, f0, sr, q), i0 = Math.floor(t * sr), n = Math.min(ut.length - i0, Math.ceil(tau * 7 * sr));
  for (let i = 0; i < n; i++) { const s = i / sr; if (i % 32 === 0) F.f(f1 + (f0 - f1) * Math.exp(-s / (tau * 0.8))); ut[i0 + i] += F.k(r() * 2 - 1) * amp * Math.exp(-s / tau) * Math.min(1, s / an); }
}
// Egensvingninger i et sylindrisk glass står som n² · …; målt på begerglass: 1 : 2,3 : 4,2 : 6,6.
const GLASS = [1, 2.32, 4.25, 6.63, 9.4];
const glassklang = (ut: Float32Array, sr: number, r: () => number, t: number, f: number, tau: number, amp: number) => GLASS.forEach((k, i) => { const g = f * k * (0.985 + 0.03 * r()); klang(ut, sr, t, g, tau / (1 + i * 0.7), (amp * (0.5 + r())) / (1 + i * 0.9)); klang(ut, sr, t, g * 1.006, (tau / (1 + i * 0.7)) * 0.9, (amp * 0.45) / (1 + i)); });

type Lager = (ut: Float32Array, sr: number, r: () => number) => void;
/** [varighet s, toppnivå, varianter, syntese] */
const ENKEL: Record<Enkeltlyd, [number, number, number, Lager]> = {
  drypp: [0.22, 0.4, 6, (u, s, r) => { klikk(u, s, r, 0.001, 5200, 0.05); const a = 1.25 + r() * 1.3; boble(u, s, 0.006 + r() * 0.01, a, 1, false, 0.16); if (r() > 0.5) boble(u, s, 0.03 + r() * 0.03, a * 0.7, 0.35, false, 0.2); }],
  plask: [0.6, 0.6, 3, (u, s, r) => { stot(u, s, r, 0, 0.05, 5200, 900, 0.5, 'bp', 0.002); for (let i = 0; i < 26; i++) boble(u, s, 0.015 + 0.28 * r() ** 1.8, 1 + 4.5 * r(), 0.45 * r()); }],
  // Lufta i røret svinger etter smellet: først et trykkstøt, så en tone som stiger når flammen løper innover.
  pop: [0.35, 1.5, 4, (u, s, r) => { const f = 620 + 160 * r(); stot(u, s, r, 0, 0.008, 9000, 1500, 1.1, 'lp', 0.0003); klang(u, s, 0.001, f, 0.035, 1.5, 16); klang(u, s, 0.001, f * 2.95, 0.018, 0.5, 14); klang(u, s, 0, 170, 0.02, 0.7, -8); }],
  smell: [1.1, 2.4, 3, (u, s, r) => { stot(u, s, r, 0, 0.022, 14000, 1100, 1.6, 'lp', 0.0002); stot(u, s, r, 0.004, 0.16, 1300, 180, 0.9); klang(u, s, 0, 96, 0.09, 1.1, -3); stot(u, s, r, 0.03, 0.3, 500, 120, 0.35); }],
  sus: [0.9, 0.35, 3, (u, s, r) => { stot(u, s, r, 0, 0.24, 520, 210, 1, 'bp', 0.07, 0.6); stot(u, s, r, 0.02, 0.2, 1700, 500, 0.35, 'bp', 0.05); }],
  fres: [1.3, 0.4, 3, (u, s, r) => { stot(u, s, r, 0, 0.34, 7500, 3800, 0.7, 'bp', 0.02, 0.5); for (let i = 0; i < 150; i++) klikk(u, s, r, 1.1 * r() ** 2.2, 2500 + 7000 * r(), 0.35 * r() * r()); }],
  tenn: [0.75, 0.5, 3, (u, s, r) => { for (let i = 0; i < 110; i++) klikk(u, s, r, 0.15 * r(), 2200 + 6000 * r(), 0.3 * r()); stot(u, s, r, 0, 0.05, 5200, 3000, 0.35, 'bp', 0.03); stot(u, s, r, 0.13, 0.13, 2600, 420, 1, 'lp', 0.02); }],
  gasstenn: [0.6, 0.5, 2, (u, s, r) => { stot(u, s, r, 0, 0.07, 800, 160, 1.4, 'lp', 0.008); klang(u, s, 0.004, 110, 0.05, 0.7, -4); stot(u, s, r, 0.05, 0.16, 1800, 700, 0.3, 'bp', 0.03); }],
  glass: [0.4, 0.45, 5, (u, s, r) => { const f = 1850 + 900 * r(); klang(u, s, 0, 210 + 40 * r(), 0.014, 0.9, -6); stot(u, s, r, 0, 0.004, 5000, 1500, 0.7, 'lp', 0.0002); glassklang(u, s, r, 0.0004, f, 0.028, 0.32); const t = 0.045 + 0.02 * r(); klang(u, s, t, 230, 0.01, 0.25); glassklang(u, s, r, t, f, 0.022, 0.1); }],
  klirr: [1.1, 0.4, 4, (u, s, r) => { const f = 2500 + 900 * r(); klikk(u, s, r, 0, 6500, 0.4); glassklang(u, s, r, 0, f, 0.19, 0.5); if (r() > 0.4) glassklang(u, s, r, 0.07 + 0.05 * r(), f * 1.02, 0.12, 0.2); }],
  klikk: [0.09, 0.35, 3, (u, s, r) => { klikk(u, s, r, 0, 2400, 0.8); klang(u, s, 0, 420, 0.004, 0.5); klikk(u, s, r, 0.011 + 0.003 * r(), 3300, 0.55); klang(u, s, 0.012, 620, 0.005, 0.4); }],
  kork: [0.16, 0.45, 3, (u, s, r) => { klang(u, s, 0.002, 480 + 120 * r(), 0.014, 1, 22); stot(u, s, r, 0, 0.007, 3000, 900, 0.4, 'lp', 0.0004); }],
  pulver: [0.55, 0.2, 3, (u, s, r) => { for (let i = 0; i < 420; i++) klikk(u, s, r, 0.48 * r(), 3000 + 7500 * r(), 0.25 * r() ** 3); stot(u, s, r, 0, 0.2, 7000, 5200, 0.14, 'bp', 0.06); }],
  // Ett tak med sandpapir eller en metallkant: korn som hopper over flaten, sterkest midt i taket.
  skrap: [0.34, 0.24, 5, (u, s, r) => { stot(u, s, r, 0, 0.09, 3100 + 900 * r(), 4600, 0.7, 'bp', 0.07, 0.8); for (let i = 0; i < 160; i++) { const t = 0.27 * r(); klikk(u, s, r, t, 2600 + 5200 * r(), 0.3 * r() * Math.sin((t / 0.27) * Math.PI)); } }],
  metall: [0.5, 0.4, 3, (u, s, r) => { const f = 900 + 300 * r(); klikk(u, s, r, 0, 3800, 0.5); for (const [k, a] of [[1, 0.7], [2.76, 0.5], [5.4, 0.35], [8.93, 0.2]]) klang(u, s, 0, f * k, 0.07 / Math.sqrt(k), a * (0.7 + 0.5 * r())); klang(u, s, 0, 190, 0.012, 0.6); }],
  // Et smell i et klasserom: trykkstøtet, brumlingen etterpå, og tidlige ekko fra benk, tak og vegger. Kort, så det blir kraftig uten å være langvarig høyt.
  eksplosjon: [1.7, 2.6, 3, (u, s, r) => { stot(u, s, r, 0, 0.009, 15000, 2600, 1.7, 'lp', 0.0002); stot(u, s, r, 0.002, 0.075, 1500, 150, 1.5); klang(u, s, 0, 74, 0.12, 1.5, -1.8); klang(u, s, 0.004, 43, 0.2, 0.7, -0.8); for (const [t, a] of [[0.0065, 0.45], [0.0113, 0.34], [0.0187, 0.26], [0.029, 0.2], [0.044, 0.13]]) stot(u, s, r, t, 0.022, 4200, 700, a, 'lp', 0.0004); stot(u, s, r, 0.03, 0.3, 360, 75, 0.7); }],
  knus: [1.7, 0.85, 4, (u, s, r) => { stot(u, s, r, 0, 0.012, 11000, 4200, 0.8, 'hp', 0.0003); for (let i = 0; i < 34; i++) { const t = i < 10 ? 0.02 * r() : 0.03 + 1.15 * r() ** 1.9, a = (0.9 - 0.62 * t) * (0.15 + 0.85 * r() * r()); klikk(u, s, r, t, 4200 + 5200 * r(), a * 0.7); glassklang(u, s, r, t, 2300 * (1 + 2.1 * r()), 0.012 + 0.075 * r() * r(), a * 0.55); } }],
  // Vann som treffer benken: tusen små klask, tettest med en gang, og noen få bobler.
  skvett: [1.5, 0.6, 4, (u, s, r) => { stot(u, s, r, 0, 0.11, 3600, 1100, 0.65, 'bp', 0.012, 0.5); for (let i = 0; i < 260; i++) { const t = 1.2 * r() ** 1.7; stot(u, s, r, t, 0.0015 + 0.004 * r(), 2600 + 4200 * r(), 900, 0.75 * r() ** 2 * (1 - 0.6 * t), 'bp', 0.0003, 0.8); } for (let i = 0; i < 16; i++) boble(u, s, 0.03 + 0.9 * r(), 1 + 2.5 * r(), 0.12 * r()); }],
  sprekk: [0.45, 0.6, 3, (u, s, r) => { klikk(u, s, r, 0, 4300, 1); glassklang(u, s, r, 0, 1700 + 500 * r(), 0.018, 0.5); klang(u, s, 0, 310, 0.008, 0.5, -8); if (r() > 0.3) { klikk(u, s, r, 0.05 + 0.06 * r(), 5200, 0.45); glassklang(u, s, r, 0.055 + 0.06 * r(), 2600, 0.012, 0.15); } }],
  // Flamme som slår opp: lufta rives med, dypt og flagrende.
  blaff: [1.9, 1.1, 3, (u, s, r) => { stot(u, s, r, 0, 0.36, 620, 190, 1.4, 'lp', 0.09); stot(u, s, r, 0.02, 0.24, 2600, 800, 0.32, 'bp', 0.07, 0.5); klang(u, s, 0.01, 58, 0.2, 0.7, -0.6); const v = vandring(r, 26, 0.45); for (let i = 0; i < u.length; i++) u[i] *= v(i / u.length); }],
  pip: [0.13, 0.22, 1, (u, s) => { for (let i = 0; i < u.length; i++) { const t = i / s, e = Math.min(1, t / 0.004) * Math.min(1, Math.max(0, 0.11 - t) / 0.006); u[i] = e * (Math.sin(PI2 * 2093 * t) + 0.25 * Math.sin(PI2 * 6279 * t)); } }],
};
const SLOYFE: Record<Sloyfelyd, [number, number, Lager]> = {
  helling: [5, 0.42, (u, s, r) => { bobler(u, s, r, 330, 0.7, 6.5, 0.8, 1.5); sus(u, r, [new Filter('bp', 2600, s, 0.5)], 0.12, vandring(r, 40, 0.7)); sus(u, r, [new Filter('bp', 640, s, 0.8)], 0.12, vandring(r, 28, 0.8)); }],
  bobler: [6, 0.26, (u, s, r) => { bobler(u, s, r, 42, 0.7, 2.6, 1, 1.3); bobler(u, s, r, 240, 0.32, 0.8, 0.16, 1.2); }],
  koking: [6, 0.42, (u, s, r) => { bobler(u, s, r, 95, 1.8, 11, 0.85, 1.1); bobler(u, s, r, 170, 0.6, 2, 0.12); sus(u, r, [new Filter('lp', 240, s), new Filter('hp', 60, s)], 1.7, vandring(r, 54, 0.75)); }],
  brenner: [5, 0.4, (u, s, r) => { sus(u, r, [new Filter('bp', 330, s, 0.6), new Filter('hp', 90, s)], 1.1, vandring(r, 70, 0.3)); sus(u, r, [new Filter('bp', 1100, s, 0.5)], 0.34, vandring(r, 90, 0.35)); sus(u, r, [new Filter('bp', 4200, s, 0.5)], 0.11, vandring(r, 60, 0.3)); }],
  flamme: [6, 0.16, (u, s, r) => { sus(u, r, [new Filter('lp', 170, s), new Filter('hp', 45, s)], 1, vandring(r, 66, 0.95)); sus(u, r, [new Filter('bp', 900, s, 0.5)], 0.05, vandring(r, 40, 0.9)); }],
  fresing: [5, 0.32, (u, s, r) => { sus(u, r, [new Filter('hp', 3600, s), new Filter('lp', 9500, s)], 0.4, vandring(r, 60, 0.6)); const n = 2600; for (let i = 0; i < n; i++) klikk(u, s, r, (r() * u.length) / s, 2200 + 7500 * r(), 0.42 * r() ** 3, true); }],
  rorer: [4, 0.12, (u, s, r) => { for (let i = 0; i < u.length; i++) { const t = i / s; u[i] += 0.5 * Math.sin(PI2 * 100 * t) + 0.22 * Math.sin(PI2 * 200 * t + 1) + 0.1 * Math.sin(PI2 * 300 * t + 2); } for (let i = 0; i < 48; i++) klang(u, s, (i / 48) * 4 + 0.002 * r(), 1900 + 200 * r(), 0.004, 0.32 * (0.6 + 0.6 * r()), 0, true); sus(u, r, [new Filter('bp', 520, s, 0.7)], 0.35, vandring(r, 48, 0.4)); }],
  knitring: [7, 0.4, (u, s, r) => { for (let i = 0; i < 70; i++) { const t = r() * 7, a = r() ** 3; klikk(u, s, r, t, 1400 + 4500 * r(), a, true); if (a > 0.4) klang(u, s, t, 500 + 500 * r(), 0.004, a * 0.7, 0, true); } sus(u, r, [new Filter('lp', 260, s)], 0.14, vandring(r, 60, 0.9)); }],
  gass: [5, 0.22, (u, s, r) => { sus(u, r, [new Filter('bp', 5200, s, 0.6)], 0.8, vandring(r, 30, 0.15)); sus(u, r, [new Filter('bp', 1500, s, 0.7)], 0.2, vandring(r, 30, 0.2)); }],
};
export const ENKELTLYDER = Object.keys(ENKEL) as Enkeltlyd[]; export const SLOYFELYDER = Object.keys(SLOYFE) as Sloyfelyd[];

function normer(u: Float32Array, nivaa: number, sloyfe: boolean) {
  let m = 0, e = 0; for (const x of u) { m = Math.max(m, Math.abs(x)); e += x * x; }
  // Sløyfer normeres etter energi (jevn styrke), enkeltlyder etter topp.
  const k = sloyfe ? Math.min((nivaa * 0.32) / Math.sqrt(e / u.length || 1), 0.95 / (m || 1)) : nivaa / (m || 1); for (let i = 0; i < u.length; i++) u[i] *= k;
  if (!sloyfe) { const n = Math.min(u.length, 400); for (let i = 0; i < n; i++) u[u.length - 1 - i] *= i / n; } return u;
}
/** Regn ut en lyd som rådata. Nivået er relativt: 1 er høyt, og smell går over. */
export function syntetiser(navn: Enkeltlyd | Sloyfelyd, sr = 44100, variant = 0): Float32Array {
  const e = ENKEL[navn as Enkeltlyd], l = SLOYFE[navn as Sloyfelyd], u = new Float32Array(Math.round((e ? e[0] : l[0]) * sr)); let h = 7; for (const c of navn) h = (h * 31 + c.charCodeAt(0)) | 0;
  (e ? e[3] : l[2])(u, sr, slump(Math.abs(h) + variant * 101)); return normer(u, e ? e[1] : l[1], !e);
}

// ================================================================ avspilling

export interface LydValg { /** 0..1 */ styrke?: number; /** −1 venstre … 1 høyre */ pan?: number; /** Tonehøyde, 1 = normalt. Små bobler > 1. */ hoyde?: number;
  /** Luftsøylens resonans i Hz: et glass som fylles går fra ca. 500 til 1500. */ resonans?: number }
interface Stemme { k: AudioBufferSourceNode; g: GainNode; p: StereoPannerNode; f: BiquadFilterNode; sett: number; navn: Sloyfelyd }
/** Navn fra WorldEvent {type:'lyd'} som heter noe annet her. */
const ALIAS: Record<string, Enkeltlyd> = { sett: 'glass', bryter: 'klikk', puff: 'sus', tennstikk: 'tenn' };

export class Lyd {
  ctx: BaseAudioContext | null = null;
  private ut!: GainNode; private inn!: GainNode; private rom!: GainNode; private paa_ = true; private volum_ = 0.6; private buf = new Map<string, AudioBuffer>(); private stemmer = new Map<string, Stemme>(); private r = slump(3); private runde = 0; private sist = new Map<string, number>();
  /** Gi en OfflineAudioContext for å spille inn lydspor til video. Ellers lages en vanlig ved første klikk. */
  constructor(ctx?: BaseAudioContext) { if (ctx) this.koble(ctx); }
  private koble(ctx: BaseAudioContext) {
    this.ctx = ctx; // Myk klipping i stedet for kompressor: den løfter svake lyder og demper smell, stikk motsatt av virkeligheten.
    const lim = ctx.createWaveShaper(), kurve = new Float32Array(1025); for (let i = 0; i < 1025; i++) kurve[i] = Math.tanh((i / 512 - 1) * 3) / 3; lim.curve = kurve; const for_ = ctx.createGain(); for_.gain.value = 1 / 3; for_.connect(lim);
    this.ut = ctx.createGain(); this.ut.gain.value = this.maal; this.inn = ctx.createGain(); this.rom = ctx.createGain(); this.rom.gain.value = 0.16;
    // Etterklang i et klasserom med harde flater: ca. 0,6 s, dempet i diskanten.
    const N = Math.round(ctx.sampleRate * 0.7), ir = ctx.createBuffer(2, N, ctx.sampleRate), r = slump(88);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let l = 0; for (let i = 0; i < N; i++) { const t = i / ctx.sampleRate; l += (r() * 2 - 1 - l) * (0.2 + 0.6 * Math.exp(-t * 9)); d[i] = t < 0.006 ? 0 : l * Math.exp(-t * 10.5); } }
    const kl = ctx.createConvolver(); kl.buffer = ir; this.inn.connect(for_); this.inn.connect(this.rom); this.rom.connect(kl); kl.connect(for_); lim.connect(this.ut); this.ut.connect(ctx.destination);
  }
  private get maal() { return this.paa_ ? 2.4 * this.volum_ * this.volum_ : 0; }
  /** Kall fra et brukerklikk. */
  async laasOpp() { if (!this.ctx) { const C = globalThis.AudioContext; if (!C) return; this.koble(new C()); } const c = this.ctx as AudioContext; if (c.state === 'suspended' && c.resume) await c.resume(); }
  get paa() { return this.paa_; } set paa(v: boolean) { this.paa_ = v; this.nivaa(); }
  /** 0..1 */
  get volum() { return this.volum_; } set volum(v: number) { this.volum_ = Math.max(0, Math.min(1, v)); this.nivaa(); }
  private nivaa() { if (this.ctx) this.ut.gain.setTargetAtTime(this.maal, this.ctx.currentTime, 0.04); }
  private buffer(navn: Enkeltlyd | Sloyfelyd, v: number) { const n = navn + v; let b = this.buf.get(n); if (!b) { const c = this.ctx!, d = syntetiser(navn, c.sampleRate, v); b = c.createBuffer(1, d.length, c.sampleRate); b.getChannelData(0).set(d); this.buf.set(n, b); } return b; }

  /** Enkeltlyd nå, eller ved `naar` (kontekstens klokke). */
  spill(navn: string, o: LydValg & { naar?: number } = {}) {
    const c = this.ctx, n = (ALIAS[navn] ?? navn) as Enkeltlyd, e = ENKEL[n]; if (!c || !e || (!this.paa_ && !o.naar)) return; const t = o.naar ?? c.currentTime;
    if (t - (this.sist.get(n) ?? -1) < 0.03) return; this.sist.set(n, t); // to like lyder samtidig gir bare kamfilter
    const k = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner(); k.buffer = this.buffer(n, Math.floor(this.r() * e[2])); k.playbackRate.value = (o.hoyde ?? 1) * (n === 'pip' ? 1 : 0.95 + 0.1 * this.r());
    g.gain.value = Math.max(0, Math.min(1.5, o.styrke ?? 1)); p.pan.value = Math.max(-1, Math.min(1, o.pan ?? 0)) * 0.7; k.connect(g).connect(p).connect(this.inn); k.start(t); k.onended = () => p.disconnect();
  }
  /** Vedvarende lyd for objektet `nokkel`. Kall hvert bilde så lenge den varer. */
  sett(navn: Sloyfelyd, nokkel: string, styrke: number, o: LydValg = {}) {
    const c = this.ctx; if (!c) return; const id = navn + '|' + nokkel; let s = this.stemmer.get(id);
    if (!s) {
      if (styrke < 0.004 || !this.paa_) return; const k = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner(), f = c.createBiquadFilter(); k.buffer = this.buffer(navn, 0); k.loop = true; g.gain.value = 0; f.type = 'peaking'; f.Q.value = 2.2; f.frequency.value = 900; f.gain.value = 0;
      k.connect(f).connect(g).connect(p).connect(this.inn); k.start(c.currentTime, this.r() * k.buffer.duration); this.stemmer.set(id, (s = { k, g, p, f, sett: 0, navn }));
    }
    s.sett = this.runde; const t = c.currentTime; s.g.gain.setTargetAtTime(Math.max(0, Math.min(1.5, styrke)), t, 0.05); s.p.pan.setTargetAtTime(Math.max(-1, Math.min(1, o.pan ?? 0)) * 0.7, t, 0.08); s.k.playbackRate.setTargetAtTime(o.hoyde ?? 1, t, 0.08);
    if (o.resonans) { s.f.frequency.setTargetAtTime(o.resonans, t, 0.08); s.f.gain.setTargetAtTime(13, t, 0.05); }
  }
  /** Hvert bilde, etter alle kall til sett(). Lyder som ikke ble satt, dør ut. */
  update() {
    const c = this.ctx; if (!c) return;
    for (const [id, s] of this.stemmer) if (s.sett < this.runde) { s.g.gain.setTargetAtTime(0, c.currentTime, 0.07); s.k.stop(c.currentTime + 0.5); s.k.onended = () => s.p.disconnect(); this.stemmer.delete(id); }
    this.runde++;
  }
  /** Resonansen i lufta over væsken i et glass: høyde til kanten og radius i meter. */
  static resonans(luft: number, radius: number) { return 343 / (4 * (Math.max(0.005, luft) + 0.61 * radius)); }
  dispose() { for (const s of this.stemmer.values()) s.k.stop(); this.stemmer.clear(); this.buf.clear(); const c = this.ctx as AudioContext | null; if (c && typeof c.close === 'function') void c.close(); this.ctx = null; }
}

// ================================================================ lydspor til video

export interface Lydhendelse { t: number; lyd: Enkeltlyd | Sloyfelyd; styrke?: number; /** Bare sløyfer: varighet i sekunder. */ varer?: number; hoyde?: number }
/** Bland hendelser til ett monospor uten nettleser, f.eks. når en video er tegnet bilde for bilde. */
export function lydspor(hendelser: readonly Lydhendelse[], varighet: number, sr = 44100): Float32Array {
  const ut = new Float32Array(Math.ceil(varighet * sr)); let v = 0;
  for (const h of hendelser) {
    const e = ENKEL[h.lyd as Enkeltlyd], b = syntetiser(h.lyd, sr, e ? v++ % e[2] : 0), i0 = Math.max(0, Math.round(h.t * sr)), a = h.styrke ?? 1, f = h.hoyde ?? 1, n = e ? Math.floor(b.length / f) : Math.round((h.varer ?? 1) * sr);
    for (let i = 0; i < n && i0 + i < ut.length; i++) { const kant = e ? 1 : Math.min(1, i / (sr * 0.08), (n - i) / (sr * 0.12)); ut[i0 + i] += b[Math.floor(i * f) % b.length] * a * kant; }
  }
  for (let i = 0; i < ut.length; i++) ut[i] = Math.tanh(ut[i] * 1.1); return ut;
}
/** Monospor som WAV-fil, 16 bit. */
export function wav(d: Float32Array, sr = 44100): Uint8Array<ArrayBuffer> {
  const b = new ArrayBuffer(44 + d.length * 2), v = new DataView(b), s = (o: number, t: string) => { for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); };
  s(0, 'RIFF'); v.setUint32(4, 36 + d.length * 2, true); s(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); s(36, 'data'); v.setUint32(40, d.length * 2, true);
  for (let i = 0; i < d.length; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, d[i])) * 32767, true); return new Uint8Array(b);
}
