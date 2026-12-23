// Brett 19, «Ikke løp!»: alle kravene i planen, og det som er eget for anda.
//   node snackpark/test/w4-ikkelop.test.mjs [ord …]
import { createState, step } from '../js/sim.js';
import { present, awake } from '../js/folk.js';
import { TURN, GRACE } from '../js/hotel/and.js';
import { mk, HUMAN } from './bots4.mjs';
import { krav, kjor, ok, eq } from './w4-krav.mjs';

const T = 40, F = 12, get = (s, id) => s.objects.find(o => o.id === id), X = p => (p.x + p.w / 2) / T, some = (a, b) => s => s.players.some(p => present(p) && X(p) > a && X(p) < b);
const steps = { blikket: some(14, 20), bassenget: some(38, 41), 'midt i lyset': some(46, 54), flaskene: s => get(s, 'a3').look === 2 && get(s, 'a3').st === 2, nebbet: s => s.players.some(p => p.sup?.id === 'nebb'), 'løpet': s => get(s, 'jakt').m.a === 2, 'ved døra': some(176, 196) };
const { tests, play, won, ix, sek } = await krav('ikkelop', { steps });
const RIGHT = { right: true }, all = (s, k) => Object.fromEntries(s.players.map(p => [p.id, k]));
const put = (s, p, x, y = F) => { Object.assign(p, { x: Math.round(x * T - p.w / 2), y: Math.round(y * T) - p.h, vx: 0, vy: 0, sup: null, away: 0, then: '', safe: 0 }); };
const lone = (n, x, seed = 1) => { const s = createState(ix, mk(n), { seed }); s.players.forEach((p, i) => put(s, p, x - i * 0.95)); return s; };

tests['anda: de som slipper ved det første pipet, blir aldri tatt, heller ikke med 160 ms ekstra'] = () => {
  const out = []; for (const lag of [HUMAN.lag, HUMAN.lag + 10]) for (const n of [1, 2, 5]) { const by = {}, q = won(play({ n, seed: 11, human: { ...HUMAN, lag }, each(s, M) { M.react = 6 + (lag - HUMAN.lag); for (const e of s.events) if (e.type === 'stay') by[e.cause] = (by[e.cause] || 0) + 1; if (s.events.some(e => e.type === 'spyl') && get(s, 'jakt').m.a === 0) by.anda = 1; } }), `n=${n} lag ${lag}`); ok(!by.anda, `n=${n}, ${lag} tikk: tatt i lyset`); out.push(sek(q.ticks)); } return out.join(' ');
};
tests['anda: en finger som er 0,1 s for sen, er tilgitt. En som holder, er ikke, og små rykk hjelper ikke'] = () => {
  const go = f => { const s = lone(1, 16), a = get(s, 'a1'); let k = 0; for (let t = 0; t < 230; t++) { const solid = a.look === -1 && a.st === 2; if (solid) k++; step(s, { p0: f(k, solid) ? RIGHT : {} }); } return s.deathsTotal; };
  eq(go(k => k > 0 && k <= 6), 0, 'seks tikk'); eq(go((k, on) => on && k > 5 && k < 40), 1, 'holder'); eq(go((k, on) => on && k % 7 < 5), 1, 'rykker'); eq(go(() => false), 0, 'står stille');
};
tests['anda: aldri mer enn takes i ett blikk, og minst 20 tikk imellom'] = () => {
  for (const [n, most] of [[2, 1], [4, 2], [10, 3]]) { const s = lone(n, 20.4), a = get(s, 'a1'), at = []; for (let t = 0; t < 228; t++) { step(s, all(s, a.look === -1 && a.st === 2 ? { jump: t % 40 < 30 } : {})); for (const e of s.events) if (e.type === 'spyl') at.push(s.tick); } eq(at.length, most, `n=${n}`); ok(at.every((t, i) => !i || t - at[i - 1] >= 20), 'for tett'); }
};
tests['anda: varselet er minst 1,3 s, hver gang og på hver av dem'] = () => {
  let least = 999; for (const n of [1, 3]) for (const seed of [1, 2]) { const was = {}, from = {}; play({ n, seed, each(s) { for (const id of ['a1', 'a2', 'a3']) { const o = get(s, id); if (o.look !== was[id]) { was[id] = o.look; from[id] = s.clock; } if (o.st === 2) { least = Math.min(least, s.clock - from[id]); from[id] = -1e9; } } } }); } ok(least >= TURN + GRACE, 'bare ' + least + ' tikk'); return `${least} tikk`;
};
tests['anda: den som sover, blir aldri tatt, og den som står stille i lyset, sovner ikke'] = () => {
  const s = lone(2, 17); s.players[0].nap = 400; let n = 0; for (let t = 0; t < 900; t++) { step(s, { p1: t < 2 ? RIGHT : {} }); n += s.deathsTotal; } eq(n, 0, 'netter'); const u = lone(1, 46); for (let t = 0; t < 700; t++) step(u, t < 3 ? { p0: RIGHT } : {}); ok(awake(u, u.players[0]), 'våken i lyset etter 11 s');
};
tests['bassenget: å løpe gjennom lurer henne ikke, å leke der gjør. Hun blir lei etter fem sekunder'] = () => {
  const s = lone(2, 36), a = get(s, 'a2'); put(s, s.players[1], 35); let fooled = 0; for (let t = 0; t < 58; t++) { step(s, { p0: RIGHT, p1: {} }); if (a.st === 3) fooled++; } eq(fooled, 0, 'løp gjennom');
  const u = lone(2, 39.3), b = get(u, 'a2'); put(u, u.players[1], 36); let on = 0, longest = 0; for (let t = 0; t < 900; t++) { step(u, { p0: { jump: t % 40 < 12 } }); on = b.st === 3 ? on + 1 : 0; longest = Math.max(longest, on); } eq(longest, 300, 'så lenge er hun lurt'); eq(u.deathsTotal, 0, 'netter');
};
tests['bassenget: mens hun stirrer på det, rekker man over med god margin'] = () => {
  const s = lone(2, 39.3), p = s.players[1]; put(s, p, 36.6); let from = 0, t = 0; for (; t < 900 && X(p) < 59.3; t++) { if (!from && get(s, 'a2').st === 3) from = t + 30; step(s, { p0: { jump: t % 40 < 12 }, p1: from && t > from ? RIGHT : {} }); } eq(s.deathsTotal, 0, 'netter'); ok(X(p) >= 59.3, 'over'); return `${t - from} tikk`;
};
tests['nebbet: én som bruker tre sekunder på hver tur mellom bassengene, og én oppå'] = () => {
  const s = lone(2, 94.3), [a, b] = s.players; put(s, b, 97.8, F - 2); let t = 0, w = 0; for (; t < 2400 && s.key.holder === null; t++) { const far = X(a) < 105; w = X(a) > 96 && X(a) < 97 ? w + 1 : w; step(s, { p0: t < 120 ? { jump: t % 40 < 12 } : far && !(w > 0 && w < 180 && X(a) < 97 && X(a) > 96) ? RIGHT : { jump: t % 40 < 12 }, p1: b.y < 6.2 * T && b.sup ? { right: X(b) < 102.3, left: X(b) > 102.8, jump: t % 50 < 10 } : {} }); } eq(s.key.holder, 'p1', 'nøkkelen'); eq(s.deathsTotal, 0, 'hun tar ingen her'); return sek(t);
};
tests['nebbet: den som står der og venter på et plask, sovner ikke'] = () => {
  const s = lone(2, 94.3), p = s.players[1]; put(s, p, 97.8, F - 2); for (let t = 0; t < 1000; t++) step(s, { p0: t < 900 && t % 40 < 3 ? { left: true } : {} }); ok(p.sup?.id === 'nebb', 'står på nebbet'); ok(awake(s, p), 'våken etter 16 s');
};
tests['flaskene: hun bøyer seg ned flere ganger på veien, og alltid med varsel'] = () => {
  const s = lone(1, 73), a = get(s, 'a3'), p = s.players[0]; let n = 0, was = 0, t = 0; for (; t < 2400 && X(p) < 86.5; t++) { if (a.look === 2 && was !== 2) n++; was = a.look; step(s, { p0: a.look === 2 ? {} : RIGHT }); } eq(s.deathsTotal, 0, 'netter'); ok(n >= 2, `bare ${n}`); return `${n} ganger, ${sek(t)}`;
};
tests['løpet: ni gode, og én som snubler i hver flaske. Alle inne innen 90 s'] = () => {
  const out = []; for (const late of [40, 90, 400]) { let from = 0; const q = won(play({ n: 10, seed: 12, net: true, each(s, M) { M.clumsy = { p9: late }; if (!from && get(s, 'jakt').m.a) from = s.tick; } }), `somler ${late}`); ok(q.ticks - from < 5400, sek(q.ticks - from)); ok(q.net.avg <= 900 && q.net.max <= 1150, 'nett'); out.push(`${late}: ${sek(q.ticks - from)}, ${q.state.players.find(p => p.id === 'p9').caught} ganger tatt`); } return out.join(' · ');
};
tests['løpet: hun holder seg nær den siste, men tar ingen som løper'] = () => {
  let near = 1e9, sum = 0, k = 0; const q = won(play({ n: 4, seed: 13, each(s) { const j = get(s, 'jakt'); if (j.m.a !== 2 || j.x < 112 * T) return; const g = Math.min(...s.players.filter(p => present(p) && !p.done && p.x < 186 * T).map(p => p.x)) - j.x - j.w; if (g < 1e6) { near = Math.min(near, g); sum += g; k++; } } }), 'løpet'); eq(q.state.players.reduce((n, p) => n + p.caught, 0), 0, 'tatt'); ok(sum / k < 9 * T, `for langt bak: ${(sum / k / T).toFixed(1)} ruter`); return `nærmest ${(near / T).toFixed(1)} ruter, ${(sum / k / T).toFixed(1)} i snitt`;
};
tests['alle sover unntatt én, i hver sone'] = () => { const out = []; for (const [k, f] of Object.entries(steps)) { const q = won(play({ n: 4, seed: 14, max: 15 * 3600, each(s, M, inp) { if (f(s)) M.zz = true; if (M.zz) for (const p of s.players) if (p.id !== 'p2') delete inp[p.id]; } }), k); out.push(sek(q.ticks)); } return out.join(' '); };
await kjor(tests);
