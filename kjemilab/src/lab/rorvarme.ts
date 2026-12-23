/**
 * Reagensrør med tørt stoff rett i flammen. Flammen varmer glasset, og stoffet får varmen gjennom veggen. Et pulver leder så dårlig at
 * veggen blir mye varmere enn innholdet, og reaksjoner som tar opp varme, går bare så fort som varmen kommer inn.
 */
import type { Mixture } from '../chem/mixture.ts';
import { profilAv, utstyr } from './catalog.ts';
import type { Flamme } from './heat.ts';
import type { flater } from './heat.ts';
import type { LabObject } from './types.ts';
import { klem } from './geom.ts';
import { profileRadius } from './profiles.ts';
import type { World } from './world.ts';

type Beholder = LabObject & { mix: Mixture };
type Flater = ReturnType<typeof flater>;

/** Varmeledningsevnen til borsilikatglass, W/(m·K). Schott DURAN: 1,2 ved 90 °C. */
export const K_GLASS = 1.2;
/** Lengden på røret som står i flammen, cm. Flammen er 2–3 cm bred, og de varme gassene stryker et stykke opp langs glasset (anslag). */
const SONE = 3;
/** Løst pulver med luft mellom kornene leder 0,15–0,5 W/(m·K) ved romtemperatur (anslag), og bedre når lufta blir varm. */
const kPulver = (T: number): number => 0.2 * Math.pow(T / 293, 0.8);
const SIGMA = 5.67e-8;

const erRor = (o: LabObject) => utstyr(o.type).tags.includes('reagensrør');
const strale = (T: number) => 0.9 * SIGMA * T ** 4;

/** Flammen treffer røret. false når varmen skal rett inn i innholdet, som når det er væske i røret. */
export function rorflamme(w: World, b: Beholder, f: Flamme, treffer: number): boolean {
  if (!erRor(b) || b.mix.isEmpty || (b.mix.volume > 0.5 && w.rt(b.id).Tvegg === undefined)) return false;
  w.rt(b.id).mem.iFlammen = { t: w.t, k: f.k * treffer, T: f.T, maks: 0.08 * f.W * treffer }; // resten av flammen går forbi det smale røret (anslag)
  return true;
}

/** Varmebalansen for den delen av glasset som står i flammen, og varmen videre til innholdet. */
export function rorvegg(w: World, o: Beholder, g: Flater, h: number, dt: number): void {
  const r = w.rt(o.id), i = r.mem.iFlammen as { t: number; k: number; T: number; maks: number } | undefined, f = i?.t === w.t ? i : undefined, T = o.mix.state.T;
  if (!erRor(o) || (!f && r.Tvegg === undefined)) return;
  if (o.mix.isEmpty || (!f && Math.abs(r.Tvegg! - T) < 2 && (T - w.Tamb < 8 || o.mix.volume > 0.5))) { r.Tvegg = undefined; return; }
  let Tv = r.Tvegg ?? T;
  h += (1.32 * Math.pow(0.02 * g.R, -0.25) - 1.8) * Math.pow(Math.abs(Tv - w.Tamb), 0.25); // et tynt rør avgir mer varme per flate enn et bredt glass (Incropera, vannrett sylinder i luft)
  const A = 2 * Math.PI * g.R * SONE * 1e-4, kant = 2 * Math.PI * g.R * 0.01 * Math.sqrt(2 * h * K_GLASS * 1e-3), Cv = 2 * Math.PI * g.R * SONE * 0.1 * 2.23 * (0.8 + 0.0005 * Math.min(700, Tv - 273));
  const kontakt = (g.side + g.bunn) * 1e-4, vaat = Math.min(1, o.mix.volume / 0.5), G = kontakt * (kPulver((T + Tv) / 2) / (0.005 * Math.max(0.3, g.R)) + 1000 * vaat), Ci = o.mix.cp() + 0.5;
  // Inne i flammen er det bare strålingen som tar varme ut igjen. Leddet er lineært i steget, så det ikke svinger.
  const inn = f ? Math.min(f.k * A * (f.T - Tv), f.maks) : 0, ut = f ? A * (strale(Tv) - strale(w.Tamb)) : h * A * (Tv - w.Tamb), kv = f ? f.k * A + 4 * A * strale(Tv) / Tv : h * A;
  const K = kv + kant, dT = (inn - ut - kant * (Tv - w.Tamb)) / K; Tv += dT * (1 - Math.exp((-K * dt) / Cv));
  const Cr = (Cv * Ci) / (Cv + Ci), Q = (Cr * (1 - Math.exp((-G * dt) / Cr)) * (Tv - T)) / dt;
  r.Tvegg = Tv - (Q * dt) / Cv;
  // Overflaten av pulveret vender mot den varme veggen. Bare åpningen oppover slipper ut stråling.
  r.heatW = r.elW + Q; r.UA = h * 0.25e-4 * g.topp + 1e-4; r.env.surface = Math.max(0.05, 0.25 * g.topp); r.env.Cves = 0.5; r.flameT = Q > 0 ? Tv : undefined;
  r.aktivTil = Math.max(r.aktivTil, w.t + 1);
}

/**
 * Middeltemperaturen til gassen i et lukket glass, K. Over tørt stoff i et reagensrør er bare gassen nederst like varm som innholdet, og
 * resten av røret er lunkent (anslag: 15 % av temperaturstigningen). Damp fra en kokende væske varmer derimot hele rommet.
 */
export function gasstemperatur(w: World, o: Beholder, Ta: number): number {
  const T = o.mix.state.T, p = erRor(o) ? profilAv(o) : undefined; if (!p || Math.abs(T - Ta) < 5) return T;
  const V = o.mix.volume, vaat = klem(V / 0.5, 0, 1); if (vaat >= 1) return T;
  const f = klem(SONE / (p.height - (2 * o.mix.fastVolum) / (Math.PI * profileRadius(p.inner, p.height / 2) ** 2)), 0, 1), Tv = Math.max(T, w.rt(o.id).Tvegg ?? T);
  return vaat * T + (1 - vaat) / (f / ((T + Tv) / 2) + (1 - f) / (Ta + 0.15 * (T - Ta)));
}
