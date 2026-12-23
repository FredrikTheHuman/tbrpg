// Byggeklossene for brettene i verden 4. Alt fra verden 2 og 3 er med, og det nye svarer til js/hotel.js.
// x og y er i ruter på 40 px, y er som oftest gulvet tingen står på. more går rett til motoren: piksler, tikk og px/s.
// Soner lages med area(), så de også er i ruter. Alt kan ha room, from, to (rom.js) og off.
//
// Et brett i verden 4 er { id, name, world: 4, hint, demos, width, height, build(n), … } uten hard, market, tips, soloHint og stuckHint. Det kan ha
//   progress(s)              ett tall som bare vokser. Uten den: nyeste seng, døra og hvor mange som er inne
//   demos                    [{ from, to, keys: [[t, x, y, pose], …] }]: from og to er progress, t er tikk, x og y er ruter (y: gulvet), pose er
//                            walk, jump, stand, sit, fall eller sleep. 4-7 sekunder
//   early(s, ps, inputs)     før folk flytter seg. late(s, ps): etterpå. onDeath(s, p, cause, at): noen døde i at
//   bedOf(s, p, at)          id-en til senga en som døde i at, skal våkne i. '' eller uten den: den nyeste
//   join(s, p), leave(s, p), playerRow(s, p), top(s) (feltet w i bildet), keyRest(s), groups: true (brett 18)
import { T, area, choco, crusher, spikes, ball } from '../w3/kit.js';
export * from '../w3/kit.js';
const px = v => Math.round(v * T);
const at = (id, type, x, y, w, h, more) => ({ id, type, ...area(x, y, w, h), ...more });

// ---------- overalt ----------
// En fast seng: 4 ruter bred og 1 høy, og den som er nyest nådd, er den man våkner i. La det være 4 ruter luft over.
export const bed = (id, x, y, more) => ({ ...at(id, 'bed', x, y - 1, 4, 1), fixed: true, ...more });
// Badevann. flow: den veien en seng driver, -1 eller 1. cause: hva det heter å falle ned her (h_bad om ikke noe annet står)
export const bath = (x, y, w, H, more) => ({ ...choco(x, y, w, H), ...more });
export const lysekrone = (id, x, y, drop, more) => crusher('lysekrone', id, x, y, 2.4, 1.4, drop, more);
export const strykejern = (id, x, y, drop, more) => crusher('strykejern', id, x, y, 2, 1.2, drop, { warn: 45, ...more });
export const presse = (id, x, y, w, h, drop, more) => crusher('press', id, x, y, w, h, drop, { warn: 45, ...more });
export const vifte = (id, x, y, len, more) => spikes(id, x, y, len, { dir: 'down', skin: 'vifte', ...more });
export const strikkepinner = (id, x, y, len, more) => spikes(id, x, y, len, { skin: 'strikkepinner', ...more });
export const stovsuger = (id, x, y, tx, more) => ({ ...ball(id, x, y, tx, { size: 1 }), skin: 'stovsuger', ...more });
// solid: 'wall', 'deck' eller ''. Bare til pynt uten solid.
export const ting = (id, skin, x, y, w, h, more) => at(id, 'ting', x, y, w, h, { skin, ...more });

// ---------- brett 16: rommene ----------
export const room = (id, x0, x1, more) => at(id, 'room', x0, more.top ?? 0, x1 - x0, (more.floor ?? 20) - (more.top ?? 0), { ...more, top: undefined, floor: undefined });

// ---------- brett 17: senga som ruller ----------
export const rollingBed = (id, x, y, more = {}) => ({ ...at(id, 'bed', x, y - 1, 4, 1), fixed: false, ...more });
export const spot = (x, y) => ({ x: px(x), y: px(y) });            // et par kroker i gulvet y: venstre kant av senga står i x
export const point = (x, y) => [px(x), px(y - 1)];               // et punkt på turen (path): senga på gulvet y
// En kile i gulvet y stopper senga (ikke folk) til knappen med fargen by er trykket.
export const kile = (id, x, y, by, more) => at(id, 'kile', x, y - 0.8, 1.2, 0.8, { by, ...more });
// Rist på linje med gulvet y. holds: 'folk' eller 'seng'. by: fargen på knappen som ruller teppet over
export const rist = (id, x, y, w, holds, more) => at(id, 'rist', x, y, w, 0.4, { holds, ...more });

// ---------- brett 18: fellene ----------
export const trap = (id, kind, x, y, w, h, more) => at(id, 'trap', x, y, w, h, { kind, ...more });

// ---------- brett 19: anda ----------
export const duck = (id, x, y, more = {}) => { const h = more.tall ?? 4; return at(id, 'duck', x - 1.5, y - h, 3, h, more); };   // sentrert på x. tall: hvor høyt hun sitter
export const pool = (id, x, y, w, more) => at(id, 'pool', x, y - 0.4, w, 0.5, more);

// ---------- brett 19 og 20: jakta ----------
// from og to er venstre kant av den som jakter, i ruter. zone: area(). drop: [x, gulv]
export const chase = (id, y, w, h, { from, to, zone, drop, ...more }) => ({ ...at(id, 'jakt', from, y - h, w, h, more), from: px(from), to: px(to), zone, drop: { x: px(drop[0]), y: px(drop[1] - 1) } });

// ---------- brett 20: reprisene ----------
export const echoes = () => Array.from({ length: 10 }, (_, i) => ({ id: 'e' + i, type: 'echo', x: 0, y: 0, w: 36, h: 40 }));
export const bjelle = (id, i, row, x, y, more) => at(id, 'bjelle', x - 0.4, y - 0.5, 0.8, 0.5, { i, row, ...more });
// En lysekrone som venter til noen har stått stille under den i drøyt fire sekunder (still). Tell ned med p.still / still.
export const wait = (id, x, y, drop, more) => lysekrone(id, x, y, drop, { still: 250, warn: 20, ...more });
// Hoveddøra åpner når alle klokkene er nede samtidig. Klemmen dekker det man lander på utenfor. jakt og snow: id-ene til armene og fonna
export const hoveddor = (id, x, y, h) => at(id, 'hoveddor', x, y - h, 0.8, h);
export const klem = (id, x, y, w, h, more) => at(id, 'klem', x, y - h, w, h, more);
