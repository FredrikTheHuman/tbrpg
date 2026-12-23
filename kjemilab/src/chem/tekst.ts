/** Norske tekster om det som skjer: fargenavn, netto ioneligninger og hendelsestekster. */
import type { Ref, RGB, Substance } from './types.ts';
import type { ChemDb, StoffInfo } from './db.ts';
import type { Losning, System } from './solver.ts';
import { forkort, lagLigning as raaLigning } from './ligning.ts';
import { hexToLinear, linearToSrgb } from './spectra.ts';

/** Navnet uten forklaringen i parentes bak: «fenolftalein (fargeløs lakton)» heter fenolftalein i en melding. Romertall og ladning hører til navnet. */
export const artsnavn = (navn: string): string => navn.replace(/^løst /, '').replace(/ \([^()]*\p{L}{3}[^()]*\)$/u, '');

/** Arter uten formel som navn ('luminol-', 'antocyaninH+') får ladningen hevet de også. */
export const lagLigning: typeof raaLigning = (...a) => raaLigning(...a).replace(/([A-Za-zæøå0-9₀-₉)])([-+])(?=\()/g, (_, f: string, z: string) => f + (z === '+' ? '⁺' : '⁻'));

export interface Farge { /** 'blå' */ navn: string; /** 'blått' (intetkjønn) */ noytrum: string }
const F = (navn: string, noytrum: string): Farge => ({ navn, noytrum });

/** Dagligdags fargenavn for en lineær sRGB-farge. */
export function fargenavn(c: RGB): Farge {
  const [r, g, b] = c.map((v) => Math.max(0, Math.min(1, linearToSrgb(Math.max(0, v)))));
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), L = (mx + mn) / 2, d = mx - mn;
  if (mx < 0.17 && (mx < 0.1 || (mx - mn) / mx < 0.6)) return F('svart', 'svart');
  const S = mx === 0 ? 0 : d / mx;
  if (S < 0.1) return L > 0.82 ? F('hvit', 'hvitt') : L > 0.3 ? F('grå', 'grått') : F('svart', 'svart');
  if (S < 0.3 && L < 0.26) return L < 0.18 ? F('svart', 'svart') : F('gråsvart', 'gråsvart');
  let h = d === 0 ? 0 : mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h *= 60;
  const lys = S < 0.3 && mx > 0.75, p = (f: Farge) => (lys ? F('lys ' + f.navn, 'lyst ' + f.noytrum) : f);
  if (h < 12 || h >= 345) return L > 0.68 ? F('rosa', 'rosa') : mx < 0.62 && S > 0.35 && h < 30 ? F(h > 6 ? 'rødbrun' : 'mørkerød', h > 6 ? 'rødbrunt' : 'mørkerødt') : p(F('rød', 'rødt'));
  if (h < 40) return mx < 0.72 ? F(h < 22 ? 'rødbrun' : 'brun', h < 22 ? 'rødbrunt' : 'brunt') : p(F('oransje', 'oransje'));
  if (h < 68) return mx < 0.6 ? F('brun', 'brunt') : p(F('gul', 'gult'));
  if (h < 85) return p(F('gulgrønn', 'gulgrønt'));
  if (h < 160) return p(F('grønn', 'grønt'));
  if (h < 178) return p(F('blågrønn', 'blågrønt'));
  if (h >= 250 && h < 295 && mx < 0.62) return h < 266 ? F('mørk blåfiolett', 'mørkt blåfiolett') : F('mørk fiolett', 'mørkt fiolett');
  if (h >= 247 && h < 266 && S > 0.4 && mx > 0.97) return F('blåfiolett', 'blåfiolett'); // krystallfiolett i vann; tetraamminkobber er mørkere og kalles mørkeblå
  if (h < 265) return mx < 0.78 || (h > 230 && 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2] < 0.14) ? F('mørkeblå', 'mørkeblått') : p(F('blå', 'blått'));
  if (h < 295) return p(F('fiolett', 'fiolett'));
  return L > 0.6 ? F('rosa', 'rosa') : F('rødfiolett', 'rødfiolett');
}
export const stoffFarge = (s: Substance, fint: boolean): RGB => hexToLinear((fint && s.pulverfarge) || s.farge);

const FAREGASS: [string, RegExp][] = [
  ['NO2', /NO₂|N₂O₄|nitrogen(mon|di)?oksid/i], ['Cl2', /\bklor(gass)? er|giftig gass/i], ['SO2', /SO₂|svovel(di)?oksid/i], ['H2S', /H₂S|hydrogensulfid/i], ['Br2', /\bbrom /i], ['CO', /\bCO er|karbonmonoksid/i],
];
/** Hvilke giftige gasser en advarsel handler om, så den samme faren ikke meldes en gang per delreaksjon. */
export const faregasser = (tekst: string): string[] => FAREGASS.filter(([, r]) => r.test(tekst)).map(([g]) => g);

export const stor = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);

const ref = (id: string): Ref => (id === 'H2O' ? 'H2O' : 'aq:' + id);

/** Setter inn den arten hver komponent faktisk foreligger som (NH3 i basisk, CO2 i sur løsning, komplekser …). */
export function medDominerende(st: Record<string, number>, sys: System, L: Losning, db: ChemDb): Record<string, number> {
  const rest: Record<string, number> = { ...st }, ut: Record<string, number> = {}, ferdig = new Set<string>();
  const legg = (d: Record<string, number>, k: string, v: number) => { d[k] = (d[k] ?? 0) + v; };
  const rang = (c: string) => { const z = db.comp.get(c)!.charge; return c === 'NH4+' ? 1 : z > 0 ? 0 : 2; };
  for (let runde = 0; runde < 12; runde++) {
    const neste = Object.keys(rest).filter((c) => c !== 'H+' && c !== 'H2O' && Math.abs(rest[c]) > 1e-9 && !ferdig.has(c)).sort((a, b) => rang(a) - rang(b))[0];
    if (!neste) break;
    ferdig.add(neste);
    let best = neste, mx = 0;
    sys.species.forEach((id, i) => {
      const sp = db.spes.get(id)!, v = sp.stoich[neste] ?? 0;
      if (v <= 0 || sp.ionepar || Object.keys(sp.stoich).some((k) => k !== neste && ferdig.has(k))) return;
      if (v * L.n[i] > mx) { mx = v * L.n[i]; best = id; }
    });
    const sp = db.spes.get(best)!, k = rest[neste] / sp.stoich[neste];
    legg(ut, best, k);
    for (const c in sp.stoich) legg(rest, c, -k * sp.stoich[c]);
    legg(rest, 'H2O', -k * sp.h2o);
  }
  for (const c of ['H+', 'H2O']) if (Math.abs(rest[c] ?? 0) > 1e-9) legg(ut, c, rest[c]);
  return ut;
}

/** Netto ioneligning for felling: 'Cu²⁺(aq) + 2OH⁻(aq) → Cu(OH)₂(s)'. */
export function fellingsligning(i: StoffInfo, pH: number): string {
  const st: Record<Ref, number> = {};
  for (const k in i.s.aq!.stoich) st[ref(k)] = -i.s.aq!.stoich[k];
  if (i.s.aq!.h2o) st['H2O'] = -i.s.aq!.h2o;
  st['s:' + i.s.id] = 1;
  return lagLigning(forkort(st), { basisk: pH > 4 });
}

/** Oppløsning skrevet med artene som faktisk dannes: 'AgCl(s) + 2NH₃(aq) → Ag(NH₃)₂⁺(aq) + Cl⁻(aq)'. `blir`: bunnfallet ionene går over i med en gang. */
export function opplosningsligning(i: StoffInfo, sys: System, L: Losning, db: ChemDb, pH: number, blir?: StoffInfo): string {
  const st: Record<string, number> = { ...i.s.aq!.stoich, H2O: i.s.aq!.h2o ?? 0 }, ut: Record<Ref, number> = { ['s:' + i.s.id]: -1 };
  if (blir) {
    const b = blir.s.aq!, kat = Object.keys(st).find((k) => k !== 'H+' && b.stoich[k] && db.comp.get(k)!.charge > 0)!, f = st[kat] / b.stoich[kat];
    ut['s:' + blir.s.id] = f; for (const k in b.stoich) st[k] = (st[k] ?? 0) - f * b.stoich[k]; st.H2O -= f * (b.h2o ?? 0);
  }
  const d = medDominerende(st, sys, L, db);
  for (const k in d) ut[ref(k)] = d[k];
  return lagLigning(forkort(ut), { basisk: pH > 7.5 });
}
