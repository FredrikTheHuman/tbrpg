/** Mønsterforsøkene, avspilleren og riggen som kontrollerer alle forsøkene. */
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { MONSTER } from '../src/handbook/forsok/_monster.ts';
import { FORSOK, REKKEFOLGE, finnForsok, forsokPaNiva } from '../src/handbook/index.ts';
import { MAKS_FAKTOR, Runner, lesetid, utsnitt, type RunnerFeil } from '../src/handbook/runner.ts';
import type { Forsok, Steg } from '../src/handbook/types.ts';
import type { Action, Cond } from '../src/lab/types.ts';
import { World } from '../src/lab/world.ts';
import { plassfeil } from './handbok-benk.ts';
import { condTekst, feiltekst, kjorForsok, maltFor } from './handbok-rigg.ts';

afterEach(() => { vi.restoreAllMocks(); });

/** Et lite forsøk som er feilfritt, og som testene ødelegger på én måte om gangen. */
const STEG: Steg[] = [
  { tekst: 'Hell 20 mL saltsyre i begerglasset.', handlinger: [{ a: 'kamera', mot: 'glass' }, { a: 'hell', fra: 'flaske', til: 'glass', mL: 20 }], observer: 'Løsningen er klar.',
    ferdig: { t: 'volum', obj: 'glass', op: '>', mL: 15 }, forvent: [{ hva: 'Sur løsning', c: { t: 'pH', obj: 'glass', op: '<', v: 1.5 } }] },
  { tekst: 'Vent i to minutter.', handlinger: [{ a: 'vent', s: 120 }], observer: 'Ingenting skjer.' },
  { tekst: 'Tilsett 10 mL vann.', handlinger: [{ a: 'tilsett', til: 'glass', hva: { sub: 'H2O', mL: 10 } }], observer: 'Fortsatt klar.', ferdig: { t: 'volum', obj: 'glass', op: '>', mL: 28 } },
];
const lite = (mer: Partial<Forsok> = {}): Forsok => ({
  id: 'lite-forsok', tittel: 'Lite forsøk', niva: 'naturfag', tema: 'Test', ingress: 'Til testing.', minutter: 5, vanskelighet: 1, hensikt: 'Teste.', bakgrunn: ['Et avsnitt.'],
  utstyr: [{ type: 'begerglass', navn: 'Begerglass' }, { type: 'reagensflaske', navn: 'Flaske' }],
  kjemikalier: [{ hva: { sub: 'HCl', M: 0.1, mL: 20 }, navn: 'Saltsyre', mengde: '20 mL' }, { hva: { sub: 'H2O', mL: 10 }, navn: 'Vann', mengde: '10 mL' }],
  hms: { tekst: ['Bruk vernebriller.'], vernebriller: true, avfall: 'Vasken.' },
  oppsett: [{ a: 'ta-fram', type: 'begerglass', id: 'glass', storrelse: '100', at: [0, 0] }, { a: 'ta-fram', type: 'reagensflaske', id: 'flaske', at: [-0.2, -0.1], innhold: [{ sub: 'HCl', M: 0.1, mL: 100 }] }],
  steg: STEG, resultat: ['Det virket.'], ligninger: [], sporsmal: [], ...mer,
});
const feilI = (f: Forsok) => kjorForsok(f).feil.map(feiltekst);
const mL = (w: World, id: string) => w.objekt(id)!.mix!.volume;

/** Hovedløkka i 60 bilder per sekund til vilkåret er sant. Gir ekte sekunder. */
function spillTil(r: Runner, vilkar: () => boolean, maksS = 600): number {
  let t = 0;
  for (; !vilkar(); t += 1 / 60) { if (t > maksS) throw new Error(`Ikke ferdig etter ${maksS} s (steg ${r.steg + 1})`); r.kjor(1 / 60, { budsjettMs: 1000 }); }
  return t;
}
const oppsett = (modus: 'demo' | 'veiledet', f = lite()) => { const w = new World(), r = new Runner(w); r.start(f, modus); return { w, r, f }; };

describe('mønsterforsøkene', () => {
  test.each(MONSTER.map((f) => [f.id, f] as const))('%s er uten feil', (_, f) => {
    const r = kjorForsok(f);
    expect(r.feil.map(feiltekst)).toEqual([]);
    expect(r.steg).toHaveLength(f.steg.length);
    expect(f.steg.length).toBeGreaterThanOrEqual(6);
    for (const s of f.steg) expect(s.handlinger.some((a) => a.a === 'kamera'), s.tekst).toBe(true);
  }, 30_000);
  test('titreringen gir fasiten: 0,0985 mol/L', () => {
    const r = kjorForsok(finnForsok('titrering-sterk-syre')!), les = (navn: string) => r.steg.flatMap((s) => s.malinger).find((m) => m.navn === navn)!.verdi;
    for (const [a, b] of [['Startvolum', 'Sluttvolum'], ['Sluttvolum', 'Sluttvolum, parallell 2']]) expect(Math.abs((0.1 * (les(b) - les(a))) / 20 - 0.0985)).toBeLessThan(0.0006);
  }, 30_000);
});

describe('avspilleren', () => {
  test('demoen spiller alt av seg selv og raffer ventingen', () => {
    const { w, r, f } = oppsett('demo'), sett: number[] = [], kamera: unknown[] = [];
    let ferdig = 0, storst = 0;
    r.on('steg', (x) => sett.push(x.steg)); r.on('handling', ({ activity: { action: k }, fase }) => { if (k.a === 'kamera' && fase === 'start') kamera.push(k.mot); }); r.on('ferdig', () => ferdig++);
    const ekte = spillTil(r, () => { storst = Math.max(storst, r.faktor); return r.ferdig; });
    expect(sett).toEqual([1, 2, 3]);
    expect(r.utfort).toEqual([true, true, true]);
    expect([ferdig, r.spiller, r.feil]).toEqual([1, false, null]);
    expect(kamera).toContain('glass');
    expect(w.t).toBeGreaterThan(120);
    expect(ekte).toBeLessThan(60);
    expect(storst).toBeGreaterThan(10); expect(storst).toBeLessThanOrEqual(MAKS_FAKTOR);
    expect(mL(w, 'glass')).toBeCloseTo(30, 0);
    expect(f.steg).toBe(STEG);
  });
  test('step() alene er nok når noen andre eier klokka', () => {
    const { w, r } = oppsett('demo');
    for (let i = 0; i < 6000 && !r.ferdig; i++) w.step((1 / 60) * r.step(1 / 60));
    expect(r.ferdig).toBe(true);
  });
  test('farten virker på demoen', () => {
    const tid = (fart: number) => { const { r } = oppsett('demo'); r.fart = fart; return spillTil(r, () => r.ferdig); };
    expect(tid(3)).toBeLessThan(tid(1) / 2);
  });
  test('pause fryser verden, og spill fortsetter der den slapp', () => {
    const { w, r } = oppsett('demo');
    spillTil(r, () => mL(w, 'glass') > 5);
    r.pause();
    const t = w.t, v = mL(w, 'glass');
    for (let i = 0; i < 120; i++) r.kjor(1 / 60);
    expect([r.faktor, w.t, mL(w, 'glass')]).toEqual([0, t, v]);
    r.spill();
    spillTil(r, () => r.utfort[0]);
    expect(mL(w, 'glass')).toBeCloseTo(20, 0);
  });
  test('forrige henter benken slik den var, og steget kan spilles på nytt', () => {
    const { w, r } = oppsett('demo');
    spillTil(r, () => r.steg === 1);
    const for1 = mL(w, 'glass'); // etterpå fordamper det litt mens demoen venter
    spillTil(r, () => r.steg === 2);
    r.forrige(); expect(r.steg).toBe(1); expect(mL(w, 'glass')).toBeCloseTo(for1, 6);
    r.gaTil(0); expect(w.objekt('glass')!.mix!.isEmpty || mL(w, 'glass') < 1e-9).toBe(true);
    expect(r.utfort).toEqual([false, false, false]);
    spillTil(r, () => r.ferdig);
    expect(mL(w, 'glass')).toBeCloseTo(30, 0);
  });
  test('neste spoler gjennom resten av steget, og gaTil gjør alt imellom', () => {
    const { w, r } = oppsett('demo');
    r.neste(); expect([r.steg, r.spoler, r.kortside]).toEqual([0, false, 'steg']); // visningen begynner med hensikten, så det første trykket går til steg 1 og hopper ikke over det
    r.neste(); expect(r.spoler).toBe(true); r.spolFerdig();
    expect(r.steg).toBe(1); expect(mL(w, 'glass')).toBeCloseTo(20, 0); expect(r.spiller).toBe(true);
    r.gaTil(3); r.spolFerdig();
    expect([r.ferdig, r.spiller]).toEqual([true, false]);
    expect(mL(w, 'glass')).toBeCloseTo(30, 0);
  });
  test('veiledet: steget hakes av når brukeren har gjort det, og først da', () => {
    const { w, r } = oppsett('veiledet');
    for (let i = 0; i < 60; i++) r.kjor(1 / 60);
    expect([r.steg, r.utfort[0], r.faktor]).toEqual([0, false, 1]);
    w.do({ a: 'hell', fra: 'flaske', til: 'glass', mL: 18 });
    spillTil(r, () => r.utfort[0], 30);
    expect(mL(w, 'glass')).toBeCloseTo(18, 0);
    r.neste(); expect(r.steg).toBe(1);
    r.neste(); expect([r.steg, r.utfort[1]]).toEqual([2, true]); // et steg uten «ferdig» tar brukeren på sitt ord
  });
  test('veiledet: «Vis meg» rydder opp i et halvgjort forsøk på steget', () => {
    const { w, r } = oppsett('veiledet');
    w.do({ a: 'hell', fra: 'flaske', til: 'glass', mL: 5 }, { straks: true });
    r.visSteg(); expect(mL(w, 'glass')).toBeLessThan(1e-9);
    spillTil(r, () => r.utfort[0], 60);
    expect(mL(w, 'glass')).toBeCloseTo(20, 0);
    for (let i = 0; i < 300; i++) r.kjor(1 / 60);
    expect([r.steg, r.spiller]).toEqual([0, false]);
  });
  test('en handling som ikke går, meldes og stopper demoen', () => {
    const logg = vi.spyOn(console, 'error').mockImplementation(() => {}), meldt: RunnerFeil[] = [];
    const { r } = oppsett('demo', lite({ steg: [{ tekst: 'Hell fra noe som ikke finnes.', handlinger: [{ a: 'hell', fra: 'borte', til: 'glass', mL: 5 }], observer: '–' }, ...STEG] }));
    r.on('feil', (x) => meldt.push(x));
    spillTil(r, () => r.feil !== null, 20);
    expect(meldt).toHaveLength(1);
    expect(meldt[0]).toMatchObject({ steg: 0, nr: 0 }); expect(meldt[0].grunn).toBeTruthy();
    expect(r.spiller).toBe(false); expect(logg).toHaveBeenCalledOnce();
    r.spill(); spillTil(r, () => r.ferdig); // brukeren kan fortsette likevel
  });
  test('stopp lar glasset stå, og en ryddet benk avslutter forsøket', () => {
    const a = oppsett('demo');
    spillTil(a.r, () => mL(a.w, 'glass') > 5);
    a.r.stopp();
    expect([a.r.forsok, a.r.modus, a.w.activities.length]).toEqual([null, null, 0]);
    expect(a.w.objekt('glass')).toBeTruthy();
    const b = oppsett('demo');
    spillTil(b.r, () => b.w.t > 3);
    b.w.clear();
    b.r.step(1 / 60);
    expect(b.r.forsok).toBeNull();
  });
  test('utsnittet: vinkler i grader, og større ting gir større avstand', () => {
    const { w } = oppsett('demo');
    const rett = utsnitt(w, { a: 'kamera', mot: [0, 0.1, 0], avstand: 1, vinkel: [0, 0] });
    expect(rett.mot).toEqual([0, 0.1, 0]); expect(rett.pos[0]).toBeCloseTo(0); expect(rett.pos[1]).toBeCloseTo(0.1); expect(rett.pos[2]).toBeCloseTo(1);
    expect(utsnitt(w, { a: 'kamera', mot: [0, 0.1, 0], avstand: 1, vinkel: [90, 0] }).pos[0]).toBeCloseTo(1);
    const d = (mot: string[]) => { const u = utsnitt(w, { a: 'kamera', mot }); return Math.hypot(...u.pos.map((x, i) => x - u.mot[i])); };
    expect(d(['glass', 'flaske'])).toBeGreaterThan(d(['glass']));
    expect(lesetid('ett ord')).toBeLessThan(lesetid('en god del flere ord enn det var i den forrige teksten'));
  });
});

describe('riggen', () => {
  test('godtar et feilfritt forsøk', () => { expect(feilI(lite())).toEqual([]); });
  const steg0 = (s: Partial<Steg>) => lite({ steg: [{ ...STEG[0], ...s }, ...STEG.slice(1)] });
  test.each<[string, Forsok, RegExp]>([
    ['utstyr som ikke står i lista', lite({ utstyr: [{ type: 'begerglass', navn: 'Begerglass' }] }), /reagensflaske brukes, men står ikke/],
    ['utstyr som aldri brukes', lite({ utstyr: [...lite().utstyr, { type: 'vekt', navn: 'Vekt' }] }), /vekt står i utstyrslista, men tas aldri fram/],
    ['kjemikalier som ikke står i lista', lite({ kjemikalier: [lite().kjemikalier[0]] }), /H2O brukes, men står ikke/],
    ['kjemikalier som ikke finnes', lite({ kjemikalier: [...lite().kjemikalier, { hva: { sub: 'tullstoff', g: 1 }, navn: 'Tull', mengde: '1 g' }] }), /tullstoff.*finnes ikke/],
    ['faglig krav som ikke holder, med målt verdi', steg0({ forvent: [{ hva: 'Basisk løsning', c: { t: 'pH', obj: 'glass', op: '>', v: 8 } }] }), /Steg 1: Basisk løsning \| krav: pH\(glass\) > 8 \| observert: .*pH 1,/],
    ['«ferdig» som alltid er sann', steg0({ ferdig: { t: 'volum', obj: 'glass', op: '<', mL: 500 } }), /oppfylt allerede før/],
    ['«ferdig» som aldri blir sann', steg0({ ferdig: { t: 'volum', obj: 'glass', op: '>', mL: 50 } }), /ikke oppfylt etter/],
    ['steg uten observer og ferdig', steg0({ observer: undefined, ferdig: undefined }), /verken «observer» eller «ferdig»/],
    ['avbrutte handlinger', steg0({ handlinger: [{ a: 'hell', fra: 'flaske', til: 'borte', mL: 20 }] }), /Handling 1 ble avbrutt/],
    ['referanser uten fase', steg0({ forvent: [{ hva: 'Klorid', c: { t: 'mol', obj: 'glass', ref: 'Cl-', op: '<', v: 1 } }] }), /mangler fase/],
    ['ting som står oppå hverandre', lite({ oppsett: [lite().oppsett[0], { ...lite().oppsett[1], at: [0.03, 0] } as never] }), /Plassering: .*overlapper/],
    ['ting utenfor benken', lite({ oppsett: [lite().oppsett[0], { ...lite().oppsett[1], at: [-1.3, 0] } as never] }), /Plassering: .*(utenfor|kanten)|Handling 2 ble avbrutt/],
    ['desimalpunktum', lite({ ingress: 'Bruk 2.5 g.' }), /desimalkomma/],
  ])('finner %s', (_, f, m) => { expect(feilI(f).join('\n')).toMatch(m); });
});

/** `farer` er advarslene oppskriften skal gi, for eksempel klorgass i elektrolysen. Uten feltet skal den ikke gi noen. */
interface Oppskrift { navn: string; oppsett: Action[]; handlinger: Action[]; slutt: Cond[]; farer?: RegExp[] }
const guide = readFileSync(new URL('../docs/SKRIVE-FORSOK.md', import.meta.url), 'utf8');
const OPPSKRIFTER = [...guide.matchAll(/```js oppskrift\n([\s\S]*?)```/g)].map((m) => new Function(`return (${m[1]})`)() as Oppskrift);

describe('oppskriftene i docs/SKRIVE-FORSOK.md', () => {
  test('alle er med', () => { expect(OPPSKRIFTER.map((o) => o.navn)).toEqual(['titrering', 'gassoppsamling', 'bad på løft', 'digel i leirtrekant', 'papirkromatografi', 'filtrering', 'destillasjon', 'elektrolyse', 'pusse, skylle og veie', 'reagensrørserie', 'oppvarming', 'kalorimeter']); });
  test.each(OPPSKRIFTER.map((o) => [o.navn, o] as const))('%s virker', (_, o) => {
    const w = new World(), farer: string[] = [];
    w.on((e) => { if (e.type === 'melding' && e.niva === 'fare') farer.push(e.tekst); });
    for (const a of o.oppsett) expect(w.do(a, { straks: true }).avbrutt, JSON.stringify(a)).toBeUndefined();
    expect(plassfeil(w)).toEqual([]);
    for (const a of o.handlinger) { const x = w.do(a); if (!x.ferdig) w.kjor(x); expect(x.avbrutt, JSON.stringify(a)).toBeUndefined(); }
    for (const c of o.slutt) expect(w.test(c), `${condTekst(c)}: ${maltFor(w, c)}`).toBe(true);
    expect(plassfeil(w)).toEqual([]);
    expect(w.sol.reduce((s, x) => s + x.mL, 0)).toBeLessThan(0.3);
    const ventet = o.farer ?? [];
    expect(farer.filter((t) => !ventet.some((m) => m.test(t))), 'advarsler oppskriften ikke varsler om').toEqual([]);
    expect(ventet.filter((m) => !farer.some((t) => m.test(t))).map(String), 'ventede advarsler som ikke kom').toEqual([]);
  }, 30_000);
});

describe('registeret', () => {
  test('id-ene er unike, står på riktig nivå og kan slås opp', () => {
    expect(new Set(FORSOK.map((f) => f.id)).size).toBe(FORSOK.length);
    for (const f of FORSOK) { expect(REKKEFOLGE[f.niva], f.id).toContain(f.id); expect(finnForsok(f.id)).toBe(f); expect(forsokPaNiva(f.niva)).toContain(f); }
  });
  test('alle de 109 forsøkene er med i rekkefølgen (70 i docs/FORSOK.md, 15 i docs/FORSOK-STROM.md og 24 i docs/FORSOK-NYE-*.md), og «relatert» peker bare på dem', () => {
    const alle = Object.values(REKKEFOLGE).flat();
    expect(new Set(alle).size).toBe(109);
    expect(FORSOK.map((f) => f.id)).toEqual(alle); // alle er skrevet, og de står i denne rekkefølgen
    for (const f of FORSOK) for (const id of f.relatert ?? []) expect(alle, `${f.id} → ${id}`).toContain(id);
  });
});
