/**
 * Strømforsøkene S01–S15 (docs/FORSOK-STROM.md).
 *
 * Først spilles hvert forsøk gjennom i riggen, som kontrollerer alle kravene i stegene. Deretter regner vi slik eleven gjør, med de tallene
 * instrumentene viste, og sammenlikner med fysikken. Er noe rødt her fordi motoren gjør feil, skal motoren rettes, ikke kravet.
 */
import { describe, expect, test } from 'vitest';
import { STROM } from '../src/handbook/forsok/strom.ts';
import { finnForsok, REKKEFOLGE } from '../src/handbook/index.ts';
import type { World } from '../src/lab/world.ts';
import { feiltekst, kjorForsok, type Rapport } from './handbok-rigg.ts';

const TID = 300_000;
/** Tilstander som ingen instrumenter viser, lagret etter hvert steg: 'motor.rpm' → [steg 1, steg 2, …]. */
const FELT = ['motor.rpm', 'kompass.vinkel', 'motstand.T', 'pare1.lyser', 'pare2.lyser', 'spole600.binders', 'spole200.binders', 'sikring.rok'];
const rapporter = new Map<string, { r: Rapport; felt: Record<string, number[]> }>();
/** Hvert forsøk regnes ut én gang og brukes av alle testene. Grensa er romslig, for testene kjører ofte ved siden av andre. */
const kjor = (id: string) => {
  let k = rapporter.get(id);
  if (!k) {
    const felt: Record<string, number[]> = {}, etterSteg = (_: number, w: World) => { for (const f of FELT) { const [o, n] = f.split('.'), v = w.objekt(o)?.state[n]; (felt[f] ??= []).push(typeof v === 'number' ? v : Number(!!v)); } };
    rapporter.set(id, (k = { r: kjorForsok(STROM.find((f) => f.id === id)!, { maksSek: 240, etterSteg }), felt }));
  }
  return k;
};
const les = (id: string, navn: string): number => {
  const m = kjor(id).r.steg.flatMap((s) => s.malinger).find((x) => x.navn === navn);
  if (!m) throw new Error(`${id}: fant ikke målingen «${navn}»`);
  return m.verdi;
};
/** Verdien skal ligge innenfor fasit ± pst prosent. */
const naer = (verdi: number, fasit: number, pst: number) => { expect(Math.abs(verdi / fasit - 1) * 100, `${verdi} skulle vært ${fasit} ± ${pst} %`).toBeLessThanOrEqual(pst); };

test('alle femten er med i håndboka, i rekkefølgen fra docs/FORSOK-STROM.md', () => {
  expect(STROM.map((f) => f.id)).toEqual(REKKEFOLGE.naturfag.slice(-STROM.length));
  for (const f of STROM) for (const id of f.relatert ?? []) expect(finnForsok(id), `${f.id} viser til ${id}`).toBeDefined();
});

describe('strøm: stegene', () => {
  test.each(STROM.map((f) => [f.id, f] as const))('%s', (id, f) => {
    const { r } = kjor(id);
    expect(r.feil.map(feiltekst)).toEqual([]);
    expect(r.steg).toHaveLength(f.steg.length);
  }, TID);
});

describe('strøm: elevens utregning stemmer med fysikken', () => {
  test('strømmen er den samme før og etter pæra', () => { expect(les('enkel-krets', 'Strøm før pæra')).toBe(les('enkel-krets', 'Strøm etter pæra')); }, TID);

  test('Kirchhoff: spenningene i serie og strømmene i parallell legges sammen', () => {
    const id = 'serie-og-parallell';
    naer(les(id, 'Spenning over pære 1 i serie') + les(id, 'Spenning over pære 2 i serie'), 6, 1);
    naer(les(id, 'Strøm i parallell'), 2 * les(id, 'Strøm når pære 2 er tatt ut'), 1);
  }, TID);

  test('motstanden følger Ohms lov, og det gjør ikke pæra', () => {
    const id = 'ohms-lov';
    for (const U of [2, 4, 6, 8, 10]) naer((1000 * les(id, `Spenning over motstanden ved ${U} V`)) / les(id, `Strøm gjennom motstanden ved ${U} V`), 100, 0.5);
    const R = ['0,5', '1', '2', '3', '4', '5', '6'].map((U) => les(id, `Spenning over pæra ved ${U} V`) / les(id, `Strøm gjennom pæra ved ${U} V`));
    for (let i = 1; i < R.length; i++) expect(R[i]).toBeGreaterThan(R[i - 1]);
    naer(R.at(-1)!, 24, 2);
  }, TID);

  test('motstander i serie og parallell, og spenningsdeleren', () => {
    const id = 'motstander-fargekoder', r1 = les(id, 'R₁'), r2 = les(id, 'R₂');
    naer(les(id, 'R₁ og R₂ i serie'), r1 + r2, 0.2);
    naer(les(id, 'R₁ og R₂ i parallell'), 1 / (1 / r1 + 1 / r2), 0.2);
    naer(les(id, 'Spenning over R₂ (470 Ω)') / les(id, 'Spenning over R₁ (220 Ω)'), r2 / r1, 0.2);
  }, TID);

  test('effekten firedobles, og virkningsgraden er best med isolasjon', () => {
    const id = 'varmespiral', P = (U: number) => les(id, `Spenning ved ${U} V`) * les(id, `Strøm ved ${U} V`);
    naer(P(12), 4 * P(6), 1);
    const eta = (glass: string, t: string) => (150 * 4.18 * (les(id, `Sluttemperatur, ${glass}`) - les(id, `Starttemperatur, ${glass}`))) / (P(12) * les(id, t));
    const kopp = eta('isoporkopp', 'Tid med strøm på'), glass = eta('begerglass', 'Tid med strøm på, begerglass');
    naer(kopp, 0.98, 2); naer(glass, 0.89, 3);
    expect(kopp).toBeLessThan(1);
  }, TID);

  test('motoren: turtallet følger spenningen, strømmen følger belastningen', () => {
    const rpm = kjor('motor-og-propell').felt['motor.rpm'];
    naer(rpm[1], 2 * rpm[0], 5);
    naer(-rpm[3], rpm[2], 1);
    expect(les('motor-og-propell', 'Strøm med propell, 3 V')).toBeGreaterThan(6 * les('motor-og-propell', 'Strøm uten propell, 3 V'));
  }, TID);

  test('elektromagneten: strøm, jern og vindinger', () => {
    const { felt } = kjor('elektromagnet'), a = felt['spole600.binders'], b = felt['spole200.binders'];
    expect(a[2]).toBeGreaterThan(2 * a[1]); expect(a[3]).toBe(0); expect(a[4]).toBeLessThanOrEqual(2); expect(b[5]).toBeLessThan(a[2] / 2);
  }, TID);

  test('kompasset: tan φ = B(ledning) / B(jord)', () => {
    const v = kjor('orsted-kompass').felt['kompass.vinkel'], I = les('orsted-kompass', 'Strøm mot sør'), tan = (x: number) => Math.tan(Math.abs(x));
    naer(tan(v[1]) * 15e-6, (2e-7 * I) / 0.0245, 5); // ledningen ligger 2,4–2,5 cm over nåla
    naer(tan(v[1]), 2 * tan(v[2]), 2);
    naer(v[3], -v[1], 1);
  }, TID);

  test('generatoren: spenningen følger farten, og energien i kondensatoren', () => {
    const id = 'handgenerator', U1 = les(id, 'Spenning ved 1 omdreining i sekundet');
    naer(U1, 2 * les(id, 'Spenning ved 0,5 omdreininger i sekundet'), 1);
    naer(les(id, 'Spenning over kondensatoren etter 30 s'), U1, 2);
  }, TID);

  test('lysdioden: formotstanden bestemmer strømmen', () => {
    const id = 'led-formotstand';
    naer(les(id, 'Strøm med 330 Ω, rød'), (1000 * les(id, 'Spenning over 330 Ω')) / 330, 1);
    expect(les(id, 'Spenning over blå lysdiode')).toBeGreaterThan(les(id, 'Spenning over rød lysdiode') + 0.8);
  }, TID);

  test('sikringen på 0,5 A (F) holder med én pære, og går ved 1,7 A og ved kortslutning', () => {
    // IEC 60127-2 (F): minst 60 min ved 1,5 · In, 0,05–2 s ved 2,75 · In og 0,01–0,3 s ved 4 · In. Fire pærer er 3,3 · In.
    expect(kjor('sikring-kortslutning').felt['sikring.rok'].slice(0, 5)).toEqual([0, 0, 1, 0, 1]);
    expect((4 * les('sikring-kortslutning', 'Strøm med 1 pære')) / 0.5).toBeGreaterThan(2.75);
  }, TID);

  test('sitronene og de galvaniske cellene: spenningene legges sammen i serie', () => {
    naer(les('sitronbatteri', 'Spenning, fire sitroner i serie'), 4 * les('sitronbatteri', 'Spenning, én sitron'), 3);
    naer(les('galvanisk-celle-motor', 'Spenning, to celler i serie'), 2 * les('galvanisk-celle-motor', 'Spenning, én celle uten belastning'), 1);
    naer(les('galvanisk-celle-motor', 'Spenning, én celle uten belastning'), 1.1, 1);
  }, TID);

  test('elektrolysen: Faradays lov og 2 : 1', () => {
    const id = 'elektrolyse-samle-gass', H2 = les(id, 'Volum hydrogen'), Q = les(id, 'Strøm ved 12 V') * les(id, 'Tid med strøm på');
    naer(H2, (Q / 2 / 96485) * 24.05e3, 8); // vanndamp, og avlesning til nærmeste halve mL
    naer(H2 / les(id, 'Volum oksygen'), 2, 10);
  }, TID);
});
