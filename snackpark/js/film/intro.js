// Film 1: stjerna blir borte. Det første alle ser sammen.
//
// Huset sover (det puster). Snacksene våkner, viser hvor stjerna skal, og går av gårde. Døra i veggen ser den gli forbi,
// lister seg etter og sluker den. Så snur de seg, og da er den bare en helt vanlig dør, midt på gulvet.
import { RD, TE, IN, WH, TAU, ease, ramp, span, key, hop, squash, clamp, mix, hash, star, snow, zzz, sweat, title, iris, bang, puff, speed, tune, fade, glow, poly, put, faded, line, TOPP } from './kit.js';
import { stua, natt, moon, cushion, STUA } from './steder.js';
import { HUS, hus, gloom, shade, gluggen, mark, plan, gust, ball, spray, lue } from './hus.js';

const S = STUA, B = S.bord, GULV = S.gulv + 42;
// INN: gjennom vinduet. VEKK: den første åpner et øye. PLAN: stjerna skal opp dit. GAA: ned fra bordet. TYV: døra får bein. SLUK: smekk.
// SAVN: hvor ble den av? SNU: alle snur seg. ROP: da er det gjort. UT: jakten. TITTEL
const INN = 3.4, VEKK = 4.05, PLAN = 5.6, GAA = 8.1, TYV = 10.5, SLUK = 11.75, SAVN = 12.4, SNU = 13.9, ROP = 16.3, UT = 18.95, TITTEL = 20.7, SLUTT = 25.8;

export default {
  id: 'intro', name: 'Stjerna blir borte', seconds: SLUTT, raw: true,
  lines: [
    { from: 0.4, to: 3.35, text: 'Julaften. Hele huset sover.' },
    { from: PLAN, to: GAA, by: 'forste', text: 'Stjerna skal på toppen av treet!' },
    { from: ROP, to: 18.85, by: 'siste', lift: 192, text: 'Døra tok stjerna!' },
  ],
  sounds: [
    ...tune(0.3, 0.4, [[79, 1.5], [81, 0.5], [79, 1], [76, 3]], 'dase', 0.8), [0.5, 'snork'], [2.1, 'snork'], // «Glade jul» (1818)
    [VEKK - 0.25, 'glitter'], ...[0, 1, 2, 3].map((i) => [VEKK + 0.36 + i * 0.1, 'plopp', { hoy: 0.9 + i * 0.14 }]), [5, 'tass'], [5.05, 'plopp', { hoy: 1.7 }],
    [PLAN + 0.1, 'svusj', { hoy: 1.4 }], ...tune(PLAN + 0.5, 0.09, [[72, 1], [74, 1], [76, 1], [79, 1], [81, 1], [84, 1], [88, 4]], 'dase', 0.7),
    ...tune(GAA + 0.1, 0.24, [[48, 1], [55, 1], [48, 1], [55, 1], [50, 1], [57, 1], [50, 1], [57, 1], [48, 1], [55, 1]], 'plukk'), [8.75, 'knirk'],
    [TYV, 'plopp', { hoy: 0.6 }], [TYV + 0.14, 'plopp', { hoy: 0.7 }], [10.85, 'tass'], [11.05, 'tass'], [11.25, 'tass'], [11.4, 'svusj'], [SLUK, 'smekk'], [SLUK + 0.25, 'gulp', { hoy: 0.7 }],
    [SAVN + 0.3, 'plopp', { hoy: 1.3 }], [12.9, 'tass'], [13.25, 'tass'], [SNU - 0.2, 'knirk'], [SNU + 0.05, 'dunk'], [15, 'plopp', { hoy: 1.8 }], [15.95, 'plopp', { hoy: 1.2 }],
    [ROP + 0.1, 'spill', { type: 'button' }], ...[0, 1, 2, 3, 4, 5].map((i) => [16.7 + i * 0.07, 'tass', { hoy: 1.3 }]), [17.05, 'svusj', { d: 0.5 }], ...[0, 1, 2, 3, 4].map((i) => [17.45 + i * 0.16, 'svusj', { hoy: 1.3, d: 0.2 }]), [18.5, 'plopp', { hoy: 1.6 }],
    [UT + 0.05, 'svusj', { d: 0.5 }], ...tune(UT + 0.1, 0.11, [[60, 1], [67, 1], [60, 1], [67, 1], [62, 1], [69, 1], [62, 1], [69, 1], [64, 1], [71, 1], [64, 1], [71, 1], [65, 1], [72, 1]], 'plukk', 1.2),
    ...tune(TITTEL + 0.1, 0.175, [[76, 2], [76, 2], [76, 4], [76, 2], [76, 2], [76, 4]], 'dase', 1.1), // «Jingle Bells» (1857)
    [23.05, 'dunk'], [23.3, 'svusj', { d: 0.7 }], [24.75, 'plopp', { hoy: 1.5 }],
  ],
  draw(k) {
    const { t } = k;
    t < INN ? sleeping(k) : t < UT ? inside(k) : t < TITTEL ? chase(k) : logo(k);
    fade(k, 1 - ramp(t, 0, 0.6, ease.jevn));
  },
};

// ---------------------------------------------------------------- huset sover

const breath = (t) => 0.5 - 0.5 * Math.cos(t * 3.9);
function sleeping(k) {
  const { t, c } = k, hx = 40, [wx, wy] = [hx + HUS.vindu[0], 150 + HUS.vindu[1]];
  const q = ramp(t, 2.35, INN, ease.inn), z = mix(1.02 + t * 0.03, 7, q); k.cam(mix(20, wx, ramp(t, 2.15, 3.2)), mix(-34, wy, ramp(t, 2.15, 3.2)), z);
  natt(k, { base: 150 }); shade(c, hx, 154, 230, 0.16); hus(k, hx, 150, { pust: breath(t) }); snow(k);
  zzz(c, hx + 124, 150 - 330 - breath(t) * 10, t, 34);
  fade(k, 0.9 * ramp(t, INN - 0.22, INN), k.calm ? '#4A3A5E' : '#F2B45E');
}

// ---------------------------------------------------------------- stua

const small = (k) => (k.n <= 3 ? 94 : k.n <= 6 ? 78 : 62);
// Plassene rundt puta: halvparten på hver side, og er det mange, sitter noen bak de andre. [x fra midten, y opp]
function seat(k, i) {
  const { n } = k, a = Math.ceil(n / 2), right = i >= a, m = right ? n - a : a, low = Math.min(3, m), s = small(k), at = right ? m - 1 - (i - a) : i; // at: 0 er ytterst
  const step = Math.min(s * 0.84, 84 / Math.max(1, low - 1)), x = at < low ? 42 + s * 0.46 + (low - 1 - at) * step : 42 + s * 0.46 + (at - low + 0.5) * step;
  return [(right ? 1 : -1) * (n === 1 ? 74 : x), at < low ? 0 : -s * 0.5];
}
const tail = (t) => key(t, [[GAA, -205], [10, 76, ease.jevn], [11.7, 172, ease.jevn], [SAVN, 184, ease.ut]]); // den siste i rekka. Det er den som bærer stjerna på hodet
const place = (k, i) => (k.n - 1 - i) * Math.min(small(k) * 0.96, 262 / Math.max(1, k.n - 1)); // nummer 0 går først, lengst til høyre

function inHole(c, paint) { // det som er på den andre siden av hullet i veggen
  const u = S.dorH / 80; c.save(); c.beginPath(); c.roundRect(S.dor - 34 * u, S.vegg - 82 * u, 68 * u, 82 * u, [28 * u, 28 * u, 2, 2]); c.clip(); paint(); c.restore();
}

function inside(k) {
  const { t, c, n } = k, s = small(k), last = n - 1;
  k.shake(SLUK, 0.3, 5); k.shake(ROP + 0.05, 0.4, 7);
  k.cam(...key(t, [[INN, [B.x, 4, 2.1]], [PLAN - 0.35, [B.x, 6, 1.75]], [PLAN + 0.55, [0, -34, 1.02]], [GAA, [0, -26, 1.03]], [9.7, [20, 26, 1.2]], [TYV, [90, 30, 1.24]], [SLUK - 0.1, [110, 34, 1.36]], [SAVN, [120, 26, 1.24]], [SNU - 0.15, [80, 14, 1.08]], [SNU + 0.05, [76, 26, 1.16], ease.ut], [15.6, [48, 34, 1.27]], [ROP, [48, 34, 1.27]], [ROP + 0.25, [60, 6, 1.04], ease.sprett], [17.1, [60, 6, 1.06]], [17.7, [110, 10, 1.16]], [18.35, [122, 18, 1.3]]]));
  stua(k, { hull: t > TYV + 0.25 });
  poly(c, 'rgba(170,190,255,.10)', 0, -330, -190, -110, -190, 60, 300, -250, 300); // månelys inn av vinduet
  if (t < PLAN + 0.3 || t > GAA - 0.4) cushion(k, B.x, B.y - 1);

  // ---- hvor døra er
  const out = ramp(t, TYV + 0.28, TYV + 0.62, ease.ut), creep = ramp(t, SAVN + 0.05, SNU, ease.jevn), dash = ramp(t, 17, 17.45, ease.inn), gone = ramp(t, 17.45, 17.95, ease.jevn);
  const catchX = 42, dx = key(t, [[TYV + 0.3, S.dor - 14 * out], [SLUK - 0.42, catchX, ease.jevn]]) + creep * (-112 - catchX) + dash * (S.dor + 112), dy = S.vegg + out * 72 - dash * 72;
  const frozen = ramp(t, SNU, SNU + 0.09) * (1 - ramp(t, ROP, ROP + 0.12)), wakeUp = ramp(t, 9.45, 9.75);
  const theDoor = () => {
    const legs = t < TYV ? 0 : ramp(t, TYV, TYV + 0.3, ease.sprett) * (1 - frozen), wind = span(t, ROP + 0.35, 17.05, 0.12), leap = hop(t, ROP + 0.02, ROP + 0.36);
    const open = ramp(t, SLUK - 0.42, SLUK - 0.26, ease.ut) * (1 - ramp(t, SLUK - 0.07, SLUK, ease.inn)), full = t > SLUK - 0.12;
    const sq = 1 - 0.1 * span(t, TYV - 0.25, TYV + 0.05, 0.12) + 0.1 * span(t, TYV + 0.05, TYV + 0.35, 0.12) - 0.1 * span(t, SLUK - 0.62, SLUK - 0.4, 0.1) + 0.12 * span(t, SLUK - 0.42, SLUK - 0.02, 0.1) - 0.16 * span(t, SLUK, SLUK + 0.24, 0.08) + 0.06 * span(t, SLUK + 0.2, SLUK + 0.42, 0.1) - 0.13 * span(t, SNU + 0.02, SNU + 0.22, 0.07) + 0.05 * span(t, SNU + 0.2, SNU + 0.36, 0.08) + 0.14 * leap - 0.12 * span(t, ROP + 0.34, ROP + 0.5, 0.08);
    const face = t < TYV ? wakeUp : Math.max(1 - frozen, 0), follow = clamp((tail(t) - S.dor) / 150, -1, 1);
    const look = t < TYV ? [follow, 0.75] : t < SLUK - 0.5 ? [0.9, 0.5] : t < SAVN ? [0, 0.1] : t < SNU ? [t > 13.1 && t < 13.5 ? 0.95 : -0.8, 0.1] : t < 16.95 ? [1, 0] : [0.7, -0.2];
    if (gone < 1) (gone > 0 ? (f) => inHole(c, f) : (f) => f())(() => {
      if (gone <= 0 && t > TYV + 0.3) shade(c, dx, dy + 3, 66 * (1 - leap * 0.4));
      k.door(dx + gone * 74, dy - leap * 46 - gone * 26, { size: S.dorH * (1 - 0.06 * dash - 0.55 * gone), mood: t < TYV ? 'sur' : t < SLUK ? ['sur', 'lur', ramp(t, TYV + 0.3, TYV + 0.7)] : t < ROP ? 'lur' : 'redd', face, legs, look, open, star: full ? 1 : null, squash: sq,
        gait: t > ROP + 0.35 ? 'lop' : (t > TYV + 0.3 && t < SLUK - 0.35) || (creep > 0 && t < SNU) ? 'tass' : 'sta', way: t > SAVN && t < SNU ? -1 : 1, ph: t > TYV && t < SAVN ? t * 13 : undefined, tilt: -0.1 * wind + 0.12 * dash, cap: 1.1 * leap + 0.35 * span(t, SLUK, SLUK + 0.3, 0.1) + 0.3 * span(t, SNU + 0.03, SNU + 0.26, 0.1) });
    });
    if (t < TYV) gluggen(c, dx, dy, S.dorH, span(t, 8.72, 9.42, 0.12), clamp((tail(t) + 60 - S.dor) / 120, -1, 1));
    const peek = span(t, 14.95, 16.02, 0.14); gluggen(c, dx, dy, S.dorH, peek * (1 - span(t, 15.4, 15.52, 0.05)), key(t, [[14.95, 0], [15.2, 0.95], [15.45, 0.95], [15.55, -0.9], [15.75, -0.9], [15.85, 0.95]]));
    if (t > 15.3 && t < ROP) sweat(c, dx, dy - S.dorH * 1.02, t, 62, 2);
    if (wind > 0) for (let i = 0; i < 3; i++) puff(c, dx - 30 - i * 16, dy, (t * 3 + i / 3) % 1, 26, '#B9A9C9');
    if (dash > 0 && gone < 0.4) speed(c, dx - 60, dy, t, 1, 130);
    bang(c, dx, dy - S.dorH * 0.6, 104, (t - ROP) / 0.45);
  };

  // ---- hvem som går når ut av hullet: den nærmeste først, og den siste alene til slutt
  const leaves = (i) => (i === last ? 18.35 : 17.3 + (last - 1 - i) * Math.min(0.13, 0.75 / n));
  const away = (i) => { // de som er på vei bort på den andre siden
    const e = leaves(i) + 0.36, q = ramp(t, e, e + 0.36, ease.jevn); if (q <= 0 || q >= 1) return;
    k.snack(i, S.dor + q * 74, S.vegg + 4 - hop(q, 0, 0.6) * 12 - q * 18, { size: s * (0.86 - 0.4 * q), moving: true, face: 1, mien: 'rop', anchor: false });
  };
  if (t > 17.4) inHole(c, () => { for (let i = 0; i < n; i++) away(i); });

  // ---- stjerna. Den spretter fra puta og opp på hodet til den siste i rekka
  const [endX] = seat(k, last), holdX = B.x + Math.max(endX * 0.96, 138);
  const lift = ramp(t, PLAN, PLAN + 0.45, ease.sprett), stepDown = ramp(t, GAA - 0.35, GAA + 0.2), beat = t > GAA + 0.2 && t < SAVN ? Math.abs(Math.sin((t - GAA) * 6.5)) : 0;
  const carryY = mix(B.y, GULV, ramp(t, GAA - 0.35, GAA + 0.2, ease.inn)) - s * 1.3 - 14, starX = mix(mix(B.x, holdX, ramp(t, PLAN, PLAN + 0.45)), tail(Math.max(t, GAA)), stepDown), low = B.y - 40 + Math.sin(t * 2.2) * 1.5;
  const suck = ramp(t, SLUK - 0.36, SLUK - 0.08, ease.inn), hasStar = t < SLUK - 0.08, sx = mix(starX, dx + 8, suck), sy = mix(mix(low, carryY, lift) - hop(t, PLAN, PLAN + 0.45) * 26 - hop(t, GAA - 0.35, GAA + 0.2) * 60 - beat * 9, dy - 86, suck);
  const drawStar = () => { if (hasStar) star(c, sx, sy, 25 * (1 - suck * 0.35) * (1 + 0.12 * span(t, VEKK - 0.3, VEKK + 0.3, 0.2)), t, { lit: 0.85 + 0.5 * span(t, VEKK - 0.35, VEKK + 0.35, 0.25) + 0.25 * lift, rot: suck * 5 + Math.sin(t * 6.5) * 0.12 * (beat ? 1 : 0.4), calm: k.calm }); };

  // ---- snacksene
  const lastX = tail(t), seats = Array.from({ length: n }, (_, i) => seat(k, i)), onTable = t < GAA + 0.3;
  const one = (i) => {
    const [tx, ty] = seats[i], up = n > 1 && i === last ? 5.08 : VEKK + 0.36 + i * Math.min(0.1, 0.5 / n), lean = tx > 0 ? -1 : 1, tight = ramp(t, PLAN - 0.15, PLAN + 0.3) * 20;
    const a = GAA - 0.35 + i * 0.03, down = ramp(t, a, a + 0.45), fx = tail(Math.max(GAA, t)) + place(k, i), fy = GULV + (n > 6 && (last - i) % 2 ? -17 : 0);
    let x = mix(B.x + (i === last ? mix(tx, holdX - B.x, ramp(t, PLAN - 0.05, PLAN + 0.38)) : tx + lean * tight), fx, down), y = mix(B.y - 1 + ty, fy, ramp(t, a, a + 0.45, ease.inn)) - hop(t, a, a + 0.45) * 46;
    const o = { size: s, face: 0 };
    if (t < up) { // sover, og den første gløtter
      const peep = i === 0 && t > VEKK; o.mien = peep ? 'gloett' : 'sov'; if (peep) o.look = [t > VEKK + 0.2 ? 0.5 : 0, 0]; o.rot = lean * (0.1 + 0.02 * Math.sin(t * 2.2 + i)); o.squash = 1 + 0.035 * Math.sin(t * 2.6 + i * 0.7);
      if (i === last && t > 4.75) { o.rot += -0.28 * span(t, 4.95, 5.12, 0.05); o.squash = 1; } // får en dult
    } else if (t < GAA - 0.35) {
      const j = hop(t, up, up + 0.42) * (i === last && n > 1 ? 44 : 26); y -= j; o.air = j > 3; o.squash = squash(t, up, up + 0.42);
      o.mien = t < up + 0.5 && i === last && n > 1 ? 'gisp' : t > PLAN + 0.2 && t < PLAN + 0.9 ? 'jubel' : 'glad';
      if (n > 1 && i !== last && t > up + 0.42 && t < PLAN - 0.1) { o.look = [1, t < 4.9 && ty ? 0.6 : 0.2]; if (i === last - 1) { const push = span(t, 4.88, 5.12, 0.1); x += push * (tx > 0 ? 15 : 26); o.rot = push * 0.2; } } // alle ser på den som ikke våkner
      if (t > PLAN + 0.1) { o.look = i === last ? [t < PLAN + 0.9 ? 0 : 0.6, -1] : t < PLAN + 0.55 ? [0.9, -0.5] : [0.95, -0.85]; const h = hop(t, PLAN + i * 0.02, PLAN + 0.36 + i * 0.02); y -= h * (n === 1 ? 60 : 20); o.squash = squash(t, PLAN + i * 0.02, PLAN + 0.36 + i * 0.02); }
    } else if (t < SNU) {
      o.moving = t > a + 0.45 && t < SAVN - 0.1; o.face = 1; o.air = down > 0.05 && down < 0.95; o.squash = down < 1 ? 1 + 0.1 * hop(down, 0, 1) : 1 - 0.14 * span(t, SAVN - 0.14, SAVN + 0.1, 0.08);
      o.mien = 'glad'; if (o.moving) y -= Math.abs(Math.sin((t - GAA) * 6.5)) * 7; if (t < SAVN) o.look = [0.6, -0.2];
      const miss = SAVN + 0.18 + (i === last && n > 1 ? 0.3 : (i % 3) * 0.05);
      if (t > miss) { o.face = 0; o.mien = 'mmm'; o.look = [0, -1]; if (t > miss + 0.62) { const turn = (i % 2 ? 1 : -1) * (t > miss + 0.92 ? -1 : 1); o.face = turn; o.look = [turn * 0.8, 0]; } }
    } else if (t < ROP) {
      const j = hop(t, SNU + i * 0.012, SNU + 0.24 + i * 0.012); y -= j * 20; o.squash = squash(t, SNU, SNU + 0.24); o.face = -1;
      const see = 14.45 + (last - i) * 0.03; // på døra, på hullet i veggen, og på døra igjen
      o.mien = t < SNU + 0.5 ? 'gisp' : t < 15.6 + (last - i) * 0.05 ? 'mmm' : 'sur'; o.look = t > see && t < see + 0.5 ? [-0.35, -1] : [-0.95, 0.05]; o.rot = t > 15.6 ? -0.1 * ramp(t, 15.6, 16) : 0;
    } else {
      const e = leaves(i), wait = i === last && n > 1, go = ramp(t, e, e + 0.36, ease.inn); if (go >= 1) return;
      const anger = 1 - ramp(t, 17.1, 17.3); y -= Math.abs(Math.sin((t - ROP) * 9 - i * 0.35)) * 22 * anger; o.mien = 'rop'; o.face = -1; o.air = anger > 0.3;
      if (wait && t > 17.45) { o.air = false; o.mien = t < 17.95 ? 'stirr' : 'gisp'; o.face = t < 17.7 ? -1 : 0; o.look = t < 17.7 ? [-1, 0] : [0, 0]; if (t > 17.95) { y -= hop(t, 17.95, 18.2) * 26; o.squash = squash(t, 17.95, 18.2); } }
      if (t > e) { o.moving = true; o.air = false; o.mien = 'rop'; }
      x = mix(x, S.dor, go); y = mix(y, S.vegg + 4, go) - hop(go, 0.35, 1) * 14; o.size = s * (1 - 0.14 * go);
    }
    shade(c, x, onTable && down < 0.2 ? B.y + 1 : fy + 2, s * 0.36, onTable && down < 0.2 ? 0 : 0.26);
    k.snack(i, x, y, { ...o, anchor: t < ROP });
    if (t < up && (n < 3 || i % 3 === 0)) zzz(c, x + lean * 8, y - s * 1.15, t + i * 0.83, 13);
  };

  const behind = t < TYV + 0.25; if (behind) theDoor();
  const pale = [...seats.keys()].filter((i) => seats[i][1] < 0), front = [...seats.keys()].filter((i) => !(seats[i][1] < 0));
  if (!behind) theDoor();
  if (onTable) { pale.forEach(one); front.forEach(one); } else for (let i = 0; i < n; i++) one(i);
  drawStar();
  gust(c, 0, 0, dx + 8, dy - 86, ramp(t, SLUK - 0.42, SLUK - 0.06, ease.jevn));
  bang(c, dx, dy - S.dorH * 0.62, 100, (t - SLUK) / 0.4);
  if (t > ROP) k.mark(last, mix(lastX, S.dor, ramp(t, leaves(last), leaves(last) + 0.36, ease.inn)), GULV - s * 1.2);

  // ---- lyset: der stjerna er, er det lyst
  const lx = hasStar ? sx : dx, ly = hasStar ? sy : dy - 40, far = key(t, [[INN, 260], [PLAN, 300], [PLAN + 0.6, 560], [GAA, 460], [SLUK - 0.1, 400], [SLUK + 0.05, 330], [SNU, 520], [ROP, 560], [ROP + 0.3, 700]]);
  const dark = key(t, [[INN, 0.62], [PLAN, 0.55], [PLAN + 0.6, 0.42], [SLUK - 0.1, 0.5], [SLUK + 0.1, 0.62], [SNU, 0.42], [ROP, 0.36], [ROP + 0.25, 0.25]]);
  if (hasStar) glow(c, lx, ly, 190, '255,206,110', 0.22); gloom(k, gone > 0 ? S.dor : lx, ly, far, dark);
  if (t > PLAN && t < GAA) { if (n === 1) k.mark(0, sx - 112, sy - 36); else k.mark(0, B.x + seats[0][0] + 14, B.y - s * (n > 6 ? 1.62 : 1.2)); }
  if (t > PLAN && t < GAA) plan(c, [sx + 34, sy - 16], [S.tre, S.gulv + 14 + TOPP(S.treH) - 6], 27, t, ramp(t, PLAN + 0.42, PLAN + 1.15, ease.jevn), 1 - ramp(t, GAA - 0.35, GAA - 0.05));
  if (t > SAVN && t < SNU) for (const i of new Set([0, n >> 1, last])) mark(c, tail(t) + place(k, i) + 4, GULV - s * 1.5, '?', t - SAVN - 0.35 - (i === last && n > 1 ? 0.3 : 0), s * 0.5);
  if (t < INN + 0.45) fade(k, 1 - ramp(t, INN, INN + 0.45), k.calm ? '#4A3A5E' : '#F2B45E');
}

// ---------------------------------------------------------------- jakten: ut av huset, ut i snøen

function chase(k) {
  const { t, c, n } = k, u = t - UT, last = n - 1, s = k.size, G = 158;
  const shift = Math.max(0, u - 0.35) ** 1.25 * 620, hx = -190 - shift; k.cam(0, -18 + Math.sin(t * 9) * (k.calm ? 0 : 2), 1.02);
  natt(k, { base: 128, shift });
  hus(k, hx, 128, { dor: 'borte', pust: 0.4, vaken: span(u, 0.25, 1.3, 0.14), look: 1 }); mark(c, hx + 124, 128 - 350, '!', u - 0.2, 46);
  const exit = [hx + HUS.dor[0], 130], from = (q, x, y) => [mix(exit[0], x, q), mix(exit[1], y, q)];
  const run = (i, e, X, Y) => { // én snack ut av hullet, i et sprett, og så inn i flokken
    const q = ramp(u, e, e + 0.42, ease.ut); if (q <= 0) return; const [x, y] = from(q, X, Y), up = Math.abs(Math.sin(t * 8.5 + i * 1.3)) * 13 * q + hop(q, 0, 1) * 34;
    shade(c, x, y + 2, s * 0.4 * (1 - up / 90), 0.2); k.snack(i, x, y - up, { size: s * mix(0.55, 1, q), moving: true, face: 1, mien: 'rop', rot: Math.sin(t * 8.5 + i * 1.3 + 0.8) * 0.09, anchor: false });
    if (q >= 1) spray(c, x - s * 0.25, y + 2, (t * 2.6 + i * 0.37) % 1, 24);
  };
  const w = n > 6 ? 0.52 : 0.84, xs = Array.from({ length: n }, (_, i) => (n === 1 ? -40 : 40 - i * s * w - (i === last ? 34 : 0)));
  const order = [...xs.keys()].sort((a, b) => (a % 2) - (b % 2) || b - a);
  for (const i of order.filter((q) => q % 2 === 0)) run(i, 0.32 + i * 0.06 + (i === last && n > 1 ? 0.2 : 0), xs[i], G - 2);
  const q = ramp(u, 0, 0.42, ease.ut), [dx, dy] = from(q, 262 + ease.inn(clamp(u / 1.75)) * 60, G + 6), leap = hop(u, 0, 0.42) * 40 + Math.max(0, Math.sin(t * 5.2)) * 12 * q;
  shade(c, dx, dy + 2, 60 * mix(0.6, 1, q), 0.22); if (q >= 1) speed(c, dx - 66, dy, t, 1, 130);
  k.door(dx, dy - leap, { size: mix(100, 160, q), mood: 'redd', look: [-1, 0.1], gait: 'lop', star: 1, cap: 0.25 + 0.25 * Math.sin(t * 10.4), squash: 1 + 0.05 * Math.sin(t * 10.4) }); if (q >= 1) for (const z of [0, 0.5]) spray(c, dx - 30, dy + 4, (t * 2.4 + z) % 1, 40);
  for (const i of order.filter((z) => z % 2)) run(i, 0.32 + i * 0.06 + (i === last && n > 1 ? 0.2 : 0), xs[i], G + 20);
  snow(k, { wind: -260 });
}

// ---------------------------------------------------------------- tittelen

function logo(k) {
  const { t, c, n } = k, u = t - TITTEL, last = n - 1, s = k.size * 0.86, G = 172, lost = 44; // lost: der lua faller av
  k.shake(23.05, 0.5, 7); k.cam(...key(t, [[TITTEL, [0, 0, 1]], [24.7, [0, 0, 1.02]], [25.3, [14, 34, 1.2]]])); natt(k, { shift: 1500, maane: false }); moon(k, 0, -96, 150); snow(k);
  title(c, 0, -104, [['Snack', RD], ['Park', TE]], t, { from: TITTEL + 0.05, size: 124 });
  // første gang: døra, flokken, og den siste som mister lua
  const dx = -640 + (u - 0.15) * 760, doorTo = (x, way) => { shade(c, x, G + 8, 52, 0.2); speed(c, x - way * 54, G, t, way, 110); k.door(x, G + 6 - Math.max(0, Math.sin(t * 9)) * 14, { size: 132, mood: 'redd', look: [-way, 0], gait: 'lop', way, star: 1, anchor: false, cap: 0.2 + 0.2 * Math.sin(t * 18) }); };
  const gap = n > 1 ? Math.min(s * 0.8, 260 / (n - 1)) : 0, x0 = dx - 200;
  const runner = (i, x, way, o = {}) => { const up = Math.abs(Math.sin(t * 9 + i * 1.3)) * 12; shade(c, x, G + (i % 2) * 18 + 2, s * 0.38, 0.2); k.snack(i, x, G + (i % 2) * 18 - up, { size: s, moving: true, face: way, mien: 'rop', rot: Math.sin(t * 9 + i * 1.3) * 0.08, anchor: false, ...o }); spray(c, x - way * s * 0.3, G + (i % 2) * 18 + 2, (t * 2.6 + i * 0.37) % 1, 24, -way); };
  const lastX = x0 - gap * last - (n > 1 ? 80 : 0), drop = TITTEL + 0.15 + (lost + 640 + 200 + gap * last + (n > 1 ? 80 : 0)) / 760; // når lua går av
  if (dx < k.view.r + 100) doorTo(dx, 1);
  for (let i = 0; i < n; i++) { const x = i === last ? lastX : x0 - gap * i; if (x < k.view.r + 60 && x > k.view.l - 60) runner(i, x, 1, i === last && t > drop ? { hat: false } : {}); }
  // et brak utenfor bildet, og så kommer de tilbake
  puff(c, k.view.r - 20, 116, (t - 23.05) / 0.6, 96); puff(c, k.view.r + 10, 60, (t - 23.12) / 0.7, 80); const v = t - 23.35, bx = 760 - v * 900, r = 84;
  if (v > 0 && bx > -800) { doorTo(560 - v * 900, -1); shade(c, bx, G + 14, 92, 0.24); ball(c, bx, G + 14 - r - Math.abs(Math.sin(v * 7)) * 10, r, -v * 900 / r, n - 1, (i, x, y, a) => k.snack(i, x, y, { size: Math.min(58, s), rot: a, mien: i % 2 ? 'gisp' : 'knip', face: 0, anchor: false })); for (let i = 0; i < 3; i++) spray(c, bx + 40 + i * 22, G + 16, (t * 2.3 + i / 3) % 1, 46, 1); }
  // lua. Den siste kommer tilbake etter den
  const back = 24.1, on = 24.78, fall = clamp((t - drop) / 0.55), hatY = G + 16, hx = lost - 14 * ease.ut(fall);
  if (t > drop && t < on) put(c, hx, mix(G - s * 0.8, hatY, ease.hopp(fall)) - hop(fall, 0, 0.7) * 34, () => lue(c, 0, 0, s), (1 - fall) * -2.4 + Math.sin(t * 40) * 0.12 * span(t, 23.35, 24, 0.2));
  if (t > back) {
    const q = ramp(t, back, on - 0.24, ease.ut), x = mix(620, hx + 2, q), j = hop(t, on - 0.1, on + 0.2) * 24, run = q < 0.97; shade(c, x, G + 20, s * 0.4, 0.2);
    k.snack(last, x, G + 18 - j - (run ? Math.abs(Math.sin(t * 9)) * 10 : 0), { size: s, moving: run, face: run ? -1 : 0, hat: t >= on, mien: t < on - 0.2 ? 'gisp' : t < on + 0.2 ? 'jubel' : 'glad', squash: squash(t, on - 0.1, on + 0.2), look: t > on - 0.25 && t < on - 0.08 ? [0, 1] : undefined, anchor: false });
  }
  iris(k, 1 - ramp(t, SLUTT - 0.55, SLUTT - 0.03, ease.jevn), hx, G - 20);
}
