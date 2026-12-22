/** Forløp over tid: hendelser, farger, gass, faseoverganger, brann. Bruker den lille databasen. */
import { afterEach, describe, expect, it } from 'vitest';
import { Mixture } from '../src/chem/mixture.ts';
import { config } from '../src/chem/config.ts';
import { molarMasse, penFormel, tolkFormel } from '../src/chem/formula.ts';
import { GRUNNSTOFF } from '../src/chem/elements.ts';
import { sigmaRGB } from '../src/chem/spectra.ts';
import { absorbans } from '../src/chem/visual.ts';
import { kokepunkt } from '../src/chem/engine.ts';
import type { ChemEvent, MixEnv, Reagens } from '../src/chem/types.ts';
import { miniDb } from './fixtures/minidb.ts';

const lag = (...r: Reagens[]) => { const m = new Mixture({}, miniDb); for (const x of r) m.add(x); return m; };
const kjor = (m: Mixture, s: number, e: Partial<MixEnv> = {}, dt = 0.1): ChemEvent[] => { const ut: ChemEvent[] = []; for (let t = 0; t < s - 1e-9; t += dt) ut.push(...m.step(dt, e).events); return ut; };
const sol = (m: Mixture, id: string) => m.mol('s:' + id);

describe('formler', () => {
  it('molar masse, parenteser og krystallvann', () => {
    expect(molarMasse('CuSO4·5H2O')).toBeCloseTo(249.68, 1);
    expect(molarMasse('Ca3(PO4)2')).toBeCloseTo(310.18, 1);
    expect(molarMasse('CuSO4·0.5H2O')).toBeCloseTo(168.61, 1);
    expect(tolkFormel('(NH4)2Fe(SO4)2·6H2O')!.atomer).toMatchObject({ N: 2, H: 20, Fe: 1, S: 2, O: 14 });
    expect(tolkFormel('Xx2')).toBeNull();
    expect(GRUNNSTOFF.length).toBe(118);
    expect(penFormel('SO4', -2)).toBe('SO₄²⁻');
  });
});

describe('hendelser', () => {
  it('bunnfall meldes én gang, med balansert netto ioneligning', () => {
    const m = lag({ sub: 'AgNO3', M: 0.1, mL: 10 }), ev = kjor(m, 1); m.add({ sub: 'NaCl', M: 0.1, mL: 10 });
    ev.push(...kjor(m, 60, { stir: 0.3 }));
    const f = ev.filter((e) => e.kind === 'felling');
    expect(f.length).toBe(1);
    expect(f[0].ligning).toBe('Ag⁺(aq) + Cl⁻(aq) → AgCl(s)');
    expect(f[0].tekst).toBe('Det dannes et hvitt bunnfall av sølvklorid.');
    expect(sol(m, 'AgCl') * 143.32).toBeCloseTo(0.143, 2);
  });
  it('nøytralisasjon: sterk mot sterk og svak syre mot sterk base', () => {
    let m = lag({ sub: 'HCl', M: 0.1, mL: 10 }); m.add({ sub: 'NaOH', M: 0.1, mL: 5 });
    expect(kjor(m, 0.2).map((e) => e.ligning)).toContain('H₃O⁺(aq) + OH⁻(aq) → 2H₂O(l)');
    m = lag({ sub: 'etansyre', M: 0.1, mL: 10 }); m.add({ sub: 'NaOH', M: 0.1, mL: 5 });
    expect(kjor(m, 0.2).find((e) => e.id === 'noytralisasjon')!.ligning).toBe('CH₃COOH(aq) + OH⁻(aq) → CH₃COO⁻(aq) + H₂O(l)');
  });
  it('kobberhydroksid løses i ammoniakk til mørkeblått kompleks', () => {
    const m = lag({ sub: 'CuSO4', M: 0.05, mL: 20 }); m.add({ sub: 'NH3', M: 1, mL: 1 });
    let ev = kjor(m, 5, { stir: 0.5 });
    expect(ev.some((e) => e.id === 'felling:Cu(OH)2')).toBe(true);
    m.add({ sub: 'NH3', M: 13, mL: 8 }); ev = kjor(m, 60, { stir: 0.6 });
    expect(sol(m, 'Cu(OH)2')).toBeLessThan(1e-6);
    expect(m.conc('aq:Cu(NH3)4+2')).toBeGreaterThan(0.02);
    expect(ev.some((e) => e.id.startsWith('kompleks:Cu(NH3)'))).toBe(true);
  });
  it('syre på karbonat: CO₂ bobler, og massen som mangler er CO₂', () => {
    const m = lag({ sub: 'HCl', M: 1, mL: 50 }), m0 = m.totalmasse(); m.add({ sub: 'Na2CO3', g: 1 });
    const ev = kjor(m, 120, { stir: 0.6 });
    expect(ev.some((e) => e.id === 'gass:CO2')).toBe(true);
    const co2 = 1 / 105.99, tapt = m0 + 1 - m.totalmasse();
    expect(tapt / 44.01 / co2).toBeGreaterThan(0.7); expect(tapt / 44.01 / co2).toBeLessThan(1.15);
  });
});

describe('metaller og forbrenning', () => {
  it('sink i kobbersulfat får et kobberbelegg', () => {
    const m = lag({ sub: 'CuSO4', M: 0.5, mL: 50 }); m.add({ sub: 'Zn', g: 5, form: 'strimmel' });
    const ev = kjor(m, 60, { stir: 0.3 });
    expect(ev.filter((e) => e.id === 'zn-cu').length).toBe(1);
    const zn = m.visual(6).faste.find((f) => f.sub === 'Zn')!;
    expect(zn.belegg?.sub).toBe('Cu'); expect(zn.belegg!.dekning).toBeGreaterThan(0.5);
    expect(sol(m, 'Cu')).toBeCloseTo(5 / 65.38 - sol(m, 'Zn'), 6);
  });
  it('magnesium: brenner med flamme og blir til MgO', () => {
    const m = lag({ sub: 'Mg', g: 0.1, form: 'band' });
    let ev = kjor(m, 5);
    expect(ev.length).toBe(0);
    ev = kjor(m, 0.3, { tent: true, capacity: 1 });
    expect(ev.some((e) => e.kind === 'antennelse')).toBe(true); expect(m.visual(5).flamme).not.toBeNull();
    kjor(m, 30, { capacity: 1 });
    expect(sol(m, 'MgO')).toBeCloseTo(0.1 / 24.305, 5);
    expect(m.visual(5).flamme).toBeNull();
  });
  it('etanol brenner først når den tennes, og ikke med mye vann i', () => {
    const m = lag({ sub: 'etanol', mL: 2 });
    kjor(m, 2); expect(m.visual(5).flamme).toBeNull();
    kjor(m, 1, { tent: true }); expect(m.visual(5).flamme).not.toBeNull();
    const g0 = m.totalmasse(); kjor(m, 5); expect(m.totalmasse()).toBeLessThan(g0);
    const v = lag({ sub: 'H2O', mL: 95 }); v.add({ sub: 'etanol', mL: 5 }); kjor(v, 2, { tent: true });
    expect(v.visual(5).flamme).toBeNull();
  });
});

describe('gass', () => {
  it('CO₂ blir liggende i et begerglass, hydrogen forsvinner', () => {
    const c = lag(), h = lag();
    for (const [m, g] of [[c, 'CO2'], [h, 'H2']] as const) { kjor(m, 0.1, { capacity: 0.25 }); m.state.gas = {}; m.addGas(g, 0.25 / 24.05, 293.15); kjor(m, 20, { capacity: 0.25, opening: 30 }); }
    expect(c.conc('g:CO2')).toBeGreaterThan(0.5); expect(h.conc('g:H2')).toBeLessThan(0.2);
  });
  it('tett kolbe: trykket stiger når det utvikles CO₂', () => {
    const m = lag({ sub: 'HCl', M: 1, mL: 50 }); m.add({ sub: 'Na2CO3', g: 1 });
    kjor(m, 60, { opening: 0, capacity: 0.25, stir: 0.5 });
    const p = m.analyse().gas.reduce((s, g) => s + g.p, 0);
    expect(p).toBeGreaterThan(1.5); expect(p).toBeLessThan(2.3);
  });
});

describe('faser', () => {
  it('saltvann kokt tørt gir igjen saltet', () => {
    const m = lag({ sub: 'NaCl', g: 2 }); m.add({ sub: 'H2O', mL: 10 });
    const ev = kjor(m, 400, { heatW: 100, UA: 0.1, stir: 0 });
    expect(ev.some((e) => e.kind === 'koking')).toBe(true);
    expect(m.state.water).toBeLessThan(1e-3); expect(sol(m, 'NaCl') * 58.44).toBeCloseTo(2, 2);
  });
  it('mettet kaliumnitrat krystalliserer ved avkjøling', () => {
    const m = lag({ sub: 'H2O', mL: 50, T: 65 }); m.add({ sub: 'KNO3', g: 40 });
    kjor(m, 150, { stir: 0.8, heatW: 120 }); const varm = sol(m, 'KNO3');
    expect(varm).toBeLessThan(0.01);
    const ev = kjor(m, 900, { UA: 3, stir: 0.3 }, 0.25);
    expect(ev.some((e) => e.id === 'krystallisering:KNO3')).toBe(true);
    // 31,6 g/100 g ved 20 °C
    expect(sol(m, 'KNO3') * 101.1).toBeGreaterThan(20); expect(sol(m, 'KNO3') * 101.1).toBeLessThan(27);
  });
  it('is holder vannet på 0 °C til den er smeltet', () => {
    const m = lag({ sub: 'H2O', mL: 100 }); m.add({ sub: 'H2O', g: 50, T: -10 });
    kjor(m, 200, { stir: 0.5 });
    expect(m.state.T - 273.15).toBeLessThan(1); expect(m.state.T - 273.15).toBeGreaterThan(-0.5);
    expect(sol(m, 'H2O')).toBeGreaterThan(0.1);
  });
  it('svovel smelter ved 115 °C', () => {
    const m = lag({ sub: 'S', g: 5 }), ev: ChemEvent[] = []; let platå = 0;
    for (let i = 0; i < 1200; i++) { ev.push(...m.step(0.1, { heatW: 10, UA: 0.02 }).events); if (Math.abs(m.state.T - 388.35) < 1) platå++; }
    expect(ev.some((e) => e.id === 'smelting:S')).toBe(true); expect(platå).toBeGreaterThan(20);
    expect(m.state.solids.every((l) => l.smeltet)).toBe(true);
  });
  it('kokepunkt: vann 100 °C, etanol 78,3 °C, saltvann høyere, lavt trykk lavere', () => {
    expect(kokepunkt(lag({ sub: 'H2O', mL: 100 }), 1.01325)! - 273.15).toBeCloseTo(100, 0);
    expect(kokepunkt(lag({ sub: 'etanol', mL: 100 }), 1.01325)! - 273.15).toBeCloseTo(78.3, 0);
    const s = lag({ sub: 'H2O', mL: 100 }); s.add({ sub: 'NaCl', g: 30 }); kjor(s, 200, { stir: 1 });
    const dT = kokepunkt(s, 1.01325)! - 373.15; expect(dT).toBeGreaterThan(4); expect(dT).toBeLessThan(7.5);
    expect(kokepunkt(lag({ sub: 'H2O', mL: 100 }), 0.5)! - 273.15).toBeCloseTo(81.3, 0);
  });
});

describe('utseende', () => {
  it('kobbersulfat er blått, og grumset synker til bunns', () => {
    const m = lag({ sub: 'CuSO4', M: 0.5, mL: 50 }), [r, g, b] = sigmaRGB(absorbans(m, 'polar'), 5);
    expect(r).toBeGreaterThan(g); expect(g).toBeGreaterThan(b);
    const s = lag({ sub: 'BaCl2', M: 0.1, mL: 25 }); s.add({ sub: 'Na2SO4', M: 0.1, mL: 25 }); kjor(s, 2, { stir: 0.5 });
    const t1 = s.visual(6).lag[0].turbiditet; kjor(s, 400, { stir: 0 }, 0.25); const t2 = s.visual(6).lag[0].turbiditet;
    expect(t1).toBeGreaterThan(2); expect(t2).toBeLessThan(0.1 * t1);
  });
  it('jod går fra brunt i vann til fiolett i heksan', () => {
    const m = lag({ sub: 'H2O', mL: 30 }); m.add({ sub: 'I2', g: 0.005 }); kjor(m, 600, { stir: 1 });
    m.add({ sub: 'heksan', mL: 20 }); kjor(m, 60, { stir: 1 });
    const v = m.visual(6); expect(v.lag.map((l) => l.fase)).toEqual(['polar', 'upolar']);
    const [r, g, b] = v.lag[1].sigma; expect(g).toBeGreaterThan(r); expect(g).toBeGreaterThan(b);
    expect(m.mol('org:I2')).toBeGreaterThan(20 * m.conc('aq:I2') * m.Vp);
  });
});

describe('avlesning', () => {
  it('konduktivitet: 0,1 M NaCl ≈ 10,7 mS/cm, rent vann nesten null', () => {
    const m = lag({ sub: 'NaCl', M: 0.1, mL: 100, T: 25 }); m.state.T = 298.15;
    expect(m.analyse().konduktivitet).toBeGreaterThan(9.8); expect(m.analyse().konduktivitet).toBeLessThan(11.5);
    expect(lag({ sub: 'H2O', mL: 100 }).analyse().konduktivitet).toBeLessThan(0.01);
  });
  it('pH under null i konsentrert syre, null når det ikke er vann', () => {
    expect(lag({ sub: 'HCl', M: 12, mL: 10 }).analyse().pH!).toBeLessThan(0);
    expect(lag({ sub: 'NaCl', g: 1 }).analyse().pH).toBeNull();
    expect(lag({ sub: 'heksan', mL: 5 }).analyse().pH).toBeNull();
  });
});

describe('lærebokmodus', () => {
  afterEach(() => { config.ideell = false; });
  it('uten aktiviteter gir 0,1 M HCl nøyaktig pH 1', () => {
    config.ideell = true; expect(lag({ sub: 'HCl', M: 0.1, mL: 100 }).pH!).toBeCloseTo(1, 2);
    config.ideell = false; expect(lag({ sub: 'HCl', M: 0.1, mL: 100 }).pH!).toBeCloseTo(1.1, 1);
  });
});
