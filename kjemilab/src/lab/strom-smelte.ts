/** Elektrolyse av smeltede salter: metallet dannes ved katoden og halogenet ved anoden. Ionene i fast salt sitter fast, så der går det ingen strøm. */
import { substance } from '../chem/registry.ts';
import type { Mixture } from '../chem/mixture.ts';
import type { RedoxCouple } from '../chem/types.ts';
import { profilAv } from './catalog.ts';
import { heightAt } from './profiles.ts';
import type { LabObject } from './types.ts';

type Beholder = LabObject & { mix: Mixture };
/**
 * Kationene med ladning, potensial mot Cl₂/Cl⁻ i smelten (V) og ledningsevnen til kloridet like over smeltepunktet (S/cm).
 * Potensialene er regnet av ΔHf°, S° og smeltevarmen i CRC Handbook ved 450–850 °C (ΔCp = 0): NaCl 3,18 V, PbCl₂ 1,21 V, ZnCl₂ 1,59 V.
 * Ledningsevnene er avrundet etter Janz, Molten Salts Handbook (1967). ZnCl₂ danner kjeder og leder dårlig.
 */
const KATION: Record<string, { z: number; E: number; kappa: number }> = {
  Pb: { z: 2, E: -1.21, kappa: 1.4 }, Zn: { z: 2, E: -1.59, kappa: 0.05 }, Li: { z: 1, E: -3.43, kappa: 5.8 }, Na: { z: 1, E: -3.18, kappa: 3.6 }, K: { z: 1, E: -3.44, kappa: 2.2 },
  Mg: { z: 2, E: -2.46, kappa: 1 }, Ca: { z: 2, E: -3.26, kappa: 2.1 }, Ag: { z: 1, E: -0.86, kappa: 3.9 },
};
/** Anionene: potensial mot Cl₂/Cl⁻ fra PbBr₂ (1,05 V), NaBr, AgBr, PbI₂ (0,67 V) og KI. Hydroksid gir oksygen; 2,2 V for NaOH er spenningen i Castner-prosessen. */
const ANION: Record<string, { E: number; gass: string; kappa: number }> = { Cl: { E: 0, gass: 'Cl2', kappa: 1 }, Br: { E: -0.18, gass: 'Br2', kappa: 0.65 }, I: { E: -0.6, gass: 'I2', kappa: 0.4 }, OH: { E: -1, gass: 'O2', kappa: 0.65 } };
const SALT = /^(Pb|Zn|Li|Na|K|Mg|Ca|Ag)(Cl|Br|I|OH)2?$/;

export interface Smelte { /** Høyden på smelten over bunnen, cm. */ h: number; kappa: number; kat: string[]; an: string[] }
/** Smelten i et kar uten vann, eller null når det ikke er noe smeltet salt der. */
export function smelteI(v: Beholder): Smelte | null {
  const m = v.mix; if (m.harPolar) return null;
  let V = 0, k = 0; const kat = new Set<string>(), an = new Set<string>();
  for (const l of m.state.solids) {
    const vol = l.mol * m.db.info(l.sub).Vm, q = l.smeltet && l.mol > 1e-7 ? SALT.exec(l.sub) : null;
    if (l.smeltet) V += vol;
    if (q) { k += vol * KATION[q[1]].kappa * ANION[q[2]].kappa; kat.add(q[1]); an.add(q[2]); }
  }
  const p = profilAv(v); if (!(k > 0) || !p) return null;
  return { h: heightAt(p.inner, 1.1 * V) - p.inner[0][1], kappa: k / V, kat: [...kat], an: [...an] };
}
/** Står det et fast, usmeltet salt i karet? */
export const fastSalt = (v: Beholder): boolean => !v.mix.harPolar && v.mix.state.solids.some((l) => !l.smeltet && l.mol > 1e-5 && substance.get(l.sub)?.klasse.includes('salt'));

const par = new Map<string, RedoxCouple>();
const lagPar = (id: string, ox: Record<string, number>, red: Record<string, number>, n: number, ligning: string): RedoxCouple => { let c = par.get(id); if (!c) par.set(id, (c = { id, ox, red, n, E0: 0, kOx: 1, kRed: 1, ligning } as RedoxCouple)); return c; };
/** Halvreaksjonene som er mulige i smelten, med potensial mot Cl₂/Cl⁻. */
export function smeltereaksjoner(s: Smelte): { c: RedoxCouple; E: number; oks: boolean }[] {
  return [
    ...s.kat.map((M) => { const z = KATION[M].z, t = z === 2 ? '²⁺' : '⁺'; return { c: lagPar(`${M}+${z === 2 ? 2 : ''}/${M}`, { [`aq:${M}+${z === 2 ? 2 : ''}`]: 1 }, { [`s:${M}`]: 1 }, z, `${M}${t}(l) + ${z === 2 ? '2' : ''}e⁻ → ${M}(l)`), E: KATION[M].E, oks: false }; }),
    ...s.an.map((X) => ({ c: X === 'OH' ? lagPar('O2/OH-', { 'g:O2': 1 }, { 'aq:OH-': 4 }, 4, 'O₂(g) + 2H₂O(g) + 4e⁻ → 4OH⁻(l)') : lagPar(`${X}2/${X}-`, { [`g:${X}2`]: 1 }, { [`aq:${X}-`]: 2 }, 2, `${X}₂(g) + 2e⁻ → 2${X}⁻(l)`), E: ANION[X].E, oks: true })),
  ];
}

/** `mol` omganger av halvreaksjonen (negativ: reduksjon). Saltet brukes opp ved katoden, og like mye ladning går ut som halogen ved anoden. */
export function smelteOmsett(v: Beholder, c: RedoxCouple, mol: number): void {
  const m = v.mix, s = m.state, metall = c.id.split('/')[1];
  if (mol > 0 && !KATION[metall]) { const g = c.id.split('/')[0]; s.gas[g] = (s.gas[g] ?? 0) + mol; if (g === 'O2') s.gas.H2O = (s.gas.H2O ?? 0) + 2 * mol; return; }
  if (!(mol < 0)) return;
  let igjen = -mol;
  for (const l of [...s.solids]) if (l.smeltet && SALT.exec(l.sub)?.[1] === metall && igjen > 0) { const n = Math.min(igjen, l.mol); m.taFast(l.sub, n, (x) => !!x.smeltet); igjen -= n; }
  const n = -mol - igjen, smp = substance.get(metall)!.smp ?? 0; // dråper på et par millimeter
  if (n > 0) m.leggFast({ sub: metall, mol: n, form: 'klump', area: (3 / 0.1) * n * m.db.info(metall).Vm, susp: 0, smeltet: s.T > smp + 273.15 || undefined });
}
