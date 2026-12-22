/** Syreanhydrider og syreklorider. Fysiske data: CRC Handbook og NIST WebBook (via python-pakken `chemicals`) der annet ikke er nevnt. */
import type { Substance } from '../../../types.ts';

// prettier-ignore
export const ANHYDRIDER: Substance[] = [
  {
    id: 'etansyreanhydrid', formula: '(CH3CO)2O', navn: 'etansyreanhydrid',
    trivial: ['eddiksyreanhydrid', 'acetanhydrid'], synonymer: ['acetic anhydride', 'C4H6O3', 'Ac2O', 'CH3COOCOCH3'], cas: '108-24-7',
    fase: 'l', tetthet: 1.082, smp: -73, kp: 139.5, Hf: -624.4, dHfus: 10.5, dHvap: 38.2,
    klasse: ['organisk'], former: [], farge: '#ffffff', org: 'fri', etanol: 'fri',
    brenner: { Tign: 316, flamme: 'blå med gul topp', flammepunkt: 49 },
    aq: { stoich: { etansyreanhydrid: 1 }, s: [[15, 12], [20, 13]] },
    ghs: ['GHS02', 'GHS05', 'GHS06'], H: ['H226', 'H302', 'H314', 'H331'], signal: 'Fare',
    beskrivelse: 'Fargeløs, etsende væske med stikkende eddiklukt. Acylerer alkoholer og fenoler, for eksempel salisylsyre til acetylsalisylsyre.', paaHylla: true,
  },
  {
    id: 'etanoylklorid', formula: 'CH3COCl', navn: 'etanoylklorid',
    trivial: ['acetylklorid', 'eddiksyreklorid'], synonymer: ['acetyl chloride', 'ethanoyl chloride', 'C2H3ClO'], cas: '75-36-5',
    fase: 'l', tetthet: 1.105, smp: -112, kp: 51, Hf: -272.9, Cp: 117,
    klasse: ['organisk'], former: [], farge: '#ffffff', org: 'fri',
    brenner: { Tign: 390, flamme: 'gul med grønn kant', flammepunkt: -4 },
    ghs: ['GHS02', 'GHS05'], H: ['H225', 'H314'], signal: 'Fare',
    beskrivelse: 'Fargeløs, rykende væske med kvelende lukt. Reagerer voldsomt med vann og danner etansyre og hydrogenklorid.', paaHylla: true,
  },
  // Hf anslått fra hydrolyseentalpien til acylklorider
  {
    id: 'dekandioyldiklorid', formula: 'ClCO(CH2)8COCl', navn: 'dekandioyldiklorid',
    trivial: ['sebacoyldiklorid', 'sebacoylklorid', 'sebasinsyrediklorid'], synonymer: ['sebacoyl chloride', 'sebacoyl dichloride', 'decanedioyl dichloride', 'C10H16Cl2O2'], cas: '111-19-3',
    fase: 'l', tetthet: 1.121, smp: -1.3, Hf: -635,
    klasse: ['organisk'], former: [], farge: '#fdf3cf', org: 'fri',
    ghs: ['GHS05', 'GHS06'], H: ['H302', 'H311', 'H314'], signal: 'Fare',
    beskrivelse: 'Svakt gul, etsende væske med stikkende lukt. Løst i heptan reagerer den med heksan-1,6-diamin i grenseflaten og danner nylontråd.', paaHylla: true,
  },
  // Hf anslått fra hydrolyseentalpien til acylklorider
  {
    id: 'heksandioyldiklorid', formula: 'ClCO(CH2)4COCl', navn: 'heksandioyldiklorid',
    trivial: ['adipoylklorid', 'adipoyldiklorid'], synonymer: ['adipoyl chloride', 'hexanedioyl dichloride', 'C6H8Cl2O2'], cas: '111-50-2',
    fase: 'l', tetthet: 1.259, smp: -20, Hf: -551,
    klasse: ['organisk'], former: [], farge: '#fdf3cf', org: 'fri',
    ghs: ['GHS05'], H: ['H314'], signal: 'Fare',
    beskrivelse: 'Fargeløs til gul, etsende væske med stikkende lukt. Syrekloridet av adipinsyre, brukt til nylon-6,6.', paaHylla: true,
  },
];
