// Verden 4: hver regel, på små brett som lages her.
//   node snackpark/test/hotel.test.mjs            alt
//   node snackpark/test/hotel.test.mjs plass      bare de som har ordet i navnet
import { createState, step, addPlayer, removePlayer, snapshot } from '../js/sim.js';
import { LEVELS } from '../js/levels.js';
import { TRAITS } from '../js/traits.js';
import { HOTEL, toss, setOff, activeBed, CAUSES4 } from '../js/hotel.js';
import { passes, holds, awake, present, hash } from '../js/folk.js';
import { between, createPlayback, GLIDE } from '../js/playback.js';
import { createGuest } from '../js/guest.js';
import { createHost } from '../js/host.js';
import { topCause, IDS4, hotelTitles, evilTitles } from '../js/causes.js';
import { copy, meter, rng, play4 } from './bots4.mjs';
import * as K from '../js/w4/kit.js';

const { T, ground, brick, thin, choco, bath, belt, pad, button, gate, spikes, hammer, area, key, door, bed, room, ting, rollingBed, spot, point, rist, trap, chase, echoes, wait, bjelle, RED, TEAL } = K;
class Fail extends Error {}
const ok = (c, m) => { if (!c) throw new Fail(m); };
const eq = (a, b, m) => ok(a === b, `${m}: ventet ${b}, fikk ${a}`);
const mk = (n, a = 0) => Array.from({ length: n }, (_, i) => ({ id: 'p' + (i + a), name: 'Snack ' + (i + a), char: (i + a) % 12 }));
const hit = (a, b) => Math.min(a.x + a.w, b.x + b.w) > Math.max(a.x, b.x) && Math.min(a.y + a.h, b.y + b.h) > Math.max(a.y, b.y);
const obj = (s, id) => s.objects.find(o => o.id === id), P = (s, i) => s.players.find(p => p.id === 'p' + i);
const at = (p, x, y = 11) => Object.assign(p, { x: Math.round(x * T - p.w / 2), y: Math.round(y * T) - p.h, vx: 0, vy: 0, rx: 0, ry: 0, sup: null });
const RIGHT = { right: true }, LEFT = { left: true }, JUMP = { jump: true };
const all = (s, k) => Object.fromEntries(s.players.map(p => [p.id, k]));
const run = (s, n, keys = {}, each) => { for (let i = 0; i < n; i++) { step(s, typeof keys === 'function' ? keys(i) : keys); if (each) each(i); } return s; };
const types = [];
const heard = (s, n, keys, type) => { let k = 0; run(s, n, keys, () => { k += s.events.filter(e => e.type === type).length; }); return k; };

// Et brett med flat grunn på rute 11, senger på 2 og 30, nøkkel og dør ytterst.
export function world(n, objects = [], { solo, w = 60, h = 20, solids, beds = [2, 30], seed, keyAt = 50, doorAt = 56, ...more } = {}) {
  LEVELS.push({ id: 'test', name: 'test', world: 4, width: w * T, height: h * T, demos: [{ from: 0, to: 999, keys: [[0, 3, 11, 'walk'], [240, 8, 11, 'stand']] }], ...more, build: k => ({
    solids: solids || [ground(0, 11, w, h)], objects: [...beds.map((x, i) => bed('b' + i, x, 11)), ...(typeof objects === 'function' ? objects(k) : objects)], key: key(keyAt, 11), door: door(doorAt, 11), checkpoints: [] }) });
  return createState(LEVELS.length - 1, mk(n), { solo, seed });
}

const tests = {
  // ---------- plasser og masker ----------
  'plass: laveste ledige, og sin egen når man kommer tilbake'() {
    const s = world(4); eq(s.players.map(p => p.seat).join(), '0,1,2,3', 'plasser');
    removePlayer(s, 'p1'); run(s, 60); addPlayer(s, { id: 'ny', name: 'Ny', char: 3 }); eq(s.players.find(p => p.id === 'ny').seat, 4, 'en ny tar ikke en plass som holdes av');
    addPlayer(s, { id: 'p1', name: 'x', char: 1 }); eq(P(s, 1).seat, 1, 'sin egen plass igjen');
    removePlayer(s, 'p2'); run(s, 1801, { p0: LEFT }); addPlayer(s, { id: 'ny2', name: 'Ny2', char: 3 }); eq(s.players.find(p => p.id === 'ny2').seat, 2, 'ledig etter 30 s');
  },
  'plass: ti spillere, én går og en ny kommer innen et sekund'() {
    const s = world(10, [...echoes(), trap('f', 'foam', 40, 8, 2, 1, { g: 0 })], { groups: true }), o = obj(s, 'f'), e = obj(s, 'e7');
    run(s, 120, all(s, RIGHT)); s.mod.die(s, P(s, 7), 'h_bad'); run(s, 90); ok(e.st > 0 && e.m.who === 'p7', 'reprisen til p7 går'); o.m.met = 1 << 7 | 1;
    removePlayer(s, 'p3'); run(s, 20); removePlayer(s, 'p7'); run(s, 20); addPlayer(s, { id: 'ny', name: 'Ny', char: 3 });
    const q = s.players.find(p => p.id === 'ny'); eq(q.seat, 3, 'den som har vært holdt av lengst'); ok(o.m.met & 1 << 7, 'p7 huskes fortsatt');
    addPlayer(s, { id: 'ny2', name: 'Ny2', char: 3 }); eq(s.players.find(p => p.id === 'ny2').seat, 7, 'og så den neste'); eq(o.m.met, 1, 'glemt for plass 7'); eq(obj(s, 'e7').st, 0, 'ingen reprise igjen'); ok(!s.rec[7]?.n, 'opptaket er tomt');
  },
  'plass: følger fra brett til brett'() { const s = createState(0, [{ id: 'a', name: 'a', char: 1, seat: 4 }, { id: 'b', name: 'b', char: 2 }]); eq(s.players.map(p => p.seat).join(), '4,0', 'plasser'); },
  'maske: bare de med plass i masken'() {
    const p = { seat: 2 }, block = {}; ok(passes({ pass: 4 }, p) && !passes({ pass: 3 }, p) && !passes({}, p) && !passes({ pass: 1023 }, block), 'passes');
    ok(holds({}, p) && holds({}, block) && holds({ only: 4 }, p) && !holds({ only: 0 }, p) && !holds({ only: 1023 }, block), 'holds');
  },
  'maske: gulv som bare noen faller gjennom'() {
    const s = world(4, [trap('f', 'hole', 20, 11, 4, 1, { g: 1 })], { groups: true, solids: [ground(0, 11, 20, 20), ground(24, 11, 36, 20), ground(20, 14, 4, 20)] });
    eq(s.players.map(p => p.g).join(), '0,1,2,3', 'grupper'); s.players.forEach((p, i) => at(p, 20.7 + i * 0.95)); run(s, 40, all(s, {}));
    eq(P(s, 0).y, 400, 'gruppe 0 står'); ok(P(s, 1).y > 460, 'gruppe 1 faller'); eq(P(s, 2).y, 400, 'gruppe 2 står'); eq(obj(s, 'f').m.met, 2, 'husker hvem den tok');
  },
  'maske: et farlig sted kan gjelde bare noen (hurts)'() {
    const s = world(2, [], { early: s => s.deadly.push({ x: 400, y: 300, w: 200, h: 200, cause: 'h_press', hurts: 2 }) }); at(P(s, 0), 12); at(P(s, 1), 14); s.players.forEach(p => { p.safe = 0; }); step(s, {}); eq(P(s, 0).deaths + ',' + P(s, 1).deaths, '0,1', 'dødsfall');
  },
  // ---------- til stede, våken, sover ----------
  'borte: stopper ingen, bærer ingen, flyttes ikke'() {
    const s = world(2); at(P(s, 0), 12); at(P(s, 1), 13.2); P(s, 1).away = 50; P(s, 1).then = { x: 520, y: 400 }; const x = P(s, 1).x; run(s, 40, { p0: RIGHT }); ok(P(s, 0).x > 13.5 * T, 'går rett gjennom'); eq(P(s, 1).x, x, 'står'); ok(!present(P(s, 1)), 'borte');
    run(s, 25); eq(P(s, 1).away, 0, 'tilbake'); eq(P(s, 1).j > 0, true, 'j teller opp');
  },
  'søvn: 6 s uten tast, 20 s med en jobb'() {
    const s = world(3, [button('k', RED, 20, 11), gate('g', RED, 40, 7, 1, 4)]); run(s, 60); at(P(s, 1), 20); at(P(s, 0), 12); run(s, 380, { p2: LEFT }); ok(!awake(s, P(s, 0)), 'p0 sover'); ok(awake(s, P(s, 1)), 'p1 har en jobb'); ok(obj(s, 'g').on, 'porten er åpen');
    run(s, 860, { p2: LEFT }); ok(!awake(s, P(s, 1)), 'etter 20 s sover også den'); ok(!obj(s, 'g').on, 'og da teller den ikke'); step(s, { p1: JUMP }); ok(awake(s, P(s, 1)), 'våkner av en tast');
  },
  'søvn: øver man alene, sovner ingen'() { const s = world(2, [], { solo: true }); run(s, 2000, { p0: LEFT }); ok(s.players.every(p => awake(s, p)), 'våkne'); eq(s.players.filter(p => p.done).length, 0, 'ingen båret inn'); },
  'søvn: den som sover, er et dekke man går forbi'() {
    const s = world(3), z = P(s, 1); run(s, 60); at(z, 15); at(P(s, 2), 8); run(s, 370, { p0: LEFT, p2: LEFT }); at(P(s, 0), 13); run(s, 60, { p0: RIGHT, p2: LEFT }); ok(P(s, 0).x > 16 * T, 'går forbi');
    at(P(s, 0), 15, 8); run(s, 40, { p2: LEFT }); eq(P(s, 0).y, z.y - 40, 'lander på hodet'); eq(P(s, 0).sup, z, 'står på den');
    at(P(s, 0), 15.3); run(s, 2, { p1: JUMP, p2: LEFT }); ok(z.soft, 'våken, men fortsatt oppi noen: gir ikke støt'); at(P(s, 0), 18); at(z, 15); run(s, 5, { p2: LEFT }); ok(!z.soft, 'fast igjen');
    at(P(s, 0), 13); run(s, 60, { p0: RIGHT, p2: LEFT }); ok(P(s, 0).x < z.x, 'og nå stopper den folk');
  },
  'søvn: skades ikke, trykker ikke, faller ikke i badet'() {
    const s = world(2, [button('k', RED, 20, 11), gate('g', RED, 40, 7, 1, 4), spikes('p', 24, 11, 2)], { solids: [ground(0, 11, 30, 20), bath(30, 12, 6, 20), ground(36, 11, 24, 20)] }), z = P(s, 1);
    run(s, 370, { p0: LEFT }); at(z, 25); run(s, 60, { p0: LEFT }); eq(z.deaths, 0, 'pigger'); at(z, 20); run(s, 40, { p0: LEFT }); ok(!obj(s, 'k').on, 'knappen');
    at(z, 33); run(s, 90, { p0: LEFT }); eq(z.deaths, 0, 'badet'); ok(hit(z, { x: 40, y: 100, w: 240, h: 340 }), `ligger i senga (${z.x},${z.y})`); ok(!awake(s, z), 'og sover fortsatt');
  },
  'nøkkelen sover aldri'() {
    const t = world(2); run(t, 60); at(P(t, 1), 20); t.key.holder = 'p1'; P(t, 1).hasKey = true; run(t, 362, { p0: LEFT }); eq(t.key.holder, null, 'ingen i nærheten'); ok(Math.abs(t.key.x - 82) < 9 && t.key.y < 400, 'da henger den på senga');
    const u = world(2); run(u, 60); at(P(u, 1), 20); u.key.holder = 'p1'; P(u, 1).hasKey = true; run(u, 290, { p0: LEFT }); at(P(u, 0), 22); run(u, 15, { p0: RIGHT }); eq(u.key.holder, 'p0', 'den nærmeste våkne får den'); ok(P(u, 0).hasKey && !P(u, 1).hasKey, 'bare den');
  },
  'nøkkelen venter ved døra: den som bærer den, får stå stille i 20 sekunder, og så henger den der til neste mann'() {
    const s = world(2), h = P(s, 1); run(s, 60); at(h, 52); s.key.holder = 'p1'; h.hasKey = true; run(s, 1000, { p0: LEFT }); ok(awake(s, h) && h.hasKey, 'venter fortsatt etter 17 s'); run(s, 400, { p0: LEFT }); ok(!awake(s, h), 'sovnet'); eq(s.key.holder, null, 'mistet'); ok(Math.abs(s.key.x - 52 * T) < 60, 'men den henger ved døra: ' + s.key.x / T);
    at(P(s, 0), 50); run(s, 60, { p0: RIGHT }); eq(s.key?.holder ?? 'p0', 'p0', 'den neste tar den');
  },
  'bæres i seng: langt unna i 12 s'() {
    const s = world(2, [], { beds: [2, 30] }), z = P(s, 1); run(s, 60); at(z, 45); const n = heard(s, 1030, { p0: LEFT }, 'tuck'); eq(n, 1, 'én gang'); run(s, 60, { p0: LEFT }); ok(z.x < 8 * T, 'ligger i senga'); ok(!awake(s, z), 'sover videre'); eq(z.deaths, 0, 'ikke et dødsfall');
    eq(heard(s, 900, { p0: LEFT }, 'tuck'), 0, 'blir liggende');
  },
  'bæres i seng: står i veien i 2 s'() {
    const s = world(2), z = P(s, 1); run(s, 60); at(z, 20); run(s, 365, { p0: LEFT }); at(P(s, 0), 20); let n = 0; run(s, 130, i => ({ p0: i % 20 < 10 ? LEFT : RIGHT }), () => { n += s.events.filter(e => e.type === 'tuck').length; }); eq(n, 1, 'båret bort');
  },
  // ---------- å dø ----------
  'død: overnatting, nøkkelen til senga, våkner etter et halvt sekund'() {
    const s = world(2), p = P(s, 0); run(s, 60); at(p, 40); s.key.holder = 'p0'; p.hasKey = true; s.mod.die(s, p, 'h_press'); const e = s.events.at(-1); eq(e.type + e.cause + e.who, 'stayh_pressp0', 'hendelse');
    eq(p.deaths + s.deathsTotal + s.deathsLevel, 3, 'telles'); ok(p.away > 0, 'borte'); eq(s.key.holder, null, 'mistet nøkkelen'); run(s, 29); ok(!present(p), 'ikke ennå'); run(s, 3); ok(present(p) && p.safe > 0, 'våken og trygg'); ok(p.x > 60 && p.x < 260, 'i senga');
  },
  'død: popkorn, én hvert 9. tikk, og alle får plass'() {
    const s = world(10); run(s, 60); s.players.forEach((p, i) => at(p, 40 + i)); s.players.forEach(p => s.mod.die(s, p, 'h_bad')); const woke = []; run(s, 150, {}, () => { for (const e of s.events) if (e.type === 'vakne') woke.push(s.tick); });
    eq(woke.length, 10, 'alle våknet'); ok(woke.every((t, i) => !i || t - woke[i - 1] >= 9), 'avstand ' + woke); run(s, 40); ok(!s.players.some((p, i) => s.players.slice(i + 1).some(q => hit(p, q))), 'ingen oppi hverandre'); eq(s.status, 'playing', 'ikke vunnet');
  },
  'død: badet, hullet og skjult gulv har hver sin årsak'() {
    const solids = [ground(0, 11, 20, 20), bath(20, 12, 4, 20), ground(24, 11, 10, 20), bath(34, 12, 4, 20, { cause: 'h_gulv' }), ground(38, 11, 6, 20), ground(48, 11, 12, 20)], cause = x => { const s = world(1, [], { solids }); at(P(s, 0), x); let c = ''; run(s, 160, {}, () => { for (const e of s.events) if (e.type === 'stay') c ||= e.cause; }); return c; };
    eq(cause(22), 'h_bad', 'badet'); eq(cause(36), 'h_gulv', 'med egen årsak'); eq(cause(46), 'h_gulv', 'ut av brettet');
    const s = world(1, [hammer('h', 12, 5, 4.4, { period: 60 })]); at(P(s, 0), 13); let c = ''; run(s, 200, {}, () => { for (const e of s.events) if (e.type === 'stay') c ||= e.cause; }); ok(CAUSES4.includes(c), 'en ukjent ting får en av de ti: ' + c);
  },
  'senger: den nyeste man er kommet til'() { const s = world(2); eq(s.bed, 'b0', 'først'); at(P(s, 0), 28.6); run(s, 20, { p0: {} }); eq(s.bed, 'b1', 'neste'); at(P(s, 0), 5); run(s, 20, { p0: LEFT }); eq(s.bed, 'b1', 'går ikke tilbake'); addPlayer(s, { id: 'ny', name: 'n', char: 1 }); ok(s.players[2].x > 29 * T, 'en ny våkner i den'); },
  // ---------- å vinne ----------
  'seier: alle inne, eller én inne og resten stille i 12 s'() {
    const s = world(3), d = s.door; s.door.open = true; s.key = null; at(P(s, 0), 56.7); run(s, 700, { p2: LEFT }); eq(P(s, 0).done, true, 'inne'); eq(s.status, 'playing', 'p2 er våken');
    let n = 0; run(s, 730, {}, () => { n += s.events.filter(e => e.type === 'baeres').length; }); eq(s.status, 'playing', 'ennå ikke'); run(s, 60, {}, () => { n += s.events.filter(e => e.type === 'baeres').length; }); eq(s.status, 'won', 'båret inn'); eq(n, 2, 'to ble båret'); ok(d, '');
  },
  'seier: at alle dør i samme tikk, vinner ingenting'() { const s = world(4); run(s, 60); s.players.forEach(p => s.mod.die(s, p, 'h_bad')); for (let i = 0; i < 60; i++) { step(s, {}); eq(s.status, 'playing', 'tikk ' + i); } },
  'ingen våkne: alt står stille, og første tast setter det i gang'() {
    const s = world(3, [hammer('h', 40, 5, 4.4, { period: 90 }), room('r', 10, 20, { stages: 3, floor: 11 })]); run(s, 420); ok(s.players.every(p => !awake(s, p)), 'alle sover'); const c = s.clock, a = JSON.stringify(snapshot(s).objects), b = s.best.at;
    run(s, 3600); eq(s.clock, c, 'klokka står'); eq(JSON.stringify(snapshot(s).objects), a, 'tingene står'); eq(s.status, 'playing', 'ikke vunnet'); eq(s.best.at, b, 'ingen framgang'); run(s, 30, { p1: LEFT }); eq(s.clock, c + 30, 'i gang igjen');
  },
  'demo: mens den vises, sovner ingen'() { const s = world(2); run(s, 300); s.demo = { i: 0, at: s.tick }; run(s, 300); ok(s.players.every(p => awake(s, p)), 'våkne'); eq(snapshot(s).demo.join(), '0,300', 'i bildet'); },
  // ---------- krav ----------
  'alone real: én våken må åpne porten på ordentlig, i verden 1 står den åpen'() {
    eq(TRAITS[4].alone, 'real', 'tabellen'); const s = world(1, [button('k', RED, 20, 11), gate('g', RED, 40, 7, 1, 4)]); run(s, 5); ok(!obj(s, 'g').on, 'stengt'); at(P(s, 0), 20); run(s, 5); ok(obj(s, 'g').on, 'åpen'); s.door.open = true; at(P(s, 0), 10); run(s, 40); ok(obj(s, 'g').on, 'med døra åpen');
    const t = createState(1, mk(1)); step(t, {}); ok(t.objects.filter(o => o.type === 'gate' && !o.def.mode).every(o => o.on), 'verden 1 som før');
  },
  'ease: kravet synker, men aldri under halvparten'() {
    const s = world(6, [button('k1', RED, 20, 11), button('k2', RED, 22, 11), button('k3', RED, 24, 11), button('k4', RED, 26, 11), gate('g', RED, 40, 7, 1, 4, { need: 4, ease: [600, 900, 300] })]), g = obj(s, 'g'); run(s, 700, all(s, LEFT)); eq(g.need, 4, 'ingen har prøvd ennå');
    at(P(s, 0), 20); const k = { ...all(s, LEFT), p0: {} }, wake = i => ({ ...k, p0: i % 100 === 0 ? { jump: true } : {} }); run(s, 590, wake); eq(g.need, 4, 'før tida'); run(s, 60, wake); eq(g.need, 3, 'ett hakk'); run(s, 1500, wake); eq(g.need, 2, 'halvparten, og ikke mer');
  },
  // ---------- av og på ----------
  'av: finnes i bildet, men verken fast, farlig eller mulig å trykke på'() {
    const s = world(1, [gate('g', RED, 14, 7, 1, 4, { off: true }), button('k', RED, 16, 11, { off: true }), spikes('p', 18, 11, 1, { off: true }), ting('v', 'x', 20, 7, 1, 4, { solid: 'wall', off: true }), pad('t', 22, 11, { off: true }), K.belt('b', 24, 10, 3, 90, { off: true })]); at(P(s, 0), 12);
    const keys = JSON.stringify(snapshot(s).objects.map(o => Object.keys(o))); run(s, 220, { p0: RIGHT }); ok(P(s, 0).x > 28 * T && P(s, 0).deaths === 0, 'gikk gjennom alt: ' + P(s, 0).x / T); ok(!obj(s, 'k').on, 'knappen'); ok(snapshot(s).objects.filter(o => !o.id.startsWith('b0') && !o.id.startsWith('b1')).every(o => o.off === 1), 'off er 1');
    at(P(s, 0), 5); for (const o of s.objects) if (o.type !== 'bed') ok(setOff(s, o, false), o.id); eq(JSON.stringify(snapshot(s).objects.map(o => Object.keys(o))), keys, 'samme felter'); ok(snapshot(s).objects.every(o => o.off === 0), 'off er 0'); run(s, 90, { p0: RIGHT }); ok(P(s, 0).x < 14 * T, 'nå er porten der');
  },
  'av: det som kommer, er snilt i 60 tikk og venter til ingen står i det'() {
    const s = world(1, [spikes('p', 12, 11, 3, { off: true }), ting('v', 'x', 20, 7, 1, 4, { solid: 'wall', off: true })]), p = P(s, 0); at(p, 20.5); ok(!setOff(s, obj(s, 'v'), false), 'venter'); at(p, 10); ok(setOff(s, obj(s, 'v'), false), 'nå'); ok(setOff(s, obj(s, 'p'), false), 'piggene'); at(p, 13); p.safe = 0; run(s, 55); eq(p.deaths, 0, 'snille først'); run(s, 10); eq(p.deaths, 1, 'og så ikke');
  },
  'rom: et dødsfall gir ett trinn, og ti gir også bare ett'() {
    const s = world(10, [room('r', 8, 26, { stages: 3, floor: 20 }), spikes('p1', 14, 11, 2, { room: 'r', to: 0 }), ting('t', 'bro', 14, 10, 2, 1, { solid: 'deck', room: 'r', from: 1 }), belt('b', 20, 11, 3, 0, { room: 'r', at: { 2: { v: 100 } } })], { solids: [ground(0, 11, 20, 20), ground(20, 12, 3, 20), ground(23, 11, 37, 20)] }), r = obj(s, 'r'), m = meter();
    s.players.forEach(p => at(p, 10 + p.seat * 0.9)); run(s, 5, {}, () => m.eat(s)); s.players.forEach(p => { at(p, 15); p.safe = 0; p.soft = true; }); run(s, 60, all(s, {}), () => m.eat(s)); eq(s.deathsTotal, 10, 'ti dødsfall'); eq(r.m.n, 1, 'ett trinn'); eq(obj(s, 'p1').off, true, 'piggene er borte'); eq(obj(s, 't').off, false, 'broa er der'); eq(obj(s, 'b').f.v, 0, 'båndet står');
    at(P(s, 0), 15); s.mod.die(s, P(s, 0), 'h_vifte'); run(s, 100, { p1: LEFT }, () => m.eat(s)); eq(r.m.n, 1, 'minst 240 tikk imellom'); run(s, 200, { p1: LEFT }, () => m.eat(s)); eq(r.m.n, 2, 'så det neste'); eq(obj(s, 'b').f.v, 100, 'båndet går'); eq(m.result.baselines, 1, 'hele bildet sendt'); eq(m.result.errors.join(), '', 'felter');
    removePlayer(s, 'p9'); step(s, { p1: LEFT }); eq(obj(s, 'r').m.n + ',' + obj(s, 'p1').off + ',' + obj(s, 'b').f.v, '2,true,100', 'huskes når noen går');
  },
  'kast sidelengs: farten varer til man lander'() { const s = world(1), p = P(s, 0); at(p, 20); run(s, 5); toss(s, p, 420, -500); const x = p.x; run(s, 60, {}); ok(p.x - x > 4 * T, `${((p.x - x) / T).toFixed(1)} ruter`); ok(p.ground, 'landet'); const y = p.x; run(s, 20); ok(Math.abs(p.x - y) < 4, 'og blir stående'); },
  // ---------- bildet ----------
  'simTick: likt hos vert, gjest og avspilling'() {
    const host = createHost({ name: 'A', char: 1 }, { onRoom() {}, onNote() {} }), sent = []; host.attach({ broadcast: m => sent.push(m), send() {}, save: () => ({}), close() {} }); host.onJoin('g', { name: 'B', char: 2 }); LEVELS.push({ ...LEVELS[15], id: 'x', hint: '' }); host.start(LEVELS.length - 1);
    const real = performance.now.bind(performance); let now = 1000; performance.now = () => now; const guest = createGuest({ onRoom() {}, onNote() {}, onPause() {} }), pb = createPlayback(); guest.attach({ id: 'g', send() {}, close() {} }); let v, w, u, k = 0;
    try { for (let i = 0; i < 200; i++) { now += 1000 / 60; v = host.frame(now).view; for (; k < sent.length; k++) { guest.onMessage(JSON.parse(JSON.stringify(sent[k]))); if (sent[k].type === 'snap') pb.push(JSON.parse(JSON.stringify(sent[k].s)), now); } w = guest.frame(now); u = pb.sample(now); } } finally { performance.now = real; LEVELS.pop(); }
    ok(Math.abs(v.simTick - host.state.tick) <= 1, 'vert ' + v.simTick); for (const q of [w.view.simTick, u.view.simTick]) ok(v.simTick - q > 0 && v.simTick - q < 16, `litt etter: ${q} mot ${v.simTick}`); ok(w.view.tick !== w.view.simTick, 'tick hos gjesten er bare et bildenummer');
  },
  'GLIDE: det som skal gli, glir, og j stopper det'() {
    const s = world(1), a = snapshot(s), b = { ...a, tick: a.tick + 2 }, row = u => ({ id: 'd', type: 'duck', x: 0, y: 0, w: 9, h: 9, st: 0, off: 0, look: 1, u, to: -1 }), g = (u, v, k) => between({ ...a, objects: [row(u)] }, { ...b, objects: [row(v)] }, k).objects[0].u;
    eq(g(10, 20, 0.5), 15, 'jevnt'); eq(g(100, 0, 0.5), 0, 'rundt'); eq(Object.keys(GLIDE).join(), 'hus,duck,klokke,sol,hikk', 'typene');
    const p = a.players[0], q = { ...p, x: p.x + 20 }; eq(between(a, { ...b, players: [q] }, 0.5).players[0].x, p.x + 10, 'går'); eq(between(a, { ...b, players: [{ ...q, j: p.j + 1 }] }, 0.5).players[0].x, p.x + 20, 'flyttet');
    const e = (x, u) => ({ id: 'e0', type: 'echo', x, y: 0, w: 36, h: 40, st: 2, off: 0, who: 'p', u }); eq(between({ ...a, objects: [e(30, 95)] }, { ...b, objects: [e(0, 0)] }, 0.5).objects[0].x, 0, 'reprisen begynner forfra');
  },
  'årsaker: telles for hver verden, og gir titler'() {
    const by = { klem: 4 }, by4 = { h_klem: 1, h_bad: 3 }; eq(IDS4[topCause(by4, IDS4)], 'h_bad', 'verden 4'); eq(topCause(by) >= 0, true, 'verden 2'); eq(topCause(by4), -1, 'blandes ikke'); eq([...CAUSES4].sort().join(), [...IDS4].sort().join(), 'samme ti');
    const t = hotelTitles([{ id: 'a', by4: { h_bad: 5 } }, { id: 'b', by4: { h_bad: 2 } }, { id: 'c', by4: { h_bad: 1 } }, { id: 'd', by4: {} }]); eq([...t.values()].join('|'), 'Badet med klærne på|Kjenner alle putene|Sov seg gjennom det hele|Våken hele natta', 'titler'); eq(evilTitles([{ id: 'a', by }]).get('a'), 'Klemt fra alle kanter', 'verden 2 som før');
  },
  'frø: samme frø gir samme spill, og et annet gir et annet'() { const s = world(1, [], { seed: 5 }), t = world(1, [], { seed: 5 }), u = world(1, [], { seed: 6 }); eq(s.rnd('a'), t.rnd('a'), 'likt'); ok(s.rnd('a') !== u.rnd('a') && s.rnd('a') !== s.rnd('b'), 'ulikt'); let m = 0; for (let i = 0; i < 1000; i++) m += hash(i, 'x') / 1000; ok(m > 0.45 && m < 0.55, 'jevnt fordelt ' + m); },
  'kopien til robotene røres ikke av originalen'() {
    const s = world(3, [...echoes()]); run(s, 100, all(s, RIGHT)); s.mod.die(s, P(s, 1), 'h_bad'); run(s, 60, { p0: RIGHT }); const c = copy(s), a = JSON.stringify(snapshot(c)); run(s, 200, { p0: LEFT }); eq(JSON.stringify(snapshot(c)), a, 'uendret'); const d = copy(s); run(d, 100, { p0: RIGHT }); run(s, 100, { p0: RIGHT }); eq(JSON.stringify(snapshot(d)), JSON.stringify(snapshot(s)), 'og spiller likt videre');
  },
  // ---------- verten ----------
  'vert: hint én gang, hotellets fire linjer, demo, og alt huskes'() {
    let saved = null; const notes = [], rooms = [], mkHost = (from) => { const h = createHost({ name: 'A', char: 1 }, { onRoom: r => rooms.push(r), onNote: t => notes.push(t), onSave: v => { saved = JSON.parse(JSON.stringify(v)); }, saved: from }); h.attach({ broadcast() {}, send() {}, save: () => ({}), close() {} }); return h; };
    const h = mkHost(null), first = 15; h.onJoin('g', { name: 'B', char: 2 }); h.start(first); eq(rooms.at(-1).tip, true, 'hintet vises'); let now = 1000; const sec = n => { for (let i = 0; i < n * 60; i++) { now += 1000 / 60; h.frame(now); } }; h.frame(now);
    const kill = n => { for (let i = 0; i < n; i++) { const p = h.state.players[0]; p.away = 0; h.state.mod.die(h.state, p, 'h_bad'); h.state.pend.push(...h.state.events.splice(0)); sec(1 / 30); } }; sec(0.1); kill(10); sec(0.1); eq(notes.filter(t => t.startsWith('Så hyggelig')).length, 0, 'ikke mens hintet står der'); sec(12); kill(1); sec(0.1); const said = notes.filter(t => t.startsWith('Så hyggelig')); eq(said.length, 1, 'sagt én gang'); kill(12); eq(notes.filter(t => t.startsWith('Så hyggelig')).length, 1, 'og ikke igjen');
    ok(h.view.players[0].top >= 0, 'top i bildet'); h.restart(); eq(rooms.at(-1).tip, false, 'ikke på nytt'); const seed = h.state.seed;
    const k = mkHost(saved); k.start(null); eq(k.state.seed, seed, 'samme frø etter ny lasting'); eq(k.state.level, first, 'samme brett'); eq(rooms.at(-1).tip, false, 'hintet er sagt'); eq(saved.game.said.join(), '10', 'linja er sagt'); eq(k.state.tick < 5, true, 'fra begynnelsen');
    k.frame(now); let on = 0, was = -1; for (let i = 0; i < 60 * 200; i++) { now += 1000 / 60; if (i % 100 === 0) k.input({ left: true, right: false, jump: false }); if (i % 100 === 5) k.input({ left: false, right: false, jump: false }); const v = k.frame(now).view; if (v.demo[0] >= 0 && was < 0) on++; was = v.demo[0]; } eq(on, 2, 'høyst to ganger av seg selv'); k.onMessage('g', { type: 'demo' }); ok(k.state.demo.i >= 0, 'spørsmålstegnet viser den med en gang'); eq(k.enough, false, 'ikke nok ennå');
    const kilo = k.state.level; k.skip(); eq(k.state.level, kilo + 1, 'hoppet over'); eq(notes.filter(t => t.includes('hoppet over')).length, 0, 'uten et ord');
  },
};
Object.assign(tests, (await import('./hotel-ting.mjs')).default({ world, ok, eq, at, run, P, obj, heard, all, hit, mk, RIGHT, LEFT, JUMP }));

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) {
  let bad = 0; const want = process.argv[2];
  for (const [name, f] of Object.entries(tests)) {
    if (want && !name.includes(want)) continue;
    const t = performance.now(); let text = '', fine = true;
    try { text = await f() || ''; } catch (e) { fine = false; text = e instanceof Fail ? e.message : e.stack; bad++; }
    console.log(`${fine ? 'ok  ' : 'FEIL'} ${name}  (${(performance.now() - t).toFixed(0)} ms) ${text}`);
  }
  console.log(bad ? `${bad} feil` : 'alt i orden');
  process.exit(bad ? 1 : 0);
}
void types; void brick; void thin; void choco; void activeBed; void HOTEL; void bjelle; void wait; void chase; void rist; void rollingBed; void spot; void point; void TEAL; void play4; void rng;
