/** Løst filterpapir: veies på urglass, legges i trakten, løftes ut med bunnfallet og tørkes. */
import { describe, expect, it } from 'vitest';
import { World } from '../src/lab/world.ts';
import { masse } from '../src/lab/instruments.ts';
import { PAPIR_G } from '../src/lab/filterpapir.ts';
import { lagLab, type Lab } from './lab-hjelp.ts';

const S = (l: Lab, id: string) => l.w.objects.get(id)!.state;
const gram = (l: Lab, id: string, sub: string) => l.w.analyse(id).solids.filter((s) => s.id === sub).reduce((a, s) => a + s.g, 0);

describe('løst filterpapir', { timeout: 60000 }, () => {
  it('papiret veier litt over 1 g og har 4–8 % vann fra lufta', () => {
    const l = lagLab(); l.ta('urglass', 'u', 0); l.gjor({ a: 'sett', id: 'u', felt: 'papir', verdi: true }); l.w.step(1);
    const vann = masse(l.w, 'u') - 18 - PAPIR_G; expect(vann / PAPIR_G).toBeGreaterThan(0.04); expect(vann / PAPIR_G).toBeLessThan(0.08);
  });
  it('papiret tørker i skapet og trekker til seg fuktighet igjen i rommet', () => {
    const l = lagLab(); l.ta('torkeskap', 's', 0.5, 0, undefined, { state: { pa: true, mal: 105 } }); l.ta('urglass', 'u', -0.3); l.gjor({ a: 'sett', id: 'u', felt: 'papir', verdi: true });
    l.gjor({ a: 'sett', id: 's', felt: 'dor', verdi: true }); l.gjor({ a: 'plasser', id: 'u', i: 's' }); l.gjor({ a: 'sett', id: 's', felt: 'dor', verdi: false }); l.w.step(2400);
    expect(masse(l.w, 'u') - 18 - PAPIR_G).toBeLessThan(0.006);
    l.gjor({ a: 'sett', id: 's', felt: 'dor', verdi: true }); l.gjor({ a: 'løsne', id: 'u', til: [-0.3, 0] }); l.w.step(3600);
    expect(masse(l.w, 'u') - 18 - PAPIR_G).toBeGreaterThan(0.05);
  });
  it('papiret flyttes til trakten og tilbake med bunnfallet uten tap, og massen er bevart', () => {
    const l = lagLab(); l.ta('urglass', 'u', -0.4); l.ta('trakt', 't', 0.2, 0, undefined, { state: { filterpapir: false } }); l.gjor({ a: 'sett', id: 'u', felt: 'papir', verdi: true });
    const alt = () => masse(l.w, 'u') + masse(l.w, 't'), m0 = alt(); l.spill({ a: 'hell', fra: 'u', til: 't', medPapir: true });
    expect(S(l, 't').filterpapir).toBe(true); expect(S(l, 'u').papir).toBe(false); expect(Math.abs(alt() - m0)).toBeLessThan(0.07); // fuktigheten i papiret regnes ikke med i trakten
    l.gjor({ a: 'tilsett', til: 't', hva: { sub: 'BaSO4', g: 0.5, form: 'pulver' } }); l.spill({ a: 'hell', fra: 't', til: 'u', medPapir: true });
    expect(gram(l, 'u', 'BaSO4')).toBeCloseTo(0.5, 6); expect(l.mix('t').isEmpty).toBe(true); expect(S(l, 't').filterpapir).toBe(false); expect(S(l, 'u').papir).toBe(true);
    const w = new World(); w.restore(l.w.serialize()); expect(masse(w, 'u')).toBeCloseTo(masse(l.w, 'u'), 6);
  });
  it('skraper du bunnfallet av papiret, sitter noen milligram igjen', () => {
    const l = lagLab(); l.ta('urglass', 'u', -0.4); l.ta('trakt', 't', 0.2); l.gjor({ a: 'tilsett', til: 't', hva: { sub: 'BaSO4', g: 1.167, form: 'pulver' } }); l.spill({ a: 'hell', fra: 't', til: 'u' });
    const igjen = gram(l, 't', 'BaSO4'); expect(igjen).toBeGreaterThan(0.005); expect(igjen).toBeLessThan(0.03); expect(gram(l, 'u', 'BaSO4') + igjen).toBeCloseTo(1.167, 6);
    // Det samme skjer når papiret tas bort fra urglasset.
    const m = lagLab(); m.ta('urglass', 'u', 0); m.gjor({ a: 'sett', id: 'u', felt: 'papir', verdi: true }); m.gjor({ a: 'tilsett', til: 'u', hva: { sub: 'BaSO4', g: 1, form: 'pulver' } }); m.gjor({ a: 'sett', id: 'u', felt: 'papir', verdi: false });
    expect(gram(m, 'u', 'BaSO4')).toBeGreaterThan(0.98); expect(gram(m, 'u', 'BaSO4')).toBeLessThan(0.996); expect(S(m, 'u').papir).toBe(false);
  });
  it('sier fra når det ikke går', () => {
    const l = lagLab(); l.ta('urglass', 'u', -0.4); l.ta('trakt', 't', 0.2); l.ta('begerglass', 'b', 0.5);
    expect(l.nekt({ a: 'hell', fra: 'u', til: 't', medPapir: true })).toContain('ikke noe filterpapir'); expect(l.nekt({ a: 'hell', fra: 't', til: 'b', medPapir: true })).toContain('Bruk et urglass');
    l.gjor({ a: 'tilsett', til: 't', hva: { sub: 'H2O', mL: 20 } }); expect(l.nekt({ a: 'hell', fra: 't', til: 'u', medPapir: true })).toContain('renne av');
  });
});
