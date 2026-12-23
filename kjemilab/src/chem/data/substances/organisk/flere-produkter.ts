/**
 * Stoffer som bare oppstår i reaksjoner: hydrazonene i 2,4-DNFH-prøven og dibromidene når brom adderes til alkener.
 * Smeltepunktene til hydrazonene: Vogel, «Textbook of Practical Organic Chemistry», tabell 10. Dibromidene: CRC Handbook.
 * Hf er anslått: hydrazon som for propanon og butanon, dibromid = alken − 125 kJ/mol per dobbeltbinding.
 */
import type { Substance } from '../../../types.ts';

/** Karbonylforbindelsen, formelen til hydrazonet, smeltepunkt, Hf, farge, engelsk navn. */
const HYDRAZONER: [string, string, number, number, string, string][] = [
  ['butanal', 'C10H12N4O4', 123, 38, '#efa42c', 'butyraldehyde'], ['pentanal', 'C11H14N4O4', 107, 13, '#efa42c', 'valeraldehyde'], ['heksanal', 'C12H16N4O4', 104, -13, '#efa42c', 'hexanal'],
  ['2-metylpropanal', 'C10H12N4O4', 187, 33, '#efa42c', 'isobutyraldehyde'], ['3-metylbutanal', 'C11H14N4O4', 123, 7, '#efa42c', 'isovaleraldehyde'],
  ['pentan-2-on', 'C11H14N4O4', 144, -25, '#f0a32c', '2-pentanone'], ['pentan-3-on', 'C11H14N4O4', 156, -24, '#f0a32c', '3-pentanone'], ['heksan-2-on', 'C12H16N4O4', 106, -50, '#f0a32c', '2-hexanone'],
  ['sykloheksanon', 'C12H14N4O4', 162, 10, '#ee9a28', 'cyclohexanone'], ['syklopentanon', 'C11H12N4O4', 146, 45, '#f0a02a', 'cyclopentanone'], ['acetofenon', 'C14H12N4O4', 238, 140, '#e0641e', 'acetophenone'], ['kanelaldehyd', 'C15H12N4O4', 255, 250, '#cf3a1c', 'cinnamaldehyde'],
];

/** id, formel, tetthet, smeltepunkt (0 = væske), kokepunkt, Hf, utgangsstoffet, engelsk navn. */
const DIBROMIDER: [string, string, number, number, number, number, string, string][] = [
  ['1,2-dibrompropan', 'CH3CHBrCH2Br', 1.932, 0, 140, -113, 'propen', '1,2-dibromopropane'], ['1,2-dibrombutan', 'C2H5CHBrCH2Br', 1.791, 0, 166, -146, 'but-1-en', '1,2-dibromobutane'], ['2,3-dibrombutan', 'CH3CHBrCHBrCH3', 1.783, 0, 161, -156, 'but-2-en', '2,3-dibromobutane'],
  ['1,2-dibrom-2-metylpropan', '(CH3)2CBrCH2Br', 1.759, 0, 149, -163, '2-metylpropen', '1,2-dibromo-2-methylpropane'], ['1,4-dibrombut-2-en', 'BrCH2CHCHCH2Br', 1.9, 53, 203, -38, 'buta-1,3-dien', '1,4-dibromobut-2-ene'], ['1,1,2,2-tetrabrometan', 'CHBr2CHBr2', 2.966, 0, 243, -10, 'etyn', '1,1,2,2-tetrabromoethane'],
  ['1,2-dibrompentan', 'C3H7CHBrCH2Br', 1.668, 0, 184, -172, 'pent-1-en', '1,2-dibromopentane'], ['1,2-dibromheptan', 'C5H11CHBrCH2Br', 1.51, 0, 228, -223, 'hept-1-en', '1,2-dibromoheptane'], ['1,2-dibromoktan', 'C6H13CHBrCH2Br', 1.459, 0, 241, -250, 'okt-1-en', '1,2-dibromooctane'],
  ['2,3-dibromheksan', 'C3H7CHBrCHBrCH3', 1.58, 0, 206, -211, 'heks-2-en', '2,3-dibromohexane'], ['2,3-dibrom-2-metylbutan', '(CH3)2CBrCHBrCH3', 1.67, 0, 171, -194, '2-metylbut-2-en', '2,3-dibromo-2-methylbutane'], ['1,4-dibrom-2-metylbut-2-en', 'BrCH2C(CH3)CHCH2Br', 1.74, 0, 211, -75, 'isopren', '1,4-dibromo-2-methylbut-2-ene'],
  ['1,2-dibrom-1-fenyletan', 'C6H5CHBrCH2Br', 1.9, 73, 254, -38, 'styren', 'styrene dibromide'], ['limonentetrabromid', 'C10H16Br4', 1.95, 104, 380, -325, 'limonen', 'limonene tetrabromide'], ['2,6-dibrombornan', 'C10H16Br2', 1.7, 169, 290, -165, 'pinen', '2,6-dibromobornane'],
];

export const FLERE_PRODUKTER: Substance[] = [
  ...HYDRAZONER.map(([a, formula, smp, Hf, farge, eng]): Substance => ({
    id: `${a}-dnfh`, formula, navn: `${a}-2,4-dinitrofenylhydrazon`, trivial: [], synonymer: [`${eng} 2,4-dinitrophenylhydrazone`], fase: 's', tetthet: 1.4, smp, Hf,
    klasse: ['organisk'], former: ['bunnfall', 'krystaller', 'pulver'], farge, org: 1, etanol: 0.3, ghs: [],
    beskrivelse: `Bunnfallet som dannes når ${a} blandes med 2,4-dinitrofenylhydrazin. Smeltepunktet (${smp} °C) brukes til å identifisere ${a}.`, paaHylla: false,
  })),
  ...DIBROMIDER.map(([id, formula, tetthet, smp, kp, Hf, alken, eng]): Substance => ({
    id, formula, navn: id, trivial: [], synonymer: [eng], fase: smp ? 's' : 'l', tetthet, ...(smp ? { smp } : {}), kp, Hf,
    klasse: ['organisk'], former: smp ? ['krystaller', 'pulver'] : [], farge: '#ffffff', org: smp ? 40 : 'fri', etanol: smp ? 5 : 'fri', ghs: ['GHS07'], H: ['H315', 'H319'], signal: 'Advarsel',
    beskrivelse: `${smp ? 'Hvite krystaller' : 'Fargeløs, tung væske'}. Addisjonsproduktet av ${alken} og brom.`, paaHylla: false,
  })),
];
