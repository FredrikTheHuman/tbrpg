/** Utstyret i catalog-ekstra.ts, ett steg fram i tid. Kalles fra World etter varmen og før blandingene. */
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
  for (const o of w.objects.values()) { STEG[o.type]?.(w, o, dt); if (o.state.vaat !== undefined && !o.parent && (o.state.vaat -= dt / 400) <= 0) delete o.state.vaat; if (o.state.boyd && !o.mix?.state.solids.length) delete o.state.boyd; } // vannet på en skylt elektrode tørker, og et nytt bånd i tanga er rett
  papirluft(w, dt);
}
