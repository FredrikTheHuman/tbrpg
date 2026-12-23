/** «Hva betyr det?» etter hvert steg og «Hva fant vi ut?» til slutt: teksten i forsøkene, og når den kommer i visningen. */
import { describe, expect, test } from 'vitest';
import { FORSOK, finnForsok } from '../src/handbook/index.ts';
import { Runner, TENKEPAUSE, hensiktstekst, lesetid } from '../src/handbook/runner.ts';
import type { Forsok, Steg } from '../src/handbook/types.ts';
import { side } from '../src/lab/uhell-regler.ts';
import { World } from '../src/lab/world.ts';
import { feiltekst, kjorForsok, likhet, slutningsfeil } from './handbok-rigg.ts';

const med = FORSOK.filter((f) => f.oppsummering || f.svar || f.steg.some((s) => s.slutning));

describe('teksten', () => {
  test('mønstrene er med: ett fra hvert nivå og ett med strøm', () => {
    for (const id of ['alkalimetaller-i-vann', 'serie-og-parallell', 'titrering-sterk-syre', 'daniell-celle', 'jodklokke']) expect(finnForsok(id)?.oppsummering, id).toBeTruthy();
  });
  test.each(med.map((f) => [f.id, f] as const))('%s har korte slutninger som sier mer enn observasjonen', (_, f) => { expect(slutningsfeil(f).map(feiltekst)).toEqual([]); });
  test('hensikten kan leses som «Vi vil …» i alle forsøkene', () => {
    for (const f of FORSOK) expect(hensiktstekst(f), f.id).toMatch(/^Vi vil [a-zæøå]+e?\b.{10,}[.!?]$/);
  });
  test.each<[string, Partial<Forsok>, Partial<Steg>, RegExp]>([
    ['for lang', {}, { slutning: `Altså ${'veldig '.repeat(40)}lang.` }, /høyst 200/],
    ['tre setninger', {}, { slutning: 'Syra er brukt opp. Basen er i overskudd. Derfor er pH høy.' }, /3 setninger/],
    ['gjentar det man ser', {}, { slutning: 'Vi ser at løsningen skifter farge fra gult til grønt.' }, /nesten lik/],
    ['uten observasjon', {}, { observer: undefined, slutning: 'Altså er syra brukt opp.' }, /ingen observasjon/],
    ['bare ett funn', { oppsummering: [{ funn: 'Fargen skiftet.', slutning: 'Syra er brukt opp.' }] }, {}, /to til fire funn/],
    ['uten svar', { svar: undefined }, {}, /Svaret på hensikten er tom/],
  ])('kontrollen sier fra: %s', (_, f, s, m) => { const g = lite(f); g.steg[0] = { ...g.steg[0], ...s }; expect(slutningsfeil(lite()).map(feiltekst)).toEqual([]); expect(slutningsfeil(g).map(feiltekst).join('\n')).toMatch(m); });
  test('likhet: samme ord gir 1, og helt andre ord gir 0', () => { expect(likhet('Løsningen blir gul', 'Gul blir løsningen')).toBe(1); expect(likhet('Løsningen blir gul', 'Syra er brukt opp')).toBe(0); });
});

function lite(x: Partial<Forsok> = {}): Forsok {
  const steg: Steg[] = ['Løsningen skifter farge fra gult til grønt.', 'Vannet blir varmt.'].map((observer, i) => ({ tekst: `Hell ${i + 1}0 mL vann i glasset.`, handlinger: [{ a: 'hell', fra: 'flaske', til: 'glass', mL: 10 }], observer, slutning: ['Syra er altså brukt opp av basen.', 'Reaksjonen gir fra seg energi.'][i] }));
  return { id: 'lite', tittel: 'Lite', niva: 'naturfag', tema: 'Prøve', ingress: 'Et lite forsøk.', minutter: 1, vanskelighet: 1, hensikt: 'Finne ut når syra er brukt opp. Dette er en prøve.', bakgrunn: ['Vann.'], utstyr: [], kjemikalier: [], hms: { tekst: ['Trygt.'], vernebriller: false, avfall: 'Vasken.' },
    oppsett: [{ a: 'ta-fram', type: 'begerglass', id: 'flaske', storrelse: '250', at: [-0.2, 0], innhold: [{ sub: 'H2O', mL: 100 }] }, { a: 'ta-fram', type: 'begerglass', id: 'glass', storrelse: '250', at: [0, 0] }],
    steg, resultat: ['Ferdig.'], ligninger: [], sporsmal: [], oppsummering: [{ funn: 'Fargen skiftet.', slutning: 'Syra er brukt opp.' }, { funn: 'Det ble varmt.', slutning: 'Reaksjonen gir energi.' }], svar: 'Syra er brukt opp når fargen skifter.', ...x };
}
const start = (modus: 'demo' | 'veiledet', f = lite()) => { const w = new World(), r = new Runner(w); r.start(f, modus); return { w, r, f }; };
/** Spiller med 60 bilder i sekundet og skriver ned når kortet skifter side. */
function spill(r: Runner, fart = 1, maks = 200): { side: string; t: number }[] {
  const ut: { side: string; t: number }[] = []; r.fart = fart;
  for (let t = 0; t < maks; t += 1 / 60) { const side = `${r.kortside}${r.kortside === 'funn' ? r.funn : r.ferdig ? '' : r.steg}${r.kortside === 'steg' && r.utfort[r.steg] ? ' gjort' : ''}`; if (ut.at(-1)?.side !== side) ut.push({ side, t }); if (r.ferdig && !r.spiller) break; r.kjor(1 / 60); }
  return ut;
}

describe('visningen', () => {
  test('hensikten først, så observasjon og slutning etter hvert steg, og til slutt funnene og svaret', () => {
    const { r } = start('demo');
    expect(spill(r).map((x) => x.side)).toEqual(['hensikt0', 'steg0', 'steg0 gjort', 'slutning0', 'steg1', 'steg1 gjort', 'slutning1', 'funn0', 'funn1', 'svar']);
    expect([r.ferdig, r.spiller, r.feil]).toEqual([true, false, null]);
  });
  test('eleven rekker å lese observasjonen og tenke før slutningen kommer, og å lese slutningen', () => {
    const { r, f } = start('demo'), s = spill(r), tid = (side: string) => { const i = s.findIndex((x) => x.side === side); return s[i + 1].t - s[i].t; };
    expect(tid('steg0 gjort')).toBeGreaterThanOrEqual(lesetid(f.steg[0].observer!) + TENKEPAUSE - 0.05);
    expect(tid('slutning0')).toBeGreaterThanOrEqual(lesetid(f.steg[0].slutning!) - 0.05);
    expect(tid('hensikt0')).toBeGreaterThanOrEqual(lesetid(hensiktstekst(f)) - 0.05);
    expect(tid('funn0')).toBeGreaterThanOrEqual(lesetid(f.oppsummering![0].funn) + lesetid(f.oppsummering![0].slutning) - 0.05);
  });
  test('farten virker på lesetida også', () => {
    const en = spill(start('demo').r, 1).at(-1)!.t, atte = spill(start('demo').r, 8).at(-1)!.t;
    expect(atte).toBeLessThan(en / 4);
  });
  test('ingenting skjer på benken mens hensikten står der', () => {
    const { w, r } = start('demo'); const t = w.t;
    while (r.kortside === 'hensikt') { expect(w.t).toBe(t); r.kjor(1 / 60); }
  });
  test('uten slutninger er visningen som før', () => {
    const f = lite({ oppsummering: undefined, svar: undefined }); for (const s of f.steg) delete s.slutning;
    const { r } = start('demo', f); expect(spill(r).map((x) => x.side)).toEqual(['hensikt0', 'steg0', 'steg0 gjort', 'steg1', 'steg1 gjort', 'steg']);
  });
  test('neste og forrige blar i funnene, og forrige fra det første går til det siste steget', () => {
    const { r } = start('demo'); r.gaTil(2); r.spolFerdig();
    expect([r.ferdig, r.spiller, r.kortside, r.funn]).toEqual([true, false, 'funn', 0]);
    r.neste(); expect([r.kortside, r.funn]).toEqual(['funn', 1]);
    r.neste(); expect(r.kortside).toBe('svar'); r.neste(); expect(r.kortside).toBe('svar');
    r.forrige(); r.forrige(); expect([r.kortside, r.funn]).toEqual(['funn', 0]);
    r.forrige(); expect([r.steg, r.kortside]).toEqual([1, 'steg']);
  });
  test('pause stopper blaingen, og spill fortsetter', () => {
    const { r } = start('demo'); while (!r.ferdig) r.kjor(1 / 60);
    r.pause(); for (let i = 0; i < 1800; i++) r.kjor(1 / 60); expect([r.kortside, r.funn]).toEqual(['funn', 0]);
    r.spill(); expect(spill(r).at(-1)!.side).toBe('svar');
  });
  test('gjør selv: slutningen kommer først når steget er utført og eleven spør', () => {
    const { w, r } = start('veiledet'); expect(r.kortside).toBe('steg');
    r.visSlutning(); expect(r.kortside).toBe('steg');
    w.do({ a: 'hell', fra: 'flaske', til: 'glass', mL: 10 }, { straks: true }); r.visSteg(); while (!r.utfort[0]) r.kjor(1 / 60);
    for (let i = 0; i < 1200; i++) r.kjor(1 / 60); expect([r.steg, r.kortside]).toEqual([0, 'steg']);
    r.visSlutning(); expect(r.kortside).toBe('slutning');
    r.neste(); expect([r.steg, r.kortside]).toEqual([1, 'steg']);
    r.neste(); expect([r.ferdig, r.kortside]).toEqual([true, 'funn']); for (let i = 0; i < 1200; i++) r.kjor(1 / 60); expect(r.funn).toBe(0);
  });
});

describe('for stor natriumbit', () => {
  const f = FORSOK.find((x) => x.id === 'alkalimetaller-i-vann')!, siste = f.steg.at(-1)!;
  const gram = (s: (typeof f.steg)[number] | undefined) => (s ? s.handlinger : f.oppsett).flatMap((a) => (a.a === 'tilsett' ? [a.hva] : a.a === 'ta-fram' ? a.innhold ?? [] : [])).filter((r) => r.sub === 'Na').reduce((g, r) => g + (r.g ?? 0), 0);
  test('dobbelt så lang kant er åtte ganger så mye metall og fire ganger så stor flate, og tallene i teksten stemmer', () => {
    const liten = gram(undefined), stor = gram(siste), a = side('Na', liten), b = side('Na', stor);
    expect([stor / liten, b / a, (b / a) ** 2].map((x) => +x.toFixed(6))).toEqual([8, 2, 4]);
    expect([a, b].map((x) => x.toFixed(1))).toEqual(['3.7', '7.4']);
    expect(f.resultat.join(' ')).toContain('3,7 mm'); expect(f.resultat.join(' ')).toContain('7,4 mm');
  });
  test('steget er merket, står sist, og mengden står ikke i lista læreren henter etter', () => {
    expect(f.steg.map((s) => !!s.bareILaben)).toEqual([...f.steg.slice(1).map(() => false), true]);
    expect(f.kjemikalier.filter((k) => k.hva.sub === 'Na').map((k) => k.hva.g)).toEqual([0.05]);
    expect(f.hms.tekst.join(' ')).toMatch(/bare her i laben/);
  });
  test('riggen godtar et uhell bare i et steg som er merket, og krever at det skjer der', () => {
    const om = (merket: boolean, g: number) => kjorForsok(lite({ steg: [{ tekst: 'Slipp biten i vannet.', observer: 'Det smeller.', bareILaben: merket || undefined, handlinger: [{ a: 'tilsett', til: 'flaske', hva: { sub: 'Na', g, form: 'biter' } }, { a: 'vent', s: 12, fart: 1 }] }], oppsummering: undefined, svar: undefined })).feil.map(feiltekst).filter((x) => /[Uu]hell|Søl/.test(x));
    expect(om(false, 0.4).join('\n')).toMatch(/Uhell i et steg som skal gjøres på ordentlig: alkalimetall/);
    expect(om(true, 0.4)).toEqual([]);
    expect(om(true, 0.02).join('\n')).toMatch(/skjer ikke noe uhell/);
  });
});
