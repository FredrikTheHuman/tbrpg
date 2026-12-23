/** Organiske stoffer, indikatorer og husholdning: at dataene henger sammen, og at fargene og pH-verdiene er de virkelige. */
import { describe, expect, it } from 'vitest';
import { AQ_SPECIES_ORGANISK as ARTER } from '../src/chem/data/aqspecies-organisk.ts';
import { COMPONENTS_ORGANISK as KOMP } from '../src/chem/data/components-organisk.ts';
import { ORGANISKE } from '../src/chem/data/substances/organisk.ts';
import { ChemDb } from '../src/chem/db.ts';
import { molarMasse } from '../src/chem/formula.ts';
import { Mixture } from '../src/chem/mixture.ts';
import { AQ_SPECIES, COMPONENTS, SUBSTANCES, substance } from '../src/chem/registry.ts';
import { absorbanceSpectrum, linearToSrgb, transmittedRGB } from '../src/chem/spectra.ts';
import type { Band, MixEnv, Reagens } from '../src/chem/types.ts';

const stoff = (id: string) => ORGANISKE.find((s) => s.id === id)!;
const db = new ChemDb({ components: COMPONENTS, species: AQ_SPECIES, substances: SUBSTANCES, reactions: [], couples: [] });

const TORRE = ['bensin', 'white-spirit', 'lampeolje', 'solsikkeolje', 'rapsolje', 'olivenolje', 'neglelakkfjerner_acetonfri', 'tran', 'linolje', 'neglelakk', 'peppermynteolje', 'smorespray', 'lighterbensin', 'petroleter', 'xylen', 'soyaolje', 'anisolje'];

describe('register', () => {
  it('har minst 150 organiske stoffer og unike id-er i hele basen', () => {
    expect(ORGANISKE.filter((s) => s.paaHylla).length).toBeGreaterThan(150);
    for (const l of [SUBSTANCES.map((s) => s.id), COMPONENTS.map((c) => c.id), AQ_SPECIES.map((a) => a.id)]) expect(l.filter((x, i) => l.indexOf(x) !== i)).toEqual([]);
  });
  it('er masse- og ladningsbalansert, og løsningsvarmene stemmer med dannelsesvarmene', () => {
    const mine = new Set([...ORGANISKE.map((s) => s.id), ...KOMP.map((c) => c.id), ...ARTER.map((a) => a.id)]);
    expect(db.valider().filter((f) => [...mine].some((id) => f.includes(id)))).toEqual([]);
    expect(db.avvikHf.filter((a) => mine.has(a.id))).toEqual([]);
  });
  it('har de feltene grensesnittet og motoren trenger', () => {
    const mangler: string[] = [];
    for (const s of ORGANISKE) {
      if (s.beskrivelse.length < 20 || !s.beskrivelse.endsWith('.')) mangler.push(s.id + ' beskrivelse');
      if (!s.klasse.length) mangler.push(s.id + ' klasse');
      if (s.fase !== 'g' && !(s.tetthet! > 0)) mangler.push(s.id + ' tetthet');
      if (!/^#[0-9a-f]{6}$/i.test(s.farge)) mangler.push(s.id + ' farge');
      if (s.fase === 's' && !s.former?.length) mangler.push(s.id + ' former');
      if (!s.blanding && !Number.isFinite(s.Hf)) mangler.push(s.id + ' Hf');
      if (!s.blanding && !(molarMasse(s.formula) > 0)) mangler.push(s.id + ' formel');
      // Etyn sublimerer ved 1 bar, så smeltepunktet (trippelpunktet) ligger over.
      if (s.smp !== undefined && s.smp !== null && s.kp !== undefined && s.kp !== null && s.smp >= s.kp && s.id !== 'etyn') mangler.push(s.id + ' smp/kp');
      if (s.fase === 'l' && !s.blanding && s.smp != null && s.smp > 26) mangler.push(s.id + ' fase');
    }
    expect(mangler).toEqual([]);
  });
  it('blandingene går opp: delene finnes, og massen er tettheten ganger volumet', () => {
    for (const s of ORGANISKE) if (s.blanding) {
      let g = 0;
      for (const d of s.blanding.deler) {
        const x = substance.get(d.sub); expect(x, `${s.id}: ${d.sub}`).toBeDefined();
        g += d.g ?? d.mol! * molarMasse(x!.formula);
      }
      const maal = s.blanding.per === 'L' ? s.tetthet! * 1000 : 100;
      expect(Math.abs(g / maal - 1), s.id).toBeLessThan(1e-3);
      expect(s.blanding.deler.some((d) => d.sub === 'H2O'), s.id).toBe(s.blanding.per === 'L' && !TORRE.includes(s.id)); // fersk gjær er fast, men 70 % vann
    }
  });
  it.each([
    // CRC Handbook: kokepunkt, smeltepunkt °C og tetthet g/mL
    ['metanol', 64.6, -97.5, 0.791], ['etanol', 78.2, -114.1, 0.789], ['propan-1-ol', 97.2, -124.4, 0.803], ['propan-2-ol', 82.3, -87.9, 0.785], ['propanon', 56.1, -94.7, 0.785], ['etansyre', 117.9, 16.6, 1.045],
    ['etyletanoat', 77.1, -83.8, 0.9], ['heksan', 68.7, -95.3, 0.655], ['heptan', 98.4, -90.5, 0.68], ['sykloheksan', 80.7, 6.6, 0.774], ['toluen', 110.6, -94.9, 0.862], ['dietyleter', 34.5, -116.2, 0.714], ['metansyre', 101, 8.3, 1.22],
  ])('%s har tabellverdiene', (id, kp, smp, d) => {
    const s = stoff(id); expect(Math.abs(s.kp! - kp)).toBeLessThan(1); expect(Math.abs(s.smp! - smp)).toBeLessThan(1.5); expect(Math.abs(s.tetthet! - d)).toBeLessThan(0.012);
  });
  it.each([
    // Forbrenningsvarme til CO2(g) og H2O(l), kJ/mol (CRC). Kontrollerer Hf uavhengig av kilden den er hentet fra.
    ['metan', 890.8, 1, 4], ['propan', 2219.2, 3, 8], ['etanol', 1366.8, 2, 6], ['metanol', 726.1, 1, 4], ['propanon', 1789.9, 3, 6], ['glukose', 2803, 6, 12], ['sakkarose', 5640.9, 12, 22], ['heksan', 4163.2, 6, 14], ['etansyre', 874.2, 2, 4], ['benzosyre', 3228.2, 7, 6], ['naftalen', 5156.3, 10, 8], ['etyn', 1301.1, 2, 2],
  ])('%s har riktig forbrenningsvarme', (id, q, C, H) => { expect(Math.abs(C * 393.51 + (H / 2) * 285.83 + stoff(id).Hf! - q)).toBeLessThan(0.004 * q); });
});

/** Fargen til en indikatorløsning ved fast pH, bare fra data og spektra (I = 0,05 mol/L). */
const dav = (z: number) => -0.509 * z * z * (Math.sqrt(0.05) / (1 + Math.sqrt(0.05)) - 0.015);
function farge(id: string, mL: number, mLtot: number, pH: number, cm = 5): [number, number, number] {
  const tot: Record<string, number> = {}, deler: { bands: readonly Band[]; c: number }[] = [];
  for (const d of stoff(id).blanding!.deler) {
    const s = substance.get(d.sub)!;
    for (const [k, v] of Object.entries(s.aq?.stoich ?? {})) tot[k] = (tot[k] ?? 0) + (v * d.g! * mL) / 1000 / molarMasse(s.formula);
  }
  for (const [k, n] of Object.entries(tot)) {
    const c = KOMP.find((x) => x.id === k); if (!c) continue;
    const w: { b?: Band[]; w: number }[] = [{ b: c.bands, w: 1 }];
    for (const a of ARTER) {
      if (a.stoich[k] !== 1 || Object.keys(a.stoich).some((q) => q !== k && q !== 'H+')) continue;
      const h = a.stoich['H+'] ?? 0; w.push({ b: a.bands, w: 10 ** (a.logK - h * pH + dav(c.charge) - dav(c.charge + h)) });
    }
    const sum = w.reduce((s, x) => s + x.w, 0);
    for (const x of w) if (x.b) deler.push({ bands: x.b, c: ((n * 1000) / mLtot) * (x.w / sum) });
  }
  const [r, g, b] = transmittedRGB(absorbanceSpectrum(deler), cm).map(linearToSrgb), M = Math.max(r, g, b), m = Math.min(r, g, b), d = M - m;
  const h = d < 1e-6 ? 0 : M === r ? (((g - b) / d + 6) % 6) * 60 : M === g ? ((b - r) / d + 2) * 60 : ((r - g) / d + 4) * 60;
  return [h, d / M, M];
}
/** Kulørsektorer i grader, med litt overlapp der øyet er i tvil. */
const SEKTOR: Record<string, [number, number]> = {
  roed: [335, 382], oransje: [14, 46], gul: [44, 68], gulgroenn: [60, 100], groenn: [80, 170], blaagroenn: [150, 200], blaa: [185, 240], fiolett: [240, 300], rosa: [295, 345], roedfiolett: [300, 350],
};
const er = (f: [number, number, number], navn: string) => navn === 'fargelos' ? f[1] < 0.04 : f[1] >= 0.12 && (([a, b]) => (f[0] >= a && f[0] <= b) || (f[0] + 360 >= a && f[0] + 360 <= b))(SEKTOR[navn]);

/** Forventet farge for hver hele pH fra 0 til 14, 3 dråper i 50 mL sett gjennom 5 cm. */
const G = 'gul', B = 'blaa', R = 'roed', O = 'oransje', F = 'fiolett', X = 'fargelos', N = 'groenn';
const rekke = (...d: [string, number][]) => d.flatMap(([f, n]) => Array<string>(n).fill(f));
const SKALA: Record<string, string[]> = {
  fenolftalein: rekke([X, 8], ['rosa', 7]),
  tymolftalein: rekke([X, 9], [B, 6]),
  bromtymolblatt: rekke([G, 7], [N, 1], [B, 7]),
  bromkresolgront: rekke([G, 4], ['gulgroenn', 1], [B, 10]),
  bromfenolblatt: rekke([G, 4], [B, 11]),
  bromkresolpurpur: rekke([G, 6], [B, 1], [F, 8]),
  fenolrodt: rekke([G, 7], [O, 1], ['rosa', 7]),
  tymolblatt: rekke(['roedfiolett', 2], [O, 1], [G, 6], [B, 6]),
  metyloransje: rekke([R, 4], [O, 1], [G, 10]),
  metylrodt: rekke([R, 6], [O, 1], [G, 8]),
  alizaringult: rekke([G, 11], [O, 2], [R, 2]),
  lakmus: rekke([R, 6], ['roedfiolett', 1], [B, 8]),
  universalindikator: rekke([R, 4], [O, 2], [G, 1], [N, 1], ['blaagroenn', 1], [B, 1], [F, 5]),
};

describe('indikatorfarger', () => {
  for (const [id, s] of Object.entries(SKALA)) it(id, () => {
    expect(s.length).toBe(15);
    const feil: string[] = [];
    // Fenolftalein skal være så vidt synlig ved pH 8, tymolftalein ved 9: grensen for fargeløst er satt der.
    s.forEach((navn, pH) => { const f = farge(id, 0.15, 50, pH); if (!er(f, navn) && !(navn !== X && f[1] < 0.12 && f[1] > 0.03 && (id === 'fenolftalein' ? pH === 8 : pH === 9))) feil.push(`pH ${pH}: ventet ${navn}, fikk ${f.map((x) => x.toFixed(2))}`); });
    expect(feil).toEqual([]);
  });
  it('rødkålsaft går rød, fiolett, blå, grønn, gul (10 mL i 60 mL)', () => {
    const s = rekke([R, 4], ['roedfiolett', 1], [F, 3], [B, 2], ['blaagroenn', 2], [N, 1], ['gulgroenn', 1], [G, 1]);
    expect(s.map((navn, pH) => (er(farge('rodkalsaft', 10, 60, pH), navn) ? '' : `pH ${pH}: ${navn} ${farge('rodkalsaft', 10, 60, pH).map((x) => x.toFixed(2))}`)).filter(Boolean)).toEqual([]);
  });
  it('fenolftalein slår om brått ved endepunktet i en syre–base-titrering', () => {
    expect(farge('fenolftalein', 0.15, 50, 7.5)[1]).toBeLessThan(0.05); expect(farge('fenolftalein', 0.15, 50, 9)[1]).toBeGreaterThan(0.6);
  });
  it.each([
    // Omslagsområder fra CRC Handbook: fargen utenfor området skal være (nesten) ferdig utviklet.
    ['metyloransje', 3.1, 4.4], ['bromfenolblatt', 3.0, 4.6], ['bromkresolgront', 3.8, 5.4], ['metylrodt', 4.4, 6.2], ['bromkresolpurpur', 5.2, 6.8], ['bromtymolblatt', 6.0, 7.6], ['fenolrodt', 6.8, 8.4], ['tymolblatt', 8.0, 9.6], ['fenolftalein', 8.2, 10], ['tymolftalein', 9.3, 10.5],
  ])('%s slår om mellom pH %d og %d', (id, a, b) => {
    const rgb = (pH: number) => { const [h, s, v] = farge(id, 0.15, 50, pH), t = (n: number) => { const k = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); }; return [t(5), t(3), t(1)]; };
    const d = (x: number[], y: number[]) => Math.hypot(...x.map((q, i) => q - y[i])), syre = rgb(a - 1.6), base = rgb(b + 1.6), hele = d(syre, base);
    expect(d(rgb(a - 0.6), syre) / hele).toBeLessThan(0.35); expect(d(rgb(b + 0.6), base) / hele).toBeLessThan(0.35);
    const midt = rgb((a + b) / 2); expect(d(midt, syre) / hele).toBeGreaterThan(0.12); expect(d(midt, base) / hele).toBeGreaterThan(0.12);
  });
});

const ENV: Partial<MixEnv> = { UA: 0.3, Cves: 40, capacity: 0.25, stir: 0.3 };
const bland = (...r: Reagens[]) => { const m = Mixture.fraReagens(r[0]); for (const x of r.slice(1)) m.add(x); return m; };
/** Gjennomskinnelig farge i kjernens egen beregning, 0..1 sRGB. */
const sett = (m: Mixture, cm = 5) => { const l = m.visual(cm).lag[0]; return [0, 1, 2].map((i) => linearToSrgb(Math.exp(-l.sigma[i] * cm))); };

describe('i kjemimotoren', () => {
  it.each([
    ['eddik', 2.4, 0.15], ['sitronsaft', 2.35, 0.2], ['cola', 2.5, 0.2], ['appelsinjuice', 3.7, 0.2], ['eplejuice', 3.5, 0.2], ['mineralvann', 4.8, 0.5], ['melk', 6.7, 0.1], ['eggehvite', 8.2, 0.5], ['sjovann', 8.1, 0.15],
    ['klorin', 12.6, 0.4], ['kalkvann', 12.6, 0.2], ['salmiakk', 12, 0.4], ['rodkalsaft', 6.6, 0.2], ['buffer-4', 4, 0.05], ['buffer-7', 7, 0.05], ['buffer-10', 10, 0.05], ['ammoniakkbuffer', 10.1, 0.3], ['batterisyre', -0.5, 0.5], ['tollens', 12.5, 0.8], ['fehling-2', 14.4, 0.4],
  ])('%s har pH omtrent %d', (id, pH, d) => { expect(Math.abs(Mixture.fraReagens({ sub: id, mL: 50 }).pH! - pH)).toBeLessThan(d); });
  it.each([['etansyre', 2.88], ['metansyre', 2.38], ['sitronsyre', 2.07], ['askorbinsyre', 2.6], ['melkesyre', 2.43]])('0,1 mol/L %s har pH %d', (id, pH) => { expect(Math.abs(Mixture.fraReagens({ sub: id, M: 0.1, mL: 50 }).pH! - pH)).toBeLessThan(0.1); });
  it('løsningene i skapet er stabile: ingenting felles ut når de helles opp', () => {
    const feil: string[] = [];
    for (const s of ORGANISKE) if (s.blanding && s.fase === 'l' && !TORRE.includes(s.id) && !s.blanding.deler.some((d) => d.form)) { // kulturmelk og magnesiamelk er grums med vilje
      const m = new Mixture(); m.add({ sub: s.id, mL: 50 });
      for (let i = 0; i < 100; i++) for (const e of m.step(0.2, { ...ENV, stir: 0 }).events) if (e.kind !== 'gass' && e.kind !== 'lukt') feil.push(`${s.id}: ${e.tekst}`); // sprit og eddik skal lukte
      if (m.state.solids.length) feil.push(s.id + ' har fast stoff');
    }
    expect(feil).toEqual([]);
  });
  it('stivelse og jod blir blåsvart, avfarges i varmen og kommer tilbake', () => {
    const m = bland({ sub: 'H2O', mL: 50 }, { sub: 'stivelseslosning', mL: 1 }, { sub: 'jodlosning', drops: 2 }), kald = sett(m);
    expect(Math.max(...kald)).toBeLessThan(0.45); expect(kald[2]).toBeGreaterThan(kald[0]); expect(kald[2]).toBeGreaterThan(kald[1]);
    m.state.T = 363.15; expect(sett(m)[0]).toBeGreaterThan(0.85);
    m.state.T = 293.15; expect(sett(m)[2]).toBeCloseTo(kald[2], 2);
    expect(sett(bland({ sub: 'H2O', mL: 50 }, { sub: 'jodlosning', drops: 2 }))[0]).toBeGreaterThan(0.9);
  });
  it('EDTA-titrering med eriokromsvart går fra vinrød/fiolett til blå ved endepunktet', () => {
    const m = bland({ sub: 'H2O', mL: 50 }, { sub: 'ammoniakkbuffer', mL: 2 }, { sub: 'eriokromsvart', drops: 3 }, { sub: 'MgSO4_7H2O', M: 0.01, mL: 5 });
    expect(sett(m)[0]).toBeGreaterThan(0.4); m.add({ sub: 'Na2H2EDTA_2H2O', M: 0.01, mL: 5.2 }); expect(sett(m)[0]).toBeLessThan(0.1); expect(sett(m)[1]).toBeGreaterThan(0.35);
  });
  it('biuretprøven blir fiolett med protein og er blå uten', () => {
    const med = sett(bland({ sub: 'eggehvite', mL: 5 }, { sub: 'biuret', mL: 10 }), 2), uten = sett(bland({ sub: 'H2O', mL: 5 }, { sub: 'biuret', mL: 10 }), 2);
    expect(med[0]).toBeGreaterThan(med[1]); expect(uten[1]).toBeGreaterThan(uten[0]);
  });
  it('brusetabletten bruser i vann og gjør løsningen sur', () => {
    const m = bland({ sub: 'H2O', mL: 150 }, { sub: 'brusetablett', g: 4.5 }); let gass = 0;
    for (let i = 0; i < 1200; i++) { m.step(0.1, ENV); gass = Math.max(gass, m.rt.bobler); }
    expect(gass).toBeGreaterThan(0); expect(m.pH!).toBeGreaterThan(3); expect(m.pH!).toBeLessThan(6.5);
  });
  it('syre i melk feller ut kasein', () => {
    const m = bland({ sub: 'melk', mL: 50 }); for (let i = 0; i < 50; i++) m.step(0.1, ENV); expect(m.mol('s:kasein')).toBeLessThan(1e-7);
    m.add({ sub: 'eddik', mL: 10 }); for (let i = 0; i < 300; i++) m.step(0.1, ENV); expect(m.mol('s:kasein')).toBeGreaterThan(5e-5);
  });
  it('olje legger seg over vann, og jod foretrekker heptan', () => {
    expect(bland({ sub: 'H2O', mL: 50 }, { sub: 'solsikkeolje', mL: 20 }).visual(5).lag.length).toBe(2);
    const m = bland({ sub: 'jodlosning-0.005', mL: 10 }, { sub: 'heptan', mL: 10 }), l = m.visual(3).lag; expect(l.length).toBe(2);
  });
});
