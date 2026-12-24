/**
 * Galvaniske celler og elektrolyse. Hver elektrode får en strøm–spenningskurve satt sammen av alle halvreaksjonene som er mulige:
 * terskel = Nernst-potensial ± overpotensial, eksponentiell økning over terskelen og et tak satt av diffusjonen fram til elektroden.
 * Kretsen løses så med strømmen som ukjent. Da velger cella selv riktig reaksjon, også når flere går samtidig (fortynnet NaCl).
 */
import type { RedoxCouple, Ref, SubstanceId } from './types.ts';
import { flate, Mixture } from './mixture.ts';
import { konduktivitet } from './analyse.ts';
import { sjikt } from './korrosjon.ts';
import { nernst, passivering } from './redoxmotor.ts';
import { forkort, lagHalvreaksjon, lagLigning } from './ligning.ts';
import { hexToLinear } from './spectra.ts';
import { fargenavn } from './tekst.ts';
import type { ChemDb, StoffInfo } from './db.ts';
import type { System } from './solver.ts';

export const FARADAY = 96485.332;

export interface Elektrode {
  sub: SubstanceId;
  /** Neddykket flate, cm² (standard 10). */
  areal?: number;
  /** Mol igjen av selve elektroden. Uten verdi regnes den som stor nok. */
  mol?: number;
  /** Avsatt på elektroden, mol per stoff. Oppdateres av elektrolyse() og galvanisk(). */
  belegg?: Record<SubstanceId, number>;
}
export type ElektrodeInn = SubstanceId | Elektrode;

export interface Halvreaksjon {
  id: string;
  ligning: string;
  /** Andel av strømmen ved denne elektroden, 0–1 */
  andel: number;
  /** Nernst-potensial, V mot SHE */
  E: number;
}
export interface Celle {
  /** Spenning uten belastning, V. Alltid ≥ 0. */
  E: number;
  /** Samme uten oksidsjikt på Mg og Al (tabellverdien med Nernst). */
  Eteori: number;
  /** A */
  I: number;
  /** Klemmespenning over ytre motstand, V */
  U: number;
  /** Indre motstand brukt i beregningen, ohm */
  Ri: number;
  /** Hvilken elektrode som er minuspol (anode, oksidasjon). null når det ikke er noen spenning. */
  anode: 'A' | 'B' | null;
  /** Potensial for hver elektrode uten belastning, V mot SHE */
  EA: number;
  EB: number;
  halvreaksjoner: { anode: Halvreaksjon[]; katode: Halvreaksjon[] };
  total: string;
  merknad: string;
}
export interface CelleInn {
  mixA: Mixture; elektrodeA: ElektrodeInn; mixB: Mixture; elektrodeB: ElektrodeInn;
  /** Indre motstand, ohm. Uten verdi regnes den ut fra ledningsevnen. */
  Ri?: number;
  /** Ytre motstand, ohm. Standard er et voltmeter, 10 MΩ. */
  Ry?: number;
  saltbro?: boolean;
  /** cm mellom elektrodene i hvert kar */
  avstand?: number;
}
export interface ElektrodeEndring {
  /** Endring i elektrodens masse inkludert belegg, g */
  dm: number;
  /** Mol avsatt (+) eller løst opp (−) per stoff */
  fast: Record<SubstanceId, number>;
}
export interface ElektrolyseInn {
  mix: Mixture; anode: ElektrodeInn; katode: ElektrodeInn;
  /** Spenning fra strømforsyningen, V. Sammen med I er den et tak. */
  U?: number;
  /** Strøm, A. Sammen med U er den en strømgrense. */
  I?: number;
  /** s */
  dt: number;
  /** cm */
  avstand?: number;
  /** Motstand i ledninger og kontakter, ohm */
  Rledning?: number;
  stir?: number;
  /** true: gassen legges i gassrommet til blandingen i tillegg til at den returneres. */
  gassTilMix?: boolean;
}
export interface ElektrolyseSvar {
  U: number;
  I: number;
  /** Ladning i dette steget, C */
  Q: number;
  anode: Halvreaksjon[];
  katode: Halvreaksjon[];
  /** Mol gass som bobler opp fra hver elektrode i steget */
  gass: { anode: Record<SubstanceId, number>; katode: Record<SubstanceId, number> };
  /** mL/s ved 20 °C og 1 atm, til bobleeffekten */
  bobler: { anode: number; katode: number };
  endring: { anode: ElektrodeEndring; katode: ElektrodeEndring };
  /** pH helt inntil elektrodene (indikatorfarge). null uten vann. */
  pHAnode: number | null;
  pHKatode: number | null;
  total: string;
  beskrivelse: string;
  /** Satt når det ikke går merkbar strøm, med grunn. */
  hvorforIkke?: string;
}

// ------------------------------------------------------------------ elektrodene

/** Elektroder som ikke selv tar del i reaksjonen. */
const INERTE = new Set(['C', 'Pt', 'Au']);
/** Overpotensial for hydrogen- og oksygenutvikling ved ca. 10 mA/cm², V (Bard & Faulkner; CRC «Overvoltage»). */
const ETA_H2: Record<string, number> = { Pt: 0.05, Au: 0.3, C: 0.65, Cu: 0.45, Zn: 0.9, Fe: 0.35, Ag: 0.5, Ni: 0.35, Pb: 0.95, Sn: 0.9, Hg: 1.1, Al: 0.7, Mg: 0.6, Cd: 0.95 };
/**
 * Overpotensialet der oksygenutviklingen så vidt begynner. Sammen med B_O2 og J0_O2 gir det 0,69, 0,86 og 1,05 V på karbon ved 1, 10 og
 * 100 mA/cm². International Critical Tables 6, s. 339: grafitt 0,53, 0,90 og 1,09 V, blank platina 0,72, 0,85 og 1,28 V, nikkel 0,35, 0,52 og 0,73 V.
 */
const ETA_O2: Record<string, number> = { Pt: 0.55, Au: 0.65, C: 0.55, Ni: 0.2, Fe: 0.25, PbO2: 0.65, Pb: 0.65 };
/** Reaksjoner som er for trege i kolben, men som går på en elektrode. */
const ANODE_OK = new Set(['Cl2/Cl-', 'PbO2/Pb+2', 'MnO2/Mn+2', 'PbO2/PbSO4', 'PbSO4/Pb', 'AgCl/Ag']);
const KATODE_OK = new Set(['PbO2/PbSO4', 'PbSO4/Pb', 'AgCl/Ag']);
const ALDRI = new Set(['Cu+2/CuI', 'Cu+2/CuCl', 'Cu+2/Cu+', 'Cu+/Cu', 'S/S-2', 'CO2/C2O4-2', 'CO2/HCOO-', 'NO3-/NO2-', 'SO4-2/S2O3-2']);
/** Aluminium og magnesium er dekket av oksid. Målte cellespenninger blir derfor klart lavere enn tabellverdien. */
const oksid = (metall: string, m: Mixture) => (metall === 'Mg' ? 0.6 : metall === 'Al' ? (m.conc('aq:Cl-') > 0.05 || (m.pH ?? 7) > 12 ? 0.55 : 0.85) : 0);

/** Eksponentiell stigning over terskelen, V, og strømtetthet ved terskelen, A/cm². */
const B = 0.03, J0 = 0.02;
/** Hydrogenutvikling stiger langsommere med spenningen enn metallreaksjonene (Tafel-helling ca. 120 mV per dekade). */
const B_H2 = 0.055;
/** Oksygen er tregest av alle, og kommer sent i gang. */
const B_O2 = 0.08, J0_O2 = 2e-4;
/** Masseoverføring til elektroden, cm/s, uten omrøring. */
const KL = 2e-3;
const GASS_1BAR: Record<string, number> = { 'aq:O2': 1.26e-3, 'aq:Cl2': 0.06, 'g:H2': 1 };

interface Kandidat { c: RedoxCouple; E: number; terskel: number; Imaks: number; j: number; b: number; metall?: string; syre?: Syre }
interface Side { el: Elektrode; m: Mixture; A: number; red: Kandidat[]; oks: Kandidat[];
  /** Potensialet til redoksparet som finnes mest av i løsningen. En karbon- eller platinaelektrode innstiller seg på det. */ par?: { E: number; c: number } }

const norm = (e: ElektrodeInn): Elektrode => { const o = typeof e === 'string' ? { sub: e } : e; if (o.sub === 'grafitt') return { ...o, sub: 'C' }; return o; };
/** Stoffet som ligger ytterst og bestemmer overpotensialet. */
function overflate(el: Elektrode): string {
  let best = el.sub, n = 3e-8 * (el.areal ?? 10);
  for (const k in el.belegg ?? {}) if (el.belegg![k] > n && k !== 'I2' && k !== 'PbSO4' && k !== 'AgCl') { best = k; n = el.belegg![k]; }
  return best;
}
/** Mol av et fast stoff som er tilgjengelig på elektroden. Et tett lag av PbO₂ skjermer blyet under. */
const fastPaa = (el: Elektrode, id: string) => (el.sub === id && !((el.belegg?.PbO2 ?? 0) > 1e-7 * (el.areal ?? 10)) ? el.mol ?? 1e3 : 0) + (el.belegg?.[id] ?? 0);
/** Anodisering: aluminium uten klorid eller base får et tykkere oksidlag i stedet for å løse seg. E° fra ΔGf° (CRC). */
const ANODISERING: RedoxCouple = {
  id: 'Al2O3/Al', ox: { 's:Al2O3': 1, 'aq:H+': 6 }, red: { 's:Al': 2, H2O: 3 }, n: 6, E0: -1.505, kOx: 0, kRed: 1,
  ligning: lagHalvreaksjon({ 's:Al2O3': 1, 'aq:H+': 6 }, { 's:Al': 2, H2O: 3 }, 6),
};

/**
 * Konsentrasjonene i et redokspar der løsningen er laget av bare den ene formen. Nernst gir da ± uendelig, men i virkeligheten er det alltid
 * litt av den andre: jern(II) som luft har oksidert, jod i jodidløsninger, mangan(II) i permanganat. Anslag: 0,1 %, minst 1 µmol/L.
 * Klorid, bromid og vann oksideres ikke av lufta og får ikke noe spor av det oksiderte leddet.
 */
export function medSpor(c: RedoxCouple, conc: (r: Ref) => number): (r: Ref) => number {
  const minst = (d: Record<Ref, number>) => { let x = Infinity; for (const r in d) if (r !== 'H2O' && r !== 'aq:H+') x = Math.min(x, r.startsWith('s:') ? 1 : conc(r)); return x; };
  const o = minst(c.ox), r = minst(c.red), gulv = (x: number) => (x > 1e-7 ? Math.max(1e-6, 1e-3 * Math.min(x, 1)) : 0), gOx = c.E0 < 1 ? gulv(r) : 0, gRed = gulv(o);
  return (q) => (q.startsWith('aq:') ? Math.max(conc(q), q in c.ox ? gOx : gRed) : conc(q));
}

/** Ligger det et tungtløselig salt av metallet i løsningen (sølv i jodid)? Da er dette konsentrasjonen av det andre ionet i saltet, mol/L. */
export function motion(c: RedoxCouple, m: Mixture): number | undefined {
  const ion = Object.keys(c.ox)[0].slice(3), metall = c.id.slice(c.id.indexOf('/') + 1);
  for (const l of m.state.solids) {
    const st = l.sub !== metall ? m.db.info(l.sub).s.aq?.stoich : undefined, x = st?.[ion] ? Object.keys(st).find((k) => k !== ion && k !== 'H+') : undefined;
    if (x) return m.conc(`aq:${x}`);
  }
  return undefined;
}

/**
 * Potensialet til et metall og ionet dets. Er ionet bundet i komplekser (sinkat i lut, amminkomplekser), teller bare den frie andelen,
 * og den kan være langt under sporgrensen i `nernst`. Sink i 1 mol/L lut skal gi rundt −1,3 V. `gulv` er det minste av ionet som alltid er til stede, mol/L.
 */
export function metallpotensial(c: RedoxCouple, m: Mixture, gulv = 1e-7): number {
  const r = Object.keys(c.ox)[0] as Ref;
  if (motion(c, m) !== undefined) gulv = 1e-12; // saltet bestemmer hvor mye det er av ionet
  const n = m.mol(r) / m.Vp, x = (n > 1e-14 ? Math.min(1, m.conc(r) / n) : 1) * Math.max(n, gulv);
  return c.E0 + ((c.ox[r] * 8.314462618 * m.state.T) / (c.n * FARADAY)) * Math.log(Math.max(x, 1e-40));
}

/**
 * Vann tar opp elektroner mye tregere enn H⁺. I en løsning uten syre går det først ved potensialet som svarer til denne pH-en, uansett hva pH er (anslag for
 * stål, med samme oppbygning som i Nesic, Postlethwaite og Olsen, Corrosion 52 (1996) 280). Derfor kan sink felles ut av en nøytral løsning på jern.
 */
const VANN_PH = 10.2;
/** Strømmen (A) som diffusjonen av H⁺ og svake syrer kan holde oppe, og farten til vann i forhold til H⁺ ved det samme potensialet. */
export interface Syre { L: number; vann: number }
export const vannfart = (pH: number, helning: number, T: number): number => Math.exp(-helning * Math.LN10 * ((8.314462618 * T) / FARADAY) * Math.max(0, VANN_PH - pH));
/** Den delen av strømmen q (A) til hydrogen som blir igjen når syra ved flaten er brukt opp og resten må komme fra vann. */
export const hydrogendel = (q: number, s: Syre): number => (s.L + s.vann * q) / (s.L + q);

const givere = new WeakMap<System, [number, number][]>();
/** Ionene og molekylene som kan gi fra seg H⁺ (plassen i løsningen), og hvor mange. Et metallion teller bare når det er en syre selv, som Al³⁺ og Fe³⁺. */
function protongivere(sys: System): [number, number][] {
  let l = givere.get(sys);
  if (!l) {
    l = [];
    const familier = new Map<string, { i: number; metall: boolean; H: number; logK: number }[]>(), logK = new Map(sys.db.data.species.map((a) => [a.id, a.logK]));
    sys.species.forEach((id, i) => {
      const st = sys.db.spes.get(id)!.stoich, komp = Object.keys(st).filter((k) => k !== 'H+').sort(); if (!komp.length) return;
      const n = komp.map((k) => `${k}:${st[k]}`).join('|'), metall = komp[0] !== 'NH4+' && /^[A-Z][a-z]?(O\d?)?\+\d?$/.test(komp[0]);
      familier.set(n, [...(familier.get(n) ?? []), { i, metall, H: st['H+'] ?? 0, logK: logK.get(id) ?? 0 }]);
    });
    for (const f of familier.values()) {
      const pH = f[0].metall ? 6 : VANN_PH; let H = 0, maks = -Infinity;
      for (const a of f) { const x = a.logK - a.H * pH; if (x > maks) { maks = x; H = a.H; } }
      for (const a of f) if (a.H > H) l.push([a.i, a.H - H]);
    }
    givere.set(sys, l);
  }
  return l;
}
/** Syra som kan nå elektroden, mol/L, regnet om til en diffusjonskonstant på 1e-5 cm²/s. H⁺ går ni ganger så fort som de andre. */
export function syretilgang(m: Mixture): number {
  if (!m.harPolar) return 0;
  const { sys, L } = m.losning(); let c = 9.3 * L.n[0];
  for (const [i, n] of protongivere(sys)) c += n * L.n[i];
  return c / L.V;
}

/** Alle halvreaksjoner som er mulige på elektroden, med terskelpotensial og høyeste strøm. */
function side(inn: ElektrodeInn, m: Mixture, stir: number, dt: number, pHa: number | null, pHk: number | null, lader = false): Side {
  const el = norm(inn), A = el.areal ?? 10, V = m.Vp, T = m.state.T, red: Kandidat[] = [], oks: Kandidat[] = [];
  const s: Side = { el, m, A, red, oks };
  if (V < 1e-6) return s;
  const pH = m.pH ?? 7, flate = overflate(el), k = KL * (1 + 5 * stir) * A;
  const fast = (id: string) => fastPaa(el, id) || (el.sub === 'C' || el.sub === 'Pt' ? 0.05 * Math.min(m.mol('s:' + id), 0.02) : 0);
  /** Høyeste strøm (A) som forrådet av reaktantene tillater. */
  const tak = (d: Record<Ref, number>, n: number) => {
    let I = Infinity;
    for (const r in d) {
      if (r === 'H2O' || r === 'aq:H+') continue;
      const id = r.slice(r.indexOf(':') + 1), per = (n * FARADAY) / d[r];
      if (r.startsWith('s:')) { const mol = fast(id) || (lader && id === 'Pb' && el.sub === 'Pb' ? 1e-7 * A * Math.min(dt, 1) : 0); // under ladning vokser PbO₂-laget langsomt innover
        I = Math.min(I, mol >= 1e3 ? Infinity : (per * mol * 0.5) / Math.max(dt, 0.02)); }
      else if (r.startsWith('g:')) I = Math.min(I, m.mol(r) > 1e-7 ? 5e-3 * A * Math.min(1, m.conc(r)) : 0);
      else { const mol = m.mol(r); I = Math.min(I, (per * k * mol) / V / 1000, (per * mol * 0.5) / Math.max(dt, 1e-3)); }
    }
    return I;
  };
  const sulfat = m.conc('aq:SO4-2') > 0.02 || m.mol('aq:SO4-2') / V > 0.1, passivAl = el.sub === 'Al' && passivering('Al', { c: (r) => m.conc(r), n: (r) => m.mol(r), V, pH }) < 0.3;
  for (const c of passivAl ? [...m.db.couples, ANODISERING] : m.db.couples) {
    if (ALDRI.has(c.id) || (sulfat && c.id === 'PbO2/Pb+2')) continue;
    const vann = c.id === 'O2/H2O', hyd = c.id === 'H+/H2', fr = Object.keys(c.red).find((r) => r.startsWith('s:'))?.slice(2);
    const metallpar = !!fr && Object.keys(c.ox).length === 1 && Object.keys(c.red).length === 1 && Object.keys(c.ox)[0].startsWith('aq:');
    if (c.pH && (pH < c.pH[0] || pH > c.pH[1])) continue;
    const eta = c.eta ?? 0.02, konk = vann || hyd || metallpar ? (r: Ref) => m.conc(r) : medSpor(c, (r) => m.conc(r));
    if (!vann && !hyd && !metallpar && (c.kOx > 0 || KATODE_OK.has(c.id))) {
      let n = Infinity, finnes = 0; // n: det av leddene det er minst av
      for (const d of [c.ox, c.red]) { let x = 1; for (const r in d) if (r !== 'H2O' && r !== 'aq:H+') x = Math.min(x, r.startsWith('aq:') ? konk(r) : fast(r.slice(2)) > 1e-9 || !m.db.info(r.slice(2)).s.metallisk ? 1 : 0); n = Math.min(n, x); finnes = Math.max(finnes, tak(d, c.n) > 1e-9 ? 1 : 0); }
      if (finnes && n > 5e-7 && n > (s.par?.c ?? 0)) s.par = { E: nernst(c, konk, T, pH), c: n };
    }

    // Reduksjon
    if (hyd || metallpar || c.kOx > 0 || KATODE_OK.has(c.id)) {
      const I = hyd ? Infinity : tak(c.ox, c.n);
      if (I > 1e-9) {
        const E = hyd ? nernst(c, (r) => GASS_1BAR[r] ?? 1, T, pHk ?? pH) : metallpar ? metallpotensial(c, m) : nernst(c, konk, T, pH);
        red.push({ c, E, terskel: E - (hyd ? ETA_H2[flate] ?? 0.4 : vann ? 0.45 : metallpar && !INERTE.has(flate) && flate === fr ? 0 : eta), Imaks: I, j: J0, b: hyd ? B_H2 : B,
          ...(hyd && { syre: { L: (FARADAY * k * syretilgang(m)) / 1000, vann: vannfart(pHk ?? pH, 1 / B_H2, T) } }) });
      }
    }
    // Oksidasjon
    if (vann || hyd || metallpar || c.kRed >= 0.01 || ANODE_OK.has(c.id)) {
      let I = vann ? Infinity : tak(c.red, c.n), j = vann ? J0_O2 : J0, plus = eta;
      if (!(I > 1e-9)) continue;
      let E: number;
      if (vann) { E = nernst(c, (r) => GASS_1BAR[r] ?? 1, T, pHa === null ? pH : 0.35 * pH + 0.65 * pHa); plus = ETA_O2[flate] ?? 0.6; }
      else if (metallpar) {
        // Rent metall i en løsning uten egne ioner: litt av metallet løser seg alltid, mest for de uedle.
        const gulv = c.E0 < 0 ? 1e-3 : 1e-5;
        E = metallpotensial(c, m, gulv);
        plus = oksid(fr!, m);
        j *= Math.max(1e-6, fr === 'Al' ? 1 : passivering(fr!, { c: (r) => m.conc(r), n: (r) => m.mol(r), V, pH }) * (fr === 'Fe' && pH > 12 ? 1e-4 : 1));
        if (fr === 'Pb' && sulfat) continue; // går via PbSO₄
        if (fr === 'Al' && passivAl) { I = Math.min(I, 2e-4 * A); plus = oksid('Al', m); }
      } else {
        E = nernst(c, (r) => (c.id === 'Cl2/Cl-' && r === 'aq:Cl2' ? Math.max(m.conc(r), 0.06) : konk(r)), T, pH);
        if (hyd && el.sub !== 'Pt') continue;
        if (c === ANODISERING) { I = Math.min(I, 0.015 * A); plus = 0.85; }
        if (c.id === 'Cl2/Cl-') { const x = (m.mol('aq:Cl-') / V) ** 2; I *= 0.07 * (1 + (50 * x) / (x + 0.04)); } // under ca. 0,1 mol/L løser kloret seg uten å boble, og kloridet når fram bare ved diffusjon. Ellers rører boblene om. Anslag som gir 10–20 % klor i 0,01 mol/L
        // Tette salter stopper videre angrep når de dekker flata.
        if (c.id === 'PbSO4/Pb' || c.id === 'AgCl/Ag') { const dekk = (el.belegg?.[c.id === 'AgCl/Ag' ? 'AgCl' : 'PbSO4'] ?? 0) / A; I = Math.min(I, 0.05 * A * Math.exp(-dekk / (c.id === 'AgCl/Ag' ? 5e-6 : 2e-5))); plus = 0; }
      }
      oks.push({ c, E, terskel: E + plus, Imaks: I, j, b: vann ? B_O2 : B, metall: metallpar ? fr : undefined });
    }
  }
  return s;
}

const delstrom = (q: Kandidat, d: number, A: number) => { if (d <= 0) return 0; const i = A * q.j * Math.expm1(Math.min(d / q.b, 60)); return q.syre ? i * hydrogendel(i, q.syre) : q.Imaks === Infinity ? i : (i * q.Imaks) / (i + q.Imaks); };
/** Samlet reduksjonsstrøm og oksidasjonsstrøm ved potensialet E. */
const iRed = (s: Side, E: number) => { let i = 0; for (const q of s.red) i += delstrom(q, q.terskel - E, s.A); return i; };
const iOks = (s: Side, E: number) => { let i = 0; for (const q of s.oks) i += delstrom(q, E - q.terskel, s.A); return i; };

/** Potensialet der netto strøm inn i løsningen (oksidasjon − reduksjon) er I. */
function potensial(s: Side, I: number): number {
  let lo = -5, hi = 6;
  for (let k = 0; k < 44; k++) { const E = (lo + hi) / 2; if (iOks(s, E) - iRed(s, E) < I) lo = E; else hi = E; }
  return (lo + hi) / 2;
}
/**
 * Hvilepotensialet. Uten overlapp mellom reaksjonene bestemmer metallet selv, eller redoksparet i løsningen. En karbonelektrode uten noe
 * redokspar rundt seg har ikke noe bestemt potensial (`los`). Da gjelder bare grensene for hva den kan ta imot og avgi.
 */
function hvile(s: Side): { E: number; los?: boolean; kat: number; an: number } {
  let kat = -Infinity, an = Infinity;
  for (const q of s.red) kat = Math.max(kat, q.terskel);
  for (const q of s.oks) an = Math.min(an, q.terskel);
  const svar = (E: number, los = false) => ({ E, los, kat, an });
  if (kat >= an) return svar(potensial(s, 0));
  // Et metall som ikke angripes av noe, har potensialet til sitt eget par.
  const eget = s.oks.filter((q) => q.c.red['s:' + s.el.sub]).map((q) => q.terskel);
  if (eget.length) return svar(Math.min(...eget));
  if (s.par) return svar(s.par.E);
  return svar(kat === -Infinity ? (an === Infinity ? 0 : an) : kat, true);
}

function halv(s: Side, E: number, anode: boolean): { q: Kandidat; I: number }[] {
  const l = (anode ? s.oks : s.red).map((q) => ({ q, I: delstrom(q, anode ? E - q.terskel : q.terskel - E, s.A) })).filter((x) => x.I > 0);
  return l.sort((a, b) => b.I - a.I);
}

const HYD_BASISK = '2H₂O(l) + 2e⁻ → H₂(g) + 2OH⁻(aq)';
/** Halvreaksjonen slik den skrives i boka: vann og OH⁻ når løsningen ikke er sur, gasser som gass. */
function skriv(c: RedoxCouple, anode: boolean, pH: number): string {
  if (c.id === 'H+/H2' && !anode && pH > 4.5) return HYD_BASISK;
  if (c.id === 'O2/H2O' && anode && pH > 9) return '4OH⁻(aq) → O₂(g) + 2H₂O(l) + 4e⁻';
  if (c.id === 'O2/H2O' && anode) return '2H₂O(l) → O₂(g) + 4H⁺(aq) + 4e⁻';
  if (c.id === 'Cl2/Cl-' && anode) return '2Cl⁻(aq) → Cl₂(g) + 2e⁻';
  return lagHalvreaksjon(c.ox, c.red, c.n, anode);
}
const tilHalv = (l: { q: Kandidat; I: number }[], anode: boolean, pH: number): Halvreaksjon[] => {
  let sum = 0; for (const x of l) sum += x.I;
  return l.filter((x) => x.I > 0.02 * sum).map((x) => ({ id: x.q.c.id, ligning: skriv(x.q.c, anode, pH), andel: x.I / sum, E: x.q.E }));
};
/** Totalreaksjonen for de to viktigste halvreaksjonene. */
function totalreaksjon(ox: RedoxCouple | undefined, red: RedoxCouple | undefined, pH: number): string {
  if (!ox || !red) return '';
  const st: Record<Ref, number> = {}, legg = (d: Record<Ref, number>, f: number) => {
    for (const r in d) { const q = (r === 'aq:O2' && red.id === 'O2/H2O') || (r === 'aq:Cl2' && red.id === 'Cl2/Cl-') ? 'g:' + r.slice(3) : r; st[q] = (st[q] ?? 0) + d[r] * f; }
  };
  const metall = Object.keys(red.red).some((r) => r.startsWith('s:'));
  if (metall) { legg(red.red, -ox.n); legg(red.ox, ox.n); }
  legg(ox.ox, -red.n); legg(ox.red, red.n);
  if (!metall) { legg(red.red, -ox.n); legg(red.ox, ox.n); }
  for (const r in st) if (Math.abs(st[r]) < 1e-9) delete st[r];
  if (!Object.keys(st).length) return '';
  return lagLigning(forkort(st), { basisk: pH > 4.5 && (st['aq:H+'] ?? 0) < 0 });
}

/**
 * Ledningsevnen, S/cm. Destillert vann som har stått i lufta har ca. 1 µS/cm, og ren etanol har 1000 ganger mindre (CRC: 1,4 · 10⁻⁹ S/cm).
 * Etter hvert som vannet blir borte, følger grensen vannandelen.
 */
export function ledningsevne(m: Mixture, k = konduktivitet(m)): number {
  if (!m.harPolar) return 0;
  const { L, sys } = m.losning(); let n = L.nw; for (let i = 0; i < sys.ns; i++) n += L.n[i];
  return Math.max(k / 1000, 1e-9 + (1e-6 * L.nw) / Math.max(n, 1e-12));
}
/** Motstand i løsningen mellom to elektroder, ohm. */
const losningsmotstand = (m: Mixture, A: number, d: number) => d / (ledningsevne(m) * A);
/** Indre motstand i et vanlig voltmeter, ohm. En celle med større motstand enn dette gir ikke noe utslag. */
const VOLTMETER = 1e7;

// ------------------------------------------------------------------ galvanisk celle

interface Lost { celle: Celle; a: Side; b: Side; an: { q: Kandidat; I: number }[]; ka: { q: Kandidat; I: number }[] }

function losCelle(o: CelleInn, dt: number): Lost {
  const samme = o.mixA === o.mixB, a = side(o.elektrodeA, o.mixA, 0, dt, null, null), b = side(o.elektrodeB, o.mixB, 0, dt, null, null);
  const Ry = Math.max(o.Ry ?? VOLTMETER, 0), d = o.avstand ?? 4, lukket = (samme || o.saltbro === true) && a.A > 0 && b.A > 0 && o.mixA.harPolar && o.mixB.harPolar;
  const Ri = o.Ri ?? (samme ? losningsmotstand(o.mixA, Math.min(a.A, b.A), d) : losningsmotstand(o.mixA, a.A, d) + losningsmotstand(o.mixB, b.A, d) + 30);
  const ha = hvile(a), hb = hvile(b);
  // En elektrode uten redokspar følger den andre, helt til den kan avgi eller ta opp elektroner fra vannet eller noe annet i løsningen.
  const folg = (x: typeof ha, E: number) => (E > x.an ? x.an : E < x.kat ? x.kat : E);
  const EA = ha.los ? (hb.los ? (ha.kat > hb.an ? ha.kat : ha.an < hb.kat ? ha.an : 0) : folg(ha, hb.E)) : ha.E, EB = hb.los ? (ha.los ? folg(hb, EA) : folg(hb, ha.E)) : hb.E;
  const celle: Celle = { E: 0, Eteori: 0, I: 0, U: 0, Ri, anode: null, EA, EB, halvreaksjoner: { anode: [], katode: [] }, total: '', merknad: '' };
  const ut: Lost = { celle, a, b, an: [], ka: [] };
  if (!lukket) {
    celle.merknad = !o.mixA.harPolar || !o.mixB.harPolar ? 'Begge elektrodene må stå i en løsning som leder strøm.' : 'Kretsen er ikke sluttet. Halvcellene må kobles sammen med en saltbro, ellers kan ikke ionene vandre og voltmeteret viser 0 V.';
    return ut;
  }
  if (o.Ri === undefined && Ri > VOLTMETER) {
    const m = a.m.harPolar && ledningsevne(a.m) <= ledningsevne(b.m) ? a.m : b.m;
    celle.merknad = `Væsken leder ikke strøm, for det er nesten ingen ioner i den${m.state.water > 0 ? '' : ' og ikke noe vann'}. Da er ikke kretsen sluttet, og voltmeteret viser omtrent 0 V.`;
    return ut;
  }
  const E = Math.abs(EA - EB), anA = EA < EB, an = anA ? a : b, ka = anA ? b : a;
  celle.E = E;
  if (E < 5e-4) {
    celle.E = 0;
    celle.merknad = ha.los || hb.los ? `${ha.los && hb.los ? 'Det er ikke noe i løsningene' : `Det er ikke noe i løsningen rundt ${ha.los ? 'den første' : 'den andre'} elektroden`} som avgir eller tar opp elektroner av seg selv, så det blir ingen spenning. Hver halvcelle må ha et metall eller et redokspar.` : 'Halvcellene er like, så det er ingen spenning.';
    return ut;
  }
  celle.anode = anA ? 'A' : 'B';
  // Uten oksidsjikt og sidereaksjoner
  const korr = (s: Side) => { const q = s.oks.filter((x) => x.metall).sort((x, y) => x.terskel - y.terskel)[0]; return q ? (s === a ? EA : EB) - q.E : 0; };
  const kAn = korr(an), kKa = korr(ka);
  celle.Eteori = E + kAn - kKa;
  // Strømmen: E(katode) − E(anode) = I·(Ri + Ry)
  let lo = 0, hi = E / Math.max(Ri + Ry, 1e-3);
  for (let k = 0; k < 40; k++) { const I = (lo + hi) / 2; if (potensial(ka, -I) - potensial(an, I) > I * (Ri + Ry)) lo = I; else hi = I; }
  const I = (lo + hi) / 2;
  celle.I = I; celle.U = I * Ry;
  // Uten merkbar strøm viser vi reaksjonen som ville gått med en liten last.
  const vis = Math.max(I, 1e-5);
  ut.an = halv(an, potensial(an, vis), true); ut.ka = halv(ka, potensial(ka, -vis), false);
  const pa = an.m.pH ?? 7, pk = ka.m.pH ?? 7;
  celle.halvreaksjoner = { anode: tilHalv(ut.an, true, pa), katode: tilHalv(ut.ka, false, pk) };
  celle.total = totalreaksjon(ut.ka[0]?.q.c, ut.an[0]?.q.c, pk);
  const navn = (s: Side) => s.m.db.info(s.el.sub).s.navn, ion = Object.keys(an.oks.find((q) => q.metall === an.el.sub)?.c.ox ?? {}).find((r) => r.startsWith('aq:')) as Ref | undefined;
  // To like elektroder må skilles på løsningen de står i.
  const sted = an.el.sub !== ka.el.sub ? ['', ''] : ion && an.m.conc(ion) < ka.m.conc(ion) ? [' i den mest fortynnede løsningen', ' i den mest konsentrerte løsningen'] : [' i den ene halvcellen', ' i den andre halvcellen'];
  const pol = `${stor(navn(an))}${sted[0]} er minuspol (anode), der skjer oksidasjonen. ${stor(navn(ka))}${sted[1]} er plusspol (katode), der skjer reduksjonen.`;
  const bem: string[] = [pol];
  if (kAn > 0.1) bem.push(`Oksidsjiktet på ${navn(an)} gjør at spenningen blir lavere enn de ${celle.Eteori.toFixed(2).replace('.', ',')} V som E° gir.`);
  if (I > 1e-4 && celle.U < 0.8 * E) bem.push('Spenningen faller under belastning fordi cella har indre motstand.');
  for (const s of new Set([an, ka])) {
    const metall = s.oks.find((q) => q.metall === s.el.sub), edlere = metall && s.red.find((q) => q.c.id !== metall.c.id && Object.keys(q.c.red).some((r) => r.startsWith('s:')) && q.terskel > metall.terskel + 0.1 && q.Imaks > 1e-3);
    if (edlere && !samme) bem.push(`${stor(navn(s))} reagerer også direkte med ionene i løsningen, så strippen tæres selv uten strøm.`);
  }
  celle.merknad = bem.join(' ');
  return ut;
}

/** Spenning, strøm og halvreaksjoner for en galvanisk celle. Endrer ingenting. */
export function cellespenning(o: CelleInn): Celle { return losCelle(o, 1).celle; }

/** Lar cella levere strøm i dt sekunder: elektrodene og løsningene endres, og saltbroen tilfører K⁺ og NO₃⁻. */
export function galvanisk(o: CelleInn, dt: number): Celle & { gass: { anode: Record<string, number>; katode: Record<string, number> }; endring: { anode: ElektrodeEndring; katode: ElektrodeEndring } } {
  const { celle, a, b, an, ka } = losCelle(o, dt), gass = { anode: {}, katode: {} }, endring = { anode: ny(), katode: ny() };
  if (celle.I > 1e-9 && celle.anode) {
    const sA = celle.anode === 'A' ? a : b, sK = celle.anode === 'A' ? b : a;
    omsett(sA, an, celle.I * dt, true, gass.anode, endring.anode);
    omsett(sK, ka, celle.I * dt, false, gass.katode, endring.katode);
    if (sA.m !== sK.m) {
      const n = (celle.I * dt) / FARADAY;
      if (sA.m.db.comp.has('NO3-')) sA.m.state.aq['NO3-'] = (sA.m.state.aq['NO3-'] ?? 0) + n;
      if (sK.m.db.comp.has('K+')) sK.m.state.aq['K+'] = (sK.m.state.aq['K+'] ?? 0) + n;
    }
    sA.m.rt.stille = false; sK.m.rt.stille = false;
  }
  return { ...celle, gass, endring };
}

// ------------------------------------------------------------------ stoffomsetning

const ny = (): ElektrodeEndring => ({ dm: 0, fast: {} });
const stor = (s: string) => s[0].toUpperCase() + s.slice(1);

/** Faradays lov: fordeler ladningen Q (C) på halvreaksjonene og flytter stoff. */
function omsett(s: Side, l: { q: Kandidat; I: number }[], Q: number, anode: boolean, gass: Record<string, number>, e: ElektrodeEndring): number {
  let sum = 0; for (const x of l) sum += x.I;
  if (!(sum > 0)) return 0;
  const { m, el } = s, st = m.state;
  let dH = 0; // endring i H⁺ ved elektroden
  for (const { q, I } of l) {
    const n = (Q * I) / sum / FARADAY / q.c.n, ut = anode ? q.c.ox : q.c.red, inn = anode ? q.c.red : q.c.ox;
    for (const [d, f] of [[inn, -1], [ut, 1]] as const) for (const r in d) {
      const dn = d[r] * f * n;
      if (r === 'H2O') { st.water = Math.max(0, st.water + dn); continue; }
      const k = r.indexOf(':'), id = r.slice(k + 1), fase = r.slice(0, k);
      if (fase === 'g') { if (dn > 0) gass[id] = (gass[id] ?? 0) + dn; else st.gas[id] = Math.max(0, (st.gas[id] ?? 0) + dn); continue; }
      if (fase === 's') { fastEndring(s, id, dn, e); continue; }
      let til = dn;
      if (dn > 0 && (id === 'O2' || id === 'Cl2') && anode) {
        // Det meste bobler av. Klor er såpass løselig at en del blir i løsningen til den er mettet.
        const mett = GASS_1BAR['aq:' + id] * m.Vp, rom = Math.max(0, mett - m.conc('aq:' + id) * m.Vp);
        til = Math.min(rom * 0.5, dn * (id === 'Cl2' ? 0.5 : 0.04) * Math.min(1, rom / mett));
        gass[id] = (gass[id] ?? 0) + dn - til;
        if (id === 'Cl2') dH += til; // Cl₂ + H₂O → HClO + H⁺ + Cl⁻ gjør det surt helt inntil elektroden
      }
      const sp = m.db.spes.get(id)!;
      for (const c in sp.stoich) { st.aq[c] = (st.aq[c] ?? 0) + til * sp.stoich[c]; if (c !== 'H+' && st.aq[c] < 0) st.aq[c] = 0; }
      st.water += til * sp.h2o;
      if (id === 'H+') dH += til;
    }
  }
  if (el.belegg) for (const k in el.belegg) if (!(el.belegg[k] > 1e-14)) delete el.belegg[k];
  return dH;
}

function fastEndring(s: Side, id: string, dn: number, e: ElektrodeEndring): void {
  const { el, m } = s;
  e.fast[id] = (e.fast[id] ?? 0) + dn;
  if (dn > 0) { e.dm += dn * m.db.info(id).M; if (el.sub === id && el.mol !== undefined) el.mol += dn; else if (el.sub !== id) (el.belegg ??= {})[id] = (el.belegg[id] ?? 0) + dn; return; }
  let rest = -dn;
  const bel = el.belegg?.[id] ?? 0, tb = Math.min(bel, rest);
  if (tb > 0) { el.belegg![id] = bel - tb; rest -= tb; e.dm -= tb * m.db.info(id).M; }
  if (rest > 0 && el.sub === id) { if (el.mol !== undefined) el.mol = Math.max(0, el.mol - rest); e.dm -= rest * m.db.info(id).M; } else if (rest > 0) m.taFast(id, rest);
}

// ------------------------------------------------------------------ elektrolyse

/** Tykkelse på sjiktet ved elektroden der pH endrer seg, cm, og hvor fort det blandes inn, s. */
const SJIKT = 0.3, TAU = 90;

/** Et lite utsnitt av væsken inntil elektroden, med den pH-en som er der. Fargen av det gir indikatorsonen rundt elektroden. */
export function elektrodelag(m: Mixture, hvilken: 'anode' | 'katode'): Mixture | null {
  return sjikt(m, m.state.mem['el:' + hvilken] ?? 0);
}

function pHved(m: Mixture, hvilken: 'anode' | 'katode'): number | null {
  if (Math.abs(m.state.mem['el:' + hvilken] ?? 0) < 1e-8) return m.pH;
  return elektrodelag(m, hvilken)?.pH ?? null;
}

const hydroksider = new WeakMap<ChemDb, { i: StoffInfo; ion: string; z: number }[]>();
/** Hydroksidene som felles av OH⁻ alene: Mg(OH)₂, Al(OH)₃, Zn(OH)₂ … */
function hydroksidene(db: ChemDb): { i: StoffInfo; ion: string; z: number }[] {
  let l = hydroksider.get(db);
  if (!l) {
    l = [];
    for (const i of db.stoff.values()) {
      const st = i.s.aq?.stoich, k = st ? Object.keys(st) : [], ion = k.find((q) => q !== 'H+');
      if (i.likevekt && i.feller && /OH\)/.test(i.s.id) && k.length === 2 && ion && st!['H+'] < 0) l.push({ i, ion, z: -st!['H+'] });
    }
    hydroksider.set(db, l);
  }
  return l;
}

/**
 * Der det dannes hydrogen, blir løsningen basisk, og er det magnesium-, aluminium- eller sinkioner i den, felles hydroksidet rundt katoden.
 * `d` er endringen i H⁺ der, mol/L (negativ), og `V` volumet av den basiske delen, L. Gir tilbake H⁺ som ble frigjort, mol. Det felte er skjermet
 * mot den sure løsningen rundt anoden så lenge det ligger i det basiske området (`mem['skjerm:…']`).
 */
export function katodefelling(m: Mixture, pHlag: number, d: number, V: number, tau: number, dt: number): { ion: string; mol: number; H: number } | null {
  const pH = m.pH ?? 7, s = m.state;
  if (!(d < -1e-5) || pHlag < 3.5 || pHlag <= pH) return null;
  for (const { i, ion, z } of hydroksidene(m.db)) {
    const c = (s.aq[ion] ?? 0) / m.Vp;
    if (c < 1e-3) continue;
    const { sys, L } = m.losning(), f = sys.fastFase(i); if (!f) continue;
    const over = (sys.lnIAP(f, L) - m.db.lnKs(i, s.T)) / z + Math.LN10 * (pHlag - pH), id = i.s.id, mem = s.mem;
    if (over < (mem['skjerm:' + id] ? 0.05 : 0.5)) continue;
    const mol = Math.min((-d * V * (1 - Math.exp(-over))) / z, 0.3 * c * V) * (1 - Math.exp(-dt / tau));
    if (!(mol > 1e-13)) continue;
    m.leggFast({ sub: id, mol, form: 'bunnfall', area: flate(i, 'bunnfall', mol * i.M), susp: 1 });
    s.aq[ion] -= mol; s.aq['H+'] = (s.aq['H+'] ?? 0) + z * mol; s.water -= mol * (i.s.aq!.h2o ?? 0);
    mem['skjerm:' + id] = Math.min(m.mol('s:' + id), (mem['skjerm:' + id] ?? 0) + mol);
    const nokkel = 'katodefelling:' + id, g = mem['skjerm:' + id] * i.M;
    m.rt.felt.set('felling:' + id, m.mol('s:' + id));
    if (g / (m.Vp * 1000) > 1.5e-5 && m.rt.t - (m.rt.varslet.get(nokkel) ?? -1e9) > 600) {
      m.rt.varslet.set(nokkel, m.rt.t);
      m.rt.ventende.push({ t: m.rt.t, kind: 'felling', id: nokkel, navn: stor(i.s.navn), type: ['felling', 'elektrolyse'],
        tekst: `Rundt katoden blir væsken ${fargenavn(hexToLinear(i.s.kolloidfarge ?? i.s.farge)).navn} og grumset av ${i.s.navn}.`,
        forklaring: 'Når vann reduseres til hydrogen ved katoden, blir det igjen OH⁻ i løsningen. Der blir ioneproduktet stort nok til at hydroksidet felles.', mol: mem['skjerm:' + id] });
    }
    return { ion, mol, H: z * mol };
  }
  return null;
}
/** Det felte hydroksidet blandes langsomt ut i resten av løsningen. */
export function skjermAvtar(m: Mixture, f: number): void {
  const mem = m.state.mem;
  for (const k in mem) if (k.startsWith('skjerm:')) { mem[k] = Math.min(mem[k] * f, m.mol(`s:${k.slice(7)}` as Ref)); if (mem[k] < 1e-10) delete mem[k]; }
}

/** Hva man ser ved elektroden for hvert produkt. */
function synlig(c: RedoxCouple, anode: boolean, s: Side): string {
  const pH = s.m.pH ?? 7;
  if (c.id === 'H+/H2') return anode ? 'hydrogen oksideres' : `det bobler av hydrogen${pH > 3 && pH < 12.5 ? ', og løsningen blir basisk rundt elektroden' : ''}`;
  if (c.id === 'O2/H2O') return anode ? `det bobler av oksygen${pH > 2 && pH < 11 ? ', og løsningen blir sur rundt elektroden' : ''}` : 'løst oksygen reduseres';
  if (c.id === 'Cl2/Cl-' && anode) return 'det bobler av klor, som er gulgrønn, lukter stikkende og bleker lakmuspapir';
  if (c.id === 'Br2/Br-' && anode) return 'løsningen blir oransjebrun av brom';
  if (c.id === 'I2/I-' && anode) return 'løsningen blir gulbrun av jod';
  if (c.id === 'Fe+3/Fe+2') return anode ? 'jern(II) oksideres til gulbrunt jern(III)' : 'jern(III) reduseres til jern(II)';
  const f = Object.keys(anode ? c.ox : c.red).find((r) => r.startsWith('s:')), t = Object.keys(anode ? c.red : c.ox).find((r) => r.startsWith('s:'));
  if (c === ANODISERING) return 'oksidlaget på aluminiumet blir tykkere (anodisering)';
  if (f) return `det legger seg et belegg av ${s.m.db.info(f.slice(2)).s.navn} på elektroden`;
  if (t) return `${s.m.db.info(t.slice(2)).s.navn} løser seg opp, og elektroden blir tynnere`;
  return anode ? 'ioner i løsningen oksideres' : 'ioner i løsningen reduseres';
}

/** Ett tidssteg med elektrolyse. Endrer blandingen og elektrodene (når de er gitt som objekt). */
export function elektrolyse(o: ElektrolyseInn): ElektrolyseSvar {
  const { mix: m, dt } = o, mem = m.state.mem, stir = o.stir ?? 0;
  for (const k of ['el:anode', 'el:katode']) if (mem[k]) { mem[k] *= Math.exp((-dt * (1 + 40 * stir)) / TAU); if (Math.abs(mem[k]) < 1e-9) delete mem[k]; }
  skjermAvtar(m, Math.exp((-dt * (1 + 40 * stir)) / TAU));
  const a = side(o.anode, m, stir, dt, pHved(m, 'anode'), null, true), k = side(o.katode, m, stir, dt, null, pHved(m, 'katode'));
  const svar: ElektrolyseSvar = {
    U: 0, I: 0, Q: 0, anode: [], katode: [], gass: { anode: {}, katode: {} }, bobler: { anode: 0, katode: 0 }, endring: { anode: ny(), katode: ny() },
    pHAnode: null, pHKatode: null, total: '', beskrivelse: '',
  };
  const U = o.U ?? (o.I !== undefined ? 30 : 0);
  if (!m.harPolar || !a.oks.length || !k.red.length || !(U > 0 || o.I)) {
    svar.hvorforIkke = !m.harPolar ? 'Det er ingen løsning mellom elektrodene, så det går ingen strøm.' : 'Strømforsyningen er av.';
    svar.beskrivelse = svar.hvorforIkke; svar.pHAnode = svar.pHKatode = m.pH; svar.U = o.U ?? 0;
    return svar;
  }
  const R = losningsmotstand(m, Math.min(a.A, k.A), o.avstand ?? 4) + (o.Rledning ?? 0.3);
  const behov = (I: number) => potensial(a, I) - potensial(k, -I) + I * R;
  let I = 0;
  if (behov(1e-6) < U) {
    let lo = 1e-6, hi = U / R + 1e-6;
    for (let i = 0; i < 40; i++) { const x = (lo + hi) / 2; if (behov(x) < U) lo = x; else hi = x; }
    I = (lo + hi) / 2;
  }
  if (o.I !== undefined) I = Math.min(I, o.I);
  svar.I = I; svar.Q = I * dt; svar.U = o.I !== undefined && I > 0 ? Math.min(U, behov(I)) : U;
  const pH = m.pH ?? 7;
  if (I < 5e-5) {
    const Umin = behov(1e-4);
    svar.hvorforIkke = konduktivitet(m) < 0.05 ? 'Det går nesten ingen strøm, for løsningen inneholder svært få ioner. Tilsett en elektrolytt, for eksempel natriumsulfat.' : `Spenningen er for lav. Det trengs omtrent ${Umin.toFixed(1).replace('.', ',')} V før elektrolysen starter.`;
  }
  if (I > 0) {
    const la = halv(a, potensial(a, I), true), lk = halv(k, potensial(k, -I), false);
    svar.anode = tilHalv(la, true, pH); svar.katode = tilHalv(lk, false, pH);
    svar.total = totalreaksjon(lk[0]?.q.c, la[0]?.q.c, pH);
    const Vsjikt = (A: number) => (A * SJIKT) / 1000;
    const dA = omsett(a, la, svar.Q, true, svar.gass.anode, svar.endring.anode), dK = omsett(k, lk, svar.Q, false, svar.gass.katode, svar.endring.katode);
    // Sjiktet får bare en del av ionene; resten bæres bort av strømmen og boblene.
    mem['el:anode'] = Math.min(0.2, (mem['el:anode'] ?? 0) + (0.5 * dA) / Vsjikt(a.A));
    mem['el:katode'] = Math.max(-0.2, (mem['el:katode'] ?? 0) + (0.5 * dK) / Vsjikt(k.A));
    const felt = katodefelling(m, pHved(m, 'katode') ?? 7, mem['el:katode'], Vsjikt(k.A), 1, dt);
    if (felt) mem['el:katode'] = Math.min(0, mem['el:katode'] + felt.H / Vsjikt(k.A));
    m.state.T += (I * I * (R - (o.Rledning ?? 0.3)) * dt) / Math.max(m.cp(), 1);
    for (const [hv, g] of [['anode', svar.gass.anode], ['katode', svar.gass.katode]] as const) {
      let n = 0; for (const q in g) { n += g[q]; if (o.gassTilMix) m.state.gas[q] = (m.state.gas[q] ?? 0) + g[q]; }
      svar.bobler[hv] = dt > 0 ? (n * 24055) / dt : 0;
    }
    if (!svar.hvorforIkke) {
      const del = (l: { q: Kandidat; I: number }[], s: Side, an: boolean) => { let sum = 0; for (const x of l) sum += x.I; return l.filter((x) => x.I > 0.1 * sum).map((x) => synlig(x.q.c, an, s)).join(', og '); };
      svar.beskrivelse = `Ved katoden (−): ${del(lk, k, false)}. Ved anoden (+): ${del(la, a, true)}.`;
    }
    m.rt.stille = false;
  }
  svar.beskrivelse ||= svar.hvorforIkke ?? '';
  svar.pHAnode = pHved(m, 'anode'); svar.pHKatode = pHved(m, 'katode');
  return svar;
}

/** Masse (g) som avsettes etter Faradays lov. */
export const faradayMasse = (I: number, t: number, M: number, n: number) => (I * t * M) / (n * FARADAY);
