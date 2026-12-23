// Hjernen til brett 22. Den som hikker, stiller seg under det dere skal opp på, og de andre klemmer seg inntil.
import { present, awake } from '../../js/folk.js';
import { live } from '../bots2.mjs';
import { stroll, overHeads, X, Y } from '../sky-ting.mjs';
import { Y as F } from '../../js/w5/tordenhikke.js';

const WALLS = [36 + 19.4, 36 + 23.4], GHOST = 36 + 25.9;                  // det man må hoppe over i bjellerommet
export default (s, M) => {
  const G = {}, d = s.door, ob = id => s.objects.find(o => o.id === id), i = +s.bed.slice(1), mid = o => (o.x + o.w / 2) / 40;
  const list = live(s).filter(p => present(p) && awake(s, p)), ks = s.objects.filter(o => o.type === 'hikk'), owns = p => ks.filter(k => k.st === 2 && k.m.who === p.seat);
  const has = p => owns(p).length > 0, floats = ks.filter(k => k.st === 1), go = (p, x, tol = 0.12, jump = false) => { G[p.id] = { keys: stroll(p, x, jump, tol) }; };
  const box = (x0, x1, y0, y1) => list.filter(p => X(p) >= x0 && X(p) < x1 && Y(p) > y0 && Y(p) <= y1);
  // Klem dere rundt c: den som hikker, i midten, resten ut til sidene i samme høyde
  const huddle = (ps, c, lo, hi) => {
    const o = [...ps].sort((a, b) => owns(b).length - owns(a).length || a.seat - b.seat)[0]; if (!o) return; const rest = ps.filter(p => p !== o);
    const L = rest.filter(p => X(p) < X(o)).sort((a, b) => X(b) - X(a)), R = rest.filter(p => !L.includes(p)).sort((a, b) => X(a) - X(b));
    go(o, c, 0.3); L.forEach((p, k) => go(p, Math.max(lo + k * 0.02, Math.min(c, X(o)) - 0.93 * (k + 1)), 0.05)); R.forEach((p, k) => go(p, Math.min(hi, Math.max(c, X(o)) + 0.93 * (k + 1)), 0.05));
  };
  // Hent en hikk som svever, om ingen her har noen
  const fetch = ps => { for (const k of floats) { const near = ps.filter(p => Math.abs(Y(p) - k.y / 40) < 4 && owns(p).length < 1).sort((a, b) => Math.abs(X(a) - mid(k)) - Math.abs(X(b) - mid(k)))[0]; if (near && k.m.wait < 60) go(near, mid(k), 0.05); } };
  const fj = (ps, id) => { const o = ob(id); if (o.off) return false; for (const p of ps) go(p, mid(o), 0.3); return true; };

  // Hylla
  if (i < 2) {
    const a = box(0, 41, F.A - 4.5, 99), b = box(0, 26, F.A - 9.5, F.A - 4.5), c = box(0, 26, F.B + 0.5, F.A - 9.5);
    if (i === 0 || !fj([...a, ...b, ...c], 'fj0')) { huddle(a, 17.5, 4, 23); huddle(b, 22, 15.4, 23.6); huddle(c, 25, 20.4, 25.6); if (!list.some(has)) fetch(a); }
  }
  // Spranget: stå ved kanten, og løp idet det hikker. Er én over, er det bare å løpe
  if (i >= 1 && i < 4) {
    const fly = p => { let q = p; while (q.sup && q.sup.char !== undefined) q = q.sup; return !q.sup; };      // i lufta, også på hodet til en sovende venn som ble kastet opp sammen med den
    const r1 = box(0, 38, F.B - 4, F.B + 0.5), isle = box(41.6, 47.6, F.B - 4, F.B + 0.5), air = list.filter(p => X(p) > (Y(p) < F.B - 3.9 ? 35 : 36.6) && X(p) < 52.6 && fly(p));
    if (i > 1) for (const p of [...r1, ...isle, ...air]) go(p, 54);
    else { for (const [ps, e, lo] of [[r1, 36.9, 24], [isle, 46.9, 42.2]]) { huddle(ps, e - 0.2, lo, e); if (!ps.some(has)) fetch(ps); } for (const p of air) go(p, X(p) < 47 && p.vy > -400 && X(p) > 43 && Y(p) < F.B - 0.5 ? 45 : p.vy < 0 && Y(p) > F.B ? 30 : 60); }
    if (i === 1) for (const p of [...r1, ...isle]) if (fly(p)) go(p, X(p) < 42 ? 45 : 60);
  }
  // Glassbroa. Den som hikker, venter på kanten, og løper idet det hikker. De andre løper når den er framme, eller bare løper
  if (i >= 2 && i < 4) {
    const r = box(52, 66, F.G + 1, F.B + 0.5), pit = box(65, 99, F.G + 1, 99), sick = list.find(has), up = [...box(60, 71, F.G - 7, F.G + 1), ...box(71, 99, F.G - 7, F.G + 1)];
    if (i === 2 && r.some(has) && list.length > 1) huddle(r, 63, 53, 64.5); else for (const p of r) go(p, 66.5, 0.1); if (!r.some(has)) fetch(r);
    for (const p of pit) go(p, mid(ob('fj1')), 0.2);
    for (const p of up) {
      const stone = X(p) < 71.4 ? 0 : X(p) > 82.6 && X(p) < 87.4 ? 1 : 2, t = has(p) ? owns(p)[0].m.t : 999;
      if (!has(p) || i > 2) { go(p, X(p) < 87 && sick && X(sick) < X(p) - 1 && stone === 1 ? 84 : 101); continue; }
      if (stone === 2 || !p.sup) go(p, p.sup && t > 178 - 1 ? 101 : 101); else go(p, t <= 4 ? 101 : stone ? 86.6 : 70.6, 0.2);
    }
    if (i === 2 && !list.some(has)) for (const k of floats) { const p = [...up, ...pit].sort((a, b) => Math.hypot(X(a) - mid(k), Y(a) - k.y / 40) - Math.hypot(X(b) - mid(k), Y(b) - k.y / 40))[0]; if (p) { const far = Math.abs(Y(p) - k.y / 40) > 5; go(p, far && Y(p) < F.G + 1 ? 77 : mid(k)); } }
    // Den andre siden: opp på hylla, og opp til tårnet
    const a = box(99, 113, F.G - 4.5, F.G + 0.5), b = box(100, 111, F.C + 0.5, F.G - 4.5);
    if (i === 2) { huddle(a, 104.5, 101.5, 109.5); huddle(b, 104.5, 101.5, 109.5); if (![...a, ...b].some(has)) for (const p of a) go(p, 100 + p.seat * 0.4); } else if (!fj([...a, ...b], 'fj6')) for (const p of a) go(p, 100.5);
  }
  // Tårnet, og de to takene
  if (i === 3) {
    const r = box(93, 113, F.D + 0.5, F.C + 0.5), sh = box(76, 104, F.E2 + 0.5, F.D + 0.5), g2 = box(67, 89, F.F + 0.5, F.E2 + 0.5), over = box(0, 89, 0, F.F + 0.5), own = r.filter(has), two = own.find(p => owns(p).length > 1), [t0, t1] = [ob('tak0'), ob('tak1')];
    if (r.length && !fj(r, 'fj2')) {
      if (own.length > 1 && !two) { const [a, b] = own; huddle(r.filter(p => p !== b), 98, 94.4, 101.6); go(b, X(a) + (X(b) > X(a) ? -0.4 : 0.4), 0.05); if (s.tick % 400 < 60) go(b, X(b) + (X(b) > X(a) ? 3 : -3)); } else huddle(r, 98, 94.4, 101.6);
      fetch(r);
    }
    const near = sh.filter(p => X(p) < 93); for (const p of sh) go(p, X(p) > 92 && Y(p) > F.E + 0.5 ? 90 : 82, 0.1, X(p) < 93 && X(p) > 91.6); if (t0.st < 3 && near.length > 1 && near.some(has)) huddle(near, 82, 77, 86); if (t0.st === 3 && !ob('fj3').off) fj(near, 'fj3');
    if (t1.st < 3) { huddle(g2, 72, 68.6, 76); } else if (!fj(g2, 'fj4')) huddle(g2, 72, 68.6, 76);
    for (const p of over) go(p, 67);
  }
  // Bjellene
  if (i === 4) {
    const low = list.filter(p => Y(p) > F.F + 0.5), top = list.filter(p => Y(p) <= F.F + 0.5), rings = ['b0', 'b1', 'b2', 'b4', 'b3'].map(ob).filter(o => !o.off && o.st < 3);
    for (const p of low) { if (Y(p) > F.D + 0.5) fj([p], 'fj2'); else if (Y(p) > F.E2 + 0.5) go(p, X(p) > 92 && Y(p) > F.E + 0.5 ? 90 : 82, 0.2, X(p) < 93 && X(p) > 91.6); else go(p, 72, 0.2); }
    const walk = (p, x) => go(p, x, 0.15, (Math.abs(X(p) - x) > 0.9 && (WALLS.some(w => Math.abs(X(p) - w) < 1.4) || (p.sup && (GHOST - X(p)) * Math.sign(x - X(p)) > 1.3 && Math.abs(X(p) - GHOST) < 2 && Math.abs(x - X(p)) > 2.6))) || (x > 64 && x < 68.4 && ob('b1').y / 40 < 19 && Y(p) > F.F - 1.4 && Math.abs(X(p) - x) < 3));
    const gong = ob('gong');
    if (!rings.length && !gong.off) { huddle(top, 50.9, 47, 54.8); if (!top.some(has)) fetch(top); }
    else if (!rings.length && gong.st < 3) for (const p of top) go(p, 50.9 + (p.seat % 5 - 2));
    else if (!rings.length) for (const p of top) go(p, mid(ob(p.seat % 2 ? 'fj5' : 'fj7')), 0.3);
    else {
      const sick = top.filter(has).sort((a, b) => X(b) - X(a)), two = sick.find(p => owns(p).length > 1), used = new Set();
      const again = ob('siste').m.round, last = !again && rings.length === 1 && rings[0].id === 'b3';
      if (last && sick.length > 1 && !two) { const [a, b] = sick; walk(a, 51.5); walk(b, X(a)); if (Math.abs(X(a) - X(b)) < 1 && s.tick % 300 < 80) walk(b, X(b) + 3); }
      else for (const p of sick) { const b = rings.filter(q => !used.has(q.id) && (again || q.id !== 'b3' || owns(p).length > 1)).sort((a, c) => Math.abs(mid(a) - X(p)) - Math.abs(mid(c) - X(p)))[0] || rings[0]; used.add(b.id); walk(p, mid(b)); }
      const idle = top.filter(p => !has(p)); idle.forEach((p, k) => walk(p, 62 - k * 0.95)); for (const k of floats) { const p = [...idle].sort((a, b) => Math.abs(X(a) - mid(k)) - Math.abs(X(b) - mid(k)))[0]; if (p && k.m.wait < 60) walk(p, mid(k)); }
    }
  }
  if (i === 5) for (const p of list) { if (Y(p) > F.S + 1) go(p, mid(ob(p.seat % 2 ? 'fj5' : 'fj7')), 0.3); else go(p, d.open ? 56.25 : 42 + p.seat * 0.95, 0.15); }
  overHeads(s, M, G, list);
  if (s.solo) { const busy = p => G[p.id]?.keys && (G[p.id].keys.left || G[p.id].keys.right || G[p.id].keys.jump), q = [...list].sort((a, b) => X(b) - X(a)), me = list.find(p => p.id === M.steer); if (!me || !busy(me) || s.tick % 600 < 2) M.steer = (q.find(busy) || q[0])?.id ?? M.steer; }
  return G;
};
