// Brett 13, «Stor og liten»: pannekaka gjør deg svær, sukkeret gjør deg bitteliten, og teen gjør deg vanlig igjen.
//   1 isveggene       alle blir digre med en gang og løper rett gjennom veggene. Så er døra for lav: drikk te
//   2 musehullet      alle blir bitte små og piler under porten
//   3 elefanten       en stor bærer venner på hodet til lyktene: frem, stopp, HOPP! Over sjokoladen, under bjelken som
//                     feier rytteren av, og så på et isgulv som ikke tåler en elefant
//   4 to etasjer      den lille i røret og den store på vekta åpner for hverandre: «STÅ STILLE!» Vekta må ha dem i godt og vel et sekund
//   5 vippa           den store tramper på den ene siden, og vennene skytes opp på den andre. Går han av, kommer de ned igjen
//   6 scenen          alle blir digre og buldrer gjennom alt, scenen gir etter, og ut av kjelleren er det bare et musehull
// Ingen kan sette seg fast: all maten kommer igjen, og på hvert sted er det mat for den størrelsen man trenger å bli.
import { T, by, ground, brick, thin, choco, cp, key, door, button, gate, dorayaki, konpeito, tea, lid, plate, mover, count, RED, TEAL, YEL, GREEN } from './kit.js';

const H = 26, F = 14, K = F + 5, S = F - 3.3, VIPP = '#8E5BD0', RED2 = '#C2553A', ORANSJE = '#F5822C';        // F: gulvet, K: kjelleren, S: gulvet i røret
// En lykt. Den henger så høyt at man må stå på hodet til en stor for å nå den.
const lykt = (id, x) => ({ ...button(id, TEAL, x, F, { latch: true, skin: 'lykt' }), x: Math.round((x - 0.5) * T), y: Math.round((F - 5.8) * T), w: T, h: 48 });
const vegg = (id, x) => lid(id, x, F - 4, 0.5, 4, { weight: 3, side: true });
// En port som trenger folk som er våkne. Er det for få av dem, står den åpen.
const port = (id, color, x, y, w, h, folk, need, more) => gate(id, color, x, y, w, h, { needs: (crowd, s) => (count(s, () => true) < folk ? 0 : need), ...more });
const mat = (lag, id, xs, y, back = 24) => xs.map((x, i) => lag(id + i, x, y, { back }));

export default {
  id: 'stor-og-liten', name: 'Stor og liten', world: 3, market: true,
  hint: 'Pannekaka gjør deg diger, sukkeret bitteliten, og te gjør deg vanlig. Hvem skal være hva?',
  soloHint: 'La den ene bli stor og den andre liten. Bytt, og la dem hjelpe hverandre.',
  tips: [
    { at: x => x > 24.5 && x < 29, text: 'For lavt under taket? Drikk te, så blir du vanlig igjen.' },
    { at: x => x > 34 && x < 41, text: 'Sukkeret gjør deg bitteliten. Da får du plass i musehullet!' },
    { at: x => x > 50 && x < 66, text: 'Stå på hodet til en som er stor, så når dere opp til lyktene.' },
    { at: x => x > 84 && x < 110, text: 'Én liten i røret og en stor på vekta. Stå stille, så åpner dere for hverandre!', from: 6, many: 'Én liten i røret og to store på vekta. Stå stille, så åpner dere for hverandre!' },
    { at: x => x > 113 && x < 126, text: 'Still dere på vippa mens en stor tramper på plata. Ikke gå av!' },
    { at: x => x > 138 && x < 152, text: 'Alle store! Løp rett gjennom veggene!' },
    { at: (x, y) => x > 161 && y > 18, text: 'Eneste vei ut er et musehull. Spis sukker!' },
  ],
  width: 200 * T, height: H * T,
  build(n) {
    const lamps = [57, 64.4, 70.6, 75.5].slice(0, by(n, 1, 2, 2, 3, 3, 3, 4)).map((x, i) => lykt('f' + i, x)), k = lamps.length;
    const tung = n > 5 ? 2 : 1, alle = Math.max(1, Math.min(n - 1, Math.ceil(n * 0.55)));       // hvor mange store vekta og scenen skal ha
    return {
      solids: [
        ground(0, F, 60, H), choco(60, F + 1, 2, H), ground(62, F, 6.5, H), ground(68.5, F + 1.9, 4.5, H), ground(73, F, 50, H), ground(123, F + 0.5, 3.6, H), ground(126.6, F, 33.4, H), ground(160, K, 40, H),
        ...[16, 19.5, 23].map(x => brick(x, 0, 0.5, F - 4)), brick(29, 0, 4, F - 1.2),
        brick(41, 0, 1, F - 2.6),
        thin(53, F - 1.9, 2.5), brick(66.4, F - 7.4, 1, 5), brick(78, 0, 1, F - 3),
        // Røret: inngangen er et musehull, og taket er så lavt at bare små går der
        thin(86, F - 1.9, 2.2), brick(90, S, 22, 0.5), brick(91, 0, 21, S - 1.1), brick(91, S - 1.1, 0.6, 0.5),
        thin(117, F - 1.9, 2), brick(127, F - 4.4, 9, 1.5),
        ...[152, 155.5, 159].map(x => brick(x, 0, 0.5, F - 4)),
        // Kjelleren: ut går det bare et musehull
        brick(174, 0, 3, K - 0.6), brick(177, 0, 4, K - 1.4), brick(181, 0, 3, K - 0.6),
      ],
      objects: [
        ...mat(dorayaki, 'a', [8, 10, 12], F), vegg('p0', 16), vegg('p1', 19.5), vegg('p2', 23), ...mat(tea, 'b', [26, 27.3], F),
        ...mat(konpeito, 'c', [37, 38.4], F), gate('hull', RED, 41, F - 2.6, 1, 2, { latch: true }), button('inn', RED, 44, F, { latch: true }), ...mat(tea, 'd', [46, 47.3], F),
        dorayaki('e', 54.2, F - 1.9), ...lamps, lid('gulv', 68.5, F, 4.5, 0.5, { weight: 3 }), port('lykter', TEAL, 78, F - 3, 1, 3, 2, k, { latch: true }), ...mat(tea, 'g', [80, 81.3], F),
        ...mat(konpeito, 'h', [87.3], F - 1.9), ...mat(dorayaki, 'i', [92, 102], F - 1.25),      // i lufta: å bli stor er noe man velger, ikke noe man løper på
        plate('v0', ORANSJE, 94, F, 3.4, 3 * tung, { calm: 80 }), port('r0', ORANSJE, 98, S - 1.1, 0.6, 1.1, tung + 1, 1, { freed: YEL }), button('u0', YEL, 100.5, S, { latch: true }), port('n0', YEL, 99.5, S + 0.5, 0.8, 2.8, tung + 1, 1, { latch: true }),
        plate('v1', GREEN, 103.5, F, 3.4, 3 * tung, { calm: 80 }), port('r1', GREEN, 107.5, S - 1.1, 0.6, 1.1, tung + 1, 1, { freed: '#2F7FE0' }), button('u1', '#2F7FE0', 109.5, S, { latch: true }), port('n1', '#2F7FE0', 108.8, S + 0.5, 0.8, 2.8, tung + 1, 1, { latch: true }),
        ...mat(tea, 'j', [114, 115.3], F),
        ...mat(dorayaki, 'k', [118], F - 1.9), plate('v2', VIPP, 120.2, F, 2, 3), mover('vippe', 123, F, 3.6, 123, F - 4.4, { by: VIPP, speed: 460 }),
        button('u2', RED2, 134, F - 4.4, { latch: true }), port('n2', RED2, 127, F - 2.9, 0.8, 2.9, 2, 1, { latch: true }),
        ...mat(dorayaki, 'l', [145, 146.8, 148.6], F), vegg('p3', 152), vegg('p4', 155.5), vegg('p5', 159),
        lid('scene', 163, F, 11, 0.5, { weight: 3 * alle }), port('luke', '#7A4FC4', 160, F, 3, 0.5, alle, 1),       // luka er for den som er våken nesten alene, også om han er stor
        ...mat(konpeito, 'm', [168, 170, 172], K), ...mat(tea, 'o', [187, 188.3], K), button('takk', '#7A4FC4', 197, K, { latch: true }),
      ],
      key: key(179, K), door: door(192, K),
      checkpoints: [cp(3, F, 0, 14), cp(34.6, F, 33, 40), cp(49.5, F, 43, 60), cp(64, F, 62, 78), cp(83, F, 79, 111), cp(116, F, 113, 126.6, F - 3), cp(141, F, 128, 161, F - 2), cp(167, K, 161, 174, F + 2), cp(186, K, 176, 200)],
    };
  },
};
