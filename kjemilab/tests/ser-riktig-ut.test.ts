/** Det eleven ser, skal ligne på det som skjer i virkeligheten: karbonsøylen, skum, sølvsalter i lys, væskenivået og varmt glass. */
import { describe, expect, it } from 'vitest';
import type { Reagens } from '../src/chem/types.ts';
import { avles } from '../src/lab/instruments.ts';
import { lagvis } from '../src/chem/nivaa.ts';
import { randvolum } from '../src/lab/catalog.ts';
import { InstancedMesh, Matrix4, Vector3 } from 'three';
import { cylinder, beaker, profileRadius, testTube } from '../src/lab/profiles.ts';
import { FasteStoffer } from '../src/render/vessel/faste.ts';
import { lagLab, type Lab } from './lab-hjelp.ts';

const beger = (innhold: Reagens[], type = 'begerglass', storrelse = '250') => { const l = lagLab(); l.ta(type, 'b', 0, 0, undefined, { storrelse }); for (const hva of innhold) l.gjor({ a: 'tilsett', til: 'b', hva }); return l; };
const lyshet = (c: readonly number[]) => (c[0] + c[1] + c[2]) / 3;
const vis = (l: Lab) => l.w.visuell('b');
/** Skummet over tid: det meste, og det som er igjen til slutt, mL. */
const skum = (l: Lab, s: number) => { let maks = 0; for (let i = 0; i < s * 10; i++) { l.w.step(0.1); maks = Math.max(maks, l.mix('b').rt.skum); } return { maks, igjen: l.mix('b').rt.skum }; };

describe('sukker i konsentrert svovelsyre', () => {
  it('blir gult, brunt og svart før karbonsøylen vokser opp av glasset, uten hvitt skum', () => {
    const l = beger([{ sub: 'sakkarose', g: 20 }, { sub: 'H2SO4', mL: 20 }], 'begerglass', '100'); let farget = 0, vekst = 0, hvitt = 0, skummet = 0;
    for (let t = 0; t < 130; t += 0.5) {
      l.w.step(0.5); const v = vis(l), lag = v.lag[0], C = v.faste.find((f) => f.sub === 'C');
      if (!farget && lag && lag.sigma[2] > 1) { farget = t; expect(lag.sigma[2], 'gult tar blått lys først').toBeGreaterThan(2 * lag.sigma[0]); }
      if (!vekst && (C?.volum ?? 0) > 60) vekst = t;
      skummet = Math.max(skummet, v.skum.mL); if (lyshet(v.skum.farge) > 0.25) hvitt = Math.max(hvitt, v.skum.mL);
    }
    const C = vis(l).faste.find((f) => f.sub === 'C')!;
    expect(farget).toBeLessThan(10); expect(vekst).toBeGreaterThan(20); expect(vekst).toBeLessThan(120);
    expect(C.gram).toBeGreaterThan(7); expect(C.gram).toBeLessThan(8.5); // 20 g sukker har 8,4 g karbon
    expect(C.soyle).toBeTruthy(); expect(C.volum).toBeGreaterThan(130); expect(lyshet(C.farge)).toBeLessThan(0.05);
    expect(hvitt).toBeLessThan(0.5); expect(skummet, 'litt svart skum før massen eser').toBeLessThan(12); expect(l.T('b')).toBeLessThan(330);
  });
  it('blir ingen søyle når syra er fortynnet', () => {
    const l = beger([{ sub: 'sakkarose', g: 20 }, { sub: 'H2SO4', M: 2, mL: 20 }], 'begerglass', '100'); l.w.step(120);
    expect(l.mix('b').mol('s:C')).toBeLessThan(1e-4); expect(vis(l).faste.some((f) => f.soyle)).toBe(false);
  });
});

describe('skum', () => {
  it('varer bare når det er såpe eller protein i væska', () => {
    const bart = skum(beger([{ sub: 'H2O2', mL: 10, pst: 10 }, { sub: 'MnO2', g: 0.5 }], 'reagensror', '16x160'), 60);
    expect(bart.maks).toBeLessThan(15); expect(bart.igjen).toBeLessThan(0.5);
    const hydrogen = skum(beger([{ sub: 'HCl', M: 2, mL: 20 }, { sub: 'Mg', g: 0.3 }]), 40); expect(hydrogen.maks).toBeLessThan(10); expect(hydrogen.igjen).toBeLessThan(0.5);
    const eddik: Reagens[] = [{ sub: 'eddik', mL: 50 }], natron: Reagens = { sub: 'NaHCO3', g: 5 };
    const uten = skum(beger([...eddik, natron]), 110), med = skum(beger([...eddik, { sub: 'oppvaskmiddel', mL: 2 }, natron]), 40);
    expect(uten.maks).toBeGreaterThan(20); expect(uten.igjen).toBeLessThan(2); expect(med.maks).toBeGreaterThan(5 * uten.maks); expect(med.igjen).toBeGreaterThan(300);
  });
  it('bruser kraftig i en svart oppslemming med brunstein', () => {
    const l = beger([{ sub: 'H2O2', mL: 10, pst: 10 }, { sub: 'MnO2', g: 0.5 }], 'reagensror', '16x160'); l.w.step(3); const v = vis(l);
    expect(v.bobler.rate).toBeGreaterThan(5); expect(v.lag[0].turbiditet).toBeGreaterThan(1); expect(lyshet(v.lag[0].spredfarge)).toBeLessThan(0.1);
  });
});

describe('sølvsalter i lys', () => {
  const salt = (x: string, s: string) => { const l = beger([{ sub: 'AgNO3', M: 0.1, mL: 5 }, { sub: x, M: 0.1, mL: 10 }], 'begerglass', '50'); const lys: number[] = []; for (const t of [10, 290, 300]) { l.w.step(t); lys.push(lyshet(vis(l).faste.find((f) => f.sub === s && f.hvor === 'bunn')!.farge)); } return { l, lys }; };
  it('gjør bunnfallet mørkere, og teksten kommer ikke før det synes', () => {
    const cl = salt('NaCl', 'AgCl'), br = salt('KBr', 'AgBr'), i = salt('KI', 'AgI');
    expect(cl.lys[0]).toBeGreaterThan(0.6); expect(cl.lys[2]).toBeLessThan(0.7 * cl.lys[0]); expect(br.lys[2] / br.lys[0]).toBeLessThan(cl.lys[2] / cl.lys[0]); expect(i.lys[2] / i.lys[0]).toBeGreaterThan(cl.lys[2] / cl.lys[0]); // bromid er mest lysfølsomt
    const f = vis(cl.l).faste.find((q) => q.sub === 'AgCl' && q.hvor === 'bunn')!.farge; expect(f[2]).toBeGreaterThan(f[1]); // gråfiolett
    const sagt = cl.l.w.journal.linjer.find((q) => /gråfiolett/.test(q.tekst))!; expect(sagt.t).toBeGreaterThan(60);
  }, 120_000);
});

describe('væskenivået', () => {
  const syl = (H: Reagens[]) => { const l = beger(H, 'malesylinder', '100'); l.w.step(3); return l; }, les = (l: Lab) => avles(l.w, l.w.krev('b'))!.verdi!;
  it('stiger med det ekte volumet av det som senkes ned', () => {
    expect(les(syl([{ sub: 'H2O', mL: 50 }, { sub: 'Al', g: 27 }]))).toBeCloseTo(60, 0); // 27 g / 2,70 g/mL
    expect(les(syl([{ sub: 'H2O', mL: 50 }, { sub: 'kaalblad', g: 50 }]))).toBeGreaterThan(90);
    const is = syl([{ sub: 'H2O', mL: 50, T: 0 }, { sub: 'H2O', g: 20, form: 'biter', T: 0 }]); expect(les(is)).toBeGreaterThan(68.5); expect(les(is)).toBeLessThan(71.5); // isen fortrenger sin egen vekt
  });
  it('fyller hulrommene i en haug først', () => {
    const l = syl([{ sub: 'SiO2', g: 30 }, { sub: 'H2O', mL: 5 }]), V = 30 / 2.65; expect(les(l)).toBeGreaterThan(8); expect(les(l)).toBeLessThan(2 * V);
    l.gjor({ a: 'tilsett', til: 'b', hva: { sub: 'H2O', mL: 25 } }); l.w.step(3); expect(les(l)).toBeCloseTo(30 + V, 0);
  });
  it('gjør ikke hopp når det kommer bunnfall', () => {
    const l = syl([{ sub: 'CuSO4', M: 0.5, mL: 20 }]); l.gjor({ a: 'tilsett', til: 'b', hva: { sub: 'NaOH', M: 1, mL: 20 } }); const o = l.w.krev('b'); let forrige = l.w.nivamL(o);
    for (let i = 0; i < 600; i++) { l.w.step(0.1); const q = l.w.nivamL(o); expect(Math.abs(q - forrige)).toBeLessThan(0.3); forrige = q; }
    expect(forrige).toBeGreaterThan(39.5); expect(forrige).toBeLessThan(42);
  });
  it('er det samme i tegningen som i avlesingen, og lar glasset renne over', () => {
    const l = syl([{ sub: 'H2O', mL: 50 }, { sub: 'Fe', g: 78.7 }]); expect(lagvis(vis(l)).reduce((a, [mL]) => a + mL, 0)).toBeCloseTo(l.w.nivamL(l.w.krev('b')), 1);
    const full = beger([], 'begerglass', '50'), sol = () => full.w.sol.reduce((a, s) => a + s.mL, 0); full.gjor({ a: 'tilsett', til: 'b', hva: { sub: 'H2O', mL: Math.floor(randvolum(full.w.krev('b'))) - 8 } }); const for_ = sol(); full.gjor({ a: 'tilsett', til: 'b', hva: { sub: 'Al', g: 54 } }); full.w.step(3); expect(sol() - for_).toBeGreaterThan(8);
  });
});

describe('faste stykker i et trangt glass', () => {
  it.each([['målesylinder', cylinder(100)], ['reagensrør', testTube()], ['begerglass', beaker(100)]] as const)('stikker ikke gjennom veggen: %s', (_, p) => {
    const [bunn, topp] = [p.inner[0][1], p.inner[p.inner.length - 1][1]], v = new Vector3(), M = new Matrix4();
    for (const [sub, form, gram, tett] of [['Al', 'plate', 54, 2.7], ['Al', 'plate', 5, 2.7], ['Cu', 'strimmel', 10, 8.96], ['Fe', 'spiker', 12, 7.87], ['kaalblad', 'biter', p.capacity > 60 ? 40 : 3, 0.95]] as const) {
      const f = new FasteStoffer(p); let mest = 0;
      f.update([{ sub, form, farge: [0.5, 0.5, 0.5], metallisk: sub !== 'kaalblad', gram, volum: gram / tett / 0.65, hvor: 'bunn' }], () => 5, 0, 0.05, 0);
      f.group.traverse((o) => { if (!(o instanceof InstancedMesh)) return; const a = o.geometry.attributes.position; for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, M); for (let k = 0; k < a.count; k++) { v.fromBufferAttribute(a as never, k).applyMatrix4(M).multiplyScalar(100); if (v.y < topp && v.y > bunn + 0.4) mest = Math.max(mest, Math.hypot(v.x, v.z) - profileRadius(p.inner, v.y)); } } });
      expect(mest, `${sub} ${form} ${gram} g`).toBeLessThan(0.1); // cm. Glasset er rundt 1 mm tykt
    }
  });
});

describe('et tomt reagensrør i flammen', () => {
  const varmt = (storrelse: string) => {
    const l = lagLab(); l.ta('stativ', 's', 0); l.ta('klemme', 'kl'); l.gjor({ a: 'plasser', id: 'kl', i: 's' }); l.ta('reagensror', 'b', undefined, 0, undefined, { storrelse }); l.gjor({ a: 'plasser', id: 'b', i: 'kl' });
    l.ta('bunsenbrenner', 'f'); l.gjor({ a: 'plasser', id: 'f', i: 'kl', slot: 'under' }); l.gjor({ a: 'tenn', id: 'f' }); l.w.step(60); l.gjor({ a: 'slukk', id: 'f' }); l.w.step(4); return l;
  };
  const vann = (l: Lab, s: number) => { l.gjor({ a: 'tilsett', til: 'b', hva: { sub: 'H2O', mL: 5 } }); l.w.step(s); };
  it('blir varmt, sier fra, og varmer vannet som helles i', () => {
    const l = varmt('16x160'); expect(l.w.rt('b').Tvegg!).toBeGreaterThan(573); expect(l.meldinger().some((m) => /over 200 °C/.test(m))).toBe(true);
    vann(l, 3); expect(l.T('b')).toBeGreaterThan(55); expect(l.T('b')).toBeLessThan(101); expect(l.w.krev('b').state.sprukket).toBeFalsy(); expect(l.mix('b').volume).toBeGreaterThan(4);
  });
  it('av vanlig glass sprekker og lekker, men tåler det når det har kjølt seg', () => {
    const l = varmt('16x160-vanlig'); vann(l, 5); expect(l.w.krev('b').state.sprukket).toBe(true); expect(l.meldinger().some((m) => /sprakk/.test(m))).toBe(true); expect(l.mix('b').volume).toBeLessThan(0.1); expect(l.w.sol.length).toBeGreaterThan(0);
    const k = varmt('16x160-vanlig'); k.w.step(400); vann(k, 5); expect(k.w.krev('b').state.sprukket).toBeFalsy(); expect(k.T('b')).toBeLessThan(30);
  });
});
