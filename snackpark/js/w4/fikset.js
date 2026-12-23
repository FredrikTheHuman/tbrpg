// Brett 16, «Vi har fikset det!»: hver gang noen dør, er hotellet fryktelig lei seg og forbedrer rommet. Forbedringen tar livet av
// deg på en ny måte. Det siste trinnet er alltid snilt, så å dø er måten å få se hva de fant på denne gangen.
//
// Rommene: 1 teppet (0-26), 2 trappa (27-48), 3 den som venter (49-68), 4 for langt å gå (72-92), 5 unnskyld (94-126).
// Trinnene står i from, to og at på tingene (js/hotel/rom.js). Rom 3 går på tid, og rom 5 på hvor folk er: se early() nederst.
import { T, ground, brick, thin, area, belt, pad, button, gate, mover, spikes, key, door, bed, room, ting, vifte, strikkepinner, strykejern, lysekrone, RED } from './kit.js';
import { awake, present, tell } from '../folk.js';
import { tools, xo, hit, handOver } from '../hotel/verktoy.js';
import { ask } from '../hotel/rom.js';

const F = 12, G = 8, UP = 7, H = 16;                 // gulvet, gulvet over trappa, øverste gulv i rom 5
const obj = (s, id) => s.objects.find(o => o.id === id);
const mid = p => p.x + p.w / 2, feet = p => p.y + p.h, on = (p, b) => xo(p, b) > 0 && feet(p) > b.y && p.y < b.y + b.h;
const low = p => feet(p) > (UP + 1) * T;             // i første etasje i rom 5

// Trinnene i trappa er bånd som står stille til hotellet får en idé
const stair = (id, x, y) => belt(id, x, y, 3, 0, { skin: 'gulv', room: 'r2', at: { 2: { v: -100, skin: 'rulletrapp' }, 3: { v: 320 }, 4: { v: 0, skin: 'gulv' } } });
const rail = (id, x, y) => ting(id, 'gelender', x, y - 2.6, 3, 0.3, { solid: 'wall', room: 'r2', from: 1, to: 1 });
// På trinn 2 og 3 venter ett av jernene til noen går på banen, og slår akkurat der den som løper rett fram, er da. Stopper man
// foran banen til det har slått, er det god tid etterpå
const catchers = [null, { 2: { near: area(76.7, 0, 1.1, 12), period: 0 }, 3: { near: undefined, period: 144 } }, { 3: { near: area(77, 0, 1, 12), period: 0 } }];
const irons = [79, 83, 87].flatMap((x, i) => [
  strykejern('j' + i, x, 5.5, 5.3, { period: 144, phase: i * 48, room: 'r4', to: 3, ...(catchers[i] ? { at: catchers[i] } : {}) }),
  strykejern('jm' + i, x, 5.5, 5, { period: 144, phase: i * 48, v: 260, skin: 'strykejern_pute', soft: true, room: 'r4', from: 4 }),   // med pute: et lite klapp på hodet
]);

export default {
  id: 'fikset', name: 'Vi har fikset det!', world: 4,
  hint: 'Hotellet vil bare hjelpe.',
  demos: [
    { from: 0, to: 9, keys: [[0, 9, F, 'walk'], [70, 14.4, F, 'jump'], [115, 17.8, F, 'walk'], [220, 26, F, 'stand'], [240, 26, F, 'stand']] },
    { from: 10, to: 19, keys: [[0, 30, F, 'walk'], [30, 32.4, F, 'jump'], [60, 34, F - 1, 'walk'], [80, 35.4, F - 1, 'jump'], [110, 37, F - 2, 'walk'], [130, 38.4, F - 2, 'jump'], [160, 40, F - 3, 'walk'], [180, 41.4, F - 3, 'jump'], [210, 43, G, 'walk'], [260, 47, G, 'stand']] },
    { from: 20, to: 29, keys: [[0, 54, G, 'walk'], [55, 58, G, 'stand'], [160, 58, G, 'walk'], [260, 66, G, 'stand'], [280, 66, G, 'stand']] },
    { from: 30, to: 39, keys: [[0, 76, F, 'walk'], [50, 78, F, 'stand'], [110, 78, F, 'walk'], [250, 91, F, 'stand'], [270, 91, F, 'stand']] },
    { from: 40, to: 99, keys: [[0, 97, F, 'walk'], [66, 103, F, 'jump'], [98, 106.6, F, 'walk'], [178, 114, F, 'fall'], [186, 114.8, F + 1, 'walk'], [236, 119.4, F + 1, 'jump'], [260, 121, F, 'walk'], [290, 124.2, F, 'jump'], [316, 124.6, F - 2, 'jump'], [342, 122.5, 8.5, 'jump'], [368, 119.4, UP, 'walk'], [430, 113.4, UP, 'stand']] },
  ],
  width: 128 * T, height: 14 * T, tall: 480,                   // to ruter under gulvet: da ser man det som henger i taket
  build() {
    return {
      solids: [
        ground(0, F, 33, H), brick(26, 0, 1, F - 3),
        ground(33, F, 3, H), ground(36, F - 1, 3, H), ground(39, F - 2, 3, H), ground(42, G, 26, H), brick(47.5, 0, 1, G - 3),
        brick(61, 0, 1, 4), brick(67, 0, 1, G - 3), ground(68, 9, 1.5, H), ground(69.5, 10, 1.5, H), ground(71, 11, 1, H),
        ground(72, F, 6, H), ground(78, F + 1, 13, H), ground(91, F, 23, H), brick(92, 0, 1, F - 3),
        ground(114, F + 1, 6, H), ground(120, F, 8, H), brick(98.6, UP, 21.4, 1), brick(126, 0, 2, F), thin(124, 10, 2), thin(121.2, 8.5, 2.6),
      ],
      objects: [
        bed('b0', 2, F), bed('b1', 27, F), bed('b2', 50, G), bed('b3', 72, F), bed('b4', 94, F),
        // 1: teppet. Vifta henger der hele tida, og ingen tenker over det
        room('r1', 8, 26, { floor: H, stages: 4, over: 19 * T, slow: 1200, auto: [{ n: 1, area: area(17.4, 0, 9, H) }] }),
        spikes('p1', 15, F, 2, { room: 'r1', to: 0 }), spikes('p1b', 15, F, 2, { skin: 'under', room: 'r1', from: 1, to: 1 }), spikes('p1c', 15, F, 2, { room: 'r1', from: 2, to: 3 }),
        ting('teppe1', 'humpeteppe', 12.6, F - 0.6, 7.4, 0.6, { room: 'r1', from: 1, to: 1 }),
        pad('t1', 9.6, F, { w: T, room: 'r1', from: 2, to: 2 }), pad('t1b', 9.6, F, { w: T, vx: -60, room: 'r1', from: 3, to: 3 }),
        vifte('v1', 8.7, 6.4, 2.8, { room: 'r1', to: 2 }), vifte('v1b', 8.7, 6.4, 2.8, { skin: 'vifte_pute', cycle: { on: 0, off: 1e6 }, room: 'r1', from: 3 }),
        ting('bro', 'bro', 11.5, F - 0.3, 7, 0.3, { room: 'r1', from: 4 }),
        // 2: trappa
        room('r2', 27, 48.5, { floor: F, stages: 4, over: 45.5 * T, slow: 1200, auto: [{ n: 1, area: area(30.6, 0, 18, F) }] }),
        stair('s1', 33, F - 1), stair('s2', 36, F - 2), stair('s3', 39, F - 3),
        strykejern('jern', 36.5, 4.4, 4.4, { period: 150, room: 'r2', to: 3 }),
        rail('g0', 30, F), rail('g1', 33, F - 1), rail('g3', 39, F - 3),
        lysekrone('k2', 44, 5.25, 0, { near: area(0, -99, 1, 1), room: 'r2', from: 3, to: 3 }),              // henger så lavt at man kan gå under, men ikke fly
        mover('heis', 30, F - 1, 3, 39, G, { speed: 60, pause: 90, room: 'r2', from: 4 }),
        // 3: den som venter
        room('r3', 49, 68, { floor: G, stages: 3, every: 60 }),
        button('kA', RED, 58, G), gate('port', RED, 61, 4, 1, 4), button('kB', RED, 65, G),
        ting('skammel', 'skammel', 57.4, G, 1.2, 0, { solid: 'deck', off: true }),
        ting('stol', 'lenestol', 57.2, G - 1.4, 1.6, 1.4, { room: 'r3', from: 3 }),
        // 4: for langt å gå
        room('r4', 72, 92.5, { floor: H, stages: 4, over: 91 * T, slow: 1200, auto: [{ n: 1, area: area(76.6, 0, 16, H) }] }),
        belt('bane', 78, F, 13, 0, { skin: 'gulv', room: 'r4', at: { 1: { v: 60, skin: 'rullebane' }, 2: { v: 160 }, 3: { v: 300 }, 4: { v: 60 } } }),
        ...irons,
        // 5: unnskyld. Alt kommer rett foran nesa på den som løper
        room('r5', 94, 126, { floor: H, stages: 7, every: 15, calm: 30, alone: 420, dies: false, auto: [
          { n: 1, when: (s, o, p) => mid(p) > 97 * T && low(p) }, { n: 2, when: (s, o, p) => mid(p) > 103 * T && low(p) },
          { n: 3, when: (s, o, p) => mid(p) > 106 * T && low(p) }, { n: 4, when: (s, o, p) => mid(p) > 114 * T && low(p) },
          { n: 5, when: s => !!s.key && s.key.holder !== null }, { n: 6, when: (s, o, p) => p.hasKey && !low(p) && mid(p) < 113 * T },
        ] }),
        spikes('p5', 104, F, 2, { room: 'r5', to: 0 }), spikes('p5b', 104, F, 2, { skin: 'under', room: 'r5', from: 1, to: 6 }),
        ting('teppe5', 'humpeteppe', 102, F - 0.6, 5.6, 0.6, { room: 'r5', from: 1, to: 6 }),
        pad('t5', 111, F, { w: T, room: 'r5', from: 2, to: 6 }), vifte('v5', 110.2, UP + 1, 2.6, { room: 'r5', from: 2, to: 6 }),
        belt('gulv5', 114, F, 6, 0, { skin: 'gulv', room: 'r5', at: { 3: { v: -90, skin: 'polert' }, 7: { v: 0, skin: 'gulv' } } }),
        lysekrone('k5', 121.3, 3, 4.1, { period: 170, warn: 45, room: 'r5', from: 4, to: 6 }),
        strykejern('j5', 107, 1.4, 4.4, { period: 150, room: 'r5', from: 5, to: 6 }),
        strikkepinner('n5', 104, UP, 1.4, { room: 'r5', from: 6, to: 6 }),
        ting('puter1', 'puter', 98, F - 0.9, 28, 0.9, { room: 'r5', from: 7 }), ting('puter2', 'puter', 100, UP - 0.9, 20, 0.9, { room: 'r5', from: 7 }),
      ],
      key: key(125, F), door: door(99.2, UP), checkpoints: [],
    };
  },
  // Senga man er kommet til, og hvor mange forbedringer rommet etter den har fått
  progress: s => { const i = s.objects.filter(o => o.type === 'bed').findIndex(b => b.id === s.bed); return i * 10 + obj(s, 'r' + (i + 1)).m.n + (s.door.open ? 2 : 0); },

  early(s, ps) {
    s.deadly = s.deadly.filter(z => !z.o?.def?.soft);                       // puta gjør ikke vondt
    const k = obj(s, 'k2'); if (k && !k.off && k.fresh <= s.clock) s.deadly.push({ x: k.x + 6, y: k.y, w: k.w - 12, h: k.h, cause: 'h_lysekrone', o: k });
    waiting(s, ps); lift(s, ps); sorry(s, ps);
  },
  late(s, ps) { handOver(s, ps, obj(s, 'r5').m); },
  // Så lenge rommet du døde i har mer å vise fram, våkner du foran det og får se det neste. Det siste trinnet er alltid snilt, så
  // ingen blir igjen der. Er alle de andre to rom foran, våkner du hos dem
  bedOf(s, p, at) {
    const i = ['r1', 'r2', 'r3', 'r4'].findIndex(id => { const r = obj(s, id), x = at.x + p.w / 2; return x > r.x && x < r.x + r.w; }); if (i < 0) return '';
    const m = obj(s, 'r' + (i + 1)), others = s.players.filter(q => q !== p && awake(s, q)), next = obj(s, 'b' + Math.min(4, i + 2));
    return m.m.n >= m.q.stages || (others.length && others.every(q => q.x > next.x)) ? '' : 'b' + i;
  },
  onDeath(s, p, cause, at) { const r = obj(s, 'r5'); if (r.m.n >= 4 && at.x > r.x) r.m.dead = (r.m.dead || 0) | 1 << p.seat; },
};

// Rom 3. Den som står på knappen, skal ha det så godt som mulig. Først en skammel, så en hjelpende hånd, og så en lenestol.
const HOLD = 75, STOOL = 26;
const shoo = p => Object.assign(p, { drift: -270, vx: 0, vy: -270, ry: 0, toss: true, run: 60, sup: null, ground: false, coyote: 0, buf: 0, air: 9 });   // et lite dytt mot venstre (toss i hotel.js)
function waiting(s, ps) {
  const r = obj(s, 'r3'), m = r.m, A = obj(s, 'kA'), B = obj(s, 'kB'), stool = obj(s, 'skammel');
  if (!A || !B || !stool) return;
  const up = ps.filter(p => present(p) && awake(s, p)), at = up.filter(p => on(p, A)), far = up.filter(p => on(p, B));
  if (m.was === undefined) { m.was = 0; m.h = 0; m.slow = 0; }
  if (m.n !== m.was) {
    if (m.n === 2) for (const p of [...at, ...far, ...up.filter(p => p.sup === stool)]) shoo(p);
    if (m.n === 3) { A.latched = true; obj(s, 'port').latched = B.latched = true; tell(s, 'stol', A); }
    m.was = m.n; m.h = 0;
  }
  if (m.n < 3 && !m.k) {
    if (at.length || far.length) m.h++;                                        // hopper man av og på, teller det likevel sammen
    if (up.some(p => mid(p) > 54 * T && mid(p) < 68 * T) && ++m.slow > 30 * 60) ask(s, 'r3', 3, true);     // vil ingen stå der, kommer stolen til slutt
    if (up.length === 1 && at.length) { if (m.h >= 75) ask(s, 'r3', 3, true); }                       // er man alene, kommer stolen med en gang
    else if (m.h >= HOLD) ask(s, 'r3', m.n + 1);
    if (!at.length && ps.some(p => present(p) && !awake(s, p) && on(p, A))) ask(s, 'r3', 3, true);    // sovnet på knappen: da får den heller sitte
  }
  // Skammelen reiser seg under den som står der, og synker når den er tom
  const y0 = G * T, rider = up.some(p => p.sup === stool), rise = m.n === 1 && (rider || (at.length && (m.k > 0 || s.clock - m.t < 30)));
  if (rise && stool.off) { stool.off = false; stool.y = y0; stool.h = 0; }
  if (stool.off) return;
  const to = rise ? y0 - STOOL : y0; if (rider || rise) m.idle = 0; else m.idle = (m.idle || 0) + 1;
  if (stool.y !== to && (rise || m.idle > 25)) { tools.movePlatform(s, stool, 0, to < stool.y ? -2 : 2); stool.h = y0 - stool.y; }
  if (stool.y >= y0) stool.off = true;
}
// Rom 2: heisen har sin egen musikk
function lift(s, ps) {
  const o = obj(s, 'heis'), aboard = o && !o.off && ps.some(p => present(p) && awake(s, p) && p.sup === o), m = obj(s, 'r2').m;
  if (aboard && !m.ride && s.clock - (m.song || -999) > 300) { m.song = s.clock; tell(s, 'heis', o); }
  m.ride = aboard ? 1 : 0;
}
// Rom 5: den store forbedringen, og puter til livet
function sorry(s, ps) {
  const r = obj(s, 'r5'), m = r.m, up = ps.filter(p => present(p) && awake(s, p));
  if (m.n < 7 && m.leap < 7) {
    const h = up.find(p => p.hasKey), back = m.dead && s.players.some(p => m.dead >> p.seat & 1 && present(p) && p.sup);
    if (m.seen && !m.t0) m.t0 = s.clock;
    if ((m.n >= 6 && h && !low(h) && mid(h) < 110 * T) || back || (m.t0 && s.clock - m.t0 > 49 * 60)) ask(s, 'r5', 7, true);
  }
  if (m.n < 7) return;
  if (!m.told) { m.told = 1; tell(s, 'puter', { x: 101 * T, y: UP * T }); }
  for (const id of ['puter1', 'puter2']) { const o = obj(s, id); if (!o.off) for (const p of ps) if (present(p) && hit(p, { x: o.x, y: o.y + 8, w: o.w, h: o.h })) p.run = 126; }
}
