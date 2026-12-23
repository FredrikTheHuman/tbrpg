// Brett 22, «Tordenhikke»: noen svelger en tordensky og får hikke. Den kaster den og alle tett inntil nesten seks ruter opp, og den smitter.
// Sju steder, nedenfra og opp. Reglene står i js/sky/hikk.js.
//   A   Hylla: opp gjennom to smale hyller. Klem dere sammen.
//   B   Spranget: et gap som er for bredt for et hopp, men ikke for et hikk. Trampolina i gapet kaster dere tilbake, til én er over.
//   G   Glassbroa: den som hikker på glasset, knuser det for alle. Ta fart i hikket, og kom over før det neste. Hikken må med: det går opp igjen.
//   C   Tårnet: to hikker i samme mage når opp til hylla åtte ruter over.
//   E   Taket: slå hull i det med hodene, to ganger.
//   F   Bjellene: fem bjeller som bare et hikk når, og hver av dem har sin egen hake. Andre gang gynger de, og til slutt skal den svære
//       klokka ha seg noen skaller.
//   S   Den store: skya dere står på, svelger den siste. Den hikker fem ganger, høyere og høyere.
// Er én kommet opp, spretter det fram en trampoline for resten (fj), så ingen står igjen og venter på skya som henter.
import { T, by, ground, brick, thin, hvile, hikker, spok, glass, bjelle, tak, stor, ting, pad, door } from './kit.js';
import { setOff, up, openDoor, swallow, place, tell } from '../sky.js';
import { present } from '../folk.js';
import { hit } from '../hotel/verktoy.js';

// Gulvene, nedenfra: starten, spranget, broa, gropa, tårnet, hylla, de to gangene, bjellene og den store skya. Hjernen til robotene bruker dem også
export const Y = { A: 73, B: 58, G: 53, P: 61, C: 45, D: 37, E: 36, E2: 31, F: 26, S: 14 };
const { A, B, G, P, C, D, E, E2, F, S } = Y, W = 116, H = 77, bk = 36;                    // bk: bjellerommet begynner her
const obj = (s, id) => s.objects.find(o => o.id === id), at = s => +s.bed.slice(1);
const cx = p => (p.x + p.w / 2) / T, feet = p => (p.y + p.h) / T;
const RINGS = ['b0', 'b1', 'b2', 'b3', 'b4'], ORDER = [0, 1, 2, 4, 3], bells = n => by(n, 3, 4, 4, 5), clouds = n => by(n, 1, 2, 2, 3, 3, 4);
// Der bjellene henger først, og hvor de gynger andre gang (x og y i ruter)
const PLACE = [[80, F - 6], [bk + 30.2, F - 7.8], [bk + 21.5, F - 6], [bk + 15.5, F - 9.4], [bk + 8.5, F - 6]], AGAIN = [[77, F - 5.2], [bk + 26, F - 5.4], [bk + 14.5, F - 5.2], [bk + 19, F - 5.6], [bk + 11.5, F - 5.2]];
const show = (s, id, on) => { const o = obj(s, id); if (o.off === on) setOff(s, o, !on, 0); };

export default {
  id: 'tordenhikke', name: 'Tordenhikke', world: 5, tall: 560,
  demos: [
    { from: 0, to: 9, keys: [[0, 9, A, 'walk'], [70, 17, A, 'stand'], [200, 17, A, 'jump'], [240, 18, A - 5, 'stand'], [330, 21, A - 5, 'stand']] },
    { from: 10, to: 19, keys: [[0, 28, B, 'walk'], [70, 36.5, B, 'stand'], [190, 36.5, B, 'jump'], [255, 43, B, 'stand'], [320, 43, B, 'stand']] },
    { from: 99, to: 99, der: [66, G + 1, 103, P + 0.5], keys: [[0, 71, P, 'walk'], [60, 68.4, P, 'stand'], [80, 68.4, P, 'jump'], [130, 64.6, G, 'stand'], [220, 64, G, 'stand']] },      // i gropa hos spøkelset: trampolina til venstre
    { from: 99, to: 99, der: [80, G - 4, 99, G + 0.5], keys: [[0, 84, G, 'walk'], [50, 86, G, 'stand'], [150, 86, G, 'jump'], [215, 91.5, G, 'walk'], [300, 99, G, 'walk'], [350, 100, G, 'stand']] },   // står på øya mellom de to broene
    { from: 20, to: 25, keys: [[0, 64, G, 'walk'], [50, 70, G, 'stand'], [150, 70, G, 'jump'], [215, 75.5, G, 'walk'], [305, 84, G, 'walk'], [350, 85, G, 'stand']] },
    { from: 26, to: 29, keys: [[0, 100, G, 'walk'], [50, 104, G, 'stand'], [170, 104, G, 'jump'], [210, 104, G - 5, 'stand'], [330, 104, G - 5, 'jump'], [370, 104, C, 'stand']] },
    { from: 30, to: 34, keys: [[0, 108, C, 'walk'], [60, 99, C, 'stand'], [190, 99, C, 'jump'], [250, 98, D, 'stand'], [320, 98, D, 'stand']] },
    { from: 37, to: 39, keys: [[0, 79, E2, 'walk'], [70, 72, E2, 'stand'], [190, 72, E2, 'jump'], [202, 72, E2 - 2.2, 'fall'], [220, 72, E2, 'stand'], [300, 72, E2, 'stand']] },
    { from: 35, to: 36, keys: [[0, 96, D, 'walk'], [120, 82, E, 'stand'], [240, 82, E, 'jump'], [252, 82, E - 2.2, 'fall'], [270, 82, E, 'stand'], [340, 82, E, 'stand']] },
    { from: 44, to: 47, keys: [[0, 56, F, 'walk'], [60, 50.5, F, 'stand'], [180, 50.5, F, 'jump'], [215, 50.5, F - 5, 'fall'], [250, 50.5, F, 'stand'], [320, 50.5, F, 'stand']] },
    { from: 48, to: 49, keys: [[0, 56, F, 'walk'], [60, 50.9, F, 'stand'], [150, 50.9, F, 'jump'], [172, 50.9, F - 3.2, 'fall'], [195, 50.9, F, 'stand'], [270, 50.9, F, 'jump'], [292, 50.9, F - 3.2, 'fall'], [315, 50.9, F, 'stand'], [370, 50.9, F, 'stand']] },
    { from: 40, to: 43, keys: [[0, 70, F, 'walk'], [60, 66, F, 'stand'], [180, 66, F, 'jump'], [215, 66, F - 5.6, 'fall'], [250, 66, F, 'stand'], [320, 66, F, 'stand']] },
    { from: 50, to: 59, keys: [[0, 44, S, 'walk'], [50, 49, S, 'stand'], [150, 49, S, 'jump'], [240, 49, S, 'stand']] },
  ],
  width: W * T, height: H * T,
  blikk: [{ bed: 'r3', fra: D + 1, til: 'fj2', x: 95, y: D - 1.6, w: 4 }],                       // hylla åtte ruter over gulvet i tårnet, til noen har vært der oppe

  // Hver hylle, sprekk og bjelle er framgang, så visningen ikke kommer mens dere er i gang
  progress(s) {
    const i = at(s), all = up(s).filter(p => p.sup), hi = Math.min(...all.map(feet), 99), far = Math.max(...all.map(cx), 0);
    if (i === 0) return hi < A - 9.5 ? 6 : hi < A - 4.5 ? 3 : 0;
    if (i === 1) return 10 + (far > 42 && hi < B + 1 ? 4 : 0);
    if (i === 2) return 20 + (hi < G + 0.5 ? (far > 99 ? hi < G - 4.5 ? 8 : 6 : far > 83 ? 4 : 2) : 0);
    if (i === 3) { const [a, b] = [obj(s, 'tak0'), obj(s, 'tak1')]; return 30 + (hi > D + 0.5 ? 0 : a.st < 3 ? 5 + (a.m.n ? 1 : 0) : b.st < 3 ? 7 + (b.m.n ? 1 : 0) : 9); }
    if (i === 4) { const k = RINGS.filter(b => obj(s, b).st === 3).length; const m = obj(s, 'siste').m; return m.gong ? 48 + (obj(s, 'gong').st ? 1 : 0) : m.round ? Math.min(47, 44 + k) : 40 + Math.min(3, k); }
    return Math.min(59, 50 + obj(s, 'siste').m.n + (s.door.open ? 1 : 0) + s.players.filter(p => p.done).length);
  },
  onFall(s, p) { if (obj(s, 'siste').st) return place(obj(s, 'r5'), p); },
  top(s) { return { hoyde: obj(s, 'siste').m.n }; },

  late(s, ps) {
    const i = at(s), all = up(s, ps), m = obj(s, 'siste').m, r = obj(s, 'r' + i);
    // Den som har falt helt ned igjen, regnes som bak: da kommer skya og henter
    if (i > 0) for (const p of all) if (p.rest >= i && p.sup && feet(p) > r.y / T + 3.5 && !(i === 2 && cx(p) > 65)) { p.rest = i - 1; p.low = s.clock; }
    s.door.hidden = obj(s, 'r5').off;
    show(s, 'fj0', i >= 1 || s.clock - s.best.at > 2700);                     // går det tre kvart minutt uten noe nytt, kommer den likevel
    // Spranget: trampolinene kaster tilbake til én er over. Etterpå kaster de alle over
    m.gap = i === 1 ? (m.gap || 0) + 1 : 0; const over = i >= 2 || m.gap > 3600; for (const id of ['sp0', 'sp1']) { const o = obj(s, id); o.f.vx = over ? 300 : -230; o.f.vy = over ? 900 : 780; }
    if (i === 2) { m.bro = (m.bro || 0) + 1; if (this.progress(s) > 25) m.bro = 0; }
    show(s, 'st0', m.bro > 3300); show(s, 'st1', m.bro > 3300);              // går det 55 sekunder, kommer det en stein midt på hver bro
    if (i === 2 && all.some(p => cx(p) > 99 && feet(p) < G + 0.5)) m.far = (m.far || 0) + 1;
    show(s, 'fj6', i >= 3 || m.far > 1800);                                 // de er over, men hikken ble igjen på den andre siden
    if (i === 3) this.tower(s, all, m);
    show(s, 'fj2', m.shelf > 200 || i > 3); show(s, 'fj3', m.gang > 200 || i > 3); show(s, 'fj4', i > 3);
    for (const k of [0, 1]) show(s, 'hull' + k, obj(s, 'tak' + k).st === 3);
    show(s, 'dott', i === 3 && all.length === 1 && !s.solo);               // én alene når ikke alltid åtte ruter
    if (i === 4) this.bells(s, m);
    if (i === 5) this.big(s, m);
  },

  // shelf og gang: så lenge noen har vært oppe på hylla, og i den øverste gangen. Har ingen nådd hylla på ett minutt, går begge skyene til den samme
  tower(s, all, m) {
    if (all.some(p => p.sup && feet(p) < D + 0.5)) m.shelf = (m.shelf || 0) + 1;
    if (all.some(p => p.sup && feet(p) < E2 + 0.5)) m.gang = (m.gang || 0) + 1;
    this.gift(s, all, m); if (m.shelf) return;
    m.wait = (m.wait || 0) + 1; if (m.wait < 3600) return;
    const two = s.objects.filter(k => k.type === 'hikk' && (k.st === 1 || k.st === 2)).slice(0, 2), to = all.find(p => feet(p) < C + 1); if (!to || two.length < 2) return;
    m.wait = 2400; for (const k of two) if (k.m.who !== to.seat) swallow(s, k, to);
  },
  // Den som står øverst, under et tak som ennå er helt, men mistet hikken til noen lenger ned, kommer seg ikke ned igjen etter den.
  // Etter et kvart minutt flyr den opp igjen av seg selv: helst en som svever, ellers den som er lengst nede
  gift(s, all, m) {
    const hole = obj(s, 'tak0').st === 3, y0 = hole ? F : E2, y1 = hole ? E2 : E, here = all.filter(p => feet(p) > y0 + 0.5 && feet(p) <= y1 + 0.5 && cx(p) < 92.6), ks = s.objects.filter(k => k.type === 'hikk' && (k.st === 1 || k.st === 2));
    const at = k => (k.st === 1 ? k.y / T + 1.4 : feet(s.players.find(p => p.seat === k.m.who) || { y: 0, h: 0 })), near = k => at(k) > y0 && at(k) <= y1 + 0.6;
    if (obj(s, 'tak1').st === 3 || !here.length || !ks.length || ks.some(near)) { m.uten = 0; return; }
    m.uten = (m.uten || 0) + 1; if (m.uten < 900) return; m.uten = 0;
    swallow(s, ks.sort((a, b) => a.st - b.st || at(b) - at(a))[0], here[0]);
  },
  // Er alle bjellene ringt, flytter de seg og begynner å gynge, og så er det en gang til. Så spretter trampolinene opp til den store skya.
  // Går det et halvt minutt uten en ny, synker de som er igjen, litt etter litt, til et vanlig hopp når dem
  bells(s, m) {
    const list = RINGS.map(id => obj(s, id)).filter(o => !o.off), left = list.filter(o => o.st !== 3), low = F - 3.6;
    if (left.length !== m.left) { m.left = left.length; m.rung = s.clock; }
    if (m.round) for (const o of list) { const [x, y] = AGAIN[o.q.i], k = Math.min(1, (s.clock - m.round) / 60); o.x = Math.round((PLACE[o.q.i][0] + (x - PLACE[o.q.i][0]) * k + k * 1.6 * Math.sin((s.clock - m.round) / 50 + o.q.i)) * T) - 16; if (k < 1) o.y = Math.round((o.m.y0 + (y - o.m.y0) * k) * T) - 16; }
    if (left.length && s.clock - m.rung > 1800 && s.clock % 20 === 0) for (const o of left) if (o.y < (o.id === 'b1' && !m.round ? F - 5.4 : low) * T) o.y += 2;
    if (left.length) return;
    if (!m.round) { if (s.clock - m.rung > 90) { m.round = s.clock; m.left = -1; for (const o of list) { o.st = 0; o.m.y0 = (o.y + 16) / T; } } return; }
    const g = obj(s, 'gong');
    if (!m.gong) { if (s.clock - m.rung > 90 && !s.players.some(p => present(p) && hit(p, g))) { m.gong = s.clock; show(s, 'bo1', false); show(s, 'gong', true); tell(s, 'gong', g); } return; }
    if (g.st === 3) { show(s, 'r5', true); show(s, 'fj5', true); show(s, 'fj7', true); }
  },
  big(s, m) {
    show(s, 'r5', true);
    const o = obj(s, 'siste'), b = obj(s, 'bo2'); show(s, 'fj5', true); show(s, 'fj7', true);
    if (o.st < 3 || s.door.open) return;
    m.end = (m.end || 0) + 1;
    if (m.end === 1) { show(s, 'bo2', true); b.st = 2; b.m.t = 100; tell(s, 'bo', b); for (const p of s.players) if (present(p) && p.sup && !p.ride) { p.vy = -260; p.sup = null; } }
    if (m.end > 150) openDoor(s);
  },

  build(n) {
    const nb = bells(n), nc = clouds(n), home = (k, x, y) => (nc >= k ? [x, y - 1.4] : null);
    return {
      solids: [
        ground(0, A, 40, H), thin(15, A - 5, 9), thin(20, A - 10, 6),                                                            // Hylla
        ground(42, B, 5, B + 1.4), ground(52, B, 13, B + 3),                                                                     // Spranget
        thin(61, G, 10), ground(65, P, 38, P + 3), ground(83, G, 4, G + 1), ground(99, G, 17, P + 3), thin(101, G - 5, 9),           // Glassbroa, og opp på den andre siden
        thin(92, D, 10), ground(76, E, 16, E + 3), ground(68, E2, 12, E + 3), ground(84, E2, 19, E2 + 1.8), brick(112, 0, 4, G),     // Tårnet, og den første gangen
        ground(0, F, 68, E + 3), ground(68, F, 2, F + 1.8), ground(74, F, 14, F + 1.8), brick(88, S + 3, 1, E2 - S - 3),              // den andre gangen
        brick(bk + 19, F - 1.5, 0.8, 1.5), brick(bk + 23, F - 1.5, 0.8, 1.5), brick(bk + 4.9, F - 7.5, 2.4, 2.9), brick(bk + 9.7, F - 7.5, 2.4, 2.9), brick(bk - 1, S + 3, 1, F - S - 3),
      ],
      objects: [
        hvile('r0', 1, A, 12, { as: 'grunn' }), hvile('r1', 24, B, 13), hvile('r2', 52, B, 13, { as: 'grunn' }), hvile('r3', 94, C, 18), hvile('r4', 60, F, 18, { as: 'grunn' }), { ...hvile('r5', bk + 3, S, 20), off: true },
        ...hikker([
          [[17, A - 1.4], [32, B - 1.4], [58, B - 1.4], [105, C - 1.4], [66, F - 1.4], null],
          [n >= 6 ? [19.5, A - 1.4] : null, n >= 6 ? [35, B - 1.4] : null, n >= 6 ? [55, B - 1.4] : null, [98, C - 1.4], home(2, bk + 25, F), null],
          [null, null, null, null, home(3, bk + 16.5, F), null],
          [null, null, null, null, home(4, bk + 11, F), null],
        ]),
        pad('fj0', 29, A, { vy: 1400, off: true }), pad('sp0', 37.1, B + 3, { w: 192, vy: 780, vx: -230 }), pad('sp1', 47.1, B + 3, { w: 192, vy: 780, vx: -230 }),
        pad('fj1', 67.4, P, { vy: 1040 }), pad('fj6', 99.8, G, { vy: 1060, off: true }), spok('bo0', 78, P),
        ...[71, 75, 79, 87, 91, 95].map((x, i) => glass('g' + i, x, G, 4, { chain: i < 3 ? 'a' : 'b' })), ...[76, 92].map((x, i) => ({ ...ting('st' + i, 'dott', x, G, 2, 0.5, { solid: 'deck' }), off: true })),
        { ...ting('dott', 'dott', 96, D + 4, 5, 0.4, { solid: 'deck' }), off: true }, pad('fj2', 97, C, { vy: 1070, off: true }),
        tak('tak0', 80, E2, 4, 1.8, { need: k => by(k, 2, 3, 4, 5, 6, 7, 8, 8) }), { ...ting('hull0', 'dott', 80, E2, 4, 0.4, { solid: 'deck' }), off: true }, pad('fj3', 81.2, E, { vy: 860, off: true }),
        tak('tak1', 70, F, 4, 1.8, { need: k => by(k, 3, 4, 6, 8, 9, 10, 11, 12) }), { ...ting('hull1', 'dott', 70, F, 4, 0.4, { solid: 'deck' }), off: true }, pad('fj4', 71.2, E2, { vy: 860, off: true }),
        ...PLACE.map(([x, y], i) => bjelle('b' + i, i, x, y, { off: ORDER.indexOf(i) >= nb })),
        tak('gong', bk + 12.4, F - 6, 5, 2.6, { gong: true, off: true, need: k => by(k, 3, 3, 4, 5, 6, 8, 9, 10) }),
        glass('g6', bk + 28, F - 1.8, 4.4), spok('bo1', bk + 25.4, F, { y: Math.round((F - 1) * T), w: 40, h: 40 }),
        pad('fj5', bk + 12.6, F, { vy: 1300, off: true }), pad('fj7', bk + 17, F, { vy: 1300, off: true }),
        stor('siste', 'r5', bk + 19, S - 6), { ...spok('bo2', bk + 12.3, S - 1.2), off: true, big: 2 },
      ],
      door: door(bk + 19.5, S, { hidden: true }), checkpoints: [],
      decor: [['sau', 7.2, A], ['tre', 3, A, 2, 3.2], ['stein', 30.6, A, 1.8, 0.9], ['tre', 25, B, 1.6, 2.6], ['sau', 53.6, B], ['stein', 91, P, 2.2, 1], ['tre', 84, G, 1.4, 2.2], ['tre', 112, G - 0.02, 1.8, 3], ['sau', 107.2, C], ['stein', 89, E, 1.6, 0.8], ['sau', 85.4, E2], ['tre', 62.6, F, 2, 3.4], ['sau', 39.4, F], ['stein', 45.6, F, 1.6, 0.8], ['tre', 40.8, S, 1.6, 2.8]].map(([kind, x, y, w = 1.6, h = 1.2]) => ({ kind, x: x * T, y: Math.round((y - h) * T), w: w * T, h: Math.round(h * T) })),
    };
  },
};
