/** KONTRAKT – håndbok. Forsøk er data; handbook/runner.ts kjører dem på World. */
import type { Reagens } from '../chem/types.ts';
import type { Action, Cond, EquipmentId, ObjId } from '../lab/types.ts';

export type Niva = 'naturfag' | 'kjemi1' | 'kjemi2' | 'utforsk';

export interface Steg {
  /** Instruksjon i imperativ, slik den står i et forsøkshefte. */
  tekst: string;
  /** Tilleggsråd, vises dempet. */
  tips?: string;
  /** Det demoen gjør for å utføre steget. */
  handlinger: Action[];
  /** Lyset i rommet er slukket når steget vises. Et tall: først etter så mange handlinger. */
  mørkt?: true | number;
  /** Hva man skal se etterpå. */
  observer?: string;
  /** «Hva betyr det?»: det vi kan slutte av nettopp det eleven så. Høyst to korte setninger. Kommer etter `observer`, og aldri uten. */
  slutning?: string;
  /** Et uhell med vilje, så klassen ser hvorfor reglene er som de er. Merkes «Bare her i laben». Mengden skal ikke stå i lista over kjemikalier. */
  bareILaben?: true;
  /** Vanlige feil som bør sies fra om med det samme når brukeren gjør steget selv. Sies én gang per steg. */
  pass?: { naar: Cond; tekst: string }[];
  /** Når steget regnes som utført i «gjør selv»-modus. Utelatt: brukeren trykker Neste. */
  ferdig?: Cond;
  /** Faglige påstander som MÅ holde etter steget. Kjøres som automatiske tester. */
  forvent?: { hva: string; c: Cond }[];
}

export interface Forsok {
  id: string;              // 'titrering-sterk-syre'
  tittel: string;
  niva: Niva;
  tema: string;            // 'Syrer og baser', 'Redoks', 'Organisk kjemi' …
  /** Kort linje til kortet i oversikten. */
  ingress: string;
  minutter: number;
  vanskelighet: 1 | 2 | 3;
  hensikt: string;
  /** Glassene med det man skal finne ut hva er, eller hvor mye det er av. Panelet røper ikke svaret før forsøket er ferdig. */
  ukjent?: ObjId[];
  /** Teori før forsøket. Avsnitt. */
  bakgrunn: string[];
  /** Til lesing og sjekkliste. Oppsettet skjer i `oppsett`. */
  utstyr: { type: EquipmentId; navn: string; antall?: number }[];
  /** Det klassen trenger i tillegg, og som ikke finnes i laben: «Tusj til å merke rørene», «Grytevotter». Vises nederst under «Utstyr». */
  dessuten?: string[];
  kjemikalier: { hva: Reagens; navn: string; mengde: string }[];
  hms: { tekst: string[]; vernebriller: boolean; hansker?: boolean; avtrekk?: boolean; avfall: string };
  /** Setter opp benken. Kjøres øyeblikkelig når man trykker «Sett opp». */
  oppsett: Action[];
  steg: Steg[];
  /** Forventet resultat, regneeksempel, tolkning. */
  resultat: string[];
  ligninger: string[];
  /** «Hva fant vi ut?» når forsøket er vist: to til fire funn, og det vi kan slutte av hvert av dem. */
  oppsummering?: { funn: string; slutning: string }[];
  /** Ett svar på hensikten. Følger alltid med `oppsummering`. */
  svar?: string;
  sporsmal: { q: string; a: string }[];
  feilkilder?: string[];
  /** Objektene målingen logges fra til graf, f.eks. pH mot tilsatt volum. */
  graf?: { x: 'tid' | 'volum'; kilde: ObjId; y: ObjId[]; xNavn: string; yNavn: string };
  relatert?: string[];
}
