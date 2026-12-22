/**
 * Tabellverdier til oppslagsdelen, 25 °C der ikke annet står. Kilde: CRC Handbook of Chemistry and Physics (standardpotensialer,
 * syrekonstanter, løselighet) og vanlige omslagsområder for indikatorer.
 */

// ---------------------------------------------------------------- løselighet

export interface Ion { id: string; f: string; q: number; navn: string; kilde: string }
/** kilde: stoffet i skapet som gir ionet i en løsning. */
export const KATIONER: Ion[] = [
  { id: 'Na', f: 'Na', q: 1, navn: 'natrium', kilde: 'NaNO3' }, { id: 'K', f: 'K', q: 1, navn: 'kalium', kilde: 'KNO3' }, { id: 'NH4', f: 'NH4', q: 1, navn: 'ammonium', kilde: 'NH4NO3' },
  { id: 'Mg', f: 'Mg', q: 2, navn: 'magnesium', kilde: 'Mg(NO3)2' }, { id: 'Ca', f: 'Ca', q: 2, navn: 'kalsium', kilde: 'CaCl2' }, { id: 'Ba', f: 'Ba', q: 2, navn: 'barium', kilde: 'BaCl2' },
  { id: 'Al', f: 'Al', q: 3, navn: 'aluminium', kilde: 'Al(NO3)3' }, { id: 'Zn', f: 'Zn', q: 2, navn: 'sink', kilde: 'ZnSO4' }, { id: 'Fe2', f: 'Fe', q: 2, navn: 'jern(II)', kilde: 'FeSO4_7H2O' },
  { id: 'Fe3', f: 'Fe', q: 3, navn: 'jern(III)', kilde: 'FeCl3' }, { id: 'Cu', f: 'Cu', q: 2, navn: 'kobber(II)', kilde: 'CuSO4' }, { id: 'Ni', f: 'Ni', q: 2, navn: 'nikkel(II)', kilde: 'NiSO4' },
  { id: 'Pb', f: 'Pb', q: 2, navn: 'bly(II)', kilde: 'Pb(NO3)2' }, { id: 'Ag', f: 'Ag', q: 1, navn: 'sølv', kilde: 'AgNO3' },
];
export const ANIONER: Ion[] = [
  { id: 'NO3', f: 'NO3', q: -1, navn: 'nitrat', kilde: 'NaNO3' }, { id: 'CH3COO', f: 'CH3COO', q: -1, navn: 'acetat', kilde: 'CH3COONa' },
  { id: 'Cl', f: 'Cl', q: -1, navn: 'klorid', kilde: 'NaCl' }, { id: 'Br', f: 'Br', q: -1, navn: 'bromid', kilde: 'KBr' }, { id: 'I', f: 'I', q: -1, navn: 'jodid', kilde: 'KI' },
  { id: 'SO4', f: 'SO4', q: -2, navn: 'sulfat', kilde: 'Na2SO4' }, { id: 'CO3', f: 'CO3', q: -2, navn: 'karbonat', kilde: 'Na2CO3' }, { id: 'OH', f: 'OH', q: -1, navn: 'hydroksid', kilde: 'NaOH' },
  { id: 'PO4', f: 'PO4', q: -3, navn: 'fosfat', kilde: 'Na3PO4' }, { id: 'S', f: 'S', q: -2, navn: 'sulfid', kilde: 'Na2S' },
];
/** L > 1 g, T 0,01–1 g, U < 0,01 g per 100 mL. R = reagerer med vann eller med hverandre. */
export type Los = 'L' | 'T' | 'U' | 'R';
export interface Losrute { k: Los; g?: number; farge?: string; fargenavn?: string; merk?: string }
const H = '#f4f4f1', S = '#1d1b1a';
const r = (k: Los, g?: number, farge?: string, fargenavn?: string, merk?: string): Losrute => ({ k, g, farge, fargenavn, merk });
/** Bare det som ikke er lettløselig står her. */
export const LOSELIGHET: Record<string, Losrute> = {
  'Ag|CH3COO': r('L', 1.04, undefined, undefined, 'Så vidt lettløselig. Feller ut fra sterke løsninger.'),
  'Pb|Cl': r('T', 0.99, H, 'hvitt'), 'Ag|Cl': r('U', 0.00019, H, 'hvitt', 'Løses i ammoniakk. Blir grålilla i lys.'),
  'Pb|Br': r('T', 0.86, H, 'hvitt'), 'Ag|Br': r('U', 0.000014, '#efe9c8', 'kremgult'),
  'Pb|I': r('T', 0.076, '#f7c600', 'sterkt gult', 'Løses i varmt vann og faller ut som «gullregn» når det kjøles.'), 'Ag|I': r('U', 0.0000029, '#ece38c', 'gult'),
  'Cu|I': r('R', undefined, '#c9b79a', 'gråhvitt', 'Cu²⁺ oksiderer I⁻ til I₂, og kobber(I)jodid felles: 2Cu²⁺ + 4I⁻ → 2CuI(s) + I₂'), 'Fe3|I': r('R', undefined, undefined, undefined, 'Fe³⁺ oksiderer I⁻ til I₂: 2Fe³⁺ + 2I⁻ → 2Fe²⁺ + I₂'),
  'Ca|SO4': r('T', 0.21, H, 'hvitt'), 'Ba|SO4': r('U', 0.00031, H, 'hvitt'), 'Pb|SO4': r('U', 0.0044, H, 'hvitt'), 'Ag|SO4': r('T', 0.84, H, 'hvitt'),
  'Mg|CO3': r('T', 0.18, H, 'hvitt'), 'Ca|CO3': r('U', 0.00066, H, 'hvitt'), 'Ba|CO3': r('U', 0.0014, H, 'hvitt'), 'Al|CO3': r('R', undefined, H, 'hvitt', 'Gir aluminiumhydroksid og CO₂-gass i stedet for karbonat.'),
  'Zn|CO3': r('U', 0.0001, H, 'hvitt'), 'Fe2|CO3': r('U', 0.00006, '#c9d2bf', 'grågrønt', 'Blir brunt i luft.'), 'Fe3|CO3': r('R', undefined, '#a5552a', 'rustbrunt', 'Gir jern(III)hydroksid og CO₂-gass i stedet for karbonat.'),
  'Cu|CO3': r('U', 0.00015, '#6db6ad', 'blågrønt', 'Felles som basisk karbonat, Cu₂CO₃(OH)₂.'), 'Ni|CO3': r('U', 0.0043, '#a9d3a0', 'lysegrønt'), 'Pb|CO3': r('U', 0.00011, H, 'hvitt'), 'Ag|CO3': r('U', 0.0036, '#efe6b4', 'lysegult'),
  'Mg|OH': r('U', 0.00069, H, 'hvitt'), 'Ca|OH': r('T', 0.16, H, 'hvitt'), 'Al|OH': r('U', undefined, H, 'hvitt, geléaktig', 'Løses i overskudd av base til Al(OH)₄⁻.'), 'Zn|OH': r('U', 0.00004, H, 'hvitt, geléaktig', 'Løses i overskudd av base til Zn(OH)₄²⁻.'),
  'Fe2|OH': r('U', 0.00005, '#8fae93', 'grønt', 'Blir brunt i luft.'), 'Fe3|OH': r('U', undefined, '#a5552a', 'rustbrunt'), 'Cu|OH': r('U', undefined, '#5aa6d6', 'blått', 'Løses i ammoniakk til mørkeblått Cu(NH₃)₄²⁺.'), 'Ni|OH': r('U', 0.00015, '#9fd39a', 'eplegrønt'),
  'Pb|OH': r('U', 0.00012, H, 'hvitt', 'Løses i overskudd av base.'), 'Ag|OH': r('U', 0.0025, '#5b4030', 'brunt', 'Felles som sølvoksid, Ag₂O.'),
  'Mg|PO4': r('U', 0.00009, H, 'hvitt'), 'Ca|PO4': r('U', 0.00012, H, 'hvitt'), 'Ba|PO4': r('U', undefined, H, 'hvitt'), 'Al|PO4': r('U', undefined, H, 'hvitt'), 'Zn|PO4': r('U', undefined, H, 'hvitt'), 'Fe2|PO4': r('U', undefined, '#b9c9c9', 'blåhvitt'),
  'Fe3|PO4': r('U', undefined, '#efe6cf', 'gulhvitt'), 'Cu|PO4': r('U', undefined, '#8cc3dc', 'lyseblått'), 'Ni|PO4': r('U', undefined, '#a9d3a0', 'grønt'), 'Pb|PO4': r('U', undefined, H, 'hvitt'), 'Ag|PO4': r('U', 0.0006, '#efd64f', 'gult'),
  'Mg|S': r('R', undefined, undefined, undefined, 'Reagerer med vann til hydroksid og H₂S.'), 'Ca|S': r('R', undefined, undefined, undefined, 'Reagerer med vann til hydroksid og HS⁻.'), 'Al|S': r('R', undefined, H, 'hvitt', 'Gir aluminiumhydroksid og H₂S.'),
  'Zn|S': r('U', undefined, H, 'hvitt'), 'Fe2|S': r('U', undefined, S, 'svart'), 'Fe3|S': r('R', undefined, S, 'svart', 'Fe³⁺ oksiderer S²⁻. Det svarte er FeS blandet med svovel.'), 'Cu|S': r('U', undefined, S, 'svart'), 'Ni|S': r('U', undefined, S, 'svart'), 'Pb|S': r('U', undefined, S, 'svart'), 'Ag|S': r('U', undefined, S, 'svart'),
};
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
export function saltformel(k: Ion, a: Ion): { formel: string; nk: number; na: number } {
  const g = gcd(k.q, -a.q), nk = -a.q / g, na = k.q / g, del = (i: Ion, n: number) => (n === 1 ? i.f : /[A-Z].*[A-Z]|\d/.test(i.f) ? `(${i.f})${n}` : `${i.f}${n}`);
  return { formel: a.id === 'CH3COO' ? del(a, na) + del(k, nk) : del(k, nk) + del(a, na), nk, na };
}

// ---------------------------------------------------------------- spenningsrekka

/** [oksidert side], n, [redusert side], E° i V. Koeffisient 1 skrives ikke. */
export interface Halv { ox: [number, string][]; red: [number, string][]; n: number; E: number; metall?: boolean }
const hr = (ox: string, n: number, red: string, E: number, metall = false): Halv => {
  const les = (s: string) => s.split(' + ').map((d): [number, string] => { const m = /^(\d*)(.+)$/.exec(d)!; return [m[1] ? +m[1] : 1, m[2]]; });
  return { ox: les(ox), red: les(red), n, E, metall };
};
export const SPENNING: Halv[] = [
  hr('F₂(g)', 2, '2F⁻', 2.87), hr('S₂O₈²⁻', 2, '2SO₄²⁻', 2.01), hr('H₂O₂ + 2H⁺', 2, '2H₂O', 1.78), hr('MnO₄⁻ + 8H⁺', 5, 'Mn²⁺ + 4H₂O', 1.51), hr('Au³⁺', 3, 'Au(s)', 1.5, true),
  hr('Cl₂(g)', 2, '2Cl⁻', 1.36), hr('Cr₂O₇²⁻ + 14H⁺', 6, '2Cr³⁺ + 7H₂O', 1.36), hr('O₂(g) + 4H⁺', 4, '2H₂O', 1.23), hr('MnO₂(s) + 4H⁺', 2, 'Mn²⁺ + 2H₂O', 1.22), hr('Br₂(l)', 2, '2Br⁻', 1.07),
  hr('NO₃⁻ + 4H⁺', 3, 'NO(g) + 2H₂O', 0.96), hr('Hg²⁺', 2, 'Hg(l)', 0.85, true), hr('ClO⁻ + H₂O', 2, 'Cl⁻ + 2OH⁻', 0.81), hr('Ag⁺', 1, 'Ag(s)', 0.8, true), hr('Fe³⁺', 1, 'Fe²⁺', 0.77), hr('O₂(g) + 2H⁺', 2, 'H₂O₂', 0.7),
  hr('MnO₄⁻ + 2H₂O', 3, 'MnO₂(s) + 4OH⁻', 0.6), hr('I₂(s)', 2, '2I⁻', 0.54), hr('Cu⁺', 1, 'Cu(s)', 0.52), hr('O₂(g) + 2H₂O', 4, '4OH⁻', 0.4), hr('Cu²⁺', 2, 'Cu(s)', 0.34, true), hr('AgCl(s)', 1, 'Ag(s) + Cl⁻', 0.22),
  hr('Cu²⁺', 1, 'Cu⁺', 0.15), hr('Sn⁴⁺', 2, 'Sn²⁺', 0.15), hr('S₄O₆²⁻', 2, '2S₂O₃²⁻', 0.08), hr('2H⁺', 2, 'H₂(g)', 0, true), hr('Pb²⁺', 2, 'Pb(s)', -0.13, true), hr('Sn²⁺', 2, 'Sn(s)', -0.14, true), hr('Ni²⁺', 2, 'Ni(s)', -0.26, true),
  hr('Co²⁺', 2, 'Co(s)', -0.28, true), hr('PbSO₄(s)', 2, 'Pb(s) + SO₄²⁻', -0.36), hr('Cd²⁺', 2, 'Cd(s)', -0.4, true), hr('Fe²⁺', 2, 'Fe(s)', -0.45, true), hr('S(s)', 2, 'S²⁻', -0.48), hr('Cr³⁺', 3, 'Cr(s)', -0.74, true), hr('Zn²⁺', 2, 'Zn(s)', -0.76, true),
  hr('2H₂O', 2, 'H₂(g) + 2OH⁻', -0.83), hr('Mn²⁺', 2, 'Mn(s)', -1.19, true), hr('Al³⁺', 3, 'Al(s)', -1.66, true), hr('Mg²⁺', 2, 'Mg(s)', -2.37, true), hr('Na⁺', 1, 'Na(s)', -2.71, true), hr('Ca²⁺', 2, 'Ca(s)', -2.87, true), hr('Ba²⁺', 2, 'Ba(s)', -2.91, true),
  hr('K⁺', 1, 'K(s)', -2.93, true), hr('Li⁺', 1, 'Li(s)', -3.04, true),
];

// ---------------------------------------------------------------- indikatorer

export interface Indikator { navn: string; omslag: [fra: number, til: number][]; farger: string[]; ord: string[]; sub?: string }
export const INDIKATORER: Indikator[] = [
  { navn: 'Tymolblått', omslag: [[1.2, 2.8], [8, 9.6]], farger: ['#d8404a', '#f0cf3e', '#2f63b8'], ord: ['rød', 'gul', 'blå'], sub: 'tymolblatt' },
  { navn: 'Bromfenolblått', omslag: [[3, 4.6]], farger: ['#f0d23e', '#5b4db3'], ord: ['gul', 'blåfiolett'], sub: 'bromfenolblatt' },
  { navn: 'Metyloransje', omslag: [[3.1, 4.4]], farger: ['#dd4030', '#f3b83a'], ord: ['rød', 'gul'], sub: 'metyloransje' },
  { navn: 'Bromkresolgrønt', omslag: [[3.8, 5.4]], farger: ['#f0d23e', '#2d70b5'], ord: ['gul', 'blå'], sub: 'bromkresolgront' },
  { navn: 'Metylrødt', omslag: [[4.4, 6.2]], farger: ['#dc3450', '#f4d13c'], ord: ['rød', 'gul'], sub: 'metylrodt' },
  { navn: 'Lakmus', omslag: [[5, 8]], farger: ['#d1404f', '#4a62b5'], ord: ['rød', 'blå'], sub: 'lakmus' },
  { navn: 'Bromtymolblått', omslag: [[6, 7.6]], farger: ['#f1cf38', '#2766b4'], ord: ['gul', 'blå'], sub: 'bromtymolblatt' },
  { navn: 'Fenolrødt', omslag: [[6.8, 8.4]], farger: ['#f3cd3a', '#d6334f'], ord: ['gul', 'rød'], sub: 'fenolrodt' },
  { navn: 'Fenolftalein', omslag: [[8.2, 10]], farger: ['#f7f7f7', '#d9338f'], ord: ['fargeløs', 'rosa'], sub: 'fenolftalein' },
  { navn: 'Tymolftalein', omslag: [[9.3, 10.5]], farger: ['#f7f7f7', '#2b5fc0'], ord: ['fargeløs', 'blå'], sub: 'tymolftalein' },
  { navn: 'Universalindikator', omslag: [[1, 3], [3, 5], [5, 6.5], [6.5, 7.5], [7.5, 9], [9, 11], [11, 13]], farger: ['#d32f2f', '#ea6a2b', '#f2a62f', '#e9d63d', '#6fae45', '#2f8c84', '#2f62ab', '#553a86'], ord: ['rød', 'rødoransje', 'oransje', 'gul', 'grønn', 'blågrønn', 'blå', 'fiolett'], sub: 'universalindikator' },
  { navn: 'Rødkålsaft', omslag: [[2, 4], [5, 7.2], [7.5, 9], [10, 11.5], [12, 13.5]], farger: ['#d2325a', '#a8519b', '#5f63b5', '#2f86a6', '#4a9b5a', '#c9c43c'], ord: ['rød', 'fiolett', 'blå', 'blågrønn', 'grønn', 'gul'], sub: 'rodkalsaft' },
];

// ---------------------------------------------------------------- syrer

export interface Syre { navn: string; syre: string; base: string; pKa: number | null }
const sy = (navn: string, syre: string, base: string, pKa: number | null): Syre => ({ navn, syre, base, pKa });
export const SYRER: Syre[] = [
  sy('Perklorsyre', 'HClO4', 'ClO4-', null), sy('Hydrogenjodid', 'HI', 'I-', null), sy('Hydrogenbromid', 'HBr', 'Br-', null), sy('Saltsyre', 'HCl', 'Cl-', null), sy('Svovelsyre', 'H2SO4', 'HSO4-', null), sy('Salpetersyre', 'HNO3', 'NO3-', null),
  sy('Oksoniumion', 'H3O+', 'H2O', 0), sy('Trikloreddiksyre', 'CCl3COOH', 'CCl3COO-', 0.66), sy('Oksalsyre', 'H2C2O4', 'HC2O4-', 1.25), sy('Svovelsyrling', 'H2SO3', 'HSO3-', 1.85), sy('Hydrogensulfation', 'HSO4-', 'SO4-2', 1.99), sy('Fosforsyre', 'H3PO4', 'H2PO4-', 2.16),
  sy('Jern(III)ion', 'Fe(H2O)6+3', 'Fe(H2O)5OH+2', 2.2), sy('Kloreddiksyre', 'CH2ClCOOH', 'CH2ClCOO-', 2.87), sy('Salisylsyre', 'HOC6H4COOH', 'HOC6H4COO-', 2.98), sy('Vinsyre', 'H2C4H4O6', 'HC4H4O6-', 2.98), sy('Sitronsyre', 'H3C6H5O7', 'H2C6H5O7-', 3.13), sy('Hydrogenfluorid (flussyre)', 'HF', 'F-', 3.2),
  sy('Salpetersyrling', 'HNO2', 'NO2-', 3.25), sy('Acetylsalisylsyre', 'C9H8O4', 'C9H7O4-', 3.5), sy('Metansyre (maursyre)', 'HCOOH', 'HCOO-', 3.75), sy('Hydrogenoksalation', 'HC2O4-', 'C2O4-2', 3.81), sy('Melkesyre', 'C3H6O3', 'C3H5O3-', 3.86), sy('Askorbinsyre (C-vitamin)', 'C6H8O6', 'C6H7O6-', 4.04), sy('Benzosyre', 'C6H5COOH', 'C6H5COO-', 4.2),
  sy('Etansyre (eddiksyre)', 'CH3COOH', 'CH3COO-', 4.76), sy('Dihydrogensitration', 'H2C6H5O7-', 'HC6H5O7-2', 4.76), sy('Propansyre', 'C2H5COOH', 'C2H5COO-', 4.87), sy('Aluminiumion', 'Al(H2O)6+3', 'Al(H2O)5OH+2', 5), sy('Karbonsyre (CO₂ i vann)', 'H2CO3', 'HCO3-', 6.35), sy('Hydrogensitration', 'HC6H5O7-2', 'C6H5O7-3', 6.4), sy('Hydrogensulfid', 'H2S', 'HS-', 7.05), sy('Hydrogensulfition', 'HSO3-', 'SO3-2', 7.2),
  sy('Dihydrogenfosfation', 'H2PO4-', 'HPO4-2', 7.21), sy('Hypoklorsyrling', 'HClO', 'ClO-', 7.4), sy('Hydrogencyanid (blåsyre)', 'HCN', 'CN-', 9.21), sy('Ammoniumion', 'NH4+', 'NH3', 9.25), sy('Borsyre', 'H3BO3', 'B(OH)4-', 9.27), sy('Fenol', 'C6H5OH', 'C6H5O-', 9.99), sy('Hydrogenkarbonation', 'HCO3-', 'CO3-2', 10.33), sy('Metylammoniumion', 'CH3NH3+', 'CH3NH2', 10.66),
  sy('Hydrogenperoksid', 'H2O2', 'HO2-', 11.62), sy('Hydrogenfosfation', 'HPO4-2', 'PO4-3', 12.32), sy('Vann', 'H2O', 'OH-', 14),
];
