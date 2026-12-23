// Hjernen til brett 25. Opp på bobla, over på foldene når de møtes, løp mot dyna og hopp over kulene, kil foten, dytt klokka unna skyggen, og takk.
// Den spiller som folk som har skjønt det: noen dytter fra hver side, og resten hopper på hånda eller står og ser på.
import { present, awake } from '../../js/folk.js';
import { live } from '../bots2.mjs';
import { stroll, X, Y } from '../sky-ting.mjs';
const R = { right: true }, L = { left: true };
export default (s, M) => {
  const G = {}, ps = live(s).filter(present), get = id => s.objects.find(o => o.id === id), z = get('sol'), k = get('klokke'), d = get('dyne'), bob = get('boble'), foot = get('fot'), folds = ['f0', 'f1', 'f2'].map(get), c = (k.x + 40) / 40;
  const hop = (p, more = {}) => ({ ...more, jump: p.ground ? !p.held : p.vy < 0 });
  const h = ['hand0', 'hand1'].map(get).filter(q => !q.off), shadow = h.find(q => q.st === 1), crawl = h.find(q => q.st === 3 && k.m.ring >= k.q.need / 3 && Math.abs(q.x + 60 - k.x - 40) < 230), held = h.find(q => q.st === 2 && q.m.got === 1);
  const pushers = ps.filter(p => awake(s, p) && X(p) > 110).sort((a, b) => a.seat - b.seat);
  // Dytt klokka den veien. Står man på feil side, hopper man over den først, og bestemmer seg ikke om igjen midt oppå
  const push = (p, way) => {
    const U = M.push ||= {}, by = (c - X(p)) * way; if (by > 1.1) U[p.id] = way; else if (U[p.id] !== way || by < -0.4) U[p.id] = 0;
    return U[p.id] ? (way > 0 ? R : L) : { ...(way > 0 ? L : R), jump: by > -2.2 && by < 0.6 && Y(p) > 10.1 && (p.ground ? !p.held : p.vy < 0) || (!p.ground && p.vy < 0) };
  };
  for (const p of ps) {
    const x = X(p), y = Y(p), i = pushers.indexOf(p), g = keys => { G[p.id] = { keys }; };
    if (z.st) { g({ jump: z.st === 2 && (s.tick + p.seat * 31) % 50 < 5 && s.tick % 400 > p.seat * 20 }); continue; }
    if (p.toss) { g(x < 111 && x > 96 ? R : x < 19 && x > 9 ? (x < 18.6 ? R : {}) : {}); continue; }
    if (x < 18.3 && y > 18.5) {                                                    // bobla
      const on = p.sup === bob, spot = 13.5 + ((p.seat * 0.7) % 1.8) - 0.9;
      if (on) g(stroll(p, Math.max(bob.x / 40 + 0.5, Math.min((bob.x + bob.w) / 40 - 0.5, spot)), false, 0.3));
      else if (bob.st === 3 || bob.st === 2 || bob.h > 84) g(stroll(p, 8.6 - (p.seat % 5) * 0.9, false, 0.4));
      else g({ ...stroll(p, spot, false, 0.2), jump: Math.abs(x - 13.5) < 2.2 && (p.ground ? !p.held : p.vy < 0) });
    } else if (x < 44.4) {                                                          // foldene: over når den neste er i rekkevidde
      const at = x > 30 ? folds.findIndex(f => p.sup === f || (p.sup && p.sup.sup === f)) : -1, next = folds[at + 1], top = next ? next.y / 40 : 12, edge = at < 0 ? 29.6 : (folds[at].x + folds[at].w) / 40 - 0.3;
      if (!p.sup) g({ ...R, jump: p.vy < 0 });
      else if (x < 30.1 && at < 0 && x < 29) g(R);
      else if (y - top < 1.9 && y - top > -1.5 && x > edge - 0.9) g(hop(p, R));
      else g(stroll(p, edge - 0.3 - (p.seat % 4) * 0.2, false, 0.2));
    } else if (x < 70.6 || (x < 72 && !p.sup)) {                                                          // småboblene: hopp fra kanten, og la spretten bære videre
      const next = ['b0', 'b1', 'b2'].map(get).find(b => b.x + b.w > p.x + 30);
      if (!p.sup || x > 52.1) g({ ...R, jump: p.vy < 0 && !!p.held });
      else if (x > 48.4 && x < 50.2 && next && next.st > 1) g(stroll(p, 49.2, false, 0.3)); else g({ ...R, jump: x > 50.5 && (p.ground ? !p.held : p.vy < 0) });
    } else if (d.st !== 3 || (x < 99.5 && y < 13)) {                                // dyna
      const b = ['bule0', 'bule1'].map(get).find(b => b.st && b.x / 40 > x - 0.6 && b.x / 40 - x < (b.st === 2 ? 1.9 : 0) || (b.st === 1 && b.m.t > 30 && b.x / 40 - x < 1.6));
      g({ right: true, jump: !!b && (p.ground ? !p.held : p.vy < 0) || (!p.ground && p.vy < 0 && !!p.held) });
    } else if (x < 110.6) { const at = 102.8 + (p.seat % 4) * 0.95; g({ ...stroll(p, at, false, 0.3), ...(foot.st === 0 && Math.abs(x - at) < 1.2 || (y > 11.8 && x > 100.5 && x < 102.4) ? hop(p) : {}) }); }
    else if (held) { const t = c + ((p.seat % 3) - 1) * 0.7; g({ ...stroll(p, t, false, 0.3), jump: Math.abs(x - c) < 2.4 && (p.ground ? !p.held : p.vy < 0) }); }
    else if (shadow || crawl) {                                                     // vekk fra skyggen: samme vei alle sammen
      const o = shadow || crawl, sx = (o.x + 60) / 40;
      if (M.o !== o.id + o.m.k) { M.o = o.id + o.m.k; M.way = sx + 4.2 > 135 ? -1 : sx - 4.2 < 113 ? 1 : c >= sx ? 1 : -1; if (pushers.length < 3 && pushers.length) { const near = [...pushers].sort((a, b) => Math.abs(X(a) - c) - Math.abs(X(b) - c))[0], way = X(near) < c ? 1 : -1; if (Math.abs(c - sx) < 1 && (way > 0 ? sx + 3 < 136 : sx - 3 > 112)) M.way = way; } }
      const clear = Math.abs(c - sx) > 2.8;
      if (clear) g({}); else g(i < 4 ? push(p, M.way) : {});
    } else if ((c < 119 || c > 129) && i < 2) g(push(p, c < 119 ? 1 : -1));   // tilbake mot midten, før den blir stående i hjørnet
    else g(stroll(p, i % 2 ? c - 1.5 - (i >> 1) * 0.95 : c + 1.5 + (i >> 1) * 0.95, false, 0.35));
  }
  // Står en venn i veien på bordet eller før det, hopper man over
  for (const p of ps) { const q = G[p.id]?.keys, w = M.w ||= {}; if (!q) continue; w[p.id] = (q.right || q.left) && !(q.right && q.left) && p.sup && Math.abs(p.x - (M.lx?.[p.id] ?? 1e9)) < 1 ? (w[p.id] || 0) + 1 : p.sup ? 0 : w[p.id]; if (w[p.id] > 8 && ps.some(o => o !== p && Math.abs(o.y - p.y) < 38 && (X(o) - X(p)) * (q.right ? 1 : -1) > 0 && Math.abs(X(o) - X(p)) < 1.1) && (d.st === 3 || !(X(p) > 82 && X(p) < 97))) q.jump = p.ground ? !p.held : p.vy < 0; }
  // Den som bare ser på, rører på seg innimellom, så ingen sovner av å vente
  for (const p of ps) { const q = G[p.id]?.keys; if (q && !q.left && !q.right && !q.jump && s.tick % 400 > 396) q[s.tick % 800 > 400 ? 'left' : 'right'] = true; }
  M.lx = Object.fromEntries(ps.map(p => [p.id, p.x]));
  if (s.solo) {                                                                     // én som styrer to: den bakerste først, og ved klokka den som står nærmest
    const back = [...ps].sort((a, b) => X(a) - X(b))[0], cur = ps.find(p => p.id === M.steer);
    if (z.st) M.steer = ps[(s.tick / 300 | 0) % 2]?.id ?? M.steer;
    else if (back && X(back) < 110 && (!cur || X(cur) > X(back) + 9 || X(cur) > 110) && !(cur && (!cur.sup || X(cur) > 51.2 && X(cur) < 71.5))) M.steer = back.id;
    else if (back && X(back) > 110 && s.tick % 120 === 0) M.steer = [...ps].sort((a, b) => Math.abs(X(a) - c) - Math.abs(X(b) - c))[0].id;
  }
  return G;
};
