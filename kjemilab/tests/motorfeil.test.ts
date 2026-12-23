/** Regresjonstester: feil forfatterne av håndboka har funnet i motoren og labverdenen, og som er rettet ved roten. */
import { describe, expect, it } from 'vitest';
import { Mixture } from '../src/chem/mixture.ts';
import { anker } from '../src/lab/catalog.ts';
import { oppfylt } from '../src/lab/conditions.ts';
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
