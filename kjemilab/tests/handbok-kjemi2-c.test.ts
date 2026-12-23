/**
 * Kjemi 2, tredje del (E21–E30 i docs/FORSOK-NYE-KJEMI2.md).
 *
 * Først spilles hvert forsøk gjennom i riggen, som kontrollerer alle kravene i stegene. Deretter regner vi slik eleven gjør, med de tallene
 * instrumentene viste, og sammenlikner med fasiten. Er noe rødt her fordi motoren gjør feil, skal motoren rettes, ikke kravet.
 */
import { describe, expect, test } from 'vitest';
import { KJEMI2_C } from '../src/handbook/forsok/kjemi2-c.ts';
import { finnForsok, REKKEFOLGE } from '../src/handbook/index.ts';
import type { World } from '../src/lab/world.ts';
import { feiltekst, kjorForsok, type Rapport } from './handbok-rigg.ts';

const TID = 300_000, F = 96485, R = 8.314;
const rapporter = new Map<string, Rapport>();
/** Det eleven ser uten et instrument, lagret underveis: smelteområdene i lupa, og flekkene på plata under UV-lampa. */
const smelt: Record<string, { fra: number; til: number }> = {};
let flekker: { x: number; cm: number; id: string }[] = [], front = 0;
const SE: Record<string, (nr: number, w: World) => void> = {
  'omkrystallisering-smeltepunkt': (_nr, w) => { for (const id of ['kap1', 'kap2']) { const s = w.objekt(id)?.state; if (s?.smeltSlutt) smelt[id] = { fra: s.smeltStart, til: s.smeltSlutt }; } },
  'tynnsjiktkromatografi': (nr, w) => { const s = w.objekt('tlc')!.state; if (nr === 6) { front = s.front - 1.5; flekker = s.flekker.filter((f: { mengde: number }) => f.mengde > 0).map((f: { x: number; y: number; id: string }) => ({ x: f.x, cm: f.y - 1.5, id: f.id })); } },
};
/** Hvert forsøk regnes ut én gang og brukes av begge testene. Grensa er romslig, for testene kjører ofte ved siden av andre. */
const rapport = (id: string): Rapport => {
  let r = rapporter.get(id);
  if (!r) rapporter.set(id, (r = kjorForsok(KJEMI2_C.find((f) => f.id === id)!, { maksSek: 240, etterSteg: (nr, w) => SE[id]?.(nr, w) })));
  return r;
};
const malinger = (id: string) => rapport(id).steg.flatMap((s) => s.malinger);
const les = (id: string, navn: string): number => {
  const m = malinger(id).find((x) => x.navn === navn);
  if (!m) throw new Error(`${id}: fant ikke målingen «${navn}»`);
  return m.verdi;
};
/** Verdien skal ligge innenfor fasit ± slingring. */
const naer = (verdi: number, fasit: number, slingring: number) => { expect(verdi).toBeGreaterThanOrEqual(fasit - slingring); expect(verdi).toBeLessThanOrEqual(fasit + slingring); };
/** Beste rette linje gjennom punktene. */
const linje = (x: number[], y: number[]) => {
  const n = x.length, mx = x.reduce((a, b) => a + b, 0) / n, my = y.reduce((a, b) => a + b, 0) / n;
  const a = x.reduce((s, xi, i) => s + (xi - mx) * (y[i] - my), 0) / x.reduce((s, xi) => s + (xi - mx) ** 2, 0);
  return { a, b: my - a * mx };
};

test('forsøkene kommer i rekkefølgen fra håndboka, og «relatert» viser til forsøk som finnes', () => {
  const ider = KJEMI2_C.map((f) => f.id);
  expect(ider).toEqual(['oksygen-i-vann-winkler', 'hydrogenperoksid-permanganat', 'konsentrasjonscelle-nernst', 'brenselcelle', 'blyakkumulator', 'omkrystallisering-smeltepunkt', 'tynnsjiktkromatografi', 'fartslov-krystallfiolett', 'indikator-pka', 'anodisering-aluminium']);
  for (const id of ider) expect(REKKEFOLGE.kjemi2).toContain(id);
  const alle = new Set(Object.values(REKKEFOLGE).flat());
  for (const f of KJEMI2_C) for (const r of f.relatert ?? []) expect(alle, `${f.id} → ${r}`).toContain(r);
  for (const id of ider) expect(finnForsok(id)?.id).toBe(id);
});

describe('kjemi 2, del 3: stegene', () => {
  test.each(KJEMI2_C.map((f) => [f.id, f] as const))('%s', (id, f) => {
    const r = rapport(id);
    expect(r.feil.map(feiltekst)).toEqual([]);
    expect(r.steg).toHaveLength(f.steg.length);
  }, TID);
});

describe('kjemi 2, del 3: elevens utregning treffer fasiten', () => {
  test('luftet vann er mettet med oksygen, kokt vann er nesten tomt', () => {
    const id = 'oksygen-i-vann-winkler';
    /** mg O2 per liter, med tillegg for plassen reagensene tok i flaska (140 mL vann ble 145 mL). */
    const mg = (V: number) => ((0.01 * V) / 4 / 100) * 32.0 * 1000 * (145 / 140);
    naer(mg(les(id, 'Sluttvolum, luftet vann') - les(id, 'Startvolum')), 9.2, 0.5); // metning ved 19,6 °C
    const kokt = mg(les(id, 'Sluttvolum, kokt vann') - les(id, 'Sluttvolum, luftet vann'));
    expect(kokt).toBeGreaterThan(0.2); expect(kokt).toBeLessThan(2);
  }, TID);

  test('apotekets hydrogenperoksid er på 3,0 %', () => {
    const id = 'hydrogenperoksid-permanganat', s = les(id, 'Startvolum'), s1 = les(id, 'Sluttvolum, første titrering'), s2 = les(id, 'Sluttvolum, andre titrering');
    expect(Math.abs(s2 - s1 - (s1 - s))).toBeLessThanOrEqual(0.1);
    const V = (s2 - s) / 2, c = ((0.02 * V * 2.5) / 25) * 25;
    naer(c, 0.88, 0.02);
    naer((c * 34.01) / 10, 3.0, 0.07);
  }, TID);

  test('konsentrasjonscella følger Nernsts likning, og avslører den ukjente løsningen', () => {
    const id = 'konsentrasjonscelle-nernst', T = les(id, 'Temperatur') + 273.15;
    const lg = [1, 2, 3], E = ['A mot B', 'A mot C', 'A mot D'].map((n) => les(id, n)), l = linje(lg, E);
    naer(l.a, ((R * T * Math.LN10) / (2 * F)) * 1000, 1.5); // stigningstallet er 29,1 mV per tidel, altså to elektroner
    naer((R * T * Math.LN10) / (l.a / 1000) / F, 2, 0.1);
    naer(les(id, 'A mot A'), 0, 1);
    naer(les(id, 'A mot D, ledningene byttet om'), -les(id, 'A mot D'), 0.5);
    naer(0.1 * 10 ** (-(les(id, 'A mot ukjent') - l.b) / l.a) * 1000, 2.0, 0.15); // mmol/L, lest av på linja
  }, TID);

  test('brenselcella: Faraday stemmer, effekten har en topp, og lite av energien kommer tilbake', () => {
    const id = 'brenselcelle', Q = les(id, 'Strøm under elektrolysen') * les(id, 'Tid'), mLgass = (q: number) => (q / (2 * F)) * 24060;
    naer(les(id, 'Volum hydrogen'), mLgass(Q), 0.4);
    naer(les(id, 'Volum hydrogen') / les(id, 'Volum oksygen'), 2.1, 0.25);
    const last: [string, number][] = [['10 kΩ', 10000], ['1 kΩ', 1000], ['470 Ω', 470], ['220 Ω', 220], ['100 Ω', 100], ['47 Ω', 47]];
    const U = last.map(([n]) => les(id, `Spenning, ${n}`)), P = last.map(([, r], i) => (U[i] ** 2 / r) * 1000);
    expect(U[0]).toBeLessThan(les(id, 'Tomgangsspenning'));
    for (let i = 1; i < U.length; i++) expect(U[i]).toBeLessThan(U[i - 1]);
    last.forEach(([n, r], i) => naer(les(id, `Strøm, ${n}`), (U[i] / r) * 1000, 0.15)); // Ohms lov stemmer. Amperemeteret har et par ohm selv, så strømmen er litt lavere enn U/R
    const topp = P.indexOf(Math.max(...P));
    expect(topp).toBeGreaterThanOrEqual(2); expect(topp).toBeLessThanOrEqual(4);
    naer(P[topp], 0.95, 0.35);
    const brukt = les(id, 'Hydrogen før') - les(id, 'Hydrogen etter');
    naer(brukt, mLgass((les(id, 'Strøm etter 15 min') / 1000) * 900), 0.15);
    naer(U[4] / les(id, 'Spenning under elektrolysen'), 0.08, 0.04);
  }, TID);

  test('blyakkumulatoren: nesten alt kommer ut etter kort lading, under halvparten etter lang', () => {
    const id = 'blyakkumulator', alle = malinger(id);
    /** Arealet under kurven, slik eleven finner det med målinger for hvert tidspunkt. */
    const areal = (p: [number, number][]) => p.slice(1).reduce((s, [t, y], i) => s + ((y + p[i][1]) / 2) * (t - p[i][0]), 0);
    const serie = (hva: string, runde: string): [number, number][] => {
      const p = alle.filter((m) => m.navn.startsWith(`${hva}, ${runde},`)).map((m): [number, number] => [Number(/ (\d+) s$/.exec(m.navn)![1]), m.verdi]);
      return [[0, p[0][1]], ...p];
    };
    const runde = (navn: string, t: number) => {
      const inn = serie('Ladespenning', navn), ut = serie('Utladespenning', navn); ut.push([les(id, `Utladetid, ${navn}`), 1]);
      const I = les(id, `Ladestrøm, ${navn}`), Qinn = I * t, Qut = areal(ut) / 10;
      return { Qut, ladning: Qut / Qinn, energi: areal(ut.map(([x, u]) => [x, u * u])) / 10 / (I * areal(inn)) };
    };
    naer(les(id, 'Tomgangsspenning'), 1.95, 0.05); // 1,92 V i likevekt i 1,0 mol/L syre (Craig og Vinal 1940, tabell 3), litt høyere rett etter lading
    naer(les(id, 'Utladespenning, runde 1, 5 s'), 1.8, 0.1);
    const r1 = runde('runde 1', 120), r2 = runde('runde 2', 240), r3 = runde('runde 3', 480);
    naer(r1.ladning, 0.98, 0.06); naer(r1.energi, 0.82, 0.08);
    expect(r2.ladning).toBeLessThan(r1.ladning - 0.1);
    expect(r3.ladning).toBeLessThan(0.5); expect(r3.energi).toBeLessThan(0.35);
    naer(r3.Qut / r2.Qut, 1, 0.1); // kapasiteten er den samme: mer lading hjelper ikke
  }, TID);

  test('avfargingen er av første orden både i fargestoff og hydroksid', () => {
    const id = 'fartslov-krystallfiolett', alle = malinger(id);
    const k1 = ['0,010', '0,020', '0,040', '0,100'].map((c) => {
      const p = alle.filter((m) => m.navn.startsWith(`A(590), ${c} M`)).map((m) => [Number(/ (\d+) s$/.exec(m.navn)![1]), Math.log(m.verdi)]);
      expect(p.length).toBeGreaterThanOrEqual(5);
      const l = linje(p.map((q) => q[0]), p.map((q) => q[1]));
      for (const [t, y] of p) naer(y, l.a * t + l.b, 0.03); // ln A mot t er en rett linje
      return -l.a;
    });
    const c = [0.01, 0.02, 0.04, 0.1];
    naer(linje(c.map(Math.log), k1.map(Math.log)).a, 1, 0.1);
    k1.forEach((k, i) => naer(k / c[i], 0.115, 0.025)); // avtar litt med ionestyrken
    naer(Math.LN2 / k1[0], 600, 100);
  }, TID);

  test('pKa til bromtymolblått er omtrent 7,1', () => {
    const id = 'indikator-pka', syre = les(id, 'A(617), HCl'), base = les(id, 'A(617), NaOH');
    const pH = Array.from({ length: 9 }, (_, i) => les(id, `pH, glass ${i + 1}`)), lg = pH.map((_, i) => { const A = les(id, `A(617), glass ${i + 1}`); return Math.log10((A - syre) / (base - A)); });
    const pKa = pH.map((p, i) => p - lg[i]);
    naer(pKa.reduce((a, b) => a + b, 0) / 9, 7.05, 0.15);
    expect(Math.max(...pKa) - Math.min(...pKa)).toBeLessThan(0.2);
    naer(linje(pH, lg).a, 1, 0.1);
  }, TID);

  test('omkrystallisert benzosyre smelter skarpt ved 122 °C, og blandingen lavere og bredere', () => {
    const id = 'omkrystallisering-smeltepunkt';
    naer(les(id, 'Urglass med tørt produkt') - les(id, 'Tomt urglass'), 1.68, 0.07); // 2,00 g − 0,14 g i 80 mL kaldt vann − 0,09 g i filteret − 0,08 g på glass og papir. Elever får 75–85 %
    naer(smelt.kap1.fra, 122.4, 1); expect(smelt.kap1.til - smelt.kap1.fra).toBeLessThan(1.5);
    // Når alt er smeltet, gir K · b = 8,8 · 0,381 en senkning på 3,4 °C.
    naer(smelt.kap1.til - smelt.kap2.til, 3.4, 1.2); expect(smelt.kap2.til - smelt.kap2.fra).toBeGreaterThan(3);
  }, TID);

  test('tabletten gir to flekker, i samme høyde som paracetamol og koffein', () => {
    rapport('tynnsjiktkromatografi');
    const Rf = (x: number) => flekker.filter((f) => Math.abs(f.x - x) < 0.02).map((f) => f.cm / front).sort((a, b) => b - a), [asa, para, koffein, prove] = [0.15, 0.38, 0.62, 0.85].map(Rf);
    expect([asa, para, koffein].map((r) => r.length)).toEqual([1, 1, 1]);
    naer(asa[0], 0.45, 0.07); naer(para[0], 0.24, 0.07); naer(koffein[0], 0.08, 0.07);
    expect(prove).toHaveLength(2); naer(prove[0], para[0], 0.01); naer(prove[1], koffein[0], 0.01);
  }, TID);

  test('oksidlaget følger Faradays lov: 8 µm og 18 mg', () => {
    const id = 'anodisering-aluminium', I = [10, 20, 30, 40].map((m) => les(id, `Strøm etter ${m} min`) / 1000), Q = (I.reduce((a, b) => a + b, 0) / 4) * 2400;
    naer(I[3], I[0], 0.005); // strømmen er jevn
    const n = Q / (6 * F); naer(((n * 101.96) / (15.7 * 3)) * 1e4, 8.4, 0.6);
    naer((les(id, 'Strimmel 1 etter') - les(id, 'Strimmel 1 før')) * 1000, n * 3 * 16 * 1000, 1.5);
  }, TID);
});
