// Filmene, og når de vises. Uten nettleser, så verten og testene kan bruke fila.
//
// En film er data og én tegnefunksjon (se player.js). Hvilket brett som er først og sist i en verden, leses fra LEVELS.
// Finnes ikke verdenen ennå, blir filmene som hører til den, bare aldri spurt etter. MID: et lite glimt midt i en verden.
import { LEVELS, lastInWorld } from '../levels.js';
import intro from './intro.js';
import kjokkenet from './kjokkenet.js';
import forklaringen from './forklaringen.js';
import markedet from './markedet.js';
import stjerna from './stjerna.js';
import hotellet from './hotellet.js';
import glimta from './glimta.js';
import utsjekket from './utsjekket.js';
import overskyene from './overskyene.js';
import glimtb from './glimtb.js';
import morgen from './morgen.js';

export const FILMS = { intro, kjokkenet, forklaringen, markedet, stjerna, hotellet, glimta, utsjekket, overskyene, glimtb, morgen };
const BEFORE = { 1: 'intro', 2: 'kjokkenet', 3: 'markedet', 4: 'hotellet', 5: 'overskyene' }, AFTER = { 2: 'forklaringen', 3: 'stjerna', 4: 'utsjekket', 5: 'morgen' };
const MID = { bakdeg: 'glimta', nordlys: 'glimtb' }; // etter dette brettet (id), på vei til det neste

const world = (i) => LEVELS[i]?.world || 1;
// Filmen som hører til rett før dette brettet, eller rett etter at det er klart. '' når det ikke er noen.
export const filmBefore = (i) => (LEVELS[i] && (i === 0 || lastInWorld(i - 1)) && BEFORE[world(i)]) || '';
export const filmAfter = (i) => (LEVELS[i] && lastInWorld(i) && AFTER[world(i)]) || '';
export const filmMid = (i) => (LEVELS[i + 1] && !lastInWorld(i) && MID[LEVELS[i].id]) || '';
export const filmLength = (name) => FILMS[name]?.seconds || 0;
// Går spillet videre etter det brettet filmen kommer etter? Ellers slutter filmen med `less` og en ordentlig avslutning (k.more).
export const more = (name) => { const w = Object.keys(AFTER).find((q) => AFTER[q] === name); return !w || LEVELS.some((L) => (L.world || 1) > +w); };
