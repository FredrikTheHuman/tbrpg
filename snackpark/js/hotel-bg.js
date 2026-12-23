// Hotell Bare Hyggelig: rommene bak spillet i verden 4.
// Fem rom, ett for hvert brett. Tre lag (vegg, møbler, det som henger i taket) males én gang per brett og skyves bare sidelengs etterpå.
// Ingenting her har mørk strek rundt seg, og fargene er bleke: det er slik man ser at det er bakgrunn, og ikke noe å stå på.
// Alt bilde i sekundet som koster noe, er tre drawImage og et par småting (en dør på gløtt, pendelen, vannskimmer).

const T = Math.PI * 2, TILE = 1200, LH = 470, UP = 70, FLOOR = 336; // UP: så mye finnes over bildekanten når kameraet ser oppover

// wall, stripe: tapetet. panel: brystningen nederst. trim: messing. glass: natta utenfor. snow: så høyt ligger snøen i vinduet, og den stiger for hvert brett.
export const HALLS = [
  { name: 'gang', wall: '#E3F2E8', stripe: '#F3F4E4', panel: '#D3E6DD', panel2: '#C3DACF', trim: '#E6CB92', floor: '#CDC0E4', floor2: '#BDAFDA', wood: '#DDBE9A', wood2: '#CDA981', glass: ['#7282BF', '#A5B1DE'], snow: 0.12, cloth: '#EBC5D3', cloth2: '#DDB0C2', leaf: '#A9D0B4', leaf2: '#93BFA2', white: '#FBFAF2', line: '#9E96BC', lit: 1 },
  { name: 'bad', wall: '#D8EFF0', stripe: '#E6F6F3', panel: '#C4E3E6', panel2: '#B3D6DB', trim: '#E6CB92', floor: '#BFD9E6', floor2: '#ACCBDB', wood: '#DDBE9A', wood2: '#CDA981', glass: ['#6F80BE', '#A5B1DE'], snow: 0.22, cloth: '#F1CBD3', cloth2: '#E3B6C2', leaf: '#A3D0B9', leaf2: '#8DBFA6', white: '#FBFDFB', line: '#8FA6BC', lit: 1 },
  { name: 'natt', wall: '#6E6FA8', stripe: '#7678AF', panel: '#62639B', panel2: '#585890', trim: '#A08FA8', floor: '#5A5590', floor2: '#504B84', wood: '#7E6E9A', wood2: '#70618D', glass: ['#34407F', '#7C8FCF'], snow: 0.32, cloth: '#8671A6', cloth2: '#78649A', leaf: '#5F7F9C', leaf2: '#54728F', white: '#A9AEDB', line: '#4A4880', lit: 0 },
  { name: 'svommehall', wall: '#CDEDE9', stripe: '#D9F3EC', panel: '#B5DEE0', panel2: '#A3D2D6', trim: '#E6CB92', floor: '#A9D7DF', floor2: '#95C9D4', wood: '#E3C59E', wood2: '#D3AF84', glass: ['#7E94CB', '#B9C8E8'], snow: 0.42, cloth: '#F6CDC3', cloth2: '#E9B8AF', leaf: '#8CCBA4', leaf2: '#76B892', white: '#FBFDF8', line: '#86A9B8', lit: 1 },
  { name: 'lobby', wall: '#F6EAD6', stripe: '#FAF1E1', panel: '#E8D3B9', panel2: '#DBC2A4', trim: '#E2BE78', floor: '#D3C3E6', floor2: '#C2B0DA', wood: '#D6AE86', wood2: '#C59A70', glass: ['#7282BF', '#A5B1DE'], snow: 0.55, cloth: '#E6BCCB', cloth2: '#D7A7BA', leaf: '#A5CDB0', leaf2: '#8FBC9D', white: '#FFFBF1', line: '#AF97A6', lit: 1 },
];

const hash = i => { const s = Math.sin(i * 127.1 + 3) * 43758.5; return s - Math.floor(s); };
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
function newCanvas(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; }
const box = (c, x, y, w, h, r, f) => { c.fillStyle = f; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
const disc = (c, x, y, rx, f, ry = rx) => { c.fillStyle = f; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, T); c.fill(); };
const poly = (c, f, ...p) => { c.fillStyle = f; c.beginPath(); for (let i = 0; i < p.length; i += 2) c[i ? 'lineTo' : 'moveTo'](p[i], p[i + 1]); c.closePath(); c.fill(); };
const line = (c, f, lw, ...p) => { c.strokeStyle = f; c.lineWidth = lw; c.lineCap = c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i < p.length; i += 2) c[i ? 'lineTo' : 'moveTo'](p[i], p[i + 1]); c.stroke(); };
const glow = (c, x, y, r, f, a = 0.4) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, f); g.addColorStop(1, f + '00'); c.globalAlpha = a; c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); c.globalAlpha = 1; };
const heart = (c, x, y, s, f) => { c.fillStyle = f; c.beginPath(); c.moveTo(x, y + s * 0.9); c.bezierCurveTo(x - s * 1.7, y - s * 0.3, x - s * 0.7, y - s * 1.3, x, y - s * 0.35); c.bezierCurveTo(x + s * 0.7, y - s * 1.3, x + s * 1.7, y - s * 0.3, x, y + s * 0.9); c.fill(); };

// Alt i dette hotellet er oppriktig snilt. Slik ser det snille ansiktet ut på avstand
function face(c, x, y, s, R, shut = false) {
  c.globalAlpha = 0.85; disc(c, x - 9 * s, y + 3.4 * s, 2.8 * s, '#FFB9C8', 2 * s); disc(c, x + 9 * s, y + 3.4 * s, 2.8 * s, '#FFB9C8', 2 * s); c.globalAlpha = 1;
  c.strokeStyle = R.line; c.lineWidth = 1.5 * s; c.lineCap = 'round'; c.beginPath();
  if (shut) for (const d of [-5, 5]) { c.moveTo(x + (d - 2) * s, y); c.quadraticCurveTo(x + d * s, y + 2.4 * s, x + (d + 2) * s, y); }
  c.moveTo(x - 2.8 * s, y + 3 * s); c.quadraticCurveTo(x, y + 6 * s, x + 2.8 * s, y + 3 * s); c.stroke();
  if (!shut) { disc(c, x - 5 * s, y, 1.4 * s, R.line, 1.8 * s); disc(c, x + 5 * s, y, 1.4 * s, R.line, 1.8 * s); }
}

function windowPane(c, x, y, w, h, R, { round = true, curtain = true, seed = 1 } = {}) { // (x, y): midten øverst
  const l = x - w / 2, r = round ? [w / 2, w / 2, 2, 2] : 4;
  box(c, l - 7, y - 7, w + 14, h + 12, round ? [w / 2 + 7, w / 2 + 7, 4, 4] : 6, R.trim); box(c, l - 4, y - 4, w + 8, h + 7, round ? [w / 2 + 4, w / 2 + 4, 3, 3] : 5, R.white);
  c.save(); c.beginPath(); c.roundRect(l, y, w, h, r); c.clip();
  const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, R.glass[0]); g.addColorStop(1, R.glass[1]); c.fillStyle = g; c.fillRect(l, y, w, h);
  c.globalAlpha = 0.5; c.fillStyle = R.glass[0]; c.beginPath(); c.moveTo(l, y + h); c.lineTo(l, y + h * 0.7); c.quadraticCurveTo(x - w * 0.2, y + h * 0.42, x + w * 0.02, y + h * 0.66); c.quadraticCurveTo(x + w * 0.24, y + h * 0.5, l + w, y + h * 0.72); c.lineTo(l + w, y + h); c.fill(); c.globalAlpha = 0.85; // fjellet utenfor
  for (let i = 0; i < w * h / 210; i++) disc(c, l + hash(i + seed * 9) * w, y + hash(i + seed * 5 + 40) * h, 0.8 + hash(i + 7) * 1.1, '#fff');
  c.globalAlpha = 1; const s = y + h * (1 - R.snow); // snøen som ligger mot ruta
  c.fillStyle = '#F4F7FF'; c.beginPath(); c.moveTo(l, y + h); c.lineTo(l, s - 4); c.bezierCurveTo(l + w * 0.25, s - 10 - hash(seed) * 5, l + w * 0.4, s + 5, l + w * 0.62, s); c.quadraticCurveTo(l + w * 0.85, s - 6, l + w, s + 2 - hash(seed + 3) * 9); c.lineTo(l + w, y + h); c.fill();
  c.fillStyle = 'rgba(200,214,244,.6)'; c.beginPath(); c.ellipse(x - w * 0.12, s + h * R.snow * 0.6, w * 0.24, h * R.snow * 0.16, 0, 0, T); c.fill();
  c.globalAlpha = 0.2; poly(c, '#fff', l + w * 0.12, y + h, l + w * 0.5, y, l + w * 0.68, y, l + w * 0.3, y + h); c.globalAlpha = 1; c.restore();
  c.fillStyle = R.white; c.fillRect(x - 2, y, 4, h); c.fillRect(l, y + h * 0.42, w, 4);
  box(c, l - 12, y + h + 3, w + 24, 8, 3, R.white); box(c, l - 12, y + h + 9, w + 24, 3, 1.5, R.trim);
  if (curtain) { // gardinene, bundet opp med messing
    for (const d of [-1, 1]) { const e = x + d * (w / 2 + 13); c.fillStyle = R.cloth; c.beginPath(); c.moveTo(e, y - 14); c.lineTo(x + d * 3, y - 14); c.quadraticCurveTo(x + d * (w * 0.32), y + h * 0.3, e - d * 6, y + h * 0.56); c.quadraticCurveTo(e - d * 4, y + h * 0.8, e - d * 13, y + h + 17); c.lineTo(e + d * 5, y + h + 17); c.closePath(); c.fill();
      c.strokeStyle = R.cloth2; c.lineWidth = 2.4; c.beginPath(); for (const q of [0.3, 0.62]) { c.moveTo(x + d * w * q, y - 12); c.quadraticCurveTo(e - d * 14 * (1 - q), y + h * 0.3, e - d * 5 * (1 - q), y + h * 0.55); } c.moveTo(e - d * 3, y + h * 0.6); c.lineTo(e - d * 5, y + h + 14); c.stroke(); box(c, e - 8, y + h * 0.54, 15, 5, 2.5, R.trim); }
    box(c, x - w / 2 - 22, y - 19, w + 44, 7, 3.5, R.trim); disc(c, x - w / 2 - 22, y - 15.5, 5.5, R.trim); disc(c, x + w / 2 + 22, y - 15.5, 5.5, R.trim);
  }
}
function lamp(c, x, y, R, s = 1) { // vegglampe med ansikt og rosa kinn
  if (R.lit) glow(c, x, y, 62 * s, '#FFE9A8', 0.75);
  box(c, x - 2 * s, y + 10 * s, 4 * s, 17 * s, 2, R.trim); disc(c, x, y + 29 * s, 5 * s, R.trim);
  c.fillStyle = R.lit ? '#FFF3C9' : R.white; c.beginPath(); c.moveTo(x - 9 * s, y - 13 * s); c.lineTo(x + 9 * s, y - 13 * s); c.quadraticCurveTo(x + 15 * s, y + 4 * s, x + 18 * s, y + 12 * s); c.quadraticCurveTo(x, y + 16 * s, x - 18 * s, y + 12 * s); c.quadraticCurveTo(x - 15 * s, y + 4 * s, x - 9 * s, y - 13 * s); c.fill();
  face(c, x, y + 2 * s, 0.86 * s, R, !R.lit); box(c, x - 10 * s, y - 15 * s, 20 * s, 3.4 * s, 1.7 * s, R.trim);
}
function bedroomDoor(c, x, R, n) { // en av de mange dørene. Skiltet er et hjerte, for hotellet har ikke tall, bare venner
  const y = FLOOR, w = 78, h = 150;
  box(c, x - w / 2 - 8, y - h - 8, w + 16, h + 8, [9, 9, 0, 0], R.white); box(c, x - w / 2 - 3, y - h - 3, w + 6, h + 3, [5, 5, 0, 0], R.wood2); box(c, x - w / 2, y - h, w, h, [4, 4, 0, 0], R.wood);
  for (const [a, b] of [[14, 44], [64, 74]]) for (const d of [-1, 1]) { box(c, x + d * 18 - 13, y - h + a, 26, b, 4, R.wood2); box(c, x + d * 18 - 10.5, y - h + a + 3, 21, b - 5, 3, R.wood); }
  disc(c, x + w / 2 - 9, y - h / 2 + 4, 4.6, R.trim); disc(c, x, y - h + 36, 11, R.trim); heart(c, x, y - h + 36, 5.6, n % 3 ? '#F3A6B8' : R.white);
}
function plant(c, x, y, R, z = 1, tall = false) {
  if (tall) { // palme
    c.strokeStyle = R.wood2; c.lineWidth = 9 * z; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, y - 20 * z); c.quadraticCurveTo(x + 10 * z, y - 90 * z, x + 2 * z, y - 152 * z); c.stroke(); c.strokeStyle = R.wood; c.lineWidth = 3 * z; c.beginPath(); for (let i = 0; i < 8; i++) { const Y = y - 34 * z - i * 15 * z; c.moveTo(x + (1 + i * 0.6) * z, Y); c.lineTo(x + (9 + i * 0.1) * z, Y - 3 * z); } c.stroke();
    const X = x + 2 * z, Y = y - 152 * z; [[-1, 62, 34], [-1, 74, 2], [-1, 48, -30], [1, 48, -32], [1, 76, 0], [1, 60, 36], [-0.2, 60, -46]].forEach(([d, r, q], i) => { c.fillStyle = i % 2 ? R.leaf : R.leaf2; c.beginPath(); c.moveTo(X, Y); c.quadraticCurveTo(X + d * r * 0.5 * z, Y + (q - 42) * z, X + d * r * z, Y + q * z); c.quadraticCurveTo(X + d * r * 0.5 * z, Y + (q - 16) * z, X, Y + 5 * z); c.fill(); });
  } else [[-26, 58, 0], [26, 60, 1], [-13, 78, 1], [14, 80, 0], [0, 90, 0]].forEach(([dx, h, i]) => { c.fillStyle = i ? R.leaf : R.leaf2; c.beginPath(); c.moveTo(x - 4 * z, y - 24 * z); c.quadraticCurveTo(x + (dx * 0.4 - 10) * z, y - h * 0.7 * z, x + dx * z, y - h * z); c.quadraticCurveTo(x + (dx * 0.4 + 11) * z, y - h * 0.7 * z, x + 4 * z, y - 24 * z); c.fill(); });
  poly(c, R.white, x - 20 * z, y - 30 * z, x + 20 * z, y - 30 * z, x + 15 * z, y, x - 15 * z, y); box(c, x - 23 * z, y - 35 * z, 46 * z, 9 * z, 4 * z, R.trim); face(c, x, y - 16 * z, 0.9 * z, R);
}
function chair(c, x, y, R, z = 1, w = 64) { // lenestol eller sofa, alltid med åpne armer
  box(c, x - w / 2 * z, y - 74 * z, w * z, 60 * z, [22 * z, 22 * z, 6, 6], R.cloth2); box(c, x - (w / 2 - 6) * z, y - 68 * z, (w - 12) * z, 44 * z, [17 * z, 17 * z, 4, 4], R.cloth);
  for (let i = 0; i < Math.round(w / 34); i++) disc(c, x + (i - (Math.round(w / 34) - 1) / 2) * 30 * z, y - 50 * z, 2.4 * z, R.cloth2);
  box(c, x - (w / 2 - 4) * z, y - 32 * z, (w - 8) * z, 18 * z, 8 * z, R.white); for (const d of [-1, 1]) box(c, x + (d * w / 2 - 9) * z, y - 44 * z, 18 * z, 34 * z, 9 * z, R.cloth2); face(c, x, y - 21 * z, 1 * z, R);
  for (const d of [-1, 1]) box(c, x + d * (w / 2 - 6) * z - 3 * z, y - 11 * z, 6 * z, 11 * z, 2, R.trim);
}
function table(c, x, y, R, i) { // et lite bord med en vase eller lampe
  box(c, x - 24, y - 52, 48, 7, 3.5, R.wood2); box(c, x - 3, y - 48, 6, 44, 2, R.wood2); box(c, x - 15, y - 6, 30, 6, 3, R.wood2);
  if (i % 2) { box(c, x - 7, y - 76, 14, 25, 7, R.white); for (const [a, b, f] of [[-9, -88, '#F6B6C5'], [0, -95, '#FFE3A0'], [9, -88, '#C9B6EC']]) { line(c, R.leaf2, 2.4, x, y - 74, x + a, b + y + 4); disc(c, x + a, y + b, 6.5, R.lit ? f : R.white); disc(c, x + a, y + b, 2.4, R.white); } }
  else { if (R.lit) glow(c, x, y - 78, 52, '#FFE9A8', 0.7); box(c, x - 2.5, y - 72, 5, 20, 2, R.trim); poly(c, R.lit ? '#FFF1C4' : R.white, x - 10, y - 98, x + 10, y - 98, x + 19, y - 70, x - 19, y - 70); face(c, x, y - 82, 0.9, R, !R.lit); }
}
function bath(c, x, y, R, z = 1) { // badekar med løveføtter
  for (const d of [-1, 1]) disc(c, x + d * 42 * z, y - 5 * z, 9 * z, R.trim, 6 * z); line(c, R.trim, 4 * z, x - 62 * z, y - 50 * z, x - 62 * z, y - 82 * z, x - 48 * z, y - 82 * z, x - 48 * z, y - 74 * z);
  [[-34, 15], [-14, 20], [10, 22], [34, 16], [52, 10]].forEach(([dx, r]) => disc(c, x + dx * z, y - 58 * z, r * z, '#fff')); c.fillStyle = R.white; c.beginPath(); c.moveTo(x - 70 * z, y - 56 * z); c.lineTo(x + 70 * z, y - 56 * z); c.quadraticCurveTo(x + 64 * z, y - 8 * z, x + 40 * z, y - 8 * z); c.lineTo(x - 40 * z, y - 8 * z); c.quadraticCurveTo(x - 64 * z, y - 8 * z, x - 70 * z, y - 56 * z); c.fill();
  box(c, x - 76 * z, y - 61 * z, 152 * z, 9 * z, 4.5 * z, R.trim); face(c, x, y - 34 * z, 1.7 * z, R);
}
function stairs(c, x, R) { // den store trappa, i speil mot midten, med løper
  const y = FLOOR, n = 7, sh = 17, sw = 24; for (const d of [-1, 1]) for (let i = 0; i < n; i++) { const w = 62 + (n - i) * sw, b = y - i * sh; if (d < 0) { box(c, x - w, b - sh, 2 * w, sh + 1, 2, i % 2 ? R.white : R.panel); box(c, x - w - 3, b - sh - 1, 2 * w + 6, 4, 2, R.trim); box(c, x - 42, b - sh, 84, sh + 1, 0, i % 2 ? R.cloth : R.cloth2); } }
  const top = y - n * sh; box(c, x - 62, top - 2, 124, 6, 2, R.trim);
  for (const d of [-1, 1]) { line(c, R.trim, 6, x + d * (62 + n * sw), y - 58, x + d * 66, top - 46); for (let i = 0; i <= n; i++) line(c, R.trim, 3, x + d * (62 + (n - i) * sw), y - i * sh - 2, x + d * (62 + (n - i) * sw + 1), y - i * sh - 54); disc(c, x + d * (62 + n * sw), y - 62, 10, R.trim); }
}
function column(c, x, R, w = 34) { box(c, x - w / 2, -UP, w, FLOOR + UP, 0, R.white); c.fillStyle = R.panel; for (const q of [-0.28, 0, 0.28]) c.fillRect(x + q * w - 2, -UP, 4, FLOOR + UP); box(c, x - w / 2 - 9, FLOOR - 26, w + 18, 26, 4, R.white); box(c, x - w / 2 - 9, FLOOR - 30, w + 18, 6, 3, R.trim); box(c, x - w / 2 - 9, 0, w + 18, 8, 4, R.trim); }
function deckchair(c, x, R, d = 1) { const y = FLOOR; c.save(); c.translate(x, y); c.scale(d, 1); line(c, R.wood2, 5, -40, -3, -34, -26, 34, -26, 40, -3); line(c, R.wood2, 5, -34, -26, -62, -62); c.fillStyle = R.cloth; c.beginPath(); c.moveTo(-66, -62); c.lineTo(-38, -32); c.lineTo(40, -32); c.lineTo(40, -26); c.lineTo(-38, -26); c.lineTo(-70, -58); c.fill(); c.strokeStyle = R.white; c.lineWidth = 5; c.beginPath(); for (const q of [-18, 2, 22]) { c.moveTo(q, -31.5); c.lineTo(q, -26.5); } c.stroke(); box(c, -66, -72, 22, 13, 6, R.white); c.restore(); }
function parasol(c, x, R, h = 150) { const y = FLOOR; box(c, x - 3, y - h, 6, h, 2, R.wood2); const s = (a, b, f) => { c.fillStyle = f; c.beginPath(); c.moveTo(x, y - h - 26); c.quadraticCurveTo(x + a * 0.8, y - h - 22, x + a, y - h + 18); c.lineTo(x + b, y - h + 18); c.quadraticCurveTo(x + b * 0.8, y - h - 22, x, y - h - 26); c.fill(); }; [-72, -43, -14, 14, 43].forEach((a, i) => s(a, a + 29, i % 2 ? R.white : R.cloth)); disc(c, x, y - h - 27, 5, R.trim); }
function bigClock(c, x, y, r, R) { // det store uret. Klokka er halv seks, for om litt er det morgen
  c.fillStyle = R.wood2; c.beginPath(); c.roundRect(x - r * 0.62, y, r * 1.24, FLOOR - y, 6); c.fill(); box(c, x - r * 0.5, y + r + 12, r, FLOOR - y - r - 34, 8, R.wood); box(c, x - r * 0.42, y + r + 20, r * 0.84, FLOOR - y - r - 50, 6, '#8A7FB0'); box(c, x - r * 0.78, FLOOR - 16, r * 1.56, 16, 4, R.wood2);
  disc(c, x, y, r + 15, R.wood2); disc(c, x, y, r + 11, R.trim); disc(c, x, y, r + 2, '#CDA55C'); disc(c, x, y, r, R.white); poly(c, R.trim, x - 34, y - r - 8, x, y - r - 40, x + 34, y - r - 8); disc(c, x, y - r - 38, 9, R.trim); heart(c, x, y - r - 18, 7, '#F3A6B8');
  for (let i = 0; i < 12; i++) { const a = i / 12 * T, q = i % 3 ? 0.88 : 0.84; disc(c, x + Math.cos(a) * r * q, y + Math.sin(a) * r * q, i % 3 ? 2.4 : 4.6, '#B99A62'); }
  face(c, x, y - r * 0.42, r / 27, R);
  const hand = (a, l, w) => { c.strokeStyle = '#7C6A9C'; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.sin(a) * l, y - Math.cos(a) * l); c.stroke(); }; hand(5.5 / 12 * T, r * 0.48, 7); hand(0.5 * T, r * 0.74, 5); disc(c, x, y, 6, R.trim);
}
function picture(c, x, y, w, h, R, i) { box(c, x - w / 2 - 6, y - 6, w + 12, h + 12, 5, R.trim); box(c, x - w / 2, y, w, h, 3, [R.panel, R.cloth, R.floor][i % 3]); if (i % 2) heart(c, x, y + h * 0.45, h * 0.24, R.white); else { disc(c, x + w * 0.2, y + h * 0.3, h * 0.12, '#FFE9B0'); poly(c, R.white, x - w / 2 + 2, y + h - 1, x - w * 0.12, y + h * 0.42, x + w * 0.16, y + h * 0.75, x + w * 0.28, y + h * 0.6, x + w / 2 - 2, y + h - 1); } }

function paint(i, k) {
  const R = HALLS[i];
  const layer = (f, high = LH) => {
    const cv = newCanvas(TILE * k, high * k), c = cv.getContext('2d'); c.scale(cv.width / TILE, cv.height / high); c.translate(0, UP);
    f(c, (x, g) => [-TILE, 0, TILE].forEach(o => { if (x + o < -340 || x + o > TILE + 340) return; c.save(); c.translate(x + o, 0); g(c); c.restore(); })); return cv;
  };
  const wall = layer((c, wrap) => {
    c.fillStyle = R.wall; c.fillRect(0, -UP, TILE, LH);
    if (i === 1 || i === 3) { // fliser
      c.fillStyle = R.stripe; for (let y = -UP, r = 0; y < 236; y += 24, r++) for (let x = 0; x < TILE; x += 48) c.fillRect(x + (r % 2 ? 24 : 0), y, 24, 24);
      c.strokeStyle = R.white; c.globalAlpha = 0.6; c.lineWidth = 1.6; c.beginPath(); for (let y = -UP; y < 240; y += 24) { c.moveTo(0, y); c.lineTo(TILE, y); } for (let x = 0; x <= TILE; x += 24) { c.moveTo(x, -UP); c.lineTo(x, 236); } c.stroke(); c.globalAlpha = 1;
    } else { // tapet i striper, med en rad små hjerter
      c.fillStyle = R.stripe; for (let x = 0; x < TILE; x += 60) c.fillRect(x, -UP, 30, 320);
      c.globalAlpha = i === 2 ? 0.35 : 0.8; for (let x = 15, n = 0; x < TILE; x += 60, n++) for (let y = -50 + (n % 2) * 30; y < 230; y += 60) heart(c, x, y, 3.4, R.panel2); c.globalAlpha = 1;
    }
    // brystningen
    c.fillStyle = R.panel; c.fillRect(0, 236, TILE, 110); for (let x = 0; x < TILE; x += 100) { box(c, x + 9, 252, 82, 66, 5, R.panel2); box(c, x + 12, 256, 76, 60, 4, R.panel); }
    c.fillStyle = R.trim; c.fillRect(0, 234, TILE, 5); c.fillStyle = R.white; c.fillRect(0, 239, TILE, 3); c.fillRect(0, 324, TILE, 14); c.fillStyle = R.trim; c.fillRect(0, 322, TILE, 3);
    // golvet, og taklista øverst
    c.fillStyle = R.floor; c.fillRect(0, FLOOR, TILE, LH); c.fillStyle = R.white; c.fillRect(0, -UP + 26, TILE, 8); c.fillStyle = R.trim; c.fillRect(0, -UP + 34, TILE, 3);
    if (i === 0) {
      for (const x of [100, 500, 900]) { wrap(x, c => bedroomDoor(c, 0, R, x / 100)); wrap(x - 76, c => lamp(c, 0, 176, R)); wrap(x + 76, c => lamp(c, 0, 176, R)); }
      for (const x of [300, 700, 1100]) wrap(x, c => windowPane(c, 0, 70, 104, 146, R, { seed: x }));
    } else if (i === 1) {
      wrap(300, c => { windowPane(c, 0, 14, 128, 128, R, { seed: 4 }); stairs(c, 0, R); }); for (const x of [640, 1060]) wrap(x, c => windowPane(c, 0, 66, 92, 130, R, { seed: x, curtain: false }));
      for (const x of [20, 580, 720, 980]) wrap(x, c => lamp(c, 0, 130, R)); wrap(850, c => { disc(c, 0, 128, 56, R.trim); disc(c, 0, 128, 49, R.glass[1]); c.globalAlpha = 0.4; poly(c, '#fff', -34, 158, 12, 84, 28, 92, -16, 170); c.globalAlpha = 1; face(c, 0, 130, 2.4, { ...R, line: R.white }); }); // speilet
    } else if (i === 2) { // måneskinnet kommer inn og legger seg på veggen og golvet
      for (const x of [200, 600, 1000]) wrap(x, c => { windowPane(c, 0, 52, 116, 160, R, { seed: x }); if (x === 600) { c.save(); c.beginPath(); c.roundRect(-58, 52, 116, 160, [58, 58, 2, 2]); c.clip(); glow(c, 14, 96, 60, '#FFF4D0', 0.8); disc(c, 14, 96, 19, '#FFF3D2'); face(c, 14, 96, 0.9, { line: '#C7B38E' }, true); c.fillStyle = R.white; c.fillRect(-2, 52, 4, 160); c.restore(); } c.globalAlpha = 0.17; poly(c, '#DDE6FF', -58, 212, 58, 212, 176, FLOOR + 30, 24, FLOOR + 30); c.globalAlpha = 0.24; poly(c, '#DDE6FF', 34, FLOOR + 1, 168, FLOOR + 1, 214, FLOOR + 40, 66, FLOOR + 40); c.globalAlpha = 1; });
      for (const x of [0, 400, 800]) wrap(x, c => { bedroomDoor(c, 0, R, x / 400); lamp(c, -74, 178, R); lamp(c, 74, 178, R); });
    } else if (i === 3) { // store vinduer fra golv til tak
      for (let x = 100; x < TILE; x += 200) wrap(x, c => windowPane(c, 0, 0, 164, 220, R, { seed: x, curtain: false })); for (let x = 0; x < TILE; x += 200) wrap(x, c => { box(c, -9, -UP, 18, FLOOR + UP, 0, R.white); box(c, -14, -8, 28, 8, 4, R.trim); if (x % 400 === 0) lamp(c, 0, 168, R); });
    } else {
      for (const x of [180, 1020]) wrap(x, c => windowPane(c, 0, 36, 132, 184, R, { seed: x })); for (const x of [370, 830]) wrap(x, c => { picture(c, 0, 92, 74, 62, R, x / 10 - 37); lamp(c, -72, 150, R); lamp(c, 72, 150, R); });
      wrap(600, c => bigClock(c, 0, 92, 74, R));
      wrap(0, c => { picture(c, 0, 60, 60, 52, R, 1); picture(c, 0, 146, 60, 52, R, 2); });
    }
    // glansen i golvet
    c.globalAlpha = 0.5; for (let x = 0; x < TILE; x += 60) c.fillStyle = R.floor2, c.fillRect(x, FLOOR, 30, LH); c.globalAlpha = 1; c.fillStyle = R.floor2; c.fillRect(0, FLOOR, TILE, 5);
  });
  const mid = layer((c, wrap) => {
    const y = FLOOR + 14;
    if (i === 0) { for (const [x, n] of [[210, 1], [820, 0], [1010, 3]]) wrap(x, c => table(c, 0, y, R, n)); for (const x of [30, 610]) wrap(x, c => plant(c, 0, y, R, 1.05)); wrap(410, c => chair(c, 0, y, R, 1.05)); wrap(1120, c => chair(c, 0, y, R, 1, 70)); }
    if (i === 1) { wrap(640, c => bath(c, 0, y, R, 1.05)); wrap(1010, c => bath(c, 0, y, R, 0.95)); for (const x of [40, 520, 830]) wrap(x, c => plant(c, 0, y, R, x === 830 ? 0.9 : 1.1)); wrap(1150, c => { box(c, -4, y - 118, 8, 118, 3, R.trim); box(c, -34, y - 114, 68, 6, 3, R.trim); box(c, -28, y - 112, 26, 62, 4, R.cloth); box(c, 4, y - 112, 24, 48, 4, R.white); }); }
    if (i === 2) { for (const [x, n] of [[190, 1], [700, 0], [1090, 1]]) wrap(x, c => table(c, 0, y, R, n)); for (const x of [320, 890]) wrap(x, c => plant(c, 0, y, R, 1.05)); wrap(520, c => chair(c, 0, y, R, 1.05)); }
    if (i === 3) { for (const x of [60, 470, 860]) wrap(x, c => plant(c, 0, y, R, 1.2, true)); for (const [x, d] of [[200, 1], [330, -1], [640, 1], [1060, -1]]) wrap(x, c => { c.translate(0, y - FLOOR); deckchair(c, 0, R, d); }); for (const x of [265, 980]) wrap(x, c => { c.translate(0, y - FLOOR); parasol(c, 0, R, 128); }); }
    if (i === 4) { for (const x of [60, 440, 760, 1140]) wrap(x, c => plant(c, 0, y, R, x % 440 ? 1.15 : 1)); wrap(290, c => chair(c, 0, y, R, 1.1, 128)); wrap(910, c => chair(c, 0, y, R, 1.1, 128)); }
  });
  // Det som henger nærmest: draperier i taket med dusker, og blanke kuler. Bare helt øverst, så det aldri er i veien
  const near = layer((c, wrap) => {
    const drape = (n, deep, f, f2) => { const w = TILE / n; for (let j = 0; j < n; j++) wrap(j * w, c => { c.fillStyle = f; c.beginPath(); c.moveTo(0, -UP); c.lineTo(w, -UP); c.lineTo(w, -14); c.quadraticCurveTo(w / 2, deep, 0, -14); c.fill(); c.strokeStyle = f2; c.lineWidth = 3; c.beginPath(); for (const q of [12, 28, 46]) { c.moveTo(w * 0.03, -14 - q * 0.7); c.quadraticCurveTo(w / 2, deep - q * 1.5, w * 0.97, -14 - q * 0.7); } c.stroke(); box(c, -3.5, -20, 7, 26, 3.5, R.trim); disc(c, 0, 9, 5.5, R.trim); }); };
    if (i === 3) for (let j = 0; j < 6; j++) wrap(j * 200 + 100, c => { box(c, -1.5, -UP, 3, 44 + (j % 2) * 24, 1, R.trim); const y = -14 + (j % 2) * 24; disc(c, 0, y, 17, R.white); c.globalAlpha = 0.9; c.fillStyle = [R.cloth, '#BFE3EC'][j % 2]; c.beginPath(); c.arc(0, y, 17, -0.5, 0.55); c.lineTo(0, y); c.arc(0, y, 17, 1.6, 2.65); c.lineTo(0, y); c.arc(0, y, 17, 3.7, 4.75); c.lineTo(0, y); c.fill(); c.globalAlpha = 1; }); // badeballer i taket
    else drape(i === 4 ? 5 : 6, 30, R.cloth, R.cloth2);
  }, 170);
  return [[wall, 0.12, 0.35, LH], [mid, 0.24, 0.65, LH], [near, 0.36, 1, 170]];
}

// Hvor i laget er det noe å se? [første rad med noe, raden der alt under er helt tett], som andel av høyden. Trege telefoner betaler også for tomme piksler.
function span(cv) {
  const h = 128, c = newCanvas(64, h).getContext('2d', { willReadFrequently: true }); c.imageSmoothingQuality = 'high'; c.drawImage(cv, 0, 0, 64, h);
  const d = c.getImageData(0, 0, 64, h).data, any = y => { for (let x = 0; x < 64; x++) if (d[(y * 64 + x) * 4 + 3]) return true; return false; };
  let a = 0, b = h; while (a < h && !any(a)) a++; while (b > a && !any(b - 1)) b--; return [Math.max(0, a - 1) / h, Math.min(h, b + 1) / h];
}

export function createHall() {
  let now = null;
  const eyes = (c, x, y, s, open) => { // noen titter ut gjennom sprekken
    c.fillStyle = '#5B4A6E'; c.fillRect(x, y - 146 * s, 24 * s * open, 146 * s); if (open < 0.7) return; c.fillStyle = '#FFF6DC'; for (const d of [7, 16]) { c.beginPath(); c.ellipse(x + d * s, y - 84 * s, 3.4 * s, 4.2 * s, 0, 0, T); c.fill(); } c.fillStyle = '#3A2F52'; for (const d of [6.4, 15.4]) { c.beginPath(); c.arc(x + d * s, y - 83.5 * s, 1.7 * s, 0, T); c.fill(); }
  };
  return {
    // end: herfra og ned dekker bakken hele skjermen
    draw(ctx, theme, cam, W, H, dpr, t, still, end = H) {
      const S = H / (LH - UP), k = Math.min(dpr, 1.5) * S, R = HALLS[theme];
      if (!now || now.theme !== theme || now.k !== k) { const layers = paint(theme, k); now = { theme, k, layers, spans: layers.map(l => span(l[0])) }; }
      const w = TILE * S, up = clamp(-cam.up / 500), low = Math.min(H, end); ctx.imageSmoothingQuality = 'low';
      now.layers.forEach(([cv, f, rise, high], i) => {
        const h = high * S, y = -UP * S * (1 - up * rise), [s0, s1] = now.spans[i], a = Math.max(0, -y / h, s0), b = Math.min(1, s1, (low - y) / h); if (b <= a) return;
        let x = -((cam.x * cam.z * f) % w); if (x > 0) x -= w;
        for (let X = x; X < W; X += w) if (X + w > 0) {
          const l = Math.max(0, -X / w), r = Math.min(1, (W - X) / w); // bare det som er på skjermen
          ctx.drawImage(cv, l * cv.width, a * cv.height, (r - l) * cv.width, (b - a) * cv.height, X + l * w, y + a * h, (r - l) * w, (b - a) * h);
        }
        if (i) return;
        const Y = q => y + (q + UP) * S, each = (q, g) => { for (let X = x + q * S; X < W + 200 * S; X += w) if (X > -200 * S) g(X); };
        if (theme === 0 && !still) { // en og en dør går litt opp, og noen ser etter om dere har det bra
          const n = Math.floor(t / 4.5), u = t / 4.5 - n, o = clamp(Math.min(u * 7, (0.8 - u) * 7)); if (o > 0.02) each([100, 500, 900][Math.floor(hash(n) * 3)], X => eyes(ctx, X - 39 * S, Y(FLOOR), S, o));
        }
        if (theme === 4) each(600, X => { // pendelen
          const g = still ? 0 : Math.sin(t * Math.PI) * 0.2, px = X, py = Y(92 + 74 + 22), l = 92 * S; ctx.strokeStyle = R.trim; ctx.lineWidth = 4 * S; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + Math.sin(g) * l, py + Math.cos(g) * l); ctx.stroke(); disc(ctx, px + Math.sin(g) * l, py + Math.cos(g) * l, 13 * S, R.trim); heart(ctx, px + Math.sin(g) * l, py + Math.cos(g) * l, 6 * S, '#F3A6B8');
        });
        if (theme === 3 && !still) { // vannet skimrer på veggen
          ctx.globalAlpha = 0.35; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3 * S; ctx.lineCap = 'round'; ctx.beginPath(); for (let j = 0; j < 9; j++) { const X = ((hash(j) * w + x + t * 7) % w + w) % w, q = Y(258 + hash(j + 5) * 56), l = (16 + hash(j + 8) * 22) * S, b2 = Math.sin(t * 1.7 + j) * 4 * S; ctx.moveTo(X, q); ctx.quadraticCurveTo(X + l / 2, q + b2, X + l, q); } ctx.stroke(); ctx.globalAlpha = 1;
        }
      });
    },
  };
}
