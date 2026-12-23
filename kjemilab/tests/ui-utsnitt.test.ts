/** «Sett opp»: alt som står på benken, skal synes i den delen av bildet panelet ikke dekker. */
import { describe, expect, it } from 'vitest';
import { FORSOK } from '../src/handbook/index.ts';
import { heleBenken, medAlle, Runner, utsnitt } from '../src/handbook/runner.ts';
import { hoydeAv } from '../src/lab/catalog.ts';
import { World } from '../src/lab/world.ts';

/** Hvor langt ut i bildet punktet havner: 1 er kanten. */
function plass(p: readonly number[], u: ReturnType<typeof heleBenken>, [az, el]: [number, number], v: { fov: number; aspekt: number }) {
  const g = Math.PI / 180, ca = Math.cos(az * g), sa = Math.sin(az * g), ce = Math.cos(el * g), se = Math.sin(el * g), d = p.map((x, i) => x - u.mot[i]), f = d[2] * ca + d[0] * sa, dyp = u.avstand - (f * ce + d[1] * se), t = Math.tan((v.fov * g) / 2);
  return [Math.abs(d[0] * ca - d[2] * sa) / (dyp * t * v.aspekt), Math.abs(d[1] * ce - f * se) / (dyp * t)];
}
const v = { fov: 32, aspekt: 1.04 }; // 1366 × 768 med håndboka åpen
describe('utsnittet av benken', () => {
  it('alle oppsettene i håndboka får plass ved siden av panelet', () => {
    const ute: string[] = [];
    for (const f of FORSOK) {
      const w = new World(); new Runner(w).settOpp(f); const u = heleBenken(w, [0, 14], v);
      for (const o of w.objects.values()) { const p = w.worldPose(o.id), H = hoydeAv(o) / 2, m = plass(p.pos.map((x, i) => x + p.opp[i] * H), u, [0, 14], v); if (Math.max(...m) > 1) ute.push(`${f.id}: ${o.id} ${m.map((x) => x.toFixed(2))}`); }
    }
    expect(ute).toEqual([]);
  });
  it('når et forsøk viser flere ting på nært hold, får alle plass over avspilleren', () => {
    const ute: string[] = [], u16 = { fov: 23.4, aspekt: 2.27 }; let rygget = 0; // 1280 × 720 med avspilleren framme
    for (const f of FORSOK) {
      const w = new World(); new Runner(w).settOpp(f);
      for (const [nr, s] of f.steg.entries()) for (const a of s.handlinger) if (a.a === 'kamera' && a.avstand && Array.isArray(a.mot) && a.mot.length > 1 && typeof a.mot[0] === 'string') {
        const ider = (a.mot as string[]).filter((id) => w.objekt(id)), vinkel = a.vinkel ?? [10, 13], u0 = utsnitt(w, a, u16), u = medAlle(w, ider, u0, u16), avstand = Math.hypot(...u.pos.map((x, i) => x - u.mot[i])); if (u !== u0) rygget++;
        for (const id of ider) { const o = w.objekt(id)!, p = w.worldPose(id), H = hoydeAv(o) / 2, m = plass(p.pos.map((x, i) => x + p.opp[i] * H), { mot: u.mot, avstand }, vinkel, u16); if (Math.max(...m) > 1) ute.push(`${f.id} ${nr + 1}: ${id} ${m.map((x) => x.toFixed(2))}`); }
      }
    }
    expect(ute).toEqual([]); expect(rygget).toBeGreaterThan(50);
  });
  it('er like stort uansett hvor på benken glasset står, og går ikke for nær', () => {
    const en = (x: number) => { const w = new World(); w.do({ a: 'ta-fram', type: 'begerglass', id: 'b', at: [x, 0.05] }, { straks: true }); return heleBenken(w, [0, 14], { fov: 32, aspekt: 1.6 }); };
    expect(en(0).avstand).toBeGreaterThan(0.65); expect(en(0).avstand).toBeLessThan(1.2); expect(Math.abs(en(0).mot[0])).toBeLessThan(0.01); expect(en(0.6).mot[0]).toBeGreaterThan(0.1);
  });
  it('på en smal skjerm rygger kameraet lenger', () => {
    const w = new World(); for (const x of [-0.3, 0.3]) w.do({ a: 'ta-fram', type: 'begerglass', at: [x, 0.05], id: `b${x}` }, { straks: true });
    expect(heleBenken(w, [0, 14], { fov: 32, aspekt: 0.6 }).avstand).toBeGreaterThan(heleBenken(w, [0, 14], { fov: 32, aspekt: 1.6 }).avstand * 1.5);
  });
});
