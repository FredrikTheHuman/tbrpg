/**
 * Feilene fagkontrollen av forsøkene fant i strøm, gass og varme. Hver rettelse prøves i nabotilfeller, ikke bare i forsøket der feilen ble sett.
 */
import { describe, expect, it } from 'vitest';
import type { Action } from '../src/lab/types.ts';
import { duggpunkt, gjennomSlange, nySlange } from '../src/lab/gasflow.ts';
import { uvstyrke } from '../src/lab/heat.ts';
import { oppfylt } from '../src/lab/conditions.ts';
import type { Reagens } from '../src/chem/types.ts';
import { lagLab, type Lab } from './lab-hjelp.ts';

const S = (l: Lab, id: string) => l.w.objects.get(id)!.state;
/** Ledninger mellom par av kontakter skrevet som 'id.kontakt'. */
const led = (l: Lab, ...p: string[]) => {
  for (let i = 0; i + 1 < p.length; i += 2) { const [fra, kontaktFra] = p[i].split('.'), [til, kontaktTil] = p[i + 1].split('.'); l.gjor({ a: 'koble', fra, til, med: 'ledning', kontaktFra, kontaktTil } as Action); }
};

describe('smeltesikring etter IEC 60127-2, rask type', () => {
  /** Sekunder til sikringen går når strømforsyningen holder strømmen på I, eller Infinity etter `maks` sekunder. */
  const smeltetid = (In: string, I: number, maks: number): number => {
    const l = lagLab(); l.ta('stromforsyning', 's', -0.4, 0, undefined, { state: { U: 12, pa: true, Imaks: I } }); l.ta('sikring', 'f', 0, 0, undefined, { storrelse: In }); l.ta('motstand', 'r', 0.3, 0, undefined, { storrelse: '1' });
    led(l, 's.pluss', 'f.a', 'f.b', 'r.a', 'r.b', 's.minus');
    const dt = maks > 60 ? 0.2 : 0.01; for (let t = 0; t < maks; t += dt) { l.w.step(dt); if (S(l, 'f').rok) return t + dt; }
    return Infinity;
  };
  it('holder ved 1,5 · In, også når den står lenge', () => { for (const [In, I] of [['0.5', 0.75], ['1', 1.5], ['2', 3]] as const) expect(smeltetid(In, I, 120)).toBe(Infinity); });
  it('går i tide ved 2,1, 2,75 og 4 · In', () => {
    for (const [In, i] of [['0.5', 0.5], ['1', 1]] as const) {
      expect(smeltetid(In, 2.1 * i, 1800)).toBeLessThan(1800);
      const t = smeltetid(In, 2.75 * i, 5); expect(t).toBeGreaterThanOrEqual(0.05); expect(t).toBeLessThan(2);
    }
    const t = smeltetid('0.5', 2, 5); expect(t).toBeGreaterThanOrEqual(0.01); expect(t).toBeLessThan(0.3);
  });
  it('multimeteret: 10 A-inngangen tåler et batteri rett over, mA-inngangen gjør ikke det', () => {
    for (const [modus, batteri, rok] of [['A', '1.5', false], ['A', '9', false], ['mA', '1.5', true], ['mA', '9', true]] as const) {
      const l = lagLab(); l.ta('batteri', 'b', -0.2, 0, undefined, { storrelse: batteri }); l.ta('multimeter', 'm', 0.1, 0, undefined, { state: { modus } });
      led(l, 'b.pluss', 'm.pluss', 'm.minus', 'b.minus'); l.w.step(5); expect([modus, batteri, S(l, 'm').rok]).toEqual([modus, batteri, rok]);
    }
  });
});

describe('rør som løftes opp av karet med åpningen ned', () => {
  /** Et rør fylt under vann, med `mL` hydrogen boblet inn. */
  const samlet = (mL: number, type = 'reagensror', storrelse?: string) => {
    const l = lagLab(); l.ta('glasskar', 'k', 0, 0, [{ sub: 'H2O', mL: 2500 }]); l.ta(type, 'r', 0.4, 0, undefined, { storrelse }); l.ta('gummipropp', 'p', 0.5, 0.2);
    l.gjor({ a: 'plasser', id: 'r', i: 'k', slot: 'oppsamling' }); const ut = l.mix('r').takeVolume(mL); l.mix('k').merge(ut); l.mix('r').state.gas.H2 = mL / 24050; l.w.endret('r'); l.w.step(1); return l;
  };
  const luft = (l: Lab) => ((l.mix('r').state.gas.N2 ?? 0) + (l.mix('r').state.gas.O2 ?? 0)) * 24050;
  it('uten propp renner væska tilbake i karet, og like mye luft kommer inn', () => {
    for (const [mL, type, st] of [[5, 'reagensror', undefined], [12, 'reagensror', undefined], [20, 'malesylinder', '50']] as const) {
      const l = samlet(mL, type, st), V = l.mix('r').volume, kar = l.mix('k').volume; expect(V).toBeGreaterThan(3); l.gjor({ a: 'løsne', id: 'r' });
      expect(l.mix('r').volume).toBeLessThan(0.1); expect(l.mix('k').volume - kar).toBeCloseTo(V, 0); expect(luft(l) / V).toBeGreaterThan(0.9); expect(luft(l) / V).toBeLessThan(1.05);
      l.w.step(5); expect(l.mix('r').state.gas.H2 * 24050).toBeCloseTo(mL, 0); // den lette gassen blir i røret
    }
  });
  it('med propp satt i under vann blir både væska og den rene gassen i røret', () => {
    for (const mL of [5, 12]) {
      const l = samlet(mL), V = l.mix('r').volume; l.gjor({ a: 'plasser', id: 'p', i: 'r', slot: 'munn' }); l.gjor({ a: 'løsne', id: 'r' }); l.w.step(5);
      expect(l.mix('r').volume).toBeCloseTo(V, 1); expect(luft(l)).toBeLessThan(0.1); expect(l.w.sol.length).toBe(0);
      l.gjor({ a: 'løsne', id: 'p' }); expect(l.mix('r').volume).toBeLessThan(0.1); expect(luft(l) / V).toBeGreaterThan(0.9); expect(l.w.sol[0].mL).toBeCloseTo(V, 0); // proppen tas ut mens røret holdes opp ned
    }
  });
  it('et rør som er helt fullt av gass, får ikke inn luft', () => { const l = samlet(0.1), V = l.mix('r').volume; const ut = l.mix('r').takeVolume(V); l.mix('k').merge(ut); l.mix('r').state.gas.H2 = V / 24050; l.w.endret('r'); l.gjor({ a: 'løsne', id: 'r' }); expect(luft(l)).toBeLessThan(0.1); });
  it('proppen kan tas ut igjen under vann uten at noe renner ut', () => { const l = samlet(8), V = l.mix('r').volume; l.gjor({ a: 'plasser', id: 'p', i: 'r', slot: 'munn' }); l.gjor({ a: 'løsne', id: 'p' }); l.w.step(2); expect(l.mix('r').volume).toBeCloseTo(V, 0); expect(luft(l)).toBeLessThan(0.2); });
});

describe('U-rør: det som dannes i den ene armen, er ikke i den andre', { timeout: 60000 }, () => {
  const urør = (sub: string, M: number, U: number, sek: number) => {
    const l = lagLab(); l.ta('stativ', 's', 0); l.ta('klemme', 'kl'); l.gjor({ a: 'plasser', id: 'kl', i: 's' }); l.ta('u-ror', 'u', -0.4, 0, [{ sub, M, mL: 70 }]); l.gjor({ a: 'plasser', id: 'u', i: 'kl' });
    for (const [id, slot] of [['a', 'venstre'], ['c', 'hoyre']]) { l.ta('elektrode', id, 0.4, 0.2, undefined, { state: { sub: 'C' } }); l.gjor({ a: 'plasser', id, i: 'u', slot }); }
    l.ta('stromforsyning', 'f', 0.7, -0.2, undefined, { state: { U, Imaks: 1, pa: true } }); led(l, 'f.pluss', 'a.klemme', 'f.minus', 'c.klemme'); for (let t = 0; t < sek; t++) l.w.step(1); return l;
  };
  it('klor, brom og jod fra anoden reduseres ikke ved katoden', () => {
    for (const [sub, anode] of [['NaCl', 'Cl2/Cl-'], ['KBr', 'Br2/Br-'], ['KI', 'I2/I-']]) {
      const l = urør(sub, sub === 'NaCl' ? 3 : 1, 9, 150), e = l.kjemi().filter((x) => x.startsWith('elektrode:')); expect(e, sub).toContain('elektrode:H+/H2:red'); expect(e.some((x) => x.endsWith(':oks') && x.includes(anode.split('/')[0])), `${sub} ${e}`).toBe(true);
      expect(e.filter((x) => x.endsWith(':red') && x !== 'elektrode:H+/H2:red'), sub).toEqual([]);
    }
  });
  it('i ett og samme glass når kloret katoden når det røres', () => {
    const l = lagLab(); l.ta('begerglass', 'b', 0, 0, [{ sub: 'KI', M: 1, mL: 80 }], { storrelse: '100' }); for (const id of ['a', 'c']) { l.ta('elektrode', id, 0.4, 0.2, undefined, { state: { sub: 'C' } }); l.gjor({ a: 'plasser', id, i: 'b' }); }
    l.ta('stromforsyning', 'f', 0.7, -0.2, undefined, { state: { U: 9, Imaks: 1, pa: true } }); led(l, 'f.pluss', 'a.klemme', 'f.minus', 'c.klemme'); for (let t = 0; t < 150; t++) l.w.step(1); expect(l.kjemi().some((x) => /^elektrode:I(2|3-)\/I-:red/.test(x)), l.kjemi().join()).toBe(true);
  });
});

/** Gram av et fast stoff i glasset. */
const g = (l: Lab, id: string, sub: string) => l.mix(id).analyse().solids.filter((x) => x.id === sub).reduce((a, x) => a + x.g, 0);
const pulver = (sub: string, gram: number, form: Reagens['form'] = 'pulver'): Reagens => ({ sub, g: gram, form });

describe('indikatorpapir i klor og klorin', () => {
  /** Avlesningen av et nytt papir holdt i eller over glasset. */
  const papir = (type: string, innhold: Reagens[], hvor: 'munning' | 'væske', klor = 0, l = lagLab()) => {
    l.ta('reagensror', 'r', 0, 0, innhold); l.w.step(1); if (klor) l.mix('r').addGas('Cl2', klor, 293); l.ta(type, 'p', 0.2, 0, undefined, type === 'lakmuspapir' ? { storrelse: 'blått' } : {});
    l.spill({ a: 'test', verktoy: 'p', i: 'r', hvor }); return { l, tekst: l.w.reading('p')?.tekst, pH: S(l, 'p').pH as number | null };
  };
  it('bleker lakmus og pH-papir, og et bleket papir viser ingen pH', () => {
    for (const type of ['lakmuspapir', 'phpapir']) {
      expect(papir(type, [{ sub: 'H2O', mL: 1 }], 'munning', 3e-4)).toMatchObject({ tekst: 'bleket', pH: null });
      const { l, tekst } = papir(type, [{ sub: 'NaClO', M: 0.6, mL: 4 }], 'væske'); expect(tekst).toBe('bleket');
      l.ta('reagensror', 'syre', 0.4, 0, [{ sub: 'HCl', M: 0.1, mL: 4 }]); expect(l.nekt({ a: 'test', verktoy: 'p', i: 'syre', hvor: 'væske' }), type).toContain('Ta et nytt');
    }
  });
  it('syre, base og hydrogenklorid farger papiret som før', () => {
    expect(papir('phpapir', [{ sub: 'HCl', M: 0.1, mL: 4 }], 'væske').pH).toBe(1); expect(papir('phpapir', [{ sub: 'NaOH', M: 0.1, mL: 4 }], 'væske').pH).toBe(13);
    expect(papir('lakmuspapir', [{ sub: 'HCl', M: 0.1, mL: 4 }], 'væske').tekst).toContain('rød'); expect(papir('phpapir', [{ sub: 'NaClO', M: 0.0005, mL: 4 }], 'væske').tekst).not.toBe('bleket'); // sterkt fortynnet klorin
  });
});

describe('damptemperaturen ved destillasjon er duggpunktet til dampen', () => {
  const C = (x: Record<string, number>) => duggpunkt(x, 1.01325) - 273.15;
  it('gir kokepunktet for rene stoffer', () => { for (const [x, T] of [['H2O', 100], ['etanol', 78.3], ['propanon', 56.1], ['etyletanoat', 77.1]] as const) expect(Math.abs(C({ [x]: 1 }) - T), x).toBeLessThan(0.8); });
  it('ligger mellom kokepunktene når dampen er blandet med vann, og synker når dampen blir rikere', () => {
    for (const x of ['etanol', 'propanon', 'metanol']) { const T = [0.1, 0.3, 0.5, 0.8].map((y) => C({ [x]: y, H2O: 1 - y })); for (let i = 1; i < T.length; i++) expect(T[i], x).toBeLessThan(T[i - 1]); expect(T[0], x).toBeLessThan(99); expect(T[3], x).toBeGreaterThan(C({ [x]: 1 })); }
    expect(C({ etanol: 0.3, H2O: 0.7 })).toBeGreaterThan(90); // dampen over rødvin: uten kolonne viser termometeret godt over 78 °C
  });
  it('er lavere enn begge kokepunktene for azeotropen av etyletanoat og vann', () => { const T = C({ etyletanoat: 0.69, H2O: 0.31 }); expect(T).toBeGreaterThan(69); expect(T).toBeLessThan(73); });
});

describe('flammen når ikke opp til glasset', () => {
  const vann: Reagens[] = [{ sub: 'H2O', mL: 100 }], glass = { storrelse: '250' };
  const varsler = (l: Lab) => l.meldinger().filter((x) => x.startsWith('Flammen når ikke opp')).length;
  const trefot = (brenner: string, state?: Record<string, unknown>) => { const l = lagLab(); l.ta('trefot', 't', 0); l.ta('begerglass', 'b', 0.3, 0, vann, glass); l.gjor({ a: 'plasser', id: 'b', i: 't' }); l.ta(brenner, 'a', 0.5, 0, undefined, { state }); l.gjor({ a: 'plasser', id: 'a', i: 't', slot: 'under' }); l.gjor({ a: 'tenn', id: 'a' }); l.w.step(30); return l; };
  it('bunsenbrenneren under en trefot varsler ikke, heller ikke med lav flamme', () => { for (const gass of [0.2, 0.5, 1]) expect(varsler(trefot('bunsenbrenner', { luft: 0.6, gass })), String(gass)).toBe(0); });
  it('spritbrenner og telys under en trefot er for lave, og det sies fra', () => { for (const b of ['alkoholbrenner', 'telys']) expect(varsler(trefot(b)), b).toBeGreaterThan(0); });
});

describe('glass over et brennende lys', () => {
  const slukner = (st: string, klokke?: string) => {
    const l = lagLab(); l.ta('stearinlys', 'lys', 0); l.ta('begerglass', 'g', 0.3, 0, undefined, { storrelse: st }); l.ta('stoppeklokke', 'k', 0.6); l.ta('vekt', 'v', 0.9); l.gjor({ a: 'tenn', id: 'lys' });
    if (klokke === 'v') return l.nekt({ a: 'test', verktoy: 'g', i: 'lys', s: 60, klokke: 'v' });
    l.spill({ a: 'test', verktoy: 'g', i: 'lys', s: 60, klokke }); expect(S(l, 'lys').tent).toBe(false); return S(l, 'k').tid as number;
  };
  it('stoppeklokka stopper når flammen slukner, og et større glass brenner lenger', () => {
    const t = ['250', '400', '600'].map((x) => slukner(x, 'k') as number); expect(t[0]).toBeGreaterThan(6); expect(t[1]).toBeGreaterThan(t[0]); expect(t[2]).toBeGreaterThan(t[1]); expect(t[2]).toBeLessThan(45);
    expect(t[2] / t[0]).toBeGreaterThan(1.7); expect(t[2] / t[0]).toBeLessThan(2.8); // omtrent som volumet av lufta
  });
  it('uten klokke går tida ikke, og bare en stoppeklokke kan ta tida', () => { expect(slukner('250')).toBe(0); expect(slukner('250', 'v')).toContain('kan ikke ta tida'); });
});

describe('hydrogenprøven etter hvor mye luft det er i røret', () => {
  const prove = (luft: number, ekstraO2 = 0) => {
    const l = lagLab(); l.ta('reagensror', 'r', 0); l.ta('treflis', 'f', 0.3, 0, undefined, { state: { tent: true } }); const o = l.w.krev('r'), n = 0.98e-3; o.state.invertert = true; o.state.tett = true;
    l.mix('r').state.gas = { H2: n * (1 - luft - ekstraO2), O2: n * (0.21 * luft + ekstraO2), N2: n * 0.79 * luft }; l.mix('r').state.mem._luft = 1; return (l.spill({ a: 'test', verktoy: 'f', i: 'r' }) as { resultat?: string }).resultat ?? '';
  };
  it('nesten rent hydrogen brenner rolig i åpningen', () => { for (const luft of [0, 0.05, 0.2]) { const x = prove(luft); expect(x, String(luft)).toContain('rolig'); expect(x).not.toContain('skarpt'); } });
  it('blandet med luft gir det et skarpt pop, og med ren oksygen et smell', () => { for (const luft of [0.4, 0.5, 0.71]) expect(prove(luft), String(luft)).toContain('skarpt pop'); expect(prove(0, 0.33)).toContain('smeller'); });
  it('litt hydrogen i mye luft gir et svakt pop, og nesten ren luft gir ingenting', () => { expect(prove(0.9)).toContain('svakt pop'); expect(prove(0.98)).toContain('brenner som før'); });
});

describe('titrering til et krav uten kulør', { timeout: 60000 }, () => {
  const titrer = (kolbe: Reagens[], byr: Reagens, til: Record<string, unknown>) => {
    const l = lagLab(); l.ta('stativ', 's', 0); l.ta('byretteklemme', 'k', 0.3); l.gjor({ a: 'plasser', id: 'k', i: 's' }); l.ta('byrette', 'by', 0.4, 0, [byr]); l.gjor({ a: 'plasser', id: 'by', i: 'k' });
    l.ta('erlenmeyerkolbe', 'e', -0.4, 0, kolbe, { storrelse: '250' }); l.gjor({ a: 'plasser', id: 'e', i: 'by' }); l.spill({ a: 'rør', id: 'e', s: 5 }); l.spill({ a: 'titrer', byrette: 'by', til: { t: 'farge', obj: 'e', ...til } } as Action, 900);
    const V = l.w.journal.malinger.at(-1)!.verdi; return { l, V };
  };
  const vann: Reagens = { sub: 'H2O', mL: 25 };
  it('stopper der fargen er borte: rosa fenolftalein, blå stivelse-jod og fiolett permanganat', () => {
    const a = titrer([{ sub: 'NaOH', M: 0.1, mL: 20 }, vann, { sub: 'fenolftalein', drops: 3 }], { sub: 'HCl', M: 0.1, mL: 50 }, { metningMax: 0.02 }); expect(a.V).toBeGreaterThan(19.7); expect(a.V).toBeLessThan(20.3);
    const b = titrer([{ sub: 'KIO3', M: 0.005, mL: 20 }, pulver('KI', 1), { sub: 'H2SO4', M: 1, mL: 5 }, { sub: 'stivelse', pst: 1, mL: 2 }], { sub: 'Na2S2O3', M: 0.1, mL: 50 }, { metningMax: 0.04, lyshetMin: 0.9 }); expect(b.V).toBeGreaterThan(5.9); expect(b.V).toBeLessThan(6.15);
    const c = titrer([{ sub: 'KMnO4', M: 0.002, mL: 20 }, { sub: 'H2SO4', M: 1, mL: 10 }], { sub: 'FeSO4', M: 0.02, mL: 50 }, { metningMax: 0.25 }); expect(c.V).toBeGreaterThan(9.7); expect(c.V).toBeLessThan(10.4); // jern(III) gjør løsningen svakt gul
  });
  it('et vindu mellom to farger som bare er noen hundredels milliliter bredt, blir ikke hoppet over', () => {
    const x = titrer([{ sub: 'NaOH', M: 0.1, mL: 20 }, vann, { sub: 'metylrodt', drops: 4 }], { sub: 'HCl', M: 0.1, mL: 50 }, { hue: [350, 40], metningMin: 0.05 }); // vinduet går forbi rødt på fargesirkelen
    expect(x.V).toBeGreaterThan(19.7); expect(x.V).toBeLessThan(20.3); expect(x.l.w.analyse('e').pH!).toBeGreaterThan(3.5);
  });
});

describe('korrosjon i ro', { timeout: 60000 }, () => {
  const salt: Reagens[] = [{ sub: 'H2O', mL: 50 }, pulver('NaCl', 1)], indikator: Reagens[] = [...salt, pulver('K3[Fe(CN)6]', 0.1), { sub: 'fenolftalein', drops: 2 }];
  const Fe = pulver('Fe', 2, 'spiker'), Zn = pulver('Zn', 1, 'strimmel'), Cu = pulver('Cu', 1, 'strimmel');
  const skaal = (innhold: Reagens[], sek = 600) => { const l = lagLab(); l.ta('petriskal', 'p', 0, 0, innhold); for (let t = 0; t < sek; t++) l.w.step(1); return l; };
  const felt = (l: Lab) => l.w.visuell('p').felt ?? [];
  it('fenolftalein blir rosarødt ved katoden, mens resten av løsningen er som før', () => {
    for (const [x, ved] of [[[Fe], 'Fe'], [[Fe, Zn], 'Fe'], [[Fe, Cu], 'Cu']] as [Reagens[], string][]) {
      const l = skaal([...indikator, ...x]), f = felt(l); expect(f.map((q) => q.ved)).toEqual([ved]); expect(f[0].pH).toBeGreaterThan(9); expect(f[0].pH).toBeLessThan(11.5); expect(l.mix('p').pH!).toBeLessThan(8.7);
      expect(oppfylt(l.w, { t: 'farge', obj: 'p', ved: 'katode', hue: [345, 35] })).toBe(true); expect(oppfylt(l.w, { t: 'farge', obj: 'p', hue: [40, 70] })).toBe(true);
    }
  });
  it('det blå sitter på jernet, og verken det blå eller det rosa tåler omrøring', () => {
    const l = skaal([...indikator, Fe]), paa = () => l.mix('p').state.solids.filter((x) => x.sub === 'Fe3[Fe(CN)6]2' && x.paa === 'Fe').reduce((a, x) => a + x.mol, 0), alt = l.mix('p').mol('s:Fe3[Fe(CN)6]2');
    expect(paa() / alt).toBeGreaterThan(0.5); expect(l.w.visuell('p').faste.find((x) => x.sub === 'Fe')!.belegg!.sub).toBe('Fe3[Fe(CN)6]2'); l.spill({ a: 'rør', id: 'p', s: 20 }); expect(paa() / alt).toBeLessThan(0.1); expect(felt(l)).toEqual([]);
  });
  it('uten indikator, uten metall eller i syre er det ikke noe felt', () => {
    expect(felt(skaal([...salt, Fe], 120))).toEqual([]); expect(felt(skaal(indikator, 120))).toEqual([]); expect(felt(skaal([{ sub: 'HCl', M: 0.1, mL: 50 }, { sub: 'fenolftalein', drops: 2 }, Fe], 120))).toEqual([]);
    expect(felt(skaal([...salt, { sub: 'bromtymolblatt', drops: 3 }, Fe], 300)).length).toBe(1); // blått ved katoden
  });
  it('sink får hvitt belegg i saltvann, saktere i rent vann, og fortere sammen med jern', () => {
    const belegg = (x: Reagens[]) => g(skaal(x), 'p', 'Zn(OH)2'), alene = belegg([...salt, Zn]); expect(alene).toBeGreaterThan(3e-6); expect(belegg([salt[0], Zn])).toBeLessThan(0.6 * alene); expect(belegg([...salt, Zn, Fe])).toBeGreaterThan(1.5 * alene);
    expect(g(skaal([{ sub: 'HCl', M: 0.1, mL: 50 }, Zn], 60), 'p', 'Zn(OH)2')).toBe(0);
  });
});

describe('uv-lampa', () => {
  it('lyser sterkest rett under røret og svakt en halv meter unna', () => {
    const z = [0, 0.05, 0.15, 0.3, 0.5].map((x) => uvstyrke([0, 0.02, x])); for (let i = 1; i < z.length; i++) expect(z[i]).toBeLessThan(z[i - 1]); expect(z[4] / z[0]).toBeLessThan(0.15);
  });
  it('bare en plate som ligger ved lampa, viser flekken', () => {
    const synlig = (x: number) => { const l = lagLab(); l.ta('tlcplate', 'p', 0); l.ta('uvlampe', 'uv', x, 0, undefined, { state: { nm: '254' } }); l.ta('reagensror', 'r', 0.3, 0.3, [pulver('salisylsyre', 0.1), { sub: 'etanol', pst: 96, mL: 2 }]); l.w.step(20); l.spill({ a: 'pipetter', fra: 'r', til: 'p', mL: 0.01, x: 0.5 }); l.gjor({ a: 'tenn', id: 'uv' }); l.w.step(1); return (S(l, 'p').flekker as { mengde: number }[])[0].mengde; };
    expect(synlig(0.1)).toBeGreaterThan(0.5); expect(synlig(0.5)).toBe(0); expect(synlig(1)).toBe(0);
  });
});

describe('strømforsyning til 15 V', () => {
  it('kan stilles til 12 og 15 V, men ikke høyere, og strømmen følger Ohms lov', () => {
    const I = (U: number) => { const l = lagLab(); l.ta('stromforsyning', 's', -0.4); l.ta('motstand', 'r', 0.2, 0, undefined, { storrelse: '100' }); led(l, 's.pluss', 'r.a', 'r.b', 's.minus'); l.gjor({ a: 'sett', id: 's', felt: 'U', verdi: U }); l.gjor({ a: 'sett', id: 's', felt: 'pa', verdi: true }); l.w.step(1); return S(l, 's').I as number; };
    for (const U of [6, 12, 15]) expect(I(U), String(U)).toBeCloseTo(U / 100, 2);
    const l = lagLab(); l.ta('stromforsyning', 's', 0); l.gjor({ a: 'sett', id: 's', felt: 'U', verdi: 20 }); expect(S(l, 's').U).toBe(15); // knotten går ikke lenger
  });
});

describe('slemming: lette korn helles av med vannet', { timeout: 60000 }, () => {
  /** Andelen som er igjen av de to stoffene etter tre runder med 50 mL vann. */
  const slem = (a: Reagens, b: Reagens, vent: number) => {
    const l = lagLab(); l.ta('begerglass', 'b', 0, 0, [a, b], { storrelse: '100' }); l.ta('begerglass', 'av', 0.3, 0, undefined, { storrelse: '600' }); const a0 = g(l, 'b', a.sub), b0 = g(l, 'b', b.sub);
    for (let i = 0; i < 3; i++) { l.gjor({ a: 'tilsett', til: 'b', hva: { sub: 'H2O', mL: 50 } }); l.spill({ a: 'rør', id: 'b', s: 4 }); l.w.step(vent); l.spill({ a: 'hell', fra: 'b', til: 'av', dekanter: true }); }
    return [g(l, 'b', a.sub) / a0, g(l, 'b', b.sub) / b0];
  };
  it('kullet følger med vannet, og kobber og sand blir igjen', () => { for (const [tung, vent] of [[pulver('Cu', 1.6), 20], [pulver('SiO2', 5, 'krystaller'), 5]] as const) { const [t, c] = slem(tung, pulver('C', 0.1), vent); expect(t, tung.sub).toBeGreaterThan(0.93); expect(c, tung.sub).toBeLessThan(0.25); } });
  it('finmalte pulvere kan ikke skilles, heller ikke når det ene er et tungt oksid', () => { for (const sub of ['SiO2', 'MnO2', 'CuO']) { const [a, b] = slem(pulver('CaCO3', 2), pulver(sub, 1), 5); expect(Math.abs(a - b), sub).toBeLessThan(0.25); } });
  it('står glasset lenge, har også kullet lagt seg', () => { const [, c] = slem(pulver('Cu', 1.6), pulver('C', 0.1), 600); expect(c).toBeGreaterThan(0.6); });
});

describe('litt fast stoff blir igjen når det flyttes', { timeout: 60000 }, () => {
  const filtrert = (innhold: Reagens[], skyll = 0) => {
    const l = lagLab(); l.ta('stativ', 's', 0); l.ta('stativring', 'ring'); l.gjor({ a: 'plasser', id: 'ring', i: 's' }); l.ta('trakt', 't', 0.3, 0, undefined, { state: { filterpapir: true } }); l.gjor({ a: 'plasser', id: 't', i: 'ring' });
    l.ta('begerglass', 'u', -0.3, 0, undefined, { storrelse: '250' }); l.gjor({ a: 'plasser', id: 'u', i: 't', slot: 'under' }); l.ta('begerglass', 'b', -0.6, 0, innhold, { storrelse: '100' }); l.spill({ a: 'rør', id: 'b', s: 5 }); l.spill({ a: 'filtrer', fra: 'b', trakt: 't' });
    for (let i = 0; i < skyll; i++) { l.gjor({ a: 'tilsett', til: 'b', hva: { sub: 'H2O', mL: 5 } }); l.spill({ a: 'rist', id: 'b', s: 3 }); l.spill({ a: 'filtrer', fra: 'b', trakt: 't' }); } return l;
  };
  const vann: Reagens = { sub: 'H2O', mL: 30 };
  it('noen få prosent henger igjen i glasset, og nesten alt følger med når det skylles', () => {
    for (const sub of ['SiO2', 'CaCO3', 'BaSO4']) { const a = g(filtrert([pulver(sub, 2), vann]), 'b', sub) / 2, b = g(filtrert([pulver(sub, 2), vann], 1), 'b', sub) / 2; expect(a, sub).toBeGreaterThan(0.005); expect(a, sub).toBeLessThan(0.06); expect(b, sub).toBeLessThan(0.1 * a); }
  });
  it('biter henger ikke fast', () => { expect(g(filtrert([pulver('CaCO3', 2, 'biter'), vann]), 'b', 'CaCO3')).toBeLessThan(1e-6); });
});

describe('slangen er full av luft før den er brukt', () => {
  it('de første milliliterne som kommer ut, er luft, og resten er gassen', () => {
    const l = lagLab(); l.ta('erlenmeyerkolbe', 'k', 0); l.ta('gummipropp', 'p', 0.3); const slange = { fra: 'p', til: 'x', med: 'slange' } as never, p = l.w.krev('p'), n = (mL: number) => mL / 24050; nySlange(l.w, p);
    const ut = Array.from({ length: 6 }, () => gjennomSlange(l.w, slange, { CO2: n(1) })), sum = (x: Record<string, number>) => Object.values(x).reduce((a, b) => a + b, 0);
    for (const x of ut) expect(sum(x)).toBeCloseTo(n(1), 8); expect(ut[0].CO2 ?? 0).toBeLessThan(n(0.05)); expect(ut[5].CO2).toBeCloseTo(n(1), 9); // samme mengde kommer ut som går inn
    const luft = ut.reduce((a, x) => a + (x.N2 ?? 0) + (x.O2 ?? 0), 0) * 24050; expect(luft).toBeGreaterThan(2.3); expect(luft).toBeLessThan(3.2);
    nySlange(l.w, p); expect(gjennomSlange(l.w, slange, { CO2: n(1) }).CO2).toBeCloseTo(n(1), 9); // flyttes slangen, er den fortsatt full av gassen
  });
  it('volumet i sprøyta er det samme, men gassen er blandet med litt luft', () => {
    const l = lagLab(); l.ta('erlenmeyerkolbe', 'k', 0, 0, [{ sub: 'HCl', M: 1, mL: 50 }], { storrelse: '250' }); l.ta('gummipropp', 'p', 0.3); l.ta('gassproyte', 'g', 0.5, 0.1); l.gjor({ a: 'tilsett', til: 'k', hva: pulver('CaCO3', 0.25, 'biter') }); l.gjor({ a: 'plasser', id: 'p', i: 'k' }); l.gjor({ a: 'koble', fra: 'p', til: 'g', med: 'slange' });
    for (let t = 0; t < 400; t++) l.w.step(1); const V = l.w.reading('g')!.verdi!, gass = l.mix('g').state.gas; expect(V).toBeGreaterThan(25); expect(V).toBeLessThan(65); expect((gass.N2 ?? 0) * 24050).toBeGreaterThan(2);
  });
});
