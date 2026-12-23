/** Regningen bak grafene i journalen. */
import { describe, expect, it } from 'vitest';
import { ekvivalens, rettLinje } from '../src/ui/graf.ts';
import { motMaling, motVolum } from '../src/ui/journal.ts';
import type { Serie } from '../src/lab/types.ts';

const serie = (t: number[], v: number[], navn = 'U', enhet = 'V'): Serie => ({ navn, enhet, t, v });
describe('grafer', () => {
  it('finner linja gjennom punktene', () => { const l = rettLinje([0, 1, 2, 3], [1, 3, 5, 7])!; expect(l.a).toBeCloseTo(2, 9); expect(l.b).toBeCloseTo(1, 9); expect(rettLinje([1], [1])).toBeNull(); expect(rettLinje([2, 2], [1, 3])).toBeNull(); });
  it('spenning mot strøm gir motstanden', () => { const t = Array.from({ length: 40 }, (_, i) => i), I = t.map((i) => Math.floor(i / 8) * 0.01), p = motMaling(serie(t, I.map((x) => x * 100)), serie(t, I, 'I', 'A')); expect(p.x.every((v, i) => !i || v >= p.x[i - 1])).toBe(true); expect(rettLinje(p.x, p.y)!.a).toBeCloseTo(100, 3); });
  it('serier som ikke overlapper i tid gir ingen punkter', () => { expect(motMaling(serie([0, 1], [1, 2]), serie([], [])).x).toEqual([]); });
  it('titrerkurven får ekvivalenspunktet der den er brattest', () => { const x = Array.from({ length: 201 }, (_, i) => i / 10), y = x.map((v) => 7 + 5 * Math.tanh((v - 12.3) * 2)); expect(ekvivalens(x, y)!.x).toBeCloseTo(12.3, 1); const p = motVolum(serie(x, y), serie(x, x)); expect(ekvivalens(p.x, p.y)!.x).toBeCloseTo(12.3, 1); });
});
