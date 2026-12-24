/**
 * Kjøleren i et destillasjonsoppsett: allongen (det bøyde glassrøret) som leder destillatet ned i forlaget, og den ekstra klemma som
 * bærer kjøleren. Alt i meter og i kjølerens egne koordinater: aksen er y, dryppspissen er i origo.
 */
import type { LabObject, Vec3 } from './types.ts';

/** Så mye kjøleren er vippet i sidearmen: 15° under vannrett. */
export const KJOLERTILT = (75 * Math.PI) / 180;
/** `ned` er retningen rett ned når kjøleren sitter i sidearmen. */
export const ALLONGE = { /** Der den tar rundt slipet på kjøleren. */ topp: 0.047, rett: 0.012, R: 0.02, min: 0.015, maks: 0.09, ned: [-Math.sin(KJOLERTILT), -Math.cos(KJOLERTILT), 0] as Vec3 };
/** Bøyen: fra loddrett ned langs kjøleren til rett ned i rommet. */
export function allongebue(t: number): Vec3 { const v = t * KJOLERTILT, { R, rett } = ALLONGE; return [-R * (1 - Math.cos(v)), -rett - R * Math.sin(v), 0]; }
/** Enden av allongen når den rette delen er L lang. */
export const allongeende = (L: number): Vec3 => { const b = allongebue(1), n = ALLONGE.ned; return [b[0] + n[0] * L, b[1] + n[1] * L, 0]; };
/** Så mye lavere enn dryppspissen enden er. */
const fall = (L: number): number => { const e = allongeende(L); return -e[0] * Math.sin(KJOLERTILT) - e[1] * Math.cos(KJOLERTILT); };

/**
 * Lengden på den rette delen, så enden rekker litt ned i åpningen på forlaget. `topp` er kanten av glasset som skal stå under, m over
 * benken. En allonge som alt sitter på, blir ikke lengre når forlaget byttes. null: det er ikke plass, eller kjøleren står ikke i sidearmen.
 */
export function allongelengde(o: LabObject, y: number, topp: number): number | null {
  if (!iSidearm(o)) return null; const { min, maks } = ALLONGE, vil = y - (topp - 0.012) - fall(0);
  return vil < min - 0.014 ? null : Math.min((o.state.allonge as number) ?? maks, Math.max(min, vil));
}
export const iSidearm = (o: LabObject): boolean => o.type === 'liebigkjoler' && o.parent?.slot === 'kjoler';
/** Der destillatet drypper fra: dryppspissen, eller enden av allongen. */
export const kjolertut = (o: LabObject): Vec3 => (iSidearm(o) && typeof o.state.allonge === 'number' ? allongeende(o.state.allonge) : [0, 0, 0]);
