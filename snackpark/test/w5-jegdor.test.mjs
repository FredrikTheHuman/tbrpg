// Brett 24, «Jeg dør!». Først det alle brett må klare, og så døra, gapene, bjellene, heisen, veggen og knaggene høyt oppe.
//   node snackpark/test/w5-jegdor.test.mjs [ord]
import { prover, kjor, assert, where, sek } from './w5-prover.mjs';
import { play5, mk } from './bots5.mjs';
import { createState, step, removePlayer, snapshot } from '../js/sim.js';
import { createHost } from '../js/host.js';
import { setOff, place } from '../js/sky.js';
import { present } from '../js/folk.js';
import brain from './brains/jegdor.mjs';
import { Y as F, PEGS, AIR, S, BELLS } from '../js/w5/jegdor.js';
import { LEVELS } from '../js/levels.js';

const L = 23, T = 40, A0 = 15, LAST = 25, obj = (s, id) => s.objects.find(o => o.id === id), X = p => (p.x + p.w / 2) / T, Y = p => (p.y + p.h) / T, dora = s => obj(s, 'dora'), wearer = s => dora(s).st === 1 && s.players.find(p => p.id === dora(s).m.id);
const run = (s, n, keys = {}, f) => { for (let i = 0; i < n; i++) { step(s, typeof keys === 'function' ? keys(i) : keys); if (f && f(i)) return i; } return n; };
const wiggle = s => i => Object.fromEntries(s.players.map((p, k) => [p.id, { left: (i + k * 3) % 240 === 0, right: (i + k * 3) % 240 === 120 }]));
const REST = [0, 1, 1, 2, 2, 3, 4, 4, 5, 5, 6, 6, 7, 7, 7], inWall = s => s.players.find(p => present(p) && !p.soft && s.walls.some(w => Math.min(p.x + p.w, w.x + w.w) > Math.max(p.x, w.x) && Math.min(p.y + p.h, w.y + w.h) > Math.max(p.y, w.y)));
const put = (p, x, y, more) => Object.assign(p, { x: Math.round(x * T - 18), y: Math.round(y * T - 40), vx: 0, vy: 0, drift: 0, sup: null, ...more });
// Alle på øya der knaggen k er, med døra på knaggen. wear: nummeret på den som bærer den i stedet
const at = (n, k, wear = -1, seed = 5) => {
  const s = createState(L, mk(n), { seed }), r = obj(s, 'r' + (REST[k] ?? (k < 24 ? 7 : 8))), i = +r.id.slice(1), d = dora(s), g = obj(s, 'n' + k);
  for (let j = 0; j <= i; j++) { const q = obj(s, 'r' + j); q.st = 3; q.m.at = 0; } s.bed = r.id;
  if (k > 4) for (const id of ['v0', 'v1']) obj(s, id).latched = true; if (k > 9) { for (let j = 0; j < 4; j++) obj(s, 'b' + j).st = 3; setOff(s, obj(s, 'bro'), false, 0); } if (k > 11) for (let j = 0; j < 3; j++) obj(s, 'h' + j).latched = true;
  if (k > 13) { const m = obj(s, 'mur'); m.st = 3; m.wall = false; m.off = true; m.m.u = 100; s.walls = s.walls.filter(w => w !== m); }
  s.players.forEach(p => { const q = place(r, p); put(p, 0, 0, { x: q.x, y: q.y, rest: i }); });
  Object.assign(d.m, { best: k, cur: k, peg: g.id }); d.x = Math.round(g.x + g.w / 2 - d.w / 2); d.y = g.y; if (wear >= 0) { d.st = 1; d.m.who = wear; d.m.id = 'p' + wear; d.m.f = 1; d.x = d.y = 0; } return s;
};

kjor({
  ...prover(24, brain, {
    steps: { gapet: s => s.best.v >= 4, knappene: s => s.best.v >= 9, 'andre veien': s => s.best.v >= 16, fart: s => s.best.v >= 22, stupet: s => s.best.v >= 24, bjellene: s => s.best.v >= 30, skyen: s => s.best.v >= 38, hullene: s => s.best.v >= 41, veggen: s => s.best.v >= 46, raset: s => s.best.v >= 48, sikksakk: s => s.best.v >= 53, hengslene: s => s.best.v >= 57 },
    holder: s => wearer(s)?.id, minst: 100 * 60, slow: 2400,
  }),

  // Det samme som i w5-prover.mjs, men dette brettet har ikke noe hint: det forklarer seg selv
  '6 verten laster siden på nytt midt i: fra begynnelsen, samme frø, og hintet kommer ikke igjen'() {
    let saved = null; const rooms = [], host = from => { const h = createHost({ name: 'A', char: 1 }, { onRoom: r => rooms.push(r), onNote() {}, onSave: v => { saved = JSON.parse(JSON.stringify(v)); }, saved: from }); h.attach({ broadcast() {}, send() {}, save: () => ({}), close() {} }); return h; }, rows = s => JSON.stringify(snapshot(s).objects);
    const h = host(); h.start(L); const seed = h.state.seed, first = rows(h.state); assert(!rooms.at(-1).tip); run(h.state, 400, { [h.state.players[0].id]: { right: true } }); const k = host(saved); k.start(null); assert.equal(k.state.level, L); assert.equal(k.state.seed, seed); assert.equal(rows(k.state), first); assert(!rooms.at(-1).tip);
  },
  // Som i w5-prover.mjs, men her kan noen alt være på vei: inne i en ramme, i lufta ut av døra, eller den som hengte den opp. De er hjemme innen
  // tre sekunder. Etter det kommer ingen gjennom mens alle sover
  '3 rett foran døra: alle sover et minutt, ingenting er vunnet'() {
    const r = []; for (const seed of [1, 2, 3, 4]) { let from = 0, home = -1; const q = play5(L, { n: 5, seed, brain, max: 11 * 3600 + 4800, each(s, M, inp) { if (!from && s.door.open) from = s.tick; if (!from || s.tick >= from + 3600) return; for (const p of s.players) delete inp[p.id]; assert.equal(s.status, 'playing'); if (s.tick >= from + 180) { const n = s.players.filter(p => p.done).length; if (home < 0) home = n; assert.equal(n, home); } } }); assert(from && q.won && home < 5, where(q.state)); r.push(`${sek(q.ticks)}, ${home} alt på vei`); } return r.join(' · ');
  },
  'ingen av gapene går med et vanlig hopp'() {
    const r = []; for (const [x0, y, x1, k] of [[11, F.F, 17.5, 0], [28, F.F, 33.5, 2], [75, F.B, 84.4, 5], [102, F.B, 113.5, 7], [134, F.B, 114 + S, 9], [173 + S, F.TOP, AIR[0][0], 14]]) {
      let far = 0; for (let j = 0; j < 26; j++) { const s = at(1, k), p = s.players[0]; setOff(s, dora(s), true, 0); if (k === 9) setOff(s, obj(s, 'bro'), true, 0); s.objects.filter(o => o.type === 'karm').forEach(o => setOff(s, o, true, 0)); put(p, x0 - 3, y); run(s, 5); run(s, 150, i => ({ p0: { right: true, jump: i > 12 + j && i < 60 + j } }), () => { if (p.sup && Y(p) < y + 0.2) far = Math.max(far, X(p)); }); }
      assert(far < x1 - 0.5, `gapet ved ${x0}: kom til ${far.toFixed(1)}`); r.push(`${x0}: ${far.toFixed(1)} av ${x1}`);
    } return r.join(' · ');
  },
  'ingen kommer til den neste øya mens en bjelle er igjen, heller ikke med et stup og en dør som hopper'() {
    let far = 0; for (let wait = 0; wait <= 40; wait += 4) for (const wx of [133.2, 133.6, 134]) for (const hold of [0, 1]) {
      const s = at(2, 9, 0), [a, b] = s.players; setOff(s, obj(s, 'bro'), true, 0); for (let j = 0; j < 4; j++) obj(s, 'b' + j).st = 0; dora(s).m.took = 'n9'; put(a, wx, F.B, { face: 1 }); put(b, 123, F.B - 4); let out = 0, inn = 0;
      run(s, 260, i => ({ p0: inn && i - inn >= wait && i - inn < wait + 30 ? { jump: true } : {}, p1: out ? { right: !!hold } : { right: X(b) < 125 } }), i => { if (!inn && b.away > 0) inn = i; if (b.toss) out = 1; if (out && Y(b) < F.B + 0.2) far = Math.max(far, X(b)); return out && (b.sup || b.away > 0); });
    } assert(far > 140 && far < 114 + S - 1.5, `kom til ${far.toFixed(1)} av ${114 + S}`); for (const n of [2, 3, 5]) play5(L, { brain, n, seed: 11, each: s => assert(s.bed !== 'r6' && s.bed !== 'r7' || BELLS.every((b, i) => obj(s, 'b' + i).st === 3), 'forbi bjellene') }); return `${far.toFixed(1)} av ${114 + S}`;
  },
  'bjellene: er dere fem eller flere, må to forskjellige innom hver, og fra åtte tre'() {
    for (const [n, k] of [[2, 1], [4, 1], [5, 2], [7, 2], [8, 3], [10, 3]]) { const s = at(n, 9), b = obj(s, 'b0'); b.st = 0; setOff(s, obj(s, 'bro'), true, 0); s.hent = false; for (const [i, p] of s.players.slice(0, 3).entries()) { if (b.st === 3) break; assert(i < k, `n=${n}`); Object.assign(p, { x: b.x, y: b.y, vy: 0, sup: null, away: 0 }); run(s, 1, wiggle(s)); run(s, 1, wiggle(s)); } assert.equal(b.st, 3, `n=${n}`); }
  },
  'hullene: den som bærer døra inn i et hull, mister den til heisen etter et par sekunder, og alle kommer videre. Går det et minutt, går en knapp av seg selv'() {
    for (const y of F.HOLES) for (const hop of [false, true]) { const s = at(2, 11, 0); s.hent = false; for (const i of [0, 1, 2]) obj(s, 'h' + i).latched = true; s.players.forEach((p, i) => put(p, 135.6 + S + i, y)); const t = run(s, 400, i => Object.fromEntries(s.players.map(p => [p.id, { left: i % 80 < 10 && X(p) > 135.4 + S, jump: hop && i % 50 < 12 }])), () => dora(s).st === 0); assert(t < 260 && dora(s).m.peg === 'n11', `y ${y}: ${where(s)}`);
      const M = {}; const u = run(s, 2400, () => Object.fromEntries(Object.entries(brain(s, M)).map(([id, q]) => [id, q.keys])), () => s.best.v >= 46); assert(u < 2400, `kom ikke opp: ${where(s)}`); }
    const s = at(3, 11); for (const i of [0, 1, 2]) obj(s, 'h' + i).latched = false; run(s, 3500, wiggle(s)); assert.equal([0, 1, 2].filter(i => obj(s, 'h' + i).latched).length, 0); run(s, 200, wiggle(s)); assert.equal([0, 1, 2].filter(i => obj(s, 'h' + i).latched).length, 1);
  },
  'visningen: på hvert sted begynner den der døra er, helt til hengslene'() {
    const D = LEVELS[L].demos, r = []; let worst = 0; play5(L, { brain, n: 3, seed: 2, each(s) { const p = s.players.find(p => present(p) && p.sup), d = p && s.tick % 30 === 0 && s.mod.ask(s, p); if (!d) return; const k = D[d.i].keys[0], gap = Math.abs(k[1] - X(p)); worst = Math.max(worst, gap); if (gap > 21) r.push(gap); } }); assert(r.length < 12, `${r.length} ganger langt unna, verst ${worst.toFixed(0)}`); for (let i = 0; i < AIR.length; i++) assert(Math.abs(D.find(d => d.from <= 49 + i && d.to >= 49 + i).keys[0][1] - AIR[i][0] - 2) < 0.1); return `lengst unna ${worst.toFixed(0)} ruter`;
  },
  'stupene: det første gapet i fart går fra gulvet med et hopp ned i ramma, og ikke uten. Det andre går fra det høye brettet'() {
    const shot = (k, from, y, wx, keys) => { const s = at(2, k, 0); setOff(s, obj(s, 'n' + k), true, 0); put(s.players[0], wx, F.B, { face: 1 }); put(s.players[1], from, y); const p = s.players[1]; let out = 0, land = 0; run(s, 260, i => ({ p1: out ? {} : keys(i, p) }), () => { if (!out && s.events.some(e => e.type === 'ut')) out = 1; if (out && p.away <= 0 && !p.sup && Y(p) > F.B - 0.2 && p.vy > 0) land = Math.max(land, X(p)); return out && (p.sup || Y(p) > F.B + 1); }); return p.sup && Y(p) < F.B + 0.1 ? X(p) : land; };
    const flat = shot(5, 66.5, F.B, 74.5, () => ({ right: true })), hop = shot(5, 65.6, F.B, 74.5, (i, p) => ({ right: X(p) < 68.4, jump: i > 2 && i < 40 })), high = shot(7, 94, F.B - 4, 101.5, (i, p) => ({ right: X(p) < 95.3 }));
    assert(flat < 84 + 0.6, `rett ned: ${flat.toFixed(1)}`); assert(hop > 84.4, `med hopp: ${hop.toFixed(1)}`); assert(high > 113.1, `fra det høye brettet: ${high.toFixed(1)}`); return `rett ned ${flat.toFixed(1)}, hopp ${hop.toFixed(1)} (84.4) · stup ${high.toFixed(1)} (113.5)`;
  },
  'døra blir hengt opp mens ni er bak, i nettet, i et hull og i lufta: alle kommer ut av den'() {
    const s = at(10, 24, 0), spots = [[4, F.F], [20, F.F], [39, F.B], [72, F.B], [98, F.B], [136 + S, F.HOLES[0]], [144 + S, F.TOP], [AIR[2][0] + 2, AIR[2][1]], [240, 20]]; s.players.slice(1).forEach((p, i) => put(p, ...spots[i])); put(s.players[0], PEGS[LAST] - 1.2, F.TOP); run(s, 40, i => ({ p0: { right: true } }), () => dora(s).st === 3); assert.equal(dora(s).st, 3);
    const M = {}, t = run(s, 3600, () => Object.fromEntries(Object.entries(brain(s, M)).map(([id, q]) => [id, q.keys])), () => s.players.every(p => p.done)); assert(s.players.every(p => p.done), where(s)); return sek(t);
  },
  'to spiller, og den ene sovner idet døra når en knagg, for hver knagg: den andre kommer fram alene'() {
    const r = []; for (let k = 1; k < LAST; k += 1) { let from = 0; const q = play5(L, { n: 2, seed: 3 + k % 3, brain, max: 15 * 3600, each(s, M, inp) { if (dora(s).m.best >= k) from ||= s.tick; if (from) delete inp['p' + k % 2]; } }); assert(q.won, `knagg ${k}: ${where(q.state)}`); r.push(sek(q.ticks - from)); } return r.join(' ');
  },
  'den som bærer døra og løper i ring, holder ingen igjen: en annen har den innen 25 sekunder'() {
    for (const n of [2, 5, 10]) { const s = at(n, 6, 0); s.best.at = s.clock; const t = run(s, 1500, i => Object.fromEntries(s.players.map((p, j) => [p.id, j ? { left: X(p) > X(s.players[0]) + 0.3, right: X(p) < X(s.players[0]) - 0.3, jump: (i + j * 7) % 90 < 20 } : { left: i % 200 < 100, right: i % 200 >= 100 }])), () => dora(s).m.who > 0); assert(t < 1500, `n=${n}`); }
  },
  'ti inn på én gang med en vegg rett foran: ingen havner i veggen, og ingen blir borte'() {
    const s = at(10, 13, 0); put(s.players[0], 164.4 + S, F.TOP, { face: 1 }); s.players.slice(1).forEach((p, i) => put(p, 162.5 + S, F.TOP - i)); let most = 0; run(s, 420, i => ({ p0: i < 5 ? { right: true } : {} }), () => { most = Math.max(most, s.players.filter(p => p.away > 0).length); assert(!inWall(s), where(s)); }); assert(most > 2, `${most} inne samtidig`); assert(s.players.every(p => p.away <= 0), 'alle er ute');
  },
  'den som bærer, går midt i lufta: døra henger seg på den siste knaggen'() { const s = at(3, 16, 0); put(s.players[0], AIR[1][0] + 5, AIR[1][1] - 1); run(s, 3); const k = dora(s).m.best; removePlayer(s, 'p0'); run(s, 5, wiggle(s)); assert.equal(dora(s).st, 0); assert.equal(dora(s).m.peg, 'n' + k); },
  'døra høyt oppe peker alltid videre når ingen bærer den'() { for (let k = 0; k < AIR.length; k++) { const s = at(2, A0 + k); dora(s).m.f = -AIR[k][2]; run(s, 3, wiggle(s)); assert.equal(dora(s).m.f, AIR[k][2], `sky ${k}`); } },
  'ramler døra ned på en sky lenger bak, teller knaggen etter den også. Men ingen kan hoppe over en'() {
    const s = at(2, 23, 0); put(s.players[0], AIR[6][0] + 0.6, AIR[6][1]); put(s.players[1], 180, F.TOP); run(s, 20); assert.equal(dora(s).m.cur, A0 + 6); put(s.players[1], AIR[7][0] + 2.7, AIR[7][1] - 1); run(s, 25); assert.equal(dora(s).m.who, 1); assert.equal(dora(s).m.best, 23);
    const q = at(2, 18, 0); put(q.players[0], AIR[3][0] + 2, AIR[3][1]); put(q.players[1], AIR[5][0] + 1, AIR[5][1] - 1); run(q, 25); assert.equal(dora(q).m.who, 0, 'hoppet over en knagg');
  },
  'heisen: venter ved hvert hull, kommer ned til benken når døra ikke er om bord, og blir på toppen når alt er besøkt'() {
    const s = at(3, 11, 0), c = obj(s, 'heis'), top = []; put(s.players[0], 127.8 + S, F.B); obj(s, 'h2').off = false; run(s, 1500, i => ({ p0: i % 300 === 0 ? { right: true } : {}, p1: { left: i % 200 === 0 }, p2: {} }), () => { if (!top.includes(c.y) && F.HOLES.some(h => h * T === c.y)) top.push(c.y); }); assert(top.length >= 2, `stoppet ved ${top}`);
    dora(s).st = 1; dora(s).m.who = 0; dora(s).m.id = 'p0'; put(s.players[0], 118 + S, F.B); run(s, 700, i => ({ p0: { left: i % 200 === 0 } })); assert.equal(c.y, F.B * T, 'nede ved benken'); for (const i of [0, 1, 2]) obj(s, 'h' + i).latched = true; run(s, 700, wiggle(s)); assert.equal(c.y, F.B * T, 'venter på døra'); put(s.players[0], 126 + S, F.B); dora(s).st = 1; dora(s).m.who = 0; dora(s).m.id = 'p0'; run(s, 700, wiggle(s)); assert.equal(c.y, F.TOP * T, 'på toppen');
  },
  'heisen: like mange hull som planen sier'() { const r = []; for (const [n, h] of [[1, 1], [2, 2], [3, 3], [5, 3], [10, 3]]) { const s = createState(L, mk(n)); assert.equal([0, 1, 2].filter(i => !obj(s, 'h' + i).off).length, h, `n=${n}`); r.push(`${n}: ${h}`); } return r.join(' '); },
  'bjellene: blir én igjen lenge nok, ringer den av seg selv, og broa kommer'() { const s = at(3, 9, 0); for (const i of [0, 1, 2]) obj(s, 'b' + i).st = 3; setOff(s, obj(s, 'bro'), true, 0); run(s, 60, wiggle(s)); assert(obj(s, 'bro').off); dora(s).m.rungT = s.clock - 3601; run(s, 60, wiggle(s)); assert(!obj(s, 'bro').off); },
  'fjellet: etter halvannet minutt holder det med den ene knappen'() { const s = at(2, 4); obj(s, 'v0').latched = true; run(s, 30, wiggle(s)); assert(!obj(s, 'v1').latched); dora(s).m.wall = 5400; run(s, 5, wiggle(s)); assert(obj(s, 'v1').latched); },
  'veggen: SPLÆTT gjør flat, stup teller dobbelt, å løpe i den teller ikke, og etter 45 sekunder holder halvparten'() {
    const s = at(3, 13, 0), m = obj(s, 'mur'), p = s.players[1]; put(s.players[0], 158 + S, F.TOP, { face: 1 }); put(p, 163.6 + S, F.TOP); run(s, 60, { p1: { right: true } }); assert.equal(m.m.n, 0, 'løp i den');
    put(p, 162.5 + S, F.TOP - 1); p.kin = ''; let flat = 0; run(s, 160, {}, () => { flat ||= p.flat; }); assert(flat > 30); assert.equal(m.m.n, 1); assert.equal(m.m.d.length, 2, 'et merke');
    put(p, 155.4 + S, F.TOP - 3, { vy: 200 }); p.kin = ''; run(s, 200, {}); assert.equal(m.m.n, 3, 'stup'); assert.equal(m.q.need(3), 11); m.m.n = 6; run(s, 5, wiggle(s)); assert(m.st < 3); m.m.t = -2705 + s.clock; run(s, 5, wiggle(s)); assert.equal(m.st, 3); assert(!s.walls.includes(m)); run(s, 3, wiggle(s)); assert(obj(s, 'k20').off, 'ramma ved veggen er borte');
  },
  'fra veggen og helt til hengslene, med 1 våken av 3, 2, 3 og 10'() {
    const r = []; for (const [n, nap] of [[3, 2], [2, 0], [3, 0], [10, 0]]) { let from = 0; const q = play5(L, { n, seed: 6, brain, max: 15 * 3600, each(s, M, inp) { if (s.best.v >= 46) from ||= s.tick; if (from) for (const p of s.players.slice(n - nap)) delete inp[p.id]; } }); assert(q.won, `n=${n}: ${where(q.state)}`); r.push(`${n - nap} av ${n}: ${sek(q.ticks - from)}`); } return r.join(' · ');
  },
});
