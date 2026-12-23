// Prøvene hvert brett i verden 5 må bestå (del 12 i planen), likt for alle. Brukes av w5-letter.test.mjs og w5-nordlys.test.mjs:
//   kjor({ ...prover(21, brain, { steps: { navn: s => boolsk } }), 'min egen prøve'() { ... } });
//   node snackpark/test/w5-letter.test.mjs [ord]     bare de prøvene som har ordet i navnet
// steps er stedene på brettet, i rekkefølge. Der går, kommer og sovner folk. holder(s): id-en til en som trengs akkurat nå
// Ingen dør her: alle faller i samme tikk i stedet, og ingen skal bli stående igjen
import assert from 'node:assert/strict';
import { createState, step, addPlayer, removePlayer, snapshot } from '../js/sim.js';
import { createHost } from '../js/host.js';
import { LEVELS } from '../js/levels.js';
import { present, awake, passes } from '../js/folk.js';
import { play5, check5, rng, mk, live, BUDGET } from './bots5.mjs';

const T = 40, hit = (a, b) => Math.min(a.x + a.w, b.x + b.w) > Math.max(a.x, b.x) && Math.min(a.y + a.h, b.y + b.h) > Math.max(a.y, b.y);
export const where = s => `${s.bed}, framgang ${s.best.v}: ` + live(s).map(p => `${p.id} ${(p.x / T).toFixed(1)},${((p.y + p.h) / T).toFixed(1)}`).join(' '), sek = t => (t / 60).toFixed(0) + ' s';

// live: steder der verden ikke står stille når alle sover (slutten på brett 25)
// max: så lenge får et spill vare (tikk). slow: så mye lenger enn uten den kan en som bare roter, få de andre til å vente
export function prover(no, brain, { steps, holder, max = 10 * 3600, slow = 1200, seeds = [1, 2], lift = 1 / 5, minst = 0, helt = 7 * 3600, live = [] } = {}) {
  const L = no - 1, names = Object.keys(steps), stops = Math.min(names.length, LEVELS[no - 1].build(2).objects.filter(o => o.type === 'hvile').length) - 1, play = o => play5(L, { brain, max, ...o }), won = (q, what) => { assert(q.won, `${what}: ikke vunnet på ${sek(q.ticks)}. ${where(q.state)}`); assert.equal(q.state.deathsTotal, 0, 'ingen dør her'); return q; };
  const out = {};
  for (const n of [1, 'alene', 2, 3, 5, 10]) out[`1 alle som er våkne, kommer fram selv: n=${n}`] = () => {
    const r = [];
    for (const seed of seeds) {
      const q = won(play({ n: n === 'alene' ? 2 : n, solo: n === 'alene', seed, net: true, human: { react: 6, lag: 9, noise: 1.5, look: 2600, budget: 520 } }), `frø ${seed}`), many = q.state.players.length;
      assert.equal(q.carried, 0, 'båret inn'); assert.equal(q.tucks, 0, 'lagt i seng'); assert(q.hents <= many * stops * lift, `frø ${seed}: skya hentet ${q.hents} ganger på ${stops} steder`);
      assert.equal(q.net.baselines, 1, 'hele bilder'); assert.deepEqual(q.net.errors, []); assert(q.net.avg <= BUDGET.avg && q.net.max <= BUDGET.max && q.net.full <= BUDGET.full, `nett ${JSON.stringify(q.net)}`);
      assert(q.ticks >= minst && q.ticks <= helt, `frø ${seed}: varte ${sek(q.ticks)}`); r.push(`${sek(q.ticks)}, hentet ${q.hents}, stille ${sek(q.wait)}, nett ${q.net.avg}/${q.net.max}`);
    }
    return r.join(' · ');
  };
  for (const n of [2, 4, 10]) out[`1b en våken en som bare roter, holder ingen igjen: n=${n}`] = () => {
    const r = [], u = 'p' + (n - 1), base = seeds.map(seed => play({ n: n - 1, seed })), calm = Math.max(1200, ...base.map(q => q.wait));      // uten den: det lengste stoppet på alle frøene
    for (const [i, seed] of seeds.entries()) {
      const free = base[i]; let done = 0;
      const q = play({ n, seed, useless: [u], each: s => { if (!done && s.players.every(p => p.done || p.id === u)) { done = s.tick; if (s.players.length > 1) removePlayer(s, u); } } });
      if (q.won) done ||= q.ticks; assert(done, `frø ${seed}: de andre kom ikke fram. ${where(q.state)}`); assert(q.wait <= calm + slow, `ventet ${sek(q.wait)} på ett sted, uten den ${sek(calm)}`); r.push(`${sek(done)} (uten: ${sek(free.ticks)}), lengste stopp ${sek(q.wait)}`);
    }
    return r.join(' · ');
  };
  out['2 én går og én kommer på hvert sted'] = () => {
    const r = [];
    for (const n of [2, 6, 10]) { const join = []; names.forEach((k, i) => { join.push({ at: s => steps[k](s) && s.players.length > 1, remove: 'p' + i }, { at: s => steps[k](s) && s.players.length < n, add: 'q' + (20 + i) }); }); const q = won(play({ n, seed: 3, join }), `n=${n}`); r.push(`${n}: ${sek(q.ticks)}`); }
    return r.join(' · ');
  };
  if (holder) out['2 den som trengs akkurat nå, går, på hvert sted'] = () => {
    const r = [];
    for (const n of [3, 5]) { const did = new Set(), q = won(play({ n: n + names.length, seed: 4, each: s => { for (const k of names) if (!did.has(k) && steps[k](s)) { const h = holder(s); if (h) { did.add(k); removePlayer(s, h); } } } }), `n=${n}`); assert(did.size >= names.length - 1, `gikk bare ved ${[...did]}`); r.push(sek(q.ticks)); }
    return r.join(' · ');
  };
  for (const [i, k] of names.entries()) out[`3 én sovner, og så alle i ett minutt: ${k}`] = () => {
    const r = [];
    for (const n of [2, 5]) {
      let from = 0, still = ''; const q = won(play({ n, seed: 4 + i, max: max + 4800, each(s, M, inp) {
        if (!from && steps[k](s)) from = s.tick; if (!from) return; const t = s.tick - from; delete inp.p0;
        if (t < 4800 + (s.players.some(p => p.ride) ? 0 : 0)) for (const p of s.players) delete inp[p.id];
        if (live.includes(k)) return;                                                    // her går tida selv om alle bare ser på
        if (t === 1300) { assert(!s.players.some(p => awake(s, p)), 'alle sover'); still = [s.clock, s.best.v, s.status].join(); } if (t === 4790) assert.equal([s.clock, s.best.v, s.status].join(), still, 'alt sto stille');
      } }), `n=${n}`); assert(from, 'kom dit'); r.push(`${n}: ${sek(q.ticks - 4800)}, ${q.carried} båret inn`);
    }
    return r.join(' · ');
  };
  out['3 alle unntatt én sovner, og alle sover helt fra starten'] = () => {
    const q = won(play({ n: 5, seed: 6, max: 2 * max, each(s, M, inp) { if (s.tick > 900) for (const p of s.players) if (p.id !== 'p2') delete inp[p.id]; } }), 'bare én våken');
    const r = won(play({ n: 3, seed: 1, max: max + 3600, each(s, M, inp) { if (s.tick < 3600) { for (const id in inp) delete inp[id]; assert(s.status === 'playing' && !s.door.open); } } }), 'sov et minutt'); return `${sek(q.ticks)}, ${q.carried} båret inn · ${sek(r.ticks)}`;
  };
  out['3 rett foran døra: alle sover et minutt, ingenting er vunnet'] = () => { let from = 0; const q = won(play({ n: 3, seed: 2, max: max + 4800, each(s, M, inp) { if (!from && s.door.open) from = s.tick; if (from && s.tick < from + 3600) { for (const p of s.players) delete inp[p.id]; assert.equal(s.status, 'playing'); assert(!s.players.some(p => p.done)); } } }), 'n=3'); assert(from); return sek(q.ticks); };
  out['3 alle faller i samme tikk, på hvert sted'] = () => { const r = []; for (const n of [1, 3, 10]) { const did = new Set(), q = won(play({ n, seed: 7, each(s) { for (const k of names) if (!did.has(k) && steps[k](s)) { did.add(k); for (const p of s.players.filter(present)) if (!p.ride) s.mod.die(s, p, 'fall'); assert.equal(s.status, 'playing'); } } }), `n=${n}`); assert.equal(did.size, names.length, `var ved ${[...did]}`); r.push(`${n}: ${sek(q.ticks)}, ${q.poffs} poff`); } return r.join(' · '); };
  out['4 sjekken: like ting for alle antall, plass til ti, innenfor pakka'] = () => { const q = check5(L); assert.deepEqual(q.errors, []); assert.deepEqual(q.warnings, []); return `nett ${q.net.avg}/${q.net.max}, hele bildet ${q.net.full}`; };
  for (const [seed, n] of [[1, 7], [2, 3]]) out[`5 tolv minutter på måfå, og så rekker de likevel fram: n=${n}`] = () => {
    const s = createState(L, mk(n), { seed }), r = rng(seed * 31), K = {}; let bad = 0;
    for (let t = 0; t < 43200 && s.status !== 'won'; t++) {
      for (const p of s.players) { const k = K[p.id] ||= {}; if (r() < 0.03) { const v = r(); k.left = v < 0.38; k.right = v > 0.6; } k.jump = (t + p.seat * 9) % 60 < 15 && r() < 0.95; }
      if (t % 1500 === 1499) { if (s.players.length < 10 && r() < 0.5) addPlayer(s, { id: 'n' + t, name: 'Ny', char: 1 }); else if (s.players.length > 2) removePlayer(s, s.players[r() * s.players.length | 0].id); }
      step(s, K);
      for (const p of s.players) { assert(Number.isFinite(p.x + p.y + p.vx + p.vy), 'NaN'); if (present(p) && !p.soft && !p.ride) { const w = s.walls.find(o => hit(p, o) && !passes(o, p)); bad = w ? bad + 1 : 0; assert(bad < 3, `tikk ${s.tick}: ${p.id} inni ${w && (w.id || w.kind)} ved ${(p.x / T).toFixed(1)},${(p.y / T).toFixed(1)}`); } }
    }
    if (s.status === 'won') return `vant på måfå på ${sek(s.tick)}`; const v = s.best.v, t0 = s.tick; for (const p of s.players) { p.nap = 0; p.done = false; }
    const q = won(play({ seed, n: s.players.length, state: s, max: t0 + max }), `etter måfå (framgang ${v})`); return `framgang ${v} på måfå, så ${sek(q.ticks - t0)}`;
  };
  out['6 verten laster siden på nytt midt i: fra begynnelsen, samme frø, og hintet kommer ikke igjen'] = () => {
    let saved = null; const rooms = [], host = from => { const h = createHost({ name: 'A', char: 1 }, { onRoom: r => rooms.push(r), onNote() {}, onSave: v => { saved = JSON.parse(JSON.stringify(v)); }, saved: from }); h.attach({ broadcast() {}, send() {}, save: () => ({}), close() {} }); return h; };
    const h = host(), rows = s => JSON.stringify(snapshot(s).objects); h.start(L); const seed = h.state.seed, first = rows(h.state); assert.equal(!!rooms.at(-1).tip, true, 'hintet sies én gang'); for (let i = 0; i < 400; i++) step(h.state, { [h.state.players[0].id]: { right: true } }); assert(saved, 'lagret');
    const k = host(saved); k.start(null); assert.equal(k.state.level, L); assert.equal(k.state.seed, seed); assert.equal(rows(k.state), first, 'helt likt'); assert.equal(!!rooms.at(-1).tip, false, 'hintet er sagt');
  };
  return out;
}

export async function kjor(tests) {
  const want = process.argv.slice(2); let bad = 0, n = 0;
  for (const [name, f] of Object.entries(tests)) if (!want.length || want.some(w => (/^\d/.test(w) ? name.startsWith(w) : name.includes(w)))) { const t = Date.now(); n++; try { const out = await f(); console.log(`ok   ${name}  (${Date.now() - t} ms) ${typeof out === 'string' ? out : ''}`); } catch (e) { bad++; console.log(`FEIL ${name}\n     ${e.stack.split('\n').slice(0, 5).join('\n     ')}`); } }
  console.log(bad ? `${bad} av ${n} feilet` : `${n} prøver, alt i orden`); process.exit(bad ? 1 : 0);
}
export { assert };
