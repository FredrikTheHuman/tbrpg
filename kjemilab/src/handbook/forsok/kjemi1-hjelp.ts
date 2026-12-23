/**
 * Felles hjelpere for forsøkene i kjemi 1 og kjemi 2: korte måter å skrive krav på, og det som er likt hver gang noen titrerer.
 * Alle gir vanlige Cond- og Action-data. Grensene er alltid [minst, størst].
 */
import type { Action, Cond, ObjId } from '../../lab/types.ts';
import type { Forsok } from '../types.ts';

export const og = (...av: Cond[]): Cond => ({ t: 'og', av });
export const pH = (obj: ObjId, min: number, maks: number): Cond => og({ t: 'pH', obj, op: '>', v: min }, { t: 'pH', obj, op: '<', v: maks });
export const temp = (obj: ObjId, min: number, maks: number): Cond => og({ t: 'temp', obj, op: '>', C: min }, { t: 'temp', obj, op: '<', C: maks });
export const mL = (obj: ObjId, min: number, maks: number): Cond => og({ t: 'volum', obj, op: '>', mL: min }, { t: 'volum', obj, op: '<', mL: maks });
export const mol = (obj: ObjId, ref: string, min: number, maks: number): Cond => og({ t: 'mol', obj, ref, op: '>', v: min }, { t: 'mol', obj, ref, op: '<', v: maks });
export const kons = (obj: ObjId, ref: string, min: number, maks: number): Cond => og({ t: 'kons', obj, ref, op: '>', v: min }, { t: 'kons', obj, ref, op: '<', v: maks });
export const viser = (obj: ObjId, min: number, max: number): Cond => ({ t: 'maler', obj, min, max });
export const farge = (obj: ObjId, hue: [number, number], metningMin = 0.1, mer: Partial<Extract<Cond, { t: 'farge' }>> = {}): Cond => ({ t: 'farge', obj, hue, metningMin, ...mer });
export const fargelos = (obj: ObjId, metningMax = 0.06): Cond => ({ t: 'farge', obj, metningMax, lyshetMin: 0.85 });
export const tilstand = (obj: ObjId, felt: string, verdi: unknown): Cond => ({ t: 'tilstand', obj, felt, verdi });

/** Stativ med byrette klar til å fylles, midt på benken. Trakta («byrettetrakt») sitter i byretta, og avfallsglasset står under. Det som titreres, kommer i (0, 0). Med `ark` ligger det et hvitt ark der glassene står. */
export const byretteoppsett = (etikett: string, ark = false): Action[] => [
  { a: 'ta-fram', type: 'stativ', id: 'stativ', at: [-0.062, 0.006] },
  ...(ark ? [{ a: 'ta-fram', type: 'ark', id: 'ark' }, { a: 'plasser', id: 'ark', i: 'stativ' }] as Action[] : []),
  { a: 'ta-fram', type: 'byretteklemme', id: 'klemme' },
  { a: 'plasser', id: 'klemme', i: 'stativ' },
  { a: 'ta-fram', type: 'byrette', id: 'byrette', etikett },
  { a: 'plasser', id: 'byrette', i: 'klemme' },
  { a: 'ta-fram', type: 'trakt', id: 'byrettetrakt', state: { filterpapir: false } },
  { a: 'plasser', id: 'byrettetrakt', i: 'byrette' },
  { a: 'ta-fram', type: 'begerglass', id: 'avfall', storrelse: '250', at: [0.26, -0.13], etikett: 'Avfall' },
  { a: 'plasser', id: 'avfall', i: 'byrette' },
];
export const ARKUTSTYR: Forsok['utstyr'][number] = { type: 'ark', navn: 'Hvitt ark under kolben' };
/** Skyll byretta med 8 mL fra glasset `fra`, og tapp skyllevæska ut. */
export const skyllByretta = (fra: ObjId): Action[] => [
  { a: 'kamera', mot: [-0.05, 0.75, 0], avstand: 0.75, vinkel: [-6, 6] },
  { a: 'hell', fra, til: 'byrette', mL: 8 },
  { a: 'kamera', mot: ['byrette', 'avfall'], avstand: 1.35, vinkel: [6, 8] },
  { a: 'kran', id: 'byrette', apning: 0.6 },
  { a: 'vent', til: { t: 'volum', obj: 'byrette', op: '<', mL: 0.5 }, fart: 2 },
  { a: 'kran', id: 'byrette', apning: 0 },
];
export const BYRETTEUTSTYR: Forsok['utstyr'] = [
  { type: 'stativ', navn: 'Stativ' },
  { type: 'byretteklemme', navn: 'Byretteklemme' },
  { type: 'byrette', navn: 'Byrette, 50 mL' },
];
/** Fyll byretta til litt over null, ta bort trakta, still inn like under nullstreken og les av. */
export const fyllByretta = (fra: ObjId, traktTil: [number, number] = [0.3, 0.2], navn = 'Startvolum'): Action[] => [
  { a: 'kamera', mot: [-0.05, 0.75, 0], avstand: 0.75, vinkel: [-6, 6] },
  { a: 'hell', fra, til: 'byrette', mL: 51 },
  { a: 'vent', til: { t: 'volum', obj: 'byrettetrakt', op: '<', mL: 0.05 } },
  { a: 'løsne', id: 'byrettetrakt', til: traktTil },
  { a: 'kamera', mot: [0, 0.76, 0], avstand: 0.34, vinkel: [8, 0] },
  { a: 'kran', id: 'byrette', apning: 0.2 },
  { a: 'vent', til: { t: 'volum', obj: 'byrette', op: '<', mL: 49.85 } },
  { a: 'kran', id: 'byrette', apning: 0 },
  { a: 'les-av', id: 'byrette', navn },
];
export const BYRETTE_FYLT: Cond = og(viser('byrette', 0, 3), tilstand('byrette', 'kran', 0));
export const FYLT_KRAV = { hva: 'Byretta er fylt til like under null', c: viser('byrette', 0.05, 0.4) };
/** Kamera rett mot menisken når byretta viser omtrent `mL`. */
export const seByrette = (ml: number): Action => ({ a: 'kamera', mot: [0, 0.76 - 0.0095 * ml, 0], avstand: 0.27, vinkel: [8, 0] });
/** Slipp ned `mengde` mL fra byretta, til det er `slutt` mL i glasset under. Krana stilles etter hvor mye det er. Drypper det, stenges den når det er under en halv dråpe (0,025 mL) igjen. */
export const slipp = (glass: ObjId, slutt: number, mengde: number): Action[] => [
  { a: 'kran', id: 'byrette', apning: mengde > 1.5 ? 0.45 : mengde > 0.35 ? 0.2 : 0.07 },
  { a: 'vent', til: { t: 'volum', obj: glass, op: '>', mL: +(slutt - (mengde > 1.5 ? 0.2 : mengde > 0.35 ? 0.02 : 0.025)).toFixed(3) }, fart: mengde > 1.5 ? 2 : 1, maks: 200 },
  { a: 'kran', id: 'byrette', apning: 0 },
];
/** Les av byretta i øyehøyde. y er omtrent der menisken står, i meter over benken. */
export const lesByrette = (navn: string, y: number): Action[] => [
  { a: 'kamera', mot: [0, y, 0], avstand: 0.28, vinkel: [8, 0] },
  { a: 'les-av', id: 'byrette', navn },
];

/** Fyll en målekolbe til merket med sprøyteflaska, de siste dråpene med øyet i høyde med streken, og bland. */
export const fyllTilMerket = (kolbe: ObjId, propp: ObjId, grovt: number, fint: number, s = 15): Action[] => [
  { a: 'kamera', mot: [kolbe, 'vann'], vinkel: [-4, 14] },
  { a: 'hell', fra: 'vann', til: kolbe, mL: grovt },
  { a: 'kamera', mot: kolbe, avstand: 0.42, vinkel: [-4, 6] },
  { a: 'hell', fra: 'vann', til: kolbe, mL: fint },
  { a: 'plasser', id: propp, i: kolbe },
  { a: 'rist', id: kolbe, s },
];
/** Flere fulle pipetter etter hverandre. */
export const pipetterGanger = (fra: ObjId, til: ObjId, mL: number, ganger: number): Action[] => Array.from({ length: ganger }, (): Action => ({ a: 'pipetter', fra, til, mL }));
