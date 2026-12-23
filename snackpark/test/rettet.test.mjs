// Ting som var galt i verden 2 og 3, og ikke skal bli det igjen. Hver test står fast hvis rettingen forsvinner.
//   node snackpark/test/rettet.test.mjs [del av navnet]
import assert from 'node:assert/strict';
import { createState, step, removePlayer } from '../js/sim.js';
import { SIZES } from '../js/market.js';
import { mk, rng, cx, feet, T } from './bots3.mjs';

const X = p => cx(p) / T, Y = p => feet(p) / T, obj = (s, id) => s.objects.find(o => o.id === id);
const put = (p, x, y, size = 0, more) => { const z = SIZES[size]; Object.assign(p, { size, w: z.w, h: z.h, run: z.run, grow: null, x: Math.round(x * T - z.w / 2), y: Math.round(y * T) - z.h, vx: 0, vy: 0, rx: 0, ry: 0 }, more); };
const RIGHT = { right: true }, LEFT = { left: true };
const masher = (r, bias) => { const h = { t: 0, k: {}, j: 0 }; return () => { if (--h.t < 0) { h.t = 10 + (r() * 50 | 0); h.k = r() < bias ? RIGHT : LEFT; } if (h.j > 0) h.j--; else if (r() < 0.03) h.j = 8 + (r() * 14 | 0); return { ...h.k, jump: h.j > 0 }; }; };
const run = (s, ticks, inputs, until) => { for (let t = 1; t <= ticks; t++) { step(s, inputs(t)); if (until && until(t)) return t; } return 0; };

const tests = {
  'brett 11: den som blir alene under hylla, kommer ut igjen'() {
    for (const how of ['gikk', 'sovnet']) {
      const s = createState(10, mk(2)), [a, b] = s.players; put(a, 112, 16, 0, { cp: 6 }); put(b, 111, 16, 0, { cp: 6 }); obj(s, 'port').latched = true;
      run(s, 60, () => ({ p0: RIGHT, p1: RIGHT })); if (how === 'gikk') removePlayer(s, 'p1'); else b.nap = 999;
      assert(run(s, 900, () => ({ p0: LEFT }), () => X(a) < 98.5), `${how}: står fast på x=${X(a)}`);
    }
  },
  'brett 11: porten etter lianen krever at noen henger i kroken mens en annen er over'() {
    let opened = 0, tries = 0;
    for (const n of [2, 5, 10]) for (let q = 1; q <= 5; q++) {
      const s = createState(10, mk(n)), move = s.players.map((_, k) => masher(rng(q * 911 + k * 7), 0.95)); let hung = false; tries++;
      for (const p of s.players) { p.cp = 4; p.y = s.height + 400; }
      const at = run(s, 3600, () => Object.fromEntries(s.players.map((p, k) => [p.id, move[k]()])), () => { hung ||= s.players.some(p => p.hook); return obj(s, 'liane').on; });
      if (at) { opened++; assert(hung, `n=${n} frø ${q}: åpnet uten at noen hang`); }
    }
    const one = createState(10, mk(1)); step(one, {}); assert(obj(one, 'liane').on, 'er man alene, står den åpen');
    const s = createState(10, mk(3)); run(s, 400, t => ({ p0: t % 60 < 30 ? RIGHT : LEFT })); assert(obj(s, 'liane').on, 'sover de andre, står den åpen');
    const w = createState(10, mk(4)); run(w, 900, () => ({})); assert(!obj(w, 'liane').on, 'det skal ikke hjelpe at alle bare venter');
    return `åpnet på måfå i ${opened} av ${tries}`;
  },
  'brett 13: en som har sovnet, sperrer ikke for de små eller den store'() {
    // [hvor han sover, størrelsen hans, hvem som skal forbi, fra, til, gulv]
    for (const [zx, zs, size, from, to, y] of [[40.5, 0, -1, 37, 43, 14], [40.2, 1, -1, 37, 43, 14], [41.5, -1, -1, 38.5, 43, 14], [173.5, 0, -1, 171, 178, 19], [175.3, -1, -1, 172, 178, 19], [180.5, 0, -1, 178, 186, 19], [182.3, -1, -1, 179.5, 186, 19], [67, 0, 1, 63.5, 69, 14], [65, 0, 1, 62.8, 69, 14], [57, 0, 1, 54, 59, 14]]) {
      const s = createState(12, mk(3)), [a, z, c] = s.players; for (const o of s.objects) if (o.type === 'food') o.st = 3, o.m.t = -9999;
      put(z, zx, y, zs, { nap: 999 }); put(a, from, y, size); put(c, 48, 14);
      assert(run(s, 400, t => ({ p0: RIGHT, p2: t % 60 < 30 ? LEFT : RIGHT }), () => X(a) > to), `sover på x=${zx} (størrelse ${zs}): den andre stoppet på ${X(a).toFixed(1)}`);
    }
  },
  'brett 15: en som sover ved konfekten, tar den ikke tilbake fra den som må være liten'() {
    const s = createState(14, mk(2)), [a, z] = s.players, f = obj(s, 'liten'); put(z, 72.8, 47, -1, { cp: 2, nap: 400 }); put(a, 74.2, 47, 0, { cp: 2 });
    run(s, 40, () => ({ p0: LEFT })); assert.equal(a.size, -1, 'ble ikke liten'); a.x = 78 * T; let back = false;
    run(s, 400, t => ({ p0: t % 60 < 30 ? LEFT : RIGHT }), () => { back ||= a.size >= 0 || a.grow === 0; return false; }); assert(!back && f.st === 0, 'mistet størrelsen igjen');
  },
  'brett 13: luka på scenen er vid nok for en som er stor'() {
    const s = createState(12, mk(3)), [a, b, c] = s.players; put(a, 166, 14, 1); put(b, 130, 14, 0, { nap: 999 }); put(c, 132, 14, 0, { nap: 999 });
    assert(run(s, 600, () => ({ p0: LEFT }), () => Y(a) > 18), `kom ikke ned, x=${X(a)}`);
  },
  'brett 13: vekta åpner for den som står, ikke for den som løper forbi'() {
    const s = createState(12, mk(3)), [a, b, c] = s.players, r0 = obj(s, 'r0'); put(a, 91, 14, 1); put(b, 86, 14); put(c, 85, 14); let open = false;
    run(s, 260, t => ({ p0: RIGHT, p1: t % 60 < 30 ? RIGHT : LEFT, p2: t % 60 < 30 ? RIGHT : LEFT }), () => { open ||= r0.on; return X(a) > 98.5; }); assert(!open, 'åpnet i farta');
    put(a, 95.7, 14, 1); assert(run(s, 90, t => ({ p1: t % 60 < 30 ? RIGHT : LEFT, p2: t % 60 < 30 ? RIGHT : LEFT }), () => r0.on), 'åpnet ikke for en som sto');
    // Den som venter, hopper gjerne litt. Det skal koste litt tid, ikke alt
    const h = createState(12, mk(3)), [d] = h.players; put(d, 95.7, 14, 1); put(h.players[1], 86, 14); put(h.players[2], 85, 14); const j = t => t % 60 < 30 ? RIGHT : LEFT;
    const at = run(h, 700, t => ({ p0: { jump: t % 70 < 8 }, p1: j(t), p2: j(t) }), () => obj(h, 'r0').on); assert(at > 80, `hopp i ny og ne: ${at ? `åpnet etter ${at} tikk` : 'åpnet aldri'}`);
  },
  'brett 9: hamrene venter åtte sekunder på en som har sluttet, ikke tjue'() {
    const s = createState(8, mk(2)), h = obj(s, 'h5'); s.gcp = 1; for (const p of s.players) { p.y = 2000; p.safe = 0; }
    const at = run(s, 1500, t => ({ p0: (t >> 4) & 1 ? RIGHT : LEFT }), () => h.need === 0); assert(at > 300 && at < 620, `ga seg etter ${at} tikk`);
    s.players[1].still = 0; step(s, { p0: LEFT, p1: LEFT }); assert.equal(h.need, 1); // og når han er tilbake, må noen holde igjen
  },
  'brett 8: broa ligger der når alle andre har sluttet, men ikke ellers'() {
    const s = createState(7, mk(3)), b = obj(s, 'bro'), idle = t => ((t >> 4) & 1 ? RIGHT : LEFT); s.gcp = 3; for (const p of s.players) p.y = 2000;
    run(s, 700, t => ({ p0: idle(t), p1: idle(t) })); assert(b.on, 'to våkne: noen må fortsatt ned og holde');
    run(s, 700, t => ({ p0: idle(t) })); assert(!b.on, 'broa skal ligge der for den som er alene våken');
  },
};
let bad = 0;
for (const [name, test] of Object.entries(tests)) {
  if (process.argv[2] && !name.includes(process.argv[2])) continue;
  try { const said = test(); console.log(`OK   ${name}${said ? `: ${said}` : ''}`); } catch (e) { bad++; console.log(`FEIL ${name}: ${e.message}`); }
}
process.exit(bad ? 1 : 0);
