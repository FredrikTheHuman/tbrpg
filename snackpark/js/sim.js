// Snack Park: spillogikk uten DOM, klokke eller tilfeldighet.
//
// Bevegelse: alle posisjoner er heltall, resten av en piksel spares i rx/ry.
// Hver forflytning er et sveip som stopper i kontakt, aldri inni noe. Derfor
// kan ingenting tunnelere, og en stabel ligger piksel mot piksel og skjelver ikke.
//
// Hvem trengs? Kravene (need) regnes ut på nytt hvert tikk fra hvem som faktisk kan hjelpe, se
// levels.js. Derfor kan folk gå fra spillet midt i et brett uten at resten blir sittende fast.
import { buttonRow } from './knapper.js';
import { LEVELS } from './levels.js';
import { setupHazards, stepHazards, settleHazards, danger, bounce, leaveRest, calmAt, hazardRow, looseRows } from './hazards.js';
import { present, passes, holds, takeSeat, leaveSeat, hash } from './folk.js';
import { traits } from './traits.js';
import { HOTEL } from './hotel.js';
import { SKY } from './sky.js';
import { setupMarket, stepMarket, lateMarket, settleMarket, useSim, greet, joinCp, spill, revive, handOut, leap, strength, weight, mayPress, pressers, scale, noodleIn, marketPlayer, marketRow, faceRow, tie } from './market.js';

export const TICK = 1 / 60;
export const PLAYER_W = 36, PLAYER_H = 40;

const G = 1500, VMAX = 720;            // tyngdekraft, største fallfart
const JUMP = 545, HOP = 410;           // vanlig hopp (ca. 94 px), hopp med noen på hodet (ca. 52 px)
const RUN = 210, ACC = 2600, AIR = 1900, DEC = 3200;
const COYOTE = 7, BUFFER = 8;          // tikk
const NUDGE = 8, LEDGE = 8;            // snillhet i hjørner og kanter, px
const BLOCK_V = 75, LIFT_UP = 80, LIFT_DOWN = 130;
const KEY = 28, SINK = 18;             // hvor dypt man synker i sjokoladen før man er ute
const GRACE = 30;                      // så lenge et hopp på heisen fortsatt teller
const LINGER = 18;                     // så lenge en port, bro eller flåte tåler at noen letter på foten
const PAN = 60, PAN_DOWN = 130;        // vekta: fart, og hvor dypt den går når for mange står på én side

// Verden 2 (brett med hard: true). Resten av det slemme ligger i hazards.js.
const SAFE = 45, SPARED = 60;          // tikk uten fare etter gjenstart, og etter at badringen røk
const PITY = 15, AGAIN = 8;            // så mange dødsfall uten framgang gir badring, og så mange til gir en ny
const ASLEEP = 1200;                   // har man ikke rørt seg på så lenge, kan man ikke holde på nøkkelen
const FLOAT = 980;                     // badringen spretter opp av sjokoladen med denne farten

// Reglene til verden 4 og 5. Hva modulen må kunne, står øverst i hotel.js og sky.js.
const MODULES = { hotel: HOTEL, sky: SKY };
const moduleOf = tr => MODULES[Object.keys(MODULES).find(k => tr[k])] || null;

const NOTSOLID = { choco: 1 };
const xo = (a, b) => Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
const yo = (a, b) => Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
const hit = (a, b) => xo(a, b) > 0 && yo(a, b) > 0;
const alive = s => s.players.filter(present);
const ev = (s, type, x, y, more) => s.events.push({ type, x: Math.round(x), y: Math.round(y), ...more });

// ---------- oppsett ----------

const count = v => Math.max(0, Math.floor(Number(v)) || 0);

function newPlayer(p) {
  return { id: p.id, name: String(p.name ?? '').slice(0, 14), char: p.char | 0, x: 0, y: 0, w: PLAYER_W, h: PLAYER_H,
    vx: 0, vy: 0, rx: 0, ry: 0, face: 1, ground: false, hasKey: false, done: false, deaths: count(p.deaths),
    coyote: 0, buf: 0, drift: 0, held: false, cp: 0, air: 0, sup: null, lift: null, liftT: -999,
    seat: -1, safe: 0, float: 0, still: 0, floorT: -999, pity: 0, ring: false };   // bare verden 2
}

function applyLevel(s, n) {
  const L = LEVELS[s.level], d = L.build(Math.max(1, n));
  const old = new Map((s.objects || []).map(o => [o.id, o]));
  s.width = L.width; s.height = L.height;
  s.solids = d.solids.map(r => ({ ...r }));
  s.full = s.solids.filter(r => !NOTSOLID[r.kind] && r.kind !== 'thin');
  s.thin = s.solids.filter(r => r.kind === 'thin');
  s.choco = s.solids.filter(r => r.kind === 'choco');
  s.cps = d.checkpoints; s.zones = d.zones || {};
  s.objects = d.objects.map(def => {
    const o = { need: 0, have: 0, on: false, color: '', stop: '', ...def, def, r: 0 };
    o.x0 = o.x; o.y0 = o.y;
    const w = old.get(o.id);
    if (w && w.type === o.type) {
      // samme brett, nytt antall spillere: behold det som er oppnådd
      if (o.type !== 'gate' && o.type !== 'button') { o.x = w.x; o.y = w.y; }
      // Flåter beholder størrelsen, så ingen mister gulvet under seg. Heisen blir bare større.
      if (o.type === 'mover' || (o.type === 'lift' && w.w > o.w)) {
        o.w = w.w; o.def = { ...def, x: w.def.x, y: w.def.y, w: w.w, tx: w.def.tx, ty: w.def.ty, speed: w.def.speed };
        o.x0 = w.x0; o.y0 = w.y0; if (o.type === 'lift') o.x = w.x;
      } else if (o.type === 'lift') o.x = o.x0;
      for (const k of ['on', 'r', 'u', 'vy', 'latched', 'linger', 'have']) if (w[k] !== undefined) o[k] = w[k];
    }
    return o;
  });
  s.keyHome = d.key ? { x: d.key.x, y: d.key.y } : null;   // finalen har ingen
  const open = s.door && s.door.open, was = s.door;
  s.door = { ...d.door, open: !!open };
  s.hard = !!L.hard;
  if (s.hard) {
    // gcp: så langt er gruppa kommet. keyCp: når den er forbi dette punktet, kommer en glemt nøkkel etter.
    if (s.gcp === undefined) { s.gcp = 0; s.keyCp = d.key.cp ?? Math.max(0, s.cps.filter(c => c.x0 <= d.key.x).length - 1); }
    if (d.door.flee) Object.assign(s.door, was ? { x: was.x, y: was.y, i: was.i, run: was.run, st: was.st } : { i: 0, run: false, st: 0 });
    setupHazards(s, d, old);
  }
  s.market = !!L.market;                   // verden 3: båndene og trampolinene fra verden 2, men ikke det slemme
  if (s.market) { setupHazards(s, d, old); setupMarket(s, d, old); }
  s.n = n;
  if (s.mod) { setupHazards(s, d, old); s.mod.setup(s, d, old); }
  s.rev = (s.rev || 0) + 1;
  findWalls(s);
}

// deathsTotal: hvor mange ganger gruppa har dødd så langt, også de som har gått. Uten den summeres spillernes tall.
// deathsLevel: bare hvis brettet startes på nytt og fallene fra forrige forsøk skal telle med på brettet.
// solo: én person styrer alle på tur ("Øv alene"), så ingenting kan kreve to som dytter samtidig.
// seed: bestemmer alt som ser tilfeldig ut på brettet. Verten lager det én gang for hvert brett.
export function createState(levelIndex, players, { deathsTotal = 0, deathsLevel = 0, solo = false, seed = 1 } = {}) {
  const level = Math.max(0, Math.min(LEVELS.length - 1, levelIndex | 0));
  const s = { tick: 0, level, solo, status: 'playing', events: [], pend: [], players: [], rev: 0, left: new Map(), seats: [], seed: seed | 0,
    deathsLevel: count(deathsLevel), deathsTotal: Math.max(count(deathsTotal), players.reduce((a, p) => a + count(p.deaths), 0)) };
  s.tr = traits(level); s.mod = moduleOf(s.tr); s.rnd = key => hash(s.seed, key);
  if (s.mod) s.mod.begin(s);
  applyLevel(s, players.length);
  s.key = s.keyHome && { x: s.keyHome.x, y: s.keyHome.y, holder: null };
  for (const p of players) { const q = newPlayer(p); takeSeat(s, q, p.seat); if (s.market) greet(s, q); if (s.mod) s.mod.join(s, q); else place(s, q); s.players.push(q); if (s.hard) q.safe = SAFE; }
  if (s.market) handOut(s);
  settle(s);
  return s;
}

export function addPlayer(s, info) {
  if (s.players.some(p => p.id === info.id)) return;
  const p = newPlayer(info), rest = alive(s);
  takeSeat(s, p, info.seat);
  if (s.market) greet(s, p);
  // En som var med tidligere på brettet får tallet sitt tilbake. Det ligger alt i summen for gruppa.
  p.deaths = Math.max(p.deaths, s.left.get(p.id) || 0); s.left.delete(p.id);
  s.deathsTotal = Math.max(s.deathsTotal, s.players.reduce((a, q) => a + q.deaths, p.deaths));
  // Den nye kommer inn hos den som er lengst bak, så brettet krever aldri mer enn før.
  p.cp = s.hard ? s.gcp : s.market ? joinCp(s, rest) : rest.length ? Math.min(...rest.map(q => q.cp)) : 0;
  if (s.status === 'won') { if (s.mod) s.mod.join(s, p); p.done = true; s.players.push(p); return; }
  rescale(s, s.players.length + 1);
  if (s.mod) s.mod.join(s, p); else place(s, p);
  s.players.push(p);
  if (s.hard) { p.safe = SAFE; calmAt(s, p); }
  settleOutside(s);
}

export function removePlayer(s, id) {
  const i = s.players.findIndex(p => p.id === id);
  if (i < 0) return;
  const [p] = s.players.splice(i, 1);
  s.left.set(p.id, p.deaths); leaveSeat(s, p);
  if (s.mod) s.mod.leave(s, p);
  if (p.hasKey) dropKey(s, p);
  if (s.status === 'won' || !s.players.length) return;
  rescale(s, s.players.length);
  settleOutside(s);
}

// Hendelser som skjer mellom to tikk, meldes i det neste.
function settleOutside(s) {
  const now = s.events;
  s.events = s.pend; settle(s); s.events = now;
}

function rescale(s, n) {
  if (s.door.open || n === s.n) return;     // døra er åpen: ingenting kreves lenger
  applyLevel(s, n);
  if (s.key && s.key.holder === null && !s.key.loose) s.key = { x: s.keyHome.x, y: s.keyHome.y, holder: null };
  // En vegg kan ha blitt høyere: løft de som sto oppå den.
  for (const p of alive(s)) if (blockedAt(s, p, p)) {
    const y = p.y;
    for (let a = 4; a <= 160 && blockedAt(s, p, p); a += 4) p.y = y - a;
    if (blockedAt(s, p, p)) { if (s.mod) s.mod.home(s, p); else place(s, p); }
  }
}

function dropKey(s, by) {
  for (const p of s.players) p.hasKey = false;
  if (s.mod) { s.key = { x: s.key.x, y: s.key.y, holder: null, loose: true }; s.mod.restKey(s); return; }
  if (s.hard || s.market) {                // verden 2: nøkkelen følger gruppa, så ingen må tilbake etter den. Verden 3: den følger den som hadde den
    const c = s.cps[s.hard ? s.gcp : by.cp];
    s.key = { x: c.x + (PLAYER_W - KEY) / 2, y: c.y + 6, holder: null, loose: true }; s.keyCp = s.gcp;
    return;
  }
  s.key = { x: s.keyHome.x, y: s.keyHome.y, holder: null };
}

// Finn en ledig plass ved sjekkpunktet, med fast grunn under.
function place(s, p) {
  const c = s.cps[s.hard ? s.gcp : p.cp];
  p.vx = p.vy = p.rx = p.ry = 0; p.sup = null; p.buf = p.coyote = 0; p.air = 0; p.drift = 0;
  for (let row = 0; row < (s.hard || s.market ? 12 : 4); row++) for (let k = 0; k < 21; k++) {
    const dx = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 42;
    p.x = c.x + dx; p.y = c.y + PLAYER_H - p.h - row * PLAYER_H;
    if (p.x < c.x0 || p.x + p.w > c.x1 || blockedAt(s, p, p, true)) continue;
    return;
  }
  p.x = c.x; p.y = c.y;   // helt fullt: overlapp løser seg selv, se free()
}

// ---------- kollisjon ----------

// Alt som er massivt akkurat nå. Lages på nytt av settle(), for det er bare der porter skifter.
function findWalls(s) { s.walls = (s.mod ? s.full.filter(o => !o.off) : s.full).concat(s.objects.filter(o => !o.off && (o.type === 'block' || (o.type === 'gate' && !o.on) || o.wall))); }

function blockedAt(s, r, self, all) {
  for (const o of s.walls) if (o !== self && hit(r, o) && !(self && passes(o, self))) return true;
  for (const p of s.players) if (p !== self && present(p) && !p.soft && (all || !through(self, p)) && hit(r, p)) return true;
  return false;
}

// Verden 3: den som har sovnet (ghost, se market.js), står ikke i veien. Man går rett gjennom, men lander på hodet som før.
const through = (e, p) => (p.ghost && !!e && e.held !== undefined) || !!(e && e.ghost);

// Hvor langt kan e flytte seg d piksler? Den som allerede overlapper noe, stoppes ikke av det.
function freeX(s, e, d) {
  if (!d) return 0;
  const test = o => {
    if (o === e || yo(e, o) <= 0 || passes(o, e)) return;
    if (d > 0) { const g = o.x - e.x - e.w; if (g >= 0 && g < d) d = g; }
    else { const g = e.x - o.x - o.w; if (g >= 0 && -g > d) d = -g; }
  };
  for (const o of s.walls) test(o);
  for (const p of s.players) if (present(p) && !p.soft && !through(e, p)) test(p);
  if (d > 0) d = Math.min(d, Math.max(0, s.width - e.x - e.w));
  else if (d < 0) d = Math.max(d, Math.min(0, -e.x));
  return d || 0;
}

function freeY(s, e, d, skip) {
  if (!d) return 0;
  const test = o => {
    if (o === e || xo(e, o) <= 0 || (skip && skip.includes(o)) || passes(o, e) || !holds(o, e)) return;
    if (d > 0) { const g = o.y - e.y - e.h; if (g >= 0 && g < d) d = g; }
    else { const g = e.y - o.y - o.h; if (g >= 0 && -g > d) d = -g; }
  };
  for (const o of s.walls) test(o);
  for (const p of s.players) if (present(p) && (d > 0 || !(p.soft || through(e, p)))) test(p);   // en som sover, kan man lande på, men ikke skalle i
  if (d > 0) {                               // plattformer man bare lander på ovenfra
    for (const o of s.thin) test(o);
    for (const o of s.objects) if ((o.type === 'lift' || o.type === 'mover') && !o.off) test(o);
    if (s.decks) for (const o of s.decks) test(o);
  }
  return d || 0;
}

// Hva står p på? Størst overlapp vinner; heisen vinner alltid over gulvet den ligger i.
function support(s, p) {
  let best = null, score = 0;
  const feet = p.y + p.h;
  const test = (o, vy, bonus) => {
    if (o === p || o.y !== feet || p.vy < vy || passes(o, p) || !holds(o, p)) return;
    const v = xo(p, o);
    if (v > 0 && v + bonus > score) { score = v + bonus; best = o; }
  };
  for (const o of s.objects) if (o.off) continue; else if (o.type === 'lift') test(o, 0, 100); else if (o.type === 'mover') test(o, 0, 0.5);
  for (const o of s.walls) test(o, 0, 0);
  for (const o of s.thin) test(o, 0, 0);
  if (s.decks) for (const o of s.decks) test(o, 0, 0);
  for (const q of s.players) if (present(q)) test(q, q.vy, 0.25);
  return best;
}
const isP = o => !!o && o.held !== undefined;

// Står p på o, eller på noen som gjør det?
const root = p => { let q = p.sup, i = 0; while (isP(q) && i++ < 20) q = q.sup; return q; };
const riding = (p, o) => root(p) === o;

// Alle som står direkte eller indirekte oppå e.
function above(s, e, out = []) {
  for (const q of s.players) if (present(q) && q !== e && !out.includes(q) && q.y + q.h === e.y && xo(q, e) > 0) { out.push(q); above(s, q, out); }
  return out;
}

// Løft p med hele stabelen, så langt den øverste har plass.
function raise(s, group, d) {
  let m = d;
  for (const q of group) m = Math.min(m, -freeY(s, q, -d, group));
  for (const q of group) q.y -= m;
  return m;
}

useSim({ freeX, freeY, above });         // market.js flytter ting med de samme sveipene
HOTEL.useSim({ freeX, freeY, above, blockedAt, movePlatform, raise, dropKey });

// ---------- ett tikk ----------

export function step(s, inputs) {
  s.events = s.pend; s.pend = [];
  s.tick++;
  if (s.status !== 'playing') return s;
  if (s.mod && s.mod.still(s, inputs)) { settle(s); return s; }   // ingen er våkne: alt venter
  const ps = alive(s);
  for (const p of ps) {
    const i = (inputs && inputs[p.id]) || {};
    p.dir = (i.right ? 1 : 0) - (i.left ? 1 : 0);
    if (i.jump && !p.held) p.buf = BUFFER; else if (p.buf > 0) p.buf--;
    p.held = !!i.jump;
    if (p.dir) p.face = p.dir;
    p.want = 0;
    p.sup = support(s, p);
  }
  for (const o of s.objects) if (o.off) continue; else if (o.type === 'lift') moveLift(s, o); else if (o.type === 'mover') moveMover(s, o);
  for (const o of s.objects) if (o.type === 'block') moveBlock(s, o);
  if (s.hard) stepHazards(s, ps);
  let free = ps;                           // de som går på egne bein
  if (s.market) { stepHazards(s, ps); free = stepMarket(s, ps, inputs); }
  if (s.mod) { s.bodies = ps; stepHazards(s, ps.filter(p => s.mod.awake(s, p))); free = s.mod.early(s, ps, inputs); }
  moveX(s, free);
  moveY(s, free);
  if (s.market) lateMarket(s, ps);
  if (s.mod) s.mod.late(s, ps);
  rules(s, s.mod ? ps.filter(present) : ps);
  settle(s);
  return s;
}

function movePlatform(s, o, dx, dy) {
  if (dy < 0) {
    // Ta med alle med føttene mellom gammel og ny høyde, og stablene deres.
    const riders = s.players.filter(p => present(p) && p.vy >= 0 && xo(p, o) > 0 && p.y + p.h <= o.y && p.y + p.h > o.y + dy);
    for (const p of riders) {
      const need = p.y + p.h - (o.y + dy);
      if (need <= 0) continue;
      const g = [p, ...above(s, p)];
      if (g.some(q => -freeY(s, q, -need, g) < need)) return false;
      raise(s, g, need);
    }
    o.y += dy;
  } else if (dy > 0) {
    const riders = s.players.filter(p => p.sup === o && p.vy >= 0);
    o.y += dy;
    for (const p of riders) {
      const d = freeY(s, p, dy), g = above(s, p);
      p.y += d;
      for (const q of g) q.y += freeY(s, q, d);
    }
  }
  if (dx) {
    for (const p of s.players) if (present(p) && p.sup === o) p.want += dx;
    o.x += dx;
  }
  return true;
}

function moveLift(s, o) {
  const go = o.have >= o.need, target = go ? o.def.top : o.y0;
  if (o.y === target) { o.r = 0; return; }
  o.r += (go ? LIFT_UP : LIFT_DOWN) * TICK;
  const d = Math.min(Math.trunc(o.r), Math.abs(target - o.y));
  o.r -= Math.trunc(o.r);
  if (d) movePlatform(s, o, 0, Math.sign(target - o.y) * d);
}

// Fram og tilbake mellom (x,y) og (tx,ty) med pause i hver ende.
export function moverPos(o, u) {
  const { x, y, tx, ty, speed, pause } = o.def;
  const len = Math.abs(tx - x) + Math.abs(ty - y), run = Math.round(len / speed / TICK), half = run + pause;
  let v = u % (2 * half), k = v < half ? Math.max(0, v - pause) / run : 1 - Math.max(0, v - half - pause) / run;
  return { x: Math.round(x + (tx - x) * k), y: Math.round(y + (ty - y) * k) };
}
// Vekta: jevn synking så lenge forskjellen er innenfor det den tåler, rett i sjokoladen når den er større.
function panDip(diff, limit) {
  const k = Math.abs(diff), each = 18;     // med to i forskjell når man fortsatt opp på den andre skåla
  return Math.sign(diff) * (k <= limit ? k * each : diff > 0 ? PAN_DOWN : limit * each);
}
function moveMover(s, o) {
  const f = o.def, x = o.x;
  o.go = 0;
  if (f.by || f.scale) {                     // styrt av knapper, eller en av de to skålene på vekta
    let tx = o.x0, ty = o.y0;
    if (f.by) { if (o.on) { tx = f.tx; ty = f.ty; } }
    else ty += panDip(o.have - (s.objects.find(q => q.id === f.scale)?.have || 0), f.limit);
    if (o.x === tx && o.y === ty) { o.r = 0; return; }
    o.r += (f.speed || PAN) * TICK;
    const d = Math.trunc(o.r), go = v => Math.sign(v) * Math.min(d, Math.abs(v)); o.r -= d;
    if (d) movePlatform(s, o, go(tx - o.x), go(ty - o.y));
    o.go = Math.sign(tx - x) * (f.speed || 0);
    return;
  }
  const u = (o.u || 0) + 1, q = moverPos(o, u);
  if (movePlatform(s, o, q.x - o.x, q.y - o.y)) o.u = u;
  o.go = Math.sign(o.x - x) * f.speed;
}

function moveBlock(s, o) {
  // Hvem dytter? De som står inntil klossen og går mot den, køen bak dem og de på hodet deres.
  const count = dir => {
    const chain = [];
    const near = (p, r) => { const g = dir > 0 ? r.x - p.x - p.w : p.x - r.x - r.w; return g >= 0 && g <= 3 && yo(p, r) > 0; };
    let front = [o];
    while (front.length) {
      const next = alive(s).filter(p => !chain.includes(p) && p.dir === dir && p.sup && front.some(r => near(p, r) || (isP(r) && p.sup === r)));
      chain.push(...next); front = next;
    }
    return s.market ? strength(chain) : chain.length;
  };
  const r = count(1), l = count(-1), dir = Math.sign(r - l);
  let stop = '';                             // den som står i veien når nok folk dytter
  o.have = Math.abs(r - l);
  o.on = o.have >= o.need && dir !== 0;
  if (o.on) {
    o.r += BLOCK_V * TICK;
    let d = Math.trunc(o.r) * dir; o.r -= Math.trunc(o.r);
    d = dir > 0 ? Math.min(d, o.def.maxX - o.x) : Math.max(d, o.def.minX - o.x);
    const free = freeX(s, o, d);
    if (!d) stop = o.stop;
    else if (!free) stop = alive(s).find(p => yo(p, o) > 0 && (dir > 0 ? p.x - o.x - o.w : o.x - p.x - p.w) === 0)?.id || '';
    d = free;
    if (d) { for (const p of s.players) if (p.sup === o) p.want += d; o.x += d; }
  } else o.r = 0;
  o.stop = stop;
  o.vy = Math.min(VMAX, (o.vy || 0) + G * TICK);
  const fy = freeY(s, o, Math.trunc(o.vy * TICK)); if (fy) o.y += fy; else if (o.vy > 60) o.vy = 0;
}

function moveX(s, ps) {
  for (const p of ps) {
    const goal = p.dir * (p.run || RUN), a = (p.dir ? (p.sup ? ACC : AIR) : DEC) * TICK;
    if (!p.pulled) p.vx += Math.max(-a, Math.min(a, goal - p.vx));   // i nudelen er farten alt regnet ut
    // Hopper man på en flåte i fart, følger man med den i lufta og lander der man hoppet.
    if (p.sup) p.drift = root(p)?.go || 0;
    p.rx += (p.vx + (p.sup ? 0 : p.drift)) * TICK;
    const d = Math.trunc(p.rx); p.rx -= d; p.want += d; p.own = d;
    p.depth = 0; for (let q = p.sup; isP(q) && p.depth < 20; q = q.sup) p.depth++;
  }
  // Nederst i stabelen først, og den som går foran før den som går bak.
  const order = [...ps].sort((a, b) => a.depth - b.depth || (Math.sign(b.want) - Math.sign(a.want)) || (a.want > 0 ? b.x - a.x : a.x - b.x));
  for (let pass = 0; pass < 2; pass++) for (const p of order) {
    if (!p.want) continue;
    let d = freeX(s, p, p.want);
    p.x += d;
    if (d !== p.want && ledge(s, p, Math.sign(p.want))) { const e = freeX(s, p, p.want - d); p.x += e; d += e; }
    p.want -= d;
    if (d) for (const q of ps) if (q.sup === p) q.want += d;
  }
  for (const p of ps) if (p.want && Math.sign(p.want) === Math.sign(p.vx)) {
    p.rx = 0; p.vx = Math.sign(p.vx) * Math.min(90, Math.abs(p.vx)); if (!p.sup) p.drift = 0;
  }
}

// Bommet man på en kant med noen få piksler, blir man hjulpet opp.
function ledge(s, p, dir) {
  if (p.sup || p.vy < -40 || above(s, p).length) return false;
  for (let a = 1; a <= LEDGE; a++) if (!blockedAt(s, { x: p.x + dir, y: p.y - a, w: p.w, h: p.h }, p) && !blockedAt(s, { x: p.x, y: p.y - a, w: p.w, h: p.h }, p)) {
    p.y -= a; p.vy = Math.max(0, p.vy); return true;
  }
  return false;
}

function moveY(s, ps) {
  for (const p of ps) p.sup = support(s, p);
  for (const p of ps) {
    if (p.sup) p.coyote = COYOTE; else if (p.coyote > 0) p.coyote--;
    p.depth = 0; for (let q = p.sup; isP(q) && p.depth < 20; q = q.sup) p.depth++;
    p.dy = 0;
  }
  // Man kan ikke sprette videre fra en som selv er i lufta: tårnet må stå på noe.
  for (const p of ps) p.firm = !p.sup || !!root(p);
  for (const p of ps) if (p.buf > 0 && p.coyote > 0 && p.firm) {
    const carrying = ps.some(q => q.sup === p);
    p.vy = -(s.market ? leap(s, p, ps, JUMP, HOP) : carrying ? HOP : JUMP); p.ry = 0; p.buf = p.coyote = 0;
    p.sup = null; p.depth = 0;
    ev(s, 'jump', p.x + p.w / 2, p.y + p.h);
  }
  const order = [...ps].sort((a, b) => a.depth - b.depth || b.y - a.y);
  for (const p of order) {
    const q = p.sup;
    if (isP(q)) {                            // følger den under, nøyaktig
      if (q.dy > 0) { const d = freeY(s, p, q.dy); p.y += d; p.dy = d; }
      p.vy = q.vy; p.ry = 0;
      continue;
    }
    p.vy = Math.min(VMAX, p.vy + G * TICK);
    p.ry += p.vy * TICK;
    let d = Math.trunc(p.ry); p.ry -= d;
    if (d > 0) {
      const f = freeY(s, p, d);
      p.y += f; p.dy = f;
      if (f < d) p.ry = 0;
    } else if (d < 0) {
      const up = [p, ...above(s, p)];
      let m = raise(s, up, -d);
      if (m < -d && up.length === 1 && nudge(s, p)) m += raise(s, up, -d - m);
      p.dy = -m;
      if (m < -d) { p.vy = 0; p.ry = 0; }
    }
  }
  // Hvem står nå?
  for (const p of [...ps].sort((a, b) => b.y - a.y)) {
    p.sup = support(s, p);
    const was = p.ground;
    p.ground = !!p.sup;
    if (p.sup) {
      p.vy = isP(p.sup) ? p.sup.vy : 0; if (!isP(p.sup)) p.ry = 0;
      if (!was && p.air > 8) ev(s, 'land', p.x + p.w / 2, p.y + p.h);
      p.air = 0;
    } else p.air++;
  }
}

// Hodet traff et hjørne: gli rundt det.
function nudge(s, p) {
  for (let a = 1; a <= NUDGE; a++) for (const k of [a, -a]) {
    if (p.dir && Math.sign(k) !== p.dir && a > 4) continue;
    if (freeX(s, p, k) === k && !blockedAt(s, { x: p.x + k, y: p.y - 1, w: p.w, h: p.h }, p)) { p.x += k; return true; }
  }
  return false;
}

// ---------- regler ----------

function rules(s, ps) {
  for (const p of ps) {
    const cx = p.x + p.w / 2, feet = p.y + p.h;
    if (s.mod) { if (s.mod.rules(s, p)) continue; }  // død, eller sover og rører ingenting
    else if (s.hard) {
      const d = danger(s, p);
      if (d && perish(s, p, d)) continue;
      bounce(s, p);
      advance(s, p);
    }
    // ute av banen eller i sjokoladen
    else if (s.market ? spill(s, p) : p.y > s.height || s.choco.some(c => cx > c.x && cx < c.x + c.w && feet > c.y + SINK)) {
      ev(s, 'fall', cx, feet, { id: p.id });
      p.deaths++; s.deathsTotal++; s.deathsLevel++;
      if (s.market) revive(s, p);
      if (p.hasKey) dropKey(s, p);
      place(s, p); p.ground = false;
      continue;
    }
    // Man starter igjen der man sist sto trygt på fast grunn, også om man har gått tilbake.
    // Da flytter et fall aldri noen forbi en hindring, verken fram eller tilbake.
    if (!s.hard && !s.mod && p.sup && !isP(p.sup) && p.sup.kind) for (let i = s.cps.length - 1; i >= 0; i--) {
      const c = s.cps[i];
      if (cx >= c.x0 && cx <= c.x1 && feet > c.y0 && feet <= c.y1) { p.cp = i; break; }
    }
    if (s.hard && p.hasKey && p.still >= ASLEEP && !s.door.open) dropKey(s);   // sovner den med nøkkelen, får gruppa den tilbake
    const k = s.key;
    const near = k && k.loose ? 12 : 4;    // en sovende kan stå oppå en nøkkel som er mistet: da når man den fra siden
    if (k && k.holder === null && !(s.hard && p.still >= ASLEEP) && hit(p, { x: k.x - near, y: k.y - near, w: KEY + 2 * near, h: KEY + 2 * near })) {
      k.holder = p.id; p.hasKey = true; ev(s, 'key', k.x + KEY / 2, k.y + KEY / 2);
    }
    if (p.hasKey && !s.door.open && !s.door.run && !(s.door.flee && s.door.i < s.door.flee.length) && hit(p, s.door)) {
      s.door.open = true; s.key = null; p.hasKey = false;
      ev(s, 'door', s.door.x + s.door.w / 2, s.door.y + s.door.h / 2);
    }
  }
  const k = s.key, h = k && s.players.find(p => p.id === k.holder);
  if (h) {
    k.x += (h.x + h.w / 2 - KEY / 2 - h.face * 30 - k.x) * 0.18;
    k.y += (h.y - 10 - k.y) * 0.18;
  }
  if (s.door.open) for (const p of ps) {
    const cx = p.x + p.w / 2, cy = p.y + p.h / 2, d = s.door;
    if (cx > d.x && cx < d.x + d.w && cy > d.y && cy < d.y + d.h) { p.done = true; p.vx = p.vy = 0; p.sup = null; p.ground = true; ev(s, 'door', cx, cy); }
  }
}

// Verden 2: p er truffet, og dør om ikke badringen tar støyten. Alle starter der gruppa er kommet lengst.
function perish(s, p, { type, cause }) {
  const cx = p.x + p.w / 2, feet = p.y + p.h, tell = (t, c) => s.events.push({ type: t, x: Math.round(cx), y: Math.round(feet), cause: c, who: p.id });
  if (p.ring) {
    p.ring = false; p.safe = SPARED;
    if (type === 'fall') { p.y = Math.min(p.y, s.height - p.h); p.vy = -FLOAT; p.ry = 0; p.sup = null; p.ground = false; p.float = 12; p.floorT = -999; }
    tell('ring', 'sprakk');
    return false;
  }
  tell(type, cause);
  p.deaths++; s.deathsTotal++; s.deathsLevel++;
  leaveRest(s, p);
  p.cp = s.gcp;
  if (p.hasKey) dropKey(s);
  place(s, p); p.ground = false; p.safe = SAFE; p.float = 0; p.still = 0; p.floorT = -999;
  calmAt(s, p);
  if (++p.pity >= PITY && (p.pity - PITY) % AGAIN === 0) { p.ring = true; s.events.push({ type: 'ring', x: p.x + p.w / 2, y: p.y + p.h, cause: 'ny', who: p.id }); }
  return true;
}

// Verden 2: står p trygt i et senere område enn noen har vært i, gjelder det for alle fra nå.
function advance(s, p) {
  if (!p.sup || isP(p.sup) || !p.sup.kind) return;
  const cx = p.x + p.w / 2, feet = p.y + p.h;
  for (let i = s.cps.length - 1; i > s.gcp; i--) {
    const c = s.cps[i];
    if (cx < c.x0 || cx > c.x1 || feet <= c.y0 || feet > c.y1) continue;
    s.gcp = i;
    for (const q of s.players) q.pity = 0;
    if (s.key && s.key.holder === null && s.keyCp < i) dropKey(s);   // en nøkkel ingen tok med, kommer etter
    return;
  }
}

// Knapper, porter, heiser og krav, regnet ut på nytt fra det som står der nå.
function settle(s) {
  const all = alive(s), ps = s.mod ? all.filter(p => s.mod.awake(s, p)) : all, pads = ps.concat(s.objects.filter(o => o.type === 'block'), s.market ? pressers(s) : []);
  const inTheWay = s.mod ? all.concat(pads) : pads;   // en som sover, trykker ikke på noe, men ingenting lukker seg oppå den
  // Når døra er åpen er gåten løst, og er man alene er det ingen å samarbeide med:
  // da skal ingenting stenge noen inne.
  const easy = s.door.open || (s.tr.alone !== 'real' && ps.length <= 1);
  const crowd = z => { let k = 0; for (const p of ps) if (s.zones[z](p.x + p.w / 2, p.y + p.h)) k++; return k; };
  const wants = (d, fallback) => d.needs ? Math.max(0, d.needs(crowd, s)) : fallback;
  for (const b of s.objects) if (b.type === 'button' && !b.off) {
    const touch = p => xo(p, b) > 0 && p.y + p.h > b.y && p.y < b.y + b.h && mayPress(b, p);
    let on;
    if (b.def.heavy) {                       // vektplate: tåler ikke mindre enn alle sammen, eller noe riktig tungt
      b.need = Math.max(2, ps.length);
      b.have = pads.some(o => o.type && touch(o)) ? b.need : Math.min(b.need, ps.filter(p => { let q = p, i = 0; while (isP(q.sup) && i++ < 20) q = q.sup; return touch(q); }).length);
      on = b.have >= b.need;
    } else if (b.def.weight) {               // verden 3: teller vekt, og en stor snack er tung
      b.need = b.def.weight; b.have = b.latched ? b.need : Math.min(b.need, scale(ps, b));
      if (b.def.calm) { b.still = b.have < b.need ? Math.max(0, (b.still || 0) - 1) : Math.min(b.def.calm, (b.still || 0) + 1); if (b.still < b.def.calm) b.have = Math.min(b.have, Math.floor(b.need * b.still / b.def.calm)); }   // må stå rolig: tallet teller opp, og ned igjen når noen hopper. Ett utålmodig hopp skal ikke ødelegge alt
      on = b.have >= b.need || easy;
    } else {
      const also = !!s.mod && s.mod.press(s, b, touch); on = b.latched || also || pads.some(touch); b.need = 1;
      if (b.def.calm && !b.latched) { b.still = on ? (b.still || 0) + 1 : 0; on = b.still >= b.def.calm; }   // verden 3: ikke for den som bare hopper forbi
      b.have = on ? 1 : 0; }
    if (on && !b.on) ev(s, 'button', b.x + b.w / 2, b.y);
    b.on = on;
    if (on && b.def.latch) b.latched = true;
  }
  const linked = c => s.objects.filter(b => (b.type === 'button' || b.press) && b.color === c);
  const pressed = (o, color) => {            // har o det den trenger akkurat nå?
    const bs = linked(color);
    o.need = wants(o.def, o.def.need || 1);
    // Verden 3 teller hver tent lykt for seg, så «alle må tenne sin» ikke er løst av den første
    if (s.mod) o.need = s.mod.ease(s, o, o.need, bs.filter(b => b.on).length);
    o.have = o.latched || (!s.market && bs.some(b => b.latched)) ? o.need : Math.min(o.need, bs.filter(b => b.on).length);
    if (o.have >= o.need) { o.linger = LINGER; if (o.def.latch && o.need > 0) o.latched = true; return true; }
    if (o.linger > 0 && o.def.mode !== 'trap') { o.linger--; return true; }
    return false;
  };
  for (const g of s.objects) if (g.type === 'gate') {
    const yes = pressed(g, g.color) || (g.def.freed && linked(g.def.freed).some(b => b.latched)), mode = g.def.mode;
    // on = åpen. En bro er åpen (borte) til noen holder knappen, en fallem er lukket (trygg) til noen tråkker feil.
    const open = mode === 'bridge' ? !(yes || easy) : mode === 'trap' ? yes && !easy : yes || easy;
    // Den blir aldri massiv oppå noen: den venter til åpningen er tom.
    const inside = g.on && (inTheWay.some(p => hit(p, g)) || (s.market && noodleIn(s, g)));
    g.on = open || inside;
    // En port som blir stående, blir det også når den sto åpen for en som var alene: da kan de neste følge etter.
    if (g.def.latch && inside) g.latched = true;
  }
  if (s.hard || s.market || s.mod) settleHazards(s, all, easy, pressed, linked);
  if (s.market) settleMarket(s, pressed);
  if (s.mod) s.mod.settle(s, ps, pressed);
  findWalls(s);
  const inZone = (p, z) => p.x + p.w / 2 > z.x && p.x + p.w / 2 < z.x + z.w && p.y + p.h > z.y && p.y + p.h <= z.y + z.h;
  for (const o of s.objects) if (o.type === 'lift') {
    // Heisen venter på alle som fortsatt er nede, og teller de som står på den.
    let have = 0, need = 0;
    for (const p of ps) {
      const q = root(p);
      if (q === o) { p.lift = o.id; p.liftT = s.tick; }
      else if (q || xo(p, o) <= 0) p.lift = null;
      const on = p.lift === o.id && s.tick - p.liftT < GRACE;
      if (on) have++;
      if (on || inZone(p, o.def.zone)) need++;
    }
    o.have = have; o.need = s.door.open ? 1 : Math.max(1, need); o.on = have >= o.need;
  } else if (o.type === 'block' && o.def.maxX === o.x && o.y > o.y0) {
    o.need = 0;                              // kaka ligger i hullet og er blitt gulv
  } else if (o.type === 'block') {
    // Kravet følger hvor mange som fortsatt kan nå klossen, så ingen blir igjen alene med den.
    o.need = easy || s.solo ? 1 : Math.max(1, wants(o.def, 1));
  } else if (o.type === 'mover' && o.def.by) {
    if (easy && ps.some(p => riding(p, o))) o.linger = 60;   // er man alene, går flåten av seg selv når man er om bord
    o.on = pressed(o, o.def.by);
  } else if (o.type === 'mover') {
    if (o.def.scale) o.have = ps.reduce((a, p) => a + (riding(p, o) ? weight(p) : 0), 0);
    o.on = true;
  }
  if (s.status === 'playing' && (s.mod ? s.mod.won(s) : s.players.length && !ps.length)) {
    s.status = 'won'; ev(s, 'win', s.door.x + s.door.w / 2, s.door.y);
  }
}

// ---------- øyeblikksbilde ----------

const R = Math.round;
export function snapshot(s) {
  return {
    tick: s.tick, level: s.level, rev: s.rev, status: s.status, width: s.width, height: s.height,
    deathsTotal: s.deathsTotal, deathsLevel: s.deathsLevel,
    solids: s.solids.map(({ x, y, w, h, kind }) => ({ x, y, w, h, kind })),
    players: s.players.map(p => ({ id: p.id, name: p.name, char: p.char, x: p.x, y: p.y, vx: R(p.vx) || 0, vy: R(p.vy) || 0, face: p.face, ground: p.ground, hasKey: p.hasKey, done: p.done, deaths: p.deaths, ...(s.hard ? { safe: p.safe > 0, ring: p.ring } : s.market ? marketPlayer(s, p) : s.mod ? s.mod.playerRow(s, p) : {}) })),
    objects: s.objects.map(o => s.mod && s.mod.owns(o) ? s.mod.row(o, s) : o.f ? { ...hazardRow(o), ...(s.mod ? { off: o.off ? 1 : 0 } : {}) } : o.k ? marketRow(o) : ({ id: o.id, type: o.type, x: o.x, y: o.y, w: o.w, h: o.h, need: o.need, have: o.have, on: !!o.on, color: o.color, ...(o.def.mode ? { mode: o.def.mode } : {}), ...(o.type === 'block' ? { stop: o.stop } : {}), ...(s.market ? faceRow(o) : {}), ...(o.type === 'button' ? buttonRow(s, o) : {}), ...(s.mod ? { off: o.off ? 1 : 0 } : {}) })).concat(s.hard || s.market ? looseRows(s) : []),
    key: s.key ? { x: R(s.key.x), y: R(s.key.y), holder: s.key.holder } : null,
    door: { x: s.door.x, y: s.door.y, w: s.door.w, h: s.door.h, open: s.door.open, ...(s.door.flee ? { st: s.door.st, i: s.door.i } : {}), ...(s.door.hidden !== undefined ? { hidden: s.door.hidden ? 1 : 0 } : {}) },
    ...(s.hard ? { cp: s.gcp } : s.market ? { tie: tie(s) } : s.mod ? s.mod.top(s) : {}),
    events: s.events.map(e => ({ ...e })),
  };
}
