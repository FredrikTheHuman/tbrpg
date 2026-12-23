/** Hva et øye kan se i et glass. Alle meldinger om farge og bunnfall bruker grensene her, så loggen aldri sier noe som ikke synes. */
import { transmittedRGB } from './spectra.ts';
import type { RGB } from './types.ts';

/** Mindre væske enn dette (L) er en hinne eller dugg, ikke en løsning man kan se fargen på. En dråpe er 0,03–0,05 mL. */
export const MINSTE_VAESKE = 1e-5;
/** Lengden (cm) man ser gjennom V liter væske. Omtrent like dypt som bredt: 3 mL i et reagensrør gir 1,4 cm, 100 mL i et begerglass 4,6 cm. */
export const synsvei = (V: number): number => Math.min(5, Math.cbrt(V * 1000));

/** Farge: under 20 % svekking av både rødt, grønt og blått kaller vi løsningen fargeløs (absorbans ca. 0,1 gjennom glasset). */
export const GJENNOM = 0.8;
export function fargeSees(A: ArrayLike<number>, cm: number): boolean {
  let topp = 0; for (let k = 0; k < A.length; k++) if (A[k] > topp) topp = A[k];
  return topp * cm > 0.07 && Math.min(...transmittedRGB(A, cm)) < GJENNOM; // under 0,07 slipper 85 % av alt lys gjennom, og da er svaret gitt
}

/**
 * Redusert spredning (cm²) fra korn med flate A: projisert flate A/4, Q ≈ 2 og foroverrettet spredning gir 0,15 · A. Mørke korn stopper også lyset
 * som ellers ville blitt spredt framover.
 */
export const spredeflate = (farge: RGB, A: number): number => (0.15 + 0.12 * (1 - Math.max(farge[0], farge[1], farge[2]))) * A;
/**
 * Grumsethet: spredning per cm ganger synsveien. Under UKLAR er væsken klar for øyet. 0,02 svarer til rundt 4 NTU i et begerglass eller 3 mg/L av et
 * vanlig bunnfall. Under TETT ser man at væsken er blitt uklar, men ikke noe bunnfall.
 */
export const UKLAR = 0.02, TETT = 0.1;
/** Så mange gram krystaller må det til før de synes: ti korn på 0,2 mm. */
export const MINSTE_KRYSTALL = 1e-4;
