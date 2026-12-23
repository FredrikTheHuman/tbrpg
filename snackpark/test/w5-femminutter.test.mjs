// Brett 25, «Fem minutter til». Først det alle brett må klare, og så bobla, kulene, foten, hånda, klokka og takken.
//   node snackpark/test/w5-femminutter.test.mjs [ord]
import { prover, kjor, assert, where, sek } from './w5-prover.mjs';
import { play5, mk } from './bots5.mjs';
import { createState, step, addPlayer, removePlayer, snapshot } from '../js/sim.js';
import { createHost } from '../js/host.js';
import brain from './brains/femminutter.mjs';

const L = 24, T = 40, o = (s, id) => s.objects.find(q => q.id === id), kl = s => o(s, 'klokke'), r = s => kl(s).m.ring / kl(s).q.need * 3, X = p => (p.x + p.w / 2) / T, Y = p => (p.y + p.h) / T;
const run = (s, n, keys = {}, f) => { for (let i = 0; i < n; i++) { step(s, typeof keys === 'function' ? keys(i) : keys); if (f && f(i)) return i; } return n; };
const at = (p, x, y) => Object.assign(p, { x: Math.round(x * T - p.w / 2), y: Math.round(y * T - p.h), vx: 0, vy: 0, sup: null, toss: false, flat: 0, nap: 0, drift: 0 });
const alive = s => i => Object.fromEntries(s.players.map(p => [p.id, { left: i % 300 === 0, right: i % 300 === 150 }]));
const heard = (s, type, f = () => true) => s.events.filter(e => e.type === type && f(e)).length;
// Alle ved nattbordet, med dyna av og klokka i gang
const table = (n, { ring = 0, seed = 1, intro = false } = {}) => {
  const s = createState(L, mk(n), { seed }); s.bed = 'r4'; for (const q of s.objects) if (q.type === 'hvile') q.st = 3;
  s.players.forEach((p, i) => { at(p, 114 + i * 1.1, 12); p.rest = 4; }); o(s, 'dyne').st = 3; o(s, 'dyne').m.u = 100; run(s, 2, alive(s)); const k = kl(s).m; kl(s).st = 1; k.on = 1; k.intro = intro ? 1 : 0; k.ring = ring; return s;
};
// Klokka har ringt ferdig
const thanks = (n, seed) => { const s = table(n, { seed }); kl(s).m.ring = kl(s).q.need - 2; run(s, 6, alive(s)); assert.equal(o(s, 'sol').st, 1); return s; };

const steps = { bobla: s => s.tick > 200, senga: s => s.bed === 'r1', boblene: s => s.bed === 'r2', dyna: s => o(s, 'dyne').m.u > 30, foten: s => o(s, 'dyne').st === 3, klokka: s => kl(s).m.ring > 100, 'siste runde': s => r(s) > 2.1, takk: s => o(s, 'sol').st === 2 };
const all = prover(25, brain, { steps, seeds: [1, 2, 3, 4], minst: 80 * 60, live: ['takk'] });

kjor({
  ...all,
  // Her er det ingen dør. Det samme gjelder mens klokka ringer i siste runde. Etter at sola er våken, går alt av seg selv: se «helt tomme hender»
  '3 rett foran døra: alle sover et minutt, ingenting er vunnet'() {
    const out = [];
    for (const n of [1, 3]) for (const when of [s => r(s) > 1.9 && r(s) < 2, s => r(s) > 2.02 && r(s) < 2.1]) {
      let from = 0; const q = play5(L, { brain, n, seed: 2, max: 10 * 3600, each(s, M, inp) { if (!from && when(s)) from = s.tick; if (from && s.tick < from + 3600) { for (const p of s.players) delete inp[p.id]; assert.equal(s.status, 'playing'); assert.equal(o(s, 'sol').m.thanks, 0, 'ingen takk mens alle sover'); } } });
      assert(q.won, where(q.state)); assert(from); out.push(sek(q.ticks - 3600));
    }
    return out.join(' · ');
  },

  // Som i w5-prover.mjs, men her venter hintet til det betyr noe: når den første er framme ved klokka
  '6 verten laster siden på nytt midt i: fra begynnelsen, samme frø, og hintet kommer ikke igjen'() {
    let saved = null; const rooms = [], host = from => { const h = createHost({ name: 'A', char: 1 }, { onRoom: r => rooms.push(r), onNote() {}, onSave: v => { saved = JSON.parse(JSON.stringify(v)); }, saved: from }); h.attach({ broadcast() {}, send() {}, save: () => ({}), close() {} }); return h; }, rows = s => JSON.stringify(snapshot(s).objects);
    let now = 1000; const go = (h, n) => { h.frame(now); for (let i = 0; i < n; i++) { now += 1000 / 60; h.input({ left: false, right: i % 200 < 3, jump: false }); h.frame(now); } }, tips = () => rooms.reduce((a, r, i) => a + (r.tip && !rooms[i - 1]?.tip ? 1 : 0), 0);
    const h = host(); h.start(L); const seed = h.state.seed, first = rows(h.state); go(h, 300); assert.equal(tips(), 0, 'ikke ved månen'); h.state.bed = 'r4'; go(h, 60); assert.equal(tips(), 1); go(h, 900); assert.equal(tips(), 1);
    const k = host(saved); k.start(null); assert.equal(k.state.level, L); assert.equal(k.state.seed, seed); assert.equal(rows(k.state), first, 'helt likt'); rooms.length = 0; k.state.bed = 'r4'; go(k, 120); assert.equal(tips(), 0, 'hintet er sagt');
  },

  // ---------- veien opp ----------
  'bobla venter på folk, løfter alle som står på den, og kaster dem opp i senga'() {
    for (const n of [1, 3, 10]) {
      const s = createState(L, mk(n)), b = () => o(s, 'boble'); run(s, 400, alive(s)); assert.equal(b().st, 0, 'vokser ikke av seg selv');
      s.players.forEach((p, i) => at(p, 13.5 + (i % 3 - 1) * 0.6, 21.8 - Math.floor(i / 3))); let pop = 0; run(s, 420, alive(s), i => { if (!pop && s.events.some(e => e.type === 'spring')) pop = i; });
      assert(pop > 120 && pop < 260, `sprakk ved ${pop}`); const up = s.players.filter(p => X(p) > 18 && Y(p) < 18.1).length; assert(up >= Math.min(n, 7), `n=${n}: bare ${up} kom opp. ${where(s)}`); assert.equal(b().st, 0, 'klar igjen');
    }
  },
  'småboblene: den som bare løper og hopper fra kanten, kommer over. Den som står igjen på dem, faller og er straks tilbake'() {
    for (const edge of [50.6, 51.2, 51.8]) { const s = createState(L, mk(1)), p = s.players[0]; at(p, 48, 12); s.bed = 'r2'; let up = 0; const n = run(s, 400, i => { if (!up && X(p) > edge) up = i; return { p0: { right: true, jump: !!up && i - up < 12 } }; }, () => X(p) > 71 && p.sup); assert(n < 360, `fra ${edge}: ${where(s)}`); }
    const s = createState(L, mk(1)), p = s.players[0]; at(p, 48, 12); run(s, 30, alive(s)); at(p, 55, 11.9); s.bed = 'r2'; let poff = 0; run(s, 420, i => ({ p0: { jump: i % 100 === 0 } }), () => { poff += heard(s, 'poff', e => e.who); }); assert.equal(poff, 1); assert(X(p) < 52 && Y(p) <= 12.1, where(s));
  },
  'dyna: tre der én løper og to spaserer. Den ene er nok etter tjue sekunder, og dyna går aldri tilbake'() {
    const s = createState(L, mk(3)); s.bed = 'r3'; s.players.forEach((p, i) => at(p, 81 + i, 12)); let u = 0; const b = ['bule0', 'bule1'];
    const n = run(s, 6000, i => { const p = s.players[0], bump = b.map(id => o(s, id)).some(q => q.st === 2 && q.x / T - X(p) < 1.9 && q.x / T > X(p) - 0.5); return { p0: { right: true, jump: bump && (p.ground || p.vy < 0) }, p1: { left: i % 140 < 60 }, p2: { left: i % 300 < 90, right: i % 300 > 270 } }; }, () => { assert(o(s, 'dyne').m.u >= u, 'gikk tilbake'); u = o(s, 'dyne').m.u; return o(s, 'dyne').st === 3; });
    assert(n < 3600, `tok ${sek(n)}`); return sek(n);
  },
  'ingen kommer forbi rullen før dyna er av, heller ikke opp på hodene til hverandre'() { for (const seed of [1, 2, 3]) play5(L, { brain, n: 10, seed, max: 90 * 60, each: s => { if (o(s, 'dyne').st !== 3) for (const p of s.players) assert(X(p) < 98, where(s)); } }); },
  'kulene: den varsler i tre kvart sekund, og man kan hoppe over. Den som ikke gjør det, blir kastet bakover'() {
    for (const jump of [true, false]) { const s = createState(L, mk(1)), p = s.players[0]; s.bed = 'r3'; at(p, 88, 12); let warn = 0, hit = 0, t = 0; const b = () => o(s, 'bule0');
      run(s, 500, i => ({ p0: { right: true, jump: jump && b().st === 2 && b().x / T - X(p) < 1.9 && b().x / T > X(p) - 1 && (p.ground || p.vy < 0) } }), i => { if (b().st === 1) warn++; hit += heard(s, 'fnis'); if (hit && !t) { t = i; s.x0 = p.x; } if (t && i === t + 25) assert(p.x < s.x0 - 40, 'bakover'); return !!b().m.n && !b().st; });
      assert.equal(warn, 45); assert.equal(hit > 0, !jump, `hopp ${jump}: ${hit} treff`); }
  },
  'foten: tre kil, så ler den, og så flyr alle på den over til nattbordet, hvor de enn står'() {
    for (const n of [1, 2, 10]) { const s = createState(L, mk(n)); s.bed = 'r3'; o(s, 'dyne').st = 3; o(s, 'dyne').m.u = 100; const roll = o(s, 'rull'); roll.off = true; run(s, 1); s.players.forEach((p, i) => at(p, n < 3 ? 103 + i * 2 : 98.6 + i * 0.85, n < 3 ? 11 : 10.6)); let laugh = 0, kick = 0;
      run(s, 700, i => Object.fromEntries(s.players.map(p => [p.id, { jump: !kick && i % 40 < 8 }])), i => { if (!laugh && o(s, 'fot').st === 1) laugh = i; if (!kick && o(s, 'fot').st === 2) kick = i; return kick && i > kick + 160; });
      assert(kick - laugh >= 54, `varsler: ${kick - laugh}`); const over = s.players.filter(p => X(p) > 111); assert(over.length >= n * 0.8, `n=${n}: bare ${over.length} kom over. ${where(s)}`); assert(!s.players.some(p => X(p) > 136.9)); }
  },

  // ---------- klokka og hånda ----------
  'klokka: hånda slår alltid én gang på en klokke som står stille, og så er hjulene løse'() {
    const s = table(2, { intro: true }), k = kl(s), x = k.x; s.players.forEach((p, i) => at(p, 121 - i, 12)); let hit = 0; run(s, 400, () => ({ p0: { right: true } }), () => { hit += heard(s, 'slumre'); if (!hit) assert.equal(kl(s).x, x, 'står stille'); }); assert.equal(hit, 1); run(s, 300, () => ({ p0: { right: true }, p1: { right: true } })); assert(kl(s).x > x + 80, 'ruller');
  },
  'ti på bordet, fem på hver side som dytter innover: hånda bommer minst annenhver gang'() {
    const out = []; for (const seed of [1, 2, 3]) { const s = table(10, { seed }); let miss = 0, hit = 0;
      run(s, 3600, i => { const c = X({ x: kl(s).x, w: kl(s).w }); return Object.fromEntries(s.players.map((p, q) => [p.id, { [X(p) < c ? 'right' : 'left']: true, jump: i < 60 && q > 4 }])); }, () => { miss += heard(s, 'bom'); hit += heard(s, 'slumre'); kl(s).m.ring = Math.min(kl(s).m.ring, 500); });
      assert(miss + hit >= 6, `bare ${miss + hit} slag`); assert(miss >= hit, `bommet ${miss}, traff ${hit}`); out.push(`${miss} bom, ${hit} treff`); } return out.join(' · ');
  },
  'klokka dyttes inn i begge endene: den snur selv, og er aldri utenfor bordet'() {
    for (const n of [1, 5]) for (const way of [1, -1]) { const s = table(n); s.players.forEach((p, i) => at(p, way > 0 ? 121 - i * 0.95 : 127 + i * 0.95, 12)); let turns = 0; run(s, 1500, () => Object.fromEntries(s.players.map(p => [p.id, { [way > 0 ? 'right' : 'left']: true }])), () => { const k = kl(s); assert(k.x >= k.q.from && k.x <= k.q.to); if (k.m.turn === 49) turns++; kl(s).m.ring = 10; }); assert(turns > 0, `n=${n} vei ${way}: snudde aldri`); }
  },
  'hånda flater ut folk, men holder dem ikke nede, og en snack i stedet for klokka gjør den fornøyd lenge'() {
    const s = table(3), h = () => o(s, 'hand0'); let flat = 0, fooled = 0; run(s, 2000, i => { if (h().st === 1 && h().m.t < 3) { at(s.players[0], (h().x + 60) / T, 12); kl(s).m.ring = 10; const far = h().x > 124 * T ? 113 : 130; kl(s).x = far * T; } return alive(s)(i); }, () => { flat += heard(s, 'flat'); if (h().m.got === 2 && h().st === 2 && !fooled) fooled = 1; if (h().st === 0 && fooled === 1) { assert.equal(h().m.wait, 190); fooled = 2; } });
    assert(flat > 0 && fooled === 2, `flat ${flat}, lurt ${fooled}`); run(s, 200, alive(s)); assert(s.players.every(p => p.flat <= 120));
  },
  'å hoppe på hånda mens den holder klokka, kiler: den slipper før, og rister av seg dem som står der'() {
    const time = tickle => { const s = table(1), h = () => o(s, 'hand0'), p = s.players[0]; at(p, 115, 12); run(s, 600, alive(s), () => h().m.got === 1); assert.equal(h().m.got, 1); at(p, 124, 9.9); let kil = 0; const n = run(s, 400, i => ({ p0: { jump: tickle && i % 30 < 6, left: i % 300 === 0 } }), () => { kil = Math.max(kil, h().m.kil); return h().m.got !== 1; }); return { n, kil, toss: p.toss }; };
    const a = time(false), b = time(true); assert(b.kil >= 2, `kilt ${b.kil}`); assert(b.n <= a.n - 40, `${b.n} mot ${a.n}`); assert(a.toss, 'ristet av'); return `${a.n} tikk, kilt ${b.n}`;
  },
  'det som er ringt i en runde som er ferdig, er aldri borte, og etter seks slumringer i samme runde går ikke noe tapt'() {
    const s = table(1), k = () => kl(s); s.players.forEach(p => at(p, 113, 12)); let best = 0, naps = 0, prev = k().m.ring; run(s, 60 * 240, alive(s), () => { const t = Math.floor(r(s) + 1e-6); assert(t >= best, 'gikk en runde tilbake'); if (t > best) { best = t; naps = 0; } if (heard(s, 'slumre')) { naps++; if (naps > 6) assert(k().m.ring >= prev - 1, `mistet noe: ${prev} til ${k().m.ring}`); } prev = k().m.ring; return o(s, 'sol').st > 0; });
    assert.equal(o(s, 'sol').st > 0, true, 'også den som ikke gjør noe, får sola opp til slutt'); return `uten å røre klokka: ${sek(s.tick)}`;
  },
  'gjespet mellom rundene: alle suges opp, blåses hver sin vei, og lander på bordet'() {
    for (const n of [1, 4, 10]) { const s = table(n), k = kl(s); s.players.forEach((p, i) => at(p, 113 + i * 2.4, 12)); k.m.ring = Math.floor(k.q.need / 3) - 2; let up = 0, high = 99; run(s, 420, i => alive(s)(i), () => { up = Math.max(up, s.players.filter(p => p.toss).length); high = Math.min(high, ...s.players.map(Y)); for (const p of s.players) assert(X(p) > 110.8 && X(p) < 137.2, `utenfor: ${where(s)}`); }); assert(up >= n * 0.9, `n=${n}: ${up} fløy`); assert(high < 7.5, `høyest ${high}`); }
  },
  'hendene er aldri nærmere hverandre enn seks ruter, og bare én skygge om gangen'() {
    let two = 0; for (const n of [3, 10]) for (const seed of [1, 2]) play5(L, { brain, n, seed, each: s => { const a = o(s, 'hand0'), b = o(s, 'hand1'); if (a.off || b.off || !a.st || !b.st) return; two++; assert(Math.abs(a.x - b.x) >= 239, `${Math.abs(a.x - b.x)} piksler`); assert(!(a.st === 1 && b.st === 1), 'to skygger'); } }); assert(two > 200, `begge framme i ${two} tikk`);
  },
  'alene er det bare én hånd, og den er tregere'() { for (const solo of [true, false]) play5(L, { brain, n: solo ? 2 : 1, solo, seed: 1, each: s => { if (s.tick < 2) return; assert(o(s, 'hand1').off); assert.equal(o(s, 'hand0').q.shadow, 130); } }); },

  // ---------- takk ----------
  'takk: alle hamrer på hopp når klokka er ferdig. Hjertene kommer ett om gangen, med minst 45 tikk mellom'() {
    for (const n of [1, 2, 5, 10]) { const s = thanks(n), when = [], who = []; let up = 0; const left = run(s, 3000, i => Object.fromEntries(s.players.map((p, q) => [p.id, { jump: (i + q * 3) % 12 < 6 }])), i => { for (const e of s.events) if (e.type === 'takk') { when.push(i); who.push(e.who); assert.equal(e.i, when.length - 1, 'neste tone i skalaen'); } const u = o(s, 'sol').m.u; assert(u >= up, 'sola sank'); up = u; return s.status === 'won'; });
      assert(left < 3000); assert(when[0] >= 170, 'hjertet til døra først'); assert.equal(new Set(who).size, n, 'alle fikk si det selv'); assert(when.every((t, i) => !i || t - when[i - 1] >= 45), when.join()); }
  },
  'takk: ingen rører en tast. Solstrålen finner dem, én om gangen, og ingen kan holde det igjen'() {
    const s = thanks(3); let beam = 0; const n = run(s, 9000, i => ({ p0: { left: i % 300 === 0 }, p1: { right: i % 300 === 0 } }), () => { if (o(s, 'sol').m.beam >= 0) beam++; return s.status === 'won'; }); assert(n < 9000, 'kom aldri opp'); assert(beam >= 3 * 110, `strålen var framme i ${beam} tikk`); return sek(n);
  },
  'takk: helt tomme hender. Alle hopper én gang og ser på, eller rører ingenting i det hele tatt: sola kommer opp likevel, og alle får sitt hjerte'() {
    const out = []; for (const n of [1, 5, 10]) for (const hop of [true, false]) {
      const s = thanks(n), got = new Set(), sol = o(s, 'sol'); let beam = 0; run(s, 200, {}); if (hop) run(s, 8, () => Object.fromEntries(s.players.map(p => [p.id, { jump: true }])), () => { for (const e of s.events) if (e.type === 'takk') got.add(e.who); });
      const t = run(s, 3600, {}, () => { for (const e of s.events) if (e.type === 'takk') got.add(e.who); if (sol.m.beam >= 0) beam++; return s.status === 'won'; }); assert.equal(s.status, 'won', `n=${n}: sola ${sol.st}, ${sol.m.u}`); assert.equal(got.size, n); assert(t < (hop ? 900 + n * 45 : 600 + n * 160), sek(t)); if (!hop) assert(beam >= n * 118, 'alle fikk solstrålen'); out.push(`${n}: ${sek(t)}`); }
    return out.join(' · ');
  },
  'takk: én går mellom to hjerter, og en ny kommer. Sola synker aldri, og alle som er der, får takke'() {
    const s = thanks(4); let up = 0, k = 0; const got = new Set(); const n = run(s, 4000, i => Object.fromEntries(s.players.map((p, q) => [p.id, { jump: i > 200 + q * 130 && i % 20 < 8 }])), () => { const u = o(s, 'sol').m.u; assert(u >= up - 1e-9, 'sank'); up = u; for (const e of s.events) if (e.type === 'takk') { got.add(e.who); k++; if (k === 1) removePlayer(s, s.players.find(p => p.id !== e.who).id); if (k === 2) addPlayer(s, { id: 'ny', name: 'Ny', char: 5 }); } return s.status === 'won'; });
    assert(n < 4000); for (const p of s.players) assert(got.has(p.id), `${p.id} fikk ikke takke`);
  },
  'når sola er oppe, hopper alle, og så er det over, uten at noen må gjøre noe'() { const s = thanks(3); let glad = 0; run(s, 3000, i => Object.fromEntries(s.players.map(p => [p.id, { jump: i % 12 < 6 && o(s, 'sol').st < 3 }])), () => { if (o(s, 'sol').st === 3) glad = Math.max(glad, s.players.filter(p => p.vy < -200).length); return s.status === 'won'; }); assert.equal(s.status, 'won'); assert.equal(glad, 3); },

  // ---------- tid ----------
  'trege folk: et kvart til et halvt sekund bakpå hele tiden. Under sju minutter'() { const out = []; for (const n of [1, 'alene', 2, 4, 8]) { const q = play5(L, { brain, n: n === 'alene' ? 2 : n, solo: n === 'alene', seed: 5, slurv: 10, human: { lag: 14, react: 12, noise: 3, look: 700, budget: 260 } }); assert(q.won, `n=${n}: ${where(q.state)}`); assert(q.ticks < 7 * 3600, sek(q.ticks)); out.push(`${n}: ${sek(q.ticks)}`); } return out.join(' · '); },
});
