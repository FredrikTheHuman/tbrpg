// Hjernen til brett 21. Sitt på den siden neste åpning er, reis deg når det er langt nok, jag gåsa, og hopp på puffen når lufta går ut.
// M.late: så mange tikk etter at det trengs, noen gjør noe. M.wild: ingen styrer (de går fra vegg til vegg og setter seg der de havner)
import { present, awake } from '../../js/folk.js';
import { live } from '../bots2.mjs';
import { stroll, overHeads, X as mid, Y as feet } from '../sky-ting.mjs';
const T = 40, X = 6, F = 14, FLOOR = { h6: 5.7, h7: 12.4 }, LAMP = { h8: 7.5, h9: 10.5 };
const tap = s => ({ jump: s.tick % 16 < 8 });
// Tastene som fører p til hullet id
export function to(s, p, id) {
  const side = id in LAMP ? (id === 'h9' ? 1 : -1) : id in FLOOR ? 0 : +id[1] % 2 ? 1 : -1, x = side > 0 ? 24 - mid(p) : mid(p) - X, y = F - feet(p), at = v => (side > 0 ? 24 - v : X + v);   // x: avstanden fra veggen hullet er på, y: over gulvet
  const go = (v, jump, tol) => stroll(p, at(v), jump, tol);
  if (id in FLOOR) return stroll(p, X + FLOOR[id], y < 0.1 && Math.abs(mid(p) - X - FLOOR[id]) > 1.3 && s.tick % 90 < 30, 0.15);
  if (id === 'h0' || id === 'h1') return y > 2.4 && p.ground ? go(5.2, false) : go(1.45, y > 0.5 && y < 3 ? false : s.tick % 200 < 12 && Math.abs(x - 1.45) > 2, 0.05);
  const lamp = id in LAMP, need = lamp || id === 'h2' || id === 'h3' ? 3 : 1;
  if (y < 0.9) return p.ground ? (x > 5.9 ? go(5.5, false) : x < 5.2 ? go(6.2, x < 3, 0.05) : go(4, true)) : go(4, true);          // opp på sofaen
  if (y < 2.9) {
    if (need === 1) return p.ground ? (x > 4.4 ? go(4.1, false) : go(1.4, true, 0.05)) : go(x > 3 && y < 1.2 && p.vy > 0 ? 4 : 1.4, true, 0.05);
    return p.ground ? (Math.abs(x - 3.7) > 0.25 ? go(3.7, false, 0.1) : go(3.7, true, 0.1)) : go(3.6, true, 0.1);                 // rett opp gjennom hylla
  }
  if (!lamp) return need === 1 ? go(5, false) : go(1.45, false, 0.05);
  if (y < 4.1) return p.ground && x < 3.3 ? go(3.9, false) : go(7.5, true);
  return go(7.5, false, 0.1);
}
const brain = (s, M) => {
  const G = {}, ps = live(s).filter(p => present(p) && awake(s, p)), o = s.objects.find(q => q.type === 'hus'), m = o.m, holes = s.objects.filter(q => q.type === 'hull' && !q.off), d = s.door, late = M.late ?? 45;
  if (d.open) { for (const p of ps) G[p.id] = { keys: stroll(p, feet(p) < F - 4 ? 19 : d.x / T + 0.75, Math.abs(mid(p) - d.x / T - 0.75) > 1 && feet(p) > F - 1 && (s.tick + p.seat * 23) % 80 < 20) }; if (s.solo) M.steer = ps[0]?.id; return G; }
  M.job ||= {}; M.duty ||= {}; for (const k in M.duty) { const h = holes.find(h => h.id === k); if (!h || h.m.who >= 0 && h.m.who < 10 || !ps.some(p => p.id === M.duty[k])) delete M.duty[k]; }
  const free = ps.filter(p => !p.ride && !p.toss), give = new Set(), near = h => free.find(p => p.id === M.duty[h.id] && !give.has(p.id)) || free.filter(p => !give.has(p.id) && !Object.entries(M.duty).some(([k, v]) => v === p.id && k !== h.id)).sort((a, b) => Math.hypot(a.x - h.x, (a.y - h.y) * 2) - Math.hypot(b.x - h.x, (b.y - h.y) * 2))[0], send = (p, id) => { give.add(p.id); M.duty[id] = p.id; G[p.id] = { keys: to(s, p, id) }; };
  if (m.lid) {
    // Hver sitt hull, og hver beholder sitt til det er tatt
    for (const p of free) { const h = holes.find(h => h.id === M.job[p.id]); if (!h || h.st !== 1 || free.some(q => q !== p && q.seat < p.seat && M.job[q.id] === h.id)) { const open = holes.filter(a => a.st === 1 && !free.some(q => q !== p && M.job[q.id] === a.id)).sort((a, b) => Math.hypot(a.x - p.x, (a.y - p.y) * 2) - Math.hypot(b.x - p.x, (b.y - p.y) * 2)); M.job[p.id] = open[0]?.id; } if (M.job[p.id]) send(p, M.job[p.id]); }
  } else if (M.wild) { for (const p of ps) { const k = Math.floor((s.tick + p.seat * 97) / 230); G[p.id] = p.ride ? { keys: { jump: s.tick % 230 > 215 } } : { keys: { [(k + p.seat) % 2 ? 'left' : 'right']: true, jump: (s.tick + p.seat * 31) % 70 < 20 } }; } return G; }
  else if (!m.pause && !m.puff) {
    // «want»: hvor langt vi må, og hvilken side vi vil sitte på
    const g = o.q.gates[m.i], slack = g ? (g.w - 18) / 2 : 0, off = g ? g.x - m.hx - m.vx * 1.1 : 0, side = !g || Math.abs(off) < slack * 0.55 ? 0 : Math.sign(off); M.need = M.side === side ? (M.need || 0) + 1 : 0; if (M.side !== side) M.duty = {}; M.side = side;
    if (M.need > late || (side === 0 && M.need > 20)) {
      for (const p of ps) if (p.ride) { const h = holes.find(h => h.id === p.ride); if (h && h.q.side !== side) G[p.id] = { keys: tap(s) }; }
      for (const h of holes.filter(h => h.m.who === 11 && (h.q.side === -side || !side))) { const p = near(h); if (p) send(p, h.id); }
      if (side) for (const h of holes.filter(h => h.q.side === side && h.st === 1)) { const p = near(h); if (p) send(p, h.id); }
    }
    if (m.air < 82 || M.need < 60) for (const p of free.filter(p => !give.has(p.id))
      .sort((a, b) => (feet(a) < F - 0.4 && feet(a) > F - 0.6 ? 0 : 1) - (feet(b) < F - 0.4 && feet(b) > F - 0.6 ? 0 : 1)).slice(0, 2)) { give.add(p.id); const x = X + 8.6 + 0.9 * (p.seat % 2); G[p.id] = { keys: { ...stroll(p, x, false, 0.3), jump: Math.abs(mid(p) - x) < 0.7 ? p.ground ? !p.held : p.vy < 0 : feet(p) < F - 0.4 && p.ground } }; }
  }
  for (const p of free) if (feet(p) < F - 0.6 && p.ground) G[p.id] ||= { keys: { [feet(p) < F - 4 ? (mid(p) < X + 9 ? 'left' : 'right') : mid(p) < X + 9 ? 'right' : 'left']: true } };   // ned igjen. De andre rusler litt
  overHeads(s, M, G, free);
  if (s.solo) {                                                                       // én styrer to: den som har noe å gjøre
    const k = p => Object.values(G[p.id]?.keys || {}).some(Boolean), now = ps.find(p => p.id === M.steer);
    const q = m.lid ? ps.find(p => !p.ride) : ps.find(p => give.has(p.id) && M.side) || ps.find(p => p.ride && k(p)) || (now && k(now) ? now : ps.find(k));
    if (q) M.steer = q.id;
  }
  return G;
};
export default brain;
export const wild = (s, M) => { M.wild = 1; return brain(s, M); };           // går fra vegg til vegg og setter seg på måfå
export const slow = (s, M) => { M.late = 150; return brain(s, M); };         // to og et halvt sekund på å bestemme seg
// Hopper bare opp og ned midt på gulvet og setter seg aldri, før de må på lokket
export const dance = (s, M) => { const m = s.objects.find(q => q.type === 'hus').m; if (m.lid || s.door.open) return brain(s, M); return Object.fromEntries(live(s).map((p, i) => [p.id, { keys: { ...stroll(p, X + 8 + i * 1.2, false, 0.4), jump: s.tick % 60 < 10 } }])); };
