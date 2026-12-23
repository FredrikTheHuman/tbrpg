// Brett 15, «Fyrverkeriet»: kan det vinnes av alle, og kan noen sette seg fast? Robotene bruker bare venstre, høyre og hopp.
//   node snackpark/test/w3-fyrverkeriet.test.mjs                  de raske prøvene
//   node snackpark/test/w3-fyrverkeriet.test.mjs spill 1,2,10 2   hele spill med 1, 2 og 10 spillere, to frø hver, med tid og fall per sted
//   node snackpark/test/w3-fyrverkeriet.test.mjs spill alene 2    en som øver alene
import { createState, step, addPlayer, removePlayer, snapshot } from '../js/sim.js';
import { LEVELS } from '../js/levels.js';
import { check3 } from './bots3.mjs';
import { mk, live, cx, feet, rng, T } from './bots2.mjs';

export const NR = LEVELS.findIndex(L => L.id === 'fyrverkeriet');
// En robot er som en på telefon i sofaen: alt skjer lag tikk for sent, den hopper skjevt i forhold til NÅ (snitt og spredning
// i tikk), og av og til glemmer den å hoppe eller blir stående og le. treg: så lenge før den går videre når noe er nytt.
export const FOLK = { lag: 8, naa: 9, skjelv: 9, glem: 0.06, prat: 0.004, treg: 40, bom: 14 };
export const FLINK = { lag: 5, naa: 6, skjelv: 5, glem: 0.01, prat: 0, treg: 10, bom: 6 };
const gauss = r => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
const get = (s, id) => s.objects.find(o => o.id === id), mid = o => (o.x + o.w / 2) / T, F0 = 49, F1 = 43, F2 = 34, F3 = 28, TOPP = 20;
export const STEDER = ['gata', 'fossen', 'rista', 'isen', 'lyktene', 'trappa', 'himmelen', 'slutten'];

// Hvor er p, og hvilken tromme hører til der?
export function sted(s, p) {
  if (p.fly) return 7; if (p.ride) return 1;
  const x = cx(p) / T, y = feet(p) / T;
  if (x < 60) return y > 56.6 ? 0 : 1;
  if (y > F1 + 0.6) return 2; if (y > F2 + 0.4) return x < 110.6 ? 3 : 4; if (y > TOPP + 0.6) return 5; return 6;
}
// Hva vil p nå? { x, hopp: på tromma, i lufta: hit }. Et mål på hver, så de ikke står oppå hverandre.
function maal(s, p, M) {
  const ps = live(s), w = sted(s, p), her = ps.filter(q => sted(s, q) === w), i = her.indexOf(p), n = her.length, rad = (a, b) => (n < 2 ? (a + b) / 2 : a + (b - a) * i / (n - 1));
  const egne = c => s.objects.filter(o => o.type === 'button' && o.id[0] === c && !o.latched && o.who === p.id), under = c => { const l = egne(c).sort((a, b) => Math.abs(mid(a) - cx(p) / T) - Math.abs(mid(b) - cx(p) / T))[0]; return l && mid(l); };
  if (w === 0) return { t: 't0', x: rad(7.2, 16.8) };
  if (w === 1) return { x: 30, tol: 0.1 };
  if (w === 2) {
    const aapen = get(s, 'g1').on, liten = ps.find(q => q.size < 0 && !M.ute.includes(q.id));
    if (aapen) return { t: 't1', x: rad(83.6, 88.4) };
    if (!liten && (M.liten = ps.includes(M.liten) && !M.ute.includes(M.liten.id) ? M.liten : her.find(q => !M.ute.includes(q.id))) === p) return { x: 73.5, opp: F0 - 2 };
    if (p.size < 0) return { t: 't1', x: 80.82, noye: 6, luft: feet(p) / T < F1 + 0.2 ? 78 : 80.82 };
    return { t: 't1', x: rad(82.4, 89.3) };
  }
  if (w === 3) {
    if (!get(s, 'luke').latched && s.players.length > 1 && !(M.ute.length === ps.length - 1)) return p === her.reduce((a, q) => (q.x < a.x ? q : a)) ? { x: 77.9 } : { x: 92 };
    if (get(s, 'is').st === 3 || p.size > 0) return { x: 116.5, tol: 0.3 };
    if (feet(p) / T > F1 - 0.5 && cx(p) / T < 91.6 && get(s, 'g1').on) return { x: 94 };
    M.stor = her.includes(M.stor) && !M.ute.includes(M.stor.id) ? M.stor : her.find(q => !M.ute.includes(q.id)) || p;
    const [a, b] = p === M.stor ? [101.5, 101.5] : [96.8, 106.2]; return { t: 't2', x: p === M.stor ? 101.5 : (a + (b - a) * (i + 0.5) / n), luft: p === M.stor ? 101.5 : null };
  }
  if (w === 4) { const u = under('l'); return get(s, 'g3').on ? { t: 't3', x: rad(119.2, 123.8) } : { t: 't3', x: u ?? rad(116.8, 126.2), luft: u }; }
  if (w === 5) return feet(p) / T > F3 + 0.4 ? { t: 't4', x: rad(105.7, 114.8) } : { t: 't5', x: rad(92.2, 101.8) };
  if (w === 6) { const u = under('h'); return { t: 't6', x: u ?? rad(106.5, 118.5), luft: u }; }
  return {};
}
// Fingrene til én: gå mot målet, hopp opp på det som er i veien, og hopp når det står NÅ.
function finger(id, r, H) {
  let kø = Array(H.lag).fill({}), hopp = 0, naar = null, sist = '', pause = 0, fast = 0, lx = 0, dir = 0, bom = 0, hvem = -1;
  return (s, M) => {
    const p = s.players.find(q => q.id === id), g = maal(s, p, M), o = g.t && get(s, g.t), k = {}, w = sted(s, p);
    if (hvem !== w) { hvem = w; pause = r() * H.treg | 0; bom = gauss(r) * H.bom; }
    if (r() < H.prat) pause = 40 + r() * 80 | 0;
    if (p.ride) { // båten: hold til høyre, og hopp når noen roper
      const b = get(s, 'bat'); k.right = r() > 0.02; if (M.rop === undefined || s.tick - M.rop > 100) if (Math.abs(b.m.vx) < 60 && b.on) M.rop = s.tick;
      if (M.rop !== sist && s.tick >= M.rop + 10) { if (naar === null) naar = s.tick + Math.max(0, gauss(r) * H.skjelv + 6); if (s.tick >= naar) { naar = null; sist = M.rop; if (r() > H.glem) hopp = 7; } }
    } else if (!p.fly) {
      const x = cx(p) + p.vx * H.lag / 60, paa = o && p.sup && p.on === o.id, luft = !p.sup && p.vy < 500, mx = (luft && g.luft != null ? g.luft : g.x) * T + (g.noye || luft ? bom / 2 : bom), tol = g.tol !== undefined ? g.tol * T : g.noye || 12;
      if (g.x !== undefined && pause-- <= 0 && Math.abs(mx - x) > tol) { dir = Math.sign(mx - x); k[dir > 0 ? 'right' : 'left'] = true; } else if (p.sup && !paa && s.tick % 25 === 0) bom = gauss(r) * H.bom;   // ved siden av tromma: ta et skritt til
      fast = p.sup && (k.left || k.right) && Math.abs(p.x - lx) < 1 ? fast + 1 : 0; lx = p.x;
      const telles = paa && (o.v > 0 || o.st === 2);
      if ((fast > 5 && !telles) || (g.opp && Math.abs(cx(p) - g.x * T) < 44 && p.sup && feet(p) / T > g.opp + 0.5)) { hopp = 12; fast = -20; }
      if (paa && o.v === 1 && naar === null && sist !== o.m.n + '.' + o.m.miss) naar = 0;
      if (naar === 0 && o && o.st === 2) naar = s.tick + Math.max(1, H.naa + gauss(r) * H.skjelv - H.lag);
      if (naar > 0 && s.tick >= naar) { naar = null; if (o) sist = o.m.n + '.' + o.m.miss; if (r() > H.glem) hopp = 10; bom = gauss(r) * H.bom; }
      if (!paa) naar = null;
    }
    if (p.nap > 12 * 60 && s.tick % 60 === 0) hopp = 4;      // «hallo, skjer det noe?»: et menneske trykker på noe når alt står stille
    if (hopp > 0) { hopp--; k.jump = true; }
    kø.push(k); return kø.shift();
  };
}
// Spill videre fra s. each(s, M): kalles hvert tikk. sover: rører aldri noe. trass: går rundt, men hopper aldri på tromma.
export function videre(s, { seed = 1, folk = FOLK, max = 15 * 3600, each, sover = [], trass = [], stopp } = {}) {
  const r = rng(seed * 6151 + s.players.length), F = new Map(), M = { get ute() { return [...sover, ...trass]; } }, t0 = s.tick, tid = STEDER.map(() => [null, null]), fall = STEDER.map(() => 0), kast = {}, bom = {};
  let steer = s.players[0]?.id, byttet = 0;
  while (s.status !== 'won' && s.tick - t0 < max && !(stopp && stopp(s))) {
    const inp = {}, ps = live(s);
    if (s.solo && s.tick - byttet > 240 && ps.length > 1) { // den man ikke styrer, er lenger bak, eller den man styrer har ikke noe å gjøre
      const a = ps.find(p => p.id === steer) || ps[0], b = ps.find(p => p !== a), wa = sted(s, a), wb = sted(s, b), arb = p => s.objects.some(o => o.type === 'button' && o.id.length < 4 && o.who === p.id && !o.latched && (sted(s, p) === 4 ? o.id[0] === 'l' : o.id[0] === 'h'));
      if (a.sup && ((wa > wb && !(wa === 3 && !get(s, 'luke').latched)) || (wa === wb && wa > 3 && wa !== 5 && !arb(a) && arb(b)) || s.tick - byttet > 2400)) { steer = b.id; byttet = s.tick; }
    }
    for (const p of ps) { if (sover.includes(p.id) || (s.solo && p.id !== steer)) continue; if (!F.has(p.id)) F.set(p.id, finger(p.id, r, folk)); const k = F.get(p.id)(s, M); inp[p.id] = trass.includes(p.id) && p.on ? { left: s.tick % 40 < 6, right: s.tick % 40 > 33 } : k; }
    step(s, inp);
    for (const e of s.events) { if (e.type === 'fall') fall[Math.min(...live(s).filter(p => p.id === e.id).map(p => sted(s, p)), 7)]++; }
    for (const o of s.objects) if (o.type === 'drum') { const e = s.events.find(e => (e.type === 'taiko' || e.type === 'glipp') && Math.abs(e.x - o.x - o.w / 2) < 2 && Math.abs(e.y - o.y - o.h / 2) < 2); if (e) { const q = e.type === 'taiko' ? kast : bom; q[o.id] = (q[o.id] || 0) + 1; } }
    const w = live(s).map(p => sted(s, p)); STEDER.forEach((_, i) => { if (tid[i][0] === null && w.some(v => v >= i)) tid[i][0] = s.tick; if (tid[i][1] === null && w.every(v => v >= i)) tid[i][1] = s.tick; });
    if (each) each(s, M);
  }
  return { won: s.status === 'won', ok: s.status === 'won' || !!(stopp && stopp(s)), ticks: s.tick - t0, tid, fall, kast, bom, state: s };
}
const hvor = s => live(s).map(p => `${p.id}:${(cx(p) / T).toFixed(1)},${(feet(p) / T).toFixed(1)}`).join(' ');
export function rapport(ns, frø, folk = FOLK, log = console.log) {
  let feil = 0; const sum = {};
  for (const n of ns) for (let seed = 1; seed <= frø; seed++) {
    const alene = n === 'alene', s = createState(NR, mk(alene ? 2 : Number(n)), { solo: alene }), q = videre(s, { seed, folk }), sek = t => (t === null ? '-' : (t / 60).toFixed(0)); if (!q.won) feil++;
    log(`n=${n} frø ${seed}: ${q.won ? 'vunnet' : 'IKKE VUNNET ' + hvor(s)} på ${sek(q.ticks)} s, ${s.deathsTotal} fall. Framme (første-siste): ${STEDER.map((w, i) => `${w} ${q.tid[i].map(sek).join('-')}`).join(', ')}. Kast ${Object.entries(q.kast).map(e => e.join(' ')).join(', ')}, bom ${Object.entries(q.bom).map(e => e.join(' ')).join(', ')}`);
    STEDER.forEach((w, i) => { const a = i ? q.tid[i][1] : 0, b = i < 7 ? q.tid[i + 1][1] : q.ticks; if (a !== null && b !== null) (sum[w] ||= []).push((b - a) / 60); });
  }
  for (const [w, v] of Object.entries(sum)) log(`  ${w.padEnd(9)} ${(v.reduce((a, b) => a + b) / v.length).toFixed(0)} s i snitt (${Math.min(...v).toFixed(0)}-${Math.max(...v).toFixed(0)})`);
  return feil;
}

const ok = (v, m) => { if (!v) throw Error(m); };
const vinn = (s, o, m) => { const q = videre(s, o); ok(q.won, `${m}: ${hvor(s)}`); return q.ticks / 60; };
const flytt = (s, i, til = s.players) => { for (const p of til) { p.cp = i; p.y = s.height + 400; } step(s, {}); };
const sek = v => v.toFixed(0) + ' s';

const prover = {
  sjekk() { const q = check3(NR); ok(!q.errors.length, q.errors.join('; ')); return q.warnings.join('; '); },
  alle() { const v = []; for (let n = 1; n <= 10; n++) v.push(vinn(createState(NR, mk(n)), { seed: n + 40, max: 8 * 3600 }, 'n=' + n)); return v.map(sek).join(', '); },
  alene() { return [1, 2, 3].map(seed => sek(vinn(createState(NR, mk(2), { solo: true }), { seed, max: 9 * 3600 }, 'frø ' + seed))).join(', '); },

  // Noen har lagt fra seg telefonen: fra start, eller akkurat når de er den lille, den store eller eier en lykt.
  sover() {
    const v = [];
    for (const [n, z] of [[2, 1], [3, 1], [5, 2], [10, 3]]) { const s = createState(NR, mk(n)); v.push(vinn(s, { seed: n, sover: s.players.slice(0, z).map(p => p.id), max: 8 * 3600 }, `n=${n}, ${z} sover fra start`)); }
    for (const [navn, naar] of [['liten', (s, p) => p.size < 0], ['liten oppe', (s, p) => p.size < 0 && sted(s, p) === 3], ['stor', (s, p) => p.size > 0], ['lykt', (s, p) => sted(s, p) === 4 && p.on === 't3'], ['himmelen', (s, p) => p.on === 't6']]) for (const n of [2, 4]) {
      const s = createState(NR, mk(n)), sover = []; v.push(vinn(s, { seed: n + 3, sover, max: 8 * 3600, each: s => { if (!sover.length) { const p = live(s).find(p => naar(s, p)); if (p) sover.push(p.id); } } }, `n=${n}, ${navn} sovnet`)); ok(sover.length, navn + ' skjedde aldri');
    }
    return v.map(sek).join(', ');
  },
  // En som er våken og går rundt, men aldri hopper når det står NÅ, forsinker bare. Eier den en lykt, må verten gi den en pause.
  trass() { return [2, 3, 6].map(n => { const s = createState(NR, mk(n)); let siste = 0; const q = videre(s, { seed: n, trass: ['p0'], max: 12 * 3600, stopp: s => live(s).filter(p => p.id !== 'p0').every(p => sted(s, p) >= 4) }); ok(q.ok, `n=${n}: ${hvor(s)}`); removePlayer(s, 'p0'); siste = vinn(s, { seed: n }, `n=${n} etter pause`); return sek(q.ticks / 60) + '+' + sek(siste); }).join(', '); },

  // Folk går og kommer hele tida, også mens båten er ute og midt i fyrverkeriet.
  folk() {
    const v = []; for (const n of [2, 4, 9]) for (const hver of [170, 430]) {
      const s = createState(NR, mk(n)), r = rng(n * hver); let id = 20;
      v.push(vinn(s, { seed: n, max: 10 * 3600, each: s => { if (s.tick % hver || s.tick > 9000) return; if (s.players.length > 1 && (r() < 0.5 || s.players.length > 9)) removePlayer(s, s.players[r() * s.players.length | 0].id); else addPlayer(s, { id: 'p' + id++, name: 'Ny', char: id % 12 }); } }, `n=${n} hvert ${hver}. tikk`));
    } return v.map(sek).join(', ');
  },
  // Spredt utover hele brettet, og så rot på måfå i et halvt minutt. Hvor de enn havner, kan alle komme seg til topps.
  rot() {
    let verst = 0, c = 0; for (let seed = 1; seed <= 12; seed++) {
      const n = [2, 3, 5, 10][seed % 4], s = createState(NR, mk(n)), r = rng(seed * 71), hold = {}; videre(s, { seed, stopp: s => live(s).every(p => sted(s, p) >= 2) });
      for (const p of s.players) flytt(s, 2 + (r() * 6 | 0), [p]);
      for (let k = 0; k < 1800 && s.status !== 'won'; k++) { const inp = {}; for (const p of s.players) { const h = hold[p.id] ||= { t: 0, d: 0 }; if (h.t-- <= 0) { h.t = 10 + r() * 70 | 0; h.d = (r() * 3 | 0) - 1; } inp[p.id] = { left: h.d < 0, right: h.d > 0, jump: r() < 0.1 }; } step(s, inp); }
      verst = Math.max(verst, vinn(s, { seed, max: 8 * 3600 }, 'frø ' + seed)); c++;
    } return `${c} spill, lengst ${sek(verst)}`;
  },
  // Båten: går alle bakover, eller hopper den aldri, kommer den likevel til å kunne vinnes etterpå. Ingen kan bli igjen på brygga.
  baaten() {
    const v = []; for (const n of [1, 3, 10]) { const s = createState(NR, mk(n)), r = rng(n); videre(s, { seed: n, stopp: s => s.players.every(p => p.ride) }); for (let k = 0; k < 2400; k++) step(s, Object.fromEntries(s.players.map((p, i) => [p.id, { left: (k + i * 40) % 300 < 200, right: (k + i * 40) % 300 > 210, jump: r() < 0.03 }]))); v.push(vinn(s, { seed: n }, 'n=' + n)); }
    return v.map(sek).join(', ');
  },
  // Rista og isen kan ikke lures: uten en liten kommer ingen opp, og uten en stor kommer ingen gjennom.
  snarvei() {
    for (const n of [2, 5]) {
      let s = createState(NR, mk(n)); flytt(s, 2); s.objects = s.objects.filter(o => o.id !== 'liten'); let q = videre(s, { seed: n, max: 3600, stopp: s => s.players.some(p => sted(s, p) > 2) }); ok(!q.ok, 'kom opp uten å være liten');
      s = createState(NR, mk(n)); flytt(s, 3); get(s, 'luke').latched = true; s.objects = s.objects.filter(o => o.id !== 'stor'); q = videre(s, { seed: n, max: 3600, stopp: s => s.players.some(p => sted(s, p) > 3) }); ok(!q.ok, 'kom gjennom uten å være stor');
    } return '';
  },
  // Slutten: alle er blitt stjerner, hver på sitt sted, og alle får plass i ett bilde.
  slutt() {
    for (const n of [1, 4, 10]) { const s = createState(NR, mk(n)); let v = null; vinn(s, { seed: n, folk: FLINK, each: s => { if (s.players.every(p => p.fly === 3)) v = snapshot(s); } }, 'n=' + n); const x = v.players.map(p => p.x); ok(new Set(v.players.map(p => p.x + ',' + p.y)).size === n, 'to på samme sted'); ok(Math.max(...x) - Math.min(...x) < 22 * T, 'for spredt'); } return '';
  },
};

const [what, a, b, c] = process.argv.slice(2), selv = process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop());
if (!selv) { /* brukt av et annet skript */ }
else if (what === 'spill') process.exit(rapport((a || '1,2,3,5,10,alene').split(','), Number(b) || 1, c === 'flink' ? FLINK : FOLK) ? 1 : 0);
else {
  let bad = 0;
  for (const [navn, f] of Object.entries(prover)) if (!what || what === navn) { const t = Date.now(); try { console.log(`OK   ${navn}: ${f() || ''} (${Date.now() - t} ms)`); } catch (e) { bad++; console.log(`FEIL ${navn}: ${e.message}`); } }
  process.exit(bad ? 1 : 0);
}
