/** Skrivefeltet gjetter ikke: usikre treff tilsetter ingenting, og små skrivefeil sies fra om (punkt 58 i docs/KJENTE-FEIL.md). */
import { describe, expect, it } from 'vitest';
import { menteForslag } from '../src/ui/forslag.ts';
import { tolkKommando } from '../src/ui/kommandotolk.ts';
import { lesning, stoffordet } from '../src/ui/sikker.ts';
import { benk } from './ui-fraser-hjelp.ts';

const k = benk().k();
const les = (t: string) => { const c = tolkKommando(t, k); return c.slag === 'tilsett' ? c.tolkning.reagens?.sub : c.slag; };

/** Stofflista vokser. Ord som er blitt navnet på noe i skapet, hører ikke hjemme her lenger. */
const finnes = new Set(k.kjemi.stoffer().flatMap((s) => [s.navn, ...s.trivial, ...s.synonymer]).map((n) => n.toLowerCase()));
const UKJENTE = ['saft', 'tran', 'pepper', 'lim', 'uran', 'tre', 'eddk', 'kaliumsulfitt', 'plutonium', 'sjokolade', 'tannkrem', 'blylim', 'trelim', 'kobbermynte', 'peppermø'].filter((o) => !finnes.has(o));
describe('ord som ikke er et stoff vi har', () => {
  it('det er nok av dem til at prøven betyr noe', () => { expect(UKJENTE.length).toBeGreaterThan(9); });
  it.each(UKJENTE)('«%s» gir ikke et annet stoff', (o) => {
    for (const t of [`5 g ${o}`, `50 mL ${o} i begeret`, `bland ${o} og vann`]) { const c = tolkKommando(t, k); expect(c.slag === 'tilsett' ? c.tolkning.reagens?.sub : null, t).toBeFalsy(); expect(c.handlinger, t).toHaveLength(0); }
    const c = tolkKommando(`5 g ${o}`, k); expect(c.slag).toBe('ukjent'); expect(c.slag === 'ukjent' && c.feil).toMatch(new RegExp(`^Fant ikke «${o}»`));
  });
  it.each([['saft', /rødkålsaft|sitronsaft/], ['tre', /trekull/], ['olje', /olje/], ['eddk', /eddik/], ['kaliumsulfitt', /kaliumsulf/]])('«%s» får forslag det går an å velge', (o, re) => { const c = tolkKommando(`5 g ${o}`, k); expect(c.slag === 'ukjent' && c.feil).toMatch(re); });
});
it('en enslig liten bokstav er halvskrevet, ikke et grunnstoff', () => { for (const t of ['20 mL s', '5 g k', '2 g c']) expect(les(t), t).toBe('ukjent'); expect(les('5 g S')).toBe('S'); });
it('forslagene settes inn i setningen, og kan brukes som de står', () => {
  const t = '20 mL saft i et beger', c = tolkKommando(t, k), l = c.slag === 'ukjent' ? menteForslag(t, c.mente ?? [], k) : [];
  expect(l.length).toBeGreaterThan(0); expect(l.length).toBeLessThanOrEqual(3); for (const f of l) { expect(f.tekst).toMatch(/^20 mL \S*saft\S* i et beger$/); const d = tolkKommando(f.tekst, k); expect(d.slag === 'tilsett' && !!d.tolkning.reagens, f.tekst).toBe(true); }
});
describe('skrivefeil i lange navn', () => {
  it.each([['kobbersufat', 'CuSO4_5H2O'], ['salstyre', 'HCl'], ['magnesiun', 'Mg'], ['kaliumpermangant', 'KMnO4'], ['natirumhydroksid', 'NaOH'], ['fenolftalen', 'fenolftalein']])('«%s» forstås, og svaret sier hva det ble lest som', (o, sub) => {
    const c = tolkKommando(`5 g ${o}`, k); expect(c.slag).toBe('tilsett'); if (c.slag === 'tilsett') { expect(c.tolkning.reagens?.sub).toBe(sub); expect(c.tolkning.advarsel).toContain(`Leste «${o}» som`); }
  });
  it.each(['saltsyra', 'svovelsyr', 'aceton', 'papir', 'koksalt', 'blåstein', 'bakepulver', 'natron'])('«%s» er greit som det er', (o) => { const c = tolkKommando(`5 g ${o}`, k); expect(c.slag === 'tilsett' ? c.tolkning.advarsel ?? '' : c.slag).not.toMatch(/Leste|ukjent/); });
});
it('navnet skilles fra mengden', () => { for (const [t, n] of [['50 mL 0,1 M saltsyre', 'saltsyre'], ['3 dråper fenolftalein', 'fenolftalein'], ['2 g fast natriumklorid', 'natriumklorid'], ['tremasse', 'tremasse']]) expect(stoffordet(t)).toBe(n); });
it('endelsen og grunnstoffet må stemme', () => {
  const s = (id: string) => k.kjemi.stoff(id)!;
  expect(lesning('natriumsulfitt', s('Na2SO4'))).toBe('usikkert'); expect(lesning('cesiumklorid', s('CaCl2'))).toBe('usikkert'); expect(lesning('natriumsulfat', s('Na2SO4'))).toBe('sikkert');
});
it('alle navn i skapet leses som seg selv', () => {
  const feil = k.kjemi.stoffer().filter((s) => s.paaHylla).flatMap((s) => [s.navn, ...s.trivial].filter((n) => !k.kjemi.tolk(n).stoff).map((n) => `${s.id}: ${n}`)); expect(feil).toEqual([]);
});
it('et vanlig ord midt i et navn åpner ikke et tilfeldig forsøk', () => { expect(les('5 g lim')).toBe('ukjent'); expect(les('elefanttannkrem')).toBe('apne'); });
