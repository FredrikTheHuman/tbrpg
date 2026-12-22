// Brett 9, «Mochihammeren»: alt som henger over deg, henger der fordi en venn står stille på riktig sted.
//
// Vitsene, i rekkefølge: 1 takten, og den som ikke har den, 2 «Stol på meg» helt ærlig, 3 samme en gang til, men den som holder må danse,
// 4 rosa knapp midt på den eneste steinen, og hammeren står over dem som venter, 5 to etasjer som holder for hverandre,
// 6 den rosa som man faktisk skal trykke på, og ringeklokka.
//
// Knappene som må holdes, står på begge sider, og hammeren gir seg når bare én er våken (se held).
// Den som blir igjen, kan alltid dø seg fram: takthamrene, sjokoladen og de utålmodige hamrene er alltid i nærheten.
import { T, ground, brick, thin, choco, cp, key, door, sign, button, hammer, crusher, spikes, shot, area, RED, BLUE, GREEN, TEAL, PINK } from './kit.js';

const H = 14, ROSA = '#FF8FA4';        // egen rosa for siste rom, så ingen på den første kan låse den
// Hvor mange må holde? Én. Men ingen hvis alle andre har stått urørlig i 20 sekunder uten å holde noe.
const held = (_, s) => {
  const on = p => s.objects.some(b => b.type === 'button' && p.x < b.x + b.w && p.x + p.w > b.x && p.y + p.h > b.y && p.y < b.y + b.h);
  return s.players.filter(p => !p.done && (p.still < 1200 || on(p))).length > 1 ? 1 : 0;
};
const QUICK = { period: 120, hold: 24 };
// De store hamrene må holdes av en venn. Er man alene, går de i takt i stedet, ellers var brettet bare en spasertur.
const big = (n, id, x, y, w, h, drop, color, phase) => crusher('hammer', id, x, y, w, h, drop, n > 1 ? { upBy: color, needs: held } : { period: 190, phase });
const beat = (id, x, phase, more) => hammer(id, x, 5.4, 4, { period: 140, phase, ...more });
const nag = (id, x) => hammer(id, x - 1.2, 5.4, 4, { still: 60, near: area(x - 1.6, 8, 3.2, 3) });   // tar den som står stille på knappen

export default {
  id: 'mochihammeren', name: 'Mochihammeren', world: 2, hard: true,
  hint: 'Når en venn står på knappen, holder hammeren seg oppe. Stoler du på vennen din?',
  stuckHint: 'Én må stå på knappen så de andre kommer forbi. Sitter du fast? Dø, så starter du ved siste lykt.',
  soloHint: 'Når du øver alene, går de store hamrene opp og ned av seg selv. Følg takten!',
  width: 119 * T, height: H * T,
  signs: [
    sign(5, 11, 'Følg takten'), sign(18.7, 11, 'Den siste er ute av takt'), sign(24, 11, 'Stol på meg'), sign(39, 11, 'Stå helt stille på knappen'), sign(53.3, 11, 'Ikke stå stille likevel!'), sign(58.1, 11, 'Vent her, det er trygt'),
    sign(78, 11, 'Del dere: noen oppe, noen nede'), sign(91.6, 6.6, 'Hold knappen |for dem |der nede'), sign(101.5, 11, 'Trykk på den rosa! Bare denne gangen'), sign(113, 11, 'Trykk for å komme inn'),
  ],
  build(n) {
    return {
      solids: [
        ground(0, 11, 48, H), choco(48, 12.2, 2.6, H), ground(50.6, 11, 15, H),
        choco(65.6, 12.2, 2.8, H), ground(68.4, 11, 3.6, H), choco(72, 12.2, 2.8, H), ground(74.8, 11, 30.2, H),
        thin(81, 8.8, 2.5), brick(83.5, 6.6, 13, 0.5),
        choco(105, 12.4, 5.6, H), ground(110.6, 11, 8.4, H),
      ],
      objects: [
        // De tre første slår i tur og orden, akkurat så fort som man løper. Den siste slår når noen går under, i tillegg til sin egen takt.
        beat('h1', 9, 0, QUICK), beat('h2', 12.4, 80, QUICK), beat('h3', 15.8, 40, QUICK), beat('h4', 19.2, 65, { ...QUICK, near: true }),
        // Stol på meg. Piggene gjør at man må vente rett under den.
        button('a', RED, 26, 11), big(n, 'h5', 28.5, 5.4, 5, 1.6, 4, RED, 0), spikes('p1', 29.4, 11, 1.25, { cycle: { on: 82, off: 53 } }), spikes('p4', 32.2, 11, 1.25, { cycle: { on: 82, off: 53, phase: 60 } }), button('b', RED, 36, 11),
        // Dans på knappen.
        button('c', BLUE, 43.5, 11), nag('h6', 43.5), big(n, 'h7', 46.6, 5.4, 5.4, 1.6, 4, BLUE, 60), button('d', BLUE, 54.2, 11), nag('h8', 54.2), spikes('p5', 50.8, 11, 1.25, { cycle: { on: 60, off: 70 } }),
        // Rosa knapp midt på steinen, hammerne henger over dem som venter.
        hammer('h9', 61, 5.4, 4, { dropBy: PINK }), hammer('h10', 63.5, 5.4, 4, { dropBy: PINK }), button('rosa', PINK, 70.2, 11), beat('h11', 74.8, 0, QUICK), shot('e2', 77, 9.9, 'left', { period: 115, v: 240, range: 360 }),
        // To etasjer: grønn nede holder oppe, blågrønn oppe holder nede.
        button('e', GREEN, 85.5, 11), big(n, 'h12', 86.5, 2.2, 3.6, 1.6, 2.8, GREEN, 0), button('g', TEAL, 92.1, 6.6), big(n, 'h13', 87.5, 7.1, 3.6, 1.4, 2.5, TEAL, 95),
        button('f', GREEN, 93, 11), big(n, 'h14', 93.2, 2.2, 3.2, 1.6, 2.8, GREEN, 95),
        spikes('p2', 95, 11, 1.25, { cycle: { on: 50, off: 80 } }), shot('e1', 96.6, 9.9, 'left', { period: 130, v: 240, range: 340 }),
        spikes('p3', 90.2, 6.6, 1.25, { cycle: { on: 60, off: 70, phase: 30 } }), spikes('p6', 94.4, 6.6, 1.25, { cycle: { on: 60, off: 70, phase: 90 } }),
        // Den siste rosa: hammeren er broa. Den over knappen er prisen.
        button('r1', ROSA, 103.8, 11), hammer('h15', 102.6, 5.4, 4, { dropBy: ROSA, still: 200, near: area(102.6, 8, 2.4, 3) }),
        crusher('hammer', 'bro', 105.6, 5.4, 4.4, 1.6, 5.6, { dropBy: ROSA, solid: true, hold: n > 1 ? 150 : 125 }),
        beat('h17', 110.8, 50, QUICK), button('r2', ROSA, 114.2, 11), hammer('h16', 113.4, 5.4, 4, { dropBy: ROSA, still: 200, near: area(113.4, 8, 2.4, 3) }),
      ],
      key: key(95.5, 6.6), door: door(115.4, 11),
      checkpoints: [
        cp(3, 11, 0, 8.5), cp(23, 11, 22, 27.5), cp(37.5, 11, 35, 41.2), cp(58, 11, 56.2, 60.8),
        cp(78, 11, 77.2, 84), cp(99, 11, 97.4, 102.2),
      ],
    };
  },
};
