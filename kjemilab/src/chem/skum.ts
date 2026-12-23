/**
 * Skum. Hvor lenge boblene står, bestemmes av det som er i væska: i rent vann sprekker de med det samme, en svak syre eller sukker gir brus som
 * reiser seg og faller sammen på et par sekunder, og bare såpe, tensider og protein gir skum som varer. Er oppholdstiden τ, gir en jevn
 * gasstrøm v skummengden v·τ (Bikermans skumtall).
 */
import type { Mixture } from './mixture.ts';
import type { RGB, SubstanceId } from './types.ts';

/** Faste stoffer som avgir protein til væska: evne (som `skum` for komponentene) og g/L som gir halv virkning. Anslag. */
const FASTE: Record<SubstanceId, [evne: number, gL: number]> = { gjaer: [0.4, 6], levervev: [0.7, 10], potetvev: [0.12, 60] };
/** Et skum trenger væske i hinnene. Tørrere enn rundt 1,5 % væske blir det ikke, og uten noe som holder på hinnene blir det høyst like mye gass som væske. */
const TORREST = 65;
const ORGANISK = /C\d*H/;

/** 0..1: hvor godt væska holder på boblene. Metning ved ca. 1 mmol/L, der tensidene begynner å danne miceller. Store proteiner regnes i enheter på 2650 g/mol. */
export function skumevne(m: Mixture): number {
  const s = m.state, V = m.Vp; if (!(V > 1e-7)) return 0;
  let q = 0;
  for (const k in s.aq) { const f = m.db.comp.get(k)?.skum; if (f && s.aq[k] > 0) { const c = (s.aq[k] / V) * Math.max(1, m.db.spes.get(k)!.M / 2650); q = Math.max(q, (f * c) / (c + 1e-3)); } }
  for (const l of s.solids) { const f = FASTE[l.sub]; if (f) { const c = (l.mol * m.db.info(l.sub).M) / V; q = Math.max(q, (f[0] * c) / (c + f[1])); } }
  // Olje sprer seg over hinnene og river dem i stykker, og sprit fortrenger såpa fra overflaten.
  const sprit = ((s.aq.etanol ?? 0) + (s.aq.metanol ?? 0) + (s.aq['propan-2-ol'] ?? 0)) / V;
  return q / (1 + 15 * (m.Vo / V)) / (1 + (sprit / 4) ** 2);
}

/** Så lenge står boblene på overflaten, s. */
export function skumtid(m: Mixture): number {
  const s = m.state, V = m.Vp; let g = 0; if (!(V > 1e-7)) return 0.4;
  for (const k in s.aq) { const c = m.db.comp.get(k); if (c && s.aq[k] > 0 && ORGANISK.test(c.formula)) g += s.aq[k] * m.db.spes.get(k)!.M; }
  return 0.4 + 2.2 * (g / V / (g / V + 60)) + 250 * skumevne(m);
}

/** mL skum etter h sekunder, når det kommer v mL gass per sekund. */
export function nySkummengde(m: Mixture, skum: number, v: number, h: number): number {
  if (!(skum > 0) && !(v > 0)) return 0;
  // Når sukker blir til en seig karbonmasse i syre, er det massen som eser, og gassen går ut gjennom porene.
  const kull = m.state.mem.kullsukker ? 1 : m.conc('aq:sukkerkulor') > 0.05 ? Math.min(1, (m.mol('s:C') * 12) / 0.05) : 0, tau = 0.4 + (1 - kull) * (skumtid(m) - 0.4), e = Math.exp(-h / tau);
  return Math.min(skum * e + (1 - kull) * v * tau * (1 - e), (1 + (TORREST - 1) * Math.min(1, (tau - 0.4) / 30)) * m.volume);
}

/** Fargen på skummet: hvitt lys som har gått gjennom et par millimeter hinner i alt, og det som svever i væska, henger med i dem. */
export function skumfarge(sigma: RGB, turb: number, spredfarge: RGB): RGB {
  const w = turb / (1 + turb); // lyset går gjennom mange hinner før det kommer ut igjen, så litt svart pulver gjør skummet mørkt
  return sigma.map((a, k) => { const r = 0.02 + 0.91 * Math.exp(-0.25 * a); /* 2 %: gjenskinnet fra selve hinnene */ return r + (Math.min(r, spredfarge[k]) - r) * w; }) as RGB;
}
