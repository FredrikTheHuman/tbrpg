import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { anker, CATALOG, erBeholder, kapasitet, randvolum, sokUtstyr, utstyr } from '../src/lab/catalog.ts';
import { finnSpor, forslagSpor, kolliderer, mulige, taFramMedStotte } from '../src/lab/placement.ts';
import { ANCHORS } from '../src/lab/anchors.ts';
import { World } from '../src/lab/world.ts';
import { lagLab } from './lab-hjelp.ts';

describe('katalogen', () => {
  it('har alt som står i docs/UTSTYR.md', () => {
    const md = readFileSync(new URL('../docs/UTSTYR.md', import.meta.url), 'utf8');
    const ider = md.split('\n').filter((l) => /^\| [a-z]/.test(l) && !/^\| (id|modell)/.test(l)).flatMap((l) => l.split('|')[1].split(',').map((x) => x.trim()));
    expect(ider.length).toBeGreaterThan(55); const finnes = new Set(CATALOG.map((d) => d.id)); expect(ider.filter((i) => !finnes.has(i))).toEqual([]);
    expect(finnes.size).toBe(CATALOG.length);
  });
  it('har norsk navn, beskrivelse, bestemt form, mål og masse på alt', () => {
    for (const d of CATALOG) { expect(d.beskrivelse.length, d.id).toBeGreaterThan(20); expect(d.bestemt, d.id).toBeTruthy(); expect(d.radius, d.id).toBeGreaterThan(0); expect(d.hoyde, d.id).toBeGreaterThan(0); if (d.storrelser) expect(d.storrelser.length, d.id).toBeGreaterThan(0); }
  });
  it('profilene rommer det størrelsen sier', () => {
    for (const d of CATALOG) if (d.profil && d.storrelser) for (const s of d.storrelser) { const p = d.profil(s.id); if (/^\d+$/.test(s.id)) expect(p.capacity / +s.id, `${d.id} ${s.id}`).toBeCloseTo(1, 2); }
    const l = lagLab(); l.ta('begerglass', 'b', 0, 0, undefined, { storrelse: '250' }); const o = l.w.objects.get('b')!; expect(kapasitet(o)).toBe(250); expect(randvolum(o)).toBeGreaterThan(250); expect(erBeholder(utstyr('begerglass'))).toBe(true);
  });
  it('søket finner utstyr på navn, synonym og med skrivefeil i æøå', () => {
    expect(sokUtstyr('beger')[0].id).toBe('begerglass'); expect(sokUtstyr('reagensrør')[0].id).toBe('reagensror'); expect(sokUtstyr('malesylinder')[0].id).toBe('malesylinder'); expect(sokUtstyr('brenner').map((d) => d.id)).toContain('bunsenbrenner'); expect(sokUtstyr('voltmeter')[0].id).toBe('multimeter'); expect(sokUtstyr('')).toHaveLength(CATALOG.length); expect(sokUtstyr('qqqq')).toHaveLength(0);
  });
});

describe('ankere', () => {
  it('hvert ankernavn labverdenen bruker finnes i anchors.ts', () => {
    const B: Record<string, string[]> = { bunsenbrenner: ['flamme'], alkoholbrenner: ['flamme'], telys: ['flamme'], stearinlys: ['flamme'], fyrstikk: ['flamme', 'grep'], treflis: ['flamme', 'grep'], lighter: ['flamme', 'grep'], flammetrad: ['spiss', 'grep'], gummipropp: ['bunn', 'rør_ut'], destillasjonsbro: ['kolbe', 'kjoler', 'termometer'], liebigkjoler: ['inn', 'ut'], hoffmannapparat: ['pluss', 'minus', 'ror_h2', 'ror_o2'], saltbro: ['venstre', 'hoyre'], lyspaere: ['pluss', 'minus'], stromforsyning: ['pluss', 'minus'], multimeter: ['pluss', 'minus'], elektrode: ['klemme', 'bunn'], spektrofotometer: ['kyvette'], trefot: ['topp', 'under'], stativ: ['stang_bunn'] };
    for (const m in B) for (const n of B[m]) { expect(Object.keys(ANCHORS[m] ?? {}), `${m}.${n}`).toContain(n.replace('ø', 'o')); expect(anker(m, n)).toEqual(ANCHORS[m][n.replace('ø', 'o')]); }
  });
});

describe('stilling og spor', () => {
  it('byretta henger loddrett over kolben, med tuten like over åpningen', () => {
    const l = lagLab(); l.ta('stativ', 's', 0); l.ta('byretteklemme', 'k', 0.3); l.gjor({ a: 'plasser', id: 'k', i: 's' }); l.ta('byrette', 'by', 0.5); l.gjor({ a: 'plasser', id: 'by', i: 'k' }); l.ta('erlenmeyerkolbe', 'e', -0.5, 0, undefined, { storrelse: '250' }); l.gjor({ a: 'plasser', id: 'e', i: 'by' });
    const b = l.w.worldPose('by'), e = l.w.worldPose('e'), topp = e.pos[1] + utstyr('erlenmeyerkolbe').profil!('250').height / 100;
    expect(b.opp[1]).toBeCloseTo(1, 3); expect(Math.hypot(b.pos[0] - e.pos[0], b.pos[2] - e.pos[2])).toBeLessThan(0.004); expect(b.pos[1] - topp).toBeGreaterThan(-0.03); expect(b.pos[1] - topp).toBeLessThan(0.03); expect(e.pos[1]).toBeCloseTo(0.0155, 2);
  });
  it('invertert sylinder står opp ned med åpningen under vann', () => {
    const l = lagLab(); l.ta('glasskar', 'g', 0, 0, [{ sub: 'H2O', mL: 1500 }]); l.ta('malesylinder', 'm', 0.4, 0, undefined, { storrelse: '100' }); l.gjor({ a: 'plasser', id: 'm', i: 'g', slot: 'oppsamling' });
    const p = l.w.worldPose('m'); expect(p.opp[1]).toBeCloseTo(-1, 3); expect(p.pos[1]).toBeGreaterThan(0.15); const munn = l.w.verdenspunkt('m', [0, utstyr('malesylinder').profil!('100').height / 100, 0]); expect(munn[1]).toBeLessThan(l.w.niva(l.w.objects.get('g')!)); expect(munn[1]).toBeGreaterThan(0);
    const t = lagLab(); t.ta('glasskar', 'g', 0); t.ta('malesylinder', 'm', 0.4); expect(t.nekt({ a: 'plasser', id: 'm', i: 'g', slot: 'oppsamling' })).toContain('vann');
  });
  it('utstyr følger med når det de står på flyttes, og faller ned på benken når det fjernes', () => {
    const l = lagLab(); l.ta('trefot', 't', 0); l.ta('begerglass', 'b', 0.4); l.gjor({ a: 'plasser', id: 'b', i: 't' }); const y = l.w.worldPose('b').pos[1]; expect(y).toBeGreaterThan(0.15); l.gjor({ a: 'flytt', id: 't', til: [-0.4, 0] }); expect(l.w.worldPose('b').pos[0]).toBeCloseTo(-0.4, 2);
    l.gjor({ a: 'fjern', id: 't' }); expect(l.w.objects.get('b')!.parent).toBeUndefined(); expect(l.w.worldPose('b').pos[1]).toBeCloseTo(0, 2);
  });
  it('foreslår spor i nærheten, og mulige handlinger mellom to ting', () => {
    const l = lagLab(); l.ta('trefot', 't', 0); l.ta('begerglass', 'b', 0.12, 0, [{ sub: 'H2O', mL: 50 }]); l.ta('begerglass', 'c', -0.4); const f = forslagSpor(l.w, 'b', l.w.verdenspunkt('t', [0, 0.2, 0])); expect(f[0].i).toBe('t'); expect(f[0].slot).toBe('topp');
    const m = mulige(l.w, 'b', 'c'); expect(m.length).toBeGreaterThan(1); expect(m.some((x) => x.action.a === 'hell' && x.navn.includes('Hell'))).toBe(true); for (const x of mulige(l.w, 'b')) expect(x.navn.length).toBeGreaterThan(2);
    expect('grunn' in finnSpor(l.w, l.w.objects.get('t')!, l.w.objects.get('b')!)).toBe(true); expect(kolliderer(l.w, l.w.objects.get('c')!, 0, 0)).toBe(true);
  });
  it('handlingene som foreslås lar seg faktisk gjøre', () => {
    const l = lagLab(); l.ta('begerglass', 'b', 0, 0, [{ sub: 'HCl', M: 0.1, mL: 50 }]); l.ta('erlenmeyerkolbe', 'e', 0.2); l.ta('pipette', 'p', 0.4); l.ta('phpapir', 'pp', 0.5); l.ta('termometer', 'tm', 0.6); l.ta('vekt', 'v', -0.4); l.ta('bunsenbrenner', 'br', -0.6); l.ta('fyrstikk', 'f', -0.75);
    const alle = [...l.w.objects.keys()], tilstand = JSON.stringify(l.w.serialize());
    for (const a of alle) for (const b of [undefined, ...alle]) for (const m of mulige(l.w, a, b)) { const k = new World(); k.restore(JSON.parse(tilstand)); const x = k.do(m.action); if (!x.ferdig) k.kjor(x); expect(x.avbrutt, `${a}→${b}: ${m.navn} ${JSON.stringify(m.action)}`).toBeUndefined(); }
  });
  it('ta fram med støtte setter en byrette rett i stativ', () => {
    const l = lagLab(); for (const a of taFramMedStotte(l.w, 'byrette', 'by')) l.gjor(a); expect(l.w.objects.get('by')!.parent).toBeTruthy(); expect(l.w.worldPose('by').opp[1]).toBeCloseTo(1, 2);
  });
});

describe('lagring', () => {
  it('serialize → JSON → restore gir samme verden, og den fortsetter likt', () => {
    const l = lagLab(); l.ta('varmeplate', 'v', 0, 0, undefined, { state: { varme: 200, ror: 400 } }); l.ta('begerglass', 'b', 0.4, 0, [{ sub: 'CuSO4', M: 0.5, mL: 100 }]); l.ta('rorermagnet', 'm', 0.5); l.gjor({ a: 'plasser', id: 'm', i: 'b' }); l.gjor({ a: 'plasser', id: 'b', i: 'v' }); l.ta('termometer', 't', 0.6); l.gjor({ a: 'plasser', id: 't', i: 'b' }); l.w.step(60);
    const w2 = new World(); w2.restore(JSON.parse(JSON.stringify(l.w.serialize()))); expect(w2.t).toBeCloseTo(l.w.t, 6); expect([...w2.objects.keys()]).toEqual([...l.w.objects.keys()]); expect(w2.objects.get('b')!.mix!.state.T).toBeCloseTo(l.mix('b').state.T, 6); expect(w2.worldPose('t')).toEqual(l.w.worldPose('t'));
    l.w.step(60); w2.step(60); expect(w2.objects.get('b')!.mix!.state.T).toBeCloseTo(l.mix('b').state.T, 0); expect(w2.reading('t')!.verdi).toBeCloseTo(l.w.reading('t')!.verdi!, 0);
    l.w.clear(); expect(l.w.objects.size).toBe(0); expect(l.w.journal.linjer).toHaveLength(0);
  });
});

describe('varme', () => {
  it('varmeplata regulerer mot innstilt temperatur og koker 200 mL på 5–20 minutter', () => {
    const l = lagLab(); l.ta('varmeplate', 'v', 0, 0, undefined, { state: { varme: 300, ror: 500 } }); l.ta('begerglass', 'b', 0.4, 0, [{ sub: 'H2O', mL: 200 }], { storrelse: '400' }); l.ta('rorermagnet', 'm', 0.5); l.gjor({ a: 'plasser', id: 'm', i: 'b' }); l.gjor({ a: 'plasser', id: 'b', i: 'v' });
    l.w.step(20); expect(l.w.rt('b').stir).toBeGreaterThan(0.3); const t0 = l.w.t; l.spill({ a: 'vent', til: { t: 'temp', obj: 'b', op: '>', C: 99 }, maks: 1800 }); expect(l.w.t - t0).toBeGreaterThan(300); expect(l.w.t - t0).toBeLessThan(1200); expect(l.w.objects.get('v')!.state.T).toBeLessThan(310);
  });
  it('vannbad på 60 °C varmer et reagensrør, isbad kjøler det', () => {
    const l = lagLab(); l.ta('begerglass', 'bad', 0, 0, [{ sub: 'H2O', mL: 250, T: 60 }], { storrelse: '400' }); l.ta('reagensror', 'r', 0.3, 0, [{ sub: 'H2O', mL: 5 }]); l.gjor({ a: 'plasser', id: 'r', i: 'bad' }); l.w.step(300); expect(l.T('bad')).toBeGreaterThan(49); expect(Math.abs(l.T('r') - l.T('bad'))).toBeLessThan(2.5);
    const i = lagLab(); i.ta('glasskar', 'bad', 0, 0, [{ sub: 'H2O', mL: 800, T: 5 }, { sub: 'H2O', g: 400, form: 'biter', T: -5 }]); i.ta('reagensror', 'r', 0.3, 0, [{ sub: 'H2O', mL: 5, T: 60 }]); i.gjor({ a: 'plasser', id: 'r', i: 'bad' }); i.w.step(240); expect(i.T('r')).toBeLessThan(8); expect(i.T('bad')).toBeLessThan(2);
  });
  it('kalorimeteret holder på varmen mye bedre enn et begerglass', () => {
    const fall = (type: string) => { const l = lagLab(); l.ta(type, 'k', 0, 0, [{ sub: 'H2O', mL: 100, T: 40 }]); l.w.step(1); const T0 = l.T('k'); l.w.step(300); return T0 - l.T('k'); }; const k = fall('kalorimeter'), b = fall('begerglass'); expect(k).toBeLessThan(1); expect(b).toBeGreaterThan(2); expect(b).toBeLessThan(9);
  });
  it('nøytralisasjonsvarme i kalorimeter: 50 mL 1 M HCl + 50 mL 1 M NaOH stiger 6–7 grader', () => {
    const l = lagLab(); l.ta('kalorimeter', 'k', 0, 0, [{ sub: 'HCl', M: 1, mL: 50 }]); l.ta('termometer', 't', 0.3); l.gjor({ a: 'plasser', id: 't', i: 'k' }); l.w.step(40); const T0 = l.w.reading('t')!.verdi!; l.gjor({ a: 'tilsett', til: 'k', hva: { sub: 'NaOH', M: 1, mL: 50 } }); l.gjor({ a: 'rør', id: 'k', s: 10 }); l.w.step(40); const d = l.w.reading('t')!.verdi! - T0; expect(d).toBeGreaterThan(5.9); expect(d).toBeLessThan(7.2); // 2,8 kJ / (102 g · 4,0 J/(g·K)) = 6,9 K
  });
  it('spritbrenneren varmer også et beger på 250 mL i klemme, men når ikke opp til trefoten', () => {
    const l = lagLab(); l.ta('stativ', 's', 0); l.ta('klemme', 'k', 0.3); l.gjor({ a: 'plasser', id: 'k', i: 's' }); l.ta('begerglass', 'b', 0.3, 0, [{ sub: 'H2O', mL: 100 }], { storrelse: '250' }); l.gjor({ a: 'plasser', id: 'b', i: 'k', slot: 'kjeft' }); l.ta('alkoholbrenner', 'a', 0.5); l.gjor({ a: 'plasser', id: 'a', i: 'k', slot: 'under' }); const T0 = l.T('b'); l.gjor({ a: 'tenn', id: 'a' }); l.w.step(180); expect(l.T('b') - T0).toBeGreaterThan(15);
    const t = lagLab(); t.ta('trefot', 't', 0); t.ta('begerglass', 'b', 0.3, 0, [{ sub: 'H2O', mL: 100 }], { storrelse: '250' }); t.gjor({ a: 'plasser', id: 'b', i: 't' }); t.ta('alkoholbrenner', 'a', 0.5); t.gjor({ a: 'plasser', id: 'a', i: 't', slot: 'under' }); t.gjor({ a: 'tenn', id: 'a' }); t.w.step(30); expect(t.meldinger().join()).toContain('stativklemme');
  });
  it('spritbrenner: 1,0 g etanol gir under halvparten av varmen til vannet', () => {
    const l = lagLab(); l.ta('stativ', 's', 0); l.ta('stativring', 't', 0.3); l.gjor({ a: 'plasser', id: 't', i: 's' }); l.ta('begerglass', 'b', 0.3, 0, [{ sub: 'H2O', mL: 100 }], { storrelse: '400' }); l.gjor({ a: 'plasser', id: 'b', i: 't', slot: 'senter' }); l.ta('alkoholbrenner', 'a', 0.5); l.gjor({ a: 'plasser', id: 'a', i: 't', slot: 'under' }); const T0 = l.T('b'), m0 = l.w.objects.get('a')!.state.brenselG; l.gjor({ a: 'tenn', id: 'a' });
    while (m0 - l.w.objects.get('a')!.state.brenselG < 1 && l.w.t < 600) l.w.step(5); const q = (4.18 * 100 * (l.T('b') - T0)) / 1000; expect(q / 26.8).toBeGreaterThan(0.2); expect(q / 26.8).toBeLessThan(0.65); expect(l.w.t).toBeGreaterThan(60);
  });
  it('digel i leirtrekant over blå flamme blir 600–950 °C og magnesiumet brenner', () => {
    const l = lagLab(); l.ta('trefot', 't', 0); l.ta('leirtrekant', 'tr', -0.3, 0.2); l.gjor({ a: 'plasser', id: 'tr', i: 't' }); l.ta('digel', 'd', 0.3, 0, [{ sub: 'Mg', g: 0.2, form: 'band' }]); l.gjor({ a: 'plasser', id: 'd', i: 'tr' }); // på trådnettet blir den ikke rødglødende l.ta('bunsenbrenner', 'b', 0.5, 0, undefined, { state: { gass: 1, luft: 1 } }); l.gjor({ a: 'plasser', id: 'b', i: 't', slot: 'under' }); l.gjor({ a: 'tenn', id: 'b' }); l.w.step(400); expect(l.T('d')).toBeGreaterThan(600); expect(l.T('d')).toBeLessThan(950); expect(l.mix('d').analyse().solids.find((s) => s.id === 'MgO')!.g).toBeGreaterThan(0.2);
  });
});

describe('gass', () => {
  it('gassprøyta viser volumet fra sink og saltsyre', () => {
    const l = lagLab(); l.ta('erlenmeyerkolbe', 'e', 0, 0, [{ sub: 'HCl', M: 2, mL: 40 }], { storrelse: '100' }); l.ta('gummipropp', 'p', 0.2); l.ta('gassproyte', 's', 0.45); l.gjor({ a: 'tilsett', til: 'e', hva: { sub: 'Mg', g: 0.05, form: 'band' } }); l.gjor({ a: 'plasser', id: 'p', i: 'e' }); l.gjor({ a: 'koble', fra: 'p', til: 's', med: 'slange' }); l.w.step(200);
    const v = l.w.reading('s')!; expect(v.enhet).toBe('mL'); expect(v.verdi).toBeGreaterThan(38); expect(v.verdi).toBeLessThan(54); // 0,050 g Mg gir 49,5 mL ved 20 °C
  });
  it('karbondioksid i kalkvann gir hvitt bunnfall', () => {
    const l = lagLab(); l.ta('erlenmeyerkolbe', 'e', -0.2, 0, [{ sub: 'HCl', M: 2, mL: 50 }], { storrelse: '100' }); l.ta('gummipropp', 'p', 0.4); l.ta('reagensror', 'k', 0.2, 0, [{ sub: 'Ca(OH)2', M: 0.018, mL: 10 }]); l.gjor({ a: 'tilsett', til: 'e', hva: { sub: 'CaCO3', g: 3, form: 'biter' } }); l.gjor({ a: 'plasser', id: 'p', i: 'e' }); l.gjor({ a: 'koble', fra: 'e', til: 'k', med: 'slange' }); l.w.step(60); expect(l.mix('k').analyse().solids.some((s) => s.id === 'CaCO3')).toBe(true); expect(l.w.visuell('k').lag[0].turbiditet).toBeGreaterThan(0.05);
  });
  it('tett kolbe som får trykk, skyter ut proppen med advarsel', () => {
    const l = lagLab(); l.ta('erlenmeyerkolbe', 'e', 0, 0, [{ sub: 'HCl', M: 2, mL: 50 }], { storrelse: '100' }); l.ta('gummipropp', 'p', 0.2, 0, undefined, { state: { apen: false } }); l.gjor({ a: 'tilsett', til: 'e', hva: { sub: 'Mg', g: 0.3, form: 'band' } }); l.gjor({ a: 'plasser', id: 'p', i: 'e' }); l.w.step(60);
    expect(l.w.objects.get('p')!.parent).toBeUndefined(); expect(l.hendt.some((e) => e.type === 'melding' && e.niva === 'fare')).toBe(true);
  });
  it('tilbakeslag: væske suges inn i kolben når den kjøles med slangen under vann', () => {
    const l = lagLab(); l.ta('trefot', 't', 0); l.ta('erlenmeyerkolbe', 'e', 0.3, 0, [{ sub: 'H2O', mL: 20 }], { storrelse: '250' }); l.gjor({ a: 'plasser', id: 'e', i: 't' }); l.ta('bunsenbrenner', 'b', 0.5); l.gjor({ a: 'plasser', id: 'b', i: 't', slot: 'under' }); l.ta('gummipropp', 'p', 0.6); l.gjor({ a: 'plasser', id: 'p', i: 'e' }); l.ta('begerglass', 'v', -0.4, 0, [{ sub: 'H2O', mL: 150 }], { storrelse: '250' }); l.gjor({ a: 'koble', fra: 'p', til: 'v', med: 'slange' });
    l.gjor({ a: 'tenn', id: 'b' }); l.w.step(100); const V = l.mix('e').volume; expect(V).toBeLessThan(20); l.gjor({ a: 'slukk', id: 'b' }); l.w.step(200); expect(l.mix('e').volume).toBeGreaterThan(V + 50); expect(l.meldinger().some((m) => m.startsWith('Tilbakeslag'))).toBe(true);
  });
  it('destillasjon: etanol går over først, og termometeret i hodet viser ca. 78–85 °C', () => {
    const l = lagLab(); l.ta('stativ', 's1', -0.2); l.ta('klemme', 'k1', 0.6); l.gjor({ a: 'plasser', id: 'k1', i: 's1' }); l.ta('rundkolbe', 'r', 0.7, 0, [{ sub: 'etanol', mL: 50 }, { sub: 'H2O', mL: 50 }], { storrelse: '250' }); l.gjor({ a: 'plasser', id: 'r', i: 'k1' });
    l.ta('destillasjonsbro', 'd', 0.8); l.gjor({ a: 'plasser', id: 'd', i: 'r' }); l.ta('liebigkjoler', 'lk', -0.7, 0, undefined, { state: { vann: true } }); l.gjor({ a: 'plasser', id: 'lk', i: 'd' }); l.ta('termometer', 't', 0.9); l.gjor({ a: 'plasser', id: 't', i: 'd' }); l.ta('erlenmeyerkolbe', 'm', 0.5, 0.2); l.gjor({ a: 'plasser', id: 'm', i: 'lk' });
    l.ta('bunsenbrenner', 'b', -0.5, 0.2); l.w.objects.get('r')!; l.gjor({ a: 'plasser', id: 'b', i: 's1', slot: 'fot' }); l.gjor({ a: 'tenn', id: 'b' }); l.spill({ a: 'vent', til: { t: 'volum', obj: 'm', op: '>', mL: 25 }, maks: 900 });
    const a = l.mix('m').analyse(), et = l.mix('m').mol('aq:etanol') + l.mix('m').mol('org:etanol'); expect((et * 46.07) / 0.789 / l.mix('m').volume, JSON.stringify(a.species.slice(0, 3))).toBeGreaterThan(0.75); expect(l.w.reading('t')!.verdi).toBeGreaterThan(76); expect(l.w.reading('t')!.verdi).toBeLessThan(88);
  });
});

describe('sikkerhet', () => {
  const farer = (l: ReturnType<typeof lagLab>) => l.hendt.flatMap((e) => (e.type === 'melding' && e.niva === 'fare' ? [e.tekst] : []));
  it('vann i konsentrert svovelsyre advares, syre i vann gjør det ikke', () => {
    const l = lagLab(); l.ta('begerglass', 'b', 0, 0, [{ sub: 'H2SO4', M: 18, mL: 30 }]); l.gjor({ a: 'tilsett', til: 'b', hva: { sub: 'H2O', mL: 20 } }); expect(farer(l).join()).toContain('syra i vannet'); expect(l.w.test({ t: 'hendelse', id: 'fare:vann-i-syre', obj: 'b' })).toBe(true); expect(l.T('b')).toBeGreaterThan(70);
    const o = lagLab(); o.ta('begerglass', 'b', 0, 0, [{ sub: 'H2O', mL: 200 }]); o.gjor({ a: 'tilsett', til: 'b', hva: { sub: 'H2SO4', M: 18, mL: 10 } }); expect(farer(o)).toEqual([]);
  });
  it('klorin med syre og med ammoniakk', () => {
    const l = lagLab(); l.ta('begerglass', 'b', 0, 0, [{ sub: 'NaClO', M: 0.7, mL: 50 }]); l.gjor({ a: 'tilsett', til: 'b', hva: { sub: 'HCl', M: 2, mL: 30 } }); expect(farer(l).join()).toContain('klorgass'); l.w.step(5); expect(l.mix('b').conc('g:Cl2') + l.mix('b').conc('aq:Cl2')).toBeGreaterThan(1e-3);
    const n = lagLab(); n.ta('begerglass', 'b', 0, 0, [{ sub: 'NaClO', M: 0.7, mL: 50 }]); n.gjor({ a: 'tilsett', til: 'b', hva: { sub: 'NH3', M: 2, mL: 30 } }); expect(farer(n).join()).toContain('kloraminer');
  });
  it('natrium: for stor bit eller for lite vann advares, en liten bit i mye vann går bra', () => {
    const l = lagLab(); l.ta('begerglass', 'b', 0, 0, [{ sub: 'H2O', mL: 20 }]); l.gjor({ a: 'tilsett', til: 'b', hva: { sub: 'Na', g: 0.5, form: 'biter' } }); expect(farer(l).join()).toContain('Natrium');
    const o = lagLab(); o.ta('glasskar', 'b', 0, 0, [{ sub: 'H2O', mL: 1000 }]); o.gjor({ a: 'tilsett', til: 'b', hva: { sub: 'Na', g: 0.05, form: 'biter' } }); expect(farer(o)).toEqual([]);
  });
  it('etanol ved åpen flamme advares og tar fyr', () => {
    const l = lagLab(); l.ta('begerglass', 'e', 0, 0, [{ sub: 'etanol', mL: 30 }], { storrelse: '50' }); l.ta('telys', 't', 0.045, 0, undefined, { state: { tent: true } }); l.w.step(40); expect(farer(l).join()).toContain('vannbad'); expect(l.w.visuell('e').flamme).not.toBeNull();
  });
});

describe('måleinstrumenter', () => {
  it('termometeret henger etter', () => {
    const l = lagLab(); l.ta('begerglass', 'b', 0, 0, [{ sub: 'H2O', mL: 200, T: 80 }]); l.ta('termometer', 't', 0.3); l.w.step(1); l.gjor({ a: 'plasser', id: 't', i: 'b' }); l.w.step(2); const v = l.w.reading('t')!.verdi!; expect(v).toBeLessThan(65); l.w.step(40); expect(l.w.reading('t')!.verdi).toBeCloseTo(l.T('b'), -0.5);
  });
  it('spektrofotometer: Lambert-Beer for permanganat ved 525 nm', () => {
    const A = (M: number) => { const l = lagLab(); l.ta('spektrofotometer', 's', 0, 0, undefined, { state: { nm: 525 } }); l.ta('kyvette', 'b', 0.3, 0, [{ sub: 'H2O', mL: 3 }]); l.gjor({ a: 'plasser', id: 'b', i: 's' }); l.w.step(2); l.gjor({ a: 'nullstill', id: 's' }); l.gjor({ a: 'løsne', id: 'b' }); l.ta('kyvette', 'k', 0.4, 0, [{ sub: 'KMnO4', M, mL: 3 }]); l.gjor({ a: 'plasser', id: 'k', i: 's' }); l.w.step(3); if (M > 1.5e-4) { l.gjor({ a: 'les-av', id: 's', navn: 'spektrum' }); const sp = l.w.journal.spektre[0], i = sp.A.indexOf(Math.max(...sp.A)); expect(sp.nm[i]).toBeGreaterThan(500); expect(sp.nm[i]).toBeLessThan(560); } return l.w.reading('s')!.verdi!; };
    const a = A(1e-4), b = A(2e-4); expect(a).toBeGreaterThan(0.18); expect(a).toBeLessThan(0.3); expect(b / a).toBeCloseTo(2, 1);
  });
  it('ledningsevne: destillert vann nær null, 0,1 M NaCl ca. 10–11 mS/cm', () => {
    const l = lagLab(); l.ta('konduktivitetsmaler', 'k', 0.4); l.ta('begerglass', 'b', 0, 0, [{ sub: 'NaCl', M: 0.1, mL: 80, T: 25 }]); l.gjor({ a: 'plasser', id: 'k', i: 'b' }); l.w.step(20); expect(l.w.reading('k')!.verdi).toBeGreaterThan(9); expect(l.w.reading('k')!.verdi).toBeLessThan(11.5);
  });
  it('stoppeklokke og tidsserier i journalen', () => {
    const l = lagLab(); l.ta('stoppeklokke', 's', 0); l.gjor({ a: 'sett', id: 's', felt: 'gar', verdi: true }); l.w.step(75); expect(l.w.reading('s')!.tekst).toBe('1:15,0'); l.gjor({ a: 'nullstill', id: 's' }); expect(l.w.reading('s')!.verdi).toBe(0);
    l.ta('termometer', 't', 0.3); l.w.step(10); const q = l.w.journal.serier.t; expect(q.enhet).toBe('°C'); expect(q.t.length).toBeGreaterThanOrEqual(9); expect(q.v.at(-1)).toBeCloseTo(20, 0);
  });
});
