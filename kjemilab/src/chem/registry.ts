/** Samler alle data og gir raske oppslag. Eneste sted resten av koden henter kjemidata fra. */
import type { AqSpeciesDef, ComponentDef, KineticReaction, RedoxCouple, Substance } from './types.ts';
import { COMPONENTS_UORGANISK } from './data/components.ts';
import { COMPONENTS_ORGANISK } from './data/components-organisk.ts';
import { blekede } from './data/bleking.ts';
import { AQ_SPECIES_UORGANISK } from './data/aqspecies.ts';
import { AQ_SPECIES_ORGANISK } from './data/aqspecies-organisk.ts';
import { UORGANISKE } from './data/substances/uorganisk.ts';
import { ORGANISKE } from './data/substances/organisk.ts';
import { REACTIONS as REAKSJONER } from './data/reactions/index.ts';
import { COUPLES as PAR } from './data/redox.ts';
import { settSmeltevarme } from './smeltevarme.ts';

export const COMPONENTS: ComponentDef[] = [...COMPONENTS_UORGANISK, ...COMPONENTS_ORGANISK, ...blekede(COMPONENTS_ORGANISK)];
export const AQ_SPECIES: AqSpeciesDef[] = [...AQ_SPECIES_UORGANISK, ...AQ_SPECIES_ORGANISK];
export const SUBSTANCES: Substance[] = [...UORGANISKE, ...ORGANISKE];
SUBSTANCES.forEach(settSmeltevarme);
export const REACTIONS: KineticReaction[] = REAKSJONER;
export const COUPLES: RedoxCouple[] = PAR;

export const component = new Map(COMPONENTS.map((c) => [c.id, c]));
export const aqSpecies = new Map(AQ_SPECIES.map((s) => [s.id, s]));
export const substance = new Map(SUBSTANCES.map((s) => [s.id, s]));
