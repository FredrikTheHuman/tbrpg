// Brett 21, «Hotellet letter». Først det alle brett må klare, og så styringen, gjessene og lokket.
//   node snackpark/test/w5-letter.test.mjs [ord]
import { prover, kjor, assert, where, sek } from './w5-prover.mjs';
import { play5, mk, live } from './bots5.mjs';
import { createState, step, addPlayer, removePlayer } from '../js/sim.js';
import { holes, use } from '../js/sky.js';
import brain, { wild, slow, dance } from './brains/letter.mjs';

const L = 20, T = 40, F = 14, obj = (s, id) => s.objects.find(o => o.id === id), hus = s => obj(s, 'hus').m, H = s => obj(s, 'hus'), X = p => (p.x + p.w / 2) / T;
const run = (s, n, keys = {}, f) => { for (let i = 0; i < n; i++) { step(s, typeof keys === 'function' ? keys(i) : keys); if (f && f(i)) return i; } return n; };
const sit = (s, p, id) => { const o = obj(s, id); Object.assign(p, { x: o.x + 2, y: o.y, vx: 0, vy: 0, sup: null, ride: '', hullT: 0, nap: 0 }); };
const alive = (s, on = {}) => i => Object.fromEntries(s.players.map(p => [p.id, { ...on[p.id], ...(p.ride ? {} : { left: i % 240 === 0 }) }]));   // de rører på seg innimellom, så ingen sovner
const at = (s, hy, b) => { const m = hus(s); run(s, 130, alive(s)); Object.assign(m, { hy, best: hy, bestT: s.clock, floor: b ? [0, 45, 80][b] : 0, b, pause: 0, hold: 0, hx: 0, vx: 0, crash: 0, gi: -1 }); for (const o of holes(s)) use(s, o, false); };
const lid = n => { const s = createState(L, mk(n), { seed: 3 }); at(s, 114.9, 2); run(s, 140, alive(s)); assert.equal(hus(s).lid, 1); return s; };

kjor({
  ...prover(21, brain, { steps: { fjellet: s => s.tick > 300, gjessene: s => hus(s).b === 1 && !hus(s).pause, stormen: s => hus(s).b === 2 && !hus(s).pause, lokket: s => hus(s).lid === 1 && hus(s).t > 100 }, holder: s => s.players.find(p => p.ride)?.id, minst: 170 * 60, slow: 1500 }),

  'styringen: man sitter på den siden man vil til'() {
    for (const [id, way] of [['h0', -1], ['h1', 1]]) { const s = createState(L, mk(2)); run(s, 480, alive(s)); const m = hus(s); m.hx = 0; m.vx = 0; m.hy = 2; sit(s, s.players[0], id); run(s, 170, alive(s)); assert.equal(s.players[0].ride, id); assert(m.hx * way > 2, `${id}: hx ${m.hx.toFixed(1)}`); }
  },
  'den som bare danser midt på gulvet: puta tar den første porten, så krasjer den i den neste, og kommer likevel fram'() {
    const r = []; for (const n of [1, 3]) { let first = -1; const q = play5(L, { brain: dance, n, seed: 1, max: 12 * 3600, each: s => { if (first < 0 && s.events.some(e => e.type === 'krasj')) first = hus(s).i; } }); assert(q.won, where(q.state)); assert.equal(first, 1, 'andre port'); r.push(`${n}: ${sek(q.ticks)}, ${hus(q.state).hits} krasj`); } return r.join(' · ');
  },
  'de som setter seg på måfå, kommer fram på under ni minutter'() { const r = []; for (const n of [2, 3, 6]) for (const seed of [1, 2]) { const q = play5(L, { brain: wild, n, seed, max: 9 * 3600 }); assert(q.won, `n=${n} frø ${seed}: ${where(q.state)}`); r.push(`${n}: ${sek(q.ticks)} ${hus(q.state).hits}`); } return r.join(' · '); },
  'de som bruker to og et halvt sekund på å bestemme seg, krasjer noen ganger, men ikke hele tiden'() { const r = []; for (const n of [2, 4, 8]) for (const seed of [1, 2]) { const q = play5(L, { brain: slow, n, seed }); assert(q.won, where(q.state)); assert(hus(q.state).hits <= 16, `n=${n}: ${hus(q.state).hits} krasj`); r.push(`${n}: ${sek(q.ticks)} ${hus(q.state).hits}`); } return r.join(' · '); },
  'et krasj spretter den som sitter på den siden, tvers over rommet, og ingen andre ut av hullene'() {
    const s = createState(L, mk(4)); at(s, 12.5, 0); run(s, 3, alive(s)); sit(s, s.players[0], 'h1'); sit(s, s.players[1], 'h0'); hus(s).hx = 6; const [a, b] = s.players; let hits = 0;
    run(s, 160, alive(s), () => { hits += s.events.filter(e => e.type === 'krasj').length; return hits; }); assert(hits, 'krasj'); assert.equal(a.ride, ''); assert.equal(b.ride, 'h0'); const x = X(a); run(s, 50, alive(s)); assert(x - X(a) > 4, `fløy ${(x - X(a)).toFixed(1)} ruter`);
  },
  'puta: den ligger på gulvet, et åpent hull suger den inn, og den spretter ut igjen etter tre sekunder'() {
    const s = createState(L, mk(1)); let on = 0, off = 0; run(s, 700, alive(s), i => { const w = obj(s, 'h0').m.who; if (w === 10 && !on) on = i; if (on && !off && w !== 10) off = i; }); assert(on > 60 && on < 260, `inn ved ${on}`); assert(Math.abs(off - on - 180) < 4, `satt i ${off - on}`); assert(!obj(s, 'rull').off); assert(obj(s, 'rull').x > 9 * T, 'langt ut på gulvet');
  },
  'gåsa setter seg i det hullet som skulle vært åpent, og drar når noen kommer borti den, eller etter en stund'() {
    const s = createState(L, mk(3), { seed: 1 }), g = (kind) => holes(s).find(o => o.m.who === 11), p = s.players[0]; at(s, 47, 1); assert.equal(run(s, 400, alive(s), () => g()) < 400, true, 'den kom'); const way = Math.sign(H(s).q.gates[hus(s).i].x - hus(s).hx), o = g(); assert.equal(o.q.side, -way, 'på feil side for oss');
    Object.assign(p, { x: o.x + o.q.side * -44, y: o.y, vx: 0, vy: 0, sup: null }); run(s, 3, alive(s)); assert.equal(o.m.who < 11, true, 'den dro'); assert(!p.ride, 'og dyttet litt');
    const s2 = createState(L, mk(3), { seed: 1 }), g2 = () => holes(s2).find(q => q.m.who === 11); at(s2, 47, 1); run(s2, 400, alive(s2), () => g2()); hus(s2).hold = 1; const n = run(s2, 1000, alive(s2), () => !g2()); assert(n > 800 && n < 910, `dro av seg selv etter ${n}`);
  },
  'vinden snur hvert niende sekund, og er svakere for én'() { for (const n of [1, 3]) { const s = createState(L, mk(n)); at(s, 82, 2); run(s, 200, alive(s)); const seen = new Set(); let flips = 0, was = 0; run(s, 1100, alive(s), () => { const w = hus(s).wind; seen.add(Math.abs(w)); if (was && w !== was) flips++; was = w; }); assert.deepEqual([...seen], [n === 1 ? 0.4 : 0.6]); assert.equal(flips, 2); } },
  'lokket: ett hull til hver våken, minst to, og det blir helt stille før det smeller'() {
    for (const n of [1, 2, 3, 5, 9, 10]) { const s = lid(n); assert.equal(holes(s).length, Math.max(2, n), `n=${n}`); if (n === 1) assert(holes(s).some(o => o.m.who === 10), 'en pute tar det ene'); if (n < 9) assert(!holes(s).some(o => o.id === 'h8' || o.id === 'h9'), 'lampa er bare for mange');
      for (const o of holes(s).filter(o => o.st === 1)) { sit(s, s.players.find(p => !p.ride), o.id); step(s, {}); } const heard = []; run(s, 900, i => Object.fromEntries(s.players.map(p => [p.id, { jump: i > 30 && i % 9 < 4 }])), () => { for (const e of s.events) if (['stille', 'prrt', 'landet', 'door'].includes(e.type)) heard.push(e.type + (e.langt ? '!' : '')); }); assert.deepEqual([...new Set(heard.filter(e => e !== 'prrt'))], ['stille', 'prrt!', 'landet', 'door'], `n=${n}: ${heard}`); assert(s.door.open); }
  },
  'lokket: tre av ti går bare rundt. Puter tar de tomme hullene, aldri et noen sitter i'() {
    const s = lid(10), loafers = s.players.slice(7), order = ['h0', 'h1', 'h6', 'h7', 'h4', 'h5', 'h2']; order.forEach((id, i) => sit(s, s.players[i], id));
    const n = run(s, 7200, i => Object.fromEntries(s.players.map(p => [p.id, p.ride ? { left: i % 300 === 0 } : { left: i % 120 < 60, right: i % 120 >= 60 }])), () => { for (const p of loafers) if (p.ride) { const o = obj(s, p.ride); o.m.who = -1; o.st = 1; p.ride = ''; p.hullT = s.clock + 60; Object.assign(p, { x: 15 * T, y: 13 * T }); } return H(s).st === 1; }); assert.equal(H(s).st, 1, 'det gikk'); assert.deepEqual(s.players.filter(p => p.ride).length, 7); return `etter ${sek(n)}`;
  },
  'lokket: noen går, noen sovner og noen kommer mens de setter seg, og noen går i stillheten'() {
    const s = lid(4); ['h0', 'h1', 'h6'].forEach((id, i) => sit(s, s.players[i], id)); run(s, 5, alive(s)); removePlayer(s, 'p3'); run(s, 12, alive(s)); assert.equal(H(s).st, 1, 'det tomme hullet lukket seg'); removePlayer(s, 'p0'); addPlayer(s, { id: 'ny', name: 'Ny', char: 3 }); run(s, 1000, alive(s)); assert(s.door.open, 'går likevel');
    const q = lid(3); run(q, 5, alive(q)); addPlayer(q, { id: 'ny', name: 'Ny', char: 3 }); run(q, 5, alive(q)); assert.equal(holes(q).length, 4); const z = lid(3); ['h0', 'h1'].forEach((id, i) => sit(z, z.players[i], id)); const n = run(z, 900, i => ({ p0: { left: i % 200 === 0 }, p1: { left: i % 200 === 0 } }), () => H(z).st === 1); assert(n < 420, `den tredje sovnet, og hullet lukket seg etter ${sek(n)}`);
  },
  'lokket: de som har satt seg og venter på den siste, sovner ikke og blir ikke nyst ut'() {
    const s = lid(3), h = s.objects.filter(o => o.type === 'hull' && !o.off); sit(s, s.players[0], h[0].id); sit(s, s.players[1], h[1].id); let worst = 0;
    const n = run(s, 3000, i => ({ p2: { left: i % 240 === 0, right: i % 240 === 120 } }), i => { if (i > 5) for (const p of s.players.slice(0, 2)) { assert(p.ride, `${p.id} ut av hullet etter ${sek(i)}`); worst = Math.max(worst, p.nap); } return H(s).st; }); assert(n < 3000, 'det ble aldri stille'); assert(worst > 1200, `de satt bare stille i ${sek(worst)}`); return `stille etter ${sek(n)}`; },
  'én av to vil ikke sette seg: en pute tar plassen etter 25 sekunder'() { const s = lid(2); sit(s, s.players[0], 'h0'); const n = run(s, 3000, i => ({ p0: { left: i % 200 === 0 }, p1: { left: i % 120 < 60, right: i % 120 >= 60 } }), () => { const p = s.players[1]; if (X(p) > 18) p.x = 15 * T; return H(s).st === 1; }); assert(n > 1300 && n < 1700, sek(n)); },
  'står hotellet fast i tjue sekunder, dytter gjessene det forbi'() { const s = createState(L, mk(2)); at(s, 13.5, 0); run(s, 1500, alive(s), () => { const m = hus(s); if (m.best < 15 && !m.puff) { m.hx = 13; m.vx = 0; m.hy = Math.min(m.hy, 13.9); m.best = Math.max(m.best, 13.9); } return m.i > 0; }); assert.equal(hus(s).i, 1); },
  'alle sover: hotellet står stille i lufta. Sover den som sitter, nyser hullet den ut'() { const s = createState(L, mk(2)); at(s, 10, 0); run(s, 5, alive(s)); sit(s, s.players[0], 'h0'); let out = 0; run(s, 1500, i => ({ p1: { left: i % 200 === 0 } }), i => { if (!out && i > 10 && !s.players[0].ride) out = i; }); assert(out > 1000 && out < 1300, `ut etter ${out}`); const m = hus(s); run(s, 400); const a = [m.hx, m.hy, m.air].join(); run(s, 600); assert.equal([m.hx, m.hy, m.air].join(), a); },
  'ti stykker: alle kommer seg til hver sitt hull på under tre kvart minutt'() { const r = []; for (const seed of [1, 2, 3]) { let a = 0, b = 0; const q = play5(L, { brain, n: 10, seed, each: s => { if (!a && hus(s).lid && hus(s).t > 90) a = s.tick; if (!b && H(s).st === 1) b = s.tick; } }); assert(q.won); assert(b - a < 2700, sek(b - a)); r.push(sek(b - a)); } return r.join(' '); },
});
void live;
