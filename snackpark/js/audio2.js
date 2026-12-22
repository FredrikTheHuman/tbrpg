// Lydene i verden 2: én slags for hver måte å dø på, i flere utgaver, så den hundrede også er morsom.
// Får verktøyene (tone, hiss, bell) fra audio.js. Navnet er hendelsen, med årsaken bak kolon når den har en.
//
// Musikken er «I Dovregubbens hall» av Edvard Grieg (1875, i det fri): lister seg av gårde, får det mer
// og mer travelt, og begynner på nytt når noen har glemt hvor fælt det var.

export function evilSounds({ tone: beep, hiss: blow, bell, pitch }) {
  const tone = (out, t, f, d, g, more) => beep(out, t, f, d, g * 1.7, more), hiss = (out, t, d, g, kind, f) => blow(out, t, d, g * 1.7, kind, f); // dødsfallene skal høres over musikken
  const turn = {}, pick = (k, n) => (turn[k] = ((turn[k] ?? -1) + 1) % n); // utgavene kommer etter tur
  const splash = (t, out) => { tone(out, t, 150, 0.2, 0.26, { to: 65 }); hiss(out, t, 0.32, 0.15, 'lowpass', 700); [0.16, 0.25, 0.37].forEach((d, i) => tone(out, t + d, 190 + i * 45, 0.07, 0.13, { to: 420 + i * 60 })); };
  const thump = (t, out, g = 0.42) => { tone(out, t, 130 * pitch(), 0.2, g, { to: 44, attack: 0.002 }); hiss(out, t, 0.12, g * 0.45, 'lowpass', 620); };
  const boing = (t, out, f, up, n = 7) => { for (let i = 0; i < n; i++) tone(out, t + i * 0.042, f * (1 + up * i / n) * (i % 2 ? 1.16 : 0.92), 0.055, 0.15 * (1 - i / n * 0.6), { type: 'triangle', attack: 0.004 }); };
  const leak = (t, out, f = 250, n = 11) => { for (let i = 0; i < n; i++) tone(out, t + i * 0.043, f * pitch() * (1 - i * 0.045) * (i % 2 ? 1.1 : 1), 0.037, 0.085, { type: 'sawtooth', attack: 0.004 }); hiss(out, t, 0.45, 0.05, 'bandpass', 1500); }; // luft ut av ballong
  const whistle = (t, out, a, b, d) => tone(out, t, a * pitch(), d, 0.13, { to: b, attack: 0.02 });
  const squash = (t, out, k) => {
    thump(t, out); hiss(out, t + 0.02, 0.1, 0.14, 'bandpass', 420);
    if (k === 0) boing(t + 0.22, out, 190 * pitch(), 0.9);
    else if (k === 1) [[220, 277, 330], [196, 247, 294]].forEach((c, i) => c.forEach(f => tone(out, t + 0.24 + i * 0.16, f, 0.14, 0.055, { type: 'square', attack: 0.02 }))); // trekkspill
    else whistle(t + 0.2, out, 480, 1150, 0.3);
  };
  const quack = (t, out, p = 1) => { tone(out, t, 460 * p, 0.09, 0.12, { type: 'sawtooth', to: 300 * p }); hiss(out, t, 0.06, 0.05, 'bandpass', 1300); };
  return {
    'die:pigg': (t, out) => { const k = pick('pigg', 3); tone(out, t, 1500, 0.05, 0.14, { type: 'triangle', to: 700, attack: 0.002 }); if (k === 0) leak(t + 0.04, out); else if (k === 1) { tone(out, t + 0.05, 560 * pitch(), 0.12, 0.16, { type: 'triangle', to: 760 }); tone(out, t + 0.17, 700 * pitch(), 0.22, 0.15, { type: 'triangle', to: 330 }); } else boing(t + 0.04, out, 330 * pitch(), 1.2); },
    'die:hammer': (t, out) => squash(t, out, pick('flat', 3)),
    'die:klem': (t, out) => squash(t, out, pick('flat', 3)),
    'die:ball': (t, out) => { thump(t, out, 0.36); [0, 0.13, 0.25, 0.36].forEach((d, i) => tone(out, t + 0.12 + d, (620 - i * 70) * pitch(), 0.08, 0.1, { type: 'triangle', to: 380 - i * 40 })); },
    'die:pinner': (t, out) => { [0, 0.07].forEach(d => { hiss(out, t + d, 0.035, 0.2, 'bandpass', 2400); tone(out, t + d, 1250, 0.035, 0.13, { type: 'square', to: 900, attack: 0.001 }); }); whistle(t + 0.13, out, 330, 1500, 0.36); if (pick('nam', 2)) [0.56, 0.68].forEach(d => tone(out, t + d, 170, 0.09, 0.14, { type: 'triangle', to: 110 })); },
    'die:istapp': (t, out) => { hiss(out, t, 0.12, 0.13, 'highpass', 5200); [2093, 2794, 3520, 2349].forEach((f, i) => tone(out, t + i * 0.035, f * pitch(), 0.22, 0.065, { attack: 0.002 })); const k = pick('is', 2); for (let i = 0; i < 6; i++) tone(out, t + 0.2 + i * 0.045, (k ? 300 : 420) * (i % 2 ? 1.12 : 1), 0.04, 0.09, { type: 'triangle' }); hiss(out, t + 0.5, 0.12, 0.12, 'highpass', 4200); },
    'die:ert': (t, out) => { tone(out, t, 900, 0.05, 0.2, { type: 'square', to: 190, attack: 0.001 }); if (pick('ert', 3) === 1) boing(t + 0.05, out, 520 * pitch(), -0.6, 8); else whistle(t + 0.06, out, 1350, 260, 0.52); },
    'die:dor': (t, out) => { [0, 0.12, 0.24].forEach(d => { hiss(out, t + d, 0.07, 0.24, 'bandpass', 1100); tone(out, t + d, 210, 0.05, 0.16, { type: 'square', to: 120, attack: 0.002 }); }); tone(out, t + 0.42, 320, 0.12, 0.2, { to: 105 }); const f = [88, 72, 104][pick('rap', 3)]; for (let i = 0; i < 6; i++) tone(out, t + 0.66 + i * 0.035, f * (1 - i * 0.03) * (i % 2 ? 1.2 : 1), 0.04, 0.11, { type: 'sawtooth' }); },
    'fall:sjokolade': (t, out) => { whistle(t, out, 520, 160, 0.2); splash(t + 0.14, out); },
    'fall:tidevann': (t, out) => { splash(t, out); [0.45, 0.56, 0.7].forEach((d, i) => tone(out, t + d, 150 + i * 30, 0.09, 0.14, { to: 330 })); },
    'fall:gulv': (t, out) => { if (pick('gulv', 2)) quack(t, out, 1.5); whistle(t + 0.05, out, 1250, 230, 0.36); splash(t + 0.36, out); },
    'ring:ny': (t, out) => { [79, 76].forEach((m, i) => bell(out, t + i * 0.09, m, 0.3, 0.1)); quack(t + 0.24, out); quack(t + 0.38, out, 1.12); },
    'ring:sprakk': (t, out) => { hiss(out, t, 0.05, 0.3, 'highpass', 900); quack(t + 0.05, out, 1.35); leak(t + 0.12, out, 420, 9); },
    warn: (t, out) => [0, 0.075].forEach(d => tone(out, t + d, 1250, 0.035, 0.085, { type: 'square', attack: 0.002 })),
    snap: (t, out) => { tone(out, t, 1900 * pitch(), 0.09, 0.075, { type: 'triangle', to: 3300, attack: 0.002 }); hiss(out, t, 0.05, 0.07, 'highpass', 3600); },
    slam: (t, out) => thump(t, out, 0.24),
    spring: (t, out) => boing(t, out, 210 * pitch(), 1.6, 8),
    flee: (t, out) => { for (let i = 0; i < 9; i++) hiss(out, t + i * 0.055, 0.03, 0.12, 'bandpass', i % 2 ? 900 : 1300); [880, 1047, 880].forEach((f, i) => tone(out, t + 0.05 + i * 0.1, f, 0.08, 0.085, { type: 'triangle', to: f * 1.12 })); },
    lykt: (t, out) => [72, 79, 84].forEach((m, i) => bell(out, t + i * 0.075, m, 0.5, 0.13)),
  };
}

// ---------- musikken ----------
const A = [59, 61, 62, 64, 66, 62, 66, 0, 65, 61, 65, 0, 64, 60, 64, 0, 59, 61, 62, 64, 66, 62, 66, 71, 69, 66, 62, 66, 69, 0, 0, 0];
const B = [66, 68, 70, 71, 73, 70, 73, 0, 74, 70, 74, 0, 73, 70, 73, 0, 66, 68, 70, 71, 73, 70, 73, 0, 74, 70, 74, 0, 73, 0, 0, 0];
const PARTS = [[A, 0, 0.215], [A, 0, 0.21], [B, 0, 0.2], [B, 0, 0.19], [A, 12, 0.18], [A, 12, 0.17], [B, 0, 0.158], [B, 0, 0.15], [A, 12, 0.142], [A, 12, 0.134]];
export const LAIR = [], LAIR_STEP = [];
PARTS.forEach(([notes, up, step], n) => notes.forEach((m, i) => {
  const at = [], minor = notes === A;
  if (m) at.push(['p', m + up]); if (m && n > 3) at.push(['q', m + up - 12]);
  if (i % 4 === 0) at.push(['b', (minor ? [35, 42] : [42, 37])[i / 4 % 2] + 12]);
  if (i % 4 === 2 && n > 1) at.push(['c', minor ? [59, 62, 66] : [58, 61, 66]]);
  if (n > 5 && i % 2) at.push(['j', n > 7 ? 1 : 0.6]);
  LAIR.push(at); LAIR_STEP.push(step);
}));
[[['b', 47], ['c', [59, 62, 66]]], [], [['b', 42], ['c', [58, 61, 66]]], [], [['b', 35], ['c', [59, 62, 66, 71]]], ...Array(9).fill([])].forEach(s => { LAIR.push(s); LAIR_STEP.push(0.17); }); // tre dunk, og stille
export function playLair(i, at, out, { tone, hiss, freq }) {
  for (const [k, a] of LAIR[i % LAIR.length]) {
    if (k === 'p') { tone(out, at, freq(a), 0.2, 0.3, { type: 'triangle', attack: 0.004 }); tone(out, at, freq(a) * 2, 0.09, 0.08, { attack: 0.003 }); } // fele, plukket
    else if (k === 'q') tone(out, at, freq(a), 0.15, 0.13, { type: 'triangle' });
    else if (k === 'b') tone(out, at, freq(a), 0.3, 0.34, { type: 'triangle', attack: 0.006 });
    else if (k === 'c') a.forEach(m => tone(out, at, freq(m), 0.11, 0.065, { type: 'triangle', attack: 0.004 }));
    else hiss(out, at, 0.04, 0.04 * a, 'highpass', 6500);
  }
}

// <kart> skrives av sound/lag.py: størrelsen på hver del av fila, og så navn, start og lengde i millisekunder for det som er i den
export const SPRITE = { parts: [54648, 51408, 55728, 51624, 51048, 51192, 52092, 44532], map: `
hopp0/0 200 273, hopp0/1 518 249, hopp1/0 812 260, hopp1/1 1117 274, hopp2/0 1436 249, hopp2/1 1730 250, hopp3/0 2025 191, hopp3/1 2261 192,
hopp4/0 2498 255, hopp4/1 2798 249, hopp5/0 3092 369, hopp5/1 3506 400, hopp6/0 3951 269, hopp6/1 4265 250, hopp7/0 4560 297, hopp7/1 4902 296,
hopp8/0 5243 283, hopp8/1 5571 289, hopp9/0 5905 230, hopp9/1 6180 245, hopp10/0 6470 317, hopp10/1 6832 296, hopp11/0 7173 302, hopp11/1 7520 325,
land_a/0 7890 132, land_a/1 8067 136, land_a/2 8248 127, land_b/0 8420 167, land_b/1 8632 218, land_c/0 8895 366, land_c/1 9306 353, hode/0 9704 232,
hode/1 9981 350, hode/2 10376 292, knapp/0 10713 475, knapp/1 11233 475
|
nokkel 200 852, dor 1097 1201, inn 2343 437, dytt/0 2825 346, dytt/1 3216 349, dytt/2 3610 332, dytt/3 3987 343, dunk 4375 398, heis 4818 671,
pling 5534 720, flaate 6299 564, plask/0 6908 377, plask/1 7330 457, plask/2 7832 467, blub/0 8344 679, blub/1 9068 636, blub/2 9749 851
|
seier 200 2638, pris 2883 1703, med 4631 503, ut 5179 462, trykk/0 5686 117, trykk/1 5848 130, tell 6023 273, tell_ferdig 6341 440, varsel/0 6826 215,
varsel/1 7086 212, klikk/0 7343 158, klikk/1 7546 155, smell/0 7746 355, smell/1 8146 345, sprett/0 8536 524, sprett/1 9105 529, doraflykt/0 9679 645
|
doraflykt/1 200 658, lykt 903 954, nyring/0 1902 619, nyring/1 2566 700, ringsprakk/0 3311 768, ringsprakk/1 4124 670, pigg/0 4839 1016, pigg/1 5900 657,
pigg/2 6602 877, pigg/3 7524 671, hammer/0 8240 874, hammer/1 9159 1202
|
hammer/2 200 1062, hammer/3 1307 1004, klem/0 2356 750, klem/1 3151 707, klem/2 3903 690, riskule/0 4638 865, riskule/1 5548 826, riskule/2 6419 718,
pinner/0 7182 949, pinner/1 8176 1112, pinner/2 9333 1114
|
istapp/0 200 760, istapp/1 1005 1216, istapp/2 2266 887, ert/0 3198 951, ert/1 4194 719, ert/2 4958 892, spist/0 5895 1035, spist/1 6975 990,
spist/2 8010 1460
|
spist/3 200 962, bad/0 1207 1101, bad/1 2353 950, bad/2 3348 906, flo/0 4299 971, flo/1 5315 1399, flo/2 6759 926, gulv/0 7730 1222, gulv/1 8997 1081,
gulv/2 10123 1063
|
etter/0 200 692, etter/1 937 949, etter/2 1931 533, etter/3 2509 781, etter/4 3335 780, etter/5 4160 648, etter/6 4853 818, etter/7 5716 399,
trist 6160 1614, milepael 7819 1322` };
// </kart>
