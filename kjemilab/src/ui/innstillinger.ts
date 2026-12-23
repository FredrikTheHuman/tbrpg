/** Forvalgte innstillinger, og hvordan lagrede valg fra eldre utgaver leses. */
import type { Innstillinger } from './tjenester.ts';

/** `skolemodell` må være den samme som `config.ideell` i src/chem/config.ts: håndbokforsøkene er prøvd med den. */
export const STANDARD: Innstillinger = { tema: 'dag', kvalitet: 'auto', lyd: true, volum: 0.6, skolemodell: false, etiketter: true, hurtigtaster: true, utgave: 2 };
/** Fram til utgave 2 var lærebokmodellen forvalgt. Et gammelt lagret valg er derfor ikke noe brukeren har tatt stilling til. */
export const lagredeInnstillinger = (l: Partial<Innstillinger>): Innstillinger => ({ ...STANDARD, ...l, ...(l.utgave === STANDARD.utgave ? {} : { skolemodell: STANDARD.skolemodell, utgave: STANDARD.utgave }) });
