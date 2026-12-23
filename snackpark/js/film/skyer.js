// Over skyene, til film 8 og 9 og glimt B: skyhavet, sola, den trøtte månen, dyna, sauene, og døra sett bakfra.
//
// Alt som står stille, stemples (se kveld.js), én gang for hver farge på himmelen: 'storm', 'natt', 'rosa' og 'gull'.
// Her oppe er strekene mykere enn nede på jorda (SK), og det er nesten ikke noe rødt, bortsett fra skoene til døra.
//
//   sola(c, x, y, r, t, opts)     (x, y) er midten
//     vaken   0..1 hvor åpne øynene er. look [-1..1, -1..1]. munn: 'smil' 'gjesp' 'stum' 'sov'. prat: true mens den snakker
//     lue     0..1 nattlua. pute: 0..1 merkene etter puta på kinnet. bust: 0..1 hvor bustete strålene er. straaler: 0..1 hvor langt de er ute
import { TAU, IN, YE, RD, WH, clamp, mix, hash, ramp, ease, ink, fill, box, disc, line, poly, put, faded, heart } from './kit.js';
import { stempel, lys, lysende } from './kveld.js';
import { gradient, stars, moon } from './steder.js';

export const SK = '#2A2A55';
export const TON = {
  storm: { himmel: ['#14183A', '#232B57', '#414C7C'], lys: '#7480AE', midt: '#5E6998', skygge: '#4A5584', strek: '#2C3560', fjell: '#39436F', frost: '#7F8BB8' },
  natt:  { himmel: ['#0E1238', '#1F2A66', '#4A5AA6'], lys: '#A3B4EC', midt: '#8497DA', skygge: '#6B7DC4', strek: '#36458F', fjell: '#3B4A94', frost: '#AFBFF0' },
  rosa:  { himmel: ['#5E4C9C', '#BE86BC', '#FFB9BE'], lys: '#FFE6E8', midt: '#F8C9D8', skygge: '#E2A6C6', strek: '#8E5C96', fjell: '#A077B4', frost: '#FCE0E6' },
  gull:  { himmel: ['#58B0E6', '#FFDFA6', '#FFF3C6'], lys: '#FFFAEA', midt: '#FFEBC0', skygge: '#FFCF94', strek: '#C97F52', fjell: '#C79AA8', frost: '#FFF6E0' },
};

// ---------------------------------------------------------------- skyene
const lokk = (c, x, y, s, f) => { // et sovende fjes
  faded(c, 0.7, () => { for (const d of [-1, 1]) disc(c, x + d * 11 * s, y + 5 * s, 4 * s, '#FF9FB4', 0, 2.8 * s); });
  for (const d of [-7, 7]) { c.beginPath(); c.moveTo(x + (d - 3.4) * s, y); c.quadraticCurveTo(x + d * s, y + 4 * s, x + (d + 3.4) * s, y); ink(c, 2.6 * s, f); } c.beginPath(); c.moveTo(x - 2.4 * s, y + 6 * s); c.quadraticCurveTo(x, y + 8.6 * s, x + 2.4 * s, y + 6 * s); ink(c, 2.4 * s, f);
};
const HAV = 900; // så bred er en bit av skyhavet. Den går rundt
// Ett lag av skyhavet. (0) er toppen, r er hvor store ryggene er. strek: 0 når det er så langt borte at det ikke har kant
function hav(q, R, r, seed, strek, fjes) {
  const n = Math.round(HAV / (r * 1.2)), at = (i) => [(i + 0.5) / n * HAV, r * 0.9 + Math.sin(i / n * TAU + seed) * r * 0.24 + hash(i + seed) * r * 0.42, r * (0.8 + hash(i + seed * 3) * 0.42)];
  const all = (g, dx, dy, u, f) => { q.fillStyle = f; q.beginPath(); for (let i = -2; i < n + 2; i++) { const j = (i % n + n) % n, [x, y, R0] = at(j), X = x + (i - j) / n * HAV; q.moveTo(X + dx + R0 * u + g, y + dy + R0 * 0.2); q.arc(X + dx, y + dy + R0 * 0.2, R0 * u + g, 0, TAU); } q.fill(); };
  if (strek) all(strek, 0, 0, 1, R.strek); all(0, 0, 0, 1, R.skygge); all(0, -r * 0.05, r * 0.14, 0.92, R.midt); all(0, -r * 0.16, r * 0.02, 0.68, R.lys);
  const g = q.createLinearGradient(0, r * 0.95, 0, r * 1.7); g.addColorStop(0, R.midt + '00'); g.addColorStop(1, R.midt); q.fillStyle = g; q.fillRect(-9, r * 0.95, HAV + 18, r * 4);
  for (let i = 0; i < fjes; i++) { const [x, y, R0] = at((i * 3 + seed) % n); lokk(q, x - R0 * 0.1, y + R0 * 0.02, R0 / 34, R.strek); }
}
// y: hvor høyt ryggene når. ton: navnet på fargen, eller ['rosa', 'gull', 0..1]. shift: hvor langt vi har flyttet oss
export function skyhav(k, y, ton, { r = 60, seed = 1, strek = 4, shift = 0, fjes = 3 } = {}) {
  const { c, view: v } = k, [a, b, q] = Array.isArray(ton) ? ton : [ton, ton, 0], tall = r * 3;
  if (y > v.b) return;
  const one = (n, al) => { if (al <= 0) return; for (let X = Math.floor((v.l + shift) / HAV) * HAV - shift; X < v.r; X += HAV) put(c, X, y, () => stempel(c, `hav${n}${r}|${seed}|${strek}`, 0, -strek - 6 - r * 0.3, HAV + 1, tall, (g) => hav(g, TON[n], r, seed, strek, fjes), al, 1.5)); if (y + tall < v.b) faded(c, al, () => { c.fillStyle = TON[n].midt; c.fillRect(v.l, y + tall - 1.5, v.w, v.b - y - tall + 2); }); };
  one(a, q >= 1 ? 0 : 1); one(b, q);
}
// En sky som svever for seg selv. (x, y) er midt på undersida, w er bredden
export function sky(c, x, y, w, ton, seed = 1, { fjes = true, strek = 4, a = 1, flip = 1 } = {}) {
  const paint = (q, R) => {
    const n = 5, h = 44, L = Array.from({ length: n }, (_, i) => { const u = i / (n - 1), r = h * (0.38 + 0.36 * Math.sin(Math.PI * (0.12 + u * 0.76)) + hash(seed + i) * 0.13); return [-40 + u * 80, -r * 0.9, r]; });
    const all = (g, dx, dy, u, f) => { q.fillStyle = f; q.beginPath(); for (const [X, Y, r] of L) { q.moveTo(X + dx + r * u + g, Y + dy); q.arc(X + dx, Y + dy, r * u + g, 0, TAU); } q.roundRect(-55 + dx - g, -17 + dy - g, 110 + 2 * g, 17 + 2 * g, 8 + g); q.fill(); };
    if (strek) all(strek, 0, 0, 1, R.strek); all(0, 0, 0, 1, R.skygge); q.save(); q.beginPath(); for (const [X, Y, r] of L) { q.moveTo(X + r, Y); q.arc(X, Y, r, 0, TAU); } q.roundRect(-55, -17, 110, 17, 8); q.clip(); all(0, 0, -6, 1, R.midt); all(0, -2, -14, 0.92, R.lys); q.restore();
    if (fjes) lokk(q, 2, -21, 1, R.strek);
  };
  const [p, b, q] = Array.isArray(ton) ? ton : [ton, ton, 0], u = w / 120;
  put(c, x, y, () => { for (const [n, al] of [[p, q >= 1 ? 0 : 1], [b, q]]) stempel(c, `sky${n}${seed}${fjes}${strek}`, -72, -76, 72, 10, (g) => paint(g, TON[n]), al * a, 2.6); }, 0, u * flip, u);
}
// En fjelltopp som stikker opp av skyene, som en øy. (x, y) er foten
export function topp(c, x, y, w, h, ton, seed = 1) {
  const [p, b, q] = Array.isArray(ton) ? ton : [ton, ton, 0], j = (i) => (hash(seed + i) - 0.5) * 7;
  const paint = (g, R) => { poly(g, R.fjell, 0, -50, 0, -30 + j(1), -52, -13, -64, j(2), -100, 12, -70, 25 + j(3), -56, 50, 0); poly(g, R.frost, 0, j(2), -100, 12, -70, 19, -62, 10, -56, 4, -68, -4, -52, -10, -63, -19, -49, -13, -64); };
  put(c, x, y, () => { for (const [n, al] of [[p, q >= 1 ? 0 : 1], [b, q]]) stempel(c, `topp${n}${seed}`, -54, -104, 54, 2, (g) => paint(g, TON[n]), al, 3); }, 0, w / 100, h / 100);
}
// Himmelen, der en ny farge kommer ovenfra og ned. q: 0..1
const HEX = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)), blend = (a, b, q) => `rgb(${mix(HEX(a), HEX(b), clamp(q)).map(Math.round)})`;
export function hvelv(k, a, b = a, q = 0, y0 = -290, y1 = 90, stjerner = 0) {
  gradient(k, [0, 0.55, 1].map((s, i) => [s, blend(TON[a].himmel[i], TON[b].himmel[i], q * 2.4 - i * 0.7)]), y0, y1); if (stjerner > 0) stars(k, 60, y1 - 60, stjerner);
}

// ---------------------------------------------------------------- sola
const KANT = '#8A3F3A'; // streken rundt sola: varm, så den ikke ser klippet ut
function luaTil(q) { // nattlua, med brettekanten i (0, 0). Samme lue som døra og alle på hotellet
  q.beginPath(); q.moveTo(-60, 0); q.bezierCurveTo(-54, -66, 14, -86, 52, -60); q.bezierCurveTo(84, -44, 100, -16, 94, 22); q.quadraticCurveTo(80, -12, 58, 2); q.closePath(); fill(q, '#8FA8E8', 5); q.save(); q.clip(); faded(q, 0.3, () => disc(q, 6, 10, 74, '#5E78C8', 0, 34)); q.restore();
  q.fillStyle = '#FFF1B8'; for (const [a, b, r] of [[-34, -26, 5], [-6, -52, 6], [12, -22, 5], [42, -40, 5.5], [70, -20, 4.6]]) { q.beginPath(); q.arc(a, b, r, 0, TAU); q.fill(); }
  disc(q, 94, 28, 13, WH, 5); box(q, -70, -13, 138, 25, 12.5, WH, 5); faded(q, 0.5, () => { for (let i = 0; i < 7; i++) line(q, 3, '#C6CDEA', -54 + i * 18, -4, -58 + i * 18, 5); });
}
export const nattlua = (c, x, y, s, rot = 0) => put(c, x, y, () => stempel(c, 'sollue', -80, -90, 114, 48, luaTil, 1, 2.6), rot, s);
export function sola(c, x, y, r, t, { vaken = 1, look = [0, 0], munn = 'smil', prat = false, lue = 0, pute = 0, bust = 0, straaler = 1, rot = 0, klem = 1, lysstyrke = 1, tarer = 0 } = {}) {
  if (lysstyrke > 0) lysende(c, () => { lys(c, x, y, r * 3.1, '#FFB45E', 0.34 * lysstyrke); lys(c, x, y, r * 1.9, '#FFE08A', 0.4 * lysstyrke); });
  put(c, x, y, () => {
    // strålene: tykke, runde og myke, som fingre. De bustete spriker hver sin vei
    if (straaler > 0.02) { const N = 16, ray = () => { c.beginPath(); for (let i = 0; i < N; i++) { const a = i / N * TAU + t * 0.05, w = Math.sin(t * 1.5 + i * 2.2) * 0.035 + bust * (hash(i + 5) - 0.5) * 0.36, l = (i % 2 ? 1.36 : 1.5) * (1 + bust * (hash(i + 9) - 0.5) * 0.3); c.moveTo(Math.cos(a) * r * 1.12, Math.sin(a) * r * 1.12); const e = mix(1.12, l, straaler); c.quadraticCurveTo(Math.cos(a) * r * mix(1.12, l, 0.5), Math.sin(a) * r * mix(1.12, l, 0.5), Math.cos(a + w) * r * e, Math.sin(a + w) * r * e); } }; ray(); ink(c, r * 0.17 + 7, KANT); ray(); ink(c, r * 0.17, '#FFC641'); }
  });
  put(c, x, y, () => {
    const s = r / 100; c.scale(s, s);
    stempel(c, 'solkropp', -106, -106, 106, 106, (q) => { const g = q.createRadialGradient(-22, -34, 8, 0, 0, 102); g.addColorStop(0, '#FFF6C0'); g.addColorStop(0.5, '#FFDB62'); g.addColorStop(1, '#FFB23C'); q.beginPath(); q.arc(0, 0, 100, 0, TAU); fill(q, g, 0); }, 1, 3.4); c.beginPath(); c.arc(0, 0, 100, 0, TAU); ink(c, Math.max(4.4, 5.5 / s) * Math.min(1, s * 1.4), KANT);
    const [lx, ly] = [look[0] * 11, look[1] * 11]; c.translate(lx, ly);
    for (const d of [-1, 1]) disc(c, d * 54, 21, 15, '#FF9468', 0, 10.5);
    if (pute > 0.02) faded(c, pute, () => { for (const [a, b, e, f] of [[-84, 2, -52, 12], [-86, 17, -48, 27], [-80, 33, -50, 42]]) { c.beginPath(); c.moveTo(a, b); c.quadraticCurveTo((a + e) / 2, (b + f) / 2 - 5, e, f); ink(c, 4.4, '#E8703E'); } heart(c, -62, 58, 8, '#F0824A', 0); }); // merkene etter puta
    const blink = (t + 0.6) % 3.7 < 0.14 && vaken > 0.6 && munn !== 'stum', o = blink ? 0.03 : vaken;
    for (const d of [-1, 1]) {
      const ex = d * 33, ey = -9; if (o < 0.12) { c.beginPath(); c.moveTo(ex - 14, ey); c.quadraticCurveTo(ex, ey + 12, ex + 14, ey); ink(c, 5.4); for (const q of [-9, 0, 9]) line(c, 3.6, IN, ex + q, ey + (q ? 4 : 6), ex + q * 1.35, ey + (q ? 10 : 13)); continue; }
      disc(c, ex, ey, 10.5, IN, 0, 15.5 * Math.min(1, 0.35 + o)); disc(c, ex + 3.6, ey - 5.5, 3.9, WH); disc(c, ex - 3.4, ey + 5.5, 1.9, WH);
      if (o < 0.95) { const low = mix(6, -17, o); c.save(); c.beginPath(); c.ellipse(ex, ey - 1, 14.5, 19, 0, 0, TAU); c.clip(); c.fillStyle = '#FFDE72'; c.fillRect(ex - 16, ey - 22, 32, 22 + low); line(c, 5.4, IN, ex - 15, ey + low, ex + 15, ey + low); c.restore(); }
      line(c, 5, '#D98A34', ex - 11, ey - 27 - 4 * o + (d > 0 ? -1 : 2), ex + 11, ey - 27 - 4 * o + (d > 0 ? 2 : -1));
      if (tarer > 0.02) { const q = (t * 0.5 + (d > 0 ? 0.5 : 0)) % 1; faded(c, tarer * Math.sin(q * Math.PI), () => disc(c, ex + d * 8, ey + 18 + q * 36, 4.6, '#BFEAFB', 2.6, 7)); }
    }
    if (prat) { const m = 7 + Math.abs(Math.sin(t * 10.5)) * 13; c.beginPath(); c.moveTo(-19, 23); c.quadraticCurveTo(0, 29, 19, 23); c.quadraticCurveTo(17, 23 + m * 1.7, 0, 23 + m * 1.7); c.quadraticCurveTo(-17, 23 + m * 1.7, -19, 23); c.closePath(); fill(c, '#A83232', 4.6); }
    else if (munn === 'gjesp') { disc(c, 0, 37, 17, '#A83232', 5, 23); disc(c, 0, 50, 10, '#FF8FA3', 0, 7); }
    else if (munn === 'stum') disc(c, 0, 30, 6, '#A83232', 4.4, 7);
    else if (munn === 'sov') { c.beginPath(); c.moveTo(-9, 25); c.quadraticCurveTo(0, 32, 9, 25); ink(c, 5); }
    else { c.beginPath(); c.moveTo(-21, 21); c.quadraticCurveTo(0, 47, 21, 21); ink(c, 5.6); for (const d of [-1, 1]) line(c, 4.6, IN, d * 25, 18, d * 19, 23); }
    c.translate(-lx, -ly); if (lue > 0.02) nattlua(c, 8, -74, lue * 1.12, -0.06 + Math.sin(t * 1.4) * 0.02);
  }, rot, 2 - klem, klem);
}

// ---------------------------------------------------------------- månen, som skulle vært hjemme for lenge siden
// lokk: 0..1 hvor igjen øynene er. pek: 0..1 hånda. gjesp: 0..1. ringer: 0..1 under øynene. blek: 0..1 på vei ut av himmelen om dagen
export function maanen(k, x, y, r, { lokk: ned = 0.5, pek = 0, gjesp = 0, ringer = 1, rot = 0, look = [0, 0], blek = 0 } = {}) {
  const { c, t } = k; if (!blek) lysende(c, () => lys(c, x, y, r * 2.7, '#C9D2FF', 0.5));
  put(c, x, y, () => {
    const s = r / 100; c.scale(s, s); const L = 2.2 / Math.sqrt(s);
    if (pek > 0.02) put(c, 92, 26, () => { for (const [w, f] of [[27, SK], [17, '#FFF1D6']]) { c.beginPath(); c.moveTo(-14, 26); c.quadraticCurveTo(24, 30, 34, -10); ink(c, w, f); } put(c, 37, -26, () => { const seg = (g, f) => { line(c, 14 + g, f, -13, 0, -17, -44); line(c, 13 + g, f, -10, 10, -34, -2); box(c, -22 - g / 2, -13 - g / 2, 45 + g, 34 + g, 14, f); }; seg(9, SK); seg(0, '#FFF1D6'); for (const a of [-1, 10]) line(c, 3.4, '#D9BE94', a, -9, a, 3); }, 0.12 + 0.07 * Math.sin(t * 7)); }, 0, pek);
    disc(c, 0, 0, 100, '#FFF1D6', 5 * L); for (const [a, b, q] of [[-48, -44, 19], [54, -34, 11], [22, 66, 12]]) disc(c, a, b, q, '#F0D8AE');
    const lx = look[0] * 12, ly = look[1] * 10; c.translate(lx, ly);
    if (ringer > 0) faded(c, ringer, () => { for (const d of [-1, 1]) { c.beginPath(); c.moveTo(d * 36 - 22, 3); c.quadraticCurveTo(d * 36, 38, d * 36 + 22, 3); c.quadraticCurveTo(d * 36, 18, d * 36 - 22, 3); fill(c, '#B79AC0'); c.beginPath(); c.moveTo(d * 36 - 15, 17); c.quadraticCurveTo(d * 36, 32, d * 36 + 15, 17); ink(c, 3.4 * L * 0.7, '#8F74A2'); } });
    for (const d of [-1, 1]) { const ex = d * 36, ey = -5; if (ned > 0.93) { c.beginPath(); c.moveTo(ex - 16, ey); c.quadraticCurveTo(ex, ey + 13, ex + 16, ey); ink(c, 4.8 * L * 0.7); continue; } disc(c, ex, ey, 19, WH, 4.4 * L * 0.7); c.save(); c.beginPath(); c.arc(ex, ey, 18, 0, TAU); c.clip(); disc(c, ex + look[0] * 6, ey + 4 + look[1] * 6, 8, IN); disc(c, ex + 3 + look[0] * 6, ey + 1 + look[1] * 6, 2.6, WH); const low = ey - 19 + 38 * ned; c.fillStyle = '#F3DDB4'; c.fillRect(ex - 22, ey - 24, 44, low - ey + 24); line(c, 4.6 * L * 0.7, IN, ex - 20, low, ex + 20, low); c.restore(); c.beginPath(); c.arc(ex, ey, 19, 0, TAU); ink(c, 4.4 * L * 0.7); line(c, 4 * L * 0.7, '#A98A72', ex - 13, ey - 27 - d * 4, ex + 13, ey - 27 + d * 4); }
    if (gjesp > 0.05) disc(c, 0, 40, 9 + 9 * gjesp, '#7C3A4A', 4.4 * L * 0.7, 5 + 21 * gjesp); else { c.beginPath(); c.moveTo(-11, 40); c.quadraticCurveTo(0, ned > 0.93 ? 48 : 34, 11, 40); ink(c, 4.6 * L * 0.7); }
  }, rot);
  if (blek > 0) faded(c, blek, () => disc(c, x, y, r * 1.06, '#A9D6F0'));
}

// ---------------------------------------------------------------- senga
// Dyna: et lappeteppe så stort som et fjell. (x, y) er midt under, 1000 bred og 300 høy når s er 1. pust: 0..1
const LAPP = ['#FFD3DC', '#FFF1C8', '#C9DDF7', '#DCCBF4', '#FFE0C2', '#CDEBDD'];
export function dyna(c, x, y, s, pust = 0, ton = 1) {
  put(c, x, y, () => stempel(c, 'dyna', -520, -330, 520, 90, (q) => {
    const form = () => { q.beginPath(); q.moveTo(-512, 84); q.bezierCurveTo(-500, -60, -400, -120, -300, -150); q.bezierCurveTo(-210, -176, -190, -300, -40, -312); q.bezierCurveTo(110, -322, 150, -210, 230, -190); q.bezierCurveTo(330, -166, 330, -120, 400, -96); q.bezierCurveTo(480, -66, 512, 0, 512, 84); q.closePath(); };
    form(); fill(q, '#FFE9DC'); q.save(); form(); q.clip();
    const at = (i, j) => { const u = i / 11 * 2 - 1, d = j / 6, top = -315 * Math.exp(-(((u + 0.06) * 2.1) ** 2)) - 60 * (1 - u * u); return [u * 540 + Math.sin(j * 1.3 + i) * 7, mix(top - 24, 96, d) + Math.cos(i * 1.7 + j) * 6]; };
    for (let j = 0; j < 6; j++) for (let i = 0; i < 11; i++) { const a = at(i, j), b = at(i + 1, j), e = at(i + 1, j + 1), f = at(i, j + 1); q.beginPath(); q.moveTo(...a); q.quadraticCurveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 9, ...b); q.lineTo(...e); q.quadraticCurveTo((e[0] + f[0]) / 2, (e[1] + f[1]) / 2 - 9, ...f); q.closePath(); fill(q, LAPP[(i * 2 + j * 3) % 6]); ink(q, 4, '#C99AB8'); const X = (a[0] + e[0]) / 2, Y = (a[1] + e[1]) / 2; if ((i + j) % 3 === 0) heart(q, X, Y, 10, '#FF9FB4', 0); if ((i + j) % 3 === 1) for (const d of [-1, 0, 1]) disc(q, X + d * 17, Y - d * 6, 4, '#FFFEFA'); q.save(); q.setLineDash([7, 8]); q.beginPath(); q.moveTo(a[0] + 9, a[1] + 9); q.lineTo(b[0] - 9, b[1] + 9); ink(q, 2.2, '#FFFEFA'); q.restore(); }
    const g = q.createLinearGradient(-200, -300, 200, 90); g.addColorStop(0, 'rgba(255,255,255,.28)'); g.addColorStop(0.5, 'rgba(120,90,190,0)'); g.addColorStop(1, 'rgba(90,70,170,.42)'); q.fillStyle = g; q.fillRect(-520, -330, 1040, 420); q.restore(); form(); ink(q, 7, SK);
  }, ton, 1.7), 0, s * (1 - pust * 0.012), s * (1 + pust * 0.1));
}

// ---------------------------------------------------------------- sauer: skyer med bein
// strekk: 0..1, som en katt som nettopp har våknet. sov: 0..1. snu: -1 ser mot venstre
export function sau(c, x, y, s, t, { strekk = 0, sov = 0, snu = -1, ton = 'gull', hopp = 0 } = {}) {
  const R = TON[ton] || TON.gull;
  put(c, x, y - hopp, () => {
    const dn = strekk * 13; for (const [a, b] of [[-19, dn], [-11, dn], [13, 0], [21, 0]]) line(c, 6, '#4A4470', a, -16 + b * 0.6, a - (b ? strekk * 17 : 0), hopp > 1 ? -4 : 0);
    put(c, 0, -30, () => { stempel(c, `sau${ton in TON ? ton : 'gull'}`, -44, -34, 44, 28, (q) => { const L = [[-22, 0, 16], [-8, -12, 17], [10, -13, 17], [24, -2, 16], [12, 9, 16], [-8, 9, 16]], all = (g, dy, u, f) => { q.fillStyle = f; q.beginPath(); for (const [a, b, r] of L) { q.moveTo(a + r * u + g, b + dy); q.arc(a, b + dy, r * u + g, 0, TAU); } q.fill(); }; all(4, 0, 1, SK); all(0, 0, 1, R.skygge); all(0, -4, 0.88, R.midt); all(0, -8, 0.7, R.lys); }); }, strekk * -0.34, 1 + strekk * 0.12, 1 - strekk * 0.08);
    put(c, -33, -36 + dn * 0.7, () => { disc(c, 0, 0, 12.5, '#5C5484', 4, 14.5); for (const d of [-1, 1]) put(c, d * 11, -5, () => disc(c, d * 3, 0, 6, '#5C5484', 3.4, 3.4), d * 0.4); disc(c, 1, -12, 8.5, R.lys, 3.4, 6);
      for (const d of [-1, 1]) { if (sov > 0.5 || strekk > 0.4) { c.beginPath(); c.moveTo(d * 5 - 3, 0); c.quadraticCurveTo(d * 5, strekk > 0.4 ? -4 : 3, d * 5 + 3, 0); ink(c, 2.6, WH); } else disc(c, d * 5, -1, 2.4, WH, 0, 3); } if (strekk > 0.3) disc(c, 0, 7.5, 3.6, '#C2476A', 0, 1 + 4 * strekk); }, strekk * -0.25);
  }, 0, s * -snu, s);
}
export function mollen(c, x, y, h, rot, ton = 'gull') { // papirvindmølle på en pinne
  line(c, 7, SK, x, y, x, y - h); line(c, 3, WH, x, y, x, y - h);
  put(c, x, y - h, () => stempel(c, 'molle', -40, -40, 40, 40, (q) => { ['#F6A9BE', '#FFE3A0', '#A9C8F2', '#C9B2F0'].forEach((f, i) => put(q, 0, 0, () => { q.beginPath(); q.moveTo(0, 0); q.lineTo(0, -34); q.quadraticCurveTo(22, -32, 20, -15); q.closePath(); fill(q, f, 3.4); ink(q, 3.4, SK); poly(q, 'rgba(255,255,255,.55)', 0, 0, -3, 1, -30, 10, -17); }, i * TAU / 4)); disc(q, 0, 0, 5, WH, 3); }), rot, h / 74);
}

// ---------------------------------------------------------------- døra bakfra
// Baksida har alltid vært der. Ingen har spurt etter den. hull: 0..1 lyset gjennom nøkkelhullet. apen: 0..1, ut(c) tegner det man ser gjennom døra
export function doraBak(c, x, y, h, t, { apen = 0, hull = 0, bein = 1, tilt = 0, squash = 1, lopp = 0, ut, morkt = 0, smal = 1 } = {}) {
  const u = h / 80, W = 60, H = 80, reach = 12 * bein, wood = blend('#C98A54', '#7A4660', morkt), dark = blend('#8A4A20', '#4A2744', morkt), snow = blend('#FFFEFA', '#D9A8B8', morkt * 0.6), red = blend('#E5322D', '#A02A48', morkt * 0.6);
  put(c, x, y, () => {
    for (const f of [-1, 1]) { const up = lopp * Math.max(0, f * Math.sin(t * 12)) * 7; line(c, 7, IN, f * 13, -reach, f * 15, -4 - up); put(c, f * 16, -3 - up, () => { disc(c, 0, 0, 9.4, red, 3.6, 5.8); }); }
    c.translate(0, -reach); c.rotate(tilt); c.scale((2 - squash) * smal, squash); box(c, -W / 2 - 7, -H - 4, W + 14, H + 5, [W / 2, W / 2, 3, 3], dark, 4.5);
    const hole = () => { c.beginPath(); c.roundRect(-W / 2 + 1, -H + 4, W - 2, H - 4, [W / 2, W / 2, 0, 0]); };
    if (apen > 0.01) { hole(); fill(c, '#FFF3C4', 0); if (ut) { c.save(); hole(); c.clip(); ut(c); c.restore(); } hole(); ink(c, 3.5); }
    c.save(); c.translate(W / 2 - 1, 0); c.transform(1 - 0.86 * clamp(apen), 0.1 * apen, 0, 1, 0, 0); c.translate(-W / 2 + 1, 0); hole(); fill(c, wood, 3.5);
    c.save(); hole(); c.clip(); for (const q of [-15, 0, 15]) line(c, 2.4, dark, q, -H, q, 0); for (const q of [-58, -18]) { box(c, -W / 2, q - 5, W, 10, 0, blend('#A9713F', '#5E3352', morkt), 3); for (const a of [-20, 20]) disc(c, a, q, 1.8, IN); } line(c, 7, IN, -24, -21, 24, -55); line(c, 3.4, blend('#A9713F', '#5E3352', morkt), -24, -21, 24, -55); c.restore();
    disc(c, -19, -37, 4.4, YE, 3); if (hull > 0) lys(c, -19, -28, 22 * hull, '#FFF0A8', 1); c.fillStyle = hull > 0.3 ? '#FFFBE0' : IN; c.beginPath(); c.arc(-19, -29, 2.2, 0, TAU); c.fill(); c.fillRect(-20, -29, 2, 5); hole(); ink(c, 3.5); c.restore();
    put(c, -W / 2, -H, () => { c.beginPath(); c.moveTo(-13, H * 0.2); c.bezierCurveTo(-10, -30, W + 10, -30, W + 13, H * 0.2); c.quadraticCurveTo(W + 6, H * 0.29, W + 1, H * 0.16); c.quadraticCurveTo(W * 0.72, -4, W / 2, 3); c.quadraticCurveTo(W * 0.25, -4, -1, H * 0.16); c.quadraticCurveTo(-7, H * 0.29, -13, H * 0.2); c.closePath(); fill(c, snow, 3.5); });
    { c.beginPath(); c.moveTo(-34, -31); c.quadraticCurveTo(0, -26, 34, -31); c.lineTo(35, -20); c.quadraticCurveTo(0, -14, -35, -20); c.closePath(); if (apen < 0.5) { fill(c, red, 3.6); for (let i = 0; i < 6; i++) line(c, 3, blend('#FFF1D6', '#D9A8B8', morkt * 0.6), -28 + i * 11, -28, -25 + i * 11, -19); } }
  }, 0, u);
}
