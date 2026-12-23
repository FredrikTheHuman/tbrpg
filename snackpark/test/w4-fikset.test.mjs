// Brett 16, «Vi har fikset det!». Først det alle brett må klare, og så hvert rom på hvert trinn.
//   node snackpark/test/w4-fikset.test.mjs [ord]
import { prover, kjor, assert, where } from './w4-prover.mjs';
import { play4, mk } from './bots4.mjs';
import { createState, step } from '../js/sim.js';
import { LEVELS } from '../js/levels.js';
import { ask } from '../js/hotel/rom.js';
import { present } from '../js/folk.js';
import brain, { modig } from './brains/fikset.mjs';

const L = 15, T = 40, obj = (s, id) => s.objects.find(o => o.id === id), P = (s, i) => s.players.find(p => p.id === 'p' + i), n = (s, id) => obj(s, id).m.n;
const put = (s, p, x, y) => Object.assign(p, { x: Math.round(x * T - 18), y: Math.round(y * T - 40), vx: 0, vy: 0, sup: null, away: 0, then: '', safe: 0, soft: false });
const run = (s, t, k = {}, f) => { for (let i = 0; i < t; i++) { step(s, typeof k === 'function' ? k(i) : k); if (f) f(s, i); } }, stay = s => i => (i % 60 ? {} : Object.fromEntries(s.players.map(p => [p.id, { left: true }])));
const ROOMS = [['r1', 4], ['r2', 4], ['r3', 3], ['r4', 4], ['r5', 7]];
// Sett rommet på et trinn og la det bli der, og spill til neste seng
function stuck(room, k, count, seed = 1) {
  const i = ROOMS.findIndex(r => r[0] === room), bed = 'b' + i, next = 'b' + (i + 1); let set = false, ok = 0;
  const q = play4(L, { n: count, seed, brain, max: 100 * 60, each: s => {
    if (!set) { set = true; s.bed = bed; for (const p of s.players) s.mod.home(s, p); for (const [id] of ROOMS) { const o = obj(s, id); o.q = { ...o.q, auto: [], dies: false, alone: 0, over: 0, slow: 0, every: id === room ? 1 : o.q.every }; } Object.assign(obj(s, room).m, { n: k, want: k }); if (room === 'r3' && k < 3) Object.assign(obj(s, 'r3').m, { was: k, h: -1e9, slow: -1e9 }); }
    if (s.tick > 70 && n(s, room) !== k && !(room === 'r3' && count === 1) && !(room === 'r5')) assert.fail(`${room} skulle være på trinn ${k}, men er på ${n(s, room)}`);
    if (!ok && (room === 'r5' ? s.door.open : s.bed === next)) { ok = s.tick; for (const p of s.players) p.done = true; s.status = 'won'; }
  } });
  assert(ok, `${room} trinn ${k} med ${count}: kom ikke videre: ${where(q.state)} (${q.deaths} netter)`); return [ok, q.deaths];
}

kjor({
  ...prover(16, brain),
  'hvert rom kan løses på hvert trinn, uten å vente på det neste, med 1 og 10'() {
    const out = []; for (const [id, last] of ROOMS) for (let k = 0; k <= last; k++) for (const c of [1, 10]) { if (id === 'r3' && k < 3 && c === 1) continue;                    // er man alene, kommer stolen med en gang
      const [t, d] = stuck(id, k, c); out.push(`${id}/${k}/${c}: ${(t / 60).toFixed(0)} s ${d}`); } return out.join(' · ');
  },
  'den som aldri vil dø, får likevel se alt: første forbedring i hvert rom, og alle sju i det siste'() {
    for (const c of [1, 2, 4]) for (const seed of [1, 2]) { const seen = new Set(), q = play4(L, { brain, n: c, seed, max: 5 * 3600, each: s => { for (const e of s.events) if (e.type === 'fikset') seen.add(e.room + e.n); } }); assert(q.won); for (const k of ['r11', 'r21', c === 1 ? 'r33' : 'r31', 'r41', 'r57']) assert(seen.has(k), `n=${c}: så ikke ${k}`); if (q.deaths === 0) for (let k = 1; k <= 7; k++) assert(seen.has('r5' + k), `n=${c}: så ikke nummer ${k} i rom 5`); }
  },
  'den som elsker å dø, får se hvert trinn og kommer fram'() {
    const out = []; for (const c of [1, 2, 10, 'alene']) { const seen = new Set(), q = play4(L, { brain: modig, n: c === 'alene' ? 2 : c, solo: c === 'alene', seed: 1, max: 5 * 3600, each: s => { for (const e of s.events) if (e.type === 'fikset') seen.add(e.room + e.n); } }); assert(q.won, `n=${c}: ${where(q.state)}`); if (c === 1) for (let k = 1; k <= 4; k++) for (const r of ['r1', 'r2']) assert(seen.has(r + k), `så ikke ${r}${k}`); out.push(`${c}: ${(q.ticks / 60).toFixed(0)} s, ${q.deaths} netter`); } return out.join(' · ');
  },
  'er dere flere, får også de andre se det: den som dør, våkner foran rommet til det ikke er mer å vise'() {
    for (const [r, x, y] of [[1, 15, 12], [2, 38, 10], [4, 80, 12]]) for (const c of [2, 5]) {
      const s = createState(L, mk(c)); s.bed = 'b' + r; s.players.forEach((p, i) => put(s, p, obj(s, 'b' + r).x / T + (r === 4 ? -0.6 : 1) + i * (r === 4 ? -0.4 : 0.5), obj(s, 'b' + r).y / T)); const seen = new Set(); let back = 0;   // de andre er alt forbi, og senga har flyttet seg
      for (let k = 0; k < 6; k++) { const p = P(s, 0); put(s, p, x, y - 1); s.mod.die(s, p, 'h_teppe'); run(s, 260, stay(s), s => { for (const e of s.events) if (e.type === 'fikset') seen.add(e.n); }); if (Math.abs(p.x - obj(s, 'b' + (r - 1)).x) < 6 * T) back++; }
      assert(seen.size >= 3, `rom ${r} med ${c}: bare ${seen.size} forbedringer`); assert(back >= 3, `rom ${r} med ${c}: våknet foran rommet ${back} ganger`);
    }
  },
  'ti som dør samtidig, koster ett trinn'() { const s = createState(L, mk(10)); run(s, 30, stay(s)); s.players.forEach((p, i) => put(s, p, 9 + i * 0.5, 12)); for (const p of s.players) s.mod.die(s, p, 'h_teppe'); run(s, 200, stay(s)); assert.equal(n(s, 'r1'), 1); },
  'det nye kommer aldri inni noen, og er snilt den første tida'() {
    for (const [id, last] of ROOMS) for (let k = 1; k <= last; k++) for (let x = obj(createState(L, mk(1)), id).x / T + 1; ; x += 1.3) {
      const s = createState(L, mk(6)), r = obj(s, id); if (x > (r.x + r.w) / T - 1) break; run(s, 30, stay(s)); for (const [q] of ROOMS) obj(s, q).q = { ...obj(s, q).q, auto: [], alone: 0 };
      s.players.forEach((p, i) => { put(s, p, x + (i % 3) * 0.95, (id === 'r2' ? 7.5 : id === 'r3' ? 8 : 12) - (i / 3 | 0)); p.safe = 80; }); if (s.players.some(p => s.walls.some(w => Math.min(p.x + p.w, w.x + w.w) > Math.max(p.x, w.x) && Math.min(p.y + p.h, w.y + w.h) > Math.max(p.y, w.y)))) continue; run(s, 30, stay(s)); ask(s, id, k, true); r.m.k = s.clock + 1;
      run(s, 45, stay(s), s => { for (const p of s.players) if (present(p) && !p.soft) assert(!s.walls.some(w => Math.min(p.x + p.w, w.x + w.w) > Math.max(p.x, w.x) && Math.min(p.y + p.h, w.y + w.h) > Math.max(p.y, w.y)), `${id} trinn ${k}: ${p.id} er inni noe ved ${x.toFixed(1)}`); });
    }
  },
  'rom 3: skammelen løfter, hansken dytter, og stolen blir stående. Er man alene, kommer den med en gang'() {
    const s = createState(L, mk(3)), A = obj(s, 'kA'); s.bed = 'b2'; s.players.forEach((p, i) => put(s, p, [58, 60, 52][i], 8)); let lift = 0, moved = 0; const p = P(s, 0);
    run(s, 900, i => ({ p0: Math.abs(p.x + 18 - A.x - 20) > 12 && obj(s, 'skammel').off ? (p.x + 18 < A.x + 20 ? { right: true } : { left: true }) : { left: false }, p1: i % 60 ? {} : { left: true }, p2: i % 60 ? {} : { left: true } }), s => { if (n(s, 'r3') === 1 && p.y < 7 * T - 10) lift = 1; if (n(s, 'r3') === 2 && p.x < 56 * T) moved = 1; if (n(s, 'r3') === 1 && p.sup === obj(s, 'skammel') && s.tick % 40 === 0) p.x -= 60; });
    assert(lift, 'løftet'); assert(moved, 'dyttet vekk'); assert.equal(n(s, 'r3'), 3); assert(obj(s, 'port').on && obj(s, 'port').latched, 'porten er åpen for godt'); assert.equal(s.deathsTotal, 0);
    const t = createState(L, mk(1)); t.bed = 'b2'; put(t, P(t, 0), 58, 8); let at = 0; run(t, 300, i => (i % 60 ? {} : { p0: { jump: false, left: i % 120 < 1 } }), (t, i) => { if (!at && obj(t, 'port').latched) at = i; }); assert(at > 60 && at < 200, 'etter ' + at);
  },
  'rom 3: vil ingen stå på knappen, kommer stolen likevel'() { const s = createState(L, mk(2)); s.bed = 'b2'; s.players.forEach((p, i) => put(s, p, 56 + i, 8)); run(s, 2200, stay(s)); assert(obj(s, 'port').latched); },
  'rom 5: den store forbedringen kommer senest etter 49 sekunder, og da er alt snilt'() {
    const s = createState(L, mk(2)); s.bed = 'b4'; s.players.forEach((p, i) => put(s, p, 99 + i, 12)); run(s, 49 * 60 + 120, stay(s)); assert.equal(n(s, 'r5'), 7); assert.equal(s.deathsTotal, 0); for (let x = 98; x < 125; x += 0.7) { put(s, P(s, 0), x, 12); run(s, 6, stay(s)); if (x > 100 && x < 120) { put(s, P(s, 0), x, 7); run(s, 6, stay(s)); } } assert.equal(s.deathsTotal, 0, 'ingen dør i putene');
  },
  'demonstrasjonene står på gulvet'() { for (const d of LEVELS[L].demos) for (const [, x, y] of d.keys) assert(y > 0 && y <= (x > 78 && x < 91 || x > 114 && x < 120 ? 13 : 12) && x > 0 && x < 128); const b = LEVELS[L].build(1).objects.find(o => o.id === 'b4'); assert(Math.abs(LEVELS[L].demos.at(-1).keys[0][1] - b.x / 40) < 6, 'den siste begynner ved senga'); },
});
