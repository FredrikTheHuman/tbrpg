/**
 * Virkelighetstester: påstander om hva som skjer på en ekte lab, prøvd på hele modellen med ekte data.
 * Tallene er fra CRC, håndregning eller docs/FORSOK.md. Toleransen er det man kan forvente av et skoleforsøk eller bedre.
 */
import { describe, expect, it } from 'vitest';
import { Mixture } from '../src/chem/mixture.ts';
import { config } from '../src/chem/config.ts';
import { kokepunkt } from '../src/chem/engine.ts';
import { lagLab } from './lab-hjelp.ts';
import { iKulor, Kar, kar, mix, rea } from './virkelig-hjelp.ts';

const mellom = (v: number, a: number, b: number, hva = '') => { expect(v, hva).toBeGreaterThanOrEqual(a); expect(v, hva).toBeLessThanOrEqual(b); };
const kulor = (k: Kar, a: number, b: number, cm = 3, hva = '') => { const f = k.farge(cm); expect(iKulor(f.hue, a, b), `${hva} ${f.hex} kulør ${f.hue?.toFixed(0)}`).toBe(true); return f; };

// ================================================================ syrer og baser
describe('pH i vanlige løsninger', () => {
  const pH: [string, number, number][] = [
    ['50 mL 0,1 M saltsyre', 1.0, 1.15], ['50 mL 0,01 M saltsyre', 1.98, 2.08], ['50 mL 0,1 M eddiksyre', 2.8, 2.95], ['50 mL 0,1 M ammoniakk', 11.05, 11.35],
    ['50 mL 0,1 M natriumhydrogenkarbonat', 8.15, 8.45], ['50 mL 0,1 M natriumkarbonat', 11.4, 11.75], ['50 mL 0,1 M natriumhydroksid', 12.85, 13.1],
    ['50 mL 0,05 M svovelsyre', 1.15, 1.35], ['50 mL 0,1 M ammoniumklorid', 5.0, 5.4], ['50 mL 0,1 M natriumacetat', 8.7, 9.05], ['50 mL 0,1 M fosforsyre', 1.5, 1.75],
    ['50 mL 0,1 M natriumklorid', 5.5, 7.1], ['50 mL 0,1 M jern(III)klorid', 1.5, 2.0], ['50 mL 0,1 M aluminiumklorid', 2.8, 3.4], ['50 mL 0,1 M natriumfosfat', 12.0, 12.6],
    ['50 mL 0,1 M sitronsyre', 1.9, 2.2], ['50 mL eddik 7 %', 2.2, 2.6],
  ];
  it.each(pH)('%s har pH %f–%f', (q, a, b) => mellom(kar(q).ga(2).pH, a, b, q));

  it('kullsyremettet vann (1 bar CO2) har pH 3,9', () => {
    const k = new Kar(['50 mL vann'], { capacity: 1, opening: 0 }); k.m.addGas('CO2', 0.04 * 1.5); k.m.state.gas.N2 = k.m.state.gas.O2 = 0;
    k.ga(300, { stir: 1 }); const p = k.c('g:CO2'); mellom(k.pH, 3.9 - 0.5 * Math.log10(p) - 0.08, 3.9 - 0.5 * Math.log10(p) + 0.08);
  });
  it('fortynning 1:10 hever pH med 1 for sterk syre og med 0,5 for svak', () => {
    const d = (s: string) => kar(`10 mL 0,01 M ${s}`, '90 mL vann').ga(1).pH - kar(`10 mL 0,01 M ${s}`).ga(1).pH;
    mellom(d('saltsyre'), 0.94, 1.02); mellom(d('eddiksyre'), 0.47, 0.6);
  });
  it('bufferen tåler syra som senker rent vann med tre pH-enheter', () => {
    const b = kar('50 mL 0,2 M eddiksyre', '50 mL 0,2 M natriumacetat').ga(1), p0 = b.pH; mellom(p0, 4.6, 4.8);
    b.til('1 mL 1 M saltsyre').ga(1); mellom(p0 - b.pH, 0.05, 0.12);
    const v = kar('100 mL vann').ga(1); const v0 = v.pH; v.til('1 mL 1 M saltsyre').ga(1); expect(v0 - v.pH).toBeGreaterThan(3);
    const c = kar('50 mL 0,2 M eddiksyre', '50 mL 0,2 M natriumacetat', '1 mL 1 M natriumhydroksid').ga(1); mellom(c.pH - p0, 0.05, 0.12);
  });
});

describe('titrering', () => {
  /** Titrer dråpe for dråpe til betingelsen er sann. */
  const titrer = (k: Kar, hva: string, maks: number, til: (k: Kar) => boolean, dV = 0.05) => { let V = 0; const r = rea(hva); while (V < maks) { k.m.add({ ...r, mL: dV }); V += dV; k.ga(0.3, {}, 0.1); if (til(k)) return V; } return Infinity; };
  const rosa = (k: Kar) => { const f = k.farge(5); return f.metning > 0.05 && iKulor(f.hue, 280, 350); };
  it('25,0 mL 0,1 M saltsyre krever 25,0 mL 0,1 M NaOH til fenolftalein blir rosa, og kurven er bratt der', () => {
    const k = kar('25 mL 0,1 M saltsyre', '25 mL vann', '3 dråper fenolftalein'), r = '1 mL 0,1 M natriumhydroksid';
    k.m.add({ ...rea(r), mL: 24 }); k.ga(1); mellom(k.pH, 2.85, 3.0); k.m.add({ ...rea(r), mL: 0.9 }); k.ga(1); mellom(k.pH, 3.6, 4.1);
    const V = 24.9 + titrer(k, r, 1, rosa); mellom(V, 24.95, 25.1); expect(k.pH).toBeGreaterThan(8.2);
    k.m.add({ ...rea(r), mL: 5 }); k.ga(1); mellom(k.pH, 11.8, 12.2);
  });
  it('eddiksyre: pH = pKa ved halvtitrert, basisk ekvivalenspunkt, fenolftalein treffer', () => {
    const k = kar('25 mL 0,1 M eddiksyre', '3 dråper fenolftalein'), r = '1 mL 0,1 M natriumhydroksid';
    mellom(k.ga(1).pH, 2.8, 2.95); k.m.add({ ...rea(r), mL: 12.5 }); mellom(k.ga(1).pH, 4.6, 4.78);
    k.m.add({ ...rea(r), mL: 12.4 }); k.ga(1); const V = 24.9 + titrer(k, r, 1, rosa); mellom(V, 24.95, 25.15);
    const e = kar('25 mL 0,1 M eddiksyre', '25 mL 0,1 M natriumhydroksid').ga(1); mellom(e.pH, 8.4, 8.85);
  });
  it('metyloransje slår om altfor tidlig når eddiksyre titreres', () => {
    const k = kar('25 mL 0,1 M eddiksyre', '3 dråper metyloransje').ga(1), h0 = k.farge(5).hue!; expect(iKulor(h0, 340, 30), `${h0}`).toBe(true);
    const V = titrer(k, '1 mL 0,1 M natriumhydroksid', 25, (q) => iKulor(q.farge(5).hue, 38, 70), 0.5); expect(V).toBeLessThan(18);
  });
  it('ammoniakk + saltsyre har surt ekvivalenspunkt', () => mellom(kar('25 mL 0,1 M ammoniakk', '25 mL 0,1 M saltsyre').ga(1).pH, 5.1, 5.6));
  it('fosforsyre har to trinn, ved pH 4,6 og 9,5', () => {
    mellom(kar('20 mL 0,1 M fosforsyre', '20 mL 0,1 M natriumhydroksid').ga(1).pH, 4.4, 4.75);
    mellom(kar('20 mL 0,1 M fosforsyre', '40 mL 0,1 M natriumhydroksid').ga(1).pH, 9.1, 9.7);
  });
  it('permanganat titrerer jern(II) i forholdet 1 : 5 og gir varig rosa', () => {
    const k = kar('20 mL 0,1 M jern(II)sulfat', '20 mL 1 M svovelsyre'); k.ga(1);
    k.m.add(rea('19,0 mL 0,02 M kaliumpermanganat')); k.ga(10); expect(k.c('aq:MnO4-')).toBeLessThan(1e-7);
    let V = 19; while (V < 21) { k.m.add(rea('0,05 mL 0,02 M kaliumpermanganat')); V += 0.05; k.ga(15); if (iKulor(k.farge(5).hue, 300, 40)) break; } // til fargen har slått om for øyet
    mellom(V, 19.95, 20.15); // Rosa oppå det gule jern(III)sulfatet blir fersken- til laksefarget.
    expect(iKulor(k.farge(5).hue, 300, 40)).toBe(true); k.ga(20); expect(k.c('aq:MnO4-')).toBeGreaterThan(3e-6);
  });
  it('jodometri: tiosulfat avfarger jod–stivelse ved 2 : 1', () => {
    // 10 mL 0,02 M KIO3 + KI + syre gir 0,60 mmol I2, som krever 12,0 mL 0,1 M tiosulfat
    const k = kar('10 mL 0,02 M kaliumjodat', '1 g kaliumjodid', '10 mL 1 M saltsyre', '20 mL vann').ga(20); mellom((k.n('aq:I2')) * 1000, 0.57, 0.605);
    k.m.add(rea('11,5 mL 0,1 M natriumtiosulfat')); k.til('1 mL stivelsesløsning').ga(5); expect(k.farge(3).lyshet).toBeLessThan(0.45);
    let V = 11.5; while (V < 13 && k.farge(3).metning > 0.06) { k.m.add(rea('0,05 mL 0,1 M natriumtiosulfat')); V += 0.05; k.ga(3); } mellom(V, 11.9, 12.1);
  });
  it('Mohrs metode: rødbrunt sølvkromat først når kloridet er brukt opp', () => {
    const k = kar('10 mL 0,1 M natriumklorid', '30 mL vann', '1 mL 0,1 M kaliumkromat').ga(1);
    k.m.add(rea('9,8 mL 0,1 M sølvnitrat')); k.ga(20); expect(k.g('Ag2CrO4')).toBeLessThan(1e-3); expect(k.g('AgCl')).toBeGreaterThan(0.13);
    k.m.add(rea('0,5 mL 0,1 M sølvnitrat')); k.ga(20); expect(k.g('Ag2CrO4')).toBeGreaterThan(2e-3);
  });
});

describe('indikatorer', () => {
  const rod: [string, number, number, string][] = [['50 mL 0,1 M saltsyre', 335, 5, 'rød'], ['50 mL vann', 235, 310, 'fiolett'], ['50 mL 0,1 M natriumhydrogenkarbonat', 170, 260, 'blå'], ['50 mL 0,001 M natriumhydroksid', 80, 185, 'grønn'], ['50 mL 0,1 M natriumhydroksid', 45, 85, 'gul']];
  it.each(rod)('rødkålsaft i %s', (q, a, b, navn) => { kulor(kar(q, '10 mL rødkålsaft').ga(2), a, b, 3, navn); });
  it('BTB er gul i syre, grønn i nøytral og blå i base', () => {
    kulor(kar('50 mL 0,01 M saltsyre', '3 dråper bromtymolblått').ga(1), 40, 68); kulor(kar('50 mL 0,01 M natriumhydroksid', '3 dråper bromtymolblått').ga(1), 195, 250);
    const b = kar('25 mL 0,05 M natriumdihydrogenfosfat', '25 mL 0,05 M dinatriumhydrogenfosfat', '3 dråper bromtymolblått').ga(1); mellom(b.pH, 6.6, 7.2); kulor(b, 70, 178); // grønn til blågrønn
  });
  it('å blåse ut i BTB-vann gjør det gult', () => {
    const k = new Kar(['50 mL vann', '1 mL 0,01 M natriumhydroksid', '5 dråper bromtymolblått']).ga(1); kulor(k, 190, 250);
    for (let i = 0; i < 20; i++) { k.m.addGas('CO2', 5e-4, 303); k.ga(2, { stir: 1 }); } kulor(k, 40, 80);
  });
});

// ================================================================ varme
describe('varme', () => {
  const iso = { UA: 0, Cves: 0 };
  it('100 + 100 mL 1 M HCl og NaOH stiger 6,4–7,1 K', () => { const k = new Kar(['100 mL 1 M saltsyre', '100 mL 1 M natriumhydroksid'], iso); mellom(k.ga(2).T - 20, 6.4, 7.1); expect(k.har('noytralisasjon')).toBe(true); });
  it('eddiksyre gir litt mindre varme enn saltsyre', () => { const h = (s: string) => new Kar([`100 mL 1 M ${s}`, '100 mL 1 M natriumhydroksid'], iso).ga(2).T - 20; const d = h('eddiksyre') / h('saltsyre'); mellom(d, 0.93, 1); });
  const opp: [string, number, number, string][] = [
    ['4 g natriumhydroksid', 9.5, 11.2, '−44,5 kJ/mol'], ['10 g ammoniumnitrat', -8, -6.4, '+25,7 kJ/mol'], ['10 g vannfritt kalsiumklorid', 15, 18, '−81,3 kJ/mol'],
    ['10 g kaliumnitrat', -8.5, -6.8, '+34,9 kJ/mol'], ['10 g natriumklorid', -2, -1, '+3,9 kJ/mol'], ['10 g ammoniumklorid', -7.2, -5.5, '+14,8 kJ/mol'],
  ];
  it.each(opp)('%s i 100 mL vann: ΔT mellom %f og %f K (%s)', (q, a, b) => { const k = new Kar(['100 mL vann', q], iso).ga(240, { stir: 1 }); expect(k.faste()).toEqual([]); mellom(k.T - 20, a, b, q); });
  it('konsentrert svovelsyre i vann blir svært varm', () => mellom(new Kar(['100 mL vann', '10 mL konsentrert svovelsyre'], iso).ga(3).T - 20, 24, 34));
  it('sink i kobbersulfat: 25 mL 0,5 M gir over 20 K', () => mellom(new Kar(['25 mL 0,5 M kobbersulfat', '3 g sinkpulver'], { UA: 0, Cves: 5 }).ga(240, { stir: 0.9 }).T - 20, 19, 26));
  it('bariumhydroksid og ammoniumklorid fryser', () => { const k = new Kar(['32 g bariumhydroksid', '11 g ammoniumklorid'], { UA: 0.05, Cves: 40 }); let mn = 99; for (let i = 0; i < 60; i++) { k.ga(5, { stir: 0.8 }); mn = Math.min(mn, k.T); } mellom(mn, -40, -5); expect(k.ev.some((e) => e.kind === 'lukt' && /ammoniakk/i.test(e.tekst))).toBe(true); });
  it('20 g is i 100 mL vann ved 20 °C ender på ca. 3,5 °C', () => mellom(new Kar(['100 mL vann', '20 g is'], iso).ga(900, { stir: 1 }).T, 2.4, 4.4));
  it('natron og sitronsyre blir kaldt', () => expect(new Kar(['100 mL vann', '10 g sitronsyre', '12 g natron'], iso).ga(120, { stir: 1 }).T).toBeLessThan(16));
  it('vannfritt kobbersulfat blir blått og varmt med litt vann', () => { const k = new Kar(['3 g vannfritt kobbersulfat'], { UA: 0.03, Cves: 5 }); const T0 = k.T; k.til('1,5 mL vann'); let mx = 0; for (let i = 0; i < 120; i++) { k.ga(0.5); mx = Math.max(mx, k.T); } expect(mx - T0).toBeGreaterThan(30); });
});

// ================================================================ felling
describe('fellinger', () => {
  /** [løsning A, løsning B, bunnfall, ord i fargen, del av ligningen] */
  const f: [string, string, string, RegExp, string][] = [
    ['10 mL 0,1 M sølvnitrat', '10 mL 0,1 M natriumklorid', 'AgCl', /hvitt/, 'Ag⁺(aq) + Cl⁻(aq) → AgCl(s)'],
    ['10 mL 0,1 M sølvnitrat', '10 mL 0,1 M kaliumbromid', 'AgBr', /gul/, 'Ag⁺(aq) + Br⁻(aq) → AgBr(s)'],
    ['10 mL 0,1 M sølvnitrat', '10 mL 0,1 M kaliumjodid', 'AgI', /gult/, 'Ag⁺(aq) + I⁻(aq) → AgI(s)'],
    ['10 mL 0,1 M blynitrat', '10 mL 0,2 M kaliumjodid', 'PbI2', /gult/, 'Pb²⁺(aq) + 2I⁻(aq) → PbI₂(s)'],
    ['10 mL 0,1 M bariumklorid', '10 mL 0,1 M natriumsulfat', 'BaSO4', /hvitt/, 'Ba²⁺(aq) + SO₄²⁻(aq) → BaSO₄(s)'],
    ['10 mL 0,1 M kalsiumklorid', '10 mL 0,1 M natriumkarbonat', 'CaCO3', /hvitt/, 'Ca²⁺(aq) + CO₃²⁻(aq) → CaCO₃(s)'],
    ['10 mL 0,1 M kobbersulfat', '20 mL 0,1 M natriumhydroksid', 'Cu(OH)2', /blå/, 'Cu²⁺(aq) + 2OH⁻(aq) → Cu(OH)₂(s)'],
    ['10 mL 0,1 M jern(III)klorid', '30 mL 0,1 M natriumhydroksid', 'Fe(OH)3', /brun/, 'Fe³⁺(aq) + 3OH⁻(aq) → Fe(OH)₃(s)'],
    ['10 mL 0,1 M jern(II)sulfat', '20 mL 0,1 M natriumhydroksid', 'Fe(OH)2', /grøn/, 'Fe²⁺(aq) + 2OH⁻(aq) → Fe(OH)₂(s)'],
    ['10 mL 0,1 M magnesiumklorid', '20 mL 0,1 M natriumhydroksid', 'Mg(OH)2', /hvitt/, 'Mg²⁺(aq) + 2OH⁻(aq) → Mg(OH)₂(s)'],
    ['10 mL 0,1 M aluminiumklorid', '30 mL 0,1 M natriumhydroksid', 'Al(OH)3', /hvitt/, 'Al³⁺(aq) + 3OH⁻(aq) → Al(OH)₃(s)'],
    ['10 mL 0,1 M sinksulfat', '20 mL 0,1 M natriumhydroksid', 'Zn(OH)2', /hvitt/, 'Zn²⁺(aq) + 2OH⁻(aq) → Zn(OH)₂(s)'],
    ['10 mL 0,1 M nikkelsulfat', '20 mL 0,1 M natriumhydroksid', 'Ni(OH)2', /grønt/, 'Ni²⁺(aq) + 2OH⁻(aq) → Ni(OH)₂(s)'],
    ['10 mL 0,1 M blynitrat', '10 mL 0,1 M kaliumkromat', 'PbCrO4', /gult/, 'Pb²⁺(aq) + CrO₄²⁻(aq) → PbCrO₄(s)'],
    ['10 mL 0,1 M bariumklorid', '10 mL 0,1 M kaliumkromat', 'BaCrO4', /gult/, 'Ba²⁺(aq) + CrO₄²⁻(aq) → BaCrO₄(s)'],
    ['20 mL 0,1 M sølvnitrat', '10 mL 0,1 M kaliumkromat', 'Ag2CrO4', /rød|brun/, '2Ag⁺(aq) + CrO₄²⁻(aq) → Ag₂CrO₄(s)'],
    ['10 mL 0,1 M kobbersulfat', '10 mL 0,1 M natriumsulfid', 'CuS', /svart/, '→ CuS(s)'],
    ['10 mL 0,1 M sinksulfat', '10 mL 0,1 M natriumsulfid', 'ZnS', /hvitt/, '→ ZnS(s)'],
    ['10 mL 0,1 M kadmiumsulfat', '10 mL 0,1 M natriumsulfid', 'CdS', /gul|oransje/, '→ CdS(s)'],
    ['10 mL 0,1 M blynitrat', '10 mL 0,1 M natriumsulfat', 'PbSO4', /hvitt/, 'Pb²⁺(aq) + SO₄²⁻(aq) → PbSO₄(s)'],
    ['10 mL 0,1 M sølvnitrat', '10 mL 0,1 M natriumhydroksid', 'Ag2O', /brun|svart/, '2Ag⁺(aq) + 2OH⁻(aq) → Ag₂O(s) + H₂O(l)'],
    ['10 mL 0,1 M jern(III)klorid', '10 mL 0,1 M kaliumheksacyanoferrat(II)', 'Fe4[Fe(CN)6]3', /blå/, 'Fe'],
    ['10 mL 0,1 M jern(III)klorid', '10 mL 0,1 M natriumkarbonat', 'Fe(OH)3', /brun/, 'Fe(OH)₃(s)'],
  ];
  it.each(f)('%s + %s → %s', (a, b, id, farge, lign) => {
    const k = kar(a, b).ga(5); expect(k.faste(), k.faste().join()).toContain(id);
    const e = k.ev.find((q) => q.id === 'felling:' + id)!; expect(e, k.ev.map((q) => q.id).join()).toBeTruthy(); expect(e.tekst).toMatch(farge); expect(e.ligning).toContain(lign); expect(k.turb()).toBeGreaterThan(0.5);
  });
  it.each([['natriumklorid', 'kaliumnitrat'], ['magnesiumsulfat', 'natriumklorid'], ['kalsiumklorid', 'natriumnitrat'], ['bariumklorid', 'natriumklorid'], ['kobbersulfat', 'natriumklorid'], ['ammoniumklorid', 'natriumsulfat'], ['sølvnitrat', 'kaliumnitrat'], ['natriumkarbonat', 'kaliumklorid']])('%s + %s gir ikke noe bunnfall', (a, b) => {
    const k = kar(`10 mL 0,1 M ${a}`, `10 mL 0,1 M ${b}`).ga(20); expect(k.faste()).toEqual([]);
  });
  it('gravimetri: 20 mL 0,1 M BaCl2 med overskudd sulfat gir 0,467 g BaSO4', () => mellom(kar('20 mL 0,1 M bariumklorid', '30 mL 0,1 M natriumsulfat').ga(20).g('BaSO4'), 0.46, 0.468));
  it('gullregn: PbI2 løses i varmt vann og krystalliserer igjen ved avkjøling', () => {
    const k = new Kar(['5 mL 0,1 M blynitrat', '5 mL 0,2 M kaliumjodid', '90 mL vann']).ga(20), g0 = k.g('PbI2'); mellom(g0, 0.12, 0.24);
    k.bad(95, 400, { stir: 0.8, opening: 0, capacity: 0.3 }); expect(k.g('PbI2')).toBeLessThan(0.002); expect(k.turb()).toBeLessThan(0.05);
    k.bad(20, 900, { opening: 0, capacity: 0.3 }); expect(k.g('PbI2')).toBeGreaterThan(0.8 * g0);
  });
  it('kaliumnitrat: 30 g i 50 mL ved 60 °C gir ca. 14 g krystaller ved 20 °C', () => {
    const k = new Kar(['50 mL vann', '30 g kaliumnitrat']).bad(60, 300, { stir: 1 }); expect(k.faste()).toEqual([]); k.bad(20, 1500); mellom(k.g('KNO3'), 12.5, 15.5);
  });
  it('vann løser 36 g salt per 100 g', () => mellom(new Kar(['100 g vann', '45 g natriumklorid']).ga(900, { stir: 1 }).g('NaCl'), 8.2, 10));
  it('mettet kalkvann har pH 12,4–12,6 og 1,5–1,8 g/L', () => { const k = new Kar(['100 mL vann', '1 g kalsiumhydroksid'], { opening: 0 }).ga(300, { stir: 1 }); mellom(k.pH, 12.35, 12.75); mellom(k.n('aq:Ca+2') * 74.1 * 10 / 1, 1.4, 1.85); });
});

describe('løselighet og komplekser', () => {
  it('AgCl løses i ammoniakk, AgBr knapt og AgI ikke', () => {
    const rest = (h: string) => { const k = kar('5 mL 0,02 M sølvnitrat', `5 mL 0,02 M ${h}`).ga(3), id = h.includes('klorid') ? 'AgCl' : h.includes('bromid') ? 'AgBr' : 'AgI', g = k.g(id); expect(g).toBeGreaterThan(0.01); k.til('10 mL 1 M ammoniakk').ga(60); return k.g(id) / g; };
    expect(rest('natriumklorid')).toBeLessThan(0.02); mellom(rest('kaliumbromid'), 0.3, 0.97); expect(rest('kaliumjodid')).toBeGreaterThan(0.98);
  });
  it('AgBr løses i tiosulfat (fiksering)', () => { const k = kar('5 mL 0,02 M sølvnitrat', '5 mL 0,02 M kaliumbromid').ga(3).til('10 mL 1 M natriumtiosulfat').ga(60); expect(k.g('AgBr')).toBeLessThan(1e-3); });
  it('Cu(OH)2 løses i ammoniakk til dypblå, klar løsning', () => {
    const k = kar('10 mL 0,1 M kobbersulfat', '2 mL 1 M ammoniakk').ga(3); expect(k.g('Cu(OH)2') + k.g('Cu4SO4(OH)6'), k.faste().join()).toBeGreaterThan(0.01);
    k.til('10 mL 4 M ammoniakk').ga(60); expect(k.faste()).toEqual([]); const f = kulor(k, 215, 255, 2); expect(f.metning).toBeGreaterThan(0.7); expect(k.turb()).toBeLessThan(0.05);
  });
  it('Al(OH)3 løses i lut og i syre, men ikke i ammoniakk', () => {
    const al = () => kar('10 mL 0,1 M aluminiumklorid', '30 mL 0,1 M natriumhydroksid').ga(3); const g = al().g('Al(OH)3'); mellom(g, 0.07, 0.079);
    expect(al().til('10 mL 1 M natriumhydroksid').ga(60).g('Al(OH)3')).toBeLessThan(1e-3); expect(al().til('10 mL 1 M saltsyre').ga(60).g('Al(OH)3')).toBeLessThan(1e-3); // Ammoniumionene fra fellingen holder pH nede, så lite løses igjen (Vogel).
    expect(kar('10 mL 0,1 M aluminiumklorid', '10 mL 1 M ammoniakk').ga(60).g('Al(OH)3')).toBeGreaterThan(0.85 * g);
  });
  it('Zn(OH)2 løses både i lut og ammoniakk, Mg(OH)2 og Fe(OH)3 i ingen av dem', () => {
    const r = (s: string, n: number, id: string, x: string) => { const k = kar(`10 mL 0,1 M ${s}`, `${n} mL 0,1 M natriumhydroksid`).ga(3), g = k.g(id); return k.til(x).ga(90).g(id) / g; };
    expect(r('sinksulfat', 20, 'Zn(OH)2', '10 mL 2 M natriumhydroksid')).toBeLessThan(0.02);
    const zn = kar('10 mL 0,1 M sinksulfat', '1,5 mL 1 M ammoniakk').ga(3); expect(zn.g('Zn(OH)2')).toBeGreaterThan(0.02); expect(zn.til('15 mL 4 M ammoniakk').ga(90).faste()).toEqual([]);
    expect(r('magnesiumklorid', 20, 'Mg(OH)2', '10 mL 2 M natriumhydroksid')).toBeGreaterThan(0.95); expect(r('jern(III)klorid', 30, 'Fe(OH)3', '10 mL 2 M natriumhydroksid')).toBeGreaterThan(0.95);
  });
  it('FeSCN: mer jern gir sterkere rødt, sølvnitrat og fluorid tar fargen, varme gjør den lysere', () => {
    const lag = () => kar('5 mL 0,002 M jern(III)nitrat', '5 mL 0,002 M kaliumtiocyanat', '1 mL 1 M salpetersyre').ga(1), c = (k: Kar) => k.n('aq:FeSCN+2'), c0 = c(lag()); kulor(lag(), 5, 45, 3); expect(lag().farge().metning).toBeGreaterThan(0.2);
    expect(c(lag().til('1 mL 0,1 M jern(III)nitrat').ga(1)) / c0).toBeGreaterThan(2); expect(c(lag().til('1 mL 0,1 M sølvnitrat').ga(20)) / c0).toBeLessThan(0.2); expect(c(lag().til('1 mL 0,1 M natriumfluorid').ga(1)) / c0).toBeLessThan(0.6);
    expect(c(lag().bad(70, 60, { opening: 0 })) / c0).toBeLessThan(0.85);
  });
  it('kobolt–klorid: blå i varmen, rosa i isbad', () => {
    const k = new Kar(['5 mL 0,2 M kobolt(II)klorid', '7 mL konsentrert saltsyre'], { opening: 0, capacity: 0.05 }).bad(80, 90); kulor(k, 195, 250, 1.4, 'varm'); k.bad(1, 200); kulor(k, 300, 360, 1.4, 'kald');
  });
  it('kromat blir oransje dikromat i syre og går tilbake i base', () => {
    const k = kar('20 mL 0,1 M kaliumkromat').ga(1); kulor(k, 48, 65); k.til('5 mL 1 M svovelsyre').ga(1); kulor(k, 10, 45); expect(k.n('aq:Cr2O7-2')).toBeGreaterThan(6e-4); k.til('12 mL 1 M natriumhydroksid').ga(1); kulor(k, 48, 65);
  });
  it('kalkvann blakkes av CO2 og klarner igjen når det er fortynnet', () => {
    const k = new Kar(['20 mL kalkvann', '60 mL vann'], { capacity: 0.25, opening: 5 }); let mx = 0;
    for (let i = 0; i < 12; i++) { k.m.addGas('CO2', 1e-4); k.ga(3, { stir: 0.9 }); mx = Math.max(mx, k.turb()); } expect(mx).toBeGreaterThan(0.5); expect(k.g('CaCO3')).toBeGreaterThan(0.02);
    for (let i = 0; i < 90; i++) { k.m.addGas('CO2', 2e-3); k.ga(3, { stir: 0.9 }); } expect(k.turb()).toBeLessThan(0.1 * mx);
  });
});

// ================================================================ metaller og redoks
describe('metaller', () => {
  it('sink i kobbersulfat får kobberbelegg, og blåfargen forsvinner', () => {
    const k = new Kar(['20 mL 0,1 M kobbersulfat', '2 g sinkgranulat']), f0 = k.ga(0.1).farge(2.5).metning; expect(f0).toBeGreaterThan(0.1); k.ga(2700, { stir: 0.6 }, 0.5);
    expect(k.g('Cu')).toBeGreaterThan(0.12); expect(k.c('aq:Cu+2')).toBeLessThan(2e-3); expect(k.farge(2.5).metning).toBeLessThan(0.2 * f0 + 0.03); expect(k.m.state.solids.some((l) => l.sub === 'Cu' && l.paa === 'Zn')).toBe(true);
    expect(k.ev.find((e) => e.ligning?.includes('Cu²⁺'))!.ligning).toContain('Zn(s) + Cu²⁺(aq) → Zn²⁺(aq) + Cu(s)');
  });
  it('kobber i sølvnitrat gir sølv og blå løsning', () => { const k = new Kar(['20 mL 0,1 M sølvnitrat', '1 g kobbertråd']).ga(3600, { stir: 0 }, 0.5); expect(k.g('Ag')).toBeGreaterThan(0.1); kulor(k, 180, 225, 2.5); });
  it('jernspiker i kobbersulfat blir kobberfarget', () => { const k = new Kar(['20 mL 0,5 M kobbersulfat', '5 g jernspiker']).ga(120, { stir: 0 }); const j = k.m.visual(2).faste.find((f) => f.sub === 'Fe')!; expect(j.belegg!.sub).toBe('Cu'); expect(j.belegg!.dekning).toBeGreaterThan(0.6); });
  it.each([['1 g kobberspon', '20 mL 1 M saltsyre'], ['1 g kobberspon', '20 mL 0,1 M sinksulfat'], ['1 g sølvtråd', '20 mL 1 M saltsyre'], ['1 g sølvtråd', '20 mL 0,1 M kobbersulfat']])('%s i %s: ingenting skjer', (a, b) => {
    const k = new Kar([b, a], { opening: 0 }).ga(120); expect(k.ev.filter((e) => e.kind === 'reaksjon').map((e) => e.id)).toEqual([]); expect((k.ut.H2 ?? 0) + (k.m.state.gas.H2 ?? 0)).toBeLessThan(1e-7);
  });
  it('0,050 g magnesiumbånd i 1 M HCl gir 49–50 mL H2 på 0,3–3 min', () => {
    const k = new Kar(['50 mL 1 M saltsyre', '0,05 g magnesiumbånd']), t = k.til_((q) => q.g('Mg') === 0, 400); mellom(t, 15, 180); k.ga(60);
    mellom(((k.ut.H2 ?? 0) + (k.m.state.gas.H2 ?? 0)) * 24055, 47.5, 50); expect(k.har('gass:H2') || k.ev.some((e) => e.ligning?.includes('H₂(g)'))).toBe(true);
  });
  it('fart i syre: magnesium > sink > jern', () => { const v = (s: string) => { const k = new Kar(['50 mL 1 M saltsyre', s]).ga(30); return (k.ut.H2 ?? 0) + (k.m.state.gas.H2 ?? 0) + k.n('aq:H2'); }; const [a, b, c] = [v('1 g magnesiumbånd'), v('1 g sinkgranulat'), v('1 g jernspiker')]; expect(a).toBeGreaterThan(5 * b); expect(b).toBeGreaterThan(c); expect(c).toBeGreaterThan(0); });
  it('aluminium i saltsyre begynner tregt og tar av', () => { const k = new Kar(['50 mL 3 M saltsyre', '0,3 g aluminiumsfolie']), r = (s: number) => { const n = k.n('s:Al'); k.ga(s); return (n - k.n('s:Al')) / s; }; const a = r(10); k.ga(60); const b = r(10); expect(b).toBeGreaterThan(3 * a); });
  it('natrium i vann: hydrogen og basisk løsning', () => { const k = new Kar(['100 mL vann', '0,1 g natrium', '3 dråper fenolftalein']).ga(90); expect(k.g('Na')).toBeLessThan(1e-3); mellom(k.pH, 12.4, 12.8); kulor(k, 290, 350, 5); mellom((k.ut.H2 ?? 0) + (k.m.state.gas.H2 ?? 0), 2.0e-3, 2.2e-3); });
  it('magnesium brenner med hvit flamme, og asken veier 1,66 ganger metallet', () => { const k = new Kar(['0,5 g magnesiumbånd'], { Cves: 30, UA: 0.1, opening: 60, capacity: 0.1 }); k.ga(8, { tent: true, flameT: 1500 }); k.ga(60); expect(k.g('Mg')).toBeLessThan(0.01); mellom(k.g('MgO') + k.g('Mg3N2'), 0.78, 0.84); });
  it('konsentrert salpetersyre og kobber gir brun NO2 og blågrønn løsning', () => { const k = new Kar(['10 mL konsentrert salpetersyre', '0,5 g kobberspon'], { opening: 5, capacity: 0.25 }).ga(20); expect(Math.max(...k.m.visual(6).gass.sigma)).toBeGreaterThan(0.05); k.ga(120); expect(k.g('Cu')).toBeLessThan(0.05); kulor(k, 130, 225, 1.5); });
});

describe('redoks i løsning', () => {
  it('halogenene fortrenger hverandre i rekkefølgen Cl2 > Br2 > I2', () => {
    const br = kar('10 mL 0,1 M kaliumbromid', '10 mL klorvann').ga(20); expect(br.n('aq:Br2')).toBeGreaterThan(1e-4); kulor(br, 25, 60); const i = kar('10 mL 0,1 M kaliumjodid', '10 mL 0,02 M bromvann').ga(20); expect(i.n('aq:I2')).toBeGreaterThan(1.5e-4); kulor(i, 10, 55);
    const nei = kar('10 mL 0,1 M natriumklorid', '10 mL 0,02 M bromvann').ga(20); expect(nei.n('aq:Cl2')).toBeLessThan(1e-7);
  });
  it('jern(III) oksiderer jodid, og stivelse blir blåsvart', () => { const k = kar('10 mL 0,1 M jern(III)klorid', '10 mL 0,5 M kaliumjodid').ga(60); expect(k.n('aq:I2')).toBeGreaterThan(3e-4); k.til('1 mL stivelsesløsning').ga(2); expect(k.farge(2).lyshet).toBeLessThan(0.3); });
  it('kobber(II) og jodid gir hvitt CuI og brunt jod', () => { const k = kar('10 mL 0,1 M kobbersulfat', '20 mL 0,2 M kaliumjodid').ga(60); mellom(k.n('s:CuI') * 1000, 0.85, 1.01); mellom(k.n('aq:I2') * 1000, 0.42, 0.51); });
  it('surt permanganat avfarges av H2O2 og gir oksygen', () => { const k = kar('10 mL 0,02 M kaliumpermanganat', '10 mL 1 M svovelsyre', '10 mL 0,1 M hydrogenperoksid').ga(60); expect(k.c('aq:MnO4-')).toBeLessThan(1e-6); expect(k.farge().metning).toBeLessThan(0.05); expect(k.n('aq:Mn+2')).toBeGreaterThan(1.9e-4); });
  it('permanganat blir grønt manganat i sterk base og brunstein i nøytral løsning med sulfitt', () => {
    const b = kar('10 mL 0,002 M kaliumpermanganat', '10 mL 2 M natriumhydroksid', '1 mL 0,01 M natriumsulfitt').ga(20); kulor(b, 100, 190); const n = kar('10 mL 0,02 M kaliumpermanganat', '5 mL 0,2 M natriumsulfitt').ga(20); expect(n.n('s:MnO2')).toBeGreaterThan(1.5e-4);
  });
  it('dikromat og etanol i syre går fra oransje til grønt', () => { const k = kar('5 mL 0,1 M kaliumdikromat', '10 mL 2 M svovelsyre').ga(1); kulor(k, 15, 45); k.til('2 mL etanol').bad(60, 400, { opening: 0 }); kulor(k, 80, 200); expect(k.n('aq:Cr2O7-2')).toBeLessThan(5e-6); });
  it('H2O2 og brunstein: 50 mL 3 % gir 0,53 L O2, og brunsteinen er igjen', () => { const k = kar('50 mL 0,88 M hydrogenperoksid', '1 g mangandioksid').ga(1200, { stir: 0.6 }); mellom(k.n('aq:H2O2'), 0, 1e-3); mellom(-k.m.state.gas.O2! + 0.044 / 2, 0, 0.022); expect(k.g('MnO2')).toBeCloseTo(1, 2); });
  it('sur tiosulfat: tiden til krysset forsvinner halveres omtrent per 10 grader og er omvendt proporsjonal med konsentrasjonen', () => {
    const t = (C: number, M: string) => { const k = new Kar([`50 mL ${M} M natriumtiosulfat`], { surface: 30 }).bad(C, 200, { opening: 0 }); k.m.add(rea('5 mL 2 M saltsyre')); return k.til_((q) => Math.exp(-q.turb() * 3) < 0.02, 900, { Tamb: C + 273.15, UA: 8, stir: 0.2 }, 0.25); };
    const a = t(20, '0,1'), b = t(30, '0,1'), c = t(40, '0,1'), d = t(20, '0,05'); mellom(a, 20, 90); mellom(a / b, 1.6, 2.6); mellom(b / c, 1.6, 2.6); mellom(d / a, 1.6, 2.6);
  });
});

// ================================================================ gass
describe('gassutvikling', () => {
  it('2,0 g marmor i 50 mL 2 M HCl taper 0,82 ± 0,07 g', () => { const k = new Kar(['50 mL 2 M saltsyre', '2 g marmor'], { capacity: 0.1, opening: 7, surface: 20 }).ga(0.1), m0 = k.m.vekt(); k.ga(900, { stir: 0.1 }); expect(k.g('CaCO3')).toBeLessThan(0.05); mellom(m0 - k.m.vekt(), 0.75, 0.9); });
  it('pulver er mye raskere enn biter', () => { const t = (f: string) => new Kar(['50 mL 2 M saltsyre', `2 g kalsiumkarbonat ${f}`]).til_((k) => k.g('CaCO3') < 1, 1200, { stir: 0.3 }); expect(t('biter') / t('pulver')).toBeGreaterThan(8); });
  it('5 g natron i 100 mL 7 % eddik bruser og gir ca. 60 mmol CO2', () => { const k = new Kar(['100 mL eddik 7 %', '5 g natron']).ga(300, { stir: 0.8 }); expect(k.har('gass:CO2')).toBe(true); mellom(k.ut.CO2 + k.n('g:CO2'), 0.048, 0.0596); mellom(k.pH, 4.3, 5.2); });
  it('ammoniumklorid og lut lukter ammoniakk når det varmes', () => { const k = kar('5 mL 1 M ammoniumklorid', '5 mL 2 M natriumhydroksid').bad(60, 60); expect(k.ut.NH3).toBeGreaterThan(1e-5); });
  it('ammoniakkgass og hydrogenklorid gir hvit røyk av NH4Cl', () => { const k = new Kar([], { opening: 1, capacity: 0.5 }).ga(0.1); k.m.addGas('NH3', 1e-3); k.m.addGas('HCl', 1e-3); k.ga(5); expect(k.n('s:NH4Cl') + (k.ut.NH4Cl ?? 0)).toBeGreaterThan(2e-4); });
});

// ================================================================ organisk
describe('organisk', () => {
  it('jod går over i heptan og blir fiolett', () => { const k = new Kar(['20 mL 0,001 M jod', '10 mL heptan']).ga(60, { stir: 0.9 }); expect(k.n('org:I2')).toBeGreaterThan(3 * k.n('aq:I2')); const f = k.farge(2, 'upolar'); expect(iKulor(f.hue, 270, 320), f.hex + f.hue).toBe(true); });
  it('bromvann avfarges av sykloheksen, men ikke av sykloheksan', () => { const a = new Kar(['10 mL 0,02 M bromvann', '2 mL sykloheksen'], { lys: 0.05 }).ga(30, { stir: 0.9 }), b = new Kar(['10 mL 0,02 M bromvann', '2 mL sykloheksan'], { lys: 0.02 }).ga(30, { stir: 0.9 }); const n = (k: Kar) => k.n('aq:Br2') + k.n('org:Br2'); expect(n(a)).toBeLessThan(4e-6); expect(n(b)).toBeGreaterThan(1.5e-4); });
  it('ekvimolar etansyre og etanol ender på ca. 2/3 omsetning', () => {
    const k = new Kar(['57,2 mL iseddik', '58,4 mL etanol', '1 mL konsentrert svovelsyre'], { opening: 0, capacity: 0.3 }); const n0 = 1.0; k.bad(70, 7200, { stir: 0.5 }, 1); const e = k.n('org:etyletanoat') + k.n('aq:etyletanoat'); mellom(e / n0, 0.62, 0.72);
  });
  it('Fehling: glukose gir rødt Cu2O, sakkarose ikke', () => {
    const r = (s: string) => new Kar(['5 mL Fehling I', '5 mL Fehling II', `5 mL 0,1 M ${s}`], { capacity: 0.05, opening: 3 }).bad(85, 240); const g = r('glukose'), s = r('sakkarose'); expect(g.g('Cu2O')).toBeGreaterThan(0.03); expect(s.g('Cu2O')).toBeLessThan(0.002); expect(g.ev.some((e) => /rød/.test(e.tekst))).toBe(true); kulor(s, 200, 250, 1);
  });
  it('stivelse og jod er blåsvart; med amylase forsvinner fargen', () => { const k = new Kar(['10 mL stivelsesløsning', '3 dråper jodløsning']).ga(2); expect(k.farge().lyshet).toBeLessThan(0.5); kulor(k, 200, 280, 1); k.til('2 mL spytt').bad(37, 900, {}, 0.25); expect(k.farge().lyshet).toBeGreaterThan(0.7); });
  it('etanol brenner og slukner når lokket legges på', () => { const k = new Kar(['5 mL etanol'], { capacity: 0.05, opening: 20, surface: 20, Cves: 30 }); k.ga(1, { tent: true }); k.ga(5); expect(k.har('brann:etanol')).toBe(true); expect(k.m.visual(3).flamme).toBeTruthy(); const V = k.m.volume; k.ga(10); expect(k.m.volume).toBeLessThan(V - 0.1); k.ga(20, { opening: 0 }); expect(k.m.visual(3).flamme).toBeNull(); });
  it('sukker og konsentrert svovelsyre blir svart karbon', () => { const k = new Kar(['20 g sukker', '15 mL konsentrert svovelsyre'], { stir: 0.1 }).ga(120); expect(k.g('C')).toBeGreaterThan(2); expect(k.T).toBeGreaterThan(80); });
  it('såpe skummer i bløtt vann og feller kalksåpe i hardt', () => { const a = new Kar(['50 mL vann', '5 mL såpeløsning']).ga(10, { stir: 1 }), b = new Kar(['50 mL 0,02 M kalsiumklorid', '5 mL såpeløsning']).ga(10, { stir: 1 }); expect(a.m.rt.skum).toBeGreaterThan(3 * b.m.rt.skum); expect(b.faste().some((s) => /kalsium|Ca/.test(s)), b.faste().join()).toBe(true); });
});

// ================================================================ koking og utstyr
describe('koking og destillasjon', () => {
  it('kokepunkter: vann 100, etanol 78, saltvann over 100, etanol/vann azeotrop ved 78,2', () => {
    const C = (...q: string[]) => kokepunkt(mix(...q))! - 273.15; mellom(C('50 mL vann'), 99.8, 100.2); mellom(C('50 mL etanol'), 78, 78.7); const salt = kar('100 mL vann', '30 g natriumklorid').ga(300, { stir: 1 }); mellom(kokepunkt(salt.m)! - 273.15, 103.5, 107); mellom(C('100 mL vann', '12 mL etanol'), 90, 94.5);
  });
  it('100 mL vann på bunsenbrenner koker etter 3–6 min og viser 100 °C', () => {
    const l = lagLab(); l.ta('trefot', 't', 0); l.ta('bunsenbrenner', 'br', 0.4); l.ta('begerglass', 'b', -0.4, 0, [{ sub: 'H2O', mL: 100 }], { storrelse: '250' }); l.ta('termometer', 'tm', 0.6);
    l.gjor({ a: 'plasser', id: 'b', i: 't' }); l.gjor({ a: 'plasser', id: 'br', i: 't', slot: 'under' }); l.gjor({ a: 'plasser', id: 'tm', i: 'b' }); l.gjor({ a: 'tenn', id: 'br' }); const t0 = l.w.t;
    l.spill({ a: 'vent', til: { t: 'hendelse', id: 'koking', obj: 'b' }, maks: 600 }); mellom(l.w.t - t0, 170, 360); l.w.step(20); mellom(l.w.reading('tm')!.verdi!, 98.5, 101);
  });
});

describe('forsøkene i håndboka', () => {
  const iso = { UA: 0, Cves: 0, opening: 0 };
  it('jodklokka: 27, 34, 45, 68 og 140 s ved 25 °C (±12 %)', () => {
    [[50, 27], [40, 34], [30, 45], [20, 68], [10, 140]].forEach(([x, fasit]) => {
      const k = new Kar(['20 mL 0,25 M kaliumjodid', '10 mL 0,02 M natriumtiosulfat', '5 mL stivelsesløsning', `${55 - x} mL vann`, `${x} mL 0,1 M hydrogenperoksid`, '10 mL 0,2 M saltsyre'], { Tamb: 298.15, UA: 20 }); k.m.state.T = 298.15;
      mellom(k.til_((q) => q.farge(3).metning > 0.5, 400), fasit * 0.88, fasit * 1.12);
    });
  });
  it('løsningsentalpi for kobbersulfat: ca. −67 kJ/mol vannfritt og +11,5 kJ/mol for blåstein (målte verdier −66,5 og +11,7)', () => {
    const q = (vann: string, salt: string) => { const k = new Kar([vann, salt], iso).ga(400, { stir: 1 }); return (-(k.T - 20) * k.m.cp()) / 0.025 / 1000; };
    mellom(q('50 mL vann', '3,99 g vannfritt kobbersulfat'), -73, -62); mellom(q('47,8 mL vann', '6,24 g kobbersulfatpentahydrat pulver'), 8, 14);
  });
  it('sjøvann: pH 8,1, feller ikke kalk, og går til pH ca. 5 i ren CO2', () => {
    const k = new Kar(['50 mL sjøvann']); mellom(k.pH, 8, 8.3); k.ga(900); expect(k.faste()).toEqual([]); for (let i = 0; i < 60; i++) { k.m.addGas('CO2', 0.01); k.ga(5); } mellom(k.pH, 4.85, 5.3);
    const v = new Kar(['50 mL vann']); for (let i = 0; i < 30; i++) { v.m.addGas('CO2', 0.01); v.ga(5); } mellom(v.pH, 3.8, 4.2);
  });
  it('soda i sjøvann feller likevel karbonat', () => expect(new Kar(['50 mL sjøvann', '0,3 g natriumkarbonat']).ga(60).faste()).toContain('CaCO3'));
  it('vannhardhet: eriokromsvart går fra rødfiolett til blått ved 10,0 mL EDTA', () => {
    const v = (V: string) => kar('50 mL 1,5 mM kalsiumklorid', '50 mL 0,5 mM magnesiumsulfat', '10 mL 1 M ammoniumklorid', '8,5 mL 6 M ammoniakk', '6 dråper eriokromsvart T', `${V} mL 0,01 M EDTA`).ga(2).farge(4).hue;
    expect(iKulor(v('8'), 265, 345)).toBe(true); expect(iKulor(v('10,1'), 195, 240)).toBe(true);
  });
  it('skolemodellen regner ionepar av sterke elektrolytter som frie ioner, men beholder ekte komplekser', () => {
    const m = mix('50 mL 0,5 M kobbersulfat'); try { expect(m.conc('aq:CuSO4')).toBeGreaterThan(0.2);
    config.ideell = true; expect(m.conc('aq:CuSO4')).toBe(0); expect(m.conc('aq:Cu+2')).toBeCloseTo(0.5, 2); expect(m.analyse().species.slice(0, 2).map((s) => s.id).sort()).toEqual(['Cu+2', 'SO4-2']);
    m.add(rea('50 mL 6 M ammoniakk')); expect(m.conc('aq:Cu(NH3)4+2')).toBeGreaterThan(0.2);
    } finally { config.ideell = false; } expect(m.pH).toBeGreaterThan(9);
  });
  it('kobber i konsentrert salpetersyre gir brun gass, og faren meldes én gang', () => {
    const k = new Kar(['10 mL 14 M salpetersyre', '1 g kobberspon']).ga(60); expect(k.ut.NO2 ?? 0).toBeGreaterThan(1e-3);
    expect(k.ev.filter((e) => e.kind === 'fare').map((e) => e.tekst)).toHaveLength(1);
  });
  it('kamelonen: fiolett, så grønn, så gulbrun', () => {
    const k = kar('100 mL vann', '0,005 g kaliumpermanganat').ga(120, { stir: 1 }); expect(iKulor(k.farge(5).hue, 285, 325)).toBe(true); k.til('100 mL vann', '3 g natriumhydroksid', '3 g glukose');
    let gronn = 0; const g = k.til_((q) => { gronn = Math.max(gronn, q.n('aq:MnO4-2')); return iKulor(q.farge(5).hue, 80, 180); }, 60); expect(g).toBeLessThan(60);
    k.til_((q) => { gronn = Math.max(gronn, q.n('aq:MnO4-2')); return false; }, 60); expect(gronn).toBeGreaterThan(8e-6); k.ga(140); expect(iKulor(k.farge(5).hue, 15, 55), `kulør ${k.farge(5).hue}`).toBe(true); expect(k.n('aq:MnO4-2')).toBeLessThan(2e-6);
  });
  it('blå flaske: avfarges på 20–180 s og blir blå igjen når den ristes', () => {
    const k = new Kar(['300 mL vann', '6 g natriumhydroksid', '10 g glukose', '2 mL metylenblått'], { capacity: 0.5, opening: 0, stir: 1 }).ga(10); expect(k.farge(5).metning).toBeGreaterThan(0.6);
    mellom(k.til_((q) => q.farge(5).metning < 0.12, 600, { stir: 0 }), 20, 180); expect(k.til_((q) => q.farge(5).metning > 0.3, 60, { stir: 1 })).toBeLessThan(5);
  });
  it('såpekoking: etanol gjør at fettet er nesten omsatt etter 30 min ved 78 °C', () => {
    const f = (s: string) => { const k = new Kar(['10 g olivenolje', '10 mL 5 M natriumhydroksid', s], { Cves: 60, opening: 3 }), n0 = k.n('org:triolein'); k.bad(78, 1800, { stir: 1 }, 0.5); return (k.n('org:triolein') + k.n('aq:emulgertfett')) / n0; }; // også fettet såpa holder svevende som dråper, er uomsatt
    const med = f('10 mL etanol'); expect(med).toBeLessThan(0.12); expect(f('10 mL vann')).toBeGreaterThan(4 * med);
  });
  it('sølvspeil og Fehling bare med aldehyd', () => {
    const s = (q: string) => new Kar(['2,5 mL 0,1 M sølvnitrat', '1 dråpe 2 M natriumhydroksid', '1 mL 2 M ammoniakk', q], { Cves: 3, capacity: 0.03, opening: 1 }).bad(60, 180).n('s:Ag') / 2.5e-4;
    expect(s('5 dråper propanal')).toBeGreaterThan(0.8); expect(s('5 dråper propanon')).toBeLessThan(0.01);
  });
  it('fortynnet jern(III)tiocyanat: 0,35 mM kompleks, tredoblet av mer jern', () => {
    const c = (...q: string[]) => 1000 * kar('0,1 mL 0,1 M jern(III)klorid', '0,1 mL 0,1 M kaliumtiocyanat', '4,8 mL vann', ...q).ga(5).c('aq:FeSCN+2');
    mellom(c(), 0.3, 0.4); mellom(c('0,5 mL 0,1 M jern(III)klorid') / c(), 2.5, 3.5); expect(c('0,5 mL 1 M natriumhydroksid')).toBeLessThan(1e-6);
  });
});

describe('inntasting', () => {
  it('kadmiumsulfat blir ikke til kaliumsulfat, og is er is', () => { expect(rea('5 mL 0,1 M kadmiumsulfat').sub).toBe('CdSO4'); expect(mix('10 g is').state.solids[0].sub).toBe('H2O'); });
  it('dimetylglyoksim påviser nikkel, og fenol gir fiolett med jern(III)', () => {
    expect(kar('5 mL 0,05 M nikkelsulfat', '1 mL 2 M ammoniakk', '3 mL dimetylglyoksim').ga(5).faste()).toContain('Ni(dmgH)2');
    expect(iKulor(kar('10 mL 0,05 M fenol', '5 dråper 0,1 M jern(III)klorid').ga(3).farge(2).hue, 240, 320)).toBe(true);
  });
});

describe('destillasjon', () => {
  /** Kolbe på bunsenbrenner med destillasjonsbro, kjøler og forlag. */
  const oppsett = (...q: string[]) => {
    const l = lagLab(); l.ta('stativ', 's1', -0.2); l.ta('klemme', 'k1', 0.6); l.gjor({ a: 'plasser', id: 'k1', i: 's1' }); l.ta('rundkolbe', 'r', 0.7, 0, q.map(rea), { storrelse: '250' }); l.gjor({ a: 'plasser', id: 'r', i: 'k1' });
    l.ta('destillasjonsbro', 'd', 0.8); l.gjor({ a: 'plasser', id: 'd', i: 'r' }); l.ta('liebigkjoler', 'lk', -0.7, 0, undefined, { state: { vann: true } }); l.gjor({ a: 'plasser', id: 'lk', i: 'd' }); l.ta('termometer', 't', 0.9); l.gjor({ a: 'plasser', id: 't', i: 'd' });
    l.ta('erlenmeyerkolbe', 'm', 0.5, 0.2); l.gjor({ a: 'plasser', id: 'm', i: 'lk' }); l.ta('bunsenbrenner', 'b', -0.5, 0.2); l.gjor({ a: 'plasser', id: 'b', i: 's1', slot: 'fot' }); l.gjor({ a: 'tenn', id: 'b' });
    return l;
  };
  const volprosent = (m: Mixture) => (100 * (m.mol('aq:etanol') + m.mol('org:etanol')) * 46.07) / 0.789 / m.volume;
  it('60 mL etanol og 40 mL vann: de første 10 mL holder over 80 volumprosent', () => {
    const l = oppsett('60 mL etanol', '40 mL vann'); l.spill({ a: 'vent', til: { t: 'volum', obj: 'm', op: '>', mL: 10 }, maks: 900 }); mellom(volprosent(l.mix('m')), 80, 90); mellom(l.w.reading('t')!.verdi!, 77, 82);
  });
  it('rødvin: koker ved 91–92 °C, de første 10 mL holder 50–60 volumprosent og er fargeløse', () => {
    mellom(kokepunkt(mix('100 mL rødvin'))! - 273.15, 90.5, 92.5);
    const l = oppsett('100 mL rødvin'); l.spill({ a: 'vent', til: { t: 'volum', obj: 'm', op: '>', mL: 10 }, maks: 1200 }); const m = l.mix('m'); mellom(volprosent(m), 50, 60); expect(m.mol('aq:baerantocyanin')).toBeLessThan(1e-12); expect(l.mix('r').mol('aq:baerantocyanin')).toBeGreaterThan(1e-5);
  });
});

describe('elektrokjemi', () => {
  const kobl = (l: ReturnType<typeof lagLab>, fra: string, til: string, polFra?: string, polTil?: string) => l.gjor({ a: 'koble', fra, til, med: 'ledning', ...(polFra ? { polFra } : {}), ...(polTil ? { polTil } : {}) } as Parameters<typeof l.gjor>[0]);
  it('Daniell-cella gir 1,10 V med kobber som positiv pol', () => {
    const l = lagLab(); [['Zn', '60 mL 1 M sinksulfat'], ['Cu', '60 mL 1 M kobbersulfat']].forEach(([m, s], i) => { l.ta('begerglass', 'b' + i, 0.13 * i - 0.3, 0, [rea(s)], { storrelse: '100' }); l.ta('elektrode', 'e' + i, 0.13 * i - 0.3, 0.25, undefined, { state: { sub: m } }); l.gjor({ a: 'plasser', id: 'e' + i, i: 'b' + i }); });
    l.ta('multimeter', 'v', 0.4); kobl(l, 'e1', 'v', undefined, '+'); kobl(l, 'e0', 'v', undefined, '-'); l.w.step(1); expect(Math.abs(l.w.reading('v')!.verdi ?? 0)).toBeLessThan(0.05); // ingen krets uten saltbro
    l.gjor({ a: 'koble', fra: 'b0', til: 'b1', med: 'saltbro' }); l.w.step(3); mellom(l.w.reading('v')!.verdi!, 1.07, 1.12);
  });
  it('elektrolyse av kobberklorid: kobber på katoden og klor på anoden, etter Faradays lov', () => {
    const l = lagLab(); l.ta('begerglass', 'k', 0, 0, [rea('80 mL 1 M kobber(II)klorid')], { storrelse: '100' }); for (const [id, x] of [['a', -0.5], ['c', 0.5]] as const) { l.ta('elektrode', id, x, 0, undefined, { state: { sub: 'C' } }); l.gjor({ a: 'plasser', id, i: 'k' }); }
    l.ta('stromforsyning', 's', 0.6, -0.2, undefined, { state: { U: 4, pa: true } }); kobl(l, 's', 'a', '+'); kobl(l, 's', 'c', '-');
    let Q = 0; for (let i = 0; i < 300; i++) { l.w.step(1); Q += l.w.objects.get('s')!.state.I; }
    const cu = l.w.objects.get('c')!.state.belegg.Cu; mellom(cu / (Q / (2 * 96485)), 0.9, 1.02); const id = l.kjemi(); expect(id).toContain('elektrode:Cl2/Cl-:oks'); expect(id).toContain('elektrode:Cu+2/Cu:red');
  });
});

describe('ytelse', () => {
  it('World.step(1/60) med 10 aktive beholdere tar under 4 ms', () => {
    const l = lagLab(), innhold: string[][] = [
      ['50 mL 1 M saltsyre', '1 g sinkgranulat'], ['50 mL 0,1 M kobbersulfat', '1 g jernspon'], ['50 mL 2 M saltsyre', '5 g marmor'], ['20 mL 0,1 M jern(III)klorid', '20 mL 0,1 M natriumkarbonat'], ['50 mL 0,88 M hydrogenperoksid', '0,2 g mangandioksid'],
      ['50 mL 0,1 M natriumtiosulfat', '5 mL 2 M saltsyre'], ['50 mL vann', '10 g ammoniumnitrat'], ['20 mL 0,1 M sølvnitrat', '20 mL 0,1 M natriumklorid'], ['30 mL eddik', '3 g natron'], ['30 mL 0,01 M kaliumpermanganat', '10 mL 0,1 M oksalsyre', '5 mL 1 M svovelsyre'],
    ];
    innhold.forEach((q, i) => l.ta('begerglass', 'b' + i, -0.9 + 0.2 * i, 0, q.map(rea), { storrelse: '100' }));
    for (let i = 0; i < 120; i++) l.w.step(1 / 60);
    const partier: number[] = []; for (let k = 0; k < 6; k++) { const t0 = performance.now(); for (let i = 0; i < 60; i++) { for (let j = 0; j < 10; j++) l.w.endret('b' + j); l.w.step(1 / 60); } partier.push((performance.now() - t0) / 60); }
    expect(Math.min(...partier)).toBeLessThan(4);
  });
});
