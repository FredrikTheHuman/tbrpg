/**
 * Uorganiske masterspecies. Organiske anioner (acetat, oksalat, EDTA, sitrat, tartrat …) ligger i components-organisk.ts.
 *
 * Hf: NBS/CRC «Thermodynamic Properties of Aqueous Ions» (H+(aq) = 0). λ°: Marcus 1997 / CRC, per mol ion.
 * Unntak: Cr³⁺ Ball & Nordstrom 1998; Cr²⁺, VO²⁺, VO2⁺ SUPCRT92; SiO3²⁻ = H4SiO4 (−1460,0) + 61,0 + 285,8.
 * Spektra: toppene er vannfaseverdier (CrO4²⁻ er tilpasset NBS-standarden i 0,05 M KOH, V(II–V) Silva-Fernández m.fl. 2023,
 * Co²⁺/Ni²⁺/Cu²⁺/Cr³⁺ standard ligandfeltdata). Sumbånd er lagt til der én gauss ikke følger halen mot synlig lys.
 */
import type { ComponentDef, SpeciesId, SubstanceId } from '../types.ts';

export const COMPONENTS_UORGANISK: ComponentDef[] = [
  // ---------------------------------------------------------------- s-blokk og ammonium
  { id: 'H+', formula: 'H', charge: 1, navn: 'hydrogenion (H₃O⁺)', Hf: 0, lambda0: 349.8 },
  { id: 'Li+', formula: 'Li', charge: 1, navn: 'litiumion', Hf: -278.5, lambda0: 38.7 },
  { id: 'Na+', formula: 'Na', charge: 1, navn: 'natriumion', Hf: -240.1, lambda0: 50.1 },
  { id: 'K+', formula: 'K', charge: 1, navn: 'kaliumion', Hf: -252.4, lambda0: 73.5 },
  { id: 'Rb+', formula: 'Rb', charge: 1, navn: 'rubidiumion', Hf: -251.2, lambda0: 77.8 },
  { id: 'Cs+', formula: 'Cs', charge: 1, navn: 'cesiumion', Hf: -258.3, lambda0: 77.3 },
  { id: 'NH4+', formula: 'NH4', charge: 1, navn: 'ammoniumion', Hf: -132.5, lambda0: 73.6 },
  { id: 'Mg+2', formula: 'Mg', charge: 2, navn: 'magnesiumion', Hf: -466.9, lambda0: 106.1 },
  { id: 'Ca+2', formula: 'Ca', charge: 2, navn: 'kalsiumion', Hf: -542.8, lambda0: 119 },
  { id: 'Sr+2', formula: 'Sr', charge: 2, navn: 'strontiumion', Hf: -545.8, lambda0: 118.9 },
  { id: 'Ba+2', formula: 'Ba', charge: 2, navn: 'bariumion', Hf: -537.6, lambda0: 127.3 },

  // ---------------------------------------------------------------- p-blokk og d10
  { id: 'Al+3', formula: 'Al', charge: 3, navn: 'aluminiumion', Hf: -531.0, lambda0: 183 },
  { id: 'Zn+2', formula: 'Zn', charge: 2, navn: 'sinkion', Hf: -153.9, lambda0: 105.6 },
  { id: 'Cd+2', formula: 'Cd', charge: 2, navn: 'kadmiumion', Hf: -75.9, lambda0: 108 },
  { id: 'Hg+2', formula: 'Hg', charge: 2, navn: 'kvikksølv(II)-ion', Hf: 171.1, lambda0: 127.2 },
  { id: 'Hg2+2', formula: 'Hg2', charge: 2, navn: 'kvikksølv(I)-ion', Hf: 172.4, lambda0: 137.2 },
  { id: 'Pb+2', formula: 'Pb', charge: 2, navn: 'bly(II)-ion', Hf: -1.7, lambda0: 139 },
  { id: 'Sn+2', formula: 'Sn', charge: 2, navn: 'tinn(II)-ion', Hf: -8.8, lambda0: 150.9 },
  { id: 'Sn+4', formula: 'Sn', charge: 4, navn: 'tinn(IV)-ion', Hf: 30.5, lambda0: 240 },
  { id: 'Bi+3', formula: 'Bi', charge: 3, navn: 'vismut(III)-ion', Hf: 80.6, lambda0: 200 },
  { id: 'Ag+', formula: 'Ag', charge: 1, navn: 'sølvion', Hf: 105.6, lambda0: 61.9 },
  { id: 'AuCl4-', formula: 'AuCl4', charge: -1, navn: 'tetrakloroaurat(III)-ion', Hf: -322.2, lambda0: 40,
    bands: [{ nm: 226, eps: 30000, fwhm: 40 }, { nm: 313, eps: 5000, fwhm: 62 }, { nm: 400, eps: 260, fwhm: 70 }] },
  { id: 'Cu+', formula: 'Cu', charge: 1, navn: 'kobber(I)-ion', Hf: 71.7, lambda0: 44 },

  // ---------------------------------------------------------------- fargede metallioner
  { id: 'Cu+2', formula: 'Cu', charge: 2, navn: 'kobber(II)-ion', Hf: 64.8, lambda0: 107.2,
    bands: [{ nm: 810, eps: 12.3, fwhm: 280 }] },
  { id: 'Fe+2', formula: 'Fe', charge: 2, navn: 'jern(II)-ion', Hf: -89.1, lambda0: 107,
    bands: [{ nm: 962, eps: 1.1, fwhm: 465 }, { nm: 390, eps: 0.05, fwhm: 90 }] },
  { id: 'Fe+3', formula: 'Fe', charge: 3, navn: 'jern(III)-ion', Hf: -48.5, lambda0: 204,
    bands: [{ nm: 540, eps: 0.05, fwhm: 100 }, { nm: 407, eps: 0.3, fwhm: 40 }] },
  { id: 'Co+2', formula: 'Co', charge: 2, navn: 'kobolt(II)-ion', Hf: -58.2, lambda0: 110,
    bands: [{ nm: 515, eps: 4.5, fwhm: 72 }, { nm: 467, eps: 2.2, fwhm: 58 }] },
  { id: 'Co+3', formula: 'Co', charge: 3, navn: 'kobolt(III)-ion', Hf: 92, lambda0: 200,
    bands: [{ nm: 605, eps: 35, fwhm: 110 }, { nm: 400, eps: 40, fwhm: 60 }] },
  { id: 'Ni+2', formula: 'Ni', charge: 2, navn: 'nikkel(II)-ion', Hf: -54.0, lambda0: 98,
    bands: [{ nm: 394, eps: 5.1, fwhm: 47 }, { nm: 725, eps: 2.1, fwhm: 140 }, { nm: 654, eps: 1.1, fwhm: 65 }] },
  { id: 'Mn+2', formula: 'Mn', charge: 2, navn: 'mangan(II)-ion', Hf: -220.8, lambda0: 100,
    bands: [{ nm: 530, eps: 0.014, fwhm: 90 }, { nm: 435, eps: 0.012, fwhm: 45 }, { nm: 401, eps: 0.022, fwhm: 20 }] },
  { id: 'Cr+2', formula: 'Cr', charge: 2, navn: 'krom(II)-ion', Hf: -143.5, lambda0: 123.3,
    bands: [{ nm: 709, eps: 4.9, fwhm: 230 }] },
  { id: 'Cr+3', formula: 'Cr', charge: 3, navn: 'krom(III)-ion', Hf: -240.6, lambda0: 201,
    bands: [{ nm: 408, eps: 15.6, fwhm: 66 }, { nm: 575, eps: 13.4, fwhm: 102 }] },
  { id: 'V+2', formula: 'V', charge: 2, navn: 'vanadium(II)-ion', Hf: -226, lambda0: 107,
    bands: [{ nm: 850, eps: 3.2, fwhm: 220 }, { nm: 556, eps: 4.4, fwhm: 92 }] },
  { id: 'V+3', formula: 'V', charge: 3, navn: 'vanadium(III)-ion', Hf: -259, lambda0: 200,
    bands: [{ nm: 605, eps: 7.4, fwhm: 135 }, { nm: 402, eps: 11, fwhm: 75 }] },
  { id: 'VO+2', formula: 'VO', charge: 2, navn: 'oksovanadium(IV)-ion (vanadylion)', Hf: -486.6, lambda0: 107,
    bands: [{ nm: 766, eps: 19.7, fwhm: 165 }, { nm: 625, eps: 6.5, fwhm: 125 }] },
  { id: 'VO2+', formula: 'VO2', charge: 1, navn: 'dioksovanadium(V)-ion', Hf: -649.8, lambda0: 45,
    bands: [{ nm: 330, eps: 230, fwhm: 80 }, { nm: 400, eps: 6, fwhm: 70 }] },

  // ---------------------------------------------------------------- oksoanioner av d-metaller
  { id: 'MnO4-', formula: 'MnO4', charge: -1, navn: 'permanganation', Hf: -541.4, lambda0: 61,
    bands: [
      { nm: 311, eps: 1700, fwhm: 45 }, { nm: 350, eps: 1150, fwhm: 45 },
      { nm: 470, eps: 260, fwhm: 26 }, { nm: 487, eps: 660, fwhm: 20 }, { nm: 506, eps: 1420, fwhm: 20 },
      { nm: 525, eps: 1960, fwhm: 19 }, { nm: 545, eps: 1980, fwhm: 19 }, { nm: 567, eps: 960, fwhm: 22 },
      { nm: 592, eps: 100, fwhm: 34 }, { nm: 640, eps: 30, fwhm: 60 },
    ] },
  { id: 'MnO4-2', formula: 'MnO4', charge: -2, navn: 'manganation', Hf: -653, lambda0: 140,
    bands: [{ nm: 347, eps: 1700, fwhm: 60 }, { nm: 439, eps: 1200, fwhm: 66 }, { nm: 606, eps: 1550, fwhm: 105 }] },
  { id: 'CrO4-2', formula: 'CrO4', charge: -2, navn: 'kromation', Hf: -881.2, lambda0: 166,
    bands: [{ nm: 373, eps: 4790, fwhm: 44 }, { nm: 425, eps: 250, fwhm: 55 }] },
  // Blått i eter ved 580 nm; ε i vann etter Dickman og Pope, Chem. Rev. 94 (1994) 569. Hf er anslått. kow gjelder eter
  { id: 'CrO5', formula: 'CrO5', charge: 0, navn: 'krom(VI)oksiddiperoksid', Hf: -556, kow: 25, bands: [{ nm: 580, eps: 550, fwhm: 130 }, { nm: 740, eps: 60, fwhm: 120 }, { nm: 350, eps: 500, fwhm: 70 }] },
  { id: 'MoO4-2', formula: 'MoO4', charge: -2, navn: 'molybdation', Hf: -997.9, lambda0: 149 },

  // ---------------------------------------------------------------- halogener
  { id: 'F-', formula: 'F', charge: -1, navn: 'fluoridion', Hf: -332.6, lambda0: 55.4 },
  { id: 'Cl-', formula: 'Cl', charge: -1, navn: 'kloridion', Hf: -167.2, lambda0: 76.4 },
  { id: 'Br-', formula: 'Br', charge: -1, navn: 'bromidion', Hf: -121.6, lambda0: 78.1 },
  { id: 'I-', formula: 'I', charge: -1, navn: 'jodidion', Hf: -55.2, lambda0: 76.4 },
  { id: 'Cl2', formula: 'Cl2', charge: 0, navn: 'løst klor', Hf: -23.4, kow: 12, gass: 'Cl2',
    bands: [{ nm: 325, eps: 70, fwhm: 62 }, { nm: 400, eps: 2.5, fwhm: 75 }],
    bandsOrg: [{ nm: 331, eps: 75, fwhm: 62 }, { nm: 405, eps: 3, fwhm: 75 }] },
  { id: 'Br2', formula: 'Br2', charge: 0, navn: 'løst brom', Hf: -2.6, kow: 20, gass: 'Br2',
    bands: [{ nm: 390, eps: 160, fwhm: 85 }, { nm: 460, eps: 50, fwhm: 90 }],
    bandsOrg: [{ nm: 415, eps: 200, fwhm: 95 }, { nm: 485, eps: 45, fwhm: 90 }] },
  { id: 'I2', formula: 'I2', charge: 0, navn: 'løst jod', Hf: 22.6, kow: 40, gass: 'I2',
    bands: [{ nm: 460, eps: 735, fwhm: 100 }],
    bandsOrg: [{ nm: 522, eps: 910, fwhm: 86 }] },
  { id: 'ClO-', formula: 'ClO', charge: -1, navn: 'hypoklorittion', Hf: -107.1, lambda0: 52,
    bands: [{ nm: 292, eps: 350, fwhm: 60 }, { nm: 370, eps: 6, fwhm: 70 }] },
  { id: 'ClO3-', formula: 'ClO3', charge: -1, navn: 'kloration', Hf: -104.0, lambda0: 64.6 },
  { id: 'ClO4-', formula: 'ClO4', charge: -1, navn: 'perkloration', Hf: -129.3, lambda0: 67.4 },
  { id: 'BrO-', formula: 'BrO', charge: -1, navn: 'hypobromittion', Hf: -94.1, lambda0: 50, bands: [{ nm: 329, eps: 332, fwhm: 62 }] },
  { id: 'BrO3-', formula: 'BrO3', charge: -1, navn: 'bromation', Hf: -67.1, lambda0: 55.7 },
  { id: 'IO3-', formula: 'IO3', charge: -1, navn: 'jodation', Hf: -221.3, lambda0: 40.5 },

  // ---------------------------------------------------------------- svovel
  { id: 'S-2', formula: 'S', charge: -2, navn: 'sulfidion', Hf: 33.1, lambda0: 191 },
  // Står for alle polysulfidene. Toppene ligger som hos Giggenbach (1972); ε, bredde og halen inn i det synlige er anslått.
  { id: 'S5-2', formula: 'S5', charge: -2, navn: 'pentasulfidion (polysulfid)', Hf: 21.3, lambda0: 130, bands: [{ nm: 300, eps: 3500, fwhm: 60 }, { nm: 375, eps: 1400, fwhm: 75 }, { nm: 440, eps: 110, fwhm: 80 }] },
  { id: 'S2O3-2', formula: 'S2O3', charge: -2, navn: 'tiosulfation', Hf: -652.3, lambda0: 169.8 },
  { id: 'S4O6-2', formula: 'S4O6', charge: -2, navn: 'tetrationation', Hf: -1224.2, lambda0: 158 },
  { id: 'SO3-2', formula: 'SO3', charge: -2, navn: 'sulfittion', Hf: -635.5, lambda0: 159.8 },
  { id: 'SO4-2', formula: 'SO4', charge: -2, navn: 'sulfation', Hf: -909.3, lambda0: 160 },
  { id: 'S2O8-2', formula: 'S2O8', charge: -2, navn: 'peroksodisulfation', Hf: -1344.7, lambda0: 172 },

  // ---------------------------------------------------------------- nitrogen, fosfor, karbon
  { id: 'NO3-', formula: 'NO3', charge: -1, navn: 'nitration', Hf: -207.4, lambda0: 71.5 },
  // I konsentrert salpetersyre farger det syra gul, og sammen med blått Cu²⁺ blir den grønn.
  // I løsning er det meste N₂O₄ (K = 6,5·10⁴ L/mol, Grätzel m.fl. 1969) og HNO₂, som er mye blekere enn NO₂. ε er et anslag for blandingen: syra med oppløst kobber skal være grønn, ikke svart.
  { id: 'NO2', formula: 'NO2', charge: 0, navn: 'løst nitrogendioksid', Hf: 12.4, gass: 'NO2', bands: [{ nm: 400, eps: 40, fwhm: 125 }, { nm: 480, eps: 13, fwhm: 110 }] },
  { id: 'NO2-', formula: 'NO2', charge: -1, navn: 'nitrittion', Hf: -104.6, lambda0: 71.8,
    bands: [{ nm: 354, eps: 22.5, fwhm: 62 }] },
  { id: 'PO4-3', formula: 'PO4', charge: -3, navn: 'fosfation', Hf: -1277.4, lambda0: 207 },
  { id: 'CO3-2', formula: 'CO3', charge: -2, navn: 'karbonation', Hf: -677.1, lambda0: 138.6 },
  { id: 'CN-', formula: 'CN', charge: -1, navn: 'cyanidion', Hf: 150.6, lambda0: 82 },
  { id: 'SCN-', formula: 'SCN', charge: -1, navn: 'tiocyanation', Hf: 76.4, lambda0: 66 },
  { id: 'Fe(CN)6-3', formula: 'Fe(CN)6', charge: -3, navn: 'heksacyanoferrat(III)-ion', Hf: 561.9, lambda0: 302.7,
    bands: [{ nm: 420, eps: 1000, fwhm: 58 }, { nm: 325, eps: 1000, fwhm: 60 }] },
  { id: 'Fe(CN)6-4', formula: 'Fe(CN)6', charge: -4, navn: 'heksacyanoferrat(II)-ion', Hf: 455.6, lambda0: 442,
    bands: [{ nm: 322, eps: 330, fwhm: 56 }, { nm: 420, eps: 1.6, fwhm: 70 }] },

  // ---------------------------------------------------------------- nøytrale molekyler
  { id: 'H3BO3', formula: 'H3BO3', charge: 0, navn: 'løst borsyre', Hf: -1072.3 },
  { id: 'SiO3-2', formula: 'SiO3', charge: -2, navn: 'silikation', Hf: -1113.2, lambda0: 140 },
  { id: 'H2O2', formula: 'H2O2', charge: 0, navn: 'løst hydrogenperoksid', Hf: -191.2 },
  { id: 'O2', formula: 'O2', charge: 0, navn: 'løst oksygen', Hf: -11.7, gass: 'O2' },
  { id: 'H2', formula: 'H2', charge: 0, navn: 'løst hydrogen', Hf: -4.2, gass: 'H2' },
  { id: 'N2', formula: 'N2', charge: 0, navn: 'løst nitrogen', Hf: -10.5, gass: 'N2' },
  { id: 'NO', formula: 'NO', charge: 0, navn: 'løst nitrogenmonoksid', Hf: 79.1, gass: 'NO' },
  { id: 'CO', formula: 'CO', charge: 0, navn: 'løst karbonmonoksid', Hf: -121.0, gass: 'CO' },
];

/**
 * Henry-likevekt mellom gass og løst species: KH = c(aq)/p i mol/(L·bar) ved 298,15 K, dH for g → aq i kJ/mol.
 * KH fra Sander (2015) og NIST; dH er Hf(aq) − Hf(g), slik at varme og temperaturavhengighet henger sammen.
 * kS er Setsjenov-koeffisienten (L/mol ionestyrke): c = KH·p·10^(−kS·I). For HCl/HBr/HI/HNO3 er kS effektiv, tilpasset
 * partialtrykket over konsentrert syre (HCl 6 M: 0,3 mbar, 12 M: 0,14 bar), siden Davies ikke gjelder der.
 */
export interface HenryData { species: SpeciesId; KH: number; dH: number; kS?: number }

export const HENRY: Record<SubstanceId, HenryData> = {
  H2: { species: 'H2', KH: 7.8e-4, dH: -4.2, kS: 0.10 },
  O2: { species: 'O2', KH: 1.3e-3, dH: -11.7, kS: 0.13 },
  N2: { species: 'N2', KH: 6.4e-4, dH: -10.5, kS: 0.13 },
  CO: { species: 'CO', KH: 9.7e-4, dH: -10.5, kS: 0.12 },
  NO2: { species: 'NO2', KH: 1.2e-2, dH: -20.8 },
  NO: { species: 'NO', KH: 1.9e-3, dH: -12.2, kS: 0.10 },
  CO2: { species: 'CO2', KH: 3.36e-2, dH: -21.6, kS: 0.10 },
  SO2: { species: 'SO2', KH: 1.3, dH: -26.2, kS: 0.04 },
  H2S: { species: 'H2S', KH: 0.10, dH: -19.1, kS: 0.05 },
  NH3: { species: 'NH3', KH: 59, dH: -34.6, kS: 0.03 },
  Cl2: { species: 'Cl2', KH: 6.1e-2, dH: -23.4, kS: 0.14 },
  Br2: { species: 'Br2', KH: 0.74, dH: -33.5, kS: 0.08 },
  I2: { species: 'I2', KH: 3.2, dH: -39.8, kS: 0.08 },
  HCN: { species: 'HCN', KH: 10, dH: -28.0, kS: 0.03 },
  HF: { species: 'HF', KH: 5.6e3, dH: -46.0 },
  HCl: { species: 'HCl', KH: 1.0, dH: -17.0, kS: 0.30 },
  HBr: { species: 'HBr', KH: 1.2, dH: -20.0, kS: 0.35 },
  HI: { species: 'HI', KH: 0.7, dH: -20.0, kS: 0.35 },
  HNO3: { species: 'HNO3', KH: 1.1e5, dH: -73.3, kS: 0.10 },
};
