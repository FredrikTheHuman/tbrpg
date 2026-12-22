// Film 2: inn på det onde kjøkkenet.
//
// Døra gjemmer seg i et kjøkken som ser ut som et ansikt. Der inne er det flere som har øyne. Så kommer snacksene, og et skilt
// sier at alt er trygt. Alle sier «Etter deg!» til den bak, helt til den siste ikke har noen bak seg. Han dytter resten inn.
import { IN, YE, WH, ease, ramp, span, key, hop, squash, sign, bang, snow, sweat, speed, iris, mix, clamp, hash, tune, fade, line, glow } from './kit.js';
import { natt, moon } from './steder.js';
import { gloom, gluggen, shade, spray, mark, pil, lue } from './hus.js';
import { PORT, port, inMouth, rommet, hammer, planks, osa, osaFront } from './gryter.js';

const G = PORT.y, SX = 292; // SX: der skiltet står
// INNE: i mørket. LYS: komfyren går på. HER: snacksene kommer. SMELL: hammeren. NYTT: skilt nummer to. SVELG. DEG: «Etter deg!». DYTT. ALENE. HENT: øsa
const INNE = 3.3, LYS = 4.6, HER = 6.4, SKILT = 6.85, SMELL = 9.4, NYTT = 9.8, SVELG = 10.15, DEG = 10.4, DYTT = 13.05, ALENE = 14.05, HENT = 14.6, SLUTT = 15.7;

export default {
  id: 'kjokkenet', name: 'Inn på kjøkkenet', seconds: SLUTT, raw: true,
  lines: [
    { from: 0.5, to: 3.25, text: 'Døra gjemmer stjerna på kjøkkenet.' },
    { from: DEG, to: 12.95, by: 'forste', lift: 46, text: 'Etter deg!' },
  ],
  sounds: [
    ...[0.3, 0.45, 0.6, 0.75, 0.9, 1.05, 1.2].map((q, i) => [q, 'tass', { hoy: 1 + (i % 2) * 0.25 }]), [2.2, 'tass'], [2.45, 'tass'], [2.95, 'gulp', { hoy: 0.55 }],
    [3.65, 'note', { m: 45, d: 0.4, kind: 'bass' }], [3.95, 'note', { m: 46, d: 0.4, kind: 'bass' }], [4.2, 'note', { m: 51, d: 0.4, kind: 'bass' }], [LYS, 'svusj', { hoy: 0.6 }], ...tune(LYS + 0.05, 0.3, [[[45, 51, 57], 3]], 'orgel'), [5.05, 'dunk'], [5.6, 'plopp', { hoy: 1.8 }],
    [HER + 0.55, 'spill', { type: 'land' }], [SKILT, 'plopp', { hoy: 0.8 }], [8.2, 'knirk'], [SMELL, 'dunk'], [SMELL + 0.02, 'smekk'], [NYTT, 'plopp', { hoy: 1.1 }], [SVELG, 'gulp'], [SVELG + 0.09, 'gulp', { hoy: 1.3 }],
    ...[0, 1, 2, 3].map((i) => [DEG + 0.55 + i * 0.3, 'plopp', { hoy: 1.2 - i * 0.12 }]), [12.65, 'tass'], [12.8, 'tass'], [DYTT - 0.2, 'svusj', { d: 0.3 }], ...[0, 1, 2, 3].map((i) => [DYTT + i * 0.14, 'plopp', { hoy: 0.7 + i * 0.1 }]), [DYTT + 0.8, 'gulp', { hoy: 0.6 }], [HENT, 'svusj', { hoy: 1.2 }], [HENT + 0.35, 'slurp'], [HENT + 0.62, 'smekk'],
  ],
  draw(k) { const { t } = k; t < INNE ? hides(k) : t < HER ? inside(k) : outside(k); fade(k, 1 - ramp(t, 0, 0.5, ease.jevn)); },
};

function night(k) { natt(k, { base: G, maane: false }); moon(k, -330, -170, 34); }

// ---------------------------------------------------------------- døra gjemmer seg
function hides(k) {
  const { t, c } = k; k.shake(3, 0.3, 4); k.cam(...key(t, [[0, [-30, -12, 1]], [1.4, [-10, -12, 1.02]], [2.9, [40, -10, 1.12]], [3, [40, -14, 1.12]], [3.25, [50, -40, 1.2], ease.ut]])); night(k);
  const run = key(t, [[0.1, -640], [1.35, -52, ease.ut]]), q = ramp(t, 2.15, 2.85, ease.inn), x = mix(run, PORT.x + 6, ramp(t, 2.1, 2.7)), gulp = span(t, 2.86, 3.22, 0.12), running = t < 1.3;
  const doorNow = () => k.door(x, G + 10 - q * 26, { size: 152 * (1 - 0.34 * q), mood: t < 1.3 ? 'redd' : 'lur', look: t < 1.3 ? [-1, 0] : t < 2 ? [t < 1.75 ? -1 : 0.9, 0] : [0.8, 0], gait: running ? 'lop' : t > 2.1 ? 'tass' : 'sta', ph: t > 2.1 ? t * 12 : undefined, star: 1, squash: 1 + 0.13 * span(t, 2.05, 2.8, 0.2) - 0.14 * span(t, 1.28, 1.55, 0.1), cap: 0.5 * span(t, 1.28, 1.6, 0.12) });
  port(k, { sov: [1 - ramp(t, 3.02, 3.14), 1 - ramp(t, 3.02, 3.14)], look: [0, 0.2], bit: gulp, klem: 1 - 0.05 * gulp + 0.03 * span(t, 3.1, 3.3, 0.08), sint: ramp(t, 3.0, 3.15), inni: () => { if (q > 0.12) { glow(c, x, G - 50, 90 * (1 - q * 0.5), '255,214,90', 0.4); doorNow(); c.fillStyle = `rgba(22,11,32,${ramp(q, 0.45, 1) * 0.86})`; c.fillRect(PORT.x - 120, -90, 240, 260); } } });
  if (q <= 0.12) { shade(c, x, G + 12, 60, 0.2); if (running) { speed(c, x - 60, G, t, 1, 120); for (const z of [0, 0.5]) spray(c, x - 30, G + 12, (t * 2.4 + z) % 1, 40); } spray(c, x + 36, G + 12, (t - 1.25) / 0.5, 60, 1); doorNow(); }
  snow(k);
}

// ---------------------------------------------------------------- noen er hjemme
function inside(k) {
  const { t, c } = k, on = ramp(t, LYS, LYS + 0.16), near = ramp(t, 5.15, 6.3, ease.inn);
  k.shake(LYS, 0.35, 5); k.cam(...key(t, [[INNE, [0, 10, 1.3]], [LYS - 0.05, [0, 0, 1.18]], [LYS + 0.2, [0, -12, 0.99], ease.ut], [6.3, [0, 4, 1.07]]]));
  const from = [4.2, 3.95, 3.65, 4.05, 4.3, 4.42], shut = (i) => 1 - span(t, from[i] + 0.55 + i * 0.13, from[i] + 0.7 + i * 0.13, 0.06); // hvert par blunker én gang
  const x = key(t, [[INNE, -60], [3.7, 0, ease.jevn]]), stare = key(t, [[3.75, [0.3, 0]], [3.85, [-1, 0]], [4.05, [-1, 0]], [4.15, [1, -0.2]], [4.5, [1, -0.3]], [4.6, [0, 0]]]);
  const trick = ramp(t, 5.0, 5.1), jump = hop(t, LYS, LYS + 0.34), poke = span(t, 6.02, 6.3, 0.1);
  rommet(k, { on, eyes: (i) => ramp(t, from[i], from[i] + 0.12) * shut(i), target: [x, 40], inn: near });
  if (on < 1) glow(c, x, 110, 210, '255,205,100', 0.22 * (1 - on));
  shade(c, x, 192, 66 * (1 - jump * 0.3), 0.35 * on);
  k.door(x, 190 - jump * 42, { size: 164, mood: t < 3.8 ? 'lur' : ['lur', 'redd', ramp(t, 3.8, 4.2)], face: 1 - trick, legs: 1 - trick, look: stare, star: 1, gait: t < 3.7 ? 'tass' : 'sta', cap: jump * 1.1 + 0.2 * span(t, 5.02, 5.26, 0.1), squash: 1 + 0.1 * jump - 0.12 * span(t, 5.02, 5.22, 0.07) + (t > 5.3 ? 0.008 * Math.sin(t * 46) * (k.calm ? 0 : 1) : 0) - 0.05 * poke });
  gluggen(c, x, 190, 164, span(t, 5.55, 6.3, 0.12), key(t, [[5.55, 0], [5.75, -0.95], [5.95, -0.95], [6.08, 0.95]]));
  if (t > 4.9) sweat(c, x, 190 - 164, t, 66, 3);
  bang(c, x, 80, 104, (t - LYS) / 0.45);
  if (on > 0) gloom(k, -120, 40, 620, 0.42 * on, '20,6,30');
}

// ---------------------------------------------------------------- «Etter deg!»
function outside(k) {
  const { t, c, n } = k, last = n - 1, s = k.size;
  k.shake(SMELL, 0.4, 9); k.shake(DYTT + 0.82, 0.25, 4);
  k.cam(...key(t, [[HER, [-20, -26, 1.02]], [8, [0, -20, 1.06]], [SMELL, [10, -18, 1.08]], [SVELG - 0.2, [-8, 4, 1.09]], [12.2, [-16, 12, 1.1]], [12.7, [-22, 0, 1.04]], [DYTT + 0.3, [10, 0, 1.12]], [ALENE, [10, 0, 1.12]], [HENT + 0.2, [30, -26, 1.1]]]));
  night(k);
  const sly = span(t, 8.2, 9.05, 0.16), awake = ramp(t, ALENE + 0.05, ALENE + 0.2), chew = n === 1 ? 0 : span(t, DYTT + 0.08, ALENE - 0.02, 0.05) * Math.abs(Math.sin((t - DYTT) * 15)), full = span(t, HENT + 0.55, HENT + 0.95, 0.1);
  const gap = Math.min(s * 0.86, 300 / Math.max(1, last)), home = (i) => -52 - i * gap - (i === last && n > 1 ? 8 : 0), rowY = (i) => G + 14 - (n > 6 && i % 2 ? 17 : 0);
  // øsa: ut av munnen, bort til den siste, og hjem
  const alone = n === 1 ? key(t, [[12.75, home(0)], [ALENE + 0.3, home(0) - 190]]) : 0, lastX = n === 1 ? alone : key(t, [[12.25, home(last)], [12.75, home(last) - 74], [DYTT - 0.02, home(last) + 26, ease.inn], [DYTT + 0.75, -46, ease.ut]]);
  const reach = ramp(t, HENT - 0.18, HENT + 0.14, ease.ut), pull = ramp(t, HENT + 0.26, HENT + 0.6, ease.inn), out = reach * (1 - pull), bowl = [mix(PORT.x, lastX - 2, out), mix(40, G - 8, out) - Math.sin(out * Math.PI) * 26 * (1 - pull)];
  const gone = (i) => ramp(t, DYTT + 0.02 + i * Math.min(0.13, 0.5 / n), DYTT + 0.42 + i * Math.min(0.13, 0.5 / n), ease.jevn); // den første først, som dominobrikker
  const turnAt = (i) => DEG + 0.12 + (last ? i * 1.2 / last : 0); // når nummer i får det tilbake
  const snackAt = (i) => {
    const lone = i === last, inn = lone ? 0 : gone(i); if (inn >= 1 || (lone && pull >= 1)) return;
    const arrive = ramp(t, HER + i * 0.03, HER + 0.6 + i * 0.05, ease.ut), stop = HER + 0.5 + i * 0.05, o = { size: s, face: 1 }; let x = home(i), y = rowY(i), rot = 0;
    x -= (1 - arrive) * 560; o.moving = arrive < 0.93; o.mien = 'rop'; if (arrive >= 0.93) { rot = 0.2 * span(t, stop, stop + 0.4, 0.14); o.mien = 'stirr'; }
    const curious = span(t, 7.5, 9.3, 0.3); x += curious * (12 - i * 1.2); rot += curious * 0.07;
    if (t > 7.15) { o.mien = 'glad'; o.look = [1, -0.35]; if (t > 8.15 + i * 0.02 && t < 8.75) { o.mien = 'jubel'; y -= hop(t, 8.15 + i * 0.03, 8.4 + i * 0.03) * 14; } if (t > 9.12) { o.mien = 'gisp'; o.look = [1, -1]; } }
    if (t > SMELL) { const j = hop(t, SMELL, SMELL + 0.38 + (i % 3) * 0.03); y -= j * (46 - i * 1.6); o.air = j > 0.05; o.squash = squash(t, SMELL, SMELL + 0.4); o.mien = t < SMELL + 0.45 ? 'gisp' : 'mmm'; o.look = [1, -0.2]; rot = -0.12 * span(t, SMELL, SMELL + 0.6, 0.15); }
    if (t > SVELG - 0.1) { o.mien = 'svelg'; o.look = [0.4, 0]; o.squash = 1 - 0.13 * span(t, SVELG, SVELG + 0.16, 0.06) + 0.08 * span(t, SVELG + 0.14, SVELG + 0.32, 0.08); }
    if (t > DEG) { // den første snur seg til nummer to, som snur seg til nummer tre ...
      const turn = turnAt(i); o.mien = 'redd'; o.look = [0.9, 0];
      if (t > turn) { o.face = -1; o.look = [-0.95, 0]; o.mien = i === 0 && t < turn + 1.6 && Math.sin(t * 10) > 0 ? 'gisp' : lone ? 'mmm' : 'glad'; y -= hop(t, turn, turn + 0.22) * 14; rot = -0.08 * ramp(t, turn, turn + 0.2); }
      if (lone && t > turn + 0.4) { o.face = 0; o.look = [0, 0]; o.mien = 'stirr'; rot = 0; } // ingen bak meg
      if (lone && n > 1 && t > 12.2) { o.mien = t < 12.45 ? 'jubel' : 'knip'; o.face = 1; o.look = undefined; x = lastX; o.moving = t > 12.25 && t < DYTT + 0.1; rot = t < 12.75 ? -0.1 : 0.22 * (1 - ramp(t, DYTT, DYTT + 0.3)); o.squash = 1 - 0.12 * span(t, 12.66, 12.86, 0.07); }
      if (lone && n === 1 && t > 12.72) { o.mien = 'redd'; o.face = -1; o.look = [1, 0]; o.moving = t < ALENE + 0.3; x = lastX; } // da går vi bare stille hjem igjen
    }
    if (!lone && t > DYTT - 0.02) { // dyttet: snurrer inn i munnen
      const bump = 16 * ramp(t, DYTT - 0.02, DYTT + 0.07, ease.ut); x = mix(home(i) + bump, PORT.x + (i % 2 ? 18 : -14), inn); y = rowY(i) - hop(inn, 0, 1) * (62 + (i % 3) * 14) - inn * 20; rot = inn * 5.2 * (i % 2 ? 1 : 0.8); o.mien = 'gisp'; o.look = undefined; o.air = true; o.face = 1; o.size = s * (1 - 0.35 * inn);
    }
    if (lone && t > DYTT + 0.2) {
      if (n > 1) { rot = 0; o.moving = t < DYTT + 0.42; o.face = t < ALENE - 0.1 ? 1 : 0; o.mien = t < ALENE - 0.1 ? 'stirr' : 'jubel'; o.look = undefined; y -= hop(t, ALENE - 0.06, ALENE + 0.18) * 20; o.squash = squash(t, ALENE - 0.06, ALENE + 0.18); }
      if (t > HENT - 0.12) { o.mien = t < HENT + 0.16 ? 'stirr' : 'gisp'; o.moving = false; o.look = t < HENT + 0.16 ? [0.9, -0.7] : [0, 0]; }
      if (t > HENT + 0.14) { const up = ramp(t, HENT + 0.14, HENT + 0.26); x = mix(lastX, bowl[0], Math.max(up, pull)); y = mix(rowY(i), bowl[1] + 14, Math.max(up, pull)); rot = pull * 0.5; o.size = s * (1 - 0.3 * pull); o.air = true; o.hat = false; }
    }
    if (!o.air) shade(c, x, y + 1, s * 0.38, 0.2); else if (inn === 0 && !(lone && t > HENT)) shade(c, x, rowY(i) + 1, s * 0.3, 0.15);
    k.snack(i, x, y, { ...o, rot });
    if (t > DEG && t < DYTT && (i > 0 || n === 1)) pil(c, x - 4, y - s * 1.34 - 16, (t - turnAt(i) - 0.04) * (lone ? 1.5 : 1));
    if (lone && t > 12.15 && t < DYTT) mark(c, x + 4, y - s * 1.5, n > 1 ? '!' : '…', t - 12.24, s * 0.5);
    if (arrive < 0.95) spray(c, x - s * 0.2, rowY(i) + 2, (t * 2.8 + i * 0.3) % 1, 24); spray(c, x + s * 0.3, rowY(i) + 2, (t - stop + 0.15) / 0.45, 34, 1);
  };
  const inMouthNow = (i) => i !== last && gone(i) > 0.55, taken = pull > 0.62;
  port(k, { sov: [1 - awake, 1 - Math.max(sly * 0.85, awake)], look: t > ALENE ? [clamp((lastX - PORT.x) / 180, -1, 0), 0.9] : [-0.9, 0.7], bit: Math.max(chew * 0.55, full), klem: 1 - 0.035 * chew - 0.05 * full, sint: awake * (1 - 0.6 * full),
    inni: () => { for (let i = last - 1; i >= 0; i--) if (inMouthNow(i)) snackAt(i); if (out > 0.01 || pull > 0) { if (taken) { osa(c, PORT.x + 30, 0, bowl[0], bowl[1]); snackAt(last); osaFront(c, bowl[0], bowl[1]); } } else for (const [x, y, i] of [[-34, -8, 0], [38, 30, 1], [-10, 66, 2]]) if ((t + i * 1.3) % 3.2 > 0.14) for (const d of [-1, 1]) { c.fillStyle = YE; c.beginPath(); c.ellipse(PORT.x + x + d * 9, y, 5.5, 4, d * 0.5, 0, 7); c.fill(); } } });
  // skiltet, hammeren, og det nye skiltet
  if (t < SMELL) sign(c, SX, G + 8, 'Helt trygt!', { pop: ramp(t, SKILT, SKILT + 0.35, ease.sprett), high: 138, size: 28 });
  if (t > 8.95 && t < SMELL) shade(c, SX, G + 10, 96 * ramp(t, 8.95, SMELL), 0.34);
  planks(c, SX, G - 90, (t - SMELL) / 0.9);
  const ham = t < SMELL ? ramp(t, SMELL - 0.13, SMELL, ease.inn) : 1 - ramp(t, SMELL + 0.22, SMELL + 0.55, ease.inn); if (ham > 0.001) hammer(c, SX, G + 8 - (1 - ham) * 480, (1 - ham) * 0.25);
  bang(c, SX, G - 10, 120, (t - SMELL) / 0.45); spray(c, SX - 60, G + 8, (t - SMELL) / 0.6, 60); spray(c, SX + 60, G + 8, (t - SMELL) / 0.6, 60, 1);
  if (t > NYTT) sign(c, SX, G + 8, 'Nesten|helt trygt!', { pop: ramp(t, NYTT, NYTT + 0.35, ease.sprett), high: 138, size: 28, rot: -0.04 + (k.calm ? 0 : 1) * Math.sin(t * 20) * 0.03 * span(t, NYTT, NYTT + 0.7, 0.3) });
  // rekka. De bakerste i dybden først
  if (out > 0.01 && !taken) osa(c, PORT.x + 30, 0, bowl[0], bowl[1]);
  for (const odd of [1, 0]) for (let i = last; i >= 0; i--) if (i % 2 === odd && !inMouthNow(i) && !(i === last && taken)) snackAt(i);
  if (out > 0.01 && !taken) osaFront(c, bowl[0], bowl[1]);
  // lua blir hengende igjen i lufta, og daler
  const loose = HENT + 0.16; if (t > loose) { const f = clamp((t - loose - 0.12) / 0.7); lue(c, lastX + Math.sin(f * 9) * 14 * (1 - f), mix(rowY(last) - s * 0.86, G + 14, ease.innut(f)), s); }
  snow(k);
  iris(k, 1 - ramp(t, SLUTT - 0.42, SLUTT - 0.03, ease.jevn), mix(lastX, SX, 0.5), G - 40);
}
