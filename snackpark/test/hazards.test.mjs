// Verden 2: hver felle og hver regel, på små brett som lages her.
//   node snackpark/test/hazards.test.mjs            alt
//   node snackpark/test/hazards.test.mjs pigg       bare én
import { createState, step, addPlayer, removePlayer, snapshot } from '../js/sim.js';
import { LEVELS } from '../js/levels.js';
import { WORLD2 } from '../js/world2.js';
import { readFileSync } from 'node:fs';
import * as K from '../js/w2/kit.js';
import { find, odds, windows, copy, play, check } from './bots2.mjs';

const { T, ground, choco, thin, cp, key, door, at, area, button, spikes, wallSpikes, crumble, fake, hammer, pinner, istapp, belt, shot, pad, ball, tide, mimic, RED, PINK } = K;
class Fail extends Error {}
const ok = (c, m) => { if (!c) throw new Fail(m); };
const eq = (a, b, m) => ok(a === b, `${m}: ventet ${b}, fikk ${a}`);
const mk = n => Array.from({ length: n }, (_, i) => ({ id: 'p' + i, name: 'Snack ' + i, char: i % 12 }));
const hit = (a, b) => Math.min(a.x + a.w, b.x + b.w) > Math.max(a.x, b.x) && Math.min(a.y + a.h, b.y + b.h) > Math.max(a.y, b.y);
const live = s => s.players.filter(p => !p.done), obj = (s, id) => s.objects.find(o => o.id === id);
const at2 = (p, x, y = 11) => Object.assign(p, { x: Math.round(x * T) - 18, y: Math.round(y * T) - 40, vx: 0, vy: 0, rx: 0, ry: 0, safe: 0 });
const rng = seed => { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };

// Et brett med flat grunn, gulvet på rute 11, og det testen legger på det. Start i 0-6, siste område fra 50.
function world(objects, n = 1, more = {}) {
  LEVELS.push({ id: 'test', name: 'test', hint: '', world: 2, hard: true, width: 60 * T, height: 14 * T, build: k => ({
    solids: more.solids || [ground(0, 11, 60, 14)], objects: typeof objects === 'function' ? objects(k) : objects, key: more.key || key(55, 11), door: more.door || door(57, 11),
    checkpoints: more.checkpoints || [cp(3, 11, 0, 6), cp(52, 11, 50, 60)], zones: more.zones, remains: more.remains, restTicks: more.restTicks }) });
  return createState(LEVELS.length - 1, mk(n));
}
function sane(s, w = '') {
  const ps = live(s);
  ps.forEach((p, i) => {
    for (const k of ['x', 'y', 'vx', 'vy']) ok(Number.isFinite(p[k]), `${w} t${s.tick} ${p.id}.${k}=${p[k]}`);
    ok(Number.isInteger(p.x) && Number.isInteger(p.y), `${w} t${s.tick} ${p.id} har brøk: ${p.x},${p.y}`);
    ok(p.x >= 0 && p.x + p.w <= s.width && p.y <= s.height, `${w} t${s.tick} ${p.id} utenfor ${p.x},${p.y}`);
    for (const r of s.walls) ok(!hit(p, r), `${w} t${s.tick} ${p.id} (${p.x},${p.y}) inni ${r.id || r.kind}`);
    for (let j = i + 1; j < ps.length; j++) ok(!hit(p, ps[j]), `${w} t${s.tick} ${p.id} inni ${ps[j].id}`);
  });
  for (const o of s.objects) ok(Number.isInteger(o.x) && Number.isInteger(o.y), `${w} ${o.id} har brøk: ${o.x},${o.y}`);
  ok(!s.key || s.key.holder === null ? !s.players.some(p => p.hasKey) : s.players.filter(p => p.hasKey && p.id === s.key.holder).length === 1, `${w} t${s.tick} nøkkelen har feil eier`);
}
// Kjør ticks tikk. inp: tikk -> inndata. Samler alle hendelser, og stopper når until er sann.
function run(s, ticks, inp = () => ({}), until) {
  const out = [];
  for (let i = 0; i < ticks; i++) { step(s, inp(i)); sane(s); out.push(...s.events.map(e => ({ ...e, t: i }))); if (until && until()) break; }
  return out;
}
const deaths = ev => ev.filter(e => e.type === 'die' || e.type === 'fall');
const R0 = () => ({ p0: { right: true } }), L0 = () => ({ p0: { left: true } });
// Dør av årsaken cause, akkurat én gang, og starter igjen på plass i samme tikk.
function dies(s, ev, cause, type = 'die', who = 'p0') {
  const d = deaths(ev); eq(d.length, 1, `ett dødsfall av ${cause}`);
  eq(d[0].cause, cause, 'årsak'); eq(d[0].type, type, 'type'); eq(d[0].who, who, 'hvem');
  ok(Number.isInteger(d[0].x) && Number.isInteger(d[0].y), 'hendelsen har brøk');
  eq(s.deathsTotal, 1, 'summen'); eq(s.deathsLevel, 1, 'brettet'); eq(s.players.find(p => p.id === who).deaths, 1, 'spilleren');
}

const tests = {
  pigg() {
    let s = world([spikes('a', 10, 11, 1)]), ev = run(s, 200, R0, () => s.deathsTotal);
    dies(s, ev, 'pigg'); const p = s.players[0];
    ok(p.x < 6 * T && p.safe === 45 && snapshot(s).players[0].safe, 'starter igjen med beskyttelse');
    // Beskyttelsen varer i 45 tikk mot farer
    at2(p, 10.5); p.safe = 45; ev = run(s, 44); eq(s.deathsTotal, 1, 'beskyttet'); run(s, 3); eq(s.deathsTotal, 2, 'beskyttelsen er over');
    // Skjult: urørlig til noen er nær, varsler, stikker ut, og gjør nøyaktig det samme hver gang
    s = world([spikes('a', 10, 11, 1, { hidden: true, delay: 20, hold: 40, cool: 30 })]); const o = obj(s, 'a');
    run(s, 60); eq(o.st, 0, 'skal ligge i ro'); at2(s.players[0], 10.5);
    const st = []; run(s, 200, i => { st.push(o.st); return {}; }, () => s.deathsTotal);
    eq(st.filter(v => v === 1).length, 20, 'varselet varer i delay tikk'); eq(s.deathsTotal, 1, 'stikker den som blir stående');
    eq(o.st, 2, 'ute'); run(s, 41); eq(o.st, 0, 'inne igjen');
    // den som løper rett forbi, rekker det
    s = world([spikes('a', 10, 11, 1, { hidden: true, delay: 24 })]); run(s, 220, R0); eq(s.deathsTotal, 0, 'løp forbi');
    // I takt, i taket og på veggen
    s = world([spikes('a', 10, 11, 1, { cycle: { on: 30, off: 60, phase: 5 } })]); const seen = [];
    for (let i = 0; i < 180; i++) { step(s, {}); seen.push(obj(s, 'a').st); }
    ok(seen.slice(0, 90).join('') === seen.slice(90).join(''), 'takten er ikke lik'); eq(seen.filter(v => v === 2).length, 60, 'halve tida'); eq(seen.filter(v => v === 1).length, 48, 'varselet i takten');
    s = world([spikes('a', 2, 9.4, 3, { dir: 'down' })]); dies(s, run(s, 90, i => ({ p0: { jump: i === 50 } }), () => s.deathsTotal), 'pigg');
    s = world([wallSpikes('a', 10, 9, 2, 'left')]); dies(s, run(s, 200, R0, () => s.deathsTotal), 'pigg');
    // offBy: trygg mens en venn holder. onBy: ute mens noen trykker. Er man alene, er offBy trygg.
    s = world([spikes('a', 10, 11, 3, { offBy: RED }), button('k', RED, 20, 11)], 2); at2(s.players[1], 20); run(s, 5); eq(obj(s, 'a').st, 0, 'holdt inne');
    at2(s.players[0], 11); run(s, 30); eq(s.deathsTotal, 0, 'venn holder'); ev = run(s, 90, () => ({ p1: { right: true } })); eq(deaths(ev).length, 1, 'vennen gikk'); eq(ev.find(e => e.type === 'die').who, 'p0', 'hvem');
    removePlayer(s, 'p1'); run(s, 20); eq(obj(s, 'a').st, 0, 'alene: trygg');
    s = world([spikes('a', 10, 11, 3, { onBy: PINK, delay: 18 }), button('k', PINK, 20, 11)], 2); at2(s.players[0], 11); run(s, 60); eq(s.deathsTotal, 0, 'ingen trykker');
    at2(s.players[1], 20); dies(s, run(s, 60), 'pigg'); eq(obj(s, 'a').st, 2, 'ute så lenge noen trykker');
  },

  smuldre() {
    const pit = [ground(0, 11, 10, 14), choco(10, 12.2, 4, 14), ground(14, 11, 46, 14)];
    let s = world([crumble('a', 10, 11, 4, { delay: 60, back: 100 })], 1, { solids: pit }), p = s.players[0], o = obj(s, 'a');
    run(s, 200, R0); eq(s.deathsTotal, 0, 'den som løper, rekker over'); ok(p.x > 14 * T, 'kom over');
    s = world([crumble('a', 10, 11, 4, { delay: 30, back: 100 })], 1, { solids: pit }); p = s.players[0]; o = obj(s, 'a'); at2(p, 12);
    let ev = run(s, 200, () => ({}), () => s.deathsTotal); dies(s, ev, 'gulv', 'fall'); ok(ev.some(e => e.type === 'warn') && ev.some(e => e.type === 'snap'), 'varsel og smell');
    ok(ev.find(e => e.type === 'snap').t >= 30, 'falt for tidlig'); run(s, 101); eq(o.st, 0, 'tilbake');
    // Kommer ikke tilbake oppå noen
    s = world([crumble('a', 10, 10, 4, { delay: 5, back: 20 })]); p = s.players[0]; o = obj(s, 'a'); at2(p, 12, 10); run(s, 200); eq(p.y, 400, 'falt ned på gulvet'); eq(o.st, 2, 'venter på plassen'); run(s, 60, R0); eq(o.st, 0, 'tilbake når det er fritt');
    // Falsk: slipper med en gang, og et reddende hopp er for sent
    s = world([fake('a', 10, 11, 4)], 1, { solids: pit }); at2(s.players[0], 12, 10.5); ev = run(s, 200, i => ({ p0: { jump: i % 2 > 0 } }), () => s.deathsTotal); dies(s, ev, 'gulv', 'fall');
    eq(snapshot(s).objects[0].skin, 'falsk', 'tegneren må kunne se forskjell');
    // Rett i sjokoladen uten hjelp fra gulvet er bare sjokolade
    s = world([], 1, { solids: pit }); dies(s, run(s, 200, R0, () => s.deathsTotal), 'sjokolade', 'fall');
    // Et tårn på tre faller sammen, og hver teller én gang
    s = world([crumble('a', 10, 11, 4)], 3, { solids: pit }); s.players.forEach((q, i) => at2(q, 12, 11 - i)); ev = run(s, 200); eq(deaths(ev).length, 3, 'tre i tårnet'); ok(deaths(ev).every(e => e.cause === 'gulv'), 'alle av gulvet');
  },

  knuser() {
    // I takt: varsel, fall, ligger, tilbake. Farlig bare i fallet.
    let s = world([hammer('h', 10, 5.4, 4, { period: 150 })]), o = obj(s, 'h'), p = s.players[0]; at2(p, 11.2);
    let ev = run(s, 200); eq(deaths(ev).length, 1, 'den under'); eq(deaths(ev)[0].cause, 'hammer', 'årsak'); ok(ev.some(e => e.type === 'slam'), 'smell');
    s = world([hammer('h', 10, 5.4, 4, { period: 150 })]); o = obj(s, 'h'); p = s.players[0]; const st = []; for (let i = 0; i < 449; i++) { step(s, {}); if (i >= 149) st.push(o.st); }
    eq(st.slice(0, 150).join(''), st.slice(150).join(''), 'takten'); ok(st.filter(v => v === 1).length >= 60 && st.filter(v => v === 2).length <= 20, 'varsel ' + st.filter(v => v === 1).length);
    while (o.st !== 3) step(s, {}); at2(p, 11.2); run(s, 100, () => ({}), () => o.st === 0); eq(s.deathsTotal, 0, 'ufarlig når den ligger og når den løftes');
    // Istappen tar den som nøler, ikke den som løper forbi, og ikke den som er borte i mellomtiden
    const ice = () => [istapp('i', 12, 5, 4.4, { still: 60, near: area(9, 8, 8, 3) })];
    s = world(ice()); run(s, 200, R0); eq(s.deathsTotal, 0, 'løp forbi');
    s = world(ice()); at2(s.players[0], 15); ev = run(s, 200, () => ({}), () => s.deathsTotal); dies(s, ev, 'istapp'); ok(ev.find(e => e.type === 'warn').t >= 58, 'for utålmodig');
    ok(Math.abs(deaths(ev)[0].x - 15 * T) < 5, 'siktet feil'); run(s, 200); eq(obj(s, 'i').st, 0, 'ny istapp');
    // Holdes oppe av venner. Slipper de, faller den. Ligger den, er den en vegg.
    const held = () => [hammer('h', 20, 5.4, 4, { upBy: RED }), button('k', RED, 12, 11)];
    s = world(held(), 2); o = obj(s, 'h'); p = s.players[0]; eq(o.st, 3, 'ligger til å begynne med'); at2(p, 17); at2(s.players[1], 15); run(s, 120, R0); ok(p.x + p.w === 20 * T, 'skal stenge veien ' + p.x);
    at2(s.players[1], 12); run(s, 90); eq(o.st, 0, 'oppe'); run(s, 40, R0); ok(p.x > 20 * T, 'fri vei'); at2(p, 21.2);
    ev = run(s, 90, () => ({ p1: { left: true } })); eq(deaths(ev).length, 1, 'vennen slapp'); eq(deaths(ev)[0].cause, 'hammer', 'årsak'); eq(o.st, 3, 'ligger igjen'); eq(snapshot(s).objects[0].need, 1, 'telleren skal vises');
    removePlayer(s, 'p1'); run(s, 90); eq(obj(s, 'h').st, 0, 'alene: ingen trengs');
    // Løftes med noen oppå: ingen sitter fast
    s = world(held(), 3); at2(s.players[0], 21.2, 9.4); run(s, 10); ok(s.players[0].ground, 'står på hammeren'); at2(s.players[1], 12); run(s, 120); eq(s.players[0].y, 400, 'kom ned');
    // Badringen: hammeren blir aldri massiv oppå noen
    s = world(held(), 2); at2(s.players[1], 12); run(s, 90); at2(s.players[0], 21.2); s.players[0].ring = true; run(s, 70, () => ({ p1: { left: true } })); eq(s.deathsTotal, 0, 'badringen tok støyten'); ok(!obj(s, 'h').wall, 'massiv oppå noen'); run(s, 70, i => i < 2 ? {} : R0()); ok(obj(s, 'h').wall, 'massiv når det er fritt');
    // Den rosa knappen slipper den løs. Én gang per trykk.
    s = world([hammer('h', 10, 5.4, 4, { dropBy: PINK }), button('k', PINK, 20, 11)], 2); at2(s.players[0], 11.2); run(s, 100); eq(s.deathsTotal, 0, 'ingen trykker'); at2(s.players[1], 20);
    ev = run(s, 400); eq(ev.filter(e => e.type === 'slam').length, 1, 'ett trykk, ett slag'); eq(deaths(ev).length, 1, 'traff');
    // Sidelengs og oppover, og et annet utseende klemmer
    s = world([hammer('h', 14, 9.4, 4, { dir: 'left', period: 90, skin: 'skuff' })]); at2(s.players[0], 12); dies(s, run(s, 140), 'klem');
    s = world([pinner('h', 10, 3, 4, { near: true })]); dies(s, run(s, 200, i => ({ p0: { right: s.players[0].x < 10.2 * T } }), () => s.deathsTotal), 'pinner');
  },

  band() {
    let s = world([belt('b', 10, 11, 10, 120)], 2, { solids: [ground(0, 11, 10, 14), ground(10, 12, 10, 14), ground(20, 11, 40, 14)] }), [p, q] = s.players; at2(p, 12); at2(q, 12, 10);
    run(s, 2); const x = p.x; run(s, 60); ok(Math.abs(p.x - x - 120) <= 2, 'farten ' + (p.x - x)); eq(q.x, p.x, 'den på hodet følger med'); eq(q.y, p.y - 40, 'tårnet står');
    run(s, 40, L0); ok(p.x > x, 'går i motbakke men sakte'); run(s, 15, R0); const a = p.x; run(s, 1, () => ({ p0: { jump: true, right: true } })); run(s, 80, R0, () => p.ground); ok(p.x - a > 160, 'farten følger med i hoppet ' + (p.x - a));
    s = world([belt('b', 10, 11, 10, 100, { flip: 60 })], 1, { solids: [ground(0, 11, 10, 14), ground(20, 11, 40, 14)] }); p = s.players[0]; at2(p, 15); const v = []; for (let i = 0; i < 240; i++) { step(s, {}); v.push(obj(s, 'b').v); } ok(v[10] === 100 && v[70] === -100 && v[130] === 100, 'snur i takt'); ok(Math.abs(p.x - 15 * T + 18) < 10, 'tilbake der den var');
    s = world([belt('b', 10, 11, 10, 100, { flipBy: PINK }), button('k', PINK, 25, 11)], 2, { solids: [ground(0, 11, 10, 14), ground(20, 11, 40, 14)] }); run(s, 5); eq(snapshot(s).objects[0].v, 100, 'rett vei'); at2(s.players[1], 25); run(s, 5); eq(snapshot(s).objects[0].v, -100, 'snudd av knappen');
    s = world([belt('b', 10, 9, 6, 60, { thin: true })]); at2(s.players[0], 12, 11); run(s, 60, i => ({ p0: { jump: i < 5 } })); ok(s.players[0].y === 9 * T - 40, 'hoppes gjennom nedenfra');
  },

  ert() {
    let s = world([shot('e', 30, 10, 'left', { period: 60, v: 240 })]), p = s.players[0]; const o = obj(s, 'e'); at2(p, 10);
    dies(s, run(s, 400, () => ({}), () => s.deathsTotal), 'ert');
    ok(o.peas.length <= 6 && snapshot(s).objects.filter(q => q.type === 'pea').length === o.peas.length, 'fast antall erter');
    // Samme tikk gir samme sted, også når noen kommer og går
    s = world([shot('e', 30, 9, 'left', { period: 60, v: 240 })], 3); const t = world([shot('e', 30, 9, 'left', { period: 60, v: 240 })], 3);
    run(s, 200); run(t, 150); removePlayer(t, 'p2'); run(t, 50); eq(JSON.stringify(obj(s, 'e').peas), JSON.stringify(obj(t, 'e').peas), 'ertene hoppet');
    // Den som står foran, redder den bak: hver ert tar bare én
    s = world([shot('e', 30, 10, 'left', { period: 300, v: 240 })], 2); at2(s.players[0], 10); at2(s.players[1], 12); let ev = run(s, 560); eq(deaths(ev).length, 1, 'én ert, én snack'); eq(deaths(ev)[0].who, 'p1', 'den foran');
    // Stopper i vegger, og i en hammer som ligger
    s = world([shot('e', 30, 10, 'left', { period: 60, v: 240 })], 1, { solids: [ground(0, 11, 60, 14), K.brick(20, 9, 1, 2)] }); at2(s.players[0], 10); run(s, 400); eq(s.deathsTotal, 0, 'gikk gjennom veggen');
    s = world([shot('e', 30, 10, 'left', { period: 60, v: 240 }), hammer('h', 19, 5.4, 4, { upBy: RED }), button('k', RED, 5, 11)], 2); at2(s.players[0], 10); at2(s.players[1], 8); run(s, 300); eq(s.deathsTotal, 0, 'gikk gjennom hammeren');
    at2(s.players[1], 5); run(s, 300, () => ({}), () => s.deathsTotal); eq(s.deathsTotal, 1, 'fri bane når den holdes oppe');
    // I bue, og slått av av en venn
    s = world([shot('e', 30, 10, 'left', { period: 200, phase: 198, vx: -200, vy: -300, g: 600 })]); let top = 999; run(s, 80, () => { top = Math.min(top, ...obj(s, 'e').peas.filter(e => e.on).map(e => e.y)); return {}; }); ok(top < 350, 'buen er flat ' + top);
    s = world([shot('e', 30, 10, 'left', { period: 60, v: 240, offBy: RED }), button('k', RED, 40, 11)], 2); at2(s.players[0], 10); at2(s.players[1], 40); run(s, 400); eq(s.deathsTotal, 0, 'skrudd av');
  },

  sprett() {
    let s = world([pad('t', 10, 11, { vy: 900 })]), p = s.players[0]; at2(p, 10.8, 8); let top = 999, ev = run(s, 120, () => { top = Math.min(top, p.y); return {}; }); const high = 400 - top; ok(high > 240 && high < 280, 'høyden ' + high); ok(ev.some(e => e.type === 'spring'), 'lyd');
    // Med sidefart lander man lenger borte, men man kan styre mot
    const land = dir => { s = world([pad('t', 10, 11, { vy: 800, vx: 150 })]); p = s.players[0]; at2(p, 10.8, 10); run(s, 200, () => ({ p0: dir }), () => p.ground && s.tick > 20); return p.x; };
    const free = land({}), left = land({ left: true }), right = land({ right: true }); ok(free > 13 * T && left < 10.4 * T && right > free + 150, `styring ${left} ${free} ${right}`);
    s = world([pad('t', 10, 11, { vy: 900 })], 3); s.players.forEach((q, i) => at2(q, 10.8, 9 - i)); top = 999; run(s, 60, () => { top = Math.min(top, s.players[0].y); return {}; }); ok(400 - top > 230, 'tårnet spratt ikke ' + (400 - top));
  },

  jag() {
    // Ballen: venter på noen, varsler, ruller i jevn fart, og begynner på nytt når løypa er tom
    const kula = () => [ball('k', 8, 11, 40, { speed: 150, delay: 30, zone: area(14, 5, 26, 6), run: area(7, 0, 40, 11) })];
    let s = world(kula()), o = obj(s, 'k'), p = s.players[0]; run(s, 100); eq(o.x, 8 * T, 'skal vente'); at2(p, 15);
    let ev = run(s, 400, () => ({}), () => s.deathsTotal); dies(s, ev, 'ball'); run(s, 2); eq(o.x, 8 * T, 'tilbake til start'); eq(o.st, 0, 'venter igjen');
    at2(p, 15); const x = []; ev = run(s, 90, i => { x.push(o.x); return R0(); }); eq(s.deathsTotal, 1, 'den som løper, slipper unna'); ok(Math.abs(x[89] - x[59] - 75) <= 1, 'jevn fart ' + (x[89] - x[59]));
    // Framme: ufarlig, og klar igjen når alle er ute
    s = world(kula()); o = obj(s, 'k'); p = s.players[0]; at2(p, 15); run(s, 1100, i => ({ p0: { right: p.x < 45 * T } })); eq(o.st, 3, 'framme'); eq(s.deathsTotal, 0, 'traff noen'); run(s, 60, R0); eq(o.st, 0, 'klar igjen');
    // Tidevannet er sjokolade: beskyttelsen hjelper ikke, og det blir stående høyt til alle er ute
    const flo = more => [tide('v', 10, 12, 10, 8, { speed: 60, delay: 20, zone: area(10, 4, 10, 8), run: area(9, 0, 12, 14), ...more })];
    s = world(flo()); o = obj(s, 'v'); at2(s.players[0], 15); s.players[0].safe = 999; dies(s, run(s, 200, () => ({}), () => s.deathsTotal), 'tidevann', 'fall'); run(s, 2); eq(o.y, 12 * T, 'sank ikke');
    // To i løypa: den ene dør, og vannet stiger videre for den andre. Dør begge, er det over.
    s = world(flo(), 2, { solids: [ground(0, 11, 60, 14), thin(10, 7, 10)] }); o = obj(s, 'v'); at2(s.players[0], 12); at2(s.players[1], 14, 7); run(s, 300); eq(s.deathsTotal, 1, 'bare den nederste'); eq(o.y, 8 * T, 'helt oppe'); eq(o.st, 3, 'framme');
    // Sjekkpunkt midt i løypa (det bør ikke finnes, men skal ikke bli en evig runddans)
    s = world([tide('v', 0, 12, 20, 8, { speed: 200, delay: 60 })]); ev = run(s, 1200); ok(deaths(ev).length < 17, 'runddans ' + deaths(ev).length);
    // Løype i flere deler
    s = world([ball('k', 8, 11, 0, { path: [[320, 320], [600, 320], [600, 100]], zone: area(14, 5, 40, 6), run: area(7, 0, 50, 11), speed: 300 })]); at2(s.players[0], 40); run(s, 150); ok(obj(s, 'k').x === 600 && obj(s, 'k').y < 320, 'fulgte ikke løypa');
  },

  etter() {
    let s = world([mimic('m', 10, 11)]), ev = run(s, 200, R0, () => s.deathsTotal); dies(s, ev, 'dor'); ok(ev.some(e => e.type === 'eat'), 'nam'); eq(snapshot(s).objects[0].st, 2, 'munnen er åpen'); run(s, 60); eq(obj(s, 'm').st, 0, 'ser ut som en dør igjen');
    s = world([mimic('m', 10, 11, { only: 'key' })]); run(s, 200, R0); eq(s.deathsTotal, 0, 'bryr seg bare om nøkkelen'); s.players[0].hasKey = true; s.key.holder = 'p0'; at2(s.players[0], 10.7); run(s, 1); eq(s.deathsTotal, 1, 'spiste den med nøkkelen'); eq(s.players[0].hasKey, false, 'nøkkelen slapp unna');
    s = world([mimic('m', 10, 11, { full: 2 })], 4); s.players.forEach((p, i) => at2(p, 7 - i)); ev = run(s, 160, () => Object.fromEntries(s.players.map(p => [p.id, { right: p.deaths === 0 }]))); eq(deaths(ev).length, 2, 'mett etter to'); eq(obj(s, 'm').st, 3, 'mett');
  },

  dor() {
    const more = { door: door(20, 11, { flee: [at(30, 11), at(40, 11)] }), key: key(5, 11), checkpoints: [cp(3, 11, 0, 6), cp(25, 11, 24, 60)] };
    let s = world([], 2, more), p = s.players[0], ev = [];
    ev = run(s, 900, () => ({ [s.players.find(q => q.hasKey)?.id || 'p0']: { right: true } }), () => s.door.open);
    eq(ev.filter(e => e.type === 'flee').length, 2, 'flykter to ganger'); eq(s.door.x, 40 * T, 'blir stående'); ok(s.door.open, 'lar seg åpne til slutt'); eq(snapshot(s).door.st, 3, 'utslitt'); eq(snapshot(s).door.i, 2, 'nummer');
    // Døra glemmer ikke hvor den er når noen går, og den kan ikke tas mens den løper
    s = world([], 3, more); const h = () => s.players.find(q => q.hasKey); run(s, 900, () => ({ [h()?.id || 'p2']: { right: true } }), () => s.door.run); ok(s.door.run, 'løper'); run(s, 5); const x = s.door.x; removePlayer(s, s.players.find(q => !q.hasKey).id); ok(s.door.x === x && s.door.run, 'glemte hvor den var');
    at2(h(), (s.door.x + 60) / T); step(s, {}); ok(!s.door.open, 'tatt i farta');
    // Uten nøkkel bryr den seg ikke
    s = world([], 1, { ...more, key: key(58, 11) }); at2(s.players[0], 20.5); run(s, 30); eq(s.door.x, 20 * T, 'redd uten grunn');
  },

  regler() {
    const cps = [cp(3, 11, 0, 6), cp(22, 11, 20, 28), cp(42, 11, 40, 60)];
    // Felles sjekkpunkt: den svakeste kommer etter ved å dø
    let s = world([spikes('a', 10, 11, 1)], 3, { checkpoints: cps }); at2(s.players[0], 24); run(s, 3); eq(snapshot(s).cp, 1, 'gruppa er framme'); run(s, 200, () => ({ p1: { right: true } }), () => s.deathsTotal); ok(s.players[1].x > 20 * T, 'heisen'); ok(s.players[2].x < 6 * T, 'den som ikke døde, står der den sto');
    addPlayer(s, { id: 'ny', name: 'Ny', char: 3 }); ok(s.players[3].x > 20 * T && s.players[3].safe > 0, 'den nye kommer inn hos gruppa');
    at2(s.players[0], 4); run(s, 3); eq(s.gcp, 1, 'går aldri tilbake');
    // I lufta over området teller ikke, og ikke på hodet til noen
    s = world([], 2, { checkpoints: cps }); at2(s.players[0], 24, 7); step(s, {}); eq(s.gcp, 0, 'må stå trygt');
    // Nøkkelen: dør holderen, kommer den til sjekkpunktet. En glemt nøkkel kommer etter.
    s = world([spikes('a', 30, 11, 1)], 2, { checkpoints: cps, key: key(24, 11) }); at2(s.players[0], 24); run(s, 5); ok(s.players[0].hasKey, 'tok nøkkelen');
    let ev = run(s, 200, R0, () => s.deathsTotal); eq(deaths(ev).length, 1, 'døde'); ok(!s.players[0].hasKey && s.key.holder === null && Math.abs(s.key.x - 22 * T) < 20, 'nøkkelen skal ligge ved sjekkpunktet'); run(s, 3); ok(s.players[0].hasKey, 'rett i fanget');
    removePlayer(s, 'p0'); eq(s.key.holder, null, 'holderen gikk'); at2(s.players[0], 42); run(s, 5); ok(Math.abs(s.key.x - 42 * T) < 60 || s.players[0].hasKey, 'nøkkelen kom ikke etter');
    s = world([], 2, { checkpoints: cps, key: key(24, 9) }); at2(s.players[0], 42); run(s, 60, () => ({}), () => s.players[0].hasKey); ok(s.players[0].hasKey, 'en nøkkel ingen tok, kommer også etter');
    s = world([], 2, { checkpoints: cps, key: key(30, 8) }); const kx = s.key.x; at2(s.players[0], 24); run(s, 5); eq(s.key.x, kx, 'en nøkkel som ligger foran, blir liggende'); removePlayer(s, 'p1'); eq(s.key.x, kx, 'også når noen går');
    // Badring etter 15, 23 og 31 dødsfall uten framgang. Tåler én.
    s = world([spikes('a', 10, 11, 4)], 1, { checkpoints: cps, solids: [ground(0, 11, 60, 14), K.brick(14, 0, 1, 11)] }); const p = s.players[0]; ev = []; const rings = [];
    for (let i = 0; i < 9000 && p.deaths < 24; i++) { step(s, R0()); sane(s); ev.push(...s.events); if (s.events.some(e => e.type === 'ring' && e.cause === 'ny')) { rings.push(p.deaths); at2(p, 9); } }
    eq(rings.join(), '15,23', 'når badringen kommer'); eq(ev.filter(e => e.type === 'ring' && e.cause === 'sprakk').length, 2, 'og går'); eq(deaths(ev).length, p.deaths, 'dødsfall mot hendelser');
    p.ring = true; at2(p, 10.5); step(s, {}); eq(p.ring, false, 'brukt'); eq(p.safe, 60, 'et øyeblikks fred'); eq(p.deaths, 24, 'ikke død'); at2(p, 24); run(s, 3); eq(p.pity, 0, 'framgang nullstiller');
    // Badring i sjokoladen: høyt nok til å komme tilbake på land
    for (const deep of [choco(10, 12.2, 5, 14), choco(10, 13.9, 5, 14)]) {
      s = world([], 1, { solids: [ground(0, 11, 10, 14), deep, ground(15, 11, 45, 14)] }); s.players[0].ring = true; run(s, 300, R0); eq(s.deathsTotal, 0, 'badringen i sjokoladen'); ok(s.players[0].x > 15 * T, 'kom ikke på land');
    }
    s = world([], 1, { solids: [ground(0, 11, 10, 14), ground(14, 11, 46, 14)] }); s.players[0].ring = true; run(s, 300, R0); eq(s.deathsTotal, 0, 'badringen i et bunnløst hull');
    s = world([], 1, { solids: [ground(0, 11, 10, 14), ground(16, 11, 44, 14)] }); dies(s, run(s, 300, R0, () => s.deathsTotal), 'sjokolade', 'fall');
    // To farer samtidig er ett dødsfall
    s = world([spikes('a', 10, 11, 2), spikes('b', 10, 11, 2), mimic('m', 10, 11)]); at2(s.players[0], 10.7); dies(s, run(s, 1), 'pigg'); run(s, 60); eq(s.deathsTotal, 1, 'dobbelt');
    // Ti som starter på nytt samtidig, får plass
    s = world([spikes('a', 10, 11, 20)], 10); s.players.forEach((q, i) => at2(q, 11 + i)); ev = run(s, 2); eq(deaths(ev).length, 10, 'alle ti'); eq(s.deathsTotal, 10, 'summen');
  },

  rester() {
    const pit = [ground(0, 11, 10, 14), ground(10, 11.5, 8, 14), ground(18, 11, 42, 14)], z = { solids: pit, remains: [area(9, 0, 10, 14)] };
    let s = world([spikes('a', 10, 11.5, 8)], 1, z), p = s.players[0]; const rests = () => s.rest.filter(r => r.st);
    eq(snapshot(s).objects.filter(o => o.type === 'rest').length, 12, 'fast antall');
    run(s, 200, R0, () => s.deathsTotal); run(s, 5); eq(rests().length, 1, 'én pakke'); const r = rests()[0]; ok(r.y < 11 * T, 'ligger oppå piggene ' + r.y); eq(snapshot(s).objects.find(o => o.type === 'rest' && o.st).v, 0, 'hvem sin');
    at2(p, (r.x + 18) / T, 10.5); run(s, 60); ok(p.ground && p.sup === r && s.deathsTotal === 1, 'bærer en venn');
    // Alene: samme person ofrer seg til det går. Hvert offer hjelper. Blindt løp over gir aldri mer enn det trengs.
    s = world([spikes('a', 10, 11.5, 8)], 1, z); p = s.players[0];
    run(s, 6000, () => { const f = s.rest.filter(q => q.st).map(q => q.x + 36), edge = f.length ? Math.max(...f) : 400; return { p0: { right: true, jump: p.x + 36 > Math.min(edge, 400) - 12 && p.ground && !p.held } }; }, () => p.x > 18 * T);
    ok(p.x > 18 * T, 'kom aldri over'); ok(s.deathsTotal <= 8, 'for mange offer ' + s.deathsTotal); const alone = s.deathsTotal;
    // Varer i 20 sekunder, varsler de to siste, og høyst tolv om gangen: den eldste forsvinner først
    s = world([spikes('a', 10, 11.5, 8)], 1, { ...z, restTicks: 300 }); p = s.players[0]; at2(p, 12, 11.4); run(s, 2); eq(rests().length, 1, 'pakke'); run(s, 200); eq(rests()[0].st, 1, 'varsler'); run(s, 110); eq(rests().length, 0, 'borte');
    s = world([spikes('a', 10, 11.5, 8)], 1, z); p = s.players[0]; for (let i = 0; i < 20; i++) { p.ring = false; at2(p, 11 + (i % 6), 11.5); run(s, 3); } eq(rests().length, 12, 'høyst tolv'); eq(s.deathsTotal, 20, 'tjue'); ok(Math.max(...rests().map(q => q.t)) < 40, 'den eldste skal vike');
    // Flyter i sjokoladen
    s = world([], 1, { solids: [ground(0, 11, 10, 14), choco(10, 12.2, 6, 14), ground(16, 11, 44, 14)], remains: [area(9, 0, 8, 14)] }); p = s.players[0]; run(s, 200, R0, () => s.deathsTotal); run(s, 5); ok(Math.abs(rests()[0].y - 12.2 * T + 4) <= 1, 'flyter ' + rests()[0].y); at2(p, (rests()[0].x + 18) / T, 12); run(s, 60); eq(s.deathsTotal, 1, 'bærer i sjokoladen');
    // Ingen pakke utenfor området, og ingen inni en vegg
    s = world([spikes('a', 30, 11, 2)], 1, z); at2(s.players[0], 31); run(s, 3); eq(s.deathsTotal, 1, 'døde'); eq(rests().length, 0, 'utenfor området');
    ok(!s.full.some(w => rests().some(q => hit(q, w))), 'inni en vegg');
    return `alene over åtte ruter pigger på ${alone} offer`;
  },

  // Tilfeldig trykking på de ekte brettene mens folk kommer og går: ingenting ryker, og tellingen stemmer.
  folk() {
    let c = 0, dead = 0;
    WORLD2.forEach((L, k) => { for (const n of [1, 2, 5, 10]) for (let seed = 1; seed <= 2; seed++) {
      const r = rng(seed * 97 + n * 7 + k), s = createState(5 + k, mk(n)), hold = {}; let seen = 0, id = 10, falls = 0; const w = `${L.id} n=${n} frø ${seed}`;
      for (let i = 0; i < 5400 && s.status !== 'won'; i++) {
        const inp = {}; for (const p of s.players) { const h = hold[p.id] ||= { t: 0, d: 0 }; if (h.t-- <= 0) { h.t = 5 + r() * 70 | 0; h.d = r() < 0.6 ? 1 : r() < 0.5 ? -1 : 0; } inp[p.id] = { left: h.d < 0, right: h.d > 0, jump: r() < 0.25 }; }
        const g = s.gcp; step(s, inp); sane(s, w); ok(s.gcp >= g, w + ' sjekkpunktet gikk tilbake'); const d = deaths(s.events); seen += d.length;
        ok(d.every(e => ['sjokolade', 'pigg', 'gulv', 'hammer', 'pinner', 'istapp', 'ert', 'ball', 'tidevann', 'dor', 'klem'].includes(e.cause) && e.who), w + ' uten årsak'); ok(new Set(d.map(e => e.who)).size === d.length, w + ' døde to ganger i samme tikk');
        if (i % 400 === 399) { if (r() < 0.5 && s.players.length < 10) addPlayer(s, { id: 'n' + id++, name: 'Ny', char: 1 }); else if (s.players.length > 1) removePlayer(s, s.players[r() * s.players.length | 0].id); sane(s, w + ' etter bytte'); }
      }
      eq(s.deathsTotal, seen, w + ' telling'); eq(s.deathsLevel, seen, w + ' telling på brettet'); c++; dead += seen;
    } });
    return `${c} spill, ${dead} dødsfall talt riktig`;
  },

  likt() {
    for (let k = 0; k < WORLD2.length; k++) {
      const once = () => { const s = createState(5 + k, mk(6)), r = rng(k + 1); let h = ''; for (let i = 0; i < 2400; i++) { step(s, Object.fromEntries(s.players.map(p => [p.id, { right: r() < 0.8, left: r() < 0.1, jump: r() < 0.2 }]))); if (i === 900) removePlayer(s, 'p3'); if (i % 60 === 0) h += JSON.stringify(snapshot(s)); } return h; };
      ok(once() === once(), WORLD2[k].id + ' er ikke forutsigbart');
    }
    for (const f of ['sim.js', 'hazards.js', 'world2.js', 'w2/kit.js', ...WORLD2.map(L => `w2/${L.id}.js`)]) ok(!/Math\.random|Date\b|performance/.test(readFileSync(new URL('../js/' + f, import.meta.url), 'utf8')), f + ' bruker tilfeldighet eller klokke');
    // Verden 1 merker ingenting: samme felter som før i bildet og i hendelsene
    const s = createState(2, mk(3)), ev = []; for (let i = 0; i < 400; i++) { step(s, { p1: { right: true } }); ev.push(...s.events); }
    const q = snapshot(s); eq(Object.keys(q.players[0]).join(), 'id,name,char,x,y,vx,vy,face,ground,hasKey,done,deaths', 'spillerfelter i verden 1'); ok(!('cp' in q), 'cp i verden 1'); ok(ev.some(e => e.type === 'fall') && ev.every(e => Object.keys(e).join() === (e.type === 'fall' ? 'type,x,y,id' : 'type,x,y')), 'hendelser i verden 1');
  },

  roboter() {
    // Finner veien over et hull med pigger på andre siden, og måler hvor romslig hvert hopp er
    const s = world([spikes('a', 17, 11, 2)], 1, { solids: [ground(0, 11, 10, 14), choco(10, 12.2, 3, 14), ground(13, 11, 47, 14)] }), before = JSON.stringify(snapshot(s));
    const q = find(s, 'p0', { x: 22 * T }); ok(q.ok, 'fant ikke veien'); eq(JSON.stringify(snapshot(s)), before, 'søket rørte spillet');
    const c = copy(s); for (const i of q.inputs) step(c, { p0: i }); eq(c.deathsTotal, 0, 'planen dør'); ok(Math.abs(c.players[0].x + 18 - 22 * T) < 17, 'planen kommer ikke fram');
    ok(find(world([spikes('a', 10, 11, 9)]), 'p0', { x: 22 * T }, { budget: 800 }).ok === false, 'gikk gjennom piggene');
    const w = windows(s, 'p0', q.inputs); eq(w.length, 2, 'to hopp'); ok(w.every(v => v.window > 3 && v.window < 60), 'vinduer ' + JSON.stringify(w)); ok(odds(s, 'p0', q.inputs, { noise: 0 }) === 1, 'uten skjelving går det alltid');
    // Et helt spill, to ganger likt
    const L = LEVELS.length - 1, a = play(L, { n: 2, seed: 3 }), b = play(L, { n: 2, seed: 3 }); ok(a.won, 'robotene vant ikke'); eq(a.ticks + '/' + a.deaths, b.ticks + '/' + b.deaths, 'samme frø');
    const bad = []; WORLD2.forEach((_, k) => bad.push(...check(5 + k).errors.map(e => `brett ${6 + k}: ${e}`))); ok(!bad.length, bad.join('; '));
    world([spikes('a', 2, 11, 3)]); ok(check(LEVELS.length - 1).errors.some(e => /dør av å stå/.test(e)), 'kontrollen skal si fra om pigger på startstedet');
    return `hoppvinduer ${w.map(v => v.window).join(' og ')} tikk`;
  },

  async bilde() {
    // Ti spillere og 60 farer i full sving, gjennom den ekte pakkingen i net.js
    const objs = []; for (let i = 0; i < 60; i++) { const x = 7 + i * 0.7, id = 'h' + i; objs.push([() => hammer(id, x, 5.4, 4, { period: 150, phase: i * 7 }), () => spikes(id, x, 11, 0.6, { cycle: { on: 40, off: 80, phase: i * 5 } }), () => crumble(id, x, 8, 1), () => belt(id, x, 9, 0.6, 80, { thin: true, flip: 90 }), () => istapp(id, x, 4, 5, { near: true }), () => shot(id, x, 6, i % 2 ? 'left' : 'right', { period: 120 })][i % 6]()); }
    const s = world(objs, 10, { remains: [area(0, 0, 60, 14)] }), r = rng(4), src = readFileSync(new URL('../js/net.js', import.meta.url), 'utf8') + '\nexport { createPacker };';
    const { createPacker } = await import('data:text/javascript,' + encodeURIComponent(src)), pack = createPacker(); let us = 0, sum = 0, max = 0, base = 0, snaps = 0, ver = 0, ev = [], snapUs = 0; const N = 3600;
    for (let i = 0; i < N; i++) {
      const inp = Object.fromEntries(s.players.map((p, k) => [p.id, { right: (i + k * 31) % 200 < 130, left: (i + k * 31) % 200 > 150, jump: r() < 0.1 }]));
      let t = performance.now(); step(s, inp); us += performance.now() - t; ev.push(...s.events); if (i % 2) continue;
      t = performance.now(); const q = snapshot(s); snapUs += performance.now() - t; q.events = ev; ev = []; const m = pack({ type: 'snap', s: q }), len = m.body.length + JSON.stringify(m.events).length; sum += len; max = Math.max(max, len); base = m.baseText.length; ver = m.version; snaps++;
    }
    eq(ver, 1, 'hele bildet skal bare sendes én gang'); const plain = JSON.stringify({ ...snapshot(s), solids: [] }).length;
    ok(sum / snaps < 1300, 'for stort i snitt ' + sum / snaps); const step1 = us / N * 1000; if (process.env.VIS) { const q = snapshot(s), m = JSON.parse('{' + pack({ s: q }).body + '}').c; console.log(m.map(c => JSON.stringify(c).length), q.objects.reduce((a, o, i) => { const r = m[2].find(z => z[0] === i); if (r) a[o.type] = (a[o.type] || 0) + JSON.stringify(r).length; return a; }, {})); } ok(step1 < 1500, 'for tregt ' + step1);
    // De ekte brettene med ti
    const real = WORLD2.map((L, k) => { const w = createState(5 + k, mk(10)), p2 = createPacker(); let a = 0, b = 0, c = 0, e = [], u = 0; for (let i = 0; i < 2400 && w.status !== 'won'; i++) { const inp = Object.fromEntries(w.players.map((p, j) => [p.id, { right: (i + j * 31) % 200 < 150, jump: r() < 0.1 }])), t = performance.now(); step(w, inp); u += performance.now() - t; e.push(...w.events); if (i % 2) continue; const m = p2({ type: 'snap', s: { ...snapshot(w), events: e } }), len = m.body.length + JSON.stringify(m.events).length; e = []; a += len; b = Math.max(b, len); c++; } return `${L.id} ${(a / c).toFixed(0)}/${b} (${(u / c / 2 * 1000).toFixed(0)} µs)`; });
    return `60 farer og 10 spillere: ${step1.toFixed(0)} µs per tikk, ${(snapUs / snaps * 1000).toFixed(0)} µs per bilde; ${(sum / snaps).toFixed(0)} tegn i snitt, ${max} på det meste, ${plain} for et helt bilde (grunnlaget ${base}). Brettene: ${real.join(', ')}`;
  },
};

let bad = 0;
for (const [name, f] of Object.entries(tests)) {
  if (process.argv[2] && name !== process.argv[2]) continue;
  const t = Date.now();
  try { console.log(`OK   ${name}: ${await f() || ''} (${Date.now() - t} ms)`); } catch (e) { bad++; console.log(`FEIL ${name}: ${e instanceof Fail ? e.message + '\n' + e.stack.split('\n').filter(l => /hazards\.test/.test(l)).slice(1, 5).join('\n') : e.stack}`); }
}
process.exit(bad ? 1 : 0);
