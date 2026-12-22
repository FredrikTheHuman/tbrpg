// Det onde kjøkkenet, utenfra og innenfra. Samme farger som bakgrunnen i brett 6 (kitchen.js), men med strek, og alt kan se på deg.
import { TAU, IN, RD, YE, WH, clamp, mix, hash, ramp, ease, ink, fill, box, disc, line, poly, put, faded, glow, tone } from './kit.js';

const P = { wall: '#54304C', wall2: '#6B3F5C', mid: '#5C3B60', mid2: '#7A4E74', near: '#40304F', steel: '#A9A6C9', steel2: '#8C89B2', lit: '#FF9A3D', eye: '#FFC04A' };

// Et ondt ansikt. open: øynene 0..1, look: [-1..1, -1..1], smil: 0..1, s: halv bredde. dark: bare øynene synes
export function grin(c, x, y, s, { open = 1, look = [0, 0], smil = 0, tenner = 6, color = P.eye, gap = 0 } = {}) {
  if (open > 0.03) for (const d of [-1, 1]) {
    const shape = () => { c.beginPath(); c.moveTo(x + d * s * 1.02, y - s * 0.62 * open); c.quadraticCurveTo(x + d * s * 0.5, y - s * 0.42 * open, x + d * s * 0.14, y - s * 0.02); c.quadraticCurveTo(x + d * s * 0.72, y + s * 0.36 * open, x + d * s * 1.02, y - s * 0.62 * open); c.closePath(); };
    shape(); fill(c, color, Math.max(3, s * 0.1)); if (open > 0.5) { c.save(); shape(); c.clip(); disc(c, x + d * s * 0.6 + look[0] * s * 0.2, y - s * 0.08 + look[1] * s * 0.14, s * 0.12, IN, 0, s * 0.17); c.restore(); }
  }
  if (smil <= 0.02) return;
  const w = s * (0.55 + 0.5 * smil), top = y + s * 0.42, deep = s * (0.3 + 0.5 * smil + gap * 0.4), lip = () => { c.beginPath(); c.moveTo(x - w, top - s * 0.12 * smil); c.quadraticCurveTo(x, top + s * 0.3 * smil, x + w, top - s * 0.12 * smil); c.quadraticCurveTo(x + w * 0.62, top + deep * 1.25, x, top + deep * 1.25); c.quadraticCurveTo(x - w * 0.62, top + deep * 1.25, x - w, top - s * 0.12 * smil); c.closePath(); };
  lip(); c.fillStyle = '#5A1630'; c.fill(); c.save(); lip(); c.clip(); c.fillStyle = '#FFF6DC';
  for (let i = 0; i < tenner; i++) { const a = x - w + (i + 0.5) / tenner * 2 * w, q = w / tenner; for (const [Y, v] of [[top - s * 0.14, 1], [top + deep * 1.3, -1]]) { c.beginPath(); c.moveTo(a - q * 0.98, Y); c.lineTo(a + q * 0.98, Y); c.lineTo(a, Y + v * deep * (0.72 + 0.2 * (1 - Math.abs(a - x) / w))); c.fill(); } }
  c.restore(); lip(); ink(c, Math.max(3.2, s * 0.11));
}

// ---------- utenfra: et hus med en dør som er en munn ----------
// Midten av munnen er x = PORT.x, bakken er y = PORT.y. sov: 0..1 hvor lukket øynene er ([venstre, høyre]). bit: 0..1 tennene ned. klem: høydefaktor
export const PORT = { x: 96, y: 158, w: 196, h: 226 };
const mouth = (c, g = 0) => { c.beginPath(); c.roundRect(PORT.x - PORT.w / 2 - g, PORT.y - PORT.h - g, PORT.w + 2 * g, PORT.h + g, [PORT.w / 2 + g, PORT.w / 2 + g, 0, 0]); };
export const inMouth = (c, paint) => { c.save(); mouth(c); c.clip(); paint(c); c.restore(); };
export function port(k, { sov = [1, 1], look = [0, 0], bit = 0, klem = 1, sint = 0, inni } = {}) {
  const { c, t, view: v } = k, { x, y, w, h } = PORT, left = -96;
  put(c, x, y, () => { c.translate(-x, -y);
    // veggen, med fliser og et snødekt tak
    c.fillStyle = P.wall; c.fillRect(left, -236, v.r - left + 40, y + 236); c.fillStyle = P.wall2;
    for (let j = 0; j * 44 - 236 < y; j++) for (let i = 0; left + i * 58 < v.r; i++) if (hash(i * 7 + j * 13) > 0.62) c.fillRect(left + i * 58 + (j % 2) * 29 + 2, j * 44 - 234, 54, 40);
    c.beginPath(); for (let j = 1; j * 44 - 236 < y; j++) { c.moveTo(left, j * 44 - 236); c.lineTo(v.r + 40, j * 44 - 236); } c.lineWidth = 2.4; c.strokeStyle = '#472842'; c.stroke();
    line(c, 6, IN, left, -236, left, y);
    c.beginPath(); c.moveTo(left - 34, -222); c.quadraticCurveTo(left - 30, -262, left + 20, -262); c.lineTo(v.r + 60, -262); c.lineTo(v.r + 60, -222); for (let q = Math.ceil((v.r + 60 - left + 34) / 62), i = q; i > 0; i--) { const a = left - 34 + i * 62; c.quadraticCurveTo(a - 31, -222 + (i % 2 ? 34 : 12), a - 62, -222); } c.closePath(); fill(c, '#EEF2FC', 5.5); if (v.t < -310) { c.beginPath(); c.moveTo(left + 18, -258); c.quadraticCurveTo(left + 60, -372, left + 150, -380); c.lineTo(v.r + 60, -380); c.lineTo(v.r + 60, -258); c.fillStyle = '#EEF2FC'; c.fill(); c.beginPath(); c.moveTo(left + 18, -258); c.quadraticCurveTo(left + 60, -372, left + 150, -380); c.lineTo(v.r + 60, -380); ink(c, 5.5); }
    // redskapet som henger på veggen
    for (const [a, b, n] of [[-52, -44, 0], [x + 152, -34, 1]]) put(c, a, b, () => { disc(c, 0, -4, 4, IN); if (n) { box(c, -5, 0, 10, 62, 4, P.steel2, 4.5); disc(c, 0, 80, 26, P.steel, 5, 22); disc(c, 0, 76, 16, P.steel2, 3.5, 9); } else { box(c, -6, 0, 12, 50, 5, '#7A4E3A', 4.5); disc(c, 0, 82, 34, P.near, 5); disc(c, 0, 82, 23, P.mid2, 3.5); } }, Math.sin(t * 1.6 + n * 2) * 0.05);
    // øynene: to runde vinduer med hver sin markise som øyebryn
    for (const d of [-1, 1]) { const ex = x + d * 74, ey = -150, open = 1 - clamp(sov[d > 0 ? 1 : 0]), r = 31;
      if (open > 0.05) glow(c, ex, ey, 92, '255,150,60', 0.5 * open);
      disc(c, ex, ey, r + 7, P.mid2, 5); disc(c, ex, ey, r, tone('#2B1A33', '#FFB648', open), 4.5);
      c.save(); c.beginPath(); c.arc(ex, ey, r - 2, 0, TAU); c.clip(); if (open > 0.05) { disc(c, ex + look[0] * 12, ey + 3 + look[1] * 11, 8.5, IN, 0, 13); } const low = ey - r + 2 * r * (1 - open * 0.86); c.fillStyle = P.mid; c.fillRect(ex - r, ey - r - 4, 2 * r, low - ey + r + 4); line(c, 4.5, IN, ex - r, low, ex + r, low); if (open <= 0.05) line(c, 4.5, IN, ex - r, ey, ex + r, ey); c.restore(); disc(c, ex, ey, r, 'rgba(0,0,0,0)', 4.5);
      put(c, ex, ey - r - 8 + sint * 8, () => { const n = 5, W = 46; for (let i = 0; i < n; i++) { const a = -W + i * 2 * W / n, b = 2 * W / n; c.beginPath(); c.moveTo(a * 0.86, -12); c.lineTo((a + b) * 0.86, -12); c.lineTo(a + b, 8); c.arc(a + b / 2, 8, b / 2, 0, Math.PI); c.closePath(); fill(c, i % 2 ? WH : RD, 3.6); } line(c, 5.5, IN, -W * 0.86, -12, W * 0.86, -12); }, d * (-0.1 - 0.24 * sint));
    }
    // munnen
    mouth(c, 15); fill(c, P.mid2, 6); mouth(c); fill(c, '#160B20', 5);
    inMouth(c, () => { glow(c, x, y, 150, '255,120,60', 0.3 + 0.35 * (2 - sov[0] - sov[1]) / 2); inni?.(); });
    c.save(); mouth(c); c.clip(); for (let i = 0; i < 6; i++) { const a = x - w / 2 + (i + 0.5) * w / 6, up = y - h + 6 + ((a - x) / (w / 2)) ** 2 * 46 + bit * 84, L = 40 + (i % 2) * 12; poly(c, '#FFF6DC', 4.5, a - w / 12 - 1, up - 90, a - w / 12 - 1, up, a, up + L, a + w / 12 + 1, up, a + w / 12 + 1, up - 90); }
    c.restore(); mouth(c); ink(c, 5);
    box(c, x - w / 2 - 34, y - 8, w + 68, 16, 6, '#EEF2FC', 5); // dørstokken
  }, 0, 1 + (1 - klem) * 0.35, klem);
}

// Treskilt som faller fra hverandre. u: 0..1
export function planks(c, x, y, u) {
  if (u <= 0 || u >= 1) return;
  for (let i = 0; i < 7; i++) { const a = -Math.PI * (0.12 + i / 6 * 0.76), d = 190 * ease.ut(u) * (0.7 + hash(i) * 0.5), X = x + Math.cos(a) * d, Y = y + Math.sin(a) * d + 230 * u * u; faded(c, 1 - ramp(u, 0.75, 1), () => put(c, X, Y, () => poly(c, i % 2 ? '#EDB877' : '#A9713F', 5, -24, -7, 18, -9, 27, 3, 14, 9, -21, 8), (hash(i) - 0.5) * 16 * u)); }
}
// Kjøtthammeren som er litt for glad i jobben sin. (x, y) er der den treffer.
export function hammer(c, x, y, rot, smil = 1) {
  put(c, x, y, () => { box(c, -13, -330, 26, 250, 6, '#A9713F', 5.5); line(c, 3, '#8A5630', -3, -320, -3, -110); box(c, -86, -104, 172, 96, 14, P.steel, 6); for (let i = 0; i < 6; i++) poly(c, P.steel2, 4, -80 + i * 27.5, -10, -56 + i * 27.5, -10, -68 + i * 27.5, 4); grin(c, 0, -66, 34, { look: [-0.7, 0.7], smil, color: WH }); }, rot);
}
// Øsa som henter den siste. Kommer fra (ax, ay), skåla er i (bx, by)
export function osa(c, ax, ay, bx, by, r = 44) {
  const bend = [(ax + bx) / 2, Math.min(ay, by) - 40]; for (const [w, f] of [[19, IN], [10, P.steel]]) { c.beginPath(); c.moveTo(ax, ay); c.quadraticCurveTo(bend[0], bend[1], bx, by - r * 0.4); ink(c, w, f); }
  c.beginPath(); c.ellipse(bx, by - r * 0.4, r, r * 0.3, 0, 0, TAU); fill(c, P.steel2, 5);
}
export function osaFront(c, bx, by, r = 44) { c.beginPath(); c.moveTo(bx - r, by - r * 0.4); c.quadraticCurveTo(bx - r * 0.9, by + r * 0.75, bx, by + r * 0.75); c.quadraticCurveTo(bx + r * 0.9, by + r * 0.75, bx + r, by - r * 0.4); c.quadraticCurveTo(bx, by + r * 0.1, bx - r, by - r * 0.4); c.closePath(); fill(c, P.steel, 5); line(c, 4, WH, bx - r * 0.66, by + r * 0.1, bx - r * 0.4, by + r * 0.42); }

// ---------- innenfra ----------
// on: 0 = helt mørkt, 1 = komfyren er på. eyes(i): 0..1 for hvert ansikt. look(x, y): hvor de ser. inn: hvor mye de lener seg fram.
export function rommet(k, { on = 0, eyes = () => 1, target = [0, 60], inn = 0 } = {}) {
  const { c, t, view: v } = k, G = 166, hot = 0.88 + 0.12 * Math.sin(t * 9) * (k.calm ? 0.3 : 1), hop = (i) => 1 + 0.07 * Math.sin(t * 7 + i * 1.7) * on * (k.calm ? 0.3 : 1);
  const look = (x, y) => { const d = Math.hypot(target[0] - x, target[1] - y) || 1; return [(target[0] - x) / d, (target[1] - y) / d]; };
  c.fillStyle = '#0B0614'; c.fillRect(v.l, v.t, v.w, v.h);
  faded(c, on, () => {
    const g = c.createLinearGradient(0, -270, 0, G); g.addColorStop(0, '#4A3A66'); g.addColorStop(0.6, '#7C4A68'); g.addColorStop(1, '#C87355'); c.fillStyle = g; c.fillRect(v.l, v.t, v.w, G - v.t);
    c.beginPath(); for (let y = G - 48; y > v.t; y -= 48) { c.moveTo(v.l, y); c.lineTo(v.r, y); } for (let i = Math.floor(v.l / 48); i * 48 < v.r; i++) { c.moveTo(i * 48, v.t); c.lineTo(i * 48, G); } c.lineWidth = 2; c.strokeStyle = 'rgba(255,225,196,.13)'; c.stroke();
    c.fillStyle = P.near; c.fillRect(v.l, G, v.w, v.b - G); for (let i = Math.floor(v.l / 80); i * 80 < v.r; i++) if (i % 2) for (const [y, h, s] of [[G + 2, 26, 0], [G + 54, 44, 0]]) poly(c, '#533F63', 0, i * 80, y, i * 80 + 80, y, i * 80 + 80 + (i * 80 - s) * 0.06, y + h, i * 80 + (i * 80 - s) * 0.05, y + h);
    line(c, 5, IN, v.l, G, v.r, G); glow(c, -330, 60, 330, '255,150,60', 0.55 * hot);
    // vinduet med månen
    box(c, 74, -236, 168, 132, 18, P.mid2, 5.5); box(c, 88, -222, 140, 104, 10, '#1E2148', 4.5); disc(c, 158, -168, 46, '#FFE9AE'); disc(c, 130, -196, 6, '#F2D28A'); disc(c, 190, -150, 5, '#F2D28A');
  });
  // alt som har et ansikt: i mørket er det bare øynene, og så går lyset på
  const face = (i, x, y, s, o = {}) => { const e = eyes(i); grin(c, x, y, s, { ...o, open: e, look: look(x, y), smil: on * (o.smil ?? 1), color: tone(P.eye, o.color || P.eye, on) }); if (e > 0.1 && on < 0.9) glow(c, x, y, s * 2.4, '255,170,60', 0.22 * e * (1 - on)); };
  face(0, 158, -178, 30, { color: '#7A4A20', smil: 0.8 });
  const body = (paint) => faded(c, on, paint);
  // kjøleskapet
  put(c, 356 - inn * 16, G + 8, () => { body(() => { box(c, -78, -330, 156, 330, 20, P.mid2, 6); line(c, 5, IN, -76, -196, 76, -196); box(c, -60, -260, 9, 42, 4, P.steel, 4); box(c, -60, -180, 9, 62, 4, P.steel, 4); box(c, 12, -150, 40, 32, 3, '#FFE9C4', 3.5); line(c, 3, '#CB8D4F', 19, -138, 44, -138); line(c, 3, '#CB8D4F', 19, -130, 36, -130); disc(c, 32, -151, 5, RD, 2.6); }); }, -0.05 * inn, 1, hop(1)); face(1, 362 - inn * 28, -92 * hop(1) - 6, 46);
  // komfyren: ovnen er munnen
  put(c, -330 + inn * 14, G + 8, () => { body(() => { box(c, -104, -196, 208, 196, 16, P.mid, 6); box(c, -114, -208, 228, 20, 8, P.near, 5); for (const a of [-72, -32, 32, 72]) { disc(c, a, -168, 10, P.near, 4); line(c, 4, P.lit, a, -170, a + 3, -177); } box(c, -84, -142, 168, 112, 16, P.near, 5); box(c, -72, -130, 144, 90, 12, P.lit); glow(c, 0, -62, 92, '255,235,140', 0.9 * hot);
    for (const [a, b] of [[-52, 0], [-26, 1], [2, 2], [28, 3], [54, 4]]) poly(c, '#FFD75A', 0, a - 14, -40, a + Math.sin(t * 8 + b) * 4, -76 - 9 * Math.sin(t * 11 + b * 2), a + 14, -40); box(c, -72, -130, 144, 90, 12, 'rgba(0,0,0,0)', 4.5); }); }, 0.04 * inn, 1, hop(2));
  face(2, -326 + inn * 20, 66, 50, { color: '#5A1630', smil: 0.9 });
  // gryta oppå, med lokk som hopper
  put(c, -330 + inn * 26, G - 198, () => { body(() => { const up = on * (6 + 6 * Math.abs(Math.sin(t * 8))); box(c, -66, -84, 132, 84, [8, 8, 26, 26], P.near, 6); box(c, -88, -68, 24, 14, 6, P.near, 5); box(c, 64, -68, 24, 14, 6, P.near, 5); put(c, 0, -88 - up, () => { box(c, -72, -10, 144, 16, 7, P.mid2, 5.5); disc(c, 0, -18, 10, P.mid2, 5); }, Math.sin(t * 8) * 0.07); for (const d of [-1, 1]) disc(c, d * 34, -90, 8 + 3 * Math.sin(t * 6 + d), '#BFE07A', 4); }); }, 0.03 * Math.sin(t * 8) * on, 1, hop(3)); face(3, -330 + inn * 26, G - 246, 34);
  // det som henger fra taket
  body(() => { box(c, -190, -258, 236, 12, 5, P.near, 4.5); });
  [[-128, 1, 4], [4, 0, 5]].forEach(([x, pan, i]) => put(c, x, -246, () => { body(() => { line(c, 4.5, IN, 0, -4, 0, 12); if (pan) { box(c, -7, 10, 14, 52, 5, '#7A4E3A', 5); disc(c, 0, 104, 50, P.near, 6); disc(c, 0, 104, 38, P.mid2, 4); } else { box(c, -7, 10, 14, 44, 5, '#7A4E3A', 5); box(c, -36, 52, 72, 78, [5, 5, 12, 12], P.steel, 5.5); box(c, -36, 116, 72, 14, [0, 0, 12, 12], WH, 4); } }); face(i, 0, pan ? 100 : 82, pan ? 28 : 24, { color: pan ? P.eye : '#5A1630', smil: 0.9 }); }, Math.sin(t * 2.4 + i) * 0.09 * (0.3 + on)));
}
