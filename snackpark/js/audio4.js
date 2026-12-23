// Lydene og musikken på «Hotell Bare Hyggelig» (verden 4). Her er de enkle utgavene, laget i koden. Opptakene ligger i
// sound/hotell.mp3 (BOK=hotell python3 sound/lag.py), som hentes for seg, så lydene i verden 1-3 er de samme som før.
//
//   audio.hotel = 0          ikke i hotellet. 1-5: hvilket av de fem brettene. Musikken får én stemme til for hvert brett
//   audio.play('fikset', e)  i hotellet blir en hendelse til «4:fikset» når den finnes her. Hendelsen må være med (e), med x og y
//   Hendelser som har lyd:   stay (messingklokka, én tone for hvert dødsfall), vakne, hansker, tuck, fikset, stol, puter, heis,
//                            rulle, parkert, teer, vindu, plask, felle, suge, press, pip { langt }, floyte, spyl, skilt, reprise, klokke { i: 0-9 }, klem,
//                            seng (en ny seng er nådd), baeres (båret inn av hanskene), glad og lei (hotellets stemme: to toner opp, to toner ned), og warn og slam, som er mykere her enn på kjøkkenet
//   Hjul som ruller, støvsugeren, plasking, og anda og armene på vei høres av seg selv: se createHotelEars. Når anda lener seg ned og lytter, tier musikken.
//
// Musikken er heismusikk laget for spillet: 96 slag i minuttet, C-dur, seksten takter som kommer igjen fire ganger, hver gang
// spilt av noen andre. Akkordene er valgt slik at klokka (C, E, G, A) alltid passer, uansett når noen dør.

export const PLING = [72, 76, 79, 81, 84, 81, 79, 76]; // ti dødsfall blir en liten melodi
export const SCALE = [72, 74, 76, 79, 81, 84, 86, 88, 91, 93]; // klokkene i resepsjonen
export const LIFT = [[72, 0], [76, 1], [79, 2], [76, 3], [81, 4.5], [79, 5.5], [76, 7], [74, 8], [77, 9], [81, 10], [77, 11], [79, 12.5], [76, 13.5], [72, 15], [79, 16.5], [84, 17.5]]; // melodien i heisen: [tone, åttendedel]
export const LIFT_STEP = 0.29;

// Hva heter lyden til denne hendelsen? Tomt svar: den lyden den har i resten av spillet.
// arms: det er gardinene som kommer, ikke anda.
export function hotelSound(type, e, arms) {
  if (!e) return '';
  if (type === 'stay' || type === 'die') return '4:pling';
  if (type === 'tuck') return '4:hansker';
  if (type === 'klokke') return '4:klokke' + ((((e.i | 0) % 10) + 10) % 10 + 1);
  if (type === 'pip' && e.langt) return arms ? '4:armer' : '4:pip:langt';
  return '4:' + type;
}
// Dette hører alle, uansett hvor de er. Resten høres bare i nærheten.
export const EVERYBODY = /^4:(pling|fikset|pip|floyte|klokke|klem|glad|lei|skilt|seng|armer)/;

export function hotelSounds({ tone, hiss, pitch, total }) {
  const f = m => 440 * Math.pow(2, (m - 69) / 12);
  const brass = (out, t, m, d = 1, g = 0.14) => { tone(out, t, f(m), d, g, { type: 'triangle', attack: 0.009 }); tone(out, t, f(m) + 4.6, d * 0.8, g * 0.2, { attack: 0.01 }); tone(out, t, f(m) * 2, d * 0.6, g * 0.3, { attack: 0.009 }); tone(out, t, f(m) * 2.76, d * 0.16, g * 0.09, { attack: 0.009 }); };
  const wood = (out, t, m, g = 0.13, d = 0.14) => tone(out, t, f(m), d, g, { type: 'triangle', attack: 0.009 });
  const puff = (out, t, d, g, hz = 800) => hiss(out, t, d, g * 2, 'lowpass', hz, Math.min(0.02, d * 0.2)); // pute
  const wind = (out, t, d, g, hz = 800) => hiss(out, t, d, g * 2.4, 'bandpass', hz, d * 0.4); // hanske gjennom lufta
  const drop = (out, t, a, b, d = 0.1, g = 0.13) => tone(out, t, a, d, g, { to: b, attack: 0.012 });
  const duck = (out, t, d, p = 1, g = 0.09) => { tone(out, t, 640 * p, d * 0.45, g, { type: 'triangle', to: 880 * p, attack: 0.02, hold: d * 0.2 }); tone(out, t + d * 0.34, 880 * p, d * 0.66, g, { type: 'triangle', to: 610 * p, attack: 0.02, hold: d * 0.1 }); };
  const made = {
    '4:pling': (t, out) => brass(out, t, PLING[total(t) % PLING.length], 1.1, 0.13),
    '4:glad': (t, out) => { brass(out, t, 79, 0.5, 0.08); brass(out, t + 0.17, 84, 0.8, 0.09); },
    '4:lei': (t, out) => { brass(out, t, 81, 0.5, 0.1); brass(out, t + 0.22, 76, 0.9, 0.1); },
    '4:vakne': (t, out) => { tone(out, t, 240 * pitch(), 0.24, 0.18, { type: 'triangle', to: 480 * pitch(), attack: 0.015 }); tone(out, t + 0.2, 320 * pitch(), 0.16, 0.12, { to: 470 * pitch(), attack: 0.05 }); tone(out, t + 0.35, 470 * pitch(), 0.24, 0.13, { to: 330 * pitch(), attack: 0.03 }); },
    '4:hansker': (t, out) => { wind(out, t, 0.32, 0.09); puff(out, t + 0.28, 0.09, 0.12); },
    '4:fikset': (t, out) => { wood(out, t, 60); wood(out, t + 0.13, 63); brass(out, t + 0.31, 79, 0.3, 0.09); brass(out, t + 0.42, 84, 0.6, 0.1); },
    '4:stol': (t, out) => { puff(out, t, 0.4, 0.03, 600); puff(out, t + 0.38, 0.2, 0.12, 700); drop(out, t + 0.45, 260, 200, 0.2, 0.1); brass(out, t + 0.74, 79, 0.3, 0.06); brass(out, t + 0.85, 84, 0.5, 0.07); },
    '4:puter': (t, out) => [67, 72, 69, 76, 74, 79].forEach((m, i) => { puff(out, t + i * 0.085, 0.14, 0.12, 700); wood(out, t + i * 0.085, m, 0.09, 0.18); }),
    '4:heis': (t, out) => LIFT.forEach(([m, i]) => wood(out, t + i * LIFT_STEP, m, 0.09, 0.4)),
    '4:rulle': (t, out) => { hiss(out, t, 0.5, 0.12, 'lowpass', 700, 0.14); tone(out, t, 428, 0.45, 0.02, { attack: 0.15 }); },
    '4:parkert': (t, out) => { wood(out, t, 67, 0.13); wood(out, t + 0.07, 72, 0.13); drop(out, t + 0.18, 490, 340, 0.3, 0.12); },
    '4:teer': (t, out) => { for (let i = 0; i < 8; i++) wood(out, t + i * 0.066, [76, 79, 74, 77][i % 4], 0.12, 0.08); },
    '4:vindu': (t, out) => { wind(out, t, 0.55, 0.1, 700); [79, 84, 88].forEach((m, i) => brass(out, t + 0.12 + i * 0.07, m, 0.5, 0.05)); puff(out, t + 0.5, 0.35, 0.16); },
    '4:plask': (t, out) => { puff(out, t, 0.3, 0.13, 750); [310, 430, 520, 390].forEach((q, i) => drop(out, t + i * 0.09, q, q * 1.6, 0.1, 0.13 - i * 0.02)); },
    '4:felle': (t, out) => { wood(out, t, 64, 0.14); drop(out, t + 0.06, 760, 400, 0.26, 0.11); },
    '4:suge': (t, out) => { hiss(out, t, 0.6, 0.08, 'bandpass', 700, 0.2); tone(out, t, 294, 0.75, 0.035, { attack: 0.18, hold: 0.3 }); tone(out, t + 0.05, 392, 0.6, 0.035, { attack: 0.18, hold: 0.2, to: 440 }); },
    '4:press': (t, out) => { puff(out, t, 0.22, 0.14); hiss(out, t + 0.12, 0.4, 0.05, 'bandpass', 1300, 0.05); wood(out, t + 0.4, 72, 0.1, 0.26); },
    '4:pip': (t, out) => duck(out, t, 0.24, pitch()),
    '4:pip:langt': (t, out) => duck(out, t, 0.75, 1),
    '4:seng': (t, out) => { puff(out, t, 0.14, 0.09); wood(out, t + 0.06, 67, 0.11, 0.3); wood(out, t + 0.18, 72, 0.12, 0.5); },
    '4:baeres': (t, out) => { wind(out, t, 0.4, 0.07); [79, 76, 72].forEach((m, i) => wood(out, t + 0.12 + i * 0.16, m, 0.1, 0.4)); },
    '4:skvulp': (t, out) => { puff(out, t, 0.14, 0.06, 900); drop(out, t + 0.02, 420 * pitch(), 680 * pitch(), 0.1, 0.1); drop(out, t + 0.1, 360 * pitch(), 560 * pitch(), 0.09, 0.07); },
    '4:armer': (t, out) => { wind(out, t, 0.7, 0.09, 600); [55, 62, 67].forEach(m => tone(out, t + 0.1, f(m), 0.8, 0.045, { type: 'triangle', attack: 0.3, hold: 0.1 })); },
    '4:floyte': (t, out) => { tone(out, t, 1180, 0.13, 0.045, { to: 1240, attack: 0.025, hold: 0.04 }); tone(out, t + 0.16, 1200, 0.36, 0.05, { to: 1260, attack: 0.03, hold: 0.14 }); },
    '4:spyl': (t, out) => { hiss(out, t, 0.42, 0.08, 'bandpass', 950, 0.06); [420, 560, 380, 640].forEach((q, i) => drop(out, t + 0.06 + i * 0.07, q, q * 1.5, 0.08, 0.09)); drop(out, t + 0.4, 420, 240, 0.16, 0.11); },
    '4:skilt': (t, out) => { wood(out, t + 0.02, 64, 0.14); [72, 79, 84].forEach((m, i) => brass(out, t + 0.18 + i * 0.1, m, 0.6, 0.09)); },
    '4:reprise': (t, out) => { [72, 74, 76, 79, 81, 84].forEach((m, i) => tone(out, t + i * 0.06, f(m), 0.09, 0.07, { attack: 0.05 })); wood(out, t + 0.42, 72, 0.1, 0.4); },
    '4:klem': (t, out) => { [55, 60, 64, 69].forEach(m => tone(out, t + 0.1, f(m), 1.1, 0.05, { type: 'triangle', attack: 0.28, hold: 0.3 })); puff(out, t + 0.28, 0.2, 0.13, 600); tone(out, t + 0.42, 280, 0.5, 0.07, { to: 330, attack: 0.12, hold: 0.15 }); brass(out, t + 0.98, 84, 0.6, 0.05); },
    '4:warn': (t, out) => { wood(out, t, 72, 0.11, 0.2); wood(out, t + 0.11, 76, 0.12, 0.28); },
    '4:slam': (t, out) => { puff(out, t, 0.16, 0.13, 900); wood(out, t, 67, 0.16, 0.24); },
    '4:vralt': (t, out) => { puff(out, t, 0.12, 0.12, 800); tone(out, t + 0.03, 520 * pitch(), 0.12, 0.09, { type: 'triangle', to: 640 * pitch(), attack: 0.02 }); },
  };
  SCALE.forEach((m, i) => { made['4:klokke' + (i + 1)] = (t, out) => brass(out, t, m, 0.9, 0.12 - i * 0.006); });
  return made;
}

// De samme lydene som opptak. clip og one kommer fra audio.js: one(navn, styrke, hvor mye stemmen følger størrelsen)
export function hotelClips({ clip, one, total }) {
  const up = n => Math.pow(2, n / 12), bells = {};
  SCALE.forEach((m, i) => { const high = m > 81; bells['4:klokke' + (i + 1)] = (t, out) => clip(high ? 'h_klokke_hoy' : 'h_klokke', t, out, 1, up(m - (high ? 88 : 76))); });
  const brass = (out, t, m, g) => clip('h_pling', t, out, g, up(m - 76));
  return {
    ...bells,
    '4:pling': (t, out) => brass(out, t, PLING[total(t) % PLING.length], 1),
    '4:glad': (t, out) => { brass(out, t, 79, 0.6); brass(out, t + 0.17, 84, 0.65); },
    '4:lei': (t, out) => { brass(out, t, 81, 0.6); brass(out, t + 0.22, 76, 0.6); },
    '4:heis': (t, out) => LIFT.forEach(([m, i]) => clip('h_tone', t + i * LIFT_STEP, out, 0.8, up(m - 72))),
    '4:seng': (t, out) => { clip('h_dump', t, out, 0.45); clip('h_tone', t + 0.06, out, 0.8, up(-5)); clip('h_tone', t + 0.18, out, 0.9); },
    '4:baeres': (t, out) => { clip('h_hansker', t, out, 0.8); [7, 4, 0].forEach((n, i) => clip('h_tone', t + 0.12 + i * 0.16, out, 0.75, up(n))); },
    '4:vakne': one('h_vakne', 1, 1), '4:pip': one('h_pip', 1, 0), '4:pip:langt': one('h_pip_langt', 1, 0), '4:warn': one('h_varsel', 1, 0), '4:slam': one('h_dump', 1, 0),
    ...Object.fromEntries(['hansker', 'fikset', 'stol', 'puter', 'rulle', 'parkert', 'teer', 'vindu', 'plask', 'felle', 'suge', 'press', 'floyte', 'spyl', 'skilt', 'reprise', 'klem', 'vralt', 'skvulp', 'armer'].map(n => ['4:' + n, one('h_' + n, 1, 0)])),
  };
}

// Det som høres av seg selv, lest ut av bildet. near(o): er det nær nok til å høres?
// out: navnene på det som skal spilles nå. quiet: anda lytter, og da er det helt stille. arms: det er gardinene som jager, ikke anda
export function createHotelEars() {
  const was = new Map(), next = {};
  return function hear(view, now, near) {
    const out = [], every = (name, gap) => { if (now >= (next[name] || 0)) { next[name] = now + gap; out.push(name); } };
    let quiet = false, arms = false;
    for (const o of view.objects) {
      const vacuum = o.kind === 'chaser' || o.skin === 'stovsuger';
      if (o.off || !(vacuum || o.type === 'bed' || o.type === 'duck' || o.type === 'jakt' || o.type === 'pool')) continue;
      const old = was.get(o.id), dx = old ? Math.abs(o.x - old.x) : 0, duck = o.type === 'duck' || o.skin === 'and'; was.set(o.id, { x: o.x, st: o.st });
      if (o.type === 'duck' && o.look === 2) quiet = true;
      if (o.type === 'jakt' && !duck) arms = true;
      if (!near(o) && o.kind !== 'chaser') continue; // støvsugeren på brett 18 høres likt overalt, så lyden aldri sier hvor den er
      const moves = dx > 0.3 && dx < 40;
      if (o.type === 'pool') { if (o.st === 2) every('4:skvulp', 0.34); }
      else if (vacuum) { if (o.st === 1 || o.st === 2) every('4:suge', 0.6); }
      else if (o.type === 'bed') { if (moves && o.st === 3) every('4:teer', 0.62); else if (moves && o.st !== 2) every('4:rulle', 0.42); } // 2: den flyter, og da er det bare stille og fint
      else if (duck) { if (moves) every('4:vralt', 0.36); if (o.type === 'jakt' && o.st === 3 && old && old.st === 2) every('4:plask', 1); }
      else if (moves && o.st === 2) every('4:armer', 1.3);
    }
    return { out, quiet, arms };
  };
}

// ---------- musikken ----------
const STEP = 60 / 96 / 2, SWING = 0.045; // den andre åttendedelen kommer litt sent, så det gynger
// Melodien: [midi, lengde i åttendedeler], 0 = pause. Den slutter med to toner opp, slik hotellet sier «bare hyggelig».
export const LOUNGE = [
  [79, 2], [76, 1], [79, 3], [81, 1], [79, 1], [76, 4], [72, 2], [74, 2], [77, 2], [74, 1], [77, 3], [79, 1], [77, 1], [74, 5], [0, 1], [79, 1], [81, 1],
  [84, 2], [79, 1], [81, 3], [79, 1], [76, 1], [82, 3], [79, 1], [76, 2], [79, 2], [81, 3], [79, 1], [77, 2], [72, 2], [74, 3], [76, 1], [74, 2], [0, 2],
  [69, 1], [72, 1], [77, 1], [81, 3], [79, 2], [67, 1], [72, 1], [76, 1], [79, 3], [76, 2], [65, 1], [69, 1], [74, 1], [77, 3], [76, 1], [74, 1], [76, 2], [72, 2], [74, 3], [0, 1],
  [79, 2], [76, 1], [79, 3], [81, 1], [79, 1], [84, 3], [81, 1], [79, 2], [76, 2], [77, 2], [76, 1], [74, 3], [67, 1], [69, 1], [72, 3], [0, 1], [79, 2], [84, 2],
];
// To akkorder per takt. Ingen av dem har H, D#, F# eller G#: det er de tonene klokka ville ha skåret seg mot.
export const CHORDS = { C: [64, 67, 74], a: [67, 69, 76], d: [65, 69, 72], G: [65, 69, 74], c: [64, 70, 74], F: [69, 72, 79], e: [67, 72, 74] };
export const BARS = 'CC aa dd GG CC cc FF GG FF ee dd aG CC aa dG CC'.split(' ');
const WALK = [[48, 52, 55, 57], [57, 55, 52, 48], [50, 53, 57, 52], [55, 53, 50, 47], [48, 55, 52, 50], [55, 53, 52, 48], [53, 57, 60, 57], [55, 50, 53, 52], [53, 57, 55, 53], [52, 55, 52, 48], [50, 57, 53, 50], [57, 52, 55, 47], [48, 52, 55, 57], [57, 55, 52, 48], [50, 57, 55, 47], [48, 55, 48, 50]];
const HITS = [[0, 3], [2, 5], [0, 3], [2]]; // når vibrafonen legger akkorden, takt for takt
const SING = [[76, 8], [72, 8], [77, 8], [74, 8], [76, 8], [70, 8], [69, 8], [77, 4], [74, 4], [69, 8], [67, 8], [65, 4], [69, 4], [72, 4], [74, 4], [76, 8], [72, 8], [77, 4], [74, 4], [72, 8]]; // stemme nummer tre: lange toner
export const LOBBY = [], LOBBY_STEP = [];
const NOTES = 16 * 8, ROUNDS = 4;
for (let r = 0; r < ROUNDS; r++) {
  for (let i = 0; i < NOTES; i++) {
    const bar = i >> 3, k = i % 8, at = [], chord = CHORDS[BARS[bar][k >> 2]];
    // Bassen går. I tredje omgang står den mest stille, så øret får hvile
    if (k % 2 === 0 && (r !== 2 || k % 4 === 0)) at.push([1, 'b', WALK[bar][k >> 1]]);
    if (HITS[bar % 4].includes(k)) at.push([1, r === 1 ? 'tre' : 'v', chord]);
    if (k % 2 === 0) at.push([2, 'visp', k % 4 === 2 ? 1 : 0.55]); else if (k % 4 === 3) at.push([2, 'visp', 0.35]); // to: visper
    if (k === 6 && bar % 2) at.push([2, 'knips', 1]);
    if (r !== 1 && (k === 3 || k === 6) && bar % 2 === 0) at.push([4, 'p', chord[k === 3 ? 0 : 1] + 12]); // fire: små plukk
    if (k === 0) at.push([5, 's', chord.map(m => m - 12), BARS[bar][0] === BARS[bar][1] ? 8 : 4]); else if (k === 4 && BARS[bar][0] !== BARS[bar][1]) at.push([5, 's', chord.map(m => m - 12), 4]); // fem: strykere under det hele
    LOBBY.push(at); LOBBY_STEP.push(STEP + (k % 2 ? -SWING : SWING));
  }
  const from = r * NOTES, put = (list, f) => { let q = 0; for (const [m, l] of list) { if (m) f(m, l, q); q += l; } };
  put(LOUNGE, (m, l, q) => {
    if (r === 0) LOBBY[from + q].push([1, 'm', m - 12, l]); // marimba, lavt
    else if (r === 1) LOBBY[from + q].push([1, 'V', m, l]); // vibrafonen har den
    else if (r === 2) { if (q % 64 < 8 || q >= 124) LOBBY[from + q].push([1, 'V', m, l]); } // bare begynnelsen av den, og så ingen
    else { LOBBY[from + q].push([1, 'm', m - 12, l]); if (q >= 64) LOBBY[from + q].push([1, 'V', m, l, 0.55]); } // begge to
  });
  put(SING, (m, l, q) => LOBBY[from + q].push([3, 'k', r === 2 ? m : m - 12, l]));
}
for (let i = 0; i < 16; i++) { LOBBY.push([]); LOBBY_STEP.push(STEP); } // så puster den

// voices: 1-5, brettets nummer i hotellet
export function playLobby(i, at, out, { tone, hiss, freq }, voices = 1) {
  const vibe = (m, d, g) => { tone(out, at, freq(m), d, g, { attack: 0.014 }); tone(out, at, freq(m) + 4.4, d, g * 0.42, { attack: 0.014 }); tone(out, at, freq(m) * 4, d * 0.18, g * 0.06, { attack: 0.01 }); };
  for (const [from, k, a, b, c = 1] of LOBBY[i % LOBBY.length]) {
    if (from > voices) continue;
    if (k === 'm') { tone(out, at, freq(a), 0.34 + b * 0.09, 0.31, { type: 'triangle', attack: 0.01 }); tone(out, at, freq(a) * 2, 0.24, 0.05, { attack: 0.01 }); tone(out, at, freq(a) * 4, 0.1, 0.045, { attack: 0.008 }); }
    else if (k === 'V') vibe(a, 0.6 + b * 0.2, 0.2 * c);
    else if (k === 'v') a.forEach(m => vibe(m, 0.95, 0.062));
    else if (k === 'tre') a.forEach(m => tone(out, at, freq(m), 0.22, 0.085, { type: 'triangle', attack: 0.01 }));
    else if (k === 'b') { tone(out, at, freq(a), 0.5, 0.17, { type: 'triangle', attack: 0.016, hold: 0.06 }); tone(out, at, freq(a) * 2, 0.34, 0.08, { attack: 0.016 }); }
    else if (k === 'visp') hiss(out, at, 0.13, 0.02 * a, 'highpass', 5200, 0.02);
    else if (k === 'knips') { hiss(out, at, 0.05, 0.05, 'bandpass', 1900, 0.006); tone(out, at, 980, 0.05, 0.03, { type: 'triangle', to: 760, attack: 0.008 }); }
    else if (k === 'k') { const d = b * STEP; tone(out, at, freq(a), d * 1.1, 0.075, { type: 'triangle', attack: 0.09, hold: d * 0.55 }); tone(out, at, freq(a) * 3, d * 0.8, 0.006, { attack: 0.12, hold: d * 0.3 }); }
    else if (k === 'p') tone(out, at, freq(a), 0.26, 0.065, { type: 'triangle', attack: 0.009 });
    else if (k === 's') { const d = b * STEP; a.forEach((m, n) => tone(out, at, freq(m) * (1 + (n - 1) * 0.0016), d * 1.25, 0.034, { type: 'triangle', attack: d * 0.35, hold: d * 0.4 })); }
  }
}

// <kart> skrives av sound/lag.py: størrelsen på hver del av fila, og så navn, start og lengde i millisekunder for det som er i den
export const SPRITE4 = { parts: [37896, 43488, 36456], map: `
h_pling 200 1211, h_klokke 1456 1111, h_klokke_hoy 2612 834, h_vakne/0 3491 709, h_vakne/1 4245 448, h_vakne/2 4738 576, h_hansker/0 5359 374,
h_hansker/1 5778 495, h_fikset/0 6318 1032, h_fikset/1 7395 992, h_rulle/0 8432 548, h_rulle/1 9025 553, h_rulle/2 9623 550, h_parkert 10218 538,
h_teer/0 10801 611, h_teer/1 11457 624
|
h_vindu 200 915, h_plask/0 1160 611, h_plask/1 1816 601, h_stol 2462 1474, h_puter/0 3981 762, h_puter/1 4788 776, h_felle/0 5609 429,
h_felle/1 6083 419, h_suge/0 6547 844, h_suge/1 7436 841, h_press 8322 718, h_pip/0 9085 238, h_pip/1 9368 270, h_pip/2 9683 227, h_pip_langt 9955 840,
h_floyte 10840 536, h_spyl/0 11421 582
|
h_spyl/1 200 584, h_skilt 829 1154, h_vralt/0 2028 221, h_vralt/1 2294 202, h_skvulp/0 2541 235, h_skvulp/1 2821 234, h_skvulp/2 3100 255,
h_armer/0 3400 868, h_armer/1 4313 819, h_reprise/0 5177 956, h_reprise/1 6178 959, h_klem 7182 1840, h_varsel/0 9067 399, h_varsel/1 9511 423,
h_dump/0 9979 369, h_dump/1 10393 350, h_tone 10788 761` };
// </kart>
