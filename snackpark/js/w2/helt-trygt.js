// Brett 6: svindleren. Hvert skilt lyver, og det du lærte av forrige felle, er det neste felle regner med.
// Unntakene er «LØP!» og «STOPP!», som er helt sanne, for da tror ingen på skilt lenger.
import { T, ground, brick, thin, choco, button, gate, cp, key, door, sign, spikes, wallSpikes, fake, crumble, istapp, hammer, pad, mimic, area, RED, PINK } from './kit.js';

const H = 14, PORT = 79;
// Hvor mange på denne siden av porten er med på leken? Den som har stått stille i åtte sekunder, regnes som gått på do,
// og den siste får porten gratis. Derfor kan verken en som sover eller en som ble igjen, stenge noen inne.
const awake = (s, x) => s.players.filter(p => !p.done && p.x < x * T && !(p.still > 480)).length;

export default {
  id: 'helt-trygt', name: 'Helt trygt', world: 2, hard: true,
  hint: 'Bare følg skiltene, så går det helt fint.',
  stuckHint: 'Rødt hjelper, rosa dreper. Skiltene har aldri hjulpet noen.',
  width: 127 * T, height: H * T,
  signs: [
    sign(2.6, 11, 'Helt trygt!'), sign(7.6, 11, 'Bare hopp over!'), sign(15, 11, 'Akkurat det samme her'),
    sign(20.8, 11, 'Velkommen tilbake!'), sign(24.4, 11, 'Solid gulv'), sign(28.5, 11, 'Livsfarlig!'), sign(32.3, 11, 'Ekspress til mål'),
    sign(40.6, 11, 'Ta deg god tid'), sign(47, 11, 'Nå!'),
    sign(55.3, 11, 'LØP!'), sign(65, 11, 'STOPP!'),
    sign(75.1, 11, 'Ikke trykk!'), sign(84.6, 11, 'Trykk her og hjelp de andre'),
    sign(89, 11, 'Bare slapp av'), sign(95.4, 11, 'Husk å styre!'),
    sign(109.6, 11, 'Nøkkel. Ingen hake.'), sign(114.5, 11, 'Utgang'), sign(119.8, 9, 'FELLE!'), sign(124.1, 11, 'Nødutgang'),
  ],
  build() {
    return {
      solids: [
        ground(0, 11, 25.1, H), choco(25.1, 12.2, 2.7, H), ground(27.8, 11, 1.4, H), choco(29.2, 12.2, 2, H),
        ground(31.2, 11, 24.8, H), choco(56, 12.2, 8, H), ground(64, 11, 27, H),
        brick(PORT, 0, 1, 8),
        choco(91, 12.2, 9.4, H), ground(91.6, 11, 2, H), ground(94, 11, 4, H), ground(100.4, 11, 26.6, H),
        brick(104, 0, 1, 8), thin(118.2, 9, 4.6),
      ],
      objects: [
        // Hopp over: der man lander, er det pigger. Neste gang er det der den forsiktige lander.
        spikes('a1', 9, 11, 1), spikes('a2', 11.7, 11, 1.2, { hidden: true, near: area(10.6, 7, 2.6, 4), delay: 10 }),
        spikes('a3', 17, 11, 1), spikes('a4', 18.1, 11, 1, { hidden: true, near: area(17.9, 7, 1.6, 4), delay: 8 }),
        // Falskt gulv. Den som er for redd for det livsfarlige gulvet, hopper rett på ekspressen tilbake til det falske.
        fake('f1', 25.1, 11, 2.7), crumble('f2', 29.2, 11, 2),
        istapp('i1', 28.1, 5, 4.4, { still: 45, near: area(27.6, 8, 1.6, 3) }),
        pad('t0', 33, 11, { vy: 800, vx: -300 }),
        // To piggbed i utakt, og en istapp for den som tar seg god tid
        spikes('c1', 43, 11, 3, { cycle: { on: 60, off: 80, phase: 0 } }), spikes('c2', 48, 11, 3, { cycle: { on: 60, off: 80, phase: 15 } }),
        istapp('i2', 41.5, 5, 4.4, { still: 40, near: area(40.3, 8, 2.7, 3) }), istapp('i3', 46.6, 5, 4.4, { still: 24, near: area(46, 8, 2, 3) }),
        // Brua: den første istappen faller bak deg, den andre der du er om et halvt sekund
        ...[56, 58, 60, 62].map((x, i) => crumble('b' + i, x, 11, 2, { delay: 46, back: 90 })),
        istapp('i4', 57, 5, 4.4, { near: area(59, 7, 1, 4) }), istapp('i5', 62.1, 5, 4.4, { near: area(60, 7, 0.8, 4) }),
        spikes('s1', 66.2, 11, 1, { hidden: true, near: area(65, 7, 1.3, 4), delay: 8 }),
        // Rødt holder porten, rosa er en gave til køen foran den
        button('r', RED, 74, 11), gate('g', RED, PORT, 8, 1, 3, { needs: (c, s) => (awake(s, PORT + 1) > 1 ? 1 : 0) }),
        spikes('k', 76.2, 11, 1.3, { onBy: PINK, delay: 16 }), button('rosa', PINK, 82.8, 11),
        istapp('i6', 75, 5, 4.4, { still: 70, near: area(72.2, 8, 6.8, 3) }), istapp('i7', 82.4, 5, 4.4, { still: 60, near: area(80, 8, 4.2, 3) }),
        spikes('s2', 80.7, 11, 1, { hidden: true, near: area(79.4, 7, 1.4, 4), delay: 8 }),
        // Slapp av på den første trampolinen, og du lander på pigger. Styr på den andre, og du gjør det samme.
        pad('t1', 89.4, 11, { vy: 800, vx: 90 }), spikes('d1', 91.6, 11, 2),
        pad('t2', 96.4, 11, { vy: 800, vx: 170 }), wallSpikes('d2', 104, 2.5, 5.5, 'left'),
        // Hammeren over nøkkelen faller bare på den som nøler. Den eneste døra det advares mot, er den ekte.
        hammer('h', 110.9, 5.4, 4, { still: 40, near: area(110, 7, 4, 4) }),
        mimic('m1', 116, 11), spikes('s3', 117.8, 11, 1, { hidden: true, near: area(117.3, 8, 1.8, 3), delay: 8 }), mimic('m2', 125.4, 11),
      ],
      key: key(112, 11), door: door(121.2, 9),
      checkpoints: [cp(4, 11, 0, 7.4), cp(22, 11, 20, 24.6), cp(38, 11, 36, 40.2), cp(53.4, 11, 51.4, 55.6), cp(70, 11, 68, 72), cp(86.8, 11, 84.4, 89), cp(107.4, 11, 105.4, 109.8)],
    };
  },
};
