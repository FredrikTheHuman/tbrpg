/**
 * Likevektsløseren: tablåmetoden. Ukjente er ln a for hver komponent; hver komponent har en massebalanse.
 *
 * Residualet er ln(P/N), der P samler alle positive og N alle negative ledd i balansen. Da er problemet nesten lineært også
 * når startgjetningen er mange tierpotenser unna, og Newton konvergerer på få steg. Skulle det svikte, faller vi tilbake på
 * minimering av den konvekse funksjonen Σn(x) − T·x, som alltid har ett minimum.
 *
 * Mettede faste faser legges til som ekstra ukjente mengder m med ligningen IAP = K (aktivt sett).
 */
import type { ChemDb, StoffInfo } from './db.ts';
import { config } from './config.ts';
import { K_BLANDEVARME, LN10, R, rhoVann, STERK_BASE, SYREANION, blandingsvolum, T0, VANN } from './thermo.ts';

export interface Losning {
  /** ln aktivitet for komponentene */
  x: Float64Array;
  /** mol av hver species: først komponentene (fritt), så de sekundære */
  n: Float64Array;
  /** ln γ per species */
  lg: Float64Array;
  I: number;
  /** vannaktivitet og mol fritt vann */
  aw: number;
  nw: number;
  /** L */
  V: number;
  iter: number;
  ok: boolean;
  /** ln-tillegget til halogenidenes aktivitet per enhet av HALOGENID, fra H⁺ i sterk syre */
  hal: number;
}

/** Fast fase kompilert mot et System. */
export interface FastFase { info: StoffInfo; nu: Float64Array; h2o: number; /** Σ ν·ε for halogenidene, se HALOGENID */ hal: number; /** se HYDRATISERT */ vut: number }

const MAKS_ITER = 100;
/** Når nesten alt vannet er bundet som OH⁻, er blandingen en smelte eller en grøt. Gulvet holder regningen stabil der modellen uansett ikke gjelder. */
const FRITT_MIN = 0.03;

/**
 * Davies gjelder ikke i konsentrert syre: middelaktiviteten i saltsyre er 1,3 ved 3 mol/kg, 3,2 ved 6 og 17 ved 12 (Robinson og Stokes).
 * SIT-leddet ε(H⁺,X⁻)·m(H⁺) gir de tallene. Det er lagt til per halogenid i faste stoffer og metallkomplekser, der det betyr noe:
 * natriumklorid felles av konsentrert saltsyre, og klorkomplekser dannes over 6 mol/L. pH er fortsatt −lg c·γ(Davies).
 */
const HALOGENID: Record<string, number> = { 'Cl-': 0.12, 'Br-': 0.15, 'I-': 0.18 };
/**
 * Klorider av små, sterkt hydratiserte metallioner holder seg langt mer løselige i saltsyre enn NaCl og BaCl₂: blandes mettet manganklorid
 * med konsentrert saltsyre, blir løsningen klar. Anslag: en sjettedel av leddet, som gir et par mol/L CaCl₂ i 25 % HCl.
 */
const HYDRERT_DEL = 1 / 6;
const mSyre = (nH: number, nw: number) => (nw > 1e-12 && nH > 0 ? LN10 * Math.max(0, Math.min(nH / (nw * 0.018015), 20) - 0.5) : 0);
/** Så tørt at krystallvann forsvinner av seg selv blir det ikke i en blanding med annet løsemiddel: saltet blir liggende. */
const LNAW_HYDRAT = Math.log(0.3);
/** Gulv for vannaktiviteten i leddet for vannUt. */
const LNAW_MIN = Math.log(0.02);
/**
 * Aceton danner ikke hydrogenbindinger til kloridionet, som derfor er mye mer reaktivt der enn i vann og etanol: overføringsenergien fra vann er
 * 57 kJ/mol i aceton og 20 i etanol (Marcus 1985). Leddet per kloridion øker med volumandelen; potensen er tilpasset at 0,02 mol/L CoCl₂ er rosa i
 * 50 % og blå i 80 % aceton (anslag). Tiocyanat regnes likt: Co(SCN)₄²⁻ er ustabilt i vann, men blått i et like stort volum aceton (Vogel).
 */
const aprotLedd = (phi: number) => Math.min(8, 23 * phi ** 5);
/**
 * Små, høyt ladde metallioner løses med seks vannmolekyler rundt seg. I konsentrert svovelsyre er vannet opptatt, og sulfatene deres er nesten uløselige
 * (kobbersulfat blir liggende hvitt). Anslag: 0,5 i ln per vannmolekyl og per mol/kg H⁺ over 13, dvs. fra ca. 55 % svovelsyre og oppover.
 */
const HYDRATISERT = new Set(['Mg+2', 'Al+3', 'Cr+3', 'Mn+2', 'Fe+2', 'Fe+3', 'Co+2', 'Ni+2', 'Cu+2', 'Zn+2']);
const torrhet = (hal: number) => 0.5 * Math.max(0, hal / LN10 - 12.5);

export class System {
  readonly ids: string[];
  readonly idx = new Map<string, number>();
  readonly nc: number;
  readonly ns: number;
  /** Bygd for skolemodellen, uten ionepar. */
  readonly ideell = config.ideell;
  /** id for alle species, komponentene først */
  readonly species: string[];
  readonly spIdx = new Map<string, number>();
  readonly z: Float64Array;
  private readonly start: Int32Array;
  private readonly kol: Int32Array;
  private readonly nu: Float64Array;
  readonly h2o: Float64Array;
  private readonly logK: Float64Array;
  readonly dH: Float64Array;
  /** Σ ν·ε for halogenidene i metallkompleksene */
  private readonly hal: Float64Array;
  /** se vannUt i types.ts */
  private readonly vut: Float64Array;
  /** antall Cl⁻ i kompleksene med vannUt, og SCN⁻ i tetratiocyanatokoboltat */
  private readonly zCl: Float64Array;
  private readonly iAceton: number;
  private readonly lnK: Float64Array;
  private lnKT = NaN;
  readonly db: ChemDb;
  /** per komponent */
  readonly vol: Float64Array;
  readonly cp: Float64Array;
  readonly Hf: Float64Array;
  private readonly zc: Float64Array;
  private readonly syre: ({ A: number; k: number; dv0: number; dv1: number } | null)[];
  private readonly svakKat: boolean[];
  /** cm³ per proton som bindes til anionet av en svak syre */
  private readonly dvH: Float64Array;
  private readonly dvVann: Float64Array;
  /** Hf(væske) − Hf(aq) for blandbare væsker */
  private readonly dHblande: Float64Array;
  private readonly harVE: boolean[];
  /** Indeks til nøytrale molekyler som er en flyktig væske (Raoult) */
  readonly faste: FastFase[];
  private A: Float64Array;
  private b: Float64Array;
  private P: Float64Array;
  private N: Float64Array;
  private dimA: number;

  constructor(db: ChemDb, ids: string[]) {
    this.db = db;
    this.ids = ids;
    const nc = (this.nc = ids.length);
    ids.forEach((id, i) => this.idx.set(id, i));
    const sek = db.data.species.filter((s) => {
      for (const k in s.stoich) if (s.stoich[k] !== 0 && !this.idx.has(k)) return false;
      return !(this.ideell && db.spes.get(s.id)?.ionepar);
    });
    const ns = (this.ns = nc + sek.length);
    this.species = [...ids, ...sek.map((s) => s.id)];
    this.species.forEach((s, i) => this.spIdx.set(s, i));
    this.z = Float64Array.from(this.species, (s) => db.spes.get(s)!.z);
    this.h2o = new Float64Array(ns);
    this.logK = new Float64Array(ns);
    this.dH = new Float64Array(ns);
    this.lnK = new Float64Array(ns);
    this.hal = new Float64Array(ns);
    this.vut = new Float64Array(ns);
    this.zCl = new Float64Array(ns);
    this.iAceton = this.idx.get('propanon') ?? -1;
    this.start = new Int32Array(ns + 1);
    const kol: number[] = [], nu: number[] = [];
    for (let i = 0; i < nc; i++) { this.start[i] = kol.length; kol.push(i); nu.push(1); }
    sek.forEach((s, j) => {
      this.start[nc + j] = kol.length;
      for (const k in s.stoich) if (s.stoich[k] !== 0) { kol.push(this.idx.get(k)!); nu.push(s.stoich[k]); }
      this.h2o[nc + j] = s.h2o ?? 0;
      if (!this.ideell && !s.stoich['H+'] && Object.keys(s.stoich).some((k) => db.comp.get(k)!.charge > 0)) for (const k in HALOGENID) this.hal[nc + j] += (s.stoich[k] ?? 0) * HALOGENID[k];
      if (!this.ideell) { this.vut[nc + j] = s.vannUt ?? 0; this.zCl[nc + j] = (this.vut[nc + j] ? s.stoich['Cl-'] ?? 0 : 0) + (s.stoich['SCN-'] === 4 ? 4 : 0); }
      this.logK[nc + j] = s.logK;
      this.dH[nc + j] = s.dH ?? 0;
    });
    this.start[ns] = kol.length;
    this.kol = Int32Array.from(kol);
    this.nu = Float64Array.from(nu);

    const comps = ids.map((id) => db.comp.get(id)!);
    this.zc = Float64Array.from(comps, (c) => c.charge);
    this.vol = Float64Array.from(ids, (id) => db.kompVol(id));
    this.cp = Float64Array.from(ids, (id) => db.kompCp(id));
    this.Hf = Float64Array.from(comps, (c) => c.Hf);
    this.syre = ids.map((id) => SYREANION[id] ?? null);
    this.svakKat = ids.map((id, i) => i > 0 && comps[i].charge > 0 && sek.some((s) => s.stoich[id] === 1 && s.stoich['H+'] === -1 && db.spes.get(s.id)!.z === comps[i].charge - 1 && !s.h2o));
    this.dvH = Float64Array.from(ids, (id, i) => (i === 0 || comps[i].charge >= 0 || this.syre[i] ? 0 : db.volumPerProton(id)));
    this.dvVann = Float64Array.from(ids, (id, i) => (this.dvH[i] ? db.volumtapIVann(id) : 0));
    this.dHblande = Float64Array.from(ids, (id, i) => { const v = db.vaeske(id); const inf = v && db.stoff.get(v.id); return inf && inf.blandbar && comps[i].charge === 0 ? inf.Hf - comps[i].Hf : 0; });
    this.harVE = ids.map((id) => blandingsvolum(id, 1, 1) !== 0);

    this.faste = [];
    for (const info of db.stoff.values()) if (info.likevekt) { const f = this.fastFase(info); if (f) this.faste.push(f); }
    this.dimA = nc + 6;
    this.A = new Float64Array(this.dimA * this.dimA);
    this.b = new Float64Array(this.dimA);
    this.P = new Float64Array(nc);
    this.N = new Float64Array(nc);
  }

  /** Oppløsningsreaksjonen som vektor over komponentene, eller null hvis noe mangler i systemet. */
  fastFase(info: StoffInfo): FastFase | null {
    const st = info.s.aq?.stoich;
    if (!st) return null;
    const nu = new Float64Array(this.nc);
    let hal = 0, vut = 0;
    for (const k in st) { const i = this.idx.get(k); if (i === undefined) return null; nu[i] = st[k]; if (!this.ideell) { hal += st[k] * (HALOGENID[k] ?? 0); if (st['SO4-2'] && HYDRATISERT.has(k)) vut += 6 * st[k]; } }
    if (hal && Object.keys(st).some((k) => k === 'Ca+2' || HYDRATISERT.has(k))) hal *= HYDRERT_DEL;
    return { info, nu, h2o: info.s.aq!.h2o ?? 0, hal, vut };
  }

  private oppdaterK(T: number): void {
    if (T === this.lnKT) return;
    const f = (1000 / R) * (1 / T0 - 1 / Math.max(T, 263.15)); // under −10 °C finnes det knapt målinger, og ΔH gjelder ikke så langt ut
    for (let s = this.nc; s < this.ns; s++) this.lnK[s] = this.logK[s] * LN10 + this.dH[s] * f;
    this.lnKT = T;
  }

  private aprot(T: Float64Array, nw: number): number {
    const n = this.iAceton < 0 || this.ideell ? 0 : T[this.iAceton];
    return n > 0 ? aprotLedd((n * 73.4) / (n * 73.4 + nw * 18.05)) : 0;
  }

  /** Mol sterk syre (fordelt som andel av anionene) og sterk base i totalmengdene. */
  private syreBase(T: ArrayLike<number>): { f: number; OH: number; svak: number } {
    const h = T[0];
    let sterk = 0, svakAn = 0, svakK = 0;
    for (let i = 1; i < this.nc; i++) {
      if (this.syre[i]) sterk -= this.zc[i] * T[i];
      else if (this.zc[i] < 0) svakAn -= this.zc[i] * T[i];
      else if (this.svakKat[i]) svakK += T[i];
    }
    if (h >= 0) return { f: sterk > 0 ? Math.min(1, Math.max(0, h - svakAn) / sterk) : 0, OH: 0, svak: 0 };
    const svak = Math.min(-h, svakK);
    return { f: 0, OH: -h - svak, svak };
  }

  /** Volum i liter for den polare fasen. nw er alt vann i regnskapet (også det som er bundet som OH⁻). */
  volum(T: ArrayLike<number>, nw: number, temp: number): number {
    let v = 0, I = 0;
    const { f, OH, svak } = this.syreBase(T);
    for (let i = 0; i < this.nc; i++) {
      const t = T[i];
      if (i > 0 && t > 0) I += t * this.zc[i] * this.zc[i];
      if (i > 0 || this.zc[i] === 0) v += t * this.vol[i];
      const a = this.syre[i];
      if (a && f > 0 && t > 0) v += f * t * (a.dv0 + (a.dv1 * t) / (t + nw));
      if (this.harVE[i] && t > 0) v += blandingsvolum(this.ids[i], t, nw);
    }
    if (T[0] > 0) {
      // Protonene fordeles på de svake syrenes anioner før de sterke.
      let plass = 0, dv = 0;
      for (let i = 1; i < this.nc; i++) if (this.dvH[i] !== 0 && T[i] > 0) { const q = -this.zc[i] * T[i]; plass += q; dv += q * (this.dvH[i] - (this.dvVann[i] * Math.max(0, nw)) / (Math.max(0, nw) + T[i])); }
      if (plass > 0) v += dv * Math.min(1, T[0] / plass);
    }
    if (OH > 0) v += OH * (STERK_BASE.dv0 + (STERK_BASE.dv1 * OH) / Math.max(nw, OH));
    v += 6 * svak;
    v += (nw * VANN.M) / rhoVann(temp);
    // I nesten inntørkede løsninger gjelder ikke de (negative) volumene ved uendelig fortynning.
    let gulv = 0.75 * nw * VANN.M;
    for (let i = 1; i < this.nc; i++) gulv += 4 * Math.max(0, T[i]);
    v = Math.max(v, gulv, 1e-12);
    // Ionene tar mer plass jo flere de er (Masson og Redlich): 1,87·I^1,5 mL per liter. Leddet i nevneren er tilpasset tettheten til mettet NaCl, KCl, KI og CaCl₂ (CRC). Sterke syrer og baser har egne tall.
    I = 500 * Math.max(0, I - 2 * Math.abs(T[0]));
    if (I > 0.05 * v) { const q = Math.min(I / v, 20) ** 1.5; v *= 1 + (1.87e-3 * q) / (1 + 0.01 * q); }
    return v / 1000;
  }

  /** Entalpi (kJ) for den polare fasen ved 298 K, relativt til grunnstoffene, og varmekapasitet J/K. */
  entalpi(T: ArrayLike<number>, nw: number, los: Losning | null): { H: number; Cp: number } {
    let H = nw * VANN.Hf, Cp = nw * VANN.Cp;
    const { f, OH } = this.syreBase(T);
    let nSyre = 0;
    for (let i = 0; i < this.nc; i++) {
      const t = T[i];
      H += t * this.Hf[i];
      if (t > 0) Cp += t * this.cp[i];
      if (this.dHblande[i] !== 0 && t > 0) H += (t * this.dHblande[i] * K_BLANDEVARME) / (nw / t + K_BLANDEVARME);
      if (this.syre[i]) nSyre += f * t;
    }
    if (nSyre > 0) {
      const r = nw / nSyre;
      for (let i = 0; i < this.nc; i++) { const a = this.syre[i]; if (a) H += (f * T[i] * a.A * a.k) / (r + a.k); }
    }
    if (OH > 0) H += (OH * STERK_BASE.A * STERK_BASE.k) / (Math.max(0, nw - OH) / OH + STERK_BASE.k);
    if (los) for (let s = this.nc; s < this.ns; s++) H += los.n[s] * this.dH[s];
    return { H, Cp };
  }

  /** Uten vann og syre finnes det ingen protoner å bytte: et rent amin er verken ammoniumion eller hydroksid. */
  private bytterH(s: number): boolean { for (let k = this.start[s]; k < this.start[s + 1]; k++) if (this.kol[k] === 0) return true; return false; }

  ny(): Losning {
    return { x: new Float64Array(this.nc).fill(NaN), n: new Float64Array(this.ns), lg: new Float64Array(this.ns), I: 0, aw: 1, nw: 0, V: 0, iter: 0, ok: false, hal: 0 };
  }

  /** Leddet i ln(ioneprodukt) som kommer av vannet i eller rundt ionene. */
  private vannledd(f: FastFase, lnaw: number, hal: number): number {
    return (f.h2o ? f.h2o * (f.h2o > 0 && f.nu[0] === 0 ? Math.max(lnaw, LNAW_HYDRAT) : lnaw) : 0) + (f.vut ? f.vut * torrhet(hal) : 0);
  }

  /** ln av ioneproduktet for en fast fase ved gjeldende løsning. */
  lnIAP(f: FastFase, L: Losning): number {
    let s = this.vannledd(f, Math.log(L.aw), L.hal) + f.hal * L.hal;
    for (let i = 0; i < this.nc; i++) if (f.nu[i] !== 0) s += f.nu[i] * L.x[i];
    return s;
  }

  /**
   * Løs massebalansene. T: totalt mol per komponent (inkl. det som ligger i `aktive`), V i liter, nw mol vann.
   * aktive[j] tvinges til metning; mengden skrives til m[j] (negativ: det skulle vært mer av stoffet for å mette løsningen).
   * L.x brukes som startgjetning når den er satt.
   */
  los(T: Float64Array, V: number, nw: number, temp: number, L: Losning, aktive: FastFase[] = [], lnKs: number[] = [], m?: Float64Array): boolean {
    this.oppdaterK(temp);
    const { nc, ns, start, kol, nu, lnK, z, P, N } = this;
    const na = aktive.length, dim = nc + na + 1, qI = nc + na;
    if (dim > this.dimA) { this.dimA = dim + 4; this.A = new Float64Array(this.dimA ** 2); this.b = new Float64Array(this.dimA); }
    const { A, b } = this, x = L.x, n = L.n, lg = L.lg;
    const vann = nw > 1e-12, lnV = Math.log(V);
    const utenH = !vann && Math.abs(T[0]) < 1e-15;
    if (m) m.fill(0);

    // Startgjetning
    let sumT = 0, I0 = 0;
    for (let i = 0; i < nc; i++) { const t = Math.abs(T[i]); sumT += t; I0 += 0.5 * this.zc[i] ** 2 * t; }
    for (let i = 1; i < nc; i++) if (!(x[i] > -700)) x[i] = Math.log(Math.max(T[i], 1e-40) / V);
    if (!(x[0] > -700)) {
      const h = T[0] / V;
      x[0] = !vann ? Math.log(Math.max(h, 1e-7) * 0.1) : h > 1e-7 ? Math.log(h * 0.3) : h < -1e-7 ? Math.log(-1e-14 / h) : -16.1;
    }
    let I = L.ok ? L.I : Math.min(config.Imaks, I0 / V), aw = L.ok ? L.aw : vann ? nw / (nw + sumT) : 1e-9, nwf = nw;
    const Ad = 0.4883 + 8.074e-4 * (temp - 273.15);

    // Hver mettet fase får en pivotkomponent (den som begrenser fellingen). m regnes eksakt ut av pivotbalansene i hver iterasjon;
    // en linearisert m ville skutt langt forbi når løsningen er overmettet mange tierpotenser.
    const piv: number[] = [];
    let mA: Float64Array | null = null, mb: Float64Array | null = null;
    if (na) {
      mA = new Float64Array(na * na); mb = new Float64Array(na);
      for (const f of aktive) {
        let best = 0, mn = Infinity;
        for (let i = 0; i < nc; i++) if (f.nu[i] !== 0 && !piv.includes(i)) {
          // H+ er begrensende bare når løsningen har overskudd av det stoffet binder (f.eks. OH⁻ i hydroksider).
          const q = i === 0 && T[0] / f.nu[0] <= 0 ? Infinity : Math.max(0, T[i] / f.nu[i]);
          if (q < mn) { mn = q; best = i; }
        }
        piv.push(best);
      }
    }

    let hal = L.ok ? L.hal : mSyre(T[0], nw);
    const apr = this.aprot(T, nw);
    let grov = na || L.ok ? 0 : 30;
    let ok = false, it = 0, forrige = Infinity, daarlig = 0, forrA = 0, slakk = 1, skritt = 9; // skritt: lengste steg i ln a, kortere når Newton hopper fram og tilbake
    for (; it < MAKS_ITER; it++) {
      // Aktivitetskoeffisienter
      const Ik = Math.min(I, config.Imaks), rI = Math.sqrt(Ik);
      const dav = config.ideell ? 0 : -Ad * LN10 * (rI / (1 + rI) - 0.3 * Ik), noy = config.ideell ? 0 : 0.1 * LN10 * Ik;
      // Ionestyrken er en egen ukjent. Høyt ladde komplekser (Bi₆O₄(OH)₄⁶⁺) kobler den for sterkt til at den kan henge ett steg etter.
      const fri = !config.ideell && I < config.Imaks, dDav = fri ? -Ad * LN10 * (1 / (2 * Math.max(rI, 1e-6) * (1 + rI) ** 2) - 0.3) : 0, dNoy = fri ? 0.1 * LN10 : 0;
      const lnaw = Math.log(aw);
      P.fill(0); N.fill(0);
      for (let i = 0; i < dim; i++) for (let j = 0; j < dim; j++) A[i * dim + j] = 0;
      let nyI = 0, sumN = 0, bundet = 0;
      for (let s = 0; s < ns; s++) {
        const zz = z[s], g = zz === 0 ? noy : dav * zz * zz;
        lg[s] = g;
        let e = lnK[s] - g + lnV + this.hal[s] * hal - this.vut[s] * Math.max(lnaw, LNAW_MIN) + apr * this.zCl[s];
        if (this.h2o[s] !== 0) e += this.h2o[s] * lnaw;
        for (let k = start[s]; k < start[s + 1]; k++) e += nu[k] * x[kol[k]];
        if (utenH && this.bytterH(s)) e = -800;
        const ns_ = (n[s] = Math.exp(e > 200 ? 200 : e));
        nyI += zz * zz * ns_; sumN += ns_; bundet += this.h2o[s] * ns_;
        for (let k = start[s]; k < start[s + 1]; k++) { const v = nu[k] * ns_; if (v > 0) P[kol[k]] += v; else N[kol[k]] -= v; }
      }
      for (let i = 0; i < nc; i++) if (T[i] > 0) N[i] += T[i]; else P[i] -= T[i];
      if (na) {
        for (let r = 0; r < na; r++) {
          const i = piv[r];
          mb![r] = N[i] - P[i];
          for (let j = 0; j < na; j++) mA![r * na + j] = aktive[j].nu[i];
        }
        if (!gauss(mA!, mb!, na)) { daarlig = 99; break; }
        m!.set(mb!);
      }
      for (let j = 0; j < na; j++) for (let i = 0; i < nc; i++) { const q = aktive[j].nu[i] * m![j]; if (q > 0) P[i] += q; else N[i] -= q; }

      // Langt unna: senk eller hev hver komponent etter sin egen balanse. Newton overskyter når sekundære species er grovt overvurdert.
      if (grov > 0) {
        let verst = 0;
        for (let i = 0; i < nc; i++) { if (utenH && i === 0) continue; const r = Math.log(P[i] / N[i]); if (Math.abs(r) > verst) verst = Math.abs(r); x[i] -= (i === 0 ? 0.35 : 0.5) * r; }
        if (verst > 2.5) { grov--; continue; }
        grov = 0;
        for (let i = 0; i < nc; i++) if (!(utenH && i === 0)) x[i] += (i === 0 ? 0.35 : 0.5) * Math.log(P[i] / N[i]);
      }

      for (let s = 0; s < ns; s++) {
        const a0 = start[s], a1 = start[s + 1], ns_ = n[s];
        if (ns_ === 0) continue;
        const dlg = z[s] === 0 ? dNoy : dDav * z[s] * z[s];
        for (let k = a0; k < a1; k++) {
          const i = kol[k], w = (nu[k] * ns_) / (nu[k] > 0 ? P[i] : N[i]);
          for (let l = a0; l < a1; l++) A[i * dim + kol[l]] += w * nu[l];
          A[i * dim + qI] -= w * dlg;
        }
        const q = (0.5 * z[s] * z[s] * ns_) / V;
        if (q > 0) { for (let l = a0; l < a1; l++) A[qI * dim + kol[l]] -= q * nu[l]; A[qI * dim + qI] += q * dlg; }
      }
      const Imal = (0.5 * nyI) / V;
      if (Imal >= config.Imaks || config.ideell) { for (let j = 0; j < dim; j++) A[qI * dim + j] = 0; b[qI] = Math.min(Imal, config.Imaks) - I; } else b[qI] = Imal - I;
      A[qI * dim + qI] += 1;
      for (let i = 0; i < nc; i++) b[i] = -Math.log(P[i] / N[i]);
      if (utenH) { for (let j = 0; j < dim; j++) A[j] = 0; A[0] = 1; b[0] = 0; }
      for (let j = 0; j < na; j++) {
        const f = aktive[j];
        let g = this.vannledd(f, lnaw, hal) + f.hal * hal - lnKs[j];
        for (let i = 0; i < nc; i++) {
          const v = f.nu[i];
          A[(nc + j) * dim + i] = v;
          if (v !== 0) { g += v * x[i]; A[i * dim + nc + j] = v / (v * m![j] >= 0 ? P[i] : N[i]); }
        }
        b[nc + j] = -g;
      }
      let fmaks = 0;
      for (let i = 0; i < qI; i++) { const v = Math.abs(b[i]); if (v > fmaks) fmaks = v; }
      if (!(fmaks < 1e300) || !gauss(A, b, dim)) { daarlig = 99; break; }

      let dmaks = 0;
      for (let i = 0; i < nc; i++) { const d = Math.abs(b[i]); if (d > dmaks) dmaks = d; }
      if (fmaks > forrige && dmaks > 1) skritt = Math.max(0.4, 0.3 * skritt); else if (skritt < 9) skritt = Math.min(9, 1.7 * skritt);
      const demp = dmaks > skritt ? skritt / dmaks : 1;
      for (let i = 0; i < nc; i++) x[i] += demp * b[i];

      let nyIv = I + demp * b[qI];
      if (!(nyIv > 0.2 * I && nyIv < 5 * I + 1e-3)) nyIv = nyIv > I ? 5 * I + 1e-3 : 0.2 * I;
      nyIv = Math.min(nyIv, config.Imaks);
      let nyAw = aw;
      if (vann) { nwf = Math.max(nw - Math.min(bundet, 1.01 * sumT + 1e-6 * nw), FRITT_MIN * nw); nyAw = nwf / (nwf + Math.min(sumN, 3 * sumT + 1e-6 * nw)); }
      const dI = Math.abs(nyIv - I), dA = nyAw - aw, da = Math.abs(dA);
      // a_w henger ett steg etter. Pendler den (komplekser som binder mye vann), tas mindre og mindre steg.
      if (dA * forrA < 0) slakk = Math.max(0.05, 0.55 * slakk); else if (slakk < 1) slakk = Math.min(1, 1.3 * slakk);
      if (slakk < 1) nyAw = aw + slakk * dA;
      forrA = dA;
      I = nyIv; aw = nyAw;
      const nyHal = mSyre(n[0], nwf), dHal = Math.abs(nyHal - hal);
      hal = nyHal;
      if (dmaks < 1e-8 && dI < 1e-7 && da < 1e-7 && dHal < 1e-6) { ok = true; it++; break; }
      if (fmaks > 0.9 * forrige && fmaks > 1e-6) { if (++daarlig > 14) break; } else if (daarlig > 0) daarlig--;
      forrige = fmaks;
    }
    L.hal = hal;
    if (!ok && na === 0) { ok = this.konveks(T, V, nw, L, I, utenH); I = L.I; aw = L.aw; nwf = L.nw; }
    L.I = I; L.aw = aw; L.nw = vann ? nwf : 0; L.V = V; L.iter = it; L.ok = ok;
    if (utenH) n[0] = 0;
    return ok;
  }

  /** Reserveløser: dempet Newton på F(x) = Σn − T·x med linjesøk, ytre løkke på I og a_w. */
  private konveks(T: Float64Array, V: number, nw: number, L: Losning, I: number, utenH: boolean): boolean {
    const { nc, ns, start, kol, nu, lnK, z, A, b } = this, x = L.x, n = L.n, lnV = Math.log(V);
    const xs = new Float64Array(nc), d = new Float64Array(nc), D = new Float64Array(nc);
    for (let i = 0; i < nc; i++) x[i] = T[i] > 0 && i > 0 ? Math.log(T[i] / V) : -16.1;
    const Ad = 0.4883 + 8.074e-4 * (this.lnKT - 273.15);
    let aw = nw > 1e-12 ? 0.9 : 1e-9, sumT = 0;
    for (let i = 0; i < nc; i++) sumT += Math.abs(T[i]);
    const apr = this.aprot(T, nw);
    const F = (y: Float64Array, lnaw: number) => {
      let f = 0;
      for (let s = 0; s < ns; s++) {
        let e = lnK[s] - L.lg[s] + lnV + this.h2o[s] * lnaw + this.hal[s] * L.hal - this.vut[s] * Math.max(lnaw, LNAW_MIN) + apr * this.zCl[s];
        for (let k = start[s]; k < start[s + 1]; k++) e += nu[k] * y[kol[k]];
        n[s] = utenH && this.bytterH(s) ? 0 : Math.exp(Math.min(e, 100)); f += n[s];
      }
      for (let i = 0; i < nc; i++) f -= T[i] * y[i];
      return f;
    };
    // Startpunktet må ligge der ingen art er grovt overvurdert. Seks vismutioner i ett kompleks blir ellers e¹⁰⁰ mol, og der er funksjonen flat.
    const lnMaks = Math.log(10 * sumT + 1e-30);
    for (let r = 0; r < 60; r++) {
      let igjenHoy = false;
      for (let s = nc; s < ns; s++) {
        let e = lnK[s] - (L.lg[s] || 0) + lnV + this.h2o[s] * Math.log(aw) + this.hal[s] * L.hal, pos = 0;
        for (let k = start[s]; k < start[s + 1]; k++) { e += nu[k] * x[kol[k]]; if (nu[k] > 0 && kol[k] > 0) pos += nu[k]; }
        if (e > lnMaks + 1 && pos > 0) { igjenHoy = true; for (let k = start[s]; k < start[s + 1]; k++) if (nu[k] > 0 && kol[k] > 0) x[kol[k]] -= (e - lnMaks) / pos; }
      }
      if (!igjenHoy) break;
    }
    let nwf = nw, igjen = 600; // en løsning som ikke finnes, skal ikke koste mer enn noen få millisekunder å gi opp
    for (let ytre = 0; ytre < 40 && igjen > 0; ytre++) {
      const Ik = Math.min(I, config.Imaks), rI = Math.sqrt(Ik);
      const dav = config.ideell ? 0 : -Ad * LN10 * (rI / (1 + rI) - 0.3 * Ik), noy = config.ideell ? 0 : 0.1 * LN10 * Ik;
      for (let s = 0; s < ns; s++) L.lg[s] = z[s] === 0 ? noy : dav * z[s] * z[s];
      const lnaw = Math.log(aw);
      for (let it = 0; it < 150 && igjen-- > 0; it++) {
        const f0 = F(x, lnaw);
        for (let i = 0; i < nc * nc; i++) A[i] = 0;
        for (let i = 0; i < nc; i++) { d[i] = T[i]; D[i] = 0; }
        for (let s = 0; s < ns; s++) for (let k = start[s]; k < start[s + 1]; k++) {
          d[kol[k]] -= nu[k] * n[s];
          for (let l = start[s]; l < start[s + 1]; l++) A[kol[k] * nc + kol[l]] += nu[k] * nu[l] * n[s];
        }
        // Skalering med diagonalen holder sporkomponenter (1e-30 mol) på samme nivå som resten.
        for (let i = 0; i < nc; i++) D[i] = 1 / Math.sqrt(Math.max(A[i * nc + i], 1e-300));
        for (let i = 0; i < nc; i++) { for (let j = 0; j < nc; j++) A[i * nc + j] *= D[i] * D[j]; A[i * nc + i] += 1e-13; b[i] = d[i] * D[i]; }
        if (utenH) { for (let j = 0; j < nc; j++) A[j] = 0; A[0] = 1; b[0] = 0; }
        if (!gauss(A, b, nc)) return false;
        let maks = 0, skraa = 0;
        for (let i = 0; i < nc; i++) { b[i] *= D[i]; maks = Math.max(maks, Math.abs(b[i])); skraa += b[i] * d[i]; }
        let t = maks > 5 ? 5 / maks : 1;
        for (let l = 0; l < 40; l++) {
          for (let i = 0; i < nc; i++) xs[i] = x[i] + t * b[i];
          if (F(xs, lnaw) <= f0 - 1e-4 * t * skraa + 1e-12 * Math.abs(f0)) break;
          t *= 0.5;
        }
        x.set(xs);
        if (maks < 1e-8) break;
      }
      let nyI = 0, sum = 0, bundet = 0;
      for (let s = 0; s < ns; s++) { nyI += z[s] ** 2 * n[s]; sum += n[s]; bundet += this.h2o[s] * n[s]; }
      nyI = Math.min(0.5 * nyI / V, config.Imaks);
      nwf = Math.max(nw - bundet, FRITT_MIN * nw);
      const nyAw = nw > 1e-12 ? nwf / (nwf + sum) : aw, ferdig = Math.abs(nyI - I) < 1e-7 && Math.abs(nyAw - aw) < 1e-7;
      I = 0.5 * (I + nyI); aw = 0.5 * (aw + nyAw);
      if (ferdig) { I = nyI; aw = nyAw; L.I = I; L.aw = aw; L.nw = nwf; return true; }
    }
    L.I = I; L.aw = aw; L.nw = nwf;
    return false;
  }

  /**
   * los() med mettede faser. Når direkte Newton ikke finner fram fra en sterkt overmettet løsning, følges løsningen i stedet:
   * med lnK hevet til ioneproduktet er mengden null og svaret kjent, og derfra senkes lnK trinnvis til den rette verdien.
   */
  losMettet(T: Float64Array, V: number, nw: number, temp: number, L: Losning, aktive: FastFase[], lnKs: number[], m: Float64Array): boolean {
    const x0 = L.x.slice(), I0 = L.I, aw0 = L.aw, ok0 = L.ok, hal0 = L.hal;
    if (this.los(T, V, nw, temp, L, aktive, lnKs, m)) return true;
    if (!ok0) return false;
    let x = x0, I = I0, aw = aw0, hal = hal0;
    const tilbake = () => { L.x.set(x); L.I = I; L.aw = aw; L.hal = hal; L.ok = true; };
    tilbake();
    const over = aktive.map((f, j) => this.lnIAP(f, L) - lnKs[j]), maks = Math.max(...over.map(Math.abs));
    let g = 1, st = 1 / Math.max(1, maks);
    for (let k = 0; k < 40 && g > 0; k++) {
      const ny = Math.max(0, g - st);
      if (this.los(T, V, nw, temp, L, aktive, lnKs.map((v, j) => v + ny * over[j]), m)) { g = ny; st *= 2; x = L.x.slice(); I = L.I; aw = L.aw; hal = L.hal; }
      else { tilbake(); st /= 3; if (st * maks < 1e-3) return false; }
    }
    return g === 0;
  }

  /**
   * Hvilke av `kandidater` felles ut, og hvor mye, når alle er i likevekt med løsningen? T er det som er løst nå.
   * Returnerer mol som felles per kandidat (≥ 0).
   */
  metning(T: Float64Array, V: number, nw: number, temp: number, L: Losning, kandidater: FastFase[], lnKs: number[]): Float64Array {
    const ut = new Float64Array(kandidater.length);
    let aktiv: number[] = [];
    const prov = this.ny();
    const sett = (liste: number[]) => {
      prov.x.set(L.x); prov.ok = L.ok; prov.I = L.I; prov.aw = L.aw; prov.hal = L.hal;
      const m = new Float64Array(liste.length);
      return this.losMettet(T, V, nw, temp, prov, liste.map((j) => kandidater[j]), liste.map((j) => lnKs[j]), m) ? m : null;
    };
    if (!this.los(T, V, nw, temp, prov)) return ut;
    for (let runde = 0; runde < 30; runde++) {
      // Den mest overmettede som ikke er med
      let best = -1, maks = 1e-9;
      for (let j = 0; j < kandidater.length; j++) if (!aktiv.includes(j)) { const si = this.lnIAP(kandidater[j], prov) - lnKs[j]; if (si > maks) { maks = si; best = j; } }
      if (best < 0) break;
      let forsok = [...aktiv, best], m: Float64Array | null = null;
      while (forsok.length) {
        m = sett(forsok);
        if (!m) {
          // Lineært avhengige faser (f.eks. to former av samme salt): behold den nye, slipp den som er nærmest i sammensetning.
          if (forsok.length === 1) return ut;
          let verst = 0, sc = -Infinity;
          for (let q = 0; q < forsok.length - 1; q++) { const c = likhet(kandidater[forsok[q]].nu, kandidater[best].nu); if (c > sc) { sc = c; verst = q; } }
          forsok = forsok.filter((_, q) => q !== verst);
          continue;
        }
        let neg = -1, min = -1e-18;
        for (let q = 0; q < m.length; q++) if (m[q] < min) { min = m[q]; neg = q; }
        if (neg < 0) break;
        forsok = forsok.filter((_, q) => q !== neg);
        m = null;
      }
      if (!m) break;
      const lik = forsok.length === aktiv.length && forsok.every((v, q) => v === aktiv[q]);
      aktiv = forsok;
      ut.fill(0);
      aktiv.forEach((j, q) => { ut[j] = Math.max(0, m![q]); });
      if (lik) break;
    }
    return ut;
  }
}

function likhet(a: Float64Array, b: Float64Array): number {
  let ab = 0, aa = 0, bb = 0;
  for (let i = 0; i < a.length; i++) { ab += a[i] * b[i]; aa += a[i] ** 2; bb += b[i] ** 2; }
  return ab / Math.sqrt(aa * bb || 1);
}

/** Gauss-eliminasjon med radskalert delvis pivotering. Løsningen havner i b. */
function gauss(A: Float64Array, b: Float64Array, n: number): boolean {
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let j = 0; j < n; j++) { const v = Math.abs(A[i * n + j]); if (v > s) s = v; }
    if (!(s > 0) || s === Infinity) return false;
    const q = 1 / s;
    for (let j = 0; j < n; j++) A[i * n + j] *= q;
    b[i] *= q;
  }
  for (let k = 0; k < n; k++) {
    let p = k, maks = Math.abs(A[k * n + k]);
    for (let i = k + 1; i < n; i++) { const v = Math.abs(A[i * n + k]); if (v > maks) { maks = v; p = i; } }
    if (!(maks > 1e-14)) return false;
    if (p !== k) {
      for (let j = k; j < n; j++) { const t = A[k * n + j]; A[k * n + j] = A[p * n + j]; A[p * n + j] = t; }
      const t = b[k]; b[k] = b[p]; b[p] = t;
    }
    const piv = 1 / A[k * n + k];
    for (let i = k + 1; i < n; i++) {
      const f = A[i * n + k] * piv;
      if (f === 0) continue;
      for (let j = k + 1; j < n; j++) A[i * n + j] -= f * A[k * n + j];
      b[i] -= f * b[k];
    }
  }
  for (let k = n - 1; k >= 0; k--) {
    let s = b[k];
    for (let j = k + 1; j < n; j++) s -= A[k * n + j] * b[j];
    b[k] = s / A[k * n + k];
    if (!Number.isFinite(b[k])) return false;
  }
  return true;
}
