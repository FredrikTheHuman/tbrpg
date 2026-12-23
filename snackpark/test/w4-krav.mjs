// Kravene alle brettene i verden 4 skal bestå (kapittel 12 i planen). Brukes av w4-godnatt.test.mjs og w4-ikkelop.test.mjs:
//   krav('godnatt', { steps, deaths })   steps: { navn: (s) => boolsk } stedene på brettet, i rekkefølge
//   run(tests)                        kjører dem. node <fil> [ord]: bare de som har ordet i navnet
import { createState, step, removePlayer, addPlayer } from '../js/sim.js';
import { LEVELS } from '../js/levels.js';
import { createHost } from '../js/host.js';
import { present, awake, passes } from '../js/folk.js';
import { play4, check4, brainOf, rng, mk, live } from './bots4.mjs';

export class Fail extends Error {}
export const ok = (c, m) => { if (!c) throw new Fail(m); };
export const eq = (a, b, m) => ok(a === b, `${m}: ventet ${b}, fikk ${a}`);
export const levelOf = id => LEVELS.findIndex(L => L.id === id);
const hit = (a, b) => Math.min(a.x + a.w, b.x + b.w) > Math.max(a.x, b.x) && Math.min(a.y + a.h, b.y + b.h) > Math.max(a.y, b.y);
const where = s => `${s.bed} ` + live(s).map(p => `${p.id} ${(p.x / 40).toFixed(1)},${(p.y / 40 + 1).toFixed(1)}`).join(' ');
const sek = t => (t / 60).toFixed(0) + ' s';

export async function krav(id, { steps, slow = 1200 } = {}) {
  const ix = levelOf(id), brain = await brainOf(ix), names = Object.keys(steps);
  const play = (o = {}) => play4(ix, { brain, ...o });
  const won = (q, what) => { ok(q.won, `${what}: ikke vunnet. ${where(q.state)}`); return q; };
  const tests = {};
  for (const n of [1, 2, 3, 5, 10, 'alene']) tests[`1 roboter: n=${n}`] = () => {
    const out = [];
    for (const seed of [1, 2]) {
      const q = won(play({ n: n === 'alene' ? 2 : n, solo: n === 'alene', seed, net: n === 10 }), `frø ${seed}`), k = q.state.players.length;
      eq(q.arrived, k, 'gikk inn døra selv'); ok(q.tucks <= k / 5, `${q.tucks} båret i seng`);
      if (q.net) { ok(q.net.avg <= 900 && q.net.max <= 1150 && q.net.full <= 14000, 'nett ' + JSON.stringify(q.net)); eq(q.net.baselines, 1, 'hele bilder'); eq(q.net.errors.join(), '', 'felter'); }
      out.push(`${sek(q.ticks)}, ${q.deaths} netter${q.net ? `, nett ${q.net.avg}/${q.net.max}` : ''}`);
    }
    return out.join(' · ');
  };
  tests['1b én som bare roter: ingen venter mer enn 20 s på den'] = () => {
    const out = []; for (const n of [2, 4]) for (const seed of [1, 2]) {
      const free = play({ n: n - 1, seed }), id2 = 'p' + (n - 1), q = play({ n, seed, useless: [id2], each(s, M) { if (!M.t0 && live(s).every(p => p.id === id2)) M.t0 = s.tick; if (s.tick > 5 && M.t0) s.players.find(p => p.id === id2).nap = 9999; } });
      won(q, `n=${n} frø ${seed}`); ok(q.wait <= free.wait + slow, `n=${n}: ventet ${sek(q.wait)} på ett sted, uten den ${sek(free.wait)}`); out.push(`${sek(q.ticks)} (lengst ${sek(q.wait)})`);
    } return out.join(' · ');
  };
  tests['2 én går og én kommer på hvert sted, og den som har nøkkelen, går'] = () => {
    const join = []; names.forEach((k, i) => { join.push({ at: s => steps[k](s) && s.players.length > 3, remove: 'p' + i }, { at: s => steps[k](s) && s.players.length < 10, add: 'p' + (20 + i) }); });
    let gone = false; const q = play({ n: 6, seed: 3, join, each(s) { const h = s.players.find(p => p.hasKey); if (h && !gone && !s.door.open) { gone = true; removePlayer(s, h.id); } } });
    won(q, 'inn og ut'); ok(gone, 'ingen hadde nøkkelen'); return sek(q.ticks);
  };
  for (const [i, k] of names.entries()) tests[`3 én sovner, og så alle: ${k}`] = () => {
    // p0 sovner for godt på dette stedet. Så sovner alle i ett minutt: ingenting skal skje. Så våkner resten
    let from = 0; const all = i % 2 === 0; const q = play({ n: 4, seed: 4, max: 15 * 3600, each(s, M, inp) {
      if (!from && steps[k](s)) from = s.tick; if (!from) return; const t = s.tick - from;
      delete inp.p0; if (all && t < 1200 + 3600) for (const p of s.players) delete inp[p.id];
      if (all && t === 1230) { ok(!s.players.some(p => awake(s, p)), 'alle sover'); M.still = [s.clock, s.best.v, s.deathsTotal].join(); }
      if (all && t === 4700) { eq([s.clock, s.best.v, s.deathsTotal].join(), M.still, 'alt stod stille'); eq(s.status, 'playing', 'ikke vunnet'); }
    } });
    ok(from, 'kom aldri dit'); won(q, k); return `${sek(q.ticks)}, ${q.carried} båret inn`;
  };
  tests['3 den som har nøkkelen, sovner. Alle unntatt én sovner'] = () => {
    let who = ''; const q = won(play({ n: 4, seed: 5, each(s, M, inp) { const h = s.players.find(p => p.hasKey); if (h && !who) who = h.id; delete inp[who]; } }), 'nøkkelen'); ok(who, 'noen hadde den');
    const r = won(play({ n: 5, seed: 6, max: 15 * 3600, each(s, M, inp) { if (s.tick > 200) for (const p of s.players) if (p.id !== 'p2') delete inp[p.id]; } }), 'bare én våken'); return `${sek(q.ticks)} · ${sek(r.ticks)}, ${r.carried} båret inn`;
  };
  tests['3 alle dør i samme tikk, på hvert sted'] = () => {
    const did = new Set(), q = play({ n: 5, seed: 7, each(s) { for (const k of names) if (!did.has(k) && steps[k](s)) { did.add(k); for (const p of s.players.filter(present)) if (!p.ride && !p.carry) s.mod.die(s, p, 'h_bad'); eq(s.status, 'playing', 'ikke vunnet'); } } });
    eq(did.size, names.length, 'var alle stedene'); won(q, 'alle dør'); return `${sek(q.ticks)}, ${q.deaths} netter`;
  };
  tests['4 sjekk: ting, tekst, senger, plass og nett'] = () => { const q = check4(ix); eq(q.errors.join('; '), '', 'feil'); eq(q.warnings.join('; '), '', 'langt å gå'); return `nett ${q.net.avg}/${q.net.max}, hele ${q.net.full}`; };
  for (const [seed, n] of [[1, 7], [2, 3]]) tests[`5 tolv minutter på måfå, og så rekker de likevel fram (n=${n})`] = () => {
    // Folk går og kommer, og alle tastene er tilfeldige. Etterpå tar robotene over: ingen skal ha havnet på et sted uten vei videre
    const s0 = createState(ix, mk(n), { seed }), r = rng(seed * 31), K = {}; let base = null;
    for (let t = 0; t < 43200 && s0.status !== 'won'; t++) {
      for (const p of s0.players) { const k = K[p.id] ||= {}; if (r() < 0.03) { const v = r(); k.left = v < 0.36; k.right = v > 0.6; } k.jump = (t + p.seat * 9) % 60 < 15 && r() < 0.95; }
      if (t % 1500 === 1499) { if (s0.players.length < 10 && r() < 0.5) addPlayer(s0, { id: 'n' + t, name: 'Ny', char: 1 }); else if (s0.players.length > 2) removePlayer(s0, s0.players[r() * s0.players.length | 0].id); }
      step(s0, K);
      for (const p of s0.players) { ok(Number.isFinite(p.x + p.y + p.vx + p.vy), 'NaN'); if (present(p) && !p.soft && !p.carry) { const w = s0.walls.find(o => hit(p, o) && !passes(o, p)); ok(!w, `${p.id} inni ${w && (w.id || w.kind)} ved ${(p.x / 40).toFixed(1)},${(p.y / 40).toFixed(1)}`); } }
    }
    base = s0; if (base.status === 'won') return 'vant på måfå'; const v = base.best.v; for (const p of base.players) { p.nap = 0; p.done = false; }
    const q = play4(ix, { brain, seed, n: base.players.length, state: base, max: base.tick + 12 * 3600 }); won(q, `etter måfå (framgang ${v}) ${JSON.stringify(q.state.players.map(p => [p.id, p.ride, p.carry, p.away, p.nap, p.soft]))} ${JSON.stringify(q.state.key)} ${q.state.objects.filter(o => o.type === 'jakt').map(o => JSON.stringify(o.m))}`); return `framgang ${v} på måfå, så ${sek(q.ticks - 43200)}`;
  };
  tests['6 verten laster siden på nytt midt i'] = () => {
    let saved = null; const rooms = [], host = from => { const h = createHost({ name: 'A', char: 1 }, { onRoom: r => rooms.push(r), onNote() {}, onSave: v => { saved = JSON.parse(JSON.stringify(v)); }, saved: from }); h.attach({ broadcast() {}, send() {}, save: () => ({}), close() {} }); return h; };
    const h = host(null); h.onJoin('g', { name: 'B', char: 2 }); h.start(ix); const tip = !!LEVELS[ix].hint; eq(rooms.at(-1).tip, tip, 'hintet, første gang'); let now = 1000; for (let i = 0; i < 300; i++) h.frame(now += 1000 / 60);
    const p = h.state.players[0]; h.state.mod.die(h.state, p, 'h_bad'); h.state.pend.push(...h.state.events.splice(0)); h.frame(now += 20); h.frame(now += 20); const seed = h.state.seed;
    const k = host(saved); k.start(null); eq(k.state.level, ix, 'samme brett'); eq(k.state.seed, seed, 'samme frø'); eq(!!rooms.at(-1).tip, false, 'hintet er sagt'); ok(k.state.tick < 5, 'fra begynnelsen'); eq(k.state.bed, h.state.objects.find(o => o.type === 'bed').id, 'første seng');
  };
  return { tests, play, ix, brain, won, sek, where };
}

export async function kjor(tests) {
  let bad = 0; const want = process.argv.slice(2);
  for (const [name, f] of Object.entries(tests)) {
    if (want.length && !want.some(w => (/^\d/.test(w) ? name.startsWith(w) : name.includes(w)))) continue;
    const t = performance.now(); let text = '', fine = true;
    try { text = await f() || ''; } catch (e) { fine = false; text = e instanceof Fail ? e.message : e.stack; bad++; }
    console.log(`${fine ? 'ok  ' : 'FEIL'} ${name}  (${((performance.now() - t) / 1000).toFixed(1)} s) ${text}`);
  }
  console.log(bad ? `${bad} feil` : 'alt i orden'); process.exit(bad ? 1 : 0);
}
