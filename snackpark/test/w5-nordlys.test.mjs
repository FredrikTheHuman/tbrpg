// Brett 23, «Nordlys». Først det alle brett må klare, og så gapet, bukkehoppet, stjernebildene, buene og himmelen.
//   node snackpark/test/w5-nordlys.test.mjs [ord]
import { prover, kjor, assert, where, sek } from './w5-prover.mjs';
import { play5, mk, live, HUMAN } from './bots5.mjs';
import { createState, step, addPlayer, removePlayer, snapshot } from '../js/sim.js';
import { present, awake } from '../js/folk.js';
import { LEVELS } from '../js/levels.js';
import { place } from '../js/sky.js';
import brain from './brains/nordlys.mjs';

const L = 22, T = 40, obj = (s, id) => s.objects.find(o => o.id === id), zz = s => obj(s, 'zz').m, rest = s => +s.bed.slice(1), X = p => (p.x + p.w / 2) / T, Y = p => (p.y + p.h) / T;
const run = (s, n, keys = {}, f) => { for (let i = 0; i < n; i++) { step(s, typeof keys === 'function' ? keys(i) : keys); if (f && f(i)) return i; } return n; };
const alive = s => i => Object.fromEntries(s.players.map(p => [p.id, { left: i % 240 === 0 }]));       // de rører på seg innimellom, så ingen sovner
const put = (p, x, y) => Object.assign(p, { x: Math.round(x * T - p.w / 2), y: Math.round(y * T) - p.h, vx: 0, vy: 0, rx: 0, ry: 0, sup: null, sx: x * T - 18, sy: y * T - p.h, nx: x * T - 18, ny: y * T - p.h, j: p.j + 1 });
// Alle på hvileplass nummer i, og alt før den er gjort
const from = (n, i, pic = 0, more = {}) => { const s = createState(L, mk(n), { seed: 5, ...more }); run(s, 3); const R = s.objects.filter(o => o.type === 'hvile'); for (let k = 5; k < 6 + pic; k++) { R[k].off = false; const c = obj(s, 'k' + (k - 5)); if (k > 5 && c) c.off = false; } Object.assign(zz(s), { i: pic, at: -1, t: 0 }); s.bed = 'r' + i; for (const p of s.players) { const q = place(R[i], p); put(p, (q.x + 18) / T, R[i].y / T); p.rest = i; } run(s, 40, alive(s)); return s; };
const jump = (s, p, x, y) => { put(p, x, y); run(s, 3, alive(s)); run(s, 30, i => ({ ...alive(s)(i), [p.id]: { jump: true } })); run(s, 40, alive(s)); };
const stars = (s, i) => s.objects.filter(o => o.type === 'stjerne' && o.q.bilde === i && !o.off);
// Slik gjør folk det: hver sin stjerne, den laveste først. Den som skal høyere, begynner på et bånd som alt henger der
const solve = (s, i, floor, cx) => { const col = {}; stars(s, i).forEach((o, k) => { const x = (o.x + 14) / T, h = floor - (o.y + 14) / T, key = Object.keys(col).find(c => Math.abs(c - x) < 1.5) ?? x, base = h < 3 ? floor : floor - (h < 5 ? 2.2 : 4.4); col[key] = 1; jump(s, s.players[k % s.players.length], x, base); }); void cx; };

const steps = { gapet: s => s.tick > 200, klatringen: s => rest(s) === 2, stjernene: s => zz(s).i === 1, buene: s => rest(s) === 8, himmelen: s => rest(s) === 10 };
const holder = s => s.players.find(p => present(p) && awake(s, p) && s.objects.some(o => o.type === 'band' && o.st === 2 && +o.id.slice(1) >> 1 === p.seat && s.players.some(q => q !== p && o.steps.includes(q.sup))))?.id;

kjor({
  ...prover(23, brain, { steps, holder, seeds: [1, 2, 3, 4, 5, 6], minst: 90 * 60, lift: 1 / 3, slow: 2700 }),

  'skya som henter er av: stigene, broene og skya i gapet er nok for alle'() { const r = []; for (const [n, solo] of [[1], [2, true], [2], [3], [5], [10]]) for (const seed of [1, 2, 3]) { const q = play5(L, { brain, n, solo, seed, hent: false, max: 9 * 3600 }); assert(q.won, `n=${n}${solo ? ' alene' : ''} frø ${seed}: ${where(q.state)}`); assert.equal(q.hents + q.carried, 0); r.push(sek(q.ticks)); } return r.join(' '); },
  'fra en gjest med 150 ms: gapet, klatringen, bildene og døra'() { const r = []; for (const [n, solo] of [[1], [2, true], [2], [3], [10]]) { const q = play5(L, { brain, n, solo, seed: 8, human: { ...HUMAN, lag: 15, react: 15 }, max: 10 * 3600 }); assert(q.won, `n=${n}: ${where(q.state)}`); r.push(sek(q.ticks)); } return r.join(' '); },
  'gapet: ingen kommer over på ett hopp, men alle kommer over på hoppet til en venn'() {
    for (const [n, w] of [[1, 5.5], [2, 6.5], [10, 6.5]]) assert.equal((LEVELS[L].build(n).solids[1].x - 12 * T) / T, w);
    const s = createState(L, mk(2)); const [a, b] = s.players; put(a, 9, 57); run(s, 20, alive(s)); run(s, 200, i => ({ p0: { right: true, jump: X(a) > 11.5 && Y(a) < 57.1 || a.vy < 0 }, p1: { left: i % 200 === 0 } }), () => a.away > 0); assert(a.away > 0, 'falt'); run(s, 60, i => ({ p0: {}, p1: { left: i === 0 } })); assert(X(a) < 12, 'tilbake på kanten'); assert(s.objects.some(o => o.type === 'band' && o.st === 2), 'hoppet henger der'); void b;
  },
  'gapet: ti sekunder etter at den første er over, kommer det en liten sky, så den siste klarer det med ett tastetrykk om gangen'() {
    const s = createState(L, mk(2)); s.hent = false; const [a, b] = s.players; put(a, 24, 57); run(s, 580, alive(s)); assert(obj(s, 'k0').off); run(s, 120, alive(s)); assert(!obj(s, 'k0').off); put(b, 10, 57);
    const k = obj(s, 'k0'), n = run(s, 400, i => ({ p0: { left: i % 200 === 0 }, p1: { right: true, jump: b.ground && [480, k.x + k.w].some(e => Math.abs(b.x + b.w - e) < 26) || b.vy < 0 } }), () => X(b) > 20); assert(n < 400, 'over');
  },
  'klatringen: fire ruter er for høyt for ett hopp, og stigen kommer med en gang en er oppe'() { const s = from(3, 1); s.hent = false; const p = s.players[0]; jump(s, p, 30, 57); assert.equal(obj(s, 'r2').st, 0); put(p, 30, 53); run(s, 90, alive(s)); assert.equal(obj(s, 't2').st, 3); },
  'antallet stjerner følger planen, og er aldri større enn antallet våkne'() {
    const rows = { 1: [1, 2, 2], alene: [2, 2, 2], 2: [2, 2, 2], 3: [2, 3, 3], 4: [3, 3, 4], 5: [3, 4, 5], 6: [3, 4, 5], 7: [4, 5, 6], 10: [4, 5, 6] };
    for (const [k, w] of Object.entries(rows)) for (let i = 0; i < 3; i++) { const s = from(k === 'alene' ? 2 : +k, 5 + i, i, { solo: k === 'alene' }); assert.equal(stars(s, i).length, w[i], `n=${k} bilde ${i}`); assert.equal(stars(s, (i + 1) % 3).length, 0, 'bare ett om gangen'); }
  },
  'hvert bilde går når alle står stille etterpå: ett hopp til hver stjerne'() {
    for (const n of [2, 3, 4, 5, 7, 10]) for (let i = 0; i < 3; i++) { const s = from(n, 5 + i, i); s.hent = false; const floor = [41, 40, 39][i], want = stars(s, i).length; solve(s, i, floor); run(s, 60, alive(s)); assert.equal(zz(s).i, i + 1, `n=${n} bilde ${i}: ${stars(s, i).map(o => o.id + ':' + o.st).join(' ')} av ${want}`); }
  },
  'en stjerne sovner igjen når den som holdt den, hopper'() { const s = from(3, 5); const o = stars(s, 0)[0], p = s.players[0]; jump(s, p, (o.x + 14) / T, 41); assert.equal(o.st, 2); jump(s, p, 34, 41); assert.equal(obj(s, 'z00').st, 0); },
  'går det lang tid, slukner en stjerne som sover, men aldri under halvparten. Går noen, trengs det færre med en gang'() {
    const s = from(5, 6, 1); assert.equal(stars(s, 1).length, 4); run(s, 2500, alive(s)); assert.equal(stars(s, 1).length, 3); run(s, 6000, alive(s)); assert.equal(stars(s, 1).length, 2);
    const q = from(5, 7, 2); assert.equal(stars(q, 2).length, 5); removePlayer(q, 'p4'); removePlayer(q, 'p3'); removePlayer(q, 'p2'); run(q, 10, alive(q)); assert.equal(stars(q, 2).length, 2); addPlayer(q, { id: 'ny', name: 'Ny', char: 2 }); run(q, 100, alive(q)); assert.equal(stars(q, 2).length, 2, 'det blir ikke vanskeligere midt i');
  },
  'slukner den første stjerna fordi det går lenge, blir bildet likevel ferdig'() { const s = from(4, 6, 1), o = stars(s, 1); assert.equal(o.length, 3); o[0].off = true; o[1].st = o[2].st = 3; run(s, 60, alive(s)); assert.equal(zz(s).i, 2); },
  'den ene vil ikke hjelpe: etter førti sekunder bærer ditt eget bånd deg, og det kommer skyer imellom. Neste gang går det fortere'() {
    const s = from(2, 1), p = s.players[0]; s.hent = false; const loaf = i => ({ left: i % 240 < 60, right: i % 240 >= 120 && i % 240 < 180 }); let on = 0, was = s.clock; run(s, 2600, i => ({ p0: { left: i % 200 === 0 }, p1: loaf(i) }), () => { on = s.clock; return s.help; }); assert(on - was > 2000 && on - was < 2450, `${on - was}`); assert.equal(snapshot(s).w.eget, 1);
    put(p, 33, 57); const n = run(s, 900, i => ({ p0: { jump: p.ground ? i % 2 === 0 : p.vy < 0 }, p1: {} }), () => rest(s) === 2); assert(n < 600, `opp alene på ${sek(n)}`); run(s, 30, alive(s)); assert(!s.help, 'og så hjelper de hverandre igjen'); const again = s.clock; run(s, 2600, i => ({ p0: { left: i % 200 === 0 }, p1: loaf(i) }), () => s.help); assert(s.clock - again < 1900);
  },
  'går noen fort forbi en sky uten å stå der, får de andre stigen likevel'() {
    const s = from(2, 1); s.hent = false; put(s.players[1], 33, 49); run(s, 70, alive(s)); const st = id => s.objects.find(o => o.id === id).st; assert.equal(st('r3'), 3); assert.equal(st('r2'), 3); assert(st('t2') && st('t3'), 'begge stigene ruller');
  },
  'buene: den som blir kastet, lager en regnbue som når bakken, også gjennom gamle bånd, og en venn går opp til neste sky'() {
    for (const [i, r, floor, dir] of [[0, 7, 39, 1], [1, 8, 31, -1]]) {
      const s = from(3, r, 3); obj(s, 'pad0').off = false; s.hent = false; const [a, b, c] = s.players, pad = obj(s, 'pad' + i), px = (pad.x + pad.w / 2) / T; jump(s, c, px + dir * 6, floor); put(c, px + dir * 10, floor); put(b, px - dir * 6, floor); put(a, px, floor - 0.6); run(s, 100, alive(s)); const o = s.objects.find(q => q.type === 'band' && q.st === 2 && q.steps.length > 8); assert(o, 'en lang bue'); const ys = o.steps.map(q => q.y / T); assert(Math.min(...ys) < floor - 5.9 && Math.min(...ys) > floor - 7, `toppen ${(floor - Math.min(...ys)).toFixed(2)}`); assert(ys.at(-1) > floor - 2.1, `foten ${(floor - ys.at(-1)).toFixed(2)}`); assert(ys.at(0) > floor - 2.2, 'den andre foten'); for (let k = 1; k < o.steps.length; k++) assert(Math.abs(ys[k] - ys[k - 1]) < 2 && Math.abs(o.steps[k].x - o.steps[k - 1].x) < 2 * T, 'ingen store hull');
    }
  },
  'himmelen: én hopper gjennom den store stjerna, alle hoppene kommer tilbake, og fire sekunder etter står døra der med en stige ned'() {
    for (const n of [1, 3, 10]) { const s = from(n, 11, 3); const p = s.players[0]; for (const q of s.players.slice(1)) put(q, 65 + q.seat * 0.4, 15); jump(s, p, 66, 15); let sky = null, at = 0, open = 0, low = 99; const f = i => { if (!open) low = Math.min(low, obj(s, 'zz').y / T); for (const e of s.events) if (e.type === 'himmel') { sky = e; at = s.tick; } if (!open && s.door.open) open = s.tick; }; put(p, 69, 15); run(s, 3, alive(s)); run(s, 30, i => ({ ...alive(s)(i), p0: { jump: true } }), f); assert(s.door.hidden, 'ingen dør ennå'); run(s, 320, alive(s), f); assert(sky && sky.hopp.length % 3 === 0 && sky.hopp.length <= 90 && sky.hopp.length > 0); assert(Math.abs(open - at - 240) < 3, 'fire sekunder'); assert(!s.door.hidden); assert.equal(obj(s, 't12').st, 3); assert(low > 10, `mens hoppene kommer tilbake, er stjerna der alle ser den: ${low.toFixed(1)}`); run(s, 60, alive(s)); assert(obj(s, 'zz').y / T < 9, 'stjerna har steget'); }
  },
  'den som faller fra stjernebildene eller høyere, er tilbake med en gang, og går den ned stigen selv, får den være i fred'() {
    const s = from(2, 6, 1), p = s.players[0]; put(p, 50, 40); run(s, 30, alive(s)); Object.assign(p, { x: 60 * T, y: 40 * T }); run(s, 60, alive(s), () => p.away > 0); assert(p.away > 0, 'poff'); run(s, 60, alive(s)); assert(Y(p) < 40.1 && X(p) > 42, 'tilbake');
    const q = from(2, 8, 3), a = q.players[0]; q.hent = false; put(a, 94, 39); run(q, 60, alive(q)); let poffs = 0; run(q, 200, i => ({ p0: { jump: i % 40 < 10 }, p1: { left: i % 200 === 0 } }), () => { poffs += q.events.filter(e => e.type === 'poff').length; }); assert.equal(poffs, 0);
  },
  'å legge fra seg telefonen er ingen snarvei: eget bånd bærer først når den andre har sovet i tjue sekunder, uten skyer imellom, og ikke mer når den våkner'() {
    const s = from(2, 1); run(s, 400, i => ({ p0: { left: i % 200 === 0 } })); assert(!awake(s, s.players[1])); assert.equal(snapshot(s).w.eget, 0); assert(obj(s, 'x1').off);
    run(s, 1300, i => ({ p0: { left: i % 200 === 0 } })); assert.equal(snapshot(s).w.eget, 1); assert(obj(s, 'x1').off); run(s, 5, { p1: { left: true } }); assert.equal(snapshot(s).w.eget, 0);
    const q = from(2, 6, 1); run(q, 1000, i => ({ p0: { left: i % 200 === 0 } })); assert.equal(stars(q, 1).length, 2, 'og bildet blir ikke mindre av at den ene sovner'); const g = from(2, 1); removePlayer(g, 'p1'); run(g, 5, alive(g)); assert.equal(snapshot(g).w.eget, 1, 'går den, bærer det med en gang');
  },
  'den som holder båndet sitt stille mens en venn klatrer, eller holder en stjerne, sovner ikke'() {
    const s = from(2, 1); s.hent = false; const [a, b] = s.players; put(b, 33, 57); jump(s, a, 29, 57); run(s, 900, i => ({ p1: { left: i % 200 === 0, right: i % 200 === 100 } })); assert(awake(s, a), 'venn i nærheten'); run(s, 600, i => ({ p1: { left: i % 200 === 0, right: i % 200 === 100 } })); assert(!awake(s, a), 'men ikke for alltid');
    const q = from(3, 5), o = stars(q, 0)[0]; jump(q, q.players[0], (o.x + 14) / T, 41); assert.equal(o.st, 2); run(q, 2200, i => ({ p1: { left: i % 200 === 0 }, p2: { left: i % 200 === 0 } })); assert(awake(q, q.players[0]), 'en stjerne: et helt minutt');
  },
  'skyene imellom blir aldri borte under noen'() {
    const s = from(2, 1), p = s.players[0], x = obj(s, 'x1'); s.hent = false; s.help = true; run(s, 2500, alive(s), () => !x.off); assert(!x.off); put(p, 29.5, x.y / T); run(s, 8, alive(s)); assert(p.sup === x, 'står på den'); s.best.at = s.clock; s.help = false; run(s, 30, alive(s)); assert(!x.off); put(p, 24, 57); run(s, 30, alive(s)); assert(x.off);
  },
  'alene: tre eller fire små bilder etter hverandre på hvert sted, alle går med to bånd, og ett bånd er ikke nok til de siste'() {
    const r = []; let most = 0; const q = play5(L, { brain, n: 1, seed: 3, each(s) { const m = zz(s); if (m.i < 3 && m.at >= 0) { const k = m.i + '.' + m.r; if (!r.includes(k)) r.push(k); most = Math.max(most, s.clock - m.at); } } }); assert(q.won); assert.equal(r.join(' '), '0.0 0.1 0.2 1.0 1.1 1.2 1.3 2.0 2.1 2.2 2.3'); assert(most < 2300, 'ingen av dem trenger hjelpen'); return sek(q.ticks);
  },
  'framgangen vokser alltid, og visningene dekker alt'() { const D = LEVELS[L].demos; for (let v = 0; v < 60; v++) assert(D.some(d => v >= d.from && v <= d.to), `ingen visning for ${v}`); let was = -1; const q = play5(L, { brain, n: 4, seed: 2, each: s => { assert(s.best.v >= was && s.best.v < 60); was = s.best.v; } }); assert(q.won); assert(was >= 57); },
  'ti stykker: største bilde over nettet når alle er på buene'() { let max = 0; const q = play5(L, { brain, n: 10, seed: 9, net: true }); max = q.net.max; assert(q.won); assert(max <= 1150, `${max}`); return `${q.net.avg}/${max}, og ${JSON.stringify(snapshot(q.state)).length} i alt`; },
});
void live;
