/** Korte måter å skrive kravene i forsøkene for kjemi 1 på. Alle gir vanlige Cond-data. Grensene er alltid [minst, størst]. */
import type { Action, Cond, ObjId } from '../../lab/types.ts';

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

/** Stativ med byrette klar til å fylles, slik det står i «titrering-sterk-syre». Trakta sitter i byretta, og avfallsglasset står under. */
export const byretteoppsett = (etikett: string): Action[] => [
  { a: 'ta-fram', type: 'stativ', id: 'stativ', at: [-0.062, 0.006] },
  { a: 'ta-fram', type: 'byretteklemme', id: 'klemme' },
  { a: 'plasser', id: 'klemme', i: 'stativ' },
  { a: 'ta-fram', type: 'byrette', id: 'byrette', etikett },
  { a: 'plasser', id: 'byrette', i: 'klemme' },
  { a: 'ta-fram', type: 'trakt', id: 'trakt', state: { filterpapir: false } },
  { a: 'plasser', id: 'trakt', i: 'byrette' },
  { a: 'ta-fram', type: 'begerglass', id: 'avfall', storrelse: '250', at: [0.26, -0.13], etikett: 'Avfall' },
  { a: 'plasser', id: 'avfall', i: 'byrette' },
];
/** Skyll byretta med 8 mL fra glasset `fra`, og tapp skyllevæska ut. */
export const skyllByretta = (fra: ObjId): Action[] => [
  { a: 'kamera', mot: [-0.05, 0.75, 0], avstand: 0.75, vinkel: [-6, 6] },
  { a: 'hell', fra, til: 'byrette', mL: 8 },
  { a: 'kamera', mot: ['byrette', 'avfall'], avstand: 1.35, vinkel: [6, 8] },
  { a: 'kran', id: 'byrette', apning: 0.6 },
  { a: 'vent', til: { t: 'volum', obj: 'byrette', op: '<', mL: 0.5 }, fart: 2 },
  { a: 'kran', id: 'byrette', apning: 0 },
];
/** Fyll byretta til litt over null, ta bort trakta og still inn like under nullstreken. */
export const fyllByretta = (fra: ObjId, traktTil: [number, number] = [0.3, 0.2]): Action[] => [
  { a: 'kamera', mot: [-0.05, 0.75, 0], avstand: 0.75, vinkel: [-6, 6] },
  { a: 'hell', fra, til: 'byrette', mL: 51 },
  { a: 'vent', til: { t: 'volum', obj: 'trakt', op: '<', mL: 0.05 } },
  { a: 'løsne', id: 'trakt', til: traktTil },
  { a: 'kamera', mot: [0, 0.76, 0], avstand: 0.34, vinkel: [8, 0] },
  { a: 'kran', id: 'byrette', apning: 0.2 },
  { a: 'vent', til: { t: 'volum', obj: 'byrette', op: '<', mL: 49.85 } },
  { a: 'kran', id: 'byrette', apning: 0 },
];
/** Kamera rett mot menisken når byretta viser omtrent `mL`. */
export const seByrette = (ml: number): Action => ({ a: 'kamera', mot: [0, 0.76 - 0.0095 * ml, 0], avstand: 0.27, vinkel: [8, 0] });
/** Slipp ned `mengde` mL fra byretta, til det er `slutt` mL i glasset under. Krana stilles etter hvor mye det er. */
export const slipp = (glass: ObjId, slutt: number, mengde: number): Action[] => [
  { a: 'kran', id: 'byrette', apning: mengde > 1.5 ? 0.45 : mengde > 0.35 ? 0.2 : 0.07 },
  { a: 'vent', til: { t: 'volum', obj: glass, op: '>', mL: +(slutt - (mengde > 1.5 ? 0.2 : mengde > 0.35 ? 0.02 : 0.005)).toFixed(3) }, fart: mengde > 1.5 ? 2 : 1, maks: 200 },
  { a: 'kran', id: 'byrette', apning: 0 },
];
