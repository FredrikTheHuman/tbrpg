/** Varene fra kjøkkenet, badet og garasjen: riktig vare på riktig navn, riktig innhold og styrke, og riktig oppførsel i glasset. */
import { describe, expect, it } from 'vitest';
import { VARER } from '../src/chem/data/substances/varer.ts';
import { tolk } from '../src/chem/parse.ts';
import { molarMasse } from '../src/chem/formula.ts';
import { substance } from '../src/chem/registry.ts';
import type { Reagens } from '../src/chem/types.ts';
import { iKulor, kar, Kar, rea } from './virkelig-hjelp.ts';

const HYLLE = VARER.filter((s) => s.paaHylla);
/** Gram av en del i så mye av varen som reagenset sier. */
const innhold = (r: Reagens, del: string) => {
  const s = substance.get(r.sub)!, b = s.blanding!, d = b.deler.filter((x) => x.sub === del).reduce((n, x) => n + x.g!, 0);
  return d * (b.per === 'L' ? (r.mL ?? r.g! / s.tetthet!) / 1000 : r.g! / 100);
};
const etterVann = (q: string, mL = 99) => kar(`${mL} mL vann`, q).ga(60);

describe('ordene', () => {
  it.each([
    ['egg', 'egg'], ['magesyre', 'magesyre'], ['fluortabletter', 'fluortablett'], ['Ibux', 'ibux'], ['sinksalve', 'sinksalve'], ['såpevann', 'sapevann'], ['såpeløsning', 'sapelosning'], ['hvetemel', 'hvetemel'], ['mel', 'hvetemel'],
    ['diesel', 'diesel'], ['neglelakkfjerner', 'neglelakkfjerner'], ['veisalt', 'veisalt'], ['jodtabletter', 'jodtablett'], ['margarin', 'margarin'], ['brunost', 'brunost'], ['yoghurt', 'yoghurt'], ['kokosfett', 'kokosfett'],
    ['peppermynteolje', 'peppermynteolje'], ['kjølevæske', 'kjolevaeske'], ['AdBlue', 'adblue'], ['rustfjerner', 'rustfjerner'], ['silikagel', 'silikagel'], ['Novaluzid', 'novaluzid'], ['skurepulver', 'skurepulver'],
    ['sukkerbit', 'sukkerbit'], ['banan', 'banan'], ['Solo', 'appelsinbrus'], ['Pepsi Max', 'cola_uten_sukker'], ['krutt', 'krutt'], ['spiker', 'Fe'], ['ved', 'ved'], ['ull', 'ull'], ['bakesoda', 'NaHCO3'],
    ['grillkull', 'C'], ['batterivann', 'H2O'], ['oppvaskmaskinsalt', 'NaCl'], ['kobberrør', 'Cu'], ['bestikk', 'rustfritt_stal'],
  ])('«%s» er %s', (ord, id) => { expect(tolk(`${substance.get(id)!.fase === 'l' ? '10 mL' : '5 g'} ${ord}`).reagens?.sub).toBe(id); });
  it('alle navn på hyllevarene gir varen selv', () => {
    const feil: string[] = [];
    for (const s of HYLLE) for (const n of [s.navn.replace(/ \(.*/, ''), ...s.trivial]) { const id = tolk(n).stoff?.id; if (id !== s.id) feil.push(`${n}: ${id}`); }
    expect(feil).toEqual([]);
  });
  it('bærestoffene ligger ikke på hylla og er med i en vare', () => {
    const brukt = new Set(VARER.flatMap((s) => s.blanding?.deler.map((d) => d.sub) ?? []));
    for (const s of VARER) if (!s.paaHylla) { expect(brukt.has(s.id), s.id).toBe(true); expect(s.formula, s.id).not.toBe(''); }
  });
});

describe('mengder', () => {
  it.each([['et egg', 60], ['2 egg', 120], ['en sukkerbit', 2.5], ['en banan', 120], ['en spiker', 2.5], ['en colaboks', 13], ['1 badebombe', 100], ['en buljongterning', 10], ['en ballong', 3]])('%s veier %d g', (q, g) => { expect(tolk(q).reagens?.g).toBeCloseTo(g, 1); });
  it('mel og andre pulver måles i desiliter med løs romtetthet', () => {
    for (const [q, g] of [['3 dl hvetemel', 180], ['1 dl havregryn', 37], ['2 dl kakao', 90]] as const) expect(Math.abs(tolk(q).reagens!.g! / g - 1), q).toBeLessThan(0.1);
  });
  it('tablettene har riktig mengde virkestoff', () => {
    const mg = (q: string, del: string) => 1000 * innhold(rea(q), del);
    expect(mg('en Ibux', 'ibuprofen')).toBeCloseTo(400, -1.3);
    expect((mg('1 fluortablett', 'NaF') * 19) / 41.99).toBeCloseTo(0.25, 2);
    expect(mg('1 jodtablett', 'KI')).toBeCloseTo(65, 0);
    expect((mg('1 kalsiumtablett', 'CaCO3') * 40.08) / 100.09).toBeCloseTo(500, -1.3);
    expect((mg('1 jerntablett', 'FeSO4') * 55.85) / 151.9).toBeCloseTo(100, -1);
    expect((mg('1 magnesiumtablett', 'MgO') * 24.31) / 40.3).toBeCloseTo(300, -1);
    expect((mg('1 novaluzid', 'Al(OH)3') * 26.98) / 78).toBeCloseTo(140, -1);
    expect((mg('1 novaluzid', 'Mg(OH)2') * 24.31) / 58.32).toBeCloseTo(118, -1);
  });
  it('væskene har styrken på etiketten', () => {
    const M = (q: string, del: string) => innhold(rea(`1000 mL ${q}`), del) / molarMasse(substance.get(del)!.formula);
    expect(M('fysiologisk saltvann', 'NaCl')).toBeCloseTo(0.154, 3);
    expect(M('AdBlue', 'urea')).toBeCloseTo(5.9, 1);
    expect(M('fluorskyll', 'NaF')).toBeCloseTo(0.0476, 3);
    expect(innhold(rea('100 g tannkrem'), 'NaF')).toBeCloseTo(0.32, 2); // 1450 ppm fluor
  });
});

describe('pH', () => {
  it.each([
    ['magesyre', 1.1, 0.2], ['yoghurt', 4.3, 0.2], ['majones', 3.8, 0.3], ['eplecidereddik', 2.9, 0.3], ['Pepsi Max', 2.7, 0.3], ['Solo', 2.9, 0.3], ['sjampo', 5.2, 0.5], ['tannkrem', 7, 0.5], ['toalettrens', -0.2, 0.4], ['kalkfjerner', 1.8, 0.3],
    ['ovnsrens', 14, 0.3], ['plumbo flytende', 14.6, 0.4], ['vinduspuss', 10.9, 0.6], ['rustfjerner', 0.9, 0.3], ['eggeplomme', 6.6, 0.6], ['toalettrens', -0.2, 0.4], ['hydrogenperoksid 3 %', 5.8, 0.8],
  ])('%s har pH omtrent %d', (n, pH, d) => { expect(Math.abs(kar(`50 mL ${n}`).ga(2).pH - pH)).toBeLessThan(d); });
  it.each([['1 g vaskepulver', 10.5, 0.4], ['1 g oppvasktablett', 10.5, 0.4], ['1 g malervask', 11.6, 0.4], ['20 g sement', 12.5, 0.3], ['4 g Samarin', 6, 0.6], ['5 g PVC', 6.2, 0.6]])('%s i vann har pH omtrent %d', (q, pH, d) => { expect(Math.abs(etterVann(q).pH - pH)).toBeLessThan(d); });
});

describe('mat', () => {
  it('jod blir blåsvart på mel og brød, men ikke på sukker', () => {
    expect(kar('100 mL vann', '10 g hvetemel', '1 mL jodløsning').ga(10).farge(3).lyshet).toBeLessThan(0.5);
    expect(kar('20 mL vann', '5 g brød', '1 mL jodløsning').ga(30).n('aq:stivelseI3-')).toBeGreaterThan(1e-6);
    expect(kar('100 mL vann', '10 g sukkerbit', '1 mL jodløsning').ga(10).n('aq:stivelseI3-')).toBe(0);
  });
  it('eggeskallet bruser sakte i eddik, resten av egget blir liggende', () => {
    const k = kar('et egg', '200 mL eddik').ga(60);
    expect(k.ut.CO2).toBeGreaterThan(1e-4); expect(k.g('egg_masse')).toBeCloseTo(54, 0); expect(k.g('CaCO3')).toBeGreaterThan(5.5); // et helt skall tar timer
  });
  it('sjokolade og kokosfett smelter når de skal', () => {
    const s = kar('20 g sjokolade').bad(28, 200); expect(s.ev.some((e) => e.id.startsWith('smelting'))).toBe(false);
    s.bad(45, 200); expect(s.ev.some((e) => e.id.startsWith('smelting'))).toBe(true);
    const f = kar('20 g kokosfett').ga(30); expect(f.ev.some((e) => e.id.startsWith('smelting'))).toBe(false);
    f.bad(35, 200); expect(f.har('smelting:kokosfett')).toBe(true);
  });
  it('gelatin løser seg i varmt vann, ikke i kaldt', () => {
    const k = kar('100 mL vann', '5 g gelatin').ga(60); expect(k.g('gelatin')).toBeGreaterThan(4.5);
    k.bad(60, 200); expect(k.g('gelatin')).toBeLessThan(0.1);
  });
  it('aceton og heptan trekker klorofyll ut av spinat, vann gjør det ikke', () => {
    const a = kar('20 mL aceton', '5 g spinat').ga(120); expect(iKulor(a.farge(3).hue, 80, 170)).toBe(true);
    expect(kar('20 mL heptan', '5 g spinat').ga(60).farge(3, 'upolar').metning).toBeGreaterThan(0.2);
    expect(kar('50 mL vann', '5 g spinat').ga(60).n('aq:klorofyll')).toBeLessThan(1e-8);
  });
  it('sukkererstatninger av polyoler kjøler vannet', () => {
    expect(kar('100 mL vann', '20 g xylitol').ga(30).T).toBeLessThan(16); expect(kar('100 mL vann', '10 g sukrin').ga(30).T).toBeLessThan(17.5);
  });
});

describe('vask, bad og apotek', () => {
  it('toalettrens og klorin gir klorgass og advarsel, vinduspuss og klorin gir kloramin', () => {
    const k = kar('50 mL toalettrens', '50 mL klorin').ga(20); expect(k.ut.Cl2).toBeGreaterThan(5e-3); expect(k.har('klorin-syre:fare')).toBe(true);
    expect(kar('50 mL klorin', '20 mL vinduspuss').ga(10).har('klorin-ammoniakk:fare')).toBe(true);
  });
  it('syrenøytraliserende tabletter hever pH i magesyre', () => {
    for (const q of ['1 novaluzid', '1 kalsiumtablett', '20 mL Gaviscon mikstur']) { const k = kar('50 mL magesyre', q).ga(120); expect(k.pH, q).toBeGreaterThan(3); expect(k.pH, q).toBeLessThan(9); }
  });
  it('kalktablett bruser i syre, novaluzid gjør ikke', () => {
    expect(kar('100 mL magesyre', '1 kalsiumtablett').ga(60).ut.CO2).toBeGreaterThan(2e-3); expect(kar('100 mL magesyre', '1 novaluzid').ga(60).ut.CO2 ?? 0).toBeLessThan(1e-5);
  });
  it('badebombe og Samarin bruser i vann og kjøler det', () => {
    for (const q of ['20 g badebombe', '1 samarin']) { const k = kar('200 mL vann', q).ga(40); expect(k.ut.CO2, q).toBeGreaterThan(5e-3); expect(k.T, q).toBeLessThan(20); }
  });
  it('jerntabletten avfarger permanganat, C-vitamintabletten avfarger jod', () => {
    const j = kar('100 mL vann', '1 jerntablett', '20 mL 1 M svovelsyre').ga(40); j.til('5 mL 0,02 M KMnO4').ga(10); expect(j.n('aq:MnO4-')).toBeLessThan(1e-7);
    expect(kar('100 mL vann', '1 C-vitamintablett', '2 mL jodløsning').ga(60).farge(3).metning).toBeLessThan(0.05);
  });
  it('kalkfjerner løser kalk, ovnsrens løser aluminium under gassutvikling', () => {
    expect(kar('50 mL kalkfjerner', '2 g kalkstein').ga(60).ut.CO2).toBeGreaterThan(1e-3); expect(kar('50 mL ovnsrens', '1 g aluminiumsfolie').ga(60).ut.H2).toBeGreaterThan(1e-3);
  });
  it('fortynnet hydrogenperoksid bruser med gjær', () => { expect(kar('50 mL hydrogenperoksid 3 %', '1 g gjær').ga(30).ut.O2).toBeGreaterThan(5e-3); });
});

describe('garasje og materialer', () => {
  it('lighterbensin tar fyr, diesel og motorolje gjør det ikke ved romtemperatur', () => {
    const brenner = (q: string) => { const k = kar(q); k.ga(2, { tent: true }).ga(2); return k.ev.some((e) => e.id.startsWith('brann')); };
    expect(brenner('5 mL lighterbensin')).toBe(true); expect(brenner('50 mL diesel')).toBe(false); expect(brenner('50 mL motorolje')).toBe(false);
  });
  it('veisalt i is gir omtrent −20 °C, og veisalt i vann blir ikke varmt som kalsiumklorid', () => {
    const k = kar('200 g is', '60 g veisalt').ga(300); expect(k.T).toBeLessThan(-15); expect(k.T).toBeGreaterThan(-22);
    expect(etterVann('10 g veisalt').T).toBeLessThan(20);
  });
  it('galvanisert stål gir hydrogen i syre, sinken først', () => { const k = kar('5 g galvanisert stål', '50 mL 1 M saltsyre').ga(60); expect(k.ut.H2).toBeGreaterThan(1e-3); expect(k.har('metall-syre-Zn')).toBe(true); });
  it('bronse tåler saltsyre, men løses av salpetersyre og etterlater tinn(IV)oksid', () => {
    expect(kar('5 g bronse', '50 mL 1 M saltsyre').ga(60).g('bronse')).toBeCloseTo(5, 3);
    const k = kar('5 g bronse', '20 mL 8 M salpetersyre').ga(60); expect(k.c('aq:Cu+2')).toBeGreaterThan(0.05); expect(k.g('SnO2')).toBeGreaterThan(0.01);
  });
  it('tavlekritt og betong bruser i syre, murstein, stein, glass og porselen gjør ikke', () => {
    const co2 = (q: string) => kar('50 mL 1 M saltsyre', q).ga(30).ut.CO2 ?? 0;
    expect(co2('5 g tavlekritt')).toBeGreaterThan(5e-4); expect(co2('20 g betong')).toBeGreaterThan(5e-4);
    for (const q of ['murstein', 'stein', 'glass', 'porselen']) expect(co2(`5 g ${q}`), q).toBeLessThan(2e-5);
  });
  it('trege varer blir liggende uendret i vann, syre og lut', () => {
    const feil: string[] = [];
    for (const n of ['PET', 'PVC', 'teflon', 'gummi', 'ballong', 'silikon', 'legoklosser', 'kork', 'ved', 'lær', 'ull', 'porselen', 'stein', 'murstein', 'magnet', 'leire', 'pepper', 'kanel', 'mandler', 'pasta', 'ris', 'bivoks'])
      for (const v of ['vann', '1 M saltsyre', '1 M natriumhydroksid']) {
        const k = kar(`50 mL ${v}`, `2 g ${n}`), foer = k.m.state.solids.map((l) => l.mol).reduce((a, b) => a + b, 0); k.ga(15);
        const etter = k.m.state.solids.map((l) => l.mol).reduce((a, b) => a + b, 0), nytt = k.ev.filter((e) => !/^opplosning:(stivelse|sakkarose)$/.test(e.id));
        if (nytt.length || (!/pasta|ris/.test(n) && Math.abs(etter / foer - 1) > 0.02)) feil.push(`${n} i ${v}: ${nytt.map((e) => e.id)} ${etter / foer}`);
      }
    expect(feil).toEqual([]);
  });
  it('ingenting på varehylla reagerer med vann bortsett fra å løse seg, bruse av egen syre eller farge vannet', () => {
    const feil: string[] = [];
    for (const s of HYLLE) {
      const k = new Kar(); k.m.add({ sub: 'H2O', mL: 50 }); k.m.add(s.fase === 'l' ? { sub: s.id, mL: 5 } : { sub: s.id, g: 1 }); k.ga(6);
      for (const e of k.ev) if (!/^(opplosning|opploest|lukt|gass:CO2|farge|kompleks|noytralisasjon|emulsjon)/.test(e.id)) feil.push(`${s.id}: ${e.id}`);
    }
    expect(feil).toEqual([]);
  });
});
