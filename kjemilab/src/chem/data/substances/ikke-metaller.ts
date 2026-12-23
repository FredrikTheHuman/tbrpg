/** Ikke-metaller og halvmetaller som er faste eller flytende ved romtemperatur. Kilder og regler: se uorganisk.ts. */
import type { Substance } from '../../types.ts';

export const IKKEMETALLER: Substance[] = [
  {
    id: 'S', formula: 'S', navn: 'svovel', cas: '7704-34-9', fase: 's', klasse: ['ikke-metall'],
    trivial: ['svovelblomme', 'stangsvovel'], synonymer: ['sulfur', 'sulphur', 'flowers of sulfur', 'S8', 'brimstone'],
    tetthet: 2.07, smp: 115.2, kp: 444.6, Hf: 0, Cp: 22.6, dHfus: 1.72, dHvap: 45, org: 0.4, farge: '#f0dc3a', former: ['pulver', 'biter'], flate: { bunnfall: 97000 }, kolloidfarge: '#f3efcf', // felt svovel er ca. 0,3 µm store korn
    brenner: { Tign: 232, flamme: 'blå' }, ghs: ['GHS07'], H: ['H315'], signal: 'Advarsel',
    beskrivelse: 'Gult, luktfritt ikke-metall som ikke løses i vann. Smelter til en gul væske som blir tykk og rødbrun ved videre oppvarming. Brenner med svak blå flamme til svoveldioksid.', paaHylla: true,
  },
  {
    id: 'C', formula: 'C', navn: 'karbon', cas: '7440-44-0', fase: 's', klasse: ['ikke-metall'],
    trivial: ['grafitt', 'trekull', 'grillkull', 'kull', 'kjønrøk', 'sot', 'karbonstav', 'grafittelektrode', 'blyantmine', 'blyantstift', 'grafittpulver', 'grafittstift'], synonymer: ['carbon', 'graphite', 'charcoal'],
    tetthet: 2.2, Hf: 0, Cp: 8.5, farge: '#1d1d1f', former: ['pulver', 'stang', 'biter'], brenner: { Tign: 400, flamme: 'glødende' }, ghs: [],
    beskrivelse: 'Svart, luktfritt pulver eller stenger. Grafitt leder strøm og brukes som inert elektrode, og trekull reduserer metalloksider ved gløding.', paaHylla: true,
  },
  {
    id: 'aktivtkull', formula: 'C', navn: 'aktivt kull', cas: '7440-44-0', fase: 's', klasse: ['ikke-metall'],
    trivial: ['aktivkull', 'medisinsk kull', 'akvariekull'], synonymer: ['activated carbon', 'activated charcoal'],
    tetthet: 2, Hf: 0, Cp: 8.5, farge: '#141416', former: ['pulver', 'granulat'], brenner: { Tign: 400, flamme: 'glødende' }, ghs: [],
    beskrivelse: 'Svart, porøst pulver der ett gram har rundt 1000 m² overflate. Binder fargestoffer, jod og lukt, og brukes i vannfiltre og ved forgiftning.', paaHylla: true,
  },
  {
    id: 'P', formula: 'P', navn: 'fosfor (rødt)', cas: '7723-14-0', fase: 's', klasse: ['ikke-metall'],
    trivial: ['rødt fosfor'], synonymer: ['red phosphorus', 'phosphorus'], tetthet: 2.16, Hf: -17.6, Cp: 21.2, farge: '#7a2420', former: ['pulver'],
    brenner: { Tign: 260, flamme: 'gulhvit' }, ghs: ['GHS02'], H: ['H228', 'H412'], signal: 'Fare',
    beskrivelse: 'Mørkerødt pulver som er stabilt i luft. Finnes i riveflaten på fyrstikkesker. Brenner med kraftig, hvit røyk av fosfor(V)oksid og må aldri blandes tørt med klorat.', paaHylla: true,
  },
  {
    id: 'P4', formula: 'P4', navn: 'fosfor (hvitt)', cas: '12185-10-3', fase: 's', klasse: ['ikke-metall'],
    trivial: ['hvitt fosfor', 'gult fosfor'], synonymer: ['white phosphorus'], tetthet: 1.82, smp: 44.1, kp: 280.5, Hf: 0, Cp: 95.4, dHfus: 2.6, dHvap: 51.9, org: 3,
    farge: '#efe8b0', former: ['biter'], brenner: { Tign: 30, flamme: 'gulhvit' },
    ghs: ['GHS02', 'GHS05', 'GHS06', 'GHS09'], H: ['H250', 'H300', 'H314', 'H330', 'H400'], signal: 'Fare',
    beskrivelse: 'Voksaktig, svakt gult fosfor som tar fyr av seg selv i luft og må ligge under vann. Dødelig giftig og ikke tillatt i skolen.', paaHylla: false,
  },
  {
    id: 'Si', formula: 'Si', navn: 'silisium', cas: '7440-21-3', fase: 's', klasse: ['ikke-metall'],
    trivial: [], synonymer: ['silicon'], tetthet: 2.33, smp: 1414, kp: 3265, Hf: 0, Cp: 20, dHfus: 50.21, farge: '#5d6168', former: ['biter', 'pulver'], ghs: [],
    beskrivelse: 'Gråblått halvmetall med metallglans. Utgangspunkt for solceller og databrikker. Løses i varm lut med hydrogenutvikling.', paaHylla: true,
  },
  {
    id: 'B', formula: 'B', navn: 'bor', cas: '7440-42-8', fase: 's', klasse: ['ikke-metall'],
    trivial: [], synonymer: ['boron'], tetthet: 2.34, smp: 2077, kp: 4000, Hf: 0, Cp: 11.1, dHfus: 50.2, dHvap: 480, farge: '#3a2d28', former: ['pulver'],
    flammefarge: { hex: '#4be052', navn: 'grønn' }, ghs: ['GHS07'], H: ['H302'], signal: 'Advarsel',
    beskrivelse: 'Mørkebrunt, amorft halvmetall med svært høyt smeltepunkt. Brenner med grønn flamme.', paaHylla: true,
  },
  {
    id: 'I2', formula: 'I2', navn: 'jod', cas: '7553-56-2', fase: 's', klasse: ['ikke-metall'],
    trivial: ['jodkrystaller'], synonymer: ['iodine'], tetthet: 4.933, smp: 113.7, kp: 184.4, Hf: 0, Cp: 54.4, dHfus: 15.52, dHvap: 41.6,
    aq: { stoich: { I2: 1 }, logK: -2.88, dH: 22.6, k: 0.02 }, org: 1.5, etanol: 21.4,
    farge: '#2f2a3a', pulverfarge: '#3b2a45', former: ['krystaller'], bands: [{ nm: 520, eps: 690, fwhm: 95 }, { nm: 490, eps: 120, fwhm: 60 }],
    ghs: ['GHS07', 'GHS08', 'GHS09'], H: ['H302', 'H312', 'H332', 'H315', 'H319', 'H335', 'H372', 'H400'], signal: 'Fare',
    beskrivelse: 'Gråsvarte krystaller med metallskjær som gir fiolett damp ved svak oppvarming. Lite løselig i vann, men lett løselig i kaliumjodidløsning. Gir blåsvart farge med stivelse.', paaHylla: true,
  },
  {
    id: 'Br2', formula: 'Br2', navn: 'brom', cas: '7726-95-6', fase: 'l', klasse: ['ikke-metall'],
    trivial: ['bromvann'], synonymer: ['bromine'], tetthet: 3.1, smp: -7.2, kp: 58.8, Hf: 0, Cp: 75.7, dHfus: 10.57, dHvap: 29.96,
    aq: { stoich: { Br2: 1 }, s: [[0, 4], [20, 3.5], [54, 3.5]] }, org: 'fri', etanol: 'fri',
    farge: '#5a1206', former: [], bands: [{ nm: 415, eps: 165, fwhm: 100 }, { nm: 490, eps: 45, fwhm: 95 }],
    losning: { konsentrert: 0.2, vanlige: [0.02, 0.05, 0.1], merknad: 'Bromvann er mettet ved omtrent 0,2 mol/L.' },
    ghs: ['GHS05', 'GHS06', 'GHS09'], H: ['H314', 'H330', 'H400'], signal: 'Fare',
    beskrivelse: 'Mørk rødbrun væske med tung, oransjebrun og svært giftig damp. Etser kraftig. Bromvann brukes til å påvise dobbeltbindinger, og må håndteres i avtrekk.', paaHylla: true,
  },
];
