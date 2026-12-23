// Verden 5: hver regel, på små brett som lages her.
//   node snackpark/test/sky.test.mjs            alt
//   node snackpark/test/sky.test.mjs bånd       bare de som har ordet i navnet
import { createState, step, addPlayer, removePlayer, snapshot } from '../js/sim.js';
import { LEVELS } from '../js/levels.js';
import { TRAITS } from '../js/traits.js';
import { SKY, TYPES, trinn, prikker, use, plug, swallow, openDoor } from '../js/sky.js';
import { HOTEL } from '../js/hotel.js';
import { awake, present } from '../js/folk.js';
import { between, GLIDE } from '../js/playback.js';
import { createHost } from '../js/host.js';
import { createGuest } from '../js/guest.js';
import { skyTitles, watchSky, TITLES5 } from '../js/deeds5.js';
import { copy, meter, rng, BUDGET } from './bots5.mjs';
import { world5, T, P, X, Y, at, all, run, obj, heard, climb, walk, RIGHT, LEFT, JUMP } from './sky-ting.mjs';
import * as K from '../js/w5/kit.js';
import { spikes } from '../js/w4/kit.js';
import { existsSync, readFileSync } from 'node:fs';

class Fail extends Error {}
const ok = (c, m) => { if (!c) throw new Fail(m); };
const eq = (a, b, m) => ok(a === b, `${m}: ventet ${b}, fikk ${a}`);
const near = (a, b, d, m) => ok(Math.abs(a - b) <= d, `${m}: ventet ${b} ± ${d}, fikk ${typeof a === 'number' ? a.toFixed(2) : a}`);
const { ground, brick, hvile, stige, band, stjerne, dress, knagg, karm, gulvkarm, hikker, spok, glass, hus, hull, pute, klokke, hand, sol, belt, ting, dyne, pad } = K;
const hit = (a, b) => Math.min(a.x + a.w, b.x + b.w) > Math.max(a.x, b.x) && Math.min(a.y + a.h, b.y + b.h) > Math.max(a.y, b.y);
const gap = more => ({ solids: [ground(0, 11, 14, 20), ground(24, 11, 36, 20)], ...more });
const HIK = [[[20, 10]], [[40, 10]], [null], [null]];
const jumps = (s, i, r = 11) => ({ ['p' + i]: { jump: P(s, i).ground ? s.tick % 2 === 0 : P(s, i).vy < 0 } });

const tests = {
  // ---------- grunnen ----------
  'modulen har alt den i verden 4 har'() { for (const k of Object.keys(HOTEL)) if (!['useSim', 'wake'].includes(k)) ok(k in SKY, `SKY mangler ${k}`); ok(TRAITS[5].sky && TRAITS[5].skip && TRAITS[5].deathless, 'trekkene til verden 5'); },
  'alle radene har faste felt, og ingen er undefined'() {
    const s = world5(10, [hvile('r1', 30, 6, 8), stige('t', 'r1', 26, 11, 6), ...band(), ...hikker(HIK), stjerne('z', 0, 20, 8), dress('n0'), knagg('n0', 0, 40, 11), knagg('n1', 1, 44, 11, { last: true }), karm('k', 48, 11), hus(1, 1, 4, 4, { gates: [] }), hull('h', 3, 5, 1, { on: true }), pute('pu', 50, 11, 2), klokke(52, 11, 50, 58), K.bjelle('bj', 0, 33, 9), hand(0, 11), sol(54, 11), glass('g', 34, 8, 2), spok('bo', 30, 11), dyne('d', 12, 11, 2)]);
    const m = meter(), r = rng(3), keys = {}; for (let t = 0; t < 900; t++) { for (const p of s.players) { const q = keys[p.id] ||= {}; if (r() < 0.05) { const v = r(); q.left = v < 0.4; q.right = v > 0.6; } q.jump = r() < 0.5; } step(s, keys); m.eat(s); }
    eq(m.result.errors.join(), '', 'feltene'); eq(m.result.baselines, 1, 'hele bildet sendt'); return `alt på en gang: ${m.result.avg}/${m.result.max}`;
  },
  'kopien til robotene røres ikke av originalen'() {
    const s = world5(4, [...band(), ...hikker(HIK), dress('n0'), knagg('n0', 0, 14, 11), karm('k', 18, 11), hvile('r1', 24, 7, 8), stige('t', 'r1', 20, 11, 7)]); run(s, 120, { p0: RIGHT, p1: { right: true, jump: true }, p2: LEFT });
    const c = copy(s), a = JSON.stringify(snapshot(c)); run(s, 200, { p0: LEFT, p2: { jump: true } }); eq(JSON.stringify(snapshot(c)), a, 'kopien'); const b = JSON.stringify(snapshot(s)); run(c, 200, { p1: LEFT, p3: { jump: true } }); eq(JSON.stringify(snapshot(s)), b, 'originalen');
  },
  'samme taster gir samme spill'() { world5(3, [...band(), ...hikker(HIK)]); const lv = LEVELS.length - 1, go = () => { const s = createState(lv, ['a', 'b', 'c'].map((id, i) => ({ id, name: id, char: i }))), r = rng(9); run(s, 900, () => Object.fromEntries(s.players.map(p => [p.id, { left: r() < 0.3, right: r() < 0.6, jump: r() < 0.4 }]))); return JSON.stringify(snapshot(s)); }; eq(go(), go(), 'likt'); },

  // ---------- fall, hvile, stige, skya som henter ----------
  'poff: ingen dør, og man er tilbake der man sist sto'() {
    const s = world5(2, [], gap()); at(P(s, 0), 12); run(s, 5); let n = 0, back = 0; run(s, 200, () => ({ p0: { right: !n } }), () => { for (const e of s.events) { if (e.type === 'poff') n++; if (e.type === 'fnis') back = s.tick; } });
    eq(n, 1, 'poff'); ok(back, 'fnis'); eq(s.deathsTotal, 0, 'dødsfall'); eq(P(s, 0).deaths, 0, 'dødsfall på p0'); near(Y(P(s, 0)), 11, 0.01, 'står på bakken'); ok(X(P(s, 0)) > 11 && X(P(s, 0)) < 14, 'nær kanten, ikke tilbake til start');
  },
  'poff: pigger er også bare et poff'() { const s = world5(1, [spikes('sp', 20, 11, 2)]); at(P(s, 0), 18.5); let n = 0; run(s, 80, () => ({ p0: { right: !n } }), () => { n += s.events.filter(e => e.type === 'poff').length; }); eq(n, 1, 'poff'); eq(s.deathsTotal, 0, 'dødsfall'); },
  'poff: brettet kan bestemme stedet (onFall)'() { const s = world5(1, [], gap({ onFall: () => ({ x: 200, y: 400 }) })); at(P(s, 0), 13); run(s, 160, () => ({ p0: { right: !P(s, 0).away && X(P(s, 0)) > 12 } })); ok(X(P(s, 0)) < 7, 'satt ned der brettet sa'); },
  'poff: ti faller samtidig, og ingen havner i hverandre for godt'() {
    const s = world5(10, [], gap()); s.players.forEach((p, i) => at(p, 9 + i * 0.95 / 2)); run(s, 5); run(s, 260, all(s, RIGHT)); run(s, 200, () => ({})); ok(s.players.every(p => !p.away && Math.abs(Y(p) - 11) < 5), 'alle er tilbake');
    run(s, 200, i => Object.fromEntries(s.players.map((p, k) => [p.id, { left: k % 2 === 0 }]))); ok(s.players.every(p => p.y < 12 * T), 'og kan gå');
  },
  'én oppe, alle oppe: stigen kommer etter et halvt sekund og blir'() {
    const s = world5(3, [hvile('r1', 20, 6, 8), stige('t', 'r1', 16, 11, 6)]); at(P(s, 1), 24, 6); eq(obj(s, 't').st, 0, 'ingen stige ennå'); run(s, 20); eq(obj(s, 't').st, 0, 'ikke med en gang'); run(s, 60); eq(obj(s, 't').st, 3, 'stigen er der');
    eq(s.bed, 'r1', 'den nyeste'); at(P(s, 1), 5); run(s, 300, { p1: LEFT }); eq(obj(s, 't').st, 3, 'og blir'); eq(snapshot(s).objects.find(o => o.id === 't').who, 1, 'i fargen til den som kom først');
    const q = trinn(obj(s, 't')); let y = 11 * T; for (const r of [...q].reverse()) { ok(y - r.y <= 61, 'høyst 1,5 ruter mellom'); y = r.y; } ok(y - 6 * T <= 61, 'også det siste');
  },
  'én oppe, alle oppe: en svak spiller kommer seg opp stigen'() {
    // Reagerer etter et halvt sekund, slipper tastene mellom hvert hopp, og bommer på farten: hopper annenhver gang for sent
    const out = []; for (const h of [4, 5, 9]) for (const late of [15, 30]) {
      const s = world5(2, [hvile('r1', 20, 22 - h, 8), stige('t', 'r1', 16, 22, 22 - h)], { h: 30, rest: 22, solids: [ground(0, 22, 60, 30)] }); s.hent = false; at(P(s, 0), 24, 22 - h); at(P(s, 1), 12, 22); run(s, 70);
      const p = P(s, 1), o = obj(s, 't'), steps = [...o.steps].reverse(); let wait = late, goal = null, t = 0;
      for (; t < 3600 && Y(p) > 22 - h + 0.05; t++) {
        if (p.ground || !goal) goal = steps.find(q => q.y < p.y + p.h - 2) || { x: 21 * T, w: 60, y: 0 }; const gx = (goal.x + goal.w / 2) / T; let k = {};
        if (p.ground && wait > 0) wait--; else { k = walk(p, gx, Math.abs(X(p) - gx) < 2.7, 0.25); if (!p.ground) wait = late; }
        step(s, { p0: {}, p1: k });
      }
      ok(t < 3600, `kom aldri opp ${h} ruter med ${late} tikk treghet`); out.push(`${h}/${late}: ${(t / 60).toFixed(0)} s`);
    }
    return out.join(', ');
  },
  'skya henter den som er igjen, etter ti sekunder, men ikke midt i stigen'() {
    const s = world5(3, [hvile('r1', 20, 6, 10), stige('t', 'r1', 16, 11, 6)]); at(P(s, 0), 24, 6); run(s, 40); const from = s.tick; let when = 0;
    at(P(s, 2), 5); run(s, 700, i => ({ p0: { left: i % 40 < 3 }, p1: { left: i % 40 < 20, right: i % 40 >= 20 }, p2: { left: i % 40 < 20, right: i % 40 >= 20 } }), () => { if (!when && s.events.some(e => e.type === 'hent')) when = s.tick; });
    near(when - from, 580, 40, 'tikk til den kom'); ok([1, 2].every(i => Y(P(s, i)) === 6), 'begge er oppe'); eq(s.deathsTotal, 0, 'dødsfall');
    const u = world5(2, [hvile('r1', 20, 6, 10), stige('t', 'r1', 16, 11, 6)]); u.hent = false; at(P(u, 0), 24, 6); eq(heard(u, 900, i => ({ p0: { left: i % 40 < 3 }, p1: { left: i % 40 < 20, right: i % 40 >= 20 } }), 'hent'), 0, 'av med s.hent = false');
    const v = world5(2, [hvile('r1', 20, 6, 10), stige('t', 'r1', 16, 11, 6)]); at(P(v, 0), 24, 6); run(v, 500, i => ({ p0: { left: i % 40 < 3 }, p1: { left: i % 40 < 20, right: i % 40 >= 20 } })); const q = obj(v, 't').steps[2]; at(P(v, 1), (q.x + 30) / T, q.y / T); eq(heard(v, 80, i => ({ p0: { left: i % 40 < 3 }, p1: { left: i % 4 < 2, right: i % 4 >= 2 } }), 'hent'), 0, 'den som klatrer, får gå i fred');
  },
  'skya henter også den som var oppe og falt ned igjen'() { const s = world5(2, [hvile('r1', 20, 6, 10), stige('t', 'r1', 16, 11, 6)]), jog = i => ({ left: i % 40 < 20, right: i % 40 >= 20 }); at(P(s, 0), 24, 6); at(P(s, 1), 26, 6); run(s, 40, {}); eq(P(s, 1).rest, 1, 'var oppe'); at(P(s, 1), 40, 11); let when = 0; run(s, 700, i => ({ p0: { left: i % 40 < 3 }, p1: jog(i) }), () => { if (!when && s.events.some(e => e.type === 'hent')) when = s.tick; }); ok(when > 600 && when < 720, `hentet på tikk ${when}`); eq(P(s, 1).rest, 1, 'oppe igjen'); },
  'bånd: ingen klatrer ut av brettet på sine egne bånd'() { const s = world5(1, [...band()], { h: 30, rest: 22, solids: [ground(0, 22, 60, 30)] }); at(P(s, 0), 20, 22); let top = 1e9; run(s, 3000, () => ({ p0: { jump: P(s, 0).ground ? s.tick % 2 === 0 : P(s, 0).vy < 0 } }), () => { top = Math.min(top, P(s, 0).y); }); ok(top > -260, `øverst ${top}`); return `øverst ${top}`; },
  'skya henter til og med ni på en gang, og alle får plass'() { const s = world5(10, [hvile('r1', 20, 6, 10)]); at(P(s, 0), 24, 6); run(s, 760, i => Object.fromEntries(s.players.map(p => [p.id, { left: i % 200 < 3, right: i % 200 > 100 && i % 200 < 104 }]))); ok(s.players.every(p => Y(p) <= 6), 'alle oppe'); ok(!s.players.some(p => s.walls.some(w => hit(p, w))), 'ingen i en vegg'); },
  'den som sover, holder ingen igjen, og bæres inn døra'() {
    const s = world5(3, [hvile('r1', 40, 11, 10, { as: 'grunn' })], { door: K.exit(52, 11, 'r1') }); let hents = 0; const seen = []; run(s, 2400, () => ({ p0: walk(P(s, 0), 52.7), p1: walk(P(s, 1), 52.7) }), () => { for (const e of s.events) { if (e.type === 'baeres') hents++; if (e.type === 'poff') seen.push(1); } if (s.status === 'won') s.stop = s.stop || s.tick; });
    eq(s.status, 'won', 'vunnet'); eq(hents, 1, 'båret inn');
  },
  'en ny spiller begynner på den nyeste hvileplassen'() { const s = world5(2, [hvile('r1', 30, 6, 10)]); at(P(s, 0), 34, 6); run(s, 40); addPlayer(s, { id: 'p7', name: 'x', char: 4 }); run(s, 30); near(Y(P(s, 7)), 6, 0.01, 'høyde'); ok(X(P(s, 7)) > 30 && X(P(s, 7)) < 40, 'plass'); },

  // ---------- bånd ----------
  'bånd: bærer alle andre, men ikke eieren'() {
    const s = world5(2, band()); at(P(s, 0), 20); at(P(s, 1), 30); run(s, 5); run(s, 50, i => ({ p0: { jump: i < 25 } })); const o = obj(s, 'b00'); eq(o.st, 2, 'fast'); const hi = Math.min(...o.steps.map(q => q.y));
    ok(o.steps.length >= 6 && o.steps.length <= 7, 'seks eller sju trinn'); at(P(s, 1), 20, hi / T - 0.5); run(s, 40); eq(P(s, 1).y + P(s, 1).h, hi, 'en venn står på det'); const p = P(s, 0); at(p, 20, hi / T - 0.3); at(P(s, 1), 30); run(s, 60); eq(Y(p), 11, 'eieren faller gjennom');
  },
  'bånd: borte når eieren hopper igjen, og den som sto der, faller mykt'() {
    const s = world5(2, band()); at(P(s, 0), 20); at(P(s, 1), 30); run(s, 5); run(s, 60, i => ({ p0: { jump: i < 25 } })); const hi = Math.min(...obj(s, 'b00').steps.map(q => q.y)); at(P(s, 1), 20.6, hi / T - 0.3); run(s, 30); eq(P(s, 1).y + 40, hi, 'står');
    at(P(s, 0), 26); run(s, 3); eq(obj(s, 'b00').st, 2, 'flyttet er ikke hoppet'); run(s, 4, { p0: JUMP }); eq(obj(s, 'b00').st, 3, 'flakker'); run(s, 60, { p0: {} }); eq(Y(P(s, 1)), 11, 'nede igjen'); eq(s.deathsTotal, 0, 'hel');
  },
  'skya henter også når én styrer to'() {
    const s = createState(LEVELS.findIndex(L => L.id === 'nordlys'), [{ id: 'p0', name: 'p0', char: 0 }, { id: 'p1', name: 'p1', char: 1 }], { solo: true });
    const list = s.objects.filter(o => o.type === 'hvile'), p = P(s, 0); Object.assign(p, { x: list[1].x + 60, y: list[1].y - p.h, vx: 0, vy: 0 });
    let n = 0; for (let i = 0; i < list[1].q.hent + 300; i++) { step(s, {}); n += s.events.filter(e => e.type === 'hent').length; }
    ok(n === 1, `${n} hentet`); ok(P(s, 1).rest >= 1, 'den andre ble stående igjen');
  },
  'bånd: gapet på 6,5 med to, og 5,5 alene'() {
    const solids = w => [ground(0, 11, 14, 20), ground(14 + w, 11, 40, 20)], out = [];
    const s = world5(2, band(), { solids: solids(6.5) }); at(P(s, 0), 13.4); at(P(s, 1), 11); run(s, 5); run(s, 130, i => ({ p0: { right: i < 45, jump: i > 1 && i < 30 } })); eq(obj(s, 'b00').st, 2, 'det mislykte hoppet henger'); at(P(s, 0), 9); at(P(s, 1), 12); run(s, 5); const p = P(s, 1); let t = 0, leg = 0; const st = obj(s, 'b00').steps, hi = st.reduce((q, r) => (r.y < q.y ? r : q)), end = st.filter(q => q.y < 11 * T).at(-1), go = [(hi.x + 17) / T, (end.x + 22) / T, 22];
    for (; t < 900 && !(X(p) > 20.6 && p.ground); t++) { if (p.ground && Math.abs(X(p) - go[leg]) < 0.25) leg++; step(s, { p1: walk(p, go[leg], leg !== 1 && X(p) > 13.2, 0.2) }); }
    ok(t < 900, 'vennen kom ikke over'); out.push(`to: ${t} tikk`);
    const u = world5(1, band(), { solids: solids(5.5) }), q = P(u, 0); at(q, 13.4); run(u, 5); let k = 0; for (; k < 1800 && !(X(q) > 19.6 && q.ground); k++) { const own = u.objects.filter(o => o.type === 'band' && o.st === 2).flatMap(o => o.steps); const here = q.sup && own.includes(q.sup); step(u, { p0: { right: !q.away, jump: (q.ground && !q.held && (X(q) > 13.6 && !here || (here && !own.some(a => a.x > q.x + 12 && Math.abs(a.y - q.y - 40) < 30)))) || q.vy < 0 } }); }
    ok(k < 1800, 'alene kom ikke over'); out.push(`alene: ${k} tikk`); return out.join(', ');
  },
  // Fem ruter gikk før bare fordi den ene sovnet, og den andre da fikk gå på sine egne. Det gjør den ikke lenger. Brettet ber aldri om mer enn fire
  'bånd: to og tre klatrer til en sky fire og fire og en halv rute opp, og stigen tar resten'() {
    const out = []; for (const h of [4, 4.5]) for (const n of [2, 3]) for (const react of [8, 30]) {
      const s = world5(n, [hvile('r1', 16, 30 - h, 8), stige('t', 'r1', 12, 30, 30 - h), ...band()], { h: 40, solids: [ground(0, 30, 60, 40)], rest: 30 }); s.hent = false; s.players.forEach((p, i) => at(p, 15 + i * 1.5, 30)); const M = {}; let t = 0, first = 0;
      for (; t < 5400 && s.players.some(p => Y(p) > 30 - h); t++) { let k; if (obj(s, 't').st < 1 && !first) k = climb(s, M, s.players, { x: 20, top: 30 - h, react }); else { k = {}; const st = [...obj(s, 't').steps].reverse(); for (const p of s.players) { if (Y(p) <= 30 - h) continue; if (p.ground || !p.goal) p.goal = st.find(q => q.y < p.y + p.h - 2) || { x: 17 * T, w: 60 }; const g = p.goal, gx = (g.x + g.w / 2) / T; k[p.id] = walk(p, gx, Math.abs(X(p) - gx) < 2.7, 0.25); } } if (!first && s.players.some(p => p.ground && Y(p) <= 30 - h)) first = t; step(s, k); }
      ok(t < 5400, `+${h} n=${n} react=${react}: ikke alle oppe (første ${first})`); out.push(`+${h} n${n} r${react}: ${(first / 60).toFixed(0)}/${(t / 60).toFixed(0)} s`);
    } return out.join(', ');
  },
  'bånd: én våken klatrer på sine egne to'() {
    const s = world5(1, band(), { h: 60, rest: 50, solids: [ground(0, 50, 60, 60)] }); at(P(s, 0), 20, 50); run(s, 5); let hi = 50; run(s, 900, () => jumps(s, 0), () => { if (P(s, 0).ground) hi = Math.min(hi, Y(P(s, 0))); }); ok(hi < 35, `høyest ${hi}`);
    const u = world5(2, band(), { h: 60, rest: 50, solids: [ground(0, 50, 60, 60)] }); at(P(u, 0), 20, 50); let lo = 50; run(u, 900, i => ({ ...jumps(u, 0), p1: { left: i % 40 < 20, right: i % 40 > 20 } }), () => { if (P(u, 0).ground) lo = Math.min(lo, Y(P(u, 0))); }); ok(lo > 49.9, 'men ikke når en venn er våken'); return `alene ${(50 - hi).toFixed(0)} ruter på 15 s`;
  },
  'bånd: skifter når noen sovner, våkner og går, uten at noen faller'() {
    const s = world5(2, band()), p = P(s, 0); at(p, 20); at(P(s, 1), 30); run(s, 400, i => jumps(s, 0)); ok(!awake(s, P(s, 1)), 'p1 sover'); run(s, 1100, i => jumps(s, 0)); ok(Y(p) > 7, 'den som nettopp sovnet, regnes med en stund til'); run(s, 300, () => jumps(s, 0)); run(s, 60); ok(Y(p) < 9, 'står på sitt eget'); const y = p.y; run(s, 40, i => ({ p1: { left: i % 10 < 5, right: i % 10 >= 5 } })); ok(awake(s, P(s, 1)), 'våken'); eq(p.y, y, 'står fortsatt');
    const o = s.objects.find(q => q.type === 'band' && q.st === 2 && q.steps.includes(p.sup)); ok(o, 'på et bånd'); at(P(s, 1), 20.3, p.y / T - 1.5); run(s, 60, i => ({ p1: { left: i % 10 < 5, right: i % 10 >= 5 } })); removePlayer(s, 'p0'); run(s, 170, i => ({ p1: { left: i % 10 < 5, right: i % 10 >= 5 } })); eq(obj(s, o.id).st, 2, 'blir i tre sekunder'); at(P(s, 1), 40); run(s, 100, { p1: LEFT }); eq(obj(s, o.id).st, 0, 'og så er det borte');
  },
  'bånd: teksten er den samme for spillet og tegningen'() {
    const s = world5(1, [...band(), pad('pa', 20, 30, { vy: 900, vx: 260 })], { h: 40, rest: 30, solids: [ground(0, 30, 60, 40)] }); at(P(s, 0), 20.8, 28); run(s, 140, { p0: {} }); const o = s.objects.find(q => q.type === 'band' && q.st); ok(o && o.steps.length > 5, 'et langt hopp'); const q = prikker(o.m.p); ok(q.every((a, i) => !i || Math.hypot(a.x - q[i - 1].x, a.y - q[i - 1].y) < 80), 'tett nok til å gå på'); ok(o.m.p.length <= 34, `teksten er ${o.m.p.length} tegn`);
  },
  'tegningen bruker de samme trinnene som reglene'() {
    const f = new URL('../js/sky-art.js', import.meta.url); if (!existsSync(f)) return 'sky-art.js finnes ikke ennå'; const src = readFileSync(f, 'utf8'); ok(/import \{[^}]*\btrinn\b[^}]*\} from '\.\/sky\/hvile\.js'/.test(src) && /import \{[^}]*\bprikker\b[^}]*\} from '\.\/sky\/band\.js'/.test(src), 'henter trinn og prikker fra js/sky/');
    for (const side of [0, 1]) for (const h of [160, 200, 210, 480]) { const q = trinn({ x: 400, y: 100, w: 144, h, side }); eq(q[0].x, side ? 484 : 400, 'det øverste er nærmest hvileplassen'); }
  },
  'bånd: ti som hopper hele tiden, er innenfor pakkene'() {
    const s = world5(10, band(), { w: 90, solids: [ground(0, 11, 90, 20)] }), r = rng(5), m = meter(), K2 = {}; s.players.forEach((p, i) => at(p, 10 + i * 7)); run(s, 1800, () => { for (const p of s.players) { const q = K2[p.id] ||= {}; if (r() < 0.04) { const v = r(); q.left = v < 0.45; q.right = v > 0.55; } q.jump = p.ground ? r() < 0.3 : p.vy < 0; } return K2; }, () => m.eat(s));
    const q = m.result; ok(q.avg <= BUDGET.avg && q.max <= BUDGET.max && q.baselines === 1, `${q.avg}/${q.max}, ${q.baselines} hele bilder`); return `${q.avg} i snitt, ${q.max} på det meste`;
  },
  'stjerner: et bånd vekker dem, og et helt bilde blir ferdig for godt'() {
    const s = world5(2, [...band(), stjerne('z0', 0, 20, 9), stjerne('z1', 0, 30, 9)]); at(P(s, 0), 20); at(P(s, 1), 30); run(s, 5); run(s, 60, i => ({ p0: { jump: i < 20 } })); eq(obj(s, 'z0').st, 2, 'våken'); eq(obj(s, 'z1').st, 0, 'sover'); at(P(s, 0), 12); run(s, 5); run(s, 30, { p0: JUMP }); eq(obj(s, 'z0').st, 0, 'sovnet igjen');
    run(s, 60); at(P(s, 0), 20); run(s, 5); eq(heard(s, 70, i => ({ p0: { jump: i < 20 }, p1: { jump: i < 20 } }), 'bilde'), 1, 'ett bilde'); run(s, 200, i => ({ p0: { jump: i % 60 < 20, left: true } })); eq(obj(s, 'z0').st + obj(s, 'z1').st, 6, 'ferdig for godt');
  },

  // ---------- døra på ryggen ----------
  'dør: inn i en ramme, og ut av den som bærer, 7 ruter'() {
    const out = []; for (const [key, want] of [[{}, 7], [RIGHT, 8], [LEFT, 6]]) { const s = world5(2, [dress('n0'), knagg('n0', 0, 20, 11), karm('k', 10, 11)]); at(P(s, 0), 18.5); run(s, 60, () => ({ p0: walk(P(s, 0), 21.6) })); eq(obj(s, 'dora').st, 1, 'på ryggen'); eq(obj(s, 'dora').m.who, 0, 'p0 bærer'); run(s, 5, { p0: RIGHT }); const x = X(P(s, 0)); at(P(s, 1), 8.5);
      let t = 0, x0 = 0; run(s, 40, () => ({ p1: t ? key : RIGHT }), () => { if (P(s, 1).away) t = s.tick; if (t && !P(s, 1).away && !x0) x0 = X(P(s, 1)); }); for (let i = 0; i < 120 && !(P(s, 1).away === 0 && X(P(s, 1)) > 15 && P(s, 1).ground); i++) { if (!P(s, 1).away && !x0 && X(P(s, 1)) > 15) x0 = X(P(s, 1)); step(s, { p1: key }); } near(X(P(s, 1)) - x - 0.95, want, 0.8, 'så langt'); out.push((X(P(s, 1)) - x).toFixed(1)); } return out.join(' / ') + ' ruter fra den som bærer (rett ned / framover / bakover)';
  },
  'dør: ti på rad inn samtidig, også med en vegg rett foran'() {
    const out = []; for (const wall of [0, 1]) { const s = world5(10, [dress('n0'), knagg('n0', 0, 30, 11), karm('k', 12, 11)], { w: 70, solids: [ground(0, 11, 70, 20), ...(wall ? [brick(32.2, 0, 1, 11)] : [])] }), m = meter(); at(P(s, 0), 29); run(s, 60, () => ({ p0: walk(P(s, 0), 31.6, false, 0.05) })); eq(obj(s, 'dora').st, 1, 'på ryggen');
      s.players.slice(1).forEach((p, i) => at(p, 3 + i * 0.95)); let big = 0, outs = 0; const max = 60 * 40; let t = 0; for (; t < max && outs < 9; t++) { step(s, Object.fromEntries(s.players.map((p, i) => [p.id, i ? { right: X(p) < 20 } : { right: s.tick % 60 < 2 && !wall }]))); m.eat(s); big = Math.max(big, obj(s, 'dora').m.n); outs += s.events.filter(e => e.type === 'ut').length; } run(s, 120, () => ({}), () => m.eat(s));
      eq(outs, 9, 'ute igjen'); ok(!s.players.some(p => s.walls.some(w => hit(p, w))), 'ingen i en vegg'); const q = m.result; ok(q.avg <= BUDGET.avg && q.max <= BUDGET.max && q.baselines === 1, `pakkene ${q.avg}/${q.max}, ${q.baselines}`); ok(!wall || s.players.every(p => X(p) < 32.2 || p === P(s, 0)), 'ikke gjennom veggen'); out.push(`${wall ? 'vegg' : 'fritt'}: ${t} tikk, kø ${big}, ${q.avg}/${q.max}`); } return out.join('; ');
  },
  'dør: fort inn, fort ut'() { const far = y => { const s = world5(2, [dress('n0'), knagg('n0', 0, 30, 11), gulvkarm('k', 10, 15)], { w: 70, solids: [ground(0, 15, 14, 20), brick(13, 11, 1, 4), ground(14, 11, 56, 20)] }); at(P(s, 0), 29); run(s, 60, () => ({ p0: walk(P(s, 0), 31.6) })); at(P(s, 1), 10, y); let x = 0; run(s, 260, () => ({}), () => { const p = P(s, 1); if (!p.away && p.ground && X(p) > 20 && !x) x = X(p); }); return x - X(P(s, 0)); }; const a = far(14), b = far(9); ok(b > a + 1.5, `lavt ${a.toFixed(1)}, høyt ${b.toFixed(1)}`); return `lavt ${a.toFixed(1)}, høyt ${b.toFixed(1)} ruter`; },
  'dør: knagg lenger framme henter den, stå stille henger den opp, og den kan ikke henges bakover'() {
    const s = world5(2, [dress('n0'), knagg('n0', 0, 20, 11), knagg('n1', 1, 30, 11), karm('k', 10, 11)]); at(P(s, 0), 18.5); run(s, 60, () => ({ p0: walk(P(s, 0), 22) })); at(P(s, 1), 28.5); run(s, 60, () => ({ p1: walk(P(s, 1), 33) })); const o = obj(s, 'dora'); eq(o.m.who, 1, 'hoppet til den som nådde knaggen'); eq(o.st, 1, 'på ryggen'); eq(o.m.best, 1, 'så langt');
    run(s, 70, () => ({ p1: walk(P(s, 1), 30), p0: LEFT })); run(s, 60, { p0: LEFT }); eq(o.st, 0, 'hengt opp'); eq(o.m.peg, 'n1', 'på den'); run(s, 30, () => ({ p1: walk(P(s, 1), 34) })); at(P(s, 0), 28.6); run(s, 50, () => ({ p0: walk(P(s, 0), 33) })); eq(o.m.who, 0, 'nå kan en annen ta den');
  },
  'dør: rastløs når ingenting skjer på tjue sekunder'() { const s = world5(2, [dress('n0'), knagg('n0', 0, 20, 11), karm('k', 10, 11)]); at(P(s, 0), 18.5); run(s, 60, () => ({ p0: walk(P(s, 0), 24) })); const o = obj(s, 'dora'); at(P(s, 1), 26); let when = 0; run(s, 1500, i => ({ p0: walk(P(s, 0), i % 200 < 100 ? 24 : 28), p1: walk(P(s, 1), X(P(s, 0))) }), () => { if (!when && o.m.who === 1) when = s.tick; }); ok(when > 1100, `skiftet ved ${when}`); },
  'dør: alene med knaggen som holder den'() {
    const s = world5(1, [dress('n0'), knagg('n0', 0, 11, 11), knagg('n1', 1, 24, 11), knagg('n2', 2, 40, 11, { last: true }), karm('k', 7, 11), karm('k1', 28, 11)], { solids: [ground(0, 11, 13, 20), ground(19.5, 11, 40, 20)], door: K.door(-20, 0, { hidden: true }) }), p = P(s, 0), o = obj(s, 'dora'); let t = 0; const go = (f, k, w) => { let i = 0; for (; i < 600 && !f(); i++) { step(s, { p0: k() }); t++; } ok(i < 600, w); };
    at(p, 8.6); go(() => o.st === 1, () => RIGHT, 'tar den'); go(() => o.st === 0, () => walk(p, 11.2), 'henger den opp'); eq(o.m.f, 1, 'peker fram'); ok(snapshot(s).objects.find(q => q.id === 'n0').bird === 1, 'fugleskremselet'); go(() => p.away, () => walk(p, 7), 'inn i ramma'); go(() => !p.away && X(p) > 19.5 && p.ground, () => ({ right: !p.away }), 'over'); go(() => o.st === 1 && o.m.who === 0, () => walk(p, 24.4), 'knaggen på andre siden'); go(() => o.st === 3, () => RIGHT, 'hengslene'); go(() => s.status === 'won', () => walk(p, X(p) < 45 ? 40.6 : 30), 'gjennom'); return `${t} tikk`;
  },
  'dør: hengt for godt mens ni er bak, i lufta og i køen: alle kommer gjennom'() {
    const s = world5(10, [dress('n0'), knagg('n0', 0, 20, 11), knagg('n1', 1, 40, 11, { last: true }), karm('k', 10, 11), karm('k2', 30, 11)], { door: K.door(-20, 0, { hidden: true }) }); eq(snapshot(s).door.hidden, 1, 'døra er gjemt'); at(P(s, 0), 38, 11); obj(s, 'dora').m.who = 0; obj(s, 'dora').st = 1; s.players.slice(1).forEach((p, i) => at(p, i < 5 ? 6 + i * 0.95 : 24 + i, 11)); let t = 0;
    for (; t < 3000 && s.status !== 'won'; t++) step(s, Object.fromEntries(s.players.map((p, i) => [p.id, i ? walk(p, X(p) < 15 ? 10 : X(p) < 35 ? 30 : 40.6) : walk(p, 41)]))); eq(s.status, 'won', `vunnet (inne ${s.players.filter(p => p.done).length})`); eq(snapshot(s).door.hidden, 0, 'døra er framme'); return `${t} tikk`;
  },
  'dør: den som bærer, går, sovner eller faller'() {
    const mkw = () => { const s = world5(3, [dress('n0'), knagg('n0', 0, 20, 11), karm('k', 10, 11)], { solids: [ground(0, 11, 30, 20), ground(40, 11, 20, 20)] }); at(P(s, 0), 18.5); run(s, 60, () => ({ p0: walk(P(s, 0), 24) })); eq(obj(s, 'dora').st, 1, 'bærer'); return s; };
    let s = mkw(); removePlayer(s, 'p0'); run(s, 5, { p1: LEFT }); eq(obj(s, 'dora').st, 0, 'tilbake på knaggen'); s = mkw(); run(s, 500, i => ({ p1: { left: i % 40 < 20, right: i % 40 >= 20 } })); eq(obj(s, 'dora').st, 0, 'sovnet: tilbake på knaggen');
    s = mkw(); at(P(s, 1), 8.6); run(s, 34, () => ({ p0: { right: true, jump: true }, p1: RIGHT })); run(s, 300, i => ({ p0: i < 100 ? RIGHT : {}, p1: {} })); ok(!s.players.some(p => p.away), 'alle er ute igjen'); eq(s.deathsTotal, 0, 'hel');
  },
  'dør: en knagg over ingenting tas i flukt'() { const s = world5(2, [dress('n0'), knagg('n0', 0, 11, 11), knagg('n1', 1, 21, 8.5, { air: true }), ting('sky', 'benk', 20, 10, 3, 0.4, { solid: 'deck' }), karm('k', 7, 11), hvile('r1', 40, 11, 8, { as: 'grunn' })], { solids: [ground(0, 11, 13.5, 20), ground(40, 11, 20, 20)] }); at(P(s, 0), 9.5); run(s, 60, () => ({ p0: walk(P(s, 0), 12.9) })); at(P(s, 1), 5.5); let got = 0; run(s, 200, () => ({ p1: P(s, 1).away ? {} : X(P(s, 1)) < 9 ? RIGHT : {} }), () => { if (!got && obj(s, 'dora').m.who === 1) got = s.tick; }); ok(got, 'tok døra i lufta'); near(Y(P(s, 1)), 10, 0.01, 'og landet på den lille skya'); },

  // ---------- hikken ----------
  'hikk: flyr inn, og kaster eieren og de nære nesten seks ruter opp'() {
    const s = world5(3, hikker([[[14, 10]], [null], [null], [null]])); at(P(s, 0), 12.5); at(P(s, 1), 40); at(P(s, 2), 50); run(s, 60, () => ({ p0: walk(P(s, 0), 14) })); const k = obj(s, 'k0'); eq(k.st, 2, 'i magen'); eq(k.m.who, 0, 'p0 har den'); let hi = 11, hi1 = 11, hi2 = 11; at(P(s, 1), 15.3); k.m.t = 30; k.m.cool = 200; const o0 = k.m.touch; void o0; run(s, 120, {}, () => { hi = Math.min(hi, Y(P(s, 0))); hi1 = Math.min(hi1, Y(P(s, 1))); hi2 = Math.min(hi2, Y(P(s, 2))); }); near(11 - hi, 5.7, 0.4, 'så høyt'); near(11 - hi1, 5.7, 0.4, 'vennen også'); eq(hi2, 11, 'den langt unna står'); return `${(11 - hi).toFixed(1)} ruter`;
  },
  'hikk: smitter ved berøring, ikke av å stå stille, og ikke tilbake med en gang'() {
    const s = world5(2, hikker([[[14, 10]], [null], [null], [null]])); at(P(s, 0), 14); at(P(s, 1), 20); run(s, 30); const k = obj(s, 'k0'); eq(k.m.who, 0, 'p0'); k.m.t = 900; run(s, 30, { p1: LEFT }); run(s, 60, i => ({ p1: { left: k.m.who === 0 } })); eq(k.m.who, 1, 'hoppet over'); run(s, 40); eq(k.m.who, 1, 'blir der'); run(s, 12, { p1: RIGHT }); run(s, 15, { p1: LEFT }); eq(k.m.who, 1, 'ikke tilbake på halvannet sekund'); run(s, 100, i => ({ p1: { right: i < 10 } })); run(s, 30, { p1: LEFT }); eq(k.m.who, 0, 'men etterpå');
  },
  'hikk: to i samme kropp gir ni ruter, slipper ikke av berøring, og deler seg etter tre'() {
    const s = world5(2, hikker([[[14, 10]], [[30, 10]], [null], [null]]), { h: 40, rest: 31, solids: [ground(0, 31, 60, 40)] }); const a = obj(s, 'k0'), b = obj(s, 'k1'); run(s, 1); at(P(s, 0), 14, 31); at(P(s, 1), 20, 31); swallow(s, a, P(s, 0), 170); swallow(s, b, P(s, 1), 170); run(s, 90, i => ({ p1: { left: b.m.who === 1 && a.m.who === 0 } })); eq(a.m.who + ',' + b.m.who, '0,0', 'begge i den som sto stille'); eq(a.m.t, b.m.t, 'samme rytme');
    let hi = 31, n = 0, split = 0; run(s, 700, i => ({ p0: { left: i % 100 < 2 }, p1: { left: X(P(s, 1)) > X(P(s, 0)) + 1.2, right: i % 60 < 8 } }), () => { hi = Math.min(hi, Y(P(s, 0))); n += s.events.filter(e => e.type === 'hikk' && e.n === 2).length; if (!split && a.m.who !== b.m.who) split = n; }); near(31 - hi, 9.1, 0.5, 'så høyt'); eq(split, 3, 'delte seg etter'); return `${(31 - hi).toFixed(1)} ruter`;
  },
  'hikk: BØ, glasset, og hver etappe har sine egne'() {
    const s = world5(1, [...hikker([[[14, 10], [47, 10]], [null], [null], [null]]), spok('bo', 20, 11), glass('g', 26, 8, 4), hvile('r1', 40, 11, 8, { as: 'grunn' })]), k = obj(s, 'k0'), p = P(s, 0); at(p, 14); run(s, 40); eq(k.st, 2, 'har den'); at(p, 20.7); eq(heard(s, 5, {}, 'bo'), 1, 'BØ'); eq(k.st, 1, 'ute'); at(p, 22.5); run(s, 120); eq(k.st, 2, 'den finner den samme igjen');
    at(p, 28, 8); k.m.t = 20; run(s, 24); eq(obj(s, 'g').st, 2, 'glasset sprakk'); at(p, 14); run(s, 140); eq(obj(s, 'g').st, 0, 'vokste ut igjen'); at(p, 42); run(s, 5); eq(k.st, 3, 'løser seg opp'); run(s, 60, i => ({ p0: { right: i % 30 < 2 } })); eq(k.st, 1, 'venter på det nye stedet'); near((k.x + 14) / T, 47, 0.1, 'der');
  },
  'hikk: bjella er ringt for godt'() { const s = world5(1, [K.bjelle('bj', 2, 14, 9)]); at(P(s, 0), 14); eq(heard(s, 100, i => ({ p0: { jump: i % 50 < 20 } }), 'bjelle'), 1, 'ringt én gang'); eq(obj(s, 'bj').st, 3, 'for godt'); },
  'hikk: en som sover eller går, gir den fra seg'() { const s = world5(2, hikker([[[14, 10]], [null], [null], [null]])); at(P(s, 0), 14); at(P(s, 1), 30); run(s, 40); const k = obj(s, 'k0'); eq(k.m.who, 0, 'p0'); removePlayer(s, 'p0'); run(s, 5, { p1: LEFT }); eq(k.m.who, 1, 'videre til den som er våken'); },
  'hikk: bjellene og hyller: ti innen 64 piksler under et lavt tak'() { const s = world5(10, hikker([[[14, 10]], [null], [null], [null]]), { solids: [ground(0, 11, 60, 20), brick(8, 8, 14, 1)] }); s.players.forEach((p, i) => at(p, 13 + (i % 4) * 0.92, 11 - (i > 3 ? 0 : 0))); s.players.forEach((p, i) => at(p, 11 + i * 0.95)); run(s, 600, i => Object.fromEntries(s.players.map((p, j) => [p.id, { left: (i + j * 7) % 50 < 25, right: (i + j * 7) % 50 >= 25 }]))); ok(!s.players.some(p => s.walls.some(w => hit(p, w))), 'ingen i taket'); },

  // ---------- hotellet letter ----------
  'hus: hullet holder deg, og hopp slipper deg'() {
    const s = world5(2, [hus(0, 0, 20, 12, { gates: [] }), hull('h0', 1.5, 10.5, -1, { on: true }), hull('h1', 18.5, 10.5, 1, { on: true })]), h = obj(s, 'h0'); at(P(s, 0), 4); run(s, 60, { p0: LEFT }); eq(P(s, 0).ride, 'h0', 'sitter'); eq(h.st, 2, 'tett'); run(s, 60, { p0: LEFT }); eq(P(s, 0).ride, 'h0', 'blir'); const o = obj(s, 'hus'); ok(o.m.vx < 0, `på vei mot venstre (${o.m.vx.toFixed(2)})`); eq(snapshot(s).players[0].pose, 1, 'posen');
    run(s, 2, { p0: JUMP }); eq(P(s, 0).ride, '', 'ute'); eq(h.st, 1, 'åpent'); run(s, 30, {}); eq(P(s, 0).ride, '', 'ikke tatt igjen med en gang');
  },
  'hus: porter, krasj uten omstart, og lufta'() {
    const s = world5(1, [hus(0, 0, 20, 12, { gates: [{ h: 5, x: 7, w: 27 }], top: 30 }), hull('h0', 1.5, 10.5, -1, { on: true }), hull('h1', 18.5, 10.5, 1, { on: true }), pute('pu', 8, 11, 2)]), o = obj(s, 'hus'); at(P(s, 0), 6); let n = 0; run(s, 3600, () => ({ p0: { left: s.tick % 40 < 20, right: s.tick % 40 >= 20 } }), () => { n += s.events.filter(e => e.type === 'krasj').length; }); ok(n >= 1, 'krasjet'); ok(o.m.hy > 7, `kom likevel forbi (${o.m.hy.toFixed(1)}, ${n} krasj)`); eq(s.deathsTotal, 0, 'dødsfall');
    const air = o.m.air; at(P(s, 0), 9, 10.4); run(s, 200, () => jumps(s, 0)); ok(o.m.air > air, 'puffen gir luft'); return `${n} krasj, luft ${air.toFixed(0)} til ${o.m.air.toFixed(0)}`;
  },
  'hus: use, plug, og en som sover, nyses ut'() { const s = world5(2, [hus(0, 0, 20, 12, {}), hull('h0', 4, 11, 0)]), h = obj(s, 'h0'); eq(h.off, true, 'ikke i bruk'); use(s, h, true); eq(h.off, false, 'i bruk'); plug(s, h, 10, 30); run(s, 5); eq(snapshot(s).objects.find(q => q.id === 'h0').who, 10, 'en pute'); run(s, 40); eq(h.st, 1, 'spyttet ut'); at(P(s, 0), 4); run(s, 5); eq(P(s, 0).ride, 'h0', 'sitter'); run(s, 1300, i => ({ p1: { left: i % 40 < 20, right: i % 40 >= 20 } })); eq(P(s, 0).ride, '', 'nyst ut'); },
  'hus: glir jevnt hos gjestene'() { const s = world5(1, [hus(0, 0, 20, 12, {}), hull('h0', 1.5, 10.5, -1, { on: true })]); const a = snapshot(s); run(s, 30); const b = snapshot(s), v = between(a, b, 0.5); ok(GLIDE.hus.includes('hx'), 'GLIDE'); const g = x => x.objects.find(o => o.id === 'hus').hy; ok(g(v) > g(a) && g(v) < g(b), 'midt imellom'); },

  // ---------- sola ----------
  'sol: klokka dyttes, hånda bommer eller treffer, og tredelen er trygg'() {
    const mkc = n => { const s = world5(n, [klokke(20, 11, 10, 40, { need: 600 }), hand(0, 11, { first: 30 }), sol(50, 11)]); at(P(s, 0), 18.5); return s; };
    let s = mkc(1), k = obj(s, 'klokke'); at(P(s, 0), 26); const slams = heard(s, 400, {}, 'slumre'); ok(slams >= 1, 'treffer en klokke som står stille'); eq(k.st < 3, true, 'ikke ferdig'); s = mkc(1); k = obj(s, 'klokke'); let miss = 0, got = 0, d = 1; at(P(s, 0), 19); run(s, 1500, () => { const p = P(s, 0), h = obj(s, 'hand0'); if (X(p) < 12) d = 1; if (X(p) > 38) d = -1; const c = (k.x + 40) / T; return { p0: h.st === 1 ? (X(p) <= c ? RIGHT : LEFT) : walk(p, c < 25 ? c - 1.2 : c + 1.2, false, 0.2) }; }, () => { miss += s.events.filter(e => e.type === 'bom').length; got += s.events.filter(e => e.type === 'slumre').length; }); ok(miss > got, `bom ${miss}, slumre ${got}`); return `bom ${miss}, slumre ${got}, ring ${k.m.ring}`;
  },
  'sol: fem på hver side som alle dytter innover'() { const s = world5(10, [klokke(25, 11, 10, 40, { need: 1200 }), hand(0, 11, { first: 60 }), sol(50, 11)]); s.players.forEach((p, i) => at(p, i < 5 ? 24 - i * 0.95 : 28 + (i - 5) * 0.95)); let miss = 0, got = 0; run(s, 3000, i => Object.fromEntries(s.players.map(p => [p.id, X(p) < (obj(s, 'klokke').x + 40) / T ? RIGHT : LEFT])), () => { miss += s.events.filter(e => e.type === 'bom').length; got += s.events.filter(e => e.type === 'slumre').length; }); ok(miss >= got && miss, `bom ${miss}, slumre ${got}`); return `bom ${miss}, slumre ${got}, ring ${obj(s, 'klokke').m.ring}`; },
  'sol: flat som en pannekake i to sekunder, og ingen teller'() { const s = world5(1, [klokke(20, 11, 10, 40), hand(0, 11, { first: 30 })]), p = P(s, 0); at(p, 21); p.ride = ''; let flat = 0; run(s, 300, () => ({}), () => { if (snapshot(s).players[0].pose === 5) flat++; }); near(flat, 120, 125, 'tikk flat'); ok(flat > 60, 'ble flat'); eq(s.deathsTotal, 0, 'dødsfall'); },
  'sol: takk, én om gangen, også når alle hamrer på knappen'() {
    const s = world5(4, [klokke(20, 11, 10, 40, { need: 10 }), sol(50, 11)], { won: undefined }), o = obj(s, 'sol'), k = obj(s, 'klokke'); k.st = 3; const when = []; run(s, 700, i => ({ p0: { jump: i % 10 < 5 }, p1: JUMP, p2: { jump: i % 7 < 3 }, p3: { left: i % 40 < 20, right: i % 40 > 20 } }), () => { for (const e of s.events) if (e.type === 'takk') when.push([s.tick, e.who]); });
    eq(when.length, 2, 'p0 og p2 har takket'); ok(when[0][0] >= 180, 'ikke før hjertet til døra har landet'); ok(when[1][0] - when[0][0] >= 45, 'én om gangen'); run(s, 5, {}); run(s, 5, { p1: JUMP }); run(s, 60, i => ({ p3: { left: i % 40 < 20, right: i % 40 > 20 } })); run(s, 1100, i => ({ p3: { left: i % 40 < 20, right: i % 40 > 20 }, p1: { left: i % 40 < 20, right: i % 40 > 20 } })); eq(o.st, 3, 'oppe: solstrålen tok den siste'); return when.map(w => w.join(':')).join(' ');
  },
  'sol: alle sover eller går midt i takken'() { const s = world5(4, [klokke(20, 11, 10, 40), sol(50, 11)]), o = obj(s, 'sol'); obj(s, 'klokke').st = 3; run(s, 300, i => ({ p0: { jump: i % 10 < 5 }, p1: LEFT })); ok(o.m.thanks & 1, 'p0 takket'); removePlayer(s, 'p2'); run(s, 2400, i => ({ p0: { left: i % 40 < 20, right: i % 40 >= 20 } })); eq(obj(s, 'sol').st, 3, 'oppe'); },
  'dyne: går aldri tilbake, og én er nok etter tjue sekunder'() { const s = world5(2, [belt('bb', 20, 11, 10, -210), dyne('d', 20, 11, 10, { belt: 'bb', roll: 'ru' }), ting('ru', 'bolster', 30, 8, 2, 3, { solid: 'wall' })], { solids: [ground(0, 11, 20, 20), ground(20, 12, 10, 20), ground(30, 11, 30, 20)] }), o = obj(s, 'd'); at(P(s, 0), 25); at(P(s, 1), 10); run(s, 300, i => ({ p0: RIGHT, p1: { left: i % 40 < 20, right: i % 40 >= 20 } })); near(X(P(s, 0)), 25, 1, 'på stedet hvil'); const u = o.m.u; ok(u > 10, `u ${u}`); run(s, 200, i => ({ p1: { left: i % 40 < 20, right: i % 40 >= 20 } })); ok(o.m.u >= u, 'går ikke tilbake'); at(P(s, 0), 25); run(s, 2400, i => ({ p0: X(P(s, 0)) < 40 ? RIGHT : {}, p1: { left: i % 40 < 20, right: i % 40 >= 20 } })); eq(o.st, 3, 'av'); ok(X(P(s, 0)) > 32, 'veien er åpen'); },

  // ---------- brettene og verten ----------
  'hus: den som står på hodet til en som sitter i et hull, kan hoppe'() { const s = world5(2, [hus(0, 0, 20, 12, {}), hull('h0', 4, 11, 0, { on: true })]); at(P(s, 0), 4); run(s, 20, {}); eq(P(s, 0).ride, 'h0', 'sitter'); const o = obj(s, 'h0'); P(s, 1).x = Math.round(P(s, 0).x); P(s, 1).y = P(s, 0).y - P(s, 1).h; run(s, 10, {}); eq(P(s, 1).sup, P(s, 0), 'står på hodet'); let up = 0; const y = P(s, 1).y; run(s, 30, { p1: JUMP }, () => { up = Math.max(up, y - P(s, 1).y); }); ok(up > 60, `hoppet bare ${up}`); void o; },
  'vert: hint én gang, demo, gjemt dør, og alt huskes'() {                                    // brett 23: på 21 stiger hotellet uansett, så der kommer man alltid videre
    let saved = null; const notes = [], rooms = [], mkHost = from => { const h = createHost({ name: 'A', char: 1 }, { onRoom: r => rooms.push(r), onNote: v => notes.push(v), onSave: v => { saved = JSON.parse(JSON.stringify(v)); }, saved: from }); h.attach({ broadcast() {}, send() {}, save: () => ({}), close() {} }); return h; };
    const h = mkHost(null); h.onJoin('g', { name: 'B', char: 2 }); h.start(22); eq(rooms.at(-1).tip, true, 'hintet vises'); let now = 1000; h.frame(now); const go = (k, n, each) => { for (let i = 0; i < n; i++) { now += 1000 / 60; if (i % 100 === 0) k.input({ left: true, right: false, jump: false }); if (i % 100 === 5) k.input({ left: false, right: false, jump: false }); const v = k.frame(now); if (each) each(v.view); } };
    go(h, 960); ok(saved && saved.game, 'lagret av seg selv, uten at noen døde'); eq(h.state.players.map(p => p.seat).join(), '0,1', 'plassene'); eq(notes.filter(v => !/B/.test(v)).join(), '', 'ingen beskjeder');
    const k = mkHost(saved); k.start(null); eq(k.state.level, 22, 'samme brett'); eq(rooms.at(-1).tip, false, 'hintet er sagt'); eq(k.state.seed, h.state.seed, 'samme frø'); k.frame(now); let on = 0, was = -1; go(k, 60 * 200, v => { if (v.demo[0] >= 0 && was < 0) on++; was = v.demo[0]; }); ok(on >= 1, 'demonstrasjonen kom av seg selv'); eq(k.state.deathsTotal, 0, 'ingen dør');
    k.onMessage('g', { type: 'demo' }); ok(k.state.demo.i >= 0, 'spørsmålstegnet viser den med en gang'); k.skip(); eq(k.state.level, 23, 'hoppet over');
  },
  'vert: brett 25 går rett til filmen og premiene, og titlene er med'() {
    while (LEVELS.at(-1).id === 'test5') LEVELS.pop();
    const rooms = [], h = createHost({ name: 'A', char: 1 }, { onRoom: r => rooms.push(r), onNote() {} }); h.attach({ broadcast() {}, send() {}, save: () => ({}), close() {} }); for (let i = 1; i < 10; i++) h.onJoin('g' + i, { name: 'G' + i, char: i }); h.start(24); let now = 1000; h.frame(now);
    const z = h.state.objects.find(o => o.type === 'klokke'); z.st = 3; let k = 0; const phases = new Set(); while (rooms.at(-1).phase !== 'final' && k++ < 60 * 100) { now += 1000 / 60; h.input({ left: false, right: false, jump: k % 20 < 5 }); h.frame(now); phases.add(rooms.at(-1).phase); if (rooms.at(-1).phase === 'film') h.skip(); }
    ok(!phases.has('win'), 'ingen skjerm imellom'); const r = rooms.at(-1); ok(['film', 'final'].includes(r.phase), `havnet i ${r.phase}`); return [...phases].join();
  },
  'titler: ti ulike, etter det hver gjorde mest av'() {
    const none = Array.from({ length: 10 }, (_, i) => ({ id: 'p' + i, did5: {} })), a = skyTitles(none); eq(new Set(a.values()).size, 10, 'ti ulike uten noe talt'); eq(a.get('p0'), 'Morgenfugl', 'den første');
    const all10 = none.map((p, i) => ({ ...p, did5: { dor: 100 + i, bro: 200, hull: 5, takk: i === 3 ? 1 : 0 } })), b = skyTitles(all10); eq(new Set(b.values()).size, 10, 'ti ulike når alle gjorde det samme'); eq(b.get('p3'), 'Sa takk først', 'takk'); eq(new Set(TITLES5).size, TITLES5.length, 'ingen like i lista');
    const s = world5(2, [dress('n0'), knagg('n0', 0, 10, 11), knagg('n1', 1, 30, 11, { last: true })]), find = {}; at(P(s, 0), 10); at(P(s, 1), 20); run(s, 120, {}, () => watchSky(s, id => find[id] ||= {})); ok(find.p0.did5.dor > 10, 'bar døra'); ok(!find.p1?.did5?.dor, 'bare den som bar den');
  },
  'fem brett i verden 5, etter hverandre, sist i spillet'() { eq(LEVELS.filter(l => l.world === 5 && l.id !== 'test5').map(l => l.id).join(), 'letter,tordenhikke,nordlys,jegdor,femminutter', 'brettene'); eq(LEVELS.findIndex(l => l.world === 5), 20, 'det første'); },
};
void createState; void TYPES; void openDoor; void present; void createHost; void createGuest;
if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) {
  let bad = 0; const want = process.argv[2];
  for (const [name, f] of Object.entries(tests)) {
    if (want && !name.includes(want)) continue;
    const t = performance.now(); let text = '', fine = true;
    try { text = await f() || ''; } catch (e) { fine = false; text = e instanceof Fail ? e.message : e.stack; bad++; }
    console.log(`${fine ? 'ok  ' : 'FEIL'} ${name}  (${(performance.now() - t).toFixed(0)} ms) ${text}`);
  }
  console.log(bad ? `${bad} feil` : 'alt i orden');
  process.exit(bad ? 1 : 0);
}
