/** Små hjelpere som oppførselen til utstyret deler. */
import type { Avlesning } from '../lab/types.ts';
import type { Kontekst, Rigg, Tilstand } from './equipment.ts';

export type Oppdater = (s: Tilstand, a: Avlesning | null, dt: number, k: Kontekst) => void;
export type Oppforsel = (r: Rigg, s: Tilstand) => Oppdater;

export const klem = (x: number, a = 0, b = 1): number => Math.min(b, Math.max(a, x));
export const tall = (x: unknown, ellers = 0): number => (typeof x === 'number' && Number.isFinite(x) ? x : ellers);
export const G = Math.PI / 180;
export const nb = (x: number, d: number): string => x.toFixed(d).replace('.', ',').replace('-', '−');
/** Glatter mot målet med tidskonstant T. dt = 0 hopper rett dit. */
export const mot = (v: number, m: number, dt: number, T: number): number => (dt <= 0 ? m : v + (m - v) * (1 - Math.exp(-dt / T)));
export const glatt = (a: number, b: number, x: number): number => { const t = klem((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** Ringmerket på en pipette er 0,4 mm høyt i modellen, og det blir borte på en armlengdes avstand. Her er det 1 mm. */
export function ringmerke(r: Rigg): void {
  for (const m of r.medMat('merkestrek')) { m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox!, k = 2.5; m.position.y += m.scale.y * ((b.min.y + b.max.y) / 2) * (1 - k); m.scale.y *= k; m.updateMatrix(); }
}
/** Fast tilfeldig tall 0..1 for indeks i. */
export const slump = (i: number): number => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };

/** Tallet i en størrelse: '2,2k' → 2200, '4.5 V' → 4,5, '1000 µF' → 1000, 0.5 → 0,5. */
export function storrelsestall(s: unknown, ellers: number): number {
  if (typeof s === 'number') return s;
  const m = /(\d+(?:[.,]\d+)?)\s*([kKM])?(\d)?/.exec(String(s ?? '')); if (!m) return ellers;
  const v = parseFloat(m[1].replace(',', '.') + (m[3] && !/[.,]/.test(m[1]) ? '.' + m[3] : '')); return v * (m[2] ? (m[2] === 'M' ? 1e6 : 1e3) : 1);
}
/** 2200 → «2,2 kΩ». */
export const ohmtekst = (R: number): string => (R >= 1e6 ? `${+(R / 1e6).toPrecision(3)} MΩ` : R >= 1e3 ? `${+(R / 1e3).toPrecision(3)} kΩ` : `${+R.toPrecision(3)} Ω`).replace('.', ',');
