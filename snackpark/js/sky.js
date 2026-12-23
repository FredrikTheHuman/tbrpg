// Verden 5, «Over skyene»: ingen dør her oppe. Reglene som gjelder på alle de fem brettene.
//
// sim.js spør bare denne fila, og bare på de stedene som står i SKY nederst (de samme som HOTEL i hotel.js). Tingene ligger hver for seg:
//   HVILE STIGE     hvileplassene og «én oppe, alle oppe»     js/sky/hvile.js      alle brett som klatrer
//   HUS HULL PUTE   hotellet i lufta, hullene, blåsebelgen     js/sky/hus.js        brett 21
//   HIKK SPOK GLASS BJELLE TAK STOR  hikken og det den treffer            js/sky/hikk.js  brett 22
//   BAND STJERNE    hoppene som blir broer, og stjernene       js/sky/band.js       brett 23
//   DRESS KARM KNAGG MUR døra på ryggen, rammene, knaggene, veggen     js/sky/dress.js      brett 24
//   SOL KLOKKE HAND DYNE sola, vekkerklokka, hånda, dyna       js/sky/sol.js        brett 25
//   BOBLE BULE FOT  bobla til månen, sparkene, foten           js/sky/senga.js      brett 25
//   TING            pynt, dekker og vegger                     js/hotel/ting.js     alle brett
// Hvordan folk flyttes på (poff, løft, kast), står i js/sky/flytt.js. Hvem som er her og våken, i js/folk.js.
// En type er et objekt med de av disse den trenger, som i hotel.js:
//   base, start(o, s), build(s, o), step(s, o, ps), late(s, o, ps), deck(o, s), clear(s, o, seat), settle(s, o, ps, pressed), row(o, s)
//   decks(o, s)     flere dekker i én ting: en liste av { x, y, w, h } (og pass, only)
//   fell(s, o, p, at)  noen falt
//   frames(s, o)    true: denne tingen flytter folk som er borte, selv om ingen andre gjør det
// o.st: 0 rolig, 1 snart, 2 i gang, 3 ferdig. o.off: finnes, men er ikke fast, farlig, tegnet eller mulig å trykke på.
import { LEVELS } from './levels.js';
import { danger, bounce } from './hazards.js';
import * as folk from './folk.js';
import { present, awake, tell, count, soften, passKey, tuck, finish, FOLK } from './folk.js';
import { tools, setOff } from './hotel/verktoy.js';
import { THING } from './hotel/ting.js';
import { pick, lead } from './sky/visning.js';
import { send, back, drop, poff, remember, room, up, LIFT } from './sky/flytt.js';
import { HVILE, STIGE, rests, newest, hent, place } from './sky/hvile.js';
import { HUS, HULL, PUTE } from './sky/hus.js';
import { HIKK, SPOK, GLASS, BJELLE, TAK, STOR } from './sky/hikk.js';
import { BAND, STJERNE } from './sky/band.js';
import { DRESS, KARM, KNAGG, MUR } from './sky/dress.js';
import { SOL, KLOKKE, HAND, DYNE } from './sky/sol.js';
import { BOBLE, BULE, FOT } from './sky/senga.js';

// ---------- brett 21: hotellet letter ----------
const FLIGHT = { hus: HUS, hull: HULL, pute: PUTE };
// ---------- brett 22: hikken ----------
const HICCUPS = { hikk: HIKK, spok: SPOK, glass: GLASS, bjelle: BJELLE, tak: TAK, stor: STOR };
// ---------- brett 23: nordlyset ----------
const RIBBONS = { band: BAND, stjerne: STJERNE };
// ---------- brett 24: døra på ryggen ----------
const DOORS = { dress: DRESS, karm: KARM, knagg: KNAGG, mur: MUR };
// ---------- brett 25: sola ----------
const SUN = { sol: SOL, klokke: KLOKKE, hand: HAND, dyne: DYNE, boble: BOBLE, bule: BULE, fot: FOT };
// ---------- alle brett ----------
const PROPS = { hvile: HVILE, stige: STIGE, ting: THING };

export const TYPES = { ...FLIGHT, ...HICCUPS, ...RIBBONS, ...DOORS, ...SUN, ...PROPS };

const level = s => LEVELS[s.level];
const bodies = s => s.players.filter(present);

// Åpne døra. Brettene her har som oftest ingen nøkkel: døra åpner når det siste er gjort.
export function openDoor(s) {
  if (s.door.open) return;
  s.door.open = true; s.key = null; for (const p of s.players) p.hasKey = false;
  s.events.push({ type: 'door', x: s.door.x + s.door.w / 2, y: s.door.y + s.door.h / 2 });
}

export const SKY = {
  awake,
  owns: o => !!TYPES[o.type],

  // Et nytt brett, før noe er bygd. s.hent: skya som henter, er på
  begin(s) { s.clock = 0; s.demo = { i: -1, at: 0 }; s.best = { v: 0, at: 0 }; s.bed = ''; s.groups = 0; s.hent = true; },

  setup(s, d, old) {
    for (const o of s.objects) {
      const w = old.get(o.id), was = w && w.type === o.type ? w : null, T = TYPES[o.type];
      o.off = was ? was.off : !!o.def.off; o.fresh = was ? was.fresh : 0;
      if (was) { if (was.ez !== undefined) o.ez = was.ez; }
      if (!T) continue;
      o.q = { ...T.base, ...o.def }; o.st = was ? was.st : 0; o.m = was ? was.m : T.start ? T.start(o, s) : {};
      if (was) { o.wall = was.wall; o.go = was.go; o.w = was.w; o.h = was.h; if (was.steps) o.steps = was.steps; }
      if (T.build) T.build(s, o);
    }
    const list = rests(s);
    if (!list.some(o => o.id === s.bed)) s.bed = list.length ? list[0].id : '';
    if (list.length) s.cps = list.map(o => ({ x: o.x + o.w / 2 - 18, y: o.y - 40, x0: o.x, x1: o.x + o.w, y0: o.y - 200, y1: o.y + 2 }));
    this.decks(s);
  },
  decks(s) {
    const add = o => { if (!s.decks.includes(o)) s.decks.push(o); };
    for (const o of s.objects) if (!o.off) { const T = TYPES[o.type]; if (!T) continue; if (T.deck && T.deck(o, s)) add(o); if (T.decks) for (const q of T.decks(o, s)) add(q); }
  },

  // Først i tikket. Sant når ingen er våkne: da står alt stille, og bare den som alt er vunnet, bæres inn.
  still(s, inputs) {
    for (const p of s.players) if (!p.done && !present(p)) { const i = (inputs && inputs[p.id]) || {}; p.held = !!i.jump; p.dir = 0; p.buf = 0; }
    if (!count(s, inputs)) return false;
    if (level(s).live && level(s).live(s)) { s.clock++; return false; }     // slutten på brett 25: verden står aldri stille der, selv om alle bare ser på
    for (const p of s.players) if (p.away > 0) back(s, p, true);
    for (const p of bodies(s)) p.soft = true;
    return true;
  },

  // Før folk flytter seg. Svarer med dem som går på egne bein. Den som sitter i et hull (ride), er ikke med.
  early(s, ps, inputs) {
    for (const p of ps) {
      if (p.toss && p.sup) p.toss = false;
      p.run = p.toss ? 60 : 0;
      if (p.flat > 0) { p.flat--; p.dir = 0; p.buf = 0; if (p.nap > 0 && p.nap < 360) p.nap--; }     // flat som en pannekake: ligger der den ble truffet, og den tida teller ikke som å sove
    }
    const base = s.decks.slice(); this.decks(s);
    for (const o of s.objects) if (!o.off && TYPES[o.type]?.step) TYPES[o.type].step(s, o, ps, inputs);
    if (level(s).early) level(s).early(s, ps, inputs);
    for (const p of ps) if (p.ride || p.carry) { p.dir = 0; p.buf = 0; p.vx = p.vy = p.drift = 0; }
    s.decks = base; this.decks(s);                       // noe kan nettopp ha blitt borte, eller blitt til
    for (const p of s.players) if (p.away > 0 && !ps.includes(p)) back(s, p, false);
    return ps.filter(p => present(p) && !p.ride && !p.carry);
  },

  // Etter at folk har flyttet seg.
  late(s, ps) {
    const here = ps.filter(present);
    for (const p of here) if (p.sup && !p.ride && !p.carry) remember(p);
    for (const o of s.objects) if (!o.off && TYPES[o.type]?.late) TYPES[o.type].late(s, o, here);
    if (level(s).late) level(s).late(s, here.filter(present));
    const now = here.filter(present);
    soften(s, now);
    if (s.key) { passKey(s, now, () => this.restKey(s)); if (s.key.loose && s.key.holder === null && !s.key.here) this.restKey(s); }
    const home = newest(s);
    if (home) hent(s, now);                                                 // også når én styrer to: den andre skal ikke bli stående
    if (home && !s.solo) {
      // En liten sky løfter den som sover langt unna eller i veien. Den som alt ligger på den nyeste hvileplassen, får ligge
      const top = rests(s).indexOf(home);
      tuck(s, bodies(s).filter(p => awake(s, p) || p.rest !== top || !p.sup), home, p => send(s, p, place(home, p), LIFT));
    }
    if (s.door.by && !s.door.open) { const o = s.objects.find(q => q.id === s.door.by); if (o && o.st === 3) openDoor(s); }
    const v = this.progress(s); if (v > s.best.v) s.best = { v, at: s.clock };
  },

  // Hva skjer med p der den står? Ingenting er farlig her: alt som ville tatt livet av noen, er et poff.
  rules(s, p) {
    if (p.carry || p.ride) return true;
    const d = danger(s, p);
    if (d && (awake(s, p) || d.type === 'fall')) { this.die(s, p); return true; }
    if (!awake(s, p)) return true;
    bounce(s, p);
    return false;
  },

  die(s, p) { const at = { x: p.x, y: p.y }; for (const o of s.objects) if (TYPES[o.type]?.fell) TYPES[o.type].fell(s, o, p, at); poff(s, p, level(s)); },
  // Et trygt sted for p nå: der den sist sto, eller på den nyeste hvileplassen (den som er ny)
  home(s, p) {
    const o = newest(s), c = s.cps[0];
    drop(s, p, room(s, p, o ? place(o, p) : { x: c.x + ((p.seat % 5) - 2) * 42, y: c.y })); p.sx = p.nx = p.x; p.sy = p.ny = p.y; p.nt = 0;
  },
  keyRest(s) { if (level(s).keyRest) return level(s).keyRest(s); const o = newest(s); return o ? { x: o.x + o.w / 2 - 14, y: o.y - 60 } : s.keyHome; },
  restKey(s) { const at = this.keyRest(s); s.key.x = at.x; s.key.y = at.y; },

  join(s, p) {
    Object.assign(p, FOLK, { nap: 0, toss: false, ride: '', carry: '', how: '', flat: 0, rest: 0, low: s.clock, sx: 0, sy: 0, nx: 0, ny: 0, nt: 0, kin: '', kj: 0 });
    this.home(s, p); p.j = 0;
    if (level(s).join) level(s).join(s, p);
  },
  leave(s, p) { if (level(s).leave) level(s).leave(s, p); },
  clear(s, seat) { for (const o of s.objects || []) if (TYPES[o.type]?.clear) TYPES[o.type].clear(s, o, seat); },

  // Den som står på en knapp, har en jobb og sovner ikke så fort.
  press(s, b, touch) { if (!b.latched) for (const p of bodies(s)) if (awake(s, p) && touch(p)) folk.job(s, p); return false; },
  ease: folk.ease,
  settle(s, ps, pressed) { for (const o of s.objects) if (TYPES[o.type]?.settle) TYPES[o.type].settle(s, o, ps, pressed); },
  // Brettet kan avgjøre det selv med won(s) (brett 25 har ingen dør).
  won: s => (level(s).won ? level(s).won(s) : finish(s, p => { tell(s, 'baeres', p, { who: p.id }); send(s, p, 'door', LIFT); })),

  // Visningen når p spør om hjelp. Uten p: den våkne som står nærmest der den begynner. Svarer med s.demo, eller null
  ask(s, p) {
    const list = level(s).demos || [], v = s.best.v, d = list.find(q => v >= q.from && v <= q.to), here = s.players.filter(q => present(q) && awake(s, q)), far = q => (d ? Math.abs(q.x / 40 - d.keys[0][1]) + Math.abs(q.y / 40 - d.keys[0][2]) : 0);
    const q = p && present(p) ? p : here.sort((a, b) => far(a) - far(b))[0]; if (!q) return null;
    const x = (q.x + q.w / 2) / 40, y = (q.y + q.h) / 40, i = pick(list, v, x, y); return i < 0 ? null : { i, at: s.tick, x: Math.round(x), y: Math.round(y), lead: lead(list[i], Math.round(x), Math.round(y)) };
  },

  // Så langt er de kommet. Tallet vokser bare, og verten leser det for å vite når noen trenger hjelp.
  progress(s) {
    if (level(s).progress) return Math.max(s.best.v, level(s).progress(s));
    return Math.max(s.best.v, rests(s).findIndex(o => o.id === s.bed) * 10 + (s.door.open ? 5 : 0) + s.players.filter(p => p.done).length);
  },

  row(o, s) { return { id: o.id, type: o.type, x: o.x, y: o.y, w: o.w, h: o.h, st: o.st, off: o.off ? 1 : 0, ...TYPES[o.type].row(o, s) }; },
  // pose: 0 vanlig, 1 sitter fast (i et hull), 2 borte i et poff, 3 løftes av en liten sky, 4 inne i en ramme, 5 flat som en pannekake
  playerRow(s, p) {
    const x = level(s).playerRow;
    return { seat: p.seat, nap: awake(s, p) ? 0 : 1, away: p.away > 0 ? 1 : 0, j: p.j, pose: p.ride ? 1 : p.away > 0 ? { poff: 2, ramme: 4 }[p.how] || 3 : p.flat > 0 ? 5 : 0, ...(x ? x(s, p) : {}) };
  },
  top(s) { return { bed: s.bed, demo: [s.demo.i, s.demo.at, s.demo.x || 0, s.demo.y || 0], w: level(s).top ? level(s).top(s) : {} }; },
};

export { awake, present, tell, setOff, up, tools };
export { send, drop, poff, toss, lift, shoot, room } from './sky/flytt.js';
export { rests, newest, trinn, place } from './sky/hvile.js';
export { plug, sneeze, use, holes, hus } from './sky/hus.js';
export { into as swallow } from './sky/hikk.js';
export { dress, wearer, crew, hang, pegProgress } from './sky/dress.js';
export { risen } from './sky/sol.js';
export { prikker, lone, alone, crew23 } from './sky/band.js';
export { bit } from './folk.js';
