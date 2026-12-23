/**
 * Meldingene fra motoren sier bare det en elev ser i akkurat dette glasset. Hver gruppe prøver rettelsen og noen nabotilfeller:
 * det som skal meldes, det som er for lite til å ses, og det som avhenger av karet eller av hva som er tilsatt.
 */
import { describe, expect, it } from 'vitest';
import { tolk } from '../src/chem/parse.ts';
import { normaliser } from '../src/chem/search.ts';
import { parNavn, tall } from '../src/chem/ligning.ts';
import { REACTIONS } from '../src/chem/registry.ts';
import { iKaret } from '../src/chem/tekst.ts';
import type { MixEnv } from '../src/chem/types.ts';
import { lagLab } from './lab-hjelp.ts';
import { iKulor, Kar, kar } from './virkelig-hjelp.ts';

const ror: Partial<MixEnv> = { capacity: 0.02, opening: 1.8, surface: 1.8, Cves: 8, kar: 'ror' };
const iRor = (...q: string[]) => new Kar(q, ror);
const meldt = (k: Kar, id: string) => k.ev.find((e) => e.id === id)?.tekst ?? '';
const alle = (k: Kar) => k.ev.map((e) => e.tekst ?? '').join(' ');

describe('det man ikke kan se, meldes ikke', () => {
  it('bunnfall: ingenting under et par mg/L, svakt uklart litt over, bunnfall når det er tett', () => {
    // 100 mL med 0,03, 0,6 og 14 mg sølvklorid
    const rekke = ['0,02 mL 0,01 M', '0,04 mL 0,1 M', '1 mL 0,1 M'].map((q) => kar('100 mL 0,01 M natriumklorid', `${q} sølvnitrat`).ga(20));
    expect(rekke[0].ev.filter((e) => /AgCl/.test(e.id))).toEqual([]);
    expect(rekke[1].har('uklar:AgCl')).toBe(true); expect(rekke[1].har('felling:AgCl')).toBe(false); expect(meldt(rekke[1], 'uklar:AgCl')).toMatch(/svakt uklar/);
    expect(meldt(rekke[2], 'felling:AgCl')).toMatch(/hvitt bunnfall/);
  });
  it('en jern(III)kloridløsning rett fra flasken gir ikke bunnfall av hydroksid', () => {
    for (const q of ['50 mL 0,1 M jern(III)klorid', '50 mL 0,01 M jern(III)klorid', '50 mL 0,002 M jern(III)klorid']) expect(kar(q).ga(60).ev.filter((e) => /Fe\(OH\)3/.test(e.id)), q).toEqual([]);
    expect(kar('20 mL 0,1 M jern(III)klorid', '10 mL 1 M natriumhydroksid').ga(5).har('felling:Fe(OH)3')).toBe(true);
  });
  it('et snev av hydroksid i kobberslam ser ingen, men det synes i klar væske, på en spiker og over sand', () => {
    const felt = (k: Kar) => k.ev.filter((e) => /Cu\(OH\)2|Zn\(OH\)2/.test(e.id)).map((e) => e.id);
    const slam = kar('25 mL 0,5 M kobbersulfat', '1,5 g sinkpulver').ga(90, { stir: 1 }); slam.til('30 mL 0,5 M kobbersulfat').ga(120, { stir: 1 }); expect(felt(slam)).toEqual([]);
    for (const fast of ['0,01 g natriumklorid', '3 cm jerntråd', '3 g sand']) expect(felt(kar('50 mL 0,1 M kobbersulfat', fast).ga(5).til('3 mL 0,1 M natriumhydroksid').ga(5)), fast).toContain('felling:Cu(OH)2');
    expect(kar('50 mL 0,2 M natriumtiosulfat', '2 g sand', '5 mL 2 M saltsyre').ga(60).har('tiosulfat-syre')).toBe(true);
  });
  it('en hinne på et salt er ikke en løsning med farge', () => {
    expect(kar('1 g vannfritt kobbersulfat', '0,005 mL vann').ga(60).ev.filter((e) => /^(farge|kompleks|krystallisering|opplosning)/.test(e.id))).toEqual([]);
    expect(kar('1 g vannfritt kobbersulfat', '10 mL vann').ga(60).har('farge:blå')).toBe(true);
  });
  it('fargen skifter ikke av at noe helles ut, men av at løsningen fortynnes', () => {
    const k = kar('100 mL 0,1 M kobbersulfat').ga(3); k.m.takeVolume(90); k.ga(5); expect(k.ev.filter((e) => e.kind === 'fargeendring')).toEqual([]);
    k.til('150 mL vann').ga(5); expect(k.ev.filter((e) => e.kind === 'fargeendring').length).toBeGreaterThan(0);
  });
  it('et kompleks meldes når det er det som gir fargen', () => {
    expect(kar('20 mL 0,01 M jern(III)klorid', '2 mL 0,1 M kaliumtiocyanat').ga(3).har('kompleks:FeSCN+2')).toBe(true);
    const rod = kar('20 mL 0,01 M jern(III)nitrat', '2 mL 0,1 M kaliumtiocyanat').ga(3); rod.til('2 mL 1 M natriumklorid').ga(5); expect(rod.har('kompleks:FeCl+2')).toBe(false);
    for (const [a, b] of [['2 mL 1 % stivelse', '2 dråper jod-kaliumjodid'], ['0,2 mL 1 % stivelse', '1 dråpe jod-kaliumjodid']]) expect(kar(a, b).ga(3).har('kompleks:stivelseI3-'), a).toBe(true);
  });
});

describe('meldinger som passer til karet og mengdene', () => {
  it('dugg øverst i et reagensrør, på glasset i et beger og damp over en digel', () => {
    expect(iKaret('{Dugg}.', 'ror')).toBe('Det dugger øverst i røret.');
    const id = 'spalting-NaHCO3', T: Partial<MixEnv> = { Tamb: 520, UA: 2 };
    expect(meldt(iRor('2 g natron').ga(120, T), id)).toMatch(/øverst i røret/);
    expect(meldt(new Kar(['2 g natron'], { kar: 'glass' }).ga(120, T), id)).toMatch(/på glasset/);
    expect(meldt(new Kar(['2 g natron'], { kar: 'apen' }).ga(120, T), id)).not.toMatch(/dugger|rør/);
  });
  it('laben kjenner karet: varmt natron i et reagensrør og i en digel', () => {
    const tekst = (type: string) => {
      const l = lagLab(); l.ta(type, 'o', 0.4, 0, [{ sub: 'NaHCO3', g: 1, form: 'pulver' }]);
      if (type === 'reagensror') { l.ta('stativ', 'st', 0.2); l.ta('klemme', 'k', 0.6); l.gjor({ a: 'plasser', id: 'k', i: 'st' }); l.gjor({ a: 'plasser', id: 'o', i: 'k' }); }
      for (let i = 0; i < 40; i++) { l.mix('o').state.T = 480; l.w.step(1); } return l.hendt.flatMap((e) => (e.type === 'kjemi' && e.ev.id === 'spalting-NaHCO3' ? [e.ev.tekst] : [])).join(' ');
    };
    expect(tekst('reagensror')).toMatch(/øverst i røret/); const d = tekst('digel'); expect(d.length).toBeGreaterThan(5); expect(d).not.toMatch(/rør|glasset/);
  });
  it('magnesium: metallet blir bare borte når det er syre nok, og løsningen bare varm når det er lite av den', () => {
    const t = (...q: string[]) => meldt(kar(...q).ga(5), 'metall-syre-Mg');
    expect(t('20 mL 1 M saltsyre', '0,1 g magnesiumbånd')).toMatch(/, løsningen blir varm, og metallet blir fort mindre\.$/);
    expect(t('5 mL 1 M saltsyre', '1 g magnesiumbånd')).not.toMatch(/mindre|borte/);
    expect(t('200 mL 1 M saltsyre', '0,05 g magnesiumbånd')).not.toMatch(/varm/);
  });
  it('såpa gir «elefanttannkrem», ikke jodidet', () => {
    const t = (...q: string[]) => meldt(kar(...q).ga(10), 'H2O2-KI');
    expect(t('20 mL 6 M hydrogenperoksid', '5 mL oppvaskmiddel', '3 g kaliumjodid')).toMatch(/elefanttannkrem/);
    expect(t('20 mL 6 M hydrogenperoksid', '3 g kaliumjodid')).not.toMatch(/tannkrem|såpe/); expect(t('20 mL 1 M hydrogenperoksid', '1 g kaliumjodid')).not.toMatch(/tannkrem|voldsom/);
  });
  it('fenolftalein og stivelse nevnes bare når de er der', () => {
    expect(meldt(kar('100 mL vann', '0,2 g litium').ga(5), 'metall-vann-Li')).not.toMatch(/fenolftalein|rosa/);
    expect(alle(kar('50 mL vann', '1 g magnesiumbånd').ga(120))).not.toMatch(/rosa/); expect(alle(kar('50 mL vann', '3 dråper fenolftalein', '1 g magnesiumbånd').ga(120))).toMatch(/rosa|rødfiolett/);
  });
  it('en tekst har aldri bomull i en varm åpning, uløste plassholdere eller «Fe+2»', () => {
    const feil: string[] = [];
    for (const r of REACTIONS) for (const t of [r.observasjon, r.forklaring, r.fare, r.navn]) if (t && (/bomull/i.test(t) || /[A-Z][a-z]?[+-]\d/.test(t) || /\{(?!dugg\}|Dugg\})/.test(t) || /\bman\b.*\{/.test(t))) feil.push(`${r.id}: ${t}`);
    expect(feil).toEqual([]);
  });
});

describe('fargen er den man ser, også når stivelse eller tiocyanat er med', () => {
  const redoks = (k: Kar) => k.ev.filter((e) => /^(redoks|H2O2|jod)/.test(e.id)).map((e) => e.tekst).join(' ');
  it('jod og stivelse: blåfargen forsvinner, ikke en brun farge', () => {
    const med = kar('10 mL jod-kaliumjodid', '1 mL 1 % stivelse').ga(2).til('20 mL 0,1 M natriumtiosulfat').ga(5), uten = kar('10 mL jod-kaliumjodid').ga(2).til('20 mL 0,1 M natriumtiosulfat').ga(5);
    expect(redoks(med)).toMatch(/Blåfargen av jod og stivelse/); expect(redoks(med)).not.toMatch(/brun/); expect(redoks(uten)).toMatch(/brune jodfargen/);
    expect(redoks(kar('50 mL vann', '0,1 g askorbinsyre', '1 mL 1 % stivelse').ga(20).til('1 mL jod-kaliumjodid').ga(5))).toMatch(/Blåfargen/);
    expect(redoks(kar('10 mL 0,1 M kobbersulfat', '1 mL 1 % stivelse').til('10 mL 0,2 M kaliumjodid').ga(5))).toMatch(/blåsvart.*kobber\(I\)jodid/);
  });
  it('i en jodklokke forsvinner det ingen farge før omslaget', () => {
    const k = kar('50 mL 0,1 M kaliumjodid', '10 mL 0,01 M natriumtiosulfat', '2 mL 1 % stivelse', '10 mL 1 M svovelsyre', '30 mL 0,1 M hydrogenperoksid').ga(8);
    expect(k.farge(3).lyshet).toBeGreaterThan(0.97); expect(redoks(k)).not.toMatch(/forsvinner|blekner/);
    expect(k.har('H2O2-jodid')).toBe(false); expect(k.har('redoks:H2O2/H2O|SO4-2/SO3-2')).toBe(false);
    k.ga(60); expect(k.farge(3).lyshet).toBeLessThan(0.3); expect(meldt(k, 'H2O2-jodid')).toMatch(/Tiosulfatet er brukt opp.*blåsvart/);
    const uten = kar('40 mL vann', '10 mL 0,1 M kaliumjodid', '1 mL 1 % stivelse', '5 mL 1 M svovelsyre', '10 mL 0,1 M hydrogenperoksid').ga(5); expect(meldt(uten, 'H2O2-jodid')).not.toMatch(/[Tt]iosulfat/);
  });
  it('jern(III) er rødt med tiocyanat og gult uten', () => {
    const k = (...q: string[]) => redoks(kar('10 mL 0,05 M jern(II)sulfat', '2 mL 1 M svovelsyre', ...q).ga(2).til('2 mL 3 % hydrogenperoksid').ga(5));
    expect(k('5 mL 0,1 M kaliumtiocyanat')).toMatch(/rød av jern\(III\)/); expect(k('5 mL 0,1 M kaliumtiocyanat')).not.toMatch(/gul/); expect(k()).toMatch(/gul av jern\(III\)/);
    const r = kar('20 mL 0,05 M jern(III)klorid', '2 mL 0,1 M kaliumtiocyanat').ga(2).til('1 g askorbinsyre').ga(10); expect(r.ev.filter((e) => /Rødfargen/.test(e.tekst ?? '')).length).toBe(1);
  });
  it('jod i lut: fargen blekner først når jodet faktisk er borte', () => {
    const sterk = kar('10 mL jod-kaliumjodid', '5 mL 1 M natriumhydroksid').ga(15), svak = kar('10 mL jod-kaliumjodid', '5 mL 0,1 M natriumhydroksid').ga(15);
    expect(sterk.har('jod-base')).toBe(true); expect(sterk.farge(3).metning).toBeLessThan(0.1); expect(svak.har('jod-base')).toBe(false); expect(svak.farge(3).metning).toBeGreaterThan(0.5);
  });
});

it('redokspar skrives med hevet ladning og ekte minustegn', () => {
  expect(parNavn('Fe+2/Fe')).toBe('Fe²⁺/Fe'); expect(tall(-0.44, 2)).toBe('−0,44');
  for (const q of [['50 mL 0,1 M kobbersulfat', '2 g jernspiker'], ['50 mL 0,1 M sølvnitrat', '1 g kobbertråd'], ['50 mL 0,1 M kobbersulfat', '1 g sinkgranulat']]) {
    const f = kar(...q).ga(30).ev.filter((e) => e.id.startsWith('redoks:')).map((e) => e.forklaring ?? ''); expect(f.length, q[0]).toBeGreaterThan(0);
    for (const x of f) { expect(x).not.toMatch(/[A-Z][a-z]?[+-]\d|\s-\d|\d\.\d/); expect(x).toMatch(/[²⁺]/); }
  }
});

describe('rødkål i lut', () => {
  const gul = (k: Kar) => iKulor(k.farge(2).hue, 40, 70), rod = (k: Kar) => iKulor(k.farge(2).hue, 325, 15);
  it('ved pH 13 er fargen berget hvis syra kommer med en gang, og borte etter ti minutter', () => {
    const k = (s: number) => kar('5 mL rødkålsaft', '2 mL 0,5 M natriumhydroksid').ga(s, {}, 0.5).til('3 mL 1 M saltsyre').ga(5);
    const straks = k(5), sent = k(900); expect(rod(straks)).toBe(true); expect(sent.farge(2).metning).toBeLessThan(0.6 * straks.farge(2).metning + 0.4); expect(sent.n('aq:antocyaninkalkon-')).toBeGreaterThan(5 * sent.n('aq:antocyanin-'));
    expect(gul(kar('5 mL rødkålsaft', '2 mL 0,5 M natriumhydroksid').ga(900, {}, 0.5))).toBe(true);
  });
  it('raskere i sterkere lut, og ingenting skjer i salmiakk, soda eller såpevann', () => {
    const rest = (q: string) => { const k = kar('5 mL rødkålsaft', q).ga(60, {}, 0.5); return k.n('aq:antocyaninkalkon-') / (k.n('aq:antocyanin-') + k.n('aq:antocyaninkalkon-')); };
    const sterk = rest('5 mL 3 M natriumhydroksid'), middels = rest('5 mL 0,2 M natriumhydroksid'); expect(sterk).toBeGreaterThan(0.6); expect(middels).toBeGreaterThan(0.03); expect(middels).toBeLessThan(0.5 * sterk);
    for (const q of ['5 mL 1 M natriumkarbonat', '5 mL 0,1 M ammoniakk', '5 mL 0,1 M natron', '5 mL eddik']) expect(rest(q), q).toBeLessThan(0.02);
  });
});

describe('trijodmetan', () => {
  it('kommer ikke av såpa i elefanttannkremen, heller ikke mens den står og kjøles', () => {
    const k = new Kar(['20 mL 6,3 M hydrogenperoksid', '10 mL oppvaskmiddel', '14 g kaliumjodid', '10 mL vann'], { UA: 0.3, Cves: 60, stir: 0.1, capacity: 0.5 }).ga(400, {}, 0.2);
    expect(k.g('trijodmetan')).toBeLessThan(1e-5); expect(alle(k)).not.toMatch(/trijodmetan|sykehus/);
  });
  it('jodoformprøven virker på etanol, aceton og propan-2-ol, men ikke på metanol', () => {
    const p = (q: string) => kar('10 mL jod-kaliumjodid', `1 mL ${q}`, '5 mL 2 M natriumhydroksid').ga(120);
    const e = p('etanol'), a = p('aceton'), i = p('propan-2-ol'); for (const k of [e, a, i]) { expect(k.g('trijodmetan')).toBeGreaterThan(0.01); expect(k.har('felling:trijodmetan')).toBe(true); }
    expect(a.g('trijodmetan')).toBeGreaterThan(e.g('trijodmetan')); expect(p('metanol').g('trijodmetan')).toBe(0);
  });
});

describe('fenolftalein som på skolen', () => {
  const s = tolk('3 dråper fenolftalein').stoff!;
  it('0,5 % i etanol: brannfarlig og irriterer øynene, men er ikke merket som kreftfremkallende', () => {
    expect(s.H).toEqual(['H225', 'H319']); expect(s.ghs).toEqual(['GHS02', 'GHS07']); expect(s.blanding!.deler[0]).toEqual({ sub: 'fenolftalein_pulver', g: 5 });
    for (const q of ['1 g fenolftaleinpulver', '1 g fenolftalein pulver', '1 g fast fenolftalein']) expect(tolk(q).stoff!.H, q).toContain('H350');
    for (const q of ['5 dråper fenolftalein', '2 mL fenolftaleinløsning', '3 dråper fenolftalein 1 %']) expect(tolk(q).stoff!.id, q).toBe('fenolftalein');
  });
  it.each([['100 mL 0,001 M natriumhydroksid', true], ['100 mL 0,1 M saltsyre', false], ['100 mL vann', false], ['25 mL 0,1 M natriumkarbonat', true]] as const)('3 dråper i %s', (q, rosa) => {
    const f = kar(q, '3 dråper fenolftalein').ga(3).farge(5); expect(f.metning > 0.2 && iKulor(f.hue, 290, 335)).toBe(rosa);
  });
});

describe('tørkemidler i et organisk lag', () => {
  const ester = (salt: string) => new Kar(['14 mL etyletanoat', '0,4 mL vann', '0,4 mL etanol', salt], { stir: 0.6, capacity: 0.1, opening: 3, surface: 15 }).ga(20).ga(400, { stir: 0 }, 0.2);
  it.each([['5 g kalsiumklorid', 'Cl-'], ['3 g vannfritt natriumsulfat', 'Na+'], ['2 g vannfritt kalsiumklorid', 'Cl-']])('%s løser seg ikke i esteren', (salt, ion) => {
    const k = ester(salt), g0 = Number(/^\d+/.exec(salt)![0]); expect(k.n('aq:' + ion)).toBeLessThan(5e-5); expect(k.m.state.solids.reduce((a, l) => a + l.mol * k.m.db.info(l.sub).M, 0)).toBeGreaterThan(0.99 * g0);
    expect(k.m.Vp).toBeLessThan(5e-5); expect(alle(k)).not.toMatch(/løses i vannet|krystalliserer ut|koker|to lag/);
  });
  it('er det mer vann enn saltet kan binde, løser det seg i vannet', () => {
    const k = new Kar(['14 mL etyletanoat', '3 mL vann', '1 g kalsiumklorid']).ga(60); expect(k.g('CaCl2')).toBeLessThan(0.05); expect(k.har('opplosning:CaCl2')).toBe(true);
    expect(kar('50 mL vann', '5 g kalsiumklorid').ga(60).faste()).toEqual([]);
  });
  it('koksalt i heksan blir liggende', () => { const k = kar('20 mL heksan', '1 g salt').ga(60); expect(k.g('NaCl')).toBeCloseTo(1, 3); expect(k.har('opplosning:NaCl')).toBe(false); });
});

describe('oppslaget gjetter ikke', () => {
  it.each(['saft', 'tran', 'pepper', 'lim', 'tre', 'eddk', 'luft', 'olje', 'kali', 'natr', 'trans', 'natriumkloritt', 'kaliumsulfitt', 'cis'])('«%s» blir ikke et annet stoff', (o) => {
    const t = tolk(`5 g ${o}`); if (t.stoff && [t.stoff.navn, ...t.stoff.trivial, ...t.stoff.synonymer].some((n) => normaliser(n) === normaliser(o))) return; // laben har stoffet, som «tre» eller «pepper»
    expect(t.reagens).toBeUndefined(); expect(t.stoff).toBeUndefined(); expect(t.feil).toMatch(/^Fant ikke|^Laben har ikke|^Luft trenger du ikke|kan være flere ting/);
  });
  it('snø er is', () => { expect(tolk('5 g snø').reagens).toMatchObject({ sub: 'H2O', form: 'biter', T: 0 }); });
  it.each(['syre', 'oksid', 'metall', 'indikator'])('«%s» er mange stoffer', (o) => { const t = tolk(`5 g ${o}`); expect(t.reagens).toBeUndefined(); expect(t.feil).toMatch(/mange stoffer/); });
  it.each([['natriumklord', 'NaCl'], ['svovlsyre', 'H2SO4'], ['fenoftalein', 'fenolftalein'], ['etnol', 'etanol'], ['natriumklorit', 'NaCl'], ['kaliumklorit', 'KCl'], ['edik', 'eddik']])('skrivefeilen «%s» sies fra om, eller laben spør', (o, id) => {
    const t = tolk(`5 mL ${o}`); if (t.reagens) { expect(t.stoff?.id).toBe(id); expect(t.advarsel).toMatch(new RegExp(`Leste «${o}» som`)); }
    else { expect(t.feil).toMatch(/Mente du/); expect(t.forslag?.[0]?.stoff.id).toBe(id); }
  });
  it.each([['zink', 'Zn'], ['jod', 'I2'], ['bly', 'Pb'], ['te', 'te|te_pulver'], ['salt', 'NaCl'], ['kobolt', 'Co'], ['phenolphthalein', 'fenolftalein|fenolftalein_pulver'], ['natriumhydroxid', 'NaOH']])('«%s» er greit', (o, id) => { expect(id.split('|')).toContain(tolk(`5 g ${o}`).stoff?.id); }); // fem gram er like gjerne pulveret som løsningen
});

describe('fargestoffer mellom to lag', () => {
  it('fargestoff i lut oppstår ikke når alkoholen skilles ut, og massen holder', () => {
    const k = kar('1 mL bromtymolblått', '0,05 mL propan-2-ol', '20 g kalsiumhydrid'), m0 = k.m.totalmasse() + k.m.rt.regnskap.gUt;
    k.ga(3, { stir: 0 }); expect(k.m.totalmasse() + k.m.rt.regnskap.gUt).toBeCloseTo(m0, 6);
  });
});
