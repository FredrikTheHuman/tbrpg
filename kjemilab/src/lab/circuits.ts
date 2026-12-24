/**
 * Elektriske kretser: alt som er koblet sammen med ledninger, elektroder i løsninger og saltbroer, løst som ett nett.
 * Nettet løses i strom-nett.ts, komponentene er i strom-komponenter.ts, og hvor ting står i strom-geometri.ts.
 *
 * Hver elektrode regnes som summen av alle halvreaksjonene som er mulige på overflaten (Butler–Volmer med
 * diffusjonsgrense). Cellespenning, elektrolyseprodukter, spenningstap og korrosjon av et metall som står i en løsning
 * uten at det er koblet til noe, følger da av det samme regnestykket. chem/electro.ts gjør det samme for én celle med to
 * elektroder; her er nettet vilkårlig, så flere celler i serie, lyspærer og amperemetre virker. tests/lab-strom.test.ts
 * holder de to samstemte.
 */
import { component, substance } from '../chem/registry.ts';
import type { Mixture } from '../chem/mixture.ts';
import type { RedoxCouple, Ref } from '../chem/types.ts';
import { cellespenning, elektrodelag, katodefelling, ledningsevne, hydrogendel, medSpor, metallpotensial, motion, skjermAvtar, syretilgang, vannfart, type Celle, type Syre } from '../chem/electro.ts';
import { nernst, passivering } from '../chem/redoxmotor.ts';
import { molarMasse } from '../chem/formula.ts';
import { psatVann, Rbar } from '../chem/gases.ts';
import { COUPLES } from '../chem/data/redox.ts';
import { elektrodeMasse, elektrodeOmkrets, profilAv, rRand } from './catalog.ts';
import { LOS } from './catalog-strom.ts';
import { lagmotstand } from './eloksering.ts';
import { klem } from './geom.ts';
import { armgass, iArm } from './strom-gass.ts';
import { apningsmotstand, berorer, kontaktAv, kontaktpunkt, losningsmotstand, nedsenket, type Nedsenket } from './strom-geometri.ts';
import { forklar } from './strom-forklaring.ts';
import { binders, erKomponent, kompass, komponent, type Bruk, type Del } from './strom-komponenter.ts';
import { smelteI, smelteOmsett, smeltereaksjoner } from './strom-smelte.ts';
import { gaaFram, motstand, Nett, nettnokkel, type Dynamisk, type Gren, type Motstand } from './strom-nett.ts';
import type { LabObject, ObjId, Tube } from './types.ts';
import { KRETSTAKT, stor, type World } from './world.ts';

export { kontaktpunkt, krokbane } from './strom-geometri.ts';

type Beholder = LabObject & { mix: Mixture };
const F = 96485.332, R = 8.314462;

/** log10 av utvekslingsstrømtettheten for hydrogen, A/cm² i sur løsning. Tafel-helningen er 118 mV per dekade. */
const H2_I0: Record<string, number> = { Pt: -3, Ni: -5.2, Fe: -5.5, Ag: -6, Cu: -6.7, C: -7, Al: -8, Zn: -10.3, Mg: -11, Pb: -12 };
/** Det samme for oksygen. Gir omtrent 0,8 V overspenning på platina ved 1 mA/cm². */
const O2_I0: Record<string, number> = { Pt: -9.6, C: -10.5, Ni: -9 };
/**
 * Oksygenutvikling på karbon stiger langsommere med spenningen: 0,64, 0,80 og 0,96 V overspenning ved 1, 10 og 100 mA/cm².
 * International Critical Tables 6, s. 339 har 0,53, 0,90 og 1,09 V for grafitt. Derfor blir det klor av 1 M NaCl på karbon.
 */
const O2_KARBON = { i0: 1e-7, sa: 14.4 };
/**
 * Metaller som alltid har et oksidlag. Potensialet man måler (V mot SHE) er mye høyere enn E°, og strømmen er liten til
 * laget brytes ned av syre, base eller klorid. Verdiene følger den praktiske spenningsrekka for metaller i saltløsning.
 */
const FILM: Record<string, { E: number; Ebase: number; i: number }> = { Al: { E: -0.65, Ebase: -1.4, i: 1e-5 }, Mg: { E: -1.4, Ebase: -1.4, i: 5e-3 } };
/** Metaller som dekkes av et tett oksid i lut. Da løses de ikke som anode, og oksidet er en god katalysator for oksygen (log i0). */
const LUTFAST: Record<string, { pH: number; O2: number }> = { Ni: { pH: 10.5, O2: -6 }, Fe: { pH: 10.5, O2: -6 }, Cu: { pH: 12.3, O2: -7 } };
/** Eloksering: aluminium som anode i svovelsyre får et oksidlag som vokser med spenningen, ca. 7 mA/cm² ved 12 V og det dobbelte for hver 3. volt. */
/** Brunstein i et tørrelement. E° av ΔGf° (kJ/mol): MnO₂ −465,1 og MnO(OH) (manganitt) −557,7, CRC og USGS Bulletin 2131. */
const BRUNSTEIN: RedoxCouple = { id: 'MnO2/MnO(OH)', ox: { 's:MnO2': 1, 'aq:H+': 1 }, n: 1, red: { 's:MnO(OH)': 1 }, E0: 0.96, kOx: 1, kRed: 1, ligning: 'MnO₂(s) + H⁺(aq) + e⁻ → MnO(OH)(s)' } as RedoxCouple;
const ELOKSER: RedoxCouple = { id: 'Al2O3/Al', ox: { 's:Al2O3': 1, 'aq:H+': 6 }, n: 6, red: { 's:Al': 2, H2O: 3 }, E0: -1.494, kOx: 1, kRed: 1, ligning: 'Al₂O₃(s) + 6H⁺(aq) + 6e⁻ → 2Al(s) + 3H₂O(l)' } as RedoxCouple;
const DELTA = 0.04; // cm diffusjonslag uten omrøring
/** Naturlig konveksjon: løsningen ved elektroden blir lettere eller tyngre når ioner brukes opp, og strømmer langs flaten.
 *  Wilke-korrelasjonen for en loddrett flate gir δ ∝ c^(−1/4), ca. 0,012 cm for 0,5 mol/L og 2,5 cm høyde. */
const konveksjon = (c: number): number => Math.max(1, Math.pow(c / 0.004, 0.25));
/** Gass som bobler av elektroden, rører om i laget nærmest flaten. v er mL/s per cm². Vogt (Electrochim. Acta 28 (1983) 981): Sh = 0,93·Re^0,5·Sc^0,49 med 0,05 mm store bobler. */
const boblerorsle = (v: number): number => 213 * Math.sqrt(Math.max(0, v));
/** Hvor mye grensestrømmen øker når litt mer av strømmen går til gass (0,125 mL/s per A). Boblene demper da sin egen dannelse, og steget må ta hensyn til det for ikke å svinge. */
const bobledemping = (e: Elektrode, v: number): number => { const h = Math.hypot(e.kv ?? 1, boblerorsle(v / e.A)); return (Math.abs(e.I) * 213 ** 2 * 0.125) / (2 * e.A * h * h); };
/** Største strøm for det leddet i et redokspar som bare finnes som spor, A/cm². Nok til at paret holder på potensialet sitt når et voltmeter er koblet til. */
const SPORSTROM = 1e-6;

/** Parene som faktisk går på en elektrode. Nitrat, sulfat og organiske stoffer er for trege, og Cu⁺ disproporsjonerer. */
const AKTIVE = COUPLES.filter((c) => c.id !== 'H+/H2' && c.id !== 'O2/H2O' && c.id !== 'Al+3/Al' && c.id !== 'Mg+2/Mg' && (/^[A-Z][a-z]?\+\d?\/[A-Z][a-z]?$/.test(c.id) ||
  ['AgCl/Ag', 'PbSO4/Pb', 'PbO2/PbSO4', 'PbO2/Pb+2', 'Fe+3/Fe+2', 'Fe(CN)6-3/-4', 'Sn+4/Sn+2', 'VO2+/VO+2', 'VO+2/V+3', 'V+3/V+2', 'MnO4-/Mn+2', 'MnO4-/MnO2', 'MnO2/Mn+2', 'Cr+3/CrO4', 'Cl2/Cl-', 'Br2/Br-', 'I2/I-', 'ClO-/Cl-', 'H2O2/H2O', 'O2/H2O2'].includes(c.id)));
/** Disse går bare den ene veien på en elektrode. */
const BARE_REDUKSJON = new Set(['ClO-/Cl-', 'H2O2/H2O']), BARE_OKSIDASJON = new Set(['O2/H2O2']);
const METALLPAR = new Set(AKTIVE.filter((c) => /^[A-Z][a-z]?\+\d?\/[A-Z][a-z]?$/.test(c.id)));
const par = (id: string) => COUPLES.find((c) => c.id === id)!;
const H2 = par('H+/H2'), O2 = par('O2/H2O'), AL = par('Al+3/Al'), MG = par('Mg+2/Mg');

/** Én halvreaksjon på en elektrode. fa/fk er andelen av oksidasjon og reduksjon som er mulig, La/Lk største strøm. */
interface Ledd { c: RedoxCouple; E: number; i0: number; sa: number; sk: number; fa: number; fk: number; La: number; Lk: number; I: number;
  /** Satt når oksidasjonen har egen helning og utvekslingsstrøm (A), og først begynner over likevektspotensialet. */ egen?: { i0: number; sa: number };
  /** Reduksjonen begynner først under likevektspotensialet. */ terskel?: boolean;
  /** Hydrogen: syra som når fram til flaten. */ syre?: Syre;
  /** Den delen av oksygenet til reduksjonen som kommer rett fra gassen i røret, ikke fra løsningen. */ fraGass?: number;
  /** Strømmen i første deltrinn av tidssteget, og ladningen gjennom hele steget, C. */ I1: number; Q: number }
interface Elektrode {
  id: ObjId; o: LabObject; v: Beholder; node: string; sol: string; sub: string; A: number; R: number; ledd: Ledd[];
  /** −1 i venstre arm av et U-rør, +1 i høyre. */
  arm: number; I: number; E: number; E0: number;
  /** Armen gassen samles i på Hofmann-apparatet. */ ror?: 'H2mL' | 'O2mL';
  n?: Nedsenket;
  /** Elektroden står i et smeltet salt uten vann. */ smelte?: boolean;
  /** Egenkonveksjonen ved flaten, relativt til stille løsning. */ kv?: number;
}

const oks = (l: Ledd, E: number): number => (l.egen ? l.egen.i0 * l.fa * Math.max(0, Math.expm1(Math.min(80, l.egen.sa * (E - l.E)))) : l.i0 * l.fa * Math.exp(Math.min(80, l.sa * (E - l.E))));
const red = (l: Ledd, E: number): number => { const x = Math.min(80, -l.sk * (E - l.E)); return l.i0 * l.fk * (l.terskel ? Math.max(0, Math.expm1(x)) : Math.exp(x)); };
const strom = (l: Ledd, E: number): number => {
  const p = oks(l, E), q = red(l, E);
  return ((p - q) / (1 + p / l.La + q / l.Lk)) * (l.syre ? hydrogendel(q, l.syre) : 1);
};
const helning = (l: Ledd, E: number): number => {
  const p = oks(l, E), q = red(l, E);
  const n = 1 + p / l.La + q / l.Lk, dp = l.egen ? (E > l.E ? l.egen.sa * (p + l.egen.i0 * l.fa) : 0) : l.sa * p, dq = l.terskel ? (E < l.E ? -l.sk * (q + l.i0 * l.fk) : 0) : -l.sk * q;
  const d = ((dp - dq) * n - (p - q) * (dp / l.La + dq / l.Lk)) / (n * n), s = l.syre;
  return s ? d * hydrogendel(q, s) + (((p - q) / n) * dq * s.L * (s.vann - 1)) / (s.L + q) ** 2 : d;
};

/** X₂ + H₂O ⇌ XO⁻ + X⁻ + 2H⁺. */
export const HALOGEN = [{ X2: 'Cl2', XO: 'ClO-', X: 'Cl-', K: 1.33e-11 }, { X2: 'Br2', XO: 'BrO-', X: 'Br-', K: 7.8e-18 }] as const;
/** Setter klor og brom i likevekt med vannet. Armene i et U-rør har hver sin pH, og halogenet er gult eller oransje bare der det er surt. */
export function halogenbalanse(m: Mixture): void {
  const s = m.state.aq;
  for (const p of HALOGEN) {
    const n = (s[p.X2] ?? 0) + (s[p.XO] ?? 0); if (n < 1e-7 * m.Vp) continue;
    const X2 = s[p.X2] ?? 0, XO = s[p.XO] ?? 0, X = s[p.X] ?? 0, H = s['H+'] ?? 0;
    const sett = (x: number) => { s[p.X2] = x; s[p.XO] = n - x; s[p.X] = Math.max(0, X + X2 - x); s['H+'] = H + 2 * (X2 - x); return m.conc(`aq:${p.XO}`) * m.conc(`aq:${p.X}`) * m.conc('aq:H+') ** 2 - p.K * m.conc(`aq:${p.X2}`); };
    let lo = 0, hi = n; for (let i = 0; i < 14; i++) { const x = 0.5 * (lo + hi); if (sett(x) > 0) lo = x; else hi = x; } // for mye XO⁻: mer X₂
    sett(0.5 * (lo + hi));
  }
}

// ---------------------------------------------------------------- halvreaksjonene på en elektrode

const erMetall = (r: string) => !!substance.get(r)?.metallisk || !!H2_I0[r];
const M = (sub: string) => molarMasse(substance.get(sub)?.formula ?? sub);
/** Molvolum i cm³ for belegg. */
const molvol = (sub: string) => M(sub) / (substance.get(sub)?.tetthet ?? 5);

/** Hvor stor del av overflaten et belegg dekker, og hvilket metall som ligger ytterst. */
function overflate(e: { o: LabObject; sub: string; A: number }): { dekket: number; ytterst: string; andel: Record<string, number> } {
  const b: Record<string, number> = e.o.state.belegg ?? {}, andel: Record<string, number> = {};
  let dekket = 0, ytterst = e.sub, mx = 0;
  for (const k in b) {
    if (!(b[k] > 0) || k === e.sub || k === 'Al2O3') continue;
    const um = ((b[k] * molvol(k)) / Math.max(e.A, 0.1)) * 1e4, a = 1 - Math.exp(-um / 0.25);
    andel[k] = a; dekket = Math.max(dekket, a);
    if (a > mx && erMetall(k)) { mx = a; if (a > 0.5) ytterst = k; }
  }
  return { dekket, ytterst, andel };
}

/** Tykkelsen på laget av PbSO₄ og PbO₂ på en blyplate, µm. Et par µm er nok til å stenge for blyet under, og da dannes PbO₂ i stedet. */
const blylag = (e: { o: LabObject; A: number }) => (((e.o.state.belegg?.PbSO4 ?? 0) * molvol('PbSO4') + (e.o.state.belegg?.PbO2 ?? 0) * molvol('PbO2')) / Math.max(e.A, 0.1)) * 1e4;

/** Gassen som sitter på elektroden, mol. De to platinaelektrodene i Hofmann-apparatet er samme objekt, men har hver sin film. */
const gassfilm = (e: Elektrode): Record<string, number> => (e.ror ? ((e.o.state.filmer ??= {})[e.ror] ??= {}) : (e.o.state.film ??= {}));

/** 0: aktivt, 1: dekket av et tett oksid. Klorid bryter laget. */
/** pH helt inntil elektroden. Der det dannes oksygen, blir det surt, og der det dannes hydrogen, blir det basisk. Samme vekting som i chem/electro.ts. */
function pHvedFlaten(w: World, e: Elektrode, pH: number): number {
  // Den bitte lille strømmen gjennom et voltmeter flytter ikke laget: elektroden som ga oksygen, har fortsatt surt rundt seg.
  const mem = w.rt(e.v.id).mem, side = mem.side?.[e.node] as 'anode' | 'katode' | undefined; if (!side) return pH;
  const d = (e.arm ? e.arm * (e.v.state.armer?.['H+'] ?? 0) : e.v.mix.state.mem['el:' + side]) ?? 0;
  if (Math.abs(d) < 1e-7) return pH;
  const l = ((mem.pHlag ??= {})[e.node] ??= { d: 0, pH: 0, inntil: pH });
  if (Math.abs(d - l.d) > 0.03 * Math.abs(l.d) || Math.abs(pH - l.pH) > 0.03) { l.d = d; l.pH = pH; l.inntil = (e.arm ? w.armMix(e.v, e.arm > 0 ? 'hoyre' : 'venstre').pH : elektrodelag(e.v.mix, side)?.pH) ?? pH; }
  return 0.35 * pH + 0.65 * l.inntil;
}

const passivLut = (fra: number, pH: number, Cl: number) => klem(pH - fra, 0, 1) * (1 - klem(Cl / 0.3, 0, 1));

function byggLedd(w: World, e: Elektrode): Ledd[] {
  const m = e.v.mix, T = m.state.T, f = F / (R * T), pH = m.pH ?? 7, V = m.Vp, A = e.A, ut: Ledd[] = [];
  const rt = w.rt(e.v.id), ror = 6 * rt.stir + Math.min(3, (rt.mem.elBobler ?? 0) * 5), bob = boblerorsle((rt.mem.boble?.[e.node] ?? 0) / A), fl = overflate(e);
  const grunn = Math.max(0.12, 1 - fl.dekket); // avsatt metall er porøst, så underlaget reagerer fortsatt litt
  const film = gassfilm(e);
  // I et U-rør finnes stoffet som er dannet i den ene armen, bare der. Klor, jod og hypokloritt fra anoden når ikke katoden.
  const armer = e.arm ? (e.v.state.armer as Record<string, number> | undefined) : undefined;
  const iArmen = (k: string) => { const h = (m.state.aq[k] ?? 0) / 2, d = armer?.[k]; return d && h > 0 && k !== 'H+' ? klem(1 + (e.arm * d) / h, 0, 2) : 1; };
  const andel = (id: string) => { if (!armer) return 1; const s = m.db.spes.get(id)?.stoich; if (!s) return iArmen(id); let f = 1; for (const k in s) if (s[k] > 0) f *= iArmen(k) ** s[k]; return f; };
  const sett = new Map<Ref, number>(), fri = (r: Ref) => { let c = sett.get(r); if (c === undefined) sett.set(r, (c = m.conc(r) * (r.startsWith('aq:') ? andel(r.slice(3)) : 1))); return c; };
  const total = (r: Ref) => { const id = r.slice(3), c = fri(r), n = id === 'H+' ? undefined : m.state.aq[id]; return Math.max(c, n ? (n / V) * iArmen(id) : 0); };
  const diff = (n: number, c: number, nu: number, D = 1e-5) => { const kv = konveksjon(c); e.kv = Math.max(e.kv ?? 1, kv); return (n * F * A * D * c * (Math.hypot(kv, bob) + ror)) / 1000 / (nu * DELTA); };
  const fast = (sub: string) => { // mol som sitter på elektroden og andel av flaten
    if (sub === e.sub && sub !== 'C' && sub !== 'Pt') return { n: e.o.state.masse / M(sub), a: grunn };
    const n = e.o.state.belegg?.[sub] ?? 0; return { n, a: fl.andel[sub] ?? 0 };
  };

  const sulfat = total('aq:SO4-2') > 0.02; // da går bly via PbSO₄
  for (const c of AKTIVE) {
    if (sulfat && (c.id === 'PbO2/Pb+2' || c.id === 'Pb+2/Pb')) continue;
    if (c.id === 'Cu+/Cu' && (total('aq:Cl-') < 0.1 || total('aq:Cu+2') > 0.01)) continue; // Cu⁺ holder seg bare i løsning som klorokomplekser. Forenkling: i kobber(II)klorid regnes bare med Cu²⁺
    if (c.id === 'Cu+/Cu' && fast('Cu').n < 1e-10 && (m.state.aq['Cu+2'] ?? 0) + (m.state.aq['Cu+'] ?? 0) < 1e-10) continue; // ingen kobber i glasset
    let fa = 1, fk = 1, La = Infinity, Lk = Infinity, co = 1, cr = 1;
    const metallpar = METALLPAR.has(c), stengt = !!c.pH && (pH < c.pH[0] || pH > c.pH[1]), konk = metallpar ? fri : medSpor(c, fri);
    for (const r in c.red) {
      if (r.startsWith('s:')) { const q = fast(r.slice(2)); fa = Math.min(fa, q.n > 1e-10 ? q.a : 0); La = Math.min(La, (c.n * F * q.n) / 2); }
      else if (r !== 'H2O' && r !== 'aq:H+') { const x = total(r); if (x < 1e-8) fa = 0; La = Math.min(La, diff(c.n, x, c.red[r])); cr = Math.max(konk(r), 1e-7); }
    }
    for (const r in c.ox) {
      if (r.startsWith('s:')) { const q = fast(r.slice(2)); fk = Math.min(fk, q.n > 1e-10 ? q.a : 0); Lk = Math.min(Lk, (c.n * F * q.n) / 2); }
      else if (r !== 'H2O' && r !== 'aq:H+') { const x = total(r); if (x < 1e-8) fk = 0; Lk = Math.min(Lk, diff(c.n, x, c.ox[r])); co = Math.min(co === 1 ? Infinity : co, Math.max(konk(r), 1e-7)); }
    }
    if (c.id === 'Cu+/Cu') { co = Math.max(total('aq:Cu+'), 1e-5); fk = 1; Lk = Math.max(Lk, diff(1, 1e-6, 1)); } // klorokompleksene bytter elektroner like lett som det frie ionet, og et spor av dem er alltid til stede
    if (BARE_REDUKSJON.has(c.id)) { if (!fk) continue; La = Math.min(La, SPORSTROM * A); } else if (BARE_OKSIDASJON.has(c.id)) { if (!fa) continue; fk = 0; }
    if (stengt) fk = 0;
    // Er det bare det ene leddet i et redokspar, finnes det likevel spor av det andre, og de er nok til å holde på potensialet.
    else if (!metallpar && fa + fk > 0) {
      const spor = (d: Record<Ref, number>) => Object.keys(d).every((r) => r === 'H2O' || (r.startsWith('s:') ? r === 's:MnO2' : konk(r) > 5e-7));
      if (fk && La < SPORSTROM * A && spor(c.red)) { fa = 1; La = SPORSTROM * A; } else if (fa && Lk < SPORSTROM * A && spor(c.ox)) { fk = 1; Lk = SPORSTROM * A; }
    }
    if (fa && c.id === 'PbSO4/Pb') La = Math.min(La, A * (0.3 * Math.exp(-blylag(e) / 0.25) + 1e-7));
    if (!fa && !fk) continue;
    if (fa && c.id === 'Pb+2/Pb') fa *= passivering('Pb', { c: (r: Ref) => m.conc(r), n: (r: Ref) => m.mol(r), V, pH });
    // Edle ioner løfter nikkel over passiveringspotensialet. Da er det dekket av et tett oksidlag, og bare en liten passiv strøm går, til klorid bryter laget.
    if (fa && c.id === 'Ni+2/Ni' && Math.max(m.conc('aq:Cu+2'), m.conc('aq:Ag+'), m.conc('aq:Fe+3')) > 1e-3) La = Math.min(La, A * 0.01 * passivering('Ni', { c: (r: Ref) => m.conc(r), n: (r: Ref) => m.mol(r), V, pH }));
    const lut = fa ? LUTFAST[c.id.slice(c.id.indexOf('/') + 1)] : undefined;
    if (lut) La = Math.min(La, A * Math.pow(10, 1 - 7 * passivLut(lut.pH, pH, m.conc('aq:Cl-'))));
    // Sølv i en jodidløsning veksler elektroner over jodid og sølvjodid: Ag + I⁻ ⇌ AgI + e⁻. Det går mye lettere enn med de få frie sølvionene.
    const X = metallpar && fa && co < 1e-4 ? motion(c, m) : undefined;
    if (X) { co = Math.max(co, X); Lk = Math.max(Lk, Math.min(diff(1, X, 1), 0.25 * F * (m.state.aq[Object.keys(c.ox)[0].slice(3)] ?? 0))); }
    const i0 = A * (c.eta === undefined || c.eta < 0.01 ? 1e-2 : 1e-3 * Math.pow(10, (-Math.min(c.eta, 0.07) * c.n) / 0.118)) * Math.sqrt(co * cr);
    // Nær flaten er det alltid litt Cu⁺, og nesten alt er bundet til klorid.
    const Cl = m.conc('aq:Cl-'), cu1 = c.id === 'Cu+/Cu' ? 1e-5 / (1 + 2.6e5 * Cl ** 2 + 5.6e4 * Cl ** 3) : 0;
    ut.push({ c, E: cu1 ? c.E0 + Math.log(Math.max(m.conc('aq:Cu+'), cu1)) / f : metallpar ? metallpotensial(c, m) : nernst(c, konk, T, pH), i0, sa: (c.n / 2) * f, sk: (c.n / 2) * f, fa, fk, La: Math.max(La, 1e-15), Lk: Math.max(Lk, 1e-15), I: 0, I1: 0, Q: 0,
      // Et fast stoff har aktivitet 1 uansett hvor lite det er av det. Det dannes derfor bare over likevektspotensialet og forbrukes bare under det.
      ...(fa && Object.keys(c.ox).some((r) => r.startsWith('s:')) ? { egen: { i0, sa: (c.n / 2) * f }, terskel: true } : {}) });
  }

  let kat = 1, ventil = Infinity; // et tett oksidlag leder dårlig, så lite kan reduseres på det
  for (const c of [AL, MG]) {
    const metall = c === AL ? 'Al' : 'Mg', q = fast(metall), x = FILM[metall];
    if (q.n < 1e-10 || !q.a) continue;
    const apen = c === AL ? passivering('Al', { c: (r: Ref) => m.conc(r), n: (r: Ref) => m.mol(r), V, pH }) : Math.min(1, Math.pow(10, -pH) * 5 + m.conc('aq:Cl-') * 0.02);
    const E = x.E + (x.Ebase - x.E) * klem((pH - 10) / 3, 0, 1);
    ut.push({ c, E, i0: A * (c === AL ? 1e-6 + apen * 1e-4 : 1e-5 + apen * 1e-2), sa: 2.303 / 0.06, sk: 0, fa: q.a, fk: 0, La: A * (x.i + (c === AL ? 0.3 : 2) * apen), Lk: 1, I: 0, I1: 0, Q: 0 });
    if (metall === e.sub) kat = Math.max(fl.dekket, c === AL ? 0.01 + 0.99 * apen : 0.03 + 0.97 * apen);
    if (c === AL && metall === e.sub) {
      ventil = A * (1e-6 + fl.dekket); // oksidet slipper ikke elektroner ut i løsningen, så det kommer ikke oksygen
      const sur = m.conc('aq:Cl-') < 0.01 ? klem((2.5 - pH) / 1.5, 0, 1) : 0;
      // Leddet for reduksjon er der bare for å holde strømmen null til oksidasjonen er kommet i gang.
      if (sur) ut.push({ c: ELOKSER, E: -0.5, i0: A * 3.9e-4 * sur, sa: 0.231, sk: 15, fa: q.a, fk: 1, La: Infinity, Lk: 1e-15, I: 0, I1: 0, Q: 0 });
    }
  }

  const lt = 2.303 / f, pHf = pHvedFlaten(w, e, pH), inn: Record<string, number> = w.t - (rt.mem.boblerInn?.t ?? -9) < 3 ? rt.mem.boblerInn.andel ?? {} : {}, cap = 1e-6 * A;
  // Inne i et rør med gass er løsningen mettet med gassen. Der elektroden stikker opp i den, når gassen fram gjennom en tynn væskefilm.
  const iRor: Record<string, number> = {}; let fram = 0;
  if (e.n?.ror) {
    let sum = 0; const g = m.state.gas; for (const k in g) sum += g[k];
    if (sum > 2e-5) for (const k of ['H2', 'O2']) iRor[k] = (g[k] ?? 0) / sum;
    fram = 1.5e-4 * A + (e.n.torr > 0.1 ? elektrodeOmkrets(e.sub, e.o.storrelse) * 0.15 * 0.01 : 0);
  }
  const brunstein = e.n && (e.sub === 'C' || e.sub === 'Pt') ? m.mol('s:MnO2') : 0;
  if (brunstein > 1e-5) { // pulveret ligger på bunnen, og bare den delen av staven som står i det, er med. 20 mA/cm² og utvekslingsstrømmen er anslag
    const lag = (2 * brunstein * m.db.info('MnO2').Vm) / (Math.PI * rRand(profilAv(e.v)!) ** 2 * 1e4), del = klem((lag + 0.1) / Math.max(e.n!.dyp, 0.1), 0, 1);
    ut.push({ c: BRUNSTEIN, E: BRUNSTEIN.E0 - lt * pHf, i0: 1e-4 * A * del, sa: f / 2, sk: f / 2, fa: 1, fk: 1, La: SPORSTROM * A, Lk: 0.02 * A * del, I: 0, I1: 0, Q: 0 });
  }
  const fH2 = Math.min(1, Math.max(inn.H2 ?? 0, (film.H2 ?? 0) / cap)), pH2 = Math.max(fH2, iRor.H2 ?? 0);
  ut.push({ c: H2, E: -lt * pHf, i0: A * kat * Math.pow(10, (H2_I0[fl.ytterst] ?? -7) + (fl.ytterst === 'Al' ? 1.6 * klem(pH - 12, 0, 1) : 0)), sa: 19.5, sk: 19.5, fa: pH2, fk: 1, La: Math.max(1e-15, A * 1e-3 * fH2 + fram * (iRor.H2 ?? 0)), Lk: Infinity, I: 0, I1: 0, Q: 0,
    syre: { L: Math.max(1e-15, diff(1, syretilgang(m), 1)), vann: vannfart(pHf, 19.5, T) } });
  const lut = LUTFAST[fl.ytterst], o20 = O2_I0[fl.ytterst] ?? -10, o2i0 = lut ? o20 + (lut.O2 - o20) * passivLut(lut.pH, pH, m.conc('aq:Cl-')) : o20;
  const cO = m.conc('aq:O2'), pO2 = Math.min(1, Math.max(inn.O2 ?? 0, iRor.O2 ?? 0, (film.O2 ?? 0) / cap, cO / 1.3e-3));
  const lostO2 = diff(4, cO, 1, 2e-5), gassO2 = fram * (iRor.O2 ?? 0);
  ut.push({ c: O2, E: 1.229 - lt * pHf, i0: A * kat * Math.pow(10, o2i0), sa: 19.5, sk: 19.5, fa: 1, fk: pO2, La: ventil, Lk: Math.max(1e-15, kat * (lostO2 + A * 1e-3 * Math.min(1, (film.O2 ?? 0) / cap) + gassO2)), I: 0, I1: 0, Q: 0, fraGass: gassO2 > 0 ? gassO2 / (lostO2 + gassO2) : 0, egen: fl.ytterst === 'C' ? { i0: A * O2_KARBON.i0, sa: O2_KARBON.sa } : undefined });
  return ut;
}

// ---------------------------------------------------------------- nettet

const node = (id: ObjId, kontakt: string) => `${id}|${kontakt}`;
/** Noden for en kontakt. På multimeteret følger ledningen i `pluss` måleområdet. */
function kontaktnode(o: LabObject, k: string): string {
  if (o.type === 'multimeter' && k === 'pluss') k = o.state.modus === 'A' ? 'pluss_a' : o.state.modus === 'mA' ? 'pluss_ma' : k;
  return node(o.id, k);
}
const SALTBRO = { glass: 80, papir: 400 } as const;

interface Krets { el: Elektrode[]; del: Del[]; ror: { t: Tube; g: Motstand }[]; ror2: { ror: Beholder; kar: Beholder; g: Motstand }[]; grener: Gren[] }
function samle(w: World): Krets {
  const el: Elektrode[] = [], k: Krets = { el, del: [], ror: [], ror2: [], grener: [] }, vaate = new Set<ObjId>();
  const leg = (o: LabObject, v: Beholder, x: Pick<Elektrode, 'node' | 'sub' | 'A' | 'R' | 'arm'> & Partial<Elektrode>) => {
    const e: Elektrode = { id: o.id, o, v, sol: `~${v.id}`, ledd: [], I: 0, E: 0, E0: 0, ...x };
    if (!e.smelte) e.ledd = byggLedd(w, e); e.E = e.E0 = hvile(e);
    el.push(e); vaate.add(v.id); k.grener.push(elektrodegren(e));
  };
  const ledn = (v: LabObject) => ledningsevne(v.mix!, w.analyse(v.id).konduktivitet), rorene = new Set<ObjId>();
  for (const o of w.objects.values()) {
    if (erKomponent(o.type)) { const d = komponent(w, o, (x) => kontaktnode(o, x)); k.del.push(d); k.grener.push(...d.g); continue; }
    if (o.type === 'elektrode' && o.parent) {
      const n = nedsenket(w, o), sub = o.state.sub as string;
      o.state.dybde = n ? +((n.dyp + n.torr) / 100).toFixed(4) : 0; huskHoyde(o);
      if (n?.ror && n.torr > 1 && n.dyp < 0.1) w.meldSjelden(`fullt:${n.ror.id}`, 1e9, 'info', `Gassen har presset væsken ut av ${w.navnB(n.ror)}. Elektroden står ikke lenger i løsningen, så strømmen stopper.`, n.ror.id);
      if (n && !n.v.mix.harPolar) { iSmelte(o, n, leg); continue; }
      if (!n || n.dyp < 0.1) continue;
      if (o.state.masse === undefined) o.state.masse = elektrodeMasse(sub, o.storrelse);
      if (o.state.masse <= 0 || taertAv(w, o, sub, n.dyp + n.torr)) continue;
      leg(o, n.v, { node: node(o.id, 'klemme'), sub, A: n.A, R: losningsmotstand(n, ledn(n.v)) + lagmotstand(o, n.A, n.v.mix.pH ?? 7), arm: n.arm, n });
      if (n.ror && !rorene.has(n.ror.id)) {
        const kar = w.objekt(n.ror.parent!.id) as Beholder, g = motstand(`~${n.ror.id}`, `~${kar.id}`, apningsmotstand(n.ror, Math.min(ledn(n.ror), ledn(kar))));
        rorene.add(n.ror.id); k.ror2.push({ ror: n.ror, kar, g }); k.grener.push(g); vaate.add(kar.id);
      }
    } else if (o.type === 'hoffmannapparat' && o.mix?.harPolar && o.mix.volume > 60) {
      for (const p of ['pluss', 'minus'] as const) {
        if (Math.max(o.state.O2mL, o.state.H2mL) >= 50) { w.meldSjelden(`full:${o.id}`, 120, 'info', 'Den ene armen er full av gass. Slipp ut gassen for å fortsette.', o.id); continue; }
        leg(o, o as Beholder, { node: node(o.id, p), sub: 'Pt', A: 3, R: 12 / (ledn(o) * 3), arm: p === 'pluss' ? 1 : -1, ror: p === 'pluss' ? 'O2mL' : 'H2mL' });
      }
    }
  }
  for (let i = 0; i < el.length; i++) for (let j = i + 1; j < el.length; j++) if (el[i].v === el[j].v && el[i].o !== el[j].o && berorer(w, el[i].o, el[j].o)) {
    if (lagmotstand(el[i].o, 1, 7) || lagmotstand(el[j].o, 1, 7)) continue; // eloksert aluminium er isolert
    k.grener.push(motstand(el[i].node, el[j].node, 0.02));
    w.meldSjelden('beroring', 60, 'advarsel', 'Elektrodene berører hverandre, så strømmen går rett mellom dem og ikke gjennom løsningen. Sving den ene klemma litt.', el[i].id);
  }
  for (const t of w.tubes) {
    const a = w.objekt(t.fra), b = w.objekt(t.til); if (!a || !b) continue;
    let g: Motstand;
    if (t.med === 'ledning' && a.type !== 'phelektrode' && b.type !== 'phelektrode') g = motstand(kontaktnode(a, kontaktAv(a, t.kontaktFra, t.polFra)), kontaktnode(b, kontaktAv(b, t.kontaktTil, t.polTil)), 0.03);
    else if (t.med === 'saltbro' && vaate.has(t.fra) && vaate.has(t.til)) {
      const bro = [...w.objects.values()].find((o) => o.type === 'saltbro' && ((o.state.fra === t.fra && o.state.til === t.til) || (o.state.fra === t.til && o.state.til === t.fra)));
      g = motstand(`~${t.fra}`, `~${t.til}`, SALTBRO[bro?.storrelse as 'papir'] ?? 80);
    } else { if (t.med !== 'slange') t.A = 0; continue; }
    k.ror.push({ t, g }); k.grener.push(g);
  }
  return k;
}
/** `beleggH`: hvor høyt opp belegget og det tærte går, i meter. Det blir sittende når elektroden løftes opp, så høyden må huskes for seg. */
function huskHoyde(o: LabObject): void {
  const s = o.state, d = s.dybde as number; if (!(d > 0)) return; let lag = (s.nytt ?? 0) as number; for (const v of Object.values((s.belegg ?? {}) as Record<string, number>)) lag += v;
  s.beleggH = lag > 1e-7 || ((s.etset ?? 0) as number) > 0.01 ? Math.max((s.beleggH ?? 0) as number, d) : d;
}
/** Raske halvreaksjoner i smelten: utvekslingsstrømmen er rundt 1 A/cm² (anslag), så det er motstanden i smelten som bestemmer strømmen. */
function iSmelte(o: LabObject, n: Nedsenket, leg: (o: LabObject, v: Beholder, x: Pick<Elektrode, 'node' | 'sub' | 'A' | 'R' | 'arm'> & Partial<Elektrode>) => void): void {
  const s = smelteI(n.v), sub = o.state.sub as string; if (!s || s.h < 0.1) return;
  o.state.masse ??= elektrodeMasse(sub, o.storrelse); o.state.dybde = +(s.h / 100).toFixed(4); huskHoyde(o);
  const A = elektrodeOmkrets(sub, o.storrelse) * s.h, f = F / (R * n.v.mix.state.T);
  const ledd = smeltereaksjoner(s).map(({ c, E, oks }): Ledd => ({ c, E, i0: A, sa: (c.n / 2) * f, sk: (c.n / 2) * f, fa: oks ? 1 : 0, fk: oks ? 0 : 1, La: 5 * A, Lk: 5 * A, I: 0, I1: 0, Q: 0, ...(oks ? { egen: { i0: A, sa: (c.n / 2) * f } } : { terskel: true }) }));
  leg(o, n.v, { node: node(o.id, 'klemme'), sub, A, R: losningsmotstand({ ...n, dyp: s.h, A }, s.kappa), arm: 0, smelte: true, ledd });
}
/**
 * Bare den delen som står nede i væsken, løses. Når alt metallet der er borte, er stanga tært av ved væskeflaten og kretsen brutt,
 * til den senkes dypere.
 */
function taertAv(w: World, o: LabObject, sub: string, dyp: number): boolean {
  if (sub === 'C' || sub === 'Pt') return false;
  const b = o.state.belegg ?? {}; let metall = o.state.masse as number; for (const k in b) if (k !== sub) metall -= b[k] * M(k);
  const for0 = o.state.masse0 as { sub: string; g: number } | undefined, m0 = Math.max(for0?.sub === sub ? for0.g : 0, metall), igjen = metall - m0 * (1 - dyp / 10);
  o.state.masse0 = { sub, g: m0 };
  o.state.taert = igjen <= 0.01 * m0 * (dyp / 10);
  if (!o.state.taert) return false;
  w.meldSjelden(`taert:${o.id}`, 1e9, 'advarsel', `Den delen av elektroden som sto i løsningen, er løst opp, så kretsen er brutt. Sett elektroden dypere eller bruk en ny.`, o.id);
  return true;
}
function elektrodegren(e: Elektrode): Gren {
  return { a: e.node, b: e.sol, I: 0, g: 0, U: 0, regn(U) { this.g = grein(e, U, e.E0); this.I = e.I; }, merk() { for (const l of e.ledd) l.I1 = l.I; } };
}

/** Hvilepotensialet, der samlet strøm er null. */
function hvile(e: Elektrode): number {
  let a = -3.5, b = 3;
  for (let i = 0; i < 36; i++) { const m = (a + b) / 2; if (sum(e.ledd, m) > 0) b = m; else a = m; }
  return (a + b) / 2;
}
const sum = (l: Ledd[], E: number) => { let I = 0; for (const q of l) I += strom(q, E); return I; };
/** Strømmen når spenningen U ligger over motstanden i løsningen og overflaten i serie. Setter e.I og e.E, gir dI/dU. */
function grein(e: Elektrode, U: number, E0: number): number {
  let a = Math.min(U, E0), b = Math.max(U, E0), E = Math.abs(e.E - E0) > 0 && e.E > a && e.E < b ? e.E : (a + b) / 2;
  for (let i = 0; i < 60; i++) {
    const h = sum(e.ledd, E) - (U - E) / e.R;
    if (h > 0) b = E; else a = E;
    if (b - a < 1e-10) break;
    let g = 1 / e.R; for (const l of e.ledd) g += helning(l, E);
    const ny = E - h / g;
    if (Math.abs(ny - E) < 1e-11) { E = ny; break; }
    E = ny > a && ny < b && i % 4 !== 3 ? ny : (a + b) / 2;
  }
  let g = 1e-13; for (const l of e.ledd) { l.I = strom(l, E); g += helning(l, E); }
  e.E = E; e.I = (U - E) / e.R;
  return 1 / (e.R + 1 / g);
}
// ---------------------------------------------------------------- det strømmen gjør med stoffene

/**
 * Hvordan flaten ser ut etterpå. `etset`: hvor mye som er tært bort, µm, så metallet blir matt. `nytt`: mol av samme metall som er felt ut på seg selv.
 * `beleggJ`: strømtettheten metallet er felt ut med, A/cm², vektet etter mengden. Lav gir tett og blankt metall, høy gir løse, mørke korn.
 * Felles det ut av seg selv på et mindre edelt metall, går det for fort til at det blir tett.
 */
function flate(e: Elektrode, l: Ledd, id: string, d: number): void {
  const s = e.o.state, um = (Math.abs(d) * molvol(id) * 1e4) / Math.max(e.A, 0.1);
  if (d < 0) { s.etset = (s.etset ?? 0) + um; if (s.blank) s.blank = Math.max(0, s.blank - um * 4); if (s.nytt) s.nytt = Math.max(0, s.nytt + d); return; }
  let for0 = s.nytt ?? 0; for (const k in s.belegg ?? {}) if (erMetall(k) && !(e.o.storrelse === 'galvanisert' && k === 'Zn')) for0 += s.belegg[k];
  const net = Math.abs(e.I) / Math.max(e.A, 0.1), j = net > (0.5 * Math.abs(l.I)) / Math.max(e.A, 0.1) ? net : Math.max(LOS, net);
  s.beleggJ = ((s.beleggJ ?? j) * for0 + j * d) / (for0 + d); if (id === e.sub) s.nytt = (s.nytt ?? 0) + d;
}

/** Endrer løsningen og elektroden når `mol` omganger av halvreaksjonen går som oksidasjon (negativ: reduksjon). */
function omsett(w: World, e: Elektrode, l: Ledd, xi: number, dt: number): void {
  const m = e.v.mix, s = m.state;
  if (e.smelte) {
    smelteOmsett(e.v, l.c, xi);
    if (xi > 0 && !l.c.red[`s:${l.c.id.split('/')[1]}`]) { const b = ((w.rt(e.v.id).mem.elGass ??= {})[e.node] ??= {}), g = l.c.id.split('/')[0]; b[g] = (b[g] ?? 0) + ((xi * Rbar * s.T) / w.P) * 1000; }
    return;
  }
  const legg = (r: Ref, d: number) => {
    if (r === 'H2O') { s.water = Math.max(0, s.water + d); return; }
    const id = r.slice(r.indexOf(':') + 1);
    if (r.startsWith('s:')) {
      if (l.c === BRUNSTEIN) { if (d < 0) m.taFast(id, -d); else m.leggFast({ sub: id, mol: d, form: 'pulver', area: 1000 * d * M(id), susp: 0 }); return; }
      if (id === e.sub) { e.o.state.masse = Math.max(0, e.o.state.masse + d * M(id)); flate(e, l, id, d); return; }
      if (d > 0 && erMetall(id)) flate(e, l, id, d);
      const b = (e.o.state.belegg ??= {}); b[id] = Math.max(0, (b[id] ?? 0) + d); if (b[id] < 1e-12) delete b[id];
      e.o.state.masse = Math.max(0, (e.o.state.masse ?? 0) + d * M(id));
      return;
    }
    if (r === 'aq:Cl2' && d > 0) { const x = losesVedFlaten(w, e, 'aq:Cl2', 0.06, d, dt); if (!e.arm) lag(e, x); /* Cl₂ + H₂O → HClO + H⁺ + Cl⁻ */ stig(w, e, 'Cl2', d - x); d = x; }
    if (r === 'aq:O2' || r === 'g:H2') { gass(w, e, id as 'O2' | 'H2', d, dt, l.fraGass); return; }
    if (r.startsWith('g:')) { s.gas[id] = Math.max(0, (s.gas[id] ?? 0) + d); return; }
    const sp = m.db.spes.get(id)!;
    for (const k in sp.stoich) {
      const dn = d * sp.stoich[k]; s.aq[k] = (s.aq[k] ?? 0) + dn; if (k !== 'H+' && s.aq[k] < 0) s.aq[k] = 0;
      if (k === 'H+' && !e.arm) lag(e, dn);
      if (e.arm) { const a = (e.v.state.armer ??= {}); a[k] = (a[k] ?? 0) + (e.arm * dn) / 2; }
    }
    s.water = Math.max(0, s.water + d * sp.h2o);
  };
  for (const r in l.c.red) legg(r, -xi * l.c.red[r]);
  for (const r in l.c.ox) legg(r, xi * l.c.ox[r]);
}

/** pH-endringen i de nærmeste millimeterne, samme bokføring som elektrodelag() i chem/electro.ts leser. */
function lag(e: Elektrode, dn: number): void {
  const mem = e.v.mix.state.mem, k = e.I > 0 ? 'el:anode' : 'el:katode';
  mem[k] = klem((mem[k] ?? 0) + (0.5 * dn) / ((e.A * 0.3) / 1000), -0.2, 0.2);
}

/** Mol gass som går i løsning i stedet for å boble: så mye som diffunderer bort når løsningen helt inntil flaten er mettet ved 1 bar. */
function losesVedFlaten(w: World, e: Elektrode, r: Ref, mettet: number, n: number, dt: number): number {
  const k = 3e-4 * (1 + 6 * w.rt(e.v.id).stir); // cm/s
  return Math.min(n, (Math.max(0, mettet - e.v.mix.conc(r)) / 1000) * k * e.A * dt);
}
/** Gass ved elektroden: et tynt lag fester seg, litt oksygen løser seg, og resten stiger opp. */
function gass(w: World, e: Elektrode, g: 'O2' | 'H2', d: number, dt: number, fraGass = 0): void {
  const s = e.v.mix.state, film = gassfilm(e), cap = 1e-6 * e.A;
  if (d < 0) { // boblene på flaten brukes først, så tas det fra løsningen og fra gassen i røret i forhold til hvor fort de kommer fram
    const f = Math.min(-d, film[g] ?? 0), n = -d - f, rom = s.gas[g] ?? 0, lost = g === 'O2' ? Math.min(s.aq.O2 ?? 0, n * (1 - fraGass)) : 0; film[g] = (film[g] ?? 0) - f;
    if (g === 'O2') s.aq.O2 = Math.max(0, (s.aq.O2 ?? 0) - (fraGass > 0 ? lost + Math.max(0, n - lost - rom) : n));
    if (g === 'H2' || fraGass > 0) s.gas[g] = Math.max(0, rom - (n - lost));
    return;
  }
  const f = Math.min(d, cap - (film[g] ?? 0)) * 0.5; film[g] = (film[g] ?? 0) + f; let n = d - f;
  if (g === 'O2') { const x = losesVedFlaten(w, e, 'aq:O2', 1.3e-3, n, dt); s.aq.O2 = (s.aq.O2 ?? 0) + x; n -= x; }
  stig(w, e, g, n);
}
/**
 * H2mL er hydrogenet og O2mL gassen fra anoden, uansett hvilken vei polene er koblet. `byttet` er true når det meste av hydrogenet står over
 * plusskontakten. `rorgass` er det som faktisk er i hvert rør, mL.
 */
function iHofmann(w: World, e: Elektrode, g: 'O2' | 'H2' | 'Cl2', mL: number): void {
  const s = e.v.state, felt = g === 'H2' ? 'H2mL' : 'O2mL', ny = s.H2mL + s.O2mL === 0, r = ny || !s.rorgass ? (s.rorgass = { pluss: {}, minus: {} }) : s.rorgass, her = r[e.ror === 'O2mL' ? 'pluss' : 'minus'];
  if (s[felt] === 0) delete r.pluss[g], delete r.minus[g]; // sluppet ut eller brukt i en prøve
  s[felt] = Math.min(50, s[felt] + mL); her[g] = (her[g] ?? 0) + mL;
  s.byttet = (r.pluss.H2 ?? 0) > (r.minus.H2 ?? 0);
  if ((her.H2 ?? 0) > 0.5 && (her.O2 ?? 0) > 0.5) w.meldSjelden(`knall:${e.v.id}`, 600, 'fare', 'Polene er byttet mens det var gass i rørene. Nå blandes hydrogen og oksygen i samme rør, og det er knallgass. Slipp ut gassen og begynn på nytt.', e.v.id);
}
/** Gass som slipper elektroden og stiger opp i armen eller gassrommet. */
function stig(w: World, e: Elektrode, g: 'O2' | 'H2' | 'Cl2', n: number): void {
  const s = e.v.mix.state, T = s.T, mL = ((n * Rbar * T) / (w.P - psatVann(T))) * 1000;
  if (e.ror) iHofmann(w, e, g, mL); else if (!iArm(w, e.v, e.arm, g, n)) s.gas[g] = (s.gas[g] ?? 0) + n;
  const b = ((w.rt(e.v.id).mem.elGass ??= {})[e.node] ??= {}); b[g] = (b[g] ?? 0) + mL;
}

const NAVN: Record<string, string> = { Cu: 'kobber', Zn: 'sink', Fe: 'jern', Ag: 'sølv', Pb: 'bly', Ni: 'nikkel', Mg: 'magnesium', Al: 'aluminium', Sn: 'tinn', Cl2: 'klorgass', Br2: 'brom', I2: 'jod' };
function meldHalvreaksjon(w: World, e: Elektrode, l: Ledd): void {
  const oks = l.I > 0, mem = w.rt(e.o.id).mem, k = `${l.c.id}|${oks}|${e.node}|${e.v.id}`, sett = (mem.meldt ??= {});
  // Restene av hydrogen på en karbonstang brukes opp så langsomt at ingenting synes, og karbon er ikke noe metall.
  if (l.c === H2 && oks && e.sub === 'C' && Math.abs(e.I) < 0.02) return;
  // Under 20 µA skjer det ingenting man ser: det tar et døgn å løse opp 10 mg kobber. Et kobber–aluminium-element i saltvann gir
  // mikroampere eller mindre, og da skal det ikke stå at metallet løses opp.
  if (Math.abs(e.I) < 2e-5) return;
  if (w.t - (sett[k] ?? -1e9) < 120) { sett[k] = w.t; return; }
  sett[k] = w.t;
  const [ox, red] = l.c.id.split('/'), pH = e.v.mix.pH ?? 7, pol = oks ? 'anoden' : 'katoden', koblet = Math.abs(e.I) > 0.2 * Math.abs(l.I) && e.I * l.I > 0; // et metall kan også løses på katoden, når det er for uedelt for løsningen
  const [v, h] = l.c.ligning.split(' → ');
  // En karbonstang eller en platinatråd er ikke noe metall og løses ikke: elektronene kommer fra stoffet i løsningen.
  const inert = e.sub === 'C' || e.sub === 'Pt', staven = e.sub === 'C' ? 'karbonstaven' : e.sub === 'Pt' ? 'platinaelektroden' : 'metallet';
  let lign = oks ? `${h} → ${v}` : l.c.ligning, tekst: string, sted = koblet ? pol : staven;
  if (l.c === H2) { if (oks) tekst = `Hydrogen oksideres ved ${sted}.`; else { tekst = `Det bobler av hydrogengass ved ${sted}.`; if (pH > 5) lign = '2H₂O + 2e⁻ → H₂ + 2OH⁻'; } }
  else if (l.c === O2) { if (!oks) return; tekst = `Det bobler av oksygengass ved ${sted}.`; lign = pH > 9 ? '4OH⁻ → O₂ + 2H₂O + 4e⁻' : '2H₂O → O₂ + 4H⁺ + 4e⁻'; }
  else if (e.smelte) { const n = NAVN[oks ? ox : red] ?? substance.get(oks ? ox : red)?.navn ?? red; tekst = oks ? `Det bobler av ${n} ved ${pol}.` : `Smeltet ${n} samler seg ved ${pol}.`; }
  else if (l.c.red[`s:${red}`] && l.c.ox[`aq:${ox}`]) { const n = NAVN[red] ?? substance.get(red)?.navn ?? red; tekst = oks ? `${stor(n)} løses opp${koblet ? ` ved ${pol}` : ''}.` : `${stor(n)} avsettes på ${koblet ? pol : staven}.`; }
  else if (oks && NAVN[ox]) tekst = `Det dannes ${NAVN[ox]} ved ${pol}.`;
  else { const n = (r: Record<string, number>) => { const k = Object.keys(r).find((q) => q !== 'H2O' && q !== 'aq:H+') ?? 'l:H2O', i = k.slice(k.indexOf(':') + 1); return component.get(i)?.navn ?? substance.get(i)?.navn ?? i; }, a = n(l.c.ox), b = n(l.c.red); tekst = oks ? `${stor(b)} oksideres til ${a} ved ${sted}.` : `${stor(a)} reduseres til ${b} ved ${sted}.`; }
  w.kjemi(e.v.id, { t: w.t, kind: 'reaksjon', id: `elektrode:${l.c.id}:${oks ? 'oks' : 'red'}`, navn: `${oks ? 'Oksidasjon' : 'Reduksjon'} ${koblet ? `ved ${pol}` : `på ${staven}`}`, ligning: lign, tekst, type: ['redoks', 'elektrolyse'],
    forklaring: koblet ? (oks ? 'Ved anoden avgis det elektroner. Det er oksidasjon.' : 'Ved katoden tas det opp elektroner. Det er reduksjon.')
      : `${oks ? (inert ? 'Stoffet i løsningen avgir elektroner til elektroden. Det er oksidasjon.' : 'Metallet avgir elektroner. Det er oksidasjon.') : 'Her tas det opp elektroner. Det er reduksjon.'} Oksidasjon og reduksjon skjer på samme ${inert ? 'elektrode' : 'metall'}, uten at elektronene går gjennom ledningen.` });
}

/**
 * Strømmen mellom løsningen i et rør og løsningen rundt går som ioner gjennom åpningen: positive ioner den ene veien, negative
 * den andre. q er mol ladning fra `fra` til `til`. Slik holder begge løsningene seg nøytrale.
 */
function migrer(w: World, fra: Beholder, til: Beholder, q: number): void {
  if (q < 0) return migrer(w, til, fra, -q);
  if (q < 1e-13) return;
  const vekt = (o: Beholder, tegn: number) => { let s = 0; const l: { id: string; z: number; v: number }[] = []; for (const x of w.analyse(o.id).species) if (x.ladning * tegn > 0 && x.c > 1e-9) { const v = x.c * (o.mix.db.spes.get(x.id)?.lambda ?? 50); l.push({ id: x.id, z: Math.abs(x.ladning), v }); s += v; } return { s, l }; };
  const p = vekt(fra, 1), n = vekt(til, -1), S = p.s + n.s; if (!(S > 0)) return;
  for (const [l, a, b] of [[p.l, fra, til], [n.l, til, fra]] as const) for (const x of l) {
    const sp = a.mix.db.spes.get(x.id); if (!sp) continue;
    const mol = (q * x.v) / S / x.z;
    for (const c in sp.stoich) { const d = mol * sp.stoich[c]; a.mix.state.aq[c] = (a.mix.state.aq[c] ?? 0) - d; b.mix.state.aq[c] = (b.mix.state.aq[c] ?? 0) + d; if (c !== 'H+' && a.mix.state.aq[c] < 0) a.mix.state.aq[c] = 0; }
    a.mix.state.water = Math.max(0, a.mix.state.water - mol * sp.h2o); b.mix.state.water += mol * sp.h2o;
  }
  w.endret(fra.id); w.endret(til.id);
}

interface Lager { nett?: Nett; h: number; el: boolean;
  /** Strøm og potensial på elektrodene sist. */ sist: number[]; endretT: number; forklart: boolean }
const lagre = new WeakMap<World, Lager>();

/** Når strøm og potensial har stått stille siden sist, regnes elektrodene sjeldnere, opp til hvert sekund. */
function nyTakt(takt: number, L: Lager, el: Elektrode[]): number {
  let avvik = L.sist.length === 2 * el.length ? 0 : Infinity;
  const na: number[] = []; for (const e of el) na.push(e.I, e.E);
  if (!avvik) for (let i = 0; i < na.length; i += 2) avvik = Math.max(avvik, Math.abs(na[i] - L.sist[i]) / (5e-3 * Math.abs(na[i]) + 1e-7), Math.abs(na[i + 1] - L.sist[i + 1]) / 1.5e-3);
  L.sist = na;
  return avvik < 1 ? Math.min(0.999, takt * 1.4) : avvik < 3 ? Math.max(KRETSTAKT, takt / 1.4) : KRETSTAKT;
}

export function losKretser(w: World, h: number): void {
  w.kretsAcc += h;
  let L = lagre.get(w); if (!L) lagre.set(w, (L = { h: 1e-3, el: false, sist: [], endretT: w.t, forklart: false }));
  // Likevekten på elektrodene følger strømmen, så de trenger færre steg enn motorer og kondensatorer.
  if (!w.kretsNa && w.kretsAcc < (!L.el ? 0.0999 : w.activities.length ? KRETSTAKT : w.kretsTakt)) return;
  const dt = w.kretsAcc; w.kretsAcc = 0; w.kretsNa = false;
  let noe = false;
  for (const o of w.objects.values()) { if (o.mix) w.rt(o.id).elW = 0; else if (erKomponent(o.type) || (o.type === 'elektrode' && o.parent) || o.type === 'kompass') noe = true; if (o.type === 'hoffmannapparat') noe = true; }
  if (!noe) { L.el = false; return; }
  const k = samle(w), G = k.grener, V = w.kretsV, punkt = (id: string, x?: string) => kontaktpunkt(w, id, x).pos;
  L.el = k.el.length > 0;
  for (const e of k.el) if (!V.has(e.node)) V.set(e.node, (V.get(e.sol) ?? 0) + e.E0);

  const nokkel = nettnokkel(G);
  if (L.nett?.nokkel === nokkel) L.nett.grener = G; else { L.nett = new Nett(G); L.h = 1e-3; L.endretT = w.t; L.forklart = false; }
  const nett = L.nett, m = G.length, Q = new Float64Array(m), Q2 = new Float64Array(m), W = new Float64Array(m), dyn: Dynamisk[] = [];
  for (const d of k.del) if (d.dyn) dyn.push(...d.dyn);
  nett.hent(V);
  L.h = gaaFram(nett, dyn, dt, L.h, (sek, trinn) => {
    for (let i = 0; i < m; i++) { const I = G[i].I; Q[i] += I * sek; Q2[i] += I * I * sek; W[i] += I * G[i].U * sek; }
    for (const e of k.el) for (const l of e.ledd) l.Q += (trinn === 1 ? l.I1 : l.I) * sek;
  }).h;
  if (nokkel.length > 4000 || V.size > 4 * (nett.n + 8)) V.clear();
  nett.lagre(V);

  let i = 0; const nr = new Map<Gren, number>(); for (const g of G) nr.set(g, i++);
  const bruk = (g: Gren): Bruk => { const j = nr.get(g)!; return { I: g.I, U: g.U, Im: Q[j] / dt, I2: Q2[j] / dt, P: W[j] / dt }; };
  if (!L.forklart) { L.forklart = forklar(w, k.del, new Set(k.el.map((e) => e.id)), w.t - L.endretT); if (L.forklart && k.el.length === 2) ingenSpenning(w, k.del); }
  for (const d of k.del) d.etter(d.g.map(bruk), dt);
  for (const { t, g } of k.ror) {
    t.A = g.I;
    if (t.med !== 'saltbro') continue;
    // Ionene i broen holder løsningene nøytrale. Strømmen går fra anodeløsningen til katodeløsningen.
    const q = Math.abs(Q[nr.get(g)!]) / F, [ut, inn] = Q[nr.get(g)!] > 0 ? [t.fra, t.til] : [t.til, t.fra], a = w.objekt(ut)?.mix, b = w.objekt(inn)?.mix;
    if (q > 1e-13 && a && b) { a.state.aq['NO3-'] = (a.state.aq['NO3-'] ?? 0) + q; b.state.aq['K+'] = (b.state.aq['K+'] ?? 0) + q; }
  }
  w.kretsTakt = dyn.length ? KRETSTAKT : nyTakt(w.kretsTakt, L, k.el);
  elektrodene(w, k, dt);
  for (const x of k.ror2) migrer(w, x.ror, x.kar, Q[nr.get(x.g)!] / F);
  armgass(w, dt);
  binders(w);
  for (const o of w.objects.values()) if (o.type === 'kompass') kompass(w, o, punkt, dt);
}

/** Hydroksid som felles der katoden gjør løsningen basisk. I et U-rør blir det liggende i den armen. */
function basiskKatode(w: World, e: Elektrode, dt: number): void {
  const m = e.v.mix, s = m.state, armer = e.v.state.armer as Record<string, number> | undefined;
  if (e.arm ? !armer : !((s.mem['el:katode'] ?? 0) < 0)) return;
  pHvedFlaten(w, e, m.pH ?? 7);
  const pH = w.rt(e.v.id).mem.pHlag?.[e.node]?.inntil ?? m.pH ?? 7, V = e.arm ? m.Vp / 2 : (e.A * 0.3) / 1000;
  const f = katodefelling(m, pH, e.arm ? (e.arm * (armer!['H+'] ?? 0)) / V : s.mem['el:katode'], V, e.arm ? 5 : 1, dt);
  if (!f) return;
  if (!e.arm) { s.mem['el:katode'] = Math.min(0, s.mem['el:katode'] + f.H / V); return; }
  armer!['H+'] = (armer!['H+'] ?? 0) + (e.arm * f.H) / 2; armer![f.ion] = (armer![f.ion] ?? 0) - (e.arm * f.mol) / 2;
  e.v.state.fellarm = e.arm;
}

function elektrodene(w: World, k: Krets, dt: number): void {
  for (const e of k.el) {
    const rt = w.rt(e.v.id), film = gassfilm(e);
    for (const g in film) if (film[g] > 1e-15) { const n = film[g] * (1 - Math.exp(-dt / 90)); film[g] -= n; stig(w, e, g as 'O2' | 'H2', n); }
    let W = e.I * e.I * e.R, endret = false, anodisk = 0; for (const l of e.ledd) anodisk += Math.max(0, l.Q);
    for (const l of e.ledd) {
      l.I = l.Q / dt;
      if (Math.abs(l.I) < 1e-9) continue;
      omsett(w, e, l, l.Q / (l.c.n * F), dt);
      W += l.I * (e.E - l.E); endret = true;
      if (Math.abs(l.I) <= Math.max(4e-4, 3e-5 * e.A)) continue;
      if (l.c === O2 && l.Q > 0) { // noen få prosent oksygen sammen med klor ses ikke, og heller ikke støtet idet strømmen slås på
        const mem = w.rt(e.o.id).mem; if (l.Q < 0.1 * anodisk) { mem.o2Fra = undefined; continue; }
        mem.o2Fra ??= w.t; if (anodisk > 1.01 * l.Q && w.t - mem.o2Fra < 1) continue;
      }
      meldHalvreaksjon(w, e, l);
    }
    if (e.I < -1e-4) basiskKatode(w, e, dt);
    if (endret) { e.v.mix.rt.stille = false; rt.anaT = -1; rt.visT = -1; }
    rt.elW += Math.max(0, W);
    if (Math.abs(e.I) > 0.02) rt.aktivTil = Math.max(rt.aktivTil, w.t + 1.2);
    if (e.o.type === 'elektrode') { e.o.state.I = e.I; e.o.state.E = e.E; } // positiv strøm: anode
  }

  // Gassbobler ved elektrodene, mL/s
  for (const e of k.el) if (e.ror) e.o.state.H2mLs = e.o.state.O2mLs = 0;
  const sett = new Set<ObjId>();
  for (const e of k.el) {
    if (e.o.type === 'elektrode') e.o.state.gass = null;
    const g: Record<string, number> = w.rt(e.v.id).mem.elGass?.[e.node] ?? {}, x = { sub: '', mLs: 0 };
    for (const q in g) { if (!x.sub || g[q] > g[x.sub]) x.sub = q; x.mLs += g[q] / dt; }
    const mem = w.rt(e.v.id).mem, bob = (mem.boble ??= {}), v0 = bob[e.node] ?? 0, g1 = 1 - Math.exp(-dt); bob[e.node] = v0 + ((x.mLs - v0) * g1) / (1 + g1 * bobledemping(e, v0)); if (Math.abs(e.I) > 1e-5) (mem.side ??= {})[e.node] = e.I > 0 ? 'anode' : 'katode';
    if (x.mLs > 2e-5) { if (e.o.type === 'elektrode') e.o.state.gass = x; else e.o.state[x.sub === 'H2' ? 'H2mLs' : 'O2mLs'] = x.mLs; }
    sett.add(e.v.id);
  }
  for (const id of sett) {
    const mem = w.rt(id).mem, g = mem.elGass; let s = 0; for (const x in g) for (const q in g[x]) s += g[x][q]; mem.elBobler = s / dt; mem.elGass = undefined;
    const v = w.objekt(id) as Beholder, a = v.state.armer, mm = v.mix.state.mem;
    for (const x of ['el:anode', 'el:katode']) if (mm[x]) { mm[x] *= Math.exp((-dt * (1 + 40 * w.rt(id).stir)) / 90); if (Math.abs(mm[x]) < 1e-9) delete mm[x]; }
    skjermAvtar(v.mix, a ? Math.exp(-dt / 5400 - (dt * w.rt(id).stir) / 4) : Math.exp((-dt * (1 + 40 * w.rt(id).stir)) / 90));
    if (a) for (const x in a) { // forskjellen mellom armene jevnes ut sakte ved diffusjon, raskt ved omrøring
      a[x] *= Math.exp(-dt / 5400 - (dt * w.rt(id).stir) / 4);
      if (x !== 'H+') {
        const h = (v.mix.state.aq[x] ?? 0) / 2, over = a[x] - klem(a[x], -h, h);
        // Halogenet som har reagert med vannet, er fortsatt i den samme armen, som X⁻, XO⁻ og 2H⁺ (og motsatt vei).
        const p = Math.abs(over) > 1e-12 ? HALOGEN.find((q) => q.X2 === x || q.XO === x) : undefined;
        if (p) { const r = p.X2 === x ? 1 : -1, legg = (k: string, dn: number) => { a[k] = (a[k] ?? 0) + dn; }; legg(p.X2 === x ? p.XO : p.X2, over); legg(p.X, r * over); legg('H+', 2 * r * over); }
        a[x] -= over;
      }
    }
  }
  const med = new Set(k.el.map((e) => e.o));
  for (const o of w.objects.values()) if (o.type === 'elektrode' && !med.has(o)) { o.state.I = 0; o.state.gass = null; if (!o.parent) o.state.dybde = 0; }
}

/** Forklarer hvorfor voltmeteret viser omtrent null over to elektroder: væske som ikke leder, manglende redokspar eller like halvceller. */
function ingenSpenning(w: World, deler: Del[]): void {
  const v = deler.find((d) => d.o.type === 'multimeter' && (d.o.state.modus === 'V' || d.o.state.modus === 'mV')); if (!v || Math.abs(v.g[0].U) > 0.1) return;
  const c = celleinfo(w, v.o.id); if (c && c.E < 0.03 && c.merknad) w.meldSjelden('brudd', 60, 'info', c.merknad, v.o.id);
}

const KILDER = new Set(['stromforsyning', 'batteri', 'solcelle', 'haandgenerator']);
/**
 * Forklaring av den galvaniske cella et multimeter eller en lyspære er koblet til: halvreaksjoner, totalreaksjon og hvorfor
 * spenningen avviker fra tabellen. null når det ikke er akkurat to elektroder i kretsen.
 */
export function celleinfo(w: World, id: ObjId): Celle | null {
  const naboer = (x: ObjId) => w.tubes.filter((t) => t.med === 'ledning' && (t.fra === x || t.til === x)).map((t) => (t.fra === x ? t.til : t.fra));
  const sett = new Set<ObjId>([id]), ko = [id], el: LabObject[] = [];
  while (ko.length) for (const n of naboer(ko.pop()!)) if (!sett.has(n)) { sett.add(n); const o = w.objekt(n); if (o?.type === 'elektrode') el.push(o); else if (o && KILDER.has(o.type)) return null; else ko.push(n); }
  if (el.length !== 2) return null;
  const [a, b] = el.map((o) => { const n = nedsenket(w, o); return n && n.dyp > 0.1 ? n.v : null; });
  if (!a || !b) return null;
  const bro = w.tubes.some((t) => t.med === 'saltbro' && [t.fra, t.til].includes(a.id) && [t.fra, t.til].includes(b.id));
  const inn = (o: LabObject) => ({ sub: o.state.sub as string, belegg: { ...(o.state.belegg ?? {}) } });
  return cellespenning({ mixA: a.mix, elektrodeA: inn(el[0]), mixB: b.mix, elektrodeB: inn(el[1]), saltbro: bro });
}
