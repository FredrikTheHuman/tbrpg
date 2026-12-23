// Slutten på brett 20: resepsjonen teller klokker og åpner hoveddøra, og ute i snøen får alle en ordentlig klem før de går.
//
// hoveddor  en vegg til alle klokkene på brettet er nede samtidig i et halvt sekund. Raden: need så mange klokker som teller, have så
//           mange som er nede. Den skal stå etter klokkene i objects. En klokke som ikke trengs, trekkes opp i snora (st 3): først når
//           færre er våkne, så når det går lang tid uten at det blir bedre. Aldri under halvparten, og aldri en noen er borti.
//           Den siste i første rekke tas ikke før en reprise har ringt der: å stå på disken og vente åpner aldri døra
// klem      (from: alle til høyre for denne x-en regnes som ute) armene som kommer ut av døra når jakta er over, og løfter alle som er ute, én gang hver. Ingen dør av den. Etterpå er
//           fonna (snow) børstet bort. o.m.met: én bit for hver plass som har fått klemmen sin
//           Raden: st 0 ingenting, 1 armene kommer, 2 klemmer, 3 vinker. u 0-100 av det den holder på med, n hvor mange den holder
import { awake, bit, tell } from '../folk.js';
import { xo } from './verktoy.js';

const FRONT = [0, 1, 2, 3, 4, 4, 5, 5, 5, 5, 5], BACK = [0, 1, 2, 3, 4, 4, 4, 4, 5, 5, 5];   // etter hvor mange som er våkne
export const bells = (n, row) => (row === 'front' ? FRONT : BACK)[Math.max(1, Math.min(10, n))];
// Så lenge ingen reprise har ringt i første rekke, har de ikke funnet på det ennå: da er det god tid. Etterpå går det fortere
const DOWN = 30, SLOW = [1800, 2700, 900], FAST = [720, 960, 300], R = Math.round;

export const FRONTDOOR = {
  base: {},
  start: () => ({ open: 0, near: 0, few: 0, hold: 0, best: 0, t: 0, base: 0, half: 0, need: 1, have: 0, dead: 0 }),
  build(s, o) { o.wall = !o.m.open; },
  late(s, o, ps) {
    const m = o.m; if (m.open) { o.wall = false; return; }
    const all = s.objects.filter(b => b.type === 'bjelle' && !b.off), left = () => all.filter(b => b.st !== 3), n = s.players.filter(p => awake(s, p)).length;
    // Ingenting gir seg før noen er kommet hit: den som satt stille på det første rommet, skal ikke ha gjort klokkene færre
    if (!m.near && !(m.near = ps.some(p => awake(s, p) && all.some(b => Math.abs(p.x - b.x) < 240)) ? 1 : 0)) { m.need = left().length; return; }
    if (!m.half) m.half = Math.ceil(all.length / 2);
    // Nærmeste rekord er det som teller: så lenge det blir flere klokker om gangen, har dere all verdens tid
    const on = left().filter(b => b.st === 2).length;
    if (on > m.best) { m.best = on; m.t = 0; m.base = all.length - left().length; } else if (m.best) m.t++;
    if (!m.dead && left().some(b => b.st === 2 && b.q.row === 'front' && s.objects.some(e => e.type === 'echo' && e.st === 2 && xo(e, b) > 0 && e.y + e.h > b.y))) { m.dead = 1; m.t = Math.min(m.t, FAST[0] - 1); }
    const EASE = m.dead ? FAST : SLOW;
    const less = m.base + (m.t < EASE[0] ? 0 : m.t < EASE[1] ? 1 : 2 + Math.floor((m.t - EASE[1]) / EASE[2]));
    // Den siste i første rekke blir hengende til en reprise har ringt i den rekka: det er det finalen handler om
    const drop = row => { const last = !m.dead && left().filter(q => q.q.row === 'front').length < 2, b = left().filter(q => q.st === 0 && (!row || q.q.row === row) && !(last && q.q.row === 'front')).sort((a, c) => (a.q.row === c.q.row ? c.x - a.x : a.q.row === 'back' ? -1 : 1))[0]; if (b) b.st = 3; return !!b; };
    // Åtte sekunder slakk: den som nettopp døde, eller satt og tenkte, skal ikke miste klokka si
    m.few = ['back', 'front'].some(row => left().filter(b => b.q.row === row).length > bells(n, row)) ? m.few + 1 : 0;
    if (m.few > 480) for (const row of ['back', 'front']) while (left().filter(b => b.q.row === row).length > bells(n, row) && drop(row)) m.base++;
    while (left().length > Math.max(m.half, all.length - less) && drop());
    m.need = left().length; m.have = left().filter(b => b.st === 2).length;
    m.hold = m.need && m.have >= m.need ? m.hold + 1 : 0; o.st = m.hold ? 1 : 0;
    if (m.hold >= DOWN) { m.open = 1; o.st = 3; o.wall = false; tell(s, 'fikset', { x: o.x, y: o.y + o.h / 2, w: o.w }); }
  },
  row: o => ({ need: o.m.need, have: o.m.have }),
};

const PAUSE = 34, REACH = 46, QUICK = 26, HOLD = 132, PULL = 16, LIFT = 26, WAVE = 90;
// Haugen i armene: tre eller fire i bredden
const place = (o, n, i) => { const cols = n < 4 ? n : n < 7 ? 3 : 4, row = Math.floor(i / cols), here = Math.min(cols, n - row * cols); return { x: o.x + o.w / 2 + (i % cols - (here - 1) / 2) * 30, y: o.y + o.h - row * 32 }; };

export const HUG = {
  base: { jakt: '', snow: '' },
  start: () => ({ met: 0, t: 0, n: 0, runs: 0, wait: 0 }),
  step(s, o, ps) {
    const m = o.m, q = o.q, hunt = s.objects.find(j => j.id === q.jakt), snow = s.objects.find(j => j.id === q.snow);
    const out = ps.filter(p => awake(s, p) && p.x + p.w / 2 > (q.from || o.x) && !p.ride && !(m.met & bit(p)) && (!p.carry || p.carry === o.id)), held = ps.filter(p => p.carry === o.id);
    m.t++;
    if (o.st === 1 || o.st === 2) hunt.m.rest = Math.max(hunt.m.rest, 30);               // hotellet har bare to armer
    if (o.st === 0 || o.st === 3) {
      if (o.st === 3 && m.t >= WAVE) o.st = 0;
      if (!out.length || (hunt.m.a !== 0 && hunt.m.a !== 3)) { m.wait = 0; return; }
      if (++m.wait < (m.runs ? 6 : PAUSE)) return;
      o.st = 1; m.t = 0; m.n = 0; tell(s, 'armer', o);
    }
    if (o.st === 1) {
      if (!out.length) { o.st = 3; m.t = 0; return; }
      if (m.t < (m.runs ? QUICK : REACH)) return;
      out.forEach((p, i) => { p.carry = o.id; p.hx = p.x; p.hy = p.y; p.hi = i; p.sup = null; p.soft = true; m.met |= bit(p); });
      m.n = out.length; m.runs++; m.t = 0; o.st = 2; tell(s, 'klem', o, { n: m.n }); return;
    }
    if (o.st !== 2) return;
    const u = Math.min(1, m.t / PULL), lift = LIFT * Math.min(1, m.t / 30, Math.max(0, (HOLD - m.t) / 14));
    for (const p of held) {
      const at = place(o, m.n, p.hi); p.x = R(p.hx + (at.x - p.w / 2 - p.hx) * u); p.y = R(p.hy + (at.y - p.h - lift - p.hy) * u);
      p.vx = p.vy = p.rx = p.ry = p.drift = 0; p.sup = null; p.soft = true; p.safe = 3; p.ground = true; p.face = p.hi % 2 ? -1 : 1; p.job = s.tick;
    }
    if (m.t % 9 === 0 && m.t / 9 <= Math.max(3, m.n)) tell(s, 'klokke', o, { i: m.t / 9 - 1 });  // én tone for hver, som blir til en liten melodi
    if (m.t >= HOLD || !held.length) {
      for (const p of held) { p.carry = ''; p.safe = 90; }
      if (snow && !snow.off) { snow.off = true; snow.wall = false; tell(s, 'puter', snow); }
      o.st = 3; m.t = 0; tell(s, 'glad', o);
    }
  },
  clear(s, o, seat) { o.m.met &= ~(1 << seat); },
  row: o => ({ u: o.st === 1 ? Math.min(100, R(o.m.t / (o.m.runs ? QUICK : REACH) * 20) * 5) : o.st === 2 ? Math.min(100, Math.floor(o.m.t / HOLD * 20) * 5) : 0, n: o.st > 1 ? o.m.n : 0 }),
};
