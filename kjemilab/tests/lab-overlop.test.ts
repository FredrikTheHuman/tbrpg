/** Fulle flasker som renner over i skåla, avsetting med kapillarrør, oksygenet i brenselcella og fargenavn som blekner. */
import { describe, expect, it } from 'vitest';
import { Mixture } from '../src/chem/mixture.ts';
import { nyFarge } from '../src/chem/tekst.ts';
import { absorbans } from '../src/chem/visual.ts';
import type { Flekk } from '../src/lab/kromatografi.ts';
import { lagLab, type Lab } from './lab-hjelp.ts';

const flaskeISkal = (vann: number): Lab => {
  const l = lagLab(); l.ta('petriskal', 's', 0); l.ta('reagensflaske', 'f', 0.3, 0, undefined, { storrelse: '100', state: { kork: false } }); l.gjor({ a: 'plasser', id: 'f', i: 's', slot: 'bad' });
  l.ta('begerglass', 'b', -0.3, 0, [{ sub: 'H2O', mL: 170 }], { storrelse: '250' }); if (vann) l.spill({ a: 'hell', fra: 'b', til: 'f', mL: vann });
  return l;
};
const solt = (l: Lab) => l.w.sol.reduce((a, x) => a + x.mL, 0);

describe('flaska er full', { timeout: 60000 }, () => {
  it('det som renner over, havner i skåla flaska står i', () => {
    const l = flaskeISkal(160); l.w.step(2);
    expect(l.mix('f').volume).toBeGreaterThan(146); expect(l.mix('s').volume).toBeGreaterThan(10); expect(l.mix('f').volume + l.mix('s').volume).toBeCloseTo(160, 0); expect(solt(l)).toBeLessThan(0.1);
  });
  it('et reagens som slippes ned under vannflata, presser ut like mye vann, og reagenset blir i flaska', () => {
    const l = flaskeISkal(160); l.w.step(2); const V = l.mix('f').volume, s = l.mix('s').volume;
    l.ta('reagensflaske', 'm', 0.5, 0, [{ sub: 'MnSO4_H2O', M: 2, mL: 50 }], { storrelse: '100' }); l.ta('pipette', 'p', 0.4, 0.2, undefined, { storrelse: '10' });
    l.spill({ a: 'pipetter', fra: 'm', til: 'f', mL: 1 }); l.w.step(1);
    expect(l.mix('f').volume).toBeCloseTo(V, 0); expect(l.mix('s').volume - s).toBeGreaterThan(0.8); expect(l.mix('s').volume - s).toBeLessThan(1.2);
    expect(l.mix('f').state.aq['Mn+2'] * 1000).toBeGreaterThan(1.9); // mmol av 2,0
  });
  it('står flaska på benken, må det være plass', () => {
    const l = lagLab(); l.ta('reagensflaske', 'f', 0, 0, [{ sub: 'H2O', mL: 147 }], { storrelse: '100', state: { kork: false } }); l.ta('reagensflaske', 'm', 0.3, 0, [{ sub: 'MnSO4_H2O', M: 2, mL: 50 }], { storrelse: '100' }); l.ta('pipette', 'p', 0.2, 0.2, undefined, { storrelse: '10' });
    expect(l.nekt({ a: 'pipetter', fra: 'm', til: 'f', mL: 2 })).toContain('ikke plass');
  });
  it('en full flaske med kork får ikke trykk av å stå, og risting slipper ikke inn luft', () => {
    const l = flaskeISkal(160); l.gjor({ a: 'sett', id: 'f', felt: 'kork', verdi: true }); const o2 = () => { const s = l.mix('f').state; return (s.aq.O2 ?? 0) + (s.gas.O2 ?? 0); }, n = o2();
    l.spill({ a: 'rist', id: 'f', s: 20 }); l.w.step(60);
    expect(o2()).toBeCloseTo(n, 6); expect(l.meldinger().filter((m) => /trykk/i.test(m))).toEqual([]);
  });
});

describe('avsetting med kapillarrør', { timeout: 60000 }, () => {
  const plate = (): Lab => { const l = lagLab(); l.ta('reagensror', 'r', undefined, 0, [{ sub: 'etanol', pst: 96, mL: 5 }, { sub: 'paracetamol', g: 0.05 }]); l.w.step(120); l.ta('tlcplate', 'p', 0.2); return l; };
  const F = (l: Lab) => l.w.objects.get('p')!.state.flekker as Flekk[];
  const sett = (l: Lab, mL: number) => l.spill({ a: 'pipetter', fra: 'r', til: 'p', mL, x: 0.5 });
  it('tre små omganger med tørking gir én smal flekk med tre ganger så mye stoff', () => {
    const l = plate(); sett(l, 0.0007); const en = F(l)[0]; for (let i = 0; i < 2; i++) { l.w.step(10); sett(l, 0.0007); }
    expect(F(l)).toHaveLength(1); expect(F(l)[0].mL! / en.mL!).toBeCloseTo(3, 3); expect(F(l)[0].bredde).toBeCloseTo(en.bredde!, 3);
    const m = plate(); sett(m, 0.0021); expect(F(m)[0].bredde!).toBeGreaterThan(F(l)[0].bredde! * 1.1);
  });
  it('venter du ikke til flekken er tørr, brer den seg', () => {
    const l = plate(); sett(l, 0.0007); const b = F(l)[0].bredde!; sett(l, 0.0007); expect(F(l)).toHaveLength(1); expect(F(l)[0].bredde!).toBeGreaterThan(b);
  });
  it('bruker kapillarrøret på benken, legger det tilbake og tar et nytt til neste løsning', () => {
    const l = plate(); l.ta('kapillarror', 'k1', 0.4); l.ta('kapillarror', 'k2', 0.5); l.ta('reagensror', 'q', undefined, 0, [{ sub: 'etanol', pst: 96, mL: 5 }, { sub: 'koffein', g: 0.05 }]); l.w.step(120);
    const for_ = l.w.worldPose('k1').pos; sett(l, 0.002); l.spill({ a: 'pipetter', fra: 'q', til: 'p', mL: 0.002, x: 0.2 }); l.w.step(3);
    expect(l.w.objects.get('k1')!.state.avsatt).toBe('r'); expect(l.w.objects.get('k2')!.state.avsatt).toBe('q');
    l.w.worldPose('k1').pos.forEach((v, i) => expect(v).toBeCloseTo(for_[i], 3));
  });
});

it('i brenselcella brukes det halvparten så mye oksygen som hydrogen', { timeout: 240000 }, () => {
  const l = lagLab(); l.ta('begerglass', 'kar', 0, 0, [{ sub: 'H2SO4', M: 1, mL: 450 }], { storrelse: '600' });
  for (const [e, r] of [['o', 'ro'], ['h', 'rh']]) { l.ta('elektrode', e, -0.4, 0, undefined, { state: { sub: 'Pt' } }); l.gjor({ a: 'plasser', id: e, i: 'kar' }); l.ta('malesylinder', r, -0.3, 0, undefined, { storrelse: '10' }); l.gjor({ a: 'plasser', id: r, i: e }); }
  l.ta('stromforsyning', 's', 0.4, 0, undefined, { state: { U: 6, Imaks: 0.3, pa: false } }); l.ta('motstand', 'm', 0.3, 0.2, undefined, { storrelse: '100' });
  l.gjor({ a: 'koble', fra: 's', kontaktFra: 'pluss', til: 'o', kontaktTil: 'klemme', med: 'ledning' }); l.gjor({ a: 'koble', fra: 's', kontaktFra: 'minus', til: 'h', kontaktTil: 'klemme', med: 'ledning' });
  l.gjor({ a: 'sett', id: 's', felt: 'pa', verdi: true }); l.w.step(200); l.gjor({ a: 'sett', id: 's', felt: 'pa', verdi: false });
  l.gjor({ a: 'koble-fra', fra: 's', til: 'o' }); l.gjor({ a: 'koble-fra', fra: 's', til: 'h' }); l.w.step(400);
  const mol = (r: string, k: string) => { const s = l.mix(r).state; return (s.gas[k] ?? 0) + (s.aq[k] ?? 0); }, o0 = mol('ro', 'O2'), h0 = mol('rh', 'H2');
  l.gjor({ a: 'koble', fra: 'o', kontaktFra: 'klemme', til: 'm', kontaktTil: 'a', med: 'ledning' }); l.gjor({ a: 'koble', fra: 'h', kontaktFra: 'klemme', til: 'm', kontaktTil: 'b', med: 'ledning' });
  l.w.step(900); const o = o0 - mol('ro', 'O2'), h = h0 - mol('rh', 'H2');
  expect(h).toBeGreaterThan(5e-6); expect(o / h).toBeGreaterThan(0.4); expect(o / h).toBeLessThan(0.6);
});

describe('avlesning', () => {
  it('et fargestoff som blekner på grensa mellom blått og fiolett, får ikke nytt navn', () => {
    const m = Mixture.fraReagens({ sub: 'krystallfiolett', M: 2e-5, mL: 50 }), A = Array.from(absorbans(m, 'polar')), kobber = Array.from(absorbans(Mixture.fraReagens({ sub: 'CuSO4_5H2O', M: 0.2, mL: 50 }), 'polar'));
    const lys = A.map((v) => v * 0.3), annet = kobber;
    expect(nyFarge('blåfiolett', A, lys)).toMatch(/blåfiolett$/); expect(nyFarge('blåfiolett', A, annet)).not.toMatch(/fiolett/);
  });
  it('ledningsevnen til saltsyre følger temperaturen: 0,10 mol/L har 35–37 mS/cm ved 20 °C og omtrent 39 ved 25 °C', () => {
    const k = (T: number) => { const m = Mixture.fraReagens({ sub: 'HCl', M: 0.1, mL: 100, T }); return m.analyse().konduktivitet; };
    expect(k(20)).toBeGreaterThan(35); expect(k(20)).toBeLessThan(37); expect(k(25)).toBeGreaterThan(37.5); expect(k(25)).toBeLessThan(40);
  });
});
