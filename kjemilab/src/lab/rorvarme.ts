/**
 * Reagensrør med tørt stoff rett i flammen. Flammen varmer glasset, og stoffet får varmen gjennom veggen. Et pulver leder så dårlig at
 * veggen blir mye varmere enn innholdet, og reaksjoner som tar opp varme, går bare så fort som varmen kommer inn.
 */
import type { Mixture } from '../chem/mixture.ts';
import { profilAv, utstyr } from './catalog.ts';
import type { Flamme } from './heat.ts';
import type { flater } from './heat.ts';
import { fangkar } from './overlop.ts';
import { hellI, sol, stralefarge } from './transfer.ts';
import type { LabObject } from './types.ts';
import { stor } from '../chem/tekst.ts';
import { klem } from './geom.ts';
import { profileRadius } from './profiles.ts';
import { kuldesprekk } from './uhell-regler.ts';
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
  if (!erRor(b) || (b.mix.volume > 0.5 && w.rt(b.id).Tvegg === undefined)) return false;
  w.rt(b.id).mem.iFlammen = { t: w.t, k: f.k * treffer, T: f.T, maks: 0.08 * f.W * treffer }; // resten av flammen går forbi det smale røret (anslag)
  return true;
}

/** Varmebalansen for den delen av glasset som står i flammen, og varmen videre til innholdet. */
export function rorvegg(w: World, o: Beholder, g: Flater, h: number, dt: number): void {
  const r = w.rt(o.id), i = r.mem.iFlammen as { t: number; k: number; T: number; maks: number } | undefined, f = i?.t === w.t ? i : undefined, T = o.mix.state.T;
  if (!erRor(o) || (!f && r.Tvegg === undefined)) return;
  if (!f && Math.abs(r.Tvegg! - T) < 2 && (T - w.Tamb < 8 || o.mix.volume > 0.5)) { r.Tvegg = undefined; delete o.state.glassT; return; }
  let Tv = r.Tvegg ?? T;
  h += (1.32 * Math.pow(0.02 * g.R, -0.25) - 1.8) * Math.pow(Math.abs(Tv - w.Tamb), 0.25); // et tynt rør avgir mer varme per flate enn et bredt glass (Incropera, vannrett sylinder i luft)
  const A = 2 * Math.PI * g.R * SONE * 1e-4, kant = 2 * Math.PI * g.R * 0.01 * Math.sqrt(2 * h * K_GLASS * 1e-3), Cv = 2 * Math.PI * g.R * SONE * 0.1 * 2.23 * (0.8 + 0.0005 * Math.min(700, Tv - 273));
  const tomt = o.mix.volume < 0.02 && o.mix.fastVolum < 1e-4;
  const kontakt = (g.side + g.bunn) * 1e-4, vaat = Math.min(1, o.mix.volume / 0.5), G = tomt ? 8 * A /* lufta inne i røret, egenkonveksjon */ : kontakt * (kPulver((T + Tv) / 2) / (0.005 * Math.max(0.3, g.R)) + 1000 * vaat), Ci = o.mix.cp() + 0.5;
  // Inne i flammen er det bare strålingen som tar varme ut igjen. Leddet er lineært i steget, så det ikke svinger.
  const inn = f ? Math.min(f.k * A * (f.T - Tv), f.maks) : 0, ut = f ? A * (strale(Tv) - strale(w.Tamb)) : h * A * (Tv - w.Tamb), kv = f ? f.k * A + 4 * A * strale(Tv) / Tv : h * A;
  const K = kv + kant, dT = (inn - ut - kant * (Tv - w.Tamb)) / K; Tv += dT * (1 - Math.exp((-K * dt) / Cv));
  const Cr = (Cv * Ci) / (Cv + Ci), Q = (Cr * (1 - Math.exp((-G * dt) / Cr)) * (Tv - T)) / dt;
  r.Tvegg = Tv - (Q * dt) / Cv;
  // Overflaten av pulveret vender mot den varme veggen. Bare åpningen oppover slipper ut stråling.
  r.heatW = r.elW + Q; r.UA = h * 0.25e-4 * g.topp + 1e-4; r.env.surface = Math.max(0.05, 0.25 * g.topp); r.env.Cves = 0.5; r.flameT = Q > 0 ? Tv : undefined;
  r.aktivTil = Math.max(r.aktivTil, w.t + 1);
  if (r.Tvegg - w.Tamb > 15) o.state.glassT = Math.round(r.Tvegg - 273.15); else delete o.state.glassT; // til panelet
  if (tomt && r.Tvegg > 473) w.meldSjelden(`varmtror:${o.id}`, 240, 'advarsel', `Glasset i ${w.navnB(o)} er over 200 °C, selv om det ikke synes. Ta ikke på det, og la det kjøle seg før du heller noe i. Kald væske kan få det til å sprekke.`, o.id);
}

/**
 * Hvor mye kaldere væska kan være enn veggen før et reagensrør sprekker, K. Borsilikatglass utvider seg en tredel så mye som vanlig glass
 * (3,3 mot 9 · 10⁻⁶ K⁻¹). Et tynt rør av vanlig glass tåler rundt 100 K. Et rør av borsilikat går først når det nesten gløder, for da er
 * det et damplag mellom vannet og glasset (anslag).
 */
export const sprekkgrense = (o: LabObject): number => (erRor(o) ? (o.storrelse === VANLIG_GLASS ? 110 : 600) : profilAv(o)?.material === 'porselen' ? 300 : profilAv(o)?.material === 'glass' ? (TYNT.has(o.type) ? 200 : 120) : Infinity);
/** Vide glass av borsilikat er laget for å varmes. De store flatene strekkes mer enn et smalt rør. Tykt glass, som i flasker og skåler, tåler minst (anslag). */
const TYNT = new Set(['begerglass', 'erlenmeyerkolbe', 'rundkolbe', 'sugekolbe', 'destillasjonskolbe']);
export const VANLIG_GLASS = '16x160-vanlig';

/** Temperaturen i glassveggen der væska treffer, K. */
export const veggtemperatur = (w: World, o: Beholder): number => Math.max(o.mix.state.T, w.rt(o.id).Tvegg ?? 0);

/** Kald væske på varmt glass. true når glasset sprakk. Tfor er temperaturen før væska begynte å renne i. */
export function sprekker(w: World, o: Beholder, Tkald: number, Tfor = 0): boolean {
  const Tv = Math.max(veggtemperatur(w, o), Tfor); if (o.state.sprukket || Tv - Tkald < sprekkgrense(o)) return false;
  o.state.sprukket = true; w.lyd('klirr', o.id, 1);
  w.melding('fare', `${stor(w.navnB(o))} sprakk! Det kalde trakk innsiden av glasset sammen mens utsiden fortsatt var varm. ${o.storrelse === VANLIG_GLASS ? 'Borsilikatglass tåler mye mer enn vanlig glass, og brukes derfor til oppvarming.' : 'Også glass og porselen som er laget for oppvarming, sprekker når det er så varmt som dette.'} Bruk et nytt, og ta ikke på bitene.`, o.id);
  kuldesprekk(w, o, Tv, Tkald);
  return true;
}
/** Et sprukket rør holder ikke på noe: væska renner ut på benken eller i det røret står i. */
export function lekk(w: World, dt: number): void {
  for (const o of w.beholdere() as Beholder[]) {
    if (!o.state.sprukket || o.mix.volume < 1e-3) continue;
    const farge = stralefarge(w, o.id).farge, ut = o.mix.takeVolume(Math.min(o.mix.volume, 6 * dt)), kar = fangkar(w, o); w.endret(o.id);
    if (kar) hellI(w, kar, ut); else sol(w, w.worldPose(o.id).pos, ut.volume, farge);
  }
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
