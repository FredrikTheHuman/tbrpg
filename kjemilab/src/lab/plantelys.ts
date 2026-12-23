/** Hvitt lys fra plantelampa på en ting, skilt fra UV-feltet `lys` i heat.ts. Bare geometri: hva lyset gjør med planten, regnes ut andre steder. */
import { anker } from './catalog.ts';
import type { ObjId } from './types.ts';
import type { World } from './world.ts';

/** Lampehodet: radius (m), effekten som står på lampa (W), synlige fotoner per joule for hvit LED (µmol/J, anslag) og vinkelen lyset peker nedover (grader). */
export const PLANTELAMPE = { R: 0.052, W: 18, foton: 2.5, vinkel: 27 };
/** Fotonstrøm tett inntil lampeglasset, µmol/m² s. Med lysstyrke som går med cos² ut fra midten, er hele fotonstrømmen 2π/3 ganger styrken rett fram. */
const E0 = (PLANTELAMPE.W * PLANTELAMPE.foton * 3) / (2 * Math.PI) / PLANTELAMPE.R ** 2;
/** Vanlig lys i klasserommet, µmol/m² s. */
export const ROMLYS = 5;

/**
 * Fotonstrøm (PAR, 400–700 nm) midt på tingen i µmol/m² s fra alle tente plantelamper. 0 bak foliehylse. Romlyset er ikke med.
 * Et rundt lampehode med radius R lyser som en jevn skive: E = E0 · R²/(R² + d²), ganget med cos² av vinkelen ut fra midten av lyskjegla.
 */
export function plantelys(w: World, id: ObjId): number {
  const o = w.krev(id); for (let x = o; ; x = w.krev(x.parent.id)) { if (w.barn(x.id, 'hylse').length) return 0; if (!x.parent) break; }
  const h = o.mix && !o.mix.isEmpty ? Math.min(0.06, w.niva(o as never) / 2) : 0.04, p = w.verdenspunkt(id, [0, h, 0]); let E = 0;
  for (const l of w.objects.values()) {
    if (l.type !== 'plantelampe' || !l.state.pa) continue;
    const s = l.state.retning === 'venstre' ? -1 : 1, a = anker('plantelampe', 'lys'), q = w.verdenspunkt(l.id, [s * a[0], a[1], s * a[2]]), v = (PLANTELAMPE.vinkel * Math.PI) / 180, r = w.verdenspunkt(l.id, [s * (a[0] + Math.cos(v)), a[1] - Math.sin(v), s * a[2]]);
    const d = [p[0] - q[0], p[1] - q[1], p[2] - q[2]], D = Math.hypot(...d) || 1e-6, c = Math.max(0, (d[0] * (r[0] - q[0]) + d[1] * (r[1] - q[1]) + d[2] * (r[2] - q[2])) / D);
    E += E0 * (Number(l.state.lysstyrke) || 0) * c * c * (PLANTELAMPE.R ** 2 / (PLANTELAMPE.R ** 2 + D * D));
  }
  return E;
}
