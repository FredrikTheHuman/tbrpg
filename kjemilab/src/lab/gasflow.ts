/** Gass: tette og åpne beholdere, trykk, slanger, gassprøyte, oppsamling over vann og kondens i kjøleren. */
import { Mixture } from '../chem/mixture.ts';
import { damptrykk } from '../chem/engine.ts';
import { HENRY, henry, psatVann, Rbar, romluft } from '../chem/gases.ts';
import { molarMasse } from '../chem/formula.ts';
import { substance } from '../chem/registry.ts';
import { psat } from '../chem/thermo.ts';
import type { Substance, SubstanceId } from '../chem/types.ts';
import { erPropp, kapasitet, profilAv, randvolum, rRand, utstyr } from './catalog.ts';
import { DRAPE, hellI, mottaker, sol, stralefarge, tut } from './transfer.ts';
import { klem } from './geom.ts';
import { tall } from './instruments.ts';
import { gasstemperatur } from './rorvarme.ts';
import { flaskesprekk, proppuhell } from './uhell-regler.ts';
import type { LabObject, ObjId, Tube } from './types.ts';
import type { World } from './world.ts';

type Beholder = LabObject & { mix: Mixture };
type Gass = Record<SubstanceId, number>;

export interface Lukking {
  type: 'åpen' | 'tett' | 'slange' | 'bro' | 'tilbakeløp' | 'sprøyte' | 'omvendt' | 'inni' | 'under' | 'hvelv';
  /** Fri åpning mot romlufta, cm². */
  apning: number;
  propp?: LabObject; slange?: Tube; mot?: LabObject; bro?: LabObject;
}

const summer = (g: Gass) => { let n = 0; for (const k in g) n += Math.max(0, g[k]); return n; };
/** Gassvolum i mL ved romtemperatur og lufttrykk. */
export const gassmL = (w: World, mol: number, T = w.Tamb) => (mol * Rbar * T * 1000) / w.P;

/** Slangen som er koblet til objektet eller til proppen i det. */
export function slangeFra(w: World, ...ider: ObjId[]): { slange: Tube; mot: LabObject } | null {
  for (const s of w.tubes) {
    if (s.med !== 'slange') continue;
    const annen = ider.includes(s.fra) ? s.til : ider.includes(s.til) ? s.fra : null, mot = annen !== null ? w.objekt(annen) : undefined;
    if (mot) return { slange: s, mot };
  }
  return null;
}

export function tetthet(w: World, o: LabObject): Lukking {
  if (o.type === 'gassproyte') return { type: 'sprøyte', apning: 0 };
  if (o.state.invertert && o.parent?.slot === 'oppsamling' && !proppet(w, o)) return { type: 'omvendt', apning: 0 };
  // Holdes opp ned over en flamme: varm, lett gass blir fanget, og bare overskuddet siver ut under kanten.
  if ((w.rt(o.id).mem.hette ?? -1) > w.t) return { type: 'åpen', apning: 0.3 };
  if (o.state.tett || o.state.kork) return { type: 'tett', apning: 0 };
  if (o.parent?.slot === 'munn' && o.state.invertert) return { type: 'hvelv', apning: 0 };
  const rundt = o.parent?.slot === 'ror' ? w.objekt(o.parent.id) : undefined;
  if (rundt?.mix && tetthet(w, rundt).type !== 'åpen') return { type: 'inni', apning: 0, mot: rundt };
  const p = profilAv(o), full = p ? Math.PI * (rRand(p) * 100) ** 2 : o.type === 'hoffmannapparat' ? 1 : 2;
  if (o.state.filterpapir) return { type: 'åpen', apning: 110 };
  const m = w.barn(o.id, 'munn')[0];
  if (m?.type === 'propp') return { type: 'tett', apning: 0, propp: m };
  if (m?.type === 'gummipropp') {
    const s = slangeFra(w, m.id, o.id);
    if (s) return { type: 'slange', apning: 0, propp: m, slange: s.slange, mot: s.mot };
    return m.state.apen ? { type: 'åpen', apning: 0.2, propp: m } : { type: 'tett', apning: 0, propp: m };
  }
  if (m?.type === 'destillasjonsbro') return { type: 'bro', apning: 0, bro: m };
  if (m?.type === 'liebigkjoler') return { type: 'tilbakeløp', apning: 0, bro: m };
  if (m?.type === 'reagensror') return { type: 'under', apning: 0.3, mot: m };
  if (m) return { type: 'åpen', apning: full * (m.mix && !utstyr(m.type).tags.includes('trakt') ? 0.08 : 0.4) };
  if (o.state.lokk) return { type: 'åpen', apning: Math.min(1, full * 0.05) };
  return { type: 'åpen', apning: full };
}

const GIFTIG: Record<string, { grense: number; tekst: string }> = {
  Cl2: { grense: 2e-5, tekst: 'Det kommer klorgass. Den er giftig og etser luftveiene. Arbeid i avtrekk.' },
  NO2: { grense: 2e-5, tekst: 'Det kommer brun nitrogendioksidgass. Den er svært giftig. Arbeid i avtrekk.' },
  H2S: { grense: 1e-5, tekst: 'Det kommer hydrogensulfid, som lukter råtne egg og er svært giftig. Arbeid i avtrekk.' },
  SO2: { grense: 4e-5, tekst: 'Det kommer svoveldioksid med stikkende lukt. Arbeid i avtrekk.' },
  Br2: { grense: 2e-5, tekst: 'Det kommer bromdamp. Den er giftig og etsende. Arbeid i avtrekk.' },
  NH3: { grense: 2e-4, tekst: 'Det lukter stikkende av ammoniakk. Sørg for god ventilasjon.' },
  HCl: { grense: 1e-4, tekst: 'Det ryker hydrogenklorid av løsningen. Dampen etser. Arbeid i avtrekk.' },
  CO: { grense: 2e-5, tekst: 'Det dannes karbonmonoksid, en giftig gass uten lukt. Arbeid i avtrekk.' },
};
function slippUt(w: World, o: LabObject, g: Gass): void {
  const m = w.rt(o.id).mem;
  for (const k in g) {
    const f = GIFTIG[k];
    if (!f || !(g[k] > 0)) continue;
    m[`ut:${k}`] = (m[`ut:${k}`] ?? 0) + g[k];
    if (m[`ut:${k}`] > f.grense) w.meldSjelden(`gift:${k}`, k === 'NH3' || k === 'HCl' ? 1800 : 600, k === 'NH3' || k === 'HCl' ? 'advarsel' : 'fare', f.tekst, o.id);
  }
}

/** Volumet av det en gummipropp stikker ned i halsen (rundt 1 cm), mL. Gassen under blir presset ut i slangen, og sprøyta hopper noen milliliter. */
export function proppvolum(w: World, o: LabObject): number {
  const p = profilAv(o);
  // Uten slange slipper lufta ut forbi proppen før den tetter.
  return p && w.barn(o.id, 'munn').some((x) => x.type === 'gummipropp' && !x.state.apen && slangeFra(w, x.id, o.id)) ? Math.min(4, 0.8 * Math.PI * (rRand(p) * 100) ** 2, 0.1 * randvolum(o)) : 0;
}
/** Trykket i en tett beholder, bar. T er temperaturen gassen har i middel. */
export function gasstrykk(w: World, o: Beholder): { P: number; Vh: number; n: number; T: number } {
  const Vh = Math.max(0.02, randvolum(o) - proppvolum(w, o) - o.mix.volume - o.mix.fastVolum) / 1000, n = summer(o.mix.state.gas), T = gasstemperatur(w, o, w.Tamb);
  return { P: (n * Rbar * T) / Vh, Vh, n, T };
}
function taGass(m: Mixture, mol: number): Gass {
  const g = m.state.gas, n = summer(g), f = n > 0 ? Math.min(1, mol / n) : 0, ut: Gass = {};
  for (const k in g) if (g[k] > 0) { ut[k] = g[k] * f; g[k] -= ut[k]; }
  m.rt.stille = false;
  return ut;
}

/** Et tomt glass har bare veggen og lufta: det varmes og kjøles uten kjemi. Er det lukket, utvider lufta seg ut i slangen eller trykket stiger. */
export function tomtGlass(w: World, o: Beholder, dt: number): void {
  const r = w.rt(o.id), s = o.mix.state, C = Math.max(0.5, r.env.Cves ?? 10), Ta = r.rom?.T ?? w.Tamb;
  if (o.type === 'gassproyte' || !profilAv(o)) { r.gassMLs = 0; return; }
  const dT = s.T - Ta; if (r.heatW === 0 && Math.abs(dT) < 0.02 && !s.mem._luft) { r.gassMLs = 0; return; }
  const UA = Math.max(1e-4, r.UA), Tinf = Ta + r.heatW / UA; s.T = Tinf + (s.T - Tinf) * Math.exp((-UA * dt) / C); r.aktivTil = Math.max(r.aktivTil, w.t + 1);
  const l = tetthet(w, o);
  if (l.type === 'åpen') { r.gassMLs = 0; s.gas = {}; delete s.mem._luft; return; }
  if (!s.mem._luft) { const T = s.T; fyllMedLuft(w, o); for (const k in s.gas) s.gas[k] *= w.Tamb / T; }
  flyttGass(w, o, {}, l, dt);
}

/** Kalles rett etter Mixture.step() med det som forlot gassrommet. */
export function flyttGass(w: World, o: LabObject & { mix: Mixture }, ut: Gass, l: Lukking, dt: number): void {
  const r = w.rt(o.id);
  const glatt = (mL: number) => { r.gassMLs += (mL / dt - r.gassMLs) * Math.min(1, dt / 0.6); };
  if (l.type === 'åpen') {
    r.trykk = w.P;
    slippUt(w, o, ut);
    glatt(gassmL(w, summer(ut)));
    r.mem.ut = ut;
    return;
  }
  if (l.type === 'under') { r.trykk = w.P; glatt(gassmL(w, summer(ut))); r.mem.ut = ut; stigOpp(w, o, l.mot as Beholder, ut); return; }
  if (l.type === 'hvelv') { r.trykk = w.P; r.gassMLs = 0; return; }
  if (l.type === 'inni') { r.gassMLs = 0; blandGass(w, o, l.mot as Beholder, dt); return; }
  if (l.type === 'omvendt') { omvendt(w, o); r.gassMLs = 0; return; }
  if (l.type === 'sprøyte') { sprøytevolum(w, o); return; }
  const { P, Vh, T } = gasstrykk(w, o);
  r.trykk = P;
  if (l.type === 'tett') { r.gassMLs = 0; if (P > 1.15 * w.P) overtrykk(w, o, l, P); return; }

  const dn = ((P - w.P) * Vh) / (Rbar * T);
  if (dn < 0) { if (l.slange) { l.slange.mLs = 0; sugTilbake(w, o, l, -dn, P); } r.gassMLs *= 0.8; return; }
  const g = taGass(o.mix, dn * Math.min(1, dt / 0.15));
  if (l.type === 'tilbakeløp') { glatt(gassmL(w, summer(g))); tilbakelop(w, o, l.bro!, g); return; }
  if (l.type === 'bro') { glatt(gassmL(w, summer(g))); kondenser(w, o, l.bro!, g, dt); return; }
  // Slangen er i romtemperatur: det som er over metningstrykket for vann, dugger på veggen.
  const y = psatVann(w.Tamb) / w.P, tort = summer(g) - (g.H2O ?? 0);
  if (g.H2O) g.H2O = Math.min(g.H2O, (y / (1 - y)) * tort);
  const mL = gassmL(w, summer(g));
  glatt(mL);
  l.slange!.mLs = r.gassMLs;
  const rest = lever(w, l.mot!, gjennomSlange(w, l.slange!, g), w.Tamb, dt);
  if (rest) for (const k in rest) o.mix.state.gas[k] = (o.mix.state.gas[k] ?? 0) + rest[k];
  if (rest && P > 1.35 * w.P) overtrykk(w, o, l, P);
}

/** Gassrommet i et lite rør inne i en lukket kolbe er åpent mot resten av kolben: sammensetningen jevnes ut på noen sekunder. */
function blandGass(w: World, o: Beholder, kolbe: Beholder, dt: number): void {
  const a = o.mix.state.gas, b = kolbe.mix.state.gas, V1 = Math.max(0.2, randvolum(o) - o.mix.volume - o.mix.fastVolum), V2 = Math.max(0.5, randvolum(kolbe) - kolbe.mix.volume - kolbe.mix.fastVolum);
  const f = 1 - Math.exp(-dt / 3), x = V1 / (V1 + V2);
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { const d = f * (((a[k] ?? 0) + (b[k] ?? 0)) * x - (a[k] ?? 0)); a[k] = (a[k] ?? 0) + d; b[k] = (b[k] ?? 0) - d; }
  w.rt(o.id).trykk = gasstrykk(w, kolbe).P; kolbe.mix.rt.stille = false;
}
const LUFTVEKT = 28.96;
/** Fyll et tomt glass med romluft, så gass som kommer til siden, blander seg med den. */
export function fyllMedLuft(w: World, o: Beholder): void {
  if (o.mix.state.mem._luft) return;
  const luft = romluft(w.Tamb, w.P), V = Math.max(0, randvolum(o) - proppvolum(w, o) - o.mix.volume - o.mix.fastVolum) / 1000;
  for (const k in luft) o.mix.state.gas[k] = (o.mix.state.gas[k] ?? 0) + (luft[k] * V) / (Rbar * w.Tamb);
  o.mix.state.mem._luft = 1;
}
/**
 * Gass fra et rør opp i et tomt rør som holdes opp ned over det. Gass som er lettere enn luft, stiger opp og presser lufta ut nederst.
 * Den som er like tung eller tyngre, renner ut mellom rørene. Det lekker halvparten så lett ut lett gass som luft (anslag), siden den samler seg øverst.
 */
function stigOpp(w: World, fra: Beholder, til: Beholder, g: Gass): void {
  const n = summer(g); if (!(n > 0)) return;
  let m = 0; for (const k in g) m += g[k] * (LETTVEKT[k] ??= molarMasse(substance.get(k)?.formula ?? k));
  const opp = klem((LUFTVEKT - 0.8 - m / n) / 6, 0, 1), rest: Gass = {}, inne = til.mix.state.gas, T = til.mix.state.T;
  fyllMedLuft(w, til);
  for (const k in g) { inne[k] = (inne[k] ?? 0) + g[k] * opp; rest[k] = g[k] * (1 - opp); }
  if (inne.H2O) inne.H2O = Math.min(inne.H2O, ((psatVann(T) * randvolum(til)) / 1000) / (Rbar * T)); // resten dugger på glasset
  const over = summer(inne) - (w.P * randvolum(til)) / 1000 / (Rbar * T);
  if (over > 0) {
    const vekt = (k: string) => ((LETTVEKT[k] ??= molarMasse(substance.get(k)?.formula ?? k)) < 25 ? 0.5 : 1); let s = 0; for (const k in inne) s += inne[k] * vekt(k);
    for (const k in inne) { const d = Math.min(inne[k], (over * inne[k] * vekt(k)) / s); inne[k] -= d; rest[k] = (rest[k] ?? 0) + d; }
  }
  til.mix.rt.stille = false; slippUt(w, fra, rest); w.rt(til.id).aktivTil = w.t + 3;
  const mem = w.rt(til.id).mem; for (const k in g) if (LETTVEKT[k] > LUFTVEKT + 1 && k !== 'O2') mem.tung = (mem.tung ?? 0) + rest[k];
  if (mem.tung > 2e-4) w.meldSjelden(`tung:${til.id}`, 1e9, 'info', `Gassen er tyngre enn luft og stiger ikke opp i ${w.navnB(til)}. Samle den i et glass som står med åpningen opp, eller over vann.`, fra.id);
}
const LETTVEKT: Record<string, number> = {};

/** Gass fra en slange inn i mottakeren. Returnerer det som ikke fikk plass. */
/** En slange på 40 cm med 3 mm åpning rommer 2,8 mL. */
const SLANGEVOLUM = (Math.PI * 0.15 ** 2 * 40) / 1000;
/** En slange som ikke har vært brukt, er full av luft. Den hører til proppen, sprøyta eller lighteren den sitter på, og beholder gassen når den andre enden flyttes. */
export function nySlange(w: World, kilde: LabObject): void { kilde.state.slangeluft ??= (w.P * SLANGEVOLUM) / (Rbar * w.Tamb); }
/** Gassen skyver lufta i slangen foran seg. */
export function gjennomSlange(w: World, slange: Tube, g: Gass): Gass {
  const s = w.krev(slange.fra).state, n = summer(g), x = Math.min(n, (s.slangeluft as number) ?? 0); if (!(x > 0)) return g;
  s.slangeluft -= x; const ut: Gass = {}, luft = romluft(w.Tamb, w.P);
  for (const k in g) ut[k] = g[k] * (1 - x / n);
  for (const k in luft) ut[k] = (ut[k] ?? 0) + (luft[k] / w.P) * x;
  return ut;
}
export function lever(w: World, til: LabObject, g: Gass, T: number, dt: number): Gass | null {
  if (summer(g) <= 0) return null;
  if (til.type === 'gummipropp') { const f = til.parent && w.objekt(til.parent.id); return f ? lever(w, f, g, T, dt) : null; }
  if (!til.mix) { slippUt(w, til, g); return null; }
  const b = til as Beholder, r = w.rt(b.id);
  r.aktivTil = w.t + 3;
  if (til.type === 'gassproyte') {
    const plass = kapasitet(til) - (til.state.mL as number), v = gassmL(w, summer(g));
    if (plass <= 0) { w.meldSjelden('full', 30, 'advarsel', 'Gassprøyta er full. Ta av slangen før trykket blir for høyt.', til.id); return g; }
    const f = Math.min(1, plass / v), rest: Gass = {};
    for (const k in g) { b.mix.state.gas[k] = (b.mix.state.gas[k] ?? 0) + g[k] * f; rest[k] = g[k] * (1 - f); }
    b.mix.rt.stille = false;
    sprøytevolum(w, b);
    return f < 1 ? rest : null;
  }
  if (til.state.invertert) {
    const kar = til.parent && w.objekt(til.parent.id); // boblene stiger gjennom vannet i sylinderen, eller i karet når den er full av gass
    opptak(w, b.mix.volume > 2 || !kar?.mix ? b.mix : kar.mix, g, 0.1, 0.998, (k, n) => b.mix.addGas(k, n, T)); omvendt(w, b); w.endret(b.id); return null;
  }
  if (b.mix.volume > 0.5) boble(w, b, g, T, dt);
  else for (const k in g) b.mix.addGas(k, g[k], T);
  w.endret(b.id);
  return null;
}

/**
 * Gass som bobler opp gjennom væsken: en del løser seg før boblene når overflaten, og `ut` får resten.
 * `lett` er andelen for HCl og ammoniakk, som tas nesten helt opp.
 * Eddikdamp og andre damper som er fullt blandbare med vann, er borte før bobla når overflaten: diffusjonstida d²/(4π²·D·2,5) er 0,02 s i en 5 mm boble,
 * mot omtrent 0,3 s på vei opp. Uten det ville det luktet eddik av vannet på den andre siden av slangen.
 * `treg` er andelen for gasser som CO₂ i rent vann: en tredel når boblene er små og væsken røres rundt. For 5 mm bobler som stiger 10 cm (0,5 s)
 * i et stille måleglass er den kL·(6/d)·t·H·RT = 2·10⁻⁴ · 1200 · 0,5 · 0,9 ≈ 0,1. Den følger H, så hydrogen, oksygen og butan (H ≈ 0,001) løser seg nesten ikke på veien opp.
 */
function opptak(w: World, m: Mixture, g: Gass, treg: number, lett: number, ut: (k: string, n: number) => void): void {
  const n = summer(g);
  const los = w.nyMix({ T: m.state.T });
  for (const k in g) {
    if (!(g[k] > 0)) continue;
    let f = 0; const sp = m.harPolar ? losGass(m, k) : null;
    if (sp) {
      const p = (g[k] / n) * w.P, H = HENRY[k] ? henry(HENRY[k], m.state.T) : Infinity, metning = H === Infinity ? 0 : m.conc(`aq:${sp.id}`) / (H * p);
      f = (H > 20 ? (H === Infinity && k !== 'HCl' ? 0.9995 : lett) : H > 0.5 ? 0.7 : treg * Math.min(1, H / 0.039)) * klem(1 - metning, 0, 1);
      if (H < Infinity) f = Math.min(f, (Math.max(0, 1 - metning) * H * p * m.volume) / 1000 / g[k] + (sp.id === 'CO2' || sp.id === 'SO2' || sp.id === 'H2S' ? 0.35 : 0)); // syregassene brukes opp av basen etter hvert
      f = klem(f, 0, 1);
      for (const c in sp.stoich) los.state.aq[c] = (los.state.aq[c] ?? 0) + f * g[k] * sp.stoich[c];
      los.state.water += f * g[k] * sp.h2o;
    }
    if (f < 1) ut(k, g[k] * (1 - f));
  }
  if (Object.keys(los.state.aq).length) m.merge(los);
}
function boble(w: World, b: Beholder, g: Gass, T: number, dt: number): void {
  const r = w.rt(b.id), n = summer(g), mLs = gassmL(w, n) / dt, andel: Record<string, number> = {};
  for (const k in g) if (g[k] > 0) andel[k] = g[k] / n;
  // Boblene vokser med strømmen Q, V = 1,38·Q^1,2/g^0,6 (Davidson og Schüler 1960). Store bobler har mindre overflate og stiger fortere, så opptaket følger Q^−0,6.
  opptak(w, b.mix, g, 0.35 * Math.min(1, Math.pow(Math.max(mLs, 1e-3), -0.6)), 0.97, (k, q) => b.mix.addGas(k, q, T));
  r.stir = Math.max(r.stir, Math.min(0.8, 0.25 + 0.15 * mLs));
  r.mem.boblerInn = { t: w.t, mLs, andel };
}
const losformer = new Map<string, { id: string; stoich: Record<string, number>; h2o: number } | null>();
/** Formen gassen har i vann. */
function losGass(m: Mixture, k: string): { id: string; stoich: Record<string, number>; h2o: number } | null {
  let f = losformer.get(k);
  if (f === undefined) {
    f = null;
    for (const [id, sp] of m.db.spes) if (sp.gass === k) { f = { id, stoich: sp.stoich, h2o: sp.h2o }; break; }
    const aq = substance.get(k)?.aq;
    if (!f && aq) f = { id: k, stoich: aq.stoich, h2o: aq.h2o ?? 0 };
    losformer.set(k, f);
  }
  return f;
}

/** Undertrykk i kolben: gass kommer tilbake fra sprøyta, og en slange nede i væske suger væsken bakover. */
function sugTilbake(w: World, o: Beholder, l: Lukking, dn: number, P: number): void {
  let til = l.mot!;
  if (til.type === 'gummipropp' && til.parent) til = w.objekt(til.parent.id) ?? til;
  const b = til.mix ? (til as Beholder) : null;
  if (b && til.type === 'gassproyte') {
    const g = taGass(b.mix, dn);
    for (const k in g) o.mix.state.gas[k] = (o.mix.state.gas[k] ?? 0) + g[k];
    sprøytevolum(w, b);
    return;
  }
  if (til.state.invertert) return; // vannet i karet holder igjen
  if (b && b.mix.volume > 1) { // slangen når nesten ned til bunnen
    if (P > w.P - 0.02) return; // væskesøylen i slangen holder igjen
    const v = Math.min(3, b.mix.volume - 0.9, ((w.P - P) / w.P) * gasstrykk(w, o).Vh * 1000), T = Math.max(o.mix.state.T, w.rt(o.id).Tvegg ?? 0) - 273.15, gass = o.mix.state.gas;
    const loses = ((gass.NH3 ?? 0) + (gass.HCl ?? 0) + (gass.SO2 ?? 0)) > 0.02 * summer(gass);
    hellI(w, o, b.mix.takeVolume(v)); w.endret(b.id);
    // Kald væske i et varmt glass kan få det til å sprekke. I et kaldt glass er innsugingen ufarlig, og i ammoniakkfontenen er den meningen.
    if (T > 60) w.meldSjelden('tilbakeslag', 60, 'fare', 'Tilbakeslag! Gassen i glasset trekker seg sammen når den avkjøles, og væske suges bakover gjennom slangen. Det varme glasset kan sprekke. Ta alltid slangen opp av væsken før du slukker brenneren.', o.id);
    else if (loses) w.meldSjelden('innsug', 600, 'info', `Gassen løser seg i vannet. Trykket i ${w.navnB(o)} faller, og lufttrykket presser væsken inn gjennom slangen.`, o.id);
    else w.meldSjelden('innsug', 600, 'advarsel', `Gassen i ${w.navnB(o)} trekker seg sammen når den avkjøles, og lufttrykket presser væske inn gjennom slangen. Ta slangen opp av væsken hvis du ikke vil ha den inn.`, o.id);
    return;
  }
  // Åpen ende: luft kommer inn igjen.
  o.mix.addGas('N2', dn * 0.79, w.Tamb); o.mix.addGas('O2', dn * 0.21, w.Tamb);
}

function overtrykk(w: World, o: Beholder, l: Lukking, P: number): void {
  const r = w.rt(o.id);
  if (l.propp && P > 1.35 * w.P) {
    w.los(l.propp, undefined, true);
    w.lyd('smell', o.id, 0.8);
    w.melding('fare', `Proppen spretter av! Trykket i ${w.navnB(o)} ble ${tall(P, 1)} bar. Varm aldri opp, og lag aldri gass i, en tett beholder. Gassen må ha en vei ut.`, o.id);
    const x = gasstrykk(w, o); slippUt(w, o, taGass(o.mix, ((P - w.P) * x.Vh) / (Rbar * x.T)));
    proppuhell(w, o, l.propp, P, x.Vh);
  } else if (o.state.tett || o.state.kork) {
    if (P < 1.3 * w.P && o.state.kork) return;
    const x = gasstrykk(w, o);
    if (o.state.kork) { // korken er skrudd på og gir ikke etter. Ei brusflaske tåler trykket fra karbondioksidet, men ikke 7 bar.
      if (P > 7 * w.P) flaskesprekk(w, o, P, x.Vh); else if (!o.state.skrukork) w.meldSjelden('kork', 60, 'fare', 'Det bygger seg opp trykk i flaska. Løsne korken, ellers kan den sprekke.', o.id);
      r.aktivTil = w.t + 2; return;
    }
    const g = taGass(o.mix, ((P - w.P) * x.Vh) / (Rbar * x.T));
    slippUt(w, o, g);
    w.meldSjelden('kork', 60, 'info', 'Gassen presser seg ut under lokket.', o.id);
  } else w.meldSjelden('trykk', 30, 'advarsel', `Trykket stiger i ${w.navnB(o)} (${tall(P, 2)} bar).`, o.id);
  r.aktivTil = w.t + 2;
}

/** Krana eller proppen åpnes et øyeblikk: overtrykket slipper ut. Gir trykket det var, bar. */
export function slippTrykk(w: World, o: Beholder): number {
  const x = gasstrykk(w, o); if (x.P > w.P) slippUt(w, o, taGass(o.mix, ((x.P - w.P) * x.Vh) / (Rbar * x.T)));
  w.rt(o.id).trykk = Math.min(x.P, w.P); w.endret(o.id); return x.P;
}

function sprøytevolum(w: World, o: LabObject & { mix: Mixture }): void {
  o.mix.state.T = w.Tamb; // stempelet står i romtemperatur
  o.state.mL = Math.min(kapasitet(o), gassmL(w, summer(o.mix.state.gas)));
}

/**
 * Sylinder opp ned i karet: vannstanden stiller seg slik at trykket inni er lik lufttrykket. Damptrykket til vannet er med,
 * så avlest volum er litt større enn volumet av tørr gass.
 */
export function omvendt(w: World, o: Beholder): void {
  const kar = o.parent && (w.objekt(o.parent.id) as Beholder | undefined);
  if (!kar?.mix) return;
  const T = o.mix.state.T, cap = randvolum(o), Vh = cap - o.mix.volume;
  const tort = summer(o.mix.state.gas) - (o.mix.state.gas.H2O ?? 0), pt = w.P - psatVann(T), V = (tort * Rbar * T * 1000) / pt;
  const dV = Math.min(V, cap) - Vh;
  o.mix.state.gas.H2O = V > 0 ? (psatVann(T) * Math.min(V, cap)) / 1000 / (Rbar * T) : 0;
  if (dV > 1e-3) { hellI(w, kar, o.mix.takeVolume(Math.min(dV, o.mix.volume))); w.endret(o.id); }
  else if (dV < -1e-3 && kar.mix.volume > -dV + 200) { o.mix.merge(kar.mix.takeVolume(-dV)); w.endret(kar.id); w.endret(o.id); }
  if (V > cap) { slippUt(w, o, taGass(o.mix, summer(o.mix.state.gas) * (1 - cap / V))); w.meldSjelden('full', 30, 'info', `Det er ikke plass til mer gass i ${w.navnB(o)}. Resten bobler ut under kanten.`, o.id); }
}
/** Står det en tett gummipropp i åpningen? */
export const proppet = (w: World, o: LabObject): boolean => w.barn(o.id, 'munn').some((b) => erPropp(b) && !b.state.apen);
/** Et rør opp ned uten propp og uten væske under holder ikke på væska: den renner ut, og like mye luft kommer inn. Bare en film blir igjen på glasset. */
export function rennUt(w: World, o: Beholder, kar?: Beholder): void {
  const V = o.mix.volume - 0.05; if (!(V > 0.05)) return;
  const g = o.mix.state.gas, luft = romluft(w.Tamb, w.P), farge = stralefarge(w, o.id).farge, gass = summer(g) - (g.H2O ?? 0) > 1e-5, ut = o.mix.takeVolume(V, { medFast: true });
  for (const k in luft) g[k] = (g[k] ?? 0) + (luft[k] * V) / 1000 / (Rbar * w.Tamb);
  o.mix.state.mem._luft = 1; o.mix.rt.stille = false; w.endret(o.id);
  if (kar) hellI(w, kar, ut); else sol(w, w.worldPose(o.id).pos, V, farge);
  const hva = `Væska i ${w.navnB(o)} renner ut${kar ? '' : ' på benken'}, og like mye luft kommer inn.`;
  if (gass) w.meldSjelden('rennut', 20, 'info', `${hva} Vil du ha gassen uten luft, setter du i en propp mens åpningen er under væska.`, o.id); else if (!kar) w.meldSjelden('rennut', 20, 'advarsel', hva, o.id);
}
/** Oppsamlet gassvolum i en omvendt sylinder, mL. */
export const oppsamlet = (o: LabObject) => Math.max(0, randvolum(o) - (o.mix?.volume ?? 0));

/**
 * Damptrykkene over en væske med sammensetningen x, regnet som én fase: vann og alkohol med van Laar, og resten mot dem med ln γ = 0,9(1 − x)².
 * Treffer azeotropene etyletanoat–etanol (71,8 °C) og etyletanoat–etanol–vann (70,2 °C) innen 1 °C, og etyletanoat–vann (70,4 °C) innen 3 °C.
 */
function overVaeska(x: Gass): (T: number) => Gass {
  const polar: Gass = {}, andre: [string, Substance, number][] = []; let n = 0, na = 0;
  for (const k in x) if (x[k] > 0) {
    const s = substance.get(k)!; n += x[k];
    if (k === 'H2O' || s.aq?.fri) polar[k] = x[k]; else { andre.push([k, s, x[k]]); na += x[k]; }
  }
  const m = Mixture.fraDamp(polar, 25), xa = na / n, fw = (x.H2O ?? 0) / n;
  return (T) => {
    const p: Gass = {};
    for (const d of damptrykk(m, T)) p[d.gass] = (p[d.gass] ?? 0) + d.p * (1 - xa) * Math.exp(0.9 * xa * xa);
    for (const [k, s, q] of andre) p[k] = Math.min(1, (q / n) * Math.exp(0.9 * (1 - xa) ** 2) * Math.pow(12, fw * fw)) * psat(s, T);
    return p;
  };
}
/**
 * Duggpunktet til dampen, K. Uten kolonne kommer dampen rett fra kolben, og på termometeret dugger det en væske som er i likevekt med den.
 * Den væska har mindre av det flyktige enn dampen og koker derfor varmere enn destillatet. Finner x slik at dampen over x er y.
 */
export function duggpunkt(g: Gass, P: number): number {
  const y: Gass = {}; let n = 0;
  for (const k in g) if (g[k] > 0 && (k === 'H2O' || substance.get(k)?.fase === 'l')) { y[k] = g[k]; n += g[k]; }
  if (!(n > 0)) return 0;
  let x = { ...y }, T = 350;
  for (let runde = 0; runde < 60; runde++) {
    const trykk = overVaeska(x); let a = 280, b = 520, p: Gass = {}, T1 = T;
    for (let i = 0; i < 24 && b - a > 0.01; i++) { p = trykk(T1); if (summer(p) < P) a = T1; else b = T1; T1 = i < 2 && runde ? (a === T1 ? a + 2 : b - 2) : (a + b) / 2; if (T1 <= a || T1 >= b) T1 = (a + b) / 2; }
    p = trykk(T1); const sum = summer(p), ny: Gass = {}; let s = 0, avvik = Math.abs(T1 - T); T = T1;
    for (const k in y) { const f = p[k] > 0 ? (y[k] / n) / (p[k] / sum) : 1; avvik = Math.max(avvik, Math.abs(f - 1)); ny[k] = x[k] * Math.sqrt(Math.min(100, f)); s += ny[k]; }
    if (avvik < 0.01) break;
    for (const k in ny) ny[k] /= s; x = ny;
  }
  return T;
}
const kondenserer = (k: SubstanceId) => { const s = substance.get(k); return k === 'H2O' || (!!s && s.fase === 'l' && (s.kp ?? 200) > 28); };

/** Kjøleren står rett opp på kolben: dampen kondenserer og drypper tilbake, så blandingen kan koke lenge uten å koke bort. */
function tilbakelop(w: World, o: Beholder, kjoler: LabObject, g: Gass): void {
  const damp: Gass = {}, rest: Gass = {}, rk = w.rt(kjoler.id); let n = 0;
  for (const k in g) if (g[k] > 0) { if (kjoler.state.vann && kondenserer(k)) { damp[k] = g[k]; n += g[k]; } else { rest[k] = g[k]; if (kondenserer(k)) n += g[k]; } }
  slippUt(w, kjoler, rest);
  if (!kjoler.state.vann) { if (n > 1e-5) w.meldSjelden('torrkjoler', 60, 'advarsel', 'Kjølevannet er ikke på. Dampen kondenserer ikke, og kolben koker tørr.', kjoler.id); return; }
  const lager: Gass = (rk.mem.kond ??= {}); let mL = 0;
  for (const k in damp) lager[k] = (lager[k] ?? 0) + damp[k];
  for (const k in lager) mL += lager[k] * molvolum(k);
  if (mL < DRAPE) return;
  o.mix.merge(Mixture.fraDamp(lager, Math.max(30, o.mix.state.T - 273.15 - 25))); rk.mem.kond = {}; rk.drypp++; w.endret(o.id);
  w.meldSjelden(`tilbakelop:${o.id}`, 1e9, 'info', 'Dampen kondenserer i kjøleren og drypper tilbake i kolben. Det kalles koking med tilbakeløp.', kjoler.id);
}

/** Dampen går gjennom destillasjonshodet. Det som kan kondensere, renner ut av kjøleren. */
function kondenser(w: World, o: Beholder, bro: LabObject, g: Gass, dt: number): void {
  const rb = w.rt(bro.id), mLs = gassmL(w, summer(g)) / dt;
  let damp = 0; for (const k in g) if (k !== 'N2' && k !== 'O2' && k !== 'CO2') damp += g[k];
  // Termometeret i hodet viser damptemperaturen først når det strømmer nok damp forbi.
  rb.mem.mLs = (rb.mem.mLs ?? 0) + (mLs - (rb.mem.mLs ?? 0)) * Math.min(1, dt / 2);
  const strommer = damp > 0.5 * summer(g) && rb.mem.mLs > 1;
  if (strommer && w.t >= (rb.mem.nesteKp ?? 0)) { rb.mem.kp = Math.min(o.mix.state.T, duggpunkt(g, w.P) || o.mix.state.T); rb.mem.nesteKp = w.t + 1; }
  const mal = strommer ? rb.mem.kp ?? o.mix.state.T : w.Tamb;
  rb.mem.T = (rb.mem.T ?? w.Tamb) + (mal - (rb.mem.T ?? w.Tamb)) * Math.min(1, dt / (mal > w.Tamb ? 4 : 40));
  const kjoler = w.barn(bro.id, 'kjoler')[0];
  if (!kjoler) { slippUt(w, o, g); if (damp > 0 && mLs > 2) w.meldSjelden('ingenkjoler', 60, 'advarsel', 'Dampen går rett ut i rommet. Sett en liebigkjøler på sidearmen.', bro.id); return; }
  if (!kjoler.state.vann && mLs > 2) { w.meldSjelden('torrkjoler', 60, 'advarsel', 'Kjølevannet er ikke på. Dampen kondenserer ikke.', kjoler.id); slippUt(w, o, g); return; }
  const rk = w.rt(kjoler.id), lager: Gass = (rk.mem.kond ??= {});
  let mL = 0;
  for (const k in g) {
    if (!(g[k] > 0)) continue;
    if (kondenserer(k)) lager[k] = (lager[k] ?? 0) + g[k];
    else slippUt(w, kjoler, { [k]: g[k] });
  }
  for (const k in lager) mL += lager[k] * molvolum(k);
  rk.strom = Math.max(0, mL - (rk.mem.sist ?? 0)) / dt;
  rk.mem.sist = mL;
  if (mL < DRAPE) return; // samler seg til dråper
  const bit = Mixture.fraDamp(lager, 23);
  rk.mem.kond = {}; rk.mem.sist = 0; rk.drypp++;
  const til = mottaker(w, kjoler);
  if (til) { hellI(w, til, bit); rk.mem.solFra = undefined; return; }
  sol(w, tut(w, kjoler), mL, [1, 1, 1]); rk.mem.solFra ??= w.t;
  if (w.t - rk.mem.solFra > 5) w.meldSjelden('sol', 20, 'advarsel', 'Destillatet drypper på benken. Sett et glass under kjøleren.', kjoler.id); // noen dråper går til spille når forlaget byttes
}
/** Molart volum av kondensert væske, mL/mol. */
function molvolum(k: SubstanceId): number {
  const s = substance.get(k);
  return k === 'H2O' || !s ? 18.05 : molarMasse(s.formula) / (s.tetthet ?? 0.8);
}
