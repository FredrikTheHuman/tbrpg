// Pynten i spillet (js/flair.js): den skal aldri røre spillet, og aldri røpe noe man ikke kan se selv.
//   node snackpark/test/flair.test.mjs
// Kjører den ordentlige simuleringen og den ordentlige tegneren mot et lerret som bare passer på at alle mål er tall.
import assert from 'node:assert/strict';

const grad = { addColorStop() {} };
let depth = 0;
function fakeCanvas() {
  const c = { width: 844, height: 390, clientWidth: 844, clientHeight: 390, dataset: {}, style: {}, getBoundingClientRect: () => ({ x: 0, y: 0, left: 0, top: 0, width: 844, height: 390 }) };
  const base = { canvas: c, globalAlpha: 1, getTransform: () => ({ a: 1, b: 0 }), measureText: (s) => ({ width: String(s).length * 11 }), createLinearGradient: () => grad, createRadialGradient: () => grad, createPattern: () => 'x', createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) };
  const ctx = new Proxy(base, {
    get(o, k) {
      if (k in o && typeof o[k] !== 'function') return o[k];
      if (typeof k === 'symbol') return undefined;
      return (...a) => {
        for (const v of a) if (typeof v === 'number') assert(Number.isFinite(v), `${k}(${a})`);
        if (k === 'arc' || k === 'ellipse') assert(a[2] >= 0, `${k} med negativ radius: ${a}`);
        if (k === 'save') depth++; if (k === 'restore') { depth--; assert(depth >= 0, 'restore uten save'); }
        return o[k]?.(...a);
      };
    },
    set(o, k, v) { if (typeof v === 'number') assert(Number.isFinite(v), `${k} = ${v}`); o[k] = v; return true; },
  });
  c.getContext = () => ctx;
  return c;
}
const calm = { matches: false, addEventListener() {} };
globalThis.window = globalThis;
globalThis.matchMedia = () => calm;
globalThis.devicePixelRatio = 1; globalThis.innerWidth = 844; globalThis.innerHeight = 390;
globalThis.getComputedStyle = () => ({ getPropertyValue: () => '0', paddingLeft: '0px', paddingRight: '0px', paddingBottom: '0px' });
globalThis.document = { createElement: () => fakeCanvas(), body: { classList: { contains: () => false }, append() {} }, documentElement: {}, getElementById: () => null, querySelector: () => null, addEventListener() {} };
globalThis.addEventListener = () => {};
globalThis.Path2D ??= class { moveTo() {} lineTo() {} arc() {} rect() {} roundRect() {} closePath() {} quadraticCurveTo() {} bezierCurveTo() {} ellipse() {} addPath() {} };

const S = await import('../js/sim.js'), { LEVELS } = await import('../js/levels.js'), { createRenderer } = await import('../js/render.js'), { createFlair, danceStep, portraitPose } = await import('../js/flair.js');
let ok = 0; const test = (name, fn) => { fn(); ok++; console.log('ok   ' + name); };
const people = (n) => Array.from({ length: n }, (_, i) => ({ id: 'p' + i, name: 'S' + i, char: i }));
const freeze = (o) => { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); Object.values(o).forEach(freeze); } return o; };

test('alle brett tegnes med én, to og ti, og bildet fra verten er uendret', () => {
  for (const still of [false, true]) { calm.matches = still;
    for (let level = 0; level < LEVELS.length; level++) for (const n of [1, 2, 10]) {
      const st = S.createState(level, people(n)), r = createRenderer(fakeCanvas()); r.enter(70);
      for (let i = 0; i < 150; i++) {
        S.step(st, Object.fromEntries(st.players.map((p, j) => [p.id, { left: false, right: i > 60 && j % 2 === 0, jump: i % 40 === j }])));
        if (i === 130) { st.players.forEach((p) => { p.done = true; }); st.status = 'won'; }
        if (i % 3 === 0) { const v = freeze(structuredClone(S.snapshot(st))); r.draw(v, { t: 5 + i / 60 + (i > 130 ? (i - 130) / 4 : 0), meId: 'p0' }); assert.equal(depth, 0, 'save og restore går opp'); }
      }
    } }
  calm.matches = false;
});

test('figurene ser likt ut enten en skjult felle er der eller ikke', () => {
  const pose = (objects) => { // hva flair ber sprites.js om, målt på det som kommer ut av tegneren
    const log = [], cv = fakeCanvas(), real = cv.getContext(), ctx = new Proxy(real, { get: (o, k) => (typeof o[k] === 'function' ? (...a) => { log.push(`${String(k)} ${a.filter((x) => typeof x === 'number').map((x) => x.toFixed(3))}`); return o[k](...a); } : o[k]), set: (o, k, v) => { o[k] = v; return true; } });
    const f = createFlair({ ctx, cam: { x: 0, y: 0, z: 1 }, size: () => ({ W: 844, H: 390, dpr: 1 }), emit() {} });
    const p = { id: 'a', char: 1, x: 100, y: 60, vx: 0, vy: 0, ground: true, face: 1, deaths: 0, done: false }, v = { level: 6, cp: 0, status: 'play', width: 2000, height: 400, players: [p], solids: [{ x: 0, y: 100, w: 600, h: 100 }], objects, door: { x: 900, y: 40, w: 50, h: 60, open: false }, key: null };
    for (let i = 0; i < 60; i++) { f.begin(v, 1 + i / 30, 1 / 30, 'a'); f.act(p); f.draw(ctx, 1, p.x, p.y, 36, 40, { t: i / 30 }); f.after(); }
    return log.join('\n');
  };
  const none = pose([]), at = { x: 110, y: 90, w: 40, h: 12 };
  for (const type of ['spike', 'crusher', 'pea', 'fake', 'mimic', 'chaser']) assert.equal(pose([{ type, ...at, st: 0 }]), none, `${type} i ro røpes ikke`);
  assert.notEqual(pose([{ type: 'spike', ...at, st: 1 }]), none, 'men pigger som varsler, skremmer');
});

test('dansen er i takt, holder seg på plassen sin og står stille for dem som vil det', () => {
  for (let t = 0; t < 16; t += 0.02) for (const i of [0, 4, 9]) { const s = danceStep(t, i, 10, false); assert(Math.abs(s.dx) <= 0.2 && s.dy <= 0 && s.dy >= -1 && s.turn > 0 && s.squash > 0.7, JSON.stringify(s)); }
  assert.deepEqual(danceStep(1, 0, 1, true).dy, 0); assert.equal(danceStep(3.3, 2, 5, true).rot, 0);
});

test('små bilder tegnes bare på nytt når noe endrer seg', () => {
  const r = { char: 3 }, c = fakeCanvas(); let n = 0;
  for (let i = 0; i < 300; i++) if (portraitPose(r, c, 100 + i / 30)) n++;
  assert(n > 1 && n < 15, `${n} tegninger på ti sekunder`);
  r.cheer = 200; assert(portraitPose(r, c, 200.2).lift < 0, 'og hopper når noen kommer');
});
console.log(`\n${ok} av 4 gikk bra`);
