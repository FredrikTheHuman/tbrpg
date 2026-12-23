// Brett 19, «Ikke løp!»: badeanda på vakt. Når hun ser på deg, står du stille. Den som plasker, ser hun aller helst på.
//
//   0-34    Blikket            hun ser til venstre og til høyre, og hver tredje gang brått tilbake igjen. Under stolen hennes er det alltid skygge
//   34-66   Plaskebassenget    hun følger den som går. Plasker noen i et av bassengene, stirrer hun dit, og de andre kan løpe
//   66-88   Blant flaskene     hun hører noe, og bøyer seg helt ned, flere ganger på veien. Helt stille
//   88-112  Nøkkelen på hodet  nebbet er en heis: plask til venstre, klatre opp, og la noen plaske til høyre
//   112-204 LØP                skiltet snur, og hun kommer vaggende etter
import { T, ground, brick, bath, area, by, key, door, bed, duck, pool, ting, mover, belt, pad, chase } from './kit.js';
import { setOff, tell, awake } from '../hotel.js';
import { slip } from '../hotel/verktoy.js';

const F = 12, H = 16, OUT = 204, CHAIR = 103;
const flaske = (id, x) => ting(id, 'flaske', x, F - 1, 0.85, 1, { solid: 'wall' });
const thing = (s, id) => s.objects.find(o => o.id === id);

export default {
  id: 'ikkelop', name: 'Ikke løp!', world: 4,
  demos: [
    { from: 0, to: 9, keys: [[0, 8, F, 'walk'], [55, 13, F, 'stand'], [190, 13, F, 'walk'], [280, 22, F, 'stand'], [330, 22, F, 'walk'], [430, 31, F, 'stand']] },
    { from: 10, to: 19, keys: [[0, 35, F, 'walk'], [45, 39, F, 'jump'], [80, 38.6, F, 'jump'], [115, 39.4, F, 'jump'], [150, 38.6, F, 'jump'], [185, 39.4, F, 'jump'], [220, 39, F, 'jump'], [255, 39, F, 'stand']] },
    { from: 20, to: 29, keys: [[0, 69, F, 'walk'], [60, 75, F, 'stand'], [300, 75, F, 'walk'], [420, 87, F, 'stand']] },
    { from: 30, to: 39, keys: [[0, 92.6, F, 'walk'], [25, 94.6, F, 'jump'], [60, 94.4, F, 'jump'], [95, 95.4, F, 'jump'], [130, 97.5, F - 2, 'stand'], [170, 97.5, F - 2, 'walk'], [260, 102.5, F - 5, 'stand'], [290, 102.5, F - 5, 'jump'], [325, 102.5, F - 5, 'stand'], [350, 102.5, F - 5, 'stand']] },
    { from: 40, to: 999, keys: [[0, 115, F, 'walk'], [95, 123.2, F, 'jump'], [130, 126.4, F, 'walk'], [180, 130.4, F, 'jump'], [215, 133.6, F, 'walk'], [300, 141, F, 'stand']] },
  ],
  width: OUT * T, height: 14 * T,                   // to ruter under gulvet: da ser man hodet hennes

  progress(s) {
    const i = Math.max(0, ['b0', 'b1', 'b2', 'b3', 'b4'].indexOf(s.bed));
    return s.door.open ? 60 + s.players.filter(p => p.done).length : i * 10 + (thing(s, 'fh')?.m.open ? 3 : 0) + (i === 4 ? Math.min(6, thing(s, 'jakt').m.runs) : 0);
  },
  // Mistes nøkkelen i løpet mens noen alt er framme, henger den ved det siste bassenget, så ingen må løpe tilbake
  keyRest(s) {
    if (s.bed === 'b4' && s.players.some(p => awake(s, p) && !p.ride && !p.carry && p.x > 189 * T)) return { x: 196.4 * T, y: (F - 1.9) * T };
    const b = thing(s, s.bed); return { x: b.x + 2, y: b.y - 34 };
  },
  // b4 står så langt inn at den ikke nås gjennom forhenget
  late(s) {
    const fh = thing(s, 'fh'), run = thing(s, 'jakt');
    // Nøkkelen er løs: forhenget går opp for godt, og skiltene snur
    if (!fh.m.open && (!s.key || s.key.holder !== null)) { fh.m.open = 1; setOff(s, fh, true); tell(s, 'skilt', thing(s, 'sk2')); tell(s, 'pip', thing(s, 'a4'), { langt: 1 }); }
    slip(s, fh.m, p => p.x > 189 * T, h => h.x < 186 * T);
    if (fh.m.open) for (const id of ['sk1', 'sk2']) thing(s, id).st = 3;
    thing(s, 'a4').off = run.m.a > 0;                                 // det er den samme anda som løper
  },

  build(n) {
    const takes = by(n, 1, 1, 2, 2, 3);
    return {
      solids: [ground(0, F, 159.5, H), bath(159.5, F + 0.3, 5, H, { flow: 1 }), ground(164.5, F, 18.5, H), ground(183, F + 1, 8, H), ground(191, F, OUT - 191, H), brick(110.5, 0, 0.9, F - 5)],
      objects: [
        bed('b0', 2, F), bed('b1', 34, F), bed('b2', 66, F), bed('b3', 88, F), bed('b4', 113.6, F),
        ting('sk1', 'skilt', 6.6, F - 5.4, 3, 3), ting('sk2', 'skilt', 107.2, F - 5, 2.4, 2.4),
        duck('a1', 22, F, { takes, tall: 6, looks: [[-1, 150], [1, 150], [-1, 150], [1, 20], [-1, 60], [1, 120]], from: 11 * T, shade: [area(20.6, F - 2.7, 2.8, 2.7)] }),
        pool('v1', 37.5, F, 3.6), pool('v2', 59.2, F, 3.6),
        duck('a2', 50, F, { takes, tall: 6, reach: 9 * T, watch: { zone: area(41, F - 5, 18, 5), pools: ['v1', 'v2'] } }),
        duck('a3', 79, F, { takes, tall: 5, lean: { zone: area(72, F - 5, 14.5, 5), at: 74.5 * T, stay: 150, every: 50 } }),
        pool('v3', 92.6, F, 3.4), pool('v4', 104.6, F, 3.4),
        duck('a4', 100, F, { hold: { zone: area(90, 0, 20, F), pools: ['v3', 'v4'] } }),
        mover('nebb', 96.3, F - 2, 3, 101, F - 5, { by: true, speed: 110, skin: 'nebb', color: '' }),
        ting('fh', 'forheng', 110.6, F - 5, 0.7, 5, { solid: 'wall' }),
        flaske('f1', 124), flaske('f2', 131), flaske('f3', 138), flaske('f4', 138.9), flaske('f5', 152), flaske('f6', 171.6), flaske('f7', 178), flaske('f8', 178.9),
        pad('ring', 144.4, F, { vy: 700, vx: 150, skin: 'badering' }), pad('ring2', 157.4, F, { vy: 700, vx: 200, skin: 'badering' }), belt('glatt', 183, F, 8, 80, { skin: 'polert' }),
        pool('v5', 192, F, 5),
        chase('jakt', F, 4, 4, { from: CHAIR, to: 192, speed: [[20, 150], [Infinity, 170]], alone: 140, pair: 130, bed: 'b4', zone: area(118, 0, 8, F), drop: [197.6, F], warn: 60, close: 3.2 * T, taxi: true }),
      ],
      key: key(102.5, F - 7), door: door(199.6, F), checkpoints: [],
      decor: [...[69.8, 71, 72.4, 73.3, 74.9, 76.2, 81.6, 82.9, 83.8, 85, 86.1, 87.3].map((x, i) => ({ kind: 'flaske', n: i, ...area(x, F - 1, 0.85, 1) }))],
    };
  },
};
