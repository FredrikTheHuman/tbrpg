/** Kortformer for sammensatte varer. */
import type { Substance } from '../../../types.ts';

export type Vare = Pick<Substance, 'id' | 'navn' | 'trivial' | 'farge' | 'beskrivelse'> & { deler: NonNullable<Substance['blanding']>['deler'] } & Partial<Substance>;
const FELLES = { formula: '', synonymer: [], former: [], ghs: [], paaHylla: true } as const;
/** Væske: resten opp til tettheten er vann. Oppskriften er per liter. */
export const vaeske = ({ deler, tetthet = 1, ...v }: Vare): Substance => {
  const vann = +(1000 * tetthet - deler.reduce((s, d) => s + (d.g ?? 0), 0)).toFixed(4); // eteriske oljer har ikke noe
  return {
    ...FELLES, fase: 'l', klasse: ['husholdning'], ...v, former: v.former ?? [], synonymer: v.synonymer ?? [], ghs: v.ghs ?? [], tetthet,
    blanding: { per: 'L', tetthet, deler: vann > 0 ? [...deler, { sub: 'H2O', g: vann }] : deler },
  };
};
/** Fast vare, per 100 g. */
export const fast = ({ deler, tetthet = 1, ...v }: Vare): Substance => ({
  ...FELLES, fase: 's', klasse: ['husholdning'], ...v, former: v.former ?? ['pulver'], synonymer: v.synonymer ?? [], ghs: v.ghs ?? [], tetthet, blanding: { per: '100g', tetthet, deler },
});
