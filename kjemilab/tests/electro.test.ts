/** Galvaniske celler, elektrolyseprodukter og Faradays lov, kjørt mot den ekte blandingen og stoffdatabasen. */
import { describe, expect, it } from 'vitest';
import { Mixture } from '../src/chem/mixture.ts';
import { cellespenning, elektrolyse, elektrodelag, FARADAY, galvanisk, type Elektrode } from '../src/chem/electro.ts';
import type { Reagens } from '../src/chem/types.ts';

const los = (sub: string, M: number, ...mer: Partial<Reagens>[]) => {
  const m = Mixture.fraReagens({ sub, M, mL: 100, T: 25 } as Reagens);
  for (const q of mer) m.add(q as Reagens);
  return m;
};
const E = (a: Mixture, ea: string | Elektrode, b: Mixture, eb: string | Elektrode, o = {}) => cellespenning({ mixA: a, elektrodeA: ea, mixB: b, elektrodeB: eb, saltbro: true, ...o });

describe('galvaniske celler', () => {
  it('Daniell-cella gir 1,10 V med sink som anode', () => {
    const c = E(los('ZnSO4', 1), 'Zn', los('CuSO4', 1), 'Cu');
    expect(c.E).toBeCloseTo(1.1, 2); expect(c.anode).toBe('A'); expect(c.total).toBe('Cu²⁺(aq) + Zn(s) → Cu(s) + Zn²⁺(aq)');
    expect(c.halvreaksjoner.anode[0].ligning).toBe('Zn(s) → Zn²⁺(aq) + 2e⁻');
  });
  it('gir samme svar når halvcellene bytter plass, bare med motsatt pol', () => {
    const c = E(los('CuSO4', 1), 'Cu', los('ZnSO4', 1), 'Zn');
    expect(c.E).toBeCloseTo(1.1, 2); expect(c.anode).toBe('B');
  });
  const metall: Record<string, [Mixture, number]> = {
    Zn: [los('ZnSO4', 1), -0.762], Fe: [los('FeSO4', 1), -0.447], Ni: [los('NiSO4', 1), -0.257], Pb: [los('Pb(NO3)2', 1), -0.126], Cu: [los('CuSO4', 1), 0.342], Ag: [los('AgNO3', 1), 0.8],
  };
  for (const a in metall) for (const b in metall) if (metall[a][1] < metall[b][1]) it(`${a} | ${b} ligger innenfor 40 mV av E°`, () => {
    const c = E(metall[a][0], a, metall[b][0], b);
    expect(c.anode).toBe('A'); expect(Math.abs(c.E - (metall[b][1] - metall[a][1]))).toBeLessThan(0.04);
  });
  it('magnesium og aluminium gir lavere spenning enn tabellen, og forklarer hvorfor', () => {
    const cu = los('CuSO4', 1), mg = E(los('MgSO4', 1), 'Mg', cu, 'Cu'), al = E(los('Al2(SO4)3_18H2O', 0.5), 'Al', cu, 'Cu');
    expect(mg.Eteori).toBeCloseTo(2.71, 1); expect(mg.E).toBeGreaterThan(1.5); expect(mg.E).toBeLessThan(2.1);
    expect(al.Eteori).toBeCloseTo(2.0, 1); expect(al.E).toBeGreaterThan(0.5); expect(al.E).toBeLessThan(1.4);
    expect(mg.merknad).toContain('Oksidsjiktet');
  });
  it('følger Nernst i en konsentrasjonscelle', () => {
    const c = E(los('AgNO3', 0.001), 'Ag', los('AgNO3', 0.1), 'Ag');
    expect(c.E).toBeCloseTo(0.118, 2); expect(c.anode).toBe('A');
  });
  it('gir 0 V uten saltbro, og strøm etter Ohms lov med last', () => {
    const zn = los('ZnSO4', 1), cu = los('CuSO4', 1);
    const u = E(zn, 'Zn', cu, 'Cu', { saltbro: false }); expect(u.E).toBe(0); expect(u.I).toBe(0); expect(u.merknad).toContain('saltbro');
    const l = E(zn, 'Zn', cu, 'Cu', { Ry: 100, Ri: 10 }); expect(l.I).toBeGreaterThan(0.0085); expect(l.I).toBeLessThan(1.1 / 110 + 1e-4); expect(l.U).toBeCloseTo(l.I * 100, 6);
  });
  it('sitronbatteriet gir omtrent 1 V, men under 10 mA i kortslutning', () => {
    const s = los('sitronsyre', 0.3), c = E(s, 'Zn', s, 'Cu', { saltbro: false, Ry: 1 });
    expect(c.E).toBeGreaterThan(0.85); expect(c.E).toBeLessThan(1.1); expect(c.I).toBeLessThan(0.01); expect(c.I).toBeGreaterThan(1e-4);
  });
  it('blyakkumulatoren kan lades opp og gir omtrent 2 V', () => {
    const m = los('H2SO4', 4), p: Elektrode = { sub: 'Pb' }, n: Elektrode = { sub: 'Pb' };
    for (let i = 0; i < 300; i++) elektrolyse({ mix: m, anode: p, katode: n, I: 0.5, U: 4, dt: 1 });
    expect(p.belegg!.PbO2).toBeGreaterThan(5e-5);
    const c = E(m, n, m, p); expect(c.E).toBeGreaterThan(1.9); expect(c.E).toBeLessThan(2.2); expect(c.anode).toBe('A');
  });
  it('løser anoden og feller ut kobber når cella leverer strøm', () => {
    const zn = los('ZnSO4', 1), cu = los('CuSO4', 1), eA: Elektrode = { sub: 'Zn', mol: 0.1 }, eB: Elektrode = { sub: 'Cu', mol: 0.1 }, zn0 = zn.mol('aq:Zn+2'), cu0 = cu.mol('aq:Cu+2');
    let Q = 0; for (let i = 0; i < 100; i++) { const r = galvanisk({ mixA: zn, elektrodeA: eA, mixB: cu, elektrodeB: eB, saltbro: true, Ry: 10 }, 10); Q += r.I * 10; }
    const n = Q / (2 * FARADAY); expect(n).toBeGreaterThan(1e-5);
    expect(0.1 - eA.mol!).toBeCloseTo(n, 8); expect(eB.mol! - 0.1).toBeCloseTo(n, 8); expect(zn.mol('aq:Zn+2') - zn0).toBeCloseTo(n, 8); expect(cu0 - cu.mol('aq:Cu+2')).toBeCloseTo(n, 8);
    // Elektronøytralt i begge halvceller takket være saltbroen
    for (const m of [zn, cu]) { let q = 0; for (const k in m.state.aq) q += m.state.aq[k] * m.db.spes.get(k)!.z; expect(Math.abs(q)).toBeLessThan(1e-6); }
  });
});

describe('elektrolyse: hovedprodukt ved hver elektrode', () => {
  // [navn, blanding, anode, katode, par ved anoden, par ved katoden]
  const T: [string, () => Mixture, string, string, string, string][] = [
    ['fortynnet svovelsyre, Pt', () => los('H2SO4', 0.5), 'Pt', 'Pt', 'O2/H2O', 'H+/H2'],
    ['natriumsulfat, C', () => los('Na2SO4', 0.5), 'C', 'C', 'O2/H2O', 'H+/H2'],
    ['natriumhydroksid, Pt', () => los('NaOH', 1), 'Pt', 'Pt', 'O2/H2O', 'H+/H2'],
    ['natriumklorid 0,01 M, C', () => los('NaCl', 0.01), 'C', 'C', 'O2/H2O', 'H+/H2'],
    ['natriumklorid mettet, C', () => los('NaCl', 5), 'C', 'C', 'Cl2/Cl-', 'H+/H2'],
    ['saltsyre 1 M, C', () => los('HCl', 1), 'C', 'C', 'Cl2/Cl-', 'H+/H2'],
    ['kobbersulfat, C', () => los('CuSO4', 0.5), 'C', 'C', 'O2/H2O', 'Cu+2/Cu'],
    ['kobbersulfat, Cu', () => los('CuSO4', 0.5), 'Cu', 'Cu', 'Cu+2/Cu', 'Cu+2/Cu'],
    ['kobberklorid, C', () => los('CuCl2', 1), 'C', 'C', 'Cl2/Cl-', 'Cu+2/Cu'],
    ['kaliumjodid, C', () => los('KI', 0.5), 'C', 'C', 'I2/I-', 'H+/H2'],
    ['kaliumbromid, C', () => los('KBr', 0.5), 'C', 'C', 'Br2/Br-', 'H+/H2'],
    ['sinkjodid, C', () => los('ZnI2', 0.5), 'C', 'C', 'I2/I-', 'Zn+2/Zn'],
    ['sølvnitrat, C', () => los('AgNO3', 0.1), 'C', 'C', 'O2/H2O', 'Ag+/Ag'],
    ['forsølving, Ag og Cu', () => los('AgNO3', 0.1), 'Ag', 'Cu', 'Ag+/Ag', 'Ag+/Ag'],
    ['fornikling, Ni og Cu', () => los('NiSO4', 1), 'Ni', 'Cu', 'Ni+2/Ni', 'Ni+2/Ni'],
    ['forsinking, Zn og Fe', () => los('ZnSO4', 1), 'Zn', 'Fe', 'Zn+2/Zn', 'Zn+2/Zn'],
    ['blynitrat, C', () => los('Pb(NO3)2', 0.5), 'C', 'C', 'PbO2/Pb+2', 'Pb+2/Pb'],
  ];
  for (const [navn, lag, a, k, pa, pk] of T) it(navn, () => {
    const m = lag(), an: Elektrode = { sub: a }, ka: Elektrode = { sub: k }; let r = elektrolyse({ mix: m, anode: an, katode: ka, U: 6, dt: 1 });
    for (let i = 0; i < 30; i++) r = elektrolyse({ mix: m, anode: an, katode: ka, U: 6, dt: 1 });
    expect(r.anode[0].id).toBe(pa); expect(r.anode[0].andel).toBeGreaterThan(0.8);
    expect(r.katode[0].id).toBe(pk); expect(r.katode[0].andel).toBeGreaterThan(0.8);
    expect(r.I).toBeGreaterThan(0.003); expect(r.beskrivelse.length).toBeGreaterThan(30);
  });
  it('rent vann og for lav spenning gir ingen strøm, med forklaring', () => {
    const v = elektrolyse({ mix: Mixture.fraReagens({ sub: 'H2O', mL: 100 } as Reagens), anode: 'C', katode: 'C', U: 6, dt: 1 });
    expect(v.I).toBeLessThan(1e-4); expect(v.hvorforIkke).toContain('elektrolytt');
    const s = elektrolyse({ mix: los('Na2SO4', 0.5), anode: 'Pt', katode: 'Pt', U: 1.2, dt: 1 });
    expect(s.I).toBeLessThan(1e-4); expect(s.hvorforIkke).toContain('Spenningen er for lav');
  });
  it('gir dobbelt så mye hydrogen som oksygen', () => {
    const m = los('Na2SO4', 0.5); let h = 0, o = 0;
    for (let i = 0; i < 600; i++) { const r = elektrolyse({ mix: m, anode: 'Pt', katode: 'Pt', I: 0.5, dt: 1 }); h += r.gass.katode.H2 ?? 0; o += r.gass.anode.O2 ?? 0; }
    expect(h).toBeCloseTo((0.5 * 600) / (2 * FARADAY), 4); expect(h / o).toBeGreaterThan(1.95); expect(h / o).toBeLessThan(2.15); // litt O₂ løses
  });
  it('følger Faradays lov: 0,30 A i 1000 s feller ut 0,099 g kobber, og anoden mister like mye', () => {
    const m = los('CuSO4', 1), a: Elektrode = { sub: 'Cu' }, k: Elektrode = { sub: 'Cu' }, cu0 = m.mol('aq:Cu+2'); let dk = 0, da = 0;
    for (let i = 0; i < 1000; i++) { const r = elektrolyse({ mix: m, anode: a, katode: k, I: 0.3, U: 30, dt: 1 }); dk += r.endring.katode.dm; da += r.endring.anode.dm; }
    expect(dk).toBeCloseTo(0.3 * 0.3293, 3); expect(da).toBeCloseTo(-0.3 * 0.3293, 3); expect(m.mol('aq:Cu+2')).toBeCloseTo(cu0, 6);
  });
  it('gjør løsningen sur ved anoden og basisk ved katoden, og holder ladningen balansert', () => {
    const m = los('Na2SO4', 0.5); let r = elektrolyse({ mix: m, anode: 'C', katode: 'C', U: 10, dt: 1 });
    for (let i = 0; i < 60; i++) r = elektrolyse({ mix: m, anode: 'C', katode: 'C', U: 10, dt: 1 });
    expect(r.pHAnode!).toBeLessThan(4); expect(r.pHKatode!).toBeGreaterThan(10); expect(m.pH!).toBeGreaterThan(6); expect(m.pH!).toBeLessThan(8.5);
    expect(elektrodelag(m, 'katode')!.pH!).toBeCloseTo(r.pHKatode!, 6);
    let q = 0; for (const k in m.state.aq) q += m.state.aq[k] * m.db.spes.get(k)!.z; expect(Math.abs(q)).toBeLessThan(1e-7);
  });
});
