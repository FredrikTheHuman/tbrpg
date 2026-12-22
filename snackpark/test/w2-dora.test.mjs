// Brett 10, «Døra som ikke ville»: kan det vinnes, hvor vanskelig er hver strekning, og kan noen sette seg fast?
//   node snackpark/test/w2-dora.test.mjs                 de raske prøvene
//   node snackpark/test/w2-dora.test.mjs spill 1,2,3 2   hele spill med 1, 2 og 3 spillere, to frø hver
//   node snackpark/test/w2-dora.test.mjs maal 40 2,3     sjansen per forsøk på strekning 2 og 3, 40 ganger hver
import { createState, step, addPlayer, removePlayer, snapshot } from '../js/sim.js';
import { LEVELS } from '../js/levels.js';
import { play, report, brain, check, createBot, mk, live, cx, feet, get, rng, HUMAN, T } from './bots2.mjs';

export const NR = LEVELS.findIndex(L => L.id === 'dora');
// Et vanlig menneske på telefon: ser litt senere, bruker lenger tid og treffer dårligere enn roboten til vanlig.
export const VANLIG = { ...HUMAN, lag: 7, react: 15, noise: 5 };
const KNAPPER = [75, 77.4, 79.8];

// Dansen: så mange som trengs, blir igjen og vrikker på hver sin knapp til noen er over. Alle andre går mot neste sjekkpunkt.
export function hjerne(s, M) {
  const G = brain(s, M), ps = live(s), next = s.cps[s.gcp + 1];
  // Den med nøkkelen går mot neste sjekkpunkt også når døra er på vei forbi. Stupet: først ned, så til venstre.
  if (next && !s.door.open) for (const p of ps) if (p.hasKey) G[p.id] = { x: next.x + 18, y: next.y + 40, tol: 40 };
  if (s.gcp >= 5) for (const p of ps) if (feet(p) < 14 * T && cx(p) > 66 * T && (s.gcp === 5 || feet(p) < 8 * T)) G[p.id] = { x: 117.3 * T, y: 17 * T, tol: 50 };
  // Opp sjakta: ett trinn om gangen
  if (s.gcp === 2 && !s.door.open) for (const p of ps) { const f = feet(p) / T, q = f > 13.5 ? [61.3, 13] : f > 11.5 ? [66, 11] : f > 9.5 ? [61.3, 9.1] : f > 7.6 ? [66, 7.2] : null; if (q) G[p.id] = { x: q[0] * T, y: q[1] * T, tol: 46 }; }
  if (s.gcp === 3 && !s.door.open) {
    const need = Math.max(0, ...s.objects.filter(o => o.f && o.f.offBy).map(o => o.need));
    M.dans = (M.dans || []).filter(id => ps.some(p => p.id === id && cx(p) < 90 * T));
    for (const p of ps) if (M.dans.length < need && !M.dans.includes(p.id) && !(M.sover || []).includes(p.id)) M.dans.push(p.id);
    M.dans.length = Math.min(M.dans.length, need);
    const ledig = [...KNAPPER];
    M.dans.forEach(id => { const x = cx(get(s, id)) / T, k = ledig.reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) ? b : a)); ledig.splice(ledig.indexOf(k), 1); G[id] = { x: k * T + (s.tick / 45 & 1 ? 11 : -11), tol: 7 }; });   // den nærmeste som er ledig
    const klar = s.objects.filter(o => o.f && o.f.offBy).every(o => o.on);
    for (const p of ps) if (!M.dans.includes(p.id) && !klar && cx(p) < 81 * T) G[p.id] = { x: (71 + (ps.indexOf(p) % 6) * 0.9) * T, tol: 30 };   // vent på musikken
  }
  return G;
}

// Fra sjekkpunkt i, alene: hvor mange forsøk går med før man er framme? kjent: alle fellene er sett før.
export function strekning(i, seed, { human = VANLIG, kjent = true, max = 3600 } = {}) {
  const s = createState(NR, mk(1)), p = s.players[0], r = rng(seed * 101 + i), bot = createBot(p.id, r, human), known = new Set(kjent ? s.objects.map(o => o.id) : []), dead = [];
  s.gcp = i; p.y = s.height + 400; step(s, {}); p.deaths = 0; for (let k = 0; k < 30; k++) step(s, {});
  s.key = { x: p.x, y: p.y, holder: p.id }; s.keyCp = i; p.hasKey = true; for (let k = 0; k < 900 + seed * 37 % 210; k++) step(s, {});   // la døra komme etter
  const t0 = s.tick; let from = s.tick;
  while (s.gcp === i && s.status !== 'won' && s.tick - t0 < max) {
    step(s, { [p.id]: bot.decide(s, hjerne(s, {})[p.id], known) });
    for (const e of s.events) if (e.who && (e.type === 'die' || e.type === 'fall')) { dead.push({ cause: e.cause, x: +(e.x / T).toFixed(1), y: +(e.y / T).toFixed(1), t: s.tick - from }); from = s.tick; }
    for (const o of s.objects) if (o.f && (o.type === 'crumble' ? o.st === 2 : o.st > 0) && Math.abs(p.x - o.x) < 600) known.add(o.id);
  }
  return { ok: s.gcp > i || s.status === 'won', dead, ticks: s.tick - t0 };
}
export function maal(ganger, hvilke, log = console.log) {
  const out = [];
  for (const i of hvilke) for (const [navn, human, kjent] of [['første gang', VANLIG, false], ['vanlig', VANLIG, true], ['flink', HUMAN, true]]) {
    let deaths = 0, ok = 0, ticks = 0; const hvor = {}, forst = {};
    for (let k = 1; k <= ganger; k++) { const q = strekning(i, k, { human, kjent }); ok += q.ok; deaths += q.dead.length; ticks += q.ticks; q.dead.forEach((d, j) => { const n = `${d.cause} ${Math.round(d.x)}`; hvor[n] = (hvor[n] || 0) + 1; if (!j) forst[n] = (forst[n] || 0) + 1; }); }
    const top = o => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([a, b]) => `${a}: ${b}`).join(', ');
    out.push({ i, navn, odds: ok / (ok + deaths), ok });
    log(`  ${i} ${navn.padEnd(11)} ${Math.round(100 * ok / (ok + deaths))} % per forsøk, framme ${ok}/${ganger}, ${(deaths / ganger).toFixed(1)} dødsfall, ${(ticks / ganger / 60).toFixed(0)} s   ${navn === 'første gang' ? 'først: ' + top(forst) + '   alle: ' : ''}${top(hvor)}`);
  }
  return out;
}


// Spill videre fra s med roboter til det er vunnet. each(s, bots) kan sende folk ut og inn. sover: de som ikke rører seg.
export function videre(s, { seed = 1, human = HUMAN, max = 8 * 3600, each, sover = [], stopp } = {}) {
  const r = rng(seed * 991), bots = new Map(), known = new Set(), M = { sover }, t0 = s.tick;
  while (s.status !== 'won' && s.tick - t0 < max && !(stopp && stopp(s))) {
    const G = hjerne(s, M), inp = {};
    for (const p of live(s)) if (!sover.includes(p.id)) { if (!bots.has(p.id)) bots.set(p.id, createBot(p.id, r, human)); inp[p.id] = bots.get(p.id).decide(s, G[p.id], known); }
    step(s, inp);
    for (const o of s.objects) if (o.f && !known.has(o.id) && (o.type === 'crumble' ? o.st === 2 : o.st > 0) && s.players.some(p => Math.abs(p.x - o.x) < 600)) known.add(o.id);
    if (each) each(s);
  }
  return s.status === 'won' || !!(stopp && stopp(s));
}
const ok = (v, m) => { if (!v) throw Error(m); };
const hvor = s => `sjekkpunkt ${s.gcp}, ${live(s).map(p => (cx(p) / T).toFixed(1) + ',' + (feet(p) / T).toFixed(1)).join(' ')}`;
const alleDor = s => { for (const p of live(s)) { p.ring = false; p.y = s.height + 400; } step(s, {}); };
const til = (s, i) => { const c = s.cps[i]; s.gcp = s.keyCp = i; s.key = { x: c.x + 4, y: c.y + 6, holder: null, loose: true }; alleDor(s); };
const nokkelen = s => s.key.holder !== null ? s.players.some(p => p.id === s.key.holder && p.hasKey) : Math.abs(s.key.x - s.cps[s.gcp].x) < 60 && Math.abs(s.key.y - s.cps[s.gcp].y) < 60;

const prover = {
  sjekk() { const q = check(NR); ok(!q.errors.length, q.errors.join('; ')); return q.warnings.join('; '); },

  // Døra og nøkkelen er alltid med gruppa, også når den første er langt foran og nøkkelen ligger igjen i starten.
  foran() {
    for (const n of [1, 2, 10]) for (let i = 1; i < 8; i++) {
      const s = createState(NR, mk(n)), a = s.players[n - 1], c = s.cps[i]; a.x = c.x; a.y = c.y; a.sup = null; step(s, {}); step(s, {});
      ok(s.gcp === i, `n=${n}: ble ikke ført til ${i}`); for (let k = 0; k < 900; k++) step(s, {});
      ok(s.door.i >= [0, 2, 3, 4, 5, 6, 8, 9][i] && !s.door.run, `døra er igjen på plass ${s.door.i} ved sjekkpunkt ${i}`); ok(!s.door.open, 'døra åpnet seg av seg selv'); ok(nokkelen(s), `nøkkelen er ikke ved sjekkpunkt ${i}`);
      alleDor(s); ok(s.players.every(p => p.x >= s.cps[i].x0 - 1 && p.x + p.w <= s.cps[i].x1 + 1), 'startet et annet sted');
    }
  },

  // Døra kan ikke åpnes før den har gitt opp, samme hvor man står når den kommer løpende.
  ikkeOpen() {
    const L = LEVELS[NR].build(3).door.flee;
    for (let k = 0; k < L.length - 1; k++) { const s = createState(NR, mk(1)), p = s.players[0]; s.key = { x: 0, y: 0, holder: p.id }; p.hasKey = true; s.door.i = k; for (let t = 0; t < 1200 && s.door.i < L.length; t++) { const q = L[Math.max(0, s.door.i - 1)]; p.x = q.x + 10; p.y = q.y + 40; p.vy = 0; p.safe = 9; step(s, {}); if (!s.players[0].hasKey) break; ok(!s.door.open || s.door.i === L.length, 'åpnet på plass ' + s.door.i); } }
  },

  // Fra hvert sjekkpunkt: alle dør samtidig, den med nøkkelen går, en ny kommer. Så vinner de.
  bytte() {
    let c = 0; for (let i = 0; i < 8; i += 2) for (const n of [2, 4]) {
      const s = createState(NR, mk(n)); til(s, i); let k = 0;
      const won = videre(s, { seed: i + n, each: s => { k++; if (k === 200) { const h = s.players.find(p => p.hasKey) || s.players[0]; removePlayer(s, h.id); } if (k === 260) addPlayer(s, { id: 'ny', name: 'Ny', char: 3 }); if (k === 420) alleDor(s); if (k === 600 && s.players.length > 2) removePlayer(s, s.players[0].id); } });
      ok(won, `n=${n} fra ${i}: ${hvor(s)}`); c++;
    } return c + ' spill';
  },

  // Én (eller to) har lagt fra seg telefonen. De andre kommer til det siste sjekkpunktet, og vinner når verten gir pause.
  sovende() {
    let c = 0; for (const [n, z] of [[2, 1], [3, 1], [5, 2]]) {
      const s = createState(NR, mk(n)), sover = s.players.slice(-z).map(p => p.id);
      ok(videre(s, { seed: n, sover, stopp: s => s.gcp === 7 }), `n=${n}, ${z} sover: ${hvor(s)}`); for (const id of sover) removePlayer(s, id); ok(videre(s, { seed: n + 9 }), `n=${n} etter pause: ${hvor(s)}`); c++;
    } return c + ' spill';
  },

  // Tilfeldige trykk i et halvt minutt fra hvert sjekkpunkt, også bakover. Hvor de enn havner, kan de komme videre.
  rot() {
    let c = 0, verst = 0; for (let i = 0; i < 8; i++) for (const n of [1, 3]) {
      const s = createState(NR, mk(n)), r = rng(i * 17 + n), hold = {}; til(s, i);
      for (let k = 0; k < 1800 && s.status !== 'won'; k++) { const inp = {}; for (const p of s.players) { const h = hold[p.id] ||= { t: 0, d: 0 }; if (h.t-- <= 0) { h.t = 10 + r() * 80 | 0; h.d = r() < 0.4 ? 1 : r() < 0.75 ? -1 : 0; } inp[p.id] = { left: h.d < 0, right: h.d > 0, jump: r() < 0.1 }; } step(s, inp); }
      const t = s.tick; ok(videre(s, { seed: i + n }), `n=${n} fra ${i}: ${hvor(s)}`); verst = Math.max(verst, s.tick - t); c++;
    } return `${c} spill, lengst ${(verst / 60).toFixed(0)} s`;
  },
};

const [what, a, b, hvem] = process.argv.slice(2), selv = process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop());
if (!selv) { /* brukt av et annet skript */ }
else if (what === 'spill') process.exit(report(NR, { ns: (a || '1,2,3').split(',').map(Number), seeds: Number(b) || 2, brain: hjerne, human: hvem === 'vanlig' ? VANLIG : HUMAN, max: 20 * 3600 }).some(q => !q.won) ? 1 : 0);
else if (what === 'maal') maal(Number(a) || 20, (b || '0,1,2,3,4,5,6,7').split(',').map(Number));
else {
  let bad = 0;
  for (const [navn, f] of Object.entries(prover)) if (!what || what === navn) { const t = Date.now(); try { console.log(`OK   ${navn}: ${f() || ''} (${Date.now() - t} ms)`); } catch (e) { bad++; console.log(`FEIL ${navn}: ${e.message}`); } }
  process.exit(bad ? 1 : 0);
}
