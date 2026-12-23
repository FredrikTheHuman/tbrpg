// Byggeklossene for brettene i verden 3. Alt fra verden 2 er med, og det nye svarer til js/market.js.
// x og y er i ruter på 40 px, y er som oftest gulvet tingen står på. more går rett til motoren: piksler, tikk og px/s.
// Soner lages med area(), så de også er i ruter.
import { T, area, door } from '../w2/kit.js';
import { awake } from '../market.js';
export * from '../w2/kit.js';
export { awake };
const px = v => Math.round(v * T);
const at = (id, type, x, y, w, h, more) => ({ id, type, ...area(x, y, w, h), ...more });

// ---------- overalt ----------
// En tung ting å dytte, som kaka i verden 1. (x, y): venstre hjørne nederst. Den kan flyttes mellom minX og maxX.
export const block = (id, x, y, w, minX, maxX, needs) => ({ id, type: 'block', color: '#FFC531', x: px(x), y: px(y - 2), w: px(w), h: 80, minX: px(minX), maxX: px(maxX), needs });
// En skål på vekta. To skåler peker på hverandre med scale. limit: så stor forskjell i vekt den tåler.
export const pan = (id, scale, x, y, w, limit) => ({ id, type: 'mover', color: '#FFC531', x: px(x), y: px(y), w: px(w), h: 16, tx: px(x), ty: px(y), scale, limit });
// Hvor mange våkne er på et sted? where: (x, føtter, p) => boolsk, i ruter. Bruk den i needs(crowd, s).
export const count = (s, where) => s.players.filter(p => awake(s, p) && where((p.x + p.w / 2) / T, (p.y + p.h) / T, p)).length;

// ---------- nudelsnora ----------
// Snora selv står i build: noodle: { len: 150 }. En krok kan man henge i ved å holde inne hopp.
export const hook = (id, x, y, more) => at(id, 'hook', x - 0.3, y - 0.3, 0.6, 0.6, more);

// ---------- ansikter og mørke ----------
// face: et nummer. Alt med samme nummer på brettet har samme eier, og naboer i rekka har ulike eiere.
// Lykta er en knapp i lufta: den tennes når eieren er borti den. more: latch, light (så langt lyser den når den er tent)
export const lykt = (id, color, face, x, y, more) => ({ id, type: 'button', color, face, skin: 'lykt', ...area(x - 0.5, y - 1.2, 1, 1.2), ...more });
export const faceButton = (id, color, face, x, y, more) => ({ id, type: 'button', color, face, x: px(x) - 20, y: px(y) - 8, w: 40, h: 8, ...more });
// Steiner landes på ovenfra. face: bare for eieren. lit: true finnes bare i lyset fra lykta.
export const stone = (id, x, y, w, more) => ({ id, type: 'stone', ...area(x, y, w, 0.4), ...more });
// Forheng i en døråpning: eieren går rett gjennom, for alle andre er det en vegg.
export const noren = (id, face, x, y, h, more) => at(id, 'noren', x, y - h, 0.5, h, { face, ...more });
export const lantern = (id, x, y, more) => ({ id, type: 'lantern', x: px(x) - 14, y: px(y) - 34, w: 28, h: 34, ...more });

// ---------- stor og liten ----------
const food = kind => (id, x, y, more) => ({ id, type: 'food', kind, x: px(x) - 15, y: px(y) - 32, w: 30, h: 30, ...more });
export const dorayaki = food(1), konpeito = food(-1), tea = food(0);      // stor, liten, vanlig. more: max, back
// Et lokk som er helt til nok vekt står på det. side: true lar den store løpe rett gjennom det.
export const lid = (id, x, y, w, h, more) => at(id, 'lid', x, y, w, h, more);
// En plate som teller vekt: vanlig 1, stor 3, liten 0
export const plate = (id, color, x, y, w, weight, more) => ({ id, type: 'button', color, weight, ...area(x, y, w, 0), y: px(y) - 8, h: 8, ...more });

// ---------- doningen ----------
// (x, y): venstre hjørne nederst. w og h er skroget, i ruter. Setene (cols x rows) kommer oppå, eller inni med inside: true.
export const ride = (id, x, y, w, h, more) => at(id, 'ride', x, y - h, w, h, more);

// ---------- tromma og fyrverkeriet ----------
// Tromma står på gulvet y og er tall ruter høy (1), så man hopper opp på den.
export const drum = (id, color, x, y, w, more = {}) => { const h = more.tall ?? 1; return at(id, 'drum', x, y - h, w, h, { color, ...more }); };
export const show = (id, x, y, w, h, more) => at(id, 'show', x, y, w, h, more);
// Finalen har ingen nøkkel og ingen vanlig dør. Døra står utenfor, for resten av spillet venter at den finnes.
export const nowhere = () => door(-20, 0);
