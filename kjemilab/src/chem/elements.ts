/** Grunnstoffene. Atommasser: IUPAC forkortede standardverdier (2021); for grunnstoff uten stabile isotoper massetallet til en langlivet isotop. */
export type GrunnstoffKategori =
  | 'ikke-metall' | 'halvmetall' | 'alkalimetall' | 'jordalkalimetall' | 'innskuddsmetall' | 'metall'
  | 'halogen' | 'edelgass' | 'lantanoid' | 'aktinoid';

export interface Grunnstoff {
  nr: number;
  symbol: string;
  navn: string;
  /** g/mol */
  masse: number;
  /** 1–18. null for f-blokken (La og Ac står i gruppe 3). */
  gruppe: number | null;
  periode: number;
  kategori: GrunnstoffKategori;
  /** Pauling. null når verdien ikke er bestemt. */
  elektronegativitet: number | null;
  /** Fase ved 25 °C og 1 atm. */
  fase: 's' | 'l' | 'g';
}

type Rad = [number, string, string, number, number | null, number, GrunnstoffKategori, number | null, 's' | 'l' | 'g'];
// prettier-ignore
const RADER: Rad[] = [
  [1, 'H', 'hydrogen', 1.008, 1, 1, 'ikke-metall', 2.2, 'g'],
  [2, 'He', 'helium', 4.0026, 18, 1, 'edelgass', null, 'g'],
  [3, 'Li', 'litium', 6.94, 1, 2, 'alkalimetall', 0.98, 's'],
  [4, 'Be', 'beryllium', 9.0122, 2, 2, 'jordalkalimetall', 1.57, 's'],
  [5, 'B', 'bor', 10.81, 13, 2, 'halvmetall', 2.04, 's'],
  [6, 'C', 'karbon', 12.011, 14, 2, 'ikke-metall', 2.55, 's'],
  [7, 'N', 'nitrogen', 14.007, 15, 2, 'ikke-metall', 3.04, 'g'],
  [8, 'O', 'oksygen', 15.999, 16, 2, 'ikke-metall', 3.44, 'g'],
  [9, 'F', 'fluor', 18.998, 17, 2, 'halogen', 3.98, 'g'],
  [10, 'Ne', 'neon', 20.18, 18, 2, 'edelgass', null, 'g'],
  [11, 'Na', 'natrium', 22.99, 1, 3, 'alkalimetall', 0.93, 's'],
  [12, 'Mg', 'magnesium', 24.305, 2, 3, 'jordalkalimetall', 1.31, 's'],
  [13, 'Al', 'aluminium', 26.982, 13, 3, 'metall', 1.61, 's'],
  [14, 'Si', 'silisium', 28.085, 14, 3, 'halvmetall', 1.9, 's'],
  [15, 'P', 'fosfor', 30.974, 15, 3, 'ikke-metall', 2.19, 's'],
  [16, 'S', 'svovel', 32.06, 16, 3, 'ikke-metall', 2.58, 's'],
  [17, 'Cl', 'klor', 35.45, 17, 3, 'halogen', 3.16, 'g'],
  [18, 'Ar', 'argon', 39.95, 18, 3, 'edelgass', null, 'g'],
  [19, 'K', 'kalium', 39.098, 1, 4, 'alkalimetall', 0.82, 's'],
  [20, 'Ca', 'kalsium', 40.078, 2, 4, 'jordalkalimetall', 1.0, 's'],
  [21, 'Sc', 'scandium', 44.956, 3, 4, 'innskuddsmetall', 1.36, 's'],
  [22, 'Ti', 'titan', 47.867, 4, 4, 'innskuddsmetall', 1.54, 's'],
  [23, 'V', 'vanadium', 50.941, 5, 4, 'innskuddsmetall', 1.63, 's'],
  [24, 'Cr', 'krom', 51.996, 6, 4, 'innskuddsmetall', 1.66, 's'],
  [25, 'Mn', 'mangan', 54.938, 7, 4, 'innskuddsmetall', 1.55, 's'],
  [26, 'Fe', 'jern', 55.845, 8, 4, 'innskuddsmetall', 1.83, 's'],
  [27, 'Co', 'kobolt', 58.933, 9, 4, 'innskuddsmetall', 1.88, 's'],
  [28, 'Ni', 'nikkel', 58.693, 10, 4, 'innskuddsmetall', 1.91, 's'],
  [29, 'Cu', 'kobber', 63.546, 11, 4, 'innskuddsmetall', 1.9, 's'],
  [30, 'Zn', 'sink', 65.38, 12, 4, 'innskuddsmetall', 1.65, 's'],
  [31, 'Ga', 'gallium', 69.723, 13, 4, 'metall', 1.81, 's'],
  [32, 'Ge', 'germanium', 72.63, 14, 4, 'halvmetall', 2.01, 's'],
  [33, 'As', 'arsen', 74.922, 15, 4, 'halvmetall', 2.18, 's'],
  [34, 'Se', 'selen', 78.971, 16, 4, 'ikke-metall', 2.55, 's'],
  [35, 'Br', 'brom', 79.904, 17, 4, 'halogen', 2.96, 'l'],
  [36, 'Kr', 'krypton', 83.798, 18, 4, 'edelgass', 3.0, 'g'],
  [37, 'Rb', 'rubidium', 85.468, 1, 5, 'alkalimetall', 0.82, 's'],
  [38, 'Sr', 'strontium', 87.62, 2, 5, 'jordalkalimetall', 0.95, 's'],
  [39, 'Y', 'yttrium', 88.906, 3, 5, 'innskuddsmetall', 1.22, 's'],
  [40, 'Zr', 'zirkonium', 91.222, 4, 5, 'innskuddsmetall', 1.33, 's'],
  [41, 'Nb', 'niob', 92.906, 5, 5, 'innskuddsmetall', 1.6, 's'],
  [42, 'Mo', 'molybden', 95.95, 6, 5, 'innskuddsmetall', 2.16, 's'],
  [43, 'Tc', 'technetium', 98, 7, 5, 'innskuddsmetall', 1.9, 's'],
  [44, 'Ru', 'ruthenium', 101.07, 8, 5, 'innskuddsmetall', 2.2, 's'],
  [45, 'Rh', 'rhodium', 102.91, 9, 5, 'innskuddsmetall', 2.28, 's'],
  [46, 'Pd', 'palladium', 106.42, 10, 5, 'innskuddsmetall', 2.2, 's'],
  [47, 'Ag', 'sølv', 107.87, 11, 5, 'innskuddsmetall', 1.93, 's'],
  [48, 'Cd', 'kadmium', 112.41, 12, 5, 'innskuddsmetall', 1.69, 's'],
  [49, 'In', 'indium', 114.82, 13, 5, 'metall', 1.78, 's'],
  [50, 'Sn', 'tinn', 118.71, 14, 5, 'metall', 1.96, 's'],
  [51, 'Sb', 'antimon', 121.76, 15, 5, 'halvmetall', 2.05, 's'],
  [52, 'Te', 'tellur', 127.6, 16, 5, 'halvmetall', 2.1, 's'],
  [53, 'I', 'jod', 126.9, 17, 5, 'halogen', 2.66, 's'],
  [54, 'Xe', 'xenon', 131.29, 18, 5, 'edelgass', 2.6, 'g'],
  [55, 'Cs', 'cesium', 132.91, 1, 6, 'alkalimetall', 0.79, 's'],
  [56, 'Ba', 'barium', 137.33, 2, 6, 'jordalkalimetall', 0.89, 's'],
  [57, 'La', 'lantan', 138.91, 3, 6, 'lantanoid', 1.1, 's'],
  [58, 'Ce', 'cerium', 140.12, null, 6, 'lantanoid', 1.12, 's'],
  [59, 'Pr', 'praseodym', 140.91, null, 6, 'lantanoid', 1.13, 's'],
  [60, 'Nd', 'neodym', 144.24, null, 6, 'lantanoid', 1.14, 's'],
  [61, 'Pm', 'promethium', 145, null, 6, 'lantanoid', null, 's'],
  [62, 'Sm', 'samarium', 150.36, null, 6, 'lantanoid', 1.17, 's'],
  [63, 'Eu', 'europium', 151.96, null, 6, 'lantanoid', null, 's'],
  [64, 'Gd', 'gadolinium', 157.25, null, 6, 'lantanoid', 1.2, 's'],
  [65, 'Tb', 'terbium', 158.93, null, 6, 'lantanoid', null, 's'],
  [66, 'Dy', 'dysprosium', 162.5, null, 6, 'lantanoid', 1.22, 's'],
  [67, 'Ho', 'holmium', 164.93, null, 6, 'lantanoid', 1.23, 's'],
  [68, 'Er', 'erbium', 167.26, null, 6, 'lantanoid', 1.24, 's'],
  [69, 'Tm', 'thulium', 168.93, null, 6, 'lantanoid', 1.25, 's'],
  [70, 'Yb', 'ytterbium', 173.05, null, 6, 'lantanoid', null, 's'],
  [71, 'Lu', 'lutetium', 174.97, null, 6, 'lantanoid', 1.27, 's'],
  [72, 'Hf', 'hafnium', 178.49, 4, 6, 'innskuddsmetall', 1.3, 's'],
  [73, 'Ta', 'tantal', 180.95, 5, 6, 'innskuddsmetall', 1.5, 's'],
  [74, 'W', 'wolfram', 183.84, 6, 6, 'innskuddsmetall', 2.36, 's'],
  [75, 'Re', 'rhenium', 186.21, 7, 6, 'innskuddsmetall', 1.9, 's'],
  [76, 'Os', 'osmium', 190.23, 8, 6, 'innskuddsmetall', 2.2, 's'],
  [77, 'Ir', 'iridium', 192.22, 9, 6, 'innskuddsmetall', 2.2, 's'],
  [78, 'Pt', 'platina', 195.08, 10, 6, 'innskuddsmetall', 2.28, 's'],
  [79, 'Au', 'gull', 196.97, 11, 6, 'innskuddsmetall', 2.54, 's'],
  [80, 'Hg', 'kvikksølv', 200.59, 12, 6, 'innskuddsmetall', 2.0, 'l'],
  [81, 'Tl', 'thallium', 204.38, 13, 6, 'metall', 1.62, 's'],
  [82, 'Pb', 'bly', 207.2, 14, 6, 'metall', 2.33, 's'],
  [83, 'Bi', 'vismut', 208.98, 15, 6, 'metall', 2.02, 's'],
  [84, 'Po', 'polonium', 209, 16, 6, 'metall', 2.0, 's'],
  [85, 'At', 'astat', 210, 17, 6, 'halogen', 2.2, 's'],
  [86, 'Rn', 'radon', 222, 18, 6, 'edelgass', null, 'g'],
  [87, 'Fr', 'francium', 223, 1, 7, 'alkalimetall', 0.7, 's'],
  [88, 'Ra', 'radium', 226, 2, 7, 'jordalkalimetall', 0.9, 's'],
  [89, 'Ac', 'actinium', 227, 3, 7, 'aktinoid', 1.1, 's'],
  [90, 'Th', 'thorium', 232.04, null, 7, 'aktinoid', 1.3, 's'],
  [91, 'Pa', 'protactinium', 231.04, null, 7, 'aktinoid', 1.5, 's'],
  [92, 'U', 'uran', 238.03, null, 7, 'aktinoid', 1.38, 's'],
  [93, 'Np', 'neptunium', 237, null, 7, 'aktinoid', 1.36, 's'],
  [94, 'Pu', 'plutonium', 244, null, 7, 'aktinoid', 1.28, 's'],
  [95, 'Am', 'americium', 243, null, 7, 'aktinoid', 1.3, 's'],
  [96, 'Cm', 'curium', 247, null, 7, 'aktinoid', 1.3, 's'],
  [97, 'Bk', 'berkelium', 247, null, 7, 'aktinoid', 1.3, 's'],
  [98, 'Cf', 'californium', 251, null, 7, 'aktinoid', 1.3, 's'],
  [99, 'Es', 'einsteinium', 252, null, 7, 'aktinoid', 1.3, 's'],
  [100, 'Fm', 'fermium', 257, null, 7, 'aktinoid', 1.3, 's'],
  [101, 'Md', 'mendelevium', 258, null, 7, 'aktinoid', 1.3, 's'],
  [102, 'No', 'nobelium', 259, null, 7, 'aktinoid', 1.3, 's'],
  [103, 'Lr', 'lawrencium', 262, null, 7, 'aktinoid', null, 's'],
  [104, 'Rf', 'rutherfordium', 265, 4, 7, 'innskuddsmetall', null, 's'],
  [105, 'Db', 'dubnium', 268, 5, 7, 'innskuddsmetall', null, 's'],
  [106, 'Sg', 'seaborgium', 271, 6, 7, 'innskuddsmetall', null, 's'],
  [107, 'Bh', 'bohrium', 270, 7, 7, 'innskuddsmetall', null, 's'],
  [108, 'Hs', 'hassium', 277, 8, 7, 'innskuddsmetall', null, 's'],
  [109, 'Mt', 'meitnerium', 276, 9, 7, 'innskuddsmetall', null, 's'],
  [110, 'Ds', 'darmstadtium', 281, 10, 7, 'innskuddsmetall', null, 's'],
  [111, 'Rg', 'roentgenium', 280, 11, 7, 'innskuddsmetall', null, 's'],
  [112, 'Cn', 'copernicium', 285, 12, 7, 'innskuddsmetall', null, 's'],
  [113, 'Nh', 'nihonium', 284, 13, 7, 'metall', null, 's'],
  [114, 'Fl', 'flerovium', 289, 14, 7, 'metall', null, 's'],
  [115, 'Mc', 'moscovium', 288, 15, 7, 'metall', null, 's'],
  [116, 'Lv', 'livermorium', 293, 16, 7, 'metall', null, 's'],
  [117, 'Ts', 'tenness', 294, 17, 7, 'halogen', null, 's'],
  [118, 'Og', 'oganesson', 294, 18, 7, 'edelgass', null, 's'],
];

export const GRUNNSTOFF: Grunnstoff[] = RADER.map(([nr, symbol, navn, masse, gruppe, periode, kategori, elektronegativitet, fase]) =>
  ({ nr, symbol, navn, masse, gruppe, periode, kategori, elektronegativitet, fase }));
export const grunnstoff = new Map(GRUNNSTOFF.map((g) => [g.symbol, g]));
/** Atommasse i g/mol. */
export const ATOMMASSE: Record<string, number> = Object.fromEntries(GRUNNSTOFF.map((g) => [g.symbol, g.masse]));
