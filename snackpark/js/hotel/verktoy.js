// Sveipene fra sim.js: freeX, freeY, above, blockedAt, movePlatform, raise, dropKey. Fylles inn av HOTEL.useSim, så ingen
// filer her trenger å hente sim.js (da ville de ha ventet på hverandre).
import { passes, present, awake, tell } from '../folk.js';
export const tools = {};
export const TICK = 1 / 60;
export const xo = (a, b) => Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
export const yo = (a, b) => Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
export const hit = (a, b) => xo(a, b) > 0 && yo(a, b) > 0;
export const inside = (x, y, z) => x > z.x && x < z.x + z.w && y > z.y && y < z.y + z.h;
export const within = (o, z) => inside(o.x + o.w / 2, o.y + o.h / 2, z);
export const root = p => { let q = p.sup, i = 0; while (q && q.held !== undefined && i++ < 20) q = q.sup; return q; };

// Hvor langt kommer en ting som bare stoppes av vegger, ikke av folk? thin: tynne gulv og det i more holder den også oppe.
export function slideX(s, o, d) {
  for (const w of s.walls) if (w !== o && yo(o, w) > 0 && !passes(w, o)) {
    if (d > 0) { const g = w.x - o.x - o.w; if (g >= 0 && g < d) d = g; } else if (d < 0) { const g = o.x - w.x - w.w; if (g >= 0 && -g > d) d = -g; }
  }
  return d > 0 ? Math.min(d, Math.max(0, s.width - o.x - o.w)) : Math.max(d, Math.min(0, -o.x)) || 0;
}
export function fall(s, o, d, more = []) {
  for (const w of [...s.walls, ...s.thin, ...more]) if (w !== o && xo(o, w) > 0) { const g = w.y - o.y - o.h; if (g >= 0 && g < d) d = g; }
  return d;
}

// ---------- av og på ----------

// En ting som slås på, venter til ingen står i den, og er snill i wait tikk. Svarer sant når den er blitt slik.
export function setOff(s, o, off, wait = 60) {
  if (!!o.off === off) return true;
  if (off) { o.off = true; o.fresh = 0; if (o.type === 'gate' || o.wall) s.walls = s.walls.filter(w => w !== o); return true; }
  const solid = o.wall || o.type === 'belt' || o.type === 'block' || (o.type === 'gate' && !o.on) || o.q?.solid === 'wall';
  if (s.players.some(p => present(p) && hit(p, o)) && (solid || HARM[o.type])) return false;
  o.off = false; o.fresh = s.clock + wait;
  return true;
}
// Dette er farlig å få oppå seg.
const HARM = { spike: 1, crusher: 1, chaser: 1, trap: 1 };

// ---------- nøkkelen hos en som somler ----------

// Har den med nøkkelen ikke kommet nærmere døra på 20 sekunder, kan en venn ta den ved å gå borti. Kalles hvert tikk fra brettets late.
// m: der det huskes, et o.m på brettet.
export function handOver(s, ps, m) {
  const h = s.key && ps.find(p => p.hasKey); if (!h || s.door.open) { m.kwho = -1; return; }
  const far = Math.hypot(h.x - s.door.x, h.y - s.door.y);
  if (m.kwho !== h.seat || far < m.kfar - 40) { m.kwho = h.seat; m.kfar = far; m.kt = s.clock; return; }
  if (s.clock - m.kt < 1200) return;
  const p = ps.find(q => q !== h && !q.carry && awake(s, q) && hit(q, { x: h.x - 6, y: h.y - 6, w: h.w + 12, h: h.h + 12 })); if (!p) return;
  h.hasKey = false; p.hasKey = true; s.key.holder = p.id; tell(s, 'key', p);
}

// Har den med nøkkelen blitt langt igjen (behind) mens andre venter framme (there, også om de har duppet av), glir nøkkelen fra den etter ti sekunder og til
// hvilestedet sitt. Kalles hvert tikk. m.late teller.
export function slip(s, m, there, behind) {
  const h = s.key && s.players.find(p => p.id === s.key.holder);
  m.late = h && !h.carry && !h.ride && behind(h) && s.players.some(p => p !== h && present(p) && there(p)) ? (m.late || 0) + 1 : 0;
  if (m.late > 600) { m.late = 0; tools.dropKey(s, h); }
}
