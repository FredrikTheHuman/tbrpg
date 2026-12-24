/** Regresjonstester for funnene i fagkontrollen av kjemi og stoffdata: hver av dem feilet før rettelsen. */
import { describe, expect, it, vi } from 'vitest';
import { Mixture } from '../src/chem/mixture.ts';
import { standardDb } from '../src/chem/db.ts';
import { damptrykk } from '../src/chem/engine.ts';
import { System } from '../src/chem/solver.ts';
import { tolk } from '../src/chem/parse.ts';
import { hexToLinear } from '../src/chem/spectra.ts';
import { artsnavn, fargenavn } from '../src/chem/tekst.ts';
import { grunnstoffer } from './egenskap-hjelp.ts';
import { iKulor, kar, Kar } from './virkelig-hjelp.ts';

const antall = (k: Kar, id: string) => k.ev.filter((e) => e.id === id).length;
const blank = (k: Kar) => k.farge(3).metning;
const ligninger = (k: Kar) => k.ev.map((e) => e.ligning ?? '').join('\n');

describe('protonmeldinger og fortynning av syre', () => {
  it('klorid og nitrat tar ikke opp protoner fra en sterk syre', () => {
    for (const q of [['20 mL 1 M natriumnitrat', '20 mL konsentrert saltsyre'], ['20 mL 1 M natriumklorid', '20 mL 6 M salpetersyre'], ['20 mL 1 M kaliumjodid', '5 mL 1 M saltsyre']]) expect(kar(...q).ga(5).har('noytralisasjon'), q.join()).toBe(false);
  });
  it('svovelsyre som fortynnes, er ikke en nøytralisasjon', () => {
    expect(kar('50 mL vann', '10 mL konsentrert svovelsyre').ga(5).har('noytralisasjon')).toBe(false);
    expect(kar('20 mL 0,1 M natriumsulfat', '20 mL 1 M svovelsyre').ga(5).har('noytralisasjon')).toBe(false);
  });
  it('vann helt i konsentrert syre gir advarsel, syre helt i vann gjør ikke det', () => {
    const feil = kar('20 mL konsentrert svovelsyre').ga(1).til('5 mL vann').ga(2), rett = kar('50 mL vann').ga(1).til('5 mL konsentrert svovelsyre').ga(2);
    expect(feil.har('fare:vann-i-syre')).toBe(true); expect(rett.har('fare:vann-i-syre')).toBe(false); expect(rett.har('fortynning:syre')).toBe(true);
  });
  it('eddiksyre og ammoniakk nøytraliseres fortsatt', () => {
    expect(kar('20 mL 0,1 M eddiksyre', '10 mL 0,1 M NaOH').ga(2).har('noytralisasjon')).toBe(true);
    expect(kar('20 mL 0,1 M ammoniakk', '10 mL 0,1 M saltsyre').ga(2).har('noytralisasjon')).toBe(true);
  });
  it.each([
    ['20 mL 1 M eddiksyre', '20 mL 0,5 M natriumhydrogenkarbonat', 'CH₃COOH(aq) + HCO₃⁻(aq) → CH₃COO⁻(aq) + CO₂(aq) + H₂O(l)'], ['20 mL 0,1 M eddiksyre', '20 mL 0,1 M ammoniakk', 'CH₃COOH(aq) + NH₃(aq) → CH₃COO⁻(aq) + NH₄⁺(aq)'],
    ['20 mL 0,1 M natriumkarbonat', '20 mL 0,1 M eddiksyre', 'CH₃COOH(aq) + CO₃²⁻(aq) → CH₃COO⁻(aq) + HCO₃⁻(aq)'], ['20 mL 0,1 M eddiksyre', '20 mL 0,1 M NaOH', 'CH₃COOH(aq) + OH⁻(aq) → CH₃COO⁻(aq) + H₂O(l)'],
  ])('%s og %s får ligningen for syra og basen som er der', (a, b, l) => { expect(kar(a, b).ga(2).lign('noytralisasjon')).toBe(l); });
  it('en indikator alene i lut er et fargeskifte, ikke en nøytralisasjon', () => {
    const k = kar('50 mL 0,1 M NaOH', '5 mL fenolftalein').ga(2);
    expect(k.har('noytralisasjon')).toBe(false); expect(iKulor(k.farge(1).hue, 300, 355)).toBe(true);
    expect(artsnavn('fenolftalein (fargeløs lakton)')).toBe('fenolftalein'); expect(artsnavn('kobber(II)-ion')).toBe('kobber(II)-ion'); expect(artsnavn('kobber(II)klorid (løst)')).toBe('kobber(II)klorid');
  });
});

describe('ligninger for baser i vann', () => {
  it.each([
    ['0,5 g natriumhydroksid', 'NaOH(s) → Na⁺(aq) + OH⁻(aq)'], ['0,02 g natriumhydroksid', 'NaOH(s) → Na⁺(aq) + OH⁻(aq)'], ['0,5 g kaliumhydroksid', 'KOH(s) → K⁺(aq) + OH⁻(aq)'],
    ['0,5 g litiumhydroksid', 'LiOH(s) → Li⁺(aq) + OH⁻(aq)'], ['0,2 g bariumhydroksid', 'Ba(OH)₂·8H₂O(s) → Ba²⁺(aq) + 2OH⁻(aq) + 8H₂O(l)'], ['0,1 g kalsiumhydroksid', 'Ca(OH)₂(s) → Ca²⁺(aq) + 2OH⁻(aq)'],
    ['0,2 g natriumoksid', 'Na₂O(s) + H₂O(l) → 2Na⁺(aq) + 2OH⁻(aq)'],
  ])('%s', (q, l) => {
    const a = kar('50 mL vann', q).ga(8), b = kar(q, '50 mL vann').ga(8);
    for (const k of [a, b]) { expect(ligninger(k).split('\n')).toContain(l); expect(k.har('noytralisasjon')).toBe(false); }
  });
});

describe('samme hendelse meldes ikke om og om igjen', () => {
  it('titrering med pauser melder nøytralisasjonen på nytt bare når mengden er fordoblet, og bunnfallet én gang', () => {
    const k = kar('50 mL 0,1 M saltsyre', '3 dråper fenolftalein');
    for (let i = 0; i < 12; i++) k.til('5 mL 0,1 M NaOH').ga(25);
    expect(antall(k, 'noytralisasjon')).toBeLessThan(3);
    const f = kar('50 mL 0,1 M kobbersulfat'); for (let i = 0; i < 10; i++) f.til('2 mL 0,1 M NaOH').ga(25);
    expect(antall(f, 'felling:Cu(OH)2')).toBeLessThan(2);
  });
  it('ammoniakk som drives ut av porsjoner med lut, lukter én gang', () => {
    const k = kar('20 mL 4 M ammoniumklorid'); for (let i = 0; i < 8; i++) k.til('1 mL 5 M NaOH').ga(40); expect(k.ev.filter((e) => e.kind === 'lukt').length).toBe(1);
  });
  it('kobber i salpetersyre melder hver gass høyst to ganger', () => {
    const k = kar('20 mL 6 M salpetersyre', '1 g kobberspon').ga(200);
    for (const id of ['gass:NO', 'NO-O2', 'gass:CO2', 'Cu-HNO3-fort']) expect(antall(k, id), id).toBeLessThan(3);
  });
});

describe('reagenser', () => {
  it('ingen tilsetning gir NaN, heller ikke null, tomt og langt over metning', () => {
    for (const s of ['HCl', 'NaCl', 'Cl2', 'Br2', 'CO2', 'etanol', 'I2', 'AgCl', 'stivelse', '2-metylpropan', 'Ca(OH)2']) for (const M of [0, 1e-9, 1, 18]) for (const mL of [0, 1e-4, 1000]) {
      const m = new Mixture(); m.add({ sub: s, M, mL });
      expect(Number.isFinite(m.totalmasse()) && Number.isFinite(m.state.T), `${s} ${M} M ${mL} mL`).toBe(true);
    }
  });
  it('en løsning kan ikke holde mer enn det som er løselig', () => {
    const m = new Mixture(); m.add({ sub: 'NaCl', M: 18, mL: 100 });
    expect(m.conc('aq:Na+')).toBeLessThan(6.5); expect(m.mol('s:NaCl')).toBeGreaterThan(0.5);
    const b = new Mixture(); b.add({ sub: '2-metylpropan', M: 18, mL: 100 }); expect(b.conc('aq:2-metylpropan')).toBeLessThan(0.02);
  });
  it('jodløsning 0,01 M på flaske blir klar når den får kaliumjodid', () => {
    const m = new Mixture(); m.add({ sub: 'I2', M: 0.01, mL: 220 }); m.add({ sub: 'KI', mol: 0.0066, form: 'pulver' });
    for (let k = 0; k < 40; k++) m.step(0.5, { stir: 0, capacity: 0.25, opening: 1, surface: 20 });
    expect(m.mol('s:I2')).toBeLessThan(2e-5); expect(m.mol('aq:I2')).toBeGreaterThan(0.00215);
  });
  it('fett forsåpes på et kvarter i varm lut med etanol, og en usynlig fettrest får ikke såpa til å koke', () => {
    const m = new Mixture(); m.add({ sub: 'olivenolje', g: 10 }); m.add({ sub: 'etanol', pst: 96, mL: 10 }); m.add({ sub: 'NaOH', M: 5, mL: 10 });
    const f0 = m.mol('org:triolein'), fett = () => (m.mol('org:triolein') + m.mol('aq:emulgertfett')) / f0, miljo = { Tamb: 348, UA: 2, Cves: 80, stir: 0.8, capacity: 0.33, opening: 3, surface: 20 }; let p = 0; const id = new Set<string>();
    for (let k = 0; k < 1800; k++) { for (const e of m.step(0.5, miljo).events) id.add(e.id); if (k === 360) expect(fett()).toBeGreaterThan(0.1); // såpa fordeler noe av fettet som dråper i vannet, og det er heller ikke forsåpet ennå
      if (k > 600) p = Math.max(p, damptrykk(m, m.state.T).filter((q) => q.gass === 'etanol').reduce((q, r) => q + r.p, 0)); }
    expect(fett()).toBeLessThan(0.05); expect(p).toBeLessThan(0.45); expect(id.has('koking')).toBe(false);
  });
  it('hydrogenperoksid og tiosulfat ender ikke som sterk lut', () => {
    const m = new Mixture(); m.add({ sub: 'H2O2', M: 0.8, mL: 300 }); m.add({ sub: 'H2SO4', M: 0.5, mL: 5 }); m.add({ sub: 'Na2S2O3', M: 1, mL: 40 });
    for (let k = 0; k < 400; k++) m.step(0.5, { stir: 0.8, capacity: 0.6, opening: 40, surface: 60 });
    expect(m.pH!).toBeLessThan(9); expect(m.mol('aq:SO4-2')).toBeGreaterThan(0.004);
  });
  it('et rent amin blandes med litt vann uten å bli iskaldt', () => {
    for (const sub of ['etylamin', 'dietylamin']) for (const mL of [0.1, 7, 50]) { const m = new Mixture(); m.add({ sub, mL: 100 }); const T0 = m.state.T; m.add({ sub: 'H2O', mL }); expect(m.state.T - T0, `${sub} + ${mL} mL`).toBeGreaterThan(-1); expect(m.state.T - T0).toBeLessThan(60); expect(m.pH ?? 13).toBeLessThan(15); }
  });
  it('en stivelsesløsning er kokt på forhånd og er klar', () => { const m = new Mixture(); m.add({ sub: 'stivelse', M: 0.03, mL: 20 }); expect(m.mol('aq:stivelse')).toBeCloseTo(6e-4, 7); });
  it('maursyre uten styrke er handelsvaren, og 1,2-dikloretan finnes', () => {
    expect(tolk('10 mL maursyre').reagens).toMatchObject({ sub: 'metansyre', M: 23.4 }); expect(tolk('10 mL fortynnet maursyre').reagens!.M).toBe(1);
    expect(tolk('10 mL 1,2-dikloretan').reagens).toMatchObject({ sub: '1,2-dikloretan', mL: 10 });
    const k = kar('10 mL 1,2-dikloretan', '20 mL vann').ga(5); expect(k.m.Vo * 1000).toBeGreaterThan(9); expect(k.m.tetthetOrg()).toBeGreaterThan(1.2);
  });
});

describe('fargenavn', () => {
  const navn = (h: string) => fargenavn(hexToLinear(h)).navn;
  it('mørk jod og permanganat', () => { expect(navn('#3a1b8a')).toBe('mørk blåfiolett'); expect(navn('#2f2a3a')).toBe('gråsvart'); expect(navn('#050505')).toBe('svart'); });
  it('krystallfiolett er blåfiolett', () => { expect(navn('#5d36ff')).toBe('blåfiolett'); expect(navn('#3355ff')).toBe('blå'); });
});

describe('meldinger om bunnfall', () => {
  it('sølvklorid i jodid går over til sølvjodid', () => { expect(ligninger(kar('20 mL 0,1 M sølvnitrat', '20 mL 0,1 M natriumklorid').ga(3).til('20 mL 0,5 M kaliumjodid').ga(20))).toContain('AgCl(s) + I⁻(aq) → AgI(s) + Cl⁻(aq)'); });
  it('bare hovedbunnfallet meldes, ikke spor av hydroksid og oksid', () => {
    const ag = kar('20 mL 0,1 M sølvnitrat', '20 mL 0,1 M natriumkarbonat').ga(5), zn = kar('20 mL 0,1 M sinksulfat', '20 mL 0,1 M natriumkarbonat').ga(5);
    expect(ag.har('felling:Ag2CO3')).toBe(true); expect(ag.har('felling:Ag2O')).toBe(false); expect(zn.har('felling:Zn(OH)2')).toBe(false);
  });
  it('kobolt(II)hydroksid er blått når det felles', () => { expect(kar('20 mL 0,1 M koboltklorid', '20 mL 0,1 M NaOH').ga(3).ev.find((e) => e.id === 'felling:Co(OH)2')?.tekst).toContain('blått'); });
  it('kobber–EDTA skrives med hevet ladning', () => { const l = ligninger(kar('20 mL 0,1 M kobbersulfat', '20 mL 0,2 M EDTA').ga(5)); expect(l).toContain('Cu(EDTA)²⁻'); expect(l).not.toContain('EDTA-2'); });
  it('hydrogenperoksid og bromid i nøytral løsning melder ikke brom', () => { expect(kar('20 mL 3 % hydrogenperoksid', '20 mL 0,1 M natriumbromid').ga(20).ev.some((e) => /brom/.test(e.tekst) && e.id.startsWith('redoks'))).toBe(false); });
});

describe('aluminiumsfolie', () => {
  it('leses som folie, med arealet til en 15 µm tykk folie', () => {
    const r = tolk('1 g aluminiumsfolie').reagens!; expect(r.form).toBe('folie');
    const m = new Mixture(); m.add(r); expect(m.areal('Al')).toBeGreaterThan(350); expect(m.areal('Al')).toBeLessThan(600);
  });
  it('bobler kraftig i lut og blir borte i kobberklorid på et par minutter', () => {
    const lut = kar('50 mL 1 M NaOH', '1 g aluminiumsfolie').ga(150); expect(lut.ut.H2).toBeGreaterThan(5e-3); expect(lut.T).toBeGreaterThan(24);
    expect(kar('50 mL 0,5 M kobber(II)klorid', '0,2 g aluminiumsfolie').ga(150).g('Al')).toBeLessThan(0.02);
  });
  it('er nesten uendret i kobbersulfat uten klorid', () => { expect(kar('50 mL 0,5 M kobbersulfat', '0,2 g aluminiumsfolie').ga(150).g('Al')).toBeGreaterThan(0.17); });
});

describe('kobbersulfat med og uten krystallvann', () => {
  it('vann på vannfritt kobbersulfat gir ikke melding om avvanning', () => { const k = kar('5 g vannfritt kobbersulfat').ga(1).til('1 mL vann').ga(60); expect(k.har('avvanning-CuSO4')).toBe(false); expect(k.g('CuSO4_5H2O')).toBeGreaterThan(1); });
  it('blåstein blir hvit og blir liggende i konsentrert svovelsyre', () => {
    const k = kar('20 mL konsentrert svovelsyre', '2 g kobbersulfat').ga(300); expect(k.g('CuSO4')).toBeGreaterThan(1); expect(k.g('CuSO4_5H2O')).toBeLessThan(0.1); expect(blank(k)).toBeLessThan(0.03);
  });
});

describe('karbonat i svovelsyre får et gipslag', () => {
  it('en marmorbit stopper nesten opp, mens den løser seg i saltsyre', () => {
    const s = kar('50 mL 1 M svovelsyre', '2 g marmor').ga(300), h = kar('50 mL 1 M saltsyre', '2 g marmor').ga(300);
    expect(s.g('CaCO3')).toBeGreaterThan(1.6); expect(s.har('lag:CaCO3')).toBe(true); expect(s.ut.CO2).toBeGreaterThan(3e-4);
    expect(h.g('CaCO3')).toBeLessThan(1); expect(h.har('lag:CaCO3')).toBe(false);
  });
  it('fint pulver reagerer ferdig', () => { expect(kar('50 mL 1 M svovelsyre', '2 g kalsiumkarbonatpulver').ga(300).g('CaCO3')).toBeLessThan(0.2); });
});

describe('hydratiserte klorider i konsentrert saltsyre', () => {
  it('mangan(II)klorid krystalliserer ikke av brunstein og saltsyre', () => { const k = kar('20 mL konsentrert saltsyre', '1 g mangan(IV)oksid').bad(70, 200); expect(k.g('MnCl2_4H2O')).toBe(0); expect(k.c('aq:Mn+2')).toBeGreaterThan(0.2); });
  it('kalsiumklorid blir i løsning, mens natrium- og bariumklorid felles', () => {
    expect(kar('20 mL 6 M kalsiumklorid', '20 mL konsentrert saltsyre').ga(20).faste()).not.toContain('CaCl2_6H2O');
    expect(kar('20 mL 5 M natriumklorid', '20 mL konsentrert saltsyre').ga(20).g('NaCl')).toBeGreaterThan(2);
    expect(kar('20 mL 1 M bariumklorid', '20 mL konsentrert saltsyre').ga(20).g('BaCl2_2H2O')).toBeGreaterThan(3);
  });
});

describe('kobber(II) og tiosulfat', () => {
  it('gir et fargeløst kobber(I)-kompleks, ikke kobbermetall', () => {
    const k = kar('20 mL 0,1 M kobbersulfat', '20 mL 0,4 M natriumtiosulfat').ga(120);
    expect(blank(k)).toBeLessThan(0.03); expect(k.g('Cu')).toBeLessThan(1e-4); expect(k.g('Cu2O')).toBeLessThan(1e-3); expect(k.ev.filter((e) => e.kind === 'reaksjon' && /tiosulfat/.test(e.id)).length).toBeLessThan(3);
  });
  it('feller svart kobber(I)sulfid når den varmes', () => { expect(kar('20 mL 0,1 M kobbersulfat', '20 mL 0,4 M natriumtiosulfat').bad(90, 240).g('Cu2S')).toBeGreaterThan(0.01); });
});

describe('oksidasjon med hydrogenperoksid', () => {
  it('mangan(II)hydroksid blir brunsvart med en gang', () => { const k = kar('20 mL 0,1 M mangan(II)sulfat', '10 mL 1 M NaOH').ga(1).til('5 mL 3 % hydrogenperoksid').ga(5); expect(k.g('MnO2')).toBeGreaterThan(0.12); expect(k.har('Mn(OH)2-H2O2')).toBe(true); });
  it('kromat(III) blir gult på et par minutter ved 70 °C', () => { const k = kar('20 mL 0,1 M krom(III)klorid', '10 mL 2 M NaOH', '5 mL 10 % hydrogenperoksid').bad(70, 150); expect(k.n('aq:CrO4-2')).toBeGreaterThan(1.5e-3); expect(iKulor(k.farge(3).hue, 40, 62)).toBe(true); });
});

describe('advarsler om hydrogenperoksid', () => {
  it('3 % gir ingen advarsel om etsing og bruser jevnt, 30 % gjør begge deler kraftig', () => {
    const svak = kar('20 mL 3 % hydrogenperoksid', '0,2 g brunstein').ga(5), sterk = kar('20 mL 30 % hydrogenperoksid', '0,2 g brunstein').ga(5);
    expect(svak.har('H2O2-MnO2:fare')).toBe(false); expect(svak.ev.find((e) => e.id === 'H2O2-MnO2')?.tekst).not.toContain('voldsomt'); expect(sterk.har('H2O2-MnO2:fare')).toBe(true);
  });
});

describe('brom i vann', () => {
  it('bromvann er surt av hydrolysen', () => { const m = new Mixture(); m.add({ sub: 'Br2', M: 0.01, mL: 20 }); expect(m.pH).toBeGreaterThan(3.2); expect(m.pH).toBeLessThan(3.8); });
  it('avfarges av lut og kommer tilbake med syre', () => {
    const k = kar('10 mL 0,01 M bromvann', '2 mL 1 M NaOH').ga(10); expect(blank(k)).toBeLessThan(0.1); expect(k.n('aq:BrO-')).toBeGreaterThan(3e-5);
    k.til('3 mL 1 M svovelsyre').ga(5); expect(k.har('brom-tilbake')).toBe(true); expect(k.c('aq:Br2')).toBeGreaterThan(2e-3);
  });
});

describe('nye ioner og stoffer', () => {
  it('gull løses i kongevann til gult tetrakloroaurat, men ikke i syrene hver for seg', () => {
    const k = kar('20 mL kongevann', '0,2 g gull').ga(600); expect(k.g('Au')).toBeLessThan(0.1); expect(k.n('aq:AuCl4-')).toBeGreaterThan(4e-4); expect(iKulor(k.farge(3).hue, 40, 62)).toBe(true);
    for (const s of ['konsentrert saltsyre', 'konsentrert salpetersyre']) expect(kar(`20 mL ${s}`, '0,2 g gull').ga(100).g('Au')).toBeCloseTo(0.2, 4);
  });
  it('svovel i varm lut gir gul polysulfid, som felles igjen av syre', () => {
    const k = kar('20 mL 5 M NaOH', '1 g svovelpulver').bad(95, 400); expect(k.c('aq:S5-2')).toBeGreaterThan(1e-3); expect(iKulor(k.farge(3).hue, 25, 62)).toBe(true);
    const n = k.g('S'); k.til('30 mL 4 M saltsyre').ga(20); expect(k.g('S')).toBeGreaterThan(n); expect(k.c('aq:S5-2')).toBeLessThan(1e-4);
  });
  it('kobber i konsentrert salpetersyre er grønt av nitrogendioksid og blått når det er fortynnet', () => {
    const k = kar('20 mL konsentrert salpetersyre', '1 g kobberspon').ga(40); expect(iKulor(k.farge(1).hue, 60, 165)).toBe(true);
    k.ga(300).til('60 mL vann').ga(60); expect(iKulor(k.farge(1).hue, 185, 215)).toBe(true);
  });
  it('kvikksølv(II) og tinn(II) går via hvitt kvikksølv(I)klorid til grått kvikksølv', () => {
    const k = kar('20 mL 0,1 M kvikksølv(II)klorid', '5 mL 0,1 M tinn(II)klorid').ga(10); expect(k.g('Hg2Cl2')).toBeGreaterThan(0.1); expect(k.g('Hg')).toBeLessThan(0.02);
    k.til('30 mL 0,1 M tinn(II)klorid').ga(60); expect(k.g('Hg')).toBeGreaterThan(0.2);
  });
  it('sinksulfat og kaliumkromat gir gult basisk sinkkromat', () => { const k = kar('20 mL 0,1 M sinksulfat', '20 mL 0,1 M kaliumkromat').ga(20); expect(k.g('KZn2(CrO4)2OH_H2O')).toBeGreaterThan(0.1); expect(k.har('felling:Zn(OH)2')).toBe(false); });
  it('kobbersulfat og kaliumkromat gir ett brunt bunnfall, uten blått hydroksid ved siden av', () => { const k = kar('20 mL 0,1 M kobbersulfat', '20 mL 0,1 M kaliumkromat').ga(20); expect(k.g('Cu(OH)2')).toBeLessThan(1e-3); expect(k.ev.filter((e) => e.kind === 'felling').map((e) => e.id)).toEqual(['felling:Cu3CrO4(OH)4']); });
  it('glukose brunes av varm lut, men ikke av kald, og sukrose gjør det ikke', () => {
    const varm = kar('20 mL 2 M NaOH', '1 g glukose').bad(90, 400), kald = kar('20 mL 2 M NaOH', '1 g glukose').ga(400), suk = kar('20 mL 2 M NaOH', '1 g sukrose').bad(90, 400);
    expect(varm.har('glukose-lut')).toBe(true); expect(iKulor(varm.farge(0.5).hue, 0, 45)).toBe(true); expect(blank(kald)).toBeLessThan(0.02); expect(blank(suk)).toBeLessThan(0.02);
  });
  it('xantoprotein: protein blir gult av konsentrert, men ikke av fortynnet salpetersyre', () => {
    const p = (s: string) => kar('20 mL vann', '1 g protein').bad(80, 60).til(`30 mL ${s} salpetersyre`).ga(90);
    expect(p('konsentrert').har('xantoprotein')).toBe(true); expect(p('1 M').g('xantoprotein')).toBeLessThan(1e-3);
  });
  it('rødkål gir fra seg farge når den kokes, og 50 g i 100 mL blir som rødkålsaft', () => {
    const kald = kar('100 mL vann', '50 g rødkål').ga(60), varm = kar('100 mL vann', '50 g rødkål').bad(97, 500, {}, 0.25), saft = new Mixture(); saft.add({ sub: 'rodkalsaft', mL: 100 });
    const c = (m: Mixture) => m.mol('aq:antocyanin-') / m.Vp;
    expect(c(kald.m)).toBeLessThan(0.1 * c(saft)); expect(c(varm.m) / c(saft)).toBeGreaterThan(0.7); expect(c(varm.m) / c(saft)).toBeLessThan(1.15); expect(iKulor(varm.farge(1).hue, 260, 340), `${varm.farge(1).hue}`).toBe(true);
  });
  it('kobolt(II)klorid i vann blir blått av mye aceton, ikke av like mye etanol', () => {
    expect(iKulor(kar('20 mL 0,1 M koboltklorid', '80 mL aceton').ga(5).farge(3).hue, 195, 250)).toBe(true); expect(iKulor(kar('50 mL 0,1 M koboltklorid', '50 mL aceton').ga(5).farge(3).hue, 300, 10)).toBe(true);
    expect(iKulor(kar('20 mL 0,1 M koboltklorid', '80 mL etanol').ga(5).farge(3).hue, 300, 10)).toBe(true);
  });
  it('natrium reagerer med etanol også når den er blandet med heptan', () => { const k = kar('20 mL etanol', '20 mL heptan', '0,2 g natrium').ga(30); expect(k.ut.H2).toBeGreaterThan(1e-4); expect(k.har('Na-etanol')).toBe(true); });
});

describe('stoffdata', () => {
  const lost = (vaeske: string, stoff: string, ref: string) => kar(`50 mL ${vaeske}`, stoff).ga(120).c(ref);
  it('koksalt og blåstein er nesten uløselige i aceton og etanol, koboltklorid er løselig i aceton', () => {
    expect(lost('aceton', '1 g natriumklorid', 'aq:Na+')).toBeLessThan(1e-4); expect(lost('etanol', '2 g kobbersulfat', 'aq:Cu+2')).toBeLessThan(1e-3); expect(kar('50 mL aceton', '1 g koboltklorid').ga(200).g('CoCl2_6H2O')).toBeLessThan(0.1);
  });
  it('natriumtiosulfat smelter ved 48 °C', () => { const k = kar('20 g natriumtiosulfat').bad(60, 600); expect(k.har('smelting:Na2S2O3_5H2O')).toBe(true); });
  it('kobber(II)klorid 0,5 mol/L er blågrønn, 0,1 er blå og 2 er grønn', () => {
    const h = (M: number) => { const m = new Mixture(); m.add({ sub: 'CuCl2_2H2O', M, mL: 100 }); const k = kar(); k.m = m; return k.farge(5).hue; };
    expect(iKulor(h(0.5), 160, 190)).toBe(true); expect(iKulor(h(0.1), 180, 200)).toBe(true); expect(iKulor(h(2), 130, 158)).toBe(true);
  });
});

describe('regningen', () => {
  const db = standardDb();
  it('likevekten finnes også når startgjetningen gir e¹⁰⁰ mol av et kompleks med seks metallioner', () => {
    const T: Record<string, number> = { 'H+': -0.001192382, 'Bi+3': 0.000477653, 'F-': 0.000519308, 'Fe+3': 0.001377072, 'Li+': 0.000519308, 'NH4+': 0.001457317, 'SO4-2': 0.002914633, 'Fe+2': 5.3e-8, 'Cu+2': 2.6e-8, 'Cu+': 1.0e-8, 'I-': 9.4e-9, 'CO3-2': 5.6e-10 };
    const sys = new System(db, Object.keys(T)), L = sys.ny();
    expect(sys.los(Float64Array.from(Object.values(T)), 0.0200767, 1.109333, 303.43, L)).toBe(true); expect(L.aw).toBeGreaterThan(0.98);
  });
  it('vannets ioneprodukt følger temperaturen i fartsuttrykkene: krystallfiolett avfarges ca. 4,5 ganger så fort ved 39 °C som ved 20 °C', () => {
    const k1 = (C: number) => { const k = kar('25 mL 0,00002 M krystallfiolett', '25 mL 0,1 M NaOH').bad(C, 60), a = k.c('aq:krystallfiolett+'); return Math.log(a / k.bad(C, 60).c('aq:krystallfiolett+')) / 60; };
    const f = k1(39) / k1(20); expect(f).toBeGreaterThan(3.7); expect(f).toBeLessThan(5.2);
  });
});

describe('tørking', () => {
  it.each(['saltsyre', 'hydrogensulfid', 'eddiksyre', 'bromvann', 'aluminiumklorid', 'jodløsning'])('litt %s på bariumsulfat tørker uten at det oppstår stoff', (q) => {
    const k = kar('0,6 g bariumsulfat', `0,1 mL 0,0001 M ${q}`), inn = grunnstoffer(k.m), los = vi.spyOn(System.prototype, 'los'); k.ga(1800, { UA: 0.3, Cves: 40, capacity: 0.25 }, 0.2);
    for (const [e, n] of grunnstoffer(k.m, k.ut)) expect(Math.abs(n - (inn.get(e) ?? 0)), `${e}: ${inn.get(e)} -> ${n}`).toBeLessThan(1e-6 * n + 1e-10);
    expect(k.m.state.water * 18).toBeLessThan(1e-3); expect(k.har('lukt:HCl')).toBe(false);
    const kall = los.mock.calls.length; los.mockRestore(); expect(kall, 'løste likevekter på 9000 steg').toBeLessThan(150_000);
  });
});

describe('jod, jodid og klor', () => {
  it('nøytral kaliumjodid holder seg fargeløs i lufta, sur gulner langsomt', () => {
    const jod = (k: Kar) => k.ga(1800, { stir: 0 }, 0.5).c('aq:I2') + k.c('aq:I3-');
    const n = kar('50 mL 4 M kaliumjodid'); expect(jod(n)).toBeLessThan(1e-7); expect(n.pH).toBeLessThan(7.5); expect(jod(kar('50 mL 0,1 M kaliumjodid', '5 mL 1 M svovelsyre'))).toBeGreaterThan(1e-6);
  });
  it('nyfelt brunstein forsvinner på et halvt minutt i surt jodid (Winkler)', () => {
    const k = new Kar([], { stir: 1 }); k.m.add({ sub: 'H2O', mL: 140 }); k.m.add({ sub: 'KI', g: 0.5 }); k.m.add({ sub: 'MnSO4_H2O', g: 0.34 }); k.ga(20).m.add({ sub: 'NaOH', M: 8, mL: 1 });
    expect(k.ga(60).n('s:MnO2')).toBeGreaterThan(5e-5); k.m.add({ sub: 'H2SO4', M: 5, mL: 3 }); expect(k.ga(30).n('s:MnO2')).toBeLessThan(1e-6);
  });
  it('jod stopper amylasen: en dråpe prøve i jodløsning er fortsatt svart etter ti minutter', () => {
    const r = kar(); for (const [sub, mL] of [['stivelseslosning', 5], ['buffer-7', 1], ['amylaselosning', 2]] as const) r.m.add({ sub, mL });
    const g = kar(); g.m.add({ sub: 'jodlosning', mL: 0.1 }); g.m.merge(r.ga(20).m.takeVolume(0.05)); const f = g.ga(600, { surface: 1, capacity: 0.02 }).farge(0.3); expect(f.lyshet, f.hex).toBeLessThan(0.15);
  });
  it('litt sølvklorid i dagslys mørkner, men lukter ikke klor', () => {
    const k = new Kar(['2 mL 0,09 M natriumklorid', '0,1 mL 0,1 M sølvnitrat'], { capacity: 0.025, opening: 1.8, surface: 1.8, lys: 3, stir: 0 }).ga(4500, {}, 0.5); expect(k.har('lys-AgCl')).toBe(true); expect(k.har('lukt:Cl2')).toBe(false);
  });
});
