// Lydene uten nettleser: node snackpark/test/audio.test.mjs
// En liksom-nettleser skriver ned hva som spilles når. Hvordan det låter, hører man i test/lyd.html.
import fs from 'node:fs';
import assert from 'node:assert';

const FILE = new URL('../sound/lyder.mp3', import.meta.url), FILE4 = new URL('../sound/hotell.mp3', import.meta.url), FILE5 = new URL('../sound/himmel.mp3', import.meta.url), started = [];
let clock = 1, unpacked = 0, answer = () => fs.readFileSync(FILE), fetched = 0, fetched4 = 0, fetched5 = 0, stopped = 0;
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
globalThis.fetch = async (url) => { if (/\/sound\/himmel\.mp3\?v=\d+$/.test(url)) { fetched5++; return { ok: true, arrayBuffer: async () => Uint8Array.from(fs.readFileSync(FILE5)).buffer }; } if (/\/sound\/hotell\.mp3\?v=\d+$/.test(url)) { fetched4++; return { ok: true, arrayBuffer: async () => Uint8Array.from(fs.readFileSync(FILE4)).buffer }; } fetched++; assert(/\/sound\/lyder\.mp3\?v=\d+$/.test(url), url); const b = answer(); return b ? { ok: true, arrayBuffer: async () => Uint8Array.from(b).buffer } : { ok: false }; };

const { audio, EFFECTS, OLD_EFFECTS } = await import('../js/audio.js'), { SPRITE } = await import('../js/audio2.js'), hotell = await import('../js/audio4.js'), { SPRITE4 } = hotell, himmel = await import('../js/audio5.js'), { SPRITE5 } = himmel;
const clips = `${SPRITE.map}|${SPRITE4.map}|${SPRITE5.map}`.split('|').flatMap((list, part) => list.split(',').map((r) => r.trim().split(' ')).map(([name, at, ms]) => ({ name, part, from: at / 1000, len: ms / 1000 }))), bytes = SPRITE.parts.reduce((a, b) => a + b);
const which = (s) => clips.find((c) => c.part === s.part && Math.abs(c.from + LATE - s.from) < 0.002)?.name;
const play = (type, e, wait = 3) => { clock += wait; started.length = 0; audio.play(type, e); return started.map(which); };
const tests = [], test = (name, f) => tests.push([name, f]);

test('kartet passer til fila, og ingen lyder ligger oppå hverandre', () => {
  assert.equal(fs.statSync(FILE).size, bytes, 'kjør sound/lag.py på nytt'); assert(bytes < 420000, 'fila er blitt for stor'); assert.equal(fs.statSync(FILE4).size, SPRITE4.parts.reduce((a, b) => a + b), 'kjør BOK=hotell sound/lag.py på nytt'); assert(fs.statSync(FILE4).size < 130000); assert.equal(fs.statSync(FILE5).size, SPRITE5.parts.reduce((a, b) => a + b), 'kjør BOK=himmel sound/lag.py på nytt'); assert(fs.statSync(FILE5).size < 370000);
  clips.forEach((c, i) => { assert(c.from >= 0.2 && c.len > 0.03 && c.len < 3, c.name); if (i && clips[i - 1].part === c.part) assert(c.from >= clips[i - 1].from + clips[i - 1].len + 0.03, c.name); });
});
test('spiller de enkle lydene til opptakene er klare, og gir seg ikke om hentingen feiler', async () => {
  answer = () => null; audio.unlock(); await new Promise((r) => setTimeout(r, 5)); assert.equal(fetched, 1);
  for (const type of OLD_EFFECTS) { play(type); assert(started.length && started.every((s) => s.synth), type); }
  audio.unlock(); await new Promise((r) => setTimeout(r, 5)); assert.equal(fetched, 1, 'skal vente litt før den prøver igjen');
  const now = Date.now; Date.now = () => now() + 60000; answer = () => fs.readFileSync(FILE); audio.unlock(); for (let i = 0; i < 200 && !audio.ready; i++) { await new Promise((r) => setTimeout(r, 10)); audio.unlock(); } Date.now = now;
  assert.equal(fetched, 2); assert(audio.ready);
});
test('hotellets lyder hentes for seg når man sjekker inn, og de enkle spilles så lenge', async () => {
  const e = { x: 5000, y: 0 }; audio.hotel = 1; assert.equal(fetched4, 1); play('fikset', e); assert(started.length && started.every((s) => s.synth)); assert.equal(play('key').length, 1);
  for (let i = 0; i < 200 && !(play('fikset', e)[0] || '').startsWith('h_'); i++) await new Promise((r) => setTimeout(r, 10)); assert.equal(play('fikset', e)[0].split('/')[0], 'h_fikset'); assert.equal(fetched4, 1); audio.hotel = 0;
});
test('himmelens lyder hentes for seg når man kommer opp dit, og de enkle spilles så lenge', async () => {
  const e = { x: 5000, y: 0 }; assert.equal(fetched5, 0); audio.sky = 1; assert.equal(fetched5, 1); play('nys', e); assert(started.length && started.every((s) => s.synth)); assert.equal(play('key').length, 1);
  for (let i = 0; i < 300 && !(play('nys', e)[0] || '').startsWith('s_'); i++) await new Promise((r) => setTimeout(r, 10)); assert.equal(play('nys', e)[0].split('/')[0], 's_nys'); assert.equal(fetched5, 1); audio.sky = 0;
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
const several = (type) => { const [now] = play(type); return clips.filter((c) => c.name.split('/')[0] === now.split('/')[0]).length > 1; };
test('den samme utgaven kommer aldri to ganger på rad', () => {
  for (const type of EFFECTS.filter((t) => t.includes(':') && (/^[45]:/.test(t) ? several(t) : !t.startsWith('3:') || ['3:krok', '3:ombord', '3:rakett', '3:smell'].includes(t)))) { let old = ''; for (let i = 0; i < 40; i++) { const [now] = play(type); assert.notEqual(now, old, type); old = now; } }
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
// ---------- verden 4 ----------
const E = (more) => ({ x: 5000, y: 0, ...more }), base = (n) => n && n.split('/')[0];
test('alt hotellet melder fra om, har en lyd, både som opptak og enkel, og bare der', () => {
  const names = ['stay', 'vakne', 'hansker', 'tuck', 'fikset', 'stol', 'puter', 'heis', 'rulle', 'parkert', 'teer', 'vindu', 'plask', 'felle', 'suge', 'press', 'pip', 'floyte', 'spyl', 'skilt', 'reprise', 'klem', 'glad', 'lei', 'warn', 'slam', 'seng', 'baeres'];
  for (const n of names) assert.notEqual(base(play(n, E())[0])?.slice(0, 2), 'h_', n); // utenfor hotellet er det ingenting nytt
  audio.hotel = 2; for (const n of names) assert.equal(base(play(n, E())[0])?.slice(0, 2), 'h_', n);
  assert.deepEqual(play('pip', E({ langt: 1 })), ['h_pip_langt']); assert.equal(base(play('jump', E())[0]), 'hopp8'); assert.deepEqual(play('key', E()), ['nokkel']); assert.equal(base(play('spring', E())[0]), 'sprett');
  const up = Array.from({ length: 10 }, (_, i) => { play('klokke', E({ i })); return started[0].rate * (which(started[0]) === 'h_klokke_hoy' ? 2 : 1); }); assert.deepEqual(up, [...up].sort((a, b) => a - b)); assert.equal(new Set(up.map((q) => q.toFixed(3))).size, 10);
  audio.classic = true; for (const n of [...names, 'klokke']) { play(n, E({ i: 3 })); assert(started.length && started.every((s) => s.synth), n); } audio.classic = false; audio.hotel = 0;
});
test('alt reglene i hotellet melder fra om, har en lyd', () => {
  const dir = new URL('../js/', import.meta.url), files = ['folk.js', 'hotel.js', ...['hotel', 'w4'].flatMap((d) => (fs.existsSync(new URL(d, dir)) ? fs.readdirSync(new URL(d, dir)).map((f) => `${d}/${f}`) : []))].filter((f) => fs.existsSync(new URL(f, dir)));
  const types = new Set(files.flatMap((f) => [...fs.readFileSync(new URL(f, dir), 'utf8').matchAll(/\btell\(s, '(\w+)'/g)].map((m) => m[1]))), silent = [];
  audio.hotel = 1; for (const t of types) if (!play(t, E({ i: 1 })).length) silent.push(t); audio.hotel = 0; assert.deepEqual(silent, [], 'uten lyd, legg dem inn i js/audio4.js');
});
test('hvert dødsfall i hotellet er én tone videre i melodien, også når ti dør på én gang', () => {
  audio.hotel = 1; const note = (r) => Math.round(76 + 12 * Math.log2(r)), at = (total) => { clock += 5; audio.watch({ level: 15, tick: ++tick, deathsTotal: total, objects: [], players: [P('a', 0, 400)] }); started.length = 0; };
  const tune = []; for (let n = 0; n < 8; n++) { at(16 + n); audio.play('stay', E({ who: 'a', cause: 'h_teppe' })); assert.equal(started.length, 1); tune.push(note(started[0].rate)); } assert.deepEqual(tune, hotell.PLING);
  at(0); for (let i = 0; i < 10; i++) audio.play('stay', E({ who: 'p' + i, cause: 'h_bad' })); assert(started.length >= 8 && started.length <= 10); started.forEach((s, i) => assert(!i || (s.at - started[i - 1].at > 0.1 && note(s.rate) !== note(started[i - 1].rate)))); assert(started.at(-1).at - clock < 1.1);
  audio.hotel = 0;
});
test('en gjest hører det som gjelder alle, det som gjelder en selv, og det som skjer like ved', () => {
  audio.hotel = 3; const heard = (type, e) => { clock += 3; audio.watch({ level: 17, tick: ++tick, deathsTotal: 0, objects: [], players: [P('a', 0, 400), P('b', 3000, 400)] }, 'a'); started.length = 0; audio.play(type, e); return started.length > 0; };
  for (const type of ['stay', 'fikset', 'pip', 'floyte', 'klem', 'klokke']) assert(heard(type, { x: 3000, y: 400, who: 'b', i: 1 }), type);
  for (const type of ['plask', 'rulle', 'suge', 'vakne', 'spyl', 'warn', 'press']) { assert(!heard(type, { x: 3000, y: 400, who: 'b' }), type); assert(heard(type, { x: 200, y: 400 }), type); assert(heard(type, { x: 3000, y: 400, who: 'a' }), type); }
  audio.hotel = 0; audio.watch({ level: 17, tick: ++tick, deathsTotal: 0, objects: [], players: [] });
});
test('hjul som ruller, støvsugeren og andeføttene høres av seg selv, og står de stille, er det stille', () => {
  audio.hotel = 2; const run = (type, st, more = {}, speed = 2, me) => { clock += 9; started.length = 0; show({ level: 16, objects: [{ id: 'q', type, st, x: 100, y: 300, w: 160, h: 40, ...more }] }, me); for (let i = 1; i <= 120; i++) show({ level: 16, objects: [{ id: 'q', type, st, x: 100 + i * speed, y: 300, w: 160, h: 40, ...more }] }, me); return started.map(which).map(base); };
  const rolls = run('bed', 1); assert(rolls.length >= 4 && rolls.length <= 6 && rolls.every((n) => n === 'h_rulle'), rolls.join()); assert.deepEqual(run('bed', 0, {}, 0), []); assert.deepEqual(run('bed', 2), []); assert.equal(run('bed', 3)[0], 'h_teer');
  assert.equal(run('trap', 2, { kind: 'chaser' }, 3)[0], 'h_suge'); assert.deepEqual(run('trap', 3, { kind: 'chaser' }, 0), []); assert.deepEqual(run('trap', 2, { kind: 'hole' }, 0), []); assert.equal(run('duck', 2, { look: 1 })[0], 'h_vralt'); assert.equal(run('jakt', 2, { skin: 'and' })[0], 'h_vralt'); assert.equal(run('pool', 2, {}, 0)[0], 'h_skvulp'); assert.deepEqual(run('pool', 0, {}, 0), []);
  assert.deepEqual(play('pip', E({ langt: 1 })), ['h_pip_langt']); assert.equal(run('jakt', 2, { skin: 'armer' })[0], 'h_armer'); assert.equal(base(play('pip', E({ langt: 1 }))[0]), 'h_armer'); show({ level: 16 }); assert.deepEqual(run('bed', 1, { off: 1 }), []);
  assert(run('bed', 1, {}, 1, 'a').length > 2); show({}); audio.hotel = 0; assert.deepEqual(run('bed', 1), []);
});
test('heismusikken: klokka passer til hver akkord, takten går opp, og den varer lenge før den gjentar seg', () => {
  const { LOUNGE, LOBBY, LOBBY_STEP, CHORDS, BARS, PLING, SCALE, playLobby } = hotell, bells = new Set([0, 4, 7, 9]);
  assert.equal(LOUNGE.reduce((a, [, l]) => a + l, 0), 128); assert.equal(BARS.length, 16); assert.equal(LOBBY.length, LOBBY_STEP.length); assert(LOBBY_STEP.reduce((a, b) => a + b, 0) > 150);
  for (const m of PLING) assert(bells.has(m % 12)); for (const c of Object.values(CHORDS)) for (const m of c) assert(!bells.has((m + 1) % 12), String(m)); assert.equal(SCALE.length, 10);
  const count = (voices) => { let n = 0; const tone = () => n++, hiss = () => n++; for (let i = 0; i < LOBBY.length; i++) playLobby(i, 0, null, { tone, hiss, freq: (m) => m }, voices); return n; }, n = [1, 2, 3, 4, 5].map(count); n.forEach((x, i) => assert(!i || x > n[i - 1], n.join())); assert(n[4] / (LOBBY.length * 0.3125) < 26, 'for mange stemmer på en gammel telefon');
});
test('når anda lener seg ned og lytter, tier musikken, og ikke ellers', () => {
  assert(hotell.createHotelEars()({ objects: [{ id: 'd', type: 'duck', look: 2, x: 0 }] }, 0, () => false).quiet); assert(!hotell.createHotelEars()({ objects: [{ id: 'd', type: 'duck', look: 1, x: 0 }] }, 0, () => true).quiet);
});
// ---------- verden 5 ----------
const SKYS = ['poff', 'fnis', 'pust', 'gjesp', 'nys', 'hvile', 'stige', 'hent', 'vind', 'warn', 'slam', 'plopp', 'prrt', 'krasj', 'gjess', 'stille', 'lokk', 'landet', 'hikk', 'gulp', 'smitte', 'bo', 'knas', 'bjelle', 'band', 'stjerne', 'bilde', 'himmel', 'inn', 'ut', 'knagg', 'snur', 'hengt', 'trampe', 'ringer', 'hand', 'slumre', 'bom', 'flat', 'av', 'ferdig', 'vaken', 'snork', 'drag', 'trille', 'takk', 'hjerte', 'glo', 'opp'];
test('alt planen for verden 5 nevner, har en lyd, både som opptak og enkel, og bare der', () => {
  for (const n of SKYS) assert.notEqual(base(play(n, E())[0])?.slice(0, 2), 's_', n);
  audio.sky = 2; for (const n of SKYS) assert.match(base(play(n, E())[0]) || n, /^(s_)/); assert.equal(base(play('jump', E())[0]), 'hopp8'); assert.deepEqual(play('key', E()), ['nokkel']);
  for (const [n, m] of [['fall', 's_poff'], ['tuck', 's_hent'], ['baeres', 's_hent'], ['pling', 's_bjelle']]) assert.equal(base(play(n, E())[0]), m); assert.deepEqual([1, 2, 3].map((n) => base(play('hikk', E({ n }))[0])), ['s_hikk', 's_hikk2', 's_hikkstor']); assert.deepEqual([1, 2, 3, 4].map((size) => play('prrt', E({ size }))[0]), ['s_prrt1', 's_prrt2', 's_prrt3', 's_prrt4']);
  audio.classic = true; for (const n of SKYS) { play(n, E({ i: 3, n: 2 })); assert(started.length && started.every((s) => s.synth), n); } audio.classic = false; audio.sky = 0;
});
test('alt reglene over skyene melder fra om, har en lyd', () => {
  const dir = new URL('../js/', import.meta.url), files = ['folk.js', 'sky.js', ...['sky', 'w5'].flatMap((d) => (fs.existsSync(new URL(d, dir)) ? fs.readdirSync(new URL(d, dir)).map((f) => `${d}/${f}`) : []))].filter((f) => fs.existsSync(new URL(f, dir)));
  const code = files.map((f) => fs.readFileSync(new URL(f, dir), 'utf8')).join('\n'), types = new Set([...code.matchAll(/\btell\(s, ([^;]*?), \w/g)].flatMap((m) => [...m[1].matchAll(/'(\w+)'/g)]).concat([...code.matchAll(/events\.push\(\{ type: '(\w+)'/g)]).map((m) => m[1])), silent = [];
  audio.sky = 1; for (const t of types) if (!play(t, E({ i: 1, n: 1 })).length) silent.push(t); audio.sky = 0; assert.deepEqual(silent, [], 'uten lyd, legg dem inn i js/audio5.js');
});
const semi = (s, from) => Math.round(from + 12 * Math.log2(s.rate)), PENTA = new Set([0, 2, 4, 7, 9]);
test('hver plass har sin tone, takkene stiger, og alt med en tone passer sammen', () => {
  audio.sky = 3; audio.watch({ level: 22, tick: ++tick, deathsTotal: 0, objects: [], players: Array.from({ length: 10 }, (_, i) => P('p' + i, i * 60, 400, { seat: (i + 3) % 10 })) });
  const note = () => semi(started[0], which(started[0]).endsWith('_hoy') ? 84 : 72), bands = Array.from({ length: 10 }, (_, i) => { play('band', E({ who: 'p' + i })); return note(); }); assert.equal(new Set(bands).size, 10); assert.equal(bands[7], himmel.BAND[0], 'plass 0'); play('band', E({ who: 'p0', i: 7 })); assert.equal(note(), himmel.BAND[7]);
  for (const n of [1, 2, 5, 8, 10]) { const row = Array.from({ length: n }, (_, i) => { play('takk', E({ i, n })); return note(); }); assert.deepEqual(row, [...row].sort((a, b) => a - b)); assert.equal(new Set(row).size, n); if (n <= 8) assert.equal(row.at(-1), 84); }
  for (const m of [...himmel.BAND, ...himmel.TAKK, ...himmel.BELLS, ...himmel.RING, ...himmel.MORNING.map((q) => q[0])]) assert(PENTA.has(m % 12), String(m)); audio.sky = 0;
});
test('vekkerklokka ringer melodien, én tone om gangen, og begynner på nytt når den er blitt slumret', () => {
  audio.sky = 5; const ring = (wait) => { play('ringer', E(), wait); return semi(started[0], 76); }; assert.deepEqual([9, 1, 1, 1, 1, 1].map(ring), [79, 76, 74, 72, 74, 76]); assert.equal(ring(2.2), 79); clock += 0.2; started.length = 0; audio.play('ringer', E()); assert.equal(started.length, 0); audio.sky = 0;
});
test('en korktone høyere for hvert hull som er tett, og luften siver bare fra de åpne', () => {
  audio.sky = 1; const holes = (tight, all = 4) => Array.from({ length: all }, (_, i) => ({ id: 'h' + i, type: 'hull', x: i * 40, y: 300, w: 40, h: 40, st: i < tight ? 2 : 1, who: i < tight ? i : -1, off: 0 })), hear = (list) => { clock += 9; started.length = 0; for (let i = 0; i < 120; i++) show({ level: 20, objects: list }); return started.map(which).map(base); };
  const air = hear(holes(2)); assert(air.length >= 3 && air.length <= 5 && air.every((n) => n === 's_siv'), air.join()); assert.deepEqual(hear(holes(4)), []); assert.deepEqual(hear(holes(0).map((h) => ({ ...h, off: 1 }))), []);
  const rate = [1, 2, 3].map((n) => { show({ level: 20, objects: holes(n) }); clock += 3; started.length = 0; audio.play('plopp', E()); return started.find((s) => base(which(s)) === 's_plopp').rate; }); assert(rate[0] < rate[1] && rate[1] < rate[2]); audio.sky = 0;
});
test('sola snorker til klokka ringer, dyna og hjulene høres når de går, og døra takker først', () => {
  audio.sky = 5; const run = (from, to = from, move = 0) => { show({ level: 24 }); show({ level: 23 }); clock += 9; started.length = 0; for (let i = 0; i < 180; i++) show({ level: 24, objects: (i < 90 ? from : to).map((o) => ({ id: o.type, x: 100 + i * move, y: 300, w: 80, h: 80, ...o })) }); return [...new Set(started.map(which).map(base))]; };
  assert.deepEqual(run([{ type: 'sol', st: 0 }, { type: 'klokke', st: 0 }]), ['s_snork']); assert.deepEqual(run([{ type: 'sol', st: 0 }, { type: 'klokke', st: 1 }]), []); assert.deepEqual(run([{ type: 'klokke', st: 1 }], undefined, 2), ['s_trille']); assert.deepEqual(run([{ type: 'dyne', st: 2, v: 1 }]), ['s_drag']); assert.deepEqual(run([{ type: 'dyne', st: 0, v: 0 }]), []);
  assert.deepEqual(run([{ type: 'sol', st: 1 }], [{ type: 'sol', st: 2 }]), ['s_hjerte']); assert.deepEqual(run([{ type: 'dress', st: 1, uro: 1 }]), ['s_trampe']); show({ level: 1 }); audio.sky = 0;
});
test('en gjest over skyene hører det som gjelder alle, seg selv og det som skjer like ved', () => {
  audio.sky = 2; const heard = (type, e) => { clock += 3; audio.watch({ level: 21, tick: ++tick, deathsTotal: 0, objects: [], players: [P('a', 0, 400), P('b', 3000, 400)] }, 'a'); started.length = 0; audio.play(type, e); return started.length > 0; };
  for (const type of ['hikk', 'stjerne', 'ringer', 'hand', 'takk', 'prrt', 'opp', 'key', 'door']) assert(heard(type, { x: 3000, y: 400, who: 'b', i: 1 }), type);
  for (const type of ['poff', 'fnis', 'band', 'ut', 'jump', 'land', 'plopp', 'knas']) { assert(!heard(type, { x: 3000, y: 400, who: 'b' }), type); assert(heard(type, { x: 200, y: 400 }), type); assert(heard(type, { x: 3000, y: 400, who: 'a' }), type); }
  audio.sky = 0; audio.watch({ level: 21, tick: ++tick, deathsTotal: 0, objects: [], players: [] });
});
test('den store ferden varer i ti sekunder, og blir borte når brettet er over', () => {
  audio.sky = 1; const got = play('prrt', E({ langt: 1 })); assert(got.length > 12 && got.every((n) => /^s_prrt\d$/.test(n))); const last = started.at(-1); assert(last.at - clock > 9 && last.at + last.len - clock < 10.2);
  started.forEach((s, i) => { if (i) assert(s.at - started[i - 1].at < 0.9, 'for langt hull'); }); audio.sky = 0;
});
test('musikken over skyene: samme melodi, litt lengre for hvert brett, og aldri ferdig', () => {
  const { MORNING, GROWS, SKY, SKY_TEMPO, SKY_CHORDS, SKY_BARS, playSky } = himmel, top = new Set([...PENTA]); assert.equal(MORNING.reduce((a, [, l]) => a + l, 0), 48); assert.equal(GROWS[0], 4); GROWS.forEach((n, i) => assert(n < MORNING.length && (!i || n > GROWS[i - 1]))); assert.equal(SKY_BARS.length, 16);
  for (const c of Object.values(SKY_CHORDS)) for (const m of c) assert(!top.has((m + 1) % 12), String(m)); // ingen tone rett under en av effektenes toner
  SKY.forEach((line, i) => { assert(line.length === SKY[0].length && line.length * SKY_TEMPO[i] > 140, 'for kort'); for (const at of line) for (const [k, m, l, g] of at) assert(typeof k === 'string' && l >= 0 && g > 0 && g <= 1.2 && (k === 'vind' || (m > 40 && m < 98)), [i, k, m, l, g].join()); });
  const count = (stage) => { let n = 0; for (let i = 0; i < SKY[0].length; i++) playSky(i, 0, null, { tone: () => n++, hiss: () => n++, freq: (m) => m }, stage); return n / SKY[0].length / SKY_TEMPO[stage - 1]; }, n = [1, 2, 3, 4, 5].map(count); assert(n[4] > n[0] && Math.max(...n) < 26, n.join());
  const rows = SKY.map((l) => JSON.stringify(l.slice(0, 192))); assert.equal(new Set(rows).size, 5); for (const line of SKY) assert.notEqual(JSON.stringify(line.slice(0, 192)), JSON.stringify(line.slice(192, 384)));
});
test('uten lyd eller med rare bilder skjer det ingenting', () => {
  audio.muted = true; assert.deepEqual(play('win'), []); audio.muted = false; audio.watch({}); audio.watch(null); play('finnes ikke'); assert.equal(started.length, 0);
});

let bad = 0;
for (const [name, f] of tests) try { await f(); console.log('ok  ', name); } catch (e) { bad++; console.log('FEIL', name, '\n    ', e.message); }
console.log(`${tests.length - bad} av ${tests.length}`); process.exit(bad ? 1 : 0);
