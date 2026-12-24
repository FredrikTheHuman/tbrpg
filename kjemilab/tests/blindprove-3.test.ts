/** Regresjonstester for funnene i blindprøve 3: mat, brann, analyse og elektrokjemi. Hver gruppe feilet før rettelsen, og søsken av samme grunn er med. */
import { describe, expect, it } from 'vitest';
import { tolk } from '../src/chem/parse.ts';
import { variant } from '../src/lab/catalog.ts';
import type { Action } from '../src/lab/types.ts';
import { iKulor, kar, Kar } from './virkelig-hjelp.ts';
import { lagLab, type Lab } from './lab-hjelp.ts';

const tekster = (k: Kar) => k.ev.map((e) => e.tekst).join(' ');
const alt = (k: Kar) => k.ev.map((e) => `${e.navn ?? ''} ${e.tekst} ${e.forklaring ?? ''}`).join(' ');
/** Hold en flamme over innholdet i s sekunder, og la det brenne eller slokne. */
const tenn = (k: Kar, s: number, etter: number) => k.ga(s, { tent: true, stir: 0 }).ga(etter, { stir: 0 }, 0.2);
const brenner = (k: Kar) => k.m.visual(3, k.env).flamme !== null;
const TREG = 120_000;

describe('mat', () => {
  it('melk har pH 6,7 og er hvit, og syre får den til å skille seg', () => {
    const k = kar('2 dl melk').ga(3);
    expect(k.pH).toBeGreaterThan(6.5); expect(k.pH).toBeLessThan(6.8); expect(k.turb()).toBeGreaterThan(5);
    k.til('10 mL 1 M saltsyre').ga(60);
    expect(k.pH).toBeLessThan(5); expect(k.faste().some((s) => /kasein/.test(s))).toBe(true);
  }, TREG);
  it('tørrmelk løst i vann er som melk', () => {
    const k = kar('1 dl vann', '10 g tørrmelk').ga(60, { stir: 0.8 });
    expect(k.pH).toBeGreaterThan(6.2); expect(k.pH).toBeLessThan(7); expect(k.turb()).toBeGreaterThan(5);
  }, TREG);
  it('eggeplomme binder olje og eddik til majones, og uten eggeplomme skiller den seg', () => {
    const med = kar('2 ss matolje', '2 ss eddik', '17 mL eggeplomme').ga(12, { stir: 0.9 }).ga(60, { stir: 0 });
    const uten = kar('2 ss matolje', '2 ss eddik').ga(12, { stir: 0.9 }).ga(60, { stir: 0 });
    expect(med.har('emulsjon-egg')).toBe(true); expect(med.n('aq:emulgertfett')).toBeGreaterThan(0.5 * med.n('org:triolein'));
    expect(uten.har('emulsjon-egg')).toBe(false); expect(uten.n('aq:emulgertfett')).toBeLessThan(0.05 * uten.n('org:triolein'));
  }, TREG);
  it('en kald eggeplomme med eddik stivner ikke med det samme', () => {
    const k = kar('17 mL eggeplomme', '1 ts eddik').ga(30);
    expect(tekster(k)).not.toMatch(/stivner/);
  }, TREG);
  it('deig hever og blir svakt sur, og meldingen handler om deigen, ikke om hver del av melet', () => {
    const k = kar('100 g hvetemel', '60 mL vann 37 grader', '1 ts tørrgjær').ga(900, {}, 0.5);
    expect(k.pH).toBeGreaterThan(5); expect(k.pH).toBeLessThan(6.3);
    expect(k.ut.CO2 ?? 0).toBeGreaterThan(1e-4);
    expect(tekster(k)).not.toMatch(/albumin|gluten løses|proteinsalt/i);
  }, TREG);
  it('mye salt stopper gjæren, lite salt gjør ikke det', () => {
    const salt = kar('2 dl vann 30 grader', '90 g salt', '2 ss sukker', '1 ts tørrgjær').ga(900, {}, 0.5);
    const uten = kar('2 dl vann 30 grader', '2 ss sukker', '1 ts tørrgjær').ga(900, {}, 0.5);
    expect(salt.har('gjaer-salt')).toBe(true); expect(uten.har('gjaer-salt')).toBe(false);
    expect(salt.n('aq:etanol')).toBeLessThan(0.1 * uten.n('aq:etanol'));
  }, TREG);
  it('gelatin stivner i kjøleskapet, og fersk ananas hindrer det', () => {
    const lag = (...q: string[]) => { const k = kar('2 dl kokende vann', '4 gelatinplater').ga(60, { stir: 0.8 }).bad(30, 300, {}, 0.5); k.til(...q); return k.ga(300, {}, 0.5).bad(5, 1500, { stir: 0 }, 0.5); };
    const ren = lag(), fersk = lag('100 g fersk ananas');
    expect(ren.har('gelatin-stivner')).toBe(true); expect(ren.n('aq:gelatingel')).toBeGreaterThan(ren.n('aq:gelatin'));
    expect(fersk.har('gelatin-stivner')).toBe(false);
  }, TREG);
  it('spinat i sprit er grønn, og syre gjør den olivenbrun', () => {
    const k = kar('50 mL sprit', '10 g spinat').ga(600, {}, 0.5); k.m.state.solids = [];
    const foer = k.farge().hue; k.til('2 mL 1 M saltsyre').ga(300, {}, 0.5);
    expect(iKulor(foer, 80, 160)).toBe(true); expect(k.har('feofytin')).toBe(true); expect(k.farge().hue!).toBeLessThan(foer!);
  }, TREG);
  it('ouzo blir melkehvit med vann, og ren anisolje gjør det ikke', () => {
    const k = kar('2 ss ouzo').ga(5); expect(k.turb()).toBeLessThan(0.1);
    k.til('1 dl vann').ga(10); expect(k.har('anis-uklar')).toBe(true); expect(k.turb()).toBeGreaterThan(1);
    expect(kar('50 mL anisolje').ga(10).har('anis-uklar')).toBe(false);
  });
  it('salisylsprit er klar, og blir mørk fiolett med jern(III)klorid', () => {
    const k = kar('20 mL salisylsprit').ga(20); expect(k.g('salisylsyre')).toBe(0);
    k.til('5 dråper 0,1 M jern(III)klorid').ga(5); expect(iKulor(k.farge(1).hue, 260, 330)).toBe(true);
  });
  it.each([['benzosyre', 2], ['salisylsyre', 2], ['acetylsalisylsyre', 2]])('%s løses som molekyler i sprit og felles med vann', (syre, g) => {
    const k = kar(`${g} g ${syre}`, '15 mL etanol').ga(60, { stir: 1 }); expect(k.g(syre)).toBeLessThan(0.05 * g);
    k.til('150 mL vann').ga(120); expect(k.g(syre)).toBeGreaterThan(0.2 * g);
  });
});

describe('brann', () => {
  it('en haug med mel svir på overflaten, men brenner ikke videre', () => {
    const k = tenn(kar('1 ss hvetemel'), 3, 5);
    expect(k.har('svir')).toBe(true); expect(brenner(k)).toBe(false); expect(k.har('forbrenning-C')).toBe(false);
  });
  it('en spiseskje bensin brenner opp på omtrent ett minutt, rødsprit bruker lengre tid', () => {
    const tid = (q: string) => tenn(kar(q), 2, 0).til_((k) => !brenner(k), 400, { stir: 0 }, 0.25);
    const bensin = tid('1 ss rensebensin'), sprit = tid('1 ss rødsprit');
    expect(bensin).toBeGreaterThan(30); expect(bensin).toBeLessThan(150); expect(sprit).toBeGreaterThan(bensin); expect(sprit).toBeLessThan(300);
  }, TREG);
  it('svovel brenner sakte med blå flamme og holder på i flere minutter', () => {
    const k = tenn(kar('1 ts svovelblomme'), 8, 60);
    expect(brenner(k)).toBe(true); expect(k.g('S')).toBeGreaterThan(1); expect(k.ut.SO2 ?? 0).toBeGreaterThan(1e-3);
  }, TREG);
  it('vann i varm olje er en fare og ikke bare en blanding', () => {
    const k = kar('1 dl frityrolje').bad(190, 600, {}, 0.5).til('1 ss vann').ga(3);
    expect(k.har('vann-i-varm-olje')).toBe(true);
    expect(kar('1 dl frityrolje', '1 ss vann').ga(3).har('vann-i-varm-olje')).toBe(false);
  }, TREG);
});

describe('vask og garasje', () => {
  it.each([['ull', true], ['silke', true], ['bomull', false]])('klorin og %s: løses opp? %s', (fiber, loses) => {
    const k = kar('1 dl klorin', `1 g ${fiber}`).ga(1800, {}, 1);
    const igjen = k.m.state.solids.reduce((s, l) => s + l.mol * k.m.db.info(l.sub).M, 0);
    if (loses) expect(igjen).toBeLessThan(0.6); else expect(igjen).toBeGreaterThan(0.85);
  }, TREG);
  it('sement og vann gir pH over 12, blir varm og stivner', () => {
    const k = kar('100 g sement', '50 mL vann').ga(3600, {}, 1);
    expect(k.pH).toBeGreaterThan(12); expect(k.faste()).toContain('Ca3Si2O7_3H2O');
  }, TREG);
  it('en rusten spiker har rust på seg, og fosforsyre tar den bort', () => {
    expect(tolk('en rusten spiker').reagens?.sub).toBe('rustent_jern');
    const k = kar('en rusten spiker'), foer = k.g('FeOOH') + k.g('Fe(OH)3');
    expect(foer).toBeGreaterThan(0.02);
    k.til('50 mL 10 % fosforsyre').ga(900, {}, 0.5);
    expect(k.g('FeOOH') + k.g('Fe(OH)3')).toBeLessThan(0.6 * foer); expect(k.g('Fe')).toBeGreaterThan(2);
  }, TREG);
  it('eddik løser grønnspan til en blå løsning', () => {
    const k = kar('1 g grønnspan', '50 mL eddik').ga(300, { stir: 0.8 });
    expect(iKulor(k.farge().hue, 170, 230)).toBe(true); expect(k.pH).toBeGreaterThan(2);
  });
});

describe('analyse og preparater', () => {
  it('Nesslers reagens gir brunt bunnfall med ammoniakk og ingenting uten', () => {
    const q = ['10 mL 0,05 M kvikksølv(II)klorid', '10 mL 1 M kaliumjodid', '20 mL 2 M kaliumhydroksid'];
    const uten = kar(...q).ga(10), med = kar(...q, '1 mL 0,1 M ammoniakk').ga(10);
    expect(uten.faste()).toEqual([]); expect(med.faste()).toContain('Hg2ONH2I');
  });
  it('mannitol gjør borsyre mye surere, sukker gjør det nesten ikke', () => {
    const b = ['100 mL 0,1 M borsyre'], ren = kar(...b).ga(5).pH, man = kar(...b, '10 g mannitol').ga(30).pH, suk = kar(...b, '10 g sukker').ga(30).pH;
    expect(ren).toBeGreaterThan(4.9); expect(man).toBeLessThan(4); expect(suk).toBeGreaterThan(4.8);
  });
  it('biuretprøven er lys fiolett', () => {
    const k = kar('10 mL eggehvite', '20 mL 2 M natriumhydroksid', '10 dråper 0,1 M kobbersulfat').ga(30);
    expect(iKulor(k.farge(2).hue, 250, 330)).toBe(true); expect(k.farge(1).lyshet).toBeGreaterThan(0.4);
  });
  it('alun krystalliserer når den mettede løsningen kjøles, uten hvitt grums av hydroksid', () => {
    const k = kar('1 dl vann', '35 g alun').bad(75, 600, {}, 0.5);
    expect(k.g('Al(OH)3')).toBe(0); k.bad(5, 900, { stir: 0 }, 0.5);
    expect(k.faste()).toEqual(['KAl(SO4)2_12H2O']);
  }, TREG);
  it('aluminiumhydroksid felles likevel når det kommer base til', () => {
    const k = kar('50 mL 0,1 M aluminiumsulfat', '20 mL 1 M ammoniakk').ga(10); expect(k.g('Al(OH)3')).toBeGreaterThan(0.1);
  });
  it('aceton og benzaldehyd i lut gir gule krystaller av dibenzalaceton', () => {
    const k = kar('2 mL benzaldehyd', '0,7 mL aceton', '20 mL etanol', '20 mL 2 M natriumhydroksid').ga(900, { stir: 0.8 }, 0.5);
    expect(k.g('dibenzalaceton') + k.n('org:dibenzalaceton') * k.m.db.info('dibenzalaceton').M).toBeGreaterThan(0.8);
  }, TREG);
  it('ammoniumkarbonat i vann mister gass jevnt når det varmes, ikke alt på et par sekunder', () => {
    const k = kar('4,8 g ammoniumkarbonat', '1 dl vann').ga(60); let n = k.n('aq:CO3-2') + k.n('aq:HCO3-'), storst = 0;
    for (let s = 0; s < 400; s++) { k.bad(72, 1); const ny = k.n('aq:CO3-2') + k.n('aq:HCO3-'); storst = Math.max(storst, (n - ny) / n); n = ny; }
    expect(k.T).toBeGreaterThan(69); expect(storst).toBeLessThan(0.02); expect(k.pH).toBeGreaterThan(7.8); // før gikk 11 % på ett sekund, og pH falt til 7,2
  }, TREG);
  it('klorin oksiderer jern(II) til rustbrunt jern(III)hydroksid', () => {
    const k = kar('1 dl klorin', '1 ts jernvitriol').ga(120);
    expect(k.faste().some((s) => s === 'Fe(OH)3' || s === 'FeOOH')).toBe(true); expect(k.n('aq:Fe+2')).toBeLessThan(1e-4);
    expect(alt(k)).not.toMatch(/undefined|NaN/);
  });
});

const el = (l: Lab, id: string, sub: string, i: string, slot?: string) => { l.ta('elektrode', id, undefined, undefined, undefined, { state: { sub } }); l.gjor({ a: 'plasser', id, i, ...(slot ? { slot } : {}) } as Action); };
const led = (l: Lab, fra: string, til: string, polFra?: string) => l.gjor({ a: 'koble', fra, til, med: 'ledning', ...(polFra ? { polFra } : {}) } as Action);

describe('stoffer vannet spalter', () => {
  it('en «løsning» av aluminiumsulfid blir varm og gir hydrogensulfid, som når man har pulveret i vann', () => {
    const k = kar('100 mL 1 M aluminiumsulfid').ga(20); expect(k.T).toBeGreaterThan(40); expect(k.ut.H2S).toBeGreaterThan(0.2); expect(k.n('s:Al(OH)3')).toBeGreaterThan(0.19);
  }, TREG);
  it('for lite vann stopper reaksjonen, og temperaturen er et tall hele veien', () => {
    for (const [mL, g] of [[50, 1900], [2, 5]] as const) {
      const k = kar(`${mL} mL vann`, `${g} g aluminiumsulfid`), n0 = k.n('s:Al2S3'); let maks = 0;
      for (let t = 0; t < 30; t++) { k.ga(1); expect(k.T).toBeGreaterThan(0); maks = Math.max(maks, k.T); }
      expect(maks).toBeLessThan(400); expect(k.n('s:Al(OH)3')).toBeGreaterThan(0.01);
      // Al₂S₃ + 6H₂O → 2Al(OH)₃ + 3H₂S. Blir hydroksidet så varmt at det går over til oksid, kommer halvparten av vannet tilbake.
      expect(n0 - k.n('s:Al2S3')).toBeLessThan(mL / 18.015 / 3);
    }
  }, TREG);
});

describe('utstyr og strøm', () => {
  it('sølv i en jodidløsning med sølvjodid følger løselighetsproduktet', () => {
    // E = 0,059·lg([Ag⁺]høyre/[Ag⁺]venstre), Ksp: AgI 8,5e-17, AgBr 5,4e-13, AgCl 1,8e-10 (CRC)
    for (const [salt, E] of [['KI', 0.82], ['KBr', 0.6], ['KCl', 0.46]] as const) {
      const l = lagLab();
      l.ta('begerglass', 'a', -0.2, 0.1, [{ sub: salt, M: 0.1, mL: 50 }]); l.ta('begerglass', 'b', 0, 0.1, [{ sub: 'AgNO3', M: 0.1, mL: 50 }]);
      l.gjor({ a: 'tilsett', til: 'a', hva: { sub: 'AgNO3', M: 0.1, drops: 2 } }); l.gjor({ a: 'rør', id: 'a', s: 3 });
      el(l, 'e1', 'Ag', 'a'); el(l, 'e2', 'Ag', 'b'); l.gjor({ a: 'koble', fra: 'a', til: 'b', med: 'saltbro' });
      l.ta('multimeter', 'v', 0.4, 0.2, undefined, { state: { modus: 'V' } }); led(l, 'v', 'e2', '+'); led(l, 'v', 'e1', '-');
      for (const t of [20, 300]) { while (l.w.t < t) l.w.step(0.5); expect(Math.abs(parseFloat(l.w.reading('v')!.tekst.replace(',', '.')) - E), `${salt} ${t} s`).toBeLessThan(0.02); }
    }
  }, TREG);
  it('ved katoden i magnesiumsulfat felles hydroksid, og bare der', () => {
    const l = lagLab();
    l.ta('stativ', 's', 0); l.ta('klemme', 'k', 0.2); l.gjor({ a: 'plasser', id: 'k', i: 's' });
    l.ta('u-ror', 'ror', -0.4, 0.1, [{ sub: 'MgSO4_7H2O', M: 0.5, mL: 80 }]); l.gjor({ a: 'plasser', id: 'ror', i: 'k' });
    l.ta('stromforsyning', 'kilde', 0.4, 0, undefined, { state: { V: 12, pa: true } });
    el(l, 'e1', 'C', 'ror', 'venstre'); el(l, 'e2', 'C', 'ror', 'hoyre'); led(l, 'kilde', 'e1', '+'); led(l, 'kilde', 'e2', '-');
    while (l.w.t < 600) l.w.step(0.5);
    const o = l.w.krevBeholder('ror'), n = (arm: 'venstre' | 'hoyre') => l.w.armMix(o, arm).mol('s:Mg(OH)2');
    expect(n('hoyre')).toBeGreaterThan(1e-5); expect(n('venstre')).toBeLessThan(0.02 * n('hoyre'));
    expect(l.w.journal.linjer.some((q) => /katoden blir væsken hvit/.test(q.tekst))).toBe(true);
  }, TREG);
  it('en brennende fyrstikk over skåla tenner bensin, men ikke mel eller salt', () => {
    const prov = (sub: string, hva: object) => {
      const l = lagLab(); l.ta('inndampingsskal', 's', 0); l.gjor({ a: 'tilsett', til: 's', hva: { sub, ...hva } } as Action); l.ta('fyrstikk', 'f', 0.3); l.gjor({ a: 'tenn', id: 'f' });
      l.spill({ a: 'test', verktoy: 'f', i: 's' }, 60); return l.w.journal.linjer.map((q) => q.tekst).join(' ');
    };
    expect(prov('bensin', { mL: 15 })).toMatch(/tar fyr\./);
    for (const [sub, g] of [['hvetemel', 8], ['NaCl', 5]] as const) { const t = prov(sub, { g }); expect(t).toMatch(/brenner ikke av seg selv/); expect(t).not.toMatch(/inndampingsskåla, tar fyr/); }
  }, TREG);
  it('karbondioksid som helles over et telys, slokker det', () => {
    const l = lagLab();
    l.ta('begerglass', 'b', -0.3, 0, [{ sub: 'NaHCO3', g: 10 }], { storrelse: '250' }); l.ta('telys', 't', 0.2); l.ta('fyrstikk', 'f', 0.4); l.gjor({ a: 'tenn', id: 'f' }); l.gjor({ a: 'tenn', id: 't' });
    l.gjor({ a: 'tilsett', til: 'b', hva: { sub: 'etansyre', M: 1, mL: 50 } }); l.w.step(8);
    expect(l.w.krev('t').state.tent).toBe(true);
    l.spill({ a: 'hell', fra: 'b', til: 't' }, 60); expect(l.w.krev('t').state.tent).toBe(false);
  }, TREG);
  it('sink felles på jern, nikkel og kobber fra en nøytral sinksulfatløsning, og bare litt av strømmen går til hydrogen', () => {
    for (const sub of ['Fe', 'Ni', 'Cu']) {
      const l = lagLab(); l.ta('begerglass', 'b', 0, 0, [{ sub: 'ZnSO4', M: 1, mL: 200 }], { storrelse: '250' }); l.ta('stromforsyning', 'kilde', 0.4, 0, undefined, { state: { U: 6, Imaks: 0.3, pa: true } });
      el(l, 'e1', 'Zn', 'b'); el(l, 'e2', sub, 'b'); led(l, 'kilde', 'e1', '+'); led(l, 'kilde', 'e2', '-'); let Q = 0; for (let t = 0; t < 120; t++) { l.w.step(1); Q += Math.abs(l.w.krev('kilde').state.I); }
      expect(l.w.krev('e2').state.belegg?.Zn ?? 0, sub).toBeGreaterThan((0.8 * Q) / 2 / 96485);
    }
    // I syre er det nok H⁺ til at det kommer hydrogen på jernet i stedet.
    const l = lagLab(); l.ta('begerglass', 'b', 0, 0, [{ sub: 'H2SO4', M: 1, mL: 200 }, { sub: 'ZnSO4', g: 0.2 }], { storrelse: '250' }); l.ta('stromforsyning', 'kilde', 0.4, 0, undefined, { state: { U: 6, Imaks: 0.3, pa: true } });
    el(l, 'e1', 'C', 'b'); el(l, 'e2', 'Fe', 'b'); led(l, 'kilde', 'e1', '+'); led(l, 'kilde', 'e2', '-'); l.w.step(60); expect(l.w.krev('e2').state.belegg?.Zn ?? 0).toBeLessThan((0.1 * 0.3 * 60) / 2 / 96485);
  }, TREG);
  it('en kobberstrimmel er en elektrode, og det finnes et begerglass på en liter', () => {
    expect(variant('kobberstrimmel')).toMatchObject({ type: 'elektrode', state: { sub: 'Cu' } });
    const l = lagLab(); l.ta('begerglass', 'b', 0, 0, [{ sub: 'H2O', mL: 900 }], { storrelse: '1000' }); expect(l.mix('b').volume).toBeGreaterThan(890);
  });
});
