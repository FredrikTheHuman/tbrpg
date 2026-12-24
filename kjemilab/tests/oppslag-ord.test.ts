/**
 * Tre har prøvd laben med ord fra kjøkkenet, med slurvete skrivemåter og med alt fra skolekjemien. Her er alle ordene med fasit.
 * Radene i tests/data er [ord, svar, fasit slik prøveren skrev den]. Svaret er
 *   "NaCl"        sikkert, uten spørsmål
 *   "~NaCl"       lest med en skrivefeil, og laben sier fra
 *   "?KCl|CaCl2"  laben spør, og disse er blant forslagene
 *   null          ukjent, uten forslag
 * Listene fra de tre ordprøvene, ord-runde1 til ord-runde3, er lest slik skrivefeltet leser den, med styrke og tilstand i navnet («kons. H2SO4»). Der betyr
 *   "=eddik"      laben har ikke akkurat det, bruker noe som ligner, og sier fra
 * Svarene i dem er skrevet ut fra laben og lest mot fasiten etterpå. Listene vokter mot tilbakefall, men er ikke en ny prøve.
 * «Villa», «lakserolje» og «soppfjerner» sto som ukjente fordi laben ikke kunne dem da. Tredje prøve ba om dem, og de har nå svaret prøverne ventet.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ERSTATNINGER, LIGNENDE, SAVNEDE } from '../src/chem/ikke-i-skapet.ts';
import { slaaOpp } from '../src/chem/oppslag.ts';
import { tolk } from '../src/chem/parse.ts';
import { normaliser, postene } from '../src/chem/search.ts';
import { lagForslag, tolkMedForslag } from '../src/ui/forslag.ts';
import { reagenser } from '../src/ui/setningsramme.ts';
import { sagt } from './setning-hjelp.ts';
import { benk } from './ui-fraser-hjelp.ts';

type Rad = [ord: string, svar: string | null, fasit: string];
type Frase = [tekst: string, stoff: string | null, mengde: Record<string, number | string> | string, fasit?: string];
const les = <T>(navn: string): T[] => JSON.parse(readFileSync(new URL(`./data/ord-${navn}.json`, import.meta.url), 'utf8'));

const registrert = new Set(postene().flatMap((p) => [p.s.navn, ...p.s.trivial, ...p.s.synonymer].map(normaliser)));
const faktisk = (ord: string): string | null => { const s = slaaOpp(ord); return s.slag === 'ukjent' ? null : s.slag === 'spor' ? '?' + s.forslag.map((x) => x.stoff.id).join('|') : (s.rettet ? '~' : '') + s.stoff!.id; };

/** Hva som er galt med svaret, eller ingenting. Varer kan komme til etter at lista ble laget, og da er ordet selv et navn i registeret. */
function feil([ord, svar, fasit]: Rad, nyttNavn = true): string[] {
  const er = faktisk(ord), linje = [`«${ord}» (${fasit}): ventet ${svar}, fikk ${er}`];
  if (er === svar || (nyttNavn && er && !/^[?~]/.test(er) && registrert.has(normaliser(ord)) && (svar === null || svar.startsWith('?')))) return [];
  if (svar === null || er === null) return linje;
  if (svar.startsWith('?')) { const l = er.slice(1).split('|'); return er.startsWith('?') && l.length <= 3 && svar.slice(1).split('|').every((x) => l.includes(x)) ? [] : linje; }
  return linje;
}

describe('ordene folk skriver', () => {
  it.each([['hjemmet', 'varer fra kjøkken, bad og garasje'], ['slurv', 'skrivefeil, dialekt, engelsk og særskriving'], ['skole', 'alt fra skolekjemien']])('%s: %s', (navn) => {
    expect(les<Rad>(navn).flatMap((r) => feil(r))).toEqual([]);
  });
  it('vanlige ord som ikke er stoffer, blir aldri et stoff', () => {
    expect(les<Rad>('umulig').flatMap((r) => feil(r, false))).toEqual([]);
  });
  it('spør aldri om mer enn tre ting, og sier alltid fra når en skrivefeil er rettet', () => {
    const gale: string[] = [];
    for (const f of ['hjemmet', 'slurv', 'skole', 'umulig']) for (const [ord] of les<Rad>(f)) {
      const s = slaaOpp(ord); if (s.slag === 'spor' && (s.forslag.length < 1 || s.forslag.length > 3)) gale.push(`${ord}: ${s.forslag.length} forslag`);
      if (s.slag === 'ukjent' && s.forslag.length) gale.push(`${ord}: ukjent med forslag`);
      if (s.rettet && s.stoff!.fase === 's') { const t = tolk(`5 g ${ord}`); if (t.reagens && !/^Leste «/.test(t.advarsel ?? '')) gale.push(`${ord}: ${t.advarsel}`); }
    }
    expect(gale).toEqual([]);
  });
  it('setter ikke noe i glasset når den spør eller ikke kjenner ordet', () => {
    const gale: string[] = [];
    for (const f of ['hjemmet', 'slurv', 'skole', 'umulig']) for (const [ord] of les<Rad>(f)) if (slaaOpp(ord).slag !== 'sikkert') for (const m of ['5 g ', '10 mL ']) { const r = tolk(m + ord).reagens; if (r && slaaOpp(r.sub).slag !== 'sikkert' && ord.length > 2) gale.push(`${m}${ord} → ${r.sub}`); }
    expect(gale).toEqual([]);
  });
});

const RUNDER = ['runde1', 'runde2', 'runde3'];
describe('de 1050 navnene fra de tre ordprøvene', () => {
  const svaret = (ord: string): string | null => { const t = tolk(ord); return t.stoff ? (/Laben har ikke/.test(t.advarsel ?? '') ? '=' : slaaOpp(ord).rettet ? '~' : '') + t.stoff.id : t.forslag.length ? `?${t.forslag.map((x) => x.stoff.id).join('|')}` : null; };
  it.each(RUNDER)('%s får svaret de skal ha', (navn) => {
    expect(les<Rad>(navn).flatMap(([ord, svar, fasit]) => { const er = svaret(ord), l = er?.startsWith('?') ? er.slice(1).split('|') : []; return er === svar || svar?.startsWith('?') && l.length > 0 && svar.slice(1).split('|').every((x) => l.includes(x)) ? [] : [`«${ord}» (${fasit}): ventet ${svar}, fikk ${er}`]; })).toEqual([]);
  });
  it('laben sier aldri at den mangler noe som står i skapet', () => {
    const eier = new Map(postene().flatMap((p) => [p.s.navn, ...p.s.trivial].map((x): [string, string] => [normaliser(x), p.s.id])));
    expect(LIGNENDE.flatMap((ord) => { const id = eier.get(normaliser(ord)), s = slaaOpp(ord); return id && s.stoff?.id !== id ? [`${ord}: ${s.stoff?.id}, men ${id} står i skapet`] : []; })).toEqual([]);
  });
  it('et navn laben ikke forstår, får alltid en ferdig utfylt beskjed eller noe å velge blant', () => {
    expect(RUNDER.flatMap((x) => les<Rad>(x)).flatMap(([ord]) => { const t = tolk(ord), s = `${t.feil ?? ''} ${t.advarsel ?? ''}`; return (t.stoff || t.forslag.length || t.feil) && !/undefined|NaN|null|\[object/.test(s) ? [] : [`${ord}: ${s}`]; })).toEqual([]);
  });
});

describe('skrivefeltet', () => {
  /** Skrivefeltet leser også ord som står løst ved navnet, så her finner det mer enn tolk() gjør alene. */
  const MER: Record<string, string> = { 'kobber(II)karbonat basisk': 'Cu2(OH)2CO3', 'lut og kaldt vann': 'NaOH + H2O', 'H2O(g)': '' /* vanndamp lages ved å koke vann, og feltet sier det */ };
  const uten = (id: string): string => id.replace(/_pulver$/, '');
  it.each(['runde2', 'runde3'])('gir det samme stoffet som oppslaget, med og uten mengde foran (%s)', (runde) => {
    const k = benk().k(), gale: string[] = [];
    for (const [ord, svar] of les<Rad>(runde)) for (const t of [ord, `5 g ${ord}`]) {
      const c = tolkMedForslag(t, k, lagForslag(t, k, [])), lest = t !== ord && /Leste «/.test(sagt(c)) && svar?.startsWith('?') && !svar.includes('|'); // «5 g amoniak»: bare en dobbel bokstav feil, og feltet sier hva det leste
      const er = c.slag === 'ukjent' || c.slag === 'utstyr' ? '' : reagenser(c).map((r) => uten(r.sub)).join(' + '), skal = MER[ord] ?? (svar === null || svar[0] === '?' && !lest ? '' : uten(svar.replace(/^[~=?]/, '')));
      if (er !== skal) gale.push(`«${t}»: ventet ${skal || 'ingenting'}, fikk ${er || 'ingenting'}`);
    }
    expect(gale).toEqual([]);
  }, 60000);
});

describe('regler som gjelder også for ord ingen har prøvd', () => {
  it.each([
    ['1,3-propandiol', 'propan-1,3-diol'], ['2-heksanon', 'heksan-2-on'], ['cis-9-oktadekensyre', 'oljesyre'], ['α-D-glukose', 'glukose'], ['para-kresol', '4-metylfenol'], ['dialuminiumtrioksid', 'Al2O3'], ['dijerntrioksid', 'Fe2O3'], ['trijerntetraoksid', 'Fe3O4'],
    ['jern(II)ammoniumsulfat', '(NH4)2Fe(SO4)2_6H2O'], ['al2(so4)3', 'Al2(SO4)3_18H2O'], ['anhydrisk natriumsulfat', 'Na2SO4'], ['zinc granules', 'Zn'],
  ])('«%s» er %s', (ord, id) => { expect(faktisk(ord)).toBe(id); });
  it.each([
    ['fluorvannstoff', 'HF'], ['jodvannstoffsyre', 'HI'], ['jern to klorid', 'FeCl2_4H2O'], ['kobber to sulfat', 'CuSO4_5H2O'], ['kromatløsning', '?K2CrO4|Na2CrO4|(NH4)2CrO4'], ['Ajax kalkfjerner', 'kalkfjerner'], ['Zalo oppvaskmiddel', 'oppvaskmiddel'], ['oppvaskmiddel til oppvaskmaskin', 'oppvasktablett'],
    ['vannkokeravkalker', 'kalkfjerner'], ['blyoksid gult', 'PbO'], ['vann fra Skagerrak', 'sjovann'], ['vannglass', 'vannglass'], ['kaliumnitrat p.a.', 'KNO3'], ['saltsyre pro analysi', 'HCl'], ['vitamin c tabletter', 'c_vitamintablett'], ['Ariel color', 'vaskepulver'], ['saltvann fra Nordsjøen', 'sjovann'], ['saltvann fra havet', 'sjovann'], ['norsk tikrone', 'mynt_gul'],
  ])('«%s» er %s, bygd som ord fra tredje ordprøve', (ord, id) => { expect(faktisk(ord)).toBe(id); });
  it.each(['trans-9-oktadekensyre', '(Z)-but-2-en', 'smørvoks', 'båtolje', 'kobberslange', 'sommerhus', 'jernhest'])('«%s» blir ikke noe annet enn det er', (ord) => { expect(slaaOpp(ord).slag).toBe('ukjent'); });
  it('et salt av et metall laben mangler, får ikke forslag om andre metaller', () => { for (const x of ['titan(III)klorid', 'gull(III)klorid', 'lantannitrat']) { const s = slaaOpp(x); expect(s.beskjed).toMatch(/^Laben har ikke/); expect(s.isteden!.every((y) => !/kalium|natrium|ammonium/.test(y.stoff.navn))).toBe(true); } });
});

describe('mengder', () => {
  it('stoffene som heter noe på -glass, kan ha mengde foran, men «et vannglass» er til å ha noe i', () => {
    const k = benk().k(), felt = (t: string): string[] => reagenser(tolkMedForslag(t, k, lagForslag(t, k, []))).map((r) => r.sub);
    expect(felt('20 mL vannglass')).toEqual(['vannglass']); expect(felt('5 g pleksiglass')).toEqual(['PMMA']); expect(felt('kobbersulfat i vannglass').sort()).toEqual(['CuSO4_5H2O', 'vannglass']); expect(felt('salt i et vannglass')).toEqual(['NaCl']);
  });
  it('skrivefeltet fullfører ikke et ord som er helt skrevet', () => {
    const k = benk().k(); for (const t of ['5 g hydrogenkarbonat', '5 g Aragon']) expect(tolkMedForslag(t, k, lagForslag(t, k, [])).slag).toBe('ukjent');
  });
  it('en skrivefeil gir samme form og mengde som det rette navnet', () => {
    for (const [feil, rett] of [['kokksalt', 'koksalt'], ['natronn', 'natron'], ['pottaskke', 'pottaske'], ['salltsyre', 'saltsyre'], ['kobbersullfat', 'kobbersulfat']]) for (const m of ['5 g ', '20 mL ', '1 ts ']) expect([m + feil, tolk(m + feil).reagens]).toEqual([m + feil, tolk(m + rett).reagens]);
  });
  it.each([['et kvart kilo mel', 'hvetemel', { g: 250 }], ['kilo sukker', 'sakkarose', { g: 1000 }], ['en liten ske natron', 'NaHCO3', { g: 5 }], ['8 x 20 mL vann', 'H2O', { mL: 160 }], ['3 x 1,5 g sink', 'Zn', { g: 4.5 }], ['en dott stålull', 'Fe', { g: 1, form: 'fiber' }], ['en rødbet', 'rodbetsaft', { mL: 75 }], ['2 teposer grønn te', 'te_pulver', { g: 4 }], ['en halv vitamin c-tablett', 'c_vitamintablett', { g: 0.4 }]])('«%s»', (t, sub, m) => { expect(tolk(t).reagens).toMatchObject({ sub, ...m }); });
  it('fraser gir riktig stoff, form og mengde', () => {
    const gale: string[] = [];
    for (const [tekst, stoff, mengde, fasit] of les<Frase>('fraser')) {
      const t = tolk(tekst), r = t.reagens as Record<string, number | string> | undefined;
      if (typeof mengde === 'string') {
        const er = r ? `${r.sub} med mengde` : t.stoff?.id ?? (t.forslag.length ? '?' + t.forslag.map((x) => x.stoff.id).join('|') : null);
        if (er !== stoff) gale.push(`${tekst} (${mengde}): ventet ${stoff}, fikk ${er}`);
        continue;
      }
      // Romtettheten til en vare kan justeres litt. Formen og styrken kan ikke det.
      const lik = r && r.sub === stoff && Object.entries(mengde).every(([k, v]) => (k === 'g' && typeof v === 'number' ? Math.abs(Number(r[k]) / v - 1) < 0.15 : r[k] === v)) && ['mL', 'g', 'M', 'pst', 'drops'].every((k) => (r[k] !== undefined) === (mengde[k] !== undefined));
      if (!lik) gale.push(`${tekst} (${fasit}): ventet ${stoff} ${JSON.stringify(mengde)}, fikk ${JSON.stringify(r)} ${t.feil ?? ''}`);
    }
    expect(gale).toEqual([]);
  });
  it('et pulver på skje eller desiliter veier etter løs romtetthet', () => {
    const g = (t: string) => tolk(t).reagens?.g ?? NaN;
    expect(g('en strøken teskje sinkoksid')).toBeGreaterThan(2.5); expect(g('en strøken teskje sinkoksid')).toBeLessThan(5.5);
    expect(g('1 dl mel')).toBeCloseTo(60, 0); expect(tolk('1 dl mel').reagens?.mL).toBeUndefined();
    expect(g('en toppet teskje sukker')).toBeGreaterThan(1.5 * g('en strøken teskje sukker'));
  });
  it('samme vare uten mengde får samme svar hver gang', () => {
    for (const o of ['salt', 'mel', 'eddik', 'sink', 'kobbersulfat']) expect(tolk(o)).toEqual(tolk(` ${o} `));
  });
});

describe('stoffer laben kjenner, men ikke har', () => {
  it('får en grunn i hel setning, og foreslår bare noe som finnes', () => {
    expect(SAVNEDE.filter((n) => { const s = slaaOpp(n); return s.slag !== 'ukjent' || !s.beskjed || !/^[A-ZÆØÅ].*\.$/.test(s.beskjed); })).toEqual([]);
    expect(ERSTATNINGER.filter((n) => { const s = slaaOpp(n); return s.slag !== 'sikkert' || !!s.rettet || !s.stoff!.paaHylla; })).toEqual([]);
  });
  it.each([['neodym', /nesten aldri/], ['uran', /radioaktivt/], ['TNT', /sprengstoff/], ['sinksulfitt', /natriumsulfitt/], ['HNO2', /natriumnitritt/]])('%s', (ord, re) => { const t = tolk(`5 g ${ord}`); expect(t.reagens).toBeUndefined(); expect(t.savnet).toBe(true); expect(t.feil).toMatch(re); });
  it('et navn på noe annet enn et metallsalt får ikke beskjed om ioner', () => { expect(slaaOpp('fosforjodid').beskjed).toBeUndefined(); });
});

describe('reagenser som selges i én styrke', () => {
  it.each([['10 mL natronlut', 'NaOH', 30], ['10 mL kalilut', 'KOH', 30], ['5 g natronlut', 'NaOH', 30]])('%s', (q, sub, pst) => { const t = tolk(q); expect(t.reagens).toMatchObject({ sub, pst }); expect(t.advarsel).toMatch(/selges som/); });
  it('styrken som er skrevet, gjelder', () => { expect(tolk('10 mL 2 M natronlut').reagens).toEqual({ sub: 'NaOH', M: 2, mL: 10 }); expect(tolk('10 mL fortynnet natronlut').reagens?.M).toBe(1); });
  it('metanal i mL er formalin, og metanalgass er gass', () => { expect(tolk('10 mL formaldehyd').reagens?.sub).toBe('formalin'); expect(tolk('10 mL metanalgass').reagens?.sub).toBe('metanal'); });
});

describe('formler med to bokstaver', () => {
  it.each([['CO', 'CO'], ['Co', 'Co'], ['NO', 'NO'], ['Ni', 'Ni'], ['Ti', 'Ti'], ['Si', 'Si'], ['Ca', 'Ca']])('«%s» er %s', (ord, id) => { expect(faktisk(ord)).toBe(id); });
  it.each([['co', ['Co', 'CO']], ['no', ['NO']], ['ni', ['Ni']], ['ti', ['Ti']], ['si', ['Si']]])('«%s» må laben spørre om', (ord, ider) => { const s = slaaOpp(ord); expect(s.slag).toBe('spor'); expect(s.forslag.map((x) => x.stoff.id).sort()).toEqual([...ider].sort()); });
});

it('et oppslag tar under 5 ms', () => {
  const ord = ['hjemmet', 'slurv', 'umulig', 'skole'].flatMap((f) => les<Rad>(f).map(([o]) => o)); slaaOpp('oppvarming');
  const c = process.cpuUsage(); for (const o of ord) slaaOpp(`${o}x`); const b = process.cpuUsage(c);
  expect((b.user + b.system) / 1000 / ord.length).toBeLessThan(5);
});
