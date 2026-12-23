// Brett 25: sola vil ikke stå opp.
//
//   DYNE     dyna som dras av. q: zone (belteområdet, piksler), belt (id-en til båndet som drar mot venstre, det stopper til slutt),
//            roll (id-en til dynerullen: en ting som er vegg, og slås av). u 0-100. st 0 venter, 2 noen løper, 3 av. Går aldri tilbake. v 1: noen løper nå
//   KLOKKE   vekkerklokka på hjul. from, to: bordet (piksler). need: så mange tikk må den ringe i alt. Den er aldri i veien for noen: man går
//            forbi bak den, dytter den, eller står på den. st 0 venter, 1 ringer, 2 holdt nede, 3 ferdig. u: 0-100 av ringingen
//            runder: true deler ringingen i tre runder. Etter hver av de to første gjesper sola: alle suges opp, og blåses bort igjen (pause)
//            intro: true låser hjulene til hånda har slått én gang, så alle ser hva som skjer med en klokke som står stille
//   HAND     hånda. i 0 eller 1. st 0 borte, 1 skygge (x er bestemt), 2 slår og ligger, 3 leter etter klokka. t: tikket fasen begynte (simTick)
//            lur: true gjør den lurere for hver runde: 1 slår der klokka er. 2 kryper etter den på bordet når den bommer. 3 slår der klokka er
//            på vei. Tar den en snack i stedet, tror den at det var klokka, og er fornøyd lenge. Ligger den på klokka, kan man hoppe på den:
//            det kiler, og den slipper før. got: 1 klokka, 2 en snack. kil: så mange ganger er den kilt
//   SOL      st 0 sover, 1 våken (døra takker), 2 folk takker, 3 oppe. eye 0-3: så mange øyne som gløtter, u 0-100: så høyt den har steget
//            thanks: maske med plassene som har sagt takk, q: maske med dem som venter på tur, who: den sola lyser på nå (-1 ingen)
import { TICK, tools, hit, xo, yo, setOff } from '../hotel/verktoy.js';
import { awake, present, tell, bit } from '../folk.js';
import { up, toss, lift } from './flytt.js';

const R = Math.round, cx = o => o.x + o.w / 2, by = (s, type) => s.objects.find(o => o.type === type);

// ---------- dyna ----------
const ALONE = 1200;
export const DYNE = {
  base: { belt: '', roll: '', pull: 7 }, start: () => ({ u: 0, t: 0, run: 0 }),
  late(s, o, ps) {
    if (o.st === 3) { const b = s.objects.find(a => a.id === o.q.belt); if (b && b.f.v) b.f = { ...b.f, v: 0 }; return; }   // båndet står, men er fortsatt gulv
    const all = up(s, ps), here = all.filter(p => hit(p, o.q.zone)), run = here.filter(p => p.dir > 0 && p.sup).length, m = o.m;
    if (here.length) m.t++;
    o.st = run ? 2 : 0; m.run = run ? 1 : 0;
    if (run) m.u = Math.min(100, m.u + o.q.pull * TICK * (s.solo || m.t > ALONE ? 1 : run / Math.max(1, all.length)));
    if (m.u < 100) return;
    o.st = 3; m.run = 0; tell(s, 'av', o);
    const roll = s.objects.find(a => a.id === o.q.roll);
    if (roll) { roll.wall = false; setOff(s, roll, true); }
  },
  row: o => ({ u: Math.floor(o.m.u), v: o.m.run }),
};

// ---------- klokka ----------
const ONE = 130, TWO = 180, DRAG = 110, YAWN = 190, SUG = 48, HAA = 26;
export const KLOKKE = {
  base: { from: 0, to: 0, need: 1200, thirds: 3, runder: false, intro: false }, start: () => ({ pause: 0, naps: 0, intro: 0, v: 0, r: 0, ring: 0, on: 0, push: 0, turn: 0, hands: 0, win: 0 }),
  deck: () => true,
  step(s, o, ps) {
    const m = o.m, q = o.q, all = up(s, ps); if (o.st === 3) return;
    if (!m.on) { if (all.some(p => Math.abs(cx(p) - cx(o)) < 320 && yo(p, o) > -80)) { m.on = 1; m.intro = q.intro ? 1 : 0; tell(s, 'ringer', o); } else return; }
    if (m.pause > 0) { m.pause--; o.st = m.pause ? 0 : 1; m.v = 0; yawn(s, o, ps); return; }
    // Hvem dytter? De som står med magen mot den, og køen bak dem
    const push = dir => { const list = all.filter(p => p.dir === dir && p.sup && p.sup !== o && yo(p, o) > 0), out = []; let edge = dir > 0 ? o.x + 14 : o.x + o.w - 14; for (const p of list.sort((a, b) => dir * (b.x - a.x))) { const g = dir > 0 ? edge - p.x - p.w : p.x - edge; if (g > 4 || g < -30) continue; out.push(p); edge = dir > 0 ? p.x + 4 : p.x + p.w - 4; } return out; };
    const east = push(1), west = push(-1), a = east.length, b = west.length, sh = s.objects.find(h => h.type === 'hand' && !h.off && h.st === 1 && Math.abs(cx(h) - cx(o)) < 120);
    let dir = Math.sign(a - b);
    // Fra begge sider: de som får den bort fra skyggen, vinner, og de vinner til hånda har slått. Ellers ville en tett flokk dyttet den fram og
    // tilbake. Er den unna, står den og rister igjen, og den dyttes aldri inn i enden av bordet når det er plass på den andre siden
    if (a && b || (sh && m.win && dir)) {
      if (sh && !m.win) m.win = sh.x + sh.w + 10 > q.to ? -1 : sh.x - o.w - 10 < q.from || cx(o) >= cx(sh) ? 1 : -1;
      const clear = sh && (m.win > 0 ? o.x >= sh.x + sh.w + 8 : o.x + o.w <= sh.x - 8);
      dir = sh && !clear ? m.win : 0; if (dir === 0) m.v = 0;
    }
    if (!sh) m.win = 0;
    const n = dir > 0 ? a : b; m.push = dir; m.hands = (dir > 0 ? east : dir < 0 ? west : []).reduce((q, p) => q | bit(p), 0);
    const grip = v => { if (q.runder) for (const p of [...east, ...west]) p.run = v; };                          // den som dytter, følger den, og løper ikke forbi
    if (m.intro) grip(40); else if (!m.turn && (a || b)) grip(dir ? n > 1 ? TWO : ONE : 40);
    if (m.intro) m.v = 0; else if (m.turn > 0) m.turn--;                                                        // på vei tilbake fra enden: da får ingen tak i den
    else if (dir) m.v = dir * (n > 1 ? TWO : ONE); else m.v = Math.sign(m.v) * Math.max(0, Math.abs(m.v) - DRAG * TICK);
    m.r += m.v * TICK; let d = Math.trunc(m.r); m.r -= d;
    if (o.x + d < q.from || o.x + d > q.to) { d = 0; m.r = 0; m.v = o.x + o.w / 2 > (q.from + q.to + o.w) / 2 ? -TWO : TWO; m.turn = 50; }       // snur selv i endene
    if (d) { tools.movePlatform(s, o, d, 0); }
    const down = s.objects.some(h => h.type === 'hand' && h.m.got === 1);
    if (down) { o.st = 2; return; }
    if (o.st !== 1) o.st = 1;
    m.ring++; const need = q.need; if (m.ring % 60 === 0) tell(s, 'ringer', o);
    if (m.ring >= need) { o.st = 3; m.v = 0; tell(s, 'ferdig', o); }
    else if (q.runder && thirds(o) > Math.floor((m.ring - 1) / need * 3 + 1e-6)) { m.pause = YAWN; m.naps = 0; m.v = 0; o.st = 0; }
  },
  row: o => ({ u: Math.floor(o.m.ring / o.q.need * 50) * 2 }),
};
// Hvor mange tredeler er ringt ferdig?
// Gjespet mellom rundene: først suges alle opp mot munnen, og så blåses de bort igjen, hver sin vei
function yawn(s, o, ps) {
  const t = YAWN - o.m.pause, sun = by(s, 'sol'); if (!sun) return;
  if (t === 8) tell(s, 'gjesp', sun);
  if (t === SUG) { tell(s, 'vind', sun); for (const p of up(s, ps)) if (!p.ride && !p.carry && !(p.flat > 0) && Math.abs(cx(p) - cx(sun)) < 700) toss(s, p, (cx(sun) - cx(p)) * 0.8, -780 - (p.seat % 3) * 16); }
  if (t === SUG + HAA) for (const p of ps) if (p.toss) { const way = Math.sign(cx(p) - cx(sun)) || (p.seat % 2 ? 1 : -1), room = way > 0 ? o.q.to + o.w - p.x - p.w : p.x - o.q.from; p.drift = way * Math.max(0, Math.min(330, (room - 30) / 0.95)); }
}
const thirds = o => Math.min(3, Math.floor(o.m.ring / o.q.need * 3 + 1e-6));

// ---------- hånda ----------
const HOLD = 120, SEARCH = 90, REST = 60, APART = 240, FOOLED = 80, HAPPY = 190, TICKLE = 45;
export const HAND = {
  base: { shadow: 100, i: 0, first: 90, lur: false, hold: HOLD, crawl: 75 }, start: o => ({ t: 0, a: 0, got: 0, k: 0, hits: 0, kil: 0, on: 0, r: 0, wait: o.def.first ?? 90 }),
  decks: o => (o.steps && o.st === 2 && o.m.got === 1 ? o.steps : []),
  step(s, o, ps) {
    const m = o.m, q = o.q, k = by(s, 'klokke'); if (!k || !k.m.on) return;
    if (k.st === 3 || k.m.pause) { o.st = 0; m.got = 0; m.t = 0; m.wait = REST + q.i * 90; return; }
    m.t++;
    const to = st => { o.st = st; m.t = 0; m.k = s.tick; }, others = s.objects.filter(h => h.type === 'hand' && h !== o && !h.off && h.st > 0), round = thirds(k), kx = () => R(cx(k) - o.w / 2);
    const clamp = x => Math.max(k.q.from, Math.min(k.q.to + k.w - o.w, x));
    // Hånda lukker seg om det den fant. På klokka: den slumrer, og det som er ringt i denne runden, er borte. Fjerde til sjette gang bare halve, og siden ingenting
    const catches = () => {
      m.got = 1; tell(s, 'slumre', o); k.m.v = 0; const safe = thirds(k) * k.q.need / 3; k.m.ring = Math.floor(!q.lur || k.m.naps < 3 ? safe : k.m.naps < 6 ? (safe + k.m.ring) / 2 : k.m.ring); k.m.naps++;
      o.steps = [{ x: o.x, y: k.y, w: o.w, h: 10 }]; m.on = ps.reduce((a, p) => (xo(p, o) > 0 ? a | bit(p) : a), 0);
    };
    const flat = p => { p.flat = 120; m.hits++; tell(s, 'flat', p, { who: p.id }); };
    if (o.st === 0) {
      if (m.t < m.wait) return;
      const x = clamp(kx() + (q.lur && round > 1 ? R(k.m.v * (shadowOf(k, o) + 12) / 60) : 0));
      if (others.some(h => Math.abs(h.x - x) < APART || (q.lur && h.st === 1))) { m.t = m.wait - 20; return; }
      o.x = x; to(1); m.wait = REST; tell(s, 'hand', o);
    } else if (o.st === 1) {
      const last = k.q.need - k.m.ring < 100;
      if (m.t < (last ? Math.max(140, shadowOf(k, o)) : shadowOf(k, o))) return;
      to(2); k.m.intro = 0; let hits = 0; m.got = 0;
      if (xo(k, o) > (q.lur ? 20 : 0)) { if (q.lur) o.x = clamp(kx()); catches(); } else tell(s, 'bom', o);
      for (const p of ps) if (awake(s, p) && xo(p, o) > 8 && p.y + p.h > o.y + o.h - 90) { hits++; flat(p); }
      if (!m.got && q.lur && hits) { m.got = 2; return; }
      if (!m.got) { to(3); m.r = 0; }
    } else if (o.st === 2) {
      if (q.lur && m.got === 1) {                                                     // hopp på den: det kiler
        let on = 0; for (const p of up(s, ps)) if (p.sup === o.steps[0] || (p.sup === k && xo(p, o) > 0)) { on |= bit(p); if (!(m.on & bit(p)) && !p.flat) { m.kil++; m.t += TICKLE; tell(s, 'fnis', p, { who: p.id }); } }
        m.on = on;
      }
      if (m.t >= (m.got === 2 ? FOOLED : q.hold)) { if (q.lur && m.got === 1) shake(s, o, k, ps); m.wait = m.got === 2 ? HAPPY : REST; m.got = 0; to(0); }
    } else {
      if (q.lur && round > 0 && m.t > 24) {                                             // den kryper etter klokka på fingrene
        m.r += q.crawl * TICK; const d = Math.trunc(m.r); m.r -= d; const x = clamp(kx()), dx = Math.sign(x - o.x) * Math.min(d, Math.abs(x - o.x));
        if (dx && !others.some(h => Math.abs(h.x - o.x - dx) < APART && Math.abs(h.x - o.x - dx) < Math.abs(h.x - o.x))) o.x += dx;
        const p = ps.find(p => awake(s, p) && !(p.flat > 0) && xo(p, o) > 34 && p.y + p.h > o.y + o.h - 30);
        if (p) { flat(p); to(2); m.got = 2; return; }
        if (xo(k, o) > 40) { to(2); catches(); return; }
      }
      if (m.t >= (q.lur && round > 0 ? SEARCH + 40 : SEARCH)) { m.got = 0; to(0); }
    }
  },
  row: o => ({ i: o.q.i, t: o.m.k, got: o.m.got, kil: o.m.kil }),
};
// Hånda slipper, og klokka rister av seg alle som står oppå
const shake = (s, o, k, ps) => { for (const p of ps) if (p.sup === k || (o.steps && p.sup === o.steps[0])) { const way = Math.sign(cx(p) - cx(k)) || (p.seat % 2 ? 1 : -1), room = way > 0 ? k.q.to + k.w - p.x - p.w : p.x - k.q.from; toss(s, p, way * Math.max(0, Math.min(230 + (p.seat % 3) * 40, room / 0.8)), -400 - (p.seat % 3) * 40); } };
// Har den truffet klokka flere ganger i samme runde, blir den trøttere, og skyggen varer lenger
const shadowOf = (k, o) => o.q.shadow + (o.q.lur ? Math.min(60, 15 * k.m.naps) : 0);

// ---------- takk ----------
// Her er det lov å bare se på. Brettet sørger for at tida går selv om ingen rører en tast (live i femminutter.js), og solstrålen finner dem som
// har lagt fra seg telefonen: den første etter seks sekunder, og så resten på rad og rekke
const HEART = 180, GAP = 45, IDLE = 720, SLEEPER = 360, NEXT = 30, BEAM = 120, RISE = 90;
const seats = s => s.players.reduce((a, p) => a | bit(p), 0);
const count = m => { let n = 0; for (; m; m >>= 1) n += m & 1; return n; };
export const SOL = {
  base: { after: 'klokke', glad: false }, start: () => ({ t: 0, thanks: 0, q: 0, last: 0, beam: -1, beamT: 0, fast: 0, armed: 0, u: 0, i: 0, order: '' }),
  late(s, o, ps) {
    const m = o.m, k = by(s, 'klokke');
    if (o.st === 0) { if (k && k.st === 3) { o.st = 1; m.t = 0; tell(s, 'vaken', o); } return; }
    if (o.st === 3) { m.t++; return; }
    m.t++;
    // Ingen hopp teller før hjertet til døra har landet, og en knapp som alt er nede, må slippes først
    if (o.st === 1) { m.armed = 0; for (const p of ps) p.thx = false; if (m.t >= HEART) { o.st = 2; m.last = s.clock; } return; }
    for (const p of s.players) {
      const b = bit(p); if (!p.held) m.armed |= b;
      if (p.held && m.armed & b && !(m.thanks & b) && !(m.q & b)) { m.q |= b; m.order += p.seat; if (m.beam === p.seat) m.beam = -1; }
    }
    const say = seat => { m.thanks |= 1 << seat; m.q &= ~(1 << seat); m.last = s.clock; const p = s.players.find(a => a.seat === seat); tell(s, 'takk', p || o, { who: p ? p.id : '', i: m.i++, n: s.players.length }); };
    const togo = seats(s) & ~m.thanks & ~m.q;
    if (m.order && s.clock - m.last >= GAP) { const c = +m.order[0]; m.order = m.order.slice(1); if (seats(s) >> c & 1) say(c); else m.q &= ~(1 << c); }
    else if (m.beam >= 0) { if (!(togo >> m.beam & 1)) m.beam = -1; else if (s.clock - m.beamT >= BEAM) { const c = m.beam; m.beam = -1; say(c); m.fast = 1; } }
    else if (togo && !m.order) {
      const list = s.players.filter(p => togo >> p.seat & 1), z = list.find(p => !awake(s, p));
      const p = z && s.clock - m.last >= (m.fast ? NEXT : SLEEPER) ? z : s.clock - m.last >= IDLE ? list[0] : null;
      if (p) { m.beam = p.seat; m.beamT = s.clock; }
    }
    // Sola stiger med andelen som har takket, og synker aldri
    const all = seats(s), goal = all ? 100 * count(m.thanks & all) / count(all) : 0; m.u = Math.min(Math.max(m.u, goal), m.u + 100 / RISE);
    if (!(all & ~m.thanks) && m.u >= 100) { o.st = 3; m.t = 0; tell(s, 'opp', o); if (o.q.glad) for (const p of ps) if (present(p) && !p.ride && !p.carry) lift(p, 520 + p.seat * 14); }
  },
  clear(s, o, seat) { o.m.thanks &= ~(1 << seat); o.m.q &= ~(1 << seat); o.m.order = o.m.order.replace(String(seat), ''); },
  row(o, s) { const k = s && by(s, 'klokke'); return { u: Math.floor(o.m.u), eye: k ? thirds(k) : 0, thanks: o.m.thanks, q: o.m.q, who: o.m.beam }; },
};
// Er sola oppe, og har den fått skinne litt? Brett 25 bruker den som won(s)
export const risen = (s, wait = 90) => { const o = by(s, 'sol'); return !!o && o.st === 3 && o.m.t >= wait && s.players.length > 0; };
