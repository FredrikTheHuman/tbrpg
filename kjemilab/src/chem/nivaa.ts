/**
 * Hvor høyt væska står når det ligger fast stoff i glasset. Under toppen av haugen fyller væska hulrommene mellom bitene, over den
 * legges hele det ekte volumet til. Det som flyter, fortrenger bare sin egen vekt i væske, og finkornet bunnfall holder alltid på væska
 * si, så det gir ingen hopp når det dannes eller synker. Én regel for alt: skalaen, avlesingen, tegningen, overløp og det som stikkes ned.
 */
import type { LiquidLayerVisual, MixtureState, SolidVisual, VesselVisual } from './types.ts';
import type { Mixture } from './mixture.ts';
import { oppblast } from './karbonsoyle.ts';

/** Andel fast stoff i sedimentet. Hydroksidgeleer binder svært mye vann. */
export function pakking(sub: string, form: string): number {
  if (form === 'bunnfall') return /\(OH\)/.test(sub) ? 0.03 : 0.15;
  return form === 'pulver' ? 0.5 : form === 'krystaller' ? 0.6 : form === 'spon' || form === 'fiber' ? 0.2 : 0.65;
}
type Klump = MixtureState['solids'][number];
/** Romvolumet (mL) av q gram, med lufta eller væska mellom kornene. */
export function romvolum(m: Mixture, l: Klump, tett: number, q: number): number {
  const pust = oppblast(m, l.sub); return l.smeltet ? q / tett : pust ? q * pust : q / tett / pakking(l.sub, l.form);
}
export const tettFast = (m: Mixture, l: Klump): number => { const d = m.db.info(l.sub).s; return d.formula === 'H2O' ? 0.917 : d.tetthet ?? 2.2; };
/** En stor dott kålblader fyller glasset og hviler på bunnen, selv om hver bit flyter. */
export const tungDott = (m: Mixture, l: Klump, g: number): boolean => l.sub === 'kaalblad' && g > 0.12 * m.volume;

/** mL fast stoff under væskeflaten, samlet: haugen med hulrom, det ekte volumet av den, det samme for det som flyter, og det som svever eller er bunnfall. */
export interface Fastsum { rom: number; ekte: number; flytRom: number; flytEkte: number; fint: number }
const INGEN: Fastsum = { rom: 0, ekte: 0, flytRom: 0, flytEkte: 0, fint: 0 };

/** tetthet: væska stoffet havner i, når det ikke er m selv (g/mL). */
export function fastsum(m: Mixture, tetthet = 0): Fastsum {
  const s = m.state; if (!s.solids.length) return INGEN;
  const f = { rom: 0, ekte: 0, flytRom: 0, flytEkte: 0, fint: 0 }; let tv = tetthet;
  for (const l of s.solids) {
    if (l.paa || l.form === 'belegg' || l.sub.endsWith('_celle')) continue;
    const g = l.mol * m.db.info(l.sub).M; if (g < 1e-6) continue;
    const tett = tettFast(m, l), ro = g * (1 - l.susp);
    f.fint += (g - ro) / tett;
    if (l.form === 'bunnfall') f.fint += ro / tett;
    else if (ro > 0) {
      const S = ro / tett, B = romvolum(m, l, tett, ro);
      if (tett < 2) tv ||= tettestVaeske(m);
      if (tett < tv && !tungDott(m, l, g)) { f.flytRom += (B * tett) / tv; f.flytEkte += (S * tett) / tv; } else { f.rom += B; f.ekte += S; }
    }
  }
  return f;
}
/** Tettheten til det tyngste væskelaget, g/mL. 0 når det er tørt. */
export function tettestVaeske(m: Mixture): number { return m.Vp > 0 ? (m.Vo > 0 ? Math.max(m.tetthetPolar(), m.tetthetOrg()) : m.tetthetPolar()) : m.Vo > 0 ? m.tetthetOrg() : 0; }

/** Det samme regnet av utseendet, så tegningen og målingene alltid er enige. */
export function fastsumVist(faste: readonly SolidVisual[]): Fastsum {
  if (!faste.length) return INGEN;
  const f = { rom: 0, ekte: 0, flytRom: 0, flytEkte: 0, fint: 0 };
  for (const q of faste) {
    if (q.hvor === 'belegg' || !q.ekte) continue;
    if (q.hvor === 'svevende' || q.form === 'bunnfall') f.fint += q.ekte;
    else if (q.hvor === 'flyter') { const d = q.dykket ?? 1; f.flytRom += q.volum * d; f.flytEkte += q.ekte * d; }
    else { f.rom += q.volum; f.ekte += q.ekte; }
  }
  return f;
}

/** Volumet (mL) flaten står ved når det er L mL væske. flyt: ta med det som flyter, altså for den øverste flaten. */
export function nivaa(L: number, f: Fastsum, flyt = true): number {
  if (!(L > 0) || f === INGEN) return Math.max(0, L);
  const rom = f.rom + (flyt ? f.flytRom : 0), ekte = f.ekte + (flyt ? f.flytEkte : 0), hull = rom - ekte;
  return (L >= hull ? L + ekte : (L * rom) / hull) + Math.min(f.fint, L);
}
/** Lagene med volumet de tar opp i glasset, mL, medregnet det faste stoffet som er i dem. */
export function lagvis(v: VesselVisual): [mL: number, lag: LiquidLayerVisual][] {
  const f = fastsumVist(v.faste), lag = v.lag.filter((l) => l.volume > 0.01); let s = 0, for_ = 0;
  return lag.map((l, i) => { s += l.volume; const n = nivaa(s, f, i === lag.length - 1), d = n - for_; for_ = n; return [d, l]; });
}
/** Så mange mL væske er det plass til før flaten står ved `rand` mL. Omvendt av `nivaa`. */
export function vaeskeVed(rand: number, f: Fastsum): number {
  if (f === INGEN) return rand;
  const rom = f.rom + f.flytRom, ekte = f.ekte + f.flytEkte, r = Math.max(0, rand - f.fint);
  return Math.max(0, r >= rom ? r - ekte : (r * (rom - ekte)) / rom);
}
