// Verden 5 på skjermen: «Over skyene». Brukes av render.js når brettet er i verden 5. Bakgrunnen er i sky-bg.js.
//
// Regelen for alt som er tegnet her: mykt. Strekene er blå og litt tynnere enn ellers, skyene sover, og ingenting kan skade noen.
// Alt følger det tingene sier (st: 0 rolig, 1 straks, 2 i gang, 3 ferdig) og tegnerens egen klokke. Har en ting off, er den ikke der.
//
// Rader den kjenner (type, og skin der det finnes flere utseender):
//   mover/lift  liten sky som bærer | stor | fold (fold i dyna)      pad    skytrampoline      hvile, stige      ting (skin er en av PYNT under, eller en på hotellet)
//   21  hus     st 0 flyr, 1 holder pusten, 2 PRRRT (hele rommet snurrer), 3 landet. hx, hy (piksler), air 0-100, w vind (minus mot venstre), tilt
//               i brettet: x, y, w og h er rommet, vegg til vegg. gates [{ h, x, w }] (høyde, midten og bredden av åpningen) og top (lokket), i ruter
//       hull    who: plass, -1 tomt, 10 pute, 11 gås. pute  blåsebelgen
//   22  hikk    st 1 venter, 2 i noen, 3 løser seg opp. who, t (tikk til neste)     spok  gjemmer seg (0), titter (1), sier BØ (2)     bjelle  st 3 ringt
//   23  band    st 1 males, 2 fast, 3 blafrer. who, p (se prikker)       stjerne  st 0 sover, 2 våken, 3 ferdig. bilde binder dem sammen. skin: 'stor' i brettet
//   24  dress, karm og knagg, slik de står i js/sky/dress.js
//   25  dyne, klokke, hand og sol, slik de står i js/sky/sol.js. y til sola er kanten den ligger bak (bordet). En ting med skin 'dynerull' tegnes ikke: rullen hører til dyna
// Kameraet (lock): et brett kan ha kamera: [{ from, to, x, y, w, h }] i ruter. Mens du er mellom from og to, står bildet stille på firkanten.
// I brettet (build) kan det også ligge decor: [{ kind, x, y, w, h, … }] i piksler. Det er pynt som aldri skifter og ikke sendes over nettet: en av PYNT her eller i hotel-art.js.
// En liten sky som sier poff, sola og månen er tegnet her. Det som er likt på hotellet (senga, puter, sofaer), lånes derfra.
import { drawChar, CHARS } from './sprites.js';
import { LEVELS } from './levels.js';
import { MIENER, thought, tree } from './film/kit.js';
import { door as filmDoor } from './film/door.js';
import { hotell, natthue } from './film/hotell.js';
import { sola, maanen, sau, doraBak } from './film/skyer.js';
import { trinn } from './sky/hvile.js';
import { prikker, STEP_W, STEP_H } from './sky/band.js';
import { lead } from './sky/visning.js';
import { PYNT as MOBLER, kind as snill } from './hotel-art.js';
import { createHeaven, frostTree } from './sky-bg.js';
import { createSenga } from './senga-art.js';
export { prikker as stepsOf, trinn as stairOf }; // regnet ut ett sted, og brukt av både reglene og tegningen

export const IN = '#2A2A55', STREK = 3.5; // strekene over skyene
const YE = '#FFC531', PK = '#FF8FA3', GULL = '#FFD66B', HVIT = '#FFFEFA', KINN = '#FFB9C8';
const T = Math.PI * 2, PW = 36, PH = 40, TILE = 40;
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, mix = (a, b, k) => a + (b - a) * k;
const hash = i => { const s = Math.sin(i * 127.1 + 3) * 43758.5; return s - Math.floor(s); };
const rnd = (a, b) => a + Math.random() * (b - a);
const back = u => { u = clamp(u) - 1; return 1 + 2.7 * u * u * u + 1.7 * u * u; }, ut = u => 1 - (1 - clamp(u)) ** 3;
const calmly = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

// Skyene man kan stå på, og fjellet, på hvert av de fem brettene. De er alltid lysere enn alt bak dem
export const GROUNDS = [
  { lys: '#F3F6FD', midt: '#D3DCEF', skygge: '#B2BFDC', strek: '#7F8DB4', fjell: '#7D8DBB', fjell2: '#6C7CAC', frost: '#F3F7FF' },
  { lys: '#F4F7FF', midt: '#CBD8FB', skygge: '#A6B8F0', strek: '#6F82C8', fjell: '#6F83CF', fjell2: '#6073C0', frost: '#EEF3FF' },
  { lys: '#EFFFFA', midt: '#C3EDE8', skygge: '#96D3D3', strek: '#4F97A0', fjell: '#4F8FA8', fjell2: '#437F99', frost: '#E2FBF6' },
  { lys: '#FDF5FF', midt: '#E6D2F5', skygge: '#C9AFE6', strek: '#8E70B8', fjell: '#8D75C4', fjell2: '#7C65B4', frost: '#F8EDFF' },
  { lys: '#FFFBF5', midt: '#FFE4DE', skygge: '#F6C3CC', strek: '#B9809F', fjell: '#B98CC2', fjell2: '#A87BB4', frost: '#FFF4F0' },
];
// Fargen til båndet ditt på himmelen: figurens egen, men sterk nok til å lyse i mørket
const GLO = ['#FF86A8', '#FFFFFF', '#3FE6D6', '#FF4F6E', '#7FDCFF', '#C58CFF', '#FFC4DE', '#FF8A4F', '#F2B878', '#FFD83D', '#C9F060', '#FFF0C0'];
export const glo = char => GLO[char] || GLO[8];

// ---------------------------------------------------------------- penn og papir

const ink = (c, w = STREK, f = IN) => { c.lineWidth = w; c.strokeStyle = f; c.lineJoin = c.lineCap = 'round'; c.stroke(); };
const fill = (c, f, w = 0) => { c.fillStyle = f; c.fill(); if (w) ink(c, w); };
const disc = (c, x, y, r, f, w = 0, ry = r) => { c.beginPath(); c.ellipse(x, y, Math.max(0, r), Math.max(0, ry), 0, 0, T); fill(c, f, w); };
const box = (c, x, y, w, h, r, f, lw = 0) => { c.beginPath(); c.roundRect(x, y, w, h, r); fill(c, f, lw); };
const poly = (c, f, lw, ...p) => { c.beginPath(); for (let i = 0; i < p.length; i += 2) c[i ? 'lineTo' : 'moveTo'](p[i], p[i + 1]); c.closePath(); fill(c, f, lw); };
const line = (c, lw, f, ...p) => { c.beginPath(); for (let i = 0; i < p.length; i += 2) c[i ? 'lineTo' : 'moveTo'](p[i], p[i + 1]); ink(c, lw, f); };
const heart = (c, x, y, s, f, lw = 0) => { c.beginPath(); c.moveTo(x, y + s * 0.9); c.bezierCurveTo(x - s * 1.7, y - s * 0.3, x - s * 0.7, y - s * 1.3, x, y - s * 0.35); c.bezierCurveTo(x + s * 0.7, y - s * 1.3, x + s * 1.7, y - s * 0.3, x, y + s * 0.9); c.closePath(); fill(c, f, lw); };
const starPath = (c, x, y, r, q = 0.52, a0 = -T / 4) => { for (let i = 0; i < 10; i++) { const a = a0 + i / 10 * T, k = i % 2 ? r * q : r; c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * k, y + Math.sin(a) * k); } c.closePath(); };

// Ansiktet til en sky. mood: sov, glad, oi, fnis, sur, hikk (kinn som ballonger). s = 1 er omtrent 30 piksler bredt
function face(c, x, y, s, mood = 'sov', f = IN, look = 0) {
  c.save(); c.translate(x, y); c.scale(s, s); const big = mood === 'hikk';
  c.globalAlpha *= 0.85; for (const d of [-1, 1]) disc(c, d * (big ? 15 : 13), big ? 7 : 5, big ? 8 : 4.4, big ? '#FF9DB0' : KINN, 0, big ? 7 : 3.1); c.globalAlpha /= 0.85;
  if (mood === 'sov' || mood === 'fnis') { const d = mood === 'sov' ? 3.6 : -4.4; c.beginPath(); for (const q of [-8, 8]) { c.moveTo(q - 3.8, 0); c.quadraticCurveTo(q, d, q + 3.8, 0); } ink(c, 2.5, f); }
  else for (const q of [-8, 8]) { if (mood === 'oi' || big) { disc(c, q, -1, 5, '#fff', 2.2); disc(c, q + look * 2, -1, 2, f); } else { disc(c, q + look * 1.6, -0.6, 2.6, f, 0, 3.6); disc(c, q + 0.9 + look * 1.6, -2, 1, '#fff'); } }
  if (mood === 'sur') line(c, 2.4, f, -12.5, -8.5, -5, -5.5), line(c, 2.4, f, 12.5, -8.5, 5, -5.5);
  c.beginPath(); if (mood === 'fnis') { c.moveTo(-5, 4); c.lineTo(5, 4); c.quadraticCurveTo(4.4, 10.5, 0, 10.5); c.quadraticCurveTo(-4.4, 10.5, -5, 4); c.closePath(); fill(c, '#B3404F', 2.2); } else if (mood === 'oi') { c.ellipse(0, 7.5, 2.6, 3.4, 0, 0, T); fill(c, '#B3404F', 2.2); } else if (big) { c.moveTo(-2.4, 7); c.quadraticCurveTo(0, 5, 2.4, 7); ink(c, 2.4, f); } else if (mood === 'sur') { c.moveTo(-3.8, 8); c.quadraticCurveTo(0, 4.6, 3.8, 8); ink(c, 2.4, f); } else if (mood === 'sov') { c.moveTo(-2.2, 5.8); c.quadraticCurveTo(0, 7.8, 2.2, 5.8); ink(c, 2.2, f); } else { c.moveTo(-4.4, 4.6); c.quadraticCurveTo(0, 9.6, 4.4, 4.6); ink(c, 2.5, f); }
  c.restore();
}
// En myk rand rundt en flat kloss: kuler langs bunnen (og sidene), aldri på toppen. c kan være et lerret eller en Path2D
function lumps(c, x, y, w, h, { r = 15, seed = 0, down = true, sides = 3, out = 5 } = {}) {
  const R = Math.min(r, h * 0.62, w * 0.3); if (down) { const n = Math.max(2, Math.round(w / (R * 1.5))); for (let i = 0; i < n; i++) { const q = R * (0.8 + hash(seed + i * 3) * 0.4), X = x + q * 0.7 + (w - q * 1.4) * (n > 1 ? i / (n - 1) : 0.5), Y = y + h - q + out * 1.4; c.moveTo(X + q, Y); c.arc(X, Y, q, 0, T); } }
  for (const [d, bit] of [[-1, 1], [1, 2]]) if (sides & bit) for (let Y = y + Math.min(h * 0.5, R * 1.1), i = 0; Y < y + h - R * 0.4; Y += R * 1.55, i++) { const q = Math.min(R, h * 0.5) * (0.82 + hash(seed + i * 7 + d) * 0.32), X = d < 0 ? x + q - out * hash(seed + i + 4) - 1 : x + w - q + out * hash(seed + i + 9) + 1; c.moveTo(X + q, Y); c.arc(X, Y, q, 0, T); }
}
// En hel liten sky, flat på toppen: alt som bærer noen. Tegnes i 0..w, 0..h, og kulene henger noen piksler under
function puffDeck(c, w, h, G, seed = 1, { glass = false } = {}) {
  const path = () => { c.beginPath(); c.roundRect(0, 0, w, h, Math.min(h / 2, 9)); lumps(c, 0, 0, w, h, { r: Math.max(8, h * 0.62), seed, sides: h > 20 ? 3 : 0, out: 4 }); };
  if (glass) { path(); ink(c, 2 * STREK); c.save(); path(); c.clip(); c.clearRect(-20, -20, w + 40, h + 40); c.fillStyle = 'rgba(214,240,255,.5)'; c.fillRect(-20, -20, w + 40, h + 40); c.fillStyle = 'rgba(255,255,255,.75)'; c.fillRect(-20, 0, w + 40, 4.5); for (let x = 10; x < w; x += 46) poly(c, 'rgba(255,255,255,.5)', 0, x + 12, 0, x + 20, 0, x + 8, h + 12, x, h + 12); c.restore(); return; }
  path(); ink(c, 2 * STREK); path(); c.fillStyle = G.midt; c.fill(); c.save(); path(); c.clip(); c.fillStyle = G.skygge; c.fillRect(-20, h - 1, w + 40, 30); c.fillStyle = G.midt; c.beginPath(); lumps(c, 0, 0, w, h, { r: Math.max(7, h * 0.52), seed, sides: 0, out: -2 }); c.fill(); c.fillStyle = G.lys; c.beginPath(); c.roundRect(-6, -6, w + 12, Math.max(9, h * 0.5) + 6, 5); c.fill(); c.restore();
}

// ---------------------------------------------------------------- ting

function goose(c, how) { // i en rute på 90 x 70, ser mot høyre. how: 'propp' (rompa i hullet, hodet inn i rommet), 'flyr'
  const B = '#F4F1EA'; if (how === 'flyr') { c.beginPath(); c.moveTo(6, 40); c.quadraticCurveTo(26, 24, 48, 36); c.lineTo(66, 28); c.quadraticCurveTo(60, 52, 36, 54); c.quadraticCurveTo(14, 54, 6, 40); fill(c, B, STREK); line(c, 11, IN, 60, 36, 76, 26); line(c, 5.5, B, 60, 36, 76, 26); disc(c, 78, 24, 6.5, B, 3); poly(c, '#FF9D3C', 2.6, 83, 21, 94, 25, 83, 28); disc(c, 79, 23, 1.5, IN); c.beginPath(); c.moveTo(20, 38); c.quadraticCurveTo(22, 6, 44, 4); c.quadraticCurveTo(40, 22, 48, 38); c.closePath(); fill(c, '#DAD5E4', STREK); return; }
  c.beginPath(); c.ellipse(24, 38, 21, 22, 0, 0, T); fill(c, B, STREK); line(c, 15, IN, 34, 32, 50, 16); line(c, 8.4, B, 34, 32, 50, 16); disc(c, 54, 15, 9.5, B, 3.2); poly(c, '#FF9D3C', 3, 61, 11, 77, 17, 61, 21); line(c, 2.4, IN, 50, 9, 58, 11.5); disc(c, 55, 14, 2, IN); c.beginPath(); c.moveTo(10, 34); c.quadraticCurveTo(26, 28, 34, 44); c.quadraticCurveTo(20, 52, 10, 34); fill(c, '#DAD5E4', 3);
}
function cushion(c, w, h, mood = 'glad') { c.beginPath(); c.moveTo(2, 2); c.quadraticCurveTo(w / 2, 7, w - 2, 2); c.quadraticCurveTo(w - 7, h / 2, w - 2, h - 2); c.quadraticCurveTo(w / 2, h - 7, 2, h - 2); c.quadraticCurveTo(7, h / 2, 2, 2); c.closePath(); fill(c, '#F6A9BE', STREK); face(c, w / 2, h / 2, w / 44, mood); }
function thunder(c, w, h, mood) { // den lille, svarte tordenskyen, og alle vil ha den med hjem
  const L = [[0.24, 0.55, 0.2], [0.5, 0.4, 0.29], [0.77, 0.54, 0.21], [0.4, 0.66, 0.2], [0.62, 0.67, 0.2]], p = () => { c.beginPath(); for (const [x, y, r] of L) { c.moveTo((x + r) * w, y * h); c.arc(x * w, y * h, r * w, 0, T); } }; poly(c, YE, 3, w * 0.52, h * 0.78, w * 0.4, h * 1.04, w * 0.5, h * 1.02, w * 0.44, h * 1.24, w * 0.66, h * 0.95, w * 0.55, h * 0.97, w * 0.63, h * 0.78);
  p(); ink(c, 2 * STREK); p(); c.fillStyle = '#5B5C92'; c.fill(); c.globalAlpha = 0.5; disc(c, w * 0.42, h * 0.27, w * 0.1, '#8E8FC4', 0, w * 0.05); c.globalAlpha = 1; for (const d of [-1, 1]) { disc(c, w * (0.5 + d * 0.15), h * 0.52, w * 0.075, '#fff', 2.4); disc(c, w * (0.5 + d * 0.15) + 1, h * 0.52 + 0.6, w * 0.036, IN); disc(c, w * (0.5 + d * 0.27), h * 0.64, w * 0.06, '#FF9DB0', 0, w * 0.042); } c.beginPath(); if (mood === 'fnis') { c.moveTo(w * 0.42, h * 0.64); c.lineTo(w * 0.58, h * 0.64); c.quadraticCurveTo(w * 0.5, h * 0.84, w * 0.42, h * 0.64); c.closePath(); fill(c, '#B3404F', 2.2); } else { c.moveTo(w * 0.44, h * 0.64); c.quadraticCurveTo(w * 0.5, h * 0.72, w * 0.56, h * 0.64); ink(c, 2.4); }
}
function ghost(c, w, h, boo) { // spøkelsesskyen som kurerer hikke
  const m = w / 2; c.beginPath(); c.moveTo(w * 0.08, h * 0.92); c.bezierCurveTo(-w * 0.02, h * 0.1, w * 0.3, 0, m, 0); c.bezierCurveTo(w * 0.7, 0, w * 1.02, h * 0.1, w * 0.92, h * 0.92); for (let i = 0; i < 4; i++) { const a = w * (0.92 - i * 0.21); c.quadraticCurveTo(a - w * 0.105, h * (i % 2 ? 0.72 : 1.1), a - w * 0.21, h * 0.92); } c.closePath(); fill(c, '#F7F4FF', STREK); c.globalAlpha = 0.6; c.beginPath(); c.ellipse(w * 0.76, h * 0.55, w * 0.1, h * 0.26, 0.1, 0, T); fill(c, '#DCD3F4'); c.globalAlpha = 1;
  if (boo) { for (const d of [-1, 1]) { disc(c, m + d * w * 0.17, h * 0.33, w * 0.1, IN, 0, h * 0.11); disc(c, m + d * w * 0.17 + 2, h * 0.29, 2.6, '#fff'); c.beginPath(); c.moveTo(m + d * w * 0.38, h * 0.5); c.quadraticCurveTo(m + d * w * 0.7, h * 0.3, m + d * w * 0.62, h * 0.12); ink(c, 13); ink(c, 6.5, '#F7F4FF'); } c.beginPath(); c.ellipse(m, h * 0.6, w * 0.15, h * 0.16, 0, 0, T); fill(c, '#B3404F', 3); disc(c, m, h * 0.69, w * 0.08, '#FF8FA3', 0, h * 0.05); }
  else { for (const d of [-1, 1]) { disc(c, m + d * w * 0.15, h * 0.36, 3, IN, 0, 4.4); disc(c, m + d * w * 0.28, h * 0.47, 4.6, KINN, 0, 3.2); } c.beginPath(); c.moveTo(m - 5, h * 0.47); c.quadraticCurveTo(m, h * 0.54, m + 5, h * 0.47); ink(c, 2.6); }
}
function bell(c, w, h, on) { const f = on ? GULL : '#9FB0E2', m = w / 2; disc(c, m, h * 0.9, w * 0.13, on ? '#F0A93A' : '#7F92CC', 3); c.beginPath(); c.moveTo(m - w * 0.12, h * 0.12); c.quadraticCurveTo(m, h * 0.02, m + w * 0.12, h * 0.12); c.quadraticCurveTo(w * 0.86, h * 0.3, w * 0.84, h * 0.62); c.quadraticCurveTo(w * 0.86, h * 0.72, w * 0.98, h * 0.8); c.lineTo(w * 0.02, h * 0.8); c.quadraticCurveTo(w * 0.14, h * 0.72, w * 0.16, h * 0.62); c.quadraticCurveTo(w * 0.14, h * 0.3, m - w * 0.12, h * 0.12); c.closePath(); fill(c, f, STREK); c.globalAlpha = 0.6; c.beginPath(); c.moveTo(w * 0.29, h * 0.6); c.quadraticCurveTo(w * 0.27, h * 0.36, w * 0.42, h * 0.22); ink(c, 3.4, on ? '#FFF6CF' : '#D5DEFA'); c.globalAlpha = 1; face(c, m, h * 0.5, w / 50, on ? 'fnis' : 'sov'); }
function sleepyStar(c, r, on, big) { // en stjerne i et stjernebilde. Tegnes i 0..2r
  c.beginPath(); starPath(c, r, r + 1, r - 5, 0.56); c.lineJoin = 'round'; ink(c, 15); c.beginPath(); starPath(c, r, r + 1, r - 5, 0.56); ink(c, 8, on ? GULL : '#8FA6CC'); fill(c, on ? GULL : '#8FA6CC'); if (on) { c.globalAlpha = 0.6; disc(c, r * 0.86, r * 0.55, r * 0.1, '#FFF7D4', 0, r * 0.2); c.globalAlpha = 1; } face(c, r, r * 1.06, r / (big ? 24 : 25), on ? 'fnis' : 'sov');
}
function frame(c, w, h, on, flat) { // tom dørkarm med stjerner i. flat: ligger i gulvet
  const arch = flat ? [9, 9, 9, 9] : [w / 2, w / 2, 3, 3], arch2 = flat ? [5, 5, 5, 5] : [w / 2 - 7, w / 2 - 7, 0, 0]; box(c, 0, 0, w, h, arch, '#B07A4E', STREK); c.globalAlpha = 0.5; c.beginPath(); c.roundRect(3.6, 3.6, w - 7.2, h, arch); ink(c, 2, '#E2B58A'); c.globalAlpha = 1; const i = 7; c.beginPath(); c.roundRect(i, i, w - 2 * i, h - (flat ? 2 * i : i), arch2); fill(c, on ? '#3B2E8C' : '#5A5C88', 3); c.save(); c.clip();
  if (on) { disc(c, w * 0.5, h * 0.62, w * 0.34, '#6A4FC4', 0, h * 0.3); disc(c, w * 0.5, h * 0.66, w * 0.2, '#A583F0', 0, h * 0.18); for (let q = 0; q < 12; q++) { c.beginPath(); starPath(c, i + hash(q * 3) * (w - 2 * i), i + hash(q * 3 + 1) * (h - i), 2 + hash(q) * 2.4, 0.4); fill(c, q % 3 ? '#FFF6CF' : '#BFE9FF'); } } else face(c, w / 2, h * (flat ? 0.5 : 0.45), 0.8, 'sov'); c.restore();
}
function clockFace(c, r, mood, u, need = 3) { // vekkerklokka. Tegnes rundt (0, 0), med r som radius på skiva
  for (const d of [-1, 1]) { line(c, 9, IN, d * r * 0.52, r * 0.72, d * r * 0.72, r * 1.08); line(c, 4, '#8E9BC8', d * r * 0.52, r * 0.72, d * r * 0.72, r * 1.08); disc(c, d * r * 0.76, r * 1.12, r * 0.2, '#6E7BB4', 3.4); disc(c, d * r * 0.76, r * 1.12, r * 0.07, HVIT); c.save(); c.rotate(d * 0.62); c.beginPath(); c.arc(0, -r * 0.98, r * 0.42, Math.PI, 0); c.closePath(); fill(c, GULL, STREK); disc(c, 0, -r * 1.44, r * 0.09, HVIT, 3); c.restore(); } line(c, 9, IN, 0, -r * 0.9, 0, -r * 1.24); box(c, -r * 0.3, -r * 1.4, r * 0.6, r * 0.2, 5, '#F58FA9', STREK);
  disc(c, 0, 0, r, '#7FC4E8', STREK); disc(c, 0, 0, r * 0.82, HVIT, 3); if (u > 0) { c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, r * 0.78, -T / 4, -T / 4 + clamp(u) * T * 0.9999); c.closePath(); fill(c, '#FFE08A'); } for (let i = 0; i < need; i++) { const a = -T / 4 + i / need * T; line(c, 3, IN, Math.cos(a) * r * 0.6, Math.sin(a) * r * 0.6, Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8); } face(c, 0, -r * 0.02, r / 26, mood);
}
function paw(c, w, how) { // den store, søvnige hånda til sola. 0..w, håndflata ned. how: 'flat' | 'krok'
  const F = '#FFD15C', h = w * 0.62; const finger = (x, a, l, lw) => { c.save(); c.translate(x, h * 0.62); c.rotate(a); line(c, lw + 7, IN, 0, 0, 0, l); line(c, lw, F, 0, 0, 0, l); c.restore(); }; const k = how === 'krok' ? 0.8 : 1, S = [[0.2, 0.34, 0.3], [0.4, 0.1, 0.38], [0.6, -0.08, 0.38], [0.8, -0.3, 0.28]]; for (const [x, a, l] of S) finger(w * x, a, w * l * k * 0.62, w * 0.17);
  box(c, w * 0.08, h * 0.02, w * 0.84, h * 0.74, w * 0.24, F, STREK); for (const [x, a, l] of S) { c.save(); c.translate(w * x, h * 0.62); c.rotate(a); line(c, w * 0.17, F, 0, -h * 0.12, 0, w * l * k * 0.62); c.restore(); } c.globalAlpha = 0.6; c.beginPath(); c.ellipse(w * 0.34, h * 0.2, w * 0.13, h * 0.08, -0.2, 0, T); fill(c, '#FFF0B8'); c.globalAlpha = 1; for (const x of [0.3, 0.5, 0.7]) line(c, 2.4, '#E59F33', w * x, h * 0.62, w * x, h * 0.76);
}

// Det som bare er til å se på. (c, w, h, o) => tegner i 0..w, 0..h
const PYNT = {
  tre(c, w, h, o) { frostTree(c, w / 2, h, h - 4, IN, IN); frostTree(c, w / 2, h, h - 4, o.G.strek, HVIT); },
  sau(c, w, h) { sau(c, w / 2, h, h / 66, 0, { sov: 1, ton: 'natt' }); },
  benk(c, w, h, o) { puffDeck(c, w, Math.min(h, 24), o.G, 5); },
  bolster(c, w, h) { box(c, 0, 0, w, h, h / 2, '#F6A9BE', STREK); for (const x of [h * 0.45, w - h * 0.45]) line(c, 3, IN, x, 3, x, h - 3); face(c, w / 2, h * 0.46, Math.min(1.2, h / 26), 'sov'); },
  lospute(c, w, h) { cushion(c, w, h, 'glad'); },
  stein(c, w, h, o) { poly(c, o.G.fjell, STREK, w * 0.04, h, w * 0.1, h * 0.34, w * 0.3, h * 0.05, w * 0.74, 2, w * 0.94, h * 0.4, w * 0.98, h); c.save(); c.clip(); poly(c, o.G.frost, 0, 0, 0, w, 0, w, h * 0.34, w * 0.72, h * 0.22, w * 0.5, h * 0.4, w * 0.28, h * 0.24, 0, h * 0.5); c.restore(); },
  hengsler(c, w, h) { c.setLineDash([9, 9]); box(c, 4, 4, w - 8, h - 4, [w / 2 - 4, w / 2 - 4, 2, 2], '#3A2F72', STREK); c.setLineDash([]); for (let q = 0; q < 8; q++) disc(c, 12 + hash(q) * (w - 24), 16 + hash(q + 20) * (h - 24), 1.6, '#FFF6CF'); for (const y of [0.34, 0.74]) { box(c, -5, h * y - 8, 20, 16, 4, GULL, 3); for (const d of [-3.4, 3.4]) disc(c, 5, h * y + d, 1.6, IN); } },
};

// ---------------------------------------------------------------- tegneren

const BULE = (c, t, kryss, k = 1) => { // kinnene fulle av tordensky. kryss: to hikker i samme kropp, og øynene i kryss
  c.strokeStyle = IN; for (const d of [-17, 17]) { c.beginPath(); c.arc(d, -5, 10.5, 0, T); fill(c, '#fff', 4); c.beginPath(); c.arc(d + (kryss ? -Math.sign(d) * 6 : Math.sin(t * 3) * 2), -4, 4.2, 0, T); c.fillStyle = IN; c.fill(); }
  for (const d of [-1, 1]) { c.beginPath(); c.arc(d * (26 + 5 * k), 14, 11 + 6 * k, 0, T); fill(c, '#FF9DB0', 4.4); c.beginPath(); c.arc(d * (24 + 5 * k), 8, 3, 0, T); c.fillStyle = '#FFD3DB'; c.fill(); } c.beginPath(); c.arc(0, 16, 4, 0, T); fill(c, '#7C2036', 3.4);
};
const KAV = (c, t) => { for (const d of [-17, 17]) { c.beginPath(); for (let j = 0; j <= 14; j++) { const r = j * 0.66, g = j * 0.8 + t * 9; c[j ? 'lineTo' : 'moveTo'](d + Math.cos(g) * r, Math.sin(g) * r); } ink(c, 3.4); } c.beginPath(); c.ellipse(0, 15, 6, 5 + Math.sin(t * 20), 0, 0, T); fill(c, '#B3262F', 3); }; // ør

// api: det render.js låner bort
export function createSky({ ctx, badge, tag, emit, cam, size, marks, nick }) {
  const heaven = createHeaven();
  let W = 1, H = 1, dpr = 1, z = 1, sc = 1, t = 0, dt = 0, v = null, meId = null, still = false, theme = 0, G = GROUNDS[0], sim = 0, me = null, hus = null;

  // ---------- lagrede småbilder ----------
  const cache = new Map(); let k = 1; // oppløsningen, i trinn, så zoom ikke fyller minnet
  const rezoom = () => { z = cam.z; sc = z * dpr; k = Math.pow(1.3, Math.ceil(Math.log(sc) / Math.log(1.3))); };
  function pic(key, w, h, paint, over = 5, res = k) { // paint tegner i 0..w, 0..h, og over er luft rundt
    const id = key + '@' + res.toFixed(2); let s = cache.get(id);
    if (!s) {
      if (cache.size > 220) cache.delete(cache.keys().next().value);
      const cv = document.createElement('canvas'), c = cv.getContext('2d'); cv.width = Math.ceil((w + 2 * over) * res); cv.height = Math.ceil((h + 2 * over) * res);
      c.scale(res, res); c.translate(over, over); c.lineJoin = c.lineCap = 'round'; paint(c, w, h); s = { cv, w: w + 2 * over, h: h + 2 * over, over }; cache.set(id, s);
    }
    return s;
  }
  const put = (s, x, y) => ctx.drawImage(s.cv, x - s.over, y - s.over, s.w, s.h);
  const at = (x, y, f, a = 0, sx = 1, sy = sx) => { ctx.save(); ctx.translate(x, y); if (a) ctx.rotate(a); if (sx !== 1 || sy !== 1) ctx.scale(sx, sy); f(ctx); ctx.restore(); };
  const see = (a, f) => { if (a <= 0.01) return; const was = ctx.globalAlpha; ctx.globalAlpha = was * clamp(a); f(); ctx.globalAlpha = was; };
  const halo = f => pic('skinn' + f, 64, 64, c => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, f + 'F2'); g.addColorStop(0.4, f + '70'); g.addColorStop(1, f + '00'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); }, 0, 1);
  const shine = (x, y, r, a = 0.5, f = '#FFE79A') => see(a, () => ctx.drawImage(halo(f).cv, x - r, y - r, 2 * r, 2 * r));
  const sway = (i, a = 0.05, sp = 1.6) => still ? 0 : Math.sin(t * sp + i * 0.7) * a;
  const bySeat = i => v.players.find(p => p.seat === i), seatGlo = i => { const p = bySeat(i); return glo(p ? p.char : (i + 12) % 12); };

  // ---------- brettet slik det er tegnet: det som ikke er i øyeblikksbildet ----------
  let plan = null;
  function readLevel() {
    const n = v.players.length; if (plan && plan.level === v.level && plan.mock === v.mock && plan.n === n) return;
    const L = v.mock || LEVELS[v.level] || {}, d = v.mock || (L.build ? L.build(Math.max(1, n)) : {}), fresh = !plan || plan.level !== v.level || plan.mock !== v.mock, objs = d.objects || [];
    plan = { level: v.level, mock: v.mock, n, defs: new Map(objs.map(o => [o.id, o])), objs, decor: d.decor || [], demos: L.demos || [], rests: d.rests || L.rests || [] };
    if (fresh) { forget(); sky5 = null; ground.key = ''; cache.clear(); }
  }
  const def = o => plan.defs.get(o.id) || o, there = o => !o.off;
  // was: når skiftet hver ting tilstand sist?
  const was = new Map(), forget = () => { ras = null; for (const m of [was, slide, seen, calls, splats, flats, bonks]) m.clear(); poffs.length = takks.length = 0; }; // nytt brett, eller en klokke som er stilt tilbake
  function since(o, key = 'st') { const id = key + o.id; let q = was.get(id); if (!q) was.set(id, q = { v: o[key], at: t - 9, from: o[key] }); else if (q.v !== o[key]) { q.from = q.v; q.v = o[key]; q.at = t; } return q; }
  const slide = new Map(); // verdier som glir mykt mot målet
  function glide(key, to, sp = 10) { const a = slide.get(key), n = a === undefined ? to : a + (to - a) * (1 - Math.exp(-dt * sp)); slide.set(key, n); return n; }
  const calls = new Map(), ago = type => { const c = calls.get(type); return c ? t - c.t : 99; }; // hvor lenge siden hendelsen

  // ---------------------------------------------------------------- bakken: skyer med flat topp, og fjell med frost
  const ground = { key: '', part: 480 };
  const inHus = s => hus && s.x >= hus.x - 1 && s.x + s.w <= hus.x + hus.w + 1 && s.y >= hus.y - 1 && s.y + s.h <= hus.y + hus.h + 1;
  function readGround() {
    let sum = 0; for (const s of v.solids) sum += s.x * 3 + s.y * 5 + s.w * 7 + s.h * 11; const key = [v.level, v.solids.length, v.width, v.height, sum, plan.n].join('|'); if (key === ground.key) return; ground.key = key;
    const all = v.solids.filter(s => s.kind !== 'choco' && !inHus(s) && !plan.decor.some(o => o.over && o.x <= s.x && o.y <= s.y && o.x + o.w >= s.x + s.w && o.y + o.h >= s.y + s.h));
    const ext = all.map(s => { const l = s.x <= 0 ? 1500 : 0, r = s.x + s.w >= v.width ? 1500 : 0, b = s.y + s.h >= v.height - 1 ? 700 : 0, a = s.y <= 0 ? 700 : 0; return { x: s.x - l, y: s.y - a, w: s.w + l + r, h: s.h + b + a, src: s }; });
    const touches = (x, y, o) => ext.some(e => e !== o && x >= e.x && x <= e.x + e.w && y >= e.y && y <= e.y + e.h);
    const g = { out: new Path2D(), body: new Path2D(), rockOut: new Path2D(), rock: new Path2D(), parts: new Map(), thin: [], faces: [], trees: [], room: v.solids.filter(s => inHus(s)) };
    const part = x => { const i = Math.floor(x / ground.part); let q = g.parts.get(i); if (!q) g.parts.set(i, q = { puff: new Path2D(), cap: new Path2D(), crack: new Path2D(), frost: new Path2D() }); return q; }; // delt opp, så bare det synlige tegnes
    ext.forEach((e, n) => {
      if (e.src.kind === 'thin') { g.thin.push(e.src); return; } const rock = e.src.kind === 'brick';
      const x0 = Math.max(e.x, -640), x1 = Math.min(e.x + e.w, v.width + 640), y0 = Math.max(e.y, -640), y1 = Math.min(e.y + e.h, v.height + 200), mid = (e.y + Math.min(e.y + e.h, v.height)) / 2;
      const L = !touches(e.x - 4, mid, e) && e.x > -100, Rr = !touches(e.x + e.w + 4, mid, e) && e.x + e.w < v.width + 100, B = !touches(e.x + e.w / 2, e.y + e.h + 4, e) && e.y + e.h < v.height;
      const R = Math.min(10, e.w / 2, e.h / 2), rad = [touches(e.x - 2, e.y + 3, e) ? 0 : R, touches(e.x + e.w + 2, e.y + 3, e) ? 0 : R, 0, 0];
      if (rock) { // kantete, med frost på toppen
        const p = new Path2D(), J = i => (hash(n * 13 + i) - 0.5) * 7; p.moveTo(e.x + 2, e.y); p.lineTo(e.x + e.w - 2, e.y); if (Rr) for (let y = e.y + 34, i = 0; y < Math.min(e.y + e.h, v.height + 300) - 20; y += 44, i++) p.lineTo(e.x + e.w + J(i) - 2, y); p.lineTo(e.x + e.w, e.y + e.h); p.lineTo(e.x, e.y + e.h); if (L) for (let y = Math.min(e.y + e.h, v.height + 300) - 20, i = 40; y > e.y + 34; y -= 44, i++) p.lineTo(e.x + J(i) + 2, y); p.closePath(); g.rockOut.addPath(p); g.rock.addPath(p);
        for (let x = x0 + 26; x < x1 - 20; x += 74) for (let y = y0 + 52, r = 0; y < y1 - 20; y += 78, r++) { const X = x + (r % 2 ? 34 : 0) + hash(x + y) * 16; if (X > x1 - 30) continue; const q = part(X).crack; q.moveTo(X, y); q.lineTo(X + 15, y + 9); q.lineTo(X + 10, y + 24); q.lineTo(X - 8, y + 17); q.closePath(); }
      } else {
        for (const q of [g.out, g.body]) { q.roundRect(e.x, e.y, e.w, e.h, rad); if (e.h < 60 || B || L || Rr) { const big = e.h > 60 ? 19 : 13; lumps(q, e.x, e.y, e.w, Math.min(e.h, v.height + 60 - e.y), { r: big, seed: n * 5, down: B, sides: (L ? 1 : 0) + (Rr ? 2 : 0), out: 6 }); } }
        for (let y = y0 + 58, r = 0; y < y1 - 6; y += 46, r++) for (let x = x0 + 20 + (r % 2) * 50; x < x1 - 20; x += 100) { const X = x + hash(x * 0.7 + y) * 22, w = 24 + hash(x + y * 3) * 14; if (X - w < e.x + 4 || X + w > e.x + e.w - 4) continue; const q = part(X).puff; q.moveTo(X - w, y); q.arc(X - w * 0.42, y, w * 0.58, Math.PI, T * 0.86); q.arc(X + w * 0.42, y + 1, w * 0.52, Math.PI * 1.15, T); } // små bølger inne i skya
      }
      // toppen: lys kant, litt bulkete, med en myk frynse nedover
      let open = [[e.x, e.x + e.w]]; for (const o of ext) if (o !== e && o.src.kind !== 'thin' && o.y < e.y && o.y + o.h >= e.y - 1) open = open.flatMap(([a, b]) => o.x >= b || o.x + o.w <= a ? [[a, b]] : [[a, o.x], [o.x + o.w, b]].filter(m => m[1] - m[0] > 3));
      if (e.src.y > 0) for (let [a, b] of open) {
        a = Math.max(a, -620); b = Math.min(b, v.width + 620); const deep = Math.min(rock ? 15 : 20, e.h * 0.5);
        for (let x = a; x < b - 0.5;) { const m = Math.min(b, (Math.floor(x / ground.part) + 1) * ground.part), q = part(x + 0.1)[rock ? 'frost' : 'cap'], c = Math.max(1, Math.round((m - x) / (rock ? 26 : 34))), w = (m - x) / c, l = x === a && !touches(a - 3, e.y + 3, e) ? 5 : 0, r = m === b && !touches(b + 3, e.y + 3, e) ? 5 : 0; q.moveTo(x, e.y + deep * 0.7); q.lineTo(x, e.y - 1 + l); q.quadraticCurveTo(x, e.y - 1, x + l, e.y - 1); q.lineTo(m - r, e.y - 1); q.quadraticCurveTo(m, e.y - 1, m, e.y - 1 + r); q.lineTo(m + 0.5, e.y + deep * 0.7); for (let i = c; i > 0; i--) q.quadraticCurveTo(x + (i - 0.5) * w, e.y + deep * (1.1 + hash(i + x) * 0.5), x + (i - 1) * w, e.y + deep * 0.7); q.closePath(); x = m; }
        if (!rock && b - a > 150 && e.h > 70) for (let x = a + 74 + hash(n) * 40; x < b - 50; x += 420) g.faces.push({ x, y: e.y + 46, s: 1.25 + hash(x) * 0.35, top: e.y, a: x - 70, b: x + 70 }); // en og annen har ansikt
        if (!rock && !plan.decor.some(o => o.kind === 'tre') && b - a > 280) for (let x = a + 150 + hash(n + 5) * 60; x < b - 90; x += 520) if (!ext.some(o => o !== e && x > o.x - 20 && x < o.x + o.w + 20 && o.y < e.y && o.y + o.h > e.y - 110)) g.trees.push({ x, y: e.y, h: 62 + hash(x + 3) * 34 });
      }
    });
    ground.g = g;
  }
  function drawGround(x0, x1) {
    const g = ground.g, P = [], lo = cam.y - H / 2 / z - 60, hi = cam.y + H / 2 / z + 60; for (let i = Math.floor(x0 / ground.part) - 1; i <= x1 / ground.part; i++) if (g.parts.has(i)) P.push(g.parts.get(i));
    const sol = Sol(), bed = sol ? [sol.x - 330, sol.x + (sol.w || 0) + 330] : [0, 0]; for (const o of g.trees) if ((o.x < bed[0] || o.x > bed[1]) && o.x > x0 - 60 && o.x < x1 + 60 && o.y > lo && o.y < hi + 80) at(o.x, o.y + 4, () => put(pic('rimtre' + Math.round(o.h), 70, o.h, (c, w, h) => { see2(c, 0.55, () => frostTree(c, w / 2, h, h - 4, G.strek, G.lys)); }), -35, -o.h), sway(o.x, 0.025, 1.1));
    ctx.lineJoin = 'round'; ctx.strokeStyle = IN; ctx.lineWidth = 2 * STREK; ctx.stroke(g.rockOut); ctx.fillStyle = G.fjell; ctx.fill(g.rock); ctx.fillStyle = G.fjell2; for (const p of P) ctx.fill(p.crack); ctx.fillStyle = G.frost; for (const p of P) ctx.fill(p.frost);
    ctx.stroke(g.out); ctx.fillStyle = G.midt; ctx.fill(g.body); ctx.strokeStyle = G.skygge; ctx.lineWidth = 4; ctx.lineCap = 'round'; for (const p of P) ctx.stroke(p.puff); ctx.fillStyle = G.lys; for (const p of P) ctx.fill(p.cap);
    for (const f of g.faces) if (f.x > x0 - 40 && f.x < x1 + 40 && f.y > lo && f.y < hi) { const on = v.players.some(p => !p.done && !p.away && p.ground && p.x + 18 > f.a && p.x + 18 < f.b && Math.abs(p.y + PH - f.top) < 6), hop = v.players.some(p => { const q = seen.get(p.id); return q && t - q.land < 0.5 && q.x > f.a && q.x < f.b && Math.abs(q.y + PH - f.top) < 10; }); const m = hop ? 'oi' : on ? 'fnis' : 'sov'; put(pic(`fjes${m}${f.s.toFixed(1)}`, 50, 34, c => face(c, 25, 15, f.s * 0.95, m, G.strek)), f.x - 25, f.y - 17 + sway(f.x, 1.2, 1.4)); if (m === 'sov') zed(f.x + 24, f.y - 14, f.x, 0.7); }
    for (const s of g.thin) if (s.x < x1 + 20 && s.x + s.w > x0 - 20 && s.y > lo && s.y < hi) wisp(s.x, s.y, s.w, s.h);
  }
  const see2 = (c, a, f) => { c.globalAlpha = a; f(); c.globalAlpha = 1; };
  const wisp = (x, y, w, h) => put(pic(`dott${w}x${h}`, w, Math.max(13, Math.min(h, 20)), (c, W2, H2) => puffDeck(c, W2, H2, G, w), 12), x, y);
  function zed(x, y, i, s = 1) { if (still) { put(pic('z' + s, 14 * s, 14 * s, c => { c.scale(s, s); line(c, 7, IN, 3, 3, 11, 3, 3, 11, 11, 11); line(c, 3, '#fff', 3, 3, 11, 3, 3, 11, 11, 11); }), x, y - 14); return; } for (let j = 0; j < 2; j++) { const u = (t * 0.4 + j / 2 + hash(i)) % 1, q = s * (0.6 + u * 0.6); see(Math.sin(u * Math.PI), () => at(x + u * 16 * s, y - u * 34 * s, () => put(pic(s > 1.5 ? 'zstor' : 'z', 14, 14, c => { line(c, 7, IN, 3, 3, 11, 3, 3, 11, 11, 11); line(c, 3, '#fff', 3, 3, 11, 3, 3, 11, 11, 11); }, 5, s > 1.5 ? k * 2.6 : k), -7, -7), 0, q)); } }
  const platform = o => { // en sky som bærer. Den ser dit den er på vei
    const skin = o.skin || def(o).skin, old = slide.get('x' + o.id), vx = old === undefined || !dt ? 0 : clamp((o.x - old) / dt / 90, -1, 1); slide.set('x' + o.id, o.x); const look = glide('s' + o.id, vx, 5), on = v.players.some(p => p.ground && !p.away && p.x + 30 > o.x && p.x + 6 < o.x + o.w && Math.abs(p.y + PH - o.y) < 5);
    if (skin === 'fold') { const h = Math.max(o.h, 46); put(pic(`fold${o.w}x${h}`, o.w, h, (c, w) => { c.beginPath(); c.moveTo(-6, h); c.quadraticCurveTo(2, h * 0.6, 0, 10); c.quadraticCurveTo(0, 0, 14, 0); c.lineTo(w - 14, 0); c.quadraticCurveTo(w, 0, w, 10); c.quadraticCurveTo(w - 2, h * 0.6, w + 6, h); c.closePath(); fill(c, '#B9A7EE', STREK); c.save(); c.clip(); c.strokeStyle = '#D2C6F8'; c.lineWidth = 3; c.beginPath(); for (let x = -h; x < w + h; x += 38) { c.moveTo(x, 0); c.lineTo(x + h, h); c.moveTo(x + h, 0); c.lineTo(x, h); } c.stroke(); c.fillStyle = '#EDE6FF'; c.fillRect(-6, 0, w + 12, 6); c.restore(); }, 12), o.x, o.y); return; }
    if (skin === 'stor') return bigCloud(o);
    const h = Math.max(18, Math.min(o.h, 30)), pip = on ? 3 : 0, y = o.y; put(pic(`bar${o.w}x${h}`, o.w, h, (c, W2, H2) => puffDeck(c, W2, H2, G, o.w + 3), 14), o.x, y); if (o.w >= 50) put(pic(`barfjes${on ? 1 : 0}${Math.round(look * 2)}`, 40, 26, c => face(c, 20, 10, 0.82, on ? 'fnis' : 'glad', G.strek, Math.round(look * 2) / 2)), o.x + o.w / 2 - 20 + look * 6, y + h * 0.62 - 9 + pip * 0);
    if (o.need > 1 && o.have !== undefined) badge(o.have || 0, o.need, sc, o.x + o.w / 2, o.y + h + 14);
  };

  // ---------------------------------------------------------------- brett 21: hotellet i lufta
  const gatesOf = D => (D.gates || []).map(g => Array.isArray(g) ? { h: g[0], x: g[1], w: g[2] } : g);
  const huset = o => ({ cx: o.x + o.w / 2, cy: o.y + o.h / 2, hx: o.hx || 0, hy: o.hy || 0 });
  function flight() { // fjellveggene, geitryggene av sky og lokket, som bare er tegnet. Alt etter hx og hy
    const o = hus, D = def(o), { cx, hx, hy } = huset(o), roof = o.y - 96, gates = gatesOf(D), l = cam.x - W / 2 / z - 40, r = cam.x + W / 2 / z + 40, up = cam.y - H / 2 / z - 200, dn = cam.y + H / 2 / z + 200;
    const next = o.st ? null : gate(); if (next) { const mid = cx + next.x * TILE - hx, w = o.w + 40, near2 = clamp((22 - (next.h * TILE - hy) / TILE) / 6), ok = Math.abs(mid - cx) < (next.w * TILE - o.w) / 2; see((ok ? 0.5 : 0.38 + sway(1, 0.1, 5)) * near2, () => ctx.drawImage(pic('maanestripe', 128, 4, c => { const q = c.createLinearGradient(0, 0, 128, 0); for (const [i, f] of [[0, '00'], [0.05, 'FF'], [0.12, 'B0'], [0.88, 'B0'], [0.95, 'FF'], [1, '00']]) q.addColorStop(i, '#F2F7FF' + f); c.fillStyle = q; c.fillRect(0, 0, 128, 4); }, 0, 1).cv, mid - w / 2, up, w, dn - up)); // en stråle gjennom åpningen, så bred som huset: dit skal vi
      if (!ok && !still) { const f = Math.sign(mid - cx); for (const e of [-1, 1]) for (let i = 0; i < 3; i++) { const u = (t * 0.9 + i / 3) % 1; see(near2 * Math.sin(u * Math.PI), () => at(cx + e * (o.w / 2 + 70) + f * (u - 0.5) * 70, o.y + o.h * 0.55, () => put(pic('vei', 26, 40, c => { line(c, 13, IN, 6, 5, 20, 20, 6, 35); line(c, 6.6, '#fff', 6, 5, 20, 20, 6, 35); }), -13, -20), 0, f, 1)); } } }
    for (const g of gates) { const y = roof - (g.h * TILE - hy), mid = cx + g.x * TILE - hx, a = mid - g.w * TILE / 2, b = mid + g.w * TILE / 2; if (y < up - 700 || y > dn) continue;
      const kind = g.h < 45 ? 'fjell' : g.h < 80 ? 'sky' : 'torden';
      for (const d of [-1, 1]) { const e = d < 0 ? a : b; if (d < 0 ? e < l - 20 : e > r + 20) continue; at(e, y, () => put(pic('vegg' + kind, 640, 190, c => cliff(c, kind), 12), 0, -95), 0, -d * -1, 1); }
    }
    if (o.st < 3) { const y = o.y - 40 - ((D.top || 115) * TILE - hy); if (y > up - 60 && y < dn + 260) { const s = pic('lokk', 600, 260, c => { c.beginPath(); c.rect(-20, -20, 640, 200); for (let i = 0; i < 9; i++) { const X = i * 75, R = 44 + hash(i % 8) * 22; c.moveTo(X + R, 176); c.arc(X, 176, R, 0, T); } fill(c, '#5D6A99', 0); c.beginPath(); c.rect(-20, -20, 640, 150); for (let i = 0; i < 9; i++) { const X = i * 75 + 30, R = 40 + hash(i % 8 + 5) * 20; c.moveTo(X + R, 136); c.arc(X, 136, R, 0, T); } fill(c, '#6F7DAC'); face(c, 160, 186, 2.2, 'sov', '#3C466F'); face(c, 440, 180, 1.8, 'sov', '#3C466F'); }, 0); const over = hy > (D.top || 115) * TILE ? pic('lokktopp', 600, 90, c => { for (const [f, d, k] of [['#8C99C6', 0, 1], ['#C9D3EE', 7, 0.9]]) { c.beginPath(); for (let i = 0; i < 9; i++) { const X = i * 75, R = (44 + hash(i % 8 + 11) * 24) * k; c.moveTo(X + R, 62 + d); c.arc(X, 62 + d, R, 0, T); } fill(c, f, 0); } c.fillStyle = '#6F7DAC'; c.fillRect(-20, 66, 640, 40); }, 0) : null;
      for (let X = Math.floor(l / 600) * 600; X < r; X += 600) { if (over) put(over, X, y - 314); put(s, X, y - 236); } if (y - 230 > up && hy <= (D.top || 115) * TILE) { ctx.fillStyle = '#6F7DAC'; ctx.fillRect(l, up, r - l, y - 232 - up); } } }
    rocket(o);
  }
  // PRRRT: skyer av luft ut under huset. Til slutt kommer den store skya opp nedenfra, og der blir hotellet sittende
  function rocket(o) {
    const u = t - since(o).at, m = o.x + o.w / 2, low = o.y + o.h;
    if (o.st === 2) for (let i = 0; i < 18; i++) { const q = (t * 1.5 + i / 18) % 1, X = m + (hash(i) - 0.5) * o.w * 0.7 + (hash(i + 9) - 0.5) * 190 * q, r = 14 + q * 40; see((1 - q) * 0.85 * clamp(u * 2) * clamp((9.7 - u) * 2), () => at(X, low + 6 + q * 300, () => put(pic('pruff' + i % 3, 80, 80, c => disc(c, 40, 40, 36, ['#FFFFFF', '#DDF4E4', '#FBE3EA'][i % 3], 0, 34)), -40, -40), 0, r / 40)); }
    if (o.st < 2 || (o.st === 2 && u < 8.6)) return; const e = o.st === 3 ? 0 : 1 - back(clamp((u - 8.6) / 1.4)), w = o.w + 260, sq = o.st === 3 && u < 0.5 && !still ? 1 + 0.12 * Math.sin(u / 0.5 * Math.PI) : 1;
    at(m, low + 26 + e * 420, () => put(pic('landingssky' + w, w, 74, c => { puffDeck(c, w, 74, G, 77); for (const d of [-1, 1]) face(c, w / 2 + d * (o.w / 2 + 62), 26, 1.7, d < 0 ? 'fnis' : 'glad', G.strek); }, 40), -w / 2, 0), 0, sq, 2 - sq);
  }
  function cliff(c, kind) { // en hylle som stikker ut fra høyre, med spissen i (0, 95). 640 lang
    if (kind === 'fjell') { const p = () => { c.beginPath(); c.moveTo(660, 6); c.lineTo(420, 14); c.lineTo(250, 34); c.lineTo(150, 44); c.lineTo(60, 66); c.lineTo(2, 92); c.lineTo(24, 112); c.lineTo(110, 124); c.lineTo(190, 156); c.lineTo(380, 170); c.lineTo(660, 186); c.closePath(); }; p(); fill(c, '#66739F', STREK); c.save(); c.clip(); poly(c, '#F1F5FF', 0, 660, 0, 420, 10, 250, 30, 150, 40, 60, 62, 0, 90, 26, 88, 70, 80, 92, 92, 150, 66, 196, 78, 250, 54, 330, 66, 420, 38, 520, 52, 660, 34); for (const [x, y] of [[150, 110], [260, 130], [350, 100], [470, 140], [560, 104]]) poly(c, '#55618E', 0, x, y, x + 34, y + 12, x + 22, y + 34, x - 16, y + 22); c.restore(); return; }
    const F = kind === 'sky' ? ['#DCE5F6', '#B4C2DF', '#7F8DB4'] : ['#7885B0', '#5C6898', '#39426E'], L = [[34, 95, 30], [82, 78, 40], [86, 116, 34], [150, 66, 50], [158, 122, 46], [230, 70, 58], [240, 128, 50], [320, 62, 60], [330, 126, 56], [420, 66, 62], [430, 128, 56], [520, 62, 60], [530, 126, 58], [620, 66, 64], [630, 126, 58]], p = (dy = 0, q = 1) => { c.beginPath(); for (const [x, y, r] of L) { c.moveTo(x + r * q, y + dy); c.arc(x, y + dy, r * q, 0, T); } }; p(); ink(c, 2 * STREK); p(); c.fillStyle = F[1]; c.fill(); c.save(); p(); c.clip(); p(-16, 0.96); c.fillStyle = F[0]; c.fill(); c.restore(); face(c, 122, 104, 1.6, kind === 'sky' ? 'sov' : 'sur', F[2]);
    if (kind === 'torden') poly(c, YE, 3, 250, 150, 226, 186, 246, 184, 232, 214, 274, 176, 254, 178, 268, 150);
  }
  function drawHus(o) { // hotellet utenpå og inni. Rutene er ekte hull, så himmelen farer forbi utenfor
    const w = o.w, h = o.h, air = o.air ?? 100, limp = air < 55 ? 2 : air < 78 ? 1 : 0, tight = o.st === 1, big = still ? 1 : 1 + glide('stor', tight ? 0.05 : 0, 2.4) + (tight ? Math.sin(t * 40) * 0.004 : 0), cx = o.x + w / 2, D = v.door, wx = D ? D.x + D.w / 2 - o.x : w / 2;
    at(cx, o.y + h, () => { put(pic(`hus${w}x${h}`, w, h, c => shell(c, w, h, wx), 96), -w / 2, -h); }, 0, big, big);
    if (limp) see(0.34 * limp, () => put(pic(`krøll${w}`, w, h, c => { for (let i = 0; i < 16; i++) { const x = 60 + hash(i) * (w - 120), y = 60 + hash(i + 30) * (h - 160); c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 14, y + 10, x + 6, y + 24); c.quadraticCurveTo(x - 4, y + 36, x + 12, y + 46); ink(c, 3, '#7FAF9C'); } }), o.x, o.y));
    if (tight) see(0.24 + sway(1, 0.05, 12), () => { ctx.fillStyle = '#FF6F7E'; ctx.fillRect(o.x + 6, o.y + 6, w - 12, h - 12); });
    for (const d of [-1, 1]) { const q = pic('kinn', 64, 44, c => disc(c, 32, 22, 30, '#FF9DB0', 0, 20)); see(o.st ? 0.95 : 0.6, () => put(q, d < 0 ? o.x - 40 : o.x + w - 24, o.y + h * 0.3)); } // kinnene, utenpå
    for (let i = 0; i < 3; i++) { const px = o.x + w * [0.3, 0.7, 0.86][i] - 26, fall = i === 1 ? clamp(ago('krasj') / 0.5) : 1, hang = i === 1 && ago('krasj') < 6; at(px + 26, o.y + h * 0.17, () => put(pic('bilde' + i, 52, 44, c => { box(c, 0, 0, 52, 44, 5, '#F2CC74', STREK); box(c, 7, 7, 38, 30, 3, ['#CFE6F5', '#F9D3DC', '#E4DAF6'][i], 2.4); if (i === 1) heart(c, 26, 22, 8, '#F3859B'); else { poly(c, '#fff', 0, 9, 36, 20, 16, 28, 28, 34, 20, 43, 36); } }), -26, 0), hang ? (still ? 0.6 : 0.62 + Math.sin(ago('krasj') * 9) * 0.5 * (1 - fall * 0.7)) : sway(i * 3, 0.03) + (o.tilt || 0) * -0.012); }
  }
  function shell(c, w, h, wx) {
    const m = '#CFEBDD', K = '#FFF6E3'; // taket med snø, rør som dingler, og to tøfler
    for (const [x, l] of [[w * 0.18, 34], [w * 0.34, 50], [w * 0.62, 40], [w * 0.8, 56]]) { line(c, 14, IN, x, h, x + 4, h + l); line(c, 7.4, '#D9A441', x, h, x + 4, h + l); box(c, x - 6, h + l - 5, 20, 9, 3, '#F2CC74', 3); }
    c.beginPath(); c.moveTo(-26, 4); c.quadraticCurveTo(10, -22, 56, -66); c.lineTo(w - 56, -66); c.quadraticCurveTo(w - 10, -22, w + 26, 4); c.closePath(); fill(c, '#8F79C2', STREK + 0.6); for (const y of [-22, -44]) line(c, 3, '#7B66AE', 6 - y * 0.9, y, w - 6 + y * 0.9, y); c.beginPath(); c.moveTo(44, -58); c.quadraticCurveTo(50, -84, 86, -82); c.lineTo(w - 86, -82); c.quadraticCurveTo(w - 50, -84, w - 44, -58); for (let i = 12; i > 0; i--) { const a = 44 + (w - 88) * i / 12, q = (w - 88) / 12; c.quadraticCurveTo(a - q / 2, -58 + 14 + hash(i) * 14, a - q, -58); } c.closePath(); fill(c, '#FFFEFA', STREK);
    box(c, 0, 0, w, h, [12, 12, 18, 18], m, STREK + 0.6); c.save(); c.beginPath(); c.roundRect(0, 0, w, h, 12); c.clip(); c.fillStyle = '#E6F5EC'; for (let x = 40; x < w - 40; x += 60) c.fillRect(x, 0, 30, h); c.fillStyle = '#B5DBC8'; for (let x = 55, n = 0; x < w - 40; x += 60, n++) for (let y = 34 + (n % 2) * 30; y < h - 120; y += 60) heart(c, x, y, 3.6, '#B5DBC8');
    c.fillStyle = K; c.fillRect(0, h - 128, w, 90); c.fillStyle = '#E8D9BC'; for (let x = 52; x < w - 60; x += 78) { c.beginPath(); c.roundRect(x, h - 114, 64, 62, 5); c.fill(); } c.fillStyle = '#D9A441'; c.fillRect(0, h - 131, w, 5); c.restore();
    const pane = (x, y, a, b) => { const r = [a / 2, a / 2, 3, 3]; box(c, x - a / 2 - 9, y - 9, a + 18, b + 15, [a / 2 + 9, a / 2 + 9, 5, 5], '#F2CC74', STREK); c.save(); c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.roundRect(x - a / 2, y, a, b, r); c.fillStyle = '#000'; c.fill(); c.restore(); c.save(); c.beginPath(); c.roundRect(x - a / 2, y, a, b, r); c.clip(); c.fillStyle = 'rgba(255,255,255,.16)'; poly(c, 'rgba(255,255,255,.2)', 0, x - a * 0.4, y + b, x + a * 0.05, y, x + a * 0.25, y, x - a * 0.18, y + b); c.restore(); c.beginPath(); c.roundRect(x - a / 2, y, a, b, r); ink(c, 3); line(c, 5, HVIT, x, y + 2, x, y + b - 2); line(c, 5, HVIT, x - a / 2 + 2, y + b * 0.45, x + a / 2 - 2, y + b * 0.45); };
    pane(wx, h - 236, 150, 188); for (const d of [-1, 1]) { const x = w / 2 + d * w * 0.255; if (Math.abs(x - wx) > 130) pane(x, h - 238, 84, 92); } if (Math.abs(wx - w / 2) > 130) pane(w / 2, h - 238, 84, 92); box(c, -7, h - 10, w + 14, 16, 7, K, STREK);
  }
  function drawRoom() { // golvet, veggene, hyllene og møblene i rommet
    for (const s of ground.g.room) { const D = def(s), floor = s.w > hus.w * 0.6, wall = s.h > 100 && !floor;
      if (floor || wall) { put(pic(`rom${s.w}x${s.h}${floor ? 'g' : 'v'}`, s.w, s.h, (c, w, h) => { if (wall) { box(c, 2, 0, w - 4, h, 5, '#A3D5BE', STREK); c.fillStyle = '#B9E2CD'; c.fillRect(w * 0.36, 3, w * 0.28, h - 6); } else if (s.y < hus.y + 80) { box(c, 0, 0, w, h, 6, '#FFF6E3', STREK); c.fillStyle = '#D9A441'; c.fillRect(4, h - 9, w - 8, 4); } else { box(c, 0, 0, w, h, 6, '#A3D5BE', STREK); box(c, 0, 7, w, 8, 3, '#F2CC74', 3); box(c, 0, -2.5, w, 13, 6, '#B9A3DE', STREK); c.fillStyle = '#9F86CC'; for (let x = 12; x < w - 10; x += 16) c.fillRect(x, 2.4, 7, 2.4); } }), s.x, s.y); continue; }
      const kind = D.skin || (s.y + s.h >= hus.y + hus.h - 60 && s.h >= 30 ? 'sofa' : 'hylle'); if (kind === 'sofa') { const w = s.w + 16; put(pic(`sofa${w}`, w, s.h + 14, (c, a, b) => MOBLER.sofa(c, a, b), 10), s.x - 8, s.y - 14); }
      else if (s.x > hus.x + 60 && s.x + s.w < hus.x + hus.w - 60) { for (const x of [s.x + 24, s.x + s.w - 24]) { line(ctx, 6, IN, x, hus.y + 38, x, s.y + 4); line(ctx, 2.6, GULL, x, hus.y + 38, x, s.y + 4); } put(pic(`krone${s.w}`, s.w, 40, (c, w) => { for (const x of [16, w / 2, w - 16]) { c.beginPath(); c.moveTo(x - 9, 12); c.quadraticCurveTo(x, 20, x + 9, 12); ink(c, 7); disc(c, x, 27, 9, '#FFF3C4', 3, 10); disc(c, x - 2, 25, 3, '#fff'); } box(c, 0, 0, w, 14, 7, '#F2CC74', STREK); snill(c, w / 2, 6.6, 0.6, 'kos'); }, 10), s.x, s.y); for (const x of [16, s.w / 2, s.w - 16]) shine(s.x + x, s.y + 27, 34, 0.45); }
      else put(pic(`hylle${s.w}`, s.w, 15, (c, w) => { for (const x of w > 130 ? [22, w - 22] : [w / 2]) { c.beginPath(); c.moveTo(x - 9, 12); c.quadraticCurveTo(x, 24, x + 9, 12); ink(c, 8); ink(c, 3.4, '#F2CC74'); } box(c, 0, 0, w, 14, 7, '#F2CC74', STREK); box(c, 6, -2, w - 12, 8, 4, '#B9A3DE', 3); }, 14), s.x, s.y); }
  }
  function drawHole(o, front) { // hullet i veggen. Tomt: lufta fyker ut. Fullt: noen sitter der, og rompa stikker ut på utsida
    const cx = o.x + o.w / 2, cy = o.y + o.h / 2, r = Math.min(o.w, o.h) / 2, side = !hus ? -1 : o.x < hus.x + 60 ? -1 : o.x + o.w > hus.x + hus.w - 60 ? 1 : 0, dn = side ? 0 : hus && o.y > hus.y + hus.h / 2 ? 1 : -1, open = (o.who ?? -1) < 0 && o.st < 2, u = t - since(o, 'who').at;
    if (open && front) marks.push([o.x - 4, o.y - 4, o.w + 8, o.h + 8]); // et tomt hull skal aldri stå bak et navn
    if (!front) {
      // Tapetet er revnet i runde fliker, og bak er det lys himmel. Ingen spisser: ingenting her skal se farlig ut
      put(pic('hull' + r, 2 * r, 2 * r, c => { for (let i = 0; i < 9; i++) { const a = i / 9 * T + 0.2, q = r + 1.5 + hash(i) * 2; c.save(); c.translate(r + Math.cos(a) * q, r + Math.sin(a) * q); c.rotate(a); c.beginPath(); c.ellipse(0, 0, 6, 7.6 + hash(i + 4) * 1.6, 0, 0, T); fill(c, i % 2 ? '#FFF6E3' : '#CFEBDD', 3); c.restore(); } disc(c, r, r, r - 1, '#8FC3F0', 3.2); c.save(); c.beginPath(); c.arc(r, r, r - 2.4, 0, T); c.clip(); disc(c, r + 2, r + 5, r - 5, '#C6E4FB'); disc(c, r - 6, r + 13, 8, '#fff'); disc(c, r + 5, r + 15, 9, '#fff'); disc(c, r + 13, r + 12, 6, '#fff'); c.restore(); }, 14), o.x, o.y);
      if (open && !still && hus && hus.st < 1) { ctx.beginPath(); for (let i = 0; i < 6; i++) { const q = (t * 1.9 + i / 6) % 1, l = (1 - q) * 118, s = (hash(i) - 0.5) * 70 * (1 - q), X = cx - side * l + (dn ? s : 0), Y = cy - dn * l + (dn ? 0 : s), X2 = cx - side * l * 0.72 + (dn ? s * 0.6 : 0), Y2 = cy - dn * l * 0.72 + (dn ? 0 : s * 0.6); ctx.moveTo(X, Y); ctx.lineTo(X2, Y2); } see(0.85, () => ink(ctx, 3.2, '#fff')); }
      return;
    }
    const out = open || !hus ? 0 : back(u / 0.25), ex = side < 0 ? hus.x - 2 : side > 0 ? hus.x + hus.w + 2 : cx, ey = dn > 0 ? hus.y + hus.h + 2 : dn < 0 ? hus.y - 2 : cy;
    if (!open && hus) { const p = bySeat(o.who), f = o.who === 10 ? '#F6A9BE' : o.who === 11 ? '#F4F1EA' : p ? CHARS[p.char]?.color || '#fff' : '#fff', jig = still ? 0 : Math.sin(t * 7 + o.x) * 0.07; at(ex, ey, () => put(pic('rompe' + f, 40, 30, c => { for (const d of [-1, 1]) disc(c, 20 + d * 9, 0, 14, f, STREK, 17); c.fillStyle = f; c.fillRect(8, -16, 24, 12); line(c, 3, IN, 20, 0, 20, 14); disc(c, 9, 8, 3.6, '#FF9DB0', 0, 2.6); disc(c, 31, 8, 3.6, '#FF9DB0', 0, 2.6); }, 24), -20, -3), side ? -side * Math.PI / 2 + jig : dn < 0 ? Math.PI + jig : jig, out * 1.05); }
    if (o.who === 10) at(cx, cy, () => put(pic('putepropp', 46, 36, c => cushion(c, 46, 36, 'oi')), -23, -18), sway(o.x, 0.14, 13), out); // en pute som vrikker på seg
    else if (o.who === 11) { const s = side || 1; at(cx, cy, () => put(pic('gaaspropp', 90, 70, c => goose(c, 'propp')), -28, -38), sway(o.x, 0.05, 4), -s * out, out); }
  }
  function drawPouf(o) { // blåsebelgen midt på golvet: hopp på den, så får hotellet pusten
    const u = t - since(o).at, hit = o.st === 2 && u < 0.4 && !still ? 1 - 0.5 * Math.sin(u / 0.4 * Math.PI) : 1 + sway(3, 0.02, 2), h = Math.max(30, o.h + 12); at(o.x + o.w / 2, o.y + o.h, () => put(pic(`belg${o.w}`, o.w, h, (c, w) => { for (let i = 0; i < 3; i++) { const y = h * (0.42 + i * 0.18); c.beginPath(); c.roundRect(4 + (i % 2) * 5, y, w - 8 - (i % 2) * 10, h * 0.2, 6); fill(c, i % 2 ? '#CF8FA6' : '#F3AEBE', 3.2); } box(c, 0, 0, w, h * 0.46, h * 0.23, '#F58FA9', STREK); snill(c, w / 2, h * 0.2, 0.85, 'kos'); }, 8), -o.w / 2, -h), 0, 2 - hit, hit);
    if (o.st === 2 && u < 0.4 && !still) see(1 - u / 0.4, () => { for (const d of [-1, 1]) line(ctx, 4, '#fff', o.x + o.w / 2 + d * (o.w / 2 + 8 + u * 60), o.y + o.h - 10, o.x + o.w / 2 + d * (o.w / 2 + 26 + u * 90), o.y + o.h - 14); });
  }
  // Skyggen av veggen faller over den delen av hotellet som er på vei til å treffe den. Da ser alle hvilken side som må unna
  function hazard(o) {
    const D = def(o), { cx, hx, hy } = huset(o); if (o.st) return; const g = gatesOf(D).filter(g => g.h * TILE > hy - 40).sort((a, b) => a.h - b.h)[0]; if (!g) return; const far = (g.h * TILE - hy) / TILE, a = clamp((13 - far) / 5) * 0.34; if (a < 0.02) return; const mid = cx + g.x * TILE - hx, l = mid - g.w * TILE / 2, r = mid + g.w * TILE / 2, x0 = o.x - 26, x1 = o.x + o.w + 26;
    see(a * (still ? 1 : 0.8 + 0.2 * Math.sin(t * 6)), () => { ctx.save(); ctx.beginPath(); ctx.moveTo(o.x - 26, o.y + 4); ctx.quadraticCurveTo(o.x + 10, o.y - 22, o.x + 48, o.y - 72); ctx.lineTo(o.x + o.w - 48, o.y - 72); ctx.quadraticCurveTo(o.x + o.w - 10, o.y - 22, o.x + o.w + 26, o.y + 4); ctx.lineTo(o.x + o.w, o.y + 4); ctx.lineTo(o.x + o.w, o.y + o.h); ctx.lineTo(o.x, o.y + o.h); ctx.lineTo(o.x, o.y + 4); ctx.closePath(); ctx.clip(); ctx.fillStyle = '#2A2A72'; if (l > x0) ctx.fillRect(x0, o.y - 80, Math.min(l, x1) - x0, o.h + 90); if (r < x1) ctx.fillRect(Math.max(r, x0), o.y - 80, x1 - Math.max(r, x0), o.h + 90); ctx.restore(); });
  }
  function geese(o) { const hy = (o.hy || 0) / TILE; if (o.st || hy < 38 || hy > 84) return; for (let i = 0; i < 5; i++) { const w = o.w + 700, X = o.x - 350 + ((t * 70 + i * 74) % w), Y = o.y - 70 - Math.abs(i - 2) * 26 + Math.sin(t * 3 + i) * 8; at(X, Y, () => put(pic('gaas', 90, 60, c => goose(c, 'flyr')), -45, -30), 0, 0.8, 0.8 * (still ? 1 : 0.86 + Math.sin(t * 9 + i) * 0.16)); } }

  // ---------------------------------------------------------------- hvileplasser, stiger, glasskyer: det som går igjen på alle brettene
  const paintBig = (c, w, h) => { c.beginPath(); c.moveTo(0, 0); puffDeck(c, w, h, G, w + 1); };
  const past = o => { const L = v.objects.filter(q => q.type === 'hvile'); return L.indexOf(o) < L.findIndex(q => q.id === v.bed); }; // skyene dere alt er forbi, er våkne. Det står ikke i raden (hvile.js)
  function bigCloud(o, st = o.st || (past(o) ? 3 : 0)) { // en stor sky alle får plass på. Den sover, gjesper når noen kommer, og er rosa i kinnene etterpå
    const h = Math.max(40, Math.min(o.h, 52)), u = t - since(o).at, yawn = st === 1 && u < 1.2 || st === 3 && since(o).from === 1 && u < 0.7, x = o.x, y = o.y, m = o.x + o.w / 2; put(pic(`stor${o.w}x${h}`, o.w, h, c => paintBig(c, o.w, h), 34), x, y);
    if (yawn) put(pic('gjesp', 70, 50, c => { for (const q of [-13, 13]) { c.beginPath(); c.moveTo(35 + q - 6, 16); c.quadraticCurveTo(35 + q, 10, 35 + q + 6, 16); ink(c, 3.4, G.strek); disc(c, 35 + q * 1.7, 26, 6.5, KINN, 0, 4.4); } disc(c, 35, 31, 9, '#B3404F', 3, 11); disc(c, 35, 37, 5, '#FF8FA3', 0, 3.6); }), m - 35, y + 4); else put(pic(`storfjes${st ? 1 : 0}`, 70, 44, c => face(c, 35, 16, 1.7, st ? 'fnis' : 'sov', G.strek)), m - 35, y + 10); if (!st && !yawn) zed(m + 40, y + 6, o.x);
  }
  function drawStair(o) { // en stige av lys i fargen til den som kom først opp. Trinnene popper fram ett for ett, ovenfra og ned
    if (!o.st) return; const f = seatGlo(o.who), S = trinn(o), n = o.st === 3 ? S.length : Math.floor((sim - (o.k || 0)) / 5), age = o.st === 3 ? 9 : (sim - (o.k || 0)) / 60; if (n <= 0) return;
    see(0.55, () => { ctx.beginPath(); let a = null; S.slice(0, n).forEach(q => { const x = q.x + q.w / 2, y = q.y + 4; if (a) ctx.quadraticCurveTo(a[0], (a[1] + y) / 2 + 14, x, y); else { ctx.moveTo(o.x + o.w / 2, o.y + 6); ctx.lineTo(x, y); } a = [x, y]; }); ink(ctx, 5, f); });
    const s = pic('trinn' + f, 60, 11, (c, w, h) => { box(c, 0, 0, w, h, 5.5, f, 3); c.globalAlpha = 0.85; box(c, 5, 2, w - 10, 3.4, 1.7, '#fff'); }); S.slice(0, n).forEach((q, i) => { const u = clamp((age - i * 5 / 60) / 0.25), g = back(u); shine(q.x + 30, q.y + 8, 40, 0.3 + sway(i * 2, 0.08, 3), f); at(q.x + 30, q.y + 5, () => put(s, -30, -5), 0, g, g); });
  }
  function drawGlass(o) { // glassky: holder alle, helt til noen hikker på den
    const u = t - since(o).at, w = o.w, h = Math.max(16, Math.min(24, o.h)); if (o.st === 2) { if (u > 0.05) see(0.5, () => { ctx.setLineDash([4, 9]); ctx.beginPath(); ctx.roundRect(o.x + 4, o.y + 2, w - 8, h - 6, 8); ink(ctx, 2.6, '#E8F4FF'); ctx.setLineDash([]); }); return; }
    const g = since(o).from === 2 ? back(u / 0.35) : 1, on = v.players.some(p => p.ground && !p.away && Math.abs(p.y + PH - o.y) < 4 && p.x + 30 > o.x && p.x + 6 < o.x + w); at(o.x + w / 2, o.y, () => put(pic(`glass${w}`, w, h, (c, a, b) => puffDeck(c, a, b, G, w, { glass: true }), 12), -w / 2, 0), 0, g, g); if (w > 50) put(pic('glassfjes' + (on ? 1 : 0), 40, 26, c => face(c, 20, 10, 0.72, on ? 'oi' : 'glad')), o.x + w / 2 - 20, o.y + 3);
  }
  function drawNet(o) { put(pic(`nett${o.w}`, o.w, 34, (c, w) => { const y = q => 5 + Math.sin(q * Math.PI) * 14; for (const d of [0, 9]) { c.beginPath(); for (let i = 0; i <= 30; i++) c[i ? 'lineTo' : 'moveTo'](i / 30 * w, y(i / 30) + d); ink(c, 7); ink(c, 3, G.lys); } c.beginPath(); for (let x = 8; x < w - 14; x += 14) { c.moveTo(x, y(x / w)); c.lineTo(x + 14, y((x + 14) / w) + 9); c.moveTo(x + 14, y((x + 14) / w)); c.lineTo(x, y(x / w) + 9); } ink(c, 2, G.lys); for (const x of [4, w - 4]) { disc(c, x, 8, 13, G.midt, STREK); disc(c, x - 2, 5, 8, G.lys); } }, 16), o.x, o.y - 5); }

  // ---------------------------------------------------------------- brett 22: hikken
  const hikker = p => v.objects.filter(o => o.type === 'hikk' && !o.off && o.st === 2 && o.who === p.seat);
  function drawHik(o) { if (o.st !== 1 && o.st !== 3) return; const u = t - since(o).at, g = o.st === 3 ? 1 - clamp(u / 0.4) : back(u / 0.3), y = o.y + sway(o.x + 2, 4, 2.4); if (o.st === 1) shine(o.x + o.w / 2, y + o.h / 2, 46, 0.35, '#FFF3B8'); if (g > 0.02) at(o.x + o.w / 2, y + o.h / 2, () => put(pic('torden', 48, 44, c => thunder(c, 48, 44, 'fnis')), -24, -22), sway(o.x, 0.12, 3), g); }
  function drawSpook(o) { // spøkelsesskya har gjemt seg bak en annen sky. Så sier den BØ, med hele kroppen
    const boo = o.st === 2, u = t - since(o).at, big = def(o).big || 1, w = 74 * big, h = 82 * big, x = o.x + o.w / 2, y = o.y + o.h, up = boo ? 1 + (still ? 0.2 : 0.55 * Math.sin(clamp(u / 0.5) * Math.PI)) : 1, peek = still ? 0 : Math.sin(t * 1.3 + o.x) * 4; at(x, y + 6, () => put(pic('spok' + (boo ? 1 : 0) + big, w, h, c => ghost(c, w, h, boo), 26), -w / 2, -h), boo ? sway(1, 0.12, 24) : sway(o.x, 0.06), up * (boo ? 1 : 0.86), up * (boo ? 1 : 0.86) + peek * 0.004);
    if (boo) at(x + 62 * big, y - h * up - 6, () => put(pic('bo', 104, 66, c => { c.beginPath(); for (let i = 0; i < 22; i++) { const a = i / 22 * T, r = i % 2 ? 0.78 : 1; c[i ? 'lineTo' : 'moveTo'](52 + Math.cos(a) * 50 * r, 33 + Math.sin(a) * 31 * r); } c.closePath(); fill(c, HVIT, STREK); c.lineJoin = 'round'; c.beginPath(); c.moveTo(27, 20); c.lineTo(27, 45); c.moveTo(27, 20); c.quadraticCurveTo(43, 20, 41, 27); c.quadraticCurveTo(40, 31.5, 27, 32); c.quadraticCurveTo(45, 32, 43, 39); c.quadraticCurveTo(42, 45, 27, 45); ink(c, 5.4); c.beginPath(); c.ellipse(60, 32.5, 9.5, 12.5, 0, 0, T); ink(c, 5.4); line(c, 4, IN, 51, 45, 70, 20); line(c, 5.6, IN, 81, 18, 80, 34); disc(c, 79.6, 43, 3.2, IN); }), -52, -33), -0.12, back(u / 0.18) * big); // bildet av et rop
  }
  function drawBell(o) { const on = o.st === 3, u = t - since(o).at, w = o.w || 40, h = o.h || 44; line(ctx, 6, IN, o.x + w / 2, o.y - 46, o.x + w / 2, o.y + 5); line(ctx, 2.4, HVIT, o.x + w / 2, o.y - 46, o.x + w / 2, o.y + 5); put(pic('bjelleknute', 46, 24, c => puffDeck(c, 46, 18, G, 4), 8), o.x + w / 2 - 23, o.y - 62); if (on || o.st === 1) shine(o.x + w / 2, o.y + h / 2, on ? 60 : 44, on ? 0.5 : 0.3); at(o.x + w / 2, o.y, () => put(pic(`klokke${w}${on ? 1 : 0}`, w, h, c => bell(c, w, h, on)), -w / 2, 0), (on || o.st === 1) && u < 2.4 && !still ? Math.sin(u * 13) * 0.5 * (1 - u / 2.4) : sway(o.x, 0.05)); }

  function drawTak(o) { // istaket man skaller i, og den svære klokka (g) som skal ha seg noen skaller
    const u = o.u || 0, hit = ago('bonk'), c0 = calls.get(o.g ? 'gong' : 'bonk'), mine = c0 && Math.abs(c0.x - o.x - o.w / 2) < o.w && Math.abs(c0.y - o.y - o.h / 2) < 200 ? t - c0.t : 99, jolt = mine < 0.7 && !still ? Math.sin(mine * 46) * (1 - mine / 0.7) : 0, m = o.x + o.w / 2;
    if (o.g) { const H3 = o.h * 1.42, swing = mine < 2.4 && !still ? Math.sin(mine * 7) * 0.2 * (1 - mine / 2.4) : sway(3, 0.02); line(ctx, 11, IN, m, o.y - 190, m, o.y - 34); line(ctx, 5, HVIT, m, o.y - 190, m, o.y - 34); put(pic('gongsky', 150, 34, c => { puffDeck(c, 150, 30, G, 6); face(c, 75, 13, 1.1, 'glad', G.strek); }, 14), m - 75, o.y - 214); shine(m, o.y + o.h * 0.4, 150, 0.25 + u / 300);
      at(m, o.y - 40, () => put(pic(`gong${o.w}${u > 0 ? 1 : 0}`, o.w, H3, c => bell(c, o.w, H3, true)), -o.w / 2, 0), swing); return; }
    const n = u >= 66 ? 3 : u >= 33 ? 2 : u > 0 ? 1 : 0; at(m, o.y + jolt * 5, () => { put(pic(`tak${o.w}x${o.h}n${n}`, o.w, o.h, (c, w, h) => { box(c, 2, 0, w - 4, h - 4, 12, '#CBE9FF', STREK); c.save(); c.beginPath(); c.roundRect(2, 0, w - 4, h - 4, 12); c.clip(); c.fillStyle = '#EAF7FF'; c.fillRect(0, 0, w, 11); c.globalAlpha = 0.55; for (const x of [0.1, 0.3, 0.74]) poly(c, '#fff', 0, w * x, 0, w * x + 16, 0, w * x - 12, h, w * x - 28, h); c.globalAlpha = 1; for (let i = 0; i < n * 3; i++) { let X = w * (0.5 + (hash(i + 2) - 0.5) * 0.5), Y = h - 4; c.beginPath(); c.moveTo(X, Y); const a = -T / 4 + (hash(i * 7) - 0.5) * 2.5; for (let j = 0; j < 4; j++) { X += Math.cos(a + (j % 2 ? 0.6 : -0.6)) * 15; Y += Math.sin(a + (j % 2 ? 0.6 : -0.6)) * 13; c.lineTo(X, Y); } ink(c, 3, '#4E7FB4'); } c.restore(); for (let x = 18; x < w - 14; x += 27) { const l = 9 + hash(x) * 13; poly(c, '#DDF2FF', 3, x - 7, h - 5, x + 7, h - 5, x, h - 5 + l); } face(c, w / 2, h * 0.42, 1.25, n > 1 ? 'oi' : n ? 'glad' : 'sov'); }, 26), -o.w / 2, 0); }, jolt * 0.02);
  }
  function drawStor(o) { // den siste lille skya, og fjeset til den store som svelget den
    if (o.st < 2 || o.st === 3) { const a = t - since(o).at, gone = o.st === 3 ? clamp(a / 1.6) : 0; if (gone < 1) { shine(o.x + 14, o.y + 12, 60, 0.4, '#FFF3B8'); at(o.x + 14 + gone * 420, o.y + 12 - gone * gone * 380 + sway(1, 4, 2.4), () => put(pic('torden', 48, 44, c => thunder(c, 48, 44, 'fnis')), -24, -22), sway(2, 0.2, 4), 1.5); } if (o.st === 3) { const r = v.objects.find(q => q.id === (def(o).on || o.on)); if (r) put(pic('storoi', 130, 60, c => face(c, 65, 20, 2.1, a < 2 ? 'oi' : 'fnis', G.strek)), r.x + r.w / 2 - 65, r.y + 6); } return; }
    const r = v.objects.find(q => q.id === (def(o).on || o.on)); if (!r) return; const left = glide('stor', o.t || 0, 14), u = o.t && left < 70 ? clamp(1 - left / 70) : 0, h = ago('hikk'), pop = h < 0.5 ? 1 - h / 0.5 : 0, m = r.x + r.w / 2, tremble = still ? 0 : Math.sin(t * 40) * 3 * u;
    at(m + tremble, r.y + 26, () => { for (const d of [-1, 1]) { const R = 20 + u * 26 - pop * 8; disc(ctx, d * (64 + u * 26), 10, R, '#FF9DB0', STREK, R * 0.86); disc(ctx, d * (58 + u * 24), 2, 5, '#FFD3DB'); } for (const d of [-1, 1]) { disc(ctx, d * 26, -4, 13 + pop * 5, '#fff', STREK); disc(ctx, d * 26 + sway(1, 3, 3), -4 + (u > 0.3 ? 3 : 0), 5.5, IN); } if (pop > 0.02) { disc(ctx, 0, 24, 13 + pop * 12, '#B3404F', STREK, 10 + pop * 18); } else disc(ctx, 0, 20, 5, '#7C2036', 3); }, 0, 1 + pop * 0.12 + u * 0.06, 1 + pop * 0.16 - u * 0.04);
  }
  const TEGL = ['#F4B9A3', '#EFA994', '#F8C7B2']; let ras = null; // veggen på brett 24: murstein, et surt fjes, og et merke i fasong etter hver som har truffet den
  function teglstein(c, w, h) { c.save(); c.beginPath(); c.roundRect(2, -12, w - 4, h + 10, 9); c.clip(); c.fillStyle = '#C98A85'; c.fillRect(0, -12, w, h + 12); for (let j = -1; j * 26 < h; j++) for (let i = -1; i < 4; i++) { const x = i * 44 + (j & 1 ? 22 : 0), y = j * 26; box(c, x + 2, y + 2, 40, 22, 5, TEGL[Math.floor(hash(i * 7 + j * 3) * 3)]); box(c, x + 6, y + 4.5, 26, 3.6, 1.8, '#FFFFFF66'); } c.restore(); c.beginPath(); c.roundRect(2, -12, w - 4, h + 10, 9); ink(c, STREK); }
  function merke(c, side) { // en snack rett i veggen: kropp, armer og bein, og sprekker ut fra dem
    for (let i = 0; i < 7; i++) { const a = i / 7 * T + 0.3, x = Math.cos(a), y = Math.sin(a); line(c, 2.4, '#8E4A55', 26 + x * 20, 26 + y * 22, 26 + x * 31 + 3 * side, 26 + y * 33, 26 + x * 39, 26 + y * 38); }
    for (const [x, y] of [[4, 12], [48, 12], [12, 52], [40, 52]]) line(c, 11, '#8E4A55', 26, 28, x, y); box(c, 9, 7, 34, 38, 15, '#8E4A55'); box(c, 13, 13, 26, 30, 12, '#74384A'); for (const d of [-6, 6]) line(c, 2.6, '#F4B9A3', 26 + d - 3, 19, 26 + d + 3, 25), line(c, 2.6, '#F4B9A3', 26 + d + 3, 19, 26 + d - 3, 25);
  }
  function drawMur(o) { const u = o.u || 0, c0 = calls.get('bonk'), mine = c0 && Math.abs(c0.x - o.x - o.w / 2) < o.w ? t - c0.t : 99, jolt = mine < 0.6 && !still ? Math.sin(mine * 50) * 7 * (1 - mine / 0.6) : 0, lean = u >= 70 && !still ? Math.sin(t * 5) * 0.012 : 0, m = o.x + o.w / 2, n = u >= 70 ? 3 : u >= 40 ? 2 : u > 0 ? 1 : 0, w = o.w, h = o.h, d = o.d || '';
    at(m + jolt, o.y + h, () => { put(pic(`mur${w}x${h}n${n}`, w, h, c => { teglstein(c, w, h); for (let i = 0; i < n * 3; i++) { const x = 14 + hash(i + 40) * (w - 28), y = 20 + hash(i + 60) * (h - 60); line(c, 3, '#8E4A55', x, y, x + 9, y + 14, x - 4, y + 25, x + 6, y + 42); } }, 16), -w / 2, -h);
      for (let i = 0; i < d.length; i += 2) { const q = parseInt(d.slice(i, i + 2), 36), side = hash(q + 1) < 0.5 ? -1 : 1; at(-w / 2 + 6 + hash(q * 1.7 + 2) * (w - 64), Math.min(-66, -h + q * 4 - 6), () => put(pic('merke' + side, 52, 58, c => merke(c, side), 16), 0, 0), (hash(q + 5) - 0.5) * 0.7); }
      at(0, -h + 74, () => face(ctx, 0, 0, 2.5, mine < 0.5 ? 'hikk' : u >= 70 ? 'oi' : 'sur', IN, -1)); }, lean); }
  function drawRas() { if (!ras) return; const u = t - ras.t; if (u > 1.7) { ras = null; return; } for (let i = 0; i < 30; i++) { const a = hash(i), b2 = hash(i + 50), x = ras.x + (a - 0.5) * 110 + (a - 0.4) * 420 * u, y = ras.y - 150 + (i % 10) * 32 - b2 * 330 * u + 720 * u * u; see(clamp((1.7 - u) * 2.4), () => at(x, y, () => put(pic('stein' + i % 3, 40, 22, c => box(c, 0, 0, 40, 22, 5, TEGL[i % 3], 3)), -20, -11), still ? 0 : (a - 0.5) * 14 * u)); } }
  const bonks = new Map(); // BONK: skallen i taket. Flat i hodet, og stjerner etterpå

  // ---------------------------------------------------------------- brett 23: nordlyset
  const curtains = new Map(), CH = 96; // hvert ferdig bånd males én gang, og vaier etterpå
  function curve(S) { const P = [{ x: S[0].x - STEP_W / 2, y: S[0].y + 3 }, ...S.map(q => ({ x: q.x, y: q.y + 3 })), { x: S[S.length - 1].x + STEP_W / 2, y: S[S.length - 1].y + 3 }], out = []; for (let i = 0; i < P.length - 1; i++) { const a = P[Math.max(0, i - 1)], b = P[i], d = P[i + 1], e = P[Math.min(P.length - 1, i + 2)]; for (let q = 0; q < 1; q += 0.125) { const q2 = q * q, q3 = q2 * q, f = (p0, p1, p2, p3) => 0.5 * (2 * p1 + (p2 - p0) * q + (2 * p0 - 5 * p1 + 4 * p2 - p3) * q2 + (3 * p1 - p0 - 3 * p2 + p3) * q3); out.push([f(a.x, b.x, d.x, e.x), f(a.y, b.y, d.y, e.y)]); } } out.push([P[P.length - 1].x, P[P.length - 1].y]); return out; }
  function curtain(id, S, f, res) { // sløret over et bånd: loddrette stråler fra én ferdig strimmel, så det koster nesten ingenting
    const key = S.map(q => q.x + ',' + q.y).join() + f, old = curtains.get(id); if (old && old.key === key && old.res === res) return old; const C = curve(S), xs = C.map(q => q[0]), ys = C.map(q => q[1]), x = Math.min(...xs) - 10, y = Math.min(...ys) - CH - 8, w = Math.max(...xs) - x + 10, h = Math.max(...ys) - y + 12;
    const cv = document.createElement('canvas'), c = cv.getContext('2d'); cv.width = Math.ceil(w * res); cv.height = Math.ceil(h * res); c.scale(res, res); c.translate(-x, -y); const ray = pic('straale' + f, 4, CH, q => { const g = q.createLinearGradient(0, 0, 0, CH); g.addColorStop(0, f + '00'); g.addColorStop(0.55, f + '55'); g.addColorStop(1, f + 'E8'); q.fillStyle = g; q.fillRect(0, 0, 4, CH); }, 0, 1);
    for (let i = 0; i < C.length - 1; i++) { const [a, b] = C[i], [d, e] = C[i + 1], n = Math.max(1, Math.round(Math.abs(d - a) / 3)); for (let j = 0; j < n; j++) { const X = mix(a, d, j / n), Y = mix(b, e, j / n), H2 = CH * (0.62 + 0.38 * Math.sin(X * 0.09) * Math.sin(X * 0.037 + 1)); c.globalAlpha = 0.62 + 0.38 * Math.sin(X * 0.31 + i); c.drawImage(ray.cv, X - 0.3, Y - H2, Math.abs(d - a) / n + 0.9, H2); } } c.globalAlpha = 1;
    const p = () => { c.beginPath(); C.forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](q[0], q[1])); }; p(); c.globalAlpha = 0.55; ink(c, 11, f); c.globalAlpha = 1; p(); ink(c, 5, f); p(); ink(c, 2, '#fff'); const s = { key, res, cv, x, y, w, h }; curtains.set(id, s); return s;
  }
  function drawBand(o, solo) {
    if (!o.st || !o.p) { curtains.delete(o.id); return; } const S = prikker(o.p); if (!S.length) return; const f = seatGlo(o.who), l = cam.x - W / 2 / z - 160, r = cam.x + W / 2 / z + 160; if (S.every(q => q.x < l) || S.every(q => q.x > r)) return;
    const mine2 = me && me.seat === o.who && !solo, u = t - since(o).at; if (o.st === 3 && !still && Math.floor(sim / 3) % 2) return;
    if (o.st === 1) { S.forEach((q, i) => { shine(q.x, q.y + 4, 24, 0.5, f); disc(ctx, q.x, q.y + 4, 3 + i % 2, '#fff'); }); return; }
    if (mine2) { const C = curve(S); ctx.setLineDash([3, 13]); ctx.beginPath(); C.forEach((q, i) => ctx[i ? 'lineTo' : 'moveTo'](q[0], q[1])); ink(ctx, 9, IN); ink(ctx, 5.4, f); ctx.setLineDash([]); return; } // ditt eget: bare prikker, for deg bærer det ikke
    const s = curtain(o.id, S, f, Math.min(k, 1.7)), grow = still ? 1 : back(u / 0.35), foot = s.y + s.h - 12; see(o.st === 3 ? 0.6 : 0.9, () => at(s.x, foot, () => { ctx.transform(1, 0, sway(s.x, 0.09, 1.3), 1, 0, 0); ctx.drawImage(s.cv, 0, -(s.h - 12), s.w, s.h); }, 0, 1, mix(0.6, 1, clamp(grow, 0, 1.15)) * (1 + sway(s.x + 3, 0.04, 2.1))));
    const b = pic('steg' + f, STEP_W, STEP_H + 2, (c, w, h) => { box(c, 0, 0, w, h, h / 2, f, 3); box(c, 4, 1.6, w - 8, 3.4, 1.7, '#fff'); }); for (const q of S) put(b, q.x - STEP_W / 2, q.y);
  }
  function drawStars() { const L = v.objects.filter(o => o.type === 'stjerne' && !o.off), sets = new Map(); for (const o of L) { const n = o.bilde ?? def(o).bilde ?? 0; if (!sets.has(n)) sets.set(n, []); sets.get(n).push(o); }
    for (const S of sets.values()) if (S.length > 1) { const done = S.every(o => o.st === 3); ctx.beginPath(); S.forEach((o, i) => ctx[i ? 'lineTo' : 'moveTo'](o.x + o.w / 2, o.y + o.h / 2)); if (done) { ink(ctx, 8, '#FFD66B66'); ink(ctx, 3.4, '#FFF3B8'); } else { ctx.setLineDash([2, 11]); see(0.75, () => ink(ctx, 4, '#D6F4F0')); ctx.setLineDash([]); } }
    for (const o of L) { const big = (o.skin || def(o).skin) === 'stor' || o.w > 80, on = o.st >= 2, r = big ? Math.max(66, o.w * 0.56) : Math.max(25, o.w * 0.66), u = t - since(o).at, x = o.x + o.w / 2, y = o.y + o.h / 2; if (on) shine(x, y, r * 2.1, (big ? 0.6 : 0.5) + sway(o.x, 0.08, 4)); if (big) for (let i = 0; i < 8; i++) { const a = i / 8 * T + (still ? 0 : t * 0.16); see(on ? 0.7 : 0.3, () => line(ctx, 5, '#FFF3B8', x + Math.cos(a) * r * 1.22, y + Math.sin(a) * r * 1.22, x + Math.cos(a) * r * 1.42, y + Math.sin(a) * r * 1.42)); }
      at(x, y, () => put(pic(`stj${r | 0}${on ? 1 : 0}`, 2 * r, 2 * r, c => sleepyStar(c, r, on, big), 7), -r, -r), on && u < 0.6 && !still ? Math.sin(u * 22) * 0.3 * (1 - u / 0.6) : sway(o.x, 0.07), on && u < 0.4 && !still ? 1 + 0.35 * Math.sin(u / 0.4 * Math.PI) : 1); if (!on) zed(x + r * 0.6, y - r * 0.5, o.x, 0.8); }
  }
  let sky5 = null; // hele kvelden på himmelen: alle hoppene kommer tilbake, i alles farger
  function drawEvening() { if (!sky5) return; const u = t - sky5.t, L = sky5.list; if (u > 9) { sky5 = null; return; } see(clamp(u * 1.4) * clamp((9 - u) / 1.5), () => { L.forEach((q, i) => { const g = clamp((u - i * (2.2 / L.length)) / 0.5); if (g <= 0) return; const f = seatGlo(q[2] || 0), w = 190 + hash(i) * 120, X = (q[0] / Math.max(1, v.width)) * (W + 200) - 100, Y = H * (0.12 + 0.5 * clamp(q[1] / Math.max(1, v.height))), s = pic('bue' + f, 260, 150, c => { const ray = pic('straale' + f, 4, CH, a => { const G2 = a.createLinearGradient(0, 0, 0, CH); G2.addColorStop(0, f + '00'); G2.addColorStop(0.55, f + '55'); G2.addColorStop(1, f + 'E8'); a.fillStyle = G2; a.fillRect(0, 0, 4, CH); }, 0, 1); for (let x = 4; x < 256; x += 2) { const y = 142 - Math.sin(x / 260 * Math.PI) * 58, h = 82 * (0.65 + 0.35 * Math.sin(x * 0.1) * Math.sin(x * 0.043)); c.globalAlpha = 0.6 + 0.4 * Math.sin(x * 0.4); c.drawImage(ray.cv, x, y - h, 2.6, h); } c.globalAlpha = 1; c.beginPath(); for (let x = 4; x <= 256; x += 6) c.lineTo(x, 142 - Math.sin(x / 260 * Math.PI) * 58); ink(c, 5, f); ink(c, 1.8, '#fff'); }, 6, 1); at(X, Y + sway(i, 8, 1.2), () => ctx.drawImage(s.cv, -w / 2, -w * 0.4, w, w * 0.6), sway(i, 0.05), g, back(g)); }); }); }

  // ---------------------------------------------------------------- brett 24: døra på ryggen
  const flights = new Map(), dora = () => v.objects.find(o => o.type === 'dress');
  function backDoor(x, y, h, f, o) { // sett bakfra, for den holder seg fast rundt halsen din
    const out = ago('ut'), bulge = o.q ? 1 + (still ? 0.06 : 0.1 + 0.07 * Math.sin(t * 22)) : 1, kick = out < 0.35 && !still ? 1 - 0.3 * Math.sin(out / 0.35 * Math.PI) : 1; at(x, y, () => doraBak(ctx, 0, 0, h, t, { bein: 0.8, lopp: still ? 0 : o.uro ? 1.6 : 0.45, apen: out < 0.45 ? 0.8 * (1 - out / 0.45) : 0, hull: 0.6, tilt: -f * 0.1 + (o.uro && !still ? Math.sin(t * 24) * 0.05 : 0), squash: kick }), 0, bulge, bulge);
  }
  function arrows(x, y, f) { for (let i = 0; i < 3; i++) { const u = still ? 0.5 : (t * 1.5 + 1 - i / 3) % 1; see(0.25 + 0.75 * Math.sin(u * Math.PI), () => at(x + f * (i * 15), y - Math.sin((i + 0.6) / 3.4 * Math.PI) * 9, () => put(pic('hake', 16, 20, c => { line(c, 9, IN, 4, 3, 12, 10, 4, 17); line(c, 4.6, YE, 4, 3, 12, 10, 4, 17); }), -8, -10), 0, f, 1)); } }
  function drawPeg(o) { // en knagg på en pinne av sky. Den er glad i døra, og strekker armene ut når den ser den
    const d = def(o), ask = o.st === 1, held = o.st === 2, last = o.last ?? d.last, air = o.air ?? d.air, x = o.x + o.w / 2, y = o.y, h = o.h, j = ask && !still ? Math.sin(t * 16) * 0.09 : sway(o.x, 0.02);
    if (last) { const w = 74, H2 = 104, Y = o.y + o.h - H2; put(pic('hengsler', w, H2, (c, a, b) => PYNT.hengsler(c, a, b), 10), x - w / 2, Y); if (ask) shine(x, Y + H2 / 2, 90, 0.5 + sway(1, 0.2, 7)); return; }
    if (air) { const top = Math.max(cam.y - H / 2 / z - 40, y - 700); line(ctx, 6, IN, x, top, x, y); line(ctx, 2.6, HVIT, x, top, x, y); }
    at(x, y + (air ? 0 : h), () => { const Y = air ? 0 : -h; if (!air) { line(ctx, 11, IN, 0, 0, 0, Y + 6); line(ctx, 5, '#E3C08C', 0, 0, 0, Y + 6); }
      if (o.bird) put(pic('skremsel', 96, 92, c => { line(c, 13, IN, 8, 48, 88, 48); line(c, 6, '#E3C08C', 8, 48, 88, 48); for (const [a, b, r] of [[8, 48, 11], [88, 48, 11], [48, 62, 24], [34, 74, 15], [62, 74, 15]]) { disc(c, a, b, r, G.midt, STREK); } for (const [a, b, r] of [[48, 60, 23], [34, 73, 14], [62, 73, 14]]) disc(c, a, b, r, G.midt); disc(c, 48, 30, 25, G.lys, STREK); face(c, 48, 31, 1.15, 'glad'); c.beginPath(); c.moveTo(22, 14); c.quadraticCurveTo(26, -22, 56, -20); c.quadraticCurveTo(88, -14, 92, 18); c.quadraticCurveTo(80, 0, 72, 13); c.closePath(); fill(c, '#8FA8E8', STREK); disc(c, 92, 22, 7, HVIT, 3); box(c, 19, 6, 58, 13, 6.5, HVIT, 3); for (const [a, b] of [[42, -8], [60, -6], [74, -2]]) disc(c, a, b, 2.6, '#FFF1B8'); }, 26), -48, Y - 60);
      else { if (ask || !held) for (const e of [-1, 1]) { const a = ask ? -0.5 + Math.sin(t * 16 + e) * (still ? 0 : 0.3) : 0.75, X = e * (12 + Math.cos(a) * 17), Y2 = Y + 12 + Math.sin(a) * 17; line(ctx, 8, IN, e * 8, Y + 11, X, Y2); line(ctx, 3.4, '#E3C08C', e * 8, Y + 11, X, Y2); disc(ctx, X, Y2, 5.4, HVIT, 3); } put(pic('knagg' + (ask ? 2 : held ? 1 : 0), 44, 34, c => { box(c, 4, 4, 36, 24, 11, '#E3C08C', STREK); face(c, 22, 14, 0.82, ask ? 'fnis' : held ? 'glad' : 'sov'); c.beginPath(); c.arc(22, 32, 5, 0, Math.PI); ink(c, 6.6); ink(c, 2.6, GULL); }, 6), -22, Y - 6); }
    }, j);
  }
  function drawDress(o) {
    if (o.st === 1) return; const x = o.x + o.w / 2, y = o.y + o.h, f = o.f || 1, near = v.players.find(p => !p.away && Math.hypot(p.x - o.x, p.y - o.y) < 220), h = Math.max(62, o.h * 0.9), hung = o.st === 3, out = ago('ut');
    if (hung) shine(x, y - 40, 120, 0.7 + sway(1, 0.08)); if (o.st === 2) { at(x, y - 20, () => doraBak(ctx, 0, 20, 62, t, { bein: 1, lopp: 1 }), still ? 0 : t * 14); return; }
    const op = out < 0.45 ? 0.86 : 0; filmDoor(ctx, x, y - (hung ? 0 : 6), h, t, { natt: hung ? 0 : 1, skjerf: 1, legs: hung ? 0 : 0.7, gait: hung ? 'sta' : 'dingle', open: hung ? 0.86 : op, inni: 'lys', mood: hung ? 'salig' : near ? 'glad' : 'stum', look: [near ? clamp((near.x - o.x) / 140, -1, 1) : 0, near ? clamp((near.y - o.y) / 140, -1, 1) : -0.6], blush: hung ? 1 : 0, squash: o.q && !still ? 1 + 0.08 * Math.sin(t * 22) : 1 + sway(3, 0.012, 2) }); if (!hung) arrows(x + f * 44, y - h * 0.5, f);
  }
  function drawFrame(o, front) { const d = def(o), flat = o.floor ?? d.floor, u = t - since(o).at, gulp = o.st === 2 && !still ? 1 + 0.16 * Math.sin(clamp(u / 0.3) * Math.PI) : 1, w = o.w, h = o.h; if (front) return; shine(o.x + w / 2, o.y + h / 2, Math.max(w, h) * 0.95, 0.4 + sway(o.x, 0.06, 2), '#C9A8FF'); at(o.x + w / 2, o.y + h, () => put(pic(`karm${w}x${h}`, w, h, (c, a, b) => frame(c, a, b, true, flat)), -w / 2, -h), 0, 2 - gulp, gulp); if (!still) for (let i = 0; i < 3; i++) { const q = (t * 0.5 + i / 3 + hash(o.x)) % 1; see(Math.sin(q * Math.PI), () => { ctx.beginPath(); starPath(ctx, o.x + w * (0.25 + 0.5 * hash(i + o.x)), o.y + h * (1 - q * 0.9), 4 + i, 0.4); fill(ctx, '#FFF6CF'); }); } }

  // ---------------------------------------------------------------- brett 25: sola, klokka, hånda og dyna
  const Sol = () => v.objects.find(o => o.type === 'sol' && !o.off); let sunAt = null;
  function drawSun(o) { // den ligger bak nattbordet, enorm. Høyden er u, og resten av senga er skyer
    const r = Math.max(170, o.w * 0.75), u = glide('solu', o.u || 0, 3) / 100, eye = glide('soloye', o.eye || 0, 5), awake2 = o.st >= 1, x = o.x + o.w / 2, y = (def(o).y ?? o.y) - r * 0.62 - u * (def(o).lift || r * 0.82), yawn = senga.gape(), low = awake2 ? 0 : (1 - eye / 3) * r * 0.12 - yawn * r * 0.5, happy = ago('takk') < 1.2 || o.st === 3; sunAt = { x, y: y + low, r };
    const gape = !awake2 && (yawn > 0 || !eye && t % 9 < 1.4 && !still); shine(x, y + low, r * 2.5, awake2 ? 0.55 + u * 0.25 : 0.26 + eye * 0.1, '#FFDF96'); sola(ctx, x, y + low + (still || awake2 ? 0 : Math.sin(t * 1.25) * 5), r, still ? 2 : t, { vaken: awake2 ? 1 : clamp(eye / 3 * 0.85), look: awake2 && me ? [clamp((me.x - x) / 400, -1, 1), clamp((me.y - y) / 300, -0.4, 1)] : [0, 0.2], munn: awake2 ? (o.st === 1 ? 'stum' : 'smil') : gape ? 'gjesp' : 'sov', lue: awake2 ? 0 : 1, pute: awake2 ? 0.8 * (1 - u) : 0.9, bust: awake2 ? 0.7 * (1 - u) : 1, straaler: awake2 ? 0.5 + u * 0.5 : 0.28 + eye * 0.1, klem: yawn ? 1 + yawn * 0.07 : happy && !still ? 1 + Math.sin(t * 9) * 0.03 : 1 + sway(1, 0.01, 1.25), rot: awake2 ? 0 : -0.12, lysstyrke: 0 }); if (!awake2) { zed(x + r * 0.7, y - r * 0.55, 4, 2.4); }
  }
  function drawBed(o) { // sengekanten foran sola: skyer, og ei dyne som går opp til haka
    if (!sunAt) return; const { x, r } = sunAt, w = r * 3, y = (def(o).y ?? o.y) - r * 0.52, sink = glide('senk', o.st >= 1 ? 1 : 0, 2) * r * 0.75; put(pic(`solseng${r | 0}`, w, r * 1.6, (c, a, b) => { const p = () => { c.beginPath(); c.moveTo(0, b); c.quadraticCurveTo(-4, r * 0.62, r * 0.12, r * 0.36); for (let i = 0; i < 9; i++) c.quadraticCurveTo((i + 0.5) / 9 * a, r * (0.02 + (i % 2) * 0.13), (i + 1) / 9 * a, r * (0.3 - 0.2 * Math.sin((i + 1) / 9 * Math.PI))); c.quadraticCurveTo(a + 4, r * 0.62, a, b); c.closePath(); }; p(); fill(c, '#B9A7EE', STREK + 1); c.save(); p(); c.clip(); const C = ['#FFD3DC', '#FFF1C8', '#C9DDF7', '#DCCBF4', '#CDEBDD', '#FFE0C2'], q = r * 0.42; for (let i = -1; i < a / q + 1; i++) for (let j = -1; j < b / q + 1; j++) { c.beginPath(); c.roundRect(i * q + (j % 2) * 8, j * q + Math.sin(i) * 9, q - 5, q - 5, 12); fill(c, C[(i * 2 + j * 3 + 30) % 6], 0); } c.restore(); p(); ink(c, STREK + 1.5); }, 8, Math.min(k, 1.4)), x - w / 2, y + sink);
  }
  function drawArm(o, behind) { // hånda kommer opp fra dyna, leter litt, og lander på knappen
    const st = o.st, u = t - since(o).at, X = o.x + (o.w || 120) / 2, kl = v.objects.find(q => q.type === 'klokke'), got = st === 2 && kl && kl.st === 2 && (o.got === undefined || o.got === 1), w = Math.max(120, o.w || 120), Y = got && o.got !== 2 ? kl.y + w * 0.62 - 6 : o.y + (o.h || 0), kilt = o.kil === undefined ? 9 : t - since(o, 'kil').at, S = sunAt || { x: X, y: Y - 260, r: 150 }, down = st === 2 ? clamp(u / 0.09) : st === 3 ? 1 : 0, lift = st === 1 ? 1 : st === 2 ? 1 - down : 0;
    if (st === 1 && !behind) { const q = clamp((sim - (o.t || 0)) / (def(o).shadow || 100)); see(0.2 + q * 0.45, () => { ctx.beginPath(); ctx.ellipse(X, Y - 2, (w / 2) * (1.5 - q * 0.45), 13 - q * 3, 0, 0, T); fill(ctx, '#2A2A72'); }); see(0.9, () => { ctx.setLineDash([10, 9]); ctx.lineDashOffset = still ? 0 : -t * 30; ctx.beginPath(); ctx.ellipse(X, Y - 2, (w / 2) * (1.5 - q * 0.45), 13 - q * 3, 0, 0, T); ink(ctx, 3.4, '#fff'); ctx.setLineDash([]); ctx.lineDashOffset = 0; }); }
    if (!st) return; const hang = st === 1 ? 190 + (1 - clamp(u / 0.35)) * 160 - (still ? 0 : Math.sin(t * 6) * 6) : 0, grope = st === 3 && !still ? Math.sin(t * 5) * w * 0.32 : 0, px = X + grope, py = Y - w * 0.62 - hang * lift - (st === 3 && !still ? Math.abs(Math.sin(t * 10)) * 16 : 0) - (o.got === 2 && u > 0.5 && !still ? Math.abs(Math.sin(t * 5)) * 9 : 0) + (st === 2 ? 4 : 0) + (kilt < 0.6 && !still ? Math.sin(t * 60) * 3 : 0);
    if (st === 1 && !behind) see(0.1 + 0.16 * clamp((sim - (o.t || 0)) / (def(o).shadow || 100)), () => poly(ctx, '#2A2A72', 0, px - w * 0.42, py + w * 0.5, px + w * 0.42, py + w * 0.5, X + w * 0.56, Y, X - w * 0.56, Y)); // den er tung, og den er på vei hit
    // armen kommer opp bak dyna, over kanten og ned foran. Klippet, så skuldra aldri synes gjennom bordet
    const edge2 = o.y + (o.h || 0) - S.r * 0.44, ax = [S.x - S.r * 0.85, S.x + S.r * 0.85].sort((a, b) => Math.abs(a - px) - Math.abs(b - px)).find(a => Math.abs(a - px) > w * 0.95) ?? S.x + S.r, bend = Math.min(edge2 - 60, py - 60); ctx.save(); ctx.beginPath(); if (behind) ctx.rect(ax - 200, -4000, 400, 8000); else ctx.rect(Math.min(ax, px) - 400, -4000, Math.abs(ax - px) + 800, 4000 + edge2); if (!behind) ctx.rect(px - w * 0.34, -4000, w * 0.68, 8000); ctx.clip();
    ctx.beginPath(); ctx.moveTo(ax, edge2 + S.r * 0.4); ctx.bezierCurveTo(ax, bend - 90, px, bend - 130, px, py + 10); ink(ctx, w * 0.36 + 8); ink(ctx, w * 0.36, '#FFD15C'); ctx.restore(); if (behind) return; at(px, py, () => put(pic(`labb${w}${st === 3 ? 1 : 0}`, w, w * 0.68, c => paw(c, w, st === 3 ? 'krok' : 'flat'), 10), -w / 2, 0), st === 1 ? sway(1, 0.06, 4) : kilt < 0.6 && !still ? Math.sin(t * 44) * 0.09 : grope * 0.003, 1, got ? (u < 0.12 ? 0.6 : 0.72) : st === 2 && u < 0.2 ? 0.86 : 1);
    if (st === 2 && u < 0.4) for (const e of [-1, 1]) for (let i = 0; i < 3; i++) at(X + e * (w / 2 + 10 + u * 110 + i * 14), Y - 8 - i * 9 * (1 - u * 2), () => disc(ctx, 0, 0, 13 * (1 - u / 0.4), HVIT, 3));
  }
  function drawClock(o) { const r = o.w * 0.42, ring = o.st === 1, held = o.st === 2, X = o.x + o.w / 2 + (ring && !still ? Math.sin(t * 61) * 2.4 : 0), wh = o.w * 0.12, Y = o.y + o.h - r * 1.32 - (ring && !still ? Math.abs(Math.sin(t * 17)) * 3 : 0), roll = slide.get('hjul') || 0; slide.set('hjul', roll + (o.x - (slide.get('klx') ?? o.x)) / wh); slide.set('klx', o.x);
    if (ring) { shine(X, Y, r * 2.2, 0.36 + sway(1, 0.08, 9)); if (!still) for (const e of [-1, 1]) for (let i = 0; i < 3; i++) { const q = (t * 2.4 + i / 3) % 1; see(1 - q, () => { ctx.beginPath(); ctx.arc(X, Y - r * 0.5, r * (1.5 + q * 0.9), e > 0 ? -0.9 : Math.PI + 0.3, e > 0 ? -0.3 : Math.PI + 0.9); ink(ctx, 5.5, IN); ink(ctx, 3, GULL); }); } }
    const u = clamp((o.u || 0) / 100), mood = held ? 'sov' : o.st === 3 ? 'fnis' : ring ? 'glad' : 'sov', q = Math.round(u * 60), flat = held ? 0.6 : 1; at(X, Y + r * 1.32 * (1 - flat), () => put(pic(`vekker${r | 0}${mood}${q}`, r * 3, r * 3.2, c => { c.translate(r * 1.5, r * 1.7); clockFace(c, r, mood, u); }, 6), -r * 1.5, -r * 1.7), ring && !still ? Math.sin(t * 38) * 0.05 : 0, held ? 1.12 : 1, flat);
    for (const e of [-1, 1]) at(o.x + o.w / 2 + e * r * 0.76, o.y + o.h - wh, () => put(pic('hjul' + wh, 2 * wh, 2 * wh, c => { disc(c, wh, wh, wh, '#6E7BB4', 3.4); line(c, 3, HVIT, wh * 0.5, wh, wh * 1.5, wh); }), -wh, -wh), slide.get('hjul') || 0);
  }
  // Det som er nytt i senga (bobla til månen, kulene, foten, gjespet og det siste lyset) står i senga-art.js
  const senga = createSenga({ ctx, pic, put, at, see, since, glide, shine, zed, emit, ink, fill, disc, box, line, face, heart }, () => ({ v, t, still, W, H, sun: sunAt, decor: plan.decor }));
  let pull = 0;
  function drawDyne(o) { // dyna: den dras bakover under dere mens dere løper. Rullen foran blir tynnere og tynnere
    const u = glide('dyne', o.u || 0, 4) / 100, w = o.w, h = 46, done = o.st === 3, run = o.v && !done ? 1 : 0; o = { ...o, y: o.y + o.h - 5 }; const gone = done ? t - since(o).at : 0; if (gone > 0.8 || (done && still)) { drawToes(o); return; } if (done) o.x -= gone * gone * 1900; pull = (pull - glide('drag', run, 6) * 210 * dt * (still ? 0 : 1)) % 228; ctx.save(); ctx.beginPath(); ctx.roundRect(o.x, o.y, w, h, 14); ctx.clip(); const s = pic('dynebit' + h, 228, h, c => { c.fillStyle = '#C9DDF7'; c.fillRect(0, 0, 228, h); ['#FFD3DC', '#FFF1C8', '#DCCBF4'].forEach((f, i) => { c.fillStyle = f; c.fillRect(i * 76, 0, 72, h); heart(c, i * 76 + 36, h * 0.5, 7, '#ffffffAA'); }); c.fillStyle = '#ffffff88'; c.fillRect(0, 0, 228, 6); }, 0); for (let x = o.x + ((pull % 228) + 228) % 228 - 228; x < o.x + w; x += 228) ctx.drawImage(s.cv, x, o.y, 228.5, h); ctx.restore(); ctx.beginPath(); ctx.roundRect(o.x, o.y, w, h, 14); ink(ctx, STREK);
    if (run) { const e = -1; for (let x = o.x + 50; x < o.x + w - 30; x += 150) at(x + ((pull * 1) % 150 + 150) % 150 - 75, o.y + h * 0.5, () => put(pic('dynepil', 30, 22, c => { line(c, 7, IN, 26, 3, 6, 11, 26, 19); line(c, 3.4, '#fff', 26, 3, 6, 11, 26, 19); }), -15, -11), 0, -e, 1); }
    const R = done ? 0 : mix(118, 20, u), X = o.x + w; if (R > 1) at(X + 6, o.y + 4 - R, () => put(pic(`rull${Math.round(R / 4)}`, 2 * R, 2 * R, c => { disc(c, R, R, R - 2, '#F6A9BE', STREK + 0.5); for (let i = 0; i < 4; i++) { const q = R * (0.8 - i * 0.2); if (q > 4) { c.beginPath(); c.arc(R, R, q, 0.4 + i, 5.6 + i); ink(c, 4.4, '#FFE3EC'); } } if (R > 30) face(c, R, R, R / 36, 'sov'); }), -R, -R), still ? 0 : -pull / 40);
    drawToes(o);
  }
  function drawToes(o) { if (senga.hasFoot()) return; const X = o.x + o.w; if ((o.u || 0) > 96 || o.st === 3) for (let i = 0; i < 4; i++) at(X + 40 + i * 25, o.y + 6 - (i === 3 ? 4 : 0), () => put(pic('taa' + (i === 3 ? 1 : 0), 34, 40, c => { const q = i === 3 ? 15 : 11.5; box(c, 17 - q, 4, 2 * q, 44, q, '#FFD15C', STREK); disc(c, 17, 12, q * 0.5, '#FFE9A8', 0, q * 0.36); }), -17, -34), still ? 0 : Math.sin(t * 5 + i * 0.8) * 0.16); // fire tær
  }
  const takks = []; // hjertene på vei opp til sola
  const thanked = p => { const o = Sol(), m = o ? o.thanks | o.q : 0; return (m >> p.seat & 1) === 1; };
  function drawThanks() { const o = Sol(); if (!o || !sunAt) return; const ray = o.who ?? -1;
    if (o.st === 2) for (const p of v.players) if (!p.away && !p.done) { if (ray === p.seat) see(0.5 + sway(1, 0.08, 5), () => { const s = pic('solstrime', 90, 400, c => { const g = c.createLinearGradient(0, 0, 0, 400); g.addColorStop(0, '#FFE79A00'); g.addColorStop(0.3, '#FFE79ACC'); g.addColorStop(1, '#FFF6CF'); c.fillStyle = g; poly(c, g, 0, 26, 0, 64, 0, 90, 400, 0, 400); }, 0, 1); ctx.drawImage(s.cv, p.x + 18 - 45, p.y + PH - 400, 90, 400); });
      const own = p.id === meId; if (!thanked(p) && (own || !p.nap)) { const b = own ? 2.3 + (still ? 0 : 0.3 * Math.abs(Math.sin(t * 3.4))) : 1 + sway(p.seat, 0.14, 6), y = p.y - (own ? 82 : 20) - (own && !still ? 8 * Math.abs(Math.sin(t * 3.4)) : 0); if (own) shine(p.x + 18, y, 44, 0.55, glo(p.char)); at(p.x + 18, y, () => put(pic('takkomriss' + glo(p.char), 34, 32, c => { c.setLineDash([4, 5]); heart(c, 17, 16, 11, glo(p.char) + '44', 0); c.setLineDash([]); heart(c, 17, 16, 11, '#0000', 3); }), -17, -16), 0, b * 0.8); } } // et tomt hjerte over hodet, til du har hoppet
    for (let i = takks.length - 1; i >= 0; i--) { const h = takks[i], u = (t - h.t) / 1.5; if (u >= 1) { takks.splice(i, 1); emit(16, j => ({ x: sunAt.x + Math.cos(j / 16 * T) * sunAt.r, y: sunAt.y + Math.sin(j / 16 * T) * sunAt.r, vx: Math.cos(j / 16 * T) * 190, vy: Math.sin(j / 16 * T) * 190, r: 6, c: h.f, o: 1, max: 0.8 })); continue; } const q = u * u * (3 - 2 * u), x = mix(h.x, sunAt.x, q) + (still ? 0 : Math.sin(u * 9) * 26 * (1 - u)), y = mix(h.y, sunAt.y, q), s = 1 + Math.sin(u * Math.PI) * 1.5; shine(x, y, 60 * s, 0.7, h.f); at(x, y, () => put(pic('takk' + h.f, 44, 42, c => { heart(c, 22, 21, 15, h.f, STREK); disc(c, 15, 14, 3.4, '#ffffffCC'); }, 5, k * 2.5), -22, -21), still ? 0 : Math.sin(u * 9) * 0.25, s); }
  }
  // Døra ser på fra enden av nattbordet. Når sola er våken, går den fram, bukker, og hopper: et hjerte. Det er hele forklaringen på hva dere skal gjøre
  let gave = -1;
  function drawFriend() {
    const o = Sol(), d = plan.decor.find(q => q.kind === 'nattbord'); if (!o || !d) return; const q = since(o), u = o.st === 1 ? t - q.at : o.st > 1 ? 9 : -1, k = v.objects.find(a => a.type === 'klokke' && !a.off), go = clamp((u - 0.2) / 0.8), x = d.x + 178 + go * 62, y = d.y;
    // Mangler noen, viser døra det en gang til: bukk og hopp hvert fjerde sekund, til neste hjerte kommer. Du ser den alltid gjøre det du selv skal
    const wait = o.st === 2 && v.players.some(p => !p.done && !thanked(p)) ? Math.min(t - q.at, ago('takk')) : 0, r = wait > 2.4 ? (wait - 2.4) % 4.2 : -9, bow = Math.sin(clamp((r > -9 ? r : u - 1.05) / 0.5) * Math.PI), at0 = r > -9 ? r - 0.65 : o.st === 1 ? u - 1.7 : ago('takk'), hop = Math.sin(clamp(at0 / 0.42) * Math.PI) * (o.st === 1 || r > -9 ? 46 : 20), hit = v.objects.some(a => a.type === 'hand' && !a.off && a.st === 2 && t - since(a).at < 0.35);
    if (o.st === 1 && u > 1.75 && u < 2.2 && gave !== q.at) { gave = q.at; takks.push({ x, y: y - 74, t: t - 0.2, f: '#2FC2B8' }); }
    const lx = o.st ? 0.9 : k ? clamp((k.x + k.w / 2 - x) / 260, -1, 1) : 0.6;
    filmDoor(ctx, x, y - hop, 66, still ? 2 : t, { legs: 0.7, gait: go > 0 && go < 1 && !still ? 'tass' : 'sta', way: 1, natt: 1, skjerf: 1, mood: o.st > 1 ? 'salig' : o.st ? 'glad' : hit ? 'redd' : 'stum', look: [lx, o.st ? -0.6 : 0], tilt: bow * 0.42, cap: hop / 46, squash: 1 + sway(2, 0.014, 2) - (hit && !still ? 0.1 : 0) });
  }
  function drawThought() { const o = Sol(); if (!o || !sunAt || o.st !== 1) return; const u = t - since(o).at, w = Math.min(300, W / z * 0.36), h = w * 0.62, low = H < 520, X = sunAt.x + (low ? 1 : -1) * sunAt.r * 1.5, Y = sunAt.y - sunAt.r * (low ? 0.6 : 0.9); thought(ctx, X, Y, w, h, [sunAt.x + (low ? 1 : -1) * sunAt.r * 0.75, sunAt.y - sunAt.r * (low ? 0.4 : 0.6)], clamp((u - 0.3) / 0.5), () => {
    const s = pic('tanke', 300, 186, c => { const g = c.createLinearGradient(0, 0, 0, 186); g.addColorStop(0, '#1F2A66'); g.addColorStop(1, '#5B6DB8'); c.fillStyle = g; c.fillRect(-10, -10, 320, 206); c.fillStyle = '#EAF0FF'; c.beginPath(); c.ellipse(150, 196, 220, 44, 0, 0, T); c.fill(); tree(c, 150, 166, 132, 1, 1, true); c.beginPath(); starPath(c, 150, 32, 15); fill(c, YE, 3.4); [3, 8, 1, 6, 11, 4].forEach((q, i) => { const x = [38, 74, 106, 190, 224, 262][i]; at2(c, x, 172, () => drawCharBack(c, q)); }); disc(c, 282, 20, 13, '#FFB45E', 3); face(c, 282, 20, 0.5, 'oi'); }, 0); ctx.drawImage(s.cv, -w / 2, -h / 2, w, h); }); }
  const at2 = (c, x, y, f) => { c.save(); c.translate(x, y); f(); c.restore(); };

  // ---------------------------------------------------------------- månen og hotellet, langt der ute
  function far(c, sea, S) {
    const h = glide('hoyde', v.w?.hoyde || 0, 2), moon = theme === 1 ? { x: 0.78, y: 0.2 + h * 0.07, lokk: 0.72 } : theme === 2 ? { x: 0.14, y: 0.17, lokk: 0.95 } : theme === 3 ? { x: 0.86, y: 0.34, lokk: 1 } : null;
    if (moon) { const r = 34 * S, s = pic('maane' + moon.lokk, 560, 560, q => { maanen({ c: q, t: 2 }, 280, 280, 100, { lokk: moon.lokk, ringer: 1 }); }, 0, r / 100 * dpr), w = 5.6 * r; c.drawImage(s.cv, moon.x * W - w / 2, moon.y * H - w / 2, w, w); }
    if (theme > 0 && theme < 4) { const w = 128 * S, q = still ? 1 : Math.floor(t * 4) % 6, s = pic('tur' + q, 128, 133, a => hotell({ c: a, t: q / 6 * 1.2 }, 64, 126, { z: 0.21, lys: 1, tent: 1, kinn: 1, look: [0.4, -0.3], ga: 1, bein: 1 }), 14, S * dpr), X = ((t * 7 * S * (still ? 0 : 1) + W * 0.32 - cam.x * z * 0.1) % (W * 1.5) + W * 1.5) % (W * 1.5) - w; if (X < W + 20) c.drawImage(s.cv, X - 14 * S, sea - 104 * S - 14 * S, s.w * S, s.h * S); } // hotellet er på tur igjen
  }

  // ---------------------------------------------------------------- døra ved utgangen
  function drawDoor(d) {
    if (!d || d.hidden || d.x < -500 || dora()) return; let b = null, r = 700; for (const p of v.players) if (!p.done && !p.away) { const q = Math.hypot(p.x + 18 - d.x - d.w / 2, p.y - d.y); if (q < r) { r = q; b = p; } } const x = d.x + d.w / 2, y = d.y + d.h, near = b && r < 260, g = hus && gate(), lean = g ? clamp((g.x * TILE - (hus.hx || 0)) / 260, -1, 1) : 0; // på 21 peker den med hele kroppen dit hotellet må
    const lx = glide('dorx', near ? clamp((b.x + 18 - x) / 160, -1, 1) : g ? lean : 0.3, 6), ly = glide('dory', near && !g ? clamp((b.y - d.y) / 160, -1, 1) : -0.9, 6), o = glide('dorapen', d.open ? 0.86 : 0, 8), done = v.players.filter(p => p.done).length;
    if (d.open) shine(x, y - 40, 96, 0.8 + sway(1, 0.06)); filmDoor(ctx, x, y, d.h, t, { legs: 0.7, gait: 'sta', way: lean < 0 ? -1 : 1, natt: 1, skjerf: 1, open: o, inni: 'lys', mood: d.open ? 'salig' : near ? 'glad' : 'stum', look: [lx, ly], tilt: glide('dorhell', lean * 0.26, 3), squash: 1 + sway(2, 0.014, 2) });
    if (d.open) { const Y = d.y - 84 + sway(1, 3, 5); badge(done, v.players.length, sc, x, Y); ctx.beginPath(); ctx.moveTo(x - 9, Y + 36); ctx.lineTo(x + 9, Y + 36); ctx.lineTo(x, Y + 46); ctx.closePath(); ink(ctx, 5); fill(ctx, YE); }
  }
  const gate = () => gatesOf(def(hus)).find(g => g.h * TILE > (hus.hy || 0) - 40);

  // ---------------------------------------------------------------- snacksene: borte i et poff, løftet, fast i et hull, og flatklemt
  const seen = new Map(), poffs = [], splats = new Map(), flats = new Map();
  const cap = (char, x, y, a = 0, s = 1) => at(x, y, () => put(pic('natthue' + char, 60, 70, c => natthue(c, char, 30, 66, PH, 0), 3), -30, -66), a, s);
  const carrier = (x, y, mood, s = 1) => at(x, y, () => put(pic('barn' + mood, 62, 30, c => { puffDeck(c, 62, 24, G, 9); face(c, 31, 10, 0.95, mood, G.strek); }, 14), -31, 0), 0, s);
  function player(p, x, y, w, h, q, paint) {
    let s = seen.get(p.id); if (!s) seen.set(p.id, s = { away: 0, x, y, vx: 0, land: -9, up: false, t: -9 }); const cx = x + w / 2;
    if (p.away && !s.away) { s.away = 1; s.t = t; s.fx = s.x; s.fy = s.y; }
    if (p.away) { if (p.pose === 4) return; const u = still ? 1 : clamp((t - s.t) / (p.pose === 2 ? 0.5 : 0.6)), g = u * u * (3 - 2 * u), X = mix(s.fx, x, g), Y = mix(Math.min(s.fy, v.height + 30), y, g) - Math.sin(u * Math.PI) * 90;
      if (p.pose === 2) { const kick = still ? 0 : Math.sin(t * 26) * 0.22; at(X + w / 2, Y + h * 0.55, () => { paint({ mien: KAV, air: true, face: 0, hat: true }, -w / 2, -h * 0.72, w, h); }, Math.PI + kick, 1); carrier(X + w / 2, Y + h * 0.42, 'fnis', 1.12 + sway(1, 0.06, 20)); } // med hodet ned i skya, og bare beina synes
      else { paint(p.nap ? { hat: false, mien: MIENER.sov } : { mien: MIENER.gisp }, X, Y, w, h); if (p.nap) cap(p.char, X + w / 2, Y + h); carrier(X + w / 2, Y + h - 5, p.nap ? 'sov' : 'glad'); }
      return; }
    if (s.away) { s.away = 0; s.out = t; s.land = t; if (!still) emit(7, i => ({ x: cx + rnd(-16, 16), y: y + h - 4, vx: rnd(-110, 110), vy: rnd(-120, -20), g: 200, r: rnd(4, 8), c: i % 2 ? G.lys : G.midt, max: 0.5 })); }
    if (dt > 0) { const vx = (x - s.x) / dt, f = flights.get(p.id); if (f) { if (p.ground && t - f.t > 0.12) flights.delete(p.id); else if (Math.abs(s.vx) > 260 && Math.abs(vx) < 60 && t - f.t > 0.05 && t - f.t < 2.5 && Math.abs(s.x - x) < 60) { splats.set(p.id, { t, side: Math.sign(s.vx) }); flights.delete(p.id); burst(cx + Math.sign(s.vx) * 16, y + 18, 9, ['#fff', YE, KINN], 260, 1); } } s.vx = vx; }
    if (p.ground && !s.up) s.land = t; s.up = p.ground; s.x = x; s.y = y;
    const H2 = hikker(p), sm = splats.get(p.id), fl = flats.get(p.id);
    if (p.pose === 1) { const o = v.objects.find(a => a.type === 'hull' && a.who === p.seat), side = o && hus ? (o.x < hus.x + 60 ? -1 : o.x + o.w > hus.x + hus.w - 60 ? 1 : 0) : 0, e = still ? 0 : Math.sin(t * 7 + p.char) * 0.06, blow = hus && ago('gulp') > 0 ? 1 : 1; at(o ? o.x + o.w / 2 : cx, o ? o.y + o.h / 2 + 4 : y + h / 2, () => paint({ mien: (t * 0.8 + p.char * 0.31) % 2 < 1.3 ? MIENER.knip : MIENER.glad, sit: 1, moving: false, air: false, face: -side || 1 }, -w * 0.53 - side * 5, -h * 0.55, w * 1.06, h * 1.06), -side * 0.42 + e, blow); return; }
    if (sm) { const u = (t - sm.t) / 0.8; if (u >= 1) splats.delete(p.id); else { const k2 = u < 0.6 ? 1 : 1 - (u - 0.6) / 0.4, j = still ? 0 : Math.sin(u * 40) * 0.05 * k2; const X = cx + sm.side * w * 0.42 * k2; at(X, y + h, () => { ctx.scale(mix(1, 0.5, k2) + j, mix(1, 1.42, k2) - j); paint({ mien: KAV, face: sm.side, air: true }, -w / 2, -h, w, h); }); if (u < 0.5) see(1 - u * 2, () => { for (let i = 0; i < 6; i++) { const a = i / 6 * T + 0.4; line(ctx, 4.4, IN, X + Math.cos(a) * 34, y + 18 + Math.sin(a) * 34, X + Math.cos(a) * (46 + u * 40), y + 18 + Math.sin(a) * (46 + u * 40)); line(ctx, 2, '#fff', X + Math.cos(a) * 34, y + 18 + Math.sin(a) * 34, X + Math.cos(a) * (46 + u * 40), y + 18 + Math.sin(a) * (46 + u * 40)); } }); return; } } // SPLÆTT
    if (fl) { const u = (t - fl) / 2; if (u >= 1) flats.delete(p.id); else { const a = u > 0.86 ? 1 - (u - 0.86) / 0.14 : 1, wob = still ? 0 : Math.sin(t * 24) * 0.04 * (u < 0.3 ? 1 : 0.25); at(cx, y + h, () => { ctx.scale(mix(1, 1.9, a) + wob, mix(1, 0.4, a) - wob); paint({ mien: KAV, face: 0 }, -w / 2, -h, w, h); }); dizzy(cx, y + h - 28); return; } } // flat som en pannekake
    const bk = bonks.get(p.id); if (bk) { const u = (t - bk) / 1.1; if (u >= 1 || u < 0) bonks.delete(p.id); else { const a = u < 0.22 ? 1 : 1 - back((u - 0.22) / 0.5), wob = still ? 0 : Math.sin(t * 30) * 0.06 * (1 - u); at(cx, u < 0.3 ? y : y + h, () => { ctx.scale(mix(1, 1.9, a) + wob, mix(1, 0.42, a) - wob); paint({ mien: KAV, face: 0, air: !p.ground }, -w / 2, u < 0.3 ? 0 : -h, w, h); }); dizzy(cx, u < 0.3 ? y + h * 0.5 : y - 6); return; } } // BONK
    const fly = flights.get(p.id); if (fly && !p.ground) { const a = still ? 0.3 * fly.f : fly.f * Math.min(1, (t - fly.t) * 3) * (0.5 + Math.sin((t - fly.t) * 13) * 0.32); at(cx, y + h / 2, () => paint({ mien: MIENER.rop, air: true }, -w / 2, -h / 2, w, h), a, 1.1, 0.94); if (!still) see(0.7, () => { for (let i = 0; i < 3; i++) line(ctx, 3.6, '#fff', cx - fly.f * (28 + i * 5), y + 8 + i * 12, cx - fly.f * (50 + hash(i + (t * 20 | 0)) * 22), y + 6 + i * 12); }); return; }
    const wears = dora()?.st === 1 && dora().who === p.seat ? dora() : null, f = wears ? wears.f || p.face || 1 : 1; if (wears) backDoor(cx - f * 13, y + h - 6, 62, f, wears);
    let opt; if (p.nap) opt = { hat: false, mien: MIENER.sov }; else if (sunAt && Sol()?.st >= 1) opt = ago('takk') < 1 ? { mien: MIENER.jubel } : undefined; else if (s.out && t - s.out < 0.5) opt = { mien: KAV };
    if (H2.length && !p.nap) { const two = H2.length > 1, left = glide('hikk' + p.id, H2[0].t, 14), u = left <= 62 ? clamp(1 - left / 60) : 0, puls = still ? 0 : u * (0.26 + 0.07 * Math.sin(t * (18 + u * 22)));
      ctx.save(); ctx.translate(cx, y + h); ctx.scale(1 + puls * 1.25 + (two ? 0.1 : 0), 1 + puls * 0.7); paint({ mien: (c, tt) => BULE(c, tt, two, still ? 0.4 : 0.2 + u) }, -w / 2, -h, w, h); ctx.restore();
      const hop = still ? 0 : Math.abs(Math.sin(t * (3 + u * 12))) * (3 + u * 5); for (let i = 0; i < H2.length; i++) at(cx + (i ? -1 : 1) * (w * 0.62 + puls * 20), y - 2 - hop, () => put(pic('minitorden', 48, 44, c => thunder(c, 48, 44, 'glad')), -24, -22), sway(i, 0.14, 7), 0.52 + u * 0.18); return; } // skya i magen titter ut. Den gjør seg klar de siste seksti tikkene
    paint(opt, x, y, w, h); if (p.nap) { cap(p.char, cx, y + h); zed(x + w * 0.85, y - 6, p.char); } if (wears) arrows(cx + f * 40, y + 12, f);
  }
  function dizzy(x, y) { for (let j = 0; j < 3; j++) { const g = (still ? 0 : t * 4) + j * T / 3; at(x + Math.cos(g) * 26, y + Math.sin(g) * 6, () => put(pic('stjernetegn', 18, 18, c => { c.beginPath(); starPath(c, 9, 9, 8); fill(c, YE, 2.8); }), -9, -9)); } }
  function drawPoffs() { for (let i = poffs.length - 1; i >= 0; i--) { const f = poffs[i], u = (t - f.t) / 0.55; if (u >= 1) { poffs.splice(i, 1); continue; } const g = ut(u); for (const pass of [0, 1]) { ctx.beginPath(); if (u < 0.5) { const r = 46 * Math.min(1, u * 9) * (1 - u) + (pass ? 0 : STREK); ctx.moveTo(f.x + r, f.y); ctx.arc(f.x, f.y, r, 0, T); } for (let j = 0; j < 9; j++) { const a = j / 9 * T + f.x, d = 12 + g * 40 * (0.75 + hash(j) * 0.5), r = (15 + hash(j + 4) * 13) * (1 - u ** 3) + (pass ? 0 : STREK), X = f.x + Math.cos(a) * d, Y = f.y + Math.sin(a) * d * 0.72; ctx.moveTo(X + r, Y); ctx.arc(X, Y, Math.max(0, r), 0, T); } ctx.fillStyle = pass ? '#FFFFFF' : IN; ctx.fill(); } } }

  // ---------------------------------------------------------------- hendelser
  const burst = (x, y, n, cols, sp = 220, star = 0) => emit(n, i => ({ x, y, vx: Math.cos(i / n * T + 0.3) * rnd(0.5, 1) * sp, vy: Math.sin(i / n * T + 0.3) * rnd(0.5, 1) * sp - 60, g: 480, r: rnd(3, 5.5), c: cols[i % cols.length], o: 1, max: rnd(0.4, 0.75), k: star && i % 2 }));
  const dust = (x, y, n, wide, f = '#FFFFFF') => emit(n, i => ({ x: x + (i % 2 ? 1 : -1) * rnd(4, wide), y, vx: (i % 2 ? 1 : -1) * rnd(40, 170), vy: rnd(-80, -10), r: rnd(4, 8), c: f, max: 0.45 }));
  const shouts = []; // HIKK: en stjerne av luft rundt den som hikket
  function events() {
    for (const e of v.events || []) {
      const { type } = e, p = e.who ? v.players.find(q => q.id === e.who) : null, x = e.x ?? (p ? p.x + 18 : 0), y = e.y ?? (p ? p.y + 20 : 0); calls.set(type, { x, y, t, e });
      if (type === 'poff') { poffs.push({ x, y: Math.min(y, v.height - 20), t }); if (poffs.length > 12) poffs.shift(); }
      else if (type === 'fnis') dust(x, y + 16, 6, 24); else if (type === 'hvile') burst(x, y, 12, [GULL, '#fff', KINN], 260, 1); else if (type === 'stige') burst(x, y, 10, [GULL, '#fff'], 230, 1);
      else if (type === 'plopp') { dust(x, y, 6, 18); burst(x, y, 5, ['#FFF6E3', '#CFEBDD'], 150); } else if (type === 'prrt') { emit(12, i => ({ x: x + rnd(-6, 6), y: y + rnd(-8, 8), vx: rnd(-260, 260), vy: rnd(-90, 90), r: rnd(4, 9), c: i % 2 ? '#DDF4E4' : '#fff', max: 0.5 })); } else if (type === 'krasj') { const X = hus ? (e.side < 0 ? hus.x : hus.x + hus.w) : x; burst(X, hus ? hus.y + 40 : y, 18, ['#fff', '#DCE5F6', YE], 420, 1); dust(X, (hus ? hus.y + 60 : y), 12, 60); } else if (type === 'pust') dust(x, y + 10, 8, 40);
      else if (type === 'hikk') { shouts.push({ x, y, t, n: e.n || 1 }); if (shouts.length > 8) shouts.shift(); burst(x, y + 16, 8, ['#fff', YE], 260, 1); dust(x, y + 20, 8, 34); } else if (type === 'bo') dust(x, y, 10, 40); else if (type === 'knas') { if (v.objects.some(q => q.type === 'mur' && Math.abs(q.x + q.w / 2 - x) < 9)) { ras = { x, y, t }; dust(x, y + 140, 14, 60); } burst(x, y, 20, ['#fff', '#D9EEFF', '#B9DCFF'], 300); } else if (type === 'bjelle') burst(x, y, 8, [GULL, '#fff'], 200, 1); else if (type === 'bonk' && p) { bonks.set(p.id, t); shouts.push({ x, y: y - 16, t, n: 1, bonk: 1 }); burst(x, y - 10, 7, [YE, '#fff'], 260, 1); } else if (type === 'gong') burst(x, y + 40, 12, [GULL, '#fff'], 360, 1);
      else if (type === 'band') burst(x, y, 6, ['#fff', p ? glo(p.char) : '#fff'], 130, 1); else if (type === 'stjerne') burst(x, y, 9, [GULL, '#fff'], 210, 1); else if (type === 'bilde') burst(x, y, 22, [GULL, '#fff', KINN], 380, 1);
      else if (type === 'himmel') { let L = e.hopp || e.list || []; if (typeof L === 'string') L = (L.match(/.../g) || []).map(q => [parseInt(q[0], 36) * 3 * TILE, parseInt(q[1], 36) * 2 * TILE, parseInt(q[2], 36)]); /* tre tegn for hvert hopp, se js/w5/nordlys.js */ sky5 = { t, list: (typeof L[0] === 'number' ? Array.from({ length: L.length / 3 | 0 }, (_, i) => L.slice(i * 3, i * 3 + 3)) : L).slice(-40) }; burst(x, y, 24, [GULL, '#fff'], 440, 1); }
      else if (type === 'inn') burst(x, y, 9, ['#C9A8FF', '#fff', GULL], 190, 1); else if (type === 'ut' && p) { const o = dora(), f = o?.f || p.face || 1; flights.set(p.id, { t, f }); dust(x - f * 20, y, 8, 20, '#FFF3C4'); burst(x, y, 7, [GULL, '#fff'], 220, 1); } else if (type === 'knagg') burst(x, y, 7, [GULL, '#fff'], 180, 1); else if (type === 'hengt') burst(x, y, 26, [GULL, '#fff', PK, '#7FDCFF'], 460, 1);
      else if (type === 'flat' && p) { flats.set(p.id, t); burst(x, y, 8, ['#fff', YE], 240, 1); } else if (type === 'slumre' || type === 'bom') dust(x, (e.y ?? y) + 100, 12, 80); else if (type === 'av') burst(x, y, 24, ['#fff', '#FFD3DC', '#DCCBF4'], 420); else if (type === 'takk' && p) { takks.push({ x: p.x + 18, y: p.y - 10, t, f: glo(p.char) }); }
      else if (type === 'opp' && sunAt) burst(sunAt.x, sunAt.y, 30, ['#FFF3C4', GULL, '#fff'], 620, 1);
    }
  }
  function drawShouts() { for (let i = shouts.length - 1; i >= 0; i--) { const q = shouts[i], u = (t - q.t) / 0.5; if (u >= 1) { shouts.splice(i, 1); continue; } const R = 26 + ut(u) * (q.n > 1 ? 92 : 64); ctx.beginPath(); for (let j = 0; j < 12; j++) { const a = j / 12 * T, r0 = R * (j % 2 ? 0.8 : 1), l = 22 * (1 - u); ctx.moveTo(q.x + Math.cos(a) * r0, q.y + Math.sin(a) * r0); ctx.lineTo(q.x + Math.cos(a) * (r0 + l), q.y + Math.sin(a) * (r0 + l)); } ink(ctx, 10 * (1 - u * u) + 1, IN); ink(ctx, 6 * (1 - u * u), q.n > 1 ? '#FFB45E' : '#FFF3B8'); } }

  // ---------- visningen uten ord: et stjerneskudd drar med seg en snack av stjernestøv ----------
  // Først flyr den i en bue fra den som spurte (x og y i v.demo) og bort til der visningen begynner
  const before = () => { const d = v.demo; return d.length > 2 && plan.demos[d[0]] ? lead(plan.demos[d[0]], d[2], d[3]) : 0; };
  const demoAt = K => { const N = before(), a = sim - v.demo[1] - N; if (a < 0 && N) { const u = clamp((a + N) / N), e = ut(u) * 0.4 + u * 0.6; return { a: a + N, x: mix(v.demo[2], K[0][1], e) * TILE, y: mix(v.demo[3], K[0][2], e) * TILE - PH - Math.sin(u * Math.PI) * 60, way: K[0][1] < v.demo[2] ? -1 : 1, pose: 'fly', walk: false, u }; } let i = 0; while (i < K.length - 2 && a >= K[i + 1][0]) i++; const A = K[i], B = K[i + 1], u = clamp((a - A[0]) / Math.max(1e-6, B[0] - A[0])), pose = A[3] || 'walk'; return { a, x: mix(A[1], B[1], u) * TILE, y: mix(A[2], B[2], pose === 'fall' ? u * u : u) * TILE - PH - (pose === 'jump' ? Math.sin(u * Math.PI) * 74 : 0), way: B[1] < A[1] ? -1 : 1, pose, walk: pose === 'walk' && B[1] !== A[1], u }; };
  const demoKeys = () => { const d = v.demo, K = d && d[0] >= 0 && plan.demos[d[0]]?.keys; if (!K || K.length < 2) return null; const a = sim - d[1]; return a < -30 || a > K[K.length - 1][0] + 30 + before() ? null : K; };
  const trail = [];
  function drawDemo() {
    const K = demoKeys(); if (!K) { trail.length = 0; return; } const q = demoAt(K), end = K[K.length - 1][0], mine2 = me ? me.char : 8, fade = clamp(Math.min((q.a - K[0][0]) / 18 + 0.3, (end - q.a) / 18 + 1)); const sx = q.x + q.way * 30, sy = q.y - 8 + sway(1, 4, 4);
    if (!still && dt > 0) { trail.unshift([sx, sy]); if (trail.length > 26) trail.pop(); } see(fade, () => {
      if (trail.length > 3) { ctx.beginPath(); for (let i = 0; i < trail.length; i++) { const [x, y] = trail[i], w = 9 * (1 - i / trail.length); ctx[i ? 'lineTo' : 'moveTo'](x, y - w); } for (let i = trail.length - 1; i >= 0; i--) { const [x, y] = trail[i], w = 9 * (1 - i / trail.length); ctx.lineTo(x, y + w); } ctx.closePath(); see(0.55, () => fill(ctx, '#FFF3B8')); }
      at(q.x, q.y + PH, () => put(pic(`stov${mine2}${q.pose === 'sleep' ? 1 : 0}`, 60, 72, c => { drawChar(c, mine2, 12, 26, PW, PH, { t: 1, face: 0, ring: '#FFF3B8', ...(q.pose === 'sleep' ? { mien: MIENER.sov } : {}) }); c.globalCompositeOperation = 'source-atop'; c.fillStyle = 'rgba(255,250,220,.5)'; c.fillRect(-9, -9, 90, 99); c.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 26; i++) { c.beginPath(); c.arc(hash(i) * 60, 44 + hash(i + 9) * 26, 1 + hash(i + 3) * 1.8, 0, T); c.fill(); } c.globalCompositeOperation = 'source-over'; for (let i = 0; i < 9; i++) { c.beginPath(); starPath(c, 8 + hash(i + 40) * 44, 24 + hash(i + 60) * 44, 3.4, 0.4); fill(c, '#fff'); } }, 8), -30, -66), still ? 0 : q.walk ? Math.sin(q.a * 0.24) * 0.1 : q.pose === 'fall' ? q.u * 5 : sway(1, 0.03, 3), 1, q.pose === 'sit' ? 0.8 : 1);
      line(ctx, 2.4, '#FFF3B8', q.x + q.way * 12, q.y + 8, sx, sy); at(sx, sy, () => put(pic('stjerneskudd', 34, 34, c => { c.beginPath(); starPath(c, 17, 18, 14, 0.56); ink(c, 9); fill(c, GULL); face(c, 17, 18, 0.55, 'glad'); }), -17, -17), still ? 0 : t * 1.2 * 0 + sway(1, 0.3, 5));
    });
  }

  // ---------------------------------------------------------------- pynt
  function drawProp(o) { const name = o.kind || o.skin || def(o).skin, f = PYNT[name] || MOBLER[name]; if (!name || name === 'dynerull') return; if (name === 'nett') return drawNet(o); if (name === 'sky' || name === 'skybit') return platform({ ...o, id: o.id || name + o.x }); if (!f) { if (def(o).solid) put(pic(`bit${o.w}x${o.h}`, o.w, o.h, (c, w, h) => puffDeck(c, w, h, G, w), 14), o.x, o.y); return; } put(pic(`${name}${o.w}x${o.h}${o.flip ? 1 : 0}${o.farge || ''}`, o.w, o.h, (c, w, h) => { if (o.flip) { c.translate(w, 0); c.scale(-1, 1); } f(c, w, h, { ...o, G, n: o.x / 7 | 0 }); }, 16), o.x, o.y); if (name === 'sau') zed(o.x + o.w * 0.9, o.y, o.x, 0.8); }
  const isThing = o => o.type === 'ting' || o.type === 'pynt', near = (x0, x1, m = 160) => o => !o.off && o.x < x1 + m && o.x + o.w > x0 - m;
  function drawPad(o) { const u = t - since(o).at, s = o.st === 2 && !still ? 1 + 0.42 * Math.sin(Math.min(1, u / 0.34) * Math.PI * 2.5) * (1 - Math.min(1, u / 0.34)) : 1 + sway(o.x, 0.03, 3), h = 36; at(o.x + o.w / 2, o.y + o.h, () => put(pic(`spretsky${o.w}`, o.w, h, (c, w) => { c.beginPath(); for (let i = 0; i <= 5; i++) c[i ? 'lineTo' : 'moveTo'](w * (i % 2 ? 0.72 : 0.28), 16 + i * 4); ink(c, 8); ink(c, 3.6, '#8FB8F2'); box(c, 4, 31, w - 8, 5, 2.5, '#8FB8F2', 3); box(c, 0, 0, w, 21, 10, '#FFFFFF', STREK); c.globalAlpha = 0.5; box(c, 5, 12, w - 10, 6, 3, '#BFD6F7'); c.globalAlpha = 1; face(c, w / 2, 9, Math.min(0.85, w / 60), 'glad'); }, 7), -o.w / 2, -h), 0, 2 - s, s); }

  // ---------------------------------------------------------------- piler i kanten til det viktigste: hikken, skyggen av hånda, og døra
  const EDGE = { torden: c => thunder(c, 48, 44, 'glad'), hand: c => { c.scale(0.56, 0.56); paw(c, 84, 'flat'); }, dora: c => filmDoor(c, 24, 42, 34, 1, { legs: 0, mood: 'glad' }), klokke: c => { c.translate(24, 26); clockFace(c, 13, 'glad', 0); } };
  function edge(X, Y, what) {
    if (X > -20 && X < W + 20 && Y > -20 && Y < H + 30) return; const side = X < 0 ? -1 : X > W ? 1 : 0, w = 54, h = 42, top = side < 0 ? 222 : 128, x = side ? (side < 0 ? 24 + w / 2 : W - 24 - w / 2) : clamp(X, 60, W - 60), y = side ? clamp(Y, top, Math.max(top, H - 190)) : Y < 0 ? 92 : H - 150, a = side ? (side < 0 ? Math.PI : 0) : Y < 0 ? -Math.PI / 2 : Math.PI / 2, push = 2 + sway(0, 2, 6);
    ctx.save(); ctx.translate(x + (side ? side * (w / 2 + push) : 0), y + (side ? 0 : (Y < 0 ? -1 : 1) * (h / 2 + push))); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(1, -10); ctx.lineTo(12, 0); ctx.lineTo(1, 10); ctx.closePath(); ink(ctx, 5); fill(ctx, HVIT); ctx.restore(); box(ctx, x - w / 2, y - h / 2, w, h, h / 2, HVIT, 3); const s = pic('kant' + what, 48, 48, EDGE[what], 4, dpr); ctx.drawImage(s.cv, x - 20, y - 20, 40, 40);
  }

  // ---------------------------------------------------------------- det render.js kaller
  const spin = () => { if (!hus || hus.st !== 2) return 0; const u = (t - since(hus).at) / 10; return u < 0 || u > 1.04 || still ? 0 : Math.min(1, u * 6) * Math.min(1, (1.04 - u) * 5); };
  function room(h) { const D = def(h), wind = h.w > 60 ? 0 : h.w || 0; if (D.w > 60) return { ...h, w: D.w, h: D.h, wind }; // i raden er w vinden
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const s of v.solids) { x0 = Math.min(x0, s.x); y0 = Math.min(y0, s.y); x1 = Math.max(x1, s.x + s.w); y1 = Math.max(y1, s.y + s.h); } return { ...h, wind, x: x0, y: y0, w: x1 - x0, h: y1 - y0 }; }
  const stage = () => { // tre himler på hvert brett
    if (v.mock && v.mock.stage !== undefined) return v.mock.stage; const who = me || v.players.find(p => !p.done) || { x: 0, y: v.height }; if (hus) return hus.st >= 2 ? 2 : (hus.hy || 0) < 45 * TILE ? 0 : (hus.hy || 0) < 80 * TILE ? 1 : 2; const s = Sol(); if (s) return s.st >= 2 ? (s.u >= 50 || s.st === 3 ? 2 : 1) : s.st === 1 || s.eye >= 2 ? 1 : 0; const u = theme === 3 ? who.x / Math.max(1, v.width) : 1 - who.y / Math.max(1, v.height); return u < 0.36 ? 0 : u < 0.7 ? 1 : 2; };
  let stageWas = 0, stageKey = '';
  return {
    is: view => view.mock ? !!view.mock.sky : LEVELS[view.level]?.world === 5,
    tall: () => (v.mock ? v.mock.tall || 0 : LEVELS[v.level].tall),
    begin(view, time, step, id) { v = view; ctx.globalAlpha = 1; if (time < t) forget(); t = time; dt = step; meId = id; still = calmly.matches; sim = view.simTick ?? view.tick ?? 0; const s = size(); W = s.W; H = s.H; dpr = s.dpr; theme = v.mock ? v.mock.theme || 0 : ((v.level % 5) + 5) % 5; G = GROUNDS[theme]; me = v.players.find(p => p.id === meId) || null; readLevel(); const h = v.objects.find(o => o.type === 'hus' && !o.off); hus = h ? room(h) : null; readGround(); for (const o of v.objects) if (o.type === 'hus' || o.type === 'sol' || o.type === 'dyne') since(o); sunAt = null; },
    events,
    // Kameraet står stille på rommet på brett 21, på nattbordet på brett 25, og ellers der brettet sier det (kamera)
    lock(W2, H2, inset) {
      const L = v.mock || LEVELS[v.level] || {}, x = (me ? me.x + 18 : v.width / 2) / TILE; let q = (L.kamera || []).find(a => x >= (a.from ?? -1e9) && x < (a.to ?? 1e9)), pad = 0; const K = q && me && Math.abs(me.vx) < 5 ? demoKeys() : null, dx = K ? demoAt(K).x / TILE : 0; if (K && (dx < q.x + 0.5 || dx > q.x + q.w - 0.5)) return null; if (!q && hus) { q = { x: hus.x / TILE - 5, y: hus.y / TILE - 3.2, w: hus.w / TILE + 10, h: hus.h / TILE + 5 }; pad = 1; } if (!q) return null; const low = inset >= 40 && H2 < 520, foot = low ? 104 : inset >= 40 ? inset + 40 : 30, box2 = pad ? { l: hus.x - 34, w: hus.w + 68 } : { l: q.x * TILE, w: q.w * TILE };
      const z2 = clamp(Math.min(Math.max(W2 / (q.w * TILE), (W2 - 12) / box2.w * (pad ? 1 : 0)), (H2 - foot + (low && pad ? 26 : 0)) / ((q.h - (pad ? 1.4 : 0)) * TILE)), 0.42, 2), bottom = pad ? hus.y + hus.h : (q.y + q.h) * TILE; return { x: pad ? hus.x + hus.w / 2 : (q.x + q.w / 2) * TILE, y: bottom - (H2 / 2 - foot) / z2, z: z2 };
    },
    background() {
      rezoom(); const key = v.level + '|' + (v.mock ? v.mock.id : ''), s = stage(); if (key !== stageKey || s > stageWas || v.mock) { stageKey = key; stageWas = s; } // himmelen går aldri tilbake
      const up = hus ? (hus.hy || 0) : (v.height - cam.y) + glide('bg', (v.w?.hoyde || 0) * 520, 3); heaven.draw(ctx, theme, { x: cam.x + (hus ? hus.hx || 0 : 0), up, z, stage: Math.max(s, stageWas) }, W, H, dpr, t, still, H, (c, sea, S) => far(c, sea, S)); drawEvening();
    },
    // under klimakset på 21 snurrer hele rommet rundt midten sin, men aldri himmelen
    ready() {
      if (!hus) return; flight(); geese(hus); const a = spin(); if (!a) return; const u = t - since(hus).at, cx = hus.x + hus.w / 2, cy = hus.y + hus.h / 2, q = 1 - 0.14 * a; ctx.translate(cx + Math.sin(u * 5.3) * 40 * a, cy + Math.cos(u * 3.7) * 22 * a); ctx.rotate(Math.sin(u * 2.4) * 0.436 * a); ctx.scale(q, q); ctx.translate(-cx, -cy);
    },
    button: () => false,
    ground(x0, x1) { if (hus) { drawHus(hus); } const o = Sol(); if (o) { drawSun(o); drawThought(); for (const h of v.objects) if (h.type === 'hand' && !h.off) drawArm(h, true); drawBed(o); } const on = near(x0, x1); for (const q of plan.decor) if (BEHIND[q.kind] && on(q)) drawProp(q); if (theme === 4) senga.behind(x0, x1); drawGround(x0, x1); if (hus) drawRoom(); },
    door: drawDoor, glow() {},
    back(x0, x1) {
      const on = near(x0, x1), O = v.objects.filter(there); for (const q of plan.decor) if (!BEHIND[q.kind] && !q.front && on(q)) drawProp(q); for (const o of O) if (isThing(o) && on(o)) drawProp(o);
      const up5 = v.players.filter(p => !p.nap && !p.done).length, lone = v.w?.eget !== undefined ? !!v.w.eget : up5 === 1 && !v.solo; for (const o of O) if (o.type === 'band') drawBand(o, lone); drawStars();
      for (const o of O) if (on(o)) { if (o.type === 'hvile' && (o.as || def(o).as || 'sky') === 'sky') bigCloud(o); else if (o.type === 'stige') drawStair(o); else if (o.type === 'glass') drawGlass(o); else if (o.type === 'crumble') drawGlass(o); else if (o.type === 'spok') drawSpook(o); else if (o.type === 'bjelle') drawBell(o); else if (o.type === 'tak') drawTak(o); else if (o.type === 'stor') drawStor(o); else if (o.type === 'mur') drawMur(o); else if (o.type === 'karm') drawFrame(o); else if (o.type === 'pad') drawPad(o); else if (o.type === 'pute') drawPouf(o); else if (o.type === 'hull') drawHole(o); else if (o.type === 'dyne') drawDyne(o); }
      for (const o of O) if (o.type === 'knagg' && on(o)) drawPeg(o); for (const o of O) if (o.type === 'dress') drawDress(o); else if (o.type === 'klokke') { drawFriend(); drawClock(o); } if (theme === 4) senga.back();
    },
    platform, player, water() {},
    front(x0, x1) {
      const on = near(x0, x1), O = v.objects.filter(there); for (const o of O) if (o.type === 'hull' && o.st) drawHole(o, true); drawRas(); for (const o of O) if (o.type === 'hikk') drawHik(o); for (const o of O) if (o.type === 'hand') drawArm(o); for (const q of plan.decor) if (q.front && on(q)) drawProp(q); drawThanks(); if (theme === 4) senga.front(); drawShouts(); drawPoffs(); if (hus) hazard(hus); drawDemo();
    },
    air() { // fjær når dyna dras av, og vinden på brett 21, alt i skjermpiksler
      const d = v.objects.find(o => o.type === 'dyne' && !o.off), run = d && d.v && d.st !== 3; if (still) return;
      if (run) { const s = pic('fjaer', 26, 14, c => { c.beginPath(); c.moveTo(1, 12); c.quadraticCurveTo(8, 0, 25, 3); c.quadraticCurveTo(18, 14, 1, 12); fill(c, '#fff', 2.6); }, 4, dpr); for (let i = 0; i < 12; i++) { const X = W + 30 - ((t * (260 + hash(i) * 160) + hash(i + 5) * 900) % (W + 90)), Y = (hash(i + 20) * 0.7 + 0.1) * H + Math.sin(t * 5 + i) * 16; ctx.save(); ctx.translate(X, Y); ctx.rotate(Math.sin(t * 4 + i) * 0.7); ctx.drawImage(s.cv, -17, -11, s.w, s.h); ctx.restore(); } }
      const blow = hus ? hus.wind : 0; if (blow) { ctx.beginPath(); for (let i = 0; i < 14; i++) { const X = ((hash(i) * W + t * 620 * Math.sign(blow)) % (W + 160) + W + 160) % (W + 160) - 80, Y = hash(i + 7) * H; ctx.moveTo(X, Y); ctx.quadraticCurveTo(X + 34, Y - 7, X + 70, Y); } see(0.7, () => ink(ctx, 2.6, '#fff')); }
    },
    over() {
      const at3 = (x, y) => [(x - cam.x) * z + W / 2, (y - cam.y) * z + H / 2]; for (const o of v.objects) { if (o.off) continue; if (o.type === 'hikk' && o.st === 2) { const p = bySeat(o.who); if (p && p.id !== meId) { const [X, Y] = at3(p.x + 18, p.y); if (Y < 0 || Y > H) edge(X, Y, 'torden'); } } else if (o.type === 'hand' && o.st === 1) edge(...at3(o.x + 60, o.y + o.h - 20), 'hand'); else if (o.type === 'klokke' && o.st === 1) edge(...at3(o.x + o.w / 2, o.y), 'klokke'); else if (o.type === 'dress' && o.st !== 1) { const [X, Y] = at3(o.x + o.w / 2, o.y); if (X > -W && X < 2 * W) edge(X, Y, 'dora'); } }
      if (theme === 4) senga.dawn();
    },
    // Kameraet: den som hikker er med, den som er døra likeså, og visningen når du står stille. Men aldri så langt over eller under at du selv havner utenfor bildet
    frame(add, who) {
      if (!who) return; const K = demoKeys(); if (K && Math.abs(who.vx) < 5) { const q = demoAt(K); add(clamp(q.x, who.x - 860, who.x + 860), clamp(q.y, who.y - 400, who.y + 320), 30, PH); }
      // Det de skal opp til, men som er for høyt til å synes nedenfra (brettet sier hva: blikk). Til ting med id-en til er framme
      for (const b of LEVELS[v.level]?.blikk || []) if (v.bed === b.bed && who.y + PH > b.fra * TILE && who.y - b.y * TILE < 400 && !v.objects.some(o => o.id === b.til && !o.off)) add(b.x * TILE, b.y * TILE, b.w * TILE, TILE);
      for (const o of v.objects) if (o.type === 'stjerne' && !o.off && o.st === 3 && (o.skin || def(o).skin) === 'stor' && Math.abs(o.x - who.x) < 700) add(o.x - 30, Math.max(o.y - 50, who.y - 420), o.w + 60, 90);
      for (const o of v.objects) { if (o.off) continue; const d = Math.abs(o.x + o.w / 2 - who.x - 18); if (o.type === 'hikk' && o.st === 2) { const p = bySeat(o.who); if (p && Math.abs(p.x - who.x) < 700 && Math.abs(p.y - who.y) < 420) add(p.x, p.y - 20, PW, PH + 20); } else if (o.type === 'dress') { const p = o.st === 1 ? bySeat(o.who) : null; if (p && Math.abs(p.x - who.x) < 760) add(p.x + (o.f || 1) * 120, p.y - 30, PW, PH + 30); else if (!p && d < 420) add(o.x, o.y, o.w, o.h); } else if (o.type === 'klokke' && d < 640) add(o.x, o.y, o.w, o.h); else if (o.type === 'hand' && o.st === 1 && d < 640) add(o.x, o.y + o.h - 60, o.w, 60); }
    },
    box: p => [p.x, p.y, PW, PH],
    tagless: p => !!p.away || spin() > 0,
  };
}
const BEHIND = { hengsler: 1, sau: 1, bjelleknute: 1 };
function drawCharBack(c, char) { drawChar(c, char, -11, -24, 22, 24, { t: 1, face: 0, hat: true, look: [0, -1] }); }
