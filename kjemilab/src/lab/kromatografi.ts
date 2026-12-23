/** Kromatografi på papir og tynnsjiktsplate: sett av en flekk fra en løsning, og la løpemidlet skille fargestoffene. */
import type { Mixture } from '../chem/mixture.ts';
import { epsAt, LAMBDA, linearToHex, transmittedRGB } from '../chem/spectra.ts';
import type { LabObject } from './types.ts';

/** Startlinja i cm fra underkanten. */
export const STARTLINJE = 1.5;

export interface Flekk { x: number; y?: number; farge: string; Rf: number; bredde?: number; mengde?: number; stoff?: string; /** Fargeløst stoff som bare synes som en mørk flekk under UV-lampa. */ uv?: boolean }

/**
 * Rf på filterpapir med fortynnet saltvann. Rekkefølgen (briljantblått lengst, så tartrazin, så allurarødt) er kjent fra
 * undervisningsforsøk med konditorfarger. Tallene er typiske og varierer med papir og løpemiddel.
 */
const RF: Record<string, number> = { 'briljantblatt-2': 0.94, 'tartrazin-3': 0.7, 'allurarodt-2': 0.45 };
/** Uten egen verdi: ladde fargestoffer følger vannet, upolare henger igjen på papiret. */
const rf = (id: string, z: number, kow?: number): number => RF[id] ?? RF[Object.keys(RF).find((k) => k.replace(/[-+]\d*$/, '') === id.replace(/[-+]\d*$/, '')) ?? ''] ?? (z !== 0 ? Math.min(0.9, 0.5 + 0.1 * Math.abs(z)) : 0.6 / (1 + 0.4 * Math.sqrt(kow ?? 1)));

/** Fargeløse stoffer med benzenring slukker fluorescensen på TLC-plata. Rf er typiske verdier på silika med etyletanoat og heptan 1:1. */
const UV: Record<string, number> = { salisylsyre: 0.55, acetylsalisylsyre: 0.4, benzosyre: 0.5, metylsalisylat: 0.85, fenol: 0.6, vanillin: 0.45, benzaldehyd: 0.8, acetanilid: 0.3, paracetamol: 0.15, koffein: 0.05 };
const UVION: Record<string, string> = { 'Hsalisylat-': 'salisylsyre', 'acetylsalisylat-': 'acetylsalisylsyre', 'C6H5COO-': 'benzosyre' };
/** De UV-aktive stoffene i en dråpe. Rundt 1 µg må til for at flekken skal synes. */
function uvFlekker(m: Mixture, mL: number, x: number): Flekk[] {
  const n: Record<string, number> = {};
  for (const s of m.analyse().species) { const st = UVION[s.id] ?? s.id; if (UV[st] !== undefined && s.c > 0) n[st] = (n[st] ?? 0) + (s.c * mL) / 1000; }
  const V = m.volume / 1000;
  for (const st in UV) if (m.state.org[st] > 0) n[st] = (n[st] ?? 0) + (m.state.org[st] / V) * (mL / 1000);
  return Object.keys(n).filter((st) => n[st] > 7e-9).map((st) => ({ x, farge: '#ffffff', Rf: UV[st], bredde: +Math.min(6, 2 * Math.sqrt((mL * 1000) / 3 / Math.PI) + 1.6).toFixed(1), mengde: 0, stoff: m.db.stoff.get(st)?.s.navn ?? st, uv: true }));
}
/** Under UV-lampa lyser plata, og UV-aktive stoffer står som mørke flekker. I dagslys synes de ikke. */
export function visUV(flekker: Flekk[], pa: boolean): void {
  for (const f of flekker) if (f.uv) { f.farge = pa ? '#4a3f6b' : '#ffffff'; f.mengde = pa ? 0.8 : 0; }
}

/** Fargestoffene i en dråpe på `mL`, hver med sin farge på papiret. Dråpen brer seg over ca. 0,5 cm², og lyset går gjennom to ganger. */
export function flekkerFra(m: Mixture, mL: number, x: number, tlc = false): Flekk[] {
  const ut: Flekk[] = tlc ? uvFlekker(m, mL, x) : [];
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
