// Byggeklossene for brettene i verden 5. Alt fra verden 2-4 er med, og det nye svarer til js/sky.js og filene i js/sky/.
// x og y er i ruter på 40 px, y er som oftest gulvet tingen står på. more går rett til motoren: piksler, tikk og px/s.
//
// Et brett i verden 5 er { id, name, world: 5, hint, demos, width, height, build(n), … } uten hard, market, tips, soloHint og stuckHint. Det kan ha
//   progress(s)              ett tall som bare vokser, 0-59. Uten den: nyeste hvileplass x 10, døra og hvor mange som er inne
//   demos                    [{ from, to, keys: [[t, x, y, pose], …] }] som i verden 4
//   early(s, ps, inputs)     før folk flytter seg. late(s, ps): etterpå
//   onFall(s, p, at)         { x, y } i piksler (øverste venstre hjørne) der den som falt, settes ned. Uten svar: der den sist sto trygt
//   won(s)                   brettet slutter når den er sann. Uten den: når alle er inne
//   join(s, p), leave(s, p), playerRow(s, p), top(s) (feltet w i bildet), keyRest(s)
//   tall                     så mange piksler av brettet får plass i høyden på en liggende telefon. flow: true: rett videre uten vinnerskjerm
import { T, area, door, thin } from '../w4/kit.js';
export { T, by, box, area, ground, brick, thin, choco, button, row, gate, bridge, mover, cp, key, door, at, RED, TEAL, PINK, YEL, BLUE, GREEN, belt, pad, crumble, nowhere, ting } from '../w4/kit.js';
const px = v => Math.round(v * T);
const thing = (id, type, x, y, w, h, more) => ({ id, type, ...area(x, y, w, h), ...more });

// ---------- overalt ----------
// En hvileplass på gulvet y. Med as: 'grunn' er den bare et merke på bakken som alt ligger der. Minst 8 bred. De står i rekkefølge i lista.
export const hvile = (id, x, y, w, more) => thing(id, 'hvile', x, y, w, 0.6, more);
// Stigen fra gulvet y0 opp til hvileplassen to på gulvet y1. x: venstre kant. Den ruller seg ut når noen har nådd to
export const stige = (id, to, x, y0, y1, more = {}) => thing(id, 'stige', x, y1, more.w || 3.6, y0 - y1, { ...more, w: px(more.w || 3.6), to });
// Døra åpner av seg selv når hvileplassen by er nådd. Uten by åpner brettet den med openDoor(s)
export const exit = (x, y, by) => door(x, y, { by });

// ---------- brett 21 ----------
// Rammen rundt hele rommet, med taket i y. gates: [{ h høyde, x midten, w fri bredde }], rests: [høyde], wind: [fra, til, fart, tikk]
export const hus = (x, y, w, h, more) => thing('hus', 'hus', x, y, w, h, more);
// Et hull, sentrert på x, med underkanten i y. side: -1 venstre vegg, 1 høyre vegg, 0 bare i klimaks. Ikke i bruk før use() eller med on: true
export const hull = (id, x, y, side, { on, ...more } = {}) => ({ id, type: 'hull', x: px(x) - 20, y: px(y) - 40, w: 40, h: 40, side, off: !on, ...more });
export const pute = (id, x, y, w, more) => thing(id, 'pute', x, y - 0.5, w, 0.5, more);

// ---------- brett 22 ----------
// De fire hikkene. homes[i] er stedene for hikk nummer i: ett [x, y] i ruter for hver hvileplass, eller null
export const hikker = (homes) => Array.from({ length: 4 }, (_, i) => ({ id: 'k' + i, type: 'hikk', x: 0, y: 0, w: 28, h: 24, homes: (homes[i] || []).map(h => h && [px(h[0]) - 14, px(h[1]) - 24]) }));
export const spok = (id, x, y, more) => thing(id, 'spok', x, y - 1.2, 1.4, 1.2, more);
export const glass = (id, x, y, w, more) => thing(id, 'glass', x, y, w, 0.5, more);
// En bjelle med midten i (x, y). i: tonen, 0-4
export const bjelle = (id, i, x, y, more) => ({ id, type: 'bjelle', x: px(x) - 16, y: px(y) - 16, w: 32, h: 32, i, ...more });
// Et tak av is som sprekker når nok skaller smeller i det. need(antall våkne)
export const tak = (id, x, y, w, h, more) => thing(id, 'tak', x, y, w, h, more);
// Den siste lille skya, som den store skya on (en hvileplass) svelger. (x, y): der den svever først
export const stor = (id, on, x, y, more) => ({ id, type: 'stor', x: px(x) - 14, y: px(y) - 24, w: 28, h: 24, on, ...more });

// ---------- brett 23 ----------
// Nøyaktig én gang på brettet: tjue faste rader, b00-b19, to for hver plass
export const band = () => Array.from({ length: 20 }, (_, i) => ({ id: 'b' + String(i).padStart(2, '0'), type: 'band', x: 0, y: 0, w: 0, h: 0 }));
// En sovende stjerne med midten i (x, y). bilde: hvilket bilde den hører til
export const stjerne = (id, bilde, x, y, more) => ({ id, type: 'stjerne', x: px(x) - 14, y: px(y) - 14, w: 28, h: 28, bilde, ...more });

// ---------- brett 24 ----------
export const dress = (peg) => ({ id: 'dora', type: 'dress', x: 0, y: 0, w: 40, h: 56, peg });
export const knagg = (id, i, x, y, more) => thing(id, 'knagg', x - 0.6, y - 1.8, 1.2, 1.8, { i, ...more });      // sentrert på x
export const karm = (id, x, y, more) => thing(id, 'karm', x - 0.7, y - 1.8, 1.4, 1.8, more);                       // sentrert på x
export const mur = (id, x, y, w, h, more) => thing(id, 'mur', x, y, w, h, more);
export const gulvkarm = (id, x, y, more) => thing(id, 'karm', x - 0.9, y - 0.8, 1.8, 0.8, { floor: true, ...more });

// ---------- brett 25 ----------
export const dyne = (id, x, y, w, more) => thing(id, 'dyne', x, y - 1, w, 1, { zone: area(x, y - 4, w, 4.2), ...more });
export const klokke = (x, y, from, to, more) => ({ ...thing('klokke', 'klokke', x, y - 2, 2, 2), from: px(from), to: px(to - 2), ...more });
export const hand = (i, y, more) => ({ id: 'hand' + i, type: 'hand', x: 0, y: px(y - 6), w: 120, h: 240, i, first: 90 + 150 * i, ...more });
export const sol = (x, y, more) => thing('sol', 'sol', x, y, 6, 6, more);
// Bobla under nesa til månen, sentrert på x, på gulvet y. Liten og stor i piksler: h, w og full, wide
export const boble = (id, x, y, more) => ({ id, type: 'boble', x: px(x) - 50, y: px(y) - 40, w: 100, h: 40, ...more });
export const smaboble = (id, x, y, more) => ({ id, type: 'boble', x: px(x) - 52, y: px(y), w: 104, h: 84, liten: true, hold: 7, rest: 45, vy: 640, ...more });
// Kulen under dyna: begynner i x på dyna y og løper mot venstre til to. kicks: prosenten av dyna den kommer ved
export const bule = (id, x, y, to, kicks, more) => ({ ...thing(id, 'bule', x, y - 0.7, 1.3, 0.7), to: px(to), kicks, ...more });
// Foten: fire tær fra x og w bort, på gulvet y. zone: hvem som blir med når den sparker
export const fot = (id, x, y, w, more) => thing(id, 'fot', x, y - 1.6, w, 1.6, { zone: area(x - 2, y - 4, w + 2.2, 4.1), ...more });
void thin;
