// Brett 22: hikken. En liten tordensky man har svelget. Hvert tredje sekund kaster den deg og alle inntil deg nesten seks ruter rett opp.
//
//   HIKK   fire faste rader, k0-k3 (hikker() i w5/kit.js). q.homes: ett sted [x, y] i piksler for hver hvileplass, eller null: da er den ikke
//          i bruk der. Når noen når en ny hvileplass, løser den seg opp og venter på det nye stedet
//          st 0 ikke i bruk, 1 svever eller venter, 2 i noen (who: plassen), 3 løser seg opp. t: tikk til neste HIKK, i trinn på seks
//          Mens den er i noen, følger ikke x og y med: tegn den på den det gjelder
//   SPOK   skya som sier BØ: hikken blir skremt ut, og svever i 90 tikk før den kan fly inn i noen
//   BJELLE ringer når noen når opp til den, og er ringt for godt (st 3). i: nummeret, for tonen. need(n): så mange forskjellige må innom den. st 1: noen har vært der, men ikke nok
//   GLASS  glassky: holder ti, men sprekker når noen hikker på den. Vokser ut igjen etter to sekunder. chain: et navn felles for flere: da
//          går sprekken videre til de andre, én om gangen (st 1: den er på vei hit)
//   TAK    et tak av is. Hver skalle som smeller i det, slår en sprekk. u: 0-100. Får det nok, går det i knas (st 3, og borte)
//          Med gong: true er det ikke et tak, men en svær klokke som henger i lufta, og hver skalle er et slag
//   STOR   den siste lille skya, og den store dere står på (brett 22, til slutt). Se nederst
// BONK: den som blir kastet av et hikk og treffer et tak i fart, blir flat i 36 tikk (p.flat). Det er bare morsomt, og ingen dør av det.
// Berøring gjelder bare når to begynner å ta på hverandre. Har én hikke og én ikke, hopper den over. Har begge én, får den som ble gått på,
// begge. En dobbel slipper ikke taket av berøring, men etter det tredje HIKK hopper den ene videre til nærmeste som ikke har noen.
import { awake, present, tell, nearest, job } from '../folk.js';
import { hit, xo } from '../hotel/verktoy.js';
import { lift, up } from './flytt.js';
import { rests } from './hvile.js';

export const EVERY = 180, WARN = 60, UP1 = 840, UP2 = 1060, NEAR = 64;
const CHAIN = 6, BONK = 36;        // tikk mellom hver bit glass som sprekker, og så lenge er man flat etter å ha skallet i taket
const COOL = 90, SEE = 150, FLOOR = 170, SPEED = 7, LOST = 1200, MELT = 30, GROW = 120;
const R = Math.round, mid = p => [p.x + p.w / 2, p.y + p.h / 2];
const rows = s => s.objects.filter(o => o.type === 'hikk');
const has = (s, p) => rows(s).filter(o => o.st === 2 && o.m.who === p.seat);
const owner = (s, o) => s.players.find(p => p.seat === o.m.who && present(p));
// Rett inn i munnen på p. Brettet kan også bruke den (som swallow), når noen har ventet lenge nok
export function into(s, o, p, t = EVERY) {
  const other = has(s, p)[0], from = o.m.who; o.st = 2; o.m.who = p.seat; o.m.from = from; o.m.cool = COOL; o.m.n = 0; o.m.lost = 0;
  o.m.t = other ? other.m.t : t; if (other) other.m.n = 0;                    // to i samme mage får én rytme
  tell(s, 'smitte', p, { who: p.id });
}
function out(s, o, p, cool = COOL) { Object.assign(o.m, { from: o.m.who, who: -1, cool, wait: cool, lost: 0, n: 0 }); o.st = 1; if (p) { o.x = R(p.x + p.w / 2 - o.w / 2); o.y = R(p.y - 80); } }

export const HIKK = {
  base: { homes: [] },
  start: () => ({ who: -1, t: EVERY, n: 0, from: -1, cool: 0, wait: 0, lost: 0, home: -1, melt: 0, touch: '' }),
  step(s, o, ps) {
    const m = o.m, list = rows(s), at = Math.max(0, rests(s).findIndex(r => r.id === s.bed));
    if (o === list[0]) { touch(s, o, ps); hold(s, ps); }
    if (m.cool > 0) m.cool--; if (m.wait > 0) m.wait--;
    if (m.home !== at) {                                                       // hver etappe har sine egne
      if (o.st === 1 || o.st === 2) { if (o.st === 2) { const p = owner(s, o); if (p) out(s, o, p); } o.st = 3; m.melt = MELT; m.who = -1; tell(s, 'nys', o); }
      if (o.st !== 3) settle(o, at); m.home = at;
      return;
    }
    if (o.st === 3) { if (--m.melt <= 0) settle(o, at); return; }
    if (o.st === 1) return seek(s, o, ps);
    if (o.st !== 2) return;
    const p = owner(s, o);
    if (!p || !awake(s, p)) {                                                  // gikk, sovnet eller gikk inn døra: videre til den nærmeste våkne
      // Sover den, er det bare noen i samme etasje som får den. Er de andre langt over eller under, svever hikken der til noen kommer, og ellers går den hjem
      const gone = s.players.find(q => q.seat === m.who); if (p || !gone || gone.done) { const to = nearest(up(s, ps).filter(q => q !== p && has(s, q).length < 2 && (!p || Math.abs(q.y - p.y) < FLOOR)), p || o); if (to) into(s, o, to, m.t); else if (!p) out(s, o, null); else if (up(s, ps).length) { out(s, o, p); m.lost = LOST - 360; } }
      return;
    }
    const mine = has(s, p); if (mine[0] !== o) { m.t = mine[0].m.t; return; }
    if (m.t === WARN) tell(s, 'gulp', p, { who: p.id });
    if (--m.t > 0) return;
    m.t = EVERY; hikk(s, p, mine);
  },
  clear() {},
  late(s, o) { if (o === rows(s)[0]) bonks(s); },
  row: o => ({ who: o.st === 2 ? o.m.who : -1, t: o.st === 2 ? Math.ceil(o.m.t / 6) * 6 : 0 }),
};
// Å stå helt stille og vente på neste HIKK er å være med. Den som har en, og de som ble med på det forrige, sovner ikke så fort (tjue sekunder)
function hold(s, ps) { for (const p of up(s, ps)) if ((p.hkT !== undefined && s.clock - p.hkT < EVERY + 40) || has(s, p).length) job(s, p); }
function settle(o, at) { const h = o.q.homes[at]; o.m.who = -1; o.m.t = EVERY; o.m.n = 0; o.m.wait = 0; o.m.from = -1; o.st = h ? 1 : 0; if (h) { o.x = h[0]; o.y = h[1]; } }

// Svever mot den nærmeste våkne som er nær nok, og rett inn i munnen.
function seek(s, o, ps) {
  const m = o.m; if (m.wait > 0) return;
  const list = up(s, ps).filter(p => !p.ride && has(s, p).length < 2 && !(m.cool > 0 && p.seat === m.from)), p = nearest(list, o);
  const [x, y] = p ? mid(p) : [0, 0], dx = p ? x - o.x - o.w / 2 : 0, dy = p ? y - 8 - o.y - o.h / 2 : 0, d = Math.hypot(dx, dy);
  if (!p || d > SEE) { if (++m.lost > LOST) { const h = o.q.homes[m.home]; if (h) { o.x = h[0]; o.y = h[1]; } m.lost = 0; } return; }
  m.lost = 0;
  if (d < 16) into(s, o, p); else { o.x += R(dx / d * SPEED); o.y += R(dy / d * SPEED); }
}

function hikk(s, p, mine) {
  const [x, y] = mid(p), two = mine.length > 1, v = two ? UP2 : UP1;
  for (const o of mine) o.m.n++;
  s.events.push({ type: 'hikk', x: R(x), y: R(y), who: p.id, n: mine.length });
  const near = q => { const [a, b] = mid(q); return Math.hypot(a - x, b - y) <= NEAR; }, go = s.players.filter(q => present(q) && !q.ride && !q.carry && near(q));
  // Hele stabelen, og alle som står tett i tett bortover: holder man seg inntil, er man med
  const holds = (a, b) => a.x - 5 < b.x + b.w && b.x - 5 < a.x + a.w && Math.abs(a.y - b.y) < 12;
  for (let i = 0; i < 9; i++) for (const q of s.players) if (present(q) && !q.ride && !q.carry && !go.includes(q) && (go.includes(q.sup) || go.some(g => holds(g, q)))) go.push(q);
  for (const o of s.objects) if (o.type === 'glass' && o.st === 0 && !o.off && go.some(q => q.sup === o || (q.y + q.h <= o.y + 2 && q.y + q.h > o.y - 8 && xo(q, o) > 0))) crack(s, o);
  for (const q of go) if (q.sup && q.sup.q && q.sup.q.gong) blow(s, q.sup);                 // oppå klokka gjelder det også
  for (const q of go) { hurl(q, v); q.hkT = s.clock; }
  if (two && mine[0].m.n >= 3) {                                              // den ene får nok
    const to = nearest(up(s, s.players.filter(present)).filter(q => q !== p && !has(s, q).length), p);
    if (to) { mine[1].m.who = -1; into(s, mine[1], to); mine[1].m.from = p.seat; mine[0].m.n = 0; }
  }
}

// Hvem begynte å ta på hvem? m.touch på den første raden: parene fra forrige tikk
function touch(s, o, ps) {
  const now = [], old = o.m.touch ? o.m.touch.split(' ') : [], list = ps.filter(p => present(p) && p.seat >= 0);
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const a = list[i], b = list[j]; if (!hit({ x: a.x - 2, y: a.y - 2, w: a.w + 4, h: a.h + 4 }, b)) continue;
    const key = a.seat < b.seat ? `${a.seat}${b.seat}` : `${b.seat}${a.seat}`; now.push(key);
    if (!old.includes(key)) pass(s, a, b);
  }
  o.m.touch = now.join(' ');
}
function pass(s, a, b) {
  const x = has(s, a), y = has(s, b), [q, k] = x.length ? [b, x[0]] : [a, y[0]];
  if (x.length + y.length === 1) { if (awake(s, q) && !(k.m.cool > 0 && k.m.from === q.seat)) into(s, k, q, k.m.t); return; }
  if (x.length !== 1 || y.length !== 1) return;
  const wa = walks(a), wb = walks(b), to = wa !== wb ? (wa ? b : a) : a.seat > b.seat ? a : b, from = to === a ? b : a;
  if (awake(s, to)) { const r = has(s, from)[0]; r.m.who = -1; into(s, r, to); }
}
const walks = p => !!p.dir || (!p.sup && p.vy > 60);

export const SPOK = {
  base: {}, start: () => ({ t: 0 }),
  late(s, o, ps) {
    if (o.m.t > 0 && --o.m.t === 0) o.st = 0;
    for (const p of up(s, ps)) if (hit(p, o)) for (const k of has(s, p)) { out(s, k, p); k.x = (p.dir || (p.x + p.w / 2 < o.x + o.w / 2 ? 1 : -1)) > 0 ? o.x + o.w + 30 : o.x - 30 - k.w; k.y = o.y - 6;   // på den andre siden, så den ikke må snu
      o.st = 2; o.m.t = 60; tell(s, 'bo', o, { who: p.id }); }
  },
  row: () => ({}),
};

export const BJELLE = {
  base: { i: 0, need: () => 1 }, start: () => ({ v: 0, n: 0 }),
  late(s, o, ps) {
    if (o.st === 3) return; const m = o.m; if (!o.st) m.v = m.n = 0;                 // brettet kan stille den til 0 igjen, og da er alle velkomne på nytt
    const all = up(s, ps), p = all.find(q => hit(q, o) && !(m.v >> q.seat & 1)); if (!p) return;
    m.v |= 1 << p.seat; m.n++; o.st = m.n >= Math.min(o.q.need(all.length), Math.max(1, all.length)) ? 3 : 1; tell(s, 'bjelle', o, { i: o.q.i });
  },
  row: () => ({}),
};

// Kast p rett opp, og husk at det var et hikk: da kan den skalle i taket
export function hurl(p, v) { lift(p, v); p.hk = 1; p.hv = -v; }
const wallOver = (s, p) => s.walls.find(o => o.y + o.h <= p.y + 1 && o.y + o.h > p.y - 4 && xo(o, p) > 0 && !(o.pass !== undefined && o.pass >> p.seat & 1));
const blow = (s, w) => { w.m.n++; w.m.t ||= s.clock; if (w.q.gong) tell(s, 'gong', w); };
function bonks(s) {
  for (const p of s.players) if (p.hk) {
    if (!present(p) || (p.sup && p.vy >= 0 && !p.sup.hk)) { p.hk = 0; continue; }
    if (p.vy >= 0 && p.hv < -260) {
      let q = p, w = wallOver(s, q); for (let i = 0; !w && i < 9; i++) { q = s.players.find(r => r !== q && present(r) && Math.abs(r.y + r.h - q.y) < 5 && xo(r, q) > 0); if (!q) break; w = wallOver(s, q); }
      if (w) { p.flat = BONK; p.hk = 0; tell(s, 'bonk', p, { who: p.id }); if (w.type === 'tak' && w.st < 3) blow(s, w); }
    }
    p.hv = p.vy;
  }
}

function crack(s, o) {
  o.st = 2; o.m.t = 0; o.m.at = 0; tell(s, 'knas', o);
  if (o.q.chain) for (const q of s.objects) if (q.type === 'glass' && q !== o && q.q.chain === o.q.chain && q.st === 0 && !q.off) { q.st = 1; q.m.at = s.clock + CHAIN * Math.max(1, Math.round(Math.abs(q.x - o.x) / o.w)); }
}
export const GLASS = {
  base: {}, start: () => ({ t: 0, at: 0 }),
  deck: o => o.st < 2,
  step(s, o) {
    if (o.st === 1 && s.clock >= o.m.at) { o.st = 2; o.m.t = 0; tell(s, 'knas', o); }
    if (o.st === 2 && ++o.m.t >= GROW && !s.players.some(p => present(p) && hit(p, o))) { o.st = 0; o.m.t = 0; }
  },
  row: () => ({}),
};

// need(antall våkne): så mange skaller må til. Etter 45 sekunder holder det med halvparten.
export const TAK = {
  base: { need: n => n + 1, gong: false }, start: () => ({ n: 0, t: 0, u: 0 }),
  build(s, o) { o.wall = o.st < 3; },
  late(s, o, ps) {
    if (o.st === 3) return; const m = o.m, all = Math.max(1, o.q.need(Math.max(1, up(s, ps).length))), need = m.t && s.clock - m.t > 2700 ? Math.ceil(all / 2) : all;
    m.u = Math.max(m.u, Math.min(99, Math.round(m.n / need * 10) * 10)); o.st = m.n ? 1 : 0;
    if (m.n >= need) { o.st = 3; m.u = 100; o.wall = false; o.off = true; s.walls = s.walls.filter(w => w !== o); tell(s, o.q.gong ? 'bjelle' : 'knas', o, { i: 4 }); }
  },
  row: o => ({ u: o.m.u, g: o.q.gong ? 1 : 0 }),
};

// Den siste lille skya flyr inn i munnen på den store dere står på (hvileplassen q.on), og så er det den store som hikker.
//   st: 0 venter på folk, 1 på vei ned, 2 i magen, 3 skremt ut og ferdig. n: så mange ganger har den hikket. t: tikk til neste, i trinn på seks
//   Hvert HIKK er høyere enn det forrige (q.v). Bakken står stille: brettet sender n som hoyde, og det er bakgrunnen som synker.
export const STOR = {
  base: { on: '', v: [560, 740, 900, 1040, 1180], first: 110, every: 200, boo: 130 },
  start: (o) => ({ t: 0, n: 0, x0: o.x, y0: o.y }),
  late(s, o, ps) {
    const m = o.m, r = s.objects.find(q => q.id === o.q.on), here = up(s, ps); if (!r) return;
    const aboard = p => p.x + p.w > r.x && p.x < r.x + r.w && p.y < r.y + 20;
    if (o.st === 3) return;
    if (o.st === 0) { if (r.m.at >= 0 && here.some(aboard) && (here.every(aboard) || s.clock - r.m.at > 720)) { o.st = 1; m.t = 0; tell(s, 'nys', o); } return; }
    // Den som ramler av, kommer tilbake på skya med en gang: nå er det bare himmel under
    for (const p of ps) if (p.y > r.y + 60) s.mod.die(s, p);
    for (const p of here) p.nap = 0;                                            // her er det bare å holde seg fast: ingen sovner av det
    if (o.st === 1) { const k = Math.min(1, ++m.t / 80), e = k * k * (3 - 2 * k); o.x = R(m.x0 + (r.x + r.w / 2 - o.w / 2 - m.x0) * e); o.y = R(m.y0 + (r.y - 8 - m.y0) * e - Math.sin(k * Math.PI) * 60); if (k === 1) { o.st = 2; m.t = o.q.first; tell(s, 'smitte', o); } return; }
    if (m.t === WARN) tell(s, 'gulp', r);
    if (--m.t > 0) return;
    if (m.n < o.q.v.length) {
      const v = o.q.v[m.n++]; m.t = m.n < o.q.v.length ? o.q.every : o.q.boo;
      s.events.push({ type: 'hikk', x: r.x + r.w / 2, y: r.y, n: 3 });
      for (const p of s.players) if (present(p) && !p.ride && !p.carry) hurl(p, v);
    } else { o.st = 3; o.x = R(r.x + r.w / 2 - o.w / 2); o.y = r.y - 170; }
  },
  row: o => ({ n: o.m.n, t: o.st === 2 ? Math.ceil(o.m.t / 6) * 6 : 0 }),
};
