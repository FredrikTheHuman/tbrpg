// Brett 11, «Nudelsnora»: alle er bundet sammen i en rekke. Man henger, hales opp, drar og blir dratt.
//   1 suppebollen     ingen kommer over alene: opp på et hode, og så drar den øverste resten opp
//   2 stolpene        den som hopper før de bak er klare, blir hengende i lufta og dratt tilbake
//   3 gullfiskdammen  noen må henges ned i dammen for å tenne lyktene, og den dypeste krever to i rekke
//   4 lianen          én griper kroken og blir hengende, og en annen svinger seg over til knappen. Først da går porten opp.
//                     Den som bommer, havner mykt i gropa, og da er det hodene igjen
//   gondolen          en tur med vennene dinglende under. De som henger, tenner fiskene på veien, og da kommer trappa opp i tårnet
//   5 tårnet          opp på hylla, opp på taket, og så over kanten: den første drar med seg alle de andre i et helt fossefall
// Ingen kan bli hengende for godt: den som henger etter en som sover, rykker (hopper) seg løs.
import { T, by, ground, brick, choco, button, gate, mover, pad, hook, cp, key, door, count, awake, RED, TEAL, GREEN, BLUE } from './kit.js';

const H = 34, F = 16, P = 20;        // F: gulvet, P: plassen bak tårnet
const A = F - 2.6, B = A - 3.3;    // hylla og taket i tårnet
// En papirfisk med lys i, som henger over dammen. Den tennes av den som er borti den.
const fisk = (id, x, y, farge = RED, latch = true) => ({ ...button(id, farge, x, y, { latch, skin: 'lykt' }), x: Math.round((x - 0.5) * T), y: Math.round((y - 1.2) * T), w: T, h: 48 });
// Et trinn som bare er der når man er alene på stedet, og ingen våken venn er i nærheten å stå på eller å bli halt av.
// Det er tynt, så man alltid kan gå under det. Ellers ble det en vegg for den som sto på feil side da vennen gikk.
const trinn = (id, x, y, w, x0, x1, deep = 9) => gate(id, TEAL, x, y, w, 0.25, { mode: 'trap', needs: (crowd, s) => {
  const ps = s.players.filter(p => !p.done && awake(s, p)), at = p => (p.x + p.w / 2) / T, foot = p => (p.y + p.h) / T;
  return ps.some(p => at(p) > x0 && at(p) < x1 && foot(p) > y - 2.8 && foot(p) < y + deep && !ps.some(q => q !== p && Math.abs(at(q) - at(p)) < 9 && Math.abs(q.y - p.y) < 4.5 * T)) ? 1 : 0;
} });

export default {
  id: 'nudelsnora', name: 'Nudelsnora', world: 3, market: true,
  hint: 'Dere henger sammen i én lang nudel. Hold igjen, og hal hverandre opp!',
  soloHint: 'Den du ikke styrer, holder igjen. Bytt, og gå unna for å hale den andre opp.',
  tips: [
    { at: x => x > 21 && x < 38, text: 'Vent på de bak før dere hopper, ellers drar dere hverandre ned igjen.' },
    { at: x => x > 41 && x < 50, text: 'Senk noen ned i dammen, så de kan tenne fiskene. Gå bakover for å hale opp!' },
    { at: x => x > 62.5 && x < 79.6, text: 'Én henger i kroken og holder inne hopp. En annen svinger seg over til knappen!', solo: 'Heng den ene i kroken. Bytt, og gå til knappen med den andre.' },
    { at: x => x > 80.4 && x < 84, text: 'La noen dingle under gondolen. Tenner dere alle fiskene, får dere en trapp!' },
    { at: x => x > 97 && x < 115, text: 'Opp på hylla, og hal opp resten. Stupet åpner seg når alle er oppe.' },
  ],
  width: 156 * T, height: H * T,
  build(n) {
    const w = 3 + 0.45 * Math.max(0, n - 2);                  // gondolen: de fleste får stå, resten henger under
    const [a, b, c] = [fisk('f0', 50, F + 2.8), fisk('f1', 51.3, F + 2.3), fisk('f2', 50.6, F + 6.2)];
    const fish = by(n, [a], [a, b], [b, c], [a, b, c]), k = fish.length;
    return {
      solids: [
        ground(0, F, 12, H), ground(12, F + 2.6, 5.4, H), ground(17.4, F, 31.6, H),
        brick(27, F - 1.8, 0.7, 1.8), brick(30.4, F - 1.8, 0.7, 1.8), brick(33.8, F - 1.8, 0.7, 1.8),   // stolper å henge seg opp i
        // Ved hvert hull er det god plass på begge sider, så man kan gå unna og hale folk helt opp, også ti stykker
        choco(49, F + 10, 3.5, H), ground(52.5, F, 15.5, H), brick(61, 0, 1, F - 3),
        ground(68, F + 2.6, 5.4, H), ground(73.4, F, 9.6, H), brick(79.6, 0, 0.8, F - 3),   // en myk grop: bommer man på kroken, er det bare å begynne å klatre
        choco(83, F + 10, 14, H), ground(97, F, 18, H),
        // Tårnet: opp på hylla ved venstre kant med et hode og en som haler, og så på trampolina opp på taket
        brick(101, A, 14, 0.5), brick(109.8, B, 12.2, 0.5), brick(115, B + 0.5, 7, H - B - 0.5), brick(121.4, -2, 0.6, B - 3),
        ground(122, P, 34, H),
      ],
      objects: [
        trinn('l0', 15.7, F + 1.2, 1.2, 12, 17.4), trinn('l1', 99.2, F - 1.3, 1.2, 97, 115),
        ...fish, gate('port', RED, 61, F - 3, 1, 3, { latch: true, needs: (crowd, s) => (count(s, () => true) < 2 ? 0 : k) }), trinn('l2', 50.2, F + 0.4, 1.6, 40, 53, 0.6),
        hook('k0', 71, F - 3), { ...fisk('h0', 71, F - 1.2, BLUE), calm: 60 }, button('h1', BLUE, 74.5, F), gate('liane', BLUE, 79.6, F - 3, 0.8, 3, { latch: true, needs: (crowd, s) => (count(s, () => true) === 1 || s.players.length < 2 ? 0 : s.solo ? 1 : 2) }), trinn('l3', 71.7, F + 1.2, 1.2, 68, 73.4), mover('gondol', 83, F, w, 97 - w, F, { speed: 110, pause: 110 }),
        // Bonus for dem som våger å dingle: ingen må, men da slipper alle å klatre på hodene opp på hylla.
        // Trappa henger ute ved kanten og så høyt at man kan gå under den, så den aldri er i veien for hodene.
        ...(n > 1 ? [...[88, 90.6, 93.2].map((x, i) => fisk('b' + i, x, F + 3.3, GREEN)), gate('trapp', GREEN, 97.1, F - 1.6, 1.1, 0.5, { mode: 'bridge', need: 3 })] : []),
        pad('s0', 107, A),
        gate('kant', TEAL, 121.4, B - 5, 0.6, 5, { latch: true, needs: (c, s) => count(s, (x, y) => x < 122 && y > B + 0.1) }),   // stupet åpner seg når alle er oppe
        pad('s1', 127, P), pad('s2', 130, P), pad('s3', 133, P), button('takk', TEAL, 152, P, { latch: true }),
      ],
      noodle: { len: 150 },
      key: key(130.8, P - 3.2), door: door(144, P),
      checkpoints: [cp(4, F, 0, 17.4), cp(20, F, 17.4, 31), cp(44, F, 35, 49), cp(56, F, 52.5, 61), cp(65, F, 62, 68), cp(81.4, F, 80.4, 83), cp(99, F, 97, 115), cp(125, P, 122, 156)],
    };
  },
};
