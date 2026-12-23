// Verden 3 utenfor selve brettene: linja om deg selv, hva verten teller, titlene, og veien mellom verdenene.
//   node snackpark/test/w3-skjermer.test.mjs
import assert from 'node:assert/strict';
import { roleLine } from '../js/roles.js';
import { DEEDS, kindTitles, together, watchDeeds } from '../js/deeds.js';

globalThis.document ??= { hidden: false, addEventListener() {} };
const { createHost } = await import('../js/host.js');
const { createGuest } = await import('../js/guest.js');
const { LEVELS } = await import('../js/levels.js');

let n = 0;
const test = (name, run) => { const said = run(); n++; console.log(`OK   ${name}${said ? `: ${said}` : ''}`); };
const P = (id, more = {}) => ({ id, x: 0, y: 0, vx: 0, ground: true, done: false, ...more });
const view = (players, objects = [], more = {}) => ({ tick: 0, events: [], players, objects, ...more });
const thing = (type, who, x, more = {}) => ({ type, who, x, y: 0, w: 40, h: 40, ...more });

test('linja om deg selv: bare det ingen andre steder sier', () => {
  const objs = [thing('lantern', 'b', 0), thing('stone', 'a', 300), thing('button', 'a', 100), thing('noren', 'c', 0)];
  objs[2].skin = 'lykt';
  const v = view([P('a'), P('b'), P('c'), P('d')], objs);
  assert.match(roleLine(v, 'b'), /Du bærer lykta/);
  for (const id of ['a', 'c', 'd', 'borte']) assert.equal(roleLine(v, id), ''); // lykta, steinen og forhenget med ansiktet mitt: det sier tipset, og pilen viser hvilken
  assert.equal(roleLine(view([P('b')], [...objs, thing('button', 'b', 60)]), 'b'), ''); // på familiebildet er det plassen som teller, også for den med lykta
  assert.match(roleLine(view([P('b')], [...objs, { ...thing('button', 'b', 60), on: true }]), 'b'), /Du bærer lykta/); // plassen er tatt: da er det lykta igjen
  assert.match(roleLine(view([P('b')], [...objs, thing('button', 'b', 900)]), 'b'), /Du bærer lykta/); // og den gjelder ikke før man er der
  assert.equal(roleLine(view([P('b', { job: 'left' })], objs), 'b'), ''); // inni ballen sier tegneren det selv
  assert.equal(roleLine(view([P('b', { done: true })], objs), 'b'), ''); assert.equal(roleLine(view([P('b', { fly: 1 })], objs), 'b'), '');
  assert.match(roleLine(view([P('a', { w: 64, h: 72 })]), 'a'), /stor/); assert.match(roleLine(view([P('a', { w: 22, h: 25 })]), 'a'), /liten/);
});

test('ingen forklaring i verden 3 står to steder', () => {
  const words = (q) => q.toLowerCase().replace(/[^a-zæøå ]/g, '').split(' ').filter((w) => w.length > 3).sort().join(' ');
  for (const L of LEVELS.filter((l) => l.world === 3)) {
    const all = [L.hint, ...L.tips.map((q) => q.text), ...L.tips.map((q) => q.solo).filter(Boolean), L.soloHint].map(words);
    assert.equal(new Set(all).size, all.length, L.name);
  }
});

test('verten teller hva hver enkelt gjør for de andre', () => {
  const who = { a: {}, b: {}, c: {} }, lit = new Set(), find = (id) => who[id];
  const lamp = { ...thing('button', 'c', 0, { on: true }), id: 'l' };
  for (let t = 0; t < 600; t++) watchDeeds(view([P('a', { y: 100 }), P('b', { y: 60 }), P('c', { x: 500, ground: false })], [thing('lantern', 'b', 0), lamp], { tick: t, tie: '01', events: t === 5 ? [{ type: 'fall', id: 'c' }, { type: 'taiko', n: 1 }] : [] }), find, lit);
  assert.deepEqual(who.a.did, { takt: 1, bar: 100 }); assert.deepEqual(who.b.did, { takt: 1, lys: 100, anker: 100 }); assert.deepEqual(who.c.did, { ansikt: 1, fall: 1, takt: 1 });
});

test('titlene: hver sin, vennlige, og de tåler rare tall', () => {
  const all = Object.keys(DEEDS), text = [];
  for (let k = 1; k <= 10; k++) for (let i = 0; i < 50; i++) {
    const ps = Array.from({ length: k }, (_, j) => ({ id: 'p' + j, deaths: j, did: Object.fromEntries(all.map((w, q) => [w, (i * 31 + j * 17 + q * 7) % (i % 5 ? 90 : 9)])) }));
    const t = [...kindTitles(ps).values()]; assert.equal(new Set(t).size, k, t.join()); text.push(...t);
  }
  const odd = kindTitles([{ id: 'a' }, { id: 'b', did: { lys: 'x', fall: -3 } }, { id: 'c', did: { lys: 50 } }]);
  assert.equal(odd.get('c'), DEEDS.lys[0]); assert.equal(new Set(odd.values()).size, 3);
  assert(!text.some((t) => /død|verst|dårlig|treg/i.test(t)));
  assert.equal(together([{ did: { ansikt: 3, takt: 1 } }, { did: { ansikt: 1, takt: 2, krok: 200 } }]), 'tente 4 lykter og traff tromma 2 ganger');
  assert.equal(together([{}]), '');
  return `${new Set(text).size} titler i bruk`;
});

const room = (level, ids = ['p2']) => {
  const s = createHost({ name: 'Vert', char: 0 }, { onRoom() {} });
  for (const id of ids) s.onJoin(id, { name: id, char: 1 });
  s.start(level); s.now = 0; s.run = (ms) => s.frame(s.now += ms); s.run(0); return s;
};
const win = (s) => { for (const p of s.state.players) p.done = true; s.run(50); };

test('fra verden 1 til begge de andre, fra verden 2 til verden 3, og aldri til noe annet', () => {
  for (const [from, to] of [[4, 5], [4, 10], [9, 10]]) {
    const s = room(from); s.visit(10); assert.equal(s.room.level, from); // ikke midt i et brett
    win(s); s.next(); assert.equal(s.room.phase, 'final');
    if (to === from + 1) s.next(); else { s.visit(7); s.visit(-1); s.visit(99); assert.equal(s.room.phase, 'final'); s.visit(to); }
    assert.deepEqual([s.room.phase, s.room.level], ['play', to]);
  }
  const s = room(14); win(s); s.next(); assert.equal(s.room.phase, 'final'); assert(s.room.players.every((p) => p.did));
  s.next(); assert.deepEqual([s.room.phase, s.room.level], ['play', 15]); // rett videre til hotellet
  assert(!('did' in room(9).room.players[0]));
});

test('hopp over: når gruppa står fast i verden 3, aldri ellers, og også fra det siste brettet', () => {
  for (const level of [10, 11, 12, 13, 14]) {
    const s = room(level); let t = 0;
    for (; t < 5 * 240 && !s.enough; t++) s.run(250);
    assert(s.enough && t > 3.9 * 240, `${LEVELS[level].name}: ${t}`);
    s.skip(); assert.deepEqual([s.room.phase, s.room.level], level === 14 ? ['final', 14] : ['play', level + 1]);
    assert(!s.enough);
  }
  const one = room(2); for (let t = 0; t < 11 * 240; t++) one.run(250); assert(!one.enough); one.skip(); assert.equal(one.room.level, 2); // verden 1 er som før
});
test('gjestene hører sitt eget og de store øyeblikkene, ikke nedtellingen eller de andres mat', () => {
  const g = createGuest({ onRoom() {}, onNote() {}, onPause() {} }); g.attach({ id: 'me' });
  const v = view([P('me')], [thing('stone', 'me', 200), thing('stone', 'x', 600)]), hears = (type, more) => g.hearsMarket({ type, x: 0, y: 0, ...more }, v);
  for (const t of ['nam', 'stor', 'liten', 'lykta', 'krok', 'ombord']) assert(hears(t, { who: 'me' }) && !hears(t, { who: 'x' }), t);
  for (const t of ['taiko', 'naa', 'bytt', 'avgang', 'framme', 'nedtelling']) assert(hears(t), t);
  for (const t of ['tell', 'glipp', 'hopp', 'dunk', 'bom', 'plask']) assert(!hears(t), t);
  assert(hears('bytte', { x: 220 }) && !hears('bytte', { x: 620 }));
});
console.log(`${n} av ${n} i orden`);
