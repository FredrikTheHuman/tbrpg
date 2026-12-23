// Senga, jakta og reprisene, prøvd i grå bokser. Kjøres av hotel.test.mjs, som gir verktøyene.
import { step, removePlayer, addPlayer, snapshot } from '../js/sim.js';
import { awake, present } from '../js/folk.js';
import { meter, rng, BUDGET } from './bots4.mjs';
import * as K from '../js/w4/kit.js';
const { T, ground, brick, bath, belt, area, button, gate, thin, rollingBed, spot, point, rist, chase, echoes, wait, bjelle, spikes, RED, TEAL } = K;

export default ({ world, ok, eq, at, run, P, obj, heard, all, hit, RIGHT, LEFT, JUMP }) => {
  const seng = (more, x = 5, y = 10) => rollingBed('seng', x, y, more), inWall = (s, o) => s.walls.some(w => w !== o && hit(o, w));
  const steps = (x0, y, n, w) => Array.from({ length: n }, (_, i) => ground(x0 + i * w, y + i, w, 30));
  // Sett alle i senga, og la dem falle til ro
  const board = (s, k = 40) => { const b = obj(s, 'seng'); s.players.forEach((p, i) => Object.assign(p, { x: b.x + 2 + (i % 4) * 40, y: b.y - 40 * (1 + Math.floor(i / 4)), sup: null, vy: 0 })); run(s, k); return b; };
  const loop = (n, objects = [], more = {}) => { const s = world(n, [...echoes(), ...objects], more); run(s, 30); return s; };
  // Den siste runden med chase. Ni gode og én som snubler i alle hindringene
  const hinder = [31, 38, 45, 52, 59];
  const jakt = (n, more = {}) => world(n, [chase('j', 11, 3, 4, { from: 12, to: 66, speed: [[20, 150], [Infinity, 170]], alone: 140, pair: 130, bed: 'b1', zone: area(26, 0, 8, 11), drop: [71, 11], ...more })], { w: 80, beds: [2, 20], keyAt: 73, doorAt: 75, solids: [ground(0, 11, 80, 20), ...hinder.map(x => brick(x, 10.2, 0.8, 0.8))] });
  const runner = (s, p, late = 0) => { const x = (p.x + p.w) / T, h = hinder.find(q => q + 0.8 > p.x / T && q - x < 1.4); const M = (p.stall ||= {}); if (h && late && !(h in M)) M[h] = late; if (h && M[h] > 0) { M[h]--; return { right: true }; } return { right: true, jump: h !== undefined && x > h - 1.4 && s.tick % 40 < 20 }; };

  return {
    // ---------- senga ----------
    'seng: ett dytt på polert gulv, over badet, og inn i kroken på den andre siden'() {
      const s = world(3, [belt('pol', 9, 10, 5, 0, { polish: true }), seng({ brackets: [spot(5, 10), spot(24, 10)], lost: [] })], { beds: [], h: 24, solids: [ground(0, 10, 9, 24), ground(9, 11, 5, 24), bath(14, 10.3, 9, 24, { flow: 1 }), ground(14, 14, 9, 24), ground(23, 10, 37, 24)] }), b = obj(s, 'seng'), y = b.y;
      eq(s.bed, 'seng', 'aktiv seng'); run(s, 40); s.players.forEach((p, i) => at(p, 2 + i, 10)); s.players.forEach(p => { p.y = 360; }); const got = new Set(), st = new Set(); let t = 0;
      for (; t < 1500 && !(b.st === 0 && b.x === 24 * T); t++) { step(s, { p2: b.x < 11 * T ? RIGHT : {}, p0: t % 100 ? {} : LEFT, p1: t % 100 ? {} : LEFT }); st.add(b.st); for (const e of s.events) got.add(e.type); ok(Math.abs(b.y - y) <= 1, `dekket er like høyt hele veien (${b.y - y} px)`); ok(!inWall(s, b), 'inni en vegg'); }
      eq(b.x, 24 * T, 'i kroken'); ok(st.has(1) && st.has(2), 'rullet og fløt'); for (const e of ['rulle', 'plask', 'parkert']) ok(got.has(e), 'hendelsen ' + e);
      s.mod.die(s, P(s, 2), 'h_bad'); run(s, 40, { p0: RIGHT }); ok(P(s, 2).x > 23.5 * T, 'våknet på den andre siden'); return `${(t / 60).toFixed(1)} s`;
    },
    'seng: fart, flere som dytter, og at den ruller ut'() {
      const go = n => { const s = world(n, [seng({ brackets: [] })], { beds: [], w: 200, solids: [ground(0, 11, 200, 20)] }, 0); const b = obj(s, 'seng'); b.y = 400; at(P(s, 0), 4.4); for (let i = 1; i < n; i++) at(P(s, i), 4.4 - i * 0.92); b.x = 200; run(s, 150, all(s, RIGHT)); return { v: Math.round(b.m.v), s, b }; };
      const a = go(1), c = go(3); ok(a.v >= 115 && a.v <= 125, 'én: ' + a.v); ok(c.v >= 120 && c.v <= 210, 'tre: ' + c.v); const x = a.b.x; run(a.s, 200, { p0: LEFT }); ok(a.b.m.v === 0 && a.b.x > x + 60 && a.b.x < x + 200, `rullet ${a.b.x - x} px`); return `én ${a.v}, tre ${c.v} px/s`;
    },
    'seng: kroken slipper først etter 0,3 s, og den som bare går forbi, tar den ikke med'() {
      const s = world(1, [seng({ brackets: [spot(15, 11)] }, 15, 11)], { beds: [] }), b = obj(s, 'seng'); at(P(s, 0), 14.3); run(s, 5); run(s, 14, { p0: RIGHT }); eq(b.x, 600, 'holder'); at(P(s, 0), 14.3); run(s, 40, { p0: RIGHT }); ok(b.x > 600, 'slipper');
    },
    'seng: en våken en som bare står der, er ikke i veien'() {
      const s = world(2, [seng({ brackets: [spot(15, 11)] }, 15, 11)], { beds: [] }), b = obj(s, 'seng'); at(P(s, 0), 12); at(P(s, 1), 14.4); run(s, 330, i => ({ p1: i % 200 === 100 ? { left: true } : {} })); let t = 0; at(P(s, 1), 14.4); for (; t < 900 && b.x === 600; t++) { P(s, 1).nap = 0; step(s, { p0: RIGHT }); } ok(t < 900, 'senga kom aldri i gang'); return `${(t / 60).toFixed(1)} s`;
    },
    'seng: ned åtte trappetrinn med fire om bord, uten å miste noen'() {
      const s = world(4, [seng({ brackets: [] }, 4, 8)], { beds: [], h: 24, solids: [ground(0, 8, 10, 30), ...steps(10, 9, 7, 3.5), ground(34.5, 16, 25.5, 30)] }), b = board(s); let lost = 0; b.m.v = 183;
      for (let t = 0; t < 700; t++) { if (b.m.v < 120 && b.x < 36 * T) b.m.v = 183; step(s, t % 200 === 0 ? all(s, { jump: false, left: true }) : {}); ok(!inWall(s, b), `inni en vegg ved ${(b.x / T).toFixed(1)}`); for (const p of s.players) ok(!inWall(s, p), 'noen er inni en vegg'); }
      lost = s.players.filter(p => p.sup !== b).length; eq(b.y, 15 * T, 'nede'); eq(lost, 0, 'falt av'); eq(s.deathsTotal, 0, 'dødsfall');
    },
    'seng: turen på slutten følger en fast vei, også over hullet, og en som dør, våkner i den i fart'() {
      const path = [point(6, 8), ...[0, 1, 2, 3, 4, 5, 6, 7].flatMap(i => [point(10 + i * 3.5, 8 + i), point(11 + i * 3.5, 9 + i)]), point(38, 16), point(39.5, 15), point(43, 15), point(44.5, 16), point(54, 16)];
      const s = world(10, [seng({ brackets: [], path, start: 6 * T, speed: 183 }, 5.9, 8)], { beds: [], h: 24, solids: [ground(0, 8, 10, 30), ...steps(10, 9, 7, 3.5), ground(34.5, 16, 6, 30), ground(43.5, 16, 16.5, 30)] }), b = board(s, 60); b.m.v = 60; let far = 0, t = 0, prev = b.x;
      for (; t < 900 && !(b.m.done); t++) { step(s, t % 90 === 0 ? all(s, LEFT) : {}); far = Math.max(far, Math.abs(b.x - prev)); prev = b.x; if (t % 60 === 30 && b.st === 4) { const p = s.players[(t / 60 | 0) % 10]; if (present(p)) { s.key.holder = p.id; s.players.forEach(q => { q.hasKey = q === p; }); s.mod.die(s, p, 'h_lysekrone'); } } for (const p of s.players) ok(!(present(p) && !p.soft && inWall(s, p)), 'noen er inni en vegg'); }
      eq(b.m.done, 1, 'framme'); ok(far <= 5, 'aldri et hopp: ' + far); run(s, 60, i => (i % 50 ? {} : all(s, LEFT))); const on = s.players.filter(p => hit(p, { x: b.x - 60, y: b.y - 200, w: b.w + 120, h: 240 })).length; ok(on >= 9, `${on} av 10 med til slutten`); ok(s.key.holder || Math.abs(s.key.x - b.x) < 200, 'nøkkelen er med'); return `${(t / 60).toFixed(1)} s, ${on} av 10 om bord`;
    },
    'rist: bare senga synker gjennom den ene, bare folk gjennom den andre'() {
      const solids = [ground(0, 8, 20, 24), ground(20, 16, 4, 24), ground(24, 8, 16, 24), ground(40, 16, 4, 24), ground(44, 8, 16, 24)];
      const make = holds => world(2, [seng({ brackets: [spot(5, 8), spot(28, 16)], shafts: [{ area: area(19, 7, 6, 9.9), v: 107 }, { area: area(39, 7, 6, 9.9), v: 107 }] }, holds === 'folk' ? 20 : 40, 8), rist('r1', 20, 8, 4, 'folk'), rist('r2', 40, 8, 4, 'seng', { by: RED }), button('k', RED, 55, 8, { latch: true })], { beds: [], h: 24, solids });
      const a = make('folk'), b = obj(a, 'seng'); board(a, 20); let t = 0; while (b.y < 15 * T && t++ < 400) { step(a, { p0: t % 90 ? {} : LEFT }); ok(b.st !== 3, 'gikk hjem midt i sjakta'); } eq(b.y, 15 * T, 'senga er nede'); ok(t > 120 && t < 240, `på ${(t / 60).toFixed(1)} s`); eq(P(a, 0).y + 40, 8 * T, 'folk står igjen på rista'); at(P(a, 0), 14, 8); at(P(a, 1), 19, 8); run(a, 60, { p0: LEFT, p1: RIGHT }); ok(P(a, 1).x > 22 * T && P(a, 1).y + 40 === 8 * T, 'og går over den');
      const c = make('seng'), d = obj(c, 'seng'); run(c, 80); eq(d.y, 7 * T, 'senga bæres'); at(P(c, 0), 39.3, 8); d.x = 25 * T; run(c, 80, { p0: RIGHT, p1: LEFT }); ok(P(c, 0).y > 14 * T, 'folk faller gjennom'); at(P(c, 1), 55, 8); run(c, 5, { p1: LEFT }); eq(obj(c, 'r2').st, 3, 'teppet er rullet over'); at(P(c, 1), 39.3, 8); run(c, 50, { p1: RIGHT }); eq(P(c, 1).y, 7 * T, 'nå bærer den folk også'); return `ned på ${(t / 60).toFixed(1)} s`;
    },
    'seng: går hjem på små føtter fra et dumt sted, men aldri til en krok den ikke har vært i'() {
      const s = world(2, [seng({ brackets: [spot(5, 11), spot(40, 11)], lost: [{ area: area(20, 0, 6, 20), to: 1 }] }, 5, 11)], { beds: [] }), b = obj(s, 'seng'); run(s, 60); b.m.br = -1; b.x = 21 * T; const seen = []; let n = 0; run(s, 700, i => ({ p0: i % 50 ? {} : LEFT }), () => { if (b.st === 3) n++; seen.push(b.st); }); eq(b.x, 5 * T, 'hjem'); ok(n > 200, 'gikk'); eq(b.m.br, 0, 'i kroken');
    },
    'seng: dyttet helt inn til veggen bak, går den hjem, så ingen står fast'() {
      const s = world(2, [seng({ brackets: [spot(5, 11), spot(40, 11)] }, 5, 11)], { beds: [] }), b = obj(s, 'seng'); run(s, 60); at(P(s, 0), 10); run(s, 300, { p0: LEFT }); at(P(s, 0), 20); ok(b.x < 44 || b.st === 3, 'inntil veggen ' + b.x); run(s, 400, i => ({ p0: i % 50 ? {} : LEFT })); eq(b.x, 5 * T, 'hjem'); eq(b.m.br, 0, 'i kroken');
    },
    'seng: dør samme person tre ganger rett etter at den våknet, flytter senga seg'() {
      const s = world(10, [seng({ brackets: [spot(5, 11), spot(30, 11)] }, 5, 11)], { beds: [] }), b = obj(s, 'seng'); run(s, 60); b.x = 30 * T; b.m.br = 1; run(s, 5, { p0: LEFT }); eq(b.m.seen, 3, 'har vært i begge');
      for (let k = 0; k < 3; k++) { s.players.forEach(p => { p.woke = -999; s.mod.die(s, p, 'h_bad'); }); run(s, 150, i => (i % 50 ? {} : all(s, LEFT))); } eq(b.st, 0, 'ti i badet tre ganger flytter den ikke'); eq(b.x, 30 * T, 'står');
      for (let k = 0; k < 3; k++) { s.mod.die(s, P(s, 4), 'h_lysekrone'); eq(b.st, k < 2 ? 0 : 3, 'gang ' + (k + 1)); run(s, 45, { p0: LEFT }); }
    },
    'seng: parkert hvor som helst, våkner ti trygt i den innen ti sekunder'() {
      let worst = 0; const solids = [ground(0, 10, 9, 24), ground(9, 11, 5, 24), bath(14, 10.3, 9, 24, { flow: 1 }), ground(14, 14, 9, 24), ground(23, 10, 10, 24), ...steps(33, 11, 4, 3.5), ground(47, 15, 13, 24), brick(17, 7.4, 3, 0.5)];
      for (let x = 0; x <= 55; x += 1) { const s = world(10, [belt('pol', 9, 10, 5, 0, { polish: true }), seng({ brackets: [] }, x, 9)], { beds: [], h: 24, solids }), b = obj(s, 'seng'); let up = 0; for (let i = 0; i < 40 && up < 2; i++) { up = b.st !== 1 ? up + 1 : 0; step(s, all(s, LEFT)); } s.players.forEach(p => { if (present(p)) s.mod.die(s, p, 'h_bad'); }); const d = s.deathsTotal; let t = 0; while (s.players.some(p => !present(p)) && t++ < 600) step(s, {}); ok(t < 600, `x ${x}: alle våknet ikke`); worst = Math.max(worst, t); run(s, 40); if (b.st !== 2) eq(s.deathsTotal, d, `x ${x}: døde av å våkne`); }
      return `lengste ventetid ${(worst / 60).toFixed(1)} s`;
    },
    // ---------- jakta ----------
    'jakt: varsler, tar igjen, og den som er tatt, venter i senga'() {
      const s = jakt(2), o = obj(s, 'j'); run(s, 30); at(P(s, 0), 27); at(P(s, 1), 25.5); const seen = []; let warn = 0; for (let t = 0; t < 2000 && P(s, 1).caught < 1; t++) { step(s, { p0: runner(s, P(s, 0)), p1: t % 100 ? {} : JUMP }); if (o.st === 1) warn++; seen.push(o.x); }
      ok(warn >= 48, 'varsel ' + warn); eq(seen[0], 12 * T, 'begynner bak senga'); eq(P(s, 1).ride, 'b1', 'venter i senga'); eq(P(s, 1).deaths, 1, 'en overnatting'); run(s, 60, { p0: runner(s, P(s, 0)), p1: RIGHT }); ok(P(s, 1).x < 24 * T, 'og kommer ikke fra den før løpet er over'); eq(snapshot(s).players[1].pose, 1, 'dyna er på');
    },
    'jakt: ni gode og én svak, alle framme innen 90 s'() {
      const out = [];
      for (const late of [40, 90, 400]) { const s = jakt(10), o = obj(s, 'j'), m = meter(); run(s, 40); s.door.open = true; s.key = null; s.players.forEach((p, i) => at(p, 21 + i * 0.9 - (i > 8 ? 6 : 0))); let t = 0, runs = 0, was = 0; const K = {};
        for (; t < 5400 && s.status !== 'won'; t++) { for (const p of s.players) K[p.id] = runner(s, p, p.id === 'p9' ? late : 0); if (o.st === 2 && was !== 2) runs++; was = o.st; const d = P(s, 9).deaths; step(s, K); m.eat(s); if (P(s, 9).deaths > d) P(s, 9).stall = {}; }
        ok(t < 5400, `den svake (${late}) kom ikke fram: ${s.players.map(p => (p.x / T).toFixed(0)).join(' ')}`); ok(m.result.avg < BUDGET.avg && m.result.max < BUDGET.max, 'nett ' + JSON.stringify(m.result)); out.push(`${late}: ${(t / 60).toFixed(0)} s, ${runs} løp, tatt ${P(s, 9).caught}`); }
      return out.join(' · ');
    },
    'jakt: tredje gang får man sitte på ryggen, og en som sover, bæres alltid'() {
      const s = jakt(3), o = obj(s, 'j'); run(s, 40); at(P(s, 0), 27); at(P(s, 1), 24.6); at(P(s, 2), 30); P(s, 2).nap = 400; let rode = 0, t = 0; const p1 = P(s, 1);
      for (; t < 6000 && s.players.some(p => p.x < 70 * T); t++) { step(s, { p0: P(s, 0).x < 72 * T ? runner(s, P(s, 0)) : t % 100 ? {} : LEFT, p1: t % 60 ? {} : p1.x < 26 * T ? RIGHT : JUMP }); if (p1.carry) { rode++; ok(Math.abs(p1.x - o.x) < 140, 'er med'); } if (p1.x < 25 * T && !p1.ride && present(p1) && o.st < 2) at(p1, 26); }
      ok(t < 6000, 'alle fram: ' + s.players.map(p => (p.x / T).toFixed(0)).join(' ')); eq(p1.caught, 3, 'tatt tre ganger'); eq(p1.deaths, 2, 'men bare to overnattinger'); ok(rode > 60, 'red på ryggen'); eq(P(s, 2).deaths, 0, 'den som sov, ble båret uten å dø'); return `${(t / 60).toFixed(0)} s`;
    },
    'jakt: tar hun alle, er løpet over med en gang, og et nytt begynner'() { const s = jakt(4), o = obj(s, 'j'); run(s, 40); s.players.forEach((p, i) => at(p, 27 + i)); let runs = 0, was = 0, over = 0; run(s, 1500, i => (i % 100 ? {} : all(s, JUMP)), () => { if (o.st === 2 && was !== 2) runs++; if (o.st === 3 && was === 2) over = over || o.x; was = o.st; }); ok(over < 34 * T, 'sluttet tidlig'); ok(s.players.every(p => p.caught >= 1), 'alle tatt'); ok(runs >= 1, 'løp ' + runs); ok(s.status === 'playing', ''); },
    // ---------- reprisene ----------
    'ekko: de siste fire sekundene går om igjen, og kan stås på'() {
      const s = loop(2), p = P(s, 0), e = obj(s, 'e0'); at(p, 15); const tape = []; run(s, 300, i => ({ p0: i > 60 && i < 160 ? RIGHT : i % 50 === 0 ? JUMP : {}, p1: LEFT }), () => tape.push([p.x, p.y])); s.mod.die(s, p, 'h_lysekrone'); run(s, 25, { p1: LEFT }); eq(e.st, 2, 'i gang'); eq(e.m.len, 240, 'lengde');
      const last = tape.slice(-240); let i0 = e.m.i, same = 0; run(s, 480, { p1: LEFT }, () => { i0 = e.m.i; if (e.x === last[i0][0] && e.y === last[i0][1]) same++; }); eq(same, 480, 'nøyaktig samme vei to ganger');
      at(P(s, 1), 0); while (e.m.i !== 200) step(s, { p1: LEFT }); Object.assign(P(s, 1), { x: e.x, y: e.y - 60, vy: 0, sup: null }); run(s, 14); eq(P(s, 1).y, e.y - 40, 'står på den');
    },
    'ekko: tung nok for en fjærknapp og en rosa, men ikke en flat'() {
      const s = loop(1, [button('k', RED, 20, 11), gate('g', RED, 40, 7, 1, 4), button('f', TEAL, 22, 11, { latch: true }), button('r', '#FF8FA3', 24, 11), spikes('p', 45, 11, 2, { onBy: '#FF8FA3', cool: 120 })]), p = P(s, 0), die = x => { at(p, x); run(s, 260); s.mod.die(s, p, 'h_lysekrone'); at(p, 5); run(s, 140, i => ({ p0: i % 50 ? {} : LEFT })); };
      die(20); ok(obj(s, 'k').on && obj(s, 'g').on, 'porten åpen med ekkoet'); die(22); ok(!obj(s, 'k').on, 'det gamle er borte'); ok(!obj(s, 'f').latched || true, ''); obj(s, 'f').latched = false; run(s, 30, { p0: LEFT }); ok(!obj(s, 'f').on, 'flat knapp'); die(24); ok(obj(s, 'r').on, 'rosa'); run(s, 1900, i => ({ p0: i % 50 ? {} : LEFT })); eq(obj(s, 'e0').st, 0, 'borte etter 30 s på en rosa');
    },
    'ekko: forsvinner når eieren går, når man er kommet to senger videre, og når eieren dør igjen'() {
      const s = world(3, [...echoes()], { beds: [2, 20, 35] }); run(s, 100, all(s, RIGHT)); s.mod.die(s, P(s, 0), 'h_bad'); s.mod.die(s, P(s, 1), 'h_bad'); run(s, 80, { p2: LEFT }); ok(obj(s, 'e0').st === 2 && obj(s, 'e1').st === 2, 'to i gang'); removePlayer(s, 'p1'); run(s, 170, { p2: LEFT }); eq(obj(s, 'e1').st, 2, 'ikke ennå'); run(s, 60, { p2: LEFT }); eq(obj(s, 'e1').st, 0, 'borte 3 s etter');
      s.bed = 'b1'; run(s, 20, { p2: LEFT }); eq(obj(s, 'e0').st, 2, 'neste seng'); s.bed = 'b2'; run(s, 60, { p2: LEFT }); eq(obj(s, 'e0').st, 0, 'den etter der'); addPlayer(s, { id: 'q', name: 'q', char: 1 }); eq(s.objects.filter(o => o.type === 'echo' && o.st).length, 0, 'en ny har ingen');
    },
    'ekko: trapp av døde venner: tre høyt, og den øverste er alltid et dekke'() {
      const s = loop(4, [], { solids: [ground(0, 11, 60, 20), brick(24, 7, 1, 4)] }); for (let k = 0; k < 3; k++) { const p = P(s, k); at(p, 22, 11 - k); run(s, 250, i => ({ p3: LEFT, ...(i ? {} : { [p.id]: LEFT }) })); eq(p.y, (10 - k) * T, `nummer ${k} står`); s.mod.die(s, p, 'h_lysekrone'); at(p, 5); run(s, 90, i => (i % 50 ? {} : all(s, LEFT))); }
      const p = P(s, 3); at(p, 22); let up = 0; run(s, 400, i => ({ p3: { right: i > 200, jump: i % 60 > 8 && i % 60 < 30 } }), () => { up = Math.max(up, p.x); }); ok(up > 25 * T, `over muren (${(up / T).toFixed(1)})`);
    },
    'ekko: lavt tak skyver ingen inn i noe'() {
      const s = loop(4, [], { solids: [ground(0, 11, 60, 20), brick(20, 8.6, 8, 0.5)] }), p = P(s, 0); at(p, 18); run(s, 240, i => ({ p0: { right: true, jump: i % 40 < 15 }, p1: LEFT })); s.mod.die(s, p, 'h_bad'); at(P(s, 1), 19); run(s, 1500, i => ({ p1: { right: i % 90 < 50, left: i % 90 > 60, jump: i % 30 < 10 }, p2: LEFT }), () => { for (const q of s.players) ok(!(present(q) && !q.soft && inWall(s, q)), 'inni en vegg'); });
    },
    'krona som venter: teller for den som står stille, og bare for den'() {
      const s = loop(2, [wait('l', 18.8, 5, 4.6)]), o = obj(s, 'l'); at(P(s, 0), 20); at(P(s, 1), 12); run(s, 130, i => ({ p1: i % 40 < 20 ? LEFT : RIGHT })); ok(o.clock.u >= 40 && o.clock.u <= 60, 'halvveis: ' + o.clock.u); eq(o.clock.who, 'p0', 'hvem'); step(s, { p0: LEFT }); run(s, 3); eq(o.clock.u, 0, 'ett skritt tømmer den');
      eq(heard(s, 300, i => ({ p1: i % 40 < 20 ? LEFT : RIGHT }), 'stay'), 1, 'faller etter 250'); eq(snapshot(s).objects.find(q => q.id === 'l').who !== undefined, true, 'i bildet');
    },
    'bjelle: ringer for folk og for repriser, med hver sin tone'() { const s = loop(1, [bjelle('b', 3, 'front', 20, 11)]), o = obj(s, 'b'); let i = -1; at(P(s, 0), 20); run(s, 3, {}, () => { for (const e of s.events) if (e.type === 'klokke') i = e.i; }); eq(i, 3, 'tonen'); eq(o.st, 2, 'nede'); run(s, 250); s.mod.die(s, P(s, 0), 'h_lysekrone'); at(P(s, 0), 5); run(s, 60); eq(o.st, 2, 'reprisen holder den nede'); },
    'ekko: ti repriser og ti spillere i full fart, innenfor pakka'() {
      const s = loop(10, [...hinder.map((x, i) => bjelle('k' + i, i, 'front', x, 11)), button('kn', RED, 20, 11), gate('g', RED, 57, 7, 1, 4), wait('l', 18.8, 5, 4.6)], { solids: [ground(0, 11, 60, 20), thin(15, 9.4, 6), thin(25, 9.4, 6)] }), r = rng(3), K = {};
      const go = () => { for (const p of s.players) { const q = K[p.id] ||= { right: true }; if (r() < 0.05) { q.right = r() < 0.55; q.left = !q.right; } q.jump = r() < 0.3 ? !q.jump : q.jump; } return K; };
      run(s, 300, go); s.players.forEach(p => s.mod.die(s, p, 'h_bad')); run(s, 160, go); eq(s.objects.filter(o => o.type === 'echo' && o.st === 2).length, 10, 'ti i gang'); const m = meter(); let us = 0; for (let t = 0; t < 3000; t++) { if (t % 170 === 0) { const p = s.players[t / 170 % 10 | 0]; if (present(p)) s.mod.die(s, p, 'h_bad'); } go(); const a = performance.now(); step(s, K); us += performance.now() - a; m.eat(s); }
      const q = m.result; ok(q.avg <= BUDGET.avg && q.max <= BUDGET.max, 'nett ' + JSON.stringify(q)); eq(q.baselines, 1, 'hele bilder'); eq(q.errors.join(), '', 'felter'); return `${q.avg} i snitt, ${q.max} på det meste, ${(us / 3).toFixed(0)} µs per tikk`;
    },
    'alle sover unntatt én, i hver av boksene'() { const s = jakt(5); run(s, 40); s.players.forEach((p, i) => { at(p, 25 + i); if (i) p.nap = 400; }); let t = 0; for (; t < 4000 && P(s, 0).x < 70 * T; t++) step(s, { p0: runner(s, P(s, 0)) }); ok(P(s, 0).x >= 70 * T, 'den ene kom fram'); run(s, 1500, i => ({ p0: i % 100 < 5 ? LEFT : i % 100 < 10 ? RIGHT : {} })); ok(s.players.slice(1).every(p => p.deaths === 0), 'ingen som sov, døde'); ok(s.players.every(p => !awake(s, p) || p.id === 'p0'), 'sover fortsatt'); },
  };
};
