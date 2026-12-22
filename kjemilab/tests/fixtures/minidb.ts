/** Liten, selvstendig kjemidatabase for kjernetestene. Konstantene deles med PHREEQC-fasiten (tools/kjemi/konstanter.json). Hf, Cp: CRC. */
import K from '../../tools/kjemi/konstanter.json';
import type { AqSpeciesDef, ComponentDef, Dissolution, Form, KineticReaction, Substance } from '../../src/chem/types.ts';
import { ChemDb, type KjemiData } from '../../src/chem/db.ts';

const c = (id: string, formula: string, charge: number, navn: string, Hf: number, lambda0?: number, x: Partial<ComponentDef> = {}): ComponentDef => ({ id, formula, charge, navn, Hf, lambda0, ...x });
const components: ComponentDef[] = [
  c('H+', 'H', 1, 'hydrogenion', 0, 349.6), c('Na+', 'Na', 1, 'natriumion', -240.1, 50.1), c('K+', 'K', 1, 'kaliumion', -252.4, 73.5),
  c('NH4+', 'NH4', 1, 'ammoniumion', -132.5, 73.5), c('Ca+2', 'Ca', 2, 'kalsiumion', -542.8, 119), c('Mg+2', 'Mg', 2, 'magnesiumion', -466.9, 106),
  c('Ba+2', 'Ba', 2, 'bariumion', -537.6, 127.3), c('Al+3', 'Al', 3, 'aluminiumion', -531, 183), c('Ag+', 'Ag', 1, 'sølvion', 105.6, 61.9),
  c('Cu+2', 'Cu', 2, 'kobber(II)ion', 64.8, 107.2, { bands: [{ nm: 810, eps: 12, fwhm: 240 }] }), c('Fe+3', 'Fe', 3, 'jern(III)ion', -48.5, 204),
  c('Zn+2', 'Zn', 2, 'sinkion', -153.9, 105.6),
  c('Cl-', 'Cl', -1, 'kloridion', -167.2, 76.3), c('NO3-', 'NO3', -1, 'nitration', -207.4, 71.4), c('SO4-2', 'SO4', -2, 'sulfation', -909.3, 160),
  c('CO3-2', 'CO3', -2, 'karbonation', -677.1, 138.6), c('PO4-3', 'PO4', -3, 'fosfation', -1277.4, 278.4), c('CH3COO-', 'CH3COO', -1, 'etanation', -486.0, 40.9),
  c('SCN-', 'SCN', -1, 'tiocyanation', 76.4, 66), c('I-', 'I', -1, 'jodidion', -55.2, 76.8),
  c('I2', 'I2', 0, 'jod', 22.6, 0, { kow: 500, bands: [{ nm: 460, eps: 746, fwhm: 110 }], bandsOrg: [{ nm: 520, eps: 900, fwhm: 95 }], gass: 'I2' }),
  c('O2', 'O2', 0, 'oksygen', -11.7, 0, { gass: 'O2' }), c('etanol', 'C2H5OH', 0, 'etanol', -288.3), c('glukose', 'C6H12O6', 0, 'glukose', -1262.2),
];

const s = (id: string, formula: string, navn: string, fase: 's' | 'l' | 'g', Hf: number | undefined, x: Partial<Substance> = {}): Substance => ({
  id, formula, navn, fase, Hf, trivial: [], synonymer: [], klasse: ['salt'], farge: '#ffffff', ghs: [], beskrivelse: '', paaHylla: true,
  former: fase === 's' ? ['pulver', 'krystaller'] as Form[] : [], ...x,
});
const aq = (stoich: Record<string, number>, x: Partial<Dissolution> = {}): Dissolution => ({ stoich, ...x });
const tung = (id: string): Dissolution => { const f = K.faste.find((q) => q.id === id)!; return { stoich: f.stoich as unknown as Record<string, number>, h2o: f.h2o, logK: f.logK, dH: f.dH }; };

const substances: Substance[] = [
  s('H2O', 'H2O', 'vann', 'l', -285.83, { Cp: 75.3, tetthet: 0.998, smp: 0, kp: 100, dHfus: 6.01, dHvap: 40.65 }),
  s('HCl', 'HCl', 'hydrogenklorid', 'g', -92.3, { Cp: 29.1, kp: -85, aq: aq({ 'H+': 1, 'Cl-': 1 }, { fri: true }) }),
  s('H2SO4', 'H2SO4', 'svovelsyre', 'l', -814, { Cp: 138.9, tetthet: 1.83, kp: 337, aq: aq({ 'H+': 2, 'SO4-2': 1 }, { fri: true }) }),
  s('HNO3', 'HNO3', 'salpetersyre', 'l', -174.1, { tetthet: 1.51, aq: aq({ 'H+': 1, 'NO3-': 1 }, { fri: true }) }),
  s('H3PO4', 'H3PO4', 'fosforsyre', 's', -1284.4, { aq: aq({ 'H+': 3, 'PO4-3': 1 }, { fri: true }) }),
  s('etansyre', 'CH3COOH', 'etansyre', 'l', -484.3, { Cp: 123.3, tetthet: 1.049, smp: 16.6, kp: 117.9, dHvap: 23.7, dHfus: 11.7, aq: aq({ 'H+': 1, 'CH3COO-': 1 }, { fri: true }) }),
  s('NH3', 'NH3', 'ammoniakk', 'g', -45.9, { Cp: 35.1, aq: aq({ 'NH4+': 1, 'H+': -1 }, { fri: true }) }),
  s('CO2', 'CO2', 'karbondioksid', 'g', -393.5, { Cp: 37.1, aq: aq({ 'CO3-2': 1, 'H+': 2 }, { h2o: -1 }) }),
  s('O2', 'O2', 'oksygen', 'g', 0, { Cp: 29.4, aq: aq({ O2: 1 }) }), s('H2', 'H2', 'hydrogen', 'g', 0, { Cp: 28.8 }),
  s('NaOH', 'NaOH', 'natriumhydroksid', 's', -425.8, { Cp: 59.5, tetthet: 2.13, aq: aq({ 'Na+': 1, 'H+': -1 }, { h2o: 1, s: [[0, 42], [20, 109], [60, 174], [100, 347]] }) }),
  s('NaCl', 'NaCl', 'natriumklorid', 's', -411.2, { Cp: 50.5, tetthet: 2.17, aq: aq({ 'Na+': 1, 'Cl-': 1 }, { s: [[0, 35.7], [25, 36], [60, 37.1], [100, 39.2]] }) }),
  s('KNO3', 'KNO3', 'kaliumnitrat', 's', -494.6, { Cp: 96.4, tetthet: 2.11, aq: aq({ 'K+': 1, 'NO3-': 1 }, { s: [[0, 13.3], [20, 31.6], [40, 63.9], [60, 110], [80, 169], [100, 246]] }) }),
  s('NH4Cl', 'NH4Cl', 'ammoniumklorid', 's', -314.4, { Cp: 84.1, tetthet: 1.52, aq: aq({ 'NH4+': 1, 'Cl-': 1 }, { s: [[0, 29.4], [20, 37.2], [60, 55.2], [100, 77.3]] }) }),
  s('Na2CO3', 'Na2CO3', 'natriumkarbonat', 's', -1130.7, { tetthet: 2.54, aq: aq({ 'Na+': 2, 'CO3-2': 1 }, { s: [[0, 7], [20, 21.5], [35, 49], [100, 45.5]] }) }),
  s('NaHCO3', 'NaHCO3', 'natriumhydrogenkarbonat', 's', -950.8, { tetthet: 2.2, aq: aq({ 'Na+': 1, 'H+': 1, 'CO3-2': 1 }, { s: [[0, 6.9], [20, 9.6], [60, 16.4]] }) }),
  s('NaCH3COO', 'NaCH3COO', 'natriumetanoat', 's', -708.8, { aq: aq({ 'Na+': 1, 'CH3COO-': 1 }, { s: [[0, 36.2], [20, 46.4], [100, 170]] }) }),
  s('CuSO4_5H2O', 'CuSO4·5H2O', 'kobber(II)sulfat-pentahydrat', 's', -2279.7, { tetthet: 2.29, farge: '#1f6fd0', aq: aq({ 'Cu+2': 1, 'SO4-2': 1 }, { h2o: 5, s: [[0, 23.1], [20, 32], [60, 61.8], [100, 114]] }) }),
  s('CuSO4', 'CuSO4', 'kobber(II)sulfat', 's', -771.4, { tetthet: 3.6, farge: '#eef0ee', aq: aq({ 'Cu+2': 1, 'SO4-2': 1 }, { s: [[0, 14.3], [20, 20.7], [100, 75.4]] }) }),
  s('AgNO3', 'AgNO3', 'sølvnitrat', 's', -124.4, { aq: aq({ 'Ag+': 1, 'NO3-': 1 }, { s: [[0, 122], [20, 216], [100, 733]] }) }),
  s('BaCl2', 'BaCl2', 'bariumklorid', 's', -855, { aq: aq({ 'Ba+2': 1, 'Cl-': 2 }, { s: [[0, 31.2], [20, 35.8], [100, 59.4]] }) }),
  s('Na2SO4', 'Na2SO4', 'natriumsulfat', 's', -1387.1, { aq: aq({ 'Na+': 2, 'SO4-2': 1 }, { s: [[0, 4.9], [20, 19.5], [32, 49.7], [100, 42.7]] }) }),
  s('CaCl2', 'CaCl2', 'kalsiumklorid', 's', -795.4, { aq: aq({ 'Ca+2': 1, 'Cl-': 2 }, { s: [[0, 59.5], [20, 74.5], [100, 159]] }) }),
  s('AlCl3', 'AlCl3', 'aluminiumklorid', 's', -704.2, { aq: aq({ 'Al+3': 1, 'Cl-': 3 }, { s: [[20, 45.8]] }) }),
  s('FeCl3', 'FeCl3', 'jern(III)klorid', 's', -399.5, { aq: aq({ 'Fe+3': 1, 'Cl-': 3 }, { s: [[20, 91.8]] }) }),
  s('KSCN', 'KSCN', 'kaliumtiocyanat', 's', -200.2, { aq: aq({ 'K+': 1, 'SCN-': 1 }, { s: [[20, 217]] }) }),
  s('KI', 'KI', 'kaliumjodid', 's', -327.9, { aq: aq({ 'K+': 1, 'I-': 1 }, { s: [[20, 144]] }) }),
  s('AgCl', 'AgCl', 'sølvklorid', 's', -127, { tetthet: 5.56, aq: tung('AgCl') }), s('BaSO4', 'BaSO4', 'bariumsulfat', 's', -1473.2, { tetthet: 4.49, aq: tung('BaSO4') }),
  s('CaCO3', 'CaCO3', 'kalsiumkarbonat', 's', -1207.6, { tetthet: 2.71, former: ['pulver', 'biter'], aq: { ...tung('CaCO3') } }),
  s('CaSO4_2H2O', 'CaSO4·2H2O', 'kalsiumsulfat-dihydrat', 's', -2022.6, { tetthet: 2.32, aq: tung('CaSO4_2H2O') }),
  s('Cu(OH)2', 'Cu(OH)2', 'kobber(II)hydroksid', 's', undefined, { tetthet: 3.36, farge: '#4aa3df', aq: tung('Cu(OH)2') }),
  s('Al(OH)3', 'Al(OH)3', 'aluminiumhydroksid', 's', undefined, { tetthet: 2.42, aq: tung('Al(OH)3') }),
  s('Mg(OH)2', 'Mg(OH)2', 'magnesiumhydroksid', 's', undefined, { tetthet: 2.34, aq: tung('Mg(OH)2') }),
  s('Ca(OH)2', 'Ca(OH)2', 'kalsiumhydroksid', 's', undefined, { tetthet: 2.21, aq: tung('Ca(OH)2') }),
  s('Fe(OH)3', 'Fe(OH)3', 'jern(III)hydroksid', 's', undefined, { tetthet: 3.4, farge: '#a0522d', aq: tung('Fe(OH)3') }),
  s('Mg', 'Mg', 'magnesium', 's', 0, { Cp: 24.9, tetthet: 1.74, farge: '#c8c8c8', metallisk: true, former: ['band', 'pulver'], brenner: { Tign: 473, flamme: '#ffffff' } }),
  s('Zn', 'Zn', 'sink', 's', 0, { Cp: 25.4, tetthet: 7.13, farge: '#a8adb0', metallisk: true, former: ['strimmel', 'granulat'] }),
  s('Cu', 'Cu', 'kobber', 's', 0, { Cp: 24.4, tetthet: 8.96, farge: '#b87333', metallisk: true, former: ['strimmel'] }),
  s('S', 'S', 'svovel', 's', 0, { Cp: 22.6, tetthet: 2.07, smp: 115.2, kp: 444.6, dHfus: 1.72, farge: '#e8d030', former: ['pulver'] }),
  s('MgO', 'MgO', 'magnesiumoksid', 's', -601.6, { tetthet: 3.6 }),
  s('I2', 'I2', 'jod', 's', 0, { Cp: 54.4, tetthet: 4.93, smp: 113.7, kp: 184.4, dHfus: 15.5, dHvap: 41.6, farge: '#3a3a45', org: 1.4, etanol: 21, former: ['krystaller'], bands: [{ nm: 520, eps: 850, fwhm: 100 }], aq: aq({ I2: 1 }, { s: [[20, 0.029], [50, 0.078], [100, 0.45]] }) }),
  s('glukose', 'C6H12O6', 'glukose', 's', -1273.3, { tetthet: 1.54, aq: aq({ glukose: 1 }, { s: [[20, 90], [50, 244]] }) }),
  s('etanol', 'C2H5OH', 'etanol', 'l', -277.6, { Cp: 112.3, tetthet: 0.789, smp: -114, kp: 78.3, dHvap: 38.6, aq: aq({ etanol: 1 }, { fri: true }), brenner: { Tign: 363, flamme: '#5a8cff' } }),
  s('heksan', 'C6H14', 'heksan', 'l', -198.7, { Cp: 195.6, tetthet: 0.661, smp: -95, kp: 68.7, dHvap: 28.9, org: 'fri' }),
  s('eddik', '', 'eddik', 'l', undefined, { blanding: { per: '100g', deler: [{ sub: 'etansyre', g: 7 }], tetthet: 1.01 } }),
];

/** Nok kinetikk til å prøve reaksjonsdelen: metall i syre, fortrengning, forbrenning. */
const reactions: KineticReaction[] = [
  {
    id: 'mg-syre', navn: 'Magnesium i syre', type: ['redoks', 'gassutvikling'], stoich: { 's:Mg': -1, 'aq:H+': -2, 'aq:Mg+2': 1, 'g:H2': 1 },
    rate: (x) => 2e-5 * x.area('Mg') * x.c('aq:H+') * x.arr(20), ligning: 'Mg(s) + 2H⁺(aq) → Mg²⁺(aq) + H₂(g)', observasjon: 'Det bobler kraftig.', forklaring: 'Magnesium reduserer hydrogenioner.',
  },
  {
    id: 'zn-cu', navn: 'Sink fortrenger kobber', type: ['redoks'], stoich: { 's:Zn': -1, 'aq:Cu+2': -1, 'aq:Zn+2': 1, 's:Cu': 1 },
    rate: (x) => 2e-5 * x.area('Zn') * x.c('aq:Cu+2'), ligning: 'Zn(s) + Cu²⁺(aq) → Zn²⁺(aq) + Cu(s)', observasjon: 'Sinken får et belegg av kobber.', forklaring: 'Sink er et sterkere reduksjonsmiddel.', effekter: { paa: 'Zn', form: 'belegg' },
  },
  {
    id: 'mg-brenner', navn: 'Magnesium brenner', type: ['forbrenning'], stoich: { 's:Mg': -2, 'g:O2': -1, 's:MgO': 2 },
    rate: (x) => (x.tent || x.T > 746 || x.mem.mgBrenner ? ((x.mem.mgBrenner = 1), 0.002 * Math.min(1, x.c('g:O2') / 0.1)) : 0), ligning: '2Mg(s) + O₂(g) → 2MgO(s)', observasjon: 'Magnesium brenner med et blendende hvitt lys.', forklaring: 'Sterkt eksoterm.',
    effekter: { lys: { farge: '#ffffff', styrke: 5 }, flamme: { farge: '#ffffff', type: 'metall' }, roeyk: { farge: '#ffffff', styrke: 1 } },
  },
];

export const miniData: KjemiData = { components, species: K.species as unknown as AqSpeciesDef[], substances, reactions, couples: [], redoks: null };
export const miniDb = new ChemDb(miniData);
