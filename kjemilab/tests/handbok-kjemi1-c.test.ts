/**
 * K20–K25 (docs/FORSOK-NYE-KJEMI1.md).
 *
 * Først spilles hvert forsøk gjennom i riggen, som kontrollerer alle kravene i stegene. Deretter regner vi slik eleven gjør, med de tallene
 * instrumentene viste, og sammenlikner med fasit. Er noe rødt her fordi motoren gjør feil, skal motoren rettes, ikke kravet.
 */
import { describe, expect, test } from 'vitest';
import { KJEMI1_C } from '../src/handbook/forsok/kjemi1-c.ts';
import { finnForsok, REKKEFOLGE } from '../src/handbook/index.ts';
import { feiltekst, kjorForsok, type Rapport } from './handbok-rigg.ts';

const TID = 300_000;
const rapporter = new Map<string, Rapport>();
/** Hvert forsøk regnes ut én gang og brukes av alle testene. Grensa er romslig, for testene kjører ofte ved siden av andre. */
const kjor = (id: string): Rapport => {
  let r = rapporter.get(id);
  if (!r) rapporter.set(id, (r = kjorForsok(KJEMI1_C.find((f) => f.id === id)!, { maksSek: 240 })));
  return r;
};
const les = (id: string, navn: string): number => {
  const m = kjor(id).steg.flatMap((s) => s.malinger).find((x) => x.navn === navn);
  if (!m) throw new Error(`${id}: fant ikke målingen «${navn}»`);
  return m.verdi;
};
/** Verdien skal ligge innenfor fasit ± pst prosent. */
const naer = (verdi: number, fasit: number, pst: number) => { expect(Math.abs(verdi / fasit - 1) * 100, `${verdi} skulle vært ${fasit} ± ${pst} %`).toBeLessThanOrEqual(pst); };
const mellom = (verdi: number, min: number, maks: number) => { expect(verdi).toBeGreaterThanOrEqual(min); expect(verdi).toBeLessThanOrEqual(maks); };

test('forsøkene er med i håndboka, og alt de viser til, finnes', () => {
  expect(KJEMI1_C.map((f) => f.id)).toEqual(['molar-masse-butan', 'gravimetri-sulfat', 'titrering-svak-base', 'totalsyre-juice', 'kobberoksid-karbon', 'temperatur-reaksjonsfart']);
  for (const f of KJEMI1_C) {
    expect(REKKEFOLGE.kjemi1).toContain(f.id);
    for (const id of f.relatert ?? []) expect(finnForsok(id), `${f.id} viser til ${id}`).toBeDefined();
  }
});

describe('kjemi 1, nye forsøk: stegene', () => {
  test.each(KJEMI1_C.map((f) => [f.id, f] as const))('%s', (id, f) => {
    const r = kjor(id);
    expect(r.feil.map(feiltekst)).toEqual([]);
    expect(r.steg).toHaveLength(f.steg.length);
  }, TID);
});

describe('kjemi 1, nye forsøk: elevens utregning stemmer med fasit', () => {
  test('lightergass: pV = nRT gir 58 g/mol, og 2–3 % for lite uten vanndampen', () => {
    const id = 'molar-masse-butan', T = les(id, 'Temperatur i vannet') + 273.15, veid = ['før måling 1', 'etter måling 1', 'etter måling 2', 'etter måling 3'].map((n) => les(id, `Lighter ${n}`));
    const M = (p: number) => [1, 2, 3].map((i) => ((veid[i - 1] - veid[i]) * 8.314 * T) / (p * les(id, `Volum ${i}`) * 1e-6)), snitt = (x: number[]) => x.reduce((a, b) => a + b) / 3;
    for (const m of M(101325 - 2339)) mellom(m, 56.6, 59.6);
    naer(snitt(M(101325 - 2339)), 58.12, 1.5);
    mellom(1 - snitt(M(101325)) / snitt(M(101325 - 2339)), 0.02, 0.03);
  }, TID);

  test('kobber av kobberoksid: røret mister 0,55 g karbondioksid og gir 1,60 g kobber', () => {
    const id = 'kobberoksid-karbon', tom = les(id, 'Tomt rør'), for_ = les(id, 'Rør før'), etter = les(id, 'Rør etter');
    naer(for_ - tom, 2.2, 1);
    mellom(for_ - etter, 0.52, 0.58);
    // Det som er igjen, er kobber og karbonet som var til overs.
    const n = (for_ - etter) / 44.01; naer(n * 2 * 63.55, 1.6, 3); naer(etter - tom, 1.6 + 0.2 - n * 12.01, 3);
  }, TID);

  test('gravimetri: massen av bariumsulfat gir 0,100 mol/L sulfat', () => {
    const id = 'gravimetri-sulfat', tom = les(id, 'Urglass og tørt papir'), torr = les(id, 'Etter tørking');
    naer((torr - tom) / 233.39 / 0.05, 0.1, 0.5); // analysevekta viser milligram
    expect(Math.abs(les(id, 'Etter 15 minutter til') - torr)).toBeLessThanOrEqual(0.0021); // tørket til konstant masse
  }, TID);

  test('salmiakk: metylrødt gir 10,0 % ammoniakk, og fenolftalein gir for lite', () => {
    const id = 'titrering-svak-base', V = (navn: string) => les(id, `Sluttvolum, ${navn}`) - les(id, `Startvolum, ${navn}`);
    // Masseprosenten i flaska: V · c / prøve · fortynning · M / tetthet
    const prosent = (v: number) => ((((v * 0.1) / 25) * (500 / 10) * 17.03) / 958) * 100;
    naer(prosent(V('metylrødt')), 10, 1);
    mellom(1 - V('fenolftalein') / V('metylrødt'), 0.035, 0.06); // med 0,5 % indikator, som i skolen, er fargen borte litt før enn med 1 %
  }, TID);

  test('salmiakk: titrerkurven gir pKa for ammonium og et sprang på minst tre pH-enheter', () => {
    const id = 'titrering-svak-base', pH = (v: string) => les(id, `pH ved ${v} mL`);
    mellom(pH('14,0'), 9.35, 9.55); // pKa er 9,40 ved 20 °C
    expect(pH('27,5') - pH('28,2')).toBeGreaterThan(3);
    // Kurven er brattest nær det volumet som indikatoren gir. Litt ammoniakk rekker å fordampe fra det åpne glasset.
    const v = ['27,0', '27,5', '27,7', '27,9', '28,0', '28,1', '28,2', '28,5'], tall = (x: string) => +x.replace(',', '.');
    const fall = v.slice(1).map((b, i) => ({ midt: (tall(b) + tall(v[i])) / 2, bratt: (pH(v[i]) - pH(b)) / (tall(b) - tall(v[i])) }));
    mellom(fall.sort((a, b) => b.bratt - a.bratt)[0].midt, 27.5, 28.2);
  }, TID);

  test('juice: 3,9 g/L eplesyre og 54,6 g/L sitronsyre', () => {
    const id = 'totalsyre-juice', prove = les(id, 'Sluttvolum, prøvetitrering'), e1 = les(id, 'Sluttvolum, eple 1'), e2 = les(id, 'Sluttvolum, eple 2');
    const V1 = e1 - prove, V2 = e2 - e1, Vs = les(id, 'Sluttvolum, sitronsaft') - les(id, 'Startvolum, sitronsaft');
    expect(Math.abs(V1 - V2)).toBeLessThanOrEqual(0.101);
    naer((((V1 + V2) / 2) * 0.1) / 2 / 25 * 134.09, 3.9, 2);
    naer((Vs * 0.1) / 3 / 2.5 * 192.12, 54.6, 1);
    naer(Vs / 2.5 / ((V1 + V2) / 2 / 25), 14.7, 2); // sure protoner per liter
    // Fri H3O+ er en liten brøkdel av det luten finner.
    expect(10 ** -les(id, 'pH i eplejuice') / ((V1 * 0.1) / 25)).toBeLessThan(0.01);
  }, TID);

  test('temperatur: aktiveringsenergien er 54 ± 5 kJ/mol, og farten dobles omtrent for hver tiende grad', () => {
    const id = 'temperatur-reaksjonsfart', C = [10, 20, 30, 40];
    const T = C.map((c) => (les(id, `Temperatur ved start, ${c} °C`) + les(id, `Temperatur ved slutt, ${c} °C`)) / 2 + 273.15), t = C.map((c) => les(id, `Tid, ${c} °C`));
    const x = T.map((k) => 1 / k), y = t.map((s) => Math.log(1 / s)), snitt = (a: number[]) => a.reduce((p, q) => p + q, 0) / a.length;
    const mx = snitt(x), my = snitt(y), stigning = x.reduce((s, xi, i) => s + (xi - mx) * (y[i] - my), 0) / x.reduce((s, xi) => s + (xi - mx) ** 2, 0);
    mellom((-stigning * 8.314) / 1000, 49, 59);
    for (let i = 1; i < 4; i++) mellom((t[i - 1] / t[i]) ** (10 / (T[i] - T[i - 1])), 1.9, 2.3);
  }, TID);
});
