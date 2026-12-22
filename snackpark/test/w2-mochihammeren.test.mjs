// Brett 9, «Mochihammeren»: roboter som bare bruker venstre, høyre og hopp. Samme valg som w2-offervilje.test.mjs:
//   node test/w2-mochihammeren.test.mjs [spill 1,2,10 3 | strekk 1,3 10 | slem 2]
import { LEVELS } from '../js/levels.js';
import { brain, cx, feet, live, T } from './bots2.mjs';
import { main } from './w2-offervilje.test.mjs';

const obj = (s, id) => s.objects.find(o => o.id === id);
// En hammer mellom hx0 og hx1 må holdes: først fra denne siden (near), så fra den andre (far). dance: danser på knappen.
function pair(s, M, G, near, far, hx0, hx1, dance, from) {
  const ps = live(s); if (ps.length < 2 || s.door.open) return;
  const behind = ps.filter(p => cx(p) < hx0 * T && cx(p) > from * T), under = ps.filter(p => cx(p) >= hx0 * T && cx(p) <= hx1 * T), ahead = ps.filter(p => cx(p) > hx1 * T && cx(p) < (hx1 + 14) * T);
  if (!behind.length && !under.length) return;
  const by = (a, x) => a.reduce((q, p) => (Math.abs(cx(p) - x * T) < Math.abs(cx(q) - x * T) ? p : q)), put = (p, x) => { G[p.id] = { x: x * T + (dance ? (s.tick % 80 < 40 ? 12 : -12) : 0), tol: dance ? 5 : 12 }; };
  const keep = (k, a, x) => { if (!a.length) return null; const q = a.find(p => p.id === M[k]) || by(a, x); M[k] = q.id; return q; };
  const h = keep('h' + near, behind, near), f = keep('f' + far, ahead, far);
  if (f) put(f, far);
  if (h && !(f && Math.abs(cx(f) - far * T) < 30)) put(h, near);
  const up = s.objects.find(o => o.type === 'crusher' && Math.abs(o.x - hx0 * T) < 3);
  for (const p of behind) if (p !== h && !up.on) G[p.id] = { x: (near - (dance ? 3.4 : 1.8)) * T, tol: 30 };
}
export function brain9(s, M) {
  const G = brain(s, M), ps = live(s), n = ps.length;
  pair(s, M, G, 26, 36, 28.5, 33.5, false, 20);
  pair(s, M, G, 43.5, 54.2, 46.6, 52, true, 34);
  if (s.gcp === 4) for (const p of ps) if (!p.hasKey) G[p.id] = { x: s.cps[5].x + 18, tol: 40 };
  // To etasjer: annenhver oppe og nede
  const zone = ps.filter(p => cx(p) > 74.4 * T && cx(p) < 96.6 * T), k = s.key;
  if (n > 1 && zone.length && !s.door.open) {
    M.up ||= {}; ps.forEach((p, i) => { if (M.up[p.id] === undefined) M.up[p.id] = Object.values(M.up).filter(Boolean).length < Object.values(M.up).filter(v => !v).length; });
    const up = p => feet(p) < 7 * T, U = zone.filter(p => M.up[p.id]), D = zone.filter(p => !M.up[p.id]);
    if (!U.length || !D.length) { zone.forEach((p, i) => { M.up[p.id] = i % 2 === 0; }); }
    const h11 = obj(s, 'h12'), h12 = obj(s, 'h13'), h13 = obj(s, 'h14');
    U.forEach((p, i) => { const x = cx(p) / T;
      if (!up(p) || x < 86.3) G[p.id] = h11.on && up(p) ? { x: 92.1 * T, y: 6.6 * T, tol: 12 } : { x: (84.6 - 0) * T, y: 6.6 * T, tol: 40 };
      else if (x < 90.2) G[p.id] = { x: 92.1 * T, y: 6.6 * T, tol: 12 };
      else if (D.some(q => cx(q) / T < 91.2) && i === 0) G[p.id] = { x: 92.1 * T, y: 6.6 * T, tol: 12 };
      else if (!h13.on) G[p.id] = { x: 92.2 * T, y: 6.6 * T, tol: 24 };
    });
    D.forEach((p, i) => { const x = cx(p) / T;
      if (x < 87.4) G[p.id] = U.some(q => cx(q) / T < 90.2) ? (i === 0 ? { x: 85.5 * T, y: 11 * T, tol: 12 } : { x: 83 * T, y: 11 * T, tol: 60 }) : h12.on ? { x: 93 * T, y: 11 * T, tol: 12 } : { x: 86 * T, y: 11 * T, tol: 30 };
      else if (U.some(q => cx(q) / T < 96.5) && x < 93.6 && (i === 0 || x < 92)) G[p.id] = { x: 93 * T, y: 11 * T, tol: 12 };
    });
  }
  if (s.gcp === 5) {
    const b = obj(s, 'bro'), near = ps.filter(p => cx(p) < 105.4 * T && cx(p) > 97 * T), h = ps.find(p => p.hasKey);
    const open = b.m.a === 3 && b.m.t < 60;
    if (!open && near.length) { const pr = near.reduce((q, p) => (cx(p) > cx(q) ? p : q)); for (const p of near) if (!k || k.holder !== null || G[p.id].jump !== true) G[p.id] = p === pr && b.m.a === 0 ? { x: 103.8 * T, tol: 12 } : { x: 101.4 * T, tol: 30 }; }
    else for (const p of near) if (!s.door.open && p !== h) G[p.id] = { x: 112.4 * T, tol: 30 };
  }
  return G;
}

// Er to stengt inne mellom hamrene oppe, og ingen er nede for å holde, går én i piggene med vilje og begynner på nytt.
export function giveUp(s, p, asleep) {
  const box = q => feet(q) < 7 * T && cx(q) > 90 * T && cx(q) < 93.4 * T, ps = live(s).filter(q => !asleep.includes(q.id)), k = ps.filter(box);
  if (s.gcp !== 4 || k.length < 2 || k[k.length - 1] !== p || obj(s, 'h14').on || ps.some(q => feet(q) > 7 * T && cx(q) > 76 * T)) return null;
  return { left: cx(p) > 90.9 * T, right: cx(p) < 90.7 * T };
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) main(LEVELS.findIndex(l => l.id === 'mochihammeren'), brain9, giveUp);
