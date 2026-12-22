// Bakgrunnen i verden 2: et kjøkken om natta. Lunt og litt ondt, aldri ekkelt.
//
// Tre lag som glir i hver sin fart: veggen (dekker hele bildet), komfyrer og gryter, og det som henger foran.
// Alt males én gang per brett og størrelse, i flate farger uten strek, så figurene foran er det skarpeste i bildet.
const T = Math.PI * 2, TILE = 1200, LH = 470, UP = 70; // UP: så mye finnes over bildekanten når kameraet ser oppover

const YE = '#FFC531', CR = '#FFE9C4';
// wall: veggen ovenfra og ned, mid/near: møblene og det som henger, lit: komfyrlys, hang: hva som henger foran, big: hva veggen viser
export const ROOMS = [
  { wall: ['#4A3A66', '#7C4A68', '#C87355'], tile: '#FFE1C4', mid: '#5C3B60', mid2: '#734A6C', near: '#40304F', near2: '#57426A', lit: '#FF9A3D', hang: 'gryte', big: 'vindu', air: '#FFB45E' },
  { wall: ['#263F5C', '#3F5C78', '#A9807A'], tile: '#D5F0F0', mid: '#35506A', mid2: '#456882', near: '#26384F', near2: '#3A5268', lit: '#FF7A52', hang: 'lykt', big: 'hylle', air: '#FFC98A' },
  { wall: ['#54304C', '#85475A', '#D08A6E'], tile: '#FFE3D2', mid: '#673A52', mid2: '#834C60', near: '#472A42', near2: '#613B56', lit: '#FFB04A', hang: 'sleiv', big: 'damp', air: '#FFF0E2' },
  { wall: ['#33345F', '#56528A', '#B4849E'], tile: '#E3DDFF', mid: '#464577', mid2: '#5B5A92', near: '#30305A', near2: '#474676', lit: '#FF8A5C', hang: 'kniv', big: 'vindu', air: '#FFB7A0' },
  { wall: ['#2A2450', '#553C72', '#B8667A'], tile: '#F2D8FF', mid: '#3F2F63', mid2: '#56417C', near: '#2B2149', near2: '#443465', lit: '#FFA244', hang: 'blanda', big: 'maane', air: '#FFC06A' },
];
const hash = i => { const s = Math.sin(i * 127.1 + 3) * 43758.5; return s - Math.floor(s); };

function newCanvas(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; }
const box = (c, x, y, w, h, r, f) => { c.fillStyle = f; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
const disc = (c, x, y, rx, f, ry = rx) => { c.fillStyle = f; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, T); c.fill(); };
const poly = (c, f, ...p) => { c.fillStyle = f; c.beginPath(); for (let i = 0; i < p.length; i += 2) c[i ? 'lineTo' : 'moveTo'](p[i], p[i + 1]); c.closePath(); c.fill(); };

// Skrå øyne og tannrekke. s = halv bredde.
function scowl(c, x, y, s, f, teeth = true) {
  c.fillStyle = f;
  for (const d of [-1, 1]) { c.beginPath(); c.moveTo(x + d * s * 0.95, y - s * 0.52); c.lineTo(x + d * s * 0.2, y - s * 0.12); c.quadraticCurveTo(x + d * s * 0.62, y + s * 0.2, x + d * s * 0.95, y - s * 0.52); c.fill(); }
  c.beginPath(); c.moveTo(x - s, y + s * 0.25);
  if (teeth) { const n = 6; for (let i = 1; i <= n; i++) c.lineTo(x - s + (i - 0.5) / n * 2 * s, y + s * (0.42 + (i % 2) * 0.2)), c.lineTo(x - s + i / n * 2 * s, y + s * (0.3 + 0.12 * Math.sin(i / n * Math.PI))); }
  c.quadraticCurveTo(x, y + s * 1.25, x - s, y + s * 0.25); c.fill();
}
function moon(c, x, y, r) { // måne som gliser litt for bredt
  c.globalAlpha = 0.14; disc(c, x, y, r * 1.3, '#FFF1C9'); c.globalAlpha = 1; disc(c, x, y, r, '#FFE9AE');
  [[-0.55, -0.6, 0.12], [0.62, -0.5, 0.09], [0.1, -0.78, 0.07], [-0.78, 0.1, 0.07]].forEach(([a, b, q]) => disc(c, x + a * r, y + b * r, q * r, '#F2D28A'));
  const D = '#4A3560';
  for (const d of [-1, 1]) {
    c.fillStyle = D; c.beginPath(); c.moveTo(x + d * r * 0.62, y - r * 0.4); c.quadraticCurveTo(x + d * r * 0.36, y - r * 0.36, x + d * r * 0.16, y - r * 0.12); c.quadraticCurveTo(x + d * r * 0.5, y + r * 0.1, x + d * r * 0.62, y - r * 0.4); c.fill();
  }
  const lip = () => { c.beginPath(); c.moveTo(x - r * 0.68, y + r * 0.12); c.quadraticCurveTo(x, y + r * 0.52, x + r * 0.68, y + r * 0.12); c.quadraticCurveTo(x + r * 0.2, y + r * 0.98, x - r * 0.05, y + r * 0.8); c.quadraticCurveTo(x - r * 0.5, y + r * 0.72, x - r * 0.68, y + r * 0.12); };
  lip(); c.fillStyle = D; c.fill(); c.save(); lip(); c.clip(); c.fillStyle = '#FFF6DC';
  for (let i = -4; i < 5; i++) { const q = x + i * r * 0.15; c.beginPath(); c.moveTo(q - r * 0.07, y); c.lineTo(q + r * 0.07, y); c.lineTo(q + r * 0.055, y + r * (0.55 - Math.abs(i) * 0.05)); c.lineTo(q - r * 0.055, y + r * (0.55 - Math.abs(i) * 0.05)); c.fill(); }
  c.restore();
}
const steam = (c, x, y, z, a = 0.13) => { c.globalAlpha = a; [[0, 0, 20], [12, -24, 25], [-12, -50, 31], [14, -84, 37], [-8, -122, 42]].forEach(([dx, dy, r]) => disc(c, x + dx * z, y + dy * z, r * z, '#FFF4E6')); c.globalAlpha = 1; };
const glow = (c, x, y, r, f) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, f); g.addColorStop(1, 'rgba(255,150,60,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); };

// ---------- det som står på gulvet ----------
function stove(c, x, y, R) { // ovnen har tenner bak glasset
  box(c, x - 92, y - 170, 184, 190, 14, R.mid2); box(c, x - 100, y - 180, 200, 16, 7, R.near);
  for (const d of [-60, -20, 20, 60]) disc(c, x + d, y - 148, 9, R.near), box(c, x + d - 1.5, y - 156, 3, 9, 1.5, R.lit);
  box(c, x - 74, y - 128, 148, 104, 16, R.near); box(c, x - 64, y - 118, 128, 84, 12, R.lit);
  c.globalAlpha = 0.5; disc(c, x, y - 58, 52, YE, 24); c.globalAlpha = 1; scowl(c, x, y - 84, 40, R.near);
  for (const d of [-52, 52]) box(c, x + d - 32, y - 188, 64, 7, 3.5, R.near);
}
function pot(c, x, y, z, R, face) {
  c.save(); c.translate(x, y); c.scale(z, z);
  box(c, -58, -62, 116, 62, [6, 6, 22, 22], R.near); box(c, -74, -54, 18, 12, 6, R.near); box(c, 56, -54, 18, 12, 6, R.near);
  c.rotate(-0.07); box(c, -62, -76, 124, 13, 6, R.mid2); disc(c, 0, -82, 8, R.mid2); c.rotate(0.07);
  if (face) scowl(c, 0, -36, 24, R.lit); else { c.globalAlpha = 0.25; box(c, -48, -52, 9, 36, 4.5, CR); c.globalAlpha = 1; }
  for (let i = 0; i < 3; i++) { c.globalAlpha = 0.9; poly(c, R.lit, -34 + i * 26, 0, -25 + i * 26, 12, -16 + i * 26, 0); } c.globalAlpha = 1; // koker over
  c.restore(); steam(c, x + 10 * z, y - 100 * z, z);
}
function fridge(c, x, y, R) { // kjøleskapet følger med
  box(c, x - 56, y - 262, 112, 280, 16, R.mid2); c.fillStyle = R.near; c.fillRect(x - 56, y - 168, 112, 6); box(c, x + 34, y - 214, 8, 36, 4, R.near); box(c, x + 34, y - 152, 8, 52, 4, R.near);
  c.globalAlpha = 0.9; box(c, x - 40, y - 236, 34, 26, 3, CR); c.globalAlpha = 1; scowl(c, x - 23, y - 226, 10, R.near, false); disc(c, x - 23, y - 238, 4, R.lit);
}
function shelf(c, x, y, w, R, n = 0) {
  box(c, x - w / 2, y, w, 9, 3, R.near); poly(c, R.near, x - w / 2 + 20, y + 8, x - w / 2 + 34, y + 8, x - w / 2 + 20, y + 26); poly(c, R.near, x + w / 2 - 20, y + 8, x + w / 2 - 34, y + 8, x + w / 2 - 20, y + 26);
  for (let i = 0, q = x - w / 2 + 24; q < x + w / 2 - 14; i++) {
    const v = hash(i * 3 + n), h = 26 + v * 30, b = 22 + hash(i + n + 5) * 12; box(c, q - b / 2, y - h, b, h, [8, 8, 3, 3], i % 2 ? R.mid2 : R.mid); box(c, q - b / 2 + 3, y - h - 7, b - 6, 8, 3, R.near);
    if (i % 3 === 1) { disc(c, q - 5, y - h * 0.5, 3.6, YE, 4.6); disc(c, q + 5, y - h * 0.5, 3.6, YE, 4.6); disc(c, q - 4, y - h * 0.5, 1.7, R.near); disc(c, q + 6, y - h * 0.5, 1.7, R.near); } // noe bor i syltetøyet
    q += b + 11;
  }
}

// ---------- det som henger ----------
const HANG = {
  kniv(c, R, z) { box(c, -7, 6, 14, 44, 5, R.near2); disc(c, 0, 16, 2.6, R.near); c.fillStyle = '#A9A6C9'; c.beginPath(); c.moveTo(-9, 50); c.lineTo(11, 50); c.lineTo(11, 128); c.quadraticCurveTo(-8, 112, -9, 50); c.fill(); c.globalAlpha = 0.5; poly(c, '#fff', 7, 54, 11, 54, 11, 124, 7, 118); c.globalAlpha = 1; },
  klyver(c, R) { box(c, -7, 6, 14, 40, 5, R.near2); box(c, -30, 46, 52, 66, [4, 8, 4, 8], '#9C99BE'); disc(c, -20, 57, 4, R.near); c.globalAlpha = 0.5; c.fillStyle = '#fff'; c.fillRect(-30, 105, 50, 5); c.globalAlpha = 1; },
  sleiv(c, R) { box(c, -4, 4, 8, 88, 4, R.near2); disc(c, 4, 102, 23, R.near2, 19); disc(c, 4, 97, 17, R.near, 9); },
  visp(c, R) { box(c, -5, 4, 10, 44, 5, R.near2); c.strokeStyle = R.near2; c.lineWidth = 3.5; for (const w of [8, 18, 27]) { c.beginPath(); c.moveTo(-3, 46); c.bezierCurveTo(-w, 80, -w, 118, 0, 120); c.bezierCurveTo(w, 118, w, 80, 3, 46); c.stroke(); } },
  gryte(c, R) { box(c, -5, 4, 10, 48, 5, R.near2); disc(c, 0, 88, 42, R.near); disc(c, 0, 88, 34, R.near2); scowl(c, 0, 86, 17, R.lit); },
  lykt(c, R) { c.fillStyle = R.near; c.fillRect(-1.5, 0, 3, 24); box(c, -16, 20, 32, 9, 3, R.near); c.globalAlpha = 0.22; disc(c, 0, 62, 64, '#FF9A5C'); c.globalAlpha = 1;
    disc(c, 0, 60, 37, '#D9503F', 35); c.strokeStyle = '#B23B36'; c.lineWidth = 2.5; for (const q of [-19, -7, 6, 19]) { const w = 37 * Math.sqrt(1 - (q / 35) ** 2); c.beginPath(); c.moveTo(-w, 60 + q); c.quadraticCurveTo(0, 66 + q, w, 60 + q); c.stroke(); }
    scowl(c, 0, 58, 21, '#FFD873'); box(c, -14, 92, 28, 8, 3, R.near); c.fillRect(-1.5, 98, 3, 24); },
  chili(c, R) { c.fillStyle = R.near; c.fillRect(-1.5, 0, 3, 80); for (let i = 0; i < 8; i++) { c.save(); c.translate(0, 16 + i * 10); c.rotate((i % 2 ? 1 : -1) * 0.75); disc(c, 0, 13, 5.5, i % 3 ? '#B8424A' : '#D2584C', 14); c.restore(); } },
};
const RAIL = { gryte: ['gryte', 'sleiv', 'kniv', 'chili', 'visp', 'gryte', 'klyver', 'sleiv'], lykt: ['lykt', 'chili', 'lykt', 'lykt', 'sleiv', 'lykt', 'chili', 'lykt'], sleiv: ['sleiv', 'visp', 'chili', 'gryte', 'sleiv', 'visp', 'lykt', 'chili'], kniv: ['kniv', 'klyver', 'kniv', 'sleiv', 'kniv', 'klyver', 'kniv', 'kniv'], blanda: ['lykt', 'kniv', 'chili', 'klyver', 'lykt', 'gryte', 'kniv', 'chili'] };

function paint(i, k) {
  const R = ROOMS[i];
  const layer = (f, high = LH) => {
    const cv = newCanvas(TILE * k, high * k), c = cv.getContext('2d'); c.scale(cv.width / TILE, cv.height / high); c.translate(0, UP);
    f(c, (x, g) => [-TILE, 0, TILE].forEach(o => { if (x + o < -320 || x + o > TILE + 320) return; c.save(); c.translate(x + o, 0); g(c); c.restore(); })); return cv;
  };
  const wall = layer((c, wrap) => {
    const g = c.createLinearGradient(0, -UP, 0, LH - UP); g.addColorStop(0, R.wall[0]); g.addColorStop(0.55, R.wall[1]); g.addColorStop(1, R.wall[2]); c.fillStyle = g; c.fillRect(0, -UP, TILE, LH);
    c.strokeStyle = R.tile; c.globalAlpha = 0.085; c.lineWidth = 2; c.beginPath(); // fliser
    for (let y = -40, j = 0; y < LH; y += 50, j++) { c.moveTo(0, y); c.lineTo(TILE, y); for (let x = j % 2 ? 25 : 0; x < TILE; x += 50) { c.moveTo(x, y); c.lineTo(x, y + 50); } } c.stroke();
    c.globalAlpha = 0.07; c.fillStyle = R.tile; for (let q = 0; q < 26; q++) { const j = Math.floor(hash(q) * 8), x = Math.floor(hash(q + 50) * 23) * 50 + (j % 2 ? 25 : 0); c.fillRect(x + 1, j * 50 - 39, 48, 48); } c.globalAlpha = 1;
    const win = (x, y, w, h, r) => wrap(x, c => { // vindu mot natta
      box(c, -w / 2 - 12, y - 12, w + 24, h + 24, r + 8, R.mid2); c.save(); c.beginPath(); c.roundRect(-w / 2, y, w, h, r); c.clip(); c.fillStyle = '#1E2148'; c.fillRect(-w / 2, y, w, h);
      for (let q = 0; q < 16; q++) disc(c, (hash(q + x) - 0.5) * w, y + hash(q + 31) * h, 1 + hash(q + 9), '#FFF1D6'); moon(c, w * 0.1, y + h * 0.48, Math.min(w, h) * 0.34); c.restore();
      c.fillStyle = R.mid2; c.fillRect(-w / 2, y + h * 0.88, w, 9); box(c, -w / 2 - 20, y + h + 8, w + 40, 13, 5, R.mid);
    });
    if (R.big === 'vindu') { win(600, 44, 170, 150, 20); wrap(250, c => shelf(c, 0, 150, 240, R, 3)); }
    if (R.big === 'hylle') { wrap(300, c => { shelf(c, 0, 116, 320, R, 1); shelf(c, 20, 208, 300, R, 7); }); wrap(880, c => { shelf(c, 0, 150, 260, R, 12); }); }
    if (R.big === 'damp') { wrap(270, c => shelf(c, 0, 130, 260, R, 9)); win(860, 60, 130, 140, 65); for (const [x, y, z] of [[120, 330, 2], [520, 300, 2.4], [720, 340, 2], [1050, 310, 2.3]]) wrap(x, c => steam(c, 0, y, z, 0.07)); }
    if (R.big === 'maane') { win(640, 2, 290, 270, 145); wrap(120, c => shelf(c, 0, 160, 230, R, 4)); }
    for (let x = 0; x < 3; x++) wrap(180 + x * 420, c => glow(c, 0, 330, 210, 'rgba(255,150,70,.32)'));
  });
  const mid = layer((c, wrap) => {
    const y = 330, L = [c => stove(c, 0, y, R), c => fridge(c, 0, y, R), c => { box(c, -86, y - 62, 172, 90, 8, R.mid); pot(c, 0, y - 62, 1.15, R, true); }, c => { box(c, -70, y - 60, 140, 80, 8, R.mid); pot(c, -4, y - 60, 0.8, R, false); }];
    const place = [[0, 2, 3, 1], [1, 0, 3, 2], [2, 3, 0, 2], [0, 3, 2, 1], [0, 2, 3, 1]][i];
    place.forEach((q, n) => wrap([210, 500, 800, 1060][n], L[q]));
    if (place[0] === 0 || i === 1) wrap(i === 1 ? 500 : 210, c => { poly(c, R.mid, -104, 92, 104, 92, 58, 34, -58, 34); c.fillStyle = R.mid; c.fillRect(-42, -UP, 84, UP + 40); box(c, -110, 88, 220, 15, 6, R.near); pot(c, 34, y - 188, 0.62, R, false); }); // ventilator
    c.fillStyle = R.mid; c.fillRect(0, y - 4, TILE, LH); c.fillStyle = R.near; c.globalAlpha = 0.5; c.fillRect(0, y - 4, TILE, 7); c.globalAlpha = 1;
  });
  const near = layer((c, wrap) => {
    c.fillStyle = R.near; c.fillRect(0, 14 - UP, TILE, 10); // stang under taket, høyt nok til at brettet er fritt
    RAIL[R.hang].forEach((n, q) => wrap(75 + q * 150 + (hash(q + i * 9) - 0.5) * 50, c => { const z = 0.82 + hash(q + i) * 0.3; c.translate(0, 18 - UP); c.fillStyle = R.near; c.fillRect(-1.5, 0, 3, 30 + hash(q * 5 + i) * 36); c.translate(0, 26 + hash(q * 5 + i) * 36); c.rotate((hash(q + 3) - 0.5) * 0.16); c.scale(z, z); HANG[n](c, R); }));
  }, 250);
  return [[wall, 0.07, 0.25, LH], [mid, 0.2, 0.6, LH], [near, 0.36, 1, 250]];
}

export function createKitchen() {
  let now = null;
  return {
    draw(ctx, theme, cam, W, H, dpr) {
      const S = H / (LH - UP), k = Math.min(dpr, 1.5) * S;
      if (!now || now.theme !== theme || now.k !== k) now = { theme, k, layers: paint(theme, k) };
      const w = TILE * S, up = Math.max(0, Math.min(1, -cam.up / 500));
      ctx.imageSmoothingQuality = 'low';
      for (const [cv, f, rise, high] of now.layers) {
        let x = -((cam.x * cam.z * f) % w); if (x > 0) x -= w;
        const y = Math.min(0, -UP * S * (1 - up * rise));
        for (; x < W; x += w) if (x + w > 0) ctx.drawImage(cv, x, y, w, high * S);
      }
    },
  };
}
