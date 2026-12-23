/** Smeltet salt tegnes som en klar væske med metallet synlig på bunnen, ikke som pulver. */
import { describe, expect, it } from 'vitest';
import { DataTexture, DataUtils, HalfFloatType, RGBAFormat } from 'three';
import { blandKart } from '../src/render/scene/overgang.ts';
import { medSmelte, varmGassfarge } from '../src/render/scene/smelte.ts';
import { draape } from '../src/render/vessel/faste.ts';
import { profilAv } from '../src/lab/catalog.ts';
import { profileRadius } from '../src/lab/profiles.ts';
import { lagLab } from './lab-hjelp.ts';

describe('smeltet salt', () => {
  it('fast blybromid er fortsatt pulver', () => { const l = lagLab(); l.ta('digel', 'd', 0, 0, [{ sub: 'PbBr2', g: 10 }]); const v = l.w.visuell('d'); expect(medSmelte(v)).toBe(v); });
  it('smeltet blybromid blir et gult væskelag, og blyet ligger igjen som metall', () => {
    const l = lagLab(); l.ta('digel', 'd', 0, 0, [{ sub: 'PbBr2', g: 10 }]); const v = l.w.visuell('d'), f = v.faste[0], bly = { ...f, sub: 'Pb', metallisk: true, gram: 1, volum: 0.09 }, u = medSmelte({ ...v, faste: [{ ...f, smeltet: true }, { ...bly, smeltet: true }] });
    expect(u.lag).toHaveLength(1); expect(u.lag[0].volume).toBeCloseTo(f.volum, 3); expect(u.lag[0].sigma[2]).toBeGreaterThan(5 * u.lag[0].sigma[1]); expect(u.faste.map((x) => x.sub)).toEqual(['Pb']);
  });
  it('bromdamp er brun', () => { const [r, g, b] = varmGassfarge([0, 0.0313, 0.135]); expect(r).toBeGreaterThan(g * 1.4); expect(g).toBeGreaterThan(b * 2); });
});

describe('smeltet metall', () => {
  const p = profilAv({ type: 'digel' } as never)!, maal = (V: number) => { const d = draape(V, p); d.g.computeBoundingBox(); const b = d.g.boundingBox!; return { r: b.max.x, h: b.max.y - b.min.y }; };
  it('små dråper er runde, store er flate, og volumet stemmer', () => {
    const liten = maal(0.004), stor = maal(0.6); expect(liten.h).toBeCloseTo(2 * liten.r, 2); expect(stor.h).toBeLessThan(0.7 * stor.r);
    for (const [V, d] of [[0.004, liten], [0.6, stor]] as const) expect((4 / 3) * Math.PI * d.r ** 2 * (d.h / 2)).toBeCloseTo(V, 3);
  });
  it('dråpen får plass i digelen', () => { const d = maal(4); expect(d.r).toBeLessThanOrEqual(profileRadius(p.inner, p.inner[0][1] + d.h / 2) + 0.05); });
});

describe('omgivelsen mens lyset slukkes', () => {
  const kart = (v: number) => { const n = 64, d = new Uint16Array(n * (n / 2) * 4).fill(DataUtils.toHalfFloat(v)); return new DataTexture(d, n, n / 2, RGBAFormat, HalfFloatType); };
  it('går jevnt fra dagslys til mørke', () => {
    const lys = [0, 0.25, 0.5, 1].map((s) => { const t = blandKart(kart(4), kart(0.01), s, 32), d = t.image.data as unknown as Uint16Array; expect(t.image.width).toBe(32); return DataUtils.fromHalfFloat(d[5 * 4 + 1]); });
    expect(lys[0]).toBeCloseTo(4, 2); expect(lys[1]).toBeCloseTo(3, 1); expect(lys[2]).toBeCloseTo(2, 1); expect(lys[3]).toBeCloseTo(0.01, 3);
  });
});
