// Senga: 160 x 40, og alltid bare et dekke. Man lander på den ovenfra, og går forbi den bak. Den stopper og klemmer ingen.
//
// De faste (fixed) står der de står. Den på brett 17 har hjul. Alt den gjør, er data i brettet, i piksler:
//   brackets  [{ x, y }]     to kroker i gulvet y: venstre kant av senga står i x. Den bråstopper, og må dyttes i 0,3 s for å slippe
//   lost      [{ area, to }] steder der en seng ikke er til nytte. Etter 2 s reiser den seg på fire små føtter og går til krok nummer to
//             Det samme gjelder inntil en vegg, når det ikke er plass til noen bak den til å dytte den mot neste krok
//   calm      [area]         her er det meningen å dø mye: senga blir stående
//   shove     så fort den kommer opp av vannet
//   shafts    [{ area, v, x, out }]  heisjakt: når midten av senga er i area, stiller den seg over jakta (venstre kant i x) og synker
//             med farten v. Nede ruller den videre med farten out
// En kloss i gulvet er en kile (kile() i w4/kit.js) eller en vanlig port (gate): den stopper senga til knappen er trykket.
//   path      [[x, y], …]    turen på slutten (øvre venstre hjørne). speed. start: når senga er kommet forbi dette stedet på høyde med path[0]
// Poleringen er et vanlig bånd med polish: true, eller 1 når den bare hjelper mot høyre. Badevannet er choco, og flow er -1 eller 1: den veien senga driver.
// o.m: v fart, vy fall, u så langt på turen, br kroken den står i (-1: ingen), last den forrige, seen bit for hver krok den har vært i,
// push tikk den er dyttet mot kroken, rest tikk den har stått stille på et dumt sted, to kroken den går til
import { tools, TICK, xo, inside, slideX, fall } from './verktoy.js';
import { awake, tell } from '../folk.js';
import { holdsBed } from './ting.js';

const PUSH = 120, EACH = 30, MAX = 210, DRAG = 60, POLISH = 180, DRIFT = 90, FEET = 120, LOOSE = 18, IDLE = 300, G = 1500, REACH = 34;
const R = Math.round;

export const BED = {
  base: { fixed: false, brackets: [], lost: [], calm: [], shafts: [], path: null, speed: 183, start: Infinity, shove: 0 },
  start: (o) => ({ v: 0, vy: 0, r: 0, down: 0, done: 0, u: 0, br: (o.def.brackets || []).findIndex(b => b.x === o.x && b.y === o.y + o.h), last: 0, seen: 1, push: 0, rest: 0, to: 0, wet: 0 }),
  deck: () => true,
  step(s, o, ps) {
    if (o.q.fixed) return;
    const m = o.m, q = o.q, x0 = o.x;
    if (m.br >= 0) { m.seen |= 1 << m.br; m.last = m.br; }
    if (m.done) { o.st = 0; o.go = 0; return; }             // framme for godt
    if (o.st === 4) race(s, o); else if (o.st === 3) walk(s, o); else roll(s, o, ps);
    o.go = R((o.x - x0) / TICK);                           // farten den som hopper, tar med seg
    if (q.path && o.st < 3 && o.x >= q.start && Math.abs(o.y - q.path[0][1]) < 8) { o.st = 4; m.u = 0; m.br = -1; tell(s, 'rulle', o); }
  },
  // Dør samme person tre ganger rett etter at den våknet, står senga dumt: da går den tilbake til den forrige kroken.
  died(s, o, p) {
    if (o.q.fixed || o.st >= 3 || o.m.done) return;
    const calm = o.q.calm.some(z => inside(o.x + o.w / 2, o.y + o.h / 2, z));
    p.quick = s.clock - p.woke <= 90 && !calm ? p.quick + 1 : 0;
    if (p.quick >= 3) { p.quick = 0; leave(s, o, back(o)); }
  },
  row: o => ({ go: Math.sign(o.go || 0), fixed: o.q.fixed ? 1 : 0 }),
};

// Den kroken den sist sto i, som ikke er den den står i nå. Aldri en den ikke har vært i.
function back(o) {
  const m = o.m; if (m.br < 0) return m.last;
  for (let i = m.br - 1; i >= 0; i--) if (m.seen >> i & 1) return i;
  return m.br;
}
function leave(s, o, to) {
  const m = o.m; if (!o.q.brackets[to]) return;
  o.st = 3; m.to = m.seen >> to & 1 ? to : m.last; m.v = m.vy = 0; m.rest = m.down = 0; m.br = -1; tell(s, 'teer', o);
}
// Fire små føtter går gjennom alt, rett mot kroken.
function walk(s, o) {
  const b = o.q.brackets[o.m.to], dx = b.x - o.x, dy = b.y - o.h - o.y, len = Math.hypot(dx, dy), k = FEET * TICK;
  if (len <= k + 0.5) { move(s, o, dx, dy); park(s, o, o.m.to); return; }
  o.m.fx = (o.m.fx || 0) + dx / len * k; o.m.fy = (o.m.fy || 0) + dy / len * k;
  const mx = Math.trunc(o.m.fx), my = Math.trunc(o.m.fy); o.m.fx -= mx; o.m.fy -= my;
  move(s, o, mx, my);
}
function park(s, o, i) { const m = o.m; o.st = 0; m.v = m.vy = m.r = m.push = m.rest = 0; m.fx = m.fy = 0; m.br = m.last = i; m.seen |= 1 << i; tell(s, 'parkert', o); }

// Flytt senga med dem som er oppi. Er det ikke plass til dem over, venter den ett tikk: ingen klemmes, ingen mistes.
export function move(s, o, dx, dy) {
  if (dy) { const ok = tools.movePlatform(s, o, 0, dy); if (!ok) dy = 0; }
  if (dx) tools.movePlatform(s, o, dx, 0);
  return dy;
}

function race(s, o) {
  const m = o.m, p = o.q.path; m.u += o.q.speed * TICK;
  const at = along(p, m.u);
  move(s, o, at.x - o.x, at.y - o.y);
  if (at.end && o.x === at.x && o.y === at.y) { o.st = 0; m.v = 0; m.br = -1; m.done = 1; tell(s, 'parkert', o); }
}
// Stedet u piksler inn på en linje. Samme utregning for alt som følger en fast vei.
export function along(p, u) {
  for (let i = 1; i < p.length; i++) {
    const [x, y] = p[i - 1], [a, b] = p[i], len = Math.hypot(a - x, b - y);
    if (u <= len || i === p.length - 1) { const k = len ? Math.min(1, u / len) : 1; return { x: R(x + (a - x) * k), y: R(y + (b - y) * k), end: i === p.length - 1 && u >= len }; }
    u -= len;
  }
  return { x: p[0][0], y: p[0][1], end: true };
}

// Er det ingen plass til en som skal dytte den videre?
function jammed(s, o) {
  const i = o.q.brackets.findIndex((b, k) => !(o.m.seen >> k & 1)); if (i < 0) return false;
  if (fall(s, o, 1, s.objects.filter(holdsBed)) !== 0) return false;     // på vei ned en sjakt
  const back = -Math.sign(o.q.brackets[i].x - o.x) * 44; return back !== 0 && slideX(s, o, back) !== back;
}
function roll(s, o, ps) {
  const m = o.m, q = o.q, x0 = o.x, feet = o.y + o.h, grates = s.objects.filter(holdsBed);
  const shaft = q.shafts.find(z => inside(o.x + o.w / 2, o.y + o.h / 2, z.area));
  if (shaft && shaft.x !== undefined && m.br < 0) {        // heisen tar den: den stiller seg rett over jakta, og ingen kan dytte den
    if (!m.down) { m.down = 1; tell(s, 'heis', o); }
    m.v = m.r = 0; const d = Math.max(-2, Math.min(2, shaft.x - o.x)); if (d) move(s, o, d, 0);
  }
  // Hva står den på? Vann bærer den slik at dekket er like høyt som på gulvet.
  const wet = s.choco.find(c => xo(o, c) > 0 && feet >= Math.floor(c.y / 40) * 40 && feet <= c.y + 60 && m.vy >= 0);
  const line = wet ? Math.floor(wet.y / 40) * 40 : 0;
  const afloat = !!wet && feet >= line;                    // strømmen bærer den helt til den siste kanten er oppe
  if (afloat && !m.wet) tell(s, 'plask', o);
  else if (!afloat && m.wet && q.shove) m.v = Math.sign(m.v || 1) * Math.max(Math.abs(m.v), q.shove);   // den siste bølgen skyver den et stykke inn på gulvet
  m.wet = afloat ? 1 : 0;

  // Står en våken stille helt inntil gavlen mens senga venter, går de andre forbi bak den. Ellers kunne én sperre eneste sted å dytte fra
  for (const p of ps) {
    const k = 'q' + p.seat, by = p.sup && p.sup !== o && Math.abs(p.y + p.h - feet) <= 6 && p.x + p.w > o.x - 50 && p.x < o.x + o.w + 50 && !p.dir && o.st === 0;
    m[k] = by ? (m[k] || 0) + 1 : Math.max(0, (m[k] || 0) - 8); if (m[k] > IDLE) p.soft = true;
  }
  // Hvem dytter? De som står på samme gulv, inntil kanten, og holder mot den.
  // Køen bak dem dytter også.
  let right = 0, left = 0; const by = [], can = m.down ? [] : ps.filter(p => p.dir && p.sup && p.sup !== o && awake(s, p) && Math.abs(p.y + p.h - feet) <= 6);
  for (let more = true; more;) {
    more = false;
    for (const p of can) if (!by.includes(p)) {
      const g = p.dir > 0 ? o.x - p.x - p.w : p.x - o.x - o.w;
      if (!(g >= -REACH && g <= 4) && !by.some(q => q.dir === p.dir && (p.dir > 0 ? q.x - p.x - p.w : p.x - q.x - q.w) >= 0 && (p.dir > 0 ? q.x - p.x - p.w : p.x - q.x - q.w) <= 6)) continue;
      if (p.dir > 0) right++; else left++; by.push(p); more = true;
    }
  }
  const n = Math.abs(right - left), dir = Math.sign(right - left);
  if (m.br >= 0) {
    m.push = dir ? m.push + 1 : 0;
    for (const p of by) p.run = 40;                       // krokene holder igjen
    if (m.push < LOOSE) { o.st = 0; m.v = 0; return; }
    m.br = -1; m.push = 0; m.free = q.brackets.findIndex(b => b.x === o.x && b.y === o.y + o.h); tell(s, 'rulle', o);
  }
  if (n) { const goal = dir * Math.min(MAX, PUSH + EACH * (n - 1)); m.v += Math.max(-10, Math.min(10, goal - m.v)); for (const p of by) p.run = Math.max(60, Math.abs(m.v)); if (o.st === 0) tell(s, 'rulle', o); }
  else if (afloat) m.v += Math.max(-4, Math.min(4, DRIFT * (wet.flow || Math.sign(m.v) || 1) - m.v));
  else {
    const slick = m.v && s.walls.some(w => w.f && (w.f.polish === true || w.f.polish === Math.sign(m.v)) && w.y === feet && xo(o, w) > 0);
    if (slick) m.v += Math.sign(m.v) * 4 * (Math.abs(m.v) < POLISH ? 1 : 0); else m.v -= Math.sign(m.v) * Math.min(Math.abs(m.v), DRAG * TICK);
  }

  // Bortover: bare vegger, klosser i gulvet og kroker stopper den
  m.r += m.v * TICK; let d = Math.trunc(m.r); m.r -= d;
  if (d) {
    const can = slideX(s, o, d); if (can !== d) { m.v = 0; m.r = 0; } d = can;
    for (let i = 0; i < q.brackets.length; i++) {
      const b = q.brackets[i];
      if (Math.abs(b.y - o.y - o.h) > 6) continue;
      if (m.free === i) { if (Math.abs(b.x - o.x) > 6) m.free = -1; continue; }
      if ((d > 0 && o.x < b.x && o.x + d >= b.x) || (d < 0 && o.x > b.x && o.x + d <= b.x)) { move(s, o, b.x - o.x, 0); park(s, o, i); return; }
    }
    if (d) move(s, o, d, 0);
  }

  // Nedover: trinn, sjakter og vann
  m.vy = Math.min(shaft ? shaft.v : 720, m.vy + G * TICK); m.ry = (m.ry || 0) + m.vy * TICK;
  let f = Math.trunc(m.ry); m.ry -= f;
  if (f > 0) {
    let can = fall(s, o, f, grates);
    if (wet) can = Math.max(0, Math.min(can, line - (o.y + o.h)));
    if (can < f) { if (m.vy > 300) tell(s, 'land', o); m.vy = 0; m.ry = 0; }
    if (can) move(s, o, 0, can);
    if (m.down && !shaft && can < f) { m.down = 0; m.v = q.shafts.find(z => z.x === o.x)?.out || 0; tell(s, 'land', o); }
  }

  o.st = afloat ? 2 : Math.abs(m.v) > 4 || m.vy > 40 ? 1 : 0;
  // Står den på et dumt sted, sukker den og går hjem på føttene sine
  const bad = o.y > s.height || jammed(s, o) ? { to: m.last } : q.lost.find(z => inside(o.x + o.w / 2, o.y + o.h / 2, z.area));
  m.rest = bad && (o.y > s.height || o.x === x0) ? m.rest + 1 : 0;
  if (m.rest >= 120) leave(s, o, bad.to ?? m.last);
}

// Kilen foran hjulene: stopper senga, og alle går rett forbi den. by: fargen på knappen som legger den ned for godt. st 3 da.
export const CHOCK = {
  start: () => ({ on: 0 }),
  build(s, o) { o.wall = !o.m.on; o.pass = 1023; },
  settle(s, o, ps, pressed) { if (!o.m.on && pressed(o, o.q.by)) { o.m.on = 1; o.st = 3; o.wall = false; } },
  row: o => ({ color: o.q.by }),
};
