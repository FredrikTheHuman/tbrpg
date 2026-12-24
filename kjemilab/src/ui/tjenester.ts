/**
 * KONTRAKT – det UI-skallet trenger fra resten av programmet. Ui kjenner bare disse grensesnittene,
 * aldri World, Mixture eller runner direkte. Koblingen gjøres i main.ts (eller dev/ui.html med attrapper).
 */
import type { ChemEvent, Klasse, Reagens, Substance, SubstanceId, VesselVisual, Analysis } from '../chem/types.ts';
import type { Action, Activity, Avlesning, EquipmentDef, EquipmentId, Journal, LabObject, ObjId, Tube, WorldEvent } from '../lab/types.ts';
import type { Uhell, Uhellsforklaring } from '../lab/uhell.ts';
import type { Forsok } from '../handbook/types.ts';

// ---------------------------------------------------------------- labverdenen

export interface LabTjeneste {
  objekter(): Iterable<LabObject>;
  hent(id: ObjId): LabObject | undefined;
  /** Ulovlige handlinger gir activity.avbrutt; forklaringen kommer som 'melding' og vises som varsel. */
  /** Det som ikke står av seg selv, får stativ og klemme med seg fram, om ikke `alene` er satt. */
  utfor(a: Action, valg?: { straks?: boolean; alene?: boolean }): Activity;
  avbryt(a: Activity): void;
  aktiviteter(): readonly Activity[];
  avles(id: ObjId): Avlesning | null;
  /** Abonner på hendelser. Returnerer funksjon som melder av. */
  lytt(f: (e: WorldEvent) => void): () => void;
  /** Simulert tid i sekunder siden benken ble nullstilt. */
  tid(): number;
  katalog(): readonly EquipmentDef[];
  /** Det som er mulig å gjøre med en ting, alene eller sammen med en annen. */
  mulige?(a: ObjId, b?: ObjId): { action: Action; navn: string }[];
  forbindelser(): readonly Tube[];
  journal(): Journal;
  analyse(o: LabObject): Analysis | null;
  visual(o: LabObject): VesselVisual | null;
  /** Fjerner alt fra benken og nullstiller tiden. */
  nullstill(): void;
  /** Serialiserbart øyeblikksbilde av hele benken. */
  lagre(): unknown;
  gjenopprett(data: unknown): void;
}

/** Delt, skrivbar tidsstyring. Hovedløkka leser den hvert bilde. */
export interface TidTjeneste { pause: boolean; fart: number }

// ---------------------------------------------------------------- kjemidata og språk

export interface Treff {
  stoff: Substance;
  /** Navnet som traff, når det ikke er hovednavnet: 'blåstein', 'NaOH'. */
  via?: string;
}

export interface SokValg { klasser?: Klasse[]; maks?: number }

/** Resultat av å tolke «50 mL 0,1 M saltsyre». */
export interface Tolkning {
  reagens?: Reagens;
  stoff?: Substance;
  /** Det som sto igjen og ikke ble forstått. */
  rest?: string;
  /** Forklaring når reagens mangler: 'Skriv en mengde, for eksempel 50 mL'. */
  feil?: string;
  /** Et stoff laben kjenner, men ikke har. `feil` sier hvorfor. */
  savnet?: boolean;
  /** Uten mengde: navnet rett skrevet, og om det sier at stoffet er fast («pellets») eller løst («kobbersulfatløsning»). */
  navn?: string; fast?: boolean; losning?: boolean;
  /** Tolkningen er gyldig, men brukeren bør vite dette: 'Mettet løsning er 6,1 mol/L.' */
  advarsel?: string;
  /** Avledede tall: stoffmengde og masse. */
  mol?: number;
  gram?: number;
  /** Alternative stoffer når navnet er tvetydig eller feilstavet. */
  forslag?: Treff[];
}

export interface KjemiTjeneste {
  stoffer(): readonly Substance[];
  stoff(id: SubstanceId): Substance | undefined;
  sok(q: string, valg?: SokValg): Treff[];
  tolk(tekst: string): Tolkning;
  /** «50 mL 1 M saltsyre og 2 g sink» gir én tolkning per stoff. */
  tolkFlere?(tekst: string): Tolkning[];
  /** g/mol for en vilkårlig formel, null hvis den ikke lar seg lese. */
  molarMasse(formel: string): number | null;
}

// ---------------------------------------------------------------- håndbok

export type Modus = 'demo' | 'veiledet';
/** Det kortet nederst viser: hensikten før første steg, steget, slutningen etter det, ett av funnene til slutt, eller svaret på hensikten. */
export type Kortside = 'hensikt' | 'steg' | 'slutning' | 'funn' | 'svar';

export interface RunnerTjeneste {
  readonly forsok: Forsok | null;
  readonly modus: Modus | null;
  /** 0-basert. Lik antall steg når forsøket er ferdig. */
  readonly steg: number;
  readonly utfort: readonly boolean[];
  readonly spiller: boolean;
  /** Forsøket spoles fram, og steget det spoles til. */
  readonly spoler?: boolean; readonly spolMal?: number;
  /** 0..1 framdrift i steget (demo). */
  readonly framdrift?: number;
  /** Hva kortet viser nå, og hvilket funn (0-basert) når det er «Hva fant vi ut?». */
  readonly kortside?: Kortside; readonly funn?: number;
  fart: number;
  settOpp(f: Forsok): void;
  start(f: Forsok, modus: Modus): void;
  spill(): void;
  pause(): void;
  neste(): void;
  forrige(): void;
  gaTil(steg: number): void;
  /** Utfør handlingene i gjeldende steg for brukeren (veiledet modus). */
  visSteg(): void;
  /** «Hva betyr det?»: vis slutningen til steget som nettopp er utført. */
  visSlutning?(): void;
  stopp(): void;
}

// ---------------------------------------------------------------- innstillinger

export type Kvalitet = 'auto' | 'lav' | 'middels' | 'høy' | 'ultra';

export interface Innstillinger {
  tema: 'dag' | 'mørk';
  kvalitet: Kvalitet;
  lyd: boolean;
  volum: number;
  /** true = konsentrasjoner som i læreboka (γ = 1), false = aktivitetskoeffisienter. */
  /** Bare konsentrasjoner i likevektene, uten at ionene virker på hverandre. Forsøk med sterke løsninger, som kobolt i saltsyre, får da feil farge. */
  skolemodell: boolean;
  /** Hvilken utgave av innstillingene som ble lagret. */
  utgave: number;
  /** Etiketter på glasset i 3D-bildet. */
  etiketter: boolean;
  hurtigtaster: boolean;
}

// ---------------------------------------------------------------- uhell

export interface UhellTjeneste {
  forklar(u: Uhell): Uhellsforklaring;
  /** Har det falt til ro i bildet, så det er tid for å lese? */
  rolig(u: Uhell): boolean;
  kanFilmes(u: Uhell): boolean;
  /** Spill de siste sekundene i en tidel av farten. Verden står stille imens. */
  spill(): boolean;
  stopp(): void;
  /** 0–1 mens filmen går, ellers null. */
  framdrift(): number | null;
  /** Ligger det skår, søl eller noe veltet på benken? */
  rotete(): boolean;
}

// ---------------------------------------------------------------- samlet

export interface Tjenester {
  lab: LabTjeneste;
  tid: TidTjeneste;
  kjemi: KjemiTjeneste;
  forsok(): readonly Forsok[];
  runner?: RunnerTjeneste;
  /** Uten denne kommer det bare et varsel når noe går galt. */
  uhell?: UhellTjeneste;
  /** Skjermpunkt → [x, z] på benken i meter, null utenfor. Trengs for å dra utstyr ut på benken. */
  benkPunkt?(clientX: number, clientY: number): [number, number] | null;
  /** Objektet under et skjermpunkt. Brukes når man slipper kjemikalier rett i et glass. */
  objektVed?(clientX: number, clientY: number): ObjId | null;
  /** Bilde-URL for utstyr, hvis grafikken har rendret miniatyrer. Ellers tegner UI strektegning. */
  miniatyr?(type: EquipmentId, storrelse?: string): string | null;
}

/** Hendelser UI sender ut. */
export interface UiHendelser {
  velgObjekt: ObjId | null;
  kameraMot: ObjId | ObjId[] | 'benk';
  /** Hver handling UI utfører, etter at lab.utfor er kalt. For lyd, logging og tester. */
  action: Action;
  innstilling: Innstillinger;
  /** Utstyr eller kjemikalie dras fra skapet over 3D-bildet. Grafikken kan vise et spøkelse. */
  dra: { fase: 'start' | 'flytt' | 'slipp' | 'avbrutt'; type?: EquipmentId; storrelse?: string; reagens?: Reagens; x: number; y: number };
  /** Skallet ble skjult eller vist, eller et panel endret hvor mye av bildet som er fritt (CSS-piksler). */
  utsnitt: { venstre: number; hoyre: number; topp: number; bunn: number; skjult: boolean };
}

export type { ChemEvent };
