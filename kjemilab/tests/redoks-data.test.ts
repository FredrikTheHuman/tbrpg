import { describe, expect, it } from 'vitest';
import { COUPLES, PARFAKTOR, BARE_LISTET } from '../src/chem/data/redox.ts';
import { ubalanse, finnesIRegister, registerFylt } from './redoks-hjelp.ts';

/**
 * ΔGf° i kJ/mol. CRC Handbook «Thermodynamic Properties of Aqueous Ions» / «Standard Thermodynamic Properties» (via
 * python-pakken chemicals), og NBS-tabellene for nøytrale løste molekyler, V- og Mn-spesier som CRC-tabellen mangler.
 */
const G: Record<string, number> = {
  'aq:H+': 0, H2O: -237.1, 'g:H2': 0, 'aq:Li+': -293.3, 'aq:Na+': -261.9, 'aq:K+': -283.3, 'aq:Rb+': -284.0, 'aq:Cs+': -292.0, 'aq:Mg+2': -454.8, 'aq:Ca+2': -553.6, 'aq:Sr+2': -559.5, 'aq:Ba+2': -560.8,
  'aq:Al+3': -485.0, 'aq:Mn+2': -228.1, 'aq:Zn+2': -147.1, 'aq:Fe+2': -78.9, 'aq:Fe+3': -4.7, 'aq:Cd+2': -77.6, 'aq:Co+2': -54.4, 'aq:Co+3': 134.0, 'aq:Ni+2': -45.6, 'aq:Sn+2': -27.2, 'aq:Pb+2': -24.4,
  'aq:Cu+2': 65.5, 'aq:Cu+': 50.0, 'aq:Ag+': 77.1, 'aq:Hg+2': 164.4, 'aq:Hg2+2': 153.5, 's:Hg2Cl2': -210.7, 'aq:AuCl4-': -235.1, 'aq:Bi+3': 82.8, 'aq:V+3': -242.3, 'aq:V+2': -217.6, 'aq:VO+2': -446.4, 'aq:VO2+': -587.0,
  's:AgCl': -109.8, 's:CuI': -69.5, 's:CuCl': -119.9, 's:PbSO4': -813.0, 's:PbO2': -217.3, 's:MnO2': -465.1,
  'aq:MnO4-': -447.2, 'aq:MnO4-2': -500.7, 'aq:Fe(CN)6-3': 729.4, 'aq:Fe(CN)6-4': 695.1,
  'aq:Cl-': -131.2, 'aq:Br-': -104.0, 'aq:I-': -51.6, 'aq:Cl2': 6.94, 'aq:Br2': 3.96, 'aq:I2': 16.4, 'aq:ClO-': -36.8, 'aq:BrO-': -33.4, 'aq:ClO3-': -8.0, 'aq:BrO3-': 18.6, 'aq:IO3-': -128.0,
  'aq:O2': 16.4, 'aq:H2O2': -134.0, 'aq:S2O8-2': -1114.9, 'aq:SO4-2': -744.5, 'aq:S4O6-2': -1040.4, 'aq:S2O3-2': -522.5, 'aq:SO3-2': -486.5, 'g:SO2': -300.1, 'aq:S-2': 85.8,
  'aq:NO3-': -111.3, 'aq:NO2-': -32.2, 'aq:NH4+': -79.3, 'g:NO': 87.6, 'g:NO2': 51.3, 'aq:CO2': -386.0, 'aq:C2O4-2': -673.9, 'aq:HCOO-': -351.0, 'aq:CH3COO-': -369.3, 'aq:etanol': -181.6,
};

describe('halvreaksjoner', () => {
  it('har minst 60 par med unike id-er', () => {
    expect(COUPLES.length).toBeGreaterThanOrEqual(60);
    expect(new Set(COUPLES.map((c) => c.id)).size).toBe(COUPLES.length);
  });
  it.each(COUPLES.map((c) => [c.id, c] as const))('%s er masse- og ladningsbalansert', (_i, c) => {
    const st: Record<string, number> = {};
    for (const r in c.ox) st[r] = (st[r] ?? 0) - c.ox[r];
    for (const r in c.red) st[r] = (st[r] ?? 0) + c.red[r];
    expect(ubalanse(st)).toEqual({ q: -c.n }); // ladningen synker med n når elektronene ikke er tatt med
  });
  it('E° stemmer med ΔGf° fra CRC/NBS innenfor 0,06 V', () => {
    const avvik: string[] = [];
    let testet = 0;
    for (const c of COUPLES) {
      const alle = [...Object.keys(c.ox), ...Object.keys(c.red)];
      if (!alle.every((r) => r in G || (r.startsWith('s:') && /^[A-Z][a-z]?$/.test(r.slice(2))))) continue;
      let dG = 0;
      for (const r in c.red) dG += c.red[r] * (G[r] ?? 0);
      for (const r in c.ox) dG -= c.ox[r] * (G[r] ?? 0);
      const E = -dG / (96.485 * c.n);
      testet++;
      if (Math.abs(E - c.E0) > 0.06) avvik.push(`${c.id}: tabell ${c.E0}, fra ΔG ${E.toFixed(3)}`);
    }
    expect(testet).toBeGreaterThan(50);
    expect(avvik).toEqual([]);
  });
  it('unntakstabellen viser til par som finnes', () => {
    const ids = new Set(COUPLES.map((c) => c.id));
    const feil = Object.keys(PARFAKTOR).filter((k) => { const [a, b] = k.split('|'); return !ids.has(a) || !ids.has(b); });
    expect(feil).toEqual([]);
    expect(BARE_LISTET.has('Cu+2/Cu')).toBe(true);
    expect(BARE_LISTET.has('Ag+/Ag')).toBe(true);
    expect(BARE_LISTET.has('MnO4-/Mn+2')).toBe(false);
  });
  it('alle referanser finnes i registeret', (t) => {
    const f = registerFylt();
    if (!f.uorganisk || !f.organisk || !f.komponenter) t.skip('registeret er ikke fylt ennå');
    const mangler = new Set(COUPLES.flatMap((c) => [...Object.keys(c.ox), ...Object.keys(c.red)]).filter((r) => !finnesIRegister(r)));
    expect([...mangler]).toEqual([]);
  });
});
