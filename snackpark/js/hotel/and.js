// Badeanda på brett 19: når hun ser på deg, står du stille. Hun liker best den som plasker.
//
//   reach   så langt lyset når til hver side (piksler). shade: [area]: her er man alltid i skyggen
//   takes   så mange kan hun ta i ett blikk
// Hun er alltid én av disse fire:
//   looks   [[look, tikk], …]: dit ser hun, etter tur. look: -1 venstre, 0 bort, 1 høyre, 2 ned. from: begynner når noen er kommet forbi denne x-en
//   watch   { zone, pools: [venstre, høyre] }: hun følger den som er i zone. Plasker noen i et av bassengene (id), stirrer hun bare dit, i TIRED
//           tikk. Er man alene, eller har ingen lurt henne på 12 s, snur hun seg bort av seg selv innimellom
//   lean    { zone, at, stay, every }: er noen kommet forbi at, hører hun noe, og bøyer seg ned til den ytterste i rekka. Da må alle i zone stå stille
//   hold    { zone, pools }: tar ingen, og ser på det bassenget det sist ble plasket i, til det plaskes i det andre. Med hold er hun som en knapp
//           for nebbet (en mover med by: true): on når hun ser mot høyre
// Et blikk: TURN tikk med pip mens hun snur seg, GRACE tikk der lyset er blekt, og så er det på ordentlig. Man blir tatt når man trykker
// på en tast i lyset. Å skli, falle og bli båret er lov, og det samme er FREE tikk med tast, så en finger som er litt sen, er tilgitt.
// Raden: look, u 0-100 hvor langt hun har snudd seg, to: plassen eller bassenget hun stirrer på (-1 ingen). st: 0 snur, 1 blekt, 2 på ordentlig, 3 lurt.
import { awake, job, tell } from '../folk.js';
import { inside } from './verktoy.js';

export const TURN = 48, GRACE = 30, SPLASH = 60, FREE = 6;
const TIRED = 300, LOOK = 60, BORED = 720, AWAY = 222, STARE = 180, OWN = 300, STAY = 55;

const mid = p => p.x + p.w / 2;
// Nytt blikk. Snur hun seg, piper det, og da er det god tid
function face(s, o, look) { const m = o.m; if (m.look === look) return; m.look = look; m.t = 0; m.took = 0; m.to = -1; tell(s, 'pip', o); }
// Bassenget det nettopp ble plasket i: 0 venstre, 1 høyre, -1 ingen
function splashed(s, pools) {
  let k = -1, at = -1; pools.forEach((id, i) => { const b = s.objects.find(q => q.id === id); if (b && b.m.fun > 0 && b.m.on > at) { at = b.m.on; k = i; } }); return k;
}
const LOOKS = {
  looks(s, o, up) { const m = o.m, q = o.q; if (!m.awake) { if (up.some(p => mid(p) > q.from)) m.awake = 1; else { m.look = 0; m.t = TURN; return; } } if (m.t >= TURN + GRACE + q.looks[m.i][1]) { m.i = (m.i + 1) % q.looks.length; m.look = 9; } face(s, o, q.looks[m.i][0]); },

  watch(s, o, up) {
    const m = o.m, { zone, pools } = o.q.watch, cx = mid(o), here = up.filter(p => inside(mid(p), p.y + p.h / 2, zone)), by = up.filter(p => mid(p) > zone.x - 200 && mid(p) < zone.x + zone.w + 200);
    let k = splashed(s, pools);
    if (k >= 0 && s.clock >= m.rest) {
      if (!m.fool || m.pool !== k) { m.fool = 1; m.pool = k; tell(s, 'floyte', o); } else m.fool++;
      m.bored = 0; face(s, o, k ? 1 : -1); m.to = k;
      if (m.fool <= TIRED) return 3;
      m.fool = 0; m.rest = s.clock + TURN + GRACE + LOOK; m.look = 9;                // hun er lei av bassenget, og ser seg om litt
    } else if (m.fool) { m.fool = 0; m.look = 9; }
    if (by.length) m.bored++;
    // Hun ser til den siden der det er noen, og bytter ikke mens noen fortsatt står der
    const near = (here.length ? here : by).reduce((a, p) => (!a || Math.abs(mid(p) - cx) < Math.abs(mid(a) - cx) ? p : a), null), side = near ? (mid(near) < cx ? -1 : 1) : m.side;
    if (!here.some(p => (mid(p) - cx) * m.side > 0)) m.side = side;
    const alone = up.length < 2 || m.bored > BORED;
    if (m.look === 0 ? alone && m.t < AWAY : alone && m.look === m.side && m.t >= TURN + GRACE + STARE) { face(s, o, 0); return; }
    if (Math.abs(m.look) !== 1 || m.t >= TURN + GRACE) face(s, o, m.side);
  },

  lean(s, o, up) {
    const m = o.m, { zone, at, stay, every } = o.q.lean, here = up.filter(p => inside(mid(p), p.y + p.h / 2, zone));
    if (m.look === 2) { if (m.t >= TURN + GRACE + (here.length ? stay : 0)) { face(s, o, 0); m.rest = s.clock + every; } return; }
    if (s.clock >= m.rest && here.some(p => mid(p) > at)) {          // hun ser på den ytterste, på den siden der de fleste er
      face(s, o, 2); const w = here.reduce((n, p) => n + Math.sign(mid(p) - mid(o)), 0) > 0 ? 1 : -1;
      m.to = here.reduce((a, p) => (mid(p) * w > mid(a) * w ? p : a)).seat;
    } else if (m.look !== 0) { m.look = 0; m.t = TURN; }
  },

  hold(s, o, up) {
    const m = o.m, { zone, pools } = o.q.hold, k = splashed(s, pools), by = up.some(p => mid(p) > zone.x && mid(p) < zone.x + zone.w);
    if (k >= 0) { m.bored = 0; if (m.pool !== k) { m.pool = k; tell(s, 'floyte', o); } face(s, o, k ? 1 : -1); m.to = k; } else {
      m.pool = -1; if (by) m.bored++;
      if (Math.abs(m.look) !== 1) face(s, o, -1); else if ((up.length < 2 || m.bored > BORED) && m.t >= OWN && m.bored > OWN) face(s, o, -m.look);
    }
    o.on = m.look === 1;
    return k >= 0 ? 3 : 0;
  },
};

export const DUCK = {
  base: { looks: null, from: -1, reach: 480, shade: [], takes: 3, cause: 'h_spyling' },
  start: () => ({ i: 0, t: 0, took: 0, last: -99, to: -1, look: 9, fool: 0, pool: -1, rest: 0, bored: 0, side: -1, awake: 0 }),
  build(s, o) { o.kind4 = ['looks', 'watch', 'lean', 'hold'].find(k => o.q[k]); if (o.kind4 === 'hold') { o.press = true; o.color = true; } },
  step(s, o, ps) {
    const m = o.m, q = o.q, up = ps.filter(p => awake(s, p)); m.t++;
    const st = LOOKS[o.kind4](s, o, up); o.look = m.look;
    o.st = st ?? (m.t <= TURN || m.look === 0 ? 0 : m.t <= TURN + GRACE ? 1 : 2);
    // Den som står på nebbet og venter på at en venn skal plaske, gjør en jobb
    if (o.kind4 === 'hold') { for (const p of up) if (p.sup?.type === 'mover' && (p.sup.def || p.sup).by) job(s, p); return; }
    // Hvor lenge har hver av dem trykket i lyset? Tallet synker sakte igjen, så små rykk hjelper ikke
    for (const p of ps) {
      const k = 'p' + p.seat, seen = (o.st === 1 || o.st === 2) && inCone(o, p); if ((seen || (o.look !== 2 && Math.abs(mid(p) - mid(o)) < q.reach && !q.lean)) && awake(s, p)) job(s, p);   // der hun er, står man stille med vilje
      m[k] = seen && o.st === 2 ? Math.max(0, (m[k] || 0) + (p.dir || p.held ? 1 : -0.2)) : 0;
    }
    if (o.st === 2 && m.took < q.takes && s.clock - m.last >= 20) {
      const p = up.filter(z => m['p' + z.seat] > FREE && !(z.safe > 0)).sort((a, b) => Math.abs(a.x - o.x) - Math.abs(b.x - o.x))[0];
      if (p) { m.took++; m.last = s.clock; m.to = p.seat; m['p' + p.seat] = 0; tell(s, 'spyl', p, { who: p.id }); s.mod.die(s, p, q.cause); }
    }
  },
  clear(s, o, seat) { o.m['p' + seat] = 0; },
  row: o => ({ look: o.look || 0, u: Math.min(100, Math.floor(o.m.t / TURN * 10) * 10), to: o.m.to }),
};
// Lyset fra øynene, som en trekant. Den samme utregningen for reglene og tegningen: o er enten tingen eller raden (da må reach følge med).
export function cone(o, reach = o.q?.reach ?? 480) {
  const look = o.look || 0, x = o.x + o.w / 2, y = o.y + o.h * 0.25, floor = o.y + o.h;
  if (!look || look === 2) return null;
  return { x, y, x0: x, x1: x + look * reach, y1: floor };
}
export function inCone(o, p) {
  const x = p.x + p.w / 2, y = p.y + p.h / 2;
  if (o.look === 2) return !!o.q.lean && inside(x, y, o.q.lean.zone);
  const c = cone(o); if (!c) return false;
  const k = (x - c.x0) / (c.x1 - c.x0);
  return k > 0 && k < 1 && p.y + p.h > c.y && !o.q.shade.some(z => inside(x, y, z));
}

// Plaskebassenget: her er det lov å plaske, med hvilken tast som helst. st 2 mens noen gjør det. Anda bryr seg først når noen har lekt der i
// STAY tikk (fun): den som bare løper gjennom, lurer henne ikke. Øver man alene, plasker den man gikk fra, videre.
export const POOL = {
  base: {},
  start: () => ({ t: 0, on: 0, fun: 0 }),
  step(s, o, ps) {
    const m = o.m; let now = false, fun = false;
    for (const p of ps) if (awake(s, p) && inside(p.x + p.w / 2, p.y + p.h - 4, { x: o.x, y: o.y - 110, w: o.w, h: o.h + 110 })) {
      if (p.wetIn !== o.id) { p.wetIn = o.id; p.wetT = 0; p.wet = false; }
      p.wetT++; if (p.dir || p.held) p.wet = true;
      if (p.dir || p.held || (s.solo && p.wet)) { now = true; if (p.wetT > STAY) fun = true; }
      if (m.t > 0) job(s, p);
    } else if (p.wetIn === o.id) p.wetIn = '';
    if (now) m.t = SPLASH; else if (m.t > 0) m.t--;
    if (fun) { if (!m.fun) m.on = s.clock; m.fun = SPLASH; } else if (m.fun > 0) m.fun--;
    o.st = m.t > 0 ? 2 : 0;
  },
  row: () => ({}),
};
