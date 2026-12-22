// Brett 7, «Rullebåndet»: kan det vinnes, hvor hardt er det, og kan det gå i stå?
//   node snackpark/test/w2-rullebandet.test.mjs [regler | strekk | spill 1,2,3 | heng]     som i w2-helt-trygt.test.mjs
import { LEVELS } from '../js/levels.js';
import { brain, cx, feet, live, check, T } from './bots2.mjs';
import { stretches, games, hangs, scene, claims, run } from './w2-helt-trygt.test.mjs';

const LEVEL = LEVELS.findIndex(l => l.id === 'rullebandet'), KANT = 112.5;
const obj = (s, id) => s.objects.find(o => o.id === id);

// Pinnene som blir til bro: én står stille ytterst, resten venter bak og løper når de har slått ned.
export const think7 = (s, M) => {
  const G = brain(s, M), ps = live(s).filter(p => !M.asleep?.has(p.id)), gate = obj(s, 'g'), n5 = obj(s, 'n5');
  M.holder = null;
  if (s.gcp === 3 && gate.need > 0) {
    const here = ps.filter(p => p.x < gate.x + 40), h = here.find(p => p.id === M.was) || here[here.length - 1];
    if (h && here.length > 1) {
      M.holder = M.was = h.id; G[h.id] = { x: 69.2 * T, tol: 30 };
      if (!gate.on) for (const p of here) if (p !== h) G[p.id] = { x: 73.2 * T + (s.tick % 80 < 40 ? -20 : 20), tol: 16 };
    }
  }
  if (s.gcp === 5) {
    const left = ps.filter(p => cx(p) < (KANT + 0.9) * T && feet(p) <= 11 * T + 2), b = left.reduce((a, p) => (!a || p.x > a.x ? p : a), null);
    if (n5.st !== 3) for (const p of left) G[p.id] = { x: (n5.st === 0 && p === b ? KANT + 0.05 : KANT - 1.7) * T, tol: n5.st === 0 && p === b ? 10 : 24 };
    else for (const p of ps) if (!p.hasKey && !(s.key && s.key.holder === null && cx(p) > 117 * T)) G[p.id] = { x: 119.4 * T, tol: 16 };
    if (s.key && s.key.holder === null && s.key.loose !== true) for (const p of ps) if (cx(p) > 118 * T) G[p.id] = null;
  }
  return G;
};
// Den som løper i trimrommet: styrer etter der den var for litt siden, og hopper over ertene.
export const hand7 = (s, p, M) => {
  if (p.id !== M.holder || cx(p) < 66.6 * T || cx(p) > 71 * T) { if (M.lag) M.lag[p.id] = null; return; }
  const q = ((M.lag ||= {})[p.id] ||= []); q.push({ x: cx(p), v: p.vx, pea: obj(s, 'e3').peas.some(e => e.on && e.x > p.x && e.x - p.x < 95) });
  const o = q.length > 9 ? q.shift() : q[0];
  return { left: false, right: o.x < 68.7 * T, jump: o.pea };
};

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) {
  const [what, ns, seeds] = process.argv.slice(2); let bad = 0; const t = Date.now(), how = { think: think7, hand: hand7 };
  const q = check(LEVEL); if (q.errors.length) { console.log('FEIL ' + q.errors.join('; ')); bad++; }
  if (!what || what === 'regler') {
    const g = s => obj(s, 'g').on, a = scene(LEVEL, 2, 3, { p0: 62, p1: 64 }), b = scene(LEVEL, 2, 3, { p0: 68.8, p1: 73 }), c = scene(LEVEL, 2, 4, { p0: 89, p1: 105.3 }), d = scene(LEVEL, 2, 5, { p0: KANT, p1: 109 });
    run(a, 60); run(b, 3); const shut = !g(a), open = g(b), slid = run(b, 90, { p1: { right: true } }).some(e => e.who === 'p0'); run(c, 10); const back = obj(c, 'bh').v < 0, ev = run(d, 110), n5 = obj(d, 'n5');
    bad += claims([['porten er stengt når ingen løper', shut], ['og åpen når en venn er på mølla', open], ['den som slutter å løpe, ramler av', slid], ['den rosa snur båndene under de andre', back],
      ['pinnene tar den som står ytterst', ev.some(e => e.who === 'p0' && e.cause === 'pinner')], ['og blir stående som bro', n5.st === 3 && n5.wall && n5.y === 11 * T]]);
  }
  if (!what || what === 'strekk') stretches(LEVEL, { tries: Number(ns) || 40, ...how });
  if (!what || what === 'spill') bad += games(LEVEL, (ns || '1,2,3,5').split(',').map(Number), { seeds: Number(seeds) || 1, ...how });
  if (!what || what === 'heng') bad += hangs(LEVEL, { ...how, rosa: { x: 105.3, cp: 3 }, only: ns && ns.split(',').map(Number) });
  console.log(`${bad ? 'FEIL' : 'OK'} (${((Date.now() - t) / 1000).toFixed(0)} s)`); process.exit(bad ? 1 : 0);
}
