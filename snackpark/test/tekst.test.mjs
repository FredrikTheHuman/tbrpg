// Teksten i verden 4: ingen setning kommer to ganger, ingen er for lang, og spørsmålstegnet svarer uten ord.
//   node snackpark/test/tekst.test.mjs
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { FILMS } from '../js/film/filmer.js';
import { CAUSES4 } from '../js/causes.js';
const NEI = new RegExp(process.env.SNACK_NEI || '(?!)', 'i'); // ord som ikke skal stå noe sted: gis utenfra

globalThis.document ??= { hidden: false, addEventListener() {} };
const { createHost } = await import('../js/host.js');
const { LEVELS } = await import('../js/levels.js');
const JS = new URL('../js/', import.meta.url), read = (f) => readFileSync(new URL(f, JS), 'utf8');

let n = 0;
const test = (name, run) => { const said = run(); n++; console.log(`OK   ${name}${said ? `: ${said}` : ''}`); };
const HOTEL = LEVELS.map((L, i) => ({ L, i })).filter((q) => q.L.world === 4), FIRST = HOTEL[0].i;
const LINES = [...read('host.js').match(/const LINES = (\[\[.*\]\]);/)[1].matchAll(/\[(\d+), '([^']+)'\]/g)].map((m) => [+m[1], m[2]]);
const filmText = (names) => names.flatMap((f) => (FILMS[f].lines || []).flatMap((q) => [q.text, q.less])).filter(Boolean);
const titles = [...new Set(Object.values(CAUSES4).flatMap((c) => c.titles))];
const spoken = [...HOTEL.map((q) => q.L.hint).filter(Boolean), ...LINES.map((q) => q[1]), ...filmText(['hotellet', 'glimta', 'utsjekket'])]; // alt som forteller eller forklarer noe

test('ingen tekst er lik en annen, heller ikke fra de andre verdenene', () => {
  const all = [...HOTEL.map((q) => q.L.name), ...spoken, ...titles], old = new Set([...LEVELS.filter((L) => L.world !== 4).flatMap((L) => [L.name, L.hint, L.soloHint, L.stuckHint, ...(L.tips || []).map((t) => t.text ?? t)]), ...filmText(['intro', 'kjokkenet', 'forklaringen', 'markedet', 'stjerna'])].filter(Boolean).map((t) => String(t).toLowerCase()));
  assert.equal(new Set(all.map((t) => t.toLowerCase())).size, all.length, all.filter((t, i) => all.indexOf(t) !== i).join());
  for (const t of all.filter((t) => t !== 'Takk!')) assert(!old.has(t.toLowerCase()), t);
  for (const t of all) assert(t.length <= 44 && t === t.trim() && !/\b(han|hun)\b/i.test(t), t);
  return `${all.length} tekster`;
});
test('brettene har bare ett hint eller ingen, og minst én demonstrasjon', () => {
  assert.equal(HOTEL.length, 5);
  for (const { L } of HOTEL) { for (const k of ['tips', 'stuckHint', 'soloHint', 'signs', 'hard', 'market']) assert(!(k in L), `${L.id}: ${k}`); assert(L.demos.length, L.id); for (const d of L.demos) for (const q of d.keys) assert(['walk', 'jump', 'stand', 'sit', 'fall', 'sleep'].includes(q[3]), `${L.id}: ${q}`); }
  assert.deepEqual(HOTEL.filter((q) => !q.L.hint).map((q) => q.L.id), ['ikkelop']);
});
test('ingen ord i bildet, og ingenting av det hotellet aldri skal by på', () => {
  for (const f of ['hotel-art.js', 'hotel-bg.js']) assert(!/fillText/.test(read(f)), `${f} skriver tekst`);
  const files = ['hotel.js', 'folk.js', 'hotel-art.js', 'hotel-bg.js', ...['w4', 'hotel'].flatMap((d) => readdirSync(new URL(d + '/', JS)).map((q) => `${d}/${q}`)), 'film/hotellet.js', 'film/glimta.js', 'film/utsjekket.js', 'film/hotell.js'];
  for (const f of files) assert(!NEI.test(read(f)), f);
  for (const t of [...spoken, ...titles]) assert(!NEI.test(t), t);
});

// Et helt spill hos verten: det som vises, samles opp
function host(saved = null, log = { notes: [], tips: [] }) {
  let kept = null; const h = createHost({ name: 'Vert', char: 0 }, { onRoom() {}, onNote: (t) => log.notes.push(t), onSave: (v) => { kept = JSON.parse(JSON.stringify(v)); }, saved });
  h.attach({ broadcast() {}, send() {}, save: () => ({}), close() {} });
  if (!saved) h.onJoin('p2', { name: 'Anne', char: 1 });
  h.now = 0; h.run = (ms) => h.frame(h.now += ms); h.log = log; h.kept = () => kept; h.see = () => { h.run(20); if (h.room.tip) log.tips.push(LEVELS[h.room.level].hint); };
  return h;
}
const win = (h) => { for (const p of h.state.players) p.done = true; h.state.status = 'playing'; h.run(50); };

test('hvert hint vises én gang: ikke igjen etter omstart, «Spill igjen», demonstrasjon eller ny lasting', () => {
  let h = host(); h.start(FIRST); h.see();
  for (let k = 0; k < 5; k++) {
    h.restart(); h.see(); h.demo(); h.see(); assert(h.state.demo.i >= 0, `${LEVELS[h.room.level].id}: spørsmålstegnet viser ingenting`);
    if (k === 2) { const frø = h.state.seed; h = host(h.kept(), h.log); h.onJoin('p2', { name: 'Anne', char: 1 }); h.start(null); h.see(); assert.deepEqual([h.room.level, h.state.seed], [FIRST + 2, frø]); }
    win(h); if (h.room.phase === 'win') { h.replay(); h.see(); win(h); } h.next(); if (h.room.phase === 'play') h.see();
  }
  assert.equal(h.room.phase, 'final'); assert.deepEqual(h.log.tips, HOTEL.map((q) => q.L.hint).filter(Boolean));
});
test('det hotellet sier, kommer i rekkefølge og bare én gang, også over en ny lasting', () => {
  let h = host(); h.start(FIRST); h.run(20);
  const die = () => { h.state.pend.push({ type: 'stay', who: h.state.players[0].id, cause: 'h_teppe', x: 0, y: 0 }); h.run(20); };
  for (let i = 0; i < 130; i++) die();
  h = host(h.kept(), h.log); h.onJoin('p2', { name: 'Anne', char: 1 }); h.start(null); h.run(20);
  for (let i = 0; i < 130; i++) die();
  assert.deepEqual(h.log.notes.filter((t) => LINES.some((q) => q[1] === t)), LINES.map((q) => q[1]));
});
console.log(`${n} av ${n} i orden`);
