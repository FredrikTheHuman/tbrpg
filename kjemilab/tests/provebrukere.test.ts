/** Det prøvebrukerne (en lærer med pc, en lærer med håndboka og en elev med mobil) snublet i. Hvert punkt skal holde seg rettet. */
import { BufferAttribute, BufferGeometry, Group, Mesh, MeshBasicMaterial, PerspectiveCamera } from 'three';
import { describe, expect, test } from 'vitest';
import { finnForsok, FORSOK } from '../src/handbook/index.ts';
import { Runner } from '../src/handbook/runner.ts';
import { tolk } from '../src/chem/parse.ts';
import { anker, hvile, sokUtstyr, utstyr } from '../src/lab/catalog.ts';
import { flamme } from '../src/lab/heat.ts';
import { spornavn, taFramMedStotte } from '../src/lab/placement.ts';
import { kontaktnavn } from '../src/lab/strom-geometri.ts';
import type { Action, Cond, ObjId } from '../src/lab/types.ts';
import { World } from '../src/lab/world.ts';
import { sjekksum } from '../src/render/scene/ro.ts';
import { tolkKommando } from '../src/ui/kommandotolk.ts';
import { arsakForst, delbart, kanFylles } from '../src/ui/kontekst.ts';
import { stor } from '../src/ui/tekst.ts';
import { fargekilde, hvorforFarge } from '../src/ui/utforsk.ts';
import { lagLab, type Lab } from './lab-hjelp.ts';
import { benk } from './ui-fraser-hjelp.ts';

const vann = (mL: number) => [{ sub: 'H2O', mL }];
const inn = (l: Lab, id: ObjId, i: ObjId, slot?: string) => l.gjor({ a: 'plasser', id, i, ...(slot && { slot }) });

describe('glass og stativ', () => {
  test('saltbroen står mellom de to glassene man valgte, også når andre står nærmere', () => {
    const l = lagLab(), G = ['a', 'b', 'c', 'd'];
    G.forEach((id, i) => l.ta('begerglass', id, -0.3 + 0.2 * i, 0, vann(60), { storrelse: '100' })); l.ta('saltbro', 'bro');
    l.gjor({ a: 'koble', fra: 'a', til: 'd', med: 'saltbro' }); l.w.kjor(2);
    const p = (id: string) => l.w.worldPose(id).pos, bro = p('bro'), midt = (p('a')[0] + p('d')[0]) / 2;
    expect(l.w.tubes.filter((t) => t.med === 'saltbro').map((t) => [t.fra, t.til].sort())).toEqual([['a', 'd']]);
    expect(Math.abs(bro[0] - midt)).toBeLessThan(0.02);
    expect(Math.hypot(p('a')[0] - p('d')[0], p('a')[2] - p('d')[2])).toBeLessThan(0.13);
    for (const x of ['b', 'c']) for (const y of ['a', 'd']) expect(Math.hypot(p(x)[0] - p(y)[0], p(x)[2] - p(y)[2])).toBeGreaterThan(0.045);
  });

  test('et fullt rør i karet settes opp ned og er klart til å samle gass', () => {
    const l = lagLab(); l.ta('glasskar', 'kar', 0, 0, vann(1500)); l.ta('reagensror', 'ror', 0.3, 0, vann(24));
    inn(l, 'ror', 'kar'); const r = l.w.krev('ror');
    expect(r.parent).toMatchObject({ id: 'kar', slot: 'oppsamling' }); expect(r.state.invertert).toBe(true); expect(r.mix!.volume).toBeGreaterThan(20);
  });

  test('hydrogenet blir i røret så lenge det holdes opp ned, og stiger ut når røret snus', () => {
    const l = lagLab(); l.ta('glasskar', 'kar', 0, 0, vann(1500)); l.ta('reagensror', 'ror', 0.3, 0); inn(l, 'ror', 'kar', 'oppsamling');
    const m = l.mix('ror'); m.addGas('H2', 8e-4, l.w.Tamb); m.takeVolume(20);
    l.gjor({ a: 'løsne', id: 'ror', til: [0.45, 0.08] }); expect(l.w.worldPose('ror').opp[1]).toBeLessThan(-0.9);
    l.w.kjor(60); const for_ = l.mix('ror').state.gas.H2; expect(for_).toBeGreaterThan(6e-4);
    l.ta('reagensrorstativ', 'st', -0.3); inn(l, 'ror', 'st'); expect(l.w.worldPose('ror').opp[1]).toBeGreaterThan(0.9);
    l.w.kjor(45); expect(l.mix('ror').state.gas.H2).toBeLessThan(0.3 * for_);
  });

  test('en kolbe på fotplata til stativet kommer under byretta, også når byretta settes opp etterpå', () => {
    for (const forst of [true, false]) {
      const l = lagLab(); l.ta('stativ', 'st', 0); l.ta('erlenmeyerkolbe', 'k', 0.3);
      if (!forst) inn(l, 'k', 'st');
      l.ta('byretteklemme', 'kl'); inn(l, 'kl', 'st'); l.ta('byrette', 'b', undefined, 0, [{ sub: 'NaOH', M: 0.1, mL: 50 }]); inn(l, 'b', 'kl');
      if (forst) inn(l, 'k', 'st', 'fot');
      expect(l.w.krev('k').parent, String(forst)).toMatchObject({ id: 'b', slot: 'under' });
    }
  });

  test('forbruket regnes fra kolben kom under byretta, ikke fra den siste tappingen', () => {
    const l = lagLab(); l.ta('stativ', 'st', 0); l.ta('byretteklemme', 'kl'); inn(l, 'kl', 'st'); l.ta('byrette', 'b', undefined, 0, [{ sub: 'NaOH', M: 0.1, mL: 50 }]); inn(l, 'b', 'kl');
    l.ta('erlenmeyerkolbe', 'k', 0.3, 0, [{ sub: 'HCl', M: 0.1, mL: 20 }, { sub: 'bromtymolblatt', drops: 3 }]); inn(l, 'k', 'b');
    l.gjor({ a: 'titrer', byrette: 'b', til: { t: 'volum', obj: 'k', op: '>', mL: 30 } });
    l.gjor({ a: 'titrer', byrette: 'b', til: { t: 'farge', obj: 'k', hue: [95, 170], metningMin: 0.08 } });
    expect(l.w.journal.linjer.at(-1)!.tekst).toMatch(/etter (19,9\d|20,0\d) mL \(fra 0,00/);
  });

  test('sprøyteflaska peker mot glasset, uansett hvilken side den står på', () => {
    for (const x of [-0.2, 0.2]) {
      const l = lagLab(); l.ta('sproyteflaske', 'v', x); l.ta('erlenmeyerkolbe', 'k', 0); const a = l.w.do({ a: 'hell', fra: 'v', til: 'k', mL: 30 }); l.w.kjor(2);
      const tut = l.w.verdenspunkt('v', anker('sproyteflaske', 'spiss')), v = l.w.worldPose('v').pos;
      expect(a.data.fase).toBe('hell'); expect(Math.hypot(tut[0], tut[2])).toBeLessThan(0.01); expect(Math.sign(v[0])).toBe(Math.sign(x)); expect(v[1]).toBeGreaterThan(0);
    }
  });

  test('pH-papiret tar av korken, og en brukt bit byttes ut', () => {
    const l = lagLab(); l.ta('reagensflaske', 'cola', 0, 0, [{ sub: 'cola', mL: 200 }], { storrelse: '500' }); l.ta('begerglass', 'g', 0.2, 0, [{ sub: 'NaOH', M: 0.1, mL: 50 }]); l.ta('phpapir', 'p', -0.2);
    expect(l.w.krev('cola').state.kork).toBe(true); l.gjor({ a: 'test', verktoy: 'p', i: 'cola' }); expect(l.w.krev('cola').state.kork).toBe(false); expect(l.w.krev('p').state.pH).toBeLessThan(4);
    l.gjor({ a: 'test', verktoy: 'p', i: 'g' }); expect(l.w.krev('p').state.pH).toBeGreaterThan(11); expect(l.meldinger().join()).toMatch(/ny bit papir/);
  });

  test('pipetta fylles ikke ovenfra, og meldingen sier hva man gjør', () => {
    const l = lagLab(); l.ta('begerglass', 'g', 0, 0, vann(50)); l.ta('pipette', 'p', 0.2);
    expect(l.nekt({ a: 'hell', fra: 'g', til: 'p', mL: 5 })).toMatch(/Pipettér/);
    for (const t of ['pipette', 'drapeteller', 'pinsett', 'gassproyte']) { l.ta(t, `x-${t}`); expect(kanFylles(l.w.krev(`x-${t}`), utstyr(t)), t).toBe(false); }
    expect(kanFylles(l.w.krev('g'), utstyr('begerglass'))).toBe(true);
  });

  test('ei tom trakt ligger med den vide siden ned og står ikke på stilken', () => {
    const l = lagLab(); l.ta('trakt', 't', 0); expect(hvile(l.w.krev('t')).loft).toBeGreaterThan(0.1); expect(l.w.worldPose('t').opp[1]).toBeLessThan(-0.9);
    l.ta('erlenmeyerkolbe', 'k', 0.3); inn(l, 't', 'k'); expect(l.w.worldPose('t').opp[1]).toBeGreaterThan(0.9);
  });

  test('ei våt trakt står ikke på stilken når den tas av', () => {
    for (const [type, papir] of [['trakt', false], ['trakt', true], ['buchnertrakt', true]] as const) {
      const l = lagLab(); l.ta(type, 't', 0); l.w.krev('t').state.filterpapir = papir; l.ta(type === 'trakt' ? 'erlenmeyerkolbe' : 'sugekolbe', 'k', 0.3); inn(l, 't', 'k'); l.ta('begerglass', 'b', -0.3, 0, vann(20)); l.gjor({ a: 'hell', fra: 'b', til: 't' }); l.w.kjor(120);
      expect(l.w.krev('t').mix!.volume, type).toBeGreaterThan(0.005); l.gjor({ a: 'løsne', id: 't', til: [0.1, 0.2] }); l.w.kjor(2);
      const P = l.w.worldPose('t'), ende = l.w.verdenspunkt('t', [0, 0, 0])[1], opp = P.opp[1]; if (papir) { expect(opp, type).toBeLessThan(0.4); expect(opp, type).toBeGreaterThan(0); } else expect(opp).toBeLessThan(-0.9);
      const k = Math.max(...l.w.verdenspunkt('t', [0, 0.119, 0]).slice(1, 2)), r = type === 'trakt' ? 0.0378 : 0.0414; if (papir) { expect(k - r * Math.cos(Math.asin(opp))).toBeGreaterThan(-0.001); expect(ende).toBeGreaterThan(0.003); }
    }
  });

  test('nytt utstyr settes ved siden av det som står der, ikke rett bak eller foran', () => {
    const l = lagLab(); for (const t of ['batteri', 'lyspaere', 'bryter', 'multimeter']) l.ta(t, t);
    const x = ['batteri', 'lyspaere', 'bryter', 'multimeter'].map((t) => l.w.krev(t).pos[0]).sort((a, b) => a - b);
    for (let i = 1; i < x.length; i++) expect(x[i] - x[i - 1]).toBeGreaterThan(0.05);
  });

  test('ei ny klemme går til det stativet som er tomt', () => {
    const l = lagLab(); l.ta('stativ', 's1', -0.3); l.ta('klemme', 'k1'); inn(l, 'k1', 's1'); l.ta('stativ', 's2', 0.3);
    expect(taFramMedStotte(l.w, 'klemme', 'k2').at(-1)).toMatchObject({ a: 'plasser', id: 'k2', i: 's2' });
  });

  test('holder klemma en elektrode, står det ikke at noe settes under glasset', () => {
    const l = lagLab(); l.ta('stativ', 'st', -0.3); l.ta('klemme', 'k1'); inn(l, 'k1', 'st'); l.ta('elektrode', 'e'); inn(l, 'e', 'k1');
    const k = l.w.krev('k1'), under = utstyr('klemme').slots.find((s) => s.id === 'under');
    expect(spornavn(l.w, k, under)).not.toMatch(/glasset/);
  });
});

describe('varme og gass', () => {
  test('sitter røret i klemma, er det brenneren som flyttes, og røret henger der det henger', () => {
    const l = lagLab(); l.ta('stativ', 'st', 0); l.ta('klemme', 'kl'); inn(l, 'kl', 'st'); l.ta('reagensror', 'ror'); inn(l, 'ror', 'kl'); l.ta('bunsenbrenner', 'br', 0.4, 0, undefined, { state: { luft: 0.7, tent: true } });
    const for_ = l.w.worldPose('ror').pos, b = l.w.worldPose('br').pos; l.w.do({ a: 'test', verktoy: 'ror', i: 'br' }); l.w.kjor(8);
    expect(l.w.worldPose('ror').pos).toEqual(for_); const na = l.w.worldPose('br').pos;
    expect(Math.hypot(na[0] - b[0], na[2] - b[2])).toBeGreaterThan(0.1); expect(Math.hypot(na[0] - for_[0], na[2] - for_[2])).toBeLessThan(0.03);
    expect(l.w.krev('ror').state.glassT as number).toBeGreaterThan(60); // også et tomt rør blir varmt
  });

  test('et brennende magnesiumbånd blir holdt i tanga, ikke lagt fra seg på benken', () => {
    const l = lagLab(); l.ta('bunsenbrenner', 'br', 0, 0, undefined, { state: { luft: 0.7, tent: true } }); l.ta('digeltang', 'tang', -0.2, 0.2, [{ sub: 'Mg', g: 0.05, form: 'band' }]); l.ta('inndampingsskal', 'skal', 0.25);
    const hjemme = l.w.worldPose('tang').pos; l.spill({ a: 'test', verktoy: 'tang', i: 'br', s: 3 }); l.w.kjor(1.5);
    expect(l.w.visuell('tang').flamme).not.toBeNull(); expect(l.w.worldPose('tang').pos[1]).toBeGreaterThan(0.1);
    l.spill({ a: 'hell', fra: 'tang', til: 'skal' }); l.w.kjor(2); expect(l.w.worldPose('tang').pos[1]).toBeCloseTo(hjemme[1], 2);
  });

  test('ei lukket colaflaske tåler sitt eget trykk', () => {
    const l = lagLab(); l.ta('reagensflaske', 'cola', 0, 0, [{ sub: 'cola', mL: 400 }], { storrelse: '500' }); l.w.kjor(180);
    expect(l.meldinger().filter((t) => /trykk/i.test(t))).toEqual([]);
  });

  test('fortynnet sprit brenner blått, og ren sprit har gul topp', () => {
    const farge = (e: number, v: number) => { const l = lagLab(); l.ta('inndampingsskal', 's', 0, 0, [{ sub: 'etanol', mL: e }, ...(v ? vann(v) : [])]); l.gjor({ a: 'tenn', id: 's' }); l.w.kjor(3); return l.w.visuell('s').flamme!.farge; };
    const t = farge(1.1, 0.9), r = farge(2, 0); expect(t[2]).toBeGreaterThan(2 * t[0]); expect(r[0]).toBeGreaterThan(r[2]);
  });
});

describe('krets', () => {
  const krets = (par: [string, string, string, string][]) => { const l = lagLab(); l.ta('batteri', 'bat'); l.ta('bryter', 'br', 0.2); l.ta('lyspaere', 'pare', -0.2); for (const [fra, kontaktFra, til, kontaktTil] of par) l.gjor({ a: 'koble', fra, til, med: 'ledning', kontaktFra, kontaktTil } as Action); return l; };
  const ring: Cond = { t: 'koblet', form: 'ring', ting: ['bat', 'br', 'pare'] };
  test('rekkefølgen og retningen på ledningene har ikke noe å si', () => {
    expect(krets([['bat', 'pluss', 'br', 'a'], ['br', 'b', 'pare', 'pluss'], ['pare', 'minus', 'bat', 'minus']]).w.test(ring)).toBe(true);
    expect(krets([['bat', 'minus', 'br', 'b'], ['pare', 'pluss', 'br', 'a'], ['bat', 'pluss', 'pare', 'minus']]).w.test(ring)).toBe(true);
  });
  test('begge ledningene på samme kontakt gir beskjed', () => {
    const l = lagLab(); l.ta('lyspaere', 'p'); l.ta('multimeter', 'mm'); const led = (kontaktFra: string, kontaktTil: string) => l.gjor({ a: 'koble', fra: 'mm', til: 'p', med: 'ledning', kontaktFra, kontaktTil });
    led('pluss', 'pluss'); expect(l.meldinger().join()).not.toMatch(/samme kontakt/); led('minus', 'pluss'); expect(l.meldinger().join()).toMatch(/Begge ledningene fra multimeteret sitter på samme kontakt på lyspæra/);
  });
  test('ei pære har ikke pluss og minus', () => { const l = lagLab(); l.ta('lyspaere', 'p'); l.ta('batteri', 'b'); expect(kontaktnavn(l.w.krev('p'), 'pluss')).toBe('den ene siden'); expect(kontaktnavn(l.w.krev('b'), 'pluss')).toBe('pluss'); });
  test('lampa rett på batteriet er ikke det samme som en krets med bryter', () => {
    const l = krets([['bat', 'pluss', 'pare', 'pluss'], ['pare', 'minus', 'bat', 'minus']]); expect(l.w.test(ring)).toBe(false); expect(l.w.test({ t: 'ikke', av: ring })).toBe(true);
  });
});

describe('håndboka', () => {
  test('veiledet: et hint kommer én gang når man er på feil vei', () => {
    const f = { ...finnForsok('titrering-sterk-syre')!, id: 'x', oppsett: [{ a: 'ta-fram', type: 'begerglass', id: 'g' }] as Action[], steg: [{ tekst: 'Hell i 10 mL.', handlinger: [{ a: 'tilsett', til: 'g', hva: { sub: 'H2O', mL: 10 } }] as Action[], observer: '', ferdig: { t: 'volum', obj: 'g', op: '<', mL: -1 } as Cond, pass: [{ naar: { t: 'volum', obj: 'g', op: '>', mL: 20 } as Cond, tekst: 'Det er for mye.' }] }] };
    const w = new World(), r = new Runner(w), sagt: string[] = []; w.on((e) => { if (e.type === 'melding') sagt.push(e.tekst); }); r.start(f, 'veiledet');
    const gaa = () => { for (let i = 0; i < 40; i++) r.kjor(0.1, { fart: 1 }); };
    w.do({ a: 'tilsett', til: 'g', hva: { sub: 'H2O', mL: 10 } }, { straks: true }); gaa(); expect(sagt).not.toContain('Det er for mye.');
    w.do({ a: 'tilsett', til: 'g', hva: { sub: 'H2O', mL: 30 } }, { straks: true }); gaa(); gaa(); expect(sagt.filter((t) => t === 'Det er for mye.')).toHaveLength(1);
  });
  test('første krets: hint når bryteren er hoppet over', () => {
    const w = new World(), r = new Runner(w), sagt: string[] = []; w.on((e) => { if (e.type === 'melding') sagt.push(e.tekst); }); r.start(finnForsok('enkel-krets')!, 'veiledet');
    for (const k of ['pluss', 'minus']) w.do({ a: 'koble', fra: 'batteri', til: 'pare', med: 'ledning', kontaktFra: k, kontaktTil: k }, { straks: true });
    for (let i = 0; i < 40; i++) r.kjor(0.1, { fart: 1 });
    expect(sagt.join()).toMatch(/bryteren styrer ingenting/); expect(r.utfort[0]).toBe(false);
  });
  test('magnesiumet ligger klart på benken i hydrogenforsøket', () => {
    const f = finnForsok('pavisning-hydrogen')!, w = new World(); for (const a of f.oppsett) w.do(a, { straks: true });
    expect([...w.objects.values()].some((o) => o.mix?.state.solids.some((s) => s.sub === 'Mg'))).toBe(true); expect(f.steg.some((s) => s.tekst.includes('0,080 g'))).toBe(true);
  });
  test('glassene med det ukjente finnes i oppsettet', () => {
    const med = FORSOK.filter((f) => f.ukjent); expect(med.length).toBeGreaterThan(8);
    for (const f of med) { const w = new World(); for (const a of f.oppsett) w.do(a, { straks: true }); for (const id of f.ukjent!) expect(w.objects.has(id), `${f.id}: ${id}`).toBe(true); }
  });
});

describe('grensesnittet', () => {
  test('et tall som er NaN eller uendelig, fryser ikke bildet', () => {
    const rend = { properties: { get: () => ({}) } } as never, k = new PerspectiveCamera(), g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(9), 3));
    const m = new Mesh(g, new MeshBasicMaterial()), rot = new Group(); rot.add(m); const sum = () => { k.updateMatrixWorld(true); return sjekksum(rend, [rot], k, [NaN]); };
    g.setDrawRange(0, Infinity); const a = sum(); expect(a).not.toMatch(/NaN|Infinity/); k.position.x = 0.1; expect(sum()).not.toBe(a);
  });
  test('pH-papiret ligger under måling, og målesylinderen finnes med et ord', () => {
    expect(utstyr('phpapir').kategori).toBe(utstyr('phmeter').kategori); expect(sokUtstyr('ph-papir')[0].id).toBe('phpapir'); expect(sokUtstyr('målesylinder')[0].id).toBe('malesylinder');
  });
  test('pH, mA og kJ får ikke stor forbokstav', () => { expect(['pH-papir', 'mA-inngangen', 'kobber'].map(stor)).toEqual(['pH-papir', 'mA-inngangen', 'Kobber']); });
  test('den samme advarselen står én gang i journalen, med antall', () => {
    const w = new World(); for (let i = 0; i < 5; i++) { w.melding('advarsel', 'Trykket stiger.'); w.kjor(20); }
    expect(w.journal.linjer.filter((l) => l.tekst === 'Trykket stiger.')).toHaveLength(1); expect(w.journal.linjer.find((l) => l.tekst === 'Trykket stiger.')!.antall).toBe(5);
  });
  test('0,1 M HCl kalles saltsyre i journalen', () => { const l = lagLab(); l.ta('begerglass', 'g', 0); l.gjor({ a: 'tilsett', til: 'g', hva: { sub: 'HCl', M: 0.1, mL: 10 } }); expect(l.w.journal.linjer.at(-1)!.tekst).toMatch(/saltsyre/); });
  test('skrivefeltet skjønner vanlige setninger om lampe og magnesium', () => {
    const les = (t: string) => { const b = benk([]), c = tolkKommando(t, b.k()); return c.slag === 'ukjent' ? c.feil : 'handlinger' in c ? c.handlinger.map((a) => `${a.a} ${'type' in a ? a.type : ''}`.trim()) : []; };
    for (const t of ['få en lampe til å lyse', 'lag en strømkrets med batteri og lampe']) expect(les(t), t).toEqual(['ta-fram batteri', 'ta-fram lyspaere', 'koble', 'koble']);
    for (const t of ['brenn magnesiumbånd med brenner', 'hold magnesiumbåndet i flammen']) expect(les(t), t).toEqual(['ta-fram bunsenbrenner', 'tenn', 'ta-fram digeltang', 'tilsett', 'test']);
  });
  test('enden av magnesiumbåndet er i flammen, ikke tanga', () => {
    const w = new World(), gjor = (x: Action) => w.do(x, { straks: true });
    gjor({ a: 'ta-fram', type: 'bunsenbrenner', id: 'br', at: [0, 0], state: { luft: 0.7, tent: true } }); gjor({ a: 'ta-fram', type: 'digeltang', id: 'tang', at: [-0.2, 0.15], innhold: [{ sub: 'Mg', g: 0.05, form: 'band' }] });
    w.do({ a: 'test', verktoy: 'tang', i: 'br', s: 3 }); w.kjor(1);
    const f = flamme(w, w.krev('br'))!, P = w.worldPose('tang'), e = P.pos.map((x, i) => x - 0.046 * P.opp[i]);
    expect(Math.hypot(e[0] - f.pos[0], e[2] - f.pos[2])).toBeLessThan(0.006); expect(e[1]).toBeGreaterThan(f.pos[1]); expect(e[1]).toBeLessThan(f.pos[1] + f.h * 1.05);
    expect(P.pos[1]).toBeGreaterThan(e[1] + 0.02);
  });
  test('melis er et pulver', () => { expect(tolk('3 ts melis').reagens).toMatchObject({ sub: 'sakkarose', form: 'pulver' }); });
  test('det som løser seg, står under det som reagerer', () => {
    const p = (id: string, kind: string, sist: number) => ({ ev: { id, kind, tekst: '' } as never, forst: 0, sist, ganger: 1 });
    expect(arsakForst([p('stivelse', 'opplosning', 9), p('co2', 'gass', 5)]).map((x) => x.ev.id)).toEqual(['co2', 'stivelse']);
  });
  test('lange stoffnavn deles mellom leddene', () => { expect(delbart('ammoniumhydrogenkarbonat').split('\u00ad')).toEqual(['ammonium', 'hydrogen', 'karbonat']); });
  test('rødvin får ikke fargen sin fra rødkål', () => {
    const l = lagLab(); l.ta('begerglass', 'g', 0, 0, [{ sub: 'rodvin', mL: 50 }]); const a = l.mix('g').analyse(), f = fargekilde(a, l.w.visuell('g'))!;
    expect(hvorforFarge(f, a)).not.toMatch(/rødkål|sukkerkulør/); expect(hvorforFarge(f, a)).toMatch(/antocyan/);
  });
});
