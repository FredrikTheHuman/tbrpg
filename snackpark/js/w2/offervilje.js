// Brett 8, «Offervilje»: ingenting her kan krysses før noen har dødd for det.
//
// Vitsene, i rekkefølge: 1 noen må først, 2 den som jubler på land får straffen, 3 snarveien må mates, 4 den frivillige
// i gropa blir takket med pigger, 5 stopper den første, faller alle bak, 6 den med nøkkelen gjemmer seg bak de andre,
// 7 trappa er venner. «Etter deg» står tre steder: første gang er det sant, andre gang skjer det ingenting, tredje gang ...
//
// Ingen kan bli sittende fast: over alt som er for bredt, blir pakkene liggende, så også én alene kan bygge seg over.
import { T, by, ground, brick, choco, cp, key, door, sign, button, bridge, spikes, crumble, fake, istapp, pinner, shot, mimic, area, RED, PINK } from './kit.js';

const H = 17;

export default {
  id: 'offervilje', name: 'Offervilje', world: 2, hard: true,
  hint: 'Den som dør, blir til en pakke. De andre kan gå på den!',
  stuckHint: 'Dør flere på samme sted, blir det flere pakker å stå på. Døra blir mett når den har spist nok.',
  soloHint: 'Den som dør, blir til en pakke. Alene må du dø flere ganger og gå på dine egne.',
  width: 121 * T, height: H * T,
  signs: [
    sign(5.5, 11, 'Etter deg'), sign(17.5, 11, 'Takk for at du døde!'), sign(36, 11, 'Snarvei'), sign(44.9, 11, 'Denne døra er sulten'),
    sign(49.2, 11, 'Én må ned og holde knappen'), sign(52.2, 14.4, 'Nødutgang'), sign(67.3, 11, 'Takk, du!'),
    sign(71.7, 11, 'Stopper du, dør alle bak deg'), sign(88, 11, 'Etter deg'), sign(93, 11, 'Den med nøkkelen går sist'),
    sign(107, 11, 'Bygg en trapp av pakker'), sign(110.9, 7.4, 'Etter deg'),
  ],
  build(n) {
    return {
      solids: [
        ground(0, 11, 8, H), ground(8, 11.5, 7, H), ground(15, 11, 6.5, H),                      // 1 piggsenga
        choco(21.5, 12.2, 8.5, H), ground(30, 11, 20.5, H), brick(40.4, 4.9, 2.8, 4),            // 2 sjokoladen, 3 snarveien
        ground(50.5, 14.4, 3.5, H), ground(54, 11, 2.5, H), choco(56.5, 12.2, 8.5, H), ground(65, 11, 7.5, H),   // 4 gropa og broa
        choco(72.5, 12.4, 10.5, H), ground(83, 11, 26, H),                                       // 5 smuldrebroa, 6 ertene
        ground(109, 11.5, 1.2, H), ground(110.2, 7.4, 2, H), ground(112.2, 14.5, 2.5, H), ground(114.7, 7.4, 6.3, H),   // 7 trappa
      ],
      objects: [
        spikes('p1', 8, 11.5, 7),
        spikes('p2', 30, 11, 1.5, { hidden: true, near: area(29.6, 8.5, 1.9, 2.5), delay: 10, hold: 60 }),
        // Døra blir mett, og da går resten rett gjennom. For lavt til å hoppe over. Pinnene i taket tar den som blir stående i veien.
        mimic('m1', 41, 11, { full: by(n, 2, 2, 2, 3, 3, 3, 4) }), pinner('n1', 41.1, 4.9, 2.1, { still: 100, near: area(40.2, 8.7, 3.2, 2.3) }),
        // Den i gropa holder broa. Vennene på den andre siden kan takke med den rosa.
        button('a', RED, 53, 14.4), bridge('bro', RED, 56.5, 11, 8.5, { needs: (c, s) => (s.players.filter(p => !p.done && !(p.still > 480)).length > 1 ? 1 : 0) }),   // er alle andre sovnet, ligger den der, som når man er alene
        spikes('ut', 50.5, 14.4, 0.8),
        spikes('takk', 51.3, 14.4, 2.7, { onBy: PINK, delay: 24 }), button('rosa', PINK, 67.5, 11),
        spikes('p8', 55.3, 11, 1, { cycle: { on: 55, off: 65 } }), shot('e1', 65, 9.9, 'left', { period: 85, v: 250, range: 380 }),
        ...[0, 1, 2, 3, 4, 5].map(i => crumble('s' + i, 72.5 + 1.75 * i, 11, 1.75, { delay: 30, back: 150 })),
        spikes('p4', 83, 11, 2.5, { cycle: { on: 80, off: 70 } }), shot('e4', 85.4, 9.9, 'left', { period: 105, v: 240, range: 500 }),
        shot('e2', 103, 9.9, 'left', { period: 110, v: 250, range: 350 }), shot('e3', 103, 8.8, 'left', { period: 110, phase: 55, v: 250, range: 350 }),
        spikes('p7', 97.5, 11, 1.25, { cycle: { on: 50, off: 80 } }),
        // Hullet foran veggen: pinnene slår den som står på pakkene, og slik blir trappa høyere.
        spikes('p5', 109, 11.5, 1.2), pinner('n2', 109.05, 1.8, 5.7, { w: 44, period: 135, hold: 15 }), fake('f1', 112.2, 7.4, 2.5), spikes('p6', 112.2, 14.5, 2.5),
        istapp('i2', 111, 2.8, 3, { still: 150, near: area(110.2, 4.4, 2, 3) }),
      ],
      key: key(91, 11), door: door(117, 7.4),
      checkpoints: [
        cp(2.5, 11, 0, 7.5), cp(17, 11, 15.2, 21.2), cp(34, 11, 32.5, 39), cp(46.5, 11, 44.5, 50.3),
        cp(68, 11, 66.2, 72.3), cp(88, 11, 86.2, 93.5), cp(105.5, 11, 104.2, 108.8),
      ],
      remains: [area(7, 5, 9, 8), area(20.5, 5, 11.5, 12), area(55, 5, 11, 12), area(72, 5, 14, 12), area(108.6, 4, 1.8, 9)],
      restTicks: 1500,
    };
  },
};
