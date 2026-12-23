// Brett 25, veien opp i senga til sola: bobla til månen, sparkene under dyna, og foten som er kilen.
//
//   BOBLE   månen sover, og bobla under nesa vokser når noen står på den. Den løfter dem, dirrer, og sprekker: alle på den flyr opp i senga.
//           y + h er gulvet den står på. full, wide: så stor blir den (piksler). st 0 liten, 1 vokser, 2 dirrer, 3 sprakk. Den venter på folk
//           liten: true er en ferdig boble som svever. Hver som lander, får en sprett som bærer til neste, og så sprekker den
//   BULE    sola sparker i søvne. En kul under dyna løper mot dem som løper, og den som ikke hopper, blir kastet bakover.
//           kicks: ved hvor mange prosent av dyna (u) den kommer. to: der den er slutt. st 0 borte, 1 en tå rører på seg ved rullen, 2 løper
//   FOT     fire tær å gå på. Etter noen få kil ler den, og så sparker den: alle på foten flyr over til nattbordet.
//           zone: hvem som blir med. st 0 rolig, 1 ler (varselet), 2 sparker. k: hvor kilen den er, 0-need
import { TICK, tools, hit, xo, root } from '../hotel/verktoy.js';
import { awake, present, tell } from '../folk.js';
import { up, toss, lift } from './flytt.js';

const R = Math.round, cx = o => o.x + o.w / 2;

export const BOBLE = {
  base: { full: 160, wide: 200, grow: 130, hold: 40, rest: 50, vx: 230, vy: 830, liten: false, life: 100 },
  start: () => ({ t: 0, r: 0, on: 0 }),
  deck: o => o.st < 3,
  step(s, o, ps) {
    const m = o.m, q = o.q, d = o.def, mid = d.x + d.w / 2, floor = d.y + d.h; m.t++;
    const size = h => { const u = (h - d.h) / (q.full - d.h), w = R((d.w + (q.wide - d.w) * Math.max(0, u)) / 2) * 2, dy = floor - h - o.y; if (dy && !tools.movePlatform(s, o, 0, dy)) return false; o.w = w; o.x = R(mid - w / 2); o.h = floor - o.y; return true; };
    const load = ps.filter(p => root(p) === o), some = load.some(p => awake(s, p));
    if (q.liten) {                                                                    // hver som lander, får sin egen sprett. Bobla tåler det en stund, og lenger for én som styrer to
      if (o.st === 3) { if (m.t >= q.rest) { o.st = 0; m.t = 0; } return; }
      for (const p of load) if (p.sup === o) { const k = 'l' + p.seat; m[k] = (m[k] || 0) + 1; if (o.st === 0) { o.st = 2; m.t = 0; } if (m[k] >= q.hold) { m[k] = 0; lift(p, q.vy); tell(s, 'spring', o); } }
      for (let i = 0; i < 10; i++) if (m['l' + i] && !load.some(p => p.seat === i && p.sup === o)) m['l' + i] = 0;
      if (o.st === 2 && m.t >= q.life * (s.solo ? 5 : 1)) { o.st = 3; m.t = 0; tell(s, 'poff', o); for (const p of load) lift(p, q.vy); }
      return;
    }
    if (o.st === 0) { m.on = some ? m.on + 1 : 0; if (m.on > 14) { o.st = 1; m.t = 0; m.r = 0; tell(s, 'gjesp', o); } }
    else if (o.st === 1) { m.r += (q.full - d.h) / q.grow; const k = Math.trunc(m.r); m.r -= k; if (k) size(Math.min(q.full, o.h + k)); if (o.h >= q.full) { o.st = 2; m.t = 0; } }
    else if (o.st === 2) {
      if (m.t < q.hold) return;
      const old = { x: o.x, y: o.y, w: o.w, h: o.h };
      for (const p of ps) if (present(p) && !p.ride && !p.carry) {
        if (load.includes(p)) toss(s, p, q.vx + (cx(p) < mid ? 26 : -26), -(q.vy + (p.seat % 3) * 14));
        else if (hit(p, old)) toss(s, p, Math.sign(cx(p) - mid || 1) * 170, -430);                      // sto inni: en våt overraskelse
      }
      tell(s, 'poff', o); tell(s, 'spring', o); o.st = 3; m.t = 0; o.x = d.x; o.y = d.y; o.w = d.w; o.h = d.h;
    } else if (m.t >= q.rest) { o.st = 0; m.t = m.on = 0; }
  },
  row: () => ({}),
};

const WARN = 45;
export const BULE = {
  base: { dyne: 'dyne', kicks: [], to: 0, speed: 235, i: 0, vx: -270, vy: 560 },
  start: () => ({ n: 0, t: 0, r: 0 }),
  step(s, o, ps) {
    const m = o.m, q = o.q, d = s.objects.find(a => a.id === q.dyne); if (!d) return; m.t++;
    if (d.st === 3) { o.st = 0; return; }
    if (o.st === 0) { if (m.n < q.kicks.length && d.m.run && d.m.u >= q.kicks[m.n]) { m.n++; o.st = 1; m.t = 0; m.r = 0; o.x = o.def.x; tell(s, 'pust', o); } return; }
    if (o.st === 1) { if (m.t >= WARN) { o.st = 2; m.t = 0; } return; }
    m.r += q.speed * TICK; const k = Math.trunc(m.r); m.r -= k; o.x -= k;
    if (o.x <= q.to) { o.st = 0; o.x = o.def.x; return; }
    for (const p of ps) if (awake(s, p) && !p.toss && !(p.flat > 0) && xo(p, o) > 8 && p.y + p.h > o.y + 8 && p.y < o.y + o.h) { toss(s, p, q.vx, -q.vy); tell(s, 'fnis', p, { who: p.id }); }
  },
  row: () => ({}),
};

const GIGGLE = 55, KICK = 16;
export const FOT = {
  base: { need: 3, vx: 420, vy: 900, zone: null, after: 'dyne' },
  start: () => ({ t: 0, k: 0, on: 0 }),
  build(s, o) { const w = o.w / 4; o.steps = [0, 1, 2, 3].map(i => ({ x: R(o.x + i * w), y: o.y + [36, 28, 20, 0][i], w: R(w), h: 10 })); },
  decks: o => o.steps,
  step(s, o, ps) {
    const m = o.m, q = o.q, all = up(s, ps); m.t++;
    if (o.st === 2) { if (m.t >= KICK) { o.st = 0; m.t = 0; m.k = 0; } return; }
    let on = 0; for (const p of all) if (o.steps.includes(p.sup)) { on |= 1 << p.seat; if (!(m.on >> p.seat & 1)) { m.k++; if (o.st === 0) tell(s, 'fnis', p, { who: p.id }); } }
    if (on && m.t % 40 === 0) m.k += 0.5;                                              // å stå der kiler litt, det også
    m.on = on;
    if (o.st === 0) { if (m.k >= q.need && on) { o.st = 1; m.t = 0; tell(s, 'gjesp', o); } return; }
    if (m.t < GIGGLE) return;
    o.st = 2; m.t = 0; tell(s, 'spring', o);
    // De bakerste på foten flyr litt lenger, så alle havner på bordet
    for (const p of ps) if (present(p) && !p.carry && !p.ride && hit(p, q.zone)) toss(s, p, q.vx + Math.max(0, R((o.x + o.w - cx(p)) * 0.55)), -(q.vy + (p.seat % 4) * 12));
  },
  clear(s, o, seat) { o.m.on &= ~(1 << seat); },
  row: o => ({ k: Math.min(o.q.need, Math.floor(o.m.k)) }),
};
