/** Hjelpestoffer i husholdningsvarer. Fysiske data: CRC Handbook og NIST WebBook (via python-pakken `chemicals`) der annet ikke er nevnt. */
import type { Substance } from '../../../types.ts';

// prettier-ignore
export const HJELPESTOFFER: Substance[] = [
  // Pseudoformel; ε tilpasset A(610 nm) ≈ 0,1 og A(430 nm) ≈ 0,7 per cm for 1 g/L
  {
    id: 'sukkerkulor', formula: 'C12H18O9', navn: 'sukkerkulør',
    trivial: ['karamellfarge', 'kulør'], synonymer: ['caramel color', 'E150d'], cas: '8028-89-5',
    fase: 's', tetthet: 1.5, Hf: -1650,
    klasse: ['organisk', 'husholdning'], former: ['pulver', 'klump'], farge: '#2a1006',
    aq: { stoich: { sukkerkulor: 1 }, fri: true },
    ghs: [],
    beskrivelse: 'Mørkebrunt pulver, karamellfarge E 150d. Farger cola, øl og saus brune.', paaHylla: true,
  },
  // Lavere ε enn løst karoten: pigmentet sitter pakket i partikler
  {
    id: 'karotenemulsjon', formula: 'C40H56', navn: 'karotenoider med fruktkjøtt',
    trivial: [], synonymer: [],
    fase: 's', tetthet: 1.1, Hf: 100,
    klasse: ['biomolekyl'], former: ['pulver'], farge: '#f07d10',
    aq: { stoich: { karotenemulsjon: 1 }, fri: true },
    ghs: [],
    beskrivelse: 'Oransje karotenoider bundet til fruktkjøtt.', paaHylla: false,
  },
  {
    id: 'lykopen', formula: 'C40H56', navn: 'lykopen med fruktkjøtt',
    trivial: [], synonymer: ['E160d', 'lycopene'],
    fase: 's', tetthet: 1.1, Hf: 100,
    klasse: ['biomolekyl'], former: ['pulver'], farge: '#b8200f',
    aq: { stoich: { lykopen: 1 }, fri: true },
    ghs: [],
    beskrivelse: 'Rødt karotenoid i tomat, bundet til fruktkjøtt.', paaHylla: false,
  },
  {
    id: 'melkefett', formula: 'C57H104O6', navn: 'emulgert melkefett',
    trivial: [], synonymer: [],
    fase: 's', tetthet: 0.93, Hf: -2190,
    klasse: ['biomolekyl'], former: ['klump'], farge: '#fff6d0',
    aq: { stoich: { emulgertfett: 1 }, fri: true },
    ghs: [],
    beskrivelse: 'Mikroskopiske fettdråper med proteinhinne, slik de finnes i homogenisert melk.', paaHylla: false,
  },
];
