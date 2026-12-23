// Brett 20, «Utsjekking»: når du dør, går de siste fire sekundene dine i reprise. Reprisen er både et trinn og en som holder knappen.
//
//   0-28     Reprisen      fire snille møbler. Ingenting å løse, og rommet fylles av små, pinlige filmer
//   32-47    Vikaren       knappen er for langt fra porten for den som står på den (to knapper når dere er fire eller flere). Stå stille under krona, så står du der for godt
//   51-68    Stigen        dø på benken, og du er et trinn. Dø oppå en venns reprise, og du er det neste
//   72-88    Hvem døde på den rosa?   den rosa slipper strikkepinnene løs, og reprisen trykker på den hver runde
//   92-110   Resepsjonen   de fremste klokkene er for de døde, de på disken for de levende. Alle nede samtidig åpner hoveddøra
//   114-165  Klemmen       armene kommer. Den som blir tatt, får en klem og våkner. Ute i snøen får alle en til, og da slipper hotellet
import { T, area, ground, brick, thin, bath, belt, pad, button, gate, spikes, key, door, bed, lysekrone, strykejern, presse, vifte, ting, echoes, bjelle, wait, chase, hoveddor, klem, RED, PINK } from './kit.js';
import { setOff } from '../hotel/verktoy.js';
import { bells } from '../hotel/utsjekk.js';
import { awake } from '../folk.js';

// FREE: hit rekker armene i jakta. Stopper de første rett utenfor døra, er det plass til alle andre bak dem her
const F = 13, H = 15, OUT = 150, FREE = 146, UP = 6.3;     // UP: så høyt over gulvet henger kronene. Høyere, og de er ikke med på bildet på en telefon
const FRONT = [93, 94.5, 96, 97.5, 99], BACK = [102, 103.5, 105, 106.5, 108];
const get = (s, id) => s.objects.find(o => o.id === id);
// Den som løper rett fram, er midt under når det faller: sonen begynner drøyt fire ruter før. Varselet er 0,7 s, så man rekker å stoppe.
// Når det først har falt, er det fri bane i godt to sekunder: den som blir tatt, åpner veien for resten
const early = (x, from = 4.4) => ({ near: area(x - from, F - 4, from + 1, 4), warn: 42, hold: 40, back: 100 });
// Krona over en knapp teller bare for den som faktisk står på knappen, så ingen dør ved siden av den til ingen nytte
const over = x => ({ near: area(x - 0.95, F - 5, 1.9, 5) });

export default {
  id: 'utsjekking', name: 'Utsjekking', world: 4,
  hint: 'De siste sekundene dine går i reprise.',
  demos: [
    { from: 0, to: 9, keys: [[0, 3, F, 'walk'], [36, 6.6, F, 'stand'], [130, 6.6, F, 'walk'], [200, 14, F, 'jump'], [235, 17.6, F, 'walk'], [290, 22.8, F, 'stand'], [350, 22.8, F, 'walk'], [420, 30, F, 'stand']] },
    { from: 10, to: 19, keys: [[0, 33, F, 'walk'], [60, 38, F, 'stand'], [230, 38, F, 'stand'], [250, 38, F, 'sleep'], [251, 30, F - 1, 'sleep'], [300, 30, F - 1, 'jump'], [325, 33, F, 'walk'], [430, 45, F, 'stand']] },
    { from: 20, to: 29, keys: [[0, 53, F, 'jump'], [30, 56.6, F - 0.5, 'stand'], [180, 56.6, F - 0.5, 'sleep'], [205, 49, F - 1, 'sleep'], [240, 53, F, 'jump'], [270, 55.6, F - 0.5, 'jump'], [300, 57, F - 1.5, 'jump'], [340, 59.5, F - 4, 'jump'], [375, 63, F, 'stand'], [400, 63, F, 'stand']] },
    { from: 30, to: 39, keys: [[0, 73.4, F, 'jump'], [32, 76.4, F, 'walk'], [45, 77.2, F, 'jump'], [80, 81, F, 'jump'], [110, 83.5, F, 'jump'], [145, 87, F, 'walk'], [210, 90, F, 'stand']] },
    { from: 40, to: 49, keys: [[0, 92, F, 'walk'], [30, 94.5, F, 'stand'], [170, 94.5, F, 'sleep'], [200, 90, F - 1, 'sleep'], [230, 92, F, 'walk'], [320, 99.6, F, 'jump'], [350, 102, F - 1, 'stand'], [420, 102, F - 1, 'stand']] },
    { from: 50, to: 999, keys: [[0, 115, F, 'walk'], [80, 120, F, 'jump'], [115, 124, F, 'walk'], [170, 128, F, 'jump'], [205, 132, F, 'walk'], [270, 136.2, F, 'jump'], [305, 140, F, 'walk'], [400, 151.5, F, 'stand']] },
  ],
  width: 167 * T, height: H * T, tall: 480,           // tall: så mange piksler av brettet får plass i høyden på en telefon

  // Nyeste seng, og det som er gjort i rommet etter den
  progress(s) {
    const i = Number(s.bed.slice(1)) || 0, on = k => s.objects.some(e => e.type === 'echo' && e.st === 2 && k(e)), d = get(s, 'dor').m;
    if (d.open && i < 5) return 49;
    return i * 10 + (i === 1 ? (get(s, 'port')?.latched ? 6 : get(s, 'k1')?.on ? 3 : 0)
      : i === 2 ? 3 * s.objects.filter(e => e.type === 'echo' && e.st === 2 && e.x > 54 * T && e.x < 59 * T).length + (get(s, 'krakk').off ? 0 : 1)
      : i === 4 ? Math.min(8, d.best)
      : i === 5 ? (s.key && s.key.holder !== null ? 1 : 0) + (get(s, 'klem').m.runs ? 2 : 0) + (s.door.open ? 5 : 0) + s.players.filter(p => p.done).length : on(() => true) ? 1 : 0);
  },

  // Å stå stille til man dør, er å gjøre jobben sin. Da skal man ikke være halvveis i søvn når man våkner
  onDeath(s, p) { p.nap = 0; },
  early(s, ps) {
    // Krona over benken rekker akkurat ned til den øverste som er våken. En som sover på hodet til en annen, redder ingen
    const l = get(s, 'l3'); if (l && l.m.a === 1) { let y = (F - 0.5) * T; for (const p of ps) if (awake(s, p) && p.x < l.x + l.w && p.x + p.w > l.x && p.y > l.def.y + l.h - 20) y = Math.min(y, p.y + 14); l.f = { ...l.f, drop: Math.round(y - l.def.y - l.h) }; }
  },
  late(s, ps) {
    const up = ps.filter(p => awake(s, p)), i = Number(s.bed.slice(1)) || 0, m = get(s, 'krakk').m, port = get(s, 'port');
    // Porten blir stående når alle er forbi, eller når de første er langt videre
    if (port && !port.latched && port.on && (i > 2 || (up.length && up.every(p => p.x > 44 * T)))) port.latched = true;
    // Krakken kommer på benken når det bare er én, eller når det går tregt å bli høye nok
    if (i === 2) { if (up.some(p => p.sup && p.x > 54 * T && p.x < 59 * T && p.y + p.h < F * T)) m.t = m.t || 1; if (m.t) m.t++; if ((!s.solo && s.players.filter(p => awake(s, p)).length < 2) || m.t > 1200) setOff(s, get(s, 'krakk'), false); }
    // Ble nøkkelen igjen på senga mens alle våkne er ute, kommer den svevende etter. Ellers måtte noen løpe mot armene for å hente den
    const k = s.key; if (k && k.holder === null && i === 5 && k.x < (OUT + 2) * T) { if (k.ute || (up.length && up.every(p => p.x > FREE * T || p.carry === 'klem'))) { k.ute = true; k.x = Math.min((OUT + 2) * T, k.x + 10); k.y = (F - 1) * T; } }
    // En klokke som er heist opp, har ingen bruk for krona si
    for (const b of s.objects) if (b.type === 'bjelle' && b.st === 3 && b.q.row === 'front') { const l = get(s, 'v' + b.q.i); if (l && !l.off && l.m.a === 0) l.off = true; }
  },

  build(n) {
    const front = bells(n, 'front'), back = bells(n, 'back');
    return {
      solids: [
        ground(0, F, 74, H), brick(43, 0, 1, F - 4), brick(59, F - 4, 1, 4.35),
        bath(74, F + 1.3, 12, H), thin(75.3, F, 2.2), thin(78.4, F, 3.2), thin(82.5, F, 2.3),
        ground(86, F, 45, H), brick(101, F - 1, 8, 1), brick(109, 0, 1, F - 5), ground(131, F + 1, 5, H), ground(136, F, OUT - 136, H), ground(OUT, F, 167 - OUT, H),
      ],
      objects: [
        bed('b0', 2, F), bed('b1', 28, F), bed('b2', 47, F), bed('b3', 68, F), bed('b4', 88, F), bed('b5', 110, F),
        // 1 Reprisen
        ting('s1', 'skammel', 9.2, F - 0.6, 0.9, 0.6, { solid: 'wall' }), strykejern('h1', 10, F - 6.6, 5.4, early(11)),
        pad('t1', 15.2, F), vifte('h2', 14.2, F - 5.6, 3.6), presse('h3', 19, F - 6.6, 2, 1.4, 5.2, { period: 150, warn: 50, hold: 20 }),
        lysekrone('h4', 24, F - 6.6, 5.2, early(25.2, 4)),
        // 2 Vikaren
        button('k1', RED, 38, F), wait('l2', 36.8, F - UP, UP - 1.4, over(38)), button('k2', RED, 35, F, { off: n < 4 }), wait('l2b', 33.8, F - UP, UP - 1.4, { ...over(35), off: n < 4 }),
        gate('port', RED, 43, F - 4, 1, 4, { needs: (_, s) => (!get(s, 'k2').off && s.players.filter(p => awake(s, p)).length > 3 ? 2 : 1), ease: [1200, 1500, 600] }),
        // 3 Stigen
        ting('benk', 'benk', 55.5, F - 0.5, 2, 0.5, { solid: 'deck' }), ting('krakk', 'skammel', 55.7, F - 1.5, 1.6, 1, { solid: 'deck', off: true }),
        wait('l3', 55.3, F - UP, UP - 1.9, { near: area(55, F - 9, 3, 8.5) }),   // hele benken, også den ytterste kanten
        // 4 Hvem døde på den rosa?
        button('rosa', PINK, 80, F), lysekrone('h5', 78.8, F - UP, UP - 1.4, { near: true, warn: 45 }),
        spikes('nal', 82.6, F, 2.1, { skin: 'strikkepinner', onBy: PINK, delay: 20, hold: 60, cool: 120, once: true }),
        // 5 Resepsjonen
        ...FRONT.map((x, i) => bjelle('f' + i, i, 'front', x, F, { off: i >= front })),
        ...BACK.map((x, i) => bjelle('g' + i, i + 5, 'back', x, F - 1, { off: i >= back })),
        ...FRONT.map((x, i) => wait('v' + i, x - 0.7, F - UP, UP - 1.1, { w: 56, h: 44, off: i >= front })),
        hoveddor('dor', 109.1, F, 5),
        // 6 Klemmen
        ...[121, 129, 137.4].map((x, i) => ting('sofa' + i, 'sofa', x, F - 1, 2.2, 1, { solid: 'wall' })), belt('rug', 131, F, 5, -60),
        chase('armer', F, 3, 5, { from: 102, to: FREE - 3, speed: [[14, 150], [Infinity, 178]], alone: 160, pair: 150, bed: 'b5', warn: 70, close: 6.5 * T, zone: area(114.8, 0, FREE - 116, F), drop: [OUT + 2, F], skin: 'gardin', cause: 'h_klem', hug: 60 }),
        ting('fonn', 'fonn', 160, F - 2.6, 1.6, 2.6, { solid: 'wall' }), klem('klem', OUT, F, 7, 5, { jakt: 'armer', snow: 'fonn', from: FREE * T }),
        ...echoes(),
      ],
      key: key(112, F - 1), door: door(163, F), checkpoints: [],
      decor: [
        { kind: 'disk', ...area(101, F - 1, 8, 1), over: true }, { kind: 'portretter', ...area(99.4, F - 7.4, 9.6, 4.6) },
        { kind: 'vinduer', ...area(116, F - 6.4, 33, 3) }, { kind: 'ute', ...area(OUT, 0, 1, 1) },
      ],
    };
  },
};
