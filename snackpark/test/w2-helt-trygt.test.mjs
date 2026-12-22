// Brett 6, «Helt trygt»: kan det vinnes, hvor hardt er det, og kan det gå i stå? Trykker bare venstre, høyre og hopp.
//   node snackpark/test/w2-helt-trygt.test.mjs                alt, i deler på under et minutt hver:
//   node snackpark/test/w2-helt-trygt.test.mjs regler         porten, sovende venner og den rosa knappen
//   node snackpark/test/w2-helt-trygt.test.mjs strekk         hver strekning alene: hvor ofte går ett forsøk bra?
//   node snackpark/test/w2-helt-trygt.test.mjs spill 1,2,3    hele spill med så mange spillere
//   node snackpark/test/w2-helt-trygt.test.mjs heng           folk som går, kommer, sover, snur og dør samtidig
// Verktøyene brukes også av w2-rullebandet.test.mjs.
import { createState, step, addPlayer, removePlayer } from '../js/sim.js';
import { LEVELS } from '../js/levels.js';
import { createBot, brain, mk, rng, cx, feet, live, get, check, T } from './bots2.mjs';

// Vanlige folk på telefon: ser alt litt sent, og bommer med en tidel. HUMAN i bots2.mjs er en som er god i spill.
export const FOLK = { lag: 8, react: 14, noise: 6, look: 700, budget: 260 };
const all = s => new Set(s.objects.map(o => o.id));
const idle = { left: false, right: false, jump: false };
const add = (o, k, n = 1) => { o[k] = (o[k] || 0) + n; };

// Ett forsøk alene fra sjekkpunkt i: går det bra, eller dør man, og av hva? first: vet ingenting om fellene.
export function attempt(level, i, seed, { first = false, human = FOLK, think = brain, max = 2400 } = {}) {
  const s = createState(level, mk(1)), r = rng(seed * 613 + i * 77), p = s.players[0];
  s.gcp = i; s.tick = r() * 900 | 0; p.y = s.height + 200; step(s, {}); p.deaths = 0;
  if (s.key && s.keyCp < i) { s.keyCp = i; s.key.x = s.cps[i].x; s.key.y = s.cps[i].y; s.key.loose = true; }
  for (let k = 0; k < 130; k++) step(s, {});
  const bot = createBot(p.id, r, human), known = first ? new Set() : all(s), M = {}, t0 = s.tick;
  while (s.tick - t0 < max && s.gcp === i && s.status === 'playing') {
    step(s, { p0: bot.decide(s, think(s, M)[p.id], known) });
    const e = s.events.find(q => q.type === 'die' || q.type === 'fall'); if (e) return { cause: e.cause, x: e.x / T, ticks: s.tick - t0 };
  }
  return { ok: s.gcp > i || s.status === 'won', cause: 'sto fast', x: cx(p) / T, ticks: s.tick - t0 };
}
export function stretches(level, { tries = 40, log = console.log, ...opts } = {}) {
  return createState(level, mk(1)).cps.map((c, i) => {
    const row = [false, true].map(first => {
      let won = 0, ticks = 0; const why = {};
      for (let k = 1; k <= (first ? tries / 2 : tries); k++) { const q = attempt(level, i, k, { ...opts, first }); if (q.ok) { won++; ticks += q.ticks; } else add(why, `${q.cause}@${q.x.toFixed(0)}`); }
      return { odds: won / (first ? tries / 2 : tries), sec: ticks / 60 / (won || 1), why };
    });
    const list = w => Object.entries(w).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => `${k} ${v}`).join(', ');
    log(`  fra sjekkpunkt ${i}: ${Math.round(row[0].odds * 100)} % når fellene er kjent (${row[0].sec.toFixed(1)} s; ${list(row[0].why)}), ${Math.round(row[1].odds * 100)} % første gang (${list(row[1].why)})`);
    return row;
  });
}

// Et helt spill. think: brain. hand(s, p, M): trykk for den som har en egen jobb, ellers undefined.
// each(s, M): alt annet som skjer, for eksempel at noen går. Den som er i M.asleep, trykker aldri på noe.
export function game(level, { n = 3, seed = 1, human = FOLK, max = 20 * 3600, think = brain, hand, each } = {}) {
  const s = createState(level, mk(n)), r = rng(seed * 7919 + level * 31 + n), bots = new Map(), known = new Set(), M = { asleep: new Set() };
  const parts = s.cps.map(() => ({ ticks: 0, deaths: 0, causes: {} })); let stuck = 0, last = 0;
  while (s.status !== 'won' && s.tick < max && s.players.length) {
    const G = think(s, M), inp = {}, at = parts[s.gcp];
    for (const p of live(s)) {
      if (M.asleep.has(p.id)) continue;
      if (!bots.has(p.id)) bots.set(p.id, createBot(p.id, r, human));
      const own = hand && hand(s, p, M, G[p.id]); const q = inp[p.id] = { ...(own || bots.get(p.id).decide(s, G[p.id], known)) };
      // To som går rett mot hverandre, blir stående og dytte. Da hopper folk etter et øyeblikk, og det gjør disse også.
      const w = (M.push ||= {})[p.id] ||= { x: p.x, k: 0 }; if ((q.left || q.right) && p.x === w.x) w.k++; else w.k = 0; w.x = p.x; if (w.k > 45 && w.k % 50 < 12) q.jump = true;
    }
    step(s, inp); at.ticks++;
    for (const e of s.events) if (e.type === 'die' || e.type === 'fall') { at.deaths++; add(at.causes, `${e.cause}@${(e.x / T / 2 | 0) * 2}`); }
    for (const o of s.objects) if (o.f && !known.has(o.id) && (o.type === 'crumble' ? o.st === 2 : o.st > 0) && s.players.some(p => Math.abs(p.x - o.x) < 600)) known.add(o.id);
    if (each) each(s, M);
    const now = s.gcp * 100 + s.players.filter(p => p.done).length; if (now !== last) { last = now; stuck = s.tick; }
    M.still = s.tick - stuck;
  }
  return { won: s.status === 'won', ticks: s.tick, deaths: s.deathsTotal, parts, state: s };
}
export function games(level, ns, { seeds = 1, log = console.log, ...opts } = {}) {
  let bad = 0; const sum = {};
  for (const n of ns) for (let seed = 1; seed <= seeds; seed++) {
    const q = game(level, { ...opts, n, seed }); if (!q.won) bad++;
    log(`  n=${n} frø ${seed}: ${q.won ? 'vunnet' : `IKKE VUNNET, sjekkpunkt ${q.state.gcp}, ${live(q.state).map(p => `${p.id} ${(cx(p) / T).toFixed(1)},${(feet(p) / T).toFixed(1)}`).join(' ')}`} på ${(q.ticks / 60).toFixed(0)} s, ${(q.deaths / n).toFixed(1)} dødsfall per person   ${q.parts.map(a => `${(a.ticks / 60).toFixed(0)}s/${(a.deaths / n).toFixed(1)}`).join(' ')}`);
    q.parts.forEach((a, i) => { const b = sum[i] ||= { deaths: 0, heads: 0, ticks: 0, games: 0, causes: {} }; b.deaths += a.deaths; b.heads += n; b.ticks += a.ticks; b.games++; for (const [k, v] of Object.entries(a.causes)) add(b.causes, k, v); });
  }
  for (const [i, a] of Object.entries(sum)) log(`  fra sjekkpunkt ${i}: ${(a.ticks / a.games / 60).toFixed(0)} s, ${(a.deaths / a.heads).toFixed(1)} dødsfall per person   ${Object.entries(a.causes).sort((p, q) => q[1] - p[1]).slice(0, 8).map(([c, v]) => c + ' ' + v).join(', ')}`);
  return bad;
}

// Folk som går, kommer, sover, snur og dør samtidig. Alle spillene skal kunne vinnes av dem som er våkne.
// rosa: hvor den rosa knappen er (ruter), og cp: sjekkpunktet foran den. Der står det en pøbel som aldri flytter seg.
export function hangs(level, { log = console.log, only, rosa, ...how } = {}) {
  const wake = (s, M) => { for (const id of M.asleep) if (get(s, id)) removePlayer(s, id); M.asleep.clear(); };
  // Til slutt setter verten de som sover, på pause, slik hen kan i spillet
  const end = (s, M) => { if (s.door.open && live(s).every(p => M.asleep.has(p.id))) wake(s, M); const h = s.players.find(p => p.hasKey); if (h && M.asleep.has(h.id)) { M.held = (M.held || 0) + 1; if (M.held > 600) { M.held = 0; M.asleep.delete(h.id); removePlayer(s, h.id); } } };
  const back = at => ({ think: (s, M) => { const G = how.think(s, M); if (s.gcp >= at && M.t === undefined) M.t = s.tick; if (M.t !== undefined && s.tick - M.t < 900) for (const p of live(s)) G[p.id] = { x: 60, tol: 40 }; return G; } });
  const list = {
    'to, og den ene sover fra start': { n: 2, each(s, M) { if (s.tick === 1) M.asleep.add('p1'); end(s, M); } },
    'fem, og to sover': { n: 5, each(s, M) { if (s.tick === 1) { M.asleep.add('p0'); M.asleep.add('p3'); } end(s, M); } },
    'fire, og en ny sovner hvert tjuende sekund': { n: 4, each(s, M) { if (s.tick % 1200 === 0) { const p = live(s).find(q => !M.asleep.has(q.id)); if (p && live(s).filter(q => !M.asleep.has(q.id)).length > 1) M.asleep.add(p.id); } end(s, M); } },
    'fem som går en etter en': { n: 5, each(s) { if (s.tick % 500 === 0 && s.players.length > 1) removePlayer(s, (s.players.find(p => p.hasKey) || s.players[0]).id); } },
    'én, og så kommer det en ny hvert åttende sekund': { n: 1, each(s, M) { if (s.tick % 480 === 0 && s.players.length < 6) { M.k = (M.k || 0) + 1; addPlayer(s, { id: 'ny' + M.k, name: 'Ny', char: M.k }); } } },
    'inn og ut hele tiden': { n: 3, each(s, M) { if (s.tick % 300 === 0) { M.k = (M.k || 0) + 1; addPlayer(s, { id: 'ny' + M.k, name: 'Ny', char: M.k % 12 }); } if (s.tick % 300 === 150 && s.players.length > 2) removePlayer(s, s.players[s.tick % s.players.length].id); } },
    'alle snur og løper tilbake': { n: 3, ...back(3) },
    'alle snur fra siste sjekkpunkt': { n: 3, ...back(createState(level, mk(1)).cps.length - 1) },
    'alle dør samtidig hvert sjuende sekund': { n: 4, each(s) { if (s.tick % 420 === 0) for (const p of live(s)) { p.ring = false; p.y = s.height + 100; } } },
    'én langt foran, tre våkner sent': { n: 4, each(s, M) { if (s.tick === 1) for (const id of ['p1', 'p2', 'p3']) M.asleep.add(id); if (s.gcp === s.cps.length - 1) M.asleep.clear(); } },
    'en pøbel bor på den rosa knappen': { n: 3, hand(s, p, M, g) { if (p.id !== 'p2' || s.door.open) return how.hand && how.hand(s, p, M, g); M.asleep.delete('p2'); return s.gcp > rosa.cp && Math.abs(cx(p) - rosa.x * T) < 160 ? { left: cx(p) > rosa.x * T + 6, right: cx(p) < rosa.x * T - 6 } : undefined; } },
    'ti som bare trykker på alt i et minutt': { n: 10, hand(s, p, M, g) { if (s.tick > 3600) return how.hand && how.hand(s, p, M, g); const k = Number(p.id.slice(1)); return { right: (s.tick + k * 31) % 200 < 130, left: (s.tick + k * 31) % 200 > 150, jump: (s.tick + k * 17) % 50 < 6 }; } },
  };
  let bad = 0;
  Object.entries(list).forEach(([name, c], i) => {
    if (only && !only.includes(i + 1)) return;
    const q = game(level, { ...how, seed: 5 + i, max: 9 * 3600, ...c }); if (!q.won) bad++;
    log(`  ${i + 1}. ${name}: ${q.won ? 'vunnet' : `STO FAST ved sjekkpunkt ${q.state.gcp}, ${live(q.state).map(p => `${p.id} ${(cx(p) / T).toFixed(1)},${(feet(p) / T).toFixed(1)}`).join(' ')}`} på ${(q.ticks / 60).toFixed(0)} s, ${q.deaths} dødsfall`);
  });
  return bad;
}

// Sett spillerne på faste steder (ruter), og se hva som skjer. at: { p0: 74, p1: 77 }. Holder dem i live i ro på plassen.
export function scene(level, n, gcp, at) {
  const s = createState(level, mk(n)); s.gcp = gcp; for (let k = 0; k < 5; k++) step(s, {});
  for (const [id, x] of Object.entries(at)) Object.assign(get(s, id), { x: Math.round(x * T) - 18, y: 11 * T - 40, vx: 0, vy: 0, safe: 0 });
  return s;
}
export function claims(list) {
  let bad = 0; for (const [text, ok] of list) { if (!ok) bad++; console.log(`  ${ok ? 'OK  ' : 'FEIL'} ${text}`); } return bad;
}
export const run = (s, k, inp = {}) => { const ev = []; for (let i = 0; i < k; i++) { step(s, inp); ev.push(...s.events); } return ev; };

// ---------- brett 6 ----------
const LEVEL = LEVELS.findIndex(l => l.id === 'helt-trygt');
// Porten: en av dem som ikke sover, står på den røde knappen og tripper, så istappen aldri får siktet seg inn.
export const think6 = (s, M) => {
  const G = brain(s, M), gate = s.objects.find(o => o.id === 'g'), here = live(s).filter(p => p.x < gate.x + 40 && !M.asleep?.has(p.id));
  if (s.gcp === 4 && gate.need > 0 && here.length > 1) {
    const h = here.find(p => p.id === M.holder) || here[here.length - 1]; M.holder = h.id;
    G[h.id] = { x: 74 * T + (s.tick % 80 < 40 ? -9 : 9), tol: 7 };
    if (!gate.on) for (const p of here) if (p !== h) G[p.id] = { x: 77.9 * T + (s.tick % 80 < 40 ? -9 : 9), tol: 12 };
  }
  return G;
};

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) {
  const [what, ns, seeds] = process.argv.slice(2); let bad = 0; const t = Date.now();
  const q = check(LEVEL); if (q.errors.length) { console.log('FEIL ' + q.errors.join('; ')); bad++; }
  if (!what || what === 'regler') {
    const g = s => s.objects.find(o => o.id === 'g').on, a = scene(LEVEL, 2, 4, { p0: 70, p1: 71.5 }), b = scene(LEVEL, 2, 4, { p0: 74, p1: 71.5 }), c = scene(LEVEL, 3, 4, { p0: 76.8, p1: 82.8, p2: 70 });
    run(a, 100); run(b, 30); const shut = !g(a), open = g(b); run(a, 400); const ev = run(c, 40);
    bad += claims([['porten er stengt for to som ikke hjelper hverandre', shut], ['og åpen når en venn står på rødt', open], ['og gir seg når den andre har sovet i åtte sekunder', g(a)],
      ['den som er kommet gjennom, tar livet av køen med den rosa', ev.some(e => e.type === 'die' && e.who === 'p0' && e.cause === 'pigg')]]);
  }
  if (!what || what === 'strekk') stretches(LEVEL, { tries: Number(ns) || 40, think: think6 });
  if (!what || what === 'spill') bad += games(LEVEL, (ns || '1,2,3,5').split(',').map(Number), { seeds: Number(seeds) || 1, think: think6 });
  if (!what || what === 'heng') bad += hangs(LEVEL, { think: think6, rosa: { x: 82.8, cp: 3 }, only: ns && ns.split(',').map(Number) });
  console.log(`${bad ? 'FEIL' : 'OK'} (${((Date.now() - t) / 1000).toFixed(0)} s)`); process.exit(bad ? 1 : 0);
}
