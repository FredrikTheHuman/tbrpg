// Effektene er opptak av ekte instrumenter og håndlagde lyder, pakket i sound/lyder.mp3 (se sound/lag.py).
// Fila hentes i bakgrunnen. Til den er klar, eller om den aldri kommer, spilles enklere lyder laget her i koden.
//   audio.unlock()     kall fra første trykk (touchend/pointerup/click/keydown). Trygt å kalle hver gang.
//   audio.play(type)   jump land button key door fall win, og join tap leave til menyene,
//                      tally (et nytt navn på resultatlista) og award (tittelen til den med flest fall)
//   audio.play('die', hendelsen)   verden 2: egen lyd for hver årsak (se audio2.js)
//   audio.watch(bildet, minId)   kalles for hvert bilde, før play: hvem hoppet, hvor langt falt de, og flytter noe på seg?
//                      Med minId høres bare det som skjer nær den spilleren. Kan utelates, da blir lydene litt enklere
//   audio.play('tally', { n })   teller opp en liste med n navn
//   audio.classic      sett true for å høre de enkle lydene (test/lyd.html)
//   audio.evil         sett true på brettene i verden 2: da spilles den slemme musikken
//   audio.market       det samme for verden 3: egen musikk, og lydene som begynner med «3:» (se audio3.js)
//   audio.hotel        verden 4: 0 utenfor, 1-5 på brettene der. Egen musikk, og lydene som begynner med «4:» (se audio4.js)
//   audio.sky          verden 5: 0 utenfor, 1-5 på brettene der. Egen musikk, og lydene som begynner med «5:» (se audio5.js)
//   audio.music(true)  rolig julesløyfe, starter så snart lyden er låst opp
//   audio.muted        les eller sett, huskes til neste gang
// Med ti spillere kommer det mange like lyder tett: da blir hver av dem svakere og får litt ulik tone.
// Melodiene er i det fri: "Jingle Bells" (1857) og "Deck the Halls" (walisisk, 1500-tallet).

import { evilSounds, playLair, LAIR, LAIR_STEP, SPRITE } from './audio2.js';
import { marketSounds, playFair, FAIR, FAIR_STEP, beat } from './audio3.js';
import { hotelSounds, hotelClips, hotelSound, createHotelEars, playLobby, LOBBY, LOBBY_STEP, EVERYBODY, SPRITE4 } from './audio4.js';
import { skySounds, skyClips, skySound, createSkyEars, playSky, SKY, SKY_TEMPO, TONES, EVERYBODY5, GAPS, HUSHES, WAKES, SPRITE5 } from './audio5.js';

const STORE = 'snackpark-muted';
let ctx = null, master = null, fx = null, soft = null, tune = null, noiseBuf = null;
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
  // Opptakene går gjennom sitt eget løp: litt lavere, og uten det skarpeste og det dypeste. Resten av det voldsomme er tatt i oppskriftene.
  const boom = ctx.createBiquadFilter(), sharp = ctx.createBiquadFilter();
  soft = ctx.createGain(); soft.gain.value = 0.85;
  boom.type = 'lowshelf'; boom.frequency.value = 190; boom.gain.value = -6;
  sharp.type = 'highshelf'; sharp.frequency.value = 3800; sharp.gain.value = -5;
  soft.connect(boom); boom.connect(sharp); sharp.connect(fx);
  fx.connect(master); tune.connect(master); master.connect(limit);
  // Dør ti på én gang, slipper toppene gjennom begrenseren. Her rundes de av i stedet for å sprake. Under 0,75 endres ingenting.
  const half = ctx.createGain(), round = ctx.createWaveShaper(); half.gain.value = 0.5;
  round.curve = Float32Array.from({ length: 4097 }, (_, i) => { const x = (i / 2048 - 1) * 2, a = Math.abs(x); return a < 0.75 ? x : Math.sign(x) * (0.75 + 0.22 * Math.tanh((a - 0.75) / 0.22)); });
  limit.connect(half); half.connect(round); round.connect(ctx.destination);
  noiseBuf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.6), ctx.sampleRate);
  const d = noiseBuf.getChannelData(0); let seed = 7;
  for (let i = 0; i < d.length; i++) { seed = (seed * 16807) % 2147483647; d[i] = seed / 1073741824 - 1; }
}

function tone(out, at, f, dur, gain, { type = 'sine', to = 0, attack = 0.006, hold = 0 } = {}) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, at); if (to) o.frequency.exponentialRampToValueAtTime(to, at + dur);
  g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(gain, at + attack); if (hold) g.gain.setValueAtTime(gain, at + attack + hold); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g); g.connect(out); o.start(at); o.stop(at + dur + 0.02);
}
function hiss(out, at, dur, gain, kind, f, attack = 0, loop = false) {
  const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuf; b.type = kind; b.frequency.value = f; b.Q.value = 0.8;
  if (attack) { g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(gain, at + attack); } else g.gain.setValueAtTime(gain, at);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  if (loop) s.loop = true; // vind varer lenger enn susen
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
Object.assign(FX, evilSounds({ tone, hiss, bell, pitch: () => pitch }), marketSounds({ tone, hiss, bell, pitch: () => pitch }));
let evil = false, market = false, hotel = 0, sky = 0;
// Klokka i hotellet: én tone videre i den lille melodien for hvert dødsfall, den samme på alle telefonene
let rung = 0, rungAt = -9;
const bells = t => { if (t - rungAt > 2) rung = seen.total; rungAt = t; return rung++; };
Object.assign(FX, hotelSounds({ tone, hiss, pitch: () => pitch, total: bells }), skySounds({ tone, hiss, pitch: () => pitch }));

let plingAt = 0;
// En gjest hører det alle skal høre, det som gjelder en selv, og det som skjer like ved. Verten hører alt.
function hears(type, e) {
  if (!guest || !e || EVERYBODY.test(type) || EVERYBODY5.test(type) || SHARED[type] || (e.who !== undefined && e.who === mine)) return true;
  const me = seen.list.find(p => p.id === mine);
  return !!me && Math.abs(e.x - me.x - 18) < 400 && Math.abs(e.y - me.y - 20) < 320;
}

// ---------- opptakene ----------
const CLIPS = {}, SIZE_ALL = SPRITE.parts.reduce((a, b) => a + b), SIZE_4 = SPRITE4.parts.reduce((a, b) => a + b), SIZE_5 = SPRITE5.parts.reduce((a, b) => a + b); // navn -> utgaver, hver med [start, lengde, del av fila], i sekunder
`${SPRITE.map}|${SPRITE4.map}|${SPRITE5.map}`.split('|').forEach((list, part) => { for (const row of list.split(',')) { const [name, at, ms] = row.trim().split(' '), key = name.split('/')[0]; (CLIPS[key] = CLIPS[key] || []).push([at / 1000, ms / 1000, part]); } });
let sprite = null, data = null, fetching = false, unpacking = false, tryAt = 0, classic = false;
const onPage = typeof window !== 'undefined';

// Lyden må passe til kartet i audio2.js, ellers er den ene fila nyere enn den andre: da duger de enkle lydene.
async function fetchClips() {
  if (!onPage || fetching || unpacking || sprite || data || Date.now() < tryAt) return;
  fetching = true;
  try {
    const res = await fetch(`${new URL('../sound/lyder.mp3', import.meta.url).href}?v=${SIZE_ALL}`), got = res.ok ? await res.arrayBuffer() : null;
    if (!got || got.byteLength !== SIZE_ALL) throw new Error('lyd');
    data = got; if (ctx) loadClips(ctx);
  } catch (e) { tryAt = Date.now() + 20000; } // prøver igjen ved et senere trykk
  fetching = false;
}
// Pakkes ut i bakgrunnen, én gang, lenge før spillet er i gang. Del for del, så bildet ikke hakker når hver av dem er ferdig.
// Nettlesere legger ulik stillhet foran en mp3: merket på 100 ms viser hvor mye.
export async function loadClips(context, file = data) {
  if (!file) return false;
  data = null; unpacking = true;
  try { sprite = await unpack(context, file, SPRITE.parts); } catch (e) { tryAt = Infinity; }
  unpacking = false; if (sprite && onPage) setTimeout(fetchHotel, 3000); // i god tid før noen sjekker inn
  return !!sprite;
}
async function unpack(context, file, parts) {
  const done = []; let from = 0;
  for (const size of parts) {
    const piece = file.slice(from, from += size), buf = await new Promise((yes, no) => { const p = context.decodeAudioData(piece, yes, no); if (p && p.catch) p.catch(no); });
    const d = buf.getChannelData(0), end = buf.sampleRate * 0.19; let i = 0;
    while (i < end && Math.abs(d[i]) < 0.25) i++;
    if (i >= end) throw new Error('merke');
    done.push({ buf, shift: i / buf.sampleRate - 0.1005 });
    if (onPage) await new Promise(next => setTimeout(next, 20)); // la bildet få puste
  }
  return done;
}
// Hotellets lyder ligger i en egen fil, og hentes først når de andre er på plass. Til da, eller om de aldri kommer, spilles de enkle.
let sprite4 = null, busy4 = false, try4 = 0;
export async function loadHotel(context, file) {
  try {
    if (!file) { const res = await fetch(`${new URL('../sound/hotell.mp3', import.meta.url).href}?v=${SIZE_4}`); file = res.ok ? await res.arrayBuffer() : null; }
    if (!file || file.byteLength !== SIZE_4) throw new Error('lyd');
    try { sprite4 = await unpack(context, file, SPRITE4.parts); } catch (e) { try4 = Infinity; }
  } catch (e) { try4 = Date.now() + 20000; }
  return !!sprite4;
}
function fetchHotel() { if (onPage && ctx && !sprite4 && !busy4 && Date.now() >= try4) { busy4 = true; loadHotel(ctx).then(() => { busy4 = false; }); } }

// Himmelens lyder og instrumentene i musikken der, på samme måte: hentes først når noen er på vei opp
let sprite5 = null, busy5 = false, try5 = 0;
export async function loadSky(context, file) {
  try {
    if (!file) { const res = await fetch(`${new URL('../sound/himmel.mp3', import.meta.url).href}?v=${SIZE_5}`); file = res.ok ? await res.arrayBuffer() : null; }
    if (!file || file.byteLength !== SIZE_5) throw new Error('lyd');
    try { sprite5 = await unpack(context, file, SPRITE5.parts); } catch (e) { try5 = Infinity; }
  } catch (e) { try5 = Date.now() + 20000; }
  return !!sprite5;
}
function fetchSky() { if (onPage && ctx && !sprite5 && !busy5 && Date.now() >= try5) { busy5 = true; loadSky(ctx).then(() => { busy5 = false; }); } }
const bank = part => (part < SPRITE.parts.length ? sprite[part] : (part -= SPRITE.parts.length) < SPRITE4.parts.length ? sprite4[part] : sprite5[part - SPRITE4.parts.length]);
// Én tone av et ekte instrument i musikken: nærmeste opptak, lagt på riktig høyde, og tonet ut når noten er over
function sample(name, m, at, out, dur, gain) {
  if (!sprite5 || classic) return false;
  const base = TONES[name].reduce((a, b) => (Math.abs(b - m) < Math.abs(a - m) ? b : a)), list = CLIPS[`m_${name}${name === 'vind' ? '' : base}`], [from, len, part] = list[Math.floor(at) % list.length], { buf, shift } = bank(part);
  const rate = Math.pow(2, (m - base) / 12), s = ctx.createBufferSource(), g = ctx.createGain(), play = Math.min(len, (dur + 0.12) * rate);
  s.buffer = buf; s.playbackRate.value = rate; g.gain.setValueAtTime(gain, at); if (play < len) g.gain.setTargetAtTime(0, at + dur - 0.02, 0.035);
  s.connect(g); g.connect(out); s.start(at, Math.max(0, from + shift), play + 0.02); return true;
}

const last = {}; // utgaven sist, så den samme aldri kommer to ganger på rad
function clip(name, at, out, gain = 1, rate = 1) {
  const list = CLIPS[name], n = list.length; let k = Math.floor(Math.random() * (last[name] === undefined ? n : n - 1)); if (k >= last[name] && n > 1) k++; last[name] = k = k % n;
  const s = ctx.createBufferSource(), g = ctx.createGain();
  const { buf, shift } = bank(list[k][2]);
  s.buffer = buf; s.playbackRate.value = rate; g.gain.value = gain * LEVEL; s.connect(g); g.connect(out); s.start(at, Math.max(0, list[k][0] + shift), list[k][1] + 0.02);
  return { s, g, end: at + list[k][1] / rate };
}
function hushClip(c, t) { // stopper noe som venter eller er i gang, uten knepp
  if (!c || c.end <= t) return;
  try { c.g.gain.setTargetAtTime(0, t, 0.012); c.s.stop(t + 0.06); } catch (e) { /* var alt ferdig */ }
}
const LEVEL = 1.1, up = n => Math.pow(2, n / 12), STAIR = [-5, -3, 0, 2, 4, 7, 9, 12, 14, 16];
const SIZE = [1.05, 0.96, 1.02, 1.1, 1.07, 1.14, 0.93, 1, 0.97, 1.04, 0.91, 1.01]; // stor eller liten stemme, etter figurnummer
const wide = (k, n) => (1 + ((SIZE[k] || 1) - 1) * n) * (0.98 + Math.random() * 0.04);

let squeaks = 0, chew = null, squeakAt = 0, lastDeath = -9, lastSad = -60, comment = null;
const dead = (name, odds = 0.12) => (t, out, e, who) => { // selve dødsfallet, og av og til en kommentar når det er blitt stille
  hushClip(comment, t); comment = null;
  const c = clip(name, t, out, 1, wide(who.char, 0.5)), calm = t - lastDeath > 3; lastDeath = t;
  if (!calm || Math.random() > odds) return;
  const sad = t - lastSad > 60 && Math.random() < 0.15; if (sad) lastSad = t;
  comment = clip(sad ? 'trist' : 'etter', c.end + 0.2, out, 0.7);
};
const one = (name, gain = 1, spread = 0.5) => (t, out, e, who) => { clip(name, t, out, gain, wide(who.char, spread)); };
const grown = who => (who.h > 50 ? 0.8 : who.h < 30 ? 1.25 : 1); // stor og liten på Nattmarkedet har hver sin stemme
const NEW = {
  jump: (t, out, e, who) => clip('hopp' + (who.char >= 0 ? who.char : 8), t, out, 0.8, (0.96 + Math.random() * 0.08) * grown(who)),
  land: (t, out, e, who) => {
    const far = who.drop || 0;
    if (who.under) { squeaks = squeaks * Math.exp((squeakAt - t) / 2) + 1; squeakAt = t; clip('hode', t, out, 1 / (0.4 + 0.6 * squeaks), wide(who.under.char, 1)); } // morsomt én gang, slitsomt i en kø
    clip(far > 240 ? 'land_c' : far > 130 ? 'land_b' : 'land_a', t, out, Math.min(1, (who.under ? 0.5 : 0.7) + far / 500), wide(who.char, 1));
  },
  door: (t, out, e, who, seen) => { // åpner seg, og stiger så for hver som kommer inn. Den med nøkkelen kan rekke begge deler på én gang
    if (seen.opening || !seen.done) clip('dor', t, out);
    if (seen.done) clip('inn', t + (seen.opening ? 0.3 : 0), out, 1, up(STAIR[Math.min(seen.done, 10) - 1]));
    seen.opening = false;
  },
  fall: (t, out, e, who) => { const c = clip('plask', t, out, 1, wide(who.char, 0.6)); if (t - lastDeath > 0.5) clip('blub', c.end + 0.1 + Math.random() * 0.15, out, 1, wide(who.char, 0.8)); lastDeath = t; },
  tally: (t, out, e) => { const n = Math.min(10, (e && e.n) || 1); for (let i = 0; i < n; i++) clip('tell', t + i * 0.075, out, 0.6 + 0.4 * i / n, up(n > 1 ? STAIR[i] : 0)); if (n > 1) clip('tell_ferdig', t + n * 0.075 + 0.03, out); },
  button: one('knapp', 1, 0), key: one('nokkel', 1, 0), win: one('seier', 1, 0), join: one('med'), leave: one('ut'), award: one('pris', 1, 0), tap: one('trykk'),
  push: one('dytt'), dunk: one('dunk'), lift: one('heis'), ding: one('pling', 1, 0), raft: one('flaate'), milestone: one('milepael', 1, 0), comment: one('etter', 0.75), sad: one('trist', 0.75),
  'die:pigg': dead('pigg'), 'die:hammer': dead('hammer'), 'die:klem': dead('klem'), 'die:ball': dead('riskule'), 'die:pinner': dead('pinner'), 'die:istapp': dead('istapp'), 'die:ert': dead('ert'), 'die:dor': (t, out, e, who) => { hushClip(chew, t); chew = null; dead('spist')(t, out, e, who); },
  eat: (t, out) => { chew = clip('spist', t, out, 0.55); }, // døra tok en annen, eller bare baderingen. Er det deg, kommer «die» i samme øyeblikk og overtar
  'fall:sjokolade': dead('bad'), 'fall:tidevann': dead('flo'), 'fall:gulv': dead('gulv'),
  'ring:ny': one('nyring'), 'ring:sprakk': one('ringsprakk'), warn: one('varsel', 1, 0), snap: one('klikk'), slam: one('smell'), spring: one('sprett'), flee: one('doraflykt'), lykt: one('lykt', 1, 0),
  '3:nam:stor': one('nam_stor'), '3:nam:liten': one('nam_liten'), '3:nam:te': one('nam_te'), '3:stor': one('stor'), '3:liten': one('liten'), '3:vanlig': one('vanlig'), '3:knekk': one('knekk', 1, 0),
  '3:lykta': one('lykta', 1, 0), '3:bytte': one('bytte', 1, 0), '3:krok': one('krok'), '3:ombord': one('ombord'), '3:avgang': one('avgang', 1, 0), '3:bytt': one('bytt', 1, 0),
  '3:hopp': one('ball_hopp', 1, 0), '3:dunk': one('ball_dunk', 1, 0), '3:bom': one('ball_bom', 1, 0), '3:plask': one('ball_plask', 1, 0), '3:velt': one('ball_velt', 1, 0), '3:framme': one('ball_framme', 1, 0),
  '3:tell': (t, out) => clip('telle', t, out, 1, up(2 * beat(t))), '3:naa': one('naa', 1, 0), '3:taiko': (t, out, e) => clip('trommeslag', t, out, 1, up(Math.min(4, 2 * (((e && e.n) || 1) - 1)))), '3:glipp': one('glipp', 1, 0),
  '3:nedtelling': one('nedtelling', 1, 0), '3:rakett': one('rakett', 0.9, 1.5), '3:smell': (t, out, e, who) => clip('stjerner', t, out, 1, up([-5, -3, 0, 2, 4][Math.max(0, who.char) % 5])),
};
Object.assign(NEW, hotelClips({ clip, one, total: bells }), skyClips({ clip, one }));

// ---------- hva skjer på skjermen? ----------
const SHARED = { win: 1, door: 1, key: 1, button: 1, tally: 1, award: 1, lykt: 1, fall: 1, '3:taiko': 1, '3:naa': 1, '3:bytt': 1, '3:framme': 1, '3:avgang': 1, '3:nedtelling': 1, '3:knekk': 1, '3:velt': 1 }; // dette spilles på alle telefonene omtrent samtidig: litt svakere hos gjestene
let guest = false, mine; // er dette en gjests telefon, og hvem er det sin?
const NOBODY = { char: -1, drop: 0, under: null };
let seen = { level: -1, tick: 0, players: new Map(), things: new Map(), list: [], done: 0, total: 0, open: false, opening: false }, pushAt = 0, raftAt = 0;
const fallen = () => seen.list.reduce((a, p) => (p.diedAt > (a ? a.diedAt : ctx.currentTime - 0.4) ? p : a), null); // i verden 1 sier ikke hendelsen hvem, og figuren er alt flyttet
let skyEars = createSkyEars(), flight = null; // flight: den lange ferden på brett 21, som må kunne stoppes
let ears = createHotelEars(), hush = false, hushAt = 0, armed = false; // hush: anda lytter, eller hotellet holder pusten. armed: det er gardinene som jager
const nearest = e => { if (e.type === 'fall' && !e.who) { const p = fallen(); if (p) return p; } let best = NOBODY, d = 70; for (const p of seen.list) { const q = Math.hypot(p.x + 18 - e.x, p.y + 40 - e.y); if (q < d || (e.who && p.id === e.who)) { d = e.who && p.id === e.who ? -1 : q; best = p; } } return best; };
function look(v, meId) {
  guest = meId !== undefined; mine = meId;
  const fresh = v.level !== seen.level || v.tick < seen.tick - 30;
  if (fresh) seen = { level: v.level, tick: v.tick, players: new Map(), things: new Map(), list: [], done: 0, total: v.deathsTotal, open: false, opening: false };
  if (fresh && sky) calmSky();
  seen.tick = v.tick; seen.list = v.players.map(p => {
    const m = seen.players.get(p.id) || { y: p.y, top: p.y, drop: 0 }; seen.players.set(p.id, m);
    if (Math.abs(p.y - m.y) > 120) m.top = p.y; // flyttet, ikke falt
    if (!p.ground) { m.top = Math.min(m.top, p.y); m.drop = p.y - m.top; } else { if (m.air) m.drop = Math.max(m.drop, p.y - m.top); m.top = p.y; }
    m.air = !p.ground; m.y = p.y; if (m.deaths !== undefined && p.deaths > m.deaths && ctx) m.diedAt = ctx.currentTime; m.deaths = p.deaths; return { id: p.id, char: p.char, seat: p.seat, x: p.x, y: p.y, h: p.h || 40, done: p.done, drop: m.drop, under: null, diedAt: m.diedAt || -9 };
  });
  // Romslig i høyden: på en jevn skjerm vises den som lander, fortsatt et stykke over hodet
  for (const p of seen.list) if (!p.done) p.under = seen.list.find(q => q !== p && !q.done && q.y - p.y > p.h - 18 && q.y - p.y < p.h + 16 && Math.abs(q.x - p.x) < 34) || null;
  seen.done = seen.list.filter(p => p.done).length;
  const open = !!(v.door && v.door.open); if (open && !seen.open && !fresh) seen.opening = true; seen.open = open; if (!open) seen.opening = false;
  const me = meId === undefined ? null : seen.list.find(p => p.id === meId), near = o => (meId === undefined ? true : !!me && me.x > o.x - 340 && me.x < o.x + o.w + 340);
  for (const o of v.objects) if (o.type === 'block' || o.type === 'lift' || o.type === 'mover') {
    const m = seen.things.get(o.id), dx = m ? Math.abs(o.x - m.x) : 0, dy = m ? o.y - m.y : 0, now = { x: o.x, y: o.y, on: o.on, fell: 0, rose: 0 };
    seen.things.set(o.id, now); if (!m || !near(o)) continue;
    if (o.type === 'block') {
      now.fell = dy > 0.2 ? m.fell + dy : 0;
      if (m.fell > 12 && dy <= 0.2) audio.play('dunk'); else if (dx > 0.2 && dx < 40 && ctx && ctx.currentTime > pushAt) { pushAt = ctx.currentTime + 0.27; audio.play('push'); }
    } else if (o.type === 'lift') {
      now.rose = dy > 0.1 ? 0 : m.rose - (dy < -0.1 ? dy : 0); now.still = dy < -0.1 ? 0 : (m.still || 0) + 1;
      if (!m.rose && now.rose) audio.play('lift'); else if (now.still > 8) { if (now.rose > 60) audio.play('ding'); now.rose = 0; }
    } else if (o.on && m.on === false && ctx && ctx.currentTime > raftAt) { raftAt = ctx.currentTime + 1.5; audio.play('raft'); }
  }
  if (hotel) {
    const { out, quiet, arms } = ears(v, ctx ? ctx.currentTime : 0, near);
    for (const type of out) audio.play(type, me ? { x: me.x, y: me.y, who: mine } : { x: -9999, y: 0 });
    armed = arms;
    if (quiet !== hush) { hush = quiet; if (ctx && timer) level(quiet ? 0 : 0.42, ctx.currentTime, quiet ? 0.12 : 0.5); }
  }
  if (hush && sky && sky < 5 && ctx && ctx.currentTime - hushAt > 9) { hush = false; if (timer) level(0.42, ctx.currentTime, 0.6); } // noen reiste seg, og det smalt aldri
  if (sky) seen.tight = v.objects.filter(o => o.type === 'hull' && o.st === 2 && !o.off).length;
  if (sky) for (const type of skyEars(v, ctx ? ctx.currentTime : 0, near)) audio.play(type, me ? { x: me.x, y: me.y, who: mine } : { x: -9999, y: 0 });
  // Rundt antall døde i verden 2, samtidig med at høyttaleren sier det. Bare hos verten, ellers kommer den fra ti telefoner i utakt.
  const before = seen.total, round = before < 10 ? 10 : before < 25 ? 25 : (Math.floor(before / 50) + 1) * 50; seen.total = v.deathsTotal;
  if (v.cp !== undefined && meId === undefined && before < round && v.deathsTotal >= round) setTimeout(() => audio.play('milestone'), 900);
}

// Nytt brett over skyene: ingen holder pusten lenger, og ferden er over
function calmSky() {
  if (flight && ctx) flight.gain.setTargetAtTime(0, ctx.currentTime, 0.05); flight = null; skyEars = createSkyEars();
  if (hush) { hush = false; if (ctx && timer) level(0.42, ctx.currentTime, 0.4); }
}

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
  if (evil) return playLair(i, at, tune, { tone, hiss, freq });
  if (market) return playFair(i, at, tune, { tone, hiss, freq });
  if (hotel) return playLobby(i, at, tune, { tone, hiss, freq }, hotel);
  if (sky) return playSky(i, at, tune, { tone, hiss, freq, sample }, sky);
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
  while (nextAt < ctx.currentTime + 0.45) { scheduleStep(pos, nextAt); const step = evil ? LAIR_STEP[pos] : market ? FAIR_STEP[pos] : hotel ? LOBBY_STEP[pos] : sky ? SKY_TEMPO[sky - 1] : STEP; pos = (pos + 1) % (evil ? LAIR : market ? FAIR : hotel ? LOBBY : sky ? SKY[sky - 1] : SONG).length; nextAt += step; }
}
const level = (g, at, soft) => { tune.gain.cancelScheduledValues(at); tune.gain.setTargetAtTime(g, at, soft); };
function startMusic() {
  if (timer || !wantMusic || !ctx || muted || document.hidden) return;
  tune.gain.cancelScheduledValues(ctx.currentTime); tune.gain.setTargetAtTime(0.42, ctx.currentTime, 0.1);
  timer = setInterval(pump, 120); pump();
}
function stopMusic() {
  if (timer) { clearInterval(timer); timer = 0; }
  if (ctx) { tune.gain.cancelScheduledValues(ctx.currentTime); tune.gain.setTargetAtTime(0, ctx.currentTime, 0.05); }
}

const DULL = { '4:pling': 1.6, '4:vakne': 2, '4:pip': 1, '4:slam': 1, '4:warn': 1, button: 1.5, slam: 1, snap: 1, '5:hikk': 1.5, '5:band': 1.2, '5:poff': 1.2, '5:fnis': 1, '5:plopp': 0.8, '5:prrt': 1, '5:inn': 1.2, '5:ut': 1.2, '5:siv': 1, '5:gulp': 1 }; // det som gjentar seg i takt, går fortere i bakgrunnen
export function fire(type, e, now) { // spiller av nå, eller på et tidspunkt på en OfflineAudioContext
  const fifth = type.startsWith('5:'), fourth = fifth || type.startsWith('4:'), recorded = (fifth ? sprite5 : fourth ? sprite4 : sprite) && !classic && NEW[type];
  if (!recorded && !FX[type]) return;
  const gap = GAPS[type] || (type === 'land' ? 0.09 : 0.05); // mange på en gang skal ikke bli bråk
  if (now - (lastPlay[type] ?? -1) < gap) return;
  busy[type] = (busy[type] || 0) * Math.exp(-(now - (lastPlay[type] ?? now)) / (DULL[type] || 0.35)) + 1; lastPlay[type] = now;
  pitch = [1, 1.09, 0.93, 1.16, 1.04, 0.88][wobble++ % 6];
  try {
    const who = e && Number.isFinite(e.char) ? { ...NOBODY, ...e } : e && e.x !== undefined ? nearest(e) : NOBODY, share = guest && (SHARED[type] || (fourth && (EVERYBODY.test(type) || EVERYBODY5.test(type)))) && !((type === 'fall' || fourth) && who.id === mine);
    const out = ctx.createGain(); out.gain.value = (share ? 0.6 : 1) * (fourth && e && e.low || 1) / (0.45 + 0.55 * busy[type]); out.connect(recorded ? soft : fx); if (type === '5:prrt:lang') flight = out;
    if (recorded) recorded(now + 0.002, out, e, who, seen); else FX[type](now + 0.005, out, e);
  } catch (x) { /* ignorer */ }
  if (type === 'win' || type === 'award') { tune.gain.cancelScheduledValues(now); tune.gain.setTargetAtTime(0.05, now, 0.08); tune.gain.setTargetAtTime(hush ? 0 : 0.42, now + (type === 'win' ? 2.6 : 1.7), 0.5); }
}

import { createFilmSound } from './film/sound.js';
// Filmene bruker den samme lydkjeden og den samme lydknappen. game: en lyd fra spillet, men på filmens volumknapp, så den også stopper når filmen gjør det.
const gameTo = (type, e, at, to) => { const s = soft, f = fx; soft = fx = to; try { fire(type, e, at); } finally { soft = s; fx = f; } };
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
        if (data) loadClips(ctx);
      }
      fetchClips();
      if (hotel) fetchHotel(); if (sky) fetchSky();
      if (ctx.state !== 'running') ctx.resume().then(startMusic, () => {}); else startMusic();
    } catch (e) { /* uten lyd går spillet like fint */ }
  },
  watch(view, meId) { try { look(view, meId); } catch (e) { /* lyden skal aldri stoppe spillet */ } },
  play(type, e) {
    const inn = hotel && !type.includes(':') && hotelSound(type, e, armed);
    if (inn && FX[inn]) type = inn;
    if (sky && !type.includes(':')) {
      const up = skySound(type, e); if (up && FX[up]) type = up;
      if (type === '5:band' && e.seat === undefined) { const p = seen.list.find(q => q.id === e.who); e = { ...e, seat: p ? (p.seat ?? seen.list.indexOf(p)) : 0 }; } // hver plass har sin tone
      if (type === '5:plopp' && !e.n) e = { ...e, n: seen.tight }; // en tone høyere for hvert hull som er tett
      const still = HUSHES.test(type); if (still || (hush && WAKES.test(type))) { hush = still; hushAt = ctx ? ctx.currentTime : 0; if (ctx && timer) level(still ? 0 : 0.42, ctx.currentTime, still ? 0.12 : 0.6); }
    }
    const here = `3:${type}${e && e.cause ? `:${e.cause}` : ''}`;
    if (market && e && FX[here]) type = here; // uten hendelse er det kaka som faller, ikke ballen
    else if (e && e.cause && (FX[type + ':' + e.cause] || NEW[type + ':' + e.cause])) type += ':' + e.cause;
    if (!ctx || muted || ctx.state !== 'running') return;
    if ((sky || type.startsWith('4:')) && !hears(type, e)) return;
    if (type !== '4:pling') return fire(type, e, ctx.currentTime);
    // Dør mange på én gang, ringer det én gang for hver, tett etter hverandre, i stedet for i munnen på hverandre
    const now = ctx.currentTime, at = Math.max(now, plingAt); if (at > now + 1) return;
    plingAt = at + 0.115; fire(type, at > now ? { ...e, low: 0.6 } : e, at);
  },
  film: createFilmSound(() => (ctx && !muted && ctx.state === 'running' ? { ctx, out: master, noise: noiseBuf, game: gameTo } : null)), // se film/sound.js
  music(on) { if (!on) guest = false; wantMusic = !!on; if (wantMusic) startMusic(); else stopMusic(); },
  get classic() { return classic; }, set classic(v) { classic = !!v; },
  get ready() { return !!sprite; },
  get evil() { return evil; },
  set evil(v) { if (evil !== !!v) { evil = !!v; pos = 0; } },
  get market() { return market; },
  set market(v) { if (market !== !!v) { market = !!v; pos = 0; } },
  get hotel() { return hotel; },
  set hotel(v) { v = Math.max(0, Math.min(5, v | 0)); if (!!hotel !== !!v) { pos = 0; hush = false; ears = createHotelEars(); if (timer) level(0.42, ctx.currentTime, 0.1); } hotel = v; if (v) fetchHotel(); },
  get sky() { return sky; },
  set sky(v) { v = Math.max(0, Math.min(5, v | 0)); if (sky === v) return; if (!sky !== !v) pos = 0; calmSky(); sky = v; if (v) fetchSky(); },
  get muted() { return muted; },
  set muted(v) {
    muted = !!v;
    try { localStorage.setItem(STORE, muted ? '1' : '0'); } catch (e) { /* privat modus */ }
    if (!ctx) return;
    master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setTargetAtTime(muted ? 0 : 0.9, ctx.currentTime, 0.03);
    if (muted) stopMusic(); else startMusic();
  },
};
export const EFFECTS = [...new Set([...Object.keys(FX), ...Object.keys(NEW)])], OLD_EFFECTS = Object.keys(FX);

// Hentes når siden er ferdig lastet, så lyden aldri kommer foran noe man venter på.
if (onPage) { const later = () => setTimeout(fetchClips, 400); if (document.readyState === 'complete') later(); else addEventListener('load', later, { once: true }); }
