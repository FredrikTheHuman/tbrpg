import { describe, expect, it } from 'vitest';
import { COUPLES } from '../src/chem/data/redox.ts';
import { redoksRater, kombiner, nernst } from '../src/chem/redoxmotor.ts';
import { Attrapp, ubalanse, type Prove } from './redoks-hjelp.ts';

const par = new Map(COUPLES.map((c) => [c.id, c]));
const rater = (p: Prove) => { const a = new Attrapp(p); return redoksRater(a.ctx(0.1), { couples: COUPLES }); };
const kjor = (p: Prove, s: number, dt = 0.1) => {
  const a = new Attrapp(p);
  for (let t = 0; t < s; t += dt) for (const r of redoksRater(a.ctx(dt), { couples: COUPLES })) {
    let xi = r.rate * dt;
    for (const k in r.stoich) if (r.stoich[k] < 0 && k !== 'aq:H+' && k !== 'H2O') xi = Math.min(xi, a.n[k] / -r.stoich[k]);
    if (xi > 0) a.bruk(r.stoich, xi);
  }
  return a;
};

describe('kombinasjon av halvreaksjoner', () => {
  it('alle mulige par gir balanserte ligninger', () => {
    const feil: string[] = [];
    for (const a of COUPLES) for (const b of COUPLES) if (a !== b) {
      const { stoich } = kombiner(a, b), u = ubalanse(stoich);
      if (Object.keys(u).length) feil.push(`${a.id}|${b.id}: ${JSON.stringify(u)}`);
    }
    expect(feil).toEqual([]);
  });
  it('skriver ligningen på vanlig form', () => {
    const r = rater({ n: { 's:Zn': 0.01, 'aq:Cu+2': 0.05 }, pH: 5 });
    expect(r).toHaveLength(1);
    expect(r[0].ligning).toBe('Zn(s) + Cu²⁺(aq) → Zn²⁺(aq) + Cu(s)');
    expect(r[0].effekter).toEqual({ paa: 'Zn', form: 'belegg' });
  });
  it('Nernst: ΔE = 0,059 V per dekade for ett elektron', () => {
    const c = par.get('Ag+/Ag')!;
    const E = (M: number) => nernst(c, () => M, 298.15);
    expect(E(1)).toBeCloseTo(0.7996, 4);
    expect(E(0.1) - E(0.01)).toBeCloseTo(0.0592, 3);
  });
});

// Spenningsrekka: metallet til venstre skal felle ut metallene til høyre, aldri motsatt.
const REKKE: [string, string][] = [['Mg', 'Mg+2'], ['Al', 'Al+3'], ['Mn', 'Mn+2'], ['Zn', 'Zn+2'], ['Fe', 'Fe+2'], ['Cd', 'Cd+2'], ['Co', 'Co+2'], ['Ni', 'Ni+2'], ['Sn', 'Sn+2'], ['Pb', 'Pb+2'], ['Bi', 'Bi+3'], ['Cu', 'Cu+2'], ['Ag', 'Ag+'], ['Hg', 'Hg+2']];
const E0 = (m: string) => COUPLES.find((c) => c.red['s:' + m] && c.n > (m === 'Cu' ? 1 : 0))!.E0;
describe('spenningsrekka', () => {
  const tabell = REKKE.flatMap(([m], i) => REKKE.map(([mm, ion], j) => [m, ion, mm, i, j] as const)).filter((r) => r[3] !== r[4]);
  it.each(tabell)('%s + %s', (metall, ion, produkt, i, j) => {
    const r = rater({ n: { ['s:' + metall]: 0.01, ['aq:' + ion]: 0.01, 'aq:Cl-': 0.01 }, pH: 3 });
    const feller = r.some((q) => (q.stoich['s:' + produkt] ?? 0) > 0);
    // Ioner som i praksis ikke lar seg redusere i vann (Mg²⁺, Al³⁺) har kOx = 0; Mn²⁺ felles bare av edlere metaller i teorien.
    // Naboer med under 0,05 V forskjell (Pb/Sn, Ni/Co, Cu/Bi …) innstiller en likevekt og kan ikke avgjøres med ja/nei.
    if (i > j) { if (E0(metall) - E0(produkt) > 0.05) expect(feller).toBe(false); }
    else if (!['Mg+2', 'Al+3'].includes(ion)) expect(feller).toBe(true);
  });
  it('Cu + 2Ag⁺ går, Cu + Zn²⁺ går ikke, Ag + Cu²⁺ går ikke', () => {
    expect(rater({ n: { 's:Cu': 0.01, 'aq:Ag+': 0.01 }, pH: 5 }).map((r) => r.ligning)).toContain('Cu(s) + 2Ag⁺(aq) → Cu²⁺(aq) + 2Ag(s)');
    expect(rater({ n: { 's:Cu': 0.01, 'aq:Zn+2': 0.01 }, pH: 5 })).toEqual([]);
    expect(rater({ n: { 's:Ag': 0.01, 'aq:Cu+2': 0.01 }, pH: 5 })).toEqual([]);
  });
  it('Cu løses ikke i saltsyre eller fortynnet svovelsyre', () => {
    expect(rater({ n: { 's:Cu': 0.01, 'aq:H+': 0.2, 'aq:Cl-': 0.2 } })).toEqual([]);
    expect(rater({ n: { 's:Cu': 0.01, 'aq:H+': 0.2, 'aq:SO4-2': 0.1 } })).toEqual([]);
  });
});

describe('halogener', () => {
  const X = ['Cl', 'Br', 'I'];
  it.each(X.flatMap((a, i) => X.map((b, j) => [a, b, i < j] as const)).filter((r) => r[0] !== r[1]))('%s₂ + %s⁻', (a, b, gaar) => {
    const r = rater({ n: { [`aq:${a}2`]: 1e-3, [`aq:${b}-`]: 1e-2 }, pH: 6 });
    expect(r.length > 0).toBe(gaar);
  });
});

describe('løsninger', () => {
  const ligninger = (p: Prove) => rater(p).map((r) => r.ligning);
  it('permanganat + jern(II) i syre', () => expect(ligninger({ n: { 'aq:MnO4-': 1e-3, 'aq:Fe+2': 1e-2, 'aq:SO4-2': 0.05 }, pH: 0.5 })).toEqual(['MnO₄⁻(aq) + 5Fe²⁺(aq) + 8H⁺(aq) → Mn²⁺(aq) + 5Fe³⁺(aq) + 4H₂O(l)']));
  it('krom(VI) + jern(II) i syre', () => {
    const r = rater({ n: { 'aq:CrO4-2': 1e-3, 'aq:Fe+2': 1e-2 }, pH: 0.5 });
    expect(r).toHaveLength(1);
    expect(r[0].stoich['aq:Fe+2'] / r[0].stoich['aq:CrO4-2']).toBe(3);
  });
  it('produktet av permanganat + sulfitt avhenger av pH', () => {
    const prod = (pH: number) => { const s = rater({ n: { 'aq:MnO4-': 1e-3, 'aq:SO3-2': 1e-2 }, pH }).sort((a, b) => b.rate - a.rate)[0].stoich; return Object.keys(s).filter((k) => s[k] > 0 && k.includes('Mn')); };
    expect(prod(0.5)).toEqual(['aq:Mn+2']);
    expect(prod(7)).toEqual(['s:MnO2']);
    expect(prod(13.5)).toEqual(['aq:MnO4-2']);
  });
  it('jod + tiosulfat gir tetrationat, klor + tiosulfat gir sulfat', () => {
    expect(ligninger({ n: { 'aq:I2': 1e-3, 'aq:S2O3-2': 1e-2 }, pH: 6 })).toEqual(['I₂(aq) + 2S₂O₃²⁻(aq) → 2I⁻(aq) + S₄O₆²⁻(aq)']);
    expect(ligninger({ n: { 'aq:Cl2': 1e-3, 'aq:S2O3-2': 1e-2 }, pH: 3 }).join()).toMatch(/SO₄²⁻/);
  });
  it('kobber(II) + jodid gir kobber(I)jodid og jod', () => expect(ligninger({ n: { 'aq:Cu+2': 1e-2, 'aq:I-': 0.1 }, pH: 5 })).toEqual(['2Cu²⁺(aq) + 4I⁻(aq) → 2CuI(s) + I₂(aq)']));
  it('kobber(I) disproporsjonerer', () => expect(ligninger({ n: { 'aq:Cu+': 1e-2 }, pH: 3 })).toEqual(['2Cu⁺(aq) → Cu(s) + Cu²⁺(aq)']));
  it('det som er tregt eller inert i virkeligheten skjer ikke', () => {
    for (const n of <Record<string, number>[]>[{ 'aq:SO4-2': 0.1, 'aq:I-': 0.1 }, { 'aq:NO3-': 0.1, 'aq:I-': 0.1 }, { 'aq:NO3-': 0.1, 'aq:Fe+2': 0.1 }, { 'aq:Fe+3': 0.01, 'aq:Br-': 0.1 }, { 'aq:Fe+3': 0.01, 'aq:Cl-': 0.1 }, { 'aq:Ag+': 0.01, 'aq:NO3-': 0.01 }, { 'aq:Cu+2': 0.1, 'aq:Cl-': 0.2 }, { 'aq:Cu+2': 0.1, 'aq:SO4-2': 0.1 }])
      expect(rater({ n, pH: 2 }), JSON.stringify(n)).toEqual([]);
    // Surt permanganat oksiderer ikke fortynnet klorid eller vann merkbart.
    expect(rater({ n: { 'aq:MnO4-': 1e-3, 'aq:Cl-': 0.1 }, pH: 1 })).toEqual([]);
  });
  it('aluminium er passivt i CuSO₄, men reagerer i CuCl₂', () => {
    const r = (cl: number) => rater({ n: { 's:Al': 0.01, 'aq:Cu+2': 0.02, 'aq:Cl-': cl }, pH: 4 })[0].rate;
    expect(r(0.04) / r(0)).toBeGreaterThan(100);
  });
  it('Fe³⁺/I⁻ stopper ved likevekt uten å svinge', () => {
    const a = kjor({ n: { 'aq:Fe+3': 1e-3, 'aq:I-': 1e-3 }, pH: 1.5 }, 200);
    const E1 = nernst(par.get('Fe+3/Fe+2')!, (r) => (a.n[r] ?? 0) / a.V, 298.15), E2 = nernst(par.get('I2/I-')!, (r) => (a.n[r] ?? 0) / a.V, 298.15);
    expect(Math.abs(E1 - E2)).toBeLessThan(0.02);
    expect(a.n['aq:Fe+2']).toBeGreaterThan(5e-4);
  });
  it('store tidssteg overskyter ikke', () => {
    const a = kjor({ n: { 'aq:MnO4-': 1e-4, 'aq:Fe+2': 6e-4 }, pH: 0.5 }, 5, 1);
    expect(a.n['aq:MnO4-']).toBeLessThan(1e-6);
    expect(a.n['aq:Fe+2']).toBeCloseTo(1e-4, 6);
  });
});

describe('hastigheter', () => {
  it('sinkstrimmel i 0,5 M CuSO₄ dekkes (1 µm kobber) på sekunder', () => {
    // 1 µm Cu på 10 cm²: 1e-3 cm³ · 8,96 g/cm³ = 1,4e-4 mol
    const r = rater({ n: { 's:Zn': 0.05, 'aq:Cu+2': 0.05 }, areal: { Zn: 10 }, pH: 4 })[0].rate, t = 1.4e-4 / r;
    expect(t).toBeGreaterThan(2); expect(t).toBeLessThan(40);
  });
  it('permanganat og jern(II) reagerer idet de blandes', () => {
    const a = kjor({ n: { 'aq:MnO4-': 1e-4, 'aq:Fe+2': 6e-4 }, pH: 0.5 }, 3, 0.05);
    expect(a.n['aq:MnO4-']).toBeLessThan(5e-6);
  });
});
