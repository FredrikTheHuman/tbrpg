// Brett 7: sushibaren. Båndene går feil vei, pinnene plukker den som står stille, og til slutt må noen bli plukket.
import { T, ground, brick, choco, button, gate, cp, key, door, sign, spikes, fake, belt, shot, pinner, crusher, area, RED, PINK } from './kit.js';

const H = 14, PORT = 75, KANT = 112.5;
// Som på brett 6: den som har stått stille i åtte sekunder, teller ikke, og den siste får porten gratis.
const awake = (s, x) => s.players.filter(p => !p.done && p.x < x * T && !(p.still > 480)).length;

export default {
  id: 'rullebandet', name: 'Rullebåndet', world: 2, hard: true,
  hint: 'Stå aldri stille! Da blir du plukket opp av spisepinnene.',
  stuckHint: 'Er hullet for bredt? Stå stille på kanten. Pinnene som faller, blir en bro.',
  width: 131.5 * T, height: H * T,
  signs: [
    sign(2.6, 11, 'Velkommen! Dere er dagens rett'), sign(14.2, 11, 'Stå stille mens du leser dette skiltet'),
    sign(27.4, 11, 'Ta fart!'), sign(48.5, 11, 'Gratis smaksprøver'), sign(64.4, 11, 'Én må løpe på knappen'),
    sign(86.4, 11, 'Bare stå på båndet'), sign(106.3, 11, 'Trykk her!'),
    sign(111.3, 11, 'Broa er borte. Vent på kanten'), sign(127.8, 11, 'Ekte utgang!'),
  ],
  build() {
    return {
      solids: [
        ground(0, 11, 8, H), choco(8, 12.6, 14.5, H), ground(13, 11, 2, H), ground(22.5, 11, 5.5, H), choco(28, 12.6, 6, H),
        ground(34, 11, 1.5, H), choco(35.5, 12.6, 8.8, H), ground(44.3, 11, 4.7, H), choco(49, 12.6, 8, H), ground(57, 11, 8, H),
        choco(65, 12.6, 5.5, H), ground(70.5, 11, 16.5, H), brick(PORT, 0, 1, 8),
        choco(87, 12.6, 17.5, H), ground(104.5, 11, KANT - 104.5, H), choco(KANT, 12.2, 6.2, H), ground(KANT + 6.2, 11, 5, H), choco(KANT + 11.2, 12.6, 3.7, H), ground(KANT + 14.9, 11, 4.1, H),
      ],
      objects: [
        // Båndene drar deg tilbake, og skiltet ber deg stå stille
        belt('ba', 8, 11, 5, -80), belt('bb', 18, 11, 4.5, -120),
        pinner('n1', 13.5, 3, 4, { still: 36, near: area(8.6, 7, 13.7, 4) }),
        // Æresordet varte i ett bånd: disse faller der den som løper, er om et halvt sekund
        pinner('n2', 20.3, 3, 4, { near: area(19.1, 7, 0.9, 4) }),
        // Ekspressbåndene: den som tar fart, hopper for langt. Det tredje går motsatt vei.
        belt('bc', 28, 11, 6, 150), spikes('k1', 34.1, 11, 1.3, { hidden: true, near: area(33.4, 7, 2, 4), delay: 6 }), belt('bd', 35.5, 11, 2.5, 150), belt('be', 41.3, 11, 3, -120),
        // Erter: to lave, så en høy. Den første i køen beskytter de bak.
        belt('bf', 49, 11, 8, -80),
        shot('e1', 57.4, 9.9, 'left', { period: 88, v: 240, range: 330 }), shot('e2', 57.4, 8.8, 'left', { period: 176, phase: 44, v: 240, range: 330 }),
        spikes('k2', 59, 11, 1, { hidden: true, near: area(58.5, 7, 1.7, 4), delay: 8 }),
        // Trimrommet: knappen ligger på et bånd, og når porten er åpen, kommer ertene gjennom den
        belt('bg', 67, 11, 3.5, -140), button('r', RED, 68.8, 11), gate('g', RED, PORT, 8, 1, 3, { needs: (c, s) => (awake(s, PORT + 1) > 1 ? 1 : 0) }),
        pinner('n3', 72, 3, 4, { still: 50, near: area(70.5, 7, 4.5, 4) }), shot('e3', 80.5, 9.9, 'left', { period: 130, v: 220, range: 560 }),
        // Rosa snur båndene under alle som er bak
        belt('bh', 87, 11, 4, 100, { flipBy: PINK }), belt('bi', 95.2, 11, 4.3, 100, { flipBy: PINK }), pinner('n4', 96.8, 3, 4, { period: 125 }),
        fake('f1', 102.5, 11, 2), button('rosa', PINK, 105.3, 11), pinner('n7', 105, 3, 4, { still: 40, near: area(104.5, 7, 2.2, 4) }),
        // Pinnene blir stående i sjokoladen og er brua. Noen må bare stå stille ytterst på kanten først.
        crusher('pinner', 'n5', KANT + 0.6, 3, 2.6, 4, 8, { still: 36, near: area(KANT - 0.4, 7, 2.9, 4.2), solid: true, hold: 180, v: 1500 }),
        // Døra er ekte. Det er de som står og lurer på det, som blir spist.
        belt('bj', KANT + 11.2, 11, 3.7, -140), pinner('n8', 125.1, 3, 4, { near: area(124, 7, 0.9, 4) }), pinner('n6', 127.4, 3, 4, { still: 40, near: area(123.8, 7, 7.7, 4) }),
      ],
      key: key(115.9, 8.7), door: door(129.2, 11),
      checkpoints: [cp(4, 11, 0, 8), cp(25, 11, 22.5, 27.6), cp(46.6, 11, 44.3, 48.9), cp(62.4, 11, 60.3, 64.8), cp(84.2, 11, 81.9, 86.6), cp(109, 11, 106.8, 111.3), cp(121, 11, 118.9, 123.5)],
    };
  },
};
