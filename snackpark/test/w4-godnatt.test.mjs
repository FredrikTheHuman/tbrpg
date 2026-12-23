// Brett 17, «God natt!»: alle kravene i planen, og det som er eget for senga.
//   node snackpark/test/w4-godnatt.test.mjs [ord …]
import { createState, step } from '../js/sim.js';
import { present, awake } from '../js/folk.js';
import { mk } from './bots4.mjs';
import { krav, kjor, ok, eq } from './w4-krav.mjs';

const T = 40, seng = s => s.objects.find(o => o.id === 'seng'), get = (s, id) => s.objects.find(o => o.id === id);
const steps = { badet: s => seng(s).st === 2, heisen: s => seng(s).m.down === 1, parkeringen: s => seng(s).x === 52 * T, kjelleren: s => s.players.some(p => p.y > 22 * T && p.x > 80 * T && p.x < 92 * T), avsatsen: s => seng(s).x > 79 * T, trappa: s => seng(s).st === 4 && seng(s).x > 105 * T, framme: s => !!seng(s).m.done };
const { tests, play, won, ix, sek } = await krav('godnatt', { steps });
const LEFT = { left: true }, RIGHT = { right: true }, all = (s, k) => Object.fromEntries(s.players.map(p => [p.id, k]));
const put = (s, p, x, y) => Object.assign(p, { x: Math.round(x * T), y: Math.round(y * T) - p.h, vx: 0, vy: 0, sup: null, away: 0, then: '' });
const park = (s, x, y, br = -1) => { const o = seng(s); o.x = Math.round(x * T); o.y = y * T - o.h; Object.assign(o.m, { br, v: 0, vy: 0, r: 0, down: 0 }); if (br >= 0) { o.m.last = br; o.m.seen = (2 << br) - 1; } return o; };
// Er det plass til en som dytter på den siden, med gulv under?
const roomy = (s, o, d) => { const r = { x: d > 0 ? o.x - 42 : o.x + o.w + 2, y: o.y, w: 40, h: 39 }, hit = (a, b) => Math.min(a.x + a.w, b.x + b.w) > Math.max(a.x, b.x) && Math.min(a.y + a.h, b.y + b.h) > Math.max(a.y, b.y); return r.x > 0 && !s.full.some(w => hit(w, r)) && [...s.full, ...s.thin].some(w => hit(w, { ...r, y: o.y + 40, h: 2 })); };
const MOVE = i => (i % 60 < 4 ? LEFT : i % 60 > 29 && i % 60 < 34 ? RIGHT : {});

tests['senga: hvor den enn står, våkner alle ti levende innen 10 s'] = () => {
  let worst = 0; const spots = [...Array(12)].map((_, x) => [x, 10]).concat([...Array(5)].map((_, i) => [23 + i, 10]), [...Array(43)].map((_, i) => [29 + i, 16]), [...Array(21)].map((_, i) => [70 + i, 16]));
  for (const [x, y] of spots) {
    const s = createState(ix, mk(10)); park(s, x, y); if (x >= 52) { get(s, 'k1').m.on = 1; get(s, 'k1').wall = false; } if (x >= 83) { get(s, 'k2').m.on = 1; get(s, 'k2').wall = false; } seng(s).m.seen = 31;
    for (const p of s.players) s.mod.die(s, p, 'h_bad'); let t = 0; const woke = new Set();
    for (; t < 600 && woke.size < 10; t++) { step(s, all(s, MOVE(t))); for (const e of s.events) if (e.type === 'vakne') woke.add(e.who); }
    eq(woke.size, 10, `senga i ${x},${y}`); worst = Math.max(worst, t);
  } return `lengst ${(worst / 60).toFixed(1)} s, ${spots.length} steder`;
};
tests['senga: skjøvet hvor som helst av én som bare vil til venstre, ender den alltid i en krok eller der noen kan dytte den videre'] = () => {
  const out = []; for (const [x, y, br] of [[5, 10, 0], [25.4, 10, 1], [36, 16, 2], [66, 16, 3], [80, 16, 4]]) {
    const s = createState(ix, mk(2)); const o = park(s, x, y, br); let t = 0, moved = false, home = 0, calm = false;
    for (; t < 3600 && home < 60; t++) { if (o.st === 3 || o.st === 2) calm = true; const p = s.players[0]; if (!calm && present(p) && Math.abs(p.y + 40 - y * T) > 4 || p.x < o.x + o.w - 40 && o.st !== 3) put(s, p, o.x / T + 4.02, (o.y + 40) / T); step(s, { p0: calm ? {} : LEFT, p1: MOVE(t) }); if (o.st === 1) moved = true; home = moved && t > 200 && o.st === 0 && (o.m.br >= 0 || roomy(s, o, 1)) ? home + 1 : 0; if (o.st === 3) moved = true; if (moved && o.st === 3) { put(s, s.players[0], 1, 10); } }
    ok(home >= 60, `fra ${x}: står i ${(o.x / T).toFixed(1)},${o.y / T + 1} med st ${o.st}`); out.push(`${x}→${(o.x / T).toFixed(1)}`);
  } return out.join(' ');
};
tests['senga: ti i badet i samme tikk, tre ganger. Den står'] = () => {
  const s = createState(ix, mk(10)), o = park(s, 25.4, 10, 1); for (let k = 0; k < 3; k++) { s.players.forEach((p, i) => put(s, p, 14.4 + i * 0.78, 9.7)); for (let t = 0; t < 260; t++) { step(s, all(s, t % 60 < 2 ? { jump: true } : {})); } eq(s.deathsTotal, 10 * (k + 1), 'netter'); }
  eq(o.x, 25.4 * T, 'står'); eq(o.m.br, 1, 'i kroken');
};
tests['senga: ti under lysekrona, og de som vil, kommer seg unna på første forsøk'] = () => {
  const s = createState(ix, mk(10)), o = park(s, 52, 16); o.m.seen = 7; for (const p of s.players) { p.away = 0; s.mod.home(s, p); } let drops = 0, was = 0; const k = get(s, 'krone');
  for (let t = 0; t < 1200; t++) { step(s, all(s, MOVE(t))); if (k.st === 2 && was !== 2) drops++; was = k.st; eq(o.x, 52 * T, 'senga står'); } ok(drops >= 4 && s.deathsTotal >= 30, `${drops} slag, ${s.deathsTotal} netter`);
  // Én som reagerer 40 tikk etter at den våknet, går til venstre og er ute i tide
  const u = createState(ix, mk(1)), b = park(u, 52, 16); b.m.seen = 7; u.mod.home(u, u.players[0]); for (let t = 0; t < 200; t++) step(u, { p0: t > 40 && u.players[0].x > 47 * T ? LEFT : {} }); eq(u.deathsTotal, 0, 'unna i tide');
};
tests['senga: på rista i kjellergulvet synker den ikke, og den kan alltid dyttes videre'] = () => {
  for (const x of [71, 72, 73, 74, 75]) for (const from of ['v', 'h']) { const s = createState(ix, mk(1)), o = park(s, x, 16); o.m.seen = 15; o.m.last = 3; const p = s.players[0]; put(s, p, from === 'v' ? Math.min(71.2, x - 0.95) : x + 4.05, 16); for (let t = 0; t < 40; t++) step(s, { p0: {} }); eq(o.y, 15 * T, 'bæres');
    if (from === 'v' && x > 72 || from === 'h' && x < 74) continue; const X = o.x; for (let t = 0; t < 60; t++) step(s, { p0: from === 'v' ? RIGHT : LEFT }); ok(Math.abs(o.x - X) > 20, `dyttes fra ${from} ved ${x}`); }
};
tests['senga: den som har nøkkelen, dør på hvert trinn av turen'] = () => {
  let n = 0, last = 0; const q = won(play({ n: 4, seed: 9, each(s) { const o = seng(s); if (o.st !== 4) return; const h = s.players.find(p => p.hasKey); if (h && present(h) && s.tick - last > 60) { last = s.tick; n++; s.mod.die(s, h, 'h_strykejern'); ok(Math.abs(s.key.x - o.x) < 20, 'på sengestolpen'); } } }), 'turen'); ok(n >= 5, `${n} ganger`); return `${n} ganger, ${sek(q.ticks)}`;
};
tests['senga: turen med alle i søvn unntatt én'] = () => { const q = won(play({ n: 6, seed: 10, max: 15 * 3600, each(s, M, inp) { if (seng(s).st === 4) M.zz = true; if (M.zz) for (const p of s.players) if (p.id !== 'p1') delete inp[p.id]; } }), 'turen'); return `${sek(q.ticks)}, ${q.carried} båret inn`; };
tests['nøkkelen: etter turen kan en våken en som bare surrer rundt med den, ikke holde alle igjen'] = () => {
  const s = createState(ix, mk(2), { seed: 3 }), [a, b] = s.players, m = seng(s).m; m.done = 1; s.door.open = false; s.key.holder = a.id; a.hasKey = true; let t = 0;
  for (; t < 2400 && a.hasKey; t++) { for (const [p, x] of [[a, 163.5], [b, 164]]) if (Math.abs(p.x - x * T) > 80 || t === 0) Object.assign(p, { x: x * T, y: 24 * T - 40, vx: 0, vy: 0, sup: null, away: 0, then: '', ride: '' }); step(s, { [a.id]: t % 40 < 20 ? { left: true } : { right: true }, [b.id]: t % 40 < 20 ? { left: true } : { right: true } }); }
  ok(t < 1500, 'nøkkelen skiftet aldri hender'); ok(b.hasKey || s.door.open, 'vennen har den'); return `${(t / 60).toFixed(0)} s`;
};
tests['senga: glemt nøkkel henger på sengestolpen når turen begynner'] = () => {
  const s = createState(ix, mk(2)), o = park(s, 80, 16, 4); o.m.seen = 31; get(s, 'k2').m.on = 1; get(s, 'k2').wall = false; eq(s.key.holder, null, 'i kjelleren'); put(s, s.players[0], 78.9, 16); put(s, s.players[1], 60, 16); let t = 0; for (; t < 2400 && !o.m.done; t++) step(s, { p0: o.st === 4 ? MOVE(t) : RIGHT, p1: MOVE(t) });
  ok(o.m.done, 'framme'); const h = s.players.find(p => p.hasKey); ok(h || Math.abs(s.key.x - o.x) < 20, 'nøkkelen er med'); ok(awake(s, s.players[1]), '');
};
await kjor(tests);
