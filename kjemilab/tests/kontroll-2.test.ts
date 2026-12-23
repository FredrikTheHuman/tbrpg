/** Regresjonstester fra faglig kontroll av redoks, kinetikk, organisk, forbrenning og spalting. Hver test er en feil som faktisk fantes. */
import { describe, expect, it } from 'vitest';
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
