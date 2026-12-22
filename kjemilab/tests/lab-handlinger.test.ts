import { describe, expect, it } from 'vitest';
import { CATALOG } from '../src/lab/catalog.ts';
import type { Action } from '../src/lab/types.ts';
import { World } from '../src/lab/world.ts';
import { lagLab } from './lab-hjelp.ts';

describe('ta fram, flytte og sette sammen', () => {
  it('ta-fram: størrelse på alle skrivemåter, og klar beskjed når noe er feil', () => {
    const l = lagLab();
    for (const [i, s] of ['250', '250 mL', '250ml'].entries()) { l.ta('begerglass', `b${i}`, undefined, undefined, undefined, { storrelse: s }); expect(l.w.objects.get(`b${i}`)!.storrelse).toBe('250'); }
    expect(l.nekt({ a: 'ta-fram', type: 'begerglass', id: 'x', storrelse: '333' })).toContain('250 mL');
    expect(l.nekt({ a: 'ta-fram', type: 'begerglass', id: 'b0' })).toContain('b0');
    expect(l.nekt({ a: 'ta-fram', type: 'romskip', id: 'r' })).toContain('romskip');
    expect(l.nekt({ a: 'ta-fram', type: 'begerglass', id: 'y', innhold: [{ sub: 'tull', g: 1 }] })).toMatch(/tull/i); expect(l.w.objects.has('y')).toBe(false);
    l.ta('begerkolbe' in l ? 'x' : 'Erlenmeyerkolbe', 'e'); expect(l.w.objects.get('e')!.type).toBe('erlenmeyerkolbe');
  });
  it('alt i katalogen kan tas fram, stå, flyttes og fjernes', () => {
    for (const d of CATALOG) {
      const l = lagLab(); l.ta(d.id, 'x', 0.1, 0.05);
      const p = l.w.worldPose('x'); expect(p.pos.every(Number.isFinite), d.id).toBe(true); expect(Math.abs(p.pos[0] - 0.1), d.id).toBeLessThan(0.4); // lange ting ligger med midten her
      l.w.step(1); l.w.reading('x');
      l.spill({ a: 'flytt', id: 'x', til: [-0.3, 0] }); expect(l.w.objects.get('x')!.pos[0], d.id).toBeCloseTo(-0.3, 1);
      l.gjor({ a: 'fjern', id: 'x' }); expect(l.w.objects.size).toBe(0);
    }
  });
  it('ting uten plass får en ledig plass uten å kollidere', () => {
    const l = lagLab(); for (let i = 0; i < 12; i++) l.ta('begerglass', `b${i}`, undefined, undefined, undefined, { storrelse: '100' });
    const p = [...l.w.objects.values()].map((o) => o.pos);
    for (let i = 0; i < p.length; i++) for (let j = 0; j < i; j++) expect(Math.hypot(p[i][0] - p[j][0], p[i][2] - p[j][2])).toBeGreaterThan(0.05);
  });
  it('plasser og løsne, med begrunnet avslag', () => {
    const l = lagLab(); l.ta('reagensrorstativ', 'st', 0); l.ta('reagensror', 'r1'); l.ta('reagensror', 'r2', 0.4);
    expect(l.w.objects.get('r1')!.parent?.id).toBe('st'); // havner i stativet av seg selv
    l.spill({ a: 'plasser', id: 'r2', i: 'st' }); expect(l.w.test({ t: 'plassert', obj: 'r2', i: 'st' })).toBe(true);
    const y = l.w.worldPose('r2').pos; expect(y[1]).toBeGreaterThan(0); expect(l.w.objects.get('r1')!.parent!.slot).not.toBe(l.w.objects.get('r2')!.parent!.slot);
    l.spill({ a: 'løsne', id: 'r2', til: [0.5, 0] }); expect(l.w.objects.get('r2')!.parent).toBeUndefined();
    l.ta('begerglass', 'b', -0.5); expect(l.nekt({ a: 'plasser', id: 'b', i: 'st' })).toMatch(/passer|plass/i);
    expect(l.nekt({ a: 'plasser', id: 'st', i: 'st' })).toBeTruthy(); expect(l.nekt({ a: 'plasser', id: 'nei', i: 'st' })).toContain('nei');
    expect(l.nekt({ a: 'løsne', id: 'b' })).toContain('fritt');
  });
  it('tøm og fjern', () => {
    const l = lagLab(); l.ta('begerglass', 'b', 0, 0, [{ sub: 'CuSO4', M: 1, mL: 50 }]); l.gjor({ a: 'tøm', id: 'b' });
    expect(l.mix('b').isEmpty).toBe(true); l.gjor({ a: 'fjern', id: 'b' }); expect(l.nekt({ a: 'fjern', id: 'b' })).toContain('b');
  });
});

describe('tilsette, helle og måle', () => {
  it('tilsett: løsning helles jevnt, pulver med skje, dråper telles, og mengden er nøyaktig', () => {
    const l = lagLab(); l.ta('begerglass', 'b', 0, 0, undefined, { storrelse: '250' });
    const x = l.w.do({ a: 'tilsett', til: 'b', hva: { sub: 'HCl', M: 1, mL: 100 } });
    l.w.step(1.5); const midt = l.mix('b').volume; expect(midt).toBeGreaterThan(5); expect(midt).toBeLessThan(80); expect(x.data.fase).toBe('hell'); expect(x.data.mLs).toBeGreaterThan(5);
    l.w.kjor(x); expect(l.mix('b').volume).toBeCloseTo(100, 0); expect(l.mix('b').state.aq['Cl-']).toBeCloseTo(0.1, 4); expect(l.w.t).toBeLessThan(12);
    l.spill({ a: 'tilsett', til: 'b', hva: { sub: 'NaCl', g: 5 } }); expect(l.mix('b').state.aq['Na+'] + l.mix('b').state.solids.reduce((a, s) => a + s.mol, 0)).toBeCloseTo(5 / 58.44, 4);
    l.ta('begerglass', 'd', 0.3, 0, [{ sub: 'H2O', mL: 100 }], { storrelse: '250' }); // eget glass: saltet som løser seg i b øker også volumet
    const v = l.mix('d').volume; const d = l.spill({ a: 'tilsett', til: 'd', hva: { sub: 'bromtymolblatt', drops: 5 } }); expect(d.data.metode).toBe('dråpeteller'); expect(d.data.drypp).toBe(5); expect(l.mix('d').volume - v).toBeCloseTo(0.25, 2);
    expect(l.w.journal.linjer.some((j) => j.tekst.startsWith('Tilsatte 5 g natriumklorid'))).toBe(true);
  });
  it('tilsett: avvises med forklaring når glasset har propp, og når stoffet ikke finnes som løsning', () => {
    const l = lagLab(); l.ta('erlenmeyerkolbe', 'e', 0); l.ta('gummipropp', 'p', 0.3); l.gjor({ a: 'plasser', id: 'p', i: 'e' });
    expect(l.nekt({ a: 'tilsett', til: 'e', hva: { sub: 'H2O', mL: 10 } })).toContain('proppen');
    l.ta('begerglass', 'b', -0.3); expect(l.nekt({ a: 'tilsett', til: 'b', hva: { sub: 'S', M: 1, mL: 10 } })).toMatch(/løs/);
    expect(l.nekt({ a: 'tilsett', til: 'b', hva: { sub: 'NaCl' } })).toMatch(/mengde|mye/);
  });
  it('hell: rett mengde, realistisk fart, og stoffmengden er bevart', () => {
    const l = lagLab(); l.ta('begerglass', 'a', -0.2, 0, [{ sub: 'CuSO4', M: 0.5, mL: 150 }], { storrelse: '250' }); l.ta('begerglass', 'b', 0.2, 0, undefined, { storrelse: '250' });
    const x = l.w.do({ a: 'hell', fra: 'a', til: 'b', mL: 60 }); l.w.step(2); const p = l.w.worldPose('a'); expect(p.pos[1]).toBeGreaterThan(0.05); expect(p.opp[1]).toBeLessThan(0.7); // løftet og vippet
    expect(l.w.erOpptatt('a')).toBe(true); expect(l.nekt({ a: 'flytt', id: 'a', til: [0, 0.2] })).toContain('Vent');
    l.w.kjor(x); expect(x.avbrutt).toBeUndefined(); expect(l.mix('b').volume).toBeCloseTo(60, 1); expect(l.mix('a').volume).toBeCloseTo(90, 1);
    expect(l.mix('a').state.aq['Cu+2'] + l.mix('b').state.aq['Cu+2']).toBeCloseTo(0.075, 6);
    l.w.step(1); expect(l.w.worldPose('a').pos[1]).toBeCloseTo(0, 3);
    l.spill({ a: 'hell', fra: 'a', til: 'b' }); expect(l.mix('a').volume).toBeLessThan(0.01); expect(l.nekt({ a: 'hell', fra: 'a', til: 'b' })).toContain('ingenting');
  });
  it('hell: renner over kanten når det er for lite plass', () => {
    const l = lagLab(); l.ta('begerglass', 'a', -0.2, 0, [{ sub: 'H2O', mL: 200 }], { storrelse: '250' }); l.ta('begerglass', 'b', 0.2, 0, undefined, { storrelse: '50' });
    expect(l.nekt({ a: 'hell', fra: 'a', til: 'b' })).toContain('fullt'); expect(l.w.sol.length).toBeGreaterThan(0); expect(l.mix('a').volume + l.mix('b').volume).toBeGreaterThan(195);
  });
  it('dekanter: væsken går over, bunnfallet blir igjen', () => {
    const l = lagLab(); l.ta('begerglass', 'a', -0.2, 0, [{ sub: 'AgNO3', M: 0.1, mL: 40 }, { sub: 'NaCl', M: 0.1, mL: 40 }], { storrelse: '100' }); l.ta('begerglass', 'b', 0.2, 0, undefined, { storrelse: '100' });
    l.w.step(900); const g = (id: string) => l.mix(id).analyse().solids.find((s) => s.id === 'AgCl')?.g ?? 0; const g0 = g('a'); expect(g0).toBeCloseTo(0.573, 1);
    l.spill({ a: 'hell', fra: 'a', til: 'b', dekanter: true }); expect(g('a')).toBeGreaterThan(0.95 * g0); expect(l.mix('b').volume).toBeGreaterThan(68);
  });
  it('pipetter: nøyaktig volum, og avslag ved for lite', () => {
    const l = lagLab(); l.ta('begerglass', 'a', -0.2, 0, [{ sub: 'NaOH', M: 0.1, mL: 50 }]); l.ta('erlenmeyerkolbe', 'e', 0.2); l.ta('pipette', 'p', 0.4);
    const x = l.spill({ a: 'pipetter', fra: 'a', til: 'e', mL: 10 }); expect(x.data.verktoy).toBe('p'); expect(l.mix('e').volume).toBeCloseTo(10, 2); expect(l.mix('e').state.aq['Na+']).toBeCloseTo(1e-3, 6);
    expect(l.nekt({ a: 'pipetter', fra: 'e', til: 'a', mL: 25 })).toContain('bare');
  });
  it('rør løser saltet raskere enn å la det stå', () => {
    const tid = (ror: boolean) => { const l = lagLab(); l.ta('begerglass', 'b', 0, 0, [{ sub: 'H2O', mL: 100 }, { sub: 'NaCl', g: 15 }]); if (ror) { l.ta('glasstav', 's', 0.3); l.w.do({ a: 'rør', id: 'b', s: 60 }); } l.w.step(20); return l.mix('b').analyse().solids[0]?.g ?? 0; };
    expect(tid(true)).toBeLessThan(0.7 * tid(false));
    const l = lagLab(); l.ta('begerglass', 'b', 0); expect(l.nekt({ a: 'rør', id: 'b' })).toContain('ingenting');
  });
  it('rist: røret løftes og innholdet blandes', () => {
    const l = lagLab(); l.ta('reagensror', 'r', 0, 0, [{ sub: 'H2O', mL: 5 }]); const x = l.w.do({ a: 'rist', id: 'r', s: 3 }); l.w.step(1.5); expect(l.w.rt('r').stir).toBeGreaterThan(0.4); l.w.kjor(x); expect(x.avbrutt).toBeUndefined();
  });
  it('sett: grenser, valg og materialbytte på elektroder', () => {
    const l = lagLab(); l.ta('varmeplate', 'v', 0); l.gjor({ a: 'sett', id: 'v', felt: 'varme', verdi: 9999 }); expect(l.w.objects.get('v')!.state.varme).toBeLessThan(600);
    l.ta('multimeter', 'm', 0.4); expect(l.nekt({ a: 'sett', id: 'm', felt: 'modus', verdi: 'kg' })).toContain('kg');
    l.ta('elektrode', 'e', 0.6); l.gjor({ a: 'sett', id: 'e', felt: 'sub', verdi: 'Zn' }); expect(l.w.objects.get('e')!.state.masse).toBeCloseTo(10.7, 1);
  });
  it('kran: krever glass under og drypper eller renner etter åpningen', () => {
    const l = lagLab(); l.ta('stativ', 's', 0); l.ta('byretteklemme', 'k', 0.3); l.gjor({ a: 'plasser', id: 'k', i: 's' }); l.ta('byrette', 'by', 0.4, 0, [{ sub: 'H2O', mL: 50 }]); l.gjor({ a: 'plasser', id: 'by', i: 'k' });
    expect(l.nekt({ a: 'kran', id: 'by', apning: 0.5 })).toContain('under'); l.ta('begerglass', 'b', -0.4); l.gjor({ a: 'plasser', id: 'b', i: 'by' });
    l.gjor({ a: 'kran', id: 'by', apning: 0.1 }); l.w.step(10); const sakte = l.mix('b').volume; expect(sakte).toBeGreaterThan(0.2); expect(sakte).toBeLessThan(2.5); expect(Math.abs(sakte / 0.05 - Math.round(sakte / 0.05))).toBeLessThan(0.05); // hele dråper
    l.gjor({ a: 'kran', id: 'by', apning: 1 }); l.w.step(10); const fort = l.mix('b').volume - sakte; expect(fort).toBeGreaterThan(12); expect(fort).toBeLessThan(28);
    l.gjor({ a: 'kran', id: 'by', apning: 0 }); const v = l.mix('b').volume; l.w.step(5); expect(l.mix('b').volume).toBeCloseTo(v, 2); expect(l.w.reading('by')!.verdi).toBeCloseTo(v, 1);
  });
});

describe('prøver', () => {
  const gass = (sub: string, mol: number) => { const l = lagLab(); l.ta('reagensror', 'r', 0); l.mix('r').addGas(sub, mol); l.mix('r').state.gas = { [sub]: mol }; l.mix('r').state.mem._luft = 1; l.w.objects.get('r')!.state.tett = true; return l; };
  it('glødende flis flammer opp i oksygen', () => {
    const l = gass('O2', 1.0e-3); l.ta('treflis', 'f', 0.2, 0, undefined, { state: { glor: true } });
    const x = l.spill({ a: 'test', verktoy: 'f', i: 'r' }); expect(x.resultat).toContain('oksygen'); expect(l.w.objects.get('f')!.state.tent).toBe(true); expect(l.w.test({ t: 'hendelse', id: 'test-oksygen', obj: 'r' })).toBe(true);
  });
  it('brennende flis: pop i hydrogen, og slukner i karbondioksid', () => {
    const h = gass('H2', 1.0e-3); h.ta('treflis', 'f', 0.2, 0, undefined, { state: { tent: true } }); expect(h.spill({ a: 'test', verktoy: 'f', i: 'r' }).resultat).toContain('hydrogen'); expect(h.hendt.some((e) => e.type === 'lyd' && e.lyd === 'pop')).toBe(true);
    const c = gass('CO2', 1.0e-3); c.ta('treflis', 'f', 0.2, 0, undefined, { state: { tent: true } }); expect(c.spill({ a: 'test', verktoy: 'f', i: 'r' }).resultat).toContain('slukner'); expect(c.w.objects.get('f')!.state.tent).toBe(false);
    const n = lagLab(); n.ta('reagensror', 'r', 0); n.w.step(1); n.ta('treflis', 'f', 0.2, 0, undefined, { state: { glor: true } }); expect(n.spill({ a: 'test', verktoy: 'f', i: 'r' }).resultat).toContain('vanlig luft');
    const u = lagLab(); u.ta('reagensror', 'r', 0); u.ta('treflis', 'f', 0.2); expect(u.nekt({ a: 'test', verktoy: 'f', i: 'r' })).toContain('Tenn');
  });
  it('lakmus og pH-papir tar farge av pH og beholder den', () => {
    const l = lagLab(); l.ta('begerglass', 's', -0.2, 0, [{ sub: 'HCl', M: 0.1, mL: 30 }]); l.ta('begerglass', 'b', 0.2, 0, [{ sub: 'NaOH', M: 0.1, mL: 30 }]); l.ta('lakmuspapir', 'bl', 0.4, 0, undefined, { storrelse: 'blått' }); l.ta('lakmuspapir', 'ro', 0.5, 0, undefined, { storrelse: 'rødt' }); l.ta('phpapir', 'p', 0.6);
    expect(l.gjor({ a: 'test', verktoy: 'bl', i: 's' }).resultat).toContain('rødt'); expect(l.gjor({ a: 'test', verktoy: 'ro', i: 'b' }).resultat).toContain('blått');
    expect(l.gjor({ a: 'test', verktoy: 'p', i: 's' }).resultat).toContain('pH ca. 1'); const f = l.w.objects.get('p')!.state.farge; l.w.step(20); expect(l.w.objects.get('p')!.state.farge).toBe(f);
    l.ta('begerglass', 'n', 0, 0.2, [{ sub: 'NH3', M: 6, mL: 30 }]); l.w.step(20); l.ta('lakmuspapir', 'r2', 0.7, 0, undefined, { storrelse: 'rødt' }); expect(l.gjor({ a: 'test', verktoy: 'r2', i: 'n', hvor: 'munning' }).resultat).toContain('blått');
  });
  it('flammetest: litium gir rød flamme, og gul brennerflamme gir beskjed om luftringen', () => {
    const l = lagLab(); l.ta('bunsenbrenner', 'b', 0); l.ta('flammetrad', 't', 0.3); l.ta('begerglass', 'li', -0.3, 0, [{ sub: 'LiCl', M: 1, mL: 20 }]);
    expect(l.nekt({ a: 'test', verktoy: 't', i: 'b' })).toContain('Tenn'); l.gjor({ a: 'tenn', id: 'b' }); l.gjor({ a: 'test', verktoy: 't', i: 'li' }); expect(l.spill({ a: 'test', verktoy: 't', i: 'b' }).resultat).toContain('karminrød'); expect(l.w.test({ t: 'hendelse', id: 'test-flammefarge-Li+' })).toBe(true);
    l.gjor({ a: 'sett', id: 'b', felt: 'luft', verdi: 0 }); l.gjor({ a: 'test', verktoy: 't', i: 'li' }); expect(l.spill({ a: 'test', verktoy: 't', i: 'b' }).resultat).toContain('luftringen');
  });
  it('magnesiumbånd i flammen brenner med hvitt lys', () => {
    const l = lagLab(); l.ta('bunsenbrenner', 'b', 0); l.gjor({ a: 'tenn', id: 'b' }); l.ta('tang', 't', 0.3); l.gjor({ a: 'tilsett', til: 't', hva: { sub: 'Mg', g: 0.05, form: 'band' } });
    const x = l.w.do({ a: 'test', verktoy: 't', i: 'b', s: 15 }); l.w.kjor(x); expect(x.avbrutt).toBeUndefined(); expect(l.mix('t').analyse().solids.some((s) => s.id === 'MgO')).toBe(true);
  });
  it('magnet skiller jern fra svovel, men ikke jernsulfid', () => {
    const l = lagLab(); l.ta('urglass', 'u', 0, 0, [{ sub: 'Fe', g: 3 }, { sub: 'S', g: 2 }]); l.ta('magnet', 'm', 0.3); expect(l.gjor({ a: 'test', verktoy: 'm', i: 'u' }).resultat).toContain('jern'); expect(l.mix('u').analyse().solids.map((s) => s.id)).toEqual(['S']);
  });
  it('tenn og slukk', () => {
    const l = lagLab(); l.ta('alkoholbrenner', 'a', 0); l.gjor({ a: 'tenn', id: 'a' }); const m = l.w.objects.get('a')!.state.brenselG; l.w.step(60); expect(m - l.w.objects.get('a')!.state.brenselG).toBeGreaterThan(0.1); l.gjor({ a: 'slukk', id: 'a' }); expect(l.w.objects.get('a')!.state.tent).toBe(false);
    l.ta('begerglass', 'b', 0.3); expect(l.nekt({ a: 'tenn', id: 'ukjent' })).toContain('ukjent'); l.ta('stativ', 's', -0.4); expect(l.nekt({ a: 'tenn', id: 's' })).toContain('kan ikke');
    l.ta('inndampingsskal', 'd', 0, 0.2, [{ sub: 'etanol', mL: 5 }]); l.w.step(5); l.spill({ a: 'tenn', id: 'd' }); l.w.step(1); expect(l.w.visuell('d').flamme).not.toBeNull(); l.spill({ a: 'slukk', id: 'd' }); l.w.step(1); expect(l.w.visuell('d').flamme).toBeNull();
  });
});

describe('koble, nullstille, lese av og vente', () => {
  it('koble: slange krever propp, ledning krever noe som leder', () => {
    const l = lagLab(); l.ta('erlenmeyerkolbe', 'e', 0); l.ta('begerglass', 'b', 0.3, 0, [{ sub: 'H2O', mL: 100 }]); expect(l.nekt({ a: 'koble', fra: 'e', til: 'b', med: 'slange' })).toContain('propp'); expect(l.nekt({ a: 'koble', fra: 'e', til: 'b', med: 'ledning' })).toContain('leder ikke');
    l.ta('gummipropp', 'p', -0.2); l.gjor({ a: 'plasser', id: 'p', i: 'e' }); l.gjor({ a: 'koble', fra: 'e', til: 'b', med: 'slange' }); expect(l.w.tubes).toHaveLength(1); l.gjor({ a: 'koble-fra', fra: 'e' }); expect(l.w.tubes).toHaveLength(0); expect(l.nekt({ a: 'koble-fra', fra: 'e' })).toContain('ingenting');
    expect(l.nekt({ a: 'koble', fra: 'e', til: 'b', med: 'saltbro' })).toBeTruthy();
  });
  it('vekt: tarering og avlesning til journalen', () => {
    const l = lagLab(); l.ta('vekt', 'v', 0); l.ta('veieskip', 's', 0.3); l.gjor({ a: 'plasser', id: 's', i: 'v' }); l.w.step(4); expect(l.w.reading('v')!.verdi).toBeGreaterThan(0.5); l.gjor({ a: 'nullstill', id: 'v' }); l.w.step(1); expect(l.w.reading('v')!.verdi).toBeCloseTo(0, 1);
    l.gjor({ a: 'tilsett', til: 's', hva: { sub: 'NaHCO3', g: 2.5 } }); l.w.step(4); l.gjor({ a: 'les-av', id: 'v', navn: 'Masse natron' }); const m = l.w.journal.malinger.at(-1)!; expect(m.verdi).toBeCloseTo(2.5, 1); expect(m.enhet).toBe('g'); expect(m.navn).toBe('Masse natron');
  });
  it('pH-meter: tregt, viser 4,00 i buffer og må kalibreres i buffer', () => {
    const l = lagLab(); l.ta('phmeter', 'm', 0.3); l.ta('phelektrode', 'e', 0.5); l.gjor({ a: 'koble', fra: 'e', til: 'm', med: 'ledning' }); l.ta('begerglass', 'b', 0, 0, [{ sub: 'HCl', M: 0.01, mL: 80 }]); l.gjor({ a: 'plasser', id: 'e', i: 'b' });
    l.w.step(1); const tidlig = l.w.reading('m')!.verdi!; l.w.step(40); expect(l.w.reading('m')!.verdi).toBeCloseTo(2.04, 1); expect(Math.abs(tidlig - 2.04)).toBeGreaterThan(0.3); expect(l.nekt({ a: 'nullstill', id: 'm' })).toContain('buffer');
  });
  it('vent: på tid og på betingelse, med tidsfrist', () => {
    const l = lagLab(); l.spill({ a: 'vent', s: 30 }); expect(l.w.t).toBeCloseTo(30, 0); l.ta('begerglass', 'b', 0, 0, [{ sub: 'H2O', mL: 50, T: 80 }]); l.spill({ a: 'vent', til: { t: 'temp', obj: 'b', op: '<', C: 60 }, maks: 3000 }); expect(l.T('b')).toBeLessThan(60); expect(l.w.t).toBeGreaterThan(200);
    expect(l.nekt({ a: 'vent', til: { t: 'temp', obj: 'b', op: '>', C: 90 }, maks: 20 })).toContain('uten at'); expect(l.nekt({ a: 'vent', til: { t: 'temp', obj: 'borte', op: '>', C: 90 } })).toContain('borte');
    const s = l.w.do({ a: 'vent', til: { t: 'temp', obj: 'b', op: '<', C: 55 } }, { straks: true }); expect(s.ferdig).toBe(true); expect(l.T('b')).toBeLessThan(55);
  });
  it('sugefiltrering går raskere enn vanlig filtrering og gir klart filtrat', () => {
    const tid = (sug: boolean) => { const l = lagLab(); l.ta('begerglass', 'a', -0.4, 0, [{ sub: 'BaCl2', M: 0.1, mL: 40 }, { sub: 'Na2SO4', M: 0.1, mL: 40 }], { storrelse: '100' }); l.w.step(120); const kolbe = sug ? 'sugekolbe' : 'erlenmeyerkolbe', tr = sug ? 'buchnertrakt' : 'trakt'; l.ta(kolbe, 'k', 0); l.ta(tr, 't', 0.3); if (!sug) l.gjor({ a: 'sett', id: 't', felt: 'filterpapir', verdi: true }); l.gjor({ a: 'plasser', id: 't', i: 'k' }); const t0 = l.w.t; l.spill({ a: 'filtrer', fra: 'a', trakt: 't' }); expect(l.mix('k').volume).toBeGreaterThan(70); expect(l.mix('k').analyse().solids.reduce((s, x) => s + x.g, 0)).toBeLessThan(0.02); expect(l.mix('t').analyse().solids.find((x) => x.id === 'BaSO4')!.g).toBeGreaterThan(0.8); return l.w.t - t0; };
    const s = tid(true), g = tid(false); expect(s).toBeLessThan(g * 0.7);
  });
  it('skilletrakt: olje over vann, og bare vannet tappes ut', () => {
    const l = lagLab(); l.ta('stativ', 's', 0); l.ta('stativring', 'r', 0.3); l.gjor({ a: 'plasser', id: 'r', i: 's' }); l.ta('skilletrakt', 'k', 0.4, 0, [{ sub: 'H2O', mL: 60 }, { sub: 'heksan', mL: 30 }]); l.gjor({ a: 'plasser', id: 'k', i: 'r' }); l.ta('begerglass', 'b', -0.4, 0, undefined, { storrelse: '250' }); l.gjor({ a: 'plasser', id: 'b', i: 'k' });
    l.w.step(20); expect(l.w.visuell('k').lag.length).toBe(2); l.gjor({ a: 'kran', id: 'k', apning: 0.5 }); l.spill({ a: 'vent', til: { t: 'volum', obj: 'b', op: '>', mL: 50 }, maks: 60 }); l.gjor({ a: 'kran', id: 'k', apning: 0 }); l.w.step(3);
    expect(l.mix('b').volume).toBeGreaterThan(50); expect(l.mix('b').volume).toBeLessThan(61); expect(l.mix('b').mol('org:heksan') * 86.18).toBeLessThan(0.05); expect((l.mix('k').mol('org:heksan') * 86.18) / 0.655).toBeGreaterThan(28);
  });
  it('kamera og si er øyeblikkelige', () => { const l = lagLab(); l.ta('begerglass', 'b', 0); expect(l.gjor({ a: 'si', tekst: 'Hei' }).data.tekst).toBe('Hei'); l.gjor({ a: 'kamera', mot: 'b' }); });
  it('ukjent handling og ødelagte verdier gir aldri unntak', () => {
    const w = new World(); const rart = [{ a: 'fly' }, { a: 'hell', fra: 'x', til: 'y' }, { a: 'kran', id: 'x', apning: NaN }, { a: 'tilsett', til: 'x', hva: { sub: 'H2O', mL: -5 } }, { a: 'titrer', byrette: 'x', til: { t: 'tid', s: 1 } }, { a: 'test', verktoy: 'x', i: 'y' }] as unknown as Action[];
    for (const a of rart) { const x = w.do(a); expect(x.ferdig).toBe(true); expect(x.avbrutt).toBeTruthy(); }
    w.do({ a: 'ta-fram', type: 'begerglass', id: 'b' }); const x = w.do({ a: 'tilsett', til: 'b', hva: { sub: 'H2O', mL: -5 } }); if (!x.ferdig) w.kjor(x); expect(x.avbrutt).toBeTruthy();
  });
});
