import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { World } from '../src/lab/world.ts';
import { moteSky } from '../src/render/scene/moteblanding.ts';
import { Fargeskyer } from '../src/render/vessel/overflate.ts';

const farge = (s: readonly number[]) => s.map((x) => Math.exp(-x));
describe('fargeskyer i mottakerglasset', () => {
  const inn = [1.2, 2.7, 0.7] as const;
  it('blir aldri sterkere farget enn væsken som helles i, uansett hvor lenge det helles', () => {
    const S = new Fargeskyer();
    for (let i = 0; i < 200; i++) { S.legg(new Vector3(0, 3, 0), farge(inn), 1); S.steg(1 / 60, 0.05, 3, 0); for (const q of S.liste) { expect(q.sigma.x).toBeLessThanOrEqual(inn[0] + 1e-6); expect(q.sigma.y).toBeLessThanOrEqual(inn[1] + 1e-6); } }
    expect(S.liste.length).toBeGreaterThan(0);
  });
  it('er synket og borte få sekunder etter at hellingen slutter', () => {
    const S = new Fargeskyer(); S.legg(new Vector3(0, 6, 0), farge(inn), 0.45, 0.35); let t = 0; const y0 = 6;
    while (S.liste.length && t < 20) { S.steg(1 / 30, 0, 3, 0); t += 1 / 30; if (t > 0.5 && t < 0.54) expect(S.liste[0].p.y).toBeLessThan(y0 - 1); }
    expect(t).toBeLessThan(4);
  });
});

describe('skyen der strålen treffer', () => {
  const lag = (...a: { sub: string; M?: number; mL?: number; g?: number }[]) => { const w = new World(); w.do({ a: 'ta-fram', type: 'begerglass', id: 'x', at: [0, 0] }); for (const hva of a) w.do({ a: 'tilsett', til: 'x', hva }, { straks: true }); w.step(0.5); return w.objekt('x')!.mix!; };
  it('forsterker ikke fargen når permanganat bare fortynnes', () => {
    const kilde = lag({ sub: 'KMnO4', M: 0.002, mL: 100 }), sterkest = kilde.visual(1).lag[0].sigma;
    for (const glass of [lag({ sub: 'H2O', mL: 60 }), lag({ sub: 'KMnO4', M: 0.001, mL: 60 })]) {
      const s = moteSky(glass, kilde)!, g = glass.visual(1).lag[0].sigma; expect(s.reaktiv).toBe(false); s.sigma.forEach((x, i) => expect(x + g[i]).toBeLessThanOrEqual(sterkest[i] + 1e-3));
    }
  });
  it('viser fargen som oppstår når lut møter fenolftalein', () => {
    const s = moteSky(lag({ sub: 'H2O', mL: 60 }, { sub: 'fenolftalein', mL: 0.3 }), lag({ sub: 'NaOH', M: 0.5, mL: 50 }))!; expect(s.reaktiv).toBe(true); expect(s.sigma[1]).toBeGreaterThan(0.2);
  });
  it('lager grums av sølvklorid, men ikke av grove krystaller som følger med strålen', () => {
    expect(moteSky(lag({ sub: 'NaCl', M: 0.1, mL: 60 }), lag({ sub: 'AgNO3', M: 0.1, mL: 50 }))!.felling).toBe(true);
    expect(moteSky(lag({ sub: 'H2O', mL: 60 }), lag({ sub: 'H2O', mL: 50 }, { sub: 'CuSO4_5H2O', g: 15 }))!.felling).toBe(false);
  });
});
