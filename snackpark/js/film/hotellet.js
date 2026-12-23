// Film 6: midt på natta, og så opp til hotellet.
//
//   haugen    det siste bildet i film 5, men mørkt. Alle sover oppå hverandre, inntil døra
//   sola      vinduet er på veggen bak øynene til døra. Den prøver å se bort dit. Det går ikke
//   planen    ett øye i haugen, så to, så alle. De løfter døra av hengslene. Den siste har skjerfet klart
//   stormen   alle i le bak døra. Døra har ingen å gå i le bak. Den siste henger etter i skjerfet som en drake
//   smilet    ett vindu i snøen. Så alle, og til sammen er de et smil
//   lobbyen   hanskene børster av dem snøen. Litt for lenge
//   klikk     døra lukkes så mykt, så mykt. Og så seks låser til, hver med sin egen lille trall
import { IN, YE, WH, TAU, ease, ramp, span, key, hop, squash, star, snow, box, poly, line, disc, faded, hearts, hash, clamp, mix, put, ink, fill, tone, zzz, iris, wipe, fade, heart, TOPP } from './kit.js';
import { stua, STUA as S } from './steder.js';
import { lue, gloom, spray } from './hus.js';
import { gryta } from './forklaringen.js';
import { lys, lysende, snor, fokk } from './kveld.js';
import { bodyOf } from '../sprites.js';
import { hotell, HOTELL, H, hanske, tapet, lampe, lysekrone, fjell, skjerf, snohaug } from './hotell.js';

const SOL = 3.6, OYE = 7.2, LOFT = 8.75, FJELL = 9.6, STANS = 13.0, VINDU = 13.2, INNE = 16, BORST = 18.6, LUKK = 21.3, KLIKK = 21.95, FLY = 22.66, SLUTT = 24;

export default {
  id: 'hotellet', name: 'Hotell Bare Hyggelig', seconds: SLUTT, raw: true,
  lines: [
    { from: 0.5, to: 3.4, text: 'Midt på natta. Nesten alle sover.' },
    { from: 3.9, to: 7, by: 'dora', wide: 11, text: 'Jeg har aldri sett sola stå opp.' },
    { from: 10, to: 12.9, by: 'forste', wide: 11, aside: -128, text: 'Fra toppen ser man den først!' },
    { from: INNE, to: BORST, by: 'alle', text: 'Takk!' },
    { from: BORST + 0.1, to: LUKK, by: 'hotell', text: 'Bare hyggelig!' },
  ],
  sounds: [
    [0.7, 'snork'], [2.4, 'snork'], [4.3, 'knirk'], [5.2, 'knirk'], [6.2, 'svusj', { d: 0.7, hoy: 0.5 }],
    [OYE + 0.05, 'plopp', { hoy: 1.7 }], [7.5, 'plopp', { hoy: 1.4 }], ...[0, 1, 2, 3].map((i) => [7.7 + i * 0.06, 'plopp', { hoy: 1 + i * 0.15 }]), [8.55, 'svusj', { d: 0.25, hoy: 1.5 }], [LOFT, 'knirk'], [LOFT + 0.12, 'plopp', { hoy: 0.6 }], [9.1, 'glitter'],
    ...[0, 0.8, 1.6, 2.4, 3.1].map((q, i) => [FJELL - 0.1 + q, 'vind', { hoy: [0.9, 1.3, 1, 1.4, 0.8][i] }]), [10.9, 'svusj', { d: 0.5, hoy: 1.4 }], [STANS + 0.12, 'poff'],
    [VINDU, 'klokke', { m: 79 }], ...[0, 1, 2, 3, 4, 5, 6].map((i) => [13.9 + i * 0.09, 'klokke', { m: [72, 74, 76, 79, 81, 84, 88][i], g: 0.45 }]), [14.85, 'varm'], ...Array.from({ length: 10 }, (_, i) => [14.85 + i * 0.085, 'tikk', { hoy: 1 + i * 0.05 }]), [15.5, 'knirkmyk'],
    ...[16.85, 17.0, 17.15, 17.3, 17.45].map((q, i) => [q, 'tromme', { g: 0.4, hoy: 1.1 + (i % 2) * 0.2 }]),
    [BORST, 'klokke', { m: 79 }], [BORST + 0.16, 'klokke', { m: 84 }], ...Array.from({ length: 7 }, (_, i) => [18.95 + i * 0.27, 'kost', { hoy: 1 + (i % 2) * 0.18 }]), [19.65, 'plopp', { hoy: 1.5 }], [20.35, 'plopp', { hoy: 0.8 }],
    [LUKK + 0.4, 'knirkmyk'], [KLIKK, 'laas', { m: 72 }], ...[0, 1, 2, 3, 4, 5].map((i) => [KLIKK + 0.14 + i * 0.1, 'laas', { m: [76, 79, 81, 79, 83, 84][i], g: 0.9 }]),
  ],
  draw(k) {
    const { t } = k;
    if (t < FJELL) home(k); else if (t < INNE) mountain(k); else if (t < LUKK) lobby(k); else locked(k);
    wipe(k, ramp(t, FJELL - 0.42, FJELL + 0.42, ease.jevn), '#E9EEFA');
    fade(k, 1 - ramp(t, 0, 0.7, ease.jevn));
    fade(k, 0.95 * span(t, INNE - 0.24, INNE + 0.36, 0.22), k.calm ? '#B98A62' : '#FFE3A6');
    fade(k, span(t, LUKK - 0.13, LUKK + 0.2, 0.12), IN);
  },
};

// ---------------------------------------------------------------- hjemme
// Haugen: noen til venstre for døra i flere etasjer, og en eller to til høyre. Den første ligger øverst, den siste nederst til høyre
const HAUG = { 1: [1, 0, 0, 0], 2: [1, 0, 0, 1], 3: [2, 1, 0, 0], 4: [2, 1, 0, 1], 5: [3, 1, 0, 1], 6: [3, 2, 0, 1], 7: [3, 2, 1, 1], 8: [3, 2, 1, 2], 9: [4, 3, 1, 1], 10: [4, 3, 1, 2] };
function heap(k) {
  const { n } = k, s = k.size, [a, b, c, r] = HAUG[n], L = S.dor - 80 - s * 0.36, g = s * 0.84, floor = S.vegg + 44, at = [];
  for (let j = 0; j < c; j++) at.push([L - g * (1 + j), floor - s * 1.36, 0.1, 2]);
  for (let j = 0; j < b; j++) at.push([L - g * (0.5 + j), floor - s * 0.69, 0.12 - j * 0.05, 1]);
  for (let j = 0; j < a; j++) at.push([L - g * j, floor + (j % 2) * 7, 0.13 - j * 0.03, 0]);
  for (let j = r - 1; j >= 0; j--) at.push([S.dor + 80 + s * 0.4 + g * j, floor + 5 + (j % 2) * 7, -0.13, 0]);
  return at;
}
function home(k) {
  const { t, c, n } = k, s = k.size, hero = n - 1, awake = t > OYE, topp = S.gulv + 14 + TOPP(S.treH) - 8, up = ramp(t, LOFT, LOFT + 0.3, ease.sprett), go = ramp(t, 9.2, FJELL + 0.1, ease.inn);
  k.shake(LOFT, 0.25, 4);
  k.cam(...key(t, [[0, [44, -14, 0.965]], [SOL - 0.2, [16, 0, 1.12]], [4.3, [-52, 0, 1.24]], [6.9, [-58, 2, 1.27]], [7.5, [-20, 34, 1.42]], [8.2, [0, 26, 1.36]], [LOFT + 0.2, [40, -4, 1.1]], [FJELL, [70, -6, 1.1]]]));
  stua(k, { lys: 0.1, lights: 0.62, hull: t > LOFT - 0.02 });
  { // gryta i nisselua ute i snøen. Den sover, den også
    const wx = -222, wy = -196; c.save(); c.beginPath(); c.roundRect(wx - 118, wy, 236, 168, 6); c.clip(); put(c, wx - 58, wy + 172, () => { gryta(c, 0, 0, 1, 0, 1, true); lue(c, 6, -118, 92); }, 0.03 * Math.sin(t * 1.6), 0.72, 0.72 * (1 + 0.02 * Math.sin(t * 2.4))); c.restore();
    for (const f of ['#81699A']) { line(c, 8, f, wx, wy + 4, wx, wy + 164); line(c, 8, f, wx - 114, wy + 84, wx + 114, wy + 84); } zzz(c, wx - 8, wy + 58, t * 0.8 + 0.3, 13);
  }
  { const v = k.view; snor(c, v.l - 10, -296, 44, -304, 24, 7, 12, () => 0.12, t); snor(c, 44, -304, v.r + 10, -296, 24, 7, 12, () => 0.12, t); }
  const DX = S.dor + go * 210, lift = up * (s * 0.86 - 24) + Math.abs(Math.sin(t * 15)) * 5 * (go > 0 ? 1 : 0), DY = S.vegg + 1 - lift;
  // døra: sover ikke. Først til venstre med hele blikket, så enda litt lenger, så med hele kroppen
  const try1 = span(t, 4.15, 4.95, 0.2), try2 = span(t, 5.05, 6.05, 0.22), sigh = ramp(t, 6.12, 6.55) * (1 - ramp(t, 7.7, 8.1)), rest = ramp(t, SOL - 0.35, SOL), shiver = !k.calm ? Math.sin(t * 47) * 0.012 * try2 : 0;
  const side = t > 5 && t < 5.1 ? 0.2 : 1, seen = ramp(t, 8.45, 8.75), look = t < 4.1 ? [0.1, 0.1] : t < 6.1 ? [-side * (0.72 + 0.28 * Math.max(try1, try2)), -0.35] : t < 7.45 ? [-0.1, 0.9] : t < 8.3 ? [t < 7.85 ? -0.8 : 0.8, 0.8] : t < LOFT ? [0.7, 0.7] : [0.2, t > 9 ? -0.4 : 0.6];
  if (up > 0) { fokk(c, S.dor, S.vegg + 8, (t - LOFT - 0.04) / 0.6, 74, '#C9BDE6'); for (const [d, y] of [[-1, -120], [-1, -40]]) { const q = clamp((t - LOFT - 0.06) / 0.7); if (q > 0 && q < 1) put(c, S.dor - 74 + d * q * 90, S.vegg + y - Math.sin(q * 3) * 60 + q * q * 130, () => { box(c, -8, -5, 16, 10, 3, YE, 4); }, q * 9); } } // skruene i hengslene
  k.door(DX, DY, { size: S.dorH, legs: 0, mood: t < SOL - 0.35 ? 'sov' : t < 6.1 ? ['stum', 'rort', try2 * 0.4] : t < 7.5 ? ['stum', 'lei', sigh] : t < LOFT ? 'stum' : ['stum', 'rort', ramp(t, LOFT + 0.1, LOFT + 0.4)], look, talk: t > 4 && t < 5.7, squash: 1 - 0.075 * sigh * (0.7 + 0.3 * Math.sin((t - 6.1) * 3.2)) + 0.035 * Math.max(try1, try2) + 0.012 * Math.sin(t * 2) * (1 - rest) + 0.05 * hop(t, LOFT, LOFT + 0.4), tilt: -0.045 * try1 - 0.085 * try2 + shiver + (go > 0 ? Math.sin(t * 15) * 0.03 : 0), cap: 0.22 * try2 + hop(t, LOFT, LOFT + 0.45) * 0.7, skjerf: seen, blush: ramp(t, LOFT + 0.05, LOFT + 0.4) });
  // stjerna på toppen av treet. Den sover også, nesten
  { const wink = span(t, 9.02, 9.42, 0.08), r = 30; star(c, S.tre, topp, r, t, { lit: 1.1 + 0.7 * wink, calm: k.calm, face: false }); put(c, S.tre, topp, () => { for (const d of [-1, 1]) { if (wink > 0.5 && d < 0) disc(c, d * r * 0.24, -1, r * 0.09, IN, 0, r * 0.13); else { c.beginPath(); c.moveTo(d * r * 0.36, -1); c.quadraticCurveTo(d * r * 0.24, r * 0.12, d * r * 0.12, -1); ink(c, r * 0.075); } } c.beginPath(); c.arc(0, r * 0.1, r * 0.12, 0.15 * Math.PI, 0.85 * Math.PI); ink(c, r * 0.065); }, Math.sin(t * 1.7) * 0.08); }
  // snacksene
  const at = heap(k), wake = (i) => (i === 0 ? OYE + 0.05 : i === hero ? 7.62 : 7.48 + hash(i) * 0.4), m = Math.min(n, n < 4 ? 2 : n < 7 ? 3 : 4), under = k.row(S.dor, { count: m, gap: 0.8, max: 150 }), around = (j) => S.dor + (j % 2 ? 1 : -1) * (84 + s * 0.42 + (j >> 1) * s * 0.7);
  const order = [...at.keys()].sort((a, b) => at[b][3] - at[a][3] || (a % 2) - (b % 2)).reverse();
  for (const i of order) {
    const [hx, hy, lean, floor] = at[i], w = wake(i), open = t > w, a = 8.28 + (i % 4) * 0.05, move = ramp(t, a, a + 0.34), carry = hero - i < m, j = hero - i - m, tx = carry ? under[hero - i] : around(j), ty = S.vegg + (carry ? 24 : 30 + (j % 2) * 8);
    const wrap = i === hero ? hop(t, 8.5, 8.86) : 0, sway = (0.02 + 0.055 * sigh) * Math.sin((t - 6.1) * 3.2 - floor * 0.4) * (move > 0 ? 0 : 1), pop = span(t, w, w + 0.2, 0.07);
    const x = mix(hx, tx, move) + go * 210 + try2 * -5 * (1 - move) * (floor ? 1 : 0.4), y = mix(hy, ty, move) - hop(t, a, a + 0.34) * 40 - sigh * (1 - move) * (3 + floor * 7) * (0.6 + 0.6 * Math.sin((t - 6.1) * 3.2)) - wrap * 60 - (go > 0 ? Math.abs(Math.sin(t * 15 + i)) * 5 : 0);
    const heave = span(t, LOFT - 0.16, LOFT + 0.06, 0.07), other = i % 2 ? 1 : -1, mien = !open ? (i % 3 ? 'kos' : 'sov') : t < w + (i === 0 ? 0.42 : 0.2) ? 'gloett' : t < 8.12 ? 'stirr' : t < LOFT - 0.2 ? 'jubel' : heave > 0.2 ? 'knip' : 'jubel';
    k.snack(i, x, y, { mien, look: open && t > w + 0.3 && t < 8.12 ? [t < 7.95 ? other * 0.9 : -other * 0.9, 0] : undefined, rot: lean * (1 - move) + pop * -0.06 * other, air: (move > 0 && move < 1) || wrap > 0.1, moving: go > 0, face: go > 0 ? 1 : 0, squash: (1 + sway + 0.07 * pop) * (1 - 0.13 * heave), anchor: true });
    if (i === hero) skjerf(c, k.cast[i].char, x, y, s, t, { rot: lean * (1 - move), squash: 1 + sway });
  }
  if (t < OYE) for (const [i, q] of [[0, 0], [hero, 0.5]].slice(0, n > 1 ? 2 : 1)) zzz(c, at[i][0] + s * 0.3, at[i][1] - s * 1.2, t + q, 15);
  gloom(k, S.tre - 40, -70, 420, 0.62 * (1 - 0.35 * ramp(t, OYE, LOFT))); lysende(c, () => lys(c, S.tre, topp, 230, '#FFC24A', 0.4));
}

// ---------------------------------------------------------------- snøstormen, og et smil i den
const HX = 236, HY = 84, HZ = 0.72, bakke = (x) => 166 - x * 0.1;
function mountain(k) {
  const { t, c, n } = k, s = k.size, hero = n - 1, see = ramp(t, 13.7, 15), warm = ramp(t, 15.45, 15.85), calm = ramp(t, 14.4, 15.6), gx = key(t, [[FJELL - 0.4, -560], [STANS, -50, ease.jevn]]), fog = key(t, [[FJELL, 0.12], [12.5, 0.24], [VINDU - 0.05, 0.96], [13.75, 0.93], [14.7, 0.3], [15.6, 0.06]]);
  k.cam(0, key(t, [[FJELL, -10], [12.2, -24], [15, 0]]), 1); fjell(k, { topp: [236, -92] }); const o = k.toScreen(0, 0), px = k.px;
  const cam = key(t, [[FJELL, [gx + 46, 56, 1.1]], [STANS - 0.1, [gx - 62, 34, 1.02]], [14.1, [0, -46, 0.95]], [INNE - 0.3, [0, -48, 0.95]], [INNE + 0.2, [110, -10, 1.25], ease.inn]]); if (t < STANS - 0.1) cam[0] = gx - 62;
  k.cam(...cam); const v = k.view;
  // åsen bak, og huset
  c.beginPath(); c.moveTo(v.l, v.b); c.lineTo(v.l, 150); c.quadraticCurveTo(-120, 150, 20, HY + 12); c.quadraticCurveTo(80, HY - 2, HX, HY - 2); c.quadraticCurveTo(HX + 190, HY - 2, v.r, HY + 14); c.lineTo(v.r, v.b); c.closePath(); c.fillStyle = tone('#7C86BC', '#C9C4E4', see); c.fill();
  const small = (i) => ramp(t, i === 6 ? VINDU : 13.84 + Math.abs(i - 6) * 0.085, (i === 6 ? VINDU : 13.84 + Math.abs(i - 6) * 0.085) + 0.16);
  if (t > STANS - 0.3) {
    hotell(k, HX, HY, { z: HZ, lys: see * 0.92, tent: (name, i) => (name === 'smil' ? small(i) * (i === 6 && t < 13.7 ? 0.8 + 0.2 * Math.sin(t * 24) : 1) : name === 'oye' ? ramp(t, 14.4, 14.6) : ramp(t, 14.45 + hash(i + 5) * 0.5, 14.6 + hash(i + 5) * 0.5)), apen: ramp(t, 14.5, 14.8, ease.sprett), look: [-0.9, 0.55], kinn: ramp(t, 14.7, 15.1), skilt: ramp(t, 14.85, 15.72, ease.jevn), dor: warm, brow: -0.35, pust: hop(t, 14.5, 15.3) * 0.9, vri: Math.sin(t * 9) * 0.4 * span(t, 15.2, 16.4, 0.3), kl: [2, 10] });
    const wave = ramp(t, 14.95, 15.2, ease.sprett); if (wave > 0) hanske(c, HX - 214, HY - 262 + (1 - wave) * 60, 1.05 * wave, { rot: -0.15 + Math.sin(t * 10) * 0.35 });
  }
  if (warm > 0) lysende(c, () => { faded(c, 0.4 * warm, () => { const g = c.createLinearGradient(HX, HY, -170, 200); g.addColorStop(0, 'rgba(255,200,110,.95)'); g.addColorStop(1, 'rgba(255,180,90,0)'); poly(c, g, 0, HX - 34, HY - 70, HX + 34, HY - 4, 60, v.b, -460, v.b, -430, 110); }); });
  c.fillStyle = `rgba(63,71,127,${fog})`; c.fillRect(v.l, v.t, v.w, v.h);
  if (t > VINDU - 0.05 && fog > 0.3) { const q = small(6), [a, b] = [0.5 * 124, -166 + 18 - 10], X = HX + a * HZ, Y = HY + b * HZ; faded(c, fog, () => { lysende(c, () => { lys(c, X, Y, 150, '#FFB45E', 0.6 * q); lys(c, X, Y, 46, '#FFE2A0', 0.8 * q); }); put(c, X, Y, () => box(c, -9.5, -10, 19, 20, 3, '#FFE3A0', 0), -0.2, Math.max(0.01, q)); }); }
  // bakken de går i
  c.beginPath(); c.moveTo(v.l, v.b + 20); c.lineTo(v.l, bakke(v.l)); c.lineTo(v.r, bakke(v.r)); c.lineTo(v.r, v.b + 20); c.closePath(); { const g = c.createLinearGradient(0, 130, 0, 290); g.addColorStop(0, tone('#C3CCEC', '#F3E6E4', warm)); g.addColorStop(1, tone('#8E99CC', '#C9AFC9', warm)); c.fillStyle = g; c.fill(); ink(c, 5); }
  c.fillStyle = 'rgba(120,132,186,.55)'; for (let i = Math.floor(v.l / 130); i * 130 < v.r; i++) { const x = i * 130 + hash(i + 3) * 80; c.beginPath(); c.ellipse(x, bakke(x) + 26 + hash(i) * 50, 34, 4.6, -0.1, 0, TAU); c.fill(); }
  // døra foran, og alle de andre i le
  const walk = t < STANS, dx = gx + 34, kite = span(t, 10.75, STANS + 0.12, 0.3), gap = Math.min(s * 0.84, 290 / Math.max(1, n - 1)), first = dx - 84 - s * 0.42, push = walk ? Math.sin(t * 6.4) : 0, shiver = k.calm ? 0 : Math.sin(t * 52) * (1 - calm), hit = ramp(t, INNE - 0.42, INNE + 0.1, ease.inn);
  const X = (i) => first - i * gap + hit * 170, Y = (i) => bakke(X(i)) + 8 + (i % 2) * 7;
  for (let i = 0; i < 3; i++) if (walk) spray(c, dx - 34, bakke(dx) + 6, (t * 2.1 + i / 3) % 1, 30);
  k.door(dx + hit * 170 + shiver * 0.8, bakke(dx) + 6, { size: 162, mood: t < 11.4 ? ['redd', 'sliten', ramp(t, 10, 10.6)] : t < STANS ? 'sliten' : t < 13.35 ? 'redd' : t < 14.6 ? 'stum' : ['stum', 'rort', ramp(t, 14.7, 15.1)], look: t < 10 ? [0.9, 0.1] : t < 10.8 ? [-0.9, 0.5] : t < STANS ? [0.8, -0.35] : [0.9, -0.55], gait: walk ? 'tass' : hit > 0 ? 'lop' : 'sta', ph: walk ? t * 6.4 : undefined, tilt: walk ? 0.1 : 0.02, squash: 1 - 0.05 * Math.max(0, push) - 0.08 * span(t, STANS, STANS + 0.3, 0.1), skjerf: 1, istapp: ramp(t, 9.9, 11.6, ease.ut) * (1 - ramp(t, 15.5, 15.9)), cap: walk ? 0.05 : hop(t, 14.55, 14.9) * 0.4, talk: walk && t > 11.3 });
  for (let i = hero; i >= 0; i--) {
    const fly = i === hero ? kite : 0, x0 = X(i), y0 = Y(i), char = k.cast[i].char, joy = ramp(t, 15.1, 15.35), beat = joy * Math.max(0, Math.sin(t * 9 + i * 1.3)) * 12 * (1 - hit), tell = i === 0 ? span(t, 10.05, 12.8, 0.15) : 0, up = tell * Math.max(0, Math.sin((t - 10.05) * 7)) * 12;
    const rope = i ? [X(i - 1) - s * 0.22, Y(i - 1) - s * 0.36] : [dx - 60, bakke(dx) - 52], fx = mix(x0, rope[0] - s * 1.35, fly) + Math.sin(t * 7) * 6 * fly, fy = mix(y0, rope[1] - s * 0.35, fly) + Math.sin(t * 10.5) * 13 * fly, rot = fly ? mix(0.1, -1.15, fly) + Math.sin(t * 10.5 + 0.8) * 0.16 * fly : walk ? 0.13 : 0;
    const mien = fly > 0.4 ? 'gisp' : tell > 0.3 ? 'jubel' : t < STANS + 0.1 ? (i % 2 ? 'knip' : 'redd') : t < 13.45 + (i % 3) * 0.08 ? 'stirr' : t < 15.1 ? 'gisp' : 'jubel';
    if (fly > 0.05) { const e = [fx - Math.sin(rot) * -s * 0.2 + s * 0.1, fy - s * 0.32]; for (const [w, f] of [[15, IN], [8, H.lilla]]) { c.beginPath(); c.moveTo(...rope); c.quadraticCurveTo((rope[0] + e[0]) / 2, (rope[1] + e[1]) / 2 + 9 * Math.sin(t * 21), ...e); faded(c, clamp(fly * 3), () => ink(c, w, f)); } }
    k.snack(i, fx, fy - beat - up, { mien, face: 1, moving: (walk && fly < 0.1) || hit > 0, air: fly > 0.2 || beat > 5, rot: rot + 0.1 * tell * Math.sin(t * 7), look: tell > 0.3 ? undefined : t > STANS ? [0.95, -0.5] : [0.7, 0.2], squash: 1 - 0.06 * (1 - joy) * (walk ? 0.4 : 1) + (i === hero ? -0.2 * span(t, STANS + 0.1, STANS + 0.35, 0.08) : 0) });
    snohaug(c, char, fx, fy - beat - up, s, i === hero && fly > 0.1 ? 0 : 0.35 + 0.65 * ramp(t, 9.8 + hash(i), 12.6), { rot }); if (i === hero) skjerf(c, char, fx, fy - beat, s, t, { rot, vind: walk ? 0.8 : 0.2 * (1 - calm), q: 1 });
    if (i === 0 && tell > 0.02) point(k, [fx, fy - s * 1.25], o, px, ramp(t, 10.35, 11.35), 1 - ramp(t, 12.5, 12.85));
    if (i === hero) fokk(c, x0, y0 + 6, (t - STANS - 0.1) / 0.6, 50, '#F4F6FF', 1.6);
  }
  if (warm > 0) lysende(c, () => lys(c, -60, 130, 330, '#FFB45E', 0.3 * warm, 190));
  // vinden: hele striper, og så stilner det av rundt huset
  const wind = 1 - 0.93 * calm; k.cam(0, 0, 1); faded(c, 0.55 * wind, () => { const w = k.view; c.beginPath(); for (let i = 0; i < 26; i++) { const z = 0.6 + hash(i) * 0.8, x = w.r - ((hash(i + 60) * w.w * 1.4 + t * 900 * z) % (w.w * 1.4)), y = w.t + hash(i + 90) * w.h + Math.sin(t * 2 + i) * 14; c.moveTo(x, y); c.quadraticCurveTo(x + 40 * z, y - 6, x + 95 * z, y + 4); } ink(c, 3, '#E9EEFF'); });
  if (calm < 1) faded(c, 1 - calm, () => snow(k, { n: 120, wind: -560, speed: 150, size: 1.25 })); if (calm > 0) faded(c, calm, () => snow(k, { n: 46, wind: -16 }));
}
// Prikker fra den som peker og helt opp til toppen, og der: sola, i prikker
function point(k, from, o, px, q, a) {
  const { c, t } = k, [sx, sy] = k.toScreen(...from), A = [(sx - o[0]) / px, (sy - o[1]) / px], B = [238, -126];
  k.screen((s) => { s.translate(o[0], o[1]); s.scale(px, px); faded(s, a, () => {
    const top = [(A[0] + B[0]) / 2 - 10, Math.min(A[1], B[1]) - 24], n = 15; for (let i = 1; i < n; i++) { const e = i / n * 0.86, pop = ramp(q * 1.15, i / n - 0.02, i / n + 0.08, ease.sprett); if (pop <= 0) continue; disc(s, mix(mix(A[0], top[0], e), mix(top[0], B[0], e), e), mix(mix(A[1], top[1], e), mix(top[1], B[1], e), e), Math.max(0, 5.5 * pop * (1 + 0.2 * Math.sin(t * 7 - i * 0.8))), '#FFE48A', 2.6); }
    const on = ramp(q, 0.84, 1, ease.sprett); if (on <= 0) return; disc(s, B[0], B[1], 58, 'rgba(30,34,84,.55)', 0); lys(s, B[0], B[1], 110, '#FFC24A', 0.45 * on);
    put(s, B[0], B[1], () => { for (let i = 0; i < 13; i++) { const e = i / 13 * TAU; disc(s, Math.cos(e) * 23, Math.sin(e) * 23, 3.9, '#FFE27A', 0); } for (let i = 0; i < 9; i++) { const e = i / 9 * TAU + t * 0.5; for (const r of [35, 45]) disc(s, Math.cos(e) * r, Math.sin(e) * r, r > 40 ? 2.6 : 3.4, '#FFF0B4', 0); } for (const d of [-8, 8]) disc(s, d, -3, 3, '#FFF3C4', 0); s.beginPath(); s.arc(0, 1, 8, 0.2 * Math.PI, 0.8 * Math.PI); ink(s, 3.4, '#FFF3C4'); }, 0, on * (1 + 0.05 * Math.sin(t * 5)));
  }); });
}

// ---------------------------------------------------------------- lobbyen
const GULV = 138, PORT = [-398, 150, 232]; // inngangen sett innenfra: midten, bredde, høyde
function lobby(k) {
  const { t, c, n } = k, s = k.size, hero = n - 1, glee = span(t, BORST, LUKK + 0.3, 0.25), wob = k.calm ? 0 : glee; k.shake(16.95, 0.5, 2);
  k.cam(...key(t, [[INNE, [-70, -24, 1.06]], [17.2, [-8, -34, 1]], [BORST, [-8, -36, 1]], [LUKK, [0, -30, 1.05], ease.jevn]]), Math.sin(t * 8.5) * 0.008 * wob); tapet(k, { gulv: GULV });
  const v = k.view, bounce = (d) => Math.sin(t * 8.5 + d) * 5 * wob;
  // bildene på veggen er av huset selv, og klokka
  put(c, 214, -112 + bounce(1), () => { box(c, -46, -38, 92, 76, 5, H.messing, 5); box(c, -35, -27, 70, 54, 3, '#8FA8E8', 3.4); poly(c, H.mint, 3.4, -20, 24, -20, -2, 0, -16, 20, -2, 20, 24); disc(c, -8, 6, 3, IN); disc(c, 8, 6, 3, IN); c.beginPath(); c.arc(0, 10, 7, 0.2, 2.9); ink(c, 2.8); }, 0.02 + 0.03 * Math.sin(t * 8.5) * wob);
  lampe(c, -238, -62 + bounce(0), 1, t); lampe(c, 330, -62 + bounce(2), 1, t); disc(c, -150, -118, 32, H.messing, 5); disc(c, -150, -118, 24, WH, 4); line(c, 4, IN, -150, -118, -150 + 9, -118 - 7); line(c, 3.4, IN, -150, -118, -150 + 16, -118 + 4);
  // resepsjonen helt til høyre, med ei bjelle
  box(c, 372, 42, v.r - 340, GULV - 38, 4, '#C9A2C9', 5.5); box(c, 360, 28, v.r - 320, 18, 6, H.messing, 5); for (let x = 392; x < v.r; x += 62) heart(c, x, 92, 11, '#FFC2CF', 4); c.beginPath(); c.arc(412, 27, 15, Math.PI, 0); c.closePath(); fill(c, YE, 4.6); disc(c, 412, 10, 3.6, YE, 3);
  // palma ved siden av inngangen
  put(c, -292, GULV + 4, () => { for (let i = 0; i < 6; i++) { const a = -2.7 + i * 0.44, q = Math.sin(t * 2 + i) * 3 + bounce(i) * 0.6; c.beginPath(); c.moveTo(0, -40); c.quadraticCurveTo(Math.cos(a) * 34, -40 + Math.sin(a) * 74, Math.cos(a) * 66, -46 + Math.sin(a) * 52 + q + 16); c.quadraticCurveTo(Math.cos(a) * 26, -40 + Math.sin(a) * 40, 0, -40); fill(c, i % 2 ? '#4FAE7A' : '#3C9468', 4.4); } poly(c, H.rosa, 5, -20, -42, 20, -42, 14, 0, -14, 0); });
  // inngangen, og uværet utenfor
  const [px, pw, ph] = PORT, arch = (g) => { c.beginPath(); c.roundRect(px - pw / 2 - g, GULV - ph - g, pw + 2 * g, ph + g, [pw / 2 + g, pw / 2 + g, 0, 0]); };
  arch(15); fill(c, H.krem, 5.5); arch(6); fill(c, H.messing, 4); arch(0); fill(c, '#333B74', 5); c.save(); arch(-1); c.clip(); c.fillStyle = '#C3CCEC'; c.fillRect(px - 90, GULV - 34, 180, 40); c.beginPath(); for (let i = 0; i < 30; i++) { const x = px + 80 - ((hash(i) * 170 + t * (230 + hash(i + 7) * 160)) % 170), y = GULV - ph + ((hash(i + 40) * ph + t * 70) % ph); c.moveTo(x + 3, y); c.arc(x, y, 1.6 + hash(i + 3) * 2, 0, TAU); } c.fillStyle = WH; c.fill(); c.restore();
  for (const d of [-1, 1]) { put(c, px + d * (pw / 2 + 8), GULV, () => { c.transform(0.3, d * 0.06, 0, 1, 0, 0); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -ph + 70); c.quadraticCurveTo(d * 8, -ph + 6, d * 74, -ph - 4); c.lineTo(d * 74, 0); c.closePath(); fill(c, H.lilla, 6); }); }
  poly(c, '#E5617B', 4.5, px - 70, GULV + 4, px + 78, GULV + 4, 300, GULV + 84, -300, GULV + 84); for (let i = 1; i < 6; i++) heart(c, mix(px, 0, i / 6), GULV + 4 + 80 * i / 6 - 10, 5 + i, '#FFC2CF', 0); // løperen
  // huset selv: lysekrona
  const talk = t > BORST + 0.15 && t < BORST + 1.5; k.mark('hotell', -8, -146); lysekrone(c, -8, -84 + bounce(3), t, { y0: v.t - 20, prat: talk, glad: glee > 0.5 ? 1 : 0.7, look: [-0.3, 0.8], svai: Math.sin(t * 8.5) * 0.05 * wob + Math.sin(t * 1.9) * 0.012 }); hearts(c, -8, -100, t, BORST + 0.2, 9, 12);

  // alle inn. Døra først, siden den gikk først, og så én etter én
  const xs = k.row(mix(70, -46, clamp((n - 1) / 5)), { gap: 1.06, max: 450 }).reverse(), DX = xs[0] + s * 0.5 + 92, F = GULV + 42, enter = (q) => 15.86 + q * Math.min(0.17, 1.05 / n) + (q === n && n > 1 ? 0.16 : 0), inX = (a, to) => mix(px + 6, to, ramp(t, a, a + 0.8, ease.ut)), inY = (a) => mix(GULV + 6, F, ramp(t, a + 0.05, a + 0.6));
  const stamp = (i) => { const u = t - 16.86 - (i % 3) * 0.06; return u > 0 && u < 0.8 ? Math.abs(Math.sin(u * Math.PI / 0.2)) * (1 - u) : 0; };
  // hanskene: høyst fire. Hver har sin del av rekka, og den siste tar døra
  const G = Math.min(3, n), group = (g) => xs.filter((_, i) => i % n * G / n >= g && i * G / n < g + 1), brush = ramp(t, BORST + 0.1, BORST + 0.4) * (1 - ramp(t, 20.95, 21.2)), clean = (i) => 1 - ramp(t, 18.95 + (i % 3) * 0.1, 19.45 + (i % 3) * 0.1);
  const steal = ramp(t, 19.62, 19.9, ease.sprett) * (1 - ramp(t, 20.28, 20.38, ease.inn)), dA = 15.74, dSt = stamp(1), dHop = hop(t, 20.05, 20.36);
  k.door(inX(dA, DX), inY(dA) - 10 - dSt * 9 - dHop * 26, { size: 164, mood: t < BORST ? 'glad' : t < 19.6 ? 'salig' : t < 20.36 ? 'redd' : ['glad', 'salig', 0.4], look: t < 19.55 ? [-0.6, -0.3] : t < 20.4 ? [0, -1] : [-0.5, -0.4], gait: t < dA + 0.8 ? 'lop' : 'sta', skjerf: 1, istapp: 1 - ramp(t, 17, 17.7), cap: steal * 1.75 + dSt * 0.3, squash: 1 - 0.07 * dSt + 0.07 * dHop - 0.09 * span(t, 20.36, 20.6, 0.08), talk: t > 16.3 && t < 17.4 });
  for (const i of [...xs.keys()].sort((a, b) => a % 2 - b % 2)) {
    const a = enter(i + 1), x = inX(a, xs[i]), y = inY(a) + (i % 2) * 9, st = stamp(i), char = k.cast[i].char, under = brush * (t > 18.8 ? 1 : 0), rub = under * Math.sin(t * 23 + i) * 0.05, q = (0.75 + hash(i) * 0.25) * clean(i); if (t < a) continue;
    const mien = t < BORST - 0.1 ? 'jubel' : t < 19.5 + (i % 3) * 0.12 ? 'kos' : t < 20.9 ? (i % 2 ? 'skeptisk' : 'stirr') : 'glad', squ = 1 - 0.1 * st - 0.05 * under + rub * 0.7;
    k.snack(i, x + rub * 40, y - st * 12, { face: t < a + 0.8 ? 1 : 0, moving: t < a + 0.75, mien, look: t > 19.5 && t < 20.9 ? [Math.sin(t * 5.5) * 0.5, -1] : undefined, squash: squ, rot: rub }); snohaug(c, char, x + rub * 40, y - st * 12, s, q, { squash: squ, rot: rub }); if (i === hero) skjerf(c, char, x + rub * 40, y - st * 12, s, t, { rot: rub, squash: squ });
    if (st > 0.1) spray(c, x, y + 6, (t * 4 + i * 0.3) % 1, 26, i % 2 ? 1 : -1); if (t > 18.95 && t < 19.8) for (const d of [-1, 1]) spray(c, x + d * 12, y - s * 1.05, (t * 2.8 + i * 0.37 + d * 0.2) % 1, 40, d); disc(c, x, y + 9, 15 * ramp(t, 17, 18), 'rgba(214,232,250,.75)', 0, 4 * ramp(t, 17, 18));
  }
  if (brush > 0) {
    for (let g = 0; g < G; g++) { const at = group(g), mid = (Math.min(...at) + Math.max(...at)) / 2, wide = (Math.max(...at) - Math.min(...at)) / 2 + s * 0.24, q = Math.sin(t * 11.5 + g * 1.7); hanske(c, mid + q * wide, mix(-230, F - s * (at.length > 1 ? 1.34 : 1.3) + Math.abs(q) * -7, brush), 0.95, { pose: 'flat', rot: Math.PI + q * 0.5, flip: g % 2 ? 1 : -1 }); }
    const grab = ramp(t, 19.5, 19.62), gone = ramp(t, 20.3, 20.7); hanske(c, DX + (1 - grab) * Math.sin(t * 11.5) * 46 + gone * 80, mix(-240, F - 232, brush) - steal * 62 - gone * 60, 1.05, { pose: ['flat', 'grip', grab * (1 - gone)], rot: Math.PI + Math.sin(t * 11.5) * 0.4 * (1 - grab) });
  }
}

// ---------------------------------------------------------------- utenfra: klikk
function locked(k) {
  const { t, c, n } = k, hero = n - 1, Z = 1.5, HY2 = 176, char = k.cast[hero].char, shut = ramp(t, LUKK + 0.36, KLIKK, ease.innut), win = [HOTELL.minst[0] * Z, HY2 + HOTELL.minst[1] * Z], fly = ramp(t, FLY, FLY + 0.44, ease.innut), size = 96 / Z;
  k.cam(...key(t, [[LUKK, [0, -96, 0.8]], [LUKK + 0.2, [0, -84, 0.82]], [KLIKK, [0, 46, 1.34]], [FLY, [0, 46, 1.36]], [FLY + 0.46, [win[0], win[1], 4.5]], [SLUTT, [win[0], win[1], 4.8], ease.jevn]])); const v = k.view;
  c.fillStyle = '#2A3069'; c.fillRect(v.l, v.t, v.w, v.h); if (fly > 0) lysende(c, () => lys(c, win[0], win[1], 300, '#FFB86A', 0.2));
  const peek = span(t, LUKK + 0.02, 21.78, 0.16);
  hotell(k, 0, HY2, { z: Z, lys: 1, dor: 1 - shut, look: [0, 0.9], brow: -0.4, kinn: 1, kl: [2, 15], pust: (0.5 + 0.5 * Math.sin(t * 3)) * (1 - fly), vri: Math.sin(t * 9) * 0.12 * (1 - fly), inni: (q) => { const X = mix(-6, 20, ramp(t, 21.52, 21.82)); k.snack(hero, X, -6, { size, mien: t < 21.55 ? 'stirr' : 'gisp', look: [0.05, 0.1], face: 0, anchor: false, rot: 0.08 * (1 - peek) }); skjerf(q, char, X, -6, size, t); hanske(q, 50 - 8 * ramp(t, 21.5, 21.72), -13, 0.44, { pose: 'flat', rot: -1.45 + 0.2 * Math.sin(t * 12) * span(t, 21.5, 22, 0.1) }); } });
  // hanskene: skyver, og klapper den på plass
  const soft = ramp(t, LUKK + 0.3, LUKK + 0.6) * (1 - ramp(t, 22.5, 22.68)); if (soft > 0 && fly < 0.3) for (const d of [-1, 1]) { const tap = hop(t, KLIKK + 0.02, KLIKK + 0.3), x = d * mix(HOTELL.dor.w * 0.47 * Z + 26, 34, shut) + d * tap * 16; hanske(c, x, HY2 - 64 + (1 - soft) * 140, 0.95, { pose: 'flat', rot: d * -0.32, flip: -d }); }
  // snøen de sto i, med alle sporene inn. Ingen ut
  c.beginPath(); c.moveTo(v.l, v.b + 10); c.lineTo(v.l, HY2 - 4); c.quadraticCurveTo(-240, HY2 - 18, -130, HY2 + 4); c.quadraticCurveTo(0, HY2 + 12, 130, HY2 + 4); c.quadraticCurveTo(250, HY2 - 18, v.r, HY2 - 2); c.lineTo(v.r, v.b + 10); c.closePath(); fill(c, '#E3E2F4', 5.5);
  if (fly < 0.5) { lysende(c, () => lys(c, 0, HY2 + 20, 190, '#FFB45E', 0.6 * (1 - shut) + 0.12, 60)); for (let i = 0; i < 12; i++) { const a = i / 12, x = -150 + a * 136 + (i % 2) * 11, y = HY2 + 84 - a * 74 + (i % 2) * 5; disc(c, x, y, 7 - a * 2, '#AFB6DB', 0, 4 - a * 1.4); disc(c, -x + 6, y + 6, 7 - a * 2, '#AFB6DB', 0, 4 - a * 1.4); } }
  // seks låser til, formet som hjerter
  for (let i = 0; i < 6; i++) { const a = KLIKK + 0.14 + i * 0.1, q = ramp(t, a, a + 0.2, ease.sprett); if (q <= 0) continue; const y = HY2 - 158 + i * 27, turn = (1 - ramp(t, a + 0.05, a + 0.25, ease.ut)) * 1.5 * (i % 2 ? 1 : -1); put(c, 0, y, () => { line(c, 10.5, IN, -21, 0, 21, 0); line(c, 4.4, '#EFC56A', -21, 0, 21, 0); heart(c, 0, 0, 13.5, H.messing, 4.6); put(c, 0, -1, () => { c.fillStyle = IN; c.beginPath(); c.arc(0, -1.6, 2.8, 0, TAU); c.fill(); c.fillRect(-1.3, -1, 2.6, 7); }, turn); }, 0, q); }
  // det minste vinduet: den siste i rekka. Den ser på oss
  if (fly > 0.02) {
    const [wx, wy] = win, r = 16.5 * Z, up = ramp(t, 22.98, 23.24, ease.sprett), sz = 42, y = wy + 1 + (71 - bodyOf(char).fy) * sz / 142 + (1 - up) * 44, tilt = 0.13 * ramp(t, 23.4, 23.55);
    c.save(); c.beginPath(); c.arc(wx, wy, r, 0, TAU); c.clip(); c.fillStyle = H.varm; c.fillRect(wx - r, wy - r, 2 * r, 2 * r); k.snack(hero, wx, y, { size: sz, mien: t < 23.42 ? 'stirr' : 'skeptisk', anchor: false, face: 0, rot: tilt }); skjerf(c, char, wx, y, sz, t, { rot: tilt }); c.restore(); c.beginPath(); c.arc(wx, wy, r, 0, TAU); ink(c, 4);
    iris(k, 1 - key(t, [[23.12, 0], [23.38, 0.39], [23.76, 0.43], [23.95, 1, ease.inn]]), wx, wy + 1);
  }
  if (fly < 1) faded(c, 1 - fly, () => snow(k, { n: 60, wind: -30 }));
}
