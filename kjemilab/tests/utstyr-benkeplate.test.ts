/** Benkeplata deles i små trekanter uten at flaten eller kartene på den endres. */
import { expect, it } from 'vitest';
import { PlaneGeometry } from 'three';
import { delOpp } from '../src/render/delopp.ts';

it('store trekanter blir små, og alle punkter har samme sted og samme kart som før', () => {
  const g = new PlaneGeometry(2.2, 0.8), d = delOpp(g, 0.16), P = d.attributes.position, U = d.attributes.uv; let areal = 0; const kanter = new Map<string, number>();
  for (let i = 0; i < P.count; i += 3) {
    const q = [0, 1, 2].map((k) => [P.getX(i + k), P.getY(i + k)]); for (let k = 0; k < 3; k++) { const a = q[k], b = q[(k + 1) % 3]; expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeLessThanOrEqual(0.1601); const n = [a, b].map((x) => x.map((v) => v.toFixed(4)).join()).sort().join(';'); kanter.set(n, (kanter.get(n) ?? 0) + 1); }
    areal += ((q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) - (q[2][0] - q[0][0]) * (q[1][1] - q[0][1])) / 2;
  }
  expect(areal).toBeCloseTo(1.76, 4); expect(P.count / 3).toBeLessThan(600);
  for (let i = 0; i < P.count; i++) { expect(U.getX(i)).toBeCloseTo(P.getX(i) / 2.2 + 0.5, 5); expect(U.getY(i)).toBeCloseTo(P.getY(i) / 0.8 + 0.5, 5); }
  for (const [n, k] of kanter) if (k === 1) { const [a, b] = n.split(';').map((x) => x.split(',').map(Number)); expect(Math.abs(Math.abs(a[0]) - 1.1) < 1e-3 && a[0] === b[0] || Math.abs(Math.abs(a[1]) - 0.4) < 1e-3 && a[1] === b[1]).toBe(true); } // bare ytterkanten har én trekant
});
