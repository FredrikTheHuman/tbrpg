// Brett 18, «Bak deg!»: hver felle gjelder bare noen, og du ser alle unntatt dine egne. Har den tatt deg, ser du den fra da av.
//
// 1 Korridoren (11-33): hull. 2 Opp eller ned (38-54,5): til hver avsats er det en hylle over og en under, og én av dem er skum.
// Går du, kommer du på den nederste. Hopper du, på den øverste. 3 Bak deg! (61-78): støvsugeren på teppet som går feil vei.
// 4 To gardiner (86,6-92). 5 Dansegulvet (100-126,5): fem ganger opp eller ned, og to av gangene er den øverste skum for alle.
// 6 Den siste spøken: én av dere ser ikke døra.
// Hvem som har hva, trekkes av frøet i deal. Reglene for fellene er i js/hotel/felle.js, og hva du ser, i hidden() i js/hotel-art.js.
import { T, ground, brick, thin, belt, crumble, key, door, bed, trap } from './kit.js';
import { awake, deal, job, present } from '../folk.js';
import { lull, slip } from '../hotel/felle.js';
import { handOver } from '../hotel/verktoy.js';

const F = 10, H = 14, UP = 7.5, STEP = 9, W = 3.5;             // gulvet, bunnen, øverste hylle, avsatsene, så bred er en hylle
const HULL = [11, 15, 19, 23, 27, 31], A = 38, B = 100, C = 61, C1 = 78, G4 = [0, 1, 2, 3];
const px = v => Math.round(v * T);
const pair = (x0, k) => x0 + 1.5 + k * 5;                       // venstre kant av hyllene i par nummer k
const spots = (x, a, b) => [[px(x), px(a)], [px(x), px(b)]];
const flip = (s, key) => (s.rnd(key) < 0.5 ? 1 : 0);

// Hvem har fella nederst (1)? Hver gruppe trekker for seg selv, så ingen kan regne seg fram til sin egen av det de ser.
const any = key => (s, g) => flip(s, key + ':' + g);
// Tre av parene på dansegulvet har mønstre som ingen av gruppene deler
const dance = bit => (s, g) => deal(s, 'dans', [1, 2, 3, 4, 5, 6])[g] >> bit & 1;

const shelves = (x0, n) => ({
  solids: Array.from({ length: n + 1 }, (_, k) => ground(x0 + k * 5, STEP, 1.5, H)).concat(Array.from({ length: n }, (_, k) => [thin(pair(x0, k), UP, W), thin(pair(x0, k), F, W)]).flat()),
  foam: (id, k, rule, more) => G4.map(g => trap(id + g, 'foam', pair(x0, k), UP, W, 0.4, { g, deal: rule, spots: spots(pair(x0, k), UP, F), ...more })),
});
const P2 = shelves(A, 3), P5 = shelves(B, 5);
const all = (id, k) => trap(id, 'tile', pair(B, k), UP, W, 0.4, { g: -1, last: true });

export default {
  id: 'bakdeg', name: 'Bak deg!', world: 4, groups: true,
  hint: 'Du ser det de andre ikke ser. Si fra!',
  demos: [
    { from: 0, to: 9, keys: [[0, 9, F, 'walk'], [30, 10.6, F, 'jump'], [70, 14, F, 'walk'], [85, 14.8, F, 'jump'], [125, 18.2, F, 'stand'], [240, 18.2, F, 'stand']] },
    { from: 10, to: 19, keys: [[0, 38.8, STEP, 'jump'], [40, 41, UP, 'walk'], [80, 43.8, STEP, 'stand'], [130, 43.8, STEP, 'walk'], [150, 45, F, 'walk'], [190, 47.6, F, 'jump'], [215, 48.7, STEP, 'stand'], [280, 48.7, STEP, 'stand']] },
    { from: 20, to: 29, keys: [[0, 61.5, F, 'walk'], [70, 63, F, 'jump'], [100, 64, 8.5, 'stand'], [170, 64, 8.5, 'jump'], [200, 66.4, F, 'walk'], [300, 77, F, 'stand'], [320, 77, F, 'stand']] },
    { from: 30, to: 39, keys: [[0, 84.7, STEP, 'jump'], [35, 86.9, 7.4, 'stand'], [90, 86.9, 7.4, 'jump'], [120, 84.7, STEP, 'stand'], [160, 84.7, STEP, 'walk'], [180, 85.9, F, 'walk'], [205, 86.9, F, 'stand'], [260, 86.9, F, 'stand']] },
    { from: 40, to: 99, keys: [[0, 99, F, 'jump'], [30, 100.7, STEP, 'jump'], [70, 103, UP, 'walk'], [110, 105.8, STEP, 'walk'], [130, 107, F, 'walk'], [170, 109.6, F, 'jump'], [195, 110.7, STEP, 'stand'], [260, 110.7, STEP, 'stand']] },
  ],
  width: 138 * T, height: H * T,
  build() {
    const land = [10, ...HULL.map(x => x + 2)].map((x, i) => ground(x, F, (HULL[i] ?? 38) - x, H));
    return {
      solids: [
        ground(0, F, 10, H), ...land, ...HULL.map(x => ground(x, F, 2, H)),
        ...P2.solids, ground(54.5, F, C - 54.5, H), ground(C, 11, C1 - C, H), ground(C1, F, 84 - C1, H), ground(84, STEP, 1.4, H), ground(85.4, F, B - 85.4, H),
        brick(86.6, 0, 5.4, 5.3), brick(86.6, 7.4, 5.4, 0.5),                  // begge gangene er så høye at man kan gå over hodet på en som står der
        ...P5.solids, ground(126.5, F, 11.5, H),
      ],
      objects: [
        bed('b0', 2, F), bed('b1', 33.5, F), bed('b2', 55.8, F), bed('b3', 79.5, F), bed('b4', 93, F),
        ...HULL.map((x, i) => trap('hull' + i, 'hole', x, F, 2, 4, { nr: i })),
        ...P2.foam('opp1g', 0, any('opp1')), ...P2.foam('opp2g', 1, any('opp2')), ...P2.foam('opp3g', 2, any('opp3')),
        belt('teppe', C, F, C1 - C, -90, { skin: 'teppe' }),
        ...[63, 69, 75].map((x, i) => crumble('stang' + i, x, 8.5, 1.6, { delay: 150, back: 60, skin: 'stang' })),
        ...G4.map(g => trap('sug' + g, 'chaser', C, F - 0.9, 1.4, 0.9, { g, deal: () => 0, spots: [[px(C), px(F - 0.9)]], from: px(C), to: px(C1), wake: 88, behind: 240, puff: 90, speed: 195 })),
        ...G4.map(g => trap('gard' + g, 'curtain', 87.3, 5.3, 3.4, 2.1, { g, deal: any('gard'), spots: [[px(87.3), px(5.3)], [px(87.3), px(7.9)]] })),
        ...P5.foam('dans1g', 0, dance(0), { last: true }), all('dans2', 1), ...P5.foam('dans3g', 2, dance(1), { last: true }), ...P5.foam('dans4g', 3, dance(2), { last: true }), all('dans5', 4),
      ],
      key: key(99, F), door: door(131, F), checkpoints: [],
      decor: [5.3, 7.9].map(y => ({ kind: 'forheng', x: px(87.3), y: px(y), w: px(3.4), h: px(2.1) })),
    };
  },
  top: s => ({ G: s.groups, blind: blind(s) }),
  playerRow: (s, p) => ({ soap: p.soap ? 1 : 0 }),

  early(s) {
    slip(s); help(s); joke(s);
  },
  late(s, ps) { handOver(s, ps, memory(s)); },
};

// Er halvparten av de våkne over dansegulvet, sovner det bit for bit fra venstre, så ingen må vente lenge på den siste.
const HALF = 126.5 * T, FAR = 96 * T;
function help(s) {
  const m = s.objects.find(o => o.id === 'dans1g0').m, up = s.players.filter(p => p.done || (present(p) && awake(s, p)) || p.away > 0), over = up.filter(p => p.done || p.x > HALF).length;
  if (up.length < 2 || !(s.bed === 'b4') || over * 2 < up.length || up.every(p => p.done || p.x > FAR + 31 * T)) return;
  if (s.clock - (m.lull || -999) < 120) return;
  m.lull = s.clock; lull(s);
}

// Den siste spøken: når nøkkelen er tatt, trekkes en av de andre. Den ene ser bare tapet der døra skal være. Døra virker som før.
// Den kommer til syne når de andre har stått inne i 8 sekunder, eller når det er gått 20 siden døra ble åpnet, eller siden den ene kom dit med nøkkelen.
const memory = s => s.objects.find(o => o.id === 'dans2').m;
const blind = s => { const m = memory(s); return m.who > 0 && !m.seen && s.players.some(p => p.seat === m.who - 1 && !p.done) ? m.who - 1 : -1; };
function joke(s) {
  const m = memory(s);
  if (m.seen) return;
  if (!m.who) {
    if (s.solo || !s.key || s.key.holder === null) return;
    const list = s.players.filter(p => p.id !== s.key.holder && !p.done && awake(s, p)); if (!list.length) return;
    m.who = list[Math.floor(s.rnd('spøk') * list.length)].seat + 1; return;
  }
  const p = s.players.find(q => q.seat === m.who - 1), shown = () => { m.seen = 1; if (p) p.nap = 0; }, rest = s.players.filter(q => q !== p && !q.done && awake(s, q));
  if (!p || p.done || !rest.length && !s.players.some(q => q !== p && q.done)) return shown();
  if (!p.hasKey && m.at) job(s, p);
  if (!m.at && (s.door.open || (p.hasKey && Math.abs(p.x - s.door.x) < 8 * T))) m.at = s.clock;
  if (!m.all && s.door.open && !rest.length) m.all = s.clock;
  if ((m.at && s.clock - m.at > 1200) || (m.all && s.clock - m.all > 480)) shown();        // den har stått stille og ventet: la den få gå inn selv
}
