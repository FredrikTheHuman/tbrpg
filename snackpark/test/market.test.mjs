// Verden 3: hver regel, på små brett som lages her.
//   node snackpark/test/market.test.mjs            alt
//   node snackpark/test/market.test.mjs nudel      bare én
//   SNACK_BEFORE=<mappe med en eldre js/> node snackpark/test/market.test.mjs uendret      verden 1 og 2, bilde for bilde mot den
import { createState, step, addPlayer, removePlayer, snapshot } from '../js/sim.js';
import { LEVELS } from '../js/levels.js';
import { WORLD3 } from '../js/world3.js';
import { SIZES, noodlePath } from '../js/market.js';
import { between } from '../js/playback.js';
import { passes } from '../js/folk.js';
import { readFileSync } from 'node:fs';
import * as K from '../js/w3/kit.js';
import { copy } from './bots2.mjs';

const { T, ground, brick, thin, choco, cp, key, door, area, button, gate, belt, pad, crumble, spikes, block, pan, hook, lykt, stone, noren, lantern, dorayaki, konpeito, tea, lid, plate, ride, drum, show, nowhere, count, RED, TEAL } = K;
class Fail extends Error {}
const ok = (c, m) => { if (!c) throw new Fail(m); };
const eq = (a, b, m) => ok(a === b, `${m}: ventet ${b}, fikk ${a}`);
const mk = n => Array.from({ length: n }, (_, i) => ({ id: 'p' + i, name: 'Snack ' + i, char: i % 12 }));
const hit = (a, b) => Math.min(a.x + a.w, b.x + b.w) > Math.max(a.x, b.x) && Math.min(a.y + a.h, b.y + b.h) > Math.max(a.y, b.y);
const live = s => s.players.filter(p => !p.done), obj = (s, id) => s.objects.find(o => o.id === id), P = (s, i) => s.players.find(p => p.id === 'p' + i);
const at = (p, x, y = 11) => Object.assign(p, { x: Math.round(x * T - p.w / 2), y: Math.round(y * T) - p.h, vx: 0, vy: 0, rx: 0, ry: 0 });
const rng = seed => { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
const RIGHT = { right: true }, LEFT = { left: true }, JUMP = { jump: true };

// Et brett med flat grunn på rute 11, og det testen legger på det. Start i 0-10, siste område fra 50.
function world(n, objects = [], { solo, w = 60, h = 20, solids, cps, ...more } = {}) {
  LEVELS.push({ id: 'test', name: 'test', hint: '', world: 3, market: true, width: w * T, height: h * T, build: k => ({
    solids: solids || [ground(0, 11, w, h)], objects: typeof objects === 'function' ? objects(k) : objects, key: key(55, 11), door: door(57, 11), checkpoints: cps || [cp(3, 11, 0, 10), cp(52, 11, 50, 60)], ...more }) });
  return createState(LEVELS.length - 1, mk(n), { solo });
}
const pit = [ground(0, 11, 20, 20), ground(30, 11, 30, 20)];
// To kan bare være inni hverandre når den ene sover (se sovende), eller nettopp har våknet og ikke er kommet fri ennå.
const MIXED = new WeakMap();
function apart(s, a, b, w) {
  const m = MIXED.get(s) || new Set(), k = a.id + ' ' + b.id; MIXED.set(s, m);
  if (!hit(a, b)) { m.delete(k); return; }
  if (a.ghost || b.ghost) m.add(k);
  ok(m.has(k), `${w} t${s.tick} ${a.id} (${a.x},${a.y}) inni ${b.id} (${b.x},${b.y})`);
}
function sane(s, w = '') {
  const ps = live(s);
  ps.forEach((p, i) => {
    for (const k of ['x', 'y', 'vx', 'vy']) ok(Number.isFinite(p[k]), `${w} t${s.tick} ${p.id}.${k}=${p[k]}`);
    ok(Number.isInteger(p.x) && Number.isInteger(p.y), `${w} t${s.tick} ${p.id} har brøk: ${p.x},${p.y}`);
    if (p.fly || p.ride) return;           // setene er sjekket for seg, og kan ligge over en som er på vei om bord
    ok(p.x >= 0 && p.x + p.w <= s.width && p.y <= s.height + 40, `${w} t${s.tick} ${p.id} utenfor ${p.x},${p.y}`);
    ok(Math.abs(p.vx) <= 1000 && Math.abs(p.vy) <= 1000, `${w} t${s.tick} ${p.id} eksploderte ${p.vx},${p.vy}`);
    for (const r of s.walls) ok(!hit(p, r) || passes(r, p), `${w} t${s.tick} ${p.id} (${p.x},${p.y} ${p.w}x${p.h}) inni ${r.id || r.kind}`);
    for (let j = i + 1; j < ps.length; j++) if (!ps[j].ride) apart(s, p, ps[j], w);
  });
  const seats = ps.filter(p => p.ride), full = s.walls.filter(o => o.type !== 'gate'); if (s.objects.some(o => o.type === 'ride' && o.m.a === 2)) seats.forEach((p, i) => { ok(!full.some(o => hit(p, o)), `${w} t${s.tick} setet til ${p.id} er inni noe`); for (const q of seats.slice(i + 1)) ok(!hit(p, q), `${w} t${s.tick} to i samme sete`); });
  for (const o of s.objects) ok(Number.isInteger(o.x) && Number.isInteger(o.y), `${w} ${o.id} har brøk: ${o.x},${o.y}`);
  ok(!s.key || s.key.holder === null ? !s.players.some(p => p.hasKey) : s.players.filter(p => p.hasKey && p.id === s.key.holder).length === 1, `${w} t${s.tick} nøkkelen har feil eier`);
}
// Kjør ticks tikk. inp: tikk -> { nr: trykk }. Samler hendelser, stopper når until er sann.
function run(s, ticks, inp = () => ({}), until) {
  const out = [];
  for (let i = 0; i < ticks; i++) { step(s, Object.fromEntries(Object.entries(inp(i)).map(([k, v]) => ['p' + k, v]))); sane(s); out.push(...s.events.map(e => ({ ...e, t: i }))); if (until && until()) break; }
  return out;
}
const all = (s, i) => Object.fromEntries(s.players.map(p => [p.id.slice(1), i]));
const N = { noodle: { len: 150 } };
// Tilfeldige trykk som ligner folk: går et stykke, hopper av og til, står litt
function fingers(r, right = 0.6) { const hold = {}; return s => Object.fromEntries(s.players.map(p => { const h = hold[p.id] ||= { t: 0, d: 0, j: 0 }; if (h.t-- <= 0) { h.t = 5 + r() * 70 | 0; h.d = r() < right ? 1 : r() < 0.5 ? -1 : 0; } if (h.j-- <= 0) h.j = r() < 0.05 ? 25 : 0; return [p.id, { left: h.d < 0, right: h.d > 0, jump: h.j > 0 }]; })); }

const tests = {
  nudel() {
    // En pendel: like lang tid hver gang, dør sakte ut, og styres av den som henger
    let s = world(2, [hook('h', 25, 8)], { solids: pit, ...N }); at(P(s, 0), 25, 8.9); at(P(s, 1), 26.5, 11.5);
    const xs = [], c = 25 * T - 18; run(s, 480, () => ({ 0: JUMP }), () => { xs.push(P(s, 1).x); return false; });
    eq(P(s, 0).hook, 'h', 'henger i kroken'); const cross = xs.flatMap((x, i) => (i && (xs[i - 1] - c) * (x - c) < 0 ? [i] : [])), half = cross.slice(1).map((t, i) => t - cross[i]);
    ok(half.length > 3 && Math.max(...half) - Math.min(...half) <= 2 && half[0] > 50 && half[0] < 75, 'ujevn sving ' + half); ok(Math.max(...xs.slice(-120)) - c > 30, 'svingen dør for fort');
    let far = 0; run(s, 240, () => { const v = P(s, 1).vx; return { 0: JUMP, 1: v >= 0 ? RIGHT : LEFT }; }, () => { far = Math.max(far, Math.abs(P(s, 1).x - c)); return false; }); ok(far > 130, 'kan ikke ta fart: ' + far);
    // En på kanten holder to, og haler dem opp ved å gå
    const up = [1, 2].map(k => { s = world(k + 1, [], { solids: pit, ...N }); at(P(s, 0), 19); for (let i = 1; i <= k; i++) at(P(s, i), 20.45, 9.6 + 3.7 * i); run(s, 180); ok(!P(s, 1).sup && s.deathsTotal === 0 && P(s, 0).sup, k + ' ble ikke holdt'); const y = P(s, 1).y; run(s, 60); ok(Math.abs(P(s, 1).y - y) <= 1, 'siger'); let t = 0; run(s, 300, () => ({ 0: LEFT }), () => { t++; return live(s).every(p => p.sup); }); ok(live(s).every(p => p.sup) && !s.deathsTotal, k + ' ble ikke halt opp'); return t; });
    // Én tosk som løper utfor, blir hengende hos den som holder igjen. Tre på en gang er for mye for én
    s = world(2, [], { solids: pit, ...N }); at(P(s, 0), 19.4); at(P(s, 1), 18.1); run(s, 200, () => ({ 0: RIGHT })); eq(s.deathsTotal, 0, 'tosken falt');
    s = world(4, [], { solids: pit, ...N }); at(P(s, 3), 19.2); for (let i = 0; i < 3; i++) at(P(s, i), 20.45, 20.6 - 3.7 * i); s.links = []; run(s, 200); ok(s.deathsTotal > 0, 'én holdt tre');
    // Den som henger, kan rykke seg opp litt, men bare når kjeden er festet
    s = world(2, [], { solids: pit, ...N }); at(P(s, 0), 19); at(P(s, 1), 20.45, 13.3); run(s, 90); const y0 = P(s, 1).y; let top = y0; run(s, 30, i => ({ 1: i < 4 ? JUMP : {} }), () => { top = Math.min(top, P(s, 1).y); return false; }); ok(y0 - top > 20 && y0 - top < 70, 'rykk ' + (y0 - top));
    // Ti rett ned fra en krok henger helt stille
    s = world(10, [hook('h', 25, 8)], { solids: pit, h: 60, ...N }); s.players.forEach((p, i) => at(p, 25, 8.9 + 3 * i)); run(s, 600, () => ({ 0: JUMP })); const still = s.players.map(p => p.x + ',' + p.y).join(' '); run(s, 200, () => ({ 0: JUMP }), () => { eq(s.players.map(p => p.x + ',' + p.y).join(' '), still, 'dirrer'); return false; }); ok(s.links.every(l => l.len < 155), 'strekker seg ' + s.links.map(l => l.len.toFixed(0)));
    // Ti går, hopper og står: ingen blir igjen, og ingen faller i et vanlig hull
    s = world(10, [], { solids: [ground(0, 11, 14, 20), ground(16.5, 11, 44, 20)], ...N }); s.players.forEach((p, i) => at(p, 11.5 - 1.1 * i)); run(s, 700, () => Object.fromEntries(s.players.map((p, i) => [i, { right: true, jump: p.x > 12.6 * T && p.x < 14 * T }])), () => s.players.every(p => p.x > 18 * T)); ok(s.players.every(p => p.x > 18 * T) && !s.deathsTotal, 'kom ikke over');
    // En som sover, blir dratt med. En som går mot, blir ikke det
    s = world(3, [], N); s.players.forEach((p, i) => at(p, 20 - 1.2 * i)); run(s, 180, () => ({ 0: RIGHT })); ok(P(s, 2).x > 25 * T, 'dro ikke med seg de sovende'); s = world(2, [], N); at(P(s, 0), 20); at(P(s, 1), 18); run(s, 180, () => ({ 0: RIGHT, 1: LEFT })); ok(Math.abs(P(s, 0).x + P(s, 1).x - 38 * T + 36) < 60, 'dragkampen er skjev');
    // Over en mur: snora går rundt hjørnene, og de balanserer
    s = world(2, [], { solids: [ground(0, 18, 60, 20), brick(20, 11, 1, 7)], ...N }); at(P(s, 0), 19.5, 11.7); at(P(s, 1), 21.5, 11.7); run(s, 200); ok(!P(s, 0).sup && !P(s, 1).sup && s.links[0].len < 153, 'balanserer ikke'); eq(noodlePath(s.walls, { x: 780, y: 480 }, { x: 860, y: 480 }, 150).length, 2, 'to hjørner');
    return `sving ${(half[0] * 2 / 60).toFixed(1)} s, haler opp én på ${up[0]} tikk og to på ${up[1]}`;
  },

  loesSnor() {
    // Den som faller, tar ikke med seg flere enn fysikken gjør, og snora er løs til man er sammen igjen
    let s = world(3, [], { solids: pit, cps: [cp(3, 11, 0, 12), cp(16, 11, 12, 20), cp(33, 11, 30, 60)], ...N }); s.players.forEach((p, i) => at(p, 17 - i)); run(s, 5); P(s, 0).y = 900; run(s, 2); eq(s.deathsTotal, 1, 'bare den som falt'); eq(P(s, 0).cp, 1, 'ved vennene'); ok(s.links[0].loose, 'løs'); eq(snapshot(s).tie, '20', 'tie'); run(s, 60); ok(!s.links[0].loose, 'fester seg igjen');
    // Er begge naboene kommet over, kommer man etter. Er bare den ene det, starter man der man var
    at(P(s, 0), 34); at(P(s, 1), 31.4); run(s, 30); eq([0, 1, 2].map(i => P(s, i).cp).join(), '2,2,1', 'sjekkpunkter'); P(s, 2).y = 900; run(s, 2); eq(P(s, 2).cp, 2, 'den siste ble ikke hentet');
    at(P(s, 1), 25, 13); P(s, 1).cp = 1; at(P(s, 2), 15); P(s, 2).cp = 1; run(s, 200); eq(P(s, 1).cp, 1, 'den midterste skal ikke hentes når den bakerste er igjen');
    // Noen i midten går, og en ny kommer bakerst
    s = world(5, [], N); run(s, 60); removePlayer(s, 'p2'); run(s, 60); eq(s.links.map(l => l.a + l.b).join(), 'p0p1,p1p3,p3p4', 'kjeden'); addPlayer(s, { id: 'p9', name: 'Ny', char: 9 }); run(s, 60); eq(s.links.length, 4, 'den nye'); eq(s.links.at(-1).b, 'p9', 'bakerst');
    // Porten klemmer ikke snora
    s = world(3, [button('b', RED, 5, 11), gate('g', RED, 12, 0, 1, 11)], N); at(P(s, 2), 5); at(P(s, 0), 14.2); at(P(s, 1), 11.4); obj(s, 'g').on = true; s.walls = s.walls.filter(w => w.id !== 'g'); run(s, 40); at(P(s, 2), 8); run(s, 60); ok(obj(s, 'g').on, 'lukket seg på snora'); at(P(s, 1), 17); at(P(s, 0), 19); at(P(s, 2), 14); run(s, 60); ok(!obj(s, 'g').on, 'lukker seg når alle er forbi');
    // Alene er det ingen snor
    s = world(1, [], N); run(s, 60, () => ({ 0: RIGHT })); eq(s.links.length, 0, 'alene'); ok(P(s, 0).x > 6 * T, 'går');
    return '';
  },

  krok() {
    let s = world(2, [hook('h', 10, 8.6)]), p = P(s, 0); at(p, 9.2); at(P(s, 1), 20); run(s, 60, i => ({ 0: { jump: i > 2, right: i < 14 } })); eq(p.hook, 'h', 'hopp og hold'); const y = p.y; run(s, 120, () => ({ 0: JUMP })); eq(p.y, y, 'henger stille'); run(s, 40); eq(p.hook, '', 'slapp'); ok(p.sup, 'landet'); eq(obj(s, 'h').who, '', 'ledig igjen');
    // Når man øver alene, henger den man ikke styrer
    s = world(2, [hook('h', 10, 8.6)], { solo: true }); p = P(s, 0); at(p, 9.2); at(P(s, 1), 20); run(s, 60, i => ({ 0: { jump: i > 2, right: i < 14 } })); run(s, 60, () => ({ 1: {} })); eq(p.hook, 'h', 'henger mens man bytter'); run(s, 30, () => ({ 0: {} })); eq(p.hook, '', 'slipper når man styrer den igjen');
    s = world(2, [hook('h', 10, 8.6)]); at(P(s, 0), 9.2); at(P(s, 1), 20); run(s, 60, i => ({ 0: { jump: i > 2, right: i < 14 } })); removePlayer(s, 'p0'); at(P(s, 1), 9.2); run(s, 60, i => ({ 1: { jump: i > 2, right: i < 14 } })); eq(P(s, 1).hook, 'h', 'kroken ble ledig da den andre gikk');
    return '';
  },

  ansikter() {
    // Alle får sin, naboer har ulike eiere, og ingen mangler en eier når folk går og kommer
    for (let n = 1; n <= 10; n++) for (const k of [3, 10, 14]) {
      const s = world(n, Array.from({ length: k }, (_, i) => lykt('l' + i, RED, i, 12 + 2 * i, 9))), own = () => Array.from({ length: k }, (_, i) => obj(s, 'l' + i).who); run(s, 2);
      const a = own(), c = s.players.map(p => a.filter(w => w === p.id).length); ok(a.every(w => s.players.some(p => p.id === w)), 'uten eier'); ok(Math.max(...c) - Math.min(...c) <= 1, `skjevt n=${n} k=${k}: ${c}`); if (n > 1) ok(a.every((w, i) => !i || w !== a[i - 1]), `naboer med samme eier n=${n}: ${a}`);
      if (n > 1) { removePlayer(s, 'p0'); run(s, 1); const b = own(); ok(b.every(w => w !== 'p0' && s.players.some(p => p.id === w)), 'eieren er borte'); ok(b.every((w, i) => a[i] === 'p0' || w === a[i]), 'de andre skulle beholde sine'); }
      addPlayer(s, { id: 'ny', name: 'Ny', char: 11 }); run(s, 1); if (k >= s.players.length) ok(own().includes('ny'), `den nye fikk ingen n=${n} k=${k}`);
      if (s.players.length > 1) { s.players[0].done = true; run(s, 1); ok(own().every(w => w !== s.players[0].id), 'den som er i mål, eier noe'); }
    }
    // Bare eieren tenner lykta, og går gjennom forhenget og står på steinen
    const make = () => [lykt('l', RED, 0, 14, 11, { latch: true }), noren('n', 1, 20, 11, 11), stone('s', 24, 9, 3, { face: 0 }), gate('g', RED, 40, 0, 1, 11)];
    let s = world(2, make); run(s, 1); const a = s.players.find(p => p.id === obj(s, 'l').who), b = s.players.find(p => p !== a); eq(obj(s, 'n').who, b.id, 'forhenget');
    at(b, 14); run(s, 5); ok(!obj(s, 'l').on, 'feil snack'); at(b, 16); at(a, 14); run(s, 5); ok(obj(s, 'l').latched && obj(s, 'g').on, 'riktig snack');
    at(a, 19); run(s, 60, () => ({ [a.id[1]]: RIGHT })); ok(a.x + a.w <= 20 * T, 'gikk gjennom et fremmed forheng'); at(a, 17); at(b, 19); run(s, 60, () => ({ [b.id[1]]: RIGHT })); ok(b.x > 20.5 * T, 'kom ikke gjennom sitt eget');
    at(b, 25.5, 8); at(a, 30); run(s, 60); ok(b.sup && b.y === 11 * T - 40, 'sto på en fremmed stein'); at(b, 30); at(a, 25.5, 8); run(s, 60); eq(a.y, 9 * T - 40, 'sto ikke på sin egen');
    const q = snapshot(s).objects; eq(q.find(o => o.id === 'l').who, a.id, 'who i bildet'); eq(q.find(o => o.id === 'l').skin, 'lykt', 'utseende');
    // Den som sovner, mister ansvaret etter noen sekunder. Den som våkner, får noe igjen
    s = world(3, [0, 1, 2].map(i => lykt('l' + i, RED, i, 12 + 2 * i, 9))); const wave = who => i => Object.fromEntries(who.map(k => [k, i % 60 < 3 ? RIGHT : i % 60 > 56 ? LEFT : {}])); run(s, 440, wave([0, 1])); ok([0, 1, 2].some(i => obj(s, 'l' + i).who === 'p2'), 'tatt for tidlig'); run(s, 120, wave([0, 1])); ok(![0, 1, 2].some(i => obj(s, 'l' + i).who === 'p2'), 'sover og eier'); run(s, 30, wave([0, 1, 2])); ok([0, 1, 2].some(i => obj(s, 'l' + i).who === 'p2'), 'våknet uten å få noe');
    s = world(2, [0, 1].map(i => lykt('l' + i, RED, i, 12 + 2 * i, 9)), { solo: true }); run(s, 2500, () => ({ 0: {} })); ok(['l0', 'l1'].some(i => obj(s, i).who === 'p1'), 'den som øver alene, sover ikke');
    // can: bare den som kan komme dit
    s = world(2, [lykt('l', RED, 0, 30, 9)], { faces: { 0: { can: p => p.x > 20 * T } } }); const own = s.slots[0].k; s.faces[own] = undefined; at(P(s, 1), 25); run(s, 70); eq(obj(s, 'l').who, 'p1', 'can');
    // Og er den alt gitt til en som står langt bak, går den videre når en annen er framme
    s = world(2, [lykt('l', RED, 0, 30, 9)], { faces: { 0: { can: p => p.x > 20 * T } } }); eq(obj(s, 'l').who || s.faces[s.slots[0].k].id, 'p0', 'delt ut fra starten'); at(P(s, 1), 25); run(s, 330); eq(obj(s, 'l').who, 'p1', 'gikk ikke videre');
    return '';
  },

  moerket() {
    const make = [lantern('L', 8, 11), stone('s', 24, 9, 1.5, { lit: true })];
    let s = world(3, make), L = obj(s, 'L'); [6, 5, 4].forEach((x, i) => at(P(s, i), x)); run(s, 60, () => ({ 0: RIGHT }), () => L.who); eq(L.who, 'p0', 'plukket opp');
    at(P(s, 0), 12); at(P(s, 1), 10); run(s, 50); run(s, 60, () => ({ 1: RIGHT }), () => L.who !== 'p0'); eq(L.who, 'p1', 'gitt videre'); run(s, 200, () => ({ 1: RIGHT, 0: LEFT })); eq(L.who, 'p1', 'spretter fram og tilbake'); run(s, 30, () => ({ 1: LEFT })); run(s, 60, () => ({ 1: RIGHT })); eq(L.who, 'p0', 'ny berøring gir den tilbake');
    // Steinen finnes bare i lyset, og blir borte med et lite varsel
    eq(obj(s, 's').st, 0, 'mørkt'); at(P(s, 0), 22); run(s, 3); eq(obj(s, 's').st, 2, 'lyst'); at(P(s, 2), 24.7, 9); run(s, 20); ok(P(s, 2).sup === obj(s, 's'), 'står på den'); at(P(s, 0), 31); run(s, 5); eq(obj(s, 's').st, 1, 'varsler'); ok(P(s, 2).sup, 'falt for tidlig'); run(s, 60); eq(P(s, 2).y, 11 * T - 40, 'falt ned');
    s.players.forEach(p => { p.nap = 0; }); removePlayer(s, 'p0'); run(s, 2); eq(obj(s, 'L').who, 'p2', 'den nærmeste tok over'); s.players.forEach(p => { p.done = true; }); step(s, {}); eq(s.status, 'won', 'vunnet');
    // Sovner den som bærer lykta, går den til en våken, også over et hull
    s = world(2, make); L = obj(s, 'L'); at(P(s, 0), 8); run(s, 5); eq(L.who, 'p0', 'bæreren'); at(P(s, 0), 40); at(P(s, 1), 12); const wag = i => ({ 1: i % 60 < 3 ? RIGHT : i % 60 > 56 ? LEFT : {} }); run(s, 300, wag); eq(L.who, 'p0', 'tatt for tidlig'); run(s, 80, wag); eq(L.who, 'p1', 'lykta ble hos den som sover');
    // En tent lampe lyser også
    s = world(1, [lykt('l', RED, 0, 14, 11, { latch: true, light: 200 }), stone('s', 16, 9, 2, { lit: true })]); eq(obj(s, 's').st, 0, 'mørkt'); at(P(s, 0), 14); run(s, 5); eq(obj(s, 's').st, 2, 'lampa');
    return '';
  },

  storOgLiten() {
    let s = world(2, [dorayaki('d', 8, 11), konpeito('k', 14, 11), tea('t', 20, 11)]), p = P(s, 0); at(P(s, 1), 2); at(p, 8); let ev = run(s, 3); eq(p.size, 1, 'stor'); eq(p.w + 'x' + p.h, '64x72', 'mål'); eq(p.y + p.h, 440, 'står på gulvet'); ok(ev.some(e => e.type === 'nam' && e.who === 'p0') && ev.some(e => e.type === 'stor'), 'hendelser'); eq(snapshot(s).players[0].w, 64, 'i bildet');
    at(p, 14); run(s, 3); eq(p.w + 'x' + p.h, '20x22', 'liten'); at(p, 20); run(s, 3); eq(p.w + 'x' + p.h, '36x40', 'vanlig'); at(p, 8); run(s, 80); p.y = 900; run(s, 2); eq(p.size, 0, 'fallet nullstiller'); ok(p.y === 400, 'plass');
    // Vokser først når det er plass: i en lav gang venter det, og så skjer det
    s = world(1, [dorayaki('d', 12, 11)], { solids: [ground(0, 11, 60, 20), brick(10, 0, 5, 9.8)] }); p = P(s, 0); at(p, 11); run(s, 40, () => ({ 0: RIGHT })); ok(p.size === 0 && p.grow === 1 && snapshot(s).players[0].grow, 'venter'); run(s, 60, () => ({ 0: RIGHT })); eq(p.size, 1, 'vokste ute'); run(s, 200, () => ({ 0: LEFT })); ok(p.x >= 15 * T, 'kom inn i gangen');
    // Trangt mellom vegger og med folk på hodet: løfter dem, og sitter aldri fast
    s = world(3, [dorayaki('d', 12, 11)], { solids: [ground(0, 11, 60, 20), brick(10, 5, 1.2, 6), brick(13, 5, 1, 6)] }); at(P(s, 2), 2); at(P(s, 0), 11.8); at(P(s, 1), 11.8, 10); run(s, 90, i => ({ 0: i < 20 ? RIGHT : {} })); eq(P(s, 0).size, 1, 'vokste'); ok(P(s, 1).y + P(s, 1).h === P(s, 0).y, 'vennen på hodet');
    s = world(3, [dorayaki('d', 12, 11)], { solids: [ground(0, 11, 60, 20), brick(10, 5, 1, 6), brick(12.4, 5, 1, 6)] }); at(P(s, 0), 11.7); run(s, 60); eq(P(s, 0).size, 0, 'for trangt'); eq(P(s, 0).grow, 1, 'venter fortsatt');
    // Vekt: plata, lokket og hodene
    s = world(3, [dorayaki('d', 5, 11), konpeito('k', 8, 11), plate('v', RED, 14, 11, 3, 3), gate('g', RED, 40, 0, 1, 11), lid('l', 24, 11, 4, 0.5)], { solids: [ground(0, 11, 24, 20), ground(28, 11, 32, 20), ground(24, 14, 4, 20)] }); const [a, b, c] = s.players; at(a, 14.6); at(b, 15.8); run(s, 5); eq(obj(s, 'v').have, 2, 'to vanlige'); ok(!obj(s, 'v').on, 'ikke nok'); at(c, 14.6, 10); run(s, 5); ok(obj(s, 'v').on && obj(s, 'g').on, 'tre, også på hodet'); at(b, 8); at(c, 30); run(s, 5); at(b, 15.8); run(s, 5); eq(obj(s, 'v').have, 1, 'den lille veier ingenting');
    at(b, 26); at(a, 25); run(s, 30); ok(obj(s, 'l').wall, 'lokket holder to'); at(b, 44); at(a, 5); run(s, 4); eq(a.size, 1, 'stor'); at(a, 26); ev = run(s, 60); ok(!obj(s, 'l').wall && ev.some(e => e.type === 'knekk'), 'lokket røk'); eq(a.y + a.h, 14 * T, 'falt gjennom'); eq(obj(s, 'l').st, 3, 'ferdig');
    // Hopp: den store bærer uten å merke det, den lille tynger ingen, og en vanlig med en vanlig på hodet hopper lavt som før
    const high = (lo, hi) => { const q = world(2, [dorayaki('d', 5, 11), konpeito('k', 8, 11)]), [u, v] = q.players, make = (z, r) => { if (r) { at(z, r > 0 ? 5 : 8); run(q, 3); } }; at(v, 30); make(u, lo); at(u, 20); make(v, hi); at(v, 20, 11 - u.h / T); run(q, 10); const y = u.y; let m = y; run(q, 50, i => ({ 0: i < 3 ? JUMP : {} }), () => { m = Math.min(m, u.y); return false; }); return y - m; };
    const H = [high(0, 0), high(0, -1), high(1, 0), high(-1, 0)]; ok(H[0] > 45 && H[0] < 60 && H[1] > 85 && H[2] > 70 && H[3] < 30, 'hopp ' + H);
    // Kaka: den store dytter som tre, den lille ikke i det hele tatt
    s = world(3, [dorayaki('d', 5, 11), konpeito('k', 8, 11), block('b', 14, 11, 3, 10, 30, () => 3)]); at(P(s, 1), 40); at(P(s, 2), 44); at(P(s, 0), 13); run(s, 60, () => ({ 0: RIGHT })); eq(obj(s, 'b').x, 560, 'en vanlig'); at(P(s, 0), 5); run(s, 3); at(P(s, 0), 12); run(s, 90, () => ({ 0: RIGHT })); ok(obj(s, 'b').x > 580, 'den store'); at(P(s, 0), 25, 8); at(P(s, 1), 8); run(s, 3); at(P(s, 1), 12); const x = obj(s, 'b').x; run(s, 90, () => ({ 1: RIGHT })); eq(obj(s, 'b').x, x, 'den lille');
    // Bare så mange store på en gang
    s = world(2, [dorayaki('d', 5, 11, { max: 1, back: 20 })]); at(P(s, 1), 9); s.players.forEach(p => { p.grow = null; }); at(P(s, 0), 5); run(s, 5); at(P(s, 0), 12); run(s, 30); at(P(s, 1), 5); run(s, 5); eq(P(s, 0).size + ',' + P(s, 1).size, '0,1', 'max');
    // Vekta teller vekt
    s = world(3, [dorayaki('d', 5, 11), pan('v1', 'v2', 20, 9, 4, 1), pan('v2', 'v1', 26, 9, 4, 1)], { h: 24, solids: [ground(0, 11, 19, 24), ground(19, 20, 41, 24)] }); at(P(s, 1), 9); at(P(s, 2), 11); at(P(s, 0), 5); run(s, 3); at(P(s, 0), 22, 9); at(P(s, 1), 27, 9); at(P(s, 2), 29, 9); run(s, 10); eq(obj(s, 'v1').have + ',' + obj(s, 'v2').have, '3,2', 'vekta');
    return `hopp med en venn på hodet: vanlig ${H[0]}, liten på hodet ${H[1]}, stor ${H[2]}, liten under ${H[3]} px`;
  },

  doningen() {
    const make = (more = {}) => [ride('b', 6, 11, 5.5, 5.5, { inside: true, stop: area(50, 5, 6, 7), ...more })];
    // Alle kommer om bord, også den som sover, og alle jobbene er gjort uansett hvor mange som er med
    for (let n = 1; n <= 10; n++) {
      const s = world(n, make({ turn: 200 })), o = obj(s, 'b'), had = s.players.map(() => new Set()); at(P(s, 0), 8); let t = 0; run(s, 400, () => ({ 0: t++ % 50 < 5 ? RIGHT : {} }), () => o.m.a === 2); ok(o.m.a === 2 && s.players.every(p => p.ride === 'b'), `n=${n} kom ikke av gårde`);
      for (let i = 0; i < 800; i++) { step(s, Object.fromEntries(s.players.map((p, k) => [p.id, { jump: (i + k * 7) % 90 === 0 }]))); sane(s, 'n=' + n); s.players.forEach((p, k) => p.job.split(' ').forEach(j => j && had[k].add(j))); for (const j of ['right', 'left', 'jump']) ok(s.players.some(p => p.job.split(' ').includes(j)), `n=${n} ingen har ${j}`); }
      ok(had.every(h => h.size === 3), `n=${n} noen fikk ikke prøve alt: ${had.map(h => h.size)}`);
    }
    // En som sover, har aldri en jobb de andre venter på
    let s = world(3, make({ wait: 5 })), o = obj(s, 'b'); at(P(s, 0), 8); run(s, 700, i => ({ 0: i % 40 < 3 ? RIGHT : {}, 1: i % 40 < 3 ? RIGHT : {} })); eq(P(s, 2).job, '', 'sovende med jobb'); eq([...P(s, 0).job.split(' '), ...P(s, 1).job.split(' ')].sort().join(), 'jump,left,right', 'de våkne deler');
    // Stemmer: to mot én går framover, sakte. Hopp krever halvparten, men ikke i samme tikk
    s = world(3, make({ wait: 5, mode: 'vote' })); o = obj(s, 'b'); at(P(s, 0), 8); run(s, 10); run(s, 90, () => ({ 0: RIGHT, 1: RIGHT, 2: LEFT })); ok(o.m.vx > 60 && o.m.vx < 110, 'to mot én ' + o.m.vx); eq(snapshot(s).objects[0].lean, 33, 'lean'); run(s, 120); eq(o.m.vx, 0, 'ruller ut'); run(s, 60, i => ({ 0: i === 5 ? JUMP : {} })); ok(o.on, 'én av tre holdt'); let up = false; run(s, 60, i => ({ 0: i === 5 ? JUMP : {}, 1: i === 25 ? JUMP : {} }), () => { up ||= !o.on; return false; }); ok(up, 'to av tre med 20 tikk mellom');
    // Reaksjon og fart
    s = world(1, make({ wait: 5 })); o = obj(s, 'b'); at(P(s, 0), 8); run(s, 10); let t = 0; run(s, 200, () => ({ 0: RIGHT }), () => { t++; return o.m.vx > 230; }); ok(t < 32, 'treg ' + t); const x0 = o.x; run(s, 200, () => ({}), () => o.m.vx === 0); const slide = o.x - x0; ok(slide > 60 && slide < 220, 'glir ' + slide); let top = o.y; run(s, 80, i => ({ 0: i === 0 ? { jump: true } : {} }), () => { top = Math.min(top, o.y); return false; }); const high = 11 * T - o.h - top; ok(high > 150 && high < 210, 'hopper ' + high);
    // Ruller over små kanter, stanger mot høye, ruller utfor stup, og prøver igjen fra siste sted den sto støtt
    s = world(2, make({ wait: 5 }), { solids: [ground(0, 11, 16, 20), ground(16, 10.6, 6, 20), choco(22, 13, 10, 20), ground(32, 11, 28, 20)], cps: [cp(3, 11, 0, 16), cp(19, 10.6, 16, 22), cp(40, 11, 32, 60)] }); o = obj(s, 'b'); at(P(s, 0), 8); run(s, 10); const go = () => Object.fromEntries(s.players.map((p, i) => [i, p.job.includes('right') ? RIGHT : {}])); let ev = run(s, 400, go, () => o.m.a === 4); ok(o.m.a === 4 && ev.some(e => e.type === 'velt'), 'falt ikke'); eq(s.deathsTotal, 0, 'koster ingen dødsfall'); run(s, 60); ok(o.m.a === 2 && o.y + o.h === 10.6 * T && Math.abs(o.x + o.w / 2 - 19 * T - 18) < 60, 'tilbake ved sjekkpunktet');
    s = world(1, make({ wait: 5 }), { solids: [ground(0, 11, 60, 20), ground(16, 9, 3, 12)] }); at(P(s, 0), 8); run(s, 10); ev = run(s, 120, () => ({ 0: RIGHT })); ok(ev.some(e => e.type === 'dunk') && obj(s, 'b').x + obj(s, 'b').w <= 16 * T, 'dunk');
    // Inn og ut underveis, og framme: alle slippes løs på gulvet
    s = world(4, make({ wait: 5 })); o = obj(s, 'b'); at(P(s, 0), 8); run(s, 60, go); addPlayer(s, { id: 'p7', name: 'Ny', char: 7 }); run(s, 10); eq(P(s, 7).ride, 'b', 'den nye'); removePlayer(s, 'p1'); run(s, 1500, () => Object.fromEntries(s.players.map(p => [p.id[1], p.job.includes('right') ? RIGHT : {}])), () => o.m.a === 3); eq(o.m.a, 3, 'framme'); run(s, 60); ok(s.players.every(p => !p.ride && p.sup), 'står ikke'); const px = P(s, 0).x; run(s, 20, () => ({ 0: LEFT })); ok(P(s, 0).x !== px, 'går ikke selv');
    // Båten: folk sitter oppå, den flyter, og kan gås av når den er framme
    s = world(10, [ride('b', 6, 11, 5.6, 1.2, { floats: true, skin: 'baat', wait: 5, stop: area(40, 5, 6, 7), mode: 'vote' })], { solids: [ground(0, 11, 14, 20), choco(14, 11.4, 20, 20), ground(34, 11, 26, 20)] }); o = obj(s, 'b'); at(P(s, 0), 8, 9); run(s, 30); let wet = 0; run(s, 900, () => all(s, { right: true }), () => { if (o.x > 15 * T && o.x < 28 * T) wet = Math.max(wet, o.y + o.h); return o.m.a === 3; }); eq(o.m.a, 3, 'båten kom fram'); eq(wet, Math.round(11.4 * T) + 8, 'flyter'); eq(s.deathsTotal, 0, 'fall'); run(s, 60, () => ({ 0: RIGHT })); ok(s.players.filter(p => p.sup === o || (p.sup && p.sup.held !== undefined)).length > 5, 'står på dekket');
    // Porter, knapper og trampoliner
    s = world(2, [...make({ wait: 5 }), button('k', RED, 20, 11, { latch: true }), gate('g', RED, 28, 0, 1, 11, { latch: true }), pad('t', 34, 11, { vy: 700 })]); at(P(s, 0), 8); run(s, 10); ev = run(s, 500, go); ok(obj(s, 'k').latched && ev.some(e => e.type === 'spring'), 'knapp og trampoline');
    // Den som øver alene, styrer alt selv
    s = world(2, make({ wait: 5 }), { solo: true }); at(P(s, 0), 8); run(s, 10); run(s, 60, () => ({ 0: RIGHT })); ok(obj(s, 'b').m.vx > 200, 'alene');
    return `full fart på ${t} tikk, glir ${slide} px, hopper ${high} px`;
  },

  tromma() {
    const make = more => [drum('t', RED, 4, 11, 12, more), gate('g', RED, 30, 0, 1, 11, { latch: true })], up = s => s.players.forEach((p, i) => at(p, 5 + 1.08 * i, 10));
    const wait = (s, st = 2) => { const o = obj(s, 't'); run(s, 600, () => all(s, {}), () => o.st === st); eq(o.st, st, 'kom aldri til NÅ'); };
    // Alle innen vinduet: ja. Én mangler: nei. Forsinkelse på 0,4 s mellom første og siste går bra
    for (const n of [1, 2, 5, 10]) {
      const s = world(n, make()), o = obj(s, 't'); up(s); wait(s); run(s, 45, i => Object.fromEntries(s.players.map((_, k) => [k, { jump: i >= k * 24 / n && i < k * 24 / n + 5 }]))); ok(o.latched && obj(s, 'g').on, `n=${n} klarte det ikke`); eq(o.st, 3, 'ferdig');
      if (n < 2) continue; const q = world(n, make()); up(q); wait(q); const ev = run(q, 60, i => Object.fromEntries(q.players.slice(1).map((_, k) => [k + 1, { jump: i > 5 && i < 9 }]))); ok(!obj(q, 't').latched && ev.some(e => e.type === 'glipp'), `n=${n} én manglet`); wait(q); run(q, 45, i => all(q, { jump: i > 5 && i < 9 })); ok(obj(q, 't').latched, 'andre forsøk');
    }
    // Nedtellingen synes, tre slag, og flere ganger på rad
    let s = world(3, make({ times: 2, boost: 700 })), o = obj(s, 't'), seen = []; up(s); run(s, 300, () => all(s, {}), () => { if (o.v !== seen.at(-1)) seen.push(o.v); return o.st === 2; }); eq(seen.join(''), '03210', 'nedtelling'); const from = P(s, 0).y; let top = from; const ev = run(s, 60, i => all(s, { jump: i < 5 }), () => { top = Math.min(top, P(s, 0).y); return false; }); ok(from - top > 140, 'boost ' + (from - top)); eq(ev.find(e => e.type === 'taiko').n, 1, 'taiko'); ok(!o.latched, 'to ganger'); wait(s); run(s, 45, i => all(s, { jump: i < 5 })); ok(o.latched, 'andre gang');
    // Den som sover, eller aldri kommer, stopper ingen. Etter tre bom holder det med én mindre
    s = world(3, make()); o = obj(s, 't'); at(P(s, 0), 5, 10); at(P(s, 1), 7, 10); at(P(s, 2), 25); const nod = i => ({ 0: { jump: i % 300 === 0 && o.st === 0 }, 1: { jump: i % 300 === 0 && o.st === 0 }, 2: i % 40 < 2 ? RIGHT : i % 40 > 37 ? LEFT : {} }); run(s, 700, nod, () => o.st === 2); eq(o.st, 2, 'ventet for alltid'); run(s, 45, i => ({ 0: { jump: i < 5 }, 1: { jump: i < 5 } })); ok(o.latched, 'uten den som ikke kom');
    s = world(2, make()); up(s); o = obj(s, 't'); for (let k = 0; k < 3; k++) { wait(s); run(s, 60, i => ({ 0: { jump: i < 5 }, 1: i < 3 ? RIGHT : i < 6 ? LEFT : {} })); ok(!o.latched, 'for snill'); } wait(s); run(s, 45, i => ({ 0: { jump: i < 5 } })); ok(o.latched, 'nåde etter tre');
    s = world(2, make(), { solo: true }); up(s); wait(s); run(s, 45, i => ({ 1: { jump: i < 5 } })); ok(obj(s, 't').latched, 'alene');
    return '';
  },

  fyrverkeriet() {
    for (const n of [1, 2, 7, 10]) {
      const s = world(n, [show('f', 20, 5, 14, 6, { sky: area(15, 1, 24, 6) })], { door: nowhere(), key: null }), o = obj(s, 'f'); ok(snapshot(s).key === null, 'ingen nøkkel'); s.players.forEach((p, i) => at(p, 21 + 1.1 * i));
      const ev = run(s, 2400, i => all(s, i % 50 < 4 ? { jump: true } : {}), () => s.status === 'won' || (n === 7 && s.tick === 200 && (removePlayer(s, 'p3'), addPlayer(s, { id: 'p8', name: 'Sen', char: 8 }), false))); eq(s.status, 'won', `n=${n} ble aldri ferdig`); const boom = ev.filter(e => e.type === 'smell'); ok(s.players.every(p => boom.some(e => e.who === p.id)) && new Set(boom.map(e => e.who)).size === boom.length, 'en rakett til hver'); eq(new Set(boom.map(e => e.x)).size, boom.length, 'to på samme sted'); eq(o.st, 3, 'ferdig'); ok(s.tick > 500 && s.tick < 1500, 'varer ' + s.tick);
    }
    // Med knapper: starter når de holdes. En som henger etter, blir med
    const s = world(3, [show('f', 20, 5, 14, 6, { by: RED }), button('a', RED, 22, 11)]); at(P(s, 0), 21); at(P(s, 1), 24); run(s, 60); eq(obj(s, 'f').st, 0, 'venter på knappen'); run(s, 40, () => ({ 0: RIGHT })); ok(obj(s, 'f').st === 2 && P(s, 2).fly > 0, 'startet'); let v = 0; const q = []; for (let i = 0; i < 400; i++) { step(s, {}); q.push(snapshot(s)); } for (let i = 1; i < q.length; i++) q[i].players.forEach((p, k) => { v = Math.max(v, Math.hypot(p.x - q[i - 1].players[k].x, p.y - q[i - 1].players[k].y)); }); ok(v < 14, 'for fort til å vises jevnt: ' + v);
    return '';
  },

  // Den som har sovnet, sperrer ikke: man går rett gjennom, lander på hodet, og ingen blir sittende fast når han våkner
  sovende() {
    const wall = [ground(0, 11, 60, 20), brick(20, 0, 3, 10.4)], tiny = p => Object.assign(p, { size: -1, w: 20, h: 22, y: p.y + p.h - 22 });
    let s = world(2, [], { solids: [ground(0, 11, 60, 20)] }), a = P(s, 0), b = P(s, 1); at(a, 8); at(b, 12);
    run(s, 60, () => ({ 0: RIGHT, 1: { jump: false } })); ok(b.x - a.x >= 36 && !b.ghost, 'en våken er like fast som før'); at(a, 8);
    run(s, 420, i => ({ 0: i % 60 < 3 ? RIGHT : i % 60 > 56 ? LEFT : {} })); ok(b.ghost && !a.ghost, 'sovnet ikke'); run(s, 90, () => ({ 0: RIGHT })); ok(a.x > b.x + 36, 'kom ikke forbi en som sover');
    at(a, 12, 8); run(s, 40); ok(a.sup === b, 'falt gjennom hodet på en som sover'); run(s, 2, () => ({ 1: RIGHT })); ok(!b.ghost && a.sup === b, 'våknet under en venn');
    // Våkner han mens noen er inni ham, går begge fritt ut
    b.nap = 999; at(a, 8); at(b, 12); run(s, 60, () => ({ 0: RIGHT }), () => a.x > b.x - 10); run(s, 1, () => ({ 1: JUMP })); ok(!b.ghost && hit(a, b), 'skulle være inni'); run(s, 40, () => ({ 0: RIGHT, 1: LEFT })); ok(a.x > b.x + 36, 'satt fast i en som våknet');
    // Musehullet: en vanlig som sover inntil veggen, og en liten på vei inn. Også når den lille er havnet på hodet hans
    for (const top of [false, true]) { s = world(2, [], { solids: wall }); a = P(s, 0); b = P(s, 1); at(b, 20 - 0.45); b.nap = 999; tiny(a); at(a, top ? 19.7 : 17, top ? 10 : 11); run(s, 200, () => ({ 0: RIGHT })); ok(a.x > 23 * T, 'musehullet er sperret' + (top ? ' ovenfra' : '')); }
    // I «øv alene» er den andre like fast som alltid
    s = world(2, [], { solo: true }); a = P(s, 0); b = P(s, 1); at(a, 8); at(b, 12); run(s, 500, i => ({ 0: i % 60 < 3 ? RIGHT : i % 60 > 56 ? LEFT : {} })); run(s, 90, () => ({ 0: RIGHT })); ok(a.x + a.w <= b.x, 'gikk gjennom den andre i øv alene');
    return '';
  },

  // Det fra verden 2 virker uten badring, felles sjekkpunkt og pakker
  laant() {
    let s = world(2, [belt('b', 12, 11, 6, 100), pad('p', 22, 11, { vy: 800 }), crumble('c', 28, 8, 2), spikes('s', 36, 11, 2)], { solids: [ground(0, 11, 12, 20), ground(12, 12, 6, 20), ground(18, 11, 42, 20)] }), p = P(s, 0);
    at(p, 13); run(s, 60); ok(p.x > 14 * T, 'båndet'); at(p, 22.8, 10); let top = 999; run(s, 60, () => ({}), () => { top = Math.min(top, p.y); return false; }); ok(top < 220, 'trampolinen'); at(p, 29, 8); run(s, 60); eq(p.y, 400, 'smuldregulvet'); const e = run(s, 1, () => (at(p, 37), {})); eq(p.deaths, 1, 'piggene'); eq(Object.keys(e.find(q => q.type === 'fall')).join(), 'type,x,y,id,t', 'hendelsen er som i verden 1'); ok(!p.ring && s.gcp === undefined && !('cp' in snapshot(s)), 'slemme regler'); for (let i = 0; i < 20; i++) { p.y = 900; run(s, 1); } ok(!p.ring, 'badring');
    // Nøkkelen følger den som mistet den, og en som sovner med den, gir den videre
    at(p, 55); run(s, 5); ok(p.hasKey, 'tok nøkkelen'); p.y = 900; run(s, 60); ok(p.hasKey && p.cp === 1, 'fikk den ikke igjen'); at(p, 48); run(s, 500, i => ({ 1: i % 60 < 3 ? RIGHT : i % 60 > 56 ? LEFT : {} })); at(P(s, 1), 47); run(s, 40, () => ({ 1: RIGHT })); ok(P(s, 1).hasKey, 'sov på nøkkelen');
    // rescue: 'group' setter alle der gruppa er kommet lengst
    s = world(2, [], { rescue: 'group' }); at(P(s, 1), 53); run(s, 5); P(s, 0).y = 900; run(s, 2); eq(P(s, 0).cp, 1, 'group'); eq(count(s, x => x > 40), 2, 'count');
    return '';
  },

  avspilling() {
    const row = (p, more) => ({ level: 11, rev: 1, objects: [], door: null, tick: p.t, players: [{ id: 'a', nap: false, done: false, deaths: 0, w: 36, h: 40, ...p }], ...more });
    let v = between(row({ t: 0, x: 100, y: 400 }), row({ t: 2, x: 86, y: 368, w: 64, h: 72 }), 0.5).players[0]; eq([v.x, v.y, v.w, v.h].join(), '93,384,50,56', 'vokser jevnt'); eq(v.y + v.h, 440, 'føttene');
    v = between(row({ t: 0, x: 100, y: 400 }), row({ t: 2, x: 110, y: 400, deaths: 1 }), 0.5).players[0]; eq(v.x, 110, 'falt like ved');
    const o = (a, b, k = 0.5) => between({ ...row({ t: 0, x: 0, y: 0 }), objects: [{ id: 'q', y: 0, ...a }] }, { ...row({ t: 2, x: 0, y: 0 }), objects: [{ id: 'q', y: 0, ...b }] }, k).objects[0].x;
    eq(o({ type: 'ride', st: 2, x: 0 }, { type: 'ride', st: 2, x: 20 }), 10, 'doningen'); eq(o({ type: 'lantern', st: 2, who: 'a', x: 0 }, { type: 'lantern', st: 2, who: 'b', x: 40 }), 20, 'lykta glir'); eq(o({ type: 'ride', st: 1, x: 400 }, { type: 'ride', st: 2, x: 0 }), 0, 'tilbake til start');
    return '';
  },

  brettene() {
    WORLD3.forEach((L, i) => {
      eq(LEVELS.indexOf(L), 10 + i, L.id + ' nummer'); eq(L.world, 3, 'verden'); ok(L.market && !L.hard && L.name && L.hint, L.id + ' mangler noe'); const ids = L.build(1).objects.map(o => o.id + o.type).join();
      for (let n = 1; n <= 10; n++) {
        const d = L.build(n), w = `${L.id} n=${n}`; ok(d.door && d.checkpoints.length, w + ' dør'); eq(new Set(d.objects.map(o => o.id)).size, d.objects.length, w + ' samme id'); for (const r of [...d.solids, ...d.objects]) for (const k of ['x', 'y', 'w', 'h']) ok(Number.isInteger(r[k]), `${w} ${r.id || r.kind}.${k}=${r[k]}`);
        for (const c of d.objects.filter(o => o.type === 'gate').map(o => o.color)) ok(d.objects.some(o => (o.type === 'button' || o.type === 'drum') && o.color === c), w + ' port uten knapp');
        d.checkpoints.forEach((c, k) => { const s = createState(10 + i, mk(n)); s.players.forEach(p => { p.cp = k; p.y = s.height + 300; }); step(s, {}); sane(s, w + ' punkt ' + k); if (d.objects.some(o => o.type === 'ride')) return; for (let t = 0; t < 120; t++) step(s, {}); ok(s.players.every(p => p.y < s.height && p.deaths === 1), `${w} punkt ${k}: faller av`); });
      }
      ok(ids.length > 0, L.id);
    });
    return WORLD3.map(L => L.name).join(', ');
  },

  // Tilfeldige trykk på alt på en gang, mens folk kommer og går: ingen inni en vegg, og ingenting ryker
  kaos() {
    const nets = []; let big = 0, small = 0;
    for (let seed = 1; seed <= 24; seed++) {
      const r = rng(seed * 131), pick = (...v) => v[r() * v.length | 0], solids = [ground(0, 11, 14, 24), ground(17, 11, 12, 24), ground(33, 9, 8, 24), ground(41, 11, 6, 24), ground(53, 11, 27, 24), brick(22, 5, 1, 4.6), brick(36, 3, 3, 3), thin(29, 9, 4), thin(8, 8, 3), choco(47, 13, 6, 24), brick(60, 6, 2, 4.4)];
      const objs = [hook('h1', 15.5, 7.5), hook('h2', 31, 6), dorayaki('d', pick(5, 19, 26), 11, { max: pick(0, 1) }), konpeito('k', pick(8, 24, 43), 11), tea('t', 28, 11), dorayaki('d2', 38, 9), lantern('L', 4, 11), stone('s1', 48, 10, 1.5, { lit: true }), stone('s2', 51, 9, 1.5, { face: 1 }), noren('n', 0, 44, 11, 11), lykt('l', RED, 2, 20, 9, { latch: false }), gate('g', RED, 56, 0, 1, 11), belt('b', 17, 8, 3, 90, { thin: true }), pad('p', 42, 11, { vy: 700, vx: 60 }), crumble('c', 14, 11, 3), lid('i', 29, 11, 4, 0.5), plate('v', TEAL, 58, 11, 2, 3), gate('g2', TEAL, 64, 0, 1, 11), drum('u', TEAL, 67, 11, 5, { boost: 600, beat: 20 }),
        { id: 'heis', type: 'lift', color: RED, x: 10 * T, y: 440, w: 4 * T, h: 16, top: 8 * T, zone: { x: 0, y: 330, w: 14 * T, h: 400 } }, { id: 'fl', type: 'mover', color: RED, x: 47 * T, y: 440, w: 3 * T, h: 16, tx: 50 * T, ty: 9 * T, speed: 90, pause: 30 }];
      const n = pick(2, 3, 5, 8, 10), noodle = seed % 3 ? { len: pick(110, 150, 220) } : null, s = world(n, objs, { w: 80, h: 24, solids, noodle, cps: [cp(3, 11, 0, 14), cp(19, 11, 17, 29), cp(37, 9, 33, 41), cp(55, 11, 53, 80)] }), move = fingers(r, 0.55), w = `frø ${seed} n=${n}${noodle ? ' nudel ' + noodle.len : ''}`; let id = 20;
      for (let i = 0; i < 3600; i++) {
        step(s, move(s)); sane(s, w); big += s.players.some(p => p.size > 0); small += s.players.some(p => p.size < 0);
        for (const l of s.links) if (!l.loose) ok(l.len < noodle.len * 2.6, `${w} t${s.tick} snora er ${l.len | 0} lang`);
        if (i % 300 === 299) { if (r() < 0.5 && s.players.length < 10) addPlayer(s, { id: 'n' + id++, name: 'Ny', char: 1 }); else if (s.players.length > 1) removePlayer(s, s.players[r() * s.players.length | 0].id); sane(s, w + ' etter bytte'); }
      }
      nets.push(s.deathsTotal);
    }
    ok(big > 9000 && small > 9000, `ingen ble stor eller liten ${big} ${small}`);
    return `24 brett, noen er stor ${(big / 864).toFixed(0)} % og liten ${(small / 864).toFixed(0)} % av tida, ${nets.reduce((a, b) => a + b)} fall`;
  },

  // De ekte brettene, og ingen skal sitte fast på noe som mangler en eier
  folk() {
    let c = 0, won = 0;
    WORLD3.forEach((L, k) => { for (const n of [1, 2, 4, 10]) for (let seed = 1; seed <= 2; seed++) {
      const r = rng(seed * 97 + n * 7 + k), s = createState(10 + k, mk(n)), move = fingers(r, 0.7), w = `${L.id} n=${n} frø ${seed}`; let id = 10;
      for (let i = 0; i < 4500 && s.status !== 'won'; i++) { step(s, move(s)); sane(s, w); if (i % 450 === 449) { if (r() < 0.5 && s.players.length < 10) addPlayer(s, { id: 'n' + id++, name: 'Ny', char: 1 }); else if (s.players.length > 1) removePlayer(s, s.players[r() * s.players.length | 0].id); sane(s, w + ' etter bytte'); for (const o of s.objects) if (o.def.face !== undefined && s.status !== 'won') { step(s, {}); ok(!live(s).length || s.players.some(p => p.id === o.who), w + ' uten eier'); } } }
      c++; won += s.status === 'won';
    } });
    return `${c} spill, ${won} vunnet på måfå`;
  },

  likt() {
    WORLD3.forEach((L, k) => {
      const once = twin => { let s = createState(10 + k, mk(6)); const r = rng(k + 1), move = fingers(r, 0.7); let h = ''; for (let i = 0; i < 2400; i++) { if (twin && i % 37 === 0) { const c = copy(s); for (let j = 0; j < 5; j++) step(c, { p1: { left: true, jump: true } }); if (i % 370 === 0) s = copy(s); } step(s, move(s)); if (i === 900) removePlayer(s, 'p3'); if (i % 60 === 0) h += JSON.stringify(snapshot(s)); } return h; };
      const a = once(false); ok(a === once(false), L.id + ' er ikke forutsigbart'); ok(a === once(true), L.id + ' tåler ikke å bli kopiert');
    });
    for (const f of ['market.js', 'world3.js', 'w3/kit.js', ...WORLD3.map(L => `w3/${L.id}.js`)]) ok(!/Math\.random|Date\b|performance/.test(readFileSync(new URL('../js/' + f, import.meta.url), 'utf8')), f + ' bruker tilfeldighet eller klokke');
    return '';
  },

  async uendret() {
    if (!process.env.SNACK_BEFORE) return 'hoppet over (sett SNACK_BEFORE til mappa med en eldre js/)';
    const { pathToFileURL } = await import('node:url'), old = f => import(pathToFileURL(process.env.SNACK_BEFORE + '/' + f).href), A = await old('sim.js'), B = { createState, step, addPlayer, removePlayer, snapshot }; let c = 0, falls = 0;
    for (let l = 0; l < 10; l++) for (const n of [1, 2, 3, 5, 7, 10]) for (const solo of n === 2 ? [false, true] : [false]) {
      const play = M => { const s = M.createState(l, mk(n), { solo }), r = rng(l * 100 + n), move = fingers(r, 0.72), out = []; for (let i = 0; i < 2400; i++) { M.step(s, move(s)); if (i % 500 === 499) { if (r() < 0.5 && s.players.length < 10) M.addPlayer(s, { id: 'n' + i, name: 'Ny', char: 1, deaths: 2 }); else if (s.players.length > 1) M.removePlayer(s, s.players[r() * s.players.length | 0].id); } if (i % 700 === 699) for (const p of s.players) { const q = s.cps[Math.min(s.cps.length - 1, 1 + (r() * s.cps.length | 0))]; p.x = q.x; p.y = q.y; } out.push(JSON.stringify(M.snapshot(s))); } falls += s.deathsTotal; return out; };
      const a = play(A), b = play(B); a.forEach((v, i) => ok(v === b[i], `brett ${l + 1} n=${n} ulikt i tikk ${i + 1}`)); c += a.length;
    }
    return `${c} bilder helt like, ${falls / 2} fall underveis`;
  },

  async bilde() {
    // Størrelse og fart med ti spillere, gjennom den ekte pakkingen i net.js
    const src = readFileSync(new URL('../js/net.js', import.meta.url), 'utf8') + '\nexport { createPacker };', { createPacker } = await import('data:text/javascript,' + encodeURIComponent(src)), out = [];
    const heavy = () => world(10, [hook('h', 15, 7), dorayaki('d', 12, 11), konpeito('k', 20, 11), lantern('L', 5, 11), ...Array.from({ length: 12 }, (_, i) => stone('s' + i, 22 + 2 * i, 9 - i % 3, 1.4, i % 2 ? { lit: true } : { face: i })), ...Array.from({ length: 8 }, (_, i) => lykt('l' + i, RED, i, 10 + 5 * i, 9)), gate('g', RED, 48, 0, 1, 11)], { noodle: { len: 150 } });
    for (const [name, make] of [...WORLD3.map((L, k) => [L.id, () => createState(10 + k, mk(10))]), ['alt på en gang', heavy]]) {
      const s = make(), r = rng(5), move = fingers(r, 0.7), pack = createPacker(); let us = 0, sum = 0, max = 0, c = 0, e = [], ver = 0, slow = 0;
      for (let i = 0; i < 2400 && s.status !== 'won'; i++) { const inp = move(s), t = performance.now(); step(s, inp); const d = performance.now() - t; us += d; if (i > 300) slow = Math.max(slow, d); e.push(...s.events); if (i % 2) continue; const m = pack({ type: 'snap', s: { ...snapshot(s), events: e } }), len = m.body.length + JSON.stringify(m.events).length; e = []; sum += len; max = Math.max(max, len); c++; ver = m.version; }
      eq(ver, 1, name + ': hele bildet skal bare sendes én gang'); ok(max < 1100, `${name}: ${max} tegn`); ok(us / c / 2 < 0.4, `${name}: ${us / c / 2} ms`); out.push(`${name} ${(sum / c).toFixed(0)}/${max} (${(us / c / 2 * 1000).toFixed(0)} µs)`);
    }
    return 'tegn i snitt/på det meste: ' + out.join(', ');
  },
};

let bad = 0;
for (const [name, f] of Object.entries(tests)) {
  if (process.argv[2] && name !== process.argv[2]) continue;
  const t = Date.now();
  try { console.log(`OK   ${name}: ${await f() || ''} (${Date.now() - t} ms)`); } catch (e) { bad++; console.log(`FEIL ${name}: ${e instanceof Fail ? e.message + '\n' + e.stack.split('\n').filter(l => /market\.test/.test(l)).slice(1, 5).join('\n') : e.stack}`); }
}
process.exit(bad ? 1 : 0);
