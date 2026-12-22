// Verktøykassa til filmene: tid, bevegelse, små ting som går igjen, og snacks som kan spille teater.
//
// Alt her er rene funksjoner av tiden. Ingen Math.random og ingenting som huskes fra bilde til bilde, så et hvilket
// som helst øyeblikk kan tegnes for seg: den som blir med midt i filmen, ser akkurat det de andre ser.
// Mål: scenen er 960 x 540 med (0, 0) i midten og y nedover. Hva en film får å tegne med (k), står øverst i player.js.
import { drawChar } from '../sprites.js';

export const CR = '#FFF1D6', RD = '#E5322D', IN = '#1D1A2B', TE = '#1F9E9A', YE = '#FFC531', PK = '#FF8FA3', WH = '#FFFEFA', NATT = '#141233';
export const TAU = Math.PI * 2;
export const FONT = 'ui-rounded,"SF Pro Rounded","Hiragino Maru Gothic ProN",Nunito,"Arial Rounded MT Bold",Inter,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif';

// ---------------------------------------------------------------- tid og bevegelse

export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const mix = (a, b, k) => (Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * k) : a + (b - a) * k);
export const hash = (i) => { const s = Math.sin(i * 127.1 + 3) * 43758.5; return s - Math.floor(s); }; // «tilfeldig», men alltid likt for samme tall

export const ease = {
  jevn: (k) => k,
  inn: (k) => k * k * k,
  ut: (k) => 1 - (1 - k) ** 3,
  innut: (k) => (k < 0.5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2),
  sprett: (k) => { const c = 1.9; return 1 + (c + 1) * (k - 1) ** 3 + c * (k - 1) ** 2; },                                      // litt for langt, og tilbake
  strikk: (k) => (k <= 0 ? 0 : k >= 1 ? 1 : 2 ** (-9 * k) * Math.sin((k * 9 - 0.75) * TAU / 3) + 1),                             // dirrer på plass
  hopp: (k) => { const n = 7.5625, d = 2.75; return k < 1 / d ? n * k * k : k < 2 / d ? n * (k -= 1.5 / d) * k + 0.75 : k < 2.5 / d ? n * (k -= 2.25 / d) * k + 0.9375 : n * (k -= 2.625 / d) * k + 0.984375; }, // faller og spretter
};
// 0 før a, 1 etter b, og jevnt (eller med en ease) imellom
export const ramp = (t, a, b, f = ease.innut) => f(clamp((t - a) / (b - a || 1e-6)));
// 1 mellom a og b, myk i begge ender
export const span = (t, a, b, soft = 0.25) => ramp(t, a, a + soft) * (1 - ramp(t, b - soft, b));
// Nøkkelbilder: key(t, [[0, -400], [2.5, 0, ease.ut], [4, 300]]). Verdien kan være et tall eller en liste med tall.
export function key(t, list) {
  if (t <= list[0][0]) return list[0][1];
  for (let i = 1; i < list.length; i++) { const [b, v, f = ease.innut] = list[i]; if (t < b) { const [a, u] = list[i - 1]; return mix(u, v, f(clamp((t - a) / (b - a || 1e-6)))); } }
  return list[list.length - 1][1];
}
// Et hopp fra a til b sekunder: høyden (0..1) i en fin bue
export const hop = (t, a, b) => { const k = (t - a) / (b - a); return k <= 0 || k >= 1 ? 0 : 4 * k * (1 - k); };
// Klem ved avspark og landing, til opts.squash. 1 når det ikke skjer noe.
export const squash = (t, a, b) => 1 - 0.2 * (span(t, a - 0.12, a + 0.02, 0.06) + span(t, b, b + 0.16, 0.05)) + 0.1 * hop(t, a, b);

// ---------------------------------------------------------------- strek og farge

export const ink = (c, lw = 5, color = IN) => { c.lineWidth = lw; c.strokeStyle = color; c.lineJoin = c.lineCap = 'round'; c.stroke(); };
export const fill = (c, f, lw = 0) => { c.fillStyle = f; c.fill(); if (lw) ink(c, lw); };
export const box = (c, x, y, w, h, r, f, lw = 0) => { c.beginPath(); c.roundRect(x, y, w, h, r); fill(c, f, lw); };
export const disc = (c, x, y, r, f, lw = 0, ry = r) => { c.beginPath(); c.ellipse(x, y, r, ry, 0, 0, TAU); fill(c, f, lw); };
export const poly = (c, f, lw, ...p) => { c.beginPath(); for (let i = 0; i < p.length; i += 2) c[i ? 'lineTo' : 'moveTo'](p[i], p[i + 1]); c.closePath(); fill(c, f, lw); };
export const line = (c, lw, color, ...p) => { c.beginPath(); for (let i = 0; i < p.length; i += 2) c[i ? 'lineTo' : 'moveTo'](p[i], p[i + 1]); ink(c, lw, color); };
export const put = (c, x, y, paint, rot = 0, sx = 1, sy = sx) => { c.save(); c.translate(x, y); if (rot) c.rotate(rot); if (sx !== 1 || sy !== 1) c.scale(sx, sy); paint(c); c.restore(); };
export const faded = (c, a, paint) => { if (a <= 0.004) return; const was = c.globalAlpha; c.globalAlpha = was * clamp(a); paint(c); c.globalAlpha = was; };
export function glow(c, x, y, r, rgb, a) { // mykt lys, rgb som '255,197,49'
  if (a <= 0.004 || r <= 0) return;
  const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${rgb},${clamp(a)})`); g.addColorStop(0.5, `rgba(${rgb},${clamp(a) * 0.35})`); g.addColorStop(1, `rgba(${rgb},0)`);
  c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r);
}
const hex = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
export const tone = (a, b, k) => `rgb(${mix(hex(a), hex(b), clamp(k)).map(Math.round)})`; // farge mellom to '#rrggbb'

// ---------------------------------------------------------------- ansiktene til snacksene

// Tegnes i figurens eget ansikt: øynene i x = ±17, y = 0, munnen rundt y = 8. Kinnene er der fra før.
const eyes = (c, t, rx, ry, dx = 0, dy = 0) => { const b = (t % 2.6) < 0.12; c.fillStyle = IN; for (const d of [-17, 17]) { c.beginPath(); c.ellipse(d + dx, dy, rx, b ? 1.4 : ry, 0, 0, TAU); c.fill(); } };
const brows = (c, tilt, y = -15) => { for (const d of [-1, 1]) line(c, 4.6, IN, d * 26, y - tilt, d * 10, y + tilt); }; // tilt > 0 er sint, < 0 er bekymret
const mouth = (c, r, color = '#B3262F', y = 10, ry = r) => disc(c, 0, y, r, color, 3.6, ry);
const curve = (c, w, y, bend, lw = 4.4) => { c.beginPath(); c.moveTo(-w, y); c.quadraticCurveTo(0, y + bend, w, y); ink(c, lw); };
export const MIENER = {
  glad: (c, t) => { eyes(c, t, 6.4, 8); curve(c, 7, 8, 8); },
  jubel: (c) => { for (const d of [-17, 17]) { c.beginPath(); c.moveTo(d - 7, 3); c.quadraticCurveTo(d, -10, d + 7, 3); ink(c, 5); } c.beginPath(); c.moveTo(-11, 6); c.lineTo(11, 6); c.quadraticCurveTo(9, 21, 0, 21); c.quadraticCurveTo(-9, 21, -11, 6); c.closePath(); fill(c, '#B3262F', 3.8); },
  sov: (c, t) => { for (const d of [-17, 17]) { c.beginPath(); c.moveTo(d - 7, 0); c.quadraticCurveTo(d, 7, d + 7, 0); ink(c, 4.4); } mouth(c, 3 + Math.sin(t * 2.2) * 1.2, '#7C2036', 11); },
  gisp: (c, t) => { eyes(c, t + 1, 7.6, 10.5, 0, -2); c.fillStyle = '#fff'; for (const d of [-17, 17]) { c.beginPath(); c.arc(d + 2.4, -6, 2.4, 0, TAU); c.fill(); } mouth(c, 6, '#7C2036', 14, 7.5); },
  sur: (c, t) => { eyes(c, t, 6.2, 7, 0, 1); brows(c, 4.5, -11); curve(c, 8, 14, -7); },
  rop: (c) => { eyes(c, 1, 6.2, 7, 0, 0); brows(c, 5, -13); c.beginPath(); c.moveTo(-11, 8); c.quadraticCurveTo(0, 3, 11, 8); c.quadraticCurveTo(12, 23, 0, 23); c.quadraticCurveTo(-12, 23, -11, 8); c.closePath(); fill(c, '#7C2036', 3.8); disc(c, 0, 19, 5, '#FF7F95', 0, 3); },
  redd: (c, t) => { eyes(c, t + 1, 5, 7.4); brows(c, -4.5, -15); c.beginPath(); c.moveTo(-10, 11); c.quadraticCurveTo(-5, 6, 0, 11); c.quadraticCurveTo(5, 16, 10, 11); ink(c, 4.2); },
  lei: (c, t) => { eyes(c, t, 6.2, 7, 0, 2); brows(c, -4, -13); curve(c, 7, 14, -6); },
  svelg: (c, t) => { eyes(c, t + 1, 5.4, 9, 0, -1); brows(c, -3, -17); line(c, 4.4, IN, -5, 12, 5, 12); },
  stirr: (c) => { eyes(c, 1, 6.4, 8); line(c, 4.2, IN, -5, 10, 5, 10); },
  knip: (c) => { for (const d of [-1, 1]) line(c, 4.8, IN, d * 23, -6, d * 11, 0, d * 23, 6); curve(c, 7, 13, -4); },
};

// En snack med føttene i (x, y). size = høyden. Alt fra drawChar virker (face, moving, air, squash, hat, choco, dead), og i tillegg:
//   mien   en av MIENER, look [-1..1, -1..1] hvor den ser, rot vinkel rundt føttene
export function snack(c, char, x, y, size, t, { mien, look, rot = 0, ...opts } = {}) {
  const w = size * 0.9, m = mien || look ? MIENER[mien || 'glad'] || MIENER.glad : null;
  put(c, x, y, () => drawChar(c, char, -w / 2, -size, w, size, { t, face: 0, ...opts, mien: m && ((q, at) => { if (look) q.translate(look[0] * 7, look[1] * 6); m(q, at); }) }), rot);
}

// ---------------------------------------------------------------- små ting

// Stjerna. lit: 0 slukket, 1 lyser, 2 lyser mer enn noen gang. (x, y) er midten, r er ute til spissen.
export function star(c, x, y, r, t, { lit = 1, rot = Math.sin(t * 1.7) * 0.08, calm = false, face = true } = {}) {
  const on = clamp(lit), far = r * (2.2 + lit * 1.1), beat = calm ? 1 : 0.94 + 0.06 * Math.sin(t * 3);
  glow(c, x, y, far * beat, '255,214,90', 0.5 * on + 0.2 * clamp(lit - 1));
  if (on > 0.3) put(c, x, y, () => faded(c, (on - 0.3) * (0.4 + 0.3 * clamp(lit - 1)), () => { // stråler som går sakte rundt
    for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, l = r * (i % 2 ? 1.75 : 2.15) * (0.9 + 0.35 * clamp(lit - 1)); line(c, r * 0.09, '#FFE9A0', Math.cos(a) * r * 1.35, Math.sin(a) * r * 1.35, Math.cos(a) * l, Math.sin(a) * l); }
  }), calm ? 0 : t * 0.25);
  put(c, x, y, () => {
    c.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU - Math.PI / 2, q = i % 2 ? r * 0.56 : r; c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } c.closePath();
    ink(c, r * 0.42); ink(c, r * 0.24, tone('#8D8A99', YE, on)); c.fillStyle = tone('#8D8A99', YE, on); c.fill();
    faded(c, 0.5, () => { c.beginPath(); c.moveTo(-r * 0.08, -r * 0.72); c.lineTo(-r * 0.3, -r * 0.3); ink(c, r * 0.12, tone('#B4B1BF', '#FFF0B8', on)); });
    if (!face) return;
    c.fillStyle = IN;
    if (on > 0.5) { for (const d of [-1, 1]) { c.beginPath(); c.ellipse(d * r * 0.22, 0, r * 0.075, r * 0.11, 0, 0, TAU); c.fill(); } c.beginPath(); c.arc(0, r * 0.08, r * 0.12, 0.15 * Math.PI, 0.85 * Math.PI); ink(c, r * 0.065); }
    else { for (const d of [-1, 1]) { c.beginPath(); c.moveTo(d * r * 0.32, 0); c.quadraticCurveTo(d * r * 0.22, r * 0.09, d * r * 0.12, 0); ink(c, r * 0.06); } line(c, r * 0.06, IN, -r * 0.07, r * 0.2, r * 0.07, r * 0.2); }
  }, rot);
}

// Juletreet med foten i (x, y). lights: 0..1, tennes nedenfra. Toppen, der stjerna hører hjemme, er TOPP(h).
export const TOPP = (h) => -h - h * 0.035;
export function tree(c, x, y, h, t, lights = 0, calm = false) {
  put(c, x, y, () => {
    const u = h / 300; c.scale(u, u);
    box(c, -15, -42, 30, 42, 4, '#7A4A2A', 5.5);
    for (const [top, w, base] of [[-150, 112, -34], [-226, 88, -104], [-300, 62, -178]]) {
      c.beginPath(); c.moveTo(0, top); c.quadraticCurveTo(w * 0.42, (top + base) / 2, w, base);
      for (let i = 0; i < 4; i++) { const a = w - i * w / 2, b = w - (i + 1) * w / 2; c.quadraticCurveTo((a + b) / 2, base + 20, b, base); }
      c.quadraticCurveTo(-w * 0.42, (top + base) / 2, 0, top); c.closePath(); fill(c, '#2C8A56', 5.5);
      c.beginPath(); c.moveTo(-w * 0.62, base - 20); c.quadraticCurveTo(0, base + 6, w * 0.68, base - 26); ink(c, 3.4, '#1F6B43');
    }
    const at = [[-72, -46], [-24, -40], [30, -44], [80, -50], [-50, -78], [8, -84], [52, -94], [-58, -124], [-8, -118], [44, -128], [-28, -160], [22, -172], [-34, -196], [8, -200], [32, -206], [-10, -240], [12, -262]];
    at.forEach(([a, b], i) => {
      const on = clamp((lights * 1.15 - (-b - 40) / 230) * 6), col = [YE, RD, '#8FDCF2', PK][i % 4], beat = calm ? 0.85 : 0.75 + 0.25 * Math.sin(t * 1.6 + i * 1.9);
      glow(c, a, b, 26, '255,226,150', 0.65 * on * beat); disc(c, a, b, 6.2, tone('#4C5A60', col, on), 3.2);
    });
  });
}

// Snø som faller i hele det synlige bildet, også når kameraet flytter seg.
export function snow(k, { n = 70, wind = 14, speed = 46, size = 1, alpha = 0.9 } = {}) {
  const { c, t, view: v } = k, W = 1300, H = 760;
  faded(c, alpha, () => { c.fillStyle = '#fff'; c.beginPath();
    const tall = Math.ceil(v.h / H) || 1, wide = Math.ceil(v.w / W) || 1;
    for (let i = 0; i < n; i++) {
      const z = 0.5 + hash(i) * 0.9, px = hash(i + 200) * W + t * wind * z + Math.sin(t * 0.9 + i) * 12, py = hash(i + 400) * H + t * speed * z;
      for (let a = 0; a <= wide; a++) for (let b = 0; b <= tall; b++) {
        const x = v.l + ((px - v.l * z) % W + W) % W + (a - 0) * W, y = v.t + ((py - v.t * z) % H + H) % H + b * H; if (x > v.r + 5 || y > v.b + 5) continue;
        c.moveTo(x + 3 * z * size, y); c.arc(x, y, 3 * z * size, 0, TAU);
      }
    } c.fill(); });
}

// Treskilt, som i kjøkkenet. (x, y) er foten. pop: 0..1 mens det spretter opp.
export function sign(c, x, y, text, { pop = 1, size = 26, high = 118, rot = -0.04 } = {}) {
  if (pop <= 0) return;
  c.font = `900 ${size}px ${FONT}`;
  const rows = text.split('|'), w = Math.max(...rows.map((s) => c.measureText(s).width)) + size * 1.7, h = rows.length * size * 1.15 + size * 0.9;
  put(c, x, y, () => {
    box(c, -7, -high, 14, high, 3, '#A9713F', 5);
    put(c, 0, -high, () => {
      poly(c, '#EDB877', 5.5, -w / 2, -h / 2, w / 2 - 6, -h / 2 - 5, w / 2 + 8, 0, w / 2, h / 2 + 3, -w / 2 + 4, h / 2, -w / 2 - 7, 3);
      for (const q of [-0.22, 0.24]) line(c, 2.6, '#CB8D4F', -w * 0.4, h * q, w * 0.38, h * q - 2);
      c.fillStyle = IN; c.font = `900 ${size}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      rows.forEach((s, i) => c.fillText(s, 0, (i - (rows.length - 1) / 2) * size * 1.15 + 1));
    }, rot);
  }, 0, clamp(pop, 0.01, 1.3), Math.max(0.01, pop));
}

export function puff(c, x, y, u, size = 40, color = '#fff') { // støvsky eller snøføyke. u: 0..1 gjennom livet
  if (u <= 0 || u >= 1) return;
  faded(c, 1 - u * u, () => { for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.4, d = size * ease.ut(u) * (0.7 + 0.4 * hash(i)); disc(c, x + Math.cos(a) * d, y + Math.sin(a) * d * 0.6, size * 0.3 * (1 - u * 0.5), color, 3.5); } });
}
export function heart(c, x, y, s, f = RD, lw = 4) {
  c.beginPath(); c.moveTo(x, y + s * 0.9); c.bezierCurveTo(x - s * 1.7, y - s * 0.3, x - s * 0.7, y - s * 1.3, x, y - s * 0.35); c.bezierCurveTo(x + s * 0.7, y - s * 1.3, x + s * 1.7, y - s * 0.3, x, y + s * 0.9); c.closePath(); fill(c, f, lw);
}
export function hearts(c, x, y, t, from, n = 5, size = 11) { // stiger og blir borte
  for (let i = 0; i < n; i++) { const u = (t - from - i * 0.28) / 1.7; if (u > 0 && u < 1) faded(c, 1 - u ** 3, () => heart(c, x + (hash(i + 2) - 0.5) * 130 + Math.sin(u * 7 + i) * 9, y - u * 95, size * ramp(u, 0, 0.2, ease.sprett) * (0.8 + hash(i) * 0.5), i % 2 ? PK : RD)); }
}
export function zzz(c, x, y, t, size = 15) { // den sover
  for (let i = 0; i < 3; i++) { const u = (t * 0.42 + i / 3) % 1; faded(c, Math.sin(u * Math.PI), () => { c.font = `900 ${size * (0.7 + u * 0.7)}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; const X = x + u * 24 + Math.sin(u * 6) * 4, Y = y - u * 42; c.lineJoin = 'round'; c.lineWidth = 5; c.strokeStyle = IN; c.strokeText('z', X, Y); c.fillStyle = '#fff'; c.fillText('z', X, Y); }); }
}
export function sweat(c, x, y, t, wide = 34, n = 3) {
  for (let i = 0; i < n; i++) { const u = (t * 1.5 + i / n) % 1, d = i % 2 ? 1 : -1, X = x + d * wide * (0.8 + u * 0.7), Y = y - Math.sin(u * 2.6) * 20 + u * 24; faded(c, 1 - u * u, () => { c.beginPath(); c.moveTo(X, Y - 9); c.quadraticCurveTo(X + 8, Y + 2, X, Y + 5); c.quadraticCurveTo(X - 8, Y + 2, X, Y - 9); c.closePath(); fill(c, '#8FDCF2', 3.2); }); }
}
export function bang(c, x, y, s, u) { // små streker rundt noe som skjer brått. u: 0..1
  if (u <= 0 || u >= 1) return;
  for (let i = 0; i < 7; i++) { const a = -Math.PI * (0.08 + i / 6 * 0.84), p = s * (1 + u * 0.4), q = s * (1.25 + u * 0.75); faded(c, 1 - u, () => line(c, 5.5, WH, x + Math.cos(a) * p, y + Math.sin(a) * p, x + Math.cos(a) * q, y + Math.sin(a) * q)); }
}
export function speed(c, x, y, t, dir = 1, h = 90) { // fartsstriper bak noe som løper mot dir
  for (let i = 0; i < 4; i++) { const u = (t * 3 + hash(i)) % 1, Y = y - h * (0.15 + i * 0.24), X = x - dir * (20 + u * 60); faded(c, (1 - u) * 0.8, () => line(c, 4.5, '#fff', X, Y, X - dir * (26 + hash(i + 5) * 26), Y)); }
}
// Tenkeboble: paint tegner inne i den, med (0, 0) i midten. to: hvem som tenker (bobler ned dit). pop: 0..1
export function thought(c, x, y, w, h, to, pop, paint) {
  if (pop <= 0) return;
  for (let i = 0; i < 3; i++) { const q = (i + 0.6) / 3.4; disc(c, mix(to[0], x, q * 0.8), mix(to[1], y + h * 0.5, q), (5 + i * 5) * clamp(pop * 3 - i), WH, 4.5); }
  const q = clamp(pop * 1.6 - 0.6, 0.001, 1.2);
  put(c, x, y, () => {
    const cloud = (g) => { c.beginPath(); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, X = Math.cos(a) * w * 0.43, Y = Math.sin(a) * h * 0.4; c.moveTo(X + h * 0.2 + g, Y); c.arc(X, Y, h * 0.2 + g, 0, TAU); } c.rect(-w * 0.42, -h * 0.36, w * 0.84, h * 0.72); };
    cloud(5); c.fillStyle = IN; c.fill(); cloud(0); c.fillStyle = WH; c.fill();
    c.save(); c.beginPath(); c.ellipse(0, 0, w * 0.52, h * 0.52, 0, 0, TAU); c.clip(); paint(c); c.restore();
  }, 0, q);
}

// Stor tittel som spretter ned bokstav for bokstav. words: [['Snack', RD], ['Park', TE]]. (x, y) er midten, w største bredde.
export function title(c, x, y, words, t, { from = 0, to = 99, size = 96, w = 780, sub = '' } = {}) {
  const out = ramp(t, to - 0.3, to, ease.inn); if (t < from || out >= 1) return;
  c.font = `900 ${size}px ${FONT}`; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
  const gap = size * 0.28, all = words.reduce((s, [q]) => s + c.measureText(q).width, 0) + gap * (words.length - 1), k = Math.min(1, w / all);
  put(c, x, y - out * 40, () => faded(c, 1 - out, () => {
    let X = -all / 2, i = 0; const glyphs = [];
    for (const [word, color] of words) { for (const ch of word) { glyphs.push([ch, color, X, i++]); X += c.measureText(ch).width; } X += gap; }
    const each = (f) => { for (const [ch, color, gx, n] of glyphs) { const u = clamp((t - from - n * 0.055) / 0.5); if (u > 0) put(c, gx, (1 - ease.hopp(u)) * -260 + size * 0.34, () => f(ch, color), 0, 1, 1); } };
    c.lineJoin = 'round'; c.font = `900 ${size}px ${FONT}`;
    each((ch) => { c.lineWidth = size * 0.27; c.strokeStyle = IN; c.strokeText(ch, 0, size * 0.03); });
    each((ch) => { c.lineWidth = size * 0.14; c.strokeStyle = CR; c.strokeText(ch, 0, 0); });
    each((ch, color) => { c.fillStyle = color; c.fillText(ch, 0, 0); });
    if (sub) faded(c, ramp(t, from + 0.9, from + 1.2), () => { c.font = `800 ${size * 0.3}px ${FONT}`; c.textAlign = 'center'; c.lineWidth = size * 0.1; c.strokeStyle = IN; c.strokeText(sub, 0, size * 0.86); c.fillStyle = CR; c.fillText(sub, 0, size * 0.86); });
  }), 0, k);
}

// ---------------------------------------------------------------- overganger. Tegnes sist, i hele bildet.

// Rund blende. q: 1 = helt åpen, 0 = lukket. (x, y) er punktet den lukker seg om, i scenens mål.
export function iris(k, q, x = 0, y = 0, color = IN) {
  if (q >= 1) return;
  const [X, Y] = k.toScreen(x, y);
  k.screen((c, W, H) => { const r = ease.inn(clamp(q)) * Math.hypot(Math.max(X, W - X), Math.max(Y, H - Y)); c.beginPath(); c.rect(-5, -5, W + 10, H + 10); if (r > 0.5) { c.moveTo(X + r, Y); c.arc(X, Y, r, 0, TAU, true); } c.fillStyle = color; c.fill('evenodd'); if (r > 0.5) { c.beginPath(); c.arc(X, Y, r, 0, TAU); ink(c, 7 * k.px); } });
}
// Farge som drar over bildet fra venstre til høyre. q: 0 = ikke begynt, 0.5 = dekker alt, 1 = borte. Bytt scene på 0.5.
export function wipe(k, q, color = TE) {
  if (q <= 0 || q >= 1) return;
  k.screen((c, W, H) => { const s = H * 0.35, a = q < 0.5 ? -s : -s + (W + 2 * s) * ease.innut(q * 2 - 1), b = q < 0.5 ? -s + (W + 2 * s) * ease.innut(q * 2) : W + s; poly(c, color, 7 * k.px, a, -20, b, -20, b - s, H + 20, a - s, H + 20); });
}
export const fade = (k, a, color = IN) => a > 0 && k.screen((c, W, H) => faded(c, a, () => { c.fillStyle = color; c.fillRect(-5, -5, W + 10, H + 10); }));

// ---------------------------------------------------------------- lyd som data

// En melodi som lydsignaler: tune(3.4, 0.25, [[72, 1], [0, 1], [76, 2]], 'dase') begynner ved 3,4 s, ett steg er 0,25 s. 0 er pause.
export function tune(at, step, notes, kind = 'dase', gain = 1) {
  const out = []; let q = at;
  for (const [m, len] of notes) { for (const n of Array.isArray(m) ? m : [m]) if (n) out.push([+q.toFixed(3), 'note', { m: n, d: len * step, kind, g: gain }]); q += len * step; }
  return out;
}
