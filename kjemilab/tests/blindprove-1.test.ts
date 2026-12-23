/** Regresjonstester for funnene i blindprøve 1: hverdagsstoffer, naturfag og kjemi 1 og 2. Hver gruppe feilet før rettelsen, og søsken av samme grunn er med. */
import { describe, expect, it } from 'vitest';
import { standardDb } from '../src/chem/db.ts';
import { tolk } from '../src/chem/parse.ts';
import { lagLab, type Lab } from './lab-hjelp.ts';
import type { Reagens } from '../src/chem/types.ts';
import { iKulor, kar, Kar } from './virkelig-hjelp.ts';

const antall = (k: Kar, id: string) => k.ev.filter((e) => e.id === id).length;
const L = (sub: string, M: number, mL: number): Reagens => ({ sub, M, mL });

describe('blekemidler og fargestoffer', () => {
  it('bassengklor og eddik gir klorgass med advarsel', () => {
    const k = kar('100 mL eddik', '1 ts bassengklor').ga(30);
    expect(k.ut.Cl2).toBeGreaterThan(2e-5); expect(k.ev.some((e) => e.kind === 'fare')).toBe(true);
  });
  it.each([['20 mL rødkålsaft', 100, 0.45], ['20 mL rødvin', 100, 0.45]] as [string, number, number][])('klorin bleker %s', (q, s, maks) => {
    const k = kar(q, '5 mL klorin').ga(s); expect(k.farge(3).metning).toBeLessThan(maks); expect(k.farge(3).lyshet).toBeGreaterThan(0.85);
  });
  it('oksygenbleking tar rødvin i varmt vann, men er langsommere enn klorin', () => {
    const ox = kar('50 mL vann 50 grader', '20 mL rødvin', '5 g natriumperkarbonat').ga(20), t = ox.farge(3).lyshet; ox.bad(50, 500);
    expect(ox.farge(3).lyshet).toBeGreaterThan(t + 0.05); expect(ox.farge(3).lyshet).toBeGreaterThan(0.75);
  });
  it('klorin og alkohol eller aceton gir kloroform (haloform)', () => {
    for (const q of ['15 mL aceton', '5 mL etanal']) expect(kar('100 mL klorin', q).ga(200).n('aq:triklormetan') + kar('100 mL klorin', q).ga(200).n('org:triklormetan'), q).toBeGreaterThan(1e-4);
  });
  it('kullet tar fargestoffer og jod, men ikke salt', () => {
    for (const q of ['10 dråper rød konditorfarge', '5 mL metylenblått', '1 mL jodløsning']) {
      const k = kar('100 mL vann', q).ga(2), s = k.farge(3).metning; k.til('5 g aktivt kull').ga(300); expect(s, q).toBeGreaterThan(0.05); expect(k.farge(3).metning, q).toBeLessThan(0.03);
    }
    const na = kar('100 mL 0,1 M natriumklorid', '5 g aktivt kull').ga(200); expect(na.c('aq:Na+')).toBeCloseTo(0.1, 2); expect(na.har('adsorpsjon')).toBe(false);
  });
  it('betanin blir gult i sterk lut', () => { const k = kar('50 mL rødbetsaft', '2 g natriumhydroksid').ga(60); expect(iKulor(k.farge(1).hue, 15, 65)).toBe(true); });
  it('te og jernvitriol blir blekk', () => { const k = kar('100 mL te', '0,1 g jern(II)sulfat').ga(120); expect(k.farge(3).lyshet).toBeLessThan(0.15); expect(k.har('jerngallus')).toBe(true); });
});

describe('såpe, olje og plast', () => {
  it('syre gjør såpa til uløselig fettsyre', () => {
    const k = kar('100 mL vann', '1 g natriumoleat').ga(20); expect(k.turb()).toBeLessThan(0.2);
    k.til('30 mL 0,1 M saltsyre').ga(20); expect(k.turb()).toBeGreaterThan(2); expect(k.har('fettsyre-ut')).toBe(true);
    k.ga(1500, { stir: 0 }); expect(k.n('org:oljesyre')).toBeGreaterThan(2e-3);
  });
  it('såpevann holder litt olje fordelt i vannet lenge etter at du har ristet, og for mye olje tar det ikke', () => {
    // Forsøket «Lag såpe» lovet melkehvit blanding, men olja lå klar og gul øverst etter et halvt minutt.
    const litt = kar('5 mL vann', '0,1 g natriumoleat', '0,3 mL olivenolje').ga(20, { stir: 1 }), n0 = litt.n('org:triolein') + litt.n('aq:emulgertfett');
    expect(litt.turb()).toBeGreaterThan(15); expect(litt.ga(120, { stir: 0 }).n('org:triolein') / n0).toBeLessThan(0.25); expect(litt.turb()).toBeGreaterThan(15);
    const uten = kar('5 mL vann', '0,3 mL olivenolje').ga(20, { stir: 1 }).ga(30, { stir: 0 }); expect(uten.n('aq:emulgertfett')).toBeLessThan(0.05 * uten.n('org:triolein'));
    // Rolig røring river ikke olja opp i små dråper.
    expect(kar('5 mL vann', '0,1 g natriumoleat', '0,3 mL olivenolje').ga(20, { stir: 0.3 }).n('aq:emulgertfett') / n0).toBeLessThan(0.1);
  });
  it('oppvaskmiddel og omrøring gir en emulsjon, og uten såpe blir det to lag', () => {
    const med = kar('100 mL vann', '20 mL solsikkeolje', '5 mL Zalo').ga(60, { stir: 1 }), uten = kar('100 mL vann', '20 mL solsikkeolje').ga(60, { stir: 1 });
    expect(med.turb()).toBeGreaterThan(20); expect(uten.turb()).toBeLessThan(1); expect(med.ga(300, { stir: 0 }).turb()).toBeGreaterThan(20);
  });
  it('isopor faller sammen i aceton, men ikke i sprit eller vann', () => {
    expect(kar('100 mL aceton', '5 g isopor').ga(20).g('polystyren_myk')).toBeGreaterThan(4.5);
    for (const q of ['100 mL etanol', '100 mL vann']) expect(kar(q, '5 g isopor').ga(20).g('polystyren_myk'), q).toBe(0);
  });
  it('lim og boraks gir slim, og eddik ødelegger det', () => { const k = kar('30 mL hobbylim', '30 mL vann', '5 g boraks').ga(60); expect(k.har('slim')).toBe(true); k.til('60 mL eddik').ga(60); expect(k.har('slim-syre')).toBe(true); });
});

describe('oppvarming og forbrenning', () => {
  it('sukker smelter, brunes og forkulles', () => {
    const k = new Kar(['5 g sukker'], { Tamb: 453, UA: 0.5 }); expect(k.til_((q) => q.n('s:sukkerkulor') > 1e-4, 900, {}, 0.5)).toBeGreaterThan(20); expect(k.g('C')).toBeLessThan(0.05);
    k.ga(400, { Tamb: 600 }, 0.5); expect(k.g('C')).toBeGreaterThan(0.2);
  });
  it.each([['krystallsoda', 33], ['natriumacetat-trihydrat', 58], ['jern(III)klorid-heksahydrat', 37]])('%s smelter i sitt eget krystallvann', (q, T) => {
    const k = kar(`5 g ${q}`).ga(200, { Tamb: T + 273 - 6, UA: 3 }); expect(k.har(k.ev.find((e) => e.id.startsWith('smelting'))?.id ?? 'smelting')).toBe(false);
    k.ga(200, { Tamb: T + 273 + 15, UA: 3 }); const m = k.ev.filter((e) => e.id.startsWith('smelting:')); expect(m.length).toBe(1); expect(m[0].tekst).toContain('krystallvann'); expect(k.m.Vp).toBeGreaterThan(5e-4);
  });
  it('permanganat antenner frostvæske etter noen sekunder', () => { const k = kar('8 g kaliumpermanganat', '5 mL etan-1,2-diol'), t = k.til_((q) => q.har('etan-1,2-diol-KMnO4'), 120); expect(t).toBeGreaterThan(5); expect(t).toBeLessThan(60); });
  it('salpeter og sukker brenner ut', () => { const k = kar('6 g kaliumnitrat', '4 g sukker').ga(3, { tent: true }); k.ga(40); expect(k.g('KNO3')).toBeLessThan(1.5); expect(k.g('sakkarose')).toBeLessThan(0.5); });
  it('peroksid i varmt, basisk vann bobler av oksygen', () => { const k = kar('200 mL vann 60 grader', '15 g natriumperkarbonat').ga(60); expect(k.har('H2O2-base')).toBe(true); expect(kar('100 mL 3 % hydrogenperoksid').ga(60).har('H2O2-base')).toBe(false); });
  it('flytende nitrogen koker bort uten å blande seg', () => { const k = kar('200 mL vann', '50 mL flytende nitrogen').ga(120); expect(k.T).toBeLessThan(14); expect(k.g('N2_flytende')).toBeLessThan(1); expect(k.m.volume).toBeLessThan(210); });
});

describe('organisk og uorganisk i kjemi 1 og 2', () => {
  it.each(['2-naftol', 'tymol', 'vanillin', 'hydrokinon'])('fenolen %s løses i lut', (q) => { const k = kar('50 mL 1 M natriumhydroksid', `0,5 g ${q}`).ga(200); expect(k.m.state.solids.filter((l) => l.sub !== 'Na2CO3').reduce((n, l) => n + l.mol, 0)).toBeLessThan(2e-4); });
  it('diazotering og azokobling gir et rødt fargestoff', () => {
    const k = new Kar(['5 mL 6 M saltsyre', '0,5 mL anilin'], { Tamb: 277, UA: 5 }).ga(60); k.til('5 mL 1 M natriumnitritt').ga(60); expect(k.c('aq:benzendiazonium+')).toBeGreaterThan(0.1);
    k.til('30 mL 2 M natriumhydroksid', '1 g 2-naftol').ga(120); expect(k.g('sudan-1')).toBeGreaterThan(0.2);
  });
  it('kromat og peroksid i syre blir dypblått og så grønt', () => {
    const k = kar('10 mL 0,02 M kaliumdikromat', '5 mL 1 M svovelsyre', '2 mL 3 % hydrogenperoksid').ga(3); expect(k.c('aq:CrO5')).toBeGreaterThan(5e-3); expect(iKulor(k.farge(1).hue, 200, 270)).toBe(true);
    k.ga(600); expect(k.c('aq:CrO5')).toBeLessThan(1e-3); expect(k.m.state.aq['Cr+3']).toBeGreaterThan(2e-4);
  });
  it('bly(IV)oksid og konsentrert saltsyre gir klor', () => { const k = kar('10 mL 37 % saltsyre', '1 g bly(IV)oksid').ga(120); expect(k.ut.Cl2 + (k.m.state.gas.Cl2 ?? 0)).toBeGreaterThan(5e-4); });
  it('vismutat og persulfat gjør mangan(II) om til permanganat', () => { expect(kar('10 mL 0,002 M mangan(II)sulfat', '10 mL 2 M salpetersyre', '0,5 g natriumbismutat').ga(60).c('aq:MnO4-')).toBeGreaterThan(5e-4); });
  it('kobolt og tartrat katalyserer peroksid: rosa, grønt, rosa', () => {
    const k = kar('60 mL vann', '5 g kaliumnatriumtartrat', '20 mL 6 % hydrogenperoksid').bad(65, 120); k.til('5 mL 0,3 M kobolt(II)klorid'); let gronn = false;
    for (let i = 0; i < 40 && !gronn; i++) { k.bad(65, 5); gronn = iKulor(k.farge(1).hue, 70, 170); }
    expect(gronn).toBe(true); k.bad(65, 400); expect(iKulor(k.farge(1).hue, 310, 30)).toBe(true); expect(k.g('CoCO3')).toBeLessThan(0.01);
  });
  it('messing løses i salpetersyre, ikke i saltsyre', () => {
    const k = kar('20 mL 65 % salpetersyre', '1 g messing').ga(120); expect(k.g('messing')).toBeLessThan(0.6); expect(k.m.state.aq['Cu+2'] / k.m.state.aq['Zn+2']).toBeCloseTo(5 / 3, 1);
    expect(kar('20 mL 2 M saltsyre', '1 g messing').ga(120).g('messing')).toBeGreaterThan(0.99);
  });
  it.each([['etanol', 'etanal'], ['propan-2-ol', 'propanon'], ['metanol', 'metanal']])('glovarmt kobber(II)oksid gjør %s om til %s', (a, p) => {
    const k = kar(`20 mL ${a}`).ga(1); k.m.add({ sub: 'CuO', g: 0.2, T: 600 }); k.ga(10); expect(k.n('aq:' + p)).toBeGreaterThan(5e-4); expect(kar(`20 mL ${a}`, '0,2 g kobber(II)oksid').ga(10).n('aq:' + p)).toBeLessThan(1e-9);
  });
  it('en ester i likevekt meldes ikke som hydrolyse', () => { const k = kar('10 mL 3-metylbutan-1-ol', '10 mL iseddik', '1 mL konsentrert svovelsyre').bad(80, 1200, { opening: 1 }, 0.5); k.bad(20, 60).bad(80, 300, { opening: 1 }, 0.5); expect(k.har('hydrolyse-3-metylbutyletanoat')).toBe(false); });
  it('kalsiumsitrat er lite løselig (0,85 g/L ved 18 °C)', () => { const k = kar('100 mL vann', '1 g kalsiumsitrat').ga(3000, {}, 0.5); expect(1 - k.g('Ca3sitrat2_4H2O')).toBeGreaterThan(0.05); expect(1 - k.g('Ca3sitrat2_4H2O')).toBeLessThan(0.13); });
  it('mettet saltløsning har riktig tetthet (CRC, 2 %)', () => {
    for (const [s, g, w, rho] of [['natriumklorid', 26, 74, 1.197], ['kaliumklorid', 24, 76, 1.162], ['kaliumjodid', 50, 50, 1.545], ['kalsiumklorid', 40, 60, 1.396]] as const) { const k = kar(`${w} mL vann`, `${g} g ${s}`).bad(20, 600); expect(k.m.tetthetPolar() / rho, s).toBeGreaterThan(0.98); expect(k.m.tetthetPolar() / rho, s).toBeLessThan(1.02); }
  });
  it('sukker- og sitronsyreløsning har riktig tetthet, og 100 mL såpe eller lim fyller 100 mL', () => {
    for (const [q, g, rho] of [['sukker', 40, 1.1765], ['sitronsyre', 10, 1.0392]] as const) { const k = kar(`${100 - g} mL vann`, `${g} g ${q}`).bad(20, 900); expect(k.m.tetthetPolar() / rho, q).toBeGreaterThan(0.995); expect(k.m.tetthetPolar() / rho, q).toBeLessThan(1.005); }
    for (const q of ['oppvaskmiddel', 'hobbylim', 'grønnsåpe', 'honning', 'klorin']) expect(Math.abs(kar(`100 mL ${q}`).m.volume - 100), q).toBeLessThan(1.6);
  });
  it('fire sukkerarter i honning gir én melding om gjæring', () => { const k = kar('200 mL vann 37 grader', '30 mL honning', '3 g tørrgjær').ga(300); expect(k.ev.filter((e) => /^gjaering-\w+$/.test(e.id)).length).toBe(1); expect(antall(k, 'gass:N2')).toBe(0); });
  it('alle reaksjoner og stoffer henger sammen', () => { const db = standardDb(); expect(db.valider()).toEqual([]); });
});

describe('ord som ble lest feil', () => {
  it.each([['1 kopp te', 'te', 200], ['50 mL vann i et glass', 'H2O', 50], ['1 glass vann', 'H2O', 200], ['1 dl svart kaffe', 'kaffe', 100]])('%s', (q, sub, mL) => { expect(tolk(q as string).reagens).toMatchObject({ sub, mL }); });
  it.each([['2 tabletter aspirin', 'globoid'], ['2 aspirintabletter', 'globoid'], ['1 tablett paracetamol', 'paracet'], ['5 g tiosulfat', 'Na2S2O3_5H2O'], ['5 g gips', 'CaSO4_0.5H2O'], ['1 g kaliumperm', 'KMnO4']])('%s er %s', (q, sub) => { expect(tolk(q).reagens?.sub).toBe(sub); });
  it.each([['1 ts tran', 'tran'], ['2 g lim', 'hobbylim'], ['1 g pepper', 'pepper']])('%s er en vare laben har: %s', (q, sub) => { expect(tolk(q).reagens?.sub).toBe(sub); });
  it.each(['50 mL saft', '5 g karbonat', '1 g sulfat', '2 g jodid'])('gjetter ikke på «%s»', (q) => { const t = tolk(q); expect(t.reagens).toBeUndefined(); expect(t.feil).toMatch(/kan være flere ting\. Mente du .+ eller .+\?$/); });
});

describe('i laboratoriet', () => {
  const flamme = (hva: Reagens, s: number): Lab => {
    const l = lagLab(); l.ta('bunsenbrenner', 'b', 0); l.gjor({ a: 'tenn', id: 'b' }); l.gjor({ a: 'sett', id: 'b', felt: 'luft', verdi: 1 }); l.ta('digeltang', 't', 0.3); l.gjor({ a: 'tilsett', til: 't', hva });
    l.spill({ a: 'test', verktoy: 't', i: 'b', hvor: 'flamme', s }); return l;
  };
  it('kobberblikk gløder og blir svart i flammen, og blankt igjen i sprit', () => {
    const l = flamme({ sub: 'Cu', g: 2, form: 'plate' }, 25); expect(l.T('t')).toBeGreaterThan(550); expect(l.mix('t').mol('s:CuO')).toBeGreaterThan(5e-6);
    l.ta('begerglass', 'k', 0.6, 0, [{ sub: 'etanol', mL: 20 }]); l.spill({ a: 'hell', fra: 't', til: 'k' }); l.w.step(10); expect(l.mix('k').mol('aq:etanal')).toBeGreaterThan(5e-6); expect(l.mix('k').mol('s:CuO')).toBeLessThan(2e-6);
  });
  it('aluminiumsfolie smelter, men brenner ikke. Magnesiumbånd brenner opp på noen sekunder', () => {
    const a = flamme({ sub: 'Al', g: 0.5, form: 'folie' }, 20); expect(a.kjemi()).toContain('smelting:Al'); expect(a.kjemi()).not.toContain('forbrenning-Al'); expect(a.mix('t').mol('s:Al')).toBeGreaterThan(0.018);
    const m = flamme({ sub: 'Mg', g: 0.05, form: 'band' }, 15); expect(m.kjemi()).toContain('forbrenning-Mg'); expect(m.mix('t').mol('s:Mg')).toBeLessThan(5e-5); expect(m.kjemi()).not.toContain('smelting:Mg');
  });
  const celle = (a: Reagens[], ea: string, b: Reagens[], eb: string): number => {
    const l = lagLab(); l.ta('begerglass', 'v', -0.12, 0, a); l.ta('begerglass', 'h', 0.12, 0, b);
    for (const [id, i, sub] of [['ev', 'v', ea], ['eh', 'h', eb]]) { l.ta('elektrode', id, undefined, 0, undefined, { state: { sub } }); l.gjor({ a: 'plasser', id, i }); }
    l.gjor({ a: 'koble', fra: 'v', til: 'h', med: 'saltbro' }); l.ta('multimeter', 'V', 0, -0.25);
    l.gjor({ a: 'koble', fra: 'V', til: 'eh', med: 'ledning', kontaktFra: 'pluss' }); l.gjor({ a: 'koble', fra: 'V', til: 'ev', med: 'ledning', kontaktFra: 'minus' }); l.w.step(60);
    return l.w.reading('V')!.verdi!;
  };
  it('sølv–sølvklorid-elektroden holder potensialet sitt (0,22–0,24 V)', () => {
    expect(celle([L('KCl', 1, 60), L('AgNO3', 0.1, 1)], 'Ag', [L('AgNO3', 0.1, 60)], 'Ag')).toBeCloseTo(0.51, 1); const c = celle([L('KCl', 1, 60), { sub: 'AgCl', g: 0.2 }], 'Ag', [L('CuSO4', 1, 60)], 'Cu'); expect(c).toBeGreaterThan(0.07); expect(c).toBeLessThan(0.13);
  });
  it('elektrolyse av bromid i U-rør gir brom ved anoden og base ved katoden', () => {
    const l = lagLab(); l.ta('stativ', 's', 0); l.ta('klemme', 'kl'); l.gjor({ a: 'plasser', id: 'kl', i: 's' }); l.ta('u-ror', 'U', undefined, 0, [L('KBr', 0.5, 80), { sub: 'fenolftalein', drops: 3 }]); l.gjor({ a: 'plasser', id: 'U', i: 'kl' });
    for (const [id, slot] of [['p', 'venstre'], ['m', 'hoyre']]) { l.ta('elektrode', id, undefined, 0, undefined, { state: { sub: 'C' } }); l.gjor({ a: 'plasser', id, i: 'U', slot }); }
    l.ta('stromforsyning', 'S', 0.4, -0.1); l.gjor({ a: 'koble', fra: 'S', til: 'p', med: 'ledning', polFra: '+' }); l.gjor({ a: 'koble', fra: 'S', til: 'm', med: 'ledning', polFra: '-' }); l.gjor({ a: 'sett', id: 'S', felt: 'U', verdi: 6 }); l.gjor({ a: 'sett', id: 'S', felt: 'pa', verdi: true }); l.w.step(300);
    const U = l.w.krev('U') as Parameters<typeof l.w.armMix>[0], a = l.w.armMix(U, 'venstre'), k = l.w.armMix(U, 'hoyre');
    expect(a.conc('aq:Br3-') + a.conc('aq:Br2')).toBeGreaterThan(1e-3); expect(k.conc('aq:Br3-') + k.conc('aq:Br2')).toBeLessThan(1e-5); expect(k.pH!).toBeGreaterThan(10.5);
  });
  it('en tykk filterkake holder på mye vann, men kan skrapes av når trakten har sluttet å dryppe', () => {
    const l = lagLab(); l.ta('erlenmeyerkolbe', 'E', -0.1); l.ta('trakt', 'T', 0.1, 0, undefined, { state: { filterpapir: true } }); l.gjor({ a: 'plasser', id: 'T', i: 'E' });
    l.ta('begerglass', 'B', 0.25, 0, [{ sub: 'H2O', mL: 40 }, { sub: 'CaCO3', g: 15, form: 'pulver' }]); l.ta('urglass', 'u', 0.45);
    l.spill({ a: 'filtrer', fra: 'B', trakt: 'T' }); l.w.step(900); expect(l.mix('T').volume).toBeGreaterThan(1.5); l.spill({ a: 'hell', fra: 'T', til: 'u' }); expect(l.mix('u').mol('s:CaCO3') * 100.09).toBeGreaterThan(10);
  });
  it('sier fra når brenneren står ved siden av røret', () => {
    const l = lagLab(); l.ta('stativ', 's', 0); l.ta('klemme', 'kl'); l.gjor({ a: 'plasser', id: 'kl', i: 's' }); l.ta('reagensror', 'r', undefined, 0, [{ sub: 'NH4Cl', g: 2 }]); l.gjor({ a: 'plasser', id: 'r', i: 'kl' }); l.ta('bunsenbrenner', 'b'); l.gjor({ a: 'plasser', id: 'b', i: 's', slot: 'fot' }); l.gjor({ a: 'tenn', id: 'b' }); l.w.step(30);
    expect(l.meldinger().some((q) => q.includes('ved siden av'))).toBe(true);
  });
});
