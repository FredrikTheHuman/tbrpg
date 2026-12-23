// Film 3: døra forklarer.
//
//   fanget     døra løper rett i veggen. Snacksene kommer, tramp for tramp. Døra blåser seg opp for å se farlig ut, og går tom for luft
//   minnet     tenkeskya fyller hele bildet: deres egne snacks løper gjennom døra, én etter én. Den siste smeller den igjen
//   stille     det der var jo dem. Selv den onde gryta og den onde månen må tørke en tåre
//   takk       den siste sier det først. «Hvem, jeg?» Så kommer alle
//   stjerna    er slukket. Men døra vet et sted (finnes ikke verden 3, varmer de den i stedet)
import { IN, RD, YE, PK, WH, TAU, ease, ramp, span, key, hop, squash, sweat, hearts, star, box, disc, line, poly, put, ink, fill, clamp, mix, tone, hash, faded, bang } from './kit.js';
import { gradient } from './steder.js';
import { fokk, lys, lysende, lykt, fyr } from './kveld.js';

const BONK = 0.62, HUFF = 1.95, SAD = 3, CLOUD = 3.35, SLAM = 6.95, BACK = 8.4, THANKS = 9.9, ALL = 11.95, OPEN = 13.75, IDEA = 16.55, G = 158, DX = 178, DS = 172;

export default {
  id: 'forklaringen', name: 'Døra forklarer', seconds: 19.6,
  lines: [
    { from: SAD, to: 5.7, by: 'dora', text: 'Alle går bare gjennom meg.' },
    { from: 5.9, to: BACK, by: 'dora', text: 'Ingen sier takk.' },
    { from: THANKS, to: 12.45, by: 'siste', text: 'Takk, døra!' },
    { from: OPEN + 0.1, to: 16.4, by: 'dora', text: 'Oi. Stjerna har sluknet.' },
    { from: IDEA, to: 19.3, by: 'dora', wide: 9, text: 'Jeg vet hvor vi kan tenne den!', less: 'Den må bare hvile litt.' },
  ],
  sounds: [
    [0.1, 'tass'], [0.25, 'tass'], [0.4, 'tass'], [BONK, 'dunk'], ...[1, 1.35, 1.7].map((q, i) => [q, 'tromme', { g: 0.8, hoy: 0.8 + i * 0.1 }]), [HUFF, 'svusj', { d: 0.3 }], [2.65, 'svusj', { d: 0.5, hoy: 0.5 }],
    ...[4.35, 4.9, 5.4, 5.9, 6.4].map((q) => [q, 'svusj', { d: 0.2 }]), [SLAM, 'smekk'],
    [9.3, 'gulp', { hoy: 1.4 }], [10.5, 'plopp', { hoy: 0.8 }], [10.9, 'plopp', { hoy: 0.7 }], [ALL + 0.55, 'varm'], ...[0, 1, 2, 3].map((i) => [ALL + 0.4 + i * 0.13, 'plopp', { hoy: 1 + i * 0.12 }]),
    [OPEN - 0.05, 'knirk'], [OPEN + 0.55, 'dunk'], [OPEN + 0.95, 'poff'], [OPEN + 1.2, 'slukk'], [IDEA + 0.15, 'glitter'], [IDEA + 0.9, 'smell', { g: 0.25 }], [IDEA + 1.6, 'smell', { g: 0.25 }],
  ],
  draw(k) {
    const { t } = k, q = ramp(t, CLOUD, CLOUD + 0.5, ease.innut) * (1 - ramp(t, BACK, BACK + 0.35, ease.inn));
    if (q < 1) corner(k); if (q > 0) memory(k, q);
  },
};

// ---------------------------------------------------------------- hjørnet på kjøkkenet
// Et ondt fjes som blir rørt. soft: 0 = skjeve øyne og tagger, 1 = store, blanke øyne
function evil(c, x, y, s, soft, t, col = '#FFB04A', smile = 0) {
  faded(c, 1 - soft, () => { for (const d of [-1, 1]) poly(c, col, 0, x + d * s, y - s * 0.55, x + d * s * 0.2, y - s * 0.1, x + d * s * 0.7, y + s * 0.22); c.beginPath(); c.moveTo(x - s * 0.9, y + s * 0.5); for (let i = 1; i <= 8; i++) c.lineTo(x - s * 0.9 + i * s * 0.225, y + s * (0.5 + (i % 2) * 0.26)); c.quadraticCurveTo(x, y + s * 1.5, x - s * 0.9, y + s * 0.5); c.closePath(); fill(c, col); });
  faded(c, soft, () => {
    for (const d of [-1, 1]) { const b = (t + x + 990) % 3.3 < 0.13 ? 0.15 : 1; disc(c, x + d * s * 0.52, y - s * 0.12, s * 0.3, WH, 0, s * 0.33 * b); disc(c, x + d * s * 0.52 + s * 0.06, y - s * 0.06, s * 0.19, '#2B1A33', 0, s * 0.22 * b); disc(c, x + d * s * 0.52 + s * 0.12, y - s * 0.14, s * 0.07, WH, 0, s * 0.07 * b); line(c, s * 0.1, col, x + d * s * 0.85, y - s * 0.52, x + d * s * 0.3, y - s * 0.68); }
    c.beginPath(); c.moveTo(x - s * 0.3, y + s * (0.6 - smile * 0.1)); c.quadraticCurveTo(x, y + s * (0.42 + smile * 0.5), x + s * 0.3, y + s * (0.6 - smile * 0.1)); ink(c, s * 0.12, col);
    const u = (t * 0.6 + x + 990) % 1; faded(c, 1 - u ** 3, () => disc(c, x - s * 0.66, y + s * (0.2 + u * 0.75), s * 0.1, '#8FDCF2', 2, s * 0.14));
  });
}
// Den onde gryta, med bunnen i (x, y). Den er med hjem til jul også, se stjerna.js
export function gryta(c, x, y, soft, t, smile, sov = false) {
  const lid = 2 + Math.abs(Math.sin(t * 5)) * 3 * (1 - soft); box(c, x - 64, y - 92, 128, 90, [8, 8, 26, 26], '#352A5E', 5); for (const d of [-1, 1]) box(c, x + d * 74 - 13, y - 74, 26, 16, 7, '#352A5E', 4.5);
  box(c, x - 70, y - 104 - lid, 140, 15, 7, '#4A3A78', 5); disc(c, x, y - 110 - lid, 9, '#4A3A78', 4.5); if (!sov) return evil(c, x, y - 52, 34, soft, t + 0.6, '#FFB04A', smile);
  for (const d of [-1, 1]) { c.beginPath(); c.moveTo(x + d * 18 - 11, y - 57); c.quadraticCurveTo(x + d * 18, y - 48, x + d * 18 + 11, y - 57); ink(c, 5, '#FFB04A'); } c.beginPath(); c.moveTo(x - 9, y - 36); c.quadraticCurveTo(x, y - 28, x + 9, y - 36); ink(c, 4.6, '#FFB04A'); // sover søtt
}
function room(k, soft, smile, hope) {
  const { t, c, more } = k, v = k.view; gradient(k, [[0, '#2C2350'], [0.6, '#4C3569'], [1, tone('#A85868', '#C9786A', smile)]], -270, G);
  // murstein
  c.beginPath(); for (let r = 0, y = G - 46; y > v.t; r++, y -= 46) { c.moveTo(v.l, y); c.lineTo(v.r, y); for (let x = Math.floor(v.l / 124) * 124 + (r % 2) * 62; x < v.r; x += 124) if (hash(x + r * 9) < 0.72) { c.moveTo(x, y); c.lineTo(x, y + 46); } } faded(c, 0.35, () => ink(c, 3.4, '#241B44'));
  // det runde vinduet, med månen som ler av alt
  const wx = -168, wy = -118, R = 96; disc(c, wx, wy, R + 12, '#6B568F', 5); c.save(); c.beginPath(); c.arc(wx, wy, R, 0, TAU); c.clip(); disc(c, wx, wy, R, '#1B1C48');
  const mv = hope * 34, mx = wx - 8 - mv * 0.9, my = wy - 14 - mv * 0.9, mr = 60 - mv * 0.5; lys(c, mx, my, 130, '#FFE9AE', 0.5); disc(c, mx, my, mr, '#FFE9AE'); evil(c, mx, my - 4, mr * 0.55, soft, t, '#7A4A3E', smile);
  if (more && hope > 0) { // langt der borte: lykter, og noe som smeller
    lys(c, wx + 30, wy + 84, 130, '#FF9A4A', 0.9 * hope); for (const [at, x, y, r, f] of [[0.75, 44, -26, 34, PK], [1.5, 14, -4, 30, YE], [2.2, 58, 2, 26, '#6FD6E8']]) fyr(k, wx + x, wy + y, r, t - IDEA - at, { f, life: 1.7 });
    c.beginPath(); c.moveTo(wx - 110, wy + 72); c.quadraticCurveTo(wx - 30, wy + 28, wx + 30, wy + 56); c.quadraticCurveTo(wx + 70, wy + 40, wx + 120, wy + 66); c.lineTo(wx + 120, wy + 120); c.lineTo(wx - 120, wy + 120); c.closePath(); c.fillStyle = '#3B3A74'; c.fill();
    [[2, 60, 9], [28, 66, 11], [56, 60, 9], [-22, 66, 8]].forEach(([x, y, r], i) => lykt(c, wx + x, wy + y, r, ramp(t, IDEA + 0.1 + i * 0.14, IDEA + 0.35 + i * 0.14), [RD, YE][i % 2], 7));
  } else { c.beginPath(); c.moveTo(wx - 110, wy + 80); c.quadraticCurveTo(wx - 30, wy + 48, wx + 30, wy + 70); c.quadraticCurveTo(wx + 70, wy + 56, wx + 120, wy + 80); c.lineTo(wx + 120, wy + 120); c.lineTo(wx - 120, wy + 120); c.closePath(); c.fillStyle = '#3B3A74'; c.fill(); }
  c.fillStyle = '#fff'; c.beginPath(); for (let i = 0; i < 14; i++) { const x = wx - R + ((hash(i) * 2 * R + t * 8) % (2 * R)), y = wy - R + ((hash(i + 60) * 2 * R + t * (15 + i)) % (2 * R)); c.moveTo(x + 2, y); c.arc(x, y, 2, 0, TAU); } c.fill(); c.restore();
  c.beginPath(); c.arc(wx, wy, R, 0, TAU); ink(c, 5);
  // komfyren med den onde gryta, chilien og stekepanna
  const kx = -376; box(c, kx - 92, G - 118, 184, 124, 8, '#4A3A78', 5); box(c, kx - 98, G - 128, 196, 16, 4, '#5E4C92', 5); for (let i = 0; i < 4; i++) { disc(c, kx - 60 + i * 40, G - 98, 8, '#2B2148', 3); } box(c, kx - 66, G - 80, 132, 68, 10, '#2B2148', 4); lys(c, kx, G - 40, 80, '#FF8A3C', 0.7); box(c, kx - 54, G - 70, 108, 48, 7, '#F28A3C'); for (const x of [-30, 0, 30]) poly(c, YE, 0, kx + x - 11, G - 22, kx + x, G - 50 - 6 * Math.sin(t * 7 + x), kx + x + 11, G - 22);
  const py = G - 128; gryta(c, kx, py, soft, t, smile);
  for (let i = 0; i < 3; i++) { const u = (t * 0.35 + i / 3) % 1; faded(c, 0.16 * Math.sin(u * Math.PI), () => disc(c, kx + Math.sin(u * 5 + i * 2) * 14, py - 124 - u * 90, 12 + u * 16, '#E9DDF5')); }
  line(c, 4, '#241B44', 32, v.t, 32, -170); for (let i = 0; i < 6; i++) put(c, 32 + (i % 2 ? 9 : -9), -176 + i * 15, () => { c.beginPath(); c.moveTo(-3, -7); c.quadraticCurveTo(12, -4, 9, 17); c.quadraticCurveTo(-7, 10, -3, -7); fill(c, '#C8453E', 3.4); }, i % 2 ? -0.5 : 0.5, i % 2 ? 1 : -1, 1);
  // veggen i enden: her er det ingen vei videre
  c.fillStyle = '#33275A'; c.fillRect(318, v.t, v.r - 318, G - v.t); line(c, 5, IN, 318, v.t, 318, G); faded(c, 0.7, () => { for (const [a, b] of [[318, -190], [318, -150]]) { c.beginPath(); c.moveTo(a, b); c.quadraticCurveTo(a - 30, b - 34, a - 70, b - 60); ink(c, 2.4, '#8A7BB0'); } line(c, 2.4, '#8A7BB0', 318, -260, 262, -190); });
  const g = c.createLinearGradient(0, G, 0, G + 110); g.addColorStop(0, '#7A4348'); g.addColorStop(1, '#54304C'); c.fillStyle = g; c.fillRect(v.l, G, v.w, v.b - G); line(c, 5, IN, v.l, G, v.r, G);
}
function corner(k) {
  const { t, c, n, more } = k, s = k.size, hero = n - 1, soft = ramp(t, 9, 9.5), smile = ramp(t, ALL + 0.5, ALL + 1.1), hope = ramp(t, IDEA + 0.1, IDEA + 0.8);
  k.shake(BONK, 0.35, 8); for (const q of [1.14, 1.49, 1.84]) k.shake(q, 0.18, 3);
  k.cam(...key(t, [[0, [20, 0, 1]], [1.9, [20, 0, 1]], [SAD, [60, 0, 1.1]], [BACK, [-50, 26, 1.22]], [9.65, [-50, 28, 1.26]], [THANKS + 0.1, [70, 14, 1.3], ease.innut], [ALL, [70, 14, 1.3]], [ALL + 0.7, [110, 6, 1.18]], [OPEN, [110, 6, 1.18]], [OPEN + 0.7, [104, 30, 1.32]], [IDEA - 0.05, [104, 30, 1.32]], [IDEA + 0.7, [2, -44, 1.02]], [19.6, [0, -46, 1]]])); room(k, soft, smile, hope);

  // døra
  const running = t < BONK, x = running ? key(t, [[0, -560], [BONK, DX + 30, ease.jevn]]) : DX + 30 - 30 * ramp(t, BONK, BONK + 0.3, ease.ut), hit = span(t, BONK - 0.02, BONK + 0.3, 0.08), stamp = Math.max(...[1.14, 1.49, 1.84].map((q) => span(t, q, q + 0.24, 0.07)));
  const huff = ramp(t, HUFF, HUFF + 0.25, ease.sprett) * (1 - ramp(t, 2.62, 3.05, ease.innut)), sunk = ramp(t, 2.62, 3.1), hug = ramp(t, ALL + 0.45, ALL + 0.7, ease.strikk) * (1 - ramp(t, OPEN - 0.25, OPEN)), pant = t > 0.95 && t < HUFF ? Math.sin(t * 13) * 0.018 : 0;
  const shut = ramp(t, IDEA - 0.35, IDEA - 0.12), open = ramp(t, OPEN, OPEN + 0.3, ease.sprett) * (1 - shut), remember = span(t, OPEN - 0.3, OPEN + 0.1, 0.1), up = ramp(t, IDEA, IDEA + 0.25, ease.sprett);
  const mood = running ? 'redd' : t < HUFF ? 'redd' : t < 2.6 ? 'sur' : t < THANKS + 0.05 ? ['sur', 'lei', ramp(t, 2.6, 2.9)] : t < 11.3 ? 'stum' : t < ALL + 0.45 ? 'rort' : t < OPEN - 0.3 ? 'salig' : t < IDEA - 0.1 ? 'stum' : 'glad';
  const look = running ? [1, 0] : t < SAD ? [-1, 0.3] : t < THANKS + 0.1 ? [-0.2, 0.8] : t < 10.5 ? [-0.8, 0.75] : t < 10.9 ? [1, -0.1] : t < 11.25 ? [0, -1] : t < OPEN ? [-0.6, 0.7] : t < IDEA - 0.1 ? [-0.1, 1] : more ? [-1, -0.45] : [-0.1, 1];
  const talk = (t > SAD + 0.1 && t < CLOUD + 0.4) || (t > OPEN + 0.3 && t < OPEN + 1.7) || (t > IDEA + 0.1 && t < IDEA + 1.6), wide = 1 + 0.07 * huff;
  const jumpUp = hop(t, IDEA, IDEA + 0.4) * 22;
  k.door(x, G + 8 - jumpUp, {
    size: DS * wide, mood, look, legs: running ? 1 : 1 - 0.45 * sunk + 0.45 * up, gait: running ? 'lop' : 'sta', open: open * 0.62, star: null, talk,
    squash: 1 - 0.2 * hit - 0.07 * stamp + 0.13 * huff - 0.09 * sunk + 0.09 * up + pant - 0.05 * hug * (1 + 0.6 * Math.sin(t * 5)), tilt: 0.05 * hit + (huff > 0.8 && !k.calm ? Math.sin(t * 38) * 0.008 : 0) + Math.sin(t * 2.6) * 0.045 * hug,
    cap: hop(t, BONK, BONK + 0.4) * 0.8 - (t < HUFF && !running ? 0.12 + 0.2 * stamp : 0) + hop(t, ALL + 0.55, ALL + 0.95) * 0.7 + 0.2 * remember + hop(t, IDEA, IDEA + 0.4) * 0.5, blush: hug,
  });
  if (running) for (let i = 0; i < 3; i++) line(c, 4.5, '#D9C9EE', x - 100 - i * 14, G - 40 - i * 34, x - 150 - i * 10, G - 40 - i * 34);
  bang(c, DX + 74, G - 60, 40, (t - BONK) / 0.4); if (t > 0.95 && t < HUFF) sweat(c, DX, G - 182, t); fokk(c, DX - 96, G - 70, (t - 2.66) / 0.55, 34, '#EADFF6');

  // de som aldri har takket. Tre tramp inn i bildet, og så ett steg nærmere hver gang noe treffer dem
  const row = k.row(-150, { max: 340, gap: 1.06 }), steps = ramp(t, 0.95, 1.14, ease.ut) + ramp(t, 1.3, 1.49, ease.ut) + ramp(t, 1.65, 1.84, ease.ut);
  const spots = [[-58, 30], [64, 32], [-112, 12], [116, 12], [-100, 10 - s * 0.78], [104, 10 - s * 0.78], [2, -DS * 1.17], [-160, 24], [164, 24], [-150, 20 - s * 0.76]];
  // der de står rundt stjerna etterpå, så ingen skjuler den
  const after = [[-88, 40], [88, 40], [-136, 20], [132, 20], [-186, 38], [176, 38], [-234, 20], [218, 20], [-282, 38], [260, 38]];
  const order = Array.from({ length: n }, (_, j) => (j === 0 ? hero : j - 1)); // 0 er den siste i rekka, som går først
  for (let j = n - 1; j >= 0; j--) {
    const i = order[j], lead = j === 0, a = ALL + 0.02 + (j % 5) * 0.09 + (j > 4 ? 0.12 : 0) + (j === 6 ? 0.45 : 0), go = lead ? ramp(t, 9.72, 10.02) : 0, jump = ramp(t, a, a + 0.42, ease.innut), part = ramp(t, OPEN - 0.12, OPEN + 0.2), side = spots[j][0] <= 0 ? -1 : 1;
    const x0 = row[i] - 190 * (3 - steps), xa = lead ? mix(x0, DX - 176, go) : x0, ya = G + 16 + (i % 2) * 10, xs = mix(DX + spots[j][0], DX + after[j][0], part), ys = mix(G + spots[j][1], G + after[j][1], part);
    const air = jump > 0.02 && jump < 0.98, X = mix(xa, xs, jump), Y = mix(ya, ys, jump) - Math.sin(jump * Math.PI) * (46 + (j === 6 ? 60 : 0)) - hop(t, 9.72, 10.02) * (lead ? 14 : 0) - (steps > 0 && steps < 3 ? Math.abs(Math.sin(steps * Math.PI)) * 16 : 0) - hop(t, OPEN - 0.12, OPEN + 0.2) * 16 - (t > IDEA + 0.5 ? Math.max(0, Math.sin(t * 6.4 + i * 1.2)) * 13 * ramp(t, IDEA + 0.5, IDEA + 0.8) : 0);
    const other = i % 2 ? -1 : 1, poke = lead ? span(t, 15.15, 15.5, 0.1) + span(t, 15.65, 15.95, 0.1) : 0;
    const mien = t < HUFF ? 'sur' : t < 2.65 ? 'gisp' : t < SAD + 0.2 ? 'stirr' : t < 9.3 ? 'stirr' : t < 9.75 ? 'lei' : lead && t < ALL ? (t < THANKS ? 'lei' : 'glad') : t < a ? 'glad' : t < OPEN + 0.15 ? 'jubel' : t < OPEN + 1 ? 'gisp' : t < IDEA ? 'lei' : 'jubel';
    const gaze = t < BACK ? undefined : t < 8.85 ? [0.4, 0] : t < 9.1 ? [other * 0.95, 0] : t < 9.3 ? [-other * 0.95, 0] : t < 9.75 && !(lead && t > 9.65) ? [0, 1] : t < ALL && lead ? [0.8, -0.8] : t > OPEN + 0.15 && t < IDEA ? [-side * 0.8, 0.9] : t >= IDEA ? (more ? [-0.8, -0.7] : [-side * 0.8, 0.8]) : undefined;
    k.snack(i, X + poke * 14, Y, { mien, look: gaze && n === 1 && t < 9.3 ? [0, 0] : gaze, face: jump >= 1 ? (t < IDEA ? -side : 0) : 1, moving: (steps > 0.02 && steps < 2.98) || (go > 0 && go < 1), air, squash: 1 - (jump >= 1 && t < OPEN ? 0.07 * hug * (1 + Math.sin(t * 5)) : 0) - 0.08 * span(t, 9.35, 9.8, 0.15) - 0.05 * stamp, rot: (t > HUFF && t < 2.7 ? -0.09 * huff : 0) + (jump >= 1 && j !== 6 ? -side * 0.15 * (1 - part) : 0) + poke * 0.16 });
  }
  if (soft > 0.5 && smile > 0.2) hearts(c, -376, -90, t, ALL + 1, 3, 9);
  hearts(c, DX, G - 214, t, ALL + 0.7, 9, 12);
  // stjerna ramler ut som en stein, og blir liggende
  if (t > OPEN + 0.2) {
    const f = t - OPEN - 0.2, warm = more ? 0 : 0.5 * ramp(t, IDEA + 0.3, 18.6), rest = G + 34, fall = f < 0.35 ? (f / 0.35) ** 2 : 1, b1 = hop(t, OPEN + 0.55, OPEN + 0.9) * 30, b2 = hop(t, OPEN + 0.9, OPEN + 1.1) * 9, lift = ramp(t, IDEA + 0.75, IDEA + 1.15, ease.sprett) * (more ? 1 : 0), wob = span(t, 15.22, 16.2, 0.2) * Math.sin((t - 15.22) * 9) * 0.22;
    const X = mix(DX + 12 - ramp(f, 0, 0.8, ease.ut) * 14, DX + after[0][0] + 4, lift), Y = mix(G - 64 + (rest - 26 - G + 64) * fall - b1 - b2, G + after[0][1] - s * 1.42 - Math.max(0, Math.sin(t * 6.4 + hero * 1.2)) * 13 * lift, lift);
    if (warm > 0) lysende(c, () => lys(c, X, Y, 170, '#FFB84A', warm)); star(c, X, Y, 26, t, { lit: warm, rot: (1 - fall) * -1.4 + wob + 0.16 * (1 - lift) + b1 * 0.02, calm: k.calm });
    for (let i = 0; i < 3; i++) { const u = clamp((t - OPEN - 1.15 - i * 0.22) / 0.9); if (u > 0 && u < 1) faded(c, 0.8 * (1 - u), () => disc(c, X + Math.sin(u * 6 + i * 2) * 8, Y - 26 - u * 46, 5 + u * 9, '#A9A4BC', 3)); }
    fokk(c, X, rest + 4, (t - OPEN - 0.55) / 0.45, 38, '#EADFF6', 1.6);
  }
}

// ---------------------------------------------------------------- det døra husker
// Kanten på tenkeskya, i skjermens mål. g: 1 = akkurat innenfor kanten på skjermen
function cloud(c, x, y, a, b, N = 16) {
  const at = (i, q) => { const v = i / N * TAU, co = Math.cos(v), si = Math.sin(v); return [x + Math.sign(co) * Math.abs(co) ** 0.62 * a * q, y + Math.sign(si) * Math.abs(si) ** 0.62 * b * q]; };
  c.beginPath(); c.moveTo(...at(0, 1)); for (let i = 0; i < N; i++) c.quadraticCurveTo(...at(i + 0.5, 1.17), ...at(i + 1, 1)); c.closePath();
}
function memory(k, q) {
  const { t, c, n } = k, [hx, hy] = k.toScreen(DX, G - DS * 1.25);
  c.save();
  k.screen((s, w, h) => { // skya vokser ut av hodet på døra
    const x = mix(hx, w / 2, q), y = mix(hy, h / 2, q), a = w * 0.475 * q, b = h * 0.47 * q, m = 1 + q * 0.6;
    cloud(s, x, y, a * m + 7, b * m + 7); s.fillStyle = IN; s.fill(); cloud(s, x, y, a * m, b * m); s.fillStyle = WH; s.fill(); cloud(s, x, y, a, b); ink(s, 7 * k.px, '#CFC4E6');
  });
  k.cam(0, 0, 1); { const px = k.px, W = k.view.w - 24, H = k.view.h - 24, o = k.toScreen(0, 0), X = (hx - o[0]) / px, Y = (hy - o[1]) / px; cloud(c, mix(X, 0, q), mix(Y, 0, q), W * 0.475 * q, H * 0.47 * q); c.clip(); }
  const lone = ramp(t, SLAM + 0.15, SLAM + 1.1), dim = lone; k.shake(SLAM, 0.3, 7); k.cam(0, 24 - 10 * lone, 1.08 - 0.2 * lone);
  const v = k.view, F = 128; gradient(k, [[0, tone('#FBE3C0', '#A9B4D8', dim)], [1, tone('#FFF3DC', '#CBD2EA', dim)]], -230, F); c.fillStyle = tone('#E9BE93', '#8E98C4', dim); c.fillRect(v.l, F, v.w, v.b - F); line(c, 5, tone('#C08A5E', '#6B74A6', dim), v.l, F, v.r, F);
  for (let x = Math.floor(v.l / 90) * 90; x < v.r; x += 90) { c.fillStyle = tone('#F6D8B0', '#9FAAD0', dim); c.fillRect(x, v.t, 34, F - v.t - 3); }
  // hver av dem, rett gjennom. Er det få, løper de flere runder
  const P = n < 5 ? [4, 4, 6, 4][n - 1] : n, first = 4.15, step = (SLAM - 0.3 - first) / (P - 1), at = (j) => first + j * step;
  let ajar = 0, hopeful = 0, bump = 0; for (let j = 0; j < P; j++) { const a = at(j); ajar = Math.max(ajar, ramp(t, a - 0.16, a, ease.ut) * (1 - ramp(t, a + (j === P - 1 ? 0.24 : 0.14), a + (j === P - 1 ? 0.3 : 0.34), ease.inn))); hopeful = Math.max(hopeful, span(t, a - 0.75, a - 0.02, 0.12)); bump = Math.max(bump, span(t, a - 0.05, a + 0.2, 0.08)); }
  const tired = ramp(t, first, SLAM), size = 188 - 34 * tired, slam = span(t, SLAM, SLAM + 0.3, 0.06), open = ajar * 0.72, u = size / 80;
  if (lone > 0.3) snowfall(c, t, v, lone);
  disc(c, 0, F + 12, size * 0.5, tone('#D3A377', '#7680B0', dim), 0, 11);
  k.door(0, F + 12, { size, legs: 0, open, inni: 'lys', mood: t > SLAM ? 'lei' : ['glad', 'lei', clamp(tired * 1.25 + (1 - hopeful) * 0.45)], look: t > SLAM + 0.9 && t < SLAM + 1.3 ? [0.9, 0.2] : t > SLAM ? [-0.2, 0.9] : hopeful > 0.3 ? [-1, 0.5] : [0.9, 0.4], squash: 1 - 0.1 * slam - 0.05 * bump - 0.05 * lone, tilt: slam * -0.03, cap: hop(t, SLAM, SLAM + 0.4) * 0.9 + bump * 0.12, talk: (t > 3.8 && t < 4.6) || (t > 6 && t < 6.7) });
  bang(c, 0, F - size * 0.9, 62, (t - SLAM) / 0.4);
  for (let j = P - 1; j >= 0; j--) {
    const a = at(j), q0 = (t - a) / 0.95; if (q0 < -1.2 || t > a + 0.3) continue; const i = j % n, into = ramp(t, a - 0.12, a + 0.16, ease.jevn), run = Math.min(0, t - a + 0.12), X = -34 + run * 520 + into * 66, Y = F + 34 - into * 26 - hop(t, a - 0.14, a + 0.14) * 20;
    const paint = () => k.snack(i, X, Y, { size: k.size * (1.02 - 0.2 * into), face: 1, moving: true, mien: 'glad', look: [0.9, -0.1], anchor: false });
    if (into > 0.35) { c.save(); c.beginPath(); c.roundRect(-29 * u + 58 * u * (1 - 0.76 * open), F + 12 - 76 * u, 58 * u * 0.76 * open, 76 * u, [0, 30 * u, 0, 0]); c.clip(); paint(); c.restore(); } else paint();
  }
  c.restore();
}
function snowfall(c, t, v, a) { faded(c, 0.8 * a, () => { c.fillStyle = '#fff'; c.beginPath(); for (let i = 0; i < 34; i++) { const x = v.l + hash(i) * v.w, y = v.t + ((hash(i + 40) * v.h + t * 40) % v.h), r = 2 + hash(i + 8) * 2; c.moveTo(x + r, y); c.arc(x, y, r, 0, TAU); } c.fill(); }); }
