/** Påvisninger og reaksjoner fra skolen med reagensene i flere-reagenser.ts: de skal slå ut for riktig stoff, og ikke for det som ligner. */
import { describe, expect, it } from 'vitest';
import { kar } from './virkelig-hjelp.ts';

const varm = { Tamb: 369, UA: 30 };
const skjer = (id: string, sek: number, env: object, ...q: string[]) => kar(...q).ga(sek, env, 0.5).ev.some((e) => e.id.startsWith(id));

describe('påvisninger', () => {
  it('Schiffs reagens blir rødfiolett av aldehyd, ikke av keton', () => {
    expect(skjer('schiff', 60, {}, '3 mL Schiffs reagens', '0,2 mL etanal')).toBe(true); expect(skjer('schiff', 60, {}, '3 mL Schiffs reagens', '0,2 mL aceton')).toBe(false);
  });
  it('Barfoeds reagens skiller monosakkarider fra disakkarider', () => {
    expect(skjer('barfoed', 180, varm, '5 mL Barfoeds reagens', '0,1 g glukose')).toBe(true); expect(skjer('barfoed', 120, varm, '5 mL Barfoeds reagens', '0,1 g laktose')).toBe(false);
  });
  it('Lucas reagens gir utslag med en gang for tertiær alkohol, og ikke for primær', () => {
    expect(skjer('lucas', 60, {}, '5 mL Lucas reagens', '0,5 mL tert-butanol')).toBe(true); expect(skjer('lucas', 300, {}, '5 mL Lucas reagens', '0,5 mL propan-1-ol')).toBe(false);
  });
  it('DCPIP avfarges av vitamin C', () => {
    const k = kar('2 mL DCPIP').ga(1), for0 = k.farge(1).metning; expect(k.til('0,005 g askorbinsyre').ga(20).farge(1).metning).toBeLessThan(for0 / 3);
  });
  it('ninhydrin blir blåfiolett av leucin og gult av prolin', () => {
    const f = (a: string) => kar('5 mL vann', '2 mL ninhydrinløsning', `0,01 g ${a}`).ga(300, { Tamb: 369, UA: 5 }, 0.5).farge(0.2).hue ?? -1, leucin = f('leucin'), prolin = f('prolin');
    expect(leucin > 215 && leucin < 320, `${leucin}`).toBe(true); expect(prolin > 30 && prolin < 75, `${prolin}`).toBe(true);
  });
});

describe('andre skolereaksjoner', () => {
  it('pepsin virker bare i sur løsning', () => {
    const rest = (...q: string[]) => { const k = kar('10 mL pepsinløsning', ...q); k.m.add({ sub: 'protein_koagulert', g: 0.2 }); return k.ga(600, { Tamb: 311, UA: 30 }, 0.5).g('protein_koagulert'); };
    expect(rest('0,5 mL 1 M saltsyre')).toBeLessThan(0.8 * rest());
  });
  it('butansyre og etanol gir en ester som lukter ananas', () => { expect(skjer('forestring', 600, { Tamb: 343, UA: 30 }, '5 mL butansyre', '5 mL etanol', '0,5 mL konsentrert svovelsyre')).toBe(true); });
  it('litiumhydrid gir hydrogen med vann', () => { expect(kar('50 mL vann', '0,1 g litiumhydrid').ga(20).ut.H2 ?? 0).toBeGreaterThan(0.005); });
});
