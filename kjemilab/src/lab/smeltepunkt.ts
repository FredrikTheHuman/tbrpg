/** Smeltepunktapparatet og kapillarrørene: fylling, oppvarming og avlest begynnelse og slutt på smeltingen. */
import type { Mixture } from '../chem/mixture.ts';
import { tall } from './instruments.ts';
import type { LabObject } from './types.ts';
import { Avbrudd, stor, type World } from './world.ts';

type Beholder = LabObject & { mix: Mixture };

/** Lysningen i kapillarrøret, cm², og høyden stoffet skal ha i bunnen, cm. */
const LYSNING = 0.0106, HOYDE = 0.3;
const volum = (m: Mixture): number => m.visual(1).faste.reduce((a, f) => a + f.volum, 0) + m.volume;

/** Tar ut andelen f av alt det faste stoffet, slik en spatel gjør når pulveret er blandet. */
export function tattUt(w: World, m: Mixture, f: number): Mixture {
  const ut = w.nyMix({ T: m.state.T });
  for (const id of new Set(m.state.solids.filter((l) => !l.paa).map((l) => l.sub))) { const g = m.analyse().solids.filter((x) => x.id === id).reduce((a, x) => a + x.g, 0); ut.merge(m.takeSolid(id, g * Math.min(1, f))); }
  return ut;
}

/** Tar ut så mye at det står 3 mm i bunnen av røret. Resten blir igjen i `m`. */
export function kapillarmengde(w: World, til: Beholder, m: Mixture): Mixture {
  if (til.parent && w.objekt(til.parent.id)?.type === 'smeltepunktapparat') throw new Avbrudd(`Ta ${w.navnB(til)} ut av apparatet før du fyller det.`);
  if (m.volume > 0.02 * m.fastVolum) throw new Avbrudd('Stoffet er vått. Tørk det først, ellers smelter det for lavt og over et stort område.');
  if (!m.state.solids.some((l) => l.mol > 0)) throw new Avbrudd('Et kapillarrør fylles med tørt, finknust stoff.');
  const plass = LYSNING * HOYDE - volum(til.mix);
  if (plass < 0.1 * LYSNING * HOYDE) throw new Avbrudd(`Det er nok stoff i ${w.navnB(til)}. 2–4 mm er passe.`);
  const ut = tattUt(w, m, plass / volum(m));
  for (const l of ut.state.solids) if (l.form !== 'pulver') l.form = 'pulver'; // det knuses når røret presses ned i det
  for (const k of ['smeltStart', 'smeltSlutt', 'smelt', 'farge', 'tilstand', 'mm']) delete til.state[k];
  return ut;
}

/** Stoffet ligger litt etter blokka. Apparatet er kalibrert med rene standardstoffer ved 1 °C per minutt, så det viser så mye mindre enn blokka har, °C. Fortere oppvarming gir derfor for høy avlesning. */
const KALIBRERT = 0.5;

/** Varmer raskt til starttemperaturen og holder den. Når oppvarmingen er startet, stiger temperaturen jevnt med den valgte farten. */
export function smeltepunktapparat(w: World, o: LabObject, dt: number): void {
  const s = o.state, Ta = w.Tamb - 273.15, ror = [1, 2, 3].map((i) => w.barn(o.id, `ror${i}`)[0]).filter((x): x is Beholder => !!x?.mix);
  s.T ??= Ta;
  const kjol = (mal: number) => Math.max(mal, Ta + (s.T - Ta) * Math.exp(-dt / 500)); // blokka kjøles av lufta på noen minutter
  if (!s.pa) s.T = kjol(-Infinity);
  else if (s.T < s.start - 0.01) s.T = Math.min(s.start, s.T + 0.7 * dt); // full effekt gir rundt 40 °C per minutt
  else if (s.kjor) { s.T = Math.min(300, s.T + (parseFloat(s.fart) / 60) * dt); if (s.T >= 300) { s.kjor = false; w.melding('info', 'Apparatet er på 300 °C og varmer ikke mer.', o.id); } }
  else s.T = kjol(s.start);
  for (const b of ror) {
    const r = w.rt(b.id); r.rom = { T: s.T + KALIBRERT + 273.15 };
    // Glasset rundt 3 mm stoff veier 7 mg, og varmen kommer gjennom en tynn luftspalte og langs glasset. Et rent stoff blir da klart innen 1 °C ved 1 °C per minutt (anslag).
    r.UA = 0.012; if (Math.abs(s.T - Ta) > 0.5) r.aktivTil = Math.max(r.aktivTil, w.t + 1);
    folg(w, b, s);
  }
}

/** Andelen som er smeltet, av det som kan smelte. Sand og salt teller ikke med. */
export function smelteandel(m: Mixture): number {
  let n = 0, f = 0;
  for (const l of m.state.solids) { const s = m.db.info(l.sub).s; if (!s.dHfus || s.smp === undefined || s.smp > 320) continue; n += l.mol; if (l.smeltet) f += l.mol; }
  return n > 0 ? f / n : 0;
}
/**
 * Man ser at smeltingen begynner når stoffet synker sammen og legger seg mot glasset. Da er rundt 40 % smeltet: Nichols (LibreTexts, tabell 6.1) fikk
 * 114–121 °C for benzosyre med 5 mol% acetanilid, og ved 114 °C er 46 % smeltet etter Schröder–van Laar.
 */
const SER_START = 0.4;
function folg(w: World, b: Beholder, s: LabObject['state']): void {
  const f = smelteandel(b.mix), x = b.state;
  if (f < 0.02 && s.T < (x.smeltStart ?? 999) - 5) { delete x.smeltStart; delete x.smeltSlutt; return; }
  if (x.smeltStart === undefined && f >= SER_START) { x.smeltStart = +s.T.toFixed(1); w.melding('info', `${stor(w.navnB(b))}: Stoffet synker sammen og blir vått ved ${tall(s.T, 1)} °C.`, b.id); }
  if (x.smeltSlutt === undefined && f >= 0.98) { x.smeltSlutt = +s.T.toFixed(1); w.melding('info', `${stor(w.navnB(b))}: Alt er smeltet og klart ved ${tall(s.T, 1)} °C. Smelteområdet er ${tall(x.smeltStart, 1)}–${tall(s.T, 1)} °C.`, b.id); }
}
