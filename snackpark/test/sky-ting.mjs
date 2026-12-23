// Bånd, dør, hull, hikk og sol: gråboksene til sky.test.mjs, og det brettbyggerne trenger for å prøve sine egne ting.
//   world5(n, ting, mer)       et lite brett med flat grunn på rute 11 og en hvileplass ytterst til venstre (r0)
//   carry(s, …)                to eller flere som klatrer på hverandres bånd, slik folk gjør det
import { createState, step } from '../js/sim.js';
import { LEVELS } from '../js/levels.js';
import { present, awake } from '../js/folk.js';
import * as K from '../js/w5/kit.js';

export const T = 40;
export const mk = (n, a = 0) => Array.from({ length: n }, (_, i) => ({ id: 'p' + (i + a), name: 'Snack ' + (i + a), char: (i + a) % 12 }));
export const RIGHT = { right: true }, LEFT = { left: true }, JUMP = { jump: true };
export const P = (s, i) => s.players.find(p => p.id === 'p' + i), obj = (s, id) => s.objects.find(o => o.id === id);
export const at = (p, x, y = 11) => Object.assign(p, { x: Math.round(x * T - p.w / 2), y: Math.round(y * T) - p.h, vx: 0, vy: 0, rx: 0, ry: 0, sup: null, j: p.j + 1 });
export const all = (s, k) => Object.fromEntries(s.players.map(p => [p.id, k]));
export const X = p => (p.x + p.w / 2) / T, Y = p => (p.y + p.h) / T;
export const run = (s, n, keys = {}, each) => { for (let i = 0; i < n; i++) { step(s, typeof keys === 'function' ? keys(i) : keys); if (each) each(i); } return s; };
export const heard = (s, n, keys, type) => { let k = 0; run(s, n, keys, () => { k += s.events.filter(e => e.type === type).length; }); return k; };

export function world5(n, objects = [], { solo, w = 60, h = 20, solids, seed, rest = 11, door = K.door(56, 11), ...more } = {}) {
  LEVELS.push({ id: 'test5', name: 'test', world: 5, width: w * T, height: h * T, demos: [{ from: 0, to: 999, keys: [[0, 3, 11, 'walk'], [240, 8, 11, 'stand']] }], ...more, build: k => ({
    solids: solids || [K.ground(0, 11, w, h)], objects: [...(rest ? [K.hvile('r0', 0, rest, 10, { as: 'grunn' })] : []), ...(typeof objects === 'function' ? objects(k) : objects)], door, checkpoints: [] }) });
  return createState(LEVELS.length - 1, mk(n), { solo, seed });
}

// ---------- fingre med plan, uten søk ----------
// Gå til x (ruter) langs gulvet, og hopp når jump er sann og man står. Holder hoppet inne til toppen
export const walk = (p, x, jump = false, tol = 0.12, lag = 0) => { const at = X(p) + (p.vx || 0) * lag / 60 / T; return { right: at < x - tol, left: at > x + tol, jump: jump && (p.ground || p.vy < 0) }; };
// Det samme for hjernene i test/brains/: play4 lar hvert trykk komme noen tikk for sent, så de må slippe litt før
// og nær målet tar de ett lite steg om gangen, som en tommel gjør
const taps = new WeakMap();
export const stroll = (p, x, jump, tol = 0.12) => { const k = walk(p, x, jump, tol, 7), d = Math.abs(X(p) - x), n = (taps.get(p) || 0) + 1; taps.set(p, n); if (!p.sup || d > 0.9 || k.jump) return k; const on = n % 18 < 4 && d > tol; return { ...k, right: on && X(p) < x, left: on && X(p) > x }; };

// Står noen i veien, hopper man over dem, slik folk gjør. Kalles til slutt, med G ferdig fylt ut. M: hukommelsen til hjernen
export function overHeads(s, M, G, ps, after = 14) {
  const U = M.over ||= { n: {}, hop: {}, dir: {}, x: {} };
  for (const p of ps) {
    const k = G[p.id]?.keys; if (!k) { U.n[p.id] = 0; continue; }
    const was = U.x[p.id] ?? p.x; U.x[p.id] = p.x;
    if (Math.abs(p.x - was) > 1) U.n[p.id] = 0; else if ((k.left || k.right) && p.ground) U.n[p.id] = (U.n[p.id] || 0) + 1;
    if (U.n[p.id] > after + p.seat % 3 * 5 && !U.hop[p.id]) { U.hop[p.id] = 40; U.n[p.id] = 0; U.dir[p.id] = k.left ? -1 : 1; }
    if (U.hop[p.id] > 0) { U.hop[p.id]--; G[p.id] = { keys: { jump: U.hop[p.id] > 14, left: U.dir[p.id] < 0, right: U.dir[p.id] > 0 } }; }
  }
}

// Klatre på hverandres bånd opp til gulvet top (ruter), rundt midten x. Svarer med tastene for dette tikket. M: et tomt objekt som huskes.
// Slik gjør folk det: en hopper rett opp og blir stående. En venn går opp på båndet og hopper derfra. Så bytter de. react: tikk før noen reagerer
export function climb(s, M, ps, { x, top, react = 20, lag = 0 }) {
  const step = lag ? stroll : walk;
  const K2 = {}, mine = seat => s.objects.filter(o => o.type === 'band' && +o.id.slice(1) >> 1 === seat && o.st === 2).sort((a, b) => b.m.ord - a.m.ord)[0];
  M.t = (M.t || 0) + 1; if (M.a === undefined) { M.a = 0; M.k = 0; M.w = react; }
  const list = ps.filter(p => Y(p) > top + 0.1).slice(0, 2); if (list.length < 2) return K2;
  const a = list[M.a % 2], b = list[(M.a + 1) % 2], next = k => { M.k = k; M.w = react; M.since = M.t; };
  if (M.w > 0) { M.w--; return K2; }
  if (M.t - (M.since || 0) > 700) { M.a++; next(0); return K2; }                                    // gikk ikke: bytt, og prøv på nytt
  if (M.k === 0) { K2[a.id] = step(a, x); K2[b.id] = step(b, x + 1.6); if (Math.abs(X(a) - x) < 0.15 && a.ground && b.ground && Math.abs(X(b) - x - 1.6) < 0.2) next(1); }
  else if (M.k === 1) { if (!a.ground) M.up = true; if (!a.ground || !M.up) K2[a.id] = JUMP; else { M.up = false; next(2); } }
  else if (M.k === 2) {                                                                              // b opp på båndet til a
    const o = mine(a.seat); if (!o || !o.steps.length) { next(0); return K2; }
    const hi = o.steps.reduce((q, r) => (r.y < q.y ? r : q)), hx = (hi.x + 17) / T;
    if (b.ground && b.y + b.h <= hi.y + 1) { next(3); return K2; }
    const free = !b.ground && b.y + b.h < hi.y + 6;
    K2[b.id] = { ...step(b, b.ground && b.y + b.h > hi.y + 60 && Math.abs(X(b) - hx) < 1 ? hx + 1.3 : hx, true), ...(b.ground && Math.abs(X(b) - hx) > 1.45 ? { jump: false } : {}) }; void free;
  } else if (M.k === 3) {                                                                            // og videre derfra
    K2[b.id] = step(b, x, true, 0.4); if (b.ground && b.y + b.h > Y(b) * T - 1 && M.t - M.since > 30 && !b.held) { if (Y(b) > top + 0.1) { M.a++; next(0); } }
  }
  return K2;
}
void present; void awake;
