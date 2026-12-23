// Hjernen til brett 19. Den gjør som folk: løper når hun ser en annen vei, og slipper tastene ved det første pipet.
// M.react: tikk fra noe skjer på skjermen til fingeren vet det. M.clumsy: { id: tikk den somler foran hver flaske i løpet }
import { present, awake } from '../../js/folk.js';
import { live } from '../bots2.mjs';

const T = 40, KEYS = d => ({ keys: { right: d > 0, left: d < 0 } }), STILL = { keys: {} };
const WALLS = [124, 131, 138, 152, 171.6, 178];
export function runner(p, late = 0) {
  const x = (p.x + p.w) / T, h = WALLS.find(q => (q === 138 || q === 178 ? q + 1.9 : q + 0.9) > p.x / T && q - x < 1.3), M = (p.stall ||= {});
  if (h && late && !(h in M)) M[h] = late;
  if (h && M[h] > 0) { M[h]--; return { right: true }; }
  return { right: true, jump: !!h && (p.vy < 0 || p.ground) };
}
export default (s, M) => {
  const get = id => s.objects.find(o => o.id === id), G = {}, ps = live(s).filter(present), up = ps.filter(p => awake(s, p)), d = s.door, X = p => (p.x + p.w / 2) / T;
  // Det den ser, er litt gammelt
  (M.see ||= []).push(Object.fromEntries(['a1', 'a2', 'a3'].map(id => { const o = get(id); return [id, { look: o.look, st: o.st, fool: o.st === 3 }]; })));
  const now = M.see.length > (M.react ?? 12) ? M.see.shift() : M.see[0], lone = up.length < 2 || M.lone;
  const loose = get('fh').m.open, ok = (id, x) => { const q = now[id]; if (q.fool) return true; if (id === 'a3') return q.look !== 2; const c = id === 'a1' ? 22 : 50; if (id === 'a1' && Math.abs(x - 22) < 1.2) return q.look <= 0; return !(q.look && (x - c) * q.look > -0.7); };
  const here = (a, b) => up.filter(p => X(p) > a && X(p) < b), splash = (p, x, i) => ({ keys: { left: X(p) > x + 0.5, right: X(p) < x - 0.5, jump: (s.tick + i * 7) % 40 < 12 } });
  // Den siste til venstre plasker så lenge noen er på vei over. Den første over plasker for den siste
  // Går det ikke, bytter de på: M.turn sier hvem som skal plaske
  if (s.best.at !== M.mark) { M.mark = s.best.at; M.since = s.tick; }
  const turn = Math.floor((s.tick - M.since) / 600), pick = l => l.slice().sort((a, z) => (a.id < z.id ? -1 : 1))[turn % l.length];
  const west = here(34, 41), cross = here(41, 59), east = here(59, 66), l = west.length + cross.length;
  const sp1 = west.length > 1 || (west.length && cross.length) ? pick(west) : null, sp2 = west.length + cross.length === 1 && east.length ? east.reduce((a, p) => (p.x < a.x ? p : a)) : null;
  const k = s.key, nebb = get('nebb'), hall = here(88, 110.5), ride = hall.find(p => p.sup === nebb), q3 = hall.length > 1 ? hall.filter(p => p !== ride).sort((a, z) => a.x - z.x)[0] : null;
  for (const [i, p] of ps.entries()) {
    const x = X(p); let g = null;
    if (p.ride || p.carry) { g = null; p.stall = {}; }
    else if (x > 191.5) g = d.open || p.hasKey ? { x: d.x + 30, y: d.y + 80, tol: 10 } : k?.holder === null && k.x > 188 * T && p === up.reduce((a, q) => (Math.abs(q.x - k.x) < Math.abs(a.x - k.x) ? q : a), up[0]) ? { x: k.x + 14, tol: 8, jump: true } : { x: 202.2 * T, tol: 60 };
    else if (x < 34) g = x < 8.3 ? KEYS(1) : ok('a1', x) || (x > 33.6) ? KEYS(1) : STILL;
    else if (x < 66) {
      if (p === sp1) g = x < 37.8 ? KEYS(1) : splash(p, 39.3, i);
      else if (p === sp2) g = splash(p, 61, i);
      else if (x < 40.7) g = ((now.a2.look === 0 && get('a2').m.t < 60) || (now.a2.fool && get('a2').m.fool < 120)) ? KEYS(1) : x < 40.2 ? (x < 36.8 || sp1 || l === 1 ? { x: (40.3 - (i % 3) * 0.9) * T, tol: 20 } : null) : STILL;
      else if (x < 59.4) g = ok('a2', x) ? KEYS(1) : STILL;
      else g = l && !sp2 && x < 63.5 && east.length > 1 ? { x: 65 * T, tol: 30 } : l ? null : KEYS(1);
    } else if (x < 88) g = x < 70.4 || x > 86.6 || ok('a3', x) ? KEYS(1) : STILL;
    else if (x < 110.5) {
      if (loose) g = KEYS(1);
      else if (p === ride || (p.y < 7 * T && Math.abs(x - 102.5) < 2)) g = nebb.y < 7.1 * T && nebb.x > 100.8 * T ? { keys: { left: x > 102.8, right: x < 102.2, jump: s.tick % 50 < 10 } } : null;
      else if (lone) g = nebb.x < 97 * T ? { x: 97.8 * T, y: 10 * T, tol: 16 } : { x: 95 * T, y: F(12), tol: 20 };
      else if (p === q3) g = splash(p, ride ? 106.3 : 94.3, i); else g = !ride ? (hall.filter(q => q !== q3).sort((a, z) => Math.abs(a.x - 3900) - Math.abs(z.x - 3900))[0] === p ? { x: 97.8 * T, y: 10 * T, tol: 16 } : { x: (89 + i % 3) * T, tol: 40 }) : null;
    } else g = !loose ? null : k && k.holder === null && k.loose && p === up.reduce((a, q) => (!a || Math.abs(q.x - k.x) < Math.abs(a.x - k.x) ? q : a), null) && x < 120 ? { x: k.x + 14, tol: 10 } : { keys: runner(p, M.clumsy?.[p.id]) };
    if (g === STILL && p.nap > 300) g = { keys: { jump: s.tick % 60 < 4 } };   // et lite trykk er lov, og da sovner den ikke
    // Står noen i veien, hopper den over
    const q = (M.at ||= {})[p.id] ||= { x: p.x, t: s.tick }; if (Math.abs(q.x - p.x) > 6 || !(g?.keys?.right || g?.keys?.left)) { q.x = p.x; q.t = s.tick; } else if (s.tick - q.t > 30 && !(M.clumsy?.[p.id] && x > 118)) g = { keys: { ...g.keys, jump: (s.tick - q.t) % 40 < 20 } };
    G[p.id] = g;
  }
  if (s.solo) {                                                        // alene: la den ene plaske videre, og styr den andre
    const o = up.filter(p => G[p.id] && !(p.ride || p.carry)), wet = p => (p === sp1 || p === sp2 || p === q3) && p.wet && p.wetT > 60, a = o.filter(p => !wet(p) || o.length === 1).sort((q, z) => q.x - z.x)[0] || o[0];
    if (a && (!M.keep || M.keep < s.tick || !o.some(p => p.id === M.steer))) { if (a.id !== M.steer) M.keep = s.tick + 50; M.steer = a.id; }
  }
  return G;
};
const F = v => v * T;
