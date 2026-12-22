// Brett 10: finalen. Døra står rett foran dere når brettet starter, og den vil ikke være dør.
//
// Banen går i tre etasjer: bortover nede, opp sjakta, bortover oppe, ned stupet og tilbake til venstre, til døra er
// jaget inn i en krok. Den store vitsen er at gulvet ikke er til å stole på der døra har stått.
//   0 Der er den jo     døra sto på et falskt gulv. Neste gang hopper man, og da er det taket som biter.
//   1 Bare pynt         riskula over startstedet var ikke pynt. Den som løper først, slipper den på resten.
//   2 Sjakta            sjokoladen stiger, og trinnene ryker under den som henger etter.
//   3 Dansen            piggene er inne så lenge noen står på knappen. Istappene tar den som står der uten å danse.
//   4 Tredemølla        båndet går feil vei, og døra spytter erter mens den venter.
//   5 Ta fart           den som tar fart utfor stupet, lander på piggene. Så to falske dører, og et hull der den ekte sto.
//   6 Enda mer pynt     alle ser på storebror i taket. Lillebror kommer forfra. Så kommer storebror.
//   7 Kom inn, da       gulvet som ser falskt ut, holder. Dørmatta gjør ikke det.
import { T, by, ground, box, brick, thin, choco, cp, key, door, at, sign, button, spikes, fake, crumble, hammer, istapp, belt, shot, ball, tide, mimic, area, TEAL } from './kit.js';

const H = 20, NEDE = 17, OPPE = 6, AVSATS = 15;

export default {
  id: 'dora', name: 'Døra som ikke ville', world: 2, hard: true,
  hint: 'Der er døra! Ta nøkkelen og gå inn. Så enkelt er det.',
  stuckHint: 'Sitter du fast? Bare dø. Da starter du ved den siste lykta dere har nådd.',
  soloHint: 'Når du øver alene, trenger ingen å stå på knappen.',
  width: 122 * T, height: H * T,
  signs: [
    sign(8.6, NEDE, 'Utgang'), sign(20.6, NEDE, 'Nesten!'),
    sign(29.2, NEDE, 'Kula er bare pynt'), sign(56.8, AVSATS, 'Nei, her oppe!'),
    sign(73.2, OPPE, 'Stå på knappen, men beveg deg!'), sign(80.3, OPPE, 'Er de andre over? Dø, så kommer du etter'),
    sign(96.3, OPPE, 'Kom igjen! Bare litt til!'), sign(115, OPPE, 'Ta fart!'),
    sign(112.4, NEDE, 'Én av oss er ekte'), sign(94.2, NEDE, 'Denne kula er OGSÅ bare pynt'),
    sign(83.2, AVSATS, 'Gi deg, da!'), sign(80.1, AVSATS, 'Helt trygt'), sign(77.1, AVSATS, 'Velkommen!'),
    sign(70.5, AVSATS, 'Greit. |Jeg gir |meg.'),
  ],
  build(n) {
    const dansere = by(n, 1, 1, 1, 1, 2, 2, 2, 3);
    // Danserne er de som ikke er over ennå, og som ikke har lagt fra seg telefonen. Den siste trenger ingen å danse for seg.
    const dans = { offBy: TEAL, needs: (c, s) => Math.min(dansere, Math.max(0, s.players.filter(p => !p.done && p.x < 91 * T && p.x > 66 * T && p.y < 8 * T && !(p.still > 480)).length - 1)) };
    return {
      solids: [
        // nede
        ground(0, NEDE, 10.5, H), choco(10.5, 18.2, 2.5, H), ground(13, NEDE, 35.4, H), brick(16.5, 12.7, 4.5, 1),
        choco(48.4, 18.2, 1.8, H), ground(50.2, NEDE, 1.8, H), ground(52, AVSATS, 6, H), brick(26, 12.9, 3.2, 0.5),
        // sjakta
        choco(58, 17, 10, H), ground(68, OPPE, 1, H),
        thin(59.6, 13, 2.8), thin(59.8, 9.1, 2.8),
        // oppe
        box('ground', 69, OPPE, 29.2, 2), box('ground', 98.2, 7, 10.8, 1), box('ground', 109, OPPE, 7, 2), brick(73, -0.6, 15.6, 0.6),
        // tilbake til kroken
        ground(69, AVSATS, 4.8, H), choco(73.8, 16.6, 3, H), ground(76.8, AVSATS, 0.8, H), choco(77.6, 16.6, 1.6, H), ground(79.2, AVSATS, 4.8, H),
        ground(84, NEDE, 20.2, H), choco(104.2, 18.2, 2, H), ground(106.2, NEDE, 15.8, H),
        brick(86.9, 12.6, 0.5, 0.4), brick(89.5, 12.6, 0.5, 0.4),
      ],
      objects: [
        // 0
        fake('f1', 10.5, NEDE, 2.5), spikes('t1', 17, 13.7, 3.6, { dir: 'down', near: area(16.4, 13, 4.8, 2.6), delay: 6, hold: 40 }), spikes('p1', 22, NEDE, 1),
        // 1
        ball('k1', 28, 12.9, 49, { path: [[28 * T, 9.9 * T], [30 * T, 9.9 * T], [32.4 * T, 14 * T], [49 * T, 14 * T]], speed: 195, delay: 20, zone: area(34, 12, 18, 6), run: area(31, 9, 21, 9) }),
        spikes('p2', 38, NEDE, 1), hammer('h1', 41.5, 11.4, 4, { near: true, warn: 28 }), spikes('p2b', 45, NEDE, 0.8), fake('f2', 48.4, NEDE, 1.8),
        // 2
        tide('t', 58, 18, 10, 6.6, { speed: 70, delay: 40, zone: area(58.3, 0, 9.4, 18), run: area(58.2, 0, 9.8, 20) }),
        fake('f6', 58, AVSATS, 1.6), crumble('s1', 64.4, 11, 2.8, { delay: 45 }), crumble('s2', 64.4, 7.2, 2.8, { delay: 35 }),
        // 3
        ...[75, 77.4, 79.8].map((x, i) => button('d' + i, TEAL, x, OPPE)),
        istapp('i1', 74.6, 0, 4.4, { still: 50, near: area(74, 3, 3, 3.2) }), istapp('i2', 78.2, 0, 4.4, { still: 50, near: area(77, 3, 3.8, 3.2) }),
        istapp('i4', 85.9, 0, 4.4, { near: area(85, 3, 2.7, 3.2) }),   // øya midt i piggene er ingen hvileplass
        spikes('b1', 81.6, OPPE, 2.6, dans), spikes('b2', 84.2, OPPE, 0.8), spikes('b3', 85, OPPE, 2.6, dans), spikes('b4', 87.6, OPPE, 0.8), spikes('b5', 88.4, OPPE, 2.2, dans),
        // 4
        spikes('p3', 97.5, OPPE, 0.7), belt('r1', 98.2, OPPE, 10.8, -90), shot('e1', 109.2, 4.9, 'left', { period: 120, v: 220, range: 340 }),
        // 5
        spikes('p4', 119, NEDE, 3), mimic('m1', 108.3, NEDE), fake('f3', 104.2, NEDE, 2), mimic('m2', 100.4, NEDE),
        // 6
        ball('k3', 84.4, NEDE, 92.6, { size: 1.2, speed: 150, delay: 14, zone: area(84, 12, 9, 5), run: area(84, 12, 9.5, 6) }), spikes('p5', 90.8, NEDE, 1),
        ball('k2', 87, 12.6, 90.4, { path: [[87 * T, 9.6 * T], [87 * T, 14 * T], [90.4 * T, 14 * T]], speed: 240, delay: 28, zone: area(84, 12, 6.4, 5), run: area(84, 9, 9.5, 9) }),
        // 7
        crumble('o1', 77.6, AVSATS, 1.6, { delay: 1e9, skin: 'falsk' }), fake('f4', 73.8, AVSATS, 3), istapp('i3', 76.8, 8, 5.4, { still: 40, near: area(76.6, 12, 1.6, 3.2) }),
      ],
      key: key(5.6, NEDE, { cp: 0 }),
      door: door(11, NEDE, { near: 140, flee: [
        at(18, NEDE), { ...at(32.2, NEDE), cp: 1 }, { ...at(54.6, AVSATS), cp: 2 }, { ...at(69.6, OPPE), cp: 3 }, { ...at(94, OPPE), cp: 4 },
        { ...at(112.4, OPPE), cp: 5 }, at(104.45, NEDE), { ...at(81, AVSATS), cp: 6 }, { ...at(72.25, AVSATS), cp: 7 }] }),
      checkpoints: [
        cp(3, NEDE, 0, 8), cp(26.5, NEDE, 23.8, 30.4), cp(55, AVSATS, 52.2, 57.6), cp(70.5, OPPE, 68.2, 73.6), cp(93.6, OPPE, 91, 96.6), cp(112.6, OPPE, 110.4, 115.8),
        cp(97, NEDE, 94, 99.8, 13), cp(81.5, AVSATS, 79.3, 83.9, 10),
      ],
    };
  },
};
