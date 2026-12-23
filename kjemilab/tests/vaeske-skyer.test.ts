import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { Fargeskyer } from '../src/render/vessel/overflate.ts';

const farge = (s: readonly number[]) => s.map((x) => Math.exp(-x));
describe('fargeskyer i mottakerglasset', () => {
  const inn = [1.2, 2.7, 0.7] as const, null3 = { x: 0, y: 0, z: 0 };
  it('blir aldri sterkere farget enn væsken som helles i, uansett hvor lenge det helles', () => {
    const S = new Fargeskyer();
    for (let i = 0; i < 200; i++) { S.legg(new Vector3(0, 3, 0), farge(inn), 1); S.steg(1 / 60, 0.05, 3, 0); for (const q of S.liste) { expect(q.sigma.x).toBeLessThanOrEqual(inn[0] + 1e-6); expect(q.sigma.y).toBeLessThanOrEqual(inn[1] + 1e-6); } }
    expect(S.liste.length).toBeGreaterThan(0);
  });
  it('synes ikke når det helles samme væske i samme væske, men synes i vann', () => {
    const S = new Fargeskyer(), ut = new Vector3(); S.legg(new Vector3(0, 3, 0), farge(inn), 1);
    expect(S.tillegg(S.liste[0], { x: 1.2, y: 2.7, z: 0.7 }, ut).length()).toBeLessThan(1e-6);
    expect(S.tillegg(S.liste[0], null3, ut).y).toBeCloseTo(2.7, 3);
  });
  it('er synket og borte få sekunder etter at hellingen slutter', () => {
    const S = new Fargeskyer(); S.legg(new Vector3(0, 6, 0), farge(inn), 0.45, 0.35); let t = 0; const y0 = 6;
    while (S.liste.length && t < 20) { S.steg(1 / 30, 0, 3, 0); t += 1 / 30; if (t > 0.5 && t < 0.54) expect(S.liste[0].p.y).toBeLessThan(y0 - 1); }
    expect(t).toBeLessThan(4);
  });
});
