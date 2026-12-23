/** Kromatografi på papir og tynnsjiktsplate: sett av en flekk fra en løsning, og la løpemidlet skille fargestoffene. */
import type { Mixture } from '../chem/mixture.ts';
import { epsAt, LAMBDA, linearToHex, transmittedRGB } from '../chem/spectra.ts';
import { klem } from './geom.ts';
import type { LabObject } from './types.ts';

/** Startlinja i cm fra underkanten. */
export const STARTLINJE = 1.5;

export interface Flekk { /** Stoffet eller ionet i motoren. */ id?: string; x: number; y?: number; farge: string; Rf: number; bredde?: number; mengde?: number; stoff?: string; /** Fargeløst stoff som bare synes som en mørk flekk under UV-lampa. */ uv?: boolean; /** Løsningen den kommer fra, hvor mye som er satt av til sammen, og når. */ kilde?: string; mL?: number; t?: number }

/**
 * Rf på filterpapir med fortynnet saltvann. Rekkefølgen (briljantblått lengst, så tartrazin, så allurarødt) er kjent fra
 * undervisningsforsøk med konditorfarger. Tallene er typiske og varierer med papir og løpemiddel.
 */
const RF: Record<string, number> = { 'briljantblatt-2': 0.94, 'tartrazin-3': 0.7, 'allurarodt-2': 0.45 };
/** Uten egen verdi: ladde fargestoffer følger vannet, upolare henger igjen på papiret. */
const rf = (id: string, z: number, kow?: number): number => RF[id] ?? RF[Object.keys(RF).find((k) => k.replace(/[-+]\d*$/, '') === id.replace(/[-+]\d*$/, '')) ?? ''] ?? (z !== 0 ? Math.min(0.9, 0.5 + 0.1 * Math.abs(z)) : 0.6 / (1 + 0.4 * Math.sqrt(kow ?? 1)));

/** Fargeløse stoffer med benzenring slukker fluorescensen på TLC-plata. Rf er typiske verdier på silika med etyletanoat og heptan 1:1. Ibuprofen er regnet tilbake fra ETYLETANOAT. */
const UV: Record<string, number> = { salisylsyre: 0.55, acetylsalisylsyre: 0.4, benzosyre: 0.5, metylsalisylat: 0.85, fenol: 0.6, vanillin: 0.45, benzaldehyd: 0.8, acetanilid: 0.3, paracetamol: 0.15, koffein: 0.05, ibuprofen: 0.48 };
/** Målte Rf i ren etyletanoat, fra en studentrapport ved Stevens Institute of Technology (web.stevens.edu/wit, plipsy_organic_chemistry_lab_report). */
const ETYLETANOAT: Record<string, number> = { acetylsalisylsyre: 0.45, paracetamol: 0.24, koffein: 0.08, ibuprofen: 0.6 };
/**
 * Løpemidlene: hvor sterkt de binder seg til silika (ε⁰, Snyder; etanol og vann er anslag), molvolum i cm³ og fart gjennom plata i forhold til
 * etyletanoat. Farten følger γ/η (Washburn) med overflatespenning og viskositet ved 20–25 °C fra CRC.
 */
const LOPEMIDDEL: Record<string, { eps: number; Vm: number; fart: number; alkohol?: boolean }> = {
  heksan: { eps: 0, Vm: 131, fart: 1.08 }, heptan: { eps: 0, Vm: 147, fart: 0.93 }, sykloheksan: { eps: 0.03, Vm: 108, fart: 0.5 }, toluen: { eps: 0.22, Vm: 106, fart: 0.9 },
  triklormetan: { eps: 0.26, Vm: 81, fart: 0.89 }, diklormetan: { eps: 0.3, Vm: 64, fart: 1.18 }, etyletanoat: { eps: 0.38, Vm: 98, fart: 1 }, dietyleter: { eps: 0.43, Vm: 104, fart: 1.34 },
  propanon: { eps: 0.47, Vm: 74, fart: 1.35 }, 'propan-2-ol': { eps: 0.6, Vm: 77, fart: 0.18, alkohol: true }, etanol: { eps: 0.65, Vm: 58, fart: 0.37, alkohol: true }, metanol: { eps: 0.7, Vm: 41, fart: 0.73, alkohol: true },
  etansyre: { eps: 0.75, Vm: 57, fart: 0.41, alkohol: true },
};
const VANN = { eps: 0.95, Vm: 18, fart: 1.45 };
export interface Lopemiddel { eps: number; fart: number; /** Volumandelen vann og alkohol. */ vann: number; alkohol: number }
/** Den polare delen legger seg på silikaen først, så litt metanol gjør mye. Snyders uttrykk for blandinger, der ett molekyl dekker fem plasser. */
export function lopemiddel(m: Mixture): Lopemiddel | null {
  let N = 0, V = 0, e = 0, F = 0, vann = 0, alkohol = 0;
  const med = (n: number, x: { eps: number; Vm: number; fart: number; alkohol?: boolean }) => { const v = n * x.Vm; N += n; V += v; e += n * Math.pow(10, 5 * x.eps); F += v * x.fart; if (x === VANN) vann += v; else if (x.alkohol) alkohol += v; };
  for (const id in LOPEMIDDEL) { const n = (m.state.org[id] ?? 0) + (m.state.aq[id] ?? 0); if (n > 0) med(n, LOPEMIDDEL[id]); }
  if (m.state.water > 0) med(m.state.water, VANN);
  return N > 0 ? { eps: Math.log10(e / N) / 5, fart: F / V, vann: vann / V, alkohol: alkohol / V } : null;
}
const EPS11 = Math.log10((0.6 * Math.pow(10, 5 * 0.38) + 0.4)) / 5;
/** Rf på silika. log k′ avtar rettlinjet når løpemidlet binder sterkere (Snyder og Soczewiński). Helningen er 5 (anslag), og mellom de to målte løpemidlene følger den målingene. */
function rfSilika(id: string, L: Lopemiddel, kow: number): number {
  const k = (r: number) => Math.log10(1 / r - 1), k1 = k(UV[id] ?? 0.5), k2 = ETYLETANOAT[id] ? k(ETYLETANOAT[id]) : k1 - 5 * (0.38 - EPS11), d = L.eps - EPS11, t = klem(d / (0.38 - EPS11), 0, 1);
  return 1 / (1.03 + Math.pow(10, k1 + t * (k2 - k1) - 5 * (d - t * (0.38 - EPS11))) + 0.003 * kow * L.vann ** 2); // upolare stoffer løser seg ikke i vann og blir stående
}
/** Rf for en flekk i løpemidlet i glasset. Ioner følger bare med vann og litt med alkohol. */
export function rfI(m: Mixture, f: Flekk, L: Lopemiddel, tlc: boolean): number {
  if (f.id === undefined) return f.Rf;
  const z = f.uv ? 0 : m.db.spes.get(f.id)?.z ?? 0, kow = m.db.comp.get(f.id)?.kow ?? m.db.data.species.find((s) => s.id === f.id)?.kow ?? 0;
  if (z !== 0) return rf(f.id, z) * Math.min(1, 1.3 * L.vann + 0.1 * L.alkohol);
  return tlc ? rfSilika(f.id, L, kow) : rf(f.id, 0, kow) * L.vann + 0.9 * (1 - L.vann);
}
const UVION: Record<string, string> = { 'ibuprofenat-': 'ibuprofen',  'Hsalisylat-': 'salisylsyre', 'acetylsalisylat-': 'acetylsalisylsyre', 'C6H5COO-': 'benzosyre' };
/** De UV-aktive stoffene i en dråpe. Rundt 1 µg må til for at flekken skal synes. */
function uvFlekker(m: Mixture, mL: number, x: number): Flekk[] {
  const n: Record<string, number> = {};
  for (const s of m.analyse().species) { const st = UVION[s.id] ?? s.id; if (UV[st] !== undefined && s.c > 0) n[st] = (n[st] ?? 0) + (s.c * mL) / 1000; }
  const V = m.volume / 1000;
  for (const st in UV) if (m.state.org[st] > 0) n[st] = (n[st] ?? 0) + (m.state.org[st] / V) * (mL / 1000);
  return Object.keys(n).filter((st) => n[st] > 7e-9).map((st) => ({ id: st, x, farge: '#ffffff', Rf: UV[st], bredde: +Math.min(6, 2 * Math.sqrt((mL * 1000) / 3 / Math.PI) + 1.6).toFixed(1), mengde: 0, stoff: m.db.stoff.get(st)?.s.navn ?? st, uv: true }));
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
    ut.push({ id: s.id, x, farge: linearToHex(transmittedRGB(A.map((v) => v * f), 1)), Rf: +rf(s.id, sp.z, m.db.comp.get(s.id)?.kow).toFixed(2), bredde: +Math.min(6, 2 * Math.sqrt((mL * 1000) / 3 / Math.PI) + 1.6).toFixed(1), mengde: +Math.min(1, 0.3 + topp).toFixed(2), stoff: s.navn });
  }
  return ut;
}

/** Neste ledige plass langs startlinja, 0..1. */
export function ledigPlassPaaLinja(o: LabObject): number | null {
  const brukt = new Set(((o.state.flekker ?? []) as Flekk[]).map((f) => f.x));
  for (const x of [0.15, 0.38, 0.62, 0.85]) if (![...brukt].some((b) => Math.abs(b - x) < 0.1)) return x;
  return null;
}
