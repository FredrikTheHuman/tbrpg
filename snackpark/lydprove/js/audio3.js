// Lydene og musikken på Nattmarkedet (verden 3). Her er de enkle utgavene, laget i koden. Opptakene ligger i sound/lyder.mp3.
// Navnet er hendelsen med «3:» foran, for flere av dem heter det samme som noe annet i verden 1 og 2.
//
// Musikken er en rolig markedsmelodi laget for spillet, på fem toner som i japanske folkeviser, og så
// «Glade jul» av Franz Xaver Gruber (1818, i det fri) på de samme instrumentene.

export function marketSounds({ tone, hiss, bell, pitch }) {
  const f = m => 440 * Math.pow(2, (m - 69) / 12);
  const pluck = (out, t, m, d = 0.4, g = 0.14) => { tone(out, t, f(m), d, g, { type: 'triangle', attack: 0.008 }); tone(out, t, f(m) * 2, d * 0.5, g * 0.3, { attack: 0.008 }); };
  const tap = (out, t, m, g = 0.15) => tone(out, t, f(m), 0.08, g, { type: 'triangle', attack: 0.005 });
  const drum = (out, t, g = 0.24) => { tone(out, t, 170, 0.3, g, { to: 78, attack: 0.018 }); tone(out, t, 340, 0.14, g * 0.4, { to: 220, attack: 0.014 }); };
  const row = (out, t, list, step, d, g) => list.forEach((m, i) => pluck(out, t + i * step, m, d, g));
  const nam = m => (t, out) => { hiss(out, t, 0.05, 0.08, 'bandpass', 1200); hiss(out, t + 0.1, 0.05, 0.06, 'bandpass', 1000); tone(out, t + 0.22, f(m), 0.2, 0.2, { type: 'triangle', to: f(m + 2), attack: 0.03 }); };
  return {
    '3:nam:stor': nam(63), '3:nam:liten': nam(74), '3:nam:te': nam(67),
    '3:stor': (t, out) => { tone(out, t, 420, 0.34, 0.15, { type: 'triangle', to: 190, attack: 0.03 }); tone(out, t + 0.33, 210, 0.2, 0.2, { to: 150, attack: 0.015 }); },
    '3:liten': (t, out) => { tone(out, t, 420, 0.2, 0.13, { type: 'triangle', to: 1150, attack: 0.02 }); pluck(out, t + 0.18, 86, 0.25, 0.09); },
    '3:vanlig': (t, out) => { tap(out, t, 76, 0.18); tap(out, t + 0.09, 71, 0.18); },
    '3:knekk': (t, out) => { hiss(out, t, 0.14, 0.14, 'bandpass', 1100); tap(out, t, 69, 0.2); tap(out, t + 0.08, 64, 0.2); },
    '3:lykta': (t, out) => row(out, t, [74, 79, 83], 0.09, 0.6, 0.12),
    '3:bytte': (t, out) => row(out, t, [79, 86, 81], 0.1, 0.35, 0.1),
    '3:krok': (t, out) => { tap(out, t, 76, 0.18); tone(out, t + 0.04, 390, 0.2, 0.1, { type: 'triangle', to: 380, attack: 0.04 }); },
    '3:ombord': (t, out) => { tap(out, t, 64); pluck(out, t + 0.07, 74, 0.2, 0.11); },
    '3:avgang': (t, out) => [[0, 0.14], [0.2, 0.42]].forEach(([d, l]) => [67, 71].forEach(m => tone(out, t + d, f(m), l, 0.1, { type: 'triangle', attack: 0.03 }))),
    '3:bytt': (t, out) => { row(out, t, [79, 74, 81, 76], 0.07, 0.16, 0.12); pluck(out, t + 0.28, 83, 0.5, 0.15); },
    '3:hopp': (t, out) => tone(out, t, 260 * pitch(), 0.24, 0.26, { type: 'triangle', to: 520 * pitch(), attack: 0.02 }),
    '3:dunk': (t, out) => tone(out, t, 390, 0.15, 0.26, { type: 'triangle', to: 260, attack: 0.012 }),
    '3:bom': (t, out) => { drum(out, t, 0.26); tone(out, t, 440, 0.12, 0.14, { type: 'triangle', to: 300, attack: 0.012 }); },
    '3:plask': (t, out) => { hiss(out, t, 0.22, 0.1, 'lowpass', 1000); [0, 0.1, 0.2].forEach((d, i) => tone(out, t + d, 330 + i * 60, 0.1, 0.2, { to: 560 + i * 80 })); },
    '3:velt': (t, out) => { tone(out, t, 720, 0.45, 0.12, { to: 300, attack: 0.03 }); [76, 72, 69, 64].forEach((m, i) => tap(out, t + 0.14 + i * 0.11, m, 0.12)); tone(out, t + 0.62, 230, 0.16, 0.16, { to: 150, attack: 0.012 }); },
    '3:framme': (t, out) => { row(out, t, [67, 71, 74, 79], 0.09, 0.6, 0.13); drum(out, t + 0.36, 0.16); },
    '3:tell': (t, out) => { tap(out, t, 74 + 2 * beat(t), 0.17); },
    '3:naa': (t, out) => { pluck(out, t, 86, 0.45, 0.17); pluck(out, t, 79, 0.45, 0.12); },
    '3:taiko': (t, out) => { drum(out, t, 0.32); row(out, t + 0.03, [67, 74, 79], 0.05, 0.7, 0.1); },
    '3:glipp': (t, out) => { tap(out, t, 74, 0.2); tap(out, t + 0.15, 70, 0.2); tone(out, t + 0.3, 390, 0.18, 0.18, { to: 180, attack: 0.02 }); },
    '3:nedtelling': (t, out) => { for (let i = 0; i < 12; i++) tone(out, t + i * 0.09, 150, 0.12, 0.05 + i * 0.01, { to: 95, attack: 0.01 }); row(out, t + 0.35, [62, 64, 67, 69, 71, 74, 76, 79], 0.08, 0.5, 0.08); },
    '3:rakett': (t, out) => { tone(out, t, 420 * pitch(), 0.5, 0.09, { to: 1150 * pitch(), attack: 0.05 }); hiss(out, t, 0.45, 0.02, 'bandpass', 1300); },
    '3:smell': (t, out) => { hiss(out, t, 0.3, 0.07, 'lowpass', 900); [91, 86, 83, 79, 86, 81].forEach((m, i) => bell(out, t + 0.04 + i * 0.07, m - (pitch() > 1.05 ? 5 : 0), 0.5, 0.075 - i * 0.008)); },
  };
}
// Tellingen på tromma stiger for hvert slag
let beats = 0, beatAt = -9;
export function beat(t) { beats = t - beatAt > 0 && t - beatAt < 1.3 ? Math.min(beats + 1, 4) : 0; beatAt = t; return beats; }

// ---------- musikken ----------
// [midi, lengde i åttendedeler], 0 = pause. Akkorder per takt.
const MARKET = [
  [74, 3], [76, 1], [74, 2], [71, 2], [69, 2], [71, 2], [74, 4], [76, 3], [79, 1], [76, 2], [74, 2], [71, 6], [0, 2],
  [74, 2], [76, 1], [74, 1], [71, 2], [69, 2], [67, 3], [69, 1], [71, 4], [69, 2], [71, 1], [69, 1], [67, 2], [64, 2], [67, 6], [0, 2],
  [79, 3], [81, 1], [79, 2], [76, 2], [74, 2], [76, 2], [79, 4], [81, 2], [79, 1], [76, 1], [74, 2], [71, 2], [74, 6], [0, 2],
  [76, 2], [79, 1], [76, 1], [74, 2], [71, 2], [69, 3], [71, 1], [74, 4], [71, 2], [69, 1], [67, 1], [64, 2], [69, 2], [67, 6], [0, 2],
];
const NIGHT = [
  [74, 3], [76, 1], [74, 2], [71, 6], [74, 3], [76, 1], [74, 2], [71, 6], [81, 4], [81, 2], [78, 6], [79, 4], [79, 2], [74, 6],
  [76, 4], [76, 2], [79, 3], [78, 1], [76, 2], [74, 3], [76, 1], [74, 2], [71, 6], [76, 4], [76, 2], [79, 3], [78, 1], [76, 2], [74, 3], [76, 1], [74, 2], [71, 6],
  [81, 4], [81, 2], [84, 3], [81, 1], [78, 2], [79, 6], [83, 6], [79, 2], [74, 2], [71, 2], [74, 3], [72, 1], [69, 2], [67, 12],
];
const CH = { G: [43, 62, 67, 71], C: [48, 60, 64, 67], D: [50, 62, 66, 69], E: [40, 59, 64, 67] };
export const FAIR = [], FAIR_STEP = [];
function add(notes, chords, bar, step) {
  const from = FAIR.length;
  for (const c of chords.split(' ')) for (let i = 0; i < bar; i++) {
    const [bass, ...tri] = CH[c], at = [];
    if (i === 0) at.push(['b', bass], ['d', 1]);
    if (i === bar - 2 && bar === 8) at.push(['d', 0.5]);
    if (i % 2 === 0) at.push(['k', tri[i / 2 % 3]]);
    if (i % 4 === 2 && bar === 8) at.push(['j', 1]);
    FAIR.push(at); FAIR_STEP.push(step);
  }
  let at = from;
  for (const [m, l] of notes) { if (m) FAIR[at].push(['m', m, l]); at += l; }
}
add(MARKET, 'G D C G G E D G C G C D C D E G', 8, 0.2);
add(NIGHT, 'G G G G D D G G C C G G C C G G D D G G G D G G', 6, 0.21);
for (let i = 0; i < 8; i++) { FAIR.push([]); FAIR_STEP.push(0.2); }

export function playFair(i, at, out, { tone, hiss, freq }) {
  for (const [k, a, b] of FAIR[i % FAIR.length]) {
    if (k === 'm') { tone(out, at, freq(a), Math.min(1.3, 0.35 + b * 0.18), 0.24, { type: 'triangle', attack: 0.01 }); tone(out, at, freq(a) * 2, 0.22, 0.05, { attack: 0.01 }); } // koto
    else if (k === 'k') tone(out, at, freq(a), 0.42, 0.075, { type: 'triangle', attack: 0.008 });
    else if (k === 'b') tone(out, at, freq(a), 0.7, 0.2, { type: 'triangle', attack: 0.02 });
    else if (k === 'd') tone(out, at, 150, 0.26, 0.15 * a, { to: 85, attack: 0.012 }); // en tromme langt unna
    else hiss(out, at, 0.06, 0.022 * a, 'highpass', 7000);
  }
}
