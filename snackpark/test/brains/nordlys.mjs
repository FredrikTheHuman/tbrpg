// Hjernen til brett 23. Hver våken får én av disse oppgavene, etter hvor den er: over gapet, opp stigen eller broa til resten, klatre på hverandres bånd,
// holde en stjerne, lage en regnbue eller gå på den, og hoppe gjennom den store stjerna.
import { present, awake } from '../../js/folk.js';
import { live } from '../bots2.mjs';
import { climb, stroll, overHeads, X, Y } from '../sky-ting.mjs';
const T = 40, F = 57;
const band = (s, seat) => s.objects.filter(o => o.type === 'band' && +o.id.slice(1) >> 1 === seat && o.st === 2).sort((a, b) => b.m.ord - a.m.ord)[0];
const obj = (s, id) => s.objects.find(o => o.id === id), mid = q => (q.x + q.w / 2) / T, top = q => q.y / T;
// Hvilken hvileplass er p på (eller over)?
function zone(s, p, R) {
  const x = X(p), y = Y(p); if (x < 44 && y > 46.2 || (x < 42.3 && y > 41.3)) { let j = 1; for (let k = 2; k < 5; k++) if (y < top(R[k]) + 0.2 && x > 21) j = k; return j; }
  if (y > 31.2) return x < 42.3 ? 5 : x < 62.5 ? 6 : 7;
  if (y > 23.4) return x > 77 ? 8 : 9;
  if (y < 23.4 && x > 77.5) return 8;                                       // på den lille skya
  let j = 9; for (let k = 10; k < 13; k++) if (y < top(R[k]) + 0.2) j = k; return j;
}
// Alle trinn p kan stå på og hoppe fra: båndene til de andre (og dine egne, om du er alene våken)
const steps = (s, p, lone) => s.objects.filter(o => o.type === 'band' && o.st === 2 && (lone || +o.id.slice(1) >> 1 !== p.seat)).flatMap(o => o.steps);
// Opp mot et sted på båndene: til neste trinn, eller hopp når det ikke er flere. near(q): trinnene som er på veien
function ascend(s, M, p, x, list) {
  const up = list.filter(q => top(q) < Y(p) - 0.3 && top(q) > Y(p) - 2.15 && Math.abs(mid(q) - X(p)) < 2.6).sort((a, b) => a.y - b.y)[0], K = M.asc ||= {};
  if (p.ground) K[p.id] = up ? { x: mid(up), y: top(up) } : { x, y: -1 };
  const g = K[p.id] || { x, y: -1 }, d = Math.abs(X(p) - g.x), far = p.ground && g.y > 0 && Y(p) - g.y > 1 && d < 0.5 && !lonely(s) && false;
  void far; return stroll(p, g.x, p.ground ? d < (g.y > 0 ? 1.5 : 0.3) && !p.held : true, 0.2);
}
const lonely = s => live(s).filter(p => present(p) && awake(s, p)).length === 1;

export default (s, M) => {
  const G = {}, ps = live(s).filter(p => present(p) && awake(s, p)), R = s.objects.filter(o => o.type === 'hvile'), far = s.solids[1].x / T, lone = ps.length < 2 && !s.solo, own = lone || !!s.help && ps.length < 4, d = s.door, zz = obj(s, 'zz').m;
  const isWest = p => X(p) < far && Y(p) > 50, west = ps.filter(isWest), east = ps.filter(p => !isWest(p)); M.b ||= {}; M.leg ||= {};
  // 1: gapet
  M.over1 = '';
  if (west.length) {
    const dir = east.length && west.length < 2 ? -1 : 1, A = dir < 0 ? east.find(p => Y(p) > F - 0.1) : west.find(p => p.id === M.A && (M.b.out || band(s, p.seat)?.steps.length > 3)) || west.slice().sort((a, b) => X(b) - X(a))[0], B = west.filter(p => p !== A).sort((a, b) => X(b) - X(a)); const seen = A && band(s, A.seat);
    if (dir > 0 && A) M.A = A.id;
    if (lone && west[0].away === 29 && !s.objects.some(o => o.type === 'band' && o.st)) M.early = Math.min(2.5, (M.early || 0) + 0.6);      // gikk den bare utfor kanten: hopp litt før neste gang
    if (lone) { const p = west[0], own = s.objects.filter(o => o.type === 'band' && o.st === 2).flatMap(o => o.steps), here = own.includes(p.sup); G[p.id] = { keys: { right: true, jump: (p.ground && !p.held && ((X(p) > 11.6 - (M.early || 0) && !here) || (here && !own.some(a => a.x > p.x + 12 && Math.abs(a.y - p.y - 40) < 30)))) || p.vy < 0 } }; }
    else if (!obj(s, 'k0').off) for (const p of west) { const k = obj(s, 'k0'), gap = p.ground && [12 * T, k.x + k.w].some(e => Math.abs(p.x + p.w - e) < 26); G[p.id] = { keys: { right: true, jump: gap || p.vy < 0 } }; }      // skya i gapet er der for dem som er igjen
    else if (A) {
      const o = band(s, A.seat), good = o && o.steps.length > 3 && (dir > 0 ? o.steps.some(q => q.x / T > 14.4) : o.steps.some(q => q.x / T < 16.4)) && o.steps.some(q => q.x / T > 12 && q.x / T < far), edge = dir > 0 ? 11.4 : far + 0.6; if (s.solo) M.steer = (B[0] && !M.b.out && good ? B[0] : west.length === 1 && good ? west[0] : A).id;
      if (!good && !M.b.out && dir > 0 && A.ground && X(A) > 12.4) M.b.out = 1;                       // står på båndet til en venn: hopp videre derfra
      else if (!good && !M.b.out) { M.over1 = A.id; G[A.id] = { keys: stroll(A, edge, false, 0.15) }; if (Math.abs(X(A) - edge) < 0.2 && A.ground && B.every(p => Math.abs(X(p) - X(A)) > 1)) M.b.out = 1; }
      else if (M.b.out) { M.b.out++; G[A.id] = { keys: { [dir > 0 ? 'right' : 'left']: M.b.out < 46, jump: M.b.out < 30 } }; if (M.b.out > 60 && A.ground) M.b.out = 0; }
      else G[A.id] = { keys: dir > 0 && X(A) > 9 && B.length ? {} : {} };
      if (good) for (const p of dir > 0 ? B.slice(0, 1) : west) {
        const list = o.steps.filter(q => q.y < F * T), hi = list.reduce((q, r) => (r.y < q.y ? r : q)), end = list.reduce((q, r) => (r.x > q.x ? r : q)), first = list.reduce((q, r) => (r.x < q.x ? r : q)), go = [first.x / T > 13 ? (first.x + 17) / T : (hi.x + 17) / T, (hi.x + 17) / T, (end.x + 24) / T, far + 1.5]; let l = Math.min(M.leg[p.id] || 0, 3);
        if (p.away || (p.ground && Y(p) > F - 0.05 && X(p) < 12)) l = 0; if (p.ground && Math.abs(X(p) - go[l]) < 0.3 && l < 3 && (l > 0 || Y(p) < F - 0.1)) l++; M.leg[p.id] = l;
        G[p.id] = { keys: stroll(p, go[l], (l !== 2 && X(p) > 11.2) || Math.abs(X(p) - X(A)) < 1.4, 0.15) };
      }
      for (const p of B) if (!G[p.id]) G[p.id] = { keys: stroll(p, 9.6 - B.indexOf(p) * 0.95, false, 0.3) };
    }
  }
  if (s.solo && west.length && !obj(s, 'k0').off) M.steer = west[0].id;
  const at = R.findIndex(o => o.id === s.bed), front = {}, slot = (p, a, b) => a + (b - a) * ((p.seat * 7 + 3) % 10) / 9;
  for (const p of east) {
    if (G[p.id]) continue; const j = zone(s, p, R), next = R[j + 1]; M.z = { ...M.z, [p.id]: j };
    if (west.length && j === 1 && at < 2) { G[p.id] = { keys: stroll(p, 21.5 + east.indexOf(p) * 0.95, false, 0.4) }; continue; }
    if (j === 12) { G[p.id] = { keys: stroll(p, 71.5) }; continue; }
    const st = s.objects.find(o => o.type === 'stige' && next && o.q.to === next.id);
    if (j === 5 && zz.i > 0 || j === 6 && zz.i > 1) { const k = obj(s, 'k' + (j - 4)), e = R[j].x + R[j].w, gap = p.ground && (Math.abs(p.x + p.w - e) < 26 || Math.abs(p.x + p.w - k.x - k.w) < 26); G[p.id] = { keys: { right: true, jump: gap || p.vy < 0 } }; continue; }
    if (j === 5 && zz.i < 1 || j === 6 && zz.i < 2 || j === 7 && zz.i < 3) { (front.sky ||= []).push(p); continue; }
    if (st && st.st) { const list = [...st.steps].reverse(); if (p.ground || !M.leg['m' + p.id]) M.leg['m' + p.id] = list.find(q => q.y < p.y + p.h - 2) || { x: st.x > next.x + next.w / 2 ? next.x + next.w - 70 : next.x + 10, w: 60, y: next.y }; const g = M.leg['m' + p.id], gx = p.ground && g.y === next.y && p.y + p.h < g.y - 2 ? (next.x + next.w * (st.x > next.x ? 0.3 : 0.8)) / T : mid(g);
      const pad = j === 7 ? obj(s, 'pad0') : null, over = pad && X(p) < 83 && X(p) > 78;
      G[p.id] = { keys: over ? { right: true } : stroll(p, gx, Math.abs(X(p) - gx) < (p.sup?.type === 'hvile' ? 3.6 : 2.7) && p.y + p.h > g.y - 30 && !(p.ground && p.held), 0.25) }; continue; }
    // Står på et bånd like over skya, og må ned på den først
    if (j === 1 && p.rest < 1) { G[p.id] = { keys: stroll(p, 23) }; continue; }
    if (p.ground && p.rest < j && p.sup && p.sup.type !== 'hvile' && j !== 8 && j !== 7) { G[p.id] = { keys: { [X(p) > R[j].x / T + 6 ? 'right' : 'left']: true } }; continue; }
    (front[j] ||= []).push(p);
  }
  for (const j of [1, 2, 3, 4, 9, 10]) if (front[j]) {
    const climbers = front[j], next = R[j + 1], x = j < 5 ? 29.5 : 67;
    if (own) [...climbers].sort((a, b) => X(a) - X(b)).forEach((p, i) => { const x2 = x + i * 2; G[p.id] = { keys: { ...stroll(p, x2, false, 0.3), jump: p.ground ? s.tick % 2 === 0 && Math.abs(X(p) - x2) < 0.5 : p.vy < 0 } }; });
    else { if (M.top !== next.id || !M.pair?.every(id => climbers.some(p => p.id === id))) { M.top = next.id; M.c = {}; M.pair = [...climbers].sort((a, b) => Math.abs(X(a) - x) - Math.abs(X(b) - x)).slice(0, 2).map(p => p.id); }
      climbers.sort((a, b) => M.pair.includes(b.id) - M.pair.includes(a.id) || X(b) - X(a)); const k = climb(s, M.c, climbers, { x, top: top(next), react: 15, lag: 7 }); climbers.forEach((p, i) => { G[p.id] = { keys: k[p.id] || (i > 1 ? stroll(p, i < 7 ? x + 3.1 + (i - 2) * 0.95 : x - 2.2 - (i - 7) * 0.95, false, 0.3) : {}) }; }); }
  }
  if (front.sky) sky(s, M, G, front.sky.filter(p => M.z[p.id] === zz.i + 5), lone);
  if (front[7]) arc(s, M, G, front[7], own, 0);
  if (front[8]) arc(s, M, G, front[8], own, 1);
  if (front[11]) { const L = front[11], a = L.slice().sort((p, q) => Math.abs(X(p) - 69) - Math.abs(X(q) - 69))[0]; if (!zz.end) { M.star ||= a.id; if (!L.some(p => p.id === M.star)) M.star = a.id; }
    for (const p of L) if (zz.end || p.id !== M.star) G[p.id] = { keys: stroll(p, slot(p, 63.7, 74.3), false, 0.4) }; else G[p.id] = { keys: stroll(p, 69, Math.abs(X(p) - 69) < 0.6 && !p.held, 0.2) }; }
  const pair = !own && [1, 2, 3, 4, 9, 10].includes(at) ? M.pair || [] : []; overHeads(s, M, G, ps.filter(p => (isWest(p) ? p.id === M.over1 : !pair.includes(p.id) || M.z[p.id] !== at)));
  if (s.solo && !west.length) { const q = ps.find(p => Object.keys(G[p.id]?.keys || {}).some(k => G[p.id].keys[k])); if (q) M.steer = q.id; }
  void d; return G;
};

// Stjernene i bildet, den laveste først. Hver har sin egen, hopper gjennom den, og blir stående
function sky(s, M, G, ps, lone) {
  const zz = obj(s, 'zz').m, list = s.objects.filter(o => o.type === 'stjerne' && o.q.bilde === zz.i && !o.off), floor = [41, 40, 39][zz.i], cx = [29, 50.5, 69.5][zz.i]; if (!list.length) { for (const p of ps) G[p.id] = { keys: stroll(p, cx, false, 0.4) }; return; } if (list[0].st === 3) return;
  if (lone) return single(s, M, G, ps[0], list, floor);
  if (M.pic !== zz.i) { M.pic = zz.i; M.own = {}; M.until = 0; }
  for (const id in M.own) if (!list.some(o => o.id === id) || !ps.some(p => p.id === M.own[id])) delete M.own[id];
  const free = () => ps.filter(p => !Object.values(M.own).includes(p.id));
  for (const o of list) if (!M.own[o.id]) { const q = free().sort((a, b) => Math.abs(X(a) - mid(o)) - Math.abs(X(b) - mid(o)))[0]; if (q) M.own[o.id] = q.id; }
  // Gjør den som har en stjerne, ingenting på femten sekunder, tar en annen den
  M.ownT ||= {}; for (const o of list) { if (o.st >= 2 || !M.own[o.id]) M.ownT[o.id] = s.tick; else if (s.tick - M.ownT[o.id] > 900 && M.own[o.id]) { const i = ps.findIndex(p => p.id === M.own[o.id]), q = ps[(i + 1) % ps.length], was = Object.keys(M.own).find(k => M.own[k] === q.id); if (was) M.own[was] = M.own[o.id]; M.own[o.id] = q.id; M.ownT[o.id] = s.tick; } }
  const holds = (p, o) => { const b = band(s, p.seat); return !!b && b.steps.some(q => Math.hypot(q.x + 17 - o.x - 14, q.y - o.y - 14) < 43); };
  let open = true;
  for (const o of list) {
    const p = ps.find(q => q.id === M.own[o.id]); if (!p) { open = false; continue; }
    if (holds(p, o) && p.ground) { continue; }                                            // stå!
    const low = floor - top(o) - 0.35 < 3, sx = mid(o);
    if (low) G[p.id] = { keys: stroll(p, sx, Math.abs(X(p) - sx) < 0.35 && Y(p) > floor - 2.6 && !p.held && s.tick % 50 < 40, 0.2) };
    else if (!open) G[p.id] = { keys: stroll(p, sx + (sx < cx ? -1.7 : 1.7), false, 0.3) };
    else G[p.id] = { keys: ascend(s, M, p, sx, steps(s, p).filter(q => Math.abs(mid(q) - sx) < 1.7)) };
    open = false;
  }
  for (const p of free()) if (!G[p.id]) G[p.id] = { keys: stroll(p, cx + ((p.seat % 2) * 2 - 1) * (7 + p.seat % 5 * 0.5), false, 0.5) };
}

// Alene med to bånd: den laveste stjerna først. Er den høyt oppe, hopper den rett opp under (eller ved siden av), og så derfra mot stjerna
function single(s, M, G, p, list, floor) {
  if (!p) return; const h = o => floor - top(o) - 0.35, by = [...list].sort((a, b) => h(a) - h(b)), low = by.filter(o => h(o) < 3), high = by.filter(o => h(o) >= 3 && h(o) < 5), peak = by.find(o => h(o) >= 5), up = floor - Y(p), K = M.ett ||= {};
  const flat = low.find(o => o.st < 2 && !high.length), a = high.map(mid).sort((x, y) => x - y), dir = low[0] && a.length ? Math.sign(a[0] - mid(low[0])) || 1 : 1;
  const base = flat ? mid(flat) : !a.length ? mid(low[0]) : low[0] && Math.abs(mid(low[0]) - (dir > 0 ? a[0] : a[a.length - 1])) < 3.4 ? mid(low[0]) : a.length > 1 ? a[0] - 1 : a[0];
  const wide = low.length > 1 && a.length ? low.map(mid).sort((x, y) => x - y) : null;                              // to lave: ett langt hopp langs bakken
  if (wide && up < 1.5) { const go = !p.ground || X(p) > wide[0] - 0.9 && X(p) < wide[0] - 0.5; G[p.id] = { keys: go ? { right: X(p) < wide[1], jump: p.ground ? !p.held : p.vy < 0 } : stroll(p, wide[0] - 0.7, false, 0.1) }; return; }
  if (up > 1.5 && !by.some(o => h(o) >= 3 && o.st < 2) && p.ground) { G[p.id] = { keys: stroll(p, base + (base > X(p) ? 3 : -3), false, 0.2) }; return; }
  if (p.ground && !p.held) K.x = up < 1.5 ? base : up < 3.4 ? (a.length > 1 ? (dir > 0 ? a[a.length - 1] + 0.3 : a[0] - 0.3) : a[0] ?? base) : mid(peak || by[by.length - 1]);
  const x = K.x ?? base; G[p.id] = { keys: stroll(p, x, p.ground ? !p.held && (up > 1.5 || Math.abs(X(p) - x) < 0.25) : p.vy < 0, 0.15) };
}

// Regnbuen. En blir kastet og står stille der den landet. De andre går opp fra den foten, og hopper videre fra toppen
function arc(s, M, G, ps, lone, i) {
  const dir = i ? -1 : 1, pad = obj(s, 'pad' + i), px = mid(pad), foot = px + dir * 7, floor = i ? 31 : 39, U = M['arc' + i] ||= {}, driv = obj(s, 'driv');
  if (lone) for (const [k, p] of ps.entries()) { const x = (i ? 78.6 : 86) + k * 1.3; G[p.id] = { keys: i && Y(p) < 22.8 && p.ground ? { left: true, jump: true } : i && Y(p) < 22.6 && !p.ground && p.vy > -100 ? { left: true } : stroll(p, x, Math.abs(X(p) - x) < 0.6 && (p.ground ? s.tick % 2 === 0 : p.vy < 0), 0.3) }; }
  if (lone) return;
  const long = p => { const b = band(s, p.seat); return b && b.steps.length > 9 && Math.min(...b.steps.map(top)) < floor - 5.5 && top(b.steps[b.steps.length - 1]) > floor - 2.1 ? b : null; };
  let A = ps.find(p => p.id === U.a); if (!A || (A.ground && U.t > 200 && !long(A))) { A = ps.find(long) || ps.filter(p => ps.length < 2 || p.id !== U.a).sort((a, b) => Math.abs(X(a) - px) - Math.abs(X(b) - px))[0]; U.a = A.id; U.t = 0; }
  U.t++; const b = long(A), past = p => (X(p) - px) * dir > 1.1;
  if (!b) G[A.id] = { keys: stroll(A, A.ground ? (Y(A) < floor - 0.3 ? X(A) - dir * 3 : px) : foot, false, 0.1) };     // landet den på et bånd, må den ned og prøve igjen
  else if (A.ground && Math.abs(X(A) - foot) < 1.5) G[A.id] = { keys: stroll(A, foot + dir * 2.4, false, 0.3) };       // ut av veien, for de andre skal opp her
  for (const p of ps) if (p !== A) {
    if (p.ground && Y(p) > floor - 0.1 && !past(p)) { G[p.id] = { keys: b ? { right: dir > 0, left: dir < 0 } : stroll(p, px - dir * (2.5 + p.seat % 5), false, 0.4) }; continue; }
    if (!b) { G[p.id] = { keys: p.ground && Y(p) < floor - 0.3 ? { right: dir > 0, left: dir < 0 } : stroll(p, foot + dir * (2 + p.seat % 5 * 0.9), false, 0.4) }; continue; }      // gi plass, så buen når helt ned
    const on = p.sup && p.sup.type === 'mover' ? p.sup : null, L = b.steps, peak = L.reduce((q, r) => (r.y < q.y ? r : q));
    if (on) { G[p.id] = { keys: driv.x / T < 79.4 ? { left: true, jump: X(p) - driv.x / T < 0.5 } : stroll(p, driv.x / T + 0.8, false, 0.2) }; continue; }
    if (i && !p.ground && Y(p) < 23.5 && X(p) < 80) { G[p.id] = { keys: { left: true, jump: true } }; continue; }
    const side = L.filter(q => (mid(q) - mid(peak)) * dir > -0.4);
    if (p.ground && Y(p) < top(peak) + 0.2 || (!p.ground && Y(p) < top(peak) + 0.1 && Math.abs(X(p) - mid(peak)) < 1.5)) {                                         // på toppen: rett opp, eller vent på skya
      const go = !i || (driv.x / T < mid(peak) - 0.6 && driv.x / T + 4 > mid(peak) + 0.6 + (driv.v < 0 ? 0.3 : 0)); G[p.id] = { keys: stroll(p, i && !p.ground ? Math.max(driv.x / T + 0.8, Math.min(driv.x / T + 3.2, X(p))) : mid(peak), go || p.vy < 0, 0.2) }; continue;
    }
    const nxt = side.filter(q => top(q) < Y(p) - 0.2 && top(q) > Y(p) - 2.1).sort((a, c) => Math.abs(mid(a) - X(p)) - Math.abs(mid(c) - X(p)) || a.y - c.y)[0]; const K = M.asc ||= {};
    if (p.ground) K[p.id] = nxt ? mid(nxt) : foot + dir * 0.5; const gx = K[p.id] ?? foot;
    G[p.id] = { keys: stroll(p, gx, nxt && p.ground ? Math.abs(X(p) - gx) < 1.7 : p.vy < 0, 0.15) };
  }
}
