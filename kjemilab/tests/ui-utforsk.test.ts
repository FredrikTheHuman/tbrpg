/** Hjelpen til den som utforsker på egen hånd: hvor fargen kommer fra, hvorfor den skiftet, hva som er dannet, og hva man kan prøve videre. */
import { describe, expect, it } from 'vitest';
import { CATALOG } from '../src/lab/catalog.ts';
import type { Action } from '../src/lab/types.ts';
import type { World } from '../src/lab/world.ts';
import { Reaksjonslogg } from '../src/ui/kontekst.ts';
import { harTegning } from '../src/ui/tegninger.ts';
import { flasker } from '../src/ui/kommandoplan.ts';
import { tolkKommando } from '../src/ui/kommandotolk.ts';
import { erNy, fargekilde, hvorforFarge, hvorforSkifte, penTekst, produkter, proveVidere, viktigeArter } from '../src/ui/utforsk.ts';
import { benk } from './ui-fraser-hjelp.ts';

function glass() {
  const b = benk([{ a: 'ta-fram', type: 'begerglass', id: 'beger1', storrelse: '250' }]), hendt: { slag: string; tekst: string; ligning?: string }[] = [];
  b.w.on((e) => { if (e.type === 'kjemi') hendt.push({ slag: e.ev.kind, tekst: e.ev.tekst, ligning: e.ev.ligning }); });
  const vent = (s: number) => { for (let i = 0; i < s * 10; i++) b.w.step(0.1); };
  const skriv = (t: string, s = 10) => {
    const k = b.k(), c = tolkKommando(t, k); if (c.slag !== 'handling' && c.slag !== 'tilsett') throw new Error(`«${t}» ble til ${c.slag}`);
    for (const a of c.slag === 'tilsett' && !c.handlinger.length ? flasker(c.flere ?? [c.tolkning], k) : c.handlinger) { const r = b.T.lab.utfor(a); for (let i = 0; !r.ferdig && !r.avbrutt && i < 1200; i++) b.w.step(0.1); expect(r.avbrutt, `${t}: ${a.a}`).toBeFalsy(); }
    vent(s);
  };
  const w: World = b.w, o = () => w.objects.get('beger1')!, a = () => w.analyse('beger1')!, v = () => w.visuell('beger1');
  return { b, w, hendt, vent, skriv, a, v, farge: () => fargekilde(a(), v()), videre: (gjort?: Set<string>) => proveVidere(o(), a(), b.k(), v(), gjort) };
}

it('et stoff som alt er tilsatt i glasset, foreslås ikke på nytt', () => {
  const b = benk([{ a: 'ta-fram', type: 'begerglass', id: 'g', storrelse: '250', at: [0, 0], innhold: [{ sub: 'CuSO4', M: 0.4, mL: 100 }] }] as Action[]), o = b.w.objects.get('g')!, logg = new Reaksjonslogg(() => b.w.t); b.w.on((e) => { logg.ta(e); });
  const l = () => proveVidere(o, b.w.analyse('g'), b.k(), null, logg.tilsatt('g')).map((f) => f.vis); expect(l()).toContain('20 mL natronlut');
  b.w.do({ a: 'tilsett', til: 'g', hva: { sub: 'NaOH', M: 1, mL: 20 } }); for (let i = 0; i < 200; i++) b.w.step(0.1);
  expect([...logg.tilsatt('g')]).toEqual(['NaOH']); expect(l()).not.toContain('20 mL natronlut'); expect(l().length).toBeGreaterThan(1); logg.tom('g'); expect(logg.tilsatt('g').size).toBe(0);
});
it('alt utstyr i skapet har en tegning', () => { expect(CATALOG.filter((d) => !d.profil && !harTegning(d.modell ?? d.id)).map((d) => d.id)).toEqual([]); });

describe('hvor fargen kommer fra', () => {
  it.each([
    ['50 mL 0,1 M kobbersulfat', /kobber\(II\)ioner, Cu²⁺/], ['50 mL 0,01 M kaliumpermanganat', /permanganationer, MnO₄⁻/], ['50 mL 0,1 M jern(III)klorid', /jern\(III\)ioner, Fe³⁺/],
    ['50 mL jodløsning', /trijodidioner, I₃⁻/], ['50 mL 0,1 M koboltklorid', /kobolt\(II\)ioner, Co²⁺/], ['50 mL 0,1 M kaliumkromat', /kromationer/], ['50 mL rødkålsaft', /rødkål.*pH/],
  ])('%s', (t, svar) => { const g = glass(); g.skriv(`${t} i begeret`, 2); expect(hvorforFarge(g.farge()!, g.a())).toMatch(svar); });
  it('sier ingenting om en fargeløs løsning', () => { const g = glass(); g.skriv('50 mL 0,1 M saltsyre i begeret', 2); expect(g.farge()).toBeNull(); });
  it('forklarer et skifte med det som er borte og det som er kommet', () => {
    const g = glass(); g.skriv('50 mL 0,1 M kobbersulfat i begeret', 2); const for_ = g.farge();
    g.skriv('30 mL 6 M ammoniakk i begeret'); const s = hvorforSkifte(for_, g.farge(), g.a());
    expect(s).toMatch(/kobber/); expect(s.length).toBeGreaterThan(10); expect(s).not.toMatch(/undefined|NaN/);
  });
  it('viser til pH når det er en indikator', () => {
    const g = glass(); g.skriv('50 mL 0,1 M saltsyre i begeret', 1); g.skriv('5 dråper bromtymolblått i begeret', 3); const for_ = g.farge(); expect(for_?.indikator).toBe(true);
    g.skriv('60 mL 0,1 M natronlut i begeret', 5); expect(hvorforSkifte(for_, g.farge(), g.a())).toMatch(/pH/);
  });
});

describe('innholdslista', () => {
  it('holder løsemiddelet i indikatoren og gassene fra lufta utenfor', () => {
    const g = glass(); g.skriv('50 mL 0,1 M saltsyre i begeret', 1); g.skriv('3 dråper fenolftalein i begeret', 20);
    const { vis, alle } = viktigeArter(g.a()), f = vis.map((x) => x.id);
    expect(f).toContain('Cl-'); expect(f).toContain('H+'); for (const x of ['etanol', 'N2', 'O2', 'N2aq', 'O2aq', 'H2O']) expect(f).not.toContain(x);
    expect(alle.length).toBeGreaterThan(vis.length); expect(alle.map((x) => x.navn.toLowerCase())).toContain('etanol');
  });
  it('tar med det som nettopp er dannet, selv når det er lite av det', () => {
    const l = 'Zn(s) + Cu²⁺(aq) → Zn²⁺(aq) + Cu(s)'; expect(produkter(l)).toEqual(['Zn²⁺', 'Cu']);
    expect(erNy({ id: 'Zn+2', formel: 'Zn²⁺' }, new Set(produkter(l)))).toBe(true); expect(erNy({ id: 'Cu+2', formel: 'Cu²⁺' }, new Set(produkter(l)))).toBe(false);
  });
  it('viser aldri mer enn det som får plass', () => { const g = glass(); g.skriv('50 mL melk i begeret', 2); g.skriv('20 mL eddik i begeret'); expect(viktigeArter(g.a(), new Set(), 7).vis.length).toBeLessThanOrEqual(7); });
});

describe('tekst', () => {
  it.each([['Cu+2 / Cu', 'Cu²⁺ / Cu'], ['Det dannes SO4-2.', 'Det dannes SO₄²⁻.'], ['pH 4-5 og 1+1', 'pH 4-5 og 1+1'], ['kobber(II)-ion', 'kobber(II)-ion']])('%s', (a, b) => { expect(penTekst(a)).toBe(b); });
  it('ligninger uten produkter gir tom liste', () => { expect(produkter(undefined)).toEqual([]); expect(produkter('H₂O(l)')).toEqual([]); });
});

// Hver løsning får sine forslag prøvd på ordentlig: feltet må forstå dem, og noe må skje eller vises på et instrument.
const START = ['50 mL vann', '50 mL 0,1 M kobbersulfat', '50 mL eddik', '50 mL 1 M saltsyre', '50 mL 1 M natronlut', '50 mL 0,1 M sølvnitrat', '50 mL 0,1 M jern(III)klorid', '50 mL 0,1 M jern(II)sulfat', '50 mL 0,1 M blynitrat', '50 mL 0,1 M bariumklorid', '50 mL 0,5 M kalsiumklorid', '50 mL 0,5 M natriumkarbonat', '50 mL jodløsning', '50 mL 0,1 M kaliumjodid', '20 mL 10 % hydrogenperoksid', '50 mL 0,01 M kaliumpermanganat', '50 mL 0,1 M kaliumkromat', '50 mL 0,1 M sinksulfat', '50 mL cola', '50 mL melk', '50 mL rødkålsaft', '50 mL etanol', '20 mL heksan'];
describe('prøv videre', () => {
  it.each(START)('%s: alle forslagene virker', (s) => {
    const forste = glass(); forste.skriv(`${s} i begeret`, 5); const l = forste.videre();
    expect(l.length, 'minst ett forslag').toBeGreaterThan(0); expect(l.length).toBeLessThanOrEqual(3); expect(new Set(l.map((x) => x.vis)).size).toBe(l.length);
    for (const f of l) {
      const g = glass(); g.skriv(`${s} i begeret`, 5); g.hendt.length = 0; const n = g.w.objects.size, for_ = JSON.stringify(g.a().vPolar.toFixed(0) + g.a().vOrg.toFixed(0));
      g.skriv(f.tekst, 15);
      expect(g.hendt.length > 0 || g.w.objects.size > n || JSON.stringify(g.a().vPolar.toFixed(0) + g.a().vOrg.toFixed(0)) !== for_, `${s}: «${f.tekst}» gir ingenting å se`).toBe(true);
    }
  }, 60000);
  it('foreslår ikke det man alt har gjort', () => { const g = glass(); g.skriv('50 mL 1 M saltsyre i begeret', 2); const l = g.videre(), en = l[0].vis; expect(g.videre(new Set([en])).map((x) => x.vis)).not.toContain(en); });
  it('tomt glass får ingen kjemiske forslag som krever innhold', () => { const g = glass(); for (const f of g.videre()) expect(tolkKommando(f.tekst, g.b.k()).slag).not.toBe('ukjent'); });
});
