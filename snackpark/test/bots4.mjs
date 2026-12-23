// Roboter og kontroll for verden 4. Bygger på bots2.mjs og bots3.mjs (søket, kopien og fingrene er de samme).
//   node snackpark/test/bots4.mjs sjekk            den raske kontrollen av alle brettene i verden 4
//   node snackpark/test/bots4.mjs sjekk 17         bare brett 17
//   node snackpark/test/bots4.mjs 17 1,2,10 2      spill brett 17 med 1, 2 og 10, to frø. alene: én som styrer to på tur
//
// Hvert brett kan ha sin egen hjerne i test/brains/<id>.mjs: export default (s, M) => { id: mål }, som i bots3.mjs. Ellers
// brukes brain4 under, som går til neste seng, tar nøkkelen og går til døra. M huskes gjennom spillet.
import { createState, step, addPlayer, removePlayer, snapshot } from '../js/sim.js';
import { LEVELS } from '../js/levels.js';
import { activeBed } from '../js/hotel.js';
import { present, awake } from '../js/folk.js';
import { readFileSync, existsSync } from 'node:fs';
import { HUMAN, rng, mk, createBot, cx, feet, live } from './bots2.mjs';
export * from './bots2.mjs';

const IDLE = { left: false, right: false, jump: false };
const hit = (a, b) => Math.min(a.x + a.w, b.x + b.w) > Math.max(a.x, b.x) && Math.min(a.y + a.h, b.y + b.h) > Math.max(a.y, b.y);

// Neste seng (i rekkefølge), så nøkkelen, så døra.
export function brain4(s) {
  const G = {}, beds = s.objects.filter(o => o.type === 'bed' && o.q.fixed), i = beds.findIndex(b => b.id === s.bed), next = beds[i + 1], d = s.door, k = s.key, ps = live(s).filter(present);
  const near = k && k.holder === null && ps.reduce((a, p) => (!a || Math.abs(p.x - k.x) < Math.abs(a.x - k.x) ? p : a), null);
  for (const [j, p] of ps.entries()) {
    if (d.open || p.hasKey) G[p.id] = { x: d.x + d.w / 2, y: d.y + d.h, tol: 12 };
    else if (next && next.x < (k ? k.x : 1e9)) G[p.id] = { x: next.x + 80, tol: 70 };
    else if (p === near) G[p.id] = { x: k.x + 14, tol: 10, jump: true };
    else G[p.id] = { x: d.x - 90 - 44 * j, tol: 40 };
  }
  return G;
}
export async function brainOf(level) {
  const at = new URL(`brains/${LEVELS[level].id}.mjs`, import.meta.url);
  return existsSync(at) ? (await import(at)).default : brain4;
}

// Ekte pakker: hvor stort blir hvert bilde over nettet, og hvor mange ganger må hele bildet sendes på nytt?
const src = readFileSync(new URL('../js/net.js', import.meta.url), 'utf8') + '\nexport { createPacker };';
const { createPacker } = await import('data:text/javascript,' + encodeURIComponent(src));
export function meter() {
  const pack = createPacker(), keys = new Map(), errors = new Set(); let sum = 0, n = 0, max = 0, full = 0, first = 0, base = 0, ev = [];
  return {
    eat(s) {                                       // hvert tikk. Verten sender hvert annet
      ev.push(...s.events); if (s.tick % 2) return;
      const v = snapshot(s), m = pack({ type: 'snap', s: { ...v, events: ev } }); ev = [];
      const len = m.body.length + JSON.stringify(m.events).length; sum += len; n++; max = Math.max(max, len); base = m.version; if (!first) first = m.version;
      full = Math.max(full, m.baseText.length);
      for (const [k, r] of [...v.players.map(p => ['spiller', p]), ...v.objects.map(o => [o.id, o]), ['bildet', v]]) {
        const sig = Object.keys(r).join(), was = keys.get(k); if (was === undefined) keys.set(k, sig); else if (was !== sig) errors.add(`${k} har ikke alltid de samme feltene`);
        for (const f in r) if (r[f] === undefined) errors.add(`${k}.${f} er undefined`); else if (typeof r[f] === 'number' && !Number.isFinite(r[f])) errors.add(`${k}.${f} er ${r[f]}`);
      }
    },
    get result() { return { avg: Math.round(sum / Math.max(1, n)), max, full, baselines: base, errors: [...errors] }; },
  };
}

// Ett helt spill. Gir { won, ticks, deaths, per, arrived, awakeOut, tucks, carried, beds: { b1: tikk }, wait, net, state }.
//   join: [{ at, add: 'p7' } | { at, remove: 'p1' } | { at, sleep: 'p2', for: 600 }]. at: tikk, eller (s) => boolsk (skjer én gang)
//   useless: [id]: går på måfå og står aldri stille. each(s, M, inputs): hvert tikk, også for å gjøre noe med inputs
//   state: spill videre fra dette. human.lag: tikk fra en gjest trykker til verten merker det
export function play4(level, { n = 3, seed = 1, human = HUMAN, max = 12 * 3600, brain = brain4, solo = false, join = [], useless = [], each, net = false, state } = {}) {
  const s = state || createState(level, mk(solo ? 2 : n), { solo, seed: seed * 101 + 7 }), r = rng(seed * 7919 + level * 31 + n), known = new Set(), M = { steer: 'p0' }, bots = new Map(), late = new Map(), wander = new Map();
  const beds = {}, asleep = new Map(), plan = join.map(j => ({ ...j })), m = net ? meter() : null; let steer = 'p0', swapAt = -99, tucks = 0, carried = 0, wait = 0, mark = 0;
  while (s.status !== 'won' && s.tick < max) {
    for (const j of plan) if (!j.gone && (typeof j.at === 'function' ? j.at(s) : j.at === s.tick)) {
      j.gone = true; if (j.add) addPlayer(s, { id: j.add, name: j.add, char: Number(j.add.slice(1)) % 12 }); else if (j.remove) removePlayer(s, j.remove); else asleep.set(j.sleep, s.tick + (j.for ?? 1e9));
    }
    const G = brain(s, M) || {}, inp = {};
    if (solo && s.players.find(p => p.id === M.steer)?.done) M.steer = live(s)[0]?.id ?? M.steer;       // den ene er framme: styr den andre
    if (solo && M.steer !== steer && s.tick - swapAt > 30) { steer = M.steer; swapAt = s.tick; }
    for (const p of s.players) {
      if (p.done || (solo && p.id !== steer) || (asleep.get(p.id) || 0) > s.tick) continue;
      if (useless.includes(p.id)) { let w = wander.get(p.id); if (!w || w.t-- <= 0) wander.set(p.id, w = { t: 20 + r() * 60 | 0, d: r() < 0.5 ? -1 : 1, j: r() < 0.3 }); inp[p.id] = { left: w.d < 0, right: w.d > 0, jump: w.j && w.t % 30 < 8 }; continue; }
      if (!bots.has(p.id)) bots.set(p.id, createBot(p.id, r, human));
      const g = G[p.id], q = late.get(p.id) || Array(human.lag).fill(IDLE); late.set(p.id, q);
      if (g && g.keys) { q.push({ ...IDLE, ...g.keys }); inp[p.id] = q.shift(); bots.delete(p.id); }
      else if (p.away > 0 || p.ride || p.carry) inp[p.id] = IDLE;
      else inp[p.id] = bots.get(p.id).decide(Object.assign(s, { remains: s.remains || [] }), g || null, known);
      if (!g && s.tick % 200 < 2) inp[p.id] = { ...IDLE, left: s.tick % 400 < 200, right: s.tick % 400 >= 200 };   // en som venter, rører på seg innimellom
    }
    if (each) each(s, M, inp);
    step(s, inp); if (m) m.eat(s);
    for (const o of s.objects) if (o.f && !o.off && !known.has(o.id) && o.st > 0 && s.players.some(p => Math.abs(p.x - o.x) < 600)) known.add(o.id);
    for (const e of s.events) if (e.type === 'tuck') tucks++; else if (e.type === 'baeres') carried++;
    if (!(s.bed in beds)) beds[s.bed] = s.tick;
    if (s.best.at !== mark) { wait = Math.max(wait, s.best.at - mark); mark = s.best.at; }
  }
  return { won: s.status === 'won', ticks: s.tick, deaths: s.deathsTotal, per: Object.fromEntries(s.players.map(p => [p.id, p.deaths])), arrived: s.players.filter(p => p.done).length - carried, tucks, carried, beds, wait, net: m && m.result, state: s };
}
export async function report4(level, { ns = [1, 2, 3, 5, 10, 'alene'], seeds = 2, log = console.log, ...opts } = {}) {
  const brain = opts.brain || await brainOf(level), rows = [];
  log(`Brett ${level + 1}: ${LEVELS[level].name}`);
  for (const n of ns) for (let seed = 1; seed <= seeds; seed++) {
    const q = play4(level, { net: n === 10, ...opts, brain, n: n === 'alene' ? 2 : n, solo: n === 'alene', seed }); rows.push({ n, seed, ...q });
    log(`  n=${n} frø ${seed}: ${q.won ? 'vunnet' : 'IKKE VUNNET ' + live(q.state).map(p => (cx(p) / 40).toFixed(1) + ',' + (feet(p) / 40).toFixed(1)).join(' ')} på ${(q.ticks / 60).toFixed(0)} s, ${q.deaths} netter, ${q.tucks} båret i seng, ${q.carried} båret inn${q.net ? `, nett ${q.net.avg}/${q.net.max}, ${q.net.baselines} hele` : ''}`);
  }
  return rows;
}

// ---------- rask kontroll ----------
export const BUDGET = { avg: 900, max: 1150, full: 14000 };
const TYPES = ['h_lysekrone', 'h_strykejern', 'h_vifte', 'h_teppe', 'h_press', 'h_bad', 'h_stovsuger', 'h_spyling', 'h_gulv', 'h_klem'];

// Ting som ikke skal kunne være galt i et brett. Gir { errors, warnings, net }.
export function check4(level) {
  const L = LEVELS[level], errors = new Set(), warnings = new Set(), sig = d => d.objects.map(o => o.id + ':' + o.type).join(), one = L.build(1);
  if (L.world !== 4) errors.add('mangler world: 4');
  for (const k of ['hard', 'market', 'tips', 'soloHint', 'stuckHint', 'signs']) if (L[k] || one[k]) errors.add(`skal ikke ha ${k}`);
  if (L.hint && L.hint.length > 44) errors.add('hintet er lengre enn 44 tegn');
  if (!L.demos?.length) errors.add('mangler demos');
  for (const d of L.demos || []) { const k = d.keys, last = k[k.length - 1][0]; if (last < 200 || last > 440) errors.add(`en demonstrasjon varer ${(last / 60).toFixed(1)} s, ikke 4-7`); if (k.some((e, i) => i && e[0] < k[i - 1][0])) errors.add('en demonstrasjon går baklengs'); if (k.some(e => !['walk', 'jump', 'stand', 'sit', 'fall', 'sleep'].includes(e[3]))) errors.add('ukjent pose i en demonstrasjon'); }
  for (let v = 0; v < 60; v++) if (L.demos && !L.demos.some(d => v >= d.from && v <= d.to)) { errors.add(`ingen demonstrasjon for framgang ${v}`); break; }
  for (let n = 1; n <= 10; n++) {
    const d = L.build(n), ids = d.objects.map(o => o.id);
    if (new Set(ids).size !== ids.length) errors.add('to ting har samme id');
    if (sig(d) !== sig(one)) errors.add(`andre ting med ${n} spillere enn med én: bruk off, så ingen felt kommer til eller blir borte`);
    for (const r of [...d.solids, ...d.objects]) for (const k of ['x', 'y', 'w', 'h']) if (!Number.isInteger(r[k])) errors.add(`${r.id || r.kind} har ${k}=${r[k]}, ikke hele piksler`);
    for (const o of d.objects) {
      if (o.type === 'gate' && !d.objects.some(b => b.type === 'button' && b.color === o.color)) errors.add(`${o.id}: ingen knapp i samme farge`);
      for (const k of ['upBy', 'offBy', 'onBy', 'dropBy', 'flipBy', 'by']) if (typeof o[k] === 'string' && !d.objects.some(b => b.type === 'button' && b.color === o[k])) errors.add(`${o.id}: ingen knapp har fargen til ${k}`);
      if (o.room && !d.objects.some(r => r.type === 'room' && r.id === o.room)) errors.add(`${o.id}: rommet ${o.room} finnes ikke`);
      if (o.cause && !TYPES.includes(o.cause)) errors.add(`${o.id}: ukjent årsak ${o.cause}`);
    }
  }
  // Plass til ti ved hver seng, og trygt å bli liggende der
  const beds = one.objects.filter(o => o.type === 'bed'); if (!beds.length) errors.add('ingen seng');
  for (const b of beds) {
    const s = createState(level, mk(10));
    const o = s.objects.find(q => q.id === b.id); s.bed = b.id;
    for (const p of s.players) { p.x = -200; s.mod.home(s, p); }
    for (let k = 0; k < 200; k++) step(s, {});
    const w = `${b.id}`; if (s.deathsTotal) errors.add(`${w}: man dør av å ligge i senga`);
    if (s.players.some((p, i) => s.players.slice(i + 1).some(q => hit(p, q)))) errors.add(`${w}: ikke plass til ti`);
    if (s.players.some(p => s.walls.some(q => hit(p, q)))) errors.add(`${w}: noen ligger inni en vegg`);
    if (s.full.some(q => hit(q, { x: o.x, y: o.y - 160, w: o.w, h: 160 }))) errors.add(`${w}: mindre enn 4 ruter luft over`);
  }
  const fixed = beds.filter(b => b.fixed);
  fixed.forEach((b, i) => { const q = fixed[i + 1]; if (q && (q.x - b.x) / 210 > 8) warnings.add(`${((q.x - b.x) / 210).toFixed(0)} s å gå mellom ${b.id} og ${q.id}`); });
  // Ti som trykker på måfå: bildet over nettet, og ingen havner et umulig sted
  const s = createState(level, mk(10)), r = rng(level * 13 + 5), K = {}, m = meter();
  for (let t = 0; t < 3600 && s.status !== 'won'; t++) {
    for (const p of s.players) { const q = K[p.id] ||= { ...IDLE, right: true }; if (r() < 0.03) { const v = r(); q.left = v < 0.2; q.right = v > 0.35; } q.jump = (t + p.seat * 11) % 50 < 12 && r() < 0.95; }
    step(s, K); m.eat(s);
    for (const p of s.players) { if (!Number.isFinite(p.x + p.y)) errors.add('en spiller er ingen steder'); if (present(p) && !p.soft && !p.carry && s.walls.some(o => hit(p, o) && !(o.pass !== undefined && o.pass >> p.seat & 1))) errors.add(`tikk ${s.tick}: ${p.id} er inni en vegg (${(p.x / 40).toFixed(1)}, ${(p.y / 40).toFixed(1)})`); }
  }
  const q = m.result; for (const e of q.errors) errors.add(e);
  if (q.avg > BUDGET.avg || q.max > BUDGET.max) errors.add(`for mye over nettet: ${q.avg} i snitt, ${q.max} på det meste`);
  if (q.full > BUDGET.full) errors.add(`hele bildet er ${q.full} tegn`);
  if (q.baselines !== 1) errors.add(`hele bildet ble sendt ${q.baselines} ganger`);
  return { errors: [...errors], warnings: [...warnings], net: q };
}
export { activeBed, awake };

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) {
  (async () => {                                   // ikke await ytterst: hjernene henter ting herfra
  const [what, a, b] = process.argv.slice(2); let bad = 0;
  if (!what || what === 'sjekk') LEVELS.forEach((L, i) => { if (L.world !== 4 || (a && Number(a) !== i + 1)) return; const q = check4(i); bad += q.errors.length; console.log(`Sjekk ${i + 1} ${L.name}: ${q.errors.length ? 'FEIL ' + q.errors.join('; ') : 'i orden'}${q.warnings.length ? '   NB ' + q.warnings.join('; ') : ''}   nett ${q.net.avg}/${q.net.max}, hele bildet ${q.net.full}`); });
  else { const rows = await report4(Number(what) - 1, { ...(a ? { ns: a.split(',').map(v => (v === 'alene' ? v : Number(v))) } : {}), ...(b ? { seeds: Number(b) } : {}) }); bad = rows.filter(q => !q.won).length; }
  process.exit(bad ? 1 : 0);
  })();
}
