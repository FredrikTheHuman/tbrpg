/** Det panelene deler: tjenester, valg og felles handlinger. Implementeres av Ui. */
import { navnILab } from '../chem/parse.ts';
import { atomer } from '../chem/formula.ts';
import { linearToHex } from '../chem/spectra.ts';
import type { ChemEvent, Klasse, LiquidLayerVisual, Reagens, RGB, Substance, VesselVisual } from '../chem/types.ts';
import type { Action, EquipmentDef, LabObject, ObjId, WorldEvent } from '../lab/types.ts';
import type { Ikon } from './ikoner.ts';
import type { Innstillinger, Tjenester, UiHendelser } from './tjenester.ts';
import { formelTekst, kons, stor, tall } from './tekst.ts';
import { produkter } from './utforsk.ts';

export type PanelId = 'kjemikalier' | 'utstyr' | 'handbok' | 'oppslag' | 'journal';

export interface Panel {
  readonly id: PanelId;
  readonly tittel: string;
  readonly ikon: Ikon;
  readonly tast: string;
  readonly el: HTMLElement;
  /** Kalles hver gang panelet åpnes. */
  vis?(data?: unknown): void;
  /** Kalles ca. 5 ganger i sekundet mens panelet er synlig. */
  oppdater?(): void;
  /** Bredde på skjerm som ikke er mobil, i piksler. */
  bredde: number;
}

export interface Kontekst {
  readonly t: Tjenester;
  readonly inn: Innstillinger;
  readonly logg: Reaksjonslogg;
  valgt(): LabObject | null;
  /** Det siste brukeren gjorde noe med. */
  sist(): LabObject | null;
  velg(id: ObjId | null): void;
  /** Utfører og viser feil som varsel. Returnerer om det gikk. */
  utfor(a: Action): boolean;
  /** Utfører handlingene etter hverandre: den neste begynner når den forrige er ferdig. `velg`: velg glasset det gjaldt. */
  utforRekke(l: readonly Action[], velg?: boolean): boolean;
  /** Ta vare på benken slik den er, så «Angre» kan hente den tilbake. */
  husk(): void;
  angre(): void;
  varsel(niva: 'info' | 'advarsel' | 'fare', tekst: string, valg?: { obj?: ObjId; tittel?: string; html?: string; ms?: number; knapp?: { navn: string; gjor: () => void } }): void;
  apne(p: PanelId | null, data?: unknown): void;
  send<K extends keyof UiHendelser>(navn: K, data: UiHendelser[K]): void;
  def(o: LabObject): EquipmentDef | undefined;
  navn(o: LabObject | ObjId): string;
  beholdere(): LabObject[];
  nyId(type: string): ObjId;
  /** Gjør det som er skrevet, som om brukeren skrev det selv. */
  skriv(tekst: string): boolean;
  /** Peker et mål: brukeren klikker en beholder i 3D eller i lista. */
  velgMal(tittel: string, kan: (o: LabObject) => boolean, ferdig: (o: LabObject) => void): void;
}

/** Kan man helle eller strø noe rett i denne? Pinsetten og pipetta holder på noe, men fylles ikke slik. */
export const kanFylles = (o: LabObject, d: EquipmentDef | undefined): boolean => !!o.mix && !o.state.invertert && !['gassproyte', 'flammetrad', 'pinsett', 'pipette', 'drapeteller', 'kapillarror'].includes(o.type) && !!d && (!!d.profil || !d.tags.includes('verktøy') || ['digeltang', 'tang', 'spatel'].includes(o.type));

// ---------------------------------------------------------------- reaksjonslogg

export interface Pagaende { ev: ChemEvent; forst: number; sist: number; ganger: number; /** Hvorfor fargen skiftet */ hvorfor?: string }

/** Nyeste først, men en reaksjon står foran fargeskiftet den ga. */
export function arsakForst(l: readonly Pagaende[]): Pagaende[] {
  // At noe løser seg, er mindre viktig enn det som blir til
  l = [...l].sort((a, b) => Number(a.ev.kind === 'opplosning') - Number(b.ev.kind === 'opplosning'));
  const ut: Pagaende[] = []; let vent: Pagaende[] = [];
  for (const p of l) { if (p.ev.kind === 'fargeendring') { vent.push(p); continue; } const for_ = vent.filter((f) => f.sist - p.sist > 15); vent = vent.filter((f) => !for_.includes(f)); ut.push(...for_, p); }
  return [...ut, ...vent];
}

const INGEN: ReadonlySet<string> = new Set();
/** Husker hvilke reaksjoner som har skjedd hvor, og hva som pågår. */
export class Reaksjonslogg {
  private per = new Map<ObjId, Map<string, Pagaende>>();
  private laget = new Map<ObjId, Set<string>>();
  private brukt = new Map<ObjId, Set<string>>();
  private tid: () => number;
  constructor(tid: () => number) { this.tid = tid; }
  ta(e: WorldEvent): Pagaende | null {
    if (e.type === 'objekt' && e.hva === 'fjernet') { this.per.delete(e.obj); this.laget.delete(e.obj); this.brukt.delete(e.obj); return null; }
    if (e.type === 'handling' && !e.activity.avbrutt && e.activity.action.a === 'tilsett') { const { til, hva } = e.activity.action, s = this.brukt.get(til) ?? new Set<string>(); this.brukt.set(til, s.add(hva.sub)); return null; }
    if (e.type !== 'kjemi') return null;
    const m = this.per.get(e.obj) ?? new Map<string, Pagaende>();
    this.per.set(e.obj, m);
    const t = this.tid(), g = m.get(e.ev.id);
    // Samme reaksjon etter en pause regnes som ny
    const p = g && t - g.sist < 30 ? g : { ev: e.ev, forst: t, sist: t, ganger: 0 };
    p.ev = e.ev; p.sist = t; p.ganger++;
    if (e.ev.kind === 'reaksjon' || e.ev.kind === 'felling' || e.ev.kind === 'gass') { const s = this.laget.get(e.obj) ?? new Set<string>(); this.laget.set(e.obj, s); for (const f of produkter(e.ev.ligning)) s.add(f); }
    m.set(e.ev.id, p);
    return p;
  }
  for(obj: ObjId): Pagaende[] { return [...(this.per.get(obj)?.values() ?? [])].sort((a, b) => b.sist - a.sist); }
  naa(obj: ObjId, vindu = 4): Pagaende[] { const t = this.tid(); return this.for(obj).filter((p) => t - p.sist <= vindu); }
  /** Formlene på det som er blitt til i glasset: «Cu²⁺», «AgCl». */
  nye(obj: ObjId): ReadonlySet<string> { return this.laget.get(obj) ?? INGEN; }
  /** Stoffene som er tilsatt i glasset siden sist det var tomt. */
  tilsatt(obj: ObjId): ReadonlySet<string> { return this.brukt.get(obj) ?? INGEN; }
  tom(obj?: ObjId): void { for (const m of [this.per, this.laget, this.brukt]) if (obj) m.delete(obj); else m.clear(); }
}

// ---------------------------------------------------------------- farger og navn

/** Farge på et væskelag sett mot hvitt gjennom `cm` væske. */
export function lagfarge(l: LiquidLayerVisual, cm: number): string {
  const slor = 1 - Math.exp(-l.turbiditet * cm * 0.5);
  const c = [0, 1, 2].map((i) => Math.exp(-l.sigma[i] * cm) * (1 - slor) + l.spredfarge[i] * slor);
  // Mettede farger slipper gjennom lite av det hvite lyset; uten demping blir de neonlys på papir
  const k = 1 - 0.42 * (Math.max(...c) - Math.min(...c));
  // Klart vann får et svakt kjølig skjær, ellers ser glasset tomt ut
  return linearToHex([c[0] * k * 0.8, c[1] * k * 0.9, c[2] * k * 0.95] as RGB);
}
/** Farget gass i glasset. Tykk brun gass ville blitt svart på papir, så den optiske dybden har et tak. */
export function gassfarge(v: VesselVisual, cm: number): string {
  const k = cm * Math.min(1, 1.8 / Math.max(1e-6, Math.max(...v.gass.sigma) * cm));
  return linearToHex(v.gass.sigma.map((s) => Math.exp(-s * k)) as RGB);
}

export const KLASSE_NAVN: Record<Klasse, string> = {
  syre: 'Syrer', base: 'Baser', salt: 'Salter', metall: 'Metaller', 'ikke-metall': 'Ikke-metaller', oksid: 'Oksider', gass: 'Gasser', organisk: 'Organisk',
  indikator: 'Indikatorer', biomolekyl: 'Biomolekyler', husholdning: 'Husholdning', løsemiddel: 'Løsemidler', kompleks: 'Komplekser', polymer: 'Polymerer',
};
/** Navnet stoffet står under i skapet: trivialnavnet når det systematiske er et navn bare kjemikere leser. */
export function hyllenavn(s: Substance): string {
  return s.trivial[0] && ((s.fase === 'g' && s.klasse[0] === 'syre') || /^[(αβ\dN]/.test(s.navn) || (s.navn.length > 26 && s.klasse.some((c) => c === 'organisk' || c === 'biomolekyl' || c === 'indikator'))) ? s.trivial[0] : s.navn;
}
/** Kort formel til lister: lange strukturformler skrives som sumformel. */
export function kortFormel(s: Substance): string {
  if (s.formula.length < 13 || !s.klasse.some((c) => c === 'organisk' || c === 'biomolekyl' || c === 'indikator')) return s.formula;
  try { const a = atomer(s.formula), pri = (e: string) => (e === 'C' ? 0 : e === 'H' ? 1 : 2); return Object.keys(a).sort((x, y) => pri(x) - pri(y) || x.localeCompare(y)).map((e) => e + (a[e] > 1 ? a[e] : '')).join(''); } catch { return s.formula; }
}
/** Lange stoffnavn deles mellom leddene, ikke midt i dem. */
export const delbart = (navn: string): string => navn.replace(/(?<=[a-zæøå]{4})(?=(?:hydrogen|karbonat|sulfat|sulfitt|fosfat|klorid|klorat|nitrat|nitritt|hydroksid|kromat|manganat|oksalat|acetat|jodid|bromid|heksahydrat|pentahydrat|dekahydrat|heptahydrat|dihydrat|monohydrat)(?![a-zæøå]*\u00ad))/g, '\u00ad');
export const klassefarge = (s: Substance) => `var(--${s.klasse[0] ?? 'salt'})`;

/** 'Saltsyre 0,1 mol/L', slik det står på flasken. */
export function reagensNavn(s: Substance | undefined, r: Reagens): string {
  const n = stor(s ? navnILab(s, r.M != null) : r.sub);
  if (r.M != null) return `${n}, ${kons(r.M)}`;
  if (r.pst != null) return `${n}, ${tall(r.pst)} %`;
  return n;
}
export const mengdeTekst = (r: Reagens): string =>
  r.mL != null ? `${tall(r.mL)} mL` : r.drops != null ? `${r.drops} ${r.drops === 1 ? 'dråpe' : 'dråper'}` : r.g != null ? `${tall(r.g)} g` : r.mol != null ? `${tall(r.mol)} mol` : '';
export const formelAv = (s: Substance) => (s.formula ? formelTekst(s.formula) : '');

/** Stykkvolum i cm³ for former man teller i stedet for å veie. */
export const STYKKE: Partial<Record<string, { cm3: number; en: string; flere: string; hva: string }>> = {
  band: { cm3: 0.018, en: 'bit', flere: 'biter', hva: 'bånd à 3 cm' },
  strimmel: { cm3: 0.25, en: 'strimmel', flere: 'strimler', hva: '5 × 1 cm' },
  spiker: { cm3: 0.32, en: 'spiker', flere: 'spikre', hva: '5 cm' },
  plate: { cm3: 0.5, en: 'plate', flere: 'plater', hva: '5 × 2 cm' },
  stang: { cm3: 1.96, en: 'stang', flere: 'stenger', hva: '10 cm × 5 mm' },
  trad: { cm3: 0.0785, en: 'tråd', flere: 'tråder', hva: '10 cm' },
  biter: { cm3: 0.2, en: 'bit', flere: 'biter', hva: 'ca. 6 mm' },
  klump: { cm3: 0.1, en: 'klump', flere: 'klumper', hva: 'ertestor' },
};
export const RHO_VANN = 0.998;
