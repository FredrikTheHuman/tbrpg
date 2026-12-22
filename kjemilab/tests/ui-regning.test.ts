import { describe, expect, it } from 'vitest';
import { balanser, beregnPH } from '../src/ui/regning.ts';

const bal = (s: string) => { const r = balanser(s); return 'feil' in r ? r.feil : r.tekst; };
describe('balansering', () => {
  it.each([
    ['H2 + O2 -> H2O', '2H2 + O2 → 2H2O'],
    ['KMnO4 + HCl -> KCl + MnCl2 + H2O + Cl2', '2KMnO4 + 16HCl → 2KCl + 2MnCl2 + 8H2O + 5Cl2'],
    ['Fe + O2 = Fe2O3', '4Fe + 3O2 → 2Fe2O3'],
    ['MnO4- + Fe2+ + H+ -> Mn2+ + Fe3+ + H2O', 'MnO4- + 5Fe2+ + 8H+ → Mn2+ + 5Fe3+ + 4H2O'],
    ['Cr2O7^2- + 14 H+ + e- → Cr3+ + H2O', 'Cr2O7^2- + 14H+ + 6e⁻ → 2Cr3+ + 7H2O'],
    ['C6H12O6(aq) + O2(g) -> CO2(g) + H2O(l)', 'C6H12O6 + 6O2 → 6CO2 + 6H2O'],
    ['CuSO4·5H2O -> CuSO4 + H2O', 'CuSO4·5H2O → CuSO4 + 5H2O'],
    ['Cu + HNO3 -> Cu(NO3)2 + NO + H2O', '3Cu + 8HNO3 → 3Cu(NO3)2 + 2NO + 4H2O'],
  ])('%s', (inn, ut) => { expect(bal(inn)).toBe(ut); });
  it('forklarer feil', () => {
    expect(bal('Fe + O2 -> CuO')).toMatch(/bare på/);
    expect(bal('H2 + O2')).toMatch(/pil/);
    expect(bal('NaCl -> Na2Cl')).toMatch(/kan ikke balanseres/);
    expect(bal('KClO3 + HCl -> KCl + Cl2 + ClO2 + H2O')).toMatch(/flere måter/);
  });
});
describe('pH', () => {
  it('sterke og svake', () => {
    expect(beregnPH('sterk syre', 0.1)).toBeCloseTo(1, 3);
    expect(beregnPH('sterk base', 0.01)).toBeCloseTo(12, 3);
    expect(beregnPH('sterk syre', 1e-8)).toBeCloseTo(6.98, 2);
    expect(beregnPH('svak syre', 0.1, 4.76)).toBeCloseTo(2.88, 2);
    expect(beregnPH('svak base', 0.1, 9.25)).toBeCloseTo(11.12, 2);
    expect(beregnPH('buffer', 0.1, 4.76, 0.1)).toBeCloseTo(4.76, 2);
  });
});
