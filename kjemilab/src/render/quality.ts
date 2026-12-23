/** Kvalitetsnivåer. Alt som koster GPU-tid er samlet her. Nivået kan byttes mens appen går, uten at noe kompileres på nytt. */
import type { Steg } from './vessel/karmateriale.ts';

export type Kvalitetsniva = 'enklest' | 'lav' | 'middels' | 'høy' | 'ultra';
/** «enklest» velges bare av «auto» (og med ?kvalitet=enklest til prøving). */
export type Kvalitetsvalg = Kvalitetsniva | 'auto';

export interface Kvalitetsoppsett {
  /** Piksler per CSS-piksel, øvre grense, og største antall piksler totalt. */
  dpr: number; maksPiksler: number;
  msaa: number;
  steg: Steg;
  /** Kopier av bildet mellom beholdere som dekker hverandre. */
  kopier: number;
  gtao: boolean; glod: boolean; dof: boolean; aa: 'ingen' | 'fxaa' | 'smaa';
  /** Fotonrunder per beholder før skyggekartet står stille. */
  fotoner: number; skyggerPerBilde: number;
  /** Gjenstandene speiles i benkeplaten (tegner dem én gang til i halv oppløsning). */
  speil: boolean;
  /** Retninger lyset på benken summeres over, per bilde og del. Hver retning tegner alt på benken én gang mens noe flytter seg. */
  skyggeretninger: number;
  /** Omtrentlig GPU-tid per bilde i forhold til «middels». Brukes til å velge hvor langt ned «auto» må. */
  kost: number;
}

export const NIVAER: Record<Kvalitetsniva, Kvalitetsoppsett> = {
  enklest: { dpr: 1, maksPiksler: 0.65e6, msaa: 2, steg: { sprett: 5, ut: 4, ting: 5, flate: 4, sky: 3, felt: 32, xi: 14, prover: 1 }, kopier: 2, gtao: false, glod: false, dof: false, aa: 'fxaa', fotoner: 12, skyggerPerBilde: 1, speil: false, skyggeretninger: 2, kost: 0.17 },
  lav: { dpr: 1, maksPiksler: 1.1e6, msaa: 2, steg: { sprett: 5, ut: 5, ting: 7, flate: 5, sky: 4, felt: 32, xi: 14, prover: 1 }, kopier: 2, gtao: false, glod: true, dof: false, aa: 'fxaa', fotoner: 16, skyggerPerBilde: 2, speil: true, skyggeretninger: 3, kost: 0.42 },
  middels: { dpr: 1, maksPiksler: 2.1e6, msaa: 4, steg: { sprett: 7, ut: 7, ting: 11, flate: 6, sky: 6, felt: 48, xi: 24, prover: 3 }, kopier: 4, gtao: false, glod: true, dof: true, aa: 'fxaa', fotoner: 32, skyggerPerBilde: 2, speil: true, skyggeretninger: 5, kost: 1 },
  'høy': { dpr: 1.5, maksPiksler: 4.2e6, msaa: 4, steg: { sprett: 9, ut: 9, ting: 20, flate: 7, sky: 9, felt: 64, xi: 36, prover: 4 }, kopier: 6, gtao: true, glod: true, dof: true, aa: 'smaa', fotoner: 48, skyggerPerBilde: 4, speil: true, skyggeretninger: 8, kost: 2.3 },
  ultra: { dpr: 2, maksPiksler: 8.8e6, msaa: 4, steg: { sprett: 12, ut: 12, ting: 26, flate: 9, sky: 14, felt: 96, xi: 50, prover: 5 }, kopier: 12, gtao: true, glod: true, dof: true, aa: 'smaa', fotoner: 96, skyggerPerBilde: 12, speil: true, skyggeretninger: 12, kost: 5 },
};

/** Tegner prosessoren bildet? Da finnes ikke noe skjermkort å spare for kompilering underveis. */
export function erProgramvare(gl: WebGL2RenderingContext): boolean {
  const e = gl.getExtension('WEBGL_debug_renderer_info'); return /swiftshader|llvmpipe|software|basic render/i.test(String(e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)));
}

/** Startgjetning for «auto»: skjermkortets navn og om det er en mobil. Regulatoren retter den opp etter hvert. */
export function gjettKvalitet(gl: WebGL2RenderingContext): Kvalitetsniva {
  const e = gl.getExtension('WEBGL_debug_renderer_info'), n = String(e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)).toLowerCase();
  if (/swiftshader|llvmpipe|software|basic render/.test(n)) return 'enklest';
  const mobil = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 900;
  if (mobil || /mali|adreno [1-6]\d\d|powervr/.test(n)) return 'lav';
  if (/rtx|radeon rx|rx [5-9]\d{3}|geforce gtx 1[06]|apple m\d (pro|max|ultra)|arc\W+a\d/.test(n)) return 'høy';
  if (/apple m\d|iris|radeon (pro|vega|\d{3}m)/.test(n)) return 'middels';
  if (/uhd|hd graphics|intel|radeon\(tm\) graphics|geforce (gt|mx|9\d\dm)/.test(n)) return 'lav'; // vanlig skole-PC
  return 'middels';
}
