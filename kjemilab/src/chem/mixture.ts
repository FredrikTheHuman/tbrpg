/** Innholdet i en beholder: tilstand, tilsetting, uttak og avlesning. Tidsutviklingen ligger i engine.ts, utseendet i visual.ts. */
import type { Analysis, ChemEvent, Form, MixEnv, MixtureState, Reagens, Ref, SolidLump, StepResult, SubstanceId, VesselVisual } from './types.ts';
import { loselighetskurve, standardDb, type ChemDb, type StoffInfo } from './db.ts';
import type { Losning, System } from './solver.ts';
import { LN10, T0, VANN } from './thermo.ts';
import { M_LUFT, Rbar } from './gases.ts';
import { ENZYMER } from './data/reactions/felles.ts';
import { kjentLosning, nyhet, nyRuntime, step, type Runtime } from './engine.ts';
import { config } from './config.ts';
import { visual } from './visual.ts';
import { analyse } from './analyse.ts';
import { artsnavn, lagLigning, stor } from './tekst.ts';
import { erLosemiddel, utsaltet } from './utsalting.ts';

/** cm² per gram for et stoff med tetthet ca. 3 g/cm³; metaller i kjente dimensjoner er regnet ut fra geometrien. */
export const FLATE: Record<Form, number> = {
  pulver: 500, krystaller: 60, granulat: 15, biter: 5, band: 75, strimmel: 5, trad: 9, spon: 40, spiker: 1.7, stang: 0.6, plate: 2.5, folie: 50, klump: 2,
  bunnfall: 1e4, belegg: 1000, fiber: 170,
};
/** Størrelsen på krystallene FLATE.krystaller gjelder for, mm. Halvparten så store krystaller har dobbelt så stor flate per gram. */
export const KORN_MM = 0.5;
/** Eksponent for hvordan flata følger mengden når stoffet tæres: partikler 2/3, tråder 1/2, bånd og plater nesten konstant. */
const FLATEEKSP: Partial<Record<Form, number>> = { band: 0.25, strimmel: 0.2, plate: 0.2, folie: 0.2, trad: 0.5, fiber: 0.5, spiker: 0.5, stang: 0.5 };

/** Fett som danner emulsjon når det felles fra alkohol med vann. */
const EMULGERES: Record<string, string> = { triolein: 'emulgertfett' };

export const flate = (i: StoffInfo, form: Form, g: number) => (i.s.flate?.[form] ?? FLATE[form]) * g;

/** Oppslag av fase og id i en Ref. Strengene er få og går igjen i hver eneste reaksjon. */
const REF = new Map<Ref, { f: string; id: string }>();
const del = (ref: Ref) => { let d = REF.get(ref); if (!d) { const k = ref.indexOf(':'); REF.set(ref, (d = { f: ref.slice(0, k), id: ref.slice(k + 1) })); } return d; };
let kladd = new Float64Array(32);

export class Mixture {
  state: MixtureState;
  readonly db: ChemDb;
  /** Flyktige ting som ikke hører til tilstanden: bobler, flammer, hendelseslogg. */
  rt: Runtime = nyRuntime();
  private sys: System | null = null;
  private T = new Float64Array(0);
  private L: Losning | null = null;
  private lostT = NaN;
  private lostNw = NaN;

  constructor(state?: Partial<MixtureState>, db: ChemDb = standardDb()) {
    this.db = db;
    this.state = { T: 293.15, water: 0, aq: {}, org: {}, solids: [], gas: {}, mem: {}, ...state };
  }

  // ------------------------------------------------------------ likevekt og størrelser

  get harPolar(): boolean {
    if (this.state.water > 1e-12) return true;
    for (const k in this.state.aq) if (Math.abs(this.state.aq[k]) > 1e-13) return true;
    return false;
  }

  /** Systemet for komponentene som finnes nå, med totalmengdene i this.T. */
  private hentSystem(): System {
    const aq = this.state.aq;
    let n = 0, lik = this.sys !== null && this.sys.ideell === config.ideell;
    for (const k in aq) {
      if (k === 'H+') continue;
      if (aq[k] <= 0) { delete aq[k]; continue; }
      n++;
      if (lik && !this.sys!.idx.has(k)) lik = false;
    }
    if (!lik || n !== this.sys!.nc - 1) {
      const gammel = this.sys, gL = this.L;
      const ny = this.db.system(Object.keys(aq));
      this.sys = ny;
      this.T = new Float64Array(ny.nc);
      this.L = ny.ny();
      // Gode startverdier for det som var der fra før
      if (gammel && gL?.ok) for (let i = 0; i < ny.nc; i++) { const j = gammel.idx.get(ny.ids[i]); if (j !== undefined) this.L.x[i] = gL.x[j]; }
      this.lostT = NaN;
    }
    return this.sys!;
  }

  /** Oppdatert speciering for den polare fasen. Løser bare på nytt når noe er endret. */
  losning(): { sys: System; L: Losning; T: Float64Array } {
    const sys = this.hentSystem(), aq = this.state.aq, T = this.T, L = this.L!;
    let endret = Math.abs(this.state.T - this.lostT) > 0.01 || !(this.lostT > 0) || Math.abs(this.state.water - this.lostNw) > 1e-7 * this.state.water;
    let sum = 1e-9 * this.state.water;
    for (let i = 0; i < sys.nc; i++) sum += Math.abs(T[i]) * 1e-9;
    for (let i = 0; i < sys.nc; i++) {
      const v = aq[sys.ids[i]] ?? 0;
      if (v !== T[i]) {
        if (Math.abs(v - T[i]) > (i === 0 ? Math.min(sum, 1e-3 * L.n[0]) : 1e-7 * Math.abs(v))) endret = true;
      }
    }
    if (endret) {
      for (let i = 0; i < sys.nc; i++) T[i] = aq[sys.ids[i]] ?? 0;
      const V = sys.volum(T, this.state.water, this.state.T);
      sys.los(T, V, this.state.water, this.state.T, L);
      if (!L.ok) { L.x.fill(NaN); sys.los(T, V, this.state.water, this.state.T, L); }
      this.lostT = this.state.T; this.lostNw = this.state.water;
    }
    return { sys, L, T };
  }

  /** Volum polar fase, L. */
  get Vp(): number {
    if (!this.harPolar) return 0;
    const sys = this.hentSystem(); if (kladd.length < sys.nc) kladd = new Float64Array(sys.nc + 16);
    const v = kladd; for (let i = 0; i < sys.nc; i++) v[i] = this.state.aq[sys.ids[i]] ?? 0;
    return sys.volum(v, this.state.water, this.state.T);
  }
  /** Volum upolar fase, L. */
  get Vo(): number {
    let v = 0;
    for (const k in this.state.org) v += this.state.org[k] * this.db.info(k).Vm;
    return (v * (1 + 0.0011 * (this.state.T - 293.15))) / 1000;
  }
  /** mL væske */
  get volume(): number { return (this.Vp + this.Vo) * 1000; }
  /** mL fast stoff uten porer */
  get fastVolum(): number { let v = 0; for (const l of this.state.solids) v += l.mol * this.db.info(l.sub).Vm; return v; }
  /** Ingen væske, ingen faste stoffer og bare luft (eller ingenting) i gassrommet. */
  get isEmpty(): boolean {
    if (this.harPolar || this.state.solids.length) return false;
    for (const k in this.state.org) if (this.state.org[k] > 0) return false;
    let n = 0, fremmed = 0;
    for (const k in this.state.gas) { n += this.state.gas[k]; if (k !== 'N2' && k !== 'O2' && k !== 'H2O') fremmed += this.state.gas[k]; }
    return n === 0 || (fremmed < 0.01 * n && Math.abs((this.state.gas.O2 ?? 0) / n - 0.21) < 0.03);
  }

  get pH(): number | null {
    if (!this.harPolar || this.state.water < 1e-9) return null;
    const { L } = this.losning();
    return L.aw < 0.01 || L.nw < 0.031 * this.state.water ? null : -L.x[0] / LN10; // alt vannet er bundet: en smelte har ingen pH
  }

  /** Varmekapasitet J/K uten beholderen. */
  cp(): number { return this.termisk().Cp; }

  private termisk(): { H: number; Cp: number } {
    const s = this.state;
    let H = 0, Cp = 0;
    if (this.harPolar) { const { sys, L } = this.losning(); const v = new Float64Array(sys.nc); for (let i = 0; i < sys.nc; i++) v[i] = s.aq[sys.ids[i]] ?? 0; const e = sys.entalpi(v, s.water, L); H += e.H; Cp += e.Cp; }
    for (const k in s.org) { const i = this.db.info(k), n = s.org[k]; H += n * (i.Hf + (i.s.fase === 's' ? i.s.dHfus ?? 0 : 0)); Cp += n * i.Cp; }
    for (const l of s.solids) {
      const i = this.db.info(l.sub);
      H += l.mol * (i.Hf + (l.smeltet && i.s.fase === 's' ? i.s.dHfus ?? 0 : !l.smeltet && i.s.fase === 'l' ? -(i.s.dHfus ?? 0) : 0));
      if (l.sub === 'H2O') { Cp += l.mol * VANN.CpS; H += (l.mol * (VANN.Cp - VANN.CpS) * (273.15 - T0)) / 1000; } // smeltevarmen gjelder ved 0 °C
      else Cp += l.mol * i.Cp;
    }
    for (const k in s.gas) { const i = this.db.info(k), n = s.gas[k]; H += n * i.HfG; Cp += n * i.CpG; }
    return { H, Cp };
  }

  /** Beholderglassets varmekapasitet, slik step() sist fikk den. Glasset har samme temperatur som innholdet. */
  get Cves(): number { return this.state.mem._Cves ?? 0; }

  /** Total entalpi i kJ (grunnstoffene ved 25 °C = 0), medregnet beholderen. */
  entalpi(): number { const { H, Cp } = this.termisk(); return H + ((Cp + this.Cves) * (this.state.T - T0)) / 1000; }
  /** Setter temperaturen slik at entalpien blir E. */
  settEntalpi(E: number): void {
    const { H, Cp } = this.termisk(), C = Cp + this.Cves;
    if (C > 1e-9) this.state.T = Math.min(4000, Math.max(30, T0 + ((E - H) * 1000) / C));
  }

  /** Total masse i gram, også gassen. Bevart i alle operasjoner; det step() slipper ut står i rt.regnskap. */
  totalmasse(): number {
    const s = this.state; let m = s.water * VANN.M;
    for (const k in s.aq) m += s.aq[k] * this.db.spes.get(k)!.M;
    for (const k in s.org) m += s.org[k] * this.db.info(k).M;
    for (const l of s.solids) m += l.mol * this.db.info(l.sub).M;
    for (const k in s.gas) m += s.gas[k] * this.db.info(k).M;
    return m;
  }
  /** Det en vekt viser for innholdet: lufta i beholderen veier ingenting (oppdrift), en tung gass litt. */
  vekt(): number {
    let m = this.totalmasse(), n = 0;
    for (const k in this.state.gas) n += this.state.gas[k];
    // Oppdriften følger volumet, ikke mengden gass: i en tett kolbe med overtrykk veier det som er pakket inn ekstra.
    m -= Math.min(n, (1.01325 * Math.max(this.gassvolum, 1e-6)) / (Rbar * 293.15)) * M_LUFT;
    return Math.max(0, m);
  }

  // ------------------------------------------------------------ oppslag

  conc(ref: Ref): number {
    if (ref === 'H2O') return this.harPolar ? this.losning().L.nw / this.losning().L.V : 0;
    const { f, id } = del(ref);
    switch (f) {
      case 'aq': { if (!this.harPolar) return 0; const { sys, L } = this.losning(), i = sys.spIdx.get(id); return i === undefined ? 0 : L.n[i] / L.V; }
      case 'org': { const n = this.state.org[id]; return n ? n / this.Vo : 0; }
      case 'g': return ((this.state.gas[id] ?? 0) * Rbar * this.state.T) / this.gassvolum;
      default: return this.state.solids.some((l) => l.sub === id) ? 1 : 0;
    }
  }
  /** Mol totalt. For komponenter: alle former i den polare fasen; for sekundære species: bare den ene formen. */
  mol(ref: Ref): number {
    if (ref === 'H2O') return this.state.water;
    const { f, id } = del(ref);
    switch (f) {
      case 'aq': {
        if (id === 'H+') return Math.max(this.state.aq['H+'] ?? 0, this.conc(ref) * this.Vp);
        if (this.db.comp.has(id)) return this.state.aq[id] ?? 0;
        return this.conc(ref) * (this.harPolar ? this.losning().L.V : 0);
      }
      case 'org': return this.state.org[id] ?? 0;
      case 'g': return this.state.gas[id] ?? 0;
      default: { let n = 0; for (const l of this.state.solids) if (l.sub === id) n += l.mol; return n; }
    }
  }
  /** Mol nøytrale, vannløselige molekyler i den polare fasen (alkoholer, sukker …). */
  antallLost(): number { let n = 0; for (const k in this.state.aq) if (this.db.comp.get(k)!.charge === 0) n += this.state.aq[k]; return n; }
  areal(sub: SubstanceId): number {
    let a = 0;
    // Pulver rørt inn i fett (sinkoksid i vaselin) har nesten ingen flate mot vannet. En hundredel er et anslag.
    for (const l of this.state.solids) if (l.sub === sub) a += l.paa && l.paa !== sub && this.db.info(l.paa).s.org ? 0.01 * l.area : l.area;
    return a;
  }
  /** L gassrom over væsken, fra siste step(). */
  get gassvolum(): number { return Math.max(1e-4, (this.rt.kapasitet ?? this.volume / 500 + 0.05) - (this.volume + this.fastVolum) / 1000); }

  // ------------------------------------------------------------ tilsetting

  /** Tilsett reagens (blander inn, justerer T etter entalpien). */
  add(r: Reagens): void { this.merge(Mixture.fraReagens(r, this.db)); }

  /** Lager en blanding av det brukeren ba om. */
  static fraReagens(r: Reagens, db: ChemDb = standardDb()): Mixture {
    const i = db.info(r.sub), s = i.s, m = new Mixture({ T: 273.15 + (r.sub === 'H2O' && r.form ? Math.min(0, r.T ?? 0) : r.T ?? s.hylleT ?? 20) }, db);
    let mL = r.mL ?? (r.drops !== undefined ? r.drops * 0.05 : undefined);
    let M = r.M;
    // Indikatorer og salter tilsatt i mL eller dråper uten konsentrasjon: den vanligste løsningen på hylla.
    if (mL !== undefined && M === undefined && r.pst === undefined && !s.blanding && s.fase !== 'l' && s.aq && s.losning) M = s.losning.vanlige[0] ?? s.losning.konsentrert;

    if (s.blanding) {
      const b = s.blanding, per = b.per === 'L' ? 1000 * (b.tetthet ?? 1) : 100;
      const g = r.g ?? (mL !== undefined ? mL * (b.tetthet ?? s.tetthet ?? 1) : (r.mol ?? 0) * 18), f = g / per;
      const deler = b.deler.map((d) => { const di = db.info(d.sub); return { di, n: d.mol ?? (d.g ?? 0) / di.M, form: d.form, paa: d.paa }; });
      if (s.fase === 's' && deler.length > 3 && deler.some((d) => d.di.s.id !== 'stivelse' && d.di.s.klasse.includes('biomolekyl')) && !deler.some((d) => d.di.s.id === 'NaHCO3')) for (const { di } of deler) m.rt.deler.set(di.s.id, { id: s.id, navn: s.navn });
      const rest = per - deler.reduce((q, d) => q + d.n * d.di.M, 0);
      // Oljer og andre vannfrie væsker: alt ligger i den upolare fasen.
      const torr = s.fase !== 's' && rest < 1e-3 * per && !b.deler.some((d) => d.sub === 'H2O');
      for (const { di, n, form, paa } of deler) {
        if (form) m.leggFast({ sub: di.s.id, mol: n * f, form, area: flate(di, form, n * f * di.M), susp: s.fase === 's' ? 0 : 1, ...(paa ? { paa } : {}) });
        else if (torr) m.state.org[di.s.id] = (m.state.org[di.s.id] ?? 0) + n * f;
        else m.leggInn(di, n * f, s.fase === 's' ? undefined : 'løst');
      }
      if (s.fase !== 's' && !torr && rest > 0) m.state.water += (rest * f) / VANN.M;
      return m;
    }
    if (M !== undefined || r.pst !== undefined) {
      if (!s.aq) throw new Error(`${stor(s.navn)} løses ikke i vann og finnes ikke som vannløsning.`);
      if (M !== undefined) {
        let n = r.mol ?? (mL !== undefined ? (M * mL) / 1000 : 0), V = mL !== undefined ? mL / 1000 : M > 0 ? n / M : 0;
        // Mer enn det som kan løse seg, står som eget stoff i den mettede løsningen, og tar sin del av volumet.
        const c = db.metning(i, m.state.T);
        if (V > 0 && n > 1.05 * c * V) {
          if (s.fase === 'g') m.leggInn(i, n - c * V);
          else { const rest = Math.min((n - c * V) / Math.max(1 - (c * i.Vm) / 1000, 0.05), (950 * V) / i.Vm); m.overskudd(i, rest); V -= (rest * i.Vm) / 1000; }
          n = c * V;
        }
        m.leggInn(i, n, 'løst');
        const bundet = m.state.water;
        m.state.water = m.vannTilVolum(V, bundet);
        const hyd = ({ Cl2: ['Cl-', 'ClO-', 4.5e-4], Br2: ['Br-', 'BrO-', 3.5e-9] } as Record<string, [string, string, number]>)[r.sub];
        if (hyd && n > 0 && V > 0) {
          // Klorvann og bromvann på flaske er i likevekt: X₂ + H₂O ⇌ HXO + H⁺ + X⁻ (brom: pK 8,46 ved I = 0, Beckwith, Wang og Margerum 1996)
          const [hal, hyp, K] = hyd;
          let a = 0, b = n / V;
          for (let k = 0; k < 50; k++) { const c = 0.5 * (a + b), q = Math.sqrt(c), lg = 1.018 * (q / (1 + q) - 0.3 * c); if (c ** 3 < K * 10 ** lg * (n / V - c)) a = c; else b = c; }
          const x = a * V, q = m.state.aq; q[r.sub] -= x; q[hal] = (q[hal] ?? 0) + x; q[hyp] = (q[hyp] ?? 0) + x; q['H+'] = (q['H+'] ?? 0) + 2 * x; m.state.water -= x;
          if (r.sub === 'Cl2') m.state.mem.klorvann = 1;
        }
        if (r.g !== undefined && mL === undefined && r.mol === undefined) {
          // Gitt masse av løsningen: lag 1 L og skaler.
          const en = Mixture.fraReagens({ sub: r.sub, M, mL: 1000, T: r.T }, db);
          return en.takeVolume((1000 * r.g) / en.totalmasse());
        }
      } else {
        const p = Math.min(100, Math.max(0, r.pst!)), n = p / i.M;
        const c = db.metning(i, m.state.T), lost = i.s.aq!.s ? (loselighetskurve(i.s.aq!.s, m.state.T - 273.15) * (100 - p)) / 100 / i.M : c * 0.001 * (100 - p);
        if (n > 1.05 * lost) m.overskudd(i, n - lost);
        m.leggInn(i, n > 1.05 * lost ? lost : n, 'løst');
        m.state.water += (100 - p) / VANN.M;
        const f = r.g !== undefined ? r.g / 100 : mL !== undefined ? mL / (m.volume + m.fastVolum) : (r.mol ?? 0) / (n || 1);
        m.skaler(f);
      }
      return m;
    }
    let n = r.mol ?? (r.g !== undefined ? r.g / i.M : undefined);
    if (n === undefined) n = s.fase === 'g' ? ((mL ?? 0) / 1000) * 1.01325 / (Rbar * m.state.T) : (mL ?? 0) / i.Vm;
    m.leggInn(i, n, undefined, r.form);
    return m;
  }

  /** Legger inn rent stoff i riktig fase, uten varmeregnskap. */
  private leggInn(i: StoffInfo, n: number, som?: 'løst', form?: Form): void {
    if (!(n > 0)) return;
    const s = this.state, d = i.s;
    if (som === 'løst' && !d.aq && d.fase === 'l' && d.id !== 'H2O') { s.org[d.id] = (s.org[d.id] ?? 0) + n; return; }
    if (d.id === 'H2O' && !form && (som || s.T >= 273.15)) { s.water += n; return; }
    if ((som === 'løst' || (d.fase === 'l' && i.blandbar)) && d.aq && !(form && !som)) {
      for (const k in d.aq.stoich) s.aq[k] = (s.aq[k] ?? 0) + n * d.aq.stoich[k];
      s.water += n * (d.aq.h2o ?? 0);
      return;
    }
    if (d.fase === 'g') { s.gas[d.id] = (s.gas[d.id] ?? 0) + n; return; }
    if (d.fase === 'l' && d.id !== 'H2O' && !d.metallisk && !form) { s.org[d.id] = (s.org[d.id] ?? 0) + n; return; }
    const f = (form && form in FLATE ? form : undefined) ?? d.former[0] ?? (d.fase === 'l' ? 'biter' : 'pulver');
    this.leggFast({ sub: d.id, mol: n, form: f, area: flate(i, f, n * i.M), susp: 0, smeltet: d.fase === 'l' && d.metallisk ? true : undefined });
  }

  /** Det en for sterk løsning ikke holder på, er finkornet som et bunnfall og løser seg fort når det får noe å løse seg i (jod i kaliumjodid). */
  private overskudd(i: StoffInfo, n: number): void {
    if (i.s.fase !== 's') this.leggInn(i, n);
    else this.leggFast({ sub: i.s.id, mol: n, form: 'pulver', area: flate(i, 'bunnfall', n * i.M), susp: 0 });
  }

  /** Vannmengden som gir akkurat volumet V (L) med det som alt er løst. */
  private vannTilVolum(V: number, min: number): number {
    const lag = this.state.water, f = (w: number) => { this.state.water = w; return this.Vp - V; };
    let a = Math.max(0, min), b = V * 60 + a + 1e-9;
    if (f(a) >= 0) { this.state.water = lag; return a; }
    for (let k = 0; k < 60 && b - a > 1e-13 * b; k++) {
      const fa = f(a), fb = f(b);
      let m = a - (fa * (b - a)) / (fb - fa);
      if (!(m > a && m < b) || k % 4 === 3) m = 0.5 * (a + b);
      if (f(m) < 0) a = m; else b = m;
    }
    this.state.water = lag;
    return 0.5 * (a + b);
  }

  private skaler(f: number): void {
    const s = this.state;
    s.water *= f;
    for (const k in s.aq) s.aq[k] *= f;
    for (const k in s.org) s.org[k] *= f;
    for (const l of s.solids) { l.mol *= f; l.area *= f; }
    for (const k in s.gas) s.gas[k] *= f;
    this.rt.stille = false;
  }

  /** Slår sammen klumper av samme stoff, form og underlag. */
  leggFast(l: SolidLump): void {
    if (!(l.mol > 0)) return;
    for (const q of this.state.solids) if (q.sub === l.sub && q.form === l.form && q.paa === l.paa && !q.smeltet === !l.smeltet) {
      const n = q.mol + l.mol;
      q.susp = (q.susp * q.mol + l.susp * l.mol) / n;
      q.mol = n; q.area += l.area;
      return;
    }
    this.state.solids.push(l);
  }
  /** Fjerner dn mol av et fast stoff, fordelt etter flate, og krymper flata. */
  taFast(sub: SubstanceId, dn: number, valg: (l: SolidLump) => boolean = () => true): void {
    let rest = dn;
    for (let runde = 0; runde < 4 && rest > 0; runde++) {
      const ls = this.state.solids.filter((l) => l.sub === sub && l.mol > 0 && valg(l));
      let A = 0; for (const l of ls) A += l.area + 1e-12;
      if (!ls.length) break;
      const d = rest;
      for (const l of ls) {
        const t = Math.min(l.mol, (d * (l.area + 1e-12)) / A), f = 1 - t / l.mol;
        l.area *= Math.pow(f, FLATEEKSP[l.form] ?? 2 / 3);
        l.mol = f <= 1e-9 ? 0 : l.mol - t;
        rest -= t;
      }
      if (rest < 1e-9 * dn) break;
    }
    this.ryddFast();
  }
  ryddFast(): void {
    const s = this.state.solids;
    for (let i = s.length - 1; i >= 0; i--) if (!(s[i].mol > 1e-12)) s.splice(i, 1);
    for (const l of s) if (l.paa && !s.some((q) => q.sub === l.paa)) { delete l.paa; if (l.form === 'belegg') l.form = 'bunnfall'; }
  }

  /** T i kelvin. Utelatt: samme temperatur som innholdet. */
  addGas(sub: SubstanceId, mol: number, T?: number): void {
    if (!(mol > 0)) return;
    const m = new Mixture({ T: T ?? this.state.T, gas: { [sub]: mol } }, this.db);
    this.merge(m);
  }

  /** Slå sammen med en annen blanding. Entalpien bevares; nøytralisasjon meldes som hendelse i neste step(). */
  merge(m: Mixture): void {
    const s = this.state, t = m.state;
    const nyLosning = !this.harPolar && m.harPolar && !s.solids.length;
    const E = this.entalpi() + m.entalpi() - (m.Cves * (t.T - T0)) / 1000;
    const vaatt = this.harPolar && m.harPolar;
    const for1 = vaatt ? this.arter() : null, for2 = vaatt ? m.arter() : null;
    const T1 = s.T, cFor = vaatt ? this.cSvovelsyre() : 0, cInn = vaatt ? m.cSvovelsyre() : 0;
    nyhet(this, m);
    for (const id in ENZYMER) { const k = 'enz:' + id, r = ENZYMER[id].ref; if (s.mem[k] === undefined && t.mem[k] === undefined) continue; const a = this.mol(r), b = m.mol(r); if (a + b > 0) s.mem[k] = (a * (s.mem[k] ?? 1) + b * (t.mem[k] ?? 1)) / (a + b); else delete s.mem[k]; }
    s.water += t.water;
    for (const k in t.aq) s.aq[k] = (s.aq[k] ?? 0) + t.aq[k];
    for (const k in t.org) if (t.org[k] > 0) s.org[k] = (s.org[k] ?? 0) + t.org[k];
    for (const k in t.gas) if (t.gas[k] > 0) s.gas[k] = (s.gas[k] ?? 0) + t.gas[k];
    if (t.T > 523 && t.T > s.T + 150 && m.mol('s:CuO') > 0) s.mem.glovarmt = t.T - 273.15; // stykket er varmt et øyeblikk etter at det er dyppet
    for (const l of t.solids) this.leggFast({ ...l });
    for (const k in t.mem) if (k[0] !== '_' && !k.startsWith('enz:') && s.mem[k] === undefined) s.mem[k] = t.mem[k];
    this.fordelVaesker();
    s.T = T1 || t.T;
    for (let k = 0; k < 3; k++) { const f = s.T; this.settEntalpi(E); if (Math.abs(s.T - f) < 0.02) break; }
    this.rt.stille = false;
    if (for1 && for2) { this.meldNoytralisasjon(for1, for2); this.meldFortynning(T1, m, cFor, cInn); }
    if (nyLosning) kjentLosning(this);
  }

  /** Uten nevneverdig vann blander alkoholer og liknende seg med den upolare væsken; med vann går de tilbake til vannfasen. */
  fordelVaesker(): void {
    const s = this.state;
    let nOrg = 0, polarI = false;
    for (const k in s.org) { nOrg += s.org[k]; if (this.db.info(k).blandbar) polarI = true; }
    if (!nOrg) return;
    let n = 0;
    for (const k in s.aq) { if (this.db.comp.get(k)!.charge !== 0 && Math.abs(s.aq[k]) > 1e-9) { n = -1; break; } n += s.aq[k]; }
    if (n > 0 && s.water < 0.1 * n) {
      for (const k in s.aq) { const st = this.db.spes.get(k)!.stoff; if (st && this.db.info(st).blandbar) { s.org[st] = (s.org[st] ?? 0) + s.aq[k]; delete s.aq[k]; } }
    } else if (polarI && s.water > 0.1 * nOrg) {
      // Fett løst i mye etanol rekker ikke å samle seg når vannet kommer til. Det blir hengende igjen som en melkehvit emulsjon.
      let gA = 0; for (const k in s.org) if (this.db.info(k).blandbar) gA += s.org[k] * this.db.info(k).M;
      for (const k in s.org) if (EMULGERES[k] && this.db.comp.has(EMULGERES[k]) && s.org[k] * this.db.info(k).M < 0.2 * gA) { s.aq[EMULGERES[k]] = (s.aq[EMULGERES[k]] ?? 0) + s.org[k]; delete s.org[k]; }
      const oppe = n < 0 ? utsaltet(this) : 0; // det saltet holder ute av vannet, blir liggende øverst
      for (const k in s.org) { const i = this.db.info(k); if (i.blandbar && oppe > 0 && erLosemiddel(k)) { const tot = s.org[k] + (s.aq[k] ?? 0); s.org[k] = oppe * tot; s.aq[k] = tot - s.org[k]; } else if (i.blandbar) { for (const c in i.s.aq!.stoich) s.aq[c] = (s.aq[c] ?? 0) + s.org[k] * i.s.aq!.stoich[c]; delete s.org[k]; } }
    }
  }

  /** mol av hver species, til sammenlikning før/etter blanding. */
  arter(): Map<string, number> {
    const m = new Map<string, number>();
    if (!this.harPolar) return m;
    const { sys, L } = this.losning();
    for (let i = 0; i < sys.ns; i++) m.set(sys.species[i], L.n[i]);
    return m;
  }

  /** mol/L svovelsyre som ikke er nøytralisert, regnet av totalmengdene. */
  private cSvovelsyre(): number { const q = this.state.aq, n = Math.min(q['SO4-2'] ?? 0, (q['H+'] ?? 0) / 1.5); return n > 0 ? n / this.Vp : 0; }

  /** Vann i konsentrert svovelsyre koker lokalt. Syre i vann blir bare varmt. */
  private meldFortynning(T1: number, inn: Mixture, cFor: number, cInn: number): void {
    const rt = this.rt;
    // Over 11 mol/L (65 %) koker blandingen der den første vannmengden treffer syra.
    if (cFor > 11 && cInn < 6 && inn.state.water > 1e-3) rt.meld({ t: rt.t, kind: 'fare', id: 'fare:vann-i-syre', navn: 'Vann i konsentrert syre', type: ['syre-base'], tekst: 'Hell aldri vann i konsentrert syre. Det kan koke lokalt og sprute. Hell syra langsomt i vannet.', forklaring: 'Syra binder vann, og det frigjør mye varme. Vannet er lettere enn syra og legger seg øverst, så varmen samler seg i et tynt lag.' }, 1, 0);
    // Temperaturstigningen samles opp mens syra renner i.
    // Konsentrert syre i en vannfri væske (iseddik, metansyre) blander seg uten at det er vann å fortynne i.
    else if (cInn > 11 && cFor < 6 && this.state.T > T1 && this.state.water - inn.state.water > 0.05) rt.meld({ t: rt.t, kind: 'opplosning', id: 'fortynning:syre', navn: 'Fortynning av syre', type: ['syre-base'], tekst: 'Syra blander seg med vannet, og løsningen blir varm.', forklaring: 'Syra binder vann, og det frigjør varme. Vannet rundt tar imot varmen når syra helles i vannet i en tynn stråle.' }, this.state.T - T1, 4);
  }

  private meldNoytralisasjon(a: Map<string, number>, b: Map<string, number>): void {
    const e = this.arter(), d = (k: string) => (e.get(k) ?? 0) - (a.get(k) ?? 0) - (b.get(k) ?? 0);
    const h = -d('H+'), o = -d('OH-'), terskel = 1e-6;
    if (Math.max(h, o) < terskel) return;
    const legg = (ligning: string, mol: number, tekst: string) => {
      const ev: ChemEvent = { t: this.rt.t, kind: 'reaksjon', id: 'noytralisasjon', navn: 'Nøytralisasjon', type: ['syre-base'], mol, ligning, tekst, forklaring: 'Et proton overføres fra syren til basen. Reaksjonen frigjør varme.' };
      this.rt.meld(ev, mol, undefined, 'noytralisasjon ' + ligning); // karbonat og hydrogenkarbonat tar imot hvert sitt proton
    };
    const kjerne = (st: Record<string, number>) => Object.keys(st).filter((k) => k !== 'H+').map((k) => k + st[k]).sort().join(), art = (id: string) => this.db.spes.get(id)!, nH = (id: string) => art(id).stoich['H+'] ?? 0;
    /** Den korresponderende syra eller basen som det er blitt mest av. */
    const maken = (fra: string): [string, number] => { let til = '', best = 0; for (const id of e.keys()) if (id !== fra && d(id) > best && kjerne(art(id).stoich) === kjerne(art(fra).stoich)) { best = d(id); til = id; } return [til, best]; };
    const surest = (a.get('H+') ?? 0) >= (b.get('H+') ?? 0) ? a : b;
    // Indikatorer (omslaget meldes som fargeskifte) og metallioner som danner hydroksidkomplekser, er ikke det vi mener med nøytralisasjon.
    const utenom = (fra: string, til: string) => Object.keys(art(fra).stoich).some((k) => this.db.indikatorer.has(k) || (k !== 'H+' && this.db.comp.get(k)!.charge > 0 && art(til).h2o !== art(fra).h2o));
    // Svak syre og svak base: nesten alle protonene går rett fra molekyl til molekyl, og H₃O⁺ og OH⁻ er bare en liten del.
    const side = (l: Map<string, number>, tegn: number) => {
      let fra = '', til = '', n = 0;
      for (const id of l.keys()) if (id !== 'H+' && id !== 'OH-' && -d(id) > n && l.get(id)! > 0.5 * ((a.get(id) ?? 0) + (b.get(id) ?? 0)) && kjerne(art(id).stoich)) { const [t] = maken(id); if (t && tegn * (nH(t) - nH(id)) > 0 && !utenom(id, t)) { fra = id; til = t; n = -d(id); } }
      return { fra, til, n, z: fra ? Math.abs(nH(til) - nH(fra)) : 0 };
    };
    const s = side(surest, -1), q = side(surest === a ? b : a, 1);
    if (Math.min(s.n * s.z, q.n * q.z) > 3 * Math.max(h, o)) {
      const f = s.z === q.z ? s.z : 1, st: Record<string, number> = {}, til = (k: string, v: number) => { st[k] = (st[k] ?? 0) + v; };
      til('aq:' + s.fra, -q.z / f); til('aq:' + s.til, q.z / f); til('aq:' + q.fra, -s.z / f); til('aq:' + q.til, s.z / f);
      til('H2O', ((art(s.fra).h2o - art(s.til).h2o) * q.z + (art(q.fra).h2o - art(q.til).h2o) * s.z) / f);
      return legg(lagLigning(st), Math.min(s.n, q.n), `${stor(artsnavn(art(s.fra).navn))} avgir protoner til ${artsnavn(art(q.fra).navn)}.`);
    }
    if (Math.min(h, o) > 0.5 * Math.max(h, o)) return legg('H₃O⁺(aq) + OH⁻(aq) → 2H₂O(l)', Math.min(h, o), 'Syren og basen nøytraliserer hverandre.');
    // Svak syre + OH⁻ eller svak base + H⁺: finn paret som har skiftet mest.
    let fra = '', mx = 0;
    for (const id of e.keys()) { const x = -d(id); if (id !== 'H+' && id !== 'OH-' && x > mx) { mx = x; fra = id; } }
    if (!fra || mx < 0.3 * Math.max(h, o)) return;
    const sf = art(fra);
    const [til, best] = maken(fra);
    if (!til || !kjerne(sf.stoich) || utenom(fra, til)) return;
    const st2 = art(til), dh = (st2.stoich['H+'] ?? 0) - (sf.stoich['H+'] ?? 0), dw = st2.h2o - sf.h2o;
    // Syre og base må komme fra hver sin løsning. Når svovelsyre fortynnes, skifter sulfat og hydrogensulfat plass uten at noe nøytraliseres.
    if ((((h > o) === (surest === a) ? a : b).get(fra) ?? 0) > 0.5 * ((a.get(fra) ?? 0) + (b.get(fra) ?? 0))) return;
    // Svovelsyre i en sulfatløsning: syra har alt samme par, så dette er en blanding og ikke en nøytralisasjon.
    if (h > o && (surest.get(til) ?? 0) > best) return;
    // Korresponderende base til en sterk syre (Cl⁻, NO₃⁻) tar ikke opp protoner i det eleven vil kalle en nøytralisasjon.
    const lgK = (id: string) => this.db.data.species.find((q) => q.id === id)?.logK ?? 0;
    if (h > o && dh > 0 && lgK(til) < lgK(fra)) return;
    // Et spor av den korresponderende basen i en svak syre (metanoat i metansyre) er ikke en nøytralisasjon: syra var der fra før.
    const kilde = (h > o) === (surest === a) ? b : a;
    let familie = 0;
    for (const id of kilde.keys()) if (kjerne(art(id).stoich) === kjerne(art(fra).stoich)) familie += kilde.get(id)!;
    if (familie > 0 && (kilde.get(fra) ?? 0) < 0.2 * familie) return;
    if (h > o && dh > 0) legg(lagLigning({ ['aq:' + fra]: -1, 'aq:H+': -dh, ['aq:' + til]: 1, H2O: -dw }), h / dh, `${stor(artsnavn(sf.navn))} tar opp protoner fra syren.`);
    else if (o >= h && dh < 0) legg(lagLigning({ ['aq:' + fra]: -1, 'aq:H+': -dh, ['aq:' + til]: 1, H2O: -dw }, { basisk: true }), o / -dh, `${stor(artsnavn(sf.navn))} avgir protoner til basen.`);
  }

  // ------------------------------------------------------------ uttak

  /** Ta ut `mL`. Uten fase: homogent. 'topp'/'bunn': lag for lag etter tetthet. medFast: true tar bunnfallet med, false holder også det svevende igjen (filtrering). */
  takeVolume(mL: number, opt: { fase?: 'polar' | 'upolar' | 'topp' | 'bunn'; medFast?: boolean } = {}): Mixture {
    const ut = new Mixture({ T: this.state.T }, this.db), s = this.state, u = ut.state;
    for (const k in s.mem) if (k[0] !== '_') u.mem[k] = s.mem[k];
    const Vp = this.Vp * 1000, Vo = this.Vo * 1000, V = Vp + Vo;
    if (!(mL > 0) || !(V > 0)) return ut;
    mL = Math.min(mL, V);
    let p = 0, o = 0;
    if (!opt.fase) { p = o = mL / V; }
    else {
      const overst = this.tetthetOrg() < this.tetthetPolar() ? 'upolar' : 'polar';
      const annen = (f: string) => (f === 'polar' ? 'upolar' : 'polar');
      const rek = opt.fase === 'topp' ? [overst, annen(overst)] : opt.fase === 'bunn' ? [annen(overst), overst] : [opt.fase];
      let rest = mL;
      for (const f of rek) { const v = f === 'polar' ? Vp : Vo, t = Math.min(v, rest); if (v > 0) { if (f === 'polar') p = t / v; else o = t / v; } rest -= t; }
    }
    if (p > 1 - 1e-9) p = 1; if (o > 1 - 1e-9) o = 1;
    if (p > 0) {
      u.water = s.water * p; s.water = p === 1 ? 0 : s.water - u.water;
      for (const k in s.aq) { u.aq[k] = s.aq[k] * p; if (p === 1) delete s.aq[k]; else s.aq[k] -= u.aq[k]; }
    }
    if (o > 0) for (const k in s.org) { u.org[k] = s.org[k] * o; if (o === 1) delete s.org[k]; else s.org[k] -= u.org[k]; }
    if (opt.medFast !== false) {
      const f = mL / V;
      for (const l of s.solids) {
        if (l.paa || (opt.medFast !== true && l.susp <= 0)) continue;
        const a = opt.medFast === true ? f : l.susp * f;
        const t = { ...l, mol: l.mol * a, area: l.area * a, susp: opt.medFast === true ? l.susp : 1 };
        if (t.mol <= 0) continue;
        ut.leggFast(t);
        l.mol -= t.mol; l.area -= t.area;
        if (opt.medFast !== true) l.susp = a >= 1 ? 0 : (l.susp * (1 - f)) / (1 - a);
      }
      this.ryddFast();
    }
    this.rt.stille = false;
    return ut;
  }

  /** Ta ut fast stoff (g utelatt = alt). Belegg følger med underlaget sitt. */
  takeSolid(sub: SubstanceId, g?: number): Mixture {
    const ut = new Mixture({ T: this.state.T }, this.db), tot = this.mol('s:' + sub), M = this.db.info(sub).M;
    const f = g === undefined ? 1 : Math.min(1, tot > 0 ? g / M / tot : 0);
    if (!(f > 0)) return ut;
    for (const l of [...this.state.solids]) if (l.sub === sub || l.paa === sub) {
      ut.leggFast({ ...l, mol: l.mol * f, area: l.area * f, susp: 0 });
      l.mol = f === 1 ? 0 : l.mol * (1 - f); l.area *= 1 - f;
    }
    this.ryddFast();
    this.rt.stille = false;
    return ut;
  }

  /** Kondensat av damp (gasOut fra step). Gasser som ikke kondenserer ved T (°C) blir liggende som gass. */
  static fraDamp(gass: Record<SubstanceId, number>, T = 20, db: ChemDb = standardDb()): Mixture {
    const m = new Mixture({ T: 273.15 + T }, db);
    for (const k in gass) { const i = db.info(k); if (i.s.fase === 'g') m.state.gas[k] = (m.state.gas[k] ?? 0) + gass[k]; else m.leggInn(i, gass[k]); }
    return m;
  }

  tetthetPolar(): number {
    const V = this.Vp * 1000; if (!V) return Infinity;
    let m = this.state.water * VANN.M;
    for (const k in this.state.aq) m += this.state.aq[k] * this.db.spes.get(k)!.M;
    return m / V;
  }
  tetthetOrg(): number {
    const V = this.Vo * 1000; if (!V) return 0;
    let m = 0;
    for (const k in this.state.org) m += this.state.org[k] * this.db.info(k).M;
    return m / V;
  }

  // ------------------------------------------------------------ tid, avlesning, utseende

  step(dt: number, env: Partial<MixEnv> = {}): StepResult { return step(this, dt, env); }
  analyse(): Analysis { return analyse(this); }
  visual(cm: number, env?: Partial<MixEnv>): VesselVisual { return visual(this, cm, env); }
  clone(): Mixture { const m = new Mixture(structuredClone(this.state), this.db); m.rt.kapasitet = this.rt.kapasitet; return m; }
}

