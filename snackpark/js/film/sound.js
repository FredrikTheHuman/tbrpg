// Lyden i filmene: musikken, og veien effektene går. audio.js lager den og låner bort kontekst og hovedvolum.
//   audio.film.follow('intro', 12.4, { host })   hver bilderute. Bestiller det som kommer det neste kvarte sekundet
//   audio.film.stop()                            stille med en gang. Er filmen på slutten, tones den ut i stedet
//   audio.film.play('plopp', { hoy: 1.2 })       én effekt nå
//
// Bare verten har musikk: ti telefoner i samme stue går aldri helt i takt. Det gjelder effektene også, om de ikke er
// merket { alle: true }, og de er da mye svakere hos gjestene.
// Effektene (når de kommer, og hvilke) står i `sounds` i hver film og er laget i lyder.js. Musikken står her. Den leser
// tidene ut av filmen selv (se pins), så den følger med når et bilde flyttes.
// Signalet 'note' i en film er en foreløpig melodi, og spilles bare når filmen ikke har musikk her.
//
// Dette går igjen:
//   døra      A C E Diss: tre trinn opp, og så ett som er litt feil. Fagott på tå hev. I film 3 blir den siste tonen riktig,
//             og melodien snill: C E G A
//   stjerna   G A G E: de fire første tonene i «Glade jul». Historien begynner med dem på spilledåse, og slutter med dem.
//             Melodien fra nattmarkedet begynner også slik
//   flukten   døras melodi i dobbelt tempo
//   hotellet  heismusikken fra brettene (LOUNGE i audio4.js). Først langt borte i snøen, så for full musikk, og helt alene når alle har dratt
//   sola      G E D C: de fire første tonene i «Morgenstemning». De kommer forsiktig når sola står opp, for full musikk når lyset
//             ruller hjem over alle verdenene, og helt til slutt én gang til, på spilledåse
// I det fri: «Glade jul» (Gruber, 1818), «Jingle Bells» (1857), «Deck the Halls» (walisisk, 1500-tallet), «I Dovregubbens
// hall» og «Morgenstemning» (Grieg, 1875). Resten er laget for spillet.
import { FILMS, more as goesOn } from './filmer.js';
import { filmSound } from './lyder.js';
import { LOUNGE } from '../audio4.js';

const freq = (m) => 440 * Math.pow(2, (m - 69) / 12);

// ---------- notene ----------
// En stemme: [[midi, lengde i steg], [0, pause], [[60, 64, 67], 4]]. Blir til [sekund, instrument, midi, sekunder, styrke].
// swell: [fra, til] lar den vokse eller bli svakere underveis.
function part(at, step, inst, notes, gain = 1, { swell } = {}) {
  const out = [], all = notes.reduce((s, q) => s + q[1], 0); let q = 0;
  for (const [m, len] of notes) {
    const g = gain * (swell ? swell[0] + (swell[1] - swell[0]) * q / all : 1);
    for (const n of Array.isArray(m) ? m : [m]) if (n) out.push([at + q * step, inst, n, len * step, g]);
    q += len;
  }
  return out;
}
const same = (list, len = 1) => list.map((m) => [m, len]);
const move = (notes, by) => notes.map(([m, l]) => [Array.isArray(m) ? m.map((q) => q && q + by) : m && m + by, l]);
const CH = { C: [48, 60, 64, 67], F: [41, 60, 65, 69], G: [43, 59, 62, 67], G7: [43, 59, 65, 67], D: [50, 62, 66, 69], Am: [45, 60, 64, 69], Dm: [50, 62, 65, 69], E: [40, 59, 64, 68], Cg: [43, 60, 64, 67] };
const BOX = { G: [43, 62, 67, 71], C: [48, 60, 64, 67], D: [50, 62, 66, 69] }; // på markedet ligger de slik
// Akkordene: strykere som ligger, og plukket bass på ett og tre. beat: så mange steg i et slag
const pads = (at, len, names, gain = 1, opt, book = CH) => part(at, len, 'stryk', names.split(' ').map((c) => [book[c].slice(1), 1]), gain, opt);
const roots = (at, len, names, gain = 1, inst = 'bass', book = CH) => part(at, len / 2, inst, names.split(' ').flatMap((c) => { const b = book[c][0]; return [[b, 1], [b + 7 > 55 ? b - 5 : b + 7, 1]]; }), gain);
const chop = (at, step, names, bar, gain = 1, inst = 'plukk', book = CH) => part(at, step, inst, names.split(' ').flatMap((c) => Array.from({ length: bar / 4 }, () => [[0, 2], [book[c].slice(1), 2]]).flat()), gain);

export const DOOR = [[45, 1], [48, 1], [52, 1], [51, 3], [0, 2], [51, 1], [52, 1], [48, 1], [45, 3], [0, 2]]; // den lure
export const KIND = [[72, 1], [76, 1], [79, 1], [81, 3], [79, 1], [81, 1], [83, 1], [84, 3]];                 // den snille
export const STAR = [[79, 1.5], [81, 0.5], [79, 1], [76, 3]];
export const JINGLE = [[76, 2], [76, 2], [76, 4], [76, 2], [76, 2], [76, 4], [76, 2], [79, 2], [72, 3], [74, 1], [76, 6]];
export const DECK = [[79, 3], [77, 1], [76, 2], [74, 2], [72, 2], [74, 2], [76, 2], [72, 2], [74, 1], [76, 1], [77, 1], [74, 1], [76, 3], [74, 1], [72, 2], [71, 2], [72, 4]];
export const FALALA = [[81, 1], [81, 1], [81, 1], [81, 1], [79, 3], [77, 1], [76, 2], [74, 2], [72, 4]]; // den siste linja
export const MARKET = [[74, 3], [76, 1], [74, 2], [71, 2], [69, 2], [71, 2], [74, 4], [76, 3], [79, 1], [76, 2], [74, 2], [71, 6], [0, 2]];
export const MORGEN = [...[79, 76, 74, 72, 74, 76, 79, 76, 74, 72].map((m) => [m, 1]), [74, 0.5], [76, 0.5], [74, 0.5], [76, 0.5], ...[79, 76, 79, 81, 76, 81, 79, 76, 74].map((m) => [m, 1]), [72, 3]]; // fire takter, seks steg i hver
const GRIEG = [57, 59, 60, 62, 64, 60, 64, 0];

const until = (notes, steps) => { const out = []; let q = 0; for (const n of notes) { if (q + n[1] > steps) break; out.push(n); q += n[1]; } return out; };

// Hvor i filmen er vi? Musikken leser det ut av filmens egne tekster og lyder, så den følger med når et bilde flyttes eller
// blir lengre. line(i) og lineEnd(i): når tekst nummer i kommer og går. cue: lyden med det navnet nærmest dit den ventes,
// og finnes den ikke der lenger, gjelder tida den ventes.
export function pins(film) {
  const lines = film.lines || [], pick = (list, want, reach) => { const q = list.reduce((best, at) => (Math.abs(at - want) < Math.abs(best - want) ? at : best), Infinity); return Math.abs(q - want) < reach ? q : want; };
  return {
    end: film.seconds, line: (i, or) => lines[i]?.from ?? or, lineEnd: (i, or) => lines[i]?.to ?? or,
    cue: (name, want, reach = 1.6, kind) => pick((film.sounds || []).filter((q) => q[1] === name && (!kind || q[2]?.kind === kind)).map((q) => q[0]), want, reach),
  };
}
// Så langt blir et steg når n av dem skal fylle tida mellom a og b. Innenfor det som fortsatt låter som samme melodi.
const fit = (a, b, n, low, high) => Math.min(high, Math.max(low, (b - a) / n));

export const SCORE = {
  intro(p) {
    const plan = p.line(1, 5.6), go = p.lineEnd(1, 8.1), shout = p.line(2, 16.3), wake = p.cue('plopp', plan - 1.25), steal = p.cue('plopp', go + 2.4), slam = p.cue('smekk', steal + 1.25), turn = p.cue('knirk', shout - 2.6), title = p.end - 4.9;
    const lift = fit(plan, go, 7.4, 0.24, 0.4), march = fit(go, steal, 12, 0.17, 0.24), creep = fit(steal, slam, 7.6, 0.12, 0.2), toe = fit(slam + 1, turn, 4.5, 0.17, 0.26);
    const bars = Math.max(3, Math.min(5, Math.round((title - shout) / 0.96))), run = fit(shout, title, bars * 8, 0.1, 0.15), at = title - bars * 8 * run, jingle = fit(title, p.end - 0.3, 32, 0.12, 0.16);
    const chase = [[...same([69, 72, 76, 75, 76, 72]), [69, 2]], [...same([69, 72, 76, 75]), [76, 2], [81, 2]], [...same([74, 77, 81, 80, 81, 77]), [74, 2]], [...same([76, 80, 83, 82]), [83, 2], [80, 2]], [...same([79, 77, 76, 74, 79, 81]), [83, 2]]].slice(-bars).flat(), under = ['Am', 'Am', 'Dm', 'E', 'G7'].slice(-bars).join(' ');
    return [
      // huset sover: spilledåse
      ...part(0.3, 0.42, 'dase', STAR, 0.85), ...part(0.3, 0.42, 'dase', same([60, 67, 64, 60, 67, 64]), 0.3), ...part(0.3, 2.9, 'stryk', [[[48, 55, 64], 1]], 0.5),
      ...pads(wake - 0.4, (plan - wake + 0.4) / 2, 'F G', 0.75),                                                    // de våkner
      ...part(plan + 0.1, lift, 'floyte', [...until(STAR, 3), [84, 4]], 0.7), ...part(plan + 0.1, lift, 'dase', [...until(STAR, 3), [84, 4]], 0.4), ...pads(plan, lift * 1.8, 'C C F C', 0.6), ...roots(plan, lift * 1.8, 'C C F C', 0.6), // stjerna skal opp dit
      // marsj, og midt i den: noen som våkner i veggen
      ...part(go, march, 'plukk', [[72, 1], [76, 1], [79, 1], [76, 1], [77, 1], [81, 1], [79, 2], [76, 1], [74, 1], [79, 1]], 0.7), ...part(go, march, 'bass', same([48, 55, 48, 55, 50, 57, 48, 55, 48, 55, 43]), 0.55), ...part(go + march * 8, march, 'fagott', until(DOOR, 3), 0.5),
      // tyveriet, til den smeller igjen
      ...part(steal, creep, 'fagott', until(DOOR, 6), 0.8), ...part(steal, creep * 2, 'plukk', same([57, 64, 57]), 0.4),
      ...part(slam + 1, toe, 'plukk', same([45, 48, 52, 51]), 0.45),                                                // på tå bak dem. Så snur de seg, og det er helt stille til den løper
      // jakten
      ...part(at, run, 'fele', chase, 0.7), ...part(at, run, 'fagott', move(chase, -24), 0.4), ...roots(at, run * 8, under, 0.8), ...chop(at, run, under, 8, 0.5),
      // Snack Park!
      ...part(title, jingle, 'dase', JINGLE, 1), ...part(title, jingle, 'fele', move(JINGLE, -12), 0.4), ...roots(title, jingle * 8, 'C C C', 0.9), ...chop(title, jingle, 'C C C', 8, 0.55), ...part(title + jingle * 24, jingle * 7, 'stryk', [[[48, 60, 64, 67], 1]], 0.7), ...part(title + jingle * 24, jingle * 4, 'bass', same([48]), 0.8),
    ];
  },

  kjokkenet(p) {
    const inside = p.lineEnd(0, 3.25), deg = p.line(1, 10.4), on = p.cue('note', inside + 1.4, 1.6, 'orgel'), hammer = p.cue('dunk', deg - 1), sign = p.cue('plopp', hammer - 2.5), again = p.cue('plopp', hammer + 0.4, 0.8), gulp = p.cue('gulp', deg - 0.2), push = p.lineEnd(1, 12.95) + 0.1, gone = p.cue('slurp', p.end - 0.75);
    const dark = inside + 0.35, each = (on - 0.12 - dark) / 4, tip = fit(1.4, inside - 0.2, 6.5, 0.14, 0.26), grieg = fit(on + 0.3, sign - 0.35, 8, 0.1, 0.18), long = hammer - sign > 1.9, sweet = fit(sign + 0.15, hammer, long ? 11.6 : 7.6, 0.12, 0.21), wait = fit(gulp + 0.45, push - 0.4, 8.2, 0.2, 0.32);
    return [
      ...part(0.2, 0.125, 'fagott', [...same([45, 48, 52, 51, 52, 48]), [45, 2]], 0.7), ...roots(0.2, 1, 'Am', 0.6), ...chop(0.2, 0.125, 'Am', 8, 0.4),
      ...part(inside - 0.2 - tip * 6, tip, 'fagott', until(DOOR, 6), 0.65), ...part(inside, dark + 0.3 - inside, 'orgel', [[[33, 45], 1]], 0.45),
      // øynene tennes: en dyp tone for hvert par, og til sammen en akkord som ikke er helt god. Så går lyset på
      ...[45, 48, 51, 54, 57].flatMap((m, i) => [[dark + i * each, 'orgel', m, on - dark - i * each, 0.42], [dark + i * each, 'plukk', m + 12, 0.3, 0.35]]), ...part(on, 1.15, 'orgel', [[[45, 51, 58, 63], 1]], 0.46),
      ...part(on + 0.3, grieg, 'plukk', same(GRIEG), 0.6), // Dovregubben, som i spillet etterpå
      // helt trygt: så søtt at noe må være galt. Så faller hammeren
      ...part(sign + 0.15, sweet, 'dase', same([79, 76, 79, 76, 81, 77, 79, ...(long ? [0, 79, 76, 78] : [])]), 0.5), ...part(sign + 0.15, sweet * 2, 'plukk', same([48, 55, 53, ...(long ? [55, 48] : [])]), 0.4),
      ...part(again + 0.12, 0.14, 'dase', same([79, 78]), 0.4),
      // etter deg!
      ...part(gulp + 0.45, wait, 'plukk', same([45, 52, 45, 51, 45, 52, 45, 51]), 0.55), ...part(gulp + 0.45 + wait * 2, wait, 'fagott', [[52, 0.5], [51, 1.5], [0, 2], [52, 0.5], [51, 1.5]], 0.5),
      ...part(push - 0.36, 0.06, 'plukk', same([57, 59, 60, 62, 64, 66]), 0.45), ...part(push + 0.06, 0.08, 'plukk', same([76, 72, 69, 64, 60]), 0.5),
      ...part(Math.min(gone + 0.4, p.end - 0.38), 0.09, 'fagott', [[51, 1], [45, 2]], 0.7), // den siste er også borte
    ];
  },

  forklaringen(p, more) {
    const sad = p.line(0, 3), hush = p.lineEnd(1, 8.4), thanks = p.line(2, 9.9), open = p.line(3, 13.85), idea = p.line(4, 16.55), warm = p.cue('varm', thanks + 1.8, 2.2), dark = p.cue('slukk', open + 0.9);
    const weep = fit(sad, hush, 13.9, 0.34, 0.46), alone = fit(thanks + 0.1, warm, 6, 0.16, 0.36), all = fit(warm, open - 0.1, 6, 0.17, 0.26), sag = fit(dark + 0.3, idea, 3.2, 0.24, 0.36), last = fit(idea + 0.6, p.end - 0.3, 14, 0.13, 0.19), rest = fit(idea + 0.2, p.end - 0.4, 12, 0.17, 0.26), one = KIND.slice(0, 4), two = KIND.slice(4);
    return [
      ...part(Math.max(0.3, sad - 1.5), 0.22, 'fagott', until(DOOR, 6), 0.55),
      // Alle går bare gjennom meg. Døras melodi, alene på én fiolin
      ...part(sad + 0.05, weep, 'fele', [[69, 1], [72, 1], [76, 1], [75, 1], [76, 2], [72, 2], [74, 1], [72, 1], [71, 1], [69, 1], [68, 1.8]], 0.85), ...part(sad + 0.05, weep * 2, 'stryk', [[[45, 57, 60], 2], [[41, 57, 60], 2], [[50, 57, 65], 1], [[45, 57, 60], 1], [[40, 56, 59], 0.9]], 0.6),
      // stille mens det går opp for dem. Så går den siste fram, helt alene, og melodien er blitt snill. Alle kommer etter, og alle instrumentene
      ...part(warm - alone * 6, alone, 'dase', one, 0.75), ...pads(warm - alone * 6, alone * 3, 'C F', 0.45),
      ...part(warm, all, 'floyte', two, 0.65), ...part(warm, all, 'dase', two, 0.5), ...part(warm, all, 'fagott', move(two, -24), 0.4), ...pads(warm, all * 3, 'C C', 0.65), ...part(warm, all * 3, 'bass', same([48, 48]), 0.6),
      ...part(open, Math.min(0.12, (dark - open) / 5), 'dase', same([67, 71, 74, 77]), 0.45), // nå kommer den … og så er den mørk
      ...part(dark + 0.3, sag, 'fagott', [[46, 1], [45, 1.9]], 0.75),
      ...(more
        ? [...part(idea + 0.12, 0.1, 'fagott', same([48, 52, 55, 57]), 0.5), ...part(idea + 0.6, last, 'koto', move(until(MARKET, 14), 5), 0.6), ...pads(idea + 0.6, last * 8, 'C', 0.45), ...pads(idea + 0.6 + last * 8, last * 6, 'G', 0.45), ...part(idea + 0.6, last * 4, 'tromme', same([45, 45, 45]), 0.35)]
        : [...part(idea + 0.2, rest, 'dase', [...one, [79, 1], [76, 1], [72, 4]], 0.55), ...pads(idea + 0.2, rest * 6, 'F C', 0.5)]),
    ];
  },

  markedet(p) {
    const light = p.cue('tromme', p.lineEnd(1, 6.8) + 0.7), title = p.line(2, 11.4) - 1.8, ride = fit(0.2, light - 0.5, 48, 0.12, 0.17), from = Math.max(0.2, light - 0.5 - 48 * ride), off = from + 24 * ride, wave = (title - light) / 4, step = fit(title, p.end, 32, 0.14, 0.2);
    return [
      // kjelken: døras melodi, snill og rask. Den letter i takt fire
      ...part(from, ride, 'fele', [...same([67, 71, 74]), [76, 3], [74, 2], ...same([72, 76, 79]), [81, 3], [79, 2], ...same([74, 78, 81, 79]), [78, 2], [74, 2]], 0.65),
      ...part(off, ride, 'floyte', [[79, 1], [83, 1], [86, 4], [0, 2], [88, 2], [84, 2], [79, 2], [76, 2], [78, 2], [74, 2], [69, 3]], 0.7), ...part(off, ride, 'dase', [[79, 1], [83, 1], [86, 4]], 0.4),
      ...roots(from, ride * 8, 'G C D G C D', 0.75, 'bass', BOX), ...chop(from, ride, 'G C D G C D', 8, 0.45, 'plukk', BOX), ...part(from, ride * 2, 'bjelle', same(Array(24).fill(84)), 0.5),
      // lyktene tennes i bølger: én tone til for hver
      ...[[0, 43], [0, 50], [1, 59], [2, 62], [2.7, 69], [3.3, 74]].map(([w, m]) => [light + w * wave, 'stryk', m, title - light - w * wave, 0.9]), ...part(light + 2 * wave, wave / 3, 'floyte', [[74, 2], [76, 1], [79, 3]], 0.45),
      // markedet
      ...part(title, step, 'koto', MARKET, 0.86), ...part(title, step, 'floyte', MARKET, 0.35), ...pads(title, step * 8, 'G D C G', 0.55, undefined, BOX), ...roots(title, step * 8, 'G D C G', 0.7, 'bass', BOX), ...part(title, step * 2, 'tromme', same([45, 0, 0, 45, 45, 0, 45, 0, 45, 0, 0, 45, 45, 0]), 0.5),
    ];
  },

  stjerna(p) {
    const up = p.cue('hvin', p.lineEnd(0, 3.1)), out = p.cue('poff', up - 0.85, 1.4), poff = p.cue('poff', up + 1.65), sky = p.cue('varm', p.line(1, 7.7) - 0.55), glow = sky - 0.5, fall = p.cue('svusj', p.lineEnd(1, 10.4) + 0.35), home = fall + 0.75, end = p.cue('glitter', p.end - 5.45) + 0.25, tree = p.lineEnd(2, 15.2) + 0.7;
    const tense = fit(0.4, out, 11, 0.14, 0.2), rise = fit(up + 0.1, poff, 12.2, 0.09, 0.15), big = fit(sky, fall, 16, 0.17, 0.22), deck = fit(home, tree, 32, 0.125, 0.165), wide = Math.max(tree, home + 32 * deck), more = end - wide > 2.9, build = (end - wide) / (more ? 24 : 16);
    const la = 0.17, close = end + 8 * la, chord = close + 0.8;
    return [
      // lunta brenner, og døra har ingen å gjemme seg bak. Så slukner den
      ...part(0.4, tense, 'fagott', DOOR.slice(0, 7), 0.6), ...part(0.4, tense * 2, 'plukk', same([57, 64, 57, 63, 57]), 0.35),
      ...part(up + 0.1, rise, 'dase', same([67, 69, 72, 74, 76, 79, 81, 84, 86, 88, 91, 93]), 0.5, { swell: [1, 0.3] }),                 // opp, opp, og nesten borte
      ...part(poff + 0.75, glow - poff - 0.95, 'stryk', [[[45, 57, 60, 64], 1]], 0.75), ...part(glow, 0.25, 'dase', [[79, 1.5], [81, 0.5]], 0.75), // de håper. Ett lite blink
      // den lyser: stjernas toner, videre i melodien fra markedet, med alle instrumentene
      ...['fele', 'dase', 'koto'].flatMap((inst, i) => part(sky, big, inst, move(until(MARKET, 16), 5), [0.52, 0.6, 0.4][i])), ...pads(sky, big * 4, 'C C G C', 0.72), ...roots(sky, big * 4, 'C C G C', 0.85), ...part(sky, big * 4, 'tromme', same([45, 45, 45, 45]), 0.45),
      ...part(home - 0.62, 0.06, 'dase', same([93, 91, 88, 86, 84, 81, 79, 76, 74]), 0.35),                                            // den daler hjem
      // hjemme: «Deck the Halls», og døra synger med
      ...part(home, deck, 'dase', DECK, 0.85), ...pads(home, deck * 8, 'C C G C', 0.5), ...roots(home, deck * 8, 'C C G C', 0.65), ...part(home, deck, 'fagott', [...until(move(KIND, -24), 6), [0, 10], [55, 4], [43, 4], [52, 2], [50, 2], [48, 4]], 0.4),
      // tårnet: en stemme til for hver takt, og så henger det i lufta til stjerna er på plass
      ...part(wide, build, 'dase', until(DECK, 16), 0.85), ...part(wide, build, 'plukk', move(until(DECK, 16), -12), 0.5), ...part(wide + 8 * build, build, 'fele', until(DECK, 16).slice(5), 0.55), ...pads(wide, build * 4, more ? 'C C Am C G7 G7' : 'C C Am C', 0.6, { swell: [0.6, 1.2] }), ...roots(wide, build * 4, more ? 'C C Am C G7 G7' : 'C C Am C', 0.65),
      ...(more ? [...part(wide + 16 * build, build, 'dase', same([67, 69, 71, 74, 76, 77, 79]), 0.6), ...part(wide + 16 * build, build, 'floyte', same([67, 69, 71, 74, 76, 77, 79]), 0.45), ...part(wide + 16 * build, build * 2, 'tromme', same([45, 45, 45, 45]), 0.35, { swell: [0.5, 1] })] : []),
      // treet: siste linje, bredt, og helt til slutt de fire tonene det hele begynte med
      ...['fele', 'dase', 'floyte'].flatMap((inst, i) => [...part(end, la, inst, FALALA.slice(0, 6), [0.5, 0.58, 0.33][i]), ...part(close, 0.2, inst, [[76, 2], [74, 2], [72, [5, 5, 3][i]]], [0.5, 0.58, 0.33][i])]),
      ...pads(end, la * 4, 'F C', 0.72), ...pads(close, 0.4, 'Cg G7', 0.72), ...part(chord, 1, 'stryk', [[[48, 55, 64, 67], Math.min(2.8, p.end - chord - 0.2)]], 0.66), ...part(end, la * 2, 'bass', same([41, 48, 48, 43]), 0.7), ...part(close, 0.4, 'bass', [[43, 1], [43, 1], [48, 3]], 0.7), ...part(end, la * 2, 'tromme', same([45, 0, 45, 0]), 0.38), ...part(chord, 0.3, 'tromme', same([45]), 0.38),
      ...part(chord + 0.55, fit(chord + 0.55, p.end - 0.5, 6, 0.26, 0.34), 'dase', STAR, 0.8),
    ];
  },
  hotellet(p) {
    const e = 60 / 96 / 2, lone = p.lineEnd(0, 3.4), sigh = p.cue('svusj', p.lineEnd(1, 7) - 0.8, 1), eye = p.cue('plopp', lone + 3.8), lift = p.cue('plopp', eye + 1.6, 0.5), wink = p.cue('glitter', lift + 0.3), walk = Math.max(wink + 0.6, p.cue('vind', wink + 0.4) + 0.2), look = p.line(2, 10), stop = p.lineEnd(2, 12.9) + 0.1, far = p.cue('klokke', stop + 0.2), inn = p.line(3, 16), out = p.lineEnd(4, 21.3), klikk = p.cue('laas', out + 0.65), box = fit(0.45, lone, 12, 0.18, 0.26), door = fit(lone + 0.4, sigh, 7, 0.24, 0.4), foot = fit(walk, stop, 8, 0.3, 0.42);
    return [
      // spilledåsa alene. De sover
      ...part(0.45, box, 'dase', KIND, 0.62, { swell: [1, 0.6] }),
      // døra ligger våken: sin egen melodi, sakte, og så et sukk
      ...part(lone + 0.4, door, 'fagott', [[45, 1], [48, 1], [52, 1], [51, 3]], 0.55), ...pads(lone + 0.4, door * 3, 'Am E', 0.45), ...part(sigh + 0.1, 0.3, 'floyte', [[64, 1], [60, 2]], 0.45),
      ...part(lift + 0.05, 0.1, 'plukk', same([60, 64, 67, 72]), 0.6), ...part(wink, 0.16, 'dase', same([88, 91]), 0.55),
      // opp i stormen
      ...part(walk, foot, 'plukk', same([45, 52, 45, 52, 45, 52, 45, 52]), 0.5), ...part(walk, foot * 2, 'tromme', same([45, 45, 45, 45]), 0.28), ...pads(walk, foot * 4, 'Am Dm', 0.6, { swell: [0.7, 1.2] }), ...part(look + 0.25, fit(look, stop, 9, 0.22, 0.3), 'fele', [...STAR.slice(0, 3), [84, 3]], 0.5),
      // et vindu, og heismusikk langt borte
      ...part(far + 0.05, e, 'dase', until(LOUNGE, 8), 0.5, { swell: [0.55, 1.2] }), ...part(far + 0.05 + 4 * e, e * 4, 'stryk', [[[60, 64, 67], 1]], 0.5),
      // inne: for fullt
      ...lounge(inn + 0.05, e, 8, 16, 0.75), ...part(inn + 0.05 + 16 * e, 0.17, 'plukk', same([[60, 64, 67], [60, 64, 67]]), 0.4),
      // låsene er slutten på strofen. Og så ett spørsmål
      ...part(klikk + 0.14, 0.1, 'plukk', same([64, 67, 69, 67, 71, 72]), 0.34), ...part(klikk + 0.85, 1, 'dase', [[[60, 64, 72], 0.9]], 0.5), ...part(Math.min(p.end - 0.75, klikk + 1.42), 0.17, 'fagott', [[48, 1], [51, 1.6]], 0.5),
    ];
  },
  glimta(p) {
    const puff = p.cue('poff', p.end - 3.05), gone = p.cue('vind', puff + 0.9), e = fit(0.45, puff - 1.2, 8, 0.24, 0.36);
    return [
      ...part(0.45, e, 'dase', until(LOUNGE, 8), 0.6), ...part(0.45, e * 4, 'stryk', [[[60, 64, 67], 1], [[60, 64, 69], 1]], 0.4), ...part(0.45, e * 2, 'plukk', same([48, 55, 52, 57]), 0.35), // en vuggevise
      ...part(puff - 0.6, 0.3, 'dase', [[76, 1], [72, 1]], 0.5), ...part(puff + 0.3, 0.32, 'dase', [[74, 3]], 0.42), // den stanser midt i
      ...part(gone + 0.05, 0.42, 'dase', [[81, 1], [76, 2]], 0.45), ...part(gone + 0.05, 1.3, 'stryk', [[[45, 57, 60], 1]], 0.4), ...part(gone + 1.2, 0.2, 'fagott', [[48, 1], [52, 1], [55, 1.6]], 0.42), // to toner ned. Og noen som har sett det
    ];
  },
  utsjekket(p, more) {
    const e = 60 / 96 / 2, dark = p.cue('tikk', p.line(0, 6.4) - 3.1), sad = p.line(0, 6.4), back = p.cue('tass', p.lineEnd(0, 9.1) + 1, 1), ask = p.line(1, 12.5), one = p.cue('klokke', p.lineEnd(1, 15.2) + 0.7), all = Math.max(one + 0.2, p.cue('varm', one + 0.5)), top = p.line(2, 18.2), run = fit(0.35, dark, 18, 0.12, 0.17), close = Math.max(all + 8 * e, top + 0.7);
    return [
      // ut, alle sammen
      ...['dase', 'fele'].flatMap((inst, i) => part(0.35, run, inst, [...until(KIND, 9), [84, 3], [79, 1], [84, 4]], [0.7, 0.45][i])), ...chop(0.35, run, 'C F C C', 4, 0.4), ...roots(0.35, run * 4, 'C F G C', 0.7), ...part(0.35, run * 2, 'tromme', same(Array(8).fill(45)), 0.34),
      // ett lys for hver tone
      ...part(dark, 0.27, 'dase', same([84, 81, 79, 76, 74, 72, 69, 67, 64]), 0.6, { swell: [1, 0.3] }), ...part(dark + 0.2, fit(dark, sad, 2, 0.9, 1.4), 'stryk', [[[57, 60, 64], 1], [[53, 57, 60], 1]], 0.5),
      // heismusikken i moll, helt alene
      ...part(sad + 0.35, 0.29, 'fele', [[76, 2], [72, 1], [76, 3], [77, 1], [76, 1]], 0.5), ...part(sad + 0.1, 1.25, 'stryk', [[[45, 57, 60, 64], 1], [[41, 57, 60, 65], 1]], 0.5),
      // døra går tilbake
      ...part(back, 0.22, 'plukk', [[45, 1], [0, 1], [48, 1], [0, 1], [52, 1]], 0.45), ...part(ask + 0.05, 0.27, 'fagott', until(move(KIND, -24), 8), 0.65), ...pads(ask + 0.05, 0.8, 'F G C', 0.5),
      // stille. Så ett vindu, og så alle
      ...lounge(all + 0.05, e, 0, 8, 0.85), ...part(all + 0.05, e, 'floyte', until(LOUNGE, 8), 0.4),
      ...(more ? [...lounge(close, 0.27, 72, 8, 0.7), ...part(p.end - 0.5, 0.12, 'plukk', same([72]), 0.3)] : [...part(close, 0.32, 'dase', STAR, 0.7), ...part(close, 0.32, 'fele', STAR, 0.4)]),
      ...pads(close, 1.05, more ? 'F G' : 'F C', 0.6, { swell: [0.8, 1.1] }),
    ];
  },
  overskyene(p) {
    const stop = p.cue('poff', p.line(0, 3.6) - 0.14, 0.8), moon = p.cue('gjesp', p.lineEnd(0, 6.3) + 0.7), top = p.cue('vind', moon + 2.3, 0.8), one = p.cue('pust', top + 1.7), two = p.cue('pust', one + 0.52, 0.3), lift = p.cue('smekk', two + 1.2), cork = p.cue('tikk', lift + 2.8), pop = p.cue('plopp', p.end - 0.3), foot = fit(0.4, stop - 0.05, 7, 0.36, 0.5), tune = fit(lift + 0.1, cork - 0.15, 13, 0.17, 0.26);
    return [
      // en rad med små lys på vei opp, og ingen er sikre på hvor
      ...part(0.4, foot, 'plukk', same([45, 52, 45, 52, 44, 52, 44]), 0.5), ...part(0.4, foot, 'tromme', same([45, 0, 45, 0, 45, 0, 45]), 0.26), ...part(0.4, foot * 3.4, 'stryk', [[[45, 57, 60], 1], [[44, 56, 59], 1]], 0.55, { swell: [0.7, 1.1] }), ...part(0.4 + foot, foot, 'fele', [[69, 1], [72, 1], [76, 1.5], [75, 1], [71, 1.3]], 0.5),
      ...part(p.lineEnd(0, 6.3) - 0.72, 0.26, 'fagott', [[48, 1], [51, 1.4]], 0.45), // og det er fortsatt natt
      // månen: en vuggevise til en som ikke fikk lagt seg. Den rekker ikke hele
      ...part(moon - 0.05, 0.44, 'dase', [[76, 1], [72, 1], [74, 1], [67, 1.6]], 0.6, { swell: [1, 0.35] }), ...part(moon - 0.2, 1.1, 'stryk', [[[53, 57, 60], 1], [[48, 55, 60], 1]], 0.5, { swell: [1, 0.6] }),
      // toppen. Alle ser på hotellet
      ...part(top + 0.1, 1.05, 'stryk', [[[57, 64, 71], 1]], 0.5), ...part(top + 0.95, 0.2, 'fagott', [[48, 1], [51, 1.6]], 0.45),
      // ett drag, og ett til
      ...part(one, two - one, 'stryk', [[[43, 55, 59, 62], 1]], 0.7), ...part(two, lift - two - 0.1, 'stryk', [[[43, 59, 65, 71], 1]], 0.85), ...part(two + 0.15, 0.12, 'tromme', same([45, 45, 45, 45, 45, 45, 45]), 0.3, { swell: [0.4, 1.3] }), ...part(two + 0.15, 0.12, 'plukk', same([55, 59, 62, 65, 67, 71, 74]), 0.4),
      // og så letter det
      ...['fele', 'dase', 'floyte'].flatMap((inst, i) => part(lift + 0.1, tune, inst, KIND, [0.55, 0.62, 0.38][i])), ...pads(lift + 0.1, tune * 4.3, 'F G C', 0.75), ...roots(lift + 0.1, tune * 4.3, 'F G C', 0.75), ...part(lift + 0.1, tune * 2.15, 'bjelle', same(Array(6).fill(84)), 0.35),
      // to korker. Så er det stille, og det er aldri et godt tegn
      ...part(cork, fit(cork, pop - 0.25, 7, 0.1, 0.19), 'fagott', same([51, 52, 51, 52, 51, 52, 51]), 0.5, { swell: [0.7, 1.2] }), ...part(cork, pop - 0.25 - cork, 'stryk', [[[63, 69], 1]], 0.35),
    ];
  },
  glimtb(p) {
    const up = p.cue('poff', 2.5, 0.8), foot = p.cue('plopp', 3.6, 0.6), cold = p.cue('klokke', 4.35), hand = p.cue('poff', 5.12, 0.8), pat = p.cue('dunk', 5.9), rise = fit(0.35, up, 11, 0.16, 0.24);
    return [
      ...part(0.35, rise, 'dase', same([60, 64, 67, 72, 74, 76, 79, 81, 84, 88, 91]), 0.55), ...part(0.35, rise, 'floyte', same([60, 64, 67, 72, 74, 76, 79, 81, 84, 88]), 0.3), ...part(0.35, rise * 5.4, 'stryk', [[[48, 60, 64], 1], [[53, 60, 65], 1]], 0.55, { swell: [0.7, 1.1] }), // et bånd av lys, og ett til
      ...part(up + 0.15, 0.36, 'dase', [[76, 1], [72, 1], [67, 1]], 0.55), ...part(up + 0.05, hand - up - 0.2, 'stryk', [[[48, 55, 64], 1]], 0.42), // noen sover
      ...part(cold + 0.05, 0.08, 'dase', same([88, 87, 88, 87, 88, 87]), 0.3),
      ...part(hand + 0.05, 0.16, 'plukk', same([48, 52]), 0.45), ...part(pat - 0.02, 0.2, 'fagott', same([48, 55]), 0.42), ...part(pat + 0.04, 0.08, 'dase', [[72, 1], [76, 1], [79, 1], [84, 3]], 0.5),
    ];
  },
  morgen(p) {
    const gold = 3.6, hole = p.cue('glitter', p.line(0, 7.9) - 1.4), who = p.line(0, 7.9) - 0.3, go = p.lineEnd(0, 10.7) + 0.1, open = p.cue('varm', go + 1.6), turn = p.cue('svusj', open + 1.1), sees = turn + 0.65, sun = p.line(1, 15.8) - 0.4, hush = p.lineEnd(1, 18.35), kind = p.line(2, 19.9), cry = p.cue('drypp', kind + 1.45, 0.3), home = p.lineEnd(2, 23.2) + 0.2, first = p.line(3, 31.6) - 0.2, awake = p.lineEnd(3, 34.5) + 0.1, ray = p.cue('glitter', awake + 0.55), out = p.cue('svusj', awake + 2.3), e = fit(home, first, 24, 0.31, 0.35), last = out + 0.2;
    const walk = fit(go + 0.2, open - 0.05, 6, 0.15, 0.24), bar = 6 * e;
    return [
      // sola: fire toner, helt forsiktig
      ...part(0.9, 0.62, 'floyte', until(MORGEN, 4), 0.6), ...part(0.9, 0.62, 'dase', until(MORGEN, 4), 0.35), ...part(0.4, gold - 0.65, 'stryk', [[[48, 60, 64, 67], 1]], 0.55, { swell: [0.6, 1] }),
      // gullet kommer ovenfra
      ...part(gold, 0.42, 'fele', [[74, 1], [76, 1], [79, 1], [81, 2], [79, 1]], 0.5), ...pads(gold, 1.26, 'F G', 0.75, { swell: [0.8, 1.1] }), ...roots(gold, 1.26, 'F G', 0.6), ...part(hole + 0.05, 0.13, 'dase', same([84, 88, 91]), 0.4),
      // hvem er det? Døras melodi, og den siste tonen er litt feil igjen
      ...part(who + 0.35, 0.34, 'fagott', [[45, 1], [48, 1], [52, 1], [51, 2.4]], 0.55), ...part(who + 0.2, 1.3, 'stryk', [[[45, 57, 60], 1]], 0.35),
      // den siste går bortover raden. Melodien blir snill, akkurat som i film 3
      ...part(open - 6 * walk, walk, 'dase', KIND.slice(0, 4), 0.7), ...part(open - 6 * walk, walk * 1.5, 'plukk', same([48, 55, 53, 57]), 0.4),
      ...part(open, 0.19, 'floyte', KIND.slice(4), 0.6), ...part(open, 0.19, 'fele', KIND.slice(4), 0.4), ...pads(open, 0.56, 'C G', 0.75), ...part(open, 0.56, 'bass', same([48, 43]), 0.65),
      ...part(turn, 0.08, 'plukk', same([60, 64, 67, 71, 74, 79]), 0.4),
      // og så ser den sola selv
      ...part(sees, 0.3, 'fele', [[84, 2.5], [83, 0.5], [79, 1]], 0.5), ...part(sees, 0.6, 'dase', same([72, 76]), 0.4), ...part(sees, sun - sees - 0.05, 'stryk', [[[48, 60, 64, 67], 1]], 0.8), ...part(sees, 1, 'bass', same([48]), 0.6),
      // takk, døra
      ...part(sun + 0.3, 0.46, 'floyte', [[72, 1], [76, 1], [74, 1], [67, 1.6]], 0.45), ...part(sun, (hush - sun) / 2, 'stryk', [[[53, 60, 65, 69], 1], [[43, 59, 62, 67], 0.94]], 0.6, { swell: [1, 0.4] }),
      // helt stille. Ingen puster
      ...part(kind + 0.02, 0.24, 'fagott', [[48, 1], [52, 1], [55, 1], [60, 2.6]], 0.7), ...part(kind + 0.02, 0.24, 'dase', [[72, 1], [76, 1], [79, 1], [84, 2.4]], 0.55),
      ...lounge(cry + 0.1, (home - 0.2 - cry) / 8, 0, 8, 0.9), ...part(cry + 0.1, (home - 0.2 - cry) / 8, 'fele', until(LOUNGE, 8), 0.4), // replikken til hotellet, så her er musikken dets
      // lyset ruller hjem: «Morgenstemning», for alle instrumentene
      ...['fele', 'floyte', 'dase'].flatMap((inst, i) => part(home, e, inst, MORGEN, [0.54, 0.38, 0.52][i], { swell: [0.8, 1.05] })), ...part(home + 2 * bar, e, 'fagott', move(MORGEN.slice(14), -24), 0.32), ...pads(home, bar, 'C C Am', 0.7, { swell: [0.8, 1] }), ...pads(home + 3 * bar, bar / 2, 'G7 C', 0.66), ...roots(home, bar, 'C C Am', 0.66), ...part(home + 3 * bar, bar / 2, 'bass', same([43, 48]), 0.6),
      ...part(home, e, 'plukk', [48, 48, 57, 55].flatMap((m) => same([m, m + 7, m + 12, m + 16 - (m === 57 ? 1 : 0), m + 12, m + 7])), 0.36), ...part(home + bar, e * 3, 'tromme', same([45, 45, 45, 45, 45, 45]), 0.3, { swell: [0.6, 1.2] }), ...part(home + bar, e * 3, 'bjelle', same(Array(5).fill(84)), 0.35),
      // det første bildet, og de samme fire tonene
      ...part(first + 0.1, 0.42, 'dase', STAR, 0.85), ...part(first + 0.1, 0.42, 'dase', same([60, 67, 64, 60, 67, 64]), 0.3), ...part(first + 0.1, 2.8, 'stryk', [[[48, 55, 64], 1]], 0.5),
      // døra er våken, og helt stille
      ...part(ray + 0.3, 0.36, 'fagott', move(KIND.slice(0, 3), -24), 0.42), ...part(ray + 0.3 + 0.36 * 3, 0.5, 'dase', same([81]), 0.45), ...part(awake + 0.1, out - awake - 0.2, 'stryk', [[[53, 60, 65], 1]], 0.42),
      // god morgen
      ...['fele', 'dase', 'floyte'].flatMap((inst, i) => part(last, 0.3, inst, [[77, 1], [81, 1], [79, 1], [83, 1], [84, [4, 2, 2][i]]], [0.55, 0.62, 0.36][i])), ...pads(last, 0.6, 'F G7', 0.8), ...roots(last, 0.6, 'F G7', 0.8), ...part(last + 1.2, 1, 'stryk', [[[48, 60, 64, 67], Math.min(1.9, p.end - last - 1.1)]], 0.75), ...part(last + 1.2, 1, 'bass', same([48]), 0.8), ...part(last + 1.2, 0.3, 'tromme', same([45]), 0.35),
      ...part(p.end - 0.98, 0.2, 'dase', until(MORGEN, 4), 0.55), // de fire tonene, én gang til
    ];
  },
};
// Heismusikken på sitt beste: så mange åttendedeler fra et sted i LOUNGE, med gående bass og akkorder på skrå
function lounge(at, e, from, steps, g) {
  let q = 0; const tune = []; for (const n of LOUNGE) { if (q >= from && q + n[1] <= from + steps) tune.push(n); q += n[1]; }
  const bars = Math.round(steps / 8), book = ['C', 'Am', 'Dm', 'G7'].slice(from === 8 ? 1 : 0), names = Array.from({ length: bars }, (_, i) => book[i % book.length]);
  return [...part(at, e, 'dase', tune, 0.72 * g), ...part(at, e, 'plukk', move(tune, -12), 0.5 * g), ...part(at, e * 2, 'bass', names.flatMap((c) => { const b = CH[c][0]; return same([b, b + 4 - (c[1] === 'm' ? 1 : 0), b + 7, b + 5]); }), 0.8 * g),
    ...part(at, e, 'plukk', names.flatMap((c) => [[0, 3], [CH[c].slice(1), 3], [0, 2]]), 0.34 * g), ...part(at, e, 'bjelle', names.flatMap(() => [[0, 2], [80, 2], [0, 2], [80, 2]]), 0.3 * g)];
}
// Ferdig sortert, og husket. more: kommer det flere brett etter filmen?
const books = {};
export const compose = (film, more = true) => SCORE[film.id](pins(film), more).filter((q) => q[3] > 0.05).sort((a, b) => a[0] - b[0]);
export function score(name, more = goesOn(name)) { return SCORE[name] ? books[name + more] ??= compose(FILMS[name], more) : null; }

// ---------- instrumentene ----------
// Ingen av dem begynner brått (12 ms eller mer), og de skarpe klangfargene går gjennom et filter som tar toppen.
const MUSIC = 0.325, ROOM = 0.16, CUES = 0.47, GUEST = 0.4;
const AHEAD = 0.25, LATE = 0.15, JUMP = 0.7;

// Alt i én visning av en film henger på én volumknapp. Den skrus av når filmen er over, og da er også det som er bestilt, stille.
function createReel({ ctx, out, noise }, withMusic = false) {
  const all = ctx.createGain(), music = ctx.createGain(), cues = ctx.createGain(), low = ctx.createBiquadFilter(), high = ctx.createBiquadFilter(), pipes = {};
  music.gain.value = MUSIC; cues.gain.value = CUES; all.connect(out); music.connect(all);
  low.type = 'lowshelf'; low.frequency.value = 190; low.gain.value = -5; high.type = 'highshelf'; high.frequency.value = 3800; high.gain.value = -6; // som opptakene i audio.js
  cues.connect(low); low.connect(high); high.connect(all);
  if (withMusic && ctx.createConvolver) { // litt rom rundt musikken
    const n = Math.floor(ctx.sampleRate * 1.1), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0), room = ctx.createConvolver(), wet = ctx.createGain(), dull = ctx.createBiquadFilter(); let seed = 11, soft = 0;
    for (let i = 0; i < n; i++) { seed = (seed * 16807) % 2147483647; soft += (seed / 1073741824 - 1 - soft) * 0.35; d[i] = soft * Math.min(1, i / 400) * Math.exp(-i / n * 5.5); }
    room.buffer = buf; wet.gain.value = ROOM; dull.type = 'highpass'; dull.frequency.value = 220; music.connect(dull); dull.connect(room); room.connect(wet); wet.connect(all);
  }
  const pipe = (name, cut) => { if (!pipes[name]) { const f = pipes[name] = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut; f.Q.value = 0.5; f.connect(music); } return pipes[name]; };

  const nil = () => { const e = ctx.createGain(); e.gain.value = 0; return e; }; // null til tonen begynner. Ellers kan den aller første prøven slippe gjennom for fullt, og det knepper
  function osc(to, at, f, stop, type, bend) { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, at); if (bend) o.frequency.exponentialRampToValueAtTime(bend, stop); o.connect(to); o.start(at); o.stop(stop + 0.03); }
  // slått an: rask, myk start, og så dør den ut
  function struck(to, at, f, d, g, { type = 'sine', attack = 0.012, bend = 0 } = {}) {
    const e = nil(); e.gain.setValueAtTime(0.0001, at); e.gain.linearRampToValueAtTime(g, at + attack); e.gain.exponentialRampToValueAtTime(0.0001, at + Math.max(attack + 0.04, d)); e.connect(to); osc(e, at, f, at + Math.max(attack + 0.04, d), type, bend);
  }
  // holdt: vokser fram, ligger, og slipper mykt
  function held(to, at, freqs, d, g, { type = 'sawtooth', attack = 0.05, release = 0.12 } = {}) {
    const e = nil(), up = Math.min(attack, d * 0.4), end = at + d; e.gain.setValueAtTime(0, at); e.gain.linearRampToValueAtTime(g, at + up); e.gain.setValueAtTime(g, Math.max(at + up, end - release * 0.4)); e.gain.linearRampToValueAtTime(0, end + release * 0.6); e.connect(to);
    for (const f of freqs) osc(e, at, f, end + release * 0.6, type);
  }
  function hiss(to, at, d, g, kind, f, attack = 0.01) {
    const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), e = nil(); s.buffer = noise; s.loop = d > 0.55; b.type = kind; b.frequency.value = f; b.Q.value = 0.8;
    e.gain.setValueAtTime(0.0001, at); e.gain.linearRampToValueAtTime(g, at + Math.min(attack, d * 0.3)); e.gain.exponentialRampToValueAtTime(0.0001, at + d); s.connect(b); b.connect(e); e.connect(to); s.start(at); s.stop(at + d);
  }
  const PLAY = {
    dase: (at, m, d, g) => { const f = freq(m), l = Math.min(1.6, d + 0.7); struck(music, at, f, l, 0.24 * g, { type: 'triangle' }); struck(music, at, f * 2, l * 0.6, 0.07 * g); struck(music, at, f * 4.02, l * 0.2, 0.02 * g); },
    plukk: (at, m, d, g) => { const f = freq(m); struck(pipe('plukk', 2200), at, f, 0.2, 0.3 * g, { type: 'triangle' }); struck(music, at, f * 2, 0.1, 0.07 * g); },
    bass: (at, m, d, g) => struck(music, at, freq(m), Math.max(0.3, Math.min(0.9, d * 1.2)), 0.32 * g, { type: 'triangle', attack: 0.016 }),
    koto: (at, m, d, g) => { const f = freq(m); struck(music, at, f, Math.min(1.3, d + 0.4), 0.26 * g, { type: 'triangle' }); struck(music, at, f * 2, 0.24, 0.05 * g); },
    fagott: (at, m, d, g) => { const f = freq(m); held(pipe('fagott', 620), at, [f], d * 0.8, 0.26 * g, { attack: 0.022, release: 0.07 }); held(music, at, [f * 2], d * 0.8, 0.035 * g, { type: 'triangle', attack: 0.022, release: 0.07 }); },
    fele: (at, m, d, g) => { const f = freq(m); held(pipe('fele', 1700), at, [f * 1.0022, f * 0.9978], d * 0.94, 0.085 * g, { attack: Math.min(0.07, 0.03 + d * 0.05), release: 0.1 }); },
    stryk: (at, m, d, g) => { const f = freq(m); held(pipe('stryk', 950), at, [f * 1.003, f * 0.997], d, 0.05 * g, { attack: 0.16, release: 0.3 }); },
    floyte: (at, m, d, g) => { const f = freq(m); held(music, at, [f], d * 0.92, 0.13 * g, { type: 'sine', attack: 0.045, release: 0.1 }); held(music, at, [f * 2], d * 0.92, 0.014 * g, { type: 'sine', attack: 0.06, release: 0.1 }); },
    orgel: (at, m, d, g) => { const f = freq(m); held(pipe('orgel', 700), at, [f, f * 2.004], d, 0.085 * g, { type: 'square', attack: 0.09, release: 0.25 }); },
    tromme: (at, m, d, g) => { struck(music, at, 150, 0.3, 0.4 * g, { bend: 78, attack: 0.018 }); struck(music, at, 300, 0.12, 0.09 * g, { bend: 200, attack: 0.015 }); },
    bjelle: (at, m, d, g) => hiss(music, at, 0.08, 0.05 * g, 'highpass', 6800),
  };

  // Verktøyene lyder.js lager effekter med: de samme som i audio.js, men med mykere start.
  const tone = (to, at, f, d, g, { type = 'sine', to: bend = 0, attack = 0 } = {}) => struck(to, at, f, d, g, { type, bend, attack: Math.max(attack, f < 200 ? 0.02 : 0.012) });
  const bell = (to, at, m, d, g) => { const f = freq(m); tone(to, at, f, d, g, { type: 'triangle' }); tone(to, at, f * 2, d * 0.7, g * 0.3); tone(to, at, f * 4.02, d * 0.25, g * 0.08); };
  return {
    cues,
    note: ([, inst, m, d, g], at) => PLAY[inst](at, m, d, g),
    cue(name, e, at, share) { let to = cues; if (share !== 1) { to = ctx.createGain(); to.gain.value = share; to.connect(cues); } filmSound(name, e, at, { tone, hiss, bell, freq, out: to }); },
    end(fade) { const now = ctx.currentTime; all.gain.cancelScheduledValues(now); all.gain.setValueAtTime(1, now); all.gain.linearRampToValueAtTime(0, now + fade); setTimeout(() => { try { all.disconnect(); } catch (e) { /* var alt borte */ } }, fade * 1000 + 150); },
  };
}
export const INSTRUMENTS = ['dase', 'plukk', 'bass', 'koto', 'fagott', 'fele', 'stryk', 'floyte', 'orgel', 'tromme', 'bjelle'];

// ---------- avspillingen ----------
// open: gir { ctx, out, noise, game } når det går an å spille, ellers null (ikke låst opp, lyden av, telefonen opptatt med noe annet).
export function createFilmSound(open) {
  let reel = null, on = '', done = 0, zero = 0, seen = 0, owner = null; // done: så langt ut i filmen er alt bestilt. zero: når på lydklokka filmen begynte
  function quiet(fade) { if (reel) reel.end(fade); reel = null; on = ''; }

  const me = {
    follow(name, t, { host = true } = {}) {
      try {
        const kit = open(), film = FILMS[name];
        if (!kit || !film) return quiet(0.03); // begynner på riktig sted når det går an igjen
        const { ctx } = kit, now = ctx.currentTime;
        // Ny film, spolt tilbake, eller et stort hopp framover (kom inn midt i, lastet på nytt): begynn her, uten å ta igjen det som var.
        if (name !== on || ctx !== owner || t < seen - 0.3 || t > done + JUMP) { quiet(0.03); reel = createReel(kit, host); on = name; owner = ctx; done = t - 0.02; zero = now - t; }
        seen = t;
        // Bildene kommer ujevnt og lydklokka går i små hopp. Takten skal ikke det: små avvik hentes inn sakte, store med en gang.
        const off = now - t - zero; zero += Math.abs(off) > 0.09 ? off : off * 0.03;
        const music = host && score(name), to = t + AHEAD;
        const time = (at) => Math.max(now + 0.005, zero + at), fresh = (at) => at > done && at <= to && at > t - LATE;
        if (music) for (const q of music) if (fresh(q[0])) reel.note(q, time(q[0]));
        for (const [at, id, e = {}] of film.sounds || []) {
          if (!fresh(at) || !(host || e.alle) || (id === 'note' && score(name))) continue;
          if (id === 'spill') kit.game(e.type, e, time(at), reel.cues); else reel.cue(id, e, time(at), host ? 1 : GUEST);
        }
        done = Math.max(done, to);
      } catch (e) { /* lyden skal aldri stoppe filmen */ }
    },
    stop() { try { quiet(on && seen > FILMS[on].seconds - 0.3 ? 0.35 : 0.03); } catch (e) { reel = null; on = ''; } },
    play(id, e = {}) { try { const kit = open(); if (kit) createReel(kit).cue(id, e, kit.ctx.currentTime + 0.01, 1); } catch (x) { /* ignorer */ } },
    get playing() { return on; },
  };
  return me;
}
