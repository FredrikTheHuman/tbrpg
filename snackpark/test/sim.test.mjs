// Kjør: node snackpark/test/sim.test.mjs           alt
//       node snackpark/test/sim.test.mjs bots 3 5   bare robotene, brett 3 (fra 1), 5 spillere
//       node snackpark/test/sim.test.mjs fuzz 4 20  bare brett 4, 20 frø per antall spillere (også folk)
// Robotene under spiller brettene bare med venstre/høyre/hopp. De leser tilstanden, men endrer den aldri.
import { createState, step, addPlayer, removePlayer, snapshot, PLAYER_W, PLAYER_H } from '../js/sim.js';
import { LEVELS as ALL } from '../js/levels.js';

const LEVELS = ALL.filter(L => !L.world);   // verden 1. Verden 2 har sin egen test, hazards.test.mjs

const T = 40;
const mk = n => Array.from({ length: n }, (_, i) => ({ id: 'p' + i, name: 'Snack ' + i, char: i % 12 }));
const cx = p => p.x + PLAYER_W / 2, feet = p => p.y + PLAYER_H;
const live = s => s.players.filter(p => !p.done);
const xo = (a, b) => Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
const yo = (a, b) => Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
const hit = (a, b) => xo(a, b) > 0 && yo(a, b) > 0;
const obj = (s, id) => s.objects.find(o => o.id === id);
const fullOf = s => [...s.solids.filter(r => r.kind !== 'choco' && r.kind !== 'thin'), ...s.objects.filter(o => o.type === 'block' || (o.type === 'gate' && !o.on))];
const near = (list, x) => [...list].sort((a, b) => Math.abs(cx(a) - x) - Math.abs(cx(b) - x));

class Fail extends Error {}
const ok = (c, m) => { if (!c) throw new Fail(m); };

// ---------- det som alltid skal være sant ----------
function invariants(s, where = '') {
  const full = fullOf(s), ps = live(s);
  for (const p of s.players) for (const k of ['x', 'y', 'vx', 'vy']) ok(Number.isFinite(p[k]), `${where} t${s.tick} ${p.id}.${k}=${p[k]}`);
  for (const o of s.objects) ok(Number.isFinite(o.x) && Number.isFinite(o.y), `${where} objekt ${o.id} NaN`);
  ps.forEach((p, i) => {
    ok(p.x >= 0 && p.x + p.w <= s.width && p.y <= s.height, `${where} t${s.tick} ${p.id} utenfor ${p.x},${p.y}`);
    for (const r of full) ok(!hit(p, r), `${where} t${s.tick} ${p.id} (${p.x},${p.y}) inni ${r.id || r.kind} (${r.x},${r.y})`);
    for (let j = i + 1; j < ps.length; j++) ok(!hit(p, ps[j]), `${where} t${s.tick} ${p.id} inni ${ps[j].id}`);
  });
  if (s.key && s.key.holder !== null) ok(s.players.filter(p => p.hasKey && p.id === s.key.holder).length === 1, `${where} nøkkelen har ingen eier`);
  else ok(!s.players.some(p => p.hasKey), `${where} hasKey uten nøkkel`);
}

// ---------- styring: få én spiller til et sted ----------
// Hvor høyt er golvet rundt x (senter), sett fra føttene? Brukes for å ikke gå utfor.
const floors = s => [...fullOf(s), ...s.solids.filter(r => r.kind === 'thin'), ...s.objects.filter(o => o.type === 'lift' || o.type === 'mover')];
function nav(s, p, g, mem) {
  const out = { left: false, right: false, jump: false }, m = mem[p.id] ||= { wait: 0 };
  const tap = () => { out.jump = !p.held; };
  let tx = g.x;
  if (g.mount) tx = cx(g.mount);
  const d = tx - cx(p), dir = Math.sign(d), tol = g.tol ?? 3;
  if (g.push) { out[g.push > 0 ? 'right' : 'left'] = true; return out; }
  if (Math.abs(d) <= tol && p.sup?.held !== undefined && !g.seat && !g.jump) {   // ikke sitt på hodet til noen uten grunn
    out[cx(p) < cx(p.sup) ? 'left' : 'right'] = true; return out;
  }
  if (Math.abs(d) <= tol) { if (g.jump && p.ground) tap(); return out; }
  // mem.lag: sekunder fra roboten bestemmer seg til figuren lystrer (ekte skjermer og nett, se e2e.cjs).
  // Da slipper den knappen litt før, og dytter seg de siste pikslene, slik folk gjør.
  if (mem.lag && p.ground && !g.mount && !g.push && Math.abs(d) < 60) {
    const rest = d - p.vx * mem.lag - Math.sign(p.vx) * p.vx * p.vx / 6400;
    if (Math.sign(rest) !== dir) return out;
    if (Math.abs(d) < 16) {
      if (Math.abs(p.vx) > 5 || s.tick - (m.nudge ?? -99) < mem.lag * 120) return out;
      m.nudge = s.tick;
    }
  }
  out[dir > 0 ? 'right' : 'left'] = true;
  if (!p.ground) return out;
  if (g.mount) {
    if (Math.abs(d) < (g.reach || 52)) { tap(); return out; }
  }
  const probe = { x: dir > 0 ? p.x + p.w : p.x - 16, y: p.y, w: 16, h: p.h };
  const wall = fullOf(s).filter(r => hit(probe, r));
  if (wall.length) {
    const rise = feet(p) - Math.min(...wall.map(r => r.y));
    if (rise <= 100) tap(); else if (g.wait !== false) out.left = out.right = false;
    m.wait++;
    if (m.wait > 90 && m.wait % 40 === 0) tap();
    return out;
  }
  const other = live(s).find(q => q !== p && hit(probe, q));
  if (other) { m.wait++; if (m.wait > 16 + (p.id.slice(1) * 37 + (s.tick >> 7) * 13) % 70) { tap(); if (out.jump) m.wait = 4; } return out; }
  m.wait = 0;
  // Den rosa knappen skal ingen tråkke på
  const pink = s.objects.find(o => o.mode !== 'x' && o.id === 'rosa');
  if (pink && feet(p) > pink.y && feet(p) < pink.y + 20) {
    const gap = dir > 0 ? pink.x - p.x - p.w : p.x - pink.x - pink.w;
    if (gap >= -2 && gap < 22) { tap(); return out; }
  }
  // Er det fast grunn, eller i det minste noe å falle ned på, litt lenger fram?
  const deadly = s.solids.filter(r => r.kind === 'choco');
  const safe = (x, up, down) => {            // finnes det noe å lande på ved x, og ligger det over sjokoladen?
    const col = { x, w: p.w }, F = [...floors(s), ...live(s).filter(q => q !== p)].filter(r => xo(r, col) > 0 && r.y >= feet(p) - up && r.y < feet(p) + down);
    const c = deadly.filter(r => xo(r, col) > 0);
    return F.some(r => c.every(q => r.y < q.y + 4));
  };
  const early = mem.lag ? Math.max(0, p.vx * dir) * mem.lag : 0;      // med forsinkelse må man bestemme seg litt før kanten
  if (!safe(p.x + dir * (14 + early), 0, 2000)) {
    // Hopp hvis det er noe å treffe, ellers vent (en bro som er borte, en flåte som ikke er kommet)
    let can = g.reckless; for (let q = 30; q <= 150 && !can; q += 6) can = safe(p.x + dir * q, q > 100 ? 40 : 84, 200);
    if (can) tap(); else out.left = out.right = false;
  }
  return out;
}

const last = new WeakMap(), lastX = new WeakMap();   // hva hver spiller sist sto på, og hvor
const base = p => { let q = p.sup, i = 0; while (q && q.held !== undefined && i++ < 20) q = q.sup; return q; };

// Stå i kø mot x, i retning side.
const queue = (G, list, x, side, gap = 44) => list.forEach((p, i) => { G[p.id] = { x: x + side * gap * i, tol: 6 }; });

// Del ut plasser: den som alt har en plass beholder den, resten går til den nærmeste.
function slots(M, key, xs, list) {
  const had = M[key] || {}, got = {};
  const free = [...list], left = [];
  xs.forEach((x, i) => { const p = free.find(q => had[i] === q.id); if (p) { got[i] = p.id; free.splice(free.indexOf(p), 1); } else left.push(i); });
  for (const i of left) { const p = near(free, xs[i])[0]; if (p) { got[i] = p.id; free.splice(free.indexOf(p), 1); } }
  M[key] = got;
  return Object.entries(got).map(([i, id]) => [list.find(p => p.id === id), xs[i]]);
}
const without = (list, pairs) => list.filter(p => !pairs.some(q => q[0] === p));

// Tårn ved x: team[0] nederst, den siste øverst. Den øverste hopper og styrer mot topX.
function tower(G, team, x, topX, stage, jump = true) {
  let under = null;
  for (let i = 0; i < team.length; i++) {
    const p = team[i], top = i === team.length - 1;
    const placed = i === 0 ? Math.abs(cx(p) - x) <= 4 && p.ground && p.sup?.held === undefined : (p.sup || last.get(p)) === under;
    if (top && (placed || (!p.ground && !i))) { G[p.id] = p.ground ? { x: i ? cx(under) : x, tol: i ? 14 : 4, jump, seat: true } : { x: topX }; return true; }
    if (placed) { G[p.id] = i === 0 ? { x, tol: 4 } : { x: cx(under), tol: 6, seat: true }; under = p; continue; }
    G[p.id] = i === 0 ? { x, tol: 2 } : { mount: under, reach: feet(p) - under.y > 50 ? 84 : 52 };
    team.slice(i + 1).forEach((q, j) => { G[q.id] = { x: stage + Math.sign(stage - x) * 44 * j, tol: 6 }; });
    return false;
  }
}

function finish(s, G, ps, stageX) {
  const dx = s.door.x + s.door.w / 2, h = ps.find(p => p.hasKey);
  if (s.door.open) { for (const p of ps) G[p.id] = { x: dx, tol: 1 }; return; }
  if (h) G[h.id] = { x: dx, tol: 1 };
  queue(G, ps.filter(p => p !== h).sort((a, b) => b.x - a.x), stageX ?? dx - 90, -1);
}
// Vent på flåta m (fram og tilbake av seg selv) og bli med over: near = bredden man går fra
function ferry(s, G, list, m, from, to) {
  for (const p of list) if (base(p) === m || (!p.ground && last.get(p) !== undefined && cx(p) > m.x - 10 && cx(p) < m.x + m.w + 10)) G[p.id] = m.x === m.def.tx ? { x: to } : { x: Math.min(m.x + m.w - 20, Math.max(m.x + 20, cx(p))), tol: 4 };
    else G[p.id] = { x: m.x === m.def.x ? from + 60 + 38 * list.indexOf(p) % (m.w - 80) : from - 20 };
}

// ---------- en plan for hvert brett ----------
const plans = [
  function (s, G, M) {
    const ps = live(s), n = s.n, g = obj(s, 'g');
    if (s.door.open) return finish(s, G, ps);
    const kx = s.keyHome.x + 14, free = s.key.holder === null;
    const keys = s.objects.filter(o => o.type === 'button').map(o => o.x + 20);
    if (!g.on) for (const [p, x] of slots(M, 'k', keys, ps)) G[p.id] = { x, tol: 5 };
    if (free) {
      const k = n === 1 ? 0 : 1, up = ps.find(p => p.sup?.kind === 'thin');
      const team = up ? [up] : (M.team = (M.team || []).filter(id => ps.some(p => p.id === id)).slice(0, k + 1)).map(id => ps.find(p => p.id === id));
      if (up) G[up.id] = { x: kx }; else {
        while (team.length <= k && team.length < ps.length) { const p = near(ps.filter(q => !team.includes(q)), kx)[0]; team.push(p); M.team.push(p.id); }
        tower(G, team, kx, kx, kx - 100);
      }
      if (g.on) queue(G, ps.filter(p => !G[p.id]), 40 * T, 1);
    } else if (g.on) finish(s, G, ps);
  },
  function (s, G, M) {
    const ps = live(s), n = s.n, a = n === 1 ? 2 : n === 2 ? 3 : 4, ga = obj(s, 'ga'), gb = obj(s, 'gb'), rb = obj(s, 'rb');
    const pick = (name, k, list, x) => {
      const ids = M[name] = (M[name] || []).filter(id => list.some(p => p.id === id));
      while (ids.length < k && ids.length < list.length) ids.push(near(list.filter(p => !ids.includes(p.id)), x)[0].id);
      return ids.slice(0, k).map(id => list.find(p => p.id === id));
    };
    if (!ga.on) {
      const over = ps.filter(p => cx(p) > 13 * T && (p.sup?.kind === 'brick' || cx(p) > 15 * T || !p.ground)), left = ps.filter(p => !over.includes(p));
      if (over.length) { queue(G, over.sort((p, q) => Math.abs(cx(p) - 18 * T) - Math.abs(cx(q) - 18 * T)), 18 * T, 1); queue(G, left, 10 * T, -1); return; }
      const team = pick('w', a - 1, left, 12 * T);
      queue(G, left.filter(p => !team.includes(p)), 8 * T, -1, 40);
      if (team.length === a - 1) tower(G, team, 13 * T - 19, 18 * T, 10.5 * T); else queue(G, team, 10 * T, -1);
      return;
    }
    if (!gb.on) {
      const sh = s.objects.filter(o => o.type === 'button' && o.id[0] === 'h'), H = 11 * T;
      const up = sh.map(b => ps.find(p => p.sup?.kind === 'thin' && Math.abs(cx(p) - b.x - 20) < 80));
      const free = ps.filter(p => !up.includes(p));
      free.forEach((p, i) => { G[p.id] = { x: 51 * T - 40 * (i % 3), tol: 60 }; });
      up.forEach((p, i) => { if (p) G[p.id] = { x: sh[i].x + 20, tol: 6 }; });
      // Den fjerneste hylla får folk først, så ingen må forbi et tårn
      M.sh ||= {};
      let pool = [...free], wait = false;
      for (let i = sh.length - 1; i >= 0; i--) {
        const x = sh[i].x + 20, k = Math.round((H - (sh[i].y + 8)) / T) - 1;
        if (up[i]) { M['s' + i] = []; continue; }
        const others = new Set(Object.keys(M).filter(q => /^s\d$/.test(q) && +q[1] < sh.length && q !== 's' + i).flatMap(q => M[q]));
        const mine = pool.filter(p => !others.has(p.id)), team = pick('s' + i, k, mine, x).filter(Boolean);
        pool = pool.filter(p => !team.includes(p));
        if (team.length < k) { M['s' + i] = []; queue(G, team, x - 100, -1); continue; }
        if (wait || team.some(p => Math.abs(cx(p) - x) > 170 && p.ground)) { team.forEach((p, j) => { G[p.id] = { x: x - 84 + 44 * j, tol: 6 }; }); wait ||= team.some(p => cx(p) < x - 170); continue; }
        tower(G, team, x, x, x - 90);
      }
      return;
    }
    // sjøen
    const L = ps.filter(p => cx(p) < 54.6 * T), near1 = ps.filter(p => !L.includes(p) && base(p) !== rb && cx(p) < 67 * T + 18), on = ps.filter(p => !L.includes(p) && !near1.includes(p) && cx(p) < 89 * T - 10), far = ps.filter(p => cx(p) >= 89 * T - 10 && !near1.includes(p));
    if (s.door.open || s.key.holder !== null) {
      finish(s, G, far);
      L.forEach(p => { G[p.id] = { x: 65 * T }; }); ferry(s, G, [...near1, ...on], rb, 67 * T, 92 * T); return;
    }
    const k = n === 1 ? 1 : n === 2 ? 2 : 3, kx = s.keyHome.x + 14, mid = rb.x + rb.w / 2;
    L.forEach((p, i) => { G[p.id] = { x: 65 * T - 40 * i, tol: 30 }; });
    queue(G, far, 90 * T, 1);
    if (far.length && rb.x === rb.def.tx) far.forEach(p => { G[p.id] = { x: mid }; });
    const ready = !L.length || on.length + near1.length > 5;
    near1.sort((p, q) => q.x - p.x).forEach((p, i) => { G[p.id] = { x: rb.x === rb.def.x && ready ? rb.x + rb.w - 24 - 40 * (i + on.length) : 66.4 * T - 42 * i, tol: 6 }; });
    if (rb.x === rb.def.x && near1.length) near1.forEach(p => { if (G[p.id].x < rb.x + 18) G[p.id].x = rb.x + 24; });
    const pack = ps.length > 1 && rb.x === rb.def.x;    // gjør plass til dem som ikke er om bord ennå
    on.sort((p, q) => q.x - p.x).forEach((p, i) => { G[p.id] = { x: pack ? Math.max(rb.x + 20, rb.x + rb.w - 22 - 38 * i) : Math.min(rb.x + rb.w - 20, Math.max(rb.x + 20, cx(p))), tol: 4 }; });
    if (on.length >= k && (k === 1 || rb.x !== rb.def.x)) {
      const v = rb.x === rb.def.x || rb.x === rb.def.tx ? 0 : rb.v, team = pick('t', k, on, mid), x = cx(team[0]);
      const spot = Math.min(rb.x + rb.w - 80, Math.max(rb.x + 60, k > 1 ? mid : x));
      const rest = on.filter(p => !team.includes(p));
      rest.sort((p, q) => p.x - q.x).forEach((p, i, l) => { const half = Math.ceil(l.length / 2); G[p.id] = { x: i < half ? rb.x + 20 + 38 * i : rb.x + rb.w - 20 - 38 * (l.length - 1 - i), tol: 4 }; });
      const top = team[k - 1], gap = (kx - cx(top)) * Math.sign(rb.v || 1);
      tower(G, team, spot, cx(top), spot - 70, gap > 4 && gap < 50 && !!v);
      if (k === 1) G[top.id] = { x: spot, tol: 6, jump: gap > 4 && gap < 50 };
    }
  },
  function (s, G, M) {
    const ps = live(s), b1 = obj(s, 'b1'), freed = obj(s, 'fri').on || obj(s, 'fri').latched;
    const X = v => v * T, m = b1.need;
    const A = ps.filter(p => cx(p) < X(22.4)), F = ps.filter(p => !A.includes(p));
    if (A.length && !freed && ps.length > 1 && !s.door.open) {
      const fx = [24, 26, 28, 30].slice(0, m).map(X), nx = [12, 10, 8, 6].slice(0, m).map(X);
      const hot = s.objects.filter(o => o.id[0] === 'f' && o.type === 'button' && o.id !== 'fri' && o.on).length;
      const f = F, near1 = f.length >= m ? slots(M, 'f', fx, f) : [];
      const idle = F.filter(p => !near1.some(q => q[0] === p)).sort((p, q) => q.x - p.x);
      idle.forEach((p, i) => { G[p.id] = cx(p) > X(38) ? { x: X(44) + 30 * i, tol: 20 } : { x: X(35.4) - 42 * i, tol: 8 }; });
      for (const [p, x] of near1) G[p.id] = { x, tol: 6 };
      const hold = hot >= m && f.length >= m ? [] : slots(M, 'n', nx, A.filter(p => cx(p) < X(14.4)).sort((p, q) => p.x - q.x));
      A.forEach(p => { G[p.id] = { x: X(23.5) }; });
      for (const [p, x] of hold) G[p.id] = { x, tol: 6 };
      return;
    }
    if (s.door.open) return finish(s, G, ps);
    const W = s.solids && { ute: p => cx(p) > X(22) && cx(p) < X(62) && (cx(p) < X(58.5) || feet(p) > X(8)), oppe: p => cx(p) >= X(58.5) && cx(p) < X(72) && feet(p) <= X(8), nede: p => cx(p) >= X(62) && cx(p) < X(72) && feet(p) > X(8) };
    const ute = ps.filter(W.ute), oppe = ps.filter(W.oppe), nede = ps.filter(W.nede), over = ps.filter(p => cx(p) >= X(72));
    // én om gangen i trappa, ellers hopper de hverandre i hodet
    const stair = p => p.sup?.kind === 'thin' || (feet(p) <= X(9) && cx(p) < X(50.5) && cx(p) > X(45)), first = near(ute.filter(p => stair(p) && feet(p) > X(7.1)), X(49))[0];
    const upstairs = p => feet(p) <= X(7.1) ? (cx(p) < X(50.5) ? { x: X(51) } : null) : stair(p) ? { x: p === first || !first ? X(48.9) : X(46.4), tol: 4, jump: p === first } : first && cx(first) < X(47.6) ? { x: X(44), tol: 60 } : { x: X(46.6), tol: 6, jump: true };
    if (freed || ps.length === 1) {
      const h = ps.find(p => p.hasKey);
      const f = h ? null : ps.find(p => p.id === M.f) || near(oppe, X(78))[0] || near(over.filter(p => feet(p) <= X(7)), X(78))[0] || near(ute, X(60))[0] || near(nede, X(60))[0] || ps[0];
      M.f = f?.id;
      ps.forEach((p, i) => { G[p.id] = { x: X(87.4) - 42 * i, tol: 6 }; });
      if (ps.length === 1 && A.length) { G[ps[0].id] = { x: X(24) }; return; }
      if (h) G[h.id] = { x: s.door.x + 30, tol: 1 };
      if (f) G[f.id] = feet(f) <= X(7.05) ? { x: X(78) } : cx(f) < X(62) ? upstairs(f) || { x: X(78) } : { x: X(47.6) };
      return;
    }
    // de to etasjene
    if (over.length) { over.forEach(p => { G[p.id] = feet(p) <= X(7.05) && s.key.holder === null ? { x: X(78) } : { x: X(84), tol: 6 }; }); }
    const back = ute.filter(p => cx(p) < X(39));
    const team = ps.filter(p => !over.includes(p)), k = Math.max(1, Math.min(obj(s, 'l0') ? s.objects.filter(o => /^l\d/.test(o.id)).length : 1, Math.floor(team.length / 2)));
    const role = M.role ||= {};
    for (const p of team) { if (oppe.includes(p) && team.length > oppe.length) role[p.id] = 'U'; if (nede.includes(p) && team.length > nede.length) role[p.id] = 'L'; }
    const cnt = r => team.filter(p => role[p.id] === r).length;
    for (const p of team) if (!role[p.id]) role[p.id] = cnt('L') < Math.max(k, Math.floor(team.length / 2)) ? 'L' : 'U';
    if (team.length > 1 && !over.length) { if (!cnt('L')) role[near(team, X(45))[0].id] = 'L'; if (!cnt('U')) role[near(team, X(45))[0].id] = 'U'; }
    const U = team.filter(p => role[p.id] === 'U'), D = team.filter(p => role[p.id] === 'L');
    if (back.length) { back.forEach((p, i) => { G[p.id] = { x: X(43.4) + 24 * i, tol: 12 }; }); }
    const Uin = U.filter(p => !oppe.includes(p)), Din = D.filter(p => !nede.includes(p));
    const lx = [51, 53, 55].map(X), ox = [63, 65, 67].map(X), ux = [64, 66, 68].map(X);
    for (const p of team) if (!back.includes(p)) G[p.id] = { x: role[p.id] === 'U' ? X(68.4) : X(56.4) - 12 * D.indexOf(p), tol: 24 };
    for (const p of Uin) if (!back.includes(p)) { if (nede.includes(p)) G[p.id] = { x: X(47) }; else G[p.id] = upstairs(p) || { x: X(62.5) + 26 * U.indexOf(p), tol: 6 }; }
    if (Uin.length) {
      for (const p of D) if (oppe.includes(p)) G[p.id] = { x: X(46) }; else if (feet(p) <= X(9) && p.sup && !back.includes(p)) G[p.id] = { x: X(44.6), tol: 10 };
      for (const [p, x] of slots(M, 'l', lx.slice(0, Math.min(k, obj(s, 'b2').need || k)), D.filter(p => ute.includes(p) && !back.includes(p) && !(feet(p) <= X(9) && p.sup)))) G[p.id] = { x, tol: 6 };
      if (obj(s, 'g2').need && !D.some(p => ute.includes(p))) for (const [p, x] of slots(M, 'o', ox.slice(0, k), oppe)) G[p.id] = { x, tol: 6 };
    } else if (Din.length) {
      for (const [p, x] of slots(M, 'o', ox.slice(0, k), oppe)) G[p.id] = { x, tol: 6 };
      D.forEach((p, i) => { G[p.id] = oppe.includes(p) || (feet(p) <= X(9) && p.sup && ute.includes(p)) ? { x: X(44.6) } : { x: ux[i % 3] + 30 * Math.floor(i / 3), tol: 24 }; });
    } else {
      D.forEach((p, i) => { G[p.id] = { x: X(65) + 30 * i, tol: 30 }; });
      for (const [p, x] of slots(M, 'u', ux.slice(0, k), nede)) G[p.id] = { x, tol: 6 };
      oppe.forEach((p, i) => { G[p.id] = { x: X(78), tol: 6 }; });
    }
  },
  function (s, G, M) {
    const ps = live(s), X = v => v * T;
    const inne = p => cx(p) > X(90) && cx(p) < X(94.2) && feet(p) > X(9);
    const push = (list, k, dir) => {
      for (const p of list) {
        if (p.sup?.held !== undefined && k.have < k.need) { G[p.id] = { x: k.x + k.w / 2 - dir * (k.w / 2 + 160), tol: 6 }; continue; }
        const good = dir > 0 ? p.x + p.w <= k.x : p.x >= k.x + k.w;
        G[p.id] = good && feet(p) > k.y + 1 && Math.abs(cx(p) - k.x - k.w / 2) < k.w / 2 + 420 ? { push: dir } : { x: dir > 0 ? k.x - 60 : k.x + k.w + (k.x !== X(86) ? 60 : cx(p) < X(89.56) ? 30 : 10), tol: 6 };
      }
    };
    if (s.door.open) {
      finish(s, G, ps);
      const k3 = obj(s, 'k3'), bak = ps.filter(p => inne(p) || cx(p) < X(90));
      if (k3.x !== X(86)) push(bak, k3, 1);
      bak.filter(inne).forEach(p => { G[p.id] = { x: X(84) }; });
      return;
    }
    const k1 = obj(s, 'k1'), k2 = obj(s, 'k2'), k3 = obj(s, 'k3'), g2 = obj(s, 'g2');
    const a = ps.filter(p => cx(p) < X(26.5)), b = ps.filter(p => cx(p) >= X(26.5) && cx(p) < X(63)), c = ps.filter(p => cx(p) >= X(63));
    if (a.length) { if (k1.x !== X(23)) push(a, k1, 1); else a.forEach(p => { G[p.id] = { x: X(29) }; }); }
    if (b.length) {
      const done = k2.y > k2.y0;
      if (done) b.forEach(p => { G[p.id] = { x: X(69) }; });
      else if (a.length) queue(G, b.sort((p, q) => q.x - p.x), X(39.5), -1);
      else {
        const sx = s.objects.filter(o => /^s\d/.test(o.id)).map(o => o.x + 20), sy = obj(s, 's0').y + 8, need = g2.need;
        const upstairs = b.filter(p => base(p)?.kind === 'thin' || (!p.ground && feet(p) <= sy && cx(p) < X(37))), down = b.filter(p => !upstairs.includes(p));
        const held = slots(M, 's', sx.slice(0, need), upstairs); for (const [p, x] of held) G[p.id] = { x, tol: 6 };
        const extra = without(upstairs, held); extra.forEach(p => { G[p.id] = { x: X(39.5) }; });
        const past = down.filter(p => cx(p) > X(53.5));
        past.forEach(p => { G[p.id] = { push: 1 }; });
        if (k2.x >= X(54) + k2.need * 38 && past.length >= k2.need) { push(past, k2, 1); down.filter(p => !past.includes(p)).forEach(p => { G[p.id] = { x: X(51), tol: 30 }; }); }
        else if (held.length < need) {
          const w = sx.slice(0, need).find((x, i) => !M.s[i]) ?? sx[0], k = sy < X(8.5) ? 2 : 1;
          const ids = M.st = (M.st || []).filter(id => down.some(p => p.id === id && !past.includes(p))).slice(0, k);
          while (ids.length < k && ids.length < down.length - past.length) ids.push(near(down.filter(p => !past.includes(p) && !ids.includes(p.id)), w)[0].id);
          down.filter(p => !past.includes(p) && !ids.includes(p.id)).sort((p, q) => q.x - p.x).forEach((p, i) => { G[p.id] = { x: i < 3 ? X(39.6) - 40 * i : X(29.6) - 40 * ((i - 3) % 2), tol: 24 }; });
          tower(G, ids.map(id => down.find(p => p.id === id)), w, w, w - 90);
        } else push(down, k2, 1);
      }
    }
    if (!c.length) return;
    if (a.length || b.length) { c.forEach((p, i) => { G[p.id] = { x: X(70) + 30 * i, tol: 40 }; }); return; }
    const h = c.find(p => p.hasKey);
    if (h && !inne(h)) {
      if (k3.x === X(86)) return finish(s, G, ps, X(99.6));
      const rest = c.filter(p => cx(p) < X(90));
      push(rest, k3, 1); c.filter(p => cx(p) >= X(90)).forEach(p => { G[p.id] = { x: X(85) }; });
      if (cx(h) > k3.x && c.length > 1) G[h.id] = { x: k3.x - 60 };
      return;
    }
    if (c.length > 1 && c.every(inne)) { c.forEach(p => { G[p.id] = { x: X(80) }; }); return; }
    if (k3.x !== X(74)) { push(c.filter(p => cx(p) < X(90) || feet(p) < X(8.9) || cx(p) > X(94)), k3, -1); c.filter(inne).forEach(p => { G[p.id] = { x: cx(p) }; }); return; }
    const f = h || near(c, X(92))[0];
    c.forEach((p, i) => { G[p.id] = { x: X(70) + 25 * i, tol: 30 }; });
    G[f.id] = h ? { x: X(71) } : { x: X(92.7) };
    if (!inne(f) && cx(f) > X(89.5) && feet(f) <= X(10)) G[f.id] = { x: X(80) };
  },
  function (s, G, M) {
    const ps = live(s), X = v => v * T, lift = obj(s, 'heis'), raft = obj(s, 'flaate'), v1 = obj(s, 'v1'), v2 = obj(s, 'v2'), Y = X(7);
    const low = [], N = [], R = [], F = [], P = [], E = [];
    for (const p of ps) {
      const x = cx(p), b = base(p) || last.get(p);
      if (b === raft && x < X(47) + 10) R.push(p); else if (x < X(17) + 1 || b === lift) low.push(p);
      else if (x < X(27) + 18) N.push(p); else if (x < X(47) - 18) R.push(p); else if (x < X(57) + 18) F.push(p);
      else if (x < X(69) - 18) P.push(p); else E.push(p);
    }
    const top = lift.y === lift.def.top;
    low.sort((p, q) => p.x - q.x).forEach((p, i) => {
      if (feet(p) <= Y && top) G[p.id] = { x: X(19) };
      else if (feet(p) > lift.y || lift.y === lift.y0) G[p.id] = { x: lift.x + 20 + (lift.w - 40) * (low.length > 1 ? i / (low.length - 1) : 0.5), tol: 6 };
      else G[p.id] = { x: cx(p) };
    });
    // flåten
    const m = raft.need, home = raft.x === raft.def.x, there = raft.x === raft.def.tx, FF = [...F, ...P, ...E];
    const up = (p, x) => feet(p) > X(5) + 1 ? { x, tol: 10, jump: true } : { x, tol: 6 };
    const byF = F.length >= m, wait = low.length > 0;
    const hinder = { a: X(37), b: X(37.8) };
    R.sort((p, q) => q.x - p.x).forEach((p, i) => {
      const slot = raft.x + raft.w - 22 - (raft.w - 44) * (R.length > 1 ? i / (R.length - 1) : 0.4);
      if (there) { G[p.id] = { x: X(48.5) }; return; }
      if (feet(p) <= X(6) && p.ground && base(p) !== raft) { G[p.id] = { x: X(38.6) }; return; }
      const gap = hinder.a - p.x - p.w;
      if (p.x < hinder.b && raft.x + raft.w > hinder.b + 40 && gap < 46 && gap > -70) { G[p.id] = { x: hinder.b + 24, tol: 2, jump: true }; return; }
      G[p.id] = { x: p.x >= hinder.b ? Math.max(cx(p), hinder.b + 24) : Math.min(slot, hinder.a - 20), tol: 5 };
      if (home && cx(p) > raft.x + 18) G[p.id] = { x: slot, tol: 4 };
      if (home && !byF && ps.length > 1 && i >= R.length - (m - N.length)) G[p.id] = { x: X(24) };
    });
    if (N.length && !wait) {
      const hold = byF ? [] : slots(M, 'n', [23.1, 20.7, 18.3].slice(0, m).map(X), [...N].sort((p, q) => p.x - q.x)), go = without(N, hold);
      for (const [p, x] of hold) G[p.id] = go.length ? { x: x - 46, tol: 4 } : up(p, x);
      go.sort((p, q) => q.x - p.x).forEach((p, i) => { G[p.id] = { x: home ? Math.max(raft.x + 24, raft.x + raft.w - 24 - 40 * (i + R.length)) : X(26.4) - 40 * i, tol: 6 }; });
      if (ps.length === 1) N.forEach(p => { G[p.id] = { x: raft.x + 60 }; });
    } else if (N.length) N.sort((p, q) => q.x - p.x).forEach((p, i) => { G[p.id] = { x: X(26) - 36 * i, tol: 20 }; });
    if (N.length || R.length || low.length) {
      if (home) M.go = true; else if (there) M.go = false;         // står noen igjen på hinderet, må flåten innom og hente
      const press = byF && R.some(p => base(p) === raft || !p.ground || M.go) && !(N.length && !wait);
      const back = !byF && N.length + R.length > 0 && F.length + E.length + P.length >= m && !(N.length + R.length - 1 >= m);
      const hold = byF ? slots(M, 'f', [51.1, 53.5, 55.9].slice(0, m).map(X), F) : [];
      without(F, hold).sort((p, q) => q.x - p.x).forEach((p, i) => { G[p.id] = { x: X(56.4) - 40 * i, tol: 8 }; });
      for (const [p, x] of hold) G[p.id] = press ? up(p, x) : { x: x - 46, tol: 4 };
      P.forEach(p => { G[p.id] = { x: back || (!byF && cx(p) < X(63.2)) ? X(56) : X(70) }; });
      E.forEach((p, i) => { G[p.id] = back ? { x: X(56) } : { x: X(72) + 30 * i, tol: 20 }; });
      return;
    }
    // vekta
    if (F.length || P.length) {
      const K = v1.def.limit; let in1 = v1.have, in2 = v2.have;
      F.sort((p, q) => q.x - p.x).forEach((p, i) => { G[p.id] = { x: X(56.4) - 40 * i, tol: 8 }; if (!i && in1 < K && in1 - in2 < 2 && v1.y < Y + 40 && p.ground) G[p.id] = { x: X(59.4) }; });
      P.sort((p, q) => q.x - p.x).forEach((p, i) => {
        const b = base(p);
        if (b === v2 || (!p.ground && cx(p) > X(64))) G[p.id] = feet(p) - Y > 84 ? { x: cx(p) } : { x: X(70.4) };
        else if (b === v1) { const ok = in2 < K && (in2 + 1) - (in1 - 1) <= K && v1.y - v2.y < 80; if (ok) in2++; G[p.id] = ok ? { x: X(65) } : in1 - in2 > 2 && p === P[P.length - 1] ? { x: X(56) } : { x: X(61.8) - 40 * i, tol: 6 }; }
        else G[p.id] = { x: (lastX.get(p) ?? 0) < X(58) ? X(59.4) : X(65) };
      });
      E.sort((p, q) => q.x - p.x).forEach((p, i) => { G[p.id] = { x: X(75) - 24 * i, tol: 14 }; });
      return;
    }
    // kjøkkenet
    if (s.door.open) return finish(s, G, ps);
    const h = ps.find(p => p.hasKey), isle = E.filter(p => cx(p) > X(79) && feet(p) > X(4));
    if (!h) { const r = E.find(p => p.id === M.run); if (!r || (isle.length && !isle.includes(r))) M.run = (isle.sort((p, q) => q.x - p.x)[0] || near(E.filter(p => feet(p) > X(5.1)), X(72))[0] || E[0]).id; } else M.run = h.id;
    const run = E.find(p => p.id === M.run), rest = E.filter(p => p !== run), goal = h ? s.door.x + 30 : X(104);
    if (run) {
      if (feet(run) <= X(5.1)) G[run.id] = { x: X(73) };
      else G[run.id] = { x: goal, tol: 1 };
      for (const p of rest) if (isle.includes(p)) G[p.id] = { x: X(72), reckless: true };
      const crew = rest.filter(p => !isle.includes(p)), each = [0, 1, 2].map(i => obj(s, 's' + i).need), sx = [[80, 82, 84], [87, 89, 91], [94, 96, 98]].map(r => r.map(X));
      const rx = lastX.get(run) ?? cx(run), dir = Math.sign(goal - rx), seg = [[79, 85], [87, 93], [95, 101]];
      let order = dir > 0 ? [0, 1, 2].filter(i => rx < X(seg[i][1]) + 6) : [2, 1, 0].filter(i => rx > X(seg[i][0]) - 6);
      order = [...order, ...[0, 1, 2].filter(i => !order.includes(i))];
      if (each[0] + each[1] + each[2] <= crew.length) order = [0, 1, 2];
      const want = order.flatMap(i => sx[i].slice(0, each[i])).slice(0, crew.length);
      if (M.want !== want.join()) M.w = null;     // nye broer trengs: fordel på nytt
      M.want = want.join();
      const pos = slots(M, 'w', want, crew);
      without(crew, pos).forEach((p, i) => { G[p.id] = { x: X(74) - 30 * i, tol: 10 }; });
      const mid = pos.map(q => q[0]).filter(p => p.sup?.kind === 'thin' || (!p.ground && feet(p) <= X(5) && cx(p) < X(79))), first = near(mid, X(78.4))[0];
      for (const [p, x] of pos) G[p.id] = feet(p) <= X(3) ? { x, tol: 6 } : p === first ? (!p.ground && feet(p) < X(3.2) ? { x: X(80) } : { x: X(78.35), tol: 3, jump: true })
        : mid.includes(p) ? { x: X(76.6), tol: 6 } : first && cx(first) < X(77.6) ? { x: X(74.4), tol: 60 } : { x: X(75.9), tol: 8, jump: true };
    }
  },
];

const prev = new WeakMap();
// Brett 4: over spalta mellom kaka og muren må man hoppe, og falt man ned i den, må man opp på kaka igjen
function spalte(s, G, inp) {
  const k = obj(s, 'k3');
  if (k.x === 86 * T && s.key?.holder !== null) for (const p of live(s)) {
    if (!(G[p.id]?.x > 90 * T)) continue;
    if (cx(p) > 89 * T && cx(p) < 90 * T && feet(p) > 9 * T) inp[p.id] = { left: true, jump: p.ground && !p.held };
    else if (p.sup && feet(p) <= 9 * T && cx(p) > 88 * T && cx(p) < 90 * T && inp[p.id].right) inp[p.id].jump = !p.held;
  }
}
function botInputs(s, mem) {
  const G = {}, inp = {};
  for (const p of live(s)) if (p.sup) { last.set(p, p.sup); lastX.set(p, cx(p)); }
  for (const o of s.objects) if (o.type === 'mover') { const q = prev.get(o); if (q !== undefined && o.x !== q) o.v = Math.sign(o.x - q); prev.set(o, o.x); }
  plans[s.level](s, G, mem.plan ||= {});
  for (const p of live(s)) if (G[p.id]) inp[p.id] = nav(s, p, G[p.id], mem);
  if (s.level === 3) spalte(s, G, inp);
  return inp;
}

function play(s, { max = 5 * 3600, check = true, where = '', each } = {}) {
  const mem = {}, t0 = s.tick;
  while (s.status !== 'won' && s.tick - t0 < max) {
    step(s, botInputs(s, mem));
    if (check) invariants(s, where);
    if (each) each(s);
  }
  return s.status === 'won' ? Math.max(1, s.tick - t0) : 0;
}
const where = s => live(s).map(p => `${p.id}@${(cx(p) / T).toFixed(1)},${(feet(p) / T).toFixed(1)}${p.hasKey ? '*' : ''}`).join(' ') + ' | ' + s.objects.filter(o => o.type !== 'button').map(o => `${o.id}:${o.have}/${o.need}${o.on ? '+' : ''}@${(o.x / T).toFixed(1)}`).join(' ');

function rng(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function randomInputs(s, r, hold) {
  const inp = {};
  for (const p of s.players) {
    const h = hold[p.id] ||= { t: 0, d: 0 };
    if (h.t-- <= 0) { h.t = 5 + r() * 90 | 0; h.d = r() < 0.45 ? 1 : r() < 0.6 ? -1 : 0; }
    inp[p.id] = { left: h.d < 0, right: h.d > 0, jump: r() < 0.3 };
  }
  return inp;
}
export { createState, step, play, plans, botInputs, where, mk, invariants, randomInputs, rng, nav };

// ---------- testene ----------
const tests = {
  bots(L, N) {
    const rows = [];
    for (let l = 0; l < LEVELS.length; l++) for (const n of [2, 3, 4, 5, 6, 7, 8, 9, 10, 1]) {
      if ((L && l !== L - 1) || (N && n !== +N)) continue;
      const s = createState(l, mk(n)), t = play(s, { where: `brett ${l + 1} n=${n}` });
      rows.push([l + 1, n, t ? (t / 60).toFixed(0) + ' s' : 'IKKE LØST ' + where(s)]);
    }
    for (let l = 1; l <= LEVELS.length; l++) { const r = rows.filter(q => q[0] === l); if (r.length) console.log(`  brett ${l}: ` + r.map(q => `n=${q[1]} ${q[2]}`).join('   ')); }
    ok(rows.every(r => !r[2].startsWith('IKKE')), 'et brett ble ikke løst');
    return `${rows.length} spill vunnet`;
  },

  fysikk() {
    const idle = {}, all = (s, i) => Object.fromEntries(s.players.map(p => [p.id, i]));
    const at = (p, x, feetY) => { p.x = Math.round(x * T) - 18; p.y = Math.round(feetY * T) - 40; p.vx = p.vy = 0; };
    // Et tårn på 10 settes opp for hånd (bare i denne testen flyttes noen), og bæres gjennom brettet.
    const tower = (level, x, y, n) => { const s = createState(level, mk(n)); s.players.forEach((p, i) => { p.x = x; p.y = y - 40 * (i + 1); }); return s; };
    let s = tower(1, 200, 440, 10);
    for (let i = 0; i < 30; i++) step(s, idle);
    const bottom = s.players[0], still = s.players.map(p => p.x + ',' + p.y).join();
    for (let i = 0; i < 300; i++) { step(s, idle); ok(s.players.map(p => p.x + ',' + p.y).join() === still, 'tårnet skjelver i ro'); ok(s.players.every(p => p.ground), 'ground blinker'); }
    for (let i = 0; i < 480; i++) {
      step(s, { p0: { [i % 80 < 40 ? 'right' : 'left']: true } }); invariants(s, 'bære');
      s.players.forEach((p, k) => ok(p.x === bottom.x && p.y === bottom.y - 40 * k && p.ground, `tårnet glir t${i} etasje ${k}: ${p.x - bottom.x},${p.y - bottom.y}`));
    }
    let top = 0;
    for (let i = 0; i < 90; i++) { step(s, { p0: { jump: i === 5 } }); s.players.forEach((p, k) => ok(p.y === bottom.y - 40 * k, 'tårnet deler seg når den nederste hopper')); top = Math.max(top, 400 - bottom.y); }
    ok(top > 44 && top < 60, 'hopp under last ' + top);
    // Hopphøyde alene: over 2 ruter, ikke 3
    s = createState(0, mk(1)); step(s, idle);
    top = 0; const y0 = s.players[0].y;
    for (let i = 0; i < 80; i++) { step(s, { p0: { jump: true } }); top = Math.max(top, y0 - s.players[0].y); }
    ok(top >= 90 && top < 110, 'hopphøyde ' + top); ok(s.players[0].ground, 'holdt hopp skal ikke gjenta seg');
    // Fall fra stor høyde i full fart gjennom en tynn plattform? Nei.
    for (let dy = 0; dy < 40; dy++) { s = createState(0, mk(1)); const p = s.players[0]; p.x = 30 * T; p.y = -3000 - dy; for (let i = 0; i < 600; i++) step(s, idle); ok(feet(p) === 9 * T, 'falt gjennom plattformen'); }
    // Porten lukker seg ikke på noen, og tåler at foten letter et øyeblikk
    s = createState(3, mk(2)); let [a, b] = s.players; at(a, 31, 9); at(b, 53.5, 11);
    s.objects.find(o => o.id === 'g2').on = true;
    for (let i = 0; i < 60; i++) { step(s, idle); invariants(s, 'port'); }
    ok(obj(s, 'g2').on && obj(s, 'g2').have === 1, 'porten åpen mens noen holder');
    for (let i = 0; i < 60; i++) { step(s, { p0: { left: true } }); invariants(s, 'port'); }
    ok(obj(s, 'g2').on && obj(s, 'g2').have === 0, 'porten venter på den som står i åpningen');
    for (let i = 0; i < 30; i++) { step(s, { p1: { right: true } }); invariants(s, 'port'); }
    ok(!obj(s, 'g2').on, 'porten lukkes når det er fritt');
    // Broa finnes bare mens knappen holdes, tåler et lite hopp, og blir aldri til oppå noen
    s = createState(2, mk(3)); [a, b] = s.players; at(a, 12, 11); at(b, 18, 9); at(s.players[2], 5, 11); step(s, idle);
    for (let i = 0; i < 60; i++) step(s, idle);
    ok(feet(b) === 11 * T && b.deaths === 0, 'broa bar ikke');
    for (let i = 0; i < 20; i++) { step(s, { p0: { right: true } }); if (!obj(s, 'n0').on) break; }
    for (let i = 0; i < 12; i++) step(s, idle);
    ok(feet(b) === 11 * T, 'broa forsvant på et øyeblikk');
    for (let i = 0; i < 60; i++) { step(s, idle); invariants(s, 'bro'); }
    ok(b.deaths === 1 && s.deathsTotal === 1, 'broa skulle vært borte');
    // Den grønne knappen slipper fram en etternøler, helt fra start, uten at noen må gå tilbake
    for (const n of [2, 3, 7, 10]) {
      s = createState(2, mk(n)); s.players.forEach((p, i) => { if (i) at(p, 76 + i * 0.95, 11); });
      const front = s.players[n - 1].id;
      for (let i = 0; i < 200 && !obj(s, 'fri').latched; i++) step(s, { [front]: { right: true } });
      ok(obj(s, 'fri').latched, 'nådde ikke den grønne knappen');
      for (let i = 0; i < 300 && s.players[0].x < 24 * T; i++) { step(s, { p0: { right: true } }); invariants(s, 'etternøler'); }
      ok(s.players[0].x >= 24 * T && s.players[0].deaths === 0, 'etternøleren ble stående igjen, n=' + n);
    }
    // Fallemmen er trygg til noen tråkker på den rosa knappen
    s = createState(2, mk(3)); [a, b] = s.players; at(a, 37.5, 11); at(b, 40, 11); at(s.players[2], 34, 11);
    for (let i = 0; i < 60; i++) step(s, idle);
    ok(feet(a) === 11 * T, 'lemmen skal bære');
    for (let i = 0; i < 60; i++) { step(s, { p1: { right: i < 30 } }); invariants(s, 'lem'); }
    ok(a.deaths === 1, 'lemmen skulle åpnet seg');
    // Heisen stopper hvis stabelen treffer taket, i stedet for å klemme
    s = tower(4, 13 * T, 480, 6); s.full.push({ x: 0, y: 160, w: 17 * T, h: 20, kind: 'brick' });
    for (let i = 0; i < 400; i++) { step(s, idle); invariants(s, 'heis'); }
    ok(obj(s, 'heis').y > 280 && s.players[5].y === 180, 'heisen skulle stoppe i taket ' + obj(s, 'heis').y);
    // Klossen: for få klarer den ikke, nok klarer den, og den klemmer ingen mot veggen
    for (const n of [6, 10]) {
      s = createState(3, mk(n)); const k = obj(s, 'k1'), x0 = k.x;
      for (let i = 0; i < 200; i++) { step(s, { ['p' + (n - 1)]: { right: true } }); invariants(s, 'kloss'); }
      ok(k.x === x0 && k.need === (n === 6 ? 5 : 8), `én alene flyttet klossen, eller feil krav ${k.need}`);
      for (let i = 0; i < 60; i++) step(s, all(s, { left: true }));
      for (let i = 0; i < 1500 && k.x < 23 * T; i++) { step(s, all(s, { right: true })); invariants(s, 'kloss'); }
      ok(k.x === 23 * T, n + ' klarte ikke klossen ' + k.x);
    }
    // På en flåte i fart: ingen glir av, og den som hopper, lander der den hoppet
    s = createState(1, mk(2)); [a, b] = s.players; const m = obj(s, 'rb'); a.x = m.x + 60; a.y = m.y - 40; b.x = a.x; b.y = a.y - 40; step(s, idle);
    const off = a.x - m.x;
    for (let i = 0; i < 1200; i++) { step(s, idle); ok(a.x - m.x === off && a.y === m.y - 40 && b.x === a.x && b.y === a.y - 40 && a.ground && b.ground && !s.events.length, 'gled på flåten'); }
    while (!(m.x > 70 * T && m.go > 0 && m.x < 74 * T)) step(s, idle);
    for (let i = 0; i < 50; i++) step(s, { p1: { jump: i === 2 } });
    ok(b.ground && Math.abs(b.x - a.x) <= 3, 'hoppet av flåten ble skjevt ' + (b.x - a.x));
    // Dyttes kaka av nok folk mens en annen står i veien, sier bildet hvem det er, og bare så lenge det gjelder
    s = createState(3, mk(10)); { const k = obj(s, 'k1'), idler = s.players[9], shown = () => snapshot(s).objects.find(o => o.id === 'k1').stop;
      at(idler, 20, 11); ok(shown() === '', 'ingen er i veien ennå');
      const push = more => Object.fromEntries(s.players.slice(0, 9).map(p => [p.id, { right: true }]).concat([['p9', more]]));
      for (let i = 0; i < 900; i++) { step(s, push({})); invariants(s, 'i veien'); ok(shown() === '' || shown() === 'p9', 'feil person: ' + shown()); }
      ok(k.x + k.w === idler.x && k.have >= k.need && shown() === 'p9', `kaka står, men ingen får vite hvorfor: ${k.x} ${k.have}/${k.need} "${shown()}"`);
      let still = 0; for (let i = 0; i < 40; i++) { step(s, push({ right: true })); if (shown()) still++; }
      ok(still < 6, 'beskjeden henger igjen'); }
    // Brett 1, det første hullet: den som bare går rett fram, lander etter trappa med god tid til å se det
    s = createState(0, mk(2)); [a, b] = s.players; at(b, 2, 11); at(a, 15, 9); let landed = 0, edge = 0;
    while (!a.deaths && s.tick < 600) { const was = a.ground; step(s, { p0: { right: true } }); if (a.ground && !was && feet(a) === 11 * T) landed = s.tick; if (landed && a.sup) edge = s.tick; }
    ok(landed && edge - landed >= 36, `bare ${edge - landed} tikk fra man lander til kanten`);
    // Vekta: tre på én side går bra for sju, fire havner i sjokoladen
    for (const k of [3, 4]) {
      s = createState(4, mk(7)); s.players.forEach((p, i) => at(p, i < k ? 58.6 + i * 1.05 : 48 + i, i < k ? 6.9 : 7));
      for (let i = 0; i < 400; i++) { step(s, idle); invariants(s, 'vekt'); }
      ok(s.deathsTotal === (k === 3 ? 0 : 4), `${k} på vekta ga ${s.deathsTotal} fall`);
    }
    return 'tårn på 10, port, bro, fallem, heis, kloss, flåte, vekt';
  },

  dod() {
    const idle = {}, sum = s => s.players.reduce((a, p) => a + p.deaths, 0);
    const run = (s, ticks, f) => { let falls = 0; for (let i = 0; i < ticks; i++) { step(s, f(i)); falls += s.events.filter(e => e.type === 'fall').length; invariants(s, 'død'); } return falls; };
    // Ett fall er ett fall, også om man blir stående lenge etterpå
    let s = createState(2, mk(3));
    let f = run(s, 260, i => ({ p1: { right: i < 160 } }));
    ok(f === 1 && s.players[1].deaths === 1 && s.deathsTotal === 1 && s.deathsLevel === 1 && sum(s) === 1, `ett fall ga ${s.players[1].deaths}/${s.deathsTotal}, ${f} hendelser`);
    ok(run(s, 300, () => idle) === 0 && s.deathsTotal === 1, 'fallet telte flere ganger');
    // Et helt tårn i sjokoladen: ett fall hver
    s = createState(2, mk(5)); s.players.forEach((p, i) => { p.x = 480; p.y = 440 - 40 * (i + 1); });
    f = run(s, 240, i => ({ p0: { right: i < 60 } }));
    ok(f === 5 && s.players.every(p => p.deaths === 1) && s.deathsTotal === 5, `tårnet ga ${s.players.map(p => p.deaths)}`);
    // Ti stykker løper utfor igjen og igjen og starter oppå hverandre
    for (const [l, dir] of [[0, 'right'], [2, 'right'], [4, 'right']]) {
      s = createState(l, mk(10)); f = run(s, 3000, i => Object.fromEntries(s.players.map((p, k) => [p.id, { [dir]: true, jump: (i + k * 7) % 50 < 5 && l === 0 }])));
      ok(f === s.deathsTotal && f === sum(s) && f === s.deathsLevel, `brett ${l + 1}: ${f} hendelser, ${s.deathsTotal} totalt, ${sum(s)} i sum`);
      if (l === 2) ok(f > 40, 'forventet mange fall, fikk ' + f);
    }
    // Går og kommer tilbake: egne tall følger med, summen for gruppa mister ingen og teller ingen to ganger
    s = createState(2, mk(3)); run(s, 700, i => Object.fromEntries(s.players.map(p => [p.id, { right: i < 200 || (i > 300 && i < 520) }])));
    const d1 = s.players[1].deaths, tot = s.deathsTotal; ok(d1 >= 1 && tot >= 2, 'oppsett ' + d1 + ' ' + tot);
    removePlayer(s, 'p1'); ok(s.deathsTotal === tot && sum(s) === tot - d1, 'summen skal huske den som gikk');
    addPlayer(s, { id: 'p1', name: 'Tilbake', char: 1 }); ok(s.players.find(p => p.id === 'p1').deaths === d1 && s.deathsTotal === tot, 'den som kom tilbake, mistet tallet sitt');
    removePlayer(s, 'p1'); addPlayer(s, { id: 'p1', name: 'Tilbake', char: 1, deaths: d1 }); ok(s.players.find(p => p.id === 'p1').deaths === d1 && s.deathsTotal === tot, 'dobbelt telling ved retur');
    addPlayer(s, { id: 'ny', name: 'Ny', char: 4 }); ok(s.players.find(p => p.id === 'ny').deaths === 0, 'nye starter på null');
    // Neste brett, omstart og nytt spill
    removePlayer(s, 'p1');
    const carry = s.players.map(({ id, name, char, deaths }) => ({ id, name, char, deaths }));
    let t = createState(3, carry, { deathsTotal: s.deathsTotal });
    ok(t.deathsTotal === tot && t.deathsLevel === 0 && t.players.every((p, i) => p.deaths === carry[i].deaths), 'tallene fulgte ikke med til neste brett');
    addPlayer(t, { id: 'p1', name: 'Tilbake', char: 1, deaths: d1 }); ok(t.deathsTotal === tot, 'retur på neste brett telte dobbelt');
    t = createState(3, carry); ok(t.deathsTotal === carry.reduce((a, p) => a + p.deaths, 0), 'uten sum brukes spillernes tall');
    t = createState(0, mk(3)); ok(t.deathsTotal === 0 && t.players.every(p => p.deaths === 0), 'nytt spill skal være på null');
    t = createState(0, [{ id: 'a', name: 'A', char: 0, deaths: 'x' }, { id: 'b', name: 'B', char: 0, deaths: -3 }]); ok(t.deathsTotal === 0, 'rart tall slapp inn');
    // Gjennom alle fem brettene med en som roter det til
    let players = mk(7), total = 0, seen = 0; const r = rng(3);
    for (let l = 0; l < LEVELS.length; l++) {
      s = createState(l, players, { deathsTotal: total }); const hold = {};
      seen += run(s, 900, () => randomInputs(s, r, hold));
      play(s, { each: q => { seen += q.events.filter(e => e.type === 'fall').length; } });
      const q = JSON.parse(JSON.stringify(snapshot(s)));
      ok(q.deathsTotal === seen && q.players.reduce((a, p) => a + p.deaths, 0) === seen && q.deathsLevel === seen - total, `brett ${l + 1}: ${q.deathsTotal} mot ${seen} sett`);
      total = q.deathsTotal; players = q.players.map(({ id, name, char, deaths }) => ({ id, name, char, deaths }));
    }
    return `ett fall = én, tårn, trengsel, folk som går og kommer; ${total} fall gjennom fem brett stemmer overalt`;
  },

  nokkel() {
    // Den som har nøkkelen faller: bare den starter på nytt, og nøkkelen er tilbake på plassen sin.
    let s = createState(4, mk(4)), done = false, mem = {}, held = 0;
    for (let i = 0; i < 12000 && !done; i++) {
      const h = s.players.find(p => p.hasKey);
      // kokkene går fra knappene så snart nøkkelen er tatt, og den som bærer den, går rett ut
      const inp = h ? Object.fromEntries(s.players.map(p => [p.id, { left: p === h ? held > 100 : held < 20 }])) : botInputs(s, mem);
      if (h) held++;
      step(s, inp); invariants(s, 'nøkkel');
      if (h && !h.hasKey && !s.door.open) {
        done = true;
        ok(s.events.filter(e => e.type === 'fall').length === 1 && h.deaths >= 1, 'ett fall skulle meldes');
        ok(s.key.holder === null && s.key.x === s.keyHome.x && s.key.y === s.keyHome.y, 'nøkkelen er ikke tilbake');
        ok(h.cp === 3 && feet(h) <= 7 * T, 'holderen skal stå ved siste trygge sted');
        ok(s.players.filter(p => p !== h).every(p => cx(p) > 74 * T), 'andre ble flyttet');
      }
    }
    ok(done, 'fikk aldri testet fallet'); ok(play(s, { where: 'etter fall' }), 'uløselig etter fall: ' + where(s));
    // Den som har nøkkelen går fra spillet, på hvert brett
    let c = 0;
    for (let l = 0; l < 5; l++) for (const n of [2, 3, 6, 10]) {
      s = createState(l, mk(n)); mem = {};
      for (let i = 0; i < 18000 && !s.players.some(p => p.hasKey); i++) step(s, botInputs(s, mem));
      for (let i = 0; i < 20; i++) step(s, botInputs(s, mem));
      const h = s.players.find(p => p.hasKey); ok(h, `ingen fikk nøkkelen brett ${l + 1} n=${n} ` + where(s));
      removePlayer(s, h.id); invariants(s, 'holder borte');
      ok(s.key.holder === null && s.key.x === s.keyHome.x, 'nøkkelen forsvant med spilleren');
      ok(play(s, { where: `holder borte brett ${l + 1} n=${n}` }), `uløselig etter at holderen gikk, brett ${l + 1} n=${n}: ` + where(s)); c++;
    }
    // Glemt nøkkel på brett 4: kaka står ved muren og sperrer rommet, og noen må ned bak den
    s = createState(3, mk(3)); mem = {};
    s.players.forEach((p, i) => { p.x = (68 + i * 2) * T; p.y = 400; p.cp = 2; });
    const k2 = obj(s, 'k2'), k3 = obj(s, 'k3'); k2.x = 60 * T; k2.y = 11 * T; k3.x = 86 * T;
    ok(play(s, { where: 'glemt nøkkel' }), 'uløselig når kaka står i veien for nøkkelen: ' + where(s));
    // Brett 1 skal lære folk å stå på hverandre: den som hopper alene, når aldri nøkkelen, fra stående eller i fart.
    for (const n of [2, 10]) {
      let friend = 0;
      for (let x = 26 * T; x < 34 * T; x += 9) for (const run of [0, 1, -1]) {
        s = createState(0, mk(n)); let [p, q] = s.players; p.x = x; p.y = 400;
        for (let i = 0; i < 90; i++) step(s, { p0: { jump: i > 2 && i < 40, right: run > 0, left: run < 0 } });
        ok(s.key.holder === null, `én alene tok nøkkelen på brett 1, n=${n} x=${x} fart=${run}`);
        if (run) continue;
        s = createState(0, mk(n)); [p, q] = s.players; q.x = p.x = x; q.y = 400; p.y = 360;
        for (let i = 0; i < 90; i++) step(s, { p0: { jump: i > 2 && i < 40 } });
        if (s.key.holder === 'p0') friend++;
      }
      ok(friend >= 6, `fra hodet til en venn er nøkkelen for vanskelig å nå: ${friend} plasser`);
    }
    return `fall + ${c} avganger + glemt nøkkel + ingen når nøkkelen på brett 1 alene`;
  },

  folk(L, seeds = 2) {
    // Noen går og noen kommer på tilfeldige tidspunkt, og brettet skal fortsatt kunne vinnes.
    let c = 0; const bad = [];
    for (let l = 0; l < 5; l++) { if (L && l !== L - 1) continue;
      for (const n of [2, 3, 4, 5, 7, 10]) for (let seed = 1; seed <= seeds; seed++) {
        const r = rng(seed * 1000 + l * 10 + n), s = createState(l, mk(n)), mem = {}; let next = 100 + r() * 700 | 0, acts = 3, id = 10; const log = [];
        for (let i = 0; i < 24000 && s.status !== 'won'; i++) {
          step(s, botInputs(s, mem)); invariants(s, `folk brett ${l + 1} n=${n} frø ${seed}`);
          if (i === next && acts-- > 0 && s.status !== 'won') {
            next += 60 + r() * 500 | 0;
            if ((r() < 0.5 && s.players.length < 10) || s.players.length < 2) { addPlayer(s, { id: 'p' + id++, name: 'Ny', char: 3 }); log.push('+' + s.players.length); }
            else { removePlayer(s, s.players[r() * s.players.length | 0].id); log.push('-' + s.players.length); }
            invariants(s, 'rett etter bytte');
          }
        }
        c++; if (s.status !== 'won') bad.push(`brett ${l + 1} n=${n} frø ${seed} [${log}] ${where(s)}`);
      } }
    ok(!bad.length, bad.length + ' av ' + c + ' uløst\n  ' + bad.slice(0, 6).join('\n  '));
    return `${c} spill med folk som går og kommer, alle vunnet`;
  },

  fuzz(L, seeds = 2, ticks = 3600) {
    // Ett minutt med tilfeldig knappetrykking, deretter må robotene kunne vinne fra der man havnet.
    let c = 0; const bad = [];
    for (let l = 0; l < 5; l++) { if (L && l !== L - 1) continue;
      for (const n of [2, 3, 4, 5, 7, 10]) for (let seed = 1; seed <= seeds; seed++) {
        const r = rng(seed * 7919 + l * 31 + n), s = createState(l, mk(n)), hold = {}, w = `fuzz brett ${l + 1} n=${n} frø ${seed}`;
        for (let i = 0; i < ticks; i++) { step(s, randomInputs(s, r, hold)); invariants(s, w); }
        c++; const from = where(s);
        if (!play(s, { where: w })) bad.push(`${w}\n    fra ${from}\n    til ${where(s)}`);
      } }
    ok(!bad.length, bad.length + ' av ' + c + ' uløst\n  ' + bad.slice(0, 6).join('\n  '));
    return `${c} x ${ticks} tilfeldige tikk, så vunnet derfra`;
  },

  kaos(L, seeds = 1) {
    // Robotene spiller til et tilfeldig sted i brettet, så går alt i stykker i noen sekunder (folk løper vilt,
    // står stille eller går fra spillet), og derfra må det fortsatt kunne vinnes. Finner fastlåste situasjoner langt ute.
    let c = 0; const bad = [];
    for (let l = 0; l < 5; l++) { if (L && l !== L - 1) continue;
      for (const n of [2, 3, 4, 5, 6, 7, 8, 9, 10]) {
        const full = play(createState(l, mk(n)), { check: false });
        for (let seed = 1; seed <= seeds; seed++) {
          const r = rng(seed * 104729 + l * 131 + n), s = createState(l, mk(n)), mem = {}, hold = {}, w = `kaos brett ${l + 1} n=${n} frø ${seed}`;
          const cut = full * (0.1 + 0.85 * r()) | 0;
          for (let i = 0; i < cut; i++) step(s, botInputs(s, mem));
          if (r() < 0.3 && s.players.length > 2) removePlayer(s, s.players[r() * s.players.length | 0].id);
          const wild = s.players.filter(() => r() < 0.6).map(p => p.id), t = 120 + r() * 900 | 0;
          for (let i = 0; i < t; i++) { const inp = randomInputs(s, r, hold); for (const p of s.players) if (!wild.includes(p.id)) delete inp[p.id]; step(s, inp); invariants(s, w); }
          c++; const from = where(s);
          if (s.status !== 'won' && !play(s, { where: w })) bad.push(`${w}\n    fra ${from}\n    til ${where(s)}`);
        }
      } }
    ok(!bad.length, bad.length + ' av ' + c + ' uløst\n  ' + bad.slice(0, 6).join('\n  '));
    return `${c} avbrutte spill, alle vunnet etterpå`;
  },

  solo() {
    // «Øv alene»: én person styrer to figurer på tur. Bare én får inndata om gangen, den andre står stille.
    const t = [];
    for (let l = 0; l < 5; l++) {
      const s = createState(l, mk(2), { solo: true }), mem = {}; let who = 0, still = 0, since = 0;
      while (s.status !== 'won' && s.tick < 36000) {
        const inp = botInputs(s, mem), p = s.players[who], i = inp[p.id];
        still = i && (i.left || i.right || i.jump) ? 0 : still + 1; since++;
        if (p.done || (p.ground && (still > 12 || since > 240))) { who = 1 - who; still = since = 0; }
        step(s, { [s.players[who].id]: inp[s.players[who].id] }); invariants(s, 'solo');
      }
      ok(s.status === 'won', `brett ${l + 1} kan ikke øves alene: ${where(s)}`); t.push((s.tick / 60).toFixed(0));
    }
    return `alle brett vunnet av én som styrer to på tur, ${t.join(' ')} s`;
  },

  bilde() {
    const out = [], slow = [];
    for (let l = 0; l < 5; l++) {
      const s = createState(l, mk(10)), mem = {}; let max = 0, lean = 0, us = 0;
      while (s.status !== 'won' && s.tick < 18000) {
        const inp = botInputs(s, mem), t = performance.now(); step(s, inp); us += performance.now() - t;
        const q = snapshot(s), j = JSON.stringify(q);
        ok(JSON.stringify(JSON.parse(j)) === j && !j.includes('null,"y"'), 'ikke JSON-trygt');
        max = Math.max(max, j.length); lean = Math.max(lean, JSON.stringify({ ...q, solids: undefined }).length);
      }
      const q = snapshot(s); ok(q.status === 'won' && q.players.every(p => p.done), 'sluttbildet');
      for (const k of ['tick', 'level', 'status', 'width', 'height', 'solids', 'players', 'objects', 'key', 'door', 'events', 'deathsTotal']) ok(k in q, 'mangler ' + k);
      ok(q.players.every(p => Number.isInteger(p.deaths)), 'deaths mangler');
      ok(q.events.some(e => e.type === 'win'), 'win-hendelsen skal være i siste tikk');
      out.push(`${max}/${lean}`); slow.push((us / s.tick * 1000).toFixed(0));
    }
    // Samme inndata gir samme spill
    const run = () => { const s = createState(4, mk(10)), r = rng(5), h = {}; for (let i = 0; i < 3000; i++) step(s, randomInputs(s, r, h)); return JSON.stringify(snapshot(s)); };
    ok(run() === run(), 'ikke deterministisk');
    return `10 spillere, brett 1-5: største bilde i byte med/uten solids ${out.join(' ')}; µs per tikk ${slow.join(' ')}`;
  },
};

const isMain = process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop());
if (isMain) {
  const [only, ...rest] = process.argv.slice(2);
  let bad = 0;
  for (const [name, f] of Object.entries(tests)) {
    if (only && name !== only) continue;
    const t = Date.now();
    try { console.log(`OK   ${name}: ${f(...rest) || ''} (${Date.now() - t} ms)`); }
    catch (e) { bad++; console.log(`FEIL ${name}: ${e instanceof Fail ? e.message : e.stack}`); }
  }
  process.exit(bad ? 1 : 0);
}
