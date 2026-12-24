/** Polymerer. Fysiske data: CRC Handbook og NIST WebBook (via python-pakken `chemicals`) der annet ikke er nevnt. */
import type { Substance } from '../../../types.ts';

// prettier-ignore
export const POLYMERER: Substance[] = [
  // Mengden regnes per monomerenhet −CH2CH(OH)−; Hf anslått
  {
    id: 'polyvinylalkohol', formula: 'C2H4O', navn: 'polyvinylalkohol',
    trivial: ['PVA', 'PVAL', 'slimpolymer'], synonymer: ['polyvinyl alcohol', 'PVOH'], cas: '9002-89-5',
    fase: 's', tetthet: 1.27, Hf: -239,
    klasse: ['polymer', 'organisk'], former: ['granulat', 'pulver'], farge: '#ffffff',
    brenner: { Tign: 440, flamme: 'gul' },
    aq: { stoich: { polyvinylalkohol: 1 }, s: [[20, 6], [80, 15], [95, 20]] },
    ghs: [],
    beskrivelse: 'Hvitt granulat som løses i varmt vann og blir tyktflytende. Danner slim når den kryssbindes med borat.', paaHylla: true,
  },
  {
    id: 'natriumalginat', formula: 'NaC6H7O6', navn: 'natriumalginat',
    trivial: ['alginat', 'tangstivelse'], synonymer: ['sodium alginate', 'E401', 'algin'], cas: '9005-38-3',
    fase: 's', tetthet: 1.6, Hf: -1320.1,
    klasse: ['polymer', 'organisk'], former: ['pulver'], farge: '#f3ead2',
    aq: { stoich: { 'Na+': 1, 'alginat-': 1 }, s: [[20, 5], [80, 8]] },
    ghs: [],
    beskrivelse: 'Gulhvitt pulver fra tang som gir seig løsning. Danner gelkuler med kalsiumioner, kjent fra molekylær matlaging.', paaHylla: true,
  },
  {
    id: 'kalsiumalginat', formula: 'CaC12H14O12', navn: 'kalsiumalginat',
    trivial: ['alginatgel', 'alginatperler'], synonymer: ['calcium alginate', 'E404'],
    fase: 's', tetthet: 1.02, Hf: -2732.8,
    klasse: ['polymer', 'organisk'], former: ['klump', 'bunnfall'], farge: '#f4f1e6',
    aq: { stoich: { 'Ca+2': 1, 'alginat-': 2 }, logK: -7, dH: 10, tau: 0.5 },
    ghs: [],
    beskrivelse: 'Fargeløs til hvit, seig gel. Dannes straks når alginat møter kalsiumioner.', paaHylla: true,
  },
  // Hf anslått
  {
    id: 'nylon-6.6', formula: 'C12H22N2O2', navn: 'polyamid 6,6',
    trivial: ['nylon', 'nylon-6,6', 'nylontråd', 'polyamid', 'nylonstrømpe'], synonymer: ['nylon 6,6', 'polyhexamethylene adipamide'],
    fase: 's', tetthet: 1.14, smp: 265, Hf: -625,
    klasse: ['polymer', 'organisk'], former: ['fiber', 'trad', 'belegg'], farge: '#ffffff',
    brenner: { Tign: 424, flamme: 'blå med gul topp' },
    ghs: [],
    beskrivelse: 'Hvit, seig tråd eller hinne. Dannes i grenseflaten mellom et dikarboksylsyreklorid og heksan-1,6-diamin. Mengden regnes per gjentatt enhet.', paaHylla: true,
  },
  // Hf anslått
  {
    id: 'nylon-6.10', formula: 'C16H30N2O2', navn: 'polyamid 6,10',
    trivial: ['nylon-6,10', 'nylontau', 'nylon'], synonymer: ['nylon 6,10', 'nylon rope'],
    fase: 's', tetthet: 1.08, smp: 222, Hf: -735,
    klasse: ['polymer', 'organisk'], former: ['fiber', 'trad', 'belegg'], farge: '#ffffff',
    brenner: { Tign: 424, flamme: 'blå med gul topp' },
    ghs: [],
    beskrivelse: 'Hvit, elastisk tråd. Produktet i nylontauforsøket med dekandioyldiklorid og heksan-1,6-diamin. Mengden regnes per gjentatt enhet.', paaHylla: true,
  },
  // Hf per monomerenhet
  {
    id: 'polystyren', formula: 'C8H8', navn: 'polystyren',
    trivial: ['isopor', 'PS', 'styropor', 'isoporkopp', 'isoporbit', 'plastkopp', 'plastglass', 'plastbeger', 'engangskopp', 'engangsglass', 'engangsbeger', 'plastbestikk'], synonymer: ['polystyrene', 'styrofoam', 'EPS'], cas: '9003-53-6',
    fase: 's', tetthet: 1.05, smp: 240, Hf: 34,
    klasse: ['polymer', 'organisk'], former: ['biter', 'granulat'], farge: '#ffffff', org: 30, etanol: 0,
    brenner: { Tign: 490, flamme: 'gul og sterkt sotende' },
    ghs: [],
    beskrivelse: 'Hvit, lett plast. Ekspandert polystyren (isopor) faller sammen i propanon fordi gassen slipper ut.', paaHylla: true,
  },
  // Isopor som har mistet luften. Aceton gjør plasten myk, men løser den ikke
  {
    id: 'polystyren_myk', formula: 'C8H8', navn: 'polystyren, mykt av aceton',
    trivial: ['seig isopor'], synonymer: [], fase: 's', tetthet: 1.05, Hf: 34,
    klasse: ['polymer', 'organisk'], former: ['klump'], farge: '#f4f4f0', org: 30, etanol: 0,
    brenner: { Tign: 490, flamme: 'gul og sterkt sotende' }, ghs: [],
    beskrivelse: 'Seig klump som blir igjen når isopor faller sammen i aceton. Den blir hard når acetonen har fordampet.', paaHylla: false,
  },
  // Hf per monomerenhet
  {
    id: 'polyeten', formula: 'C2H4', navn: 'polyeten',
    trivial: ['polyetylen', 'PE', 'plastpose', 'bærepose', 'gladpack', 'HDPE', 'LDPE'], synonymer: ['polyethylene', 'polythene'], cas: '9002-88-4',
    fase: 's', tetthet: 0.94, smp: 125, Hf: -53,
    klasse: ['polymer', 'organisk'], former: ['granulat', 'biter'], farge: '#ffffff',
    brenner: { Tign: 350, flamme: 'blå med gul topp' },
    ghs: [],
    beskrivelse: 'Hvit, voksaktig plast. Verdens mest brukte plast, i poser, flasker og flaskekorker.', paaHylla: true,
  },
];
