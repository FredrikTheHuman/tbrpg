/**
 * KONTRAKT – kjemikjernen. Ren TypeScript uten DOM/three. Alt i src/chem kan kjøres i Node.
 *
 * Enheter internt: mol, liter, kelvin, gram, sekund, kJ/mol for entalpi, J/K for varmekapasitet.
 * (Unntak står i feltnavnet eller kommentaren.)
 */

// ---------------------------------------------------------------- identifikatorer

/** Stoff på hylla / fast fase / gass: 'NaCl', 'CuSO4_5H2O', 'etanol'. Se docs/ARKITEKTUR.md §ID-er. */
export type SubstanceId = string;
/** Vandig masterspecies (komponent i tablået): 'H+', 'Cu+2', 'SO4-2', 'CH3COO-', 'glukose'. */
export type ComponentId = string;
/** Alle vandige species, også sekundære: 'OH-', 'CH3COOH', 'Cu(NH3)4+2'. */
export type SpeciesId = string;

/**
 * Referanse til noe i en blanding, brukt i kinetiske reaksjoner, forventninger og sjekker.
 *  'aq:MnO4-'  vandig (komponent ELLER sekundær species; ekspanderes til komponenter ved bruk)
 *  'org:I2'    i den upolare væskefasen
 *  's:Cu'      fast stoff
 *  'g:H2'      gass i gassrommet over væsken
 *  'H2O'       vann (løsemiddel)
 */
export type Ref = string;

// ---------------------------------------------------------------- spektra og farge

/** Absorpsjonsbånd i synlig område. eps i L/(mol·cm) ved toppen, fwhm i nm. */
export interface Band { nm: number; eps: number; fwhm: number }
export type RGB = [number, number, number];

// ---------------------------------------------------------------- vandige species

export interface ComponentDef {
  id: ComponentId;
  /** Kjemisk formel uten ladning, 'MnO4'. Brukes til massebalanse og molar masse. */
  formula: string;
  charge: number;
  /** Norsk navn: 'permanganation'. */
  navn: string;
  /** ΔHf° (aq, 298 K) kJ/mol, konvensjon H+(aq) = 0. */
  Hf: number;
  /** Ionisk molar ledningsevne λ° ved 25 °C, S·cm²/mol (per mol ion, ikke ekvivalent). */
  lambda0?: number;
  /** Spektrum i vann. */
  bands?: Band[];
  /** Spektrum når stoffet er løst i upolar fase (I2, Br2 …). */
  bandsOrg?: Band[];
  /** Fordelingskoeffisient C_org/C_aq for upolar fase. Bare for nøytrale molekyler. */
  kow?: number;
  /** Gass som er i Henry-likevekt med denne komponenten. */
  gass?: SubstanceId;
  /**
   * Kolloid eller emulsjon (kasein, emulgert fett, såpe, stivelse): gjør væsken uklar uten å sedimentere.
   * spredning = turbiditet per cm per mol/L, farge = spredfarge sRGB-hex.
   */
  kolloid?: { spredning: number; farge: string; /** Over denne pH-en går miceller i oppløsning, og væsken klarner. */ klarOver?: number };
  /** Skumdannende evne, 0..1 ved vanlig bruksmengde (såpe, tensider, protein). */
  skum?: number;
  /** Kryssbundet nettverk eller svellet polymer som gjør væsken seig. true: slim ved 2 mM. Tall: konsentrasjonen (mol/L) der væsken kjennes som en seig gel. */
  gel?: boolean | number;
}

/** Sekundær species: Σ ν·komponent + h2o·H2O ⇌ species. Eks. OH-: {H+: -1}, h2o: 1, logK -13.995. */
export interface AqSpeciesDef {
  id: SpeciesId;
  navn: string;
  stoich: Record<ComponentId, number>;
  /** Antall vann på venstresiden (negativt = vann dannes). */
  h2o?: number;
  logK: number;
  /** ΔH for dannelsesreaksjonen fra komponentene, kJ/mol. Styrer også logK(T) (van 't Hoff). */
  dH?: number;
  lambda0?: number;
  bands?: Band[];
  bandsOrg?: Band[];
  kow?: number;
  /** Gass i Henry-likevekt med denne speciesen (CO2(aq), NH3(aq), SO2(aq) …). */
  gass?: SubstanceId;
  /**
   * Vann som forlater metallionet når et oktaedrisk akvaion går over til et tetraedrisk kompleks: Co(H₂O)₆²⁺ + 4Cl⁻ ⇌ CoCl₄²⁻ + 6H₂O.
   * Det står ikke i støkiometrien, men massevirkningen av det gjør at koboltklorid er blått i etanol og rosa i vann.
   */
  vannUt?: number;
}

/** Hvordan et fast stoff eller en væske går i vannfasen. s → Σ ν·komponent + h2o·H2O */
export interface Dissolution {
  stoich: Record<ComponentId, number>;
  /** Vann frigitt ved oppløsning (krystallvann), negativt når vann forbrukes. */
  h2o?: number;
  /**
   * Termodynamisk løselighetsprodukt for tungtløselige stoffer: log K for reaksjonen over (aktiviteter).
   * For oksider/hydroksider/karbonater inngår H+ i stoich, så syreløselighet følger av seg selv.
   */
  logK?: number;
  /** ΔH for oppløsningsreaksjonen, kJ/mol. Utelatt: regnes ut fra Hf. */
  dH?: number;
  /** For lettløselige stoffer: løselighet [°C, g per 100 g tilsatt vann]. Gram er av stoffet slik det står (med krystallvann). Brukes i stedet for logK. */
  s?: [number, number][];
  /** 'fri' = blandbar i alle forhold / dissosierer fullstendig (HCl, H2SO4, etanol). */
  fri?: boolean;
  /** Karakteristisk hastighet for oppløsning (1/s ved 1 cm²/g, omrørt). Default 0.05. */
  k?: number;
  /** Kan dette faste stoffet felles ut spontant fra løsning? Default true når logK finnes. */
  feller?: boolean;
  /** Tidskonstant for utfelling i sekunder. Default 0.4. */
  tau?: number;
  /** Under denne pH-en feller hydroksidet tregere, hundre ganger for hver pH-enhet (anslag for ferrihydritt). */
  tregUnder?: number;
  /** Overmetning, ln(Q/K), som skal til før det dannes kimer uten krystaller fra før. Utelatt: 0,08 for lettløselige salter, 0,7 for tungtløselige. */
  kim?: number;
  /** Hydrat: temperaturen (°C) der krystallene går i løsning i sitt eget krystallvann. Over den er det saltet med mindre vann som felles. */
  smeltT?: number;
  /** Saltet med mindre krystallvann som felles i stedet over smeltT. Utelatt: smelta har samme sammensetning som krystallene. */
  smelterTil?: SubstanceId;
}

// ---------------------------------------------------------------- stoffer

export type Fase = 's' | 'l' | 'g';
export type Form =
  | 'pulver' | 'krystaller' | 'granulat' | 'biter' | 'band' | 'strimmel' | 'trad' | 'spon'
  | 'spiker' | 'stang' | 'plate' | 'folie' | 'klump' | 'bunnfall' | 'belegg' | 'fiber';
export type GHS = 'GHS01'|'GHS02'|'GHS03'|'GHS04'|'GHS05'|'GHS06'|'GHS07'|'GHS08'|'GHS09';
export type Klasse =
  | 'syre' | 'base' | 'salt' | 'metall' | 'ikke-metall' | 'oksid' | 'gass' | 'organisk'
  | 'indikator' | 'biomolekyl' | 'husholdning' | 'løsemiddel' | 'kompleks' | 'polymer';

export interface Substance {
  id: SubstanceId;
  /** Visningsformel med '·' for krystallvann: 'CuSO4·5H2O'. Tolkes av formula.ts. '' for blandinger. */
  formula: string;
  /** Systematisk norsk navn: 'kobber(II)sulfat-pentahydrat'. */
  navn: string;
  /** Trivialnavn på norsk: ['blåstein', 'kobbervitriol']. */
  trivial: string[];
  /** Andre søkenavn: engelsk, eldre stavemåter, forkortelser. */
  synonymer: string[];
  cas?: string;
  fase: Fase;
  /** g/cm³ (faste stoffer og væsker). Gasser regnes fra molar masse. */
  tetthet?: number;
  /** Smelte- og kokepunkt, °C. */
  smp?: number;
  kp?: number;
  /** ΔHf° i stoffets fase ved 298 K, kJ/mol. */
  Hf?: number;
  /** Molar varmekapasitet J/(mol·K). Utelatt: anslag fra fase. */
  Cp?: number;
  dHfus?: number;
  dHvap?: number;
  /** Temperaturen stoffet tas fram med, °C, når det ikke er romtemperert (tørris). */
  hylleT?: number;
  klasse: Klasse[];
  aq?: Dissolution;
  /** Løselighet i upolare løsemidler, g per 100 mL. 'fri' = blandbar. */
  org?: number | 'fri';
  /** Løselighet i etanol, g per 100 mL når det ikke er vann til stede. Brukes også for andre alkoholer. */
  etanol?: number | 'fri';
  /** Løselighet i aceton, g per 100 mL. Uten verdi: som i etanol for molekyler, en tidel for salter. */
  aceton?: number;
  /** Farge i fast/flytende form, sRGB-hex. */
  farge: string;
  /** Farge som fint pulver hvis den avviker (I2-krystaller vs pulver, blåstein). */
  pulverfarge?: string;
  /** Fargen når stoffet er nyfelt og så finkornet at det henger i væsken. */
  kolloidfarge?: string;
  /** Spektrum for ren væske/gass (NO2, Br2, Cl2), eps for gass per mol/L gass. For faste stoffer: nyfelt stoff som svever i væsken. */
  bands?: Band[];
  metallisk?: boolean;
  /** Former man kan ta ut stoffet i. Første er standard. Tom for væsker og gasser. */
  former: Form[];
  /** Vekten av ett stykke, gram: en tablett, en sukkerbit, et egg. */
  stykk?: number;
  /** Romvekt når stoffet måles med skje eller desilitermål, g/mL. Utelatt: anslag fra tettheten. */
  romvekt?: number;
  /** Standard partikkelflate, cm² per gram, per form. Utelatt: tabell i engine. Har stoffet en verdi for folie, kan det tas ut som folie. */
  flate?: Partial<Record<Form, number>>;
  /** Handelsvare/løsninger: konsentrert form og vanlige konsentrasjoner i mol/L. */
  losning?: { konsentrert?: number; vanlige: number[]; merknad?: string };
  /** Blandinger (klorin, eddik, rødkålsaft): sammensetning per liter eller per 100 g. */
  blanding?: { per: 'L' | '100g'; deler: { sub: SubstanceId; mol?: number; g?: number; /** Fast del: i en væske svever den, med `paa` sitter den som belegg på en annen del. */ form?: Form; paa?: SubstanceId }[]; tetthet?: number };
  /** Brennbart i luft: antennelsestemperatur °C og flammen, som hex eller i ord ('blå', 'gul og sotende'). */
  brenner?: { Tign: number; flamme: string; /** Flammepunkt °C: dampen over væsken lar seg tenne herfra. */ flammepunkt?: number };
  /** Flammefarge (flammetest), sRGB-hex, og navn 'murstensrød'. */
  flammefarge?: { hex: string; navn: string };
  ghs: GHS[];
  H?: string[];
  signal?: 'Fare' | 'Advarsel';
  /** 1–3 setninger: hva stoffet er, bruk, særtrekk. */
  beskrivelse: string;
  /** Kan tas ut fra kjemikalieskapet. false for f.eks. mellomprodukter. */
  paaHylla: boolean;
}

// ---------------------------------------------------------------- reaksjoner

/** Hva slags kar det er: 'ror' er et reagensrør, 'glass' et beger eller en kolbe, 'apen' en digel, en skål eller noe som holdes i en tang. */
export type Kar = 'ror' | 'glass' | 'apen';

export interface RateCtx {
  /** Konsentrasjon mol/L (aq/org), partialtrykk i bar (g), 1 for s hvis til stede ellers 0. */
  c(ref: Ref): number;
  /** Mol av ref totalt i blandingen. */
  n(ref: Ref): number;
  /** Total overflate i cm² for et fast stoff. */
  area(sub: SubstanceId): number;
  /** Overflaten av det som er finfordelt (pulver og bunnfall), cm². */
  pulver?(sub: SubstanceId): number;
  T: number;
  pH: number;
  /** Volum polar fase, L. */
  V: number;
  Vorg: number;
  /** Omrøring 0..1 */
  stir: number;
  /** For tekster som sier hvor det dugger eller hvor belegget legger seg. */
  kar?: Kar;
  /** Arrhenius relativt til 298.15 K: exp(-Ea/R (1/T - 1/298.15)). Ea i kJ/mol. */
  arr(EaKJ: number): number;
  /** Er en tennkilde (flamme, gnist, glødende flis) til stede? */
  tent: boolean;
  /** UV/synlig lys 0..1 */
  lys: number;
  /** Fri lagringsplass for reaksjonens egne tilstandsvariabler (induksjon, oscillator). */
  mem: Record<string, number>;
  dt: number;
}

export type ReaksjonsType =
  | 'redoks' | 'syre-base' | 'felling' | 'kompleks' | 'forbrenning' | 'spalting' | 'syntese'
  | 'organisk' | 'gassutvikling' | 'polymerisering' | 'enzym' | 'luminescens' | 'faseovergang' | 'elektrolyse';

export interface KineticReaction {
  id: string;
  navn: string;
  type: ReaksjonsType[];
  /** Støkiometri. Negative = forbrukes. Må være masse- og ladningsbalansert (testes). */
  stoich: Record<Ref, number>;
  /** Reaksjonsomfang i mol/s for hele blandingen. Må være ≥ 0. Kjernen begrenser mot tømming. */
  rate: (x: RateCtx) => number;
  /** Rask forhåndssjekk: alle disse må finnes for at reaksjonen skal vurderes. Default: reaktantene. */
  krever?: Ref[];
  /** Overstyrer entalpi fra Hf-data, kJ per omgang. */
  dH?: number;
  /** Balansert ligning med Unicode, fasebetegnelser: 'Mg(s) + 2H⁺(aq) → Mg²⁺(aq) + H₂(g)'. */
  ligning: string;
  /** Hva man ser, presens: 'Det bobler kraftig og metallbiten løses opp.' */
  observasjon: string;
  /** Hvorfor, 1–4 setninger på elevnivå. */
  forklaring: string;
  /** Teksten når det en ser, avhenger av forholdene (r = mol/s). null: ikke noe å se ennå, vent med å melde. undefined: vanlig observasjon. */
  iakttas?: (x: RateCtx, r: number) => string | null | undefined;
  effekter?: {
    /** Lys: farge som hex, styrke 0–1 for flammer; for løsninger (luminol) lys per mol omsatt, ca. 1–10. */
    lys?: { farge: string; styrke: number };
    flamme?: { farge: string; type: 'gass' | 'metall' | 'væske' | 'fast' };
    gnister?: boolean;
    roeyk?: { farge: string; styrke: number };
    lyd?: 'pop' | 'smell' | 'sus' | 'fres';
    lukt?: string;
    /** Fast produkt avsettes på dette faste stoffet i stedet for fritt i løsningen (kobber på sink). */
    paa?: SubstanceId;
    /** Produktets form: 'belegg' (speil), 'bunnfall', 'krystaller' … */
    form?: Form;
  };
  fare?: string;
  /** Advarselen gjelder bare når dette er sant (f.eks. hydrogenperoksid over 8 %). Uten feltet gjelder den alltid. */
  fareVed?: (x: RateCtx) => boolean;
  /** Andel av reaksjonsvarmen som blir i blandingen (resten går bort med flamme og avgasser). Default 1. */
  varmeandel?: number;
}

/** Halvreaksjon for den generelle redoksmotoren: ox + n e⁻ → red (begge sider balansert med H+ og H2O). */
export interface RedoxCouple {
  id: string;
  /** Oksidert side, positive tall. Inkluder 'aq:H+' og 'H2O' der de hører hjemme. */
  ox: Record<Ref, number>;
  red: Record<Ref, number>;
  n: number;
  /** Standard reduksjonspotensial, V. */
  E0: number;
  /** Relativ kinetisk «villighet» 0..1 som oksidasjonsmiddel / reduksjonsmiddel (0 = kinetisk treg/inert). */
  kOx: number;
  kRed: number;
  /** Overpotensial i V ved elektrolyse på inert elektrode. */
  eta?: number;
  /** pH-område der dette er produktet man faktisk får (permanganat: Mn²⁺ / MnO₂ / MnO₄²⁻). Myk overgang. */
  pH?: [number, number];
  /** Oksidasjonen er syrekatalysert: hastigheten ganges med [H⁺]/([H⁺] + syre). */
  syre?: number;
  ligning: string;
}

// ---------------------------------------------------------------- blandingstilstand

export interface SolidLump {
  sub: SubstanceId;
  mol: number;
  form: Form;
  /** Overflate cm² (oppdateres når stoffet forbrukes). */
  area: number;
  /** Andel svevende i væsken 0..1 (synker mot 0 når det står i ro). */
  susp: number;
  /** Avsatt på et annet fast stoff (metallbelegg). */
  paa?: SubstanceId;
  smeltet?: boolean;
}

export interface MixtureState {
  T: number;
  /** mol flytende vann i polar fase */
  water: number;
  /** Totalt mol per komponent i polar fase (tablåmetoden; H+ kan være negativ). */
  aq: Record<ComponentId, number>;
  /** mol per stoff i upolar fase */
  org: Record<SubstanceId, number>;
  solids: SolidLump[];
  /** mol i gassrommet */
  gas: Record<SubstanceId, number>;
  /** Tilstandsvariabler for reaksjoner (induksjonstid, oscillator …). */
  mem: Record<string, number>;
}

export interface MixEnv {
  /** Omgivelsestemperatur K og trykk i bar. */
  Tamb: number;
  P: number;
  /** Tilført effekt i W (brenner, plate, reaksjoner i naboen). Negativ = kjøling. */
  heatW: number;
  /** Varmetap W/K til omgivelsene. */
  UA: number;
  /** Beholderens varmekapasitet J/K. */
  Cves: number;
  stir: number;
  /** Beholderens volum L og åpning cm² (0 = tett). */
  capacity: number;
  opening: number;
  /** Tverrsnitt cm² ved væskeoverflaten. */
  surface: number;
  tent: boolean;
  lys: number;
  /** Flammetemperatur der stoffet er, K (for tørr oppvarming og antennelse). */
  flameT?: number;
  /** Luftveksling i åpningen når beholderen svinges eller holdes på skrå, cm/s. */
  lufting?: number;
  /** Partialtrykket av vanndamp i lufta rundt, bar, når den ikke er vanlig romluft (tørkeskap, eksikkator). */
  pH2O?: number;
  /** Slaget kar, når laben vet det. Ellers regnes det ut av rommål og åpning. */
  kar?: Kar;
}

export interface ChemEvent {
  t: number;
  kind: 'reaksjon' | 'felling' | 'opplosning' | 'gass' | 'fargeendring' | 'koking' | 'smelting'
      | 'antennelse' | 'smell' | 'fare' | 'lukt';
  id: string;
  navn?: string;
  ligning?: string;
  tekst: string;
  forklaring?: string;
  type?: ReaksjonsType[];
  /** Omsatt mengde siden sist, mol (for logg). */
  mol?: number;
}

export interface StepResult {
  events: ChemEvent[];
  /** mol gass som forlot gassrommet i dette steget, per stoff. */
  gasOut: Record<SubstanceId, number>;
}

// ---------------------------------------------------------------- analyse og visning

export interface Analysis {
  T: number;               // °C
  pH: number | null;
  /** mL per fase */
  vPolar: number;
  vOrg: number;
  masse: number;           // g totalt innhold
  /** Frie konsentrasjoner mol/L av alle species i polar fase, sortert synkende. */
  species: { id: SpeciesId; navn: string; formel: string; c: number; ladning: number }[];
  org: { id: SubstanceId; navn: string; c: number; mol: number }[];
  solids: { id: SubstanceId; navn: string; formel: string; mol: number; g: number; form: Form; paa?: SubstanceId }[];
  gas: { id: SubstanceId; navn: string; formel: string; p: number; mol: number }[];
  ionestyrke: number;
  /** mS/cm */
  konduktivitet: number;
  /** Redokspotensial-anslag V (mot SHE), hvis definert. */
  Eh: number | null;
}

export interface LiquidLayerVisual {
  fase: 'polar' | 'upolar';
  /** mL */
  volume: number;
  /** Absorpsjon per cm i lineær sRGB (Beer–Lambert). */
  sigma: RGB;
  /** Spredning per cm fra svevende partikler. 0 = klar, >3 = melkehvit/ugjennomsiktig. */
  turbiditet: number;
  /** Lineær sRGB-albedo for det svevende. */
  spredfarge: RGB;
  /** Selvlysning, lineær sRGB radians (0 = ingen). */
  emisjon: RGB;
  /** Synlig lys som blir tatt opp og sendt ut igjen i en annen farge, i forhold til en hvit, matt flate i det samme lyset. Slukner når det blir mørkt i rommet. */
  dagfluor?: RGB;
  /** Brytningsindeks. */
  n: number;
  /** Relativ viskositet, vann = 1. */
  visk: number;
}

export interface SolidVisual {
  sub: SubstanceId;
  form: Form;
  /** Lineær sRGB */
  farge: RGB;
  metallisk: boolean;
  gram: number;
  /** Romlig volum mL inkl. porøsitet for pulver/bunnfall. */
  volum: number;
  /** Volumet av selve stoffet, mL, uten hulrom. Så mye løfter det væska når det er helt under (se nivaa.ts). */
  ekte?: number;
  /** Andelen som er under flaten når det flyter. */
  dykket?: number;
  hvor: 'bunn' | 'svevende' | 'flyter' | 'belegg';
  paa?: SubstanceId;
  /** 0..1 dekning av belegg fra andre stoffer, og beleggets farge. */
  belegg?: { farge: RGB; metallisk: boolean; dekning: number; sub: SubstanceId; /** Tykkelsen som et jevnt lag, µm. */ um?: number };
  /** Typisk størrelse på krystallene, mm. For flak: bredden. */
  mm?: number;
  /** Stoffet vokser til tynne, speilblanke blad. */
  flak?: boolean;
  /** 0..1 av lengden som er pusset eller skrapt blank. */
  blank?: number;
  /** Spikeren er bøyd på midten. */
  boyd?: boolean;
  /** 0 = rå og stiv, 1 = kokt og myk: dotten av bladstrimler faller sammen. */
  mykt?: number;
  /** Karbonmassen fra sukker i svovelsyre, blåst opp til en porøs søyle. Den tegnes av effekten Karbonsoyle, ikke som biter. */
  soyle?: boolean;
  /** Glødetemperatur K hvis > 750, ellers undefined. */
  glod?: number;
  smeltet?: boolean;
}

/** Et område rundt et metall som korroderer, der løsningen har en annen farge enn i resten av glasset. */
export interface Fargefelt { ved: SubstanceId; del: 'katode'; /** Absorpsjonen som kommer i tillegg til løsningens egen, per cm. */ sigma: RGB; pH: number }

export interface VesselVisual {
  T: number; // °C
  /** Nederst → øverst. */
  lag: LiquidLayerVisual[];
  faste: SolidVisual[];
  felt?: Fargefelt[];
  /** Farget gass/damp i gassrommet: absorpsjon per cm, og tetthet relativt til luft. */
  gass: { sigma: RGB; relTetthet: number; damp: number };
  /** Gassutvikling i væsken: mL/s, og hvor boblene starter. */
  bobler: { rate: number; kilde: 'bulk' | 'faststoff' | 'koking' | 'elektrode'; mm: number };
  skum: { mL: number; farge: RGB };
  /** Synlig gass/røyk ut av åpningen. */
  roeyk: { rate: number; farge: RGB; tung: boolean } | null;
  flamme: { farge: RGB; styrke: number; type: 'gass' | 'metall' | 'væske' | 'fast' } | null;
  gnister: number;
  lysglimt: { farge: RGB; styrke: number } | null;
  omroring: number;
}

/** Det en bruker (eller et forsøk) ber om å tilsette. Produseres av parse.ts. */
export interface Reagens {
  sub: SubstanceId;
  /** Nøyaktig én av disse mengdene. */
  g?: number;
  mL?: number;
  mol?: number;
  /** Antall dråper à 0.05 mL. */
  drops?: number;
  /** Løsningskonsentrasjon mol/L. Utelatt for rene stoffer / blandinger. */
  M?: number;
  /** Alternativ: masseprosent. */
  pst?: number;
  form?: Form;
  /** °C, default romtemperatur. */
  T?: number;
}
