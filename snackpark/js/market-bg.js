// Bakgrunnen i verden 3: et nattmarked med snø. Boder, papirlykter, gullfisker, og stadig mer fyrverkeri.
//
// Som i kitchen.js: lag som glir i hver sin fart, malt én gang per brett og størrelse, i flate farger uten strek,
// så figurene foran er det skarpeste i bildet. Bare fyrverkeriet langt borte tegnes på nytt hver gang.
const T = Math.PI * 2, TILE = 1200, LH = 470, UP = 70; // UP: så mye finnes over bildekanten når kameraet ser oppover

// sky: ovenfra og ned. far: fjell og tak langt borte, mid: bodene, near: det som henger foran. cloth: forhengene.
// rows: rader med lykter, fire: så ofte smeller det langt borte (sekunder mellom, 0 = aldri)
export const STREETS = [
  { sky: ['#2A2A5C', '#5B4682', '#C97F86'], far: '#51447C', far2: '#63528C', mid: '#3E3160', mid2: '#584479', near: '#2E2549', cloth: ['#C4504E', '#E9B7A0'], lamp: ['#E8604A', '#FFC46A'], glow: '#FFB25C', snow: '#B9AED6', rows: 1, fire: 0, air: '#FFD9A0' },
  { sky: ['#13233E', '#24476A', '#56869A'], far: '#264862', far2: '#315A75', mid: '#1D3650', mid2: '#2C4F69', near: '#152A40', cloth: ['#2F7F86', '#A9D3CB'], lamp: ['#F0A24E', '#FFD58A'], glow: '#FFC070', snow: '#9DBFCD', rows: 1, fire: 0, air: '#CDEBF2' },
  { sky: ['#37214F', '#77406C', '#DC8A6C'], far: '#643B66', far2: '#784A73', mid: '#4A2B50', mid2: '#693E66', near: '#36203F', cloth: ['#D9704A', '#F4CFA0'], lamp: ['#FF8FA3', '#FFD27A'], glow: '#FFB866', snow: '#CDAEC8', rows: 2, fire: 7, air: '#FFE0B0' },
  { sky: ['#20265A', '#4C4893', '#C07BA3'], far: '#463F84', far2: '#574F96', mid: '#33306A', mid2: '#4C4787', near: '#252452', cloth: ['#C64B62', '#F2D0B0'], lamp: ['#E8504A', '#FFC95E'], glow: '#FFBE62', snow: '#B4B0E0', rows: 3, fire: 3.4, air: '#FFE7B8' },
  { sky: ['#101238', '#2C2B6C', '#80509A'], far: '#2E2C66', far2: '#3C3A7A', mid: '#262459', mid2: '#3F3A7B', near: '#191942', cloth: ['#D9524E', '#FFD79A'], lamp: ['#FF6A56', '#FFD368'], glow: '#FFC468', snow: '#A9A6DC', rows: 4, fire: 1.3, air: '#FFE9B0' },
];
const hash = i => { const s = Math.sin(i * 127.1 + 3) * 43758.5; return s - Math.floor(s); };

function newCanvas(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; }
const box = (c, x, y, w, h, r, f) => { c.fillStyle = f; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
const disc = (c, x, y, rx, f, ry = rx) => { c.fillStyle = f; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, T); c.fill(); };
const poly = (c, f, ...p) => { c.fillStyle = f; c.beginPath(); for (let i = 0; i < p.length; i += 2) c[i ? 'lineTo' : 'moveTo'](p[i], p[i + 1]); c.closePath(); c.fill(); };
const glow = (c, x, y, r, f, a = 0.4) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, f); g.addColorStop(1, f + '00'); c.globalAlpha = a; c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); c.globalAlpha = 1; };
const steam = (c, x, y, z, a = 0.12) => { c.globalAlpha = a; [[0, 0, 13], [9, -18, 17], [-8, -38, 21], [10, -64, 25]].forEach(([dx, dy, r]) => disc(c, x + dx * z, y + dy * z, r * z, '#FFF4E6')); c.globalAlpha = 1; };

// ---------- lykter ----------
function lamp(c, x, y, r, f, R, lit = true) { // rund papirlykt, y er snora den henger i
  if (lit) glow(c, x, y + r * 1.3, r * 3, R.glow, 0.34);
  c.fillStyle = R.near; c.fillRect(x - 0.8, y, 1.6, r * 0.5); box(c, x - r * 0.45, y + r * 0.35, r * 0.9, r * 0.26, 2, R.near);
  disc(c, x, y + r * 1.4, r, f, r * 0.9);
  c.strokeStyle = 'rgba(40,20,50,.2)'; c.lineWidth = 1.5; c.beginPath(); for (const q of [-0.45, 0, 0.45]) { const w = r * Math.sqrt(1 - q * q * 1.2); c.moveTo(x - w, y + r * (1.4 + q)); c.quadraticCurveTo(x, y + r * (1.52 + q), x + w, y + r * (1.4 + q)); } c.stroke();
  c.globalAlpha = 0.5; disc(c, x - r * 0.3, y + r * 1.15, r * 0.3, '#FFF3CE', r * 0.4); c.globalAlpha = 1;
  box(c, x - r * 0.4, y + r * 2.15, r * 0.8, r * 0.24, 2, R.near);
}
function string(c, wrap, y, sag, n, r, R, seed) { // en snor med lykter tvers over hele bildet, uten skjøt
  const spans = 3, w = TILE / spans;
  for (let s = 0; s < spans; s++) wrap(s * w, c => {
    c.strokeStyle = R.near; c.lineWidth = 2.4; c.beginPath(); c.moveTo(0, y); c.quadraticCurveTo(w / 2, y + sag * 2, w, y); c.stroke();
    for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, q = i + s * n + seed; lamp(c, u * w, y + sag * 4 * u * (1 - u), r * (0.88 + hash(q) * 0.24), R.lamp[(i + s) % 2], R); }
  });
}
function stoneLamp(c, x, y, z, R) { // steinlykt med snø på hatten
  c.save(); c.translate(x, y); c.scale(z, z);
  glow(c, 0, -62, 60, R.glow, 0.4); box(c, -20, -8, 40, 14, 3, R.mid2); box(c, -8, -44, 16, 38, 3, R.mid2); box(c, -17, -50, 34, 8, 3, R.mid2);
  box(c, -14, -74, 28, 26, 3, R.mid2); box(c, -8, -70, 16, 18, 3, R.glow);
  poly(c, R.mid2, -28, -72, -13, -88, 13, -88, 28, -72); poly(c, R.snow, -26, -76, -13, -90, 13, -90, 26, -76, 12, -79, 0, -75, -12, -79); disc(c, 0, -92, 5, R.snow);
  c.restore();
}

// ---------- bodene ----------
// Skiltene viser hva de selger, uten ord
const SIGN = {
  nudler(c, f) { c.fillStyle = f; c.beginPath(); c.arc(0, -1, 11, 0, Math.PI); c.fill(); box(c, -5, 9, 10, 4, 1, f); c.strokeStyle = f; c.lineWidth = 2; c.beginPath(); for (const d of [-5, 0, 5]) { c.moveTo(d, -3); c.bezierCurveTo(d + 4, -7, d - 4, -9, d, -13); } c.stroke(); },
  dango(c, f) { c.save(); c.rotate(0.6); box(c, -1.2, -15, 2.4, 30, 1, f); for (const d of [-9, 0, 9]) disc(c, 0, d - 2, 5.4, f); c.restore(); },
  fisk(c, f) { disc(c, -2, 0, 9.5, f, 6.5); poly(c, f, 5, 0, 14, -7, 11, 0, 14, 7); },
  kake(c, f) { disc(c, 0, -4, 12, f, 5.5); disc(c, 0, 4, 12, f, 5.5); c.globalAlpha = 0.45; box(c, -11, -1.4, 22, 2.8, 1.4, '#3A1F33'); c.globalAlpha = 1; },
  stjerne(c, f) { c.fillStyle = f; c.beginPath(); for (let i = 0; i <= 48; i++) { const a = i / 48 * T, q = 10 + 2.4 * Math.cos(a * 8); c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } c.fill(); },
  daruma(c, f) { disc(c, 0, 0, 12, f, 12.5); c.globalAlpha = 0.6; disc(c, 0, -2, 7.4, '#3A1F33', 6); c.globalAlpha = 1; disc(c, -3, -3, 2, f); disc(c, 3, -3, 2, f); },
};
function stall(c, x, y, w, h, R, kind, n) {
  const S = R.mid, S2 = R.mid2, L = x - w / 2, top = y - h, [A, B] = R.cloth, k = 6, q = w / k;
  glow(c, x, y - h * 0.42, w * 0.9, R.glow, 0.34);
  box(c, L + 8, top + 26, w - 16, h - 30, 4, S); // innsiden, opplyst
  const g = c.createLinearGradient(0, top + 34, 0, y - 44); g.addColorStop(0, R.glow); g.addColorStop(1, S2); c.globalAlpha = 0.8; c.fillStyle = g; c.fillRect(L + 14, top + 34, w - 28, h - 76); c.globalAlpha = 1;
  box(c, L + 22, y - 84, w - 44, 4, 2, S); for (let i = 0; i < 6; i++) { const v = hash(i + n * 7), b = 11 + v * 6; box(c, L + 26 + i * (w - 60) / 6, y - 84 - 10 - v * 10, b, 10 + v * 10, [4, 4, 1, 1], S); } // hylle
  if (kind === 'daruma') for (let i = 0; i < 4; i++) { disc(c, L + 34 + i * (w - 68) / 3, y - 56, 13, R.lamp[0], 14); disc(c, L + 34 + i * (w - 68) / 3, y - 58, 8, '#FFE6C4', 6.5); }
  else { disc(c, x - w * 0.18, y - 50, 19, S, 10); disc(c, x + w * 0.2, y - 49, 14, S, 8); box(c, x - w * 0.18 - 21, y - 54, 42, 5, 2.5, S); steam(c, x - w * 0.18, y - 66, 0.9); }
  box(c, L + 2, y - 46, w - 4, 8, 3, S2); box(c, L + 8, y - 40, w - 16, 44, 3, S); // disken
  c.globalAlpha = 0.5; for (let i = 0; i < 3; i++) box(c, L + 16 + i * (w - 32) / 3, y - 32, (w - 32) / 3 - 6, 26, 3, S2); c.globalAlpha = 1;
  for (const d of [L + 4, L + w - 10]) box(c, d, top + 16, 6, h - 14, 2, S2); // stolper
  for (let i = 0; i < 4; i++) { const cw = (w - 26) / 4, cx = L + 13 + i * cw; box(c, cx + 1, top + 28, cw - 2, 30, [0, 0, 4, 4], A); } // noren
  c.save(); c.translate(x, top + 43); c.scale(1.05, 1.05); SIGN[kind](c, B); c.restore();
  for (let i = 0; i < k; i++) { c.fillStyle = i % 2 ? B : A; c.beginPath(); c.moveTo(L + 6 + i * (w - 12) / k, top); c.lineTo(L + 6 + (i + 1) * (w - 12) / k, top); c.lineTo(L - 8 + (i + 1) * (w + 16) / k, top + 24); c.arc(L - 8 + (i + 0.5) * (w + 16) / k, top + 24, (w + 16) / k / 2, 0, Math.PI); c.closePath(); c.fill(); } // markise
  c.globalAlpha = 0.18; c.fillStyle = R.near; c.fillRect(L - 8, top + 21, w + 16, 5); c.globalAlpha = 1;
  c.fillStyle = R.snow; c.beginPath(); c.moveTo(L + 2, top + 5); for (let i = 0; i <= k; i++) c.quadraticCurveTo(L + 6 + (i - 0.5) * q, top + 11 + hash(i + n) * 5, L + 4 + i * (w - 8) / k, top + 4); c.quadraticCurveTo(x + w / 2, top - 8, x + w / 2 - 14, top - 8); c.lineTo(L + 14, top - 8); c.quadraticCurveTo(L - 2, top - 7, L + 2, top + 5); c.fill();
  lamp(c, L - 3, top + 25, 9, R.lamp[1], R); lamp(c, L + w + 3, top + 25, 9, R.lamp[1], R);
}
function pond(c, x, y, R) { // fiske gullfisk: et grunt kar med lys i
  glow(c, x, y - 20, 120, '#7FD6DA', 0.3); box(c, x - 96, y - 34, 192, 40, 10, R.mid2); box(c, x - 88, y - 34, 176, 24, 8, '#5FB0BC'); c.globalAlpha = 0.5; box(c, x - 80, y - 30, 160, 5, 2.5, '#CFF3F0'); c.globalAlpha = 1;
  [[-58, 0], [-20, 6], [22, -1], [60, 5]].forEach(([d, e], i) => { c.save(); c.translate(x + d, y - 20 + e); if (i % 2) c.scale(-1, 1); disc(c, 0, 0, 9, i % 3 ? '#FF8A5C' : '#FFE3CF', 5); poly(c, i % 3 ? '#FF8A5C' : '#FFE3CF', 7, 0, 16, -6, 14, 0, 16, 6); c.restore(); });
  for (const d of [-74, 74]) box(c, x + d - 4, y - 120, 5, 100, 2, R.mid2); box(c, x - 88, y - 126, 176, 7, 3, R.mid2); for (let i = 0; i < 7; i++) box(c, x - 78 + i * 22.5, y - 119, 21, 16 + (i % 2) * 5, [0, 0, 5, 5], R.cloth[i % 2]); c.fillStyle = R.snow; c.beginPath(); c.roundRect(x - 90, y - 132, 180, 8, 4); c.fill();
}
function torii(c, x, y, z, f, R) {
  c.save(); c.translate(x, y); c.scale(z, z); c.fillStyle = f; c.fillRect(-46, -118, 11, 124); c.fillRect(35, -118, 11, 124); c.fillRect(-58, -98, 116, 9); c.fillRect(-4, -118, 8, 20);
  c.beginPath(); c.moveTo(-78, -136); c.quadraticCurveTo(0, -120, 78, -136); c.lineTo(72, -118); c.quadraticCurveTo(0, -108, -72, -118); c.fill();
  c.fillStyle = R.snow; c.beginPath(); c.moveTo(-80, -138); c.quadraticCurveTo(0, -122, 80, -138); c.lineTo(76, -146); c.quadraticCurveTo(0, -130, -76, -146); c.fill(); c.restore();
}
function cedar(c, x, y, z, R) { for (let i = 0; i < 4; i++) { const w = (22 + i * 12) * z, b = y - (4 - i) * 34 * z; poly(c, R.mid, x, b - 46 * z, x + w, b + 14 * z, x - w, b + 14 * z); poly(c, R.snow, x, b - 48 * z, x + w * 0.42, b - 16 * z, x + w * 0.1, b - 21 * z, x - w * 0.12, b - 13 * z, x - w * 0.42, b - 16 * z); } box(c, x - 5 * z, y - 30 * z, 10 * z, 34 * z, 2, R.mid); }
function snack(c, x, y, z, j, R) { // de andre på markedet er også snacks
  c.save(); c.translate(x, y + 4); c.scale(z, z); const hat = R.cloth[0]; c.fillStyle = R.near; c.beginPath();
  if (j % 3 === 0) { c.moveTo(-5, -31); c.quadraticCurveTo(0, -38, 5, -31); c.lineTo(19, -7); c.quadraticCurveTo(21, 0, 14, 0); c.lineTo(-14, 0); c.quadraticCurveTo(-21, 0, -19, -7); c.closePath(); } else if (j % 3 === 1) c.roundRect(-16, -30, 32, 30, [15, 15, 8, 8]); else { c.arc(0, -8, 11, 0, T); c.moveTo(11, -23); c.arc(0, -23, 11, 0, T); } c.fill();
  c.fillStyle = hat; c.beginPath(); c.moveTo(-9.5, -30); c.bezierCurveTo(-7, -46, 9, -47, 14, -33); c.quadraticCurveTo(8, -38, 9.5, -30); c.closePath(); c.fill(); box(c, -11, -32, 22, 4.6, 2.3, R.snow); disc(c, 14, -32, 3.4, R.snow); c.restore();
}
function tower(c, x, y, R) { // tårnet med den store tromma, midt på festplassen
  poly(c, R.mid2, x - 54, y, x - 44, y, x - 30, y - 150, x - 40, y - 150); poly(c, R.mid2, x + 54, y, x + 44, y, x + 30, y - 150, x + 40, y - 150);
  c.strokeStyle = R.mid2; c.lineWidth = 5; c.beginPath(); c.moveTo(x - 50, y - 12); c.lineTo(x + 38, y - 108); c.moveTo(x + 50, y - 12); c.lineTo(x - 38, y - 108); c.stroke();
  glow(c, x, y - 175, 100, R.glow, 0.45); box(c, x - 54, y - 160, 108, 12, 3, R.mid2); for (let i = 0; i < 9; i++) box(c, x - 54 + i * 12, y - 149, 12, 18, 0, i % 2 ? R.cloth[1] : R.cloth[0]);
  for (const d of [-44, 40]) c.fillStyle = R.mid2, c.fillRect(x + d, y - 214, 5, 56);
  disc(c, x, y - 182, 21, R.lamp[0]); disc(c, x, y - 182, 15, '#FFE6C4'); c.strokeStyle = R.mid; c.lineWidth = 2.5; for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(x + Math.cos(i / 3 * T) * 5, y - 182 + Math.sin(i / 3 * T) * 5, 4, i / 3 * T, i / 3 * T + 4); c.stroke(); }
  poly(c, R.mid2, x - 74, y - 208, x + 74, y - 208, x + 30, y - 246, x - 30, y - 246); poly(c, R.snow, x - 72, y - 212, x - 30, y - 249, x + 30, y - 249, x + 72, y - 212, x + 36, y - 222, x, y - 216, x - 36, y - 222);
}
function pagoda(c, x, y, z, R, f) { [[52, 0], [44, -42], [36, -82], [28, -120]].forEach(([w, b]) => { c.fillStyle = f; c.fillRect(x - w / 2 * z, y + (b - 34) * z, w * z, 36 * z); c.globalAlpha = 0.75; for (const d of [-0.24, 0.24]) c.fillStyle = R.glow, c.fillRect(x + (w * d - 4) * z, y + (b - 22) * z, 8 * z, 12 * z); c.globalAlpha = 1; c.fillStyle = f; c.beginPath(); c.moveTo(x - (w / 2 + 20) * z, y + (b - 28) * z); c.quadraticCurveTo(x - w / 2 * z, y + (b - 34) * z, x - (w / 2 - 5) * z, y + (b - 46) * z); c.lineTo(x + (w / 2 - 5) * z, y + (b - 46) * z); c.quadraticCurveTo(x + w / 2 * z, y + (b - 34) * z, x + (w / 2 + 20) * z, y + (b - 28) * z); c.fill(); c.fillStyle = R.snow; c.globalAlpha = 0.7; c.beginPath(); c.moveTo(x - (w / 2 + 8) * z, y + (b - 34) * z); c.quadraticCurveTo(x, y + (b - 41) * z, x + (w / 2 + 8) * z, y + (b - 34) * z); c.lineTo(x + (w / 2 - 5) * z, y + (b - 47) * z); c.lineTo(x - (w / 2 - 5) * z, y + (b - 47) * z); c.fill(); c.globalAlpha = 1; }); c.fillStyle = f; c.fillRect(x - 1.5 * z, y - 190 * z, 3 * z, 30 * z); }

function paint(i, k, W, H, S, dpr) {
  const R = STREETS[i];
  const layer = (f, high = LH) => {
    const cv = newCanvas(TILE * k, high * k), c = cv.getContext('2d'); c.scale(cv.width / TILE, cv.height / high); c.translate(0, UP);
    f(c, (x, g) => [-TILE, 0, TILE].forEach(o => { if (x + o < -480 || x + o > TILE + 320) return; c.save(); c.translate(x + o, 0); g(c); c.restore(); })); return cv;
  };
  // Himmelen står stille og dekker alt, også når kameraet ser oppover
  const sky = newCanvas(Math.round(W * dpr), Math.round(H * dpr)), s = sky.getContext('2d', { alpha: false }); // like mange piksler som skjermen, så den bare kopieres
  s.scale(sky.width / W, sky.height / H);
  const g = s.createLinearGradient(0, 0, 0, H * 0.86); g.addColorStop(0, R.sky[0]); g.addColorStop(0.55, R.sky[1]); g.addColorStop(1, R.sky[2]); s.fillStyle = g; s.fillRect(0, 0, W, H);
  s.fillStyle = '#FFF1D6'; for (let j = 0; j < 90; j++) { s.globalAlpha = 0.35 + hash(j + 7) * 0.5; s.beginPath(); s.arc(hash(j) * W, hash(j + 90) ** 1.4 * H * 0.62, (0.5 + hash(j + 40) * 1.1) * Math.max(1, S * 0.9), 0, T); s.fill(); } s.globalAlpha = 1;
  if (i !== 4) { const mx = W * [0.72, 0.24, 0.8, 0.66][i], my = H * [0.27, 0.22, 0.3, 0.2][i], r = 25 * S; s.globalAlpha = 0.12; disc(s, mx, my, r * 1.7, '#FFF1C9'); s.globalAlpha = 1; disc(s, mx, my, r, '#FFEFC4'); s.globalAlpha = 0.5; disc(s, mx - r * 0.3, my - r * 0.2, r * 0.2, '#F0D9A0'); disc(s, mx + r * 0.35, my + r * 0.3, r * 0.26, '#F0D9A0'); disc(s, mx + r * 0.2, my - r * 0.45, r * 0.12, '#F0D9A0'); s.globalAlpha = 1; }

  const far = layer((c, wrap) => {
    const y = 300, hill = x => y - 22 - Math.sin(x / TILE * T * 2 + 1) * 16 - Math.sin(x / TILE * T * 5) * 7;
    if (i !== 1) wrap(i === 4 ? 620 : 420, c => { c.fillStyle = R.far; c.beginPath(); c.moveTo(-360, y + 30); c.quadraticCurveTo(-110, 210, -30, 84); c.quadraticCurveTo(-14, 90, 0, 85); c.quadraticCurveTo(16, 91, 30, 84); c.quadraticCurveTo(110, 210, 360, y + 30); c.fill(); c.fillStyle = R.snow; c.globalAlpha = 0.75; c.beginPath(); c.moveTo(-30, 84); c.quadraticCurveTo(-14, 90, 0, 85); c.quadraticCurveTo(16, 91, 30, 84); c.quadraticCurveTo(50, 118, 78, 153); c.lineTo(52, 142); c.lineTo(30, 164); c.lineTo(6, 142); c.lineTo(-22, 168); c.lineTo(-46, 144); c.lineTo(-78, 153); c.quadraticCurveTo(-50, 118, -30, 84); c.fill(); c.globalAlpha = 1; });
    else for (const [x, z] of [[40, 1.5], [130, 1.15], [300, 1.6], [390, 1.2], [560, 1.45], [690, 1.7], [840, 1.2], [930, 1.6], [1090, 1.3]]) wrap(x, c => { c.globalAlpha = 1; for (let j = 0; j < 4; j++) poly(c, R.far, 0, y - 150 * z + j * 30 * z, (22 + j * 13) * z, y - 88 * z + j * 34 * z, -(22 + j * 13) * z, y - 88 * z + j * 34 * z); });
    c.fillStyle = R.far; c.beginPath(); c.moveTo(-5, LH); for (let x = -5; x <= TILE + 5; x += 8) c.lineTo(x, hill(x)); c.lineTo(TILE + 5, LH); c.fill();
    for (let x = 20, j = 0; x < TILE - 30; x += 46 + hash(j) * 34, j++) { // tak med lys i vinduene
      if (i === 1 && hash(j + 60) < 0.7) continue; const w = 34 + hash(j + 20) * 26, b = hill(x) + 16, h = 26 + hash(j + 30) * 18; c.fillStyle = R.far2; c.fillRect(x - w / 2, b - h, w, h + 30); poly(c, R.far2, x - w / 2 - 8, b - h + 2, x, b - h - 18, x + w / 2 + 8, b - h + 2); c.globalAlpha = 0.6; poly(c, R.snow, x - w / 2 - 6, b - h, x, b - h - 19, x + w / 2 + 6, b - h, x, b - h - 12); c.globalAlpha = 0.85; for (const d of [-0.22, 0.2]) if (hash(j + d) < 0.8) box(c, x + w * d - 4, b - h + 9, 8, 9, 1.5, R.glow); c.globalAlpha = 1;
    }
    if (i === 1) { for (const [x, z] of [[610, 0.62], [660, 0.8], [730, 1.04]]) wrap(x, c => torii(c, 0, y + 10, z, '#A4505C', R)); wrap(210, c => pagoda(c, 0, y - 6, 1, R, R.far2)); }
    if (i === 2 || i === 3) wrap(i === 2 ? 860 : 170, c => pagoda(c, 0, y - 4, 1.15, R, R.far2));
    if (i === 4) { c.fillStyle = R.sky[2]; c.fillRect(0, y - 2, TILE, LH); c.globalAlpha = 0.35; c.fillStyle = R.sky[0]; c.fillRect(0, y - 2, TILE, LH); c.globalAlpha = 0.5; for (let j = 0; j < 70; j++) { const w = 12 + hash(j) * 46; box(c, hash(j + 5) * TILE, y + 6 + hash(j + 11) ** 1.5 * 100, w, 2.6, 1.3, j % 3 ? R.lamp[1] : '#FF9AB0'); } c.globalAlpha = 1; } // elva speiler lyktene
  });
  const mid = layer((c, wrap) => {
    const y = 338, B = [
      [[120, 'nudler', 178, 168], [420, 'dango', 150, 152], [800, 'nudler', 186, 172], [1050, 'fisk', 142, 148]],
      [[560, 'dango', 140, 144]],
      [[110, 'kake', 176, 166], [380, 'stjerne', 146, 152], [900, 'kake', 150, 156], [1090, 'fisk', 136, 146]],
      [[110, 'daruma', 176, 168], [330, 'kake', 142, 150], [860, 'nudler', 170, 164], [1080, 'daruma', 156, 154]],
      [[90, 'stjerne', 150, 154], [290, 'daruma', 160, 160], [700, 'nudler', 164, 164], [900, 'dango', 146, 152], [1090, 'fisk', 140, 148]],
    ][i];
    if (i === 1) for (const [x, z] of [[40, 1.25], [330, 1.05], [395, 1.3], [800, 1.35], [1000, 1.1]]) wrap(x, c => cedar(c, 0, y, z, R));
    B.forEach(([x, kind, w, h], n) => wrap(x, c => stall(c, 0, y, w, h, R, kind, n + i * 9)));
    if (i === 1) { for (const x of [170, 250, 700, 905, 1110]) wrap(x, c => stoneLamp(c, 0, y, 1.05, R)); wrap(210, c => torii(c, 0, y, 1.25, '#B4545A', R)); }
    if (i === 0) wrap(610, c => stoneLamp(c, 0, y, 1, R));
    if (i === 2) { wrap(650, c => pond(c, 0, y, R)); wrap(505, c => stoneLamp(c, 0, y, 0.95, R)); }
    if (i === 3) wrap(600, c => tower(c, 0, y, R));
    if (i === 4) { wrap(495, c => tower(c, 0, y, R)); }
    if (i > 2) for (let j = 0; j < (i === 4 ? 26 : 12); j++) wrap(hash(j + 3) * TILE, c => { snack(c, 0, y, 0.9 + hash(j + 8) * 0.5, j, R); if (j % 4 === 0) { c.fillStyle = R.near; c.fillRect(17, y - 44, 2.5, 34); lamp(c, 19, y - 45, 6, R.lamp[1], R); } }); // andre snacks på besøk, sett bakfra
    c.fillStyle = R.mid; c.fillRect(0, y - 3, TILE, LH); c.fillStyle = R.snow; c.globalAlpha = 0.55; c.beginPath(); c.moveTo(0, y + 6); for (let x = 0; x <= TILE; x += 40) c.quadraticCurveTo(x + 20, y - 5 + hash(x) * 5, x + 40, y + 2 + (x + 40 < TILE ? hash(x + 1) * 4 : 4)); c.lineTo(TILE, y + 12); c.lineTo(0, y + 12); c.fill(); c.globalAlpha = 1;
  });
  const near = layer((c, wrap) => {
    if (R.rows > 3) string(c, wrap, -58, 34, 7, 11, R, 60);
    if (R.rows > 2) string(c, wrap, -22, 34, 6, 12, R, 40);
    if (R.rows > 1) string(c, wrap, -48, 14, 6, 13, R, 20);
    string(c, wrap, i === 1 ? -44 : -34, 24, i === 1 ? 3 : 5, 16, R, 1);
  }, 200);
  // Brett 15 er et tårn. Der ligger det skyer mellom fjellet og bodene, og de glir forbi på vei opp (sink: så mange skjermhøyder laget synker)
  const sky2 = i === 4 && layer((c, wrap) => {
    for (const [x, y, z, f] of [[90, 60, 1, '#33316E'], [420, 20, 1.3, '#3D3A7E'], [760, 84, 1.05, '#33316E'], [1040, 34, 1.2, '#3D3A7E']]) wrap(x, c => { for (const [dx, dy, r] of [[-92, 12, 26], [-52, 0, 38], [0, -10, 50], [54, 2, 38], [96, 13, 24]]) disc(c, dx * z, y + dy * z, r * z, f, r * z * 0.62); });
  }, 220);
  return { sky, layers: [[far, 0.08, 0.35, LH, 0.3], [mid, 0.2, 0.65, LH, 0.95], ...(sky2 ? [[sky2, 0.27, 0, 220, 1.5, -0.85]] : []), [near, 0.34, 1, 200, 0]] };
}

// Hvor i laget er det noe å se? [første rad med noe, raden der alt under er helt tett], som andel av høyden. Målt på en liten
// kopi. Trege telefoner betaler for hver piksel, også de tomme og de som havner bak noe annet.
function span(cv) {
  const h = 128, c = newCanvas(64, h).getContext('2d', { willReadFrequently: true }); c.imageSmoothingQuality = 'high'; c.drawImage(cv, 0, 0, 64, h);
  const d = c.getImageData(0, 0, 64, h).data, row = y => { let lo = 255, hi = 0; for (let x = 0; x < 64; x++) { const a = d[(y * 64 + x) * 4 + 3]; lo = Math.min(lo, a); hi = Math.max(hi, a); } return [lo, hi]; };
  let a = 0, b = h; while (a < h && !row(a)[1]) a++; while (b > 0 && row(b - 1)[0] === 255) b--;
  return [Math.max(0, a - 2) / h, b === h ? 9 : (b + 2) / h];
}

export function createStreet() {
  let now = null, bursts = [], next = 0, n = 0;
  // Fyrverkeriet langt borte: noen få prikker i flate farger, bak fjellet
  function far(ctx, R, t, W, H, S) {
    if (!R.fire) return;
    if (t > next || next - t > 20) { next = t + R.fire * (0.6 + hash(n) * 0.8); n++; bursts.push({ x: (0.06 + 0.88 * hash(n * 3)) * W, y: (0.12 + 0.26 * hash(n * 3 + 1)) * H, r: (38 + 40 * hash(n * 3 + 2)) * S, t, c: ['#FF9AB0', '#FFD368', '#8FE0E0', '#C9A7F5', '#FFF1D6'][n % 5] }); if (bursts.length > 5) bursts.shift(); }
    for (let i = bursts.length - 1; i >= 0; i--) {
      const b = bursts[i], u = (t - b.t) / 1.9; if (u >= 1 || u < 0) { bursts.splice(i, 1); continue; }
      const e = 1 - (1 - Math.min(1, u * 1.7)) ** 3, drop = u * u * 26 * S; ctx.globalAlpha = Math.min(1, (1 - u) * 1.9) * 0.9; ctx.strokeStyle = b.c; ctx.lineWidth = 2.6 * S; ctx.lineCap = 'round'; ctx.beginPath();
      for (const [m, q] of [[16, 1], [9, 0.52]]) for (let j = 0; j < m; j++) { const a = j / m * T + q, r0 = b.r * q * e * (0.55 + u * 0.4), r1 = b.r * q * e; ctx.moveTo(b.x + Math.cos(a) * r0, b.y + Math.sin(a) * r0 + drop); ctx.lineTo(b.x + Math.cos(a) * r1, b.y + Math.sin(a) * r1 + drop); } ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  return {
    draw(ctx, theme, cam, W, H, dpr, t, still, end = H) { // end: herfra og ned dekker bakken hele skjermen
      const S = H / (LH - UP), k = Math.min(dpr, 1.5) * S;
      if (!now || now.theme !== theme || now.k !== k || now.W !== W || now.H !== H || now.dpr !== dpr) now = { theme, k, W, H, dpr, ...paint(theme, k, W, H, S, dpr) };
      const w = TILE * S, up = Math.max(0, Math.min(1, -cam.up / 500));
      now.spans = now.spans || now.layers.map(l => span(l[0]));
      const lift = theme === 4 ? Math.max(0, Math.min(1, (2250 - cam.y) / 1550)) : 0;       // hvor høyt oppe i tårnet er vi? Markedet synker, og himmelen blir igjen
      const top = ([, , rise, high, sink, from]) => (from !== undefined ? (from + lift * sink) * H : (high === LH ? -UP * S * (1 - up * rise) : Math.min(0, -UP * S * (1 - up))) + lift * sink * H * 0.62);
      const until = i => now.layers.reduce((m, l, j) => (j < i ? m : Math.min(m, Math.ceil(top(l) + now.spans[j][1] * l[3] * S) + 1)), Math.min(H, end)); // lenger ned dekker de nærmere lagene alt
      ctx.imageSmoothingQuality = 'low'; const q = Math.max(0, until(0)); if (q) { const c = now.sky, h = Math.min(c.height, Math.ceil(q * dpr)); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(c, 0, 0, c.width, h, 0, 0, c.width, h); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
      if (!still) far(ctx, STREETS[theme], t, W, H, S);
      now.layers.forEach((l, i) => {
        const [cv, f, , high] = l, h = high * S, y = top(l), a = Math.max(0, -y / h, now.spans[i][0]), b = Math.min(1, (until(i + 1) - y) / h); if (b <= a) return;
        let x = -((cam.x * cam.z * f) % w); if (x > 0) x -= w;
        for (; x < W; x += w) if (x + w > 0) ctx.drawImage(cv, 0, a * cv.height, cv.width, (b - a) * cv.height, x, y + a * h, w, (b - a) * h);
      });
    },
  };
}
