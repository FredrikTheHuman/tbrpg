/**
 * Karbonsøylen fra sukker og konsentrert svovelsyre. Damp, CO₂ og SO₂ blåser opp den seige, svarte massen, og den stivner som en svamp.
 * Romvolumet per gram karbon ligger i `mem.kullpust` og følger stoffet når blandingen deles eller helles over.
 */
import type { Mixture } from './mixture.ts';

/** Tett kull og ferdig søyle, mL per gram karbon. 20 g sukker gir da rundt 200 mL (anslag etter film av forsøket). */
const TETT = 1, SOYLE = 26;
const klem = (x: number) => Math.max(0, Math.min(1, x));

/** gassMLs: damp og gass som slipper ut av massen, mL/s. */
export function blasOpp(m: Mixture, gassMLs: number, h: number): void {
  const mem = m.state.mem; if (!mem.kullsukker) return;
  const gC = m.mol('s:C') * 12.011, V = m.volume; if (gC < 0.05) return;
  // I mye syre synker kornene fra hverandre, og det blir bare en svart suppe. Det må være minst 0,2 g karbon per mL væske til en stiv søyle.
  const stiv = klem(((gC + m.mol('aq:sukkerkulor') * 132) / Math.max(V, 0.1) - 0.08) / 0.12), maks = TETT + (SOYLE - TETT) * stiv, naa = mem.kullpust ?? TETT;
  const driv = klem(gassMLs / (8 * gC)) * klem((m.state.T - 363) / 12);
  if (maks > naa && driv > 0) mem.kullpust = naa + (maks - naa) * (1 - Math.exp((-driv * h) / 7));
}
/** Når sukker forkuller i syre, svever de fineste karbonkornene i væska og gjør den svart: samlet overflate, cm² (anslag: 3 % av karbonet, 2 µm store korn). */
export const karbonstov = (m: Mixture): number => (m.state.mem.kullsukker ? 0.03 * m.mol('s:C') * 12.011 * 15000 : 0);
/** mL romvolum per gram når karbonet er blåst opp, ellers undefined. */
export const oppblast = (m: Mixture, sub: string): number | undefined => (sub === 'C' && (m.state.mem.kullpust ?? 0) > 1.5 ? m.state.mem.kullpust : undefined);
