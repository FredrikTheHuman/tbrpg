/** Regresjonstester fra faglig kontroll av redoks, kinetikk, organisk, forbrenning og spalting. Hver test er en feil som faktisk fantes. */
import { describe, expect, it } from 'vitest';
import { kokepunkt } from '../src/chem/engine.ts';
import { kar } from './virkelig-hjelp.ts';

describe('ligninger', () => {
  it('dikromat i sur løsning skrives som Cr₂O₇²⁻', () => {
    const k = kar('20 mL 0,1 M jern(II)sulfat', '5 mL 1 M svovelsyre', '10 mL 0,02 M kaliumdikromat').ga(5);
    expect(k.lign('redoks:Cr+3/CrO4|Fe+3/Fe+2')).toBe('Cr₂O₇²⁻(aq) + 6Fe²⁺(aq) + 14H⁺(aq) → 2Cr³⁺(aq) + 6Fe³⁺(aq) + 7H₂O(l)');
  });
  it('permanganat og sulfitt uten syre bruker ikke H⁺ som reaktant', () => {
    const k = kar('20 mL 0,01 M kaliumpermanganat', '10 mL 0,1 M natriumsulfitt').ga(5);
    expect(k.lign('redoks:MnO4-/MnO2|SO4-2/SO3-2')).toBe('2MnO₄⁻(aq) + 3SO₃²⁻(aq) + H₂O(l) → 2MnO₂(s) + 3SO₄²⁻(aq) + 2OH⁻(aq)');
  });
  it('natriumhydroksid i vann gir OH⁻', () => {
    expect(kar('50 mL vann', '2 g natriumhydroksid').ga(5).lign('opplosning:NaOH')).toBe('NaOH(s) → Na⁺(aq) + OH⁻(aq)');
  });
  it('brent kalk leskes, den løses ikke direkte', () => {
    const k = kar('50 mL vann', '5 g kalsiumoksid').ga(60);
    expect(k.lign('CaO-vann')).toBe('CaO(s) + H₂O(l) → Ca(OH)₂(s)'); expect(k.har('opplosning:CaO')).toBe(false);
    expect(k.T).toBeGreaterThan(25); expect(k.pH).toBeGreaterThan(12);
  });
});

describe('det man ser', () => {
  it('kobber(II) og jodid gir hvitt CuI og brunt jod, og reaksjonen meldes ikke baklengs', () => {
    const k = kar('20 mL 0,1 M kobbersulfat', '20 mL 0,2 M kaliumjodid').ga(20);
    expect(k.ev.find((e) => e.id === 'redoks:Cu+2/CuI|I2/I-')?.tekst).toContain('hvitt bunnfall av kobber(I)jodid');
    expect(k.har('redoks:I2/I-|Cu+2/Cu+')).toBe(false);
  });
  it('permanganat i sterk base går fra fiolett til grønt', () => {
    const k = kar('20 mL 0,01 M kaliumpermanganat', '10 mL 2 M natriumhydroksid', '5 mL 0,02 M natriumsulfitt').ga(5);
    expect(k.ev.find((e) => e.id === 'redoks:MnO4-/MnO4-2|SO4-2/SO3-2')?.tekst).toBe('Løsningen går fra fiolett til grønn.');
  });
  it('jod-stivelse holder seg blåsvart selv om jodat er i overskudd', () => {
    const k = kar('20 mL 0,05 M kaliumjodat', '10 mL 0,02 M natriumsulfitt', '5 mL 0,1 M svovelsyre', '2 mL stivelse').ga(120);
    const f = k.m.visual(3, k.env).lag[0].sigma; expect(Math.min(...f)).toBeGreaterThan(0.5);
  });
  it('NO₂ og N₂O₄ melder ikke fargeskift midt i en kobber–salpetersyre-reaksjon', () => {
    const k = kar('10 mL 65 % salpetersyre', '1 g kobberspon').ga(60);
    expect(k.har('Cu-HNO3-kons')).toBe(true); expect(k.har('NO2-dimer')).toBe(false); expect(k.har('N2O4-spalting')).toBe(false);
  });
  it('klorin og eddik meldes én gang', () => {
    const k = kar('20 mL klorin', '20 mL eddik').ga(30);
    expect(k.ev.filter((e) => e.id === 'klorin-syre')).toHaveLength(1); expect(k.har('klor-vann')).toBe(false);
  });
  it('sink i saltvann bobler ikke', () => {
    expect(kar('20 mL 1 M natriumklorid', '2 g sinkgranulat').ga(120).har('metall-syre-Zn')).toBe(false);
  });
});

describe('metaller', () => {
  it('magnesium i kaldt vann gir rosa fenolftalein i løpet av få minutter', () => {
    const k = kar('100 mL vann', '0,5 g magnesiumbånd', '3 dråper fenolftalein').ga(300);
    expect(k.pH).toBeGreaterThan(9); expect(k.pH).toBeLessThan(10.8); expect(k.har('Mg-vann')).toBe(true);
  });
  it('magnesium i kokende vann bobler synlig', () => {
    const k = kar('50 mL kokende vann', '2 g magnesiumbånd').ga(60);
    expect(k.ev.find((e) => e.id === 'Mg-vann')?.tekst).toContain('jevn strøm'); expect(k.ut.H2).toBeGreaterThan(3e-4);
  });
  it('magnesium bobler i ammoniumklorid', () => {
    const k = kar('20 mL 1 M ammoniumklorid', '0,5 g magnesiumbånd').ga(120);
    expect(k.har('Mg-ammonium')).toBe(true); expect(k.ut.H2).toBeGreaterThan(5e-5); expect(k.g('Mg')).toBeGreaterThan(0.45);
  });
});

describe('konsentrert svovelsyre', () => {
  it('driver hydrogenklorid ut av natriumklorid, men ikke klor', () => {
    const k = kar('5 mL konsentrert svovelsyre', '1 g natriumklorid').ga(60);
    expect(k.lign('NaCl-H2SO4-kons')).toBe('NaCl(s) + H₂SO₄(l) → NaHSO₄(s) + HCl(g)'); expect(k.ut.HCl).toBeGreaterThan(2e-3); expect(k.ut.Cl2 ?? 0).toBeLessThan(1e-8);
  });
  it('fortynnet svovelsyre gjør det ikke', () => {
    const k = kar('20 mL 1 M svovelsyre', '1 g natriumklorid').ga(60);
    expect(k.har('NaCl-H2SO4-kons')).toBe(false); expect(k.ut.HCl ?? 0).toBeLessThan(1e-6);
  });
  it('fortynnet syre forkuller ikke sukker', () => {
    const k = kar('20 mL 3 M svovelsyre', '2 g sukker').bad(80, 60); expect(k.n('s:C')).toBe(0);
  });
  it('advarer mot permanganat', () => {
    const k = kar('5 mL konsentrert svovelsyre', '1 g kaliumpermanganat').ga(60);
    expect(k.ev.some((e) => e.kind === 'fare' && e.tekst.includes('EKSPLOSJONSFARE'))).toBe(true);
  });
});

describe('faste stoffer', () => {
  it('ammoniumklorid og kalsiumhydroksid gir ammoniakk, tregt kaldt og raskt varmt', () => {
    const kald = kar('2 g ammoniumklorid', '2 g kalsiumhydroksid').ga(60), varm = kar('2 g ammoniumklorid', '2 g kalsiumhydroksid').bad(150, 240);
    expect(kald.ut.NH3).toBeGreaterThan(1e-6); expect(kald.g('NH4Cl')).toBeGreaterThan(1.95);
    expect(varm.g('NH4Cl')).toBeLessThan(0.5);
    expect(varm.lign('ammoniakk-NH4Cl-Ca(OH)2')).toBe('2NH₄Cl(s) + Ca(OH)₂(s) → CaCl₂(s) + 2NH₃(g) + 2H₂O(g)');
  });
  for (const [m, g] of [['sinkpulver', '1'], ['magnesiumpulver', '0,4'], ['jernpulver', '0,6']]) it(`${m} og kobber(II)oksid gir kobber når det tennes, ellers ingenting`, () => {
    expect(kar(`${g} g ${m}`, '1,2 g kobber(II)oksid').ga(60).g('Cu')).toBe(0);
    expect(kar(`${g} g ${m}`, '1,2 g kobber(II)oksid').ga(5, { tent: true }).ga(90).g('Cu')).toBeGreaterThan(0.6);
  });
  it('jern og svovel gir FeS, ikke jernoksid', () => {
    const k = kar('5,6 g jernpulver', '3,2 g svovel').ga(5, { tent: true }).ga(60);
    expect(k.g('FeS')).toBeGreaterThan(7.5); expect(k.g('Fe3O4')).toBeLessThan(0.05);
  });
  it('kaliumnitrat og sukker brenner når det tennes, men ikke ellers', () => {
    expect(kar('5 g kaliumnitrat', '2 g sukker').ga(60).har('KNO3-sukker')).toBe(false);
    const k = kar('5 g kaliumnitrat', '2 g sukker').ga(5, { tent: true }).ga(40);
    expect(k.har('KNO3-sukker')).toBe(true); expect(k.g('K2CO3')).toBeGreaterThan(2);
  });
});

describe('forestring', () => {
  it('uten syrekatalysator og varme meldes ingen esterlukt', () => {
    expect(kar('5 mL etanol', '5 mL eddiksyre').ga(300).har('forestring-etyletanoat')).toBe(false);
  });
  it('med svovelsyre i vannbad kommer den', () => {
    expect(kar('5 mL etanol', '5 mL eddiksyre', '1 mL konsentrert svovelsyre').bad(70, 180).har('forestring-etyletanoat')).toBe(true);
  });
});

describe('alkalimetaller i alkohol og eddiksyre', () => {
  it('natrium i etanol gir hydrogen og en sterk base når vann tilsettes', () => {
    const k = kar('20 mL etanol', '0,1 g natrium').ga(600);
    expect(k.har('Na-etanol')).toBe(true); expect(k.g('Na')).toBeLessThan(0.01); expect(k.ut.H2).toBeGreaterThan(1.5e-3);
    expect(k.til('50 mL vann').ga(5).pH).toBeGreaterThan(12);
  });
  it('tertiær alkohol reagerer langsommere enn metanol', () => {
    const igjen = (a: string) => kar(`20 mL ${a}`, '0,1 g natrium').ga(30).g('Na');
    expect(igjen('2-metylpropan-2-ol')).toBeGreaterThan(igjen('metanol') + 0.02);
  });
  it('natrium i iseddik gir hydrogen', () => {
    const k = kar('20 mL iseddik', '0,1 g natrium').ga(60);
    expect(k.har('Na-iseddik')).toBe(true); expect(k.ut.H2).toBeGreaterThan(2e-4);
  });
});

describe('oksidasjonsmidler', () => {
  it('natriumperoksid i vann gir oksygen og lut', () => {
    const k = kar('50 mL vann', '1 g natriumperoksid').ga(120);
    expect(k.har('Na2O2-vann')).toBe(true); expect(k.ut.O2).toBeGreaterThan(1e-3); expect(k.pH).toBeGreaterThan(12.5);
  });
  it('kaliumklorat og svovel brenner når det tennes, ikke ellers', () => {
    expect(kar('2 g kaliumklorat', '0,5 g svovel').ga(60).har('KClO3-S')).toBe(false);
    expect(kar('2 g kaliumklorat', '0,5 g svovel').ga(5, { tent: true }).ga(20).har('KClO3-S')).toBe(true);
  });
  it('krom(VI)oksid antenner etanol uten falsk fellingshendelse', () => {
    const k = kar('5 mL etanol', '0,5 g kromtrioksid').ga(20);
    expect(k.har('CrO3-etanol')).toBe(true); expect(k.g('Cr2O3')).toBeGreaterThan(0.3); expect(k.har('felling:Cr2O3')).toBe(false);
  });
  it('klorat og jodid i fortynnet syre er svært tregt', () => {
    const k = kar('20 mL 0,1 M kaliumklorat', '20 mL 0,1 M kaliumjodid', '5 mL 1 M svovelsyre').ga(300);
    expect(k.c('aq:ClO3-')).toBeGreaterThan(0.043); expect(k.g('I2')).toBe(0);
  });
  it('varm konsentrert salpetersyre oksiderer karbon, svovel og glukose, kald gjør det ikke', () => {
    for (const [q, id] of [['1 g karbon', 'C-HNO3-kons'], ['1 g svovel', 'S-HNO3-kons'], ['1 g glukose', 'glukose-HNO3-kons']]) {
      expect(kar('20 mL konsentrert salpetersyre', q).ga(60).har(id), id).toBe(false);
      expect(kar('20 mL konsentrert salpetersyre', q).bad(85, 120).har(id), id).toBe(true);
    }
  });
});

describe('pulverblandinger', () => {
  for (const [ox, id, prod] of [['1,6 g jern(III)oksid', 'Fe2O3-Mg', 'Fe'], ['0,6 g silisiumdioksid', 'SiO2-Mg', 'Si']]) it(`magnesium og ${ox}: bare når det tennes`, () => {
    expect(kar('0,7 g magnesiumpulver', ox).ga(60).har(id)).toBe(false);
    const k = kar('0,7 g magnesiumpulver', ox).ga(5, { tent: true }).ga(60); expect(k.har(id)).toBe(true); expect(k.g(prod)).toBeGreaterThan(0.05);
  });
  it('sink, ammoniumnitrat og ammoniumklorid antennes av noen få dråper vann, ikke tørt og ikke i mye vann', () => {
    const p = ['1 g sinkpulver', '1 g ammoniumnitrat', '0,2 g ammoniumklorid'];
    expect(kar(...p).ga(60).har('Zn-NH4NO3')).toBe(false); expect(kar(...p, '20 mL vann').ga(60).har('Zn-NH4NO3')).toBe(false);
    expect(kar(...p, '3 dråper vann').ga(60).har('Zn-NH4NO3')).toBe(true);
  });
  it('hjortetakksalt lukter ammoniakk ved romtemperatur', () => {
    expect(kar('5 g ammoniumhydrogenkarbonat').ga(60).ev.some((e) => /ammoniakk/i.test(e.tekst))).toBe(true);
  });
});

describe('svovelforbindelser', () => {
  it('hydrogensulfid og svoveldioksid i vann gir svovel straks', () => {
    const k = kar('20 mL 0,1 M hydrogensulfid', '20 mL 0,1 M svoveldioksid').ga(10);
    expect(k.lign('H2S-SO2-aq')).toBe('2H₂S(aq) + SO₂(aq) → 3S(s) + 2H₂O(l)'); expect(k.g('S')).toBeGreaterThan(0.07);
  });
  it('tiosulfat fjerner klor uten at det meldes om klorutvikling', () => {
    const k = kar('20 mL 0,1 M natriumtiosulfat', '10 mL klorin').ga(20);
    expect(k.har('klorin-syre')).toBe(false); expect(k.ev.find((e) => e.id === 'redoks:ClO-/Cl-|SO4-2/S2O3-2')?.tekst).toContain('klorlukten');
  });
  it('jern(II)sulfid i saltsyre meldes én gang, og ikke som oppløsning', () => {
    const k = kar('20 mL 2 M saltsyre', '1 g jern(II)sulfid').ga(60);
    expect(k.har('opplosning:FeS')).toBe(false); expect(k.ut.H2S).toBeGreaterThan(2e-4);
  });
});

describe('sølv, kobber og flammer', () => {
  it('sølvoksid reduseres av hydrogenperoksid til sølv og oksygen', () => {
    const k = kar('20 mL 0,1 M sølvnitrat', '20 mL 0,1 M natriumhydroksid', '10 mL 3 % hydrogenperoksid').ga(60);
    expect(k.lign('H2O2-Ag2O')).toBe('Ag₂O(s) + H₂O₂(aq) → 2Ag(s) + O₂(g) + H₂O(l)'); expect(k.g('Ag')).toBeGreaterThan(0.1); expect(k.ut.O2).toBeGreaterThan(2e-3);
  });
  it('kobber i ammoniakk blir blått med luft, fordi oksygenet i lufta oksiderer det', () => {
    expect(kar('1 g kobberspon', '20 mL 5 M ammoniakk').ga(600).c('aq:Cu(NH3)4+2')).toBeGreaterThan(2e-4);
  });
  it('metanol, etanol og propan-2-ol lar seg tenne ved romtemperatur', () => {
    for (const a of ['metanol', 'etanol', 'propan-2-ol']) expect(kar(`10 mL ${a}`).ga(2).ga(3, { tent: true }).har('brann:' + a), a).toBe(true);
  });
  it('borsyre gir grønn metanolflamme', () => {
    const k = kar('10 mL metanol', '1 g borsyre').ga(10).ga(5, { tent: true }).ga(5);
    expect(k.ev.some((e) => /flamme som er grønn/.test(e.tekst))).toBe(true);
  });
});

describe('damptrykk over svovelsyre', () => {
  it('konsentrert svovelsyre holder på vannet, og kokepunktet stiger med styrken', () => {
    const kp = (q: string) => kokepunkt(kar(`50 mL ${q}`).ga(1).m)! - 273.15;
    expect(kp('50 % svovelsyre')).toBeGreaterThan(118); expect(kp('50 % svovelsyre')).toBeLessThan(130);
    expect(kp('70 % svovelsyre')).toBeGreaterThan(155); expect(kp('70 % svovelsyre')).toBeLessThan(172);
  });
  it('etanol og svovelsyre ved 170 °C gir eten før alkoholen har dampet bort', () => {
    const k = kar('10 mL etanol', '10 mL konsentrert svovelsyre').bad(170, 120); expect(k.ut.eten).toBeGreaterThan(1e-3);
  });
});
