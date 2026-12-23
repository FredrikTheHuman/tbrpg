/** Spektrum → farge. Beer–Lambert over 380–730 nm, CIE 1931 2°, D65, lineær sRGB. */
import type { Band, RGB } from './types.ts';

const L0 = 380, DL = 10, N = 36;
export const LAMBDA: readonly number[] = Array.from({ length: N }, (_, i) => L0 + i * DL);

/** D65, relativ spektralfordeling, 380–730 nm per 10 nm (CIE). */
const D65 = [
  49.98, 54.65, 82.75, 91.49, 93.43, 86.68, 104.86, 117.01, 117.81, 114.86, 115.92, 108.81,
  109.35, 107.80, 104.79, 107.69, 104.41, 104.05, 100.00, 96.33, 95.79, 88.69, 90.01, 89.60,
  87.70, 83.29, 83.70, 80.03, 80.21, 82.28, 78.28, 69.72, 71.61, 74.35, 61.60, 69.89,
];

const g = (x: number, m: number, a: number, b: number) => { const t = (x - m) * (x < m ? a : b); return Math.exp(-0.5 * t * t); };
/** Wyman, Sloan & Shirley 2013: analytisk tilnærming til CIE 1931 2°. */
const cx = (l: number) => 0.362 * g(l, 442.0, 0.0624, 0.0374) + 1.056 * g(l, 599.8, 0.0264, 0.0323) - 0.065 * g(l, 501.1, 0.0490, 0.0382);
const cy = (l: number) => 0.821 * g(l, 568.8, 0.0213, 0.0247) + 0.286 * g(l, 530.9, 0.0613, 0.0322);
const cz = (l: number) => 1.217 * g(l, 437.0, 0.0845, 0.0278) + 0.681 * g(l, 459.0, 0.0385, 0.0725);

const M_XYZ_RGB = [3.2404542, -1.5371385, -0.4985314, -0.9692660, 1.8760108, 0.0415560, 0.0556434, -0.2040259, 1.0572252];

/** Vekter: lineær sRGB = Σ W[i] · T(λi), normalisert slik at T = 1 gir (1,1,1). */
const W: RGB[] = (() => {
  const raw = LAMBDA.map((l, i) => {
    const s = D65[i], X = s * cx(l), Y = s * cy(l), Z = s * cz(l);
    return [0, 1, 2].map((k) => M_XYZ_RGB[3 * k] * X + M_XYZ_RGB[3 * k + 1] * Y + M_XYZ_RGB[3 * k + 2] * Z) as RGB;
  });
  const sum = [0, 1, 2].map((k) => raw.reduce((a, w) => a + w[k], 0));
  return raw.map((w) => [w[0] / sum[0], w[1] / sum[1], w[2] / sum[2]] as RGB);
})();

/** Molar absorptivitet ved bølgelengde l (nm). Gauss i energi (cm⁻¹), slik ekte bånd er. */
export function epsAt(bands: readonly Band[], l: number): number {
  let e = 0;
  for (const b of bands) {
    const nu = 1e7 / l, nu0 = 1e7 / b.nm;
    const w = Math.abs(1e7 / (b.nm - b.fwhm / 2) - 1e7 / (b.nm + b.fwhm / 2));
    const t = (nu - nu0) / w;
    e += b.eps * Math.exp(-2.772588722 * t * t);
  }
  return e;
}

/** Dekadisk absorbans per cm ved hver LAMBDA for en liste av (spektrum, konsentrasjon mol/L). */
export function absorbanceSpectrum(parts: { bands: readonly Band[]; c: number }[]): Float64Array {
  const A = new Float64Array(N);
  for (const p of parts) if (p.c > 0) for (let i = 0; i < N; i++) A[i] += p.c * epsAt(p.bands, LAMBDA[i]);
  return A;
}

/** Transmittert farge (lineær sRGB, klippet til ≥ 0) gjennom `cm` av væsken. */
export function transmittedRGB(A: ArrayLike<number>, cm: number): RGB {
  const out: RGB = [0, 0, 0];
  for (let i = 0; i < N; i++) {
    const T = Math.pow(10, -A[i] * cm);
    out[0] += W[i][0] * T; out[1] += W[i][1] * T; out[2] += W[i][2] * T;
  }
  // Rene spektralfarger ligger utenfor sRGB. Metningen presses mykt sammen mot randen med uendret kulør, så fortynning alltid synes.
  const mx = Math.max(out[0], out[1], out[2]), d = (mx - Math.min(out[0], out[1], out[2])) / mx;
  if (!(mx > 0)) return [0, 0, 0];
  let f = 1;
  if (d > 0.8) { const t = (d - 0.8) / 0.2; f = (0.8 + (0.2 * t) / Math.pow(1 + Math.pow(t, 3), 1 / 3)) / d; }
  return navngittKulor(out.map((v) => Math.min(1, mx - f * (mx - v))) as RGB);
}

/**
 * sRGB-cyan svarer til 491 nm. Lys på begge sider av den (500 nm, 485 nm) kaller øyet grønt og blått, men i sRGB havner begge
 * nesten på cyan: kobbersulfat blir turkis og nøytral bromtymolblått blågrønn. Kulørene spres derfor ut fra 178°, og
 * lys purpur mellom 285° og 340° dras litt mot rosa (mørk purpur kaller vi fiolett). Lysstyrke og metning er uendret, og rekkefølgen på kulørene bevares.
 */
const KULOR: [number, number][] = [[0, 0], [100, 100], [130, 126], [150, 143], [160, 150], [174, 152], [179, 170], [183, 194], [192, 203], [205, 212], [225, 228], [245, 245], [285, 285], [303, 314.5], [318, 324.5], [340, 340], [360, 360]];
function navngittKulor(c: RGB): RGB {
  const s = c.map((v) => linearToSrgb(Math.max(0, v))), x = Math.max(...s), n = Math.min(...s), d = x - n;
  if (d < 1e-5) return c;
  const h = ((x === s[0] ? (s[1] - s[2]) / d : x === s[1] ? (s[2] - s[0]) / d + 2 : (s[0] - s[1]) / d + 4) * 60 + 360) % 360;
  let i = 1; while (KULOR[i][0] < h) i++;
  const [h0, v0] = KULOR[i - 1], [h1, v1] = KULOR[i];
  let g = v0 + ((v1 - v0) * (h - h0)) / (h1 - h0);
  if (h > 285 && h < 340) g = h + (g - h) * Math.max(0, Math.min(1, (x - 0.88) / 0.12));
  if (Math.abs(g - h) < 1e-6) return c;
  const kanal = (k: number) => { const q = (k + g / 60) % 6; return srgbToLinear(x - d * Math.max(0, Math.min(q, 4 - q, 1))); };
  return [kanal(5), kanal(3), kanal(1)];
}

/**
 * Effektive absorpsjonskoeffisienter per cm i lineær sRGB, eksakte ved veilengden `cm`
 * (beholderens typiske diameter). Gulvet hindrer uendelige koeffisienter for mettede farger.
 */
export function sigmaRGB(A: ArrayLike<number>, cm: number): RGB {
  const t = transmittedRGB(A, cm);
  return t.map((v) => -Math.log(Math.max(v, 1e-4)) / cm) as RGB;
}

export const srgbToLinear = (v: number) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
export const linearToSrgb = (v: number) => (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055);
export function hexToLinear(hex: string): RGB {
  const n = parseInt(hex.replace('#', ''), 16);
  return [srgbToLinear(((n >> 16) & 255) / 255), srgbToLinear(((n >> 8) & 255) / 255), srgbToLinear((n & 255) / 255)];
}
export function linearToHex(c: RGB): string {
  return '#' + c.map((v) => Math.round(255 * Math.max(0, Math.min(1, linearToSrgb(v)))).toString(16).padStart(2, '0')).join('');
}
