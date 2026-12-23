/** Norske tekster om det som skjer: fargenavn, netto ioneligninger og hendelsestekster. */
import type { Kar, Ref, RGB, Substance } from './types.ts';
import type { ChemDb, StoffInfo } from './db.ts';
import type { Losning, System } from './solver.ts';
import { forkort, lagLigning as raaLigning } from './ligning.ts';
import { hexToLinear, LAMBDA, linearToSrgb, transmittedRGB } from './spectra.ts';
import { GJENNOM } from './synlig.ts';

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
  if (h >= 243 && h < 266 && S > 0.4 && mx > 0.97) return F('blåfiolett', 'blåfiolett'); // krystallfiolett i vann, også konsentrert; tetraamminkobber er mørkere og kalles mørkeblå
  if (h >= 250 && h < 265 && S < 0.5 && mx > 0.9) return p(F('fiolett', 'fiolett')); // vanadium(II)
  if (h < 265) return mx < 0.78 || (h > 230 && 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2] < 0.14) ? F('mørkeblå', 'mørkeblått') : p(F('blå', 'blått'));
  if (h < 295) return p(F('fiolett', 'fiolett'));
  return L > 0.6 ? F('rosa', 'rosa') : F('rødfiolett', 'rødfiolett');
}
/** Kuløren (grader) og høyeste kanal i sRGB. */
function kulor(c: RGB): { h: number; mx: number } {
  const [r, g, b] = c.map((v) => Math.max(0, Math.min(1, linearToSrgb(Math.max(0, v))))), mx = Math.max(r, g, b), d = mx - Math.min(r, g, b);
  return { mx, h: d < 1e-4 ? 0 : 60 * (mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4) };
}
/**
 * Fargenavn for en gjennomsiktig løsning med absorbansspekteret A (per cm), sett gjennom cm væske (5 cm i et begerglass). Er den så mørk at kuløren er borte,
 * avgjør et tynnere lag: slik ser man det når man holder glasset opp mot lyset.
 */
export function vaeskefarge(A: ArrayLike<number>, cm = 5): string {
  const c = transmittedRGB(A, cm), mn = Math.min(c[0], c[1], c[2]), { h, mx } = kulor(c);
  if (mn > GJENNOM) return 'fargeløs';
  let navn = fargenavn(c).navn;
  if (navn === 'hvit') return 'svakt ' + fargenavn(transmittedRGB(A, 4 * cm)).navn.replace('lys ', '');
  let kul = h, vei = cm;
  while (navn === 'svart' && vei > 0.01 * cm) { vei /= 3; const t = transmittedRGB(A, vei); navn = fargenavn(t).navn; kul = kulor(t).h; }
  if (/svart|grå/.test(navn)) return navn;
  const varm = kul < 40 || kul >= 340, metning = 1 - Math.sqrt(mn / Math.max(c[0], c[1], c[2], 1e-9));
  if (varm && (metning > 0.5 || vei < cm)) {
    // Et bånd i ultrafiolett med hale inn i det synlige (jod, brom, dikromat, jern(III)) gir gult, oransje og brunt. Rødt krever et bånd i blågrønt.
    let topp = 0; for (let i = 1; i < A.length && LAMBDA[i] < 600; i++) if (A[i] > A[topp]) topp = i;
    if (LAMBDA[topp] < 440) return mx > 0.82 ? 'oransje' : mx < 0.35 ? 'mørkebrun' : kul < 22 || kul >= 340 ? 'rødbrun' : 'brun';
    return mx < 0.62 ? 'mørkerød' : navn;
  }
  if (vei < cm && kul >= 200 && kul < 290 && kulor(transmittedRGB(A, 0.3 * cm)).mx < 0.3) return 'blåsvart'; // jod og stivelse
  if (mx < 0.35 && /^(gul|blå)grønn$/.test(navn)) return 'mørkegrønn';
  return mx < 0.35 && !navn.startsWith('mørk') ? (navn === 'fiolett' || navn === 'rødfiolett' ? 'mørk ' : 'mørke') + navn.replace('lys ', '') : navn;
}
/**
 * Fargenavnet etter en endring. Blekner et fargestoff på grensa mellom blått og fiolett, flytter kuløren seg noen grader uten at det er kommet et nytt stoff
 * (krystallfiolett går fra 252° til 228°). Er spekteret like i formen, er fargen den samme, bare lysere.
 */
export function nyFarge(fra: string, A0: ArrayLike<number> | null, A1: ArrayLike<number>, cm = 5): string {
  const til = vaeskefarge(A1, cm), slekt = (n: string) => n.replace(/^(svakt |lys |mørke|mørk )/, ''); if (!A0 || til === 'fargeløs' || slekt(til) === slekt(fra)) return til;
  const paaGrensa = (A: ArrayLike<number>) => { const { h } = kulor(transmittedRGB(A, cm)); return h > 220 && h < 270; };
  if (!/blå|fiolett/.test(fra) || !paaGrensa(A0) || !paaGrensa(A1)) return til;
  let p = 0, q = 0, r = 0; for (let i = 0; i < A1.length; i++) { p += A0[i] * A1[i]; q += A0[i] ** 2; r += A1[i] ** 2; }
  return p * p > 0.996 * q * r ? (r < q ? 'lys ' : '') + slekt(fra) : til;
}
/**
 * Fargen man ser på en grumsete væske. Lyset spres mellom partiklene og går gjennom mye væske på veien, så dette er Kubelka–Munk med
 * K/S lagt sammen for partiklene og det oppløste stoffet: R = 1 + q − √(q² + 2q). Farget melk blir lys rosa, og ufarget melk hvit.
 */
export function grumsergb(A: ArrayLike<number>, turb: number, spred: RGB): RGB {
  const T = transmittedRGB(A, 1);
  return spred.map((R, i) => {
    const q = (R > 1e-6 ? (1 - R) ** 2 / (2 * R) : 1e3) + Math.max(0, -Math.log(Math.max(T[i], 1e-9))) / Math.max(turb, 1e-6);
    return 1 + q - Math.sqrt(q * q + 2 * q);
  }) as RGB;
}
/** Navnet på fargen til en grumsete væske. */
export const grumsefarge = (A: ArrayLike<number>, turb: number, spred: RGB): string => fargenavn(grumsergb(A, turb, spred)).navn;
export const stoffFarge = (s: Substance, fint: boolean): RGB => hexToLinear((fint && s.pulverfarge) || s.farge);

const FAREGASS: [string, RegExp][] = [
  ['NO2', /NO₂|N₂O₄|nitrogen(mon|di)?oksid/i], ['Cl2', /\bklor(gass)? er|giftig gass/i], ['SO2', /SO₂|svovel(di)?oksid/i], ['H2S', /H₂S|hydrogensulfid/i], ['Br2', /\bbrom /i], ['CO', /\bCO er|karbonmonoksid/i], ['CHCl3', /kloroform/i],
];
/** Hvilke giftige gasser en advarsel handler om, så den samme faren ikke meldes en gang per delreaksjon. */
export const faregasser = (tekst: string): string[] => FAREGASS.filter(([, r]) => r.test(tekst)).map(([g]) => g);

/** Slaget kar ut fra rommål (mL) og full åpning (cm²): et grunt kar er åpent, et smalt og lite er et rør. */
export const karslag = (mL: number, cm2: number): Kar => (!cm2 || !mL ? 'glass' : mL / cm2 < 4 ? 'apen' : cm2 < 5 && mL <= 30 ? 'ror' : 'glass');
const DUGG: Record<Kar, string> = { ror: 'det dugger øverst i røret', glass: 'det dugger på glasset', apen: 'det stiger damp' };
/** «{dugg}» i en observasjon er vanndamp fra noe tørt som varmes. Hva man ser av den, kommer an på karet: over en digel dugger det ikke. */
export const iKaret = (tekst: string, kar: Kar = 'glass'): string => tekst.replace('{dugg}', DUGG[kar]).replace('{Dugg}', stor(DUGG[kar]));

export const stor = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);

const ref = (id: string): Ref => (id === 'H2O' ? 'H2O' : 'aq:' + id);

const ALKALI = new Set(['Na+', 'K+', 'Li+']); // ioneparene med dem er så svake at de ikke hører hjemme i en ligning
/** Setter inn den arten hver komponent faktisk foreligger som (NH3 i basisk, CO2 i sur løsning, komplekser …).
 * `salt`: et lettløselig salt går i løsning som ionene det er bygd av, også om metallionet hydrolyserer etterpå. */
export function medDominerende(st: Record<string, number>, sys: System, L: Losning, db: ChemDb, partner?: (komponent: string, med: string) => boolean, salt = false): Record<string, number> {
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
      if (v <= 0 || sp.ionepar || Object.keys(sp.stoich).some((k) => k !== neste && (ferdig.has(k) || (!(k in st) && ALKALI.has(k)) || (salt && k === 'H+' && sp.stoich[k] < 0 && sp.h2o > 0) || (partner && k !== 'H+' && !(k in st) && !partner(k, neste))))) return;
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
  // Når syre feller stoffet (kiselsyre, benzosyre, fettsyrer), er det H⁺ som går med også om løsningen fortsatt er basisk.
  return lagLigning(forkort(st), { basisk: pH > 4 && !(st['aq:H+'] < 0) });
}

/** Oppløsning skrevet med artene som faktisk dannes: 'AgCl(s) + 2NH₃(aq) → Ag(NH₃)₂⁺(aq) + Cl⁻(aq)'. `blir`: bunnfallet ionene går over i med en gang.
 * `partner`: er det nok av en komponent i løsningen til at den kan stå i ligningen? Et snev av jern(III) forklarer ikke at salisylsyre løses. */
export function opplosningsregnskap(i: StoffInfo, sys: System, L: Losning, db: ChemDb, blir?: StoffInfo, partner?: (komponent: string, med: string) => boolean): Record<Ref, number> {
  const st: Record<string, number> = { ...i.s.aq!.stoich, H2O: i.s.aq!.h2o ?? 0 }, ut: Record<Ref, number> = { ['s:' + i.s.id]: -1 };
  if (blir) {
    const b = blir.s.aq!, kat = Object.keys(st).find((k) => k !== 'H+' && b.stoich[k] && db.comp.get(k)!.charge > 0)!, f = st[kat] / b.stoich[kat];
    ut['s:' + blir.s.id] = f; for (const k in b.stoich) st[k] = (st[k] ?? 0) - f * b.stoich[k]; st.H2O -= f * (b.h2o ?? 0);
  }
  // Et surt salt gir først det anionet det er bygd av, også når litt av det protolyseres videre: NaHSO₄ → Na⁺ + HSO₄⁻.
  let anion = '';
  if (st['H+'] > 0) for (let j = 0; j < sys.ns; j++) {
    const sp = db.spes.get(sys.species[j])!, k = Object.keys(sp.stoich).find((q) => q !== 'H+');
    if (k && sp.stoich['H+'] === st['H+'] && st[k] === sp.stoich[k] && Object.keys(sp.stoich).length === 2 && Object.keys(st).some((q) => ALKALI.has(q) && st[q] > 0) && L.n[j] > 0.05 * (sys.species.reduce((q, id, a) => q + L.n[a] * (db.spes.get(id)!.stoich[k] ?? 0), 0))) { anion = sp.id; delete st[k]; delete st['H+']; break; }
  }
  const d = medDominerende(st, sys, L, db, partner, i.s.aq!.logK === undefined);
  for (const k in d) ut[ref(k)] = d[k];
  if (anion) ut[ref(anion)] = 1;
  return forkort(ut);
}
