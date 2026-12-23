// Hjernene til brett 16. De to første spiller etter noen få regler og svarer med { keys }, så de går fort nok til ti stykker.
//   forsiktig (standard)   prøver aldri å dø
//   modig                  dør med vilje i hvert rom til hotellet er ferdig med det
//   sok                    søkeroboten fra bots2.mjs (treg, men finner veien selv)
import { awake, present } from '../../js/folk.js';
import { live } from '../bots2.mjs';
import { brain4 } from '../bots4.mjs';

const T = 40, mid = p => p.x + p.w / 2, feet = p => p.y + p.h, R = { right: true }, L = { left: true };
const F = 12 * T, UP = 7 * T;

// Når går det bra å gå under en presse eller et strykejern? v: farten man har. Den er farlig i noen få tikk etter varselet.
const clear = (s, o, x, w, v) => {
  if (o.off || o.f.soft) return true;
  if (!o.f.period) {                            // slår når noen kommer: vent til det har slått
    const m = o.m, left = m.a === 3 ? o.f.hold - m.t + o.f.back + o.f.warn : m.a === 4 ? o.f.back - m.t + o.f.warn : -1;
    return m.a === 0 ? x + w / 2 > o.f.near.x + o.f.near.w + 40 : m.a > 2 && (o.x + o.w + 6 - x) / v * 60 < left;
  }
  const k = (s.clock + o.f.phase) % o.f.period, hit = o.f.warn, end = hit + Math.ceil(o.f.drop / o.f.v * 60) + 3, a = (o.x - 6 - (x + w)) / v * 60, b = (o.x + o.w + 6 - x) / v * 60;
  if (b < 0) return true;
  for (let t = Math.max(0, a - 6); t <= b + 6; t++) { const q = (k + t) % o.f.period; if (q >= hit - 2 && q <= end) return false; }
  return true;
};

function regler(s, M, brave) {
  const G = {}, o = id => s.objects.find(q => q.id === id), n = id => o(id).m.n, ps = s.players.filter(p => !p.done && present(p)), up = ps.filter(p => awake(s, p)), k = s.key, d = s.door, port = o('port'), A = o('kA'), B = o('kB'), r5 = n('r5');
  const fetch = k && k.holder === null && up.reduce((a, p) => (!a || Math.abs(mid(p) - k.x) < Math.abs(mid(a) - k.x) ? p : a), null);
  // Rom 3: den fremste foran porten holder for de andre. Den som er gjennom, holder for den siste
  const back = up.filter(p => mid(p) > 49 * T && mid(p) < 61.4 * T), front = up.filter(p => mid(p) >= 61.4 * T && mid(p) < 68 * T), shut = !port.latched && !d.open;
  if (shut && !back.some(p => p.id === M.hold)) M.hold = back.length ? back.reduce((a, p) => (Math.abs(mid(p) - A.x - 20) < Math.abs(mid(a) - A.x - 20) ? p : a)).id : '';
  for (const [i, p] of ps.entries()) {
    const m = M[p.id] ||= { still: 0, x: 0 }, x = mid(p), y = feet(p), on = !!p.sup, r = p.x + p.w, low = y > UP + T || x > 120.6 * T;
    let key = { ...R }, jump = false; const edge = (at, near = 18 + 10 * (s.rnd('nær' + p.id + at) - 0.5)) => on && at - r < near && at - r > -26;
    const wantDie = brave && !d.open;
    if (x < 26.5 * T) {                                                              // rom 1
      const q = n('r1'), want = wantDie && q < 4 && !o('r1').m.k && s.clock - o('r1').m.t > 200;
      if (want) { if (q === 2 && x > 10.7 * T && x < 15 * T) key = { ...L }; }
      else if (q === 0) jump = edge(15 * T); else if (q === 1) jump = edge(15 * T); else if (q < 4) jump = edge(9.6 * T) || edge(15 * T);
      if (!want && wantDie && q < 4 && x < 8.8 * T && x > 7.8 * T) key = {};
    } else if (x < 48.4 * T) {                                                       // rom 2
      const q = n('r2'), iron = o('jern');
      for (const e of [33, 36, 39, 42]) if (y > (11 - (e - 33) / 3) * T + 4) jump ||= edge(e * T, q === 2 ? 26 : 14);
      if (q < 4 && !wantDie && r < 36.5 * T + 4 && r > 34.6 * T && !clear(s, iron, p.x, p.w, q === 2 ? 110 : q === 3 ? 500 : 200)) key = q === 3 ? { ...L } : {};
      if (q === 3 && !(wantDie && y < 9 * T + 4)) { if (!on && y < 11.8 * T && x > 33 * T) key = { ...L }; else if (on && x > 33 * T && x < 42 * T) key = r > 35 * T && x < 36.4 * T && !clear(s, iron, p.x, p.w, 230) ? { ...L } : {}; else if (on && x >= 42 * T && x < 46.5 * T) key = p.vx > 200 ? {} : { ...R }; }
      if (wantDie && q < 3 && x > 36.4 * T && x < 38.6 * T && y <= 10 * T + 4 && y > 9.5 * T) { jump = false; key = q === 2 && x < 37.4 * T ? { ...R } : {}; }
    } else if (x < 68 * T && shut && back.length) {                                                 // rom 3
      const hold = p.id === M.hold, to = hold ? (o('skammel').off ? A.x + 20 : A.x - 50) : x >= 61.4 * T ? (p === front[0] ? B.x + 20 : B.x + 70) : port.on ? 70 * T : (60 - i % 3) * T;
      key = Math.abs(to - x) < 9 ? {} : to > x ? { ...R } : { ...L }; if (hold && port.on && back.length === 1 && front.length && !o('kA').have) key = { ...R };
      if (hold && back.length === 1 && port.on && B.on) key = { ...R };
    } else if (x < 92.5 * T) {                                                       // rom 4
      const q = n('r4'), v = 205 + (x > 77 * T ? o('bane').f.v : o('bane').f.v * 0.9), J = [0, 1, 2].map(i => o('j' + i));
      if (x > 72 * T && q < 4 && !wantDie) { const a = x < 78 * T - 20 && x > 76.6 * T; if (a || (x > 78 * T && q < 3)) for (const e of J) if (e.x + e.w > p.x && e.x - r < (q >= 2 ? 999 : 90) && !clear(s, e, p.x, p.w, v)) key = a ? {} : q === 0 ? {} : { ...L }; }
      if (wantDie && q < 4 && x > 79 * T && x < 81.5 * T) key = x > 80.2 * T ? { ...L } : x < 79.8 * T ? { ...R } : {};      // blir stående under det første jernet
      if (x < 72 * T && edge(0)) jump = false;
    } else {                                                                         // rom 5
      const q = r5, to = d.open || p.hasKey ? d.x + 30 : p === fetch ? k.x + 14 : 118 * T - (p.seat % 5) * T;
      if (low) {
        if (p.hasKey || d.open) {                                                    // opp hyllene
          if (y > 10 * T + 4) { key = x < 124.3 * T ? { ...R } : x > 125.6 * T ? { ...L } : {}; jump = on && x > 123.6 * T; }
          else if (on && y > 9 * T) { key = { ...L }; jump = x < 124.7 * T; if (m.up) m.up = 0; } else if (on) { key = { ...L }; jump = true; m.up = 1; } else key = m.up || x > 122.8 * T ? { ...L } : x < 122.2 * T ? { ...R } : {};
          if (y > 10 * T + 4 && x > 119 * T && x < 121.5 * T && !clear(s, o('k5'), p.x, p.w, 200)) key = {};
        } else if (p === fetch && y < 11 * T && x > 120.6 * T) key = { ...L };                 // står på hylla rett over nøkkelen
        else key = Math.abs(to - x) < 9 ? {} : to > x ? { ...R } : { ...L };
        if (key.right && q < 7) { if (q === 0) jump ||= edge(104 * T); else jump ||= edge(104 * T); if (q >= 2) jump ||= edge(111 * T); if (y > F + 4) jump ||= edge(120 * T); }
        if (key.right && !(p.hasKey || d.open) && x < 121.3 * T && x > 119.6 * T && q >= 4 && q < 7 && !clear(s, o('k5'), p.x, p.w, 205)) key = {};
      } else {                                                                       // øverst, mot venstre
        key = { ...L }; const l = p.x;
        if (on && y < UP + 4) { if (q >= 6 && q < 7 && l - 105.4 * T < 18 && l > 104 * T) jump = true; if (q >= 5 && q < 7 && l > 109 * T && l < 110.4 * T) { const j = o('j5'), kk = (s.clock + j.f.phase) % j.f.period, b = (l - 107 * T + 40) / 205 * 60; for (let t = 0; t < b; t++) { const z = (kk + t) % j.f.period; if (!j.off && z >= 43 && z <= 60) key = {}; } } }
        if (y > UP + 4) { key = { ...L }; jump = on; }
      }
    }
    m.still = Math.abs(p.x - m.x) < 1 && (key.right || key.left) ? m.still + 1 : 0; m.x = p.x; if (m.still > 14 && (s.tick + p.seat * 17) % 40 < 14) jump = true;
    if (!key.right && !key.left && s.tick % 240 < 3) key = s.tick % 480 < 240 ? { ...L } : { ...R };
    if (on && (s.tick < 90 * s.rnd('start' + p.id) || (s.tick % 60 < 18 && s.rnd('nøl' + p.id + (s.tick / 60 | 0)) < 0.12)) && !(jump && key.right)) key = {};      // litt somling, ulikt for hvert frø
    m.j = jump && !(m.j && on); G[p.id] = { keys: { ...key, jump: m.j || (jump && !on) } };
  }
  if (s.solo) {
    const h = ps.find(p => p.hasKey), bed = o(s.bed), front0 = ps.reduce((a, p) => (!a || p.x > a.x ? p : a), null), tail = ps.reduce((a, p) => (!a || p.x < a.x ? p : a), null), last = tail && tail.x < bed.x - 40 && front0.x > bed.x - 80 ? tail : d.open || front0 === tail ? tail : front0, other = id => ps.find(p => p.id !== id);
    M.steer = (h && !d.open ? h : fetch && x5(fetch) && !d.open ? fetch : last)?.id ?? M.steer;
    const under = ps.find(p => p.id === M.steer), rider = under && ps.find(p => p !== under && Math.abs(p.x - under.x) < 40 && p.y < under.y - 20); if (rider && !(shut && (back.length || front.length))) M.steer = rider.id;
    if (shut && (back.length || front.length)) { const q = ps.find(p => p.id === M.hold); M.steer = back.length === 2 ? (port.on ? other(M.hold).id : M.hold) : front.length && !B.on ? front[0].id : (q || back[0] || last).id; }
  }
  return G;
}
const x5 = p => mid(p) > 93 * T;
export default (s, M) => regler(s, M, false);
export const modig = (s, M) => regler(s, M, true);

export const sok = (s, M) => {
  const G = brain4(s, M), ps = live(s).filter(present), o = id => s.objects.find(q => q.id === id), A = o('kA'), port = o('port'), n = id => o(id).m.n;
  if (s.door.open) return G;
  // Rom 3: den som er nærmest, holder. De andre venter foran porten, og den første gjennom tar den andre knappen
  const back = ps.filter(p => awake(s, p) && mid(p) > 49 * T && mid(p) < 61.5 * T), front = ps.filter(p => awake(s, p) && mid(p) >= 61.5 * T && mid(p) < 68 * T);
  if (!port.latched && (back.length || front.length)) {
    if (!back.some(p => p.id === M.hold)) M.hold = back.length ? back.reduce((a, p) => (Math.abs(mid(p) - A.x - 20) < Math.abs(mid(a) - A.x - 20) ? p : a)).id : null;
    back.forEach((p, i) => { G[p.id] = p.id === M.hold ? (o('skammel').off ? { x: A.x + 20, tol: 14 } : { x: A.x - 50, tol: 14 }) : { x: 63.2 * T, tol: 20 }; if (p.id !== M.hold && !port.on) G[p.id] = { x: (60.2 - i % 3) * T + 10, tol: 16 }; });
    front.forEach((p, i) => { G[p.id] = i ? { x: 66 * T, tol: 30 } : { x: 65 * T, tol: 12 }; });
    if (s.solo) { const q = s.players.find(p => p.id === M.hold), w = back.find(p => p !== q); M.steer = front.length && !back.length ? front[0].id : port.on && w ? w.id : port.on && front.length ? (q?.id ?? M.steer) : q?.id ?? M.steer; if (front.length && back.length) { const f = front[0]; if (Math.abs(mid(f) - 65 * T) > 14) M.steer = f.id; else { M.steer = back[0].id; G[back[0].id] = { x: 63.2 * T, tol: 20 }; } } }
    return G;
  }
  // Rom 5: opp hyllene med nøkkelen
  for (const p of ps) if (p.hasKey && feet(p) > 8 * T) G[p.id] = mid(p) < 123.5 * T && feet(p) > 9 * T ? { x: 125 * T, y: 10 * T, tol: 24 } : feet(p) > 9 * T && feet(p) <= 10 * T ? { x: 122.5 * T, y: 8.5 * T, tol: 30 } : feet(p) > 10 * T ? { x: 125 * T, y: 10 * T, tol: 24 } : { x: 119 * T, y: 7 * T, tol: 24 };
  if (s.solo && !M.pin) { const w = ps.filter(p => p.hasKey)[0] || ps.reduce((a, p) => (!a || mid(p) < mid(a) ? p : a), null); if (w) M.steer = w.id; }
  void n;
  return G;
};
