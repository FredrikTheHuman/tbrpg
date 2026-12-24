/**
 * Tidsutviklingen: varme, faseoverganger, oppløsning/felling, kinetikk, gass og fordamping. Alt som skjer i step() flytter stoff;
 * temperaturen følger av entalpiregnskapet til slutt i hvert deltrinn.
 */
import type { ChemEvent, Kar, KineticReaction, MixEnv, RateCtx, Ref, RGB, StepResult, SubstanceId } from './types.ts';
import type { Mixture } from './mixture.ts';
import type { SpeciesInfo, StoffInfo } from './db.ts';
import type { FastFase, System } from './solver.ts';
import { config } from './config.ts';
import { psat, R, T0, vanLaar, VANN } from './thermo.ts';
import { blandsmelte } from './smelting.ts';
import { HENRY, henry, M_LUFT, pHCl, Rbar, romluft } from './gases.ts';
import { fargeSees, GJENNOM, MINSTE_KRYSTALL, MINSTE_VAESKE, spredeflate, synsvei, TETT, UKLAR } from './synlig.ts';
import { artsnavn, faregasser, grumsefarge, grumsergb, iKaret, karslag, fargenavn, fellingsligning, lagLigning, nyFarge, opplosningsregnskap, stoffFarge, stor, vaeskefarge } from './tekst.ts';
import { hexToLinear, LAMBDA, transmittedRGB } from './spectra.ts';
import { absorbans, spredning } from './visual.ts';
import { denaturer } from './data/reactions/felles.ts';
import { flate, KORN_MM } from './mixture.ts';
import { korroder, korrosjonssjikt } from './korrosjon.ts';
import { blasOpp, karbonstov } from './karbonsoyle.ts';
import { nySkummengde, skumevne } from './skum.ts';
import { adsorberes, erLosemiddel, fargestoffliste, utsaltet } from './utsalting.ts';
import { forkort, tall } from './ligning.ts';
import { tolkFormel } from './formula.ts';

// ---------------------------------------------------------------- flyktig tilstand

interface Aktivitet { mol: number; sist: number; aktiv: boolean; /** Er dette løpet av prosessen meldt? */ meldt?: boolean; /** rt.nytt da prosessen sist ble meldt */ nytt?: number }

/** Alt som bare gjelder øyeblikket. Lagres ikke med tilstanden. */
export interface Runtime {
  /** Stoffer som kom med en matvare. Sukker, syre og salter fra tørrmelk eller frukt meldes samlet, ikke hver for seg. */
  deler: Map<SubstanceId, { id: SubstanceId; navn: string }>;
  t: number;
  /** L, fra siste env */
  kapasitet?: number;
  apning: number;
  omroring: number;
  /** Ingenting skjer: step() kan samle opp tid. */
  stille: boolean;
  vent: number;
  /** Bobler, glattet: mL/s */
  bobler: number;
  bobleKilde: 'bulk' | 'faststoff' | 'koking' | 'elektrode';
  bobleMm: number;
  /** mL skum og brus over væska */
  skum: number;
  roeyk: { rate: number; farge: RGB; tung: boolean };
  flamme: { farge: RGB; styrke: number; type: 'gass' | 'metall' | 'væske' | 'fast' } | null;
  gnister: number;
  glimt: { farge: RGB; styrke: number } | null;
  /** Det som gikk av i smell i siste step(): energien i kJ fra brennbar gass og fra faste blandinger, og reaksjonen som ga mest. Laben avgjør om glasset tåler det. */
  braa: { gass: number; fast: number; id: string };
  /** Lysutsendelse fra løsningen, 0..2 */
  lys: RGB;
  /** Overflatetemperatur på noe som brenner, K */
  Tglod: Record<SubstanceId, number>;
  akt: Map<string, Aktivitet>;
  ventende: ChemEvent[];
  /** `nokkel` skiller løp av prosesser som har samme id. */
  meld(ev: ChemEvent, mol: number, terskel?: number, nokkel?: string): boolean;
  /** Vokser når noe nytt skjer med innholdet: et nytt stoff (1), mer av det gamle (andelen), en flamme, stor temperaturendring. */
  nytt: number;
  /** Stoffer som har vært i glasset, og hvor mye fast stoff (mol) som er lagt i av hvert */
  kjent: Map<string, number>;
  Tmerke: number; tent: boolean;
  /** Fargeskifter som er meldt: hvor mange ganger, og rt.nytt da */
  skift: Map<string, { n: number; nytt: number }>;
  /** Kompleks → andel sist, for hysterese */
  andel: Map<string, number>;
  /** Tungtløselige stoffer som går i løsning: mest som har ligget der, mengden sist, og om det er meldt at bare litt løses */
  topp: Map<string, { topp: number; sist: number; litt?: boolean }>;
  /** Når det sist kom væske i glasset, og meldinger om at bare litt løses, som venter til alt er helt i */
  vaetet: number; utsatt: Map<SubstanceId, ChemEvent>;
  /** Det som avgjør hvor store krystallene blir: glattet kjølefart (K/s) og tida siden det kom noe i løsningen eller ble rørt kraftig i den. T og V er fra forrige deltrinn. */
  vekst: { T: number; V: number; kjol: number; ro: number };
  /** Mengden av hvert bunnfall da det sist ble meldt, mol */
  felt: Map<string, number>;
  /** Gasser man kjenner lukten av nå, og når en lukt sist ble meldt */
  lukter: Set<SubstanceId>; sistLukt: number;
  /** Når det sist ble advart mot hver giftig gass */
  varslet: Map<SubstanceId, number>;
  /** A er absorbansen ved forrige melding, sett tida det sist ble sett etter i en grumset væske. */
  farge: { siste: RGB[] | null; ny: RGB[] | null; navn: string; stabil: number; meldt: number; A: Float64Array | null; sett: number; /** synsveien `siste` og `navn` gjelder for */ vei: number; /** Navnet på det man ser i en grumset væske, når det kom, og det som sist holdt seg i tre sekunder. */ naa?: string; naaFra?: number; rolig?: string };
  /** Lengste deltrinn det er forsvarlig å ta nå, s. Vokser når lite endrer seg, og er kort når noe skjer. */
  takt: number; sist?: Avtrykk;
  /** Utveksling med omgivelsene siden blandingen ble laget. kJ inn som varme, kJ og gram ut med gass (netto). */
  regnskap: { Qinn: number; Hut: number; gUt: number };
}

interface Avtrykk { k: string; v: number[]; nAq: number }

export function nyRuntime(): Runtime {
  const rt: Runtime = {
    t: 0, takt: 0.25, apning: 20, omroring: 0, stille: false, vent: 0, bobler: 0, bobleKilde: 'bulk', bobleMm: 1, skum: 0,
    roeyk: { rate: 0, farge: [1, 1, 1], tung: false }, flamme: null, gnister: 0, glimt: null, braa: { gass: 0, fast: 0, id: '' }, lys: [0, 0, 0], Tglod: {},
    akt: new Map(), ventende: [], andel: new Map(), felt: new Map(), topp: new Map(), vaetet: -99, utsatt: new Map(), vekst: { T: 0, V: 0, kjol: 0, ro: 0 }, lukter: new Set(), sistLukt: -99, deler: new Map(), varslet: new Map(), farge: { vei: 0, siste: null, ny: null, navn: '', stabil: 0, meldt: -9, A: null, sett: -9 }, regnskap: { Qinn: 0, Hut: 0, gUt: 0 },
    nytt: 1, kjent: new Map(), Tmerke: NaN, tent: false, skift: new Map(),
    // En prosess meldes når den starter. For å meldes igjen må den ha ligget nede i 4 s, og noe nytt må ha skjedd med innholdet siden sist.
    // Ellers ville hver dråpe i en titrering gitt samme melding.
    meld(ev, mol, terskel = 1e-7, nokkel = ev.id) {
      let a = rt.akt.get(nokkel);
      if (!a) rt.akt.set(nokkel, (a = { mol: 0, sist: rt.t, aktiv: false }));
      if (rt.t - a.sist > 4) { a.aktiv = a.meldt = false; a.mol = 0; }
      a.mol += mol; a.sist = rt.t;
      if (a.meldt || a.mol < terskel) return false;
      a.aktiv = true;
      if (a.nytt !== undefined && rt.nytt - a.nytt < 1 || !ev.tekst) return false;
      a.meldt = true; a.nytt = rt.nytt;
      rt.ventende.push({ ...ev, t: rt.t, mol: a.mol });
      return true;
    },
  };
  return rt;
}

/** Hydroksidene av jern(II), mangan(II) og kobolt(II) lever under et sekund når det er nok hydrogenperoksid, klorin eller permanganat til å oksidere dem. Da ser ingen dem. */
const FLYKTIGE = new Set(['Fe(OH)2', 'Mn(OH)2', 'Co(OH)2']), OKSIDANTER: [string, number][] = [['H2O2', 2], ['ClO-', 2], ['MnO4-', 3]];
const flyktig = (m: Mixture, sub: SubstanceId): boolean => { if (!FLYKTIGE.has(sub)) return false; let e = 0; for (const [k, z] of OKSIDANTER) e += z * (m.state.aq[k] ?? 0); return e > m.mol('s:' + sub); };

/** Er prosessen i gang uten at det er noe nytt å si om den? Sparer arbeidet med å lage hendelsestekst. */
const erAktiv = (rt: Runtime, id: string) => { const a = rt.akt.get(id); return !!a && a.aktiv && rt.t - a.sist <= 4 && (a.meldt === true || rt.nytt - (a.nytt ?? -9) < 1); };

const TENSIDER = ['dodekylsulfat-', 'oleat-', 'stearat-', 'palmitat-'];
/** Det som skjer i selve øyeblikket noe helles i, og som ikke følger av hva blandingen består av etterpå. */
function mote(m: Mixture, inn: Mixture): void {
  const rt = m.rt, s = m.state, t = inn.state, varsle = (id: string, ev: Omit<ChemEvent, 't' | 'id'>) => { if (rt.t - (rt.varslet.get(id) ?? -1e9) < 60) return; rt.varslet.set(id, rt.t); rt.ventende.push({ t: rt.t, id, ...ev }); };
  // Kaldt vann i olje eller smeltet fett over kokepunktet, eller omvendt
  const olje = m.Vo > 3e-3 && m.Vp < 1e-3 && s.T > 383 && t.water > 1e-3 && t.T < 373, omvendt = inn.Vo > 1e-3 && t.T > 383 && m.Vp > 5e-4;
  if (olje || omvendt) varsle('vann-i-varm-olje', { kind: 'fare', navn: 'Vann i varm olje', tekst: 'Vannet koker på et øyeblikk og slynger varm olje ut av karet. Hell aldri vann i varm olje.', forklaring: `Oljen er ${tall((olje ? s.T : t.T) - 273.15, 0)} °C. Vann er tyngre enn olje og synker, og når det blir til damp, tar det 1600 ganger så stor plass. Brenner oljen, blir spruten til en stor flamme. Kvel den med et lokk.` });
  if (m.Vp > 5e-3 && TENSIDER.some((k) => t.aq[k] > 1e-8) && !TENSIDER.some((k) => s.aq[k] > 1e-7)) {
    const l = s.solids.find((q) => q.form === 'pulver' && !q.paa && (q.sub === 'S' || (m.db.info(q.sub).s.tetthet ?? 1) < 1));
    if (l) varsle('overflatespenning', { kind: 'reaksjon', navn: 'Overflatespenningen minker', tekst: `${stor(kortnavn(m.db.info(l.sub).s))} på overflaten farer ut mot kanten idet såpa treffer vannet.`, forklaring: 'Vannmolekylene i overflaten trekker på hverandre som en strukket hinne. Såpa svekker hinnen der den treffer, og hinnen rundt trekker seg unna og tar kornene med seg.' });
  }
}

/** Regner ut hvor mye nytt det er i det som helles i. Kalles før stoffene er slått sammen. */
export function nyhet(m: Mixture, inn: Mixture): void {
  const rt = m.rt, s = m.state, t = inn.state, har = (k: string) => { if (!rt.kjent.has(k)) rt.kjent.set(k, 0); };
  if (m.isEmpty && !rt.kjent.size) rt.nytt++; else mote(m, inn);
  for (const k in s.aq) har(k); for (const k in s.org) har(k); for (const k in s.gas) har(k); for (const l of s.solids) har(l.sub);
  const V = m.Vp + inn.Vp; let ny = false;
  if (inn.Vp > 0) rt.vaetet = rt.t;
  for (const k in t.aq) if (!rt.kjent.has(k)) { if (t.aq[k] > 1e-5 * V) ny = true; else continue; rt.kjent.set(k, 0); }
  for (const f of [t.org, t.gas]) for (const k in f) if (f[k] > 1e-7 && !rt.kjent.has(k)) { ny = true; rt.kjent.set(k, 0); }
  for (const l of t.solids) { const q = rt.kjent.get(l.sub); if (q === undefined) ny = true; else rt.nytt += q > 0 ? Math.min(1, l.mol / q) : 0.5; rt.kjent.set(l.sub, (q ?? 0) + l.mol); for (const p of ['felling:', 'krystallisering:']) rt.felt.set(p + l.sub, (rt.felt.get(p + l.sub) ?? 0) + l.mol); } // stoff som helles i, er ikke felt her
  for (const l of t.solids) { const d = inn.rt.deler.get(l.sub); if (!d) rt.deler.delete(l.sub); else if (!s.solids.some((q) => q.sub === l.sub)) rt.deler.set(l.sub, d); }
  if (ny) rt.nytt++;
  const g = m.totalmasse(), v = t.water * VANN.M; let til = v;
  for (const k in t.aq) til += t.aq[k] * m.db.spes.get(k)!.M; for (const k in t.org) til += t.org[k] * m.db.info(k).M;
  rt.nytt += Math.min(1, (2 * Math.max(0, til)) / (g + til + 1e-12));
}

type Env = MixEnv;

function fyllEnv(m: Mixture, e: Partial<MixEnv>): Env {
  const V = (m.volume + m.fastVolum) / 1000;
  return {
    Tamb: e.Tamb ?? 293.15, P: e.P ?? 1.01325, heatW: e.heatW ?? 0, UA: e.UA ?? 0, Cves: e.Cves ?? m.Cves, stir: e.stir ?? 0,
    capacity: e.capacity ?? m.rt.kapasitet ?? Math.max(0.1, 2 * V), opening: e.opening ?? 20, surface: e.surface ?? 20, tent: e.tent ?? false, lys: e.lys ?? 0.3, flameT: e.flameT, lufting: e.lufting, pH2O: e.pH2O, kar: e.kar,
  };
}

// ---------------------------------------------------------------- hovedløkka

export function step(m: Mixture, dt: number, env: Partial<MixEnv>): StepResult {
  const rt = m.rt, e = fyllEnv(m, env), gasOut: Record<SubstanceId, number> = {};
  rt.kapasitet = e.capacity; rt.apning = e.opening; rt.omroring = e.stir; if (rt.braa.id) rt.braa = { gass: 0, fast: 0, id: '' };
  if (e.tent && !rt.tent) rt.nytt++;
  rt.tent = e.tent;
  // To slike sprang er nok til å melde kokingen på nytt når glasset har vært avkjølt.
  if (!(Math.abs(m.state.T - rt.Tmerke) < Math.max(20, 0.3 * (m.state.T - 293)))) { if (rt.Tmerke > 0) rt.nytt += 0.5; rt.Tmerke = m.state.T; }
  if (!(dt > 0)) return { events: hent(rt), gasOut };
  const rolig = rt.stille && e.heatW === 0 && !e.tent && Math.abs(m.state.T - e.Tamb) < 0.3 && Math.abs((m.state.mem._Cves ?? 0) - e.Cves) < 1e-9;
  if (rolig && (rt.vent += dt) < 0.5) { rt.t += dt; return { events: hent(rt), gasOut }; }
  const total = rolig ? rt.vent : dt;
  rt.vent = 0;
  let rest = total, foer = avtrykk(m);
  const start = rt.t;
  // Har noen rørt blandingen siden sist, eller brenner eller koker den, må tidsstegene være korte.
  const travel = e.heatW !== 0 || e.tent || !!rt.flamme;
  if (travel || endring(rt.sist, foer) > 1) rt.takt = config.hMaks;
  while (rest > 1e-9) {
    const h = Math.min(rest, rolig ? 1 : rt.takt), n = rt.ventende.length;
    rt.t = rolig ? start + dt : start + (total - rest) + h;
    deltrinn(m, h, e, gasOut);
    rest -= h;
    const naa = avtrykk(m), d = endring(foer, naa); foer = naa;
    if (travel || rt.flamme || rt.ventende.length > n || d > 1) rt.takt = config.hMaks;
    else if (d < 0.4) rt.takt = Math.min(1, rt.takt * 1.5);
  }
  rt.sist = foer;
  rt.t = start + dt;
  etterarbeid(m, total);
  if (m.harPolar) fluorescens(m, e.lys);
  return { events: hent(rt), gasOut };
}

/** Mengder, temperatur og pH i en flat liste, for å se hvor mye et steg endret. */
function avtrykk(m: Mixture): Avtrykk {
  const s = m.state, v: number[] = [s.T, s.water, m.harPolar ? m.losning().L.x[0] : 0, m.Vp]; let k = '';
  for (const q in s.aq) if (q !== 'H+') { v.push(s.aq[q]); k += q; }
  const nAq = v.length;
  for (const q in s.org) { v.push(s.org[q]); k += q; }
  for (const q in s.gas) { v.push(s.gas[q]); k += q; }
  for (const l of s.solids) { v.push(l.mol); k += l.sub; }
  return { k, v, nAq };
}
/** Over 1 når steget var for langt til å følge forløpet: mer enn 1 % av et stoff (over 1 µmol/L), 0,05 K eller 0,05 pH. */
function endring(a: Avtrykk | undefined, b: Avtrykk): number {
  if (!a || a.k !== b.k) return Infinity;
  const V = b.v[3], hinne = V < 1e-6; // under 1 µL er det bare fuktighet igjen på stoffet, og den trenger ikke følges nøye
  let d = Math.max(Math.abs(a.v[0] - b.v[0]) / 0.05, hinne ? 0 : Math.abs(a.v[2] - b.v[2]) / 0.115, Math.abs(a.v[1] - b.v[1]) / (0.01 * b.v[1] + (hinne ? 1e-5 : 1e-9)));
  for (let i = 4; i < b.v.length; i++) d = Math.max(d, Math.abs(a.v[i] - b.v[i]) / (0.01 * b.v[i] + (i < b.nAq ? (hinne ? 1e-7 : 1e-6 * V + 1e-12) : 1e-7)));
  return d;
}

function hent(rt: Runtime): ChemEvent[] { if (!rt.ventende.length) return []; const v = rt.ventende; rt.ventende = []; return v; }

interface Trinn { h: number; e: Env; E: number; ut: Record<SubstanceId, number>; Vh: number; bobleMol: number; kokeMol: number; kilde: 'bulk' | 'faststoff' | 'koking'; aktiv: boolean; brann: number; lysinn: RGB }

function deltrinn(m: Mixture, h: number, e: Env, gasOut: Record<SubstanceId, number>): void {
  const s = m.state, rt = m.rt;
  denaturer(s.mem, (r) => m.mol(r) > 0, s.T, h);
  // Kaldt/varmt glass kommer i kontakt med innholdet.
  if (Math.abs(m.Cves - e.Cves) > 1e-9) {
    const E = m.entalpi() + ((e.Cves - m.Cves) * ((m.Cves > 0 ? s.T : e.Tamb) - T0)) / 1000;
    rt.regnskap.Qinn += ((e.Cves - m.Cves) * ((m.Cves > 0 ? s.T : e.Tamb) - T0)) / 1000;
    s.mem._Cves = e.Cves;
    m.settEntalpi(E);
  }
  const x: Trinn = { h, e, E: m.entalpi(), ut: gasOut, Vh: 0, bobleMol: 0, kokeMol: 0, kilde: 'bulk', aktiv: false, brann: 0, lysinn: [0, 0, 0] };
  x.Vh = Math.max(e.capacity - (m.volume + m.fastVolum) / 1000, VH_MIN);
  fyllLuft(m, x);

  varme(m, x);
  smelting(m, x);
  koking(m, x);
  const vaatt = m.harPolar;
  if (vaatt) { vekstforhold(m, x); opplosning(m, x); felling(m, x); torrkok(m, x); adsorpsjon(m, x); }
  kinetikk(m, x);
  upolar(m, x);
  gassutveksling(m, x);
  forbrenning(m, x);
  trykk(m, x);

  m.settEntalpi(x.E);
  svev(m, x);
  korrosjonssjikt(m, x.e.stir, x.h);

  // Glattede synsinntrykk
  const f = 1 - Math.exp(-h / 0.25), mLs = (((x.bobleMol + x.kokeMol) * Rbar * s.T) / e.P / h) * 1000;
  rt.bobler += (mLs - rt.bobler) * f;
  if (mLs > 1e-4) { rt.bobleKilde = x.kokeMol > x.bobleMol ? 'koking' : x.kilde; rt.bobleMm = x.kokeMol > x.bobleMol ? 4 : x.kilde === 'faststoff' ? 0.8 : 1.4; }
  if (rt.bobler < 1e-5) rt.bobler = 0;
  // Emisjon = 100 · styrke · mol/(L·s). Luminol (styrke 150) blir da ca. 1 på det sterkeste.
  const tak = Math.min(1, 2 / Math.max(1e-9, ...x.lysinn)); // sterkt lys beholder fargen
  for (let k = 0; k < 3; k++) { rt.lys[k] += (tak * x.lysinn[k] - rt.lys[k]) * f; if (rt.lys[k] < 1e-4) rt.lys[k] = 0; }
  // Vanndamp kondenserer i boblene og teller ikke. Kraftig røring og risting pisker luft inn i en væske som kan skumme.
  const luft = e.stir > 0.6 ? 2 * (e.stir - 0.6) * skumevne(m) : 0;
  blasOpp(m, mLs, h);
  rt.skum = nySkummengde(m, rt.skum, ((x.bobleMol / h) * Rbar * s.T * 1000) / e.P + luft, h);
  rt.stille = !x.aktiv && rt.bobler < 1e-3 && !rt.flamme && rt.skum < 0.05;
}

/** kJ for ett mol gass ved T. */
const hGass = (i: StoffInfo, T: number) => i.HfG + (i.CpG * (T - T0)) / 1000;

// ---------------------------------------------------------------- varme og faser

function varme(m: Mixture, x: Trinn): void {
  const { e, h } = x, s = m.state, C = m.cp() + e.Cves;
  if (C < 1e-9) return;
  const T = s.T;
  let P = e.heatW;
  if (P > 0 && e.flameT !== undefined) P = T >= e.flameT ? 0 : P;
  // Varmestråling fra glødende innhold, som et lineært varmetap ikke fanger opp.
  if (T > 600) P -= 0.7 * 5.67e-12 * Math.min(12, e.surface) * (T ** 4 - e.Tamb ** 4);
  if (P === 0 && (e.UA === 0 || Math.abs(T - e.Tamb) < 1e-6)) return;
  let Ty: number;
  if (e.UA > 0) { const Tinf = e.Tamb + P / e.UA; Ty = Tinf + (T - Tinf) * Math.exp((-e.UA * h) / C); } else Ty = T + (P * h) / C;
  if (e.heatW > 0 && e.flameT !== undefined && T < e.flameT) Ty = Math.min(Ty, e.flameT);
  const Q = (C * (Ty - T)) / 1000;
  x.E += Q; m.rt.regnskap.Qinn += Q; s.T = Ty;
  if (Math.abs(Ty - T) > 1e-3 || Math.abs(T - e.Tamb) > 0.3) x.aktiv = true;
}

function smelting(m: Mixture, x: Trinn): void {
  const s = m.state, rt = m.rt;
  let vann = false;
  const bl = s.solids.length > 1 ? blandsmelte(m, x.h, m.cp() + x.e.Cves) : null;
  if (bl && bl.etter !== bl.for) {
    m.settEntalpi(x.E); x.aktiv = true;
    if (bl.for < 0.3 && bl.etter >= 0.3) rt.meld({ t: rt.t, kind: 'smelting', id: 'smelting:blanding', navn: 'Blandingen', tekst: `Blandingen av ${bl.navn.map((k) => kortnavn(m.db.info(k).s)).join(' og ')} begynner å smelte ved ${tall(s.T - 273.15, 0)} °C.`, type: ['faseovergang'], forklaring: 'Et stoff som løser seg i smelta til et annet, senker smeltepunktet. Derfor smelter en blanding lavere og over et større område enn rene stoffer.' }, 1);
  }
  for (const l of [...s.solids]) {
    const i = m.db.info(l.sub), d = i.s;
    if (d.formula === 'H2O') { vann = true; continue; }
    if (bl?.deler.has(l.sub)) continue;
    if (d.aq?.smeltT !== undefined) {
      if (s.T > d.aq.smeltT + 273.15) { iKrystallvann(m, x, l.sub); continue; }
      if (s.T < d.aq.smeltT + 270.15) delete s.mem['krystallvann:' + l.sub];
    }
    if (d.metallisk && d.kp !== undefined && s.T > d.kp + 273.15 && x.e.opening > 0) {
      // Et metall blir ikke varmere enn kokepunktet. Dampen går opp i rommet og brenner der.
      const n = Math.min(l.mol, ((s.T - d.kp - 273.15) * (m.cp() + x.e.Cves)) / 1000 / (i.HfG - i.Hf));
      l.area *= 1 - n / l.mol; l.mol -= n; m.ryddFast();
      slippUt(m, x, l.sub, n); m.settEntalpi(x.E); x.aktiv = true;
      continue;
    }
    if (d.smp === undefined || !d.dHfus) continue;
    const Tm = d.smp + 273.15, C = m.cp() + x.e.Cves, brenner = !!(s.mem['brann:' + l.sub] || s.mem['_brenner:' + l.sub]);
    if (!l.smeltet && brenner && !(d.metallisk && d.smp > 400) && s.T <= Tm && l.form !== 'belegg') {
      // Under flammen er det mye varmere enn i resten av karet, og toppen av haugen smelter. Et kvart minutt for hele haugen er et anslag.
      // Magnesiumbånd, stålull og metallpulver blir til oksid der de står. De renner ikke sammen til en dråpe, som ville hatt for liten flate til å brenne videre.
      const n = l.mol < 1e-6 ? l.mol : l.mol * (1 - Math.exp(-x.h / 15));
      m.leggFast({ sub: l.sub, mol: n, form: l.form, area: l.area * (n / l.mol), susp: 0, smeltet: true });
      l.area *= 1 - n / l.mol; l.mol -= n; m.ryddFast(); m.settEntalpi(x.E); x.aktiv = true;
      continue;
    }
    if (!l.smeltet && s.T > Tm) {
      // Et stoff som spaltes ved oppvarming har smp i tabellen, men da tar reaksjonene det først.
      const n = Math.min(l.mol, ((s.T - Tm) * C) / (d.dHfus * 1000));
      if (n < 1e-12) continue;
      m.leggFast({ sub: l.sub, mol: n, form: l.form, area: l.area * (n / l.mol), susp: 0, smeltet: true });
      l.area *= 1 - n / l.mol; l.mol -= n;
      m.ryddFast(); m.settEntalpi(x.E); x.aktiv = true;
      if (d.fase === 'l') continue; // kvikksølv som skilles ut, er flytende fra første stund
      if (s.mem['brann:' + l.sub]) continue; // smelter mens det brenner
      if (!erAktiv(rt, 'smelting:' + l.sub)) rt.meld({ t: rt.t, kind: 'smelting', id: 'smelting:' + l.sub, navn: stor(d.navn), tekst: `${stor(kortnavn(d))} smelter ved ${tall(d.smp)} °C.`, type: ['faseovergang'], ligning: `${lagLigning({ ['s:' + l.sub]: -1 }).split(' →')[0]} → ${lagLigning({ ['s:' + l.sub]: -1 }).split('(s)')[0]}(l)` }, n, Math.max(1e-6, 1e-3 / i.M));
      else rt.meld({ t: rt.t, kind: 'smelting', id: 'smelting:' + l.sub, tekst: '' }, n);
    } else if (l.smeltet && !brenner && d.fase === 's' && s.T < Tm - 1) {
      const n = Math.min(l.mol, ((Tm - s.T) * C) / (d.dHfus * 1000));
      l.mol -= n;
      m.leggFast({ sub: l.sub, mol: n, form: 'klump', area: flate(i, 'klump', n * i.M), susp: 0 });
      m.ryddFast(); m.settEntalpi(x.E); x.aktiv = true;
    }
  }
  if (vann || (s.T < 273.15 && s.water > 1e-9)) is(m, x);
}

/** Et salt med mye krystallvann blir flytende når det varmes: ionene løses i vannet som slipper ut av gitteret (soda ved 33 °C). */
function iKrystallvann(m: Mixture, x: Trinn, sub: SubstanceId): void {
  const s = m.state, i = m.db.info(sub), aq = i.s.aq!, n = m.mol('s:' + sub);
  if (n * i.M < 1e-6 || m.Vp * 1000 > 2 * n * i.M) return; // i mye vann er det vanlig oppløsning
  const dn = Math.min(n, ((s.T - aq.smeltT! - 273.15) * (m.cp() + x.e.Cves)) / 1000 / Math.max(20, aq.dH ?? 10 + 6 * aq.h2o!), n * 0.5 + 1e-6);
  if (dn < 1e-12) return;
  m.taFast(sub, dn); brukLosning(m, i, dn); m.settEntalpi(x.E); x.aktiv = true;
  const k = 'krystallvann:' + sub;
  if (!erAktiv(m.rt, 'smelting:' + sub) && s.mem[k]) return;
  s.mem[k] = 1;
  m.rt.meld({ t: m.rt.t, kind: 'smelting', id: 'smelting:' + sub, navn: stor(i.s.navn), tekst: `${stor(kortnavn(i.s))} smelter i sitt eget krystallvann ved ${Math.round(aq.smeltT!)} °C.`, type: ['faseovergang'], forklaring: `Når saltet varmes, slipper krystallvannet ut av gitteret, og ionene løser seg i det. Varmes det videre, koker vannet bort, og saltet blir tørt igjen.` }, dn, 1e-6);
}

/** Is og vann: frysepunktet følger vannaktiviteten, så salt senker det. */
function is(m: Mixture, x: Trinn): void {
  const s = m.state, isen = s.solids.filter((l) => m.db.info(l.sub).s.formula === 'H2O');
  let aw = 1;
  if (m.harPolar && s.water > 1e-9) aw = m.losning().L.aw;
  const Tf = 1 / (1 / 273.15 - (R * Math.log(Math.max(aw, 0.05))) / (VANN.dHfus * 1000));
  const C = m.cp() + x.e.Cves, dT = s.T - Tf, maks = (Math.abs(dT) * C) / (VANN.dHfus * 1000);
  if (dT > 1e-3 && isen.length) {
    let A = 0; for (const l of isen) A += l.area;
    // Varmeovergang vann–is ca. 0,06 W/(cm²·K), tre ganger så mye under omrøring.
    const n = Math.min(maks, (0.06 * (1 + 2 * x.e.stir) * A * dT * x.h) / (VANN.dHfus * 1000));
    let tatt = 0;
    for (const l of isen) { const q = Math.min(l.mol, (n * l.area) / A), f = 1 - q / l.mol; l.area *= Math.pow(Math.max(0, f), 2 / 3); l.mol -= q; tatt += q; }
    s.water += tatt; m.ryddFast(); m.settEntalpi(x.E); x.aktiv = true;
    if (tatt > 0 && !erAktiv(m.rt, 'frysing:is')) m.rt.meld({ t: m.rt.t, kind: 'smelting', id: 'smelting:is', navn: 'Is', tekst: 'Isen smelter.', type: ['faseovergang'], ligning: 'H₂O(s) → H₂O(l)' }, tatt, 5e-4);
  } else if (dT < (isen.length ? -1e-3 : -1.5) && s.water > 1e-9) {
    // Det som er løst, blir igjen i vannet. Isen kan ikke vokse forbi vannaktiviteten som svarer til temperaturen.
    const aT = Math.exp((VANN.dHfus * 1000 / R) * (1 / 273.15 - 1 / s.T)), igjen = Math.min(1, (((1 - aw) / aw) * aT) / Math.max(1 - aT, 1e-6));
    const n = Math.min(maks, 0.9 * s.water, (1 - igjen) * s.water) * (isen.length ? 1 - Math.exp(-x.h * 0.5) : 1);
    if (n < 1e-10) return;
    s.water -= n;
    const id = isen[0]?.sub ?? 'H2O', i = m.db.info(id);
    m.leggFast({ sub: id, mol: n, form: isen[0]?.form ?? 'klump', area: flate(i, 'klump', n * i.M), susp: 0 });
    m.settEntalpi(x.E); x.aktiv = true;
    if (!erAktiv(m.rt, 'smelting:is')) m.rt.meld({ t: m.rt.t, kind: 'smelting', id: 'frysing:is', navn: 'Is', tekst: 'Vannet fryser til is.', type: ['faseovergang'], ligning: 'H₂O(l) → H₂O(s)' }, n, 5e-4);
  }
}

// ---------------------------------------------------------------- damptrykk

interface Flyktig { gass: SubstanceId; i: StoffInfo; p: number; n: number; fra: 'vann' | 'aq' | 'org'; id: string; stoich?: Record<string, number>; h2o: number }

/** Damptrykk over væskene ved T (Raoult med aktivitetskoeffisienter). Speciering og sammensetning regnes som uendret av T. */
export function damptrykk(m: Mixture, T: number): Flyktig[] {
  const ut: Flyktig[] = [], s = m.state;
  let nO = 0; for (const k in s.org) nO += s.org[k];
  if (m.harPolar) {
    const { sys, L } = m.losning();
    let sum = L.nw, org = 0;
    for (let k = 0; k < sys.ns; k++) sum += L.n[k];
    const fl: { k: number; i: StoffInfo; a: number }[] = [];
    for (let k = 0; k < sys.ns; k++) if (sys.z[k] === 0 && L.n[k] > 1e-15) {
      const sp = m.db.spes.get(sys.species[k])!, i = sp.stoff ? m.db.info(sp.stoff) : null;
      if (i && i.s.fase === 'l' && i.s.kp !== undefined && i.blandbar) { fl.push({ k, i, a: L.n[k] }); org += L.n[k]; }
    }
    // Svovelsyre binder vann og alkohol: ln γ = −10·(298 K/T)^1,35·x², der x er molbrøken av H⁺ og HSO₄⁻. Tilpasset
    // a(vann) = 0,75 / 0,35 / 0,04 ved 30 / 50 / 70 % (25 °C) og kokepunktene 124, 165 og 202 °C for 50, 70 og 80 % syre.
    const xS = (2 * Math.min(Math.max(0, L.n[0]), s.aq['SO4-2'] ?? 0)) / sum, bundet = -10 * Math.pow(298.15 / T, 1.35) * xS * xS;
    let lgw = bundet;
    for (const f of fl) {
      const xb = org / (org + L.nw), [g1, gw] = vanLaar(f.i.s.id, xb);
      lgw += (f.a / org) * gw;
      const sp = m.db.spes.get(sys.species[f.k])!;
      // Er stoffet også i det upolare laget, teller hvert lager etter hvor mye det holder. Ellers ville en usynlig hinne av ren etanol bestemt damptrykket.
      const del = f.a / (f.a + (s.org[f.i.s.id] ?? 0));
      ut.push({ gass: f.i.s.id, i: f.i, p: del * (f.a / sum) * Math.exp(g1 + bundet) * psat(f.i.s, T), n: f.a, fra: 'aq', id: sp.id, stoich: sp.stoich, h2o: sp.h2o });
    }
    if (L.nw > 0) { const w = m.db.info('H2O'); ut.push({ gass: 'H2O', i: w, p: (L.nw / sum) * Math.exp(lgw) * psat(w.s, T), n: L.nw, fra: 'vann', id: 'H2O', h2o: 0 }); }
    // Tungtløselige væsker løst i vann (etyletanoat, brom): aktivitet = c/c_metning.
    // Med etanol eller etansyre i vannet faller aktiviteten mot molbrøken (log-lineært i volumandelen vann).
    // To faser i likevekt har samme damptrykk over seg, så bare det som er over bidraget fra det upolare laget, regnes med.
    const fw = Math.min(1, (L.nw * VANN.M) / (L.V * 1000));
    for (let k = 0; k < sys.ns; k++) if (sys.z[k] === 0 && L.n[k] > 1e-12) {
      const sp = m.db.spes.get(sys.species[k])!, i = sp.stoff ? m.db.info(sp.stoff) : null;
      if (!i || i.s.fase !== 'l' || i.blandbar || i.s.kp === undefined || !i.s.aq?.s || HENRY[i.s.id]) continue;
      const iVann = Math.min(1.2, L.n[k] / L.V / cMett(i, T)), a = iVann * Math.pow(Math.min(1, L.n[k] / sum / iVann), 1 - fw), over = a - (nO > 0 ? (s.org[i.s.id] ?? 0) / nO : 0);
      if (over > 0) ut.push({ gass: i.s.id, i, p: over * psat(i.s, T), n: L.n[k], fra: 'aq', id: sp.id, stoich: sp.stoich, h2o: sp.h2o });
    }
  }
  if (nO > 0) for (const k in s.org) { const i = m.db.info(k); const p = i.s.fase === 's' || i.s.hylleT !== undefined ? 0 : psat(i.s, T), q = i.blandbar ? ut.find((f) => f.gass === k) : undefined; if (p > 0) ut.push({ gass: k, i, p: (s.org[k] / nO) * p * (q ? s.org[k] / (s.org[k] + q.n) : 1), n: s.org[k], fra: 'org', id: k, h2o: 0 }); }
  return ut;
}

/** Metningskonsentrasjon mol/L for et molekylært stoff fra løselighetskurven (g per 100 g vann ≈ per 100 mL). */
function cMett(i: StoffInfo, T: number): number {
  const k = i.s.aq?.s; if (!k) return Infinity;
  const C = T - 273.15; let g = k[0][1];
  if (C >= k[k.length - 1][0]) g = k[k.length - 1][1];
  else for (let j = 1; j < k.length; j++) if (C <= k[j][0] && C >= k[j - 1][0]) g = k[j - 1][1] + ((k[j][1] - k[j - 1][1]) * (C - k[j - 1][0])) / (k[j][0] - k[j - 1][0]);
  const n = g / i.M;
  return n / (0.1 + (n * i.Vm) / 1000);
}

function taVaeske(m: Mixture, f: Flyktig, n: number): void {
  const s = m.state;
  if (f.fra === 'vann') s.water -= n;
  else if (f.fra === 'org') { s.org[f.id] -= n; if (s.org[f.id] < 1e-13) delete s.org[f.id]; }
  else { for (const c in f.stoich!) s.aq[c] = (s.aq[c] ?? 0) - n * f.stoich![c]; s.water -= n * f.h2o; }
}

/** Damptrykket som får væsken til å koke. Luft som er løst i et organisk lag, bobler ut eller går av fra overflaten uten at væsken koker. */
const koketrykk = (m: Mixture, T: number): Flyktig[] => damptrykk(m, T).filter((f) => f.i.s.fase !== 'g');

/** Kokepunkt (K) for blandingen ved trykk P, eller null når ingenting er flyktig. */
export function kokepunkt(m: Mixture, P = 1.01325): number | null {
  const f = (T: number) => { let p = 0; for (const q of koketrykk(m, T)) p += q.p; return p; };
  let lo = 250, hi = 700;
  if (f(hi) < P) return null;
  for (let k = 0; k < 40; k++) { const t = 0.5 * (lo + hi); if (f(t) > P) hi = t; else lo = t; }
  return 0.5 * (lo + hi);
}

function koking(m: Mixture, x: Trinn): void {
  // Sammensetningen endrer seg mens det koker, så hver runde tar bare en del. Er det svært varmt, må det flere runder til før væsken er ved kokepunktet.
  for (let k = 0; k < 40 && kokRunde(m, x); k++);
}
/** Sant når det fortsatt er for varmt til at væsken kan være flytende. */
function kokRunde(m: Mixture, x: Trinn): boolean {
  const s = m.state, { e } = x;
  if (s.T < 300) return false;
  let P = e.P;
  if (e.opening === 0) { let n = 0; for (const k in s.gas) n += s.gas[k]; P = Math.max(0.02, (n * Rbar * s.T) / x.Vh); }
  let fl = koketrykk(m, s.T), p = 0;
  for (const f of fl) p += f.p;
  if (p <= P || !fl.length) return false;
  // Kokepunkt ved sekantsøk i ln p mot 1/T
  let Tb = s.T;
  for (let k = 0; k < 12; k++) {
    const d = Math.log(p / P);
    if (Math.abs(d) < 1e-6) break;
    Tb = 1 / (1 / Tb + d / 5000);
    fl = koketrykk(m, Tb); p = 0; for (const f of fl) p += f.p;
  }
  const C = m.cp() + e.Cves; let H = 0, tot = 0;
  for (const f of fl) { H += (f.p / p) * (f.i.HfG - f.i.Hf + ((f.i.CpG - f.i.Cp) * (Tb - T0)) / 1000); tot += f.n; }
  let n = ((s.T - Tb) * C) / 1000 / H;
  // Det samme stoffet i vannfasen og i en upolar film er i likevekt og koker av som ett lager. Ellers ville en tynn film strupe kokingen.
  const gr = new Map<SubstanceId, { p: number; n: number }>();
  for (const f of fl) { const g = gr.get(f.gass); if (g) { g.p += f.p; g.n += f.n; } else gr.set(f.gass, { p: f.p, n: f.n }); }
  let del = 1;
  for (const g of gr.values()) { const q = (n * g.p) / p; if (q > 0.12 * g.n && g.n > 1e-4 * tot) del = Math.min(del, (0.12 * g.n) / q); }
  n *= del;
  if (!(n > 0)) return false;
  for (const f of fl) { const g = gr.get(f.gass)!, q = Math.min(f.n, (n * g.p * f.n) / (p * g.n)); taVaeske(m, f, q); s.gas[f.gass] = (s.gas[f.gass] ?? 0) + q; }
  x.kokeMol += n; x.aktiv = true;
  m.settEntalpi(x.E);
  if (m.volume / 1000 < MINSTE_VAESKE) { /* en film som tørker, koker ikke */ }
  else if (!erAktiv(m.rt, 'koking')) {
    const hoved = [...fl].sort((a, b) => b.p - a.p)[0];
    m.rt.meld({ t: m.rt.t, kind: 'koking', id: 'koking', navn: 'Koking', type: ['faseovergang'], tekst: `Væsken koker ved ${tall(Tb - 273.15, 0)} °C. Dampen er mest ${hoved.i.s.navn}.`, forklaring: 'Damptrykket er like stort som lufttrykket, så det dannes dampbobler nede i væsken.' }, n, 1e-6);
  } else m.rt.meld({ t: m.rt.t, kind: 'koking', id: 'koking', tekst: '' }, n);
  return del < 1 && s.T > Tb + 5;
}

// ---------------------------------------------------------------- oppløsning og felling

/**
 * ln-forskyvningen av løselighetsproduktet når den polare fasen har et organisk løsemiddel i seg. Molekyler følger volumandelen (log-lineær
 * kosolvensmodell). Salter holder seg løst langt lenger. Med x som molbrøken følger ln s mellom endepunktene 0,8x + 0,2x⁶ i alkohol, som passer NaCl, KCl
 * og NaBr i etanol ved 25 °C (Farelo m.fl. 2004, Pinho og Macedo 2005), og 0,5x + 0,5x³ i aceton, som passer KCl (J. Chem. Eng. Data 52 (2007), je700017b).
 */
function kosolvens(m: Mixture, sys: System, i: StoffInfo): number {
  let Vorg = 0, Vac = 0, nOrg = 0;
  for (let k = 1; k < sys.nc; k++) { const st = m.db.stoff.get(m.db.spes.get(sys.ids[k])!.stoff ?? ''); if (st && st.blandbar && st.s.fase === 'l' && sys.z[k] === 0) { const n = m.state.aq[sys.ids[k]] ?? 0, v = n * st.Vm; Vorg += v; nOrg += n; if (sys.ids[k] === 'propanon') Vac += v; } }
  if (Vorg <= 0) return 0;
  const f = Vorg / (Vorg + m.state.water * VANN.M), d = i.s;
  if (f < 0.02) return 0;
  const sw = d.aq!.s ? d.aq!.s[0][1] : 0.01;
  // Uten tabellverdi: ioniske stoffer er tungtløselige i alkohol.
  const se = d.etanol === 'fri' ? 200 : d.etanol ?? (i.aqSpecies ? sw : Math.min(sw * 3e-3, 0.1));
  let nu = 0; for (const k in d.aq!.stoich) if (k !== 'H+') nu += d.aq!.stoich[k];
  // Salisylsyre og benzosyre løses som molekyler, selv om likevekten er skrevet med ioner.
  const st = d.aq!.stoich, ion = !(st['H+'] > 0 && i.aqSpecies) && Object.keys(st).some((k) => m.db.comp.get(k)!.charge !== 0), sa = d.aceton ?? (ion ? 0.1 * se : se), del = Vac / Vorg;
  const x = nOrg / (nOrg + m.state.water), alk = ion ? 0.8 * x + 0.2 * x ** 6 : f, ac = ion ? 0.5 * x + 0.5 * x ** 3 : f, ln0 = Math.log(Math.max(sw, 1e-6));
  return Math.max(1, nu) * ((1 - del) * alk * (Math.log(Math.max(se, 1e-6)) - ln0) + del * ac * (Math.log(Math.max(sa, 1e-6)) - ln0));
}

/** Navnet elevene kjenner: «sitronsyre» heller enn 2-hydroksypropan-1,2,3-trisyre. */
const kortnavn = (s: StoffInfo['s']): string => (/\d,\d|^2-(hydroksybenzo|\(acetyl)|^pentakosan/.test(s.navn) && s.trivial?.[0]) || s.navn;
function brukLosning(m: Mixture, i: StoffInfo, dn: number): void {
  const s = m.state, aq = i.s.aq!;
  for (const k in aq.stoich) s.aq[k] = (s.aq[k] ?? 0) + dn * aq.stoich[k];
  s.water += dn * (aq.h2o ?? 0);
}

/** Hvor mye mer av stoffet som kan løses, mol. Uten metning regnes 5 mol/L. */
function plassTil(m: Mixture, i: StoffInfo): number {
  const { sys, L } = m.losning();
  return i.likevekt ? tilMetning(m, i, m.db.lnKs(i, m.state.T) + kosolvens(m, sys, i)) : 5 * L.V;
}

function opplosning(m: Mixture, x: Trinn): void {
  const s = m.state, subs = new Set<string>(), helles = m.rt.t - m.rt.vaetet < 0.6;
  if (m.rt.utsatt.size) {
    x.aktiv = true;
    if (!helles) for (const [sub, ev] of m.rt.utsatt) {
      m.rt.utsatt.delete(sub);
      const n = m.mol('s:' + sub);
      if (!(n > 0) || m.Vp < MINSTE_VAESKE || plassTil(m, m.db.info(sub)) > 0.1 * n) continue;
      const q = m.rt.topp.get(sub); if (q) q.litt = true;
      m.rt.meld({ ...ev, t: m.rt.t }, 0, 0);
    }
  }
  for (const l of s.solids) if (l.sub !== 'H2O' && l.paa !== KULL && m.db.info(l.sub).s.aq) subs.add(l.sub);
  for (const sub of subs) {
    // Hydroksid som ligger i den basiske delen rundt en katode, når ikke syra fra anoden.
    const i = m.db.info(sub), aq = i.s.aq!, alt = m.mol('s:' + sub), n = alt - (s.mem['skjerm:' + sub] ?? 0);
    if (!(n > 1e-6 * alt)) continue;
    if (sub === 'CaO' && (m.pH ?? 7) > 4) continue; // leskes til Ca(OH)₂ først
    if ((sub === 'FeS' && (m.pH ?? 7) < 4) || (sub === 'Na2O2' && s.T > 280 && (m.pH ?? 7) > 4)) continue; // har egne reaksjoner som gir gass
    if (sub === 'stivelse') continue; // stivelseskorn løses ikke, de forklistrer (egen reaksjon)
    const { sys, L } = m.losning();
    let met = 5 * L.V; // «fri»: ingen metning, 5 mol/L som drivkraft
    if (i.likevekt) {
      const lnK = m.db.lnKs(i, s.T) + kosolvens(m, sys, i), f0 = sys.fastFase(i);
      if (f0) {
        const si = sys.lnIAP(f0, L) - lnK; if (si > -1e-3) continue;
        // I en nesten inntørket rest er vannaktiviteten så lav at ioneproduktet til et hydrat faller igjen. Hydratet «smelter» ikke i den.
        if ((aq.h2o ?? 0) > 0 && aq.s && !aq.stoich['H+']) { let c = Infinity; for (const k in aq.stoich) if (k !== 'H+') c = Math.min(c, (s.aq[k] ?? 0) / aq.stoich[k] / L.V); if (c > 1.3 * cMett(i, s.T)) continue; }
      }
      met = tilMetning(m, i, lnK);
      if (!(met > 0)) continue;
    } else if (aq.logK === undefined && !aq.s && !aq.fri && i.s.metallisk) continue;
    const pHfor = m.pH ?? 7, base = pHfor < 5 && basisk(m, i);
    // Boblene karbonatet selv lager, rører lite rundt en stor bit: uten røring er overføringstallet for H⁺ omtrent 0,005 cm/s.
    const A = (m.areal(sub) * n) / alt, rør = 0.15 + 0.85 * x.e.stir + Math.min(base ? 0.05 : 0.5, m.rt.bobler * 0.3);
    // Rundt små korn er diffusjonslaget bare så tykt som kornet selv: k = D/r (Sh = 2), r = 3/(tetthet · flate per gram).
    const korn = Math.min(0.1, (1e-5 * A) / (3 * n * i.Vm));
    const km = Math.hypot(8e-3 * rør, korn) * ((aq.k ?? 0.05) / 0.05) * Math.exp((-15000 / R) * (1 / s.T - 1 / 298.15));
    // H⁺ diffunderer mye raskere enn andre ioner, så basiske stoffer i sterk syre løses fortere. I en svak syre (eddik) er det
    // syremolekylet som bærer protonet fram til overflaten, og det diffunderer som alle andre. Da er det ingen snarvei.
    let svak = 0;
    if (base) for (let j = 0; j < sys.ns; j++) { const sp = m.db.spes.get(sys.species[j])!; if (sp.z === 0 && (sp.stoich['H+'] ?? 0) > 0) svak += L.n[j] * sp.stoich['H+']; }
    const hFri = Math.pow(10, -pHfor), andelH = hFri / (hFri + svak / L.V);
    const fart = base ? 1 + 3 * Math.min(1, (5 - pHfor) / 2) * andelH : 1;
    // Når væsken ikke fyller mellomrommene i pulveret, er det bare det fuktige som løses. Omrøring fordeler fuktigheten.
    const vaatt = Math.min(1, (m.Vp * 1000) / (0.4 * m.fastVolum + 1e-9)), fukt = vaatt >= 1 ? 1 : vaatt * (vaatt + (1 - vaatt) * Math.min(1, 0.01 + x.e.stir));
    const hinne = base && i.likevekt ? produktlag(m, i, A, x.h) : undefined;
    const rate = (fukt * fart * km * A * (met / L.V)) / 1000 / (hinne ? 1 + hinne.q / 1e-6 : 1);
    let dn = Math.min(n, met * (1 - Math.exp((-rate * x.h) / met)));
    if (n - dn < 1e-4 * n && n < met) dn = n;
    if (aq.h2o && aq.h2o < 0) dn = Math.min(dn, (0.9 * m.state.water) / -aq.h2o); // P₄O₁₀ og andre som binder vann
    // Ionene må ha vann rundt seg: høyst ett ion på to vannmolekyler. Aluminiumsulfid i noen dråper vann reagerer derfor bare så langt vannet rekker.
    if (aq.logK !== undefined && !i.aqSpecies) {
      let c = Infinity, ny = 0; for (const k in aq.stoich) if (k !== 'H+') { const v = Math.abs(aq.stoich[k]); ny += v; c = Math.min(c, Math.max(0, s.aq[k] ?? 0) / v); }
      if (ny) dn = Math.min(dn, Math.max(0, s.water / (2 * ny) - c));
    }
    if (dn < 1e-14) continue;
    if (hinne) {
      s.mem['lag:' + sub] = hinne.q + dn / Math.max(A, 1e-3);
      if (hinne.q > 8e-6 && n * i.M > 0.05 && A < 50 * n * i.M) m.rt.meld({ t: m.rt.t, kind: 'reaksjon', id: 'lag:' + sub, navn: 'Et belegg bremser reaksjonen', type: ['felling'], tekst: `Det legger seg et lag av ${kortnavn(hinne.av.s).replace(/-\w*hydrat$/, '')} utenpå ${kortnavn(i.s)}, og reaksjonen stopper nesten opp.`, forklaring: `${stor(kortnavn(hinne.av.s)).replace(/-\w*hydrat$/, '')} er tungtløselig og dannes rett ved overflaten. Laget holder syra borte. Med fint pulver går reaksjonen lenger, fordi overflaten er mye større.` }, 1);
    }
    m.taFast(sub, dn);
    for (const p of ['felling:', 'krystallisering:']) if ((m.rt.felt.get(p + sub) ?? 0) > alt - dn) m.rt.felt.set(p + sub, alt - dn);
    brukLosning(m, i, dn);
    if (base) overflateboble(m, x, i, dn, A);
    m.settEntalpi(x.E);
    if (dn > 1e-9) x.aktiv = true;
    const id = 'opplosning:' + sub, tung = aq.logK !== undefined;
    // Felles det like mye av saltet igjen som det løses (kobber(I)jodid i tiosulfat), minker ikke haugen, og da er det ikke noe
    // man ser gå i løsning. Derfor sammenlignes mengden med den for noen sekunder siden, ikke med det ene steget.
    const kFor = '_fastfor:' + sub, kTid = '_fasttid:' + sub;
    if (!(m.rt.t - (s.mem[kTid] ?? -99) < 3)) { s.mem[kTid] = m.rt.t; s.mem[kFor] = n; }
    const minker = n < 0.995 * (s.mem[kFor] ?? n) || n - dn < 0.02 * n;
    if (n - dn < 1e-12) { delete s.mem[kFor]; delete s.mem[kTid]; }
    // Et bunnfall som går i løsning igjen når det varmes eller får et overskudd av noe, meldes når det merkes og når alt er borte.
    let topp = n;
    if (tung && !base) {
      const q = m.rt.topp.get(sub); topp = q ? Math.max(n, q.topp * Math.min(1, n / q.sist)) : n;
      if (n - dn < 0.02 * topp && m.Vp >= MINSTE_VAESKE && topp * i.M > MINSTE_KRYSTALL && (topp * i.M) / (m.Vp * 1000) > 2e-4 && (q?.litt || !(m.rt.kjent.get(sub)! > 0)) && !flyktig(m, sub)) {
        m.rt.ventende.push({ t: m.rt.t, kind: 'opplosning', id: 'opploest:' + sub, navn: stor(i.s.navn), tekst: `Nå er alt ${m.rt.kjent.get(sub)! > 0 ? '' : 'bunnfallet av '}${kortnavn(i.s)} løst.` });
        m.rt.topp.delete(sub);
      } else m.rt.topp.set(sub, { topp, sist: n - dn, litt: q?.litt });
    }
    // Tørkemiddel i et organisk lag: granulatet blir liggende, og det lille som løses i vanndråpene, ser ingen.
    const torker = met < 0.3 * n && m.Vo > 5 * m.Vp;
    // Hydratet som dannes mens det vannfrie saltet løser seg, er ikke et nytt stoff som løses.
    const mellom = (aq.h2o ?? 0) > 0 && s.solids.some((l) => l.sub !== sub && m.db.info(l.sub).s.aq && !(m.db.info(l.sub).s.aq!.h2o! > 0) && Object.keys(aq.stoich).every((k) => m.db.info(l.sub).s.aq!.stoich[k]));
    // Bestanddeler av mat som ikke står i skapet for seg, er det ingen som ser løse seg, og heller ikke fnokker i en ugjennomsiktig væske som melk.
    const skjult = flyktig(m, sub) || (s.mem['skjerm:' + sub] ?? 0) > 0 || (i.s.paaHylla === false && i.s.klasse.includes('biomolekyl')) || (tung && kolloidgrums(m) * synsvei(m.Vp) > 3 && s.solids.every((l) => l.sub !== sub || l.form === 'bunnfall'));
    if (dn > 1e-9 * n && dn / x.h > 1e-8 && !skjult && !s.mem['krystallvann:' + sub] && m.Vp >= MINSTE_VAESKE && !torker && !mellom) {
      const vare = m.rt.deler.get(sub);
      if (erAktiv(m.rt, id)) m.rt.meld({ t: 0, kind: 'opplosning', id, tekst: '' }, dn);
      else if (vare) {
        const f = 'opplosning:' + vare.id;
        if (!m.rt.varslet.has(f) && dn * i.M > 1e-3) { m.rt.varslet.set(f, m.rt.t); m.rt.ventende.push({ t: m.rt.t, kind: 'opplosning', id: f, navn: stor(vare.navn), tekst: `Det som kan løses av ${vare.navn}, går ut i vannet.` }); }
      }
      else {
        const g = dn * i.M, na = m.losning();
        // Et snev av et tungtløselig salt som løser seg er ikke noe man ser.
        // Mengden teller med selv om haugen ennå ikke har minket merkbart, ellers blir ingenting meldt når den endelig gjør det.
        if (tung && (!minker || drukner(m, i, topp * i.M))) m.rt.meld({ t: m.rt.t, kind: 'opplosning', id, tekst: '' }, dn, Infinity);
        else if (g + (m.rt.akt.get(id)?.mol ?? 0) * i.M > (na.L.nw > 0.5 * m.antallLost() ? (tung ? 2e-3 : 1e-3) : Math.max(1e-3, 5 * na.L.V))) {
          const blir = tung && !base ? blirTil(m, i) : undefined, litt = !base && !blir && met < 0.1 * n && n > 0.7 * topp;
          // Litt av et bunnfall som er i likevekt, er alltid på vei i løsning. Det er ikke noe man ser.
          // I en ugjennomsiktig væske som melk ser ingen at noe går i løsning, heller ikke stoff brukeren selv har helt i.
          if (litt && (!(m.rt.kjent.get(sub)! > 0) || kolloidgrums(m) * synsvei(m.Vp) > 3)) { m.rt.meld({ t: m.rt.t, kind: 'opplosning', id, tekst: '' }, dn, Infinity); continue; }
          if (litt && !helles && m.rt.topp.has(sub)) m.rt.topp.get(sub)!.litt = true;
          // Bare det av en komponent som ikke alt er bundet til stoffet, kan stå på venstre side.
          const ledig = (k: string, med: string) => { let q = 0; for (let j = 0; j < na.sys.ns; j++) { const sp = m.db.spes.get(na.sys.species[j])!; if (sp.stoich[k] > 0 && !sp.stoich[med]) q += na.L.n[j] * sp.stoich[k]; } return q; };
          const netto = opplosningsregnskap(i, na.sys, na.L, m.db, blir, (k, med) => tung && (s.aq[k] ?? 0) > 0.5 * Math.min(n, met) && ledig(k, med) > 0.5 * Math.min(n, met));
          const ev: ChemEvent = {
            t: m.rt.t, kind: 'opplosning', id, navn: stor(i.s.navn), tekst: blir ? `${stor(kortnavn(i.s))} går over til ${kortnavn(blir.s)}, som er enda tyngre løselig.` : litt ? `Bare litt ${kortnavn(i.s)} løser seg. Resten blir liggende.` : `${stor(kortnavn(i.s))} løses${tung ? ' opp' : na.L.nw > 0.5 * m.antallLost() ? ' i vannet' : ' i væsken'}.`,
            ligning: lagLigning(netto, { basisk: (pHfor < 5 ? pHfor : Math.max(pHfor, m.pH ?? 7)) > 7.5 }), forklaring: varmetekst(m, i, netto, !!blir),
          };
          // De første dråpene kan ikke løse stort. Om det blir plass til resten, vet vi først når alt vannet er helt i.
          if (litt && helles) { m.rt.utsatt.set(sub, ev); m.rt.meld({ ...ev, tekst: '' }, dn, Infinity); } else { m.rt.utsatt.delete(sub); m.rt.meld(ev, dn, 0); }
        }
        else m.rt.meld({ t: m.rt.t, kind: 'opplosning', id, tekst: '' }, dn, Infinity);
      }
    }
  }
}

/** Så lenge det er brent gips igjen, vokser gipsen i kornene etter en hviletid (reaksjonen herding-gips), ikke som bunnfall i væsken. */
const herder = (m: Mixture, i: StoffInfo): boolean => i.s.id === 'CaSO4_2H2O' && m.mol('s:CaSO4_0.5H2O') > 1e-6;

/** Det tyngre løselige bunnfallet som ionene fra stoffet går til med en gang: AgCl i en jodidløsning blir AgI. */
function blirTil(m: Mixture, i: StoffInfo): StoffInfo | undefined {
  const { sys, L } = m.losning(), st = i.s.aq!.stoich, kat = Object.keys(st).filter((k) => k !== 'H+' && m.db.comp.get(k)!.charge > 0);
  let best: StoffInfo | undefined, mx = 0.7;
  for (const f of sys.faste) if (f.info !== i && f.info.feller && !herder(m, f.info) && f.info.s.aq!.logK !== undefined && kat.some((k) => f.info.s.aq!.stoich[k])) {
    const si = sys.lnIAP(f, L) - m.db.lnKs(f.info, m.state.T);
    // Et tungtløselig salt er overmettet av et spor av det andre ionet. Overgangen meldes bare når det er nok i løsningen
    // til at man ser den: et hvitt bunnfall som «blir til» noe annet, må bli det for mer enn noen milligram.
    let nok = Infinity;
    for (const k in f.info.s.aq!.stoich) if (!st[k] && k !== 'H+') nok = Math.min(nok, (m.state.aq[k] ?? 0) / f.info.s.aq!.stoich[k]);
    if (si > mx && nok > 2e-5) { mx = si; best = f.info; }
  }
  return best;
}

/**
 * Tungtløselig salt som dannes på overflaten av et karbonat eller oksid i syre, for eksempel gips på marmor i svovelsyre. q er mol løst per cm² mens
 * løsningen har vært mettet med saltet. Farten faller som 1/(1 + q/q₀); q₀ = 10⁻⁶ mol/cm² er et anslag som gir litt brusing det første minuttet.
 */
function produktlag(m: Mixture, i: StoffInfo, A: number, h: number): { q: number; av: StoffInfo } | undefined {
  const { sys, L } = m.losning(), k = 'lag:' + i.s.id, st = i.s.aq!.stoich, kat = Object.keys(st).find((c) => c !== 'H+' && m.db.comp.get(c)!.charge > 0);
  if (kat) for (const f of sys.faste) if (f.info !== i && f.info.feller && !f.info.s.aq!.stoich['H+'] && f.info.s.aq!.stoich[kat] && sys.lnIAP(f, L) - m.db.lnKs(f.info, m.state.T) > -0.1) return { q: m.state.mem[k] ?? 0, av: f.info };
  if (m.state.mem[k]) { m.state.mem[k] *= Math.exp(-h / 20); if (m.state.mem[k] < 1e-9) delete m.state.mem[k]; }
  return undefined;
}

/** Tar stoffet opp protoner når det løses i syre (hydroksider, oksider, karbonater, sulfider)? */
function basisk(m: Mixture, i: StoffInfo): boolean {
  const st = i.s.aq!.stoich;
  return (st['H+'] ?? 0) < 0 || ['CO3-2', 'S-2', 'SO3-2'].some((k) => st[k] && m.db.comp.has(k));
}

/** Gass som dannes på en overflate i syre (CO2 fra karbonat) når metning like ved flata og bobler av med en gang. */
function overflateboble(m: Mixture, x: Trinn, i: StoffInfo, dn: number, A: number): void {
  const s = m.state, { sys, L } = m.losning();
  for (let j = 0; j < sys.ns; j++) {
    const sp = m.db.spes.get(sys.species[j])!;
    if (!sp.gass || !HENRY[sp.gass] || L.n[j] <= 0) continue;
    const c = Object.keys(sp.stoich).find((k) => k !== 'H+' && (i.s.aq!.stoich[k] ?? 0) > 0);
    if (!c || L.n[j] < 0.5 * (s.aq[c] ?? 0)) continue;
    const nG = (dn * i.s.aq!.stoich[c]) / sp.stoich[c], mett = henry(HENRY[sp.gass], s.T) * x.e.P;
    const lokal = L.n[j] / L.V + (nG / x.h / Math.max(A, 0.01) / 0.003) * 1000;
    const ut = Math.min(L.n[j], nG * Math.max(0, Math.min(0.95, 1 - mett / lokal)));
    if (ut <= 0) continue;
    for (const k in sp.stoich) s.aq[k] = (s.aq[k] ?? 0) - ut * sp.stoich[k];
    s.water -= ut * sp.h2o; s.gas[sp.gass] = (s.gas[sp.gass] ?? 0) + ut;
    x.bobleMol += ut; x.kilde = 'faststoff';
    meldGass(m, sp.gass, ut);
  }
}

function meldGass(m: Mixture, gass: SubstanceId, dn: number): void {
  if (m.Vp < MINSTE_VAESKE || (m.mol('s:stivelse') * 0.162 > 0.7 * m.Vp && m.mol('s:gjaer') > 0)) return; // en deig hever, den bobler ikke
  const i = m.db.info(gass);
  m.rt.meld({ t: m.rt.t, kind: 'gass', id: 'gass:' + gass, navn: stor(i.s.navn), type: ['gassutvikling'], tekst: `Det bobler av ${i.s.navn}.`, ligning: lagLigning({ ['aq:' + gass]: -1, ['g:' + gass]: 1 }), forklaring: 'Løsningen er overmettet med gassen.' }, dn, gass === 'N2' || gass === 'O2' ? 2e-4 : 2e-6); // luft som drives ut ved oppvarming er ikke en nyhet
}

/** Reaksjonsvarmen for den ligningen som vises, per mol fast stoff. */
function varmetekst(m: Mixture, i: StoffInfo, netto: Record<Ref, number>, omdannes: boolean): string | undefined {
  const { dH: d, mangler } = reaksjonsvarme(m, netto);
  if (i.s.aq!.stoich['H+'] || i.s.Hf === undefined || mangler || Math.abs(d) < 8) return undefined;
  if (omdannes) return `Reaksjonen er ${d > 0 ? 'endoterm' : 'eksoterm'} (ΔH = ${d > 0 ? '+' : '−'}${Math.abs(d).toFixed(0)} kJ/mol).`;
  return d > 0 ? `Oppløsningen er endoterm (ΔH = +${d.toFixed(0)} kJ/mol), så løsningen blir kaldere.` : `Oppløsningen er eksoterm (ΔH = −${(-d).toFixed(0)} kJ/mol), så løsningen blir varmere.`;
}

/** Mol av stoffet som må løses for å mette løsningen (kan være mer enn det som finnes). */
function tilMetning(m: Mixture, i: StoffInfo, lnK: number): number {
  const s = m.state, aq = i.s.aq!, naa = m.losning();
  let sys = naa.sys, mangler = false;
  for (const k in aq.stoich) if (!sys.idx.has(k)) mangler = true;
  if (mangler) sys = m.db.system([...new Set([...naa.sys.ids, ...Object.keys(aq.stoich)])]);
  const f = sys.fastFase(i)!, T = new Float64Array(sys.nc), L = sys.ny();
  let kjent = f.h2o * Math.log(naa.L.aw), nuNy = 0;
  for (let k = 0; k < sys.nc; k++) {
    const j = naa.sys.idx.get(sys.ids[k]);
    T[k] = s.aq[sys.ids[k]] ?? 0;
    if (j !== undefined) { L.x[k] = naa.L.x[j]; kjent += f.nu[k] * L.x[k]; } else nuNy += f.nu[k];
  }
  if (nuNy > 0) for (let k = 0; k < sys.nc; k++) if (!naa.sys.idx.has(sys.ids[k])) L.x[k] = Math.min(2.5, (lnK - kjent) / nuNy);
  L.ok = true; L.I = naa.L.I; L.aw = naa.L.aw;
  const mengde = new Float64Array(1), V = naa.L.V;
  // Fast stoff med mange mol krystallvann eller stort eget volum endrer løsningen mens det løses: to runder med oppdatert V.
  let ny = 0;
  for (let r = 0; r < 3; r++) {
    const dV = Math.max(0, ny) * (i.Vm / 1000) * 0.9;
    if (!sys.losMettet(T, V + dV, s.water, s.T, L, [f], [lnK], mengde)) return r === 0 ? metningVedHalvering(sys, f, lnK, T, V, s.water, s.T, naa.L.I) : ny;
    const forrige = ny; ny = -mengde[0];
    if (!(ny > 0) || Math.abs(ny - forrige) < 0.03 * ny || ny * i.Vm < 0.03 * V * 1000) break;
  }
  return Math.max(0, ny);
}

/** Reserve når Newton med mettet fase ikke finner fram: ioneproduktet øker jevnt med oppløst mengde, så mengden kan halveres inn. */
function metningVedHalvering(sys: System, f: FastFase, lnK: number, T0: Float64Array, V: number, nw: number, temp: number, I: number): number {
  const T = new Float64Array(sys.nc), L = sys.ny();
  const under = (n: number) => {
    for (let k = 0; k < sys.nc; k++) T[k] = T0[k] + n * f.nu[k];
    if (!L.ok) { L.x.fill(NaN); L.I = I; }
    return sys.los(T, V + n * (f.info.Vm / 1000) * 0.9, nw + n * f.h2o, temp, L) && sys.lnIAP(f, L) < lnK;
  };
  let lo = 0, hi = 1e-7 * V;
  while (hi < 30 * V && under(hi)) { lo = hi; hi *= 6; }
  for (let i = 0; i < 12; i++) { const n = lo > 0 ? Math.sqrt(lo * hi) : hi / 2; if (under(n)) lo = n; else hi = n; }
  return lo;
}

/** Hvor grumsete g gram nyfelt stoff gjør mL væske, sett gjennom hele glasset. */
const grumsAv = (i: StoffInfo, g: number, mL: number): number =>
  (spredeflate(i.s.kolloidfarge ? hexToLinear(i.s.kolloidfarge) : stoffFarge(i.s, true), flate(i, 'bunnfall', g)) / mL) * synsvei(mL / 1000);

/** Så mange gram av et stoff drukner i det andre faste stoffet i glasset: 2 % av det. */
const skjultAv = (m: Mixture, sub: SubstanceId, med?: (l: Mixture['state']['solids'][number], i: StoffInfo) => boolean): number =>
  0.02 * m.state.solids.reduce((a, l) => { const i = m.db.info(l.sub); return a + (l.sub === sub || l.sub === 'H2O' || (med && !med(l, i)) ? 0 : l.mol * i.M); }, 0);

/** Et snev av et tungtløselig stoff ser ingen i mørkt metallslam, og heller ikke når væsken alt er grumset av noe annet. Sand på bunnen skjuler ikke et slør i væsken. */
/** Turbiditet (per cm) fra kolloider som ligger i løsningen: melk, såpe, lateks. Slikt grums er der uten at noe er felt ut. */
export const kolloidgrums = (m: Mixture): number => {
  let t = 0;
  for (const k in m.state.aq) { const q = m.db.comp.get(k)?.kolloid; if (q && m.state.aq[k] > 0) t += (q.spredning * m.state.aq[k]) / Math.max(m.Vp, 1e-9); }
  return t;
};

const drukner = (m: Mixture, i: StoffInfo, g: number): boolean => g < skjultAv(m, i.s.id, (l, q) => !!q.s.metallisk && (l.form === 'pulver' || l.form === 'belegg'))
  || (g < skjultAv(m, i.s.id) && grumsAv(i, g, m.Vp * 1000) < Math.max(TETT, 0.25 * spredning(m).turb * synsvei(m.Vp)));

/** Kornene i et bunnfall som kommer når løsninger blandes, mm for et salt, og de største krystallene man får på en skoletime. */
const MINSTE_KORN = 0.25, STORSTE_KORN = 2.4;
function vekstforhold(m: Mixture, x: Trinn): void {
  const k = m.rt.vekst, V = m.Vp, T = m.state.T;
  k.ro = !(k.T > 0) || V > k.V + 2e-5 || x.e.stir > 0.5 || m.rt.bobler > 2 ? 0 : k.ro + x.h;
  if (k.T > 0) k.kjol += ((k.T - T) / x.h - k.kjol) * (1 - Math.exp(-x.h / 4));
  k.T = T; k.V = V;
}
/**
 * Størrelsen på krystallene som dannes nå, mm. Kommer overmetningen langsomt, blir det få kimer, og de rekker å vokse: diameteren går omtrent som kjølefarten^(−1/3).
 * 0,3 mm når røret settes i isvann, 1 mm når glasset avkjøles i lufta, og et fint grums når løsningene blandes.
 */
function kornstorrelse(m: Mixture): number {
  const k = m.rt.vekst, d = Math.max(MINSTE_KORN, Math.min(STORSTE_KORN, 0.35 * Math.max(k.kjol, 3e-3) ** (-1 / 3)));
  return MINSTE_KORN * (d / MINSTE_KORN) ** Math.max(0, Math.min(1, (k.ro - 5) / 55));
}
/** Også et tungtløselig salt vokser til krystaller når det kommer sakte ut av en varm løsning i ro. Det må være nok av det i løsningen, og ikke ligge fint bunnfall der som tar imot det. */
function vokserSakte(m: Mixture, i: StoffInfo): boolean {
  const k = m.rt.vekst, s = m.state, st = i.s.aq!.stoich; if (!(k.ro > 5 && k.kjol > 5e-4 && k.kjol < 0.3)) return false;
  for (const q in st) if (q !== 'H+' && st[q] > 0 && (s.aq[q] ?? 0) / st[q] < 3e-4 * m.Vp) return false;
  let fint = 0, grovt = 0; for (const l of s.solids) if (l.sub === i.s.id && !l.paa) l.form === 'bunnfall' ? (fint += l.mol) : (grovt += l.mol);
  return grovt >= fint;
}

function felling(m: Mixture, x: Trinn): void {
  const s = m.state, { sys, L, T } = m.losning();
  if (!sys.faste.length) return;
  const kand: FastFase[] = [], lnK: number[] = [];
  // Der dråpene av en base treffer, er løsningen sterkt overmettet et øyeblikk, og kimene kommer straks. Ved ren hydrolyse gjør de ikke det.
  const basetilsatt = (s.aq['H+'] ?? 0) < -1e-3 * L.V;
  // Uten vann å bygge inn kan ikke et hydrat vokse. Da er det det vannfrie saltet som kommer ut.
  let mest = 0; for (let k = 1; k < sys.nc; k++) mest = Math.max(mest, T[k]);
  const toerr = s.water > 2 * mest ? () => false : (f: FastFase) => f.h2o > 0 && s.water < 0.1 * f.h2o * Math.min(...f.nu.map((v, k) => (k > 0 && v > 0 ? T[k] / v : Infinity)));
  for (const f of sys.faste) {
    const i = f.info, finnes = s.solids.some((l) => l.sub === i.s.id && !l.smeltet);
    if (herder(m, i) || toerr(f)) continue;
    // Over smeltepunktet krystalliserer ikke hydratet før det er mindre vann igjen enn i krystallene. Noen gir plass for et salt med mindre vann.
    const aq = i.s.aq!;
    if (aq.smeltT !== undefined && s.T > aq.smeltT + 273.15 - 0.5 && (aq.smelterTil || s.water > aq.h2o! * Math.min(...Object.keys(aq.stoich).filter((k) => k !== 'H+').map((k) => (s.aq[k] ?? 0) / aq.stoich[k])))) continue;
    // Forklistret stivelse og andre svellede polymerer krystalliserer ikke ut igjen, uansett hvor mye av dem det er i væsken.
    if (aq.feller === false && (i.s.klasse.includes('biomolekyl') || Object.keys(aq.stoich).some((k) => m.db.comp.get(k)?.gel))) continue;
    if (!i.feller && !sys.faste.some((g) => g.info.s.aq!.smelterTil === i.s.id && s.T > g.info.s.aq!.smeltT! + 273.15) && !sys.faste.some((g) => g !== f && toerr(g) && g.nu.every((v, k) => k === 0 || v === f.nu[k])) && (!finnes || sys.faste.some((g) => g !== f && g.info.feller && g.h2o > 0 && g.nu.every((v, k) => k === 0 || v === f.nu[k])))) continue; // vannfritt salt vokser ikke der hydratet felles
    let mulig = true;
    for (let k = 1; k < sys.nc; k++) if (f.nu[k] > 0 && !(T[k] > 1e-15)) { mulig = false; break; }
    if (!mulig) continue;
    const si0 = sys.lnIAP(f, L);
    if (si0 < -200) continue;
    const k0 = m.db.lnKs(i, s.T) + kosolvens(m, sys, i), si = si0 - k0;
    // Kimdanning krever litt overmetning når det ikke finnes krystaller fra før.
    // Kalsitt danner kimer tregt, og magnesium hemmer det mer: sjøvann er overmettet uten å felle.
    // Tartrat og sitrat holder karbonater og hydroksider av overgangsmetaller i løsning.
    const holdt = (i.s.aq!.stoich['CO3-2'] || i.s.aq!.stoich['H+'] < 0) && Object.keys(i.s.aq!.stoich).length === 2 && !finnes && ['Co+2', 'Ni+2', 'Mn+2', 'Zn+2', 'Fe+2'].some((k) => i.s.aq!.stoich[k]) ? 12 * Math.min(1, (m.conc('aq:tartrat-2') + m.conc('aq:sitrat-3')) / 0.05) : 0;
    const terskel = holdt > 0.7 ? holdt : finnes ? 1e-3 : i.s.id === 'CaCO3' ? 1.2 + 2 * Math.min(1, m.conc('aq:Mg+2') / 0.02) : (basetilsatt && i.s.aq!.stoich['H+'] < 0 ? undefined : i.s.aq!.kim) ?? (i.s.aq!.logK !== undefined ? 0.7 : Object.keys(i.s.aq!.stoich).length < 2 ? 0.25 : 0.08);
    if (si > terskel) { kand.push(f); lnK.push(k0); }
  }
  if (!kand.length) return;
  const pH = m.pH ?? 7, mengde = sys.metning(T.slice(), L.V, s.water, s.T, L, kand, lnK);
  // Gram bunnfall det er eller blir av hvert stoff. Et snev av hydroksid sammen med karbonatet er ikke det man ser.
  const gBunn = new Map<SubstanceId, number>(); for (const l of s.solids) if (l.form === 'bunnfall') gBunn.set(l.sub, (gBunn.get(l.sub) ?? 0) + l.mol * m.db.info(l.sub).M);
  kand.forEach((f, j) => gBunn.set(f.info.s.id, (gBunn.get(f.info.s.id) ?? 0) + mengde[j] * f.info.M));
  const metall = (i: StoffInfo) => Object.keys(i.s.aq!.stoich).find((k) => k !== 'H+' && m.db.comp.get(k)!.charge > 0);
  let gjort = false;
  for (let j = 0; j < kand.length; j++) {
    const i = kand[j].info, aq = i.s.aq!, salt = aq.logK === undefined;
    // I sur løsning må metallionet hydrolysere først. Jern(III)klorid i kaldt vann (pH 2) er klart i dagevis, men blir brunt på sekunder når det kokes.
    const treg = aq.tregUnder !== undefined && pH < aq.tregUnder ? Math.max(1, 100 ** (aq.tregUnder - pH) * Math.exp((1.5e5 / R) * (1 / s.T - 1 / 298.15))) : 1;
    const tau = (aq.tau ?? (salt ? 6 : 0.4)) * treg;
    let dn = mengde[j] * (1 - Math.exp(-x.h / tau));
    if (aq.h2o && aq.h2o > 0) dn = Math.min(dn, (0.95 * s.water) / aq.h2o);
    for (const k in aq.stoich) if (k !== 'H+' && aq.stoich[k] > 0) dn = Math.min(dn, (s.aq[k] ?? 0) / aq.stoich[k]);
    if (!(dn > 1e-15)) continue;
    brukLosning(m, i, -dn);
    const sakte = !salt && vokserSakte(m, i), form = salt || sakte ? 'krystaller' : 'bunnfall';
    // Flata sier hvor store krystallene er: tabellverdien gjelder for 0,5 mm.
    m.leggFast({ sub: i.s.id, mol: dn, form, area: flate(i, form, dn * i.M) * (form === 'krystaller' ? KORN_MM / kornstorrelse(m) : 1), susp: salt ? 0.3 : 1 });
    gjort = true;
    if (dn > 1e-9) x.aktiv = true;
    const id = (salt ? 'krystallisering:' : 'felling:') + i.s.id;
    const nF = m.mol('s:' + i.s.id), felt = Math.min(m.rt.felt.get(id) ?? 0, nF - dn);
    if (erAktiv(m.rt, id)) { m.rt.meld({ t: 0, kind: 'felling', id, tekst: '' }, dn); if (nF > felt) m.rt.felt.set(id, nF); continue; }
    if (L.V < MINSTE_VAESKE) continue; // en hinne på stoffet er ikke en løsning noe felles i
    if (nF < 1.5 * felt) continue; // litt mer av det som alt ligger der, er ikke en ny hendelse
    // Lå det like mye der for noen sekunder siden (kobber(I)jodid som felles igjen like fort som tiosulfatet løser det opp), er bunnfallet ikke nytt.
    if (!salt && nF < 1.03 * (s.mem['_fastfor:' + i.s.id] ?? 0)) continue;
    if (flyktig(m, i.s.id)) continue;
    if (!salt && !i.feller) continue; // vokser bare på korn som alt ligger der
    // Omkrystallisering, også når det vannfrie saltet går over til hydratet i en mettet løsning
    if (salt && (erAktiv(m.rt, 'opplosning:' + i.s.id) || s.solids.some((l) => l.sub !== i.s.id && erAktiv(m.rt, 'opplosning:' + l.sub) && Object.keys(aq.stoich).every((k) => m.db.info(l.sub).s.aq?.stoich[k])))) continue;
    const g = nF * i.M, grums = salt ? 0 : grumsAv(i, g, L.V * 1000);
    // Et snev av hydroksid drukner når et metall reagerer i samme glass.
    // Noen få korn mellom mye annet fast stoff ser ingen. Er all væsken sugd inn mellom kornene, er det heller ingen løsning å se krystaller eller bunnfall i.
    const sugd = L.V * 1000 < 0.4 * m.fastVolum, skjult = skjultAv(m, i.s.id);
    if (salt ? sugd || g < Math.max(MINSTE_KRYSTALL, skjult) : grums < (s.solids.some((l) => l.paa) ? TETT : UKLAR) || (sugd && g < skjult) || drukner(m, i, g)) continue;
    const kat = metall(i); let storst = 0; if (kat) for (const [k, v] of gBunn) if (k !== i.s.id && m.db.info(k).s.aq && metall(m.db.info(k)) === kat) storst = Math.max(storst, v);
    if (storst > 8 * gBunn.get(i.s.id)!) continue;
    if (!salt && grums < 0.25 * spredning(m).turb * synsvei(L.V)) continue; // et snev til i en væske som er grumset av noe annet
    // Blir det aldri mer enn et svakt slør, er det ikke noe bunnfall å se. Kommer det mer siden, meldes bunnfallet da.
    const slor = !salt && grumsAv(i, g + (mengde[j] - dn) * i.M * (1 - Math.exp(-5 / tau)), L.V * 1000) < TETT, nokkel = slor ? 'uklar:' + i.s.id : id;
    if (slor && m.rt.varslet.has(nokkel)) continue;
    if (slor) m.rt.varslet.set(nokkel, m.rt.t); else { m.rt.felt.set(id, nF); m.rt.varslet.delete('uklar:' + i.s.id); }
    if (FLYKTIGE.has(i.s.id)) s.mem['_sett:' + i.s.id] = 1;
    const farge = fargenavn(!salt && !sakte && i.s.kolloidfarge ? hexToLinear(i.s.kolloidfarge) : stoffFarge(i.s, !salt && !sakte)).noytrum;
    m.rt.meld({
      t: m.rt.t, kind: 'felling', id: nokkel, navn: stor(i.s.navn), type: ['felling'], ligning: fellingsligning(i, pH),
      tekst: salt ? `${stor(kortnavn(i.s))} krystalliserer ut av den mettede løsningen.` : sakte ? `${stor(kortnavn(i.s))} vokser langsomt fram som krystaller i løsningen.` : slor ? `Væsken blir svakt uklar av litt ${kortnavn(i.s)}.` : `Det dannes et ${farge} bunnfall av ${kortnavn(i.s)}.`,
      forklaring: salt ? 'Løsningen inneholder mer enn den kan holde løst ved denne temperaturen.' : sakte ? 'Det løses mindre jo kaldere løsningen blir. Når den kjøles langsomt og i ro, dannes det få kimer, og de rekker å vokse til krystaller man kan se.' : fellingsgrunn(m, i),
    }, dn, 0);
  }
  if (gjort) m.settEntalpi(x.E);
}

/** Et salt felles fordi ioneproduktet blir for stort. Molekyler har ikke noe ioneprodukt. */
function fellingsgrunn(m: Mixture, i: StoffInfo): string {
  const st = i.s.aq!.stoich, komp = Object.keys(st).filter((k) => k !== 'H+');
  if (komp.length > 1 || m.db.comp.get(komp[0])!.charge > 0) return 'Det er mer av ionene enn vannet kan holde løst, så de går sammen til et fast salt. Ioneproduktet er større enn løselighetsproduktet.';
  return st['H+'] > 0 ? 'Når ionet tar opp H⁺, mister det ladningen sin. Molekylene som blir igjen, er lite løselige i vann og samler seg i fast form.' : 'Stoffet består av molekyler som er lite løselige i vann. Det er blitt mer av det enn vannet kan holde løst, og resten samler seg i fast form.';
}

/**
 * De siste mikroliterne over fast salt på et varmt underlag: alt som er løst, går over i fast form, og vannet damper av.
 * Skjer bare når hver komponent har et fast stoff å gå til. Konsentrerte syrer blir derfor værende.
 */
function torrkok(m: Mixture, x: Trinn): void {
  const s = m.state;
  if (s.T < 375 || s.water > 2.8e-4 || !s.solids.some((l) => l.sub !== 'H2O' && l.mol * m.db.info(l.sub).M > 5e-3) || m.Vp > 6e-6) return;
  // Kokingen kan ha tatt noen mikrogram av vannet som er bundet i OH⁻. Det hentes tilbake fra dampen, ellers blir en dråpe lut liggende for alltid.
  const aq: Record<string, number> = { ...s.aq }, ned: [StoffInfo, number][] = [], laan = Math.min(s.gas.H2O ?? 0, 2e-6); let vann = s.water + laan;
  const legg = (i: StoffInfo) => {
    const a = i.s.aq; if (i.s.fase !== 's' || !a || i.s.metallisk || i.s.blanding || i.s.klasse.includes('oksid')) return;
    let n = Infinity; for (const k in a.stoich) { const v = a.stoich[k], har = aq[k] ?? 0; if (k !== 'H+') n = Math.min(n, v > 0 ? har / v : 0); else if (v < 0) n = Math.min(n, Math.max(0, har / v)); }
    if ((a.h2o ?? 0) > 0) n = Math.min(n, vann / a.h2o!);
    if (!(n > 1e-13) || n === Infinity) return;
    for (const k in a.stoich) aq[k] = (aq[k] ?? 0) - n * a.stoich[k]; vann -= n * (a.h2o ?? 0); ned.push([i, n]);
  };
  for (const id of new Set(s.solids.map((l) => l.sub))) if (id !== 'H2O') legg(m.db.info(id));
  // Sporstoffene først, så grunnstoffet i overskudd binder det som er igjen
  for (const k of Object.keys(aq).sort((a, b) => aq[a] - aq[b])) if (k !== 'H+' && aq[k] > 1e-12) for (const i of m.db.stoff.values()) if (i.s.aq?.stoich[k] && !(i.s.aq.h2o! > 0 && !i.s.aq.stoich['H+'])) { legg(i); if (!(aq[k] > 1e-12)) break; }
  let rest = 0; for (const k in aq) rest += Math.abs(aq[k]);
  if (rest > 1e-8 || vann < 0) return;
  for (const [i, n] of ned) m.leggFast({ sub: i.s.id, mol: n, form: 'krystaller', area: flate(i, 'krystaller', n * i.M), susp: 0 });
  s.aq = {}; s.water = 0; s.gas.H2O = (s.gas.H2O ?? 0) + vann - laan; x.kokeMol += Math.max(0, vann - laan); x.aktiv = true;
  m.settEntalpi(x.E);
}

// ---------------------------------------------------------------- kinetikk

interface Kompilert { r: KineticReaction; krever: Ref[]; dHkorr: number; brann: boolean; dH: number }
const kompilert = new WeakMap<object, Kompilert[]>();

function kompiler(m: Mixture): Kompilert[] {
  let k = kompilert.get(m.db);
  if (!k) {
    k = m.db.reactions.map((r) => {
      const { dH, mangler } = reaksjonsvarme(m, r.stoich);
      return {
        r, krever: r.krever ?? Object.keys(r.stoich).filter((q) => r.stoich[q] < 0), dH: r.dH ?? (mangler ? 0 : dH),
        dHkorr: r.dH !== undefined ? dH - r.dH : mangler ? dH : 0, brann: r.type.includes('forbrenning'),
      };
    });
    kompilert.set(m.db, k);
  }
  return k;
}

/** Reaksjonene som kan gå med stoffene som finnes i blandingen. Lista gjelder til et stoff kommer til eller blir borte. */
const utvalg = new WeakMap<Mixture['db'], Map<string, Kompilert[]>>();
function aktuelle(m: Mixture): Kompilert[] {
  const s = m.state; let n = s.water > 1e-9 ? 'w' : '';
  for (const k in s.aq) if (s.aq[k] > 0) n += '|' + k;
  n += '§'; for (const k in s.org) if (s.org[k] > 0) n += '|' + k;
  n += '§'; for (const k in s.gas) if (s.gas[k] > 0) n += '|' + k;
  n += '§'; const faste = new Set<string>(); for (const l of s.solids) if (!faste.has(l.sub)) { faste.add(l.sub); n += '|' + l.sub; }
  let u = utvalg.get(m.db); if (!u) utvalg.set(m.db, (u = new Map()));
  let liste = u.get(n);
  if (!liste) {
    const polar = m.harPolar;
    const finnes = (ref: Ref): boolean => {
      if (ref === 'H2O') return s.water > 1e-9;
      const k = ref.indexOf(':'), f = ref.slice(0, k), id = ref.slice(k + 1);
      if (f === 'org') return s.org[id] > 0;
      if (f === 'g') return s.gas[id] > 0;
      if (f !== 'aq') return faste.has(id);
      if (!polar) return false;
      const sp = m.db.spes.get(id); if (!sp) return false;
      for (const c in sp.stoich) if (c !== 'H+' && !(s.aq[c] > 0)) return false;
      return true;
    };
    liste = kompiler(m).filter((k) => k.krever.every(finnes));
    if (u.size > 400) u.clear();
    u.set(n, liste);
  }
  return liste;
}

/** ΔH° for en støkiometri fra Hf-dataene. */
function reaksjonsvarme(m: Mixture, st: Record<Ref, number>): { dH: number; mangler: boolean } {
  let dH = 0, mangler = false;
  for (const ref in st) {
    const v = st[ref];
    if (ref === 'H2O') { dH += v * VANN.Hf; continue; }
    const k = ref.indexOf(':'), f = ref.slice(0, k), id = ref.slice(k + 1);
    if (f === 'aq') {
      const sp = m.db.spes.get(id);
      if (!sp) { mangler = true; continue; }
      for (const c in sp.stoich) dH += v * sp.stoich[c] * m.db.comp.get(c)!.Hf;
      dH += v * sp.h2o * VANN.Hf;
      if (sp.sekundaer) dH += v * (m.db.data.species.find((d) => d.id === id)?.dH ?? 0);
    } else {
      const i = m.db.stoff.get(id);
      if (!i) { mangler = true; continue; }
      if (m.db.manglerHf.includes(id)) mangler = true;
      dH += v * (f === 'g' ? i.HfG : i.Hf + (f === 'org' && i.s.fase === 's' ? i.s.dHfus ?? 0 : 0));
    }
  }
  return { dH, mangler };
}


export function lagCtx(m: Mixture, e: { stir: number; tent: boolean; lys: number; surface?: number; kar?: Kar; opening?: number; capacity?: number }, dt: number): RateCtx {
  const pH = m.pH ?? 7, V = m.Vp;
  // Så lenge det er vann igjen, holder kokingen stoffene i det nær kokepunktet: 1/T = 1/373 K + (R/ΔHvap)·ln a(vann), og noen grader til.
  const T = m.harPolar && m.state.water > 1e-6 ? Math.min(m.state.T, 1 / (1 / 373.15 + 2.045e-4 * Math.log(Math.max(0.01, m.losning().L.aw))) + 10) : m.state.T;
  return {
    c: (r) => m.conc(r), n: (r) => m.mol(r), area: (s) => m.areal(s), pulver: (s) => { let a = 0; for (const l of m.state.solids) if (l.sub === s && (l.form === 'pulver' || l.form === 'bunnfall')) a += l.area; return a; }, T, pH, V, Vorg: m.Vo, stir: Math.max(e.stir, boblerore(m, e.surface ?? 20)),
    arr: (Ea) => Math.exp(((-Ea * 1000) / R) * (1 / T - 1 / 298.15)), tent: e.tent, lys: e.lys, mem: m.state.mem, dt, kar: e.kar ?? karslag((e.capacity ?? 0) * 1000, e.opening ?? 0),
  };
}

interface Rate { stoich: Record<Ref, number>; rate: number; k: Kompilert | null; id: string; ligning: string; navn?: string; obs?: string; forkl?: string; eff?: KineticReaction['effekter']; dH: number; dHkorr: number; brann: boolean; synlig?: Ref; usynlig?: boolean; nokkel?: string; /** cellespenning, V */ dE?: number }

const binder = (r: Rate) => r.stoich.H2O < 0 && r.stoich['aq:OH-'] > 0 && !!r.k?.krever.includes('H2O');

/** Tar redoksreaksjonen et stoff like fort som en langsom reaksjon lager det? Beholdningen skiftes da ut på rundt et sekund. Er spenningen under 0,12 V, kan likevekten stanse den før 97 % er tatt. */
const tasStraks = (r: Rate, rater: Rate[], ctx: RateCtx): boolean => (r.dE ?? 0) > 0.12 && Object.keys(r.stoich).some((ref) => r.stoich[ref] < 0 && ref.startsWith('aq:') && ref !== 'aq:H+'
  && r.rate * ctx.dt > (0.15 * ctx.n(ref)) / -r.stoich[ref] && rater.reduce((s, q) => s + (q.k ? Math.max(0, q.stoich[ref] ?? 0) * q.rate : 0), 0) > 0.5 * -r.stoich[ref] * r.rate);

function kinetikk(m: Mixture, x: Trinn): void {
  const s = m.state, rt = m.rt;
  let tid = x.h;
  const runder = Math.min(14, Math.ceil(4 + 40 * x.h));
  for (let runde = 0; runde < runder && tid > 1e-9; runde++) {
    const polar = m.harPolar, ctx = lagCtx(m, x.e, tid), rater: Rate[] = [];
    for (const k of aktuelle(m)) {
      let ok = true;
      for (const ref of k.krever) {
        if (ref === 'H2O') { if (s.water <= 1e-9) ok = false; }
        else if (ref === 'aq:H+' || ref === 'aq:OH-') { if (!polar) ok = false; }
        else if (!(m.mol(ref) > 1e-12)) ok = false;
        if (!ok) break;
      }
      if (!ok) continue;
      const rate = k.r.rate(ctx);
      if (rate > 1e-13) rater.push({ stoich: k.r.stoich, rate, k, id: k.r.id, ligning: k.r.ligning, navn: k.r.navn, obs: k.r.observasjon, forkl: k.r.forklaring, eff: k.r.effekter, dH: k.dH, dHkorr: k.dHkorr, brann: k.brann });
    }
    if (polar && m.db.redoks) for (const q of m.db.redoks(ctx, m.db)) if (q.rate > 1e-13) {
      const r = q as typeof q & { dE?: number; navn?: string; observasjon?: string; forklaring?: string; effekter?: KineticReaction['effekter']; synlig?: Rate['synlig']; usynlig?: boolean; nokkel?: string };
      const { dH } = reaksjonsvarme(m, q.stoich);
      rater.push({ stoich: q.stoich, rate: q.rate, k: null, id: q.id, ligning: q.ligning, navn: r.navn, obs: r.observasjon, forkl: r.forklaring, eff: r.effekter, dH, dHkorr: 0, brann: false, synlig: r.synlig, usynlig: r.usynlig, nokkel: r.nokkel, dE: r.dE });
    }
    if (!rater.length) return;

    // Hvor fort tømmes hvert lager? Støkiometrien skrives om til komponenter, som er det massebalansen kjenner.
    const forbruk = new Map<string, number>(), utv = rater.map((r) => utvid(m, r.stoich));
    // OH⁻ og NH₃ som dannes, bokføres som forbruk av H⁺, men tærer ikke på noe lager: reaksjonen lager en base.
    const taerer = (j: number, k: string) => utv[j][k] < 0 && !(k === 'aq:H+' && ((rater[j].stoich['aq:OH-'] ?? 0) > 0 || ctx.pH > 8.5 || !girProton(m, rater[j].stoich)));
    const straks = rater.map((r, j) => !r.k && tasStraks(r, rater, ctx) && !(utv[j]['aq:H+'] < 0)), tas = new Set<string>(); // mellomproduktet tas i samme runde og trenger ikke korte tidssteg
    rater.forEach((r, j) => { for (const k in utv[j]) if (taerer(j, k)) { forbruk.set(k, (forbruk.get(k) ?? 0) - utv[j][k] * r.rate); if (straks[j] && rater.some((q, i) => q.k && utv[i][k] > 0)) tas.add(k); } });
    // Vann som går over til OH⁻, står fortsatt i regnskapet som vann. Reaksjonen kan ikke bruke mer enn det som er fritt.
    const los = polar ? m.losning() : null;
    let fritt = 0, bindes = 0; if (los) { fritt = los.L.nw; for (const r of rater) if (binder(r)) bindes -= r.stoich.H2O * r.rate; }
    let fart = bindes / Math.max(fritt, 1e-9); const tilgang = new Map<string, number>();
    for (const [k, v] of forbruk) { const n = tilgjengelig(m, k); tilgang.set(k, n); if (!tas.has(k)) fart = Math.max(fart, v / Math.max(n, 1e-15)); }
    // Vi følger forløpet nøyaktig ned til 5–15 ms; raskere reaksjoner er uansett øyeblikkelige for øyet.
    // Første gang et farget stoff dannes, er runden kort, så det andre stoffer straks tar, ikke rekker å farge løsningen.
    const nytt = runde === 0 && los !== null && rater.some((r) => r.k && r.rate * tid > 1e-9 && Object.keys(r.stoich).some((q) => r.stoich[q] > 0 && q.startsWith('aq:') && !(ctx.n(q) > 1e-12) && m.db.spes.get(q.slice(3))?.eps));
    const dt = nytt ? 0.02 * tid : Math.min(tid, Math.max(0.25 / fart, tid / (runder - runde)));
    tid -= dt;
    let korr = 0, storst = 0; for (const r of rater) storst = Math.max(storst, r.rate);
    rater.forEach((r, j) => {
      let f = 1;
      for (const k in utv[j]) if (taerer(j, k)) { const phi = (forbruk.get(k)! * dt) / Math.max(tilgang.get(k)!, 1e-15); if (phi > 1e-6) f = Math.min(f, (1 - Math.exp(-phi)) / phi); }
      if (bindes > 0 && binder(r)) { const phi = (bindes * dt) / Math.max(fritt, 1e-12); if (phi > 1e-6) f = Math.min(f, (1 - Math.exp(-phi)) / phi); }
      const xi = r.rate * dt * f;
      if (!(xi > 0)) return;
      omsett(m, x, r, utv[j], xi);
      korroder(m, r.id, xi);
      korr += r.dHkorr * xi;
      if (xi / dt > 1e-9) x.aktiv = true;
      const inne = r.k?.r.varmeandel ?? (r.brann ? (x.e.opening > 0 ? 0.35 : 0.9) : 1);
      if (inne < 1 && r.dH < 0) {
        const Q = (1 - inne) * r.dH * xi; // stråling og varme gasser som ikke treffer innholdet
        x.E += Q; rt.regnskap.Qinn += Q;
      }
      reaksjonshendelse(m, r, xi, dt, storst, ctx, rater, los);
      effekter(m, x, r, xi, dt);
    });
    // Et mellomprodukt som tas i samme øyeblikk som det dannes, hoper seg ikke opp. Uten dette ble en jodklokke lyseblå lenge før omslaget.
    rater.forEach((r, j) => {
      if (!straks[j]) return;
      let xi = Infinity; for (const k in utv[j]) if (utv[j][k] < 0 && k !== 'H2O') xi = Math.min(xi, tilgjengelig(m, k) / -utv[j][k]);
      if (xi > 0 && xi < Infinity) { xi *= 0.97; omsett(m, x, r, utv[j], xi); korr += r.dHkorr * xi; }
    });
    x.E += korr; rt.regnskap.Qinn += korr;
    m.ryddFast();
    m.settEntalpi(x.E);
  }
}

/** Støkiometri uttrykt i lagrene: aq-komponenter ('aq:X'), 's:', 'g:', 'org:' og 'H2O'. */
const utvidCache = new WeakMap<object, Record<string, number>>();
function utvid(m: Mixture, st: Record<Ref, number>): Record<string, number> {
  const c = utvidCache.get(st);
  if (c) return c;
  const u: Record<string, number> = {};
  for (const ref in st) {
    const v = st[ref];
    if (ref.startsWith('aq:')) {
      const sp = m.db.spes.get(ref.slice(3));
      if (!sp) throw new Error(`Reaksjonen viser til ukjent species «${ref}»`);
      for (const k in sp.stoich) u['aq:' + k] = (u['aq:' + k] ?? 0) + v * sp.stoich[k];
      if (sp.h2o) u.H2O = (u.H2O ?? 0) + v * sp.h2o;
    } else u[ref] = (u[ref] ?? 0) + v;
  }
  for (const k in u) if (Math.abs(u[k]) < 1e-12) delete u[k];
  utvidCache.set(st, u);
  return u;
}

/** Om noen av de løste utgangsstoffene er H⁺ eller bærer et proton (HSO₄⁻, CH₃COOH). */
const protonCache = new WeakMap<object, boolean>();
function girProton(m: Mixture, st: Record<Ref, number>): boolean {
  let c = protonCache.get(st);
  if (c === undefined) protonCache.set(st, c = Object.keys(st).some((k) => st[k] < 0 && k.startsWith('aq:') && (m.db.spes.get(k.slice(3))!.stoich['H+'] ?? 0) > 0));
  return c;
}

function tilgjengelig(m: Mixture, k: string): number {
  if (k === 'aq:H+') {
    // Protoner som kan avgis uten at løsningen blir sterkt basisk. Gulvet lar reaksjoner gå i nøytralt vann, der farten uansett styres av c(H⁺).
    if (!m.harPolar) return 0;
    const { sys, L } = m.losning(); let n = L.n[0] + 1e-5 * L.V;
    for (let i = sys.nc; i < sys.ns; i++) { const v = m.db.spes.get(sys.species[i])!.stoich['H+'] ?? 0; if (v > 0) n += v * L.n[i]; }
    return n;
  }
  return m.mol(k);
}

function omsett(m: Mixture, x: Trinn, r: Rate, u: Record<string, number>, xi: number): void {
  const s = m.state, vaatt = m.harPolar || m.Vo > 0;
  let fast = false;
  for (const k in u) if (k.startsWith('s:') && u[k] < 0) fast = true;
  for (const k in u) {
    const d = u[k] * xi;
    if (k === 'H2O') { s.water = Math.max(0, s.water + d); if (d > 0 && !vaatt && s.T > 373) { s.water -= d; s.gas.H2O = (s.gas.H2O ?? 0) + d; } continue; }
    const p = k.indexOf(':'), f = k.slice(0, p), id = k.slice(p + 1);
    if (f === 'aq') { s.aq[id] = (s.aq[id] ?? 0) + d; if (id !== 'H+' && s.aq[id] < 0) s.aq[id] = 0; }
    else if (f === 'org') { s.org[id] = Math.max(0, (s.org[id] ?? 0) + d); if (s.org[id] === 0) delete s.org[id]; }
    else if (f === 'g') {
      s.gas[id] = Math.max(0, (s.gas[id] ?? 0) + d);
      if (d > 0 && vaatt && !r.brann) { x.bobleMol += d; x.kilde = fast ? 'faststoff' : 'bulk'; }
    } else if (d < 0) m.taFast(id, -d);
    else {
      const i = m.db.info(id), eff = r.eff, egen = eff?.paa === id ? s.solids.find((l) => l.sub === id && !l.paa) : undefined;
      if (egen) { egen.mol += d; continue; } // kobber på kobber
      const paa = eff?.paa && s.solids.some((l) => l.sub === eff.paa) ? eff.paa : undefined;
      const form = eff?.form ?? (paa ? 'belegg' : vaatt ? 'bunnfall' : 'pulver');
      const areal = paa ? Math.min(flate(i, 'belegg', d * i.M), 3 * m.areal(paa)) : flate(i, form, d * i.M);
      m.leggFast({ sub: id, mol: d, form, area: areal, susp: paa || !vaatt ? 0 : form === 'bunnfall' ? 1 : 0, paa });
    }
  }
}

/** Kan man se fargen fra alle former av stoffet? Et farget stoff som brukes opp, er sterkest der dråpen lander: fire ganger så sterkt som når alt er rørt ut. Likevekten er den fra før steget, for å løse den på nytt for hver reaksjon tar mesteparten av regnetiden. */
type Lost = ReturnType<Mixture['losning']> | null;
function fargenSes(m: Mixture, los: Lost, r: Rate, ref: Ref, xi: number): boolean {
  if (!los) return false;
  const id = ref.slice(3), egen = m.db.spes.get(id)!.eps, { sys, L } = los, laget = Math.max(0, r.stoich[ref] ?? 0) * xi, f = (r.stoich[ref] < 0 ? 4 : 1) / L.V;
  if (L.V < MINSTE_VAESKE) return false;
  const A = new Float64Array(LAMBDA.length), legg = (e: ArrayLike<number>, n: number) => { for (let q = 0; q < A.length; q++) A[q] += e[q] * n * f; };
  if (egen) legg(egen, laget);
  for (let j = 0; j < sys.ns; j++) { const sp = m.db.spes.get(sys.species[j])!; if (sp.eps && L.n[j] > 0 && (sp.id === id || sp.stoich[id] > 0)) legg(sp.eps, L.n[j]); }
  return fargeSees(A, synsvei(L.V));
}

/**
 * Er det nok av det reaksjonen lager, til at noen ser det? Gass, flammer, belegg og fast stoff som tæres bort, viser seg på andre måter. Ellers må bunnfallet
 * gjøre væsken uklar, eller ett av de fargede stoffene farge den. Er ingen av stoffene synlige i det hele tatt, sier teksten til reaksjonen selv ifra om det.
 */
function synes(m: Mixture, los: Lost, r: Rate, xi: number): boolean {
  if (r.brann || r.eff?.paa || r.eff?.flamme || r.eff?.lys || !m.harPolar) return true;
  let proven = false, fast = false;
  for (const ref in r.stoich) if ((ref.startsWith('g:') && r.stoich[ref] > 0) || ref.startsWith('org:') || (ref.startsWith('s:') && r.stoich[ref] < 0 && !drukner(m, m.db.info(ref.slice(2)), m.mol(ref) * m.db.info(ref.slice(2)).M))) return true;
  if (m.Vp < MINSTE_VAESKE) return false;
  for (const ref in r.stoich) {
    if (ref.startsWith('s:')) { const i = m.db.info(ref.slice(2)), g = m.mol(ref) * i.M; proven = fast = true; if (grumsAv(i, g, m.Vp * 1000) >= UKLAR && !drukner(m, i, g)) return true; }
    else if (ref.startsWith('aq:') && m.db.spes.get(ref.slice(3))?.eps) { proven = true; if (fargenSes(m, los, r, ref, xi)) return true; }
  }
  return !proven || (!!r.eff?.lukt && !fast); // lukta merkes før fargen, men et bunnfall må synes før teksten om det er sann
}

function reaksjonshendelse(m: Mixture, r: Rate, xi: number, dt: number, storst: number, ctx: RateCtx, rater: Rate[], los: Lost): void {
  const rt = m.rt, n = m.state.water / 55.5;
  // Verken sporomsetning eller svært trege prosesser er noe man legger merke til.
  const nokkel = r.nokkel ?? r.id;
  if (erAktiv(rt, nokkel)) {
    rt.meld({ t: 0, kind: 'reaksjon', id: r.id, tekst: '' }, xi, undefined, nokkel);
    // Ett bunnfall som går over til et annet, er alt meldt.
    if (r.eff?.form === 'bunnfall' && Object.keys(r.stoich).some((q) => r.stoich[q] < 0 && q.startsWith('s:'))) for (const ref in r.stoich) if (r.stoich[ref] > 0 && ref.startsWith('s:')) rt.felt.set('felling:' + ref.slice(2), m.mol(ref));
    return;
  }
  if (r.usynlig || (nokkel !== r.id && erAktiv(rt, r.id)) || (!r.k && r.rate < 0.05 * storst)) return; // redoksmotoren følger også biveier og spor
  // «Løsningen blir gul av brom» gjelder først når det er nok brom til at noen ser det.
  if (r.synlig) {
    // I en jodklokke tas jodet like fort som det dannes, og løsningen er fargeløs hele tiden. Da er det ingen farge som forsvinner.
    const ref = r.synlig, straks = r.stoich[ref] < 0 && rater.reduce((s, q) => s + (q.k ? Math.max(0, q.stoich[ref] ?? 0) * q.rate : 0), 0) > ctx.n(ref); // dannes på nytt på under ett sekund
    if (straks || !fargenSes(m, los, r, ref, xi)) return;
  }
  const sett = r.k?.r.iakttas?.(ctx, r.rate);
  if (sett === null || !synes(m, los, r, xi)) return;
  const terskel = Math.max(2e-7, (r.k ? 2e-6 : 1e-5) * n);
  if (!rt.meld({
    t: rt.t, kind: r.brann ? 'antennelse' : 'reaksjon', id: r.id, navn: r.navn ?? stor(r.id), ligning: r.ligning, tekst: iKaret(sett ?? r.obs ?? 'Det skjer en redoksreaksjon.', ctx.kar),
    forklaring: r.forkl, type: r.k?.r.type ?? ['redoks'],
  }, xi, terskel, nokkel)) { if (xi / dt < 1e-10) rt.akt.get(nokkel)!.mol = 0; return; }
  const k = r.k?.r;
  if (k?.fare && (k.fareVed?.(ctx) ?? true)) {
    const g = faregasser(k.fare), kjent = g.length > 0 && g.every((q) => rt.t - (rt.varslet.get(q) ?? -1e9) < 120);
    for (const q of g) rt.varslet.set(q, rt.t);
    if (!kjent) rt.ventende.push({ t: rt.t, kind: 'fare', id: r.id + ':fare', tekst: k.fare });
  }
  // Den samme lukta fra tre delreaksjoner meldes én gang
  const lukt = k?.effekter?.lukt ?? '', luktet = lukt ? rt.t - (rt.varslet.get('lukt:' + lukt) ?? -1e9) < 120 : false;
  if (lukt) { rt.sistLukt = rt.t; rt.varslet.set('lukt:' + lukt, rt.t); }
  if (lukt && !luktet) rt.ventende.push({ t: rt.t, kind: 'lukt', id: r.id + ':lukt', tekst: lukt });
  if (k?.effekter?.lyd === 'pop' || k?.effekter?.lyd === 'smell') rt.ventende.push({ t: rt.t, kind: 'smell', id: r.id + ':smell', tekst: k.effekter.lyd === 'pop' ? 'Det sier «plopp».' : 'Det smeller.' });
}

const mot = (a: RGB, b: RGB, f: number): RGB => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];

function effekter(m: Mixture, x: Trinn, r: Rate, xi: number, dt: number): void {
  const eff = r.eff, rt = m.rt;
  const watt = (Math.max(0, -r.dH) * xi * 1000) / dt;
  if (r.brann) { x.brann += watt; for (const k in r.stoich) if (k.startsWith('s:') && r.stoich[k] < 0) rt.Tglod[k.slice(2)] = Math.min(3100, 900 + 12 * Math.sqrt(watt) * 10); }
  if (!eff) return;
  if (eff.flamme?.type === 'gass' || eff.lyd === 'smell') { const kJ = Math.max(0, -r.dH) * xi, f = Object.keys(r.stoich).some((k) => k.startsWith('s:') && r.stoich[k] < 0) ? 'fast' : 'gass'; if (kJ > rt.braa.gass + rt.braa.fast) rt.braa.id = r.id; rt.braa[f] += kJ; }
  if (eff.flamme) rt.flamme = { farge: hexToLinear(eff.flamme.farge), type: eff.flamme.type, styrke: Math.max(rt.flamme?.styrke ?? 0, Math.min(1.5, 0.15 + watt / 600)) };
  if (eff.gnister) rt.gnister = Math.max(rt.gnister, Math.min(1, 0.2 + watt / 300));
  if (eff.lys) {
    const c = hexToLinear(eff.lys.farge), st = eff.lys.styrke;
    if (m.harPolar && !eff.flamme) { const q = (st * xi) / x.h / Math.max(m.Vp, 1e-4); for (let k = 0; k < 3; k++) x.lysinn[k] += c[k] * q * 100; }
    else rt.glimt = { farge: c, styrke: Math.max(rt.glimt?.styrke ?? 0, st * Math.min(1, watt / 300)) };
  }
  if (eff.roeyk) { const c = hexToLinear(eff.roeyk.farge), v = Math.min(3, (eff.roeyk.styrke * xi) / dt / 1e-4); rt.roeyk.farge = mot(rt.roeyk.farge, c, 0.5); rt.roeyk.rate = Math.max(rt.roeyk.rate, v); rt.roeyk.tung = false; }
}

// ---------------------------------------------------------------- upolar fase

/** Salt skyver alkohol ut av vannet, og alkoholen går tilbake når saltet er fortynnet. Fargestoffer følger alkoholen. */
function utsalting(m: Mixture, x: Trinn, f: number, ut: number): boolean {
  const s = m.state; let fins = false, endret = false;
  for (const k in s.org) if (m.db.info(k).blandbar && erLosemiddel(k)) fins = true;
  if (!ut && !fins) return false;
  for (const k of new Set([...Object.keys(s.aq), ...Object.keys(s.org)])) if (erLosemiddel(k)) {
    const a = s.aq[k] ?? 0, o = s.org[k] ?? 0, dn = (ut * (a + o) - o) * f;
    if (Math.abs(dn) < 1e-9) { if (!ut && o > 0 && o < 1e-8) { s.aq[k] = a + o; delete s.org[k]; } continue; }
    s.aq[k] = a - dn; s.org[k] = o + dn; if (!(s.org[k] > 1e-12)) delete s.org[k];
    endret = x.aktiv = true;
  }
  const Vo = m.Vo, Vp = m.Vp, del = ut > 0 && Vo > 1e-6 ? (20 * Vo) / (20 * Vo + Vp) : 0;
  for (const [c, stoff, st] of fargestoffliste(m.db)) {
    const a = s.aq[c] ?? 0, o = s.org[stoff] ?? 0;
    if (!a && !o) continue;
    let dn = (del * (a + o) - o) * f; if (dn > 0) for (const k in st) if (st[k] > 0) dn = Math.max(0, Math.min(dn, (0.9 * (s.aq[k] ?? 0)) / st[k])); // i lut er det ingen H⁺ å ta med
    if (Math.abs(dn) < 1e-14) continue;
    for (const k in st) s.aq[k] = (s.aq[k] ?? 0) - dn * st[k];
    s.org[stoff] = o + dn; if (!(s.org[stoff] > 1e-16)) delete s.org[stoff];
    endret = true;
  }
  if (ut > 0.02) {
    const navn = Object.keys(s.org).filter(erLosemiddel).sort((p, q) => s.org[q] - s.org[p])[0];
    // Ligger det alt et lag av noe annet der, er det ikke alkoholen man ser.
    if (navn && m.Vo > 5e-4 && Object.keys(s.org).reduce((a, k) => a + (erLosemiddel(k) ? s.org[k] * m.db.info(k).Vm : 0), 0) > 500 * m.Vo) m.rt.meld({ t: m.rt.t, kind: 'opplosning', id: 'utsalting', navn: 'Utsalting', tekst: `Væsken deler seg i to lag. ${stor(navn)} legger seg øverst, og saltvannet ligger under.`, forklaring: `Saltet binder så mye av vannet at det ikke er nok igjen til å holde ${navn} løst.` }, 1);
  }
  return endret;
}

const KULL = 'aktivtkull';
/** Aktivt kull binder store, flate molekyler på overflaten: fargestoffer og jod, men ikke vanlige salter. Kapasiteten er rundt 0,2 g per gram kull, og likevekten ligger langt mot kullet. */
function adsorpsjon(m: Mixture, x: Trinn): void {
  const s = m.state, n = m.mol('s:' + KULL);
  if (!(n > 0)) return;
  const g = n * m.db.info(KULL).M; let q = 0, tatt = 0, foer = 0;
  for (const l of s.solids) if (l.paa === KULL) q += l.mol * m.db.info(l.sub).M;
  const theta = q / (0.2 * g); if (theta >= 1) return;
  const f = 1 - Math.exp((-(8e-4 + 0.01 * x.e.stir) * g * (1 - theta) * x.h) / Math.max(0.01, m.Vp * 10));
  for (const [c, stoff, st] of adsorberes(m.db)) {
    const a = s.aq[c] ?? 0; if (!(a > 1e-13)) continue;
    let dn = Math.max(0, a - (theta / (1 - theta) / 2e6) * m.Vp) * f; for (const k in st) if (st[k] > 0) dn = Math.min(dn, (0.95 * (s.aq[k] ?? 0)) / st[k]);
    const M = m.db.info(stoff).M; dn = Math.min(dn, (0.2 * g - q - tatt) / M);
    if (!(dn > 1e-14)) continue;
    for (const k in st) s.aq[k] = (s.aq[k] ?? 0) - dn * st[k];
    m.leggFast({ sub: stoff, mol: dn, form: 'belegg', area: 0, susp: 0, paa: KULL }); tatt += dn * M; foer += a;
  }
  if (!tatt) return;
  if (tatt > 1e-7) x.aktiv = true;
  m.settEntalpi(x.E);
  if (foer > 1e-6 * m.Vp) m.rt.meld({ t: m.rt.t, kind: 'reaksjon', id: 'adsorpsjon', navn: 'Adsorpsjon på aktivt kull', type: ['faseovergang'], tekst: 'Fargen svekkes. Fargestoffet fester seg til kullet, så væsken er klarere når kullet er filtrert fra.', forklaring: 'Aktivt kull er fullt av porer, og ett gram har en overflate på størrelse med en fotballbane. Store molekyler fester seg der (adsorpsjon). Små ioner som natrium og klorid blir værende i vannet. Derfor brukes aktivt kull i vannrensing og mot forgiftning.' }, tatt / 300, 2e-9);
}

/** Metning i den upolare fasen, mol/L. Etansyreanhydrid er et mye bedre løsemiddel for organiske syrer enn hydrokarboner, særlig i varmen (anslått). */
function orgMett(m: Mixture, i: StoffInfo, Vo: number): number {
  const c = ((i.s.org as number) / i.M) * 10, a = m.state.org.etansyreanhydrid ?? 0;
  if (!(a > 0) || !i.s.klasse.includes('syre')) return c;
  return Math.max(c, Math.min(1, (a * 0.0945) / Vo) * 0.9 * Math.exp((35000 / R) * (1 / 293.15 - 1 / m.state.T)));
}

/**
 * Når et tørkemiddel har tatt vannet, holder ingenting alkoholen for seg selv lenger: den blander seg med den upolare væsken, slik
 * Mixture.fordelVaesker gjør det når det ikke er ioner der. Ionene følger ikke med. De blir liggende i det som er igjen, til de krystalliserer.
 */
function tortLosemiddel(m: Mixture, f: number): boolean {
  const s = m.state, ut: [string, string][] = [], Vp = m.Vp;
  if (s.water > 1e-3 || m.Vo < Vp) return false;
  let n = 0, ioner = 0;
  for (const k in s.aq) {
    if (m.db.comp.get(k)!.charge !== 0) { ioner += Math.abs(s.aq[k]); continue; }
    const st = m.db.spes.get(k)?.stoff;
    if (s.aq[k] > 1e-12 && st && m.db.info(st).blandbar) { n += s.aq[k] + (s.org[st] ?? 0); ut.push([k, st]); }
  }
  if (s.water > 0.1 * n) return false;
  const del = Math.min(f, 1 - Math.max(2e-9, ioner / 10) / Vp);
  if (del > 1e-6) {
    for (const [k, st] of ut) { const dn = del * s.aq[k]; s.aq[k] -= dn; s.org[st] = (s.org[st] ?? 0) + dn; }
    for (const k of ['N2', 'O2']) if (s.aq[k] > 0) { const dn = del * s.aq[k]; s.aq[k] -= dn; s.gas[k] = (s.gas[k] ?? 0) + dn; }
  }
  return true;
}

function upolar(m: Mixture, x: Trinn): void {
  const s = m.state, db = m.db, polar = m.harPolar, k = 0.02 + 0.98 * x.e.stir ** 2, f = 1 - Math.exp(-k * x.h);
  const ut = polar ? utsaltet(m) : 0;
  let endret = polar && (tortLosemiddel(m, f) || utsalting(m, x, f, ut)), Vo = m.Vo;
  if (polar) {
    const { sys, L } = m.losning();
    const flytt = (sp: { stoich: Record<string, number>; h2o: number }, stoff: string, dn: number) => {
      // dn > 0: fra vann til upolar
      for (const c in sp.stoich) s.aq[c] = (s.aq[c] ?? 0) - dn * sp.stoich[c];
      s.water -= dn * sp.h2o;
      s.org[stoff] = (s.org[stoff] ?? 0) + dn;
      if (!(s.org[stoff] > 1e-15)) delete s.org[stoff];
      endret = true;
      if (Math.abs(dn) > 1e-9) x.aktiv = true;
    };
    let nO = 0; for (const q in s.org) nO += s.org[q];
    const sett = new Set<string>();
    for (let j = 0; j < sys.ns; j++) {
      const sp = db.spes.get(sys.species[j])!, st = sp.stoff;
      if (!st || sys.z[j] !== 0 || (ut > 0 && erLosemiddel(st))) continue;
      const i = db.info(st), nf = L.n[j], no = s.org[st] ?? 0;
      if (i.s.fase === 'l' && !i.blandbar && i.s.aq?.s) {
        sett.add(st);
        const mett = cMett(i, s.T) * L.V, xO = nO > 0 ? no / nO : 0;
        let d = 0;
        if (no > 0) d = nf - mett * xO;
        else if (nf > 1.02 * mett) d = nf - mett;
        else if (Vo > 0 && nf > 1e-12) d = nf - mett * (nf / Math.max(nf, 5 * nO));
        d *= f;
        if (Math.abs(d) > 1e-13) flytt(sp, st, Math.max(-no, Math.min(d, 0.9 * nf)));
      } else if (sp.kow && Vo > 0) {
        sett.add(st);
        const lik = ((nf + no) * sp.kow * Vo) / (sp.kow * Vo + L.V), d = (lik - no) * f;
        if (Math.abs(d) > 1e-15) flytt(sp, st, Math.max(-no, Math.min(d, nf)));
      }
    }
    // Stoffer i upolar fase som ikke finnes i vannet ennå
    for (const st in s.org) if (!sett.has(st)) {
      const i = db.info(st), a = i.aqSpecies ? db.spes.get(i.aqSpecies) : undefined, no = s.org[st];
      if (!a || i.blandbar || sys.spIdx.has(a.id)) continue;
      if (i.s.fase === 'l' && i.s.aq?.s) flytt(a, st, -Math.min(0.9 * no, cMett(i, s.T) * L.V * (no / nO) * f));
      else if (a.kow) flytt(a, st, -((no * L.V) / (a.kow * Vo + L.V)) * f);
    }
  }
  Vo = m.Vo;
  if (Vo > 1e-7) {
    for (const sub of new Set(s.solids.map((l) => l.sub))) {
      const i = db.info(sub);
      if (!i.s.org) continue;
      const mett = i.s.org === 'fri' ? 5 : orgMett(m, i, Vo), c = (s.org[sub] ?? 0) / Vo;
      if (c >= mett) continue;
      const n = m.mol('s:' + sub), maks = (mett - c) * Vo, r = (8e-3 * (0.15 + 0.85 * x.e.stir) * m.areal(sub) * (mett - c)) / 1000;
      const dn = Math.min(n, maks * (1 - Math.exp((-r * x.h) / maks)));
      if (dn < 1e-14) continue;
      m.taFast(sub, dn); s.org[sub] = (s.org[sub] ?? 0) + dn; endret = true;
      if (dn > 1e-9) x.aktiv = true;
      m.rt.meld({ t: m.rt.t, kind: 'opplosning', id: 'opplosning-org:' + sub, navn: stor(i.s.navn), tekst: `${stor(i.s.navn)} løses i den upolare væsken.`, forklaring: 'Likt løser likt: upolare stoffer løses best i upolare løsemidler.' }, dn, 1e-6);
    }
    for (const sub in s.org) {
      const i = db.info(sub);
      if (i.s.fase !== 's' || typeof i.s.org !== 'number') continue;
      const over = s.org[sub] - orgMett(m, i, Vo) * Vo * 1.03;
      if (over > 0) { const dn = over * (1 - Math.exp(-x.h / 5)); s.org[sub] -= dn; m.leggFast({ sub, mol: dn, form: 'krystaller', area: flate(i, 'krystaller', dn * i.M), susp: 0.2 }); endret = true; }
    }
  } else if (Vo > 0) {
    // Siste rest av upolar væske er borte: stoffene som var løst i den legger seg som fast stoff.
    for (const sub in s.org) { const i = db.info(sub); if (i.s.fase === 's') { m.leggFast({ sub, mol: s.org[sub], form: 'krystaller', area: flate(i, 'krystaller', s.org[sub] * i.M), susp: 0 }); delete s.org[sub]; endret = true; } }
  }
  if (endret) m.settEntalpi(x.E);
}

// ---------------------------------------------------------------- gass

function fyllLuft(m: Mixture, x: Trinn): void {
  const s = m.state;
  if (s.mem._luft) return;
  // En tett beholder med noe i ble lukket med luft over innholdet. En tom, tett gassprøyte har ingen luft.
  if (x.e.opening <= 0 && !m.harPolar && !s.solids.length && !Object.keys(s.org).length) return;
  s.mem._luft = 1;
  let n = 0; for (const k in s.gas) n += s.gas[k];
  const mangler = (x.e.P * x.Vh) / (Rbar * x.e.Tamb) - n;
  if (mangler > 0) luftInn(m, x, mangler);
}

function luftInn(m: Mixture, x: Trinn, n: number): void {
  const luft = romluft(x.e.Tamb, x.e.P, x.e.pH2O), s = m.state, rs = m.rt.regnskap;
  for (const k in luft) {
    const d = (n * luft[k]) / x.e.P, i = m.db.info(k), H = d * hGass(i, x.e.Tamb);
    s.gas[k] = (s.gas[k] ?? 0) + d;
    x.E += H; rs.Hut -= H; rs.gUt -= d * i.M;
  }
}

/** Overskudd strømmer ut, underskudd fylles med romluft. */
function trykk(m: Mixture, x: Trinn): void {
  const s = m.state;
  x.Vh = Math.max(x.e.capacity - (m.volume + m.fastVolum) / 1000, VH_MIN);
  if (x.e.opening <= 0) return;
  let n = 0; for (const k in s.gas) n += s.gas[k];
  const mal = (x.e.P * x.Vh) / (Rbar * s.T);
  if (n > mal) {
    const f = 1 - mal / n;
    for (const k in s.gas) { const d = s.gas[k] * f; slippUt(m, x, k, d); s.gas[k] -= d; }
  } else if (n < mal) luftInn(m, x, mal - n);
}

function slippUt(m: Mixture, x: Trinn, k: SubstanceId, d: number): void {
  const i = m.db.info(k), H = d * hGass(i, d > 0 ? m.state.T : x.e.Tamb), rs = m.rt.regnskap; // d < 0: romluft strømmer inn
  x.E -= H; rs.Hut += H; rs.gUt += d * i.M;
  if (d > 0) x.ut[k] = (x.ut[k] ?? 0) + d;
}

/** Det minste gassrommet vi regner med, L. I ei flaske som er full til korken, er det ikke noe gassrom. Var det 0,5 mL, ville det tatt en tidel av oksygenet i 100 mL vann. */
const VH_MIN = 2e-5;
/** Stoffovergangstall i væskefilmen, cm/s. Kraftig omrøring og risting river opp overflaten. */
const kFilm = (stir: number, boble: number) => 0.0015 + 0.012 * stir + 0.4 * Math.max(0, stir - 0.6) ** 2 + 0.02 * boble;

function gassutveksling(m: Mixture, x: Trinn): void {
  const s = m.state, { e, h } = x, T = s.T, db = m.db;
  const polar = m.harPolar, los = polar ? m.losning() : null, vaatt = polar || Object.keys(s.org).length > 0;
  x.Vh = Math.max(e.capacity - (m.volume + m.fastVolum) / 1000, VH_MIN);
  const RT = Rbar * T, aM = RT / x.Vh; // bar per mol
  const boble = Math.min(3, m.rt.bobler / 5);

  // ---- bærere i væsken
  /** K: mol løst per bar. Uten den ville en hinne på noen nanoliter ta opp mange ganger det den kan holde på i ett steg. */
  interface Baerer { gass: SubstanceId; p: number; G: number; n: number; ta: (dn: number) => void; h2o?: number; K?: number }
  const b: Baerer[] = [], A = vaatt ? e.surface : 0, As = A * (1 + 5 * Math.max(0, e.stir - 0.6)); // risting gir sprut og større flate
  const Gg = (0.5 * A) / 1000 / RT, Ggs = (0.5 * As) / 1000 / RT; // gassfilm: k = 0,5 cm/s
  const lost: { gass: SubstanceId; p: number; H: number; n: number; stoich: Record<string, number>; h2o: number }[] = [];
  if (polar) {
    const { sys, L } = los!;
    for (let j = 0; j < sys.ns; j++) {
      const sp = db.spes.get(sys.species[j])!;
      if (!sp.gass) continue;
      const i = db.info(sp.gass), hk = HENRY[sp.gass];
      const H = hk ? henry(hk, T, L.I) : i.s.aq?.logK !== undefined ? Math.pow(10, i.s.aq.logK) : i.s.aq?.s && psat(i.s, T) > 0 ? cMett(i, T) / psat(i.s, T) : 0;
      if (!(H > 0) || (i.s.fase === 'l' && i.blandbar)) continue;
      lost.push({ gass: sp.gass, p: L.n[j] / L.V / H, H, n: L.n[j], stoich: sp.stoich, h2o: sp.h2o });
    }
    const iCl = sys.idx.get('Cl-');
    if (iCl !== undefined && db.stoff.has('HCl') && L.n[0] / L.V > 3) {
      // All sterk syre binder vann og driver ut HCl, også svovelsyre som helles på et kloridsalt.
      const p0 = pHCl(Math.exp(L.x[0]), Math.exp(L.x[iCl]), L.n[0] / L.V, T), p = Math.min(p0, 0.95 * e.P);
      const i = db.info('HCl');
      // Tett inntil saltkornene er det mer klorid enn i resten av syra, så boblene kommer før hele løsningen er mettet.
      const pB = (s.solids.some((l) => db.info(l.sub).s.aq?.stoich['Cl-']) ? 0.4 : 1.2) * e.P;
      let igjen = Math.min(L.n[0], L.n[iCl]);
      if (p0 > pB) {
        const dn = igjen * (1 - pB / p0) * (1 - Math.exp(-h * (0.1 + 0.3 * e.stir)));
        if (dn > 1e-12) { brukLosning(m, i, -dn); igjen -= dn; s.gas.HCl = (s.gas.HCl ?? 0) + dn; x.bobleMol += dn; x.kilde = 'bulk'; x.aktiv = true; meldGass(m, 'HCl', dn); }
      }
      b.push({ gass: 'HCl', p, G: Gg, n: igjen, ta: (dn) => brukLosning(m, i, -dn) });
    }
  }
  const damp = vaatt ? damptrykk(m, T) : [];
  // Et oljelag på toppen hindrer fordamping fra vannet under. Ti mikrometer olje slipper gjennom like mye som gassfilmen over (D·K/d, der olje tar opp 0,05 mol/L vann).
  const lokk = Object.keys(s.org).length > 0 && m.tetthetOrg() < m.tetthetPolar() ? Math.max(0.02, 1 / (1 + (m.Vo * 1000) / Math.max(A, 0.1) / 1e-3)) : 1;
  for (const q of damp) {
    // Et stoff som er i både vannet og det upolare laget, har bare én overflate å fordampe fra. Dampen felles ut der det er mest av det.
    const to = q.fra !== 'aq' ? undefined : damp.find((o) => o.fra === 'org' && o.gass === q.gass);
    if (to) b.push({ gass: q.gass, p: q.p + to.p, G: Gg, n: q.n + to.n, ta: (dn) => { if (dn < 0) taVaeske(m, q.n > to.n ? q : to, dn); else { taVaeske(m, q, (dn * q.n) / (q.n + to.n)); taVaeske(m, to, (dn * to.n) / (q.n + to.n)); } } });
    else if (q.fra !== 'org' || !damp.some((o) => o.fra === 'aq' && o.gass === q.gass)) b.push({ gass: q.gass, p: q.p, G: q.fra !== 'org' ? Gg * lokk : Gg, n: q.n, ta: (dn) => taVaeske(m, q, dn) });
  }
  // Sublimasjon av jod: damptrykk 0,41 mbar ved 25 °C, ΔHsub = 62,4 kJ/mol (CRC)
  for (const l of s.solids) if (l.sub === 'I2' && !l.smeltet) {
    const p = 4.1e-4 * Math.exp((-62400 / R) * (1 / T - 1 / 298.15));
    b.push({ gass: 'I2', p, G: (0.3 * Math.min(l.area, 30) * (vaatt ? 0.02 : 1)) / 1000 / RT, n: l.mol, ta: (dn) => (dn > 0 ? m.taFast('I2', dn) : m.leggFast({ sub: 'I2', mol: -dn, form: l.form, area: flate(db.info('I2'), l.form, -dn * db.info('I2').M), susp: 0 })) });
    break;
  }

  // ---- bobler: samlet gasstrykk i væsken over lufttrykket
  if (lost.length) {
    let nG = 0; for (const k in s.gas) nG += s.gas[k];
    const P = e.opening > 0 ? e.P : Math.max(0.3, nG * aM);
    let sum = 0; for (const q of lost) sum += q.p; for (const q of damp) if (q.fra !== 'org') sum += q.p;
    const kjerner = s.solids.length > 0 || m.rt.bobler > 0.01;
    if (sum > P * (kjerner ? 1.02 : 1.25)) {
      const f = 1 - Math.exp(-h * (1.2 + 4 * e.stir + (kjerner ? 1.2 : 0)));
      // Boblene får sammensetningen til damptrykkene: en gass som løser seg godt (NH₃), følger bare med i små mengder. X er gassvolumet, n′ = n·HV/(HV + X).
      const V = los!.L.V; let pG = 0, X = 0; for (const q of lost) pG += q.p;
      for (let r = 0; r < 12; r++) {
        let g = (-pG * P) / sum, d = 0; for (const q of lost) { const u = q.H * V + X; g += (q.p * q.H * V) / u; d += (q.p * q.H * V) / (u * u); }
        const dX = g / Math.max(d, 1e-300); X += dX; if (dX < 1e-4 * X) break;
      }
      for (const q of lost) {
        const over = (q.n * X) / (q.H * V + X);
        if (!(over > 0)) continue;
        const dn = over * f;
        for (const c in q.stoich) s.aq[c] = (s.aq[c] ?? 0) - dn * q.stoich[c];
        s.water -= dn * q.h2o;
        s.gas[q.gass] = (s.gas[q.gass] ?? 0) + dn;
        x.bobleMol += dn; x.kilde = s.solids.some((l) => l.susp < 0.5) ? 'faststoff' : 'bulk';
        q.p *= 1 - dn / q.n; q.n -= dn;
        x.aktiv = true;
        if (q.p > (q.gass === 'N2' ? 0.5 : 0.1) * sum) meldGass(m, q.gass, dn); // luft som blir med i andre bobler, er ikke noe funn
      }
    }
  }

  if (lost.length) {
    const kL0 = kFilm(e.stir, boble), OH = Math.pow(10, (m.pH ?? 7) - 14);
    for (const q of lost) {
      // CO₂ reagerer med OH⁻ allerede i overflatefilmen: kL = √(kL² + k·D·[OH⁻]), k = 8500 L/(mol·s), D = 1,9·10⁻⁵ cm²/s
      const kL = q.gass === 'CO2' ? Math.sqrt(kL0 ** 2 + 0.16 * OH) : kL0, GL = (kL * As * q.H) / 1000;
      b.push({ gass: q.gass, p: q.p, G: 1 / (1 / Math.max(Ggs, 1e-30) + 1 / Math.max(GL, 1e-30)), n: q.n, h2o: q.h2o, K: q.H * los!.L.V * (kL / kL0) ** 2, ta: (dn) => { for (const c in q.stoich) s.aq[c] = (s.aq[c] ?? 0) - dn * q.stoich[c]; s.water -= dn * q.h2o; } });
    }
  }

  // ---- gassrommet: væske ⇌ gassrom ⇌ rom, løst eksakt over h for hver gass
  let nG = 0, mG = 0; for (const k in s.gas) { nG += s.gas[k]; mG += s.gas[k] * db.info(k).M; }
  const rho = nG > 0 ? ((mG / nG / M_LUFT) * e.Tamb) / T : 1, flamme = m.rt.flamme ? 6 : 1;
  const dyp = Math.max(1, (x.Vh * 1000) / Math.max(e.opening, 1)), rad = Math.sqrt(Math.max(e.opening, 0.01) / Math.PI);
  // I et smalt, dypt rør når ikke trekken fra rommet ned, og oppdriften må overvinne seigheten: Ra = g·Δρ/ρ·r⁴/(ν·D·L), ustabilt over 68.
  const trekk = 1 / (1 + (dyp / (2 * rad)) ** 3 / 3), Ra = (981 * Math.max(0, 1 - rho) * rad ** 4 * Math.pow(e.Tamb / T, 3.5)) / (0.15 * 0.2 * dyp);
  const konv = rho <= 1 ? 0.5 * trekk + 5 * Math.sqrt(1 - rho) * Math.max(0, 1 - 68 / Math.max(Ra, 1e-9)) : 0.5 * trekk * Math.exp(-4 * (rho - 1));
  const kRom = e.opening > 0 ? (e.opening * ((konv + (e.lufting ?? 0)) * flamme * Math.min(1, e.opening / 3) + 0.2 / dyp)) / (x.Vh * 1000) : 0;
  const luft = e.opening > 0 ? romluft(e.Tamb, e.P, e.pH2O) : {};
  const gasser = new Set([...Object.keys(s.gas), ...b.map((q) => q.gass), ...Object.keys(luft)]);
  for (const g of gasser) {
    const bs = b.filter((q) => q.gass === g), n0 = s.gas[g] ?? 0, nR = (luft[g] ?? 0) / aM;
    // Gass som løses fullstendig i vann (HCl over fortynnet løsning, SO3 …) uten egen Henry-likevekt
    if (!bs.length && polar && n0 > 1e-12) {
      const i = db.info(g), hk = HENRY[g];
      if (hk && i.aqSpecies) {
        // Gassen finnes ikke i løsningen ennå
        const sp = db.spes.get(i.aqSpecies)!, GL = (kFilm(e.stir, boble) * As * henry(hk, T)) / 1000;
        bs.push({ gass: g, p: 0, G: 1 / (1 / Math.max(Ggs, 1e-30) + 1 / GL), n: 0, h2o: sp.h2o, K: henry(hk, T) * los!.L.V, ta: (dn) => { for (const c in sp.stoich) s.aq[c] = (s.aq[c] ?? 0) - dn * sp.stoich[c]; s.water -= dn * sp.h2o; } });
      } else if (i.s.fase === 'g' && i.s.aq?.fri) bs.push({ gass: g, p: 0, G: Ggs, n: 0, ta: (dn) => brukLosning(m, i, -dn) });
    }
    let a = 0, na = 0; for (const q of bs) { a += q.G * aM; na += q.G * q.p; }
    const lam = a + kRom;
    if (lam < 1e-12) continue;
    const nInf = (na + kRom * nR) / lam, f = -Math.expm1(-lam * h), snitt = nInf + ((n0 - nInf) * f) / (lam * h);
    let ny = n0, stoppet = false;
    for (const q of bs) {
      const fritt = (q.p - snitt * aM) * (q.K && q.G * h > 1e-3 * q.K ? -q.K * Math.expm1((-q.G * h) / q.K) : q.G * h); // mol ut av væsken
      let dn = fritt > 0 ? Math.min(fritt, 0.5 * q.n) : Math.max(fritt, -ny - nR);
      if (dn < 0 && (q.h2o ?? 0) < 0 && s.water < -20 * dn) dn = 0; // CO2 + H2O krever vann
      if (Math.abs(dn - q.G * (q.p - snitt * aM) * h) > 1e-3 * Math.abs(dn)) stoppet = true;
      if (dn === 0) continue;
      q.ta(dn); ny += dn;
      if (Math.abs(dn) > 2e-6 * h * Math.max(1, A / 20) && g !== 'H2O') x.aktiv = true;
    }
    let mal = nInf + (n0 - nInf) * (1 - f);
    // Når væsken ikke kan levere (eller ta) så mye, er strømmen gitt og løsningen en annen. Med den gamle ville rommet «levert» resten av en gass det ikke har.
    if (stoppet && kRom > 0) { const inn = nR + (ny - n0) / h / kRom; mal = inn + (n0 - inn) * Math.exp(-kRom * h); }
    let ute = ny - Math.max(0, mal); // resten har gått til rommet
    if (!luft[g]) ute = Math.max(0, ute);
    if (kRom > 0 && ute !== 0) { slippUt(m, x, g, ute); ny -= ute; if (Math.abs(ute) > 1e-7 && g !== 'H2O' && g !== 'N2' && g !== 'O2') x.aktiv = true; }
    s.gas[g] = Math.max(0, ny);
    if (s.gas[g] < 1e-15) delete s.gas[g];
  }
  // Under 1e-20 mol (noen tusen partikler) er stoffet borte. Ellers halveres det til tallet er så lite at likevekten ikke lar seg regne ut.
  for (const k in s.aq) if (k !== 'H+' && s.aq[k] < 1e-20) delete s.aq[k];
  if (s.water < 0) s.water = 0;
  m.settEntalpi(x.E);
}

// ---------------------------------------------------------------- forbrenning av brennbare væsker og faste stoffer

/** Flammen er oppgitt som hex eller i ord: 'blå', 'gul og sotende'. */
function flammeRGB(f: string): RGB {
  return hexToLinear(f.startsWith('#') ? f : /grønn/.test(f) ? '#7fe08a' : /blå/.test(f) && !/gul/.test(f) ? '#5f86ff' : /blå/.test(f) ? '#ffcf8a' : /oransje|rød/.test(f) ? '#ff9440' : '#ffc04d');
}

interface Brensel { stoich: Record<Ref, number>; ligning: string; O2: number; LFL: number }
const brensler = new WeakMap<object, Map<string, Brensel | null>>();

/** Fullstendig forbrenning, balansert fra formelen. null når stoffet ikke er brennbart eller har egne reaksjoner. */
function brensel(m: Mixture, i: StoffInfo): Brensel | null {
  let k = brensler.get(m.db);
  if (!k) brensler.set(m.db, (k = new Map()));
  const c = k.get(i.s.id);
  if (c !== undefined) return c;
  let ut: Brensel | null = null;
  const f = i.s.brenner && tolkFormel(i.s.formula), at = f ? f.atomer : null;
  // Egen forbrenning betyr en reaksjon med luft. At etanol også kan antennes av krom(VI)oksid, hindrer den ikke i å brenne på vanlig vis.
  const egen = m.db.reactions.some((r) => r.type.includes('forbrenning') && (i.s.fase === 's' || (r.stoich['g:O2'] ?? 0) < 0) && Object.keys(r.stoich).some((q) => r.stoich[q] < 0 && q.slice(q.indexOf(':') + 1) === i.s.id));
  if (at && !egen && at.C && Object.keys(at).every((q) => 'CHONS'.includes(q) && q.length === 1) && (!at.S || m.db.stoff.has('SO2'))) {
    const C = at.C, H = at.H ?? 0, O = at.O ?? 0, N = at.N ?? 0, S = at.S ?? 0, o2 = C + H / 4 + S - O / 2;
    if (o2 > 0) {
      const fase = i.s.fase === 's' ? 's:' : 'g:', st: Record<Ref, number> = { [fase + i.s.id]: -1, 'g:O2': -o2, 'g:CO2': C, 'g:H2O': H / 2 };
      if (N) st['g:N2'] = N / 2; if (S) st['g:SO2'] = S;
      ut = { stoich: st, O2: o2, ligning: lagLigning(forkort(st)).replace(`(${fase[0]})`, `(${i.s.fase})`), LFL: 0.55 / (1 + 4.76 * o2) };
    }
  }
  k.set(i.s.id, ut);
  return ut;
}

/** Salter som er løst i en brennende alkohol, farger flammen slik de gjør i en flammeprøve. [farge, navn, styrke] Natrium overdøver de andre. */
const SALTFLAMME: Record<string, [string, string, number]> = {
  'Na+': ['#ffb020', 'gul av natrium', 8], 'Li+': ['#e0173f', 'karminrød av litium', 3], 'K+': ['#b98cff', 'lys fiolett av kalium', 0.6], 'Sr+2': ['#e8182c', 'høyrød av strontium', 2],
  'Ca+2': ['#e8552a', 'teglrød av kalsium', 1], 'Ba+2': ['#a6d83e', 'gulgrønn av barium', 1], 'Cu+2': ['#35c57e', 'grønn av kobber', 2], 'H3BO3': ['#5be36a', 'grønn av bor', 2],
};
function saltflamme(m: Mixture): [string, string, number] | undefined {
  const V = m.Vp; let best: [string, string, number] | undefined, max = 0.01;
  if (V > 1e-7) for (const k in SALTFLAMME) { const v = (SALTFLAMME[k][2] * (m.state.aq[k] ?? 0)) / V; if (v > max) { max = v; best = SALTFLAMME[k]; } }
  return best;
}

/** «gul og sotende» → «gul og sotende flamme», men «blå med gul topp» → «flamme som er blå med gul topp». */
const flammeord = (q: string) => (q === 'blå, nesten usynlig' ? `${q} flamme` : / med | av |,/.test(q) ? `flamme som er ${q}` : `${q} flamme`);

/** Mel, stivelse, kakao og annet organisk pulver som ikke smelter, svir på toppen av haugen, men brenner ikke videre av seg selv. */
const svir = (l: { form: string; smeltet?: boolean; sub: string }, i: StoffInfo): boolean => l.form === 'pulver' && !l.smeltet && i.s.smp === undefined && (l.sub.endsWith('_masse') || (i.s.klasse.includes('biomolekyl') && l.sub !== 'ved'));
function forbrenning(m: Mixture, x: Trinn): void {
  const s = m.state, { e, h } = x, rt = m.rt;
  // Damp fra brenselet selv kveler ikke flammen: den brenner der dampen møter lufta. Over en kokende væske er det nesten bare damp i karet.
  let nG = 0, nD = 0; for (const k in s.gas) { nG += s.gas[k]; if (m.db.info(k).s.brenner && m.db.info(k).s.fase !== 'g') nD += s.gas[k]; }
  const xO2 = nG - nD > 1e-9 ? (s.gas.O2 ?? 0) / (nG - nD) : e.opening > 0 && nD > 0 ? 0.21 : 0;
  const brenn = (i: StoffInfo, b: Brensel, dn: number, ta: (n: number) => void, type: 'væske' | 'fast') => {
    const inne = e.opening <= 0;
    if (inne) dn = Math.min(dn, (0.5 * (s.gas.O2 ?? 0)) / b.O2);
    if (!(dn > 0)) return;
    const H0 = i.Hf; ta(dn);
    let dH = -H0; for (const q in b.stoich) if (b.stoich[q] > 0) dH += b.stoich[q] * m.db.info(q.slice(2)).HfG;
    // Flammen står i åpningen: ca. 12 % av varmen går tilbake til brenselet, resten og forbrenningsgassene går opp i rommet.
    // En væskebrann varmer brenselet til kokepunktet og ikke mer: resten av varmen går med til fordampingen, som alt er regnet med.
    const tilbake = inne ? 1 : 0.12 * (type === 'væske' ? Math.min(1, Math.max(0, (1 - pSum / e.P) / 0.3)) : 1);
    if (inne) { for (const q in b.stoich) if (q !== 's:' + i.s.id && q !== 'g:' + i.s.id) s.gas[q.slice(2)] = Math.max(0, (s.gas[q.slice(2)] ?? 0) + b.stoich[q] * dn); }
    else {
      const hInn = dn * (H0 + (i.Cp * (s.T - T0)) / 1000);
      x.E -= hInn; rt.regnskap.Hut += hInn; rt.regnskap.gUt += dn * i.M;
      const Q = -dH * dn * tilbake; x.E += Q; rt.regnskap.Qinn += Q;
      for (const q in b.stoich) if (b.stoich[q] > 0) x.ut[q.slice(2)] = (x.ut[q.slice(2)] ?? 0) + b.stoich[q] * dn;
    }
    const W = (-dH * dn * 1000) / h; x.brann += W; x.aktiv = true;
    const salt = type === 'væske' && i.s.klasse.includes('organisk') && m.harPolar ? saltflamme(m) : undefined;
    // Er spriten blandet med vann, kjøler dampen flammen så mye at det ikke dannes sot: den gule toppen blir borte.
    const ord = type === 'væske' && /^blå med gul/.test(i.s.brenner!.flamme) && m.harPolar && s.water * VANN.M > 0.25 * m.totalmasse() ? 'blå, nesten usynlig' : i.s.brenner!.flamme;
    rt.flamme = { farge: flammeRGB(salt?.[0] ?? ord), type, styrke: Math.min(1.5, 0.2 + W / 800) };
    const sot = /sterkt sot/.test(i.s.brenner!.flamme) ? 1.2 : /sot/.test(i.s.brenner!.flamme) ? 0.5 : 0;
    if (sot) rt.roeyk = { rate: Math.max(rt.roeyk.rate, sot * Math.min(1, W / 400)), farge: [0.01, 0.01, 0.01], tung: false };
    const id = 'brann:' + i.s.id;
    // Bensin og rødsprit er blandinger av flere brennbare stoffer, men det er én flamme å se. Den første som melder, eier meldingen.
    let annen = false; for (const [k, a] of rt.akt) if (k !== id && k.startsWith('brann:') && a.aktiv && a.meldt === true && rt.t - a.sist <= 4) annen = true;
    if (erAktiv(rt, id) || annen) rt.meld({ t: 0, kind: 'antennelse', id, tekst: '' }, dn);
    else rt.meld({ t: rt.t, kind: 'antennelse', id, navn: stor(i.s.navn), type: ['forbrenning'], tekst: `${stor(kortnavn(i.s))} brenner med en ${flammeord(salt ? salt[1] : ord)}.`, ligning: b.ligning, forklaring: 'Fullstendig forbrenning gir karbondioksid og vann.' }, dn, 0);
  };
  let pSum = 0;
  const O2f = Math.min(1, Math.max(0, (xO2 - 0.13) / 0.08));
  // En flamme som holdes borti, eller som alt brenner der, holder overflaten noen grader varmere enn væsken under.
  const brant = Object.keys(s.mem).some((k) => k.startsWith('_brenner:')), brennerDer = e.tent || brant;
  let naermest: { i: StoffInfo; del: number } | undefined; // det brennbare stoffet som er nærmest å ta fyr, til meldingen om at væsken ikke tar fyr
  const damp = m.harPolar || m.Vo > 0 ? damptrykk(m, s.T + (brennerDer ? 5 : 0)) : []; for (const q of damp) if (q.i.s.fase !== 'g') pSum += q.p;
  // Matolje koker ikke, men gir nok damp til å brenne når den er like varm som flammepunktet. Dampen øker e ganger for hver 25 K, og flammen holder overflaten 60 K varmere enn oljen under (anslag).
  if (m.Vo > 0) for (const id in s.org) {
    const i = m.db.info(id), fp = i.s.brenner?.flammepunkt, b = fp !== undefined && i.s.kp === undefined ? brensel(m, i) : null; if (!b) continue;
    damp.push({ gass: id, i, p: b.LFL * e.P * Math.exp((s.T + (s.mem['_brenner:' + id] ? 60 : brennerDer ? 5 : 0) - fp! - 273.15) / 25), n: s.org[id], fra: 'org', id, h2o: 0 });
  }
  for (const q of damp) {
    if (!q.i.s.brenner) continue;
    const b = brensel(m, q.i); if (!b) continue;
    const fp = q.i.s.brenner.flammepunkt, LFL = fp === undefined ? b.LFL * e.P : psat(q.i.s, fp + 273.15) || b.LFL * e.P;
    const key = '_brenner:' + q.gass, kan = q.p > LFL && O2f > 0 && q.n > 1e-7;
    const paa = kan && (s.mem[key] || e.tent || s.T > q.i.s.brenner.Tign + 273.15);
    if (!paa) {
      delete s.mem[key];
      const del = q.p / Math.max(LFL, 1e-12);
      if (q.n > 1e-7 && del > (naermest?.del ?? 0)) naermest = { i: q.i, del };
      continue;
    }
    s.mem[key] = 1;
    // Væskebrann: ca. 1,5 mg per cm² og sekund
    brenn(q.i, b, Math.min(0.5 * q.n, ((1.5e-3 * e.surface * h) / q.i.M) * O2f * Math.min(1, q.p / (3 * LFL))), (n) => taVaeske(m, q, n), 'væske');
  }
  if (brant && !Object.keys(s.mem).some((k) => k.startsWith('_brenner:')))
    rt.ventende.push({ t: rt.t, kind: 'antennelse', id: 'slukket', navn: 'Flammen slukker', tekst: O2f <= 0 ? 'Flammen kveles fordi oksygenet er brukt opp.' : m.Vp + m.Vo > 2e-5 ? 'Flammen slukker. Det som er igjen, gir ikke nok brennbar damp.' : 'Flammen dør ut når væsken er brent opp.' });
  // Vin, øl og fortynnet sprit tar ikke fyr: dampen over væska er for mager. Da skal det stå at flammen ikke tente den.
  if (!e.tent) delete s.mem['_ikkefyr'];
  else if (naermest && !s.mem['_ikkefyr'] && !Object.keys(s.mem).some((k) => k.startsWith('_brenner:'))) {
    s.mem['_ikkefyr'] = 1;
    rt.meld({ t: rt.t, kind: 'antennelse', id: 'ikke-fyr', navn: 'Tar ikke fyr', type: ['forbrenning'],
      tekst: `Væsken tar ikke fyr av flammen.`,
      forklaring: `Dampen over væska må være over den nedre brennbarhetsgrensa for at den skal ta fyr. Her er dampen bare ${(100 * naermest.del).toFixed(0)} % av det som trengs${naermest.i.s.brenner?.flammepunkt !== undefined ? `, for flammepunktet til ${kortnavn(naermest.i.s)} er ${tall(naermest.i.s.brenner.flammepunkt)} °C` : ''}.` }, 1, 0);
  }
  for (const l of [...s.solids]) {
    const i = m.db.info(l.sub);
    if (!i.s.brenner || i.s.metallisk || i.s.fase !== 's') continue;
    const b = brensel(m, i); if (!b) continue;
    if (svir(l, i)) {
      if (!(O2f > 0 && l.mol > 1e-8 && e.tent && !m.harPolar && e.opening > 0)) continue;
      const at = tolkFormel(i.s.formula)!.atomer, dn = Math.min(0.5 * l.mol, (2e-4 * Math.min(l.area, e.surface) * h) / i.M), hInn = dn * (i.Hf + (i.Cp * (s.T - T0)) / 1000), kull = m.db.info('C');
      const rest = dn * (at.C ?? 0) * (kull.Cp * (s.T - T0)) / 1000;
      m.taFast(l.sub, dn); m.leggFast({ sub: 'C', mol: dn * (at.C ?? 0), form: 'pulver', area: flate(kull, 'pulver', dn * (at.C ?? 0) * kull.M), susp: 0 });
      x.E -= hInn - rest; rt.regnskap.Hut += hInn - rest; rt.regnskap.gUt += dn * (i.M - (at.C ?? 0) * kull.M); x.ut.H2O = (x.ut.H2O ?? 0) + dn * Math.min(at.O ?? 0, (at.H ?? 0) / 2); x.aktiv = true;
      rt.roeyk = { rate: Math.max(rt.roeyk.rate, 0.4), farge: [0.6, 0.6, 0.6], tung: false };
      rt.meld({ t: rt.t, kind: 'antennelse', id: 'svir', navn: 'Pulveret svir', type: ['forbrenning'], tekst: 'Pulveret ryker og blir svart øverst, men haugen tar ikke fyr. Når flammen tas bort, skjer det ikke mer.',
        forklaring: 'I en haug av pulver slipper nesten ikke lufta til mellom kornene, og kullaget på toppen holder på det som er under. Det samme pulveret virvlet opp i lufta kan eksplodere, for da har hvert korn luft rundt seg.' }, dn, 0);
      continue;
    }
    const key = '_brenner:' + l.sub, tenning = s.T > i.s.brenner.Tign + 273.15 || (e.tent && !m.harPolar);
    if (!(O2f > 0 && l.mol > 1e-8 && (s.mem[key] || tenning) && !m.harPolar)) { delete s.mem[key]; continue; }
    s.mem[key] = 1;
    brenn(i, b, Math.min(0.5 * l.mol, ((8e-4 * Math.min(l.area, 3 * e.surface) * h) / i.M) * O2f), (n) => m.taFast(l.sub, n), 'fast');
  }
}

// ---------------------------------------------------------------- partikler og sluttarbeid

/** Synketid i sekunder for partikler av ulik form i et vanlig begerglass. */
const SYNK: Partial<Record<string, number>> = { bunnfall: 70, pulver: 12, belegg: 20, krystaller: 1.5 };
/** Tettheten av hele kornet i vann når det er porøst: trekull er mest porer, og de er fulle av vann (anslag). */
const KORNTETTHET: Partial<Record<string, number>> = { C: 1.35 };
/**
 * Etter Stokes' lov synker like store pulverkorn i en tid som går som 1/(ρ − ρ(vann)). SYNK gjelder for mineraler med 2,2 g/cm³. Metallpulver er grovt og legger seg på et
 * par sekunder, og trekull svever. Oksider som brunstein og kobber(II)oksid er tunge, men så finmalte at de ikke synker fortere enn andre pulvere.
 */
const pulversynk = (id: string, tetthet: number, metall: boolean) => { const f = 1.2 / Math.max(0.05, (KORNTETTHET[id] ?? tetthet) - 1); return Math.min(6, metall ? f : Math.max(1, f)); };

/** Celler og andre korn som faller fra hverandre til en grøt når de blir våte. */
const OPPSLEMMES = new Set(['gjaer']);
/** Hvor kraftig boblene rører om: gasstrømmen i mL/s per cm² væskeoverflate (= cm/s), 0..0,6. */
const boblerore = (m: Mixture, flate: number) => Math.min(0.6, m.rt.bobler / Math.max(0.5, flate));

function svev(m: Mixture, x: Trinn): void {
  const vaatt = m.harPolar || m.Vo > 0;
  if (m.harPolar) for (const l of [...m.state.solids]) if (OPPSLEMMES.has(l.sub) && l.form !== 'bunnfall') {
    const dn = l.mol * (1 - Math.exp((-(0.1 + x.e.stir) * x.h) / 6)), i = m.db.info(l.sub), alt = l.mol - dn < 0.02 * l.mol || l.mol * i.M < 0.01;
    const n = alt ? l.mol : dn;
    l.area *= 1 - n / l.mol; l.mol -= n;
    if (alt) m.state.solids.splice(m.state.solids.indexOf(l), 1);
    m.leggFast({ sub: l.sub, mol: n, form: 'bunnfall', area: flate(i, 'bunnfall', n * i.M), susp: 1 });
    m.rt.stille = false;
  }
  for (const l of m.state.solids) {
    if (l.paa) { l.susp = 0; continue; }
    if (!vaatt) { l.susp = 0; continue; }
    // Lette partikler (gjærceller) synker saktere enn mineralkorn.
    // Synketida går som 1/d², så et finere bunnfall enn vanlig (kobber(I)oksid, svovel) blir hengende lenge.
    const st = m.db.info(l.sub).s, fin = l.form === 'bunnfall' ? ((st.flate?.bunnfall ?? 1e4) / 1e4) ** 2 : 1;
    // Tynne flak og små krystaller har mye flate for vekten sin og daler sakte.
    const lett = l.form === 'krystaller' && l.mol > 0 ? Math.max(0.3, l.area / (l.mol * m.db.info(l.sub).M) / 60) : 1;
    const t = (SYNK[l.form] ?? 0.5) * fin * lett ** 2 * (l.form === 'pulver' ? pulversynk(l.sub, st.tetthet ?? 2.2, !!st.metallisk) : Math.max(1, 0.3 / Math.max(0.05, (st.tetthet ?? 2.2) - 1))), stir = x.e.stir + Math.max(Math.min(0.4, m.rt.bobler / 40), boblerore(m, x.e.surface));
    const mal = l.form === 'bunnfall' ? Math.min(1, 2.5 * stir) : l.form === 'pulver' ? Math.min(0.95, 1.6 * stir) : l.form === 'krystaller' ? Math.min(0.7, stir * stir * Math.max(1, lett)) : 0;
    const k = mal > l.susp ? 1.5 * Math.max(stir, 0.1) : 1 / t;
    l.susp += (mal - l.susp) * (1 - Math.exp(-k * x.h));
    if (l.susp < 1e-3) l.susp = 0;
    else if (Math.abs(mal - l.susp) > 0.02) m.rt.stille = false;
  }
}

function etterarbeid(m: Mixture, dt: number): void {
  const rt = m.rt, s = m.state;
  const ned = (v: number, t: number) => { const q = v * Math.exp(-dt / t); return q < 1e-4 ? 0 : q; };
  // Nye verdier settes hvert deltrinn mens prosessen går; her dør de ut.
  if (rt.flamme) { rt.flamme.styrke = ned(rt.flamme.styrke, 0.35); if (rt.flamme.styrke < 0.06) rt.flamme = null; }
  if (rt.glimt) { rt.glimt.styrke = ned(rt.glimt.styrke, 0.25); if (rt.glimt.styrke < 0.02) rt.glimt = null; }
  rt.gnister = ned(rt.gnister, 0.2);
  rt.roeyk.rate = ned(rt.roeyk.rate, 0.8);
  for (const k in rt.Tglod) { rt.Tglod[k] = s.T + (rt.Tglod[k] - s.T) * Math.exp(-dt / 0.5); if (rt.Tglod[k] < s.T + 20) delete rt.Tglod[k]; }
  luktHendelse(m);
  if (m.harPolar) { kompleksHendelser(m); fargeHendelse(m, dt); }
}

/**
 * Stoffer som lyser i UV-lys. Kinin i tonic sender ut blått lys ved 450 nm, og det synes fra noen få mg/L i sur løsning. Fluorescein
 * lyser grønt (515 nm) ved enda lavere konsentrasjon. Dagslys (lys ≈ 0,3) er ikke nok; det må en UV-lampe til.
 */
const FLUORESENS: { art: string; c: number; tekst: string }[] = [
  { art: 'kininH+', c: 3e-6, tekst: 'Løsningen lyser blått i UV-lyset.' },
  { art: 'kininH2+2', c: 3e-6, tekst: 'Løsningen lyser blått i UV-lyset.' },
  { art: 'fluorescein-2', c: 1e-7, tekst: 'Løsningen lyser sterkt grønt i UV-lyset.' },
  { art: 'fluorescein-', c: 1e-7, tekst: 'Løsningen lyser grønt i UV-lyset.' },
];

function fluorescens(m: Mixture, lys: number): void {
  if (lys < 0.6 || m.Vp < MINSTE_VAESKE) return;
  for (const f of FLUORESENS) {
    if (m.conc('aq:' + f.art) < f.c) continue;
    const id = 'fluorescens:' + f.art;
    if (erAktiv(m.rt, id)) { m.rt.meld({ t: 0, kind: 'fargeendring', id, tekst: '' }, 1); return; }
    m.rt.meld({
      t: m.rt.t, kind: 'fargeendring', id, navn: 'Fluorescens', type: ['luminescens'], tekst: f.tekst,
      forklaring: 'Stoffet tar opp ultrafiolett lys og sender det ut igjen med lengre bølgelengde, som synlig lys.',
    }, 1, 0);
    return;
  }
}

/** Gasser med tydelig lukt: partialtrykk (bar) der ingen er i tvil, og hvordan det lukter. Luktterskelen er lavere for alle. */
const LUKT: Record<SubstanceId, [number, string]> = {
  NH3: [1e-4, 'Det lukter stikkende av ammoniakk.'], SO2: [1e-5, 'Det lukter stikkende av svoveldioksid.'], H2S: [2e-6, 'Det lukter råtne egg av hydrogensulfid.'],
  Cl2: [1e-5, 'Det lukter klor, som i en svømmehall, men sterkere.'], HCl: [5e-5, 'Det lukter stikkende av hydrogenklorid.'], NO2: [1e-5, 'Det lukter stikkende av nitrogendioksid.'],
  Br2: [1e-5, 'Det lukter stikkende av brom.'],
  metylamin: [1e-5, 'Det lukter sterkt av fisk og ammoniakk.'], etylamin: [1e-5, 'Det lukter av fisk og ammoniakk.'], dietylamin: [1e-5, 'Det lukter av fisk og ammoniakk.'], trietylamin: [1e-5, 'Det lukter kraftig av gammel fisk.'],
  // Organiske lukter. Tallet er luktgrensa i bar, regnet av vanlige luktterskler i ppm (1 ppm = 10⁻⁶ bar): smørsyre og de andre
  // korte syrene kjennes i noen få ppb, aldehyder i titalls ppb, estere og ketoner i noen ppm, sprit først i hundre ppm.
  etansyre: [1e-6, 'Det lukter surt av eddik.'], metansyre: [2e-5, 'Det lukter stikkende surt av maursyre.'],
  propansyre: [3e-8, 'Det lukter surt og harskt.'], butansyre: [1e-8, 'Det lukter kvalmende av harskt smør og svette.'],
  pentansyre: [1e-8, 'Det lukter kvalmende av svette og gammel ost.'],
  etanal: [7e-8, 'Det lukter stikkende og søtlig av etanal.'], propanal: [1e-7, 'Det lukter stikkende av propanal.'],
  propanon: [5e-5, 'Det lukter søtt av aceton.'], butanon: [5e-6, 'Det lukter søtt av løsemiddel.'],
  etyletanoat: [5e-6, 'Det lukter søtt av pærer og neglelakkfjerner.'], metylbutanoat: [5e-7, 'Det lukter av ananas.'], etylbutanoat: [5e-7, 'Det lukter av ananas.'],
  pentyletanoat: [5e-7, 'Det lukter av banan.'], '3-metylbutyletanoat': [5e-7, 'Det lukter av banan og pære.'], metylsalisylat: [2e-7, 'Det lukter av vintergrønn og muskelsalve.'],
  etanol: [1e-4, 'Det lukter sprit.'], metanol: [1e-4, 'Det lukter svakt av sprit.'], dietyleter: [1e-5, 'Det lukter søtt og bedøvende av eter.'],
};
/** Lukter som er stoffets kjennetegn: de meldes også når man nettopp har helt stoffet i glasset. */
const KJENNETEGN = new Set<SubstanceId>([
  'etansyre', 'metansyre', 'propansyre', 'butansyre', 'pentansyre', 'etanal', 'propanal', 'propanon', 'butanon',
  'etyletanoat', 'metylbutanoat', 'etylbutanoat', 'pentyletanoat', '3-metylbutyletanoat', 'metylsalisylat', 'dietyleter',
]);
function luktHendelse(m: Mixture): void {
  const rt = m.rt, s = m.state;
  if (rt.apning <= 0) return;
  let bar = 0;
  for (const k in LUKT) {
    const n = s.gas[k];
    if (!n) { if (rt.lukter.size) rt.lukter.delete(k); continue; }
    bar ||= (Rbar * s.T) / Math.max(m.gassvolum, 0.1); // nesa trekker inn minst en desiliter luft, så et par nanomol i et rør merkes ikke
    const p = n * bar;
    if (rt.lukter.has(k)) { if (p < 0.1 * LUKT[k][0]) rt.lukter.delete(k); continue; }
    if (p < LUKT[k][0]) continue;
    rt.lukter.add(k);
    // Reaksjonen kan alt ha fortalt om lukten.
    if (rt.t - rt.sistLukt > 8 && rt.meld({ t: rt.t, kind: 'lukt', id: 'lukt:' + k, tekst: LUKT[k][1] }, 1)) rt.sistLukt = rt.t;
  }
}

/** Største endring i ε når komponentene går sammen. Null for ionepar med samme farge som ionet. */
const skifter = new WeakMap<System, Float64Array>();
function fargeskifte(m: Mixture, j: number): number {
  const { sys } = m.losning();
  let t = skifter.get(sys);
  if (!t) skifter.set(sys, (t = new Float64Array(sys.ns).fill(-1)));
  if (t[j] < 0) {
    const sp = m.db.spes.get(sys.species[j])!;
    let mx = 0;
    for (let q = 0; q < (sp.eps?.length ?? 0); q++) { let d = sp.eps![q]; for (const c in sp.stoich) d -= Math.max(0, sp.stoich[c]) * (m.db.spes.get(c)!.eps?.[q] ?? 0); mx = Math.max(mx, Math.abs(d)); }
    t[j] = mx;
  }
  return t[j];
}

/** Antall ulike komponenter i komplekset (utenom H⁺), og hvor mange mol av det som høyst kan finnes. */
function knappest(m: Mixture, sp: SpeciesInfo): [number, number] {
  let n = 0, k = Infinity;
  for (const c in sp.stoich) if (c !== 'H+' && sp.stoich[c] > 0) { n++; k = Math.min(k, (m.state.aq[c] ?? 0) / sp.stoich[c]); }
  return [n, k];
}

/** Kompleksene i en løsning som helles i et tomt glass er ikke dannet der. */
export function kjentLosning(m: Mixture): void {
  const { sys, L } = m.losning();
  // Lukten av det man nettopp helte fra flasken er heller ikke en nyhet, med mindre den er kjennetegnet på stoffet (aminene).
  for (let j = 0; j < sys.ns; j++) { const q = m.db.spes.get(sys.species[j])!.gass; if (q && LUKT[q] && !q.endsWith('amin') && !KJENNETEGN.has(q) && L.n[j] / L.V > 1e-3) m.rt.lukter.add(q); }
  if ((m.state.aq['Cl-'] ?? 0) / L.V > 3) m.rt.lukter.add('HCl');
  for (let j = sys.nc; j < sys.ns; j++) { const sp = m.db.spes.get(sys.species[j])!; if (sp.eps && L.n[j] > 0.04 * knappest(m, sp)[1]) m.rt.andel.set(sp.id, 1); }
}

/** Nye komplekser og andre sekundære arter med egen farge. */
const kompleksforklaring = (sp: SpeciesInfo): string => sp.stoich.stivelse || sp.stoich.dekstrin ? `Jodet legger seg inne i spiralene i ${sp.stoich.stivelse ? 'stivelsen' : 'dekstrinet'}. Der absorberer det mye mer av det synlige lyset.`
  : sp.stoich.I2 ? 'Jodmolekylet binder seg til jodidionet. Det nye ionet absorberer mer av det synlige lyset enn jodet gjør alene.'
    : Object.keys(sp.stoich).some((c) => /^(?!H\+)[A-Z][A-Za-z]?\+/.test(c)) ? 'Ligander binder seg til metallionet og endrer hvilket lys det absorberer.' : 'Partiklene binder seg sammen og absorberer da et annet lys enn hver for seg.';

function kompleksHendelser(m: Mixture): void {
  const { sys, L } = m.losning(), rt = m.rt, cm = synsvei(L.V);
  if (L.V < MINSTE_VAESKE) return;
  let ny: { sp: SpeciesInfo; n: number } | null = null, mest = 0;
  const alle: SpeciesInfo[] = [], andeler: number[] = [], nye: [SpeciesInfo, number][] = [];
  for (let j = sys.nc; j < sys.ns; j++) {
    const sp = m.db.spes.get(sys.species[j])!;
    if (!sp.eps) continue;
    const [n, knapp] = knappest(m, sp);
    if (n < 2) continue;
    const syn = (fargeskifte(m, j) * L.n[j] * cm) / L.V, a = syn > 0.1 && knapp > 1e-12 ? L.n[j] / knapp : 0;
    if (syn > 0.1 && (rt.andel.get(sp.id) ?? 0) < 0.04) nye.push([sp, L.n[j] / L.V]);
    if (a > 0.08 && (rt.andel.get(sp.id) ?? 0) < 0.04) {
      // Bånd som så vidt når inn i det synlige (BiCl₄⁻), gir ingen farge øyet merker. Blir det mer av komplekset, meldes det da.
      if (!fargeSees(sp.eps.map((e) => (e * L.n[j]) / L.V), cm)) continue;
      alle.push(sp); andeler.push(a); if (syn > mest) { mest = syn; ny = { sp, n: L.n[j] }; }
    } else if (a < 0.02) rt.andel.set(sp.id, a);
  }
  if (!ny) return;
  // I en løsning som er mørk fra før, er det noe annet som gir fargen (klorojern(III) ved siden av rødt tiocyanatojern(III)).
  // Alle de nye kompleksene trekkes fra under ett, for Fe(SCN)₂⁺ er like rødt som FeSCN²⁺.
  const A = absorbans(m, 'polar'), med = transmittedRGB(A, cm), foer = transmittedRGB(A.map((v, k) => Math.max(0, v - nye.reduce((s, [q, c]) => s + q.eps![k] * c, 0))), cm);
  if (!med.some((v, k) => v < GJENNOM * foer[k] && foer[k] > 0.05)) return;
  alle.forEach((q, i) => rt.andel.set(q.id, andeler[i]));
  // Bare det mest synlige meldes; trinnvise mellomformer følger med.
  // Et kompleks med andre bestanddeler (stivelse med jod, der trijodid dannes samtidig) får sin egen melding i neste steg.
  for (const q of alle) if (Object.keys(q.stoich).some((c) => c !== 'H+' && !ny!.sp.stoich[c])) rt.andel.delete(q.id);
  const { sp, n } = ny, st: Record<Ref, number> = { ['aq:' + sp.id]: 1 };
  for (const c in sp.stoich) st['aq:' + c] = -sp.stoich[c];
  if (sp.h2o) st.H2O = -sp.h2o;
  // Ammoniumkomponenten er ammoniakk i løsningen der ammin-komplekser finnes.
  if (st['aq:NH4+'] && st['aq:H+'] && st['aq:NH4+'] === -st['aq:H+']) { st['aq:NH3'] = st['aq:NH4+']; delete st['aq:NH4+']; delete st['aq:H+']; }
  rt.meld({ t: rt.t, kind: 'reaksjon', id: 'kompleks:' + sp.id, navn: stor(sp.navn), type: ['kompleks'], tekst: `Det dannes ${artsnavn(sp.navn)}, som gir farge.`, ligning: lagLigning(st, { basisk: (m.pH ?? 7) > 8, pil: '⇌' }), forklaring: kompleksforklaring(sp) }, n, 0);
}

function fargeHendelse(m: Mixture, dt: number): void {
  // Så lenge bunnfall svever i væsken, ser man bare et tynt lag av løsningen foran det. Fargeskiftet meldes når det er tydelig også der.
  let grums = karbonstov(m); for (const l of m.state.solids) if (l.susp > 0 && (!l.smeltet || l.form === 'bunnfall')) grums += l.area * l.susp;
  if (m.Vp < MINSTE_VAESKE) return;
  // Melk, såpe og lateks er grumsete uten at noe er felt ut: kolloidene ligger i løsningen. Uten dette ville farget melk blitt meldt som en klar, mørk løsning.
  for (const k in m.state.aq) { const q = m.db.comp.get(k)?.kolloid; if (q && m.state.aq[k] > 0) grums += (q.spredning * m.state.aq[k] * (m.Vp + m.Vo) * 1000) / (0.15 * m.Vp); }
  const f = m.rt.farge, vei = synsvei(m.Vp), grumset = 0.15 * grums > (m.Vp + m.Vo) * 1000;
  let turb = 0, spredfarge: RGB = [1, 1, 1];
  if (grumset) {
    if (f.A && m.rt.t - f.sett < 0.5) return; // spredningen koster, så den regnes ut to ganger i sekundet
    const sp = spredning(m); turb = sp.turb; spredfarge = sp.farge;
    if (f.A) {
      f.sett = m.rt.t;
      // Fargen på bunnfallet teller med i det man ser. Den som har holdt seg i tre sekunder, er den et skifte regnes fra.
      const naa = grumsefarge(absorbans(m, 'polar'), turb, spredfarge);
      if (naa !== f.naa) { f.naa = naa; f.naaFra = m.rt.t; } else if (m.rt.t - f.naaFra! > 3) f.rolig = naa;
      const a = grumsergb(f.A, turb, spredfarge), b = grumsergb(absorbans(m, 'polar'), turb, spredfarge);
      let d = 0; for (let k = 0; k < 3; k++) d += (Math.cbrt(a[k]) - Math.cbrt(b[k])) ** 2;
      if (d < 0.16 ** 2) return;
    }
  }
  // I grums ser man fargen gjennom et tynt lag foran partiklene, så melk er hvit og farget melk lys rosa.
  const navnet = (a: ArrayLike<number>): string => (grumset ? grumsefarge(a, turb, spredfarge) : vaeskefarge(a, vei));
  // I et helt mørkt glass er det et tynnere lag som viser forskjellen.
  const A = absorbans(m, 'polar'), sett = (a: Float64Array): RGB[] => [transmittedRGB(a, vei), transmittedRGB(a, 0.12 * vei)], c = sett(A);
  const avst = (a: RGB[], b: RGB[]) => { let mest = 0; for (let i = 0; i < 2; i++) { let d = 0; for (let k = 0; k < 3; k++) d += (Math.cbrt(a[i][k]) - Math.cbrt(b[i][k])) ** 2; mest = Math.max(mest, d); } return Math.sqrt(mest); };
  if (!f.siste || !f.A) { f.siste = c; f.ny = c; f.A = A; f.navn = navnet(A); f.vei = vei; return; }
  // Et tynnere lag er lysere uten at løsningen har skiftet farge. Helles noe ut, sammenlignes det med den gamle fargen sett gjennom like mye væske.
  if (Math.abs(vei / f.vei - 1) > 0.02) { f.siste = sett(f.A); f.navn = navnet(f.A); f.vei = vei; }
  if (avst(c, f.ny!) > 0.03) { f.ny = c; f.stabil = 0; m.rt.stille = false; } else f.stabil += dt;
  // Jevne, langsomme endringer blir aldri stabile; da holder det at forskjellen er tydelig.
  if (avst(f.ny!, f.siste) > (f.stabil >= 0.4 ? 0.16 : 0.25) && (f.stabil >= 0.4 || m.rt.t - f.meldt > 2)) {
    const fra = (m.rt.t - f.sett < 5 && f.rolig) || f.navn, til = grumset ? navnet(A) : nyFarge(fra, f.A, A, vei);
    f.meldt = m.rt.t; if (fra === til) return; // sammenlign fortsatt med fargen ved forrige melding, så en jevn overgang ikke går ubemerket
    f.siste = f.ny; f.A = A; f.navn = til;
    // Rundt et omslagspunkt eller i en svingende reaksjon går fargen fram og tilbake. Etter tre ganger er ikke det noe nytt.
    const k = fra + '|' + til, q = m.rt.skift.get(k) ?? { n: 0, nytt: -9 };
    if (m.rt.nytt - q.nytt >= 1) { q.n = 0; q.nytt = m.rt.nytt; }
    m.rt.skift.set(k, q);
    if (++q.n <= 3) m.rt.ventende.push({ t: m.rt.t, kind: 'fargeendring', id: 'farge:' + til, tekst: `Løsningen skifter farge fra ${fra} til ${til}.` });
  }
}

