// Brett 12, «Din lykt»: roboter som bare bruker venstre, høyre og hopp, og bare vet det de har sett i lyset.
//   node test/w3-din-lykt.test.mjs                   kontroll, og hele spill med 1, 2, 3, 5, 10 og alene
//   node test/w3-din-lykt.test.mjs spill 1,2,10 3    hele spill, tre frø for hver. alene: n = 0
//   node test/w3-din-lykt.test.mjs slem 3 1 sovner   folk som sover, går og kommer på verst mulige sted
import { createState, step } from '../js/sim.js';
import { LEVELS } from '../js/levels.js';
import { HUMAN, play3, check3, live, cx, feet, get, rng, T } from './bots3.mjs';
import { holds } from '../js/folk.js';

const LV = LEVELS.findIndex(L => L.id === 'din-lykt'), obj = (s, id) => s.objects.find(o => o.id === id);
const X = p => cx(p) / T, F = p => feet(p) / T, lit = (s, id) => !!obj(s, id)?.latched, mid = o => (o.x + o.w / 2) / T;
const go = (x, more) => ({ x: x * T, tol: 14, ...more });

// Går bortover og hopper fra kanten når det er noe å lande på. Venter når det er mørkt foran.
function walk(s, p, tx, q) {
  const dir = Math.sign(tx - X(p)), k = { right: dir > 0, left: dir < 0, jump: false };
  if (Math.abs(tx - X(p)) < 0.2) return { keys: {} };
  if (s.tick - (q.sist || 0) > 2) q.aim = null; q.sist = s.tick;      // hoppet i noe annet enn dette
  if (!p.sup) { const a = q.aim, m = a && (a.w > 160 ? 0 : (a.x + a.w / 2 - cx(p) - p.vx * 0.12) * dir); return { keys: { right: m < -4 ? dir < 0 : dir > 0, left: m < -4 ? dir > 0 : dir < 0, jump: q.hold-- > 0 } }; }
  const o = p.sup, edge = dir > 0 ? o.x + o.w - p.x - p.w : p.x - o.x;      // så langt til hele foten er ved kanten
  const joined = [...s.full, ...s.thin].some(r => r !== o && r.y === o.y && (dir > 0 ? Math.abs(r.x - o.x - o.w) < 2 : Math.abs(r.x + r.w - o.x) < 2));
  if (o.held !== undefined && s.tick % 40 < 9) q.aim = { x: cx(p) + dir * 60, w: 0 };
  if (o.held !== undefined && s.tick % 40 < 9) return { keys: { ...k, jump: true } };
  if (o.held === undefined && !joined && edge < q.nerve) {
    const lands = [...s.full, ...s.thin, ...(s.decks || [])].filter(r => r !== o && holds(r, p) && (r.y - o.y) > -95 && (r.y - o.y) < (r.type === 'stone' ? 120 : 170) && (dir > 0 ? r.x >= o.x + o.w - 4 && r.x - o.x - o.w < 130 : r.x + r.w <= o.x + 4 && o.x - r.x - r.w < 130) && r.st !== 1);
    const end = dir > 0 ? o.x + o.w : o.x, under = s.full.some(r => r !== o && r.kind && r.y > o.y && r.y - o.y < 300 && r.x < end + dir * 60 && r.x + r.w > end + dir * 60);
    if (!lands.length && under) return { keys: k };      // bare å hoppe ned
    if (!lands.length) return edge < 0 ? { keys: { left: dir > 0, right: dir < 0 } } : { keys: {} };
    if (s.players.some(r => r !== p && !r.done && !(r.nap > 200) && lands.some(l => r.sup === l && l.w < 90))) return { keys: {} };      // la den foran komme seg videre først
    q.hold = 14; q.aim = lands.reduce((a, b) => (dir * (a.x - b.x) < 0 ? a : b)); return { keys: { ...k, jump: true } };
  }
  // Står noen i veien, hopper man over dem
  if (!(edge < 60 && !joined) && s.players.some(r => r !== p && !r.done && Math.abs(r.y - p.y) < 30 && (dir > 0 ? r.x - p.x - p.w : p.x - r.x - r.w) >= 0 && (dir > 0 ? r.x - p.x - p.w : p.x - r.x - r.w) < 12) && (s.tick + 13 * Number(p.id.slice(1))) % 30 < 9) { q.aim = o.type === 'stone' ? null : { x: cx(p) + dir * 80, w: 0 }; q.hold = 10; return { keys: { ...k, jump: true } }; }
  // Et trinn eller noen som ikke flytter seg: hopp
  if (q.sx === p.x) q.st = (q.st || 0) + 1; else q.st = 0; q.sx = p.x;
  if (q.st > 9) { q.st = -20; q.hold = 12; q.aim = null; return { keys: { ...k, jump: true } }; }
  return { keys: { ...k, jump: q.hold-- > 0 } };
}

export function brain12() {
  const me = {}, seen = new Set(); let r = null;
  return (s, M) => {
    r ||= rng((M.seed || 1) * 77 + s.players.length); const g = {}, ps = live(s), busy = [], L = obj(s, 'lykta'), all = s.objects;
    const job = (p, v, must = true) => { g[p.id] = v; if (must && v && !(v.keys && !v.keys.left && !v.keys.right && !v.keys.jump && p.sup)) busy.push(p.id); };
    for (const p of ps) { const q = me[p.id] ||= { nerve: 14, hold: 0 }; if (s.tick % 50 === 0) q.nerve = 6 + r() * 16; }
    const awake = ps.filter(p => !(M.sleep || []).includes(p.id));
    const own = pre => all.filter(o => o.id.startsWith(pre) && o.type === 'button' && !o.latched), W = (p, x) => walk(s, p, x, me[p.id]), hop = (p, x, y) => (Math.abs(X(p) - x) < 0.3 && p.sup ? { keys: { jump: s.tick % 40 < 8 } } : y === undefined ? W(p, x) : go(x, { y: y * T, tol: 10 }));
    const spread = (i, a, b) => (ps.length > 5 ? b - (b - a) * i / (ps.length - 1) : a + (b - a) * ((i * 0.37) % 1));
    const carrier = L.who && get(s, L.who);
    if (!M.fam) M.fam = 0;
    for (const p of ps) { const q = me[p.id]; if (!q.pos || Math.hypot(p.x - q.pos.x, p.y - q.pos.y) > 100) { q.pos = { x: p.x, y: p.y }; q.sx2 = 0; } else q.sx2++; }      // hvor lenge har han stått fast omtrent her?
    ps.forEach((p, i) => {
      const x = X(p), f = F(p), q = me[p.id];
      if (p.hasKey || s.door.open) return job(p, go((s.door.x + 30) / T, { y: 11 * T, tol: 12 }));
      // Dytter to mot hver sin vei, hopper man over den andre, som folk gjør
      if (x < 17 && q.sx2 > 90 + 50 * i && s.tick % 90 < 26 && !own('a').some(o => o.who === p.id && Math.abs(mid(o) - x) < 0.4)) { const o = own('a').find(o => o.who === p.id); if (o) return job(p, { keys: { left: mid(o) < x, right: mid(o) > x, jump: true } }); }
      if (x < 17) { const o = own('a').find(o => o.who === p.id && !lit(s, 'ga')); return o ? job(p, go(mid(o), { tol: 10, jump: true })) : lit(s, 'ga') ? job(p, go(spread(i, 17.6, 23.8))) : (g[p.id] = null); }
      if (x < 45) {
        if (!lit(s, 't1')) return obj(s, 't1').who === p.id ? job(p, x > 33.5 && f > 10.9 ? hop(p, 35) : W(p, 35)) : (g[p.id] = go(spread(i, 17.6, 23.4), { tol: 30 }));
        if (!lit(s, 't2')) return obj(s, 't2').who === p.id ? job(p, (q.back = !(x < 24.6 && p.sup) && (q.back || (p.sup && x > 25 && f > 10.1))) ? W(p, 23.5) : W(p, 46.4)) : (g[p.id] = x > 33 ? null : go(spread(i, 17.6, 23.4), { tol: 30 }));
        return job(p, W(p, 47));
      }
      if (x < 52 && !lit(s, 't2')) return job(p, obj(s, 't2').who === p.id ? hop(p, 46.4) : null);
      if (x < 72.5 && !lit(s, 'gh')) {
        if (!carrier) return p === ps.reduce((a, e) => (Math.abs(X(e) - 54.1) < Math.abs(X(a) - 54.1) ? e : a)) ? job(p, go(54.3)) : (g[p.id] = x < 52.5 ? go(spread(i, 53, 55.5)) : null);
        const H = own('h'); for (const o of H) if (Math.hypot(mid(o) - mid(L), (o.y - L.y) / T) < 5.4) seen.add(o.id);
        const spot = o => { const y = (o.y + o.h) / T + 1.4; return Math.abs(x - mid(o)) < 0.35 && Math.abs(f - y) < 0.1 ? { keys: { jump: s.tick % 40 < 8 } } : go(mid(o), { y: Math.round(y) * T, tol: 10 }); };
        const mine = H.find(o => o.who === p.id && seen.has(o.id));
        if (mine && p.sup && p.sup.w && f < 9.5 && Math.round((mine.y + mine.h) / T + 1.4) > f + 1.5) { const d = p.sup.x + p.sup.w / 2 > cx(p) ? -1 : 1; return job(p, { keys: { left: d < 0, right: d > 0, jump: q.sx2 > 40 && s.tick % 40 < 9 } }); }      // to etasjer ned: ut over nærmeste kant
        if (mine) return job(p, spot(mine));
        if (p === carrier) { const o = H.filter(o => !seen.has(o.id)).sort((a, b) => Math.hypot(mid(a) - x, a.y / T - f) - Math.hypot(mid(b) - x, b.y / T - f))[0]; return o ? job(p, go(mid(o), { y: Math.round((o.y + o.h) / T + 1.4) * T, tol: 40 })) : (g[p.id] = null); }
        const other = H.find(o => o.who !== p.id && Math.abs(mid(o) - x) < 1.1 && Math.abs((o.y + o.h) / T + 1.4 - f) < 0.6);      // «flytt deg litt, du står under min!»
        if (other) return (g[p.id] = go(mid(other) + (x < mid(other) ? -1.5 : 1.5), { y: feet(p), tol: 8 }));
        const stuck = ps.find(o => o !== p && Math.abs(X(o) - x) < 1.3 && Math.abs(F(o) - f) < 1.1 && f < 10.5 && H.some(b => b.who === o.id) && me[o.id].sx2 > 180);      // «slipp meg forbi!»
        if (stuck) return (g[p.id] = go(66 + 0.4 * i, { y: 11 * T, tol: 40 }));
        return (g[p.id] = x < 52.7 ? go(spread(i, 53, 55.5)) : null);
      }
      if (!lit(s, 'loft')) {
        const n1 = obj(s, 'n1').who === p.id;
        if (n1 && x > 85.5 && x < 87.4 && f < 7 && carrier !== p) return job(p, W(p, 84.4));      // uten lys er det ingen vits: ned igjen etter lykta
        if (n1 && x > 85.5 && f < 8) return job(p, x > 99.2 ? hop(p, 100.3) : W(p, 100.3));
        if (n1 && carrier && carrier !== p && X(carrier) < 72.7 && x > 72.7) return (g[p.id] = null);
        if (n1 && carrier && carrier !== p && s.solo && x < 72.7 && X(carrier) < 72.7) return (g[p.id] = null);
        if (x > 87 && x < 99.3 && f > 7 && f < 8.1) return job(p, W(p, 84.7));      // nede i gropa på loftet: tilbake etter lyset
        if (x < 72.5) return job(p, go(spread(i, 73.6, 78.6), { y: 11 * T, tol: 40 }), n1 || p === carrier || !s.solo || busy.length === 0);
        if (n1) return carrier === p ? job(p, f > 9.5 ? go(80.8, { y: 9.2 * T, tol: 20 }) : f > 8 ? go(83.3, { y: 7.7 * T, tol: 16 }) : f > 6.6 ? go(84.7, { y: 6.5 * T, tol: 16 }) : W(p, 89.5)) : job(p, carrier && s.tick % 120 < 40 ? W(p, X(carrier) + 2) : go(X(carrier || p), { tol: 6, y: 11 * T }));      // bare en ny berøring teller, så gå unna og prøv igjen
        if (p === carrier && f < 10) return job(p, go(78.9, { y: 11 * T }));
        return (g[p.id] = go(spread(i, 73.6, 78.6), { y: 11 * T, tol: 40 }));
      }
      if (x > 79 && x < 86 && f < 9.8) return job(p, p.sup && p.sup.held === undefined ? W(p, 78.4) : go(78.4, { y: 11 * T, tol: 30 }));      // ned fra trappa igjen
      if (x < 102 && !(x > 98.5 && f < 8)) return job(p, go(spread(i, 103, 105.5), { y: 11 * T, tol: 28 }));
      if (x < 102) return job(p, W(p, 103));
      if (!lit(s, 'lyst')) {
        const n2 = ps.find(e => obj(s, 'n2').who === e.id), top = ps.find(e => X(e) > 107.8 && F(e) < 7.3) || n2, low = awake.filter(e => e !== top), lead = low.includes(carrier) ? carrier : low.reduce((a, e) => (!a || X(e) > X(a) + 0.5 ? e : a), null);
        const lamp = mid(L);
        if (p === top) {
          if (f > 7.3 && x < 108) return job(p, go(106.9, { y: 7 * T, tol: 12 }));
          if (f > 7.3) return job(p, !lit(s, 'oppe') && x < 121 ? W(p, 104.5) : W(p, 133));                                   // falt ned til de andre på den andre siden
          const lx = lead ? X(lead) : 200;
          let t = lit(s, 'goppe') || !lead ? 118 : 111.4; if (lit(s, 'nede') || !lead) t = 120.6;
          if (lit(s, 'oppe')) t = 135;
          if (p === carrier && lead && awake.includes(lead) && lx < 130) t = Math.min(t, Math.max(108.8, lx + 1.2));
          return Math.abs(t - x) < 0.3 ? (g[p.id] = null, 0) : job(p, W(p, t));
        }
        if (f < 7.3 && x > 116 && lit(s, 'oppe')) return job(p, W(p, 135));
        if (x > 121.4) return job(p, W(p, f < 7.3 ? 135 : 133));                                                                        // står aldri i veien på steinene
        if (f < 10.5 && f > 8.6 && x < 106.6 && x > 102 && p === lead) return job(p, { keys: { right: true } });      // den som går først, hopper ned foran de andre
        if (f < 9.3 && x < 108) return job(p, go(103.2, { y: 11 * T, tol: 30 }));
        if (f < 7.3 && x < 112.2) return job(p, W(p, 106.6));
        if (x > 117 && x < 120.6 && f > 8 && !lit(s, 'nede')) return job(p, W(p, 117.9));
        if (p === lead && x < 117) return top && !(X(top) > 107.8 && F(top) < 7.3) && !lit(s, 'nede') ? (g[p.id] = go(105.8, { y: 11 * T })) : job(p, W(p, 117.9));
        if (p === lead) return lit(s, 'oppe') || obj(s, 'gnede').on ? job(p, W(p, p === carrier && top && awake.includes(top) && X(top) > 116 && X(top) < 129 ? Math.min(133, X(top) + 4) : 133)) : (g[p.id] = x < 119.6 ? W(p, 119.8) : null);
        return lit(s, 'nede') && x < 117 ? job(p, W(p, 118 + (i % 3) * 0.6), false) : (g[p.id] = x < 108.5 ? go(spread(i, 102.8, 105), { y: 11 * T, tol: 50 }) : null);
      }
      if (x < 131) return job(p, f < 9.3 && x < 107.5 ? go(103.5, { y: 11 * T }) : W(p, 133));
      const pose = (pre, wait) => {
        const O = all.filter(o => o.id.startsWith(pre) && o.type === 'button' && o.who === p.id), o = O.find(o => !o.on) || O[0]; if (!o) return (g[p.id] = go(wait, { tol: 40 }));
        const air = o.h > 20, y = air ? 7 : Math.round((o.y + o.h) / T), here = Math.abs(x - mid(o)) < 0.28 && Math.abs(f - y) < 0.1;
        if (here) return (g[p.id] = null);
        const base = air && s.players.some(q => q !== p && !q.done && Math.abs(X(q) - mid(o)) < 0.5 && Math.abs(F(q) - 8) < 0.1);
        if (air && !base && ps.length > 1) return (g[p.id] = go(mid(o) + 1.4 * (mid(o) > 163.5 ? 1 : -1), { tol: 20 }));
        // Står det en og sover på plassen min? Da går det an å stå tett inntil, for knappen er bredere enn ham
        const zz = !air && s.players.find(q => q !== p && !q.done && q.nap > 200 && Math.abs(F(q) - y) < 0.1 && Math.abs(X(q) - mid(o)) < 0.6);
        if (zz) { const free = [0.93, -0.93].map(d => X(zz) + d).filter(v => !s.players.some(q => q !== p && !q.done && Math.abs(X(q) - v) < 0.85 && Math.abs(F(q) - y) < 0.5) && Math.abs(v - mid(o)) < 1.08), side = free.sort((a, b) => Math.abs(a - mid(o)) - Math.abs(b - mid(o)))[0] ?? X(zz) + 0.93; return Math.abs(x - side) < 0.08 && Math.abs(f - y) < 0.1 ? (g[p.id] = null) : job(p, go(side, { y: y * T, tol: 3 })); }
        return job(p, go(mid(o), { y: y * T, tol: 9 }));
      };
      if (!lit(s, 'gf')) return pose('f', 134.5);
      if (x < 151.5) return job(p, go(spread(i, 152.5, 154.5), { tol: 40 }));
      if (!lit(s, 'gg')) return pose('g', 153);
      if (s.key && s.key.holder === null && p === ps.reduce((a, e) => (X(e) > X(a) ? e : a))) return job(p, go(178.5, { tol: 8, jump: true }));
      return job(p, go(176.5 + (i % 5) * 0.5, { y: 11 * T, tol: 60 }), x < 175.5);
    });
    if (s.solo && ps.length) {                 // Bytt når den man styrer er ferdig, eller ikke kommer videre
      const c = get(s, M.steer), moved = !M.at || Math.abs(c.x - M.at.x) > 60 || Math.abs(c.y - M.at.y) > 60 || M.at.id !== c.id; if (moved) M.at = { id: c.id, x: c.x, y: c.y, t: s.tick };
      if (!busy.includes(c.id) || s.tick - M.at.t > 150) { const o = ps.find(p => p.id !== c.id); if (o && (busy.includes(o.id) || !busy.length || s.tick - M.at.t > 150)) { M.steer = o.id; M.at = null; } }
    }
    // Rett bortover trengs det ikke noe søk, og den som er framme, står stille
    for (const p of ps) { const v = g[p.id]; if (!v || v.keys || v.jump) continue; const flat = v.y === undefined || Math.abs(feet(p) - v.y) < 6; if (Math.abs(cx(p) - v.x) <= v.tol && flat && p.sup) g[p.id] = null; else if ((flat || (F(p) > 9.9 && v.y > 9.9 * T)) && ((X(p) < 24 && v.x < 24 * T) || (X(p) > 72.5 && X(p) < 108 && v.y === 11 * T) || (X(p) > 131 && v.y !== 7 * T))) g[p.id] = W(p, v.x / T); }
    // «Hallo, skjer det noe?»: står det stille lenge, trykker folk på noe
    if (!s.solo) for (const p of ps) if (p.nap > 420 + 40 * ps.indexOf(p) && p.sup) g[p.id] = { keys: { jump: s.tick % 40 < 8 } };
    for (const id of M.sleep || []) g[id] = null;
    return g;
  };
}
const NAMES = ['gata', 'stafetten', 'til hallen', 'hallen', 'loftet', 'to veier', 'øya', 'oppe', 'bilde 1', 'bilde 2', 'hjem'];
export function run(n, seed, opts = {}) {
  const S = NAMES.map(() => ({ t: 0, d: 0 })), think = brain12(), solo = n === 0; let dead = {};
  const q = play3(LV, { n: n || 2, seed, solo, max: 15 * 3600, human: { ...HUMAN, budget: n > 4 ? 140 : 260 }, ...opts, brain: (s, M) => { M.seed = seed; M.sleep = opts.sleep ? opts.sleep(s) : []; return think(s, M); }, each: (s, M) => { const i = Math.min(...live(s).map(p => p.cp)); if (!S[i]) return; S[i].t++; for (const p of s.players) { if (p.deaths > (dead[p.id] || 0)) S[p.cp].d++; dead[p.id] = p.deaths; } if (opts.each) opts.each(s, M); } });
  return { ...q, S };
}

// Prøver å låse et brett. Alle våkne må i mål til slutt.
//   sover: én trykker aldri. sovner: den som gjør en viktig jobb, slutter midt i (steder: { navn: (s, p) => er det nå }).
//   rot: alle trykker på måfå en stund. flytt: folk går og kommer. igjen: alle andre enn én går.
export function slem(level, think, { ns = [2, 3, 5, 10], what = ['sover', 'sovner', 'rot', 'flytt', 'igjen'], seeds = 1, steder = {}, max = 10 * 3600 } = {}) {
  let bad = 0; const WILD = [{ right: true }, { right: true, jump: true }, { left: true }, { left: true, jump: true }, { jump: true }, {}];
  for (const w of what) for (const n of ns) {
    const res = [];
    for (let seed = 1; seed <= seeds; seed++) for (const k of w === 'sover' ? [...new Set([0, n - 1])] : w === 'sovner' ? Object.keys(steder) : [0, 1, 2]) {
      const zz = w === 'sover' ? ['p' + k] : [], r = rng(seed * 331 + n * 17 + (Number(k) || 0)), t0 = 60 * (8 + 24 * (Number(k) || 0) + (r() * 20 | 0)), join = [], hold = {}, brain = think(); let end = 0;
      if (w === 'flytt') join.push({ at: t0, remove: 'p' + (r() * n | 0) }, { at: t0 + 300, add: 'p' + n }, { at: t0 + 900, remove: 'p' + (n - 1) }, { at: t0 + 1500, add: 'p' + (n + 1) });
      if (w === 'igjen') { const stay = r() * n | 0; for (let i = 0; i < n; i++) if (i !== stay) join.push({ at: t0 + i * 20, remove: 'p' + i }); }
      const q = play3(level, { n, seed: seed * 10 + n, max, join: join.filter(j => j.add || n > 1), human: { ...HUMAN, budget: n > 4 ? 140 : 260 }, brain: (s, M) => {
        if (end) return {};
        M.seed = seed * 10 + n; M.sleep = zz; const g = brain(s, M) || {};
        if (w === 'sovner' && !zz.length) { const p = live(s).find(p => steder[k](s, p)); if (p) zz.push(p.id); }
        if (w === 'rot' && s.tick > t0 && s.tick < t0 + 1500) for (const p of live(s)) { const h = hold[p.id] ||= { t: 0 }; if (--h.t < 0) { h.t = 5 + (r() * 40 | 0); h.k = WILD[r() * WILD.length | 0]; } g[p.id] = { keys: h.k }; }
        for (const id of zz) g[id] = { keys: {} };
        return g;
      }, each: s => { if (!end && s.players.every(p => p.done || zz.includes(p.id))) { end = s.tick; s.status = 'won'; } } });
      const ok = q.won && (w !== 'sovner' || zz.length); if (!ok) bad++;
      res.push((w === 'sovner' ? k + ' ' : '') + (q.won ? (zz.length || w !== 'sovner' ? '' : 'SOVNET ALDRI ') + Math.round(q.ticks / 60) : `LÅST(frø ${seed} ${k}: ${live(q.state).map(p => p.id + (zz.includes(p.id) ? 'z' : '') + ' ' + X(p).toFixed(1) + ',' + F(p).toFixed(1)).join('  ')})`));
    }
    console.log(`  ${w} n=${n}: ${res.join(w === 'sovner' ? ', ' : ' ')}`);
  }
  return bad;
}
const eier = (s, id, p) => obj(s, id).who === p.id && !obj(s, id).latched;
export const STEDER = {
  'på vei til t1': (s, p) => eier(s, 't1', p) && X(p) > 27 && !!p.sup, 'på steinene mot t2': (s, p) => eier(s, 't2', p) && X(p) > 28 && X(p) < 42 && !!p.sup,
  'med lykta i hallen': (s, p) => obj(s, 'lykta').who === p.id && X(p) > 58 && F(p) < 9.5 && !!p.sup, 'i forhenget': (s, p) => eier(s, 'loft', p) && X(p) > 85.6 && F(p) < 6.7,
  'på loftet': (s, p) => eier(s, 'loft', p) && X(p) > 92, 'på balkongen': (s, p) => X(p) > 109 && X(p) < 117 && F(p) < 7.1, 'på balkongen, forbi porten': (s, p) => X(p) > 118.7 && X(p) < 120 && F(p) < 7.1,
  'på øya': (s, p) => X(p) > 117.4 && X(p) < 120 && F(p) > 10.9, 'på bildet': (s, p) => X(p) > 133 && X(p) < 150 && lit(s, 'lyst'), 'på toppen av trappa': (s, p) => X(p) > 162 && X(p) < 165 && F(p) < 8.1,
};

const [what, ns, seeds, only] = process.argv.slice(2);
if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) {
  let bad = 0; const list = (ns || '1,2,3,5,10,0').split(',').map(Number);
  if (!what) { const q = check3(LV); bad += q.errors.length; console.log('Kontroll: ' + (q.errors.join('; ') || 'i orden') + (q.warnings.length ? '   obs: ' + q.warnings.join('; ') : '')); }
  if (!what || what === 'spill') {
    const sum = NAMES.map(() => [0, 0]); let k = 0;
    for (const n of list) for (let f = 1; f <= (Number(seeds) || 1); f++) {
      const q = run(n, f); k++; if (!q.won) bad++; q.S.forEach((e, i) => { sum[i][0] += e.t; sum[i][1] += e.d; });
      console.log(`  ${n ? 'n=' + n : 'alene'} frø ${f}: ${q.won ? 'vunnet' : 'IKKE VUNNET ' + live(q.state).map(p => p.id + ' ' + X(p).toFixed(1) + ',' + F(p).toFixed(1)).join('  ')} på ${(q.ticks / 60).toFixed(0)} s, ${q.deaths} fall   ${q.S.map(e => (e.t / 60).toFixed(0) + (e.d ? '(' + e.d + ')' : '')).join(' ')}`);
    }
    console.log('  i snitt: ' + NAMES.map((w, i) => `${w} ${(sum[i][0] / 60 / k).toFixed(0)} s` + (sum[i][1] ? `, ${(sum[i][1] / k).toFixed(1)} fall` : '')).join(' | '));
  }
  if (what === 'slem') bad += slem(LV, brain12, { ns: ns ? list : undefined, seeds: +seeds || 1, what: only && only.split(','), steder: STEDER });
  process.exit(bad ? 1 : 0);
}
