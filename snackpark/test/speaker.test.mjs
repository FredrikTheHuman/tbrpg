// Verden 2 rundt brettene: høyttaleren, dødsårsakene, titlene, hopp over brettet og avspillingen av det som er fort.
// Kjøres i Node uten nettleser: node snackpark/test/speaker.test.mjs
import assert from 'node:assert/strict';
import { createSpeaker, LINES, MILESTONES } from '../js/speaker.js';
import { CAUSES, topCause, causeLabel, evilTitles, byTotal } from '../js/causes.js';
import { createHost } from '../js/host.js';
import { between } from '../js/playback.js';
import { LEVELS, lastInWorld } from '../js/levels.js';

const EVIL = LEVELS.findIndex((L) => L.hard), LAST = LEVELS.findLastIndex((L) => L.hard);
let seed = 5;
const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const ten = Array.from({ length: 10 }, (_, i) => ({ id: `p${i + 1}`, name: ['Kari', 'Bo', 'Åse Marie', 'Ole', 'Tante Tone', 'Svigerinne Liv', 'Per', 'Jo', 'Ida', 'Nils'][i], done: false }));

// Fôrer høyttaleren: deaths er en liste med [tikk, hvem, årsak]
function run(speaker, players, deaths, ticks, { total = 0, here = 0 } = {}) {
  const said = [];
  for (let t = 1; t <= ticks; t++) {
    const events = deaths.filter((d) => d[0] === t).map(([, who, cause, type = 'die']) => ({ type, x: 1, y: 2, cause, who }));
    const n = events.filter((e) => e.type !== 'ring').length;
    total += n; here += n;
    const text = speaker.hear(events, { players, total, here });
    if (text) said.push([t, text]);
  }
  return said;
}

const tests = {
  'linjene er mange, korte og kjønnsnøytrale'() {
    const causes = ['sjokolade', 'pigg', 'gulv', 'hammer', 'pinner', 'istapp', 'ert', 'ball', 'tidevann', 'dor', 'klem'];
    assert.deepEqual(Object.keys(CAUSES).sort(), [...causes].sort());
    for (const c of causes) assert(LINES[c].length >= 6 && new Set(LINES[c]).size === LINES[c].length, c);
    for (const text of [...Object.values(LINES).flat(), ...Object.values(MILESTONES), ...Object.values(CAUSES).flatMap((c) => c.titles)]) {
      assert(!/\b(han|hun|ham|henne|hans|hennes|gutt|jente|mann|dame)\b/i.test(text), text);
      assert(!/\{(navn|deg|venn)\}s\b/.test(text), text);
      assert(text.replace(/\{\w+\}/g, 'x'.repeat(14)).length <= 78, `for lang: ${text}`);
    }
    for (const c of causes) assert(CAUSES[c].titles.every((t) => t.length <= 28), c);
    return `${Object.values(LINES).flat().length} linjer`;
  },

  'én død gir én linje med riktig navn, og aldri den samme to ganger på rad'() {
    const s = createSpeaker({ random });
    s.start();
    const said = run(s, ten.slice(0, 3), Array.from({ length: 60 }, (_, i) => [20 + i * 400, i % 2 ? 'p1' : 'p2', ['pigg', 'gulv', 'dor'][i % 3]]), 25000, { total: 1000, here: 5 });
    assert(said.length >= 58, said.length);
    said.forEach(([, text], i) => { if (i) assert.notEqual(text, said[i - 1][1]); assert(!/[{}]|undefined/.test(text), text); });
    const plain = said.filter(([, t]) => !/\d/.test(t));
    assert(plain.filter(([t, x]) => x.includes((t - 20) % 800 < 200 ? 'Bo' : 'Kari')).length > plain.length * 0.9);
    // en vanlig linje kommer mens dødsfallet fortsatt er på skjermen
    assert(said.every(([t]) => (t - 20) % 400 < 30), 'for sent');
  },

  'ti som dør hele tiden er til å lese'() {
    const s = createSpeaker({ random });
    s.start();
    const deaths = [];
    for (let t = 10; t < 7200; t++) for (const p of ten) if (random() < 1 / 180) deaths.push([t, p.id, Object.keys(CAUSES)[Math.floor(random() * 11)]]);
    const said = run(s, ten, deaths, 7200);
    const gaps = said.slice(1).map((e, i) => e[0] - said[i][0]);
    assert(Math.min(...gaps) >= 150, `minste avstand ${Math.min(...gaps)}`);
    assert(said.length >= 20, 'for stille');
    assert(said.some(([, x]) => x === MILESTONES[100]) && said.some(([, x]) => x === MILESTONES[200]), 'milepælene skal alltid fram');
    return `${deaths.length} dødsfall på to minutter ga ${said.length} linjer`;
  },

  'milepæler, første død, flere på en gang, den siste overlevende og badering'() {
    const say = (deaths, ticks, players, from) => { const s = createSpeaker({ random }); s.start(); return run(s, players, deaths, ticks, from).map((e) => e[1]); };
    const like = (text, kind, v) => LINES[kind].some((l) => text === l.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? v.navn));
    for (const n of [10, 25, 50, 100, 150, 200]) assert.deepEqual(say([[5, 'p1', 'pigg']], 60, ten, { total: n - 1, here: 9 }), [MILESTONES[n]]);
    assert.match(say([[5, 'p1', 'pigg']], 60, ten, { total: 249, here: 9 })[0], /250/);
    assert(!/\d{3}/.test(say([[5, 'p1', 'pigg']], 60, ten, { total: 220, here: 9 })[0]));
    assert(like(say([[5, 'p3', 'pigg']], 60, ten, { total: 3, here: 0 })[0], 'first', { navn: 'Åse Marie' }));
    assert(like(say([[5, 'p1', 'pigg'], [9, 'p2', 'pigg']], 60, ten, { total: 3, here: 3 })[0], 'pair', { navn: 'Bo', venn: 'Kari' }));
    assert(like(say([[5, 'p1', 'pigg'], [9, 'p2', 'pigg'], [9, 'p5', 'gulv']], 60, ten, { total: 3, here: 3 })[0], 'crowd', { antall: 'Tre' }));
    assert(LINES.everyone.includes(say([[5, 'p1', 'pigg'], [9, 'p2', 'pigg'], [9, 'p3', 'gulv']], 60, ten.slice(0, 3), { total: 3, here: 3 })[0]));
    assert(like(say([[5, 'p1', 'ny', 'ring']], 60, ten, { total: 3, here: 3 })[0], 'ring', { navn: 'Kari' }));
    const long = say([...Array.from({ length: 12 }, (_, i) => [100 + i * 500, 'p1', 'pigg']), [7300, 'p2', 'ball']], 7400, ten.slice(0, 3), { total: 300, here: 9 });
    assert.match(long.at(-1), /Bo.*(2 minutter)|2 minutter.*Bo/);
  },

  'den som øver alene uten navn, blir du og deg'() {
    const s = createSpeaker({ random }), two = [{ id: 'p1', name: 'Du' }, { id: 'p2', name: 'Makker' }];
    s.start();
    const said = run(s, two, Array.from({ length: 220 }, (_, i) => [20 + i * 300, 'p1', Object.keys(CAUSES)[i % 11]]), 66000, { total: 1000, here: 4 }).map((e) => e[1]);
    const wrong = said.filter((t) => /[^.!?] Du\b|^du\b|[.!?] du\b/.test(t));
    assert.deepEqual(wrong, []);
    assert(said.some((t) => /\bdeg\b/.test(t)));
    // Et navn som ligner på en mal, blir stående som det er
    assert.match(createSay('{venn}$&'), /\{venn\}\$&/);
    function createSay(name) { const q = createSpeaker({ random }); q.start(); return run(q, [{ id: 'p1', name }], [[3, 'p1', 'pigg']], 40, { total: 2, here: 2 })[0][1]; }
  },

  'hva man dør mest av, og rettferdige titler'() {
    const label = (by) => causeLabel(topCause(by));
    assert.equal(topCause({}), -1); assert.equal(topCause(undefined), -1); assert.equal(causeLabel(-1), '');
    assert.equal(label({ pigg: 4, dor: 1 }), 'pigger');
    assert.equal(label({ pigg: 4, dor: 4 }), 'dører', 'likt: det sjeldneste');
    assert.equal(label({ pigg: 'x', toString: 9, constructor: 5, hammer: 1 }), 'hammer', 'tull fra nettet teller ikke');
    const t = evilTitles([{ id: 'a', by: { pigg: 9 } }, { id: 'b', by: { pigg: 9, gulv: 2 } }, { id: 'c', by: { pigg: 5 } }, { id: 'd', by: { pigg: 1 } }, { id: 'e', by: { dor: 3 } }, { id: 'f', by: {} }, { id: 'g', by: { hammer: 1 } }]);
    assert.equal(t.get('a'), 'Piggenes beste venn'); assert.equal(t.get('b'), t.get('a'));
    assert.equal(t.get('c'), CAUSES.pigg.titles[1]); assert.equal(t.get('d'), CAUSES.pigg.titles.at(-1));
    assert.equal(t.get('e'), 'Spist av døra'); assert.equal(t.get('f'), 'Ikke en skramme'); assert.equal(t.get('g'), CAUSES.hammer.titles.at(-1));
    assert.equal(byTotal([{ by: { pigg: 2, dor: 1 } }, {}, { by: { gulv: 4 } }]), 7);
  },

  'verten: årsaker, omstart, ny lasting, videre til verden 2 og hopp over'() {
    const net = { broadcast() {}, send() {}, save: () => ({ code: 'BCDF', seats: [] }), close() {} };
    let room, kept, notes = [], now = 0;
    const make = (saved = null) => { const h = createHost({ name: 'Vert', char: 0 }, { onRoom: (r) => { room = structuredClone(r); }, onNote: (t) => notes.push(t), onSave: (k) => { kept = structuredClone(k); }, saved }); h.attach(net); return h; };
    const frames = (h, n) => { const events = []; let view; for (let i = 0; i < n; i++) { now += 1000 / 60; const o = h.frame(now); if (o) { events.push(...o.events); view = o.view; } } return { events, view }; };
    const finish = (h) => { for (const p of h.state.players) p.done = true; frames(h, 3); assert.equal(room.phase, 'win'); };
    const kill = (h, id) => { const p = h.state.players.find((q) => q.id === id); p.ring = false; p.y = 99999; return frames(h, 2); };
    let h = make();
    h.onJoin('p2', { name: 'Bo', char: 1 }); h.onJoin('p3', { name: 'Cille', char: 2 });
    // Verden 1: ingen årsaker, ingen høyttaler, ingen hopp
    h.start(4);
    kill(h, 'p2');
    const one = frames(h, 60);
    assert(!one.events.some((e) => e.type === 'say') && one.view.players.every((p) => !('top' in p)));
    h.skip(); assert.equal(room.phase, 'play'); assert.equal(h.enough, false);
    finish(h); h.next();
    assert.deepEqual([room.phase, room.level, room.total], ['final', 4, 1]);
    // Ny lasting på sluttskjermen til verden 1, og så rett videre til verden 2 med dødstallene
    h = make(kept);
    assert.deepEqual([room.phase, room.level, room.total], ['final', 4, 1]);
    h.onJoin('p2', { name: 'Bo', char: 1 }, { rejoin: true, auto: true }); h.onJoin('p3', { name: 'Cille', char: 2 }, { rejoin: true, auto: true });
    h.next();
    assert.deepEqual([room.phase, room.level, room.total, room.players.find((p) => p.id === 'p2').deaths], ['play', EVIL, 1, 1]);
    const fell = kill(h, 'p2'), later = frames(h, 40);
    const said = [...fell.events, ...later.events].filter((e) => e.type === 'say');
    assert.equal(said.length, 1); assert.match(said[0].text, /Bo/);
    assert.equal(causeLabel(later.view.players.find((p) => p.id === 'p2').top), 'sjokolade');
    assert.equal(later.view.players.find((p) => p.id === 'p1').top, -1);
    h.restart(); h.onLeave('p2', 'lost'); h.onJoin('p2', { name: 'Bo', char: 1 }, { rejoin: true, auto: true });
    assert.deepEqual(room.players.find((p) => p.id === 'p2').by, { sjokolade: 1 });
    // Ny lasting midt i brettet: årsakene og tiden på brettet er med
    frames(h, 600); kill(h, 'p3');
    const spent = kept.game.spent;
    assert(spent > 600);
    h = make(kept);
    assert.equal(h.resume, EVIL);
    h.onJoin('p2', { name: 'Bo', char: 1 }, { rejoin: true, auto: true }); h.onJoin('p3', { name: 'Cille', char: 2 }, { rejoin: true, auto: true });
    h.start(null);
    assert.deepEqual(room.players.map((p) => [p.name, p.deaths, p.by]), [['Vert', 0, {}], ['Bo', 2, { sjokolade: 1 }], ['Cille', 1, { sjokolade: 1 }]]);
    // Etter seksti dødsfall ved samme sjekkpunkt kan verten hoppe over, og et nytt sjekkpunkt nullstiller
    for (let i = 0; i < 59; i++) kill(h, i % 2 ? 'p2' : 'p3');
    assert.equal(h.enough, false); kill(h, 'p2'); assert.equal(h.enough, true);
    h.state.gcp++; frames(h, 2); assert.equal(h.enough, false);
    // Etter åtte minutter også
    frames(h, 8 * 3600 - spent - 300); assert.equal(h.enough, false);
    frames(h, 320); assert.equal(h.enough, true);
    const total = room.total + 60;
    h.skip();
    assert.deepEqual([room.phase, room.level, room.total], ['play', EVIL + 1, total]); assert.equal(h.enough, false);
    assert.match(notes.at(-1), /hoppet over/);
    while (room.level < LAST) h.skip();
    h.skip();
    assert.deepEqual([room.phase, room.level, room.total], ['final', LAST, total]);
    assert.equal(byTotal(room.players), total - 1);
    h.next(); assert.deepEqual([room.phase, room.level, room.total], ['play', LAST + 1, total]); // rett videre til verden 3
    // Nytt spill fra rommet begynner på null
    h.toLobby(); h.start(EVIL);
    assert(room.total === 0 && room.players.every((p) => p.deaths === 0 && !Object.keys(p.by).length));
    // Det en eldre utgave hadde lagret, virker fortsatt
    const old = structuredClone(kept); for (const p of old.people) delete p.by; delete old.game.spent;
    old.game = { total: 3, from: 0, final: true };
    make(old); assert.deepEqual([room.phase, room.level], ['final', 4]);
  },

  'avspilling: fort er jevnt, men hopp blir ikke smurt utover'() {
    const top = { level: EVIL, rev: 1 }, mid = (type, a, b, dt = 2) => {
      const o = between({ ...top, tick: 0, players: [], objects: [{ id: 'x', type, ...a }] }, { ...top, tick: dt, players: [], objects: [{ id: 'x', type, ...b }] }, 0.5).objects[0];
      return [o.x, o.y];
    };
    assert.deepEqual(mid('crusher', { x: 0, y: 0, st: 2, skin: 'hammer' }, { x: 0, y: 40, st: 2, skin: 'hammer' }), [0, 20], 'hammeren glir når den faller');
    assert.deepEqual(mid('crusher', { x: 0, y: 0, st: 2, skin: 'hammer' }, { x: 0, y: 80, st: 3, skin: 'hammer' }, 4), [0, 40], 'også når et bilde er borte');
    assert.deepEqual(mid('crusher', { x: 0, y: 60, st: 3, skin: 'istapp' }, { x: 0, y: 0, st: 3, skin: 'istapp' }), [0, 0], 'en ny istapp glir ikke opp igjen');
    assert.deepEqual(mid('pea', { x: 100, y: 0, st: 2 }, { x: 90, y: 0, st: 2 }), [95, 0]);
    assert.deepEqual(mid('pea', { x: 100, y: 0, st: 0 }, { x: 140, y: 0, st: 2 }), [140, 0], 'en ny ert kommer ikke fra der den forrige døde');
    assert.deepEqual(mid('rest', { x: 0, y: 0, st: 2 }, { x: 40, y: 0, st: 2 }), [40, 0]);
    assert.deepEqual(mid('rest', { x: 0, y: 0, st: 2 }, { x: 0, y: 20, st: 2 }), [0, 10]);
    assert.deepEqual(mid('chaser', { x: 60, y: 0, st: 2 }, { x: 0, y: 0, st: 0 }), [0, 0]);
    const p = (x, deaths, more) => ({ ...top, tick: deaths * 2, objects: [], players: [{ id: 'p1', x, y: 0, done: false, deaths, ...more }] });
    assert.equal(between(p(50, 0, { safe: false }), p(0, 1, { safe: true }), 0.5).players[0].x, 0, 'gjenstart rett ved sjekkpunktet');
    assert.equal(between(p(50, 0), p(0, 1), 0.5).players[0].x, 25, 'verden 1 er som før');
  },

  'verdenene henger sammen'() {
    assert.equal(LEVELS.length, 25); assert.equal(EVIL, 5);
    assert.deepEqual(LEVELS.map((_, i) => lastInWorld(i)).flatMap((x, i) => (x ? [i] : [])), [4, 9, 14, 19, 24]);
  },
};

let bad = 0;
for (const [name, run] of Object.entries(tests)) {
  const t = Date.now();
  try { const said = await run(); console.log(`OK   ${name}${said ? `: ${said}` : ''} (${Date.now() - t} ms)`); }
  catch (e) { bad++; console.log(`FEIL ${name}: ${e.stack}`); }
}
process.exit(bad ? 1 : 0);
