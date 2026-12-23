// Lyden i filmene: node snackpark/test/film-sound.test.mjs [del av et navn]
// Først uten nettleser (noter, klokka, hopp over, midt i). Så i Chromium, der hver film spilles inn gjennom den ekte
// lydkjeden og måles mot lydene spillet har fra før. Mangler Playwright, sier den fra og hopper over målingen.
//   SNACK_TALL=1       skriver ut alle målingene
//   SNACK_WAV=<mappe>  lagrer hver film som wav, til å høre på
// Testen måler styrke, start og toner. Om det er fint, må noen høre.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { FILMS } from '../js/film/filmer.js';
import { createFilmSound, score, compose, SCORE, INSTRUMENTS, DOOR, KIND, STAR, JINGLE, DECK, FALALA, MORGEN } from '../js/film/sound.js';
import { LOUNGE } from '../js/audio4.js';

const ROOT = fileURLToPath(new URL('../', import.meta.url)), tests = [], test = (name, f) => tests.push([name, f]), NAMES = Object.keys(FILMS);

// ---------- en liksom-nettleser som skriver ned hva som begynner når ----------
function stage() {
  const g = { clock: 5, started: [], gains: [], open: true, games: [] };
  const param = (log) => ({ value: 1, setValueAtTime() {}, linearRampToValueAtTime(v, at) { log?.push([v, at]); }, exponentialRampToValueAtTime() {}, setTargetAtTime() {}, cancelScheduledValues() {} });
  const node = (more) => { const n = { ramps: [], cut: false, connect(to) { n.to = to; }, disconnect() { n.cut = true; }, frequency: param(), Q: param(), detune: param(), ...more }; n.gain = param(n.ramps); return n; };
  const out = node(), source = () => { const s = node({ start: (at) => g.started.push({ at, asked: g.clock, node: s }), stop() {} }); return s; };
  const ctx = { sampleRate: 8000, state: 'running', get currentTime() { return Math.floor(g.clock / 0.02) * 0.02; }, // går i små hopp, som på mange telefoner
    createGain: () => { const n = node(); g.gains.push(n); return n; }, createBiquadFilter: () => node(), createConvolver: () => node(), createOscillator: source, createBufferSource: source, createBuffer: (n, len) => ({ getChannelData: () => new Float32Array(len) }) };
  g.sound = createFilmSound(() => (g.open ? { ctx, out, noise: {}, game: (...a) => g.games.push(a) } : null));
  g.master = () => g.gains.filter((n) => n.to === out);
  // Spiller filmen fra a til b, med ujevne bilder
  g.run = (name, a, b, opts, step = (i) => [0.016, 0.017, 0.033, 0.016, 0.09, 0.016][i % 6]) => { let t = a; for (let i = 0; t < b; i++) { g.sound.follow(name, t, opts); const d = step(i); t += d; g.clock += d; } return t; };
  return g;
}
const near = (a, b, d = 0.03) => Math.abs(a - b) < d;
const starts = (g, from = 0) => [...new Set(g.started.slice(from).map((s) => Math.round(s.at * 1000) / 1000))].sort((a, b) => a - b);

test('notene er hele: innenfor filmen, kjente instrumenter, toner et lite høyttaleranlegg klarer', () => {
  for (const id of NAMES) {
    assert(SCORE[id], `${id} har ingen musikk`);
    for (const more of [true, false]) for (const q of score(id, more)) {
      const [at, inst, m, d, g] = q; assert([at, m, d, g].every(Number.isFinite), `${id}: ${q}`); assert(at >= 0.15 && at < FILMS[id].seconds - 0.2, `${id}: ${q}`); assert(at + d < FILMS[id].seconds + 0.6, `${id}: ${q} varer lenger enn filmen`);
      assert(INSTRUMENTS.includes(inst), inst); assert(m >= 33 && m <= 96 && Number.isInteger(m), `${id}: ${q}`); assert(d > 0.05 && d <= 3 && g > 0.05 && g <= 1.2, `${id}: ${q}`);
    }
  }
});
// Hvilke toner spiller et instrument etter tur fra et sekund?
const line = (id, inst, from, n) => score(id, true).filter((q) => q[1] === inst && q[0] >= from - 0.001).slice(0, n).map((q) => q[2]);
const pitches = (notes) => notes.filter((q) => q[0]).map((q) => q[0]);
test('melodiene er de samme som i spillet, og motivene går igjen', () => {
  const game = fs.readFileSync(`${ROOT}js/audio.js`, 'utf8'), song = (name) => JSON.parse(new RegExp(`const ${name} = (\\[[^;]*\\]);`).exec(game)[1].replace(/,\s*\]$/, ']'));
  assert.deepEqual(JINGLE, song('JINGLE').slice(0, JINGLE.length)); assert.deepEqual(DECK, song('DECK').slice(0, DECK.length)); assert.deepEqual(FALALA, song('DECK').slice(-FALALA.length));
  const contour = (n) => pitches(n).slice(0, 3).map((m, i, l) => m - l[0]); assert.deepEqual(contour(DOOR), [0, 3, 7]); assert.deepEqual(contour(KIND), [0, 4, 7]); // moll og dur
  assert.equal(DOOR[3][0] - DOOR[2][0], -1, 'den lure er litt feil'); assert.equal(KIND[3][0] - KIND[2][0], 2, 'den snille er riktig'); assert.deepEqual(DOOR.slice(0, 4).map((q) => q[1]), KIND.slice(0, 4).map((q) => q[1]), 'samme rytme');
  const steps = (l) => l.map((m) => m - l[0]).join(), sly = '0,3,7,6', kind = '0,4,7,9', all = (id) => { const s = INSTRUMENTS.flatMap((inst) => { const l = score(id, true).filter((q) => q[1] === inst).map((q) => q[2]); return l.map((_, i) => steps(l.slice(i, i + 4))); }); return { sly: s.includes(sly), kind: s.includes(kind) }; };
  assert.deepEqual(NAMES.map((id) => all(id)), [{ sly: true, kind: false }, { sly: true, kind: false }, { sly: true, kind: true }, { sly: false, kind: true }, { sly: true, kind: true }, { sly: true, kind: true }, { sly: false, kind: false }, { sly: false, kind: true }, { sly: true, kind: true }, { sly: false, kind: false }, { sly: true, kind: true }], 'døra: lur, lur, blir snill, snill, redd og så snill. På hotellet ligger den våken, og så er den bare snill. Den aller siste gangen lurer den på hvem det er, og får svar');
  const sol = pitches(MORGEN).slice(0, 4), ends = line('morgen', 'dase', 0, 999); assert.deepEqual(line('morgen', 'floyte', 0, 4), sol, 'sola står opp med de fire første tonene'); assert(line('morgen', 'fele', 0, 999).join().includes(pitches(MORGEN).join()), 'og hele melodien følger lyset hjem'); assert.deepEqual(ends.slice(-4), sol, 'de fire tonene er det siste man hører'); assert(score('morgen', true).filter((q) => q[1] === 'dase' && q[4] > 0.6).map((q) => q[2]).join().includes(pitches(STAR).join()), 'det første bildet i spillet har de samme tonene som sist');
  const lift = LOUNGE.slice(0, 5).map((q) => q[0]).join(); for (const id of ['hotellet', 'glimta', 'utsjekket']) assert(line(id, 'dase', 0, 999).join().includes(lift), `${id}: heismusikken fra brettene er med`);
  const box = (id) => score(id, true).filter((q) => q[1] === 'dase' && q[4] > 0.5).map((q) => q[2]); assert.deepEqual(box('intro').slice(0, 4), pitches(STAR)); assert.deepEqual(box('stjerna').slice(-4), pitches(STAR), 'slutter med de fire tonene det begynte med');
});
// Musikken leser tidene ut av filmen. Her sjekkes det at den fant dem den leter etter, og at det er stille der det skal.
const quiet = (list, a, b) => list.filter((q) => (q[0] > a + 0.02 && q[0] < b - 0.02) || (q[0] < a && q[0] + q[3] > a + 0.45)).length;
test('musikken passer til bildene: slår til når noe skjer, og er stille når det skal være stille', () => {
  const at = (id, name, i = 0) => FILMS[id].sounds.filter((q) => q[1] === name).map((q) => q[0]).at(i), says = (id, i) => FILMS[id].lines[i], hits = (id, t, n) => assert(score(id, true).filter((q) => near(q[0], t, 0.02)).length >= n, `${id}: ingen musikk ved ${t}`);
  assert.equal(quiet(score('intro', true), at('intro', 'knirk', -1) + 0.1, says('intro', 2).from), 0, 'døra later som den er en dør: helt stille');
  assert.equal(quiet(score('forklaringen', true), says('forklaringen', 1).to, says('forklaringen', 2).from), 0, 'det går opp for dem: stille');
  const poff = at('stjerna', 'poff', -1); assert.equal(quiet(score('stjerna', true), poff, poff + 0.7), 0, 'poff, og så stille');
  hits('hotellet', FILMS.hotellet.lines[3].from + 0.05, 3); hits('utsjekket', at('utsjekket', 'varm') + 0.05, 4); assert.equal(quiet(score('utsjekket', true), says('utsjekket', 1).to, at('utsjekket', 'klokke', 2)), 0, 'helt stille før det første vinduet');
  hits('overskyene', at('overskyene', 'smekk') + 0.1, 6); assert.equal(quiet(score('overskyene', true), at('overskyene', 'plopp', -1) - 0.2, FILMS.overskyene.seconds), 0, 'stille før korken går');
  hits('morgen', at('morgen', 'varm'), 5); hits('morgen', says('morgen', 2).from + 0.02, 2); hits('morgen', at('morgen', 'svusj', -1) + 0.2, 4); assert.equal(quiet(score('morgen', false), says('morgen', 1).to + 0.05, says('morgen', 2).from), 0, 'ingen puster før svaret');
  hits('forklaringen', at('forklaringen', 'varm'), 6); hits('stjerna', at('stjerna', 'varm'), 8); hits('markedet', at('markedet', 'tromme'), 2); hits('stjerna', at('stjerna', 'glitter', -1) + 0.25, 7);
});
test('flyttes bildene, følger musikken med, og den blir aldri rot', () => {
  let seed = 3; const dice = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const id of NAMES) for (let n = 0; n < 60; n++) {
    const F = FILMS[id], move = n % 3 === 0 ? () => 0 : () => (dice() - 0.5) * 1.2, seconds = F.seconds + (dice() - 0.3) * 2, film = n % 3 === 0 ? { ...F, sounds: [], lines: [] } : { ...F, seconds, sounds: F.sounds.map((q) => [q[0] + move(), ...q.slice(1)]), lines: F.lines.map((q) => ({ ...q, from: q.from + move(), to: q.to + move() })) };
    for (const more of [true, false]) for (const q of compose(film, more)) assert(Number.isFinite(q[0]) && q[0] >= 0 && Number.isFinite(q[3]) && q[3] > 0 && q[3] < 4, `${id} ${n}: ${q}`);
  }
  const later = { ...FILMS.intro, sounds: FILMS.intro.sounds.map((q) => (q[1] === 'smekk' ? [q[0] + 0.4, ...q.slice(1)] : q)) }, tail = (f) => compose(f).filter((q) => q[1] === 'plukk' && q[2] === 45)[0][0]; assert(near(tail(later) - tail(FILMS.intro), 0.4), 'tåsteget kommer etter smellet');
});
test('følger filmens klokke: hver tone én gang, i takt, selv om bildene hakker', () => {
  for (const id of NAMES) {
    const g = stage(), begin = g.clock; g.run(id, 0, FILMS[id].seconds); const want = [...new Set(score(id).map((q) => q[0]))], got = starts(g).map((q) => q - begin);
    for (const at of want) assert(got.some((q) => near(q, at, 0.045)), `${id}: ${at} kom ikke i tide`);
    assert(g.started.every((s) => s.at >= s.asked - 0.02 && s.at < s.asked + 1.2), id);
    const again = stage(); again.run(id, 0, FILMS[id].seconds, {}, () => 0.016); assert.equal(g.started.length, again.started.length, `${id}: like mange toner uansett bilder`);
  }
  // Takten i seg selv: avstanden mellom tonene er jevnere enn hoppene i lydklokka
  const g = stage(), from = g.clock, song = [...new Set(score('intro').filter((q) => q[0] > FILMS.intro.seconds - 4.5).map((q) => q[0]))]; g.run('intro', 0, FILMS.intro.seconds); const off = song.map((at) => starts(g).map((q) => q - from - at).reduce((a, b) => (Math.abs(b) < Math.abs(a) ? b : a))); assert(off.length > 10); assert(Math.max(...off) - Math.min(...off) < 0.02, `utakt: ${off.map((q) => Math.round(q * 1000))} ms`);
});
test('midt i: begynner der filmen er, og tar ikke igjen det som var', () => {
  const g = stage(); g.run('intro', 16, 16.1); const n = g.started.length; assert(n > 0 && n < 40, `${n} lyder på en gang`); const had = score('intro').filter((q) => q[0] > 15.9 && q[0] < 16.5).length; assert(had > 0);
  g.run('intro', 21, 21.05); assert(g.master()[0].ramps.some(([v]) => v === 0), 'et hopp: det gamle skal bort'); assert.equal(g.master().length, 2);
});
test('hopp over: stille med en gang, også det som er bestilt, og ingenting mer', () => {
  const g = stage(); g.run('markedet', 0, 11); const [all] = g.master(), n = g.started.length, now = g.clock; g.sound.stop();
  const [value, at] = all.ramps.at(-1); assert.equal(value, 0); assert(at <= now + 0.05, `${at - now} s`); assert.equal(g.started.length, n); assert.equal(g.sound.playing, ''); g.sound.stop();
  for (const s of g.started) { let q = s.node; while (q.to && q !== all) q = q.to; assert.equal(q, all, 'alt går gjennom den ene volumknappen'); }
  const slow = stage(); slow.run('stjerna', 18, FILMS.stjerna.seconds); slow.sound.stop(); assert(near(slow.master()[0].ramps.at(-1)[1], slow.clock + 0.35, 0.03), 'på slutten tones den ut');
});
test('låst lyd, lyden av, pause og en treg telefon', () => {
  const g = stage(); g.open = false; let t = g.run('intro', 0, 6); assert.equal(g.started.length, 0); g.open = true; const from = g.clock; t = g.run('intro', t, 9); assert(g.started.length > 5); assert(g.started.every((s) => s.at >= from - 0.02), 'tar ikke igjen'); // låst opp midt i
  g.open = false; g.run('intro', t, t + 0.1); assert.equal(g.sound.playing, ''); assert(g.master()[0].ramps.some(([v]) => v === 0)); // lyden skrudd av
  const p = stage(); p.run('markedet', 9, 11); const n = p.started.length; for (let i = 0; i < 100; i++) { p.clock += 0.05; p.sound.follow('markedet', 11, {}); } assert(p.started.length - n < 12, 'verten borte: klokka står, og da skal ikke noe gjentas'); p.run('markedet', 11.01, 12); assert.equal(p.master().length, 1); assert(p.started.length > n + 10);
  const s = stage(); s.run('intro', 15, 21, {}, () => 0.4); assert(s.started.length > 40); assert(s.started.every((q) => q.at >= q.asked - 0.03), 'aldri i fortida');
  const broken = createFilmSound(() => { throw new Error('nei'); }); broken.follow('intro', 1); broken.stop(); broken.play('plopp'); createFilmSound(() => null).follow('finnes ikke', 1);
});
test('gjestene hører bare det som er for alle, og svakere', () => {
  for (const id of NAMES) { const g = stage(); g.run(id, 0, FILMS[id].seconds, { host: false }); const mine = (FILMS[id].sounds || []).filter((q) => q[2]?.alle); assert.equal(g.started.length > 0, mine.length > 0, id); if (mine.length) assert(starts(g).every((at) => mine.some((q) => at - 5 >= q[0] - 0.05 && at - 5 < q[0] + 1.5)), id); }
  for (const id of NAMES) assert((FILMS[id].sounds || []).filter((q) => q[2]?.alle).every((q) => ['smell', 'poff', 'svusj', 'dunk', 'tromme'].includes(q[1])), `${id}: bare myke lyder uten tone kan spilles av ti telefoner i utakt`);
});

// ---------- målingen ----------
async function open() { // null uten Playwright
  let chromium; try { ({ chromium } = createRequire(import.meta.url)('playwright')); } catch (e) { console.log('--  uten Playwright: styrken er ikke målt'); return null; }
  const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mp3': 'audio/mpeg', '.css': 'text/css' };
  const web = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); if (q.url === '/tom') return r.setHeader('content-type', 'text/html').end('<p>'); if (!f.startsWith(ROOT) || !fs.existsSync(f)) return r.writeHead(404).end(); r.setHeader('content-type', TYPES[path.extname(f)] || 'text/plain'); fs.createReadStream(f).pipe(r); }).listen(0, '127.0.0.1');
  await new Promise((r) => web.once('listening', r)); const browser = await chromium.launch({ args: ['--autoplay-policy=user-gesture-required'] });
  return { browser, url: `http://127.0.0.1:${web.address().port}/`, close: async () => { await browser.close(); web.close(); } };
}
async function measure() {
  const site = await open(); if (!site) return null; const page = await site.browser.newPage();
  page.on('pageerror', (e) => console.log('FEIL', e)); await page.goto(`${site.url}tom`);
  const res = await page.evaluate(async (wav) => {
    const RATE = 44100, A = await import('/js/audio.js'), { FILMS } = await import('/js/film/filmer.js'), { createFilmSound, score, SCORE } = await import('/js/film/sound.js'), { LYDER } = await import('/js/film/lyder.js');
    const mp3 = await (await fetch('/sound/lyder.mp3')).arrayBuffer(), result = { films: {}, cues: {}, game: {} };
    // Slik øret hører det (K-vekting, som i LUFS): 400 ms-vinduer for styrke, 10 ms for hvor brått det begynner
    async function hear(buf) {
      const c = new OfflineAudioContext(1, buf.length, RATE), s = c.createBufferSource(), hi = c.createBiquadFilter(), lo = c.createBiquadFilter(); s.buffer = buf; hi.type = 'highshelf'; hi.frequency.value = 1500; hi.gain.value = 4; lo.type = 'highpass'; lo.frequency.value = 40; lo.Q.value = 0.5; s.connect(hi); hi.connect(lo); lo.connect(c.destination); s.start();
      const d = (await c.startRendering()).getChannelData(0), raw = buf.getChannelData(0), hop = 441, e = []; for (let i = 0; i + hop <= d.length; i += hop) { let q = 0; for (let j = 0; j < hop; j++) q += d[i + j] ** 2; e.push(q / hop); }
      const db = (x) => 10 * Math.log10(x + 1e-12) - 0.7, loud = []; for (let i = 0; i + 40 <= e.length; i += 5) loud.push(db(e.slice(i, i + 40).reduce((a, b) => a + b) / 40));
      let peak = 0; for (const x of raw) peak = Math.max(peak, Math.abs(x)); const fine = []; for (let i = 0; i + hop <= d.length; i += 110) { let q = 0; for (let j = 0; j < hop; j++) q += d[i + j] ** 2; fine.push(Math.sqrt(q / hop)); } let jerk = 0; for (let i = 4; i < fine.length; i++) jerk = Math.max(jerk, fine[i] - fine[i - 4]); // største hopp i styrke fra ett vindu på 10 ms til det neste
      const gate = loud.filter((q) => q > -60), mean = 10 * Math.log10(gate.reduce((a, q) => a + 10 ** (q / 10), 0) / Math.max(1, gate.length));
      return { max: Math.max(...loud), mean, peak: 20 * Math.log10(peak + 1e-9), jerk, loud, e: e.map(db) };
    }
    async function render(seconds, play) { const c = new OfflineAudioContext(1, Math.ceil(RATE * seconds), RATE); A.attach(c); await play(c); return c.startRendering(); }
    const pick = (d, at, m, len = 0.12) => { let re = 0, im = 0; const n = Math.floor(len * RATE), o = Math.floor(at * RATE), w = 2 * Math.PI * 440 * 2 ** ((m - 69) / 12) / RATE; for (let i = 0; i < n; i++) { const h = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / n); re += h * d[o + i] * Math.cos(w * i); im += h * d[o + i] * Math.sin(w * i); } return 2 * Math.hypot(re, im) / n; };
    // Filmene, spilt av med follow() slik spillet gjør det: 30 bilder i sekundet på lydklokka selv
    const film = (name, { music = true, cues = true, from = 0, stop = 0, host = true } = {}) => render(FILMS[name].seconds + 0.8 - from, (c) => {
      let master; const plain = c.createGain.bind(c); // samme kjede som i spillet: fang hovedvolumet fra attach via en egen utgang
      const full = FILMS[name].sounds, book = SCORE[name]; if (!cues) FILMS[name].sounds = [];
      const fs_ = createFilmSound(() => ({ ctx: c, out: result.out(c), noise: result.noise(c), game: () => {} })); if (!music) hide(name, true);
      for (let t = 0.001; t < FILMS[name].seconds - from; t += 1 / 30) c.suspend(t).then(() => { if (stop && c.currentTime + from >= stop) { fs_.stop(); } else fs_.follow(name, c.currentTime + from, { host }); c.resume(); });
      result.after = () => { FILMS[name].sounds = full; if (!music) hide(name, false); };
    }).then((b) => { result.after(); return b; });
    const hidden = {}; function hide(name, yes) { const s = score(name); if (yes) hidden[name] = s.splice(0); else s.push(...hidden[name]); }
    // audio.js har hovedvolumet for seg selv. Her hentes det ut ved å lytte på hva fx kobles til når attach bygger kjeden.
    const connect = AudioNode.prototype.connect, chain = new WeakMap(); AudioNode.prototype.connect = function (to, ...a) { if (to instanceof DynamicsCompressorNode) chain.set(this.context, this); return connect.call(this, to, ...a); };
    result.out = (c) => chain.get(c); const noise = {}; result.noise = (c) => noise.b ??= (() => { const b = c.createBuffer(1, RATE * 0.6, RATE), d = b.getChannelData(0); let s = 7; for (let i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; d[i] = s / 1073741824 - 1; } return b; })();
    const b64 = (buf) => { const u = new Uint8Array(Float32Array.from(buf.getChannelData(0)).buffer); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };
    result.wav = {};
    for (const name of Object.keys(FILMS)) {
      const both = await film(name), only = await film(name, { cues: false }), fx = await film(name, { music: false }), all = await hear(both), tune = await hear(only), eff = await hear(fx); if (wav) result.wav[name] = b64(both);
      result.films[name] = { all, tune, eff };
      if (name === 'intro') { const d = only.getChannelData(0); const box = score('intro').filter((q) => q[1] === 'dase' && q[4] > 0.8).map((q) => [q[0], q[2]]); result.tones = [...box.slice(0, 4), ...box.slice(-11)].map(([at, m]) => ({ at, m, on: pick(d, at + 0.02, m), off: Math.max(pick(d, at + 0.02, m + 1), pick(d, at + 0.02, m - 1)) })); }
      if (name === 'stjerna') { const d = only.getChannelData(0); result.last = score('stjerna').filter((q) => q[1] === 'dase').slice(-4).map((q) => [q[0], q[2]]).map(([at, m]) => ({ at, m, on: pick(d, at + 0.02, m), off: Math.max(pick(d, at + 0.02, m + 1), pick(d, at + 0.02, m - 1)) })); result.guest = await hear(await film(name, { host: false })); }
      if (name === 'markedet') { result.cut = (await hear(await film(name, { stop: 11 }))).e; result.mid = await hear(await film(name, { from: 10 })); }
    }
    // Spillets egen musikk og egne lyder
    result.game.lobby = await hear(await render(36, () => { A.audio.evil = false; for (let i = 0; i < 200; i++) A.scheduleStep(i, 0.1 + i * A.STEP_SECONDS); }));
    result.game.lair = await hear(await render(30, () => { A.audio.evil = true; for (let i = 0; i < 150; i++) A.scheduleStep(i + 170, 0.1 + i * 0.17); })); A.audio.evil = false;
    Math.random = () => 0.4; const one = async (type, n) => { const h = await hear(await render(3.4, async (c) => { if (!A.audio.ready) await A.loadClips(c, mp3.slice(0)); A.audio.classic = false; A.fire(type, { char: 8, drop: 94 }, 0.3 + n * 1e-3); })); return { max: h.max, peak: h.peak, jerk: h.jerk }; };
    for (const type of ['jump', 'land', 'button', 'key', 'door', 'win', 'fall', 'award', 'die:hammer', 'die:pigg', 'die:ert', 'slam']) result.game[type] = await one(type, 0);
    const uses = new Map(); for (const F of Object.values(FILMS)) for (const [, n, e = {}] of F.sounds || []) if (n !== 'note' && n !== 'spill') { const id = n + JSON.stringify(e); uses.set(id, [n, e]); } for (const n of Object.keys(LYDER)) if (n !== 'note') uses.set(n + '{}', [n, {}]);
    for (const [id, [n, e]] of uses) { const h = await hear(await render(3.4, (c) => { createFilmSound(() => ({ ctx: { __proto__: null, ...{} }, out: null })); const s = createFilmSound(() => ({ ctx: c, out: chain.get(c), noise: result.noise(c), game() {} })); c.suspend(0.3).then(() => { s.play(n, e); c.resume(); }); })); result.cues[id] = { max: h.max, peak: h.peak, jerk: h.jerk }; }
    delete result.out; delete result.noise; delete result.after; for (const f of Object.values(result.films)) for (const q of Object.values(f)) delete q.e; return result;
  }, !!process.env.SNACK_WAV);
  await site.close();
  for (const [name, b] of Object.entries(res.wav)) { const f = Buffer.from(b, 'base64'), h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + f.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(3, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(44100, 24); h.writeUInt32LE(176400, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(32, 34); h.write('data', 36); h.writeUInt32LE(f.length, 40); fs.writeFileSync(path.join(process.env.SNACK_WAV, `${name}.wav`), Buffer.concat([h, f])); }
  if (process.env.SNACK_TALL) {
    const row = (n, q) => console.log(`    ${n.padEnd(30)} høyest ${q.max.toFixed(1).padStart(6)}  snitt ${(q.mean ?? 0).toFixed(1).padStart(6)}  topp ${q.peak.toFixed(1).padStart(6)}  brått ${q.jerk.toFixed(3)}`);
    for (const [n, q] of Object.entries(res.game)) row(`spillet: ${n}`, q); for (const [n, f] of Object.entries(res.films)) for (const [k, q] of Object.entries(f)) row(`${n}: ${k}`, q); for (const [n, q] of Object.entries(res.cues)) row(n, q); row('gjest: stjerna', res.guest); for (const [n, f] of Object.entries(res.films)) { let l = ''; for (let i = 0; i < f.tune.loud.length; i += 10) l += `${(i / 20).toFixed(0)}s:${f.tune.loud.slice(i, i + 10).reduce((a, b) => Math.max(a, b)).toFixed(0)} `; console.log(`    ${n} ${l}`); }
  }
  return res;
}
let m;
test('måling: musikken er ikke sterkere enn spillets egen, og ingen film er brå', async () => {
  m = await measure(); if (!m) return;
  const loud = Math.max(m.game.lobby.max, m.game.lair.max), jerk = Math.max(m.game.lobby.jerk, m.game.lair.jerk);
  for (const [id, f] of Object.entries(m.films)) { assert(f.tune.max <= loud, `${id}: musikken ${f.tune.max} mot ${loud}`); assert(f.tune.jerk <= jerk, `${id}: ${f.tune.jerk} mot ${jerk}`); assert(f.tune.mean > loud - 16, `${id}: for svak til å høres (${f.tune.mean})`); assert(f.all.peak < -3, `${id}: ${f.all.peak}`); assert(f.all.max <= Math.max(m.game.win.max, loud) + 1, `${id}: alt sammen ${f.all.max}`); }
});
test('måling: effektene er på høyde med eller svakere enn spillets, og begynner mykere', () => {
  if (!m) return; const g = m.game, loud = Math.max(g.key.max, g.door.max, g.fall.max), jerk = Math.max(g.button.jerk, g.fall.jerk, g.win.jerk);
  for (const [id, q] of Object.entries(m.cues)) { assert(q.max <= loud, `${id}: ${q.max} mot ${loud}`); assert(q.jerk <= jerk, `${id}: brått ${q.jerk} mot ${jerk}`); assert(q.max > -50, `${id} høres ikke: ${q.max}`); }
  assert(m.guest.max < m.films.stjerna.eff.max - 5, 'gjestene er svakere');
});
test('måling: riktige toner til riktig tid, stille etter «hopp over», og lyd når man kommer midt i', () => {
  if (!m) return; for (const q of [...m.tones, ...m.last]) assert(q.on > q.off * 2.5, `${q.at}: ${q.m} (${q.on} mot ${q.off})`);
  const before = Math.max(...m.cut.slice(1070, 1099)), after = Math.max(...m.cut.slice(1112, 1500)); assert(before > -45, before); assert(after < -80, `etter hopp over: ${after}`);
  assert(m.mid.e.slice(5, 60).some((q) => q > -45), 'ingen lyd det første halve sekundet midt i');
});

test('i selve spillet: musikken begynner med filmen, «Hopp over» gjør det stille, og brettet får sin egen musikk', async () => {
  if (!m) return; const { browser, url, close } = await open();
  try {
    const context = await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true }), page = await context.newPage(), errors = []; page.on('pageerror', (e) => errors.push(String(e))); page.on('console', (q) => /^film/.test(q.text()) && errors.push(q.text()));
    // Alt som går til høyttaleren, går gjennom en måler
    await page.addInitScript(() => { const connect = AudioNode.prototype.connect; AudioNode.prototype.connect = function (to, ...a) { if (to instanceof AudioDestinationNode && !(this instanceof AnalyserNode)) { const m = this.context.createAnalyser(); m.fftSize = 2048; (window.meters ??= []).push(m); connect.call(m, to); return connect.call(this, m, ...a); } return connect.call(this, to, ...a); }; window.level = () => { let top = 0; for (const m of window.meters || []) { const d = new Float32Array(2048); m.getFloatTimeDomainData(d); for (const x of d) top = Math.max(top, Math.abs(x)); } return top; }; });
    await page.goto(url); await page.tap('#solo'); await page.waitForSelector('#film', { state: 'visible' });
    const playing = () => page.evaluate(async () => (await import('/js/audio.js')).audio.film.playing);
    await page.waitForFunction(() => window.level?.() > 0.01, null, { timeout: 8000, polling: 40 }); assert.equal(await playing(), 'intro');
    await page.evaluate(() => document.getElementById('film-mute').click()); await page.waitForTimeout(400); assert.equal(await playing(), '', 'lyden av'); assert(await page.evaluate(() => window.level()) < 0.001);
    await page.evaluate(() => document.getElementById('film-mute').click()); await page.waitForFunction(() => window.level() > 0.01, null, { timeout: 8000, polling: 40 }); assert.equal(await playing(), 'intro', 'og på igjen midt i');
    await page.waitForFunction(() => !document.getElementById('film').classList.contains('is-fresh')); // knappen tar ikke imot trykk det første sekundet
    const still = await page.evaluate(async () => { const { audio } = await import('/js/audio.js'), music = audio.music; audio.music = () => {}; const play = audio.play; audio.play = () => {}; document.getElementById('film-skip').click(); await new Promise((r) => setTimeout(r, 220)); const top = window.level(); Object.assign(audio, { music, play }); return { top, playing: audio.film.playing, hidden: document.getElementById('film').hidden }; });
    assert.deepEqual([still.playing, still.hidden], ['', true]); assert(still.top < 0.002, `fortsatt lyd etter «Hopp over»: ${still.top}`); assert.deepEqual(errors, []);
  } finally { await close(); }
});

let bad = 0;
for (const [name, f] of tests) { if (process.argv[2] && !name.includes(process.argv[2])) continue; try { await f(); console.log('ok ', name); } catch (e) { bad++; console.log('FEIL', name, '\n    ', String(e.message).slice(0, 700)); } }
console.log(bad ? `${bad} feilet` : 'alt i orden');
process.exit(bad ? 1 : 0);
