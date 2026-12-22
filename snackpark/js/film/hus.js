// Småtingene som bare introen og kjøkkenfilmen trenger: huset som sover, lyset i rommet, og døra som titter ut gjennom kransen.
import { TAU, IN, RD, YE, WH, CR, FONT, MIENER, clamp, mix, hash, ramp, ease, ink, fill, box, disc, line, poly, put, faded, glow, star, zzz, tone } from './kit.js';
import { door } from './door.js';

// ---------- flere ansikter ----------
const eye = (c, x, y, rx, ry) => { c.fillStyle = IN; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU); c.fill(); };
const lash = (c, x) => { c.beginPath(); c.moveTo(x - 7, 0); c.quadraticCurveTo(x, 7, x + 7, 0); ink(c, 4.4); };
MIENER.gloett = (c) => { lash(c, -17); eye(c, 17, -1, 6.4, 8); line(c, 4.2, IN, -5, 11, 5, 11); }; // ett øye oppe
MIENER.mmm = (c, t) => { eye(c, -17, 0, 6.4, (t % 2.6) < 0.12 ? 1.4 : 8); eye(c, 17, 0, 6.4, (t % 2.6) < 0.12 ? 1.4 : 8); line(c, 4.6, IN, -27, -14, -11, -19); line(c, 4.6, IN, 11, -12, 27, -12); line(c, 4.4, IN, -6, 13, 6, 10); }; // det er noe som ikke stemmer

// ---------- lys ----------
// Mørket rundt det ene lyset i bildet. (x, y) er lyset, r er hvor langt det når, a hvor mørkt det er utenfor.
// Males én gang i en liten rute og strekkes: en gradient over hele skjermen i hvert bilde er dyrt på en telefon.
const dusk = new Map();
export function gloom(k, x, y, r, a, rgb = '12,8,38') {
  const { c, view: v } = k; let cv = dusk.get(rgb);
  if (!cv) {
    cv = document.createElement('canvas'); cv.width = cv.height = 288; const q = cv.getContext('2d'), g = q.createRadialGradient(144, 144, 9, 144, 144, 48);
    for (let i = 0; i <= 10; i++) g.addColorStop(i / 10, `rgba(${rgb},${(i / 10) ** 1.35})`); q.fillStyle = g; q.fillRect(0, 0, 288, 288); dusk.set(rgb, cv);
  }
  r *= 3; // ruta er tre ganger så stor som lyset, så den dekker hele bildet og ingen skjøt synes
  faded(c, a, () => {
    const l = Math.max(v.l, x - r), t = Math.max(v.t, y - r), w = Math.min(v.r, x + r) - l, h = Math.min(v.b, y + r) - t, u = 288 / (2 * r); if (w <= 0 || h <= 0) return;
    c.drawImage(cv, (l - x + r) * u, (t - y + r) * u, w * u, h * u, l, t, w, h); c.fillStyle = `rgb(${rgb})`; // og jevnt mørkt utenfor ruta
    if (t > v.t) c.fillRect(v.l, v.t, v.w, t - v.t); if (t + h < v.b) c.fillRect(v.l, t + h, v.w, v.b - t - h); if (l > v.l) c.fillRect(v.l, t, l - v.l, h); if (l + w < v.r) c.fillRect(l + w, t, v.r - l - w, h);
  });
}
export const shade = (c, x, y, w, a = 0.28) => { c.fillStyle = `rgba(20,12,40,${a})`; c.beginPath(); c.ellipse(x, y, Math.max(0, w), Math.max(0, w * 0.17), 0, 0, TAU); c.fill(); }; // skyggen under noen

// ---------- huset utenfra ----------
// (x, y) er bakken midt under huset. pust: 0..1 hvor full av luft det er. vaken: 0..1 hvor mye det ene øyet åpner seg.
// dor: 'inne' | 'borte'. Der står vinduet og døra, for den som skal zoome inn eller løpe ut.
export const HUS = { vindu: [-84, -84], dor: [82, 0], dorH: 108 };
export function hus(k, x, y, { pust = 0, vaken = 0, dor = 'inne', lys = 1, look = 0 } = {}) {
  const { c, t } = k;
  put(c, x, y, () => {
    const snowRoof = (l, r, top, low, slant) => { // snøen på taket, med myk kant
      c.beginPath(); c.moveTo(l - 8, low + 10); c.quadraticCurveTo(l + slant * 0.4, (top + low) / 2, l + slant, top - 6); c.quadraticCurveTo((l + r) / 2, top - 20, r - slant, top - 6); c.quadraticCurveTo(r - slant * 0.4, (top + low) / 2, r + 8, low + 10);
      const n = 7, w = (r - l + 16) / n; for (let i = 0; i < n; i++) { const a = r + 8 - i * w; c.quadraticCurveTo(a - w * 0.5, low + 14 + (i % 2 ? 16 : -10), a - w, low + (i % 2 ? 4 : 10)); } c.closePath(); fill(c, '#EEF2FC', 5.5);
    };
    // pipa, veggen
    box(c, 92, -304, 44, 74, 4, '#8E4A52', 5.5); box(c, 84, -314, 60, 18, 8, '#EEF2FC', 5);
    box(c, -170, -168, 340, 170, 4, '#93475A', 5.5);
    for (let i = 1; i < 6; i++) line(c, 3, '#7A3A4E', -165, -168 + i * 28, 165, -168 + i * 28);
    for (const d of [-1, 1]) box(c, d * 163 - 9, -160, 18, 160, 2, '#D9D3EE', 4.5);
    snowRoof(-196, 196, -258, -158, 46);
    // to kvister i taket: øynene til huset
    for (const d of [-1, 1]) put(c, d * 74 - 6, -196, () => {
      box(c, -33, -40, 66, 58, 4, '#93475A', 5); poly(c, '#EEF2FC', 5, -46, -34, -4, -72, 4, -72, 46, -34, 34, -26, 0, -50, -34, -26);
      disc(c, 0, -8, 21, '#241B45', 5);
      const open = d > 0 ? vaken : vaken * 0.15, r = 18.5;
      c.save(); c.beginPath(); c.arc(0, -8, r, 0, TAU); c.clip();
      if (open > 0.02) { c.fillStyle = '#FFE9A6'; c.fillRect(-r, -8 - r, 2 * r, 2 * r); disc(c, 6 * look, -5, 7, IN); }
      const low = -8 - r + 2 * r * (1 - open * 0.8); c.fillStyle = '#6F5F96'; c.beginPath(); c.moveTo(-r, -40); c.lineTo(r, -40); c.lineTo(r, low - 6); c.quadraticCurveTo(0, low + 5, -r, low - 6); c.fill(); if (open > 0.02) { c.beginPath(); c.moveTo(-r, low - 6); c.quadraticCurveTo(0, low + 5, r, low - 6); ink(c, 4); }
      c.restore();
      if (open <= 0.02) { c.beginPath(); c.moveTo(-13, -8); c.quadraticCurveTo(0, 4, 13, -8); ink(c, 4.6); for (const q of [-9, 0, 9]) line(c, 3.4, IN, q, -3 + (q ? -1 : 1), q * 1.35, 4 + (q ? -1 : 1)); }
    });
    // vinduet, med stjernelys innenfor
    const [wx, wy] = HUS.vindu; glow(c, wx, wy, 150, '255,196,96', 0.5 * lys);
    box(c, wx - 53, wy - 46, 106, 90, 6, '#D9D3EE', 5); box(c, wx - 43, wy - 37, 86, 72, 3, tone('#3A3566', '#FFCB6B', lys), 4);
    faded(c, lys, () => { glow(c, wx + 6, wy + 8, 40, '255,250,215', 0.95); });
    line(c, 5, '#D9D3EE', wx, wy - 35, wx, wy + 33); line(c, 5, '#D9D3EE', wx - 41, wy - 2, wx + 41, wy - 2); box(c, wx - 60, wy + 38, 120, 13, 6, '#EEF2FC', 4.5);
    // døra. Den samme som inne, og helt uskyldig
    const [dx, dy] = HUS.dor;
    if (dor === 'inne') door(c, dx, dy, HUS.dorH, t, { face: 0, legs: 0 });
    else put(c, dx, dy, () => { const u = HUS.dorH / 80; c.scale(u, u); c.beginPath(); c.roundRect(-37, -84, 74, 84, [30, 30, 2, 2]); fill(c, '#FFCB6B', 4.5); c.beginPath(); c.roundRect(-25, -72, 50, 72, [24, 24, 0, 0]); c.fillStyle = '#FFE3A1'; c.fill(); });
    box(c, dx - 58, dy - 5, 116, 12, 5, '#EEF2FC', 4.5);
  }, 0, 1 - pust * 0.012, 1 + pust * 0.035);
}

// ---------- døra som titter ----------
// Døra later som den er en dør, men et øye kommer til syne i hullet i kransen. q: 0..1 hvor åpent. look: -1..1.
export function gluggen(c, x, y, h, q, look = 0, squash = 1) {
  if (q <= 0.02) return;
  const u = h / 80, r = 8.4;
  put(c, x, y, () => { c.scale(u * (2 - squash), u * squash); c.translate(0, -51);
    disc(c, 0, 0, r, WH, 3.2); c.save(); c.beginPath(); c.arc(0, 0, r, 0, TAU); c.clip(); disc(c, look * 4, 0.6, 3.9, IN); disc(c, look * 4 + 1.3, -0.8, 1.2, WH);
    const low = r * 2 * (1 - q); c.fillStyle = '#17807C'; c.fillRect(-r - 1, -r - 1, 2 * r + 2, low * 0.75 + 1); c.fillRect(-r - 1, r - low * 0.3, 2 * r + 2, r); line(c, 2.8, IN, -r, -r + low * 0.75, r, -r + low * 0.75);
    c.restore(); c.beginPath(); c.arc(0, 0, r, 0, TAU); ink(c, 3);
  });
}

// ---------- små tegn i lufta ----------
export function mark(c, x, y, text, u, size = 34, color = WH) { // «?» og «!» som spretter opp over noen. u: sekunder siden det kom
  if (u <= 0) return;
  put(c, x, y, () => { c.font = `900 ${size}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = size * 0.3; c.strokeStyle = IN; c.strokeText(text, 0, 0); c.fillStyle = color; c.fillText(text, 0, 0); }, Math.sin(u * 9) * 0.12 * Math.exp(-u * 2), Math.max(0.01, ramp(u, 0, 0.28, ease.sprett)));
}
// Prikkete bue fra a til b med en stjerne i prikker i enden: «dit skal den». q: 0..1 hvor langt den er tegnet
export function plan(c, a, b, r, t, q, alpha) {
  if (q <= 0 || alpha <= 0) return;
  faded(c, alpha, () => {
    const top = [(a[0] + b[0]) / 2, Math.min(a[1], b[1]) - 74], n = 17;
    for (let i = 1; i < n; i++) { const s = i / n, pop = ramp(q * 1.15, s - 0.02, s + 0.08, ease.sprett); if (pop <= 0) continue; const X = mix(mix(a[0], top[0], s), mix(top[0], b[0], s), s), Y = mix(mix(a[1], top[1], s), mix(top[1], b[1], s), s); disc(c, X, Y, Math.max(0, 5.2 * pop * (1 + 0.22 * Math.sin(t * 7 - i * 0.8))), '#FFE48A', 3); }
    const on = ramp(q, 0.86, 1, ease.sprett); if (on <= 0) return;
    glow(c, b[0], b[1], r * 3.4, '255,214,90', 0.4 * on);
    put(c, b[0], b[1], () => { for (let i = 0; i < 20; i++) { const s = i / 20 * 5, e = Math.floor(s), f = s - e, p = (z) => { const w = z / 10 * TAU - Math.PI / 2, d = z % 2 ? r * 0.62 : r * 1.15; return [Math.cos(w) * d, Math.sin(w) * d]; }, m = f < 0.5 ? [p(e * 2), p(e * 2 + 1), f * 2] : [p(e * 2 + 1), p(e * 2 + 2), f * 2 - 1]; disc(c, mix(m[0][0], m[1][0], m[2]), mix(m[0][1], m[1][1], m[2]), 3.6, '#FFF3C4', 2.4); } }, 0, on * (1 + 0.05 * Math.sin(t * 5)));
  });
}
export function gust(c, x, y, tx, ty, u) { // luft som suges inn i døra. u: 0..1
  if (u <= 0 || u >= 1) return;
  for (let i = 0; i < 7; i++) { const a = -0.95 + i / 6 * 1.9, s = (u * 1.7 + hash(i) * 0.5) % 1, d = 150 * (1 - s), X = tx + Math.cos(a) * d, Y = ty + Math.sin(a) * d * 0.8, L = 34 * (1 - s) + 8; faded(c, Math.sin(s * Math.PI) * 0.9, () => line(c, 4.5, WH, X, Y, X + Math.cos(a) * L, Y + Math.sin(a) * L * 0.8)); }
}
// Snøballen som har tatt med seg alle på veien. heads(i, x, y, vinkel) tegner figurene som sitter fast i den.
export function ball(c, x, y, r, rot, n, heads) {
  disc(c, x, y, r, '#F6F8FF', 6);
  put(c, x, y, () => { for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; c.beginPath(); c.arc(Math.cos(a) * r * 0.45, Math.sin(a) * r * 0.45, r * 0.3, 0.3, 1.9); ink(c, 5, '#C6D0EC'); } }, rot);
  for (let i = 0; i < n; i++) { const a = rot + (i + 0.5) / n * TAU; heads(i, x + Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.5, a + Math.PI / 2); }
  for (let i = 0; i < n; i++) { const a = rot + (i + 0.5) / n * TAU; for (const q of [-0.2, 0.2]) disc(c, x + Math.cos(a + q) * r * 0.6, y + Math.sin(a + q) * r * 0.6, r * 0.15, '#F6F8FF'); }
}
export function spray(c, x, y, u, size = 24, dir = -1) { // snø som sparkes opp. Uten strek, for små prikker med strek ser ut som noe annet
  if (u <= 0 || u >= 1) return;
  faded(c, 1 - u ** 3, () => { for (let i = 0; i < 6; i++) { const d = size * u * (0.8 + hash(i) * 1.4), X = x + dir * d, Y = y - Math.sin(u * 2.7) * size * (0.35 + hash(i + 7) * 0.9) + u * 4; disc(c, X, Y + 1.5, size * 0.2 * (1.1 - u * 0.6), '#B4C2E8'); disc(c, X, Y, size * 0.17 * (1.1 - u * 0.6), WH); } });
}
export function lue(c, x, y, s) { // lua alene, for en som har mistet den. s: høyden på eieren. (x, y) er midt på brettekanten
  put(c, x, y, () => { const u = s / 128 * 0.86; c.scale(u, u); c.beginPath(); c.moveTo(-40, 0); c.quadraticCurveTo(-20, -74, 48, -62); c.quadraticCurveTo(34, -30, 40, 0); c.closePath(); fill(c, RD, 9); box(c, -48, -12, 96, 24, 12, WH, 9); disc(c, 52, -58, 14, WH, 9); });
}
export function pil(c, x, y, u, dir = -1) { // liten boble med en pil: «nei, du». u: sekunder siden den kom, den varer 0,75 s
  if (u <= 0 || u >= 0.75) return;
  put(c, x, y, () => { c.beginPath(); c.moveTo(-6, 12); c.lineTo(0, 26); c.lineTo(7, 12); ink(c, 7); box(c, -21, -16, 42, 32, 14, WH, 4); c.beginPath(); c.moveTo(-5, 10); c.lineTo(0, 21); c.lineTo(6, 10); c.fillStyle = WH; c.fill(); line(c, 5, IN, -dir * 10, 0, dir * 9, 0); line(c, 5, IN, dir * 2, -7, dir * 10, 0, dir * 2, 7); }, 0, Math.max(0.01, ramp(u, 0, 0.22, ease.sprett) * (1 - ramp(u, 0.6, 0.75))));
}
