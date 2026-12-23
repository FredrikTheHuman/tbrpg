/** Motoren bak ekstrautstyret (src/lab/catalog-ekstra.ts), prøvd mot målte tall. Kildene står i docs/FORSOK-NYE-*.md og i koden. */
import { describe, expect, it } from 'vitest';
import type { Reagens } from '../src/chem/types.ts';
import { fargeSett } from '../src/lab/conditions.ts';
import { elokstykkelse } from '../src/lab/eloksering.ts';
import { masse } from '../src/lab/instruments.ts';
import { mulige } from '../src/lab/placement.ts';
import { lagLab, type Lab } from './lab-hjelp.ts';

const mellom = (x: number, a: number, b: number) => { expect(x).toBeGreaterThanOrEqual(a); expect(x).toBeLessThanOrEqual(b); };
const S = (l: Lab, id: string) => l.w.krev(id).state as Record<string, any>;
const gram = (l: Lab, id: string, sub: string) => l.mix(id).analyse().solids.filter((s) => s.id === sub).reduce((a, s) => a + s.g, 0);
const sett = (l: Lab, id: string, felt: string, verdi: unknown) => l.gjor({ a: 'sett', id, felt, verdi: verdi as string });

describe('fotosyntese og celleånding', () => {
  const benk = () => {
    const l = lagLab(); l.ta('erlenmeyerkolbe', 'k', -0.3, 0.2, [{ sub: 'springvann', mL: 100 }, { sub: 'bromtymolblatt', drops: 20 }], { storrelse: '250' }); l.w.step(5);
    l.ta('rorstativ', 'st', 0); return l;
  };
  const ror = (l: Lab, id: string, plante: boolean, folie: boolean) => {
    l.ta('reagensror', id, undefined, 0, undefined, { storrelse: '16x160' }); l.gjor({ a: 'plasser', id, i: 'st' }); l.gjor({ a: 'hell', fra: 'k', til: id, mL: 18 });
    if (plante) { l.ta('vannplante', `${id}p`, 0.4, 0.2); l.gjor({ a: 'plasser', id: `${id}p`, i: id }); }
    l.ta('gummipropp', `${id}g`, 0.5, 0.2); l.gjor({ a: 'plasser', id: `${id}g`, i: id }); if (folie) { l.ta('foliehylse', `${id}f`, 0.4, 0.3); l.gjor({ a: 'plasser', id: `${id}f`, i: id, slot: 'hylse' }); }
  };
  it('i lys går vannet fra gult til blått på en time, i mørket motsatt vei, og uten plante skjer nesten ingenting', () => {
    const l = benk(); mellom(l.mix('k').pH!, 7.2, 7.6); ror(l, 'blaa', true, true); l.gjor({ a: 'tilsett', til: 'k', hva: { sub: 'mineralvann', mL: 0.5 } }); l.gjor({ a: 'rør', id: 'k', s: 5 }); mellom(l.mix('k').pH!, 6, 6.4);
    ror(l, 'lys', true, false); ror(l, 'uten', false, false); l.ta('plantelampe', 'lampe', l.w.worldPose('lys').pos[0] - 0.21); sett(l, 'lampe', 'pa', true); const O = () => l.mix('lys').mol('aq:O2') + l.mix('lys').mol('g:O2'), C = () => { const a = l.mix('lys'); return ['CO2', 'HCO3-', 'CO3-2'].reduce((s, k) => s + a.conc(`aq:${k}`) * a.Vp, 0) + a.mol('g:CO2'); };
    l.w.step(60); const uten = l.mix('uten').pH!, o0 = O(), c0 = C(); expect(fargeSett(l.w, 'lys').hue).toBeLessThan(65);
    let gronn = 0, blaa = 0; for (let t = 60; t < 4800 && !blaa; t += 60) { l.w.step(60); if (!gronn && l.mix('lys').pH! >= 7) gronn = t / 60; if (l.mix('lys').pH! >= 7.6) blaa = t / 60; if (t === 3600) { mellom(l.mix('blaa').pH!, 6.6, 7); expect(Math.abs(l.mix('uten').pH! - uten)).toBeLessThan(0.12); } }
    mellom(gronn, 30, 60); mellom(blaa, 40, 80); expect(fargeSett(l.w, 'lys').hue).toBeGreaterThan(190); expect(S(l, 'lysp').bobler).toBeGreaterThan(0); mellom((O() - o0) / (c0 - C()), 0.9, 1.1);
  }, 120_000);
  it('dobbelt så langt fra lampa går det saktere, og varmt vann dreper planten', () => {
    const fart = (x: number, T = 20) => { const l = lagLab(); l.ta('begerglass', 'g', 0, 0, [{ sub: 'springvann', mL: 200, T }, { sub: 'NaHCO3', g: 0.1 }], { storrelse: '250' }); l.gjor({ a: 'rør', id: 'g', s: 10 }); l.ta('vannplante', 'p', 0.4, 0.3); l.gjor({ a: 'plasser', id: 'p', i: 'g' }); l.ta('plantelampe', 'l', x); sett(l, 'l', 'pa', true); l.w.step(300); return S(l, 'p'); };
    const naer = fart(-0.25).bobler, fjern = fart(-0.6).bobler; expect(naer).toBeGreaterThan(1.3 * fjern); expect(fjern).toBeGreaterThan(0); expect(fart(-0.25, 80).helse).toBeLessThan(0.1);
  }, 60_000);
});

describe('energi i mat', () => {
  const brenn = (storrelse: string) => {
    const l = lagLab(); l.ta('stativ', 's', 0); l.ta('klemme', 'kl'); l.gjor({ a: 'plasser', id: 'kl', i: 's' }); l.ta('erlenmeyerkolbe', 'k', 0.3, 0, [{ sub: 'H2O', mL: 50 }], { storrelse: '100' }); l.gjor({ a: 'plasser', id: 'k', i: 'kl' });
    l.ta('matholder', 'h', 0.5, 0.1); l.ta('mat', 'n', 0.7, 0.1, undefined, { storrelse }); l.gjor({ a: 'plasser', id: 'n', i: 'h' }); const m0 = masse(l.w, 'h'); l.spill({ a: 'tenn', id: 'n' }); l.gjor({ a: 'plasser', id: 'h', i: 'kl', slot: 'under' });
    const t0 = l.w.t; let maks = 0, tid = 0; for (let t = 0; t < 420; t += 5) { l.w.step(5); maks = Math.max(maks, l.T('k')); if (!S(l, 'n').tent && !tid) tid = l.w.t - t0; }
    const dm = m0 - masse(l.w, 'h'); return { dT: maks - 20, tid, dm, kJg: (50 * 4.184 * (maks - 20)) / 1000 / dm, sot: S(l, 'k').sot as number };
  };
  it('en halv cashewnøtt varmer 50 mL vann 18–28 °C, og nøtter gir mer per gram enn potetgull og knekkebrød', () => {
    const nott = brenn('cashewnott'), chips = brenn('potetgull'), brod = brenn('knekkebrod');
    mellom(nott.dT, 18, 28); mellom(nott.tid, 90, 240); mellom(nott.dm, 0.4, 0.47); mellom(nott.kJg, 8, 13); mellom((nott.kJg * nott.dm) / 11.1, 0.33, 0.55); expect(nott.sot).toBeGreaterThan(0.2);
    expect(chips.kJg).toBeLessThan(0.75 * nott.kJg); expect(brod.kJg).toBeLessThan(chips.kJg);
  }, 60_000);
});

describe('lightergass', () => {
  it('0,55 g butan gir 233 mL over vann, og molarmassen blir 58 g/mol', () => {
    const l = lagLab(); l.ta('glasskar', 'kar', 0, 0, [{ sub: 'H2O', mL: 2000 }]); l.ta('malesylinder', 's', 0.4, 0, undefined, { storrelse: '250' }); l.gjor({ a: 'plasser', id: 's', i: 'kar', slot: 'oppsamling' }); l.ta('lighter', 'l', -0.4, 0.1); l.ta('analysevekt', 'v', -0.4, -0.3);
    const vei = () => { sett(l, 'v', 'dor', true); l.gjor({ a: 'plasser', id: 'l', i: 'v' }); sett(l, 'v', 'dor', false); l.w.step(8); const x = l.w.reading('v')!.verdi!; sett(l, 'v', 'dor', true); l.gjor({ a: 'løsne', id: 'l', til: [-0.4, 0.1] }); return x; };
    const m0 = vei(); expect(m0).toBeCloseTo(95, 2); l.gjor({ a: 'koble', fra: 'l', til: 's', med: 'slange' }); sett(l, 'l', 'gass', true); while (S(l, 'l').brenselG > 4.45) l.w.step(0.1); sett(l, 'l', 'gass', false); l.w.step(5); l.gjor({ a: 'koble-fra', fra: 'l', til: 's' });
    const g = m0 - vei(), V = l.w.reading('s')!.verdi!; mellom(g, 0.545, 0.555); mellom(V, 229, 237); mellom((g * 8.314 * 293.15) / ((101325 - 2339) * V * 1e-6), 56.6, 59.6); expect(l.mix('s').mol('g:C4H10') + l.mix('s').mol('g:butan')).toBeGreaterThan(0.009);
  });
});

describe('kobberoksid og karbon i sterk varme', () => {
  it('gir kobber og karbondioksid ved 550–800 °C, og ingenting skjer før røret er over 300 °C', () => {
    const l = lagLab(); l.ta('stativ', 's', 0); l.ta('klemme', 'kl', undefined, 0, undefined, { state: { vinkel: 95 } }); l.gjor({ a: 'plasser', id: 'kl', i: 's' }); l.ta('reagensror', 'r', 0.4, 0, [{ sub: 'CuO', g: 2 }, { sub: 'C', g: 0.2, form: 'pulver' }]); l.gjor({ a: 'plasser', id: 'r', i: 'kl' });
    l.ta('begerglass', 'kalk', 0.4, 0.1, [{ sub: 'Ca(OH)2', M: 0.02, mL: 50 }], { storrelse: '100' }); l.ta('gummipropp', 'p', 0.6); l.gjor({ a: 'plasser', id: 'p', i: 'r' }); l.gjor({ a: 'koble', fra: 'p', til: 'kalk', med: 'slange' }); l.ta('bunsenbrenner', 'b', 0.6, 0.2, undefined, { state: { gass: 1, luft: 1 } }); l.gjor({ a: 'plasser', id: 'b', i: 'kl' });
    const m0 = l.mix('r').vekt(); l.gjor({ a: 'tenn', id: 'b' }); const t0 = l.w.t; let t300 = 0, t550 = 0, maks = 0;
    while (l.w.t - t0 < 300) { l.w.step(3); const T = l.T('r'); maks = Math.max(maks, T); if (T < 300) { expect(gram(l, 'r', 'Cu')).toBeLessThan(0.01); t300 = l.w.t - t0; } if (!t550 && T > 550) t550 = l.w.t - t0; }
    expect(t300).toBeGreaterThan(20); mellom(t550, 45, 180); mellom(maks, 600, 850); mellom(gram(l, 'r', 'Cu'), 1.55, 1.61); mellom(gram(l, 'r', 'C'), 0.03, 0.06); mellom(m0 - l.mix('r').vekt(), 0.5, 0.58); expect(l.mix('kalk').mol('s:CaCO3')).toBeGreaterThan(3e-4);
  }, 60_000);
});

describe('smeltepunkt', () => {
  /** Opptil tre prøver i apparatet. Gir [begynnelse, slutt] slik eleven leser dem av. */
  const smelt = (prover: Reagens[][], start: number, fart: string, til: number): [number, number][] => {
    const l = lagLab(); l.ta('smeltepunktapparat', 'a', 0, 0, undefined, { state: { start, fart } });
    prover.forEach((p, i) => { l.ta('urglass', `u${i}`, 0.4 + 0.15 * i, 0, p); l.ta('kapillarror', `k${i}`, 0.4 + 0.1 * i, 0.2); l.gjor({ a: 'hell', fra: `u${i}`, til: `k${i}` }); mellom(l.mix(`k${i}`).vekt() * 1000, 1, 6); l.gjor({ a: 'plasser', id: `k${i}`, i: 'a' }); });
    sett(l, 'a', 'pa', true); while (S(l, 'a').T < start - 0.1) l.w.step(1); l.w.step(20); sett(l, 'a', 'kjor', true); while (S(l, 'a').T < til) l.w.step(5);
    return prover.map((_, i) => [S(l, `k${i}`).smeltStart, S(l, `k${i}`).smeltSlutt]);
  };
  it('ren benzosyre smelter ved 121–123 °C innenfor én grad, sand og salt endrer ikke det, og 5 % salisylsyre gir lavere og bredere område', () => {
    const [ren, uren, sand] = smelt([[{ sub: 'benzosyre', g: 1 }], [{ sub: 'benzosyre', g: 0.95 }, { sub: 'salisylsyre', g: 0.05 }], [{ sub: 'benzosyre', g: 0.9 }, { sub: 'SiO2', g: 0.1 }, { sub: 'NaCl', g: 0.1 }]], 95, '1', 126);
    mellom(ren[0], 121, 123); mellom(ren[1], 121, 123.5); expect(ren[1] - ren[0]).toBeLessThan(1.5); expect(Math.abs(sand[0] - ren[0])).toBeLessThan(0.5); expect(uren[1]).toBeLessThan(ren[0] - 1); expect(ren[0] - uren[0]).toBeGreaterThan(2); expect(uren[1] - uren[0]).toBeGreaterThan(3);
  }, 60_000);
  it('blandinger av benzosyre og acetanilid følger tabellen til Nichols, og et blandingssmeltepunkt skiller to stoffer med nesten samme smeltepunkt', () => {
    const mol = (x: number): Reagens[] => [{ sub: 'benzosyre', g: 122.12 * (1 - x) * 0.01 }, { sub: 'acetanilid', g: 135.17 * x * 0.01 }], [a, b, c] = smelt([mol(0.05), mol(0.1), mol(0.2)], 75, '2', 124);
    for (const [r, start, slutt, avvik] of [[a, 114, 121, 4], [b, 109, 120, 8], [c, 94, 116, 11]] as const) { expect(Math.abs(r[0] - start)).toBeLessThan(avvik); expect(Math.abs(r[1] - slutt)).toBeLessThan(avvik); }
    const [asa, urea, begge] = smelt([[{ sub: 'acetylsalisylsyre', g: 1 }], [{ sub: 'urea', g: 1 }], [{ sub: 'acetylsalisylsyre', g: 0.5 }, { sub: 'urea', g: 0.5 }]], 75, '2', 140); expect(Math.abs(asa[0] - urea[0])).toBeLessThan(3); expect(begge[0]).toBeLessThan(urea[0] - 15);
  }, 90_000);
  it('for rask oppvarming gir for høy avlesning, og vått stoff kan ikke fylles i røret', () => {
    const [[a], [b]] = [smelt([[{ sub: 'benzosyre', g: 1 }]], 110, '1', 126), smelt([[{ sub: 'benzosyre', g: 1 }]], 110, '10', 135)].map((x) => x[0]); mellom(b - a, 0.7, 4);
    const l = lagLab(); l.ta('urglass', 'u', 0, 0, [{ sub: 'benzosyre', g: 1 }, { sub: 'H2O', mL: 1 }]); l.ta('kapillarror', 'k', 0.2); expect(l.nekt({ a: 'hell', fra: 'u', til: 'k' })).toMatch(/vått/);
  }, 60_000);
});

describe('tynnsjiktkromatografi', () => {
  const STOFF = ['acetylsalisylsyre', 'paracetamol', 'koffein', 'ibuprofen'];
  const plate = (lopemiddel: Reagens[], nm = '254') => {
    const l = lagLab(); STOFF.forEach((sub, i) => l.ta('reagensror', `r${i}`, -0.4 + 0.06 * i, 0.2, [{ sub, g: 0.05 }, { sub: 'etanol', mL: 5 }])); l.w.step(60); l.ta('tlckammer', 'k', 0, 0, lopemiddel, { state: { lokk: false } }); l.ta('tlcplate', 'p', 0.2, 0.2);
    STOFF.forEach((_, i) => l.gjor({ a: 'pipetter', fra: `r${i}`, til: 'p', mL: 0.002 })); l.gjor({ a: 'plasser', id: 'p', i: 'k' }); l.w.step(1); const t0 = l.w.t; while (l.w.reading('p')!.verdi! < 7 && l.w.t - t0 < 1800) l.w.step(10); const min = (l.w.t - t0) / 60;
    l.gjor({ a: 'løsne', id: 'p' }); l.ta('uvlampe', 'uv', 0.3, 0, undefined, { state: { nm } }); sett(l, 'uv', 'pa', true); l.gjor({ a: 'plasser', id: 'p', i: 'uv' }); l.w.step(1);
    const F = S(l, 'p').flekker as { y: number; mengde: number; Rf: number }[]; return { min, F, rf: F.map((f) => (f.y - 1.5) / (S(l, 'p').front - 1.5)) };
  };
  it('Rf i ren etyletanoat er som målt, fronten bruker 12–16 min på 7 cm, og flekkene synes bare ved 254 nm', () => {
    const x = plate([{ sub: 'etyletanoat', mL: 5 }]); mellom(x.min, 12, 16); [0.45, 0.24, 0.08, 0.6].forEach((r, i) => mellom(x.rf[i], r - 0.07, r + 0.07)); expect(x.F.every((f) => f.mengde > 0.5)).toBe(true); expect(plate([{ sub: 'etyletanoat', mL: 5 }], '365').F.every((f) => f.mengde === 0)).toBe(true);
  }, 60_000);
  it('et mer polart løpemiddel flytter alle flekkene høyere, og i heptan blir de stående', () => {
    const [a, b, c] = [[{ sub: 'heptan', mL: 5 }], [{ sub: 'heptan', mL: 2.5 }, { sub: 'etyletanoat', mL: 2.5 }], [{ sub: 'etyletanoat', mL: 4.75 }, { sub: 'metanol', mL: 0.25 }]].map((x) => plate(x).rf); a.forEach((r) => expect(r).toBeLessThan(0.05)); mellom(b[1], 0.1, 0.2); c.forEach((r, i) => expect(r).toBeGreaterThan([0.45, 0.24, 0.08, 0.6][i] + 0.05));
  }, 90_000);
  it('ibuprofen er en svak syre som nesten ikke løses i vann, men i lut', () => {
    const l = lagLab(); l.ta('begerglass', 'g', 0, 0, [{ sub: 'ibuprofen', g: 0.2 }, { sub: 'H2O', mL: 100 }]); l.gjor({ a: 'rør', id: 'g', s: 60 }); l.w.step(600); expect(gram(l, 'g', 'ibuprofen')).toBeGreaterThan(0.19); mellom(l.mix('g').pH!, 3.9, 5); l.gjor({ a: 'tilsett', til: 'g', hva: { sub: 'NaOH', M: 1, mL: 5 } }); l.gjor({ a: 'rør', id: 'g', s: 60 }); l.w.step(600); expect(gram(l, 'g', 'ibuprofen')).toBeLessThan(0.01);
  });
});

describe('eloksert aluminium', () => {
  it('oksidlaget følger Faradays lov, tar farge før det tettes, og leder ikke strøm', () => {
    const l = lagLab(); l.ta('begerglass', 's', 0, 0, [{ sub: 'H2SO4', M: 2, mL: 200 }], { storrelse: '250' }); for (const [id, sub] of [['a', 'Al'], ['k', 'C'], ['blank', 'Al']]) l.ta('elektrode', id, -0.3, 0.2, undefined, { state: { sub } });
    l.ta('stromforsyning', 'v', 0.3, -0.2, undefined, { state: { U: 12 } }); l.gjor({ a: 'plasser', id: 'a', i: 's' }); l.gjor({ a: 'plasser', id: 'k', i: 's' }); l.gjor({ a: 'koble', fra: 'v', til: 'a', med: 'ledning', polFra: '+' }); l.gjor({ a: 'koble', fra: 'v', til: 'k', med: 'ledning', polFra: '-' }); sett(l, 'v', 'pa', true);
    l.w.step(1); const m0 = S(l, 'a').masse; let Q = 0; for (let i = 0; i < 70; i++) { l.w.step(30); Q += S(l, 'a').I * 30; } const n = S(l, 'a').belegg.Al2O3; expect(Math.abs(n / (Q / (6 * 96485)) - 1)).toBeLessThan(0.05); mellom(elokstykkelse(l.w.krev('a')), 6, 9); mellom((S(l, 'a').masse - m0) * 1000, 14, 20);
    sett(l, 'v', 'pa', false); l.gjor({ a: 'koble-fra', fra: 'v', til: 'a' }); l.gjor({ a: 'løsne', id: 'a' });
    const bad = (id: string, inn: Reagens[], C: number, min: number) => { l.ta('begerglass', id, 0.5, 0, inn, { storrelse: '250' }); for (const x of ['a', 'blank']) l.gjor({ a: 'plasser', id: x, i: id }); for (let i = 0; i < min * 6; i++) { l.mix(id).state.T = C + 273.15; l.w.step(10); } for (const x of ['a', 'blank']) l.gjor({ a: 'løsne', id: x }); };
    const farget = () => Object.values((S(l, 'a').eloks?.stoff ?? {}) as Record<string, number>).reduce((x, y) => x + y, 0);
    bad('farge', [{ sub: 'alizaringult', mL: 150, T: 65 }], 65, 5); const halv = farget(); bad('farge2', [{ sub: 'alizaringult', mL: 150, T: 65 }], 65, 5); const full = farget(); expect(halv).toBeGreaterThan(0.6 * full); expect(S(l, 'a').farget[2]).toBeLessThan(0.25 * S(l, 'a').farget[0]); expect(S(l, 'blank').farget).toBeUndefined();
    bad('kok', [{ sub: 'H2O', mL: 200, T: 99 }], 99, 10); expect(S(l, 'a').eloks.tett).toBeGreaterThan(0.9); expect(farget()).toBeGreaterThan(0.75 * full); const tett = farget(); bad('vask', [{ sub: 'H2O', mL: 200, T: 65 }], 65, 10); expect(farget()).toBeGreaterThan(0.98 * tett);
    // som katode i saltvann slipper det nesten ikke strøm gjennom, i motsetning til blankt karbon
    l.ta('begerglass', 'salt', -0.5, 0.3, [{ sub: 'NaCl', M: 1, mL: 200 }], { storrelse: '250' }); l.gjor({ a: 'løsne', id: 'k' }); l.gjor({ a: 'plasser', id: 'a', i: 'salt' }); l.gjor({ a: 'plasser', id: 'k', i: 'salt' }); l.gjor({ a: 'koble', fra: 'v', til: 'a', med: 'ledning', polFra: '+' }); sett(l, 'v', 'pa', true); l.w.step(2); expect(Math.abs(S(l, 'a').I)).toBeLessThan(1e-4);
  }, 120_000);
});

describe('små prøver, tørking og veiing', () => {
  it('de tolv brønnene i dryppebrettet er hvert sitt glass', () => {
    const l = lagLab(); l.ta('dryppebrett', 'd', 0); const b = [...l.w.objects.values()].filter((o) => o.parent?.id === 'd').map((o) => o.id); expect(b.length).toBe(12);
    l.gjor({ a: 'tilsett', til: b[0], hva: { sub: 'AgNO3', M: 0.1, drops: 3 } }); l.gjor({ a: 'tilsett', til: b[0], hva: { sub: 'NaCl', M: 0.1, drops: 3 } }); l.gjor({ a: 'tilsett', til: b[1], hva: { sub: 'stivelseslosning', drops: 4 } }); l.gjor({ a: 'tilsett', til: b[1], hva: { sub: 'jodlosning', drops: 1 } }); l.w.step(5);
    expect(gram(l, b[0], 'AgCl')).toBeGreaterThan(0.001); expect(fargeSett(l.w, b[1]).lyshet).toBeLessThan(0.25); expect(l.mix(b[2]).isEmpty).toBe(true);
    l.ta('begerglass', 'g', 0.3, 0, [{ sub: 'H2O', mL: 20 }]); const m = mulige(l.w, 'g', b[3]).find((x) => x.navn.startsWith('Ha 10 dråper'))!; l.gjor(m.action); expect(l.mix(b[3]).volume).toBeCloseTo(0.5, 2);
  });
  it('bariumsulfat tørker til konstant masse ved 105 °C', () => {
    const l = lagLab(); l.ta('torkeskap', 's', 0); sett(l, 's', 'pa', true); l.w.step(1500); mellom(S(l, 's').T, 103, 107); l.ta('urglass', 'u', 0.5, 0, [{ sub: 'BaSO4', g: 1.167 }, { sub: 'H2O', mL: 1.5 }]); expect(l.nekt({ a: 'plasser', id: 'u', i: 's' })).toMatch(/døra/); sett(l, 's', 'dor', true); l.gjor({ a: 'plasser', id: 'u', i: 's' }); sett(l, 's', 'dor', false);
    l.w.step(300); expect(l.mix('u').vekt()).toBeGreaterThan(1.3); l.w.step(1500); const m1 = l.mix('u').vekt(); l.w.step(900); expect(l.mix('u').vekt()).toBeCloseTo(1.167, 2); expect(Math.abs(l.mix('u').vekt() - m1)).toBeLessThan(0.002);
  });
  it('vannfritt kobbersulfat tar opp fuktighet i lufta, men ikke i eksikkatoren', () => {
    const l = lagLab(); for (const id of ['luft', 'tørr']) l.ta('digel', id, id === 'luft' ? 0 : 0.2, 0, [{ sub: 'CuSO4', g: 1.3 }]); l.ta('eksikkator', 'e', -0.4); sett(l, 'e', 'lokk', false); l.gjor({ a: 'plasser', id: 'tørr', i: 'e' }); sett(l, 'e', 'lokk', true); l.w.step(3600);
    expect(l.mix('luft').vekt()).toBeGreaterThan(1.33); expect(Math.abs(l.mix('tørr').vekt() - 1.3)).toBeLessThan(0.002); mellom(S(l, 'e').torkemiddel, 0.9, 1);
  });
  it('analysevekta viser milligram, trekk med døra åpen og for lite for varme prøver', () => {
    const l = lagLab(); l.ta('analysevekt', 'v', 0); sett(l, 'v', 'dor', true); l.ta('digel', 'd', 0.4, 0, [{ sub: 'SiO2', g: 1 }]); l.gjor({ a: 'plasser', id: 'd', i: 'v' }); sett(l, 'v', 'dor', false); l.w.step(8); const m = masse(l.w, 'd'), les = () => l.w.reading('v')!.verdi!; expect(l.w.reading('v')!.tekst).toMatch(/,\d{3}$/); expect(Math.abs(les() - m)).toBeLessThan(0.0015);
    sett(l, 'v', 'dor', true); const x: number[] = []; for (let i = 0; i < 20; i++) { l.w.step(0.5); x.push(les()); } mellom(Math.max(...x) - Math.min(...x), 0.002, 0.03);
    sett(l, 'v', 'dor', false); l.mix('d').state.T += 150; l.w.step(3); expect(m - les()).toBeGreaterThan(0.005); expect(l.meldinger().some((t) => /varm/.test(t))).toBe(true);
  });
  it('metallstrimmelen leder: lyspæra lyser med kobber, og grafitt har mye større motstand', () => {
    const maal = (sub: string) => { const l = lagLab(); l.ta('metallstrimmel', 's', 0, 0, undefined, { state: { sub } }); l.ta('batteri', 'b', 0.3); l.ta('lyspaere', 'p', -0.3); const k = (fra: string, kontaktFra: string, til: string, kontaktTil: string) => l.gjor({ a: 'koble', fra, til, med: 'ledning', kontaktFra, kontaktTil }); k('b', 'pluss', 's', 'a'); k('s', 'b', 'p', 'pluss'); k('p', 'minus', 'b', 'minus'); l.w.step(3); return { lyser: S(l, 'p').lyser as number, R: S(l, 's').U / S(l, 's').I }; };
    const Cu = maal('Cu'), C = maal('C'); expect(Cu.lyser).toBeGreaterThan(0.1); expect(Cu.R).toBeLessThan(0.01); expect(C.R).toBeGreaterThan(10 * Cu.R);
  });
});

describe('enzymer', () => {
  it('gjær går fortest rundt 35–40 °C og taper seg over 45 °C', () => {
    const V = (T: number) => { const l = lagLab(); l.ta('erlenmeyerkolbe', 'k', 0, 0, [{ sub: 'H2O', mL: 50, T }, { sub: 'glukose', g: 5 }, { sub: 'gjaer', g: 1 }], { storrelse: '100' }); l.gjor({ a: 'rør', id: 'k', s: 5 }); for (let i = 0; i < 30; i++) { l.mix('k').state.T = T + 273.15; l.w.step(10); } return l.mix('k').mol('aq:etanol'); };
    const [a, b, c, d] = [20, 38, 46, 52].map(V); mellom(b / a, 2.5, 5); expect(c).toBeLessThan(0.6 * b); expect(d).toBeLessThan(0.1 * b);
  });
  it('stivelse med amylase gir jodprøver som går fra blåsvart via rødbrunt til gult', () => {
    const l = lagLab(); l.ta('reagensror', 'r', 0, 0, [{ sub: 'stivelseslosning', mL: 5 }, { sub: 'buffer-7', mL: 1 }]); l.mix('r').state.T = 310; l.gjor({ a: 'tilsett', til: 'r', hva: { sub: 'amylaselosning', mL: 2 } }); const F: { hue: number | null; lyshet: number }[] = [];
    for (let i = 0; i < 12; i++) { l.ta('urglass', `u${i}`, -0.5 + 0.08 * i, 0.3, [{ sub: 'jodlosning', drops: 2 }]); l.gjor({ a: 'pipetter', fra: 'r', til: `u${i}`, mL: 0.05 }); l.w.step(1); F.push(fargeSett(l.w, `u${i}`)); for (let t = 0; t < 4; t++) { l.mix('r').state.T = 310.15; l.w.step(5); } }
    const svart = F.findIndex((f) => f.lyshet > 0.03), gul = F.findIndex((f) => f.lyshet > 0.6); expect(svart).toBeGreaterThan(3); expect(gul).toBeGreaterThan(svart); const rod = F[gul - 1]; expect(rod.lyshet).toBeLessThan(0.4); expect(rod.hue! > 330 || rod.hue! < 30).toBe(true); expect(l.mix('r').mol('aq:maltose')).toBeGreaterThan(1e-4);
  });
});

describe('fri bruk', () => {
  it('handlingene kommer fram uten håndbok', () => {
    const l = lagLab(), har = (a: string, b: string | undefined, re: RegExp) => expect(mulige(l.w, a, b).map((x) => x.navn).join(' | ')).toMatch(re);
    l.ta('urglass', 'u', 0, 0, [{ sub: 'benzosyre', g: 1 }]); l.ta('kapillarror', 'k', 0.1); l.ta('smeltepunktapparat', 'a', 0.3); har('u', 'k', /3 mm/); har('k', 'u', /3 mm/); har('k', 'a', /i hull 1 på smeltepunktapparatet/);
    l.ta('reagensror', 'r', 0.2, 0.2, [{ sub: 'koffein', g: 0.05 }, { sub: 'etanol', mL: 5 }], { storrelse: '16x160' }); l.w.step(20); l.ta('tlcplate', 'p', 0.2, 0.3); har('r', 'p', /startlinja/); l.ta('tlckammer', 'kam', 0.4, 0.3, undefined, { state: { lokk: false } }); har('p', 'kam', /TLC-kammeret/);
    l.ta('vannplante', 'v', -0.5); l.ta('foliehylse', 'f', -0.5, 0.3); har('v', 'r', /Sett hornbladet/); har('f', 'r', /rundt reagensrøret/); l.ta('mat', 'n', -0.7); l.ta('matholder', 'h', -0.7, 0.2); l.ta('lighter', 'l', -0.6, 0.3); har('n', 'h', /på nåla/); har('n', undefined, /Tenn/); har('l', 'n', /Tenn/); har('l', 'r', /slange/);
    l.ta('eksikkator', 'e', 0.7, 0, undefined, { state: { lokk: false } }); l.ta('torkeskap', 't', 0.9, -0.2, undefined, { state: { dor: true } }); l.ta('analysevekt', 'av', 0.7, 0.3, undefined, { state: { dor: true } }); har('u', 'e', /eksikkatoren/); har('u', 't', /nederste hylle i tørkeskapet/); har('u', 'av', /vekta/); har('av', undefined, /Nullstill.*Les av/);
  });
});
