/** Karbohydrater. Fysiske data: CRC Handbook og NIST WebBook (via python-pakken `chemicals`) der annet ikke er nevnt. */
import type { Substance } from '../../../types.ts';

// prettier-ignore
export const KARBOHYDRATER: Substance[] = [
  {
    id: 'glukose', formula: 'C6H12O6', navn: 'D-glukose',
    trivial: ['druesukker', 'glukose', 'blodsukker', 'dekstrose', 'Dextro Energy'], synonymer: ['glucose', 'dextrose', 'D-glucose', 'dextrosol'], cas: '50-99-7',
    fase: 's', tetthet: 1.54, smp: 146, Hf: -1273.3,
    klasse: ['organisk', 'biomolekyl'], former: ['pulver', 'krystaller'], farge: '#ffffff', etanol: 0.6,
    aq: { stoich: { glukose: 1 }, s: [[0, 54], [20, 90], [25, 103], [30, 120], [40, 162], [50, 244], [70, 358], [90, 556]] },
    losning: { vanlige: [0.1, 0.5, 1] },
    ghs: [],
    beskrivelse: 'Hvitt, søtt pulver. Monosakkarid og energikilde i kroppen, reduserende sukker som gir rødt bunnfall med Fehlings væske.', paaHylla: true,
  },
  {
    id: 'fruktose', formula: 'C6H12O6', navn: 'D-fruktose',
    trivial: ['fruktsukker', 'fruktose'], synonymer: ['fructose', 'D-fructose', 'levulose'], cas: '57-48-7',
    fase: 's', tetthet: 1.6, smp: 93, Hf: -1265.6,
    klasse: ['organisk', 'biomolekyl'], former: ['pulver', 'krystaller'], farge: '#ffffff', etanol: 5,
    aq: { stoich: { fruktose: 1 }, s: [[20, 375], [25, 407], [30, 441], [40, 538], [50, 655]] },
    ghs: [],
    beskrivelse: 'Hvite, svært søte krystaller. Monosakkarid i frukt og honning. Isomer med glukose, men er en ketose.', paaHylla: true,
  },
  {
    id: 'galaktose', formula: 'C6H12O6', navn: 'D-galaktose',
    trivial: ['galaktose', 'melkesukkerdel'], synonymer: ['galactose', 'D-galactose'], cas: '59-23-4',
    fase: 's', tetthet: 1.5, smp: 170, Hf: -1286.3,
    klasse: ['organisk', 'biomolekyl'], former: ['pulver', 'krystaller'], farge: '#ffffff', etanol: 0.1,
    aq: { stoich: { galaktose: 1 }, s: [[0, 10.3], [20, 47], [25, 68]] },
    ghs: [],
    beskrivelse: 'Hvitt pulver. Monosakkarid som sammen med glukose bygger opp laktose.', paaHylla: true,
  },
  {
    id: 'sakkarose', formula: 'C12H22O11', navn: 'sakkarose',
    trivial: ['sukker', 'vanlig sukker', 'farin', 'melis', 'hvitt sukker', 'rørsukker', 'roesukker', 'strøsukker', 'perlesukker', 'kandis'], synonymer: ['sucrose', 'sugar', 'cane sugar', 'table sugar', 'saccharose', 'flormelis', 'kjøkkensukker', 'kandissukker', 'sukkerspinn'], cas: '57-50-1',
    fase: 's', tetthet: 1.581, smp: 185.5, Hf: -2226.1,
    klasse: ['organisk', 'biomolekyl'], former: ['krystaller', 'pulver', 'biter'], farge: '#ffffff', etanol: 0.6,
    brenner: { Tign: 350, flamme: 'gul' },
    aq: { stoich: { sakkarose: 1 }, s: [[0, 179], [20, 204], [40, 238], [60, 287], [80, 362], [100, 487]] },
    losning: { vanlige: [0.1, 0.5, 1] },
    ghs: [],
    beskrivelse: 'Hvite, søte krystaller. Disakkarid av glukose og fruktose, ikke reduserende. Forkuller med konsentrert svovelsyre.', paaHylla: true,
  },
  // Hf fra forbrenningsentalpien −5645,5 kJ/mol
  {
    id: 'maltose', formula: 'C12H22O11', navn: 'maltose',
    trivial: ['maltsukker'], synonymer: ['malt sugar'], cas: '69-79-4',
    fase: 's', tetthet: 1.54, smp: 103, Hf: -2220.9,
    klasse: ['organisk', 'biomolekyl'], former: ['pulver', 'krystaller'], farge: '#ffffff', etanol: 0.5,
    aq: { stoich: { maltose: 1 }, s: [[20, 108], [60, 177]] },
    ghs: [],
    beskrivelse: 'Hvitt pulver med svakt søt smak. Disakkarid av to glukoseenheter, dannes når amylase bryter ned stivelse.', paaHylla: true,
  },
  {
    id: 'laktose', formula: 'C12H22O11', navn: 'laktose',
    trivial: ['melkesukker'], synonymer: ['lactose', 'milk sugar'], cas: '63-42-3',
    fase: 's', tetthet: 1.52, smp: 201.5, Hf: -2236.7,
    klasse: ['organisk', 'biomolekyl'], former: ['pulver', 'krystaller'], farge: '#ffffff', etanol: 0.01,
    aq: { stoich: { laktose: 1 }, s: [[0, 11.9], [15, 16.9], [25, 21.6], [39, 31.5], [49, 42.4], [64, 65.8], [74, 86.2], [89, 139]] },
    ghs: [],
    beskrivelse: 'Hvitt, lite søtt pulver. Disakkarid i melk som brytes ned av enzymet laktase.', paaHylla: true,
  },
  // Hf fra brennverdien 17,48 kJ/g
  {
    id: 'dekstrin', formula: 'C6H10O5', navn: 'dekstrin',
    trivial: ['maltodekstrin', 'dekstriner'], synonymer: ['dextrin', 'maltodextrin'], cas: '9004-53-9',
    fase: 's', tetthet: 1.45, Hf: -955.6,
    klasse: ['organisk', 'biomolekyl'], former: ['pulver'], farge: '#f6efda',
    brenner: { Tign: 400, flamme: 'gul' },
    aq: { stoich: { dekstrin: 1 }, s: [[0, 40], [20, 60], [100, 200]], feller: false },
    ghs: [],
    beskrivelse: 'Gulhvitt pulver av oppkuttet stivelse. Løses lett i vann og gir rødbrun farge med jod. Dannes i brødskorpe og når amylase bryter ned stivelse. Mengden regnes per glukoseenhet.', paaHylla: true,
  },
  {
    id: 'stivelse', formula: 'C6H10O5', navn: 'stivelse',
    trivial: ['potetmel', 'maisenna', 'potetstivelse', 'maisstivelse', 'maizena', 'løselig stivelse', 'amylopektin'], synonymer: ['starch', 'corn starch', 'amylose', 'potato starch', 'soluble starch', 'amylopectin'], cas: '9005-25-8',
    fase: 's', tetthet: 1.5, Hf: -955.6,
    klasse: ['organisk', 'biomolekyl'], former: ['pulver', 'krystaller'], farge: '#ffffff',
    brenner: { Tign: 410, flamme: 'gul' },
    // Stivelseskorn løses ikke i kaldt vann, uansett hvor lenge man rører. Veien inn i væska går gjennom forklistring: over 58–68 °C
    // sveller kornene og brister (reaksjonen «forklistring»). Den forklistrede stivelsen blir værende i væska også når den kjøles ned,
    // så tallene her gjelder den formen, ikke kornene. Derfor hopper motoren over vanlig oppløsning av stivelse.
    aq: { stoich: { stivelse: 1 }, s: [[0, 40], [100, 60]], feller: false },
    losning: { vanlige: [], merknad: 'Løses ved å koke opp en 1 % oppslemming.' },
    ghs: [],
    beskrivelse: 'Hvitt, matt pulver uten smak. Polysakkarid av glukose i potet, korn og mais, påvises med jod som gir blåsvart farge. Mengden regnes per glukoseenhet.', paaHylla: true,
  },
  {
    id: 'cellulose', formula: 'C6H10O5', navn: 'cellulose',
    trivial: ['bomull', 'papir', 'filterpapir', 'vatt', 'bomullsdott', 'tremasse', 'kopipapir', 'avispapir', 'kaffefilter', 'tørkepapir', 'kjøkkenpapir', 'kjøkkenrull', 'toalettpapir', 'dopapir', 'papp', 'lin'], synonymer: ['cotton', 'paper', 'cotton wool', 'pappeske', 'Q-tips', 't-skjorte', 'bomullsskjorte', 'hyssing', 'avis'], cas: '9004-34-6',
    fase: 's', tetthet: 1.5, Hf: -963,
    klasse: ['organisk', 'biomolekyl', 'polymer'], former: ['fiber', 'pulver', 'strimmel'], farge: '#ffffff',
    brenner: { Tign: 230, flamme: 'gul' },
    ghs: [],
    beskrivelse: 'Hvite fibre. Polysakkarid i planter, bomull og papir, uløselig i vann. Mengden regnes per glukoseenhet.', paaHylla: true,
  },
];
