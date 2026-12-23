// Et glimt fra hotellet om natta: bare hansken, ingen ord. Kommer én gang, etter at døra har vært bak deg.
//
//   gangen    hansken går fra rom til rom, skrur ned lampa og retter på et hjørne av dyna
//   puta      det siste rommet er tomt. Den rister puta likevel, og glatter på den. Og venter. Og setter seg
//   sporene   ute i snøen: alle spor går bort herfra, og de er nesten snødd igjen
//   hullet    noen i skapet har sett det
import { IN, WH, RD, TAU, ease, ramp, span, key, hop, disc, heart, line, poly, box, put, faded, hash, mix, clamp, ink, fill, tone, zzz, fade } from './kit.js';
import { gloom } from './hus.js';
import { lys, lysende } from './kveld.js';
import { H, hanske, tapet, lampe, seng, natthue, sengehaar } from './hotell.js';

const G = 128, TOMT = 3.5, SITTER = 4.85, UTE = 5.45, HULL = 6.35, SLUTT = 7.6, W = 316;
const rooms = (n) => (n < 4 ? n : Math.min(4, Math.ceil(n / 2))), turn = (i, R) => 0.5 + i * (2.5 / R); // når den kommer til rom nummer i

export default {
  id: 'glimta', name: 'Hansken', seconds: SLUTT, glimt: true, lines: [],
  sounds: (() => { const s = [[0.4, 'snork'], [2.1, 'snork'], [TOMT + 0.5, 'kost'], [TOMT + 0.66, 'kost', { hoy: 1.2 }], [TOMT + 0.82, 'kost'], [TOMT + 1.05, 'poff'], [SITTER, 'knirkmyk'], [UTE, 'vind', { hoy: 0.8 }]]; for (let i = 0; i < 3; i++) s.push([turn(i, 3) + 0.22, 'tikk', { hoy: 0.8 }], [turn(i, 3) + 0.5, 'kost', { g: 0.7 }]); return s; })(),
  draw(k) { const { t } = k; if (t < TOMT) corridor(k); else empty(k); fade(k, span(t, TOMT - 0.16, TOMT + 0.18, 0.15), IN); },
};

function corridor(k) {
  const { t, c, n } = k, R = rooms(n), at = (i) => turn(i, R), step = 2.5 / R, X = (i) => i * W, end = R * W;
  const path = []; for (let i = 0; i < R; i++) { const a = at(i), q = Math.min(1, step / 1); path.push([a, [X(i) + 132, -46, 1]], [a + 0.3 * q, [X(i) + 132, -42, 1]], [a + 0.5 * q, [X(i) + 58, 74, 0]], [a + 0.72 * q, [X(i) + 72, 88, 0]]); }
  const [gx, gy, klyp] = key(t, [[0, [-330, -90, 0]], ...path, [TOMT, [end - 40, -10, 0]]]);
  k.cam(key(t, [[0, -30], [at(0), 20], [at(0) + 0.5, 40], [at(R - 1) + 0.4, X(R - 1) + 70, ease.jevn], [TOMT, end - 40]]), -26, 1.12); tapet(k, { gulv: G, lys: 0.36 }); const v = k.view;
  for (let i = -1; i <= R + 1; i++) { // et rom i slengen: en åpning i veggen, og senga rett innenfor
    const x = X(i), guest = i >= 0 && i < R, q = Math.min(1, step), off = guest ? ramp(t, at(i) + 0.16 * q, at(i) + 0.34 * q) : i < 0 ? 1 : i === R ? 1 : 0, low = guest ? 1 - off * 0.94 : 1 - off, tuck = guest ? ramp(t, at(i) + 0.5 * q, at(i) + 0.7 * q) : 1; if (x + 200 < v.l || x - 200 > v.r) continue;
    const arch = (g) => { c.beginPath(); c.roundRect(x - 96 - g, G - 226 - g, 192 + 2 * g, 226 + g, [84 + g, 84 + g, 0, 0]); };
    arch(13); fill(c, tone('#7780AE', H.krem, 0.25 + 0.5 * low), 5.5); arch(4); fill(c, tone('#7A6C82', H.messing, 0.3 + low * 0.7), 3.6); arch(0); fill(c, tone('#343C74', '#7C7FC0', low), 5);
    if (guest) { c.save(); arch(-1); c.clip(); c.fillStyle = tone('#3C3A6A', '#7566A8', low); c.fillRect(x - 100, G - 24, 200, 30); room(k, i, R, x, low, tuck); c.restore(); }
    else { for (const d of [-1, 1]) { poly(c, tone('#575086', H.lilla, 0.35), 5, x + d * 94, G, x + d * 94, G - 150, x + d * 2, G - 224, x + d * 2, G); disc(c, x + d * 14, G - 84, 6, H.messing, 4); } if (i === R) { line(c, 3, IN, x, G - 172, x, G - 150); heart(c, x, G - 142, 12, H.rosa, 4.4); } }
    lampe(c, x + 132, -46, 0.08 + 0.92 * low, t + i, { sov: guest && t > at(i) + 0.3 * q, s: 0.92 }); if (low > 0.02) lysende(c, () => lys(c, x + 100, 0, 230, '#FFB45E', 0.4 * low));
  }
  hanske(c, gx, gy, 1.15, { pose: ['flat', 'klyp', klyp], rot: mix(0.35 + 0.35 * Math.sin(t * 6), klyp > 0.9 ? Math.sin(t * 16) * 0.5 : 0, klyp), flip: -1 });
  gloom(k, gx, gy, 520, 0.34);
}
// De som sover i rom nummer i. dyna er skjev til hansken har vært der
function room(k, i, R, x, low, tuck) {
  const { t, c, n } = k, who = Array.from({ length: n }, (_, j) => j).filter((j) => (j * R / n | 0) === i), m = who.length, s = m > 2 ? 58 : m > 1 ? 68 : 84, breath = 1 + 0.025 * Math.sin(t * 2.4 + i * 2), snug = hop(t, turn(i, R) + 0.45, turn(i, R) + 0.85);
  seng(c, x, G + 6, 178, { lys: 0.3 + 0.55 * low, dyne: tuck, bak: () => { for (let j = 0; j < m; j++) { const w = who[j], a = (j - (m - 1) / 2) * (m > 2 ? 47 : 66), r = (j % 2 ? 1 : -1) * 0.06 * (m > 1 ? 1 : -1), y = -14 - snug * 3; k.snack(w, a, y, { size: s, mien: 'kos', hat: false, rot: r, squash: breath }); sengehaar(c, k.cast[w].char, a, y, s, 0, w, { rot: r, squash: breath }); natthue(c, k.cast[w].char, a, y, s, t + w, { rot: r, squash: breath }); } } });
  if (tuck < 1) { c.save(); c.translate(x + 60, G - 34); poly(c, WH, 4.5, 28, 2, 27, 26 + 6 * (1 - tuck), 2 + 20 * tuck, 14, 10 + 10 * tuck, 0); c.restore(); } // hjørnet som er brettet feil
  zzz(c, x + 34, G - 128, t + i * 0.7, 14);
}

function empty(k) {
  const { t, c } = k, BX = -20, wx = -318, KX = 300; const wait = span(t, 4.35, SITTER + 0.1, 0.2), sit = ramp(t, SITTER, SITTER + 0.3, ease.sprett);
  k.cam(...key(t, [[TOMT, [-20, -20, 1.02]], [SITTER, [-20, -4, 1.16]], [UTE - 0.12, [-20, 0, 1.18]], [UTE + 0.34, [wx, -86, 1.95]], [HULL - 0.16, [wx, -92, 2.02], ease.jevn], [HULL + 0.34, [KX - 14, -8, 4]], [SLUTT, [KX - 15, -7, 4.5], ease.jevn]])); tapet(k, { gulv: G, lys: 0.3 });
  // vinduet. Alle sporene går bort herfra
  { const ww = 178, wh = 190, wy = -204; box(c, wx - ww / 2 - 13, wy - 13, ww + 26, wh + 26, 10, '#A9A7CB', 5.5); c.save(); c.beginPath(); c.roundRect(wx - ww / 2, wy, ww, wh, 5); c.clip(); put(c, wx, wy, () => {
    const g = c.createLinearGradient(0, 0, 0, wh); g.addColorStop(0, '#141845'); g.addColorStop(1, '#4A5596'); c.fillStyle = g; c.fillRect(-ww / 2, 0, ww, wh); for (let i = 0; i < 16; i++) disc(c, (hash(i) - 0.5) * ww, hash(i + 20) * 76, 1.1 + hash(i + 40), '#E6ECFF');
    c.beginPath(); c.moveTo(-100, 100); c.quadraticCurveTo(-30, 72, 28, 88); c.quadraticCurveTo(70, 98, 100, 84); c.lineTo(100, 200); c.lineTo(-100, 200); c.closePath(); fill(c, '#C3CCEE', 4);
    for (let row = 0; row < 4; row++) for (let i = 0; i < 9; i++) { const q = i / 9, side = i % 2 ? 1 : -1, near = 1 - q, x = mix((row - 1.5) * 34, 14 + (row - 1.5) * 7, ease.ut(q)) + side * 4.6 * near, y = mix(196, 92, ease.ut(q)), old = 0.62 - 0.34 * hash(row * 9 + i); faded(c, old, () => put(c, x, y, () => { c.fillStyle = '#5D6AA8'; c.beginPath(); c.ellipse(0, 0, 1.6 + 2.6 * near, 1.4 + 4.6 * near, 0, 0, TAU); c.fill(); c.beginPath(); c.ellipse(0, -3 - 5 * near, 1.3 + 2 * near, 1 + 2 * near, 0, 0, TAU); c.fill(); }, (row - 1.5) * -0.09)); }
    c.fillStyle = WH; c.beginPath(); for (let i = 0; i < 44; i++) { const x = ((hash(i) * ww + t * (8 + hash(i + 5) * 9)) % ww) - ww / 2, y = (hash(i + 60) * wh + t * (24 + hash(i + 7) * 20)) % wh, r = 1.1 + hash(i + 90) * 1.7; c.moveTo(x + r, y); c.arc(x, y, r, 0, TAU); } c.fill();
  }); c.restore(); for (const d of [0.5]) { line(c, 6.5, '#A9A7CB', wx, wy + 3, wx, wy + wh - 3); line(c, 6.5, '#A9A7CB', wx - ww / 2 + 3, wy + wh * d - 18, wx + ww / 2 - 3, wy + wh * d - 18); } c.beginPath(); c.roundRect(wx - ww / 2, wy, ww, wh, 5); ink(c, 4.5); box(c, wx - ww / 2 - 22, wy + wh + 9, ww + 44, 15, 7, '#A9A7CB', 5.5);
    for (const d of [-1, 1]) { c.beginPath(); c.moveTo(wx + d * 118, wy - 24); c.quadraticCurveTo(wx + d * 70, wy + 60, wx + d * 96, wy + 128); c.quadraticCurveTo(wx + d * 116, wy + 160, wx + d * 122, wy + 206); c.lineTo(wx + d * 142, wy + 206); c.lineTo(wx + d * 142, wy - 24); c.closePath(); fill(c, '#7F74B4', 5); } }
  // senga: tom, og redd fra før
  lampe(c, 152, -58, 0.75, t, { s: 0.95 }); lysende(c, () => lys(c, 110, 0, 300, '#FFB45E', 0.34));
  const shake = span(t, TOMT + 0.42, TOMT + 0.98, 0.1), wob = Math.sin(t * 34) * shake, pat = Math.max(hop(t, 4.12, 4.26), hop(t, 4.28, 4.42)), dip = sit * 9;
  seng(c, BX, G + 14, 214, { lys: 0.62, dyne: 1, pute: 0, bak: () => { put(c, wob * 9, -62 - shake * 50 - (shake > 0.5 ? Math.abs(wob) * 8 : 0), () => { c.beginPath(); c.moveTo(-62, -24); c.quadraticCurveTo(0, -36 - 5 * shake, 62, -24); c.quadraticCurveTo(76, 0, 62, 24); c.quadraticCurveTo(0, 32, -62, 24); c.quadraticCurveTo(-76, 0, -62, -24); c.closePath(); fill(c, '#EDEBFA', 5.5); for (const [a, b, d, e] of [[-40, -8, -22, -3], [40, -8, 24, -3]]) line(c, 3, '#B9B4D8', a, b, d, e); }, wob * 0.16, 1, 1 - 0.13 * pat); } });
  if (dip > 0) { c.beginPath(); c.ellipse(BX + 58, G - 27, 34, 7 * sit, 0, 0, TAU); c.fillStyle = 'rgba(66,54,116,.55)'; c.fill(); }
  for (let i = 0; i < 5; i++) { const q = clamp((t - TOMT - 0.5 - i * 0.09) / 1.5); if (q > 0 && q < 1) put(c, BX - 50 + i * 26 + Math.sin(q * 9 + i) * 14, 8 - Math.sin(q * 2.4) * 74 + q * 70, () => { c.beginPath(); c.ellipse(0, 0, 8, 3.6, 0, 0, TAU); fill(c, WH, 2.6); }, q * 4 + i); } // et par fjær
  { const [gx, gy, p, r] = key(t, [[TOMT, [-330, -60, 0, 0.5]], [TOMT + 0.36, [BX - 74, 72, 1, 1.3]], [TOMT + 0.98, [BX - 74, 72, 1, 1.3]], [4.12, [BX, 4, 0, 3.14]], [4.42, [BX, 2, 0, 3.14]], [4.62, [BX + 66, -18, 0, 0.35]], [SITTER, [BX + 66, -20, 0, 0.35]], [SITTER + 0.22, [BX + 58, G - 52, 1, 0.12]], [5.5, [BX + 58, G - 50, 1, 0.24]]]); // rister, glatter, venter, setter seg
    const tap = wait * Math.max(0, Math.sin(t * 13)) * 0.12, sitting = t > SITTER; hanske(c, gx + wob * 9, gy - shake * 50 + pat * 9 + (sitting ? Math.sin(t * 2.6) * 1.5 : 0), 1.25, { pose: ['flat', sitting ? 'slapp' : 'grip', sitting ? sit : p], rot: r + tap, squash: sitting ? 1 - 0.1 * hop(t, SITTER, SITTER + 0.35) : 1, flip: t < 4 ? 1 : -1 }); }
  // skapet. Noen har glemt at skoene synes
  { const y0 = -196, y1 = G + 4, L = '#8C7CBE', D = '#7466A6'; for (const d of [-1, 1]) { c.beginPath(); c.ellipse(KX + d * 25 + 3, y1 + 13, 19, 10, 0, 0, TAU); fill(c, RD, 5); faded(c, 0.6, () => line(c, 3.4, '#FF9A8E', KX + d * 25 - 6, y1 + 8, KX + d * 25 + 3, y1 + 7)); }
    for (const d of [-1, 1]) box(c, KX + d * 70 - 8, y1 - 12, 16, 30, 5, H.messing, 5); box(c, KX - 88, y0, 176, y1 - y0 - 4, 12, L, 6); box(c, KX - 100, y0 - 16, 200, 26, 9, '#A798D6', 5.5); line(c, 5, IN, KX, y0 + 12, KX, y1 - 6); for (const d of [-1, 1]) { box(c, KX + d * 42 - 31, y0 + 26, 62, 96, 8, D, 4.4); box(c, KX + d * 42 - 31, 28, 62, 82, 8, D, 4.4); }
    poly(c, RD, 4.6, KX + 2, 88, KX + 24, 84, KX + 27, 108 + Math.sin(t * 3) * 2, KX + 4, 112); for (const q of [92, 101]) line(c, 3.4, '#FFF1D6', KX + 5, q + 3, KX + 23, q); disc(c, KX + 14, -8, 5.5, H.messing, 4);
    // nøkkelhullet, med et øye i
    const hx = KX - 18, hy = -8; box(c, hx - 15, hy - 22, 30, 46, 11, H.messing, 4.6); const hole = () => { c.beginPath(); c.arc(hx, hy - 5, 9.6, 0.72 * Math.PI, 0.28 * Math.PI); c.lineTo(hx + 7.4, hy + 17); c.lineTo(hx - 7.4, hy + 17); c.closePath(); }; hole(); fill(c, '#1B1940', 3.4);
    const see = ramp(t, HULL - 0.1, HULL + 0.05), blink = 1 - span(t, HULL + 0.52, HULL + 0.7, 0.06); if (see > 0) { c.save(); hole(); c.clip(); disc(c, hx, hy - 3, 13, '#17807C'); disc(c, hx, hy - 4, 9.4, WH, 2.2, Math.max(0.6, 9.4 * blink * see)); if (blink > 0.4) { const q = ramp(t, HULL + 0.72, HULL + 0.9); disc(c, hx - 2.6 + q * 1.2, hy - 3 + q * 2.4, 4.6, IN, 0, 4.6 * blink); disc(c, hx - 1.2 + q * 1.2, hy - 5.4 + q * 2.4, 1.5, WH); } const tear = ramp(t, HULL + 0.75, HULL + 1.05); if (tear > 0) disc(c, hx + 3, hy + 5 + tear * 7, 2.7 * tear, '#8FD8F5', 1.6, 3.5 * tear); c.restore(); hole(); ink(c, 3.4); } }
  gloom(k, k.view.l + k.view.w / 2, -20, 620, 0.4);
}
