/** Alle kuraterte reaksjoner. Syre–base, felling, komplekser og generell redoks regnes ut av likevektsløseren og redoksmotoren. */
import type { KineticReaction } from '../../types.ts';
import { METALLER } from './metaller.ts';
import { FORBRENNING } from './forbrenning.ts';
import { SPALTING_ALLE } from './spalting.ts';
import { LOSNINGER } from './losninger.ts';
import { GASS } from './gass.ts';
import { ORGANISK } from './organisk.ts';
import { ORGANISK_FLERE } from './organisk-flere.ts';
import { HVERDAGSREAKSJONER } from './hverdag.ts';
import { NATURSTOFFER } from './naturstoffer.ts';
import { OSCILLATOR } from '../../oscillator.ts';

export const REACTIONS: KineticReaction[] = [...METALLER, ...FORBRENNING, ...SPALTING_ALLE, ...LOSNINGER, ...GASS, ...ORGANISK, ...ORGANISK_FLERE, ...HVERDAGSREAKSJONER, ...NATURSTOFFER, ...OSCILLATOR];
