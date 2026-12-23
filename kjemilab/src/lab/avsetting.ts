/** Avsetting på TLC-plate og kromatografipapir: kapillarrøret som bærer dråpen, og flere små omganger på samme sted. */
import type { Mixture } from '../chem/mixture.ts';
import { hoydeAv } from './catalog.ts';
import { flekkerFra, STARTLINJE, type Flekk } from './kromatografi.ts';
import type { LabObject, Pose, Vec3 } from './types.ts';
import type { World } from './world.ts';

/** Så lenge må en flekk på et par mikroliter tørke før neste omgang legger seg oppå uten å bre seg, s (anslag; etanol på en tynn plate). */
const TORKETID = 5;

/** Et tomt kapillarrør på benken, helst det som alt er brukt til samme løsning. */
export function ledigKapillar(w: World, fra: LabObject): LabObject | undefined {
  const l = [...w.objects.values()].filter((o) => o.type === 'kapillarror' && !o.parent && !w.erOpptatt(o.id) && (!o.mix || o.mix.isEmpty) && (o.state.avsatt === undefined || o.state.avsatt === fra.id));
  return l.find((o) => o.state.avsatt === fra.id) ?? l[0];
}

/** Punktet på startlinja der x går fra 0 (venstre) til 1 (høyre), i verden. Arkene er 4 cm brede. */
export const paaStartlinja = (w: World, ark: LabObject, x: number): Vec3 => w.verdenspunkt(ark.id, [(x - 0.5) * 0.04, STARTLINJE * 0.01, 0]);

/** Kapillarrørets vei: opp fra benken, ned i løsningen, opp igjen og ned på startlinja. t er 0..1. */
export function kapillarvei(w: World, fra: LabObject, ark: LabObject, x: number, start: Pose): (t: number) => Pose {
  const q: Pose['quat'] = [0, 0, 0, 1], L = 0.1, a = w.worldPose(fra.id).pos, topp = a[1] + hoydeAv(fra), linje = paaStartlinja(w, ark, x);
  // Punktene er der spissen skal være. Røret er 10 cm, og i et høyt glass dyppes bare så langt at det kan holdes øverst.
  const P: Vec3[] = [start.pos, [a[0], topp + 0.03, a[2]], [a[0], Math.max(topp - 0.75 * L, a[1] + w.niva(fra) - 0.003), a[2]], [a[0], topp + 0.03, a[2]], [linje[0], linje[1] + 0.05, linje[2]], linje, linje], T = [0, 0.18, 0.34, 0.5, 0.74, 0.86, 1];
  return (t) => {
    let i = 0; while (i < T.length - 2 && t > T[i + 1]) i++;
    const u = Math.min(1, Math.max(0, (t - T[i]) / (T[i + 1] - T[i]))), s = u * u * (3 - 2 * u), p = P[i].map((v, k) => v + (P[i + 1][k] - v) * s) as Vec3;
    return i === 0 ? { pos: p, quat: s < 0.5 ? start.quat : q } : { pos: p, quat: q };
  };
}

/** Flekkene på arket etter at `mL` til er satt av ved `x`. Er det samme løsning på samme sted, blir det mer stoff i den samme flekken. Den blir bare bredere hvis den var våt. */
export function medFlekk(w: World, ark: LabObject, fra: LabObject & { mix: Mixture }, mL: number, x: number): { flekker: Flekk[]; nye: Flekk[] } {
  const alle = (ark.state.flekker ?? []) as Flekk[], samme = (f: Flekk) => f.kilde === fra.id && Math.abs(f.x - x) < 0.03, forrige = alle.find(samme), tlc = ark.type === 'tlcplate';
  const sum = (forrige?.mL ?? 0) + mL, nye = flekkerFra(fra.mix, sum, forrige?.x ?? x, tlc), en = flekkerFra(fra.mix, mL, x, tlc)[0]?.bredde ?? 2, torr = !!forrige && w.t - (forrige.t ?? -99) >= TORKETID;
  for (const f of nye) { f.kilde = fra.id; f.mL = sum; f.t = w.t; if (torr) f.bredde = Math.max(en, forrige!.bredde ?? 0); }
  return { flekker: [...alle.filter((f) => !samme(f)), ...nye], nye };
}
