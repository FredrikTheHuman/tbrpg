// Film 8: klokka er ni, og det er fortsatt natt.
//
//   lysene   en rad med små lys i stormen. Et hotell på tå bakerst. Klokka i tårnet er ni
//   stopp    alle dulter inn i hverandre. De ser på klokka, på himmelen, og på klokka
//   månen    skulle vært hjemme for lenge siden. Den peker opp, og sovner stående
//   toppen   her slutter fjellet. Alle ser på hotellet. Hotellet ser bak seg: hvem, jeg?
//   puste    ett drag. Og ett til. Kinnene. Og alle inn, døra sist
//   letter   tøflene dingler, og to korker i veggen begynner å skjelve. Det blir svart på det første ploppet
import { IN, WH, TE, YE, TAU, ease, ramp, span, key, hop, snack, snow, disc, line, zzz, hash, clamp, mix, put, ink, faded, title, bang, fade } from './kit.js';
import { gloom, spray } from './hus.js';
import { lys, lysende, lykt, fokk } from './kveld.js';
import { hotell, hanske, natthue } from './hotell.js';
import { tuster } from './utsjekket.js';
import { TON, hvelv, skyhav, sky, topp, maanen } from './skyer.js';

const STOPP = 3.4, SPOR = 3.6, OPP = 6.4, TOPP = 9.2, MEG = 10.15, DRAG = [10.98, 11.5], INN = 11.35, LETT = 12.6, NAVN = 13.7, KORK = 15.45, POPP = 16.72, SLUTT = 17;

export default {
  id: 'overskyene', name: 'Over skyene', seconds: SLUTT, raw: true,
  lines: [{ from: SPOR, to: 6.3, by: 'forste', lift: 84, aside: 10, text: 'Klokka er ni. Hvor er sola?' }],
  sounds: [
    ...[0.1, 1.1, 2.1, 3.2, 4.6, 5.7].map((q, i) => [q, 'vind', { hoy: [0.8, 1.2, 0.9, 1.3, 0.85, 1.1][i] }]), ...Array.from({ length: 7 }, (_, i) => [0.5 + i * 0.42, 'tass', { hoy: 0.55 + (i % 2) * 0.08 }]),
    ...[0, 1, 2, 3].map((i) => [STOPP + 0.06 + i * 0.08, 'poff']), [3.92, 'dunk'], [4.35, 'tikk', { hoy: 0.8 }], [4.52, 'tikk', { hoy: 0.8 }], [5.5, 'knirkmyk'],
    [OPP - 0.2, 'svusj', { d: 0.5, hoy: 0.8 }], [6.62, 'svusj', { d: 0.5, hoy: 0.6 }], [6.98, 'gjesp', { hoy: 1.15 }], [7.62, 'plopp', { hoy: 1.5 }], [8.45, 'snork'], [8.85, 'svusj', { d: 0.5, hoy: 0.6 }],
    [TOPP + 0.1, 'vind', { hoy: 0.8 }], ...[0, 1, 2, 3].map((i) => [9.62 + i * 0.08, 'plopp', { hoy: 0.9 + i * 0.14 }]), [MEG, 'knirkmyk'], [10.6, 'plopp', { hoy: 1.7 }], [DRAG[0], 'pust', { hoy: 1 }], [DRAG[1], 'pust', { hoy: 1.35 }], [DRAG[0] + 0.3, 'knirk'], [DRAG[1] + 0.32, 'knirk', { hoy: 1.3 }],
    ...Array.from({ length: 6 }, (_, i) => [INN + 0.1 + i * 0.14, 'tass', { hoy: 1.2 + (i % 2) * 0.1 }]), [12.46, 'plopp', { hoy: 0.6 }], [LETT + 0.08, 'smekk'], [LETT + 0.2, 'svusj', { d: 0.8, hoy: 0.5 }], [LETT + 0.25, 'poff'], [NAVN + 0.1, 'varm'],
    ...[0, 1, 2, 3, 4, 5].map((i) => [KORK + 0.05 + i * 0.19, 'tikk', { hoy: 0.7 + i * 0.09 }]), [KORK + 0.3, 'knirk'], [16.2, 'knirk', { hoy: 1.4 }], [POPP - 0.02, 'plopp', { hoy: 0.55 }],
  ],
  draw(k) {
    const { t } = k; if (t < OPP) side(k); else if (t < TOPP) hullet(k); else if (t < LETT) toppen(k); else letter(k);
    fade(k, span(t, TOPP - 0.16, TOPP + 0.2, 0.15), '#2A3259'); if (t >= POPP) fade(k, 1, IN);
  },
};

const folk = (k) => (k.n > 6 ? 52 : 64);
const snor = (k, s, max) => Math.min(s * 1.05, max / Math.max(1, k.n - 1));

// ---------------------------------------------------------------- hotellet med luft i. b: 0..2 hvor fullt det er
// s går i trinn, så figurene i vinduene ikke må males på nytt for hvert bilde mens vi zoomer. Tegnes på et eget lerret og settes sammen igjen i striper, der de midterste er dratt ut til siden. mer(q) tegner det som skal bule med
let kladd = null;
function fullt(k, x, y, z, b, opts, mer) {
  const { c } = k, m = c.getTransform(), s = clamp(Math.ceil(Math.hypot(m.a, m.b) * z * 2.5) / 2.5, 0.4, 2.4), W = 640, T = -640, B = 90, w = Math.ceil(W * s), h = Math.ceil((B - T) * s);
  kladd ||= document.createElement('canvas'); if (kladd.width < w || kladd.height < h) { kladd.width = Math.max(Math.ceil(w / 512) * 512, kladd.width); kladd.height = Math.max(Math.ceil(h / 512) * 512, kladd.height); }
  const q = kladd.getContext('2d'); q.globalAlpha = 1; q.setTransform(1, 0, 0, 1, 0, 0); q.clearRect(0, 0, w + 2, h + 2); q.setTransform(s, 0, 0, s, W / 2 * s, -T * s);
  hotell({ ...k, c: q }, 0, 0, { ...opts, glans: 0 }); mer?.(q); lysende(c, () => lys(c, x, y - 230 * z, 470 * z, '#FFB86A', 0.3));
  const N = Math.ceil(clamp(h * 0.5, 90, 600)), v = k.view, dh = (B - T) / N, up = (v) => v - b * 26 * clamp(-v / 350); // y i huset -> y i bildet: taket løftes
  put(c, x, y, () => { for (let i = 0; i < N; i++) { const a = T + i * dh, e = a + dh, mid = (a + e) / 2, u = clamp(-mid / 360), f = 1 + b * 0.17 * Math.sin(Math.PI * u) ** 1.35 * (mid > 0 ? 0 : 1), ya = up(a), ye = up(e); if (y + ye * z < v.t || y + ya * z > v.b) continue; c.drawImage(kladd, 0, (a - T) * s, w, dh * s, -W * f / 2, ya, W * f, ye - ya + 0.9 / s); } }, 0, z);
}
export function korken(c, x, y, s, t, uro = 0) { // en kork i veggen, sett rett på. uro: 0..1 hvor mye den vil ut
  const d = uro * 3.4; put(c, x + Math.sin(t * 61) * d, y + Math.cos(t * 53) * d, () => { disc(c, 0, 3, 19, 'rgba(29,26,43,.3)'); disc(c, 0, 0, 17, '#C98F55', 5); disc(c, -1.5, -2, 11.5, '#E2B179', 0); c.beginPath(); c.arc(-1, -2, 7.5, 0.4, 4.6); ink(c, 2.6, '#A9713F'); for (const [a, b] of [[-7, 5], [5, -8], [8, 3]]) disc(c, a, b, 1.6, '#A9713F'); }, 0, s * (1 + uro * 0.22));
}

// ---------------------------------------------------------------- fjellsida. Først er det bare lysene man ser
const STIG = (x) => 118 - x * 0.13 + Math.sin(x * 0.013) * 7;
const bakke = (k, R, f1, f2, kant = IN) => { const { c, view: v } = k; c.beginPath(); c.moveTo(v.l, v.b + 20); for (let x = v.l; x <= v.r + 22; x += 22) c.lineTo(x, R(x)); c.lineTo(v.r + 22, v.b + 20); c.closePath(); const g = c.createLinearGradient(0, 80, 0, 290); g.addColorStop(0, f1); g.addColorStop(1, f2); c.fillStyle = g; c.fill(); ink(c, 5, kant); };
const kast = (k, a) => { const { c, t, view: v } = k; faded(c, a, () => { for (let i = 0; i < 9; i++) { const u = (t * (0.9 + hash(i) * 0.5) + hash(i + 7)) % 1, x = mix(v.r + 120, v.l - 260, u), y = mix(v.t + 60, v.b - 30, hash(i + 21)) + u * 60; line(c, 3.4, '#C9D3F2', x, y, x + 90 + hash(i + 2) * 110, y - 14); } }); }; // vinden
const skive = (c, x, y, r) => { disc(c, x, y, r, '#FFF1C8', r * 0.2); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; line(c, r * (i % 3 ? 0.045 : 0.09), '#8A6A54', x + Math.sin(a) * r * 0.82, y - Math.cos(a) * r * 0.82, x + Math.sin(a) * r * (i % 3 ? 0.74 : 0.68), y - Math.cos(a) * r * (i % 3 ? 0.74 : 0.68)); } line(c, r * 0.17, IN, x, y, x - r * 0.46, y); line(c, r * 0.12, IN, x, y, x, y - r * 0.68); disc(c, x, y, r * 0.09, IN); }; // ni
function side(k) {
  const { t, c, n } = k, hero = n - 1, s = folk(k), go = Math.min(t, STOPP + 0.1) * 46 - 156, ga = Math.min(t, STOPP + 0.42) * 7.5, still = t > STOPP, lit = 0.12 + 0.88 * ramp(t, 0.9, 3.3), rush = ramp(t, OPP - 0.32, OPP, ease.inn);
  // begynner tett på klokka. Det kunne vært månen
  const hx = -236 + go * 0.36, hy = STIG(hx) + 8, step = Math.abs(Math.sin(ga)), Z = 0.58, vri = still ? 0 : Math.sin(ga) * 0.75, ky = hy - (62 + 498 * (1 + step * 0.018 - Math.abs(vri) * 0.012)) * Z, kx = hx - 498 * 0.05 * vri * Z;
  if (!k.calm) k.shake(0.1, 6, 1.4); k.shake(3.9, 0.3, 5); const u = ramp(t, 0.75, 2.1), w = key(t, [[0.75, [40, -30, 0.92]], [2.2, [24, -36, 0.96]], [STOPP, [6, -42, 1.02], ease.ut], [OPP - 0.32, [0, -46, 1.05]]]), cam = [mix(kx, w[0], u), mix(ky, w[1], u), 1 / mix(1 / (4.6 - t * 0.5), 1 / w[2], u)]; k.cam(cam[0], cam[1] - rush * 330, cam[2]);
  hvelv(k, 'storm', 'storm', 0, -300, 170); const v = k.view; topp(c, 320, 170, 640, 330, 'storm', 5); topp(c, -420, 190, 560, 260, 'storm', 9); for (let i = 0; i < 7; i++) sky(c, ((i * 260 - t * 40) % 1500 + 1500) % 1500 - 760, -150 - hash(i) * 130, 330 + hash(i + 3) * 160, 'storm', i % 3, { fjes: false, strek: 0, a: 0.75 });
  bakke(k, STIG, '#A9B2DC', '#5D6AA6');
  // hotellet, med klokka
  const late = t > 3.92 ? hop(t, 3.92, 4.2) : 0, tapp = Math.max(span(t, 4.28, 4.42, 0.05), span(t, 4.46, 4.6, 0.05)), see = still ? (t < 4.62 ? [0, -1] : t < 5.35 ? [0.5, -0.9] : [0, -1]) : [0.8, -0.3];
  hotell(k, hx, hy, { z: Z, lys: 0.55 + 0.45 * lit, tent: 1, skilt: 1, bein: 1, ga, look: see, brow: still ? -0.7 : -0.4, smil: still ? mix(0.8, -0.3, ramp(t, 3.9, 4.5)) : 0.8, vri, pust: step * 0.6, tak: 0.8, kl: [9, 0], kinn: 0.8 });
  // lyset i klokka, så den er det første man ser
  lysende(c, () => lys(c, kx, ky, 70, '#FFC46A', 0.4 + 0.4 * tapp)); skive(c, kx, ky, 26 * Z * (1 + 0.1 * tapp)); hanske(c, hx + 60 - tapp * 18, ky + 14, 0.72 * ramp(t, 1.9, 2.3, ease.sprett) + 0.001, { pose: t > 4 && t < 4.8 ? 'pek' : 'slapp', rot: t > 4 && t < 4.8 ? -1.15 : 0.6, flip: 1 }); hanske(c, hx - 104, hy - 150 + step * 5, 0.72, { rot: -0.5, flip: -1 }); for (const d of [-1, 1]) if (!still) spray(c, hx + d * 60, STIG(hx + d * 60) + 8, (t * 1.2 + (d > 0 ? 0.5 : 0)) % 1, 24, -1);
  // rekka. Døra stopper, og så stopper resten i hverandre
  const gap = snor(k, s, 258), X = (i) => 168 + go * 0.36 - s * 0.45 - i * gap, DX = 246 + go * 0.36, press = (i) => span(t, STOPP + 0.05 + i * 0.07, STOPP + 0.55 + i * 0.07, 0.14);
  const blikk = (i) => { const u = t - i * 0.05; return u < 3.95 ? [0.7, -0.1] : u < 4.62 ? [-0.9, -0.75] : u < 5.38 ? [0.15, -1] : [-0.9, -0.75]; };
  for (let i = hero; i >= 0; i--) { const x = X(i) + press(i) * 9, y = STIG(x) + 6 + (i % 2) * 5, beat = still ? 0 : Math.abs(Math.sin(ga + i * 0.8)) * 5, L = blikk(i), end = t > 5.38 + i * 0.05;
    tuster(k, i, x, y - beat, s, { mien: !still ? (i % 2 ? 'glad' : 'stirr') : press(i) > 0.3 ? 'knip' : t < 4.62 ? 'stirr' : end ? (i === hero ? 'gisp' : 'mmm') : 'stirr', look: still ? L : [0.4, 0.1], face: still ? 0 : 1, moving: !still, rot: press(i) * 0.22 + (still ? 0 : 0.03), squash: 1 - 0.14 * press(i) - (i === hero ? 0.16 * late : 0) }); lykt(c, x + s * 0.3, y - s * 0.26 - beat, n > 6 ? 5.6 : 7, 1, YE, 6); }
  const d = blikk(1); k.door(DX, STIG(DX) + 7, { size: 114, mood: still ? (t < 5.4 ? 'stum' : ['stum', 'lei', 0.4]) : 'glad', look: still ? d : [0.6, -0.3], gait: still ? 'sta' : 'tass', ph: ga, natt: 1, skjerf: 1, squash: 1 - 0.08 * press(-1), tilt: press(-1) * 0.05 });
  if (t < 3.2) { c.fillStyle = IN; faded(c, 0.9 * (1 - lit), () => c.fillRect(v.l, v.t, v.w, v.h)); // mørket, og så lysene oppå det
    const over = (1 - lit) * 1.1; lysende(c, () => { for (let i = 0; i < n; i++) { const x = X(i) + s * 0.3, y = STIG(X(i)) - s * 0.2 + (i % 2) * 5; lys(c, x, y, 34, '#FFC46A', 0.8 * over); lys(c, x, y, 9, '#FFF3C4', over); } lys(c, kx, ky, 90, '#FFC46A', 0.8 * over); for (const e of [-1, 1]) lys(c, hx + e * 78 * Z, hy - 330 * Z, 60, '#FFB45E', 0.9 * over); for (let i = 0; i < 9; i++) { const q = i / 4 - 1; lys(c, hx + q * 124 * Z, hy - (210 + 34 * q * q) * Z, 22, '#FFB45E', 0.9 * over); } }); skive(c, kx, ky, 26 * Z); }
  gloom(k, 0, 20, 620, 0.3); snow(k, { n: 90, wind: -190, speed: 110, alpha: 0.85 }); kast(k, 0.4);
}

// ---------------------------------------------------------------- et hull i skyene
function hullet(k) {
  const { t, c } = k, open = ramp(t, 6.6, 7.05, ease.ut) * (1 - ramp(t, 8.72, 9.12, ease.innut)), in_ = ramp(t, OPP, OPP + 0.4, ease.ut); k.cam(0, 200 * (1 - in_), 1);
  hvelv(k, 'natt', 'natt', 0, -280, 260, 1); const gone = ramp(t, 8.25, 8.6), nod = ramp(t, 8.15, 8.3) * (1 - ramp(t, 8.3, 8.4)), shut = Math.max(gone, nod);
  maanen(k, -26 - gone * 10, 2 + gone * 8, 112, { lokk: mix(0.52, 1, shut), gjesp: span(t, 6.98, 7.55, 0.18), pek: ramp(t, 7.55, 7.75, ease.sprett) * (1 - ramp(t, 8.2, 8.42)), rot: -0.24 * gone + Math.sin(t * 1.7) * 0.02, look: t < 7.5 ? [0, 0.7] : t < 8.2 ? [0.35, -0.9] : [0, 0.4] });
  if (gone > 0.6) zzz(c, 66, -104, t, 26);
  // skyene går fra hverandre som gardiner, og igjen. En av dem får månen i nakken
  for (let j = 0; j < 7; j++) for (const d of [-1, 1]) { const y = -236 + j * 82, bulk = 1 - Math.abs(j - 3) / 5.2, x = d * (150 + open * (54 + (d > 0 ? 138 : 118) * bulk) + hash(j * 2 + d) * 62); for (const o of [2, 1, 0]) sky(c, x + d * o * 190, y + Math.sin(t * 1.1 + j) * 4 + 40, 330 + hash(j * 5 + d) * 110, 'storm', (j + o + (d > 0 ? 1 : 0)) % 3, { fjes: false, flip: d }); }
  const v = k.view; if (v.h > 640) for (const [a, b] of [[v.t, -250], [330, v.b]]) { c.fillStyle = TON.storm.midt; c.fillRect(v.l, a, v.w, Math.max(0, b - a)); }
  snow(k, { n: 60, wind: -120, speed: 90, alpha: 0.8 });
}

// ---------------------------------------------------------------- her er det ikke mer fjell
const KNAUS = (x) => { const u = Math.abs(x + 20) / 470; return 158 + (u > 0.72 ? (u - 0.72) ** 2 * 1500 : 0) + Math.sin(x * 0.02) * 4; };
const taket = (k, y, shift = 0) => { const { c } = k, v = k.view; c.save(); c.scale(1, -1); const w = { ...v, t: -v.b, b: -v.t }; skyhav({ ...k, view: w }, -y, 'storm', { r: 84, seed: 3, shift, fjes: 0 }); c.restore(); }; // undersida av skyene
function toppen(k) {
  const { t, c, n } = k, hero = n - 1, s = folk(k), HX = 96, Z = 0.56, puls = (a, d) => ramp(t, a, a + d, ease.sprett), air = 0.62 * puls(DRAG[0], 0.34) + 0.78 * puls(DRAG[1], 0.36), meg = span(t, MEG, 10.95, 0.12);
  k.shake(DRAG[1] + 0.3, 0.3, 3); k.cam(...key(t, [[TOPP, [-90, -30, 0.92]], [9.7, [-72, -30, 0.98], ease.ut], [MEG, [-66, -34, 1.02]], [DRAG[0], [-56, -36, 1.03]], [LETT, [20, -34, 1.0]]]));
  hvelv(k, 'storm', 'storm', 0, -300, 200); const v = k.view; skyhav(k, 176, 'storm', { r: 70, seed: 6, strek: 0, shift: t * 14, fjes: 0 }); bakke(k, KNAUS, '#B4BDE4', '#6673AE');
  const dor = ramp(t, INN - 0.1, INN + 0.1) * (1 - ramp(t, 12.5, LETT)), look = t < 9.98 ? [-0.75, 0.55] : t < MEG + 0.08 ? [-0.75, 0.55] : t < 10.55 ? [1, -0.15] : t < DRAG[0] ? [-0.7, 0.55] : [-0.2, -0.7 + 0.4 * air];
  fullt(k, HX, KNAUS(HX) + 4, Z, air, { lys: 1, kl: [9, 0], look, brow: t < 10 ? -0.2 : t < DRAG[0] ? -0.9 : 0.35, smil: mix(mix(0.8, -0.15, ramp(t, 9.95, 10.2)), 0.25, air), kinn: 1, apen: 1.05, vri: t > MEG && t < DRAG[0] ? span(t, MEG + 0.05, 10.6, 0.15) * 0.9 : 0, dor, tak: 0.7, prat: t > DRAG[0] && air < 0.6 }, (q) => { if (air > 0.2) for (const d of [-1, 1]) disc(q, d * 160, -200, 30 * air, '#FF9FB4', 4, 24 * air); });
  if (meg > 0) { hanske(c, HX - 10, KNAUS(HX) - 46 + Math.sin(t * 16) * 4, 0.85 * meg, { pose: 'pek', rot: 0.12, flip: -1 }); hanske(c, HX + 158, KNAUS(HX) - 112, 0.85 * meg, { pose: 'apen', rot: 0.9 }); } // hvem, jeg?
  if (t > DRAG[0]) for (const d of [-1, 1]) hanske(c, HX + d * (142 + air * 32), KNAUS(HX) - 74, 0.8 * ramp(t, DRAG[0], DRAG[0] + 0.2), { pose: 'grip', rot: d * 0.9, flip: -d });
  for (const a of DRAG) for (let i = 0; i < 6; i++) { const u = (t - a) / 0.42 - i * 0.05; if (u > 0 && u < 1) { const A = Math.PI * (0.92 + i * 0.13), r = 210 * (1 - u), x = HX - 6 + Math.cos(A) * r * 1.3, y = KNAUS(HX) - 90 + Math.sin(A) * r * 0.8; faded(c, Math.sin(u * Math.PI), () => line(c, 5, WH, x, y, x + Math.cos(A) * 42, y + Math.sin(A) * 26)); } }
  // de andre ser, én etter én. Så nikker de, alle sammen. Så løper de
  const gap = snor(k, s, 206), X0 = (i) => -112 - i * gap, turn = (i) => 9.55 + i * 0.05, nikk = span(t, 10.62, 10.95, 0.06) * Math.max(0, Math.sin((t - 10.62) * 19));
  const run = (i) => clamp((t - INN - i * Math.min(0.12, 0.72 / n)) / 0.34), inside = (x) => clamp((x - (HX - 62)) / 40);
  const drawOne = (i) => { const u = run(i), x = mix(X0(i), HX, u), q = inside(x); if (q >= 1) return; const y = KNAUS(x) + 16 + (i % 2) * 9 - q * 16, z = s * (1 - 0.32 * q); faded(c, 1 - ramp(q, 0.7, 1), () => tuster(k, i, x, y - (u > 0 ? Math.abs(Math.sin(t * 20 + i)) * 7 : 0), z, { mien: t < turn(i) ? 'stirr' : u > 0 ? 'jubel' : t > DRAG[0] ? 'gisp' : 'stirr', look: t < turn(i) ? [0.1, -1] : [0.9, -0.35 + nikk * 0.9], moving: u > 0, face: u > 0 ? 1 : 0, rot: nikk * 0.09, squash: 1 - nikk * 0.06, air: false })); };
  const du = ramp(t, 11.95, 12.42, ease.inn), dx = mix(X0(hero) - s * 0.5 - 40, HX, du), stuck = span(t, 12.3, 12.5, 0.06), dz = 112 * (1 - 0.22 * ramp(du, 0.85, 1));
  const doorNow = () => { if (t > 12.5) return; k.door(dx, KNAUS(dx) + 16 - ramp(du, 0.8, 1) * 14, { size: dz, mood: du > 0 ? 'redd' : t < 9.75 ? 'stum' : 'glad', look: t < 9.75 ? [0.1, -1] : [0.9, -0.3], natt: 1, skjerf: 1, gait: du > 0 && du < 1 ? 'lop' : 'sta', way: 1, squash: 1 + 0.12 * stuck - nikk * 0.05, tilt: nikk * 0.05 }); };
  doorNow(); for (let i = hero; i >= 0; i--) drawOne(i);
  taket(k, -196, t * 10); if (t > 12.42) fokk(c, HX, KNAUS(HX) + 6, (t - 12.42) / 0.4, 60, '#F6F4FF', 1.6);
  gloom(k, 40, 20, 620, 0.26); snow(k, { n: 70, wind: -150, speed: 90, alpha: 0.85 }); kast(k, 0.3);
}

// ---------------------------------------------------------------- opp
const RUTE = [[-140, -56], [140, -56], [-232, -234], [232, -234], [-232, -132], [232, -132]]; // vinduene de står i
function letter(k) {
  const { t, c, n } = k, up = ramp(t, LETT, 15.2, (q) => q * q * (1.6 - 0.6 * q)), HY = 162 - up * 900, sway = k.calm ? 0 : Math.sin((t - LETT) * 2.3) * ramp(t, LETT, 13.4), z = 0.56, close = ramp(t, KORK - 0.25, KORK + 0.5), b = 1.4 + 0.1 * Math.sin(t * 5.2) + 0.12 * close;
  const uro = ramp(t, KORK - 0.1, POPP, ease.inn), HX = 96 * (1 - ramp(t, LETT, 14, ease.innut)) + sway * 12, follow = mix(-34, HY - 277, ramp(t, LETT + 0.25, 13.6));
  k.shake(LETT, 0.35, 6); if (uro > 0.3 && !k.calm) k.shake(KORK, 5, 2.4 * uro); k.cam(mix(mix(20, 0, ramp(t, LETT, 13.6)), HX, close), mix(follow, HY - 218, close), key(t, [[LETT, 1], [NAVN, 0.74], [KORK - 0.25, 0.76], [KORK + 0.5, 1.95], [POPP, 2.25, ease.jevn]]), sway * 0.012 * (1 - ramp(t, KORK - 1, KORK - 0.2))); const v = k.view;
  hvelv(k, 'storm', 'natt', 0.35 * up, HY - 560, HY + 120);
  for (let i = 0; i < 13; i++) { const Y = 60 - i * 120, x = (hash(i) - 0.5) * 900 + (hash(i + 4) > 0.5 ? 200 : -200) + sway * 20; if (Y < v.b + 120 && Y > v.t - 120) sky(c, x, Y, 260 + hash(i + 2) * 180, 'storm', i % 3, { fjes: false, strek: 0, a: 0.6 }); }
  if (v.b > 120) { skyhav(k, 176, 'storm', { r: 70, seed: 6, strek: 0, shift: t * 14, fjes: 0 }); bakke(k, KNAUS, '#B4BDE4', '#6673AE'); c.beginPath(); c.ellipse(96, KNAUS(96) + 4, 128, 15, 0, 0, TAU); c.fillStyle = '#5A669F'; c.fill(); }
  // tittelen henger under skyene, og huset går mot den
  const name = () => { const Y = HY - 448; taket(k, Y + 40, t * 8); title(c, 0, Y, [['Over', TE], ['skyene', YE]], t, { from: NAVN, to: KORK - 0.05, size: 118, w: 620 }); }; if (t > LETT + 0.4 && t < KORK) name();
  const a = t < KORK ? [0, -0.9] : t < 15.95 ? [-1, 0.05] : t < 16.35 ? [1, 0.05] : [0, 0.25], folkIn = (q) => { q.translate(0, -62 * ramp(t, LETT, LETT + 0.4, ease.sprett)); for (let i = 0; i < Math.min(n, 10); i++) { const [wx, wy] = RUTE[i % 6], many = i >= 6 || n > i + 6, w = wx % 232 ? 50 : 32, h = wx % 232 ? 54 : 42, x = wx + (many ? (i >= 6 ? 0.24 : -0.24) * w : 0), s = many ? 52 : 60; q.save(); q.beginPath(); q.roundRect(wx - w / 2 + 2, wy - h / 2 + 2, w - 4, h - 4, 3); q.clip(); q.translate(x, wy + h / 2 + 12 - Math.abs(Math.sin(t * 7 + i)) * 4); snackInn(k, q, i, s, t, uro); q.restore(); } for (const d of [-1, 1]) if (d > 0 || t < POPP - 0.12) korken(q, d * 166, -284, 1, t + d, d < 0 ? uro : uro * 0.75); for (const d of [-1, 1]) { disc(q, d * 160, -200, 42, '#FF9FB4', 5, 34); disc(q, d * 160 - 10, -212, 10, '#FFC9D4', 0, 7); } };
  fullt(k, HX, HY, z, b, { lys: 1, kl: [9, 5], look: a, brow: mix(-0.3, -1, uro), smil: 0.15, kinn: 1, apen: 1.06, bein: ramp(t, LETT, LETT + 0.4, ease.sprett), ga: t * 3.2, vri: sway * 0.5, tak: 0.6, skilt: 1 }, folkIn);
  if (close > 0.5) for (const d of [-1, 1]) { const q = d < 0 ? uro : uro * 0.75; if (q > 0.12) bang(c, HX + d * 169 * z, HY - 352 * z, 22 + q * 6, ((t * 3.1 + (d > 0 ? 0.4 : 0)) % 1)); }
  if (t < LETT + 0.7) for (const d of [-1, 1]) fokk(c, 96 + d * 84, 168, (t - LETT) / 0.65, 74, '#F6F4FF', 1.7);
  snow(k, { n: 50, wind: -90, speed: 60 + 200 * up * (1 - up) * 4, alpha: 0.75 });
  if (t > POPP - 0.12) { const u = ramp(t, POPP - 0.12, POPP, ease.inn), x = HX - 169 * z, y = HY - 352 * z; korken(c, mix(x, HX, u), mix(y, HY - 218, u), mix(0.62, 15, u), t); } // rett mot oss
}
const snackInn = (k, q, i, s, t, uro) => { const { char } = k.cast[i]; snack(q, char, 0, 0, s, t + i * 0.37, { hat: false, mien: uro > 0.35 ? 'svelg' : 'jubel', look: uro > 0.35 ? [0, -0.6] : undefined }); natthue(q, char, 0, 0, s, t + i, { skeiv: (hash(i + 2) - 0.5) * 1.8 }); };
