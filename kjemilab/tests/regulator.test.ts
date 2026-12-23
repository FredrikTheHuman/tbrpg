/** «auto»: maskiner med ulik fart skal finne et trinn som går glatt, og bli der. */
import { describe, expect, it } from 'vitest';
import { autoStige, fastStige, Regulator, type Trinn } from '../src/render/regulator.ts';

/** Later som en maskin: `gpu` er ms per bilde på «middels» i full oppløsning, `cpu` er ms uansett oppløsning. */
function kjor(r: Regulator, sek: number, m: { gpu: number; cpu?: number; hz?: number; maaler?: boolean; uro?: (t: number) => number }) {
  const takt = 1000 / (m.hz ?? 60), bytter: { t: number; i: number }[] = []; let t = 0, skylder = 0;
  while (t < sek * 1000) {
    const g = m.gpu * r.trinn.kost * (m.uro?.(t / 1000) ?? 1), ms = Math.max(g, m.cpu ?? 4); // bildet vises ved neste takt
    skylder = Math.max(0, skylder) + ms; const n = Math.max(1, Math.ceil(skylder / takt - 1e-6)); const vist = n * takt; skylder = Math.max(0, skylder - vist); t += vist;
    if (r.bilde(vist, m.maaler ? g : undefined)) bytter.push({ t: t / 1000, i: r.i });
  }
  return bytter;
}
const tid = (t: Trinn, gpu: number) => gpu * t.kost;
const start = (niva: string) => { const S = autoStige(); return new Regulator(S, S.findLastIndex((t) => t.niva === niva)); };

describe('regulatoren for bildekvalitet', () => {
  it('stigen går bare oppover i kostnad', () => { const S = autoStige(); for (let i = 1; i < S.length; i++) expect(S[i].kost).toBeGreaterThan(S[i - 1].kost); });

  it.each([['integrert grafikk', 60], ['svak bærbar', 28], ['middels kort', 13], ['kraftig kort', 2]])('%s: når 60 bilder i sekundet innen få sekunder', (_n, gpu) => {
    for (const maaler of [false, true]) { const r = start('middels'); kjor(r, 9, { gpu, maaler }); expect(tid(r.trinn, gpu)).toBeLessThan(16.7); }
  });

  it('svært treg maskin havner på det laveste trinnet', () => { const r = start('middels'); kjor(r, 5, { gpu: 400 }); expect(r.i).toBe(0); });

  it('kraftig kort går helt opp', () => { for (const maaler of [false, true]) { const r = start('middels'); kjor(r, 40, { gpu: 2, maaler }); expect(r.i).toBe(r.stige.length - 1); } });

  it('hopper ikke fram og tilbake når maskinen ligger mellom to trinn', () => {
    for (const maaler of [false, true]) { const r = start('middels'); kjor(r, 20, { gpu: 19, maaler }); const b = kjor(r, 300, { gpu: 19, maaler }); expect(b.length).toBeLessThanOrEqual(maaler ? 2 : 8); }
  });

  it('beholder kvaliteten når det er prosessoren som er flaskehalsen', () => {
    const r = start('middels'), i = r.i; kjor(r, 55, { gpu: 6, cpu: 30 }); expect(r.i).toBeGreaterThanOrEqual(i);
  });

  it('godtar 30 bilder i sekundet når skjermen er låst til det', () => { const r = start('middels'), i = r.i; kjor(r, 50, { gpu: 6, hz: 30 }); expect(r.i).toBeGreaterThanOrEqual(i); });

  it('går ned når et tungt forsøk settes i gang, og opp igjen etterpå', () => {
    const r = start('middels'); kjor(r, 8, { gpu: 12 }); const f = r.i; kjor(r, 10, { gpu: 40 }); expect(r.i).toBeLessThan(f); kjor(r, 120, { gpu: 12 }); expect(r.i).toBeGreaterThanOrEqual(f - 1);
  });

  it('120 Hz-skjerm tvinger ikke kvaliteten ned under det som gir 60', () => { const r = start('middels'), i = r.i; kjor(r, 20, { gpu: 11, hz: 120 }); expect(r.i).toBeGreaterThanOrEqual(i); });

  it('et fast nivå bytter bare oppløsning', () => { const S = fastStige('høy'), r = new Regulator(S, S.length - 1); kjor(r, 10, { gpu: 14 }); expect(r.trinn.niva).toBe('høy'); expect(r.trinn.skala).toBeLessThan(1); });

  it('et opphold teller ikke som et tregt bilde', () => { const r = start('middels'), i = r.i; for (let n = 0; n < 40; n++) { for (let k = 0; k < 10; k++) r.bilde(16.7); r.avbrudd(); r.bilde(900); r.bilde(200); } expect(r.i).toBeGreaterThanOrEqual(i); });
});
