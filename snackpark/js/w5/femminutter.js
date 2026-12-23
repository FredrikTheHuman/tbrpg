// Brett 25, «Fem minutter til»: slutten på hele spillet. Sola ligger i senga si og vil ikke opp.
//
//   0-18     månen har sovnet stående. Bobla under nesa vokser når noen står på den, og så sprekker den: opp i senga med alle
//   18-44    1  foldene i dyna puster opp og ned, og man går over fra den ene til den andre når de møtes
//   44-72    småbobler over ingenting. De spretter og sprekker, og med høyre inne bærer spretten rett til neste
//   72-98    2  dyna: alle løper mot høyre på stedet hvil mens den glir av bakover. Sola sparker i søvne, og kulene må hoppes over
//   98-110   foten: tærne er kilne. Når sola ler nok, sparker den alle over til nattbordet
//   111-137  3  vekkerklokka, tre runder. Hånda lærer: først slår den der klokka er, så kryper den etter, og så gjetter den hvor den er på vei
//   samme    4  takk. Ett hjerte fra hver, og så er sola oppe. Rett videre til filmen
import { T, ground, belt, mover, hvile, boble, smaboble, bule, fot, dyne, klokke, hand, sol, ting, nowhere } from './kit.js';
import { setOff, up, risen } from '../sky.js';

const S = 23, R1 = 18, D = 12, W = 137;                              // start, sengekanten, og dyna og nattbordet
const BELT = 80, ROLL = 96, TABLE = 111, MID = 124;
const obj = (s, id) => s.objects.find(o => o.id === id);
const fold = (id, x, y, ty, w = 4) => mover(id, x, y, w, x, ty, { skin: 'fold', speed: 52, pause: 58 });

export default {
  id: 'femminutter', name: 'Fem minutter til', world: 5, flow: true, hint: 'Ikke la sola slumre!',
  demos: [
    { from: 0, to: 4, keys: [[0, 6, S, 'walk'], [70, 11, S, 'jump'], [110, 13.5, S - 1, 'stand'], [230, 13.5, S - 4, 'jump'], [290, 21, R1, 'stand'], [330, 22, R1, 'stand']] },
    { from: 5, to: 9, keys: [[0, 26, R1, 'walk'], [40, 29.4, R1, 'jump'], [75, 32, R1 - 0.6, 'stand'], [170, 33, R1 - 2.3, 'jump'], [205, 37, R1 - 3, 'stand'], [300, 38, R1 - 4.4, 'stand']] },
    { from: 10, to: 14, keys: [[0, 48, D, 'walk'], [50, 51.6, D, 'jump'], [92, 55.2, D, 'stand'], [104, 55.8, D, 'jump'], [154, 60.4, D, 'stand'], [166, 61, D, 'jump'], [216, 65.6, D, 'stand'], [228, 66.2, D, 'jump'], [278, 70, D, 'walk'], [320, 74, D, 'stand']] },
    { from: 15, to: 19, keys: [[0, 79, D, 'walk'], [90, 86, D, 'walk'], [150, 88, D, 'jump'], [195, 89.5, D, 'walk'], [250, 91, D, 'jump'], [295, 92.5, D, 'walk'], [340, 94, D, 'walk']] },
    { from: 20, to: 20, keys: [[0, 99, D, 'walk'], [50, 102, D, 'jump'], [85, 104, D - 1, 'jump'], [120, 105, D - 1.2, 'jump'], [155, 105.4, D - 1.4, 'jump'], [230, 118, D, 'stand']] },
    { from: 21, to: 39, keys: [[0, 116, D, 'walk'], [90, 121, D, 'walk'], [240, 130, D, 'walk'], [280, 130, D, 'stand']] },
    { from: 40, to: 59, keys: [[0, 121, D, 'stand'], [60, 121, D, 'jump'], [110, 121, D, 'stand'], [150, 121, D, 'jump'], [200, 121, D, 'stand']] },
  ],
  width: W * T, height: 25 * T, tall: 440,
  kamera: [{ from: BELT - 2.5, to: ROLL + 2, x: BELT - 3, y: D - 9, w: 23, h: 11 }, { from: TABLE - 2, to: 999, x: TABLE - 0.5, y: D - 9.6, w: 27, h: 11.6 }],
  naar: s => s.bed === 'r4',                                                                 // hintet kommer når den første er framme ved klokka
  won: s => risen(s, 170),
  live: s => obj(s, 'sol').st > 0,                                                           // fra sola er våken, går tida selv om alle bare ser på
  progress(s) {
    const z = obj(s, 'sol'), k = obj(s, 'klokke'), d = obj(s, 'dyne'), r = obj(s, s.bed);
    if (z.st) return 40 + Math.floor(z.m.u / 10);
    if (k.m.on) return 21 + Math.floor(k.m.ring / k.q.need * 18);
    return Math.max(d.st === 3 ? 20 : d.m.u > 0 ? 15 + Math.floor(d.m.u / 21) : 0, ['r0', 'r1', 'r2', 'r3', 'r4'].indexOf(r && r.id) * 5);
  },
  // Den andre hånda: fra runde tre når dere er to til fem (og da er den treg), fra runde to når dere er seks eller flere
  late(s) {
    const h = obj(s, 'hand1'), k = obj(s, 'klokke'), n = up(s).length, one = s.solo || n < 2, round = Math.floor(k.m.ring / k.q.need * 3 + 1e-6), want = n >= 6 ? round >= 1 : !one && round >= 2;
    h.q.shadow = n >= 6 ? 100 : 140; obj(s, 'hand0').q.shadow = one ? 130 : 100;
    if (!k.m.on) k.q.need = one ? 1350 : n >= 6 ? 2100 : 1800;
    if (h.off && want) setOff(s, h, false, 0); else if (!h.off && !want && h.st === 0) setOff(s, h, true);
  },
  build: () => ({
    solids: [ground(0, S, 18, 25), ground(18, R1, 12, 25), ground(44, D, 8, 25), ground(69, D, BELT - 69, 25), ground(BELT, D + 1, 16, 25), ground(ROLL, D, 10.5, 25), ground(TABLE, D, W - TABLE, 25)],
    objects: [
      hvile('r0', 1, S, 9, { as: 'grunn' }), hvile('r1', 18, R1, 12, { as: 'grunn', hent: 900 }), hvile('r2', 44, D, 8, { as: 'grunn', hent: 900 }), hvile('r3', 72, D, 8, { as: 'grunn', hent: 900 }), hvile('r4', TABLE, D, 26, { as: 'grunn', hent: 900 }),
      boble('boble', 13.5, S),
      fold('f0', 30.4, R1 + 0.2, R1 - 2), fold('f1', 35, R1 - 4.2, R1 - 2.2), fold('f2', 39.6, R1 - 4, D + 0.3),
      smaboble('b0', 54.9, D), smaboble('b1', 59.9, D), smaboble('b2', 64.9, D),
      belt('band', BELT, D, ROLL - BELT, -170), ting('rull', 'dynerull', ROLL, D - 8, 2, 8, { solid: 'wall' }),
      dyne('dyne', BELT, D, ROLL - BELT, { belt: 'band', roll: 'rull', pull: 4.6 }),
      bule('bule0', ROLL - 1.4, D, BELT, [12, 38, 56, 74, 90]), bule('bule1', ROLL - 1.4, D, BELT, [26, 41, 60, 78, 93]),
      fot('fot', ROLL + 6, D, 4.4),
      klokke(MID - 1, D, TABLE + 1, W - 1, { need: 1800, runder: true, intro: true }),
      hand(0, D, { lur: true, first: 50, hold: 220, shadow: 100 }), hand(1, D, { lur: true, off: true, first: 120, hold: 220 }),
      sol(MID - 3, D, { glad: true, lift: 96 }),
    ],
    door: nowhere(), checkpoints: [],
    decor: [
      { kind: 'nattbord', over: true, x: TABLE * T, y: D * T, w: (W - TABLE) * T, h: (25 - D) * T },
      { kind: 'sau', x: 24.6 * T, y: R1 * T - 66, w: 92, h: 66 }, { kind: 'lospute', x: 45.2 * T, y: D * T - 44, w: 62, h: 44 }, { kind: 'sau', x: 72.4 * T, y: D * T - 66, w: 92, h: 66 }, { kind: 'bolster', x: 75.4 * T, y: D * T - 32, w: 112, h: 32 },
    ],
  }),
};
