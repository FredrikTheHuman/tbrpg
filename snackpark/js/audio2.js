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
export const SPRITE = { parts: [51840, 54456, 50808, 53424, 47472, 51480, 41952, 53616], map: `
hopp0/0 200 273, hopp0/1 518 248, hopp1/0 811 271, hopp1/1 1127 276, hopp2/0 1448 266, hopp2/1 1759 268, hopp3/0 2072 194, hopp3/1 2311 195,
hopp4/0 2551 257, hopp4/1 2853 246, hopp5/0 3144 367, hopp5/1 3556 403, hopp6/0 4004 267, hopp6/1 4316 248, hopp7/0 4609 298, hopp7/1 4952 301,
hopp8/0 5298 282, hopp8/1 5625 287, hopp9/0 5957 216, hopp9/1 6218 218, hopp10/0 6481 313, hopp10/1 6839 291, hopp11/0 7175 299, hopp11/1 7519 295,
land_a/0 7859 144, land_a/1 8048 140, land_a/2 8233 129, land_b/0 8407 177, land_b/1 8629 175, land_c/0 8849 370, land_c/1 9264 355, hode/0 9664 234,
hode/1 9943 356, hode/2 10344 292, knapp/0 10681 485, knapp/1 11211 485, nokkel 11741 851, dor 12637 1210
|
inn 200 433, dytt/0 678 356, dytt/1 1079 356, dytt/2 1480 344, dytt/3 1869 350, dunk 2264 344, heis 2653 670, pling 3368 712, flaate 4125 576,
plask/0 4746 382, plask/1 5173 456, plask/2 5674 467, blub/0 6186 675, blub/1 6906 624, blub/2 7575 844, seier 8464 2634, pris 11143 1700, med 12888 504
|
ut 200 456, trykk/0 701 114, trykk/1 860 131, tell 1036 272, tell_ferdig 1353 448, varsel/0 1846 317, varsel/1 2208 286, klikk/0 2539 159,
klikk/1 2743 161, smell/0 2949 311, smell/1 3305 295, sprett/0 3645 451, sprett/1 4141 465, doraflykt/0 4651 645, doraflykt/1 5341 656, lykt 6042 953,
nyring/0 7040 599, nyring/1 7684 698, ringsprakk/0 8427 758, ringsprakk/1 9230 663, pigg/0 9938 894, pigg/1 10877 655, pigg/2 11577 766,
pigg/3 12388 607
|
hammer/0 200 805, hammer/1 1050 923, hammer/2 2018 1016, hammer/3 3079 879, klem/0 4003 710, klem/1 4758 654, klem/2 5457 626, riskule/0 6128 793,
riskule/1 6966 791, riskule/2 7802 690, pinner/0 8537 838, pinner/1 9420 937, pinner/2 10402 858, istapp/0 11305 859, istapp/1 12209 1254
|
istapp/2 200 789, ert/0 1034 851, ert/1 1930 656, ert/2 2631 861, spist/0 3537 856, spist/1 4438 930, spist/2 5413 1171, spist/3 6629 853,
bad/0 7527 975, bad/1 8547 844, bad/2 9436 852, flo/0 10333 864, flo/1 11242 1246
|
flo/2 200 840, gulv/0 1085 1054, gulv/1 2184 952, gulv/2 3181 962, etter/0 4188 691, etter/1 4924 955, etter/2 5924 531, etter/3 6500 788,
etter/4 7333 780, etter/5 8158 654, etter/6 8857 819, etter/7 9721 398, trist 10164 1614, milepael 11823 1329
|
nam_stor 200 505, nam_liten 750 487, nam_te 1282 497, stor 1824 717, liten 2586 405, vanlig 3036 485, knekk 3566 397, lykta 4008 783, bytte 4836 708,
krok/0 5589 356, krok/1 5990 353, ombord/0 6388 384, ombord/1 6817 364, avgang 7226 647, bytt 7918 762, ball_hopp/0 8725 410, ball_hopp/1 9180 396,
ball_dunk/0 9621 320, ball_dunk/1 9986 324, ball_bom/0 10355 443, ball_bom/1 10843 429, ball_velt 11317 869
|
ball_plask 200 473, ball_framme 718 1216, telle 1979 255, naa 2279 802, trommeslag/0 3126 1065, trommeslag/1 4236 1067, glipp 5348 519,
nedtelling 5912 1755, rakett/0 7712 590, rakett/1 8347 560, rakett/2 8952 577, stjerner/0 9574 920, stjerner/1 10539 934, stjerner/2 11518 915` };
// </kart>
