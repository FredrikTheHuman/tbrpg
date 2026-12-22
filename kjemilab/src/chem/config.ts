/** Globale brytere for kjemimodellen. UI kan endre dem mens laben kjører. */
export interface ChemConfig {
  /** Skolemodell: alle aktivitetskoeffisienter settes til 1. */
  ideell: boolean;
  /** Ionestyrken kappes her i Davies-likningen, som ikke gjelder for konsentrerte løsninger. */
  Imaks: number;
  /** Største tidssteg i engine, sekund. */
  hMaks: number;
  /** Romluftens relative fuktighet, 0..1. */
  luftfuktighet: number;
}

export const config: ChemConfig = { ideell: false, Imaks: 0.5, hMaks: 0.25, luftfuktighet: 0.4 };
