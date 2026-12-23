// Brett 23, «Nordlys»: hoppet ditt blir hengende på himmelen, og bærer alle andre enn deg til du hopper igjen. Båndene og stjernene er js/sky/band.js.
// Fra bunnen og opp. Tallene er gulvet, i ruter.
//   F 57  1 Gapet: en hopper ut i det, faller og blir stående. De andre går over på hoppet. Den siste får hjelp fra den andre siden
//   F 57  2 Bukkehopp: fire skyer opp langs fjellet, på hverandres hopp. Er én oppe, ruller stigen ned til resten
//   A 41  3 Stjernebildene: tre bilder som sover. Alle stjernene i et bilde må ha et bånd i seg samtidig, og da må noen STÅ STILLE
//   D 39  4 De store buene: en trampoline lager en regnbue med begge føttene på bakken. Alle går opp den ene siden, og hopper videre fra toppen.
//           Buen etter der er litt for lav, men det driver en liten sky forbi
//   K 23  5 Himmelen: to skyer til, og så den største stjerna. Den som er øverst, hopper gjennom den, og alle hoppene fra hele brettet kommer tilbake
// Hukommelsen til brettet ligger i den store stjerna (zz.m): bilde nummer, når det begynte, og hvor langt slutten er kommet.
import { T, by, ground, brick, hvile, stige, band, stjerne, ting, pad, mover, door } from './kit.js';
import { setOff, up, openDoor, tell, alone, lone, crew23 } from '../sky.js';
import { present } from '../folk.js';
import { root } from '../hotel/verktoy.js';

const W = 100, H = 61, F = 57, A = 41, B = 40, D = 39, Q = 31, K = 23, TOP = K - 12;
const obj = (s, id) => s.objects.find(o => o.id === id), feet = p => (p.y + p.h) / T;

// Stjernene i hvert bilde, i den rekkefølgen de tennes: [x fra midten, høyden over gulvet]. To ruter opp nås fra bakken, fire fra en venns bånd, seks fra to
const SKIES = [
  { x: 29, y: A, z: [[-2.2, 1.9], [2.2, 1.9], [-6, 1.9], [6, 1.9]] },
  { x: 50.5, y: B, z: [[0, 1.9], [1.2, 3.9], [-4.4, 1.9], [5.4, 1.9], [-5.6, 3.9]] },
  { x: 69.5, y: D, z: [[0, 1.9], [0, 4], [-3.8, 1.9], [0, 6], [3.8, 1.9], [4.6, 3.9]] },
];
const PER = [[1, 2, 2, 3, 3, 4], [2, 2, 3, 3, 4, 5], [2, 2, 3, 4, 5, 6]], count = (i, n) => PER[i][n < 4 ? n - 1 : n === 4 ? 3 : n < 7 ? 4 : 5];
// Den som er alene, holder to bånd, og får tre små bilder etter hverandre på hvert sted. Det er de samme stjernene som flytter seg:
//   rett opp, to langt fra hverandre, den ene over den andre, på skrå, to høye på ett hopp, og til slutt så høyt at det nederste båndet må gå
const LONE = [
  [[[0, 1.9]], [[-2.4, 1.9], [2.4, 1.9]], [[0, 1.9], [0, 4]]],
  [[[-1.6, 1.9], [1.5, 4.1]], [[-0.9, 4], [1.2, 4]], [[1.6, 1.9], [-1.5, 4.1]], [[1, 4], [-1, 6.1]]],
  [[[-0.6, 4], [0.6, 6.1]], [[-1.6, 1.9], [0, 4.2], [1.6, 4]], [[-1.9, 1.9], [0.2, 1.9], [1.6, 4.2]], [[1.2, 4], [-1.2, 6.2]]],
];
const EASE = [2400, 3300, 900], SHOW = 252, RISE = 70, ALONE = 600;
const star = (i, j) => 'z' + i + j;

// Så mange stjerner trengs i bilde i nå: aldri flere enn dem som er med, og færre når det går lenge
function want(s, m) {
  const n = Math.max(1, crew23(s).length), all = n === 1 && !s.solo ? (LONE[m.i][m.r] || [0]).length : Math.min(count(m.i, n), n), t = s.clock - m.at;
  return Math.max(Math.ceil(all / 2), all - (t < EASE[0] ? 0 : t < EASE[1] ? 1 : 2 + Math.floor((t - EASE[1]) / EASE[2])));
}
function pictures(s, m) {
  const z = SKIES[m.i], row = z.z.map((_, j) => obj(s, star(m.i, j)));
  if (m.at < 0) {
    m.at = s.clock; const n = want(s, m), own = lone(s) ? LONE[m.i][m.r] || [] : [];
    row.forEach((o, j) => { const q = own[j] || z.z[j]; Object.assign(o, { x: Math.round((z.x + q[0]) * T) - 14, y: Math.round((z.y - q[1]) * T) - 14, st: 0 }); o.m.on = 0; setOff(s, o, j >= n, 0); }); return;
  }
  if (row.some(o => !o.off && o.st === 3)) {                                                                   // ferdig: et øyeblikk til å se på det, og så kommer veien videre
    const more = lone(s) && m.r + 1 < LONE[m.i].length; if (++m.t === 32 && more) for (const o of s.objects) if (o.type === 'band' && o.st === 2) { o.st = 3; o.m.t = 12; }      // hoppene slukner, så neste lille bilde begynner fra bunnen
    if (m.t < 45) return;
    m.at = -1; m.t = 0; if (more) { m.r++; return; }
    m.i++; m.r = 0;
    if (m.i < 3) { for (const id of ['k' + m.i, 'r' + (m.i + 5)]) setOff(s, obj(s, id), false, 0); tell(s, 'stige', obj(s, 'k' + m.i)); }
    else setOff(s, obj(s, 'pad0'), false, 0);
    return;
  }
  // Trengs det færre, slukner en som sover, den siste først. Kommer det flere, blir bildet som det er
  const on = row.filter(o => !o.off), idle = on.filter(o => o.st === 0).pop(); if (on.length > want(s, m) && idle) setOff(s, idle, true);
}
// Høyst tretti av hoppene, spredt over hele brettet, som tre tegn hver i base 36: x i tre ruter om gangen, y i to, og plassen.
// Er det fullt, går annenhver ut, og etter det blir bare annenhvert nye hopp med (every)
function keep(s, m) {
  for (const e of s.events) if (e.type === 'band') {
    const p = s.players.find(q => q.id === e.who); if (!p || m.n++ % m.every) continue;
    m.hopp += [e.x / T / 3, e.y / T / 2, p.seat].map(v => Math.max(0, Math.round(v)).toString(36)).join('');
    if (m.hopp.length > 90) { m.hopp = m.hopp.match(/.../g).filter((_, i) => i % 2).join(''); m.every *= 2; }
  }
}
function finale(s, m, o) {
  if (!m.end) {
    if (o.st < 3) return;
    m.end = 1; const p = up(s).sort((a, b) => a.y - b.y)[0]; m.who = p ? p.seat : 0; return;
  }
  if (m.end > SHOW + RISE) return;
  if (++m.end === 12) s.events.push({ type: 'himmel', x: o.x + o.w / 2, y: o.y + o.h / 2, hopp: m.hopp });      // et lite øyeblikk etter at stjerna våknet
  // Stjerna løfter seg litt og blir der alle ser den mens hoppene kommer tilbake. Så stiger den, og drar med seg skya si
  const slow = q => q * q * (3 - 2 * q); o.y = Math.round(m.y0 - 1.6 * T * slow(Math.min(1, m.end / 150)) - 2.6 * T * slow(Math.max(0, m.end - SHOW) / RISE));
  if (m.end !== SHOW + 1) return;
  setOff(s, obj(s, 'r12'), false, 0); s.door.hidden = false;
  const t = obj(s, 't12'); t.st = 1; Object.assign(t.m, { t: 0, who: m.who, k: s.tick }); tell(s, 'stige', t); openDoor(s);
}

export default {
  id: 'nordlys', name: 'Nordlys', world: 5, hint: 'Hoppet ditt er en bro for de andre.', tall: 560,
  demos: [
    { from: 0, to: 4, keys: [[0, 6, F, 'walk'], [60, 11.6, F, 'jump'], [84, 14, F - 2.3, 'fall'], [110, 16, F + 2, 'fall'], [140, 10, F, 'stand'], [300, 10, F, 'stand']] },
    { from: 99, to: 99, der: [0, F - 4, 13, F + 0.5], keys: [[0, 6, F, 'walk'], [60, 11.6, F, 'jump'], [84, 14, F - 2.3, 'fall'], [110, 16, F + 2, 'fall'], [140, 10, F, 'stand'], [300, 10, F, 'stand']] }, // står ennå før det første gapet, selv om de andre er over
    { from: 5, to: 24, keys: [[0, 30, F, 'stand'], [50, 30, F, 'jump'], [72, 30, F - 2.3, 'fall'], [95, 30, F, 'stand'], [300, 30, F, 'stand']] },
    { from: 25, to: 29, keys: [[0, 23, A, 'walk'], [50, 26.8, A, 'jump'], [72, 26.8, A - 2.3, 'fall'], [95, 26.8, A, 'stand'], [300, 26.8, A, 'stand']] },
    { from: 30, to: 34, keys: [[0, 46, B, 'walk'], [50, 50.5, B, 'jump'], [72, 50.5, B - 2.3, 'fall'], [95, 50.5, B, 'stand'], [300, 50.5, B, 'stand']] },
    { from: 30, to: 34, der: [19, A - 4, 38.6, A + 0.5], keys: [[0, 30, A, 'walk'], [115, 37.8, A, 'walk'], [135, 39.4, A - 0.4, 'walk'], [165, 41.8, A - 0.4, 'jump'], [190, 43.6, B, 'walk'], [250, 47, B, 'stand'], [330, 47, B, 'stand']] },   // de som står igjen på skya: gå bortover
    { from: 35, to: 39, der: [42, B - 4, 58.6, B + 0.5], keys: [[0, 50, B, 'walk'], [120, 58, B, 'walk'], [140, 59.6, D + 0.2, 'walk'], [170, 62, D + 0.2, 'walk'], [250, 67, D, 'stand'], [330, 67, D, 'stand']] },
    { from: 35, to: 39, keys: [[0, 65, D, 'walk'], [50, 69.5, D, 'jump'], [72, 69.5, D - 2.3, 'fall'], [95, 69.5, D, 'stand'], [300, 69.5, D, 'stand']] },
    { from: 40, to: 42, keys: [[0, 76, D, 'walk'], [55, 81.3, D, 'jump'], [91, 85.2, D - 6.7, 'fall'], [127, 89, D, 'stand'], [320, 89, D, 'stand']] },
    { from: 43, to: 45, keys: [[0, 86, Q, 'walk'], [55, 91.3, Q, 'jump'], [91, 87.4, Q - 6.7, 'fall'], [127, 83.6, Q, 'stand'], [320, 83.6, Q, 'stand']] },
    { from: 46, to: 51, keys: [[0, 69, K, 'stand'], [50, 69, K, 'jump'], [72, 69, K - 2.3, 'fall'], [95, 69, K, 'stand'], [300, 69, K, 'stand']] },
    { from: 52, to: 59, keys: [[0, 65, K - 8, 'walk'], [50, 69, K - 8, 'jump'], [72, 69, K - 10.3, 'fall'], [95, 69, K - 8, 'stand'], [300, 69, K - 8, 'stand']] },
  ],
  width: W * T, height: H * T,

  progress(s) {
    const i = +s.bed.slice(1), m = obj(s, 'zz').m, n = s.players.filter(p => p.done).length, lit = Math.min(3, s.objects.filter(o => o.type === 'stjerne' && !o.off && o.q.bilde === m.i && o.st >= 2).length);
    if (m.end) return Math.min(59, 55 + (s.door.open ? 1 : 0) + n);
    if (i < 5) return i * 5 + (i ? 0 : Math.min(4, up(s).filter(p => p.sup && p.x > 18 * T).length));
    if (m.i < 3) return 25 + m.i * 5 + Math.min(4, (m.r || 0) + lit);
    return i < 8 ? 40 : 43 + (i - 8) * 3;
  },
  top: s => ({ eget: alone(s) ? 1 : 0 }),                                                    // eget bånd bærer: tegneren viser det helt, ikke prikkete
  late(s, ps) {
    const z = obj(s, 'zz'), m = z.m, i = +s.bed.slice(1);
    if (m.i === undefined) Object.assign(m, { i: 0, r: 0, at: -1, t: 0, end: 0, who: 0, y0: z.y, hopp: '', n: 0, every: 1, slow: 0, v: 0 });
    // Kommer de ikke videre (den ene vil ikke hjelpe, eller får det ikke til), bærer eget bånd dem også, og det kommer skyer imellom. Først etter 40 sekunder, så fortere og fortere
    const slow = s.clock - s.best.at > Math.max(600, 2400 - 600 * m.slow); if (slow && !s.help) m.slow++; s.help = slow || (s.help && s.clock - s.best.at > 0 && m.v === s.best.v); m.v = s.best.v;
    // Skyene imellom kommer bare som hjelp, og ingen av dem blir borte mens noen står på den
    for (const k of [1, 2, 3, 4]) { const o = obj(s, 'x' + k), on = s.help && i === k; if (on || o.off || !s.players.some(p => present(p) && root(p) === o)) setOff(s, o, !on, 0); }
    const over = obj(s, 'r1').m.at; if (over >= 0 && s.clock - over > ALONE || s.help) setOff(s, obj(s, 'k0'), false, 0);
    // Er alle kommet to steder videre, er bildet ute av syne. Da slukner det, så det ikke tar plass i pakka over nettet
    for (let k = 0; k < 3; k++) if (i >= 7 + k && s.objects.some(o => o.type === 'stjerne' && o.q.bilde === k && !o.off)) for (const o of s.objects) if (o.type === 'stjerne' && o.q.bilde === k) { o.st = 0; o.m.on = 0; setOff(s, o, true); }
    keep(s, m); if (i >= 5 && m.i < 3 && obj(s, 'r' + (5 + m.i)).st) pictures(s, m); finale(s, m, z);
    // Den som faller langt fra stjernebildene eller høyere opp, får et poff og er tilbake der den sto, i stedet for å begynne nederst
    for (const p of ps) if (!p.sup && !p.ride && p.rest >= 5 && feet(p) > obj(s, 'r' + p.rest).y / T + 5.5 && p.y - p.sy > 5 * T) s.mod.die(s, p);
  },

  build: n => ({
    solids: [ground(0, F, 12, H), ground(12 + by(n, 5.5, 6.5), F, 42.4 - by(n, 5.5, 6.5) - 12, H), brick(42.4, B, 16, H - B), ground(63, D, 34, D + 5)],
    objects: [
      ...band(),                                                                             // først: korte numre i pakka over nettet
      hvile('r0', 1, F, 10, { as: 'grunn' }), hvile('r1', 21, F, 12, { as: 'grunn', hent: 1200 }),
      // 2: opp langs fjellet
      hvile('r2', 26, F - 4, 12), hvile('r3', 26, F - 8, 12), hvile('r4', 26, A + 4, 12), hvile('r5', 20, A, 18),
      // 3: stjernebildene
      hvile('r6', 42.4, B, 16, { as: 'grunn', off: true }), hvile('r7', 63, D, 14, { as: 'grunn', off: true }),
      // 4: buene, og 5: himmelen
      hvile('r8', 77.6, Q, 14.8), hvile('r9', 58, K, 19.4), hvile('r10', 63, K - 4, 12), hvile('r11', 63, K - 8, 12), hvile('r12', 63, TOP, 12, { off: true }),
      // De som begynner på en sky, er smale: da er det nederste trinnet ett lite hopp fra kanten
      stige('t2', 'r2', 22, F, F - 4), stige('t3', 'r3', 38.4, F - 4, F - 8, { w: 2.2 }), stige('t4', 'r4', 23.4, F - 8, A + 4, { w: 2.2 }), stige('t5', 'r5', 38.4, A + 4, A, { w: 2.2 }),
      stige('t8', 'r8', 92.8, D, Q), stige('t9', 'r9', 77.8, Q, K), stige('t10', 'r10', 59, K, K - 4), stige('t11', 'r11', 75.4, K - 4, K - 8, { w: 2.2 }), stige('t12', 'r12', 60.4, K - 8, TOP, { w: 2.2 }),
      ...[[F - 2], [F - 6], [F - 10], [A + 2]].map(([y], i) => ting('x' + (i + 1), 'benk', 28, y, 3, 0.6, { solid: 'deck', off: true })),
      { ...ting('k0', 'benk', 0, F + 0.4, 2.6, 0.6, { solid: 'deck', off: true }), x: Math.round((12 + by(n, 5.5, 6.5) / 2 - 1.3) * T) },      // i gapet, ti sekunder etter at den første kom over
      ting('k1', 'benk', 38.5, B + 0.6, 3.4, 0.6, { solid: 'deck', off: true }), ting('k2', 'benk', 59.1, D + 0.6, 3.4, 0.6, { solid: 'deck', off: true }),
      ...SKIES.flatMap((q, i) => q.z.map(([x, up], j) => stjerne(star(i, j), i, q.x + x, q.y - up, { off: true }))),
      stjerne('zz', 9, 69, K - 8 - 2.7, { skin: 'stor' }),
      pad('pad0', 80.5, D, { vy: 900, vx: 260, off: true }), pad('pad1', 90.5, Q, { vy: 900, vx: -260 }),
      mover('driv', 78.2, Q - 7.7, 4, 85.8, Q - 7.7, { speed: 70, pause: 50 }),
    ],
    door: door(70.5, TOP, { hidden: true }), checkpoints: [],
  }),
};
