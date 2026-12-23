// Brett 24, «Jeg dør!»: den som bærer døra på ryggen, ER døra. Alle som går inn i en tom ramme, kommer flygende ut av den, den veien den ser.
// Åtte steder, fra venstre mot høyre. Reglene står i js/sky/dress.js.
//   1 Gapet: skyt en venn over. Den som når knaggen på den andre siden, får døra, og så kommer resten.
//   2 Den andre veien: to knapper på hver sin side av et fjell. Den som er dør, må snu seg.
//   3 Fart: rammene ligger i gulvet. Hopper du ned i dem, kommer du fortere ut. Det siste gapet krever at du stuper fra det høye brettet.
//   4 Bjellene: to øyer uten bro. Den som er dør, sikter, og de andre flyr gjennom bjellene. Er alle ringt, kommer broa.
//   5 Skyen: heisen kjører den som er dør, opp langs et fjell med hull i. Den stopper ved hvert hull som mangler et besøk.
//   6 Veggen: den må rase, og det eneste dere har å slå med, er dere selv. SPLÆTT
//   7 Høyt der oppe: knaggene henger over ingenting. Ta døra i flukt, og land som dør.
//   8 Hengslene.
// Ingen blir igjen: det er en ramme overalt der man kan stå, og alle rammer fører til døra.
import { T, YEL, TEAL, BLUE, RED, GREEN, ground, brick, thin, hvile, dress, knagg, karm, gulvkarm, mur, button, gate, mover, bjelle, ting, door } from './kit.js';
import { crew, wearer, hang, tell, setOff } from '../sky.js';
import { present } from '../folk.js';

// Gulvene, og stedene hjernen til robotene også trenger. DRESS kaster 8 ruter på flat mark, 9 med tasten fram og 7 med tasten tilbake
// S: så langt til høyre for bjellene begynner heisen. Gapet etter bjellene er 19 ruter: ingen kommer over det før broa er der, heller ikke med et stup
const W = 302, H = 30, S2 = 60;
export const S = S2 - 21;
export const Y = { F: 24, B: 23, TOP: 8, HOLES: [20, 16, 12] };
const { F, B, TOP, HOLES } = Y, A0 = 15, LIFT = 11, LAST = 25, E = 222.5 + S2;
// Skyene høyt oppe: x, y, og hvilken vei man må videre. Først bortover, så ned i en grop, og så opp igjen i sikksakk
export const AIR = [[156.9, TOP, 1], [165.8, TOP - 1, 1], [176, TOP, 1], [184.9, TOP - 1, 1], [195.1, TOP + 4, 1], [206.5, TOP + 7, 1], [212.5, TOP + 4, -1], [206.5, TOP + 1, 1], [212.5, TOP - 2, 1]].map(([x, y, f]) => [x + S2, y, f]);
export const PEGS = [10.2, 19.6, 27.3, 35.3, 45.5, 74.2, 86, 101.2, 115.2, 133.2, 115.6 + S, 127.4 + S, 136.2 + S, 160 + S, 172.2 + S, ...AIR.map(([x, , f]) => x + (f > 0 ? 1.3 : 2.7)), E + 2.6, E + 14];
// Bjellene: til venstre, midt i flukten, høyt (den som er dør, må hoppe) og langt (de andre må stupe)
export const BELLS = [[109.6, B - 2.4], [138.6, B - 2.4], [144.4, B - 1.4], [137.7, B - 5]];
const ISLE = i => [0, 1, 1, 2, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 6][i] ?? i;
const EDGE = { 1: 2, 3: 4, 6: 7, 10: 11, 12: 13, 24: 25 };       // sovner den som bærer, går døra til neste knagg på samme øy
const VALUE = [0, 2, 4, 7, 9, 19, 22, 24, 27, 28, 38, 39, 45, 46, 48, 49, 50, 51, 52, 53, 54, 55, 56, 57, 58, 59];                              // framgangen når knaggen er nådd
const obj = (s, id) => s.objects.find(o => o.id === id), at = s => +s.bed.slice(1);

export default {
  id: 'jegdor', name: 'Jeg dør!', world: 5, tall: 540,
  demos: [
    { from: 0, to: 6, keys: [[0, 5, F, 'walk'], [60, 7.4, F, 'stand'], [100, 7.4, F, 'stand'], [101, 10.6, F, 'jump'], [141, 18.6, F, 'stand'], [210, 19.6, F, 'stand']] },
    { from: 7, to: 16, keys: [[0, 50.5, B, 'walk'], [60, 46, B - 3, 'stand'], [130, 44.4, B - 3, 'jump'], [172, 37.2, B - 4, 'stand'], [240, 37.2, B - 4, 'stand']] },
    { from: 17, to: 21, keys: [[0, 63.6, B - 2, 'walk'], [40, 66, B - 4, 'jump'], [80, 68.5, B + 0.8, 'fall'], [100, 75, B, 'jump'], [145, 87, B, 'stand'], [220, 87, B, 'stand']] },
    { from: 22, to: 26, keys: [[0, 87, B, 'walk'], [30, 90.3, B - 2, 'jump'], [60, 93, B - 4, 'walk'], [90, 95.5, B + 0.8, 'fall'], [100, 95.5, B + 0.8, 'fall'], [101, 102, B, 'jump'], [146, 115, B, 'stand'], [225, 115, B, 'stand']] },
    { from: 27, to: 37, keys: [[0, 119.5, B - 2, 'walk'], [40, 122.4, B - 4, 'jump'], [60, 123.6, B - 4, 'walk'], [90, 125.1, B + 0.8, 'fall'], [95, 125.1, B + 0.8, 'fall'], [96, 133.5, B, 'jump'], [120, 139, B - 1.8, 'fall'], [165, 147, H + 1, 'fall'], [166, 122.4, B - 4, 'sit'], [230, 122.4, B - 4, 'sit']] },
    { from: 38, to: 45, keys: [[0, 116 + S, B, 'walk'], [70, 121.4 + S, B, 'stand'], [90, 121.4 + S, B, 'stand'], [91, 128 + S, 20, 'jump'], [132, 135.6 + S, 20, 'stand'], [150, 136.4 + S, 20, 'sit'], [240, 136.4 + S, 20, 'sit']] },
    { from: 46, to: 47, keys: [[0, 150, TOP - 2, 'walk'], [40, 153, TOP - 4, 'jump'], [70, 155.4, TOP + 0.8, 'fall'], [75, 155.4, TOP + 0.8, 'fall'], [76, 160, TOP, 'jump'], [100, 164.4, TOP - 1.8, 'fall'], [125, 164.4, TOP, 'sit'], [230, 164.4, TOP, 'sit']].map(([k, x, ...more]) => [k, x + S, ...more]) },
    { from: 48, to: 48, keys: [[0, 160 + S, TOP, 'walk'], [30, 162.5 + S, TOP, 'stand'], [60, 162.5 + S, TOP, 'stand'], [61, 172.2 + S, TOP, 'jump'], [101, AIR[0][0] + 1.5, TOP, 'stand'], [200, AIR[0][0] + 1.5, TOP, 'stand']] },
    // Én for hver av skyene der oppe: inn i ramma, og ut av døra mot neste knagg
    ...AIR.map(([x, y, f], i) => { const n = AIR[i + 1] || [E + 1.6, TOP], k = x + (f > 0 ? 0.75 : 3.25), w = x + (f > 0 ? 3.5 : 0.5); return { from: 49 + i, to: 49 + i, keys: [[0, x + 2, y, 'walk'], [30, k, y, 'stand'], [70, k, y, 'stand'], [71, w, y, 'jump'], [111, n[0] + 2, n[1], 'stand'], [220, n[0] + 2, n[1], 'stand']] }; }),
    { from: 58, to: 58, keys: [[0, E + 3, TOP, 'walk'], [130, E + 13.6, TOP, 'stand'], [230, E + 13.6, TOP, 'stand']] },
    { from: 59, to: 59, keys: [[0, E + 6, TOP, 'walk'], [50, E + 8.8, TOP, 'stand'], [90, E + 8.8, TOP, 'stand'], [91, E + 14, TOP, 'jump'], [130, E + 14, TOP, 'stand'], [220, E + 14, TOP, 'stand']] },
  ],
  width: W * T, height: H * T,

  progress(s) {
    const d = obj(s, 'dora'), i = at(s), on = ids => ids.filter(id => obj(s, id).latched).length, k = d.m.best;
    let v = VALUE[k]; if (i === 2 && k < 5) v = 9 + 3 * on(['v0', 'v1']) + (k > 3 ? 1 : 0); if (i === 3) v = Math.max(v, 17);
    if (i === 5) v = Math.max(v, 28 + 2 * BELLS.filter((b, q) => obj(s, 'b' + q).st === 3).length); if (i === 6 && k < LIFT + 1) v = Math.max(v, 39 + 2 * on(['h0', 'h1', 'h2'])); if (i === 7 && k < 14) v = Math.max(v, 46 + (obj(s, 'mur').m.u >= 50 ? 1 : 0) + (obj(s, 'mur').st === 3 ? 1 : 0));
    return Math.min(59, v + (d.st === 3 ? 1 : 0) + (s.players.some(p => p.done) ? 1 : 0));
  },
  // Den som bærer døra og faller, havner der døra sist var ved en knagg. De som ikke stupte fort nok, havner på trinnet eller på det høye brettet,
  // så neste forsøk er rett foran dem, og ti stykker ikke hoper seg opp på samme sted. Alle andre der de sist sto, og der er det en ramme
  onFall(s, p) {
    const d = obj(s, 'dora'), k = d.m.best, x = p.x / T, on = q => ({ x: Math.round((q + (p.seat % 2 ? 1 : -1.3)) * T - p.w / 2), y: (B - (p.seat % 2 ? 4 : 2)) * T - p.h });
    if (d.m.id !== p.id) return x > 75 && x < 85 && k === 5 ? on(64.9) : x > 102 && x < 114 && k === 7 ? on(91.9) : x > 134 && at(s) === 5 ? on(121.5) : undefined;
    if (k === LIFT) return { x: (122 + S) * T, y: B * T - p.h }; if (k >= A0 && k < A0 + AIR.length) { const [x, y] = AIR[k - A0]; return { x: Math.round((x + 2) * T - p.w / 2), y: y * T - p.h }; }
    const n = obj(s, 'n' + k); return { x: Math.round(n.x + n.w / 2 - p.w / 2), y: n.y + n.h - p.h };
  },
  late(s, ps) {
    const d = obj(s, 'dora'), k = +d.m.peg.slice(1);
    // Uten noen under seg peker døra den veien man skal videre. Bare på fjellet og ved bjellene, der begge veier trengs, blir den som den ble hengt
    if (d.st === 0 && k !== 4 && k !== 8 && k !== 9) { d.m.f = AIR[k - A0]?.[2] || 1; d.m.flip = s.clock; }
    if (d.st === 3) { const h = obj(s, 'n' + LAST); Object.assign(s.door, { x: Math.round(h.x + h.w / 2 - s.door.w / 2), y: h.y + h.h - s.door.h, hidden: false }); }   // også når noen kommer og brettet bygges på nytt
    if (at(s) === 5) this.bells(s, crew(s));
    if (at(s) >= 6 && d.m.best <= LIFT + 1) this.holes(s, d);
    if (at(s) >= 5) { this.lift(s, d); obj(s, 'heis').def.ty = obj(s, 'heis').y0; }
    const last = obj(s, 'k20'); if (obj(s, 'mur').st === 3 && !last.off) setOff(s, last, true, 0);      // ramma ved veggen ryker med i raset, ellers sto den i veien
    // Knappene på fjellet: er det gått to minutter, holder det med den ene
    if (at(s) === 2) { d.m.wall = (d.m.wall || 0) + 1; if (d.m.wall > 5400) for (const [a, b] of [['v0', 'v1'], ['v1', 'v0']]) if (obj(s, a).latched) obj(s, b).latched = true; }
  },
  // Broa kommer når alle bjellene har ringt. Går det ett minutt uten en ny, holder det med én mindre. Er bare én ved tastene, er det ingen som kan
  // hoppe med døra på ryggen, og da ringer den høye av seg selv til slutt
  bells(s, all) {
    const m = obj(s, 'dora').m, list = BELLS.map((b, i) => obj(s, 'b' + i)), left = list.filter(o => o.st !== 3), alone = all.length < 2 || s.solo;
    if (m.rung !== left.length) { m.rung = left.length; m.rungT = s.clock; }
    const wait = s.clock - m.rungT; if (left.length && (wait > 3600 || (alone && wait > 40 && left.length === 1 && left[0].id === 'b3'))) { left[left.length - 1].st = 3; tell(s, 'bjelle', left[left.length - 1], { i: left[left.length - 1].q.i }); }
    if (!left.length && obj(s, 'bro').off && wait > 40) { setOff(s, obj(s, 'bro'), false, 0); tell(s, 'hvile', obj(s, 'bro')); }
  },
  // Hullene. Den som bærer døra, kommer seg ikke ut av et hull med den på ryggen: etter to og et halvt sekund går døra tilbake til heisen av seg selv,
  // og ramma i hullet virker for alle. Går det et minutt uten et nytt besøk, trykkes en av knappene inn likevel
  holes(s, d) {
    const m = d.m, w = d.st === 1 ? wearer(s) : null, x = w ? w.x / T : 0, y = w ? (w.y + w.h) / T : 0, left = [0, 1, 2].map(i => obj(s, 'h' + i)).filter(b => !b.off && !b.latched);
    m.inne = w && present(w) && x > 133.6 + S && x < 139 + S && y > TOP + 1 && y < HOLES[0] + 0.2 ? (m.inne || 0) + 1 : 0;
    if (m.inne > 150) { m.inne = 0; hang(s, d, obj(s, 'n' + LIFT), 1); }
    if (m.hl !== left.length) { m.hl = left.length; m.hT = s.clock; } if (left.length && s.clock - m.hT > 3600) { left[0].latched = true; tell(s, 'hvile', left[0]); }
  },
  // Heisen er en sky. Med døra om bord går den til neste hull som mangler et besøk, venter i to sekunder, og fire til om noen er på vei.
  // Uten døra, eller når døra er rastløs, kommer den ned til benken. Er alle hullene besøkt, går den til toppen og blir der.
  lift(s, d) {
    const c = obj(s, 'heis'), k = obj(s, 'n' + LIFT), m = d.m, w = d.st === 1 ? wearer(s) : null, left = [0, 1, 2].filter(i => { const b = obj(s, 'h' + i); return !b.off && !b.latched; });
    const aboard = d.st === 0 ? m.peg === k.id : !!w && present(w) && w.x + w.w > c.x && w.x < c.x + c.w && w.y + w.h < c.y + 8 && w.y > c.y - 200, was = c.y;
    if (aboard && !w && k.y + k.h !== c.y) d.y = c.y - k.h;
    k.x = c.x + Math.round(2.9 * T) - k.w / 2; k.y = c.y - k.h; if (d.st === 0 && m.peg === k.id) { d.x = Math.round(k.x + k.w / 2 - d.w / 2); d.y = k.y; }
    if (!aboard && m.best <= LIFT) { c.y0 = B * T; m.stop = 0; return; }
    if (!left.length) { c.y0 = TOP * T; return; }
    if (m.uro && w) { c.y0 = B * T; return; }
    m.hole = left.includes(m.hole) ? m.hole : left[0]; c.y0 = HOLES[m.hole] * T;
    if (was !== c.y0) { m.stop = 0; return; }
    const coming = m.n > 0 || s.players.some(p => present(p) && p.toss && p.y < c.y + 200);
    if (++m.stop > (coming ? 360 : 120) && left.length > 1) { m.hole = left[(left.indexOf(m.hole) + 1) % left.length]; m.stop = 0; }
  },

  build(n) {
    const holes = n < 2 ? 1 : n < 3 ? 2 : 3;
    return {
      solids: [
        ground(0, F, 11, H), ground(17.5, F, 10.5, H),                                                                               // Gapet
        ground(33.5, B, 34.1, H), ground(41.5, B - 1.5, 8, B), ground(43.5, B - 3, 4, B - 1.5), brick(35.8, B - 4, 3.2, 0.5), brick(52, B - 4, 3.2, 0.5), brick(57, 6, 2, B - 9),   // Den andre veien
        ground(67.6, B + 0.8, 1.8, H), ground(69.4, B, 5.6, H), thin(61.8, B - 2, 3), thin(64.9, B - 4, 2.6),                        // Fart
        ground(84.4, B, 10.2, H), ground(94.6, B + 0.8, 1.8, H), ground(96.4, B, 5.6, H), thin(88.9, B - 2, 2.9), thin(91.9, B - 4, 2.6),
        ground(113.5, B, 10.7, H), ground(124.2, B + 0.8, 1.8, H), ground(126, B, 8, H), thin(118.6, B - 2, 2.8), thin(121.5, B - 4, 2.6),       // Bjellene
        ground(114 + S, B, 10, H), ground(134 + S, HOLES[0], 18, H), ground(134 + S, HOLES[1], 5, HOLES[1] + 1), ground(134 + S, HOLES[2], 5, HOLES[2] + 1), ground(134 + S, TOP, 5, TOP + 1), ground(139 + S, TOP, 13, HOLES[0]),   // Skyen
        ground(152 + S, TOP, 2.5, H), ground(154.5 + S, TOP + 0.8, 1.8, H), ground(156.3 + S, TOP, 16.7, H), thin(148.9 + S, TOP - 2, 2.9), thin(151.8 + S, TOP - 4, 2.6), brick(165 + S, -8, 3, 8),   // Veggen
        ground(E, TOP, 19, H), brick(E + 17, 0, 2, TOP),                                                                     // Hengslene
      ],
      objects: [
        hvile('r0', 1, F, 9, { as: 'grunn' }), hvile('r1', 17.5, F, 10.4, { as: 'grunn', hent: 900 }), hvile('r2', 33.5, B, 8, { as: 'grunn', hent: 900 }), hvile('r3', 59.2, B, 8.3, { as: 'grunn', hent: 900 }), hvile('r4', 84.4, B, 10.2, { as: 'grunn', hent: 900 }), hvile('r5', 113.5, B, 10.7, { as: 'grunn', hent: 900 }),
        hvile('r6', 114 + S, B, 10, { as: 'grunn', hent: 900 }), hvile('r7', 140 + S, TOP, 10, { as: 'grunn', hent: 900 }), hvile('r8', E + 1, TOP, 10, { as: 'grunn', hent: 900 }),
        dress('n0'), ...PEGS.map((x, i) => (i >= A0 && i < A0 + AIR.length ? knagg('n' + i, i, x, AIR[i - A0][1] - 0.7, { air: true, oy: i }) : knagg('n' + i, i, x, i < 3 ? F : i === 4 ? B - 3 : i <= LIFT ? B : TOP, { oy: ISLE(i), last: i === LAST, to: EDGE[i] ? 'n' + EDGE[i] : '' }))),
        ...[[3, F], [7.4, F], [21.2, F], [24.9, F], [39.4, B], [51, B], [60.6, B], [68.5, B + 0.8, 1], [88, B], [95.5, B + 0.8, 1], [117.4, B], [125.1, B + 0.8, 1], [116.9 + S, B], [121.4 + S, B], ...HOLES.map(y => [138.2 + S, y]), [142.6 + S, TOP], [147.4 + S, TOP], [155.4 + S, TOP + 0.8, 1], [162.5 + S, TOP], ...AIR.map(([x, y, f]) => [x + (f > 0 ? 0.75 : 3.25), y]), [E + 8.8, TOP], [E + 12.2, TOP]].map(([x, y, floor], i) => (floor ? gulvkarm : karm)('k' + i, x, y)),
        button('v0', TEAL, 37.2, B - 4, { latch: true }), button('v1', BLUE, 53.8, B - 4, { latch: true }), gate('p0', TEAL, 57, B - 3, 0.8, 3, { latch: true }), gate('p1', BLUE, 58.2, B - 3, 0.8, 3, { latch: true }),
        ...BELLS.map(([x, y], i) => bjelle('b' + i, i, x, y, { need: n => (n < 5 ? 1 : n < 8 ? 2 : 3) })), { ...ting('bro', 'sky', 134, B, S - 20, 0.6, { solid: 'deck' }), off: true },
        mover('heis', 124.5 + S, B, 4, 124.5 + S, B, { by: 'heis', speed: 80 }),
        ...HOLES.map((y, i) => button('h' + i, [YEL, RED, GREEN][i], 136.4 + S, y, { latch: true, off: i >= holes })),
        mur('mur', 165 + S, 0, 3, TOP),
        ...AIR.map(([x, y], i) => ting('sky' + i, 'sky', x, y, 4, 0.5, { solid: 'deck' })),
      ],
      door: door(-20, 0, { hidden: true }), checkpoints: [],
      decor: [['tre', 0.6, F, 1.8, 3], ['sau', 8.6, F], ['stein', 26, F, 1.5, 0.8], ['tre', 36.4, B, 1.6, 2.6], ['sau', 53.2, B], ['tre', 63.2, B, 1.4, 2.2], ['sau', 71.2, B], ['tre', 98.2, B, 1.8, 3], ['stein', 85, B, 1.5, 0.8], ['sau', 129, B], ['stein', 131, B, 1.6, 0.8], ['tre', 114 + S, B, 1.4, 2.4],
        ['sau', 144.4 + S, TOP], ['tre', 149.6 + S, TOP, 1.8, 3], ['stein', 169.6 + S, TOP, 1.6, 0.8], ['tre', E + 4.2, TOP, 1.8, 3], ['sau', E + 6, TOP], ['stein', E + 15, TOP, 1.5, 0.8]].map(([kind, x, y, w = 1.6, h = 1.2]) => ({ kind, x: x * T, y: Math.round((y - h) * T), w: w * T, h: Math.round(h * T) })),
    };
  },
};
