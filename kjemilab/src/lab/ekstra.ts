/** Utstyret i catalog-ekstra.ts, ett steg fram i tid. Kalles fra World etter varmen og før blandingene. */
import { lightergass } from './lightergass.ts';
import type { World } from './world.ts';

export function stegEkstra(w: World, dt: number): void {
  lightergass(w, dt);
}
