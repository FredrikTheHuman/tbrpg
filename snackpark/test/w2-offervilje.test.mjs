// Brett 8, «Offervilje»: roboter som bare bruker venstre, høyre og hopp.
//   node test/w2-offervilje.test.mjs               kontroll, og hele spill med 1, 2 og 3
//   node test/w2-offervilje.test.mjs spill 1,2,10 3     hele spill, tre frø for hver
//   node test/w2-offervilje.test.mjs strekk 1,3 10      hver strekning for seg i tilfeldig takt: hvor ofte går det bra?
//   node test/w2-offervilje.test.mjs slem                sovende, folk som går og kommer, alle døde på en gang, en langt foran
//   node test/w2-offervilje.test.mjs sover [strekning]  en sover et sted i løypa: kommer de andre videre?
// Verktøyet (game, main) brukes også av testen for brett 9.
import { createState, step, addPlayer, removePlayer } from '../js/sim.js';
import { LEVELS } from '../js/levels.js';
import { createBot, brain, check, mk, rng, HUMAN, cx, feet, live, T } from './bots2.mjs';

// Et vanlig menneske: bommer dobbelt så mye som standardroboten og trenger litt lenger tid.
export const AVG = { ...HUMAN, noise: 6, react: 18 };

// Hvem gjør hva? En til døra, en i gropa (og ut nødutgangen når de andre er over), resten framover.
const obj = (s, id) => s.objects.find(o => o.id === id);
export function brain8(s, M) {
  const G = brain(s, M), ps = live(s);
  const m = obj(s, 'm1');
  if (s.gcp === 2 && m.st !== 3) { const a = ps.reduce((q, p) => (cx(p) > cx(q) ? p : q)); for (const p of ps) G[p.id] = p === a ? { x: 41.75 * T, tol: 4 } : { x: 37 * T, tol: 80 }; }
  const pit = ps.filter(p => cx(p) > 50.5 * T && cx(p) < 54 * T && feet(p) > 13 * T);
  const behind = ps.filter(p => cx(p) < 56 * T);
  if (s.gcp === 3 && ps.length > 1) {
    const v = pit[0] || ps.filter(p => cx(p) < 54 * T).reduce((q, p) => (!q || cx(p) > cx(q) ? p : q), null) || ps[0];
    G[v.id] = { x: 53 * T, y: 14.4 * T, tol: 10 };
    for (const p of pit) if (p !== v) G[p.id] = { x: 50.9 * T, tol: 4 };
    if (obj(s, 'bro').on) for (const p of ps) if (p !== v && !pit.includes(p) && cx(p) < 56 * T) G[p.id] = { x: 48 * T, tol: 60 };
  } else if (s.gcp > 3 || ps.length === 1) for (const p of pit) if (behind.length === pit.length || p !== pit[0]) G[p.id] = { x: 50.9 * T, tol: 4 };
  if (s.gcp > 3 && pit.length && behind.length > pit.length) G[pit[0].id] = { x: 53 * T, y: 14.4 * T, tol: 10 };
  return G;
}

// Døra som må mates. Søkeren i bots2 går aldri inn i en kjent felle med vilje, så det siste stykket går den forreste rett fram.
export function feed(s, p) {
  const m = obj(s, 'm1'), near = q => Math.abs(q.x - 41.75 * T) < 200;
  if (s.gcp !== 2 || !m || m.st === 3 || !near(p) || feet(p) <= 10.9 * T || p.done || p.safe) return null;
  return live(s).filter(near).every(q => q.x <= p.x) ? { right: cx(p) < 41.75 * T, left: cx(p) > 41.8 * T } : null;
}

// Ett spill. start: sjekkpunkt å begynne på, delay: tilfeldig takt, stopAt: ferdig når gruppa er dit, idle: de som sover.
// S[i]: liv som begynte ved sjekkpunkt i. ok: kom til neste på egne bein, d: døde, c: av hva og hvor, frivillig: hoppet i nødutgangen.
export function game(level, think, { n = 3, seed = 1, human = AVG, max = 24000, idle = [], each, start = 0, delay = false, stopAt, force } = {}) {
  const s = createState(level, mk(n)), r = rng(seed * 7919 + level * 31 + n), known = new Set(), M = {}, bots = {}, from = {}, log = [];
  if (start) { s.gcp = start; for (const p of s.players) p.y = s.height + 200; step(s, {}); for (const p of s.players) p.deaths = 0; s.deathsTotal = 0; }
  if (delay) for (let k = r() * 280 | 0; k-- > 0;) step(s, {});
  if (start && start === s.cps.length - 1) { s.key = { x: s.cps[start].x + 60, y: s.cps[start].y + 6, holder: null, loose: true }; s.keyCp = start; }
  const S = s.cps.map(() => ({ t: 0, d: 0, ok: 0, c: {} }));
  while (s.status !== 'won' && s.tick < max && s.players.length && !(stopAt && s.gcp >= stopAt)) {
    const awake = { ...s, players: s.players.filter(p => !idle.includes(p.id)) }, G = live(awake).length ? think(awake, M) : {}, inp = {};
    for (const p of awake.players) { bots[p.id] ||= createBot(p.id, r, human); inp[p.id] = (force && force(s, p, idle)) || bots[p.id].decide(s, G[p.id], known); }
    step(s, inp); S[s.gcp].t++;
    for (const e of s.events) if (e.type === 'die' || e.type === 'fall') { const a = S[from[e.who] ?? 0], w = e.cause + '@' + Math.round(e.x / T); a.d++; a.c[w] = (a.c[w] || 0) + 1; from[e.who] = s.gcp; log.push(w); }
    for (const p of s.players) {
      const g = from[p.id] ??= s.gcp;
      if (p.done && g === s.cps.length - 1) { S[g].ok++; from[p.id] = 99; }
      else if (p.sup && p.sup.kind) for (let i = s.cps.length - 1; i > g; i--) { const c = s.cps[i]; if (cx(p) >= c.x0 && cx(p) <= c.x1 && feet(p) > c.y0 && feet(p) <= c.y1) { for (let k = g; k < i; k++) S[k].ok++; from[p.id] = i; break; } }
    }
    for (const o of s.objects) if (o.f && !known.has(o.id) && (o.type === 'crumble' ? o.st === 2 : o.st > 0) && s.players.some(p => Math.abs(p.x - o.x) < 600)) known.add(o.id);
    if (each && each(s) === false) break;
  }
  return { won: s.status === 'won', s, S, log };
}
const pos = s => 'sjekkpunkt ' + s.gcp + ' ' + live(s).map(p => p.id + ':' + (cx(p) / T).toFixed(1) + ',' + (feet(p) / T).toFixed(1)).join(' ');
const top = c => Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 6).map(e => e.join(':')).join(' ');

// Alt som kan gå galt i en ekte stue. Hver gir et spill som skal vinnes (eller der de våkne skal komme inn).
const NASTY = {
  sover: (o, seed) => { const n = 2 + seed % 4, idle = Array.from({ length: Math.ceil((n - 1) / 2) }, (_, i) => 'p' + (n - 1 - i)); return { ...o, n, idle, each: s => live(s).some(p => !idle.includes(p.id)) }; },
  'går og kommer': (o, seed) => { let id = 20; return { ...o, n: 2 + seed % 4, each: s => { if (s.tick % 420) return; const r = s.tick / 420 * 7 + seed, ps = s.players; if ((r % 5 < 2 && ps.length > 1) || ps.length > 7) removePlayer(s, ps[r % ps.length].id); else if (r % 5 < 4) addPlayer(s, { id: 'q' + id++, name: 'x', char: 3 }); } }; },
  'alle dør': o => ({ ...o, each: s => { if (s.tick % 700 === 699) for (const p of live(s)) { p.y = s.height + 100; p.ring = false; } } }),
  'langt foran': o => ({ ...o, n: 4, each: s => { if (s.tick === 60) { const c = s.cps[s.cps.length - 1]; Object.assign(s.players[0], { x: c.x, y: c.y, vx: 0, vy: 0 }); } } }),
  'går tilbake': o => ({ ...o, each: s => { if (s.tick % 900 === 0) live(s).forEach((p, i) => { if ((i + s.tick / 900) % 2 === 0) { const c = s.cps[Math.max(0, s.gcp - 1)]; Object.assign(p, { x: c.x + 42 * i, y: c.y - 80, vx: 0, vy: 0 }); } }); } }),
};

// En sover midt i hver strekning, for hver annen rute. Kommer de to andre videre?
function spots(level, think, force, only) {
  let bad = 0, n = 0; const L = LEVELS[level], C = L.build(3).checkpoints;
  for (let c = 0; c < C.length; c++) if (only === undefined || +only === c) for (let x = C[c].x1 / T; x < (C[c + 1] ? C[c + 1].x0 / T : L.width / T - 3); x += 2) {
    let put = false; n++;
    const q = game(level, think, { n: 3, seed: 3, start: c, idle: ['p2'], max: 7200, stopAt: c + 1, force, each: s => {
      const p = s.players[2]; if (!put) { put = true; for (let y = 5; y < L.height / T - 1; y += 0.5) { Object.assign(p, { x: Math.round(x * T), y: y * T }); if (s.full.some(r => p.x < r.x + r.w && p.x + 36 > r.x && y * T + 60 > r.y)) break; } p.safe = 0; }
      return !s.players[0].done && !s.players[1].done;
    } });
    if (q.s.gcp === c && !q.s.players.some(p => p.done)) { bad++; console.log(`  sover ved ${x.toFixed(1)}: STÅR FAST ${pos(q.s)}`); }
  }
  console.log(`  ${n} soveplasser, ${bad} der de andre står fast`); return bad;
}

export function main(level, think, force) {
  const [what = 'alt', a, b] = process.argv.slice(2), name = LEVELS[level].name; let bad = 0;
  const run = (o, text) => { const q = game(level, think, { ...o, force }), ok = q.won || (o.idle && live(q.s).every(p => o.idle.includes(p.id))); if (!ok) bad++; console.log(`  ${text}: ${ok ? 'i mål' : 'IKKE I MÅL ' + pos(q.s)} på ${(q.s.tick / 60).toFixed(0)} s, ${(q.s.deathsTotal / Math.max(1, q.s.players.length)).toFixed(1)} dødsfall per person`); return q; };
  const c = check(level); bad += c.errors.length; console.log(`${name}: ${c.errors.length ? 'FEIL ' + c.errors.join('; ') : 'kontroll i orden'}`);
  if (what === 'alt' || what === 'spill') for (const n of (what === 'spill' && a || '1,2,3').split(',').map(Number)) for (let seed = 1; seed <= (+b || 1); seed++) run({ n, seed }, `n=${n} frø ${seed}`);
  if (what === 'slem') for (const k of Object.keys(NASTY)) for (let seed = 1; seed <= (+a || 2); seed++) run(NASTY[k]({ n: 3, seed }, seed), `${k}, frø ${seed}`);
  if (what === 'sover') bad += spots(level, think, force, a);
  if (what === 'strekk') for (let i = 0; i < LEVELS[level].build(1).checkpoints.length; i++) for (const n of (a || '1,3').split(',').map(Number)) {
    let ok = 0, d = 0, t = 0, free = 0; const all = {}, first = {}, N = +b || 8;
    for (let seed = 1; seed <= N; seed++) {
      const q = game(level, think, { n, seed, start: i, delay: true, max: 7200, stopAt: i + 1, force }), k = q.S[i]; ok += k.ok; d += k.d; t += q.s.tick; if (!q.won && q.s.gcp === i) bad++;
      for (const [e, v] of Object.entries(k.c)) { all[e] = (all[e] || 0) + v; } if (q.log[0]) first[q.log[0]] = (first[q.log[0]] || 0) + 1;
    }
    console.log(`  fra ${i}, n=${n}: ${(100 * ok / (ok + d)).toFixed(0)} % av livene når fram, ${(d / N).toFixed(1)} dødsfall for gruppa, ${(t / N / 60).toFixed(0)} s   først: ${top(first)}   alle: ${top(all)}`);
  }
  console.log(bad ? 'FEIL' : 'OK'); process.exit(bad ? 1 : 0);
}

if (import.meta.url.endsWith(process.argv[1].split('/').pop())) main(LEVELS.findIndex(l => l.id === 'offervilje'), brain8, feed);
