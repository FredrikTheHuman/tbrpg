/** Fett, såpe og tensider. Fysiske data: CRC Handbook og NIST WebBook (via python-pakken `chemicals`) der annet ikke er nevnt. */
import type { Substance } from '../../../types.ts';

// prettier-ignore
export const FETT: Substance[] = [
  // Hf fra forbrenningsentalpien −35 099,6 kJ/mol (Freedman 1989, NIST)
  {
    id: 'triolein', formula: 'C57H104O6', navn: 'propan-1,2,3-triyltrioleat',
    trivial: ['triolein', 'triglyserid', 'glyseroltrioleat', 'vegetabilsk olje'], synonymer: ['glyceryl trioleate', 'triglyceride', 'matfett', '(C17H33COO)3C3H5'], cas: '122-32-7',
    fase: 'l', tetthet: 0.9152, smp: -5, Hf: -2193.7,
    klasse: ['organisk', 'biomolekyl'], former: [], farge: '#f3e39a', org: 'fri', etanol: 1, bands: [{ nm: 430, eps: 0.05, fwhm: 90 }],
    brenner: { Tign: 400, flamme: 'gul og sotende', flammepunkt: 315 },
    ghs: [],
    beskrivelse: 'Svakt gul olje uten lukt. Typisk triglyserid i olivenolje og rapsolje, forsåpes av natriumhydroksid til glyserol og såpe.', paaHylla: true,
  },
  // Hf fra forbrenningsentalpien −35 806,7 kJ/mol (Freedman 1989, NIST)
  {
    id: 'tristearin', formula: 'C57H110O6', navn: 'propan-1,2,3-triyltrioktadekanoat',
    trivial: ['tristearin', 'talg', 'herdet fett', 'glyseroltristearat'], synonymer: ['glyceryl tristearate', 'tallow', 'kokosfett', '(C17H35COO)3C3H5'], cas: '555-43-1',
    fase: 's', tetthet: 0.856, smp: 73, Hf: -2344.1,
    klasse: ['organisk', 'biomolekyl'], former: ['klump', 'biter', 'pulver'], farge: '#ffffff', org: 3, etanol: 0.1,
    brenner: { Tign: 400, flamme: 'gul og sotende', flammepunkt: 300 },
    ghs: [],
    beskrivelse: 'Hvitt, hardt fett. Mettet triglyserid i talg, og produktet når olje herdes med hydrogen.', paaHylla: true,
  },
  {
    id: 'natriumstearat', formula: 'NaC18H35O2', navn: 'natriumoktadekanoat',
    trivial: ['såpe', 'natriumstearat', 'natronsåpe', 'håndsåpe', 'såpespon'], synonymer: ['sodium stearate', 'soap', 'C17H35COONa', 'C18H35NaO2'], cas: '822-16-2',
    fase: 's', tetthet: 1.02, smp: 270, Hf: -1176.8,
    klasse: ['organisk', 'salt'], former: ['spon', 'pulver', 'biter'], farge: '#ffffff', etanol: 0.2,
    aq: { stoich: { 'Na+': 1, 'stearat-': 1 }, s: [[0, 0.05], [20, 0.2], [40, 0.8], [60, 5], [75, 20], [90, 35]], tau: 20 },
    ghs: [],
    beskrivelse: 'Hvit, såpeaktig masse. Såpe laget av stearinsyre eller talg, løser seg i varmt vann, skummer og feller kalksåpe i hardt vann.', paaHylla: true,
  },
  {
    id: 'natriumoleat', formula: 'NaC18H33O2', navn: 'natrium-(Z)-oktadek-9-enoat',
    trivial: ['natriumoleat', 'oljesåpe', 'myk såpe'], synonymer: ['sodium oleate', 'C17H33COONa', 'C18H33NaO2', 'grønnsåpe'], cas: '143-19-1',
    fase: 's', tetthet: 0.9, smp: 233.5, Hf: -1003.9,
    klasse: ['organisk', 'salt'], former: ['pulver', 'klump'], farge: '#f8f0d2', etanol: 5,
    aq: { stoich: { 'Na+': 1, 'oleat-': 1 }, s: [[0, 5], [20, 10], [60, 40]] },
    ghs: [],
    beskrivelse: 'Gulhvitt pulver eller myk såpe. Løser seg lett i vann og gir mye skum.', paaHylla: true,
  },
  {
    id: 'kalsiumstearat', formula: 'CaC36H70O4', navn: 'kalsiumoktadekanoat',
    trivial: ['kalksåpe', 'såperester', 'kalsiumstearat'], synonymer: ['calcium stearate', 'soap scum', 'Ca(C17H35COO)2', 'C36H70CaO4', 'E470a'], cas: '1592-23-0',
    fase: 's', tetthet: 1.08, smp: 180, Hf: -2396.2,
    klasse: ['organisk', 'salt'], former: ['bunnfall', 'pulver'], farge: '#ffffff',
    aq: { stoich: { 'Ca+2': 1, 'stearat-': 2 }, logK: -19.6, dH: 60 },
    ghs: [],
    beskrivelse: 'Hvitt, vannavvisende og grøtete bunnfall. Kalksåpen som dannes når såpe møter hardt vann.', paaHylla: true,
  },
  // Hf og løselighetsprodukt er anslått; oppgitte pKsp for kalsiumoleat spriker fra omtrent 12 til 16
  {
    id: 'kalsiumoleat', formula: 'CaC36H66O4', navn: 'kalsium-(Z)-oktadek-9-enoat',
    trivial: ['kalsiumoleat', 'kalksåpe av oljesåpe'], synonymer: ['calcium oleate', 'Ca(C17H33COO)2', 'C36H66CaO4'], cas: '142-17-6',
    fase: 's', tetthet: 1.04, smp: 83, Hf: -2090.4,
    klasse: ['organisk', 'salt'], former: ['bunnfall'], farge: '#fbf9ee',
    aq: { stoich: { 'Ca+2': 1, 'oleat-': 2 }, logK: -15, dH: 30 },
    ghs: [],
    beskrivelse: 'Hvitt, klebrig grums. Kalksåpen som dannes når oljesåpe møter hardt vann, og som gjør at det ikke skummer.', paaHylla: false,
  },
  {
    id: 'magnesiumstearat', formula: 'MgC36H70O4', navn: 'magnesiumoktadekanoat',
    trivial: ['magnesiumstearat'], synonymer: ['magnesium stearate', 'C36H70MgO4', 'Mg(C17H35COO)2', 'E470b'], cas: '557-04-0',
    fase: 's', tetthet: 1.026, smp: 89, Hf: -2300.3,
    klasse: ['organisk', 'salt'], former: ['bunnfall', 'pulver'], farge: '#ffffff',
    aq: { stoich: { 'Mg+2': 1, 'stearat-': 2 }, logK: -17.7, dH: 40 },
    ghs: [],
    beskrivelse: 'Hvitt, fett og vannavvisende pulver. Såperest i hardt vann og glidemiddel i tabletter.', paaHylla: true,
  },
  {
    id: 'natriumdodekylsulfat', formula: 'NaC12H25SO4', navn: 'natriumdodekylsulfat',
    trivial: ['natriumlaurylsulfat', 'SDS', 'SLS', 'tensid'], synonymer: ['sodium dodecyl sulfate', 'sodium lauryl sulfate', 'C12H25NaO4S', 'C12H25OSO3Na'], cas: '151-21-3',
    fase: 's', tetthet: 1.01, smp: 205, Hf: -1518.1,
    klasse: ['organisk', 'salt'], former: ['pulver', 'granulat'], farge: '#ffffff', etanol: 0.7,
    aq: { stoich: { 'Na+': 1, 'dodekylsulfat-': 1 }, s: [[0, 2], [10, 8], [20, 45], [25, 60], [40, 80]], feller: false },
    ghs: ['GHS02', 'GHS05', 'GHS07'], H: ['H228', 'H302', 'H315', 'H318', 'H332', 'H335', 'H412'], signal: 'Fare',
    beskrivelse: 'Hvitt pulver som skummer kraftig. Syntetisk tensid i oppvaskmiddel, sjampo og tannkrem, og påvirkes lite av hardt vann.', paaHylla: true,
  },
];
