import { describe, expect, it } from 'vitest';
import { cellespenning, elektrolyse } from '../src/chem/electro.ts';
import { Mixture } from '../src/chem/mixture.ts';
import { celleinfo } from '../src/lab/circuits.ts';
import { lagLab, type Lab } from './lab-hjelp.ts';

const RESULTAT = /^(.*):(oks|red)$/;
function halvcelle(l: Lab, i: number, metall: string, salt: string, M = 1, x = i * 0.13 - 0.3) {
  l.ta('begerglass', `b${i}`, x, 0, [{ sub: salt, M, mL: 60 }], { storrelse: '100' }); l.ta('elektrode', `e${i}`, x, 0.25, undefined, { state: { sub: metall } }); l.gjor({ a: 'plasser', id: `e${i}`, i: `b${i}` });
}
function celle(m1: string, s1: string, m2: string, s2: string, M = 1) {
  const l = lagLab(); halvcelle(l, 1, m1, s1, M); halvcelle(l, 2, m2, s2, M); l.ta('multimeter', 'v', 0.4);
  l.gjor({ a: 'koble', fra: 'e2', til: 'v', med: 'ledning', polTil: '+' }); l.gjor({ a: 'koble', fra: 'e1', til: 'v', med: 'ledning', polTil: '-' }); l.gjor({ a: 'koble', fra: 'b1', til: 'b2', med: 'saltbro' }); l.w.step(3);
  return l;
}
function elektrolysekar(v: string, innhold: Parameters<Lab['ta']>[4], m1: string, m2: string, U: number) {
  const l = lagLab(); l.ta(v, 'k', 0, 0, innhold, v === 'begerglass' ? { storrelse: '100' } : {});
  l.ta('elektrode', 'a', -0.5, 0, undefined, { state: { sub: m1 } }); l.ta('elektrode', 'c', 0.5, 0, undefined, { state: { sub: m2 } }); l.gjor({ a: 'plasser', id: 'a', i: 'k' }); l.gjor({ a: 'plasser', id: 'c', i: 'k' });
  l.ta('stromforsyning', 's', 0.6, -0.2, undefined, { state: { U, pa: true } }); l.gjor({ a: 'koble', fra: 's', til: 'a', med: 'ledning', polFra: '+' }); l.gjor({ a: 'koble', fra: 's', til: 'c', med: 'ledning', polFra: '-' });
  return l;
}

describe('galvaniske celler i nettet', () => {
  // [metall, salt, E° i V]
  const M: [string, string, number][] = [['Zn', 'ZnSO4', -0.762], ['Fe', 'FeSO4', -0.447], ['Ni', 'NiSO4', -0.257], ['Pb', 'Pb(NO3)2', -0.126], ['Cu', 'CuSO4', 0.342], ['Ag', 'AgNO3', 0.8]];
  it('gir E° innen 40 mV for alle par i spenningsrekka, likt med chem/electro.ts', () => {
    for (let i = 0; i < M.length; i++) for (let j = i + 1; j < M.length; j++) {
      const l = celle(M[i][0], M[i][1], M[j][0], M[j][1]), V = l.w.reading('v')!.verdi!;
      expect(Math.abs(V - (M[j][2] - M[i][2])), `${M[i][0]}|${M[j][0]}: ${V}`).toBeLessThan(0.04);
      const c = cellespenning({ mixA: l.mix('b1'), elektrodeA: M[i][0], mixB: l.mix('b2'), elektrodeB: M[j][0], saltbro: true }); expect(Math.abs(V - c.E)).toBeLessThan(0.04);
    }
  });
  it('magnesium og aluminium ligger under tabellverdien på grunn av oksidlaget', () => {
    const mg = celle('Mg', 'MgSO4', 'Cu', 'CuSO4').w.reading('v')!.verdi!; expect(mg).toBeGreaterThan(1.5); expect(mg).toBeLessThan(2.1);
    const al = celle('Al', 'Al2(SO4)3_18H2O', 'Cu', 'CuSO4', 0.3).w.reading('v')!.verdi!; expect(al).toBeGreaterThan(0.5); expect(al).toBeLessThan(1.4);
  });
  it('konsentrasjonscelle følger Nernst: 59 mV per tierpotens', () => {
    const l = celle('Ag', 'AgNO3', 'Ag', 'AgNO3', 0.1); l.gjor({ a: 'tøm', id: 'b1' }); l.gjor({ a: 'tilsett', til: 'b1', hva: { sub: 'AgNO3', M: 0.001, mL: 60 } }); l.w.step(3);
    expect(l.w.reading('v')!.verdi).toBeCloseTo(0.116, 2);
  });
  it('byttes ledningene, bytter spenningen fortegn', () => {
    const l = celle('Zn', 'ZnSO4', 'Cu', 'CuSO4'); l.gjor({ a: 'koble-fra', fra: 'v' }); l.gjor({ a: 'koble', fra: 'e1', til: 'v', med: 'ledning', polTil: '+' }); l.gjor({ a: 'koble', fra: 'e2', til: 'v', med: 'ledning', polTil: '-' }); l.w.step(2);
    expect(l.w.reading('v')!.verdi).toBeCloseTo(-1.1, 1); expect(l.w.reading('v')!.tekst).toMatch(/^−1,\d{3}$/);
  });
  it('to Daniell-celler i serie gir dobbel spenning', () => {
    const l = lagLab(); halvcelle(l, 1, 'Zn', 'ZnSO4'); halvcelle(l, 2, 'Cu', 'CuSO4'); halvcelle(l, 3, 'Zn', 'ZnSO4', 1, 0.15); halvcelle(l, 4, 'Cu', 'CuSO4', 1, 0.28); l.ta('multimeter', 'v', 0.6);
    l.gjor({ a: 'koble', fra: 'b1', til: 'b2', med: 'saltbro' }); l.gjor({ a: 'koble', fra: 'b3', til: 'b4', med: 'saltbro' }); l.gjor({ a: 'koble', fra: 'e2', til: 'e3', med: 'ledning' });
    l.gjor({ a: 'koble', fra: 'e4', til: 'v', med: 'ledning', polTil: '+' }); l.gjor({ a: 'koble', fra: 'e1', til: 'v', med: 'ledning', polTil: '-' }); l.w.step(3); expect(l.w.reading('v')!.verdi).toBeCloseTo(2.2, 1);
  });
  it('forklarer cella med halvreaksjoner', () => {
    const c = celleinfo(celle('Zn', 'ZnSO4', 'Cu', 'CuSO4').w, 'v')!; expect(c.halvreaksjoner.anode[0].ligning).toContain('Zn(s)'); expect(c.E).toBeCloseTo(1.1, 1); expect(celleinfo(lagLab().w, 'v')).toBeNull();
  });
  it('sink i kobbersulfat blir dekket av kobber uten at noe er koblet til', () => {
    const l = lagLab(); halvcelle(l, 1, 'Zn', 'CuSO4', 0.5); const m0 = l.w.objects.get('e1')!.state.masse; l.w.step(120);
    const s = l.w.objects.get('e1')!.state; expect(s.belegg.Cu).toBeGreaterThan(5e-6); expect(s.masse).toBeLessThan(m0); const f = l.mix('b1').state.aq['Zn+2'] / s.belegg.Cu; expect(f, `Zn2+ løst per Cu avsatt: ${f}`).toBeGreaterThan(0.95); expect(f).toBeLessThan(1.1);
  });
});

describe('elektrolyse', () => {
  const T: [string, NonNullable<Parameters<Lab['ta']>[4]>, string, string, string, string][] = [
    ['fortynnet svovelsyre, Pt', [{ sub: 'H2SO4', M: 0.5, mL: 80 }], 'Pt', 'Pt', 'O2/H2O', 'H+/H2'],
    ['natriumsulfat, C', [{ sub: 'Na2SO4', M: 0.5, mL: 80 }], 'C', 'C', 'O2/H2O', 'H+/H2'],
    ['natriumklorid 5 M, C', [{ sub: 'NaCl', M: 5, mL: 80 }], 'C', 'C', 'Cl2/Cl-', 'H+/H2'],
    ['natriumklorid 0,01 M, C', [{ sub: 'NaCl', M: 0.01, mL: 80 }], 'C', 'C', 'O2/H2O', 'H+/H2'],
    ['kobbersulfat, C', [{ sub: 'CuSO4', M: 0.5, mL: 80 }], 'C', 'C', 'O2/H2O', 'Cu+2/Cu'],
    ['kobbersulfat, Cu', [{ sub: 'CuSO4', M: 0.5, mL: 80 }], 'Cu', 'Cu', 'Cu+2/Cu', 'Cu+2/Cu'],
    ['kobberklorid, C', [{ sub: 'CuCl2', M: 1, mL: 80 }], 'C', 'C', 'Cl2/Cl-', 'Cu+2/Cu'],
    ['kaliumjodid, C', [{ sub: 'KI', M: 0.5, mL: 80 }], 'C', 'C', 'I2/I-', 'H+/H2'],
    ['sinkjodid, C', [{ sub: 'ZnI2', M: 0.5, mL: 80 }], 'C', 'C', 'I2/I-', 'Zn+2/Zn'],
    ['forsølving', [{ sub: 'AgNO3', M: 0.1, mL: 80 }], 'Ag', 'Cu', 'Ag+/Ag', 'Ag+/Ag'],
    ['fornikling', [{ sub: 'NiSO4', M: 1, mL: 80 }], 'Ni', 'Cu', 'Ni+2/Ni', 'Ni+2/Ni'],
  ];
  for (const [navn, innh, a, k, pa, pk] of T) it(`${navn}: riktige produkter, og samme som chem/electro.ts`, () => {
    const l = elektrolysekar('begerglass', innh, a, k, 5); l.w.step(20);
    const id = l.kjemi().filter((x) => x.startsWith('elektrode:')).map((x) => x.slice(10).match(RESULTAT)!);
    expect(id.filter((x) => x[2] === 'oks').map((x) => x[1])).toContain(pa); expect(id.filter((x) => x[2] === 'red').map((x) => x[1])).toContain(pk);
    const m = Mixture.fraReagens(innh[0]); let r = elektrolyse({ mix: m, anode: a, katode: k, U: 5, dt: 1 }); for (let i = 0; i < 20; i++) r = elektrolyse({ mix: m, anode: a, katode: k, U: 5, dt: 1 }); expect(r.anode[0].id).toBe(pa); expect(r.katode[0].id).toBe(pk);
    expect(l.w.objects.get('a')!.state.I).toBeGreaterThan(0); expect(l.w.objects.get('c')!.state.I).toBeLessThan(0);
  });
  it('Hofmann-apparatet gir dobbelt så mye hydrogen som oksygen, etter Faradays lov', () => {
    const l = lagLab(); l.ta('hoffmannapparat', 'h', 0, 0, [{ sub: 'H2SO4', M: 0.5, mL: 140 }]); l.ta('stromforsyning', 's', 0.4, 0, undefined, { state: { U: 9, pa: true } });
    l.gjor({ a: 'koble', fra: 's', til: 'h', med: 'ledning', polFra: '+', polTil: '+' }); l.gjor({ a: 'koble', fra: 's', til: 'h', med: 'ledning', polFra: '-', polTil: '-' });
    let Q = 0; for (let i = 0; i < 600; i++) { l.w.step(0.5); Q += l.w.objects.get('s')!.state.I * 0.5; } const s = l.w.objects.get('h')!.state;
    expect(s.H2mL).toBeGreaterThan(3); expect(s.H2mL / s.O2mL).toBeGreaterThan(1.95); expect(s.H2mL / s.O2mL).toBeLessThan(2.25); const f = s.H2mL / ((Q / (2 * 96485)) * 24600); expect(f).toBeGreaterThan(0.93); expect(f).toBeLessThan(1.02); // litt sitter igjen på elektroden
  });
  it('gassene fra Hofmann-apparatet kan testes med flis, og slippes ut', () => {
    const l = lagLab(); l.ta('hoffmannapparat', 'h', 0, 0, [{ sub: 'H2SO4', M: 0.5, mL: 140 }]); l.ta('treflis', 'f', 0.4, 0, undefined, { state: { tent: true } }); expect(l.nekt({ a: 'test', verktoy: 'f', i: 'h' })).toContain('for lite gass'); expect(l.nekt({ a: 'nullstill', id: 'h' })).toContain('noen gass');
    const s = l.w.objects.get('h')!.state; s.H2mL = 10; s.O2mL = 5; l.gjor({ a: 'test', verktoy: 'f', i: 'h' }); expect(l.kjemi()).toContain('test-hydrogen'); expect(s.H2mL).toBe(0); expect(s.O2mL).toBe(5);
    const f = l.w.objects.get('f')!.state; f.tent = false; f.glor = true; l.gjor({ a: 'test', verktoy: 'f', i: 'h' }); expect(l.kjemi()).toContain('test-oksygen'); expect(f.tent).toBe(true); s.H2mL = 3; l.gjor({ a: 'nullstill', id: 'h' }); expect(s.H2mL + s.O2mL).toBe(0);
  });
  it('for lav spenning gir ingen elektrolyse av vann', () => {
    const l = elektrolysekar('begerglass', [{ sub: 'Na2SO4', M: 0.5, mL: 80 }], 'C', 'C', 1.2); l.w.step(20); expect(Math.abs(l.w.objects.get('s')!.state.I)).toBeLessThan(1e-3); l.gjor({ a: 'sett', id: 's', felt: 'U', verdi: 6 }); l.w.step(5); expect(l.w.objects.get('s')!.state.I).toBeGreaterThan(0.02);
  });
  it('i U-røret blir anodearmen sur og katodearmen basisk (BTB gul og blå)', () => {
    const l = lagLab(); l.ta('stativ', 'st', 0); l.ta('klemme', 'kl', 0.3); l.gjor({ a: 'plasser', id: 'kl', i: 'st' });
    l.ta('u-ror', 'u', -0.4, 0, [{ sub: 'Na2SO4', M: 0.5, mL: 70 }, { sub: 'bromtymolblatt', mL: 1 }]); l.gjor({ a: 'plasser', id: 'u', i: 'kl' });
    l.ta('elektrode', 'a', 0.5, 0, undefined, { state: { sub: 'C' } }); l.ta('elektrode', 'c', 0.6, 0, undefined, { state: { sub: 'C' } }); l.gjor({ a: 'plasser', id: 'a', i: 'u', slot: 'venstre' }); l.gjor({ a: 'plasser', id: 'c', i: 'u', slot: 'hoyre' });
    l.ta('stromforsyning', 's', 0.7, -0.2, undefined, { state: { U: 9, pa: true } }); l.gjor({ a: 'koble', fra: 's', til: 'a', med: 'ledning', polFra: '+' }); l.gjor({ a: 'koble', fra: 's', til: 'c', med: 'ledning', polFra: '-' }); l.w.step(240);
    const f = (arm: 'venstre' | 'hoyre') => l.w.visuellArm('u', arm).lag[0].sigma; const v = f('venstre'), h = f('hoyre');
    expect(v[2]).toBeGreaterThan(3 * v[0]); expect(h[0]).toBeGreaterThan(3 * h[2]); // gult absorberer blått, blått absorberer rødt
  });
  it('lyspæra lyser i en saltløsning, men ikke i sukkerløsning, og ryker av for høy spenning', () => {
    const lys = (innh: NonNullable<Parameters<Lab['ta']>[4]>, U: number) => { const l = elektrolysekar('begerglass', innh, 'C', 'C', U); l.gjor({ a: 'koble-fra', fra: 's', til: 'c' }); l.ta('lyspaere', 'p', 0.3, 0.2); l.gjor({ a: 'koble', fra: 'c', til: 'p', med: 'ledning', polTil: '+' }); l.gjor({ a: 'koble', fra: 'p', til: 's', med: 'ledning', polFra: '-', polTil: '-' }); l.w.step(8); return l.w.objects.get('p')!.state; };
    expect(lys([{ sub: 'NaCl', M: 2, mL: 80 }], 6).lyser).toBeGreaterThan(0.1); expect(lys([{ sub: 'sakkarose', M: 1, mL: 80 }], 6).lyser).toBe(0); expect(lys([{ sub: 'etansyre', M: 0.1, mL: 80 }], 6).lyser).toBeLessThan(0.05);
    const l = lagLab(); l.ta('lyspaere', 'p', 0); l.ta('stromforsyning', 's', 0.4, 0, undefined, { state: { U: 12, pa: true } }); l.gjor({ a: 'koble', fra: 's', til: 'p', med: 'ledning', polFra: '+', polTil: '+' }); l.gjor({ a: 'koble', fra: 's', til: 'p', med: 'ledning', polFra: '-', polTil: '-' }); l.w.step(3); expect(l.w.objects.get('p')!.state.rok).toBe(true); expect(l.meldinger().some((m) => m.includes('Pæra røk'))).toBe(true);
  });
});
