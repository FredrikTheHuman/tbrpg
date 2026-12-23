/**
 * Kjemi 2, første del (E01–E12 i docs/FORSOK.md).
 *
 * Først spilles hvert forsøk gjennom i riggen, som kontrollerer alle kravene i stegene. Deretter regner vi slik eleven gjør, med de tallene
 * instrumentene viste, og sammenlikner med fasiten. Er noe rødt her fordi motoren gjør feil, skal motoren rettes, ikke kravet.
 */
import { describe, expect, test } from 'vitest';
import { KJEMI2_A } from '../src/handbook/forsok/kjemi2-a.ts';
import { REKKEFOLGE } from '../src/handbook/index.ts';
import { feiltekst, kjorForsok, type Rapport } from './handbok-rigg.ts';

const TID = 300_000;
const rapporter = new Map<string, Rapport>();
/** Hvert forsøk regnes ut én gang og brukes av begge testene. Grensa er romslig, for testene kjører ofte ved siden av andre. */
const rapport = (id: string): Rapport => {
  let r = rapporter.get(id);
  if (!r) rapporter.set(id, (r = kjorForsok(KJEMI2_A.find((f) => f.id === id)!, { maksSek: 240 })));
  return r;
};
const les = (id: string, navn: string): number => {
  const m = rapport(id).steg.flatMap((s) => s.malinger).find((x) => x.navn === navn);
  if (!m) throw new Error(`${id}: fant ikke målingen «${navn}»`);
  return m.verdi;
};
/** Verdien skal ligge innenfor fasit ± slingring. */
const naer = (verdi: number, fasit: number, slingring: number) => { expect(verdi).toBeGreaterThanOrEqual(fasit - slingring); expect(verdi).toBeLessThanOrEqual(fasit + slingring); };

test('de tolv forsøkene er med, og de kommer i samme rekkefølge som i håndboka', () => {
  const ider = KJEMI2_A.map((f) => f.id);
  expect(ider).toHaveLength(12);
  expect(REKKEFOLGE.kjemi2.filter((id) => ider.includes(id))).toEqual(ider); // de nye forsøkene (kjemi2-c.ts) står innimellom
});

describe('kjemi 2, del 1: stegene', () => {
  test.each(KJEMI2_A.map((f) => [f.id, f] as const))('%s', (id, f) => {
    const r = rapport(id);
    expect(r.feil.map(feiltekst)).toEqual([]);
    expect(r.steg).toHaveLength(f.steg.length);
  }, TID);
});

describe('kjemi 2, del 1: elevens utregning treffer fasiten', () => {
  test('løselighetsproduktet til kalsiumhydroksid er 4,0 · 10⁻⁵', () => {
    const id = 'loselighetsprodukt-kalsiumhydroksid', ksp = (V: number) => { const oh = (0.05 * V) / 25; return (oh / 2) * oh ** 2; };
    naer(ksp(les(id, 'Sluttvolum') - les(id, 'Startvolum')), 4.0e-5, 0.4e-5);
    naer(ksp(les(id, 'Sluttvolum, parallell 2') - les(id, 'Startvolum, parallell 2')), 4.0e-5, 0.4e-5);
  }, TID);

  test('Kc er mellom 90 og 170 og lik i alle rørene', () => {
    const id = 'kc-jerntiocyanat', std = les(id, 'Absorbans, standard'), blind = les(id, 'Absorbans, blindprøve');
    const kc = [1, 2, 3, 4, 5].map((n) => { const x = ((les(id, `Absorbans, rør ${n}`) - blind) / (std - blind)) * 0.02e-3; return x / ((1e-3 - x) * (n * 0.2e-3 - x)); });
    for (const k of kc) naer(k, 130, 40);
    expect(Math.max(...kc) / Math.min(...kc)).toBeLessThan(1.08);
  }, TID);

  test('bufferen tåler syre, vannet gjør det ikke', () => {
    const id = 'buffer', p = (navn: string) => les(id, navn), start = p('Buffer 1, pH ved start');
    naer(p('Buffer 1 + 1,0 mL HCl') - start, Math.log10(4 / 6), 0.03);
    naer(p('Buffer 2 + 1,0 mL NaOH') - p('Buffer 2, pH ved start'), Math.log10(6 / 4), 0.03);
    expect(p('Vann, pH ved start') - p('Vann + 1,0 mL HCl')).toBeGreaterThan(3.4);
    expect(p('Buffer 1 + 4,0 mL HCl') - p('Buffer 1 + 6,0 mL HCl')).toBeGreaterThan(1.4); // kapasiteten er brukt opp ved 5,0 mL
    naer(p('Ny buffer, fortynnet ti ganger') - p('Ny buffer før fortynning'), 0.06, 0.05);
  }, TID);

  test('titrerkurven til fosforsyre har sprang ved 10,0 og 20,0 mL, og ikke noe ved 30 mL', () => {
    const id = 'fosforsyre-titrering', p = (V: number) => les(id, `pH ved ${V.toFixed(1).replace('.', ',')} mL`), tett = (a: number) => [0, 1, 2, 3, 4].map((i) => +(a + 0.2 * i).toFixed(1));
    const bratteste = (V: number[]) => V.map((v) => ({ v: v + 0.1, d: p(+(v + 0.2).toFixed(1)) - p(v) })).sort((a, b) => b.d - a.d)[0].v;
    naer(bratteste([...tett(9), ...tett(10)]), 10, 0.15);
    naer(bratteste([...tett(19), ...tett(20)]), 20, 0.15);
    naer(p(15), 6.99, 0.1); // pKa2 = 7,20 minus aktivitetsleddet ved ionestyrken 0,031 mol/L (20 mL syre, 30 mL vann og 15 mL lut)
    for (let V = 25; V < 35; V++) expect(p(V + 1) - p(V)).toBeLessThan(0.15);
    naer(les(id, 'Sluttvolum, metyloransje') - les(id, 'Startvolum, metyloransje'), 10, 0.3);
    naer(les(id, 'Sluttvolum, tymolftalein') - les(id, 'Startvolum, tymolftalein'), 20, 0.3);
  }, TID);

  test('stålulla er 100 % jern, for det er det vi har lagt i kolben', () => {
    const id = 'permanganat-jern', fe = (V: number) => (100 * 5 * 0.02 * V * 1e-3 * 10 * 55.85) / les(id, 'Masse stålull');
    naer(fe(les(id, 'Sluttvolum, første titrering') - les(id, 'Startvolum')), 100, 1.5);
    naer(fe(les(id, 'Sluttvolum, andre titrering') - les(id, 'Sluttvolum, første titrering')), 100, 1.5);
  }, TID);

  test('klorinen er 0,645 mol/L hypokloritt', () => {
    const id = 'klorin-jodometri', c = (V: number) => ((0.05 * V) / 2 / 10) * 20;
    naer(c(les(id, 'Sluttvolum, første titrering') - les(id, 'Startvolum')), 0.645, 0.006);
    naer(c(les(id, 'Sluttvolum, andre titrering') - les(id, 'Sluttvolum, første titrering')), 0.645, 0.006);
  }, TID);

  test('ingen klorgassalarm når jodidet er på plass før syra', () => {
    expect(rapport('klorin-jodometri').steg.flatMap((s) => s.hendelser).filter((h) => h.id.startsWith('klorin-syre')).map((h) => h.id)).toEqual([]);
  }, TID);

  test('tabletten inneholder 500 mg C-vitamin, og juicen 3–6 mL jod', () => {
    const id = 'c-vitamin', mg = (V: number) => 0.01 * V * 12.5 * 176.1;
    naer(mg(les(id, 'Sluttvolum, første titrering') - les(id, 'Startvolum')), 500, 5);
    naer(mg(les(id, 'Sluttvolum, andre titrering') - les(id, 'Sluttvolum, første titrering')), 500, 5);
    naer(les(id, 'Sluttvolum, juice') - les(id, 'Startvolum, juice'), 4.5, 1.5);
  }, TID);

  test('vannet er 11,2 °dH', () => {
    const id = 'edta-vannhardhet', dH = (V: number) => ((0.01 * V) / 50) * 1000 * 5.608;
    naer(dH(les(id, 'Sluttvolum, første titrering') - les(id, 'Startvolum')), 11.2, 0.15);
    naer(dH(les(id, 'Sluttvolum, andre titrering') - les(id, 'Sluttvolum, første titrering')), 11.2, 0.15);
  }, TID);

  test('cellespenningene følger Nernsts likning', () => {
    const id = 'daniell-celle', E1 = les(id, 'Zn | Zn²⁺ (1,0 M) || Cu²⁺ (1,0 M) | Cu'), E2 = les(id, 'Zn | Zn²⁺ (1,0 M) || Cu²⁺ (0,010 M) | Cu');
    naer(E1, 1.104, 0.01);
    naer(les(id, 'Med ledningene byttet om'), -E1, 0.003);
    // Likningen med konsentrasjoner gir 0,059 V fall. Med aktiviteter er det ca. 0,03–0,045 V, for ionene i 1,0 M løsning er sterkt paret.
    naer(E1 - E2, 0.045, 0.02);
    naer(les(id, 'Zn | Zn²⁺ (1,0 M) || Ag⁺ (0,10 M) | Ag'), 1.51, 0.03);
  }, TID);

  test('massen kobber stemmer med Faradays lov', () => {
    const id = 'elektroplettering', m = ((les(id, 'Strøm etter 10 minutter') * les(id, 'Tid med strøm')) / 96485 / 2) * 63.55;
    naer(m, 0.119, 0.0024);
    naer(les(id, 'Masse nøkkel etter') - les(id, 'Masse nøkkel før'), m, 0.011); // vekta viser hundredels gram
    naer(les(id, 'Masse kobberplate før') - les(id, 'Masse kobberplate etter'), m, 0.011);
  }, TID);
});
