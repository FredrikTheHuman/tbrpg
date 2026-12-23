// Jakta: noe stort og snilt kommer vaggende etter dere (anda på brett 19, armene på brett 20). chase() i w4/kit.js lager den.
//
//   from, to   der den begynner og slutter (x i piksler, venstre kant). Den går bare mot høyre
//   speed      px/s, eller [[ruter, fart], …, [Infinity, fart]]. alone og pair: farten når bare én er våken, og når én styrer to (solo)
//   close      så mange piksler bak den siste som løper holder den seg helst: er det lengre, løper den fortere jo lengre bak den er, høyst HURRY
//   taxi       true: når én styrer to, får den som står igjen, sitte på ryggen med en gang, også fra senga
//   bed        senga den tar igjen folk fra. Den begynner åtte ruter bak den
//   warn       så lenge varsler den før hvert løp (minst 48)
//   zone       { x, y, w, h }: første løp begynner når en våken er kommet hit. drop: { x, y } der den setter av dem den bærer
//   cause, skin, y, w, h
//   hug        (brett 20) så mange tikk holder den rundt den den tar, før den våkner i senga. Imens går den i halv fart, så de andre får et forsprang.
//              Da holdes både de og de som bæres, foran på den og ikke på ryggen
// Den som blir tatt, dør, våkner i senga og ligger der til løpet er over. Løpet er over når ingen løper foran den. Etter to
// ganger er den 25 px/s saktere mens du er foran, og tredje gang får du sitte på ryggen hele veien ut.
// o.m: a 0 venter, 1 varsler, 2 løper, 3 går bort. u: så langt på veien. Raden: u 0-100 av varselet, n hvor mange den bærer.
import { tools, TICK, hit } from './verktoy.js';
import { awake, present, tell } from '../folk.js';

const LEAVE = 40, AGAIN = 60, MERCY = 25, EMPTY = 1.8, BUSY = 0.5, HURRY = 420;
const R = Math.round;

export const CHASE = {
  base: { speed: 150, warn: 60, skin: 'and', cause: 'h_spyling' },
  start: () => ({ a: 0, t: 0, x: 0, runs: 0, rest: 0 }),
  step(s, o, ps) {
    const m = o.m, q = o.q, warn = Math.max(48, q.warn), up = ps.filter(p => awake(s, p));
    for (const p of ps) if (p.carry === o.id && p.hug > 0 && --p.hug === 0) { p.carry = ''; s.mod.die(s, p, q.cause); }
    const riders = ps.filter(p => p.carry === o.id && !(p.hug > 0)), held = ps.some(p => p.carry === o.id && p.hug > 0), ahead = p => p.x + p.w / 2 < q.to + o.w && p.x + p.w > o.x + o.w * 0.4 && !p.ride && !p.carry && Math.abs(p.y + p.h - o.y - o.h) < o.h + 120;
    m.t++;
    if (m.a === 0) {
      o.st = 0; o.x = q.from;
      if (m.rest > 0) { m.rest--; return; }
      if (up.some(p => !p.carry && hit(p, q.zone)) || (m.again && up.some(p => ahead(p)))) { m.a = 1; m.t = 0; m.again = 0; tell(s, 'warn', o); }
    } else if (m.a === 1) {
      o.st = 1;
      if (m.t >= warn) { m.a = 2; m.t = 0; m.x = q.from; m.runs++; tell(s, 'pip', o, { langt: 1 }); }
    } else if (m.a === 2) {
      o.st = 2;
      const run = ps.filter(p => ahead(p) && (left(s, q, p) || !(awake(s, p) && inBed(s, q, p)))), n = up.length, far = (m.x - q.from) / 40;
      let v = s.solo && q.pair ? q.pair : n < 2 && q.alone ? q.alone : typeof q.speed === 'number' ? q.speed : q.speed.find(e => far < e[0])[1];
      const gap = Math.min(...run.filter(p => awake(s, p)).map(p => p.x - o.x - o.w));
      if (q.close && !held && gap < Infinity && gap > q.close) v = Math.max(v, Math.min(HURRY, 200 + (gap - q.close) * 0.8));      // så nær at det kjennes
      if (run.some(p => p.caught >= 2 && awake(s, p))) v -= MERCY;
      if (held) v *= BUSY; else if (!run.some(p => awake(s, p))) v *= EMPTY;           // ingen å løpe etter: hun skynder seg ut med dem hun bærer
      m.x = Math.min(q.to, m.x + v * TICK); o.x = R(m.x);
      const jaw = { x: o.x + o.w * 0.3, y: o.y, w: o.w * 0.7, h: o.h };
      for (const p of run) if (hit(p, jaw) && !(p.safe > 0 && awake(s, p))) take(s, o, p);
      const togo = ps.filter(p => present(p) && ahead(p) && awake(s, p) && !p.ride && !p.carry), full = s.players.some(p => p.carry === o.id && !(p.hug > 0));
      if (m.x >= q.to || (!togo.length && !full)) { m.a = 3; m.t = 0; }
    } else {
      o.st = 3;
      if (m.t === 1) {
        for (const p of riders) { p.carry = ''; Object.assign(p, { x: q.drop.x, y: q.drop.y, sup: null, vy: 0, safe: 90, soft: true }); p.j++; tell(s, 'klem', p, { who: p.id }); }
      }
      if (m.t >= LEAVE && !held) {
        for (const p of s.players) if (p.ride === q.bed) p.ride = '';
        m.a = 0; m.t = 0; m.rest = AGAIN - LEAVE; m.again = 1; o.x = q.from;
      }
    }
    // De som sitter på ryggen, er med dit den går
    const on = ps.filter(p => p.carry === o.id);
    if (q.hug) on.forEach((p, i) => { const row = Math.floor(i / 3), rows = Math.ceil(on.length / 3); p.x = R(o.x + o.w + 2 + (i % 3) * 25 + (row % 2) * 8); p.y = R(o.y + o.h * 0.5 + (row - (rows - 1) / 2) * 30); p.vx = p.vy = 0; p.sup = null; p.soft = true; p.safe = 2; p.face = -1; p.ground = true; });
    else on.forEach((p, i) => { p.x = R(o.x + o.w * 0.15) + (i % 4) * 26; p.y = R(o.y + o.h * 0.12) - p.h + 8 - Math.floor(i / 4) * 30; p.vx = p.vy = 0; p.sup = null; p.soft = true; p.safe = 2; p.face = 1; p.ground = true; });
  },
  // Dør du av noe annet mens hun løper, venter du også i senga
  // Det teller også, så ingen må vente på en som faller i badet gang på gang
  died(s, o, p, cause) { if (o.m.a !== 2) return; p.ride = o.q.bed; if (cause !== o.q.cause) p.caught++; },
  row: o => ({ skin: o.q.skin, u: o.st === 1 ? Math.min(100, R(o.m.t / Math.max(48, o.q.warn) * 20) * 5) : 0, n: o.m.runs }),
};
const inBed = (s, q, p) => { const b = s.objects.find(o => o.id === q.bed); return b && hit(p, { x: b.x - 10, y: b.y - 170, w: b.w + 20, h: 210 }); };

const left = (s, q, p) => q.taxi && s.solo && p.still > 60;

function take(s, o, p) {
  const q = o.q;
  if (!awake(s, p) || left(s, q, p) || ++p.caught >= 3) { if (p.hasKey) tools.dropKey(s, p); p.hug = 0; p.carry = o.id; p.j++; tell(s, 'klem', p, { who: p.id }); return; }
  if (q.hug) { if (p.hasKey) tools.dropKey(s, p); p.hug = q.hug; p.carry = o.id; p.j++; tell(s, 'klem', p, { who: p.id }); return; }
  s.mod.die(s, p, q.cause);
}
