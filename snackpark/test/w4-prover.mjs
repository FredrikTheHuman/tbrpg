// Prøvene hvert brett i verden 4 må bestå (del 12 i planen), likt for alle brett. Brukes av w4-<id>.test.mjs:
//   import { prover, kjor } from './w4-prover.mjs';
//   kjor({ ...prover(16, brain), 'min egen prøve'() { ... } });
//   node snackpark/test/w4-fikset.test.mjs [ord]     bare de prøvene som har ordet i navnet
// brain bør være en rask hjerne som svarer med { keys }. Søkeroboten bruker flere minutter på ti stykker.
import assert from 'node:assert/strict';
import { createState, step, addPlayer, removePlayer, snapshot } from '../js/sim.js';
import { createHost } from '../js/host.js';
import { LEVELS } from '../js/levels.js';
import { present, awake } from '../js/folk.js';
import { play4, check4, rng, mk, live, BUDGET } from './bots4.mjs';

const T = 40, R = { right: true }, hit = (a, b) => Math.min(a.x + a.w, b.x + b.w) > Math.max(a.x, b.x) && Math.min(a.y + a.h, b.y + b.h) > Math.max(a.y, b.y);
const where = s => live(s).map(p => `${p.id} ${(p.x / T).toFixed(1)},${((p.y + p.h) / T).toFixed(1)}`).join(' '), sek = t => (t / 60).toFixed(0) + ' s';
const levelOf = no => no - 1;

// max: så lenge får et spill vare (tikk). deaths: høyeste antall netter per person. wait: lengste ventetid på en som ikke hjelper til
export function prover(no, brain, { max = 5 * 3600, deaths = 25, wait = 40 * 60, useless = brain, skipUseless = [] } = {}) {
  const L = levelOf(no), play = (o) => play4(L, { brain, max, ...o }), won = (q, what) => { assert(q.won, `${what}: ikke vunnet på ${sek(q.ticks)}: ${where(q.state)}, seng ${q.state.bed}`); return q; };
  const beds = LEVELS[L].build(1).objects.filter(o => o.type === 'bed').map(o => o.id);
  return {
    'alle som er våkne, kommer fram: 1, 2, 3, 5, 10 og alene, to frø'() {
      const out = [];
      for (const n of [1, 2, 3, 5, 10, 'alene']) for (const seed of [1, 2]) {
        const q = won(play({ n: n === 'alene' ? 2 : n, solo: n === 'alene', seed, net: true }), `n=${n} frø ${seed}`), many = q.state.players.length;
        assert(q.carried === 0, `n=${n} frø ${seed}: ${q.carried} ble båret inn`); assert(q.tucks <= many / 5, `n=${n}: ${q.tucks} båret i seng`); assert(Math.max(...Object.values(q.per)) <= deaths, `n=${n}: ${JSON.stringify(q.per)}`);
        assert.equal(q.net.baselines, 1, 'hele bilder'); assert.deepEqual(q.net.errors, []); assert(q.net.avg <= BUDGET.avg && q.net.max <= BUDGET.max, `nett ${JSON.stringify(q.net)}`); out.push(`${n}: ${sek(q.ticks)} ${q.deaths}`);
      }
      return out.join(' · ');
    },
    'en våken en som ikke hjelper til, holder ingen igjen'() {
      const out = [];
      for (const n of [2, 3, 5, 10].filter(n => !skipUseless.includes(n))) for (const seed of [1, 2]) {
        const u = 'p' + (n - 1); let done = 0;
        const q = play({ n, seed, useless: [u], brain: useless, each: s => { if (!done && s.players.every(p => p.done || p.id === u)) { done = s.tick; removePlayer(s, u); } } });
        assert(done, `n=${n} frø ${seed}: de andre kom ikke fram: ${where(q.state)}`); assert(q.wait <= wait, `n=${n}: ventet ${sek(q.wait)} på ett sted`); out.push(`${n}: ${sek(done)}, lengste stopp ${sek(q.wait)}`);
      }
      return out.join(' · ');
    },
    'den med nøkkelen bare surrer rundt: etter 20 sekunder kan en venn ta den'() {
      const out = [];
      for (const n of [2, 5]) { let who = '', at = 0, over = 0; won(play({ n, seed: 4, each: (s, M, inp) => { const h = s.players.find(p => p.hasKey); if (!who && h) { who = h.id; at = s.tick; } if (who && !over && h && h.id !== who) over = s.tick - at; if (who && !over && h && s.tick - at >= 1320 && s.tick % 60 === 0) { const q = s.players.find(p => p.id !== who); Object.assign(q, { x: h.x, y: h.y, vx: 0, vy: 0, sup: null, nap: 0 }); q.j++; } if (who && !s.door.open && inp[who]) inp[who] = { left: s.tick % 60 < 30, right: s.tick % 60 >= 30 }; } }), `n=${n}`); assert(over, 'nøkkelen skiftet hånd'); assert(over < 40 * 60, `etter ${sek(over)}`); out.push(`${n}: etter ${sek(over)}`); }
      return out.join(' · ');
    },
    'én går og én kommer ved hver seng, og den med nøkkelen går'() {
      for (const n of [2, 4, 10]) for (let k = 0; k < beds.length; k++) {
        const at = s => s.bed === beds[k] && s.tick > 60, q = won(play({ n, seed: k + 1, join: [{ at, remove: 'p1' }, { at: s => at(s) && s.tick % 90 === 0, add: 'q' + k }] }), `n=${n} ved ${beds[k]}`); assert(q.state.players.length === n, 'like mange');
      }
      for (const n of [2, 5]) { let gone = ''; won(play({ n, seed: 3, each: s => { const h = !gone && s.players.find(p => p.hasKey); if (h) { gone = h.id; removePlayer(s, h.id); } } }), `n=${n}, nøkkelen går`); assert(gone, 'noen hadde nøkkelen'); }
    },
    'noen sovner: ved hver seng, med nøkkelen, og alle unntatt én'() {
      const out = [];
      for (const n of [2, 5]) for (let k = 0; k < beds.length; k++) { const q = won(play({ n, seed: k + 1, join: [{ at: s => s.bed === beds[k] && s.tick > 90, sleep: 'p1' }] }), `n=${n}, p1 sovner ved ${beds[k]}`); assert.equal(q.state.players.filter(p => p.done).length, n); }
      for (const n of [2, 4]) { let who = ''; const q = won(play({ n, seed: 2, each: (s, M, inp) => { const h = !who && s.players.find(p => p.hasKey); if (h) who = h.id; if (who) inp[who] = {}; } }), `n=${n}, den med nøkkelen sovner`); out.push(sek(q.ticks)); }
      won(play({ n: 5, seed: 1, join: ['p1', 'p2', 'p3', 'p4'].map((sleep, i) => ({ at: s => s.bed === beds[1] && s.tick > 60 + i * 20, sleep })) }), 'alle unntatt én sover'); return out.join(' ');
    },
    'alle sover et minutt, i starten og rett før døra: ingenting er vunnet, og så går det videre'() {
      for (const n of [1, 3]) {
        let from = 0; const q = won(play({ n, seed: 1, each: (s, M, inp) => { const h = s.players.find(p => p.hasKey); if (!from && h && Math.abs(h.x - s.door.x) < 8 * T) from = s.tick; if (s.tick < 3600 || (from && s.tick < from + 3600)) { for (const id in inp) inp[id] = {}; assert(s.status === 'playing' && !s.door.open, 'ingenting skjer av seg selv'); } } }), `n=${n}`); assert(q.ticks > 7200, 'sov to ganger'); assert(from, 'kom til døra');
      }
    },
    'alle dør i samme tikk, ved hver seng'() {
      for (const n of [1, 3, 10]) for (let k = 0; k < beds.length; k++) { let did = false; const q = won(play({ n, seed: 2, each: s => { if (!did && s.bed === beds[k] && s.tick > 100) { did = true; for (const p of s.players) if (present(p)) s.mod.die(s, p, 'h_teppe'); } } }), `n=${n} ved ${beds[k]}`); assert(did && q.deaths >= n); }
    },
    'sjekken: like ting for alle antall, plass til ti, kort vei tilbake, innenfor pakka'() {
      const q = check4(L); assert.deepEqual(q.errors, []); assert.deepEqual(q.warnings, []); for (let i = 1; i < beds.length; i++) assert(LEVELS[L].build(1).objects.find(o => o.id === beds[i])); return `nett ${q.net.avg}/${q.net.max}, hele bildet ${q.net.full}`;
    },
    'tolv minutter på måfå: ingen havner et umulig sted, og ingen sitter fast'() {
      const s = createState(L, mk(6), { seed: 5 }), r = rng(no * 97), K = {}, long = {}; let bad = 0;
      for (let t = 0; t < 12 * 3600 && s.status !== 'won'; t++) {
        if (t % 5400 === 5399) { const next = beds[Math.min(beds.length - 1, beds.indexOf(s.bed) + 1)]; s.bed = next; for (const p of s.players) if (present(p)) s.mod.home(s, p); }            // videre, så hele brettet blir prøvd
        for (const p of s.players) { const q = K[p.id] ||= {}; if (r() < 0.03) { const v = r(); q.left = v < 0.3; q.right = v > 0.42; } q.jump = r() < 0.04 ? !q.jump : q.jump; }
        step(s, K);
        for (const p of s.players) {
          assert(Number.isFinite(p.x + p.y + p.vx + p.vy), 'tall'); if (!present(p)) { long[p.id] = null; continue; }
          const w = !p.soft && !p.carry && s.walls.some(o => hit(p, o) && !(o.pass !== undefined && o.pass >> p.seat & 1)); bad = w ? bad + 1 : bad; assert(bad < 3, `tikk ${s.tick}: ${p.id} er inni en vegg ved ${where(s)}`);
          const q = long[p.id]; if (!q || Math.abs(q.x - p.x) > 60 || Math.abs(q.y - p.y) > 60) long[p.id] = { x: p.x, y: p.y, t: s.tick }; else assert(s.tick - q.t < 3600, `${p.id} sitter fast ved ${(p.x / T).toFixed(1)}, ${(p.y / T).toFixed(1)}`);
        }
      }
      return `${sek(s.tick)}, ${s.deathsTotal} netter, seng ${s.bed}`;
    },
    'verten lastes på nytt midt i: brettet fra begynnelsen, samme frø, og hintet kommer ikke igjen'() {
      let saved = null; const rooms = [], host = from => { const h = createHost({ name: 'A', char: 1 }, { onRoom: r => rooms.push(r), onNote() {}, onSave: v => { saved = JSON.parse(JSON.stringify(v)); }, saved: from }); h.attach({ broadcast() {}, send() {}, save: () => ({}), close() {} }); return h; };
      const h = host(), rows = s => JSON.stringify(snapshot(s).objects); h.start(L); const seed = h.state.seed, first = rows(h.state); assert.equal(rooms.at(-1).tip, true, 'hintet sies én gang'); for (let i = 0; i < 400; i++) step(h.state, { [h.state.players[0].id]: R }); assert(saved, 'lagret');
      const k = host(saved); k.start(null); assert.equal(k.state.level, L); assert.equal(k.state.seed, seed); assert.equal(rows(k.state), first, 'helt likt'); assert.equal(rooms.at(-1).tip, false, 'hintet er sagt');
    },
  };
}

export function kjor(tests) {
  const word = process.argv[2] || ''; let bad = 0, n = 0;
  for (const [name, f] of Object.entries(tests)) if (name.includes(word)) { const t = Date.now(); n++; try { const out = f(); console.log(`ok   ${name}  (${Date.now() - t} ms) ${typeof out === 'string' ? out : ''}`); } catch (e) { bad++; console.log(`FEIL ${name}\n     ${e.stack.split('\n').slice(0, 6).join('\n     ')}`); } }
  console.log(bad ? `${bad} av ${n} feilet` : `${n} prøver, alt i orden`); process.exit(bad ? 1 : 0);
}
export { assert, levelOf, where, addPlayer, awake };
