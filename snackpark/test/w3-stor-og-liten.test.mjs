// Brett 13, «Stor og liten»: roboter som bare bruker venstre, høyre og hopp.
//   node test/w3-stor-og-liten.test.mjs                  kontroll, og hele spill med noen få
//   node test/w3-stor-og-liten.test.mjs spill 1,2,10 3   hele spill, tre frø for hver (alene = øv alene)
//   node test/w3-stor-og-liten.test.mjs slem             sovende, folk som går og kommer, og tilfeldige trykk
import { live, cx, feet, check3, T } from './bots3.mjs';
import { report, mean } from './w3-nudelsnora.test.mjs';

const X = p => cx(p) / T, Y = p => feet(p) / T, obj = (s, id) => s.objects.find(o => o.id === id), F = 14, K = 19, S = F - 3.3;
const go = (p, x, tol = 0.25) => { const at = X(p) + p.vx * 0.12 / T; return { dir: at < x - tol ? 1 : at > x + tol ? -1 : 0 }; };
const near = (list, x) => list.reduce((a, p) => (!a || Math.abs(X(p) - x) < Math.abs(X(a) - x) ? p : a), null);
const on = (p, q) => { let r = p.sup, i = 0; while (r && r.held !== undefined && i++ < 12) { if (r === q) return true; r = r.sup; } return false; };

export function brain13(s, M, r) {
  const G = {}, ps = live(s), idle = M.idle || [], up = ps.filter(p => !idle.includes(p.id)), size = p => p.grow ?? p.size, tung = s.players.length > 5 ? 2 : 1;
  // Hvem gjør hva: den første som er våken i området, blir elefant. I de to etasjene er den siste liten, og resten store
  const ele = up.filter(p => X(p) > 45 && X(p) < 79), big = ele.find(p => p.size > 0) || near(ele, 54.2);
  const lamp = s.objects.filter(o => /^f\d/.test(o.id) && !o.latched)[0], duo = up.filter(p => X(p) > 79 && X(p) < 112.5), small = duo.find(p => p.size < 0) || near(duo, 87.3);
  for (const p of ps) {
    const x = X(p), y = Y(p), z = size(p), i = up.indexOf(p); let g = { dir: 1 };
    const lag = M[p.id] ||= {};
    if (x < 30) g = z > 0 && x > 23.6 ? go(p, 26.6, 0.1) : { dir: z <= 0 && x > 12.5 && obj(s, 'p2').wall ? (x < 15 ? -1 : 1) : 1 };
    else if (x < 42.2) g = { dir: 1, hop: r() < 0.02 };
    else if (x < 79 && !obj(s, 'lykter').on && lamp) {
      const lx = (lamp.x + 20) / T, rider = ele.filter(q => q !== big);
      if (z < 0 && x > 45) g = go(p, 47.3, 0.1);
      else if (z < 0) g = { dir: 1 };
      else if (p === big && z <= 0) g = y < F - 1.6 ? go(p, 54.2, 0.1) : Math.abs(x - 54.2) < 1.6 ? { ...go(p, 54.2, 0.3), hop: Math.abs(x - 54.2) < 1.2 } : { ...go(p, 54.2), hop: x > 59 && x < 60.4 || y > F + 0.3 || x < 63 && x > 61.6 };
      else if (p === big) {
        const load = rider.some(q => on(q, p)), at = Math.abs(x - lx) < 0.35, gap = x > 58.4 && x < 59.8;
        if (y > F + 0.3 && x > 68) g = { dir: 1, hop: true };                                    // gulvet røk: opp igjen
        else if (!load && rider.length && !at) { const w = near(rider, x); g = Math.abs(X(w) - x) > 6 ? go(p, X(w), 1) : go(p, lx, 0.25); if (g.dir > 0 && gap) g.hop = true; if (g.dir < 0 && x > 62.2 && x < 63.4) g.hop = true; }
        else { g = go(p, lx, 0.25); if (g.dir > 0 && gap) g.hop = true; }
        if (!rider.length) g.hop ||= at;
      } else if (y > F + 0.3 && x > 68) g = { dir: 1, hop: true };
      else if (big && big.size > 0) {
        const bx = X(big), mine = on(p, big), d = Math.abs(x - bx);
        if (mine) g = Math.abs(x - lx) < 0.7 && p.sup === big && Math.abs(big.vx) < 60 ? { dir: go(p, lx, 0.15).dir, hop: true } : p.sup === big ? go(p, bx, 0.4) : { ...go(p, bx, 0.3) };
        else if (rider.indexOf(p) < 3) g = d < 1.5 && (p.sup || y < F - 1.2) ? { dir: Math.sign(bx - x), hop: true } : d < 1.7 ? { dir: Math.sign(x - bx) || -1 } : { ...go(p, bx, 1.2) };
        else g = go(p, 48 + (i % 5), 0.4);
        if (p.sup && p.sup !== big && ((g.dir > 0 && x > 59.2 && x < 60.3) || (g.dir < 0 && x > 61.6 && x < 62.7))) g.hop = true;
        if (!p.sup && y > F - 1.4 && x > 59.8 && x < 62.2 && !mine) g = { dir: lag.d || 1 }; else if (g.dir) lag.d = g.dir;
      } else g = go(p, 50 + (i % 6) * 0.95, 0.4);
    } else if (x < 79) g = { dir: 1, hop: (x > 59 && x < 60.3) || (y > F + 0.3 && x > 68) || (z > 0 && x > 58.4 && x < 60) };
    else if (x < 112.5) {
      const done0 = obj(s, 'u0').latched, done1 = obj(s, 'u1').latched;
      if (y < S + 0.2 && x > 89) g = { dir: 1, hop: r() < 0.01 };
      else if (done1) g = { dir: 1, hop: r() < 0.01 };
      else if (p === small) g = z >= 0 || x > 91 ? (y < F - 1.5 && x < 88.3 ? go(p, 87.3, 0.1) : x > 89 ? { dir: -1 } : { ...go(p, 87.3, 0.4), hop: Math.abs(x - 87.3) < 1 && p.sup }) : y < F - 1.5 ? { dir: 1, hop: x > 87.4 } : x > 88.4 ? { dir: -1 } : { ...go(p, 87.2, 0.4), hop: Math.abs(x - 87.2) < 1 };
      else if (z <= 0) { const m = x > 99.9 ? 102 : 92; g = { ...go(p, m, 0.1), hop: Math.abs(x - m) < 0.5 }; }
      else { const at = done0 && x > 99 ? 105.2 : done0 ? 110 : 95.7, k = duo.filter(q => q !== small).indexOf(p); g = go(p, at + (k % 2 ? 0.75 : -0.75) * (tung > 1), 0.3); }
    } else if (x < 127.9 && !obj(s, 'n2').on || (x < 136.3 && y < F - 4)) {
      // Vippa: én stor på plata, de andre på skåla. Den som er oppe, løper bort til knappen
      const her = up.filter(q => X(q) > 112.4 && X(q) < 127.9 && Y(q) > F - 4), stor = her.find(q => q.size > 0) || near(her, 118), v = obj(s, 'vippe'), klar = up.some(q => q !== stor && X(q) > 123.2 && X(q) < 136.5 && (v.y / T > F - 0.5 || Y(q) < v.y / T + 0.4));
      if (y < F - 4 && x > 126.4) g = { dir: 1 };
      else if (p === stor) g = z <= 0 ? (y < F - 1.5 ? go(p, 118, 0.1) : { ...go(p, 118, 0.4), hop: Math.abs(x - 118) < 1 && p.sup }) : go(p, klar ? 121.2 : 118.6, 0.3);
      else g = v.y / T < F - 4.2 && x > 122.8 && y < F - 3 ? { dir: 1, hop: r() < 0.1 } : v.y / T < F - 0.3 && y > v.y / T + 0.5 ? (p !== stor && z <= 0 && x > 119.6 && x < 123 ? go(p, 122.6, 0.15) : go(p, 116 - (i % 4) * 0.8, 0.4)) : go(p, 124 + (i % 3) * 0.95, 0.3);
    } else if (x < 161.5 && y < F + 0.5) {
      // Vent på hverandre før den siste løpeturen
      const all = up.every(q => X(q) > 129);
      g = z <= 0 ? (x < 150 ? { dir: 1 } : { dir: obj(s, 'scene').wall ? -1 : 1 }) : !all && x > 141 && obj(s, 'p3').wall ? go(p, 142 + i, 0.3) : { dir: 1 };
    } else if (y < K - 1.2 && x < 174) g = go(p, 165 + ((i * 7) % 5) * 1.6, 0.4);
    else if (x < 174.3) g = z >= 0 ? go(p, near([168, 170, 172].map(v => ({ x: v * T, w: 0 })), x).x / T, 0.1) : { dir: 1, hop: r() < 0.02 };
    else { const k = s.key; g = !s.door.open && k && k.holder === null && (x > 175 || !k.loose) ? go(p, (k.x + 14) / T, 0.15) : x < 184 ? { dir: 1, hop: r() < 0.03 } : go(p, 192.75, 0.2); }
    // Kommer jeg ingen vei, hopper jeg
    lag.n = g.dir && Math.abs(x - (lag.x ?? -9)) < 0.03 ? (lag.n || 0) + 1 : 0; lag.x = x; if (lag.n > 45) { g = { ...g, hop: true }; if (lag.n > 70) lag.n = 0; }
    G[p.id] = g;
  }
  if (s.solo) {        // én person, to snacks: bytt når denne står i ro og venter på den andre
    M.sw = (M.sw || 0) + 1; const cur = s.players.find(p => p.id === M.steer), other = s.players.find(p => p !== cur), g = G[cur.id] || {};
    (M.tr ||= []).push(X(cur)); if (M.tr.length > 150) M.tr.shift(); if (M.sw < 2) M.tr = [];
    const wait = M.tr.length > 50 && Math.max(...M.tr.slice(-50)) - Math.min(...M.tr.slice(-50)) < 0.4 && !g.hop, loop = M.tr.length > 145 && Math.max(...M.tr) - Math.min(...M.tr) < 4;
    if (!other.done && (cur.done || (M.sw > 60 && (wait || loop)) || (M.sw > 90 && X(cur) > X(other) + 16))) { M.steer = other.id; M.sw = 0; }
  }
  return G;
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) {
  const [what, ns, seeds, only] = process.argv.slice(2), list = ns && ns.split(',');
  if (what === 'spill') process.exit(report(12, brain13, { ns: list || ['1', '2', '3', '5', '10', 'alene'], seeds: +seeds || 1 }).bad ? 1 : 0);
  if (what === 'slem') process.exit(mean(12, brain13, { ns: list && list.map(Number), seeds: +seeds || 1, what: only && only.split(',') }) ? 1 : 0);
  const q = check3(12); console.log(q.errors.length ? 'FEIL ' + q.errors.join('; ') : 'kontroll i orden', q.warnings.join('; '));
  const bad = q.errors.length + report(12, brain13, { ns: ['1', '2', '3', '5', '10', 'alene'], seeds: 1 }).bad + mean(12, brain13, { ns: [3], seeds: 1 });
  console.log(bad ? `${bad} FEIL` : 'alt i orden'); process.exit(bad ? 1 : 0);
}
