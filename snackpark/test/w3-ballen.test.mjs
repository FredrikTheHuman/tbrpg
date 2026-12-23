// Brett 14, «Den store ballen»: roboter som bare trykker på knappene sine, med øyne og fingre som henger etter.
//   node test/w3-ballen.test.mjs                   kontroll, og hele spill med 1, 2, 3, 5, 10 og alene
//   node test/w3-ballen.test.mjs spill 1,2,10 3    hele spill, tre frø for hver. alene: n = 0
//   node test/w3-ballen.test.mjs slem              folk som sover, går, kommer og trykker på alt mulig
//   node test/w3-ballen.test.mjs tid 1,2,3,5,10 2  tid og velt for hver strekning
import { LEVELS } from '../js/levels.js';
import { play3, check3, live, rng, T } from './bots3.mjs';
import { slem } from './w3-din-lykt.test.mjs';

const LV = LEVELS.findIndex(L => L.id === 'ballen'), obj = (s, id) => s.objects.find(o => o.id === id);

// Det gruppa er enige om akkurat nå. Dette er stemmene i rommet: «Høyre! Hopp! Stopp!»
export function pilot(s) {
  const b = obj(s, 'ball'), x = (b.x + b.w / 2) / T, y = (b.y + b.h) / T, v = b.m.vx / T, W = { go: 1, jump: false, stop: false };
  const to = (t, slack = 0.7) => { const e = t - x - v * 0.45; W.go = e > slack ? 1 : e < -slack ? -1 : 0; W.stop = !W.go && Math.abs(v) > 1; };
  const still = Math.abs(v) < 1.2, on = b.on;
  if (x < 31) W.jump = x > 18.7 && x < 24 && y > 14.1;
  else if (!obj(s, 'g1').latched) {
    if (y > 13.1) W.jump = x > 45 && x < 50.5;
    else if (x > 47.2 && y > 10.1) { W.go = v > -4.5 && x < 53.5 && y > 12.4 && !(v < -1) ? 1 : -1; if (x > 53.5) W.go = -1; W.jump = v < -3 && x < 51.4; }
    else W.go = -1;
  } else if (x < 60) W.jump = y > 13.1 && x > 45 && x < 50.5;
  else if (x < 74.5) W.jump = x > 66 && x < 68.2;
  else if (x < 82) W.go = 1;
  else if (x < 101 && !obj(s, 'g2').latched) {
    const l = i => obj(s, 'l' + i).latched;
    if (!l(1)) to(85); else if (!l(2)) { to(91.5, 1.4); W.jump = Math.abs(x - 91.5) < 2.2; } else to(98);
  } else if (x < 112 && y > 15) {
    const f = obj(s, 'ferge'), here = f.x < 112.3 * T && (f.u % 1) === 0 && f.x === 112 * T;
    if (x < 105) W.go = 1; else if (here || x > 110.3) W.go = 1; else to(108.5);
  } else if (x < 131 && y > 15) {
    const f = obj(s, 'ferge'), c = f.x / T + 4; if (f.x >= 121.6 * T) W.go = 1; else to(c, 0.9);
  } else if (x < 162) W.jump = [138, 146, 154].some(e => x > e - 4.4 && x < e + 0.6 && y > [16, 14.5, 13][(e - 138) / 8] - 0.1);
  else if (x < 193) W.jump = [172, 186].some(e => x > e - 2.1 && x < e + 0.1);
  else if (x < 199.4) W.go = 1;
  else { const t = x < 203.9 && b.m.vy !== 0 && !s.boing ? 203.5 : 0; if (t) to(t, 0.5); else W.go = 1; }
  if (x > 203 && y > 14.3) { W.go = 1; W.jump = true; }      // satt fast mellom søylene: hopp ut
  if (!on) W.jump = false;
  return W;
}
// Hver person hører ropet litt for sent, og litt forskjellig hver gang. slip: hvor ofte en finger gjør noe dumt.
export function team({ slow = 14, slip = 0.04 } = {}) {
  const heard = [], me = {}; let r = null, last = -1;
  return (s, M) => {
    r ||= rng(s.players.length * 101 + (M.seed || 1)); const b = obj(s, 'ball'), g = {}, ps = live(s);
    if (s.tick !== last) {
      last = s.tick; if (b.m.vy > 0) s.boing = s.boing && b.x < 210 * T; if (obj(s, 'sprett0').m.t > 0) s.boing = true; if (b.x < 196 * T) s.boing = false;
      heard.unshift(b.m.a === 2 ? pilot(s) : { go: 1, jump: false, stop: false }); heard.length = Math.min(heard.length, 90);
    }
    for (const p of ps) {
      const q = me[p.id] ||= { d: slow, job: '', since: 0, silly: 0, was: false, tap: 0 };
      if (p.job !== q.job) { q.job = p.job; q.since = s.tick; }                       // «Vent, hva styrer jeg nå?»
      if (s.tick % 45 === 0) { q.d = Math.max(4, Math.round(slow + (r() - 0.5) * slow * 1.2)); if (r() < slip) q.silly = 20 + r() * 40 | 0; }
      const W = heard[Math.min(heard.length - 1, q.d)], k = {}, J = p.job ? p.job.split(' ') : [], vote = b.m.a === 2 && !p.job;
      if (b.m.a === 2) {
        const lost = s.tick - q.since < 40 && ps.length > 1 && !s.solo;
        if (W.jump && !q.was && !lost) q.tap = 9; q.was = W.jump && (q.was || !lost); if (q.tap > 0) q.tap--; else if (W.jump && s.tick % 40 === 0) q.tap = 9;
        if (q.silly > 0) { q.silly--; k.left = q.silly > 25; k.jump = q.silly < 6; }
        else if (lost) { /* leter etter jobben sin */ }
        else if (vote || J.length > 1) { k.right = W.go > 0 && (vote || J.includes('right')); k.left = W.go < 0 && (vote || J.includes('left')); k.jump = q.tap > 0 && (vote || J.includes('jump')); if (J.includes('brake') && W.stop) k.jump = true; }
        else { const j = J[0], a = j === 'right' ? W.go > 0 : j === 'left' ? W.go < 0 : j === 'jump' ? q.tap > 0 : W.stop; k.right = j !== 'jump' && a; k.jump = j === 'jump' && a; }
        g[p.id] = { keys: k };
      } else if (b.m.a === 0) g[p.id] = p.ride ? null : { x: (10 + (Number(p.id.slice(1)) % 4)) * T, tol: 30 };
      else if (b.m.a === 3) {
        const mine = p.hasKey || s.door.open;
        g[p.id] = mine ? { x: s.door.x + 30, y: s.door.y + 80, tol: 12 } : s.key && s.key.holder === null ? { x: s.key.x + 14, tol: 10, jump: true } : { x: (238 - 0.9 * ps.indexOf(p)) * T, tol: 50 };
      } else g[p.id] = null;
    }
    if (s.solo && ps.length) { const c = s.players.find(p => p.id === M.steer); if (c.done || (b.m.a === 3 && !c.hasKey && !s.door.open && s.key && s.key.holder !== null) || (b.m.a === 0 && c.ride)) M.steer = (ps.find(p => p !== c && (b.m.a !== 0 || !p.ride)) || c).id; }
    return g;
  };
}
// Strekningene, etter sjekkpunkt
const NAMES = ['trinnet', 'rundturen', 'på trappa', 'første hull', 'inn i flipperen', 'flipperen', 'ferga', 'rulletrappa', 'alle styrer', 'hull to', 'trampolinene', 'ut og hjem'];
export function run(n, seed, opts = {}) {
  const S = NAMES.map(() => ({ t: 0, v: 0 })), think = team(opts), solo = n === 0;
  const q = play3(LV, { n: n || 2, seed, solo, max: 20 * 3600, ...opts, brain: (s, M) => { M.seed = seed; return think(s, M); }, each: s => { const b = obj(s, 'ball'), i = Math.max(0, b.m.cp); S[i].t++; if (s.events.some(e => e.type === 'velt')) S[i].v++; if (opts.each) opts.each(s); } });
  return { ...q, S, velt: S.reduce((a, e) => a + e.v, 0) };
}

const bx = s => (obj(s, 'ball').x + obj(s, 'ball').w / 2) / T, har = (p, j) => (p.job || '').split(' ').includes(j);
const STEDER = {
  'den som går til høyre': (s, p) => har(p, 'right') && bx(s) > 14, 'den som hopper, før første hull': (s, p) => har(p, 'jump') && bx(s) > 60, 'den som går til venstre, i flipperen': (s, p) => har(p, 'left') && bx(s) > 90,
  'på ferga': (s, p) => har(p, 'right') && bx(s) > 113.5, 'på det andre båndet': (s, p) => har(p, 'jump') && bx(s) > 147, 'når alle styrer': (s, p) => !!p.ride && bx(s) > 165, 'på trampolinen': (s, p) => !!p.ride && bx(s) > 205,
};

const [what, ns, seeds, only] = process.argv.slice(2);
if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) {
  let bad = 0; const list = (ns || '1,2,3,5,10,0').split(',').map(Number);
  if (!what) { const q = check3(LV); bad += q.errors.length; console.log('Kontroll: ' + (q.errors.join('; ') || 'i orden') + (q.warnings.length ? '   obs: ' + q.warnings.join('; ') : '')); }
  if (!what || what === 'spill' || what === 'tid') {
    const sum = NAMES.map(() => [0, 0]); let k = 0;
    for (const n of list) for (let f = 1; f <= (Number(seeds) || 1); f++) {
      const q = run(n, f); k++; if (!q.won) bad++; q.S.forEach((e, i) => { sum[i][0] += e.t; sum[i][1] += e.v; });
      console.log(`  ${n ? 'n=' + n : 'alene'} frø ${f}: ${q.won ? 'vunnet' : 'IKKE VUNNET ved x=' + ((obj(q.state, 'ball').x + 110) / T).toFixed(1)} på ${(q.ticks / 60).toFixed(0)} s, ${q.velt} velt, ${q.deaths} fall   ${q.S.map(e => (e.t / 60).toFixed(0) + (e.v ? '(' + e.v + ')' : '')).join(' ')}`);
    }
    console.log('  i snitt: ' + NAMES.map((w, i) => `${w} ${(sum[i][0] / 60 / k).toFixed(0)} s` + (sum[i][1] ? `, ${(sum[i][1] / k).toFixed(1)} velt` : '')).join(' | '));
  }
  if (what === 'slem') bad += slem(LV, team, { ns: ns ? list : undefined, seeds: +seeds || 1, what: only && only.split(','), steder: STEDER });
  process.exit(bad ? 1 : 0);
}
