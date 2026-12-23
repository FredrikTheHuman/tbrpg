/** Gassdata: Henry-konstanter, luft og opplysninger om gasser som kjernen trenger selv om stoffdatabasen mangler dem. */
import type { Substance, SubstanceId } from './types.ts';
import { config } from './config.ts';
import { HENRY as HENRY_DATA } from './data/components.ts';

/** bar·L/(mol·K) */
export const Rbar = 0.0831446;

/**
 * Henry-konstanter for løselighet ved 298,15 K, mol/(L·bar), og −d ln kH/d(1/T)-faktoren i kelvin.
 * R. Sander, «Compilation of Henry's law constants (version 5)», ACP 2023. CO2: samme verdi som phreeqc.dat.
 */
export const HENRY: Record<SubstanceId, { kH: number; B: number; /** Setsjenov, L/mol */ kS?: number }> = {
  // Uorganiske: samme tabell som stoffdataene. HCl over saltsyre regnes av pHCl().
  ...Object.fromEntries(Object.entries(HENRY_DATA).filter(([k]) => k !== 'HCl').map(([k, h]) => [k, { kH: h.KH, B: (-h.dH * 1000) / 8.314462, kS: h.kS }])),
  O3: { kH: 0.01, B: 2600 }, NO2: { kH: 1.2e-2, B: 2400 }, N2O: { kH: 2.4e-2, B: 2700 },
  metan: { kH: 1.4e-3, B: 1700 }, etan: { kH: 1.9e-3, B: 2300 }, propan: { kH: 1.5e-3, B: 2700 }, butan: { kH: 1.2e-3, B: 3100 },
  eten: { kH: 4.8e-3, B: 1800 }, propen: { kH: 4.8e-3, B: 3400 }, etyn: { kH: 4.1e-2, B: 1800 },
};
/** I er ionestyrken: salt driver gassen ut. */
export const henry = (h: { kH: number; B: number; kS?: number }, T: number, I = 0) => h.kH * Math.exp(h.B * (1 / T - 1 / 298.15) - (I > 0 && h.kS ? 2.302585 * h.kS * Math.min(I, 12) : 0));

/**
 * Damptrykk av HCl over saltsyre, bar. log(a·a/K) med K = 2·10⁶ mol²/(L²·bar) (Sander) er bare riktig i fortynnet løsning;
 * leddet i c er tilpasset Perrys tabell over partialtrykk ved 25 °C (20 %: 0,3 mmHg, 30 %: 15 mmHg, 36 %: 142 mmHg).
 */
export function pHCl(aH: number, aCl: number, c: number, T: number): number {
  const lg = Math.log10(Math.max(aH * aCl, 1e-300)) - 6.3 + 0.37 * Math.max(0, c - 1.6);
  return Math.pow(10, Math.min(lg, 1.2)) * Math.exp(-7500 * (1 / T - 1 / 298.15));
}

/** Damptrykk for vann i bar (Buck), brukt til romlufta og kondens. */
export const psatVann = (T: number) => { const t = T - 273.15; return 0.0061121 * Math.exp((18.678 - t / 234.5) * (t / (257.14 + t))); };

/** Romluft, partialtrykk i bar ved totaltrykk P. Argon er regnet med i N2. pH2O er oppgitt når lufta rundt er tørrere eller varmere enn romlufta. */
export function romluft(T: number, P: number, pH2O = config.luftfuktighet * psatVann(T)): Record<SubstanceId, number> {
  const w = Math.min(0.9 * P, pH2O);
  const d = P - w;
  return { N2: 0.7901 * d, O2: 0.2095 * d, CO2: 0.00042 * d, H2O: w };
}
export const LUFTGASSER = ['N2', 'O2', 'CO2', 'H2O'];
export const M_LUFT = 28.96;

const g = (id: string, formula: string, navn: string, Hf: number, Cp: number): Substance => ({
  id, formula, navn, trivial: [], synonymer: [], fase: 'g', Hf, Cp, klasse: ['gass'], farge: '#ffffff', former: [], ghs: [],
  beskrivelse: '', paaHylla: false,
});
/** Brukes bare når registeret ikke har stoffet. Hf og Cp: CRC. */
export const RESERVE: Substance[] = [
  g('N2', 'N2', 'nitrogen', 0, 29.1), g('O2', 'O2', 'oksygen', 0, 29.4), g('CO2', 'CO2', 'karbondioksid', -393.5, 37.1), g('H2', 'H2', 'hydrogen', 0, 28.8),
  {
    id: 'H2O', formula: 'H2O', navn: 'vann', trivial: ['vann'], synonymer: ['water'], fase: 'l', tetthet: 0.998, smp: 0, kp: 100,
    Hf: -285.83, Cp: 75.3, dHfus: 6.01, dHvap: 40.65, klasse: ['løsemiddel'], farge: '#ffffff', former: [], ghs: [], beskrivelse: '', paaHylla: true,
  },
];
