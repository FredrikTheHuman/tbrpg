// Tegningen av verden 4 (js/hotel-art.js): fellene på brett 18 skal aldri røpes for den de gjelder, og alt skal la seg tegne.
//   node snackpark/test/hotel-art.test.mjs
import assert from 'node:assert/strict';
import { hidden, look, seer } from '../js/hotel-art.js';

let n = 0; const ok = (name, f) => { f(); n++; console.log('ok  ' + name); };
const spillere = (antall, G) => Array.from({ length: antall }, (_, i) => ({ id: 'p' + i, seat: i, g: i % G, x: i * 50, y: 0, done: false, nap: 0, away: 0 }));

ok('alle ti plassene: du ser alle feller unntatt dem som gjelder gruppa di', () => {
  for (let antall = 2; antall <= 10; antall++) for (let G = 2; G <= Math.min(4, antall); G++) {
    const players = spillere(antall, G);
    for (const p of players) { const me = seer({ players }, p.id); assert.equal(me.seat, p.seat); assert.equal(me.g, p.g);
      for (let g = 0; g < G; g++) for (const kind of ['hole', 'foam', 'curtain', 'tile', 'chaser']) for (const st of [0, 1, 2]) assert.equal(hidden({ type: 'trap', kind, g, by: -1, met: 0, st }, me), g === p.g, `${antall} spillere, ${p.id}, ${kind} for gruppe ${g}`); }
    // hver felle ses av minst én annen, ellers kan ingen si fra
    for (let g = 0; g < G; g++) assert(players.some(p => !hidden({ type: 'trap', g, by: -1, met: 0, st: 0 }, seer({ players }, p.id))));
  }
});
ok('har fella tatt deg, ser du den fra da av, og bare du', () => {
  const players = spillere(10, 4);
  for (const p of players) for (const q of players) { const o = { type: 'trap', kind: 'hole', g: p.g, by: -1, met: 1 << p.seat, st: 0 }, me = seer({ players }, q.id); assert.equal(hidden(o, me), q.g === p.g && q !== p); if (q === p) assert.equal(look(o, me), 'truffet'); }
});
ok('en felle for alle ses bare av gruppa som er vakt', () => {
  const players = spillere(10, 4);
  for (let by = 0; by < 4; by++) for (const p of players) assert.equal(hidden({ type: 'trap', kind: 'tile', g: -1, by, met: 0, st: 0 }, seer({ players }, p.id)), p.g !== by);
});
ok('har du ingen våkne venner i de andre gruppene, viser fjærene vei', () => {
  const players = spillere(4, 2), o = { type: 'trap', kind: 'hole', g: 0, by: -1, met: 0, st: 0 };
  assert.equal(look(o, seer({ players }, 'p0')), 'skjult'); players[1].nap = players[3].nap = 1; assert.equal(look(o, seer({ players }, 'p0')), 'fjaer'); assert.equal(hidden(o, seer({ players }, 'p0')), false);
  assert.equal(look(o, seer({ players: players.slice(0, 1) }, 'p0')), 'fjaer');
});

// ---------- og hele tegneren, mot et lerret som bare passer på at alle mål er tall ----------
let depth = 0; const flytt = [], grad = { addColorStop() {} };
function lerret() {
  const c = { width: 844, height: 390, style: {}, getBoundingClientRect: () => ({ x: 0, y: 0, left: 0, top: 0, width: 844, height: 390 }) }, base = { canvas: c, getTransform: () => ({ a: 1, b: 0 }), measureText: s => ({ width: String(s).length * 11 }), createLinearGradient: () => grad, createRadialGradient: () => grad, createPattern: () => 'x', getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) };
  const ctx = new Proxy(base, { get(o, k) { if (typeof k === 'symbol' || (k in o && typeof o[k] !== 'function')) return o[k]; return (...a) => { for (const v of a) if (typeof v === 'number') assert(Number.isFinite(v), `${k}(${a})`); if (k === 'arc' || k === 'ellipse') assert(a[2] >= 0, `${k} med negativ radius`); if (k === 'save') depth++; if (k === 'translate') flytt.push(a); if (k === 'restore') assert(--depth >= 0, 'restore uten save'); return o[k]?.(...a); }; }, set(o, k, v) { o[k] = v; return true; } });
  c.getContext = () => ctx; return c;
}
globalThis.document = { createElement: lerret, documentElement: {}, body: { classList: { contains: () => false } } };
globalThis.window = globalThis; globalThis.innerWidth = 844; globalThis.innerHeight = 390; globalThis.devicePixelRatio = 1;
globalThis.getComputedStyle = () => ({ getPropertyValue: () => '0' });
globalThis.Path2D = class { constructor() { return new Proxy(this, { get: (o, k) => (typeof k === 'symbol' ? undefined : (...a) => { for (const v of a) if (typeof v === 'number') assert(Number.isFinite(v), `Path2D.${k}(${a})`); }) }); } };
const { createRenderer } = await import('../js/render.js'), { LEVELS } = await import('../js/levels.js'), { createState, step, snapshot } = await import('../js/sim.js');
const folk = m => Array.from({ length: m }, (_, i) => ({ id: 'p' + i, name: 'P' + i, char: i }));
for (let i = 0; i < LEVELS.length; i++) if (LEVELS[i].world === 4) ok(`brett ${i + 1} lar seg tegne fra begge ender, med 1, 3 og 10`, () => {
  for (const m of [1, 3, 10]) {
    const s = createState(i, folk(m), { solo: m === 1 }), r = createRenderer(lerret()); let ev = [];
    for (let k = 0; k < 900; k++) {
      const inputs = Object.fromEntries(s.players.map((p, j) => [p.id, { right: k % 160 > 30, left: k % 160 < 8, jump: (k + j * 13) % 57 < 9 }]));
      if (k === 300) { s.demo = { i: LEVELS[i].demos?.length ? 0 : -1, at: s.tick }; }
      if (k === 500) for (const p of s.players) p.x = Math.round(s.width * 0.5) + p.seat * 3;
      if (k === 720) for (const p of s.players) p.x = Math.round(s.width * 0.85) + p.seat * 3;
      step(s, inputs); ev.push(...s.events); if (k % 6 === 0) { const v = snapshot(s); v.events = ev; v.simTick = v.tick; ev = []; r.draw(v, { t: k / 60, meId: 'p' + (m >> 1), bottomInset: 52 }); assert.equal(depth, 0, 'save uten restore'); }
    }
  }
});
ok('brett 19: når anda bøyer seg ned, er hodet hennes rett foran ansiktet til den hun ser på', () => {
  const at = LEVELS.findIndex(L => L.id === 'ikkelop'), s = createState(at, folk(2)), r = createRenderer(lerret()), duck = s.objects.find(o => o.id === 'a3');
  s.players.forEach((p, i) => { p.x = (74 + i * 2) * 40; p.y = 11 * 40; }); const head = v => { flytt.length = 0; r.draw(v, { t: k++ / 60, meId: 'p0', bottomInset: 52 }); return flytt.some(([x, y]) => Math.abs(Math.abs(x - s.players[0].x - 18) - 112) < 20 && Math.abs(y - 442) < 12); }; let k = 0;
  const v = (look, u) => { const q = snapshot(s); q.simTick = k; Object.assign(q.objects.find(o => o.id === duck.id), { look, u, st: 2, to: 0 }); return q; };
  assert(!head(v(0, 100)), 'hodet er oppe'); for (let i = 0; i < 60; i++) head(v(2, Math.min(100, i * 2))); assert(head(v(2, 100)), 'hodet er nede');
});
console.log(`\n${n} prøver, alt i orden`);
