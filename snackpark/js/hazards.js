// Snack Park, verden 2: alt som er slemt. Brukes bare av sim.js, og bare på brett med hard: true.
//
// Alt er data i brettet og helt forutsigbart: samme felle gjør nøyaktig det samme hver gang. Hver ting har
//   o.f   tallene fra brettet med standardverdier fylt inn, endres aldri
//   o.m   det den husker. Følger med når noen går eller kommer og brettet bygges på nytt (applyLevel)
//   o.st  det alle ser: 0 rolig, 1 varsler, 2 farlig eller i gang, 3 ferdig (ligger nede, er borte, kommer tilbake)
// Alle tider er i tikk (60 i sekundet), alle mål i piksler, all fart i piksler i sekundet.
const TICK = 1 / 60, SINK = 18;
const HEAR = 900;                      // så nær må noen være før en felle får lyd og støv
const REST = { w: 36, h: 26 };         // pakken som ligger igjen etter en snack

export const HAZARDS = {
  spike: { dir: 'up', delay: 20, hold: 60, cool: 40, warn: 24 },
  crumble: { delay: 30, back: 180 },
  crusher: { dir: 'down', skin: 'hammer', drop: 160, v: 1200, warn: 30, hold: 30, back: 45, phase: 0 },
  belt: { v: 90, warn: 40, phase: 0 },
  shot: { dir: 'left', v: 260, g: 0, period: 90, phase: 0, size: 18, range: 1200, warn: 18 },
  pad: { vy: 800, vx: 0 },
  chaser: { skin: 'ball', delay: 40, speed: 150 },
  mimic: { chew: 50 },
};
const CAUSE = { hammer: 'hammer', pinner: 'pinner', istapp: 'istapp' };   // andre utseender klemmer
const WAY = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

const now = s => s.clock ?? s.tick;       // verden 4 har en klokke som stopper når alle sover

const R = Math.round;
const xo = (a, b) => Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
const yo = (a, b) => Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
const hit = (a, b) => xo(a, b) > 0 && yo(a, b) > 0;
const within = (x, y, z) => x > z.x && x < z.x + z.w && y > z.y && y < z.y + z.h;
const inside = (p, z) => within(p.x + p.w / 2, p.y + p.h / 2, z);
const around = (a, b) => { const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y); return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y }; };
const grow = (r, k) => ({ x: r.x - k, y: r.y - k, w: r.w + 2 * k, h: r.h + 2 * k });
const root = p => { let q = p.sup, i = 0; while (q && q.held !== undefined && i++ < 20) q = q.sup; return q; };
function tell(s, type, o) {
  const x = o.x + o.w / 2;
  if (s.players.some(p => !p.done && Math.abs(p.x - x) < HEAR + o.w / 2)) s.events.push({ type, x: R(x), y: R(o.y + o.h / 2) });
}

// ---------- oppsett ----------

export function setupHazards(s, d, old) {
  s.deadly = []; s.tides = [];
  s.remains = d.remains || []; s.restTicks = d.restTicks || 1200;
  if (s.remains.length && !s.rest) s.rest = Array.from({ length: d.restMax || 12 }, (_, i) => ({ id: 'rest' + i, type: 'rest', x: 0, y: 0, ...REST, st: 0, v: 0, t: 0, to: 0 }));
  for (const o of s.objects) if (HAZARDS[o.type]) {
    const f = o.f = { ...HAZARDS[o.type], ...o.def }, was = old.get(o.id);
    o.color = f.upBy || f.offBy || f.onBy || f.dropBy || f.flipBy || '';
    o.st = 0;
    if (BUILD[o.type]) BUILD[o.type](s, o, f);
    if (was && was.type === o.type) { o.m = was.m; o.st = was.st; o.hot = was.hot; o.wall = was.wall; o.v = was.v; if (was.peas) o.peas = o.peas.map((q, i) => was.peas[i] || q); }
    else {
      o.m = START[o.type] ? START[o.type](f) : { t: -1 };
      if (o.type === 'spike' && !f.near && !f.onBy && !f.cycle) o.st = 2;
      if (o.m.a === 3) o.st = 3;
    }
    if (o.type === 'crusher') put(o);
    if (o.type === 'belt' && !f.thin) s.full.push(o);
  }
  decks(s);
}
const pressOnly = f => f.upBy && !f.period && !f.near && !f.still && !f.dropBy;
const START = {
  // En hammer som bare styres av knapper, ligger nede til noen holder den oppe.
  crusher: f => (pressOnly(f) ? { a: 3, t: 0, k: f.drop } : { a: 0, t: 0, k: 0 }),
  belt: () => ({ r: 0 }), shot: () => ({ live: [] }), chaser: () => ({ a: 0, t: 0, d: 0 }), mimic: () => ({ t: 0, n: 0 }), crumble: () => ({ t: 0 }),
};
const BUILD = {
  spike(s, o, f) {
    if (f.hidden && !f.near) f.near = grow(o, 30);
  },
  crumble(s, o, f) {
    if (f.fake) { f.skin = f.skin || 'falsk'; if (o.def.delay === undefined) f.delay = 0; }
  },
  crusher(s, o, f) {
    const [dx, dy] = WAY[f.dir];
    if (f.solid === undefined) f.solid = !!pressOnly(f);
    if (f.near === true || (f.still && !f.near)) f.near = { ...around(o, { x: o.x + dx * f.drop, y: o.y + dy * f.drop, w: o.w, h: o.h }) };
  },
  shot(s, o, f) {
    const [dx, dy] = WAY[f.dir];
    o.vx = f.vx ?? dx * f.v; o.vy = f.vy ?? dy * f.v;
    // Hvor lenge lever en ert? Til den treffer noe fast, går ut av brettet eller har fløyet langt nok.
    const e = { x: 0, y: 0, w: f.size, h: f.size }, start = {};
    pea(o, 0, start);
    const free = s.full.filter(r => r.kind && !hit({ ...e, ...start }, r));
    let t = 1;
    for (; t < 900; t++) {
      pea(o, t, e);
      if (e.x + e.w < 0 || e.x > s.width || e.y > s.height || Math.abs(e.x - start.x) + Math.abs(e.y - start.y) > f.range || free.some(r => hit(e, r))) break;
    }
    o.life = t;
    o.peas = Array.from({ length: Math.floor(t / f.period) + 1 }, () => ({ x: start.x, y: start.y, on: false }));
  },
  chaser(s, o, f) {
    const path = f.path || [[o.def.x, o.def.y], [f.tx ?? o.def.x, f.ty ?? o.def.y]];
    o.legs = path.slice(1).map(([x, y], i) => ({ x: path[i][0], y: path[i][1], dx: x - path[i][0], dy: y - path[i][1], len: Math.hypot(x - path[i][0], y - path[i][1]) }));
    o.len = o.legs.reduce((a, l) => a + l.len, 0);
    if (!f.run) f.run = grow(path.reduce((a, [x, y]) => around(a, { x, y, w: o.w, h: o.h }), f.zone || o), 40);
    if (!f.zone) f.zone = f.run;
  },
};
// Erta som er t tikk gammel. Regnet rett fra tikket, så den er på samme sted hver gang.
function pea(o, t, out) {
  const u = t * TICK, f = o.f;
  out.x = R(o.def.x + o.w / 2 - f.size / 2 + o.vx * u);
  out.y = R(o.def.y + o.h / 2 - f.size / 2 + o.vy * u + f.g * u * u / 2);
  return out;
}
function put(o) {                       // crusher: k piksler ut fra hvileplassen
  const [dx, dy] = WAY[o.f.dir], k = R(o.m.k);
  o.x = (o.m.ax ?? o.def.x) + dx * k; o.y = o.def.y + dy * k;
}
// Det man kan lande på ovenfra akkurat nå: smuldregulv, pakker og bånd i lufta.
function decks(s) {
  s.decks = s.objects.filter(o => !o.off && ((o.type === 'crumble' && o.st < 2) || (o.type === 'belt' && o.f.thin)));
  if (s.rest) for (const r of s.rest) if (r.st && r.y === r.to) s.decks.push(r);
}

// ---------- ett tikk ----------

export function stepHazards(s, ps) {
  s.deadly = []; s.tides = [];
  for (const p of s.bodies || ps) {
    if (p.safe > 0) p.safe--;
    if (p.float > 0) p.float--;
    p.still = p.dir || !p.sup ? 0 : p.still + 1;
  }
  for (const o of s.objects) if (STEP[o.type] && !o.off) STEP[o.type](s, o, ps, o.f, o.m);
  if (s.rest) for (const r of s.rest) stepRest(s, r);
  decks(s);
  stepDoor(s);
}

const STEP = {
  // Pigg: alltid ute, i takt (cycle), eller skjult til noen kommer i nær-sonen (near) eller trykker (onBy).
  spike(s, o, ps, f, m) {
    const was = o.st;
    if (f.offBy && o.on) { m.t = -1; o.st = 0; return; }
    if (f.cycle) {
      const { on, off, phase = 0 } = f.cycle, t = (now(s) + phase) % (on + off);
      o.st = t >= off ? 2 : t >= off - f.warn ? 1 : 0;
    } else if (!f.near && !f.onBy) o.st = 2;
    else {
      if (m.t < 0 && (o.hot || (f.near && ps.some(p => inside(p, f.near))))) { m.t = 0; tell(s, 'warn', o); }
      if (m.t < 0) { o.st = 0; return; }
      o.st = m.t < f.delay ? 1 : m.t < f.delay + f.hold ? 2 : 0;
      if (!(o.hot && o.st === 2 && !f.once) && ++m.t >= f.delay + f.hold + f.cool) m.t = -1;
    }
    if (o.st !== 2) return;
    if (was !== 2 && (f.cycle || f.near || f.onBy)) tell(s, 'snap', o);
    // Treffer litt mindre enn den ser ut: 4 px inn på sidene og 6 px fra spissen.
    const [dx, dy] = WAY[f.dir], r = dx ? { x: o.x, y: o.y + 4, w: o.w - 6, h: o.h - 8 } : { x: o.x + 4, y: o.y, w: o.w - 8, h: o.h - 6 };
    if (dx < 0) r.x += 6; if (dy < 0) r.y += 6;
    s.deadly.push({ ...r, cause: f.cause || 'pigg', o });
  },

  // Gulv som slipper taket. st: 0 helt, 1 rister, 2 borte.
  crumble(s, o, ps, f, m) {
    const on = ps.filter(p => root(p) === o);
    if (o.st === 0 && on.length) { o.st = 1; m.t = 0; if (f.delay > 0) tell(s, 'warn', o); }
    if (o.st === 1 && m.t++ >= f.delay) {
      o.st = 2; m.t = 0; tell(s, 'snap', o);
      for (const p of on) { p.floorT = s.tick; if (p.sup === o) { p.sup = null; if (f.fake) p.coyote = 0; } }
    } else if (o.st === 2 && ++m.t >= f.back && !(s.bodies || ps).some(p => hit(p, o))) { o.st = 0; m.t = 0; }
  },

  // Hammer, spisepinner, istapp. m.a: 0 hviler, 1 varsler, 2 faller, 3 ligger, 4 på vei tilbake
  crusher(s, o, ps, f, m) {
    const held = f.upBy && o.on, only = pressOnly(f), kx = o.x, ky = o.y;
    const pressed = o.hot && !m.hot; m.hot = !!o.hot;
    if (m.a === 0) {
      o.st = 0;
      const p = f.near && ps.find(q => inside(q, f.near) && (!f.still || q.still >= f.still));
      if (!held && (only || pressed || p || (f.period && (now(s) + f.phase) % f.period === 0))) {
        m.a = 1; m.t = 0;
        if (p && f.still) m.ax = R(Math.max(f.near.x, Math.min(f.near.x + f.near.w - o.w, p.x + p.w / 2 - o.w / 2)));   // sikter på den som står stille
        if (!f.period) tell(s, 'warn', o);
      }
    }
    if (m.a === 1) {
      o.st = 1;
      if (held) { m.a = 4; m.t = 0; } else if (m.t++ >= f.warn) m.a = 2;
    }
    if (m.a === 2) {
      o.st = 2;
      m.k = Math.min(f.drop, m.k + f.v * TICK); put(o);
      const r = around({ x: kx, y: ky, w: o.w, h: o.h }, o), side = WAY[f.dir][0] ? 0 : 4;
      s.deadly.push({ x: r.x + side, y: r.y, w: r.w - 2 * side, h: r.h, cause: f.cause || CAUSE[f.skin] || 'klem', o });
      if (m.k >= f.drop) { m.a = 3; m.t = 0; tell(s, 'slam', o); }
      return;
    }
    if (m.a === 3) {
      o.st = 3; m.t++;
      if (only ? held : m.t >= f.hold) { m.a = 4; m.t = 0; if (o.wall) { o.wall = false; s.walls = s.walls.filter(w => w !== o); } if (f.skin === 'istapp') m.k = 0; }
    } else if (m.a === 4) {
      o.st = 3; m.k = Math.max(0, m.k - f.drop / f.back);
      if (only && !held) { m.a = 1; m.t = 0; o.st = 1; } else if (f.skin === 'istapp' ? ++m.t >= f.back : m.k <= 0) { m.a = 0; o.st = 0; }
    }
    put(o);
  },

  belt(s, o, ps, f, m) {
    let way = 1; o.st = 0;
    if (f.flip) { const t = (now(s) + f.phase) % (2 * f.flip); if (t >= f.flip) way = -1; if (t % f.flip >= f.flip - f.warn) o.st = 1; }
    if (f.flipBy && o.hot) way = -way;
    if (m.way && m.way !== way) tell(s, 'snap', o);
    m.way = way; o.v = o.go = f.v * way;
    m.r += o.v * TICK; const d = Math.trunc(m.r); m.r -= d;
    if (d) for (const p of s.bodies || ps) if (p.sup === o) p.want += d;
  },

  shot(s, o, ps, f, m) {
    const age = (now(s) + f.phase) % f.period, k = Math.floor((now(s) + f.phase) / f.period), on = f.offBy ? !o.on : f.onBy ? !!o.hot : true;
    if (age === 0 && on) m.live.push(k);
    o.st = on && age >= f.period - f.warn ? 1 : 0;
    for (const e of o.peas) e.on = false;
    m.live = m.live.filter(j => {
      const t = (k - j) * f.period + age, e = o.peas[j % o.peas.length];
      if (t >= o.life) return false;
      pea(o, t, e); e.w = e.h = f.size;
      if (s.walls.some(w => w.type && w.type !== 'belt' && hit(e, w))) return false;   // porter, klosser og hamre som ligger, tar støyten
      e.on = true;
      s.deadly.push({ x: e.x + 2, y: e.y + 2, w: e.w - 4, h: e.h - 4, cause: f.cause || 'ert', o, shot: j });
      return true;
    });
  },

  pad(s, o, ps, f, m) { o.st = m.t > 0 ? 2 : 0; if (m.t > 0) m.t--; },

  // Kommer rullende (ball) eller stigende (tidevann). m.a: 0 venter, 1 varsler, 2 kommer, 3 framme
  chaser(s, o, ps, f, m) {
    if (m.a && !ps.some(p => inside(p, f.run))) calm(o);
    if (!m.a && ps.some(p => inside(p, f.zone))) { m.a = 1; m.t = 0; tell(s, 'warn', o); }
    if (m.a === 1 && m.t++ >= f.delay) m.a = 2;
    if (m.a === 2) { m.d += f.speed * TICK; if (m.d >= o.len) { m.d = o.len; m.a = 3; tell(s, 'slam', o); } }
    let d = m.d, l = o.legs[0];
    for (const q of o.legs) { l = q; if (d <= q.len) break; if (q !== o.legs[o.legs.length - 1]) d -= q.len; }
    const k = l.len ? Math.min(1, d / l.len) : 0;
    o.x = R(l.x + l.dx * k); o.y = R(l.y + l.dy * k); o.st = m.a;
    if (f.skin === 'tide') { if (m.a >= 2) s.tides.push(o); }
    else if (m.a === 2) s.deadly.push({ x: o.x, y: o.y, w: o.w, h: o.h, round: true, cause: f.cause || 'ball', o });
  },

  mimic(s, o, ps, f, m) {
    if (m.t > 0) m.t--;
    const full = f.full && m.n >= f.full;
    o.st = m.t > 0 ? 2 : full ? 3 : 0;
    // Biter bare den som går rett inn. Da rekker man å hoppe over den når man vet hva den er.
    if (!full) s.deadly.push({ x: o.x + 14, y: o.y + 24, w: o.w - 28, h: o.h - 24, cause: f.cause || 'dor', o, door: true });
  },
};
function calm(o) { Object.assign(o.m, { a: 0, t: 0, d: 0 }); }

// Den som starter på nytt midt i løypa til ballen eller tidevannet, får et nytt forsøk, ikke en evig runddans.
export function calmAt(s, p) { for (const o of s.objects) if (o.type === 'chaser' && inside(p, o.f.run)) calm(o); }

// Døra som stikker av når noen med nøkkelen kommer nær. Når den ikke har flere steder å løpe, blir den stående.
function stepDoor(s) {
  const d = s.door;
  if (!d.flee || d.open) return;
  const h = s.players.find(p => p.hasKey);
  // Et sted med cp: k er det tidligste døra kan stå når gruppa er kommet til sjekkpunkt k. Da må ingen tilbake etter den.
  const due = d.flee.reduce((a, q, i) => (q.cp <= s.gcp ? i + 1 : a), 0);
  if (!d.run && d.i < due) { d.run = true; d.i = due; tell(s, 'flee', d); }
  if (!d.run && h && d.i < d.flee.length && Math.hypot(h.x + h.w / 2 - d.x - d.w / 2, h.y + h.h / 2 - d.y - d.h / 2) < (d.near || 130)) {
    d.run = true; d.i++; tell(s, 'flee', d);
  }
  if (d.run) {
    const to = d.flee[d.i - 1], dx = to.x - d.x, dy = to.y - d.y, len = Math.hypot(dx, dy), k = (d.speed || 520) * TICK;
    if (len <= k) { d.x = to.x; d.y = to.y; d.run = false; } else { d.x = R(d.x + dx / len * k); d.y = R(d.y + dy / len * k); }
  }
  d.st = d.run ? 2 : d.i >= d.flee.length ? 3 : 0;
}

// Knappene er regnet ut: hvem holder oppe, slår av, slipper løs eller snur?
export function settleHazards(s, ps, easy, pressed, linked) {
  for (const o of s.objects) if (o.f) {
    const hold = o.f.upBy || o.f.offBy, set = o.f.onBy || o.f.dropBy || o.f.flipBy;
    if (hold) o.on = pressed(o, hold) || easy;          // er man alene, er det ingen å be om hjelp
    if (set) o.hot = linked(set).some(b => b.on);
    if (o.type === 'crusher' && o.f.solid) o.wall = o.m.a === 3 && (o.wall || !ps.some(p => hit(p, o)));
  }
}

// ---------- hva skjer med p? ----------

// { type, cause } hvis p dør nå, ellers null.
export function danger(s, p) {
  const x = p.x + p.w / 2, feet = p.y + p.h;
  if (!(p.float > 0)) {
    const deep = c => x > c.x && x < c.x + c.w && feet > c.y + SINK;
    if (s.tides.some(deep)) return { type: 'fall', cause: 'tidevann' };
    if (p.y > s.height || s.choco.some(deep)) return { type: 'fall', at: s.choco.find(deep), cause: s.tick - p.floorT <= 90 ? 'gulv' : 'sjokolade' };
  }
  if (p.safe > 0) return null;
  const b = { x: p.x + 5, y: p.y + 4, w: p.w - 10, h: p.h - 6 };
  for (const d of s.deadly) {
    if (d.used || (d.hurts !== undefined && !(p.seat >= 0 && d.hurts >> p.seat & 1))) continue;   // hurts: gjelder bare noen av plassene
    if (d.door) {
      if (!within(x, p.y + p.h / 2, d) || (d.o.f.only === 'key' && !p.hasKey)) continue;
      d.o.m.t = d.o.f.chew; d.o.m.n++; d.o.st = 2; tell(s, 'eat', d.o);
      d.used = d.o.f.full && d.o.m.n >= d.o.f.full;
    } else if (d.round) {
      const r = d.w / 2, cx = d.x + r, cy = d.y + r;
      if (Math.hypot(cx - Math.max(b.x, Math.min(b.x + b.w, cx)), cy - Math.max(b.y, Math.min(b.y + b.h, cy))) >= r * 0.92) continue;
    } else if (!hit(b, d)) continue;
    // En ert rekker til én. Den som står foran, redder den bak.
    if (d.shot !== undefined) { d.used = true; d.o.m.live = d.o.m.live.filter(j => j !== d.shot); d.o.peas[d.shot % d.o.peas.length].on = false; }
    return { type: 'die', cause: d.cause };
  }
  return null;
}

// Mochitrampolinen: den som kommer ned på den, spretter. Sidefarten varer til man lander, og kan styres mot.
export function bounce(s, p) {
  if (p.sup && p.sup.held === undefined && s.tick - p.floorT > 15) p.floorT = -999;   // sto på noe igjen: da var det ikke gulvet sin skyld (litt slakk for hælen på kanten)
  const x = p.x + p.w / 2, feet = p.y + p.h;
  for (const o of s.objects) if (o.type === 'pad' && !o.off && p.vy >= 0 && x > o.x && x < o.x + o.w && feet > o.y && feet <= o.y + o.h + 2 && !(p.sup && p.sup.held !== undefined)) {
    p.vy = -o.f.vy; p.ry = 0; p.drift = o.f.vx; p.sup = null; p.ground = false; p.coyote = p.buf = 0; p.air = 9;
    o.m.t = 14; tell(s, 'spring', o);
    return;
  }
}

// ---------- pakkene ----------

// p døde her. Legg igjen en pakke som kan bære en venn, oppå piggene eller i overflata på sjokoladen.
export function leaveRest(s, p) {
  if (!s.rest || !s.remains.some(z => inside(p, z))) return;
  const free = s.rest.find(r => !r.st) || s.rest.reduce((a, r) => (r.t > a.t ? r : a)), lying = s.rest.filter(r => r.st && r !== free);
  const top = x => {                    // hvor havner en pakke som slippes ved x?
    const at = { x, w: REST.w }; let y = Infinity;
    const on = (r, up) => { if (xo(at, r) > 4 && r.y > p.y + 10 && r.y - up < y) y = r.y - up; };
    for (const r of s.full) on(r, REST.h);
    for (const r of s.thin) on(r, REST.h);
    for (const o of s.objects) if (o.type === 'spike' && o.f.dir === 'up') on(o, 2); else if (o.type === 'belt' && o.f.thin) on(o, REST.h);
    for (const c of s.choco) on(c, 4);
    return y;
  };
  // Glir litt til siden når det allerede ligger en der, så hvert offer hjelper. Er det fullt, blir det en stabel.
  const x0 = R(p.x), side = p.face || 1; let x = x0, y = top(x0), found = false;
  for (let k = 0; k <= 11 && !found; k++) for (const q of k ? [x0 + side * k * 4, x0 - side * k * 4] : [x0]) {
    const t = top(q), box = { x: q, y: t, ...REST };
    if (t > s.height || lying.some(r => xo(r, box) > 0 && r.to < t + REST.h + 4 && r.to > t - REST.h) || s.full.some(r => hit(r, box))) continue;
    x = q; y = t; found = true; break;
  }
  if (!found) for (const r of lying) if (xo(r, { x, ...REST }) > 4 && r.to > p.y && r.to - REST.h < y) y = r.to - REST.h;
  if (!(y < s.height)) return;          // rett ut av brettet: ingenting igjen
  y = R(y);
  Object.assign(free, { x: Math.max(0, Math.min(s.width - REST.w, x)), y: Math.min(p.y + 14, y), to: y, st: 2, v: p.char, t: 0 });
}
function stepRest(s, r) {
  if (!r.st) return;
  if (r.y < r.to) r.y = Math.min(r.to, r.y + 10);
  r.t++;
  r.st = r.t >= s.restTicks ? 0 : r.t >= s.restTicks - 120 ? 1 : 2;
}

// ---------- øyeblikksbilde ----------

// Bare det tegneren trenger. Samme felter i samme rekkefølge hver gang, så nettet kan sende bare det som er endret.
export function hazardRow(o) {
  const f = o.f, q = { id: o.id, type: o.type, x: o.x, y: o.y, w: o.w, h: o.h, st: o.st };
  if (f.skin) q.skin = f.skin;
  if (o.type === 'spike' || o.type === 'crusher' || o.type === 'shot') q.dir = f.dir;
  if (o.type === 'belt') q.v = o.v ?? f.v;
  if (o.color) q.color = o.color;
  if (f.upBy || f.offBy) { q.need = o.need; q.have = o.have; }
  if (o.clock) { q.u = o.clock.u; q.who = o.clock.who; }   // verden 4: krona som venter viser hvor lenge man har stått stille
  return q;
}
// Erter og pakker er ikke egne ting i brettet, men ser slik ut for tegneren. Antallet er fast.
export function looseRows(s) {
  const out = [];
  for (const o of s.objects) if (o.peas) o.peas.forEach((e, i) => out.push({ id: o.id + '.' + i, type: 'pea', x: e.x, y: e.y, w: o.f.size, h: o.f.size, st: e.on ? 2 : 0, ...(o.f.skin ? { skin: o.f.skin } : {}) }));
  if (s.rest) for (const r of s.rest) out.push({ id: r.id, type: 'rest', x: r.x, y: r.y, w: r.w, h: r.h, st: r.st, v: r.v });
  return out;
}
