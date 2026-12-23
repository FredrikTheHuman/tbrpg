// Lyset ruller hjem: turen i film 9, og stedet den slutter. Ett bilde uten klipp, fra skyene og helt til det første huset.
//
// Alt står i én lang verden, med det første bildet i spillet som nullpunkt: huset er i x = 40, og vi kommer fra høyre.
// Alt males som om det er morgen. Natta er et mørkt slør foran lyset (MULTIPLY), og lyktene brenner oppå det til lyset kommer.
import { IN, WH, RD, YE, TAU, ease, ramp, key, hop, hash, clamp, mix, put, ink, fill, box, disc, line, poly, puff, zzz, title, snow } from './kit.js';
import { natt } from './steder.js';
import { HUS, hus, shade } from './hus.js';
import { stempel, lys, lysende, bod, tarn, snor } from './kveld.js';
import { hotell, HOTELL } from './hotell.js';
import { port } from './gryter.js';
import { gryta } from './forklaringen.js';
import { sau, sky, skyhav, nattlua, maanen } from './skyer.js';

const FRA = 23.4, FRAMME = 31.4, LAND = 30.28, DORA = 31.75, INN = 32.6, G = 150, HUSX = 40, NABO = 402, NZ = 0.68;
const SKY = 5900, FLAT = 4560, MARKED = 3330, KJOKKEN = 2330, PARK = 1270, HAV = -640, KNAUS = -520; // hvor alt står
const gli = (u) => mix(u, u * u * (3 - 2 * u), 0.72);
const camX = (t) => mix(SKY + 60, 20, gli(clamp((t - FRA) / (FRAMME - FRA))));
const camY = (x) => mix(-34, -760, ease.innut(clamp((x - 3650) / 1500))) - 50 * Math.sin(Math.PI * clamp(x / 3650)), camZ = (x) => mix(1.02, 0.86, clamp(x / 900));
const lysX = (t) => camX(t) + key(t, [[FRA, 260], [25.4, -130], [27.3, -110], [29.2, -340], [31.1, -1300]]); // hvor lyset har kommet. Det løper litt foran oss

// ---------------------------------------------------------------- turen
export function hjemover(k) {
  const { t, c } = k, x = camX(t), y = camY(x), z = camZ(x), q = ramp(t, INN + 0.1, 33.5, ease.inn), [wx, wy] = [HUSX + HUS.vindu[0], G + HUS.vindu[1]], u = ramp(t, INN, 33.3); k.shake(LAND, 0.35, 5);
  k.cam(mix(x, wx, u), mix(y, wy, u), mix(z, 7, q)); const v = k.view, F = lysX(t), ser = (X, w) => X + w > v.l && X - w < v.r, dag = (X) => clamp((X - F) / 90 + 0.5);
  natt(k, { base: G, maane: false, dag: 1, bak: -(x - 20) * 1.1 });
  if (v.r > 3700) fjellet(k); if (v.r > 4900) skyene(k, dag);
  if (ser(FLAT, 420)) knausen(k);
  if (ser(MARKED, 700)) markedet(k); if (ser(KJOKKEN, 420)) kjokkenet(k); if (ser(PARK, 520)) parken(k, dag);
  if (ser(HUSX, 700)) hjemme(k);
  // natta som ikke har fått beskjed ennå
  const cy = (v.t + v.b) / 2, skra = (a, b) => c.createLinearGradient(F + a, cy - (b - a) * 0.13, F + b, cy + (b - a) * 0.13);
  if (F + 260 + v.h * 0.3 > v.l) { c.globalCompositeOperation = 'multiply'; const g = skra(-300, 130); g.addColorStop(0, '#4A4E96'); g.addColorStop(0.5, '#8E7FB4'); g.addColorStop(0.8, '#F2C4C6'); g.addColorStop(1, '#FFFFFF'); c.fillStyle = g; c.fillRect(v.l, v.t, v.w, v.h); c.globalCompositeOperation = 'source-over'; }
  if (ser(MARKED, 700)) lyktene(k, dag);
  if (F > v.l - 560 - v.h * 0.3) lysende(c, () => { const g = skra(-120, 480); g.addColorStop(0, 'rgba(255,150,120,0)'); g.addColorStop(0.34, 'rgba(255,164,112,.4)'); g.addColorStop(1, 'rgba(255,190,120,0)'); c.fillStyle = g; c.fillRect(v.l, v.t, v.w, v.h); });
  if (t < LAND + 0.02) flyvende(k, x, y, z); if (ser(HUSX, 700)) hjemkomst(k); snow(k, { n: 34, alpha: 0.7 });
}

// Hotellet flyr hjem som en ballong, med alle på taket. Det er minst når det er langt unna
const FLY = [[FRA, [330, -60, 0.2]], [24.6, [150, 40, 0.27]], [26.4, [60, -20, 0.29]], [28.2, [130, -50, 0.32]], [29.3, [130, 10, 0.4]]];
function flyvende(k, x, y, z) {
  const { t } = k, [a, b, s] = key(Math.min(t, 29.3), FLY), u = ramp(t, 29.3, LAND, ease.inn), vokser = ramp(t, 29.3, LAND, (q) => q * q), X = mix(x + a / z, NABO, ramp(t, 29.3, LAND)), Y = mix(y + b / z, G + 4, ramp(t, 29.3, LAND, (q) => q ** 1.4)), Z = mix(s, NZ, vokser), sway = k.calm ? 0 : Math.sin(t * 2.4);
  put(k.c, X, Y + sway * 7 * (1 - u), () => { hotell(k, 0, 0, { z: Z, lys: 1, tent: 0.75, apen: 1.05, look: [-0.9, 0.5], smil: 1, brow: u > 0.3 ? 0.6 : -0.2, bein: 1, ga: t * 6, tak: 0.7, kl: [9, 40], pust: 1.1 * (1 - u), vri: sway * 0.5, glans: 0.25 }); gjengen(k, Z, 0, 1); }, sway * 0.05 * (1 - u));
}
// På mønet. Samme plasser som på taket før i filmen, og døra ytterst
function gjengen(k, Z, y, bein, hopp = 0) {
  const { n, t } = k, topp = y + (-HOTELL.hoyde - 104 - 62 * bein) * Z, s = 88 * Z, g = Math.min(s * 0.86, 270 * Z / Math.max(1, n - 1));
  for (let i = n - 1; i >= 0; i--) k.snack(i, 60 * Z - i * g - (n === 1 ? 40 * Z : 0), topp + 4 - hopp - Math.abs(Math.sin(t * 5 + i)) * 7 * Z, { size: s, sit: 1, mien: i % 3 === 1 ? 'jubel' : 'glad', look: [-0.8, 0.4] });
  k.door(148 * Z, topp + 4 - hopp, { size: 116 * Z, mood: 'glad', look: [-0.8, 0.3], skjerf: 1 });
}

// ---------------------------------------------------------------- over skyene, og ned fjellet
function skyene(k, dag) {
  const { c, t, view: v } = k; c.save(); c.beginPath(); c.rect(5010, v.t, 9999, v.h + 400); c.clip();
  c.fillStyle = '#FFD9A6'; skyhav(k, HAV - 40, 'gull', { r: 44, seed: 4, strek: 0, fjes: 2 });
  [[6260, 1.25, 23.45], [6030, 1.0, 23.75], [5800, 1.35, 24.2], [5560, 1.05, 24.55], [5330, 1.3, 24.9]].forEach(([X, s, at], i) => { const e = Math.sin(Math.PI * clamp((t - at) / 0.95)), oppe = t > at + 0.95; sau(c, X, HAV + 26 + (i % 2) * 14, s * 1.25, t + i, { strekk: e, sov: t < at ? 1 : 0, ton: dag(X) > 0.5 ? 'gull' : 'rosa', hopp: oppe ? Math.abs(Math.sin((t - at) * 6)) * 12 : 0 }); if (t < at) zzz(c, X - 26, HAV - 40, t + i, 15); });
  skyhav(k, HAV + 40, 'gull', { r: 60, seed: 2, strek: 4, fjes: 3 }); c.restore();
  for (const [a, b, w, s] of [[4990, HAV + 96, 330, 1], [4900, HAV + 220, 300, 2], [5060, HAV + 330, 420, 3], [5230, HAV - 200, 200, 2], [5780, HAV - 280, 260, 1]]) sky(c, a, b, w, 'gull', s);
}
function fjellet(k) { // skråningen fra skyene ned til dalen, som en eneste lang akebakke
  const { c, view: v } = k, b = v.b + 40;
  c.beginPath(); c.moveTo(3560, G); c.bezierCurveTo(3860, G - 10, 3960, -300, 4230, KNAUS + 6); c.quadraticCurveTo(4260, KNAUS, 4300, KNAUS); c.lineTo(4860, KNAUS); c.bezierCurveTo(4960, KNAUS - 10, 5000, -780, 5160, -800); c.bezierCurveTo(5300, -812, 5380, -640, 5560, -590); c.lineTo(7000, -560); c.lineTo(7000, Math.max(b, G + 400)); c.lineTo(3560, Math.max(b, G + 400)); c.closePath();
  const g = c.createLinearGradient(3700, 0, 5100, 0); g.addColorStop(0, '#FFF6E2'); g.addColorStop(0.6, '#FBE6D2'); g.addColorStop(1, '#F3D2C2'); c.fillStyle = g; c.fill();
  c.beginPath(); c.moveTo(3560, G); c.bezierCurveTo(3860, G - 10, 3960, -300, 4230, KNAUS + 6); c.quadraticCurveTo(4260, KNAUS, 4300, KNAUS); c.lineTo(4860, KNAUS); c.bezierCurveTo(4960, KNAUS - 10, 5000, -780, 5160, -800); c.bezierCurveTo(5300, -812, 5380, -640, 5560, -590); ink(c, 5);
  c.fillStyle = '#F2CDB6'; for (const [x, y, w] of [[4080, 40, 80], [4300, -330, 90], [4460, -120, 120], [4640, -400, 70], [4760, -200, 110], [4240, -160, 60], [4900, -480, 60]]) { c.beginPath(); c.ellipse(x, y, w, 7, -0.1, 0, TAU); c.fill(); }
  for (const [x, y, s] of [[3800, 96, 1], [3892, 20, 1.15], [3984, -112, 1], [4082, -290, 0.9]]) gran(c, x, y + 26, s);
}
const gran = (c, x, y, z) => put(c, x, y, () => { for (const q of [0, 1, 2]) { poly(c, '#4E8E86', 4, 0, -120 + q * 28, 22 + q * 9, -66 + q * 32, -22 - q * 9, -66 + q * 32); poly(c, '#FFFBF0', 0, 0, -118 + q * 28, 10 + q * 4, -98 + q * 29, 0, -103 + q * 29, -10 - q * 4, -98 + q * 29); } }, 0, z);
// Hullet i snøen der hotellet sto. Formen er helt lik, med tårn og alt. Anda fra badet sitter igjen og ser etter det
function knausen(k) {
  const { c, t } = k; put(c, FLAT, KNAUS, () => {
    c.beginPath(); c.moveTo(-236, 0); c.lineTo(-236, 58); c.lineTo(-176, 58); c.lineTo(-176, 96); c.lineTo(-44, 96); c.lineTo(-44, 124); c.lineTo(44, 124); c.lineTo(44, 96); c.lineTo(176, 96); c.lineTo(176, 58); c.lineTo(236, 58); c.lineTo(236, 0); c.closePath(); const g = c.createLinearGradient(0, 0, 0, 124); g.addColorStop(0, '#C79AB0'); g.addColorStop(1, '#8D6A98'); fill(c, g, 5);
    for (const d of [-1, 1]) { c.beginPath(); c.moveTo(d * 236, 2); c.quadraticCurveTo(d * 262, -24, d * 300, -14); c.quadraticCurveTo(d * 330, -8, d * 344, 2); c.closePath(); fill(c, WH, 5); }
    put(c, -300, -4 - Math.abs(Math.sin(t * 5)) * 9, () => { disc(c, 6, -30, 44, YE, 5, 32); c.beginPath(); c.moveTo(40, -46); c.quadraticCurveTo(68, -66, 62, -28); c.closePath(); fill(c, YE, 5); disc(c, 34, -32, 15, '#F0A93A', 0, 11); c.save(); c.translate(-20, -70); c.rotate(-0.3); disc(c, 0, 0, 30, YE, 5); poly(c, '#FF8A3C', 4.5, -26, -6, -50, -2, -26, 11); disc(c, -9, -6, 5, IN); disc(c, -11, -8, 1.8, WH); c.restore(); disc(c, 4, -30, 42, 'rgba(0,0,0,0)'); }, 0, 0.95);
  });
}

// ---------------------------------------------------------------- nattmarkedet: lyktene får fri, én etter én
const SNORER = [[-560, -40, -250, -60, 26, 5], [-250, -60, 70, -70, 30, 5], [70, -70, 390, -56, 28, 5]];
function markedet(k) {
  const { c } = k; for (const [i, X] of [-470, -330, -170, 180, 320, 450].entries()) bod(c, MARKED + X, G + 4, 0.8, 1, (i + 1) % 3); tarn(c, MARKED + 10, G + 6, 1.05, 1);
  for (const X of [-560, -250, 70, 390]) line(c, 5, IN, MARKED + X, G - 215, MARKED + X, G + 30); for (const [i, X] of [-420, -90, 250].entries()) bod(c, MARKED + X, G + 74, 1.15, 1, i % 3);
}
function lyktene(k, dag) { const { c, t } = k; for (const [x0, y0, x1, y1, sag, n] of SNORER) snor(c, MARKED + x0, G - 165 + y0, MARKED + x1, G - 165 + y1, sag, n, 17, (X) => 1 - dag(X - 90), t); }

// ---------------------------------------------------------------- kjøkkenet: til og med hammeren har fått nattlue
function kjokkenet(k) {
  const { c, t } = k, pust = Math.sin(t * 2.4);
  put(c, KJOKKEN, G - 150, () => {
    stempel(c, 'portsov', -150, -440, 420, 172, (q) => { q.save(); q.beginPath(); q.rect(-150, -440, 500, 612); q.clip(); port({ ...k, c: q, t: 0, view: { l: -200, r: 300, t: -300, b: 200, w: 500, h: 500 } }, { sov: [1, 1] }); q.restore(); line(q, 6, IN, 348, -236, 348, 158); }, 1, 1.4);
  });
  put(c, KJOKKEN - 190, G + 26, () => { // hammeren, med hodet på en pute
    line(c, 27, IN, 0, -92, 26, -300); line(c, 17, '#A9713F', 0, -92, 26, -300); box(c, -104, -16, 208, 34, 17, '#FFD3DC', 5); box(c, -86, -108, 172, 98, 14, '#A9A6C9', 6); for (let i = 0; i < 6; i++) poly(c, '#8C89B2', 4, -80 + i * 27.5, -10, -56 + i * 27.5, -10, -68 + i * 27.5, 3);
    for (const d of [-1, 1]) { c.beginPath(); c.moveTo(d * 32 - 16, -66); c.quadraticCurveTo(d * 32, -52, d * 32 + 16, -66); ink(c, 5.5); disc(c, d * 58, -46, 9, '#FF9FB4', 0, 6); } c.beginPath(); c.moveTo(-15, -44); c.quadraticCurveTo(0, -28, 15, -44); ink(c, 5.5); nattlua(c, -22, -106, 1.02, 0.06);
  }, 0.05, 0.92, 0.92 * (1 + pust * 0.022)); zzz(c, KJOKKEN - 210, G - 200, t, 26); gryta(c, KJOKKEN + 300, G + 26, 1, t, 0, true);
}

// ---------------------------------------------------------------- den aller første parken: flåten, kaka og klokkene
function parken(k, dag) {
  const { c, t } = k, y = G + 6;
  c.beginPath(); c.moveTo(PARK - 330, G); c.bezierCurveTo(PARK - 318, G + 130, PARK - 40, G + 130, PARK - 20, G); c.closePath(); fill(c, '#8C5A4A', 5); c.beginPath(); c.ellipse(PARK - 175, G + 62, 112, 20, 0, 0, TAU); fill(c, '#5E3A34'); // sjokoladen
  put(c, PARK - 175 + Math.sin(t * 1.6) * 40, G - 6, () => { box(c, -82, -9, 164, 20, 9, WH, 0); c.save(); c.beginPath(); c.roundRect(-82, -9, 164, 20, 9); c.clip(); for (let i = -4; i < 8; i++) poly(c, '#1F9E9A', 0, i * 26, 11, i * 26 + 14, -9, i * 26 + 27, -9, i * 26 + 13, 11); c.restore(); c.beginPath(); c.roundRect(-82, -9, 164, 20, 9); ink(c, 5); for (const d of [-50, 0, 50]) disc(c, d, 19, 6.5, YE, 3.6); // en snømann har tatt en tur
    disc(c, 0, -34, 27, WH, 5); disc(c, 0, -76, 20, WH, 5); for (const d of [-1, 1]) disc(c, d * 7, -79, 2.8, IN); poly(c, '#FF8A3C', 3, -2, -75, -20, -70, -2, -68); box(c, -21, -102, 42, 9, 4, RD, 4); box(c, -14, -120, 28, 20, 4, RD, 4); });
  put(c, PARK + 180, y, () => { stempel(c, 'kaka', -90, -128, 90, 8, kake, 1, 2); const lukk = dag(PARK + 180) < 0.6; for (const d of [-1, 1]) { if (lukk) { c.beginPath(); c.moveTo(d * 24 - 8, -24); c.quadraticCurveTo(d * 24, -17, d * 24 + 8, -24); ink(c, 4.4); } else { disc(c, d * 24, -24, 5.4, IN, 0, 7); disc(c, d * 24 + 1.6, -27, 2, WH); } disc(c, d * 42, -15, 8, '#FF9FB4', 0, 5); } c.beginPath(); c.moveTo(-7, -17); c.quadraticCurveTo(0, -9, 7, -17); ink(c, 4); }, 0, 1.15, 1.15 * (1 + 0.03 * Math.sin(t * 5)));
  for (const X of [PARK + 340, PARK - 420]) { line(c, 8, IN, X, y, X, y - 150); line(c, 3.4, WH, X, y, X, y - 150); c.beginPath(); c.moveTo(X, y - 148); c.quadraticCurveTo(X - 34, y - 156 + Math.sin(t * 6) * 8, X - 70, y - 132 + Math.sin(t * 6 + 1) * 8); c.lineTo(X, y - 104); c.closePath(); fill(c, RD, 5); disc(c, X, y - 152, 7, YE, 4); }
}
function kake(q) {
  for (const X of [-54, -18, 18, 54]) { q.beginPath(); q.moveTo(X, -86); q.bezierCurveTo(X - 21, -100, X - 13, -116, X, -108); q.bezierCurveTo(X + 13, -116, X + 21, -100, X, -86); fill(q, RD, 4); }
  q.save(); q.beginPath(); q.roundRect(-78, -92, 156, 92, 12); fill(q, '#F4BE68'); q.clip(); q.fillStyle = '#E3A24C'; for (let i = 0; i < 40; i++) { q.beginPath(); q.arc(hash(i) * 156 - 78, -hash(i + 70) * 92, 2, 0, TAU); q.fill(); } box(q, -90, -56, 180, 16, 0, WH, 3.4); for (const X of [-60, -30, 0, 30, 60]) disc(q, X, -48, 8, RD, 0, 5.5);
  q.beginPath(); q.moveTo(-90, -100); q.lineTo(90, -100); q.lineTo(90, -76); for (let i = 7; i > 0; i--) { const X = -90 + i * 25.7; q.bezierCurveTo(X - 1, -56 - hash(i) * 8, X - 24.7, -56 - hash(i) * 8, X - 25.7, -76); } q.closePath(); fill(q, WH, 4); q.restore(); q.beginPath(); q.roundRect(-78, -92, 156, 92, 12); ink(q, 5.5);
}

// ---------------------------------------------------------------- hjemme
const pust = (t) => 0.5 - 0.5 * Math.cos(t * 3.9);
function hjemme(k) { const { c, t } = k; shade(c, HUSX, 154, 230, 0.12); hus(k, HUSX, G, { pust: pust(t), dor: t < INN ? 'borte' : 'inne', lys: 1, vaken: 0 }); zzz(c, HUSX - 150, G - 300 - pust(t) * 10, t, 30); }
const nabo = (k, z, opts = {}) => hotell(k, NABO, G + 4, { z, lys: 1, tent: 0.9, apen: 0.9, look: [-0.9, 0.35], brow: 0.35, smil: 0.8, kinn: 1, tak: 1, kl: [9, 41], glans: 0.35, ...opts });
// Dunk. Så løper alle inn i varmen, og døra kommer sist og setter seg på plass
function hjemkomst(k) {
  const { t, c, n } = k, hx = HUSX + HUS.dor[0], hh = HUS.dorH; if (t < LAND) return;
  const e = t - LAND; shade(c, NABO, 156, 210, 0.12); nabo(k, NZ * (1 + 0.05 * Math.sin(e * 16) * Math.exp(-e * 5)), { pust: 0.3 + 0.3 * Math.sin(t * 2), apen: t < LAND + 0.25 ? 0.05 : 0.95 });
  if (e < 0.75) for (const d of [-1, 1]) for (let i = 0; i < 3; i++) puff(c, NABO + d * (120 + i * 34 + e * 90), G + 4 - i * 8, clamp(e / 0.75), 34 + i * 8);
  const step = Math.min(0.1, 0.5 / n), ned = 0.3, gaa = 0.62, topp = G + 4 + (-HOTELL.hoyde - 104) * NZ, s = 58;
  for (let i = n - 1; i >= 0; i--) { const at = LAND + 0.12 + i * step, X0 = NABO + (60 * NZ - i * Math.min(56, 200 / Math.max(1, n - 1))), a = clamp((t - at) / ned), b = clamp((t - at - ned) / gaa), X1 = Math.min(X0, NABO - 170); if (b >= 1) continue; const x = b > 0 ? mix(X1, hx, b) : mix(X0, X1, a), y = b > 0 ? G + 10 - Math.abs(Math.sin(b * 12)) * 9 : mix(topp, G + 10, a * a) - 46 * 4 * a * (1 - a); if (b > 0.88) { c.save(); c.beginPath(); c.rect(hx - 33, G - 110, 66, 130); c.clip(); } k.snack(i, x, y, { size: s, mien: 'glad', face: -1, moving: b > 0, air: a > 0 && a < 1, look: [-1, 0] }); if (b > 0.88) c.restore(); }
  if (t < INN) { // døra: hopper ned, går bort, snur seg og setter seg inn
    const a = ramp(t, LAND + 0.75, LAND + 1.12, ease.jevn), b = ramp(t, DORA - 0.1, 32.36, ease.jevn), inn = ramp(t, 32.36, INN - 0.02, ease.inn), X = mix(mix(NABO + 100, NABO - 176, a), hx, b), Y = mix(topp, G + 14, a * a) - 220 * a * (1 - a) - 10 * hop(t, 32.34, INN);
    k.door(X, mix(Y, G, inn), { size: mix(112, hh, inn), skjerf: 1, legs: 1 - inn, gait: b > 0 && b < 1 ? 'lop' : 'sta', way: -1, face: 1, mood: b >= 1 ? 'salig' : 'glad', look: b < 1 ? [-0.9, 0.1] : [0, 0.1], cap: hop(t, LAND + 0.75, LAND + 1.3), squash: 1 - 0.1 * hop(t, LAND + 1.08, LAND + 1.3) });
  }
}

// ---------------------------------------------------------------- det aller siste bildet
// To hus, blå himmel, og en liten, blek måne som endelig får sove. Det skal tåle å stå på tv-en til kaffen er kald
export function utenfor(k) {
  const { t, c } = k, u = ramp(t, 37.05, 38.9, ease.ut); k.cam(mix(HUSX + HUS.vindu[0] + 6, 172, u), mix(G + HUS.vindu[1], -78, u), mix(4.6, 0.84, ramp(t, 37.05, 38.9, ease.ut))); const v = k.view;
  natt(k, { base: G, maane: false, dag: 1 }); const mx = Math.min(660, v.r - 70), sov = ramp(t, 38.5, 39.2);
  for (const [x, y, w, s] of [[-330, -120, 170, 1], [330, -330, 130, 3], [690, -120, 150, 2]]) sky(c, x + t * 2, y, w, 'gull', s, { strek: 3 });
  maanen(k, mx, -286, 36, { lokk: mix(0.55, 1, sov), gjesp: hop(t, 38.05, 38.65), ringer: 1 - sov, blek: 0.42 }); if (t > 39.2) zzz(c, mx + 42, -318, t, 14);
  shade(c, HUSX, 154, 230, 0.12); shade(c, NABO + 40, 156, 260, 0.12); put(c, 40, 0, () => nabo(k, 0.84, { apen: 0.95, pust: 0.5 * pust(t), brow: 0.2, look: [-0.8, 0.45] })); hus(k, HUSX, G, { pust: pust(t) }); zzz(c, HUSX + 118, G - 322 - pust(t) * 10, t, 26);
  // sporene hjem
  c.fillStyle = '#E7C3A6'; for (let i = 0; i < 9; i++) for (const d of [-1, 1]) { c.beginPath(); c.ellipse(mix(150, 330, i / 8) + d * 5, G + 22 + d * 5 + Math.sin(i) * 4, 7, 3.6, 0, 0, TAU); c.fill(); }
  title(c, -92, -262, [['God', '#FF6B5E'], ['morgen!', YE]], t, { from: 38.0, to: 99, size: 90, w: 560 }); snow(k, { n: 30, alpha: 0.75 });
}
