/** Aminosyrer. Fysiske data: CRC Handbook og NIST WebBook (via python-pakken `chemicals`) der annet ikke er nevnt. */
import type { Substance } from '../../../types.ts';

// prettier-ignore
export const AMINOSYRER: Substance[] = [
  {
    id: 'glysin', formula: 'H2NCH2COOH', navn: '2-aminoetansyre',
    trivial: ['glysin', 'aminoeddiksyre'], synonymer: ['glycine', 'Gly', 'C2H5NO2', 'NH2CH2COOH', 'E640'], cas: '56-40-6',
    fase: 's', tetthet: 1.161, smp: 251, Hf: -528.5,
    klasse: ['organisk', 'biomolekyl'], former: ['pulver', 'krystaller'], farge: '#ffffff',
    aq: { stoich: { glysin: 1 }, s: [[0, 14.2], [25, 25.0], [50, 39.1], [75, 54.4], [100, 67.2]] },
    ghs: [],
    beskrivelse: 'Hvite krystaller med søtlig smak. Den enkleste aminosyren, finnes som zwitterion og kan reagere både som syre og base.', paaHylla: true,
  },
  {
    id: 'alanin', formula: 'CH3CH(NH2)COOH', navn: '(S)-2-aminopropansyre',
    trivial: ['alanin', 'L-alanin'], synonymer: ['alanine', 'Ala', 'C3H7NO2'], cas: '56-41-7',
    fase: 's', tetthet: 1.432, smp: 297.5, Hf: -604,
    klasse: ['organisk', 'biomolekyl'], former: ['pulver', 'krystaller'], farge: '#ffffff',
    aq: { stoich: { alanin: 1 }, s: [[0, 12.7], [25, 16.7], [50, 21.8], [75, 28.5], [100, 37.3]] },
    ghs: [],
    beskrivelse: 'Hvite krystaller med svakt søt smak. Kiral aminosyre med metylgruppe som sidekjede.', paaHylla: true,
  },
  {
    id: 'leucin', formula: '(CH3)2CHCH2CH(NH2)COOH', navn: '(S)-2-amino-4-metylpentansyre',
    trivial: ['leucin', 'L-leucin'], synonymer: ['leucine', 'Leu', 'C6H13NO2'], cas: '61-90-5',
    fase: 's', tetthet: 1.293, smp: 290, Hf: -637.4, Cp: 200.1,
    klasse: ['organisk', 'biomolekyl'], former: ['pulver', 'krystaller'], farge: '#ffffff',
    aq: { stoich: { leucin: 1 }, s: [[0, 2.27], [25, 2.43], [50, 2.89], [75, 3.82], [100, 5.64]] },
    ghs: [],
    beskrivelse: 'Hvite, glinsende flak. Essensiell aminosyre med upolar sidekjede, vandrer langt på en TLC-plate.', paaHylla: true,
  },
  {
    id: 'fenylalanin', formula: 'C6H5CH2CH(NH2)COOH', navn: '(S)-2-amino-3-fenylpropansyre',
    trivial: ['fenylalanin', 'L-fenylalanin'], synonymer: ['phenylalanine', 'Phe', 'C9H11NO2'], cas: '63-91-2',
    fase: 's', tetthet: 1.29, smp: 283, Hf: -466.9, Cp: 203,
    klasse: ['organisk', 'biomolekyl'], former: ['pulver', 'krystaller'], farge: '#ffffff',
    aq: { stoich: { fenylalanin: 1 }, s: [[0, 1.98], [25, 2.97], [50, 4.43], [75, 6.62], [100, 9.9]] },
    ghs: [],
    beskrivelse: 'Hvitt pulver med bitter smak. Essensiell, aromatisk aminosyre som finnes bundet i aspartam.', paaHylla: true,
  },
  {
    id: 'lysin', formula: 'H2N(CH2)4CH(NH2)COOH', navn: '(S)-2,6-diaminoheksansyre',
    trivial: ['lysin', 'L-lysin'], synonymer: ['lysine', 'Lys', 'C6H14N2O2'], cas: '56-87-1',
    fase: 's', tetthet: 1.24, smp: 224, Hf: -678.7,
    klasse: ['organisk', 'biomolekyl'], former: ['pulver', 'krystaller'], farge: '#ffffff',
    aq: { stoich: { lysin: 1 }, s: [[20, 150]] },
    ghs: [],
    beskrivelse: 'Hvitt pulver. Basisk, essensiell aminosyre med en ekstra aminogruppe i sidekjeden.', paaHylla: true,
  },
  {
    id: 'glutaminsyre', formula: 'HOOC(CH2)2CH(NH2)COOH', navn: '(S)-2-aminopentandisyre',
    trivial: ['glutaminsyre', 'L-glutaminsyre'], synonymer: ['glutamic acid', 'Glu', 'C5H9NO4', 'E620'], cas: '56-86-0',
    fase: 's', tetthet: 1.538, smp: 212.5, Hf: -1009.7,
    klasse: ['organisk', 'biomolekyl'], former: ['krystaller', 'pulver'], farge: '#ffffff',
    aq: { stoich: { glutaminsyre: 1 }, s: [[0, 0.34], [25, 0.86], [50, 2.19], [75, 5.53], [100, 14.0]] },
    ghs: [],
    beskrivelse: 'Hvite krystaller med syrlig smak. Aminosyre med sur sidekjede, og natriumsaltet gir umamismak.', paaHylla: true,
  },
];
