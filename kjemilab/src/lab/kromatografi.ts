/** Kromatografi på papir og tynnsjiktsplate: sett av en flekk fra en løsning, og la løpemidlet skille fargestoffene. */
import type { Mixture } from '../chem/mixture.ts';
import { epsAt, LAMBDA, linearToHex, transmittedRGB } from '../chem/spectra.ts';
import type { LabObject } from './types.ts';

/** Startlinja i cm fra underkanten. */
export const STARTLINJE = 1.5;

export interface Flekk { x: number; y?: number; farge: string; Rf: number; bredde?: number; mengde?: number; stoff?: string }

/**
 * Rf på filterpapir med fortynnet saltvann. Rekkefølgen (briljantblått lengst, så tartrazin, så allurarødt) er kjent fra
 * undervisningsforsøk med konditorfarger. Tallene er typiske og varierer med papir og løpemiddel.
 */
const RF: Record<string, number> = { 'briljantblatt-2': 0.94, 'tartrazin-3': 0.7, 'allurarodt-2': 0.45 };
/** Uten egen verdi: ladde fargestoffer følger vannet, upolare henger igjen på papiret. */
const rf = (id: string, z: number, kow?: number): number => RF[id] ?? RF[Object.keys(RF).find((k) => k.replace(/[-+]\d*$/, '') === id.replace(/[-+]\d*$/, '')) ?? ''] ?? (z !== 0 ? Math.min(0.9, 0.5 + 0.1 * Math.abs(z)) : 0.6 / (1 + 0.4 * Math.sqrt(kow ?? 1)));

/** Fargestoffene i en dråpe på `mL`, hver med sin farge på papiret. Dråpen brer seg over ca. 0,5 cm², og lyset går gjennom to ganger. */
export function flekkerFra(m: Mixture, mL: number, x: number): Flekk[] {
  const ut: Flekk[] = [];
  for (const s of m.analyse().species) {
    const sp = m.db.spes.get(s.id), b = m.db.comp.get(s.id)?.bands ?? m.db.data.species.find((d) => d.id === s.id)?.bands;
    if (!sp || !b?.length || !(s.c > 0)) continue;
    const k = (2 * s.c * mL) / 0.5, A = LAMBDA.map((l) => k * epsAt(b, l));
    let topp = 0; LAMBDA.forEach((l, i) => { if (l >= 410 && l <= 690) topp = Math.max(topp, A[i]); });
    if (topp < 0.02) continue;
    const f = Math.min(1, 1.2 / topp); // en mettet flekk er like mørk som en enda sterkere
    ut.push({ x, farge: linearToHex(transmittedRGB(A.map((v) => v * f), 1)), Rf: +rf(s.id, sp.z, m.db.comp.get(s.id)?.kow).toFixed(2), bredde: +Math.min(6, 2 * Math.sqrt((mL * 1000) / 3 / Math.PI) + 1.6).toFixed(1), mengde: +Math.min(1, 0.3 + topp).toFixed(2), stoff: s.navn });
  }
  return ut;
}

/** Neste ledige plass langs startlinja, 0..1. */
export function ledigPlassPaaLinja(o: LabObject): number | null {
  const brukt = new Set(((o.state.flekker ?? []) as Flekk[]).map((f) => f.x));
  for (const x of [0.15, 0.38, 0.62, 0.85]) if (![...brukt].some((b) => Math.abs(b - x) < 0.1)) return x;
  return null;
}
