/** Kontroll av de uorganiske dataene: balanser, navn, termokjemi mot CRC, løselighet, farger og sikkerhet. */
import { describe, expect, it } from 'vitest';
import type { Band, GHS, Substance } from '../src/chem/types.ts';
import { COMPONENTS_UORGANISK, HENRY } from '../src/chem/data/components.ts';
import { COMPONENTS_ORGANISK } from '../src/chem/data/components-organisk.ts';
import { AQ_SPECIES_UORGANISK } from '../src/chem/data/aqspecies.ts';
import { AQ_SPECIES_ORGANISK } from '../src/chem/data/aqspecies-organisk.ts';
import { UORGANISKE } from '../src/chem/data/substances/uorganisk.ts';
import { ORGANISKE } from '../src/chem/data/substances/organisk.ts';
import { Mixture } from '../src/chem/mixture.ts';
import { absorbanceSpectrum, hexToLinear, linearToSrgb, transmittedRGB } from '../src/chem/spectra.ts';

const komp = new Map([...COMPONENTS_UORGANISK, ...COMPONENTS_ORGANISK].map((c) => [c.id, c]));
const stoff = new Map(UORGANISKE.map((s) => [s.id, s]));
const spec = new Map(AQ_SPECIES_UORGANISK.map((s) => [s.id, s]));
const st = (id: string): Substance => { const s = stoff.get(id); if (!s) throw new Error(`mangler ${id}`); return s; };

// ------------------------------------------------------------------ liten formeltolk, uavhengig av src/chem/formula.ts
type Sum = Record<string, number>;
const LIGAND: Record<string, string> = { EDTA: 'C10H12N2O8', sitrat: 'C6H5O7', tartrat: 'C4H4O6', askorbat: 'C6H7O6', salisylat: 'C7H4O3', fenolat: 'C6H5O', glysinat: 'C2H4NO2' };
function atomer(formel: string): Sum {
  const ut: Sum = {};
  for (const ledd of formel.split(/[·_]/)) {
    const m = /^(\d+(?:\.\d+)?)(?=[A-Z([])/.exec(ledd), k = m ? Number(m[1]) : 1;
    let s = (m ? ledd.slice(m[1].length) : ledd).replace(/\[/g, '(').replace(/\]/g, ')');
    for (const l in LIGAND) s = s.replaceAll(l, `(${LIGAND[l]})`);
    const stabel: Sum[] = [{}];
    const re = /([A-Z][a-z]?)(\d*)|(\()|\)(\d*)/y;
    while (re.lastIndex < s.length) {
      const fra = re.lastIndex, t = re.exec(s);
      if (!t) throw new Error(`kan ikke tolke «${formel}» ved tegn ${fra}`);
      const topp = stabel[stabel.length - 1];
      if (t[1]) topp[t[1]] = (topp[t[1]] ?? 0) + Number(t[2] || 1);
      else if (t[3]) stabel.push({});
      else { const g = stabel.pop()!, n = Number(t[4] || 1), u = stabel[stabel.length - 1]; for (const e in g) u[e] = (u[e] ?? 0) + n * g[e]; }
    }
    expect(stabel.length, formel).toBe(1);
    for (const e in stabel[0]) ut[e] = (ut[e] ?? 0) + k * stabel[0][e];
  }
  return ut;
}
/** Deler «Fe(CN)6-3» i formel og ladning. */
function ion(id: string): { a: Sum; z: number } {
  const m = /^(.*?)(?:([+-])(\d*))?$/.exec(id)!;
  return { a: atomer(m[1]), z: m[2] ? (m[2] === '+' ? 1 : -1) * Number(m[3] || 1) : 0 };
}
function summer(stoich: Record<string, number>, h2o = 0): { a: Sum; z: number } {
  const a: Sum = { H: 2 * h2o, O: h2o }; let z = 0;
  for (const c in stoich) {
    const k = komp.get(c); if (!k) throw new Error(`ukjent komponent ${c}`);
    const x = atomer(k.formula); z += stoich[c] * k.charge;
    for (const e in x) a[e] = (a[e] ?? 0) + stoich[c] * x[e];
  }
  return { a, z };
}
function likt(a: Sum, b: Sum, hva: string) { for (const e of new Set([...Object.keys(a), ...Object.keys(b)])) expect(Math.abs((a[e] ?? 0) - (b[e] ?? 0)), `${hva}: ${e}`).toBeLessThan(1e-9); }
const M = (() => {
  const m: Sum = { H: 1.008, Li: 6.94, B: 10.81, C: 12.011, N: 14.007, O: 15.999, F: 18.998, Na: 22.99, Mg: 24.305, Al: 26.982, P: 30.974, S: 32.06, Cl: 35.45, K: 39.098, Ca: 40.078, Cr: 51.996, Mn: 54.938, Fe: 55.845, Co: 58.933, Ni: 58.693, Cu: 63.546, Zn: 65.38, Br: 79.904, Sr: 87.62, Ag: 107.868, I: 126.904, Ba: 137.327, Pb: 207.2 };
  return (f: string) => { const a = atomer(f); let s = 0; for (const e in a) { if (!(e in m)) throw new Error('M ' + e); s += a[e] * m[e]; } return s; };
})();

describe('balanser og referanser', () => {
  it('formeltolken gjør det den skal', () => {
    expect(atomer('K4[Fe(CN)6]·3H2O')).toEqual({ K: 4, Fe: 1, C: 6, N: 6, H: 6, O: 3 });
    expect(atomer('CaSO4·0.5H2O')).toEqual({ Ca: 1, S: 1, O: 4.5, H: 1 });
    expect(ion('Bi6O4(OH)4+6')).toEqual({ a: { Bi: 6, O: 8, H: 4 }, z: 6 });
  });
  it('id-en til hver komponent stemmer med formel og ladning', () => {
    for (const c of COMPONENTS_UORGANISK) { const i = ion(c.id); likt(i.a, atomer(c.formula), c.id); expect(i.z, c.id).toBe(c.charge); }
  });
  it.each(AQ_SPECIES_UORGANISK.map((s) => [s.id, s] as const))('%s: masse og ladning balanserer', (id, s) => {
    const h = summer(s.stoich, s.h2o), v = ion(id); likt(v.a, h.a, id); expect(v.z, id).toBe(h.z);
  });
  it.each(UORGANISKE.filter((s) => s.aq).map((s) => [s.id, s] as const))('%s: oppløsningen balanserer', (id, s) => {
    const h = summer(s.aq!.stoich, s.aq!.h2o); likt(atomer(s.formula), h.a, id); expect(h.z, id).toBe(0);
    expect(atomer(id), id).toEqual(atomer(s.formula));
  });
  it('id-er er unike, også mot de organiske dataene', () => {
    const dub = (x: string[]) => x.filter((v, i) => x.indexOf(v) !== i);
    expect(dub([...UORGANISKE, ...ORGANISKE].map((s) => s.id))).toEqual([]);
    expect(dub([...COMPONENTS_UORGANISK, ...COMPONENTS_ORGANISK, ...AQ_SPECIES_UORGANISK, ...AQ_SPECIES_ORGANISK].map((s) => s.id))).toEqual([]);
  });
  it('ingen navn, trivialnavn eller synonymer peker på to stoffer', () => {
    const eier = new Map<string, string>(), feil: string[] = [];
    for (const s of UORGANISKE) for (const n of [s.navn, ...s.trivial, ...s.synonymer]) {
      const k = n.toLowerCase(), e = eier.get(k); if (e && e !== s.id) feil.push(`${n}: ${e}, ${s.id}`); eier.set(k, s.id);
    }
    expect(feil).toEqual([]);
  });
  it('minst 170 faste stoffer har oppløsningsdata', () => { expect(UORGANISKE.filter((s) => s.fase === 's' && s.aq).length).toBeGreaterThanOrEqual(170); });
  it('hver oppløsning har enten logK, løselighetskurve eller fri løselighet', () => {
    for (const s of UORGANISKE) if (s.aq && s.fase === 's') expect([s.aq.logK !== undefined, !!s.aq.s, !!s.aq.fri].filter(Boolean).length, s.id).toBe(1);
  });
  it('Henry-dataene peker på gasser og species som finnes, med dH lik Hf(aq) − Hf(g)', () => {
    for (const id in HENRY) {
      const h = HENRY[id]; expect(stoff.has(id), id).toBe(true); expect(spec.has(h.species) || komp.has(h.species), id).toBe(true); expect(h.KH, id).toBeGreaterThan(0);
      const k = komp.get(h.species), g = st(id);
      if (k && g.fase === 'g') expect(Math.abs(k.Hf! - g.Hf! - h.dH), id).toBeLessThan(1);
    }
  });
});

// ------------------------------------------------------------------ termokjemi
/** Gf(aq) og Gf for faste stoffer fra CRC Handbook, kJ/mol. */
const GF_ION: Record<string, number> = {
  'H+': 0, 'Na+': -261.9, 'K+': -283.3, 'Mg+2': -454.8, 'Ca+2': -553.6, 'Sr+2': -559.5, 'Ba+2': -560.8, 'Al+3': -485.0, 'Zn+2': -147.1, 'Cd+2': -77.6, 'Hg+2': 164.4, 'Hg2+2': 153.5,
  'Pb+2': -24.4, 'Sn+2': -27.2, 'Bi+3': 82.8, 'Ag+': 77.1, 'Cu+': 50.0, 'Cu+2': 65.5, 'Fe+2': -78.9, 'Co+2': -54.4, 'Ni+2': -45.6, 'Mn+2': -228.1, 'CrO4-2': -727.8, 'F-': -278.8, 'Cl-': -131.2,
  'Br-': -104.0, 'I-': -51.6, 'IO3-': -128.0, 'S-2': 85.8, 'SO4-2': -744.5, 'PO4-3': -1018.7, 'CO3-2': -527.8, 'CN-': 172.4, 'C2O4-2': -673.9, 'SiO3-2': -939.4, 'VO2+': -587.0,
};
const GF_FAST: Record<string, number> = {
  MgO: -569.3, CaO: -603.3, BaO: -520.3, Al2O3: -1582.3, SiO2: -856.3, SnO: -251.9, PbO: -188.9, ZnO: -320.5, CdO: -228.7, HgO: -58.5, CuO: -129.7, Cu2O: -146.0, Ag2O: -11.2, CoO: -214.2, NiO: -211.7, MnO: -362.9,
  V2O5: -1419.5, 'Mg(OH)2': -833.5, 'Ca(OH)2': -897.5, 'Al(OH)3': -1138.0, 'Zn(OH)2': -553.5, 'Ni(OH)2': -447.2, 'Co(OH)2': -454.3, 'Mn(OH)2': -615.0, 'Sn(OH)2': -491.6, 'Cd(OH)2': -473.6,
  CuCl: -119.9, PbCl2: -314.1, Hg2Cl2: -210.7, AgCl: -109.8, BiOCl: -322.1, CuBr: -100.8, PbBr2: -261.9, AgBr: -96.9, HgI2: -101.7, PbI2: -173.6, AgI: -66.2, CuI: -69.5, BiI3: -175.3,
  CaF2: -1175.6, SrF2: -1164.8, BaF2: -1156.8, CaSO4: -1322.0, CaSO4_2H2O: -1797.3, SrSO4: -1340.9, BaSO4: -1362.2, PbSO4: -813.0, Ag2SO4: -618.4, CaCO3: -1129.1, 'CaMg(CO3)2': -2161.7,
  SrCO3: -1140.1, BaCO3: -1134.4, ZnCO3: -731.5, FeCO3: -666.7, MnCO3: -816.7, CdCO3: -669.4, PbCO3: -625.5, 'Cu2(OH)2CO3': -900.4, Ag2CO3: -436.8, CaHPO4_2H2O: -2154.6, AlPO4: -1617.9,
  CuS: -53.6, Cu2S: -86.2, Ag2S: -40.7, HgS: -50.6, Bi2S3: -140.6, Ag2CrO4: -641.8, AgIO3: -93.7, AgCN: 156.9, PbC2O4: -750.1,
};
// Med vilje utenfor lista: Fe(OH)3, FeOOH, Fe2O3, Cu(OH)2, Cr(OH)3, FeS, ZnS, CdS, PbS, MnS, NiS, SnS (nyfelt form er mer løselig enn mineralet), Fe(II) og Fe(III)
// (eldre Gf i CRC), MgCO3, Ca3(PO4)2, apatitt, MgF2, PbF2 og silikatene (NIST 46 og CRC er uenige; NIST 46 er brukt).
describe('termokjemi', () => {
  it.each(Object.keys(GF_FAST))('%s: logK stemmer med ΔG fra CRC innen 1 enhet', (id) => {
    const a = st(id).aq!; let dG = -GF_FAST[id] - 237.13 * (a.h2o ?? 0);
    for (const c in a.stoich) { expect(GF_ION[c], c).toBeDefined(); dG += a.stoich[c] * GF_ION[c]; }
    expect(Math.abs(-dG / 5.708 - a.logK!)).toBeLessThan(0.95);
  });
  it.each([
    ['NaCl', 3.9, 0.5], ['KCl', 17.2, 0.7], ['KNO3', 34.9, 0.7], ['NH4NO3', 25.7, 0.7], ['NH4Cl', 14.8, 0.7], ['NaOH', -44.5, 1], ['KOH', -57.6, 1], ['CaCl2', -81.8, 1.5], ['Na2CO3', -26.7, 1.5], ['CuSO4', -73, 3],
    ['CuSO4_5H2O', 6, 3], ['LiCl', -37, 1.5], ['KI', 20.3, 1], ['NaHCO3', 18.7, 2], ['Na2S2O3_5H2O', 46, 3], ['AgNO3', 22.6, 1.5], ['Ca(OH)2', -17.9, 2], ['KMnO4', 43.6, 2],
  ])('oppløsningsvarmen til %s er %d kJ/mol', (id, ref, tol) => {
    const s = st(id), a = s.aq!; let H = -s.Hf! - 285.83 * (a.h2o ?? 0);
    // Stoffene er skrevet i komponenter. For baser kommer OH⁻ = H2O − H⁺ i tillegg (55,8 kJ/mol), for natron HCO3⁻.
    for (const c in a.stoich) H += a.stoich[c] * komp.get(c)!.Hf!;
    if ((a.stoich['H+'] ?? 0) < 0) H += -a.stoich['H+'] * 55.8;
    if (id === 'NaHCO3') H += spec.get('HCO3-')!.dH!;
    expect(Math.abs(H - ref), `${H.toFixed(1)}`).toBeLessThan(tol);
  });
  it('alle species og stoffer har varmedata: Hf eller dH', () => {
    for (const c of COMPONENTS_UORGANISK) expect(c.Hf, c.id).toBeTypeOf('number');
    const uten = UORGANISKE.filter((s) => s.Hf === undefined && s.aq?.dH === undefined).map((s) => s.id);
    expect(uten).toEqual([]);
  });
  it('grunnstoffer har Hf = 0 i standardtilstanden', () => { for (const id of ['Na', 'Mg', 'Zn', 'Fe', 'Cu', 'Ag', 'Pb', 'Sn', 'S', 'C', 'I2', 'Br2', 'H2', 'O2', 'N2', 'Cl2', 'Hg']) expect(st(id).Hf, id).toBe(0); });
  it.each([['2 Mg + O2', { Mg: -2, O2: -1, MgO: 2 }, -1203], ['termitt', { Al: -2, Fe2O3: -1, Al2O3: 1, Fe: 2 }, -851.5], ['Fe + S', { Fe: -1, S: -1, FeS: 1 }, -100], ['kalkbrenning', { CaCO3: -1, CaO: 1, CO2: 1 }, 178], ['Haber', { N2: -1, H2: -3, NH3: 2 }, -91.8], ['knallgass', { H2: -2, O2: -1, H2O: 2 }, -571.7]] as [string, Record<string, number>, number][])('%s: ΔH = %o', (_n, r, ref) => {
    let H = 0; for (const id in r) H += r[id] * st(id).Hf!; expect(Math.abs(H - ref)).toBeLessThan(Math.abs(ref) * 0.02 + 1);
  });
});

// ------------------------------------------------------------------ løselighet
/** g vannfritt salt per 100 g vann, regnet tilbake fra kurven (som er gram hydrat per 100 g tilsatt vann). */
function vannfri(id: string, T: number): number {
  const s = st(id), k = s.aq!.s!; let i = 0; while (i < k.length - 2 && k[i + 1][0] < T) i++;
  const [a, b] = [k[i], k[i + 1]], g = a[1] + ((b[1] - a[1]) * (T - a[0])) / (b[0] - a[0]);
  const w = (18.015 * Number(/·([\d.]*)H2O/.exec(s.formula)?.[1] ?? 0)) / M(s.formula); return (100 * g * (1 - w)) / (100 + g * w);
}
describe('løselighet', () => {
  it.each([
    ['NaCl', 20, 35.9], ['NaCl', 100, 39.2], ['KCl', 20, 34.2], ['KNO3', 0, 13.3], ['KNO3', 20, 31.6], ['KNO3', 60, 109], ['NH4Cl', 20, 37.2], ['NH4NO3', 20, 190], ['CuSO4_5H2O', 20, 20.3], ['CuSO4_5H2O', 80, 55], ['Na2CO3_10H2O', 20, 21.5],
    ['NaHCO3', 20, 9.6], ['KMnO4', 20, 6.3], ['K2Cr2O7', 20, 12.3], ['Pb(NO3)2', 20, 54], ['AgNO3', 20, 216], ['BaCl2_2H2O', 20, 35.8], ['MgSO4_7H2O', 20, 33.7], ['ZnSO4_7H2O', 20, 53.8], ['KClO3', 20, 7.3],
    ['KAl(SO4)2_12H2O', 20, 5.9], ['Na2SO4_10H2O', 20, 19.5], ['KI', 20, 144], ['NaOH', 20, 109], ['Li2CO3', 20, 1.33], ['H3BO3', 20, 4.7], ['CoCl2_6H2O', 20, 52.9], ['Na2S2O3_5H2O', 20, 70], ['Ba(OH)2_8H2O', 20, 3.9],
  ])('%s ved %d °C: %d g vannfritt per 100 g vann', (id, T, ref) => { const v = vannfri(id, T); expect(Math.abs(v / ref - 1), v.toFixed(2)).toBeLessThan(0.06); });
  it('kurvene er sortert etter temperatur og positive', () => {
    for (const s of UORGANISKE) if (s.aq?.s) for (let i = 0; i < s.aq.s.length; i++) { expect(s.aq.s[i][1], s.id).toBeGreaterThan(0); if (i) expect(s.aq.s[i][0], s.id).toBeGreaterThan(s.aq.s[i - 1][0]); }
  });
  it('gips dannes av brent gips, og hydratene har mest krystallvann ved romtemperatur', () => {
    expect(st('CaSO4_0.5H2O').aq!.logK!).toBeGreaterThan(st('CaSO4_2H2O').aq!.logK! + 0.5); expect(st('CaSO4_0.5H2O').aq!.feller).toBe(false);
  });
});

// ------------------------------------------------------------------ farger
interface HSV { h: number; s: number; v: number }
function hsv(lin: readonly number[]): HSV {
  const [r, g, b] = lin.map(linearToSrgb), v = Math.max(r, g, b), d = v - Math.min(r, g, b);
  const h = d < 1e-9 ? 0 : v === r ? ((g - b) / d + 6) % 6 : v === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: h * 60, s: v ? d / v : 0, v };
}
const band = (id: string): readonly Band[] => (komp.get(id)?.bands ?? spec.get(id)?.bands)!;
const farge = (deler: Record<string, number>, cm: number) => hsv(transmittedRGB(absorbanceSpectrum(Object.entries(deler).map(([id, c]) => ({ bands: band(id), c }))), cm));
const iBue = (h: number, fra: number, til: number) => (fra <= til ? h >= fra && h <= til : h >= fra || h <= til);

describe('farger', () => {
  // navn, innhold (mol/L), veilengde cm, kulør fra–til (grader), minste metning, minste og største lyshet
  it.each<[string, Record<string, number>, number, number, number, number, number, number]>([
    ['kobbersulfat 0,5 M: lyseblå', { 'Cu+2': 0.5 }, 5, 185, 215, 0.6, 0.7, 1],
    ['kobbersulfat 0,1 M: svakt blå', { 'Cu+2': 0.1 }, 5, 180, 212, 0.2, 0.9, 1],
    ['tetraamminkobber 0,02 M: dypt blåfiolett', { 'Cu(NH3)4+2': 0.02 }, 5, 225, 270, 0.75, 0.3, 1],
    ['tetraklorokuprat 0,05 M: gulgrønn til gul', { 'CuCl4-2': 0.02, 'Cu+2': 0.05 }, 3, 45, 90, 0.7, 0.4, 1],
    ['heksaakvakobolt 0,1 M: rosa', { 'Co+2': 0.1 }, 5, 325, 355, 0.4, 0.8, 1],
    ['tetraklorokoboltat 0,02 M: dypblå', { 'CoCl4-2': 0.02 }, 5, 210, 265, 0.75, 0.7, 1],
    ['nikkel 0,3 M: grønn', { 'Ni+2': 0.3 }, 5, 125, 165, 0.5, 0.7, 1],
    ['heksaamminnikkel 0,1 M: blåfiolett', { 'Ni(NH3)6+2': 0.1 }, 5, 210, 265, 0.75, 0.7, 1],
    ['jern(II) 0,5 M: svakt grønn', { 'Fe+2': 0.5 }, 5, 120, 180, 0.05, 0.95, 1],
    ['jern(III), hydrolysert 0,1 M: gulbrun', { 'Fe+3': 0.08, 'FeOH+2': 0.01, 'Fe2(OH)2+4': 0.005 }, 5, 25, 62, 0.5, 0.6, 1],
    ['tiocyanatojern(III) 0,5 mM: blodrød', { 'FeSCN+2': 5e-4 }, 5, 350, 20, 0.75, 0.4, 0.95],
    ['permanganat 1 mM: fiolett', { 'MnO4-': 1e-3 }, 3, 265, 310, 0.75, 0.3, 0.93],
    ['permanganat 0,05 mM: rosa', { 'MnO4-': 5e-5 }, 5, 290, 325, 0.2, 0.9, 1],
    ['manganat 1 mM: grønn', { 'MnO4-2': 1e-3 }, 3, 110, 170, 0.8, 0.2, 0.9],
    ['kromat 0,1 M: gul', { 'CrO4-2': 0.1 }, 5, 42, 62, 0.75, 0.9, 1],
    ['dikromat 0,05 M: oransje', { 'Cr2O7-2': 0.05 }, 3, 5, 34, 0.75, 0.85, 1],
    ['heksaakvakrom(III) 0,03 M: blågrå til fiolett', { 'Cr+3': 0.03 }, 5, 190, 285, 0.3, 0.3, 0.9],
    ['kromsulfat, kokt: grønn', { 'CrSO4+': 0.03 }, 5, 130, 185, 0.6, 0.2, 0.9],
    ['jod i vann 1 mM: gulbrun', { I2: 1e-3 }, 5, 15, 45, 0.7, 0.7, 1],
    ['trijodid 1 mM: gulbrun', { 'I3-': 1e-3 }, 5, 25, 55, 0.8, 0.8, 1],
    ['trijodid 20 mM: brun til rødbrun', { 'I3-': 0.02 }, 3, 350, 36, 0.75, 0.5, 1],
    ['bromvann 0,03 M: oransjegul', { Br2: 0.03 }, 3, 15, 50, 0.75, 0.8, 1],
    ['klorvann 0,09 M: svakt gulgrønn', { Cl2: 0.09 }, 5, 55, 75, 0.1, 0.95, 1],
    ['vanadium(II) 0,05 M: fiolett', { 'V+2': 0.05 }, 5, 235, 285, 0.4, 0.7, 1],
    ['vanadium(III) 0,05 M: grønn', { 'V+3': 0.05 }, 5, 140, 185, 0.5, 0.3, 1],
    ['vanadium(IV) 0,05 M: blå', { 'VO+2': 0.05 }, 5, 185, 225, 0.8, 0.8, 1],
    ['vanadium(V) 0,05 M: gul', { 'VO2+': 0.05 }, 5, 48, 65, 0.6, 0.9, 1],
    ['heksacyanoferrat(III) 0,01 M: gul', { 'Fe(CN)6-3': 0.01 }, 5, 45, 66, 0.7, 0.9, 1],
    ['heksacyanoferrat(II) 0,1 M: blekgul', { 'Fe(CN)6-4': 0.1 }, 5, 52, 70, 0.2, 0.9, 1],
    ['trioksalatoferrat(III) 0,03 M: gulgrønn til grønn', { 'Fe(C2O4)3-3': 0.03 }, 5, 65, 130, 0.5, 0.6, 1],
    ['salisylatojern(III) 0,3 mM: fiolett', { 'Fesalisylat+': 3e-4 }, 3, 255, 320, 0.4, 0.2, 0.9],
  ])('%s', (_n, deler, cm, fra, til, sMin, vMin, vMaks) => {
    const f = farge(deler, cm), t = `h ${f.h.toFixed(0)} s ${f.s.toFixed(2)} v ${f.v.toFixed(2)}`;
    expect(iBue(f.h, fra, til), t).toBe(true); expect(f.s, t).toBeGreaterThanOrEqual(sMin); expect(f.v, t).toBeGreaterThanOrEqual(vMin); expect(f.v, t).toBeLessThanOrEqual(vMaks);
  });
  it('mangan(II), sink og andre er fargeløse eller nesten fargeløse', () => {
    expect(farge({ 'Mn+2': 0.2 }, 5).s).toBeLessThan(0.03); expect(farge({ 'Mn+2': 0.2 }, 5).v).toBeGreaterThan(0.99);
    for (const c of ['Na+', 'K+', 'Mg+2', 'Ca+2', 'Ba+2', 'Al+3', 'Zn+2', 'Ag+', 'Pb+2', 'Cl-', 'NO3-', 'SO4-2']) expect(komp.get(c)!.bands, c).toBeUndefined();
  });
  it('alle komplekser av fargede ioner har eget spektrum', () => {
    const farget = ['Cu+2', 'Co+2', 'Co+3', 'Ni+2', 'Fe+3', 'Cr+3', 'VO+2', 'V+2', 'V+3', 'MnO4-', 'CrO4-2'];
    // Fluorid- og fosfatkompleksene av jern(III) er fargeløse i virkeligheten, men har de svake d–d-båndene.
    expect(AQ_SPECIES_UORGANISK.filter((s) => Object.keys(s.stoich).some((c) => farget.includes(c)) && !s.bands).map((s) => s.id)).toEqual([]);
  });
  it('fluorid avfarger jern(III)tiocyanat: fluorokompleksene er fargeløse', () => { for (const id of ['FeF+2', 'FeF2+', 'FeF3']) expect(farge({ [id]: 0.02 }, 5).s, id).toBeLessThan(0.05); });
  it.each<[string, number, number, number, number, number]>([
    ['PbI2', 40, 60, 0.7, 0.8, 1], ['AgI', 45, 68, 0.2, 0.8, 1], ['AgBr', 40, 65, 0.05, 0.85, 1], ['Ag2CrO4', 0, 22, 0.6, 0.4, 0.8], ['PbCrO4', 38, 55, 0.7, 0.8, 1], ['BaCrO4', 45, 65, 0.3, 0.85, 1], ['Ag3PO4', 45, 60, 0.6, 0.8, 1],
    ['Cu(OH)2', 185, 220, 0.2, 0.6, 1], ['Fe(OH)3', 10, 32, 0.6, 0.35, 0.75], ['Fe(OH)2', 90, 185, 0.05, 0.4, 0.95], ['Ni(OH)2', 100, 160, 0.15, 0.6, 1], ['Cr(OH)3', 90, 180, 0.1, 0.35, 0.8], ['CuSO4_5H2O', 200, 225, 0.45, 0.6, 1], ['Cu2(OH)2CO3', 130, 185, 0.2, 0.4, 0.9],
    ['CoCl2_6H2O', 325, 360, 0.5, 0.5, 0.95], ['CoCl2', 200, 235, 0.35, 0.6, 1], ['NiSO4_6H2O', 140, 190, 0.4, 0.4, 0.9], ['FeSO4_7H2O', 120, 185, 0.08, 0.7, 0.98], ['K2Cr2O7', 8, 28, 0.8, 0.7, 1], ['K2CrO4', 45, 60, 0.7, 0.8, 1], ['Cu2O', 5, 20, 0.6, 0.45, 0.85], ['Fe2O3', 0, 20, 0.5, 0.3, 0.7], ['HgI2', 0, 15, 0.7, 0.7, 1],
    ['S', 48, 62, 0.5, 0.85, 1], ['Fe4[Fe(CN)6]3', 205, 240, 0.7, 0.15, 0.6], ['Cu2[Fe(CN)6]', 5, 25, 0.5, 0.3, 0.7], ['CdS', 40, 55, 0.7, 0.85, 1], ['MnS', 5, 35, 0.15, 0.75, 1], ['NO2', 12, 32, 0.6, 0.35, 0.75], ['Cl2', 55, 80, 0.2, 0.8, 1],
  ])('%s har riktig farge', (id, fra, til, sMin, vMin, vMaks) => {
    const f = hsv(hexToLinear(st(id).pulverfarge ?? st(id).farge)), t = `h ${f.h.toFixed(0)} s ${f.s.toFixed(2)} v ${f.v.toFixed(2)}`;
    expect(iBue(f.h, fra, til), t).toBe(true); expect(f.s, t).toBeGreaterThanOrEqual(sMin); expect(f.v, t).toBeGreaterThanOrEqual(vMin); expect(f.v, t).toBeLessThanOrEqual(vMaks);
  });
  it.each(['AgCl', 'BaSO4', 'CaCO3', 'PbSO4', 'PbCl2', 'Mg(OH)2', 'Al(OH)3', 'Zn(OH)2', 'Pb(OH)2', 'CaSO4_2H2O', 'ZnS', 'NaCl', 'Ca(OH)2', 'BaCO3', 'CuCl'])('%s er hvitt', (id) => { const f = hsv(hexToLinear(st(id).pulverfarge ?? st(id).farge)); expect(f.v).toBeGreaterThan(0.92); expect(f.s).toBeLessThan(0.06); });
  it.each(['CuS', 'PbS', 'Ag2S', 'CuO', 'MnO2', 'CoS', 'NiS', 'Fe3O4', 'FeS'])('%s er svart', (id) => { expect(hsv(hexToLinear(st(id).pulverfarge ?? st(id).farge)).v).toBeLessThan(0.36); });
  it('flammefargene er riktige', () => {
    const f: Record<string, [string, number, number]> = { NaCl: ['gul', 35, 50], LiCl: ['rød', 335, 5], KCl: ['fiolett', 255, 290], CaCl2: ['rød', 5, 25], SrCl2_6H2O: ['rød', 345, 12], BaCl2_2H2O: ['grønn', 70, 110], CuCl2_2H2O: ['grønn', 120, 190], H3BO3: ['grønn', 95, 140] };
    for (const id in f) { const x = st(id).flammefarge; expect(x, id).toBeDefined(); expect(x!.navn, id).toMatch(f[id][0]); const h = hsv(hexToLinear(x!.hex)).h; expect(iBue(h, f[id][1], f[id][2]), `${id} ${h.toFixed(0)}`).toBe(true); }
  });
});

// ------------------------------------------------------------------ kjente forsøk i kjernen
describe('kjente observasjoner med dataene i kjernen', () => {
  type L = [string, number, number];
  const bland = (...r: L[]) => { const m = new Mixture({}); for (const [sub, M_, mL] of r) m.add({ sub, M: M_, mL }); for (let i = 0; i < 60; i++) m.step(0.2, { Cves: 10, capacity: 0.05, stir: 0.7, opening: 5, surface: 10 }); return m; };
  const andel = (m: Mixture, id: string, n: number) => m.mol('s:' + id) / n;
  it.each<[string, string, string, number, boolean]>([
    ['ZnSO4_7H2O', 'Zn(OH)2', 'NaOH', 2, true], ['AlCl3_6H2O', 'Al(OH)3', 'NaOH', 2, true], ['Pb(NO3)2', 'Pb(OH)2', 'NaOH', 2, true], ['Cr(NO3)3_9H2O', 'Cr(OH)3', 'NaOH', 2, true],
    ['MgSO4_7H2O', 'Mg(OH)2', 'NaOH', 2, false], ['CuSO4_5H2O', 'Cu(OH)2', 'NaOH', 2, false], ['FeCl3_6H2O', 'Fe(OH)3', 'NaOH', 2, false], ['NiSO4_6H2O', 'Ni(OH)2', 'NaOH', 2, false],
    ['ZnSO4_7H2O', 'Zn(OH)2', 'NH3', 3, true], ['CuSO4_5H2O', 'Cu(OH)2', 'NH3', 3, true], ['NiSO4_6H2O', 'Ni(OH)2', 'NH3', 3, true], ['AgNO3', 'Ag2O', 'NH3', 3, true],
    ['AlCl3_6H2O', 'Al(OH)3', 'NH3', 3, false], ['FeCl3_6H2O', 'Fe(OH)3', 'NH3', 3, false],
  ])('%s i overskudd: %s løses i %s %d M? %s', (salt, hydroksid, base, c, loses) => {
    const a = andel(bland([salt, 0.1, 5], [base, c, 5]), hydroksid, 5e-4); if (loses) expect(a).toBeLessThan(0.02); else expect(a).toBeGreaterThan(0.75);
  });
  it.each<[string, string, L, boolean]>([
    ['NaCl', 'AgCl', ['NH3', 2, 6], true], ['KBr', 'AgBr', ['NH3', 2, 6], false], ['KBr', 'AgBr', ['NH3', 13, 10], true], ['KI', 'AgI', ['NH3', 13, 10], false], ['KBr', 'AgBr', ['Na2S2O3_5H2O', 1, 6], true], ['NaCl', 'AgCl', ['HNO3', 2, 6], false],
  ])('sølvhalogenid av %s: %s i %o løses? %s', (salt, id, r, loses) => { const a = andel(bland(['AgNO3', 0.05, 2], [salt, 0.05, 2], r), id, 1e-4); if (loses) expect(a).toBeLessThan(0.05); else expect(a).toBeGreaterThan(0.5); });
  it.each<[string, string, string]>([
    ['AgNO3', 'Na3PO4_12H2O', 'Ag3PO4'], ['AgNO3', 'Na2HPO4_2H2O', 'Ag3PO4'], ['AgNO3', 'K2CrO4', 'Ag2CrO4'], ['AgNO3', 'NaOH', 'Ag2O'], ['Pb(NO3)2', 'KI', 'PbI2'], ['Pb(NO3)2', 'Na2SO4', 'PbSO4'], ['Pb(NO3)2', 'K2CrO4', 'PbCrO4'],
    ['BaCl2_2H2O', 'Na2SO4', 'BaSO4'], ['CaCl2', 'Na2CO3', 'CaCO3'], ['CuSO4_5H2O', 'Na2CO3', 'Cu2(OH)2CO3'], ['CoCl2_6H2O', 'Na2SiO3', 'CoSiO3'], ['CuSO4_5H2O', 'Na2S_9H2O', 'CuS'], ['ZnSO4_7H2O', 'Na2S_9H2O', 'ZnS'],
    ['FeCl3_6H2O', 'K4[Fe(CN)6]_3H2O', 'Fe4[Fe(CN)6]3'], ['CuSO4_5H2O', 'K4[Fe(CN)6]_3H2O', 'Cu2[Fe(CN)6]'], ['CuSO4_5H2O', 'KI', 'CuI'],
  ])('0,1 M %s og 0,1 M %s: det synlige bunnfallet er %s', (a, b, id) => {
    const s = bland([a, 0.1, 10], [b, 0.1, 10]).analyse().solids.sort((x, y) => y.g - x.g); expect(s[0]?.id).toBe(id); expect(s[0].g).toBeGreaterThan(0.02); expect(s[1]?.g ?? 0).toBeLessThan(0.06 * s[0].g);
  });
  it.each(['FeCl3_6H2O', 'AlCl3_6H2O', 'CuSO4_5H2O', 'ZnSO4_7H2O', 'Pb(NO3)2', 'AgNO3', 'KAl(SO4)2_12H2O', 'Cr(NO3)3_9H2O', 'NiSO4_6H2O', 'CoCl2_6H2O', 'Na2SiO3', 'K2Cr2O7'])('0,1 M %s holder seg klar', (id) => { expect(bland([id, 0.1, 10]).analyse().solids).toEqual([]); });
});

// ------------------------------------------------------------------ sikkerhet og stoffkort
describe('stoffkort', () => {
  const FORM = new Set(['pulver', 'krystaller', 'granulat', 'biter', 'band', 'strimmel', 'trad', 'spon', 'spiker', 'stang', 'plate', 'klump', 'bunnfall', 'belegg', 'fiber']);
  it('CAS-numrene har riktig kontrollsiffer', () => {
    for (const s of UORGANISKE) { if (s.id === 'K2Fe[Fe(CN)6]' || s.id === 'Hg2ONH2I' || s.id === 'mynt_gul') continue; /* de to første numrene er ikke bekreftet, og myntlegeringen har ikke noe eget */ expect(s.cas, s.id).toMatch(/^\d{2,7}-\d{2}-\d$/); const d = s.cas!.replace(/-/g, ''), n = d.slice(0, -1); let k = 0; for (let i = 0; i < n.length; i++) k += Number(n[n.length - 1 - i]) * (i + 1); expect(k % 10, s.id).toBe(Number(d.slice(-1))); }
  });
  it('felles felt er fylt ut', () => {
    for (const s of UORGANISKE) {
      expect(s.farge, s.id).toMatch(/^#[0-9a-f]{6}$/); expect(s.beskrivelse.length, s.id).toBeGreaterThan(20); expect(s.beskrivelse, s.id).toMatch(/[.»]$/); expect(s.klasse.length, s.id).toBeGreaterThan(0);
      if (s.fase === 's') { expect(s.former.length > 0 || !!s.losning?.konsentrert, s.id).toBe(true); // uten form: selges bare som løsning (NaClO)
        for (const f of s.former) expect(FORM.has(f), `${s.id} ${f}`).toBe(true); }
      if (s.fase !== 'g' && s.id !== 'Ag2SO3') expect(s.tetthet, s.id).toBeGreaterThan(0.4);
      if (s.fase === 'l') { expect(s.kp, s.id).toBeDefined(); expect(s.dHvap, s.id).toBeGreaterThan(s.hylleT === undefined ? 20 : 5); } // flytende nitrogen: 5,57
      if (s.smp !== undefined && s.kp !== undefined) expect(s.kp, s.id).toBeGreaterThan(s.smp);
    }
  });
  it('piktogram og signalord følger av faresetningene (CLP)', () => {
    const regel: [RegExp, GHS][] = [[/H2(00|01|02|03|04|40|41)/, 'GHS01'], [/H2(20|2[2-8]|5[0-2]|6[01])/, 'GHS02'], [/H27[0-2]/, 'GHS03'], [/H28[01]/, 'GHS04'], [/H290|H314|H318/, 'GHS05'], [/H3(00|01|10|11|30|31)/, 'GHS06'], [/H3(04|34|4[01]|5[01]|6[01]|7[0-3])/, 'GHS08'], [/H4(00|10|11)/, 'GHS09']];
    for (const s of UORGANISKE) {
      const H = s.H ?? []; for (const h of H) expect(h, s.id).toMatch(/^H[234]\d\d$/);
      for (const [r, g] of regel) expect(s.ghs.includes(g), `${s.id} ${g} ${H.join(' ')}`).toBe(H.some((h) => r.test(h)));
      if (H.some((h) => /H3(00|01|10|11|30|31|14|18|34|40|50|60|72)/.test(h))) expect(s.signal, s.id).toBe('Fare');
      if (s.signal) expect(H.length, s.id).toBeGreaterThan(0);
    }
  });
  it('stoffer som ikke hører hjemme i skolen, har tydelig advarsel', () => {
    for (const id of ['Hg', 'HgO', 'HgCl2', 'HgI2', 'HgS', 'KCN', 'NaCN', 'HCN', 'AgCN', 'Cd', 'CdS', 'CdCl2', 'P4', 'HF', 'CrO3', 'K2Cr2O7', 'Na2Cr2O7_2H2O', '(NH4)2Cr2O7', 'NH4ClO4']) expect(st(id).beskrivelse, id).toMatch(/skole|elever|lærer/);
    for (const s of UORGANISKE) if (/^(Hg|Cd)|CN\b(?!S)/.test(s.id) && !s.id.includes('Fe(CN)') && !s.id.includes('SCN')) expect(s.beskrivelse, s.id).toMatch(/skole/);
    for (const s of UORGANISKE) if (/Pb/.test(s.id)) expect(s.beskrivelse + (s.H ?? []).join(' '), s.id).toMatch(/[Gg]iftig|H360/);
  });
  it('alt som reaksjoner og redokspar trenger, finnes', () => {
    const faste = 'Li Cs Rb K Ba Sr Ca Na Mg Al Mn V Zn Cr Fe Cd Co Ni Sn Pb Bi Cu Ag Hg AgCl PbSO4 PbO2 CuI CuCl MnO2 S C CaC2 CaH2 Cu2S CuCl2 CuO Fe2O3 Fe3O4 FeCl3 FeS I2 K2CO3 K2S KCl KClO3 KMnO4 K2MnO4 KNO3 KNO2 Mg(OH)2 MgO NaCl P P4O10 PbO Pt Au Ti ZnO ZnS Al2O3 Si';
    const gass = 'CO CO2 Cl2 H2 H2S HCl N2 N2O NO NO2 N2O4 O2 O3 SO2 SO3 NH3 He Ne Ar HF HBr HI';
    const syrer = 'H2SO4 HNO3 H3PO4 H3BO3 HClO4 H2O H2O2 NaOH KOH Br2';
    expect(`${faste} ${gass} ${syrer}`.split(' ').filter((x) => !stoff.has(x))).toEqual([]);
  });
  it('skolens vanlige salter finnes under dagligdagse navn', () => {
    const finn = (n: string) => UORGANISKE.find((s) => [s.navn, ...s.trivial].some((x) => x.toLowerCase() === n.toLowerCase()))?.id;
    const v: Record<string, string> = { koksalt: 'NaCl', natron: 'NaHCO3', soda: 'Na2CO3', kaustisk_soda: 'NaOH', saltsyre: 'HCl', svovelsyre: 'H2SO4', blåstein: 'CuSO4_5H2O', kobbersulfat: 'CuSO4_5H2O', 'kobber(II)sulfat': 'CuSO4_5H2O', 'kobber(II)karbonat': 'Cu2(OH)2CO3', gips: 'CaSO4_2H2O', 'brent gips': 'CaSO4_0.5H2O', kalkstein: 'CaCO3', marmor: 'CaCO3', 'brent kalk': 'CaO', 'lesket kalk': 'Ca(OH)2', salpeter: 'KNO3', salmiakk: 'NH4Cl', brunstein: 'MnO2', kaliumpermanganat: 'KMnO4', jernvitriol: 'FeSO4_7H2O', bittersalt: 'MgSO4_7H2O', alun: 'KAl(SO4)2_12H2O', boraks: 'Na2B4O7_10H2O', fiksersalt: 'Na2S2O3_5H2O', vannglass: 'Na2SiO3', bariumklorid: 'BaCl2_2H2O', 'jern(III)klorid': 'FeCl3_6H2O', koboltklorid: 'CoCl2_6H2O', tørris: 'CO2_fast', lystgass: 'N2O' };
    for (const n in v) expect(finn(n.replace('_', ' ')), n).toBe(v[n]);
  });
});
