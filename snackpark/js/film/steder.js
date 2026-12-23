// Stedene som er med i mer enn én film. Alt males helt ut til k.view, så brede telefoner og stående skjermer også er fylt.
import { TAU, IN, YE, RD, WH, clamp, hash, box, disc, line, poly, put, glow, tone, faded, tree, fill, ink } from './kit.js';

const wash = (k, stops, y0, y1) => { const { c, view: v } = k, g = c.createLinearGradient(0, y0, 0, y1); stops.forEach(([q, f]) => g.addColorStop(q, f)); c.fillStyle = g; c.fillRect(v.l, v.t, v.w, v.h); };
export const gradient = wash;
export function stars(k, n = 60, low = 0, dim = 1) { // stjernehimmel over y = low
  const { c, view: v } = k; faded(c, 0.85 * dim, () => { c.fillStyle = '#FFF1D6'; c.beginPath(); for (let i = 0; i < n * 3; i++) { const x = (hash(i) - 0.5) * 2600, y = low - hash(i + 300) * 900, r = 0.9 + hash(i + 50) * 1.7; if (x < v.l || x > v.r || y < v.t) continue; c.moveTo(x + r, y); c.arc(x, y, r, 0, TAU); } c.fill(); });
}
export function moon(k, x, y, r) { const { c } = k; glow(c, x, y, r * 3, '255,241,214', 0.35); disc(c, x, y, r, '#FFF1D6'); for (const [a, b, q] of [[-0.35, -0.3, 0.2], [0.3, 0.1, 0.14], [-0.1, 0.45, 0.11]]) disc(c, x + a * r, y + b * r, q * r, '#F3DDB4'); }

// ---------- stua: film 1 og 5 ----------
// Faste mål, så stua er den samme begge ganger. Alt som står på gulvet, står på y = GULV.
export const STUA = { gulv: 152, vegg: 112, dor: 62, dorH: 176, tre: 322, treH: 300, bord: { x: -222, y: 58, w: 340 } };
// lys: 0 = natt, 1 = treet er tent og alt er gyllent. hull: åpningen i veggen der døra skal stå (når den er ute og går)
export function stua(k, { lys = 0, lights = lys, hull = false, bord = true } = {}) {
  const { c, t, view: v } = k, S = STUA, L = (a, b) => tone(a, b, lys);
  wash(k, [[0, L('#2C2B57', '#B5525A')], [1, L('#4A3E72', '#E08A5C')]], -270, S.vegg);
  c.fillStyle = L('#3A3566', '#C5655C'); for (let x = Math.floor(v.l / 56) * 56; x < v.r; x += 56) c.fillRect(x, v.t, 24, S.vegg - v.t); // tapetet
  // gulvet
  c.fillStyle = L('#5A3F58', '#B8703F'); c.fillRect(v.l, S.vegg, v.w, v.b - S.vegg);
  for (let i = 0, y = S.vegg + 26; y < v.b && i < 40; i++, y += 26 + i * 7) { line(c, 3, L('#463049', '#9A5930'), v.l, y, v.r, y); for (let x = Math.floor(v.l / 210) * 210 + (i % 2) * 105; x < v.r; x += 210) line(c, 3, L('#463049', '#9A5930'), x, y, x + 6, y + 26 + i * 7); }
  box(c, v.l - 20, S.vegg - 16, v.w + 40, 20, 2, L('#6B5688', '#F0C08A'), 4.5);
  // vinduet mot vinternatta
  const wx = -222, wy = -196, ww = 236, wh = 168;
  box(c, wx - ww / 2 - 12, wy - 12, ww + 24, wh + 24, 14, L('#7A6494', '#FFDDA8'), 5);
  c.save(); c.beginPath(); c.roundRect(wx - ww / 2, wy, ww, wh, 6); c.clip(); c.fillStyle = '#1D2352'; c.fillRect(wx - ww / 2, wy, ww, wh);
  disc(c, wx + 62, wy + 44, 20, '#FFF1D6'); c.fillStyle = '#C9D3EE'; c.beginPath(); c.moveTo(wx - 130, wy + wh); c.quadraticCurveTo(wx - 60, wy + 96, wx + 10, wy + 130); c.quadraticCurveTo(wx + 70, wy + 104, wx + 130, wy + wh); c.fill();
  c.fillStyle = '#fff'; c.beginPath(); for (let i = 0; i < 26; i++) { const x = wx - ww / 2 + ((hash(i) * ww + t * 9) % ww), y = wy + ((hash(i + 60) * wh + t * (16 + hash(i + 9) * 14)) % wh), r = 1.6 + hash(i + 4) * 1.8; c.moveTo(x + r, y); c.arc(x, y, r, 0, TAU); } c.fill(); c.restore();
  c.beginPath(); c.roundRect(wx - ww / 2, wy, ww, wh, 6); ink(c, 5); line(c, 8, L('#7A6494', '#FFDDA8'), wx, wy + 4, wx, wy + wh - 4); line(c, 8, L('#7A6494', '#FFDDA8'), wx - ww / 2 + 4, wy + wh * 0.5, wx + ww / 2 - 4, wy + wh * 0.5);
  box(c, wx - ww / 2 - 22, wy + wh + 10, ww + 44, 15, 5, L('#8A74A5', '#FFE9C4'), 5);
  // bilder på veggen, rundt døra
  for (const [x, y, w, h, i] of [[-42, -150, 58, 70, 0], [168, -168, 74, 58, 1]]) { box(c, x - w / 2, y - h / 2, w, h, 5, L('#A98458', '#FFC98A'), 4.5); box(c, x - w / 2 + 9, y - h / 2 + 9, w - 18, h - 18, 2, L('#4B4778', '#FFF1D6'), 3); if (i) { poly(c, L('#2C2B57', '#1F9E9A'), 0, x - 26, y + 18, x - 6, y - 10, x + 6, y + 6, x + 13, y - 3, x + 26, y + 18); } else { disc(c, x, y + 3, 12, L('#7A6494', '#FF8FA3')); } }
  if (hull) hole(c, S.dor, S.vegg, S.dorH, t);
  if (bord) table(k, L);
  glow(c, S.tre, -40, 420, '255,205,120', 0.5 * lights); tree(c, S.tre, S.gulv + 14, S.treH, t, lights, k.calm);
}
export function hole(c, x, y, h, t) { // der døra var. Natt og snø på den andre siden
  put(c, x, y, () => {
    const u = h / 80; c.scale(u, u); const shape = () => { c.beginPath(); c.roundRect(-36, -84, 72, 84, [30, 30, 2, 2]); };
    shape(); fill(c, '#1D2352', 4.5); c.save(); shape(); c.clip(); c.fillStyle = '#C9D3EE'; c.beginPath(); c.ellipse(0, 4, 60, 22, 0, 0, TAU); c.fill(); c.fillStyle = '#fff'; for (let i = 0; i < 12; i++) { c.beginPath(); c.arc(-36 + (i * 29 + t * 6) % 72, -84 + (i * 37 + t * 15) % 84, 1.6, 0, TAU); c.fill(); } c.restore(); shape(); ink(c, 3);
  });
}
function table(k, L) {
  const { c } = k, { x, y, w } = STUA.bord, foot = STUA.gulv + 26;
  for (const d of [-1, 1]) box(c, x + d * (w / 2 - 34) - 9, y + 10, 18, foot - y - 10, 4, L('#6B4A45', '#A9713F'), 5);
  box(c, x - w / 2, y, w, 22, 8, L('#8A6250', '#D29A5C'), 5);
  c.beginPath(); c.moveTo(x - 92, y - 1); c.lineTo(x + 92, y - 1); c.lineTo(x + 104, y + 34); for (let i = 5; i >= 0; i--) { const a = x - 104 + i * 34.7; c.quadraticCurveTo(a + 17, y + 52, a, y + 34); } c.closePath(); fill(c, L('#8E3A4C', RD), 5); // løperen
  line(c, 4, L('#C99AA0', WH), x - 97, y + 20, x + 97, y + 20);
}
export function cushion(k, x, y, lys = 0) { box(k.c, x - 34, y - 18, 68, 19, 10, tone('#A83E4E', '#E5322D', lys), 5); for (const d of [-1, 1]) disc(k.c, x + d * 34, y - 9, 5, YE, 3.4); } // puta til stjerna. (x, y) er bordflata

// ---------- ute i vinternatta: film 1, 4 og 5 ----------
// base: hvor høyt snøen ligger. shift: hvor langt vi har kommet (bakgrunnen glir saktere). glod: varmt lys bak åsene (markedet)
// bak: når bare åsene og trærne bak skal gli. dag: 0..1. Det samme stedet, men sola er stått opp (film 9)
export function natt(k, { base = 150, shift = 0, glod = 0, maane = true, trees = true, dag = 0, bak = shift } = {}) {
  const { c, view: v } = k, D = (a, b, g = a) => (dag > 0 ? tone(a, b, dag) : g);
  wash(k, [[0, D('#16173F', '#4FA9E4')], [0.6, D('#33386F', '#A9DAF2')], [1, D('#5B6199', '#FFE7B4', tone('#5B6199', '#E58A5C', glod))]], -300, base);
  if (dag < 1) stars(k, 60, base - 120, 1 - dag); if (maane) moon(k, 250, -160, 40);
  const ridge = (y, amp, len, move, f) => { c.beginPath(); c.moveTo(v.l, v.b); for (let x = v.l; x <= v.r + 14; x += 14) c.lineTo(x, y - Math.sin((x + move) / len) * amp - Math.sin((x + move) / len * 2.3) * amp * 0.4); c.lineTo(v.r, v.b); c.closePath(); c.fillStyle = f; c.fill(); };
  ridge(base - 70, 34, 190, bak * 0.15, D('#474D88', '#C3CBEA', tone('#474D88', '#7A5178', glod))); ridge(base - 32, 20, 130, bak * 0.35, D('#6A72AC', '#EBDDEA', tone('#6A72AC', '#9C6A86', glod)));
  if (trees) for (let i = Math.floor((v.l + bak * 0.6) / 150) - 1; i * 150 - bak * 0.6 < v.r + 60; i++) { const x = i * 150 - bak * 0.6 + hash(i) * 90, z = 0.7 + hash(i + 7) * 0.6; put(c, x, base + 6, () => { for (const q of [0, 1, 2]) { poly(c, D('#2C3468', '#4E8E86'), 0, 0, -120 + q * 28, 22 + q * 9, -66 + q * 32, -22 - q * 9, -66 + q * 32); poly(c, D('#DDE4F7', '#FFFBF0'), 0, 0, -121 + q * 28, 10 + q * 4, -98 + q * 29, 0, -103 + q * 29, -10 - q * 4, -98 + q * 29); } }, 0, z); }
  c.fillStyle = D('#E9EEFA', '#FFF6E2'); c.fillRect(v.l, base, v.w, v.b - base); line(c, 5, IN, v.l, base, v.r, base);
  c.fillStyle = D('#C6D0EC', '#F6D9BE'); for (let i = Math.floor((v.l + shift) / 170) - 1; i * 170 - shift < v.r; i++) { c.beginPath(); c.ellipse(i * 170 - shift + hash(i + 3) * 80, base + 26 + hash(i) * 50, 34, 5, 0, 0, TAU); c.fill(); }
}
// Papirlykt. on: 0..1
export function lantern(c, x, y, r, on = 1, f = RD, rope = 16) {
  line(c, 3.4, IN, x, y - r - rope, x, y - r); glow(c, x, y, r * 3.2, '255,190,110', 0.6 * on);
  disc(c, x, y, r, tone('#5B3A52', f, clamp(on)), 4.5, r * 0.92); faded(c, 0.35, () => { for (const q of [-0.45, 0, 0.45]) { const w = r * Math.sqrt(1 - q * q); c.beginPath(); c.moveTo(x - w, y + q * r * 0.92); c.quadraticCurveTo(x, y + q * r * 0.92 + r * 0.14, x + w, y + q * r * 0.92); ink(c, 2.4); } });
  box(c, x - r * 0.42, y - r * 1.08, r * 0.84, r * 0.24, 3, IN); box(c, x - r * 0.42, y + r * 0.84, r * 0.84, r * 0.24, 3, IN); line(c, 3.4, YE, x, y + r * 1.1, x, y + r * 1.5);
}
