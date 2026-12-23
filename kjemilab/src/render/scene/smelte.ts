/** Smeltet salt er en klar væske, ikke en haug pulver. Her blir det til et væskelag, så metallet som dannes under elektrolyse, synes på bunnen. */
import type { LiquidLayerVisual, RGB, VesselVisual } from '../../chem/types.ts';

/** Fargen på smelten, absorpsjon per cm. Smelter av halogenider uten overgangsmetall er ellers nær fargeløse. Anslag etter bilder. */
const KLAR: Record<string, RGB> = { PbBr2: [0.03, 0.22, 1.5], PbI2: [0.1, 1.2, 5], PbCl2: [0.02, 0.06, 0.25], CuCl2: [1.8, 1.1, 1.6] };

const husket = new WeakMap<VesselVisual, VesselVisual>();
/** Det samme utseendet, med smeltet salt som væske. Svaret er `v` selv når ingenting er smeltet, eller når det finnes annen væske i glasset. */
export function medSmelte(v: VesselVisual): VesselVisual {
  if (v.lag.length || !v.faste.some((f) => f.smeltet && !f.metallisk && f.gram > 0.02)) return v;
  let ut = husket.get(v); if (ut) return ut;
  const S = v.faste.filter((f) => f.smeltet && !f.metallisk), V = S.reduce((a, f) => a + f.volum, 0), sigma: RGB = [0, 0, 0];
  for (const f of S) { const k = KLAR[f.sub] ?? (f.farge.map((x) => Math.min(3, 0.02 - 1.2 * Math.log(Math.max(0.05, Math.min(1, x))))) as RGB); for (let i = 0; i < 3; i++) sigma[i] += (k[i] * f.volum) / V; }
  const lag: LiquidLayerVisual = { fase: 'polar', volume: V, sigma, turbiditet: 0, spredfarge: [1, 1, 1], emisjon: [0, 0, 0], n: 1.6, visk: 4 };
  husket.set(v, (ut = { ...v, lag: [lag], faste: v.faste.filter((f) => !S.includes(f)) })); return ut;
}
/** Gass fra en smelte er varm og stiger som en farget sky. Fargen følger av hva gassen tar opp. */
export const varmGassfarge = (s: RGB): RGB => { const m = Math.max(...s, 1e-6); return s.map((x) => 0.55 * Math.exp((-2.6 * x) / m)) as RGB; };
