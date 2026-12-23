// Hjernen til brett 24. Den som er dør, går dit den skal stå og ser riktig vei. De andre går inn i nærmeste ramme, eller stuper i den.
import { present, awake } from '../../js/folk.js';
import { live } from '../bots2.mjs';
import { stroll, overHeads, X, Y } from '../sky-ting.mjs';
import { Y as F, PEGS, AIR, S } from '../../js/w5/jegdor.js';

// Øyene: [fra, til, der den som bærer skal stå, rammene]. Hull og småskyer regnes ut
const E = 222.5 + S + 21, END = 7 + AIR.length;
const ISLE = [[0, 11, 10.5, [3, 7.4]], [17.5, 28, 27.5, [21.2, 24.9]], [33.5, 75, 74.5, [39.4, 51, 60.6, 68.5]], [84.4, 102, 101.5, [88, 95.5]], [114, 134, 133.5, [117.4, 125.1]], [114 + S, 124 + S, 0, [116.9 + S, 121.4 + S]], [134 + S, 173 + S, 172.5 + S, [142.6 + S, 147.4 + S, 162.5 + S]], ...AIR.map(([x, y, d]) => [x, x + 4, x + (d > 0 ? 3.5 : 0.5), [x + (d > 0 ? 0.75 : 3.25)], y, d]), [E, E + 17, E + 14, [E + 8.8, E + 12.2]]];
const CL = 6, BE = 5, HX = 134 + S;
const isle = p => { let b = 0, bd = 99; ISLE.forEach(([a, c, , , y], i) => { const d = Math.max(a - X(p), X(p) - c, 0) + (y ? Math.max(0, Math.abs(Y(p) - y) - 0.5) * 0.7 : 0); if (d < bd) { bd = d; b = i; } }); return b; };
export default (s, M) => {
  const G = {}, ob = id => s.objects.find(o => o.id === id), ps = live(s).filter(p => present(p)), list = ps.filter(p => awake(s, p)), o = ob('dora'), lone = (list.length < 2 && !s.solo) || (list.length < 4 && !s.solo && s.clock - s.best.at > 1500), c = ob('heis');
  const w = o.st === 1 || o.st === 2 ? s.players.find(p => p.id === o.m.id) : null, at = w ? { x: w.x, w: w.w, y: w.y, h: w.h } : { x: o.x, w: o.w, y: o.y, h: o.h }, wx = X(at), wy = Y(at), wi = isle(at), f = o.m.f;
  const fr = s.objects.filter(q => q.type === 'karm' && !q.off);
  const go = (p, x, tol = 0.15, jump = false) => {
    if (p !== w && p.sup) for (const k of fr) { const d = k.x / 40 + k.w / 80 - X(p), a = x - X(p); if (d * a > 0 && Math.abs(a) > Math.abs(d) + 0.4 && Math.abs(d) < 1.75 && Math.abs(d) > 0.9 && Math.abs(k.y / 40 + k.h / 40 - Y(p)) < 1) jump = true; }   // hopp over rammer på veien
    G[p.id] = { keys: stroll(p, x, jump, tol) }; }, wall = !ob('v0').latched ? -1 : !ob('v1').latched ? 1 : 0, left = [0, 1, 2].filter(i => !ob('h' + i).off && !ob('h' + i).latched);
  const lift = Math.abs(wx - c.x / 40 - 2) < 2.4 && wy < 23.2 && wy > 7 && wx > HX - 10 && wx < HX - 5;
  const ring = [0, 1, 2, 3].filter(q => ob('b' + q).st !== 3), aim = wi === 4 && ring.length ? (ring[0] ? ring[0] : -1) : 0;   // -1: den til venstre
  const up6 = ob('mur').st !== 3;                                                                   // veggen står: skyt den ned
  // Stå stille ved en knagg og se dit døra skal peke: et lite trykk om den ser feil vei, og så hendene fra tastene
  const turn = (p, x, d) => { if (Math.abs(X(p) - x) > 0.55) go(p, x, 0.3); else G[p.id] = { keys: p.face !== d && s.tick % 24 < 3 ? { left: d < 0, right: d > 0 } : {} }; };
  // Inn i en ramme. Er det en i gulvet, stuper man i den fra det høye brettet når det trengs
  const enter = (p, i) => {
    if (p.kin && p.sup) return go(p, X(p) + (p.seat % 2 ? -1.6 : 1.6));                              // satt ned i en ramme: ut, og inn igjen
    const I = ISLE[i], x = X(p), y = Y(p), F2 = i === 2 ? (x < 59 ? [39.4, 51] : [68.5]) : i === 3 ? [95.5] : i === 4 && aim >= 0 ? [125.1] : i === CL && !up6 ? [142.6 + S, 147.4 + S, 155.4 + S] : I[3];
    if (i === CL && y > 8.3) return go(p, 138.2 + S);
    const k = F2.reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) ? b : a)); if (i === CL && up6 && p.seat % 3 === 0) { if (x < 163 + S) return dive(p, 155.4 + S, F.TOP); } if (![68.5, 95.5, 125.1].includes(k)) return go(p, k, 0.1);
    return dive(p, k, F.B, i);
  };
  const dive = (p, k, B, i = 9) => {
    const x = X(p), y = Y(p), b0 = k - 5.9, b1 = k - 3.6, high = i >= 3 || p.seat % 2 || (y < B - 1 && y > B - 4.5 && x < k);                                  // trinnet, det høye brettet, og så ned
    if (!high) return go(p, k, 0.1, Math.abs(x - k) < 2.3 && Math.abs(x - k) > 1.2);
    if (y > B - 1) return go(p, x > b0 + 1.6 && x < k - 1 ? b0 - 0.6 : b0 + 0.6, 0.2, x > k ? x < k + 1.7 : x < b0 + 1.2 && x > b0 - 1.6);
    if (y > B - 3) return go(p, b1 + 0.6, 0.2, x > b0 + 0.6);
    if (y > B - 4.5 && p.sup) return go(p, k, 0.1); return go(p, k, 0.1);
  };
  for (const p of list) {
    const i = isle(p), D = ISLE[i][5] || 1;
    if (p !== w && p.toss && !p.sup && f === D && !aim && wi !== BE && !lift) { G[p.id] = { keys: { right: f > 0, left: f < 0 } }; continue; }   // i lufta: hold fram
    if (o.st === 3) { if (i === END) enter(p, i); else enter(p, i); continue; }
    if (p === w) {
      if (Math.abs(X(p) - 155.4 - S) < 1.1 && Y(p) > 8.3) { G[p.id] = { keys: { right: true, jump: s.tick % 40 < 20 } }; continue; }
      if (Y(p) > F.B + 0.3 && [68.5, 95.5, 125.1].some(k => Math.abs(X(p) - k) < 1.1)) { G[p.id] = { keys: { right: true, jump: s.tick % 40 < 20 } }; continue; }   // opp av hullet
      if (i === 2 && wall && X(p) < 59) { if (Y(p) > F.B - 2.5) { const L = X(p) < 45.5; go(p, 45.5, 0.2, (L && X(p) > 39.9 && X(p) < 43.6) || (!L && X(p) > 47.4 && X(p) < 51.4)); } else if (lone) turn(p, 45.5, wall); else { const t = wall < 0 ? 44.4 : 46.6; if (Math.abs(X(p) - t) > 0.4) go(p, t, 0.3); else G[p.id] = { keys: p.face !== wall ? { left: wall < 0, right: wall > 0 } : {} }; } continue; }
      if (aim) { const t = lone ? (aim < 0 ? 115.2 : 133.2) : aim < 0 ? 114.55 : 133.45, d = aim < 0 ? -1 : 1; if (lone && Math.abs(X(p) - t) < 1) turn(p, t, d); else if (Math.abs(X(p) - t) > 0.35) go(p, t, 0.1, Math.abs(X(p) - t) > 1.2 && [123.6, 126.6].some(q => Math.abs(X(p) - q) < 0.6)); else G[p.id] = { keys: p.face !== d ? { left: d < 0, right: d > 0 } : aim === 3 && list.length > 1 && s.tick % 47 < 20 ? { jump: true } : {} }; continue; }
      if (i === 4) { go(p, 116.5 + S, 0.2, X(p) > 122.6 && X(p) < 124); continue; }
      if (i === BE || lift) { const t = lone ? c.x / 40 + 2.9 : c.x / 40 + 3.3; if (!lift && c.y > F.B * 40 - 4) go(p, t, 0.2); else if (lift) { if (Math.abs(X(p) - t) > 0.35) go(p, t, 0.25); else G[p.id] = { keys: p.face < 0 ? { right: true } : {} }; } else go(p, 122.5 + S); continue; }
      if (i === CL && up6 && !lone) { if (Math.abs(X(p) - 160 - S) > 0.6) go(p, 160 + S, 0.4, X(p) > 153.2 + S && X(p) < 154.4 + S); else G[p.id] = { keys: p.face < 0 ? { right: true } : {} }; continue; }
      const e = ISLE[i][2]; if (lone && i <= CL) { const k = [10.2, 27.3, 74.2, 101.2, 0, 0, up6 ? 160 + S : 172.2 + S][i]; if (Math.abs(X(p) - k) < 1) turn(p, k, 1); else go(p, k, 0.15); continue; }
      if (i === CL && X(p) < 158 + S) { go(p, e, 0.2, X(p) > 153.2 + S && X(p) < 154.4 + S); continue; } if (i === 2 && X(p) < 74) { go(p, e, 0.2, X(p) > 39.9 && X(p) < 43.6 || X(p) > 66 && X(p) < 67.2); continue; } if (i === 3 && X(p) < 97) { go(p, e, 0.2, X(p) > 93 && X(p) < 94.3); continue; }
      if (X(p) < e - 0.4 || X(p) > e + 0.45) go(p, e, 0.3); else G[p.id] = { keys: p.face !== D && s.tick % 30 < 3 ? { right: D > 0, left: D < 0 } : {} }; if (i === END) go(p, E + 14); continue;
    }
    // I et hull: trykk på knappen, og hjem igjen gjennom ramma
    const hole = [0, 1, 2].find(h => X(p) > HX - 0.4 && X(p) < HX + 5 && Math.abs(Y(p) - F.HOLES[h]) < 2 && Y(p) > 9); if (hole !== undefined && Y(p) > 8.4) { go(p, ob('h' + hole).latched || ob('h' + hole).off ? 138.2 + S : 136.4 + S, 0.1); continue; }
    if (i === 2 && Y(p) < F.B - 3.6 && (X(p) < 40 || X(p) > 51) && X(p) < 59) { go(p, X(p) < 40 ? (ob('v0').latched ? 40.4 : 37.2) : ob('v1').latched ? 51 : 53.8, 0.1); continue; }
    if (o.st === 0) {                                                                                  // døra henger: ta den, eller bruk den når alt er klart
      const onLift = o.m.peg === 'n11', ready = lone && (onLift ? true : wi === 2 && wall && wx < 59 ? f === wall : aim ? (f < 0) === (aim < 0) && Math.abs(wx - (aim < 0 ? 115.2 : 133.2)) < 0.4 : f === D && [10.2, 27.3, 74.2, 101.2, up6 ? 160 + S : 172.2 + S, ...PEGS.slice(15, 15 + AIR.length)].some(x => Math.abs(x - wx) < 0.4));
      if (ready) { if (onLift && !(left.length ? Math.abs(c.y / 40 - F.HOLES[o.m.hole ?? left[0]]) < 0.1 && o.m.stop < 200 : c.y <= F.TOP * 40 + 2)) { if (i === BE && X(p) < HX - 9.9) go(p, 118 + S, 0.3); else go(p, 123 + S, 0.3); continue; } enter(p, i); continue; }
      if (lone && i === wi && wall && i === 2 && wx < 59) { go(p, o.m.skip === p.id ? wx - wall * 2.2 : wx + wall * 0.01, 0.1, Y(p) > F.B - 2.5); if (o.m.skip !== p.id && (X(p) - wx) * wall > -0.8) go(p, wx - wall * 2.4, 0.1); if ([41.1, 43.1, 47.9, 49.9].some(q => Math.abs(X(p) - q) < 0.4)) G[p.id].keys.jump = true; continue; }
      if (lone && i === wi && aim && Math.abs(wx - (aim < 0 ? 115.2 : 133.2)) > 2) { go(p, o.m.skip === p.id || (X(p) - wx) * f > -0.9 && p.dir !== f ? wx - f * 2.4 : wx + f, 0.1); continue; }   // den henger på feil side av øya: gå inn i den den veien den peker, og ta den med
      if (lone && i === wi && aim) { const d = aim < 0 ? -1 : 1; if (f !== d) { go(p, o.m.skip === p.id || (X(p) - wx) * d > -1.2 ? wx - d * 2.5 : wx, 0.1); continue; } }
      if (lone && i === wi && f !== D && !aim) { const b = 1.4; go(p, o.m.skip === p.id || (X(p) - wx) * D > -0.9 && p.dir !== D ? wx - D * b : wx + D, 0.1); continue; }
      if (i === 4 && !aim) { go(p, 116.5 + S, 0.2, X(p) > 122.6 && X(p) < 124); continue; }                 // broa er der: knaggen på den andre siden får døra til å komme
      if (i === wi && Math.abs(Y(p) - wy) < 4.5) { go(p, wx, 0.1, Y(p) > wy + 1 && Math.abs(X(p) - wx) < 5); continue; }
      enter(p, i); continue;
    }
    if (wi > i || lift) { if (i === CL && Y(p) < 8.3 && lift) { go(p, 136.2 + S); continue; } if (lift && i > BE) { go(p, 136.2 + S); continue; } if (lift && !left.length && c.y > F.TOP * 40 + 3) { go(p, 117 + S + p.seat * 0.5, 0.3); continue; } enter(p, i); continue; }
    if (wi === i) {
      if (i === 2 && wall && X(p) < 59 && wx < 59) { if (Y(at) < F.B - 2.5 && f === wall && w && Math.abs(w.vx) < 10) enter(p, i); else go(p, X(p) < 45 ? 37 : 52, 0.4); continue; }
      const e = ISLE[i][2]; if (i === 2 && X(p) < 59) { go(p, 64, 0.2, X(p) > 39.9 && X(p) < 43.6); continue; }
      if (i === END) { go(p, E + 11 - p.seat * 0.4, 0.3); continue; }
      if (i === 4) { if (!aim) go(p, 116.5 + S, 0.2, X(p) > 122.6 && X(p) < 124); else if ((f < 0) === (aim < 0) && w && Math.abs(wx - (aim < 0 ? 114.55 : 133.45)) < 1) enter(p, i); else go(p, aim < 0 ? 118.9 : 128, 0.4, X(p) > 122.6 && X(p) < 124); continue; }
      if (i === CL && up6) { if (f > 0 && wx > 157 + S) enter(p, i); else go(p, 151 + S - p.seat * 0.3, 0.4); continue; }
      if (e && (wx - e) * D > -0.6 && f === D) enter(p, i); else if (i <= CL && i !== BE) go(p, i === 2 ? 62 : ISLE[i][3][0] + 1.6, 0.4); else if (i === BE) go(p, 119.9 + S, 0.3); continue;
    }
    // Lenger framme enn døra: neste knagg tar den hit
    const k = i > CL && i < END ? PEGS[8 + i] : PEGS.find((x, j) => j > o.m.best && x > ISLE[i][0]); go(p, i === END ? E + 2.6 : k ?? E + 2.6, 0.1);
  }
  if (list.length > 1) overHeads(s, M, G, list);
  if (s.solo) { const busy = p => { const k = G[p.id]?.keys; return k && (k.left || k.right || k.jump); }, me = list.find(p => p.id === M.steer); if (!me || !busy(me) || s.tick % 900 < 2) M.steer = ([...(w && awake(s, w) ? [w] : []), ...list].find(p => p && busy(p)) || list[0])?.id ?? M.steer; }
  return G;
};
