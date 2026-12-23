// Roboter og kontroll for verden 3. Bygger på bots2.mjs (søket, kopien og fingrene er de samme).
//   node snackpark/test/bots3.mjs sjekk            den raske kontrollen av alle brettene i verden 3
//   node snackpark/test/bots3.mjs sjekk 12         bare brett 12
//
// Et brett i verden 3 er samarbeid, så hvert brett skriver sin egen hjerne: brain(s, M) => { id: mål eller trykk }.
//   { x, y?, tol?, jump? }        gå dit (y = føttene), i piksler. Roboten finner veien selv, som i bots2.mjs
//   { keys: { left, right, jump } }  akkurat disse trykkene, LAG tikk for sent slik en gjest har det
//   null                          stå stille
import { createState, step, addPlayer, removePlayer, snapshot } from '../js/sim.js';
import { LEVELS } from '../js/levels.js';
import { passes } from '../js/folk.js';
import { HUMAN, rng, mk, createBot, cx, feet, live, get } from './bots2.mjs';
export * from './bots2.mjs';

const IDLE = { left: false, right: false, jump: false }, hit = (a, b) => Math.min(a.x + a.w, b.x + b.w) > Math.max(a.x, b.x) && Math.min(a.y + a.h, b.y + b.h) > Math.max(a.y, b.y);

// Ett helt spill. Gir { won, ticks, deaths, cps: [tikk da den første / siste var framme ved hvert sjekkpunkt], stuck, state }.
//   solo: én person styrer to på tur. Da får bare M.steer (id) trykk, og hjernen bytter den når den vil (høyst hvert halve sekund).
//   join: [{ at, add: 'p7' } | { at, remove: 'p1' }]. each(s, M): kalles hvert tikk. stuck: noe er galt om ingen kommer videre på 3 minutter
export function play3(level, { n = 3, seed = 1, human = HUMAN, max = 12 * 3600, brain, solo = false, join = [], each } = {}) {
  const s = createState(level, mk(solo ? 2 : n), { solo }), r = rng(seed * 7919 + level * 31 + n), known = new Set(), M = { steer: 'p0' }, bots = new Map(), late = new Map();
  const cps = s.cps.map(() => [null, null]); let last = 0, steer = 'p0', swapAt = -99, stuck = false;
  while (s.status !== 'won' && s.tick < max) {
    for (const j of join) if (j.at === s.tick) { if (j.add) addPlayer(s, { id: j.add, name: j.add, char: Number(j.add.slice(1)) % 12 }); else removePlayer(s, j.remove); }
    const G = brain(s, M) || {}, inp = {};
    if (solo && M.steer !== steer && s.tick - swapAt > 30) { steer = M.steer; swapAt = s.tick; }
    for (const p of s.players) {
      if (p.done || (solo && p.id !== steer)) continue;
      if (!bots.has(p.id)) bots.set(p.id, createBot(p.id, r, human));
      const g = G[p.id], q = late.get(p.id) || Array(human.lag).fill(IDLE); late.set(p.id, q);
      if (g && g.keys) { q.push({ ...IDLE, ...g.keys }); inp[p.id] = q.shift(); bots.delete(p.id); } else inp[p.id] = bots.get(p.id).decide(Object.assign(s, { remains: s.remains || [] }), g || null, known);
    }
    step(s, inp);
    const ps = live(s); if (!ps.length) break;
    cps.forEach((c, i) => { const some = ps.some(p => p.cp >= i), all = ps.every(p => p.cp >= i); if (some && c[0] === null) { c[0] = s.tick; last = s.tick; } if (all && c[1] === null) { c[1] = s.tick; last = s.tick; } });
    if (s.tick - last > 3 * 3600) { stuck = true; break; }
    if (each) each(s, M);
  }
  return { won: s.status === 'won', ticks: s.tick, deaths: s.deathsTotal, per: Object.fromEntries(s.players.map(p => [p.id, p.deaths])), cps, stuck, state: s };
}
export function report3(level, { ns = [1, 2, 3, 5, 10], seeds = 2, solo = true, log = console.log, ...opts } = {}) {
  log(`Brett ${level + 1}: ${LEVELS[level].name}`); const rows = [];
  for (const n of [...ns, ...(solo ? ['alene'] : [])]) for (let seed = 1; seed <= seeds; seed++) {
    const q = play3(level, { ...opts, n: n === 'alene' ? 2 : n, solo: n === 'alene', seed }); rows.push({ n, seed, ...q });
    log(`  n=${n} frø ${seed}: ${q.won ? 'vunnet' : 'IKKE VUNNET ' + live(q.state).map(p => (cx(p) / 40).toFixed(1) + ',' + (feet(p) / 40).toFixed(1) + ':' + p.cp).join(' ')} på ${(q.ticks / 60).toFixed(0)} s, ${q.deaths} fall   sjekkpunkter ${q.cps.map(c => c.map(t => (t === null ? '-' : (t / 60).toFixed(0))).join('-')).join('  ')}`);
  }
  return rows;
}

// Ting som ikke skal kunne være galt i et brett. Gir { errors, warnings }.
export function check3(level) {
  const L = LEVELS[level], errors = new Set(), warnings = new Set(), one = L.build(1), sig = d => d.objects.map(o => o.id + ':' + o.type).join();
  if (!L.market || L.hard || L.world !== 3) errors.add('mangler world: 3, market: true');
  if (!L.hint || L.hint.length > 110) warnings.add('tipset mangler eller er langt');
  for (const q of L.tips || []) for (const k of ['text', 'many', 'solo']) if (q[k] && q[k].length > 85) warnings.add(`langt tips: ${q[k]}`);
  for (let n = 1; n <= 10; n++) {
    const d = L.build(n), ids = d.objects.map(o => o.id), t = d.objects.map(o => o.type), button = c => d.objects.some(o => (o.type === 'button' || o.type === 'drum') && o.color === c);
    if (new Set(ids).size !== ids.length) errors.add('to ting har samme id');
    for (const o of d.objects) { const w = one.objects.find(q => q.id === o.id); if (w && w.type !== o.type) errors.add(`${o.id} bytter type med antall spillere`); if (o.type === 'gate' && !button(o.color)) errors.add(`${o.id}: ingen knapp i samme farge`); if (o.type === 'show' && o.by && !button(o.by)) errors.add(`${o.id}: ingen knapp til by`); }
    for (const r of [...d.solids, ...d.objects]) for (const k of ['x', 'y', 'w', 'h']) if (!Number.isInteger(r[k])) errors.add(`${r.id || r.kind} har ${k}=${r[k]}, ikke hele piksler`);
    if (d.objects.some(o => o.lit) && !t.includes('lantern') && !d.objects.some(o => o.light)) errors.add('steiner i lyset, men ingen lykt');
    for (const o of d.objects) if (o.type === 'ride') { const w = (o.cols || 5) * 42, h = (o.rows || 2) * 40; if (o.w < w || (o.inside && o.h < h + 4)) errors.add(`${o.id}: setene (${w} x ${h} px) får ikke plass`); if (!o.stop) warnings.add(`${o.id}: ingen stop, så ingen kommer av`); if (n >= 1 && (o.rows || 2) * (o.cols || 5) < 10) errors.add(`${o.id}: ikke plass til ti`); }
    // Send alle til hvert sjekkpunkt. Ingen skal falle av, og alle skal ha plass
    d.checkpoints.forEach((c, i) => {
      const s = createState(level, mk(n)), w = `sjekkpunkt ${i} (n=${n})`; for (const p of s.players) { p.cp = i; p.y = s.height + 300; } step(s, {});
      if (s.players.some((p, j) => s.players.slice(j + 1).some(q => hit(p, q)))) errors.add(`${w}: ikke plass til alle`);
      if (s.players.some(p => s.walls.some(o => hit(p, o) && !passes(o, p)))) errors.add(`${w}: noen starter inni en vegg`);
      if (t.includes('ride')) return; const before = s.deathsTotal; for (let k = 0; k < 400; k++) step(s, {});
      if (s.deathsTotal > before) errors.add(`${w}: man faller av å stå der`); if (s.players.some(p => p.cp !== i)) warnings.add(`${w}: noen teller som sjekkpunkt ${s.players.find(p => p.cp !== i)?.cp}`);
    });
  }
  one.checkpoints.forEach((c, i) => { const q = one.checkpoints[i + 1]; if (q && Math.abs(q.x - c.x) > 24 * 40) warnings.add(`${(Math.abs(q.x - c.x) / 40).toFixed(0)} ruter mellom sjekkpunkt ${i} og ${i + 1}`); });
  const s = createState(level, mk(10)); let max = 0; for (let i = 0; i < 1800; i++) { step(s, Object.fromEntries(s.players.map((p, k) => [p.id, { right: (i + k * 31) % 200 < 150, jump: (i + k * 17) % 50 < 6 }]))); if (i % 20 === 0) max = Math.max(max, JSON.stringify({ ...snapshot(s), solids: 0 }).length); }
  if (max > 9000) warnings.add(`bildet er stort: ${max} tegn`);
  return { errors: [...errors], warnings: [...warnings] };
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) {
  let bad = 0;
  LEVELS.forEach((L, i) => { if (L.world !== 3 || (process.argv[3] && Number(process.argv[3]) !== i + 1)) return; const q = check3(i); bad += q.errors.length; console.log(`Sjekk ${i + 1} ${L.name}: ${q.errors.length ? 'FEIL ' + q.errors.join('; ') : 'i orden'}${q.warnings.length ? '   (obs: ' + q.warnings.join('; ') + ')' : ''}`); });
  process.exit(bad ? 1 : 0);
}
