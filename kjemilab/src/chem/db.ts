/** Ferdig indeksert kjemidatabase. Standard er registeret; tester kan sende inn egne data. */
import type { AqSpeciesDef, Band, ComponentDef, KineticReaction, RateCtx, RedoxCouple, Substance, SubstanceId } from './types.ts';
import * as registry from './registry.ts';
import { redoksRater, type RedoksRate } from './redoxmotor.ts';
import { delLadning, molarMasse, penFormel, tolkFormel } from './formula.ts';
import { HENRY, henry, RESERVE } from './gases.ts';
import { cpAnslag, cpKomponent, LN10, R, V_PROTON, vKomponent, VANN } from './thermo.ts';
import { config } from './config.ts';
import { epsAt, LAMBDA } from './spectra.ts';
import { System } from './solver.ts';

export type { RedoksRate };
export type RedoksMotor = (x: RateCtx, db: { couples: RedoxCouple[] }) => Pick<RedoksRate, 'id' | 'par' | 'stoich' | 'rate' | 'ligning'>[];

export interface KjemiData {
  components: ComponentDef[];
  species: AqSpeciesDef[];
  substances: Substance[];
  reactions: KineticReaction[];
  couples: RedoxCouple[];
  /** Generell redoksmotor. null slår den av. Default: redoxmotor.ts. */
  redoks?: RedoksMotor | null;
}

/** Alt motoren trenger å vite om et stoff, ferdig utregnet. */
export interface StoffInfo {
  s: Substance;
  M: number;
  /** ΔHf ved 298 K i stoffets egen fase, og som gass. */
  Hf: number;
  HfG: number;
  Cp: number;
  CpG: number;
  /** cm³/mol i fast/flytende form */
  Vm: number;
  /** Species (komponent-id eller sekundær-id) som er dette molekylet i løsning, hvis stoffet løses molekylært. */
  aqSpecies?: string;
  /** Går helt i den polare fasen (syrer, alkoholer). */
  blandbar: boolean;
  /** Tungt- eller lettløselig fast stoff som kan være i likevekt med løsningen. */
  likevekt: boolean;
  /** Kan krystallisere/felle ut av seg selv. */
  feller: boolean;
  epsG?: Float64Array;
}

export interface SpeciesInfo {
  id: string;
  navn: string;
  z: number;
  M: number;
  /** Pen formel: 'SO₄²⁻'. */
  pen: string;
  stoich: Record<string, number>;
  h2o: number;
  lambda: number;
  /** Molar absorptivitet ved LAMBDA. */
  eps?: Float64Array;
  epsOrg?: Float64Array;
  kow?: number;
  gass?: SubstanceId;
  /** Stoffet som er dette molekylet i ren form / i upolar fase. */
  stoff?: SubstanceId;
  sekundaer: boolean;
  /** Løst bundet ionepar av en sterk elektrolytt. Skolemodellen (config.ideell) regner det som frie ioner. */
  ionepar?: boolean;
}

const spektrum = (b?: Band[]) => (b && b.length ? Float64Array.from(LAMBDA, (l) => epsAt(b, l)) : undefined);
const nokkel = (st: Record<string, number>) => Object.keys(st).filter((k) => st[k] !== 0).sort().map((k) => `${k}:${st[k]}`).join('|');

const JORDALKALI = new Set(['Li+', 'Na+', 'K+', 'Rb+', 'Cs+', 'NH4+', 'Mg+2', 'Ca+2', 'Sr+2', 'Ba+2']);
const PARANION = new Set(['SO4-2', 'NO3-', 'CO3-2', 'PO4-3', 'F-', 'Cl-', 'CH3COO-', 'C2O4-2', 'S2O3-2', 'SO3-2']);
/** Kation og anion som bare holdes sammen av ladningen. Sulfatokrom(III) er et ekte, tregt kompleks og regnes ikke med. */
function erIonepar(st: Record<string, number>, db: Map<string, ComponentDef>): boolean {
  const k = Object.keys(st).filter((q) => q !== 'H+'), kat = k.filter((q) => db.get(q)!.charge > 0), an = k.filter((q) => db.get(q)!.charge < 0);
  if (kat.length !== 1 || an.length !== 1 || !PARANION.has(an[0]) || kat[0] === 'Cr+3') return false;
  return JORDALKALI.has(kat[0]) ? kat[0] !== 'NH4+' || !('H+' in st) : an[0] === 'SO4-2' || an[0] === 'NO3-';
}

export class ChemDb {
  readonly comp: Map<string, ComponentDef>;
  readonly spes = new Map<string, SpeciesInfo>();
  readonly stoff = new Map<string, StoffInfo>();
  /** Komponentene som er fargestoffet i en syre–base-indikator. */
  readonly indikatorer = new Set<string>();
  /** Bare det som kan kjøres: poster som viser til stoffer uten data er utelatt (valider() lister dem). */
  readonly reactions: KineticReaction[] = [];
  readonly couples: RedoxCouple[] = [];
  readonly redoks: RedoksMotor | null;
  /** Stoffer og reaksjoner der entalpien ikke kan regnes ut. De er behandlet som varmenøytrale. */
  readonly manglerHf: string[] = [];
  /** Oppgitt aq.dH avviker mer enn 3 kJ/mol fra det Hf-verdiene gir. */
  readonly avvikHf: { id: string; dH: number; fraHf: number }[] = [];
  readonly data: KjemiData;
  private systemer = new Map<string, System>();
  private artNokkel = new Map<string, string>();

  constructor(data: KjemiData) {
    this.data = data;
    this.comp = new Map(data.components.map((c) => [c.id, c]));
    this.redoks = data.redoks === undefined ? redoksRater : data.redoks;
    const subs = [...data.substances];
    for (const r of RESERVE) if (!subs.some((s) => s.id === r.id)) subs.push(r);

    for (const c of data.components) {
      const f = tolkFormel(c.formula);
      this.spes.set(c.id, {
        id: c.id, navn: c.navn, z: c.charge, M: f ? molarMasse(c.formula) : 0, pen: penFormel(c.formula, c.charge),
        stoich: { [c.id]: 1 }, h2o: 0, lambda: c.lambda0 ?? (c.charge ? 55 * Math.abs(c.charge) : 0),
        eps: spektrum(c.bands), epsOrg: spektrum(c.bandsOrg ?? c.bands), kow: c.kow, gass: c.gass, sekundaer: false,
      });
      this.artNokkel.set(nokkel({ [c.id]: 1 }), c.id);
    }
    for (const a of data.species) {
      let z = 0, M = (a.h2o ?? 0) * VANN.M, ok = true;
      for (const [k, v] of Object.entries(a.stoich)) {
        const c = this.comp.get(k);
        if (!c) { ok = false; break; }
        z += v * c.charge; M += v * (this.spes.get(k)!.M);
      }
      if (!ok) continue;
      const d = delLadning(a.id);
      this.spes.set(a.id, {
        id: a.id, navn: a.navn, z, M, pen: penFormel(tolkFormel(d.formel) ? d.formel : a.id, tolkFormel(d.formel) ? z : 0),
        stoich: a.stoich, h2o: a.h2o ?? 0, lambda: a.lambda0 ?? (z ? 50 * Math.abs(z) : 0),
        eps: spektrum(a.bands), epsOrg: spektrum(a.bandsOrg ?? a.bands), kow: a.kow, gass: a.gass, sekundaer: true, ionepar: erIonepar(a.stoich, this.comp),
      });
      if (z === 0) this.artNokkel.set(nokkel(a.stoich), a.id);
    }
    for (const s of subs) this.stoff.set(s.id, this.lagStoff(s));
    for (const s of subs) if (s.klasse.includes('indikator')) for (const k in s.aq?.stoich ?? {}) if (this.comp.get(k)?.bands || data.species.some((q) => q.stoich[k] && q.bands && !/^(H\+|Na\+|K\+|Cl-|NH4\+)$/.test(k))) this.indikatorer.add(k);
    // Hydrater: av flere faste stoffer med samme ioner er det mest vannholdige det som krystalliserer.
    const familier = new Map<string, StoffInfo[]>();
    for (const i of this.stoff.values()) if (i.likevekt && i.s.aq!.s) {
      const k = nokkel(i.s.aq!.stoich);
      familier.set(k, [...(familier.get(k) ?? []), i]);
    }
    for (const f of familier.values()) if (f.length > 1) {
      const maks = Math.max(...f.map((i) => i.s.aq!.h2o ?? 0));
      for (const i of f) if (i.s.aq!.feller === undefined && (i.s.aq!.h2o ?? 0) < maks) i.feller = false;
    }
    for (const a of this.spes.values()) if (a.gass && !this.stoff.has(a.gass)) a.gass = undefined;
    const kjent = (st: Record<string, number>) => Object.keys(st).every((k) => { const p = k.indexOf(':'), id = k.slice(p + 1); return k === 'H2O' || (p > 0 && (k.startsWith('aq:') ? this.spes.has(id) : this.stoff.has(id))); });
    this.reactions.push(...data.reactions.filter((r) => kjent(r.stoich)));
    this.couples.push(...data.couples.filter((c) => kjent(c.ox) && kjent(c.red)));
    for (const r of this.reactions) if (r.dH === undefined && Object.keys(r.stoich).some((ref) => this.manglerHf.includes(ref.replace(/^(s|g|org|aq):/, '')))) this.manglerHf.push('reaksjon:' + r.id);
  }

  private lagStoff(s: Substance): StoffInfo {
    const M = s.formula && tolkFormel(s.formula) ? molarMasse(s.formula) : 0;
    const Cp = s.Cp ?? cpAnslag(s.formula, s.fase);
    const CpG = s.fase === 'g' ? Cp : cpAnslag(s.formula, 'g');
    let aqSpecies: string | undefined, fraAq: number | undefined, komplett = !!s.aq;
    if (s.aq) {
      let H = (s.aq.h2o ?? 0) * VANN.Hf;
      for (const [k, v] of Object.entries(s.aq.stoich)) { const c = this.comp.get(k); if (c) H += v * c.Hf; else komplett = false; }
      const art = this.artNokkel.get(nokkel(s.aq.stoich));
      if (komplett && art && this.spes.get(art)!.h2o === (s.aq.h2o ?? 0)) {
        const a = this.spes.get(art)!;
        aqSpecies = art; a.stoff ??= s.id;
        if (s.aq.dH === undefined) fraAq = H + (this.data.species.find((d) => d.id === art)?.dH ?? 0);
      }
      if (komplett) fraAq ??= H - (s.aq.dH ?? 0);
      if (komplett && s.Hf !== undefined && s.aq.dH !== undefined) {
        const d = H - s.Hf;
        if (Math.abs(d - s.aq.dH) > 3) this.avvikHf.push({ id: s.id, dH: s.aq.dH, fraHf: d });
      }
    }
    let Hf = s.Hf;
    if (Hf === undefined) {
      if (fraAq === undefined || s.aq!.dH === undefined) { if (!s.blanding && s.formula) this.manglerHf.push(s.id); }
      Hf = fraAq ?? 0;
    }
    const Tb = (s.kp ?? 25) + 273.15;
    // dHvap er tabulert ved kokepunktet; Kirchhoff gir verdien ved 298 K.
    const dHv = s.dHvap ?? (s.kp !== undefined ? 0.088 * Tb : 0);
    let HfG = s.fase === 'g' ? Hf : Hf + dHv + ((Cp - CpG) * (Tb - 298.15)) / 1000 + (s.fase === 's' ? s.dHfus ?? 0 : 0);
    if (s.id === 'H2O') HfG = -241.83;
    const fri = !!s.aq && (s.aq.fri === true || (!s.aq.s && s.aq.logK === undefined && s.fase !== 's'));
    const likevekt = komplett && s.fase === 's' && (s.aq!.logK !== undefined || !!s.aq!.s);
    return {
      s, M, Hf, HfG, Cp, CpG: s.id === 'H2O' ? VANN.CpG : CpG, Vm: M / (s.tetthet ?? (s.fase === 'l' ? 0.9 : 2.2)), aqSpecies,
      blandbar: komplett && fri, likevekt, feller: likevekt && (s.aq!.feller ?? true), epsG: spektrum(s.bands),
    };
  }

  /** Kompilert likevektssystem for en mengde komponenter. H+ er alltid med. */
  system(ids: string[]): System {
    const sorter = (a: string, b: string) => (a === 'H+' ? -1 : b === 'H+' ? 1 : a < b ? -1 : 1);
    const alle = ids.includes('H+') ? [...ids] : ['H+', ...ids];
    alle.sort(sorter);
    const key = (config.ideell ? 'ideell ' : '') + alle.join(' ');
    let s = this.systemer.get(key);
    if (!s) {
      // Et hydrolyseprodukt kan lage et ion som ikke er tilsatt: ren jod i vann gir hypojodsyrling og like mye jodid. Slike ioner må
      // være med i systemet, med null i total, ellers finnes ikke hydrolysen, og stivelse blir ikke blåsvart av ren jod.
      for (const sp of this.data.species) {
        let mangler: string[] | undefined, har = false;
        for (const k in sp.stoich) {
          const v = sp.stoich[k];
          if (v === 0) continue;
          if (alle.includes(k)) { if (v > 0) har = true; continue; }
          if (v > 0) { mangler = undefined; break; }
          (mangler ??= []).push(k);
        }
        if (har && mangler) for (const k of mangler) if (!alle.includes(k)) alle.push(k);
      }
      alle.sort(sorter);
      const noekkel = (config.ideell ? 'ideell ' : '') + alle.join(' ');
      s = this.systemer.get(noekkel);
      if (!s) {
        if (this.systemer.size > 800) this.systemer.clear();
        s = new System(this, alle);
        this.systemer.set(noekkel, s);
      }
      this.systemer.set(key, s);
    }
    return s;
  }

  info(id: SubstanceId): StoffInfo {
    const i = this.stoff.get(id);
    if (!i) throw new Error(`Ukjent stoff: «${id}»`);
    return i;
  }

  private kCache = new Map<string, number>();
  /**
   * ln K for oppløsningen av et fast stoff ved T. Tungtløselige: tabellert log K med van 't Hoff. Lettløselige: ioneproduktet vår egen
   * modell gir i en løsning som er mettet etter løselighetskurven, slik at metning inntreffer ved riktig konsentrasjon og fellesioneeffekten følger av seg selv.
   */
  lnKs(i: StoffInfo, T: number): number {
    const aq = i.s.aq!;
    if (aq.logK !== undefined) {
      let dH = aq.dH;
      if (dH === undefined) { dH = (aq.h2o ?? 0) * VANN.Hf - i.Hf; for (const k in aq.stoich) dH += aq.stoich[k] * this.comp.get(k)!.Hf; }
      return aq.logK * LN10 + (dH * 1000 / R) * (1 / 298.15 - 1 / T);
    }
    const t = (T - 273.15) / 5, a = Math.floor(t), u = t - a;
    return (1 - u) * this.lnKkurve(i, a) + u * this.lnKkurve(i, a + 1);
  }
  private lnKkurve(i: StoffInfo, trinn: number): number {
    const key = `${i.s.id}|${trinn}|${config.ideell}`;
    let v = this.kCache.get(key);
    if (v !== undefined) return v;
    const C = trinn * 5, g = loselighetskurve(i.s.aq!.s!, C), n = g / i.M, aq = i.s.aq!;
    const sys = this.system(Object.keys(aq.stoich)), f = sys.fastFase(i)!, T = new Float64Array(sys.nc);
    for (const k in aq.stoich) T[sys.idx.get(k)!] += n * aq.stoich[k];
    const nw = 100 / VANN.M + n * (aq.h2o ?? 0), L = sys.ny();
    sys.los(T, sys.volum(T, nw, C + 273.15), nw, C + 273.15, L);
    v = sys.lnIAP(f, L);
    this.kCache.set(key, v);
    return v;
  }

  /**
   * Så mye av et stoff kan en løsning inneholde, mol/L. Lettløselige: løselighetskurven. Tungtløselige: tre ganger det løselighetsproduktet
   * alene gir, for ionepar og aktivitet øker løseligheten. Gasser: 10 bar, mer enn i en brusflaske. Infinity når tabellene ikke setter noen grense.
   */
  metning(i: StoffInfo, T: number): number {
    const aq = i.s.aq;
    if (i.s.fase === 'g') return HENRY[i.s.id] ? 10 * henry(HENRY[i.s.id], T) : aq?.logK !== undefined && !aq.stoich['H+'] ? 10 * 10 ** aq.logK : Infinity;
    if (!aq || aq.fri) return Infinity;
    if (aq.s) {
      // En stivelsesløsning er kokt først og holder seg klar når den er avkjølt.
      const kokt = aq.feller === false && !Object.keys(aq.stoich).some((k) => this.comp.get(k)!.charge !== 0);
      const n = (kokt ? Math.max(...aq.s.map((p) => p[1])) : loselighetskurve(aq.s, T - 273.15)) / i.M, sys = this.system(Object.keys(aq.stoich)), v = new Float64Array(sys.nc);
      for (const k in aq.stoich) v[sys.idx.get(k)!] += n * aq.stoich[k];
      return n / sys.volum(v, 100 / VANN.M + n * (aq.h2o ?? 0), T);
    }
    if (aq.logK === undefined || (aq.stoich['H+'] ?? 0) > 0) return aq.logK === undefined ? Infinity : 1;
    let lg = this.lnKs(i, T) / LN10, n = 0;
    for (const k in aq.stoich) { const a = Math.abs(aq.stoich[k]); if (k === 'H+') lg -= 14 * a; lg -= a * Math.log10(a); n += a; }
    return Math.max(1e-9, 3 * 10 ** (lg / n));
  }

  /** Volumbidrag og varmekapasitet for komponenter. */
  kompVol(id: string): number { const c = this.comp.get(id)!; return vKomponent(id, c.formula, c.charge, this.vaeske(id)); }
  /** Flytende karboksylsyrer tar 9 % mindre plass i vann enn alene (V° for metan-, etan- og propansyre: 34,7, 51,9 og 67,9 mL/mol). Per proton. */
  volumtapIVann(id: string): number {
    const c = this.comp.get(id)!, v = V_PROTON[id] === undefined ? this.vaeske(this.artNokkel.get(nokkel({ [id]: 1, 'H+': -c.charge })) ?? '') : undefined;
    return v?.tetthet ? (0.09 * molarMasse(v.formula)) / v.tetthet / -c.charge : 0;
  }
  /** Hvor mye volumet øker per proton når anionet blir til den uladde syra (ren væske, eller M/1,55 for faste syrer). */
  volumPerProton(id: string): number {
    if (V_PROTON[id] !== undefined) return V_PROTON[id];
    const c = this.comp.get(id)!, art = this.artNokkel.get(nokkel({ [id]: 1, 'H+': -c.charge })), a = art ? this.spes.get(art)! : undefined;
    if (!a || a.h2o || !a.M) return 0;
    const v = this.vaeske(a.id);
    return ((v?.tetthet ? a.M / v.tetthet : a.M / 1.55) - this.kompVol(id)) / -c.charge;
  }
  kompCp(id: string): number { const c = this.comp.get(id)!; return cpKomponent(id, c.formula, c.charge, this.vaeske(id)); }
  vaeske(id: string): Substance | undefined { const s = this.stoff.get(this.spes.get(id)?.stoff ?? id)?.s; return s?.fase === 'l' ? s : undefined; }

  /** Kontrollerer at alle data er masse- og ladningsbalansert og viser til ting som finnes. Tom liste = alt i orden. */
  valider(): string[] {
    const feil: string[] = [];
    const sum = (st: Record<string, number>, h2o: number, hent: (k: string) => { formel: string; z: number } | null, merke: string) => {
      const at: Record<string, number> = { H: 2 * h2o, O: h2o };
      let z = 0;
      for (const [k, v] of Object.entries(st)) {
        const d = hent(k);
        if (!d) { feil.push(`${merke}: ukjent «${k}»`); return null; }
        z += v * d.z;
        const f = tolkFormel(d.formel);
        if (!f) return null;
        for (const [e, n] of Object.entries(f.atomer)) at[e] = (at[e] ?? 0) + v * n;
      }
      return { at, z };
    };
    const komp = (k: string) => { const c = this.comp.get(k); return c ? { formel: c.formula, z: c.charge } : null; };
    const lik = (r: { at: Record<string, number>; z: number } | null, formel: string | null, z: number, merke: string) => {
      if (!r) return;
      if (Math.abs(r.z - z) > 1e-6) feil.push(`${merke}: ladning ${r.z} ≠ ${z}`);
      const f = formel === null ? { atomer: {} } : tolkFormel(formel);
      if (!f) return;
      const b = f.atomer as Record<string, number>;
      for (const e of new Set([...Object.keys(r.at), ...Object.keys(b)])) if (Math.abs((r.at[e] ?? 0) - (b[e] ?? 0)) > 1e-6) { feil.push(`${merke}: ${e} ${r.at[e] ?? 0} ≠ ${b[e] ?? 0}`); break; }
    };
    for (const a of this.data.species) {
      const d = delLadning(a.id), r = sum(a.stoich, a.h2o ?? 0, komp, `species ${a.id}`);
      if (tolkFormel(d.formel)) lik(r, d.formel, d.ladning, `species ${a.id}`);
    }
    for (const s of this.data.substances) if (s.aq && s.formula) lik(sum(s.aq.stoich, s.aq.h2o ?? 0, komp, `stoff ${s.id}`), s.formula, 0, `stoff ${s.id}`);
    const ref = (k: string) => {
      if (k === 'H2O') return { formel: 'H2O', z: 0 };
      const [f, id] = [k.slice(0, k.indexOf(':')), k.slice(k.indexOf(':') + 1)];
      if (f === 'aq') {
        const sp = this.spes.get(id);
        if (!sp) return null;
        const c = this.comp.get(id);
        if (c) return { formel: c.formula, z: c.charge };
        const d = delLadning(id);
        return { formel: d.formel, z: sp.z };
      }
      const s = this.stoff.get(id) ?? null;
      return s ? { formel: s.s.formula, z: 0 } : this.comp.has(id) ? komp(id) : null;
    };
    for (const r of this.data.reactions) lik(sum(r.stoich, 0, ref, `reaksjon ${r.id}`), null, 0, `reaksjon ${r.id}`);
    for (const c of this.data.couples) {
      const st: Record<string, number> = {};
      for (const [k, v] of Object.entries(c.ox)) st[k] = (st[k] ?? 0) - v;
      for (const [k, v] of Object.entries(c.red)) st[k] = (st[k] ?? 0) + v;
      lik(sum(st, 0, ref, `redokspar ${c.id}`), null, -c.n, `redokspar ${c.id}`);
    }
    return feil;
  }
}

/** Løselighet i g stoff (medregnet krystallvann) per 100 g vann ved C °C. Utenfor tabellen holdes stigningen i ln s, dempet. */
export function loselighetskurve(k: [number, number][], C: number): number {
  if (k.length === 1) return k[0][1];
  if (C <= k[0][0]) return k[0][1];
  for (let i = 1; i < k.length; i++) if (C <= k[i][0]) return k[i - 1][1] + ((k[i][1] - k[i - 1][1]) * (C - k[i - 1][0])) / (k[i][0] - k[i - 1][0]);
  const [a, b] = k.slice(-2), st = Math.max(-0.02, Math.min(0.02, Math.log(b[1] / a[1]) / (b[0] - a[0])));
  return b[1] * Math.exp(st * Math.min(60, C - b[0]));
}

let standard: ChemDb | null = null;
/** Databasen bygd av registeret. Lages første gang den trengs. */
export function standardDb(): ChemDb {
  return (standard ??= new ChemDb({
    components: registry.COMPONENTS, species: registry.AQ_SPECIES, substances: registry.SUBSTANCES,
    reactions: registry.REACTIONS, couples: registry.COUPLES,
  }));
}
