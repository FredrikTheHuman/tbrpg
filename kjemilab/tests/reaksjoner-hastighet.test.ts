/** Kjører kjente forsøk gjennom hele kjernen og sjekker at de går omtrent like fort som på labben. */
import { describe, expect, it } from 'vitest';
import { Mixture } from '../src/chem/mixture.ts';

type Inn = Record<string, unknown>;
type Env = Parameters<Mixture['step']>[1];
const ENV = { surface: 20, opening: 15, capacity: 0.25, stir: 0.3, heatW: 0, Tamb: 293.15, P: 1.01325, tent: false, lys: 0.2, UA: 0.15, Cves: 80 } as Env;
/** Reagensrør over brenner. */
const ROR = { opening: 2, Cves: 12, capacity: 0.03, UA: 0.05, surface: 3 };

interface Valg { T?: number; dt?: number; env?: (t: number) => Partial<Env>; gass?: Record<string, number> }
function lag(inn: Inn[], o: Valg = {}): Mixture {
  const m = new Mixture();
  for (const q of inn) m.add({ T: o.T ?? 20, ...q } as unknown as Parameters<Mixture['add']>[0]);
  if (o.T !== undefined) m.state.T = 273.15 + o.T;
  for (const g in o.gass) (m.state.gas as Record<string, number>)[g] = o.gass[g];
  return m;
}
/** Kjører til vilkåret er oppfylt. Gir tiden i sekunder, eller Infinity. */
function tidTil(m: Mixture, vilkaar: (m: Mixture, t: number) => boolean, maks: number, o: Valg = {}): number {
  const dt = o.dt ?? 0.1;
  for (let i = 1; i * dt <= maks + 1e-9; i++) {
    m.step(dt, { ...ENV, ...(o.T !== undefined ? { Tamb: 273.15 + o.T } : {}), ...o.env?.(i * dt) } as Env);
    if (vilkaar(m, i * dt)) return i * dt;
  }
  return Infinity;
}
const forsok = (inn: Inn[], vilkaar: (m: Mixture) => boolean, maks: number, o: Valg = {}) => tidTil(lag(inn, o), vilkaar, maks, o);
const blaa = (m: Mixture) => m.mol('aq:stivelseI3-') > 1e-6;
const borte = (ref: string, n = 1e-5) => (m: Mixture) => m.mol(ref) < n;

describe('metaller', () => {
  const tab: [string, Inn[], string, number, number][] = [
    ['magnesiumbånd i 1 M saltsyre', [{ sub: 'HCl', M: 1, mL: 20 }, { sub: 'Mg', g: 0.04, form: 'band' }], 's:Mg', 20, 150],
    ['litium i vann', [{ sub: 'H2O', mL: 100 }, { sub: 'Li', g: 0.05, form: 'biter' }], 's:Li', 30, 240],
    ['natrium i vann', [{ sub: 'H2O', mL: 100 }, { sub: 'Na', g: 0.1, form: 'biter' }], 's:Na', 8, 80],
    ['kalium i vann', [{ sub: 'H2O', mL: 100 }, { sub: 'K', g: 0.1, form: 'biter' }], 's:K', 3, 45],
  ];
  it.each(tab)('%s', (_n, inn, ref, a, b) => { const t = forsok(inn, borte(ref), 300); expect(t).toBeGreaterThan(a); expect(t).toBeLessThan(b); });
  it('alkalimetallene blir mer reaktive nedover i gruppa', () => {
    const t = ['Li', 'Na', 'K'].map((s) => forsok([{ sub: 'H2O', mL: 100 }, { sub: s, mol: undefined, g: { Li: 0.0174, Na: 0.0575, K: 0.0978 }[s], form: 'biter' }], borte('s:' + s), 300));
    expect(t[0]).toBeGreaterThan(t[1]); expect(t[1]).toBeGreaterThan(t[2]);
  });
  it('kobber reagerer ikke med saltsyre', () => {
    const m = lag([{ sub: 'HCl', M: 2, mL: 20 }, { sub: 'Cu', g: 1, form: 'biter' }]), n = m.mol('s:Cu');
    tidTil(m, () => false, 120, { dt: 0.5 });
    expect(m.mol('s:Cu')).toBeGreaterThan(0.9995 * n);
  });
  it('jernspiker i kobbersulfat får kobberbelegg, ikke kobber(I)oksid', () => {
    const m = lag([{ sub: 'CuSO4', M: 0.5, mL: 50 }, { sub: 'Fe', g: 3, form: 'spiker' }]);
    tidTil(m, () => false, 300, { dt: 0.5 });
    expect(m.mol('s:Cu')).toBeGreaterThan(5e-5); expect(m.mol('s:Cu2O')).toBeLessThan(1e-6);
  });
  it('kobber og konsentrert salpetersyre gir mye NO₂ på et par minutter', () => {
    const m = lag([{ sub: 'HNO3', pst: 65, mL: 10 }, { sub: 'Cu', g: 1, form: 'biter' }]);
    const t = tidTil(m, (q) => q.mol('s:Cu') < 0.004, 300, { env: () => ({ capacity: 0.1, Cves: 25 }) });
    expect(t).toBeGreaterThan(10); expect(t).toBeLessThan(180); expect(m.mol('g:NO2')).toBeGreaterThan(10 * m.mol('g:NO'));
  });
});

describe('klokkereaksjoner', () => {
  it('tiosulfat og syre: krysset forsvinner på 20–120 s, og dobbel konsentrasjon halverer omtrent tiden', () => {
    // Kriterium: under 2 % av lyset går rett gjennom 3 cm væske. For svovelkolloid med 0,3 µm korn og spredning
    // 0,15 · flate/volum (som i visual.ts) svarer det til 6 · 32,06 / (2,07 · 3e-5) = 3,1e6 cm²/mol, altså 2,9 mmol/L.
    const kryss = (M: number) => forsok([{ sub: 'Na2S2O3', M, mL: 50 }, { sub: 'HCl', M: 2, mL: 5 }], (m) => m.mol('s:S') > 2.9e-3 * 0.055, 400, { dt: 0.2 });
    const t = [0.05, 0.1, 0.2].map(kryss);
    expect(t[2]).toBeGreaterThan(20); expect(t[0]).toBeLessThan(120);
    expect(t[0] / t[1]).toBeGreaterThan(1.5); expect(t[0] / t[1]).toBeLessThan(3); expect(t[1] / t[2]).toBeGreaterThan(1.4);
  });
  it('peroksodisulfat og jodid: 0,04/0,1/0,002 M slår om etter ca. 1 min, og aldri før tiosulfatet er brukt opp', () => {
    const m = lag([{ sub: '(NH4)2S2O8', M: 0.12, mL: 33.3 }, { sub: 'KI', M: 0.3, mL: 33.3 }, { sub: 'Na2S2O3', M: 0.006, mL: 33.3 }, { sub: 'stivelse', g: 0.05 }]);
    const t = tidTil(m, blaa, 300);
    expect(t).toBeGreaterThan(30); expect(t).toBeLessThan(100); expect(m.mol('aq:S2O3-2')).toBeLessThan(2e-6);
  });
  it('hydrogenperoksid og jodid i syre slår om på under to minutter', () => {
    const t = forsok([{ sub: 'H2O2', M: 0.1, mL: 50 }, { sub: 'KI', M: 0.1, mL: 50 }, { sub: 'H2SO4', M: 1, mL: 20 }, { sub: 'Na2S2O3', M: 0.05, mL: 10 }, { sub: 'stivelse', g: 0.05 }], blaa, 300);
    expect(t).toBeGreaterThan(15); expect(t).toBeLessThan(120);
  });
  it('Landolt-klokka er fargeløs i flere sekunder før den slår om', () => {
    const t = forsok([{ sub: 'KIO3', M: 0.02, mL: 50 }, { sub: 'NaHSO3', M: 0.02, mL: 50 }, { sub: 'H2SO4', M: 0.1, mL: 5 }, { sub: 'stivelse', g: 0.05 }], blaa, 200);
    expect(t).toBeGreaterThan(4); expect(t).toBeLessThan(60);
  });
  it('permanganat og oksalsyre er autokatalytisk og mye raskere varmt', () => {
    const inn = [{ sub: 'KMnO4', M: 0.02, mL: 5 }, { sub: 'oksalsyre_2H2O', M: 0.1, mL: 20 }, { sub: 'H2SO4', M: 1, mL: 10 }];
    const m = lag(inn), n0 = m.mol('aq:MnO4-');
    const t10 = tidTil(m, (q) => q.mol('aq:MnO4-') < 0.9 * n0, 900, { dt: 0.5 });
    const t20 = t10 + tidTil(m, (q) => q.mol('aq:MnO4-') < 0.8 * n0, 900, { dt: 0.5 });
    const kald = t20 + tidTil(m, borte('aq:MnO4-', 1e-6), 900, { dt: 0.5 });
    expect(t20 - t10).toBeLessThan(t10); // andre tidel går raskere enn den første
    expect(kald).toBeGreaterThan(60); expect(kald).toBeLessThan(900);
    expect(forsok(inn, borte('aq:MnO4-', 1e-6), 100, { T: 65, dt: 0.5 })).toBeLessThan(kald / 8);
  });
});

// Indikatoren er kokt stivelsesløsning, slik oppskriften sier. Tørt stivelsesmel løser seg ikke i kaldt vann og farger bare kornene.
describe('Briggs–Rauscher', () => {
  it('svinger med 10–25 s mellomrom, blir fargeløs i hver runde, og stopper som blåsvart etter noen minutter', () => {
    const m = lag([{ sub: 'H2O2', M: 3.6, mL: 50 }, { sub: 'KIO3', M: 0.2, mL: 50 }, { sub: 'H2SO4', M: 0.16, mL: 20 }, { sub: 'malonsyre', M: 0.15, mL: 25 }, { sub: 'MnSO4_H2O', M: 0.02, mL: 25 }, { sub: 'stivelse', pst: 1, mL: 10 }]);
    const topp: number[] = []; let hoy = false, sisteBunn = 1, forrige = 1; const bunner: number[] = [];
    tidTil(m, (q, t) => {
      const s = q.mol('aq:stivelseI3-');
      if (!hoy && s > 1.5e-5) { hoy = true; topp.push(t); if (topp.length > 1) bunner.push(sisteBunn); sisteBunn = 1; }
      if (hoy && s < 2e-6) hoy = false;
      if (!hoy) sisteBunn = Math.min(sisteBunn, q.mol('aq:I2') + s);
      forrige = s;
      return false;
    }, 420);
    const perioder = topp.slice(1).map((t, i) => t - topp[i]);
    expect(topp.length).toBeGreaterThan(7); expect(topp.at(-1)!).toBeGreaterThan(90); expect(topp.at(-1)!).toBeLessThan(360);
    for (const p of perioder) { expect(p).toBeGreaterThan(9); expect(p).toBeLessThan(26); }
    for (const b of bunner) expect(b).toBeLessThan(3e-6);
    expect(forrige).toBeGreaterThan(2e-5);
  }, 60000);
});

describe('organisk', () => {
  it('Fehlings prøve: glukose gir Cu₂O i varmt vannbad, sakkarose gir ikke', () => {
    const f = (sub: string, T: number) => forsok([{ sub: 'fehling', mL: 10 }, { sub, M: 0.1, mL: 5 }], (m) => m.mol('s:Cu2O') > 2e-5, 200, { T, dt: 0.5 });
    expect(f('glukose', 75)).toBeLessThan(90); expect(f('glukose', 20)).toBe(Infinity); expect(f('sakkarose', 75)).toBe(Infinity);
  });
  it('Tollens prøve gir sølvspeil på glasset', () => {
    const m = lag([{ sub: 'tollens', mL: 10 }, { sub: 'glukose', M: 0.2, mL: 2 }], { T: 60 });
    expect(tidTil(m, (q) => q.mol('s:Ag') > 1e-4, 300, { T: 60, dt: 0.5 })).toBeLessThan(120);
    expect(m.state.solids.some((l) => l.sub === 'Ag' && l.form === 'belegg')).toBe(true);
  });
  it('dikromat oksiderer etanol raskere varmt', () => {
    const f = (T: number) => forsok([{ sub: 'K2Cr2O7', M: 0.1, mL: 5 }, { sub: 'H2SO4', M: 2, mL: 5 }, { sub: 'etanol', mL: 1 }], (m) => m.mol('aq:Cr+3') + m.mol('aq:CrSO4+') > 8e-4, 900, { T, dt: 0.5 });
    const varm = f(60); expect(varm).toBeLessThan(120); expect(f(20)).toBeGreaterThan(3 * varm);
  });
  it('forestring nærmer seg 67 % ved like mengder syre og alkohol', () => {
    const m = lag([{ sub: 'etanol', mL: 11.7 }, { sub: 'etansyre', mL: 11.4 }, { sub: 'H2SO4', pst: 96, mL: 1 }], { T: 60 });
    const e = () => m.mol('aq:etyletanoat') + m.mol('org:etyletanoat') + m.mol('g:etyletanoat');
    const env = () => ({ opening: 0, capacity: 0.02 });
    tidTil(m, () => false, 60, { T: 60, dt: 1, env }); const tidlig = e() / 0.2;
    tidTil(m, () => false, 1800, { T: 60, dt: 2, env }); const sent = e() / 0.2;
    expect(tidlig).toBeLessThan(0.35); expect(sent).toBeGreaterThan(0.55); expect(sent).toBeLessThan(0.75);
  });
  it('bromvann avfarges av alken, men ikke av alkan i mørket', () => {
    const f = (sub: string) => { const m = lag([{ sub: 'Br2', M: 0.05, mL: 10 }, { sub, mL: 2 }]); tidTil(m, () => false, 60, { env: () => ({ lys: 0, opening: 0 }) }); return m.mol('aq:Br2') + m.mol('org:Br2') + m.mol('g:Br2'); };
    expect(f('heks-1-en')).toBeLessThan(5e-5); expect(f('heksan')).toBeGreaterThan(4.5e-4);
  });
  it('konsentrert svovelsyre på sukker blir svart og varmt innen et minutt', () => {
    const m = lag([{ sub: 'sakkarose', g: 20 }, { sub: 'H2SO4', pst: 96, mL: 20 }]);
    const t = tidTil(m, (q) => q.mol('s:C') > 0.1, 180); expect(t).toBeGreaterThan(3); expect(t).toBeLessThan(90); expect(m.state.T).toBeGreaterThan(340);
  });
  it('amylase bryter ned stivelse på minutter ved 37 °C, men ikke etter koking', () => {
    const inn = [{ sub: 'stivelse', M: 0.03, mL: 20 }, { sub: 'amylase', g: 0.01 }];
    const halv = (m: Mixture) => m.mol('aq:stivelse') < 3e-4;
    const t = tidTil(lag(inn, { T: 37 }), (m, tid) => tid > 10 && halv(m), 900, { T: 37, dt: 1 });
    expect(t).toBeGreaterThan(30); expect(t).toBeLessThan(600);
    const kokt = lag(inn, { T: 95 }); tidTil(kokt, () => false, 120, { T: 95, dt: 1 }); kokt.state.T = 310;
    expect(tidTil(kokt, halv, 600, { T: 37, dt: 1 })).toBe(Infinity);
  });
  it('blå flaske blekner i ro og blir blå igjen når den ristes', () => {
    const m = lag([{ sub: 'glukose', M: 0.2, mL: 100 }, { sub: 'NaOH', M: 0.5, mL: 100 }, { sub: 'metylenblatt_pulver', g: 0.001 }]);
    const ro = () => ({ stir: 0, opening: 0, surface: 10 });
    tidTil(m, () => false, 240, { env: ro }); const lav = m.mol('aq:metylenblatt+');
    tidTil(m, () => false, 5, { env: () => ({ stir: 1, opening: 0, surface: 60 }) }); const hoy = m.mol('aq:metylenblatt+');
    tidTil(m, () => false, 200, { env: ro });
    expect(hoy).toBeGreaterThan(5 * lav); expect(m.mol('aq:metylenblatt+')).toBeLessThan(0.3 * hoy);
  });
  it('luminol lyser blått i et par minutter uten å bli varmt', () => {
    const m = lag([{ sub: 'luminol', g: 0.05 }, { sub: 'NaOH', M: 0.1, mL: 50 }, { sub: 'H2O2', M: 0.1, mL: 40 }, { sub: 'K3[Fe(CN)6]', M: 0.02, mL: 10 }]);
    let topp = 0; tidTil(m, (q) => { topp = Math.max(topp, q.rt.lys[2]); return false; }, 30);
    expect(topp).toBeGreaterThan(0.2); expect(m.rt.lys[2]).toBeGreaterThan(m.rt.lys[0]); expect(m.state.T - 293.15).toBeLessThan(2);
  });
});

describe('ild og faste stoffer', () => {
  const tenn = (sek: number) => (t: number) => ({ opening: 60, tent: t < sek });
  it('magnesium brenner opp på sekunder', () => {
    const m = lag([{ sub: 'Mg', g: 0.1, form: 'band' }]); const t = tidTil(m, borte('s:Mg'), 60, { env: tenn(3) });
    expect(t).toBeGreaterThan(2); expect(t).toBeLessThan(25); expect(m.mol('s:MgO')).toBeGreaterThan(3.9e-3);
  });
  it('stålull brenner, spiker brenner ikke', () => {
    const f = (form: string) => { const m = lag([{ sub: 'Fe', g: 1, form }]); tidTil(m, () => false, 60, { env: tenn(5) }); return m.mol('s:Fe3O4'); };
    const u = f('fiber'); expect(u).toBeGreaterThan(2.5e-3); expect(u).toBeLessThan(5e-3); // oksidlaget stenger før alt er brent (alt: 6,0 mmol)
    expect(f('spiker')).toBeLessThan(1e-6);
  });
  it('termitt trenger magnesiumlunte', () => {
    const f = (mg: boolean) => { const m = lag([{ sub: 'Fe2O3', g: 8, form: 'pulver' }, { sub: 'Al', g: 2.7, form: 'pulver' }, ...(mg ? [{ sub: 'Mg', g: 0.2, form: 'band' }] : [])]); tidTil(m, () => false, 20, { env: tenn(3) }); return m; };
    const m = f(true); expect(m.mol('s:Fe')).toBeGreaterThan(0.09); expect(m.state.T).toBeGreaterThan(550); expect(f(false).mol('s:Fe')).toBeLessThan(1e-6);
  });
  it('jern og svovel trenger varme, og fortsetter så av seg selv', () => {
    const inn = [{ sub: 'Fe', g: 2.8, form: 'pulver' }, { sub: 'S', g: 1.6, form: 'pulver' }];
    const kald = lag(inn); tidTil(kald, () => false, 60, { dt: 0.5 }); expect(kald.mol('s:FeS')).toBeLessThan(1e-6);
    const varm = lag(inn); const start = tidTil(varm, (m) => m.mol('s:FeS') > 1e-3, 120, { env: () => ({ ...ROR, heatW: 100 }) });
    expect(start).toBeGreaterThan(5); tidTil(varm, () => false, 60, { env: () => ROR }); expect(varm.mol('s:FeS')).toBeGreaterThan(0.04);
  });
  const spalt: [string, string, number, string, number, number][] = [
    ['CuSO4_5H2O', 's:CuSO4', 3.6e-3, 'krystaller', 70, 240], ['NaHCO3', 's:Na2CO3', 5.3e-3, 'pulver', 80, 280], ['CuCO3', 's:CuO', 7e-3, 'pulver', 180, 420], ['KMnO4', 's:MnO2', 2.8e-3, 'krystaller', 200, 380], ['CaCO3', 's:CaO', 8e-3, 'pulver', 700, 1300],
  ];
  it.each(spalt)('%s spaltes ved riktig temperatur', (sub, prod, nok, form, Tmin, Tmaks) => {
    const m = lag([{ sub, g: 1, form }]); let Tstart = 0;
    const t = tidTil(m, (q) => { if (!Tstart && q.mol(prod) > 0.05 * nok) Tstart = q.state.T - 273.15; return q.mol(prod) > nok; }, 600, { dt: 0.5, env: () => ({ ...ROR, heatW: sub === 'CaCO3' ? 150 : 50 }) });
    expect(t).toBeLessThan(600); expect(Tstart).toBeGreaterThan(Tmin); expect(Tstart).toBeLessThan(Tmaks);
  });
  it('hydrogen gir et kort smell', () => {
    const m = lag([], { gass: { H2: 1.2e-3 } }); const t = tidTil(m, (q) => q.mol('g:H2') < 1.2e-4, 5, { env: () => ({ capacity: 0.05, opening: 3, tent: true }) }); expect(t).toBeLessThan(2);
  });
  it('ammoniakk- og hydrogenkloridgass gir ammoniumklorid straks', () => {
    const m = lag([], { gass: { NH3: 1e-3, HCl: 1e-3 } }); tidTil(m, () => false, 3, { env: () => ({ opening: 0 }) });
    expect(m.mol('s:NH4Cl') + m.mol('aq:NH4+')).toBeGreaterThan(8e-4); expect(m.mol('s:NH4Cl')).toBeGreaterThan(5e-4);
  });
});

describe('fortrengning og sidereaksjoner', () => {
  it('kobbertråd i sølvnitrat gir sølv og Cu²⁺ i forholdet 2:1, uten kobber(I)oksid', () => {
    const m = lag([{ sub: 'AgNO3', M: 0.1, mL: 50 }, { sub: 'Cu', g: 2, form: 'trad' }]); tidTil(m, () => false, 600, { dt: 0.5 });
    expect(m.mol('s:Ag')).toBeGreaterThan(5e-4); expect(m.mol('s:Cu2O')).toBeLessThan(1e-7); expect(m.mol('s:Ag') / m.mol('aq:Cu+2')).toBeCloseTo(2, 1);
  });
  it('aluminium i lut løses med kraftig hydrogenutvikling etter en kort ventetid', () => {
    const m = lag([{ sub: 'NaOH', M: 2, mL: 50 }, { sub: 'Al', g: 1, form: 'band' }]), n = m.mol('s:Al'), A = m.areal('Al');
    const start = tidTil(m, (q) => q.mol('s:Al') < n - 1e-5, 120, { dt: 0.5 }); expect(start).toBeGreaterThan(1);
    tidTil(m, () => false, 300, { dt: 0.5 });
    // Korrosjonsfarten i 1–2 M NaOH ved romtemperatur er noen tideler mg per cm² og minutt.
    const fart = ((n - m.mol('s:Al')) * 26982) / A / 5; expect(fart).toBeGreaterThan(0.1); expect(fart).toBeLessThan(2); expect(m.state.T).toBeGreaterThan(294);
  });
});
