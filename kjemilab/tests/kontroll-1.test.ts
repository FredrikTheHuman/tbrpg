/** Regresjonstester fra faglig kontroll av uorganisk kjemi: likevekter, fellinger, komplekser, løsningsfarger, syrer, baser og indikatorer. */
import { describe, expect, it } from 'vitest';
import { iKulor, kar, type Kar } from './virkelig-hjelp.ts';

const kulor = (k: Kar, a: number, b: number, cm = 1) => { const f = k.farge(cm); expect(iKulor(f.hue, a, b), `kulør ${f.hue}`).toBe(true); };
/** Bunnfall over 1 mg. */
const bunn = (k: Kar) => k.faste().filter((s) => k.g(s) > 1e-3);

describe('kobolt og vannets rolle', () => {
  for (const salt of ['1 g vannfritt koboltklorid', '1 g koboltklorid']) for (const v of ['etanol', 'aceton']) it(`${salt} i ${v} løses og blir blått`, () => {
    const k = kar(`50 mL ${v}`, salt).ga(60); expect(bunn(k)).toEqual([]); kulor(k, 200, 255);
  });
  it('litt vann i den blå etanolløsningen gjør den rosa', () => {
    const k = kar('50 mL etanol', '1 g koboltklorid').ga(30); k.til('15 mL vann').ga(10); kulor(k, 300, 360);
  });
  it('koboltklorid i vann er rosa, også når løsningen er sterk', () => { kulor(kar('50 mL vann', '1 g koboltklorid').ga(60), 300, 360); kulor(kar('50 mL vann', '10 g koboltklorid').ga(60), 300, 360, 0.5); });
  it('konsentrert saltsyre gjør koboltklorid blått, 3 M gjør det ikke', () => {
    kulor(kar('2 mL 0,5 M kobolt(II)klorid', '20 mL konsentrert saltsyre').ga(20), 200, 250); kulor(kar('2 mL 0,5 M kobolt(II)klorid', '20 mL 3 M saltsyre').ga(20), 300, 360);
  });
});

describe('halogenider i sterk saltsyre', () => {
  it('konsentrert saltsyre feller koksalt fra mettet løsning', () => { const k = kar('20 mL vann', '7 g natriumklorid').ga(300).til('20 mL konsentrert saltsyre').ga(60); expect(k.g('NaCl')).toBeGreaterThan(1.5); });
  it('blyklorid løses i konsentrert saltsyre og kommer tilbake ved fortynning', () => {
    const k = kar('5 mL 0,1 M blynitrat', '5 mL 0,2 M natriumklorid').ga(60); expect(k.g('PbCl2')).toBeGreaterThan(0.02);
    k.til('20 mL konsentrert saltsyre').ga(120); expect(k.g('PbCl2')).toBeLessThan(1e-3);
  });
});

describe('komplekser og bunnfall', () => {
  it('kobber(II) og glysin i base gir klar, dypblå løsning og ikke hydroksid', () => {
    const k = kar('20 mL 0,1 M kobbersulfat', '2 g glysin', '10 mL 1 M natriumhydroksid').ga(60);
    expect(bunn(k)).toEqual([]); expect(k.n('aq:Cu(glysinat)2')).toBeGreaterThan(0.0018); kulor(k, 200, 260);
  });
  it('for lite glysin holder ikke på alt kobberet', () => expect(kar('20 mL 0,1 M kobbersulfat', '0,05 g glysin', '10 mL 1 M natriumhydroksid').ga(60).g('Cu(OH)2')).toBeGreaterThan(0.1));
  it('kobber(II) og kromat gir brunt bunnfall som løses i syre og i ammoniakk', () => {
    const lag = () => kar('20 mL 0,1 M kaliumkromat', '20 mL 0,1 M kobbersulfat').ga(20);
    // Kromationet er basisk, så det som felles fra kaliumkromat, er det basiske saltet (basic cupric chromate, CuCrO₄·2Cu(OH)₂, CAS 12433-14-6). Nøytralt CuCrO₄ får en fra CrO₃.
    expect(lag().g('Cu3CrO4(OH)4')).toBeGreaterThan(0.05); expect(lag().lign('felling:Cu3CrO4(OH)4')).toBe('3Cu²⁺(aq) + CrO₄²⁻(aq) + 4OH⁻(aq) → Cu₃CrO₄(OH)₄(s)');
    expect(bunn(lag().til('10 mL 1 M svovelsyre').ga(30))).toEqual([]); expect(bunn(lag().til('10 mL 6 M ammoniakk').ga(30))).toEqual([]);
  });
  it('dikromat og kobber(II) gir ikke bunnfall', () => expect(bunn(kar('20 mL 0,1 M kaliumdikromat', '20 mL 0,1 M kobbersulfat').ga(60))).toEqual([]));
  it('blysulfat løses i ammoniumacetat, bariumsulfat gjør ikke det', () => {
    const p = kar('20 mL 0,1 M blynitrat', '10 mL 0,2 M natriumsulfat').ga(20), fra = p.g('PbSO4'); p.til('30 mL 5 M ammoniumacetat').ga(300);
    expect(fra).toBeGreaterThan(0.4); expect(p.g('PbSO4')).toBeLessThan(0.1 * fra);
    const b = kar('20 mL 0,1 M bariumklorid', '10 mL 0,2 M natriumsulfat').ga(20); b.til('30 mL 5 M ammoniumacetat').ga(300); expect(b.g('BaSO4')).toBeGreaterThan(0.4);
  });
  it('ammoniumacetat er omtrent nøytralt', () => expect(Math.abs(kar('50 mL 0,1 M ammoniumacetat').ga(1).pH - 7)).toBeLessThan(0.15));
  it('vismut(III) og jodid: svart bunnfall, oransje løsning i overskudd', () => {
    const k = kar('10 mL 0,05 M vismutnitrat', '10 mL 0,15 M kaliumjodid').ga(20); expect(k.g('BiI3')).toBeGreaterThan(0.05);
    expect(k.ev.find((e) => e.id === 'felling:BiI3')?.tekst).toMatch(/svart|mørke/);
    k.til('10 g kaliumjodid').ga(60); expect(k.g('BiI3')).toBeLessThan(1e-3); kulor(k, 10, 45, 0.03);
  });
  it('sølvklorid løses i ammoniakk, sølvjodid gjør ikke det', () => {
    expect(bunn(kar('5 mL 0,1 M sølvnitrat', '5 mL 0,1 M natriumklorid').ga(10).til('10 mL 6 M ammoniakk').ga(60))).toEqual([]);
    expect(kar('5 mL 0,1 M sølvnitrat', '5 mL 0,1 M kaliumjodid').ga(10).til('10 mL 6 M ammoniakk').ga(60).g('AgI')).toBeGreaterThan(0.1);
  });
  it('sølvnitrat i overskudd av tiosulfat blir klart', () => expect(bunn(kar('5 mL 0,1 M sølvnitrat', '20 mL 0,5 M natriumtiosulfat').ga(20))).toEqual([]));
  it('etanol feller mørkeblå tetraamminkobbersulfat', () => {
    const k = kar('20 mL 1 M kobbersulfat', '20 mL konsentrert ammoniakk').ga(20); expect(bunn(k)).toEqual([]);
    k.til('60 mL etanol').ga(300); expect(bunn(k).some((s) => s.includes('Cu(NH3)4'))).toBe(true);
  });
});

describe('falske positive', () => {
  for (const [a, b] of [['natriumklorid', 'kaliumnitrat'], ['natriumsulfat', 'magnesiumklorid'], ['kobbersulfat', 'natriumklorid'], ['bariumklorid', 'natriumnitrat'], ['sinksulfat', 'natriumnitrat'], ['jern(III)klorid', 'natriumsulfat']])
    it(`${a} og ${b} gir ikke bunnfall eller gass`, () => {
      const k = kar(`20 mL 0,1 M ${a}`, `20 mL 0,1 M ${b}`).ga(120); expect(bunn(k)).toEqual([]);
      expect(k.ev.filter((e) => /^(felling|redoks|metall)/.test(e.id)).map((e) => e.id)).toEqual([]); expect(k.T).toBeGreaterThan(19); expect(k.T).toBeLessThan(21);
    });
});

describe('pH og indikatorer', () => {
  for (const [q, pH] of [['natriumacetat', 8.8], ['ammoniumklorid', 5.2], ['natriumhydrogenkarbonat', 8.3], ['natriumkarbonat', 11.6], ['natriumklorid', 7], ['eddiksyre', 2.9]] as const)
    it(`0,1 M ${q}: pH ${pH}`, () => expect(Math.abs(kar(`50 mL 0,1 M ${q}`).ga(1).pH - pH)).toBeLessThan(q === 'natriumklorid' ? 1.4 : 0.25));
  it('lakmus: rød i syre, blå i base', () => { kulor(kar('20 mL 0,1 M saltsyre', '1 mL lakmus').ga(5), 330, 30, 3); kulor(kar('20 mL 0,1 M natriumhydroksid', '1 mL lakmus').ga(5), 200, 275, 3); });
});
