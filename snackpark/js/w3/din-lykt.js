// Brett 12, «Din lykt»: ting med ansikt på virker bare for den det er bilde av. Ingen klarer noe alene, så de må fortelle hverandre hva de ser.
//
//   gata          én lykt til hver: finn ditt eget ansikt
//   stafetten     den første tenner steinene til den andre, som tenner veien for alle
//   den mørke hallen   lyktene er spredt i tre etasjer, og bare den som bærer lyset, ser hvem som skal hvor
//   loftet        bare én slipper gjennom forhenget, og må få lyset med seg
//   to veier      én oppe og resten nede, ett lys på deling, og hver vei åpner porten på den andre
//   familiebildet alle på sin plass samtidig: først på rekke, så på trappa, og noen må stå på hodet til en annen
import { T, by, ground, brick, thin, choco, cp, key, door, gate, button, lykt, faceButton, stone, noren, lantern, area, count, RED, TEAL, YEL, BLUE, GREEN } from './kit.js';

const H = 14, X = v => v * T;
const ORANGE = '#F5822C', VIOLET = '#9B5FE0', LYS = '#63B8E8', WARM = '#FFE0A3';      // hver port har sin egen farge
const lit = (s, id) => !!s.objects.find(o => o.id === id)?.latched;
// Hvor mange forskjellige ansikter er det på bildet? Den som har to plasser fordi noen gikk, kan bare stå på én.
const faces = (s, color) => new Set(s.objects.filter(o => o.type === 'button' && o.color === color).map(o => o.who)).size;
const bred = x => ({ x: Math.round(X(x)) - 26, w: 52 });      // litt bredere enn en snack, så det går an å stå inntil en som har sovnet på plassen min
const up = (x, f) => f < 8.2 && x > 107.5 && x < 122.5;
// Hallen, i den rekkefølgen de tas i bruk
const HALL = [[59.5, 5.6], [68, 7.6], [56.5, 7.6], [61.2, 3.6], [69.5, 9.5], [65.5, 5.6], [62.5, 9.5], [63.2, 7.6], [63.8, 3.6], [58, 9.5]];
// Trappa på det siste bildet. De to med lykt i lufta når man bare fra hodet til en venn
const STAIR = [[162.8, 8], [164.2, 8], [162.8, 6.9, 1], [160.2, 9], [166.8, 9], [157.7, 10], [169.3, 10], [155.4, 11], [171.6, 11], [164.2, 6.9, 1]];

export default {
  id: 'din-lykt', name: 'Din lykt', world: 3, market: true,
  hint: 'Er det ditt ansikt på den? Da er det bare du som kan bruke den. Si høyt hva du ser!',
  soloHint: 'Bytt til den som har ansiktet sitt på tingen. Bare den kan bruke den.',
  tips: [
    { at: x => x > 17.5 && x < 25, text: 'Den som har ansiktet sitt på steinene, går først og tenner lys for de andre.' },
    { at: x => x > 47 && x < 71, text: 'Bare lykta lyser her inne. Hold dere i lyset, og rop hvem dere ser!' },
    { at: x => x > 73 && x < 85, text: 'Bare én slipper gjennom forhenget. Lykta gir dere videre ved å gå borti hverandre.' },
    { at: x => x > 101.5 && x < 108, text: 'Én går oppe og resten nede. Vent på lyset, og åpne for hverandre!' },
    { at: x => x > 130 && x < 150, text: 'Familiebilde! Finn plassen med ditt ansikt, og stå stille til alle er klare.' },
    { at: x => x > 152 && x < 173, text: 'Ett bilde til! Finn plassen din på trappa, og stå stille.', from: 3, many: 'Ett bilde til! Henger ansiktet ditt i lufta? Hopp opp på hodet til en venn.' },
  ],
  width: 186.5 * T, height: H * T,
  build(n) {
    const m = by(n, 2, 4, 4, 4, 5, 6, 7, 8, 9, 10), many = Array.from({ length: n }, (_, i) => i);
    // Steinene er 2 ruter brede med 1,5 mellom, så et hopp i full fart alltid lander på den neste
    const lights = (id, xs, y) => xs.map((x, i) => stone(id + i, x, y, 2, { lit: true }));
    return {
      solids: [
        ground(0, 11, 25, H), brick(16.2, 0, 0.5, 8),
        choco(25, 12.4, 20, H), ground(33.5, 11, 3, H), ground(45, 11, 63.5, H),
        brick(52, 0, 0.5, 8), thin(55.5, 9, 3.5), thin(61, 9, 3), thin(66, 9, 3.5), thin(58, 7, 3.5), thin(63.5, 7, 3.5), thin(60.5, 5, 4), brick(71.5, 0, 1, 8),
        thin(79.5, 9.2, 3), thin(82.5, 7.7, 3), thin(84, 6.5, 1.5), brick(85.5, 0, 0.5, 4), brick(85.5, 6.5, 1.7, 2), brick(87.2, 8, 12, 0.5), brick(99.2, 5.4, 2.3, 3.1),   // en grop: opp til venstre går det, men ikke til høyre
        thin(102.5, 9, 3), thin(105, 7, 2.5), brick(107.5, 0, 0.5, 4.5), brick(107.5, 7, 4.5, 0.6), brick(117, 7, 5, 0.6), brick(118.5, 0, 0.5, 4.5), brick(130.5, 7, 3, 0.6),
        choco(108.5, 12.4, 8.5, H), ground(117, 11, 4, H), choco(121, 12.4, 8.5, H), ground(129.5, 11, 57, H),
        brick(150.5, 0, 1, 8), ground(156.5, 10, 14, 11), ground(159, 9, 9, 10), ground(161.5, 8, 4, 9), brick(174.5, 0, 1, 8),
      ],
      objects: [
        // gata
        ...many.map(i => lykt('a' + i, RED, i, 2.6 + 1.4 * i, 9.5, { latch: true })), gate('ga', RED, 16.2, 8, 0.5, 3, { need: n, latch: true }),
        // stafetten
        ...[26.5, 30].map((x, i) => stone('s1' + i, x, 10.4, 2, { face: 10 })), lykt('t1', WARM, 10, 35, 9.5, { latch: true, light: 285 }),
        ...[9.4, 8.2, 7.4, 8.2, 9.4].map((y, i) => stone('s2' + i, i ? 26.5 + 3.5 * i : 26, y, i ? 2 : 2.5, { face: 11, lit: true })), lykt('t2', WARM, 11, 46.4, 9.5, { latch: true, light: 285 }),
        ...lights('s3', [26.5, 30, 38, 41.5], 11.4),
        // den mørke hallen
        lantern('lykta', 54.1, 11, { r: 220 }), ...HALL.slice(0, m).map(([x, y], i) => lykt('h' + i, TEAL, 20 + i, x, y, { latch: true, light: 80 })), gate('gh', TEAL, 71.5, 8, 1, 3, { need: m, latch: true }),
        // loftet
        noren('n1', 30, 85.5, 6.5, 2.5), ...[6.3, 5.9, 5.5].map((y, i) => stone('l' + i, 88.7 + 3.5 * i, y, 2, { lit: true })), lykt('loft', BLUE, 30, 100.3, 3.9, { latch: true, light: 300 }), gate('gl', BLUE, 85.5, 8.5, 1, 2.5, { latch: true }),
        // to veier
        noren('n2', 31, 107.5, 7, 2.5), ...lights('u', [110, 113.5], 11), ...lights('o', [113.5], 7),
        button('nede', LYS, 117.8, 11, { latch: true, light: 245 }), gate('goppe', LYS, 118.5, 4.5, 0.5, 2.5, { latch: true, needs: (c, s) => (count(s, (x, f) => f > 8.2 && x > 100 && x < 120.6) ? 1 : 0) }),
        button('oppe', ORANGE, 120.6, 7, { latch: true }), gate('gnede', ORANGE, 120.5, 7.6, 0.5, 3.4, { latch: true, freed: GREEN,
          // Sover den som er oppe, slipper de nede forbi. Er ingen der oppe ennå, må noen opp.
          needs: (c, s) => (count(s, up) || !s.players.some(p => !p.done && up((p.x + p.w / 2) / T, (p.y + p.h) / T)) ? 1 : 0) }),
        ...lights('v', [122.5, 126], 11), ...lights('p', [123.5, 127], 7),
        button('lyst', GREEN, 133, 11, { latch: true, light: 1000 }),
        // familiebildet
        ...many.map(i => faceButton('f' + i, VIOLET, 40 + i, 135.5 + 1.5 * i, 11, bred(135.5 + 1.5 * i))), gate('gf', VIOLET, 150.5, 8, 1, 3, { latch: true, needs: (c, s) => faces(s, VIOLET) }),
        ...STAIR.slice(0, n).map(([x, y, air], i) => (air ? lykt('g' + i, YEL, 50 + i, x, y) : faceButton('g' + i, YEL, 50 + i, x, y, bred(x)))), gate('gg', YEL, 174.5, 8, 1, 3, { latch: true, needs: (c, s) => faces(s, YEL) }),
      ],
      // Hvem kan få jobben? Bare de som fortsatt står der de kan gjøre den.
      faces: {
        10: { can: (p, s) => lit(s, 't1') || p.x < X(36.5) }, 11: { can: (p, s) => lit(s, 't2') || p.x < X(52) },
        31: { over: s => lit(s, 'lyst') },
        30: { can: (p, s) => lit(s, 'loft') || p.x < X(85.8) || (p.x < X(101.5) && p.y < X(7.1)) },
      },
      dark: [area(52, 0, 83, H)],
      key: key(178.5, 11), door: door(182, 11),
      checkpoints: [cp(3, 11, 0, 16.2), cp(20.8, 11, 16.8, 25), cp(48, 11, 45, 52), cp(54, 11, 52.5, 71.5), cp(79, 11, 72.5, 87.2), cp(102, 11, 99.2, 108.5), cp(118.8, 11, 117, 120.5, 8.2), cp(117.7, 7, 117, 122, -104, 8),
        cp(132.5, 11, 129.5, 150.5), cp(153.5, 11, 151.5, 174.5), cp(177, 11, 175.5, 186.5)],
    };
  },
};
