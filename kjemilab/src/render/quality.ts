/** Kvalitetsnivåer. Alt som koster GPU-tid er samlet her. */
import type { Steg } from './vessel/karmateriale.ts';

export type Kvalitetsvalg = 'lav' | 'middels' | 'høy' | 'ultra' | 'auto';
export type Kvalitetsniva = Exclude<Kvalitetsvalg, 'auto'>;

export interface Kvalitetsoppsett {
  /** Piksler per CSS-piksel, øvre grense, og største antall piksler totalt. */
  dpr: number; maksPiksler: number;
  msaa: number;
  steg: Steg;
  /** Kopier av bildet mellom beholdere som dekker hverandre. */
  kopier: number;
  gtao: boolean; glod: boolean; aa: 'ingen' | 'fxaa' | 'smaa';
  /** Fotonrunder per beholder før skyggekartet står stille. */
  fotoner: number; skyggerPerBilde: number;
}

export const NIVAER: Record<Kvalitetsniva, Kvalitetsoppsett> = {
  lav: { dpr: 1, maksPiksler: 1.1e6, msaa: 2, steg: { sprett: 5, ut: 5, ting: 7, flate: 5, sky: 4, felt: 32, xi: 14, prover: 1 }, kopier: 2, gtao: false, glod: true, aa: 'fxaa', fotoner: 16, skyggerPerBilde: 2 },
  middels: { dpr: 1, maksPiksler: 2.1e6, msaa: 4, steg: { sprett: 7, ut: 7, ting: 11, flate: 6, sky: 6, felt: 48, xi: 24, prover: 3 }, kopier: 4, gtao: false, glod: true, aa: 'fxaa', fotoner: 32, skyggerPerBilde: 2 },
  'høy': { dpr: 1.5, maksPiksler: 4.2e6, msaa: 4, steg: { sprett: 9, ut: 9, ting: 20, flate: 7, sky: 9, felt: 64, xi: 36, prover: 4 }, kopier: 6, gtao: true, glod: true, aa: 'smaa', fotoner: 48, skyggerPerBilde: 4 },
  ultra: { dpr: 2, maksPiksler: 8.8e6, msaa: 4, steg: { sprett: 12, ut: 12, ting: 26, flate: 9, sky: 14, felt: 96, xi: 50, prover: 5 }, kopier: 12, gtao: true, glod: true, aa: 'smaa', fotoner: 96, skyggerPerBilde: 12 },
};

/** Startgjetning for «auto»: skjermkortets navn og om det er en mobil. */
export function gjettKvalitet(gl: WebGL2RenderingContext): Kvalitetsniva {
  const e = gl.getExtension('WEBGL_debug_renderer_info'), n = String(e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)).toLowerCase();
  if (/swiftshader|llvmpipe|software/.test(n)) return 'lav';
  const mobil = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 900;
  if (mobil || /mali|adreno [1-6]\d\d|powervr/.test(n)) return 'lav';
  if (/rtx|radeon rx|rx [5-9]\d{3}|geforce gtx 1[06]|apple m\d (pro|max|ultra)|arc/.test(n)) return 'høy';
  return 'middels';
}
