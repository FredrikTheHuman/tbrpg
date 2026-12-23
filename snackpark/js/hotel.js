// Verden 4, «Hotell Bare Hyggelig»: å dø er bare en overnatting til. Reglene som gjelder på alle de fem brettene.
//
// sim.js spør bare denne fila, og bare på de stedene som står i HOTEL nederst. Tingene på brettene ligger hver for seg:
//   BED    senga                        js/hotel/seng.js     brett 17 (og de faste sengene på alle brett)
//   ROOM   rom som forbedrer seg        js/hotel/rom.js      brett 16
//   TRAP   feller med ansikt            js/hotel/felle.js    brett 18
//   DUCK   badeanda og plaskebassenget  js/hotel/and.js      brett 19
//   CHASE  jakta                        js/hotel/jakt.js     brett 19 og 20
//   ECHO   reprisene og klokkene        js/hotel/ekko.js     brett 20
//   PROPS  vanlige ting, og ristene     js/hotel/ting.js     alle brett
// En type er et objekt med de av disse den trenger:
//   base            standardverdier. o.q = base + tallene fra brettet, og endres aldri (et rom kan bytte dem ut, se rom.js)
//   start(o, s)     lager o.m, det den husker. Flat: bare tall, tekst og Int16Array. Følger med når noen går eller kommer
//   build(s, o)     regner ut noe hver gang brettet bygges
//   step(s, o, ps)  før folk flytter seg. ps: alle kroppene på brettet, også de som sover. up(s, ps): bare de våkne
//   late(s, o, ps)  etter at folk har flyttet seg
//   deck(o, s)      sann når man kan lande på den ovenfra akkurat nå. En vegg er det bare å sette o.wall for
//   died(s, o, p, cause, at)   noen døde. at: der det skjedde
//   clear(s, o, seat)          plassen har skiftet person: glem alt om den
//   settle(s, o, ps, pressed)  krav, regnet ut på nytt (kan skje mellom to tikk)
//   row(o, s)       feltene utenom id, type, x, y, w, h, st og off. Alltid de samme feltene, aldri undefined
//
// o.st: 0 rolig, 1 snart, 2 i gang, 3 ferdig. o.off: finnes, men er ikke fast, farlig, tegnet eller mulig å trykke på.
import { LEVELS } from './levels.js';
import { danger, bounce } from './hazards.js';
import * as folk from './folk.js';
import { present, awake, quiet, bit, tell, count, soften, passKey, tuck, finish, FOLK } from './folk.js';
import { BED, CHOCK } from './hotel/seng.js';
import { ROOM } from './hotel/rom.js';
import { TRAP, dealGroups } from './hotel/felle.js';
import { DUCK, POOL } from './hotel/and.js';
import { CHASE } from './hotel/jakt.js';
import { ECHO, BELL, record, press } from './hotel/ekko.js';
import { FRONTDOOR, HUG } from './hotel/utsjekk.js';
import { THING, GRATE } from './hotel/ting.js';
import { tools, setOff } from './hotel/verktoy.js';

// ---------- brett 17: senga ----------
const BEDS = { bed: BED, kile: CHOCK };
// ---------- brett 16: rommene ----------
const ROOMS = { room: ROOM };
// ---------- brett 18: fellene ----------
const TRAPS = { trap: TRAP };
// ---------- brett 19: anda ----------
const DUCKS = { duck: DUCK, pool: POOL };
// ---------- brett 19 og 20: jakta ----------
const CHASES = { jakt: CHASE };
// ---------- brett 20: reprisene ----------
const ECHOES = { echo: ECHO, bjelle: BELL, hoveddor: FRONTDOOR, klem: HUG };
// ---------- alle brett ----------
const PROPS = { ting: THING, rist: GRATE };

export const TYPES = { ...BEDS, ...ROOMS, ...TRAPS, ...DUCKS, ...CHASES, ...ECHOES, ...PROPS };

const AWAY = 30, POP = 9, SAFE = 45, CARRY = 36, SINK = 18;
export const CAUSES4 = ['h_lysekrone', 'h_strykejern', 'h_vifte', 'h_teppe', 'h_press', 'h_bad', 'h_stovsuger', 'h_spyling', 'h_gulv', 'h_klem'];
const SKINS = { lysekrone: 'h_lysekrone', strykejern: 'h_strykejern', press: 'h_press', vifte: 'h_vifte', stovsuger: 'h_stovsuger', strikkepinner: 'h_teppe' };

const level = s => LEVELS[s.level];
const bodies = s => s.players.filter(present);
export const up = (s, ps = bodies(s)) => ps.filter(p => awake(s, p));
export const activeBed = s => s.objects.find(o => o.id === s.bed);
// Brettet kan ha en annen seng til en som nettopp døde (bedOf, brett 16)
const bedFor = (s, p) => (p.home && s.objects.find(o => o.id === p.home)) || activeBed(s);

// ---------- folk til og fra senga ----------

// Fire i bredden, og så i haug. Den i midten først.
const COLS = [1, 2, 0, 3];
function slot(s, p, rows) {
  const b = bedFor(s, p); if (!b) return { x: s.cps[0].x, y: s.cps[0].y };
  for (let r = 0; r < rows; r++) for (const c of COLS) {
    const q = { x: b.x + 2 + c * 40, y: b.y - 40 * (r + 1), w: p.w, h: p.h };
    if (!tools.blockedAt(s, q, p) && !s.choco.some(z => q.x + 18 > z.x && q.x + 18 < z.x + z.w && q.y + q.h > z.y + SINK)) return { x: q.x, y: q.y };
  }
  return null;
}
function put(s, p, at) {
  Object.assign(p, { x: at.x, y: at.y, vx: 0, vy: 0, rx: 0, ry: 0, drift: 0, sup: null, buf: 0, coyote: 0, air: 0, ground: false, toss: false, still: 0, float: 0, floorT: -999, safe: SAFE });
  p.j = (p.j + 1) % 1000;
}
// Legg p i senga nå. Er det helt fullt, ligger den oppi de andre til den går videre.
function home(s, p) {
  p.home = ''; const at = HOTEL.wake(s, p), b = activeBed(s);
  put(s, p, at || { x: b.x + 2 + COLS[(p.seat + 4) % 4] * 40, y: b.y - 40 }); p.woke = s.clock;
  if (!at) p.soft = true;
}
// Ta p ut av brettet en stund. then: bed (våkner i senga), tuck (legges i senga og sover videre), door (inn døra), eller et sted { x, y }
export function send(s, p, then, ticks) {
  if (p.hasKey) tools.dropKey(s, p);
  p.away = ticks; p.then = then; p.waited = 0; p.sup = null; p.carry = ''; p.vx = p.vy = p.drift = 0; p.ground = false;
  const b = then === 'door' ? s.door : bedFor(s, p);
  if (then && then.x !== undefined) { p.x = then.x; p.y = then.y; } else if (b) { p.x = Math.round(b.x + b.w / 2 - p.w / 2); p.y = b.y + b.h - p.h - (then === 'door' ? 0 : b.h); }
  p.j = (p.j + 1) % 1000;
}
function back(s, p, frozen) {
  if (p.away > 1) { p.away--; return; }
  if (p.then === 'door') { p.away = 0; p.then = ''; p.done = true; p.vx = p.vy = 0; p.ground = true; tell(s, 'door', p); return; }
  if (frozen) return;
  if (p.then && p.then.x !== undefined) { const at = p.then; p.away = 0; p.then = ''; put(s, p, at); return; }
  if (s.clock - s.popT < POP) return;                     // én om gangen, som popkorn
  const at = HOTEL.wake(s, p);
  if (!at && p.waited < 120) return;
  p.away = 0; p.waited = 0; s.popT = s.clock;
  if (at) put(s, p, at); else home(s, p);
  p.home = '';
  p.woke = s.clock; if (p.then !== 'tuck') tell(s, 'vakne', p, { who: p.id });
  p.then = '';
}

// Dødsfallet: et pling, og så våkner man i senga. Det er ikke farlig, det er bare en overnatting til.
export function die(s, p, cause) {
  const at = { x: p.x, y: p.y }, c = CAUSES4.includes(cause) ? cause : SKINS[cause] || 'h_teppe';
  s.events.push({ type: 'stay', x: Math.round(p.x + p.w / 2), y: Math.round(p.y + p.h), cause: c, who: p.id });
  p.deaths++; s.deathsTotal++; s.deathsLevel++;
  if (p.hasKey) tools.dropKey(s, p);
  for (const o of s.objects) if (TYPES[o.type]?.died) TYPES[o.type].died(s, o, p, c, at);
  if (level(s).onDeath) level(s).onDeath(s, p, c, at);
  p.home = level(s).bedOf ? level(s).bedOf(s, p, at) : '';
  send(s, p, 'bed', AWAY);
}

// Krona som venter: over hodet på den som har stått stillest lengst, fylles en urskive. u 0-100 i trinn på fem, who: hvem
function waiting(s, o, ps) {
  const z = o.f.near; let b = null;
  if (!o.off && o.m.a === 0) for (const p of ps) if (awake(s, p) && p.still > 20 && p.x + p.w / 2 > z.x && p.x + p.w / 2 < z.x + z.w && p.y + p.h / 2 > z.y && p.y + p.h / 2 < z.y + z.h && (!b || p.still > b.still)) b = p;
  o.clock.u = b ? Math.min(100, Math.floor(b.still / o.f.still * 20) * 5) : 0; o.clock.who = b ? b.id : '';
}

// Kast p. Aldri sett p.vx: uten en tast nede bremser motoren den bort i lufta. Farten varer til man lander.
export function toss(s, p, vx, vy) { p.drift = vx; p.vx = 0; p.vy = vy; p.ry = 0; p.toss = true; p.run = 60; p.sup = null; p.ground = false; p.coyote = p.buf = 0; p.air = 9; }

// ---------- det sim.js spør om ----------

export const HOTEL = {
  useSim(t) { Object.assign(tools, t); },
  awake,
  owns: o => !!TYPES[o.type],

  // Et nytt brett, før noe er bygd
  begin(s) { s.clock = 0; s.popT = -99; s.demo = { i: -1, at: 0 }; s.best = { v: 0, at: 0 }; s.bed = ''; s.groups = 0; s.rec = {}; s.keyRest = ''; },

  // Brettet er bygd, for første gang eller fordi noen gikk eller kom. old: tingene fra forrige gang
  setup(s, d, old) {
    const beds = s.objects.filter(o => o.type === 'bed');
    for (const o of s.objects) {
      const w = old.get(o.id), was = w && w.type === o.type ? w : null, T = TYPES[o.type];
      o.off = was ? was.off : !!o.def.off; o.fresh = was ? was.fresh : 0;
      if (was) { if (was.ez !== undefined) o.ez = was.ez; if (was.eh !== undefined) o.eh = was.eh; }
      if (o.f) { if (!o.f.cause) o.f = { ...o.f, cause: SKINS[o.f.skin] || 'h_teppe' }; if (was) o.f = { ...o.f, ...was.now }; o.now = was ? was.now : undefined; }
      if (o.type === 'crusher' && o.f.still) o.clock = { u: 0, who: '' };
      if (!T) continue;
      o.q = { ...T.base, ...o.def }; o.st = was ? was.st : 0; o.m = was ? was.m : T.start ? T.start(o, s) : {};
      if (was) { o.wall = was.wall; o.go = was.go; o.w = was.w; o.h = was.h; }
      if (T.build) T.build(s, o);
    }
    if (!s.objects.some(o => o.id === s.bed)) s.bed = beds.length ? beds[0].id : '';
    s.cps = beds.length ? beds.map(b => ({ x: b.def.x + 62, y: b.def.y - 40, x0: b.def.x - 80, x1: b.def.x + b.w + 80, y0: b.def.y - 200, y1: b.def.y + b.h })) : s.cps;
    if (level(s).groups) dealGroups(s);
    this.decks(s);
  },
  decks(s) { for (const o of s.objects) if (!o.off && TYPES[o.type]?.deck?.(o, s) && !s.decks.includes(o)) s.decks.push(o); },

  // Først i tikket. Sant når ingen er våkne: da står alt stille, og bare den som alt er vunnet, bæres inn.
  still(s, inputs) {
    for (const p of s.players) if (!p.done && !present(p)) { const i = (inputs && inputs[p.id]) || {}; p.held = !!i.jump; p.dir = 0; p.buf = 0; }
    if (!count(s, inputs)) return false;
    for (const p of s.players) if (p.away > 0) back(s, p, true);
    for (const p of bodies(s)) p.soft = true;
    return true;
  },

  // Før folk flytter seg. Svarer med dem som går på egne bein.
  early(s, ps, inputs) {
    for (const p of ps) {
      if (p.toss && p.sup) p.toss = false;
      p.run = p.toss ? 60 : 0;
      if (p.ride || p.carry) { p.dir = 0; p.buf = 0; }
    }
    this.decks(s);
    for (const o of s.objects) if (o.clock) waiting(s, o, ps);
    s.deadly = s.deadly.filter(z => !(z.o && z.o.fresh > s.clock));   // det som nettopp kom, er snilt en liten stund
    for (const o of s.objects) if (!o.off && TYPES[o.type]?.step) TYPES[o.type].step(s, o, ps, inputs);
    if (level(s).early) level(s).early(s, ps, inputs);
    this.decks(s);
    for (const p of s.players) if (p.away > 0 && !ps.includes(p)) back(s, p, false);
    return ps.filter(p => present(p) && !p.carry);
  },

  // Etter at folk har flyttet seg.
  late(s, ps) {
    const here = ps.filter(present);
    for (const o of s.objects) if (!o.off && TYPES[o.type]?.late) TYPES[o.type].late(s, o, here);
    if (level(s).late) level(s).late(s, here);
    record(s, here);
    soften(s, here);
    passKey(s, here, () => this.restKey(s));
    if (s.key && s.key.loose && s.key.holder === null && !s.key.ute && !s.key.here) this.restKey(s);
    // Den nyeste senga noen våken er kommet bort til, er den man våkner i
    const beds = s.objects.filter(o => o.type === 'bed' && !o.off), at = beds.findIndex(b => b.id === s.bed);
    for (let i = beds.length - 1; i > at; i--) if (beds[i].q.fixed && up(s, here).some(p => p.sup && !p.carry && nearBed(p, beds[i]))) { s.bed = beds[i].id; tell(s, 'seng', beds[i]); break; }
    if (!s.solo) tuck(s, here, activeBed(s), p => send(s, p, 'tuck', CARRY));
    const v = this.progress(s); if (v > s.best.v) s.best = { v, at: s.clock };
  },

  // Hva skjer med p der den står? Sant: den er ute av tikket, og rører verken nøkkel eller dør.
  rules(s, p) {
    if (p.carry || p.ride) return true;
    const d = danger(s, p);
    if (!awake(s, p)) { if (d && d.type === 'fall') send(s, p, 'tuck', CARRY); return true; }   // en som sover, kan ikke skades
    if (d) { die(s, p, d.type === 'die' ? d.cause : d.at?.cause || (d.cause === 'gulv' || !d.at ? 'h_gulv' : 'h_bad')); return true; }
    bounce(s, p);
    return false;
  },

  die,
  home,
  // Et ledig sted i senga, eller null: prøv igjen i neste tikk. Etter ett sekund duger det også høyere opp i haugen.
  wake: (s, p) => slot(s, p, p.waited++ > 60 ? 6 : 3),
  keyRest(s) {
    if (level(s).keyRest) return level(s).keyRest(s);
    const b = activeBed(s); return b ? { x: b.x + 2, y: b.y - 34 } : s.keyHome;    // på sengestolpen
  },
  restKey(s) { const at = this.keyRest(s); s.key.x = at.x; s.key.y = at.y; },

  join(s, p) {
    Object.assign(p, FOLK, { nap: 0, toss: false, ride: '', carry: '', home: '', caught: 0, waited: 0, woke: -999, quick: 0, g: -1 });
    if (level(s).groups) dealGroups(s, p);
    home(s, p);
    if (level(s).join) level(s).join(s, p);
  },
  leave(s, p) { if (level(s).leave) level(s).leave(s, p); },
  clear(s, seat) { delete s.rec[seat]; for (const o of s.objects || []) if (TYPES[o.type]?.clear) TYPES[o.type].clear(s, o, seat); },

  // Trykker noe annet enn folk på knappen? touch(r): er r borti den. Den som står på en knapp, har en jobb og sovner ikke så fort.
  press(s, b, touch) {
    if (!b.latched) for (const p of bodies(s)) if (awake(s, p) && touch(p)) p.job = s.tick;
    return press(s, b, touch);
  },
  ease: folk.ease,
  settle(s, ps, pressed) { for (const o of s.objects) if (TYPES[o.type]?.settle) TYPES[o.type].settle(s, o, ps, pressed); },
  won: s => finish(s, p => { tell(s, 'baeres', p, { who: p.id }); send(s, p, 'door', CARRY); }),

  // Så langt er de kommet. Tallet vokser bare, og verten leser det for å vite når noen trenger hjelp.
  progress(s) {
    if (level(s).progress) return Math.max(s.best.v, level(s).progress(s));
    const beds = s.objects.filter(o => o.type === 'bed');
    return Math.max(s.best.v, beds.findIndex(b => b.id === s.bed) * 10 + (s.door.open ? 5 : 0) + s.players.filter(p => p.done).length + (s.players.some(p => p.hasKey) ? 1 : 0));
  },

  row(o, s) { return { id: o.id, type: o.type, x: o.x, y: o.y, w: o.w, h: o.h, st: o.st, off: o.off ? 1 : 0, ...TYPES[o.type].row(o, s) }; },
  // pose: 0 vanlig, 1 ligger i senga og venter, 2 sitter på ryggen til den som jakter, 3 bæres av hansker
  playerRow(s, p) {
    const x = level(s).playerRow;
    return { seat: p.seat, nap: awake(s, p) ? 0 : 1, away: p.away > 0 ? 1 : 0, j: p.j, safe: p.safe > 0, pose: p.ride ? 1 : p.carry ? 2 : p.away > 0 && (p.then === 'tuck' || p.then === 'door') ? 3 : 0, ...(s.groups ? { g: p.g } : {}), ...(x ? x(s, p) : {}) };
  },
  top(s) { return { bed: s.bed, demo: [s.demo.i, s.demo.at], w: level(s).top ? level(s).top(s) : {} }; },
};

// Er p innen to ruter fra senga, på samme gulv eller oppi den?
export const nearBed = (p, b) => p.x + p.w > b.x - 80 && p.x < b.x + b.w + 80 && p.y + p.h > b.y - 60 && p.y + p.h <= b.y + b.h + 2;
export { awake, quiet, bit, tell, present, setOff };
export { ask } from './hotel/rom.js';
export { cone } from './hotel/and.js';
export { mask } from './hotel/felle.js';
