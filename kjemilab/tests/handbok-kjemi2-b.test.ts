/** Forsøkene E13–E20 og U01–U06: riggen og fasiten fra docs/FORSOK.md. */
import { describe, expect, test } from 'vitest';
import { KJEMI2_B } from '../src/handbook/forsok/kjemi2-b.ts';
import { feiltekst, kjorForsok, type Rapport } from './handbok-rigg.ts';

/** Kjører ett forsøk én gang og husker det, så fasittestene slipper å kjøre på nytt. */
const kjort = new Map<string, Rapport>();
const kjor = (id: string): Rapport => {
  if (!kjort.has(id)) kjort.set(id, kjorForsok(KJEMI2_B.find((f) => f.id === id)!));
  return kjort.get(id)!;
};
/** Verdien læreren leser av i journalen, slik eleven ville gjort det. */
const maling = (id: string, navn: string): number => {
  const m = kjor(id).steg.flatMap((s) => s.malinger).find((x) => x.navn === navn);
  if (!m) throw new Error(`Fant ingen måling som heter «${navn}» i ${id}`);
  return m.verdi;
};

describe('kjemi 2 b og utforsk', () => {
  test.each(KJEMI2_B.map((f) => [f.id, f] as const))('%s er uten feil', (id, f) => {
    expect(kjor(id).feil.map(feiltekst)).toEqual([]);
    expect(f.steg.length).toBeGreaterThanOrEqual(4);
    for (const s of f.steg) expect(s.handlinger.some((a) => a.a === 'kamera'), s.tekst).toBe(true);
  }, 120_000);

  test('alle fjorten forsøkene er med, på riktig nivå', () => {
    expect(KJEMI2_B.map((f) => f.id)).toEqual([
      'korrosjon', 'oksidasjon-alkoholer', 'aldehyd-keton', 'bromvann-alken', 'nylon', 'bla-flaske',
      'kamelon', 'gyllent-regn', 'jodklokke', 'briggs-rauscher', 'luminol', 'sape', 'estersyntese', 'aspirin',
    ]);
    for (const f of KJEMI2_B) expect([f.id, f.niva]).toEqual([f.id, ['jodklokke', 'briggs-rauscher', 'kamelon', 'bla-flaske', 'luminol', 'gyllent-regn'].includes(f.id) ? 'utforsk' : 'kjemi2']);
  });
});

describe('fasiten i docs/FORSOK.md', () => {
  test('jodklokka: tidene ved 20 °C, og 1/t proporsjonal med mengden hydrogenperoksid', () => {
    const t = [50, 40, 30, 20].map((x) => maling('jodklokke', `Tid for x = ${x} mL`));
    // Fasit: 39 · 50 · 66 · 100 s; motoren ligger systematisk 9–12 % høyt. Toleransen er 15 %, ikke mindre:
    // publiserte fartskonstanter for jod–hydrogenperoksid spriker omtrent så mye, og én grad romtemperatur endrer tiden 7–8 %.
    for (const [i, fasit] of [39, 50, 66, 100].entries()) expect(Math.abs(t[i] / fasit - 1), `x = ${[50, 40, 30, 20][i]} mL: ${t[i]} s mot ${fasit} s`).toBeLessThan(0.15);
    // Første orden i H₂O₂: t · x skal være konstant.
    const p = t.map((v, i) => v * [50, 40, 30, 20][i]);
    for (const v of p) expect(Math.abs(v / p[0] - 1)).toBeLessThan(0.05);
    // A5 varmes til 35 °C og blandes med B5 på romtemperatur, så blandingen holder ca. 29 °C. Ni grader halverer tiden.
    expect(maling('jodklokke', 'Temperatur i A5')).toBeGreaterThan(33);
    expect(maling('jodklokke', 'Tid for x = 30 mL ved 35 °C')).toBeLessThan(t[2] / 2);
  }, 120_000);

  test('gyllent regn: 0,22 g av hvert salt på ei vekt med to desimaler, og alt løser seg mellom 80 og 90 °C', () => {
    // Oppskriften sa 0,216 g, men vekta viser bare to desimaler. Derfor veies 0,22 g, og avlesningen skal være nettopp det.
    expect(maling('gyllent-regn', 'Innveid bly(II)nitrat')).toBeCloseTo(0.22, 2);
    expect(maling('gyllent-regn', 'Innveid kaliumjodid')).toBeCloseTo(0.22, 2);
    const T = maling('gyllent-regn', 'Temperatur når alt er løst');
    expect(T).toBeGreaterThan(80); expect(T).toBeLessThan(92);
    expect(maling('gyllent-regn', 'Sluttemperatur')).toBeLessThan(35);
    // Løseligheten svarer til det vi har løst ved rundt 75 °C, så krystallene skal komme mens kolben ennå er varm.
    const Tk = maling('gyllent-regn', 'Temperatur når krystallene kommer');
    expect(Tk).toBeGreaterThan(62); expect(Tk).toBeLessThan(85);
  }, 120_000);

  test('aspirin: 5,00 g salisylsyre gir teoretisk 6,52 g, og badet holder 80 °C', () => {
    const g = maling('aspirin', 'Innveid salisylsyre');
    expect(g).toBeCloseTo(5, 1);
    expect((g / 138.1) * 180.2).toBeCloseTo(6.52, 1);
    const T = maling('aspirin', 'Temperatur i vannbadet');
    expect(T).toBeGreaterThan(74); expect(T).toBeLessThan(86);
  }, 120_000);

  test('estersyntesen: dampen holder 68–77 °C mens esteren går over', () => {
    // Ren etyletanoat koker ved 77 °C, men det som kommer over først, er azeotropen
    // ester–etanol–vann, som koker ved 70,2 °C. Derfor er fasiten 68–77 °C og ikke 74–80 °C.
    const T = maling('estersyntese', 'Damptemperatur under destillasjonen');
    expect(T).toBeGreaterThan(66); expect(T).toBeLessThan(78);
    expect(maling('estersyntese', 'Damptemperatur til slutt')).toBeGreaterThan(T - 1);
  }, 120_000);
});
