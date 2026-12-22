// Film 5: stjerna tennes, og alle kommer hjem.
//
//   bakken     stjerna sitter på en rakett. Alle gjemmer seg bak døra. Døra har ingen å gjemme seg bak. Lunta slukner. Så smeller det.
//   opp        følger raketten forbi månen. «Poff.» Stjerna henger der, like mørk
//   ansiktene  alle ser opp og håper. Lyset treffer ansiktene før vi ser hvor det kommer fra
//   himmelen   hele himmelen åpner seg
//   hjem       alle går gjennom døra en gang til, og denne gangen takker hver eneste en
//   treet      den siste når ikke opp. Døra har lange bein når det trengs
//   god jul    treet tennes nedenfra. Det siste bildet er det familien tar vare på
import { IN, RD, YE, PK, CR, TE, TAU, ease, ramp, span, key, hop, squash, star, snow, puff, title, box, poly, line, disc, faded, hearts, hash, clamp, put, mix, bang, ink, tone, TOPP } from './kit.js';
import { stua, STUA as S } from './steder.js';
import { lue } from './hus.js';
import { gryta } from './forklaringen.js';
import { dalen, himmel, maaneMedFjes, fyr, lys, lysende, rundt, takkboble, snor, fokk } from './kveld.js';

const OUT = 2.25, GO = 3.1, POFF = 4.75, FACES = 5.6, GLOW = 6.65, SKY = 7.15, FALL = 10.75, HOME = 11.5, TREE = 15.9, HELP = 17.35, LIFT = 18.5, CLICK = 19.15, END = 19.4, PEEK = 22.1, G = 150;
const RX = 215, STAR = G - 118; // raketten, og stjerna oppå den
const gap = (n) => Math.min(0.55, 2.1 / n);

export default {
  id: 'stjerna', name: 'Stjerna', seconds: 24.6, raw: true, clean: END + 0.8, // clean: herfra er knappene borte, så det siste bildet er helt rent
  lines: [
    { from: 0.5, to: 3.1, by: 'dora', text: 'Hold for ørene!' },
    { from: 7.7, to: 10.4, by: 'alle', text: 'Stjerna lyser!' },
    { from: 12.4, to: 15.2, by: 'forste', text: 'Takk, døra!' },
  ],
  sounds: [
    [0.4, 'svusj', { d: 1.8, hoy: 3 }], [OUT, 'poff'], [2.7, 'plopp', { hoy: 1.8 }], [GO, 'dunk'], [GO, 'hvin', { d: 1.5 }], [POFF, 'poff'],
    [GLOW, 'glitter'], [SKY, 'varm'], ...[0.3, 0.8, 1.4, 1.9, 2.5, 3.1].map((q, i) => [SKY + q, 'smell', { g: 0.65 - i * 0.04, alle: true }]), [SKY + 0.1, 'glitter'],
    [FALL, 'svusj', { d: 0.7, hoy: 1.6 }],
    ...[0, 1, 2, 3, 4].map((i) => [12.2 + i * 0.5, 'plopp', { hoy: 0.9 + i * 0.12 }]),
    [16.9, 'gulp', { hoy: 1.6 }], ...[17.4, 17.6, 17.8].map((q) => [q, 'tass']), [18.15, 'plopp', { hoy: 1.4 }], [LIFT, 'knirk'], [CLICK, 'glitter'], [CLICK + 0.05, 'plopp', { hoy: 2 }], [PEEK, 'plopp', { hoy: 0.7 }],
  ],
  draw(k) {
    const { t } = k;
    if (t < FACES) rocket(k); else if (t < SKY) faces(k); else if (t < HOME) sky(k); else if (t < TREE) thanks(k); else tree(k);
    // overgangene: mykt inn, og stjerna som fyller hele bildet på vei hjem
    k.screen((c, w, h) => {
      const dark = Math.max(1 - ramp(t, 0, 0.5, ease.jevn), 0.9 * span(t, FACES - 0.1, FACES + 0.12, 0.1), ramp(t, 24.2, 24.6, ease.jevn)), gold = ramp(t, HOME - 0.32, HOME - 0.02, ease.jevn) * (1 - ramp(t, HOME + 0.02, HOME + 0.55, ease.jevn));
      for (const [a, f] of [[dark, IN], [gold, '#FFE9A8']]) faded(c, a, () => { c.fillStyle = f; c.fillRect(-5, -5, w + 10, h + 10); });
    });
  },
};

// ---------------------------------------------------------------- bakketoppen
function hill(k, warm = 0) {
  const { c, view: v } = k; c.beginPath(); c.moveTo(v.l, v.b); c.lineTo(v.l, G + 18); c.quadraticCurveTo(-120, G - 14, 60, G + 2); c.quadraticCurveTo(300, G + 14, v.r, G + 4); c.lineTo(v.r, v.b); c.closePath();
  const g = c.createLinearGradient(0, G - 10, 0, G + 130); g.addColorStop(0, tone('#D5DBF2', '#FFF0D2', warm)); g.addColorStop(1, tone('#8F99CC', '#E9A88E', warm)); c.fillStyle = g; c.fill(); ink(c, 5);
}
function rocketBody(c, x, y, rot, t, fire) { // (x, y) er der stjerna sitter
  put(c, x, y, () => {
    if (fire > 0) for (const [w, h, f] of [[17, 62, '#FF8A3C'], [11, 44, YE], [5.5, 26, '#FFF6D0']]) { const q = h * fire * (0.85 + 0.15 * Math.sin(t * 40 + w)); c.beginPath(); c.moveTo(-w, 88); c.quadraticCurveTo(-w, 88 + q * 0.6, 0, 88 + q); c.quadraticCurveTo(w, 88 + q * 0.6, w, 88); c.closePath(); c.fillStyle = f; c.fill(); }
    for (const d of [-1, 1]) poly(c, YE, 4.5, d * 14, 58, d * 31, 92, d * 13, 84);
    box(c, -16, 14, 32, 74, 7, CR, 5); c.save(); c.beginPath(); c.roundRect(-13.5, 16.5, 27, 69, 5); c.clip(); for (let i = 0; i < 4; i++) poly(c, RD, 0, -16, 28 + i * 22, 16, 14 + i * 22, 16, 25 + i * 22, -16, 39 + i * 22); c.restore();
    box(c, -19, 10, 38, 10, 4, TE, 4);
  }, rot);
}
function rocket(k) {
  const { t, c, n } = k, up = ramp(t, GO, POFF - 0.1, (q) => q * q * (3 - 2 * q) * q + q * q * q * (1 - q) * 0), Y = STAR - up * 900, look = t < GO;
  const cam = key(t, [[0, [40, 0, 1.06]], [OUT, [60, 4, 1.12]], [GO, [60, 4, 1.12]], [GO + 0.5, [70, -90, 1]], [POFF, [120, STAR - 840, 1.02], ease.innut], [FACES, [150, STAR - 880, 1.22]]]);
  k.shake(GO, 0.6, 9); k.cam(...cam); himmel(k, 0, G); maaneMedFjes(k, -60, -460, 62, ramp(t, 3.75, 3.95)); 
  const near = k.view.b > -40;
  if (near) { dalen(k, { x: -190, y: 26, near: false, on: () => 0.92 }); hill(k); }
  // røyksøyla etter raketten
  if (t > GO) for (let i = 0; i < 16; i++) { const s = GO + 0.02 + i * 0.1, q = STAR + 118 - ramp(s, GO, POFF - 0.1, (z) => z * z * (3 - 2 * z) * z) * 900, age = t - s; if (age > 0 && s < POFF) faded(c, clamp(1.5 - age) * 0.75, () => disc(c, RX + Math.sin(i * 2.3) * 7, q, 9 + age * 20, i % 3 ? '#C9CDE8' : '#FFE2B0')); }
  if (t > GO && near) fokk(c, RX, G + 14, (t - GO - 0.02) / 1.1, 96, '#F3EDFA', 1.8);
  if (near) { c.beginPath(); c.moveTo(RX - 74, G + 16); c.quadraticCurveTo(RX - 46, G - 26, RX, G - 27); c.quadraticCurveTo(RX + 46, G - 26, RX + 74, G + 16); c.closePath(); c.fillStyle = '#D5DBF2'; c.fill(); c.beginPath(); c.moveTo(RX - 72, G + 11); c.quadraticCurveTo(RX - 46, G - 26, RX, G - 27); c.quadraticCurveTo(RX + 46, G - 26, RX + 72, G + 12); ink(c, 5); }
  // lunta: gnisten går langs den, og slukner like før
  const fuse = (q) => { const a = 1 - q; return [RX + 6 + a * 128, G + 6 - Math.sin(a * 9) * 11 * a - (1 - a) * 28]; }, burn = ramp(t, 0.25, OUT, ease.jevn) * 0.93;
  if (t < GO) {
    c.beginPath(); for (let i = 0; i <= 14; i++) { const [x, y] = fuse(mix(burn, 1, i / 14)); c[i ? 'lineTo' : 'moveTo'](x, y); } ink(c, 7); ink(c, 3, '#B98A5A');
    const [x, y] = fuse(burn); if (t < OUT) { lys(c, x, y, 46, '#FFC24A', 0.95); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + t * 9, l = 10 + 7 * Math.abs(Math.sin(t * 13 + i * 2)); line(c, 3, '#FFE9A0', x + Math.cos(a) * 5, y + Math.sin(a) * 5, x + Math.cos(a) * l, y + Math.sin(a) * l); } disc(c, x, y, 5.5, '#FFF6D0'); }
    else for (let i = 0; i < 3; i++) { const q = clamp((t - OUT - i * 0.14) / 0.75); if (q > 0 && q < 1) faded(c, 1 - q, () => disc(c, x + Math.sin(q * 6 + i) * 6, y - q * 44, 4 + q * 9, '#C9CDE8', 3)); }
  }
  const pre = span(t, GO - 0.2, GO + 0.04, 0.08), drop = clamp((t - POFF) / 0.85), hang = t > POFF ? Math.sin((t - POFF) * 2.6) * 6 + ramp(t, POFF, FACES, ease.inn) * 16 : 0;
  if (t < POFF) rocketBody(c, RX + (t > 2.75 && t < GO ? Math.sin(t * 60) * (k.calm ? 0 : 1.6) : 0), Y + pre * 7, 0, t, t > GO ? 1.25 : 0); else if (drop < 1) faded(c, 1 - drop ** 3, () => rocketBody(c, RX - drop * 46, Y + 6 + drop * drop * 330, -drop * 2.6, t, 0));
  puff(c, RX, Y + 40, (t - POFF) / 0.8, 40, '#D8DCF0');
  star(c, RX, Y - 8 + pre * 7 + hang, 27, t, { lit: 0, rot: t > POFF ? Math.sin((t - POFF) * 2.2) * 0.16 : 0, calm: k.calm });
  if (t > GO + 0.25 && t < POFF - 0.1) for (let i = 0; i < 7; i++) { const u = (t * 2.6 + hash(i)) % 1, x = RX + (hash(i + 4) - 0.5) * 560, y = k.view.t + u * k.view.h; faded(c, 0.5 * (1 - Math.abs(u * 2 - 1)), () => line(c, 3.4, '#fff', x, y, x, y + 70)); }
  if (!near) return;
  // døra, som ikke har noen å gjemme seg bak, og alle de andre, som har døra
  const DX = 74, open = ramp(t, 2.5, 2.7), blown = span(t, GO + 0.02, GO + 1.4, 0.3), cap = t < 2.5 ? -1.02 * ramp(t, 1.05, 1.3, ease.sprett) : t < GO ? -1.02 + open * 0.92 : hop(t, GO, GO + 0.9) * 1.7;
  const tight = Math.min(k.size * 0.72, 300 / Math.max(1, n - 1)), xs = k.row(DX - 72 - k.size * 0.46 - tight * (n - 1) / 2, { max: 300, gap: 0.72 }); // den siste står inntil døra, aldri bak den
  for (let i = 0; i < n; i++) { // tettest inntil døra først i rekka bakfra, så ansiktene synes
    const peek = i === n - 1 ? 0 : span(t, 2.55 + (i % 3) * 0.08, GO, 0.12), shiver = look && !k.calm ? Math.sin(t * 34 + i * 2) * 1.1 : 0;
    k.snack(i, xs[i] + shiver - blown * 26, G + 20 + (i % 2) * 10 - hop(t, GO + 0.03 + (n - 1 - i) * 0.03, GO + 0.5 + (n - 1 - i) * 0.03) * 30, { mien: t < OUT + 0.25 ? 'knip' : look ? (i % 2 ? 'stirr' : 'glad') : 'gisp', look: look ? (t > OUT + 0.25 ? [0.9, -0.1] : undefined) : [0.5, -1], face: look ? 1 : 0, squash: look ? 0.84 + 0.12 * peek : 1, rot: blown * -0.16 + peek * 0.1, air: hop(t, GO + 0.03, GO + 0.5) > 0.2 });
  }
  k.door(DX, G + 12, { size: 158, mood: t < 2.6 ? 'redd' : t < GO ? 'stum' : 'redd', look: t < 0.9 ? [0.9, 0.3] : t < 2.5 ? [-0.8, 0.4] : t < GO ? [0.9, 0.2] : [0.6, -1], legs: 1, talk: t > 0.55 && t < 1.9, cap, squash: (look ? 0.93 + open * 0.07 : 1 + blown * 0.05) - 0.05 * pre, tilt: -blown * 0.13 + (look && t > 2.55 ? 0.05 : -0.03) });
  snow(k, { n: 36 });
}

// ---------------------------------------------------------------- ansiktene
function faces(k) {
  const { t, c, n } = k, on = ramp(t, GLOW, SKY + 0.1, ease.innut), z = (n <= 2 ? 1.75 : n <= 6 ? 1.35 : 1.18) + (t - FACES) * 0.05; k.cam(0, n <= 2 ? 78 : 54, z); himmel(k, on * 0.5, G); hill(k, on * 0.8);
  lysende(c, () => lys(c, 0, k.view.t - 30, 620, '#FFB84A', 0.75 * on));
  const two = n > 6, front = two ? Math.ceil(n * 0.55) : n, xs = [...k.row(0, { count: front, gap: 1.02, max: 620 }), ...(two ? k.row(0, { count: n - front, gap: 1.02, max: 620 }) : [])], sad = ramp(t, 6.05, 6.4) * (1 - ramp(t, GLOW, GLOW + 0.12));
  k.door(n <= 2 ? -98 : 0, G - 4 - (two ? 30 : 0), { size: n <= 2 ? 150 : 190, mood: sad > 0.5 ? 'lei' : on > 0.2 ? 'rort' : 'stum', look: [0.15, -1 + sad * 0.35], squash: 1 - sad * 0.04 + 0.05 * on, cap: hop(t, GLOW + 0.15, GLOW + 0.5) * 0.4, tear: 0 });
  for (const back of [true, false]) for (let i = 0; i < n; i++) {
    if ((i >= front) !== back) continue; const late = i === n - 1 ? 0.12 : 0, x = n === 1 ? 52 : n === 2 ? xs[i] + 40 : xs[i];
    k.snack(i, x, (back ? G - 14 : G + 26 + (i % 2) * 8) + sad * 5, { mien: t < 6.05 + late ? 'glad' : t < GLOW + late ? 'lei' : on < 0.55 ? 'gisp' : 'jubel', look: [0.1, -1 + sad * 0.5], squash: 1 - sad * 0.08 + on * 0.05, rot: sad * (i % 2 ? 0.05 : -0.05) });
  }
  // lyset som kommer ovenfra og treffer dem før noen skjønner hva det er
  const v = k.view; faded(c, 0.34 * (1 - on), () => { c.fillStyle = '#12143C'; c.fillRect(v.l, v.t, v.w, v.h); });
  if (on > 0) lysende(c, () => { const g = c.createLinearGradient(0, v.t, 0, v.b); g.addColorStop(0, 'rgba(255,190,80,.6)'); g.addColorStop(0.6, 'rgba(255,170,70,.2)'); g.addColorStop(1, 'rgba(255,160,70,0)'); faded(c, on, () => { c.fillStyle = g; c.fillRect(v.l, v.t, v.w, v.h); }); });
  snow(k, { n: 26 });
}

// ---------------------------------------------------------------- hele himmelen
// Når, hvor, hvor stor, hva og i hvilken farge. Stjerna er i (30, -150)
const SHOW = [
  [0.35, 30, -150, 250, 'krans', YE, '#FFF6D0'], [0.8, -290, -110, 170, 'peon', PK, '#FFE3EA'], [1.05, 330, -70, 165, 'peon', '#6FD6E8', '#E8FBFF'], [1.45, -140, -20, 120, 'hjerte', '#FF6A6A', '#FFD9D0'],
  [1.7, 190, -190, 175, 'pil', '#FFC04A', '#FFF3C4'], [2.0, -390, -210, 150, 'snofnugg', '#A9DCFF', WHITE()], [2.25, 400, -200, 140, 'stjerne', YE, '#FFF6D0'], [2.45, -220, -190, 210, 'pil', '#FFC04A', '#FFF3C4'], [2.7, 130, -40, 130, 'peon', '#FF8A5C', '#FFE9C9'], [2.95, -60, -230, 190, 'peon', '#B9A2FF', '#F1EAFF'], [3.1, 300, -130, 180, 'krans', PK, '#FFE3EA'],
];
function WHITE() { return '#FFFFFF'; }
function sky(k) {
  const { t, c, n } = k, u = t - SKY, born = ramp(u, 0, 0.75, ease.ut), fall = ramp(t, FALL, HOME, ease.inn), lit = ramp(u, 0, 1.1);
  k.cam(0, key(u, [[0, -46], [3.4, -22]]), key(u, [[0, 1.06], [3.6, 0.96, ease.ut]])); himmel(k, lit, G);
  // stråler over hele himmelen, sakte rundt
  const sx = 30 + fall * -60, sy = -150 + (1 - born) * -14 + fall * 150;
  lysende(c, () => { put(c, sx, sy, () => { c.beginPath(); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, w = 0.09 + 0.05 * hash(i); c.moveTo(0, 0); c.lineTo(Math.cos(a - w) * 900, Math.sin(a - w) * 900); c.lineTo(Math.cos(a + w) * 900, Math.sin(a + w) * 900); c.closePath(); } faded(c, 0.085 * lit, () => { c.fillStyle = '#FFD27A'; c.fill(); }); }, k.calm ? 0.1 : 0.1 + u * 0.05); lys(c, sx, sy, 430, '#FFB84A', 0.55 * lit); });
  for (const [at, x, y, R, kind, f, g] of SHOW) fyr(k, x, y, R, u - at, { f, g, kind, life: kind === 'pil' ? 3 : 2.3 });
  dalen(k, { x: -190, y: 26, near: false, on: () => 1 }); hill(k, lit * 0.85);
  // fargen fra hver rakett ligger et øyeblikk på snøen
  lysende(c, () => { for (const [at, x, R, f] of SHOW) { const q = u - at; if (q > 0 && q < 1.8) lys(c, x, G + 50, R * 1.5, f, 0.34 * ramp(q, 0, 0.2) * (1 - ramp(q, 0.3, 1.8)), 60); } });
  const wide = Math.min(k.size * 1.04 * (n - 1), 500), DX = -wide / 2 - (n === 1 ? 118 : 70), xs = k.row(DX + 118 + wide / 2 + (n === 1 ? 92 : n < 3 ? 40 : 0), { gap: 1.04, max: 500 }), beat = (i) => Math.max(0, Math.sin(t * 6.4 + i * 1.1)) * ramp(u, 0.5, 0.9);
  k.door(DX, G + 16, { size: 158, mood: ['rort', 'salig', ramp(u, 1.6, 2)], look: [0.15, -1], legs: 1, squash: 1 + Math.sin(t * 6.4) * 0.03, cap: hop(u, 0.3, 0.8) * 0.8 });
  for (let i = 0; i < n; i++) { const j = beat(i); k.snack(i, xs[i], G + 30 + (i % 2) * 8 - j * 24, { mien: 'jubel', look: [clamp((30 - xs[i]) / 200, -0.7, 0.7), -1], face: 0, air: j > 0.3, squash: 1 + (j - 0.4) * 0.1, rot: (i % 2 ? 1 : -1) * j * 0.08 }); }
  // stjerna: først en liten glo, så større enn noen gang. Til slutt kommer den rett mot oss
  star(c, sx, sy, 25 + born * 21 + hop(u, 0.1, 0.7) * 10 + fall * 620, t, { lit: Math.min(2, 0.4 + born * 1.6), rot: Math.sin(t * 1.4) * 0.09 + fall * 0.8, calm: k.calm });
  snow(k, { n: 40 });
}

// ---------------------------------------------------------------- hjemme: alle går gjennom døra, og alle takker
const inn = (i, n) => 12 + i * gap(n) + (i ? 0.45 : 0); // den første får døra for seg selv et øyeblikk
function thanks(k) {
  const { t, c, n } = k, g = gap(n); k.cam(...key(t, [[HOME, [-6, 6, 1.14]], [13.6, [-34, 14, 1.2]], [15.5, [-24, 10, 1.2]], [TREE, [60, -8, 1.08]]])); stua(k, { lys: 0, lights: 0 });
  const open = ramp(t, HOME + 0.2, HOME + 0.55, ease.sprett) * (1 - ramp(t, 15.55, 15.75, ease.inn)), Dy = S.vegg + 1; let sum = 0, jolt = 0, pass = 0;
  for (let i = 0; i < n; i++) { const a = inn(i, n) + 0.62; sum += ramp(t, a, a + 0.25) / n; jolt = Math.max(jolt, span(t, a, a + 0.3, 0.12)); pass = Math.max(pass, span(t, inn(i, n) - 0.12, inn(i, n) + 0.5, 0.14)); }
  const ajar = open * (0.26 + 0.34 * Math.max(pass, span(t, 14.35, 15, 0.15)));
  lysende(c, () => lys(c, S.dor, S.vegg - 70, 260, '#FFB45E', 0.4 * sum));
  k.door(S.dor, Dy, { size: S.dorH, legs: 0, mood: t > 15.5 ? 'salig' : ['stum', 'rort', sum * 2], open: ajar, inni: 'natt', look: [-0.9, 0.7], blush: sum, squash: 1 + 0.05 * sum + 0.05 * jolt + 0.05 * hop(t, 15.6, 15.95), cap: jolt * 0.22 + hop(t, 15.6, 15.95) * 0.5 });
  const slot = Array.from({ length: n }, (_, i) => S.dor - 104 - (n - 1 - i) * Math.min(k.size * 0.86, 300 / Math.max(1, n - 1))), bowAt = t > 15.1 ? span(t, 15.15, 15.55, 0.15) : 0;
  for (let i = 0; i < n; i++) {
    const a = inn(i, n), out = ramp(t, a, a + 0.3, ease.jevn), walk = ramp(t, a + 0.9, a + 1.25); if (t < a) continue; // ut av døra, snu seg, takke, og så til plassen
    const stop = S.dor - (i ? 84 : n === 1 ? 184 : 158), x0 = S.dor + 100 - 70 * ramp(t, a, a + 0.24, ease.ut) + (stop - S.dor - 30) * ramp(t, a + 0.22, a + 0.6), home = ramp(t, 15.3, 15.88), x = x0 + (n === 1 ? 100 * home : (slot[i] - stop) * (i === n - 1 ? walk * 0.6 : walk)), y = S.vegg - 2 + (S.gulv + 16 - S.vegg) * ramp(t, a + 0.22, a + 0.55, ease.inn), bow = span(t, a + 0.6, a + 0.92, 0.12);
    const paint = () => k.snack(i, x, y + (i % 2) * 8 * walk - hop(t, a + 0.2, a + 0.55) * 26, { size: k.size * (0.72 + 0.28 * ramp(t, a + 0.15, a + 0.5)), face: t < a + 0.55 ? -1 : walk > 0 && walk < 1 ? -1 : 1, moving: n === 1 ? home > 0 && home < 1 : walk > 0 && walk < 1, mien: bow > 0.4 ? 'jubel' : 'glad', look: walk >= 1 ? [0.9, -0.3] : undefined, rot: 0.3 * bow + 0.12 * bowAt * walk, squash: 1 - 0.1 * bow });
    if (out < 1) { c.save(); c.beginPath(); c.roundRect(S.dor - 64 + 128 * (1 - 0.76 * ajar), S.vegg - S.dorH * 0.95, 128 * 0.76 * ajar + 2, S.dorH * 0.95 + 14, [0, 60, 0, 0]); c.clip(); paint(); c.restore(); } else paint();
    if (i > 0 || n === 1) takkboble(c, stop - 8, S.gulv + 6 - k.size * 1.12 - ramp(t, a + 0.6, a + 1.3) * 22, ramp(t, a + 0.6, a + 0.78, ease.sprett) * (1 - ramp(t, a + 1.05, a + 1.25)), 0.9);
  }
  hearts(c, S.dor, S.vegg - 200, t, inn(0, n) + 0.8, 9, 12);
  // stjerna kommer sist, stopper den også, og bukker
  const s = ramp(t, 14.45, 15.05), sb = span(t, 15.15, 15.55, 0.15), sx = S.dor + 14 - s * 92, sy = S.vegg - 84 - s * 32 + sb * 16 + Math.sin(t * 3) * 3; if (t > 14.45) { lysende(c, () => lys(c, sx, sy, 230, '#FFC24A', 0.4 * s)); star(c, sx, sy, 15 + s * 11, t, { lit: 1.1, rot: sb * 0.7 + Math.sin(t * 2) * 0.06, calm: k.calm }); }
}

// ---------------------------------------------------------------- treet, og det siste bildet
function tree(k) {
  const { t, c, n } = k, on = ramp(t, END + 0.1, END + 1.7), topp = S.gulv + 14 + TOPP(S.treH) - 8, floor = S.gulv + 22, hero = n - 1, DS = 138;
  k.cam(...key(t, [[TREE, [60, -8, 1.08]], [TREE + 0.6, [186, -34, 1.2]], [CLICK + 0.1, [190, -40, 1.2]], [END + 1.5, [44, -14, 0.95]], [24.6, [44, -14, 0.965], ease.jevn]]));
  const away = t > HELP - 0.1; stua(k, { lys: on, lights: on, hull: away }); window_(k, on);
  // døra går bort til treet, tar den siste på lua, og blir lang i beina
  const px = 214, DX = S.tre - 104, go = ramp(t, HELP + 0.12, 18.0), back = ramp(t, END + 0.45, END + 1.25), stretch = ramp(t, LIFT, CLICK, ease.strikk) * (1 - ramp(t, END + 0.15, END + 0.5)), duck = span(t, LIFT - 0.28, LIFT + 0.05, 0.12);
  const dx = S.dor + (go - back) * (DX - S.dor), dy = S.vegg + ramp(t, HELP, HELP + 0.4) * (floor - 12 - S.vegg), size = S.dorH + (DS - S.dorH) * ramp(t, HELP, HELP + 0.6) + ((n < 4 ? 148 : 162) - DS) * back, u = size / 80;
  const heroSize = k.size * (n < 4 ? 0.85 : 0.9), capY = (legs) => dy - (80 * (1 - duck * 0.12) + 12 * legs + 11) * u, need = (topp + heroSize * 1.32 - (dy - 91 * u)) / u / -12, lean = 0.2 * stretch * span(t, LIFT + 0.2, END + 0.3, 0.25), legs = away ? ramp(t, HELP, HELP + 0.25, ease.sprett) + Math.max(0, need - 1) * stretch : 0;
  const pile = pyramid(k, px + 6, floor), split = (i) => ramp(t, 17.72 + (i % 3) * 0.05, 18.14 + (i % 3) * 0.05), room = k.row(DX - 78 - Math.min(k.size * 0.8 * (n - 2), 330) / 2, { count: Math.max(1, n - 1), gap: 0.8, max: 330 }), jumpOn = ramp(t, 18.02, 18.36), stand = [dx - 2 + Math.sin(lean) * 100 * u, capY(legs) + (1 - Math.cos(lean)) * 90 * u];
  const back2 = rundt(k, S.dor, { inn: 104, ut: n > 7 ? 330 : 300, gap: 0.94, count: Math.max(1, n - 1) }), joy = ramp(t, CLICK, CLICK + 0.2);
  const everyone = (front) => { for (let i = 0; i < n; i++) {
    if (i === hero || (i % 2 === 0) !== front) continue; const [bx, by] = pile[i], a = TREE + 0.1 + i * 0.05, up = ramp(t, a, a + 0.6), from = [S.dor - 104 - (n - 1 - i) * Math.min(k.size * 0.86, 300 / Math.max(1, n - 1)), S.gulv + 16 + (i % 2) * 8], off = ramp(t, END + 0.35 + i * 0.03, END + 1 + i * 0.03);
    const strain = span(t, 16.75, HELP, 0.15), s = split(i), x = mix(mix(mix(from[0], bx, up), room[i], s), back2[i], off), y = mix(mix(mix(from[1], by, up), floor + (i % 2) * 10, s), floor + (i % 2) * 12, off) - hop(t, 17.72 + (i % 3) * 0.05, 18.14 + (i % 3) * 0.05) * 30 - hop(t, a, a + 0.6) * 46 - hop(t, END + 0.35 + i * 0.03, END + 0.9 + i * 0.03) * 34 - joy * Math.max(0, Math.sin(t * 6.2 + i * 1.3)) * 13;
    k.snack(i, x + strain * Math.sin(t * 9 + i) * 1.6 * (floor - by) / 50, y, { mien: joy > 0.5 ? 'jubel' : strain > 0.4 && by >= floor - 2 ? 'knip' : up > 0.8 ? 'stirr' : 'glad', face: up < 1 ? 1 : 0, moving: up > 0 && up < 1 && by >= floor - 2, look: joy > 0.5 && off > 0.9 ? undefined : up > 0.8 ? [t > HELP && t < 17.9 ? -0.9 : 0.6, t > HELP && t < 17.9 ? -0.2 : -1] : undefined, squash: 1 - 0.08 * strain });
  } };
  const doorNow = () => { k.door(dx, dy, { size, legs, open: 0, mood: t < HELP + 0.15 ? 'stum' : t < LIFT ? 'glad' : t < CLICK ? 'stum' : 'salig', look: t < HELP ? [0.9, -0.5] : t < LIFT ? [0.7, -0.4] : [0.6, -1], tilt: lean, gait: (go > 0 && go < 1) || (back > 0 && back < 1) ? 'tass' : 'sta', way: back > 0 ? -1 : 1, squash: 1 - 0.12 * duck + 0.04 * Math.sin(t * 6.2) * joy, blush: 1, ph: t * 11 }); };
  everyone(false); doorNow(); everyone(true);
  // den siste: strekker seg fra toppen av haugen, hopper over på døra, og setter stjerna på plass
  { const [bx, by] = pile[hero], a = TREE + 0.1 + hero * 0.05, up = ramp(t, a, a + 0.6), try1 = Math.max(hop(t, 16.75, 17.02), hop(t, 17.05, 17.32)), from = [n === 1 ? S.dor - 84 : S.dor - 92, S.gulv + 16];
    const x = mix(mix(from[0], bx, up), stand[0], jumpOn), y = mix(mix(from[1], by, up), stand[1], jumpOn) - hop(t, a, a + 0.6) * 50 - hop(t, 18.02, 18.36) * 46 - try1 * 26, tipp = span(t, 18.95, CLICK + 0.2, 0.1);
    k.snack(hero, x, y, { size: heroSize, mien: joy > 0.5 ? 'jubel' : t < 16.7 ? 'glad' : t < HELP + 0.2 ? 'knip' : t < 18.4 ? 'glad' : 'gisp', face: 1, air: try1 > 0.15 || (jumpOn > 0 && jumpOn < 1), look: t > 18.4 && t < CLICK ? [0.6, -1] : undefined, rot: 0.2 * tipp + lean + 0.1 * try1, squash: squash(t, 16.75, 17.02) + squash(t, 17.05, 17.32) - 1 + 0.06 * tipp });
    // stjerna over hodet på den siste, og så på toppen av treet
    const set = ramp(t, CLICK - 0.12, CLICK + 0.12, ease.ut), sy = S.vegg - 116 + Math.sin(t * 3) * 3, grab = ramp(t, a, a + 0.5), hx = mix(S.dor - 78, x + 5, grab), hy = mix(sy, y - heroSize * 1.42, grab), X = mix(hx, S.tre, set), Y = mix(hy, topp, set) - hop(t, CLICK - 0.12, CLICK + 0.12) * 20;
    lysende(c, () => lys(c, X, Y, 200 + 260 * on, '#FFC24A', 0.36 + 0.24 * on)); star(c, X, Y, 26 + 9 * ramp(t, CLICK, CLICK + 0.5, ease.strikk), t, { lit: 1.1 + 0.9 * joy, calm: k.calm }); bang(c, S.tre, topp, 30, (t - CLICK) / 0.5); }
  if (away) fokk(c, S.dor, S.vegg + 8, (t - HELP) / 0.6, 70);
  { const q = ramp(t, END + 0.5, END + 1.3, ease.sprett), v = k.view; if (q > 0) { snor(c, v.l - 10, -310 + q * 14, 44, -318 + q * 14, 24, 7, 12, () => on, t); snor(c, 44, -318 + q * 14, v.r + 10, -310 + q * 14, 24, 7, 12, () => on, t); } } // lyktene fra markedet ble med hjem
  title(c, 44, n < 4 ? -218 : -208, [['God', RD], ['jul!', YE]], t, { from: END + 0.85, size: 96, w: 600 });
}
// En haug av snacks: én øverst, to under den, så tre, så fire. Den siste (n - 1) er alltid på toppen.
function pyramid(k, x, floor) {
  const { n } = k, at = [], w = k.size * 0.8, h = k.size * 0.74, rows = n < 3 ? Array(n).fill(1) : n < 4 ? [1, 2] : n < 5 ? [1, 1, 2] : n < 6 ? [1, 2, 2] : n < 8 ? [1, 2, n - 3] : [1, 2, 3, n - 6].filter(Boolean); let i = n - 1;
  rows.forEach((m, r) => { for (let j = m - 1; j >= 0; j--) at[i--] = [x + (j - (m - 1) / 2) * w - (m > 3 ? 14 : 0), floor - (rows.length - 1 - r) * h]; }); return at;
}
function window_(k, on) { // langt der ute går det fortsatt noen raketter
  const { t, c } = k, wx = -222, wy = -196, u = t - END - 1; if (u < 0) return;
  c.save(); c.beginPath(); c.roundRect(wx - 118, wy, 236, 168, 6); c.clip(); for (const [at, x, y, R, f, kind] of [[0.3, -62, 48, 40, PK, 'peon'], [1.4, 34, 66, 44, YE, 'pil'], [2.5, -40, 60, 42, '#6FD6E8', 'peon'], [3.4, 50, 46, 36, '#FF8A5C', 'krans']]) fyr(k, wx + x, wy + y, R, u - at, { f, kind, life: 2 });
  const q = ramp(t, PEEK, PEEK + 0.45, ease.sprett); if (q > 0.01) put(c, wx - 58, wy + 172 + (1 - q) * 130, () => { gryta(c, 0, 0, 1, t, 1); lue(c, 6, -118, 92); }, 0.05 * Math.sin(t * 3), 0.72); // den onde gryta vil også være med på jul
  c.restore();
  const f = tone('#7A6494', '#FFDDA8', on); line(c, 8, f, wx, wy + 4, wx, wy + 164); line(c, 8, f, wx - 114, wy + 84, wx + 114, wy + 84);
}
