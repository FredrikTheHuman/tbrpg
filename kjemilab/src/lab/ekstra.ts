/** Utstyret i catalog-ekstra.ts, ett steg fram i tid. Kalles fra World etter varmen og før blandingene. */
import { dampmote } from './dampmote.ts';
import { eloksert } from './eloksering.ts';
import { papirluft } from './filterpapir.ts';
import { vannplante } from './fotosyntese.ts';
import { lightergass } from './lightergass.ts';
import { smeltepunktapparat } from './smeltepunkt.ts';
import { eksikkator, torkeskap } from './torking.ts';
import type { LabObject } from './types.ts';
import type { World } from './world.ts';

const STEG: Record<string, (w: World, o: LabObject, dt: number) => void> = { torkeskap, eksikkator, smeltepunktapparat, vannplante, elektrode: eloksert };

export function stegEkstra(w: World, dt: number): void {
  for (const o of w.objects.values()) { const r = w.rt(o.id); if (r.rom) { r.rom = undefined; r.aktivTil = Math.max(r.aktivTil, w.t + 1); } } // det kan være tatt ut
  lightergass(w, dt);
  for (const o of w.objects.values()) { STEG[o.type]?.(w, o, dt); if (o.state.vaat !== undefined && (o.state.vaat -= dt / 400) <= 0) delete o.state.vaat; if (o.state.boyd && !o.mix?.state.solids.length) delete o.state.boyd; } // vannet på en skylt elektrode tørker, også når den står i et glass, og et nytt bånd i tanga er rett
  for (const o of w.objects.values()) if (o.mix && (o.state.rim || o.mix.state.T < 271.5)) rim(w, o, dt);
  papirluft(w, dt); dampmote(w);
}
/** Fukta i lufta fryser til rim på et glass som er kaldere enn 0 °C. Den smelter når glasset blir varmt igjen. */
function rim(w: World, o: LabObject, dt: number): void {
  const T = Math.min(o.mix!.state.T, w.rt(o.id).Tvegg ?? 400), r = o.state.rim ?? 0, n = T < 271.5 && o.mix!.volume > 1 ? Math.min(1, r + (dt / 120) * Math.min(1.5, (273 - T) / 10)) : T > 273.5 ? Math.max(0, r - (dt / 60) * Math.min(2, (T - 273) / 6)) : r;
  if (n > 0) o.state.rim = n; else delete o.state.rim;
}
