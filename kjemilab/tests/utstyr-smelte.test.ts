/** Smeltet salt tegnes som en klar væske med metallet synlig på bunnen, ikke som pulver. */
import { describe, expect, it } from 'vitest';
import { DataTexture, DataUtils, HalfFloatType, RGBAFormat } from 'three';
import { blandKart } from '../src/render/scene/overgang.ts';
import { medSmelte, varmGassfarge } from '../src/render/scene/smelte.ts';
import { lagLab } from './lab-hjelp.ts';

describe('smeltet salt', () => {
  it('fast blybromid er fortsatt pulver', () => { const l = lagLab(); l.ta('digel', 'd', 0, 0, [{ sub: 'PbBr2', g: 10 }]); const v = l.w.visuell('d'); expect(medSmelte(v)).toBe(v); });
  it('smeltet blybromid blir et gult væskelag, og blyet ligger igjen som metall', () => {
    const l = lagLab(); l.ta('digel', 'd', 0, 0, [{ sub: 'PbBr2', g: 10 }]); const v = l.w.visuell('d'), f = v.faste[0], bly = { ...f, sub: 'Pb', metallisk: true, gram: 1, volum: 0.09 }, u = medSmelte({ ...v, faste: [{ ...f, smeltet: true }, { ...bly, smeltet: true }] });
    expect(u.lag).toHaveLength(1); expect(u.lag[0].volume).toBeCloseTo(f.volum, 3); expect(u.lag[0].sigma[2]).toBeGreaterThan(5 * u.lag[0].sigma[1]); expect(u.faste.map((x) => x.sub)).toEqual(['Pb']);
  });
  it('bromdamp er brun', () => { const [r, g, b] = varmGassfarge([0, 0.0313, 0.135]); expect(r).toBeGreaterThan(g * 1.4); expect(g).toBeGreaterThan(b * 2); });
});

describe('omgivelsen mens lyset slukkes', () => {
  const kart = (v: number) => { const n = 64, d = new Uint16Array(n * (n / 2) * 4).fill(DataUtils.toHalfFloat(v)); return new DataTexture(d, n, n / 2, RGBAFormat, HalfFloatType); };
  it('går jevnt fra dagslys til mørke', () => {
    const lys = [0, 0.25, 0.5, 1].map((s) => { const t = blandKart(kart(4), kart(0.01), s, 32), d = t.image.data as unknown as Uint16Array; expect(t.image.width).toBe(32); return DataUtils.fromHalfFloat(d[5 * 4 + 1]); });
    expect(lys[0]).toBeCloseTo(4, 2); expect(lys[1]).toBeCloseTo(3, 1); expect(lys[2]).toBeCloseTo(2, 1); expect(lys[3]).toBeCloseTo(0.01, 3);
  });
});
