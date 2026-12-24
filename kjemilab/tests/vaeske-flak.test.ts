/** Krystaller i modellen: det som vokser sakte ut av en varm løsning, blir store krystaller i klar væske. Det som felles når løsningene blandes, er fint pulver. */
import { expect, test } from 'vitest';
import { flate } from '../src/chem/mixture.ts';
import type { Mixture } from '../src/chem/mixture.ts';
import { spredning } from '../src/chem/visual.ts';
import { Runner } from '../src/handbook/runner.ts';
import { FORSOK } from '../src/handbook/index.ts';
import { World } from '../src/lab/world.ts';
import { krystallmengde } from '../src/render/effects/felling.ts';
import { lagLab } from './lab-hjelp.ts';

/** Grumsetheten væska ville hatt om alt av stoffet var et fint bunnfall. */
function somBunnfall(m: Mixture, sub: string): number {
  const L = m.state.solids, lag = L.map((l) => ({ ...l })); for (const l of L) if (l.sub === sub) { l.form = 'bunnfall'; l.area = flate(m.db.info(sub), 'bunnfall', l.mol * m.db.info(sub).M); }
  const t = spredning(m).turb; L.forEach((l, i) => Object.assign(l, lag[i])); return t;
}

test('gyllent regn: gult grums når løsningene blandes, og flak i klar væske når kolben kjøles langsomt', () => {
  const w = new World(), r = new Runner(w), sett: Record<string, { svever: string; flak: boolean; mm?: number; grums: number; for: number }> = {}; r.start(FORSOK.find((x) => x.id === 'gyllent-regn')!, 'demo');
  for (let i = 0; i < 40000 && !r.ferdig && !r.feil; i++) {
    r.kjor(0.25, { budsjettMs: Infinity }); const m = w.objekt('kolbe')?.mix; if (!m) continue; const v = w.visuell('kolbe'), q = v.faste.find((x) => x.sub === 'PbI2' && x.hvor === 'svevende');
    if (q && q.gram > 0.004) sett[`${r.steg + 1}`] = { svever: q.form, flak: !!q.flak, mm: q.mm, grums: v.lag[0].turbiditet, for: somBunnfall(m, 'PbI2') };
  }
  expect(r.feil).toBeFalsy(); expect(sett[3].svever).toBe('bunnfall'); expect(sett[3].grums).toBeCloseTo(sett[3].for, 6); expect(sett[3].grums).toBeGreaterThan(1);
  expect(sett[4].svever).toBe('bunnfall'); expect(sett[5].svever).toBe('krystaller'); expect(sett[5].flak).toBe(true); expect(sett[5].mm).toBeGreaterThan(0.7); expect(sett[5].grums).toBeLessThan(0.2 * sett[5].for);
}, 120000);

test('andre bunnfall røres ikke', () => {
  const l = lagLab(); l.ta('begerglass', 'b', 0, 0, [{ sub: 'AgNO3', M: 0.1, mL: 20 }, { sub: 'NaCl', M: 0.1, mL: 20 }]); l.w.step(1); const f = l.w.visuell('b').faste; expect(f.length).toBeGreaterThan(0); expect(f.every((x) => x.sub !== 'AgCl' || x.form === 'bunnfall')).toBe(true);
  expect(krystallmengde(0.01)).toBeCloseTo(0.08, 6);
});

test('krystallene blir større jo langsommere løsningen kjøles, og små når det røres', () => {
  const korn = (sub: string, g: number, mL: number, T: number, hvor: 'luft' | 'isbad' | 'røring') => {
    const l = lagLab(); l.ta('begerglass', 'b', 0, 0, [{ sub: 'H2O', mL, T }, { sub, g }], { storrelse: '100' }); l.w.step(1); const m = l.mix('b'); m.state.T = T + 273.15;
    for (let i = 0; i < 4000 && m.state.solids.length; i++) { m.state.T = T + 273.15; m.step(0.5, { stir: 1 }); }
    expect(m.state.solids.length, sub).toBe(0);
    const fart = hvor === 'isbad' ? 0.6 : 0.02; for (let t = 0; t < 70; t += 0.5) { m.state.T = T + 273.15; m.step(0.5, {}); } // står i ro først
    for (let t = 0; m.state.T > 293.15 && t < 6000; t += 0.5) { m.state.T -= fart * 0.5; m.step(0.5, { stir: hvor === 'røring' ? 0.8 : 0 }); }
    const f = l.w.visuell('b').faste.filter((x) => x.sub.startsWith(sub.split('_')[0]) && x.form === 'krystaller').sort((a, b) => b.gram - a.gram)[0]; expect(f, `${sub} ${hvor}`).toBeDefined(); return f.mm!;
  };
  for (const [sub, g, mL, T] of [['KNO3', 35, 50, 70], ['CuSO4_5H2O', 35, 50, 80], ['benzosyre', 1.2, 50, 90]] as const) {
    const sakte = korn(sub, g, mL, T, 'luft'), fort = korn(sub, g, mL, T, 'isbad'), rort = korn(sub, g, mL, T, 'røring');
    expect(sakte, sub).toBeGreaterThan(1); expect(fort, sub).toBeLessThan(0.6 * sakte); expect(rort, sub).toBeLessThan(0.6 * sakte); expect(rort).toBeLessThan(0.4);
  }
}, 120000);
