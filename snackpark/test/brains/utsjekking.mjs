// Hjernen til brett 20. Hver tenker etter hvor den selv er: noen dør med vilje der det trengs, resten venter eller går videre.
import { present, awake } from '../../js/folk.js';
import { live } from '../bots2.mjs';

const T = 40, F = 13 * T, get = (s, id) => s.objects.find(o => o.id === id), cx = p => p.x + p.w / 2;
const SOFAS = [121, 129, 137.4];
// Løp mot høyre, og hopp over sofaene
export const runner = (s, p) => { const x = (p.x + p.w) / T, h = SOFAS.find(q => q + 2.2 > p.x / T && q - x < 1.5); return { keys: { right: true, jump: h !== undefined && x > h - 1.4 && p.y + p.h > F - 60 && s.tick % 24 < 14 } }; };

export default (s, M) => {
  const G = {}, ps = live(s).filter(present), up = ps.filter(p => awake(s, p)), port = get(s, 'port'), door = get(s, 'dor'), arms = get(s, 'armer');
  const echoes = s.objects.filter(o => o.type === 'echo' && o.st === 2), beds = s.objects.filter(o => o.type === 'bed');
  // Den som gjør jobben, byttes etter en stund om det ikke blir noe av
  const pick = (key, list, ticks = 900) => { const q = M[key]; if (q && list.some(p => p.id === q.id) && s.clock - q.at < ticks) return q.id; const next = list.filter(p => !q || p.id !== q.id)[0] || list[0]; if (next) M[key] = { id: next.id, at: s.clock }; return next?.id; };
  const zone = p => { const x = cx(p) / T; return x < 32 ? 0 : x < 44 ? 1 : x < 47 ? 2 : x < 59.8 ? 3 : x < 68 ? 4 : x < 74 ? 5 : x < 88 ? 6 : x < 109.5 ? 7 : x < 150 ? 8 : 9; };
  const by = k => up.filter(p => zone(p) === k), front = s.objects.filter(b => b.type === 'bjelle' && b.st !== 3 && !b.off && b.q.row === 'front'), back = s.objects.filter(b => b.type === 'bjelle' && b.st !== 3 && !b.off && b.q.row === 'back');
  const dead = b => echoes.some(e => e.x < b.x + b.w && e.x + e.w > b.x && Math.abs(e.y + e.h - b.y - b.h) < 8);
  // Stigen: hvor høyt er det av repriser over benken?
  const stool = !get(s, 'krakk').off, base = F - 20 - (stool ? 40 : 0); let top = base, pile = null;
  for (let k = 0; k < 4; k++) { const e = echoes.find(q => q.m.len >= 200 && Math.abs(q.y + q.h - top) < 6 && q.x > 54.8 * T && q.x < 58 * T && Math.abs(q.m.path[0] - q.m.path[2 * q.m.len - 2]) < 60); if (!e) break; top = e.y; pile = e; }
  const climb = top <= F - 68;                                      // nå rekker et hopp over muren
  for (const p of ps) {
    if (!awake(s, p)) continue;
    const z = zone(p), i = p.seat, x = cx(p);
    if (z === 0) G[p.id] = { x: beds[1].x + 60 + (i % 4) * 22, tol: 50 };
    if (z === 0 && s.bed !== 'b0' || z === 1) {
      const need = ['k1', 'k2'].map(k => get(s, k)).filter(k => !k.off).slice(0, port.need || 1), empty = need.filter(k => !dead(k)), held = port.latched || !empty.length;
      const mine = q => echoes.some(e => e.m.who === q.id && need.some(k => Math.abs(e.x + 18 - k.x - 20) < 30));
      const job = held ? null : empty.find((k, j) => { const list = up.filter(q => zone(q) < 2 && !mine(q)); return pick('vikar' + k.id, list.filter(q => empty.every(o => o === k || M['vikar' + o.id]?.id !== q.id))) === p.id; });
      if (job) G[p.id] = { x: job.x + 20, y: F, tol: 6 };
      else G[p.id] = port.on ? { x: 47.6 * T + i * 14, tol: 40 } : { x: 41 * T + (i % 4) * 20, tol: 24 };
    }
    if (z === 2) G[p.id] = { x: 48 * T + i * 14, tol: 40 };
    if (z === 3) {
      if (climb) G[p.id] = p.y + p.h <= F - 158 ? { x: 61.5 * T, tol: 30 } : x > 54 * T && pile && p.y + p.h <= top + 2 ? { x: 59.5 * T, y: F - 160, tol: 24 } : { x: pile.x + 18, y: top, tol: 14 };
      else { const v = pick('trinn', by(3).concat(by(2)), 700); G[p.id] = p.id === v ? { x: pile ? pile.x + 18 : 56.6 * T, y: top, tol: pile ? 9 : 16 } : { x: 52 * T + (i % 5) * 22, tol: 26 }; }
    }
    if (z === 4) G[p.id] = { x: 70.5 * T + i * 8, tol: 50 };
    if (z === 5 || z === 6) {                                       // den rosa: hopp over den, eller vent til pinnene er nede og knappen er døv
      const n = get(s, 'nal'), t = n.m.t, over = { x: 89 * T + i * 10, tol: 50 }, free = t >= 78 && t < 150, X = x / T;
      G[p.id] = X > 82.1 || free ? over : X > 80.6 ? (t < 0 ? over : { x: 76.6 * T, y: F, tol: 24 }) : X > 75.2 && X < 78 && t < 0 && !dead(get(s, 'rosa')) ? { x: 81.3 * T, y: F, tol: 10 } : X > 78 ? over : { x: (X > 75 || up.filter(q => cx(q) > 75 * T && cx(q) < 78 * T).length < 2 ? 76.5 : 72.6 - (i % 5) * 0.6) * T, y: F, tol: 26 };
    }
    if (z === 7) {
      if (door.m.open) G[p.id] = { x: 111 * T + (i % 5) * 26, tol: 30 };
      else G[p.id] = { x: 90 * T + (i % 5) * 30, tol: 40 };
    }
    if (z === 8) G[p.id] = s.key && s.key.holder === null && x < 115 * T ? (Math.abs(s.key.x - x) < 200 && i === Math.min(...by(8).map(q => q.seat)) ? { x: s.key.x + 14, y: 12 * T, tol: 16, jump: true } : { x: 111 * T + (i % 5) * 26, tol: 30 }) : arms.m.a === 2 && x < 115 * T && cx(arms) < x ? null : runner(s, p);
    if (z === 9) G[p.id] = get(s, 'fonn').off && s.door.open || p.hasKey ? { x: s.door.x + 30, y: F, tol: 12 } : { x: 151.5 * T + (i % 6) * 34, tol: 30 };
  }
  // Resepsjonen: de døde foran, de levende på disken. En klokke som er heist opp eller holdt av en reprise, trenger ingen
  if (!door.m.open) {
    const here = by(7).concat(by(6).filter(p => cx(p) > 86 * T)), mine = p => echoes.some(e => e.m.who === p.id && front.some(b => dead(b) && Math.abs(e.x - b.x) < 40));
    const open = front.filter(b => !dead(b)), jobs = new Map(), free = back.filter(b => !dead(b)), far = (p, b) => Math.abs(p.x - b.x);
    M.bell ||= {}; for (const id in M.bell) if (!open.concat(free).some(b => b.id === M.bell[id]) || !here.some(p => p.id === id) || (open.some(b => b.id === M.bell[id]) && here.some(p => p.id === id && mine(p)))) delete M.bell[id];
    for (const [list, can] of [[open, p => !mine(p)], [free, () => true]]) {
      for (const b of list) { const p = here.find(q => M.bell[q.id] === b.id); if (p) jobs.set(p.id, b); }
      for (const b of list) if (![...jobs.values()].includes(b)) { const p = here.filter(q => !jobs.has(q.id) && can(q)).sort((a, c) => far(a, b) - far(c, b))[0]; if (p) { M.bell[p.id] = b.id; jobs.set(p.id, b); } }
    }
    // Står to tett inntil hverandre og skal hver sin vei gjennom den andre, bytter de klokke. Folk gjør det uten å tenke over det
    const by1 = here.filter(p => jobs.has(p.id) && jobs.get(p.id).q.row === 'front').sort((a, b) => a.x - b.x);
    for (let i = 1; i < by1.length; i++) { const p = by1[i - 1], q = by1[i], a = jobs.get(p.id), b = jobs.get(q.id); if (a.x > b.x && q.x - p.x < 60 && Math.abs(p.y - q.y) < 20) { jobs.set(p.id, b); jobs.set(q.id, a); M.bell[p.id] = b.id; M.bell[q.id] = a.id; } }
    for (const p of here) if (!jobs.has(p.id)) G[p.id] = cx(p) > 91.5 * T ? { x: 100.2 * T, tol: 24 } : { x: 89.5 * T + (p.seat % 5) * 14, tol: 40 };
    for (const [id, b] of jobs) G[id] = { x: b.x + b.w / 2, y: b.y + b.h, tol: 9 };
  }
  if (s.solo) {                                                    // alene: styr den som er lengst bak, eller den som har en jobb
    const last = up.reduce((a, p) => (!a || p.x < a.x ? p : a), null), stuck = up.filter(p => G[p.id] && !G[p.id].keys && Math.abs(cx(p) - G[p.id].x) > (G[p.id].tol ?? 16));
    const cur = up.find(p => p.id === M.steer), busy = cur && stuck.includes(cur) || cur && G[cur.id]?.keys; if (!busy || s.clock - (M.since || 0) > 1500) { const n = stuck.filter(p => p !== cur)[0] || last; if (n && n.id !== M.steer) { M.steer = n.id; M.since = s.clock; } }
  }
  return G;
};
