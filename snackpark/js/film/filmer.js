// De fem filmene, og når de vises. Uten nettleser, så verten og testene kan bruke fila.
//
// En film er data og én tegnefunksjon (se player.js). Hvilket brett som er først og sist i en verden, leses fra LEVELS.
// Finnes ikke verden 3 ennå, blir de to siste filmene bare aldri spurt etter.
import { LEVELS, lastInWorld } from '../levels.js';
import intro from './intro.js';
import kjokkenet from './kjokkenet.js';
import forklaringen from './forklaringen.js';
import markedet from './markedet.js';
import stjerna from './stjerna.js';

export const FILMS = { intro, kjokkenet, forklaringen, markedet, stjerna };
const BEFORE = { 1: 'intro', 2: 'kjokkenet', 3: 'markedet' }, AFTER = { 2: 'forklaringen', 3: 'stjerna' };

const world = (i) => LEVELS[i]?.world || 1;
// Filmen som hører til rett før dette brettet, eller rett etter at det er klart. '' når det ikke er noen.
export const filmBefore = (i) => (LEVELS[i] && (i === 0 || lastInWorld(i - 1)) && BEFORE[world(i)]) || '';
export const filmAfter = (i) => (LEVELS[i] && lastInWorld(i) && AFTER[world(i)]) || '';
export const filmLength = (name) => FILMS[name]?.seconds || 0;
export const hasMarket = () => LEVELS.some((L) => L.world === 3);
