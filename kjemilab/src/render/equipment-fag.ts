/** Oppførselen til utstyret i utstyr-fag.glb. Feltene er de i docs/UTSTYR.md, «Tilstand grafikken leser». */
import { Vector3, type Mesh } from 'three';
import { LOFT, loftvinkel, proppMaal } from '../lab/catalog-fag.ts';
import { Fangst, klemAapning } from './equipment-innhold.ts';
import { erMesh } from './equipment-material.ts';
import { klem, mot, ringmerke, tall, type Oppforsel } from './equipment-hjelp.ts';
import { fingerklemme } from './equipment-tilpass.ts';

/** Kjever som følger tingen de holder. hvile = det klemma står på når den er tom. */
const griper = (h: string, v: string, modellert: number, arm: number, tom: number): Oppforsel => (r) => {
  const f = klemAapning(r, h, v, 'x', modellert, arm); let d = -1;
  return (_s, _a, dt, k) => { const m = k.holdt ?? tom; d = d < 0 ? m : mot(d, m, dt, 0.12); f(d); };
};

export const FAG: Record<string, Oppforsel> = {
  trefot: (r) => {
    const nett: Mesh[] = []; r.object.traverse((o) => { if (erMesh(o) && /^(nett|fiberkeramikk)/.test((o.material as { name: string }).name)) nett.push(o); });
    return (_s, _a, _dt, k) => { for (const m of nett) m.visible = !k.utenNett; };
  },

  propp: (r) => { const p = r.del('propp'); return (s, _a, _dt, k) => { const m = proppMaal(k.holdt ?? k.storrelse ?? (s.storrelse as string)); p?.scale.set(m.d / 0.0295, m.h / 0.0265, m.d / 0.0295); }; },

  pipette_liten: (r) => { ringmerke(r);
    const v = { 1: r.vaeske('vaeske1'), 5: r.vaeske('vaeske5') };
    return (_s, _a, _dt, k) => { const n = String(k.storrelse ?? '5') === '1' ? 1 : 5; for (const q of [1, 5] as const) { r.vis('glass' + q, q === n); r.vis('vaeske' + q, q === n); } v[n]?.sett((k.visuell?.lag ?? []).reduce((a, l) => a + l.volume, 0), k.visuell); };
  },

  // Kjeven er foran fjæra og armen bak, så venstre og høyre er byttet om.
  reagensrorklype: griper('arm_v', 'arm_h', 0.0167, 0.062, 0.0167),
  kolbeklemme: fingerklemme(0.0424, 0.056, 0.032),

  pinsett_lang: (r) => {
    const f = new Fangst(r, 'spiss'); let v = 0;
    return (_s, _a, dt, k) => { const b = f.oppdater(k.visuell); v = mot(v, b > 0 ? 1 : 0, dt, 0.08); const w = v * Math.atan((0.0021 - Math.min(0.0045, b) / 2) / 0.245); r.drei('bein_h', -w); r.drei('bein_v', w); };
  },

  laboratorieloft: (r) => {
    const v0 = loftvinkel(LOFT.modell), P = new Map(['topp', 'arm_a_nede', 'arm_a_oppe', 'arm_b_nede', 'arm_b_oppe', 'rull_h_nede', 'rull_v_nede', 'rull_h_oppe', 'rull_v_oppe', 'aksel_h', 'aksel_v', 'spindel'].map((n) => [n, r.del(n)]));
    const sett = (n: string, x: number, y: number) => P.get(n)?.position.set(x, y, 0), W = new Vector3(0, 0, 1), topp = r.anker('topp'); let h = -1;
    return (s, _a, dt) => {
      const mal = klem(tall(s.hoyde, LOFT.modell), LOFT.min, LOFT.maks); h = h < 0 ? mal : mot(h, mal, dt, 0.12); const v = loftvinkel(h), x = (LOFT.arm / 2) * Math.cos(v), y0 = LOFT.lag, y1 = h / 2, y2 = h - LOFT.lag;
      sett('topp', 0, h); topp?.position.set(0, h, 0);
      for (const [t, y] of [['nede', (y0 + y1) / 2], ['oppe', (y1 + y2) / 2]] as const) for (const [a, f] of [['arm_a', 1], ['arm_b', -1]] as const) { sett(`${a}_${t}`, 0, y); P.get(`${a}_${t}`)?.quaternion.setFromAxisAngle(W, f * (v - v0)); }
      for (const [e, f] of [['h', 1], ['v', -1]] as const) { sett(`rull_${e}_nede`, f * x, y0); sett(`rull_${e}_oppe`, f * x, y2); sett(`aksel_${e}`, f * x, y1); }
      sett('spindel', x, y1); r.drei('spindel', (x / 0.0016) * 2 * Math.PI); // 1,6 mm gjengestigning
    };
  },
};
