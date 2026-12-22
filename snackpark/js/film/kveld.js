// Kulisser til de tre siste filmene: nattmarkedet i dalen, fyrverkeriet, og mykt lys som ikke koster noe.
//
// Alt som står stille (boder, lykter, tårnet), males én gang på hvert sitt lille lerret og stemples siden, både mørkt og tent.
// Da kan hele dalen tennes lykt for lykt uten at telefonen merker det. Som resten av filmene: samme tid, samme bilde.
import { TAU, IN, YE, RD, PK, CR, WH, clamp, mix, hash, ramp, ease, ink, fill, box, disc, line, poly, put, faded, tone, heart } from './kit.js';
import { stars, moon } from './steder.js';

const LAGER = {}, SKARP = 2.4;
// Et ferdig bilde med (0, 0) der det står, og utsnittet l, t, r, b rundt. paint maler det første gang.
export function stempel(c, id, l, t, r, b, paint, a = 1, skarp = SKARP) {
  if (a <= 0.004) return;
  let cv = LAGER[id];
  if (!cv) { cv = LAGER[id] = document.createElement('canvas'); cv.width = Math.ceil((r - l) * skarp); cv.height = Math.ceil((b - t) * skarp); const q = cv.getContext('2d'); q.globalAlpha = 1; q.scale(skarp, skarp); q.translate(-l, -t); paint(q); }
  faded(c, a, () => c.drawImage(cv, l, t, r - l, b - t));
}
// Mykt, rundt lys. Som glow i kit.js, men stemplet, så det kan være femti av dem. f er en vanlig farge.
export function lys(c, x, y, r, f, a, ry = r) {
  if (a <= 0.004 || r <= 0) return;
  let cv = LAGER[`lys${f}`];
  if (!cv) { cv = LAGER[`lys${f}`] = document.createElement('canvas'); cv.width = cv.height = 128; const q = cv.getContext('2d'), g = q.createRadialGradient(64, 64, 0, 64, 64, 64); [[0, 'FF'], [0.18, 'B0'], [0.42, '50'], [0.7, '18'], [1, '00']].forEach(([s, h]) => g.addColorStop(s, f + h)); q.fillStyle = g; q.fillRect(0, 0, 128, 128); }
  faded(c, a, () => c.drawImage(cv, x - r, y - ry, 2 * r, 2 * ry));
}
export const lysende = (c, paint) => { c.globalCompositeOperation = 'lighter'; paint(c); c.globalCompositeOperation = 'source-over'; }; // lys oppå lys blir lysere

// Plassene på hver side av noe i midten (døra). Den siste står alltid nærmest, til høyre.
export function rundt(k, x, { inn = 96, ut = 340, gap = 0.9, count = k.n } = {}) {
  const L = count >> 1, R = count - L, s = (m) => (m > 1 ? Math.min(k.size * gap, (ut - inn) / (m - 1)) : 0);
  return Array.from({ length: count }, (_, i) => (i < L ? x - inn - (L - 1 - i) * s(L) : x + inn + (count - 1 - i) * s(R)));
}

// ---------------------------------------------------------------- lyktene

export function lykt(c, x, y, r, on = 1, f = RD, rope = 0) {
  if (rope) line(c, 2.6, IN, x, y - r - rope, x, y - r);
  lys(c, x, y, r * 3.4, '#FFB45E', 0.62 * on);
  put(c, x, y, () => {
    const body = (q, lit) => {
      disc(q, 0, 0, 20, lit ? f : '#4A3560', 4.6, 18.5); if (lit) lys(q, 0, 4, 17, '#FFF0B8', 0.75);
      q.save(); q.globalAlpha = 0.32; for (const s of [-0.45, 0, 0.45]) { const w = 19 * Math.sqrt(1 - s * s); q.beginPath(); q.moveTo(-w, s * 18); q.quadraticCurveTo(0, s * 18 + 4, w, s * 18); ink(q, 2.4); } q.restore();
      box(q, -9, -22, 18, 6, 2.5, IN); box(q, -9, 16.5, 18, 6, 2.5, IN); line(q, 3.4, lit ? YE : '#8A7A8E', 0, 24, 0, 33);
    };
    if (on < 1) stempel(c, 'lykt0', -26, -26, 26, 38, (q) => body(q, false)); stempel(c, `lykt${f}`, -26, -26, 26, 38, (q) => body(q, true), on);
  }, 0, r / 20);
}
// En snor med lykter fra (x0, y0) til (x1, y1). on(x) sier hvor tent det er der.
export function snor(c, x0, y0, x1, y1, sag, n, r, on, t = 0) {
  const at = (u) => [mix(x0, x1, u), mix(y0, y1, u) + sag * 4 * u * (1 - u)];
  c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + sag * 2, x1, y1); ink(c, 2.8);
  for (let i = 0; i < n; i++) { const [x, y] = at((i + 0.5) / n); put(c, x, y, () => lykt(c, 0, r * 1.15, r, on(x), [RD, YE, '#FF8A5C', YE][(i + n) % 4]), Math.sin(t * 1.3 + i * 1.7 + x0) * 0.06); }
}

// ---------------------------------------------------------------- bodene, tårnet og folka

const B = { // mørkt og tent
  0: { wood: '#352C5C', inn: '#231D45', inn2: '#2B2450', a: '#55375F', b: '#7A6C98', snow: '#98A0CF', ting: '#1D183B', disk: '#40345F' },
  1: { wood: '#8E4A3C', inn: '#FFD27A', inn2: '#F08A4A', a: '#E5322D', b: '#FFF1D6', snow: '#FBF3F6', ting: '#7A2F33', disk: '#B4563F' },
};
function bodMalt(q, lit, kind) { // 124 bred og 120 høy, foten i (0, 0)
  const S = B[+lit], g = q.createLinearGradient(0, -86, 0, -26); g.addColorStop(0, S.inn); g.addColorStop(1, S.inn2);
  box(q, -54, -92, 108, 92, 3, g, 5);
  if (kind === 0) { disc(q, -22, -38, 17, S.ting, 0, 10); box(q, -40, -44, 36, 6, 3, S.ting); disc(q, 24, -37, 12, S.ting, 0, 8); box(q, 11, -42, 26, 5, 2.5, S.ting); if (lit) faded(q, 0.5, () => { for (const [x, y, r] of [[-26, -54, 6], [-18, -64, 8], [22, -51, 5]]) disc(q, x, y, r, WH); }); } // suppe
  if (kind === 1) for (const x of [-32, -11, 11, 32]) { disc(q, x, -40, 10.5, lit ? RD : S.ting, 3); disc(q, x, -42, 5.5, lit ? CR : S.ting); if (lit) for (const d of [-2, 2]) disc(q, x + d, -43, 1.2, IN); } // daruma
  if (kind === 2) for (const x of [-34, -12, 10, 32]) { line(q, 3, S.ting, x, -30, x + 5, -64); [PK, CR, '#7CC48A'].forEach((f, i) => disc(q, x + 1.6 + i * 1.6, -42 - i * 9, 5.6, lit ? f : S.ting, 2.6)); } // dango
  box(q, -58, -32, 116, 32, 4, S.disk, 5); for (const x of [-30, 0, 30]) line(q, 2.6, S.wood, x, -26, x, -4);
  for (const x of [-57, 51]) box(q, x, -92, 7, 92, 2, S.wood, 4);
  for (let i = 0; i < 6; i++) { // markisen
    const x = -66 + i * 22, u = -54 + i * 18; q.beginPath(); q.moveTo(u, -116); q.lineTo(u + 18, -116); q.lineTo(x + 22, -90); q.arc(x + 11, -90, 11, 0, Math.PI); q.closePath(); fill(q, i % 2 ? S.b : S.a, 4);
  }
  q.beginPath(); q.moveTo(-60, -112); q.quadraticCurveTo(-62, -127, -44, -127); q.lineTo(44, -127); q.quadraticCurveTo(62, -127, 60, -112); q.quadraticCurveTo(52, -103, 42, -111); q.quadraticCurveTo(30, -99, 16, -110); q.quadraticCurveTo(2, -102, -12, -110); q.quadraticCurveTo(-26, -99, -40, -111); q.quadraticCurveTo(-52, -103, -60, -112); q.closePath(); fill(q, S.snow, 4);
}
export function bod(c, x, y, z, on, kind) {
  lys(c, x, y - 48 * z, 125 * z, '#FFAE5C', 0.6 * on);
  put(c, x, y, () => { if (on < 1) stempel(c, `bod0${kind}`, -76, -134, 76, 6, (q) => bodMalt(q, false, kind)); stempel(c, `bod1${kind}`, -76, -134, 76, 6, (q) => bodMalt(q, true, kind), on); }, 0, z);
}
function tarnMalt(q, lit) { // tårnet med den store tromma. 190 høyt
  const S = B[+lit];
  for (const d of [-1, 1]) { line(q, 11, IN, d * 46, 0, d * 32, -118); line(q, 5, S.wood, d * 46, 0, d * 32, -118); }
  line(q, 9, IN, -42, -28, 36, -92); line(q, 9, IN, 42, -28, -36, -92); line(q, 4, S.wood, -42, -28, 36, -92); line(q, 4, S.wood, 42, -28, -36, -92);
  for (const x of [-42, 36]) box(q, x, -176, 6, 58, 2, S.wood, 4);
  if (lit) lys(q, 0, -142, 60, '#FFD27A', 0.8);
  disc(q, 0, -144, 24, lit ? RD : S.disk, 5); disc(q, 0, -144, 16.5, lit ? CR : S.b, 3.4); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; q.beginPath(); q.arc(Math.cos(a) * 5.5, -144 + Math.sin(a) * 5.5, 4.4, a, a + 4); ink(q, 2.8); }
  box(q, -52, -124, 104, 11, 3, S.wood, 4.5); for (let i = 0; i < 8; i++) box(q, -52 + i * 13, -113, 13, 14, [0, 0, 4, 4], i % 2 ? S.b : S.a, 3);
  poly(q, S.disk, 5, -72, -174, 72, -174, 34, -206, -34, -206); q.beginPath(); q.moveTo(-70, -178); q.lineTo(-36, -211); q.lineTo(36, -211); q.lineTo(70, -178); q.quadraticCurveTo(52, -186, 40, -181); q.quadraticCurveTo(20, -190, 2, -183); q.quadraticCurveTo(-20, -190, -38, -181); q.quadraticCurveTo(-54, -187, -70, -178); q.closePath(); fill(q, S.snow, 4);
}
export function tarn(c, x, y, z, on) {
  lys(c, x, y - 140 * z, 120 * z, '#FFC46A', 0.7 * on);
  put(c, x, y, () => { if (on < 1) stempel(c, 'tarn0', -80, -216, 80, 8, (q) => tarnMalt(q, false)); stempel(c, 'tarn1', -80, -216, 80, 8, (q) => tarnMalt(q, true), on); }, 0, z);
}
const SKYGGE = [(q) => { q.moveTo(0, -34); q.quadraticCurveTo(24, 0, 15, 0); q.lineTo(-15, 0); q.quadraticCurveTo(-24, 0, 0, -34); }, (q) => q.roundRect(-14, -30, 28, 30, [13, 13, 6, 6]), (q) => { q.arc(0, -14, 15, 0, TAU); }];
function folk(c, x, y, z, i, on, t) { // de andre på markedet er også snacks. Sett bakfra, helt små
  put(c, x, y - Math.abs(Math.sin(t * 2.4 + i * 2)) * 2.5 * on, () => stempel(c, `folk${i % 3}`, -24, -52, 26, 4, (q) => { q.beginPath(); SKYGGE[i % 3](q); fill(q, '#2A2148', 0); q.beginPath(); q.moveTo(-9, -29); q.quadraticCurveTo(-3, -48, 13, -38); q.lineTo(9, -28); q.closePath(); fill(q, '#A8323A'); box(q, -11, -31, 22, 5, 2.5, '#D9D3EE'); disc(q, 13, -37, 3.6, '#D9D3EE'); }), 0, z);
}

// Hele dalen. (x, y) er midt i gata bakerst. on(x, dybde 0..1) sier hvor tent det er der. Alt faller fra bakerst til fremst.
//   all: hvor lyst det er over hele dalen. near: false når den bare er bakgrunn, og skal være dus. fra: ingen boder til venstre for dette (der noen står foran)
//   ferdig: alt er tent. Da er det bakerste ett ferdig bilde, og bare folk og de nærmeste lyktene rører på seg
const BRED = 780, ALT = () => 1;
export function dalen(k, { x = 0, y = 0, on = ALT, near = true, all = 1, fra = -Infinity, ferdig = on === ALT } = {}) {
  const { c, t, view: v } = k, o = (X, d) => clamp(on(X, d));
  if (ferdig && v.l > x - BRED && v.r < x + BRED) put(c, x, y, () => stempel(c, `dal${near}${fra - x}`, -BRED, -152, BRED, 200, (q) => bakerst(q, { l: -BRED, r: BRED, b: 200, w: 2 * BRED }, 0, 0, ALT, 1, near, fra - x), 1, 1.7)), c.fillStyle = '#FFDDBE', v.b > y + 199 && c.fillRect(v.l, y + 199, v.w, v.b - y - 199);
  else bakerst(c, v, x, y, o, all, near, fra);
  for (let i = 0; i < 9; i++) { const X = x - 60 + i * 26 + hash(i + 3) * 14; if (Math.abs(X - x) > 40) folk(c, X, y + 46 + (i % 3) * 5, 0.5, i, o(X, 0.3), t); }
  for (let i = 0; i < 8; i++) { const X = x - 250 + i * 70 + hash(i + 30) * 40; if (X > fra) folk(c, X, y + 88 + (i % 2) * 8, 0.85, i + 1, o(X, 0.6), t); }
  if (!near) { dis(c, v, y - 150, y + 90, 0.5, all); return; }
  snor(c, v.l - 20, y - 30, x - 150, y - 6, 30, 5, 12, (X) => o(X, 0.75), t); snor(c, x - 150, y - 6, x + 190, y - 10, 34, 7, 12, (X) => o(X, 0.7), t); snor(c, x + 190, y - 10, v.r + 30, y - 40, 30, 6, 12, (X) => o(X, 0.75), t);
  for (const X of [x - 150, x + 190]) line(c, 5, IN, X, y - 12, X, y + 136);
  boder(c, v, x, y + 142, 1.05, 178, 0.9, (i) => i === 0, o, fra);
}
const dis = (c, v, y0, y1, a, all) => { const h = c.createLinearGradient(0, y0, 0, y1), f = mix([52, 58, 112], [122, 74, 120], all).map(Math.round); h.addColorStop(0, `rgba(${f},0)`); h.addColorStop(0.55, `rgba(${f},${a})`); h.addColorStop(1, `rgba(${f},${a})`); c.fillStyle = h; c.fillRect(v.l, y0, v.w, y1 - y0); };
const boder = (c, v, x, y, z, step, d, skip, o, fra) => { for (let i = Math.floor((v.l - x) / step) - 1; x + i * step < v.r + step; i++) if (!skip(i) && x + i * step > fra) { const X = x + i * step + (hash(i + d * 50) - 0.5) * step * 0.2; bod(c, X, y, z, o(X, d), ((i % 3) + 3 + (d > 0.4 ? 1 : 0)) % 3); } };
function bakerst(c, v, x, y, o, all, near, fra) {
  // fjellet med snø på toppen
  put(c, x + 210, y + 12, () => { c.beginPath(); c.moveTo(-250, 0); c.quadraticCurveTo(-80, -40, -26, -142); c.quadraticCurveTo(0, -150, 26, -142); c.quadraticCurveTo(80, -40, 250, 0); c.closePath(); fill(c, tone('#3A3E7A', '#6A4A80', all)); c.beginPath(); c.moveTo(-26, -142); c.quadraticCurveTo(0, -150, 26, -142); c.quadraticCurveTo(40, -112, 56, -90); c.lineTo(34, -98); c.lineTo(18, -78); c.lineTo(2, -98); c.lineTo(-18, -76); c.lineTo(-34, -97); c.lineTo(-56, -90); c.quadraticCurveTo(-40, -112, -26, -142); c.closePath(); fill(c, tone('#8890C6', '#D9C2DE', all)); });
  // hus langt borte, med lys i vinduene
  const g = c.createLinearGradient(0, y - 8, 0, y + 190); g.addColorStop(0, tone('#4B518F', '#A8627E', all)); g.addColorStop(0.5, tone('#7C84BE', '#F0B08C', all)); g.addColorStop(1, tone('#A6AEDA', '#FFDDBE', all));
  for (let i = Math.floor((v.l - x) / 46) - 1; x + i * 46 < v.r + 40; i++) { const X = x + i * 46 + hash(i) * 16, w = 30 + hash(i + 9) * 12, h = 16 + hash(i + 20) * 14, q = o(X, 0); poly(c, tone('#363A74', '#5C3F70', all), 0, X - w / 2, y + 12, X - w / 2, y - h, X - w / 2 - 6, y - h, X, y - h - 15, X + w / 2 + 6, y - h, X + w / 2, y - h, X + w / 2, y + 12); poly(c, tone('#8A92C8', '#D9BFD6', all), 0, X - w / 2 - 6, y - h, X, y - h - 16, X + w / 2 + 6, y - h, X, y - h - 9); if (q > 0) faded(c, q, () => { c.fillStyle = '#FFD27A'; for (const d of [-0.24, 0.1]) c.fillRect(X + w * d, y - h + 7, 6, 8); }); }
  c.fillStyle = g; c.fillRect(v.l, y + 4, v.w, v.b - y);
  boder(c, v, x, y + 34, 0.42, 74, 0.2, (i) => i === 0 || hash(i + 70) < 0.25, o, -Infinity); dis(c, v, y - 70, y + 60, 0.42, all);
  tarn(c, x + 4, y + 62, 0.78, o(x, 0.1));
  snor(c, x - 300, y - 40, x + 4, y - 96, 26, 7, 8, (X) => o(X, 0.3)); snor(c, x + 4, y - 96, x + 320, y - 44, 26, 7, 8, (X) => o(X, 0.35));
  boder(c, v, x, y + 74, 0.66, 118, 0.5, (i) => i === 0 || hash(i + 40) < 0.22, o, fra);
}

// ---------------------------------------------------------------- himmelen og fyrverkeriet

// Nattehimmelen langt opp. lit: 0 = svart natt, 1 = stjerna har tent hele himmelen
export function himmel(k, lit = 0, low = 156) {
  const { c, view: v } = k, g = c.createLinearGradient(0, v.t, 0, Math.min(v.b, low + 40));
  g.addColorStop(0, tone('#0E1033', '#231B5E', lit)); g.addColorStop(0.5, tone('#1C2050', '#5B3C92', lit)); g.addColorStop(1, tone('#3A3F78', '#F09A66', lit)); c.fillStyle = g; c.fillRect(v.l, v.t, v.w, v.h);
  stars(k, 60, low - 110); if (v.t < low - 800) stars(k, 60, low - 900);
}
export function maaneMedFjes(k, x, y, r, awake) { // den sover, helt til noe suser forbi
  const { c } = k; moon(k, x, y, r); for (const d of [-1, 1]) { if (awake > 0.3 && d > 0) { disc(c, x + d * r * 0.36, y - r * 0.05, r * 0.16, WH, 3.4); disc(c, x + d * r * 0.36 + r * 0.05, y - r * 0.05 - r * 0.06 * awake, r * 0.075, IN); } else { c.beginPath(); c.moveTo(x + d * r * 0.5, y); c.quadraticCurveTo(x + d * r * 0.36, y + r * 0.12, x + d * r * 0.2, y); ink(c, 3.6); } } disc(c, x + r * 0.02, y + r * 0.36, r * (0.06 + 0.04 * awake), '#B98A5A', 3);
}

const ring = (m, r = 1, o = 0) => Array.from({ length: m }, (_, i) => { const a = (i + o) / m * TAU; return [Math.cos(a) * r, Math.sin(a) * r]; });
const FORM = {
  peon: [...ring(24), ...ring(17, 0.74, 0.3), ...ring(10, 0.46, 0.6)],
  krans: [...ring(30), ...ring(8, 0.26)],
  pil: [...ring(20, 1, 0.5), ...ring(13, 0.7), ...ring(7, 0.4, 0.4)],
  hjerte: Array.from({ length: 34 }, (_, i) => { const b = i / 34 * TAU; return [Math.sin(b) ** 3 * 0.98, -(13 * Math.cos(b) - 5 * Math.cos(2 * b) - 2 * Math.cos(3 * b) - Math.cos(4 * b)) / 16.5]; }),
  stjerne: Array.from({ length: 40 }, (_, i) => { const s = i / 4, j = Math.floor(s), q = s - j, p = (n) => { const a = n / 10 * TAU - Math.PI / 2, r = n % 2 ? 0.5 : 1; return [Math.cos(a) * r, Math.sin(a) * r]; }; return mix(p(j), p(j + 1), q); }),
  snofnugg: Array.from({ length: 6 }, (_, i) => { const a = i / 6 * TAU - Math.PI / 2, at = (r, s) => [Math.cos(a) * r - Math.sin(a) * s, Math.sin(a) * r + Math.cos(a) * s]; return [at(0.22, 0), at(0.4, 0), at(0.58, 0), at(0.78, 0), at(1, 0), at(0.72, 0.17), at(0.72, -0.17), at(0.86, 0.27), at(0.86, -0.27)]; }).flat(),
};
// Én rakett: stiger i 0,7 s før den åpner seg (u < 0), og blir hengende. (x, y) er midten, R er hvor stor den blir, u er sekunder siden den åpnet seg.
export function fyr(k, x, y, R, u, { f = YE, g = '#FFF3C4', kind = 'peon', life = 2.8 } = {}) {
  if (u <= -0.7 || u >= life) return;
  const { c } = k, P = FORM[kind];
  lysende(c, () => {
    if (u < 0) { const q = 1 + u / 0.7, X = (s) => x + Math.sin(x) * 40 * (1 - ease.ut(s)), Y = (s) => y + 330 * (1 - ease.ut(s)); c.beginPath(); c.moveTo(X(q), Y(q)); for (let i = 1; i <= 4; i++) { const s = Math.max(0, q - i * 0.05); c.lineTo(X(s), Y(s)); } faded(c, 0.8, () => ink(c, 3, g)); return; }
    const sag = kind === 'pil' ? 62 : 22, open = (q) => 1 - Math.exp(-q * (kind === 'pil' ? 2.1 : 3)), a = 1 - ramp(u, life * 0.5, life, ease.jevn), bits = kind === 'pil' ? 6 : 2, tail = kind === 'pil' ? 1.15 : 0.3 - 0.05 * u;
    const bloom = 0.62 * ramp(u, 0, 0.12) * Math.exp(-u * 1.7) - 0.03; if (bloom > 0) lys(c, x, y, R * 1.35, f, bloom);
    const at = (p, q) => { const o = open(q) * R; return [x + p[0] * o, y + p[1] * o + sag * (q - 0.5 * (1 - Math.exp(-2 * q)))]; };
    const trails = () => { c.beginPath(); for (const p of P) { for (let i = 0; i <= bits; i++) { const [X, Y] = at(p, Math.max(0, u - tail * i / bits)); c[i ? 'lineTo' : 'moveTo'](X, Y); } } };
    trails(); const skinn = a * 0.32 * Math.exp(-u * 1.3); if (skinn > 0.04) faded(c, skinn, () => ink(c, 10, f)); faded(c, a, () => ink(c, kind === 'pil' ? 2.4 : 3.2, f));
    c.beginPath(); P.forEach((p, i) => { const [X, Y] = at(p, u), r = (3.1 - u * 0.5) * (0.75 + 0.25 * Math.sin(u * 5 + i * 2.4)); if (r > 0.3) { c.moveTo(X + r, Y); c.arc(X, Y, r, 0, TAU); } }); faded(c, a, () => { c.fillStyle = g; c.fill(); });
  });
}

// En liten snakkeboble med et hjerte i: takk, uten bokstaver. pop: 0..1
export function takkboble(c, x, y, pop, s = 1) {
  if (pop <= 0.01) return;
  put(c, x, y, () => { c.beginPath(); c.moveTo(-7, -14); c.lineTo(-3, 1); c.lineTo(8, -14); ink(c, 9); disc(c, 0, -29, 21, WH, 4.5, 18); c.beginPath(); c.moveTo(-7, -14); c.lineTo(-3, 1); c.lineTo(8, -14); fill(c, WH); heart(c, 0, -29, 10, RD, 0); }, 0, pop * s);
}

// En ordentlig sky av snø eller røyk, med én strek rundt det hele. Blir mindre i stedet for gjennomsiktig. u: 0..1 gjennom livet
export function fokk(c, x, y, u, size = 60, f = WH, wide = 1.5) {
  if (u <= 0 || u >= 1) return;
  const o = ease.ut(u), all = (grow) => { c.beginPath(); for (let i = 0; i < 9; i++) { const a = Math.PI * (1.04 + i / 8 * 0.92) + (hash(i) - 0.5) * 0.2, d = size * (0.25 + 0.5 * o) * (0.75 + 0.35 * hash(i + 3)), r = size * (0.27 + 0.15 * hash(i + 6)) * Math.min(1, u * 9) * (1 - u ** 3), X = x + Math.cos(a) * d * wide, Y = y + Math.sin(a) * d * 0.62 - r * 0.4; if (r < 0.6) continue; c.moveTo(X + r + grow, Y); c.arc(X, Y, r + grow, 0, TAU); } };
  all(4.2); c.fillStyle = IN; c.fill(); all(0); c.fillStyle = f; c.fill();
}
