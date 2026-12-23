// Brett 18, «Bak deg!». Først det alle brett må klare, og så at ingen felle røper seg for den den er skjult for.
//   node snackpark/test/w4-bakdeg.test.mjs [ord]
import { lerret, logg, fast } from './lerret.mjs';
import { prover, kjor, assert, where } from './w4-prover.mjs';
import { play4, mk, live } from './bots4.mjs';
import { createState, step, addPlayer, removePlayer, snapshot } from '../js/sim.js';
import { LEVELS } from '../js/levels.js';
import { hidden, seer, look } from '../js/hotel-art.js';
import { createHotelEars } from '../js/audio4.js';
import { share } from '../js/hotel/felle.js';
import { awake } from '../js/folk.js';
import { createRenderer } from '../js/render.js';
import brain, { stum, lurt } from './brains/bakdeg.mjs';

const L = 17, T = 40, obj = (s, id) => s.objects.find(o => o.id === id), traps = s => s.objects.filter(o => o.type === 'trap' && !o.off), P = (s, i) => s.players.find(p => p.id === 'p' + i);
const put = (s, p, x, y) => Object.assign(p, { x: Math.round(x * T - 18), y: Math.round(y * T - 40), vx: 0, vy: 0, sup: null, soap: '', away: 0, then: '', safe: 0, soft: false });
const run = (s, n, k = {}, f) => { for (let i = 0; i < n; i++) { step(s, typeof k === 'function' ? k(i) : k); if (f) f(s, i); } }, R = { right: true }, left = { left: true }, keep = s => i => (i % 60 ? {} : Object.fromEntries(s.players.map(p => [p.id, left])));
const mine = (s, p, o) => o.g < 0 || o.g === p.g;

// Et spill til å se på: hver seng, med noen som går i fellene
function scenes(n, seed) {
  const s = createState(L, mk(n), { seed }), out = [], spots = [[9, 10], [38.6, 9], [48.8, 9], [66, 10], [84.7, 9], [100.6, 9], [110.7, 9], [125, 9]];
  for (const [k, [x, y]] of spots.entries()) {
    s.players.forEach((p, i) => put(s, p, x - 0.4 + (i % 3) * 0.95, y - Math.floor(i / 3)));
    run(s, 100, i => Object.fromEntries(s.players.map((p, j) => [p.id, { right: (i + j * 7) % 40 < 30, jump: (i + j * 11 + k) % 34 < 8 }])), (s, i) => { if (i % 20 === 5) out.push(JSON.stringify({ ...snapshot(s), simTick: s.tick })); });
  }
  return out;
}
const draw = (views, me, change) => {
  const C = document.createElement('canvas'); fast(3); logg.start(); const r = createRenderer(C);
  views.forEach((t, i) => { const v = JSON.parse(t), eye = seer(v, me); for (const o of v.objects) if (o.type === 'trap' && hidden(o, eye) && o.st !== 3) change(o, v); r.draw(v, { t: i / 6, meId: me, bottomInset: 52 }); });
  return logg.slutt();
};

kjor({
  ...prover(18, brain),
  'uten et ord: den som aldri får høre noe, kommer fram med høyst 25 netter'() {
    const out = [];
    for (const n of [1, 2, 3, 5, 10, 'alene']) for (const seed of [3, 4]) { const q = play4(L, { brain: stum, n: n === 'alene' ? 2 : n, solo: n === 'alene', seed, max: 6 * 3600 }), most = Math.max(...Object.values(q.per)); assert(q.won, `n=${n} frø ${seed}: ${where(q.state)}`); assert(most <= 25, `n=${n}: ${most} netter`); assert.equal(q.carried, 0); out.push(`${n}: ${(q.ticks / 60).toFixed(0)} s ${most}`); }
    return out.join(' · ');
  },
  'lurt halvparten av gangene: kommer fram likevel'() { const out = []; for (const n of [2, 3, 10]) for (const seed of [1, 2]) { const q = play4(L, { brain: lurt, n, seed, max: 6 * 3600 }), most = Math.max(...Object.values(q.per)); assert(q.won, `n=${n} frø ${seed}: ${where(q.state)}`); assert(most <= 25, `${most} netter`); out.push(`${n}: ${most}`); } return out.join(' · '); },
  'med 220 ms etterslep kommer alle fram'() { for (const n of [2, 5]) { const q = play4(L, { brain, n, seed: 3, human: { lag: 14, react: 12, noise: 3, look: 700, budget: 260 }, max: 6 * 3600 }); assert(q.won, `n=${n}: ${where(q.state)}`); } },

  // ---------- hemmeligheten ----------
  'bildet: en skjult felle tegnes nøyaktig som om den ikke fantes, for alle ti plassene'() {
    let seen = 0, n0 = 0;
    for (const [n, seed] of [[2, 1], [3, 5], [4, 2], [10, 4]]) {
      const views = scenes(n, seed), v0 = JSON.parse(views[0]);
      for (const p of v0.players) {
        const eye = seer(v0, p.id); n0 += v0.objects.filter(o => o.type === 'trap' && !o.off && hidden(o, eye)).length;
        draw(views, p.id, () => {});                                          // noen bilder lages bare første gang
        const a = draw(views, p.id, () => {}), b = draw(views, p.id, o => { o.off = 1; }); seen += a.length; if (a !== b && process.env.DIFF) { const A = a.split('\n'), B = b.split('\n'), i = A.findIndex((l, i) => l !== B[i]); console.log(A.slice(i - 12, i + 4).join('\n'), '\n-----\n', B.slice(i - 2, i + 4).join('\n')); }
        assert(a === b, `${n} spillere, ${p.id}: bildet blir et annet når fella ikke finnes`);
        assert(a === draw(views, p.id, (o, v) => { o.st = v.tick % 3; o.go = -1; o.met ^= 1023 & ~(1 << eye.seat); if (o.kind === 'chaser') o.x += 200; else if (o.kind !== 'hole') o.y += o.y > 340 ? -100 : 100; }), `${n} spillere, ${p.id}: bildet røper hva fella gjør`);
      }
    }
    assert(n0 > 100 && seen > 1e6, 'noe er tegnet'); return `${n0} skjulte feller`;
  },
  'bildet: kontrollen virker: en venns felle endrer det'() { const v = scenes(2, 1), a = draw(v, 'p0', () => {}), C = document.createElement('canvas'); fast(3); logg.start(); const r = createRenderer(C); v.forEach((t, i) => { const w = JSON.parse(t), eye = seer(w, 'p0'); for (const o of w.objects) if (o.type === 'trap' && look(o, eye) === 'venn') o.off = 1; r.draw(w, { t: i / 6, meId: 'p0', bottomInset: 52 }); }); assert(a !== logg.slutt()); },
  'hver felle ses av minst én våken venn, og gulvet under er likt for alle'() {
    for (const n of [2, 3, 4, 7, 10]) for (let seed = 1; seed <= 12; seed++) {
      const s = createState(L, mk(n), { seed }), v = snapshot(s); run(s, 2);
      for (const o of v.objects.filter(o => o.type === 'trap' && !o.off)) assert(v.players.some(p => look(o, seer(v, p.id)) === 'venn'), `${o.id} ses ikke av noen`);
      for (const o of traps(s)) if (['hole', 'foam', 'tile'].includes(o.q.kind)) assert(o.lies >= 0, `${o.id} har ikke noe vanlig gulv under seg`);
    }
  },
  'lyden: støvsugeren høres likt hvor den enn er, og ingen hendelse sier hvem fella var til'() {
    const s = createState(L, mk(4), { seed: 1 }), ears = [createHotelEars(), createHotelEars()], heard = [[], []]; s.bed = 'b2'; s.players.forEach((p, i) => put(s, p, 62 + i * 2, 10)); let traps0 = 0;
    run(s, 600, i => Object.fromEntries(s.players.map(p => [p.id, R])), (s, i) => { const v = snapshot(s); heard[0].push(...ears[0](v, i / 60, () => true).out); heard[1].push(...ears[1](v, i / 60, () => false).out.filter(n => n === '4:suge')); for (const e of s.events) if (['felle', 'press'].includes(e.type)) { traps0++; assert.deepEqual(Object.keys(e).sort(), ['type', 'x', 'y']); } });
    assert(heard[1].length > 5, 'den høres langt unna også'); assert.equal(heard[0].filter(n => n === '4:suge').length, heard[1].length); s.bed = 'b0'; put(s, P(s, 0), 12, 10); run(s, 30, keep(s), s => { for (const e of s.events) if (e.type === 'felle') { traps0++; assert.deepEqual(Object.keys(e).sort(), ['type', 'x', 'y']); } }); assert(traps0, 'noe skjedde');
  },
  'demonstrasjonen er den samme uansett hvem som har hvilken felle'() { const d = LEVELS[L].demos.map(q => JSON.stringify(q)); createState(L, mk(4), { seed: 9 }); assert.deepEqual(LEVELS[L].demos.map(q => JSON.stringify(q)), d); },

  // ---------- fellene ----------
  'hull: slipper bare sin egen gruppe, og etterpå ser den det'() {
    const s = createState(L, mk(4), { seed: 1 }), o = obj(s, 'hull1'); assert.equal(o.g, 1); for (let i = 0; i < 4; i++) if (i !== 1) { put(s, P(s, i), 16, 10); run(s, 30, keep(s)); assert(P(s, i).y < 11 * T, `p${i} står`); put(s, P(s, i), 4, 9); }
    put(s, P(s, 1), 16, 10); run(s, 20, keep(s)); assert(P(s, 1).y > 11 * T, 'p1 faller'); const v = snapshot(s), r = v.objects.find(q => q.id === 'hull1'); assert.equal(look(r, seer(v, 'p1')), 'truffet'); assert.equal(look(r, seer(v, 'p0')), 'venn');
  },
  'skum: gjennom den øverste er også gjennom den nederste, men den som kommer nedenfra, merker ingenting'() {
    let up = 0, low = 0;
    for (let seed = 1; seed < 12; seed++) { const s = createState(L, mk(2), { seed }), p = P(s, 0), o = traps(s).find(q => q.id === 'opp1g0'), hi = o.y < 8 * T; put(s, p, 41.3, hi ? 7.5 : 10); run(s, 6, keep(s)); assert(p.soap, 'såpeglatt'); run(s, 90, keep(s)); assert.equal(p.deaths, 1); hi ? up++ : low++;
      if (hi) { run(s, 60, keep(s)); put(s, p, 41.3, 10); run(s, 80, i => ({ p0: { jump: i > 5 && i < 20 }, p1: left })); assert.equal(p.deaths, 1, 'hopper trygt på den nederste'); } }
    assert(up && low, 'begge deler finnes');
  },
  'skummet er delt ut tilfeldig: ingen kan regne seg fram til sitt eget'() { let same = 0; const N = 200; for (let seed = 1; seed <= N; seed++) { const s = createState(L, mk(2), { seed }), y = id => obj(s, id).y; if (y('opp1g0') === y('opp1g1')) same++; } assert(same > N * 0.35 && same < N * 0.65, `like i ${same} av ${N}`); },
  'støvsugeren: fire sekunder fra den puster til den er framme, og én runde for hver'() {
    const s = createState(L, mk(2), { seed: 1 }), p = P(s, 0), o = obj(s, 'sug0'); s.bed = 'b2'; put(s, p, 61.3, 10); put(s, P(s, 1), 57, 9); let puff = 0, hit = 0;
    run(s, 420, i => ({ p0: R, p1: i % 60 ? {} : left }), (s, i) => { if (o.st === 1 && !puff) puff = i; if (p.deaths && !hit) hit = i; }); assert(puff && (!hit || hit - puff >= 240), `fra ${puff} til ${hit}`);
    run(s, 60); put(s, p, 63, 10); let ran = 0; run(s, 500, i => ({ p0: p.x < 76 * T ? R : left }), () => { if (o.st === 2 && ran === 0 && o.m.done & 1) ran = 1; }); return hit ? `${((hit - puff) / 60).toFixed(1)} s` : 'rakk den ikke';
  },
  'støvsugeren: oppe på stanga er man trygg, og stanga slår seg sammen etter to og et halvt sekund'() {
    const s = createState(L, mk(2), { seed: 1 }), p = P(s, 0), o = obj(s, 'sug0'); s.bed = 'b2'; put(s, p, 69.8, 8.5); s.players[0].safe = 0; let under = 0, fell = 0; Object.assign(o.m, { a: 2, d: 63 * T, dir: 1 }); run(s, 160, i => ({ p1: i % 60 ? {} : left }), (s, i) => { if (o.x > p.x - 30 && o.x < p.x + 10) under++; if (!fell && !p.sup) fell = i; }); assert(under, 'den gikk under'); assert.equal(p.deaths, 0); assert(fell > 140, 'stanga holdt i ' + fell);
  },
  'forhenget: et tydelig øyeblikk før det klapper, og bare for den ene gruppa'() {
    let seed = 1; while (new Set(['gard0', 'gard1'].map(id => obj(createState(L, mk(2), { seed }), id).y)).size < 2) seed++; const s = createState(L, mk(2), { seed }), o = obj(s, 'gard0'), y = (o.y + o.h) / T; put(s, P(s, 1), 88.5, y); run(s, 60, keep(s)); assert.equal(P(s, 1).deaths, 0); put(s, P(s, 1), 82, 10); put(s, P(s, 0), 88.5, y); P(s, 0).safe = 0; let at = 0; run(s, 60, keep(s), (s, i) => { if (!at && P(s, 0).deaths) at = i; }); assert(at >= 23 && at < 30, 'etter ' + at);
  },
  'dansegulvet: når halvparten er over, sovner det fra venstre'() {
    const s = createState(L, mk(4), { seed: 1 }); s.bed = 'b4'; s.key.holder = null; put(s, P(s, 0), 128, 10); put(s, P(s, 1), 129.5, 10); put(s, P(s, 2), 97, 9); put(s, P(s, 3), 96, 9); const order = []; run(s, 700, keep(s), s => { for (const o of traps(s)) if (o.st === 3 && !order.includes(o.x)) order.push(o.x); }); assert.equal(order.length, 5); assert.deepEqual(order, [...order].sort((a, b) => a - b));
    const o = traps(s).find(q => q.id === 'dans1g2'); put(s, P(s, 2), 103, o.y / T); run(s, 40, keep(s)); assert.equal(P(s, 2).deaths, 0, 'trygt nå');
  },

  // ---------- gruppene ----------
  'gruppene: den femte og alle etter fyller den minste, og når noen kommer, får ingen et hull under seg'() {
    for (const n of [1, 2, 3]) for (let seed = 1; seed < 6; seed++) {
      const s = createState(L, mk(n), { seed }); run(s, 5); const of = () => new Map(s.players.map(p => [p.id, new Set(traps(s).filter(o => mine(s, p, o)).map(o => o.id))])); let was = of();
      for (let k = n; k < 6; k++) { addPlayer(s, { id: 'p' + k, name: 'x', char: k }); run(s, 3); const now = of(); for (const [id, set] of was) for (const t of now.get(id)) assert(set.has(t), `${id} fikk ${t} da nummer ${k + 1} kom`); was = now; }
      assert.equal(s.groups, 4); const size = [0, 1, 2, 3].map(g => s.players.filter(p => p.g === g).length); assert(Math.max(...size) <= 2 && Math.min(...size) >= 1, 'grupper ' + size);
    }
    for (let nr = 0; nr < 8; nr++) for (let G = 1; G < 4; G++) assert(share(nr, G + 1) === share(nr, G) || share(nr, G + 1) === G, 'går bare til den nye');
  },
  'sover alle i en gruppe, er fellene deres av, og går den eneste som kunne si fra, kommer fjærene'() {
    const s = createState(L, mk(2), { seed: 1 }); run(s, 400, i => ({ p0: i % 60 ? {} : left })); assert(!awake(s, P(s, 1))); put(s, P(s, 1), 16, 10); run(s, 40, i => ({ p0: i % 30 ? {} : left })); assert(P(s, 1).y < 10 * T, 'står trygt'); const v = snapshot(s), o = v.objects.find(q => q.id === 'hull0'); assert.equal(look(o, seer(v, 'p0')), 'fjaer');
    const t = createState(L, mk(2), { seed: 1 }); run(t, 5); removePlayer(t, 'p1'); run(t, 5); const w = snapshot(t); assert.equal(look(w.objects.find(q => q.id === 'hull0'), seer(w, 'p0')), 'fjaer');
  },

  // ---------- den siste spøken ----------
  'spøken: én ser ikke døra, sovner ikke, og ser den når de andre har stått inne i åtte sekunder'() {
    for (const n of [2, 3, 10]) { const s = createState(L, mk(n), { seed: 7 }); s.bed = 'b4'; s.key.holder = 'p0'; P(s, 0).hasKey = true; run(s, 3); const w = () => s.mod.top(s).w; const b = w().blind; assert(b > 0, 'en av de andre'); const who = s.players.find(p => p.seat === b);
      s.players.forEach((p, i) => put(s, p, p === who ? 128 : 131.7 - (i % 3) * 0.95, 10 - (p === who ? 0 : Math.floor(i / 3)))); let t = 0, all = 0; for (; w().blind >= 0 && t < 1500; t++) { step(s, Object.fromEntries(s.players.filter(p => !p.done && p !== who).map(p => [p.id, { right: p.x < 131.5 * T, left: p.x > 131.9 * T, jump: t % 40 < 10 }]))); if (!all && s.players.every(p => p.done || p === who)) all = t; }
      assert(all, 'de andre er inne'); assert(t - all >= 470 && t - all <= 490, `${n}: ${t - all} tikk etter`); run(s, 300); assert(!who.done && who.away === 0, 'får gå inn selv'); run(s, 400, { [who.id]: R }, s => { if (who.x > 131.4 * T) who.vx = 0; }); assert(who.done || s.status === 'won', 'og kom inn'); }
  },
  'spøken: ikke når man er én, ikke alene med to, og døra virker om den ene finner den'() {
    for (const [n, solo] of [[1, false], [2, true]]) { const s = createState(L, mk(n), { seed: 7, solo }); s.bed = 'b4'; s.key.holder = 'p0'; P(s, 0).hasKey = true; run(s, 30, { p0: R }); assert.equal(s.mod.top(s).w.blind, -1); }
    const s = createState(L, mk(2), { seed: 7 }); s.bed = 'b4'; s.key.holder = 'p0'; P(s, 0).hasKey = true; run(s, 3); put(s, P(s, 0), 131.7, 10); run(s, 5, { p0: left }); put(s, P(s, 1), 131.7, 10); run(s, 5, { p1: left }); assert(P(s, 1).done); assert.equal(s.mod.top(s).w.blind, -1);
  },
  'for mye å bære? tikket koster lite, også med ti'() { const s = createState(L, mk(10), { seed: 1 }); const t = performance.now(); run(s, 3000, i => Object.fromEntries(s.players.map((p, j) => [p.id, { right: (i + j * 9) % 100 < 80, jump: (i + j * 7) % 50 < 9 }]))); const us = (performance.now() - t) / 3; assert(us < 700, us + ' µs'); void live; return `${us.toFixed(0)} µs per tikk`; },
});
