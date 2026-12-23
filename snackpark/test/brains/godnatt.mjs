// Hjernen til brett 17: én dytter senga, og de andre finner noe å dø av når senga er der de selv ikke kommer.
import { present, awake } from '../../js/folk.js';
import { live } from '../bots2.mjs';

const T = 40, R = { keys: { right: true } }, L = { keys: { left: true } };
export default (s, M) => {
  const get = id => s.objects.find(o => o.id === id), b = get('seng'), G = {}, ps = live(s).filter(present), up = ps.filter(p => awake(s, p)), d = s.door, k = s.key;
  const f = b.y + b.h, x = p => (p.x + p.w / 2) / T, y = p => (p.y + p.h) / T, bx = b.x / T, level = p => Math.abs(p.y + p.h - f) < 8 || p.sup === b || (y(p) < f / T + 0.1 && y(p) > f / T - 4 && x(p) > bx - 1 && x(p) < bx + 5);
  if (!up.length) return G;
  // Én om gangen dytter. Går det ikke framover på åtte sekunder, prøver en annen
  if (Math.abs(b.x - (M.x ?? -99)) > 8 || b.y !== M.y) { M.x = b.x; M.y = b.y; M.t = s.tick; }
  const can = up.filter(p => level(p) || (y(p) === 16 && f === 640)), now = can.find(p => p.id === M.push);
  if (can.length && (!now || s.tick - M.t > (Math.abs(now.x - b.x) > 160 ? 960 : 480))) {   // den som er på vei tilbake til senga, får tid til å komme fram
    M.tried ||= {}; const q = can.filter(p => p.id !== M.push), l = (q.length ? q : can).sort((a, z) => (M.tried[a.id] || 0) - (M.tried[z.id] || 0) || Math.abs(a.x - b.x) - Math.abs(z.x - b.x)); M.push = l[0].id; M.tried[M.push] = (M.tried[M.push] || 0) + 1; M.t = s.tick; }
  const push = p => {                                                 // først helt bort til gavlen, og så hold
    const e = p.x + p.w - b.x, on = Math.abs(p.y + p.h - f) < 8 && e >= -16 && e <= (M.on ? 34 : 14); M.on = on;
    return on ? R : { x: b.x - 21, y: f, tol: 7 };
  };
  const die = to => p => (Math.abs(x(p) - to) < 0.7 ? { x: to * T, tol: 40 } : { x: to * T, y: y(p) > 11 ? undefined : 400, tol: 20 });
  const near = k && k.holder === null && up.reduce((a, p) => (!a || Math.abs(p.x - k.x) + Math.abs(p.y - k.y) < Math.abs(a.x - k.x) + Math.abs(a.y - k.y) ? p : a), null);
  const press = up.filter(p => y(p) > 12 && y(p) < 16.1).sort((a, z) => Math.abs(a.x - 2140) - Math.abs(z.x - 2140))[0];   // den som er nærmest senga under lysekrona
  for (const [i, p] of ps.entries()) {
    const X = x(p), Y = y(p), me = p.id === M.push, stay = { x: b.x + 22 + i % 4 * 38, tol: 24 };
    let g = null;
    if (b.m.done || s.door.open) g = s.door.open || p.hasKey ? { x: d.x + 30, y: d.y + d.h, tol: 12 } : p === near && X > 160 ? { x: k.x + 14, tol: 10, jump: true } : { x: d.x + 90 + 40 * (i % 3), tol: 50 };
    else if (b.st === 4) g = p.sup === b || Math.abs(X - bx - 2) < 2 ? null : Y < 16.5 && X < 95 ? { x: 97 * T, tol: 30 } : { x: 163.5 * T, tol: 60 };
    else if (Y > 17.5 && X < 94) {                                   // i kjelleren: nøkkelen, knappen, og så pressa
      g = !get('gs').m.on ? (k && k.holder === null && !k.loose && p === near ? { x: k.x + 14, tol: 10 } : { x: 88.7 * T, tol: 8 }) : { x: 92 * T, tol: 20 };
    } else if (f === 400 && bx < 23 && b.st !== 2 && b.m.br !== 1) g = me ? push(p) : { x: (3.5 - i * 0.2) * T, tol: 60 };
    else if (b.st === 2) g = p.sup === b ? stay : null;
    else if (f === 400) g = X < 23.4 ? R : me ? push(p) : { x: (27 + i % 3 * 0.5) * T, tol: 60 };
    else if (Y < 11) g = X < 23.4 ? R : b.m.down ? null : die([38.5, 42.3, 46.1][i % 3])(p);
    else if (bx < 66 && f === 640) {
      const stuck = bx > 51 && !get('k1').m.on;
      g = stuck ? (p === press ? (X > 56.4 && Y > 13.2 ? { x: 55.2 * T, y: 600, tol: 14 } : { x: 59 * T, y: 524, tol: 8 }) : { x: (49.5 + i % 3 * 0.6) * T, tol: 40 }) : me ? push(p) : X < bx + 1 ? stay : { x: 63 * T, tol: 40 };
    } else if (!get('gs').m.on) g = X > 78 ? L : X > 71 && bx > 71 ? R : bx <= 71 ? (X > 71.2 ? R : { x: 71.6 * T, y: 640, tol: 12 }) : R;
    else if (X > 85 && b.st !== 4) g = { x: 85.5 * T, tol: 40 };
    else g = me ? push(p) : { x: b.x + 22 + i % 4 * 38, tol: 30, jump: Y > 15.5 && b.m.br >= 0 };
    G[p.id] = g;
  }
  if (s.solo) {                                                       // alene: styr den som dytter, ellers den som er lengst bak
    const move = up.filter(p => G[p.id]); const last = move.sort((a, z) => a.x - z.x)[0];
    if (M.push && up.some(p => p.id === M.push) && level(up.find(p => p.id === M.push)) && G[M.push]) M.steer = M.push; else if (last) M.steer = last.id;
  }
  return G;
};
