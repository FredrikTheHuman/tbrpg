// Lyd laget helt i kode (WebAudio), ingen lydfiler.
//   audio.unlock()     kall fra første trykk (touchend/pointerup/click/keydown). Trygt å kalle hver gang.
//   audio.play(type)   jump land button key door fall win, og join tap leave til menyene,
//                      tally (et nytt navn på resultatlista) og award (tittelen til den med flest fall)
//   audio.music(true)  rolig julesløyfe, starter så snart lyden er låst opp
//   audio.muted        les eller sett, huskes til neste gang
// Med ti spillere kommer det mange like lyder tett: da blir hver av dem svakere og får litt ulik tone.
// Melodiene er i det fri: "Jingle Bells" (1857) og "Deck the Halls" (walisisk, 1500-tallet).

const STORE = 'snackpark-muted';
let ctx = null, master = null, fx = null, tune = null, noiseBuf = null;
let muted = false, wantMusic = false, timer = 0, nextAt = 0, pos = 0;
const lastPlay = {}, busy = {}; // busy: hvor tett den samme lyden har kommet i det siste
let pitch = 1, wobble = 0;
try { muted = localStorage.getItem(STORE) === '1'; } catch (e) { /* privat modus */ }

const freq = m => 440 * Math.pow(2, (m - 69) / 12);

// Bygger lydkjeden på en hvilken som helst kontekst, også en OfflineAudioContext i tester.
export function attach(context) {
  ctx = context;
  const limit = ctx.createDynamicsCompressor();
  limit.threshold.value = -14; limit.ratio.value = 6; limit.attack.value = 0.004; limit.release.value = 0.2;
  master = ctx.createGain(); master.gain.value = muted ? 0 : 0.9;
  fx = ctx.createGain(); fx.gain.value = 0.8;
  tune = ctx.createGain(); tune.gain.value = 0.42;
  fx.connect(master); tune.connect(master); master.connect(limit); limit.connect(ctx.destination);
  noiseBuf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.6), ctx.sampleRate);
  const d = noiseBuf.getChannelData(0); let seed = 7;
  for (let i = 0; i < d.length; i++) { seed = (seed * 16807) % 2147483647; d[i] = seed / 1073741824 - 1; }
}

function tone(out, at, f, dur, gain, { type = 'sine', to = 0, attack = 0.006 } = {}) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, at); if (to) o.frequency.exponentialRampToValueAtTime(to, at + dur);
  g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(gain, at + attack); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g); g.connect(out); o.start(at); o.stop(at + dur + 0.02);
}
function hiss(out, at, dur, gain, kind, f) {
  const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuf; b.type = kind; b.frequency.value = f; b.Q.value = 0.8;
  g.gain.setValueAtTime(gain, at); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  s.connect(b); b.connect(g); g.connect(out); s.start(at); s.stop(at + dur);
}
function bell(out, at, m, dur, gain) { // spilledåse
  const f = freq(m);
  tone(out, at, f, dur, gain, { type: 'triangle', attack: 0.004 });
  tone(out, at, f * 2, dur * 0.7, gain * 0.35, { attack: 0.003 });
  tone(out, at, f * 4.02, dur * 0.25, gain * 0.14, { attack: 0.002 });
}

const FX = {
  jump: (t, out) => tone(out, t, 330 * pitch, 0.17, 0.2, { type: 'triangle', to: 720 * pitch }),
  land: (t, out) => { tone(out, t, 170 * pitch, 0.09, 0.2, { to: 80 }); hiss(out, t, 0.06, 0.05, 'lowpass', 900); },
  button: t => { tone(fx, t, 520, 0.08, 0.2, { type: 'triangle' }); tone(fx, t + 0.07, 784, 0.16, 0.2, { type: 'triangle' }); },
  key: t => [76, 80, 83, 88].forEach((m, i) => bell(fx, t + i * 0.065, m, 0.5, 0.17)),
  door: t => [67, 72, 76].forEach((m, i) => bell(fx, t + i * 0.09, m, 0.6, 0.18)),
  fall: (t, out) => { tone(out, t, 420 * pitch, 0.3, 0.16, { to: 110 }); tone(out, t + 0.27, 150, 0.2, 0.26, { to: 65 }); hiss(out, t + 0.27, 0.3, 0.14, 'lowpass', 700); },
  win: t => {
    [[72, 0], [72, 0.14], [72, 0.28], [76, 0.42], [79, 0.62], [76, 0.8], [79, 0.94], [84, 1.12]].forEach(([m, d], i) => bell(fx, t + d, m, i === 7 ? 1.6 : 0.4, 0.22));
    [60, 64, 67].forEach(m => tone(fx, t + 1.12, freq(m), 1.5, 0.09, { type: 'triangle', attack: 0.02 }));
  },
  join: t => { bell(fx, t, 72, 0.35, 0.17); bell(fx, t + 0.09, 79, 0.45, 0.17); },
  leave: t => { bell(fx, t, 76, 0.35, 0.14); bell(fx, t + 0.1, 69, 0.45, 0.14); },
  tally: t => bell(fx, t, 79, 0.3, 0.13),
  award: t => { [0, 0.09, 0.18].forEach(d => tone(fx, t + d, 196, 0.09, 0.16, { type: 'triangle' })); [67, 71, 74, 79].forEach((m, i) => bell(fx, t + 0.3 + i * 0.03, m, 1.1, 0.13)); },
  tap: t => tone(fx, t, 620, 0.05, 0.14, { type: 'triangle' }),
};

// Musikk: [midi, lengde i åttendedeler], 0 = pause. Akkorder per takt.
const JINGLE = [
  [76, 2], [76, 2], [76, 4], [76, 2], [76, 2], [76, 4], [76, 2], [79, 2], [72, 3], [74, 1], [76, 6], [0, 2],
  [77, 2], [77, 2], [77, 3], [77, 1], [77, 2], [76, 2], [76, 2], [76, 1], [76, 1], [76, 2], [74, 2], [74, 2], [76, 2], [74, 4], [79, 4],
  [76, 2], [76, 2], [76, 4], [76, 2], [76, 2], [76, 4], [76, 2], [79, 2], [72, 3], [74, 1], [76, 6], [0, 2],
  [77, 2], [77, 2], [77, 3], [77, 1], [77, 2], [76, 2], [76, 2], [76, 1], [76, 1], [79, 2], [79, 2], [77, 2], [74, 2], [72, 6], [0, 2],
];
const JINGLE_CH = 'C C C C F C D G C C C C F C G C';
const DECK = [
  [79, 3], [77, 1], [76, 2], [74, 2], [72, 2], [74, 2], [76, 2], [72, 2], [74, 1], [76, 1], [77, 1], [74, 1], [76, 3], [74, 1], [72, 2], [71, 2], [72, 4],
  [79, 3], [77, 1], [76, 2], [74, 2], [72, 2], [74, 2], [76, 2], [72, 2], [74, 1], [76, 1], [77, 1], [74, 1], [76, 3], [74, 1], [72, 2], [71, 2], [72, 4],
  [74, 3], [76, 1], [77, 2], [74, 2], [76, 3], [77, 1], [79, 2], [74, 2], [76, 1], [78, 1], [79, 2], [81, 1], [83, 1], [84, 2], [83, 2], [81, 2], [79, 4],
  [79, 3], [77, 1], [76, 2], [74, 2], [72, 2], [74, 2], [76, 2], [72, 2], [81, 1], [81, 1], [81, 1], [81, 1], [79, 3], [77, 1], [76, 2], [74, 2], [72, 4],
];
const DECK_CH = 'C C G C C C G C G C G G C C F C';
const CH = { C: [48, 60, 64, 67], F: [41, 60, 65, 69], G: [43, 59, 62, 67], D: [50, 60, 66, 69] };
const STEP = 0.175; // en åttendedel, rolig tempo

// Alt legges ut på én tidslinje: hver åttendedel har en liste med noter.
const SONG = (() => {
  const line = [];
  const add = (notes, chords) => {
    const start = line.length, bars = chords.split(' ');
    for (let i = 0; i < bars.length * 8; i++) line.push([]);
    let at = start;
    for (const [m, l] of notes) { if (m) line[at].push(['m', m, l]); at += l; }
    bars.forEach((c, b) => {
      const [bass, ...tri] = CH[c], o = start + b * 8;
      line[o].push(['b', bass]); line[o + 4].push(['b', bass + 7 > 55 ? bass - 5 : bass + 7]);
      line[o + 2].push(['c', tri]); line[o + 6].push(['c', tri]);
      for (let i = 0; i < 8; i += 2) line[o + i].push(['j', i % 4 ? 0.6 : 1]);
    });
  };
  add(JINGLE, JINGLE_CH); for (let i = 0; i < 4; i++) line.push([]);
  add(DECK, DECK_CH); for (let i = 0; i < 4; i++) line.push([]);
  return line;
})();

export function scheduleStep(i, at) { // brukes også av testene
  for (const [k, a, b] of SONG[i % SONG.length]) {
    if (k === 'm') bell(tune, at, a, Math.min(1.5, 0.35 + b * STEP), 0.26);
    else if (k === 'b') tone(tune, at, freq(a), 0.5, 0.26, { type: 'triangle', attack: 0.012 });
    else if (k === 'c') a.forEach(m => tone(tune, at, freq(m), 0.26, 0.06, { type: 'triangle', attack: 0.01 }));
    else hiss(tune, at, 0.07, 0.045 * a, 'highpass', 7000); // bjeller
  }
}
export const SONG_STEPS = SONG.length, STEP_SECONDS = STEP;

function pump() {
  if (!ctx || ctx.state !== 'running') return;
  if (nextAt < ctx.currentTime) nextAt = ctx.currentTime + 0.08; // etter pause: fortsett, ikke ta igjen
  while (nextAt < ctx.currentTime + 0.45) { scheduleStep(pos, nextAt); pos = (pos + 1) % SONG.length; nextAt += STEP; }
}
function startMusic() {
  if (timer || !wantMusic || !ctx || muted || document.hidden) return;
  tune.gain.cancelScheduledValues(ctx.currentTime); tune.gain.setTargetAtTime(0.42, ctx.currentTime, 0.1);
  timer = setInterval(pump, 120); pump();
}
function stopMusic() {
  if (timer) { clearInterval(timer); timer = 0; }
  if (ctx) { tune.gain.cancelScheduledValues(ctx.currentTime); tune.gain.setTargetAtTime(0, ctx.currentTime, 0.05); }
}

export const audio = {
  unlock() {
    try {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
        attach(new AC({ latencyHint: 'interactive' }));
        // iOS stopper lyden ved telefonsamtale og når siden legges bort
        ctx.addEventListener('statechange', () => { if (ctx.state === 'running') startMusic(); });
        document.addEventListener('visibilitychange', () => {
          if (document.hidden) { stopMusic(); ctx.suspend().catch(() => {}); } else ctx.resume().then(startMusic, () => {});
        });
        const s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, 22050); s.connect(ctx.destination); s.start(0);
      }
      if (ctx.state !== 'running') ctx.resume().then(startMusic, () => {}); else startMusic();
    } catch (e) { /* uten lyd går spillet like fint */ }
  },
  play(type) {
    if (!ctx || muted || ctx.state !== 'running' || !FX[type]) return;
    const now = ctx.currentTime, gap = type === 'land' ? 0.09 : 0.05; // mange på en gang skal ikke bli bråk
    if (now - (lastPlay[type] ?? -1) < gap) return; 
    busy[type] = (busy[type] || 0) * Math.exp(-(now - (lastPlay[type] ?? now)) / 0.35) + 1; lastPlay[type] = now;
    pitch = [1, 1.09, 0.93, 1.16, 1.04, 0.88][wobble++ % 6];
    try {
      const out = ctx.createGain(); out.gain.value = 1 / (0.45 + 0.55 * busy[type]); out.connect(fx); FX[type](now + 0.005, out);
    } catch (e) { /* ignorer */ }
    if (type === 'win') { tune.gain.cancelScheduledValues(now); tune.gain.setTargetAtTime(0.05, now, 0.08); tune.gain.setTargetAtTime(0.42, now + 2.6, 0.5); }
  },
  music(on) { wantMusic = !!on; if (wantMusic) startMusic(); else stopMusic(); },
  get muted() { return muted; },
  set muted(v) {
    muted = !!v;
    try { localStorage.setItem(STORE, muted ? '1' : '0'); } catch (e) { /* privat modus */ }
    if (!ctx) return;
    master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setTargetAtTime(muted ? 0 : 0.9, ctx.currentTime, 0.03);
    if (muted) stopMusic(); else startMusic();
  },
};
export const EFFECTS = Object.keys(FX);
