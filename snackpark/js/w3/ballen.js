// Brett 14, «Den store ballen»: alle sitter i samme ball, og hver har bare én av jobbene. Derfor må de rope.
//
//   trinnet       høyre og hopp, der ingenting kan gå galt
//   rundturen     porten åpnes av en knapp bak dem: den som har venstre, får sin store stund
//   flipperen     tre lykter, én til hver jobb: venstre trampoline, høyre trampoline, og et hopp midt i
//   ferga         ballen må stoppe på en flåte. Er de fire eller flere, får en av dem bremsen
//   rulletrappa   båndene drar dem bakover, og jobbene bytter plass midt i: «Hvem har høyre nå?!»
//   alle styrer   ingen jobber lenger. Halvparten må hoppe samtidig: «Én, to, HOPP!»
//   trampolinene  skutt ut over markedet, og alle styrer i lufta til de lander i skåla
import { T, ground, brick, choco, cp, key, door, ride, area, gate, button, mover, pad, belt, TEAL } from './kit.js';

const LILLA = '#9B5FE0';

const H = 21;
// En lykt som ballen tenner. Den har ikke noe ansikt.
const lamp = (id, x, y) => ({ id, type: 'button', color: LILLA, skin: 'lykt', ...area(x - 0.5, y - 1.2, 1, 1.2), latch: true });
export default {
  id: 'ballen', name: 'Den store ballen', world: 3, market: true,
  hint: 'Alle i samme ball, og hver sin jobb! Rop hva du styrer. Jobbene bytter plass.',
  soloHint: 'Når du øver alene, styrer du hele ballen selv.',
  tips: [
    { at: x => x > 33 && x < 50, text: 'Knappen på hylla der oppe åpner porten. Hvem styrer venstre?', solo: 'Knappen på hylla der oppe åpner porten.' },
    { at: x => x > 82 && x < 101, text: 'Tenn de tre lyktene. Trampolinene kaster dere høyt!' },
    { at: x => x > 104 && x < 112, text: 'Rull ut på flåten, og stopp der!', many: 'Rull ut på flåten, og stopp der! Én av dere har fått bremsen.' },
    { at: x => x > 133 && x < 160, text: 'Båndene drar dere bakover, og nå bytter jobbene plass oftere. Rop!', solo: 'Båndene drar deg bakover.' },
    { at: x => x > 163 && x < 192, text: 'Nå styrer ALLE. Ballen hopper når halvparten hopper samtidig: én, to, HOPP!', solo: '' },
    { at: x => x > 193 && x < 201, text: 'Hold til høyre, også i lufta!' },
  ],
  width: 246.5 * T, height: H * T,
  build(n) {
    return {
      solids: [
        ground(0, 16, 24, H), ground(24, 14, 7, H), ground(31, 16, 19, H),
        brick(37.5, 10, 6.8, 0.4), ground(50, 12.5, 10, H), ground(60, 13, 8, H), brick(59, 0, 1, 6.5),
        choco(68, 14.5, 6.5, H), ground(74.5, 13, 7.5, H),
        ground(82, 16, 30, H), brick(101, 0, 1, 9),
        choco(112, 17.2, 18, H), ground(130, 16, 8, H),
        ground(138, 15.5, 8, H), ground(146, 14, 8, H), ground(154, 12.5, 8, H), ground(162, 11.5, 10, H),
        choco(172, 13, 6.5, H), ground(178.5, 13, 7.5, H), choco(186, 14.5, 6.5, H), ground(192.5, 13, 9, H),
        choco(201.5, 17.2, 18, H), ...[201.8, 210.2].map(x => brick(x, 14, 3.5, 7)),
        ground(219.5, 14, 1, H), ground(220.5, 16, 12, H), ground(232.5, 14, 14, H),
      ],
      objects: [
        ride('ball', 8, 16, 5.5, 5.5, { inside: true, stop: area(220.5, 10, 12, 7), parts: [
          { from: 104 * T, jobs: n > 3 ? ['right', 'left', 'jump', 'brake'] : ['right', 'left', 'jump'] },
          { from: 133 * T, turn: 480 },
          { from: 163 * T, mode: 'vote' }] }),
        button('snu', TEAL, 39, 10, { latch: true }), gate('g1', TEAL, 59, 6.5, 1, 6, { latch: true }),
        pad('tv', 84.2, 16, { vy: 900 }), pad('th', 97.2, 16, { vy: 900 }),
        lamp('l1', 85, 5.2), lamp('l2', 91.5, 8.5), lamp('l3', 98, 5.2), gate('g2', LILLA, 101, 9, 1, 7, { need: 3, latch: true }),
        mover('ferge', 112, 16, 8, 122, 16, { speed: 90, pause: 120 }),
        belt('b1', 138, 14.5, 8, -165), belt('b2', 146, 13, 8, -165), belt('b3', 154, 11.5, 8, -165),
        pad('kanon', 198.5, 13, { vy: 900, w: 120 }), ...[201.8, 210.2].map((x, i) => pad('sprett' + i, x, 14, { vy: 1000, w: 140 })),
      ],
      key: key(237, 14), door: door(241.5, 14),
      checkpoints: [cp(4, 16, 0, 24), cp(35, 16, 31, 50), cp(54, 12.5, 50, 59), cp(64, 13, 60, 68), cp(78.2, 13, 74.5, 82), cp(91.5, 16, 82, 101), cp(106, 16, 102, 112), cp(134, 16, 130, 138),
        cp(166, 11.5, 162, 172), cp(182.2, 13, 178.5, 186), cp(196, 13, 192.5, 201.5), cp(226.5, 16, 220.5, 246.5)],
    };
  },
};
