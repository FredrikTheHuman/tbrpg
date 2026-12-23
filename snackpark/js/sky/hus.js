// Brett 21: hotellet letter. Rommet står stille i spillet. Hvor hotellet er på himmelen, er to tall (hx, hy), og alle ser det samme.
// Tingen hus ligger som en ramme rundt hele rommet (x, y, w, h), så tegneren vet hvor veggene er.
//
// Hull og styring: man sitter på den siden man vil mot. Et åpent hull til høyre dytter hotellet mot venstre, og omvendt.
//   HUS   q (alt i ruter, fart i ruter/s): gates [{ h høyde, x midten, w fri bredde }], rests [høyde], top, wide (18), up (1.0), leak (1.2 per hull i
//         sekundet), least (40, så lav kan lufta bli), wind [fra, til, fart, tikk]
//         o.m: hx, hy (ruter), vx, air, best, floor (siste hvil), crash (tikk igjen av et krasj), i (neste port), hold (1: står stille)
//         st 0 flyr, 1 holder pusten, 2 PRRRT, 3 landet. st er det brettet selv som bestemmer. Med hold 1 kan det også sette hx og hy
//         Raden: hx og hy i hele piksler (1 rute = 40), air i trinn på to, w vinden i tideler, tilt (bare til tegneren)
//         Krasj: to ruter mot midten av åpningen og tre ned, over 24 tikk. Ingen omstart. Rompene på den siden får seg en smell: ut med dem, tvers over
//         rommet. Det hjelper: de satt på feil side
//   HULL  side -1 venstre, 1 høyre, 0 bare med i klimaks. Tar tak i en våken som er innen 24 px, og holder til den hopper
//         who: plassen, -1 tomt, 10 pute, 11 gås. st 1 åpent, 2 tett. off: ikke i bruk. use(s, o, true eller false) tar det i bruk eller lukker det
//         left (tikk): så lenge noe annet enn folk blir sittende (plug). En gås flakser vekk når noen kommer borti den
//         Mens hotellet holder pusten (st 1), slipper ingen ut
//   PUTE  den store puffen: hver landing fra et hopp gir fem mer luft
import { TICK, setOff } from '../hotel/verktoy.js';
import { awake, tell, job } from '../folk.js';
import { toss, up } from './flytt.js';

export const PUDE = 10, GEESE = 11;
const REACH = 24, HONK = 50, FREE = 45, PUSH = 2, DRAG = 0.8, VMAX = 2.2, EDGE = 14, CRASH = 24, THICK = 1.5, LONG = 3600;
const R = Math.round, clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export const holes = s => s.objects.filter(o => o.type === 'hull' && !o.off);
export const hus = s => s.objects.find(o => o.type === 'hus');
// Ta et hull i bruk, eller lukk det
export function use(s, o, on) { if (on === !o.off) return; if (!on) free(s, o); o.st = 1; o.m.who = -1; setOff(s, o, !on); if (on) tell(s, 'plopp', o); }
// Sett noe annet enn folk i et tomt hull: PUDE eller GEESE. ticks: så lenge, 0 for godt
export function plug(s, o, what, ticks = 0) { if (o.st !== 1) return false; o.st = 2; o.m.who = what; o.m.left = ticks || -1; tell(s, 'plopp', o); return true; }
// Hullet nyser ut den som sitter der
export function sneeze(s, o) { free(s, o); o.st = 1; }
function free(s, o, vx = o.q.side ? -o.q.side * 120 : 0, vy = -330) {
  const p = s.players.find(q => q.ride === o.id); o.m.who = -1; o.m.left = -1;
  if (!p) return;
  p.ride = ''; p.hullT = s.clock + FREE; toss(s, p, vx, vy);
}

export const HULL = {
  base: { side: 0 },
  start: () => ({ who: -1, left: -1 }),
  build(s, o) { if (!o.st) o.st = 1; },
  step(s, o, ps) {
    const m = o.m;
    const p = ps.find(q => q.ride === o.id);
    if (m.who >= 0 && m.who < PUDE && !p) { m.who = -1; o.st = 1; }                       // den gikk
    if (m.who >= PUDE && m.left > 0 && --m.left === 0) { m.who = -1; o.st = 1; tell(s, 'prrt', o, { size: 1 }); }
    if (p) {
      Object.assign(p, { x: o.x + (o.w - p.w) / 2, y: o.y + o.h - p.h, vx: 0, vy: 0, rx: 0, ry: 0, sup: o, ground: true, soft: true, air: 0, face: -o.q.side || p.face });   // sup: den sitter godt, så andre kan hoppe fra hodet
      job(s, p, hus(s)?.m.lid ? LONG : undefined);                                             // under lokket venter man på den siste, og det kan ta tid
      if (hus(s)?.st === 1) p.buf = 0;                                                       // nå holdes pusten
      else if (p.buf > 0 || !awake(s, p)) { sneeze(s, o); tell(s, 'prrt', o, { size: 1 }); }     // hopp: ut. Sover den, nyser hullet
      return;
    }
    const cx = o.x + o.w / 2, cy = o.y + o.h / 2;
    if (m.who === GEESE) {                                                                 // vekk med den. Den blir fornærmet
      const q = up(s, ps).find(a => !a.ride && Math.hypot(a.x + a.w / 2 - cx, a.y + a.h / 2 - cy) < HONK); if (!q) return;
      m.who = -1; m.left = -1; o.st = 1; q.hullT = s.clock + 20; toss(s, q, o.q.side * -190, -300); tell(s, 'gjess', o); return;
    }
    if (o.st !== 1) return;
    const q = up(s, ps).filter(a => !a.ride && !a.held && !((a.hullT || 0) > s.clock) && Math.hypot(a.x + a.w / 2 - cx, a.y + a.h / 2 - cy) < REACH)[0];
    if (!q) return;
    q.ride = o.id; q.toss = false; q.drift = 0; o.st = 2; m.who = q.seat; tell(s, 'plopp', o, { who: q.id });
  },
  clear(s, o, seat) { if (o.m.who === seat) { o.m.who = -1; o.st = 1; } },
  row: o => ({ who: o.m.who }),
};

export const HUS = {
  base: { gates: [], rests: [0], top: 115, wide: 18, up: 1, leak: 1.2, least: 40, wind: null },
  start: () => ({ hx: 0, hy: 0, vx: 0, air: 100, best: 0, bestT: 0, floor: 0, crash: 0, tox: 0, toy: 0, i: 0, wind: 0, hold: 0, hits: 0, again: 0, againI: -1 }),
  late(s, o, ps) {
    const m = o.m, q = o.q, list = holes(s).filter(h => h.q.side), open = side => list.filter(h => h.st === 1 && h.q.side === side).length;
    const l = open(-1), r = open(1), n = l + r;
    m.air = clamp(m.air - n * q.leak * TICK, q.least, 100);
    m.wind = q.wind && m.hy >= q.wind[0] && m.hy < q.wind[1] ? (Math.floor(s.clock / q.wind[3]) % 2 ? -1 : 1) * q.wind[2] : 0;
    if (m.hold) return;
    if (m.crash > 0) {                                                                     // sklir unna veggen
      m.hx += (m.tox - m.hx) / m.crash; m.hy += (m.toy - m.hy) / m.crash; m.crash--;
      return;
    }
    const ax = (list.length ? PUSH * (l - r) / list.length : 0) + m.wind;
    m.vx = clamp((m.vx + ax * TICK) * (1 - DRAG * TICK), -VMAX, VMAX); m.hx += m.vx * TICK;
    if (Math.abs(m.hx) > EDGE) { m.hx = clamp(m.hx, -EDGE, EDGE); m.vx = 0; }
    m.hy = Math.min(q.top, m.hy + q.up * m.air / 100 * TICK);
    for (const h of q.rests) if (m.hy >= h) m.floor = Math.max(m.floor, h);
    if (m.hy > m.best) { m.best = m.hy; m.bestT = s.clock; }
    m.i = q.gates.findIndex(g => m.hy < g.h + THICK); if (m.i < 0) m.i = q.gates.length;
    const g = q.gates[m.i];
    if (g && m.hy > g.h && Math.abs(m.hx - g.x) > (g.w - q.wide) / 2) {
      const way = Math.sign(g.x - m.hx); m.again = m.againI === m.i ? m.again + 1 : 1; m.againI = m.i;
      m.tox = m.hx + way * (m.again < 2 ? 2 : m.again + 1); m.toy = Math.max(m.floor, m.hy - 3); m.crash = CRASH; m.vx = 0; m.hits++;   // går det galt mange ganger ved samme port, dytter fjellet hardere
      tell(s, 'krasj', o, { side: -way });
      for (const e of holes(s)) if (e.q.side === -way && e.m.who >= 0) { const p = ps.find(a => a.ride === e.id); if (!p) continue; free(s, e, way * 430, -520); e.st = 1; tell(s, 'prrt', e, { size: 2 }); }
      for (const p of ps) if (!p.ride && p.sup) toss(s, p, way * -250, -260);
    }
  },
  row: o => ({ hx: R(o.m.hx * 40), hy: R(o.m.hy * 40), air: R(o.m.air / 2) * 2, w: R(o.m.wind * 10), tilt: R(o.m.vx * 4), i: o.m.i }),
};

export const PUTE = {
  base: {}, start: () => ({ t: 0 }),
  late(s, o, ps) {
    if (o.m.t > 0 && --o.m.t === 0) o.st = 0;
    for (const e of s.events) if (e.type === 'land' && e.x > o.x && e.x < o.x + o.w && Math.abs(e.y - o.y) < 6) { const h = hus(s); if (h) h.m.air = Math.min(100, h.m.air + 5); o.st = 2; o.m.t = 20; tell(s, 'pust', o); }
  },
  deck: () => true,
  row: () => ({}),
};
