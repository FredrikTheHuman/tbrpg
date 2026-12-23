// Brett 17, «God natt!»: der senga står, våkner du. Senga har hjul, så å dø er den raskeste veien fram.
//
//   0-28    Bassenget     ett dytt, og senga seiler over uten dere. Den første som faller uti, våkner på den andre siden
//   28-49   Sengeheisen   bare senga synker gjennom rista. Veien ned går under strykejernene
//   50-71   Dårlig parkering   senga stopper under lysekrona. Bare den som hopper fra senga, når opp til knappen som legger ned kilen
//   72-95   Kjelleren     den andre rista er omvendt: den bærer senga, og folk faller gjennom. Ingen vei opp, og det kan dere alt
//   80-160  Senga stikker av   ned trappa, gjennom alt hotellet eier, og ut av vinduet
import { T, ground, box, brick, thin, belt, bath, area, button, key, door, crusher, strykejern, lysekrone, presse, strikkepinner, rollingBed, spot, point, rist, kile, RED, TEAL } from './kit.js';
import { tell, awake } from '../folk.js';
import { slip, handOver } from '../hotel/verktoy.js';

const U = 10, L = 16, C = 24, H = 27, STEPS = 8, W = 3.5, X = 96, HOLE = X + STEPS * W, HOLE2 = 146, OUT = 160, SHELF = 13.1, END = 172;
const step = i => X + i * W;                                       // trappa: trinn i begynner her og ligger på L + 1 + i
const path = [point(84, L), ...Array.from({ length: STEPS }, (_, i) => [point(step(i), L + i), point(step(i) + 1, L + 1 + i)]).flat(),
  point(HOLE - 1.5, C), point(HOLE, C - 1), point(HOLE + 3, C - 1), point(HOLE + 4.5, C),
  point(HOLE2 - 1.5, C), point(HOLE2, C - 1), point(HOLE2 + 3, C - 1), point(HOLE2 + 4.5, C), point(OUT + 2, C)];
const seng = s => s.objects.find(o => o.id === 'seng'), thing = (s, id) => s.objects.find(o => o.id === id);

export default {
  id: 'godnatt', name: 'God natt!', world: 4,
  hint: 'Der senga står, våkner du.',
  demos: [
    { from: 0, to: 9, keys: [[0, 3.4, U, 'walk'], [60, 6, U, 'walk'], [120, 13.4, U, 'stand'], [150, 13.4, U, 'jump'], [185, 16, U, 'fall'], [230, 17, U + 2, 'sleep'], [231, 26.6, U - 1, 'sleep'], [300, 26.6, U - 1, 'stand'], [340, 26.6, U - 1, 'stand']] },
    { from: 10, to: 19, keys: [[0, 23.6, U, 'walk'], [50, 29, U, 'walk'], [150, 38.5, U, 'stand'], [200, 38.5, U, 'sleep'], [201, 38, L - 1, 'sleep'], [270, 38, L - 1, 'stand'], [310, 38, L - 1, 'stand']] },
    { from: 20, to: 29, keys: [[0, 39, L, 'walk'], [136, 51.4, L, 'jump'], [171, 53, L - 1, 'walk'], [201, 55.6, L - 1, 'jump'], [236, 57.8, SHELF, 'walk'], [255, 59, SHELF, 'sit'], [300, 59, SHELF, 'stand'], [340, 59, SHELF, 'stand']] },
    { from: 30, to: 35, keys: [[0, 70.5, L, 'walk'], [40, 74, L, 'fall'], [80, 74, C, 'walk'], [190, 86.5, C, 'jump'], [225, 88.7, C, 'sit'], [250, 88.7, C, 'walk'], [275, 91.5, C, 'sleep'], [276, 68, L - 1, 'sleep'], [330, 68, L - 1, 'stand']] },
    { from: 36, to: 999, keys: [[0, 64.6, L, 'walk'], [160, 79, L, 'walk'], [190, 82, L, 'jump'], [215, 83, L - 1, 'stand'], [260, 86, L - 1, 'walk'], [330, 95, L - 1, 'stand']] },
  ],
  width: END * T, height: H * T,

  // Så langt senga er kommet, og det som er gjort på veien
  progress(s) {
    const b = seng(s), m = b.m; let k = 0; for (let i = 1; i < 5; i++) if (m.seen >> i & 1) k = i;
    if (m.done) return 55 + (s.door.open ? 1 : 0) + s.players.filter(p => p.done).length;
    if (b.st === 4) return 45 + Math.min(4, Math.floor(m.u / 700));
    return k * 10 + (k === 2 && thing(s, 'k1').m.on ? 4 : 0) + (k === 3 ? (thing(s, 'gs').m.on ? 6 : m.cellar ? 3 : 0) + (s.key && (s.key.holder || s.key.loose) ? 1 : 0) : 0);
  },
  late(s, ps) {
    const b = seng(s), m = b.m;
    if (ps.some(p => awake(s, p) && p.y > (L + 2) * T && p.x < 94 * T)) m.cellar = 1;
    // Turen begynner. Er nøkkelen glemt i kjelleren, henger den på sengestolpen likevel
    if (b.st === 4 && s.key && s.key.holder === null) s.key.loose = true;
    if (m.done) { slip(s, m, p => p.x > OUT * T, h => h.x < (OUT - 8) * T); handOver(s, ps, m); }
    if (b.st === 4 && !m.glass && b.x + b.w > OUT * T) { m.glass = 1; tell(s, 'vindu', { x: OUT * T, y: (C - 3) * T }); }
  },

  build() {
    return {
      solids: [
        // øverste etasje, og badet
        ground(0, U, 9, H), ground(9, U + 1, 5, H), bath(14, U + 0.3, 9, H, { flow: 1 }), ground(14, U + 3, 9, H), brick(17, 7.8, 3, 0.5), ground(23, U, 5.5, H),
        box('ground', 28.5, U, 1.5, 1), box('ground', 34, U, 14.5, 1), brick(48.5, 0, 1.5, U + 1),
        // under
        ground(28.5, L, 11.5, H), ground(40, L + 1, 10, H), ground(50, L, 22, H), thin(57.2, SHELF, 3),
        // kjelleren og avsatsen over den
        ground(72, C, 22, H), box('ground', 78, L, 16, 1.4), ground(94, L, 2, H),
        // trappa, hullet, og gulvet ut i snøen
        ...Array.from({ length: STEPS }, (_, i) => ground(step(i), L + 1 + i, W, H)), ground(HOLE + 2.5, C, HOLE2 - HOLE - 2.5, H), ground(HOLE2 + 2.5, C, OUT - HOLE2 - 2.5, H), ground(OUT, C, END - OUT, H),
      ],
      objects: [
        belt('pol', 9, U, 5, 0, { polish: 1 }), belt('pol2', 40, L, 10, 0, { polish: 1 }),
        rist('gf', 30, U, 4, 'folk'), rist('gs', 72, L, 6, 'seng', { by: TEAL }),
        strykejern('s1', 37.5, 4.2, 4.6, { near: true }), strykejern('s2', 41.3, 4.2, 4.6, { near: true }), strykejern('s3', 45.1, 4.2, 4.6, { near: true }),
        kile('k1', 56, L, RED), kile('k2', 86.4, L, TEAL),
        crusher('lysekrone', 'krone', 51.8, 5.5, 4.4, 2, 8, { near: area(52, L - 4.5, 4, 4.5), warn: 96, back: 60 }),
        button('kn1', RED, 59, SHELF, { latch: true }), button('kn2', TEAL, 88.7, C, { latch: true }),
        presse('p1', 80, 17.6, 3, 1.6, 4.8, { period: 150, hold: 20 }), presse('p2', 90.6, 17.6, 3, 1.6, 4.8, { near: true }),
        lysekrone('l1', 100.2, 10.6, 6, { near: true }), strikkepinner('n1', 107.4, L + 4, 1), lysekrone('l2', 110.7, 13.6, 6, { near: true }), strykejern('s4', 117.6, 16.2, 5.6, { near: true }),
        strykejern('s5', 129, 17.2, 5.6, { near: true }), strikkepinner('n2', 134.2, C, 1), lysekrone('l3', 139, 16.6, 6, { near: true }), strykejern('s6', 152, 17.2, 5.6, { near: true }), strikkepinner('n3', 156.4, C, 1),
        rollingBed('seng', 5, U, {
          brackets: [spot(5, U), spot(25.4, U), spot(36, L), spot(66, L), spot(80, L)],
          shafts: [{ area: area(30.9, U - 1.4, 2.2, 6.7), v: 107, x: 30 * T, out: 190 }],
          shove: 140, calm: [area(50, L - 2, 10, 3)], path, start: 84 * T,
        }),
      ],
      key: key(86.4, C), door: door(167, C), checkpoints: [],
      decor: [{ kind: 'vindu', ...area(OUT - 1.4, C - 6, 2.8, 6) }, { kind: 'ute', ...area(OUT, 0, 1, 1) }],
    };
  },
};
