import { describe, expect, it } from 'vitest';
import { miniDb } from './fixtures/minidb.ts';
import { Mixture } from '../src/chem/mixture.ts';
import type { MixEnv, Reagens } from '../src/chem/types.ts';
import { damptrykk, kokepunkt } from '../src/chem/engine.ts';

const lag = (...r: Reagens[]) => { const m = new Mixture({}, miniDb); for (const q of r) m.add(q); return m; };
const kjor = (m: Mixture, s: number, env: Partial<MixEnv> = {}, dt = 0.1) => { const ev = []; for (let t = 0; t < s - 1e-9; t += dt) ev.push(...m.step(dt, env).events); return ev; };
const ledger = (m: Mixture) => ({ g: m.totalmasse() + m.rt.regnskap.gUt, H: m.entalpi() - m.rt.regnskap.Qinn + m.rt.regnskap.Hut });

describe('tilsetting og volum', () => {
  it('løsning med M gir riktig volum, stoffmengde og konsentrasjon', () => {
    const m = lag({ sub: 'NaCl', M: 0.5, mL: 200 });
    expect(m.volume).toBeCloseTo(200, 6); expect(m.mol('aq:Na+')).toBeCloseTo(0.1, 12); expect(m.conc('aq:Cl-')).toBeCloseTo(0.5, 6);
  });
  it.each([['HCl', 37, 12.0, 1.18], ['H2SO4', 98, 18.4, 1.84], ['HNO3', 65, 14.4, 1.39], ['NH3', 25, 13.4, 0.91], ['NaOH', 50, 19.1, 1.53]])('%s %d %%: konsentrasjon og tetthet som på flaska', (sub, pst, M, rho) => {
    const m = lag({ sub, pst, mL: 100 });
    const ion = { HCl: 'Cl-', H2SO4: 'SO4-2', HNO3: 'NO3-', NH3: 'NH4+', NaOH: 'Na+' }[sub]!;
    expect(m.volume).toBeCloseTo(100, 6);
    expect(Math.abs(m.mol('aq:' + ion) * 10 / M - 1)).toBeLessThan(0.03);
    expect(Math.abs(m.totalmasse() / 100 / rho - 1)).toBeLessThan(0.03);
  });
  it('etanol + vann trekker seg sammen: 50 + 50 mL → ca. 96,5 mL', () => {
    const m = lag({ sub: 'etanol', mL: 50 }, { sub: 'H2O', mL: 50 });
    expect(m.volume).toBeGreaterThan(95.8); expect(m.volume).toBeLessThan(97.3);
  });
  it('dråper, masse, blanding og fast stoff', () => {
    const m = lag({ sub: 'HCl', M: 1, drops: 20 }); expect(m.volume).toBeCloseTo(1, 6);
    const e = lag({ sub: 'eddik', mL: 100 }); expect(e.mol('aq:CH3COO-')).toBeCloseTo((101 * 0.07) / 60.05, 3); expect(e.pH!).toBeGreaterThan(2.2); expect(e.pH!).toBeLessThan(2.6);
    const s = lag({ sub: 'NaCl', g: 5.844 }); expect(s.mol('s:NaCl')).toBeCloseTo(0.1, 4); expect(s.volume).toBe(0); expect(s.pH).toBeNull();
  });
  it('uløselig stoff som løsning gir en forståelig feil', () => { expect(() => lag({ sub: 'Zn', M: 1, mL: 10 })).toThrow(/løses ikke/); });
});

describe('bevaring', () => {
  it('masse og energi over 60 tilfeldige sekvenser av add/merge/take/step', () => {
    let s = 11; const rnd = () => ((s = (s * 48271) % 2147483647) / 2147483647), velg = <T>(a: T[]) => a[Math.floor(rnd() * a.length)];
    const reag: (() => Reagens)[] = [
      () => ({ sub: velg(['HCl', 'NaOH', 'H2SO4', 'NH3', 'CuSO4_5H2O', 'AgNO3', 'BaCl2', 'Na2CO3', 'etansyre', 'KI']), M: 0.05 + 2 * rnd(), mL: 5 + 40 * rnd(), T: 5 + 70 * rnd() }),
      () => ({ sub: velg(['NaCl', 'NaOH', 'KNO3', 'NH4Cl', 'CaCO3', 'Mg', 'Zn', 'I2', 'glukose', 'NaHCO3']), g: 0.05 + 5 * rnd() }),
      () => ({ sub: velg(['H2O', 'etanol', 'heksan', 'etansyre']), mL: 5 + 50 * rnd(), T: 5 + 60 * rnd() }),
      () => ({ sub: 'CO2', mL: 100 * rnd() }), () => ({ sub: 'H2O', g: 20 * rnd(), T: -10, form: 'biter' }),
    ];
    let maksH = 0;
    for (let k = 0; k < 60; k++) {
      const m = new Mixture({}, miniDb); let g = 0, H = 0;
      m.step(0.01, { Cves: 60, capacity: 0.6 });
      const l0 = ledger(m); g += l0.g; H += l0.H;
      const logg: string[] = [];
      for (let j = 0; j < 12; j++) {
        const w = rnd();
        if (w < 0.45) { const r = Mixture.fraReagens(velg(reag)(), miniDb); g += r.totalmasse(); H += r.entalpi(); m.merge(r); logg.push('add'); }
        else if (w < 0.6) {
          const f = velg([undefined, 'topp', 'bunn'] as const), t = m.takeVolume(m.volume * rnd() * 1.1, { fase: f, medFast: velg([undefined, true, false]) });
          g -= t.totalmasse(); H -= t.entalpi(); logg.push('ta ' + f);
        } else if (w < 0.65) { const id = m.state.solids[0]?.sub; if (id) { const t = m.takeSolid(id, rnd()); g -= t.totalmasse(); H -= t.entalpi(); } }
        else { kjor(m, 2, { Cves: 60, capacity: 0.6, UA: 0.3, stir: rnd(), heatW: rnd() < 0.3 ? 200 : 0, opening: rnd() < 0.8 ? 30 : 0, surface: 30 }, 0.2); logg.push('step'); }
        const l = ledger(m);
        expect(Math.abs(l.g - g), `masse ${k}/${j} ${logg}`).toBeLessThan(1e-7 * Math.max(1, g));
        // Energi: 5 J av typisk 10–100 kJ i spill; restfeilen er at likevekten følger T med 0,01 K toleranse
        maksH = Math.max(maksH, Math.abs(l.H - H));
        expect(Math.abs(l.H - H), `energi ${k}/${j} ${logg}`).toBeLessThan(0.03);
        for (const c in m.state.aq) expect(Number.isFinite(m.state.aq[c])).toBe(true);
        expect(m.state.T).toBeGreaterThan(200); expect(m.state.T).toBeLessThan(700);
      }
    }
  });
  it('takeVolume deler homogent, og alt kan tømmes', () => {
    const m = lag({ sub: 'CuSO4_5H2O', M: 0.2, mL: 100 }), t = m.takeVolume(25);
    expect(t.volume).toBeCloseTo(25, 6); expect(t.conc('aq:Cu+2')).toBeCloseTo(m.conc('aq:Cu+2'), 9);
    m.takeVolume(1000); expect(m.isEmpty).toBe(true); expect(m.volume).toBe(0);
  });
});

describe('varme', () => {
  it('nøytralisasjon: −56 kJ/mol ved fortynning, litt mer i 1 M fordi syre og base også fortynnes (CRC)', () => {
    for (const [M, lo, hi] of [[0.1, 55, 57], [1, 56.5, 59]]) {
      const m = lag({ sub: 'HCl', M, mL: 100 }), T0 = m.state.T; m.add({ sub: 'NaOH', M, mL: 100 });
      const q = (m.cp() * (m.state.T - T0)) / 1000 / (0.1 * M);
      expect(q).toBeGreaterThan(lo); expect(q).toBeLessThan(hi);
      if (M === 1) { expect(m.state.T - T0).toBeGreaterThan(6.4); expect(m.state.T - T0).toBeLessThan(7.1); }
    }
  });
  it('fortynning av svovelsyre varmer kraftig, i tråd med Thomsens formel', () => {
    const m = lag({ sub: 'H2O', mL: 90 }); m.add({ sub: 'H2SO4', pst: 98, mL: 10 });
    expect(m.state.T - 293.15).toBeGreaterThan(24); expect(m.state.T - 293.15).toBeLessThan(36);
  });
  it('NaOH(s) er eksoterm og NH4Cl(s) endoterm med riktig ΔT', () => {
    const a = lag({ sub: 'H2O', mL: 100 }, { sub: 'NaOH', g: 4 }); kjor(a, 60, { stir: 1, surface: 0.01, opening: 0.01 });
    expect(a.state.T - 293.15).toBeGreaterThan(9.5); expect(a.state.T - 293.15).toBeLessThan(11);
    const b = lag({ sub: 'H2O', mL: 100 }, { sub: 'NH4Cl', g: 10 }); kjor(b, 60, { stir: 1, surface: 0.01, opening: 0.01 });
    expect(b.mol('s:NH4Cl')).toBeLessThan(1e-6);
    expect(b.state.T - 293.15).toBeLessThan(-5.4); expect(b.state.T - 293.15).toBeGreaterThan(-7.2);
  });
  it('is kjøler vann til 0 °C, og salt senker frysepunktet', () => {
    const m = lag({ sub: 'H2O', mL: 100 }); m.add({ sub: 'H2O', g: 60, form: 'biter', T: -5 }); kjor(m, 300, { stir: 0.8 }, 0.5);
    expect(m.state.T - 273.15).toBeLessThan(0.4); expect(m.state.T - 273.15).toBeGreaterThan(-0.3); expect(m.mol('s:H2O')).toBeGreaterThan(0.5);
    m.add({ sub: 'NaCl', g: 25 }); kjor(m, 300, { stir: 0.8 }, 0.5);
    expect(m.state.T - 273.15).toBeLessThan(-6); expect(m.state.T - 273.15).toBeGreaterThan(-21.5);
  });
});

describe('koking og destillasjon', () => {
  it('vann koker ved 100 °C og blir der', () => {
    const m = lag({ sub: 'H2O', mL: 50, T: 90 }); const ev = kjor(m, 120, { heatW: 300 });
    expect(m.state.T - 273.15).toBeGreaterThan(99.5); expect(m.state.T - 273.15).toBeLessThan(100.6);
    expect(ev.some((e) => e.kind === 'koking')).toBe(true); expect(m.volume).toBeLessThan(43);
    // 300 W i 106 s etter oppvarming: ca. 2,26 kJ/g
    expect(50 * 0.965 - m.totalmasse()).toBeGreaterThan(9); expect(50 * 0.965 - m.totalmasse()).toBeLessThan(15);
  });
  it('saltvann koker høyere', () => { expect(kokepunkt(lag({ sub: 'NaCl', M: 2, mL: 100 }))! - 273.15).toBeGreaterThan(101.5); });
  it('etanol–vann: kokepunkt og damp mot Gmehlings data, og azeotropen', () => {
    const blanding = (x: number) => new Mixture({ T: 298.15, water: 1 - x, aq: { etanol: x } }, miniDb);
    for (const [x, y, t] of [[0.1, 0.4437, 86.6], [0.3, 0.576, 81.7], [0.5, 0.652, 79.8], [0.894, 0.894, 78.15]]) {
      const m = blanding(x), T = kokepunkt(m)!, d = damptrykk(m, T), p = d.reduce((a, q) => a + q.p, 0);
      expect(Math.abs(T - 273.15 - t)).toBeLessThan(0.4); expect(Math.abs(d.find((q) => q.gass === 'etanol')!.p / p - y)).toBeLessThan(0.012);
    }
  });
  it('enkel destillasjon av 12 % etanol gir et destillat med mye høyere etanolinnhold', () => {
    const m = lag({ sub: 'etanol', mL: 24 }, { sub: 'H2O', mL: 176 }), ut: Record<string, number> = {};
    for (let t = 0; t < 1500; t++) { const r = m.step(0.5, { heatW: 150, capacity: 0.25, opening: 1, surface: 30 }); for (const k in r.gasOut) ut[k] = (ut[k] ?? 0) + r.gasOut[k]; if ((ut.etanol ?? 0) * 46.07 + (ut.H2O ?? 0) * 18 > 20) break; }
    const d = Mixture.fraDamp({ etanol: ut.etanol, H2O: ut.H2O }, 20, miniDb), w = (ut.etanol * 46.07) / d.totalmasse();
    expect(w).toBeGreaterThan(0.4); expect(w).toBeLessThan(0.6);
  });
});

describe('titrering', () => {
  const kurve = (syre: Reagens, trinn: number[]) => trinn.map((v) => { const m = lag(syre); m.add({ sub: 'NaOH', M: 0.1, mL: v }); return m.pH!; });
  it('sterk syre – sterk base', () => {
    const p = kurve({ sub: 'HCl', M: 0.1, mL: 25 }, [12.5, 24.9, 25.0, 25.1, 40]);
    expect(p[0]).toBeCloseTo(1.6, 0); expect(p[1]).toBeGreaterThan(3.4); expect(p[1]).toBeLessThan(4); expect(p[2]).toBeCloseTo(7, 0); expect(p[3]).toBeGreaterThan(10); expect(p[4]).toBeGreaterThan(12);
  });
  it('etansyre: pH = pKa ved halvtitrering og basisk ekvivalenspunkt', () => {
    const p = kurve({ sub: 'etansyre', M: 0.1, mL: 25 }, [12.5, 25]);
    expect(p[0]).toBeGreaterThan(4.6); expect(p[0]).toBeLessThan(4.8); expect(p[1]).toBeGreaterThan(8.5); expect(p[1]).toBeLessThan(8.9);
  });
});

describe('grensetilfeller', () => {
  it('tom beholder', () => {
    const m = lag(); expect(m.isEmpty).toBe(true); kjor(m, 1); expect(m.isEmpty).toBe(true);
    const a = m.analyse(); expect(a.pH).toBeNull(); expect(a.vPolar).toBe(0); expect(a.masse).toBeLessThan(0.01);
    const v = m.visual(6); expect(v.lag).toHaveLength(0); expect(v.faste).toHaveLength(0);
  });
  it('bare fast stoff, bare gass, bare heksan', () => {
    const s = lag({ sub: 'NaCl', g: 3 }); kjor(s, 5); expect(s.mol('s:NaCl') * 58.44).toBeCloseTo(3, 3); expect(s.visual(6).faste[0].hvor).toBe('bunn'); expect(s.analyse().masse).toBeCloseTo(3, 2);
    const g = lag({ sub: 'CO2', mL: 200 }); expect(g.isEmpty).toBe(false); kjor(g, 5, { capacity: 0.25 }); expect(g.conc('g:CO2')).toBeGreaterThan(0.5); kjor(g, 3000, { capacity: 0.25 }, 5); expect(g.conc('g:CO2')).toBeLessThan(0.02);
    const h = lag({ sub: 'heksan', mL: 20 }); kjor(h, 5); expect(h.analyse().pH).toBeNull(); expect(h.volume).toBeGreaterThan(19); expect(h.visual(6).lag[0].fase).toBe('upolar'); expect(h.conc('g:heksan')).toBeGreaterThan(0.001);
  });
  it('heksan flyter på vann og trekker jod ut av vannfasen', () => {
    const m = lag({ sub: 'H2O', mL: 50 }, { sub: 'I2', g: 0.01 }); kjor(m, 200, { stir: 1 }, 0.5);
    m.add({ sub: 'heksan', mL: 20 }); expect(m.visual(3).lag.map((l) => l.fase)).toEqual(['polar', 'upolar']);
    kjor(m, 30, { stir: 1 }); expect(m.mol('org:I2') / m.mol('aq:I2')).toBeGreaterThan(50);
    expect(m.takeVolume(45, { fase: 'bunn' }).state.org).toEqual({});
  });
  it('gass i tett sprøyte får ikke luft i seg', () => { const m = lag({ sub: 'CO2', mL: 50 }); kjor(m, 2, { opening: 0, capacity: 0.05 }); expect(m.mol('g:N2')).toBe(0); expect(m.conc('g:CO2')).toBeCloseTo(1.013, 1); });
});
