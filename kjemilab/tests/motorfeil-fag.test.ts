/**
 * Feilene fagkontrollen av forsøkene fant i strøm, gass og varme. Hver rettelse prøves i nabotilfeller, ikke bare i forsøket der feilen ble sett.
 */
import { describe, expect, it } from 'vitest';
import type { Action } from '../src/lab/types.ts';
import { lagLab, type Lab } from './lab-hjelp.ts';

const S = (l: Lab, id: string) => l.w.objects.get(id)!.state;
/** Ledninger mellom par av kontakter skrevet som 'id.kontakt'. */
const led = (l: Lab, ...p: string[]) => {
  for (let i = 0; i + 1 < p.length; i += 2) { const [fra, kontaktFra] = p[i].split('.'), [til, kontaktTil] = p[i + 1].split('.'); l.gjor({ a: 'koble', fra, til, med: 'ledning', kontaktFra, kontaktTil } as Action); }
};

describe('smeltesikring etter IEC 60127-2, rask type', () => {
  /** Sekunder til sikringen går når strømforsyningen holder strømmen på I, eller Infinity etter `maks` sekunder. */
  const smeltetid = (In: string, I: number, maks: number): number => {
    const l = lagLab(); l.ta('stromforsyning', 's', -0.4, 0, undefined, { state: { U: 12, pa: true, Imaks: I } }); l.ta('sikring', 'f', 0, 0, undefined, { storrelse: In }); l.ta('motstand', 'r', 0.3, 0, undefined, { storrelse: '1' });
    led(l, 's.pluss', 'f.a', 'f.b', 'r.a', 'r.b', 's.minus');
    const dt = maks > 60 ? 0.2 : 0.01; for (let t = 0; t < maks; t += dt) { l.w.step(dt); if (S(l, 'f').rok) return t + dt; }
    return Infinity;
  };
  it('holder ved 1,5 · In, også når den står lenge', () => { for (const [In, I] of [['0.5', 0.75], ['1', 1.5], ['2', 3]] as const) expect(smeltetid(In, I, 120)).toBe(Infinity); });
  it('går i tide ved 2,1, 2,75 og 4 · In', () => {
    for (const [In, i] of [['0.5', 0.5], ['1', 1]] as const) {
      expect(smeltetid(In, 2.1 * i, 1800)).toBeLessThan(1800);
      const t = smeltetid(In, 2.75 * i, 5); expect(t).toBeGreaterThanOrEqual(0.05); expect(t).toBeLessThan(2);
    }
    const t = smeltetid('0.5', 2, 5); expect(t).toBeGreaterThanOrEqual(0.01); expect(t).toBeLessThan(0.3);
  });
  it('multimeteret: 10 A-inngangen tåler et batteri rett over, mA-inngangen gjør ikke det', () => {
    for (const [modus, batteri, rok] of [['A', '1.5', false], ['A', '9', false], ['mA', '1.5', true], ['mA', '9', true]] as const) {
      const l = lagLab(); l.ta('batteri', 'b', -0.2, 0, undefined, { storrelse: batteri }); l.ta('multimeter', 'm', 0.1, 0, undefined, { state: { modus } });
      led(l, 'b.pluss', 'm.pluss', 'm.minus', 'b.minus'); l.w.step(5); expect([modus, batteri, S(l, 'm').rok]).toEqual([modus, batteri, rok]);
    }
  });
});

describe('rør som løftes opp av karet med åpningen ned', () => {
  /** Et rør fylt under vann, med `mL` hydrogen boblet inn. */
  const samlet = (mL: number, type = 'reagensror', storrelse?: string) => {
    const l = lagLab(); l.ta('glasskar', 'k', 0, 0, [{ sub: 'H2O', mL: 2500 }]); l.ta(type, 'r', 0.4, 0, undefined, { storrelse }); l.ta('gummipropp', 'p', 0.5, 0.2);
    l.gjor({ a: 'plasser', id: 'r', i: 'k', slot: 'oppsamling' }); const ut = l.mix('r').takeVolume(mL); l.mix('k').merge(ut); l.mix('r').state.gas.H2 = mL / 24050; l.w.endret('r'); l.w.step(1); return l;
  };
  const luft = (l: Lab) => ((l.mix('r').state.gas.N2 ?? 0) + (l.mix('r').state.gas.O2 ?? 0)) * 24050;
  it('uten propp renner væska tilbake i karet, og like mye luft kommer inn', () => {
    for (const [mL, type, st] of [[5, 'reagensror', undefined], [12, 'reagensror', undefined], [20, 'malesylinder', '50']] as const) {
      const l = samlet(mL, type, st), V = l.mix('r').volume, kar = l.mix('k').volume; expect(V).toBeGreaterThan(3); l.gjor({ a: 'løsne', id: 'r' });
      expect(l.mix('r').volume).toBeLessThan(0.1); expect(l.mix('k').volume - kar).toBeCloseTo(V, 0); expect(luft(l) / V).toBeGreaterThan(0.9); expect(luft(l) / V).toBeLessThan(1.05);
      l.w.step(5); expect(l.mix('r').state.gas.H2 * 24050).toBeCloseTo(mL, 0); // den lette gassen blir i røret
    }
  });
  it('med propp satt i under vann blir både væska og den rene gassen i røret', () => {
    for (const mL of [5, 12]) {
      const l = samlet(mL), V = l.mix('r').volume; l.gjor({ a: 'plasser', id: 'p', i: 'r', slot: 'munn' }); l.gjor({ a: 'løsne', id: 'r' }); l.w.step(5);
      expect(l.mix('r').volume).toBeCloseTo(V, 1); expect(luft(l)).toBeLessThan(0.1); expect(l.w.sol.length).toBe(0);
      l.gjor({ a: 'løsne', id: 'p' }); expect(l.mix('r').volume).toBeLessThan(0.1); expect(luft(l) / V).toBeGreaterThan(0.9); expect(l.w.sol[0].mL).toBeCloseTo(V, 0); // proppen tas ut mens røret holdes opp ned
    }
  });
  it('et rør som er helt fullt av gass, får ikke inn luft', () => { const l = samlet(0.1), V = l.mix('r').volume; const ut = l.mix('r').takeVolume(V); l.mix('k').merge(ut); l.mix('r').state.gas.H2 = V / 24050; l.w.endret('r'); l.gjor({ a: 'løsne', id: 'r' }); expect(luft(l)).toBeLessThan(0.1); });
  it('proppen kan tas ut igjen under vann uten at noe renner ut', () => { const l = samlet(8), V = l.mix('r').volume; l.gjor({ a: 'plasser', id: 'p', i: 'r', slot: 'munn' }); l.gjor({ a: 'løsne', id: 'p' }); l.w.step(2); expect(l.mix('r').volume).toBeCloseTo(V, 0); expect(luft(l)).toBeLessThan(0.2); });
});

describe('U-rør: det som dannes i den ene armen, er ikke i den andre', { timeout: 60000 }, () => {
  const urør = (sub: string, M: number, U: number, sek: number) => {
    const l = lagLab(); l.ta('stativ', 's', 0); l.ta('klemme', 'kl'); l.gjor({ a: 'plasser', id: 'kl', i: 's' }); l.ta('u-ror', 'u', -0.4, 0, [{ sub, M, mL: 70 }]); l.gjor({ a: 'plasser', id: 'u', i: 'kl' });
    for (const [id, slot] of [['a', 'venstre'], ['c', 'hoyre']]) { l.ta('elektrode', id, 0.4, 0.2, undefined, { state: { sub: 'C' } }); l.gjor({ a: 'plasser', id, i: 'u', slot }); }
    l.ta('stromforsyning', 'f', 0.7, -0.2, undefined, { state: { U, Imaks: 1, pa: true } }); led(l, 'f.pluss', 'a.klemme', 'f.minus', 'c.klemme'); for (let t = 0; t < sek; t++) l.w.step(1); return l;
  };
  it('klor, brom og jod fra anoden reduseres ikke ved katoden', () => {
    for (const [sub, anode] of [['NaCl', 'Cl2/Cl-'], ['KBr', 'Br2/Br-'], ['KI', 'I2/I-']]) {
      const l = urør(sub, sub === 'NaCl' ? 3 : 1, 9, 150), e = l.kjemi().filter((x) => x.startsWith('elektrode:')); expect(e, sub).toContain('elektrode:H+/H2:red'); expect(e.some((x) => x.endsWith(':oks') && x.includes(anode.split('/')[0])), `${sub} ${e}`).toBe(true);
      expect(e.filter((x) => x.endsWith(':red') && x !== 'elektrode:H+/H2:red'), sub).toEqual([]);
    }
  });
  it('i ett og samme glass når kloret katoden når det røres', () => {
    const l = lagLab(); l.ta('begerglass', 'b', 0, 0, [{ sub: 'KI', M: 1, mL: 80 }], { storrelse: '100' }); for (const id of ['a', 'c']) { l.ta('elektrode', id, 0.4, 0.2, undefined, { state: { sub: 'C' } }); l.gjor({ a: 'plasser', id, i: 'b' }); }
    l.ta('stromforsyning', 'f', 0.7, -0.2, undefined, { state: { U: 9, Imaks: 1, pa: true } }); led(l, 'f.pluss', 'a.klemme', 'f.minus', 'c.klemme'); for (let t = 0; t < 150; t++) l.w.step(1); expect(l.kjemi().some((x) => /^elektrode:I(2|3-)\/I-:red/.test(x)), l.kjemi().join()).toBe(true);
  });
});
