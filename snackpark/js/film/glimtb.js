// Glimt B: hoppene deres henger igjen på himmelen. Et av båndene fører helt opp, og der ligger noen og sover.
//
//   båndene   alle sine, i sine egne farger. Vi følger ett av dem opp, og opp
//   dyna      toppen av skyene er et lappeteppe. Det går opp og ned
//   foten     en stråle stikker ut. Den er kald
//   hanskene  kommer opp over kanten, ser dyna, og klarer ikke å la være
import { TAU, WH, ease, ramp, span, key, hop, hash, clamp, mix, put, ink, box, disc, line, faded, heart, zzz, snow } from './kit.js';
import { stempel, lys, lysende, fokk } from './kveld.js';
import { hanske } from './hotell.js';
import { TON, hvelv, skyhav, sky, dyna, nattlua } from './skyer.js';
import { glo } from '../sky-art.js';

const OPPE = 2.75, FOT = 3.55, KALD = 4.35, INN = 4.86, HAND = 5.12, STELL = 5.55, SLUTT = 6.5, TOPP = -1500;

const kamY = (t) => key(t, [[0, 20], [0.35, 10], [OPPE, TOPP + 26, ease.innut], [HAND - 0.1, TOPP + 26], [STELL + 0.1, TOPP + 44]]);

export default {
  id: 'glimtb', name: 'Noen sover', seconds: SLUTT, glimt: true, lines: [],
  sounds: [
    [0.15, 'svusj', { d: 0.9, hoy: 0.7 }], ...[0, 1, 2, 3, 4].map((i) => [0.35 + i * 0.42, 'glitter']), [2.5, 'poff'], [2.95, 'snork', { hoy: 0.6 }], [FOT + 0.05, 'plopp', { hoy: 0.8 }], ...[0, 1, 2].map((i) => [FOT + 0.32 + i * 0.13, 'tikk', { hoy: 1.3 }]), [KALD, 'klokke', { m: 91, g: 0.4 }], ...[0, 1, 2, 3].map((i) => [KALD + 0.12 + i * 0.09, 'tikk', { hoy: 1.8 }]), [INN, 'svusj', { d: 0.25, hoy: 1.5 }], [INN + 0.16, 'plopp', { hoy: 0.6 }],
    [HAND, 'poff'], [STELL, 'svusj', { d: 0.3, hoy: 0.8 }], [STELL + 0.36, 'dunk'], [STELL + 0.56, 'dunk'], [6.18, 'varm'],
  ],
  draw(k) { const { t } = k, y = kamY(t); k.shake(STELL + 0.36, 0.15, 3); k.cam(key(t, [[0, 0], [1.5, 40], [OPPE, 0], [FOT, 24], [INN, 40], [HAND + 0.2, 0]]), y, key(t, [[0, 1.02], [1.2, 1.1], [OPPE, 0.84], [FOT + 0.2, 0.9], [INN, 0.91], [HAND + 0.2, 0.86], [SLUTT, 0.9]])); himmel(k); if (k.view.t < TOPP + 420) senga(k); },
};

// Et bånd av nordlys: smale striper som er sterkest nederst. at(u) gir punktet, fra..til er hvor mye av det som er tegnet
function band(k, id, f, at, til, h, a, n = 54) {
  const { c, t, view: v } = k, paint = (q) => { const g = q.createLinearGradient(0, 0, 0, 100); g.addColorStop(0, f + '00'); g.addColorStop(0.55, f + '55'); g.addColorStop(0.93, f + 'DD'); g.addColorStop(1, f + '30'); q.fillStyle = g; q.fillRect(0, 0, 8, 100); };
  lysende(c, () => { let [px, py] = at(0); for (let i = 1; i <= n; i++) { const u = i / n * til, [x, y] = at(u), w = Math.abs(x - px) + 1.2, H = h * (0.72 + 0.28 * Math.sin(u * 17 + t * 1.7 + id)) * Math.min(1, u * 9, (til - u) * 14 + 0.25); if (Math.min(y, py) - H < v.b && Math.max(y, py) > v.t && Math.max(x, px) > v.l && Math.min(x, px) < v.r) stempelStrip(c, f, paint, Math.min(x, px), (y + py) / 2 - H, w, H, a * (0.7 + 0.3 * Math.sin(u * 41 + t * 2.3 + id * 2))); px = x; py = y; } });
  c.beginPath(); for (let i = 0; i <= n; i++) { const p = at(i / n * til); c[i ? 'lineTo' : 'moveTo'](p[0], p[1] - 3); } faded(c, 0.5 * a, () => ink(c, 9, f)); faded(c, 0.95 * a, () => ink(c, 3, WH)); // kanten man kan stå på
}
const stempelStrip = (c, f, paint, x, y, w, h, a) => put(c, x, y, () => stempel(c, `band${f}`, 0, 0, 8, 100, paint, a, 1), 0, w / 8, h / 100);

// Veien opp: den siste sitt bånd, bue etter bue. Det er den siste som har hoppet lengst
const VEI = (u) => [Math.sin(u * 8.4 - 0.9) * mix(330, 150, u), 150 - u * 1560 - Math.abs(Math.sin(u * 16.8)) * 40];
function himmel(k) {
  const { t, c, n } = k, v = k.view, hero = n - 1, f = glo(k.cast[hero].char), farge = (i) => glo(k.cast[(hero + 1 + i) % n].char);
  hvelv(k, 'natt', 'natt', 0, TOPP - 260, 120, 0.9); lysende(c, () => { for (let i = 0; i < 6; i++) lys(c, (i % 2 ? 1 : -1) * (180 + hash(i) * 160), 40 - i * 250, 470, ['#2BC7A0', '#8A5CF0', '#2B9BD0'][i % 3], 0.24, 300); });
  c.fillStyle = '#FFF6DC'; c.beginPath(); for (let i = 0; i < 260; i++) { const x = (hash(i) - 0.5) * 1700, y = 260 - hash(i + 300) * 2300, r = 0.9 + hash(i + 50) ** 3 * 2.4; if (x < v.l || x > v.r || y < v.t || y > v.b) continue; c.moveTo(x + r, y); c.arc(x, y, r, 0, TAU); } faded(c, 0.9, () => c.fill());
  // alle båndene de har laget i kveld. Er dere få, har hver av dere flere
  for (let i = 0; i < 13; i++) { const y0 = 130 - i * 98 - hash(i + 5) * 40, x0 = -640 + hash(i + 11) * 280, w = 620 + hash(i + 2) * 420, b = 70 + hash(i + 8) * 90, d = i % 2 ? 1 : -1; if (y0 - 330 > v.b || y0 + 60 < v.t) continue; band(k, i, farge(i), (u) => [d * (x0 + u * w), y0 - Math.sin(u * Math.PI) * b - Math.sin(u * 9 + t * 0.5 + i) * 9], 1, 78 + hash(i) * 44, 0.62, 34); }
  const q = clamp((180 - kamY(t)) / 1560), tip = VEI(q); band(k, 40, f, VEI, q, 150, 1, 88);
  if (t < 2.7) { const [x, y] = tip; lysende(c, () => { lys(c, x, y, 110, f, 0.9); lys(c, x, y, 34, '#FFFFFF', 1); }); for (let i = 0; i < 9; i++) { const u = clamp(q - 0.012 * (i + 1)), [a, b] = VEI(u), z = 1 - i / 9; disc(c, a + (hash(i) - 0.5) * 40, b + i * 5 + hash(i + 4) * 20, 3.6 * z, WH); } put(c, x, y, () => { for (let i = 0; i < 4; i++) { const A = i / 4 * TAU; c.beginPath(); c.moveTo(Math.cos(A) * 19, Math.sin(A) * 19); c.quadraticCurveTo(0, 0, Math.cos(A + TAU / 4) * 19, Math.sin(A + TAU / 4) * 19); c.lineTo(0, 0); c.fillStyle = WH; c.fill(); } }, t * 2.6); }
  for (let i = 0; i < 9; i++) { const y = -180 - i * 138, d = i % 2 ? 1 : -1; sky(c, d * (300 + hash(i) * 260) - (d > 0 ? 0 : 40), y, 210 + hash(i + 3) * 130, 'natt', i % 4, { strek: 0, a: 0.8, flip: d }); }
}

// ---------------------------------------------------------------- og der oppe
function senga(k) {
  const { t, c } = k, v = k.view, Y = TOPP + 235, pust = 0.5 - 0.5 * Math.cos((t - 0.35) * 2.5), tuck = ramp(t, STELL, STELL + 0.3) , pat = hop(t, STELL + 0.3, STELL + 0.44) + hop(t, STELL + 0.5, STELL + 0.64), lift = pust * 30;
  const warm = 0.62 + 0.14 * pust; lysende(c, () => { lys(c, -40, Y - 120, 640, '#FFB45E', 0.55 * warm, 380); lys(c, 0, Y - 40, 420, '#FFE08A', 0.5 * warm, 260); }); // noen lyser der inne
  const bunn = Y + 250, over = { ...k, view: { ...v, b: Math.min(v.b, bunn) } }; skyhav(over, Y - 74, 'natt', { r: 52, seed: 7, strek: 0, shift: t * 6, fjes: 2 });
  // lua, stor som en fjelltopp, og litt av panna
  put(c, -262, Y - 186 - lift * 1.25, () => { disc(c, 6, 60, 150, '#FFD257', 0, 118); c.beginPath(); c.ellipse(6, 60, 150, 118, 0, 0, TAU); ink(c, 7, '#8A3F3A'); put(c, 0, -34, () => nattlua(c, 0, 0, 2.3, 0.14 + 0.02 * Math.sin(t * 2.5)), 0, -1, 1); }, -0.05);
  // foten: en stråle med tær
  const ut = ramp(t, FOT, FOT + 0.24, ease.sprett) * (1 - ramp(t, INN, INN + 0.14, ease.inn)), shake = t > KALD && t < INN + 0.1 && !k.calm ? Math.sin(t * 70) * 5 : 0, blue = ramp(t, KALD, KALD + 0.3);
  if (ut > 0.01) put(c, 300 + shake, Y - 96, () => { const L = 132 * ut, gul = blue > 0 ? (blue > 0.55 ? '#D9DDB8' : '#EFD98C') : '#FFCB4A'; line(c, 74, '#1D1A2B', -90, 8, L - 26, -4); line(c, 62, gul, -90, 8, L - 26, -4);
    put(c, L, -8, () => { box(c, -34, -46, 62, 88, 30, gul, 7); for (let i = 0; i < 4; i++) { const w = t < KALD ? Math.sin(t * 13 - i * 0.9) * 0.3 : -0.4 * blue, big = i === 0; put(c, 22, -34 + i * 23 - (big ? 3 : 0), () => { disc(c, 13, 0, big ? 17 : 12.5, gul, 6.4, big ? 14 : 11); disc(c, 19, -2, big ? 7 : 5, '#FFF3C4', 0, big ? 5 : 4); }, w); } box(c, -36, -34, 56, 66, 26, gul); if (blue > 0.3) faded(c, blue, () => { for (const [a, b] of [[-22, -20], [-4, -4], [-20, 12], [4, 18], [-38, 2]]) { c.beginPath(); c.moveTo(a - 5, b); c.quadraticCurveTo(a, b - 6, a + 5, b); ink(c, 3, '#8FA0C8'); } }); }, -0.06); }, -0.2, 1.22); // og så gåsehud
  // ett snøfnugg, og det treffer
  { const u = clamp((t - 3.85) / (KALD - 3.85)); if (u > 0 && t < KALD + 0.25) put(c, 420 - (1 - u) * 60 + Math.sin(u * 7) * 14, Y - 420 + 262 * u, () => { for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, x = Math.cos(a), y = Math.sin(a); line(c, 4.6, WH, 0, 0, x * 17, y * 17); line(c, 3.4, WH, x * 11, y * 11, x * 11 - y * 6 + x * 5, y * 11 + x * 6 + y * 5); line(c, 3.4, WH, x * 11, y * 11, x * 11 + y * 6 + x * 5, y * 11 - x * 6 + y * 5); } }, t * 1.4, 1 - ramp(t, KALD, KALD + 0.25) + 0.001); }
  dyna(c, 14, Y + 30, 1.06, pust);
  put(c, 60, Y - 350 - lift, () => zzz(c, 0, 0, t, 15), 0, 3);
  // hanskene. De skulle egentlig bare klatre
  const h = ramp(t, HAND, HAND + 0.2, ease.sprett), oi = span(t, HAND + 0.24, STELL, 0.08);
  for (const d of [-1, 1]) { const hx = key(t, [[HAND, d * 250], [STELL - 0.04, d * 250], [STELL + 0.22, d * 196], [STELL + 0.7, d * 208]]), hy = Y + 86 - 78 * h - oi * 26 - tuck * 38 + pat * 24 + (d > 0 ? 6 : 0); if (h > 0) { put(c, 0, 0, () => hanske(c, hx, hy, 1.75, { pose: oi > 0.4 ? 'apen' : t < STELL ? 'grip' : 'flat', rot: d * (oi > 0.4 ? 0.25 : t < STELL ? 0.05 : -0.55 + 0.5 * pat), flip: -d })); } }
  if (tuck > 0) { faded(c, tuck, () => { for (const d of [-1, 1]) { c.beginPath(); c.moveTo(d * 330, Y - 2); c.quadraticCurveTo(d * 230, Y + 24 + pat * 8, d * 90, Y + 6); ink(c, 5, 'rgba(42,42,85,.45)'); } }); }
  skyhav(over, Y + 52, 'natt', { r: 62, seed: 3, shift: -t * 9, fjes: 3 }); if (v.b > bunn) { c.save(); c.scale(1, -1); skyhav({ ...k, view: { ...v, t: -v.b, b: -bunn + 6 } }, -bunn - 40, 'natt', { r: 56, seed: 5, shift: t * 5, fjes: 0 }); c.restore(); } if (h > 0 && h < 1.2) for (const d of [-1, 1]) fokk(c, d * 250, Y + 74, (t - HAND) / 0.5, 60, TON.natt.lys, 1.5);
  if (t > 6.05) { const u = ramp(t, 6.05, 6.3, ease.sprett); heart(c, 0, Y - 60 - 30 * ramp(t, 6.05, 6.5), 26 * u, '#FF8FA3', 6); } snow(k, { n: 26, wind: 10, speed: 26, size: 1.2, alpha: 0.8 });
}
