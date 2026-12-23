// Verden 4 på skjermen: «Hotell Bare Hyggelig». Brukes av render.js når brettet er i verden 4. Bakgrunnen er i hotel-bg.js.
//
// Regelen for alt som er tegnet her: ingen er slemme. Alt har et snilt ansikt, også det som faller i hodet på deg.
// Alt følger det tingene sier (st: 0 rolig, 1 straks, 2 i gang, 3 ferdig) og tegnerens egen klokke. Har en ting off, er den ikke der.
//
// Rader den kjenner (type, og skin der det finnes flere utseender):
//   crusher    lysekrone | strykejern | press (dir down, up, left, right). u og who: klokka over hodet på den som står stille
//   spike      vifte (dir down) | vifte_pute | strikkepinner | (ingen: messingpigger)
//   belt       rullebane | rulletrapp | polert | teppe      v: farten, minus er mot venstre
//   pad        (ingen: en puff som spretter) | badering
//   chaser     stovsuger | gardin (hotellets klem) | and (badevakta på jakt)
//   mover/lift messingplate med løper | nebb (tegnes av anda)
//   bed        st 0 parkert, 1 ruller, 2 flyter, 3 små føtter, 4 kappløp. Lampa lyser når view.bed er senga
//   rist       holds: folk | seng. st 3: teppet er rullet over      kile   klossen foran senga, st 3 er nede
//   room       lampene over buen, og hanskene når st er 1             trap   se hidden() under
//   duck, pool, klokke, echo
//   pynt       bare til å se på. skin er en av PYNT under
// I brettet (build) kan det også ligge decor: [{ kind, x, y, w, h, … }] i piksler. Det er pynt som aldri skifter og ikke sendes over nettet:
//   en av PYNT, eller ute (alt til høyre for x er utendørs), brakett, skilt, vindu, vinduer, portretter.
// Et gulv eller en vegg som dekkes helt av en decor med over: true, tegnes ikke i tillegg.
import { drawChar, CHARS } from './sprites.js';
import { LEVELS } from './levels.js';
import { MIENER } from './film/kit.js';
import { door as filmDoor } from './film/door.js';
import { hanske, natthue } from './film/hotell.js';
import { cone } from './hotel/and.js';
import { createHall } from './hotel-bg.js';
import { IDS4 } from './causes.js';

const RD = '#E5322D', IN = '#1D1A2B', YE = '#FFC531', PK = '#FF8FA3', GN = '#27A35A';
export const MINT = '#CFEBDD', KREM = '#FFF6E3', MESSING = '#D9A441', LILLA = '#B9A3DE', KINN = '#FFC2CF';
const GULL = '#F2CC74', LILLA2 = '#9F86CC', ROSA = '#F3AEBE', HVIT = '#FFFDF7', VANN = '#8FD4E6', VANN2 = '#6FBFD9';
const T = Math.PI * 2, PW = 36, PH = 40;
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const mix = (a, b, k) => a + (b - a) * k;
const hash = i => { const s = Math.sin(i * 127.1 + 3) * 43758.5; return s - Math.floor(s); };
const rnd = (a, b) => a + Math.random() * (b - a);
const back = u => { u = clamp(u) - 1; return 1 + 2.7 * u * u * u + 1.7 * u * u; };   // spretter litt forbi målet
const ut = u => 1 - (1 - clamp(u)) ** 3;
const calmly = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

// Gulv og vegger på hvert av de fem brettene
const FLOORS = [
  { body: '#A3D5BE', stripe: '#B9E2CD', dot: '#8DC4AA', carpet: LILLA, carpet2: LILLA2, wood: '#F6E7CB', wood2: '#DFC79F' },
  { body: '#9ACDE0', stripe: '#AFDAE8', dot: '#84BBD1', carpet: LILLA, carpet2: LILLA2, wood: '#F6E7CB', wood2: '#DFC79F' },
  { body: '#7F9CC4', stripe: '#8DA9CE', dot: '#6E8AB3', carpet: '#B7A2E4', carpet2: '#957DCB', wood: '#D9CDEB', wood2: '#B3A4D0' },
  { body: '#86CBCB', stripe: '#9BD7D4', dot: '#70B8BA', carpet: LILLA, carpet2: LILLA2, wood: '#F6E7CB', wood2: '#DFC79F' },
  { body: '#A3D5BE', stripe: '#B9E2CD', dot: '#8DC4AA', carpet: LILLA, carpet2: LILLA2, wood: '#F3DDBE', wood2: '#D9BA90' },
];

// ---------------------------------------------------------------- brett 18: hva du får se, og hva du ikke får se

// Hvem er det som ser? Brukes sammen med hidden(). alene: ingen våkne i de andre gruppene kan se for deg.
export function seer(view, meId) {
  const p = view.players.find(q => q.id === meId); if (!p) return { seat: -1, g: -1, alene: false };
  return { seat: p.seat ?? -1, g: p.g ?? -1, alene: !view.players.some(q => q !== p && !q.done && !q.nap && (q.g ?? -1) !== (p.g ?? -1)) };
}
// Hvordan ser denne fella ut for deg? 'skjult', 'venn' (en annens), 'truffet' (din, men den har tatt deg før), 'fjaer' (din, og du har ingen til å si fra)
export function look(o, me) {
  if (o.type !== 'trap') return 'venn';
  const mine = o.g < 0 ? me.g !== o.by : me.g === o.g;
  if (me.seat < 0) return 'skjult'; // en som bare ser på, kunne røpe det for noen
  if (!mine) return 'venn';
  if (o.met >> me.seat & 1) return 'truffet';
  return me.alene ? 'fjaer' : 'skjult';
}
// Den ene regelen alt som tegnes av feller må forbi. true: tegn bare det som ville stått her uten felle.
export const hidden = (o, me) => look(o, me) === 'skjult';

// ---------------------------------------------------------------- penn og papir

const ink = (c, w = 4, f = IN) => { c.lineWidth = w; c.strokeStyle = f; c.lineJoin = c.lineCap = 'round'; c.stroke(); };
const fill = (c, f, w = 0) => { c.fillStyle = f; c.fill(); if (w) ink(c, w); };
const disc = (c, x, y, r, f, w = 0, ry = r) => { c.beginPath(); c.ellipse(x, y, Math.max(0, r), Math.max(0, ry), 0, 0, T); fill(c, f, w); };
const box = (c, x, y, w, h, r, f, lw = 0) => { c.beginPath(); c.roundRect(x, y, w, h, r); fill(c, f, lw); };
const poly = (c, f, lw, ...p) => { c.beginPath(); for (let i = 0; i < p.length; i += 2) c[i ? 'lineTo' : 'moveTo'](p[i], p[i + 1]); c.closePath(); fill(c, f, lw); };
const line = (c, lw, f, ...p) => { c.beginPath(); for (let i = 0; i < p.length; i += 2) c[i ? 'lineTo' : 'moveTo'](p[i], p[i + 1]); ink(c, lw, f); };
const rod = (c, f, lw, ...p) => { line(c, lw + 5, IN, ...p); line(c, lw, f, ...p); }; // rør av messing
const heartPath = (c, x, y, s) => { c.moveTo(x, y + s * 0.9); c.bezierCurveTo(x - s * 1.7, y - s * 0.3, x - s * 0.7, y - s * 1.3, x, y - s * 0.35); c.bezierCurveTo(x + s * 0.7, y - s * 1.3, x + s * 1.7, y - s * 0.3, x, y + s * 0.9); c.closePath(); };
const heart = (c, x, y, s, f, lw = 0) => { c.beginPath(); heartPath(c, x, y, s); fill(c, f, lw); };

// Ansiktet til hotellet. s = 1 er omtrent 30 piksler bredt. mood: glad, ivrig (straks), lei (unnskyld!), sov, kos (øynene igjen av lykke), oi
export function kind(c, x, y, s, mood = 'glad') {
  c.save(); c.translate(x, y); c.scale(s, s);
  c.globalAlpha = 0.95; disc(c, -14, 5, 4.4, KINN, 0, 3.2); disc(c, 14, 5, 4.4, KINN, 0, 3.2); c.globalAlpha = 1;
  if (mood === 'sov' || mood === 'kos') { c.beginPath(); const d = mood === 'sov' ? 3.4 : -4.4; for (const q of [-8, 8]) { c.moveTo(q - 3.6, 0); c.quadraticCurveTo(q, d, q + 3.6, 0); } ink(c, 2.5); }
  else { const r = mood === 'oi' || mood === 'ivrig' ? 3.7 : 3; for (const q of [-8, 8]) { disc(c, q, -0.5, r * 0.86, IN, 0, r * 1.15); disc(c, q + 0.9, -1.9, 1.05, '#fff'); } }
  if (mood === 'lei') line(c, 2.3, IN, -12.5, -6, -5.5, -9), line(c, 2.3, IN, 12.5, -6, 5.5, -9);
  c.beginPath();
  if (mood === 'ivrig' || mood === 'kos') { c.moveTo(-5, 4.2); c.lineTo(5, 4.2); c.quadraticCurveTo(4.4, 11, 0, 11); c.quadraticCurveTo(-4.4, 11, -5, 4.2); c.closePath(); fill(c, '#B3404F', 2.2); }
  else if (mood === 'oi') { c.ellipse(0, 7, 2.6, 3.4, 0, 0, T); fill(c, '#B3404F', 2.2); }
  else if (mood === 'lei') { c.moveTo(-3.6, 8.6); c.quadraticCurveTo(0, 5, 3.6, 8.6); ink(c, 2.4); }
  else if (mood === 'sov') { c.moveTo(-2.4, 6); c.quadraticCurveTo(0, 8.2, 2.4, 6); ink(c, 2.2); }
  else { c.moveTo(-4.6, 4.8); c.quadraticCurveTo(0, 10, 4.6, 4.8); ink(c, 2.5); }
  c.restore();
}

// ---------------------------------------------------------------- møblene

const flame = (c, x, y, s) => { c.beginPath(); c.moveTo(x, y - 11 * s); c.quadraticCurveTo(x + 7 * s, y - 2 * s, x, y + 2 * s); c.quadraticCurveTo(x - 7 * s, y - 2 * s, x, y - 11 * s); fill(c, '#FFE27A', 2.4); disc(c, x, y - 2 * s, 1.7 * s, '#FFF8DC'); };
function chandelier(c, w, h, mood) { // lysekrona: en rund mage av messing med ansikt, armer med lys, og prismer
  const m = w / 2, r = Math.min(h * 0.36, w * 0.24), cy = h - r - 5, n = w > 110 ? 2 : 1;
  for (const d of [-1, 1]) for (let i = n; i > 0; i--) { const x = m + d * (r + (m - r - 9) * i / n), y = cy - h * 0.1; c.beginPath(); c.moveTo(m + d * r * 0.7, cy + r * 0.4); c.bezierCurveTo(m + d * r, cy + r * 1.05, x, cy + r * 0.9, x, y + 5); ink(c, 9); c.beginPath(); c.moveTo(m + d * r * 0.7, cy + r * 0.4); c.bezierCurveTo(m + d * r, cy + r * 1.05, x, cy + r * 0.9, x, y + 5); ink(c, 4.4, GULL); box(c, x - 8, y, 16, 6, 3, GULL, 3); box(c, x - 4, y - 13, 8, 14, 2, HVIT, 3); flame(c, x, y - 14, 0.95); const q = x - d * 9 * (i > 1 ? 1 : 0.7); heart(c, i > 1 ? x : q, y + 17, 4.4, '#CFEFFA', 2.4); }
  box(c, m - 5, 0, 10, cy - r + 4, 3, GULL, 3.2); box(c, m - 13, cy - r - 7, 26, 9, 4, GULL, 3.2);
  disc(c, m, cy, r, GULL, 4); c.globalAlpha = 0.55; c.beginPath(); c.ellipse(m - r * 0.36, cy - r * 0.45, r * 0.3, r * 0.16, -0.6, 0, T); fill(c, '#FFF4CF'); c.globalAlpha = 1; kind(c, m, cy + 1, r / 19, mood); heart(c, m, cy + r + 4, 5, ROSA, 2.6);
}
function iron(c, w, h, mood) { // strykejernet
  const s = h - 11; c.beginPath(); c.moveTo(w * 0.16, h * 0.42); c.quadraticCurveTo(w * 0.1, -h * 0.05, w * 0.42, h * 0.02); c.lineTo(w * 0.62, h * 0.05); c.quadraticCurveTo(w * 0.82, h * 0.12, w * 0.76, h * 0.42); ink(c, 15); c.beginPath(); c.moveTo(w * 0.16, h * 0.42); c.quadraticCurveTo(w * 0.1, -h * 0.05, w * 0.42, h * 0.02); c.lineTo(w * 0.62, h * 0.05); c.quadraticCurveTo(w * 0.82, h * 0.12, w * 0.76, h * 0.42); ink(c, 8.4, GULL);
  c.beginPath(); c.moveTo(3, s); c.quadraticCurveTo(2, h * 0.36, w * 0.17, h * 0.33); c.lineTo(w * 0.62, h * 0.33); c.quadraticCurveTo(w * 0.94, h * 0.4, w - 3, s); c.closePath(); fill(c, ROSA, 4); c.globalAlpha = 0.5; c.beginPath(); c.moveTo(10, s - 8); c.quadraticCurveTo(10, h * 0.42, w * 0.2, h * 0.41); ink(c, 4, '#FFE1E8'); c.globalAlpha = 1;
  box(c, 0, s - 1, w, 12, [3, 5, 5, 3], '#E9EEF6', 4); c.fillStyle = 'rgba(255,255,255,.9)'; c.fillRect(6, s + 2.4, w - 20, 2.4); kind(c, w * 0.44, h * 0.58, Math.min(w / 58, h / 46), mood); heart(c, w * 0.79, h * 0.62, 4.4, HVIT, 2.2);
}
function press(c, w, h, mood, dir) { // vaskeripressa: en tykk, myk pute på en messingplate. Puta er på den sida som kommer mot deg
  const side = dir === 'left' || dir === 'right', q = Math.min(side ? w : h, 34) * 0.5; c.save();
  if (dir === 'up') { c.translate(0, h); c.scale(1, -1); } if (dir === 'left') { c.translate(w, 0); c.scale(-1, 1); }
  if (side) { box(c, 2, 5, w - q, h - 10, 6, GULL, 4); box(c, w - q - 6, 1, q + 5, h - 2, [6, q * 0.8, q * 0.8, 6], HVIT, 4); for (let y = 22; y < h - 12; y += 26) line(c, 2.4, '#DCD4EA', w - q + 3, y, w - 5, y); }
  else { box(c, 5, 2, w - 10, h - q, 6, GULL, 4); box(c, 1, h - q - 6, w - 2, q + 5, [6, 6, q * 0.8, q * 0.8], HVIT, 4); for (let x = 22; x < w - 12; x += 26) line(c, 2.4, '#DCD4EA', x, h - q + 1, x, h - 5); }
  c.restore(); const a = side ? (dir === 'right' ? w * 0.38 : w * 0.62) : w / 2, b = side ? h * 0.42 : dir === 'up' ? h - (h - q) * 0.45 : (h - q) * 0.45; kind(c, a, b, Math.min(1.5, (side ? w - q : h - q) / 34, w / 34), mood);
}
function yarn(c, w, h, mood, st) { // kurven med strikketøy. Pinnene peker opp når de er framme
  const n = Math.max(2, Math.round(w / 17)), out = st === 2 ? 1 : st === 1 ? 0.42 : 0.12, top = 20 + 24 * (1 - out);
  for (let i = 0; i < n; i++) { const x = w * (i + 0.5) / n, a = (i % 2 ? 1 : -1) * 3.5, f = [MESSING, LILLA2, '#5FB6A6'][i % 3]; poly(c, f, 3, x - 3.6, h + 12, x + a - 1.6, top + 7, x + a, top - 4 + (i % 2) * 4, x + a + 1.6, top + 7, x + 3.6, h + 12); }
  const b = Math.max(1, Math.round(w / 38)); for (let i = 0; i < b; i++) { const x = w * (i + 0.5) / b, r = Math.min(13, w / b / 2 - 1), f = [ROSA, '#BFE3D2', '#FFE09A'][i % 3]; disc(c, x, h + 11, r, f, 3.2); c.save(); c.beginPath(); c.arc(x, h + 11, r - 1, 0, T); c.clip(); c.globalAlpha = 0.45; for (const q of [-6, 0, 6]) { c.beginPath(); c.arc(x - r, h + 11 + q - 4, r * 1.7, -0.6, 1); ink(c, 1.8, '#8A5E7E'); } c.restore(); }
  box(c, 0, h + 12, w, 14, [3, 3, 6, 6], '#E3B983', 3.6); line(c, 2, '#B98A54', 6, h + 19, w - 6, h + 19); if (w > 34) kind(c, w / 2, h + 9.5, 0.8, mood);
}
function brassSpikes(c, w, h, mood) { // helt vanlige pigger, pusset hver morgen
  const n = Math.max(2, Math.round(w / 20)), q = w / n; for (let i = 0; i < n; i++) { poly(c, GULL, 3.6, i * q + 1.5, h - 4, i * q + q / 2, 1, i * q + q - 1.5, h - 4); line(c, 2.2, '#FFF1C6', i * q + q * 0.36, h - 8, i * q + q * 0.5, 8); } box(c, -2, h - 6, w + 4, 8, 3, ROSA, 3.4); if (w > 56) { box(c, w / 2 - 19, h - 13, 38, 17, 8, ROSA, 3.4); kind(c, w / 2, h - 6, 0.78, mood); }
}
function hoover(c, w, h, mood) { // støvsugeren. Snuten er til høyre
  const r = h * 0.26; c.beginPath(); c.moveTo(w * 0.5, h * 0.3); c.bezierCurveTo(w * 0.62, -h * 0.35, w * 0.92, -h * 0.1, w * 0.84, h * 0.72); ink(c, 11); c.beginPath(); c.moveTo(w * 0.5, h * 0.3); c.bezierCurveTo(w * 0.62, -h * 0.35, w * 0.92, -h * 0.1, w * 0.84, h * 0.72); ink(c, 5.6, '#A99BC6'); c.beginPath(); c.moveTo(w * 0.5, h * 0.3); c.bezierCurveTo(w * 0.62, -h * 0.35, w * 0.92, -h * 0.1, w * 0.84, h * 0.72); c.setLineDash([2, 5]); ink(c, 5.6, '#C9BEDF'); c.setLineDash([]);
  poly(c, GULL, 3.6, w * 0.72, h - 2, w * 0.78, h * 0.68, w * 0.9, h * 0.68, w, h - 2); box(c, 2, h * 0.1, w * 0.66, h * 0.76, [h * 0.42, h * 0.38, 9, 9], LILLA, 4); c.globalAlpha = 0.5; c.beginPath(); c.arc(w * 0.27, h * 0.52, h * 0.32, 3.4, 4.6); ink(c, 3.6, '#E4DAF6'); c.globalAlpha = 1; box(c, w * 0.26, h * 0.02, w * 0.18, 7, 3.5, GULL, 3); disc(c, w * 0.16, h - r * 0.7, r * 0.7, '#6E5C95', 3.4); disc(c, w * 0.54, h - r * 0.7, r * 0.7, '#6E5C95', 3.4); kind(c, w * 0.36, h * 0.45, h / 36, mood);
}
function bedBack(c, w, mood, lit, fixed) { // senga. (0, 0) er hjørnet på madrassen. Gavlene stikker opp bak dem som ligger der
  const H = 40; box(c, 1, -34, 18, 70, [9, 9, 3, 3], GULL, 4); box(c, w - 17, -18, 16, 54, [8, 8, 3, 3], GULL, 4); disc(c, w - 9, -21, 5.5, GULL, 3.4); heart(c, 10, -20, 4.6, ROSA, 2.4);
  box(c, 6, 1, w - 12, 24, 7, HVIT, 4); box(c, 14, -8, 40, 15, 7, HVIT, 3.6); c.beginPath(); c.moveTo(46, 0); c.lineTo(w - 12, 0); c.quadraticCurveTo(w - 7, 0, w - 7, 6); c.lineTo(w - 7, 27); for (let i = 5; i >= 0; i--) { const a = 46 + (w - 53) * i / 6, q = (w - 53) / 6; c.quadraticCurveTo(a + q / 2, 34, a, 27); } c.closePath(); fill(c, LILLA, 4);
  c.save(); c.clip(); c.fillStyle = '#CDBBEA'; for (const [x, y] of [[62, 11], [76, 22], [w - 40, 22], [w - 24, 11]]) { c.beginPath(); heartPath(c, x, y, 4); c.fill(); } c.restore(); box(c, 44, -1.5, 17, 31, 5, KREM, 3.4); kind(c, (46 + w) / 2 + 6, 14, 1.12, mood);
  box(c, 5, 26, w - 10, 6, 3, GULL, 3.4); if (fixed) for (const x of [15, w - 15]) poly(c, GULL, 3.4, x - 5, 32, x + 5, 32, x + 3, H, x - 3, H);
  line(c, 7, IN, 10, -36, 10, -43); line(c, 3, GULL, 10, -36, 10, -43); poly(c, lit ? '#FFE79A' : '#E8DDF2', 3.6, 3, -60, 17, -60, 24, -43, -4, -43); if (lit) { c.fillStyle = '#FFF7D6'; c.beginPath(); c.moveTo(6, -57); c.lineTo(10, -57); c.lineTo(8, -46); c.lineTo(1, -46); c.fill(); }
}
function duckHead(c, how, mood) { // hodet på badevakta i en rute på 150 x 130, midten i (68, 68). how: side (ser mot høyre), fram, bak
  const Y2 = '#FFD84D', cx = 68, cy = 68; disc(c, cx, cy, 52, Y2, 5, 49); c.globalAlpha = 0.6; c.beginPath(); c.ellipse(cx - 22, cy - 26, 14, 8, -0.6, 0, T); fill(c, '#FFF0A6'); c.globalAlpha = 1;
  // badehetta, hvit med rosa stripe
  c.save(); c.beginPath(); c.ellipse(cx, cy, 50, 47, 0, 0, T); c.clip(); c.fillStyle = HVIT; c.fillRect(0, 0, 150, cy - 16); c.fillStyle = ROSA; c.fillRect(0, cy - 27, 150, 9); c.restore(); line(c, 4, IN, cx - 49, cy - 17, cx + 49, cy - 17); disc(c, cx, cy, 52, 'rgba(0,0,0,0)', 5, 49); c.beginPath(); for (const x of [-26, 0, 26]) { c.moveTo(cx + x, cy - 34); c.quadraticCurveTo(cx + x * 0.7, cy - 45, cx + x * 0.45, cy - 47); } ink(c, 2.6, '#D9D2E6');
  if (how === 'bak') { c.beginPath(); for (const q of [-1, 0, 1]) { c.moveTo(cx + q * 13 - 5, cy + 26 - Math.abs(q) * 7); c.lineTo(cx + q * 13, cy + 34 - Math.abs(q) * 7); c.lineTo(cx + q * 13 + 5, cy + 26 - Math.abs(q) * 7); } ink(c, 3.6, '#D9A92C'); return; }
  const side = how === 'side', E = side ? [[cx + 24, 9]] : [[cx - 21, 9], [cx + 21, 9]];
  for (const [x, r] of E) { if (mood === 'kos' || mood === 'sov') { c.beginPath(); c.moveTo(x - 9, cy - 1); c.quadraticCurveTo(x, cy + (mood === 'sov' ? 8 : -11), x + 9, cy - 1); ink(c, 5); } else { disc(c, x, cy - 1, r, IN, 0, r * 1.25); disc(c, x + 3, cy - 5, 3.2, '#fff'); disc(c, x - 3, cy + 3, 1.7, '#fff'); } if (mood === 'lei') line(c, 4.6, IN, x - 10, cy - 12, x + 9, cy - 15); if (mood === 'streng') line(c, 5, IN, x - 10, cy - 15, x + 10, cy - 11); }
  disc(c, side ? cx + 4 : cx - 36, cy + 16, 9, KINN, 0, 6.5); if (!side) disc(c, cx + 36, cy + 16, 9, KINN, 0, 6.5);
  if (!side) { c.beginPath(); c.moveTo(cx - 20, cy + 14); c.quadraticCurveTo(cx, cy + 2, cx + 20, cy + 14); c.quadraticCurveTo(cx + 24, cy + 20, cx, cy + 24); c.quadraticCurveTo(cx - 24, cy + 20, cx - 20, cy + 14); fill(c, '#FF9D3C', 4.4); c.beginPath(); c.moveTo(cx - 19, cy + 17); c.quadraticCurveTo(cx, cy + 14, cx + 19, cy + 17); ink(c, 3); }
}
function duckBill(c, open) { // nebbet fra sida, 62 x 34. (0, 17) er der det sitter fast
  c.beginPath(); c.moveTo(0, 19); c.quadraticCurveTo(24, 20 + open, 50, 21 + open); c.quadraticCurveTo(48, 32 + open * 0.6, 24, 31 + open * 0.4); c.quadraticCurveTo(4, 30, 0, 19); fill(c, '#F08A2C', 4.2);
  c.beginPath(); c.moveTo(0, 4); c.quadraticCurveTo(20, 7, 40, 11); c.quadraticCurveTo(60, 11, 61, 17); c.quadraticCurveTo(60, 23, 44, 22); c.lineTo(0, 22); c.closePath(); fill(c, '#FFA645', 4.4); line(c, 3, '#FFD08E', 8, 10, 34, 14); disc(c, 26, 14, 2, IN, 0, 1.3);
}
function duckBody(c) { // kroppen, 170 x 130, ser mot høyre. Fløyta henger i snora
  c.beginPath(); c.moveTo(12, 40); c.quadraticCurveTo(26, 52, 52, 40); c.quadraticCurveTo(96, 22, 138, 46); c.quadraticCurveTo(164, 70, 148, 100); c.quadraticCurveTo(132, 126, 84, 126); c.quadraticCurveTo(26, 126, 14, 88); c.quadraticCurveTo(2, 62, 12, 40); fill(c, '#FFD84D', 5); c.beginPath(); c.moveTo(42, 74); c.quadraticCurveTo(70, 56, 100, 74); c.quadraticCurveTo(96, 104, 64, 104); c.quadraticCurveTo(40, 98, 42, 74); fill(c, '#FFC93A', 4.2); c.beginPath(); c.moveTo(56, 92); c.quadraticCurveTo(70, 98, 84, 92); ink(c, 3.4); c.globalAlpha = 0.6; c.beginPath(); c.ellipse(126, 60, 10, 6, 0.6, 0, T); fill(c, '#FFF0A6'); c.globalAlpha = 1;
}
const whistle = c => { box(c, 2, 3, 22, 11, 5, GULL, 3.2); box(c, 20, 4, 9, 6, 2, GULL, 3); disc(c, 10, 8.5, 2.6, IN); };

// Det som bare er til å se på. (c, w, h, o) => tegner i 0..w, 0..h. Oppslagsnavnet er skin (rader) eller kind (decor)
export const PYNT = {
  teppe(c, w, h) { box(c, 0, 0, w, h, 5, ROSA, 4); c.fillStyle = '#FBDDE4'; for (let x = 14; x < w - 12; x += 26) { c.beginPath(); heartPath(c, x + 5, h * 0.5, Math.min(4.6, h * 0.3)); c.fill(); } for (const x of [-5, w - 1]) for (let y = 3; y < h; y += 5) line(c, 2.4, IN, x, y, x + 6, y); },
  humpeteppe(c, w, h) { // teppet de la over piggene. Det er fire kuler under det, og ingen vet hvem av dem som stikker
    const n = Math.max(3, Math.round(w / 74)), y = q => h - 3 - (h - 9) * Math.sin(clamp(q * 6) * Math.PI / 2) * Math.sin(clamp((1 - q) * 6) * Math.PI / 2) * (0.62 + 0.38 * Math.cos((q * n - 0.5) * T)); c.beginPath(); c.moveTo(-6, h); for (let i = 0; i <= 60; i++) c.lineTo(i / 60 * w, y(i / 60)); c.lineTo(w + 6, h); c.closePath(); fill(c, '#EE8FA6', 4.4); c.save(); c.clip(); c.strokeStyle = '#FBDDE4'; c.lineWidth = 7; for (let i = 1; i < 2 * n; i++) { c.beginPath(); c.moveTo(i * w / (2 * n), -4); c.lineTo(i * w / (2 * n), h); c.stroke(); } c.restore();
    c.beginPath(); for (let i = 0; i <= 60; i++) c[i ? 'lineTo' : 'moveTo'](i / 60 * w, y(i / 60) + 5); ink(c, 2.4, '#fff'); for (const x of [-7, w + 7]) for (let k = 0; k < 3; k++) line(c, 2.4, IN, x < 0 ? -4 : w + 4, h - 2 - k * 3, x, h - 1 - k * 3); },
  bro(c, w, h) { c.beginPath(); c.moveTo(0, h); c.quadraticCurveTo(w / 2, -h * 0.5, w, h); c.lineTo(w, h + 9); c.quadraticCurveTo(w / 2, 9 - h * 0.5, 0, h + 9); c.closePath(); fill(c, '#E9707F', 4); for (const d of [0, 1]) { const y = q => mix(mix(h, -h * 0.5, q), mix(-h * 0.5, h, q), q) - 30; c.beginPath(); for (let q = 0; q <= 1.001; q += 0.1) c[q ? 'lineTo' : 'moveTo'](q * w, y(q) + d * 0); if (d) { ink(c, 3.6, GULL); break; } ink(c, 8); for (let q = 0; q <= 1.001; q += 1 / Math.max(2, Math.round(w / 50))) line(c, 7, IN, q * w, y(q), q * w, y(q) + 28), line(c, 3, GULL, q * w, y(q), q * w, y(q) + 28); } },
  gelender(c, w, h) { const y = Math.min(6, h / 2); line(c, 11, IN, 5, y, w - 5, y); line(c, 6, GULL, 5, y, w - 5, y); line(c, 2, '#FFF1C6', 8, y - 1.6, w - 8, y - 1.6); disc(c, 5, y, 5.5, GULL, 3.4); disc(c, w - 5, y, 5.5, GULL, 3.4); },
  skammel(c, w, h) { for (const x of [8, w - 8]) poly(c, GULL, 3.4, x - 4, 12, x + 4, 12, x + 2.5, h, x - 2.5, h); box(c, 0, 0, w, Math.min(18, h - 4), 8, ROSA, 4); if (w > 30) kind(c, w / 2, Math.min(18, h - 4) / 2 - 1, 0.72); },
  lenestol(c, w, h, o) { box(c, w * 0.1, 0, w * 0.8, h - 8, [w * 0.3, w * 0.3, 6, 6], '#E793A8', 4); box(c, w * 0.18, h * 0.5, w * 0.64, h * 0.3, 8, HVIT, 3.6); for (const x of [0, w * 0.74]) box(c, x, h * 0.36, w * 0.26, h * 0.52, w * 0.13, ROSA, 4); for (const x of [w * 0.16, w * 0.84]) box(c, x - 4, h - 9, 8, 9, 2, GULL, 3); kind(c, w / 2, h * 0.27, Math.min(1.3, w / 52), o.mood || 'kos'); },
  sofa(c, w, h) { const a = Math.min(26, w * 0.2); box(c, a * 0.4, 0, w - a * 0.8, h - 8, [20, 20, 6, 6], '#A78FD6', 4); const n = Math.max(1, Math.round(w / 60)); for (let i = 0; i < n; i++) box(c, a * 0.8 + (w - a * 1.6) * i / n, h * 0.46, (w - a * 1.6) / n, h * 0.34, 8, '#CBB9EC', 3.6); for (const x of [0, w - a]) box(c, x, h * 0.3, a, h * 0.6, a / 2, LILLA, 4); for (const x of [a * 0.6, w - a * 0.6]) box(c, x - 4, h - 9, 8, 9, 2, GULL, 3); kind(c, w / 2, h * 0.25, 1.05, 'kos'); },
  benk(c, w, h) { for (const x of [14, w - 14]) poly(c, GULL, 3.6, x - 6, 14, x + 6, 14, x + 4, h, x - 4, h); box(c, 0, 0, w, Math.min(20, h - 6), 9, ROSA, 4); for (let x = 20; x < w - 10; x += 26) disc(c, x, Math.min(20, h - 6) / 2, 2, '#D98499'); },
  pute(c, w, h, o) { c.beginPath(); c.moveTo(3, 3); c.quadraticCurveTo(w / 2, 8, w - 3, 3); c.quadraticCurveTo(w - 8, h / 2, w - 3, h - 3); c.quadraticCurveTo(w / 2, h - 8, 3, h - 3); c.quadraticCurveTo(8, h / 2, 3, 3); c.closePath(); fill(c, o.farge || HVIT, 4); kind(c, w / 2, h / 2, Math.min(w / 44, h / 30, 1.4), 'sov'); },
  flaske(c, w, h, o) { const f = o.farge || ['#F7B7C6', '#A9DDC5', '#C9B6EE', '#FFDD8F'][o.n % 4]; box(c, w * 0.34, 0, w * 0.32, h * 0.22, 3, HVIT, 3.6); box(c, w * 0.2, h * 0.15, w * 0.6, h * 0.12, 3, GULL, 3.4); box(c, 2, h * 0.24, w - 4, h * 0.76, [w * 0.34, w * 0.34, 7, 7], f, 4); box(c, w * 0.16, h * 0.48, w * 0.68, h * 0.36, 6, HVIT, 2.6); kind(c, w / 2, h * 0.64, Math.min(w / 46, h / 44), 'sov'); },
  hylle(c, w, h) { for (const x of [18, w - 18]) { c.beginPath(); c.moveTo(x - 6, h); c.quadraticCurveTo(x, h + 16, x + 8, h + 18); ink(c, 7); c.beginPath(); c.moveTo(x - 6, h); c.quadraticCurveTo(x, h + 16, x + 8, h + 18); ink(c, 3, GULL); } box(c, 0, 0, w, h, 5, '#EBCB9E', 4); line(c, 2.4, '#CFA670', 12, h * 0.6, w - 12, h * 0.6); },
  disk(c, w, h) { box(c, 6, 8, w - 12, h - 8, 4, '#EFD3AC', 4); for (let x = 20; x < w - 40; x += 62) box(c, x, 20, 48, Math.max(8, h - 32), 5, '#F9E6C9', 2.6); box(c, 0, 0, w, 11, 5, GULL, 4); },
  kile(c, w, h, o) { poly(c, o.farge || '#EBCB9E', 4, 2, h, w * 0.5, 2, w - 2, h); kind(c, w / 2, h * 0.68, Math.min(0.85, w / 44)); },
  parasoll(c, w, h) { const m = w / 2, b = Math.min(h * 0.32, 54); rod(c, '#EBCB9E', 5, m, 8, m, h); const n = 6; for (let i = 0; i < n; i++) { const a = (i / n - 0.5) * w, e = ((i + 1) / n - 0.5) * w; c.beginPath(); c.moveTo(m, 4); c.quadraticCurveTo(m + a * 0.94, 6, m + a, b); c.quadraticCurveTo(m + (a + e) / 2, b - 8, m + e, b); c.quadraticCurveTo(m + e * 0.94, 6, m, 4); fill(c, i % 2 ? HVIT : ROSA, 3.6); } disc(c, m, 4, 5, GULL, 3.4); },
  stol(c, w, h) { // badevaktas høye stol
    for (const d of [0, 1]) { const f = d ? HVIT : IN, l = d ? 7 : 14; line(c, l, f, w * 0.24, 8, w * 0.06, h - 4); line(c, l, f, w * 0.76, 8, w * 0.94, h - 4); for (let i = 1; i < 4; i++) { const q = i / 4; line(c, l - 1.4, f, mix(w * 0.24, w * 0.06, q), 8 + (h - 12) * q, mix(w * 0.76, w * 0.94, q), 8 + (h - 12) * q); } } box(c, w * 0.1, 0, w * 0.8, 13, 6, ROSA, 4); },
  bord(c, w, h) { box(c, w / 2 - 4, 8, 8, h - 12, 2, GULL, 3.4); box(c, w * 0.24, h - 7, w * 0.52, 7, 3.5, GULL, 3.4); box(c, 0, 0, w, 10, 5, '#EBCB9E', 4); },
  speil(c, w, h) { c.beginPath(); c.ellipse(w / 2, h / 2, w / 2 - 2, h / 2 - 2, 0, 0, T); fill(c, GULL, 4); c.beginPath(); c.ellipse(w / 2, h / 2, w / 2 - 9, h / 2 - 9, 0, 0, T); fill(c, '#CFE6F5', 3.4); kind(c, w / 2, h / 2, w / 46); },
  forheng(c, w, h) { const n = Math.max(2, Math.round(w / 15)); for (let i = 0; i < n; i++) { const a = w * i / n; c.beginPath(); c.moveTo(a, 4); c.lineTo(a + w / n, 4); c.lineTo(a + w / n - 1, h - 5); c.quadraticCurveTo(a + w / n / 2, h + 3, a + 1, h - 5); c.closePath(); fill(c, i % 2 ? '#C9B3EA' : '#B79CE0', 3); } box(c, -5, -3, w + 10, 9, 4.5, GULL, 3.6); },
  nebbet(c, w, h, o) { box(c, 0, h * 0.42, w, h * 0.56, [3, 3, h * 0.28, h * 0.28], '#F08A24', 4); box(c, 0, 0, w, h * 0.6, h * 0.28, '#FFA63D', 4); c.fillStyle = '#FFD08A'; c.fillRect(10, 3.4, w - 20, 2.6); },
  fonn(c, w, h) { c.beginPath(); c.moveTo(-11, h + 3); c.quadraticCurveTo(-7, h * 0.7, 3, h * 0.6); c.quadraticCurveTo(2, h * 0.22, w * 0.34, h * 0.13); c.quadraticCurveTo(w * 0.6, -6, w * 0.76, h * 0.16); c.quadraticCurveTo(w + 4, h * 0.3, w - 1, h * 0.62); c.quadraticCurveTo(w + 9, h * 0.74, w + 11, h + 3); c.closePath(); fill(c, '#FBFCFF', 4.4); c.save(); c.clip(); c.fillStyle = '#D5E0F8'; c.beginPath(); c.moveTo(w * 0.72, 0); c.quadraticCurveTo(w * 0.94, h * 0.5, w * 0.66, h + 4); c.lineTo(w + 14, h + 4); c.lineTo(w + 14, 0); c.fill(); for (let i = 0; i < 7; i++) disc(c, hash(i + 2) * w, h * (0.2 + hash(i + 11) * 0.7), 1.7, '#A9BCE8'); c.restore(); kind(c, w * 0.44, h * 0.48, 1.15, 'sov'); },
  sluk(c, w, h) { box(c, 0, h - 7, w, 9, 3, '#C9D3E0', 3.4); for (let x = 8; x < w - 4; x += 9) line(c, 2.6, IN, x, h - 4.5, x, h - 0.5); },
};
// Badeskiltet: en som løper med rød strek over, eller med grønn hake når det er tillatt. En som leker, i en ring, over plaskebassengene
function runner(c, x, y, s) { c.save(); c.translate(x, y); c.scale(s, s); disc(c, 7, -25, 7, IN); line(c, 8, IN, 3, -14, -4, 4); line(c, 5.4, IN, 3, -12, 14, -6, 20, -13); line(c, 5.4, IN, 1, -12, -10, -13, -14, -4); line(c, 6.4, IN, -4, 5, 8, 10, 6, 24); line(c, 6.4, IN, -4, 5, -9, 16, -21, 16); c.restore(); }
function noRunSign(c, r, ok) { disc(c, r, r, r - 2, HVIT, 4.4); disc(c, r, r, r * 0.86, ok ? GN : RD); disc(c, r, r, r * 0.7, HVIT); runner(c, r - r * 0.02, r * 1.02, r / 44); if (ok) { disc(c, r * 1.6, r * 1.6, r * 0.34, GN, 4); line(c, r * 0.1, '#fff', r * 1.45, r * 1.61, r * 1.57, r * 1.73, r * 1.76, r * 1.48); } else line(c, r * 0.15, RD, r * 0.42, r * 0.42, r * 1.58, r * 1.58); }
const playSign = (c, r) => { disc(c, r, r, r - 2, '#58B7DC', 3.8); disc(c, r, r - r * 0.34, r * 0.2, '#fff'); line(c, r * 0.17, '#fff', r, r - r * 0.05, r, r * 1.2); line(c, r * 0.14, '#fff', r * 0.55, r * 0.55, r, r * 0.98, r * 1.45, r * 0.55); c.beginPath(); for (let i = 0; i < 3; i++) { const x = r * (0.44 + i * 0.37); c.moveTo(x, r * 1.42); c.quadraticCurveTo(x + r * 0.18, r * 1.24, x + r * 0.37, r * 1.42); } ink(c, r * 0.13, '#fff'); };

// ---------------------------------------------------------------- tegneren

// api: det render.js låner bort
export function createHotel({ ctx, badge, tag, emit, cssColor, symbols, cam, size, marks, nick }) {
  const hall = createHall();
  let W = 1, H = 1, dpr = 1, z = 1, sc = 1, t = 0, dt = 0, v = null, meId = null, still = false, theme = 0, F = FLOORS[0], sim = 0, mine = null; // mine: figuren din, tegnet en gang til foran gardinene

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
  const halo = () => pic('skinn', 64, 64, c => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,240,180,.95)'); g.addColorStop(0.4, 'rgba(255,226,140,.45)'); g.addColorStop(1, 'rgba(255,220,130,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); }, 0, 1);
  const shine = (x, y, r, a = 0.5) => see(a, () => ctx.drawImage(halo().cv, x - r, y - r, 2 * r, 2 * r));
  const sway = (i, a = 0.05, sp = 1.6) => still ? 0 : Math.sin(t * sp + i * 0.7) * a;
  const snack = (c, char, x, y, r, more) => drawChar(c, char, x - r * 0.9, y - r, r * 1.8, r * 2, { t: 1, face: 0, hat: false, ...more });
  // Rundt bilde av en snack. how: 'nei' (rister på hodet, for feller), 'venn', 'meg'
  const mug = (char, r, how = 'venn') => pic(`krus${char}r${r}${how}`, r * 2, r * 2, c => { disc(c, r, r, r - 1.5, how === 'meg' ? YE : how === 'nei' ? '#FFD9DE' : HVIT, 3); snack(c, char, r, r + 0.5, r * 0.64, how === 'nei' ? { mien: MIENER.redd } : undefined); }, 4);

  // ---------- hanskene. Aldri mer enn fire på skjermen, og de tegnes til slutt ----------
  const hands = [];
  function glove(x, y, pose = 'apen', { rot = 0, flip = 1, s = 1, a = 1 } = {}) { if (hands.length < 4 && a > 0.02 && x > cam.x - W / 2 / z - 60 && x < cam.x + W / 2 / z + 60) hands.push([x, y, pose, rot, flip, s, a]); }
  function drawHands() { for (const [x, y, pose, rot, flip, s, a] of hands) see(a, () => at(x, y, () => put(pic('hanske' + pose, 64, 78, c => hanske(c, 32, 42, 0.62, { pose }), 2), -32, -39), rot, flip * s, s)); hands.length = 0; }

  // ---------- brettet slik det er tegnet: det som ikke er i øyeblikksbildet ----------
  let plan = null;
  function readLevel() {
    const n = v.players.length; if (plan && plan.level === v.level && plan.mock === v.mock && plan.n === n) return;
    const L = v.mock || LEVELS[v.level] || {}, d = v.mock || (L.build ? L.build(Math.max(1, n)) : {}), fresh = !plan || plan.level !== v.level || plan.mock !== v.mock, objs = d.objects || [];
    plan = { level: v.level, mock: v.mock, n, defs: new Map(objs.map(o => [o.id, o])), objs, decor: d.decor || [], demos: L.demos || [] }; plan.out = plan.decor.filter(o => o.kind === 'ute').reduce((a, o) => Math.min(a, o.x), 1e9);
    if (fresh) { was.clear(); falls.length = 0; calls.clear(); roofs.clear(); seen.clear(); flush.clear(); ground.key = ''; door.at = -99; door.was = true; }
  }
  const def = o => plan.defs.get(o.id) || o, there = o => !o.off;
  // was: når skiftet hver ting tilstand sist?
  const was = new Map();
  function since(o, key = 'st') { const id = key + o.id; let q = was.get(id); if (!q) was.set(id, q = { v: o[key], at: t - 9, from: o[key] }); else if (q.v !== o[key]) { q.from = q.v; q.v = o[key]; q.at = t; } return q; }
  const slide = new Map(); // verdier som glir mykt mot målet
  function glide(key, to, sp = 10) { const a = slide.get(key), n = a === undefined ? to : a + (to - a) * (1 - Math.exp(-dt * sp)); slide.set(key, n); return n; }
  const calls = new Map(), call = (type, x, far = 500) => { const c = calls.get(type); return c && Math.abs(c.x - x) < far ? t - c.t : 99; }; // hvor lenge siden hendelsen
  // Hvordan har tingen det? Dør noen, blir hele rommet lei seg et øyeblikk
  const mood = (o, st = o.st) => { const u = call('stay', o.x + o.w / 2, 620); return u > 0.12 && u < 1.6 ? 'lei' : st === 1 ? 'ivrig' : st === 2 ? 'oi' : st === 3 ? 'kos' : 'glad'; };
  const roofs = new Map(); // hvor høyt opp er taket over tingen? Da vet vi hvor snora er festet
  function roof(o, x, y) { let r = roofs.get(o.id); if (r === undefined) { r = -400; for (const s of v.solids) if (s.kind !== 'choco' && s.kind !== 'thin' && s.x <= x && s.x + s.w >= x && s.y + s.h <= y + 6) r = Math.max(r, s.y + s.h); roofs.set(o.id, r); } return r; }

  // ---------------------------------------------------------------- gulv og vegger: løper med messingkant oppå, tapet under
  const ground = { key: '', part: 480 };
  const wet = s => s.kind === 'choco';
  // Ligger fella i flukt med et vanlig gulv, er den en bit av gulvet. Ellers er den en hylle som alle de andre hyllene
  const flush = new Map(), beside = o => v.solids.find(s => s.y === o.y && !wet(s) && s.kind !== 'thin' && (Math.abs(s.x + s.w - o.x) < 2 || Math.abs(s.x - o.x - o.w) < 2));
  const based = o => v.solids.some(s => s.x === o.x && s.y === o.y && s.w === o.w && !wet(s)); // et vanlig gulv ligger akkurat der, og er alt tegnet likt for alle
  const inFloor = o => o.type === 'trap' && (o.kind === 'hole' || ((o.kind === 'foam' || o.kind === 'tile') && (flush.has(o.id) ? flush.get(o.id) : (flush.set(o.id, !!beside(o)), flush.get(o.id)))));
  function readGround() {
    let sum = 0; for (const s of v.solids) sum += s.x * 3 + s.y * 5 + s.w * 7 + s.h * 11; const traps = v.objects.filter(inFloor).length, bases = v.objects.filter(o => o.type === 'belt' && !o.off && o.h >= 30);
    const key = [v.level, v.solids.length, v.width, v.height, sum, plan.n, traps, bases.length].join('|'); if (key === ground.key) return; ground.key = key; roofs.clear();
    const over = plan.decor.filter(o => o.over), same = s => over.some(o => o.x <= s.x && o.y <= s.y && o.x + o.w >= s.x + s.w && o.y + o.h >= s.y + s.h);
    // Hullene på brett 18 er gulv for alle andre, så de er med her og er helt like. Den som får se hullet, får det tegnet oppå
    const all = v.solids.filter(s => !wet(s) && !same(s)); for (const o of v.objects) if (inFloor(o) && !based(o)) { const by = beside(o); all.push({ x: o.x, y: o.y, w: o.w, h: by ? by.h : v.height - o.y, kind: 'ground' }); } // like dypt som gulvet ved siden av
    for (const o of bases) all.push({ x: o.x, y: o.y, w: o.w, h: o.h, kind: 'ground' }); // båndene ligger oppå vanlig gulv
    const ext = all.map(s => { const l = s.x <= 0 ? 1500 : 0, r = s.x + s.w >= v.width ? 1500 : 0, b = s.y + s.h >= v.height - 1 ? 700 : 0, a = s.y <= 0 ? 700 : 0; return { x: s.x - l, y: s.y - a, w: s.w + l + r, h: s.h + b + a, src: s }; });
    const touches = (x, y, me) => ext.some(o => o !== me && x >= o.x && x <= o.x + o.w && y >= o.y && y <= o.y + o.h);
    const g = { outline: new Path2D(), body: new Path2D(), wood: new Path2D(), snow: new Path2D(), cap: new Path2D(), parts: new Map(), rails: [], lakes: [], tops: [] };
    const part = x => { const i = Math.floor(x / ground.part); let q = g.parts.get(i); if (!q) g.parts.set(i, q = { stripe: new Path2D(), dot: new Path2D(), panel: new Path2D(), edge: new Path2D(), carpet: new Path2D(), pile: new Path2D() }); return q; }; // delt opp, så bare det synlige tegnes
    for (const e of ext) {
      const thin = e.src.kind === 'thin', brick = e.src.kind === 'brick', out = e.src.kind === 'sno' || (!thin && !brick && e.src.x >= plan.out - 1);
      if (thin) { g.rails.push(e); continue; }
      const R = Math.min(8, e.w / 2, e.h / 2), q = 2, rad = [touches(e.x - q, e.y + q, e) || touches(e.x + q, e.y - q, e), touches(e.x + e.w + q, e.y + q, e) || touches(e.x + e.w - q, e.y - q, e), touches(e.x + e.w + q, e.y + e.h - q, e) || touches(e.x + e.w - q, e.y + e.h + q, e), touches(e.x - q, e.y + e.h - q, e) || touches(e.x + q, e.y + e.h + q, e)].map(b => b ? 0 : R);
      g.outline.roundRect(e.x, e.y, e.w, e.h, rad); (out ? g.snow : brick ? g.wood : g.body).roundRect(e.x, e.y, e.w, e.h, rad);
      const x0 = Math.max(e.x, -600), x1 = Math.min(e.x + e.w, v.width + 600), y0 = Math.max(e.y, -700), y1 = Math.min(e.y + e.h, v.height + 200);
      const top = touches(e.x + e.w / 2, e.y - 2, e) ? 0 : 13;
      if (brick) { // brystning i kvadrater, som følger rutenettet
        for (let x = Math.floor(x0 / 80) * 80; x < x1; x += 80) for (let y = Math.floor(y0 / 80) * 80; y < y1; y += 80) { const a = Math.max(x + 8, x0 + 8), b = Math.min(x + 72, x1 - 8), c = Math.max(y + 8, y0 + 12), d = Math.min(y + 72, y1 - 8); if (b - a > 10 && d - c > 8) part(a).panel.roundRect(a, c, b - a, d - c, 4); }
      } else if (!out) for (let x = Math.floor(x0 / 48) * 48; x < x1; x += 48) { const a = Math.max(x, x0), b = Math.min(x + 24, x1); if (b - a > 1) part(a).stripe.rect(a, y0 + top, b - a, y1 - y0 - top); for (let y = y0 + 44 + (x / 48 % 2 ? 26 : 0); y < y1 - 14; y += 52) if (x + 12 > x0 + 8 && x + 12 < x1 - 8) heartPath(part(x).dot, x + 12, y, 4); }
      // løper på alt det går an å stå på
      let open = [[e.x, e.x + e.w]]; for (const o of ext) if (o !== e && o.src.kind !== 'thin' && o.y < e.y && o.y + o.h >= e.y - 1) open = open.flatMap(([a, b]) => o.x >= b || o.x + o.w <= a ? [[a, b]] : [[a, o.x], [o.x + o.w, b]].filter(m => m[1] - m[0] > 3));
      if (e.src.y > 0) for (let [a, b] of open) {
        a = Math.max(a, -620); b = Math.min(b, v.width + 620); const l = !touches(a - 3, e.y + 3, e), r = !touches(b + 3, e.y + 3, e); g.tops.push([a, b, e.y]);
        if (out) { const y = e.y, n = Math.max(1, Math.round((b - a) / 34)), w = (b - a) / n; g.cap.moveTo(a - (l ? 3 : 0), y + 9); g.cap.quadraticCurveTo(a - (l ? 4 : 0), y - 5, a + 8, y - 4); g.cap.lineTo(b - 8, y - 4); g.cap.quadraticCurveTo(b + (r ? 4 : 0), y - 5, b + (r ? 3 : 0), y + 9); for (let i = n; i > 0; i--) g.cap.quadraticCurveTo(a + (i - 0.5) * w, y + 14 + hash(i + a) * 12, a + (i - 1) * w - (i === 1 && l ? 3 : 0), y + 9); g.cap.closePath(); continue; }
        for (let x = a; x < b - 0.5;) { const n = Math.min(b, (Math.floor(x / ground.part) + 1) * ground.part), P = part(x + 0.1), L = l && x === a, E = r && n === b, w = n - x; // en bit om gangen
          P.edge.roundRect(x - (L ? 2 : 0), e.y + 8, w + (L ? 2 : 0) + (E ? 2 : 0.6), 6, [0, 0, E ? 4 : 0, L ? 4 : 0]); P.carpet.roundRect(x - (L ? 2 : 0), e.y - 2.5, w + (L ? 2 : 0) + (E ? 2 : 0.6), 11.5, [L ? 6 : 0, E ? 6 : 0, 0, 0]); for (let m = Math.ceil((x + 5) / 16) * 16; m < n - 5; m += 16) P.pile.rect(m - 3, e.y + 2.2, 6, 2.4); x = n; }
      }
    }
    // Badevann i alle hull i bunnen, i tillegg til badene brettet selv oppgir. På brett 18 er det vaskesjakta, med dyner og puter i
    const given = v.solids.filter(wet); for (const s of given) g.lakes.push({ x: s.x, y: s.y, w: s.w, h: Math.max(s.h, v.height + 700 - s.y) });
    let gaps = [[-600, v.width + 600]]; for (const o of ext.filter(e => e.y + e.h > v.height).concat(given)) gaps = gaps.flatMap(([a, b]) => o.x >= b || o.x + o.w <= a ? [[a, b]] : [[a, o.x], [o.x + o.w, b]].filter(m => m[1] - m[0] > 6));
    for (const [a, b] of gaps) g.lakes.push({ x: a, y: v.height - 34, w: b - a, h: 720, chute: theme === 2 });
    ground.g = g;
  }
  function drawGround(x0, x1) {
    const g = ground.g, P = []; for (let i = Math.floor(x0 / ground.part) - 1; i <= x1 / ground.part; i++) if (g.parts.has(i)) P.push(g.parts.get(i));
    ctx.lineJoin = 'round'; ctx.lineCap = 'butt'; ctx.strokeStyle = IN; ctx.lineWidth = 7; ctx.stroke(g.outline); ctx.fillStyle = F.body; ctx.fill(g.body); ctx.fillStyle = F.stripe; for (const p of P) ctx.fill(p.stripe); ctx.fillStyle = F.dot; for (const p of P) ctx.fill(p.dot);
    ctx.fillStyle = F.wood; ctx.fill(g.wood); ctx.strokeStyle = F.wood2; ctx.lineWidth = 3; for (const p of P) ctx.stroke(p.panel);
    if (plan.out < x1 + 200 || v.solids.some(s => s.kind === 'sno')) { ctx.fillStyle = '#C6D3F0'; ctx.fill(g.snow); ctx.strokeStyle = IN; ctx.lineWidth = 6; ctx.stroke(g.cap); ctx.fillStyle = '#FBFCFF'; ctx.fill(g.cap); }
    ctx.strokeStyle = IN; ctx.lineWidth = 6; for (const p of P) ctx.stroke(p.carpet), ctx.stroke(p.edge); ctx.fillStyle = GULL; for (const p of P) ctx.fill(p.edge); ctx.fillStyle = F.carpet; for (const p of P) ctx.fill(p.carpet); ctx.fillStyle = F.carpet2; for (const p of P) ctx.fill(p.pile);
    for (const e of g.rails) if (e.x < x1 + 20 && e.x + e.w > x0 - 20) rail(e.x, e.y, e.w, e.h);
  }
  function rail(x, y, w, h) { // messingstang med en smal løper på
    if (w > 900) { const a = Math.max(x, cam.x - 1200), b = Math.min(x + w, cam.x + 1200); if (b <= a) return; x = a; w = b - a; }
    put(pic(`stang${w}x${h}t${theme}`, w, Math.max(14, h), c => { const m = Math.max(14, Math.min(h, 22)); box(c, 3, 3, w - 6, m - 3, (m - 3) / 2, GULL, 4); c.fillStyle = '#FFF1C6'; c.fillRect(12, m - 6, w - 24, 2.2); for (const X of [3, w - 3]) disc(c, X, m / 2 + 1.5, m / 2 - 1, GULL, 3.6); box(c, 9, -2, w - 18, 7.5, [4, 4, 1, 1], F.carpet, 3.6); }, 6), x, y);
  }

  // ---------- vannet ----------
  function drawWater(x0, x1) {
    const holes = v.objects.filter(inFloor);
    for (const l of ground.g.lakes) {
      if (holes.some(o => l.x >= o.x - 2 && l.x + l.w <= o.x + o.w + 2 && (o.st === 3 || ['skjult', 'fjaer'].includes(look(o, me))))) continue; // vannet under et hull du ikke ser, ville ha røpet det
      const a = Math.max(l.x, x0 - 40), b = Math.min(l.x + l.w, x1 + 40); if (b <= a) continue; ctx.save(); ctx.beginPath(); ctx.rect(a, l.y - 40, b - a, l.h + 40); ctx.clip();
      if (l.chute) { // vaskesjakta: mykt der nede, og lukter godt
        ctx.fillStyle = '#6B629E'; ctx.fillRect(a, l.y + 8, b - a, l.h); const s = pic('vask', 200, 70, c => { for (const [x, y, w, h, f, q] of [[-8, 26, 62, 42, '#E9E4F6', 0], [46, 18, 60, 44, ROSA, 1], [98, 26, 58, 40, '#FFF6E3', 0], [148, 16, 60, 46, '#BFD9F2', 1], [20, 40, 70, 40, HVIT, 1], [84, 42, 66, 40, '#CDBBEA', 0], [140, 42, 68, 40, HVIT, 0]]) { box(c, x, y, w, h, 15, f, 3.6); if (q) kind(c, x + w / 2, y + 16, 0.95, 'sov'); } }, 4);
        for (let x = Math.floor(a / 196) * 196; x < b; x += 196) put(s, x, l.y - 14); ctx.restore(); continue;
      }
      const wave = (dy, amp, sp, ph) => { ctx.beginPath(); ctx.moveTo(a - 4, l.y + l.h); for (let x = Math.floor(a / 20) * 20; x <= b + 20; x += 20) ctx.lineTo(x, l.y + dy + Math.sin(x * 0.045 + (still ? 0 : t * sp) + ph) * amp); ctx.lineTo(b + 24, l.y + l.h); ctx.closePath(); };
      ctx.globalAlpha = 0.88; wave(1, 2.4, 1.6, 2); ctx.fillStyle = VANN; ctx.fill(); ctx.globalAlpha = 1; ink(ctx, 3.4); ctx.globalAlpha = 0.55; wave(16, 3, 1.1, 0); ctx.fillStyle = VANN2; ctx.fill(); ctx.globalAlpha = 0.6; ctx.fillStyle = '#fff'; ctx.beginPath();
      for (let x = Math.ceil(a / 80) * 80; x < b; x += 80) { const q = hash(x), y = l.y + 26 + q * 24 - (still ? 0 : (t * 12 + q * 40) % 18); ctx.moveTo(x + 4, y); ctx.arc(x, y, 2.5 + q * 2, 0, T); } ctx.fill(); ctx.globalAlpha = 1;
      const foam = pic('skum', 96, 30, c => { const B = [[10, 19, 9], [26, 13, 12], [45, 17, 10], [62, 11, 11], [80, 18, 10]]; for (const [x, y, r] of B) { c.beginPath(); c.arc(x, y, r, 0, T); ink(c, 6); } for (const [x, y, r] of B) disc(c, x, y, r, '#fff'); c.globalAlpha = 0.7; for (const [x, y, r] of B) { c.beginPath(); c.arc(x, y, r - 4, 3.5, 4.7); ink(c, 2, '#C4E6F2'); } }, 5);
      for (let x = Math.ceil((l.x + 50) / 170) * 170 - 40; x < Math.min(b, l.x + l.w - 80); x += 170) if (x > a - 100 && hash(x + 1) > 0.25) put(foam, x + hash(x) * 40, l.y - 15 + sway(x, 2.2));
      for (let x = Math.ceil((l.x + 60) / 340) * 340; x < Math.min(b, l.x + l.w - 60); x += 340) if (x > a - 40) at(x + hash(x + 3) * 60, l.y + 2 + sway(x, 2.6), () => put(pic('bade', 40, 34, c => { c.beginPath(); c.moveTo(3, 18); c.quadraticCurveTo(10, 22, 16, 17); c.quadraticCurveTo(12, 2, 24, 2); c.quadraticCurveTo(35, 2, 34, 14); c.quadraticCurveTo(40, 30, 22, 31); c.quadraticCurveTo(4, 31, 3, 18); fill(c, '#FFD84D', 3.4); poly(c, '#FF9D3C', 2.6, 33, 9, 41, 12, 33, 15); disc(c, 27, 9.5, 1.9, IN); }), -20, -26), sway(x + 2, 0.1)); // små badeender
      ctx.restore();
    }
  }

  // ---------------------------------------------------------------- farlige møbler
  const rope = (x, y0, y1, chain) => { if (y1 <= y0) return; ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x, y1); ink(ctx, 6.5); ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x, y1); if (chain) ctx.setLineDash([5, 5]); ink(ctx, 2.6, chain ? GULL : HVIT); ctx.setLineDash([]); };
  function drawCrusher(o) {
    const q = since(o), u = t - q.at, dir = o.dir || 'down', skin = o.skin || 'lysekrone', soft = /_pute$/.test(skin), name = skin.replace('_pute', ''), warn = o.st === 1 && !still, m = soft ? 'sov' : mood(o), x = o.x + o.w / 2;
    if (name === 'press') { // stempelet går inn i veggen bak
      const L = 420, side = dir === 'left' || dir === 'right'; if (side) { const e = dir === 'right' ? o.x + 6 : o.x + o.w - 6, d = dir === 'right' ? -1 : 1, base = def(o).x + (dir === 'right' ? 0 : o.w); const a = Math.min(e, base), b = Math.max(e, base); if (Math.abs(b - a) > 8) { ctx.beginPath(); ctx.moveTo(a, o.y + o.h / 2); ctx.lineTo(b, o.y + o.h / 2); ink(ctx, 21); ctx.beginPath(); ctx.moveTo(a, o.y + o.h / 2); ctx.lineTo(b, o.y + o.h / 2); ink(ctx, 13, '#CFD6E6'); } }
      else { const y0 = dir === 'down' ? Math.max(roof(o, x, def(o).y), o.y - L) : o.y + o.h - 4, y1 = dir === 'down' ? o.y + 6 : Math.min(o.y + o.h + L, def(o).y + o.h + 40); rope(x, y0, y1); if (y1 > y0) { ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x, y1); ink(ctx, 21); ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x, y1); ink(ctx, 13, '#CFD6E6'); } }
      const s = pic(`press${o.w}x${o.h}${dir}${m}`, o.w, o.h, c => press(c, o.w, o.h, m, dir)); const j = warn ? Math.sin(t * 46) * 1.5 : 0, puff = o.st === 3 && u < 0.16 && !still ? 1 - 0.1 * Math.sin(u / 0.16 * Math.PI) : 1;
      at(x + (side ? j : 0), o.y + o.h / 2 + (side ? 0 : j), () => put(s, -o.w / 2, -o.h / 2), 0, side ? puff : 2 - puff, side ? 2 - puff : puff); if (warn) steam(x, o.y + o.h / 2, o.id); return;
    }
    const top = roof(o, x, def(o).y ?? o.y); rope(x, Math.max(top, cam.y - H / 2 / z - 40), o.y + 8, name === 'lysekrone');
    if (top > -399) put(pic('takrose', 44, 14, c => { c.beginPath(); c.ellipse(22, 0, 20, 12, 0, 0, Math.PI); c.closePath(); fill(c, GULL, 3.4); }), x - 22, top);
    if (name === 'lysekrone') shine(x, o.y + o.h * 0.4, o.w * 0.8, o.st === 1 ? 0.75 : 0.5);
    const s = pic(`${name}${o.w}x${o.h}${m}`, o.w, o.h, c => name === 'strykejern' ? iron(c, o.w, o.h, m) : chandelier(c, o.w, o.h, m), 7);
    // krona svinger, og strykejernet vinker, i god tid før det kommer ned
    const a = still ? 0 : o.st === 1 ? Math.sin(u * (name === 'strykejern' ? 17 : 15)) * (name === 'strykejern' ? 0.13 : 0.1) : o.st === 0 ? sway(o.x, 0.018) : 0, hit = o.st === 3 && u < 0.2 && !still ? 1 - 0.14 * Math.sin(u / 0.2 * Math.PI) : 1;
    if (o.st === 2 && !still) { ctx.beginPath(); for (const d of [-0.36, -0.1, 0.16, 0.4]) { ctx.moveTo(x + d * o.w, o.y - 10); ctx.lineTo(x + d * o.w, o.y - 34 - (d * 50 % 9)); } see(0.7, () => ink(ctx, 4, '#fff')); }
    at(x, o.st < 2 ? o.y - 8 : o.y + o.h, () => put(s, -o.w / 2, o.st < 2 ? 8 : -o.h), a, 2 - hit, hit); if (soft) put(pic(`pute${o.w}`, o.w + 10, 26, c => PYNT.pute(c, o.w + 10, 26, {})), o.x - 5, o.y + o.h - 13);
    if (name === 'strykejern' && warn) steam(x, o.y + o.h, o.id);
    if (o.st === 1 && !still && !soft) { see(0.5 + 0.3 * Math.sin(u * 20), () => { ctx.beginPath(); const y = floorUnder(o); ctx.ellipse(x, y - 2, o.w * 0.5, 6, 0, 0, T); fill(ctx, 'rgba(29,26,43,.35)'); }); } // skyggen viser hvor det lander
  }
  function floorUnder(o) { const d = def(o); return (d.y ?? o.y) + o.h + (d.drop ?? 160); }
  function steam(x, y, id) { const n = 3; for (let i = 0; i < n; i++) { const u = still ? 0.4 : ((t * 1.6 + i / n) % 1 + 1) % 1; see((1 - u) * 0.8, () => disc(ctx, x + (i - 1) * 24 + Math.sin(u * 5 + i) * 5, y - u * 26, 4 + u * 9, '#fff')); } }
  const headOf = who => v.players.find(p => p.id === who || (typeof who === 'number' && p.seat === who));
  function drawWait(o) { // brett 20: en urskive fylles over hodet på den som står helt stille
    if (o.u === undefined || !(o.u > 0) || o.st > 1) return; const p = headOf(o.who); if (!p || p.done || p.away) return; const u = clamp(o.u > 1 ? o.u / 100 : o.u), x = p.x + PW / 2, y = p.y - 34 - (u > 0.8 && !still ? Math.abs(Math.sin(t * 14)) * 3 : 0), r = 15;
    disc(ctx, x, y, r, HVIT, 4); ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, r - 3, -Math.PI / 2, -Math.PI / 2 + u * T); ctx.closePath(); fill(ctx, u > 0.8 ? '#F2788A' : LILLA); ctx.beginPath(); for (let i = 0; i < 4; i++) { const a = i / 4 * T; ctx.moveTo(x + Math.cos(a) * (r - 5), y + Math.sin(a) * (r - 5)); ctx.lineTo(x + Math.cos(a) * (r - 3), y + Math.sin(a) * (r - 3)); } ctx.moveTo(x, y); ctx.lineTo(x + Math.sin(u * T) * (r - 6), y - Math.cos(u * T) * (r - 6)); ink(ctx, 2.6); marks.push([x - r, y - r, 2 * r, 2 * r]);
  }
  function drawFan(o, soft) { // takvifta: navet har ansikt, bladene går rundt
    const x = o.x + o.w / 2, top = roof(o, x, o.y), y = o.y + Math.min(o.h * 0.5, 14), m = soft ? 'sov' : mood(o, 0), sp = soft ? 1.2 : 15; rope(x, Math.max(top, o.y - 500), y); if (top > -399) put(pic('takrose', 44, 14, c => { c.beginPath(); c.ellipse(22, 0, 20, 12, 0, 0, Math.PI); c.closePath(); fill(c, GULL, 3.4); }), x - 22, top);
    const blade = pic('blad', 60, 16, c => { c.beginPath(); c.moveTo(0, 5); c.quadraticCurveTo(30, -3, 58, 4); c.quadraticCurveTo(62, 9, 56, 13); c.quadraticCurveTo(28, 14, 0, 11); c.closePath(); fill(c, '#F6D9AE', 3.8); heart(c, 45, 7.5, 3, ROSA); });
    for (let i = 0; i < 4; i++) { const a = (still ? 0.5 : t * sp) + i * T / 4, l = Math.cos(a), w = o.w / 2 / 60; if (Math.abs(l) > 0.04) at(x, y + 2 + Math.sin(a) * 4, () => put(blade, 6, -8), 0, l * w * 1.04, 1); }
    if (!soft && !still) see(0.5, () => { ctx.beginPath(); ctx.ellipse(x, y + 3, o.w * 0.5, 8, 0, t * 9 % T, t * 9 % T + 1.1); ctx.moveTo(x, y); ctx.ellipse(x, y + 3, o.w * 0.4, 6, 0, t * 9 % T + 3, t * 9 % T + 4); ink(ctx, 3, '#fff'); });
    put(pic('nav' + m, 40, 34, c => { disc(c, 20, 17, 16, GULL, 4); kind(c, 20, 17, 0.88, m); }), x - 20, y - 15); if (soft) put(pic(`pute${o.w}`, o.w + 10, 26, c => PYNT.pute(c, o.w + 10, 26, {})), o.x - 5, o.y + o.h - 8);
  }
  function drawSpike(o) {
    if (o.skin === 'under') return; // ligger under teppet
    if (o.skin === 'vifte' || o.skin === 'vifte_pute') return drawFan(o, o.skin !== 'vifte'); const m = mood(o, o.st === 2 ? 0 : o.st);
    if (o.skin === 'strikkepinner') { const s = pic(`garn${o.w}${o.st}${m}`, o.w, 56, c => yarn(c, o.w, 30, m, o.st), 6), j = o.st === 1 && !still ? Math.sin(t * 50) * 1.4 : 0, q = since(o), u = t - q.at, up = o.st === 2 && u < 0.2 && !still ? 0.85 + 0.15 * back(u / 0.2) : 1; at(o.x + o.w / 2 + j, o.y + o.h, () => put(s, -o.w / 2, -56), 0, 1, up); return; }
    const s = pic(`pigg${o.w}x${o.h}${m}`, o.w, o.h, c => brassSpikes(c, o.w, o.h, m)), d = o.dir || 'up'; if (o.st === 0) return; const r = { up: 0, down: Math.PI, left: -Math.PI / 2, right: Math.PI / 2 }[d];
    if (d === 'up' || d === 'down') at(o.x + o.w / 2, o.y + o.h / 2, () => put(s, -o.w / 2, -o.h / 2 + (o.st === 1 ? o.h * 0.5 : 0)), r); else { const s2 = pic(`pigg${o.h}x${o.w}${m}`, o.h, o.w, c => brassSpikes(c, o.h, o.w, m)); at(o.x + o.w / 2, o.y + o.h / 2, () => put(s2, -o.h / 2, -o.w / 2), r); }
  }
  function drawBelt(o) {
    if (o.skin === 'gulv') return; // ser ut som gulvet til hotellet får en idé: det er tegnet med resten av gulvet
    const skin = o.skin || (def(o).polish ? 'polert' : 'rullebane'), d = o.v < 0 ? -1 : 1, h = Math.max(14, Math.min(o.h, 40)), go = still ? 0 : roll(o), a = Math.max(o.x, cam.x - W / 2 / z - 60), b = Math.min(o.x + o.w, cam.x + W / 2 / z + 60); if (b <= a) return;
    if (skin === 'polert') { // så blankt at det går av seg selv
      ctx.save(); ctx.beginPath(); ctx.roundRect(o.x, o.y - 3, o.w, 15, 3); fill(ctx, '#CFEFFA', 4); ctx.clip(); ctx.beginPath(); for (let x = Math.floor((a - go) / 46) * 46 + go; x < b + 46; x += 46) { ctx.moveTo(x, o.y + 14); ctx.lineTo(x + 12 * d, o.y + 4.5); ctx.lineTo(x, o.y - 5); ctx.lineTo(x + 11, o.y - 5); ctx.lineTo(x + 11 + 12 * d, o.y + 4.5); ctx.lineTo(x + 11, o.y + 14); ctx.closePath(); } ctx.fillStyle = '#fff'; ctx.fill(); ctx.restore();
      for (let x = Math.ceil(a / 90) * 90; x < b; x += 90) { const u = still ? 0.5 : (t * 0.7 + hash(x)) % 1, r = Math.sin(u * Math.PI) * 6; if (x > o.x + 8 && x < o.x + o.w - 8) { ctx.beginPath(); ctx.moveTo(x, o.y - 10 - r); ctx.quadraticCurveTo(x, o.y - 10, x + r, o.y - 10); ctx.quadraticCurveTo(x, o.y - 10, x, o.y - 10 + r); ctx.quadraticCurveTo(x, o.y - 10, x - r, o.y - 10); ctx.quadraticCurveTo(x, o.y - 10, x, o.y - 10 - r); fill(ctx, '#fff', 1.6); } } return;
    }
    if (skin === 'teppe') { // løperen dras unna under beina
      ctx.save(); ctx.beginPath(); ctx.roundRect(o.x, o.y - 4, o.w, 15, 5); fill(ctx, '#E9707F', 4); ctx.clip(); ctx.fillStyle = '#F6B6C5'; ctx.beginPath(); for (let x = Math.floor((a - go) / 44) * 44 + go; x < b + 44; x += 44) heartPath(ctx, x, o.y + 3.4, 4.4); ctx.fill(); ctx.restore(); ctx.beginPath(); for (let x = Math.floor((a - go) / 88) * 88 + go; x < b; x += 88) if (x > o.x + 20 && x < o.x + o.w - 30) { ctx.moveTo(x - 12, o.y - 3); ctx.quadraticCurveTo(x, o.y - 15, x + 12, o.y - 3); } ctx.fillStyle = '#E9707F'; ctx.fill(); ink(ctx, 3.6); return;
    }
    const step = skin === 'rulletrapp', fast = Math.abs(o.v) > 200; // rullebane og rulletrapp: piler som går dit den går
    ctx.save(); ctx.beginPath(); ctx.roundRect(o.x, o.y - 2, o.w, h, 6); fill(ctx, step ? '#D8DDEA' : '#CFC4E6', 4.4); ctx.clip(); ctx.fillStyle = step ? '#B7BED2' : '#B4A6D6'; ctx.fillRect(a, o.y + 11, b - a, h);
    ctx.beginPath(); for (let x = Math.floor((a - go) / 34) * 34 + go; x < b + 34; x += 34) { ctx.moveTo(x - 5 * d, o.y + 15); ctx.lineTo(x + 5 * d, o.y + 21); ctx.lineTo(x - 5 * d, o.y + 27); if (fast) { ctx.moveTo(x + 5 * d, o.y + 15); ctx.lineTo(x + 15 * d, o.y + 21); ctx.lineTo(x + 5 * d, o.y + 27); } } if (h > 26) { ink(ctx, 7); ink(ctx, 3.6, fast ? YE : HVIT); }
    ctx.beginPath(); for (let x = Math.floor((a - go) / 17) * 17 + go; x < b + 17; x += 17) { ctx.moveTo(x, o.y - 1); ctx.lineTo(x, o.y + 9); } ink(ctx, 2.6, step ? '#8D95AE' : '#8F80B8'); ctx.restore(); ctx.beginPath(); ctx.moveTo(o.x + 4, o.y + 11); ctx.lineTo(o.x + o.w - 4, o.y + 11); ink(ctx, 3.4); for (const x of [o.x + 5, o.x + o.w - 5]) disc(ctx, x, o.y + 5.5, 6.5, GULL, 3.4);
  }
  const rolls = new Map(); // hvor langt båndet er kommet, så det ikke hopper når farten endres
  const roll = o => { let r = rolls.get(o.id); if (!r) rolls.set(o.id, r = { x: 0, t: -1 }); if (r.t !== t) { r.x = (r.x + (o.v || 0) * dt) % 5984; r.t = t; } return r.x; }; // 5984 går opp i alle avstandene mellom pilene (17, 34, 44, 88)
  function drawPad(o) {
    const u = t - since(o).at, s = o.st === 2 && !still ? 1 + 0.42 * Math.sin(Math.min(1, u / 0.34) * Math.PI * 2.5) * (1 - Math.min(1, u / 0.34)) : 1 + sway(o.x, 0.02, 3), x = o.x + o.w / 2, y = o.y + o.h, m = mood(o, o.st === 2 ? 3 : 0);
    if (o.skin === 'badering') { put(pic(`ring${o.w}`, o.w, 30, c => { const w = o.w; box(c, 0, 3, w, 24, 12, ROSA, 4); c.save(); c.beginPath(); c.roundRect(0, 3, w, 24, 12); c.clip(); c.fillStyle = HVIT; for (let q = 14; q < w; q += 44) { c.beginPath(); c.moveTo(q, 0); c.lineTo(q + 20, 0); c.lineTo(q + 15, 30); c.lineTo(q - 5, 30); c.fill(); } c.restore(); box(c, 0, 3, w, 24, 12, 'rgba(0,0,0,0)', 4); kind(c, w / 2, 14, 0.9, 'kos'); }), o.x, y - 28 * s); return; }
    at(x, y, () => put(pic(`puff${o.w}x${o.h}${m}`, o.w, 34, c => { const w = o.w; c.beginPath(); for (let i = 0; i <= 5; i++) c[i ? 'lineTo' : 'moveTo'](w * (i % 2 ? 0.72 : 0.28), 14 + i * 4); ink(c, 7); ink(c, 3, '#CFD6E6'); box(c, 3, 29, w - 6, 5, 2.5, GULL, 3.4); box(c, 0, 0, w, 19, 9.5, '#BFA8EC', 4); c.globalAlpha = 0.6; line(c, 3, '#E6DAFB', 11, 5, w - 16, 5); c.globalAlpha = 1; if (w > 26) kind(c, w / 2, 10, Math.min(0.85, w / 44), m); }), -o.w / 2, -34), 0, 2 - s, s);
  }
  function drawHoover(o, me) { // hører hjemme på brett 18, men virker også alene
    const w = o.w, h = o.h, q = since(o, 'x'), d = o.dir === 'left' || o.go < 0 ? -1 : 1, on = o.st === 1 || o.st === 2, asleep = o.st === 3, m = asleep ? 'sov' : o.st === 1 ? 'ivrig' : 'glad', j = on && !still ? Math.sin(t * 40) * 1.2 : 0;
    at(o.x + w / 2, o.y + h, () => put(pic(`stov${w}x${h}${m}`, w, h, c => hoover(c, w, h, m), 14), -w / 2, -h + j), 0, d, 1);
    if (on && !still) { ctx.beginPath(); for (let i = 0; i < 4; i++) { const u = (t * 2.4 + i / 4) % 1, X = o.x + w / 2 + d * (w / 2 + 34 * (1 - u) + 4), Y = o.y + h - 6 - ((i * 13) % 26) * (1 - u); ctx.moveTo(X, Y); ctx.lineTo(X + d * 9, Y - 1); } ink(ctx, 3.4, '#fff'); if (Math.random() < dt * 10) emit(1, () => ({ x: o.x + w / 2 - d * w * 0.4, y: o.y + h - 6, vx: -d * rnd(30, 80), vy: rnd(-40, -10), r: rnd(3, 6), c: '#EDE7F6', max: 0.5 })); }
    if (asleep) zed(o.x + w * 0.3, o.y - 4, w); return q;
  }
  function zed(x, y, seed) { for (let i = 0; i < 2; i++) { const u = still ? 0.4 + i * 0.3 : (t * 0.45 + i * 0.5 + seed * 0.3) % 1; see(Math.sin(u * Math.PI), () => at(x + u * 14, y - u * 24, () => put(pic('z', 18, 18, c => { c.beginPath(); c.moveTo(4, 4); c.lineTo(14, 4); c.lineTo(4, 14); c.lineTo(14, 14); ink(c, 6.5); ink(c, 2.8, '#fff'); }), -9, -9), 0, 0.7 + u * 0.6)); } }
  function drawArms(o) { // hotellets klem: to gardiner som en hel vegg, med armene strakt ut mot deg. Kanten foran er o.x + o.w
    const x = o.x + o.w, l = Math.max(cam.x - W / 2 / z - 60, Math.min(o.x, x - 60) - 900), y0 = Math.max(cam.y - H / 2 / z - 30, o.y - 700), y1 = o.y + o.h, wob = q => still ? 0 : Math.sin(t * 5 + q) * 5; if (x < l) return;
    const edge = () => { ctx.beginPath(); ctx.moveTo(l, y0); ctx.lineTo(x - 26, y0); for (let i = 1; i <= 5; i++) { const Y = y0 + (y1 - y0) * i / 5; ctx.quadraticCurveTo(x + 20 + wob(i * 1.3), Y - (y1 - y0) / 10, x - (i === 5 ? 6 : 16) + wob(i), Y); } ctx.lineTo(l, y1); ctx.closePath(); }; edge(); fill(ctx, '#D9809A', 5); ctx.save(); ctx.clip(); ctx.strokeStyle = '#EFA6B9'; ctx.lineWidth = 11; ctx.beginPath(); for (let X = x - 46; X > l; X -= 44) { ctx.moveTo(X - 8, y0); ctx.quadraticCurveTo(X + 10 + wob(X), (y0 + y1) / 2, X - 6 + wob(X + 1), y1); } ctx.stroke(); ctx.fillStyle = GULL; ctx.fillRect(l, y1 - 13, x - l, 8); ctx.restore();
    const have = v.players.filter(p => p.pose === 2 && Math.abs(p.x - x) < 150).length, grip = glide('grep' + o.id, have ? 1 : 0, 14);
    const cy = Math.max(o.y + o.h * 0.5, y0 + 60); put(pic('klemfjes', 150, 80, c => kind(c, 75, 32, 3.1, 'kos'), 6), x - 178 + wob(0) * 0.5, cy - 34);
    for (const d of [-1, 1]) { const Y = cy + 20 + d * mix(52, 22 + Math.ceil(have / 3) * 15, grip), X = x + 34 + grip * (26 + Math.min(3, have) * 9) + Math.sin((still ? 0 : t * 5) + d) * 7; ctx.beginPath(); ctx.moveTo(x - 70, Y + d * 18); ctx.quadraticCurveTo(x - 6, Y + d * 26, X - 8, Y); ink(ctx, 31); ctx.beginPath(); ctx.moveTo(x - 70, Y + d * 18); ctx.quadraticCurveTo(x - 6, Y + d * 26, X - 8, Y); ink(ctx, 22, '#E796AB'); at(X + 10, Y, () => put(pic('hanskeapen', 64, 78, c => hanske(c, 32, 42, 0.62, { pose: 'apen' }), 2), -32, -39), Math.PI / 2 - d * 0.15, d * 1.5, 1.5); }
  }

  // Ute i snøen (brett 20): hotellet strekker armene ut av døra, løfter alle sammen, og slipper. C: der de holdes
  const farvel = o => ({ x: o.x + o.w / 2, y: o.y + o.h - 46 - glide('kloft', o.st === 2 ? 1 : 0, 7) * 22, r: 40 + Math.sqrt(Math.max(1, o.n)) * 15 });
  function drawGlow(o) { // hjertet bak dem. Det slår i takt, og er større jo flere som er med
    const a = glide('khjerte', o.st === 2 ? 1 : 0, 6); if (a < 0.02) return; const C = farvel(o), slag = still ? 0 : Math.max(0, Math.sin(t * 6.3)) ** 3 * 0.09, s = (C.r + 52) * a * (1 + slag);
    shine(C.x, C.y - 10, C.r * 3.4, 0.9 * a); see(a, () => { heart(ctx, C.x, C.y - 14, s, '#FF9FB2', 6); heart(ctx, C.x, C.y - 14, s * 0.8, '#FFC2CF'); });
    if (!still && Math.random() < dt * 14) emit(1, () => ({ x: C.x + rnd(-C.r - 30, C.r + 30), y: C.y - rnd(0, C.r), vx: rnd(-24, 24), vy: rnd(-120, -60), r: rnd(5, 9), c: Math.random() < 0.5 ? PK : '#fff', o: 1, max: 1.2, k: 1 }));
  }
  function drawFarewell(o) {
    const ut1 = glide('karm', o.st === 1 || o.st === 2 ? 1 : o.st === 3 ? 0.42 : 0, o.st === 1 ? 5 : 4), g = glide('kgrep', o.st === 2 ? 1 : 0, 9); if (ut1 < 0.02) return;
    const C = farvel(o), y1 = o.y + o.h, y0 = cam.y - H / 2 / z - 30, x = o.x - 30 + ut1 * 46, l = x - 250, wob = q => still ? 0 : Math.sin(t * 3 + q) * 4, bob = still ? 0 : Math.sin(t * 6.3) * 3 * g;
    if (x > l) { ctx.beginPath(); ctx.moveTo(l, y0); ctx.lineTo(x - 14, y0); for (let i = 1; i <= 5; i++) { const Y = y0 + (y1 - y0) * i / 5; ctx.quadraticCurveTo(x + 16 + wob(i * 1.3), Y - (y1 - y0) / 10, x - (i === 5 ? 4 : 12) + wob(i), Y); } ctx.lineTo(l + 4, y1); for (let i = 4; i >= 0; i--) { const Y = y0 + (y1 - y0) * i / 5; ctx.quadraticCurveTo(l - 14 + wob(i * 1.7), Y + (y1 - y0) / 10, l + 6, Y); } ctx.closePath(); fill(ctx, '#D9809A', 5); ctx.save(); ctx.clip(); ctx.strokeStyle = '#EFA6B9'; ctx.lineWidth = 11; ctx.beginPath(); for (let X = x - 46; X > l; X -= 44) { ctx.moveTo(X - 8, y0); ctx.quadraticCurveTo(X + 10 + wob(X), (y0 + y1) / 2, X - 6 + wob(X + 1), y1); } ctx.stroke(); ctx.fillStyle = GULL; ctx.fillRect(l - 16, y1 - 13, x - l + 16, 8); ctx.restore(); }
    put(pic('klemfjes' + (g > 0.5 ? 'k' : 'g'), 150, 80, c => kind(c, 75, 32, 3.1, g > 0.5 ? 'kos' : 'glad'), 6), x - 160, C.y - 86 + bob);
    const wave = o.st === 3 && !still ? Math.sin(t * 11) * 0.5 : 0;
    for (const d of [-1, 1]) { // den øverste legger seg over dem, den nederste under
      const sx = x - 50, sy = C.y + d * 34 + 6, far = C.x + C.r + 20, hx = mix(mix(x + 10, C.x - C.r - 6, ut1), far, g), hy = mix(Math.min(y1 - 26, C.y + d * (C.r * 0.9 + 14)), C.y + d * C.r * 0.62, g) + bob - (o.st === 3 && d < 0 ? 46 : 0), mx = mix((sx + hx) / 2, C.x - C.r * 0.3, g), my = C.y + d * (C.r + mix(26, 34, g)) + bob;
      const arm = () => { ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(mx, my, hx, hy); }; arm(); ink(ctx, 35); arm(); ink(ctx, 26, '#E796AB'); arm(); ctx.setLineDash([2, 26]); ink(ctx, 7, '#F7C3CF'); ctx.setLineDash([]);
      at(hx + 8, hy, () => put(pic('hanskeapen', 64, 78, c => hanske(c, 32, 42, 0.62, { pose: 'apen' }), 2), -32, -39), mix(Math.PI / 2 - d * 0.2, Math.PI - d * 0.9, g) + (d < 0 ? wave - (o.st === 3 ? 1.1 : 0) : 0), d * 1.6, 1.6);
    }
  }
  function drawFrontDoor(o) { // hoveddøra: en lampe for hver klokke som må ned. Når alle lyser, svinger den opp
    const u = glide('hovdor', o.st === 3 ? 1 : 0, 5), x = o.x + o.w / 2, y = o.y, h = o.h, n = o.need || 0, cols = n > 5 ? Math.ceil(n / 2) : n, rows = n > 5 ? 2 : 1, bw = cols * 21 + 16, bh = rows * 21 + 10;
    if (u > 0.02) shine(x + 30, y + h * 0.6, 150, 0.8 * u); const w = mix(o.w, 92, u);
    at(x - o.w / 2, y, () => put(pic('hovdor' + h, 92, h, c => { box(c, 0, 0, 92, h, [10, 10, 0, 0], '#B79CE0', 5); box(c, 9, 10, 74, h - 20, 7, '#CBB9EC', 3.4); disc(c, 46, h * 0.3, 27, GULL, 4); heart(c, 46, h * 0.29, 16, '#FFE9A8', 3.4); kind(c, 46, h * 0.58, 1.5, 'glad'); disc(c, 78, h * 0.62, 6.5, GULL, 3.6); }), 0, 0), 0, w / 92, 1);
    for (const e of [-1, 1]) if (e < 0 || u > 0.5) box(ctx, x + e * (o.w / 2 + 5) - 6, y - 6, 12, h + 6, 3, GULL, 4);
    const by = y - bh - 8; if (o.st !== 3 || u < 0.98 || true) { box(ctx, x - bw / 2, by, bw, bh, 9, HVIT, 4); for (let i = 0; i < n; i++) { const on = o.st === 3 || i < o.have, X = x - bw / 2 + 18.5 + (i % cols) * 21, Y = by + 15.5 + Math.floor(i / cols) * 21; if (on) shine(X, Y, 26, 0.9); disc(ctx, X, Y, 7.5, on ? YE : '#CFC6E2', 3.2); if (on) disc(ctx, X - 2, Y - 2.4, 2, '#fff'); } }
  }

  // ---------------------------------------------------------------- senga, ristene, rommene
  function drawBed(o) {
    const on = v.bed === o.id || (v.bed === undefined && o.st > 0), fixed = !!def(o).fixed, q = since(o), u = t - q.at, sleepers = v.players.some(p => p.nap && !p.done && Math.abs(p.y + PH - o.y) < 4 && p.x + 18 > o.x && p.x + 18 < o.x + o.w), m = o.st === 3 ? 'lei' : o.st === 4 ? 'kos' : o.st === 1 ? 'ivrig' : on && !sleepers ? 'glad' : 'sov', d = o.go || 1, y = o.y + (o.st === 2 ? sway(1, 1.5, 2.2) : 0);
    if (on) shine(o.x + 8, y - 48, 70, 0.8 + sway(3, 0.06)); const lx = o.x + o.w / 2, rot = still ? 0 : o.st === 2 ? Math.sin(t * 2.2) * 0.012 : o.st === 4 ? Math.sin(t * 31) * 0.008 : o.st === 3 ? Math.sin(t * 13) * 0.02 : 0, run = o.st === 1 || o.st === 4;
    if (!fixed && o.st === 3) for (let i = 0; i < 4; i++) { const p = still ? i : t * 13 + i * 1.7, x = o.x + 24 + i * (o.w - 48) / 3 + Math.sin(p) * 8, lift = Math.max(0, Math.cos(p)) * 5; line(ctx, 5, IN, o.x + 24 + i * (o.w - 48) / 3, y + 26, x, y + 36 - lift); ctx.beginPath(); ctx.ellipse(x + d * 3, y + 37 - lift, 8, 4.6, 0, 0, T); fill(ctx, '#F3AEBE', 3); }
    else if (!fixed) for (const x of [o.x + 20, o.x + o.w - 20]) at(x, y + 32, () => put(pic('hjul', 18, 18, c => { disc(c, 9, 9, 7.6, '#6E5C95', 3.4); disc(c, 9, 9, 2.6, GULL); line(c, 2, GULL, 9, 3.5, 9, 14.5); }), -9, -9), run || o.st === 2 ? wheel(o) : 0);
    if (!still && o.st === 4) { ctx.beginPath(); for (let i = 0; i < 6; i++) { const X = o.x - 14 - ((t * 420 + i * 47) % 120), Y = y - 26 + i * 12; ctx.moveTo(X, Y); ctx.lineTo(X - 34 - (i % 3) * 14, Y); } see(0.75, () => ink(ctx, 4, '#fff')); if (Math.random() < dt * 22) emit(1, () => ({ x: o.x + 20, y: o.y + 38, vx: rnd(-160, -60), vy: rnd(-90, -10), g: 300, r: rnd(2, 4), c: YE, max: 0.35, k: 1 })); }
    at(lx, y + 40, () => put(pic(`seng${o.w}${m}${on ? 1 : 0}${fixed ? 1 : 0}`, o.w, 42, c => bedBack(c, o.w, m, on, fixed), 66), -o.w / 2, -40), rot);
    if (o.st === 2) { ctx.beginPath(); for (const e of [-1, 1]) { const X = lx + e * (o.w / 2 + 8 + (still ? 0 : (t * 16) % 14)); ctx.moveTo(X, y + 24); ctx.quadraticCurveTo(X + e * 8, y + 30, X, y + 35); } ink(ctx, 3, '#fff'); }
    if (o.st === 3 && u < 1.2) { const p = u / 1.2; see(1 - p, () => disc(ctx, o.x + o.w * 0.72 + d * 34 * p, y + 18 - p * 26, 5 + p * 7, '#fff', 3)); } // et lite sukk
  }
  const wheels = new Map(); function wheel(o) { let w = wheels.get(o.id); if (!w) wheels.set(o.id, w = { x: o.x, a: 0 }); if (o.x !== w.x) { w.a += clamp(o.x - w.x, -40, 40) / 9; w.x = o.x; } return w.a; }
  // Et teppe over den som venter eller sover i senga. Ansiktet og føttene er alltid framme
  function quilt(p) { put(pic('dyne' + (p.char % 3), 54, 26, c => { c.scale(1, 0.56); const f = ['#B9A3DE', '#F3AEBE', '#A9DDC5'][p.char % 3], up = () => { c.moveTo(7, 7); c.quadraticCurveTo(27, 2, 47, 7); }; c.beginPath(); up(); c.quadraticCurveTo(53, 14, 53, 25); c.lineTo(1, 25); c.quadraticCurveTo(1, 14, 7, 7); c.closePath(); fill(c, f, 3.8); heart(c, 14, 18, 3, HVIT); heart(c, 27, 19, 3, HVIT); heart(c, 40, 18, 3, HVIT); c.beginPath(); up(); c.quadraticCurveTo(51, 10, 49, 13); c.quadraticCurveTo(27, 8, 5, 13); c.quadraticCurveTo(3, 10, 7, 7); c.closePath(); fill(c, HVIT, 3); }), p.x + PW / 2 - 27, p.y + 26); }

  function drawGrate(o) { // to rister med hver sin omriss: den som faller gjennom, er tegnet på den
    const folk = o.holds !== 'seng', n = Math.max(2, Math.round(o.w / (folk ? 12 : 26))), u = glide('rist' + o.id, o.st === 3 ? 1 : 0, 3); const w = o.w, h = Math.max(12, Math.min(o.h, 18));
    put(pic(`rist${w}x${h}${folk ? 1 : 0}`, w, h, c => { for (let i = 0; i <= n; i++) { const x = 5 + (w - 10) * i / n; line(c, folk ? 7 : 9, IN, x, 4, x, h - 3); line(c, folk ? 2.6 : 4, GULL, x, 4, x, h - 3); } for (const y of [3, h - 2]) { line(c, 8.5, IN, 3, y, w - 3, y); line(c, 4, GULL, 3, y, w - 3, y); } }), o.x, o.y);
    if (u < 0.6) { const cx = o.x + w / 2, cy = o.y + h + 34 + sway(1, 2, 2.4); see(1 - u, () => { put(pic('gjennom' + (folk ? 1 : 0), 92, 56, c => { c.setLineDash([6, 6]); c.beginPath(); if (folk) { c.roundRect(6, 6, 9, 32, 4); c.roundRect(77, 12, 9, 26, 4); c.roundRect(15, 18, 62, 15, 4); } else { c.roundRect(29, 8, 34, 32, 12); c.moveTo(36, 44); c.lineTo(42, 44); c.moveTo(50, 44); c.lineTo(56, 44); } ink(c, 7, HVIT); ink(c, 3.4, '#7A6AA6'); c.setLineDash([]); }), cx - 46, cy - 26); const y = cy + 30 + (still ? 0 : (t * 14) % 10); ctx.beginPath(); ctx.moveTo(cx - 9, y); ctx.lineTo(cx, y + 8); ctx.lineTo(cx + 9, y); ink(ctx, 8, HVIT); ink(ctx, 4, '#7A6AA6'); }); }
    if (u > 0.02) { ctx.save(); ctx.beginPath(); ctx.rect(o.x - 10, o.y - 14, (w + 14) * u + 10, 40); ctx.clip(); PYNTpic('teppe', o.x, o.y - 5, w, 11); ctx.restore(); if (u < 0.98) disc(ctx, o.x + w * u, o.y - 8, 12, ROSA, 4), disc(ctx, o.x + w * u, o.y - 8, 5, '#FBDDE4', 2.4); }
  }
  function bracket(x, y) { put(pic('brakett', 22, 18, c => { c.beginPath(); c.moveTo(11, 17); c.lineTo(11, 9); c.quadraticCurveTo(11, 3, 5, 3); ink(c, 8); c.beginPath(); c.moveTo(11, 17); c.lineTo(11, 9); c.quadraticCurveTo(11, 3, 5, 3); ink(c, 3.6, GULL); box(c, 4, 14, 14, 5, 2, GULL, 3); }), x - 11, y - 17); }

  function drawRoom(o) { // lampene over buen: én for hver forbedring som er igjen
    const d = def(o), S = d.stages ?? d.S ?? 4, n = o.n || 0, x = o.x + o.w, q = since(o, 'n'), u = t - q.at; let y = o.y + 84, wide = null; for (const s of v.solids) if (s.kind === 'brick' && s.x <= x + 50 && s.x + s.w >= x - 50 && s.y <= 0 && s.h < v.height - 80 && (!wide || s.y + s.h > wide.y + wide.h)) wide = s; const X = wide ? wide.x + wide.w / 2 : x - 40; if (wide) y = wide.y + wide.h - 26; if (S > 0) {
      const w = S * 20 + 14; put(pic('plate' + S, w, 30, c => box(c, 0, 0, w, 30, 9, KREM, 3.6)), X - w / 2, y - 15);
      for (let i = 0; i < S; i++) { const lit = i < S - n, lx = X - (S - 1) * 10 + i * 20, blow = i === S - n && u < 0.5; if (lit) shine(lx, y, 22, 0.8); put(pic('pære' + (lit ? 1 : 0), 14, 18, c => { box(c, 3.5, 11, 7, 6, 2, MESSING, 2.6); disc(c, 7, 6.5, 6, lit ? '#FFDF6B' : '#CFC7DC', 3); if (lit) disc(c, 5.4, 4.6, 1.7, '#fff'); }), lx - 7, y - 9); if (blow && !still) see(1 - u * 2, () => disc(ctx, lx, y - 6 - u * 34, 3 + u * 9, '#fff', 2.4)); } marks.push([X - w / 2, y - 15, w, 30]); }
    // hanskene er på vei: de kommer ovenfra, klapper to ganger og viser tommelen
    if (o.st === 1 || (u < 0.9 && n > 0)) { const next = o.st === 1 ? n + 1 : n; let l = Infinity, r = -Infinity, b = -Infinity; for (const e of plan.objs) if (e.room === o.id && (e.from === next || (e.at && e.at[next]) || (!plan.objs.some(q => q.room === o.id && (q.from === next || (q.at && q.at[next]))) && e.to === next - 1))) { l = Math.min(l, e.x); r = Math.max(r, e.x + e.w); b = Math.max(b, e.y); } if (l === Infinity) { l = o.x + o.w * 0.4; r = l + 90; b = o.y + o.h - 30; } if (r - l > 260) { const p = v.players.find(e => e.id === meId), c = clamp(p ? p.x + 18 : (l + r) / 2, l + 80, r - 80); l = c - 80; r = c + 80; }
      const a = t - since(o).at, done = o.st !== 1, down = done ? 1 : still ? 1 : ut(a / 0.4), pat = done || still ? 0 : Math.abs(Math.sin(a * 11)) * 14, up = done ? ut((u - 0.45) / 0.45) * 260 : 0; for (const e of [-1, 1]) glove(e < 0 ? l : r, b - 16 - pat * (e < 0 ? 1 : 0.6) - (1 - down) * 260 - up, done ? 'tommel' : 'flat', { rot: done ? 0 : Math.PI + e * 0.25, flip: -e, a: done && still ? 1 - u : 1 }); }
  }

  // ---------------------------------------------------------------- brett 18: fellene bare de andre ser
  let me = { seat: -1, g: -1, alene: false }, shown = 0;
  function owner(o) { // den nærmeste i gruppa fella tilhører, og bare når den er innen fem ruter. Høyst tre bilder på skjermen
    if (shown >= 3 || o.g < 0) return null; let best = null, d = 200 + o.w / 2; for (const p of v.players) if ((p.g ?? -1) === o.g && !p.done && !p.nap && !p.away) { const q = Math.abs(p.x + 18 - o.x - o.w / 2); if (q < d) { d = q; best = p; } } return best;
  }
  function warnMug(o, x, y) { const p = owner(o); if (!p) return; shown++; at(x, y + sway(o.x, 2, 3), () => put(mug(p.char, 19, 'nei'), -19, -19), still ? 0 : Math.sin(t * 7) * 0.2); ctx.beginPath(); ctx.moveTo(x - 6, y + 22); ctx.lineTo(x + 6, y + 22); ctx.lineTo(x, y + 30); ctx.closePath(); fill(ctx, RD, 3); marks.push([x - 20, y - 20, 40, 50]); }
  const warned = (x, y) => put(pic('kjegle', 24, 28, c => { box(c, 1, 22, 22, 6, 2, '#F2A93B', 3); poly(c, YE, 3.2, 6, 22, 10.5, 2, 13.5, 2, 18, 22); c.beginPath(); c.moveTo(8, 14.5); c.lineTo(16, 14.5); ink(c, 3.6, '#fff'); }), x - 12, y - 28);
  function feathers(o) { ctx.beginPath(); for (let i = 0, n = Math.max(2, Math.round(o.w / 26)); i < n; i++) { const u = still ? 0.3 : (t * 0.35 + hash(i + o.x)) % 1, x = o.x + o.w * (i + 0.5) / n + Math.sin(u * 7 + i) * 8, y = o.y - 4 - u * 46; see(Math.sin(u * Math.PI), () => at(x, y, () => put(pic('fjaer', 20, 12, c => { c.beginPath(); c.moveTo(1, 9); c.quadraticCurveTo(7, -2, 19, 2); c.quadraticCurveTo(15, 12, 1, 9); fill(c, HVIT, 2.8); line(c, 1.6, '#B9B2CC', 4, 8, 14, 4); }), -10, -6), Math.sin(u * 6 + i) * 0.7)); } }
  const late = []; // bildene av venner foran forhenget
  const thinned = o => v.objects.some(q => q.type === 'trap' && q.kind === 'curtain' && !q.off && q.st !== 3 && Math.abs(q.x - o.x) < 4 && Math.abs(q.y - o.y) < 4 && ['venn', 'truffet'].includes(look(q, me)));
  function drawFold(o) { // brett 18: en stang i to snorer. Den skjelver når noen står på den, og slår seg ned på midten når den er lei
    const u = t - since(o).at, y0 = Math.max(roof(o, o.x + o.w / 2, o.y - 20), cam.y - H / 2 / z - 30), a = o.st === 2 ? ut(u / 0.22) : o.st === 0 && since(o).from === 2 ? 1 - ut(u / 0.3) : 0, j = o.st === 1 && !still ? Math.sin(t * 46) * Math.min(2.4, u * 1.1) : 0, w = Math.round(o.w / 2), h = 16;
    for (const x of [o.x + 5, o.x + o.w - 5]) rope(x, y0, o.y + 4, true);
    if (a < 0.02) return rail(o.x, o.y + j, o.w, h);
    for (const e of [0, 1]) at(e ? o.x + o.w - 3 : o.x + 3, o.y + 6, () => rail(e ? -w + 3 : -3, -6, w, h), (e ? -1 : 1) * a * 1.35);
  }
  function drawTrap(o) { // det som skjer her, må gjennom hidden(). Det skjulte tegnes nøyaktig som den vanlige tingen ved siden av
    const how = look(o, me), secret = how === 'skjult', x = o.x + o.w / 2, asleep = o.st === 3;
    if (o.kind === 'hole') { if (secret || asleep) { if (asleep) return zed(x, o.y - 6, o.x); return; } if (how === 'fjaer') return feathers(o); // gulvet er tegnet allerede, helt likt for alle
      ctx.save(); ctx.beginPath(); ctx.roundRect(o.x + 3, o.y - 7, o.w - 6, v.height - o.y + 60, [4, 4, 0, 0]); fill(ctx, '#5F558F', 4.5); ctx.clip(); ctx.fillStyle = '#4C4379'; ctx.fillRect(o.x, o.y - 8, o.w, 26); ctx.fillStyle = '#6B629E'; ctx.fillRect(o.x, o.y + 62, o.w, 900); ctx.restore(); ctx.beginPath(); for (const e of [-1, 1]) { ctx.moveTo(x + e * (o.w / 2 - 3), o.y - 7); ctx.lineTo(x + e * (o.w / 2 - 3), o.y + 12); } ink(ctx, 9); ink(ctx, 4, GULL); if (how === 'truffet') warned(x, o.y - 10); else warnMug(o, x, o.y - 44); return; }
    if (o.kind === 'foam' || o.kind === 'tile') {
      const only = o.g < 0; if (secret || asleep || how === 'fjaer') { if (!inFloor(o) && !based(o)) rail(o.x, o.y, o.w, o.h); if (how === 'fjaer' && !asleep) feathers(o); if (asleep) zed(x, o.y - 6, o.x); return; }
      const j = still ? 0 : Math.sin(t * 43 + o.x) * 1.3, b0 = o.st === 2 && !still ? 1 + Math.sin(t * 30) * 0.1 : 1; at(0, 0, () => put(pic(`skumhylle${o.w}`, o.w, 24, c => { const n = Math.max(3, Math.round(o.w / 17)); const B = Array.from({ length: n }, (_, i) => [o.w * (i + 0.5) / n, 9 + (i % 2) * 3, o.w / n * 0.72]); for (const [a, b, r] of B) { c.beginPath(); c.arc(a, b, r, 0, T); ink(c, 7); } for (const [a, b, r] of B) disc(c, a, b, r, '#F1FAFF'); for (const [a, b, r] of B) { c.beginPath(); c.arc(a, b, r * 0.6, 3.5, 4.8); ink(c, 2.2, '#A9D8EC'); } }, 8), o.x + j, o.y - 1 - (b0 - 1) * 40));
      if (how === 'truffet') warned(x, o.y - 6); else if (only) put(pic('oye', 34, 24, c => { c.beginPath(); c.moveTo(2, 12); c.quadraticCurveTo(17, -6, 32, 12); c.quadraticCurveTo(17, 28, 2, 12); fill(c, '#fff', 3.6); disc(c, 17, 12, 5.6, IN); disc(c, 19, 10, 1.8, '#fff'); }), x - 17, o.y - 38 + sway(o.x, 2, 3)); else warnMug(o, x + (o.g - 1.5) * 34, o.y - 36); return;
    }
    if (o.kind === 'curtain') { // forhenget er pynt på brettet, likt for alle. Bare den som ser fella, ser putene, og da er forhenget tynt (thinned)
      if (secret) return; const h = o.h, w = o.w; if (asleep) return zed(x, o.y, o.x); if (how === 'fjaer') return void late.push(() => feathers({ x: o.x, y: o.y + h - 4, w }));
      const q = o.st === 2 ? 1 : o.st === 1 ? 0.55 + (still ? 0 : Math.sin(t * 38) * 0.04) : 0.42, ph = Math.max(16, h * 0.5 * glide('pute' + o.id, q, o.st === 2 ? 40 : 9)), W2 = w - 20;
      for (const e of [0, 1]) at(o.x + 10, e ? o.y + h : o.y, () => put(pic(`minipress${W2}x${Math.round(h / 2)}${e}`, W2, Math.round(h / 2), (c, a, b) => press(c, a, b, 'glad', e ? 'up' : 'down')), 0, e ? -Math.round(h / 2) : 0), 0, 1, ph / Math.round(h / 2));
      late.push(() => { if (how === 'truffet') warned(x, o.y + h); else warnMug(o, x + (o.g - 1.5) * 34, o.y + h * 0.4); }); return;
    }
    if (o.kind === 'chaser') { if (secret) return; drawHoover(o); if (how === 'venn') warnMug(o, x, o.y - 36); }
  }

  // ---------------------------------------------------------------- brett 19: badevakta
  function facing(o) { // hvor hodet peker nå: [vei, bredde, bilde]. Hun snur seg ved å bli smal og bred igjen
    const q = since(o, 'look'), to = o.look, from = q.from ?? to, u = clamp((o.u ?? 100) / 100), pose = l => (l === 0 ? ['bak', 1] : l === 2 ? ['side', lean(o)] : ['side', l]), [a, da] = pose(from), [b, db] = pose(to); if (u >= 1 || (a === b && da === db)) return [b, db, 1];
    return u < 0.5 ? [a, da, Math.max(0.24, Math.cos(u * Math.PI))] : [b, db, Math.max(0.24, -Math.cos(u * Math.PI))];
  }
  const lean = o => { let b = null, d = 1e9; for (const p of v.players) if (!p.done && !p.away) { const q = Math.abs(p.x + 18 - o.x - o.w / 2); if (q < d) { d = q; b = p; } } return b && b.x + 18 < o.x + o.w / 2 ? -1 : 1; };
  // Lyset fra øynene. Området kommer fra cone() i hotel/and.js, så det man ser er nøyaktig det som gjelder. Under en parasoll er det skygge
  function drawCone(o) {
    if (o.st !== 1 && o.st !== 2) return; const d = def(o), c = cone(o, d.reach ?? 480); if (!c) return; const solid = o.st === 2, e = Math.sign(c.x1 - c.x0), pulse = still ? 0 : 0.05 * Math.sin(t * 14), x = c.x0 + e * 34, path = () => { ctx.beginPath(); ctx.moveTo(x, c.y); ctx.lineTo(c.x1 - e * 14, c.y); ctx.quadraticCurveTo(c.x1, c.y, c.x1, c.y + 14); ctx.lineTo(c.x1, c.y1 - 3); ctx.lineTo(x, c.y1 - 3); ctx.closePath(); };
    ctx.save(); if (d.shade && d.shade.length) { ctx.beginPath(); ctx.rect(Math.min(c.x0, c.x1) - 40, c.y - 40, Math.abs(c.x1 - c.x0) + 80, c.y1 - c.y + 80); for (const q of d.shade) ctx.rect(q.x, q.y, q.w, q.h); ctx.clip('evenodd'); }
    path(); see(solid ? 0.4 : 0.22 + pulse, () => fill(ctx, solid ? '#FFDF5E' : '#FFF6C8')); see(solid ? 0.3 : 0.2, () => { ctx.beginPath(); ctx.moveTo(x, c.y); ctx.lineTo(c.x1, c.y + (c.y1 - c.y) * 0.35); ctx.lineTo(c.x1, c.y1 - 3); ctx.lineTo(c.x0 + (c.x1 - c.x0) * 0.4, c.y1 - 3); ctx.closePath(); fill(ctx, '#fff'); });
    see(solid ? 1 : 0.7, () => { path(); if (!solid) ctx.setLineDash([9, 11]); ink(ctx, solid ? 4.5 : 3, solid ? '#FFB01F' : '#fff'); ctx.setLineDash([]); }); ctx.restore();
  }
  const neck = (x0, y0, x1, y1, w, bend = 0) => { for (const [q, f] of [[w + 9, IN], [w, '#FFD84D']]) { ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(x0 + bend, y1, x1, y1); ink(ctx, q, f); } };
  const beakOf = o => v.objects.find(b => b.type === 'mover' && !b.off && (b.skin || def(b).skin) === 'nebb' && Math.abs(b.x + b.w / 2 - o.x - o.w / 2) < 420);
  function head(x, y, how, d, wide, S, m, open, rot = 0, bill = null) { at(x, y, () => { if (how === 'side' && !bill) put(pic('nebb' + (open ? 1 : 0), 62, 40, c => duckBill(c, open ? 7 : 0), 5), 40, -2); put(pic(`andehode${how}${m}`, 136, 130, c => duckHead(c, how, m), 5), -68, -68); }, rot, d * wide * S, S); }
  function drawDuck(o) { // hele hun er fra o.y til gulvet. Er det høyere enn fire ruter, blir stolen høyere, ikke hun
    const cx = o.x + o.w / 2, base = o.y + o.h, chair = Math.max(30, o.h - 130), seat = base - chair, [how, d, wide] = facing(o), old = since(o, 'look').from, k = (o.u ?? 100) / 100, down = o.look === 2 ? ut(k) : old === 2 ? 1 - ut(k) : 0, m = o.st === 2 || o.st === 3 ? 'streng' : 'glad', spray = call('spyl', cx, 900) < 0.5 && o.st === 2, gasp = o.st === 0 && k < 0.5, beak = beakOf(o);
    PYNTpic('stol', cx - 56, seat - 4, 112, chair + 4); const bd = how === 'bak' ? (old === 2 ? lean(o) : old || 1) : d;
    const p = down > 0.01 ? (o.to >= 0 && v.players.find(e => e.seat === o.to)) || v.players.filter(e => !e.done && !e.away).sort((a, b) => Math.abs(a.x + 18 - cx) - Math.abs(b.x + 18 - cx))[0] : null, hx0 = cx + d * 16, hy0 = seat - 98 + sway(1, 1.5, 2); let hx = hx0, hy = hy0, bill = null, turn = d, bw = wide;
    if (beak && how === 'side') { bill = beak; const bc = beak.x + beak.w / 2, c = clamp((bc - cx) / 88, -1, 1); hx = bc - c * (beak.w / 2 + 26); hy = beak.y - 4; turn = c < 0 ? -1 : 1; bw = Math.max(0.35, Math.abs(c)); } // hodet svinger over med nebbet
    else if (p) { const Z = def(o).lean?.zone, X = Z ? clamp(p.x + 18, Z.x + 60, Z.x + Z.w - 60) : p.x + 18; const S2 = X < cx ? -1 : 1; turn = -S2; hx = mix(hx0, X + S2 * 112, down); hy = mix(hy0, p.y + 2, down); if (down < 0.5) turn = d; } // når hun hører noe, er nebbet en rute fra den ytterste, og hun ser på hele rekka
    const far = Math.hypot(hx - hx0, hy - hy0) > 12;     at(cx, seat + 3 + sway(2, 0.8, 2), () => { put(pic('andekropp', 170, 130, duckBody, 8), -85, -128); at(44, -80, () => put(pic('floyte', 30, 16, whistle), -14, 0), 0.5 + sway(3, 0.12)); }, 0, bd * 0.8, 0.8);
    if (far) { const X = cx + d * 34, Y = seat - 56, low = hy > Y - 30; for (const [q, f] of [[51, IN], [42, '#FFD84D']]) { ctx.beginPath(); ctx.moveTo(X, Y); if (low) ctx.bezierCurveTo(cx + d * 70, Y - 80 * down, hx, Y - 70 * down, hx, hy - 8); else ctx.quadraticCurveTo(X + d * 6, hy, hx, hy + 6); ink(ctx, q, f); } disc(ctx, cx + d * 14, Y + 18, 26, '#FFD84D'); }
    if (bill) PYNTpic('nebbet', bill.x, bill.y, bill.w, Math.max(18, bill.h), {}, d); head(hx, hy, how, turn, bw, 0.86, m, spray || gasp, down * 0.06 * turn, bill);
    if (spray) { const q = calls.get('spyl'), X = hx + turn * 86, Y = hy + 10; for (const [w, f] of [[23, '#fff'], [14, VANN]]) { ctx.beginPath(); ctx.moveTo(X, Y); ctx.quadraticCurveTo(mix(X, q.x, 0.55), Y - 20, q.x, q.y); ink(ctx, w, f); } }
    if (o.st === 0 && k < 1 && !still) for (const e of [-1, 1]) { ctx.beginPath(); ctx.arc(hx + e * 66, hy - 22, 9 + (t * 30 % 9), e < 0 ? 2.5 : -0.6, e < 0 ? 3.8 : 0.7); see(0.85, () => ink(ctx, 4, '#fff')); } // knirk
    if (o.st === 3 && !still) at(hx + d * 20, hy - 66, () => put(pic('fornærmet', 26, 26, c => { c.beginPath(); for (const [a, b] of [[4, 4], [22, 4], [4, 22], [22, 22]]) { c.moveTo(a, b); c.quadraticCurveTo(13, 13, a > 13 ? 22 : 4, b > 13 ? 15 : 11); } ink(c, 6, '#fff'); ink(c, 3.4, RD); }), -13, -13), 0, 1 + sway(1, 0.12, 9));
  }
  function drawHunt(o, front) { // badevakta vagger etter dere, og vil bare klemme. De som sitter på ryggen, sitter mellom kroppen og hodet
    if (!o.st || o.st > 3) return; const u = o.st === 3 ? clamp((t - since(o).at) / 0.65) : 0, walk = still || o.st === 1 ? 0 : Math.sin(t * 8), w = o.w, h = o.h, cx = o.x + w / 2, base = o.y + h + u * h * 0.9, S = Math.min(w / 160, h / 160), ready = o.st === 1; ctx.save(); if (u) { ctx.beginPath(); ctx.rect(o.x - 200, o.y - 300, w + 400, h + 302); ctx.clip(); }
    if (!front) { for (const e of [-1, 1]) { const f = Math.max(0, e * walk) * 14; ctx.beginPath(); ctx.ellipse(cx + e * w * 0.17 + 10 + e * walk * 8, base - 4 - f, 25 * S, 8 * S, -0.1, 0, T); fill(ctx, '#FF9D3C', 4.4); } at(cx, base - 8, () => put(pic('andekropp', 170, 130, duckBody, 8), -85, -128), walk * 0.035, w / 160, (h * 1.03) / 124); }
    else { const y = o.y + h * 0.1 + Math.abs(walk) * 5 + u * h * 0.9 + (ready ? Math.sin(t * 30) * (still ? 0 : 1.5) : 0), x = o.x + w * 0.9; neck(o.x + w * 0.78, o.y + h * 0.5 + u * h * 0.9, x, y + 10, 46 * S, 6); head(x, y, 'side', 1, 1, 0.86 * S, ready ? 'streng' : 'kos', ready || call('pip', x, 900) < 0.6, walk * 0.05); at(x - 26 * S, y + 66 * S, () => put(pic('floyte', 30, 16, whistle), -14, 0), 0.5 + walk * 0.3); }
    ctx.restore(); if (front && o.st === 2 && !still && Math.random() < dt * 14) emit(1, () => ({ x: o.x + rnd(10, w), y: o.y + h - 4, vx: rnd(-90, 10), vy: rnd(-180, -60), g: 600, r: rnd(2.5, 5), c: VANN, o: 1, max: 0.5 }));
  }
  function drawPool(o, front) { // et plaskebasseng: her er det lov å plaske, sier bildet
    const w = o.w, base = o.y + o.h, busy = o.st === 2 || o.st === 1; if (!front) { put(pic('lekeskilt', 46, 46, c => playSign(c, 23)), o.x + w / 2 - 23, base - 128 + sway(o.x, 1.5)); ctx.beginPath(); ctx.moveTo(o.x + w / 2, base - 82); ctx.lineTo(o.x + w / 2, base - 20); ink(ctx, 7); ctx.beginPath(); ctx.moveTo(o.x + w / 2, base - 82); ctx.lineTo(o.x + w / 2, base - 20); ink(ctx, 2.8, GULL); ctx.beginPath(); ctx.ellipse(o.x + w / 2, base - 20, w / 2 - 8, 8, 0, 0, T); fill(ctx, VANN, 3.6); return; }
    put(pic(`basseng${w}`, w, 24, c => { for (const [y, f] of [[12, '#7FC8E8'], [1, HVIT]]) { box(c, 0, y, w, 13, 6.5, f, 3.8); c.save(); c.beginPath(); c.roundRect(0, y, w, 13, 6.5); c.clip(); c.fillStyle = y > 5 ? '#fff' : ROSA; c.globalAlpha = 0.85; for (let x = 12; x < w; x += 34) disc(c, x, y + 6.5, 3.2, c.fillStyle); c.restore(); } }), o.x, base - 24);
    if (busy && !still && Math.random() < dt * 26) emit(2, () => ({ x: o.x + rnd(14, w - 14), y: base - 24, vx: rnd(-90, 90), vy: rnd(-330, -150), g: 780, r: rnd(3, 6), c: VANN, o: 1, max: 0.75 }));
  }

  // ---------------------------------------------------------------- brett 20: reprisene og klokkene
  function drawEcho(o) {
    if (!o.st) return; const p = headOf(o.who) || v.players[o.who]; if (!p) return; const q = since(o), u = t - q.at, a = (o.st === 1 ? clamp(u / 0.5) : o.st === 3 ? 1 - clamp(u / 0.66) : 1), mine = p.id === meId, x = o.x + (o.w || PW) / 2, y = o.y + (o.h || PH);
    const L = seen.get('e' + o.id) || { x: o.x, y: o.y, face: 1 }; if (Math.abs(o.x - L.x) > 0.3 && Math.abs(o.x - L.x) < 30) L.face = o.x > L.x ? 1 : -1; const go = Math.abs(o.x - L.x) > 0.3, air = Math.abs(o.y - L.y) > 0.4; L.x = o.x; L.y = o.y; seen.set('e' + o.id, L);
    see(a * 0.86, () => at(x, y, () => put(pic(`reprise${p.char}${mine ? 1 : 0}`, 60, 70, c => { drawChar(c, p.char, 12, 26, PW, PH, { t: 26.05 - (p.char * 0.7 % 2.6), face: 1, hat: false, mien: MIENER.sov, ring: mine ? YE : '#FFFDF7' }); // nattskjorta: hvit, med et hjerte på lomma
      c.beginPath(); c.moveTo(15, 53); c.quadraticCurveTo(30, 57, 45, 53); c.lineTo(48.5, 63); c.quadraticCurveTo(30, 68, 11.5, 63); c.closePath(); fill(c, HVIT, 2.8); heart(c, 37, 59, 2.4, ROSA); natthue(c, p.char, 30, 66, PH, 0); }, 3), -30, -66), !still && go ? Math.sin(t * 15) * 0.06 : 0, L.face, air ? 1.04 : 1));
    see(a * 0.9, () => { const r = 30, U = clamp((o.u || 0) / 100); ctx.beginPath(); ctx.arc(x, y - 20, r, 0, T); ink(ctx, 2, 'rgba(255,255,255,.6)'); ctx.beginPath(); ctx.arc(x, y - 20, r, -Math.PI / 2 + U * T, T - Math.PI / 2); ink(ctx, mine ? 6.5 : 5.5); ctx.beginPath(); ctx.arc(x, y - 20, r, -Math.PI / 2 + U * T, T - Math.PI / 2); ink(ctx, mine ? 3.4 : 2.6, mine ? YE : HVIT); });
  }
  function drawBell(o) { // resepsjonsklokke. Den som ikke trengs lenger, heises opp i snora si
    const gone = glide('kl' + o.id, o.st === 3 ? 1 : 0, 2.4), on = o.on || o.st === 2, q = since(o, 'on'), u = t - Math.max(q.at, since(o).at), x = o.x + o.w / 2, y = o.y + o.h - gone * 460, ring = on && u < 0.7 && !still ? Math.sin(u * 40) * 0.12 * (0.7 - u) : 0; if (gone > 0.98) return; if (gone > 0.02) { ctx.beginPath(); ctx.moveTo(x, y - 700); ctx.lineTo(x, y - 28); ink(ctx, 5.6); ctx.beginPath(); ctx.moveTo(x, y - 700); ctx.lineTo(x, y - 28); ink(ctx, 2.2, HVIT); }
    if (on) shine(x, y - 14, 44, 0.8); const w = Math.max(34, o.w); at(x, y, () => { put(pic(`klokke${w}${on ? 1 : 0}`, w, 32, c => { const m = w / 2; c.beginPath(); c.moveTo(m - 4, on ? 6 : 1); c.lineTo(m + 4, on ? 6 : 1); c.lineTo(m + 4, 12); c.lineTo(m - 4, 12); c.closePath(); fill(c, HVIT, 3); c.beginPath(); c.moveTo(2, 26); c.quadraticCurveTo(3, 8, m, 8); c.quadraticCurveTo(w - 3, 8, w - 2, 26); c.closePath(); fill(c, on ? '#FFE27A' : GULL, 3.8); c.globalAlpha = 0.7; c.beginPath(); c.moveTo(8, 21); c.quadraticCurveTo(9, 13, 15, 12); ink(c, 2.6, '#FFF6D8'); c.globalAlpha = 1; box(c, 0, 25, w, 7, 3, '#8F80B8', 3.4); kind(c, m, 19, 0.66, on ? 'kos' : 'glad'); }), -w / 2, -32); }, ring);
    if (on && u < 0.5 && !still) { for (const e of [-1, 1]) { ctx.beginPath(); ctx.arc(x, y - 16, 26 + u * 40, e < 0 ? 2.7 : -0.5, e < 0 ? 3.7 : 0.5); see(1 - u * 2, () => ink(ctx, 4, '#fff')); } }
  }

  // ---------------------------------------------------------------- pynt, plater og døra
  const PYNTpic = (kind, x, y, w, h, o = {}, key = '') => put(pic(`p_${kind}${w}x${h}${key}`, w, h, c => PYNT[kind](c, w, h, o), 12), x, y);
  function drawPynt(o, name) { // samme tegning enten den er i decor eller er en rad
    const q = o.id ? since(o, 'off') : { at: -9 }, u = t - q.at, on = o.id && u < 0.4 && !still ? back(u / 0.4) : 1, x = o.x + o.w / 2, y = o.y + o.h, m = o.id && call('stay', x, 620) < 1.6 ? 'lei' : '';
    if (name === 'puter') return drawPillows(o, still ? 1 : ut(u / 0.7)); if (name === 'portretter') return drawPortraits(o); if (name === 'vinduer') return drawWindows(o); if (name === 'vindu') return drawWindow(o); if (name === 'brakett') return bracket(o.x, o.y); if (name === 'skilt') return drawSign(o); if (!PYNT[name]) return;
    const n = o.n ?? Math.round(o.x / 40), key = name === 'flaske' ? n % 4 : name === 'lenestol' ? m : ''; at(x, y, () => PYNTpic(name, -o.w / 2, -o.h, o.w, o.h, { ...o, n, mood: m }, key), 0, 2 - on, on);
  }
  function drawSign(o) { // badeskiltet. Når nøkkelen er løs, snur det: løp!
    const c = call('skilt', o.x, 1e9), ok = o.st === 3 || c < 98, u = clamp(c / 0.6), r = Math.min(o.w, o.h) / 2, half = u < 1 && !still ? Math.abs(Math.cos(u * Math.PI)) : 1, front = u < 0.5 ? false : ok, x = o.x + o.w / 2; rope(x, o.y - 60, o.y + 4); at(x, o.y + r, () => put(pic(`badeskilt${r}${front ? 1 : 0}`, 2 * r, 2 * r, c2 => noRunSign(c2, r, front), 6), -r, -r), sway(1, 0.02), Math.max(0.06, half), 1);
  }
  function drawWindow(o) { // det høye vinduet i enden av trappa. Senga har egen nøkkel
    const open = glide('vindu' + o.x, call('vindu', o.x, 1e9) < 98 || v.objects.some(b => b.type === 'bed' && b.st === 4 && b.x + b.w > o.x - 30) ? 1 : 0, 12), { x, y, w, h } = o; put(pic(`vindusramme${w}x${h}`, w, h, c => { box(c, 0, 0, w, h, [w / 2, w / 2, 0, 0], GULL, 4); box(c, 8, 8, w - 16, h - 8, [w / 2, w / 2, 0, 0], '#7282BF', 3); c.save(); c.beginPath(); c.roundRect(8, 8, w - 16, h - 8, [w / 2, w / 2, 0, 0]); c.clip(); for (let i = 0; i < 26; i++) disc(c, 8 + hash(i) * (w - 16), 8 + hash(i + 40) * h, 1.4 + hash(i + 8) * 1.4, '#fff'); c.fillStyle = '#F4F7FF'; c.beginPath(); c.moveTo(0, h); c.lineTo(0, h * 0.62); c.quadraticCurveTo(w * 0.4, h * 0.5, w, h * 0.6); c.lineTo(w, h); c.fill(); c.restore(); }), x, y);
    for (const e of [-1, 1]) at(e < 0 ? x + 8 : x + w - 8, y, () => put(pic(`karm${w}x${h}${e}`, w / 2 - 8, h, (c, a) => { const l = e < 0 ? 0 : -a; c.translate(l + (e > 0 ? a : 0), 0); c.beginPath(); if (e < 0) { c.moveTo(1, h); c.lineTo(1, h * 0.32); c.quadraticCurveTo(4, 12, a - 1, 10); c.lineTo(a - 1, h); } else { c.moveTo(a - 1, h); c.lineTo(a - 1, h * 0.32); c.quadraticCurveTo(a - 4, 12, 1, 10); c.lineTo(1, h); } c.closePath(); c.globalAlpha = 0.32; fill(c, '#DDEBFF'); c.globalAlpha = 1; ink(c, 9); ink(c, 4, HVIT); for (const q of [0.45, 0.72]) { line(c, 8, IN, 3, h * q, a - 3, h * q); line(c, 3.6, HVIT, 3, h * q, a - 3, h * q); } }), e < 0 ? 0 : -(w / 2 - 8), 0), 0, 1 - open * 0.84, 1);
  }
  const ICONS = { h_lysekrone: c => chandelier(c, 64, 46, 'glad'), h_strykejern: c => iron(c, 62, 46, 'glad'), h_vifte: c => { for (const e of [-1, 1]) { c.beginPath(); c.ellipse(32 + e * 17, 23, 15, 6, 0, 0, T); fill(c, '#F6D9AE', 4); } disc(c, 32, 23, 12, GULL, 4); kind(c, 32, 23, 0.7); }, h_teppe: c => { brassSpikes(c, 60, 34, 'glad'); }, h_press: c => press(c, 62, 46, 'glad', 'down'), h_bad: c => { for (const [x, y, r] of [[18, 30, 13], [40, 30, 14], [30, 17, 13], [52, 22, 8]]) disc(c, x, y, r, '#DDF4FC', 3.8); }, h_stovsuger: c => hoover(c, 64, 42, 'glad'), h_spyling: c => { c.translate(4, -2); c.scale(0.4, 0.4); duckHead(c, 'fram', 'glad'); }, h_gulv: c => { box(c, 6, 8, 52, 34, 6, '#5F558F', 4.5); line(c, 5, '#fff', 32, 15, 32, 33); line(c, 5, '#fff', 23, 25, 32, 34, 41, 25); }, h_klem: c => heart(c, 32, 24, 19, PK, 4.5) };
  const icon = cause => pic('ikon' + cause, 64, 48, c => ICONS[cause](c), 6);
  function drawPortraits(o) { // resepsjonen husker dere. Ett bilde av hver, og det dere oftest ble tatt av
    const n = v.players.length, cols = Math.min(5, n), rows = Math.ceil(n / 5), w = 62, h = 70, gx = Math.min(24, (o.w - cols * w) / Math.max(1, cols)), x0 = o.x + o.w / 2 - (cols * (w + gx) - gx) / 2;
    v.players.forEach((p, i) => { const x = x0 + (i % 5) * (w + gx), y = o.y + Math.floor(i / 5) * (h + 18); at(x + w / 2, y - 6, () => put(pic(`portrett${p.char}${p.id === meId ? 1 : 0}`, w, h, c => { box(c, 0, 0, w, h, 8, p.id === meId ? YE : GULL, 4); box(c, 7, 7, w - 14, h - 14, 5, '#E7DDF5', 3.2); snack(c, p.char, w / 2, h / 2 + 5, 19); natthue(c, p.char, w / 2, h / 2 + 24, 38, 0); }), -w / 2, 6), sway(i * 3, 0.02)); const cause = typeof p.top === 'number' ? IDS4[p.top] : p.top || p.topp; if (cause && ICONS[cause]) { disc(ctx, x + w - 4, y + h - 4, 15, HVIT, 3.4); const s = icon(cause); ctx.drawImage(s.cv, x + w - 17, y + h - 14, 26, 20); } }); return rows;
  }
  function drawWindows(o) { // vinduene i korridoren ut. Reprisene står i dem og vinker
    const w = 78, h = Math.min(o.h, 118), n = Math.max(1, Math.floor(o.w / 200)); for (let i = 0; i < n; i++) { const x = o.x + o.w * (i + 0.5) / n; if (x < cam.x - W / 2 / z - 60 || x > cam.x + W / 2 / z + 60) continue; const p = v.players[i % v.players.length];
      put(pic(`vinkevindu${h}`, w, h, c => { box(c, 0, 0, w, h, [w / 2, w / 2, 4, 4], GULL, 4); box(c, 7, 7, w - 14, h - 13, [w / 2, w / 2, 3, 3], '#8593CC', 3); c.fillStyle = '#F4F7FF'; c.beginPath(); c.roundRect(8.5, h * 0.62, w - 17, h * 0.38 - 8, 3); c.fill(); }), x - w / 2, o.y); if (p) see(0.85, () => at(x, o.y + h - 9, () => { put(pic(`vinker${p.char}`, 60, 70, c => { drawChar(c, p.char, 12, 26, PW, PH, { t: 1, face: 0, hat: false, mien: MIENER.jubel }); natthue(c, p.char, 30, 66, PH, 0); }, 3), -30, -66); at(20, -26, () => put(pic('vinkehand', 40, 48, c => hanske(c, 20, 26, 0.4), 2), -20, -30), still ? 0.2 : Math.sin(t * 9 + i) * 0.45); }, sway(i, 0.05, 5))); }
  }
  function drawPillows(o, up) { // den store forbedringen: puter til livet, overalt
    const s = pic('puter', 168, 58, c => { const L = [[-10, 20, 56, 36, '#F9D3DC'], [38, 14, 58, 38, HVIT], [90, 20, 56, 36, '#D5C6F0'], [132, 13, 56, 40, '#FFEBB8'], [12, 32, 60, 36, HVIT], [68, 32, 58, 36, '#CFEBDD'], [120, 33, 58, 34, HVIT]]; for (const [x, y, w, h, f] of L) { c.save(); c.translate(x, y); PYNT.pute(c, w, h, { farge: f }); c.restore(); } }, 6), a = Math.max(o.x, cam.x - W / 2 / z - 170), b = Math.min(o.x + o.w, cam.x + W / 2 / z); ctx.save(); ctx.beginPath(); ctx.rect(o.x, o.y - 40, o.w, o.h + 42); ctx.clip(); for (let x = o.x + Math.floor((a - o.x) / 160) * 160; x < b; x += 160) put(s, x - 4, o.y + o.h - 44 + (1 - up) * 70 - (up < 1 ? 0 : 0) + (hash(x) * 4)); ctx.restore();
  }
  function drawPlate(o) { // løftet: en messingplate med løper, i to snorer
    if ((o.skin || def(o).skin) === 'nebb') return; const top = Math.max(roof(o, o.x + o.w / 2, Math.min(def(o).y ?? o.y, o.y)), cam.y - H / 2 / z - 30); if (def(o).snor !== false) for (const x of [o.x + 9, o.x + o.w - 9]) rope(x, top, o.y + 4, true);
    put(pic(`plate${o.w}x${o.h}`, o.w, Math.max(16, o.h), (c, w, h) => { box(c, 0, 1, w, h - 1, 6, GULL, 4); box(c, 1, -2, w - 2, 9, [5, 5, 1, 1], F.carpet, 3.6); if (w > 60 && h > 14) heart(c, w / 2, h * 0.68, 3.6, ROSA, 2); }), o.x, o.y); const pips = o.need > 1 && o.have !== undefined; if (pips) badge(o.have || 0, o.need, sc, o.x + o.w / 2, o.y + o.h + 8);
  }
  const door = { at: -99, was: true }, blind = () => v.w && v.w.blind >= 0 && v.w.blind === me.seat;
  function drawDoor(d) { // i nattlue, og tramper litt med den ene røde skoen. Øynene følger den nærmeste
    if (!d) return; if (blind()) { door.was = false; return; } if (!door.was) { door.was = true; door.at = t; } const fade = clamp((t - door.at) / 0.9), shy = t - door.at < 3;
    let b = null, r = 900; for (const p of v.players) if (!p.done && !p.away) { const q = Math.hypot(p.x + 18 - d.x - d.w / 2, p.y - d.y); if (q < r) { r = q; b = p; } } const x = d.x + d.w / 2, y = d.y + d.h, lx = glide('dorx', b ? clamp((b.x + 18 - x) / 160, -1, 1) : 0, 7), ly = glide('dory', b ? clamp((b.y - d.y) / 160, -1, 1) : 0, 7), near = b && r < 230;
    if (d.open) shine(x, y - 40, 96, 0.8 + sway(1, 0.06)); see(fade, () => {
      const tap = still || d.open ? 0 : Math.max(0, Math.sin(t * 7)) * (t % 3.4 < 1.9 ? 1 : 0); for (const e of [-1, 1]) { const f = e > 0 ? tap : 0; line(ctx, 6.4, IN, x + e * 13, y - 14, x + e * 15, y - 5); at(x + e * 13 - 5, y - 1, () => { ctx.beginPath(); ctx.ellipse(8, -4, 11, 6, 0, 0, T); fill(ctx, RD, 3.6); ctx.beginPath(); ctx.moveTo(3, -6.5); ctx.lineTo(8, -7.5); ink(ctx, 2.2, '#FF9A8E'); }, -f * 0.42); }
      const o = glide('dorapen', d.open ? 0.86 : 0, 8), done = v.players.filter(p => p.done).length; filmDoor(ctx, x, y - 10, d.h - 10, t, { legs: 0, natt: 1, skjerf: 1, open: o, inni: 'lys', mood: d.open ? 'salig' : near ? 'glad' : 'stum', look: [lx, ly], blush: shy && door.at > 0 ? 1 : 0, squash: 1 + sway(2, 0.012, 2) });
      if (d.open) { const Y = d.y - 84 + sway(1, 3, 5); badge(done, v.players.length, sc, x, Y); ctx.beginPath(); ctx.moveTo(x - 9, Y + 36); ctx.lineTo(x + 9, Y + 36); ctx.lineTo(x, Y + 46); ctx.closePath(); ink(ctx, 5); fill(ctx, YE); }
    });
  }

  // ---------------------------------------------------------------- snacksene: borte, i søvn, i senga, og hvordan det gikk
  const seen = new Map(), falls = [];
  const cap = (char, x, y, a = 0, s = 1) => at(x, y, () => put(pic('natthue' + char, 60, 70, c => natthue(c, char, 30, 66, PH, 0), 3), -30, -66), a, s);
  function player(p, x, y, w, h, q, paint) {
    let s = seen.get(p.id); if (!s) seen.set(p.id, s = { away: !!p.away, woke: -9, x, y, lift: -9 });
    if (p.pose === 3) { // to hansker legger den som sover i senga, eller bærer den inn døra
      if (!s.up) { s.up = true; s.lift = t; } const u = still ? 1 : ut((t - s.lift) / 0.55), Y = y - (1 - u) * 210; s.away = false; see(still ? 1 : clamp((t - s.lift) * 8), () => { paint({ hat: false, mien: MIENER.sov }, x, Y, w, h); cap(p.char, x + w / 2, Y + h); }); for (const e of [-1, 1]) glove(x + w / 2 + e * 35, Y + 14, 'grip', { rot: Math.PI - e * 0.5, flip: -e, s: 0.82 }); return;
    }
    s.up = false; if (p.away) { s.away = true; return; } if (s.away) { s.away = false; s.woke = t; for (let i = 0; i < 1; i++) emit(7, i => ({ x: x + w / 2 + rnd(-14, 14), y: y + h - 6, vx: rnd(-90, 90), vy: rnd(-150, -40), g: 320, r: rnd(3, 5), c: ['#fff', LILLA, KINN][i % 3], o: 1, max: 0.5 })); }
    s.x = x; s.y = y; const u = t - s.woke, bed = p.pose === 1, sleepy = !!p.nap || !!bed, up = u < 0.42 && !still ? back(u / 0.42) : 1, hop = u < 0.42 && !still ? Math.sin(u / 0.42 * Math.PI) * 16 : 0; if (up !== 1) { const H2 = h * up, W2 = w * (2 - up); x += (w - W2) / 2; y += h - H2 - hop; w = W2; h = H2; }
    if (p.pose === 2 && v.objects.some(o => o.skin === 'gardin')) { const q = still ? 0 : Math.sin(t * 6.3 + p.char) * 0.05; paint({ mien: (t * 1.1 + p.char * 0.37) % 2 < 1 ? MIENER.knip : MIENER.jubel }, x + w * q / 2, y - h * (0.05 - q), w * (1 - q), h * (1.05 - q)); return; }
    if (p.soap) { const k = 1 + sway(p.char, 0.05, 14); paint({ mien: MIENER.gisp }, x, y, w, h); see(0.95, () => at(x + w / 2, y + h / 2, () => put(pic('boble', 72, 72, c => { c.beginPath(); c.arc(36, 36, 33, 0, T); c.fillStyle = 'rgba(230,248,255,.34)'; c.fill(); ink(c, 5); ink(c, 2.6, '#fff'); c.beginPath(); c.arc(36, 36, 25, 3.5, 4.6); ink(c, 5, '#fff'); disc(c, 53, 52, 3.4, '#fff'); }), -36, -36), 0, k, 2 - k)); if (!still && Math.random() < dt * 26) emit(1, () => ({ x: x + rnd(0, w), y: y - 4, vx: rnd(-40, 40), vy: rnd(-90, -20), r: rnd(3, 7), c: '#F1FAFF', o: 1, max: 0.6 })); return; } // såpeglatt: sklir gjennom alt
    if (!sleepy) { const own = () => paint(u < 0.9 ? { hat: false } : undefined, x, y, w, h); own(); if (p.id === meId && !p.done) mine = { x: x + w / 2, own }; if (u < 1.1) { const a = clamp((u - 0.75) / 0.35); see(1 - a, () => cap(p.char, x + w / 2 + a * 14, y + h - a * 40, a * 0.9)); } return; } // våkner med nattlua på, og så flyr den av
    const inn = bed || lying(p), Y = inn ? y - 9 : y; paint({ hat: false, ...(p.nap ? { mien: MIENER.sov } : {}) }, x, Y, w, h); cap(p.char, x + w / 2, Y + h); if (inn) quilt(p); // under teppet løftes den litt, så ansiktet aldri er dekket
    if (p.nap) zed(x + w * 0.8, y - 6, p.char);
  }
  const lying = p => v.objects.some(o => o.type === 'bed' && !o.off && Math.abs(p.y + PH - o.y) < 4 && p.x + 18 > o.x && p.x + 18 < o.x + o.w);
  const FLAT = { h_lysekrone: 1, h_strykejern: 2, h_press: 1 };
  function drawFalls() { // hva som skjedde der det skjedde. Snacksen selv er alt på vei opp av senga
    for (let i = falls.length - 1; i >= 0; i--) {
      const f = falls[i], u = (t - f.t) / 1.15; if (u >= 1 || u < 0) { falls.splice(i, 1); continue; } const a = clamp((1 - u) * 3), x = f.x + PW / 2, y = f.y + PH, U = still ? 0.5 : u, dizzy = c => { for (const d of [-17, 17]) { c.beginPath(); for (let j = 0; j <= 14; j++) { const r = j * 0.62, g = j * 0.8; c[j ? 'lineTo' : 'moveTo'](d + Math.cos(g) * r, Math.sin(g) * r); } c.lineWidth = 3.4; c.strokeStyle = IN; c.stroke(); } c.beginPath(); c.ellipse(0, 15, 5, 4, 0, 0, T); c.fillStyle = '#B3262F'; c.fill(); c.lineWidth = 3; c.stroke(); };
      const it = (X, Y, rot, sx, sy, mien = dizzy) => at(X, Y, () => drawChar(ctx, f.char, -PW / 2, -PH, PW, PH, { t: 1, face: 0, air: true, mien }), rot, sx, sy);
      see(a, () => {
        const flat = FLAT[f.cause]; if (flat) { const s = flat === 2 ? 0.2 : 0.3, b = clamp(U * 9), wob = Math.sin(U * 30) * 0.05 * (1 - U); it(x, y, 0, mix(1, 1.55, b), mix(1, s, b) + wob); for (let j = 0; j < 3; j++) { const g = t * 4 + j * T / 3; at(x + Math.cos(g) * 24, y - 24 + Math.sin(g) * 5, () => put(pic('stjerne', 16, 16, c => { c.beginPath(); for (let q = 0; q < 10; q++) { const e = q / 10 * T - T / 4, r = q % 2 ? 3.4 : 7.4; c.lineTo(8 + Math.cos(e) * r, 8 + Math.sin(e) * r); } c.closePath(); fill(c, YE, 2.8); }), -8, -8)); } }
        else if (f.cause === 'h_vifte') it(x + Math.sin(U * 26) * 34 * (1 - U * 0.4), y - 20 + Math.cos(U * 26) * 8 - U * 26, U * 26, 0.9 - U * 0.3, 0.9 - U * 0.3); else if (f.cause === 'h_teppe') it(x + Math.sin(U * 17) * 60 * U, y - Math.sin(U * 2.6) * 110, U * 19, 1 - U * 0.6, 1 - U * 0.6); // luften går ut
        else if (f.cause === 'h_stovsuger') it(x + U * 40, y, 0.5 * U, 1 + U, Math.max(0.1, 1 - U * 1.2)); else if (f.cause === 'h_spyling') it(x - U * 90, y - Math.abs(Math.sin(U * 9)) * 26 * (1 - U), -U * 12, 1, 1); else if (f.cause === 'h_gulv') it(x, y + U * U * 150, U * 5, 1 - U * 0.5, 1 - U * 0.5);
        else if (f.cause === 'h_klem') { it(x, y, 0, 0.8, 1.08, MIENER.knip); for (let j = 0; j < 4; j++) heart(ctx, x + (j - 1.5) * 15 + Math.sin(U * 6 + j) * 5, y - 46 - ((U * 60 + j * 13) % 56), 5.5, j % 2 ? PK : RD, 3); }
        else { const s = pic('boble', 60, 60, c => { c.globalAlpha = 0.4; disc(c, 30, 30, 27, '#DDF4FC'); c.globalAlpha = 1; c.beginPath(); c.arc(30, 30, 27, 0, T); ink(c, 3, '#fff'); c.beginPath(); c.arc(30, 30, 20, 3.4, 4.6); ink(c, 4, '#fff'); }); const Y = Math.min(y - 20, f.y) - U * 96, X = x + Math.sin(U * 8) * 8; it(X, Y + 17, Math.sin(U * 5) * 0.2, 0.84, 0.84, MIENER.gisp); put(s, X - 30, Y - 34); }
      });
      if (f.bed && u > 0.05 && u < 0.5 && !still) { const q = (u - 0.05) / 0.45; for (let j = 0; j < 5; j++) { const g = clamp(q - j * 0.05), X = mix(x, f.bed.x + 80, ut(g)), Y = mix(y - 20, f.bed.y - 20, ut(g)) - Math.sin(g * Math.PI) * 90; see((1 - q) * 1.4 - j * 0.12, () => disc(ctx, X, Y, 6 - j, j ? '#FFF3B8' : YE, j ? 0 : 3)); } } // og en stjernehale bort til senga
      const s = tag('+1', false), g = 1.15 / z; see(clamp(u * 8) * a, () => ctx.drawImage(s.cv, x + 16, y - 52 - ut(u) * 22, s.w * g, s.h * g));
    }
  }

  // ---------- hendelser ----------
  const burst = (x, y, n, cols, sp = 220, star = 0) => emit(n, i => ({ x, y, vx: Math.cos(i / n * T + 0.3) * rnd(0.5, 1) * sp, vy: Math.sin(i / n * T + 0.3) * rnd(0.5, 1) * sp - 60, g: 480, r: rnd(3, 5.5), c: cols[i % cols.length], o: 1, max: rnd(0.4, 0.75), k: star && i % 2 }));
  const dust = (x, y, n, wide, f = '#F3EEFB') => emit(n, i => ({ x: x + (i % 2 ? 1 : -1) * rnd(4, wide), y, vx: (i % 2 ? 1 : -1) * rnd(40, 170), vy: rnd(-80, -10), r: rnd(4, 8), c: f, max: 0.45 }));
  const splash = (x, y, n = 14, wide = 20) => emit(n, () => ({ x: x + rnd(-wide, wide), y, vx: rnd(-130, 130), vy: rnd(-340, -130), g: 820, r: rnd(3.5, 7.5), c: Math.random() < 0.5 ? VANN : '#fff', o: 1, max: 0.85 }));
  function events() {
    for (const e of v.events || []) {
      const { type } = e, p = e.who !== undefined && headOf(e.who), x = e.x ?? p?.x ?? 0, y = e.y ?? p?.y ?? 0; calls.set(type, { x, y, t, e });
      if (type === 'stay') { const s = p && seen.get(p.id), X = e.x !== undefined ? e.x - PW / 2 : s ? s.x : 0, Y = e.y !== undefined ? e.y - PH : s ? s.y : 0; if (p) { falls.push({ char: p.char, x: X, y: Math.min(Y, v.height - 60), t, cause: e.cause, bed: v.objects.find(o => o.id === v.bed) }); if (falls.length > 10) falls.shift(); } if (e.cause === 'h_bad') splash(X + 18, Math.min(Y + 34, v.height - 20)); else if (FLAT[e.cause]) dust(X + 18, Y + 38, 8, 30); else burst(X + 18, Y + 20, 8, ['#fff', YE, KINN], 190, 1); }
      else if (type === 'fikset' || type === 'stol' || type === 'puter') burst(x, y, 14, [YE, '#fff', PK], 300, 1); else if (type === 'plask') splash(x, y, 18, 60); else if (type === 'parkert') burst(x, y, 6, [GULL, '#fff'], 150); else if (type === 'vindu') { burst(x, y, 20, ['#fff', '#DDEBFF', '#C6D3F0'], 420); dust(x, y + 40, 10, 50, '#fff'); }
      else if (type === 'slam' || type === 'press') dust(x, y + 20, 9, 46); else if (type === 'spyl') splash(x, y + 20, 16, 16); else if (type === 'reprise') burst(x, y, 9, ['#fff', LILLA], 170, 1); else if (type === 'klokke') burst(x, y - 14, 7, [YE, '#fff'], 190, 1); else if (type === 'klem') emit(8, i => ({ x: x + rnd(-30, 30), y: y + rnd(-20, 20), vx: rnd(-80, 80), vy: rnd(-160, -60), r: rnd(4, 7), c: i % 2 ? PK : KINN, o: 1, max: 0.8 }));
      else if (type === 'spring') emit(8, i => ({ x: x + rnd(-18, 18), y, vx: rnd(-90, 90), vy: rnd(-260, -90), g: 500, r: rnd(2.5, 4.5), c: i % 2 ? LILLA : '#fff', o: 1, max: 0.5 })); else if (type === 'felle') dust(x, y, 8, 26);
    }
  }

  // ---------- visningen uten ord: en hvit hanske fører en papirsnack på en pinne ----------
  // Står du stille mens visningen går, ser kameraet litt framover sammen med den, så langt skjermen rekker
  function followDemo(add, who) {
    const d = v.demo, K = d && d[0] >= 0 && plan.demos[d[0]]?.keys; if (!K || Math.abs(who.vx) > 5) return; const a = sim - d[1], i = K.findIndex(k => k[0] > a), x = i > 0 ? mix(K[i - 1][1], K[i][1], (a - K[i - 1][0]) / Math.max(1, K[i][0] - K[i - 1][0])) * 40 : 0;
    if (i > 0) add(clamp(x, who.x - 600, who.x + 600), who.y, 30, PH);
  }
  function drawDemo() {
    const d = v.demo; if (!d || !(d[0] >= 0) || !plan.demos[d[0]]) return; const K = plan.demos[d[0]].keys || []; if (K.length < 2) return; const tile = 40, a = sim - d[1], end = K[K.length - 1][0]; if (a < -30 || a > end + 30) return;
    let i = 0; while (i < K.length - 2 && a >= K[i + 1][0]) i++; const A = K[i], B = K[i + 1], u = clamp((a - A[0]) / Math.max(1e-6, B[0] - A[0])), pose = A[3] || 'walk', arc = pose === 'jump' ? Math.sin(u * Math.PI) * 74 : 0, x = mix(A[1], B[1], u) * tile, y = mix(A[2], B[2], pose === 'fall' ? u * u : u) * tile - PH - arc, walk = pose === 'walk' && B[1] !== A[1], me0 = v.players.find(p => p.id === meId), char = me0 ? me0.char : 8, fade = clamp(Math.min((a - K[0][0]) / 18 + 0.3, (end - a) / 18 + 1)), rot = still ? 0 : walk ? Math.sin(a * 0.24) * 0.1 : pose === 'fall' ? u * 5 : sway(1, 0.03, 3), way = B[1] < A[1] ? -1 : 1;
    see(fade, () => { const hx = x - way * 26, hy = y + 34; line(ctx, 7.4, IN, x, y - 14, hx, hy); line(ctx, 3, '#E3C08C', x, y - 14, hx, hy); at(x, y - 20, () => put(pic(`papir${char}${pose === 'sleep' ? 1 : 0}`, 64, 76, c => { const q = pose === 'sleep' ? { mien: MIENER.sov } : {}; drawChar(c, char, 14, 26, PW, PH, { t: 1, face: 0, ring: '#FFFFFF', hat: pose !== 'sleep', ...q }); c.globalCompositeOperation = 'source-atop'; c.fillStyle = 'rgba(255,255,255,.34)'; c.fillRect(-9, -9, 90, 99); c.globalCompositeOperation = 'source-over'; if (pose === 'sleep') natthue(c, char, 32, 66, PH, 0); }), -32, -46), rot, way, pose === 'sit' ? 0.86 : 1); at(hx, hy, () => put(pic('hanskegrip', 64, 78, c => hanske(c, 32, 42, 0.62, { pose: 'grip' }), 2), -32, -39), -way * 0.5, way); });
  }

  // ---------------------------------------------------------------- det render.js kaller
  const FRONT = { gelender: 1, puter: 1, forheng: 1 }, BEHIND = { vindu: 1, vinduer: 1, portretter: 1, skilt: 1, speil: 1, parasoll: 1, stol: 1 };
  const near = (x0, x1, m = 120) => o => !o.off && o.x < x1 + m && o.x + o.w > x0 - m;
  const pynt = (list, on, test) => { for (const o of list) { const name = o.kind || o.skin; if (test(name, o) && on({ ...o, w: o.w || 40 })) drawPynt(o, name); } };
  const isThing = o => o.type === 'ting' || o.type === 'pynt';
  const loose = () => v.objects.filter(o => isThing(o)).map(o => (o.kind ? o : { ...o, kind: o.skin }));
  function low() { // hvor langt ned på skjermen man ser bakgrunnen, når gulvet er tett fra kant til kant
    let x = cam.x - W / 2 / z, y = -1e9; const x1 = cam.x + W / 2 / z, y1 = Math.min(v.height, cam.y + H / 2 / z) - 1, S = v.solids.filter(s => s.kind !== 'choco' && s.kind !== 'thin' && s.y + s.h >= y1 && s.y < y1).map(s => [s.x <= 0 ? -1400 : s.x, s.x + s.w >= v.width ? v.width + 1400 : s.x + s.w, s.y]).sort((a, b) => a[0] - b[0]);
    for (const [a, b, top] of S) { if (b <= x || a >= x1) continue; if (a > x + 0.5) return H; x = Math.max(x, b); y = Math.max(y, top); } return x >= x1 ? Math.ceil((y + 14 - cam.y) * z + H / 2) : H;
  }
  return {
    is: view => view.mock ? !!view.mock.hotel : LEVELS[view.level]?.world === 4,
    tall: () => (v.mock ? 0 : LEVELS[v.level].tall),          // brett der noe viktig henger høyt, vises litt lenger fra på en telefon
    begin(view, time, step, id) { v = view; mine = null; ctx.globalAlpha = 1; t = time; dt = step; meId = id; still = calmly.matches; sim = view.simTick ?? view.tick; const s = size(); W = s.W; H = s.H; dpr = s.dpr; theme = v.mock ? v.mock.theme || 0 : ((v.level % 5) + 5) % 5; F = FLOORS[theme]; me = seer(v, meId); shown = 0; readLevel(); readGround(); },
    events,
    background() {
      rezoom(); hall.draw(ctx, theme, cam, W, H, dpr, t, still, low()); const X = (plan.out - cam.x) * z + W / 2; if (X < W) { // utendørs: natt, og det snør
        const x = Math.max(0, X), s = pic('natt', 8, 256, c => { const g = c.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#3A4684'); g.addColorStop(0.6, '#7284C4'); g.addColorStop(1, '#C3CFF0'); c.fillStyle = g; c.fillRect(0, 0, 8, 256); }, 0, 1); ctx.drawImage(s.cv, x, 0, W - x, H); ctx.fillStyle = '#FFF1D6'; ctx.beginPath(); for (let i = 0; i < 30; i++) { const a = hash(i + 3) * W, b = hash(i + 50) * H * 0.6; if (a > x + 4) { ctx.moveTo(a + 1.4, b); ctx.arc(a, b, 1.4, 0, T); } } ctx.fill();
        const g = pic('bakker', 700, 230, c => { const hill = (f, y, a, b) => { c.beginPath(); c.moveTo(0, 230); c.lineTo(0, y); for (let i = 0; i <= 28; i++) c.lineTo(i * 25, y + Math.sin(i / 28 * T * a) * b); c.lineTo(700, 230); c.closePath(); fill(c, f); }; // åser og grantrær med snø på, der ute
          hill('#8492CF', 70, 1, 26); hill('#A3AFE0', 112, 2, 17); for (const [x, y, q] of [[60, 150, 1.1], [112, 158, 0.8], [290, 140, 1], [410, 156, 1.35], [462, 160, 0.85], [610, 148, 1.1]]) { c.save(); c.translate(x, y); c.scale(q, q); box(c, -4, 0, 8, 14, 1, '#6A6796'); for (const [a, b] of [[0, 30], [-22, 24], [-42, 17]]) { poly(c, '#5E74A8', 0, -b, a, 0, a - 36, b, a); c.beginPath(); c.moveTo(0, a - 36); c.lineTo(-b * 0.56, a - 16); c.quadraticCurveTo(-b * 0.25, a - 22, 0, a - 15); c.quadraticCurveTo(b * 0.25, a - 22, b * 0.56, a - 16); c.closePath(); fill(c, '#F4F7FF'); } c.restore(); } hill('#CBD5F4', 172, 1, 9); }, 0, 1.4), gw = 700 * Math.max(0.8, z * 0.8), gh = gw * 230 / 700, gy = low() - gh + 14; ctx.save(); ctx.beginPath(); ctx.rect(x, 0, W - x, H); ctx.clip(); for (let q = -((cam.x * z * 0.45) % gw + gw) % gw; q < W; q += gw) if (q + gw > x) ctx.drawImage(g.cv, q, gy, gw + 1, gh); ctx.restore();
        if (X > -20) { ctx.fillStyle = IN; ctx.fillRect(X - 9, 0, 18, H); ctx.fillStyle = HVIT; ctx.fillRect(X - 6, 0, 12, H); } }
    },
    ready() {},
    button: () => false, // knappene er de samme i hele spillet
    // bak gulvet: det som henger på veggen, og kjegla til badevakta. Så gulvet, og hullene i det
    ground(x0, x1) {
      const on = near(x0, x1), P = loose(); pynt(plan.decor, on, n => BEHIND[n]); pynt(P, on, n => BEHIND[n]); drawGround(x0, x1); for (const o of v.objects) if (inFloor(o) && on(o)) drawTrap(o);
    },
    door: d => drawDoor(d),
    glow() {}, // døra lyser selv
    back(x0, x1) {
      const on = near(x0, x1), O = v.objects.filter(there); pynt(plan.decor, on, n => !BEHIND[n] && !FRONT[n]); pynt(O.filter(o => isThing(o)), on, n => !BEHIND[n] && !FRONT[n]);
      for (const o of plan.objs) if (o.type === 'bed') for (const b of o.brackets || []) { const [x, y] = Array.isArray(b) ? b : [b.x, b.y ?? o.y + 40]; if (x > x0 - 200 && x < x1 + 200) { bracket(x + 8, y); at(x + 152, y, () => bracket(0, 0), 0, -1, 1); } }
      for (const o of O) if (o.type === 'hoveddor' && near(x0, x1, 200)(o)) drawFrontDoor(o); else if (o.type === 'klem') drawGlow(o);
      for (const o of O) if (o.type === 'pool' && on(o)) drawPool(o, false); for (const o of O) if (o.type === 'duck' && near(x0, x1, 600)(o)) { drawCone(o); drawDuck(o); } else if (o.type === 'jakt' && o.skin === 'and') drawHunt(o, false);
      for (const o of O) if (on(o)) { if (o.type === 'room') drawRoom(o); else if (o.type === 'belt') drawBelt(o); else if (o.type === 'rist') drawGrate(o); else if (o.type === 'kile' && glide('kile' + o.id, o.st === 3 ? 1 : 0) < 0.97) { const u = glide('kile' + o.id, o.st === 3 ? 1 : 0); at(o.x + o.w / 2, o.y + o.h, () => PYNTpic('kile', -o.w / 2, -o.h, o.w, o.h, { farge: o.color }, o.color || ''), 0, 1 + u * 0.2, Math.max(0.04, 1 - u)); } else if (o.type === 'bracket' || o.type === 'brakett') bracket(o.x + o.w / 2, o.y + o.h); }
      for (const o of O) if (on(o)) { if (o.type === 'spike') drawSpike(o); else if (o.type === 'pad') drawPad(o); else if (o.type === 'crumble') drawFold(o); else if (o.type === 'trap' && !inFloor(o) && o.kind !== 'curtain') drawTrap(o); else if ((o.type === 'klokke' || o.type === 'bjelle')) drawBell(o); }
      for (const o of O) if (o.type === 'bed' && on(o)) drawBed(o); for (const o of O) if (o.type === 'echo') drawEcho(o);
    },
    platform: drawPlate, player, water: drawWater,
    front(x0, x1) {
      const on = near(x0, x1), O = v.objects.filter(there); for (const o of O) if (o.type === 'pool' && on(o)) drawPool(o, true); for (const o of O) if (o.type === 'trap' && o.kind === 'curtain' && on(o)) drawTrap(o);
      for (const o of O) if (o.type === 'crusher' && near(x0, x1, 160)(o)) drawCrusher(o); for (const o of O) if ((o.type === 'chaser' || o.type === 'jakt')) { if (o.skin === 'gardin') { if (o.st === 1 || o.st === 2) { drawArms(o); if (mine && mine.x < o.x + o.w + 90) mine.own(); } } else if (o.skin === 'and') drawHunt(o, true); else if (on(o)) drawHoover(o); } for (const o of O) if (o.type === 'klem') { drawFarewell(o); if (mine && o.st === 1 && mine.x < o.x + o.w) mine.own(); }
      pynt(plan.decor, on, (n, o) => FRONT[n] && !(n === 'forheng' && thinned(o))); see(0.38, () => pynt(plan.decor, on, (n, o) => n === 'forheng' && thinned(o))); for (const f of late.splice(0)) f(); pynt(O.filter(o => isThing(o)), on, n => FRONT[n]); for (const o of O) if (o.type === 'crusher') drawWait(o); drawFalls(); drawDemo(); drawHands();
    },
    air() { const X = (plan.out - cam.x) * z + W / 2; if (X > W) return; ctx.save(); ctx.beginPath(); ctx.rect(Math.max(0, X), 0, W, H); ctx.clip(); ctx.beginPath(); for (let i = 0; i < 44; i++) { const w = W + 40, x = ((hash(i) * w + (still ? 0 : Math.sin(t * 0.8 + i) * 22) - cam.x * z * 0.7) % w + w) % w - 20, y = (hash(i + 9) * (H + 30) + (still ? 0 : t * (34 + hash(i + 4) * 30))) % (H + 30) - 15, r = 1.6 + hash(i + 3) * 2; ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, T); } ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.fill(); ctx.restore(); },
    // sist av alt, i skjermpiksler: pil til senga når den er utenfor bildet
    over() { const b = v.objects.find(o => o.type === 'bed' && o.id === v.bed && !def(o).fixed); if (!b) return; const X = (b.x + b.w / 2 - cam.x) * z + W / 2, Y = (b.y - cam.y) * z + H / 2; if (X > -30 && X < W + 30 && Y > -20 && Y < H + 30) return; const w = 54, h = 40, side = X < 0 ? -1 : X > W ? 1 : 0, x = side < 0 ? 24 + w / 2 : side > 0 ? W - 24 - w / 2 : clamp(X, 60, W - 60), top = side < 0 ? 222 : 128, y = side ? clamp(Y, top, Math.max(top, H - 190)) - 46 : Y < 0 ? 92 : H - 150, a = side ? (side < 0 ? Math.PI : 0) : Y < 0 ? -Math.PI / 2 : Math.PI / 2, push = 2 + sway(0, 2, 6);
      ctx.save(); ctx.translate(x + (side ? side * (w / 2 + push) : 0), y + (side ? 0 : (Y < 0 ? -1 : 1) * (h / 2 + push))); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(1, -10); ctx.lineTo(12, 0); ctx.lineTo(1, 10); ctx.closePath(); ink(ctx, 5); fill(ctx, HVIT); ctx.restore(); box(ctx, x - w / 2, y - h / 2, w, h, h / 2, HVIT, 3); const s = pic('minisseng', 160, 42, c => bedBack(c, 160, 'sov', true, false), 66, dpr); ctx.drawImage(s.cv, x - 41, y - 24, 82, 49); },
    // Kameraet: senga på brett 17 når den er i nærheten, og hodet til anda når hun er i nærheten
    frame(add, who) { if (!who) return; followDemo(add, who); for (const o of v.objects) { if (o.off) continue; const d = Math.abs(o.x + o.w / 2 - who.x - 18); if (o.type === 'bed' && o.id === v.bed && !def(o).fixed && d < 640) add(o.x, o.y - 40, o.w, 80); else if (o.type === 'duck' && d < 560) { add(o.x - 20, o.y - 60, o.w + 40, o.h + 60); if (def(o).hold && v.key && v.key.holder == null) add(v.key.x, v.key.y - 10, 28, 38); } else if ((o.type === 'chaser' || o.type === 'jakt') && o.skin === 'and' && o.st > 0 && o.st < 3 && d < 560) add(o.x, o.y - 40, o.w, o.h + 40); } },
    box: p => [p.x, p.y, PW, PH],
    tagless: p => (!!p.away && p.pose !== 3) || (p.pose === 2 && v.objects.some(o => o.skin === 'gardin')), // i en klem er det ansiktene som teller
  };
}
