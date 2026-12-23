// Brett 11, «Nudelsnora»: roboter som bare bruker venstre, høyre og hopp.
//   node test/w3-nudelsnora.test.mjs                     kontroll, og hele spill med noen få
//   node test/w3-nudelsnora.test.mjs spill 1,2,10 3      hele spill, tre frø for hver (alene = øv alene)
//   node test/w3-nudelsnora.test.mjs slem                sovende, folk som går og kommer, og tilfeldige trykk
// Verktøyet (finger, spill, main) brukes også av testen for brett 13.
import { createState, step, addPlayer, removePlayer } from '../js/sim.js';
import { LEVELS } from '../js/levels.js';
import { play3, check3, live, cx, feet, mk, rng, T } from './bots3.mjs';

const X = p => cx(p) / T, Y = p => feet(p) / T, obj = (s, id) => s.objects.find(o => o.id === id);

// En finger: den bruker 6-18 tikk på å ombestemme seg, holder hoppet litt ulikt, og gjør av og til noe helt annet.
//   want: { dir: -1 | 0 | 1, hop: vil hoppe, hold: vil holde hopp inne }
export function finger(r, slip = 0.05) {
  let dir = 0, next = 0, wait = 0, press = 0, rest = 0, oops = 0, wrong = null;
  return want => {
    const w = want || {}, d = Math.sign(w.dir || 0);
    if (d !== next) { next = d; wait = d ? 6 + (r() * 12 | 0) : 3 + (r() * 6 | 0); }
    if (wait > 0) wait--; else dir = next;
    if (rest > 0) rest--;
    if (press > 0) { if (!w.hold) press--; if (!press) rest = 6 + (r() * 8 | 0); }
    else if ((w.hop || w.hold) && !rest) press = 7 + (r() * 9 | 0);
    if (oops > 0) oops--; else if (r() < slip / 60) { oops = 20 + (r() * 30 | 0); wrong = [{}, { left: true }, { right: true }, { jump: true, right: true }][r() * 4 | 0]; }
    if (oops > 0) return wrong;
    return { left: dir < 0, right: dir > 0, jump: press > 0 };
  };
}
// think(s, M, r) => { id: want }. idle: de som aldri trykker på noe.
export const fingers = (think, { slip, idle = [] } = {}) => (s, M) => {
  M.r ||= rng(s.players.length * 977 + (M.seed || 0) * 131 + 7); M.f ||= {}; M.idle = idle;
  const G = think(s, M, M.r) || {}, out = {};
  for (const p of live(s)) out[p.id] = { keys: idle.includes(p.id) ? {} : (M.f[p.id] ||= finger(M.r, slip))(G[p.id]) };
  return out;
};

// ---------- hjernen for brett 11 ----------
// Man slipper litt før man er framme, for å stoppe der man vil
const go = (p, x, tol = 0.25) => { const at = X(p) + p.vx * 0.17 / T; return { dir: at < x - tol ? 1 : at > x + tol ? -1 : 0 }; };
// Den som står nederst og lengst til høyre, er den de andre skal opp på
const foot = list => list.reduce((a, p) => (!a || X(p) + Y(p) * 3 > X(a) + Y(a) * 3 ? p : a), null);
// Henger en nabo i snora mi under kanten? Da går jeg bort fra den.
const haul = (s, p, ps) => { const i = ps.indexOf(p); if (!p.sup) return 0; const q = [ps[i - 1], ps[i + 1]].find(q => q && !q.sup && !q.hook && q.hang && Y(q) > Y(p) + 0.05); return q ? Math.sign(X(p) - X(q)) || 1 : 0; };
const close = (ps, p) => ps.some(q => q !== p && Math.abs(X(q) - X(p)) < 9 && Math.abs(Y(q) - Y(p)) < 4.5);
// Alene i en grop: opp på trinnet, og videre opp
const step1 = (p, x, y) => (Y(p) < y + 0.2 ? { dir: 1, hop: true } : Math.abs(X(p) - (x - 1.3)) < 0.3 && p.sup ? { dir: 1, hop: true } : go(p, x - 1.3, 0.15));
export function brain11(s, M, r) {
  const G = {}, ps = live(s), F = 16, zz = q => (M.idle || []).includes(q.id), vakne = ps.filter(q => !zz(q)), front = ps.reduce((a, p) => (!a || X(p) > X(a) ? p : a), null);
  const pit = ps.filter(p => X(p) > 12 && X(p) < 17.4 && Y(p) > F + 0.4), base = pit.length > 1 ? pit.find(q => zz(q) && q.sup && (X(q) > 16.2 || (X(q) > 15.4 && pit.filter(o => !zz(o)).length === 1))) || foot(pit.filter(q => !zz(q))) : null;
  const fish = s.objects.filter(o => /^f\d/.test(o.id)), dark = fish.filter(o => !o.latched);
  for (const p of ps) {
    const x = X(p), y = Y(p), me = M[p.id] ||= { bad: r() < 0.4, t: 0 }; let g = { dir: 1 }; me.t++;
    if (x < 17.8 && y > F + 0.4) g = !close(vakne, p) ? step1(p, 16.3, F + 1.2) : p === base ? go(p, 16.9, 0.1) : { dir: 1, hop: p.sup && (x > 15.2 || p.sup.held !== undefined || r() < 0.05), ...(base && zz(base) && X(base) < 16.2 && p.sup && p.sup.held === undefined ? { dir: go(p, X(base), 0.3).dir, hop: Math.abs(X(base) - x) < 1.3 } : {}) };
    else if (x < 38.7) {
      const post = [27, 30.4, 33.8].find(e => x > e - 1.7 && x < e - 0.4);      // stolpene
      g = { dir: 1, hop: (post && x > post - 1.3) || (p.sup && p.sup.held !== undefined && r() < 0.1) };
    } else if (x < 61.2 && vakne.length === 1) g = { dir: 1, hop: p.sup && (x > 48.4 && x < 49.4 || x > 51.2 && x < 53) };
    else if (x < 61.2 && dark.length) {
      const o = dark[0], deep = o.id === 'f2', line = ps.filter(q => X(q) > 38.7 && X(q) < 61), d = line.reduce((a, q) => (!a || Math.abs(X(q) - 50) < Math.abs(X(a) - 50) ? q : a), null), di = ps.indexOf(d), i = ps.indexOf(p);
      const mate = deep && [ps[di - 1], ps[di + 1]].find(q => q && line.includes(q)), left = x < 51;
      if (p === d) g = p.sup && y < F + 0.4 ? (line.length > 1 || ps.length === 1 ? { dir: left ? 1 : -1 } : {}) : deep ? {} : { dir: Math.abs(p.vx) > 25 ? Math.sign(p.vx) : X(p) < (o.x + 20) / T ? 1 : -1 };     // pumper seg i sving
      else if (p === mate && (Y(d) > F + 1)) g = p.sup ? { dir: left ? 1 : -1 } : {};
      else g = !p.sup ? { hop: p.hang && r() < 0.02 } : left ? go(p, (Math.abs(i - di) === 1 ? 48 : 47.2) - 0.4 * line.indexOf(p) * (Math.abs(i - di) !== 1) - (ps.filter(q => !q.sup && Y(q) > F + 1).length > (deep ? 2 : 1) && ps.some(q => !zz(q) && haul(s, q, ps) < 0) ? 5 : 0), 0.4) : go(p, 55.4 + 0.3 * i, 0.4);
      const up = haul(s, p, ps); if (p !== mate && up && ps.filter(q => !q.sup && Y(q) > F + 1).length > (deep ? 2 : 1)) g = { dir: up };
    } else if (x < 61.2) {
      const h = haul(s, p, ps), i = ps.indexOf(p), near = [ps[i - 1], ps[i + 1]].filter(Boolean);
      const mate = s.solo && x < 49.4 && ps.find(q => q !== p && X(q) < x);
      g = y > F + 0.3 ? {} : h ? { dir: h } : mate ? go(p, 48.7, 0.2) : x < 49.4 ? { dir: 1, hop: x > (s.solo ? 46.6 : 48.4) } : near.some(q => X(q) < x - 3.4) ? {} : { dir: 1 };
    } else if (x < (obj(s, 'liane').on ? 74.3 : 79.8)) {
      const over = ps.filter(q => X(q) > 73.6 && Y(q) < F + 0.3), i = ps.indexOf(p), near = [ps[i - 1], ps[i + 1]].filter(Boolean);
      // Én griper kroken og blir hengende. Naboen i snora kaster seg ut, svinger seg over og haler resten etter seg.
      const held = ps.find(q => q.hook), hi = held ? ps.indexOf(held) : -1;
      // Nede i gropa: én stiller seg inntil veggen og blir der, de andre går opp på hodet hans og haler ham opp etterpå
      const hole = ps.filter(q => X(q) > 68 && X(q) < 73.4 && Y(q) > F + 0.6), stand = hole.filter(q => q.sup && Y(q) > F + 2.2);
      if (hole.length < 2) M.b = null; else if (!hole.some(q => q.id === M.b && q.sup) && stand.length) M.b = (stand.find(q => zz(q) && X(q) > 71.6) || stand.filter(q => !zz(q)).concat(stand).slice(0, stand.some(q => !zz(q)) ? stand.filter(q => !zz(q)).length : stand.length).reduce((a, q) => (X(q) > X(a) ? q : a))).id;
      const b = hole.find(q => q.id === M.b);
      if (hole.includes(p) && p.sup) g = !close(vakne, p) ? step1(p, 72.3, F + 1.2) : p === b ? go(p, 72.9, 0.1) : { dir: 1, hop: x > 71.2 };
      else if (p.hook) { me.h = (me.h || 0) + 1; g = over.length && me.h > 20 && obj(s, 'liane').on || (me.h > 60 && ps.length === 1) || me.h > 240 ? { dir: 1 } : { hold: true }; }
      else if (s.solo && obj(s, 'liane').on) g = { dir: 1, hop: x > 67.4 };
      else if (s.solo) g = x > 73 ? (ps.some(q => Y(q) > F + 0.2) ? { dir: 1 } : Y(p) < F + 0.3 && !obj(s, 'liane').on ? go(p, 74.4, 0.15) : { dir: p.sup || x > 71.2 ? -1 : 0, hop: p.sup && x < 74.2, hold: !p.sup }) : { dir: 1, hop: p.sup && x > 67.4, hold: !held && !p.sup && Math.abs(x - 70.6) < 2.6 };
      else {
        me.h = 0; const edge = p.sup && x > 66.4, lead = p === ps.filter(q => X(q) < 74).reduce((a, q) => (X(q) > X(a) ? q : a), p);
        // Er alle kommet over uten at noen har hengt i kroken, tar den ytterst i snora turen tilbake. De andre følger etter så langt snora krever
        const lys = held || obj(s, 'h0').latched, back = over.includes(p) && !obj(s, 'liane').on, ends = [ps[0], ps[ps.length - 1]].filter(q => !zz(q));
        if (lys || !ends.length || obj(s, 'liane').on) M.ret = null; else if (!ps.some(q => q.id === M.ret) && ps.every(q => X(q) > 73)) M.ret = ends.reduce((a, q) => (X(q) < X(a) ? q : a)).id;
        const ri = ps.findIndex(q => q.id === M.ret), klar = ri >= 0 && ps.every((q, k) => k === ri || zz(q) || X(q) < 75.4 + 1.1 * Math.abs(k - ri));
        if (i === ri) g = x < 68 ? { dir: 1, hop: true } : p.sup ? (klar ? { dir: -1, hop: x < 73.9 } : go(p, 74.2, 0.15)) : { dir: x > 71 ? -1 : 0, hold: x < 72.8 };
        else if (back && p.sup) g = lys ? (obj(s, 'h1').on ? {} : go(p, 74.4, 0.15)) : ri >= 0 ? go(p, 73.9 + 0.95 * Math.abs(i - ri), 0.2) : go(p, 74.8 + 0.95 * over.filter(q => X(q) < x).length, 0.3);
        else if (!p.sup) g = held ? { dir: Math.abs(p.vx) < 15 ? 1 : Math.sign(p.vx), hop: x > 72.3 } : { dir: 1, hold: !over.length && Math.abs(x - 70.6) < 2.6, hop: over.length > 0 && x < 73.6 };
        else if (near.some(q => over.includes(q))) g = { dir: 1, hop: x > 67.4 };
        else if (held) g = Math.abs(hi - i) === 1 && !ps.some(q => q !== p && Math.abs(hi - ps.indexOf(q)) === 1 && !q.sup) ? { dir: 1, hop: x > 67.4 } : go(p, Math.abs(hi - i) < 3 ? 67.2 : 65.5, 0.3);
        else if (edge) g = lead && !over.length ? { dir: 1, hop: x > 67.4 } : go(p, 67, 0.3);
      }
    } else if (x < 97.4) {
      const m = obj(s, 'gondol'), mx = m.x / T, mw = m.w / T, on = p.sup && y < F + 0.2 && x > mx - 0.3 && x < mx + mw + 0.3, i = ps.indexOf(p);
      const docked = mx < 83.4 && (me.dock = (me.dock || 0) + 1) < 70 || (mx > 83.4 && (me.dock = 0)), there = mx + mw > 96.6;
      if (y > F + 0.3) g = { hop: there && r() < 0.05, dir: 0 };
      else if (x < 82.9 && !on) g = docked ? { dir: 1, hop: x > 81.9 && ps.some(q => q !== p && X(q) > x && X(q) < x + 1.4) } : go(p, 81.8 - (i % 5) * 0.5, 0.3);
      else if (there) g = { dir: 1 };
      else g = ps.length === 1 ? go(p, mx + mw / 2, 0.8) : go(p, mx + mw * (0.2 + 0.6 * ((i * 3) % 5) / 4), 0.25);      // alene stiller man seg midt på og venter
    } else if (x < 122.2) {
      const A = F - 2.6, B = A - 3.3, floor = y < B + 0.3 ? 2 : y < A + 0.3 ? 1 : 0, i = ps.indexOf(p), inn = q => X(q) > 96 && X(q) < 122;
      const low = ps.filter(q => inn(q) && Y(q) > A + 0.4), low2 = low.filter(q => !zz(q) || low.length < 3), rest = vakne.filter(q => Y(q) > B + 0.3 && X(q) < 122), alone = !close(vakne, p);
      if (!low.length) M.t = null; else if (!low.some(q => q.id === M.t)) M.t = low.reduce((m, q) => (Math.abs(X(q) - 99.9) < Math.abs(X(m) - 99.9) ? q : m)).id;
      const up = ps.some(q => inn(q) && Y(q) < A + 0.3 && Y(q) > B + 0.4 && X(q) < 110), mine = haul(s, p, ps);
      if (floor === 2) g = !p.sup ? { dir: 1 } : rest.length && !ps.some(q => X(q) > 122) ? (mine ? { dir: mine } : go(p, 120.8 - 0.35 * i, 0.4)) : { dir: 1 };
      else if (floor === 1) g = !p.sup ? { dir: 1 } : mine ? { dir: mine } : low2.length && low2.some(q => X(q) > 99 || close(vakne, q)) && !s.solo ? go(p, 113.6 - 0.6 * (i % 6), 0.4) : go(p, 107.8, 0.2);
      else if (alone && floor === 0 && ps.some(q => zz(q) && inn(q) && Y(q) > A + 0.4 && X(q) < 100.6)) { const q = ps.find(q => zz(q) && inn(q) && Y(q) > A + 0.4 && X(q) < 100.6); g = p.sup && p.sup.held !== undefined ? { dir: x > 100.5 ? -1 : 0, hop: x < 100.55 } : !p.sup && x < 101 && y < 15.1 ? { dir: y < A + 0.1 ? 1 : x < 99.6 && y < 14.6 ? 1 : 0 } : { ...go(p, X(q), 0.2), hop: Math.abs(X(q) - x) < 1.4 }; }
      else if (alone) g = p.sup && p.sup.type === 'gate' || p.sup && p.sup.held !== undefined ? { dir: 1, hop: true } : { ...go(p, 98.7, 0.15), ...(Math.abs(x - 98.7) < 0.35 && p.sup ? { dir: 1, hop: true } : !p.sup ? { dir: 1 } : {}) };
      else g = !p.sup && p.hang ? { hop: r() < 0.05 } : p.id === M.t && !(up && low.length < 3 && x > 100.6) ? go(p, 99.9, 0.15) : p.sup && p.sup.held !== undefined ? { dir: x > 100.4 ? -1 : 1, hop: x < 100.55 } : !p.sup ? { dir: y < A + 1.2 ? 1 : Math.sign(99.9 - x) } : { ...go(p, 99.9, 0.3), hop: Math.abs(x - 99.9) < 1.3 };
    } else {
      const k = s.key;
      g = !s.door.open && k && k.holder === null ? go(p, 130.8, 0.2) : go(p, 144.75, 0.2);
    }
    const alle = x > 73.4 && x < 79.8 && !ps.some(q => X(q) < 74 && Y(q) > F + 0.3);      // ingen henger i gropa: den som hopper her, skal ikke hales
    if (x > 62 && x < 97 && p.sup && !alle && !(x > 82.6 && x < 96)) { const h = haul(s, p, ps); if (h) g = { dir: h }; }
    // Haler noen, går de andre unna i samme retning. Og den som ikke kommer noen vei, hopper.
    if (x > 40 && x < 82 && p.sup && !alle && y < F + 0.2 && !haul(s, p, ps)) { const q = ps.find(o => o !== p && !zz(o) && Math.abs(X(o) - x) < 13 && Math.sign(x - X(o)) === haul(s, o, ps)); if (q && !(x < 61 && dark.length && ps.filter(o => !o.sup && Y(o) > F + 1).length <= (dark[0].id === 'f2' ? 2 : 1))) g = { dir: haul(s, q, ps) }; }
    // Henger jeg etter en som sover, rykker jeg i snora til han kommer etter
    me.hang = p.hang && !p.sup ? (me.hang || 0) + 1 : 0; if (me.hang > 120 && [ps[ps.indexOf(p) - 1], ps[ps.indexOf(p) + 1]].some(q => q && zz(q) && Y(q) < y - 0.5)) g = { dir: Math.abs(p.vx) > 25 ? Math.sign(p.vx) : (me.t / 90 | 0) % 2 ? 1 : -1, hop: true };
    me.halt = g.dir && Math.abs(x - (me.x ?? -9)) < 0.05 ? (me.halt || 0) + 1 : 0; me.x = x; if (me.halt > 40 && p.sup) { g.hop = true; if (me.halt > 60) me.halt = 0; }
    // Står det helt stille i fire sekunder, gir man etter litt og prøver på nytt
    me.fast = p.sup && g.dir && Math.abs(x - (me.fx ?? -9)) < 0.3 ? (me.fast || 0) + 1 : 0; if (!me.fast) me.fx = x; if (me.fast > 240) { g = { dir: -g.dir }; me.back = 45; me.fast = 0; } else if (me.back > 0) { me.back--; g = { dir: -Math.sign(g.dir || 0) }; }
    // Henger det to, og den ene sover, er det tyngre enn jeg klarer. Da slipper jeg ned, så den våkne kan bruke hodet hans
    for (const [hole, edge] of [[ps.filter(q => X(q) > 12 && X(q) < 17.4 && Y(q) > F + 0.3), 17.7], [ps.filter(q => X(q) > 68 && X(q) < 73.4 && Y(q) > F + 0.3), 73.7]]) if (hole.length > 1 && hole.some(zz) && !hole.every(zz) && p.sup && y < F + 0.3 && x > edge - 0.3 && x < edge + 5) g = go(p, edge, 0.15);
    G[p.id] = g;
  }
  if (s.solo) {        // én person, to snacks: bytt når den andre er den som må gjøre noe
    M.sw = (M.sw || 0) + 1; const cur = s.players.find(p => p.id === M.steer), other = s.players.find(p => p !== cur), swap = () => { M.steer = other.id; M.sw = 0; };
    (M.tr ||= []).push(cur.x + cur.y); if (M.tr.length > 170) M.tr.shift(); if (M.sw < 2) M.tr = [];
    const loop = M.tr.length > 165 && Math.max(...M.tr) - Math.min(...M.tr) < 4.5 * T;
    const stuck = (M.at = Math.abs((M.px ?? 0) - cur.x) + Math.abs((M.py ?? 0) - cur.y) > 3 ? 0 : (M.at || 0) + 1) > 50; M.px = cur.x; M.py = cur.y;
    if (!other.done && !cur.hook && (cur.done || loop || (M.sw > 60 && (stuck || cur.hang > 0 && !dark.length && other.sup && !other.hook)))) swap();
    else if (!other.done && ((cur.hook && M.sw > 60) || (other.hook && X(cur) > 74.4 && M.sw > 30))) swap();
  }
  return G;
}

// ---------- spill ----------
export function report(level, think, { ns, seeds, log = console.log, ...o }) {
  let bad = 0; const L = LEVELS[level], rows = [];
  for (const n of ns) for (let seed = 1; seed <= seeds; seed++) {
    const solo = n === 'alene', M0 = fingers(think, o); let falls = [];
    const q = play3(level, { n: solo ? 2 : +n, solo, seed, max: 10 * 3600, ...o, brain: (s, M) => { M.seed = seed; return M0(s, M); }, each: (s, M) => { for (const e of s.events) if (e.type === 'fall') falls.push(e.x / T); if (o.each) o.each(s, M); } });
    if (!q.won) bad++; rows.push(q); const at = {}, cps = L.build(2).checkpoints; for (const f of falls) { const k = 'etter ' + cps.filter(c => c.x0 / T <= f).length; at[k] = (at[k] || 0) + 1; }
    log(`  n=${n} frø ${seed}: ${q.won ? 'vunnet' : 'IKKE VUNNET ' + live(q.state).map(p => p.id + ':' + X(p).toFixed(1) + ',' + Y(p).toFixed(1)).join(' ')} på ${(q.ticks / 60).toFixed(0)} s, ${q.deaths} fall ${JSON.stringify(at)}   framme ${q.cps.map(c => c.map(t => (t === null ? '-' : (t / 60).toFixed(0))).join('-')).join('  ')}`);
  }
  return { bad, rows };
}

// Prøver å låse brettet. Alle våkne må fortsatt komme i mål etterpå.
//   sover: én trykker aldri. rot: alle trykker på måfå en stund midt i, og så spiller de videre. flytt: folk går og kommer. igjen: alle andre enn én går
export function mean(level, think, { ns = [2, 3, 5, 10], what = ['sover', 'rot', 'flytt', 'igjen'], seeds = 2, log = console.log, max = 9 * 3600, only } = {}) {
  let bad = 0; const wild = [{ right: true }, { right: true, jump: true }, { left: true }, { left: true, jump: true }, { jump: true }, {}, { right: true }];
  for (const w of what) for (const n of ns) {
    const res = [];
    for (let seed = 1; seed <= seeds; seed++) for (const k of w === 'sover' ? [...new Set([0, n >> 1, n - 1])] : [0, 1, 2]) {
      if (only && (only[0] !== seed || only[1] !== k)) continue;
      const idle = w === 'sover' ? ['p' + k] : [], M0 = fingers(think, { idle }), r = rng(seed * 331 + k * 17 + n), t0 = 60 * (10 + 25 * k + (r() * 20 | 0)), hold = {}, join = [];
      if (w === 'flytt') { join.push({ at: t0, remove: 'p' + (r() * n | 0) }, { at: t0 + 300, add: 'p' + n }, { at: t0 + 900, remove: 'p' + (n - 1) }, { at: t0 + 1500, add: 'p' + (n + 1) }); }
      if (w === 'igjen') { const stay = r() * n | 0; for (let i = 0; i < n; i++) if (i !== stay) join.push({ at: t0 + i * 20, remove: 'p' + i }); }
      let end = null;
      const q = play3(level, { n, seed: seed * 10 + k, max, join, brain: (s, M) => {
        M.seed = seed * 10 + k; const G = M0(s, M);
        if (w === 'rot' && s.tick > t0 && s.tick < t0 + 1500) for (const p of live(s)) { const h = hold[p.id] ||= { t: 0 }; if (--h.t < 0) { h.t = 5 + (r() * 40 | 0); h.k = wild[r() * wild.length | 0]; } G[p.id] = { keys: h.k }; }
        return G;
      }, each: s => { if (!end && s.players.every(p => p.done || idle.includes(p.id))) { end = s.tick; } } });
      const good = q.won || end; if (!good) bad++;
      res.push(good ? Math.round((end || q.ticks) / 60) : `LÅST(frø ${seed} ${k}: ${live(q.state).map(p => p.id + ':' + X(p).toFixed(1) + ',' + Y(p).toFixed(1)).join(' ')})`);
    }
    log(`  ${w} n=${n}: ${res.join(' ')}`);
  }
  return bad;
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) {
  const [what, ns, seeds, only] = process.argv.slice(2), list = ns && ns.split(',');
  if (what === 'spill') process.exit(report(10, brain11, { ns: list || ['1', '2', '3', '5', '10', 'alene'], seeds: +seeds || 1 }).bad ? 1 : 0);
  if (what === 'slem') process.exit(mean(10, brain11, { ns: list && list.map(Number), seeds: +seeds || 1, what: only && only.split(',') }) ? 1 : 0);
  const q = check3(10); console.log(q.errors.length ? 'FEIL ' + q.errors.join('; ') : 'kontroll i orden', q.warnings.join('; '));
  const bad = q.errors.length + report(10, brain11, { ns: ['1', '2', '3', '5', '10', 'alene'], seeds: 1 }).bad + mean(10, brain11, { ns: [3], seeds: 1 });
  console.log(bad ? `${bad} FEIL` : 'alt i orden'); process.exit(bad ? 1 : 0);
}
