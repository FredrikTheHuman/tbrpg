/** Det hvite arket: det skal aldri være i veien, og krysset på det skal bli borte når løsningen over blir grumsete. */
import { describe, expect, it } from 'vitest';
import { FORSOK } from '../src/handbook/index.ts';
import { ARK } from '../src/lab/catalog-fag.ts';
import { finnUtstyr, modellAv, sokUtstyr } from '../src/lab/catalog.ts';
import { oppfylt } from '../src/lab/conditions.ts';
import { kryssISikte, kryssKontrast, MINSTE_KONTRAST } from '../src/lab/ark.ts';
import { kolliderer, mulige } from '../src/lab/placement.ts';
import type { Cond } from '../src/lab/types.ts';
import { finnUtstyrITekst } from '../src/ui/finn.ts';
import { tolkKommando } from '../src/ui/kommandotolk.ts';
import { harTegning } from '../src/ui/tegninger.ts';
import { lagLab, type Lab } from './lab-hjelp.ts';
import { benk, kort, START } from './ui-fraser-hjelp.ts';

const synlig = (obj: string): Cond => ({ t: 'kryss', obj, synlig: true }), borte = (obj: string): Cond => ({ t: 'kryss', obj, synlig: false });
const sted = (l: Lab, id: string) => l.w.worldPose(id).pos;

describe('arket i utstyrsskapet', () => {
  it('har to utgaver, tegning og egen modell', () => {
    const d = finnUtstyr('ark')!; expect(d.storrelser!.map((s) => s.id)).toEqual(['blankt', 'kryss']); expect(d.standard).toBe('blankt'); expect(d.bestemt).toBe('arket');
    expect(harTegning('ark')).toBe(true); expect(modellAv({ type: 'ark', storrelse: 'kryss' } as never)).toBe('ark'); expect(ARK.topp).toBeLessThan(0.0004); // skyggen under glass ligger 0,4 mm over benken
  });
  it.each([['papir', 'ark', 'blankt'], ['hvitt papir', 'ark', 'blankt'], ['et hvitt ark', 'ark', 'blankt'], ['A4-ark', 'ark', 'blankt'], ['ark med kryss', 'ark', 'kryss'], ['hvitt ark med kryss', 'ark', 'kryss'], ['kryssark', 'ark', 'kryss'],
    ['filterpapir', 'trakt'], ['pH-papir', 'phpapir'], ['universalindikatorpapir', 'phpapir'], ['kromatografipapir', 'kromatografipapir'], ['lakmuspapir', 'lakmuspapir']])('«%s» er %s %s', (tekst, id, storrelse?: string) => {
    const t = finnUtstyrITekst(tekst)!; expect(t.def.id).toBe(id); if (storrelse) expect(t.storrelse ?? 'blankt').toBe(storrelse);
  });
  it('kommer først i søket på papir, men ikke foran filterpapiret', () => { expect(sokUtstyr('papir')[0].id).toBe('ark'); expect(sokUtstyr('filterpapir').map((d) => d.id)).not.toContain('ark'); });
  it.each([['ta fram et ark med kryss', 'fram ark kryss'], ['legg et hvitt ark under kolben', 'fram ark + ark1 i kolbe1'], ['sett begeret på et hvitt ark', 'fram ark + beger1 i ark1']])('skrivefeltet: «%s»', (tekst, svar) => {
    const b = benk(START), c = tolkKommando(tekst, b.k()); expect(kort(c)).toBe(svar); for (const a of 'handlinger' in c ? c.handlinger : []) expect(b.w.do(a, { straks: true }).avbrutt, JSON.stringify(a)).toBeUndefined();
    if (/under|på/.test(tekst)) { const g = b.w.worldPose(tekst.includes('kolben') ? 'kolbe1' : 'beger1').pos, q = b.w.worldPose('ark1').pos; expect(Math.hypot(g[0] - q[0], g[2] - q[2])).toBeLessThan(0.02); }
  });
  it('finner arket som alt ligger på benken', () => { const b = benk([...START, { a: 'ta-fram', type: 'ark', id: 'ark1', storrelse: 'kryss', at: [0.4, 0.1] }]); for (const [t, s] of [['legg arket under kolben', 'ark1 i kolbe1'], ['sett kolben på arket', 'kolbe1 i ark1'], ['fjern arket', 'fjern ark1']]) expect(kort(tolkKommando(t, b.k()))).toBe(s); });
});

describe('arket er ikke i veien', () => {
  it('tar imot flere glass, skåler og stativer uten å løfte dem', () => {
    const l = lagLab(); l.ta('ark', 'a', 0, 0); l.ta('petriskal', 's1', -0.052, 0); l.ta('petriskal', 's2', 0.052, 0); l.ta('ark', 'b', 0.4, 0); l.ta('reagensrorstativ', 'rs', 0.4, 0); l.ta('ark', 'c', -0.4, 0); l.ta('stativ', 'st', -0.4, 0);
    for (const [id, x] of [['s1', -0.052], ['s2', 0.052], ['rs', 0.4], ['st', -0.4]] as const) { expect(sted(l, id)[0], id).toBeCloseTo(x, 6); expect(sted(l, id)[1], id).toBe(0); expect(l.w.objekt(id)!.parent, id).toBeFalsy(); }
    for (const id of ['a', 'b', 'c', 's1', 's2', 'rs', 'st']) { const o = l.w.objekt(id)!; expect(kolliderer(l.w, o, sted(l, id)[0], sted(l, id)[2]), id).toBe(false); }
  });
  it('kan ikke ligge oppå et annet ark, og et nytt ark finner en ledig plass', () => {
    const l = lagLab(); l.ta('ark', 'a', 0, 0); l.ta('begerglass', 'g', 0.3, 0.1); l.ta('ark', 'b'); expect(kolliderer(l.w, l.w.objekt('b')!, 0.05, 0.02)).toBe(true); expect(kolliderer(l.w, l.w.objekt('b')!, 0.3, 0.1)).toBe(false); // under glasset er det plass
    const [x, , z] = sted(l, 'b'); expect(Math.abs(x) >= ARK.b || Math.abs(z) >= ARK.d).toBe(true); expect(Math.abs(x - 0.3) >= ARK.b / 2 || Math.abs(z - 0.1) >= ARK.d / 2).toBe(true);
  });
  it('glasset settes midt på arket og tas av igjen', () => {
    const l = lagLab(); l.ta('ark', 'a', 0, 0); l.ta('erlenmeyerkolbe', 'k', 0.4, 0.1); expect(mulige(l.w, 'k', 'a').map((m) => m.navn).join()).toContain('på arket');
    l.gjor({ a: 'plasser', id: 'k', i: 'a' }); expect(sted(l, 'k')[0]).toBeCloseTo(0, 3); expect(sted(l, 'k')[1]).toBe(0); expect(l.w.objekt('k')!.parent).toBeFalsy();
    l.gjor({ a: 'flytt', id: 'k', til: [0.4, 0.1] }); expect(sted(l, 'k')[0]).toBeCloseTo(0.4, 3); expect(sted(l, 'a')[0]).toBe(0);
    l.gjor({ a: 'plasser', id: 'a', i: 'k' }); expect(sted(l, 'a')[0]).toBeCloseTo(0.4, 3); expect(sted(l, 'k')[0]).toBeCloseTo(0.4, 3);
    l.gjor({ a: 'flytt', id: 'a', til: [0, 0] }); expect(sted(l, 'k')[0]).toBeCloseTo(0.4, 3); // glasset blir stående når arket dras bort
  });
  it('ligger på fotplata når kolben står under en byrette, og følger stativet', () => {
    const l = lagLab(); l.ta('stativ', 's', 0, 0); l.ta('byretteklemme', 'kl'); l.gjor({ a: 'plasser', id: 'kl', i: 's' }); l.ta('byrette', 'by'); l.gjor({ a: 'plasser', id: 'by', i: 'kl' }); l.ta('erlenmeyerkolbe', 'k', 0.5, 0); l.ta('ark', 'a', -0.5, 0, undefined, { storrelse: 'kryss' });
    l.gjor({ a: 'plasser', id: 'a', i: 's' }); expect(l.w.objekt('a')!.parent).toMatchObject({ id: 's', slot: 'ark' }); l.gjor({ a: 'plasser', id: 'k', i: 'by' });
    const under = () => { const k = sted(l, 'k'), a = sted(l, 'a'); expect(k[1]).toBeCloseTo(a[1], 3); expect(Math.abs(k[0] - a[0])).toBeLessThan(ARK.d / 2 - 0.03); expect(Math.abs(k[2] - a[2])).toBeLessThan(ARK.b / 2 - 0.03); };
    under(); l.gjor({ a: 'flytt', id: 's', til: [0.1, 0.1] }); under(); l.gjor({ a: 'løsne', id: 'a', til: [-0.5, 0] }); expect(l.w.objekt('a')!.parent).toBeFalsy(); expect(sted(l, 'a')[1]).toBe(0);
  });
});

describe('krysset under glasset', () => {
  const paaKryss = (innhold: Parameters<Lab['ta']>[4], type = 'erlenmeyerkolbe', storrelse = '100') => { const l = lagLab(); l.ta('ark', 'a', 0, 0, undefined, { storrelse: 'kryss' }); l.ta(type, 'k', 0, 0, innhold, { storrelse }); return l; };
  it('er skarpt gjennom vann og en klar, farget løsning', () => {
    expect(kryssISikte(paaKryss([{ sub: 'H2O', mL: 55 }]).w, 'k')).toBeGreaterThan(0.85); const l = paaKryss([{ sub: 'CuSO4_5H2O', M: 0.1, mL: 50 }], 'begerglass'); expect(kryssISikte(l.w, 'k')).toBeGreaterThan(0.6); expect(oppfylt(l.w, synlig('k'))).toBe(true); expect(oppfylt(l.w, borte('k'))).toBe(false);
  });
  it('er verken synlig eller borte når det ikke ligger noe kryss der', () => {
    const l = lagLab(); l.ta('ark', 'a', 0, 0); l.ta('erlenmeyerkolbe', 'k', 0, 0, [{ sub: 'melk', mL: 50 }]); l.ta('ark', 'b', 0.4, 0, undefined, { storrelse: 'kryss' });
    expect(kryssISikte(l.w, 'k')).toBeNull(); expect(oppfylt(l.w, synlig('k'))).toBe(false); expect(oppfylt(l.w, borte('k'))).toBe(false); l.gjor({ a: 'flytt', id: 'k', til: [0.4, 0] }); expect(oppfylt(l.w, borte('k'))).toBe(true);
  });
  it('blir svakere jo dypere og mer grumsete løsningen er', () => {
    const lag = (turbiditet: number) => ({ volume: 50, sigma: [0, 0, 0], spredfarge: [0.95, 0.95, 0.9], turbiditet, emisjon: [0, 0, 0], n: 1.33, visk: 1 }) as never;
    const k = (t: number, cm: number, slam = 0) => kryssKontrast([{ l: lag(t), cm }], slam); expect(k(0, 2)).toBeGreaterThan(k(0.5, 2)); expect(k(0.5, 2)).toBeGreaterThan(k(0.5, 4)); expect(k(3, 2)).toBeLessThan(MINSTE_KONTRAST); expect(k(0, 2, 0.05)).toBeLessThan(MINSTE_KONTRAST);
  });
  it('forsvinner gradvis når svovel felles, og fem ganger så sent med en femdel tiosulfat', () => {
    const tid = (mL: number) => {
      const l = paaKryss([{ sub: 'Na2S2O3_5H2O', M: 0.2, mL }, ...(mL < 50 ? [{ sub: 'H2O', mL: 50 - mL }] : [])]); l.gjor({ a: 'tilsett', til: 'k', hva: { sub: 'HCl', M: 2, mL: 5 } });
      const t0 = l.w.t, foer = kryssISikte(l.w, 'k')!; expect(foer).toBeGreaterThan(0.8); l.gjor({ a: 'vent', s: mL === 50 ? 15 : 60 }); const midt = kryssISikte(l.w, 'k')!; expect(midt).toBeLessThan(foer * 0.8); expect(midt).toBeGreaterThan(MINSTE_KONTRAST);
      l.gjor({ a: 'vent', til: borte('k'), maks: 400 }); return l.w.t - t0;
    };
    const t50 = tid(50), t10 = tid(10); expect(t50).toBeGreaterThan(24); expect(t50).toBeLessThan(36); expect(t10 / t50).toBeGreaterThan(3.8); expect(t10 / t50).toBeLessThan(5.2);
  });
});

describe('arket i håndboka', () => {
  it('står i utstyrslista når teksten ber om det, og ligger framme', () => {
    const med = FORSOK.filter((f) => f.utstyr.some((u) => u.type === 'ark')).map((f) => f.id);
    for (const f of FORSOK) if (/hvitt? ark|hvite arket|på arket/i.test(JSON.stringify(f.steg.map((s) => [s.tekst, s.tips])))) expect(med, f.id).toContain(f.id);
    expect(med).toEqual(expect.arrayContaining(['reaksjonsfart-tiosulfat', 'temperatur-reaksjonsfart', 'korrosjon', 'titrering-sterk-syre', 'eddiksyre-i-eddik'])); for (const f of FORSOK) expect(f.utstyr.map((u) => u.navn).join(), f.id).not.toMatch(/også.*(?:ark|tusj)/i);
  });
});
