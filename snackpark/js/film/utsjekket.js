// Film 7: alle har sjekket ut. Det har hotellet opplevd før.
//
//   ut        rett ut i en snøfonn, med natthue og sengehår
//   mørkt     vinduene slukker ett for ett, ovenfra. Det drypper fra takrenna, og dråpene fryser
//   øynene    de to siste vinduene
//   banker    døra vet hvordan det er å stå igjen. Den går tilbake alene, og banker på
//   ja        helt stille. Så ett vindu. Så alle på én gang, og snøen på taket går rett i hodet på den siste
//   videre    et hotell på tå
import { IN, WH, TAU, ease, ramp, span, key, hop, snow, disc, line, hearts, hash, clamp, mix, put, ink, fill, tone, fade, wipe } from './kit.js';
import { gloom, spray } from './hus.js';
import { lys, lysende, fokk } from './kveld.js';
import { hotell, hanske, fjell, skjerf, natthue, sengehaar, snohaug } from './hotell.js';

const NED = 3.2, OYNE = 6.2, STILLE = 9.2, BANK = [11.55, 11.95], BLI = 12.5, HVA = 15.2, ETT = 15.9, ALLE = 16.38, SKRED = 16.7, RYGG = 18, SLUTT = 21;
const HX = 214, HY = 104, Z = 0.7, BAKKE = 176;

export default {
  id: 'utsjekket', name: 'Bli med oss, da!', seconds: SLUTT, raw: true,
  lines: [
    { from: OYNE + 0.2, to: 9.1, by: 'hotell', text: 'Alle drar om morgenen.' },
    { from: BLI, to: HVA, by: 'dora', text: 'Bli med oss, da!' },
    { from: RYGG + 0.2, to: SLUTT - 0.1, by: 'dora', wide: 11, text: 'Da går vi helt til topps!', less: 'Sola kommer nok snart.' },
  ],
  sounds: [
    [0.28, 'smekk'], ...[0, 1, 2, 3, 4].map((i) => [0.4 + i * 0.12, 'svusj', { d: 0.3, hoy: 1.2 + i * 0.12 }]), ...[0, 1, 2, 3].map((i) => [1.0 + i * 0.17, 'poff']), [1.75, 'dunk'], [2.0, 'glitter'],
    ...Array.from({ length: 9 }, (_, i) => [3.3 + i * 0.27, 'tikk', { hoy: 1.2 - i * 0.07 }]), ...[3.9, 4.6, 5.2, 5.7].map((q, i) => [q, 'drypp', { hoy: 1 - i * 0.06 }]), [5.95, 'slukk'],
    [6.5, 'klokke', { m: 81, g: 0.8 }], [6.8, 'klokke', { m: 76, g: 0.8 }], [7.9, 'drypp', { hoy: 0.8 }],
    ...[10.1, 10.32, 10.54, 10.76, 10.98, 11.2].map((q, i) => [q, 'tass', { hoy: 0.85 + (i % 2) * 0.1 }]), [BANK[0], 'dunk'], [BANK[1], 'dunk'],
    [ETT, 'klokke', { m: 79 }], [ALLE, 'varm'], [ALLE, 'smekk'], [ALLE + 0.05, 'klokke', { m: 79 }], [ALLE + 0.2, 'klokke', { m: 84 }], [SKRED, 'svusj', { d: 0.4, hoy: 0.6 }], [SKRED + 0.32, 'poff'], [SKRED + 0.36, 'dunk'], [17.2, 'plopp', { hoy: 1.4 }],
    ...Array.from({ length: 6 }, (_, i) => [18.3 + i * 0.42, 'tass', { hoy: 0.55 + (i % 2) * 0.08 }]), [19.2, 'knirkmyk'], [20.0, 'glitter'],
  ],
  draw(k) {
    const { t } = k; if (t < OYNE || (t >= STILLE && t < RYGG)) yard(k); else if (t < STILLE) eyes(k); else ridge(k);
    fade(k, 1 - ramp(t, 0, 0.35, ease.jevn)); fade(k, span(t, OYNE - 0.17, OYNE + 0.2, 0.16), IN); fade(k, span(t, STILLE - 0.17, STILLE + 0.2, 0.16), IN); wipe(k, ramp(t, RYGG - 0.36, RYGG + 0.36, ease.jevn), '#E9EEFA'); fade(k, ramp(t, SLUTT - 0.45, SLUTT - 0.03, ease.jevn));
  },
};

// Vinduene i den rekkefølgen de slukker: ovenfra og ned. Øynene er sist
const OFF = { rute: [3.25, 3.4, 4.0, 4.15, 4.6, 4.75, 5.45, 5.6], smil: [4.95, 5.0, 5.05, 5.1, 5.15, 5.2, 5.25, 5.3, 5.35] };
export const tuster = (k, i, x, y, size, o = {}) => { const { t } = k, char = k.cast[i].char; k.snack(i, x, y, { size, hat: false, ...o }); sengehaar(k.c, char, x, y, size, t, i, o); natthue(k.c, char, x, y, size, t + i, { ...o, skeiv: (hash(i + 2) - 0.5) * 1.8 }); if (i === k.n - 1) skjerf(k.c, char, x, y, size, t, o); };

function yard(k) {
  const { t, c, n } = k, s = Math.min(k.size, n > 6 ? 58 : 74), hero = n - 1, late = t > STILLE, on = ramp(t, ALLE, ALLE + 0.1), one = ramp(t, ETT, ETT + 0.14), joy = ramp(t, ALLE + 0.1, ALLE + 0.35), dim = 1 - ramp(t, NED, OYNE - 0.2, ease.jevn), pop = hop(t, 0.26, 0.6);
  k.shake(1.72, 0.3, 4); k.shake(ALLE, 0.35, 5); k.shake(SKRED + 0.32, 0.3, 7);
  k.cam(...key(t, [[0, [70, -22, 1.12]], [1.2, [-20, -28, 1]], [NED, [-10, -30, 1]], [OYNE, [24, -34, 1.02]], [STILLE, [-20, -26, 1]], [10.4, [-10, -26, 1]], [BLI, [36, -8, 1.13]], [HVA, [46, -6, 1.16]], [ETT + 0.3, [52, -6, 1.18]], [ALLE + 0.2, [30, -28, 1.02], ease.sprett], [RYGG, [10, -26, 1.02]]])); fjell(k, { klart: 0.75, topp: [-250, -96] }); const v = k.view;
  c.beginPath(); c.moveTo(v.l, v.b); c.lineTo(v.l, 126); c.quadraticCurveTo(-160, 112, 0, HY); c.lineTo(v.r, HY); c.lineTo(v.r, v.b); c.closePath(); c.fillStyle = tone('#8B95C8', '#E3D9EC', late ? on : dim); c.fill();
  const tak = 1 - ramp(t, SKRED - 0.12, SKRED + 0.1), hopz = hop(t, ALLE, ALLE + 0.42), doorOpen = late ? 0 : Math.max(0, ramp(t, 0.22, 0.3) - ramp(t, 2.3, 2.9)), tent = (name, i) => { if (late) return Math.max(on, name === 'smil' && i === 6 ? one * (t < ALLE ? 0.85 + 0.15 * Math.sin(t * 30) : 1) : 0); const a = name === 'oye' ? 99 : OFF[name][i]; return 1 - ramp(t, a, a + 0.12); };
  hotell(k, HX, HY - hopz * 16, { z: Z, lys: late ? 0.1 + 0.9 * on : 0.16 + 0.84 * dim, tent, apen: late ? (t < ALLE ? 0.02 : 1.05) : 1 - 0.35 * ramp(t, 4.2, OYNE), look: late ? (t > ALLE ? [-0.7, 0.8] : [0, 0]) : [-0.8, 0.7], brow: late ? mix(-0.7, -0.3, on) : -0.2 - 0.5 * ramp(t, 3.4, 5), smil: late ? mix(-0.55, 1, ramp(t, ALLE, ALLE + 0.3, ease.sprett)) : mix(0.9, -0.55, ramp(t, 3.3, 4.8)), kinn: late ? on : dim, skilt: late ? on : 1 - ramp(t, 3.6, 5.4), dor: doorOpen, pust: pop * 1.2 + hopz * 1.4 + (late && t < ALLE ? 0.25 * Math.sin(t * 2) : 0), vri: joy * Math.sin(t * 13) * 0.8, tak, istapp: late ? 1 - ramp(t, ALLE, ALLE + 0.15) : ramp(t, 4, OYNE), tarer: late ? 1 - ramp(t, ALLE, ALLE + 0.15) : ramp(t, 5, OYNE + 0.3) * 0.7, kl: [5, 30] });
  if (!late) for (let i = 0; i < 9; i++) { const q = (t - 3.7 - i * 0.24) / 0.5; if (q > 0 && q < 1) { const x = HX - 130 + ((i * 97) % 260), y = HY - 238 + q * q * 232; disc(c, x, y, 3.4, '#BFEAFB', 2.2, 5); } } // drypp fra takrenna
  if (joy > 0) { hearts(c, HX, HY - 230, t, ALLE + 0.1, 12, 14); for (const d of [-1, 1]) hanske(c, HX + d * 178, HY - 130 - 40 * joy - Math.abs(Math.sin(t * 9)) * 10, 0.95 * joy, { rot: d * 0.4 + Math.sin(t * 12) * 0.3, flip: -d }); }
  // fonna de lander i, og sporene i den
  c.beginPath(); c.moveTo(v.l, v.b + 20); c.lineTo(v.l, BAKKE - 6); c.quadraticCurveTo(-330, BAKKE - 34, -200, BAKKE - 20); c.quadraticCurveTo(-40, BAKKE - 32, 80, BAKKE - 14); c.quadraticCurveTo(230, BAKKE - 6, v.r, BAKKE - 18); c.lineTo(v.r, v.b + 20); c.closePath(); { const g = c.createLinearGradient(0, 130, 0, 290), q = late ? on : dim; g.addColorStop(0, tone('#AEB8E2', '#F6EDF2', q)); g.addColorStop(1, tone('#7C88C2', '#CDBBDA', q)); c.fillStyle = g; c.fill(); ink(c, 5); }
  if (doorOpen > 0 || on > 0) lysende(c, () => lys(c, HX - 60, HY + 50, 240, '#FFB45E', 0.4 * Math.max(doorOpen, on), 80));
  const xs = k.row(-86, { gap: 1.0, max: 316 }), near = Math.max(34, 44 - xs[n - 1]), DX0 = -86 - Math.max(xs[n - 1] + 86, 0) - s * 0.5 - 62, DX1 = HX - 82;
  // de andre. Hopper og roper helt til de ser seg tilbake
  const quiet = (i) => STILLE + 0.35 + hash(i + 4) * 0.5, land = (i) => 0.34 + (hero - i) * Math.min(0.17, 1.0 / n), draw = (i) => {
    const a = land(i), q = clamp((t - a) / 0.62), back = ramp(t, BLI + 0.1 + (hero - i) * 0.05, BLI + 1.3 + (hero - i) * 0.05), to = xs[i] + back * near, y1 = BAKKE + 22 + (i % 2) * 12; if (q <= 0) return; const x = mix(HX, to, q), y = mix(HY - 26, y1, q * q) - Math.sin(q * Math.PI) * 118, size = s * mix(0.62, 1, q);
    const cheer = q >= 1 && t > a + 1.05 && t < quiet(i) ? 1 : 0, beat = cheer * Math.max(0, Math.sin(t * 9.5 + i * 1.7)) * 15 * (t < OYNE ? 1 : 1 - ramp(t, STILLE, quiet(i))), stuck = q >= 1 ? 1 - ramp(t, a + 0.85, a + 1.05, ease.sprett) : 0, hit = i === hero ? ramp(t, SKRED + 0.28, SKRED + 0.34) : 0, end = joy * (i === hero ? 0 : 1) * Math.max(0, Math.sin(t * 11 + i)) * 12;
    const mien = q < 1 ? 'gisp' : stuck > 0.3 ? 'svimmel' : t < quiet(i) ? 'jubel' : t < 10.15 ? 'stirr' : t < 11.4 ? 'stirr' : t < HVA ? (i % 3 ? 'stirr' : 'trist') : t < ETT + 0.05 ? 'knip' : t < ALLE ? 'gisp' : 'jubel', look = q < 1 || t < quiet(i) ? undefined : t < 10.05 ? [(i % 2 ? -1 : 1) * (t < 9.95 ? 0.9 : 0.4), 0] : t < 11.3 ? [clamp((doorX() - x) / 120, -1, 1), 0] : t < ALLE ? [0.95, -0.25] : undefined;
    tuster(k, i, x, y - beat - end - stuck * -10, size, { mien, look, rot: q < 1 ? (1 - q) * -5.5 + (i % 2 ? 0.5 : -0.5) * q : stuck * (i % 2 ? 0.5 : -0.5), air: q < 1 || beat > 5, squash: 1 - 0.14 * hop(t, a + 0.62, a + 0.9) - 0.42 * hit * (1 - ramp(t, 17.16, 17.38, ease.sprett)), moving: back > 0 && back < 1, face: back > 0 && back < 1 ? 1 : 0 });
    if (q >= 1) { fokk(c, to, y1 + 4, (t - a - 0.62) / 0.55, 52, '#F6F4FF', 1.4); if (stuck > 0) mound(c, to, y1 + 8, s * 0.95, 17 * stuck); }
  };
  const doorX = () => { const u = ramp(t, 10.0, 11.38, ease.innut); return mix(DX0, DX1, u); }, u = ramp(t, 10.0, 11.38, ease.innut), away = t > 10 && t < 11.4, dq = clamp((t - 0.95 - Math.min(0.17, 1 / n) * hero * 0.5) / 0.7), knock = Math.max(hop(t, BANK[0] - 0.2, BANK[0] + 0.06), hop(t, BANK[1] - 0.2, BANK[1] + 0.06)), dy1 = BAKKE + 8, deep = u, dsize = mix(118, 90, deep);
  const lander = 0.95 + Math.min(0.17, 1 / n) * hero * 0.5 + 0.7, dstuck = dq >= 1 ? 1 - ramp(t, lander + 0.5, lander + 0.75, ease.sprett) : 0, dcheer = dq >= 1 && t > lander + 0.75 && t < STILLE + 0.3 ? Math.max(0, Math.sin(t * 9.5 + 2)) * 12 : 0;
  const theDoor = () => { if (dq <= 0) return; const x = mix(mix(HX, DX0, dq), DX1, u) + knock * 20 - joy * 24, y = mix(mix(HY - 20, dy1, dq * dq) - Math.sin(dq * Math.PI) * 150, HY + 14, deep) - dcheer - joy * Math.abs(Math.sin(t * 10)) * 12, sad = ramp(t, STILLE + 0.5, STILLE + 0.9);
    k.door(x, y, { size: dq < 1 ? mix(84, 118, dq) : dsize, mood: dq < 1 ? 'redd' : dstuck > 0.3 ? 'redd' : t < STILLE + 0.5 ? 'salig' : t < BLI ? ['stum', 'lei', sad * 0.7] : t < ETT ? ['stum', 'rort', 0.5] : t < ALLE ? 'stum' : 'salig', look: t < STILLE + 0.4 ? [0.2, -0.2] : t < 10 ? [0.9, 0] : t < 11.4 ? [0.7, 0.45] : t < BLI + 0.1 ? [0.8, -0.2] : [0.7, -0.75], natt: 1, skjerf: 1, gait: away ? 'tass' : joy > 0 ? 'sta' : 'sta', way: 1, tilt: dq < 1 ? (1 - dq) * -6 : dstuck * -0.35 + knock * 0.2, talk: t > BLI && t < BLI + 1.6, squash: 1 - 0.1 * hop(t, lander, lander + 0.3) - 0.06 * hop(t, ALLE, ALLE + 0.3), cap: 0 });
    fokk(c, DX0, dy1 + 4, (t - lander) / 0.6, 78, '#F6F4FF', 1.5); if (dstuck > 0) mound(c, DX0, dy1 + 8, 62, 22 * dstuck); if (knock > 0.4) for (const a of [-0.5, 0, 0.5]) line(c, 4, WH, x + 44 + Math.cos(a) * 14, y - 64 + Math.sin(a) * 26, x + 44 + Math.cos(a) * 27, y - 64 + Math.sin(a) * 46); };
  if (deep > 0.3) theDoor(); for (let i = 0; i < n; i++) if (i % 2 === 0) draw(i); for (let i = 0; i < n; i++) if (i % 2) draw(i); if (deep <= 0.3) theDoor();
  // raset: hele taket på én gang, og det er alltid den siste som står der
  const fall = clamp((t - SKRED + 0.06) / 0.38), hx = xs[hero] + near, hy = BAKKE + 22 + (hero % 2) * 12, melt = ramp(t, 17.16, 17.38, ease.sprett);
  if (t > SKRED - 0.06 && fall < 1) { const x = mix(HX - 70, hx, fall), y = mix(HY - 262, hy - s * 0.5, fall * fall); put(c, x, y, () => blob(c, 74 - 10 * fall, 34 + fall * 10), -0.4 + fall * 0.5); for (let i = 0; i < 7; i++) disc(c, x + (hash(i) - 0.5) * 150, y - 16 - hash(i + 4) * 60, 5 + hash(i + 8) * 7, WH, 3); }
  if (t > SKRED + 0.3) { const h = mix(s * 1.02, s * 0.42, melt); put(c, hx, hy + 12, () => { c.beginPath(); c.moveTo(-s * 0.95, 0); c.quadraticCurveTo(-s * 0.8, -h * 0.75, -s * 0.34, -h * 0.9); c.quadraticCurveTo(0, -h * 1.12, s * 0.36, -h * 0.88); c.quadraticCurveTo(s * 0.84, -h * 0.7, s * 0.95, 0); c.closePath(); fill(c, '#FBFAFF', 5.5); }, 0, 1 + 0.12 * hop(t, SKRED + 0.3, SKRED + 0.6)); if (melt > 0) snohaug(c, k.cast[hero].char, hx, hy - 6, s, 1); if (melt < 0.2) for (const d of [-1, 1]) { disc(c, hx + d * s * 0.17, hy - s * 0.42, 6, IN, 0, (t % 0.7) < 0.1 ? 1.5 : 7); disc(c, hx + d * s * 0.17 + 2, hy - s * 0.42 - 2.4, 2, WH); } fokk(c, hx, hy + 6, (t - SKRED - 0.32) / 0.5, 116, '#FBFAFF', 2); }
  gloom(k, HX - 60, 40, 640, late ? 0.34 * (1 - on) : 0.3 * (1 - dim)); snow(k, { n: 60, wind: -20 });
}
const mound = (c, x, y, w, h) => { c.beginPath(); c.moveTo(x - w * 0.8, y + 8); c.quadraticCurveTo(x - w * 0.5, y - h, x, y - h * 1.1); c.quadraticCurveTo(x + w * 0.5, y - h, x + w * 0.8, y + 8); c.closePath(); fill(c, '#EEF0FB', 5); };
const blob = (c, w, h) => { c.beginPath(); c.moveTo(-w, 0); c.quadraticCurveTo(-w * 1.05, -h, -w * 0.4, -h); c.quadraticCurveTo(0, -h * 1.5, w * 0.42, -h); c.quadraticCurveTo(w * 1.08, -h * 0.9, w, 4); c.quadraticCurveTo(w * 0.6, h * 0.9, w * 0.2, h * 0.5); c.quadraticCurveTo(-w * 0.3, h, -w * 0.6, h * 0.5); c.quadraticCurveTo(-w, h * 0.6, -w, 0); c.closePath(); fill(c, '#FBFAFF', 5.5); };

// ---------------------------------------------------------------- de to siste vinduene
function eyes(k) {
  const { t, c } = k, z = 2.05, y = 596, blink = span(t, 7.55, 7.95, 0.14), low = ramp(t, 8.1, 8.7); k.cam(...key(t, [[OYNE, [0, 0, 1]], [STILLE, [0, -6, 1.1], ease.jevn]]));
  const v = k.view; c.fillStyle = '#1A1E4A'; c.fillRect(v.l, v.t, v.w, v.h);
  c.fillStyle = '#6F7AB4'; c.fillRect(v.l, y - 12, v.w, Math.max(0, v.b - y + 12)); // snøen under huset, når skjermen er høy nok til at den synes
  hotell(k, 0, y, { z, lys: 0.13, tent: (name) => (name === 'oye' ? 1 : 0), apen: 0.72 - 0.66 * blink - 0.3 * low, look: [t < 7.4 ? -0.8 : t < 7.75 ? mix(-0.8, 0.1, ramp(t, 7.4, 7.7)) : 0.1, mix(0.35, 0.95, low)], brow: -0.95, smil: -0.6, kinn: 0.12, skilt: 0, istapp: 1, tarer: 0.55 + 0.45 * ramp(t, 6.4, 8.8), pust: 0.4 * Math.sin(t * 1.9), kl: [5, 30] });
  for (const d of [-1, 1]) { const q = clamp((t - (d < 0 ? 7.8 : 8.35)) / 0.75), x = d * 78 * z - 12, y0 = y + (-268 + 62 + 40) * z; if (q > 0 && q < 1) disc(c, x, y0 + q * q * 260, 7, '#BFEAFB', 4, 10); }
  k.mark('hotell', 0, -126); gloom(k, 0, 30, 470, 0.45); snow(k, { n: 50, wind: -14, size: 1.5 });
}

// ---------------------------------------------------------------- ryggen: alle i en rekke, og et hotell på tå bakerst
function ridge(k) {
  const { t, c, n } = k, hero = n - 1, s = n > 6 ? 50 : 62, q = ramp(t, RYGG, SLUTT, ease.jevn), gry = k.more ? 0.12 : 0.35 + 0.65 * ramp(t, 18.6, 20.4), R = (x) => 148 - x * 0.07 + Math.sin(x * 0.012) * 7; if (!k.calm) k.shake(18.3, 2.4, 1.2);
  k.cam(key(t, [[RYGG, -34], [SLUTT, 30, ease.jevn]]), key(t, [[RYGG, -20], [19.6, -28], [SLUTT, -44]]), 1.02); fjell(k, { klart: 1, gry, topp: [372, -84], bunn: 92 }); const v = k.view;
  c.beginPath(); c.moveTo(v.l, v.b + 20); for (let x = v.l; x <= v.r + 20; x += 24) c.lineTo(x, R(x)); c.lineTo(v.r + 20, v.b + 20); c.closePath(); { const g = c.createLinearGradient(0, 130, 0, 290); g.addColorStop(0, '#C9CFEE'); g.addColorStop(1, '#7B84BE'); c.fillStyle = g; c.fill(); ink(c, 5); }
  c.fillStyle = 'rgba(93,106,168,.5)'; for (let i = 0; i < 22; i++) { const x = v.l + i * 30, big = x < -150 + q * 60; if (x > 200) break; c.beginPath(); c.ellipse(x, R(x) + (i % 2 ? 26 : 18), big ? 15 : 5, big ? 5 : 2.6, 0, 0, TAU); c.fill(); }
  const go = q * 58, HX2 = -298 + go, ga = (t - RYGG) * 7.5, step = Math.abs(Math.sin(ga)); hotell(k, HX2, R(HX2) + 8, { z: 0.64, lys: 1, bein: 1, ga, look: [0.8, -0.75], brow: -0.4, vri: Math.sin(ga) * 0.75, pust: step * 0.9, skilt: 1, tak: 0.35, kl: [5, 40] });
  hanske(c, HX2 + 152, R(HX2) - 176 + step * 6, 0.85, { rot: 0.5 + Math.sin(t * 5) * 0.14 }); hanske(c, HX2 - 152, R(HX2) - 176 + (1 - step) * 6, 0.85, { rot: -0.5 - Math.sin(t * 5 + 1) * 0.14, flip: -1 }); for (const d of [-1, 1]) spray(c, HX2 + d * 66, R(HX2) + 8, (t * 1.2 + (d > 0 ? 0.5 : 0)) % 1, 26, d);
  const gap = Math.min(s * 1.05, 270 / Math.max(1, n - 1)), X = (i) => 182 - s * 0.4 - i * gap + go;
  for (let i = hero; i >= 0; i--) { const x = X(i), beat = Math.abs(Math.sin(ga + i * 0.8)) * 5, up = t > 18.9 + i * 0.05; tuster(k, i, x, R(x) + 5 + (i % 2) * 5 - beat, s, { mien: up ? 'glad' : 'jubel', look: up ? [0.5, -1] : undefined, face: 1, moving: true, rot: up ? -0.07 : 0.03 }); if (i === hero) snohaug(c, k.cast[i].char, x, R(x) + (i % 2) * 5 - beat - 6, s, 0.7); }
  const DX = 248 + go; k.door(DX, R(DX) + 6, { size: 116, mood: 'salig', look: [0.5, -0.9], gait: 'tass', ph: ga, natt: 1, skjerf: 1, talk: t > 18.3 && t < 19.8, tilt: 0.02 });
  snow(k, { n: 40, wind: -14 });
}
