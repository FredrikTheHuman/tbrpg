// Lydene i filmene, laget i koden som de enkle lydene i audio.js. Hver er kort: hopper verten over filmen, er det stille med en gang.
//   I en film:   sounds: [[3.4, 'plopp', { hoy: 1.2 }], [8, 'spill', { type: 'land' }], ...tune(0.3, 0.3, [[72, 2]], 'dase')]
//   Tallet er sekunder ut i filmen. { alle: true } høres hos alle, ellers bare hos verten (ti telefoner i samme stue).
// note: { m: midi, d: lengde i sekunder, kind: 'dase' | 'bass' | 'fele' | 'orgel' | 'floyte' | 'plukk', g: styrke }
const NOTE = {
  dase: (a, t, m, d, g) => a.bell(a.out, t, m, Math.min(1.6, d + 0.5), 0.17 * g),
  plukk: (a, t, m, d, g) => { a.tone(a.out, t, a.freq(m), 0.16, 0.24 * g, { type: 'triangle', attack: 0.003 }); a.tone(a.out, t, a.freq(m) * 2, 0.07, 0.07 * g); },
  bass: (a, t, m, d, g) => a.tone(a.out, t, a.freq(m), Math.max(0.25, d), 0.26 * g, { type: 'triangle', attack: 0.012 }),
  fele: (a, t, m, d, g) => [0, 0.004, -0.004].forEach((q) => a.tone(a.out, t, a.freq(m) * (1 + q), d * 1.15, 0.05 * g, { type: 'sawtooth', attack: Math.min(0.12, d * 0.3) })),
  orgel: (a, t, m, d, g) => [1, 2, 3].forEach((q, i) => a.tone(a.out, t, a.freq(m) * q, d, [0.13, 0.06, 0.035][i] * g, { type: 'square', attack: 0.02 })),
  floyte: (a, t, m, d, g) => { a.tone(a.out, t, a.freq(m), d, 0.15 * g, { attack: 0.03 }); a.hiss(a.out, t, 0.08, 0.02 * g, 'bandpass', a.freq(m) * 2); },
};
export const LYDER = {
  note: (a, t, e) => (NOTE[e.kind] || NOTE.dase)(a, t, e.m, e.d || 0.4, e.g || 1),
  plopp: (a, t, e) => { const h = e.hoy || 1; a.tone(a.out, t, 260 * h, 0.12, 0.21, { to: 640 * h, attack: 0.018 }); },
  tass: (a, t, e) => { a.tone(a.out, t, 210 * (e.hoy || 1), 0.06, 0.13, { type: 'triangle', to: 120 }); a.hiss(a.out, t, 0.04, 0.03, 'lowpass', 1400); },
  svusj: (a, t, e) => { a.hiss(a.out, t, e.d || 0.4, 0.16, 'bandpass', 900 * (e.hoy || 1)); a.tone(a.out, t, 300, e.d || 0.4, 0.05, { to: 900 }); },
  smekk: (a, t) => { a.tone(a.out, t, 150, 0.16, 0.4, { to: 55 }); a.hiss(a.out, t, 0.09, 0.24, 'lowpass', 1800); a.tone(a.out, t + 0.02, 420, 0.05, 0.12, { type: 'square', to: 200 }); },
  knirk: (a, t) => { for (let i = 0; i < 7; i++) a.tone(a.out, t + i * 0.055, 170 + i * 26 + (i % 2) * 40, 0.05, 0.07, { type: 'sawtooth' }); },
  gulp: (a, t, e) => { const h = e.hoy || 1; a.tone(a.out, t, 340 * h, 0.1, 0.21, { to: 150 * h, attack: 0.018 }); a.tone(a.out, t + 0.12, 130 * h, 0.13, 0.23, { to: 300 * h, attack: 0.03 }); },
  dunk: (a, t) => { a.tone(a.out, t, 110, 0.32, 0.43, { to: 38, attack: 0.03 }); a.hiss(a.out, t, 0.2, 0.17, 'lowpass', 700); },
  snork: (a, t) => { a.tone(a.out, t, 78, 0.7, 0.09, { type: 'sawtooth', to: 104, attack: 0.25 }); a.hiss(a.out, t + 0.75, 0.55, 0.035, 'bandpass', 700); },
  tromme: (a, t, e) => { const g = e.g || 1; a.tone(a.out, t, 120 * (e.hoy || 1), 0.24, 0.39 * g, { to: 62, attack: 0.026 }); a.hiss(a.out, t, 0.05, 0.08 * g, 'lowpass', 1200); },
  poff: (a, t) => { a.hiss(a.out, t, 0.14, 0.12, 'lowpass', 900); a.tone(a.out, t, 240, 0.12, 0.1, { to: 90 }); },
  smell: (a, t, e) => { const g = e.g || 1; a.tone(a.out, t, 95, 0.7, 0.4 * g, { to: 34 }); a.hiss(a.out, t, 0.6, 0.18 * g, 'lowpass', 620); a.hiss(a.out, t + 0.18, 0.5, 0.05 * g, 'highpass', 4200); }, // fyrverkeri, langt borte
  hvin: (a, t, e) => { a.tone(a.out, t, 520, e.d || 1.2, 0.07, { to: 1750, attack: 0.1 }); a.hiss(a.out, t, e.d || 0.6, 0.04, 'highpass', 3000); },
  glitter: (a, t) => [84, 88, 91, 96, 100].forEach((m, i) => a.bell(a.out, t + i * 0.055, m, 0.6, 0.075)),
  slukk: (a, t) => { a.hiss(a.out, t, 0.35, 0.09, 'highpass', 2600); a.tone(a.out, t, 660, 0.4, 0.1, { type: 'triangle', to: 150 }); },
  bjeller: (a, t) => [0, 0.17, 0.34].forEach((q, i) => a.hiss(a.out, t + q, 0.07, i ? 0.08 : 0.11, 'highpass', 6500)),
  slurp: (a, t) => { a.tone(a.out, t, 160, 0.38, 0.2, { to: 880 }); a.tone(a.out, t + 0.4, 700, 0.07, 0.2, { type: 'triangle', to: 420 }); },
  varm: (a, t) => [60, 64, 67, 72, 76].forEach((m, i) => { a.tone(a.out, t + i * 0.05, a.freq(m), 1.5, 0.07, { type: 'triangle', attack: 0.05 }); }), // en god akkord
  // over skyene
  gjesp: (a, t, e) => { const h = e.hoy || 1; a.tone(a.out, t, 230 * h, 0.42, 0.13, { type: 'triangle', to: 430 * h, attack: 0.12 }); a.tone(a.out, t + 0.36, 420 * h, 0.55, 0.12, { type: 'triangle', to: 170 * h, attack: 0.05 }); a.hiss(a.out, t + 0.1, 0.7, 0.03, 'bandpass', 900 * h); },
  pust: (a, t, e) => { const h = e.hoy || 1; a.hiss(a.out, t, 0.42, 0.14, 'bandpass', 620 * h); a.tone(a.out, t, 170 * h, 0.4, 0.09, { to: 390 * h, attack: 0.16 }); }, // et hus som trekker pusten
  prrt: (a, t, e) => { const h = e.hoy || 1; for (let i = 0; i < 6; i++) a.tone(a.out, t + i * 0.048, (250 - i * 13 + (i % 2) * 34) * h, 0.05, 0.09, { type: 'triangle', attack: 0.008 }); a.hiss(a.out, t, 0.3, 0.04, 'lowpass', 800); }, // snyter seg
  fugl: (a, t, e) => { const h = e.hoy || 1; [[0, 1900, 2500], [0.13, 2300, 1900], [0.24, 2100, 2800]].forEach(([q, f, to]) => a.tone(a.out, t + q, f * h, 0.09, 0.045, { to: to * h, attack: 0.02 })); },
  // hotellet
  klokke: (a, t, e) => { const g = e.g || 1, f = a.freq(e.m || 79); [[1, 1.3, 0.15], [2, 0.8, 0.05], [2.76, 0.34, 0.03]].forEach(([q, d, v]) => a.tone(a.out, t, f * q, d, v * g, { type: q > 1 ? 'sine' : 'triangle' })); }, // stemmen til huset: messing, to toner opp eller to ned
  tikk: (a, t, e) => { const h = e.hoy || 1; a.tone(a.out, t, 520 * h, 0.05, 0.13, { type: 'triangle', to: 360 * h }); a.hiss(a.out, t, 0.03, 0.05, 'bandpass', 2000); }, // en bryter
  kost: (a, t, e) => { const h = e.hoy || 1, g = e.g || 1; a.hiss(a.out, t, 0.2, 0.21 * g, 'bandpass', 1100 * h); a.tone(a.out, t, 210 * h, 0.1, 0.05 * g, { to: 170 * h }); }, // en hanske som børster
  vind: (a, t, e) => { const h = e.hoy || 1; a.hiss(a.out, t, 1.15, 0.15, 'bandpass', 480 * h); a.tone(a.out, t, 330 * h, 1.1, 0.017, { to: 450 * h, attack: 0.3 }); }, // ett kast. Flere etter hverandre blir en storm
  drypp: (a, t, e) => { const h = e.hoy || 1; a.tone(a.out, t, 900 * h, 0.09, 0.1, { to: 1500 * h }); a.tone(a.out, t + 0.07, 1350 * h, 0.12, 0.035); }, // og så fryser den
  laas: (a, t, e) => { const g = e.g || 1; a.tone(a.out, t, 230, 0.05, 0.2 * g, { type: 'triangle', to: 150 }); a.hiss(a.out, t, 0.05, 0.09 * g, 'bandpass', 2300); a.bell(a.out, t + 0.03, e.m || 76, 0.5, 0.17 * g); },
  knirkmyk: (a, t) => { for (let i = 0; i < 5; i++) a.tone(a.out, t + i * 0.08, 150 + i * 17 + (i % 2) * 22, 0.09, 0.075, { type: 'triangle' }); },
};
export function filmSound(name, e, at, tools) { LYDER[name]?.(tools, at, e || {}); }
