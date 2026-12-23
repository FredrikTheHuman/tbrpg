// Roboter og kontroll for verden 5. Bygger på bots4.mjs (søket, kopien, fingrene, play4 og måleren av bildene er de samme).
//   node snackpark/test/bots5.mjs sjekk            den raske kontrollen av alle brettene i verden 5
//   node snackpark/test/bots5.mjs sjekk 23         bare brett 23
//   node snackpark/test/bots5.mjs 23 1,2,10 2      spill brett 23 med 1, 2 og 10, to frø. alene: én som styrer to på tur
//   node snackpark/test/bots5.mjs 23 2,3 1 uten    det samme uten skya som henter (s.hent = false): da er det stigene som må holde
//
// Hvert brett kan ha sin egen hjerne i test/brains/<id>.mjs: export default (s, M) => { id: mål }, som i bots4.mjs. Ellers brukes brain5,
// som går til neste hvileplass og så til døra. M huskes gjennom spillet.
import { createState, step, snapshot, addPlayer, removePlayer } from '../js/sim.js';
import { LEVELS } from '../js/levels.js';
import { rests } from '../js/sky.js';
import { present, awake } from '../js/folk.js';
import { existsSync } from 'node:fs';
import { play4, meter, BUDGET, rng, mk, live, cx, feet } from './bots4.mjs';
export * from './bots4.mjs';

const IDLE = { left: false, right: false, jump: false };
const hit = (a, b) => Math.min(a.x + a.w, b.x + b.w) > Math.max(a.x, b.x) && Math.min(a.y + a.h, b.y + b.h) > Math.max(a.y, b.y);

// Neste hvileplass, så døra
export function brain5(s) {
  const G = {}, list = rests(s), i = list.findIndex(o => o.id === s.bed), d = s.door;
  for (const p of live(s).filter(present)) {
    const next = list[Math.min(list.length - 1, p.rest + 1)];
    if (d.open && p.rest >= list.length - 1) G[p.id] = { x: d.x + d.w / 2, y: d.y + d.h, tol: 12 };
    else if (next && (p.rest < i || next !== list[p.rest])) G[p.id] = { x: Math.max(next.x + 40, Math.min(next.x + next.w - 40, next.x + 80 + p.seat * 44)), y: next.y, tol: 60 };
  }
  return G;
}
export async function brainOf5(level) {
  const at = new URL(`brains/${LEVELS[level].id}.mjs`, import.meta.url);
  return existsSync(at) ? (await import(at)).default : brain5;
}

// play4 med det som er nytt her: hents (skya som henter), poffs, og hvor lenge de siste var bak den første på hver hvileplass (behind, tikk).
// hent: false slår av skya. Resten av valgene er de samme som i play4
// slurv: hvert tastetrykk kommer 0-slurv tikk for sent, etter frøet. En hjerne som svarer med { keys } bruker ellers ikke frøet i det hele tatt,
// og da er fem frø én og samme prøve. 0 slår det av
export function play5(level, { hent = true, each, slurv = 3, ...o } = {}) {
  const r = rng((o.seed ?? 1) * 6151 + level), last = new Map(), inner = o.brain;
  if (inner && slurv) o.brain = (s, M) => {
    const G = inner(s, M) || {};
    for (const id in G) { if (!G[id]?.keys) { last.delete(id); continue; }
      const want = JSON.stringify(G[id].keys), l = last.get(id);
      if (!l) last.set(id, { want, keys: G[id].keys, at: 0 });
      else { if (l.want !== want) Object.assign(l, { want, next: G[id].keys, at: s.tick + Math.floor(r() * (slurv + 1)) }); if (l.next && s.tick >= l.at) { l.keys = l.next; l.next = null; } G[id] = { ...G[id], keys: l.keys }; } }
    return G;
  };
  const X = { hents: 0, poffs: 0, behind: 0, first: {} };
  const q = play4(level, { ...o, each(s, M, inp) {
    s.hent = hent;
    for (const e of s.events) if (e.type === 'hent') X.hents++; else if (e.type === 'poff') X.poffs++;
    const list = rests(s), up = s.players.filter(p => present(p) && !p.done && awake(s, p));
    for (let i = 1; i < list.length; i++) { const f = X.first[i] ??= up.some(p => p.rest >= i) ? s.tick : undefined; if (f !== undefined && up.some(p => p.rest < i)) X.behind = Math.max(X.behind, s.tick - f); }
    if (each) each(s, M, inp);
  } });
  return { ...q, ...X };
}
export async function report5(level, { ns = [1, 'alene', 2, 3, 5, 10], seeds = 2, log = console.log, ...opts } = {}) {
  const brain = opts.brain || await brainOf5(level), rows = [];
  log(`Brett ${level + 1}: ${LEVELS[level].name}`);
  for (const n of ns) for (let seed = 1; seed <= seeds; seed++) {
    const q = play5(level, { net: n === 10, ...opts, brain, n: n === 'alene' ? 2 : n, solo: n === 'alene', seed }); rows.push({ n, seed, ...q });
    log(`  n=${n} frø ${seed}: ${q.won ? 'vunnet' : 'IKKE VUNNET ' + live(q.state).map(p => (cx(p) / 40).toFixed(1) + ',' + (feet(p) / 40).toFixed(1)).join(' ')} på ${(q.ticks / 60).toFixed(0)} s, ${q.poffs} poff, ${q.hents} hentet, ${q.carried} båret inn, lengst uten noe nytt ${(q.wait / 60).toFixed(0)} s, sist bak ${(q.behind / 60).toFixed(0)} s${q.net ? `, nett ${q.net.avg}/${q.net.max}, ${q.net.baselines} hele bilder` : ''}`);
  }
  return rows;
}

// ---------- rask kontroll ----------
// Ting som ikke skal kunne være galt i et brett. Gir { errors, warnings, net }.
export function check5(level) {
  const L = LEVELS[level], errors = new Set(), warnings = new Set(), sig = d => d.objects.map(o => o.id + ':' + o.type).join(), one = L.build(1);
  if (L.world !== 5) errors.add('mangler world: 5');
  for (const k of ['hard', 'market', 'tips', 'soloHint', 'stuckHint', 'signs']) if (L[k] || one[k]) errors.add(`skal ikke ha ${k}`);
  if (L.hint && L.hint.length > 44) errors.add('hintet er lengre enn 44 tegn');
  if (!L.demos?.length) errors.add('mangler demos');
  for (const d of L.demos || []) { const k = d.keys, last = k[k.length - 1][0]; if (last < 200 || last > 440) errors.add(`en demonstrasjon varer ${(last / 60).toFixed(1)} s, ikke 4-7`); if (k.some((e, i) => i && e[0] < k[i - 1][0])) errors.add('en demonstrasjon går baklengs'); if (k.some(e => !['walk', 'jump', 'stand', 'sit', 'fall', 'sleep'].includes(e[3]))) errors.add('ukjent pose i en demonstrasjon'); }
  for (let v = 0; v < 60; v++) if (L.demos && !L.demos.some(d => v >= d.from && v <= d.to)) { errors.add(`ingen demonstrasjon for framgang ${v}`); break; }
  for (let n = 1; n <= 10; n++) {
    const d = L.build(n), ids = d.objects.map(o => o.id);
    if (new Set(ids).size !== ids.length) errors.add('to ting har samme id');
    if (sig(d) !== sig(one)) errors.add(`andre ting med ${n} spillere enn med én: bruk off, så ingen felt kommer til eller blir borte`);
    if (d.key) errors.add('ingen nøkkel i verden 5: bruk exit(x, y, hvileplass) eller openDoor(s)');
    for (const r of [...d.solids, ...d.objects]) for (const k of ['x', 'y', 'w', 'h']) if (!Number.isInteger(r[k])) errors.add(`${r.id || r.kind} har ${k}=${r[k]}, ikke hele piksler`);
    for (const o of d.objects) {
      if (o.type === 'stige' && !d.objects.some(q => q.type === 'hvile' && q.id === o.to && Math.abs(q.y - o.y) < 2)) errors.add(`${o.id}: fører ikke til hvileplassen ${o.to}`);
      if (o.type === 'gate' && !d.objects.some(b => b.type === 'button' && b.color === o.color)) errors.add(`${o.id}: ingen knapp i samme farge`);
      if (o.color === '#FF8FA3' && o.type === 'button') errors.add(`${o.id}: ingen rosa knapper her`);
    }
    if (d.objects.filter(o => o.type === 'band').length % 20) errors.add('band() skal være der nøyaktig én gang');
    if (d.objects.some(o => o.type === 'band') && (L.width > 5180 || L.height > 4960)) errors.add('brettet er for stort for båndene (129 x 124 ruter)');
    if (d.door.by && !d.objects.some(o => o.type === 'hvile' && o.id === d.door.by)) errors.add('døra venter på en hvileplass som ikke finnes');
  }
  // Plass til ti på hver hvileplass, og luft over
  const list = one.objects.filter(o => o.type === 'hvile'); if (!list.length) errors.add('ingen hvileplass');
  for (const b of list) {
    if (b.w < 320) errors.add(`${b.id}: smalere enn åtte ruter`);
    const s = createState(level, mk(10)), o = s.objects.find(q => q.id === b.id); s.bed = b.id; o.off = false;                 // også de som først kommer senere i brettet
    for (const p of s.players) { p.x = -200; s.mod.home(s, p); }
    if (s.players.some(p => s.walls.some(q => hit(p, q)))) errors.add(`${b.id}: noen settes ned inni en vegg`);
    for (let k = 0; k < 90; k++) step(s, {});
    if (s.players.some(p => p.rest !== list.indexOf(b) && p.y > o.y + 40)) errors.add(`${b.id}: noen faller av når de blir satt ned der`);
    if (s.full.some(q => q.type !== 'hull' && hit(q, { x: o.x, y: o.y - 120, w: o.w, h: 119 }))) errors.add(`${b.id}: mindre enn 3 ruter luft over`);
  }
  // Ti som trykker på måfå, med én som går og én som kommer: bildet over nettet, og ingen havner et umulig sted
  const s = createState(level, mk(10)), r = rng(level * 13 + 5), K = {}, m = meter();
  for (let t = 0; t < 3600 && s.status !== 'won'; t++) {
    for (const p of s.players) { const q = K[p.id] ||= { ...IDLE, right: true }; if (r() < 0.03) { const v = r(); q.left = v < 0.2; q.right = v > 0.35; } q.jump = (t + p.seat * 11) % 50 < 12 && r() < 0.95; }
    step(s, K); m.eat(s); look(s);
  }
  const q = m.result; for (const e of q.errors) errors.add(e);
  if (q.avg > BUDGET.avg || q.max > BUDGET.max) errors.add(`for mye over nettet: ${q.avg} i snitt, ${q.max} på det meste`);
  if (q.full > BUDGET.full) errors.add(`hele bildet er ${q.full} tegn`);
  if (q.baselines !== 1) errors.add(`hele bildet ble sendt ${q.baselines} ganger`);
  if (s.deathsTotal) errors.add('noen døde');
  for (let t = 0; t < 1800 && s.status !== 'won'; t++) { if (t === 300) removePlayer(s, 'p3'); if (t === 600) addPlayer(s, { id: 'ny', name: 'Ny', char: 4 }); if (t === 900) removePlayer(s, 'p0'); step(s, t % 40 < 30 ? K : {}); look(s); }
  function look(s) { for (const p of s.players) { if (!Number.isFinite(p.x + p.y)) errors.add('en spiller er ingen steder'); if (present(p) && !p.soft && !p.ride && s.walls.some(o => hit(p, o))) errors.add(`tikk ${s.tick}: ${p.id} er inni en vegg (${(p.x / 40).toFixed(1)}, ${(p.y / 40).toFixed(1)})`); } }
  return { errors: [...errors], warnings: [...warnings], net: q };
}
void snapshot;

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) {
  (async () => {                                   // ikke await ytterst: hjernene henter ting herfra
    const [what, a, b, c] = process.argv.slice(2); let bad = 0;
    if (!what || what === 'sjekk') LEVELS.forEach((L, i) => { if (L.world !== 5 || (a && Number(a) !== i + 1)) return; const q = check5(i); bad += q.errors.length; console.log(`Sjekk ${i + 1} ${L.name}: ${q.errors.length ? 'FEIL ' + q.errors.join('; ') : 'i orden'}${q.warnings.length ? '   NB ' + q.warnings.join('; ') : ''}   nett ${q.net.avg}/${q.net.max}, helt bilde ${q.net.full}`); });
    else { const rows = await report5(Number(what) - 1, { hent: c !== 'uten', ...(a ? { ns: a.split(',').map(v => (v === 'alene' ? v : Number(v))) } : {}), ...(b ? { seeds: Number(b) } : {}) }); bad = rows.filter(q => !q.won).length; }
    process.exit(bad ? 1 : 0);
  })();
}
