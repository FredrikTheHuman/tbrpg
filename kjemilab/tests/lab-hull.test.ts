/** Ting eleven gjør som labverdenen manglet: lite rør i kolbe, rør over rør, nylontråd, dugg etter hydrogenprøven og bunnfall på filterpapir. */
import { describe, expect, it } from 'vitest';
import { hoydeAv, profilAv } from '../src/lab/catalog.ts';
import { World } from '../src/lab/world.ts';
import { lagLab, type Lab } from './lab-hjelp.ts';

const S = (l: Lab, id: string) => l.w.objects.get(id)!.state;
const andel = (l: Lab, id: string, g: string) => { const x = l.mix(id).state.gas; let n = 0; for (const k in x) n += x[k]; return (x[g] ?? 0) / n; };

describe('lite rør inne i en kolbe med propp', { timeout: 60000 }, () => {
  function kolbe(propp = true): Lab {
    const l = lagLab(); l.ta('erlenmeyerkolbe', 'k', 0, 0, [{ sub: 'NaHCO3', g: 0.3 }], { storrelse: '250' }); l.ta('reagensror', 'r', 0.3, 0.1, [{ sub: 'HCl', M: 2, mL: 2.5 }], { storrelse: '10x75' }); l.gjor({ a: 'plasser', id: 'r', i: 'k' });
    if (propp) { l.ta('gummipropp', 'p', 0.4); l.gjor({ a: 'plasser', id: 'p', i: 'k' }); l.ta('gassproyte', 'g', 0.6); l.gjor({ a: 'koble', fra: 'p', til: 'g', med: 'slange' }); } return l;
  }
  it('stoffene holdes fra hverandre til kolben tippes, og all gassen havner i sprøyta', () => {
    const l = kolbe(); l.w.step(60); expect(S(l, 'g').mL).toBeLessThan(0.5); expect(l.mix('k').volume).toBeLessThan(0.2);
    l.spill({ a: 'tipp', id: 'k' }); expect(S(l, 'r').veltet).toBe(true); expect(l.mix('r').volume).toBeLessThan(0.05); expect(l.w.worldPose('k').opp[1]).toBeCloseTo(1, 3); l.w.step(120);
    const teori = (0.3 / 84.007) * 24050; expect(S(l, 'g').mL).toBeGreaterThan(0.9 * teori); expect(S(l, 'g').mL).toBeLessThan(teori + 0.0231 * (300 + teori)); // litt CO₂ blir i løsningen, og lufta i den tørre kolben tar opp vanndamp (23 mbar ved 20 °C)
    const b = l.w.worldPose('r'); expect(b.pos[1]).toBeGreaterThan(0.001); expect(b.opp[1]).toBeLessThan(0.5); // røret ligger skrått over bunnen
  });
  it.each(['100', '250'])('det veltede røret ligger inni glasset i en kolbe på %s mL', (storrelse) => {
    const l = lagLab(); l.ta('erlenmeyerkolbe', 'k', 0, 0, [{ sub: 'H2O', mL: 20 }], { storrelse }); l.ta('reagensror', 'r', 0.3, 0.1, [{ sub: 'Mg', g: 0.05, form: 'band' }], { storrelse: '10x75' }); l.gjor({ a: 'plasser', id: 'r', i: 'k' }); l.spill({ a: 'tipp', id: 'k' });
    const k = l.w.worldPose('k'), r = l.w.worldPose('r'), P = profilAv(l.w.objekt('k')!)!, H = hoydeAv(l.w.objekt('r')!), side = Math.sign(r.opp[0] || 1), R = 0.0058, n = [side * r.opp[1], -side * r.opp[0]];
    const inni = (y: number) => { const j = P.inner.findIndex((q) => q[1] >= y * 100), [a, b] = [P.inner[j - 1], P.inner[j]]; return (a[0] + ((b[0] - a[0]) * (y * 100 - a[1])) / (b[1] - a[1])) / 100; };
    for (const t of [-R, R]) { const x = r.pos[0] - k.pos[0] + r.opp[0] * H + n[0] * t, y = r.pos[1] - k.pos[1] + r.opp[1] * H + n[1] * t; expect(Math.abs(x), `${storrelse} mL, ${(y * 1000).toFixed(0)} mm over bunnen`).toBeLessThan(inni(y)); }
    expect(r.opp[1]).toBeLessThan(0.93); // tydelig på skrå, ikke som før det ble tippet
  });
  it('å svinge kolben velter også røret', () => { const l = kolbe(); l.spill({ a: 'rist', id: 'k' }); l.w.step(60); expect(S(l, 'r').veltet).toBe(true); expect(S(l, 'g').mL).toBeGreaterThan(50); });
  it('røret er utilgjengelig bak proppen, og feil blir forklart', () => {
    const l = kolbe(); expect(l.nekt({ a: 'løsne', id: 'r' })).toContain('Ta av gummiproppen først'); expect(l.nekt({ a: 'tilsett', til: 'r', hva: { sub: 'H2O', mL: 1 } })).toContain('Ta av gummiproppen først');
    l.gjor({ a: 'tipp', id: 'k' }); expect(l.nekt({ a: 'tipp', id: 'k' })).toContain('ligger allerede');
    const m = lagLab(); m.ta('erlenmeyerkolbe', 'k', 0); m.ta('reagensror', 'stor', 0.4); expect(m.nekt({ a: 'plasser', id: 'stor', i: 'k', slot: 'ror' })).toContain('10 × 75 mm'); expect(m.nekt({ a: 'tipp', id: 'k' })).toContain('Det står ikke noe lite reagensrør');
  });
  it('uten propp går gassen ut i rommet, og eleven får vite det', () => { const l = kolbe(false); l.spill({ a: 'tipp', id: 'k' }); expect(l.meldinger().join()).toContain('Det er ikke propp'); l.w.step(30); expect(l.kjemi()).toContain('gass:CO2'); });
  it('gassen i det lille røret blandes med gassen i kolben uten at noe blir borte', () => {
    const l = lagLab(); l.ta('erlenmeyerkolbe', 'k', 0); l.ta('reagensror', 'r', 0.3, 0.1, [{ sub: 'NH3', M: 5, mL: 2 }], { storrelse: '10x75' }); l.gjor({ a: 'plasser', id: 'r', i: 'k' }); l.ta('gummipropp', 'p', 0.4); l.gjor({ a: 'plasser', id: 'p', i: 'k' });
    const N = () => ['k', 'r'].reduce((s, id) => s + (l.mix(id).state.gas.NH3 ?? 0) + (l.mix(id).state.aq.NH3 ?? 0) + (l.mix(id).state.aq['NH4+'] ?? 0), 0), n0 = N(); l.w.step(120); expect(andel(l, 'k', 'NH3')).toBeGreaterThan(0.001); expect(N() / n0).toBeCloseTo(1, 3);
  });
});

describe('rør opp ned over et annet rør', { timeout: 60000 }, () => {
  function overRor(innhold: Parameters<Lab['ta']>[4]): Lab { const l = lagLab(); l.ta('reagensrorstativ', 'st', 0); l.ta('reagensror', 'r1'); l.ta('reagensror', 'r2'); for (const x of innhold!) l.gjor({ a: 'tilsett', til: 'r1', hva: x }); l.gjor({ a: 'plasser', id: 'r2', i: 'r1', slot: 'munn' }); return l; }
  it('hydrogen stiger opp og kan påvises med et pop, og det tørre røret dugger', () => {
    const l = overRor([{ sub: 'HCl', M: 2, mL: 5 }, { sub: 'Mg', g: 0.04, form: 'band' }]); expect(l.w.worldPose('r2').opp[1]).toBeCloseTo(-1, 5); expect(l.w.worldPose('r2').pos[1]).toBeGreaterThan(l.w.worldPose('r1').pos[1] + 0.3); expect(andel(l, 'r2', 'H2')).toBe(0);
    l.w.step(60); expect(andel(l, 'r2', 'H2')).toBeGreaterThan(0.35); l.gjor({ a: 'løsne', id: 'r2' }); l.w.step(20); expect(andel(l, 'r2', 'H2')).toBeGreaterThan(0.35);
    l.ta('treflis', 'f', 0.5, 0.2, undefined, { state: { tent: true } }); const x = l.spill({ a: 'test', verktoy: 'f', i: 'r2' }); expect(x.resultat).toContain('pop'); expect(x.resultat).toContain('dugger'); expect(l.kjemi()).toEqual(expect.arrayContaining(['test-hydrogen', 'test-dugg'])); expect(S(l, 'r2').dugg).toBeGreaterThan(0.1);
  });
  it('karbondioksid er tyngre enn luft og stiger ikke opp', () => { const l = overRor([{ sub: 'HCl', M: 2, mL: 5 }, { sub: 'CaCO3', g: 0.5 }]); l.w.step(60); expect(andel(l, 'r2', 'CO2')).toBeLessThan(0.02); expect(l.meldinger().join()).toContain('tyngre enn luft'); });
  it('røret som holdes over, må være tomt', () => { const l = lagLab(); l.ta('reagensrorstativ', 'st', 0); l.ta('reagensror', 'r1'); l.ta('reagensror', 'r2', undefined, undefined, [{ sub: 'H2O', mL: 3 }]); expect(l.nekt({ a: 'plasser', id: 'r2', i: 'r1', slot: 'munn' })).toContain('tomt'); });
});

describe('dugg etter hydrogenprøven', () => {
  it('et vått rør får ingen melding om dugg', () => {
    const l = lagLab(); l.ta('reagensrorstativ', 'st', 0); l.ta('reagensror', 'r', undefined, undefined, [{ sub: 'H2O', mL: 2 }]); l.mix('r').state.mem._luft = 1; Object.assign(l.mix('r').state.gas, { H2: 0.0006, N2: 0.0002, O2: 0.00005 }); S(l, 'r').tett = true;
    l.ta('treflis', 'f', 0.5, 0.2, undefined, { state: { tent: true } }); l.spill({ a: 'test', verktoy: 'f', i: 'r' }); expect(l.kjemi()).toContain('test-hydrogen'); expect(l.kjemi()).not.toContain('test-dugg');
  });
});

describe('nylontråden trekkes opp med pinsett', { timeout: 60000 }, () => {
  function toLag(syreklorid = 1): Lab {
    const l = lagLab(); l.ta('begerglass', 'b', 0, 0, [{ sub: 'heksan-1,6-diamin', g: 1.1 }, { sub: 'Na2CO3', g: 0.8 }, { sub: 'H2O', mL: 25 }], { storrelse: '100' }); l.ta('pinsett', 'p', 0.4, 0.2); l.w.step(60);
    l.ta('begerglass', 'h', 0.2, 0, [{ sub: 'heksan', mL: 25 }, { sub: 'dekandioyldiklorid', g: syreklorid }], { storrelse: '100' }); l.gjor({ a: 'hell', fra: 'h', til: 'b' }); l.w.step(20); return l;
  }
  it('tråden vokser så lenge den trekkes, og massen kommer fra reaktantene', () => {
    const l = toLag(), M = 282.4; l.spill({ a: 'test', verktoy: 'p', i: 'b', s: 30 }); const c1 = S(l, 'p').trad.cm; expect(c1).toBeGreaterThan(50); expect(l.kjemi()).toContain('nylon-trad');
    const x = l.spill({ a: 'test', verktoy: 'p', i: 'b', s: 30 }), c2 = S(l, 'p').trad.cm; expect(c2).toBeGreaterThan(1.5 * c1); expect(x.resultat).toMatch(/m lang/);
    const n = l.mix('p').state.solids[0].mol; expect(l.mix('p').state.solids[0].sub).toBe('nylon-6.10'); expect(n * M).toBeGreaterThan(0.05); // g
    expect(n + l.mix('b').state.solids.reduce((s, q) => s + (q.sub === 'nylon-6.10' ? q.mol : 0), 0)).toBeLessThan(1 / 239.14); // høyst like mye som syrekloridet det kom fra
    expect(l.w.visuell('b').omroring).toBeLessThan(0.05); // væskene står i ro
    l.ta('urglass', 'u', -0.4); l.gjor({ a: 'hell', fra: 'p', til: 'u' }); l.w.step(0.5); expect(S(l, 'p').trad).toBeUndefined(); expect(l.w.analyse('u').solids[0]).toMatchObject({ id: 'nylon-6.10', form: 'trad' });
  });
  it('tråden slipper når syrekloridet er brukt opp', () => { const l = toLag(0.03); const x = l.spill({ a: 'test', verktoy: 'p', i: 'b', s: 600 }); expect(x.resultat).toContain('Tråden slapp'); });
  it('uten hinne får eleven vite hva som mangler', () => { const l = lagLab(); l.ta('begerglass', 'b', 0, 0, [{ sub: 'H2O', mL: 50 }]); l.ta('pinsett', 'p', 0.4); expect(l.nekt({ a: 'test', verktoy: 'p', i: 'b' })).toContain('ingen hinne'); });
});

describe('bunnfall på filterpapiret', { timeout: 60000 }, () => {
  it('litt brunstein farger hele papiret brunsvart', () => {
    const l = lagLab(); l.ta('begerglass', 'b', 0, 0, [{ sub: 'KMnO4', M: 0.02, mL: 50 }, { sub: 'Na2SO3', g: 0.4 }]); l.w.step(60); l.ta('stativ', 'st', 0.4); l.ta('stativring', 'ri'); l.gjor({ a: 'plasser', id: 'ri', i: 'st' }); l.ta('trakt', 't'); l.gjor({ a: 'plasser', id: 't', i: 'ri' }); l.ta('begerglass', 'u', 0.6); l.gjor({ a: 'plasser', id: 'u', i: 't' });
    expect(S(l, 't').filterrest).toBeUndefined(); l.gjor({ a: 'filtrer', fra: 'b', trakt: 't' }); l.w.step(1); const f = S(l, 't').filterrest; expect(l.w.analyse('t').solids[0].g).toBeLessThan(0.1); expect(f.dekning).toBeGreaterThan(0.9); expect(Math.max(...f.farge)).toBeLessThan(0.05);
  });
});

it('de nye tilstandene overlever lagring', () => {
  const l = lagLab(); l.ta('reagensrorstativ', 'st', 0); l.ta('reagensror', 'r1', undefined, undefined, [{ sub: 'HCl', M: 2, mL: 5 }, { sub: 'Mg', g: 0.04, form: 'band' }]); l.ta('reagensror', 'r2'); l.gjor({ a: 'plasser', id: 'r2', i: 'r1', slot: 'munn' }); l.w.step(20);
  const w = new World(); w.restore(l.w.serialize()); l.w.step(20); w.step(20); expect(w.objects.get('r2')!.mix!.state.gas.H2).toBeCloseTo(l.mix('r2').state.gas.H2, 5);
});
