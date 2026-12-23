import type { Substance, SubstanceId } from './types.ts';

/**
 * Smelteentalpi i kJ/mol for organiske stoffer som mangler den i stoffdataene. Tallene er fra CRC Handbook (python-pakken `chemicals`), og
 * sukkerne fra Roos, Carbohydr. Res. 238 (1993) 39. Resten er anslått med Waldens regel, ΔS ≈ 56,5 J/(mol·K).
 */
const SMELTEVARME: Record<SubstanceId, number> = {
  acetylsalisylsyre: 27.2, sitronsyre: 38.4, vinsyre: 27.5, eplesyre: 27, maleinsyre: 26.6, malonsyre: 23.8, 'heksan-1,6-diamin': 21.7, vanillin: 22.4,
  glukose: 31.9, fruktose: 26, galaktose: 43.8, sakkarose: 40.4,
};
/** Gjelder ikke salter, hydrater og polymerer, som smelter i sitt eget krystallvann eller bare blir myke. */
export function settSmeltevarme(s: Substance): void {
  if (s.dHfus !== undefined || s.smp === undefined || s.fase !== 's' || !s.klasse.includes('organisk') || s.klasse.some((k) => k === 'salt' || k === 'polymer') || /H2O$|^poly|^nylon|_pulver$/.test(s.id)) return;
  s.dHfus = SMELTEVARME[s.id] ?? +(0.0565 * (s.smp + 273.15)).toFixed(1);
}
