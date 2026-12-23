/**
 * Naturfag, del 3 (docs/FORSOK-NYE-NATURFAG.md).
 *
 * Først spilles hvert forsøk gjennom i riggen, som kontrollerer alle kravene i stegene. Deretter regner vi slik eleven gjør, med de tallene
 * instrumentene viste, og sammenlikner med fasiten. Er noe rødt her fordi motoren gjør feil, skal motoren rettes, ikke kravet.
 */
import { describe, expect, test } from 'vitest';
import { NATURFAG_C } from '../src/handbook/forsok/naturfag-c.ts';
import { finnForsok, REKKEFOLGE } from '../src/handbook/index.ts';
import type { World } from '../src/lab/world.ts';
import { feiltekst, kjorForsok, type Rapport } from './handbok-rigg.ts';

const TID = 300_000;
const VM = 24.5; // L/mol ved 25 °C
/** Stoffmengder som ingen instrumenter viser, lagret etter hvert steg: 'kolbe2|aq:etanol' → [steg 1, steg 2, …] i mol. */
const MENGDER = ['kolbe2|aq:etanol', 'kolbe3|aq:etanol', 'ror1|aq:stivelse', 'ror2|aq:maltose', 'ror3|aq:stivelse', 'ror4|aq:stivelse', 'ror5|aq:stivelse', 'ror6|aq:stivelse', 'rundkolbe|g:NH3'];
const VOLUM = ['rundkolbe'];
interface Kjoring { r: Rapport; n: Record<string, number[]>; V: Record<string, number[]> }
const rapporter = new Map<string, Kjoring>();
/** Hvert forsøk regnes ut én gang og brukes av alle testene. Grensa er romslig, for testene kjører ofte ved siden av andre. */
const kjor = (id: string): Kjoring => {
  let k = rapporter.get(id);
  if (!k) {
    const n: Kjoring['n'] = {}, V: Kjoring['V'] = {};
    const etterSteg = (_: number, w: World) => {
      for (const f of MENGDER) { const [o, ref] = f.split('|'), m = w.objekt(o)?.mix; (n[f] ??= []).push(m ? m.mol(ref) : 0); }
      for (const o of VOLUM) (V[o] ??= []).push(w.objekt(o)?.mix?.volume ?? 0);
    };
    rapporter.set(id, (k = { r: kjorForsok(NATURFAG_C.find((f) => f.id === id)!, { maksSek: 240, etterSteg }), n, V }));
  }
  return k;
};
const les = (id: string, navn: string): number => {
  const m = kjor(id).r.steg.flatMap((s) => s.malinger).find((x) => x.navn === navn);
  if (!m) throw new Error(`${id}: fant ikke målingen «${navn}»`);
  return m.verdi;
};
const mellom = (v: number, min: number, max: number) => { expect(v).toBeGreaterThanOrEqual(min); expect(v).toBeLessThanOrEqual(max); };
/** Verdien skal ligge innenfor fasit ± pst prosent. */
const naer = (verdi: number, fasit: number, pst: number) => { expect(Math.abs(verdi / fasit - 1) * 100, `${verdi} skulle vært ${fasit} ± ${pst} %`).toBeLessThanOrEqual(pst); };

test('alle er med i håndboka, og alle henvisningene finnes', () => {
  expect(NATURFAG_C.map((f) => f.id).sort()).toEqual(['ammoniakk-framstilling', 'amylase-stivelse', 'gjaring-karbondioksid', 'ledningsevne-stoffer', 'termisk-spalting']);
  for (const f of NATURFAG_C) {
    expect(REKKEFOLGE.naturfag).toContain(f.id);
    for (const id of f.relatert ?? []) expect(finnForsok(id), `${f.id} viser til ${id}`).toBeDefined();
  }
});

describe('naturfag del 3: stegene', () => {
  test.each(NATURFAG_C.map((f) => [f.id, f] as const))('%s', (id, f) => {
    const { r } = kjor(id);
    expect(r.feil.map(feiltekst)).toEqual([]);
    expect(r.steg).toHaveLength(f.steg.length);
  }, TID);
});

describe('naturfag del 3: elevens utregning stemmer med fasiten', () => {
  test('gjæring: temperaturen avgjør, og bare et par prosent av sukkeret er brukt', () => {
    const id = 'gjaring-karbondioksid', luft = les(id, '40 °C uten gjær etter 10 min');
    const varm = les(id, '40 °C etter 10 min') - luft, kald = les(id, '20 °C etter 10 min') - les(id, 'Luft fra proppen');
    mellom(varm, 25, 38); mellom(kald, 2.5, 9);
    mellom(varm / kald, 4, 9);
    // På 60 °C dør gjæren: ikke mer etter 10 enn etter 3 minutter.
    expect(les(id, '60 °C etter 10 min')).toBeLessThanOrEqual(les(id, '60 °C etter 3 min') + 0.5);
    // 1 mol sakkarose gir 4 mol CO2.
    const sukker = (varm / 1000 / VM / 4) * 342.3;
    naer(sukker, 0.11, 15);
    mellom((100 * sukker) / les(id, 'Masse sukker'), 1.6, 2.7);
    // Selve gjæringen, målt på etanolen, går omtrent tre ganger så fort.
    const { n } = kjor(id); mellom(n['kolbe2|aq:etanol'].at(-1)! / n['kolbe3|aq:etanol'].at(-1)!, 2.4, 3.8);
    mellom(les(id, 'Tid til kalkvannet er blakt') / 60, 3, 6);
  }, TID);

  test('amylase: 0,050 g stivelse blir til 0,053 g maltose, og pH og temperatur avgjør farten', () => {
    const id = 'amylase-stivelse', { n } = kjor(id);
    mellom(les(id, 'Isbad'), -0.5, 5); mellom(les(id, 'Bad på 37 °C'), 36, 39); mellom(les(id, 'Bad på 80 °C'), 77, 83);
    // Fem dråper à 0,05 mL av 8 mL er tatt ut underveis (3 %).
    naer(n['ror2|aq:maltose'][3] * 342.3, 0.053, 5);
    const start = 0.05 / 162.1;
    // Kontrollen uten enzym mister ingenting. (Jodet binder litt av stivelsen i steg 5, så vi ser på steg 4.)
    naer(n['ror4|aq:stivelse'][3], start, 1);
    // Igjen etter 5 min: pH 4 omtrent 73 %, pH 10 omtrent 91 %. Etter 8 min: isvann omtrent 64 %, 80 °C omtrent 57 %.
    mellom(n['ror5|aq:stivelse'][3] / start, 0.6, 0.85); mellom(n['ror6|aq:stivelse'][3] / start, 0.8, 0.98);
    mellom(n['ror1|aq:stivelse'][5] / start, 0.5, 0.8); expect(n['ror3|aq:stivelse'][5] / start).toBeGreaterThan(0.4);
  }, TID);

  test('ledningsevne: metallene leder likt, og saltsyra leder 65–85 ganger bedre enn etansyra', () => {
    const id = 'ledningsevne-stoffer', I = (s: string) => les(id, `Strøm, ${s}`), k = (s: string) => les(id, `Ledningsevne, ${s}`);
    for (const m of ['kobber', 'sink', 'jern']) naer(I(m), I('karbonstav'), 1);
    naer(I('kobber'), 300, 5);
    for (const s of ['tørt salt', 'destillert vann', 'sukkervann']) expect(I(s)).toBeLessThan(0.1);
    mellom(I('NaCl 1,0 mol/L'), 180, 260); mellom(I('NaCl 0,10 mol/L'), 80, 140); mellom(I('HCl 0,10 mol/L'), 150, 230); mellom(I('etansyre 0,10 mol/L'), 3, 15);
    mellom(k('NaCl 0,10 mol/L'), 9, 10); mellom(k('HCl 0,10 mol/L'), 33, 37); mellom(k('etansyre 0,10 mol/L'), 0.42, 0.52); mellom(k('springvann'), 0.05, 0.2);
    mellom(k('HCl 0,10 mol/L') / k('etansyre 0,10 mol/L'), 65, 85);
    const rekke = ['sukkervann', 'springvann', 'etansyre 0,10 mol/L', 'NaCl 0,10 mol/L', 'HCl 0,10 mol/L', 'NaCl 1,0 mol/L'].map(k);
    expect(rekke).toEqual([...rekke].sort((a, b) => a - b));
  }, TID);

  test('termisk spalting: massetapet er 37 % for natron og 28 % for kobberkarbonat', () => {
    const id = 'termisk-spalting';
    const tap = (tom: string, full: string, etter: string) => (100 * (les(id, full) - les(id, etter))) / (les(id, full) - les(id, tom));
    // Vekta viser 0,01 g, og det kan være litt fukt igjen i røret.
    mellom(tap('Rør 1, tomt', 'Rør 1 med natron', 'Rør 1 etter oppvarming'), 34.5, 37.5);
    mellom(tap('Rør 2, tomt', 'Rør 2 med kobberkarbonat', 'Rør 2 etter oppvarming'), 25.5, 29.5);
    expect(les(id, 'Tid til kalkvannet er hvitt')).toBeLessThan(45);
    mellom(les(id, 'Tid til boblingen stopper') / 60, 1.5, 4.5);
  }, TID);

  test('ammoniakk: vannet som suges inn, svarer til gassen som var i kolben', () => {
    const id = 'ammoniakk-framstilling', { n, V } = kjor(id);
    naer(les(id, 'Masse NH₄Cl') / 53.49, 0.0374, 1);
    const gass = n['rundkolbe|g:NH3'][4], inn = V.rundkolbe[5] - 2;
    // Kolben rommer 320 mL. Vannet kan ikke fylle mer enn ammoniakken gjorde, og noe siver ut mens kolben er åpen.
    mellom((gass * VM) / 0.32, 0.2, 0.45);
    mellom(inn / (gass * VM * 1000), 0.55, 1.05);
  }, TID);
});
