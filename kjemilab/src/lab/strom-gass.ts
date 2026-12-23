/** Gass over elektrodene i et U-rør med propp i armene: hver arm har sitt eget gassrom, og gassen går ut gjennom slangen i proppen. */
import type { Mixture } from '../chem/mixture.ts';
import { psatVann, Rbar } from '../chem/gases.ts';
import { randvolum } from './catalog.ts';
import { gjennomSlange, lever, slangeFra } from './gasflow.ts';
import type { LabObject } from './types.ts';
import type { World } from './world.ts';

type Beholder = LabObject & { mix: Mixture };
const ARM = (arm: number) => (arm < 0 ? 'venstre' : 'hoyre');
const propp = (w: World, v: LabObject, arm: string) => w.barn(v.id, `propp_${arm}`)[0];
/** Gassrommet i armen, L. */
const rom = (v: Beholder) => Math.max(0.5, (randvolum(v) - v.mix.volume) / 2) / 1000;

/** Legger gassen i armen når den er tettet med propp. false når armen er åpen. */
export function iArm(w: World, v: Beholder, arm: number, sub: string, mol: number): boolean {
  if (!arm || v.type !== 'u-ror') return false;
  const p = propp(w, v, ARM(arm)); if (!p || p.state.apen) return false;
  const alle = (v.state.armgass ??= {}), n0 = ((w.P - psatVann(v.mix.state.T)) * rom(v)) / (Rbar * v.mix.state.T), g = (alle[ARM(arm)] ??= { N2: 0.79 * n0, O2: 0.21 * n0 });
  g[sub] = (g[sub] ?? 0) + mol;
  return true;
}

export function armgass(w: World, dt: number): void {
  for (const v of w.objects.values()) {
    const alle = v.state.armgass as Record<string, Record<string, number>> | undefined; if (!alle || !v.mix) continue;
    for (const arm in alle) {
      const p = propp(w, v, arm), g = alle[arm]; if (!p) { delete alle[arm]; continue; }
      const T = v.mix.state.T; let n = 0; for (const k in g) n += g[k];
      const V = rom(v as Beholder), P = (n * Rbar * T) / V + psatVann(T), s = slangeFra(w, p.id), over = ((P - w.P) * V) / (Rbar * T);
      if (over <= 0) { if (s) s.slange.mLs = 0; continue; }
      if (s) { // gassen blandes med lufta i armen på veien ut
        const f = Math.min(1, over / n), ut: Record<string, number> = {}; for (const k in g) { ut[k] = g[k] * f; g[k] -= ut[k]; }
        s.slange.mLs = (over * Rbar * w.Tamb * 1000) / w.P / dt;
        const rest = lever(w, s.mot, gjennomSlange(w, s.slange, ut), w.Tamb, dt); if (rest) for (const k in rest) g[k] = (g[k] ?? 0) + rest[k];
      }
      if (P > 1.35 * w.P) {
        w.los(p, undefined, true); delete alle[arm]; w.lyd('smell', v.id, 0.6);
        w.melding('fare', 'Proppen spretter av U-røret! Elektrolysen lager gass, og den må ha en vei ut. Fest en slange til proppen før du slår på strømmen.', v.id);
      }
    }
  }
}
