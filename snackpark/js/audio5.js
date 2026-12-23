// Lydene og musikken «Over skyene» (verden 5). Her er de enkle utgavene, laget i koden. Opptakene ligger i
// sound/himmel.mp3 (BOK=himmel python3 sound/lag.py), som hentes for seg når man kommer opp hit.
//
//   audio.sky = 0            ikke over skyene. 1-5: hvilket av de fem brettene. Musikken vokser for hvert av dem
//   audio.play('poff', e)    over skyene blir en hendelse til «5:poff» når den finnes her. Hendelsen må være med (e), med x og y
//
//   Alle brettene   poff, fnis, pust (puffen), nys (en sky blir borte), hvile (en ny hvileplass), stige (skya gjesper, og trappa ruller ned),
//                   hent, tuck og baeres (løftesky), gjesp, vind (kastevind), warn, slam
//   21 letter       plopp (stiger for hvert hull som er tett), prrt { size: 1-4 }, prrt { langt: 1 } (hele ferden opp gjennom lokket, 10 s), krasj,
//                   gjess, lokk (mot lokket, og alle korkene spretter), stille (hotellet holder pusten, og musikken tier til det smeller), landet
//   22 tordenhikke  gulp (snart!), hikk { n: 1 eller 2 }, hikk { n: 3 } (hele den store skya), smitte, bo, knas, bjelle { i: 0-4 } (heter også pling), bonk (skallen i taket), gong
//   23 nordlys      band { i: plassen } (én tone for hver plass, til sammen en akkord), stjerne { n: hvor mange som er våkne }, bilde, himmel
//   24 jegdor       inn, ut, knagg, snur, hengt
//   25 femminutter  ringer (én tone for hver gang, og det er melodien), hand (skyggen), slumre (den traff), bom, flat (den traff deg), av (dyna er
//                   av), ferdig (klokka har ringt nok), vaken (sola setter seg opp, og musikken tier), takk { i: 0-9, n: hvor mange det blir i alt },
//                   glo (solstrålen), opp
//   Av seg selv, lest ut av bildet: luft som siver fra et åpent hull, vekkerklokka som triller, dyna som glir, sola som snorker, hjertet til
//   døra når den har takket, og foten som tramper når døra er utålmodig. Se createSkyEars.
//
// Alt som har en tone, holder seg til C D E G A. Akkordene har aldri H, D#, F# eller G#, så alt passer til alt, uansett når det kommer.
//
// Melodien er «Morgenstemning» (Edvard Grieg, 1875, i det fri). På brett 21 er det bare de fire første tonene. Den blir litt lengre for
// hvert brett, men får aldri den siste tonen sin: på brett 25 stopper den rett før. Hele melodien kommer først i den siste filmen.

export const BAND = [67, 72, 76, 79, 74, 81, 84, 69, 86, 88]; // tonen til hver plass: de første fire er en akkord, og resten passer inn
export const TAKK = [67, 69, 72, 74, 76, 79, 81, 84, 86, 88]; // en stige av takk
export const BELLS = [72, 74, 76, 79, 84]; // bjellene i tordenhikke
export const RING = [79, 76, 74, 72, 74, 76, 79, 76, 74, 72, 74, 76, 74, 76]; // vekkerklokka kan melodien. Den får bare aldri spille den ferdig
const STEPS = [0, 2, 4, 7, 9, 12], step = n => STEPS[(Math.max(1, n | 0) - 1) % 6], low = (list, i) => list[Math.max(0, Math.min(list.length - 1, i | 0))];
// Ti sekunder luft ut av et helt hotell: [sekund, størrelse, tonehøyde]
export const LONG = [[0, 4, 1], [0.8, 4, 1.06], [1.56, 4, 1.14], [2.26, 3, 1], [2.7, 3, 1.12], [3.1, 2, 1], [3.36, 2, 1.12], [3.6, 1, 1], [3.78, 1, 1.12], [3.94, 1, 1.26], [4.4, 4, 1.2], [5.05, 4, 1.1], [5.78, 4, 1], [6.6, 2, 0.9], [6.98, 2, 1.05], [7.3, 3, 0.95], [7.85, 3, 0.86], [8.5, 2, 0.84], [9.0, 1, 0.9], [9.3, 1, 0.8]];

export const thanks = e => low(TAKK, (e && e.n > 0 && e.n <= 8 ? 8 - e.n : 0) + (e && e.i || 0)); // den siste som takker, ender på C når det er åtte eller færre
const seatOf = e => (e && Number.isFinite(e.i) ? e.i : e && e.seat >= 0 ? e.seat : 0);
const size = e => Math.max(1, Math.min(4, Math.round(e && e.size) || 2));

// Hva heter lyden til denne hendelsen? Tomt svar: den lyden den har i resten av spillet.
export function skySound(type, e) {
  if (!e) return '';
  if (type === 'fall' || type === 'die') return '5:poff';
  if (type === 'tuck' || type === 'baeres') return '5:hent';
  if (type === 'pling' || type === 'gong') return '5:bjelle';
  if (type === 'bonk') return '5:flat';
  if (type === 'prrt' && e.langt) return '5:prrt:lang';
  if (type === 'hikk' && (e.n >= 3 || e.stor)) return '5:hikk:stor';
  if (type === 'hikk' && e.n === 2) return '5:hikk:to';
  return '5:' + type;
}
// Dette hører alle, uansett hvor de er. Resten høres bare i nærheten.
export const EVERYBODY5 = /^5:(hikk|stjerne|bilde|himmel|ringer|hand|slumre|bom|takk|ferdig|vaken|av$|hjerte|opp|prrt|stille|lokk|landet|krasj|hengt|bjelle|trampe)/;
// Så lenge må det gå før den samme lyden kommer igjen, i sekunder: både regler og bilde kan melde fra om dem
export const GAPS = { '5:ringer': 0.55, '5:snork': 2.6, '5:siv': 0.45, '5:fnis': 0.25, '5:trampe': 0.7, '5:hand': 0.3 };
// Musikken tier når hotellet holder pusten, og når det er tid for å si takk. Og dette får den i gang igjen
export const HUSHES = /^5:(stille|vaken)$/, WAKES = /^5:(prrt|prrt:lang|lokk|landet|opp|himmel)$/;

// De enkle lydene er målt mot opptakene, og dette er det som skulle til for at de er omtrent like sterke
const EVEN = { av: 1.15, ferdig: 0.72, hvile: 0.88, landet: 1.15, snur: 2.3, vaken: 1.1, band: 1.05, bjelle: 0.6, bo: 0.85, bom: 1.7, drag: 1.4, flat: 1.1, fnis: 1.4, gjess: 0.87, hand: 1.55, hent: 1.1, 'hikk:stor': 1.2, hjerte: 0.86, knagg: 1.25, krasj: 1.7, lokk: 1.35, nys: 1.6, opp: 0.85, plopp: 1.6, poff: 1.9, prrt: 1.7, 'prrt:lang': 1.7, pust: 1.1, ringer: 1.65, siv: 2.6, slam: 1.7, slumre: 1.4, smitte: 1.45, gulp: 1.7, snork: 1.9, stille: 0.9, stjerne: 0.82, takk: 0.6, trampe: 2.6, trille: 3, ut: 1.15, vind: 1.25 };
export function skySounds({ tone: raw, hiss: air, pitch }) {
  let vol = 1; const tone = (out, t, f, d, g, more) => raw(out, t, f, d, g * vol, more), hiss = (out, t, d, g, ...more) => air(out, t, d, g * vol, ...more);
  const f = m => 440 * Math.pow(2, (m - 69) / 12);
  const wool = (out, t, d, g, hz = 800) => hiss(out, t, d, g * 2, 'lowpass', hz, Math.min(0.03, d * 0.25)); // en bit sky
  const wind = (out, t, d, g, hz = 700) => hiss(out, t, d, g * 2.2, 'bandpass', hz, d * 0.4, true);
  const pluck = (out, t, m, g = 0.1, d = 0.5) => { tone(out, t, f(m), d, g, { type: 'triangle', attack: 0.01 }); tone(out, t, f(m) * 2, d * 0.5, g * 0.25, { attack: 0.01 }); };
  const bell = (out, t, m, g = 0.1, d = 1) => { tone(out, t, f(m), d, g, { attack: 0.011 }); tone(out, t, f(m) * 2.74, d * 0.3, g * 0.12, { attack: 0.01 }); };
  const bub = (out, t, a, b, d = 0.12, g = 0.14) => tone(out, t, a, d, g, { to: b, attack: 0.014 });
  const say = (out, t, a, b, d = 0.2, g = 0.09) => tone(out, t, a, d, g, { type: 'triangle', to: b, attack: Math.min(0.04, d * 0.3), hold: d * 0.25 }); // en liten stemme
  const wood = (out, t, m, g = 0.11) => tone(out, t, f(m), 0.1, g, { type: 'triangle', attack: 0.009 });
  const pad = (out, t, list, d, g) => list.forEach(m => tone(out, t, f(m), d, g, { type: 'triangle', attack: d * 0.35, hold: d * 0.25 }));
  const giggle = (out, t, g = 0.06) => [0, 1, 2].forEach(i => say(out, t + i * 0.105, (560 + 60 * (i % 2)) * pitch(), (510 + 60 * (i % 2)) * pitch(), 0.085, g * (1 - i * 0.18)));
  const prrt = (out, t, n, r = 1, g = 0.09) => { const d = [0.2, 0.34, 0.5, 0.78][n - 1], p = [330, 262, 208, 165][n - 1] * r, k = Math.round(d / 0.05); for (let i = 0; i < k; i++) tone(out, t + i * 0.05, p * (1 + 0.05 * Math.sin(i * 1.7)) * (1 - 0.12 * i / k), 0.062, g, { type: 'triangle', attack: 0.014 }), tone(out, t + i * 0.05, p * 2.04, 0.06, g * 0.8, { type: 'triangle', attack: 0.014 }); wool(out, t, d, 0.03, 900); };
  const snore = (out, t, g = 0.05) => { for (let i = 0; i < 12; i++) tone(out, t + i * 0.07, 190 + i * 3, 0.075, g * Math.sin(Math.PI * (i + 1) / 13), { type: 'triangle', attack: 0.02 }); wind(out, t + 1.1, 0.9, g * 0.7, 600); tone(out, t + 1.15, 640, 0.75, g * 0.35, { to: 480, attack: 0.15 }); };
  let ring = 0, ringAt = -9;
  const made = {
    '5:poff': (t, out) => { wool(out, t, 0.26, 0.13); tone(out, t, 240 * pitch(), 0.16, 0.08, { to: 150, attack: 0.014 }); },
    '5:fnis': (t, out) => giggle(out, t),
    '5:pust': (t, out) => { wind(out, t, 0.42, 0.1, 750); tone(out, t + 0.02, f(60), 0.34, 0.04, { type: 'triangle', attack: 0.1 }); },
    '5:gjesp': (t, out) => { say(out, t, 280 * pitch(), 440 * pitch(), 0.3, 0.07); say(out, t + 0.27, 440 * pitch(), 240 * pitch(), 0.46, 0.07); },
    '5:nys': (t, out) => { say(out, t, 420, 560, 0.18, 0.05); hiss(out, t + 0.26, 0.16, 0.1, 'lowpass', 1500, 0.016); bub(out, t + 0.27, 430, 720, 0.1, 0.08); },
    '5:stige': (t, out) => { say(out, t, 300, 430, 0.24, 0.05); [88, 84, 81, 79, 76, 74, 72, 69, 67].forEach((m, i) => pluck(out, t + 0.3 + i * 0.085, m, 0.08 - i * 0.003, 0.5)); },
    '5:hent': (t, out) => { wind(out, t, 0.5, 0.06); [67, 72, 76].forEach((m, i) => pluck(out, t + 0.08 + i * 0.11, m, 0.08)); },
    '5:vind': (t, out) => wind(out, t, 1.4, 0.07, 600),
    '5:warn': (t, out) => { pluck(out, t, 74, 0.09, 0.25); pluck(out, t + 0.13, 79, 0.1, 0.35); },
    '5:slam': (t, out) => { wool(out, t, 0.2, 0.13, 900); tone(out, t, 260, 0.16, 0.12, { type: 'triangle', to: 180, attack: 0.012 }); },
    '5:plopp': (t, out, e) => { const r = Math.pow(2, step(e && e.n) / 12); bub(out, t, 300 * r, 620 * r, 0.13, 0.17); },
    '5:prrt': (t, out, e) => prrt(out, t, size(e), pitch() > 1.05 ? 1.04 : 1),
    '5:prrt:lang': (t, out) => LONG.forEach(([d, n, r]) => prrt(out, t + d, n, r, 0.075)),
    '5:krasj': (t, out) => { wool(out, t, 0.34, 0.15, 850); tone(out, t, 230, 0.24, 0.13, { to: 140, attack: 0.015 }); say(out, t + 0.16, 350, 220, 0.3, 0.07); wood(out, t + 0.52, 60, 0.07); wood(out, t + 0.62, 65, 0.05); },
    '5:gjess': (t, out) => { say(out, t, 480 * pitch(), 420 * pitch(), 0.13, 0.08); say(out, t + 0.17, 560 * pitch(), 430 * pitch(), 0.2, 0.09); [0, 1, 2].forEach(i => wool(out, t + 0.42 + i * 0.09, 0.08, 0.05 - i * 0.01)); },
    '5:stille': (t, out) => { wind(out, t, 1.3, 0.09, 900); tone(out, t + 0.1, 230, 1.15, 0.05, { type: 'triangle', to: 420, attack: 0.3, hold: 0.5 }); },
    '5:lokk': (t, out) => { wool(out, t, 0.4, 0.12, 700); [60, 64, 62, 67, 69, 72].forEach((m, i) => bub(out, t + 0.34 + [0, 0.13, 0.24, 0.33, 0.4, 0.46][i], f(m), f(m) * 1.6, 0.1, 0.12)); },
    '5:siv': (t, out) => { hiss(out, t, 0.5, 0.045, 'lowpass', 900, 0.14); tone(out, t + 0.04, 245 * pitch(), 0.3, 0.016, { type: 'triangle', attack: 0.09 }); },
    '5:hikk': (t, out) => { const p = pitch(); say(out, t, 400 * p, 740 * p, 0.11, 0.13); tone(out, t + 0.05, 300 * p, 0.28, 0.09, { to: 480 * p, attack: 0.02 }); wool(out, t + 0.3, 0.22, 0.05, 380); },
    '5:hikk:to': (t, out) => { say(out, t, 300, 620, 0.17, 0.14); say(out, t + 0.12, 520, 860, 0.12, 0.08); tone(out, t + 0.06, 240, 0.45, 0.11, { to: 460, attack: 0.02 }); wool(out, t + 0.34, 0.36, 0.08, 400); },
    '5:hikk:stor': (t, out) => { say(out, t, 215, 400, 0.32, 0.17); tone(out, t + 0.06, 210, 0.8, 0.13, { to: 480, attack: 0.03 }); wind(out, t + 0.1, 0.9, 0.09, 700); [67, 72, 76, 79].forEach((m, i) => pluck(out, t + 0.4 + i * 0.09, m, 0.06)); },
    '5:gulp': (t, out) => [0, 1, 2].forEach(i => say(out, t + i * 0.16, 240 + 34 * i, 290 + 44 * i, 0.12, 0.03 + i * 0.008)),
    '5:smitte': (t, out) => { bub(out, t, 560, 310, 0.12, 0.12); bub(out, t + 0.12, 320, 600, 0.14, 0.14); say(out, t + 0.26, 390, 540, 0.12, 0.06); },
    '5:bo': (t, out) => { say(out, t, 350, 460, 0.12, 0.09); say(out, t + 0.1, 450, 300, 0.32, 0.12); say(out, t + 0.54, 410, 260, 0.32, 0.06); },
    '5:knas': (t, out) => [76, 72, 79, 69, 74, 67].forEach((m, i) => bell(out, t + i * 0.028, m, 0.06 - i * 0.005, 0.26)),
    '5:bjelle': (t, out, e) => { const m = low(BELLS, e && e.i); bell(out, t, m, 0.15, 1.1); bell(out, t + 0.09, m, 0.045, 0.7); },
    '5:band': (t, out, e) => { const m = low(BAND, seatOf(e)); tone(out, t, f(m), 1.1, 0.075, { type: 'triangle', attack: 0.03 }); tone(out, t, f(m) + 3, 1.1, 0.03, { attack: 0.12 }); },
    '5:stjerne': (t, out, e) => { const m = 72 + step(e && e.n); bell(out, t, m, 0.09, 0.7); bell(out, t + 0.09, m + 7, 0.08, 0.9); },
    '5:bilde': (t, out) => { [67, 72, 74, 76, 79, 84].forEach((m, i) => pluck(out, t + i * 0.1, m, 0.09, 0.8)); pad(out, t + 0.5, [60, 67, 76], 1.3, 0.025); },
    '5:himmel': (t, out) => { pad(out, t, [60, 67, 72, 76, 79], 2.8, 0.035); [60, 67, 72, 69, 74, 76, 79, 74, 81, 84, 79, 88].forEach((m, i) => pluck(out, t + 0.25 + i * 0.15, m, 0.045, 0.7)); },
    '5:inn': (t, out) => { wind(out, t, 0.24, 0.07, 800); bub(out, t + 0.02, 640, 320, 0.17, 0.1); [84, 81, 76].forEach((m, i) => bell(out, t + 0.05 + i * 0.05, m, 0.03, 0.3)); },
    '5:ut': (t, out) => { const p = pitch(); bub(out, t, 280, 640, 0.12, 0.15); say(out, t + 0.05, 470 * p, 770 * p, 0.18, 0.08); say(out, t + 0.21, 770 * p, 560 * p, 0.24, 0.07); wind(out, t + 0.03, 0.36, 0.05); },
    '5:knagg': (t, out) => { wood(out, t, 60, 0.13); pluck(out, t + 0.09, 72, 0.09, 0.24); pluck(out, t + 0.17, 76, 0.1, 0.34); },
    '5:snur': (t, out) => { wood(out, t, 62, 0.09); wood(out, t + 0.1, 67, 0.1); },
    '5:hvile': (t, out) => { wool(out, t, 0.2, 0.09); [67, 74, 79].forEach((m, i) => pluck(out, t + 0.06 + i * 0.11, m, 0.09, 0.8)); },
    '5:landet': (t, out) => { wool(out, t, 0.45, 0.14, 800); tone(out, t, 260, 0.3, 0.09, { to: 170, attack: 0.03 }); [79, 84, 88].forEach((m, i) => bell(out, t + 0.4 + i * 0.16, m, 0.05, 0.9)); },
    '5:av': (t, out) => { wind(out, t, 0.8, 0.12, 800); [72, 76, 79, 84].forEach((m, i) => pluck(out, t + 0.75 + i * 0.11, m, 0.09, 0.4)); },
    '5:ferdig': (t, out) => { [79, 84, 79, 84, 88].forEach((m, i) => bell(out, t + [0, 0.1, 0.2, 0.3, 0.48][i], m, 0.09, i > 3 ? 1.2 : 0.25)); },
    '5:vaken': (t, out) => { say(out, t, 200, 360, 0.6, 0.12); say(out, t + 0.55, 360, 190, 0.9, 0.11); wool(out, t + 1.5, 0.3, 0.09); },
    '5:hengt': (t, out) => { wood(out, t, 60, 0.14); wood(out, t + 0.22, 64, 0.14); [60, 67, 72, 76, 79].forEach((m, i) => pluck(out, t + 0.6 + i * 0.1, m, 0.1, 0.9)); },
    '5:trampe': (t, out) => [0, 1, 2].forEach(i => { wood(out, t + i * 0.19, 57, 0.07 + i * 0.012); wool(out, t + i * 0.19, 0.05, 0.04); }),
    '5:ringer': (t, out) => { ring = t - ringAt > 1.7 ? 0 : (ring + 1) % RING.length; ringAt = t; for (let i = 0; i < 12; i++) tone(out, t + i * 0.074, f(RING[ring] + (i % 2) * 12), 0.085, (i % 2 ? 0.035 : 0.09) * (0.65 + 0.35 * Math.sin(Math.PI * i / 12)), { attack: 0.01 }); },
    '5:hand': (t, out) => { wind(out, t, 0.75, 0.06, 420); say(out, t + 0.05, 290, 215, 0.6, 0.08); tone(out, t + 0.02, f(74), 0.24, 0.035, { attack: 0.05 }); tone(out, t + 0.26, f(69), 0.34, 0.04, { attack: 0.05 }); },
    '5:bom': (t, out) => { wool(out, t, 0.3, 0.15); tone(out, t, 230, 0.2, 0.1, { to: 150, attack: 0.014 }); say(out, t + 0.3, 300, 360, 0.2, 0.06); [0.5, 0.68, 0.95].forEach(d => wool(out, t + d, 0.1, 0.06)); },
    '5:slumre': (t, out) => { wool(out, t, 0.14, 0.14); [76, 72, 69].forEach((m, i) => bell(out, t + 0.16 + i * 0.13, m, 0.08 - i * 0.015, 0.4)); snore(out, t + 0.62, 0.05); },
    '5:snork': (t, out) => snore(out, t),
    '5:flat': (t, out) => { wool(out, t, 0.18, 0.12); say(out, t + 0.1, 500, 250, 0.32, 0.07); },
    '5:drag': (t, out) => wind(out, t, 0.5, 0.06, 650),
    '5:trille': (t, out) => { hiss(out, t, 0.46, 0.06, 'lowpass', 700, 0.12); wood(out, t + 0.04, 64, 0.03); wood(out, t + 0.27, 60, 0.03); },
    '5:takk': (t, out, e) => { const m = thanks(e); bell(out, t, m, 0.13, 1.5); tone(out, t + 0.03, f(m), 1.4, 0.05, { type: 'triangle', attack: 0.25, hold: 0.3 }); bub(out, t, 260, 330, 0.1, 0.06); },
    '5:hjerte': (t, out) => { bub(out, t, 330, 520, 0.1, 0.1); pluck(out, t + 0.12, 67, 0.1, 0.7); pluck(out, t + 0.24, 72, 0.11, 0.9); },
    '5:glo': (t, out) => { pad(out, t, [67, 72, 76], 1.6, 0.03); [79, 84, 81, 88].forEach((m, i) => bell(out, t + 0.2 + i * 0.16, m, 0.025, 0.4)); },
    '5:opp': (t, out) => { pad(out, t, [60, 64, 67, 72, 76, 79], 2.8, 0.05); [60, 64, 67, 72, 74, 76, 79, 84, 86, 88].forEach((m, i) => pluck(out, t + 0.1 + i * 0.1, m, 0.07, 1)); },
  };
  return Object.fromEntries(Object.entries(made).map(([name, f]) => [name, (t, out, e) => { vol = EVEN[name.slice(2)] || 1; f(t, out, e); }]));
}

// De samme lydene som opptak. clip og one kommer fra audio.js: one(navn, styrke, hvor mye stemmen følger størrelsen)
export function skyClips({ clip, one }) {
  const up = n => Math.pow(2, n / 12); let ring = 0, ringAt = -9;
  const two = (name, m, t, out, g = 1) => (m > 78 ? clip(name + '_hoy', t, out, g, up(m - 84)) : clip(name, t, out, g, up(m - 72)));
  const voices = (names, gain, spread) => Object.fromEntries(names.split(' ').map(n => ['5:' + n, one('s_' + n, gain, spread)]));
  return {
    ...voices('pust gjesp nys hent vind krasj stille lokk siv smitte bo knas bilde himmel inn knagg snur hengt trampe hvile landet av ferdig vaken hand bom slumre snork flat drag trille hjerte glo opp', 1, 0),
    ...voices('fnis gjess ut hikk gulp', 1, 1.2), ...voices('poff', 1, 0.6),
    '5:warn': one('s_varsel', 1, 0), '5:slam': one('s_dump', 1, 0), '5:hikk:to': one('s_hikk2', 1, 1), '5:hikk:stor': one('s_hikkstor', 1, 0),
        '5:stige': (t, out) => { clip('s_gjesp', t, out, 0.7); clip('s_stige', t + 0.5, out); },
    '5:plopp': (t, out, e) => clip('s_plopp', t, out, 1, up(step(e && e.n) * 0.7)),
    '5:prrt': (t, out, e) => clip('s_prrt' + size(e), t, out, 1, 0.97 + Math.random() * 0.06),
    '5:prrt:lang': (t, out) => LONG.forEach(([d, n, r]) => clip('s_prrt' + n, t + d, out, 0.85, r)),
    '5:bjelle': (t, out, e) => clip('s_bjelle', t, out, 1, up(low(BELLS, e && e.i) - 76)),
    '5:stjerne': (t, out, e) => clip('s_stjerne', t, out, 1, up(step(e && e.n))),
    '5:band': (t, out, e) => two('s_band', low(BAND, seatOf(e)), t, out),
    '5:takk': (t, out, e) => two('s_takk', thanks(e), t, out),
    '5:ringer': (t, out) => { ring = t - ringAt > 1.7 ? 0 : (ring + 1) % RING.length; ringAt = t; clip('s_ringer', t, out, 1, up(RING[ring] - 76)); },
  };
}

// Det som høres av seg selv, lest ut av bildet. near(o): er det nær nok til å høres? Hos verten er alt nært. Svaret er navnene på det som skal spilles nå.
export function createSkyEars() {
  const was = new Map(), next = {};
  return function hear(view, now, near) {
    const out = [], every = (name, gap) => { if (now >= (next[name] || 0)) { next[name] = now + gap; out.push(name); } }, clock = view.objects.find(o => o.type === 'klokke');
    for (const o of view.objects) {
      if (o.off || !/^(hull|klokke|dyne|sol|dress)$/.test(o.type) || !near(o)) continue;
      const old = was.get(o.id); was.set(o.id, { x: o.x, st: o.st });
      if (o.type === 'hull') { if (o.st === 1) every('5:siv', 0.62); }
      else if (o.type === 'dyne') { if (o.v) every('5:drag', 0.42); }
      else if (o.type === 'dress') { if (o.uro) every('5:trampe', 1.7); }
      else if (o.type === 'klokke') {
        if (old && Math.abs(o.x - old.x) > 0.3 && Math.abs(o.x - old.x) < 40) every('5:trille', 0.46);
        if (o.st === 2 && old && old.st !== 2) next['5:snork'] = now + 3.4; // den snorker alt i lyden av hånda som traff
      } else if (o.st === 0) { if (!clock || clock.st !== 1) every('5:snork', 5); }
      else if (o.st === 2 && old && old.st === 1) out.push('5:hjerte');
    }
    return out;
  };
}

// ---------- musikken ----------
// «Morgenstemning», de fire første taktene: [midi, lengde i sekstendedeler], tolv i hver takt. Den siste tonen er det bare filmen som får spille.
export const MORNING = [
  [79, 2], [76, 2], [74, 2], [72, 2], [74, 2], [76, 2], [79, 2], [76, 2], [74, 2], [72, 2], [74, 1], [76, 1], [74, 1], [76, 1],
  [79, 2], [76, 2], [79, 2], [81, 2], [76, 2], [81, 2], [79, 2], [76, 2], [74, 2], [72, 6],
];
export const GROWS = [4, 6, 14, 20, 23]; // så mange toner av den er med på hvert brett
export const SKY_CHORDS = { C: [60, 64, 67, 74], a: [57, 64, 67, 72], F: [57, 60, 67, 72], e: [64, 67, 72, 74], d: [57, 62, 65, 72], G: [55, 62, 65, 72], b: [58, 62, 67, 72] };
export const SKY_BARS = 'CCaCFedGCbFeadbG';
const ROOT = { C: [48, 55], a: [57, 52], F: [53, 60], e: [52, 55], d: [50, 57], G: [55, 50], b: [58, 53] };
// Kotoen svarer med sin egen melodi, laget for spillet
const REPLY = [[4, [[74, 4], [72, 2], [69, 6], [76, 4], [74, 2], [72, 6], [69, 2], [72, 2], [74, 4], [76, 4], [74, 2], [67, 4], [69, 4]]], [12, [[76, 4], [79, 2], [81, 6], [79, 4], [76, 2], [74, 6], [72, 2], [74, 2], [79, 2], [74, 6], [72, 4], [69, 2], [67, 6]]]];
const DRIFT = [[76, 24], [79, 24], [72, 12], [74, 12], [69, 24], [79, 12], [74, 12], [81, 24], [76, 12], [74, 12], [74, 12], [72, 12]]; // lange toner som glir over det hele
const PICK = [[[0, 0], [2, 2], [4, 3], [8, 1]], [[0, 0], [4, 2], [6, 3], [10, 4]], [[0, 0], [3, 1], [6, 2], [8, 4]], [[0, 0], [2, 1], [4, 2], [6, 3], [8, 4]]];
const GLINT = [[[7, 88]], [], [[4, 84], [10, 91]], [], [[8, 86]], [[3, 91], [6, 88]], [], [[9, 84]]];
export const SKY_TEMPO = [0.19, 0.178, 0.205, 0.176, 0.182]; // en sekstendedel på hvert brett
const BAR = 12, REST = 2, ROUNDS5 = 4;

// Fire omganger på seksten takter, og to takter pust etter annenhver. Ingen av omgangene er like.
function compose(stage) {
  const line = [], put = (at, ...note) => line[Math.min(at, line.length - 1)].push(note), n = stage;
  const theme = (bar, inst, by = 0, g = 1, slow = 1) => { // så langt som den kommer på dette brettet, og så blir den hengende
    const list = MORNING.slice(0, GROWS[n - 1]); let q = bar * BAR;
    list.forEach(([m, l], i) => { const len = (i === list.length - 1 ? Math.max(l, 9) : l) * slow; put(q, inst, m + by, len, g * (i === list.length - 1 ? 0.8 : 1)); q += l * slow; });
  };
  const sing = (bar, list, inst, by, g) => { let q = bar * BAR; for (const [m, l] of list) { put(q, inst, m + by, l, g); q += l; } };
  for (let r = 0; r < ROUNDS5; r++) {
    const from = line.length / BAR; for (let i = 0; i < 16 * BAR; i++) line.push([]);
    const calm = r === 2, full = r === 3;
    for (let b = 0; b < 16; b++) {
      const at = (from + b) * BAR, c = SKY_BARS[b], ch = SKY_CHORDS[c], root = ROOT[c], busy = b % 8 < Math.ceil(GROWS[n - 1] / 7) && !calm;
      if (b % 2 === 0) put(at + (b % 4 ? 3 : 0), 'vind', 0, 0, calm ? 1 : 0.7);
      if (!(n === 3 && calm)) for (const [q, k] of calm || busy ? PICK[b % 4].slice(0, 2) : PICK[(b * (r + 1) + r) % 4]) put(at + q, 'koto', (k > 3 ? ch[k - 3] : ch[k]) + (k > 3 ? 12 : 0), 6, q ? 0.62 : 0.8);
      const pum = n === 1 ? !calm : n === 2 || n === 4 ? r % 2 === 1 : n === 5 ? r === 1 || full : false; // fagotten går på tå hev
      if (pum) { put(at, 'pum', root[0], 2, n === 1 ? 1 : 0.7); if (b % 4 !== 3) put(at + 8, 'pum', root[1], 2, n === 1 ? 0.75 : 0.5); }
      if ((n === 2 || n > 3) && !(calm && b % 2)) { put(at, 'tromme', 60, 4, n === 2 ? 1 : 0.75); if (b % 4 === 3) put(at + 10, 'tromme', 67, 3, n === 2 ? 0.75 : 0.5); else if (!calm) put(at + 8, 'tromme', 63, 3, n === 2 ? 0.5 : 0.35); } // hver fjerde takt hikker den
      const strings = n === 2 ? [0, 2] : n === 4 ? [r % 2, 2] : n > 2 ? [[0, 1], [0, 2, 3], [1, 3], [0, 1, 2, 3]][(b >> 2) % 2 && r < 3 ? (r + 1) % 3 : r] : []; // strykerne kommer inn litt etter litt
      if (n > 2 || r % 2) for (const k of strings) put(at, 'stryk', ch[k], 12, n === 2 ? 0.45 : n === 4 ? 0.6 : full ? 1 : 0.85);
      if (n === 3 || (n === 5 && r !== 0) || (n === 4 && calm)) for (const [q, m] of GLINT[(b + r * 3) % 8]) put(at + q, 'glock', m, 6, calm ? 0.8 : 0.55);
      if (n === 4 && !calm && b % 2 === 0) put(at, 'fele', 67, 22, 0.24); // strengen som bare ligger der
    }
    const lead = n === 1 ? ['fagott', 'koto', 'fagott', 'fagott'] : n === 2 ? ['koto', 'fagott', 'koto', 'fagott'] : n === 3 ? ['glock', 'koto', 'glock', 'glock'] : n === 4 ? ['fele', 'fagott', 'fele', 'fele'] : ['fele', 'fagott', 'glock', 'fele'];
    const inst = lead[r], by = inst === 'fagott' ? -12 : 0;
    theme(from, inst, by, 1, calm ? 2 : 1); if (!calm || n < 4) theme(from + 8, inst, by, 0.9);
    if (n === 1 && r === 1) theme(from + 9, 'fagott', -12, 0.7); // et ekko
    if (n === 3 && full) { theme(from, 'koto', 0, 0.6); theme(from + 8, 'koto', -12, 0.7); }
    if (n === 5 && r === 1) theme(from, 'glock', 0, 0.45);
    if (n === 5 && full) { theme(from, 'fagott', -12, 0.7); theme(from + 8, 'glock', 0, 0.5); }
    for (const [bar, list] of REPLY) {
      if (calm) { if (bar > 4 || n < 3) sing(from + bar, list.slice(0, 5), n === 1 ? 'fagott' : 'koto', n === 1 ? -12 : 0, 0.6); }
      else sing(from + bar, list, n === 4 && r !== 1 ? 'fele' : n === 5 && full ? 'fele' : 'koto', 0, n > 3 && r !== 1 ? 0.75 : 0.9);
    }
    if ((n === 3 && r !== 1) || (n === 5 && r > 1)) sing(from, DRIFT, 'stryk', n === 3 ? 0 : -12, calm ? 0.75 : 0.5);
    if (r % 2) for (let i = 0; i < REST * BAR; i++) line.push([]); // så puster den
    if (r % 2) put((from + 16) * BAR, 'vind', 0, 0, 1);
  }
  return line;
}
export const SKY = [1, 2, 3, 4, 5].map(compose);

// Opptakene instrumentene er laget av: tonene hvert av dem finnes i. audio.js velger den nærmeste og flytter den på plass
export const TONES = { koto: [60, 70, 80], fagott: [50, 60], fele: [67, 77], stryk: [58, 68], glock: [84], tromme: [60], vind: [60] };
const GAIN = { koto: 1.2, fagott: 0.74, pum: 0.72, fele: 1.05, stryk: 0.46, glock: 1.15, tromme: 1, vind: 0.7 };

// stage: 1-5, brettets nummer. sample(navn, tone, når, hvor, lengde, styrke) spiller et opptak, og svarer nei om det ikke er noe
export function playSky(i, at, out, { tone, hiss, freq, sample }, stage = 1) {
  const step = SKY_TEMPO[stage - 1], line = SKY[stage - 1];
  for (const [k, m, l, g] of line[i % line.length]) {
    const f = freq(m), long = l * step, late = k === 'koto' || k === 'glock' ? ((i * 7) % 5) * 0.004 : 0, t = at + late; // et menneske treffer aldri helt likt
    const d = k === 'koto' ? 1.45 : k === 'glock' ? 1.2 : k === 'stryk' ? Math.min(2.85, long * 1.3) : k === 'pum' ? 0.26 : k === 'tromme' ? 0.4 : k === 'vind' ? 2.6 : long * 1.06 + 0.05;
    if (sample && sample(k === 'pum' ? 'fagott' : k, m || 60, t, out, d, g * GAIN[k])) continue;
    if (k === 'koto') { tone(out, t, f, 0.9, 0.13 * g, { type: 'triangle', attack: 0.01 }); tone(out, t, f * 2, 0.34, 0.035 * g, { attack: 0.01 }); }
    else if (k === 'fagott' || k === 'pum') { const q = k === 'pum' ? 0.24 : Math.min(d, 1.8); tone(out, t, f, q, 0.12 * g, { type: 'triangle', attack: 0.03, hold: q * 0.45 }); tone(out, t, f * 2, q, 0.055 * g, { type: 'triangle', attack: 0.03, hold: q * 0.4 }); tone(out, t, f * 3, q * 0.9, 0.03 * g, { attack: 0.03, hold: q * 0.3 }); }
    else if (k === 'fele') { const q = Math.min(d, 2.4); tone(out, t, f, q, 0.09 * g, { type: 'triangle', attack: 0.06, hold: q * 0.5 }); tone(out, t, f * 2.004, q, 0.035 * g, { type: 'triangle', attack: 0.08, hold: q * 0.4 }); }
    else if (k === 'stryk') tone(out, t, f * (1 + (m % 3 - 1) * 0.0015), d, 0.045 * g, { type: 'triangle', attack: d * 0.32, hold: d * 0.3 });
    else if (k === 'glock') { tone(out, t, f, 1, 0.055 * g, { attack: 0.01 }); tone(out, t, f * 2.74, 0.25, 0.008 * g, { attack: 0.01 }); }
    else if (k === 'tromme') tone(out, t, 190 * Math.pow(2, (m - 60) / 12), 0.26, 0.13 * g, { to: 110, attack: 0.014 });
    else hiss(out, t, 2.6, 0.05 * g, 'bandpass', 520, 1.1, true);
  }
}

// <kart> skrives av sound/lag.py: størrelsen på hver del av fila, og så navn, start og lengde i millisekunder for det som er i den
export const SPRITE5 = { parts: [61896, 56472, 63192, 56928, 58296, 53760], map: `
s_poff/0 200 394, s_poff/1 639 402, s_poff/2 1086 396, s_fnis/0 1527 376, s_fnis/1 1948 481, s_fnis/2 2474 376, s_pust/0 2895 413, s_pust/1 3353 418,
s_gjesp/0 3816 769, s_gjesp/1 4630 762, s_nys/0 5437 466, s_nys/1 5948 452, s_stige 6445 1783, s_hent 8273 825, s_hvile 9143 1252, s_vind/0 10440 1397,
s_vind/1 11882 1377, s_varsel/0 13304 544, s_varsel/1 13893 508, s_dump/0 14446 284, s_dump/1 14775 283, s_prrt1 15103 284, s_prrt2 15432 438,
s_prrt3 15915 565, s_prrt4 16525 866, s_plopp/0 17436 197, s_plopp/1 17678 198, s_plopp/2 17921 194, s_krasj/0 18160 704
|
s_krasj/1 200 753, s_gjess/0 998 661, s_gjess/1 1704 640, s_gjess/2 2389 663, s_stille 3097 1338, s_lokk 4480 1019, s_landet 5544 1740, s_siv/0 7329 542,
s_siv/1 7916 529, s_hikk/0 8490 517, s_hikk/1 9052 463, s_hikk/2 9560 522, s_hikk/3 10127 461, s_hikk2/0 10633 694, s_hikk2/1 11372 704,
s_hikkstor 12121 1146, s_gulp/0 13312 512, s_gulp/1 13869 507, s_smitte/0 14421 402, s_smitte/1 14868 424, s_bo 15337 831, s_knas/0 16213 501,
s_knas/1 16759 483, s_bjelle 17287 1208
|
s_band 200 1327, s_band_hoy 1572 1289, s_stjerne 2906 981, s_bilde 3932 1751, s_himmel 5728 2525, s_inn/0 8298 449, s_inn/1 8792 441, s_ut/0 9278 498,
s_ut/1 9821 443, s_ut/2 10309 550, s_knagg/0 10904 514, s_knagg/1 11463 528, s_snur 12036 284, s_hengt 12365 1923, s_trampe/0 14333 522,
s_trampe/1 14900 521, s_ringer 15466 1038, s_hand/0 16549 763, s_hand/1 17357 762
|
s_av 200 1314, s_bom/0 1559 1091, s_bom/1 2695 1144, s_slumre 3884 1935, s_snork/0 5864 2110, s_snork/1 8019 2111, s_flat/0 10175 475,
s_flat/1 10695 480, s_drag/0 11220 534, s_drag/1 11799 529, s_trille/0 12373 509, s_trille/1 12927 517, s_takk 13489 1544, s_takk_hoy 15078 1535,
s_ferdig 16658 1647
|
s_vaken 200 2493, s_hjerte 2738 1289, s_glo 4072 1448, s_opp 5565 2620, m_koto60 8230 1502, m_koto70 9777 1519, m_koto80 11341 1513,
m_fagott50 12899 1523, m_fagott60 14467 1547, m_fele67 16059 2415
|
m_fele77 200 2412, m_stryk58 2657 2871, m_stryk68 5573 2879, m_glock84 8497 1238, m_tromme60 9780 415, m_vind/0 10240 2676, m_vind/1 12961 2574` };
// </kart>
