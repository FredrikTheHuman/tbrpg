// Roboter for verden 2, og verktøy for den som lager brett. Bruker bare venstre, høyre og hopp.
//   node snackpark/test/bots2.mjs 6            brett 6, tre spillere, to frø
//   node snackpark/test/bots2.mjs 6 1,2,5 3    brett 6 med 1, 2 og 5 spillere, tre frø for hver
//   node snackpark/test/bots2.mjs 6 vindu      hvor trange er hoppene på brett 6, strekning for strekning
//   node snackpark/test/bots2.mjs sjekk        bare den raske kontrollen av alle brettene i verden 2
//
// En robot tenker som et menneske: den ser spillet LAG tikk for sent og trenger REACT tikk på å bestemme seg, treffer
// tastene litt feil (NOISE), og vet ikke om en felle før noen har sett den slå til. Planen finner den ved å prøve seg
// fram i en kopi av spillet. Tilfeldigheten er sådd, så samme frø gir samme spill.
import { createState, step, snapshot } from '../js/sim.js';
import { LEVELS } from '../js/levels.js';
import { HAZARDS } from '../js/hazards.js';
import { copyMarket } from '../js/market.js';

export const T = 40;
export const HUMAN = { lag: 6, react: 12, noise: 3, look: 700, budget: 260 };   // tikk, tikk, tikk (standardavvik), px, forsøk per plan
const R = Math.round;
const IDLE = { left: false, right: false, jump: false };
export const rng = seed => { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
const gauss = r => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
export const mk = n => Array.from({ length: n }, (_, i) => ({ id: 'p' + i, name: 'Snack ' + i, char: i % 12 }));
export const cx = p => p.x + p.w / 2, feet = p => p.y + p.h, live = s => s.players.filter(p => !p.done), get = (s, id) => s.players.find(p => p.id === id);
const inside = (p, z) => cx(p) > z.x && cx(p) < z.x + z.w && p.y + p.h / 2 > z.y && p.y + p.h / 2 < z.y + z.h;
const within = (p, g) => Math.abs(cx(p) - g.x) <= (g.tol ?? 16) && (g.y === undefined || Math.abs(feet(p) - g.y) <= 6);

// ---------- kopi av spillet ----------
// En egen kopi som kan spilles videre uten at originalen merker det. Brettets faste data deles.
export function copy(s) {
  const m = new Map(), of = x => m.get(x) || x;
  if (s.groups) for (const o of s.solids) if (o.pass !== undefined) m.set(o, { ...o });   // brett 18: gulv som slipper noen gjennom, skifter også
  const objects = s.objects.map(o => { const c = { ...o }; if (o.m) c.m = o.m.live ? { live: o.m.live.slice() } : { ...o.m }; if (o.peas) c.peas = o.peas.map(e => ({ ...e })); if (o.clock) c.clock = { ...o.clock }; m.set(o, c); return c; });
  const rest = s.rest && s.rest.map(o => { const c = { ...o }; m.set(o, c); return c; });
  const players = s.players.map(p => { const c = { ...p }; m.set(p, c); return c; });
  for (const p of players) p.sup = of(p.sup);
  // Verden 4: opptakene til reprisene, og plassene
  const rec = s.rec && Object.fromEntries(Object.entries(s.rec).map(([k, r]) => [k, { ...r, xy: r.xy.slice() }]));
  return { ...s, ...(s.mod ? { rec } : {}), ...(s.groups ? { solids: s.solids.map(of), thin: s.thin.map(of) } : {}), seats: s.seats.map(e => e && { ...e }), objects, rest, players, full: s.full.map(of), walls: s.walls.map(of), decks: s.decks && s.decks.map(of), deadly: [], tides: [], key: s.key && { ...s.key }, door: { ...s.door }, events: [], pend: [], left: new Map(s.left), ...copyMarket(s, of) };
}

// Verden slik én robot ser den for seg: bare den selv, og alt venner holder på plass, blir slik det er nå.
// known: feller noen har sett. De andre finnes ikke i hodet dens, og et falskt gulv ser ekte ut.
export function mind(s, id, known, look = 1e9) {
  const c = copy(s), me = get(c, id), walls = [], gone = new Set(), near = o => o.x < cx(me) + look && o.x + o.w > cx(me) - look;
  for (const p of c.players) if (p !== me && !p.done && !p.soft && !(p.away > 0) && Math.abs(p.vx) < 5 && p.sup && near(p)) walls.push({ x: p.x, y: p.y, w: p.w, h: p.h });
  if (s.think) s.think(c, me, s);                            // brett 18: det den ikke kan vite, tenker den feil om
  c.players = [me]; if (me.sup && me.sup.held !== undefined) me.sup = null;
  if (c.key && c.key.holder !== null && c.key.holder !== id) c.key = null;
  for (const o of c.objects) {
    const f = o.f;
    if (!near(o) && !((s.mod && s.mod.owns(o)) || o.peas || o.type === 'chaser' || o.type === 'mover')) { gone.add(o); continue; }
    if (o.type === 'button') gone.add(o);
    else if (o.type === 'gate') { gone.add(o); if (!o.on) walls.push(o); }
    else if (o.type === 'mover' && o.def.by) { gone.add(o); walls.push({ x: o.x, y: o.y, w: o.w, h: o.h }); }
    if (!f) continue;
    const g = o.f = { ...f }, seen = !known || known.has(o.id);
    if (f.upBy) { g.upBy = undefined; if (o.on) gone.add(o); else if (!f.period && !f.near && !f.still && !f.dropBy) { gone.add(o); if (o.m.a === 3) walls.push({ x: o.x, y: o.y, w: o.w, h: o.h }); } }
    if (f.offBy) { g.offBy = undefined; if (o.on) gone.add(o); }
    if (f.onBy) { g.onBy = undefined; if (!o.hot && !f.near) gone.add(o); }
    if (f.dropBy) { g.dropBy = undefined; if (!f.period && !f.near && o.m.a === 0) gone.add(o); }
    if (f.flipBy) { g.flipBy = undefined; if (o.hot) g.v = -f.v; }
    if (!seen) {
      if (o.type === 'crumble') { g.fake = false; g.delay = 1e9; }
      else if ((o.type === 'spike' && f.near) || (o.type === 'crusher' && f.near) || o.type === 'mimic' || o.type === 'chaser') gone.add(o);
    }
  }
  c.objects = c.objects.filter(o => !gone.has(o));
  c.full = c.full.filter(o => !gone.has(o)).concat(walls); c.walls = c.full.concat(c.objects.filter(o => o.wall || o.type === 'block'));
  c.decks = c.decks && c.decks.filter(o => !gone.has(o));
  if (me.sup && gone.has(me.sup)) me.sup = null;
  return c;
}

// ---------- søk ----------
// Hva kan en finger gjøre? [retning, hopp, tikk, slipp retningen etter så mange tikk]. tikk 0: til man lander.
const GROUND = [[1, 0, 10], [-1, 0, 10], [0, 0, 14], [1, 1, 0], [-1, 1, 0], [0, 1, 0], [1, 1, 0, 26], [1, 1, 0, 14], [-1, 1, 0, 20], [1, 0, 4], [-1, 0, 4]];
const AIR = [[1, 0, 10], [-1, 0, 10], [0, 0, 10]];
const act = (m, k) => { const d = m[3] && k >= m[3] ? 0 : m[0]; return { left: d < 0, right: d > 0, jump: !!m[1] && k < 12 }; };

// Finn trykk som bringer spiller id fra s til goal { x, y?, tol?, score? } uten å dø. s blir ikke rørt.
//   others(s): hva de andre gjør imens (ellers står de stille). budget: antall forsøk. many: stopp ved så mange løsninger.
// Gir { ok, inputs: [ett trykk per tikk], left: piksler igjen, plans: [alle løsninger], doom: den døden som kom nærmest }.
export function find(s, id, goal, { budget = 3000, horizon = Infinity, many = 1, others } = {}) {
  const dist = (p, t = s) => (goal.score ? goal.score(p, t) : Math.abs(cx(p) - goal.x) + (goal.y === undefined ? 0 : 0.9 * Math.abs(feet(p) - goal.y)));
  const p0 = get(s, id), d0 = dist(p0), open = [{ s, g: 0, d: d0, f: d0, up: null }], seen = new Set(), plans = [];
  let best = open[0], doom = null, tries = 0;
  const unroll = n => { const parts = []; for (let q = n; q.up; q = q.up) parts.push(q.inp); return parts.reverse().flat(); };
  const push = n => { let i = open.length; open.push(n); while (i > 0) { const j = i - 1 >> 1; if (open[j].f <= n.f) break; open[i] = open[j]; i = j; } open[i] = n; };
  const pop = () => { const top = open[0], n = open.pop(); if (open.length) { let i = 0; for (;;) { let j = 2 * i + 1; if (j >= open.length) break; if (j + 1 < open.length && open[j + 1].f < open[j].f) j++; if (open[j].f >= n.f) break; open[i] = open[j]; i = j; } open[i] = n; } return top; };
  while (open.length && tries < budget && plans.length < many) {
    const n = pop(), me = get(n.s, id);
    if (n.up && me.sup && (goal.done ? goal.done(n.s, me) : goal.score ? n.d <= 0 : within(me, goal) || (goal.x !== undefined && d0 - n.d > horizon))) { plans.push({ inputs: unroll(n), left: n.d }); continue; }
    for (const m of me.sup ? GROUND : AIR) {
      if (++tries > budget) break;
      const c = copy(n.s), p = get(c, id), dead = p.deaths, inp = []; let hurt = false;
      if (m[1]) p.held = false;
      for (let k = 0; k < (m[2] || 80); k++) {
        const i = act(m, k); inp.push(i); step(c, { ...(others ? others(c) : {}), [id]: i });
        if (p.deaths > dead) { hurt = true; const e = c.events.find(q => (q.who ?? q.id) === id && (q.type === 'die' || q.type === 'fall' || q.type === 'stay')), d = dist({ x: e.x - p.w / 2, y: e.y - p.h, w: p.w, h: p.h }); if (!doom || d < doom.left) doom = { left: d, up: n, inp, cause: e.cause }; break; }
        if (p.done || (!m[2] && k > 3 && p.sup)) break;
      }
      if (hurt) continue;
      const g = n.g + inp.length, d = p.done ? 0 : dist(p, c), key = [p.x >> 3, p.y >> 3, Math.sign(R(p.vx / 80)), p.sup ? 0 : R(p.vy / 90), g / 12 | 0].join();
      if (seen.has(key)) continue; seen.add(key);
      const q = { s: c, g, d, f: g * 3.2 + d * 1.6, up: n, inp };
      if (p.done) { plans.push({ inputs: unroll(q), left: 0 }); continue; }
      if (p.sup && d < best.d) best = q;
      push(q);
    }
  }
  // Ta bort hopp som ikke trengs, så planen ligner det et menneske ville gjort
  for (const q of plans) for (let i = 0; i < q.inputs.length; i++) if (q.inputs[i].jump && !(i && q.inputs[i - 1].jump)) {
    let e = i; while (e < q.inputs.length && q.inputs[e].jump) e++;
    const less = q.inputs.map((v, k) => (k >= i && k < e ? { ...v, jump: false } : v)), c = copy(s), p = get(c, id), dead = p.deaths;
    for (const v of less) { step(c, { ...(others ? others(c) : {}), [id]: v }); if (p.deaths > dead) break; }
    if (p.deaths === dead && (p.done || (p.sup && dist(p, c) <= q.left + 12))) q.inputs = less;
  }
  const first = plans[0] || { inputs: unroll(best), left: best.d };
  return { ok: plans.length > 0, ...first, plans, doom: doom && { left: doom.left, cause: doom.cause, inputs: [...unroll(doom.up), ...doom.inp] }, tries };
}

// Samme trykk, truffet slik en finger treffer: hver tast går ned og opp litt for tidlig eller sent.
export function fumble(inputs, r, noise) {
  if (!noise) return inputs;
  const out = inputs.map(() => ({ ...IDLE }));
  for (const k of ['left', 'right', 'jump']) for (let i = 0; i < inputs.length; i++) if (inputs[i][k] && !(i && inputs[i - 1][k])) {
    let e = i; while (e < inputs.length && inputs[e][k]) e++;
    const a = i === 0 ? 0 : Math.max(0, R(i + gauss(r) * noise)), b = e === inputs.length ? e : Math.max(a + 2, R(e + gauss(r) * noise));
    for (let j = a; j < b && j < out.length; j++) out[j][k] = true;
  }
  return out;
}
// Spill trykkene fra s. Gir 1 hvis id lever hele veien.
export function survives(s, id, inputs, after = 10, others) {
  const c = copy(s), p = get(c, id), d = p.deaths;
  for (let i = 0; i < inputs.length + after; i++) { step(c, { ...(others ? others(c) : {}), [id]: inputs[i] || IDLE }); if (p.deaths > d) return 0; if (p.done) return 1; }
  return 1;
}
// Hvor stor andel av forsøkene går bra når fingeren skjelver?
export function odds(s, id, inputs, { noise = HUMAN.noise, trials = 40, seed = 1, others } = {}) {
  const r = rng(seed); let c = 0; for (let i = 0; i < trials; i++) c += survives(s, id, fumble(inputs, r, noise), 10, others); return c / trials;
}
// Hvor stort er vinduet for hvert hopp? Flytter ett hopp om gangen til det går galt. Under 21 tikk (0,35 s) er for trangt.
// Gir [{ at: tikk, x: ruten man hopper fra, window: tikk }]. Måler til like etter landing.
export function windows(s, id, inputs) {
  const jumps = inputs.flatMap((q, i) => (q.jump && !(i && inputs[i - 1].jump) ? [i] : []));
  return jumps.map(at => {
    let len = 0; while (inputs[at + len] && inputs[at + len].jump) len++;
    const c = copy(s), p = get(c, id); for (let i = 0; i < at; i++) step(c, { [id]: inputs[i] });
    const x = +(cx(p) / T).toFixed(1); let air = 0; { const e = copy(c), q = get(e, id); for (; air < 90; air++) { step(e, { [id]: inputs[at + air] || IDLE }); if (air > 5 && q.sup) break; } }
    const dir = inputs[at], good = k => {
      const e = copy(s), q = get(e, id), d = q.deaths, end = at + k + air + 8;
      for (let i = 0; i < end; i++) { const b = i < at ? inputs[i] : dir, j = i >= at + k && i < at + k + len; step(e, { [id]: i > at + k + air ? { ...IDLE } : { left: b.left, right: b.right, jump: j || (i < at + k && i < at - 1 && b.jump) } }); if (q.deaths > d) return false; }
      return true;
    };
    let a = 0, b = 0; if (!good(0)) return { at, x, window: 0 };
    while (a > -40 && at + a > 0 && good(a - 1)) a--; while (b < 40 && good(b + 1)) b++;
    return { at, x, window: b - a + 1 };
  });
}

// Strekning for strekning, alene og med alle feller kjent: hvor trangt er det trangeste hoppet, og hvor ofte går det bra
// når fingeren skjelver? Gir [{ from, ok, ticks, odds, jumps: [...], doom }]. Den siste går med nøkkelen til døra.
export function sections(level, { budget = 6000, noise = HUMAN.noise } = {}) {
  const L = LEVELS[level].build(1);
  return L.checkpoints.map((c, i) => {
    const s = createState(level, mk(1)), p = s.players[0], next = s.cps[i + 1], d = s.door; s.gcp = i; p.y = s.height + 200; step(s, {}); for (let k = 0; k < 50; k++) step(s, {});
    if (!next) { s.key = { x: p.x, y: p.y, holder: p.id }; p.hasKey = true; }
    const q = find(s, p.id, next ? { x: next.x + 18, y: next.y + 40, tol: 30 } : { x: d.x + 30, done: (t, me) => me.done, score: (me, t) => (t.door.flee ? (t.door.flee.length - t.door.i) * 400 : 0) + Math.abs(cx(me) - t.door.x - 30) + Math.abs(feet(me) - t.door.y - 80) }, { budget, many: 6 });
    let best = null; for (const o of q.plans) { const v = odds(s, p.id, o.inputs, { noise, trials: 30 }); if (!best || v > best.odds) best = { odds: v, inputs: o.inputs }; }
    return { from: i, ok: q.ok, ticks: best ? best.inputs.length : 0, odds: best ? best.odds : 0, jumps: best ? windows(s, p.id, best.inputs) : [], doom: q.doom && q.doom.cause, inputs: best && best.inputs };
  });
}

// ---------- roboten ----------
export function createBot(id, r, human = HUMAN) {
  const D = human.lag + human.react, hand = human.noise * (0.7 + 0.8 * r());     // noen er flinkere enn andre
  let queue = [], hope = [], dead = 0, wait = 0, dull = 0, bestLeft = Infinity, goalX = null, shoved = 0;
  return {
    id,
    ahead: (k) => queue[k] || IDLE,      // det den har tenkt å trykke om k tikk, til den som spiller over et nett
    decide(s, goal, known) {
      const p = get(s, id);
      if (!p || p.done) return IDLE;
      if (p.deaths > dead) { dead = p.deaths; queue = []; hope = []; wait = D + (r() * 25 | 0); dull = 0; bestLeft = Infinity; }   // le ferdig først
      if (wait > 0) { wait--; return IDLE; }
      if (!goal) { queue = []; hope = []; return IDLE; }
      if (goal.x !== goalX) { goalX = goal.x; bestLeft = Infinity; dull = 0; }
      // Gikk det ikke som ventet (noen sto i veien, en felle slo til)? Fingrene fortsetter litt til før hodet er med.
      const h = hope.shift();
      if (h && (Math.abs(h.x - p.x) > 34 || Math.abs(h.y - p.y) > 44) && queue.length > D) { queue.length = D; hope = []; }
      if (queue.length <= D) {
        const c = mind(s, id, known, human.look), me = get(c, id); let alive = true;
        for (const i of queue) { step(c, { [id]: i }); if (me.deaths > dead) { alive = false; break; } }
        if (alive && within(me, goal) && me.sup) { if (!queue.length) { if (goal.jump && s.tick % 30 < 3) return { ...IDLE, jump: true }; return IDLE; } }
        else if (alive) {
          const q = find(c, id, goal, { budget: human.budget, horizon: 260, many: 4 });
          let plan = q.inputs;
          if (q.plans.length > 1) {      // velg den veien som tåler at man bommer litt
            let top = -1; for (const o of q.plans) { let v = 0; for (let k = 0; k < 5; k++) v += survives(c, id, fumble(o.inputs, r, hand)); v -= o.inputs.length / 400; if (v > top) { top = v; plan = o.inputs; } }
          }
          if (q.left < bestLeft - 30) { bestLeft = q.left; dull = 0; } else dull++;
          // Ingen vei videre: der pakker blir liggende, ofrer man seg. Ellers blir man til slutt utålmodig.
          const brave = s.remains.some(z => inside(me, { x: z.x - 80, y: z.y - 80, w: z.w + 160, h: z.h + 160 }));
          if (!q.ok && q.doom && q.doom.left < q.left - 20 && dull > (brave ? 0 : 6)) { plan = q.doom.inputs; dull = 0; }
          else if (!q.ok && dull > 2 && r() < 0.3) plan = [...Array(12)].map((_, k) => ({ left: false, right: false, jump: k < 6 }));   // står noen i veien, hopper man litt
          if (!plan.length) plan = Array(10).fill(IDLE);
          plan = plan.slice(0, 150);
          const n = queue.length, noisy = fumble(plan, r, hand); hope.length = Math.min(hope.length, n); while (hope.length < n) hope.push(null);
          const e = copy(c), m = get(e, id); for (const i of noisy) { step(e, { [id]: i }); hope.push(m.deaths > dead ? null : { x: m.x, y: m.y }); }
          queue.push(...noisy);
        }
      }
      return queue.shift() || IDLE;
    },
  };
}

// Hvor vil hver av dem? Standard: neste sjekkpunkt, så nøkkelen, så døra. Et brett som krever samarbeid, gir sin egen
// brain(s, M) => { id: { x, y?, tol?, jump? } | null }. M er et tomt objekt som huskes gjennom spillet. null: stå stille.
export function brain(s) {
  const G = {}, ps = live(s), next = s.cps[s.gcp + 1], d = s.door, h = ps.find(p => p.hasKey), k = s.key;
  const fetch = k && k.holder === null && !(next && k.x > next.x1) && ps.reduce((a, p) => (!a || Math.abs(p.x - k.x) < Math.abs(a.x - k.x) ? p : a), null);
  ps.forEach((p, i) => {
    if (d.open || p === h) G[p.id] = !d.open && next && next.x < d.x ? { x: next.x + 18, tol: 30 } : { x: d.x + d.w / 2, y: d.y + d.h, tol: 12 };
    else if (p === fetch) G[p.id] = { x: k.x + 14, tol: 10, jump: true };
    else if (next) G[p.id] = { x: next.x + 18, y: next.y + 40, tol: 40 };
    else G[p.id] = { x: Math.max(s.cps[s.gcp].x, d.x - 90 - 44 * i), tol: 40 };
  });
  return G;
}

// Ett helt spill. Gir { won, ticks, deaths, per: { p0: 3, ... }, sections: [{ from, ticks, deaths, causes: { pigg: 2 } }] }.
//   each(s): kalles hvert tikk. opts for createState: samme som i sim.js.
export function play(level, { n = 3, seed = 1, human = HUMAN, max = 10 * 3600, brain: think = brain, each } = {}) {
  const s = createState(level, mk(n)), r = rng(seed * 7919 + level * 31 + n), bots = s.players.map(p => createBot(p.id, r, human)), known = new Set(), M = {};
  const sections = s.cps.map((_, i) => ({ from: i, ticks: 0, deaths: 0, causes: {} }));
  while (s.status !== 'won' && s.tick < max) {
    const G = think(s, M), inp = {}, at = sections[s.gcp];
    for (const b of bots) inp[b.id] = b.decide(s, G[b.id], known);
    step(s, inp); at.ticks++;
    for (const e of s.events) if (e.type === 'die' || e.type === 'fall') { at.deaths++; at.causes[e.cause] = (at.causes[e.cause] || 0) + 1; }
    // Slår en felle til foran øynene på noen, vet alle om den: de sitter i samme stue
    for (const o of s.objects) if (o.f && !known.has(o.id) && (o.type === 'crumble' ? o.st === 2 : o.st > 0) && s.players.some(p => Math.abs(p.x - o.x) < 600)) known.add(o.id);
    if (each) each(s);
  }
  return { won: s.status === 'won', ticks: s.tick, deaths: s.deathsTotal, per: Object.fromEntries(s.players.map(p => [p.id, p.deaths])), sections, state: s };
}

// Mange spill, og en tabell som kan leses. opts som i play, og ns og seeds.
export function report(level, { ns = [1, 2, 4], seeds = 2, log = console.log, ...opts } = {}) {
  const L = LEVELS[level], rows = [], sum = {};
  log(`Brett ${level + 1}: ${L.name}`);
  for (const n of ns) for (let seed = 1; seed <= seeds; seed++) {
    const q = play(level, { ...opts, n, seed }); rows.push({ n, seed, ...q });
    log(`  n=${n} frø ${seed}: ${q.won ? 'vunnet' : 'IKKE VUNNET, sjekkpunkt ' + q.state.gcp + ' ' + live(q.state).map(p => (cx(p) / T).toFixed(1) + ',' + (feet(p) / T).toFixed(1)).join(' ')} på ${(q.ticks / 60).toFixed(0)} s, ${(q.deaths / n).toFixed(1)} dødsfall per person`);
    for (const k of q.sections) { const a = sum[k.from] ||= { ticks: 0, deaths: 0, heads: 0, causes: {} }; a.ticks += k.ticks; a.deaths += k.deaths; a.heads += n; for (const [c, v] of Object.entries(k.causes)) a.causes[c] = (a.causes[c] || 0) + v; }
  }
  for (const [i, a] of Object.entries(sum)) log(`  fra sjekkpunkt ${i}: ${(a.ticks / rows.length / 60).toFixed(0)} s, ${(a.deaths / a.heads).toFixed(1)} per person   ${Object.entries(a.causes).sort((p, q) => q[1] - p[1]).map(([c, v]) => c + ' ' + v).join(', ')}`);
  return rows;
}

// ---------- rask kontroll ----------
// Ting som ikke skal kunne være galt i et brett. Gir { errors, warnings } med setninger.
export function check(level) {
  const L = LEVELS[level], errors = new Set(), stand = new Map(), warnings = new Set(), one = L.build(1), ids = one.objects.map(o => o.id);
  if (new Set(ids).size !== ids.length) errors.add('to ting har samme id');
  if (!Array.isArray(L.signs)) warnings.add('ingen skilt');
  if (L.width % 1 || L.height % 1) errors.add('størrelsen er ikke hele piksler');
  const note = (text, n) => stand.set(text, [...(stand.get(text) || []), n]);
  for (let n = 1; n <= 10; n++) {
    const d = L.build(n), s = createState(level, mk(n));
    for (const r of [...d.solids, ...d.objects]) for (const k of ['x', 'y', 'w', 'h']) if (!Number.isInteger(r[k])) errors.add(`${r.id || r.kind} har ${k}=${r[k]}, ikke hele piksler`);
    for (const o of s.objects) {
      const f = o.f; if (!f) { if (HAZARDS[o.type]) errors.add(o.id + ' ble ikke satt opp'); continue; }
      for (const k of ['upBy', 'offBy', 'onBy', 'dropBy', 'flipBy']) if (f[k] && !d.objects.some(b => b.type === 'button' && b.color === f[k])) errors.add(`${o.id}: ingen knapp har fargen til ${k}`);
      if ((f.onBy || f.dropBy) && d.objects.some(b => b.type === 'button' && b.latch && b.color === (f.onBy || f.dropBy))) errors.add(`${o.id}: knappen låser seg, og da er fellen ute for alltid`);
      if (o.type === 'crusher' && f.period && f.period < f.warn + Math.ceil(f.drop / f.v * 60) + f.hold + f.back) errors.add(`${o.id}: period ${f.period} er kortere enn ett slag`);
      if (o.type === 'crusher' && !f.period && !f.near && !f.still && !f.dropBy && !f.upBy) errors.add(`${o.id}: ingenting setter den i gang`);
      if (o.type === 'spike' && f.cycle && f.cycle.off < f.warn + 21) warnings.add(`${o.id}: inne i bare ${f.cycle.off} tikk`);
      if (o.type === 'shot' && o.peas.length > 5) warnings.add(`${o.id}: ${o.peas.length} erter på en gang`);
      if (o.type === 'chaser') for (const [i, c] of s.cps.entries()) if (inside({ x: c.x, y: c.y, w: 36, h: 40 }, f.run)) errors.add(`${o.id}: sjekkpunkt ${i} ligger i løypa (run)`);
    }
    // Send alle til hvert sjekkpunkt og la dem stå der i ti sekunder. Ingen skal dø av å stå stille, og de skal være framme.
    s.cps.forEach((c, i) => {
      const t = createState(level, mk(n)); t.gcp = i; for (const p of t.players) p.y = t.height + 200;
      step(t, {}); const free = t.players.filter(p => t.players.some(q => q !== p && Math.abs(q.x - p.x) < 36 && Math.abs(q.y - p.y) < 40)).length; if (free) note(`sjekkpunkt ${i}: ikke plass til alle`, n);
      const before = t.deathsTotal; for (let k = 0; k < 600; k++) step(t, {});
      if (t.deathsTotal > before) note(`sjekkpunkt ${i}: man dør av å stå der, eller et sted man starter i samme område`, n);
      if (!live(t).some(p => p.sup && p.sup.kind && cx(p) >= c.x0 && cx(p) <= c.x1 && feet(p) <= c.y1)) errors.add(`sjekkpunkt ${i}: startstedet ligger ikke på fast grunn i sitt eget område`);
      if (t.gcp !== i) errors.add(`sjekkpunkt ${i}: startstedet teller som sjekkpunkt ${t.gcp}`);
    });
    if (L.build(n).objects.some((o, i) => one.objects[i] && one.objects[i].id === o.id && one.objects[i].type !== o.type)) errors.add('en id bytter type med antall spillere');
  }
  one.checkpoints.forEach((c, i) => { const q = one.checkpoints[i + 1]; if (q && Math.abs(q.x - c.x) > 18 * T) warnings.add(`${(Math.abs(q.x - c.x) / T).toFixed(0)} ruter mellom sjekkpunkt ${i} og ${i + 1}`); });
  const s = createState(level, mk(10)); let max = 0; for (let i = 0; i < 1800; i++) { step(s, Object.fromEntries(s.players.map((p, k) => [p.id, { right: (i + k * 31) % 200 < 150, jump: (i + k * 17) % 50 < 6 }]))); if (i % 20 === 0) max = Math.max(max, JSON.stringify({ ...snapshot(s), solids: 0 }).length); }
  if (max > 9000) warnings.add(`bildet er stort: ${max} tegn`);
  for (const [text, n] of stand) errors.add(`${text} (n=${n})`);
  return { errors: [...errors], warnings: [...warnings] };
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) {
  const [what, ns, seeds] = process.argv.slice(2); let bad = 0;
  LEVELS.forEach((L, i) => { if (!L.hard || (Number(what) && Number(what) !== i + 1)) return; const q = check(i); bad += q.errors.length; console.log(`Sjekk ${i + 1} ${L.name}: ${q.errors.length ? 'FEIL ' + q.errors.join('; ') : 'i orden'}${q.warnings.length ? '   (obs: ' + q.warnings.join('; ') + ')' : ''}`); });
  if (ns === 'vindu') {
    for (const q of sections(Number(what) - 1)) {
      const w = q.jumps.reduce((a, j) => (!a || j.window < a.window ? j : a), null);
      console.log(`  fra sjekkpunkt ${q.from}: ${q.ok ? `${(q.ticks / 60).toFixed(1)} s, går bra ${Math.round(q.odds * 100)} % av gangene, ${q.jumps.length} hopp` + (w ? `, trangest ved rute ${w.x}: ${w.window} tikk (${(w.window / 60).toFixed(2)} s)${w.window < 21 ? ' FOR TRANGT?' : ''}` : '') : 'fant ingen vei for én (døde mest av ' + q.doom + ')'}`);
    }
  } else if (Number(what)) bad += report(Number(what) - 1, { ns: (ns || '3').split(',').map(Number), seeds: Number(seeds) || 2 }).filter(q => !q.won).length;
  process.exit(bad ? 1 : 0);
}
