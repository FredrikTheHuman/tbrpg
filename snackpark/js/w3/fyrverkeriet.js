// Brett 15, «Fyrverkeriet»: finalen. Tromma kaster alle som hopper samtidig rett til værs, og det er eneste vei opp.
//
//   1 gata      den første tromma: 3, 2, 1, NÅ, og hele gjengen flyr opp på brygga
//   2 fossen    båten hopper bare når halve gjengen hopper samtidig, trinn for trinn oppover
//   3 rista     alle slår hodet i taket, unntatt den lille, som flyr mellom sprinklene og åpner luka for resten
//   4 isen      pannekaka henger så høyt at man må kastes opp til den. Den store løper rett gjennom isveggen
//   5 lyktene   noen lykter over tromma, hver med sitt ansikt: still deg under din egen før dere hopper
//   6 trappa    to trommer til. Hver teller fortere enn den forrige, og gulvet mellom dem ramler ned når noen har stått på det
//   7 himmelen  én lykt til hver, øverst i tårnet. Når den siste tennes, henger alle i lufta, og fyrverkeriet går
//
// Ingen kan låse seg fast: trommene blir aldri ferdige (times: 99), de teller bare dem som er i samme etasje (zone), og den
// som faller ned en etasje, kan tromme seg opp igjen alene. Det er bare vannet i fossen man kan dø av.
import { T, by, ground, brick, thin, choco, crumble, cp, button, gate, lykt, konpeito, dorayaki, tea, lid, ride, drum, show, nowhere, area, RED, TEAL, GREEN, YEL } from './kit.js';

const H = 66, GATA = 61, BRYGGA = 56, F0 = 49, F1 = 43, F2 = 34, F3 = 28, TOPP = 20;
// En tromme som kaster alle opp. fart: hvor høyt. Alt over GULV - 1 - fart²/120000 ruter nås av alle, også den som hoppet sist.
const kast = (id, x, y, w, fart, zone, more) => drum(id, RED, x, y, w, { times: 99, boost: fart, zone, ...more });

export default {
  id: 'fyrverkeriet', name: 'Fyrverkeriet', world: 3, market: true,
  hint: 'Alle opp på tromma! Hopp samtidig når det står NÅ, så kaster den dere til værs.',
  soloHint: 'Hopp når det står NÅ, så kaster tromma deg til værs. Bytt, og hent Makker etterpå.',
  tips: [
    { at: (x, y) => x > 19 && x < 30 && y < 57, text: 'Om bord i båten! Den hopper når halvparten hopper samtidig.', solo: 'Om bord i båten! Hold til høyre, og hopp opp trinnene.' },
    { at: (x, y) => x > 67 && x < 92 && y > 44.5, text: 'Én av dere må bli bitteliten, fly mellom sprinklene og åpne luka for resten!', solo: 'Bli bitteliten, fly mellom sprinklene og åpne luka!' },
    { at: (x, y) => x > 92 && x < 110 && y > 35 && y < 43.5, text: 'La tromma kaste noen opp til pannekaka. Den som blir stor, løper rett gjennom isen!' },
    { at: (x, y) => x > 111 && y > 35 && y < 43.5, text: 'Still deg under lykta med ditt eget ansikt før dere hopper.' },
    { at: (x, y) => y > 28.5 && y < 34.5, text: 'Denne tromma teller fortere. Løp videre når dere er oppe, for gulvet ramler!' },
    { at: (x, y) => x > 89 && y < 20.5, text: 'Tenn alle lyktene med ansiktene deres. Når den siste lyser, smeller det!' },
  ],
  width: 131 * T, height: H * T,
  build(n) {
    const k = by(n, 2, 3, 3, 4, 5), m = by(n, 4, 6, 6, 8, 10, 6, 7, 8, 9, 10);
    const bue = (i, k, x, w, y, h) => { const u = i / (k - 1) * 2 - 1; return [x + w * u, y + h * u * u]; };   // lyktene henger i en bue, høyest på midten
    return {
      solids: [
        ground(0, GATA, 19, H), thin(5.5, BRYGGA, 13.5), ground(19, BRYGGA, 9, H),
        choco(28, BRYGGA + 0.3, 10, H), ground(38, 53.9, 1, H), choco(39, 54.2, 9, H), ground(48, 51.4, 1, H), choco(49, 51.7, 9, H), ground(58, F0, 1, H), choco(59, F0 + 0.3, 7, H),
        ground(66, F0, 65, H), thin(72.5, F0 - 2, 2),
        // første etasje. Åpningene i ristene er én piksel for smale for alle andre enn den lille. Over rister og luker ligger et
        // tynt gulv, så man flyr opp gjennom dem og blir stående der
        thin(79.1, F1, 3.9), thin(83, F1, 6), thin(89.4, F1, 2.2), thin(118.5, F2, 6),
        brick(76, 34, 1, 12), brick(77, F1, 2.1, 1), ...[79.975, 81.25, 82.525].map(x => brick(x, F1, 0.4, 1)), brick(89, F1, 0.4, 1), brick(90.275, F1, 0.4, 1), brick(91.55, F1, 39.45, 1), brick(92, F1 + 1, 1, 5),
        brick(110, 35, 1, 5), brick(130, 31, 1, 12),
        // andre etasje, og trappa videre opp
        brick(77, F2, 41.5, 1), brick(124.5, F2, 5.5, 1), brick(90, F3, 14, 1), thin(90, TOPP, 14), brick(104, TOPP, 17, 1),
        brick(89, TOPP - 2, 1, 3), brick(121, TOPP - 2, 1, 3),
      ],
      objects: [
        kast('t0', 6.5, GATA, 11, 850, area(0, 56.5, 19, 5)),
        ride('bat', 28.2, BRYGGA + 0.5, 5.5, 1, { floats: true, mode: 'vote', skin: 'bat', stop: area(62.6, 44, 16, 6) }),      // også et stykke inn på land, for den kan hoppe rett opp på brygga
        konpeito('liten', 73.5, F0 - 2, { max: 1 }),
        kast('t1', 79, F0, 11, 880, area(66, F1 + 1, 26, 6)),
        button('luke', TEAL, 77.9, F1, { latch: true }), gate('g1', TEAL, 83, F1, 6, 1, { latch: true }),
        kast('t2', 96, F1, 11, 850, area(77, F2 + 1, 33, 9)), dorayaki('stor', 101.5, F1 - 6, { max: 1 }), lid('is', 110, F1 - 3, 1, 3, { side: true }),
        tea('te', 112.3, F1), tea('te1', 93.6, F1), tea('te0', 68.6, F0),      // de to siste redder en liten som har fått noen sovende på hodet
        kast('t3', 116, F1, 11, 1080, area(111, F2 + 1, 19, 9)),
        ...Array.from({ length: k }, (_, i) => lykt('l' + i, GREEN, 10 + i, ...bue(i, k, 121.5, 4.4, F1 - 5.9, 1.3), { latch: true })), gate('g3', GREEN, 118.5, F2, 6, 1, { need: k, latch: true }),
        kast('t4', 105, F2, 10.5, 900, area(77, F3 + 0.5, 53, 6), { beat: 32 }),
        ...[0, 1, 2, 3, 4].map(i => crumble('g' + i + 's', 104 + 2.6 * i, F3, 2.6, { delay: 100, back: 150 })),   // LØP! Den som blir stående og feirer, faller ned igjen
        kast('t5', 91.5, F3, 11, 1060, area(89, TOPP + 1, 29, 7.5), { beat: 24 }),
        kast('t6', 105.5, TOPP, 14, 980, area(89, 0, 33, TOPP + 0.5)),
        ...Array.from({ length: m }, (_, i) => lykt('h' + i, YEL, i, ...bue(i, m, 112.5, 6.2, TOPP - 5.5, 0.7), { latch: true, light: 240 })),
        show('slutt', 104, TOPP - 8, 17, 8, { by: YEL, need: m, sky: area(101.5, 2, 21, 7) }),
      ],
      faces: Object.fromEntries([10, 11, 12, 13, 14].map(i => [i, { can: p => p.y + p.h > F2 * T + 1 }])),      // lyktene under luka: bare for dem som ikke er forbi
      door: nowhere(),
      checkpoints: [
        cp(3, GATA, 0, 19), cp(23.5, BRYGGA, 5, 28), cp(72.5, F0, 59, 92, F1 + 1.5), cp(94, F1, 91.6, 110, F2 + 1),
        cp(122, F1, 115, 130, F2 + 1), cp(99, F2, 77, 130, F3 + 1), cp(97, F3, 90, 104, TOPP + 1), cp(97, TOPP, 90, 121),
      ],
    };
  },
};
