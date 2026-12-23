// Verden 5: hvileplassene, stigen av lys og den lille skya som henter. Regelen er «én oppe, alle oppe».
//
//   HVILE  en hvileplass: et bredt sted der alle får plass (minst åtte ruter). De står i rekkefølge i lista fra build().
//          as: 'sky' er en sky man lander på ovenfra, 'grunn' er bare et merke på bakken som alt ligger der.
//          hent: så lenge etter at noen nådde den, blir de som er lenger bak, hentet (600 tikk). 0: aldri
//          st 0 ingen har vært her, 1 noen er her (skya gjesper), 3 nådd. I bildet er alle som ligger foran bed i lista nådd, også med st 0
//   STIGE  ruller seg ut fra hvileplassen to når en våken har stått der i 30 tikk til sammen, og blir der for godt.
//          st 0 ingen, 1 ruller ut, 3 ferdig. who: plassen til den som kom først (fargen), -1 før det. k: tikket den begynte (simTick)
// p.rest: nummeret på den hvileplassen man sist sto på. s.bed: id-en til den nyeste (samme felt som senga i verden 4).
import { awake, tell } from '../folk.js';
import { root } from '../hotel/verktoy.js';
import { send, LIFT, up } from './flytt.js';

const YAWN = 30, EACH = 5;               // tikk før stigen ruller ut, og for hvert trinn

export const rests = s => s.objects.filter(o => o.type === 'hvile');
export const newest = s => s.objects.find(o => o.id === s.bed && o.type === 'hvile');
// Et dekke som ligger i samme høyde midt i den (lokket over et hull i gulvet), er også hvileplassen. Ellers hentet skya dem som sto der, om og om igjen
const on = (p, o) => { const r = root(p); return !!r && (r === o || ((r.kind || r.q?.solid === 'deck') && Math.abs(r.y - o.y) <= 2 && p.x + p.w / 2 > o.x && p.x + p.w / 2 < o.x + o.w)); };

export const HVILE = {
  base: { as: 'sky', hent: 600, fixed: true },       // fixed: folk.js skal ikke tro at den har hjul
  start: () => ({ at: -1, on: 0, who: -1 }),
  deck: o => o.q.as === 'sky',
  late(s, o, ps) {
    const m = o.m, list = rests(s), i = list.indexOf(o);
    let n = 0;
    for (const p of ps) if (on(p, o)) {
      if (p.rest !== i) { p.rest = i; p.low = s.clock; }
      if (awake(s, p)) { n++; if (m.who < 0) m.who = p.seat; }
    }
    // Er noen alt lenger opp, er denne nådd, også når ingen ble stående her: de andre skal ha stigen
    const over = o.st !== 3 && list.find((q, j) => j > i && q.m.on >= YAWN); if (over) { n = 1; if (m.who < 0) m.who = over.m.who; }
    if (!n || o.st === 3) return;
    if (m.at < 0) {
      m.at = s.clock; o.st = 1;
      if (i > list.findIndex(q => q.id === s.bed)) { s.bed = o.id; if (i) tell(s, 'hvile', o); }
    }
    if (++m.on >= YAWN) o.st = 3;
  },
  clear(s, o, seat) { if (o.m.who === seat && o.st !== 3) o.m.who = -1; },
  // En sky de alt er forbi, er nådd. Det sier s.bed fra før, så i raden er den 0 som i starten, og koster ingen plass i pakka (bigCloud tegner den som nådd)
  row(o, s) { const past = o.st === 3 && o.id !== s.bed && rests(s).findIndex(q => q.id === s.bed) > rests(s).indexOf(o); return { as: o.q.as, ...(past ? { st: 0 } : {}) }; },
};

// Trinnene i en stige: 1,5 brede, annenhver side, høyst 1,5 ruter mellom. Den samme regningen som stairOf() i sky-art.js (sky.test.mjs passer på).
export function trinn(o) {
  const n = Math.max(1, Math.floor(o.h / 60)), out = [];
  for (let i = 1; i <= n; i++) out.push({ x: (i % 2 === 1) !== !!o.side ? o.x : o.x + o.w - 60, y: Math.round(o.y + i * o.h / (n + 1)), w: 60, h: 10 });   // ovenfra og ned
  return out;
}
export const STIGE = {
  base: { to: '' },
  start: () => ({ t: 0, who: -1, k: 0 }),
  // Det øverste trinnet er alltid på den siden hvileplassen er: side 1 når den er til høyre for stigen, 0 når den er til venstre
  build(s, o) { const r = s.objects.find(q => q.id === o.q.to); o.side = r && r.x + r.w / 2 > o.x + o.w / 2 ? 1 : 0; o.steps = trinn(o); },
  decks: o => (o.st === 3 ? o.steps : o.st === 1 ? o.steps.slice(0, Math.floor(o.m.t / EACH)) : []),
  step(s, o) {
    const m = o.m;
    if (o.st === 0) { const r = s.objects.find(q => q.id === o.q.to); if (r && r.st === 3) { o.st = 1; m.t = 0; m.who = r.m.who; m.k = s.tick; tell(s, 'stige', o); } }
    else if (o.st === 1 && ++m.t >= o.steps.length * EACH) { o.st = 3; m.k = 0; }      // k trengs bare mens den ruller, og hvert tall koster plass i pakka
  },
  row: o => ({ who: o.m.who, k: o.m.k, side: o.side }),
};

// Den våkne som er blitt igjen på en tidligere hvileplass ti sekunder etter at en venn nådde den neste, løftes opp dit.
// Den som er på vei opp stigen, får gå i fred. Med s.hent = false er skya borte (prøvene bruker det).
export function hent(s, ps) {
  if (!s.hent) return;
  const list = rests(s), top = list.findIndex(o => o.id === s.bed), o = list[top]; if (top < 1 || !o.q.hent) return;
  for (const p of up(s, ps)) {
    // Falt noen ned igjen fra en sky, er de bak igjen, også når det ikke ligger en hvileplass der de landet
    const was = list[p.rest], r = root(p); if (r && r.type !== 'stige' && was && was.q.as === 'sky' && was !== r && p.y + p.h > was.y + 120 && p.rest > 0) { p.rest--; p.low = s.clock; }
    if (p.rest >= top || p.ride || p.carry || p.toss) continue;
    const next = list[p.rest + 1]; if (!next || next.m.at < 0) continue;
    if (s.clock - Math.max(next.m.at, p.low) < o.q.hent) continue;
    if (s.clock % 10 !== p.seat % 10) continue;                                        // én sky om gangen, så ti ikke hentes i samme bilde over nettet
    if (root(p) && !root(p).kind && root(p).type !== 'hvile' && p.still < 90 && !p.nap) continue;
    p.low = s.clock; tell(s, 'hent', p, { who: p.id }); send(s, p, place(o, p), LIFT);
  }
}
// Et sted på hvileplassen for p, spredt etter plassen
export function place(o, p) {
  const n = Math.max(1, Math.floor((o.w - 40) / 44)), k = Math.max(0, p.seat) % n, mid = o.x + o.w / 2;
  return { x: Math.round(mid - p.w / 2 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 44), y: o.y - p.h };
}
