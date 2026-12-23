// Et rom som forbedrer seg når noen dør i det. Rommet har trinn, og alt annet på brettet kan høre til et rom:
//   { ..., room: 'r1', from: 1, to: 3 }        finnes bare på trinn 1 til og med 3 (av ellers)
//   { ..., room: 'r1', at: { 2: { v: -100 } } }  tallene i hazards.js byttes ut fra og med trinn 2
//
//   stages  siste trinn. every: minste tid mellom to trinn (240). glove: så lenge hanskene holder på først (45). calm: så lenge det nye er snilt (60)
//   auto    [{ n, area | x | when(s, o, ps) }]: trinn n kommer av seg selv, én gang, når noen våken er i area, eller har passert x (alle steder i piksler)
//   dies    false: dødsfall i rommet gir ikke neste trinn
//   alone   så mange tikk uten noe nytt, og det neste kommer av seg selv. Teller fra den første våkne kommer inn i rommet
//   over    her er man over det farlige (x). Hver ny som kommer hit, ber om det neste, om noen våken er bak og får se det
//   slow    så mange tikk har noen våken stått i rommet uten at noen ny kom over: da kommer det neste likevel. Ingen kan sperre rommet for de andre
// En død hvor som helst i rommet ber om det neste. Ti som dør samtidig, får bare ett.
// ask(s, id) ber om det neste, og ask(s, id, n) om trinn n. Rekkefølgen holdes, så alt blir sett. ask(s, id, n, true): rett til trinn n.
// Raden: n trinnet nå, k tikket det neste kommer (0: ikke noe på vei). st: 0 rolig, 1 hanskene er her, 3 siste trinn.
import { awake, bit, tell } from '../folk.js';
import { setOff } from './verktoy.js';

export const ROOM = {
  base: { stages: 1, every: 240, glove: 45, calm: 60, auto: [], dies: true, over: 0, slow: 0 },
  start: () => ({ n: 0, want: 0, t: -9999, k: 0, leap: 0, seen: 0 }),
  build(s, o) { apply(s, o, true); },
  step(s, o, ps) {
    const m = o.m, q = o.q;
    for (const a of q.auto) if (m.n < a.n && m.want < a.n && ps.some(p => awake(s, p) && (a.when ? a.when(s, o, p) : a.area ? near(p, a.area) : p.x + p.w / 2 > a.x && near(p, o)))) m.want = a.n;
    if (q.alone && !m.seen && ps.some(p => awake(s, p) && near(p, o))) { m.seen = 1; m.t = s.clock; }
    if (q.alone && m.n < q.stages && m.want <= m.n && s.clock - m.t >= q.alone && ps.some(p => awake(s, p) && near(p, o))) m.want = m.n + 1;
    if (q.over && m.n < q.stages) {
      const up = ps.filter(p => awake(s, p)), back = up.some(p => mid(p) < q.over && mid(p) > o.x - 200 && near(p, { ...o, x: o.x - 200, w: o.w + 200 }));
      for (const p of up) if (p.sup && mid(p) > q.over && near(p, o) && !(m.met & bit(p))) { m.met |= bit(p); m.wait = 0; if (back) ask(s, o.id); }
      m.wait = back && !m.k ? (m.wait || 0) + 1 : m.wait || 0;
      if (q.slow && m.wait > q.slow) { m.wait = 0; ask(s, o.id); }
    }
    if (!m.k && m.want > m.n && (s.clock - m.t >= q.every || m.leap > m.n)) { m.k = s.clock + q.glove; o.st = 1; o.at = s.tick + q.glove; tell(s, 'hansker', o, { room: o.id, n: Math.max(m.leap, m.n + 1) }); }
    if (m.k && s.clock >= m.k) { m.k = 0; m.wait = 0; m.n = Math.max(m.leap, m.n + 1); m.t = s.clock; o.at = 0; o.st = m.n >= q.stages ? 3 : 0; tell(s, 'fikset', o, { room: o.id, n: m.n }); }
    apply(s, o, false);
  },
  died(s, o, p, cause, at) { if (o.q.dies && near({ ...at, w: p.w, h: p.h }, o)) ask(s, o.id); },
  clear(s, o, seat) { o.m.met &= ~(1 << seat); },
  row: o => ({ n: o.m.n, k: o.at || 0 }),
};
const mid = p => p.x + p.w / 2;
const near = (p, z) => p.x + p.w / 2 > z.x && p.x + p.w / 2 < z.x + z.w && p.y + p.h > z.y && p.y < z.y + z.h;

// Be om neste trinn (eller trinn n). Mens hanskene alt er på vei med ett, teller det ikke en gang til.
export function ask(s, id, n, leap) {
  const o = s.objects.find(q => q.type === 'room' && q.id === id); if (!o) return;
  if (leap) o.m.leap = Math.max(o.m.leap, n);
  o.m.want = Math.min(o.q.stages, Math.max(o.m.want, n ?? o.m.n + 1));
}
// Slå av og på det som hører til rommet. Det som kommer, venter til ingen står i det.
function apply(s, o, now) {
  const n = o.m.n;
  for (const q of s.objects) if (q.def.room === o.id) {
    const d = q.def, on = n >= (d.from ?? 0) && n <= (d.to ?? 99);
    if (now && s.clock === 0) q.off = !on; else setOff(s, q, !on, o.q.calm);
    if (d.at && q.f && q.stage !== n) { q.stage = n; let f = null; for (const k of Object.keys(d.at)) if (n >= +k) f = { ...f, ...d.at[k] }; if (f) { q.now = f; q.f = { ...q.f, ...f }; } }
  }
}
