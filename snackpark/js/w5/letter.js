// Brett 21, «Hotellet letter». Hotellet er en ballong som lekker, og dere styrer den ved å sette rompa i hullene.
// Rommet er 18 x 9 ruter og står stille. Hvor hotellet er på himmelen, er to tall (js/sky/hus.js).
//
//   0-45    fjellet. To korker spretter, og en løs pute viser hva et hull er til: den suges inn, og hotellet svinger
//   45-80   gjessene. Nye hull (på sofaene). En gås setter seg i hullet som skulle vært åpent. Gå borti den, så drar den
//   80-115  stormen. Nye hull igjen (på hyllene), og en vind som skifter
//   115     lokket. Ett hull til hver våken, minst to. Alle tette på én gang: helt stille i to sekunder, og så PRRRT i ti
//
// Mellom etappene får korkene plass igjen, hotellet trekker pusten, og nye hull spretter opp et annet sted. Alle må opp å gå.
// Minnet til brettet ligger i hus.m: b etappen, t tikk i det som skjer nå (show, pause, lokket), show, gi og gt gåsa, full, left, puff dytt fra gjessene
import { T, by, brick, thin, ting, hvile, hus, hull, pute, exit } from './kit.js';
import { openDoor, tell, up, use, plug, toss, hus as house, holes } from '../sky.js';
import { present } from '../folk.js';

const X = 6, Y = 6, F = Y + 8, LOW = ['h0', 'h1'], MID = ['h4', 'h5'], HIGH = ['h2', 'h3'];
const IDS = [...LOW, 'h6', 'h7', ...MID, ...HIGH, 'h8', 'h9'];             // fra det letteste til det vanskeligste
const BEATS = [0, 45, 80, 115], TOP = 115, SILENT = 120, PRRRT = 600, AWAY = 1200;
const EASE = [1500, 2400, 900];
const obj = (s, id) => s.objects.find(o => o.id === id);
// Hullene som styrer i etappe b når n er våkne: alltid i par, så begge sider er like sterke
const pairs = (b, n) => (n >= 7 ? [LOW, MID, HIGH] : n >= 4 ? [[LOW, MID], [MID, HIGH], [LOW, HIGH]][b] : [[LOW], [MID], [HIGH]][b]);

// ---------- den løse puta ----------
// Den ligger på gulvet, og folk dytter den foran seg. Et åpent hull nede ved gulvet suger den til seg, og der sitter den i tre sekunder
function cushion(s, ps, m) {
  const o = obj(s, 'rull'), q = o.m; if (q.vx === undefined) Object.assign(q, { vx: 0, vy: 0, px: o.x, py: o.y, at: '' });
  if (q.at) {
    const h = obj(s, q.at); if (h.m.who === 10 && !h.off) return;                    // sitter i hullet
    const side = h.q.side; q.at = ''; o.off = false; q.px = h.x; q.py = h.y; q.vx = -side * (360 + (s.tick % 7) * 14); q.vy = -430;
  }
  const floor = F * T - o.h, l = (X + 1) * T, r = (X + 17) * T - o.w, lie = q.py >= floor - 1;
  if (lie) {
    q.vx *= 0.9;
    for (const p of ps) if (!p.ride && present(p) && Math.abs(p.y + p.h - F * T) < 30 && Math.abs(p.x + p.w / 2 - q.px - o.w / 2) < 34 && Math.abs(p.vx) > 40) q.vx = Math.sign(p.vx) * Math.max(Math.abs(q.vx), 250);
    if (!m.lid) for (const id of LOW) { const h = obj(s, id), d = h.x + 20 - q.px - o.w / 2; if (h.off || h.st !== 1 || Math.abs(d) > (m.show < 300 ? 5 : 3) * T || m.show < 60 || h.q.side * d < 0) continue; q.vx += Math.sign(d) * 14; if (Math.abs(d) < 24 && plug(s, h, 10, 180)) { q.at = id; o.off = true; q.vx = q.vy = 0; return; } }
  }
  q.vy = Math.min(900, q.vy + 26); q.px += q.vx / 60; q.py = Math.min(floor, q.py + q.vy / 60); if (q.py >= floor && q.vy > 0) q.vy = q.vy > 200 ? -q.vy * 0.4 : 0;
  if (q.px < l || q.px > r) { q.px = Math.max(l, Math.min(r, q.px)); q.vx *= -0.5; }
  o.x = Math.round(q.px); o.y = Math.round(q.py);
}
const hop = (s, ps, vx, vy) => { for (const p of ps) if (!p.ride && present(p)) toss(s, p, vx, vy); };
const close = s => { for (const id of IDS) use(s, obj(s, id), false); };

// ---------- lokket: ett hull til hver våken, minst to ----------
function lid(s, h, n) {
  const m = h.m, all = Math.max(2, n), list = () => IDS.map(id => obj(s, id)).filter(o => !o.off), empty = () => list().filter(o => o.st === 1);
  // Er det blitt færre våkne, lukkes et tomt hull, det vanskeligste først. Er alle opptatt av folk, går en pute
  while (list().length > all) { const o = empty().pop() || list().filter(a => a.m.who === 10).pop(); if (!o) break; use(s, o, false); }
  for (const id of IDS) if (list().length < all && obj(s, id).off) use(s, obj(s, id), true);
  // Etter en stund tar puter over tomme hull, til halvparten er igjen til folk. Er bare én våken, tar en pute det ene med en gang
  const e = m.t - 90, less = Math.min(Math.floor(all / 2), (n === 1 ? 1 : 0) + (e < EASE[0] ? 0 : e < EASE[1] ? 1 : 2 + Math.floor((e - EASE[1]) / EASE[2])));
  if (list().filter(o => o.m.who === 10 && o.m.left < 0).length < less) { const o = empty().pop(); if (o) plug(s, o, 10); }
  const L = list(), k = L.filter(o => o.st === 2).length;
  m.air += (40 + 60 * k / L.length - m.air) * 0.06;                                  // for hvert hull som er tett, eser det litt mer
  return k === L.length;
}

export default {
  id: 'letter', name: 'Hotellet letter', world: 5, hint: 'Sett deg i et hull, så blir det tett!',
  demos: [
    { from: 0, to: 15, keys: [[0, X + 6, F, 'walk'], [90, X + 1.6, F, 'sit'], [240, X + 1.6, F, 'sit'], [260, X + 3, F, 'jump'], [330, X + 9, F, 'walk']] },
    { from: 16, to: 27, keys: [[0, X + 7, F, 'walk'], [50, X + 5.4, F, 'jump'], [85, X + 4, F - 1, 'stand'], [110, X + 3.4, F - 1, 'jump'], [150, X + 1.6, F - 2, 'sit'], [320, X + 1.6, F - 2, 'sit']] },
    { from: 28, to: 39, keys: [[0, X + 6, F, 'walk'], [40, X + 5.2, F, 'jump'], [75, X + 4, F - 1, 'stand'], [100, X + 4, F - 1, 'jump'], [145, X + 3, F - 3, 'walk'], [180, X + 1.6, F - 3.5, 'sit'], [340, X + 1.6, F - 3.5, 'sit']] },
    { from: 40, to: 59, keys: [[0, X + 9, F, 'walk'], [70, X + 5.7, F, 'sit'], [280, X + 5.7, F, 'sit']] },
  ],
  width: 30 * T, height: 21 * T,

  progress(s) { const h = house(s); return s.door.open ? 50 + s.players.filter(p => p.done).length : h.st ? 45 + (h.st > 2 ? 3 : 0) : h.m.lid ? 40 + Math.min(4, Math.floor(4 * h.m.most)) : Math.min(39, Math.floor(h.m.best * 0.35)); },

  late(s, ps) {
    const h = house(s), m = h.m, n = Math.max(1, up(s).length), easy = s.solo || n === 1;
    if (m.b === undefined) Object.assign(m, { b: 0, t: 0, show: 0, gi: -1, gt: 0, full: 0, left: 0, puff: 0, lid: 0, most: 0, end: 0 });
    h.q.least = easy ? 70 : 40; h.q.leak = n >= 7 ? 0.9 : 1.2;
    m.show++; cushion(s, ps, m);

    if (h.st === 3) {                                                                   // på en sky. En siste liten, og så døra
      m.end++; if (m.end === 100) tell(s, 'prrt', h, { size: 1 }); if (m.end === 130) openDoor(s); return;
    }
    if (h.st === 2) {                                                                   // ti sekunder PRRRT: rommet snurrer, og alle sklir fra vegg til vegg
      const u = PRRRT - --m.left; m.hy = TOP + 70 * (1 - (1 - u / PRRRT) ** 1.6);
      // Huset vipper som i tegningen (sin(2,4 u)), og alle sklir ned dit gulvet heller
      if (u % 39 === 12 && m.left > 40) { const d = Math.sin(2.4 * (u + 14) / 60) > 0 ? 1 : -1; for (const p of ps) if (present(p)) toss(s, p, d * (260 + p.seat * 37 % 5 * 45), -200 - p.seat * 53 % 4 * 80); }
      if (m.left <= 0) { h.st = 3; tell(s, 'landet', h); hop(s, ps, 0, -240); }
      return;
    }
    if (h.st === 1) { if (--m.left <= 0) { h.st = 2; m.left = PRRRT; tell(s, 'prrt', h, { langt: 1 }); close(s); } return; }

    if (m.lid) {
      m.t++; if (m.t < 90) return;
      const done = lid(s, h, n), L = holes(s); m.most = Math.max(m.most, L.filter(o => o.st === 2).length / L.length);
      m.full = done ? m.full + 1 : 0; if (m.full >= 10) { h.st = 1; m.left = SILENT; tell(s, 'stille', h); }
      return;
    }
    if (m.puff > 0) {                                                                   // gjessene dytter hotellet forbi
      const g = h.q.gates[m.i]; if (g) { m.hx += (g.x - m.hx) / m.puff; m.hy += (g.h + 2 - m.hy) / m.puff; } if (--m.puff === 0) { m.hold = 0; m.vx = 0; m.best = Math.max(m.best, m.hy); m.bestT = s.clock; } return;
    }
    if (m.pause > 0) {                                                                  // pusten mellom etappene
      m.pause--; m.air = Math.min(100, m.air + 1.2);
      const want = pairs(m.b, n); want.flat().forEach((id, i) => { if (m.pause === 90 - i * 12) { use(s, obj(s, id), true); tell(s, 'prrt', obj(s, id), { size: 1 + i % 2 }); } });
      if (!m.pause) { m.hold = 0; m.bestT = s.clock; } return;
    }
    // Starten: korkene spretter én for én
    if (m.show < 120) { if (m.show === 45) { use(s, obj(s, 'h1'), true); tell(s, 'prrt', obj(s, 'h1'), { size: 2 }); } if (m.show === 85) { use(s, obj(s, 'h0'), true); tell(s, 'prrt', obj(s, 'h0'), { size: 1 }); } return; }

    // Ny etappe, eller lokket
    if (m.hy >= BEATS[m.b + 1]) {
      m.b++; m.hold = 1; m.vx = 0; m.hy = BEATS[m.b]; m.best = Math.max(m.best, m.hy); m.bestT = s.clock; close(s);
      if (m.b < 3) { m.pause = 170; tell(s, 'pust', h); } else { m.lid = 1; m.t = 0; tell(s, 'lokk', h); hop(s, ps, 0, -300); }
      return;
    }
    // Er det kommet flere eller færre, åpnes og lukkes hull parvis, men aldri et noen sitter i
    const want = pairs(m.b, n); for (const pair of [LOW, MID, HIGH]) { const a = pair.map(id => obj(s, id)), on = want.includes(pair); if (on !== !a[0].off && (on || a.every(o => o.st === 1))) for (const o of a) use(s, o, on); }
    // Gåsa: ett gjesp etter hver port setter den seg i et hull som skulle vært åpent
    const g = h.q.gates[m.i];
    if (m.b === 1 && g) {
      if (m.gi !== m.i) { m.gi = m.i; m.gt = 170; }
      if (m.gt > 0 && --m.gt === 80) tell(s, 'gjess', h);
      if (m.gt === 1) { const way = Math.sign(g.x - m.hx), o = holes(s).filter(a => a.q.side === -way && a.st === 1)[0]; if (o) plug(s, o, 11, easy ? 420 : 900); }
    }
    if (g && !m.crash && s.clock - m.bestT > AWAY) { m.puff = 100; m.hold = 1; tell(s, 'gjess', h); }
  },

  build: n => ({
    solids: [brick(X, Y, 18, 1), brick(X, F, 18, 1), brick(X, Y + 1, 1, 7), brick(X + 17, Y + 1, 1, 7), thin(X + 1, F - 3, 3), thin(X + 14, F - 3, 3), thin(X + 6, F - 4.2, 6)],
    objects: [
      hus(X, Y, 18, 9, {
        gates: [[14, -6.5, 27], [23, 6, 27], [32, -6, 27], [40, 6, 27], [54, -5.5, 26], [63, 5.5, 26], [72, -5.5, 26], [88, 5.5, 25.5], [97, -5.5, 25.5], [106, 5, 25.5]].map(([h, x, w]) => ({ h, x: x + by(n, Math.sign(x), 0), w: w + by(n, 3, 0) })),
        rests: [0, 45, 80], top: TOP, up: 0.85, wind: [80, TOP, by(n, 0.4, 0.6), 540],
      }),
      hvile('r0', X + 4, F, 10, { as: 'grunn' }),
      ting('s0', 'sofa', X + 3, F - 1, 2, 1, { solid: 'deck' }), ting('s1', 'sofa', X + 13, F - 1, 2, 1, { solid: 'deck' }),
      pute('puff', X + 8, F, 2),
      hull('h0', X + 1.5, F - 0.5, -1), hull('h1', X + 16.5, F - 0.5, 1),
      hull('h2', X + 1.5, F - 3.5, -1), hull('h3', X + 16.5, F - 3.5, 1), hull('h4', X + 1.5, F - 2, -1), hull('h5', X + 16.5, F - 2, 1),
      hull('h6', X + 5.7, F, 0), hull('h7', X + 12.4, F, 0), hull('h8', X + 7.5, F - 4.2, 0), hull('h9', X + 10.5, F - 4.2, 0),
      ting('rull', 'lospute', X + 5.4, F - 0.8, 1.1, 0.8),
    ],
    door: exit(X + 10.3, F), checkpoints: [],
  }),
};
