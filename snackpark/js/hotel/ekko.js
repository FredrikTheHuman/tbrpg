// Reprisen: når du dør, begynner de siste fire sekundene dine å gå om igjen, i nattskjorte. Man kan stå på den, og den er tung nok for en knapp.
//
// Ti faste rader, e0-e9, én for hver plass (echoes() i w4/kit.js). s.rec[plass] er de siste 240 stedene, og sendes aldri.
// o.m.path: Int16Array [x, y, x, y, …], len steder. next og nlen: den neste, som venter på at den gamle skal bli borte.
// st: 0 ingen, 1 på vei inn, 2 i gang, 3 på vei bort. u: 0-100 av runden. who: hvem det er.
import { buttonRow } from '../knapper.js';
import { tools, xo } from './verktoy.js';
import { awake, tell } from '../folk.js';

const LEN = 240, LEAST = 60, FADE = 40, IN = 24, GONE = 180, PINK = 1800, SLEEP = 3600, HOLD = 15;

export const ECHO = {
  base: {},
  start: () => ({ path: null, len: 0, i: 0, next: null, nlen: 0, t: 0, who: '', bed: 0, pink: 0, pinkT: -999, gone: 0 }),
  deck: o => o.st === 2 || o.st === 1 || o.st === 3,
  step(s, o) {
    const m = o.m; m.t++;
    if (o.st === 0) { if (m.next) begin(s, o); return; }
    const x = o.x, y = o.y;
    if (o.st === 1) { if (m.t >= IN) { o.st = 2; m.t = 0; } return; }
    m.i++;
    if (m.i >= m.len) { m.i = 0; o.x = m.path[0]; o.y = m.path[1]; }              // tilbake til start: den som sto på, er igjen i lufta
    else carry(s, o, m.path[2 * m.i] - x, m.path[2 * m.i + 1] - y);
    if (o.st === 3) { if (m.t >= FADE) empty(o); return; }
    // Når er det slutt?
    const p = s.players.find(q => q.seat === +o.id.slice(1) && q.id === m.who);
    m.gone = p ? 0 : m.gone + 1;
    if (s.clock - m.pinkT < LEN) m.pink++; else m.pink = 0;
    const beds = s.objects.filter(b => b.type === 'bed').findIndex(b => b.id === s.bed);
    if (m.next || m.gone >= GONE || m.pink >= PINK || beds >= m.bed + 2 || (p && !awake(s, p) && p.slept >= SLEEP)) { o.st = 3; m.t = 0; }
  },
  died(s, o, p) {
    if (+o.id.slice(1) !== p.seat) return;
    const r = s.rec[p.seat], m = o.m; if (!r || !r.n) return;
    const n = Math.min(LEN, r.n), len = Math.max(LEAST, n), a = new Int16Array(2 * len);
    for (let k = 0; k < len; k++) { const j = ((r.n - n + Math.min(k, n - 1)) % LEN) * 2; a[2 * k] = r.xy[j]; a[2 * k + 1] = r.xy[j + 1]; }
    m.next = a; m.nlen = len; m.nwho = p.id; delete s.rec[p.seat];
  },
  clear(s, o, seat) { if (+o.id.slice(1) === seat) { empty(o); o.m.next = null; } },
  row: o => ({ who: o.st ? o.m.who : '', u: o.st ? Math.floor(o.m.i / o.m.len * 20) * 5 : 0 }),
};
function begin(s, o) {
  const m = o.m;
  Object.assign(m, { path: m.next, len: m.nlen, who: m.nwho, next: null, nlen: 0, i: 0, t: 0, pink: 0, pinkT: -999, gone: 0, bed: s.objects.filter(b => b.type === 'bed').findIndex(b => b.id === s.bed) });
  o.x = m.path[0]; o.y = m.path[1]; o.st = 1; tell(s, 'reprise', o, { who: m.who });
}
function empty(o) { o.st = 0; o.m.path = null; o.m.len = 0; o.m.who = ''; o.m.i = 0; }
// Er hodet til den som står på, i taket, går reprisen videre uten den.
function carry(s, o, dx, dy) {
  const x = o.x + dx, y = o.y + dy;
  if (dy) tools.movePlatform(s, o, 0, dy);
  if (dx) tools.movePlatform(s, o, dx, 0);
  o.x = x; o.y = y;
}

// Skriv ned hvor alle er. Teller fra man våknet, og begynner forfra når man er blitt flyttet på.
export function record(s, ps) {
  if (!s.objects.some(o => o.type === 'echo')) return;
  for (const p of ps) if (p.seat >= 0 && awake(s, p) && !p.carry) {
    const r = s.rec[p.seat] ||= { xy: new Int16Array(2 * LEN), n: 0, j: p.j };
    if (r.j !== p.j) { r.j = p.j; r.n = 0; }
    const k = (r.n % LEN) * 2; r.xy[k] = p.x; r.xy[k + 1] = p.y; r.n++;
  }
}

// Reprisene trykker på fjærknapper og rosa knapper, men ikke på de flate. En knapp holder 15 tikk etter at den siste var der.
export function press(s, b, touch) {
  if (b.def.latch) return false;
  for (const e of s.objects) if (e.type === 'echo' && e.st === 2 && touch(e)) { b.eh = s.clock; if (b.trap4 === undefined) b.trap4 = buttonRow(s, b).art === 'felle'; if (b.trap4) e.m.pinkT = s.clock; }
  return b.eh !== undefined && s.clock - b.eh < HOLD;
}

// Klokkene i resepsjonen. row: 'front' eller 'back', i: tonen. st 2 mens den er nede. Brettet bestemmer hvor mange som trengs: en klokke
// som ikke trengs, trekkes opp i snora (st 3) og teller som ringt. Ta alltid en ingen er borti, den fjerneste først.
export const BELL = {
  base: { row: 'front', i: 0, group: 'klokker' },
  start: () => ({ on: 0, t: -999 }),
  settle(s, o, ps) {
    if (o.st === 3) return;
    if (ps.some(p => near(p, o)) || s.objects.some(e => e.type === 'echo' && e.st === 2 && near(e, o))) o.m.t = s.clock;
    const on = s.clock - o.m.t < HOLD;                       // en runde med et lite hull i holder den likevel nede
    if (on && !o.m.on) tell(s, 'klokke', o, { i: o.q.i });
    for (const p of ps) if (near(p, o)) p.job = s.tick;
    o.m.on = on ? 1 : 0; o.st = on ? 2 : 0;
  },
  row: o => ({ row: o.q.row, i: o.q.i }),
};
const near = (p, o) => xo(p, o) > 0 && p.y + p.h > o.y && p.y < o.y + o.h;
