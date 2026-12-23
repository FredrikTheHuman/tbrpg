/** Utstyret i utstyr-ekstra.glb: at det kan tas fram, settes sammen og betjenes. Kjemien og fysikken bak prøves andre steder. */
import { describe, expect, it } from 'vitest';
import { ANCHORS } from '../src/lab/anchors.ts';
import { brennbart, MAT } from '../src/lab/catalog-ekstra.ts';
import { CATALOG, erBeholder, finnUtstyr, hoydeAv, kapasitet, profilAv, randvolum, rRand, sokUtstyr, utstyr, variant } from '../src/lab/catalog.ts';
import { masse } from '../src/lab/instruments.ts';
import { plantelys, PLANTELAMPE } from '../src/lab/plantelys.ts';
import { finnSpor, mulige } from '../src/lab/placement.ts';
import type { Action } from '../src/lab/types.ts';
import { World } from '../src/lab/world.ts';
import { kapillarprove } from '../src/render/equipment-ekstra.ts';
import { lagLab } from './lab-hjelp.ts';

const NYE = ['smeltepunktapparat', 'kapillarror', 'vannplante', 'foliehylse', 'plantelampe', 'matholder', 'mat', 'dryppebrett', 'metallstrimmel', 'torkeskap', 'eksikkator', 'analysevekt', 'tlckammer'];
const avst = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

describe('ekstrautstyret i katalogen', () => {
  it('har gruppe, bestemt form, mål og beskrivelse på alt', () => {
    for (const id of NYE) { const d = CATALOG.find((x) => x.id === id)!; expect(d, id).toBeTruthy(); expect(d.bestemt, id).toBeTruthy(); expect(d.hoyde, id).toBeGreaterThan(0); expect(d.beskrivelse.length, id).toBeGreaterThan(30); }
  });
  it('finnes med navnene folk leter etter', () => {
    for (const [q, id] of [['hornblad', 'vannplante'], ['vasspest', 'vannplante'], ['peanøtt', 'mat'], ['potetgull', 'mat'], ['varmeskap', 'torkeskap'], ['ekskikator', 'eksikkator'], ['dråpebrett', 'dryppebrett'], ['aluminiumsfolie', 'foliehylse'], ['arbeidslampe', 'plantelampe']]) expect(finnUtstyr(q)?.id, q).toBe(id);
    expect(variant('knekkebrød')).toMatchObject({ type: 'mat', storrelse: 'knekkebrod' }); expect(sokUtstyr('smeltepunkt')[0].id).toBe('smeltepunktapparat');
  });
  it('holder brønnene utenfor lista, men kjenner dem', () => { expect(CATALOG.some((d) => d.id === 'dryppbronn')).toBe(false); expect(utstyr('dryppbronn').navn).toContain('Brønn'); });
});

describe('smeltepunkt', () => {
  it('tar tre kapillarrør og ikke et fjerde', () => {
    const l = lagLab(); l.ta('smeltepunktapparat', 's', 0, 0); for (const i of [1, 2, 3, 4]) l.ta('kapillarror', `k${i}`, 0.2, 0.05 * i);
    for (const i of [1, 2, 3]) l.gjor({ a: 'plasser', id: `k${i}`, i: 's' }); expect(l.w.barn('s').map((b) => b.parent!.slot)).toEqual(['ror1', 'ror2', 'ror3']);
    expect('slot' in finnSpor(l.w, l.w.krev('k4'), l.w.krev('s'))).toBe(false);
    const topp = l.w.verdenspunkt('k2', [0, 0.1, 0]); expect(topp[1]).toBeGreaterThan(ANCHORS.smeltepunktapparat.ror2[1] + 0.09); // stikker opp av blokka
  });
  it('stilles med fart, starttemperatur og startknapp', () => { const l = lagLab(); l.ta('smeltepunktapparat', 's', 0, 0); for (const [felt, verdi] of [['pa', true], ['start', 107], ['fart', '1'], ['kjor', true]] as const) l.gjor({ a: 'sett', id: 's', felt, verdi }); expect(l.w.krev('s').state).toMatchObject({ pa: true, start: 107, fart: '1', kjor: true }); });
  it('viser stoffet fra innholdet, og lar tilstandsfeltene gå foran', () => {
    const l = lagLab(); l.ta('kapillarror', 'k', 0, 0); expect(erBeholder(utstyr('kapillarror'))).toBe(true); expect(kapillarprove(l.w.krev('k').state, l.w.visuell('k'))).toBeNull();
    l.gjor({ a: 'tilsett', til: 'k', hva: { sub: 'benzosyre', g: 0.004 } } as Action); const p = kapillarprove(l.w.krev('k').state, l.w.visuell('k'))!; expect(p.mm).toBeGreaterThan(1.5); expect(p.mm).toBeLessThan(9); expect(p.smelt).toBe(0);
    expect(kapillarprove({ mm: 3, tilstand: 'fuktig', farge: '#ffffff' })).toMatchObject({ mm: 3, fuktig: true, farge: [1, 1, 1] }); expect(kapillarprove({ mm: 3, tilstand: 'smeltet' })).toMatchObject({ smelt: 1, fuktig: false }); expect(kapillarprove({ mm: 3, smelt: 0.5 })).toMatchObject({ smelt: 0.5 });
  });
});

describe('fotosyntese', () => {
  const rigg = () => { const l = lagLab(); l.ta('reagensrorstativ', 'st', 0, 0); l.ta('reagensror', 'r', 0.3, 0, [{ sub: 'H2O', mL: 18 }]); l.gjor({ a: 'plasser', id: 'r', i: 'st' }); l.ta('vannplante', 'p', 0.3, 0.1); l.ta('foliehylse', 'f', 0.3, 0.2); l.ta('plantelampe', 'l', -0.3, 0); return l; };
  it('får planta ned i røret, under vann og med snittflaten opp', () => {
    const l = rigg(); l.gjor({ a: 'plasser', id: 'p', i: 'r' }); expect(l.w.krev('p').parent).toEqual({ id: 'r', slot: 'i' });
    const b = l.w.verdenspunkt('p', ANCHORS.vannplante.boble as [number, number, number]), r = l.w.worldPose('r').pos; expect(b[1]).toBeGreaterThan(r[1] + 0.05); expect(b[1]).toBeLessThan(l.w.niva(l.w.krev('r') as never) + r[1]); expect(Math.hypot(b[0] - r[0], b[2] - r[2])).toBeLessThan(0.004);
  });
  it('kler røret med foliehylsa og tar den av igjen', () => { const l = rigg(); l.gjor({ a: 'plasser', id: 'f', i: 'r' }); expect(l.w.krev('f').parent?.slot).toBe('hylse'); expect(avst(l.w.worldPose('f').pos, l.w.worldPose('r').pos)).toBeLessThan(1e-6); expect(mulige(l.w, 'f').some((m) => m.navn === 'Ta av')).toBe(true); l.gjor({ a: 'løsne', id: 'f' }); expect(l.w.krev('f').parent).toBeUndefined(); });
  it('gir lys som avtar med avstanden, følger dimmeren og stoppes av folien', () => {
    const l = rigg(); expect(plantelys(l.w, 'r')).toBe(0); l.gjor({ a: 'sett', id: 'l', felt: 'pa', verdi: true });
    const ved = (d: number) => { l.w.krev('l').pos = [l.w.worldPose('r').pos[0] - ANCHORS.plantelampe.lys[0] - d, 0, l.w.worldPose('r').pos[2]]; return plantelys(l.w, 'r'); };
    const E20 = ved(0.2), E40 = ved(0.4); expect(E20).toBeGreaterThan(300); expect(E20).toBeLessThan(500); expect(E20 / E40).toBeGreaterThan(2.4); expect(E20 / E40).toBeLessThan(4.2);
    ved(0.2); l.gjor({ a: 'sett', id: 'l', felt: 'lysstyrke', verdi: 0.5 }); expect(plantelys(l.w, 'r') / E20).toBeCloseTo(0.5, 2); l.gjor({ a: 'sett', id: 'l', felt: 'retning', verdi: 'venstre' }); expect(plantelys(l.w, 'r')).toBeLessThan(5);
    l.gjor({ a: 'sett', id: 'l', felt: 'retning', verdi: 'hoyre' }); l.gjor({ a: 'plasser', id: 'f', i: 'r' }); expect(plantelys(l.w, 'r')).toBe(0); expect(PLANTELAMPE.vinkel).toBeGreaterThan(20);
  });
});

describe('energi i mat', () => {
  it('veier biten med det brennbare for seg', () => { const l = lagLab(); for (const [s, m] of Object.entries(MAT)) { l.gjor({ a: 'ta-fram', type: 'mat', id: s, storrelse: s }); expect(masse(l.w, s), s).toBeCloseTo(m.g, 3); expect(l.w.krev(s).state).toMatchObject({ brensel: s, brenselG: brennbart(s), tent: false }); } });
  it('kan tennes uten at labben stopper', () => { const l = lagLab(); l.gjor({ a: 'ta-fram', type: 'mat', id: 'n', storrelse: 'peanott' }); l.ta('matholder', 'h', 0, 0); l.gjor({ a: 'plasser', id: 'n', i: 'h' }); l.ta('lighter', 'l', 0.2, 0); l.gjor({ a: 'tenn', id: 'n', med: 'l' } as Action); l.w.step(20); expect(l.w.krev('n').state.tent).toBe(true); expect(l.w.krev('n').state.brenselG).toBeLessThanOrEqual(brennbart('peanott')); });
  it('settes på nåla, og holderen med maten på står på vekta og under en kolbe', () => {
    const l = lagLab(); l.gjor({ a: 'ta-fram', type: 'cashewnøtt', id: 'n' }); expect(l.w.krev('n')).toMatchObject({ type: 'mat', storrelse: 'cashewnott' }); l.ta('matholder', 'h', 0, 0.1); l.gjor({ a: 'plasser', id: 'n', i: 'h' }); l.ta('vekt', 'v', 0.3, 0);
    l.gjor({ a: 'plasser', id: 'h', i: 'v' }); expect(masse(l.w, 'h')).toBeCloseTo(6.7, 2); l.gjor({ a: 'løsne', id: 'h' });
    l.ta('stativ', 's', -0.3, 0); l.ta('klemme', 'k'); l.gjor({ a: 'plasser', id: 'k', i: 's' }); l.ta('erlenmeyerkolbe', 'e', 0, 0.3, [{ sub: 'H2O', mL: 50 }]); l.gjor({ a: 'plasser', id: 'e', i: 'k' }); l.gjor({ a: 'plasser', id: 'h', i: 'k', slot: 'under' });
    const mat = l.w.worldPose('n').pos, kolbe = l.w.worldPose('e').pos; expect(Math.hypot(mat[0] - kolbe[0], mat[2] - kolbe[2])).toBeLessThan(0.02); expect(kolbe[1] - mat[1]).toBeGreaterThan(0.015); expect(kolbe[1] - mat[1]).toBeLessThan(0.05);
  });
});

describe('dryppebrett', () => {
  const ny = () => { const l = lagLab(); l.ta('dryppebrett', 'b', 0.1, 0.05); return l; };
  it('har 12 brønner med hvert sitt innhold som følger brettet', () => {
    const l = ny(), B = l.w.barn('b'); expect(B.map((x) => x.id)).toEqual(Array.from({ length: 12 }, (_, i) => `b_${i + 1}`)); expect(kapasitet(B[0])).toBe(1); expect(randvolum(B[0])).toBeGreaterThan(1);
    l.gjor({ a: 'tilsett', til: 'b_5', hva: { sub: 'H2O', mL: 0.5 } }); expect(l.w.krev('b_5').mix!.volume).toBeCloseTo(0.5, 2); expect(l.w.krev('b_6').mix!.isEmpty).toBe(true);
    const f = l.w.worldPose('b_5').pos; l.gjor({ a: 'flytt', id: 'b', til: [-0.2, 0.1] }); const e = l.w.worldPose('b_5').pos; expect(e[0] - f[0]).toBeCloseTo(-0.3, 2); expect(e[1]).toBeGreaterThan(0.004);
  });
  it('slipper ikke brønnene ut av brettet, og rydder dem bort sammen med det', () => {
    const l = ny(); for (const a of [{ a: 'løsne', id: 'b_1' }, { a: 'fjern', id: 'b_1' }, { a: 'flytt', id: 'b_1', til: [0, 0] }] as Action[]) expect(l.w.do(a).avbrutt, a.a).toMatch(/sitter fast/); expect(mulige(l.w, 'b_1').some((m) => /Ta ut|Rydd/.test(m.navn))).toBe(false);
    const w = new World(); w.restore(l.w.serialize()); expect(w.barn('b')).toHaveLength(12); l.gjor({ a: 'fjern', id: 'b' }); expect(l.w.objects.size).toBe(0);
  });
});

describe('metallstrimmel, lighter og UV-lampe', () => {
  it('kobles med ledning i begge ender', () => { const l = lagLab(); l.ta('metallstrimmel', 'm', 0, 0); l.ta('batteri', 'b', 0.2, 0); l.gjor({ a: 'koble', fra: 'b', til: 'm', med: 'ledning', kontaktFra: 'pluss', kontaktTil: 'a' }); l.gjor({ a: 'koble', fra: 'b', til: 'm', med: 'ledning', kontaktFra: 'minus', kontaktTil: 'b' }); l.w.step(1); expect(l.w.tubes).toHaveLength(2); l.gjor({ a: 'sett', id: 'm', felt: 'sub', verdi: 'Al' }); expect(l.w.krev('m').state.sub).toBe('Al'); });
  it('leder gass fra lighteren gjennom en slange, uansett hvilken ende man begynner i', () => { for (const [fra, til] of [['l', 'k'], ['k', 'l']]) { const l = lagLab(); l.ta('lighter', 'l', 0, 0); l.ta('glasskar', 'k', 0.3, 0, [{ sub: 'H2O', mL: 1000 }]); l.gjor({ a: 'koble', fra, til, med: 'slange' }); expect(l.w.tubes[0]).toMatchObject({ fra: 'l', til: 'k', med: 'slange' }); l.gjor({ a: 'sett', id: 'l', felt: 'gass', verdi: true }); l.w.step(1); expect(l.w.krev('l').state).toMatchObject({ gass: true, tent: false }); } });
  it('legger TLC-plata flatt under lampa med sjiktet opp', () => { const l = lagLab(); l.ta('uvlampe', 'u', 0, 0); l.ta('tlcplate', 'p', 0.3, 0); l.gjor({ a: 'plasser', id: 'p', i: 'u' }); const n = l.w.verdenspunkt('p', [0, 0, 1]), o = l.w.verdenspunkt('p', [0, 0, 0]); expect(n[1] - o[1]).toBeCloseTo(1, 3); l.gjor({ a: 'sett', id: 'u', felt: 'nm', verdi: '254' }); expect(l.w.krev('u').state.nm).toBe('254'); });
});

describe('tørking, analysevekt og TLC-kammer', () => {
  it('krever åpen dør eller lokket av før noe settes inn', () => {
    const l = lagLab(); l.ta('urglass', 'g', 0.4, 0); l.ta('torkeskap', 't', -0.3, -0.1); l.ta('eksikkator', 'e', 0, 0); l.ta('analysevekt', 'a', 0.3, -0.1); l.ta('tlckammer', 'k', 0.5, 0.1); l.ta('tlcplate', 'p', 0.5, 0.2);
    for (const [i, felt, inne] of [['t', 'dor', true], ['e', 'lokk', false], ['a', 'dor', true]] as const) { expect(l.w.do({ a: 'plasser', id: 'g', i }).avbrutt, i).toMatch(/først/); l.gjor({ a: 'sett', id: i, felt, verdi: inne }); l.gjor({ a: 'plasser', id: 'g', i }); expect(l.w.krev('g').parent!.id).toBe(i); l.gjor({ a: 'løsne', id: 'g' }); }
    expect(l.w.do({ a: 'plasser', id: 'p', i: 'k' }).avbrutt).toMatch(/lokket/); l.gjor({ a: 'sett', id: 'k', felt: 'lokk', verdi: false }); l.gjor({ a: 'plasser', id: 'p', i: 'k' }); const K = l.w.krev('k'); expect(rRand(profilAv(K)!)).toBeGreaterThan(0.022); expect(hoydeAv(K)).toBeGreaterThan(utstyr('tlcplate').hoyde + 0.01);
  });
  it('slipper ingenting ut gjennom en lukket dør eller et lokk, men rydder skapet bort', () => {
    const l = lagLab(); l.ta('urglass', 'g', 0.4, 0); l.ta('torkeskap', 't', -0.3, -0.1); l.ta('eksikkator', 'e', 0, 0); l.ta('analysevekt', 'a', 0.3, -0.1);
    for (const [i, felt, inne] of [['t', 'dor', true], ['e', 'lokk', false], ['a', 'dor', true]] as const) {
      l.gjor({ a: 'sett', id: i, felt, verdi: inne }); l.gjor({ a: 'plasser', id: 'g', i }); l.gjor({ a: 'sett', id: i, felt, verdi: !inne });
      for (const a of [{ a: 'løsne', id: 'g' }, { a: 'flytt', id: 'g', til: [0.6, 0.2] }] as Action[]) expect(l.w.do(a).avbrutt, `${i} ${a.a}`).toMatch(/først/);
      expect(l.w.krev('g').parent!.id).toBe(i); l.gjor({ a: 'fjern', id: i }); expect(l.w.krev('g').parent).toBeUndefined();
    }
  });
  it('har plass til flere skåler på samme hylle, ved siden av hverandre', () => { const l = lagLab(); l.ta('torkeskap', 't', 0, 0, undefined, { state: { dor: true } }); for (const i of [1, 2]) { l.ta('urglass', `u${i}`, 0.4, 0.1 * i); l.gjor({ a: 'plasser', id: `u${i}`, i: 't', slot: 'hylle1' }); } expect(avst(l.w.worldPose('u1').pos, l.w.worldPose('u2').pos)).toBeGreaterThan(0.075); });
});
