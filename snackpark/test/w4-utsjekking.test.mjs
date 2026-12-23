// Brett 20, «Utsjekking», og premiene etter verden 4. Alt i kapittel 12 i planen, og reglene som bare finnes her.
//   node snackpark/test/w4-utsjekking.test.mjs            alt (flere minutter)
//   node snackpark/test/w4-utsjekking.test.mjs liste      navnene på alle
//   node snackpark/test/w4-utsjekking.test.mjs regel      bare de med ordet i navnet: regel, robot 1 frø 1, robot 10, ubrukelig, søvn, bytte …
import { createState, step, addPlayer, removePlayer, snapshot } from '../js/sim.js';
import { LEVELS } from '../js/levels.js';
import { awake, present } from '../js/folk.js';
import { hotelTitles, IDS4 } from '../js/causes.js';
import { createHost } from '../js/host.js';
import { play4, check4, meter, rng, mk, createBot, BUDGET } from './bots4.mjs';
import think, { runner } from './brains/utsjekking.mjs';

const T = 40, F = 13, N = LEVELS.findIndex(l => l.id === 'utsjekking');
class Fail extends Error {}
const ok = (c, m) => { if (!c) throw new Fail(m); }, eq = (a, b, m) => ok(a === b, `${m}: ventet ${b}, fikk ${a}`);
const obj = (s, id) => s.objects.find(o => o.id === id), P = (s, i) => s.players.find(p => p.id === 'p' + i), cx = p => (p.x + p.w / 2) / T;
const at = (p, x, y = F) => Object.assign(p, { x: Math.round(x * T - p.w / 2), y: Math.round(y * T) - p.h, vx: 0, vy: 0, rx: 0, ry: 0, sup: null, still: 0, nap: 0 });
const hit = (a, b) => Math.min(a.x + a.w, b.x + b.w) > Math.max(a.x, b.x) && Math.min(a.y + a.h, b.y + b.h) > Math.max(a.y, b.y);
const run = (s, n, keys = {}, each) => { for (let i = 0; i < n; i++) { step(s, typeof keys === 'function' ? keys(i) : keys); if (each) each(i); } return s; };
const make = (n, opts = {}) => { const s = createState(N, mk(n), { seed: 5, ...opts }); run(s, 40); return s; };
const LEFT = { left: true }, RIGHT = { right: true }, JUMP = { jump: true };
const tap = i => (i % 100 === 0 ? JUMP : {});                         // rører så vidt på seg, så den ikke sovner
const taps = (s, i, who) => { for (const p of s.players) if (!who || who.includes(p.id)) p.nap = 0; return {}; };   // de holder seg våkne uten å flytte seg
const echoes = s => s.objects.filter(o => o.type === 'echo' && o.st === 2);
// La p stå stille i x til krona tar den
const sit = (s, p, x, y = F, others = {}) => { at(p, x, y); const d = p.deaths; let t = 0; for (; t < 400 && p.deaths === d; t++) step(s, others); ok(p.deaths > d, `krona tok ikke ${p.id} i ${x}`); return t; };
const where = s => s.players.filter(p => !p.done).map(p => `${p.id}:${cx(p).toFixed(0)}`).join(' ');

function bots(n, seed, more = {}) {
  const q = play4(N, { brain: think, n: n === 'alene' ? 2 : n, solo: n === 'alene', seed, max: 6 * 3600, ...more });
  ok(q.won, `n=${n} frø ${seed}: ikke framme på ${(q.ticks / 60).toFixed(0)} s (${q.state.bed}; ${where(q.state)})`);
  return q;
}
const clean = (n, seed, more) => { const q = bots(n, seed, more); ok(q.carried === 0 && q.tucks <= Math.floor(q.state.players.length / 5), `n=${n}: ${q.tucks} båret i seng, ${q.carried} båret inn`); return `n=${n}: ${(q.ticks / 60).toFixed(0)} s, ${q.deaths} netter`; };
// Alle unntatt de ubrukelige skal fram, og ingen steder venter de på dem i mer enn 20 s
function useless(n, seed) {
  const bad = 'p' + (n - 1); let first = 0;
  const q = play4(N, { brain: think, n, seed, max: 6 * 3600, useless: [bad], each: s => { if (!first && s.players.every(p => p.done || p.id === bad)) { first = s.tick; s.status = 'won'; } } });
  ok(first, `n=${n}: de andre kom ikke fram på ${(q.ticks / 60).toFixed(0)} s (${q.state.bed}; ${where(q.state)})`); const beds = Object.values(q.beds).sort((a, b) => a - b);
  return `n=${n}: ${(first / 60).toFixed(0)} s, lengst uten framgang ${(q.wait / 60).toFixed(0)} s, lengste rom ${(Math.max(...beds.slice(1).map((b, i) => b - beds[i])) / 60).toFixed(0)} s`;
}

const only = process.argv[2] === 'liste';
const tests = {
  // ---------- reglene ----------
  'regel: hurtigsjekken (likt for alle antall, hele piksler, plass til ti, gangtid, pakker)'() { const q = check4(N); eq(q.errors.join('; '), '', 'feil'); eq(q.warnings.join('; '), '', 'advarsler'); return `nett ${q.net.avg}/${q.net.max}, hele bildet ${q.net.full}`; },
  'regel: den som løper rett fram, blir tatt midt i hoppet, og den som venter, kommer forbi'() {
    const s = make(2); at(P(s, 0), 6); at(P(s, 1), 5); let c = '', x = 0; run(s, 80, i => ({ p0: { right: true, jump: cx(P(s, 0)) > 7.4 } }), () => { for (const e of s.events) if (e.type === 'stay' && !c) { c = e.cause; x = e.x / T; } }); eq(c, 'h_strykejern', 'tatt av'); ok(x > 9.8 && x < 12.2, 'der ' + x.toFixed(1));
    const e = obj(s, 'e0'); run(s, 60); ok(e.st > 0 && e.m.who === 'p0', 'og nå går det i reprise');
    const t = make(1); at(P(t, 0), 6.9); run(t, 80); at(P(t, 0), 7); run(t, 90, { p0: { right: true } }, () => {}); eq(P(t, 0).deaths, 0, 'den som ventet');
  },
  'regel: krona over knappen: bare den som står stille, og reprisen holder porten'() {
    const s = make(1), p = P(s, 0); s.bed = 'b1'; run(s, 300, i => { if (i % 60 === 0) at(p, 37); return { p0: i % 60 < 40 ? RIGHT : LEFT }; }); eq(p.deaths, 0, 'den som går fram og tilbake'); ok(!obj(s, 'port').on, 'porten er stengt'); sit(s, p, 38); run(s, 60); ok(obj(s, 'port').on, 'reprisen holder den'); at(p, 41); run(s, 70, { p0: RIGHT }); ok(cx(p) > 44, 'og man går gjennom'); eq(obj(s, 'port').latched, true, 'og den blir stående');
  },
  'regel: fire eller flere har to knapper, men det kreves aldri mer enn de våkne kan'() {
    const s = make(4), g = obj(s, 'port'); s.bed = 'b1'; for (let i = 0; i < 4; i++) at(P(s, i), 29 + i); at(P(s, 0), 38); run(s, 70, i => taps(s, i)); eq(g.need, 2, 'to'); ok(!g.on, 'én er ikke nok'); at(P(s, 1), 35); run(s, 5); ok(g.on, 'to er nok');
    P(s, 3).nap = 9999; at(P(s, 1), 41); run(s, 30, i => taps(s, i, ['p0', 'p1', 'p2'])); eq(g.need, 1, 'tre våkne'); ok(g.on, 'da holder én'); eq(obj(make(3), 'k2').off, true, 'tre får bare én knapp');
  },
  'regel: krona på benken rekker akkurat til den øverste, og to repriser er høyt nok'() {
    const s = make(2); s.bed = 'b2'; at(P(s, 0), 49, F - 1); sit(s, P(s, 1), 55.4, F - 0.5, { p0: LEFT }); run(s, 80, i => taps(s, i)); const e = obj(s, 'e1'); eq(e.st, 2, 'reprisen'); eq(e.y + 40, (F - 0.5) * T, 'på benken'); let low = 0; at(P(s, 0), 55.4, F - 1.5); const d = P(s, 0).deaths; for (let i = 0; i < 400 && P(s, 0).deaths === d; i++) { step(s, { p1: tap(i) }); } low = obj(s, 'l3').y + obj(s, 'l3').h; ok(low < e.y + 4, `stoppet over den nederste (${low} mot ${e.y})`);
    run(s, 80, i => taps(s, i)); eq(obj(s, 'e0').y + 40, (F - 1.5) * T, 'den andre står på den første'); const p = P(s, 0); at(p, 55.9, F - 2.5); run(s, 20); eq(p.y + 40, Math.round((F - 2.5) * T), 'står på toppen'); let up = 0; run(s, 70, i => ({ p0: { right: true, jump: i > 8 && i < 40 } }), () => { up = Math.max(up, cx(p)); }); ok(up > 59.5, `over muren (${up.toFixed(1)})`); eq(obj(s, 'krakk').off, true, 'uten krakken');
  },
  'regel: en som sover på hodet ditt, redder deg ikke fra krona over benken'() { const s = make(2); s.bed = 'b2'; const z = P(s, 1); at(P(s, 0), 56.5, F - 0.5); at(z, 56.5, F - 1.5); run(s, 330, () => { z.nap = 9999; return {}; }); eq(P(s, 0).deaths + ',' + z.deaths, '1,0', 'netter'); },
  'regel: én høyde til når man er alene, og når det går tregt'() { const s = make(1); s.bed = 'b2'; run(s, 5); eq(obj(s, 'krakk').off, false, 'alene'); const t = make(2); t.bed = 'b2'; run(t, 5); eq(obj(t, 'krakk').off, true, 'to'); at(P(t, 0), 56, F - 0.5); run(t, 1300, i => ({ p0: i % 40 < 20 ? LEFT : RIGHT, p1: tap(i) })); eq(obj(t, 'krakk').off, false, 'etter en stund'); const u = make(2, { solo: true }); u.bed = 'b2'; run(u, 60); eq(obj(u, 'krakk').off, true, 'øv alene er to'); },
  'regel: den rosa er døv i to sekunder, også når fire repriser hopper på den i utakt'() {
    const s = make(5); s.bed = 'b3'; const n = obj(s, 'nal'); s.players.forEach((p, i) => at(p, 70 + i * 0.95));
    for (let k = 0; k < 4; k++) { const e = obj(s, 'e' + k), path = new Int16Array(480); for (let i = 0; i < 240; i++) { path[2 * i] = Math.round((78.6 + 2 * ((i / 240 + k * 0.23) % 1)) * T); path[2 * i + 1] = (F - 1) * T - Math.max(0, Math.round(Math.sin(i / 9 + k) * 50)); } Object.assign(e.m, { path, len: 240, who: 'p' + k, bed: 3, i: 0, t: 0 }); e.x = path[0]; e.y = path[1]; e.st = 2; }
    let up = 0, free = 0, best = 0, runs = 0; run(s, 1800, i => taps(s, i), () => { if (n.st === 2) { up++; free = 0; } else { free++; best = Math.max(best, free); if (free === 120) runs++; } }); ok(up > 100, 'pinnene er oppe innimellom: ' + up); ok(runs >= 7, `${runs} pauser på to sekunder i løpet av et halvt minutt`);
    ok(echoes(s).length === 4, 'fortsatt der'); run(s, 200, i => taps(s, i)); ok(echoes(s).length < 4, 'borte etter tretti sekunder på en rosa'); return `lengste pause ${(best / 60).toFixed(1)} s`;
  },
  'regel: reprisen på den rosa går også når eieren sover, og så er den borte'() {
    const s = make(2); s.bed = 'b3'; at(P(s, 1), 70, F - 1); at(P(s, 0), 80); const d = P(s, 0).deaths; for (let i = 0; i < 300 && P(s, 0).deaths === d; i++) step(s, { p1: tap(i) }); P(s, 0).nap = 9999; run(s, 120, i => ({ p1: tap(i) })); eq(obj(s, 'e0').st, 2, 'går'); ok(!awake(s, P(s, 0)), 'eieren sover'); run(s, 1900, i => ({ p1: tap(i) })); eq(obj(s, 'e0').st, 0, 'borte');
  },
  'regel: ti repriser i samme søyle under en lav åpning skyver ingen inn i noe'() {
    const s = make(10), g = obj(s, 'port'), K = {}, r = rng(4); s.bed = 'b1'; g.latched = true; for (let k = 0; k < 10; k++) { const e = obj(s, 'e' + k), path = new Int16Array(480); for (let i = 0; i < 240; i++) { path[2 * i] = Math.round(43 * T + Math.sin(i / 38 + k) * 30); path[2 * i + 1] = (F - 1) * T - k * 14 - Math.round(Math.abs(Math.sin(i / 20 + k)) * 60); } Object.assign(e.m, { path, len: 240, who: 'p' + k, bed: 1, i: 0, t: 0 }); e.st = 2; }
    s.players.forEach((p, i) => at(p, 38.5 + i * 0.95)); run(s, 1500, i => { for (const p of s.players) { const q = K[p.id] ||= {}; if (r() < 0.05) { q.right = r() < 0.5; q.left = !q.right; } q.jump = i % 40 < 20; if (cx(p) < 39) q.right = !(q.left = false); if (cx(p) > 46) q.left = !(q.right = false); } return K; }, i => { for (const p of s.players) ok(!(present(p) && !p.soft && s.walls.some(w => hit(p, w))), `tikk ${i}: ${p.id} i ${cx(p).toFixed(1)}`); });
  },
  'regel: klokkene etter hvor mange dere er, alle nede i et halvt sekund'() {
    const want = { 1: [1, 1], 2: [2, 2], 3: [3, 3], 4: [4, 4], 5: [4, 4], 6: [5, 4], 7: [5, 4], 8: [5, 5], 10: [5, 5] };
    for (const n in want) { const s = make(+n), k = r => s.objects.filter(o => o.type === 'bjelle' && !o.off && o.q.row === r).length; eq([k('front'), k('back')].join(), want[n].join(), n + ' spillere'); }
    const s = make(2), d = obj(s, 'dor'); s.bed = 'b4'; at(P(s, 1), 90, F - 1); sit(s, P(s, 0), 93); run(s, 50); at(P(s, 0), 90, F - 1); sit(s, P(s, 1), 94.5); run(s, 60, i => taps(s, i)); eq(obj(s, 'f0').st + obj(s, 'f1').st, 4, 'to repriser ringer foran ' + JSON.stringify(echoes(s).map(e => [e.id, e.x / T, e.y / T]))); at(P(s, 0), 102, F - 1); at(P(s, 1), 103.5, F - 1); let t = 0; for (; t < 100 && !d.m.open; t++) step(s, {}); ok(t >= 29 && t < 40, 'et halvt sekund: ' + t); at(P(s, 0), 108); run(s, 60, { p0: RIGHT }); ok(cx(P(s, 0)) > 110.4, 'døra er åpen'); addPlayer(s, { id: 'q', name: 'q', char: 3 }); run(s, 3); ok(!d.wall, 'også når en ny kommer');
  },
  'regel: at noen sover på et tidligere rom, gjør ikke klokkene færre'() { const s = make(4); s.players.slice(1).forEach(p => { p.nap = 9999; }); run(s, 600, i => { for (const p of s.players) p.nap = p.id === 'p0' ? 0 : 9999; return {}; }); eq(s.objects.filter(o => o.type === 'bjelle' && o.st === 3).length, 0, 'heist opp'); eq(obj(s, 'dor').m.need, 8, 'lampene'); },
  'regel: bare våkne trengs, den man står på, tas aldri, og kravet gir seg til halvparten'() {
    const s = make(10), d = obj(s, 'dor'); s.bed = 'b4'; const left = r => s.objects.filter(o => o.type === 'bjelle' && !o.off && o.st !== 3 && (!r || o.q.row === r)).length; s.players.forEach((p, i) => at(p, 87 + i * 0.5)); run(s, 10, i => taps(s, i)); eq(left(), 10, 'ti');
    at(P(s, 0), 108, F - 1); s.players.forEach((p, i) => { if (i > 4) p.nap = 9999; }); const k = i => taps(s, i, ['p0', 'p1', 'p2', 'p3', 'p4']); run(s, 490, k); at(P(s, 0), 108, F - 1); run(s, 5, k); eq(left('front') + ',' + left('back'), '4,4', 'fem våkne'); eq(obj(s, 'g4').st, 2, 'den noen sto på, er der'); eq(obj(s, 'g3').st, 3, 'den nest ytterste gikk'); eq(obj(s, 'v4').off, true, 'krona over den som er heist opp, er borte');
    at(P(s, 0), 108, F - 1); run(s, 1150, k); eq(left(), 8, 'ennå ikke'); run(s, 200, k); eq(left(), 7, 'ett hakk etter tretti sekunder'); run(s, 2800, k); eq(left(), 5, 'halvparten, og ikke mer'); ok(!d.m.open, 'men den åpner ikke av seg selv');
  },
  'regel: å stå på disken og vente åpner aldri døra, men med én reprise foran går det fort nok'() {
    for (const n of [1, 2, 4, 6, 10]) {
      const s = make(n), d = obj(s, 'dor').m; s.bed = 'b4'; const spots = [102, 103.5, 105, 106.5, 108]; s.players.forEach((p, i) => at(p, spots[i % 5] - (i > 4 ? 0.9 : 0), F - 1)); run(s, 7200, i => taps(s, i)); ok(!d.open, `n=${n}: åpnet av seg selv`); ok(s.objects.some(o => o.type === 'bjelle' && !o.off && o.q.row === 'front' && o.st !== 3), `n=${n}: en klokke foran er igjen`); eq(s.deathsTotal, 0, 'netter');
      sit(s, P(s, 0), 93); run(s, 60, i => taps(s, i)); at(P(s, 0), 102, F - 1); let t = 0; for (; t < 2400 && !d.open; t++) { taps(s, t); step(s, {}); } if (n < 5) ok(d.open, `n=${n}: én var nok etter så lang tid`);
    }
  },
  // ---------- klemmen ----------
  'klem: armene varsler, holder rundt i ett sekund, og går i halv fart så lenge'() {
    const s = make(3), j = obj(s, 'armer'); s.bed = 'b5'; obj(s, 'dor').m.open = 1; at(P(s, 0), 115.5); at(P(s, 1), 116.5); at(P(s, 2), 112, F - 1); let warn = 0, v = [], hold = 0, x = j.x; const K = i => ({ p0: tap(i), p1: cx(P(s, 1)) < 152 ? runner(s, P(s, 1)).keys : tap(i), p2: tap(i) });
    for (let i = 0; i < 900 && !P(s, 0).deaths; i++) { step(s, K(i)); if (j.st === 1) warn++; if (P(s, 0).carry) { hold++; v.push(j.x - x); ok(P(s, 0).x > j.x + j.w - 10, 'i armene, foran'); } x = j.x; } ok(warn >= 48, 'varsel ' + warn); ok(hold >= 58 && hold <= 62, 'klem i ett sekund: ' + hold); const speed = v.slice(5).reduce((a, b) => a + b, 0) / (v.length - 5) * 60; ok(speed < 95, 'halv fart: ' + speed.toFixed(0)); eq(P(s, 0).ride, 'b5', 'venter i senga'); run(s, 40, K); ok(cx(P(s, 0)) > 109.5 && cx(P(s, 0)) < 115, 'i b5');
  },
  'klem: ute får alle én, ingen dør av den, og fonna er borte'() {
    for (const n of [1, 2, 10]) {
      const s = make(n), k = obj(s, 'klem'); s.bed = 'b5'; obj(s, 'dor').m.open = 1; s.key.holder = 'p0'; P(s, 0).hasKey = true; s.players.forEach((p, i) => at(p, 140.8 + i * 0.92)); const got = new Set(), m = meter(); let t = 0, most = 0; const d0 = s.deathsTotal;
      for (; t < 1500 && s.status !== 'won'; t++) { step(s, Object.fromEntries(s.players.map(p => [p.id, s.door.open && obj(s, 'fonn').off && cx(p) > 164 ? LEFT : RIGHT]))); m.eat(s); for (const p of s.players) if (p.carry === 'klem') got.add(p.id); most = Math.max(most, k.m.n); ok(!s.players.some(p => present(p) && !p.soft && s.walls.some(w => hit(p, w))), 'inni en vegg'); }
      eq(s.status, 'won', `n=${n} vunnet`); eq(got.size, n, `n=${n}: klemt`); eq(s.deathsTotal, d0, 'ingen netter av det'); ok(obj(s, 'fonn').off, 'fonna'); ok(m.result.max <= BUDGET.max && m.result.baselines === 1, JSON.stringify(m.result)); if (n === 10) ok(most >= 8, 'nesten alle samtidig: ' + most);
    }
  },
  'klem: tredje gang bæres man ut, og en som sover, også'() {
    const s = make(3), z = P(s, 2); s.bed = 'b5'; obj(s, 'dor').m.open = 1; at(z, 118); z.nap = 9999; at(P(s, 0), 116); at(P(s, 1), 151); let t = 0, rode = 0; for (; t < 5400 && (cx(P(s, 0)) < 150 || cx(z) < 150); t++) { const p = P(s, 0); if (p.carry === 'armer' && !p.hug) rode++; step(s, { p0: !p.ride && cx(p) < 116 && t % 90 > 40 ? RIGHT : tap(t), p1: tap(t) }); }
    ok(t < 5400, 'begge ute: ' + where(s)); eq(P(s, 0).deaths, 2, 'to netter, og så båret'); ok(rode > 60, 'båret'); eq(z.deaths, 0, 'den som sov, døde ikke'); ok(t < 60 * 60, `${(t / 60).toFixed(0)} s`); return `${(t / 60).toFixed(0)} s`;
  },
  'klem: nøkkelen som blir igjen, henger på senga'() { const s = make(2); s.bed = 'b5'; obj(s, 'dor').m.open = 1; s.key.holder = 'p0'; P(s, 0).hasKey = true; at(P(s, 0), 115.5); at(P(s, 1), 112, F - 1); run(s, 500, i => ({ p0: tap(i), p1: tap(i) })); eq(P(s, 0).deaths > 0, true, 'tatt'); ok(s.key && (s.key.holder || Math.abs(s.key.x - 110 * T) < 60), 'nøkkelen: ' + s.key?.x / T); },
  'klem: ble nøkkelen igjen og alle er ute, kommer den etter'() { const s = make(3); s.bed = 'b5'; obj(s, 'dor').m.open = 1; Object.assign(s.key, { x: 110 * T, y: 12 * T, holder: null, loose: true }); s.players.forEach((p, i) => { at(p, 153.5 + i); p.caught = 3; }); run(s, 900, i => taps(s, i)); ok(s.key && (s.key.holder || s.key.x === 152 * T), 'nøkkelen: ' + s.key?.x / T); run(s, 120, i => { taps(s, i); return s.key?.holder ? {} : { p0: LEFT }; }); ok(s.key?.holder, 'tatt'); run(s, 900, () => Object.fromEntries(s.players.map(p => [p.id, RIGHT]))); eq(s.status, 'won', 'hjem'); },
  // ---------- robotene ----------
  ...Object.fromEntries([1, 'alene', 2, 3, 5, 10].flatMap(n => [1, 2].map(k => [`robot ${n} frø ${k}: alle framme uten hjelp`, () => clean(n, k)]))),
  'pakker: ti gjennom hele brettet'() { const q = bots(10, 3, { net: true }).net; ok(q.avg <= BUDGET.avg && q.max <= BUDGET.max && q.full <= BUDGET.full, JSON.stringify(q)); eq(q.baselines, 1, 'hele bilder'); eq(q.errors.join(), '', 'felter'); return `${q.avg}/${q.max}`; },
  ...Object.fromEntries([2, 3, 5, 10].map(n => [`ubrukelig ${n}: én går på måfå, og ingen venter lenge på den`, () => useless(n, 1)])),
  ...Object.fromEntries([1, 2, 3, 4, 5].map(b => [`bytte b${b}: én går og én kommer`, () => { const q = bots(3, b, { join: [{ at: s => s.bed === 'b' + b, remove: 'p1' }, { at: s => s.bed === 'b' + b && s.players.length < 3, add: 'p7' }] }); return `${(q.ticks / 60).toFixed(0)} s`; }])),
  ...Object.fromEntries([['knappen', (s, p) => obj(s, 'k1').on && Math.abs(cx(p) - 38) < 0.6], ['trinnet', (s, p) => s.bed === 'b2' && echoes(s).some(e => e.m.who === p.id && e.x > 54 * T && e.x < 59 * T)], ['klokka', (s, p) => s.bed === 'b4' && echoes(s).some(e => e.m.who === p.id && e.x > 92 * T)], ['nøkkelen', (s, p) => p.hasKey]].map(([what, test]) => [`bytte: den som har ${what}, går`, () => {
      let gone = ''; const q = bots(3, 1, { each: s => { const p = !gone && s.players.length > 1 && s.players.find(p => test(s, p)); if (p) { gone = p.id; removePlayer(s, p.id); } } }); ok(gone, what + ' skjedde aldri'); return `${(q.ticks / 60).toFixed(0)} s`;
  }])),
  ...Object.fromEntries([['planken', p => cx(p) > 75 && cx(p) < 81 && p.sup], ['knappen', p => Math.abs(cx(p) - 38) < 0.8 && p.sup], ['nøkkelen', p => p.hasKey]].map(([what, test]) => [`søvn: den som har ${what}, sovner`, () => {
      let id = '', q = null; q = bots(3, 2, { each: (s, M, inp) => { const p = !id && s.players.find(p => !p.done && test(p)); if (p) id = p.id; if (id) { delete inp[id]; } } }); ok(id, what + ' skjedde aldri'); const p = q.state.players.find(p => p.id === id); ok(p.done, 'også den som sov, er inne'); return `${(q.ticks / 60).toFixed(0)} s`;
  }])),
  ...Object.fromEntries([0, 1, 2, 3, 4, 5].map(b => [`søvn b${b}: alle unntatt én`, () => { let on = false; const q = bots(4, 1, { each: (s, M, inp) => { on ||= s.bed === 'b' + b && s.tick > 60; if (on) for (const id in inp) if (id !== 'p2') delete inp[id]; if (on) for (const p of s.players) if (p.id !== 'p2' && !p.done && p.nap < 400 && p.nap > 60) p.nap = 400; } }); return `${(q.ticks / 60).toFixed(0)} s`; }])),
  'søvn: alle sover i et minutt, i begynnelsen og rett før døra, og våkner igjen'() {
    const s = make(3); run(s, 400); const c = s.clock; run(s, 3600); eq(s.clock, c, 'alt står'); eq(s.status, 'playing', 'ikke vunnet'); s.bed = 'b5'; obj(s, 'dor').m.open = 1; s.door.open = true; s.key = null; s.players.forEach((p, i) => { at(p, 151 + i); p.nap = 0; }); run(s, 250, i => taps(s, i)); s.players.forEach((p, i) => { if (!p.done) at(p, 161.8 - i * 0.95); p.nap = 0; }); run(s, 370); const c2 = s.clock, done = s.players.filter(p => p.done).length; eq(done, 0, 'ingen gikk inn'); run(s, 3600); eq(s.status, 'playing', 'ikke vunnet i søvne'); ok(s.clock === c2, 'og klokka sto'); run(s, 200, () => Object.fromEntries(s.players.map(p => [p.id, RIGHT]))); eq(s.status, 'won', 'våknet, og gikk inn');
  },
  'søvn: alle dør i samme tikk, i hvert rom'() { for (const b of [0, 1, 2, 3, 4, 5]) { const s = make(10); s.bed = 'b' + b; run(s, 30, i => taps(s, i)); s.players.forEach(p => s.mod.die(s, p, 'h_bad')); run(s, 200, i => taps(s, i)); eq(s.status, 'playing', 'b' + b); ok(s.players.every(present), 'alle våknet'); eq(echoes(s).length, 10, 'ti repriser'); } },
  'måfå: tolv minutter, og alle har en vei videre etterpå'() {
    const s = createState(N, mk(5), { seed: 9 }), r = rng(77), K = {}; for (let t = 0; t < 12 * 3600 && s.status !== 'won'; t++) {
      for (const p of s.players) { const q = K[p.id] ||= {}; if (r() < 0.03) { const v = r(); q.left = v < 0.3; q.right = v > 0.42; } q.jump = (t + p.seat * 11) % 50 < 12 && r() < 0.95; } step(s, K);
      for (const p of s.players) { ok(Number.isFinite(p.x + p.y), 'en spiller er ingen steder'); ok(!(present(p) && !p.soft && !p.carry && s.walls.some(o => hit(p, o))), `tikk ${s.tick}: ${p.id} er inni en vegg (${cx(p).toFixed(1)}, ${(p.y / T).toFixed(1)})`); } }
    if (s.status === 'won') return 'de vant på måfå, ' + (s.tick / 60).toFixed(0) + ' s';
    const from = s.bed, M = {}; let t = 0; const known = new Set(s.objects.filter(o => o.f).map(o => o.id)), B = s.players.map(p => createBot(p.id, r)); for (; t < 5 * 3600 && s.status !== 'won'; t++) { const G = think(s, M), inp = {}; for (const b of B) { const g = G[b.id], p = s.players.find(p => p.id === b.id); inp[b.id] = p.done || !present(p) || p.ride || p.carry ? {} : g?.keys || b.decide(Object.assign(s, { remains: s.remains || [] }), g || null, known); } step(s, inp); } eq(s.status, 'won', `robotene tok over ved ${from}, og kom ikke fram (${s.bed}; ${where(s)})`); return `kom til ${from} på måfå, og så hjem på ${(t / 60).toFixed(0)} s`;
  },
  // ---------- verten og premiene ----------
  'vert: ny lasting midt i brettet gir samme frø, fra begynnelsen, uten hintet'() {
    let saved = null; const rooms = [], start = from => { const h = createHost({ name: 'A', char: 1 }, { onRoom: r => rooms.push(r), onNote() {}, onSave: v => { saved = JSON.parse(JSON.stringify(v)); }, saved: from }); h.attach({ broadcast() {}, send() {}, save: () => ({}), close() {} }); return h; };
    const h = start(null); h.start(N); eq(rooms.at(-1).tip, true, 'hintet vises én gang'); let now = 1000; for (let i = 0; i < 300; i++) h.frame(now += 1000 / 60); h.state.bed = 'b3'; h.state.mod.die(h.state, h.state.players[0], 'h_bad'); h.state.pend.push(...h.state.events.splice(0)); for (let i = 0; i < 60; i++) h.frame(now += 1000 / 60);
    const k = start(saved); k.start(null); eq(k.state.level, N, 'samme brett'); eq(k.state.seed, h.state.seed, 'samme frø'); eq(k.state.bed, 'b0', 'fra begynnelsen'); eq(rooms.at(-1).tip, false, 'ikke hintet igjen');
  },
  'premier: den første tittelen deles bare ut én gang, og den som ville fått en brukt mild en, får sin neste årsak'() {
    const t = hotelTitles([{ id: 'a', by4: { h_vifte: 3, h_bad: 2 } }, { id: 'b', by4: { h_vifte: 3 } }, { id: 'c', by4: { h_vifte: 3, h_bad: 1 } }, { id: 'd', by4: { h_vifte: 2, h_press: 1 } }, { id: 'e', by4: { h_vifte: 2, h_gulv: 1 } }, { id: 'f', by4: {} }]), all = [...t.values()];
    eq(t.get('b'), 'Gikk helt i taket', 'likt antall: størst del av nettene'); eq(all.filter(v => v === 'Gikk helt i taket').length, 1, 'bare én'); eq(new Set(all).size, 6, 'seks ulike: ' + all.join('|'));
    // Blir en mild tittel gitt to ganger, er det bare fordi alt det en av dem døde av, alt er delt ut
    const T4 = id => hotelTitles([{ id: 'x', by4: { [id]: 1 } }]).get('x'), r = rng(3);
    for (let k = 0; k < 300; k++) { const ps = Array.from({ length: 10 }, (_, i) => ({ id: 'p' + i, by4: Object.fromEntries(IDS4.map(id => [id, Math.floor(r() * 4)])) })), got = hotelTitles(ps), list = [...got.values()]; for (const p of ps) if (list.filter(v => v === got.get(p.id)).length > 1) ok(!IDS4.some(id => got.get(p.id) === T4(id)) && ps.some(q => got.get(q.id) === got.get(p.id) && IDS4.every(id => !q.by4[id] || list.includes(T4(id)))), JSON.stringify([...got])); }
  },
  'premier: hver årsak har sin tittel, og nummer to og tre sine'() {
    const T4 = { h_lysekrone: 'Lysekronas favoritt', h_strykejern: 'Nystrøket og klar', h_vifte: 'Gikk helt i taket', h_teppe: 'Fast inventar', h_press: 'Brettet og lagt sammen', h_bad: 'Badet med klærne på', h_stovsuger: 'Støvsugerens beste venn', h_spyling: 'Klarte ikke å stå stille', h_gulv: 'Tok feil venn', h_klem: 'Husets hjerte' };
    eq(Object.keys(T4).sort().join(), [...IDS4].sort().join(), 'de ti'); for (const id of IDS4) { const t = hotelTitles([{ id: 'a', by4: { [id]: 9 } }, { id: 'b', by4: { [id]: 4 } }, { id: 'c', by4: { [id]: 2 } }, { id: 'd', by4: { [id]: 1 } }, { id: 'e' }]); eq([...'abcde'].map(k => t.get(k)).join('|'), [T4[id], 'Kjenner alle putene', 'Sov seg gjennom det hele', 'Sov seg gjennom det hele', 'Våken hele natta'].join('|'), id); }
    const seen = new Set(), s = make(1); for (const o of LEVELS[N].build(10).objects) if (o.cause) seen.add(o.cause); for (const o of s.objects) if (o.f?.cause) seen.add(o.f.cause); ok(['h_lysekrone', 'h_strykejern', 'h_vifte', 'h_press', 'h_teppe', 'h_klem'].every(c => seen.has(c)), 'årsakene på dette brettet: ' + [...seen]);
  },
};

let bad = 0; const want = process.argv[2];
for (const [name, f] of Object.entries(tests)) {
  if (only) { console.log(name); continue; }
  if (want && !name.includes(want)) continue;
  const t = performance.now(); let text = '', fine = true;
  try { text = await f() || ''; } catch (e) { fine = false; text = e instanceof Fail ? e.message : e.stack; bad++; }
  console.log(`${fine ? 'ok  ' : 'FEIL'} ${name}  (${((performance.now() - t) / 1000).toFixed(1)} s) ${text}`);
}
console.log(bad ? `${bad} feil` : 'alt i orden'); void snapshot;
process.exit(bad ? 1 : 0);
