/**
 * Når det renner over: står glasset i en skål eller et kar, havner det der og ikke på benken. Slik kan ei flaske fylles helt til randen,
 * og et reagens kan slippes under vannflata mens rent vann renner ut øverst (Winklers metode).
 */
import type { Mixture } from '../chem/mixture.ts';
import { hellI, sol, stralefarge } from './transfer.ts';
import type { LabObject } from './types.ts';
import type { World } from './world.ts';

type Beholder = LabObject & { mix: Mixture };

/** Skåla eller karet som `o` står i. */
export function fangkar(w: World, o: LabObject): Beholder | null {
  const f = o.parent?.slot === 'bad' ? w.objekt(o.parent.id) : undefined;
  return f?.mix ? (f as Beholder) : null;
}

/** Gjør plass til `mL` som kommer inn nede i væska: like mye av det som er der fra før, blir presset ut over kanten. Bunnfall som har sunket, blir liggende. */
export function gjorPlass(w: World, o: Beholder, mL: number): void {
  const over = mL - w.ledigVolum(o); if (!(over > 1e-6)) return;
  const farge = stralefarge(w, o.id).farge, ut = o.mix.takeVolume(over), kar = fangkar(w, o);
  w.endret(o.id);
  if (kar) hellI(w, kar, ut); else sol(w, w.worldPose(o.id).pos, over, farge);
}
