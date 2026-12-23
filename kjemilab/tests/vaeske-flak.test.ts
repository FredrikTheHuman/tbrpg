/** Gullregn: bly(II)jodid som vokser sakte ut av en varm løsning, er blanke flak. Det som felles når løsningene blandes, er fint pulver. */
import { expect, test } from 'vitest';
import { Runner } from '../src/handbook/runner.ts';
import { FORSOK } from '../src/handbook/index.ts';
import { World } from '../src/lab/world.ts';
import { Flak, krystallmengde } from '../src/render/scene/flak.ts';
import { lagLab } from './lab-hjelp.ts';

test('gyllent regn: gult grums når løsningene blandes, og flak i klar væske når kolben kjøles langsomt', () => {
  const w = new World(), r = new Runner(w), f = new Flak(), sett: Record<string, { svever: string; grums: number; for: number }> = {}; r.start(FORSOK.find((x) => x.id === 'gyllent-regn')!, 'demo');
  for (let i = 0; i < 40000 && !r.ferdig && !r.feil; i++) {
    r.kjor(0.25, { budsjettMs: Infinity }); if (!w.objekt('kolbe')?.mix) continue; const v = w.visuell('kolbe'), u = f.syn(v, w.t), q = u.faste.find((x) => x.sub === 'PbI2' && x.hvor === 'svevende');
    if (q && q.gram > 0.004) sett[`${r.steg + 1}`] = { svever: q.form, grums: u.lag[0].turbiditet, for: v.lag[0].turbiditet }; if (!v.faste.length) expect(u).toBe(v);
  }
  expect(r.feil).toBeFalsy(); expect(sett[3].svever).toBe('bunnfall'); expect(sett[3].grums).toBe(sett[3].for); expect(sett[3].grums).toBeGreaterThan(1);
  expect(sett[4].svever).toBe('bunnfall'); expect(sett[5].svever).toBe('krystaller'); expect(sett[5].grums).toBeLessThan(0.2 * sett[5].for);
}, 120000);

test('andre bunnfall røres ikke', () => {
  const l = lagLab(); l.ta('begerglass', 'b', 0, 0, [{ sub: 'AgNO3', M: 0.1, mL: 20 }, { sub: 'NaCl', M: 0.1, mL: 20 }]); l.w.step(1); const v = l.w.visuell('b'); expect(v.faste.length).toBeGreaterThan(0); expect(new Flak().syn(v, l.w.t)).toBe(v);
  expect(krystallmengde('KNO3', 0.01)).toBeCloseTo(0.08, 6);
});
