// Snack Park, verden 3 «Nattmarkedet»: reglene for samarbeidet. Brukes bare av sim.js, og bare på brett med market: true.
//
//   nudelsnora   alle er bundet sammen i en rekke (build gir noodle: { len })
//   ansikter     knapper, steiner og forheng som bare én bestemt snack kan bruke (face: 0, 1, 2 ...)
//   mørket       steiner som bare finnes i lyset fra lykta (lit), og lykta som går fra hånd til hånd
//   størrelser   dorayaki gjør stor, konpeito gjør liten, te gjør vanlig (food)
//   doningen     hele gruppa styrer én ting sammen, med stemmer eller hver sin jobb (ride)
//   tromma       alle må hoppe samtidig (drum), og fyrverkeriet til slutt (show)
//
// Som i hazards.js er alt data i brettet og helt forutsigbart. Hver ting har
//   o.k   tallene fra brettet med standardverdier fylt inn, endres aldri
//   o.m   det den husker. Følger med når noen går eller kommer og brettet bygges på nytt
//   o.st  det alle ser: 0 rolig, 1 straks, 2 i gang, 3 ferdig
//   o.who hvem den tilhører akkurat nå ('' = ingen)
// Tider i tikk (60 i sekundet), mål i piksler, fart i piksler i sekundet.
import { danger, bounce } from './hazards.js';
import { bit, passes } from './folk.js';

const TICK = 1 / 60, G = 1500, FALL = G * TICK, VMAX = 720, RUN = 210;
// Så lenge uten et trykk regnes man som borte, og ingen venter på en. Å stå og vente på tur er lov, så noen ting tåler mer.
const NAP = 360, NAP_RIDE = 480, NAP_FACE = 480;
const SAFE = 45, SINK = 18;

export const MARKET = {
  // len: så lang er snora fra midten av en til midten av neste. walk/grip: hvor hardt den som går / står i ro, holder igjen.
  // drag: den som ikke trykker på noe, sklir med når en venn går. swing: styring når man henger. tug: rykket når man henger og hopper.
  noodle: { len: 150, walk: 3500, grip: 3300, drag: 500, swing: 640, tug: 330 },
  hook: { reach: 28 },
  stone: { fade: 24 },                 // en stein i lyset blir stående så lenge etter at lykta er borte
  noren: {},
  lantern: { r: 170, rest: 40 },       // rest: så lenge før den kan gis videre igjen
  food: { back: 60, max: 0 },          // max: så mange kan være slik samtidig. Spiser én til, går virkningen ut for den første
  lid: { weight: 3 },
  ride: { skin: 'daruma', mode: 'split', jobs: ['right', 'left', 'jump'], turn: 900, warn: 180, wait: 300, speed: 260, acc: 520, roll: 170, brake: 900, jump: 760, climb: 24, cols: 5, rows: 2 },
  drum: { times: 1, beat: 42, count: 3, early: 16, late: 40, boost: 0, wait: 480 },   // vinduet er fra early før NÅ til late etter
  show: { gap: 40, rise: 100, hold: 420 },
};
// m: vekt (vekter, plater, tau), push: hvor mange den teller for når noe skal dyttes
export const SIZES = {
  1: { w: 64, h: 72, m: 3, push: 3, jump: 500, run: 190 },
  0: { w: 36, h: 40, m: 1, push: 1, jump: 545, run: RUN },
  '-1': { w: 20, h: 22, m: 0, push: 0, jump: 510, run: RUN },
};

const R = Math.round;
const xo = (a, b) => Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
const yo = (a, b) => Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
const hit = (a, b) => xo(a, b) > 0 && yo(a, b) > 0;
const mid = p => ({ x: p.x + p.w / 2, y: p.y + p.h / 2 });
const inside = (p, z) => { const c = mid(p); return c.x > z.x && c.x < z.x + z.w && c.y > z.y && c.y < z.y + z.h; };
const near = (p, o, k) => hit(p, { x: o.x - k, y: o.y - k, w: o.w + 2 * k, h: o.h + 2 * k });
const isP = o => !!o && o.held !== undefined;
const root = p => { let q = p.sup, i = 0; while (isP(q) && i++ < 20) q = q.sup; return q; };
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const sign = Math.sign;
const get = (s, id) => s.players.find(p => p.id === id);
const tell = (s, type, o, more) => s.events.push({ type, x: R(o.x + o.w / 2), y: R(o.y + o.h / 2), ...more });

// Er p med på leken? Den som har lagt fra seg telefonen, skal ingen vente på. Den som øver alene, styrer én om gangen.
export const awake = (s, p, limit = NAP) => !p.done && (s.solo || !(p.nap >= limit));
export const weight = p => (p.size === undefined ? 1 : SIZES[p.size].m);

let sim = null;                        // forflytning og kollisjon, lånt fra sim.js
export function useSim(tools) { sim = tools; }

// ---------- oppsett ----------

export function setupMarket(s, d, old) {
  s.noodle = d.noodle ? { ...MARKET.noodle, ...d.noodle } : null;
  s.links = s.links || [];
  s.rescue = d.rescue || (s.noodle ? 'chain' : 'own');
  s.faces = s.faces || {};
  for (const o of s.objects) {
    if (o.type === 'button' && o.def.face !== undefined) o.who = '';
    if (!MARKET[o.type]) continue;
    const k = o.k = { ...MARKET[o.type], ...o.def }, was = old.get(o.id);
    if (was && was.type === o.type) { o.m = was.m; o.st = was.st; o.wall = was.wall; o.v = was.v; o.who = was.who; }
    else { o.m = START[o.type] ? START[o.type](k) : { t: 0 }; o.st = 0; o.v = 0; o.who = ''; o.wall = WALLS[o.type] || false; }
    o.press = o.type === 'drum';       // teller som en knapp for portene
  }
  const has = t => s.objects.some(o => o.type === t);
  s.has = { size: has('food'), ride: has('ride'), fly: has('show'), hook: has('hook') };
  s.slots = [...new Set(s.objects.flatMap(o => (o.def.face === undefined ? [] : [o.def.face])))].sort((a, b) => a - b)
    .map(k => ({ k, objs: s.objects.filter(o => o.def.face === k), can: d.faces && d.faces[k] && d.faces[k].can, over: d.faces && d.faces[k] && d.faces[k].over }));      // over(s): jobben er gjort, så den teller ikke
  stones(s);
}
const WALLS = { noren: true, drum: true, lid: true };
const START = {
  ride: () => ({ a: 0, t: 0, vx: 0, vy: 0, rx: 0, ry: 0, turn: 0, tt: 0, cp: -1, lean: 0, px: 0, pt: 0, jt: -99 }),
  drum: () => ({ a: 0, t: 0, n: 0, miss: 0, from: 0 }), show: () => ({ a: 0, t: 0, n: 0, hold: 0 }),
  lantern: () => ({ t: 0, touch: '' }), hook: () => ({ t: 0 }), stone: () => ({ t: 0 }), food: () => ({ t: 0 }),
};

// En ny spiller får det verden 3 trenger å huske om hver enkelt.
export function greet(s, p) {
  Object.assign(p, { nap: 0, gone: false, hang: 0, tugT: -99, pulled: false, hook: '', hookT: -99, ghost: false, slip: 0, wasX: -1, ride: '', job: '', act: false, pressT: -99,
    size: 0, grow: null, sizeT: 0, run: RUN, jumpT: -99, on: '', onT: -99, hitT: -99, fly: 0, flyT: 0, lazy: false });
  p.w = SIZES[0].w; p.h = SIZES[0].h;
}
// Hvor kommer en ny inn? Bakerst i nudelen, ellers som i verden 1: hos den som er lengst bak.
export function joinCp(s, rest) {
  if (!rest.length) return 0;
  const cps = rest.map(q => q.cp);
  return s.rescue === 'chain' ? cps[cps.length - 1] : s.rescue === 'group' ? Math.max(...cps) : Math.min(...cps);
}

// ---------- ett tikk, før folk flytter seg ----------

export function stepMarket(s, ps, inputs) {
  for (const p of ps) {
    p.gone = !(inputs && inputs[p.id]);
    p.nap = p.dir || p.held ? 0 : p.nap + 1; if (!p.nap) p.lazy = false;
    p.ghost = !awake(s, p);            // en som sover, sperrer aldri veien: de andre går rett gjennom, men kan fortsatt stå på hodet
    // Står man på hodet hans og går rett i en vegg, siger man ned etter en stund. Ellers var den veien likevel sperret (musehullet).
    p.slip = p.x !== p.wasX || !p.dir ? 0 : p.slip + (isP(p.sup) && p.sup.ghost ? 1 : 0); p.wasX = p.x;
    if (p.slip > 50) { p.y++; p.slip = 0; p.sup = null; }
    p.pulled = false;
    if (p.act !== !!(p.dir || p.held)) { p.act = !p.act; if (p.act) p.pressT = s.tick; }
    const r = root(p);
    if (r && r.type === 'drum') { p.on = r.id; p.onT = s.tick; } else if (r) p.on = '';
  }
  giveFaces(s, ps);
  for (const o of s.objects) if (EARLY[o.type]) EARLY[o.type](s, o, ps, o.k, o.m);
  stones(s);
  const free = ps.filter(p => !p.ride && !p.fly);
  for (const p of free) hang(s, p);
  if (s.noodle) pull(s, free); else if (s.has.hook) for (const p of free) if (p.hook) hold(p);
  return free;
}

const EARLY = {
  hook(s, o) { if (o.who && get(s, o.who)?.hook !== o.id) { o.who = ''; o.st = 0; } },
  stone(s, o, ps, k, m) {
    if (!k.lit) { o.st = 2; return; }
    const c = mid(o);
    if (litAt(s, c.x, c.y, o.w / 2)) m.t = k.fade; else if (m.t > 0) m.t--;
    o.st = s.door.open || m.t >= k.fade ? 2 : m.t > 0 ? 1 : 0;
  },
  noren(s, o, ps) { o.wall = !s.door.open && (o.wall || !ps.some(p => p.id !== o.who && hit(p, o))); if (!o.wall) s.walls = s.walls.filter(w => w !== o); },
  food(s, o, ps, k, m) {
    if (o.st === 3) { if (++m.t >= k.back) o.st = 0; return; }
    const p = ps.find(q => (q.grow ?? q.size) !== k.kind && !q.ride && !q.fly && awake(s, q) && near(q, o, 2));      // den som sover, spiser ikke opp maten til de andre
    if (!p) return;
    p.grow = k.kind; p.sizeT = s.tick; o.st = 3; m.t = 0; tell(s, 'nam', o, { who: p.id, cause: k.kind > 0 ? 'stor' : k.kind < 0 ? 'liten' : 'te' });
    const same = ps.filter(q => (q.grow ?? q.size) === k.kind).sort((a, b) => a.sizeT - b.sizeT);
    if (k.kind && k.max) while (same.length > k.max) same.shift().grow = 0;
  },
  lid(s, o, ps, k) {
    if (!o.wall) return;
    let sum = 0;
    for (const p of ps) if (root(p) === o || (k.side && p.size === 1 && p.dir && yo(p, o) > 4 && (p.dir > 0 ? o.x - p.x - p.w : p.x - o.x - o.w) === 0)) sum += weight(p);
    o.have = Math.min(k.weight, sum); o.need = k.weight;
    if (sum < k.weight) return;
    o.wall = false; o.st = 3; o.have = o.need; s.walls = s.walls.filter(w => w !== o); tell(s, 'knekk', o);
    for (const p of ps) if (p.sup === o) p.sup = null;
  },
  ride: stepRide,
  drum: stepDrum,
};

// Hvem en ting gjelder for, som én bit for hver plass (folk.js). Ukjent eier: ingen.
const maskOf = (s, id) => bit(s.players.find(p => p.id === id));
// Steinene man kan lande på ovenfra akkurat nå. only: bare denne spilleren merker den.
function stones(s) {
  for (const o of s.objects) if (o.type === 'stone' && o.st !== 0) { o.only = s.door.open || !o.who ? undefined : maskOf(s, o.who); s.decks.push(o); }
}

// ---------- ett tikk, etter at folk har flyttet seg ----------

export function lateMarket(s, ps) {
  for (const o of s.objects) if (LATE[o.type]) LATE[o.type](s, o, ps, o.k, o.m);
  if (s.has.size) for (const p of ps) if (p.grow !== null) resize(s, p);
  // Den som har sovnet med nøkkelen, gir den fra seg til den som kommer bort
  const h = s.key && s.key.holder !== null && get(s, s.key.holder), to = h && !awake(s, h) && ps.find(p => p !== h && awake(s, p) && near(p, h, 4));
  if (to) { h.hasKey = false; to.hasKey = true; s.key.holder = to.id; tell(s, 'key', to); }
}
const LATE = { lantern: stepLantern, drum: hitDrum, show: stepShow, ride: (s, o, ps) => seat(s, o, ps) };

// Faller p av (sjokolade, ute av brettet eller en felle)? Trampoliner virker også her.
export function spill(s, p) {
  if (p.ride || p.fly) return false;
  if (danger(s, p)) return true;
  bounce(s, p);
  return false;
}
// p har falt, og skal settes ut igjen. Hvor?
//   own: der p sist sto trygt. group: der gruppa er kommet lengst. chain: hos vennene i nudelen, hvis begge er kommet lenger.
export function revive(s, p) {
  if (s.rescue === 'group') p.cp = Math.max(...s.players.filter(q => !q.done).map(q => q.cp));
  if (s.rescue === 'chain') {
    const by = s.links.filter(l => l.a === p.id || l.b === p.id).map(l => get(s, l.a === p.id ? l.b : l.a)).filter(q => q && !q.done);
    if (by.length) p.cp = Math.max(p.cp, Math.min(...by.map(q => q.cp)));
  }
  for (const l of s.links) if (l.a === p.id || l.b === p.id) { l.loose = 30; l.lam = 0; }
  p.w = SIZES[0].w; p.h = SIZES[0].h; p.size = 0; p.run = RUN; p.grow = null;
  p.hang = 0; p.hook = ''; p.safe = SAFE; p.on = ''; p.nap = Math.max(0, p.nap - 60);
}

// Hvor hardt spretter p opp? Den store merker ikke hvem som sitter på, og den lille veier ingenting.
export function leap(s, p, ps, JUMP, HOP) {
  p.jumpT = s.tick;
  const load = ps.some(q => q !== p && weight(q) > 0 && carries(p, q)), z = p.size;
  return z > 0 ? SIZES[1].jump : load ? (z < 0 ? 240 : HOP) : z < 0 ? SIZES[-1].jump : JUMP;
}
const carries = (p, q) => { let r = q.sup, i = 0; while (isP(r) && i++ < 20) { if (r === p) return true; r = r.sup; } return false; };
export const strength = list => list.reduce((a, p) => a + SIZES[p.size].push, 0);

// ---------- nudelsnora ----------
//
// Hver tur: finn veien snora går (rundt hjørner), regn ut fart for alle samtidig så ingen snor blir for lang, og la sim.js
// flytte dem med de vanlige sveipene. Derfor kan snora aldri dra noen inn i en vegg, og en kjede på ti er like rolig som én på to.

// Går det en fri linje fra (ax, ay) til (bx, by)? rects er utvidet med en halv snack.
function clear(rects, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  for (const r of rects) {
    let t0 = 0, t1 = 1;
    if (Math.abs(dx) < 1e-9) { if (ax <= r.x || ax >= r.x2) continue; }
    else { let a = (r.x - ax) / dx, b = (r.x2 - ax) / dx; if (a > b) [a, b] = [b, a]; if (a > t0) t0 = a; if (b < t1) t1 = b; }
    if (Math.abs(dy) < 1e-9) { if (ay <= r.y || ay >= r.y2) continue; }
    else { let a = (r.y - ay) / dy, b = (r.y2 - ay) / dy; if (a > b) [a, b] = [b, a]; if (a > t0) t0 = a; if (b < t1) t1 = b; }
    if (t1 - t0 > 1e-6) return false;
  }
  return true;
}
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
// Korteste vei fra a til b utenom det faste, med høyst to knekk. Gir punktene underveis, uten endene. Tegneren bruker den også.
export function noodlePath(walls, a, b, len, hw = 18, hh = 20) {
  const x0 = Math.min(a.x, b.x) - len, x1 = Math.max(a.x, b.x) + len, y0 = Math.min(a.y, b.y) - len, y1 = Math.max(a.y, b.y) + len, rects = [];
  for (const w of walls) if (w.type !== 'noren' && w.x < x1 && w.x + w.w > x0 && w.y < y1 && w.y + w.h > y0) rects.push({ x: w.x - hw + 1, y: w.y - hh + 1, x2: w.x + w.w + hw - 1, y2: w.y + w.h + hh - 1, w });
  if (clear(rects, a.x, a.y, b.x, b.y)) return [];
  const A = [], B = [], sum = len * 2.2;
  for (const { w } of rects) for (let i = 0; i < 4; i++) {
    const c = { x: i % 2 ? w.x + w.w + hw : w.x - hw, y: i > 1 ? w.y + w.h + hh : w.y - hh }, da = dist(a, c), db = dist(b, c);
    if (da + db > sum) continue;
    if (clear(rects, a.x, a.y, c.x, c.y)) A.push([da, c]);
    if (clear(rects, b.x, b.y, c.x, c.y)) B.push([db, c]);
  }
  let best = null, top = Infinity;
  for (const [da, c] of A) for (const [db, e] of B) {
    if (c === e) { if (da + db < top) { top = da + db; best = [c]; } continue; }
    const v = da + db + dist(c, e);
    if (v < top && clear(rects, c.x, c.y, e.x, e.y)) { top = v; best = [c, e]; }
  }
  return best || Object.assign([], { none: true });      // ingen vei utenom: tegnes rett, men skal ikke dra
}

function relink(s, ps) {
  const old = s.links; s.links = [];
  for (let i = 0; i + 1 < ps.length; i++) {
    const a = ps[i].id, b = ps[i + 1].id;
    s.links.push(old.find(l => l.a === a && l.b === b) || { a, b, lam: 0, loose: 1, far: 0, st: 0 });
  }
}
// Krysser en snor porten g? Da lukker den seg ikke.
export function noodleIn(s, g) {
  if (!s.noodle) return false;
  const r = [{ x: g.x, y: g.y, x2: g.x + g.w, y2: g.y + g.h }];
  return s.links.some(l => { const p = get(s, l.a), q = get(s, l.b); if (!p || !q || l.loose || p.done || q.done) return false; const a = mid(p), b = mid(q); return !clear(r, a.x, a.y, b.x, b.y); });
}

function hold(p) { p.vx = 0; p.vy = -FALL; p.drift = 0; p.rx = p.ry = 0; p.pulled = true; }

// Krokene: hopp opp og hold inne hopp for å henge. Slipp for å slippe.
function hang(s, p) {
  const o = p.hook && s.objects.find(q => q.id === p.hook);
  if (o) {
    if (p.held || (s.solo && p.gone)) {
      const h = mid(o), x = R(h.x - p.w / 2) - p.x, y = R(h.y - 2) - p.y;
      p.x += sim.freeX(s, p, clamp(x, -6, 6)); p.y += sim.freeY(s, p, clamp(y, -6, 6)); o.who = p.id; o.st = 2; p.buf = 0;
      return;
    }
    p.hook = ''; p.hookT = s.tick; o.who = ''; o.st = 0; p.vy = -230; p.vx = p.dir * RUN; p.buf = 0;
    return;
  }
  p.hook = '';
  if (!s.has.hook || p.sup || !p.held || s.tick - p.hookT < 20) return;
  const x = p.x + p.w / 2, y = p.y + 4;
  const q = s.objects.find(h => h.type === 'hook' && !h.who && Math.hypot(x - h.x - h.w / 2, y - h.y - h.h / 2) < h.k.reach);
  if (q) { p.hook = q.id; q.who = p.id; q.st = 2; tell(s, 'krok', q, { who: p.id }); }
}

const TURNS = 12;                      // runder i utregningen. Nok til at ti på rad henger stødig
function pull(s, ps) {
  const f = s.noodle, L = f.len, by = new Map(ps.map(p => [p.id, p]));
  relink(s, ps);
  if (ps.length < 2) { for (const p of ps) if (p.hook) hold(p); return; }
  const walls = s.walls.filter(o => o.held === undefined);
  // 1. Hvor går hver snor, og hvor lang er den?
  const live = [];
  for (const l of s.links) {
    const p = by.get(l.a), q = by.get(l.b), a = mid(p), b = mid(q), way = noodlePath(walls, a, b, L, Math.min(p.w, q.w) / 2, Math.min(p.h, q.h) / 2);
    let len = 0, at = a; for (const c of [...way, b]) { len += dist(at, c); at = c; }
    l.len = len; l.p = p; l.q = q;
    if (l.loose) {                     // nettopp satt ut, eller for langt unna: snora henger løst til man er innen rekkevidde
      if (len <= L && l.loose === 1 && !way.none) { l.loose = 0; l.far = 0; } else { l.loose = Math.max(1, l.loose - 1); l.lam = 0; l.st = 2; continue; }
    }
    l.far = len > L * 1.7 || way.none ? l.far + 1 : 0;
    if (l.far > 20) { l.loose = 1; l.lam = 0; l.st = 2; continue; }
    const c = way[0] || b, e = way[way.length - 1] || a, da = dist(a, c) || 1, db = dist(b, e) || 1;
    l.ax = (c.x - a.x) / da; l.ay = (c.y - a.y) / da; l.bx = (e.x - b.x) / db; l.by = (e.y - b.y) / db;
    // Så mye lenger kan den bli i dette tikket. Er den for lang, hales den rolig inn igjen.
    l.lim = len < L - 1.5 ? (L - len) / TICK : len < L + 2.5 ? 0 : -Math.min(260, (len - L) * 9);   // litt dødgang, så ingen dirrer
    live.push(l);
  }
  // 2. Farten til hver enkelt i verden, medregnet det de står på
  const order = ps.map(p => { let d = 0; for (let q = p.sup; isP(q) && d < 20; q = q.sup) d++; return [d, p]; }).sort((a, b) => a[0] - b[0]).map(e => e[1]);
  const base = p => (!p.sup ? p.drift : isP(p.sup) ? p.sup.ux ?? 0 : p.sup.go || 0);
  for (const p of order) {
    p.inv = p.hook ? 0 : p.size > 0 ? 1 / 3 : p.size < 0 ? 3 : 1;
    p.ux = p.hook ? 0 : base(p) + p.vx; p.uy = p.hook ? 0 : Math.min(VMAX, p.vy + FALL);
    p.acc = 0; p.tow = p.sup && p.dir ? p.dir : 0;
    p.wl = p.wr = p.wu = false;
    for (const o of walls) if (!passes(o, p)) {
      if (yo(p, o) > 0) { if (o.x === p.x + p.w) p.wr = true; else if (o.x + o.w === p.x) p.wl = true; }
      if (o.y + o.h === p.y && xo(p, o) > 0) p.wu = true;
    }
  }
  // Den som ikke gjør noe, sklir med den som går. Det smitter bakover i rekka.
  for (const list of [live, [...live].reverse()]) for (const l of list) if (l.lam > 0) for (const [a, b] of [[l.p, l.q], [l.q, l.p]]) if (a.tow && !b.tow && b.sup && !b.dir && !b.hook && sign(a.x - b.x) === a.tow) b.tow = a.tow;
  // Henger noen, må kjeden være festet et sted før det nytter å rykke
  const fast = new Set(ps.filter(p => p.hook || (p.sup && root(p))).map(p => p.id));
  for (const list of [live, [...live].reverse()]) for (const l of list) if (fast.has(l.a) || fast.has(l.b)) { fast.add(l.a); fast.add(l.b); }
  for (const p of ps) {
    if (p.hook) continue;
    if (p.sup) { p.max = (p.dir ? f.walk : p.tow ? f.drag : awake(s, p) ? f.grip : f.drag) * TICK; continue; }
    if (p.hang > 0) {
      if (p.dir && p.ux * p.dir < 460) p.ux += p.dir * f.swing * TICK;
      p.ux *= 0.9985; p.uy *= 0.9985;
      if (p.buf > 0 && fast.has(p.id) && s.tick - p.tugT > 34) { p.uy -= f.tug; p.buf = 0; p.tugT = s.tick; p.jumpT = s.tick; tell(s, 'jump', p); }
    } else { const a = (p.dir ? 1900 : 3200) * TICK; p.ux += clamp(p.drift + p.dir * p.run - p.ux, -a, a); }
  }
  // 3. Løs alt sammen: snorene drar, beina holder igjen, gulv og vegger stopper
  const tug = (l, d) => { const { p, q } = l; p.ux += l.ax * d * p.inv; p.uy += l.ay * d * p.inv; q.ux += l.bx * d * q.inv; q.uy += l.by * d * q.inv; };
  for (const l of live) { l.lam *= 0.95; if (l.lam) tug(l, l.lam); }
  for (let i = 0; i < TURNS; i++) {
    // Alle stramme snorer på en gang: hver kjenner bare naboene sine, så regnestykket går rett fram og så tilbake
    for (const l of live) { const { p, q } = l; l.v = -(p.ux * l.ax + p.uy * l.ay + q.ux * l.bx + q.uy * l.by) - l.lim; l.on = p.inv + q.inv > 0 && (l.lam > 0 || l.v > 0); }
    let u = null;
    for (const l of live) {
      if (!l.on) { u = null; continue; }
      l.c = u && u.q === l.p ? l.p.inv * (u.bx * l.ax + u.by * l.ay) : 0; l.up = l.c ? u : null;
      const k = l.up ? l.c / u.d : 0; l.d = (l.p.inv + l.q.inv) * 1.0001 - k * l.c; l.r = l.v - (l.up ? k * u.r : 0); u = l;
    }
    for (let j = live.length - 1, w = null; j >= 0; j--) {
      const l = live[j]; if (!l.on) { w = null; continue; }
      l.e = (l.r - (w && w.up === l ? w.c * w.e : 0)) / l.d; w = l;
    }
    for (const l of live) if (l.on) { const lam = Math.max(0, l.lam + l.e), d = lam - l.lam; l.lam = lam; if (d) tug(l, d); }
    for (const p of order) {
      if (p.hook) continue;
      if (p.sup) {
        const want = clamp(p.acc + base(p) + p.dir * p.run - p.ux, -p.max, p.max); p.ux += want - p.acc; p.acc = want;
        if (isP(p.sup)) { const q = p.sup; if (p.uy > q.uy) { const v = q.inv ? (p.uy / p.inv + q.uy / q.inv) / (1 / p.inv + 1 / q.inv) : q.uy; p.uy = q.uy = v; } } else if (p.uy > 0) p.uy = 0;
      }
      if (p.wr && p.ux > 0) p.ux = 0; if (p.wl && p.ux < 0) p.ux = 0; if (p.wu && p.uy < 0) p.uy = 0;
    }
  }
  // 4. Tilbake til det sim.js regner med: fart i forhold til det man står på, og før tyngden er lagt til
  for (const l of live) {
    l.st = l.lam > 3 ? 1 : 0;
    if (l.st) for (const p of [l.p, l.q]) if (!p.sup && !p.hook) p.hang = 11;
  }
  for (const p of order) {
    if (p.hook) { hold(p); continue; }
    if (p.hang > 0) p.hang = p.sup ? 0 : p.hang - 1;
    if (p.hang > 0) p.drift = 0;
    p.vx = clamp(p.ux - (p.hang > 0 ? 0 : base(p)), -VMAX, VMAX); p.pulled = true;
    const up = isP(p.sup) ? p.sup.uy : 0;
    if (!p.sup || p.uy < up - 1) p.vy = clamp(p.uy, -VMAX, VMAX) - FALL;
  }
  for (const l of s.links) l.p = l.q = l.up = null;
}

// ---------- ansiktene ----------

export const handOut = s => giveFaces(s, s.players);      // før det første bildet, så ansiktene har en eier fra starten
const latched = q => q.objs.some(o => o.latched) && q.objs.every(o => o.latched || o.type !== 'button');   // jobben er gjort. Steinene og forhenget fram til den teller ikke
function giveFaces(s, ps) {
  if (!s.slots.length) return;
  // Er porten knappene hører til åpnet for godt, er de også ferdige. Ellers teller de som en jobb, og en som mangler ansikt på neste bilde, får ikke noe.
  const past = new Set(s.objects.filter(o => o.type === 'gate' && o.latched).map(o => o.color));
  const done = q => latched(q) || !!(q.over && q.over(s)) || q.objs.every(o => o.type === 'button' && past.has(o.color));
  const list = ps.filter(p => !p.fly), count = new Map(list.map(p => [p.id, 0]));
  for (const q of s.slots) if (!done(q) && count.has(s.faces[q.k]?.id)) count.set(s.faces[q.k].id, count.get(s.faces[q.k].id) + 1);
  const fit = (p, q) => awake(s, p, NAP_FACE) && (!q.can || q.can(p, s));
  const pick = (q, i, not) => {
    const ok = list.filter(p => p.id !== not && fit(p, q)), any = ok.length ? ok : not ? [] : list, before = s.faces[s.slots[i - 1]?.k]?.id;
    // Færrest fra før, og helst ikke den samme som eier den forrige
    const cost = p => count.get(p.id) * 100 + (any.length > 1 && p.id === before ? 50 : 0) + (list.indexOf(p) + s.deathsTotal) % list.length;
    return any.reduce((a, p) => (!a || cost(p) < cost(a) ? p : a), null);
  };
  const give = (q, p) => { const f = s.faces[q.k], old = f && count.has(f.id) ? f.id : null; if (old !== null) count.set(old, count.get(old) - 1); s.faces[q.k] = { id: p.id, t: 0 }; count.set(p.id, (count.get(p.id) || 0) + 1); if (f) tell(s, 'bytte', q.objs[0]); };
  // I bruk: eieren står ved den. Den som sover, bruker den bare om det er alt den skal (en knapp å stå på), ellers sperrer den for de andre.
  const used = q => { const p = get(s, s.faces[q.k].id), at = o => p.sup === o || root(p) === o || near(p, o, 4); return !!p && !p.done && (awake(s, p, NAP_FACE) ? q.objs.some(at) : q.objs.every(o => o.type === 'button' && at(o))); };
  s.slots.forEach((q, i) => {
    const f = s.faces[q.k];
    if (!f || !count.has(f.id)) { const p = pick(q, i); if (p) give(q, p); return; }
    if (fit(get(s, f.id), q) || done(q)) { f.t = 0; return; }
    // Eieren sover, eller kan ikke komme dit: noen andre får den. Men ikke før noen er framme, for det er lov å stå og vente på tur
    // langt unna. Er eieren selv langt bak, får den litt tid på å våkne og komme etter.
    const near = p => Math.abs(p.x - q.objs[0].x) < 640;
    if (!list.some(p => near(p) && awake(s, p, NAP_FACE)) || ++f.t < (near(get(s, f.id)) ? 60 : 300) || used(q)) return;
    const p = pick(q, i, f.id); if (p) give(q, p);
  });
  // En som er ny, har våknet eller har mistet sin, får én av den som har flest: først i hver samling (samme farge, så alle er med på bildet),
  // så ellers. Ingen skal stå uten ansikt mens en annen har to igjen.
  const left = s.slots.filter(q => !done(q)), sets = new Map([[null, left]]);
  for (const q of left) if (q.objs.every(o => o.type === 'button')) sets.set(q.objs[0].color, [...(sets.get(q.objs[0].color) || []), q]);
  for (const set of [...sets.values()].reverse()) if (set.length > 1) for (const p of list) {
    const has = id => set.filter(e => s.faces[e.k]?.id === id);
    if (!awake(s, p, NAP_FACE) || has(p.id).length) continue;
    const rich = list.reduce((a, q) => (has(q.id).length > has(a.id).length ? q : a)), from = has(rich.id).reverse().filter(e => fit(p, e));
    if (has(rich.id).length < 2) continue;
    // Helst en den rike ikke står ved. Står han ved begge, går den han ikke har tent
    const q = from.find(e => !used(e)) || from.find(e => !e.objs.some(o => o.on));
    if (q) give(q, p);
  }
  for (const q of s.slots) for (const o of q.objs) { o.who = s.faces[q.k]?.id || ''; if (o.type === 'noren') o.pass = maskOf(s, o.who); }
}

// ---------- lykta ----------

// Er punktet opplyst? Av en lykt, eller av en tent lampe (knapp med light: radius). slack: så mye av tingen kan stikke inn i mørket.
export function litAt(s, x, y, slack = 0) {
  return s.objects.some(o => (o.type === 'lantern' || (o.def.light && o.on)) && Math.hypot(x - o.x - o.w / 2, y - o.y - o.h / 2) < (o.type === 'lantern' ? o.k.r : o.def.light) + slack);
}
function stepLantern(s, o, ps, k, m) {
  const list = ps.filter(p => !p.fly && !p.done), c = mid(o); m.t++;
  let h = o.who && list.find(p => p.id === o.who);
  if (o.who && (!h || !awake(s, h))) { // bæreren er borte eller har sovnet: den nærmeste som er våken, tar over
    const up = list.filter(p => awake(s, p)), to = (up.length ? up : h ? [] : list).reduce((a, p) => (!a || dist(mid(p), c) < dist(mid(a), c) ? p : a), null);
    if (to) { h = to; o.who = h.id; m.t = 0; m.touch = ''; tell(s, 'lykta', o, { who: h.id }); }
    if (!h) return;
  }
  if (!h) { h = list.find(p => near(p, o, 6)); if (!h) return; o.who = h.id; m.t = 0; tell(s, 'lykta', o, { who: h.id }); }
  const by = list.filter(p => p !== h && near(p, h, 3)), was = m.touch.split(' ');
  const to = m.t > k.rest && by.find(p => !was.includes(p.id));      // bare en ny berøring teller, så den ikke spretter fram og tilbake
  // Den som kom borti mens lykta hvilte, og ble stående, får den så fort den kan gis igjen. Bare de som alt sto der da den ble gitt, må slippe først.
  const old = m.t <= k.rest && !to && m.t > 1 ? was : null;
  if (to) { h = to; o.who = h.id; m.t = 0; tell(s, 'lykta', o, { who: h.id }); }
  m.touch = list.filter(p => p !== h && near(p, h, 3) && (!old || old.includes(p.id))).map(p => p.id).join(' ');
  o.x = R(h.x + h.w / 2 - o.w / 2 + h.face * 18); o.y = R(h.y + h.h / 2 - o.h / 2 - 8); o.st = 2;
}

// ---------- stor og liten ----------

function resize(s, p) {
  const z = SIZES[p.grow], c = p.x + p.w / 2, feet = p.y + p.h, dh = z.h - p.h, wide = Math.max(0, z.w - p.w) / 2;
  if (p.grow === p.size) { p.grow = null; return; }
  const top = sim.above(s, p), up = Math.max(0, dh);
  // Vokser bare når det er plass, også til dem på hodet. Ellers venter det til man kommer ut.
  if (up && top.some(q => -sim.freeY(s, q, -up, [p, ...top]) < up)) return;
  for (let k = 0; k <= wide + 2; k += 2) for (const e of k ? [k, -k] : [0]) {
    const r = { x: R(c - z.w / 2 + e), y: feet - z.h, w: z.w, h: z.h, id: p.id, seat: p.seat };
    if (r.x < 0 || r.x + r.w > s.width || s.walls.some(o => !passes(o, r) && hit(r, o)) || s.players.some(q => q !== p && !q.done && !q.ghost && !p.ghost && !top.includes(q) && hit(r, q))) continue;
    for (const q of top) q.y -= up;
    Object.assign(p, { x: r.x, y: r.y, w: z.w, h: z.h, size: p.grow, run: z.run, grow: null });
    tell(s, p.size > 0 ? 'stor' : p.size < 0 ? 'liten' : 'vanlig', p, { who: p.id });
    return;
  }
}

// ---------- doningen ----------
//
// Et stort legeme med egen fart. Setene ligger oppå (eller inni med inside), og er med i kollisjonen. m.a: 0 folk går om bord,
// 2 kjører, 3 framme, 4 velter. Alle som er med, er om bord når den kjører, også den som kommer til eller faller ut og inn.
//
// En ball (inside) er rund: smal nederst, så den ruller utfor en kant når midten er utenfor, og bred på midten der folk sitter.
// Den er derfor to rektangler som alltid flytter seg likt. Ingen av dem kommer noen gang inni noe.
function shape(o, k) {
  if (!k.inside) return [{ x: o.x, y: o.y - k.rows * 40, w: o.w, h: o.h + k.rows * 40 }];
  const q = R(o.w / 4), band = k.rows * 40 + 4;
  return [{ x: o.x + q, y: o.y, w: o.w - 2 * q, h: o.h }, { x: o.x, y: R(o.y + (o.h - band) / 2), w: o.w, h: band }];
}
const least = (a, b) => (Math.abs(b) < Math.abs(a) ? b : a);
const sweepX = (s, body, d) => body.reduce((a, r) => least(a, sim.freeX(s, r, d)), d);
const sweepY = (s, body, d) => body.reduce((a, r) => least(a, sim.freeY(s, r, d)), d);
const shift = (body, x, y) => { for (const r of body) { r.x += x; r.y += y; } };
const part = (o, k) => { const x = o.x + o.w / 2, p = k.parts && k.parts.filter(q => q.from <= x).pop(); return p ? { ...k, ...p } : k; };
export const crew = (s, o) => s.players.filter(p => !p.done && p.ride === o.id);

function seat(s, o, ps) {
  const k = o.k, on = crew(s, o);
  on.forEach((p, i) => {
    const row = Math.min(k.rows - 1, Math.floor(i / k.cols)), many = Math.min(k.cols, on.length - row * k.cols), c = i - row * k.cols, rows = Math.min(k.rows, Math.ceil(on.length / k.cols));
    p.x = R(o.x + o.w / 2 - many * 21 + 3) + c * 42;
    p.y = k.inside ? R(o.y + o.h / 2 + rows * 20) - (row + 1) * 40 : o.y - (row + 1) * 40;
    p.vx = o.m.vx; p.vy = 0; p.rx = p.ry = 0; p.sup = null; p.ground = true; p.air = 0; p.hook = ''; p.drift = 0;
  });
}
// Hvem gjør hva? turn flytter alle ett hakk, så alle får prøve alt. En jobb som ingen våken har, går i tillegg til en som er våken.
function giveJobs(s, o, k) {
  const all = crew(s, o), J = k.jobs.length, t = o.m.turn, up = all.filter(p => awake(s, p, NAP_RIDE)), list = up.length ? up : all;
  for (const p of all) p.job = '';
  if (k.mode !== 'split' || !all.length) return;
  if (s.solo || all.length === 1) { for (const p of all) p.job = k.jobs.join(' '); return; }
  all.forEach((p, i) => { p.job = list.includes(p) && all.length >= J ? k.jobs[(i + t) % J] : ''; });
  k.jobs.forEach((j, i) => { if (list.some(p => p.job.split(' ').includes(j))) return; const few = Math.min(...list.map(q => (q.job ? q.job.split(' ').length : 0))), from = [...list, ...list].slice((i + t) % list.length), p = from.find(q => (q.job ? q.job.split(' ').length : 0) === few); p.job += (p.job ? ' ' : '') + j; });
}
// Hva ber gruppa om? go: -1..1, up: hopp, stop: brems
function wish(s, o, k) {
  const m = o.m, on = crew(s, o), calm = m.tt < 24 && m.turn > 0;         // rett etter et bytte: et lite pust, så ingen gjør den gamle jobben
  let go = 0, stop = false, up = false;
  if (k.mode === 'vote') {
    let sum = 0, votes = 0;
    for (const p of on) if (p.dir) { sum += p.dir; votes++; }
    go = votes ? sum / votes : 0;
    const ready = on.filter(p => awake(s, p, NAP_RIDE)).length;
    o.need = s.solo ? 1 : Math.max(1, Math.ceil(ready / 2)); o.have = Math.min(o.need, on.filter(p => p.jumpT > m.jt && s.tick - p.jumpT < 26).length);
    up = o.have >= o.need;
  } else {
    o.need = o.have = 0;
    if (!calm) for (const p of on) {
      const j = p.job.split(' '), both = j.includes('left') && j.includes('right'), one = j.length === 1;
      // Én jobb: hvilken som helst knapp gjør den. Har man flere, er pilene fart og hopp er hopp.
      const move = one ? p.act : !!p.dir, jump = one ? p.pressT === s.tick : p.jumpT === s.tick;
      if (both) go += p.dir; else if (j.includes('right') && move) go += 1; else if (j.includes('left') && move) go -= 1;
      if (j.includes('jump') && jump) up = true;
      if (j.includes('brake') && (one ? p.act : p.held && !p.dir)) stop = true;   // har man flere jobber, bremser hopp, ellers kunne man aldri kjøre
    }
    go = clamp(go, -1, 1);
  }
  return { go, stop, up };
}
function stepRide(s, o, ps, k0, m) {
  const k = part(o, k0), free = ps.filter(p => !p.fly);
  for (const p of free) if (p.ride === o.id && p.buf === 8) p.jumpT = s.tick;      // hoppknappen ble trykket nå
  if (m.a === 3) return;
  if (m.a === 0) {
    for (const p of free) if (!p.ride && near(p, o, 3)) { p.ride = o.id; tell(s, 'ombord', p, { who: p.id }); }
    const on = crew(s, o).length;
    o.need = free.filter(p => awake(s, p)).length; o.have = Math.min(o.need, on); o.st = on ? 1 : 0;
    if (!on) { m.t = 0; seat(s, o, ps); return; }
    m.t = on >= o.need ? Math.max(m.t + 1, k.wait - 40) : m.t + 1;
    if (m.t < k.wait) { seat(s, o, ps); return; }
    m.a = 2; m.t = 0; m.tt = 0; m.pt = 0; m.px = o.x; tell(s, 'avgang', o);
  }
  for (const p of free) p.ride = o.id;                   // ingen blir igjen på land
  if (m.a === 4) { o.st = 1; if (++m.t >= 50) back(s, o, k0); seat(s, o, ps); return; }
  o.st = 2;
  if (k.mode === 'split') { if (++m.tt >= k.turn) { m.tt = 0; m.turn++; tell(s, 'bytt', o); } o.v = k.turn - m.tt <= k.warn ? Math.ceil((k.turn - m.tt) / 60) : 0; } else o.v = 0;
  giveJobs(s, o, k);
  const { go, stop, up } = wish(s, o, k), body = shape(o, k), foot = body[0], x0 = foot.x, y0 = foot.y, a = (stop ? k.brake : go ? k.acc : k.roll) * TICK;
  m.vx += clamp((stop ? 0 : go * k.speed) - m.vx, -a, a); m.lean = R(go * 100);
  const lands = [...s.walls, ...s.thin, ...s.decks, ...s.objects.filter(q => q.type === 'mover' || q.type === 'lift')], floor = lands.filter(w => w !== o && body.some(b => w.y === b.y + b.h && xo(w, b) > 0));
  const low = () => foot.y + foot.h, lake = k.floats && s.choco.find(c => xo(c, foot) > foot.w / 2 && low() >= c.y + 8 && low() < c.y + 40);
  const down = floor.length || lake; o.on = !!down;
  let push = 0; for (const w of floor) push = w.go || push;                          // rullebånd og flåter tar den med
  if (floor.length && !floor.some(w => w.y === low() && xo(w, foot) > 0)) {          // magen ligger på en kant: den ruller utfor, med mindre den ligger på to
    const left = floor.some(w => w.x < foot.x), right = floor.some(w => w.x + w.w > foot.x + foot.w);
    if (left !== right) m.vx += (left ? 900 : -900) * TICK;
  }
  if (up && down) { m.vy = -k.jump; m.ry = 0; m.jt = s.tick; tell(s, 'hopp', o); }
  // sidelengs
  m.rx += (m.vx + push) * TICK; const dx = Math.trunc(m.rx); m.rx -= dx;
  let gone = sweepX(s, body, dx); shift(body, gone, 0);
  if (gone !== dx && down && k.climb) for (let h = 1; h <= k.climb; h++) {           // ruller over små kanter
    if (sweepY(s, body, -h) !== -h) break;
    shift(body, 0, -h);
    const e = sweepX(s, body, dx - gone);
    if (e) { shift(body, e, 0); gone += e; m.vy = Math.min(m.vy, 0); break; }
    shift(body, 0, h);
  }
  if (gone !== dx) { if (Math.abs(m.vx) > 90) { tell(s, 'dunk', o); m.vx *= -0.35; } else m.vx = 0; m.rx = 0; }
  // opp og ned
  m.vy = Math.min(VMAX, m.vy + FALL); m.ry += m.vy * TICK; const dy = Math.trunc(m.ry); m.ry -= dy;
  let fall = sweepY(s, body, dy);
  if (lake && m.vy >= 0) { fall = sweepY(s, body, clamp(lake.y + 8 - low(), -2, 2)); m.vy = 0; m.ry = 0; }
  else if (k.floats && fall > 0) for (const c of s.choco) if (xo(c, foot) > foot.w / 2 && low() < c.y + 8 && low() + fall >= c.y + 8) { fall = c.y + 8 - low(); m.vy = 0; if (!down) tell(s, 'plask', o); }
  shift(body, 0, fall);
  if (fall !== dy && dy) { if (dy > 0 && m.vy > 260) tell(s, 'bom', o); m.vy = 0; m.ry = 0; }
  o.x += foot.x - x0; o.y += foot.y - y0;
  const feet = o.y + o.h, x = o.x + o.w / 2;
  for (const q of s.objects) if (q.type === 'pad' && m.vy >= 0 && x > q.x - 20 && x < q.x + q.w + 20 && feet > q.y && feet <= q.y + q.h + 2) { m.vy = -q.f.vy; m.vx += q.f.vx; q.m.t = 14; tell(s, 'spring', q); }
  // Sjekkpunkt: der den sist sto støtt. Dit kommer den tilbake om det går galt.
  if (down) for (let i = s.cps.length - 1; i > m.cp; i--) { const c = s.cps[i]; if (x >= c.x0 && x <= c.x1 && feet > c.y0 && feet <= c.y1) { m.cp = i; for (const p of free) p.cp = Math.max(p.cp, i); break; } }
  const wet = !k.floats && s.choco.some(c => x > c.x && x < c.x + c.w && feet > c.y + SINK);
  const hurt = s.deadly.some(d => hit({ x: o.x + 8, y: o.y + 8, w: o.w - 16, h: o.h - 12 }, d));
  // Sitter den fast mens folk prøver, får den også et nytt forsøk
  if (Math.abs(o.x - m.px) > 50) { m.px = o.x; m.pt = 0; } else if (go || up) m.pt++;
  if (wet || hurt || foot.y > s.height || m.pt > 1500) { m.a = 4; m.t = 0; m.vx = m.vy = 0; tell(s, 'velt', o); }
  else if (k.stop && down && x > k.stop.x && x < k.stop.x + k.stop.w && feet > k.stop.y && feet <= k.stop.y + k.stop.h) {
    m.a = 3; o.st = 3; m.vx = 0; o.v = 0; o.wall = !k.inside; seat(s, o, ps); tell(s, 'framme', o);
    if (o.wall) s.walls.push(o);
    for (const p of crew(s, o)) { p.ride = ''; p.job = ''; p.vx = p.vy = 0; p.buf = 0; p.cp = Math.max(p.cp, m.cp); }
    return;
  }
  seat(s, o, ps);
}
function back(s, o, k) {
  const c = s.cps[Math.max(0, o.m.cp)];
  o.x = clamp(R(c.x + 18 - o.w / 2), 0, s.width - o.w); o.y = c.y + 40 - o.h;
  Object.assign(o.m, { a: 2, t: 0, vx: 0, vy: 0, rx: 0, ry: 0, px: o.x, pt: 0 }); o.st = 2;
}

// ---------- tromma ----------
//
// Når alle som er våkne står på den, telles det ned (v: 3, 2, 1), og så er det NÅ (st 2). Alle må ha hoppet i løpet av vinduet.
// Klarer ikke gruppa det på noen forsøk, holder det at én mindre er med.
function stepDrum(s, o, ps, k, m) {
  // Å stå på tromma og vente er ikke å sove. Men den som ikke hoppet sist det var NÅ, og ikke har rørt noe, venter ingen på.
  const list = ps.filter(p => !p.fly && !p.ride && (awake(s, p) || (p.on === o.id && !p.lazy))), here = list.filter(p => p.on === o.id && s.tick - p.onT < 55);
  if (o.latched) { o.st = 3; o.v = 0; o.need = o.have = k.times; return; }
  const all = k.zone ? list.filter(p => inside(p, k.zone)).length : list.length;
  const least = n => (s.solo ? 1 : Math.max(1, n - Math.floor(m.miss / 3)));
  m.t++;
  if (m.a === 0) {                     // venter på folk
    o.v = 0; o.st = here.length ? 1 : 0; o.need = s.solo ? 1 : Math.max(1, all); o.have = Math.min(o.need, here.length);
    if (!here.length) m.t = 0;
    if (o.have >= o.need && m.t > 25 || m.t > k.wait) { m.a = 1; m.t = 0; } else return;
  }
  if (m.a === 3) { o.v = 0; o.st = 0; o.have = 0; if (m.t >= 34) { m.a = here.length ? 1 : 0; m.t = 0; } return; }   // et lite pust
  const now = k.count * k.beat;
  o.need = least(here.length || 1);
  if (m.t < now - k.early) {
    o.st = 1; o.have = 0; const v = k.count - Math.floor(m.t / k.beat);
    if (v !== o.v || m.t === 0) { o.v = v; tell(s, 'tell', o); }
    if (!here.length) { m.a = 0; m.t = 0; }
    return;
  }
  o.v = m.t < now ? 1 : 0; o.st = m.t < now ? 1 : 2;
  if (m.t === now) tell(s, 'naa', o);
  if (m.t > now + k.late) { m.a = 3; m.t = 0; m.miss++; for (const p of here) p.lazy = p.nap > now; o.v = 0; o.st = 0; tell(s, 'glipp', o); }
}
function hitDrum(s, o, ps, k, m) {
  if (o.latched) return;
  for (const p of ps) if (p.on === o.id && p.jumpT === s.tick) p.hitT = s.tick;
  const from = k.count * k.beat - k.early;
  if (m.a !== 1 || m.t < from) return;
  const hits = ps.filter(p => p.on === o.id && s.tick - p.hitT <= m.t - from);
  o.have = Math.min(o.need, hits.length);
  if (o.have < o.need) return;
  m.n++; m.a = 3; m.t = 0; m.miss = 0; tell(s, 'taiko', o, { n: m.n });
  if (k.boost) for (const p of hits) { p.vy = -k.boost; p.ry = 0; p.sup = null; p.ground = false; p.coyote = p.buf = 0; p.air = 9; p.on = ''; }   // on: i lufta står man ikke på tromma, så ingen ny nedtelling før noen lander
  if (m.n >= k.times) { o.latched = true; o.on = true; o.st = 3; o.have = o.need = k.times; }
}

// ---------- fyrverkeriet ----------
//
// Når knappene er holdt (by), eller alle er i området, skytes de opp én etter én. fly: 1 klar, 2 på vei opp, 3 er blitt til stjerner.
// Brettet er vunnet når alle har lyst en stund. Ingen kan gå glipp av det: også den som henger etter, blir med.
function stepShow(s, o, ps, k, m) {
  if (m.a === 0) {
    const list = ps.filter(p => awake(s, p)), here = list.filter(p => inside(p, o));
    if (!k.by) { o.need = Math.max(1, list.length); o.have = Math.min(o.need, here.length); }
    if (!(k.by ? o.on : list.length && here.length >= list.length)) return;
    m.a = 1; m.t = 0; m.n = 0; o.st = 2; s.door.open = true; tell(s, 'nedtelling', o);
  }
  if (m.a !== 1) return;
  const n = ps.length, gap = Math.max(8, Math.min(k.gap, Math.floor(400 / Math.max(1, n)))), sky = k.sky || { x: o.x, y: o.y - 480, w: o.w, h: 160 };
  m.t++;
  for (const p of ps) if (!p.fly) Object.assign(p, { fly: 1, flyT: m.t + 40 + gap * m.n, slot: m.n++, ride: '', hook: '', vx: 0, vy: 0, sup: null });
  let all = true;
  for (const p of ps) {
    if (p.fly === 1 && m.t >= p.flyT) {
      const u = ((p.slot * 7 + 3) % 10 + 0.5) / 10, v = (p.slot * 3 % 5) / 4;   // spredt utover, aldri to på samme sted
      p.fly = 2; p.ground = false; p.fx = p.x; p.fy = p.y; p.tx = R(sky.x + sky.w * u - p.w / 2); p.ty = R(sky.y + sky.h * v);
      p.rise = Math.max(k.rise, Math.ceil(Math.hypot(p.tx - p.fx, p.ty - p.fy) / 6)); tell(s, 'rakett', p, { who: p.id });
    }
    if (p.fly === 2) {
      const u = Math.min(1, (m.t - p.flyT) / p.rise), e = 1 - (1 - u) * (1 - u);
      p.x = R(p.fx + (p.tx - p.fx) * e); p.y = R(p.fy + (p.ty - p.fy) * e); p.vy = -300;
      if (u >= 1) { p.fly = 3; p.flyT = m.t; p.vy = 0; o.v++; tell(s, 'smell', p, { who: p.id }); }
    }
    if (p.fly !== 3 || m.t - p.flyT < 60) all = false;
  }
  if (all) { if (++m.hold > k.hold) { m.a = 3; o.st = 3; for (const p of ps) p.done = true; } } else m.hold = 0;
}

// ---------- knappene ----------

// Kan p trykke på b? En knapp med ansikt tar bare imot sin egen.
export const mayPress = (b, p) => b.who === undefined || (b.who === p.id);
// Hvem og hva kan trykke på knapper i tillegg til spillerne og klossene: doningen
export const pressers = s => s.objects.filter(o => o.type === 'ride' && o.m.a === 2);
// En vektplate (weight: k) teller hvor tunge de som står på den er til sammen
export function scale(ps, b) {
  const on = p => { let q = p, i = 0; while (isP(q.sup) && i++ < 20) q = q.sup; return xo(q, b) > 0 && q.y + q.h > b.y && q.y < b.y + b.h; };
  return ps.reduce((a, p) => a + (on(p) ? weight(p) : 0), 0);
}
// Fyrverkeriet venter på knappene sine
export function settleMarket(s, pressed) { for (const o of s.objects) if (o.type === 'show' && o.k.by) o.on = pressed(o, o.k.by); }

// ---------- øyeblikksbilde ----------

// Det tegneren trenger om hver spiller, bare det brettet bruker. Samme felter hele brettet.
export function marketPlayer(s, p) {
  return { nap: !s.solo && p.nap >= NAP, ...(s.has.size ? { w: p.w, h: p.h, grow: p.grow !== null } : {}),
    ...(s.has.ride ? { job: p.job, act: p.act } : {}), ...(s.has.fly ? { fly: p.fly } : {}), ...(s.has.hook ? { hook: !!p.hook } : {}) };
}
const EXTRA = {
  stone: o => ({ who: o.who }), noren: o => ({ who: o.who }), hook: () => ({}), lantern: o => ({ who: o.who, r: o.k.r }),
  food: o => ({ kind: o.k.kind }), lid: o => ({ need: o.need, have: o.have }),
  ride: o => ({ skin: o.k.skin, need: o.need, have: o.have, v: o.v, lean: o.m.lean, on: !!o.on, mode: part(o, o.k).mode }),
  drum: o => ({ color: o.color, need: o.need, have: o.have, v: o.v, n: o.m.n }), show: o => ({ need: o.need, have: o.have, v: o.v }),
};
export const marketRow = o => ({ id: o.id, type: o.type, x: o.x, y: o.y, w: o.w, h: o.h, st: o.st, ...EXTRA[o.type](o) });
export const faceRow = b => ({ ...(b.who !== undefined ? { who: b.who } : {}), ...(b.def.skin ? { skin: b.def.skin } : {}) });
// Snorene, ett tegn for hver i rekkefølgen spillerne står: 0 slakk, 1 stram, 2 løs. Tom når ingen er bundet sammen.
export const tie = s => s.links.map(l => l.st).join('');

// En kopi som kan spilles videre uten at originalen merker det (robotene bruker den). of: gammel ting -> ny ting.
export const copyMarket = (s, of) => (s.market ? { links: s.links.map(l => ({ ...l, p: null, q: null })), faces: Object.fromEntries(Object.entries(s.faces).map(([k, f]) => [k, { ...f }])), slots: s.slots.map(q => ({ ...q, objs: q.objs.map(of) })) } : {});
