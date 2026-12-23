// Brett 24: døra på ryggen. Den som bærer den, ER døra: alle som går inn i en tom ramme, kommer flygende ut av den, den veien den ser.
//
//   DRESS  id 'dora'. q: peg id-en til knaggen den henger på i starten
//          st 0 på en knagg (peg), 1 på en rygg (who), 2 på vei gjennom lufta til who, 3 hengt for godt
//          f: veien den peker, låst mens noen er på vei ut. q: hvor mange som står i kø inni den. uro 1: ingen har kommet videre på 20 s, så
//          den neste som tar på den som bærer, får den. x og y gjelder bare når st ikke er 1 (da er den på ryggen til who)
//   KARM   en ramme. Den virker alltid, og fører alltid til døra, hvor den enn er. st 0 vanlig, 2 noen gikk nettopp inn
//          floor: den ligger i gulvet. Jo fortere man faller i, jo lenger ut
//   KNAGG  i: nummeret langs brettet, 0 er den første. st 0 tom, 1 den ber om døra (den som bærer, er to ruter unna), 2 døra henger her
//          air: henger over ingenting, og tas i flukt (reach 90 px). last: hengslene, her henges den for godt. bird 1: et fugleskremsel holder den
//          f: veien døra peker når den blir hengt av seg selv. to: dit hopper døra i stedet, når den rister seg løs og skulle ha hengt her. oy: øya den står på
//   MUR    en vegg midt i veien. Den som kommer flygende ut av døra og rett i den, sier SPLÆTT, blir flat i 36 tikk, og lager et merke i veggen med
//          sin egen fasong. En som har stupt, slår dobbelt så hardt. Får den nok, raser den (st 3). u: 0-100, d: merkene, to tegn hver (høyden)
// Regler: ta på døra på en knagg, så bærer du den. Stå stille ved en knagg i 30 tikk, så henger den seg opp. Den som er skutt over og tar på
// en knagg lenger framme enn døra, får den. Er bare én våken, og døra peker en annen vei enn du går, snur den seg i stedet for å bli med.
// Kommer man tilbake med en gang, blir den med likevel.
// Ingen kan stå i veien: er det en vegg rett foran, kommer man ut på samme sted som den som bærer.
import { awake, present, tell, job } from '../folk.js';
import { hit } from '../hotel/verktoy.js';
import { send, shoot, up } from './flytt.js';

export const OUT = 420, HIGH = 500, FASTEST = 700, SPEED = 0.4;
const INSIDE = 15, EVERY = 15, STILL = 30, FLY = 18, REST = 1200, NEARPEG = 80, BORED = 300, CATCH = 90;
const R = Math.round, cx = o => o.x + o.w / 2, cy = o => o.y + o.h / 2;
export const dress = s => s.objects.find(o => o.type === 'dress');
const pegs = s => s.objects.filter(o => o.type === 'knagg' && !o.off);
const pegOf = (s, o) => s.objects.find(q => q.id === o.m.peg);
export const wearer = (s, o = dress(s)) => (o && (o.st === 1 || o.st === 2) ? s.players.find(p => (o.m.id ? p.id === o.m.id : p.seat === o.m.who)) : null);      // m.id er hvem, m.who er setet (til tegneren)
// De som er med: også den som akkurat nå er inne i en ramme eller i et poff
export const crew = s => s.players.filter(p => !p.done && awake(s, p));
const lone = s => crew(s).length === 1 && !s.solo;
const reach = k => (k.q.air ? { x: cx(k) - CATCH, y: cy(k) - CATCH, w: 2 * CATCH, h: 2 * CATCH } : k);

function wear(s, o, p, fly) {
  const m = o.m; m.who = p.seat; m.id = p.id; m.t = 0; m.still = 0; m.took = m.peg; m.uro = 0; o.st = fly ? 2 : 1; m.sx = o.x; m.sy = o.y; m.f = p.face || 1; tell(s, 'knagg', p, { who: p.id });
}
export function hang(s, o, k, f) {
  const m = o.m, last = k.q.last; m.skip = m.id; m.id = ''; m.peg = k.id; m.best = Math.max(m.best, k.q.i); m.cur = k.q.i; m.who = -1; m.still = 0; m.turnT = s.clock; m.uro = 0;
  o.st = last ? 3 : 0; o.x = R(cx(k) - o.w / 2); o.y = k.y; m.j = (m.j + 1) % 100; if (f) m.f = f;
  tell(s, last ? 'hengt' : 'knagg', k);
  if (last) { Object.assign(s.door, { x: R(cx(k) - s.door.w / 2), y: k.y + k.h - s.door.h, open: true, hidden: false }); }
}

export const DRESS = {
  base: { peg: '' },
  start: (o) => ({ who: -1, peg: o.def.peg || '', best: 0, t: 0, still: 0, took: '', skip: '', id: '', touch: 0, last: -99, j: 0, sx: 0, sy: 0, cur: 0, turnT: -99, flip: -999, uro: 0, f: 0, swap: 0, n: 0 }),
  build(s, o) { const k = pegOf(s, o); if (!o.m.f) o.m.f = k?.def.f || 1; if (o.st === 0 && k) { o.x = R(k.x + k.w / 2 - o.w / 2); o.y = k.y; } },
  late(s, o, ps) {
    const m = o.m, list = pegs(s), solo1 = lone(s), all = up(s, ps); let w = wearer(s, o);
    if (o.st === 3) { queue(s, o); return; }
    // Den som bar den, gikk eller sovnet: den rister seg løs og hopper til den siste knaggen den har vært ved
    // (to: heller den ved kanten, så den som er igjen alene, slipper å gå tilbake etter den)
    if ((o.st === 1 || o.st === 2) && (!w || w.done || !awake(s, w))) { const k = list.find(q => q.q.i === m.best) || list[0]; hang(s, o, (k.q.to && list.find(q => q.id === k.q.to)) || k, m.f); w = null; }
    if (o.st === 2) {
      const k = ++m.t / FLY; o.x = R(m.sx + (cx(w) - o.w / 2 - m.sx) * k); o.y = R(m.sy + (w.y - 20 - m.sy) * k);
      if (m.t >= FLY) { o.st = 1; o.x = o.y = 0; }
    }
    if (o.st === 1) {
      const inn = waiting(s).length; if (!inn && w.face) m.f = w.face;
      const at = present(w) && list.find(k => hit(w, reach(k)));
      if (at && at.q.last) { hang(s, o, at); return; }
      if (!at || at.id !== m.took) m.took = '';                                  // har gått fra den den tok døra fra
      m.still = at && (!m.took || solo1 || m.uro) && w.sup && !w.dir ? m.still + 1 : 0; if (at) { job(s, w); if (w.sup) m.cur = at.q.i; }
      if (m.still >= STILL) { hang(s, o, at, w.face); return; }
      m.uro = s.clock - Math.max(s.best.at, m.swap || 0) >= REST && all.length > 1 ? 1 : 0;
      if (m.uro) { const p = all.find(q => q !== w && hit(q, { x: w.x - 3, y: w.y - 3, w: w.w + 6, h: w.h + 6 })); if (p) { m.swap = s.clock; wear(s, o, p, true); } }
    } else if (o.st === 0) {
      const far = pegOf(s, o)?.q.to; if (far && s.clock - m.turnT > BORED && !waiting(s).length) { const k = list.find(q => q.id === far); if (k) { hang(s, o, k, m.f); return; } }   // henger den lenge der ingen trenger den, går den til kanten selv
      const box = { x: o.x, y: o.y, w: o.w, h: o.h };
      const on = all.filter(p => hit(p, box)), skip = on.some(p => p.id === m.skip); if (!skip) m.skip = '';
      const p = on.find(q => q.id !== m.skip);
      if (p) {
        if (solo1 && p.dir && p.dir !== m.f && s.clock - m.flip > 240) { m.f = p.dir; m.skip = p.id; m.turnT = m.flip = s.clock; tell(s, 'snur', o); }
        else { if (solo1) p.face = p.dir || p.face; wear(s, o, p, false); o.x = o.y = 0; }
      }
    }
    // En knagg lenger framme: den som når den, får døra. Høyt oppe må de tas i tur og orden, ellers kunne et hopp fra en sky ta en to skyer høyere.
    // Har døra ramlet ned på en sky lenger bak (cur), teller knaggen etter den også, for ellers kom ingen opp igjen.
    // På samme måte på bakken: henger døra på en øy lenger bak (oy), får den som er på øya foran, den til seg igjen
    const isle = list.find(k => k.q.i === m.cur)?.q.oy || 0;
    if (o.st < 2) for (const k of list) if (!k.q.last && (k.q.air ? k.q.i === m.cur + 1 || (k.q.i > m.best && !list.some(q => q.q.air && q.q.i > m.best && q.q.i < k.q.i)) : k.q.i > m.best || k.q.oy > isle)) { const p = all.find(q => q !== w && hit(q, reach(k))); if (p) { m.best = Math.max(m.best, k.q.i); m.cur = k.q.i; if (w) { o.x = R(w.x); o.y = R(w.y); } m.peg = k.id; wear(s, o, p, true); m.took = k.id; break; } if (w && present(w) && hit(w, reach(k))) m.best = Math.max(m.best, k.q.i); }
    queue(s, o);
  },
  row: o => ({ who: o.m.who, f: o.m.f, q: o.m.n, uro: o.m.uro, j: o.m.j }),
};
// Hvem er inne i døra nå, den som gikk inn først, først
const waiting = s => s.players.filter(p => p.away > 0 && p.then === 'vent' && p.how === 'ramme').sort((a, b) => a.innT - b.innT || a.seat - b.seat);
function queue(s, o) {
  const m = o.m, list = waiting(s); m.n = list.length; const p = list[0];
  if (!p || s.clock - p.innT < INSIDE || s.clock - m.last < EVERY) return;
  if (o.st === 3) { send(s, p, 'door', 1); m.last = s.clock; tell(s, 'ut', s.door, { who: p.id }); return; }
  if (o.st === 2) return;
  const w = wearer(s, o); if (o.st === 1 && (!w || !present(w))) return;                // den som bærer, er selv i et poff
  const src = o.st === 1 ? { x: w.x, y: w.y } : { x: cx(o) - p.w / 2, y: o.y + o.h - p.h }, f = m.f, v = f * Math.min(FASTEST, OUT + SPEED * (p.innV || 0));
  shoot(s, p, [{ x: src.x + f * 38, y: src.y }, { x: src.x + f * 20, y: src.y }, src], v, -HIGH);
  p.face = f; p.frameT = s.clock + 20; m.last = s.clock; m.n--; tell(s, 'ut', p, { who: p.id });
}

// Hvor langt er de? Bruk den i progress(s) på brettet: den siste knaggen døra har vært ved, og hengslene
export const pegProgress = s => { const o = dress(s); return o ? o.m.best * 10 + (o.st === 3 ? 5 : 0) : 0; };

export const KARM = {
  base: { floor: false }, start: () => ({ t: 0 }),
  late(s, o, ps) {
    if (o.m.t > 0 && --o.m.t === 0) o.st = 0;
    const d = dress(s); if (!d) return; const w = wearer(s, d);
    // Den som blir satt ned i en ramme (etter et poff), må ut av den før den virker igjen. Ellers kunne man gått i ring uten å røre en tast
    const inIt = p => cx(p) > o.x && cx(p) < o.x + o.w && p.y + p.h > o.y + (o.q.floor ? 4 : 8) && p.y < o.y + o.h;
    for (const p of up(s, ps)) {
      if (p.kin === o.id) { if (!inIt(p)) p.kin = ''; continue; }
      if (p !== w && p.away <= 0 && p.kj !== p.j && inIt(p)) { p.kin = o.id; continue; }
      if (p === w || p.away > 0 || p.toss || (p.frameT || 0) > s.clock || !inIt(p)) continue;                  // den som er på vei ut av døra, flyr forbi rammene
      const src = d.st === 1 && w ? w : { x: cx(d) - p.w / 2, y: d.y + d.h - p.h };
      p.innT = s.clock; p.innV = o.q.floor ? Math.max(0, p.vy) : 0; o.st = 2; o.m.t = 20; tell(s, 'inn', o, { who: p.id });
      send(s, p, 'vent', 1, 'ramme', { x: src.x, y: src.y });
    }
    const last = s.objects.filter(q => q.type === 'karm'); if (last[last.length - 1] === o) for (const p of ps) p.kj = p.j;
  },
  row: o => ({ floor: o.q.floor ? 1 : 0 }),
};
const SPLAT = 36, HARD = 560;
export const MUR = {
  base: { need: n => (n < 2 ? 4 : n < 4 ? 2 + 3 * n : Math.min(22, Math.round(8 + 1.4 * n))) }, start: () => ({ n: 0, t: 0, u: 0, d: '' }),
  build(s, o) { o.wall = o.st < 3; },
  late(s, o, ps) {
    if (o.st === 3) return; const m = o.m, d = dress(s);
    for (const p of up(s, ps)) if (p.toss && Math.abs(p.drift) > 300 && p.y + p.h > o.y && p.y < o.y + o.h && (p.drift > 0 ? Math.abs(p.x + p.w - o.x) < 4 : Math.abs(p.x - o.x - o.w) < 4)) {
      m.n += Math.abs(p.drift) >= HARD ? 2 : 1; m.t ||= s.clock; m.d = (m.d + R((p.y - o.y) / 4).toString(36).padStart(2, '0').slice(-2)).slice(-24);
      p.flat = SPLAT; p.drift = p.vx = 0; p.vy = Math.min(p.vy, 0); p.toss = false; if (d) d.m.swap = s.clock; tell(s, 'bonk', p, { who: p.id });
    }
    const all = o.q.need(Math.max(1, crew(s).length)), need = m.t && s.clock - m.t > 2700 ? Math.ceil(all / 2) : all;       // går det 45 sekunder, holder det med halvparten
    m.u = Math.max(m.u, Math.min(99, R(m.n / need * 10) * 10)); o.st = m.n ? 1 : 0;
    if (m.n >= need) { o.st = 3; m.u = 100; o.wall = false; o.off = true; s.walls = s.walls.filter(w => w !== o); tell(s, 'knas', o, { i: 4 }); }
  },
  row: o => ({ u: o.m.u, d: o.m.d }),
};
export const KNAGG = {
  base: { i: 0, f: 1, to: '', oy: 0 }, start: () => ({}),
  late(s, o) {
    const d = dress(s); if (!d) return; const w = wearer(s, d);
    o.st = d.m.peg === o.id && (d.st === 0 || d.st === 3) ? 2 : d.st === 1 && w && present(w) && d.m.took !== o.id && Math.abs(cx(w) - cx(o)) < NEARPEG + o.w / 2 && Math.abs(cy(w) - cy(o)) < 120 ? 1 : 0;
    o.m.bird = lone(s) && !o.q.last ? 1 : 0;
  },
  row: o => ({ i: o.q.i, bird: o.m.bird || 0, air: o.q.air ? 1 : 0, last: o.q.last ? 1 : 0 }),
};
