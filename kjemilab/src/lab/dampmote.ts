/** Konsentrert saltsyre og ammoniakk i hvert sitt åpne glass: der dampene møtes, blir det hvit røyk av ammoniumklorid. */
import { Rbar } from '../chem/gases.ts';
import { randvolum } from './catalog.ts';
import { tetthet } from './gasflow.ts';
import { avstandXZ, klem } from './geom.ts';
import { apning } from './transfer.ts';
import type { World } from './world.ts';

/** Så lenge røyken henger etter siste møte, s. */
const HENGER = 0.6;
type Damp = { id: string; p: number; pos: [number, number, number]; r: number };

export function dampmote(w: World): void {
  const syre: Damp[] = [], base: Damp[] = [];
  for (const o of w.beholdere()) {
    const g = o.mix.state.gas, hcl = g.HCl ?? 0, nh3 = g.NH3 ?? 0; if (Math.max(hcl, nh3) < 1e-6 || o.state.knust || o.state.invertert) continue;
    const l = tetthet(w, o); if (l.type !== 'åpen' || l.apning < 0.4) continue;
    const p = (Math.max(hcl, nh3) * Rbar * o.mix.state.T) / (Math.max(0.5, randvolum(o) - o.mix.volume) / 1000), a = apning(w, o); if (p > 0.004) (hcl > nh3 ? syre : base).push({ id: o.id, p, pos: a.pos, r: a.r });
  }
  if (!syre.length || !base.length) return;
  for (const s of syre) {
    // Dampen er tynnet ut til en tredel etter fem centimeter. Glass i ulik høyde gir mindre.
    let rate = 0; for (const b of base) { const gap = Math.max(0, avstandXZ(s.pos, b.pos) - s.r - b.r); rate = Math.max(rate, klem(Math.sqrt(Math.min(s.p, b.p) * 12) * Math.exp(-gap / 0.05 - Math.abs(s.pos[1] - b.pos[1]) / 0.12), 0, 1)); }
    if (rate < 0.04) continue; w.rt(s.id).mem.mote = { til: w.t + HENGER, rate };
    if (w.t - (w.hendelser.get(`${s.id}|NH3-HCl`) ?? -1e9) > 120) w.kjemi(s.id, { t: w.t, kind: 'reaksjon', id: 'NH3-HCl', navn: 'Ammoniakk og hydrogenklorid', type: ['syre-base', 'syntese'], ligning: 'NH₃(g) + HCl(g) → NH₄Cl(s)', tekst: 'Det dannes hvit røyk av ammoniumklorid der dampene fra de to glassene møtes.' });
    w.hendelser.set(`${s.id}|NH3-HCl`, w.t);
  }
}
