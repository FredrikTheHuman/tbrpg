// Hva slags verden er brettet i? Én tabell, så ingen må lete etter hard og market når det kommer en ny verden.
// Verden 2 og 3 bruker fortsatt hard og market som før. Brett i verden 4 og 5 skal ikke ha noen av dem.
//   hazards    båndene, trampolinene og fellene i hazards.js er med
//   hotel, sky hvilken modul som har reglene (se MODULES i sim.js)
//   lives      hvor man starter igjen: group (gruppas sjekkpunkt), own (sitt eget), bed (senga)
//   deathless  et fall teller ikke
//   causes     dødsårsakene telles og gir premier
//   skip       «Hopp over brettet» kan tilbys
//   tuck       en som sover langt unna, blir båret etter
//   alone      real: er man alene, må portene likevel åpnes på ordentlig. Ellers står alt åpent for den som er alene
import { LEVELS } from './levels.js';

export const TRAITS = {
  1: {},
  2: { hazards: true, lives: 'group', ring: true, speaker: true, causes: true, skip: true },
  3: { hazards: true, market: true, lives: 'own', skip: true },
  4: { hazards: true, hotel: true, lives: 'bed', causes: true, skip: true, tuck: true, alone: 'real' },
  // Verden 5 kommer senere: { hazards: true, sky: true, lives: 'own', deathless: true, skip: true, tuck: true, alone: 'real' }
};
export const traits = level => TRAITS[LEVELS[level]?.world || 1] || TRAITS[1];
