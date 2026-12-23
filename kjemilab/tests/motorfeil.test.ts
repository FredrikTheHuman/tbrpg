/** Regresjonstester: feil forfatterne av håndboka har funnet i motoren og labverdenen, og som er rettet ved roten. */
import { describe, expect, it } from 'vitest';
import { Mixture } from '../src/chem/mixture.ts';
import { anker } from '../src/lab/catalog.ts';
import type { Reagens } from '../src/chem/types.ts';
import { fargeSett, oppfylt } from '../src/lab/conditions.ts';
import { lagLab, type Lab } from './lab-hjelp.ts';

const gram = (l: Lab, id: string, sub: string) => l.mix(id).analyse().solids.filter((s) => s.id === sub).reduce((a, s) => a + s.g, 0);
const klemme = (l: Lab, state?: Record<string, unknown>) => { l.ta('stativ', 'st', 0); l.ta('klemme', 'k', 0.3, 0, undefined, { state }); l.gjor({ a: 'plasser', id: 'k', i: 'st' }); };

describe('oppløsning og kinetikk', () => {
  it('jernvitriol og blåstein løser seg jevnt fra start', () => {
    const m = new Mixture(); m.add({ sub: 'H2O', mL: 50 }); m.add({ sub: 'FeSO4_7H2O', g: 2.5, form: 'krystaller' });
    for (let i = 0; i < 40; i++) m.step(0.5, { stir: 1 });
    expect(m.mol('s:FeSO4_7H2O') * 278.01).toBeLessThan(1.5);
    const l = lagLab(); l.ta('begerglass', 'b', 0, 0, [{ sub: 'H2O', mL: 50 }]);
    l.spill({ a: 'tilsett', til: 'b', hva: { sub: 'CuSO4_5H2O', g: 2.5, form: 'krystaller' } }); l.spill({ a: 'rør', id: 'b', s: 30 });
    expect(l.mix('b').mol('s:CuSO4_5H2O') * 249.7).toBeLessThan(1.5);
  });
  it('eddik har riktig konsentrasjon og tetthet', () => {
    const m = new Mixture(); m.add({ sub: 'eddik', mL: 100 }); expect((m.mol('aq:CH3COO-') / m.volume) * 1000).toBeCloseTo(1.174, 2);
    const e = new Mixture(); e.add({ sub: 'etansyre', M: 1, mL: 1000 }); expect(e.totalmasse() / e.volume).toBeCloseTo(1.007, 2);
  });
  it('natron i eddik bruser i mange sekunder', () => {
    const l = lagLab(); l.ta('erlenmeyerkolbe', 'k', 0, 0, [{ sub: 'eddik', mL: 50 }]); l.gjor({ a: 'tilsett', til: 'k', hva: { sub: 'NaHCO3', g: 2, form: 'pulver' } });
    l.w.step(5); expect(gram(l, 'k', 'NaHCO3')).toBeGreaterThan(0.1); l.w.step(55); expect(gram(l, 'k', 'NaHCO3')).toBeLessThan(0.02);
  });
  it('gjær spalter hydrogenperoksid omtrent like fort som brunstein', () => {
    const l = lagLab(); l.ta('erlenmeyerkolbe', 'k', 0, 0, [{ sub: 'H2O2', M: 0.15, mL: 50 }], { storrelse: '100' }); l.ta('gummipropp', 'p', 0.3); l.ta('gassproyte', 'sp', 0.5); l.ta('begerglass', 'gj', -0.4, 0, [{ sub: 'H2O', mL: 5 }, { sub: 'gjaer', g: 0.5 }], { storrelse: '50' });
    l.gjor({ a: 'koble', fra: 'p', til: 'sp', med: 'slange' }); l.spill({ a: 'rør', id: 'gj', s: 10 }); expect(oppfylt(l.w, { t: 'farge', obj: 'gj', lyshetMax: 0.9 })).toBe(true);
    l.spill({ a: 'hell', fra: 'gj', til: 'k' }); l.spill({ a: 'plasser', id: 'p', i: 'k' }); l.w.step(60); expect(l.w.reading('sp')!.verdi).toBeGreaterThan(30);
  });
  it('vannfritt kobbersulfat med noen dråper vann blir blåstein, og blir liggende', () => {
    const l = lagLab(); l.ta('urglass', 'u', 0, 0, [{ sub: 'CuSO4', g: 0.2, form: 'pulver' }]); l.gjor({ a: 'tilsett', til: 'u', hva: { sub: 'H2O', drops: 2 } }); l.w.step(30);
    expect(l.mix('u').mol('s:CuSO4_5H2O')).toBeGreaterThan(9e-4);
    const n = l.kjemi().length; l.w.step(200); expect(l.kjemi().length - n).toBeLessThan(2);
  });
});

describe('enzymer, kolloider og marmor', () => {
  it('kokt gjær er død, også når den kokes uten peroksid og helles over i et annet glass', () => {
    const l = lagLab(); l.ta('begerglass', 'gj', 0, 0, [{ sub: 'H2O', mL: 5 }, { sub: 'gjaer', g: 0.5 }], { storrelse: '50' }); l.ta('varmeplate', 'pl', 0.4); l.gjor({ a: 'plasser', id: 'gj', i: 'pl' }); l.gjor({ a: 'sett', id: 'pl', felt: 'varme', verdi: 200 });
    l.spill({ a: 'vent', til: { t: 'temp', obj: 'gj', op: '>', C: 98 }, maks: 600 }); l.w.step(30); l.gjor({ a: 'løsne', id: 'gj' }); l.mix('gj').state.T = 300;
    l.ta('erlenmeyerkolbe', 'k', -0.4, 0, [{ sub: 'H2O2', M: 0.15, mL: 50 }], { storrelse: '100' }); l.spill({ a: 'hell', fra: 'gj', til: 'k' }); l.w.step(60); expect(l.mix('k').mol('aq:H2O2')).toBeGreaterThan(7e-3);
  });
  it('fersk gjær blandet med kokt gir middelet av aktivitetene', () => {
    const f = new Mixture(), k = new Mixture(); for (const m of [f, k]) { m.add({ sub: 'H2O', mL: 5 }); m.add({ sub: 'gjaer', g: 0.5 }); } k.state.mem['enz:gjaer'] = 0; f.merge(k); expect(f.state.mem['enz:gjaer']).toBeCloseTo(0.5, 6);
  });
  it('svovel fra tiosulfat holder seg svevende og er melkehvitt', () => {
    const l = lagLab(); l.ta('erlenmeyerkolbe', 'k', 0, 0, [{ sub: 'Na2S2O3', M: 0.2, mL: 10 }, { sub: 'H2O', mL: 40 }], { storrelse: '100' }); l.spill({ a: 'tilsett', til: 'k', hva: { sub: 'HCl', M: 2, mL: 5 } });
    l.w.step(3); expect(l.w.visuell('k').lag[0].turbiditet).toBeLessThan(0.05); l.w.step(147); const t = l.w.visuell('k').lag[0].turbiditet; expect(t).toBeGreaterThan(1.3); l.w.step(300); expect(l.w.visuell('k').lag[0].turbiditet).toBeGreaterThan(t);
    expect(oppfylt(l.w, { t: 'farge', obj: 'k', metningMaks: 0.35 } as never)).toBe(true);
  });
  it('marmorbiter i 2 M saltsyre: halve syra er brukt etter 1–4 minutter', () => {
    const l = lagLab(); l.ta('vekt', 'v', 0); l.ta('erlenmeyerkolbe', 'k', 0.3, 0, [{ sub: 'HCl', M: 2, mL: 40 }], { storrelse: '250' }); l.gjor({ a: 'plasser', id: 'k', i: 'v' }); l.w.step(3);
    const m0 = l.w.reading('v')!.verdi!; l.gjor({ a: 'tilsett', til: 'k', hva: { sub: 'CaCO3', g: 10, form: 'biter' } }); l.w.step(60); const tap = m0 + 10 - l.w.reading('v')!.verdi!; expect(tap).toBeGreaterThan(0.34); expect(tap).toBeLessThan(0.88);
    let t = 60; while (l.mix('k').mol('aq:H+') > 0.04 && t < 400) { l.w.step(5); t += 5; } expect(t).toBeLessThan(240);
  });
});

describe('papir og filter', () => {
  it('kromatografi: grønn blanding blir to flekker, og fronten kan leses av', () => {
    const l = lagLab(); l.ta('begerglass', 'g', 0, 0, [{ sub: 'tartrazin', g: 0.05 }, { sub: 'briljantblatt', g: 0.02 }, { sub: 'H2O', mL: 5 }], { storrelse: '50' }); l.gjor({ a: 'rør', id: 'g', s: 20 }); l.w.step(20); l.ta('kromatografipapir', 'p', 0.3); l.ta('begerglass', 'v', -0.4, 0, [{ sub: 'H2O', mL: 20 }], { storrelse: '250' });
    l.gjor({ a: 'pipetter', fra: 'g', til: 'p', mL: 0.005 }); const F = () => l.w.krev('p').state.flekker as { Rf: number; y: number }[]; expect(F().length).toBe(2); l.gjor({ a: 'plasser', id: 'p', i: 'v' }); l.w.step(600);
    expect(l.w.reading('p')!.verdi).toBeGreaterThan(5); expect(Math.abs(F()[0].y - F()[1].y)).toBeGreaterThan(0.7);
    l.ta('kromatografipapir', 'q', 0.5); l.gjor({ a: 'pipetter', fra: 'g', til: 'q', mL: 0.005 }); l.ta('begerglass', 'd', 0.7, 0, [{ sub: 'H2O', mL: 200 }], { storrelse: '250' }); l.gjor({ a: 'plasser', id: 'q', i: 'd' }); l.w.step(5); expect(l.w.krev('q').state.flekker.length).toBe(0);
  });
  it('vått filterpapir tørker, og det faste stoffet kan skrapes over i et urglass', () => {
    const l = lagLab(); l.ta('erlenmeyerkolbe', 'f', 0, 0, undefined, { storrelse: '250' }); l.ta('trakt', 't', 0.3); l.gjor({ a: 'plasser', id: 't', i: 'f' }); l.gjor({ a: 'tilsett', til: 't', hva: { sub: 'MnO2', g: 0.1, form: 'pulver' } }); l.gjor({ a: 'tilsett', til: 't', hva: { sub: 'H2O', mL: 5 } }); l.w.step(60); const v0 = l.mix('t').volume;
    l.w.step(1800); expect(l.mix('t').volume).toBeLessThan(0.45 * v0); l.ta('urglass', 'u', -0.4); l.spill({ a: 'hell', fra: 't', til: 'u' }); expect(gram(l, 'u', 'MnO2')).toBeGreaterThan(0.09);
  });
  it('en nesten tom skål kjølner på et kvarter', () => {
    const l = lagLab(); l.ta('inndampingsskal', 's', 0, 0, [{ sub: 'NaCl', g: 0.6, T: 200 }]); l.mix('s').state.T = 473; l.w.step(900); expect(l.T('s')).toBeLessThan(50);
  });
  it('vekta tar kolbe og urglass sammen', () => {
    const l = lagLab(); l.ta('vekt', 'v', 0); l.ta('erlenmeyerkolbe', 'k', 0.3, 0, undefined, { storrelse: '100' }); l.ta('urglass', 'u', -0.3); l.gjor({ a: 'plasser', id: 'k', i: 'v' }); l.w.step(3); const m = l.w.reading('v')!.verdi!; l.gjor({ a: 'plasser', id: 'u', i: 'v' }); l.w.step(3); expect(l.w.reading('v')!.verdi).toBeGreaterThan(m + 5);
    expect(Math.hypot(...l.w.worldPose('k').pos.map((q, i) => q - l.w.worldPose('u').pos[i]))).toBeGreaterThan(0.05);
  });
});

describe('andre runde med meldinger', () => {
  const ror = (inn: Reagens[], type = 'reagensror', st?: string, s = 3) => { const l = lagLab(); l.ta(type, 'r', 0, 0, inn, st ? { storrelse: st } : undefined); l.w.step(s); return l; };
  const kulor = (l: ReturnType<typeof lagLab>, id = 'r') => fargeSett(l.w, id);
  it('appelsinjuice er gyllen, og blir gulere når den fortynnes', () => {
    const a = kulor(ror([{ sub: 'appelsinjuice', mL: 40 }], 'begerglass', '100')).hue!, b = kulor(ror([{ sub: 'appelsinjuice', mL: 20 }, { sub: 'H2O', mL: 30 }], 'begerglass', '100')).hue!; expect(a).toBeGreaterThan(32); expect(a).toBeLessThan(55); expect(b).toBeGreaterThan(a);
  });
  it('eriokromsvart T er vinrødt med magnesium og blått uten', () => {
    const buf: Reagens[] = [{ sub: 'NH4Cl', M: 2, mL: 2.5 }, { sub: 'NH3', M: 12, mL: 2.5 }, { sub: 'eriokromsvart', drops: 3 }];
    const m = kulor(ror([{ sub: 'MgSO4_7H2O', M: 0.001, mL: 50 }, ...buf], 'erlenmeyerkolbe', '250')).hue!, u = kulor(ror([{ sub: 'H2O', mL: 50 }, ...buf], 'erlenmeyerkolbe', '250')).hue!; expect(m).toBeGreaterThan(320); expect(m).toBeLessThan(348); expect(u).toBeGreaterThan(205); expect(u).toBeLessThan(240);
  });
  it('trijodid er gulbrunt i tynn løsning og rødbrunt i sterk', () => {
    expect(kulor(ror([{ sub: 'I2', M: 0.002, mL: 5 }, { sub: 'KI', M: 0.5, mL: 5 }])).hue).toBeLessThan(52);
    const l = ror([{ sub: 'I2', M: 0.0046, mL: 70 }, { sub: 'KI', mol: 0.006 }], 'erlenmeyerkolbe', '250'); l.gjor({ a: 'rør', id: 'r', s: 60 }); l.w.step(120); expect(l.mix('r').mol('aq:I2')).toBeGreaterThan(3e-4); const h = kulor(l).hue!; expect(h).toBeGreaterThan(4); expect(h).toBeLessThan(45);
  });
  it('jodid tar hypokloritten straks, så syra gir ikke klorgass', () => {
    const l = lagLab(); l.ta('erlenmeyerkolbe', 'k', 0, 0, [{ sub: 'H2O', mL: 50 }, { sub: 'KI', mol: 0.006, form: 'pulver' }], { storrelse: '250' }); l.spill({ a: 'rist', id: 'k', s: 10 }); l.spill({ a: 'tilsett', til: 'k', hva: { sub: 'klorin', mL: 0.5 } }); l.spill({ a: 'rist', id: 'k', s: 5 });
    expect(l.mix('k').mol('aq:ClO-')).toBeLessThan(1e-7); l.spill({ a: 'tilsett', til: 'k', hva: { sub: 'HCl', M: 1, mL: 10 } }); l.w.step(5); expect(l.w.hendelser.has('klorin-syre')).toBe(false);
    const f = lagLab(); f.ta('begerglass', 'k', 0, 0, [{ sub: 'klorin', mL: 20 }]); f.spill({ a: 'tilsett', til: 'k', hva: { sub: 'HCl', M: 2, mL: 20 } }); f.w.step(5); expect(f.w.hendelser.has('klorin-syre')).toBe(true);
  });
  it('bariumhydroksid og ammoniumklorid må røres før det blir kaldt', () => {
    const l = ror([{ sub: 'Ba(OH)2_8H2O', g: 16, form: 'pulver' }, { sub: 'NH4Cl', g: 5.4, form: 'pulver' }], 'begerglass', '100', 60); expect(l.T('r')).toBeGreaterThan(15); l.spill({ a: 'rør', id: 'r', s: 90 }); expect(l.T('r')).toBeLessThan(-8); expect(l.T('r')).toBeGreaterThan(-35);
  });
  it('vannfilmen under det iskalde glasset fryser', () => {
    const l = lagLab(); l.ta('glasskar', 'kar', 0, 0, [{ sub: 'H2O', mL: 5 }]); l.ta('begerglass', 'b', 0.3, 0, [{ sub: 'Ba(OH)2_8H2O', g: 16, form: 'pulver' }, { sub: 'NH4Cl', g: 5.4, form: 'pulver' }], { storrelse: '100' }); l.gjor({ a: 'plasser', id: 'b', i: 'kar' }); l.spill({ a: 'rør', id: 'b', s: 60 }); l.w.step(240); expect(l.mix('kar').mol('s:H2O') * 18).toBeGreaterThan(1);
  });
  it('kaliumnitrat krystalliserer et par grader under metning, mens natriumacetat blir overmettet til det får et krystall', () => {
    const l = ror([{ sub: 'KNO3', M: 7.3, mL: 27.1, T: 66 }], 'begerglass', '100', 1), m = l.mix('r'); m.state.T = 338; while (m.mol('s:KNO3') < 1e-5 && l.w.t < 1500) l.w.step(1); expect(l.T('r')).toBeGreaterThan(54.5);
    const n = ror([{ sub: 'CH3COONa_3H2O', g: 60 }, { sub: 'H2O', mL: 25, T: 80 }], 'erlenmeyerkolbe', '100', 1), a = n.mix('r'); a.state.T = 350; for (let i = 0; i < 60 && a.state.solids.length; i++) { a.state.T = 350; a.step(10, { stir: 1, Tamb: 350 }); } expect(a.state.solids.length).toBe(0); a.state.T = 293; n.w.step(60); expect(a.state.solids.length).toBe(0);
    n.gjor({ a: 'tilsett', til: 'r', hva: { sub: 'CH3COONa_3H2O', g: 0.05, form: 'krystaller' } }); n.w.step(60); expect(n.T('r')).toBeGreaterThan(30);
  });
  it('saltet blir helt tørt og hvitt når det dampes inn med indikator i', () => {
    const l = lagLab(); l.ta('trefot', 't', 0); l.ta('bunsenbrenner', 'br', 0.3, 0, undefined, { state: { luft: 0.7, gass: 0.5 } }); l.gjor({ a: 'plasser', id: 'br', i: 't', slot: 'under' }); l.ta('inndampingsskal', 's', -0.3, 0, [{ sub: 'NaCl', g: 0.584 }, { sub: 'H2O', mL: 8 }, { sub: 'bromtymolblatt', drops: 3 }, { sub: 'NaOH', M: 0.01, mL: 0.1 }]); l.gjor({ a: 'plasser', id: 's', i: 't', slot: 'topp' }); l.gjor({ a: 'tenn', id: 'br' });
    const na = l.mix('s').mol('aq:Na+') + l.mix('s').mol('s:NaCl'); l.w.step(200); expect(l.mix('s').volume).toBe(0); expect(l.mix('s').mol('s:NaCl') + 2 * l.mix('s').mol('s:Na2CO3') + l.mix('s').mol('s:NaOH')).toBeCloseTo(na, 7); expect(kulor(l, 's').lyshet).toBeGreaterThan(0.9);
  });
  it('kobber(II) og jodid gir en gulbrun grøt, og nikkel gir lysegrønt bunnfall med heksacyanoferrat(II)', () => {
    const c = ror([{ sub: 'CuSO4_5H2O', M: 0.1, mL: 1 }]); c.gjor({ a: 'tilsett', til: 'r', hva: { sub: 'KI', pst: 10, drops: 10 } }); c.w.step(3); expect(kulor(c).metning).toBeGreaterThan(0.4);
    const n = ror([{ sub: 'NiCl2_6H2O', M: 0.1, mL: 1 }]); n.gjor({ a: 'tilsett', til: 'r', hva: { sub: 'K4[Fe(CN)6]_3H2O', pst: 2, drops: 10 } }); n.w.step(3); expect(gram(n, 'r', 'Ni2[Fe(CN)6]')).toBeGreaterThan(0.005); const h = kulor(n).hue!; expect(h).toBeGreaterThan(90); expect(h).toBeLessThan(170);
  });
  it('karbondioksid helles ut når kolben svinges, men blir liggende når den står', () => {
    const l = lagLab(); l.ta('erlenmeyerkolbe', 'k', 0, 0, [{ sub: 'eddik', mL: 50 }], { storrelse: '250' }); l.gjor({ a: 'tilsett', til: 'k', hva: { sub: 'NaHCO3', g: 2, form: 'pulver' } }); l.w.step(90); expect(l.mix('k').conc('g:CO2')).toBeGreaterThan(0.7); l.spill({ a: 'rist', id: 'k', s: 20 }); expect(l.mix('k').conc('g:CO2')).toBeLessThan(0.15);
  });
  it('magneten løfter ikke en klump jernsulfid med litt jern inni', () => {
    const l = lagLab(); l.ta('urglass', 'u', 0); l.mix('u').leggFast({ sub: 'FeS', mol: 0.05, form: 'klump', area: 10, susp: 0 }); l.mix('u').leggFast({ sub: 'Fe', mol: 2.6e-4, form: 'pulver', area: 10, susp: 0 }); l.ta('magnet', 'm', 0.2); l.spill({ a: 'test', verktoy: 'm', i: 'u' }); expect(l.w.hendelser.has('u|test-umagnetisk')).toBe(true);
    const n = lagLab(); n.ta('urglass', 'u', 0, 0, [{ sub: 'Fe', g: 0.5, form: 'pulver' }, { sub: 'S', g: 2, form: 'pulver' }]); n.ta('magnet', 'm', 0.2); n.spill({ a: 'test', verktoy: 'm', i: 'u' }); expect(n.w.hendelser.has('u|test-magnetisk')).toBe(true);
  });
  it('magnesium i kald saltløsning melder ikke om kokende vann, og jern i sterk syre ruster ikke', () => {
    const l = ror([{ sub: 'ZnSO4_7H2O', M: 0.1, mL: 5 }]); l.gjor({ a: 'tilsett', til: 'r', hva: { sub: 'Mg', g: 0.05, form: 'band' } }); l.w.step(120); expect(l.w.hendelser.has('Mg-varmt-vann')).toBe(false);
    const j = ror([{ sub: 'H2SO4', M: 2, mL: 50 }, { sub: 'Fe', g: 0.3, form: 'fiber' }], 'erlenmeyerkolbe', '100', 240); expect(j.w.hendelser.has('rust')).toBe(false);
  });
  it('proppen skyver et par milliliter luft foran seg inn i gassprøyta', () => {
    const l = lagLab(); l.ta('erlenmeyerkolbe', 'k', 0, 0, [{ sub: 'H2O', mL: 20 }], { storrelse: '100' }); l.ta('gummipropp', 'p', 0.3); l.ta('gassproyte', 's', 0.5); l.gjor({ a: 'koble', fra: 'p', til: 's', med: 'slange' }); l.w.step(1); l.gjor({ a: 'plasser', id: 'p', i: 'k' }); l.w.step(3); const v = l.w.reading('s')!.verdi!; expect(v).toBeGreaterThan(1.5); expect(v).toBeLessThan(5);
  });
});

describe('tredje runde med meldinger', () => {
  const bland = (r: Reagens[]) => { const m = new Mixture(); for (const q of r) m.add(q); return m; };
  const hold = (m: Mixture, T: number, s: number, e = {}) => { for (let i = 0; i < s; i++) { m.state.T = T + 273.15; m.step(1, { stir: 0.5, Tamb: T + 273.15, capacity: 1, ...e }); } };
  it('blyjodid: løselighet som i tabellene, og gullregnet starter rundt 70 °C', () => {
    for (const [T, lav, hoy] of [[0, 0.035, 0.05], [25, 0.07, 0.085], [80, 0.27, 0.33], [100, 0.4, 0.48]]) { const m = bland([{ sub: 'H2O', mL: 100 }, { sub: 'PbI2', g: 1, form: 'bunnfall' }]); hold(m, T, 200); const g = 1 - m.mol('s:PbI2') * 461.0; expect(g).toBeGreaterThan(lav); expect(g).toBeLessThan(hoy); }
    const r = bland([{ sub: 'H2O', mL: 100, T: 90 }, { sub: 'Pb(NO3)2', g: 0.216 }, { sub: 'KI', g: 0.216 }]); hold(r, 90, 90); expect(r.mol('s:PbI2')).toBe(0); hold(r, 65, 60); expect(r.mol('s:PbI2') * 461).toBeGreaterThan(0.05);
  });
  it('en ukjent form ødelegger ikke blandingen, og handlingen sier fra', () => {
    const m = bland([{ sub: 'H2O', mL: 100 }, { sub: 'CaCl2', g: 3, form: 'korn' as never }]); m.step(1); expect(m.volume).toBeGreaterThan(98); expect(Number.isFinite(m.state.T)).toBe(true);
    const l = lagLab(); l.ta('begerglass', 'b', 0, 0, [{ sub: 'H2O', mL: 50 }]); expect(l.w.do({ a: 'tilsett', til: 'b', hva: { sub: 'CaCl2', g: 3, form: 'korn' as never } }).avbrutt).toMatch(/Ukjent form/);
  });
  it('fuktig pH-papir i munningen blir rødt av hydrogenbromid', () => {
    const l = lagLab(); l.ta('reagensror', 'r', 0, 0, [{ sub: 'H2O', mL: 1 }]); l.w.step(1); l.mix('r').addGas('HBr', 1e-4, 293); l.ta('phpapir', 'p', 0.2); l.spill({ a: 'test', verktoy: 'p', i: 'r', hvor: 'munning' }); expect(Number(l.w.krev('p').state.pH)).toBeLessThan(4);
  });
  it('umettet fett og sykloheksan i lys tar opp brom, men ikke sykloheksan i mørke', () => {
    const rest = (s: Reagens, lys: number) => { const m = bland([{ sub: 'Br2', M: 0.01, mL: 2 }, s]); hold(m, 20, 20, { opening: 0, capacity: 0.01, stir: 1, lys }); const a = m.mol('org:Br2') + m.mol('aq:Br2'); hold(m, 20, 300, { opening: 0, capacity: 0.01, lys }); return [a, m.mol('org:Br2') + m.mol('aq:Br2'), m.mol('g:HBr') + m.mol('aq:Br-')]; };
    expect(rest({ sub: 'solsikkeolje', g: 0.5 }, 0.1)[0]).toBeLessThan(1e-6);
    const lyst = rest({ sub: 'sykloheksan', mL: 1 }, 1), morkt = rest({ sub: 'sykloheksan', mL: 1 }, 0.1); expect(lyst[1]).toBeLessThan(0.7 * morkt[1]); expect(lyst[2]).toBeGreaterThan(1e-6); expect(morkt[1]).toBeGreaterThan(0.95 * morkt[0]);
  });
  it('oljesåpe felles i hardt vann, og forsåpingen er ferdig på en halvtime', () => {
    const m = bland([{ sub: 'natriumoleat', g: 0.3 }, { sub: 'H2O', mL: 5 }, { sub: 'CaCl2', M: 0.1, mL: 2 }]); hold(m, 20, 40, { stir: 1 }); expect(m.mol('s:kalsiumoleat')).toBeGreaterThan(1.6e-4);
    const f = bland([{ sub: 'triolein', g: 10 }, { sub: 'etanol', mL: 10 }, { sub: 'NaOH', M: 5, mL: 10 }]); hold(f, 75, 1800, { stir: 0.7, opening: 0.5 }); expect(f.mol('org:triolein') / 1.13e-2).toBeLessThan(0.02);
  });
  it('sink beskytter jernet i ferroksylløsning, og kobber gjør det verre', () => {
    const blaatt = (metall?: Reagens) => { const m = bland([{ sub: 'NaCl', M: 0.1, mL: 50 }, { sub: 'K3[Fe(CN)6]', g: 0.1 }, { sub: 'Fe', g: 2, form: 'spiker' }, ...(metall ? [metall] : [])]); hold(m, 20, 360, { stir: 0, opening: 50 }); return m.mol('s:Fe3[Fe(CN)6]2'); };
    const bar = blaatt(); expect(bar).toBeGreaterThan(5e-9); expect(blaatt({ sub: 'Zn', g: 1, form: 'band' })).toBeLessThan(bar / 10); expect(blaatt({ sub: 'Cu', g: 1, form: 'trad' })).toBeGreaterThan(1.3 * bar);
  });
  it('salisylsyre gir en flekk på TLC-plata som bare synes under UV-lampa', () => {
    const l = lagLab(); l.ta('tlcplate', 'p', 0); l.ta('uvlampe', 'uv', 0.1, 0, undefined, { state: { nm: '254' } }); l.ta('reagensror', 'r', 0.3, 0, [{ sub: 'salisylsyre', g: 0.1 }, { sub: 'etanol', pst: 96, mL: 2 }]); l.w.step(20); l.spill({ a: 'pipetter', fra: 'r', til: 'p', mL: 0.01, x: 0.5 }); l.w.step(1);
    const f = () => l.w.krev('p').state.flekker[0]; expect(l.w.krev('p').state.flekker.length).toBe(1); expect(f().mengde).toBe(0); l.gjor({ a: 'tenn', id: 'uv' }); l.w.step(1); expect(f().mengde).toBeGreaterThan(0.5); l.gjor({ a: 'slukk', id: 'uv' }); l.w.step(1); expect(f().mengde).toBe(0);
  });
  const ester: Reagens[] = [{ sub: 'etanol', mL: 25 }, { sub: 'etansyre', mL: 25 }, { sub: 'H2SO4', pst: 96, mL: 2 }];
  const kolbe = (l: Lab) => { l.ta('stativ', 's1', -0.2); l.ta('klemme', 'k1', 0.6); l.gjor({ a: 'plasser', id: 'k1', i: 's1' }); l.ta('rundkolbe', 'r', 0.7, 0, ester, { storrelse: '250' }); l.gjor({ a: 'plasser', id: 'r', i: 'k1' }); };
  const fyr = (l: Lab) => { l.ta('bunsenbrenner', 'br', -0.3, 0, undefined, { state: { luft: 0.6, gass: 0.2 } }); const p = l.w.worldPose('r').pos; l.w.krev('br').pos = [p[0], 0, p[2]]; l.gjor({ a: 'tenn', id: 'br' }); };
  it('koking med tilbakeløp: kolben koker ikke tørr når kjøleren står rett opp', () => {
    const l = lagLab(); kolbe(l); l.ta('liebigkjoler', 'kj', -0.6); l.gjor({ a: 'plasser', id: 'kj', i: 'r' }); expect(l.w.krev('kj').parent?.slot).toBe('munn'); fyr(l); const V = l.mix('r').volume; l.w.step(400);
    expect(l.mix('r').volume).toBeGreaterThan(0.95 * V); expect(l.mix('r').mol('aq:etyletanoat') + l.mix('r').mol('org:etyletanoat')).toBeGreaterThan(0.2);
    const u = lagLab(); kolbe(u); fyr(u); u.w.step(400); expect(u.mix('r').volume).toBeLessThan(0.4 * V);
  });
  it('når esteren destilleres av, viser termometeret i hodet 68–78 °C', () => {
    const l = lagLab(); kolbe(l); l.ta('destillasjonsbro', 'd', 0.8); l.gjor({ a: 'plasser', id: 'd', i: 'r' }); l.ta('liebigkjoler', 'lk', -0.7); l.gjor({ a: 'plasser', id: 'lk', i: 'd' }); l.ta('erlenmeyerkolbe', 'm', 0.5, 0.2); l.gjor({ a: 'plasser', id: 'm', i: 'lk' }); fyr(l); l.w.step(150);
    const T = l.w.rt('d').mem.T - 273.15; expect(T).toBeGreaterThan(68); expect(T).toBeLessThan(78); expect(l.mix('m').volume).toBeGreaterThan(10); expect(l.T('r') - T).toBeLessThan(15);
  });
});

describe('farger', () => {
  it('svevende brunstein gjør væska svart mens det bruser', () => {
    const l = lagLab(); l.ta('reagensrorstativ', 's', 0); l.ta('reagensror', 'r', 0.3, 0, [{ sub: 'H2O2', pst: 3, mL: 5 }]); l.gjor({ a: 'plasser', id: 'r', i: 's' });
    l.gjor({ a: 'tilsett', til: 'r', hva: { sub: 'MnO2', g: 0.1, form: 'pulver' } }); l.w.step(10); expect(l.w.visuell('r').lag[0].turbiditet).toBeGreaterThan(1); expect(oppfylt(l.w, { t: 'farge', obj: 'r', lyshetMax: 0.35 })).toBe(true);
  });
  it('en tynn løsning på et urglass har sin egen farge, ikke svart', () => {
    const l = lagLab(); l.ta('urglass', 'u', 0, 0, [{ sub: 'NaOH', M: 0.003, mL: 1 }]); l.gjor({ a: 'tilsett', til: 'u', hva: { sub: 'universalindikator', drops: 1 } }); l.w.step(10);
    expect(oppfylt(l.w, { t: 'farge', obj: 'u', hue: [170, 290], metningMin: 0.2, lyshetMin: 0.2 })).toBe(true);
  });
  it('Fehlings prøve ender mursteinsrødt', () => {
    const l = lagLab(); l.ta('reagensror', 'r', 0, 0, [{ sub: 'glukose', M: 0.28, mL: 2, T: 85 }, { sub: 'fehling-1', mL: 1, T: 85 }, { sub: 'fehling-2', mL: 1, T: 85 }]);
    for (let i = 0; i < 20; i++) { l.mix('r').state.T = 358; l.w.step(15); }
    expect(oppfylt(l.w, { t: 'farge', obj: 'r', hue: [5, 32], metningMin: 0.4 }), JSON.stringify(l.w.visuell('r').lag)).toBe(true);
  });
  it('stivelse–jod blekner i varme og kommer tilbake i kulde', () => {
    const l = lagLab(); l.ta('reagensror', 'r', 0, 0, [{ sub: 'stivelseslosning', mL: 5, T: 80 }, { sub: 'jodlosning', mL: 0.03, T: 80 }]); l.mix('r').state.T = 353; l.w.step(0.5);
    expect(oppfylt(l.w, { t: 'farge', obj: 'r', lyshetMin: 0.6 })).toBe(true);
    l.mix('r').state.T = 298; l.w.step(5); expect(oppfylt(l.w, { t: 'farge', obj: 'r', lyshetMax: 0.35 })).toBe(true);
  });
  it('biuret på melk blir lilla', () => {
    const l = lagLab(); l.ta('begerglass', 'm', 0, 0, [{ sub: 'melk', mL: 5 }, { sub: 'NaOH', M: 2.8, mL: 5 }, { sub: 'CuSO4_5H2O', M: 0.04, drops: 3 }], { storrelse: '50' }); l.gjor({ a: 'rør', id: 'm', s: 5 });
    expect(oppfylt(l.w, { t: 'farge', obj: 'm', hue: [250, 320], metningMin: 0.05 })).toBe(true);
  });
  it('fett i etanol gir melkehvit emulsjon i vann', () => {
    const l = lagLab(); l.ta('reagensror', 'r', 0, 0, [{ sub: 'solsikkeolje', drops: 3 }, { sub: 'etanol', mL: 3 }]); l.gjor({ a: 'rist', id: 'r', s: 8 }); l.ta('reagensror', 'v', 0.2, 0, [{ sub: 'H2O', mL: 3 }]);
    l.gjor({ a: 'hell', fra: 'r', til: 'v' }); l.w.step(2); expect(l.mix('v').mol('aq:emulgertfett')).toBeGreaterThan(3e-5); expect(l.w.visuell('v').lag[0].turbiditet).toBeGreaterThan(1);
  });
});

describe('varme', () => {
  it('hydrering av kobbersulfat i digel kommer over 70 °C', () => {
    const l = lagLab(); l.ta('digel', 'd', 0, 0, [{ sub: 'CuSO4', g: 1.6, form: 'pulver' }]); l.ta('temperatursensor', 's', 0.2); l.gjor({ a: 'plasser', id: 's', i: 'd' });
    l.gjor({ a: 'tilsett', til: 'd', hva: { sub: 'H2O', drops: 18 }, varighet: 5 }); let maks = 0; for (let i = 0; i < 100; i++) { l.w.step(0.1); maks = Math.max(maks, l.T('d')); }
    expect(maks).toBeGreaterThan(70); expect(maks).toBeLessThan(105);
  });
  it('et skrått reagensrør i klemma varmes av brenneren i sporet under', () => {
    const l = lagLab(); klemme(l, { vinkel: 30 }); l.ta('reagensror', 'r', 0.5, 0, [{ sub: 'H2O', mL: 4 }]); l.gjor({ a: 'plasser', id: 'r', i: 'k' }); l.ta('bunsenbrenner', 'b', -0.4); l.gjor({ a: 'plasser', id: 'b', i: 'k' }); l.gjor({ a: 'tenn', id: 'b' }); l.w.step(30); expect(l.T('r')).toBeGreaterThan(40);
  });
  it('en varmeplate under en kolbe i klemme varmer kolben', () => {
    const l = lagLab(); klemme(l); l.ta('rundkolbe', 'r', 0.5, 0, [{ sub: 'H2O', mL: 100 }], { storrelse: '250' }); l.gjor({ a: 'plasser', id: 'r', i: 'k' });
    l.ta('varmeplate', 'p', -0.4, 0, undefined, { state: { varme: 300 } }); l.gjor({ a: 'plasser', id: 'p', i: 'k', slot: 'under' }); l.w.step(900); expect(l.T('r')).toBeGreaterThan(50);
  });
  it('klemma stilles likt om brenneren kommer fra benken eller fra vekta', () => {
    const l = lagLab(); klemme(l); l.ta('begerglass', 'bg', 0.5, 0, undefined, { storrelse: '400' }); l.gjor({ a: 'plasser', id: 'bg', i: 'k' }); l.ta('vekt', 'v', 0.32); l.ta('alkoholbrenner', 'br', -0.3); l.gjor({ a: 'plasser', id: 'br', i: 'v' });
    l.spill({ a: 'plasser', id: 'br', i: 'k', slot: 'under' }); l.w.step(1);
    const gap = l.w.worldPose('bg').pos[1] - l.w.verdenspunkt('br', anker('alkoholbrenner', 'flamme'))[1]; expect(gap).toBeLessThan(0.05); expect(gap).toBeGreaterThan(0.01);
  });
});

describe('forbrenning og gass', () => {
  it('53 volumprosent sprit brenner i en skål, 25 prosent gjør det ikke', () => {
    for (const [e, v, ja] of [[1.06, 0.98, true], [0.5, 1.5, false]] as const) { const l = lagLab(); l.ta('inndampingsskal', 's', 0, 0, [{ sub: 'etanol', mL: e }, { sub: 'H2O', mL: v }]); l.gjor({ a: 'tenn', id: 's' }); l.w.step(2); expect(l.w.hendelser.has('s|brann:etanol')).toBe(ja); }
  });
  it('stålull brenner bare delvis: oksidlaget stenger', () => {
    const l = lagLab(); l.ta('inndampingsskal', 's', 0, 0, [{ sub: 'Fe', g: 2, form: 'fiber' }]); l.gjor({ a: 'tenn', id: 's' }); l.w.step(180); expect(gram(l, 's', 'Fe')).toBeGreaterThan(0.4); expect(gram(l, 's', 'Fe')).toBeLessThan(1.5);
  });
  it('jern og svovel i et reagensrør gir jernsulfid, ikke jernoksid', () => {
    const l = lagLab(); klemme(l); l.ta('reagensror', 'r', 0.5, 0, [{ sub: 'Fe', g: 2.8, form: 'pulver' }, { sub: 'S', g: 1.6, form: 'pulver' }]); l.gjor({ a: 'plasser', id: 'r', i: 'k' }); l.ta('bunsenbrenner', 'b', -0.4, 0, undefined, { state: { luft: 0.7 } }); l.gjor({ a: 'plasser', id: 'b', i: 'k' }); l.gjor({ a: 'tenn', id: 'b' });
    for (let i = 0; i < 300 && !oppfylt(l.w, { t: 'hendelse', id: 'Fe-S', obj: 'r' }); i++) l.w.step(1);
    l.gjor({ a: 'slukk', id: 'b' }); l.w.step(120); expect(l.mix('r').mol('s:Fe3O4')).toBeLessThan(5e-5); expect(l.mix('r').mol('s:FeS')).toBeGreaterThan(0.04);
  });
  it('oksygen blir liggende i et smalt rør, hydrogen stiger ut', () => {
    const l = lagLab(); l.ta('reagensrorstativ', 's', 0); l.ta('reagensror', 'r', 0.3, 0, [{ sub: 'H2O2', M: 0.89, mL: 5 }]); l.gjor({ a: 'plasser', id: 'r', i: 's' }); l.gjor({ a: 'tilsett', til: 'r', hva: { sub: 'MnO2', g: 0.1, form: 'pulver' }, metode: 'skje' }); l.w.step(60); expect(l.mix('r').conc('g:O2')).toBeGreaterThan(0.5);
    const h = lagLab(); h.ta('reagensror', 'r', 0); h.mix('r').state.gas = { H2: 8e-4 }; h.w.step(15); expect(h.mix('r').conc('g:H2')).toBeLessThan(0.3);
  });
  it('0,050 g kalium er ikke for mye, og natrium smelter til en kule og er borte på 5–18 s', () => {
    const l = lagLab(); l.ta('glasskar', 'k', 0, 0, [{ sub: 'H2O', mL: 1000 }]); l.gjor({ a: 'tilsett', til: 'k', hva: { sub: 'K', g: 0.05, form: 'biter' } }); l.w.step(1); expect(l.meldinger().some((m) => m.includes('for stor'))).toBe(false);
    const n = lagLab(); n.ta('glasskar', 'k', 0, 0, [{ sub: 'H2O', mL: 1000 }]); n.gjor({ a: 'tilsett', til: 'k', hva: { sub: 'Na', g: 0.05, form: 'biter' } }); n.w.step(2); expect(n.w.visuell('k').faste.find((f) => f.sub === 'Na')?.smeltet).toBeTruthy(); expect(gram(n, 'k', 'Na')).toBeGreaterThan(0.005);
    n.w.step(16); expect(n.mix('k').mol('s:Na')).toBeLessThan(5e-5);
  });
  it('et glass over et stearinlys får dugg og karbondioksid, og lyset slukner', () => {
    const l = lagLab(); l.ta('stearinlys', 'lys', 0); l.ta('begerglass', 'g', 0.2, 0, undefined, { storrelse: '250' }); l.ta('begerglass', 'G', 0.4, 0, undefined, { storrelse: '600' }); l.gjor({ a: 'tenn', id: 'lys' });
    l.spill({ a: 'test', verktoy: 'g', i: 'lys', s: 4 }); expect(l.mix('g').volume).toBeGreaterThan(0.001); expect(l.mix('g').volume).toBeLessThan(0.02);
    l.gjor({ a: 'tenn', id: 'lys' }); l.spill({ a: 'test', verktoy: 'G', i: 'lys', s: 25 }); expect(l.w.krev('lys').state.tent).toBe(false); expect(l.mix('G').conc('g:CO2')).toBeGreaterThan(0.01);
    l.gjor({ a: 'tilsett', til: 'G', hva: { sub: 'kalkvann', mL: 10 } }); l.spill({ a: 'rist', id: 'G', s: 10 }); expect(gram(l, 'G', 'CaCO3')).toBeGreaterThan(0.002);
  });
  it('lukket system: massen er bevart når proppen er på etter halvannet sekund', () => {
    const l = lagLab(); l.ta('vekt', 'v', 0); l.ta('erlenmeyerkolbe', 'k', 0.3, 0, [{ sub: 'eddik', mL: 25 }], { storrelse: '250' }); l.ta('gummipropp', 'p', 0.2, 0.2); l.ta('urglass', 'u', -0.3, 0, [{ sub: 'NaHCO3', g: 0.3, form: 'pulver' }]);
    l.gjor({ a: 'plasser', id: 'k', i: 'v' }); l.gjor({ a: 'plasser', id: 'p', i: 'k' }); l.w.step(4); l.gjor({ a: 'nullstill', id: 'v' }); l.gjor({ a: 'løsne', id: 'p', til: [0.2, 0.2] });
    l.spill({ a: 'hell', fra: 'u', til: 'k' }); l.spill({ a: 'plasser', id: 'p', i: 'k' }); l.w.step(20); expect(oppfylt(l.w, { t: 'maler', obj: 'v', min: 0.25, max: 0.32 }), String(l.w.reading('v')!.verdi)).toBe(true);
  });
});

describe('titrering', () => {
  it('bromtymolblått med sterk syre: treffer omslaget, eller stopper på første punkt etter', () => {
    for (const v of [19.985, 20, 20.006]) {
      const l = lagLab(); l.ta('stativ', 's', 0); l.ta('byretteklemme', 'k'); l.gjor({ a: 'plasser', id: 'k', i: 's' }); l.ta('byrette', 'by', 0.6, 0, [{ sub: 'NaOH', M: 0.1, mL: 50 }]); l.gjor({ a: 'plasser', id: 'by', i: 'k' });
      l.ta('erlenmeyerkolbe', 'e', -0.4, 0, [{ sub: 'HCl', M: 0.0985, mL: v }, { sub: 'H2O', mL: 30 }, { sub: 'bromtymolblatt', drops: 3 }]); l.gjor({ a: 'plasser', id: 'e', i: 'by' });
      l.spill({ a: 'titrer', byrette: 'by', til: { t: 'farge', obj: 'e', hue: [95, 170], metningMin: 0.08 } }); expect(l.mix('e').pH).toBeLessThan(9.9); expect(l.mix('e').pH).toBeGreaterThan(5.9);
    }
  }, 60000);
  it('begerglass på magnetrører under byretta', () => {
    const l = lagLab(); l.ta('stativ', 's', -0.062, 0.006); l.ta('byretteklemme', 'k'); l.gjor({ a: 'plasser', id: 'k', i: 's' }); l.ta('byrette', 'by', undefined, 0, [{ sub: 'NaOH', M: 0.1, mL: 50 }]); l.gjor({ a: 'plasser', id: 'by', i: 'k' });
    l.ta('varmeplate', 'r', 0.4); l.ta('begerglass', 'b', 0.6, 0, [{ sub: 'etansyre', M: 0.1, mL: 25 }], { storrelse: '100' }); l.gjor({ a: 'plasser', id: 'r', i: 'by' }); l.gjor({ a: 'plasser', id: 'b', i: 'r' });
    l.spill({ a: 'titrer', byrette: 'by', til: { t: 'volum', obj: 'b', op: '>', mL: 27.5 } });
  });
});

describe('fjerde runde med meldinger', () => {
  it('springvann har litt kalsium og leder svakt', () => {
    const m = new Mixture(); m.add({ sub: 'springvann', mL: 200 });
    expect(m.conc('aq:Ca+2')).toBeGreaterThan(3e-4); expect(m.pH).toBeGreaterThan(7.2); expect(m.pH).toBeLessThan(8); expect(m.state.solids).toHaveLength(0);
    const k = m.analyse().konduktivitet; const r = new Mixture(); r.add({ sub: 'H2O', mL: 200 }); expect(k).toBeGreaterThan(20 * r.analyse().konduktivitet);
  });
  it('dikloridet er brukt opp etter ti minutter med kraftig røring i lut, uten amin også', () => {
    const l = lagLab(); l.ta('begerglass', 'b', 0, 0, [{ sub: 'NaOH', M: 0.4, mL: 60 }, { sub: 'sykloheksan', mL: 50 }, { sub: 'dekandioyldiklorid', g: 1 }], { storrelse: '250' });
    l.spill({ a: 'rør', id: 'b', s: 600 }); expect(l.mix('b').mol('org:dekandioyldiklorid')).toBeLessThan(1e-3); expect(l.mix('b').mol('aq:sebasat-2')).toBeGreaterThan(1e-3);
  });
  it('spritbrenneren har et volum', () => {
    const l = lagLab(); l.ta('alkoholbrenner', 'a', 0); l.w.krev('a').state.brenselG = 0; l.gjor({ a: 'tilsett', til: 'a', hva: { sub: 'etanol', mL: 20 } });
    expect(oppfylt(l.w, { t: 'volum', obj: 'a', op: '>', mL: 19 })).toBe(true); expect(oppfylt(l.w, { t: 'volum', obj: 'a', op: '<', mL: 21 })).toBe(true);
  });
  it('tynn jodløsning på potetmel gir melding om stivelseskomplekset', () => {
    const l = lagLab(); l.ta('urglass', 'u', 0, 0, [{ sub: 'stivelse', g: 0.5, form: 'pulver' }]); l.ta('reagensflaske', 'j', 0.2, -0.1, [{ sub: 'jodlosning', mL: 10 }, { sub: 'H2O', mL: 40 }], { storrelse: '100' }); l.ta('drapeteller', 'd', 0.1, 0.1);
    l.spill({ a: 'pipetter', fra: 'j', til: 'u', mL: 0.15 }); l.w.step(6); expect(oppfylt(l.w, { t: 'hendelse', id: 'kompleks:stivelseI3-', obj: 'u' })).toBe(true);
  });
  it('kobberkloridelektrolyse: lakmuspapiret blekes etter tre minutter', () => {
    const l = lagLab(); l.ta('begerglass', 'b', 0, 0, [{ sub: 'CuCl2', M: 0.5, mL: 100 }], { storrelse: '250' });
    for (const id of ['pluss', 'minus']) { l.ta('elektrode', id, undefined, 0, undefined, { state: { sub: 'C' } }); l.gjor({ a: 'plasser', id, i: 'b' }); }
    l.ta('stromforsyning', 's', 0.3, -0.1, undefined, { state: { U: 5, Imaks: 0.25 } });
    l.gjor({ a: 'koble', fra: 's', til: 'pluss', med: 'ledning', polFra: '+' }); l.gjor({ a: 'koble', fra: 's', til: 'minus', med: 'ledning', polFra: '-' }); l.gjor({ a: 'sett', id: 's', felt: 'pa', verdi: true });
    for (let i = 0; i < 720; i++) l.w.step(0.25);
    l.ta('lakmuspapir', 'p', 0.2, 0.1, undefined, { storrelse: 'blått' }); l.spill({ a: 'test', verktoy: 'p', i: 'b', hvor: 'munning' }); expect(oppfylt(l.w, { t: 'hendelse', id: 'test-klor', obj: 'b' })).toBe(true);
  });
  it('U-rør: papiret viser pH i den armen det holdes i', () => {
    const l = lagLab(); l.ta('u-ror', 'u', 0, 0, [{ sub: 'Na2SO4', M: 0.5, mL: 40 }]); l.w.krev('u').state.armer = { 'H+': 1e-4 }; const pH: number[] = [];
    for (const arm of ['venstre', 'hoyre'] as const) { l.ta('phpapir', arm, arm === 'venstre' ? 0.3 : 0.5, 0.1); l.spill({ a: 'test', verktoy: arm, i: 'u', hvor: 'væske', arm }); pH.push(l.w.krev(arm).state.pH as number); }
    expect(pH[0]).toBeGreaterThan(9); expect(pH[1]).toBeLessThan(5);
  });
  it('Hofmann med byttede poler: flamma holdes til røret der hydrogenet er', () => {
    const X = [false, true].map((byttet) => {
      const l = lagLab(); l.ta('hoffmannapparat', 'h', 0, 0, [{ sub: 'Na2SO4', M: 0.5, mL: 80 }]); Object.assign(l.w.krev('h').state, { H2mL: 20, O2mL: 10, byttet, rorgass: byttet ? { pluss: { H2: 20 }, minus: { O2: 10 } } : { pluss: { O2: 10 }, minus: { H2: 20 } } });
      l.ta('treflis', 'f', 0.4, 0.1, undefined, { state: { tent: true } }); const a = l.w.do({ a: 'test', verktoy: 'f', i: 'h' }); for (let i = 0; i < 30; i++) l.w.step(0.1); const x = l.w.worldPose('f').pos[0]; if (!a.ferdig) l.w.kjor(a);
      expect(oppfylt(l.w, { t: 'hendelse', id: 'test-hydrogen', obj: 'h' })).toBe(true); return x;
    });
    expect(Math.abs(X[0] - X[1])).toBeGreaterThan(0.03);
  });
  it('en ledning kan kortslutte et batteri', () => {
    const l = lagLab(); l.ta('batteri', 'b', 0); l.gjor({ a: 'koble', fra: 'b', til: 'b', med: 'ledning' }); for (let i = 0; i < 20; i++) l.w.step(0.1);
    expect(l.w.tubes).toHaveLength(1); expect(Math.abs(l.w.tubes[0].A ?? 0)).toBeGreaterThan(0.5);
  });
});
