/**
 * KONTRAKT – labverdenen. Hodeløs: ingen DOM, ingen three. Alt som skjer på benken går gjennom
 * World.do(action), enten det kommer fra musa, UI-panelet eller håndboken. Grafikken leser bare.
 *
 * Romenheter: METER, y opp. Benkeplaten er y = 0. x mot høyre, z mot betrakteren.
 * Arbeidsflaten er x ∈ [-0.95, 0.95], z ∈ [-0.32, 0.34].
 */
import type { Mixture } from '../chem/mixture.ts';
import type { ChemEvent, Reagens, SubstanceId } from '../chem/types.ts';
import type { GlassProfile } from './profiles.ts';
import type { Uhell } from './uhell.ts';

export type EquipmentId = string; // 'begerglass', 'erlenmeyerkolbe', 'reagensrør', 'byrette' … se catalog.ts
export type ObjId = string;       // brukervalgt i forsøk: 'beger1', 'byrette', 'brenner'
export type Vec3 = [number, number, number];

export type Tag =
  | 'beholder' | 'åpen' | 'reagensrør' | 'kolbe' | 'måleglass' | 'byrette' | 'trakt' | 'skål' | 'digel'
  | 'varmekilde' | 'stativ' | 'måler' | 'sonde' | 'elektrode' | 'verktøy' | 'propp' | 'slange' | 'flis'
  | 'papir' | 'kjøler' | 'strøm' | 'magnet' | 'bad' | 'skive' | 'flaske'
  /** Festes på stativstanga. */
  | 'klemme'
  /** Leirtrekant, trykklype, løftebord, blyant og linjal, et papirark på benken, og en dott i åpningen. */
  | 'trekant' | 'klype' | 'løft' | 'skrivesak' | 'ark' | 'dott'
  /** Destillasjonshode. */
  | 'bro'
  /** Kan stå rett på trådnettet, plata eller vekta uten å velte. */
  | 'flatbunn'
  /** Liten holder som kan ha et stykke stoff i seg (tang, pinsett, skje). */
  | 'holder'
  | 'kyvette' | 'gassmåler' | 'lys'
  /** Settes på en motoraksel. */
  | 'propell'
  /** Smeltepunktsrør, vannplante, foliehylse rundt et reagensrør, og mat som settes på en nål. */
  | 'kapillar' | 'plante' | 'hylse' | 'mat';

/** Det en posisjonsfunksjon trenger å vite om resten av benken. */
export interface SlotVerden { pose(id: ObjId): Pose; objekt(id: ObjId): LabObject | undefined; barn?(id: ObjId): LabObject[] }

/** Stilling i verden. quat = [x, y, z, w]. `opp` er objektets lokale y-akse. */
export interface Pose { pos: Vec3; quat: [number, number, number, number]; opp: Vec3 }

export interface SlotDef {
  id: string;
  /** Lokal posisjon (m) der barnets origo (underside) havner, evt. funksjon av objektets tilstand. */
  pos: Vec3 | ((o: LabObject, barn?: LabObject, v?: SlotVerden) => Vec3);
  /** Barnets rotasjon om z (rad), f.eks. skråstilt reagensrør i klemme. Barnets rotY kommer utenpå. */
  tilt?: number | ((o: LabObject, barn?: LabObject) => number);
  /** Hele barnets rotasjon i stedet for tilt, for ting som ligger flatt i sporet. */
  quat?: (o: LabObject, barn?: LabObject) => [number, number, number, number];
  /** Kort navn til UI: 'oppå', 'i åpningen', 'i væsken'. */
  navn?: string;
  /** Ekstra krav utover tagger. Returnerer grunnen til at det ikke går, eller null. */
  krav?: (o: LabObject, barn: LabObject) => string | null;
  /** Dør eller lokk foran sporet: grunnen til at ingenting kan settes inn eller tas ut nå, eller null. */
  stengt?: (o: LabObject) => string | null;
  /** Samlet bredde (m) for det som står ved siden av hverandre i sporet, når `max` er større enn 1. */
  bredde?: number;
  accepts: Tag[];
  /** 'på' = står oppå, 'i' = ned i væsken/åpningen, 'klemme' = holdt av stativ, 'under' = plassert under. */
  kind: 'på' | 'i' | 'klemme' | 'under' | 'munn';
  /** Hvor mange barn sporet tar. Default 1. */
  max?: number;
}

export interface EquipmentDef {
  id: EquipmentId;
  navn: string;            // 'Begerglass'
  /** Bestemt form med liten bokstav, til setninger: 'begerglasset'. */
  bestemt?: string;
  synonymer: string[];     // ['beger', 'beaker']
  kategori: 'Glass' | 'Måling' | 'Varme' | 'Stativ og holdere' | 'Separasjon' | 'Elektrokjemi' | 'Elektrisitet' | 'Gass' | 'Verktøy' | 'Annet';
  beskrivelse: string;
  tags: Tag[];
  /** Valgbare størrelser: mL for glass, ellers fritt. */
  storrelser?: { id: string; navn: string; mL?: number }[];
  /** Glassprofil per størrelse. Finnes den, er objektet en beholder med Mixture. */
  profil?: (storrelse: string) => GlassProfile;
  /** Rommål i mL for ting med innhold, men uten egen glassprofil (trakt, tang, Hofmann-apparat). Gir også Mixture. */
  kapasitet?: number;
  /** Tommasse i gram (vekta). */
  masse?: number | ((o: LabObject) => number);
  /** Navn på 3D-modell for alt som ikke er rotasjonssymmetrisk glass (render/equipment). */
  modell?: string;
  /** Navn på en modell som er bygd i kode og ikke ligger i noen GLB (render/equipment-grep.ts). Brukes i stedet for `modell`. */
  bygd?: string;
  /** Egen 3D-modell for enkelte størrelser: { lang: 'pinsett_lang' }. Bruk modellAv(o) fra lab/catalog.ts. */
  modeller?: Record<string, string>;
  /** 3D-modell av lokket på en beholder med `profil`. Tegnes på kanten når state.lokk er sann. */
  lokkmodell?: string;
  /** Små beholdere som sitter fast i denne: lages, flyttes og fjernes sammen med den, med id `<id>_1`, `<id>_2` … i sporene bronn1, bronn2 … */
  bronner?: { type: EquipmentId; antall: number };
  slots: SlotDef[];
  /** Fotavtrykk-radius m, til kollisjonsfri plassering. */
  radius: number;
  hoyde: number;
  /** Størrelsen man får når ingen er valgt. Default: første i lista. */
  standard?: string;
  /** Utstyr som må holde denne fordi den ikke står av seg selv: reagensrør → reagensrørstativ. */
  trenger?: EquipmentId;
  /** Startverdier i LabObject.state. */
  state?: Record<string, unknown>;
  /** Betjening vist i UI ved valg. */
  kontroller?: Kontroll[];
  /** Kontakter en ledning kan sitte i, med ankernavn: ['pluss', 'minus'], ['a', 'b', 'loper']. */
  kontakter?: string[];
}

export type Kontroll =
  | { type: 'bryter'; felt: string; navn: string }
  | { type: 'skyver'; felt: string; navn: string; min: number; max: number; steg: number; enhet?: string }
  | { type: 'valg'; felt: string; navn: string; valg: { id: string; navn: string }[] }
  | { type: 'knapp'; navn: string; action: (o: LabObject) => Action };

export interface LabObject {
  id: ObjId;
  type: EquipmentId;
  storrelse?: string;
  /** Hvileposisjon i verden (m) når den ikke sitter i et spor. */
  pos: Vec3;
  rotY: number;
  /** Etikett skrevet på glasset / flasken. */
  etikett?: string;
  mix?: Mixture;
  state: Record<string, any>;
  /** Hvor objektet er festet. */
  parent?: { id: ObjId; slot: string };
}

// ---------------------------------------------------------------- handlinger

/** Betingelse for venting og sjekker. */
export type Cond =
  | { t: 'tid'; s: number }
  | { t: 'temp'; obj: ObjId; op: '>' | '<'; C: number }
  | { t: 'pH'; obj: ObjId; op: '>' | '<'; v: number }
  /** c i mol/L (aq/org) eller partialtrykk bar (g:) */
  | { t: 'kons'; obj: ObjId; ref: string; op: '>' | '<'; v: number }
  | { t: 'mol'; obj: ObjId; ref: string; op: '>' | '<'; v: number }
  | { t: 'volum'; obj: ObjId; op: '>' | '<'; mL: number }
  /** Fargen på væsken sett gjennom beholderen: kulørvinkel i grader (0 rød, 60 gul, 120 grønn, 240 blå) */
  | { t: 'farge'; obj: ObjId; hue?: [number, number]; metningMin?: number; metningMax?: number; lyshetMax?: number; lyshetMin?: number;
      /** Hvilken væskefase. Utelatt: den største. */ lag?: 'polar' | 'upolar';
      /** Se på væska helt inntil katodeområdet på et metall som korroderer. */ ved?: 'katode' }
  | { t: 'hendelse'; id: string; obj?: ObjId }       // ChemEvent.id har skjedd
  | { t: 'fast'; obj: ObjId; sub: SubstanceId; minG?: number }
  | { t: 'maler'; obj: ObjId; min?: number; max?: number; /** Rør på Hofmann-apparatet. */ arm?: 'H2' | 'O2' } // instrumentets avleste verdi
  | { t: 'plassert'; obj: ObjId; i: ObjId; slot?: string }
  /** Hvordan tingene er koblet med ledninger. ring: etter hverandre i én krets, i hvilken som helst rekkefølge. over: den første utenpå den andre. i: med et felles punkt. */
  | { t: 'koblet'; form: 'ring' | 'over' | 'i'; ting: ObjId[] }
  /** Synes krysset på arket under glasset, sett rett ned gjennom det som er i? Usann når det ikke ligger et ark med kryss der. */
  | { t: 'kryss'; obj: ObjId; synlig: boolean }
  | { t: 'finnes'; type: EquipmentId; antall?: number }
  /** Feltet er lik `verdi`, eller et tall mellom min og max. */
  | { t: 'tilstand'; obj: ObjId; felt: string; verdi?: unknown; min?: number; max?: number }
  | { t: 'og'; av: Cond[] } | { t: 'eller'; av: Cond[] } | { t: 'ikke'; av: Cond };

export type Action =
  /** Ta fram utstyr. at = [x, z] i meter på benken. Utelatt: første ledige plass. */
  | { a: 'ta-fram'; type: EquipmentId; id: ObjId; storrelse?: string; at?: [number, number]; etikett?: string; state?: Record<string, unknown>;
      innhold?: Reagens[] }
  | { a: 'fjern'; id: ObjId }
  /** Feie opp skår, tørke opp søl og reise det som har veltet. Med id: bare den tingen og sølet rundt den. */
  | { a: 'rydd-opp'; id?: ObjId }
  /** Tøm innholdet i avfallsbeholderen og skyll. */
  | { a: 'tøm'; id: ObjId }
  | { a: 'flytt'; id: ObjId; til: [number, number] }
  /** Fest/plasser i spor. slot utelatt: første som passer. */
  | { a: 'plasser'; id: ObjId; i: ObjId; slot?: string }
  | { a: 'løsne'; id: ObjId; til?: [number, number] }
  /** Tilsett fra kjemikalieskapet. Animeres som flaske/skje/pipette. */
  | { a: 'tilsett'; til: ObjId; hva: Reagens; metode?: 'hell' | 'skje' | 'pipette' | 'dråpeteller' | 'pinsett'; varighet?: number }
  /** Hell over. mL utelatt = alt. For et tørt pulver eller en filterkake er mL volumet av selve stoffet, og litt tas med spatel. dekanter: bare væska. Bunnfall som svever, følger med væska. */
  | { a: 'hell'; fra: ObjId; til: ObjId; mL?: number; varighet?: number; dekanter?: boolean; /** Løft over filterpapiret med alt som ligger på det, mellom en trakt og et urglass. Uten dette skrapes stoffet av papiret. */ medPapir?: boolean }
  /** Pipettér et nøyaktig volum. Med dråpepipette (alltid til kyvetter) blir volumet omtrentlig. */
  | { a: 'pipetter'; fra: ObjId; til: ObjId; mL: number; med?: 'dråpepipette'; /** Plass på startlinja (0..1) når målet er kromatografipapir. */ x?: number }
  /** Kran på byrette/skilletrakt: 0..1. */
  | { a: 'kran'; id: ObjId; apning: number }
  /** Titrer til betingelsen er nådd (automatisk sakte nær slutten). */
  | { a: 'titrer'; byrette: ObjId; til: Cond; maks?: number }
  | { a: 'rør'; id: ObjId; s?: number }
  | { a: 'rist'; id: ObjId; s?: number }
  /** Tipp kolben, så det lille røret som står inni, velter og innholdet renner ut. */
  | { a: 'tipp'; id: ObjId }
  /** Skyll det du holder i hånda, med sprøyteflaska: elektrode, sonde, glasstav, saltbro, propp. over = avfallsglasset under. Utelatt: glasset som er merket «Avfall» eller «Skyll». Et indikatorpapir blir bare fuktet. */
  | { a: 'skyll'; id: ObjId; over?: ObjId; s?: number }
  /** Tørk med tørkepapir. gni: gni hardt, så det som sitter løst på metallet, smitter av på papiret. */
  | { a: 'tørk'; id: ObjId; gni?: boolean }
  /** Puss metall blankt med fint sandpapir. Et glass eller ei tang: metallet som er i. med = skrap med kanten av digeltanga i stedet. */
  | { a: 'puss'; id: ObjId; med?: ObjId }
  /** Bøy båndet, tråden eller strimmelen som tanga eller pinsetten holder. */
  | { a: 'bøy'; id: ObjId }
  /** Snu skilletrakten med propp i, så stilken peker opp, og åpne krana et øyeblikk, så trykket slipper ut. */
  | { a: 'luft'; id: ObjId }
  /** Tusjstrek på glasset ved væskeflata. cm = i disse høydene over bunnen i stedet. del = del avstanden mellom strekene som er der, i så mange like deler. */
  | { a: 'merk'; id: ObjId; cm?: number | number[]; del?: number }
  /** Løft litt og sett ned igjen. Er glasset frosset fast til skåla under, følger den med. */
  | { a: 'løft'; id: ObjId; s?: number }
  | { a: 'sett'; id: ObjId; felt: string; verdi: unknown }     // brytere, effekt, spenning
  | { a: 'tenn'; id: ObjId }                                    // brenner, lys, flis
  | { a: 'slukk'; id: ObjId }
  /** Før flis/flamme/papir/tråd til åpningen eller ned i. */
  | { a: 'test'; verktoy: ObjId; i: ObjId; hvor?: 'munning' | 'væske' | 'flamme'; s?: number; /** Glass over et lys: stoppeklokka en annen starter når glasset er på plass, og stopper når flammen slukner. */ klokke?: ObjId; /** Hofmann-apparatet: hvilken gass (utelatt: flamme til H2, glødende flis til O2). U-rør: hvilken arm papiret holdes i (utelatt: venstre). */ arm?: 'H2' | 'O2' | 'venstre' | 'hoyre'; /** Blyant på en tørr plate: korte merker på startlinja, plassene fra 0 (venstre) til 1 (høyre). */ merker?: number[] }
  | { a: 'filtrer'; fra: ObjId; trakt: ObjId; }
  | { a: 'koble'; fra: ObjId; til: ObjId; med: 'slange' | 'ledning' | 'saltbro'; polFra?: '+' | '-'; polTil?: '+' | '-';
      /** Navngitt kontakt fra EquipmentDef.kontakter. Går foran polFra/polTil. Utelatt: første ledige. */ kontaktFra?: string; kontaktTil?: string }
  | { a: 'koble-fra'; fra: ObjId; til?: ObjId; /** Bare ledningen i denne kontakten på `fra`, og i den andre enden på `til`. */ kontaktFra?: string; kontaktTil?: string }
  | { a: 'nullstill'; id: ObjId }                               // tarer vekt, nullstill stoppeklokke
  | { a: 'les-av'; id: ObjId; navn?: string; /** Rør på Hofmann-apparatet. Utelatt: begge. */ arm?: 'H2' | 'O2' }                   // lagre måling i journalen
  | { a: 'vent'; til?: Cond; s?: number; /** tidsraffing for visning */ fart?: number; maks?: number }
  | { a: 'kamera'; mot: ObjId | ObjId[] | Vec3; avstand?: number; vinkel?: [number, number] }
  | { a: 'si'; tekst: string };

/** En pågående handling. Grafikken animerer ut fra denne; verden driver den i step(). */
export interface Activity {
  uid: number;
  action: Action;
  /** Forløpt og forventet varighet, simulert sekund. */
  t: number;
  varighet: number;
  /** 0..1 */
  p: number;
  ferdig: boolean;
  avbrutt?: string;
  /** Hva en 'test' viste, i ord: «Den glødende flisa flammer opp. Gassen er oksygen.» */
  resultat?: string;
  /** Data som grafikken trenger: strømningsrate mL/s, farge på stråle, reagens … */
  data: Record<string, any>;
}

export interface Tube { fra: ObjId; til: ObjId; med: 'slange' | 'ledning' | 'saltbro'; polFra?: '+' | '-'; polTil?: '+' | '-';
  /** Kontaktene ledningen sitter i (ankernavn). Settes alltid av 'koble'. */
  kontaktFra?: string; kontaktTil?: string;
  /** Gass gjennom slangen akkurat nå, mL/s. Til grafikken. */
  mLs?: number;
  /** Strøm gjennom ledningen, A. */
  A?: number;
}

export interface Maling { t: number; obj: ObjId; navn: string; verdi: number; enhet: string }
/** Tidsserie fra ett instrument. t er felles for alle seriene som ble tatt samtidig. */
export interface Serie { navn: string; enhet: string; t: number[]; v: number[] }
export interface Journal {
  /** Loggboka: hva som er gjort og observert, i rekkefølge. */
  linjer: { t: number; type: 'handling' | 'observasjon' | 'måling' | 'melding'; tekst: string; obj?: ObjId; ligning?: string; forklaring?: string; niva?: 'info' | 'advarsel' | 'fare'; /** Så mange ganger det samme er meldt. */ antall?: number }[];
  /** Målinger lagret med 'les-av'. */
  malinger: Maling[];
  serier: Record<ObjId, Serie>;
  /** Spektrumsopptak fra spektrofotometeret. */
  spektre: { t: number; obj: ObjId; navn: string; nm: number[]; A: number[] }[];
}

export type WorldEvent =
  | { type: 'kjemi'; obj: ObjId; ev: ChemEvent }
  | { type: 'objekt'; hva: 'ny' | 'fjernet' | 'plassert' | 'løsnet'; obj: ObjId }
  | { type: 'maling'; obj: ObjId; navn: string; verdi: number; enhet: string }
  | { type: 'melding'; niva: 'info' | 'advarsel' | 'fare'; tekst: string; obj?: ObjId }
  | { type: 'lyd'; lyd: string; obj?: ObjId; styrke?: number }
  /** Noe gikk galt: glass sprakk, noe eksploderte eller sprutet. Ligger også i World.uhell. Forklaringen står i forklarUhell(). */
  | { type: 'uhell'; obj: ObjId; uhell: Uhell }
  | { type: 'handling'; activity: Activity; fase: 'start' | 'slutt' };

/** Avlesning på instrumenter (termometer, pH-meter, vekt, voltmeter, spektrofotometer …). */
export interface Avlesning { verdi: number | null; tekst: string; enhet: string }
