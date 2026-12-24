/** Laben venter mens eleven leser: tallene i et forsøk avhenger verken av hvor lang teksten er, av farten eller av hvordan man blar. */
import { describe, expect, test } from 'vitest';
import { finnForsok } from '../src/handbook/index.ts';
import { ETTERPA, Runner } from '../src/handbook/runner.ts';
import type { Forsok, Steg } from '../src/handbook/types.ts';
import { World } from '../src/lab/world.ts';
import { kjorForsok } from './handbok-rigg.ts';

/** Varmt vann som kjøler seg, med føler og klokke som går hele tiden. Alt endrer seg med tida, så en ekstra pause synes på tallene. */
const STEG: Steg[] = [
  { tekst: 'Start klokka, og les av temperaturen.', handlinger: [{ a: 'kamera', mot: 'glass' }, { a: 'sett', id: 'klokke', felt: 'gar', verdi: true }, { a: 'si', tekst: 'Vannet er varmt.' }, { a: 'les-av', id: 'sensor', navn: 'start' }], observer: 'Vannet damper.', slutning: 'Vannet gir altså fra seg varme.' },
  { tekst: 'Hell i 20 mL kaldt vann, og rør.', handlinger: [{ a: 'hell', fra: 'kaldt', til: 'glass', mL: 20 }, { a: 'rør', id: 'glass', s: 3 }], observer: 'Temperaturen synker.', slutning: 'Det kalde vannet tok imot varmen.' },
  { tekst: 'Vent i to minutter, og les av.', handlinger: [{ a: 'vent', s: 120 }, { a: 'les-av', id: 'sensor', navn: 'slutt' }, { a: 'les-av', id: 'klokke', navn: 'tid' }], observer: 'Temperaturen har sunket mer.', slutning: 'Rommet tok altså imot resten.' },
];
const lite = (steg = STEG): Forsok => ({
  id: 'lite', tittel: 'Lite', niva: 'naturfag', tema: 'Prøve', ingress: 'Et lite forsøk.', minutter: 1, vanskelighet: 1, hensikt: 'Finne ut hvor fort vannet kjøler seg.', bakgrunn: ['Vann.'], utstyr: [], kjemikalier: [], hms: { tekst: ['Varmt.'], vernebriller: false, avfall: 'Vasken.' },
  oppsett: [{ a: 'ta-fram', type: 'begerglass', id: 'glass', storrelse: '250', at: [0, 0], innhold: [{ sub: 'H2O', mL: 100, T: 80 }] }, { a: 'ta-fram', type: 'begerglass', id: 'kaldt', storrelse: '100', at: [-0.2, 0], innhold: [{ sub: 'H2O', mL: 50 }] },
    { a: 'ta-fram', type: 'temperatursensor', id: 'sensor' }, { a: 'plasser', id: 'sensor', i: 'glass' }, { a: 'ta-fram', type: 'stoppeklokke', id: 'klokke', at: [0.25, 0.1] }],
  steg, resultat: ['Ferdig.'], ligninger: [], sporsmal: [], oppsummering: [{ funn: 'Vannet ble kaldere.', slutning: 'Rommet tok imot varmen.' }, { funn: 'Kaldt vann hjalp.', slutning: 'Det tok imot varme.' }], svar: 'Noen få grader i minuttet.',
});
const uten = (f: Forsok): Forsok => ({ ...f, oppsummering: undefined, svar: undefined, steg: f.steg.map(({ slutning: _, ...s }) => s) });
/** Samme forsøk, der alt eleven skal lese, er sju ganger så langt. */
const lang = (f: Forsok): Forsok => { const x = (t: string) => Array<string>(7).fill(t).join(' '); return { ...f, hensikt: x(f.hensikt), steg: f.steg.map((s) => ({ ...s, tekst: x(s.tekst), observer: s.observer && x(s.observer), slutning: s.slutning && x(s.slutning), handlinger: s.handlinger.map((a) => (a.a === 'si' ? { ...a, tekst: x(a.tekst) } : a)) })) }; };

const start = (f = lite(), modus: 'demo' | 'veiledet' = 'demo') => { const w = new World(), r = new Runner(w), maalt: Record<string, number> = {}; w.on((e) => { if (e.type === 'maling') maalt[e.navn] = e.verdi; }); r.start(f, modus); return { w, r, maalt }; };
const bilde = (r: Runner, dt = 1 / 60, tid = 1) => r.kjor(dt, { fart: tid, budsjettMs: 1e9 });
function til(r: Runner, vilkar: () => boolean, dt = 1 / 60, tid = 1): number { let n = 0; for (; !vilkar(); n++) { if (n > 1e5) throw new Error(`Kom ikke videre (steg ${r.steg + 1}, ${r.kortside})`); bilde(r, dt, tid); } return n * dt; }

describe('teksten på kortet endrer ikke tallene', () => {
  const spilt = (f: Forsok) => { const { w, r, maalt } = start(f), ekte = til(r, () => r.ferdig); return { benk: w.serialize(), maalt, ekte }; };
  test('uten slutninger, med slutninger og med sju ganger så lang tekst er benken helt lik', () => {
    const a = spilt(uten(lite())), b = spilt(lite()), c = spilt(lang(lite()));
    expect(b.benk).toBe(a.benk); expect(c.benk).toBe(a.benk);
    expect(b.ekte).toBeGreaterThan(a.ekte + 5); expect(c.ekte).toBeGreaterThan(b.ekte + 20); // men eleven får tid til å lese
  });
  test.each(['noytralisasjonsentalpi', 'alkalimetaller-i-vann'])('%s gir de samme tallene med og uten slutninger, og med lang tekst', (id) => {
    const f = finnForsok(id)!, tall = (g: Forsok) => { const r = kjorForsok(g); return { t: r.simTid, steg: r.steg.map((s) => ({ t0: s.t0, t1: s.t1, malinger: s.malinger, benk: s.benk })) }; }, a = tall(f);
    expect(f.steg.some((s) => s.slutning)).toBe(true); expect(tall(uten(f))).toEqual(a); expect(tall(lang(f))).toEqual(a);
  }, 180_000);
});

describe('laben venter på den som leser', () => {
  test('hensikten, steget, observasjonen, slutningen og funnene tar ingen tid i laben, og bildet lever imens', () => {
    const { w, r } = start(), tatt: Record<string, number> = {}; let forrige = '';
    til(r, () => { const side = `${r.kortside}${r.kortside === 'steg' && r.utfort[r.steg] ? ' gjort' : ''}`; if (side === 'steg') forrige = ''; else { if (side !== forrige) { forrige = side; tatt[side] = Math.max(tatt[side] ?? 0, -w.t); tatt[`${side}0`] = w.t; } tatt[side] = Math.max(tatt[side], w.t - tatt[`${side}0`]); } return r.ferdig && !r.spiller; });
    expect([tatt.hensikt, tatt.slutning, tatt.funn, tatt.svar].map((x) => +x.toFixed(6))).toEqual([0, 0, 0, 0]);
    expect(tatt['steg gjort']).toBeCloseTo(ETTERPA, 6); // etter røringen roer vannet seg mens eleven begynner å lese
  });
  test('`venter` er sann mens det leses, og ikke når noe gjøres, når det spoles eller når man har trykket pause', () => {
    const { w, r } = start(); expect(r.venter).toBe(true); // hensikten
    til(r, () => w.activities.length > 0 && r.steg === 1); expect([r.venter, r.faktor > 0]).toEqual([false, true]);
    til(r, () => r.kortside === 'slutning'); expect([r.venter, r.faktor]).toEqual([true, 0]);
    r.pause(); expect([r.venter, r.faktor]).toEqual([false, 0]); r.spill(); expect(r.venter).toBe(true);
    r.gaTil(3); expect([r.spoler, r.venter]).toEqual([true, false]);
  });
  test('måleren står på tallet i teksten så lenge steget vises', () => {
    const { w, r, maalt } = start(); til(r, () => r.kortside === 'slutning' && r.steg === 2);
    const vist = w.reading('klokke')!.verdi; til(r, () => r.ferdig && !r.spiller); expect(w.reading('klokke')!.verdi).toBe(vist); expect(vist! - maalt.tid).toBeLessThan(1.2);
  });
  test('når forsøket er ferdig, går laben igjen med en gang eleven tar i noe', () => {
    const { w, r } = start(); til(r, () => r.ferdig && !r.spiller); const t = w.t; for (let i = 0; i < 300; i++) bilde(r); expect(w.t).toBe(t);
    w.do({ a: 'sett', id: 'klokke', felt: 'gar', verdi: false }); for (let i = 0; i < 60; i++) bilde(r); expect(w.t - t).toBeCloseTo(1, 1);
    r.stopp(); expect([r.faktor, r.venter]).toEqual([1, false]);
  });
});

describe('samme tall uansett hvordan forsøket spilles', () => {
  const fasit = (() => { const { w, r, maalt } = start(); r.gaTil(3); r.spolFerdig(); return { t: w.t, maalt }; })();
  const likt = ({ w, maalt }: ReturnType<typeof start>) => { expect(Math.abs(w.t - fasit.t)).toBeLessThan(1); expect(Math.abs(maalt.slutt - fasit.maalt.slutt)).toBeLessThanOrEqual(0.11); expect(Math.abs(maalt.tid - fasit.maalt.tid)).toBeLessThan(1); };
  test.each<[string, number, number, number]>([['1×', 1, 1 / 60, 1], ['8×', 8, 1 / 60, 1], ['8× på en treg maskin', 8, 0.1, 1], ['labtida satt til 4×', 1, 1 / 60, 4], ['labtida satt til ¼×', 1, 0.1, 0.25]])('%s', (_, fart, dt, tid) => { const x = start(); x.r.fart = fart; til(x.r, () => x.r.ferdig, dt, tid); likt(x); });
  test('en maskin som bare rekker ett lite skritt per bilde', () => { const x = start(); let n = 0; while (!x.r.ferdig && n++ < 1e5) x.r.kjor(1 / 30, { budsjettMs: 0 }); likt(x); });
  test('eleven trykker Neste med en gang steget er gjort', () => { const x = start(); while (!x.r.ferdig) { bilde(x.r); if (x.r.kortside === 'hensikt' || x.r.utfort[x.r.steg]) x.r.neste(); } likt(x); });
  test('pauser underveis, og så hopp tilbake og fram igjen', () => {
    const x = start(); til(x.r, () => x.r.kortside === 'slutning' && x.r.steg === 1); x.r.pause(); for (let i = 0; i < 600; i++) bilde(x.r); x.r.spill();
    til(x.r, () => x.r.steg === 2 && x.r.kortside === 'slutning'); x.r.gaTil(1); til(x.r, () => x.r.steg === 2); x.r.forrige(); x.r.neste(); x.r.spolFerdig(); til(x.r, () => x.r.ferdig); likt(x);
  });
  test('«Gjør selv», der laben viser hvert steg og eleven leser lenge', () => {
    const x = start(lite(), 'veiledet');
    while (!x.r.ferdig) { x.r.visSteg(); til(x.r, () => x.r.utfort[x.r.steg]); for (let i = 0; i < 1200; i++) bilde(x.r); x.r.visSlutning(); for (let i = 0; i < 1200; i++) bilde(x.r); x.r.neste(); }
    likt(x);
  });
});

describe('«Gjør selv»', () => {
  test('laben går i vanlig fart mens eleven arbeider, og står bare når laben har vist steget eller eleven leser slutningen', () => {
    const { w, r } = start(lite(), 'veiledet'), gaar = (s = 2) => { const t = w.t; for (let i = 0; i < s * 60; i++) bilde(r); return +(w.t - t).toFixed(1); };
    expect(gaar()).toBe(2);
    r.visSteg(); til(r, () => r.utfort[0]); gaar(5); expect([gaar(), r.venter]).toEqual([0, true]);
    w.do({ a: 'rør', id: 'glass', s: 1 }); expect([gaar(), r.venter]).toEqual([2, false]); // eleven tar over
    r.visSlutning(); gaar(3); expect(gaar()).toBe(0);
    r.neste(); expect(gaar()).toBe(2);
  });
});
