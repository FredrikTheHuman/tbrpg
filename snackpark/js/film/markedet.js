// Film 4: til nattmarkedet, med døra som kjelke.
//
//   bakken    døra ser ned. Den ser på de andre. Så hopper den opp og legger seg flatt: den ER kjelken
//   farten    tunga ute i vinden. Alle roper takk, og døra blir så glad at den flyr
//   månen     rett over månen. Den siste henger etter som et flagg
//   kanten    mørkt. Én lykt. Så hele dalen, i bølger utover
//   markedet  stjerna gløder et øyeblikk. Nesten. Her er det
import { IN, RD, YE, PK, TE, WH, TAU, ease, ramp, span, key, hop, squash, star, snow, title, box, poly, line, disc, faded, heart, speed, clamp, mix, hash, put, ink, fill, tone, zzz } from './kit.js';
import { gradient, stars, moon } from './steder.js';
import { port, PORT } from './gryter.js';
import { spray } from './hus.js';
import { door } from './door.js';
import { dalen, lys, lysende, lykt, fokk, fyr } from './kveld.js';

const FLOP = 1.4, ON = 1.65, PUSH = 2.5, RIDE = 3.05, MOON = 5.3, CREST = 7.15, LIGHT = 7.85, RISE = 10.1, NOW = 12.05, DOWN = 13.75;

export default {
  id: 'markedet', name: 'Til nattmarkedet', seconds: 15.8,
  lines: [
    { from: 0.4, to: 3.4, text: 'Stjerna har sluknet. Døra vet råd.' },
    { from: 3.6, to: 6.7, by: 'alle', lift: 16, text: 'Takk for skyssen!' },
    { from: NOW, to: 14.95, by: 'dora', wide: 11, text: 'Her kan vi tenne stjerna!' },
  ],
  sounds: [
    [1.02, 'plopp', { hoy: 0.7 }], [FLOP, 'dunk'], ...[0, 1, 2, 3].map((i) => [ON + 0.3 + i * 0.13, 'plopp', { hoy: 1 + i * 0.12 }]), [PUSH, 'svusj', { d: 0.7 }], ...[3.1, 3.7, 4.3, 4.9, 5.5, 6.1].map((q) => [q, 'bjeller']),
    [4.2, 'plopp', { hoy: 1.2 }], [4.85, 'dunk'], [MOON - 0.1, 'svusj', { d: 1, hoy: 1.5 }], [CREST + 0.1, 'svusj', { d: 0.4, hoy: 0.7 }],
    ...[0, 0.75, 1.15, 1.5, 1.85].map((q, i) => [LIGHT + q, 'tromme', { g: 0.6 + i * 0.12, hoy: 1 + i * 0.07 }]), [RISE, 'dunk'],
    [11.15, 'glitter'], [11.8, 'slukk'], [DOWN + 0.1, 'svusj', { d: 0.8 }],
  ],
  draw(k) { const { t } = k; if (t < RIDE) hilltop(k); else if (t < MOON) ride(k); else if (t < CREST) fly(k); else arrive(k); },
};

// ---------------------------------------------------------------- kjelken
// Hvor de sitter. Er de mange, sitter noen på skuldrene til de andre. Den siste sitter bakerst, med stjerna.
function seats(k) {
  const { n } = k, size = k.size * 0.88, low = n < 6 ? n : Math.ceil(n * 0.6), gap = size * (n < 6 ? 0.82 : 0.74), L = Math.max(210, (low - 1) * gap + 150), at = [];
  for (let i = 0; i < n; i++) at[n - 1 - i] = i < low ? [-L / 2 + 38 + i * gap, 0] : [-L / 2 + 38 + gap * (0.5 + (i - low) + (low - 1 - (n - low)) * 0.5), 1];
  return { at, L, size };
}
// (x, y) er midt under kjelken. lift(i, etasje) er hvor høyt de letter, pose(i) resten av det de gjør
function sled(k, x, y, rot, { lift = () => 0, pose = () => ({}), on = () => true, flag = 0, ...face } = {}) {
  const { t, c, n } = k, { at, L, size } = seats(k), hero = n - 1, F = L / 2 - 16, cut = 58;
  put(c, x, y, () => {
    for (const d of [0, 1]) put(c, -L / 2 + 6, -20 + d * 9, () => { line(c, 7, IN, 6, 0, -14, 1); disc(c, -17, -3, 6.4, RD, 3.8, 11); }, Math.sin(t * 15 + d * 2) * 0.16 * (face.wind ? 1 : 0.2)); // skoene stikker ut bak
    for (const floor of [1, 0]) for (let i = n - 1; i >= 0; i--) {
      if (at[i][1] !== floor || !on(i)) continue; const j = lift(i, floor), fl = i === hero ? flag : 0, X = at[i][0] - fl * 62, Y = -24 - floor * size * 0.74 - j - fl * 8;
      k.snack(i, X, Y, { size, face: 1, air: j > 6 || fl > 0.4, ...pose(i, floor), rot: (pose(i, floor).rot || 0) - fl * 1.15 }); if (i === hero) star(c, X - 4 - fl * size * 0.95, Y - size * 1.3 + fl * size * 0.6, 21, t, { lit: 0, calm: k.calm, rot: -0.15 - fl });
    }
    put(c, F, -14, () => { c.save(); c.beginPath(); c.rect(-120, -240, 240, 242); c.clip(); door(c, 0, cut, 168, t, { legs: 0, tilt: 0, ...face }); c.restore(); }, 0.1); // baugen er ansiktet
    c.beginPath(); c.moveTo(-L / 2 - 8, -26); c.lineTo(F + 62, -26); c.quadraticCurveTo(F + 78, -24, F + 76, -12); c.lineTo(-L / 2 - 2, -8); c.quadraticCurveTo(-L / 2 - 14, -14, -L / 2 - 8, -26); c.closePath(); fill(c, TE, 5); line(c, 3, '#17807C', -L / 2 + 14, -17, F - 60, -17);
    c.beginPath(); c.moveTo(-L / 2 + 2, -3); c.lineTo(F + 60, -3); c.quadraticCurveTo(F + 96, -4, F + 92, -30); ink(c, 12); ink(c, 5.5, '#B9713A'); // meien
  }, rot);
  const p = (dx, dy) => [x + dx * Math.cos(rot) - dy * Math.sin(rot), y + dx * Math.sin(rot) + dy * Math.cos(rot)]; k.mark('dora', ...p(F, -170)); return { L, F };
}
const tree1 = (c, x, y, z, a = '#2C3468', b = '#DDE4F7') => put(c, x, y, () => { for (const q of [0, 1, 2]) { poly(c, a, 0, 0, -120 + q * 28, 22 + q * 9, -66 + q * 32, -22 - q * 9, -66 + q * 32); poly(c, b, 0, 0, -121 + q * 28, 10 + q * 4, -98 + q * 29, 0, -103 + q * 29, -10 - q * 4, -98 + q * 29); } }, 0, z);
const SKY = [[0, '#14163E'], [0.55, '#2F3570'], [1, '#6A6FA8']];
function ridge(k, y, amp, len, move, f) { const { c, view: v } = k; c.beginPath(); c.moveTo(v.l, v.b); for (let x = v.l; x <= v.r + 16; x += 16) c.lineTo(x, y - Math.sin((x + move) / len) * amp - Math.sin((x + move) / len * 2.3) * amp * 0.4); c.lineTo(v.r, v.b); c.closePath(); c.fillStyle = f; c.fill(); }

// ---------------------------------------------------------------- toppen av bakken
const ground = (x) => 100 + (x > 150 ? (x - 150) ** 2 / 620 : 0), slope = (x) => (x > 150 ? Math.atan((x - 150) / 310) : 0);
function hilltop(k) {
  const { t, c, n } = k, { at, L } = seats(k), go = ramp(t, PUSH, RIDE + 0.05, ease.inn);
  k.shake(FLOP, 0.25, 5); k.cam(...key(t, [[0, [-40, -10, 1]], [FLOP, [-30, 0, 1.06]], [RIDE, [60, 14, 1.08]]])); const v = k.view;
  gradient(k, SKY, -300, 180); stars(k, 60, 30); moon(k, 262, -150, 40); ridge(k, 60, 34, 190, 0, '#474D88'); ridge(k, 104, 20, 130, 60, '#6A72AC'); for (const [x, z] of [[300, 0.7], [380, 0.95], [470, 0.75], [-20, 0.6], [-90, 0.8]]) tree1(c, x, x > 200 ? 170 : 106, z);
  // kjøkkenet de slapp ut av, det samme som i film 2. Nå sover det som en stein
  put(c, -286, 106, () => { c.scale(-0.72, 0.72); c.translate(-PORT.x, -PORT.y); port({ ...k, view: { ...v, r: PORT.x + (-286 - v.l) / 0.72, t: -300 } }, { sov: [1, 1], klem: 1 + 0.012 * Math.sin(t * 2.4) }); });
  zzz(c, -176, -190, t, 30);
  c.beginPath(); c.moveTo(v.l, v.b); c.lineTo(v.l, 100); for (let x = Math.max(v.l, -480); x < v.r + 20; x += 20) c.lineTo(x, ground(x)); c.lineTo(v.r + 20, v.b); c.closePath(); const g = c.createLinearGradient(0, 96, 0, 260); g.addColorStop(0, '#EDF1FC'); g.addColorStop(1, '#AAB6E0'); c.fillStyle = g; c.fill(); ink(c, 5);
  const X = 30 + go * 470, flat = t >= FLOP, row = k.row(-78 - Math.min(k.size * 0.9 * (n - 1), 330) / 2, { gap: 0.9, max: 330 }), sit = (i) => ON + (n - 1 - i === 0 ? 0.62 : i * 0.5 / n), bump = span(t, FLOP, FLOP + 0.3, 0.06);
  const waiting = (i) => t < sit(i);
  if (flat) sled(k, X, ground(X) + 6, slope(X) * 0.9, { mood: t < ON + 0.2 ? 'glad' : go > 0.05 ? 'fryd' : 'glad', look: go > 0.05 ? [0.9, 0.5] : [-0.9, -0.1], squash: 1 - 0.16 * bump, cap: hop(t, FLOP, FLOP + 0.35) * 0.7, on: (i) => t >= sit(i) + 0.34, pose: (i) => ({ mien: t > PUSH + 0.1 ? 'gisp' : 'glad', rot: -0.16 * go, squash: 1 - 0.14 * span(t, sit(i) + 0.32, sit(i) + 0.5, 0.05) }) });
  for (let i = n - 1; i >= 0; i--) { // de som ikke har satt seg ennå
    const a = sit(i), u = ramp(t, a, a + 0.34, ease.jevn); if (u >= 1) continue; const tx = X + at[i][0], ty = ground(0) + 6 - 24 - at[i][1] * k.size * 0.65, back = -14 * span(t, 1.05, FLOP + 0.1);
    const x = mix(row[i] + back, tx, u), y = mix(ground(0) + 14 + (i % 2) * 8, ty, ease.inn(u)) - Math.sin(u * Math.PI) * 62;
    k.snack(i, x, y, { size: k.size * (1 - 0.12 * u), face: 1, air: u > 0, mien: t < 0.95 ? 'glad' : t < FLOP + 0.12 ? 'gisp' : waiting(i) && t < ON - 0.05 ? 'gisp' : 'jubel', look: t < 0.95 ? [0.8, -0.3] : t < FLOP ? [0.8, -1] : [0.8, 0.5], squash: squash(t, a, a + 0.34), rot: -0.1 * span(t, 1.05, FLOP + 0.15) });
    if (i === n - 1) star(c, x - 6, y - k.size * 1.36, 21, t, { lit: 0, calm: k.calm });
  }
  if (!flat) { // klar, ferdig, FLATT
    const pre = span(t, 0.88, 1.08, 0.08), u = clamp((t - 1.06) / (FLOP - 1.06)), y = ground(0) + 8 - Math.sin(u * Math.PI * 0.86) * 92;
    k.door(42 + u * 22, y, { size: 160, mood: t < 0.45 ? 'lur' : 'fryd', look: t < 0.5 ? [0.9, 0.3] : t < 0.85 ? [-0.9, 0.2] : [0.6, -0.6], legs: 1 - 0.7 * u, squash: 1 - 0.22 * pre + 0.14 * Math.sin(u * Math.PI), tilt: ease.inn(u) * 1.35, cap: u * 0.7 });
  }
  fokk(c, X + 20, ground(0) + 12, (t - FLOP + 0.03) / 0.65, 104, '#F4F6FF', 1.9); fokk(c, X - L / 2 - 20, ground(X - L / 2) + 8, (t - PUSH - 0.05) / 0.6, 46, '#F4F6FF', 1.4); snow(k, { n: 60 });
}

// ---------------------------------------------------------------- nedover
const HOP = [[4.2, 4.85]];
function ride(k) {
  const { t, c } = k, u = t - RIDE, S = 0.15, move = u * 640; k.shake(4.85, 0.3, 6); k.cam(0, 0, 1); gradient(k, SKY, -300, 170); stars(k, 60, 40); moon(k, 262, -150, 40); ridge(k, 70, 40, 200, move * 0.1, '#474D88');
  k.cam(0, 0, 1, S); ridge(k, 84, 22, 140, move * 0.3, '#6A72AC'); const v = k.view; for (let i = Math.floor((v.l + move * 0.55) / 170) - 1; i * 170 - move * 0.55 < v.r + 80; i++) tree1(c, i * 170 - move * 0.55 + hash(i) * 100, 104, 0.8 + hash(i + 7) * 0.6);
  const lump = (x) => 34 * Math.exp(-(((x - (HOP[0][0] - t) * 640 - 60) / 90) ** 2)), top = (x) => 104 - lump(x) - Math.sin((x + move) / 160) * 3;
  c.beginPath(); c.moveTo(v.l - 60, v.b + 60); for (let x = v.l - 60; x < v.r + 60; x += 18) c.lineTo(x, top(x)); c.lineTo(v.r + 60, v.b + 60); c.closePath(); const g = c.createLinearGradient(0, 90, 0, 270); g.addColorStop(0, '#EDF1FC'); g.addColorStop(1, '#AAB6E0'); c.fillStyle = g; c.fill(); ink(c, 5);
  c.fillStyle = '#C6D0EC'; for (let i = Math.floor((v.l + move) / 150) - 1; i * 150 - move < v.r; i++) { c.beginPath(); c.ellipse(i * 150 - move + hash(i + 3) * 80, 140 + hash(i) * 80, 44, 5, 0, 0, TAU); c.fill(); }
  const [a, b] = HOP[0], j = hop(t, a, b), land = span(t, b, b + 0.3, 0.07), heard = ramp(t, 3.85, 4.1), X = key(u, [[0, -190], [0.7, -10, ease.ut], [2.3, 30]]);
  const { L } = sled(k, X, 108 - j * 74, Math.sin(t * 17) * 0.008 - j * 0.12 + ramp(t, a, a + 0.3) * (1 - ramp(t, a + 0.3, b)) * -0.1, {
    wind: true, mood: ['fryd', 'rort', heard * (1 - ramp(t, 4.75, 4.95))], look: heard > 0.5 && t < 4.7 ? [-0.9, -0.6] : [0.9, 0.3], squash: 1 + 0.06 * j - 0.14 * land, cap: j * 0.9 + 0.12 + Math.sin(t * 22) * 0.04, blush: heard,
    lift: (i, fl) => (hop(t, a + 0.05 + fl * 0.03 + (i % 3) * 0.015, b + 0.1 + fl * 0.05) * (44 + fl * 26)), pose: (i) => ({ mien: t < 3.6 ? 'gisp' : 'jubel', rot: -0.17 + 0.1 * Math.sin(t * 9 + i) * 0.4 + j * (i % 2 ? 0.2 : -0.12), squash: 1 - 0.12 * land }),
  });
  for (let i = 0; i < 3; i++) fokk(c, X - L / 2 - 16 - i * 8, 110 - j * 50, ((t * 2.4 + i / 3) % 1) * (j > 0.1 ? 0 : 1), 34 + i * 6, '#F4F6FF', 1.2); fokk(c, X + 30, 128, (t - b + 0.02) / 0.55, 58, '#F4F6FF', 2.6); speed(c, X - L / 2 - 20, 96, t, 1, 130);
  k.cam(); for (let i = Math.floor(move * 1.9 / 900) - 1; i < move * 1.9 / 900 + 3; i++) { const x = i * 900 - move * 1.9 + hash(i) * 300 + 300; if (x > k.view.l - 90 && x < k.view.r + 90) tree1(c, x, k.view.b + 40, 2.1, '#1B2150', '#8E98CC'); } // trærne nærmest suser forbi
  snow(k, { wind: -420, n: 80 });
}

// ---------------------------------------------------------------- over månen
function fly(k) {
  const { t, c } = k, u = (t - MOON) / (CREST - MOON), q = 0.5 + 0.5 * Math.sign(u - 0.5) * Math.abs(2 * u - 1) ** 1.75; // nesten stille midt foran månen
  k.cam(0, 0, 1 + 0.06 * Math.sin(u * Math.PI)); gradient(k, [[0, '#0F1136'], [0.6, '#2A2F68'], [1, '#565C9C']], -300, 300); stars(k, 60, 260); lys(c, 10, -20, 460, '#FFF1D6', 0.35); moon(k, 10, -20, 188);
  ridge(k, 246, 26, 150, 500 + u * 60, '#3A4079'); for (let i = -6; i < 7; i++) tree1(c, i * 104 + 30 - u * 40, 292 + (i % 2) * 12, 0.8 + hash(i + 20) * 0.5, '#20275A', '#8E98CC');
  const X = mix(-690, 690, q), Y = 62 + 330 * (q - 0.5) ** 2 * 1.5, rot = mix(-0.34, 0.34, q);
  for (let i = 0; i < 9; i++) { const s = q - 0.09 - i * 0.045, x = mix(-690, 690, s) - 60, y = 62 + 330 * (s - 0.5) ** 2 * 1.5 - 40 + Math.sin(i * 2 + t * 3) * 9; faded(c, 0.95 - i * 0.1, () => (i % 2 ? heart(c, x, y, 9 - i * 0.5, i % 4 === 1 ? PK : RD, 3) : disc(c, x, y, 3.6, WH))); }
  sled(k, X, Y, rot, { wind: true, mood: 'salig', cap: 0.35 + Math.sin(t * 7) * 0.06, blush: 1, flag: ramp(u, 0.12, 0.34, ease.ut), lift: (i, fl) => 16 + fl * 14 + Math.sin(t * 5 + i * 1.3) * 6, pose: (i) => ({ mien: i === k.n - 1 ? 'gisp' : 'jubel', rot: -0.1 + Math.sin(t * 4 + i) * 0.09 }) }); snow(k, { n: 40, wind: -60 });
}

// ---------------------------------------------------------------- kanten, og hele dalen
const brow = (x) => 92 + (x > -60 ? (x + 60) ** 2 / 560 : 0);
function arrive(k) {
  const { t, c, n } = k, hero = n - 1, x0 = 150, wave = (x, d) => ramp(t, LIGHT + 0.6 + Math.abs(x - x0) / 460 + (1 - d) * 0.9, LIGHT + 0.95 + Math.abs(x - x0) / 460 + (1 - d) * 0.9), all = ramp(t, LIGHT + 0.7, LIGHT + 2.2), first = ramp(t, LIGHT, LIGHT + 0.3, ease.sprett);
  k.shake(RISE, 0.25, 5); k.cam(...key(t, [[CREST, [-60, 22, 1.14]], [LIGHT - 0.05, [20, 16, 1.12]], [LIGHT + 0.7, [50, 14, 1.12]], [RISE, [0, -10, 1]], [15.8, [14, -12, 1.03], ease.jevn]]));
  gradient(k, [[0, tone('#14163E', '#1C1850', all)], [0.55, tone('#2F3570', '#54377F', all)], [1, tone('#565C9C', '#F0936A', all)]], -300, 90); stars(k, 60, 10);
  for (const [at, x, y, R, f, kind] of [[10.8, 330, -130, 74, PK, 'peon'], [11.4, 60, -90, 60, YE, 'peon'], [12.7, 400, -150, 84, '#6FD6E8', 'krans'], [13.6, 220, -110, 80, '#FFC04A', 'pil'], [14.4, 380, -90, 70, PK, 'peon']]) fyr(k, x, y, R, t - at, { f, kind, life: 2.4 });
  dalen(k, { x: x0, y: 6, on: wave, all, fra: -30, ferdig: all >= 1 && wave(-460, 0) >= 1 && wave(760, 0) >= 1 }); for (const [x, z] of [[-40, 0.9], [-108, 1.2], [-186, 1], [-262, 1.3], [-344, 1.05], [-420, 1.35], [-500, 1.1], [-590, 1.3]]) tree1(c, x, 112, z, tone('#262C60', '#43305F', all), tone('#B9C4EA', '#C9A9CC', all)); // mørke trær bak dem, så de synes
  lysende(c, () => lys(c, x0, 110, 420, '#FF9A4A', 0.34 * all, 190));
  put(c, 300, 172, () => { line(c, 9, IN, 0, 0, 0, -108); line(c, 4, '#A9713F', 0, 0, 0, -108); line(c, 9, IN, 0, -104, 34, -112); line(c, 4, '#A9713F', 0, -104, 34, -112); lykt(c, 33, -80, 17, first, RD, 12); });
  lysende(c, () => lys(c, 333, 90, 170, '#FF9A4A', 0.5 * first * (1 - all * 0.6)));
  // bakken de står på
  const v = k.view; c.beginPath(); c.moveTo(v.l, v.b); for (let x = v.l; x < 330; x += 16) c.lineTo(x, brow(x)); c.lineTo(330, v.b + 60); c.closePath(); const g = c.createLinearGradient(-300, 0, 200, 90); g.addColorStop(0, tone('#DCE3F7', '#EBDDEE', all)); g.addColorStop(1, tone('#A8B3DD', '#FFD2A6', all)); c.fillStyle = g; c.fill(); ink(c, 5);
  const up = t >= RISE;
  if (!up) { // kjelken bremser på kanten. Alle lener seg framover, og blir sittende og se
    const slide = ramp(t, CREST, CREST + 0.5, ease.ut), stop = span(t, CREST + 0.4, CREST + 0.85, 0.15), pre = span(t, RISE - 0.2, RISE + 0.1, 0.1), { L } = seats(k), X = -118 - (L - 210) * 0.32 - (1 - slide) * 560;
    sled(k, X, 96, 0.05 * stop, { mood: t < LIGHT ? 'stum' : ['stum', 'fryd', ramp(t, LIGHT + 0.7, LIGHT + 1)], look: [0.9, 0.1 - 0.4 * all], squash: 1 - 0.1 * stop - 0.14 * pre, cap: 0.4 * stop, lift: (i, fl) => stop * (6 + fl * 8), pose: (i, fl) => ({ mien: t < LIGHT ? 'stirr' : t < LIGHT + 0.75 + (i % 3) * 0.1 ? 'gisp' : t < LIGHT + 1.3 ? 'gisp' : 'jubel', look: [0.9, -0.1 - 0.4 * all], rot: stop * (0.2 + fl * 0.1) - 0.03 }) });
    fokk(c, X + L / 2 + 40, 100, (t - CREST - 0.12) / 0.7, 70, '#F4F6FF', 1.5);
  } else {
    const xs = k.row(-300 + Math.min(k.size * 0.92 * (n - 1), 262) / 2, { gap: 0.92, max: 262 }), pop = ramp(t, RISE, RISE + 0.4, ease.sprett), run = (i) => ramp(t, DOWN + (hero - i) * 0.05, DOWN + 1.2 + (hero - i) * 0.05, ease.inn);
    const doorGo = ramp(t, DOWN + 0.6, DOWN + 2, ease.inn), dX = -392 + doorGo * 700, down = (x) => Math.atan(Math.max(0, (x + 60) / 280)); /* så bratt er bakken */ k.door(dX, brow(dX) + 8 - hop(t, RISE, RISE + 0.4) * 40, { size: 156, mood: t < 11 ? 'fryd' : t < 11.9 ? ['glad', 'rort', ramp(t, 11.05, 11.35)] : 'glad', look: t < NOW - 0.2 ? [0.9, -0.3] : [0.8, 0], legs: pop, squash: 1 + 0.12 * hop(t, RISE, RISE + 0.35) - 0.1 * span(t, RISE + 0.36, RISE + 0.6, 0.08) + 0.03 * Math.sin(t * 6.3) * ramp(t, NOW, NOW + 0.2), talk: t > NOW + 0.1 && t < NOW + 1.5, cap: hop(t, RISE, RISE + 0.45) * 0.8, gait: doorGo > 0 ? 'lop' : 'sta', tilt: down(dX) * 0.7, blush: 0.4 });
    fokk(c, -200, 108, (t - RISE + 0.02) / 0.6, 110, '#F4F6FF', 2);
    for (const i of [...xs.keys()].sort((a, b) => a % 2 - b % 2)) { // annenhver litt foran, så alle ansiktene synes
      const go = run(i), X = xs[i] + go * 420, beat = Math.max(0, Math.sin(t * 6.3 + i * 1.2)) * ramp(t, NOW, NOW + 0.3) * (go > 0 ? 0 : 1), fall = 1 - pop, watch = t > 10.9 && t < NOW - 0.05, near = ramp(t, 10.85 + (hero - i) * 0.03, 11.15) * (1 - ramp(t, 11.85, 12.1));
      const Y = brow(X) + 14 + (i % 2) * (n > 6 ? 24 : 9) - hop(t, RISE, RISE + 0.36 + (i % 3) * 0.05) * 60 - beat * 15 - (go > 0 ? Math.abs(Math.sin(t * 15 + i)) * 9 : 0);
      k.snack(i, X, Y, { face: 1, moving: go > 0, air: fall > 0.3, mien: watch ? (t < 11.77 ? 'gisp' : 'lei') : 'jubel', look: watch && i !== hero ? [0.9, -0.7] : i === hero && watch ? [0.1, -1] : [0.6, -0.2], rot: near * 0.08 + (go > 0 ? 0.1 + down(X) * 0.9 : 0), squash: i === hero ? 1 + 0.07 * near : 1 });
      if (go > 0.12) spray(c, X - 14, Y + 8, (t * 2.6 + i * 0.37) % 1, 34); // snøspruten etter dem
      if (i === hero) { const lit = 0.75 * ramp(t, 11.05, 11.3) * (1 - ramp(t, 11.65, 11.9)), high = k.size * (1.38 + 0.14 * near), a = go > 0 ? 0.1 + down(X) * 0.9 : 0, S1 = [X + 4 + Math.sin(a) * high, Y - Math.cos(a) * high]; lysende(c, () => lys(c, ...S1, 150, '#FFC24A', 0.6 * lit)); star(c, ...S1, 23, t, { lit, calm: k.calm, rot: 0.1 + 0.1 * Math.sin(t * 30) * lit * (k.calm ? 0 : 0.4) }); }
    }
  }
  title(c, 168, -146, [['Nattmarkedet', RD]], t, { from: RISE + 0.1, size: 84, w: 500 }); snow(k, { n: 50 });
}
