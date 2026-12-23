// Hjernene til brett 18. Standard: noen roper alltid i tide, så roboten vet om sine egne feller.
//   stum     ingen sier noe. Roboten vet bare det skjermen dens viser, gjennom hidden(): den lærer av å bli tatt
//   lurt     vennene sier fra, men tar feil halvparten av gangene
//   sok      søkeroboten fra bots2.mjs (treg, men den finner veien selv), sokStum: den samme uten venner
// De tre første spiller etter noen få regler, slik man gjør når man har skjønt brettet: { keys } i play4. Det går fort nok til ti stykker.
import { brain4 } from '../bots4.mjs';
import { awake } from '../../js/folk.js';
import { snapshot } from '../../js/sim.js';
import { hidden, seer } from '../../js/hotel-art.js';

const T = 40, F = 400, mid = p => p.x + p.w / 2, feet = p => p.y + p.h, R = { right: true }, L = { left: true };

// Hva vet p om fella o? 'ja': den er der, 'nei': det er ingenting der (kan være feil)
const secrets = s => { const v = snapshot(s), by = new Map(v.objects.map(o => [o.id, o])), eyes = new Map(); return (o, p) => { if (!eyes.has(p.id)) eyes.set(p.id, seer(v, p.id)); return hidden(by.get(o.id), eyes.get(p.id)); }; };

function regler(s, M, knows) {
  const G = {}, d = s.door, ps = s.players.filter(p => !p.done && !(p.away > 0)), traps = s.objects.filter(o => o.type === 'trap' && !o.off && o.st !== 3), k = s.key, blind = s.players.find(p => p.seat === (s.mod.top(s).w.blind));
  const fetch = k && k.holder === null && s.bed === 'b4' && ps.filter(p => awake(s, p)).reduce((a, p) => (!a || Math.abs(mid(p) - k.x) < Math.abs(mid(a) - k.x) ? p : a), null);
  for (const p of ps) {
    const m = M[p.id] ||= { still: 0, x: 0, pick: {}, d: 0 }, x = mid(p), y = feet(p), on = !!p.sup, mine = traps.filter(o => (o.g < 0 || o.g === p.g) && Math.abs(o.x - x) < 700), r = p.x + p.w;
    if (p.deaths !== m.d) { m.d = p.deaths; m.pick = {}; }
    const tell = o => knows(o, p), rnd = key => s.rnd(key + p.id + ':' + p.deaths);
    let to = d.open || p.hasKey ? d.x + 30 : p === fetch ? k.x + 14 : k && k.holder !== null && s.bed === 'b4' ? d.x + 100 + (p.seat % 4) * 42 : s.bed === 'b4' || x > 93 * T ? 97 * T : 1e9;
    if (p === blind) to = Math.min(to, d.x - 4 * T);
    let key = Math.abs(to - x) < 10 ? {} : to > x ? { ...R } : { ...L }, jump = false;
    // Hull
    if (key.right && on) for (const o of mine) if (o.q.kind === 'hole' && o.x - r < 14 + 12 * (s.rnd('nær' + p.id + o.id) - 0.5) && o.x + o.w > x && tell(o)) jump = true;
    if (!on) { const b = mine.find(o => o.q.kind === 'hole' && x > o.x + o.w - 4 && x < o.x + o.w + 2 * T), c = b && mine.find(o => o.q.kind === 'hole' && o.x > b.x && o.x - b.x < 5 * T); if (c && x > b.x + b.w + 30 && y < F) key = x > b.x + b.w + 40 ? { ...L } : {}; }
    // Opp eller ned: avsats, hylle, avsats
    for (const [a, n] of [[38, 3], [100, 5]]) {
      const u = (x / T - a) / 5, i = Math.floor(u); if (u < -0.4 || u > n + 0.4) continue;
      if (on && key.right && y > 9 * T + 4) { const next = (a + Math.ceil(u) * 5) * T; if (next - r < 22 && next - r > -30) jump = true; }           // opp på avsatsen
      if (i >= 0 && i < n && (u - i) * 5 < 1.5 && y <= 9 * T + 4) {                                       // på avsatsen: velg
        const here = mine.filter(o => (o.q.kind === 'foam' || o.q.kind === 'tile') && Math.abs(o.x - (a + 1.5 + i * 5) * T) < 4 && tell(o)), hi = here.some(o => o.y < 8 * T), lo = here.some(o => o.y > 8 * T), edge = (a + 1.5 + i * 5) * T;
        const go = m.pick[a + i] ||= hi ? 'ned' : lo ? 'opp' : rnd('valg' + a + i) < 0.5 ? 'ned' : 'opp';
        if (key.right && go === 'opp' && on && r > edge - 26) jump = true;
      }
      if (!on && !p.soap && p.vy > 0 && y > 7.6 * T && y < 9 * T && (u - i) * 5 < 1.5 + 0.4 && i >= 0) { const c = (a + i * 5 + 0.75) * T; if (x > c + 6) key = { ...L }; }      // ned fra den øverste: land på avsatsen
    }
    // Støvsugeren: rett opp når den er like bak
    for (const o of mine) if (o.q.kind === 'chaser' && o.st === 2 && tell(o)) { const gap = o.m.dir > 0 ? p.x - o.x - o.w : o.x - r; if (gap > -20 && gap < 62 && on && y > 9 * T) { jump = true; m.up = 34; } }
    if (m.up > 0) { m.up--; key = {}; }
    // Forhengene
    if (x > 82 * T && x < 86.6 * T && key.right) {
      const here = mine.filter(o => o.q.kind === 'curtain' && tell(o)), go = m.pick.gard ||= here.some(o => o.y > 7 * T) ? 'opp' : here.length ? 'ned' : rnd('gard') < 0.5 ? 'opp' : 'ned';
      if (on && y > 9.2 * T && x < 84 * T) jump = r > 83.6 * T; else if (go === 'opp' && on && y < 9.2 * T && x > 84.5 * T && x < 86 * T) jump = true; else if (go === 'opp' && on && y > 9.5 * T && x > 85.4 * T) { key = { ...L }; jump = true; }
    }
    // Står noen i veien, hopper man
    m.still = Math.abs(p.x - m.x) < 1 && (key.right || key.left) ? m.still + 1 : 0; m.x = p.x; if (m.still > 14 && (s.tick + p.seat * 17) % 40 < 14) jump = true;
    if (!key.right && !key.left && s.tick % 240 < 3) key = s.tick % 480 < 240 ? { ...L } : { ...R };       // den som venter, rører litt på seg
    if (on && !jump && (s.tick < 90 * s.rnd('start' + p.id) || (s.tick % 60 < 18 && s.rnd('nøl' + p.id + (s.tick / 60 | 0)) < 0.12))) key = {};      // litt somling, ulikt for hvert frø
    m.j = jump && !(m.j && on); G[p.id] = { keys: { ...key, jump: m.j || (jump && !on) } };
  }
  if (s.solo) { const h = ps.find(p => p.hasKey), last = ps.reduce((a, p) => (!a || p.x < a.x ? p : a), null); if (!ps.find(p => p.id === M.steer)?.soap && ps.find(p => p.id === M.steer)?.sup !== null) M.steer = (h && !d.open ? h : fetch && !d.open ? fetch : last)?.id ?? M.steer; }
  return G;
}
export default (s, M) => regler(s, M, () => true);
export const stum = (s, M) => { const f = secrets(s); return regler(s, M, (o, p) => !f(o, p)); };
export const lurt = (s, M) => { const f = secrets(s); return regler(s, M, (o, p) => !f(o, p) || s.rnd('løgn' + o.id + p.id) < 0.5); };

function gang(s, M) {
  const G = brain4(s, M), ps = s.players.filter(p => !p.done && !(p.away > 0)), d = s.door;
  if (!d.open && s.bed === 'b4') ps.forEach((p, i) => { if (!p.hasKey && s.key.holder !== null) G[p.id] = { x: d.x - 60 - 42 * (i % 4), tol: 40 }; });
  if (s.solo) { const h = ps.find(p => p.hasKey), last = ps.reduce((a, p) => (!a || p.x < a.x ? p : a), null); M.steer = (h && !d.open ? h : last)?.id ?? M.steer; }
  return G;
}
export const sok = gang;
// Det roboten ikke vet, tas bort fra kopien av spillet den tenker i (s.think i bots2.mjs)
export function sokStum(s, M) {
  s.think = (c, me, real) => {
    const f = secrets(real), gone = c.objects.filter(o => o.type === 'trap' && !o.off && f(o, me)); if (!gone.length) return;
    c.objects = c.objects.filter(o => !gone.includes(o)); for (const o of c.solids) if (o.pass !== undefined) o.pass = 0;
  };
  return gang(s, M);
}
