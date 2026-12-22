import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { hoydeForVolum, Skvulp, volumUnderPlan } from '../src/render/vessel/overflate.ts';
import * as P from '../src/lab/profiles.ts';
import { absorbanceSpectrum, linearToHex, transmittedRGB } from '../src/chem/spectra.ts';

const all: Record<string, P.GlassProfile> = {
  b250: P.beaker(250), b50: P.beaker(50), e250: P.erlenmeyer(250), rør: P.testTube(), s100: P.cylinder(100), s10: P.cylinder(10),
  m100: P.volumetricFlask(100), r250: P.roundFlask(250), byr: P.burette(), skille: P.separatoryFunnel(),
  b100: P.beaker(100), b600: P.beaker(600), e100: P.erlenmeyer(100), e500: P.erlenmeyer(500), s25: P.cylinder(25), s50: P.cylinder(50), s250: P.cylinder(250),
  m50: P.volumetricFlask(50), m250: P.volumetricFlask(250), m500: P.volumetricFlask(500), r100: P.roundFlask(100), suge: P.suctionFlask(), kar: P.trough(), kal: P.calorimeter(),
  kyv: P.cuvette(), u: P.uTube(), sprøyte: P.gasSyringe(), f100: P.reagentBottle(100), f500: P.reagentBottle(500), morter: P.mortar(),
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
/** Korteste avstand fra et punkt på innerveggen til ytterveggen. */
const vegg = (p: P.GlassProfile) => Math.min(...p.inner.filter(([r]) => r > 0.2).map(([r, y]) => Math.min(...p.outer.slice(1).map(([bx, by], i) => {
  const [ax, ay] = p.outer[i], l = (bx - ax) ** 2 + (by - ay) ** 2 || 1e-9, t = Math.max(0, Math.min(1, ((r - ax) * (bx - ax) + (y - ay) * (by - ay)) / l));
  return Math.hypot(r - ax - t * (bx - ax), y - ay - t * (by - ay));
}))));
describe('mål på ekte glass', () => {
  const D = (p: P.GlassProfile) => 2 * Math.max(...p.outer.map((q) => q[0]));
  it.each([['b250', 7, 9.5], ['e250', 8.5, 14.5], ['m100', 6.1, 17], ['s100', 5.7, 25], ['suge', 8.9, 15.5], ['f500', 8.6, 17.2]] as const)('%s', (k, d, h) => {
    expect(D(all[k])).toBeGreaterThan(d * 0.95); expect(D(all[k])).toBeLessThan(d * 1.07); expect(all[k].height).toBeCloseTo(h, 1);
  });
  it('veggene er tynne, men aldri borte', () => { for (const [k, p] of Object.entries(all)) if (!p.form) { expect(vegg(p), k).toBeGreaterThan(0.055); expect(vegg(p), k).toBeLessThan(0.6); } });
  it('målekolbens merke ligger i halsen', () => { for (const k of ['m50', 'm100', 'm250', 'm500']) { const p = all[k], y = P.heightAt(p.inner, p.capacity); expect(P.profileRadius(p.inner, y)).toBeLessThan(1.1); expect(y / p.height).toBeGreaterThan(0.55); expect(y / p.height).toBeLessThan(0.8); } });
  it('alle målestreker får plass under kanten', () => { for (const [k, p] of Object.entries(all)) for (const m of p.marks ?? []) expect(P.heightAt(p.inner, m.mL), `${k} ${m.mL}`).toBeLessThan(p.height - 0.2); });
  it('u-røret rommer to søyler', () => { const p = all.u, y = 12; expect((P.volumeAt(p.inner, y + 1) - P.volumeAt(p.inner, y)) / (2 * Math.PI)).toBeCloseTo(1, 1); });
});
describe('vippet væskeflate', () => {
  it('bevarer volumet', () => {
    const p = all.b250;
    for (const v of [0, 0.3, 0.9, 1.3]) for (const mL of [40, 120]) { const n = new Vector3(Math.sin(v), Math.cos(v), 0); expect(volumUnderPlan(p.inner, n, hoydeForVolum(p.inner, n, mL), 400)).toBeCloseTo(mL, -0.3); }
  });
  it('skvulpet dør ut', () => { const s = new Skvulp(), q = new Vector3(); s.steg(q, 0.016, 3.3, 5, 1); s.dytt(2, 0); let m = 0; for (let i = 0; i < 900; i++) { s.steg(q, 0.016, 3.3, 5, 1); m = Math.max(m, Math.abs(s.hx)); } expect(m).toBeGreaterThan(0.03); expect(Math.abs(s.hx)).toBeLessThan(0.002); });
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
