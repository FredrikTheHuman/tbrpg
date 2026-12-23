// Brett 22, «Tordenhikke». Først det alle brett må klare, og så hikken, glasset, taket, bjellene og den store skya.
//   node snackpark/test/w5-tordenhikke.test.mjs [ord]
import { prover, kjor, assert, where, sek } from './w5-prover.mjs';
import { play5, mk } from './bots5.mjs';
import { createState, step, removePlayer, snapshot } from '../js/sim.js';
import { createHost } from '../js/host.js';
import { LEVELS } from '../js/levels.js';
import { swallow, setOff, place } from '../js/sky.js';
import { present, awake } from '../js/folk.js';
import brain from './brains/tordenhikke.mjs';
import { Y as F } from '../js/w5/tordenhikke.js';

const L = 21, T = 40, obj = (s, id) => s.objects.find(o => o.id === id), X = p => (p.x + p.w / 2) / T, Y = p => (p.y + p.h) / T, m = s => obj(s, 'siste').m, hiks = s => s.objects.filter(o => o.type === 'hikk'), owner = s => { const k = hiks(s).find(o => o.st === 2); return k && s.players.find(p => p.seat === k.m.who); };
const run = (s, n, keys = {}, f) => { for (let i = 0; i < n; i++) { step(s, typeof keys === 'function' ? keys(i) : keys); if (f && f(i)) return i; } return n; };
const alive = s => i => Object.fromEntries(s.players.map((p, k) => [p.id, { left: (i + k * 3) % 240 === 0, right: (i + k * 3) % 240 === 120 }]));
// Alle på hvileplassen nummer k, som om de nettopp kom dit
const at = (n, k, x) => { const s = createState(L, mk(n), { seed: 5 }), r = obj(s, 'r' + k); setOff(s, r, false, 0); for (let i = 0; i <= k; i++) Object.assign(obj(s, 'r' + i), { st: 3 }), obj(s, 'r' + i).m.at = 0; s.bed = 'r' + k; s.players.forEach((p, i) => { const q = x ? { x: x[i % x.length] * T - 18, y: r.y - 40 } : place(r, p); Object.assign(p, { x: q.x, y: q.y, vx: 0, vy: 0, sup: null, rest: k }); }); run(s, 40, alive(s)); return s; };
const inWall = s => s.players.find(p => present(p) && !p.soft && s.walls.some(w => Math.min(p.x + p.w, w.x + w.w) > Math.max(p.x, w.x) && Math.min(p.y + p.h, w.y + w.h) > Math.max(p.y, w.y)));

kjor({
  ...prover(22, brain, {
    steps: { hylla: s => s.best.v >= 3, spranget: s => s.bed === 'r1' && s.best.v >= 10, glassbroa: s => s.best.v >= 24, taarnet: s => s.best.v >= 30, taket: s => s.best.v >= 35, bjellene: s => s.best.v >= 41, 'andre gang': s => s.best.v >= 45, klokka: s => s.best.v >= 48, 'den store': s => s.best.v >= 51 },
    holder: s => owner(s)?.id, minst: 110 * 60, slow: 2400,
  }),

  // Det samme som i w5-prover.mjs, men dette brettet har ikke noe hint: det forklarer seg selv
  '6 verten laster siden på nytt midt i: fra begynnelsen, samme frø, og hintet kommer ikke igjen'() {
    let saved = null; const rooms = [], host = from => { const h = createHost({ name: 'A', char: 1 }, { onRoom: r => rooms.push(r), onNote() {}, onSave: v => { saved = JSON.parse(JSON.stringify(v)); }, saved: from }); h.attach({ broadcast() {}, send() {}, save: () => ({}), close() {} }); return h; }, rows = s => JSON.stringify(snapshot(s).objects);
    const h = host(); h.start(L); const seed = h.state.seed, first = rows(h.state); assert(!rooms.at(-1).tip); run(h.state, 400, { [h.state.players[0].id]: { right: true } }); const k = host(saved); k.start(null); assert.equal(k.state.level, L); assert.equal(k.state.seed, seed); assert.equal(rows(k.state), first); assert(!rooms.at(-1).tip);
  },
  'hylla åtte ruter opp: alle antall kommer over, også når den ene med hikke står stille, og når begge løper hele tida'() {
    const r = [];
    for (const n of [1, 2, 3, 5, 10]) for (const kind of ['stille', 'løper']) {
      if (n === 1 && kind === 'stille') continue; let from = 0, to = 0;
      const q = play5(L, { n, seed: 3, brain, max: 15 * 3600, each(s, M, inp) { if (s.bed !== 'r3') return; from ||= s.tick; if (m(s).shelf) { to ||= s.tick; return; }
        const own = s.players.filter(p => hiks(s).some(k => k.st === 2 && k.m.who === p.seat)); if (kind === 'stille' && own.length > 1) { const p = own[own.length - 1]; inp[p.id] = s.tick % 200 === 0 ? { left: true } : {}; } if (kind === 'løper') for (const p of own.slice(0, 2)) inp[p.id] = { left: (s.tick + p.seat * 40) % 180 < 90, right: (s.tick + p.seat * 40) % 180 >= 90, jump: s.tick % 70 < 10 }; } });
      assert(q.won && to, `n=${n} ${kind}: ${where(q.state)}`); assert(to - from < 7200, `n=${n} ${kind}: ${sek(to - from)}`); r.push(`${n} ${kind} ${sek(to - from)}`);
    } return r.join(' · ');
  },
  'ett minutt uten at noen når hylla: begge hikkene flyr inn i den samme'() { const s = at(2, 3, [96, 110]); run(s, 300, alive(s)); m(s).wait = 3590; run(s, 20, alive(s)); const own = hiks(s).filter(k => k.st === 2).map(k => k.m.who); assert.equal(own.length, 2); assert.equal(own[0], own[1], `eierne ${own}`); },
  'bjellene med halvparten sovende'() { const r = []; for (const n of [4, 10]) { let from = 0; const q = play5(L, { n, seed: 2, brain, max: 15 * 3600, each(s, M, inp) { if (s.bed === 'r4') from ||= s.tick; if (from && s.tick < from + 7200) for (const p of s.players.slice(n / 2)) delete inp[p.id]; } }); assert(q.won, where(q.state)); r.push(`${n}: ${sek(q.ticks)}`); } return r.join(' · '); },
  'bjellene: like mange skyer og bjeller som planen sier'() { const r = []; for (const [n, b, k] of [[1, 3, 1], [2, 4, 2], [3, 4, 2], [4, 5, 3], [5, 5, 3], [6, 5, 4], [10, 5, 4]]) { const s = at(n, 4); run(s, 60, alive(s)); assert.equal(s.objects.filter(o => o.type === 'bjelle' && !o.off).length, b, `bjeller n=${n}`); assert.equal(hiks(s).filter(o => o.st === 1 || o.st === 2).length, k, `skyer n=${n}`); r.push(`${n}: ${b}/${k}`); } return r.join(' '); },
  'den store skya finnes ikke før klokka har fått sine skaller: ingen kan hikke seg forbi'() { const s = at(3, 4); const k = hiks(s); for (let i = 0; i < 20; i++) { const p = s.players[0]; swallow(s, k[0], p, 5); swallow(s, k[1], p, 5); Object.assign(p, { x: 48 * T, y: (F.F - 7) * T, vy: 0 }); run(s, 60, alive(s)); assert.equal(s.bed, 'r4'); assert(obj(s, 'r5').off && s.door.hidden); } },
  'hikke i et hjørne, og ti tett sammen under et lavt tak: ingen havner i veggen'() {
    const c = at(2, 3); Object.assign(c.players[0], { x: 80 * T, y: F.E * T - 40, vy: 0, sup: null }); Object.assign(c.players[1], { x: 81 * T, y: F.E * T - 40, vy: 0, sup: null }); run(c, 5); swallow(c, hiks(c)[0], c.players[0], 20); run(c, 400, { p0: { left: true }, p1: { left: true } }, () => { assert(!inWall(c)); }); assert(X(c.players[0]) < 81, 'i hjørnet');
    const s = at(10, 3); s.players.forEach((p, i) => Object.assign(p, { x: (80.2 + i * 0.93) * T, y: F.E * T - 40, vy: 0, sup: null })); run(s, 5); swallow(s, hiks(s)[0], s.players[5], 20); let b = 0; run(s, 60, {}, () => { b += s.events.filter(e => e.type === 'bonk').length; assert(!inWall(s)); }); assert(b >= 9, `${b} skaller`); return `${b} skaller på ett hikk`;
  },
  'en tett rekke på ti blir med på det samme hikket, og den som står for seg selv, gjør ikke det'() { const s = createState(L, mk(10), { seed: 1 }); s.players.forEach((p, i) => Object.assign(p, { x: Math.round((9 + i * 0.93 + (i === 9 ? 1.6 : 0)) * T), y: F.A * T - 40, sup: null })); run(s, 5); for (const k of hiks(s)) if (k.st) { k.st = 0; k.m.who = -1; } const k = hiks(s)[0]; swallow(s, k, s.players[4], 3); run(s, 12); const up = s.players.filter(p => Y(p) < F.A - 1).map(p => p.id); assert.deepEqual(up, ['p0', 'p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7', 'p8']); },
  'spranget går ikke med et vanlig hopp, og de som faller, kastes tilbake samme vei til én er over'() {
    const s = at(1, 1, [30]); let far = 0; for (let j = 0; j < 14; j++) { const p = s.players[0]; Object.assign(p, { x: 32 * T, y: F.B * T - 40, vx: 0, vy: 0, sup: null }); for (const k of hiks(s)) { k.st = 0; k.m.who = -1; } run(s, 150, i => ({ p0: { right: i < 75, jump: i > 30 + j * 2 && i < 60 + j * 2 } }), () => { if (p.sup && Y(p) < F.B + 0.1) far = Math.max(far, X(p)); }); } assert(far < 41, `kom til ${far.toFixed(1)}`);
  },
  'glassbroa: ett hikk på glasset knuser hele den delen, i rekkefølge, og alle faller i gropa. Den vokser ut igjen'() {
    const s = at(4, 2); s.players.forEach((p, i) => Object.assign(p, { x: (72 + i * 2.6) * T, y: F.G * T - 40, vy: 0, sup: null })); run(s, 6); for (const k of hiks(s)) if (k.st) k.st = 0; swallow(s, hiks(s)[0], s.players[0], 2); const when = {}; run(s, 100, {}, i => { for (const id of ['g0', 'g1', 'g2', 'g3']) if (obj(s, id).st === 2) when[id] ??= i; }); assert(when.g0 < when.g1 && when.g1 < when.g2, JSON.stringify(when)); assert.equal(when.g3, undefined, 'den andre broa holder'); assert(s.players.every(p => Y(p) > F.G + 3), 'alle falt'); run(s, 200, alive(s)); assert.equal(obj(s, 'g0').st, 0);
  },
  'glassbroa: står det stille i 55 sekunder, kommer det en stein midt på hver del'() { const s = at(2, 2); assert(obj(s, 'st0').off); m(s).bro = 3290; run(s, 20, alive(s)); assert(!obj(s, 'st0').off && !obj(s, 'st1').off); },
  'taket: det trengs flere skaller enn det er folk, og etter 45 sekunder holder halvparten'() { for (const n of [1, 3, 10]) { const s = at(n, 3), o = obj(s, 'tak0'), all = o.q.need(n); o.m.n = Math.ceil(all / 2); o.m.t = s.clock; run(s, 5, alive(s)); assert(o.st < 3, 'holder ennå'); o.m.t = s.clock - 2705; if (s.clock < 2705) o.m.t = -2705 + s.clock || -1; run(s, 5, alive(s)); assert.equal(o.st, 3); assert(!s.walls.includes(o)); } },
  'klokka: den som står oppå den når det hikker, slår også'() { const s = at(1, 4), g = obj(s, 'gong'); setOff(s, g, false, 0); const p = s.players[0]; Object.assign(p, { x: g.x + 60, y: g.y - 40, vy: 0, sup: null }); run(s, 5); swallow(s, hiks(s)[0], p); for (const k of hiks(s)) k.m.t = 4; run(s, 8); assert.equal(g.m.n, 1); },
  'den store: fem hikk, hvert høyere enn det forrige, og den som ramler av, er oppe igjen med en gang'() {
    const s = at(4, 5), hi = []; let n = 0, back = 0; run(s, 2400, i => ({ p0: { right: n === 3 }, p1: { left: i % 200 === 0 }, p2: { left: i % 200 === 9 }, p3: { left: i % 200 === 30 } }), () => { if (s.events.some(e => e.type === 'hikk')) n++; if (n) hi[n - 1] = Math.max(hi[n - 1] || 0, F.S - Y(s.players[1])); back += s.events.filter(e => e.type === 'poff').length; return s.door.open; });
    assert.equal(n, 5); assert(hi.every((v, i) => !i || v > hi[i - 1] + 0.5), hi.map(v => v.toFixed(1)).join(' ')); assert(s.door.open && !s.door.hidden, 'døra åpnet'); assert.equal(obj(s, 'bo2').off, false, 'BØ til slutt'); run(s, 100, alive(s)); assert(s.players.every(p => p.done || p.away || Y(p) < F.S + 1), 'alle er på skya'); return hi.map(v => v.toFixed(1)).join(' ') + `, ${back} ramlet av`;
  },
  'den store: den som aldri kommer opp selv, holder ikke de andre igjen'() { const s = at(3, 4); s.hent = false; setOff(s, obj(s, 'r5'), false, 0); s.players.slice(0, 2).forEach((p, i) => Object.assign(p, { x: (44 + i * 3) * T, y: F.S * T - 40, vy: 0, sup: null })); const n = run(s, 1200, alive(s), () => obj(s, 'siste').st > 0); assert(n > 300 && n < 760, `begynte etter ${sek(n)}`); },
  'mange hikk på én gang: høyst ti tegn ekstra i pakka per hendelse'() { const s = at(10, 4); let most = 0; run(s, 1500, alive(s), () => { most = Math.max(most, JSON.stringify(s.events).length); }); assert(most < 900, `${most} tegn`); return `${most} tegn på det meste`; },
  'å stå helt stille under taket og vente på neste HIKK er å være med: taket går i stykker uten at noen rører en tast'() {
    const r = []; for (const n of [1, 2, 3, 6]) { const s = at(n, 3, Array.from({ length: n }, (_, i) => 80.6 + i * 0.5)); s.hent = false; s.players.forEach((p, i) => Object.assign(p, { x: Math.round((80.4 + (i % 3)) * T), y: (F.E - 1 - Math.floor(i / 3)) * T, vy: 0, sup: null, nap: 0 })); swallow(s, hiks(s)[0], s.players[0], 60); const t = run(s, 1700, {}, () => obj(s, 'tak0').st === 3); assert(t < 1200, `n=${n}: ${obj(s, 'tak0').m.n} skaller, sover ${s.players.filter(p => !awake(s, p)).length}`); r.push(`${n}: ${sek(t)}`); } return r.join(' · ');
  },
  'den øverste gangen: står noen der uten hikke mens vennene nede bare er våkne, flyr en opp til dem innen tjue sekunder'() {
    for (const steal of ['ingen', 'sover']) { const s = at(3, 3, [97, 104, 109]), a = s.players[0]; s.hent = false; setOff(s, obj(s, 'tak0'), true, 0); obj(s, 'tak0').st = 3; m(s).shelf = 300; for (const k of hiks(s).filter(k => k.st)) swallow(s, k, s.players[k === hiks(s)[0] ? 1 : 2], 60);
      Object.assign(a, { x: 77 * T, y: F.E2 * T - 40, vy: 0, sup: null }); let had = 0; const t = run(s, 1500, i => ({ ...alive(s)(i), ...(steal === 'sover' ? { p1: {} } : {}) }), () => { const own = hiks(s).some(k => k.st === 2 && k.m.who === a.seat); if (own) had++; return own; }); assert(had && t < 1300, `${steal}: ${sek(t)}`); }
  },
  'hikken til en som sover, flyr ikke til en annen etasje'() {
    const s = at(2, 3, [110, 104]), [a, b] = s.players; s.hent = false; const ks = hiks(s).filter(k => k.st); ks.slice(1).forEach(k => { k.st = 0; k.m.who = -1; }); swallow(s, ks[0], a, 60); Object.assign(b, { x: 93 * T, y: F.D * T - 40, vy: 0, sup: null }); for (let i = 0; i < 420; i++) step(s, { p1: { left: i % 200 === 0, right: i % 200 === 100 } }); a.nap = 3000; a.job = -99; run(s, 30, i => ({ p1: { left: i % 200 === 0 } })); assert(!awake(s, a)); assert(!hiks(s).some(k => k.st === 2 && k.m.who === b.seat), 'den oppe fikk den');
  },
  'skya henter ingen som står på lokket over hullet i gulvet'() {
    const s = at(3, 4, [71, 72, 73]); setOff(s, obj(s, 'tak1'), true, 0); obj(s, 'tak1').st = 3; run(s, 3, alive(s)); s.players.forEach((p, i) => { Object.assign(p, { x: (70.6 + i) * T, y: F.F * T - 41, vy: 0, sup: null }); p.rest = i ? 3 : 4; }); let got = 0; run(s, 2400, alive(s), () => { got += s.events.filter(e => e.type === 'hent').length; }); assert(!obj(s, 'hull1').off); assert.equal(got, 0);
  },
  'visningen begynner der den som spør, står: i gropa hos spøkelset, i tårnet, og på bakken'() {
    const s = at(2, 3), D = s.mod.ask && LEVELS[L].demos, ask = (x, y) => { Object.assign(s.players[0], { x: x * T - 18, y: y * T - 40, away: 0 }); return s.mod.ask(s, s.players[0]); }; s.best.v = 30;
    let d = ask(90, F.P); assert(D[d.i].der, 'gropa'); assert(d.lead > 0); d = ask(100, F.C); assert.equal(D[d.i].from, 30); d = ask(6, F.A); assert.equal(D[d.i].from, 0, 'helt nede igjen');
  },
  'den som hikker, går: hikken finner en ny'() { const s = at(3, 4); run(s, 200, alive(s)); const p = owner(s); assert(p, 'noen har den'); removePlayer(s, p.id); run(s, 30, alive(s)); assert(owner(s), 'en annen har den'); },
});
