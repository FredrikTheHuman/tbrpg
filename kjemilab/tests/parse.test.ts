/** Fri tekst → Reagens. Hver linje er noe en elev faktisk kan komme til å skrive. */
import { describe, expect, it } from 'vitest';
import { lagReagens, maksKonsentrasjon, mengdetyper, standardmengder, stoffmengde, tall, tolk, tolkFlere, vurderKonsentrasjon } from '../src/chem/parse.ts';
import { avstand, normaliser, sok } from '../src/chem/search.ts';
import { substance } from '../src/chem/registry.ts';
import type { Reagens } from '../src/chem/types.ts';

type Rad = [tekst: string, reagens: Partial<Reagens>, tolkning?: string | RegExp];
const kjor = (rader: Rad[]) => it.each(rader)('%s', (q, r, t) => {
  const x = tolk(q);
  expect(x.feil).toBeUndefined();
  for (const [k, v] of Object.entries(r)) {
    const f = x.reagens![k as keyof Reagens];
    if (typeof v === 'number') expect(f as number, k).toBeCloseTo(v, v < 0.05 ? 5 : v < 5 ? 2 : 1); else expect(f, k).toBe(v);
  }
  if (typeof t === 'string') expect(x.tolkning).toBe(t); else if (t) expect(x.tolkning).toMatch(t);
});

describe('løsninger', () => kjor([
  ['50 mL 0,1 M saltsyre', { sub: 'HCl', mL: 50, M: 0.1 }, '50 mL saltsyre, 0,10 mol/L'],
  ['0,1 mol/L NaOH 25ml', { sub: 'NaOH', mL: 25, M: 0.1 }, '25 mL natriumhydroksidløsning, 0,10 mol/L'],
  ['kobber(II)sulfat 1 mol/dm3 100 cm3', { sub: 'CuSO4_5H2O', mL: 100, M: 1 }, '100 mL kobber(II)sulfatløsning, 1,0 mol/L'],
  ['50 ml kobbersulfat 0,5 M', { sub: 'CuSO4_5H2O', mL: 50, M: 0.5 }],
  ['jern III klorid 0,1M 20mL', { sub: 'FeCl3_6H2O', mL: 20, M: 0.1 }, '20 mL jern(III)kloridløsning, 0,10 mol/L'],
  ['hcl 2M 100ml', { sub: 'HCl', mL: 100, M: 2 }],
  ['0,1M100mL HCl', { sub: 'HCl', mL: 100, M: 0.1 }],
  ['1-molar saltsyre 10 mL', { sub: 'HCl', mL: 10, M: 1 }],
  ['sølvnitrat 0.1 molar 5 ml', { sub: 'AgNO3', mL: 5, M: 0.1 }],
  ['hno3 1m 20 ml', { sub: 'HNO3', mL: 20, M: 1 }],
  ['0,02 mol·L−1 KMnO4 25 mL', { sub: 'KMnO4', mL: 25, M: 0.02 }],
  ['kaliumpermanganat 1,0·10⁻³ mol/L 50 mL', { sub: 'KMnO4', mL: 50, M: 0.001 }],
  ['kaliumpermanganat 1e-3 M 50 mL', { sub: 'KMnO4', M: 0.001 }],
  ['50 cm³ svovelsyre 0,5 mol/dm³', { sub: 'H2SO4', mL: 50, M: 0.5 }],
  ['0,2 l 0,1 M HCl', { sub: 'HCl', mL: 200, M: 0.1 }],
  ['natriumhydroksidløsning 1 M 50 mL', { sub: 'NaOH', mL: 50, M: 1 }],
  ['lut 1 M 20 mL', { sub: 'NaOH', mL: 20, M: 1 }],
  ['20 mL HCl(aq) 0,5 M', { sub: 'HCl', mL: 20, M: 0.5 }],
  ['oksalsyre 0,05 M 25 mL', { sub: 'oksalsyre_2H2O', mL: 25, M: 0.05 }, '25 mL oksalsyreløsning, 0,050 mol/L'],
  ['0,01 M EDTA-løsning 50 mL', { sub: 'Na2H2EDTA_2H2O', mL: 50, M: 0.01 }, '50 mL EDTA-løsning, 0,010 mol/L'],
  ['rødt blodlutsalt 0,1 M 5 mL', { sub: 'K3[Fe(CN)6]', mL: 5, M: 0.1 }],
  ['0,25 mol/L CuSO4 · 5H2O 50 mL', { sub: 'CuSO4_5H2O', mL: 50, M: 0.25 }],
  ['100 mmol/L natriumklorid 10 mL', { sub: 'NaCl', M: 0.1 }],
  ['9 g/L natriumklorid 100 mL', { sub: 'NaCl', M: 0.154, mL: 100 }],
  ['0,1 mM metylenblått 50 mL', { sub: 'metylenblatt_pulver', M: 0.0001 }],
  ['eddiksyre 0,1 M 50 mL', { sub: 'etansyre', M: 0.1, mL: 50 }, '50 mL eddiksyre, 0,10 mol/L'],
  ['ammoniakk 2 M 20 mL', { sub: 'NH3', M: 2, mL: 20 }, '20 mL ammoniakkløsning, 2,0 mol/L'],
]));

describe('prosent, konsentrert og mettet', () => kjor([
  ['konsentrert svovelsyre 10 mL', { sub: 'H2SO4', mL: 10, M: 18 }],
  ['kons. HNO3 5 mL', { sub: 'HNO3', M: 14.4 }],
  ['konsentrert ammoniakk 5 mL', { sub: 'NH3', M: 13.4 }],
  ['96 % etanol 20 mL', { sub: 'etanol', mL: 20, pst: 93.84 }, '20 mL etanol, 96 volumprosent'],
  ['etanol 70 % 1 dl', { sub: 'etanol', mL: 100, pst: 62.39 }],
  ['3 % H2O2 20 ml', { sub: 'H2O2', mL: 20, pst: 3 }, '20 mL hydrogenperoksid, 3 masseprosent'],
  ['hydrogenperoksid 30 % 50 mL', { sub: 'H2O2', pst: 30 }],
  ['saltsyre 37 % 10 mL', { sub: 'HCl', pst: 37 }],
  ['0,9 % NaCl 100 mL', { sub: 'NaCl', pst: 0.9, mL: 100 }],
  ['mettet kalkvann 50 ml', { sub: 'kalkvann', mL: 50 }],
  ['mettet NaCl-løsning 100 mL', { sub: 'NaCl', mL: 100, pst: 26.4 }],
  ['mettet kaliumnitrat 50 mL 60 °C', { sub: 'KNO3', mL: 50, T: 60, pst: 52.4 }],
  ['fortynnet svovelsyre 50 mL', { sub: 'H2SO4', mL: 50, M: 1 }],
  ['iseddik 10 mL', { sub: 'etansyre', mL: 10, M: undefined }],
]));

describe('faste stoffer og former', () => kjor([
  ['5 g natriumklorid', { sub: 'NaCl', g: 5 }, '5 g natriumklorid (krystaller)'],
  ['nacl 5g', { sub: 'NaCl', g: 5 }],
  ['100 mg KMnO4', { sub: 'KMnO4', g: 0.1 }],
  ['0.5 mmol jod', { sub: 'I2', mol: 0.0005 }],
  ['5 g Ca(OH)2', { sub: 'Ca(OH)2', g: 5 }],
  ['ca(oh)2 5 g', { sub: 'Ca(OH)2', g: 5 }],
  ['ca. 5 g Ca(OH)2', { sub: 'Ca(OH)2', g: 5 }],
  ['100 mL Ca(NO3)2 0,1 M', { sub: 'Ca(NO3)2_4H2O', M: 0.1, mL: 100 }],
  ['5 g Ca', { sub: 'Ca', g: 5 }],
  ['2 g co(oh)2', { sub: 'Co(OH)2', g: 2 }],
  ['Ca 5 g', { sub: 'Ca', g: 5 }],
  ['ca 5 g natriumklorid', { sub: 'NaCl', g: 5 }],
  ['0,1 mol kobbersulfat', { sub: 'CuSO4_5H2O', mol: 0.1 }],
  ['en spatelspiss kaliumpermanganat', { sub: 'KMnO4' }, /^en spatelspiss kaliumpermanganat, ca\. 0,1\d? g$/],
  ['1 ss natron', { sub: 'NaHCO3', g: 18 }],
  ['sukker 2 ts', { sub: 'sakkarose' }, /^2 teskjeer sakkarose/],
  ['sinkbiter 3 g', { sub: 'Zn', g: 3, form: 'granulat' }],
  ['sinkstøv 2 g', { sub: 'Zn', g: 2, form: 'pulver' }],
  ['magnesiumbånd 5 cm', { sub: 'Mg', form: 'band', g: 0.0522 }, /^5 cm magnesiumbånd/],
  ['kobbertråd 10 cm', { sub: 'Cu', form: 'trad' }],
  ['aluminiumsfolie 1 g', { sub: 'Al', form: 'folie', g: 1 }],
  ['stålull 1 g', { sub: 'Fe', form: 'fiber', g: 1 }, '1 g stålull (jern)'],
  ['to jernspikre', { sub: 'Fe', form: 'spiker', g: 5.04 }],
  ['2 kobberplater', { sub: 'Cu', form: 'plate' }],
  ['karbonstav 1', { sub: 'C', form: 'stang' }],
  ['marmorbiter 5 g', { sub: 'CaCO3', form: 'biter', g: 5 }],
  ['pulverisert sink 2 g', { sub: 'Zn', form: 'pulver' }],
  ['kobber 2 sulfat 5 g', { sub: 'CuSO4_5H2O', g: 5 }],
  ['jern(3+)nitrat 2 g', { sub: 'Fe(NO3)3_9H2O', g: 2 }],
  ['kobber I oksid 1 g', { sub: 'Cu2O', g: 1 }],
  ['kobber II oksid 1 g', { sub: 'CuO', g: 1 }],
  ['vannfritt kobbersulfat 2 g', { sub: 'CuSO4', g: 2 }],
  ['blåstein 5 g', { sub: 'CuSO4_5H2O', g: 5 }, '5 g blåstein (kobber(II)sulfat-pentahydrat, krystaller)'],
  ['5 g C', { sub: 'C', g: 5 }],
  ['1 g K', { sub: 'K', g: 1, T: undefined }],
  ['Vitamin C 0,5 g', { sub: 'askorbinsyre', g: 0.5 }],
  ['2 brusetabletter', { sub: 'brusetablett', g: 9 }],
  ['smeltet parafin 5 g', { sub: 'parafin', g: 5, T: 64 }],
]));

describe('væsker, gasser, dråper og hyllevarer', () => kjor([
  ['3 dråper fenolftalein', { sub: 'fenolftalein', drops: 3 }, '3 dråper fenolftaleinløsning'],
  ['fem dråper metyloransje', { sub: 'metyloransje', drops: 5 }],
  ['stivelse 3 dråper', { sub: 'stivelseslosning', drops: 3 }],
  ['jod 5 dråper', { sub: 'jodlosning', drops: 5 }],
  ['jodløsning 0,005 M 50 mL', { sub: 'jodlosning-0.005', mL: 50 }],
  ['2 dl eddik', { sub: 'eddik', mL: 200 }, '200 mL eddik (7 %)'],
  ['eddik 35 % 20 mL', { sub: 'eddikessens', mL: 20 }],
  ['klorin 10 mL', { sub: 'klorin', mL: 10 }],
  ['matolje 10 mL', { sub: 'solsikkeolje', mL: 10 }],
  ['etanol 20 mL', { sub: 'etanol', mL: 20, M: undefined }],
  ['propan2ol 10ml', { sub: 'propan-2-ol', mL: 10 }],
  ['etan-1,2-diol 10 mL', { sub: 'etan-1,2-diol', mL: 10 }],
  ['100 mL vann 80 grader', { sub: 'H2O', mL: 100, T: 80 }, '100 mL vann, 80 °C'],
  ['kokende vann 1 L', { sub: 'H2O', mL: 1000, T: 98 }],
  ['isvann 200 mL', { sub: 'H2O', mL: 200, T: 1 }],
  ['½ dl vann', { sub: 'H2O', mL: 50 }],
  ['1/2 liter vann', { sub: 'H2O', mL: 500 }],
  ['1 000 mL vann', { sub: 'H2O', mL: 1000 }],
  ['50 mL karbondioksid', { sub: 'CO2', mL: 50 }, '50 mL karbondioksid (gass)'],
  ['klorgass 100 mL', { sub: 'Cl2', mL: 100, M: undefined }],
  ['klorvann 5 mL', { sub: 'Cl2', mL: 5, M: 0.05 }],
  ['Fehlings væske II 5 mL', { sub: 'fehling-2', mL: 5 }],
  ['pH 7 buffer 50 mL', { sub: 'buffer-7', mL: 50 }],
]));

describe('løst i vann og løst til volum', () => kjor([
  ['5 g NaCl i 100 mL vann', { sub: 'NaCl', pst: 4.77, g: 104.8 }, '5 g natriumklorid løst i 100 mL vann'],
  ['10 g glukose i 200 mL vann 60 grader', { sub: 'glukose', T: 60 }],
  ['5 g NaCl løst til 250 mL', { sub: 'NaCl', mL: 250, M: 0.342 }],
  ['5 g NaOH 1 M', { sub: 'NaOH', M: 1, mol: 0.125 }, '5 g natriumhydroksid løst til 125 mL, 1,0 mol/L'],
]));

describe('beholder', () => {
  it.each([
    ['5g NaCl i begerglass 1', 'begerglass 1'], ['en jernspiker i reagensrør 2', 'reagensrør 2'], ['hell 50 mL saltsyre 1M i begerglass 2', 'begerglass 2'],
    ['tilsett 3 dråper BTB i kolben', 'kolben'], ['50 mL 0,1 M HCl', undefined],
  ])('%s', (q, m) => { const x = tolk(q); expect(x.reagens).toBeDefined(); expect(x.maal).toBe(m); if (m) expect(x.tolkning.endsWith('i ' + m)).toBe(true); });
});

describe('forklarer feil og foreslår noe', () => {
  it.each([
    ['', /Skriv hva du vil ha/], ['50 mL', /Hvilket stoff/], ['saltsyre', /Hvor mye/], ['saltsyre 50', /Mangler enhet etter 50\. Mener du 50 mL\?/], ['natriumklorid 5', /5 g eller 5 mL/],
    ['xyzklorid 5 g', /Fant ikke «xyzklorid»/], ['heptan 0,1 M 10 mL', /Heptan løses ikke i vann/], ['kalsiumkarbonat 20 mL', /tungtløselig/], ['saltsyre 20 M 10 mL', /ikke sterkere enn 12,1 mol\/L/],
    ['0 g NaCl', /større enn null/], ['-5 mL saltsyre', /større enn null/], ['10 L vann', /høyst 5 L/], ['50 mL vann 100 mL', /to mengder/], ['en spatelspiss etanol', /væske/],
  ])('%s', (q, re) => { const x = tolk(q); expect(x.reagens).toBeUndefined(); expect(x.feil).toMatch(re); });

  it('gir ferdige mengder å velge mellom når bare navnet er skrevet', () => {
    const x = tolk('saltsyra');
    expect(x.stoff!.id).toBe('HCl');
    expect(x.alternativer.length).toBeGreaterThan(2);
    for (const r of x.alternativer) expect(r.sub).toBe('HCl');
  });
  it('sier fra når konsentrasjonen er antatt', () => expect(tolk('saltsyre 10 ml').advarsel).toMatch(/Konsentrasjonen var ikke oppgitt\. Bruker 1 mol\/L/));
  it('sier fra når løsningen blir overmettet', () => {
    expect(tolk('NaCl 8 M 100 mL').advarsel).toMatch(/mettet ved omtrent 5,\d mol\/L/);
    expect(tolk('benzosyre 0,1 M 50 mL').advarsel).toMatch(/mettet/);
    expect(tolk('natriumhydrogenkarbonat 8 g i 50 mL vann').advarsel).toMatch(/løser seg i 50 mL vann/);
  });
  it('sier hva en feilstavet tekst ble lest som', () => {
    const x = tolk('20 mL 0,1 M svovlsyre');
    expect(x.reagens!.sub).toBe('H2SO4'); expect(x.advarsel).toMatch(/Leste «svovlsyre» som svovelsyre/);
  });
  it('tar ett stoff om gangen, men tolkFlere tar alle', () => {
    const q = '50 mL 1 M saltsyre og 2 g sink';
    expect(tolk(q).rest).toBe('2 g sink');
    expect(tolkFlere(q).map((x) => x.reagens?.sub)).toEqual(['HCl', 'Zn']);
  });
  it('foreslår det andre hydratet med samme mengde', () => {
    const x = tolk('kobber(II)sulfat 1 M 100 mL');
    expect(x.alternativer).toContainEqual({ sub: 'CuSO4', M: 1, mL: 100 });
  });
});

describe('skjema', () => {
  it('bygger samme Reagens som teksten', () => {
    expect(lagReagens({ sub: 'HCl', mL: 50, M: 0.1 }).reagens).toEqual(tolk('50 mL 0,1 M saltsyre').reagens);
    expect(lagReagens({ sub: 'Mg', cm: 5, form: 'band' }).reagens).toEqual(tolk('magnesiumbånd 5 cm').reagens);
  });
  it('vet hvilke mengder som gir mening', () => {
    const t = (id: string) => mengdetyper(id).typer;
    expect(t('HCl')[0]).toBe('losning'); expect(t('HCl')).toContain('gass');
    expect(t('NaCl')).toEqual(expect.arrayContaining(['losning', 'masse'])); expect(t('NaCl')).not.toContain('volum');
    expect(t('CaCO3')[0]).toBe('masse'); expect(t('CaCO3')).not.toContain('losning');
    expect(t('Mg')).toEqual(['masse', 'lengde', 'stykk']);
    expect(t('fenolftalein')).toEqual(['draper', 'volum']); expect(t('heptan')).toEqual(['volum', 'draper', 'masse']);
    expect(t('eddik')[0]).toBe('volum'); expect(t('brusetablett')).toContain('stykk'); expect(t('H2O')[0]).toBe('volum'); expect(t('CO2')[0]).toBe('gass');
  });
  it('har et standarduttak som virker for alt i skapet', () => {
    for (const s of substance.values()) if (s.paaHylla) {
      const v = mengdetyper(s.id);
      expect(v.typer.length, s.id).toBeGreaterThan(0);
      expect(lagReagens(v.standard), s.id).toMatchObject({ reagens: { sub: s.id } });
      expect(standardmengder(s).length, s.id).toBeGreaterThan(0);
    }
  });
  it('regner ut metningskonsentrasjonen', () => {
    const c = (id: string, T = 20) => maksKonsentrasjon(substance.get(id)!, T)!;
    expect(c('NaCl')).toBeGreaterThan(5.2); expect(c('NaCl')).toBeLessThan(5.7); // 5,4 mol/L
    expect(c('sakkarose')).toBeGreaterThan(2.4); expect(c('sakkarose')).toBeLessThan(2.75); // 66,7 % og 1,33 g/mL gir 2,59 mol/L
    expect(c('Ca(OH)2')).toBeGreaterThan(0.01); expect(c('Ca(OH)2')).toBeLessThan(0.03);
    expect(c('AgCl')).toBeGreaterThan(1.2e-5); expect(c('AgCl')).toBeLessThan(1.5e-5);
    expect(c('KNO3', 60)).toBeGreaterThan(2 * c('KNO3', 10));
    expect(vurderKonsentrasjon(substance.get('NaCl')!, 1)).toBeUndefined();
    expect(vurderKonsentrasjon(substance.get('KMnO4')!, 1)).toMatch(/mettet/);
  });
  it('regner ut stoffmengde og masse', () => {
    expect(tolk('50 mL 0,1 M saltsyre').mol).toBeCloseTo(0.005, 6);
    expect(tolk('5 g NaCl').mol).toBeCloseTo(5 / 58.44, 4);
    expect(stoffmengde(substance.get('CO2')!, { sub: 'CO2', mL: 24055 }).mol).toBeCloseTo(1, 2);
  });
  it('skriver tall på norsk', () => {
    expect([tall(0.1, 2), tall(12.5), tall(1500), tall(25000), tall(1.3e-5)]).toEqual(['0,10', '12,5', '1500', '25\u202f000', '1,3·10⁻⁵']);
  });
});

describe('søk', () => {
  const topp = (q: string) => sok(q, 1)[0]?.stoff.id;
  it.each([
    ['kobbersulfat', 'CuSO4_5H2O'], ['saltsyre', 'HCl'], ['saltsyra', 'HCl'], ['eddik', 'eddik'], ['eddiksyre', 'etansyre'], ['eddik syre', 'etansyre'], ['maursyre', 'metansyre'], ['aceton', 'propanon'], ['sprit', 'etanol'],
    ['druesukker', 'glukose'], ['C-vitamin', 'askorbinsyre'], ['natron', 'NaHCO3'], ['soda', 'Na2CO3'], ['koksalt', 'NaCl'], ['salt', 'NaCl'], ['sukker', 'sakkarose'], ['kalkvann', 'kalkvann'], ['batterisyre', 'batterisyre'], ['plumbo', 'plumbo'],
    ['NaOH', 'NaOH'], ['naoh', 'NaOH'], ['CuSO4', 'CuSO4'], ['CuSO₄·5H₂O', 'CuSO4_5H2O'], ['H2SO4', 'H2SO4'], ['CO', 'CO'], ['Co', 'Co'], ['C2H5OH', 'etanol'], ['CH3CH2OH', 'etanol'],
    ['sodium chloride', 'NaCl'], ['sulfuric acid', 'H2SO4'], ['64-17-5', 'etanol'], ['7647-14-5', 'NaCl'], ['jern(III)klorid', 'FeCl3_6H2O'], ['FeCl3', 'FeCl3'], ['jern 3 klorid heksahydrat', 'FeCl3_6H2O'], ['jern-III-klorid 6H2O', 'FeCl3_6H2O'],
    ['roedkaal', 'rodkal'], ['rodkal', 'rodkal'], ['rødkålsaft', 'rodkalsaft'], ['bromtymolblå', 'bromtymolblatt'], ['phenolphthalein', 'fenolftalein'], ['fenoftalein', 'fenolftalein'], ['natriumklroid', 'NaCl'], ['kaliumpermangant', 'KMnO4'], ['svovlsyre', 'H2SO4'],
    ['kaliumpermanganatet', 'KMnO4'], ['jodet', 'I2'], ['gjær', 'gjaer'], ['asprin', 'acetylsalisylsyre'], ['toluen', 'toluen'],
  ])('«%s» → %s', (q, id) => expect(topp(q)).toBe(id));
  it('viser både pentahydratet og det vannfrie saltet for kobbersulfat', () => {
    const t = sok('kobbersulfat', 6).map((x) => x.stoff.id);
    expect(t[0]).toBe('CuSO4_5H2O'); expect(t).toContain('CuSO4');
  });
  it('viser alle jernkloridene når oksidasjonstallet mangler', () => {
    const t = sok('jernklorid', 8).map((x) => x.stoff.id);
    expect(t).toEqual(expect.arrayContaining(['FeCl3_6H2O', 'FeCl2_4H2O', 'FeCl3']));
  });
  it('finner grupper', () => {
    expect(sok('indikator', 8).every((x) => x.stoff.klasse.includes('indikator'))).toBe(true);
    expect(sok('ester', 5).every((x) => /oat$|salisylat$/.test(x.stoff.navn))).toBe(true);
    expect(sok('c', { klasser: ['metall'], maks: 5 }).every((x) => x.stoff.klasse.includes('metall'))).toBe(true);
  });
  it('oppgir navnet som traff', () => { expect(sok('blåstein', 1)[0].via).toBe('blåstein'); expect(sok('natriumklorid', 1)[0].via).toBeUndefined(); });
  it('gir ikke treff på tull', () => { expect(sok('')).toEqual([]); expect(sok('qwxzjk')).toEqual([]); });
  it('finner alt i skapet på eget navn, id og formel', () => {
    for (const s of substance.values()) if (s.paaHylla) {
      expect(sok(s.navn, 3).map((x) => x.stoff.id), s.navn).toContain(s.id);
      if (s.formula) expect(sok(s.formula, 12).map((x) => x.stoff.id), s.formula).toContain(s.id);
      if (s.trivial[0]) expect(sok(s.trivial[0], 8).map((x) => x.stoff.id), s.trivial[0]).toContain(s.id);
    }
  });
  it('er raskt nok til å kjøre for hvert tastetrykk', () => {
    sok('a');
    const t = performance.now(); let n = 0;
    for (const o of ['kobber(II)sulfat', 'natriumhydrogenkarbonat', 'fenolftalien', 'xkjhgfd']) for (let i = 1; i <= o.length; i++, n++) sok(o.slice(0, i));
    expect((performance.now() - t) / n).toBeLessThan(30);
  });
  it('normaliserer skrivemåter likt', () => {
    expect(new Set(['kobber(II)sulfat', 'Kobber (II) sulfat', 'kobber II sulfat', 'kobber-2-sulfat', 'kobber 2+ sulfat', 'kobber(2+)sulfat', 'kobber(II)-sulfat'].map(normaliser)).size).toBe(1);
    expect(normaliser('blåstein')).toBe(normaliser('blaastein')); expect(normaliser('sølv')).toBe(normaliser('soelv'));
    expect(avstand('klorid', 'klroid', 2)).toBe(1); expect(avstand('abc', 'xyzuv', 1)).toBe(2);
  });
});
