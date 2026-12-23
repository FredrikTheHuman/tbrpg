/**
 * Slik en hånd beveger glass. Gir forskyvning (m) og helning (rad) som legges oppå hvilestillingen; væsken svarer av seg selv
 * fordi VesselView måler hvor glasset er. Alle er myke i start og slutt.
 */
export interface Hand { dx: number; dy: number; dz: number; /** rotasjon om verdens x og z */ rx: number; rz: number; }
const glatt = (x: number) => { const t = Math.max(0, Math.min(1, x)); return t * t * t * (t * (t * 6 - 15) + 10); };
/** Fart uten rykk: minste-rykk-kurven som hender følger. 0..1 → 0..1. */
export const handkurve = glatt;
const NULL: Hand = { dx: 0, dy: 0, dz: 0, rx: 0, rz: 0 };
/** Styrken 0..1 i en bevegelse som begynner i 0 og er ferdig i s sekunder. */
export const omslag = (t: number, s: number, inn = 0.5, ut = 0.6) => Math.min(glatt(t / inn), glatt((s - t) / ut));

/** Kolben svinges i små sirkler, som under titrering. Bunnen går i ring og halsen holdes roligere. */
export function sving(t: number, styrke = 1, hz = 2.05, radius = 0.011): Hand {
  if (styrke <= 0) return NULL; const f = 2 * Math.PI * hz * t + 0.25 * Math.sin(t * 1.7), a = radius * styrke * (1 + 0.12 * Math.sin(t * 2.3 + 1)), c = Math.cos(f), s = Math.sin(f);
  return { dx: a * c, dy: 0.0015 * styrke * (1 + Math.sin(f * 2 + 1) * 0.15), dz: a * s * 0.94, rx: -0.055 * styrke * s, rz: 0.055 * styrke * c };
}
/** Reagensrør som ristes: raske, korte slag på tvers med et vipp i håndleddet. */
export function rist(t: number, styrke = 1, hz = 5.2): Hand {
  if (styrke <= 0) return NULL; const f = 2 * Math.PI * hz * t + 0.4 * Math.sin(t * 2.1), s = Math.sin(f) + 0.18 * Math.sin(2 * f + 0.6);
  return { dx: 0.01 * styrke * s, dy: 0.0012 * styrke * Math.cos(2 * f), dz: 0.0015 * styrke * Math.sin(f * 0.5), rx: 0.01 * styrke * Math.sin(f * 0.5), rz: 0.058 * styrke * s }; // holdes øverst, så bunnen svinger mest
}
/** Løft, flytt og sett ned: p går fra 0 til 1. Gir andelen av veien og høyden over underlaget (m). */
export function flytt(p: number, hoyde = 0.03): { andel: number; dy: number } { return { andel: glatt(p), dy: hoyde * Math.min(glatt(p / 0.35), glatt((1 - p) / 0.3)) }; }
