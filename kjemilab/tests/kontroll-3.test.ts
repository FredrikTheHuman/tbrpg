/** Regresjonstester fra etterkontrollen med 150 frie blandinger og 25 celler. Hver test er en feil som faktisk fantes. */
import { describe, expect, it } from 'vitest';
import { tolk } from '../src/chem/parse.ts';
import { vaeskefarge } from '../src/chem/tekst.ts';
import { absorbans } from '../src/chem/visual.ts';
import type { Reagens } from '../src/chem/types.ts';
import { type Lab, lagLab } from './lab-hjelp.ts';
import { iKulor, kar, Kar, mix } from './virkelig-hjelp.ts';

const navn = (q: string) => vaeskefarge(absorbans(mix(q), 'polar'));
const farger = (k: Kar) => k.ev.filter((e) => e.kind === 'fargeendring').map((e) => e.id.slice(6));
const tekst = (k: Kar, id: string) => k.ev.find((e) => e.id === id)?.tekst;

describe('det eleven skriver', () => {
  it.each([
    ['100 mL hardt vann', 'hardt_vann'], ['50 g tørris', 'CO2_fast'], ['1 g rust', 'FeOOH'], ['20 g gipspulver', 'CaSO4_0.5H2O'], ['20 g støpegips', 'CaSO4_0.5H2O'],
  ])('«%s» er %s', (q, sub) => { expect(tolk(q).reagens?.sub).toBe(sub); });
  it('saltvann med mengde salt er natriumklorid i vann, ikke sjøvann', () => {
    const mettet = mix('50 mL mettet saltvann'), ti = mix('100 mL 10 % saltvann');
    expect(mettet.mol('aq:Na+') / mettet.Vp).toBeGreaterThan(5); expect(ti.mol('aq:Na+') / ti.Vp).toBeCloseTo(1.83, 1); expect(ti.mol('aq:Mg+2')).toBe(0);
  });
  it('«te» blir ikke lest som koffein', () => { for (const q of ['100 mL te', '1 dL svart te']) { expect(tolk(q).reagens, q).toMatchObject({ sub: 'te', mL: 100 }); } }); // te er blitt et eget stoff
});

describe('fargen på løsninger har det navnet eleven ville brukt', () => {
  it.each([
    ['20 mL 0,1 M kaliumdikromat', 'oransje'], ['20 mL 0,1 M jern(III)klorid', 'oransje'], ['20 mL 1 M jern(III)klorid', 'mørkebrun'], ['20 mL 0,01 M jern(III)klorid', 'gul'],
    ['20 mL cola', 'mørkebrun'], ['20 mL rødvin', 'mørkerød'], ['20 mL 0,1 M koboltklorid', 'rosa'], ['20 mL 0,5 M mangansulfat', 'fargeløs'],
  ])('%s er %s', (q, f) => { expect(navn(q)).toBe(f); });
  it('jod og stivelse er blåsvart, og jern(III) med tiocyanat er mørkerødt', () => {
    expect(farger(kar('20 mL 0,001 M jod-kaliumjodid').ga(2).til('2 mL stivelse').ga(5)).at(-1)).toBe('blåsvart');
    expect(farger(kar('10 mL 0,01 M jern(III)klorid').ga(2).til('10 mL 0,01 M kaliumtiocyanat').ga(5)).at(-1)).toBe('mørkerød');
  });
});

describe('fargeskift', () => {
  it('en jevn overgang fra oransje dikromat til grønt krom(III) blir meldt helt fram', () => {
    const k = kar('10 mL 0,1 M kaliumdikromat', '5 mL 2 M svovelsyre').ga(2).til('2 mL etanol').bad(60, 240);
    const f = farger(k); expect(f.at(-1)).toBe('mørkegrønn'); expect(f).not.toContain('svart'); expect(f).not.toContain('rød');
  });
});

describe('stoffer fra hverdagen', () => {
  it('såpe i hardt vann gir kalksåpe, og kokt hardt vann gir kjelestein', () => {
    expect(kar('100 mL hardt vann').pH).toBeGreaterThan(7);
    expect(kar('100 mL hardt vann', '0,5 g såpe').ga(60).ev.some((e) => /^felling:.*(stearat|palmitat|oleat)/i.test(e.id))).toBe(true);
    expect(kar('100 mL hardt vann').bad(98, 900).g('CaCO3')).toBeGreaterThan(0.002);
  });
  it('tørris tar fra tyngden sakte, kjøler vannet og gjør det surt', () => {
    const k = kar('100 mL vann', '10 g tørris').ga(60);
    expect(k.T).toBeLessThan(14); expect(k.pH).toBeLessThan(4.6); expect(k.har('torris')).toBe(true); expect(k.ut.CO2).toBeGreaterThan(0.02);
    expect(kar('100 mL aceton', '60 g tørris').ga(120).T).toBeLessThan(-50);
  });
  it('rust er tungt løselig i sitronsyre og går fortere i saltsyre', () => {
    const s = kar('50 mL 10 % sitronsyre', '1 g rust').ga(600).g('FeOOH'), h = kar('50 mL 2 M saltsyre', '1 g rust').ga(600).g('FeOOH');
    expect(s).toBeGreaterThan(0.85); expect(s).toBeLessThan(0.995); expect(h).toBeLessThan(s - 0.05);
  });
  it('gips stivner etter noen minutter, ikke med en gang', () => {
    const k = kar('30 g gipspulver', '20 mL vann').ga(120, { stir: 0 });
    expect(k.har('herding-gips')).toBe(false); expect(k.g('CaSO4_0.5H2O')).toBeGreaterThan(26);
    k.ga(1500, { stir: 0 }); expect(k.har('herding-gips')).toBe(true); expect(k.g('CaSO4_2H2O')).toBeGreaterThan(15);
  });
  it('tørt bariumhydroksid og ammoniumklorid blir kaldt og vått av seg selv', () => {
    const k = kar('32 g bariumhydroksid', '11 g ammoniumklorid').ga(180);
    expect(k.T).toBeLessThan(-5); expect(k.har('Ba(OH)2-NH4Cl:lukt')).toBe(true);
  });
});

describe('salpetersyre og svovelsyre', () => {
  it('aluminium blir passivt i konsentrert salpetersyre, men kongevann tar det', () => {
    expect(kar('20 mL konsentrert salpetersyre', '1 g aluminiumsspon').ga(120).g('Al')).toBeGreaterThan(0.99);
    expect(kar('10 mL konsentrert salpetersyre', '30 mL konsentrert saltsyre', '1 g aluminiumsspon').ga(300).g('Al')).toBeLessThan(0.2);
  });
  it('kobber gir enten brun gass eller fargeløs gass, ikke begge meldingene', () => {
    const kons = kar('10 mL konsentrert salpetersyre', '1 g kobber').ga(30), fort = kar('20 mL 4 M salpetersyre', '1 g kobberspon').ga(120);
    expect([kons.har('Cu-HNO3-kons'), kons.har('Cu-HNO3-fort')]).toEqual([true, false]); expect([fort.har('Cu-HNO3-kons'), fort.har('Cu-HNO3-fort')]).toEqual([false, true]);
    expect(farger(fort).at(-1)).toBe('blå');
  });
  it('fast bromid og jodid i konsentrert svovelsyre blir brunt og fiolett på under et minutt, og klorid gir bare HCl', () => {
    const br = kar('2 g natriumbromid', '3 mL konsentrert svovelsyre').ga(60), j = kar('2 g kaliumjodid', '3 mL konsentrert svovelsyre').ga(60);
    expect(br.ut.Br2).toBeGreaterThan(1e-4); expect(br.ut.HBr).toBeGreaterThan(5e-4); expect(br.ut.SO2).toBeGreaterThan(2e-4); expect(iKulor(br.farge(1).hue, 335, 50)).toBe(true);
    expect(br.har('redoks:Br2/Br-|SO4-2/SO3-2')).toBe(false); // SO₂ avfarger brom i vann, ikke i konsentrert syre
    expect(j.g('I2')).toBeGreaterThan(0.4); expect(j.ut.H2S).toBeGreaterThan(3e-4);
    expect(kar('20 mL bromvann', '5 mL 0,5 M natriumsulfitt').ga(10).har('redoks:Br2/Br-|SO4-2/SO3-2')).toBe(true);
  });
});

describe('meldinger som ikke stemte', () => {
  it('jodklokka er fargeløs til den slår om på et øyeblikk', () => {
    const k = kar('50 mL 0,02 M kaliumjodat', '50 mL 0,02 M natriumhydrogensulfitt', '5 mL stivelsesløsning', '5 mL 0,5 M svovelsyre').ga(20);
    const skift = k.ev.filter((e) => e.kind === 'fargeendring'); expect(farger(k).at(-1)).toBe('blåsvart'); expect(skift.at(-1)!.t - skift[0].t).toBeLessThan(1.5); expect(skift[0].t).toBeGreaterThan(3);
    expect(k.har('redoks:I2/I-|SO4-2/SO3-2')).toBe(false);
    expect(tekst(k, 'jodat-jodid')).toBe('Løsningen blir straks blåsvart av jod og stivelse.');
  });
  it('en løst reaktant med bare et snev av jern(III) skrives ikke inn i oppløsningen', () => {
    expect(kar('10 mL vann', '0,1 g salisylsyre', '5 dråper 0,1 M jern(III)klorid').ga(30).lign('opplosning:salisylsyre')).toBe('C₆H₄(OH)COOH(s) → C₆H₄(OH)COOH(aq)');
    expect(kar('10 mL 0,1 M sølvnitrat', '0,4 g natriumklorid').ga(10).lign('opplosning:NaCl')).toBe('NaCl(s) → Na⁺(aq) + Cl⁻(aq)');
    expect(kar('20 mL 2 M ammoniakk', '0,1 g sølvklorid').ga(30).lign('opplosning:AgCl')).toBe('AgCl(s) + 2NH₃(aq) → Ag(NH₃)₂⁺(aq) + Cl⁻(aq)');
  });
  it('kiselsyre felles av syre, ikke av hydroksid', () => { expect(kar('20 mL 0,5 M natriumsilikat', '10 mL 2 M saltsyre').ga(10).lign('felling:H2SiO3')).toBe('SiO₃²⁻(aq) + 2H⁺(aq) → H₂SiO₃(s)'); });
  it('fluorid avfarger rødt jern(III)tiocyanat uten rustbrunt grums', () => {
    const k = kar('10 mL 0,01 M jern(III)klorid', '10 mL 0,01 M kaliumtiocyanat').ga(3).til('1 g natriumfluorid').ga(120);
    expect(k.g('Fe(OH)3')).toBeLessThan(2e-4); expect(farger(k).at(-1)).toMatch(/^(lys gul|fargeløs|svakt gul)$/); expect(k.lign('opplosning:NaF')).toBe('NaF(s) → Na⁺(aq) + F⁻(aq)');
  });
  it('usynlige og feilplasserte beskjeder er borte', () => {
    expect(kar('2 g natriumsulfitt', '20 mL 2 M saltsyre').ga(30).har('redoks:O2/H2O|SO4-2/SO3-2')).toBe(false);
    expect(kar('10 mL 0,01 M kaliumpermanganat', '5 mL 0,1 M natriumsulfitt').ga(30).har('redoks:MnO4-2/MnO2|SO4-2/SO3-2')).toBe(false);
    expect(kar('10 mL bromvann', '2 mL sykloheksen').ga(30).har('brom-tilbake')).toBe(false);
    expect(kar('5 mL 0,1 M sølvnitrat', '5 mL 0,1 M kaliumbromid', '5 mL 2 M ammoniakk').ga(60).har('brom-base')).toBe(false);
    expect(new Kar(['10 mL 0,1 M jernsulfat'], { UA: 0.12, Cves: 56, opening: 95, surface: 95 }).ga(0.5).til('10 mL 1 M natriumhydroksid').ga(60).har('Fe2-luft')).toBe(false);
  });
  it('elefanttannkrem lukter ikke sykehus: jodoform dannes ikke i nesten kokende løsning', () => {
    const k = new Kar(['50 mL 30 % hydrogenperoksid'], { UA: 0.12, Cves: 56, opening: 95, surface: 95 }).ga(0.5).til('5 mL zalo').ga(0.5).til('8,6 g kaliumjodid').ga(60); expect(k.T).toBeGreaterThan(80); expect(k.har('jodoform-etanol')).toBe(false);
    expect(kar('10 mL jod-kaliumjodid', '1 mL aceton', '5 mL 2 M natriumhydroksid').ga(60).har('jodoform-propanon')).toBe(true);
  });
  it('aluminium og jod gir en sky av joddamp', () => { expect(kar('0,5 g aluminiumspulver', '4 g jod', '5 dråper vann').ga(60).ut.I2).toBeGreaterThan(3e-4); });
});

describe('elektrokjemi', () => {
  const L = (sub: string, M: number, mL = 150): Reagens => ({ sub, M, mL });
  const elektrode = (l: Lab, id: string, sub: string) => { l.ta('elektrode', id, undefined, 0, undefined, { state: { sub } }); l.gjor({ a: 'plasser', id, i: 'b' }); };
  const led = (l: Lab, a: string, b: string) => { const [fra, kontaktFra] = a.split('.'), [til, kontaktTil] = b.split('.'); l.gjor({ a: 'koble', fra, til, med: 'ledning', kontaktFra, kontaktTil }); };
  const elyse = (los: Reagens, sub: string, state: Record<string, unknown>) => {
    const l = lagLab(); l.ta('begerglass', 'b', 0, 0, [los]); elektrode(l, 'p', sub); elektrode(l, 'm', sub);
    l.ta('stromforsyning', 's', 0.5, 0, undefined, { state: { pa: true, ...state } }); led(l, 's.pluss', 'p.klemme'); led(l, 's.minus', 'm.klemme'); return l;
  };
  it('platina med oksygen og hydrogen på er en brenselcelle på over 1 V etterpå', () => {
    const l = elyse(L('Na2SO4', 1), 'Pt', { U: 4.5 }); l.w.step(120); l.gjor({ a: 'koble-fra', fra: 's' });
    l.ta('multimeter', 'v', 0.7); led(l, 'p.klemme', 'v.pluss'); led(l, 'm.klemme', 'v.minus'); l.w.step(5);
    const U = () => parseFloat(String((l.w.reading('v') as { tekst?: string }).tekst).replace(',', '.')); expect(U()).toBeGreaterThan(1); expect(U()).toBeLessThan(1.5); l.w.step(60); expect(U()).toBeGreaterThan(0.9);
  });
  it('strømforsyningen sier ikke at spenningen er lavere enn innstilt når den ikke er det', () => {
    const l = elyse(L('CuSO4', 1), 'Cu', { U: 6, Imaks: 0.5 }); l.w.step(600);
    expect(l.w.objects.get('s')!.state.Uut).toBeGreaterThan(5.9); expect(l.meldinger().some((t) => t.includes('strømgrensen'))).toBe(false);
    const k = elyse(L('CuSO4', 1), 'Cu', { U: 12, Imaks: 0.3 }); k.w.step(20); expect(k.meldinger().some((t) => t.includes('strømgrensen'))).toBe(true);
  });
  it('det felles ikke kobber av en løsning uten kobber', () => { const l = elyse(L('NaCl', 3), 'C', { U: 6 }); l.w.step(60); expect(l.w.objects.get('m')!.state.belegg?.Cu ?? 0).toBe(0); });
});
