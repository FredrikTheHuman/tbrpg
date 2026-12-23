// Fellene med ansikt på brett 18: hver av dem gjelder bare én gruppe, og på din egen skjerm ser du alle unntatt dine egne.
//
// Brettet slår det på med groups: true. Da får hver spiller p.g (0-3), og s.groups er antallet. Ingen stokkes om midt i et brett.
//   kind  hole, foam   gulv som ikke er der for gruppa: den faller rett gjennom. foam: man blir så såpeglatt at man sklir gjennom alt
//                      til man våkner i senga igjen (p.soap). tile: som foam, men med et øye, og den tar alle (g: -1)
//         curtain      to puter bak et forheng. De klapper sammen close tikk etter at noen i gruppa har gått inn
//         chaser       støvsugeren på teppet, se VAC nederst
//   g     gruppa, eller -1 for alle. Da trekkes det hvilken av gruppene som ser den (o.by). nr: i stedet for g, delt ut etter hvor mange grupper det er
//   deal  (s, g) => 0 eller 1, og spots: [[x, y, høyde], [x, y, høyde]] i piksler (høyden kan utelates): hvor den havner. Trekkes av frøet når brettet begynner
//   last  true: hører til dansegulvet, og sovner når halvparten er over (o.m.z)
// Ligger det et vanlig gulv nøyaktig der fella er, er det gulvet som slipper gruppa gjennom. Da er det ingenting å se på det,
// og flere feller kan dele det. Ellers er fella selv gulvet.
// Raden: kind, g, by, met (én bit for hver plass den har tatt), st 0 rolig, 1 lukker seg, 2 i gang, 3 sover.
// Hva en skjerm viser, avgjøres bare i hidden(o, me) i hotel-art.js. Alle får det samme bildet, og lydene sier aldri hvem det var.
import { awake, bit, present, tell } from '../folk.js';
import { hit, xo } from './verktoy.js';

const FLOOR = { hole: 1, foam: 1, tile: 1 }, T = 40;
const mid = p => p.x + p.w / 2;

// Alle plassene i en gruppe, som én maske. En gruppe der ingen er våkne, har fellene sine slått av.
export function mask(s, g) {
  const ps = s.players.filter(p => !p.done && (g < 0 || p.g === g));
  return ps.some(p => awake(s, p)) ? ps.reduce((a, p) => a | bit(p), 0) : 0;
}

// Del ut grupper når brettet begynner. Den som kommer til, får en egen gruppe så lenge det er færre enn fire, og ellers den minste.
// Da kan feller bare gå fra noen som var her før, til den nye. Ingen får et hull under seg fordi noen kom.
const many = s => Math.min(4, Math.max(1, s.solo ? Math.min(2, s.n) : s.n));
export function dealGroups(s, p) {
  if (!s.groups) s.groups = many(s);
  for (const o of s.thin) if (o.pass === undefined) o.pass = 0;
  if (!p || p.g >= 0) return;
  const size = Array.from({ length: s.groups }, (_, g) => s.players.filter(q => q !== p && !q.done && q.g === g).length);
  if (Math.min(...size) > 0 && s.groups < 4 && !s.solo) { p.g = s.groups++; for (const o of s.objects) if (o.type === 'trap' && o.q.deal && o.q.g === p.g) o.off = false; return; }
  p.g = size.indexOf(Math.min(...size));
}
// Felle nummer nr når det er G grupper. Med én gruppe til flytter noen av dem seg til den nye, og ingen andre steder.
export const share = (nr, G) => { let g = nr % 4; while (g >= G) g = g >= 2 ? g - 2 : 0; return g; };

export const TRAP = {
  base: { kind: 'hole', g: -1, close: 24, last: false },
  start: () => ({ met: 0, in: 0, a: 0, t: 0, z: 0, done: 0, run: 0, dir: 1, d: 0, fresh: 1 }),
  build(s, o) {
    const m = o.m, q = o.q, G = s.groups || many(s);
    if (m.fresh) { m.fresh = 0; if (q.deal) { const [x, y, h] = q.spots[q.deal(s, q.g) ? 1 : 0]; o.x = x; o.y = y; if (h) m.h = h; } }
    if (m.h) o.h = m.h;
    o.g = q.nr === undefined ? q.g : share(q.nr, G);
    if (q.deal) o.off = q.g >= G;                          // gruppa finnes ikke (ennå)
    o.by = q.g < 0 ? witness(s, o, G) : -1;
    if (!FLOOR[q.kind]) return;
    o.lies = s.solids.findIndex(r => r.x === o.x && r.y === o.y && r.w === o.w && r.kind !== 'choco');
    o.wall = o.lies < 0; pass(s, o);
  },
  step(s, o, ps) {
    if (o.q.nr !== undefined) o.g = share(o.q.nr, s.groups);
    if (o.q.kind === 'curtain') return clap(s, o, ps);
    if (o.q.kind === 'chaser') return vacuum(s, o, ps);
    const own = pass(s, o), m = o.m; if (o.g < 0) o.by = witness(s, o, s.groups);
    if (o.q.kind === 'hole') { let now = 0; for (const p of ps) if (own & bit(p) && hit(p, o)) now |= bit(p); if (now & ~m.in) tell(s, 'felle', o); m.in = now; m.met |= now; m.t = now ? 1 : 0; }
    o.st = m.z ? 3 : m.t > 0 ? 2 : 0; if (m.t > 0) m.t--;
  },
  // Gikk føttene ned gjennom skummet, er man såpeglatt
  late(s, o, ps) {
    if (!FLOOR[o.q.kind] || o.q.kind === 'hole' || o.m.z) return;
    const own = mask(s, o.g);
    for (const p of ps) if (own & bit(p) && !p.soap && !p.sup && p.vy > 0 && xo(p, o) > 0) { const y = p.y + p.h; if (y > o.y && y - p.vy / 60 - 1 <= o.y) { p.soap = o.id; o.m.met |= bit(p); o.m.t = 24; tell(s, 'felle', o); } }
  },
  died(s, o, p, cause) { if (o.q.kind === 'chaser' && cause === 'h_stovsuger' && o.g === p.g) { o.m.met |= bit(p); o.m.done |= bit(p); } },
  clear(s, o, seat) { for (const k of ['met', 'in', 'done', 'run']) o.m[k] &= ~(1 << seat); },
  row: o => ({ kind: o.q.kind, g: o.g, by: o.by, met: o.m.met, go: o.go || 0 }),
};
// Hvem ser den fella alle går i? Sovner alle i den gruppa, er det noen andre som ser den.
function witness(s, o, G) {
  const a = Math.floor(s.rnd('ser' + o.id) * G); for (let i = 0; i < G; i++) if (mask(s, (a + i) % G)) return (a + i) % G;
  return a;
}
const soapy = s => s.players.reduce((a, p) => a | (p.soap ? bit(p) : 0), 0);
// Den som er såpeglatt, sklir gjennom alle hyllene, også dem uten felle. Kalles fra brettets early. Og så er det over når man våkner.
export function slip(s) {
  for (const p of s.players) if (p.soap && (p.sup || p.done || p.away > 0)) p.soap = '';
  const m = soapy(s); for (const o of s.thin) if (o.sett !== s.tick) { o.sett = s.tick; o.pass = m; }
}
// Slipp gruppa gjennom gulvet, og alle som alt er såpeglatte
function pass(s, o) {
  const own = o.m.z ? 0 : mask(s, o.g), at = o.lies < 0 ? o : s.solids[o.lies];
  if (at.sett !== s.tick) { at.sett = s.tick; at.pass = o.q.kind === 'hole' ? 0 : soapy(s); }
  at.pass |= own;
  return own;
}

// Forhenget. Den som er i gruppa, får to rene puter rundt seg litt etter at den kom inn.
function clap(s, o, ps) {
  const m = o.m, own = mask(s, o.g), z = { x: o.x + 6, y: o.y, w: o.w - 12, h: o.h }, here = ps.filter(p => own & bit(p) && awake(s, p) && mid(p) > z.x && mid(p) < z.x + z.w && p.y + p.h > o.y && p.y < o.y + o.h);
  if (m.a === 0 && here.length) { m.a = 1; m.t = 0; o.st = 1; }
  if (m.a === 1 && ++m.t >= o.q.close) { m.a = 2; m.t = 0; o.st = 2; tell(s, 'press', o); }
  if (m.a === 2) { s.deadly.push({ ...z, cause: 'h_press', hurts: own, o }); if (here.length) m.met |= here.reduce((a, p) => a | bit(p), 0); if (++m.t >= 10) { m.a = 3; m.t = 0; o.st = 1; } }
  if (m.a === 3 && ++m.t >= 30) { m.a = 0; o.st = 0; }
}

// VAC: støvsugeren. from og to: teppet, i piksler. Den våkner bak den bakerste av sine, holder avstand mens den puster (puff), kommer
// så i speed, snur i enden, tar en tur til, og sovner. Hver person får den etter seg én gang: har den tatt deg, eller har du klart
// deg en hel runde, er den fornøyd med deg.
function vacuum(s, o, ps) {
  const m = o.m, q = o.q, own = mask(s, o.g), on = ps.filter(p => own & bit(p) && awake(s, p) && mid(p) > q.from && mid(p) < q.to), v = q.speed / 60;
  const all = on.reduce((a, p) => a | bit(p), 0), go = d => { m.d = m.d + d; o.x = Math.round(m.d); };
  if (m.a === 0) { o.st = 0; if (on.some(p => !(m.done & bit(p)) && mid(p) > q.from + q.wake)) { m.a = 1; m.t = 0; m.dir = 1; m.run = 0; m.d = Math.max(q.from, Math.min(...on.map(p => p.x)) - q.behind); go(0); } }          // lyden kommer av seg selv, like høyt overalt (createHotelEars)
  if (m.a === 1) {
    o.st = 1; const back = on.length ? Math.min(...on.map(p => p.x)) - q.behind : m.d; if (back > m.d) go(Math.min(v, back - m.d));
    if (++m.t >= q.puff) { m.a = 2; m.t = 0; }
  } else if (m.a === 2) {
    o.st = 2; m.run |= all; go(m.dir * v);
    s.deadly.push({ x: o.x + 4, y: o.y + 4, w: o.w - 8, h: o.h - 4, cause: 'h_stovsuger', hurts: own, o });
    if (m.dir > 0 ? m.d >= q.to - o.w : m.d <= q.from) { go((m.dir > 0 ? q.to - o.w : q.from) - m.d); m.t = 0; m.a = m.dir > 0 ? 3 : 4; if (m.a === 4) m.done |= m.run; }
  } else if (m.a === 3) { o.st = 1; if (++m.t >= 40) { m.a = 2; m.dir = -1; } } else if (m.a === 4) { o.st = 3; if (++m.t >= 150) m.a = 0; }
  o.go = m.dir;
}

// Dansegulvet: legg det lengst til venstre i dvale
export function lull(s) {
  const left = s.objects.filter(o => o.type === 'trap' && o.q.last && !o.off && !o.m.z); if (!left.length) return;
  const x = Math.min(...left.map(o => o.x)); for (const o of left) if (o.x === x) { o.m.z = 1; o.st = 3; }
}
