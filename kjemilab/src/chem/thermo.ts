/** Termodynamiske hjelpere: damptrykk, aktivitetskoeffisienter i væskeblandinger, volum og varmekapasitet. */
import type { Substance } from './types.ts';
import { molarMasse, tolkFormel } from './formula.ts';

export const R = 8.314462618;
export const T0 = 298.15;
export const LN10 = Math.LN10;

export const VANN = { M: 18.015, Cp: 75.3, CpG: 33.6, CpS: 37.7, Hf: -285.83, dHfus: 6.01, tettIs: 0.917 };

/** Vannets tetthet g/mL, 0–100 °C (Kell/Bigg), avvik < 0,05 %. */
export function rhoVann(T: number): number {
  const t = Math.min(Math.max(T - 273.15, -20), 150);
  return 1 - ((t + 288.9414) * (t - 3.9863) ** 2) / (508929.2 * (t + 68.12963));
}

/** Antoine: log10(P/Pa) = A − B/(T + C), T i K. Poling, Prausnitz & O'Connell, «The Properties of Gases and Liquids», 5. utg. */
const ANTOINE: Record<string, [number, number, number]> = {
  H2O: [10.11564, 1687.537, -42.98], metanol: [10.20277, 1580.08, -33.65], etanol: [10.33675, 1648.22, -42.232],
  'propan-1-ol': [9.99991, 1512.94, -67.343], 'propan-2-ol': [10.24268, 1580.92, -53.54], propanon: [9.2184, 1197.01, -45.09],
  etansyre: [9.54456, 1555.12, -48.5], etyletanoat: [9.13361, 1195.13, -60.68], heksan: [9.00139, 1170.875, -48.833],
  heptan: [9.02023, 1263.909, -56.718], sykloheksan: [8.93002, 1182.774, -52.532], Br2: [9.0027, 1119.68, -51.77],
};

/** Metningstrykk i bar for et stoff med kokepunkt; 0 når det ikke er flyktig. */
export function psat(s: Substance, T: number): number {
  const a = ANTOINE[s.id];
  if (a) return Math.pow(10, a[0] - a[1] / (T + a[2]) - 5);
  if (s.kp === undefined || s.kp > 500) return 0;
  const Tb = s.kp + 273.15;
  // Uten dHvap: Trouton. Over 25 °C-forskjell fra kokepunktet øker fordampingsvarmen svakt; Watson-korreksjon er unødvendig her.
  const dH = (s.dHvap ?? 0.088 * Tb) * 1000;
  return 1.01325 * Math.exp((-dH / R) * (1 / T - 1 / Tb));
}

/**
 * van Laar-parametre (ln γ) for organisk stoff (1) i vann (2) ved ca. 1 atm. Etanol: treffer Gmehlings x–y–T-data og azeotropen
 * (x = 0,894; 78,2 °C). Metanol og propanon: Perry. Propanolene er regnet ut fra azeotropene (x = 0,432; 87,7 °C og x = 0,681; 80,3 °C).
 */
const VAN_LAAR: Record<string, [number, number]> = {
  etanol: [1.6798, 0.9227], metanol: [0.83, 0.51], propanon: [2.04, 1.5461], 'propan-1-ol': [2.5561, 1.1928], 'propan-2-ol': [2.3396, 1.1253],
};
/** ln γ for organisk (1) og vann (2) ved molbrøk x1. */
export function vanLaar(id: string, x1: number): [number, number] {
  const p = VAN_LAAR[id];
  if (!p) return [0, 0];
  const [a, b] = p, x2 = 1 - x1, d = a * x1 + b * x2;
  return [a * ((b * x2) / d) ** 2, b * ((a * x1) / d) ** 2];
}

/** Molart blandingsvolum V^E = x1·x2·(A0 + A1(x2 − x1)) i cm³/mol mot vann ved 25 °C, tilpasset minimumsverdiene i litteraturen. */
const VE: Record<string, [number, number]> = {
  etanol: [-4.2, -1.2], metanol: [-4.0, -0.3], propanon: [-5.8, -1.8], 'propan-1-ol': [-2.6, -1.6], 'propan-2-ol': [-3.8, -2.0],
};
export function blandingsvolum(id: string, n1: number, nw: number): number {
  const p = VE[id];
  if (!p || n1 <= 0 || nw <= 0) return 0;
  const n = n1 + nw, x = n1 / n;
  return n * x * (1 - x) * (p[0] + p[1] * (1 - 2 * x));
}

/** Partielle molare volum ved uendelig fortynning, cm³/mol, konvensjon H⁺ = 0 (Millero 1972). */
const V_ION: Record<string, number> = {
  'H+': 0, 'Li+': -0.9, 'Na+': -1.2, 'K+': 9.0, 'Rb+': 14.1, 'Cs+': 21.3, 'NH4+': 17.9, 'Ag+': -0.7, 'Mg+2': -21.2, 'Ca+2': -17.9,
  'Sr+2': -18.2, 'Ba+2': -12.5, 'Al+3': -42.2, 'Zn+2': -21.6, 'Pb+2': -15.5, 'Cu+2': -24, 'Fe+2': -24.7, 'Fe+3': -43.7, 'Co+2': -24,
  'Ni+2': -24, 'Mn+2': -17.7, 'Cr+3': -39.5, 'Cd+2': -20, 'Hg+2': -19.3, 'F-': -1.2, 'Cl-': 17.8, 'Br-': 24.7, 'I-': 36.2, 'NO3-': 29,
  'NO2-': 26.2, 'ClO3-': 36.7, 'ClO-': 16, 'BrO3-': 35.3, 'IO3-': 25.3, 'SO4-2': 14, 'SO3-2': 8.9, 'S2O3-2': 34, 'CO3-2': -4.3, 'PO4-3': -30,
  'CrO4-2': 19.7, 'MnO4-': 42.5, 'SCN-': 35.7, 'CH3COO-': 40.5, 'HCOO-': 26.1, 'C2O4-2': 16, 'CN-': 24.2, 'S-2': -8, 'H2O2': 22.2,
  O2: 31, H2: 26, Cl2: 45, H3BO3: 39,
  // Sukker og urea ved uendelig fortynning, sitrat fra trinatriumsitrat. Såpe: 0,864 cm³/g for natriumdodekylsulfat i miceller (Tanford). Polymerer: spesifikt volum 0,84 og 0,76 cm³/g.
  glukose: 112, fruktose: 110.4, sakkarose: 211.5, maltose: 210, laktose: 209, urea: 44.2, 'sitrat-3': 75,
  'dodekylsulfat-': 250, 'oleat-': 290, 'stearat-': 298, polyvinylacetat: 72.3, polyvinylalkohol: 33.5,
};
/**
 * Volumøkning per proton (cm³/mol) når anionet protoneres helt, der vannet som eventuelt spaltes av er regnet med:
 * V°(HCO3⁻) 24,3, V°(CO2) 34, V°(H2PO4⁻) 29, V°(H3PO4) 47, V°(HS⁻) 20,7, V°(HSO3⁻) 35, V°(HF) 12.
 */
export const V_PROTON: Record<string, number> = { 'CO3-2': 28, 'PO4-3': 25.7, 'S-2': 21, 'SO3-2': 24, 'F-': 13, 'SiO3-2': 20, 'CN-': 14, 'sitrat-3': 12.7 };
export function vKomponent(id: string, formel: string, z: number, vaeske?: Substance): number {
  if (V_ION[id] !== undefined) return V_ION[id];
  const M = tolkFormel(formel) ? molarMasse(formel) : 150;
  if (z === 0) return vaeske?.fase === 'l' && vaeske.tetthet ? M / vaeske.tetthet : M / 1.55;
  return z > 0 ? -20 * (z - 1) + 0.1 * M : Math.max(5, 0.62 * M - 8 * Math.abs(z));
}

/**
 * Sterke syrer og baser i konsentrert løsning. A og k: fortynningsvarme A·k/(r + k) kJ per mol, r = mol vann per mol syre/base.
 * H2SO4: Thomsens formel. HCl, HNO3, NaOH: tilpasset CRC-tabellen over integrale løsningsvarmer.
 * dv: ekstra volum per mol anion i syra, dv0 + dv1·n/(n + n_vann), tilpasset CRC-tettheter opp til handelsvarens konsentrasjon.
 */
export const SYREANION: Record<string, { A: number; k: number; dv0: number; dv1: number }> = {
  'SO4-2': { A: 74, k: 1.8, dv0: 26, dv1: 14 }, 'Cl-': { A: 74.9, k: 1, dv0: 1, dv1: 9 }, 'NO3-': { A: 33.3, k: 1.2, dv0: 1, dv1: 15 },
  'Br-': { A: 85, k: 1, dv0: 1, dv1: 9 }, 'I-': { A: 82, k: 1, dv0: 1, dv1: 9 }, 'ClO4-': { A: 88, k: 1.5, dv0: 1, dv1: 9 }, 'ClO3-': { A: 40, k: 1, dv0: 1, dv1: 9 },
};
export const STERK_BASE = { A: 44.5, k: 1, dv0: -20, dv1: 50 };
/** Blandingsvarme for nøytrale væsker: halvparten er frigitt ved r = k vann per molekyl (etanol: tilpasset H^E ved x = 0,15). */
export const K_BLANDEVARME = 6;

/** Kopps regel for faste stoffer, J/(mol·K). */
const KOPP: Record<string, number> = { C: 7.5, H: 9.6, B: 11.3, Si: 15.9, O: 16.7, F: 20.9, P: 22.6, S: 22.6 };
export function cpAnslag(formel: string, fase: 's' | 'l' | 'g'): number {
  const t = tolkFormel(formel);
  if (!t) return fase === 'g' ? 30 : 100;
  let nAt = 0, kopp = 0;
  for (const [e, n] of Object.entries(t.atomer)) { nAt += n; kopp += n * (KOPP[e] ?? 26); }
  if (fase === 's') return kopp;
  if (fase === 'l') return Math.max(1.3 * kopp, 2.0 * molarMasse(formel) * 0.95);
  return nAt === 1 ? 20.8 : nAt === 2 ? 30 : 12 + 8.5 * nAt;
}
/** Varmekapasitet for oppløste komponenter J/(mol·K). Små ioner bidrar lite; molekyler som ren væske. */
export function cpKomponent(id: string, formel: string, z: number, vaeske?: Substance): number {
  if (z === 0) return vaeske?.Cp ?? cpAnslag(formel, 'l');
  if (id === 'SO4-2') return 110;
  if (id === 'NO3-') return 60;
  if (id === 'NH4+') return 70;
  const t = tolkFormel(formel);
  if (!t) return 0;
  const n = Object.values(t.atomer).reduce((a, b) => a + b, 0);
  return n <= 4 ? 0 : 9 * (n - 4);
}
