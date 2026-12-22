import { describe, expect, it } from 'vitest';
import * as P from '../src/lab/profiles.ts';
import { absorbanceSpectrum, linearToHex, transmittedRGB } from '../src/chem/spectra.ts';

const all: Record<string, P.GlassProfile> = {
  b250: P.beaker(250), b50: P.beaker(50), e250: P.erlenmeyer(250), rør: P.testTube(), s100: P.cylinder(100), s10: P.cylinder(10),
  m100: P.volumetricFlask(100), r250: P.roundFlask(250), byr: P.burette(), skille: P.separatoryFunnel(),
  ur: P.dish('urglass'), petri: P.dish('petriskål'), inn: P.dish('inndampingsskål'), digel: P.dish('digel'),
};
describe('glassprofiler', () => {
  for (const [k, p] of Object.entries(all)) it(k, () => {
    for (let i = 1; i < p.inner.length; i++) expect(p.inner[i][1], `${k} inner ${i}`).toBeGreaterThanOrEqual(p.inner[i - 1][1] - 1e-9);
    const v = p.capacity * 0.5;
    expect(P.volumeAt(p.inner, P.heightAt(p.inner, v))).toBeCloseTo(v, 2);
    expect(P.volumeAt(p.inner, p.height)).toBeGreaterThanOrEqual(p.capacity * 0.999);
  });
});
describe('spektra', () => {
  it('kobbersulfat er blått, permanganat fiolett, klart vann hvitt', () => {
    const cu = transmittedRGB(absorbanceSpectrum([{ bands: [{ nm: 810, eps: 12, fwhm: 260 }], c: 0.5 }]), 5);
    expect(cu[2]).toBeGreaterThan(cu[0] * 2);
    const mn = transmittedRGB(absorbanceSpectrum([{ bands: [{ nm: 526, eps: 2400, fwhm: 90 }], c: 2e-4 }]), 5);
    expect(mn[1]).toBeLessThan(Math.min(mn[0], mn[2]));
    for (const v of transmittedRGB(absorbanceSpectrum([]), 5)) expect(v).toBeCloseTo(1, 9);
  });
});
