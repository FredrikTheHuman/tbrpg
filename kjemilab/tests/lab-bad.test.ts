/** Varmebad, isbad og kokeplate under glass som henger i en stativklemme. */
import { describe, expect, it } from 'vitest';
import { badRundt } from '../src/lab/nedsenk.ts';
import type { LabObject } from '../src/lab/types.ts';
import type { Mixture } from '../src/chem/mixture.ts';
import { lagLab, type Lab } from './lab-hjelp.ts';

function klemt(type: string, innhold: Parameters<Lab['ta']>[4]): Lab {
  const l = lagLab(); l.ta('stativ', 'st', 0); l.ta('klemme', 'kl', 0.4); l.gjor({ a: 'plasser', id: 'kl', i: 'st' });
  l.ta(type, 'glass', -0.3, 0.2, innhold); l.gjor({ a: 'plasser', id: 'glass', i: 'kl' }); return l;
}
const glass = (l: Lab) => l.w.objects.get('glass') as LabObject & { mix: Mixture };
const hoyde = (l: Lab) => l.w.objects.get('kl')!.state.hoyde as number;
const vann = (mL: number, T?: number) => [{ sub: 'H2O', mL, T }];

describe('bad under et klemt glass', { timeout: 60000 }, () => {
  it('kolben senkes ned i badet, varmes av det og slutter å varmes når den løftes', () => {
    const l = klemt('rundkolbe', vann(100)); l.ta('glasskar', 'bad', -0.6, 0, vann(1500, 80)); l.gjor({ a: 'plasser', id: 'bad', i: 'kl', slot: 'under' });
    const b = badRundt(l.w, glass(l)); expect(b?.kar.id).toBe('bad'); expect(b!.dyp).toBeGreaterThan(2); // cm under vannflaten
    const E = () => l.T('glass') * 100 + l.T('bad') * 1500, E0 = E(); l.w.step(200); expect(l.T('glass')).toBeGreaterThan(40); expect(l.T('bad')).toBeLessThan(76); expect(E()).toBeLessThan(E0);
    l.gjor({ a: 'sett', id: 'kl', felt: 'hoyde', verdi: 0.4 }); expect(badRundt(l.w, glass(l))).toBeNull(); const T = l.T('glass'); l.w.step(100); expect(l.T('glass')).toBeLessThan(T);
    l.gjor({ a: 'sett', id: 'kl', felt: 'hoyde', verdi: 0.05 }); expect(l.w.worldPose('glass').pos[1]).toBeGreaterThan(l.w.worldPose('bad').pos[1]); expect(hoyde(l)).toBeGreaterThan(0.05); // stopper mot bunnen
  });
  it('vannbad på kokeplate koker etanolen i kolben ved 78 °C, og badet blir aldri varmere enn 100 °C', () => {
    const l = klemt('rundkolbe', [{ sub: 'etanol', mL: 50 }]); l.ta('varmeplate', 'pl', 0.5); l.gjor({ a: 'plasser', id: 'pl', i: 'kl', slot: 'under' }); l.ta('glasskar', 'bad', -0.6, 0, vann(1200)); l.gjor({ a: 'plasser', id: 'bad', i: 'pl' });
    expect(badRundt(l.w, glass(l))?.kar.id).toBe('bad'); l.gjor({ a: 'sett', id: 'pl', felt: 'varme', verdi: 300 }); l.w.step(1500);
    expect(l.T('glass')).toBeGreaterThan(77); expect(l.T('glass')).toBeLessThan(80); expect(l.T('bad')).toBeLessThan(101); expect(l.kjemi()).toContain('koking');
  });
  it('reagensrør i klemme avkjøles i isbad', () => {
    const l = klemt('reagensror', vann(8, 60)); l.ta('begerglass', 'is', -0.6, 0, [{ sub: 'H2O', mL: 100, T: 2 }, { sub: 'H2O', form: 'biter', g: 60, T: -5 }]); l.gjor({ a: 'plasser', id: 'is', i: 'kl', slot: 'under' }); l.w.step(260); expect(l.T('glass')).toBeLessThan(15);
  });
  it('er badet for smalt, blir kolben hengende over kanten, og eleven får vite hvorfor', () => {
    const l = klemt('erlenmeyerkolbe', vann(100)); l.ta('begerglass', 'bad', -0.6, 0, vann(80, 80), { storrelse: '100' }); l.gjor({ a: 'plasser', id: 'bad', i: 'kl', slot: 'under' });
    expect(badRundt(l.w, glass(l))).toBeNull(); expect(l.w.worldPose('glass').pos[1]).toBeGreaterThan(0.06); expect(l.meldinger().join()).toContain('for vid'); l.w.step(60); expect(l.T('glass')).toBeLessThan(21);
  });
  it('kokeplata varmer en klemt kolbe mindre jo høyere den henger', () => {
    const T = [0, 0.01, 0.03, 0.1].map((d) => { const l = klemt('erlenmeyerkolbe', vann(100)); l.ta('varmeplate', 'pl', 0.5); l.gjor({ a: 'plasser', id: 'pl', i: 'kl', slot: 'under' }); l.gjor({ a: 'sett', id: 'kl', felt: 'hoyde', verdi: 0.05 }); l.gjor({ a: 'sett', id: 'pl', felt: 'varme', verdi: 300 }); l.gjor({ a: 'sett', id: 'kl', felt: 'hoyde', verdi: hoyde(l) + d }); l.w.step(600); return l.T('glass'); });
    expect(T[0]).toBeGreaterThan(70); for (let i = 1; i < T.length; i++) expect(T[i]).toBeLessThan(T[i - 1] - 3); expect(T[3]).toBeLessThan(30);
  });
  it('magneten i en kolbe som henger i badet, følger magnetrøreren under', () => {
    const l = klemt('rundkolbe', vann(100)); l.ta('rorermagnet', 'm', 0.7); l.gjor({ a: 'plasser', id: 'm', i: 'glass' }); l.ta('varmeplate', 'pl', 0.5); l.gjor({ a: 'plasser', id: 'pl', i: 'kl', slot: 'under' }); l.ta('glasskar', 'bad', -0.6, 0, vann(1200)); l.gjor({ a: 'plasser', id: 'bad', i: 'pl' }); l.gjor({ a: 'sett', id: 'pl', felt: 'ror', verdi: 500 }); l.w.step(3); expect(l.w.rt('glass').stir).toBeGreaterThan(0.2);
  });
});
