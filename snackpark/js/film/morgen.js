// Film 9: morgen. Slutten på hele spillet.
//
//   taket     alle i en rad, med beina ut over kanten. De ser på sola. Døra ser på oss, og har ikke merket noe
//   gull      fra toppen og ned. Så er det lys i nøkkelhullet
//   hvem      døra tror det står noen utenfor
//   den siste letter på seg, går hele veien bortover, og åpner. Sola skinner rett gjennom
//   snudd     og så ser den det selv
//   takk      sola titter gjennom døra, slik alle har gjort. Men den stopper
//   svaret    det døra har ventet på å få si, hele livet. Det er egentlig hotellet sin replikk
//   hjem      lyset ruller hjem over alle verdenene, i ett bilde uten klipp (hjemover.js)
//   huset     det aller første bildet i spillet, med de samme fire tonene
//   døra      er helt våken. Den ser på dem
import { IN, WH, RD, PK, TAU, ease, ramp, span, key, hop, hash, clamp, mix, put, ink, fill, box, disc, line, poly, faded, fade, hearts, sweat, bang, zzz, star, snack, TOPP } from './kit.js';
import { stua, STUA as S } from './steder.js';
import { mark } from './hus.js';
import { stempel, lys, lysende, rundt, maaneMedFjes } from './kveld.js';
import { hotell, hanske } from './hotell.js';
import { gryta } from './forklaringen.js';
import { TON, hvelv, skyhav, sky, topp, sola, doraBak } from './skyer.js';
import { bodyOf, drawChar } from '../sprites.js';
import { hjemover, utenfor } from './hjemover.js';

const GULL = 3.6, KIKHULL = 6.3, HVEM = 7.6, GAA = 10.8, TAK = 12.12, AAPEN = 12.34, SNUR = 13.5, SER = 14.15, KIKK = 15.4, STILLE = 18.4, SVAR = 19.9, GRAAT = 21.35, HJEM = 23.4, INNE = 33.5, VAAKEN = 34.6, STRAALE = 35.15, UT = 37.05, SLUTT = 40;

export default {
  id: 'morgen', name: 'God morgen!', seconds: SLUTT, raw: true, clean: VAAKEN,
  lines: [
    { from: HVEM + 0.3, to: 10.7, by: 'dora', text: 'Hvem er det?' },
    { from: 15.8, to: 18.35, by: 'sola', text: 'Takk, døra!' },
    { from: SVAR, to: 23.2, by: 'dora', text: 'Bare hyggelig.' },
    { from: 31.6, to: 34.5, text: 'Første juledag. Hele huset sover.' },
  ],
  sounds: [
    ...[0, 1, 2, 3].map((i) => [0.62 + i * 0.16, 'poff']), [2.6, 'fugl', { hoy: 1 }], [5.0, 'fugl', { hoy: 1.15 }], [KIKHULL + 0.2, 'glitter'], [HVEM, 'plopp', { hoy: 0.7 }], [HVEM + 0.12, 'knirk'], [9.2, 'knirkmyk'],
    [GAA + 0.05, 'plopp', { hoy: 1.2 }], ...[0, 1, 2, 3, 4, 5].map((i) => [GAA + 0.28 + i * 0.16, 'tass', { hoy: 1.2 + (i % 2) * 0.1 }]), [TAK, 'laas', { m: 79 }], [AAPEN, 'knirkmyk'], [AAPEN + 0.06, 'varm'], [SNUR, 'svusj', { d: 0.4, hoy: 0.8 }], [SNUR + 0.55, 'dunk'], [SER + 0.72, 'glitter'], [15.18, 'knirkmyk'],
    [KIKK + 0.1, 'svusj', { d: 0.6, hoy: 0.5 }], [16.5, 'plopp', { hoy: 0.6 }], [19.3, 'gulp', { hoy: 1.3 }],
    [21.05, 'plopp', { hoy: 0.8 }], [GRAAT, 'drypp'], ...Array.from({ length: 9 }, (_, i) => [GRAAT + 0.08 + i * 0.17, 'drypp', { hoy: 0.8 + hash(i) * 0.8 }]), [GRAAT + 0.5, 'prrt', { hoy: 0.8 }], [22.5, 'varm'],
    [HJEM, 'svusj', { d: 0.9, hoy: 0.7 }], [24.2, 'gjesp', { hoy: 1.7 }], [24.9, 'gjesp', { hoy: 1.45 }], ...Array.from({ length: 7 }, (_, i) => [26.35 + i * 0.15, 'slukk', { hoy: 1.3 - i * 0.06 }]), [27.95, 'snork'], [28.9, 'drypp', { hoy: 0.7 }], [30.28, 'dunk'], [30.32, 'poff'], ...[0, 1, 2, 3, 4].map((i) => [30.55 + i * 0.12, 'tass', { hoy: 1.3 }]),
    ...[0, 1, 2, 3].map((i) => [31.75 + i * 0.19, 'tass', { hoy: 0.8 }]), [32.62, 'smekk', { g: 0.4 }], [33.7, 'snork'], [VAAKEN + 0.05, 'plopp', { hoy: 1.3 }], [STRAALE, 'glitter'], [UT - 0.2, 'svusj', { d: 0.7, hoy: 0.8 }], [38.6, 'fugl', { hoy: 1.1 }], [39.2, 'fugl', { hoy: 1.3 }],
  ],
  draw(k) {
    const { t } = k;
    if (t < SER) taket(k); else if (t < KIKK) ansiktet(k); else if (t < STILLE) gjennom(k); else if (t < HJEM) svaret(k); else if (t < INNE) hjemover(k); else if (t < UT) inne(k); else utenfor(k);
    fade(k, 1 - ramp(t, 0, 1.1, ease.ut), '#FFF6DA'); // det siste i brett 25 er hvitt og gyllent. Vi kommer rett derfra
    fade(k, span(t, SER - 0.14, SER + 0.24, 0.13), '#FFE9B0'); fade(k, span(t, KIKK - 0.14, KIKK + 0.2, 0.13), '#FFE9B0'); fade(k, span(t, STILLE - 0.12, STILLE + 0.2, 0.11), '#FFF3CC'); fade(k, span(t, HJEM - 0.3, HJEM + 0.45, 0.28), '#FFF3CC'); fade(k, span(t, INNE - 0.2, INNE + 0.32, 0.19), '#FFE3A1'); fade(k, span(t, UT - 0.24, UT + 0.3, 0.22), '#FFF3CC');
  },
};

const folk = (n) => (n <= 3 ? 84 : n <= 6 ? 72 : 58);
const varmt = (k, x, y, r, a) => lysende(k.c, () => lys(k.c, x, y, r, '#FFB45E', a)); // gullet som ligger over alt

// ---------------------------------------------------------------- på taket
const HX = -20, HY = 694, HZ = 1.3, MONE = 98, DX = 146, DH = 146, SOL = [286, -42, 130]; // mønet er en lang benk. Døra står ytterst, midt i sola
// Sola sto opp i slutten av brett 25, så her er det alt morgen: himmelen er rosa og gull fra det første bildet, og blir bare mer og mer av gull
function taket(k) {
  const { t, c, n } = k, hero = n - 1, s = folk(n), gap = Math.min(s * 0.94, 262 / Math.max(1, n - 1)), X = (i) => (n === 1 ? -70 : 44 - i * gap), gull = 0.36 + 0.64 * ramp(t, GULL, 7, ease.jevn), ton = ['rosa', 'gull', 0.36 + 0.64 * ramp(t, GULL + 1.1, 7.2)], opp = ramp(t, 0, 3.4, ease.ut), sett = (i) => 0.55 + (i / n) * 0.85;
  k.shake(AAPEN, 0.3, 4); k.cam(...key(t, [[0, [30, -52, 0.96]], [GULL, [26, -34, 1.03]], [KIKHULL, [34, -32, 1.06]], [HVEM - 0.1, [116, 4, 1.72]], [GAA, [112, 4, 1.8]], [GAA + 0.55, [18, -14, 1.12]], [TAK, [58, -12, 1.2]], [AAPEN + 0.12, [58, -12, 1.2]], [AAPEN + 0.95, [-24, 246, 0.545], ease.ut], [SNUR - 0.08, [-24, 246, 0.555]], [SNUR + 0.45, [104, 0, 1.5]], [SER, [112, 0, 1.62]]])); const v = k.view;
  hvelv(k, 'rosa', 'gull', gull, -300, 190); topp(c, -360, 176, 300, 190, ton, 4); topp(c, 30, 176, 220, 130, ton, 8); skyhav(k, 128, ton, { r: 34, seed: 4, strek: 0, shift: t * 5, fjes: 2 });
  const [sx, sy, sr] = SOL, sy1 = mix(104, sy, opp); sola(c, sx, sy1, sr, t, { vaken: 1, look: [-0.45, 0.35], munn: 'smil', pute: 1, bust: 0.55, straaler: 0.4 + 0.6 * opp, lysstyrke: 0.55 + 0.6 * gull });
  skyhav(k, 168, ton, { r: 46, seed: 2, strek: 3, shift: t * 9, fjes: 3 }); for (const [x, y, w, q] of [[-330, -150, 210, 1], [-120, -214, 130, 2], [470, -120, 170, 3]]) sky(c, x + t * 3, y, w, ton, q, { strek: 3 });
  hotell(k, HX, HY, { z: HZ, lys: 0.62 + 0.38 * gull, tent: 1, skilt: 1, apen: 1.05, look: [0.5, -1], brow: -0.5, smil: 1, kinn: 1, pust: 0.3 + 0.3 * Math.sin(t * 1.6), kl: [9, 30], glans: 0.4, tak: 1 });
  if (gull > 0) lysende(c, () => { lys(c, sx, sy1, 560, '#FFC46A', 0.3 * gull, 420); lys(c, HX + 120, MONE - 6, 330, '#FFE08A', 0.42 * gull, 34); });
  // raden. De siger ned på plass, én etter én, og så ser de
  const walk = ramp(t, GAA + 0.18, TAK - 0.1, ease.innut), gx = mix(X(hero), DX - 76, walk), took = t > TAK - 0.08, passed = (i) => walk > 0 && gx > X(i) - 26 && gx < X(i) + 40, WOW = (i) => GULL + 0.25 + (i / n) * 1.5;
  const one = (i, y = 0) => { const a = sett(i), q = clamp((t - a + 0.34) / 0.34), x = X(i), hurt = passed(i) ? 1 : 0, open = t > AAPEN, lean = open ? 0.1 : 0; if (q <= 0) return;
    k.snack(i, x, MONE + 9 + (i % 2) * 5 - (1 - q * q) * 150 + y, { size: s, sit: ramp(t, a, a + 0.12), air: q < 1, squash: 1 - 0.2 * hop(t, a, a + 0.26) - 0.12 * hurt, rot: lean, mien: q < 1 ? 'jubel' : t < WOW(i) ? 'glad' : t < KIKHULL ? 'gisp' : t < HVEM + 0.35 ? 'jubel' : t < GAA ? (i === 0 ? 'gisp' : 'stirr') : hurt ? 'knip' : t < AAPEN ? 'stirr' : 'jubel', look: q < 1 ? undefined : t < HVEM - 0.2 ? [0.8, -0.5] : [0.95, -0.12] }); };
  const heroNow = () => { if (t < GAA) return one(hero); const up = ramp(t, GAA, GAA + 0.16), on = walk > 0 && walk < 1, turn = ramp(t, SNUR, SNUR + 0.4); k.snack(hero, gx - turn * 6, MONE + 4 - hop(t, GAA, GAA + 0.3) * 26 - Math.sin(walk * Math.PI) * 24, { size: s, sit: 1 - up, moving: on, face: on ? 1 : 0, squash: 1 - 0.12 * hop(t, TAK - 0.05, TAK + 0.12), rot: took ? 0.1 : 0, mien: t < TAK ? 'glad' : 'jubel', look: [0.8, -0.1] }); };
  const behind = t >= GAA && walk < 0.97; if (behind) heroNow(); // går bak de andre, så bare toppen synes
  // døra: ser på oss
  const hull = ramp(t, KIKHULL, HVEM - 0.4), stiv = ramp(t, HVEM, HVEM + 0.1), door = ramp(t, AAPEN, AAPEN + 0.24, ease.sprett) * 0.74 * (1 - ramp(t, SNUR + 0.05, SNUR + 0.3)), spin = ramp(t, SNUR + 0.02, SNUR + 0.5, ease.innut), bak = spin > 0.5, sq = Math.max(0.05, Math.abs(Math.cos(spin * Math.PI)));
  const look = t < GULL + 1 ? [0, 0.12] : t < KIKHULL ? [Math.sin(t * 1.3) * 0.18, 0.1] : t < HVEM ? [0, 0.1] : t < 8.5 ? [0, 1] : t < 9.05 ? [-1, 0] : t < 9.75 ? [1, 0.05] : t < GAA + 0.3 ? [0, 1] : t < TAK ? [-1, 0.15] : t < AAPEN + 0.25 ? [-0.8, 0.5] : [-0.55, 1];
  const mood = t < KIKHULL + 0.6 ? 'glad' : t < HVEM ? 'glad' : t < 8.5 ? 'stum' : t < GAA + 0.3 ? 'redd' : t < AAPEN + 0.3 ? 'stum' : ['stum', 'rort', ramp(t, AAPEN + 0.4, AAPEN + 0.9)];
  if (door > 0.05) straalen(k, door, false);
  put(c, DX, 0, () => { if (bak) doraBak(c, 0, MONE + 10, DH, t, { hull: 1, lopp: spin < 1 ? 1 : 0 }); else k.door(0, MONE + 10, { size: DH, mood, look, skjerf: 1, legs: 1, star: door < 0.05 ? hull : null, open: door, inni: 'lys', talk: t > HVEM + 0.35 && t < HVEM + 1.5, squash: 1 + 0.07 * stiv * (1 - ramp(t, 8.3, 8.6)) - 0.05 * hop(t, 2.2, 2.6) + (t > HVEM && t < GAA && !k.calm ? Math.sin(t * 34) * 0.006 : 0), cap: hop(t, HVEM, HVEM + 0.35) * 0.9, tilt: 0.03 * Math.sin(t * 1.5) * (1 - stiv), blush: 0.4 * (1 - stiv) }); }, 0, sq, 1); k.mark('dora', DX, MONE + 10 - DH * 1.32);
  for (let i = hero; i >= 0; i--) if (i !== hero || t < GAA) one(i); if (!behind && t >= GAA) heroNow(); if (door > 0.05) straalen(k, door, true);
  if (spin > 0 && n > 1) for (let i = 0; i < Math.min(2, n - 1); i++) { /* de nærmeste dytter forsiktig */ line(c, 4, WH, DX - 66 + i * 14, MONE - 30 - i * 26, DX - 84 + i * 14, MONE - 32 - i * 26); }
  if (t > AAPEN - 0.05) skyhav(k, 474, ton, { r: 80, seed: 9, strek: 3, shift: -t * 8, fjes: 0 }); if (door > 0.05) flekken(k, door);
  if (hull > 0 && t < AAPEN) lysende(c, () => lys(c, DX, MONE - 24, 60, '#FFF0A8', 0.5 * hull * (0.8 + 0.2 * Math.sin(t * 9))));
  if (t > HVEM && t < 8.3) bang(c, DX, MONE - 112, 60, (t - HVEM) / 0.5); if (t > HVEM + 0.4 && t < GAA) sweat(c, DX, MONE - 160, t, 44);
}
// Lyset ut gjennom døra: en lang dør av gull
const FLEKK = (a) => [-190 - a * 150, 590];
function straalen(k, a, foran) { const { c } = k, q = clamp(a / 0.7), [fx, fy] = FLEKK(q); if (foran) return; lysende(c, () => { lys(c, DX, MONE - 60, 300, '#FFE08A', 0.7 * q); const g = c.createLinearGradient(DX, MONE - 40, fx, fy); g.addColorStop(0, `rgba(255,236,160,${0.4 * q})`); g.addColorStop(1, 'rgba(255,214,120,.12)'); poly(c, g, 0, DX - 40, MONE - 104, DX + 36, MONE - 104, fx + 150, fy + 60, fx - 150, fy + 60); }); }
function flekken(k, a) { // karmen og alt, tegnet i lys på skyene
  const { c } = k, q = clamp(a / 0.7), form = (g) => { c.beginPath(); c.moveTo(-92 + g, 514 - g * 0.4); c.lineTo(-206 - g, 514 - g * 0.4); c.lineTo(-500 - g * 1.6, 618); c.bezierCurveTo(-612 - g * 1.5, 690 + g, -320 + g, 706 + g, -226 + g * 1.5, 618); c.closePath(); };
  faded(c, q, () => { lysende(c, () => lys(c, -300, 580, 420, '#FF9F3A', 0.55, 190)); form(16); fill(c, 'rgba(206,104,62,.5)'); form(0); const g = c.createLinearGradient(0, 514, 0, 690); g.addColorStop(0, '#FFC52E'); g.addColorStop(0.5, '#FFE27A'); g.addColorStop(1, '#FFF9D2'); fill(c, g); lysende(c, () => lys(c, -350, 610, 190, '#FFF0A8', 0.7, 70)); });
}

// ---------------------------------------------------------------- det døra ser
function ansiktet(k) {
  const { t, c, n } = k, hero = n - 1, u = ramp(t, SER, KIKK, ease.jevn), kjeve = ramp(t, 15.16, 15.34, ease.sprett) * 0.5, s = n > 6 ? 92 : 118; k.cam(0, -16 - u * 6, 1.02 + u * 0.09); const v = k.view;
  hvelv(k, 'gull', 'gull', 0, -300, 240); lysende(c, () => lys(c, 0, -20, 620, '#FFD98A', 0.5)); for (const [x, y, w, q] of [[-360, -130, 230, 1], [330, -170, 260, 2], [-150, -226, 150, 3]]) sky(c, x, y, w, 'gull', q, { strek: 3 }); skyhav(k, 96, 'gull', { r: 60, seed: 5, strek: 3, fjes: 2 });
  hotell(k, 0, 886, { z: 1.62, lys: 1, tent: 1, skilt: 1, kl: [9, 30], glans: 0 }); c.fillStyle = '#FFF6E0'; c.fillRect(v.l, 202, v.w, Math.max(0, v.b - 202)); line(c, 5, IN, v.l, 202, v.r, 202);
  const pop = (i) => ramp(t, SER + 0.1 + (hero - i) * Math.min(0.09, 0.5 / n), SER + 0.42 + (hero - i) * Math.min(0.09, 0.5 / n), ease.sprett), xs = rundt(k, 0, { inn: 172, ut: 390, gap: 1.1 });
  for (let i = 0; i < n; i++) if (Math.abs(xs[i]) > 0 && i % 2 === 0 && i !== hero) side(i); 
  const wide = ramp(t, SER + 0.1, SER + 0.5), wet = ramp(t, 14.7, 15.1); k.door(0, 226, { size: 262, mood: ['stum', 'rort', ramp(t, 14.55, 15.0)], look: [0.05, -0.35], skjerf: 1, open: kjeve, inni: 'lys', squash: 1 + 0.05 * wide * Math.exp(-(t - SER) * 2) + 0.012 * Math.sin(t * 3), cap: 0.55 * hop(t, SER + 0.08, SER + 0.5), blush: ramp(t, 14.5, 15), tear: wet });
  // sola i øynene
  if (kjeve < 0.05) { const e = 262 / 80; for (const d of [-1, 1]) { const x = d * 10.8 * e + 0.2 * e, y = 226 - (12 + 57.5 + 0.4) * e; faded(c, ramp(t, SER + 0.3, SER + 0.6), () => { for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + t * 0.4; line(c, 2.6, '#FFC641', x + Math.cos(a) * 9, y + Math.sin(a) * 9, x + Math.cos(a) * 12.6, y + Math.sin(a) * 12.6); } disc(c, x, y, 7.2, '#FFDB62'); disc(c, x - 2, y - 2.4, 2.2, WH); }); } }
  for (let i = 0; i < n; i++) if (i === hero || i % 2) side(i);
  function side(i) { const q = pop(i), d = Math.sign(xs[i]) || 1; k.snack(i, xs[i] + d * (1 - q) * 330, 240 + (i % 2) * 10, { size: s, rot: -d * 0.17 * q, mien: i % 3 === 1 ? 'kos' : 'glad', look: i % 3 === 1 ? undefined : [-d * 0.9, -0.45] }); } // de ser ikke på sola. De ser på den som ser på sola
  varmt(k, 0, 60, 700, 0.22);
}

// ---------------------------------------------------------------- sola bøyer seg ned
const skygge = (k, i, x, y, s, rot, hopp) => { const { c } = k, char = k.cast[i].char; put(c, x, y - hopp, () => stempel(c, `bak${char}`, -84, -164, 84, 14, (q) => { drawChar(q, char, -45, -100, 90, 100, { t: 0.4, face: 0, mien: () => {} }); q.globalCompositeOperation = 'source-atop'; q.fillStyle = 'rgba(96,44,86,.9)'; q.fillRect(-90, -170, 180, 190); q.globalCompositeOperation = 'source-over'; }, 1, 2), rot, s / 100); }; // bakfra, mot lyset
function gjennom(k) {
  const { t, c, n } = k, ned = ramp(t, KIKK, 15.95, ease.innut), ut = ramp(t, 16.42, 16.95, ease.innut), DBX = -112, DBY = 214, h = 196, hero = n - 1; k.cam(...key(t, [[KIKK, [0, -20, 1]], [15.95, [-40, 10, 1.1]], [16.42, [-44, 12, 1.12]], [17.0, [0, -14, 1.0]], [STILLE, [0, -16, 1.03], ease.jevn]]));
  hvelv(k, 'gull', 'gull', 0, -300, 200); topp(c, -390, 150, 260, 160, 'gull', 4); skyhav(k, 96, 'gull', { r: 40, seed: 4, strek: 0, shift: t * 5, fjes: 2 });
  const a = [150, -70, 150], b = [-16, 98, 236], e = [104, 0, 168], P = mix(mix(a, b, ned), e, ut), prat = t > 16.05 && t < 17.3, blunk = span(t, 16.02, 16.16, 0.05), nap = hop(t, 16.5, 17.1);
  sola(c, P[0], P[1] + (k.calm ? 0 : Math.sin(t * 2) * 3), P[2], ut > 0 ? t : 0.4, { vaken: blunk > 0.5 ? 0.02 : 1, look: ut > 0 ? [-0.75, 0.55] : [0, 0], munn: ut > 0.4 ? 'smil' : 'stum', prat, pute: 1, bust: 0.5, lysstyrke: 1.1, klem: 1 + 0.03 * nap, rot: -0.07 * ut }); k.mark('sola', P[0] - 16, P[1] - P[2] * 0.98);
  if (ut < 0.5 && t < 16.4) for (const [x, y, w, q] of [[330, 160, 260, 2]]) sky(c, x, y, w, 'gull', q); skyhav(k, 150, 'gull', { r: 54, seed: 2, strek: 4, shift: t * 6, fjes: 2 });
  const v = k.view; c.beginPath(); c.moveTo(v.l, v.b + 9); c.lineTo(v.l, 204); for (let i = 0; i < 9; i++) { const q = v.l + (i + 1) / 9 * v.w; c.quadraticCurveTo(q - v.w / 18, 192 + (i % 2) * 12, q, 204); } c.lineTo(v.r, v.b + 9); c.closePath(); { const g = c.createLinearGradient(0, 190, 0, 280); g.addColorStop(0, '#FFE9C0'); g.addColorStop(1, '#C98AA0'); c.fillStyle = g; c.fill(); ink(c, 5, '#7A3F5E'); }
  // det man ser gjennom døra: himmelen, og så et øye
  const ute = (q) => { const f = h / 80; q.save(); q.scale(1 / f, 1 / f); q.translate(-DBX, -(DBY - 12 * f)); const g = q.createLinearGradient(0, 0, 0, 210); g.addColorStop(0, '#FFF3C6'); g.addColorStop(1, '#FFDFA6'); q.fillStyle = g; q.fillRect(DBX - 90, -40, 180, 300); sola(q, P[0], P[1] + (k.calm ? 0 : Math.sin(t * 2) * 3), P[2], ut > 0 ? t : 0.4, { vaken: blunk > 0.5 ? 0.02 : 1, look: ut > 0 ? [-0.75, 0.55] : [0, 0], munn: ut > 0.4 ? 'smil' : 'stum', prat, pute: 1, bust: 0.5, lysstyrke: 0, klem: 1 + 0.03 * nap, rot: -0.07 * ut }); q.restore(); };
  lysende(c, () => lys(c, DBX - 30, DBY + 26, 190, '#FFE08A', 0.7, 46)); const tb = t > 16.1 ? Math.exp(-(t - 16.1) * 1.4) * Math.sin(t * 24) * 0.02 : 0; doraBak(c, DBX, DBY, h, t, { apen: 0.94, morkt: 0.72, ut: ute, tilt: tb, squash: 1 - 0.04 * span(t, 15.9, 16.3, 0.1) + 0.07 * hop(t, 16.5, 16.8) }); k.mark('dora', DBX, DBY - h * 1.32);
  const s = n > 6 ? 82 : 100, xs = rundt(k, DBX, { inn: 128, ut: 250, gap: 0.95 }), xR = rundt({ ...k, size: s }, DBX, { inn: 140, ut: 450, gap: 0.92 }); for (let i = 0; i < n; i++) { const x = xR[i] < DBX ? xs[i] : xR[i]; skygge(k, i, x, 262 + (i % 2) * 10, s, x < DBX ? 0.05 : -0.05, hop(t, 16.55 + (i % 4) * 0.06, 16.95 + (i % 4) * 0.06) * 18); if (i === hero) k.mark(i, x, 262 - s * 1.18); }
}

// ---------------------------------------------------------------- «Bare hyggelig.»
function svaret(k) {
  const { t, c, n } = k, hero = n - 1, s = n > 6 ? 52 : n > 3 ? 64 : 76, hold = ramp(t, STILLE + 0.1, 19.5), sagt = t > SVAR, cry = ramp(t, GRAAT, GRAAT + 0.2), M = 6, H = M + 460, frem = ramp(t, STILLE + 0.25, SVAR - 0.2, ease.innut) * (1 - ramp(t, SVAR + 0.9, SVAR + 1.3)), klem = ramp(t, 21.75, 22.15, ease.innut);
  k.shake(GRAAT, 0.5, 6); k.cam(...key(t, [[STILLE, [0, 14, 0.9]], [SVAR - 0.1, [0, -34, 1.24]], [SVAR + 1.0, [0, -34, 1.26]], [21.1, [0, 24, 0.95]], [GRAAT + 0.3, [0, 30, 0.9], ease.sprett], [HJEM, [0, 26, 0.93], ease.jevn]]));
  hvelv(k, 'gull', 'gull', 0, -330, 240); for (const [x, y, w, q] of [[-350, -110, 230, 1], [370, -40, 220, 2], [-190, -206, 130, 3]]) sky(c, x + (t - STILLE) * 4, y, w, 'gull', q, { strek: 3 }); topp(c, -300, 190, 260, 150, 'gull', 4); topp(c, 390, 200, 300, 170, 'gull', 8); skyhav(k, 150, 'gull', { r: 56, seed: 5, strek: 3, shift: t * 5, fjes: 3 });
  const jaj = t > 21.02 ? 1 : 0; hotell(k, 0, H, { z: 1, lys: 1, tent: 1, skilt: sagt && t < 21.0 ? 0.5 + 0.5 * (Math.sin((t - SVAR) * 16) > 0 ? 1 : 0.4) : 1, apen: cry > 0 ? 0.62 + 0.3 * Math.sin(t * 14) : 1.08, look: jaj && !cry ? [0, -0.2] : [0, -1], brow: cry ? -1.1 : jaj ? 0.1 : -0.7, smil: cry ? 0.6 + 0.3 * Math.sin(t * 17) : 0.35, prat: cry > 0, kinn: 1, pust: hold * 1.5 * (1 - ramp(t, SVAR + 1, SVAR + 1.4)) + cry * Math.sin(t * 17) * 0.9, vri: cry * Math.sin(t * 13) * 0.35, tarer: cry, istapp: cry * 0.7, kl: [9, 30], glans: 0.3 });
  if (hold > 0.2 && t < SVAR + 1.2) for (const d of [-1, 1]) disc(c, d * 160, H - 198, 34 * hold, '#FF9FB4', 4, 27 * hold); // holder pusten
  // istappene spruter
  if (cry > 0) for (let i = 0; i < 26; i++) { const d = i % 2 ? 1 : -1, u = ((t - GRAAT) * 0.95 + hash(i)) % 1, live = t - GRAAT - 0.0 > u / 0.95 - 0.001 || t > GRAAT + 1.05; if (!live) continue; const vx = d * (100 + hash(i + 7) * 310), x = d * 92 + vx * u, y = H - 262 - (330 + hash(i + 3) * 190) * u + 640 * u * u, a = Math.atan2(-(330 + hash(i + 3) * 190) + 1280 * u, vx) - Math.PI / 2; put(c, x, y, () => { const kant = '#3E7FB0'; c.beginPath(); if (i % 3) { c.moveTo(-7, -11); c.quadraticCurveTo(0, -17, 7, -11); c.quadraticCurveTo(4, 5, 0, 19); c.quadraticCurveTo(-4, 5, -7, -11); c.closePath(); fill(c, '#D4F2FD', 2.6); ink(c, 2.6, kant); line(c, 2.2, WH, -2.4, -7, -1, 3); } else { c.moveTo(0, -13); c.quadraticCurveTo(10, 3, 0, 9); c.quadraticCurveTo(-10, 3, 0, -13); c.closePath(); fill(c, '#8FDCF2'); ink(c, 2.6, kant); disc(c, -2.5, 2, 1.8, WH); } }, a, 1.75 - 0.4 * u); }
  if (cry > 0) { const sn = t > GRAAT + 0.45 && t < 22.2 ? Math.sin(t * 60) * 3 : 0; put(c, 208 + sn, H - 196, () => { poly(c, WH, 5, -36, -30, 30, -38, 40, 24, 2, 40, -34, 26); line(c, 3, PK, -24, -18, 20, -24); line(c, 3, PK, -24, 14, 22, 12); hanske(c, 26, 6, 0.95, { pose: 'grip', rot: -0.7, flip: 1 }); }, 0, cry); hanske(c, -216, H - 230 - Math.abs(Math.sin(t * 9)) * 22, 0.95 * cry, { rot: -0.4 + Math.sin(t * 11) * 0.3, flip: 1 }); }
  // alle lener seg fram. Ingen puster
  const xs = rundt({ ...k, size: s }, 0, { inn: 84, ut: 178, gap: 0.86 }), wait = t < SVAR + 0.95;
  const en = (i) => { const d = Math.sign(xs[i]) || 1, x = xs[i] * (1 - 0.13 * klem), up = t > 21.7 ? Math.abs(Math.sin(t * 8.5 + i * 1.3)) * 13 * klem : 0; k.snack(i, x, M + 8 + (i % 2) * 7 - up, { size: s, rot: -d * (0.24 * frem + 0.1 * klem), air: up > 6, mien: wait ? (t < 18.9 ? 'stirr' : i % 2 ? 'gisp' : 'knip') : t < GRAAT ? 'kos' : t < GRAAT + 0.4 ? 'gisp' : 'jubel', look: wait ? [-d * 0.95, -0.35] : t < GRAAT ? undefined : t < GRAAT + 0.4 ? [0, 1] : undefined }); };
  for (let i = 0; i < n; i++) if (i % 2) en(i); const gulp = hop(t, 19.26, 19.5);
  k.door(0, M + 12, { size: 128, mood: t < SVAR ? ['rort', 'stum', 0.4] : t < 21.05 ? 'rort' : t < GRAAT + 0.3 ? 'stum' : 'salig', look: t < 18.9 ? [0.1, -0.5] : t < SVAR ? [t < 19.25 ? -0.9 : 0.1, t < 19.25 ? 0.1 : -0.4] : t < 21.05 ? [0, 0.15] : [0, 1], skjerf: 1, talk: t > SVAR + 0.12 && t < SVAR + 1.35, squash: 1 - 0.07 * gulp + 0.06 * span(t, SVAR, SVAR + 1.2, 0.2), blush: 1, cap: 0.4 * gulp + hop(t, GRAAT, GRAAT + 0.4) * 0.8, tilt: klem * Math.sin(t * 6) * 0.05 });
  for (let i = 0; i < n; i++) if (i % 2 === 0) en(i); if (klem > 0) hearts(c, 0, M - 150, t, 21.75, 9, 15); varmt(k, 0, -20, 620, 0.2);
}

// ---------------------------------------------------------------- inne: alle sover, unntatt én
function inne(k) {
  const { t, c, n } = k, hero = n - 1, s = n > 6 ? 62 : 74, wake = ramp(t, VAAKEN, VAAKEN + 0.3), ray = ramp(t, STRAALE, STRAALE + 0.5), F = S.vegg + 46, HX1 = S.dor + 122, hy = F + 8;
  k.cam(...key(t, [[INNE, [S.bord.x, 4, 2.1]], [INNE + 0.12, [S.bord.x, 4, 1.9]], [VAAKEN - 0.1, [26, -28, 1.04]], [VAAKEN + 0.3, [50, -10, 1.16]], [STRAALE + 0.2, [92, 56, 1.72]], [36.45, [98, 60, 1.8], ease.jevn], [UT, [S.bord.x, -112, 2.7]]]));
  stua(k, { lys: 1, lights: 0.55 }); vinduet(k); star(c, S.tre, S.gulv + 14 + TOPP(S.treH) - 8, 27, t, { lit: 1, calm: k.calm });
  k.door(S.dor, S.vegg, { size: S.dorH, legs: 0, face: wake, mood: t < 35 ? 'glad' : ['glad', 'rort', ramp(t, 35, 35.6)], look: t < 34.95 ? [-0.7, 0.7] : t < STRAALE + 0.2 ? [0.2, 1] : [0.85, 1], star: 0.55 + 0.45 * ray, blush: 0.5 * wake, tear: 0 });
  // haugen. Alle lener seg på hverandre, og den siste ligger nærmest døra
  const rest = hero, a = Math.ceil(rest * 0.62), L = S.dor - 86 - s * 0.4, g = Math.min(s * 0.86, 300 / Math.max(1, a)), pust = (i) => 1 + 0.035 * Math.sin(t * 2.1 + i * 0.9);
  for (let j = rest - a - 1; j >= 0; j--) k.snack(a + j, L - g * (0.5 + j), F - s * 0.66, { size: s, rot: 0.14 - j * 0.05, mien: j % 2 ? 'sov' : 'kos', squash: pust(j + 3) });
  for (let j = a - 1; j >= 0; j--) k.snack(j, L - g * j, F + (j % 2) * 7, { size: s, rot: 0.16 - j * 0.04, mien: j % 2 ? 'kos' : 'sov', squash: pust(j) });
  k.snack(hero, HX1, hy, { size: s * 1.12, rot: -0.12, mien: ray > 0.6 ? 'kos' : 'sov', squash: pust(9) });
  // sola står i nøkkelhullet, og tegner et lite av lys på kinnet
  if (ray > 0) { const kx = S.dor, ky = S.vegg - S.dorH / 80 * 16.5, S1 = s * 1.12, opp = (71 - bodyOf(k.cast[hero].char).fy - 11) * S1 / 142, cx = HX1 - 21 * S1 * 0.9 / 128 - opp * 0.12, cy = hy - opp; lysende(c, () => { const g = c.createLinearGradient(kx, ky, cx, cy); g.addColorStop(0, `rgba(255,240,170,${0.75 * ray})`); g.addColorStop(1, `rgba(255,232,150,${0.35 * ray})`); poly(c, g, 0, kx - 3, ky - 5, kx + 3, ky + 9, cx - 5, cy + 13, cx + 5, cy - 12); lys(c, cx, cy, 30, '#FFE08A', 0.7 * ray); }); faded(c, ray, () => { c.fillStyle = '#FFF9D8'; c.beginPath(); c.arc(cx, cy - 3, 6, 0, TAU); c.fill(); poly(c, '#FFF9D8', 0, cx - 2.6, cy, cx + 2.6, cy, cx + 5, cy + 11, cx - 5, cy + 11); }); }
  if (t < 36.6) { zzz(c, n === 1 ? HX1 + 44 : L - g * Math.min(1, a - 1), F - s * (rest - a > 0 ? 1.9 : 1.25), t, 20); } if (ray > 0.6) hearts(c, HX1 + 10, hy - s * 1.3, t, STRAALE + 0.55, 3, 9);
  const v = k.view; faded(c, 0.16, () => { poly(c, '#FFE9A0', 0, -340, -196, -104, -196, 130, v.b, -250, v.b); }); varmt(k, -200, -60, 560, 0.24);
}
// Vinduet i stua, med morgen i. Gryta med nisselue sover ved ruta
function vinduet(k) {
  const { c, t } = k, x = S.bord.x, y = -196, w = 236, h = 168; c.save(); c.beginPath(); c.roundRect(x - w / 2, y, w, h, 6); c.clip(); const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#6FC0EC'); g.addColorStop(0.75, '#FFEBBE'); c.fillStyle = g; c.fillRect(x - w / 2, y, w, h);
  put(c, x + 78, y + h - 22, () => { hotell(k, 0, 0, { z: 0.2, lys: 1, tent: 0.4, apen: 0, smil: 1, glans: 0 }); }); c.fillStyle = '#FFF6E2'; c.beginPath(); c.moveTo(x - 130, y + h); c.quadraticCurveTo(x - 60, y + 104, x + 10, y + 136); c.quadraticCurveTo(x + 70, y + 126, x + 130, y + h); c.fill();
  put(c, x - 56, y + h + 12, () => { gryta(c, 0, 0, 1, t, 0, true); c.save(); c.translate(6, -118); c.beginPath(); c.moveTo(-34, 0); c.quadraticCurveTo(-18, -56, 38, -48); c.quadraticCurveTo(28, -22, 34, 0); c.closePath(); fill(c, RD, 5); box(c, -40, -9, 80, 18, 9, WH, 5); disc(c, 42, -44, 11, WH, 5); c.restore(); }, 0, 0.72); c.restore();
  c.beginPath(); c.roundRect(x - w / 2, y, w, h, 6); ink(c, 5); line(c, 8, '#FFDDA8', x, y + 4, x, y + h - 4); line(c, 8, '#FFDDA8', x - w / 2 + 4, y + h * 0.5, x + w / 2 - 4, y + h * 0.5);
}
