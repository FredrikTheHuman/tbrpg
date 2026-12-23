// Filmene mellom verdenene: når de vises, hvem som ser hva, og at ingen blir sittende fast.
//   node snackpark/test/film.test.mjs
// Verten kjøres på ordentlig med et nett på liksom. Tegningen kjøres på et lerret som bare passer på at alle mål er tall.
import assert from 'node:assert/strict';
const NEI = new RegExp(process.env.SNACK_NEI || '(?!)', 'i'); // ord som ikke skal stå noe sted: gis utenfra

// ---------- akkurat nok nettleser til at tegningen går ----------
let log = null, calls = 0;
const grad = { addColorStop(q, f) { assert(q >= 0 && q <= 1 && !/NaN|undefined/.test(f), `fargeovergang ${q} ${f}`); } };
const METHODS = 'save restore translate rotate scale transform setTransform beginPath closePath moveTo lineTo quadraticCurveTo bezierCurveTo arc ellipse rect roundRect fill stroke clip fillRect clearRect strokeRect fillText strokeText drawImage createLinearGradient createRadialGradient measureText getTransform setLineDash'.split(' ');
function fakeCanvas() {
  const c = { width: 1, height: 1, dataset: {}, style: {} }; let depth = 0;
  const base = { canvas: c, getTransform: () => ({ a: 1, b: 0 }), measureText: (s) => ({ width: String(s).length * 11 }), createLinearGradient: () => grad, createRadialGradient: () => grad };
  const ctx = new Proxy(base, {
    get(o, k) {
      if (k === 'depth') return depth;
      if (!METHODS.includes(k)) return o[k];
      return (...a) => {
        calls++;
        for (const v of a) if (typeof v === 'number') assert(Number.isFinite(v), `${k}(${a})`);
        if (['arc', 'ellipse'].includes(k)) assert(a[2] >= 0 && (k === 'arc' || a[3] >= 0), `${k} med negativ radius: ${a}`);
        if (k === 'save') depth++; if (k === 'restore') { depth--; assert(depth >= 0, 'restore uten save'); }
        log?.push([k, ...a.map((v) => (typeof v === 'object' ? 'obj' : v))].join(' '));
        return o[k]?.(...a);
      };
    },
    set(o, k, v) { if (typeof v === 'number') assert(Number.isFinite(v), `${k} = ${v}`); if (typeof v === 'string') assert(!/NaN|undefined/.test(v), `${k} = ${v}`); log?.push(`${k}=${typeof v === 'object' ? 'obj' : v}`); o[k] = v; return true; },
  });
  c.getContext = () => ctx;
  return c;
}
globalThis.document ??= { createElement: fakeCanvas };

const { createHost } = await import('../js/host.js');
const { createGuest } = await import('../js/guest.js');
const { LEVELS, lastInWorld } = await import('../js/levels.js');
const { FILMS, filmBefore, filmAfter, filmLength } = await import('../js/film/filmer.js'), { filmMid, more: goesOn } = await import('../js/film/filmer.js');
const { drawFilm } = await import('../js/film/player.js');
const { createFilmClock } = await import('../js/film/clock.js');
const { LYDER } = await import('../js/film/lyder.js');

const only = process.argv[2] || '';
let bad = 0;
async function test(name, run) {
  if (!name.includes(only)) return;
  try { const said = await run(); console.log(`ok    ${name}${said ? `: ${said}` : ''}`); } catch (e) { bad++; console.log(`FEIL  ${name}\n${e.stack}`); }
}

// ---------- en vert med venner ----------
const world = (i) => LEVELS[i].world || 1, firstOf = (w) => LEVELS.findIndex((L, i) => world(i) === w), lastOf = (w) => LEVELS.findLastIndex((L, i) => world(i) === w);
function party({ guests = 2, films = true, solo = false, saved = null } = {}) {
  const g = { rooms: [], sent: [], notes: [], saved: null, now: 1000 };
  const host = createHost({ name: 'Vert', char: 0 }, { films, solo, saved, onRoom: (r) => g.rooms.push(JSON.parse(JSON.stringify(r))), onNote: (t) => g.notes.push(t), onSave: (s) => { g.saved = JSON.parse(JSON.stringify(s)); } });
  g.host = host;
  if (!solo) host.attach({ broadcast: (m) => g.sent.push(JSON.parse(JSON.stringify(m))), send: () => {}, save: () => ({ code: 'ABCD' }), close() {}, kick() {} });
  for (let i = 0; i < guests && !solo; i++) host.onJoin(`p${i + 2}`, { name: `Gjest${i}`, char: i + 1 });
  g.run = (seconds, step = 1 / 60) => { for (let t = 0; t < seconds; t += step) { g.now += step * 1000; host.frame(g.now); } };
  g.phases = () => g.rooms.map((r) => (r.phase === 'film' ? r.film.name : r.phase)).filter((p, i, all) => p !== all[i - 1]);
  Object.defineProperty(g, 'room', { get: () => host.room });
  host.frame(g.now);
  return g;
}
const win = (g) => { const s = g.host.state; for (const p of s.players) p.done = true; s.status = 'won'; g.run(0.05); assert.equal(g.room.phase, 'win'); };

// ---------- når ----------
await test('hvilken film som hører til hvor, leses fra brettene', () => {
  const plan = LEVELS.map((L, i) => [filmBefore(i), filmAfter(i)]);
  plan.forEach(([before, after], i) => { assert.equal(!!before, i === 0 || lastInWorld(i - 1), `foran brett ${i + 1}`); assert.equal(!!after, lastInWorld(i) && world(i) > 1, `etter brett ${i + 1}`); });
  assert.equal(filmBefore(0), 'intro'); assert.equal(filmBefore(firstOf(2)), 'kjokkenet'); assert.equal(filmAfter(lastOf(2)), 'forklaringen');
  if (firstOf(3) >= 0) { assert.equal(filmBefore(firstOf(3)), 'markedet'); assert.equal(filmAfter(lastOf(3)), 'stjerna'); }
  if (firstOf(4) >= 0) { assert.equal(filmBefore(firstOf(4)), 'hotellet'); assert.equal(filmAfter(lastOf(4)), 'utsjekket'); }
  if (firstOf(5) >= 0) { assert.equal(filmBefore(firstOf(5)), 'overskyene'); assert.equal(filmAfter(lastOf(5)), 'morgen'); assert.equal(filmMid(LEVELS.findIndex((L) => L.id === 'nordlys')), 'glimtb'); assert.equal(goesOn('morgen'), false, 'det er slutten på hele spillet'); }
  LEVELS.forEach((L, i) => assert.equal(filmMid(i), { bakdeg: 'glimta', nordlys: 'glimtb' }[L.id] || '', `på vei fra brett ${i + 1}`));
  assert.equal(goesOn('intro'), true); assert.equal(goesOn('forklaringen'), firstOf(3) >= 0); assert.equal(goesOn('stjerna'), firstOf(4) >= 0); assert.equal(goesOn('utsjekket'), firstOf(5) >= 0);
  assert.equal(filmBefore(99), ''); assert.equal(filmBefore(-1), ''); assert.equal(filmAfter(99), '');
});
// Finnes ikke verden 4 ennå, lånes den: brettene fra verden 3 under nye navn, og så bort igjen
async function hotel(run) {
  const lent = firstOf(4) >= 0 ? 0 : 5, base = firstOf(3); for (let i = 0; i < lent; i++) LEVELS.push({ ...LEVELS[base + i], id: ['nyelyder', 'hvorstille', 'bakdeg', 'badelopet', 'utsjekk'][i], world: 4 });
  try { return await run(LEVELS.findIndex((L) => L.id === 'bakdeg')); } finally { LEVELS.length -= lent; }
}
await test('et glimt fra hotellet: én gang, på vei til det neste brettet', () => hotel((at) => {
  assert.equal(filmBefore(at - 2), 'hotellet'); assert.equal(filmAfter(at + 2), 'utsjekket'); assert.equal(filmAfter(at - 3), 'stjerna'); assert.equal(filmMid(at), 'glimta');
  const g = party(); g.host.start(at); win(g); g.host.next(); assert.equal(g.room.film?.name, 'glimta', 'etter brettet'); g.run(1); assert.equal(g.room.phase, 'film');
  g.run(filmLength('glimta') + 0.3); assert.equal(g.room.phase, 'play'); assert.equal(g.room.level, at + 1, 'og så rett videre');
  win(g); g.host.next(); assert.equal(g.room.phase, 'play'); assert.equal(g.room.level, at + 2, 'ingen flere glimt');
  win(g); g.host.next(); assert.equal(g.room.film?.name, 'utsjekket', 'og filmen før premiene'); g.run(filmLength('utsjekket') + 0.3); assert.equal(g.room.phase, 'final');
  const two = party(); two.host.start(at); win(two); two.host.next(); two.run(1); two.host.skipFilm?.(); two.run(0.2); if (two.host.skipFilm) assert.equal(two.room.level, at + 1, 'hopp over virker her også');
  const back = party(); back.host.start(at); win(back); back.host.next(); assert.equal(back.saved?.level ?? at + 1, at + 1, 'den som laster på nytt midt i glimtet, fortsetter på neste brett');
  const off = party({ films: false }); off.host.start(at); win(off); off.host.next(); assert.equal(off.room.phase, 'play'); assert.equal(off.room.level, at + 1);
}));
// Verden 5: fra den siste filmen på hotellet og helt til premiene
if (firstOf(5) >= 0) await test('over skyene: film foran, et glimt midt i, og slutten på hele spillet før premiene', () => {
  const [first, last, mid] = [firstOf(5), lastOf(5), LEVELS.findIndex((L) => L.id === 'nordlys')];
  const g = party(); g.host.start(lastOf(4)); win(g); g.host.next(); assert.equal(g.room.film?.name, 'utsjekket'); g.run(filmLength('utsjekket') + 0.3); assert.equal(g.room.phase, 'final'); g.host.next(); assert.equal(g.room.film?.name, 'overskyene'); g.run(filmLength('overskyene') + 0.3); assert.equal(g.room.phase, 'play'); assert.equal(g.room.level, first);
  g.host.start(mid); win(g); g.host.next(); assert.equal(g.room.film?.name, 'glimtb'); g.run(filmLength('glimtb') + 0.3); assert.equal(g.room.phase, 'play'); assert.equal(g.room.level, mid + 1);
  g.host.start(last); { const s = g.host.state; for (const p of s.players) p.done = true; s.status = 'won'; } g.run(0.05); assert(LEVELS[last].flow); assert.equal(g.room.film?.name, 'morgen', 'rett fra lyset i brettet, uten en skjerm imellom'); g.run(filmLength('morgen') - 0.4); assert.equal(g.room.phase, 'film', 'det siste bildet får stå'); g.run(0.8); assert.equal(g.room.phase, 'final');
});
await test('av når ingen ber om dem', () => {
  const g = party({ films: false }); g.host.start(0); assert.equal(g.room.phase, 'play'); assert(!('film' in g.room));
  g.host.start(lastOf(2)); win(g); g.host.next(); assert.equal(g.room.phase, 'final');
});
await test('fra lobbyen: film, og så brettet helt av seg selv', () => {
  const g = party(); g.host.start(0);
  assert.equal(g.room.phase, 'film'); assert.equal(g.room.film.name, 'intro'); assert.equal(g.room.level, 0); assert.equal(g.host.state, null);
  assert.deepEqual(g.room.film.cast.map((p) => p.char), [0, 1, 2]);
  g.run(filmLength('intro') - 0.3); assert.equal(g.room.phase, 'film');
  g.run(0.5); assert.equal(g.room.phase, 'play'); assert.equal(g.room.level, 0); assert.equal(g.host.state.players.length, 3);
  assert.deepEqual(g.phases(), ['lobby', 'intro', 'play']);
  const told = g.sent.filter((m) => m.type === 'film').map((m) => m.at); assert(told.length > 40 && told.length < 60, `${told.length} klokkemeldinger`); assert(told.every((a, i) => !i || a > told[i - 1]));
});
await test('midt i en verden er det ingen film', () => {
  for (const i of [1, 3, firstOf(2) + 1, lastOf(2)]) { const g = party(); g.host.start(i); assert.equal(g.room.phase, 'play', `brett ${i + 1}`); }
});
await test('hele veien: verden 1, premie, film, verden 2, film, premie', () => {
  const g = party(); g.host.start(lastOf(1)); assert.equal(g.room.phase, 'play');
  g.host.state.players[1].deaths = 4; g.host.state.deathsTotal = 4; win(g); g.host.next();
  assert.equal(g.room.phase, 'final'); g.host.next();
  assert.equal(g.room.film.name, 'kjokkenet'); assert.equal(g.room.level, firstOf(2)); assert.equal(g.room.total, 4, 'dødstallene skal stå under filmen');
  g.host.next(); assert.equal(g.room.phase, 'film', 'neste skal ikke gjøre noe midt i en film');
  g.run(filmLength('kjokkenet') + 0.1); assert.equal(g.room.phase, 'play'); assert.equal(g.room.total, 4); assert.equal(g.room.players.find((p) => p.id === 'p2').deaths, 4);
  for (let i = firstOf(2); i < lastOf(2); i++) { win(g); g.host.next(); assert.equal(g.room.phase, 'play'); }
  win(g); g.host.next(); assert.equal(g.room.film.name, 'forklaringen'); assert.equal(g.room.level, lastOf(2));
  g.run(filmLength('forklaringen') + 0.1); assert.equal(g.room.phase, 'final'); assert.equal(g.room.total, 4);
  g.host.next();
  if (LEVELS[lastOf(2) + 1]) assert.equal(g.room.film.name, 'markedet'); else assert.equal(g.room.phase, 'final', 'finnes ikke verden 3, er det ikke mer');
});
await test('aldri ved omstart, «Spill igjen» eller neste brett', () => {
  const g = party(); g.host.start(0); g.host.skipFilm(); g.host.restart(); assert.equal(g.room.phase, 'play');
  win(g); g.host.replay(); assert.equal(g.room.phase, 'play'); win(g); g.host.next(); assert.equal(g.room.phase, 'play'); assert.equal(g.room.level, 1);
  assert.deepEqual(g.phases(), ['lobby', 'intro', 'play', 'win', 'play', 'win', 'play']);
});
await test('«Hopp over brettet» på det siste i verden 2 tar også filmen', () => {
  const g = party(); g.host.start(lastOf(2)); g.host.skip(); assert.equal(g.room.film.name, 'forklaringen'); g.host.skipFilm(); assert.equal(g.room.phase, 'final');
});

// ---------- hopp over, lobby, folk som kommer og går ----------
await test('verten hopper over for alle, og bare én gang', () => {
  const g = party(); g.host.start(0); g.run(3); g.host.skipFilm(); assert.equal(g.room.phase, 'play'); const { run } = g.room;
  g.host.skipFilm(); g.host.skipFilm(); assert.equal(g.room.phase, 'play'); assert.equal(g.room.run, run); assert.equal(g.room.level, 0);
  assert.equal(g.sent.filter((m) => m.type === 'room').at(-1).phase, 'play', 'gjestene fikk beskjed');
  const h = party(); h.host.start(0); h.host.toLobby(); assert.equal(h.room.phase, 'lobby'); assert(!h.room.film); h.run(40); assert.equal(h.room.phase, 'lobby', 'filmen skal ikke starte brettet etterpå');
});
await test('den som kommer midt i, får riktig sted og blir med i filmen', () => {
  const g = party(); g.host.start(0); g.run(9); g.host.onJoin('p9', { name: 'Sen', char: 7 });
  const r = g.sent.filter((m) => m.type === 'room').at(-1); assert(Math.abs(r.film.at - 9) < 0.1, `kom inn på ${r.film.at}`); assert.deepEqual(r.film.cast.map((p) => p.id), ['p1', 'p2', 'p3', 'p9']);
  g.host.onLeave('p2', 'lost'); assert.equal(g.room.film.cast.length, 4, 'den som mister kontakten, blir ikke borte fra bildet');
  g.host.onJoin('p2', { name: 'Gjest0', char: 1 }, { rejoin: true, auto: true }); assert.equal(g.room.film.cast.length, 4);
  g.run(filmLength('intro')); assert.equal(g.room.phase, 'play'); assert.equal(g.host.state.players.length, 4);
});
await test('fullt rom: en ny tar plassen til en som har gått, og verten blir med på bildet', () => {
  const g = party({ guests: 9 }); g.host.start(0); g.run(2); g.host.onLeave('p4', 'left'); g.host.onJoin('p11', { name: 'Ny', char: 3 });
  assert.deepEqual(g.room.film.cast.map((p) => p.id), ['p1', 'p2', 'p3', 'p5', 'p6', 'p7', 'p8', 'p9', 'p10', 'p11']);
});
await test('midt i en film etter et brett: kom, gå, og dødstallene står', () => {
  const g = party(); g.host.start(lastOf(2)); g.host.state.players[0].deaths = 9; g.host.state.deathsTotal = 9; win(g); g.host.next(); g.run(2);
  g.host.onLeave('p2', 'left'); g.host.onJoin('p8', { name: 'Ny', char: 9 }); g.run(filmLength('forklaringen')); assert.equal(g.room.phase, 'final'); assert.equal(g.room.total, 9); assert(g.room.players.some((p) => p.id === 'p8'));
});
await test('øv alene: film med begge figurene, men ikke midt i verdenen', () => {
  const g = party({ solo: true }); g.host.start(0); assert.equal(g.room.film.name, 'intro'); assert.equal(g.room.film.cast.length, 2); g.run(filmLength('intro') + 0.1); assert.equal(g.room.phase, 'play');
  g.host.restart(); assert.equal(g.room.phase, 'play'); g.host.start(2); assert.equal(g.room.phase, 'play'); g.host.start(firstOf(2)); assert.equal(g.room.film.name, 'kjokkenet');
});
await test('bare én igjen i rommet, og ti', () => {
  const g = party({ guests: 1 }); g.host.start(0); g.host.onLeave('p2', 'left'); g.run(filmLength('intro') + 0.1); assert.equal(g.room.phase, 'play');
  const h = party({ guests: 9 }); h.host.start(0); assert.equal(h.room.film.cast.length, 10); assert(JSON.stringify(h.room).length < 4000);
});

// ---------- klokka ----------
await test('en skjult fane er en pause, en treg telefon er det ikke', () => {
  const g = party(); g.host.start(0); g.run(5); g.now += 60000; g.host.frame(g.now); assert(Math.abs(g.room.film.at - 5) < 0.2, `hoppet til ${g.room.film.at}`);
  g.run(10, 0.9); assert(Math.abs(g.room.film.at - 15) < 1.2, `ett bilde i sekundet ga ${g.room.film.at}`);
  g.run(20, 0.9); assert.equal(g.room.phase, 'play');
});
await test('gjestens klokke følger verten, går aldri baklengs, og stopper når verten blir borte', () => {
  const c = createFilmClock(); let now = 5000, last = 0, worst = 0; c.hear(0, now);
  for (let f = 0; f < 60 * 20; f++) { now += 1000 / 60; const true_ = (f + 1) / 60; if (f % 30 === 29) c.hear(true_ - 0.03 - (f % 90 === 29 ? 0.12 : 0), now); const at = c.read(now); assert(at >= last - 1e-9, `${last} -> ${at}`); last = at; worst = Math.max(worst, Math.abs(at - true_)); }
  assert(worst < 0.2, `${worst} s feil`);
  for (let f = 0; f < 600; f++) { now += 1000 / 60; c.read(now); } assert(c.read(now) < 20 + 1.5, `løp videre til ${c.read(now)}`);
  c.hear(20.1, now); c.read(now); assert(Math.abs(c.read(now) - 20.1) < 0.7);
  const d = createFilmClock(); d.hear(12.5, 100); assert.equal(d.read(100), 12.5, 'den som kommer sent, begynner midt i');
  return `høyst ${(worst * 1000).toFixed(0)} ms unna verten`;
});
await test('gjesten: samme film på samme sted, og ingenting henger igjen', () => {
  const shown = [], guest = createGuest({ onRoom: (r) => shown.push(r.phase), onNote() {}, onPause() {} }); guest.attach({ id: 'p2', send() {}, close() {} });
  const real = performance.now.bind(performance); let now = 1000; performance.now = () => now;
  try {
    const film = { name: 'intro', at: 7, cast: [{ id: 'p2', char: 1 }] }; guest.onMessage({ type: 'room', phase: 'film', run: 0, players: [], film });
    assert.equal(guest.film(now).at, 7); now += 500; guest.onMessage({ type: 'film', at: 7.5 }); assert(Math.abs(guest.film(now).at - 7.5) < 0.3); assert(guest.silence(now) < 50); now += 3000; assert(guest.silence(now) > 2500, 'stillhet skal merkes');
    guest.onMessage({ type: 'film', at: 'tull' }); guest.film(now);
    guest.onMessage({ type: 'room', phase: 'play', run: 1, players: [] }); assert.equal(guest.film(now), null);
    guest.onMessage({ type: 'room', phase: 'film', run: 1, players: [], film: { ...film, name: 'kjokkenet', at: 0 } }); assert.equal(guest.film(now).at, 0, 'neste film begynner på begynnelsen');
  } finally { performance.now = real; }
});

// ---------- vertens side lastes på nytt ----------
await test('på nytt midt i en film foran et brett: lobbyen, og så videre der filmen var', () => {
  const g = party(); g.host.start(0); g.run(8.5); const kept = g.saved; assert(kept.game.film.at > 7.4, 'stedet lagres underveis'); assert.equal(kept.game.again, false);
  const h = party({ guests: 0, saved: kept }); assert.equal(h.room.phase, 'lobby'); assert.equal(h.host.resume, 0);
  h.host.onJoin('p2', { name: 'Gjest0', char: 1 }, { rejoin: true, auto: true });
  const twice = party({ guests: 0, saved: h.saved }); assert.equal(twice.host.resume, 0, 'tåler å bli lastet på nytt to ganger');
  h.host.start(null); assert.equal(h.room.film.name, 'intro'); assert(h.room.film.at > 7.4 && h.room.film.at < 9); h.run(18); assert.equal(h.room.phase, 'play'); assert.equal(h.room.level, 0);
  const k = party({ guests: 0, films: false, saved: kept }); k.host.start(null); assert.equal(k.room.phase, 'play', 'er filmene slått av, er det rett på brettet');
});
await test('på nytt midt i en film etter et brett: filmen går videre, og så premien', () => {
  const g = party(); g.host.start(lastOf(2)); g.host.state.players[0].deaths = 3; g.host.state.deathsTotal = 3; win(g); g.host.next(); g.run(6);
  const h = party({ guests: 0, saved: g.saved }); assert.equal(h.room.phase, 'film'); assert.equal(h.room.film.name, 'forklaringen'); assert(h.room.film.at > 5); assert.equal(h.room.film.cast.length, 3, 'alle er med på bildet, også de som ikke er tilbake'); assert.equal(h.room.total, 3);
  h.host.skipFilm(); assert.equal(h.room.phase, 'final'); assert.equal(h.room.total, 3); assert.equal(h.room.level, lastOf(2));
  const again = party({ guests: 0, saved: h.saved }); assert.equal(again.room.phase, 'final', 'når filmen er over, kommer den ikke igjen');
});
await test('på nytt midt i et brett: ingen film, heller ikke på det første i en verden', () => {
  for (const i of [0, 2, firstOf(2)]) { const g = party(); g.host.start(i); g.host.skipFilm(); g.run(1); g.host.state.deathsLevel = g.host.state.deathsTotal = 1; g.host.restart(); const h = party({ guests: 1, saved: g.saved }); h.host.start(null); assert.equal(h.room.phase, 'play', `brett ${i + 1}`); }
});
await test('en gammel lagring uten film, og en med en film som ikke finnes', () => {
  const g = party(); g.host.start(lastOf(2)); win(g); g.host.next(); g.run(1); const s = g.saved; s.game.film.name = 'borte'; assert.equal(party({ guests: 0, saved: s }).room.phase, 'final');
  const h = party(); h.host.start(0); h.run(2); const q = h.saved; q.game.film.name = 'borte'; const k = party({ guests: 0, saved: q }); k.host.start(null); assert.equal(k.room.phase, 'play');
});

// ---------- innholdet ----------
const people = (n) => Array.from({ length: n }, (_, i) => ({ id: `p${i + 1}`, char: (i * 5) % 12, name: `N${i}` }));
await test('tekstene: lange nok, korte nok, én om gangen, og ingen forbudte ord', () => {
  for (const [id, F] of Object.entries(FILMS)) {
    assert.equal(F.id, id); assert(F.glimt ? F.seconds >= 5 && F.seconds <= 8 && !F.lines.length : F.seconds >= 10 && F.seconds <= (id === 'morgen' ? 40 : 26), `${id} er ${F.seconds} s`); // et glimt er kort, og uten ord
    F.lines.forEach((q, i) => {
      assert(q.to - q.from >= 2.5 - 1e-9, `${id}: «${q.text}» står bare ${(q.to - q.from).toFixed(1)} s`); assert(q.to <= F.seconds); assert(!i || q.from >= F.lines[i - 1].to - 1e-9, `${id}: to tekster samtidig ved ${q.from}`);
      for (const text of [q.text, q.less || q.text]) { assert(text.length <= 44, `${id}: «${text}» er for lang`); assert(!NEI.test(text), text); }
      assert(q.by === undefined || ['dora', 'forste', 'siste', 'alle', 'hotell', 'sola'].includes(q.by) || Number.isInteger(q.by));
    });
    for (const [at, name, e] of F.sounds) { assert(at >= 0 && at < F.seconds, `${id}: lyd ved ${at}`); assert(name === 'spill' ? e?.type : LYDER[name], `${id}: ukjent lyd ${name}`); }
  }
});
await test('hvert øyeblikk kan tegnes, for 1 til 10, i alle former', () => {
  const sizes = [[667, 375, 2], [844, 390, 1], [375, 667, 2], [1920, 1080, 1], [1024, 768, 1]]; let n = 0;
  for (const name of Object.keys(FILMS)) for (const count of [1, 2, 3, 7, 10]) for (let t = 0; t <= FILMS[name].seconds + 0.5; t += 0.37) {
    const [w, h, dpr] = sizes[n++ % sizes.length], ctx = fakeCanvas().getContext(); 
    try { drawFilm(ctx, name, t, people(count), { w, h, dpr, calm: n % 3 === 0, more: n % 2 === 0 }); } catch (e) { e.message = `${name} ved ${t.toFixed(2)} med ${count}: ${e.message}`; throw e; }
    assert.equal(ctx.depth, 0, `${name} ved ${t}: ${ctx.depth} save uten restore`);
  }
  return `${n} bilder`;
});
await test('samme tid gir samme bilde, uansett hva som er tegnet før', () => {
  for (const name of Object.keys(FILMS)) for (let t = 0.4; t < FILMS[name].seconds; t += 1.9) {
    const draw = (at) => { const ctx = fakeCanvas().getContext(); log = []; drawFilm(ctx, name, at, people(4), { w: 844, h: 390, dpr: 2, more: true }); const out = log; log = null; return out.filter((q) => !q.startsWith('drawImage')).join('\n'); };
    draw(t); const a = draw(t); draw(Math.max(0, t - 3)); draw(0.1); assert(a === draw(t), `${name} ved ${t}`);
  }
});
await test('den som snakker, er på bildet hele tida mens den gjør det', () => {
  const missing = new Set();
  for (const [name, F] of Object.entries(FILMS)) for (const q of F.lines.filter((x) => x.by !== undefined)) for (const n of [1, 4, 10]) for (const u of [0.1, 0.5, 0.9]) {
    const at = drawFilm(fakeCanvas().getContext(), name, q.from + (q.to - q.from) * u, people(n), { w: 667, h: 375, more: true }), who = q.by === 'alle' ? ['forste', 'siste'] : [q.by];
    if (!who.some((id) => at[id] && at[id][0] > 0 && at[id][0] < 667 && at[id][1] > -60 && at[id][1] < 375)) missing.add(`${name}: «${q.text}» med ${n} ved ${u}: ${who.map((id) => at[id]?.map(Math.round))}`);
  }
  assert.deepEqual([...missing], []);
});
await test('ingen av snacksene er gjemt bak døra eller utenfor bildet mens lunta brenner', () => {
  for (let n = 1; n <= 10; n++) for (const t of [0.6, 1.6, 2.9]) for (const [w, h] of [[960, 540], [1024, 768]]) {
    const at = drawFilm(fakeCanvas().getContext(), 'stjerna', t, people(n), { w, h, more: true }), px = Math.min(w / 960, h / 540); let last = 0;
    for (let i = 0; i < n; i++) { const [x] = at[i]; assert(at.dora[0] - x > 95 * px, `${n} snacks, nummer ${i + 1} ved ${t}: ${Math.round((at.dora[0] - x) / px)} fra døra`); assert(x > 20 * px, `${n} snacks: nummer ${i + 1} er ved kanten, ${x}`); assert(x - last > 20 * px, 'og alle er til å skille fra hverandre'); last = x; }
  }
});

console.log(bad ? `${bad} feilet` : 'alt i orden');
process.exit(bad ? 1 : 0);
