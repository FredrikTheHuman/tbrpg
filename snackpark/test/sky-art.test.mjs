// Tegningen av verden 5 (js/sky-art.js og js/sky-bg.js): alt over skyene skal la seg tegne, og det skal ikke koste mer og mer.
//   node snackpark/test/sky-art.test.mjs
import assert from 'node:assert/strict';
import { lerret } from './lerret.mjs';

// Lerretet fra lerret.mjs, som i tillegg passer på radier, på save og restore, og teller bildene som lages og hvor store de er
let depth = 0, made = [];
function vakt() {
  const c = lerret(), inner = c.getContext(), kept = []; inner.globalAlpha = inner.lineWidth = 1; const ctx = new Proxy(inner, {
    get(o, k) { const f = o[k]; if (typeof f !== 'function') return f; return (...a) => { if (k === 'arc') assert(a[2] >= 0, 'arc med negativ radius'); if (k === 'ellipse') assert(a[2] >= 0 && a[3] >= 0, 'ellipse med negativ radius'); if (k === 'save') { depth++; kept.push([o.globalAlpha, o.lineWidth]); } if (k === 'restore') { assert(--depth >= 0 && kept.length, 'restore uten save'); [o.globalAlpha, o.lineWidth] = kept.pop(); } return f(...a); }; },
    set(o, k, v) { if (k === 'globalAlpha' || k === 'lineWidth') assert(Number.isFinite(v), `${k} = ${v}`); o[k] = v; return true; },
  });
  c.getContext = () => ctx; made.push(c); return c;
}
document.createElement = vakt;
const { createRenderer } = await import('../js/render.js'), { LEVELS } = await import('../js/levels.js'), { createState, step, snapshot } = await import('../js/sim.js');
const { himmelen, DELER } = await import('./himmelen.mjs'), { HEAVENS } = await import('../js/sky-bg.js'), { GROUNDS } = await import('../js/sky-art.js');

let n = 0; const only = process.argv[2], ok = (name, f) => { if (only && !name.includes(only)) return; const more = f(); n++; console.log('ok  ' + name + (more ? '  (' + more + ')' : '')); };
const draw = (r, v, t, meId) => { r.draw(v, { t, meId, bottomInset: 52 }); assert.equal(depth, 0, 'save uten restore'); };
const pixels = () => made.reduce((a, c) => a + c.width * c.height, 0);

DELER.forEach((name, part) => ok('scenen ' + name + ', med 1, 3 og 10', () => {
  const most = [];
  for (const m of [1, 3, 10]) { made = []; const f = himmelen(part, { n: m }), r = createRenderer(vakt()); for (let k = 0; k < 420; k++) { const t = k / 15, v = f(t); draw(r, v, t, v.players[m >> 1].id); } most.push(Math.round(pixels() / 1e5) / 10); }
  return `bilder i minnet: ${most.join(', ')} megapiksler`;
}));
ok('hver tilstand for seg, også når man kommer rett inn i den', () => { for (let part = 0; part < DELER.length; part++) for (let st = 0; st < 4; st++) { const f = himmelen(part, { n: 5, st }), r = createRenderer(vakt()); for (let k = 0; k < 12; k++) draw(r, f(9 + k / 15), 9 + k / 15, 'a'); } });
ok('tida kan hoppe: en fane som har sovet, og et brett som starter på nytt', () => { for (let part = 0; part < DELER.length; part++) { const f = himmelen(part, { n: 4 }), r = createRenderer(vakt()); for (const t of [0, 5, 5, 300, 300.02, 2, 2.1, 60]) draw(r, f(t), t, 'a'); } });
ok('bildene hoper seg ikke opp', () => { for (const part of [1, 4, 6, 7]) { const f = himmelen(part, { n: 10 }), r = createRenderer(vakt()); for (let k = 0; k < 1500; k++) draw(r, f(k / 15), k / 15, 'a'); const before = made.length; for (let k = 1500; k < 3000; k++) draw(r, f(k / 15), k / 15, 'a'); assert(made.length - before < 25, `${DELER[part]}: ${made.length - before} nye bilder etter hundre sekunder`); } });
ok('fem himler, og bakken er lysere enn det man ser bak den', () => {
  const lum = h => { const v = parseInt(h.slice(1, 7), 16), f = c => (c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; return 0.2126 * f(v >> 16) + 0.7152 * f(v >> 8 & 255) + 0.0722 * f(v & 255); };
  assert.equal(HEAVENS.length, 5); assert.equal(GROUNDS.length, 5);
  for (const g of GROUNDS) assert((lum(g.midt) + 0.05) / (lum('#2A2A55') + 0.05) > 7, 'streken er tydelig mot skya');
});
LEVELS.forEach((L, i) => { if (L.world === 5) ok(`brett ${i + 1} lar seg tegne fra begge ender, med 1, 3 og 10`, () => {
  for (const m of [1, 3, 10]) {
    const s = createState(i, Array.from({ length: m }, (_, j) => ({ id: 'p' + j, name: 'P' + j, char: j })), { solo: m === 1 }), r = createRenderer(vakt()); let ev = [];
    for (let k = 0; k < 900; k++) {
      const inputs = Object.fromEntries(s.players.map((p, j) => [p.id, { right: k % 160 > 30, left: k % 160 < 8, jump: (k + j * 13) % 57 < 9 }]));
      if (k === 300) s.demo = { i: L.demos?.length ? 0 : -1, at: s.tick };
      if (k === 500) for (const p of s.players) p.x = Math.round(s.width * 0.5) + p.seat * 3;
      if (k === 720) for (const p of s.players) p.x = Math.round(s.width * 0.85) + p.seat * 3;
      step(s, inputs); ev.push(...s.events); if (k % 6 === 0) { const v = snapshot(s); v.events = ev; v.simTick = v.tick; ev = []; draw(r, v, k / 60, 'p' + (m >> 1)); }
    }
  }
}); });
console.log(`\n${n} prøver, alt i orden`);
