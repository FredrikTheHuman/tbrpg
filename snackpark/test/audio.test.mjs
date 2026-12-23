// Lydene uten nettleser: node snackpark/test/audio.test.mjs
// En liksom-nettleser skriver ned hva som spilles når. Hvordan det låter, hører man i test/lyd.html.
import fs from 'node:fs';
import assert from 'node:assert';

const FILE = new URL('../sound/lyder.mp3', import.meta.url), started = [];
let clock = 1, unpacked = 0, answer = () => fs.readFileSync(FILE), fetched = 0, stopped = 0;
const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, setTargetAtTime() {}, cancelScheduledValues() {} });
const node = (more) => ({ connect() {}, gain: param(), frequency: param(), Q: param(), playbackRate: param(), threshold: param(), ratio: param(), attack: param(), release: param(), start() {}, stop() {}, ...more });
class Ctx {
  sampleRate = 8000; state = 'running'; destination = {};
  get currentTime() { return clock; }
  createDynamicsCompressor() { return node(); } createGain() { return node(); } createWaveShaper() { return node(); } createBiquadFilter() { return node(); }
  createOscillator() { return node({ start: (at) => started.push({ synth: true, at }) }); }
  createBufferSource() { const s = node({ start: (at, from, len) => { if (s.buffer.clips) started.push({ at, part: s.buffer.part, from, len, rate: s.playbackRate.value }); else if (s.buffer.length > 1) started.push({ synth: true, at }); }, stop() { stopped++; } }); return s; }
  createBuffer(n, length, sampleRate) { const d = new Float32Array(length); return { length, sampleRate, getChannelData: () => d }; }
  decodeAudioData(file, yes) { const d = new Float32Array(8000); d[Math.round((0.1 + LATE) * 8000)] = 0.8; yes({ clips: true, part: unpacked++, sampleRate: 8000, getChannelData: () => d }); }
  addEventListener() {} resume() { return Promise.resolve(); } suspend() { return Promise.resolve(); }
}
const LATE = 0.03; // stillheten denne nettleseren legger foran en mp3
globalThis.window = { AudioContext: Ctx }; globalThis.document = { readyState: 'loading', hidden: false, addEventListener() {} }; globalThis.addEventListener = () => {};
globalThis.fetch = async (url) => { fetched++; assert(/\/sound\/lyder\.mp3\?v=\d+$/.test(url), url); const b = answer(); return b ? { ok: true, arrayBuffer: async () => Uint8Array.from(b).buffer } : { ok: false }; };

const { audio, EFFECTS, OLD_EFFECTS } = await import('../js/audio.js'), { SPRITE } = await import('../js/audio2.js');
const clips = SPRITE.map.split('|').flatMap((list, part) => list.split(',').map((r) => r.trim().split(' ')).map(([name, at, ms]) => ({ name, part, from: at / 1000, len: ms / 1000 }))), bytes = SPRITE.parts.reduce((a, b) => a + b);
const which = (s) => clips.find((c) => c.part === s.part && Math.abs(c.from + LATE - s.from) < 0.002)?.name;
const play = (type, e, wait = 3) => { clock += wait; started.length = 0; audio.play(type, e); return started.map(which); };
const tests = [], test = (name, f) => tests.push([name, f]);

test('kartet passer til fila, og ingen lyder ligger oppå hverandre', () => {
  assert.equal(fs.statSync(FILE).size, bytes, 'kjør sound/lag.py på nytt'); assert(bytes < 420000, 'fila er blitt for stor');
  clips.forEach((c, i) => { assert(c.from >= 0.2 && c.len > 0.03 && c.len < 3, c.name); if (i && clips[i - 1].part === c.part) assert(c.from >= clips[i - 1].from + clips[i - 1].len + 0.03, c.name); });
});
test('spiller de enkle lydene til opptakene er klare, og gir seg ikke om hentingen feiler', async () => {
  answer = () => null; audio.unlock(); await new Promise((r) => setTimeout(r, 5)); assert.equal(fetched, 1);
  for (const type of OLD_EFFECTS) { play(type); assert(started.length && started.every((s) => s.synth), type); }
  audio.unlock(); await new Promise((r) => setTimeout(r, 5)); assert.equal(fetched, 1, 'skal vente litt før den prøver igjen');
  const now = Date.now; Date.now = () => now() + 60000; answer = () => fs.readFileSync(FILE); audio.unlock(); for (let i = 0; i < 200 && !audio.ready; i++) { await new Promise((r) => setTimeout(r, 10)); audio.unlock(); } Date.now = now;
  assert.equal(fetched, 2); assert(audio.ready);
});
test('alle lydene finnes som opptak, starter med en gang og ligger der kartet sier', () => {
  for (const type of EFFECTS) for (let i = 0; i < 8; i++) { const got = play(type); assert(got.length && got.every(Boolean), `${type}: ${got}`); assert(started[0].at - clock < 0.006, type); assert(started.every((s) => s.rate > 0.7 && s.rate < 2.6), type); }
});
test('alt spillet melder fra om, har en lyd', async () => {
  const code = ['sim', 'hazards'].map((f) => fs.readFileSync(new URL(`../js/${f}.js`, import.meta.url), 'utf8')).join(''), { CAUSES } = await import('../js/causes.js');
  const types = new Set([...code.matchAll(/\b(?:ev|tell)\(s, '(\w+)'/g)].map((m) => m[1])); assert(types.size > 12, [...types].join());
  for (const type of types) assert(EFFECTS.includes(type), type);
  for (const id of Object.keys(CAUSES)) assert(EFFECTS.includes('die:' + id) || EFFECTS.includes('fall:' + id), id);
});
test('alt Nattmarkedet melder fra om, har en lyd, både som opptak og enkel, og bare der', async () => {
  const code = fs.readFileSync(new URL('../js/market.js', import.meta.url), 'utf8'), types = new Set([...code.matchAll(/\btell\(s, ([^;]*?), (?:o|p|q|to|q\.objs\[0\])\b/g)].flatMap((m) => [...m[1].matchAll(/'(\w+)'/g)].map((x) => x[1])));
  assert(types.size > 20, [...types].join());
  for (const type of types) { const all = type === 'nam' ? ['stor', 'liten', 'te'].map((c) => `3:nam:${c}`) : [`3:${type}`]; if (['key', 'jump', 'spring'].includes(type)) continue; for (const t of all) assert(EFFECTS.includes(t) && OLD_EFFECTS.includes(t), t); }
  const e = { x: 5000, y: 0 }; assert.deepEqual(play('dunk', e), ['dunk']); assert.deepEqual(play('hopp', e), []);
  audio.market = true; assert.equal(play('dunk', e)[0].split('/')[0], 'ball_dunk'); assert.deepEqual(play('dunk'), ['dunk'], 'kaka er ikke ballen'); assert.deepEqual(play('nam', { ...e, cause: 'liten' }), ['nam_liten']); assert.equal(play('jump', e)[0].split('/')[0], 'hopp8');
  audio.classic = true; for (const type of OLD_EFFECTS) { play(type, e); assert(started.length && started.every((s) => s.synth), type); } audio.classic = false; audio.market = false;
});
test('tromma teller oppover, og store og små snacks har hver sin stemme', () => {
  audio.market = true; const t = { x: 5000, y: 0 }, rates = [9, 0.7, 0.7, 9].map((wait) => { play('tell', t, wait); return started[0].rate; }); assert(rates[0] < rates[1] && rates[1] < rates[2] && rates[3] === rates[0], rates.join());
  const voice = (h) => { audio.watch({ level: 7, tick: ++tick, deathsTotal: 0, objects: [], players: [P('a', 0, 440 - h, { h, w: h })] }); play('jump', { x: h / 2, y: 440 }); return started[0].rate; }; assert(voice(72) < 0.9 && voice(22) > 1.15 && Math.abs(voice(40) - 1) < 0.05); audio.market = false;
});
test('hver snacks har sin egen hoppestemme', () => {
  audio.watch({ level: 0, tick: 1, deathsTotal: 0, objects: [], players: Array.from({ length: 12 }, (_, i) => ({ id: 'p' + i, char: i, x: i * 90, y: 200, ground: true })) });
  for (let i = 0; i < 12; i++) assert.equal(play('jump', { type: 'jump', x: i * 90 + 18, y: 240 })[0].split('/')[0], 'hopp' + i);
});
test('den samme utgaven kommer aldri to ganger på rad', () => {
  for (const type of EFFECTS.filter((t) => t.includes(':') && (!t.startsWith('3:') || ['3:krok', '3:ombord', '3:rakett', '3:smell'].includes(t)))) { let old = ''; for (let i = 0; i < 40; i++) { const [now] = play(type); assert.notEqual(now, old, type); old = now; } }
});
test('dødsfall tett i tett får ingen kommentar, og en ny død avbryter den forrige kommentaren', () => {
  const dice = Math.random; Math.random = () => 0.1;
  play('die:hammer', undefined, 9); assert.equal(started.length, 2); const cut = stopped;
  assert.equal(play('die:ert', undefined, 0.5).length, 1); assert.equal(stopped, cut + 1); assert.equal(play('die:pigg', undefined, 0.5).length, 1); Math.random = dice;
});
const P = (id, x, y, more) => ({ id, char: 2, x, y, ground: true, ...more }); let tick = 100;
const show = (more, me) => { clock += 1 / 60; audio.watch({ level: 1, tick: ++tick, deathsTotal: 0, objects: [], players: [P('a', 0, 400)], ...more }, me); };
test('landingen følger høyden, og hodet til en venn piper', () => {
  const fall = (h) => { for (let y = 400 - h; y < 400; y += 10) show({ players: [P('a', 0, y, { ground: false })] }); show({ players: [P('a', 0, 400)] }); return play('land', { x: 18, y: 440 }, 0.5)[0].split('/')[0]; };
  assert.deepEqual([fall(90), fall(180), fall(400), fall(60)], ['land_a', 'land_b', 'land_c', 'land_a']);
  show({ players: [P('a', 0, 360), P('b', 10, 400)] }); assert.equal(play('land', { x: 18, y: 400 })[0].split('/')[0], 'hode');
});
test('kake, heis og flåte høres når de flytter seg, men ikke langt unna en gjest', () => {
  const box = (type, x, y, on) => ({ objects: [{ id: type, type, x, y, w: 80, h: 80, on }] }), heard = () => started.splice(0).map((s) => which(s).split('/')[0]);
  show(box('block', 100, 300)); started.length = 0; for (let i = 1; i < 60; i++) show(box('block', 100 + i * 1.25, 300)); const n = heard(); assert(n.length >= 3 && n.length <= 5 && n.every((x) => x === 'dytt'), n.join());
  clock += 1; for (let i = 1; i < 20; i++) show(box('block', 175, 300 + i * 4)); show(box('block', 175, 376)); assert(heard().includes('dunk'));
  show(box('lift', 0, 480)); for (let i = 1; i < 100; i++) show(box('lift', 0, 480 - i * 1.33)); for (let i = 0; i < 20; i++) show(box('lift', 0, 348)); for (let i = 1; i < 60; i++) show(box('lift', 0, 348 + i * 2)); for (let i = 0; i < 20; i++) show(box('lift', 0, 468)); assert.deepEqual(heard(), ['heis', 'pling']);
  show(box('mover', 0, 300, false)); show(box('mover', 1, 300, true)); show(box('mover', 2, 300, true)); assert.deepEqual(heard(), ['flaate']);
  clock += 3; show(box('mover', 5000, 300, false), 'a'); show(box('mover', 5001, 300, true), 'a'); assert.deepEqual(heard(), []);
});
test('hver som går inn døra får en høyere tone, og lista telles opp', () => {
  const rates = []; for (let n = 1; n <= 4; n++) { show({ level: 2, players: Array.from({ length: 4 }, (_, i) => P('p' + i, 0, 400, { done: i < n })) }); assert.equal(play('door', { x: 18, y: 420 })[0], 'inn'); rates.push(started[0].rate); }
  assert.deepEqual(rates, [...rates].sort((a, b) => a - b)); assert(rates[3] > rates[0]);
  show({ level: 3 }); assert.equal(play('door', { x: 18, y: 420 })[0], 'dor'); assert.deepEqual(play('tally', { n: 3 }), ['tell', 'tell', 'tell', 'tell_ferdig']);
});
test('åpner den med nøkkelen døra og går inn i samme bilde, høres begge deler', () => {
  const at = (door, done) => show({ level: 4, door: { open: door }, players: [P('a', 0, 400, { done })] });
  at(false, false); at(true, true); assert.deepEqual(play('door', { x: 18, y: 420 }).map((n) => n.split('/')[0]), ['dor', 'inn']); at(true, true); assert.deepEqual(play('door', { x: 18, y: 420 }), ['inn']);
});
test('på en jevn skjerm piper hodet selv om den som lander, vises litt over det', () => {
  show({ level: 5, players: [P('a', 0, 352), P('b', 10, 400)] }); assert.equal(play('land', { x: 18, y: 400 })[0].split('/')[0], 'hode');
  show({ level: 5, players: [P('a', 0, 320), P('b', 10, 400)] }); assert.equal(play('land', { x: 18, y: 360 })[0].split('/')[0], 'land_a');
});
test('en døende kommentar tier når noen dør igjen, og døra som eter deg, høres bare én gang', () => {
  const dice = Math.random; Math.random = () => 0.1; play('die:hammer', undefined, 9); assert.equal(started.length, 2); let cut = stopped;
  play('die:ert', undefined, started[1].at - clock + 0.1); assert.equal(stopped, cut + 1, 'kommentaren var i gang'); Math.random = () => 0.9;
  clock += 9; started.length = 0; cut = stopped; audio.play('eat', { x: 0, y: 0 }); assert.equal(started.length, 1); audio.play('die', { cause: 'dor', x: 0, y: 0 }); assert.equal(started.length, 2); assert.equal(stopped, cut + 1); Math.random = dice;
});
test('i verden 1 får den som falt, sin egen stemme', () => {
  const two = (n) => show({ level: 6, players: [P('a', 500, 100, { char: 5, deaths: n }), P('b', 0, 400, { char: 10, deaths: 0 })] }); two(0); two(1);
  const dice = Math.random; Math.random = () => 0.5; play('fall', { type: 'fall', x: 18, y: 440 }, 0.01); const big = started[0].rate; clock += 3; play('fall', { type: 'fall', x: 18, y: 440 }, 0.01); assert(big > started[0].rate + 0.02, `${big} ${started[0].rate}`); Math.random = dice;
});
test('uten lyd eller med rare bilder skjer det ingenting', () => {
  audio.muted = true; assert.deepEqual(play('win'), []); audio.muted = false; audio.watch({}); audio.watch(null); play('finnes ikke'); assert.equal(started.length, 0);
});

let bad = 0;
for (const [name, f] of tests) try { await f(); console.log('ok  ', name); } catch (e) { bad++; console.log('FEIL', name, '\n    ', e.message); }
console.log(`${tests.length - bad} av ${tests.length}`); process.exit(bad ? 1 : 0);
