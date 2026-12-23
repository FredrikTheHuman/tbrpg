/**
 * Funn fra fagkontrollen av elektrokjemien, prøvd i begge utregningene: `chem/electro.ts` (én celle) og elektroder og ledninger på labbenken.
 * E° fra CRC: Fe³⁺/Fe²⁺ 0,771 V, I₂/I⁻ 0,536 V, MnO₄⁻/Mn²⁺ 1,507 V, O₂/H₂O 1,229 V.
 */
import { describe, expect, it } from 'vitest';
import { Mixture } from '../src/chem/mixture.ts';
import { cellespenning, elektrolyse } from '../src/chem/electro.ts';
import type { Reagens } from '../src/chem/types.ts';
import type { Action } from '../src/lab/types.ts';
import { lagLab, type Lab } from './lab-hjelp.ts';

const L = (sub: string, M: number, mL = 100): Reagens => ({ sub, M, mL });
const mix = (r: Reagens[]) => { const m = new Mixture({ T: 298.15 }); for (const q of r) m.add(q); return m; };
const led = (l: Lab, a: string, b: string) => { const [f, kf] = a.split('.'), [t, kt] = b.split('.'); l.gjor({ a: 'koble', fra: f, til: t, med: 'ledning', kontaktFra: kf, kontaktTil: kt } as Action); };
const el = (l: Lab, id: string, i: string, sub: string) => { l.ta('elektrode', id, undefined, undefined, undefined, { state: { sub } }); l.gjor({ a: 'plasser', id, i }); };

/** Halvcelle A og B med saltbro og voltmeter. Gir spenningen (A mot B) fra begge utregningene. */
function celle(a: Reagens[], ea: string, b: Reagens[], eb: string) {
  const c = cellespenning({ mixA: mix(a), elektrodeA: ea, mixB: mix(b), elektrodeB: eb, saltbro: true });
  const l = lagLab(); l.ta('begerglass', 'b1', -0.1, 0, a); l.ta('begerglass', 'b2', 0.1, 0, b); el(l, 'e1', 'b1', ea); el(l, 'e2', 'b2', eb); l.gjor({ a: 'koble', fra: 'b1', til: 'b2', med: 'saltbro' });
  l.ta('multimeter', 'v', 0.4); led(l, 'e1.klemme', 'v.pluss'); led(l, 'e2.klemme', 'v.minus'); l.w.step(4);
  return { c, l, E: c.anode === 'A' ? -c.E : c.E, V: l.w.reading('v')!.verdi! / (l.w.reading('v')!.enhet === 'mV' ? 1000 : 1) };
}

describe('cellespenning når det ene leddet i redoksparet mangler', { timeout: 60000 }, () => {
  it('Fe³⁺ mot I⁻ gir noen tideler volt, ikke 2 V', () => { const { E, V } = celle([L('FeCl3', 0.1)], 'C', [L('KI', 0.1)], 'C'); for (const x of [E, V]) { expect(x).toBeGreaterThan(0.18); expect(x).toBeLessThan(0.6); } });
  it('med begge ledd til stede er den nær E°-forskjellen på 0,24 V', () => { const { E, V } = celle([L('FeCl3', 0.05), L('FeCl2', 0.05)], 'C', [L('KI', 0.1), { sub: 'I2', g: 0.1 }], 'C'); for (const x of [E, V]) { expect(x).toBeGreaterThan(0.12); expect(x).toBeLessThan(0.26); } expect(Math.abs(E - V)).toBeLessThan(0.02); });
  it('permanganat mot jern(II) gir rundt 0,7–1,0 V', () => { const { E, V } = celle([L('KMnO4', 0.02), L('H2SO4', 1, 50)], 'C', [L('FeSO4', 0.1)], 'C'); for (const x of [E, V]) { expect(x).toBeGreaterThan(0.7); expect(x).toBeLessThan(1.05); } });
  it('hydrogenperoksid og klor mot jodid gir positiv spenning', () => { for (const a of [{ sub: 'H2O2', pst: 3, mL: 100 }, { sub: 'klorin', mL: 100 }] as Reagens[]) { const { E, V } = celle([a], 'C', [L('KI', 0.1)], 'C'); for (const x of [E, V]) { expect(x, a.sub).toBeGreaterThan(0.15); expect(x, a.sub).toBeLessThan(1); } } });
});

describe('celler som ikke kan gi strøm', { timeout: 60000 }, () => {
  it('Fe³⁺ (0,77 V) oksiderer ikke vann (1,23 V): 0 V og en forklaring', () => {
    const { c, l, V } = celle([L('FeCl3', 0.05), L('FeCl2', 0.05)], 'C', [L('ZnSO4', 0.1)], 'C'); expect(c.E).toBeLessThan(0.02); expect(c.total ?? '').not.toContain('O₂'); expect(c.merknad).toMatch(/elektroner/); expect(Math.abs(V)).toBeLessThan(0.05); l.w.step(8); expect(l.meldinger().join()).toMatch(/elektroner/);
  });
  it('sink og kobber i ren etanol: 0 V, fordi væsken ikke leder', () => {
    const e = [{ sub: 'etanol', mL: 100 }], { c, l, V } = celle(e, 'Zn', e, 'Cu'); expect(c.E).toBeLessThan(0.02); expect(c.merknad).toContain('leder ikke'); expect(Math.abs(V)).toBeLessThan(0.05); l.w.step(8); expect(l.meldinger().join()).toMatch(/ioner/);
  });
  it('i saltvann gir de samme metallene spenning', () => { const { E, V } = celle([L('NaCl', 1)], 'Zn', [L('NaCl', 1)], 'Cu'); for (const x of [E, V]) { expect(Math.abs(x)).toBeGreaterThan(0.6); expect(Math.abs(x)).toBeLessThan(1.15); } });
  it('i en upolar væske får eleven vite at det ikke er ioner', () => {
    const l = lagLab(); l.ta('begerglass', 'b', 0, 0, [{ sub: 'heksan', mL: 150 }]); el(l, 'a', 'b', 'C'); el(l, 'c', 'b', 'C'); l.ta('stromforsyning', 's', 0.5, 0, undefined, { state: { U: 12, pa: true } }); led(l, 's.pluss', 'a.klemme'); led(l, 's.minus', 'c.klemme'); l.w.step(8); expect(Math.abs(l.w.objects.get('s')!.state.I)).toBeLessThan(1e-6); expect(l.meldinger().join()).toContain('upolar');
  });
});

/** Andelen av anodestrømmen som gir klor (electro.ts), og gassen ved anoden på labbenken: hvilken, og hvor stor del av strømmen den svarer til. */
function anodegass(M: number, U: number): { klor: number; sub: string; del: number; kjemi: string[] } {
  const m = mix([L('NaCl', M)]), gass: Record<string, number> = {}, anode = { sub: 'C' }, katode = { sub: 'C' };
  for (let i = 0; i < 30; i++) { const r = elektrolyse({ mix: m, anode, katode, U, dt: 1 }); for (const q of r.anode) gass[q.id] = (gass[q.id] ?? 0) + q.andel; }
  const l = lagLab(); l.ta('begerglass', 'b', 0, 0, [L('NaCl', M, 150)]); el(l, 'a', 'b', 'C'); el(l, 'c', 'b', 'C'); l.ta('stromforsyning', 's', 0.5, 0, undefined, { state: { U, Imaks: 5, pa: true } }); led(l, 's.pluss', 'a.klemme'); led(l, 's.minus', 'c.klemme');
  l.w.step(40); const g = l.w.objects.get('a')!.state.gass, I = l.w.objects.get('s')!.state.I, z = g.sub === 'Cl2' ? 2 : 4;
  return { klor: (gass['Cl2/Cl-'] ?? 0) / 30, sub: g.sub, del: g.mLs / ((I / z / 96485) * 24055), kjemi: l.kjemi() };
}
describe('elektrolyse av natriumkloridløsning på karbon', { timeout: 60000 }, () => {
  // Overspenningen for O₂ på grafitt er rundt 0,5 V ved 1 mA/cm², mot 0,12 V for Cl₂ (Heard og Lennox 2020, Angew. Chem. 59, 18866).
  it.each([3, 6, 12])('1 mol/L ved %d V gir klor, ikke oksygen', (U) => { const x = anodegass(1, U); expect(x.klor).toBeGreaterThan(0.9); expect(x.sub).toBe('Cl2'); expect(x.del).toBeLessThan(1.001); if (U > 3) expect(x.del).toBeGreaterThan(0.85); /* ved svak strøm løses det meste */ expect(x.kjemi).not.toContain('elektrode:O2/H2O:oks'); });
  it('i svært fortynnet løsning (0,01 mol/L) er det mest oksygen', () => { const x = anodegass(0.01, 6); expect(x.klor).toBeLessThan(0.35); expect(x.sub).toBe('O2'); expect(x.kjemi).toContain('elektrode:O2/H2O:oks'); });
});

it('når kretsen er i ro, tas lengre steg uten at Faradays lov brytes', { timeout: 60000 }, () => {
  const l = lagLab(); l.ta('begerglass', 'z', -0.1, 0, [L('ZnSO4', 1, 150)]); l.ta('begerglass', 'k', 0.1, 0, [L('CuSO4', 1, 150)]); el(l, 'ez', 'z', 'Zn'); el(l, 'ek', 'k', 'Cu'); l.gjor({ a: 'koble', fra: 'z', til: 'k', med: 'saltbro' }); l.ta('motstand', 'r', 0.5, 0, undefined, { storrelse: '100' }); led(l, 'ek.klemme', 'r.a'); led(l, 'ez.klemme', 'r.b');
  l.w.step(5); const S = (id: string) => l.w.objects.get(id)!.state, m0 = S('ek').masse; let Q = 0; for (let i = 0; i < 900; i++) { l.w.step(1); Q += S('r').I; }
  expect(l.w.kretsTakt).toBeGreaterThan(0.5); expect(((S('ek').masse - m0) / 63.546) * 2 * 96485 / Q).toBeCloseTo(1, 1); l.gjor({ a: 'koble-fra', fra: 'r', kontaktFra: 'a' }); expect(l.w.kretsTakt).toBeLessThan(0.2); l.w.step(0.5); expect(Math.abs(S('r').I)).toBeLessThan(1e-6);
});

describe('teksten om polene', () => {
  const pol = (ca: number, ea: string, cb: number, eb: string) => cellespenning({ mixA: mix([L('CuSO4', ca)]), elektrodeA: ea, mixB: mix([L('CuSO4', cb)]), elektrodeB: eb, saltbro: true }).merknad!;
  it('to like elektroder skilles på løsningen de står i', () => { for (const [a, b] of [[0.001, 1], [1, 0.001]]) { const t = pol(a, 'Cu', b, 'Cu'); expect(t).toContain('Kobber i den mest fortynnede løsningen er minuspol (anode)'); expect(t).toContain('Kobber i den mest konsentrerte løsningen er plusspol (katode)'); } });
  it('ulike elektroder nevnes bare ved navn', () => { expect(cellespenning({ mixA: mix([L('ZnSO4', 1)]), elektrodeA: 'Zn', mixB: mix([L('CuSO4', 1)]), elektrodeB: 'Cu', saltbro: true }).merknad).toContain('Sink er minuspol (anode), der skjer oksidasjonen. Kobber er plusspol'); });
});

describe('metallioner bundet i komplekser og brunsteinelementet', () => {
  const E = (innh: Reagens[], sub: string) => { const l = lagLab(); l.ta('begerglass', 'b', 0, 0, innh); el(l, 'e', 'b', sub); l.gjor({ a: 'rør', id: 'b', s: 10 }); l.w.step(10); return l.w.objects.get('e')!.state.E as number; };
  // Zn(OH)₄²⁻ + 2e⁻ → Zn + 4OH⁻, E° = −1,199 V (CRC). Hydrogenutvikling på sinken løfter potensialet litt.
  it('sink i lut ligger under −1,2 V, i saltvann rundt −0,85 V', () => { const lut = E([L('KOH', 2), { sub: 'ZnSO4', g: 0.05 }], 'Zn'), salt = E([L('NaCl', 1), { sub: 'ZnSO4', g: 0.05 }], 'Zn'); expect(lut).toBeLessThan(-1.2); expect(lut).toBeGreaterThan(-1.4); expect(salt).toBeGreaterThan(-0.95); });
  // [Cu(NH₃)₄]²⁺: log β₄ = 12,6–13,1, så E faller med rundt 0,35 V i 1 mol/L ammoniakk.
  it('ammoniakk senker potensialet til kobber med flere hundre millivolt', () => { const c = (nh3: number) => cellespenning({ mixA: mix([L('CuSO4', 0.02), ...(nh3 ? [L('NH3', nh3)] : [])]), elektrodeA: 'Cu', mixB: mix([L('CuSO4', 0.02)]), elektrodeB: 'Cu', saltbro: true }); expect(c(0).E).toBe(0); expect(c(2).E).toBeGreaterThan(0.25); expect(c(2).E).toBeLessThan(0.45); expect(c(2).anode).toBe('A'); });
  const element = (salt: Reagens, brunstein: number) => { const l = lagLab(); l.ta('begerglass', 'k', 0, 0, [salt, ...(brunstein ? [{ sub: 'MnO2', g: brunstein }] : [])], { storrelse: '100' }); el(l, 'zn', 'k', 'Zn'); el(l, 'c', 'k', 'C'); l.ta('multimeter', 'v', 0.4); led(l, 'c.klemme', 'v.pluss'); led(l, 'zn.klemme', 'v.minus'); l.w.step(6); return l; };
  const volt = (l: Lab) => { const r = l.w.reading('v')!; return r.verdi! / (r.enhet === 'mV' ? 1000 : 1); };
  it('sink, salmiakk og karbon med brunstein gir 1,5 V. Uten brunstein blir det mindre', () => { expect(volt(element(L('NH4Cl', 2, 60), 5))).toBeGreaterThan(1.45); expect(volt(element(L('NH4Cl', 2, 60), 5))).toBeLessThan(1.65); expect(volt(element(L('NH4Cl', 2, 60), 0))).toBeLessThan(1.25); });
  it('samme element med lut er et alkalisk batteri på rundt 1,5 V', () => { const U = volt(element(L('KOH', 2, 60), 5)); expect(U).toBeGreaterThan(1.35); expect(U).toBeLessThan(1.6); });
  it('elementet driver strøm, og brunstein blir til MnO(OH) etter Faradays lov', () => {
    const l = element(L('NH4Cl', 2, 60), 20); l.ta('motstand', 'r', 0.6, 0, undefined, { storrelse: '100' }); led(l, 'c.klemme', 'r.a'); led(l, 'zn.klemme', 'r.b'); let Q = 0; for (let k = 0; k < 120; k++) { l.w.step(1); Q += Math.abs(l.w.objects.get('r')!.state.I); }
    expect(volt(l)).toBeGreaterThan(0.8); expect(l.mix('k').mol('s:MnO(OH)') / (Q / 96485)).toBeCloseTo(1, 1); expect(l.mix('k').mol('s:MnO(OH)') + l.mix('k').mol('s:MnO2')).toBeCloseTo(20 / 86.94, 4); expect(l.kjemi()).toContain('elektrode:MnO2/MnO(OH):red');
  });
});
