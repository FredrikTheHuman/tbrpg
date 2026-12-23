// Brett 23: hoppet ditt blir hengende på himmelen som et bånd av nordlys. Det er fast grunn for alle andre enn deg, til du hopper igjen.
//
//   BAND     tjue faste rader, b00-b19 (band() i w5/kit.js): to for hver plass. x, y, w og h er alltid 0: stedet ligger i p
//            st 0 ingen, 1 males (ikke fast ennå), 2 fast, 3 flakker (fast i 12 tikk til, og så borte)
//            p: én kort tekst, alt i fire piksler om gangen: avsatsen (x, og y + 200 piksler, to tegn hver i base 36), og så to tegn for hvert trinn.
//            Den er kort fordi tjue av dem skal få plass i én pakke. Brettet kan være 129 ruter bredt og 124 høyt.
//            prikker(p) gir trinnene: { x, y } er midt på, øverst. Den er den samme som stepsOf() i sky-art.js (sky.test.mjs passer på).
//            Hvert trinn er 34 bredt og 8 høyt, og man lander på det ovenfra. Et vanlig hopp gir sju trinn. Et langt (trampoline) gir flere,
//            ett for hver 62. piksel, så ingen må hoppe lenger mellom dem
//   STJERNE  sover til et bånd går gjennom den. bilde: hvilket bilde den hører til (ikke i raden, tegneren leser det i brettet). Alle i bildet på én gang: st 3, for godt
// Er du alene, holder ditt eget bånd deg også, og du beholder de to nyeste. Det skifter av seg selv når noen våkner eller kommer.
// Alene er man også når alle de andre har vært stille i 26 sekunder, altså sovet i tjue. Å stå stille og holde båndet sitt er selve spillet her:
// den som gjør det mens en venn holder på, sovner ikke så fort (hold)
import { present, awake, tell, job } from '../folk.js';
import { root } from '../hotel/verktoy.js';
import { up } from './flytt.js';

export const STEP_W = 34, STEP_H = 8, FLICKER = 12;
const TICKS = [4, 10, 16, 23, 31, 38, 45], LONG = 600, GAP = 62, MANY = 12, AFTER = 6, FADE = 180, U = 4, MAX = 17, HIGH = 50;
const R = Math.round, b36 = (v, n) => Math.max(0, R(v)).toString(36).padStart(n, '0').slice(-n);

// Trinnene i et bånd, regnet ut fra teksten
export function prikker(p) {
  const out = []; if (!p) return out;
  let { x, y } = start(p);
  for (let i = 4; i + 1 < p.length; i += 2) { x += (parseInt(p[i], 36) - 18) * U; y += (parseInt(p[i + 1], 36) - 18) * U; out.push({ x, y }); }
  return out;
}
export const start = p => (p ? { x: parseInt(p.slice(0, 2), 36) * U, y: (parseInt(p.slice(2, 4), 36) - HIGH) * U } : null);

const seatOf = o => +o.id.slice(1) >> 1;
const mate = (s, o) => s.objects.find(q => q.type === 'band' && q !== o && seatOf(q) === seatOf(o));
const stands = (s, o) => s.players.some(p => present(p) && o.steps.includes(root(p)));
const flying = s => s.objects.reduce((v, o) => (o.type === 'band' && o.m.rec && o.m.k ? v | 1 << seatOf(o) : v), 0);
// De som er med: en som nettopp har sovnet, regnes med en stund til. Da lønner det seg ikke å legge fra seg telefonen
const GONE = 1560, HOLD = 3600;
export const crew23 = s => s.players.filter(p => !p.done && (awake(s, p) || p.nap < GONE));
export const lone = s => !s.solo && crew23(s).length === 1;
export const alone = s => lone(s) || (!!s.help && up(s).length < 4);                                // help: brettet hjelper dem som ikke kommer videre
function paint(o, p) {                                                       // o.steps lages på nytt, aldri endret, så kopien til robotene er trygg
  o.m.p = p; const mask = o.m.pass; o.steps = prikker(p).map(q => ({ x: q.x - STEP_W / 2, y: q.y, w: STEP_W, h: STEP_H, pass: mask }));
}
function wipe(o) { o.st = 0; o.m.t = 0; paint(o, ''); }
function fade(s, o) { if (o.st === 2) { o.st = 3; o.m.t = FLICKER; } else if (o.st === 1) wipe(o); }

export const BAND = {
  base: {},
  // Den første raden på hver plass husker også hoppet som males: rec 1 mens det varer, r tikk, k 1 for et langt hopp, n trinn, q teksten
  start: () => ({ p: '', t: 0, ord: 0, pass: undefined, gone: 0, rec: 0, r: 0, k: 0, n: 0, q: '', lx: 0, ly: 0, fx: 0, fy: 0, vy: 0, row: '', j: -1 }),
  build(s, o) { paint(o, o.m.p); },
  decks: o => (o.st === 2 || o.st === 3 ? o.steps : []),
  step(s, o) {
    const seat = seatOf(o), p = s.players.find(q => q.seat === seat), m = o.m, own = alone(s) || (p && o.steps.includes(root(p)));
    // Den som er kastet opp i en stor bue, flyr gjennom alle båndene. Ellers stanset den på et gammelt bånd, og buen fikk bare én fot
    const mask = (own ? 0 : 1 << seat) | flying(s) || undefined;
    if (mask !== m.pass) { m.pass = mask; const old = o.steps; paint(o, m.p); for (const q of s.players) { const i = old.indexOf(q.sup); if (i >= 0) q.sup = o.steps[i]; } }
    if (o.st === 3 && --m.t <= 0) wipe(o);
    if (p && o.st === 2 && awake(s, p)) hold(s, o, p);
    if (p) m.gone = 0; else if (o.st === 2 && ++m.gone > FADE && !stands(s, o)) fade(s, o);
  },
  late(s, o) {
    if (+o.id.slice(1) % 2) return;
    const seat = seatOf(o), other = mate(s, o), pair = [o, other], m = o.m, q = s.players.find(a => a.seat === seat), p = q && present(q) && !q.ride ? q : null;
    if (p && p.j !== m.j) { m.j = p.j; m.vy = 0; }                                   // flyttet på: det er ikke et hopp
    const off = p && !p.sup && p.vy < -100 && m.vy >= -1 && p.y + p.h > 40;          // ingen klatrer ut av brettet på sine egne bånd
    if (m.rec && (!p || p.sup || off)) finish(s, m, pair, q);
    if (off) {
      const solid = pair.filter(b => b.st === 2).sort((a, b) => a.m.ord - b.m.ord), keep = alone(s) ? 1 : 0;
      solid.slice(0, solid.length - keep).forEach(b => fade(s, b));
      Object.assign(m, { rec: 1, r: 0, k: -p.vy > LONG ? 1 : 0, n: 0, lx: R(m.fx / U) * U, ly: R(m.fy / U) * U, q: b36(m.fx / U, 2) + b36(m.fy / U + HIGH, 2), row: '' });
    }
    if (m.rec) {
      m.r++;
      const cx = p.x + p.w / 2, fy = p.y + p.h, far = Math.hypot(cx - m.lx, fy - m.ly);
      if (m.k ? m.n < MANY && far >= GAP : m.n < TICKS.length && m.r >= TICKS[m.n]) {
        const one = (v, down) => Math.max(-MAX, Math.min(MAX, down ? Math.ceil(v / U) : R(v / U)));   // heller litt for lavt, så en venn når det med samme hopp
        const dx = one(cx - m.lx), dy = one(fy - m.ly, true);
        m.lx += dx * U; m.ly += dy * U; m.q += (dx + 18).toString(36) + (dy + 18).toString(36); m.n++;
      }
      let row = pair.find(b => b.id === m.row);
      if (!row && m.n) { row = pair.find(b => b.st === 0); if (row) { m.row = row.id; row.st = 1; row.m.ord = s.tick; } }
      if (row && row.m.p !== m.q && m.n) paint(row, m.q);
      if (!m.k && m.n === TICKS.length && m.r > TICKS[6] + AFTER) finish(s, m, pair, q);
    }
    if (p) { m.fx = p.x + p.w / 2; m.fy = p.y + p.h; m.vy = p.sup ? 0 : p.vy; }
    // Ble det flere våkne, holder hver bare sitt nyeste. Et bånd noen står på, venter til de har gått av
    if (!alone(s)) { const solid = pair.filter(b => b.st === 2); if (solid.length > 1) { const a = solid.sort((x, y) => x.m.ord - y.m.ord)[0]; if (!stands(s, a)) fade(s, a); } }
  },
  clear(s, o, seat) { if (seatOf(o) === seat) { wipe(o); Object.assign(o.m, { rec: 0, row: '', j: -1 }); } },
  row: (o) => ({ who: seatOf(o), p: o.m.p }),
};
// p holder o. Tenner båndet en stjerne, får den stå et helt minutt. Ellers tjue sekunder, så lenge noen er på det, eller en venn i nærheten rører på seg
function hold(s, o, p) {
  if (s.objects.some(z => z.type === 'stjerne' && z.st === 2 && !z.off && lights(o, z))) job(s, p, HOLD);
  else if (stands(s, o) || s.players.some(q => q !== p && present(q) && q.nap < 240 && Math.abs(q.rest - p.rest) < 2)) job(s, p);
}
function finish(s, m, pair, q) {
  m.rec = 0; const row = pair.find(b => b.id === m.row) || (m.n ? pair.find(b => b.st !== 2) : null);
  if (!row || !m.n) { if (row) wipe(row); return; }
  if (row.m.p !== m.q) paint(row, m.q);
  row.st = 2; row.m.ord = s.tick; row.m.gone = 0; tell(s, 'band', { ...prikker(m.q)[m.n >> 1], w: 0, h: 0 }, { who: q ? q.id : '' });
}

// Går et fast bånd gjennom stjerna?
const SIZE = 26;
const lights = (b, o) => b.steps.some(q => Math.hypot(q.x + STEP_W / 2 - o.x - o.w / 2, q.y - o.y - o.h / 2) < SIZE + STEP_W / 2);
const lit = (s, o) => s.objects.some(b => b.type === 'band' && b.st >= 1 && lights(b, o));
export const STJERNE = {
  base: { bilde: 0 }, start: () => ({ on: 0 }),
  late(s, o) {
    if (o.st === 3) return;
    const on = lit(s, o); if (on && !o.m.on) tell(s, 'stjerne', o, { n: s.objects.filter(q => q.type === 'stjerne' && q.st >= 2).length + 1 }); o.m.on = on ? 1 : 0; o.st = on ? 2 : 0;
    const all = s.objects.filter(q => q.type === 'stjerne' && q.q.bilde === o.q.bilde && !q.off);
    if (all[all.length - 1] === o && all.every(q => q.st >= 2)) { for (const q of all) q.st = 3; tell(s, 'bilde', o, { i: o.q.bilde }); }
  },
  row: () => ({}),
};
