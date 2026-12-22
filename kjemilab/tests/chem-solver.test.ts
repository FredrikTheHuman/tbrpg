import { describe, expect, it } from 'vitest';
import fasit from './fixtures/phreeqc.json';
import { miniDb } from './fixtures/minidb.ts';
import { LN10 } from '../src/chem/thermo.ts';

interface Fasit { navn: string; C: number; pCO2: number | null; T: Record<string, number>; h2o: number; faste: string[]; pH: number; I: number; aw: number; SI: Record<string, number>; n: Record<string, number>; CT: number }

export function losSystem(T0: Record<string, number>, C = 25, faste: string[] = [], h2o = 0, kg = 1) {
  const sys = miniDb.system(Object.keys(T0)), T = new Float64Array(sys.nc), temp = C + 273.15;
  for (const k in T0) T[sys.idx.get(k)!] = T0[k];
  const nw = (1000 * kg) / 18.015 + h2o, V = sys.volum(T, nw, temp), L = sys.ny();
  const ff = sys.faste.filter((f) => faste.includes(f.info.s.id)), lk = ff.map((f) => miniDb.lnKs(f.info, temp));
  const ok = sys.los(T, V, nw, temp, L);
  let m: Float64Array = new Float64Array(0);
  if (ff.length) {
    m = sys.metning(T, V, nw, temp, L, ff, lk);
    for (let j = 0; j < ff.length; j++) for (let i = 0; i < sys.nc; i++) T[i] -= m[j] * ff[j].nu[i];
    sys.los(T, V, nw, temp, L);
  }
  return { sys, L, ok, ff, m, lk, pH: -L.x[0] / LN10 };
}

describe('likevektsløser mot PHREEQC', () => {
  for (const f of fasit as unknown as Fasit[]) {
    it(f.navn, () => {
      const T = { ...f.T };
      let h2o = f.h2o;
      if (f.pCO2 !== null) {
        // Åpent system: legg til den CO2-mengden PHREEQC fant, så skal pH bli den samme.
        const d = f.CT + (f.n.CaCO3 ?? 0) - (T['CO3-2'] ?? 0);
        T['CO3-2'] = (T['CO3-2'] ?? 0) + d; T['H+'] = (T['H+'] ?? 0) + 2 * d; h2o -= d;
      }
      const r = losSystem(T, f.C, f.faste, h2o);
      expect(r.L.ok).toBe(true);
      expect(Math.abs(r.pH - f.pH)).toBeLessThan(0.05);
      r.ff.forEach((q, j) => {
        const id = q.info.s.id;
        if (f.SI[id] < -90) return;
        expect(Math.abs((r.sys.lnIAP(q, r.L) - r.lk[j]) / LN10 - f.SI[id])).toBeLessThan(0.1);
        expect(Math.abs(r.m[j] - f.n[id])).toBeLessThan(1e-3);
      });
    });
  }
});

describe('robusthet', () => {
  const M = (T: Record<string, number>, vann: number) => losSystem(T, 25, [], 0, vann / 1000);
  it('18 M svovelsyre, 12 M HCl, 15 M NH3, 19 M NaOH', () => {
    const s = M({ 'H+': 36.8, 'SO4-2': 18.4 }, 37); expect(s.L.ok).toBe(true); expect(s.pH).toBeLessThan(-0.8);
    const h = M({ 'H+': 12, 'Cl-': 12 }, 743); expect(h.L.ok).toBe(true); expect(h.pH).toBeLessThan(-0.8);
    const a = M({ 'NH4+': 15, 'H+': -15 }, 645); expect(a.L.ok).toBe(true); expect(a.pH).toBeGreaterThan(11.8); expect(a.pH).toBeLessThan(12.8);
    const n = losSystem({ 'Na+': 19.06, 'H+': -19.06 }, 25, [], 19.06, 0.76); expect(n.L.ok).toBe(true); expect(n.pH).toBeGreaterThan(14);
  });
  it('sporkomponenter ned til 1e-30 mol', () => {
    const r = losSystem({ 'H+': 0.1, 'Cl-': 0.1, 'Cu+2': 1e-30, 'CO3-2': 1e-30, 'Ag+': 1e-25, 'PO4-3': 1e-20, 'NH4+': 1e-28 });
    expect(r.L.ok).toBe(true);
    expect(r.pH).toBeCloseTo(1.107, 1);
  });
  it('tilfeldige blandinger over mange tierpotenser konvergerer og bevarer masse', () => {
    let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const kat: [string, number][] = [['Na+', 1], ['K+', 1], ['NH4+', 1], ['Ca+2', 2], ['Mg+2', 2], ['Al+3', 3], ['Cu+2', 2], ['Ag+', 1], ['Fe+3', 3]];
    const an: [string, number][] = [['Cl-', 1], ['NO3-', 1], ['SO4-2', 2], ['CO3-2', 2], ['PO4-3', 3], ['CH3COO-', 1], ['SCN-', 1]];
    let maksIter = 0, reserve = 0;
    for (let k = 0; k < 2000; k++) {
      const T: Record<string, number> = {}; let q = 0;
      for (const [c, z] of kat) if (rnd() < 0.4) { T[c] = 10 ** (-9 * rnd() + 0.7); q += z * T[c]; }
      for (const [c, z] of an) if (rnd() < 0.4) { T[c] = 10 ** (-9 * rnd() + 0.7); q -= z * T[c]; }
      T['H+'] = -q;
      const r = losSystem(T, 5 + 90 * rnd());
      expect(r.L.ok, JSON.stringify(T)).toBe(true);
      if (r.L.iter >= 60) reserve++; else maksIter = Math.max(maksIter, r.L.iter);
      for (const c in T) if (c !== 'H+') {
        let sum = 0;
        r.sys.species.forEach((id, i) => { sum += (miniDb.spes.get(id)!.stoich[c] ?? 0) * r.L.n[i]; });
        expect(Math.abs(sum / T[c] - 1), c).toBeLessThan(1e-5);
      }
    }
    console.log('maks iterasjoner', maksIter, 'reserveløser', reserve);
  });
  it('ytelse: 10 komponenter, kald og varm start', () => {
    const T0: Record<string, number> = { 'H+': 0.01, 'Na+': 0.1, 'K+': 0.05, 'NH4+': 0.1, 'Ca+2': 0.01, 'Cu+2': 0.02, 'Cl-': 0.2, 'NO3-': 0.06, 'SO4-2': 0.02, 'CO3-2': 0.01, 'CH3COO-': 0.03 };
    const sys = miniDb.system(Object.keys(T0)), T = new Float64Array(sys.nc);
    for (const k in T0) T[sys.idx.get(k)!] = T0[k];
    const V = sys.volum(T, 55.5, 298.15);
    for (let k = 0; k < 500; k++) sys.los(T, V, 55.5, 298.15, sys.ny());
    // Beste av 20 partier, så målingen ikke avhenger av hva annet maskinen gjør
    const beste = (f: (k: number) => void) => { let b = Infinity; for (let p = 0; p < 20; p++) { const t = performance.now(); for (let k = 0; k < 40; k++) f(k); b = Math.min(b, (performance.now() - t) / 40); } return b; };
    let L = sys.ny();
    const kald = beste(() => { L = sys.ny(); sys.los(T, V, 55.5, 298.15, L); }), ik = L.iter;
    const varm = beste((k) => { T[1] = 0.1 + 1e-4 * (k % 7); T[0] = 0.01 * (1 + 0.01 * (k % 5)); sys.los(T, V, 55.5, 298.15, L); });
    console.log(`løser: kald ${(kald * 1000).toFixed(0)} µs (${ik} iter), varm ${(varm * 1000).toFixed(0)} µs`);
    expect(kald).toBeLessThan(0.3); expect(varm).toBeLessThan(0.3);
  });
});
