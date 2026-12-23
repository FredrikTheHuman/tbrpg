// Brettene. Rutenett på 40 px, x og y i ruter (y vokser nedover).
// build(n) skalerer for n aktive spillere (1..10), men lar alt ligge på samme sted,
// slik at sim.js kan bytte ut tallene midt i et brett når noen går eller kommer.
//
// solids.kind: 'ground' (jord), 'brick' (vegg), 'thin' (landes på ovenfra, hoppes gjennom nedenfra),
//   'choco' (sjokolade, ikke fast: man synker og starter på nytt)
// checkpoints: {x,y,x0,x1,y0,y1} start og gjenstart. Man starter igjen i det området man sist sto trygt i.
//   Områdene deles der det er en hindring, så et fall aldri flytter noen forbi den.
// zones: navn -> (x, føtter) => boolsk. Porter og klosser kan spørre hvor mange som er i et område,
//   needs(antall), og krever aldri flere enn de som faktisk kan hjelpe. 0 betyr at den gir seg selv.
// objects.def.mode: 'bridge' er bare der mens knappen holdes, 'trap' er bare borte mens knappen holdes.
//
// En fast regel for alle knapperader som skal holdes fra to sider: kravet er høyst halve gruppa.
// Da står det alltid nok folk på minst én av sidene, og ingen kan bli sittende fast.
import { WORLD2 } from './world2.js';
import { WORLD3 } from './world3.js';
import { WORLD4 } from './world4.js';
import { WORLD5 } from './world5.js';

const T = 40;
const by = (n, ...v) => v[Math.min(n, v.length) - 1];   // by(n, for1, for2, for3, ...)
const box = (kind, x, y, w, h) => ({ x: x * T, y: y * T, w: w * T, h: h * T, kind });
const ground = (x, y, w, H) => box('ground', x, y, w, H - y);
const brick = (x, y, w, h) => box('brick', x, y, w, h);
const thin = (x, y, w) => box('thin', x, y, w, 0.4);
// Knappen er sentrert på x. Naboer ligger minst to ruter fra hverandre, så én figur aldri rekker over to.
const button = (id, color, x, y, more) => ({ id, type: 'button', color, x: x * T - 20, y: y * T - 8, w: 40, h: 8, ...more });
const row = (id, color, xs, y, k) => xs.slice(0, k).map((x, i) => button(id + i, color, x, y));
const gate = (id, color, x, y, w, h, more) => ({ id, type: 'gate', color, x: x * T, y: y * T, w: w * T, h: h * T, ...more });
const bridge = (id, color, x, y, w, more) => gate(id, color, x, y, w, 0.5, { mode: 'bridge', ...more });
const block = (id, x, y, w, minX, maxX, needs) => ({ id, type: 'block', color: '#FFC531', x: x * T, y: (y - 2) * T, w: w * T, h: 80, minX: minX * T, maxX: maxX * T, needs });
const cp = (x, y, x0, x1, y0 = -99, y1 = y + 1) => ({ x: x * T, y: (y - 1) * T, x0: x0 * T, x1: x1 * T, y0: y0 * T, y1: y1 * T });
const key = (x, y) => ({ x: x * T - 14, y: y * T - 34 });
const door = (x, y) => ({ x: x * T, y: (y - 2) * T, w: 60, h: 80 });
const RED = '#E5322D', TEAL = '#1F9E9A', PINK = '#FF8FA3', YEL = '#FFC531', BLUE = '#2F7FE0', GREEN = '#27A35A';

// hint vises når brettet starter, og igjen når gruppa har stått fast en stund. Er noen kommet forbi stuckFrom (px),
// vises stuckHint i stedet. soloHint gjelder den som øver alene. tips (verden 3): [{ at: (x, føtter) i ruter, text }], vises
// første gang man kommer dit. many: med fire eller flere (eller from), solo: når man øver alene ('' = ikke noe tips).
export const LEVELS = [
  {
    // Lær å gå, hoppe, stå på hverandre og lese en teller. Ingen kan gjøre noe galt som varer.
    id: 'oppvarming', name: 'Første bit',
    hint: 'Stå på hodet til en venn for å nå nøkkelen. Ta den med til døra, og gå inn alle sammen!',
    soloHint: 'Trykk «Bytt» for å styre den andre. Stå på hodet til Makker for å nå nøkkelen!',
    width: 74 * T, height: 14 * T,
    build(n) {
      // Nøkkelen svever så høyt over hylla at den som hopper alene fra bakken, ikke rekker den.
      const H = 14, ky = by(n, 9, 8), up = by(n, 0, 0.5);
      return {
        solids: [
          ground(0, 11, 21, H), ground(23, 11, 51, H),            // god tid til å se hullet etter trappa
          brick(12, 10, 2, 1), brick(14, 9, 2, 2),
          thin(28, ky, 5),
          brick(63.5, 0, 1, 8),
        ],
        // én knapp til hver, og porten blir stående når alle har vært med
        objects: [
          ...Array.from({ length: n }, (_, i) => button('k' + i, TEAL, 61 - 2 * i, 11)),
          gate('g', TEAL, 63.5, 8, 1, 3, { need: n, latch: true }),
        ],
        key: key(30.5, ky - up), door: door(69, 11),
        checkpoints: [cp(5, 11, 0, 21), cp(26, 11, 23, 64), cp(67, 11, 64, 74)],
      };
    },
  },
  {
    // Tårn: først ett over muren, så flere tårn samtidig, til slutt ett på en flåte i fart.
    id: 'tarnet', name: 'Snacktårnet',
    hint: 'Bygg tårn! Først over muren, så opp på hyllene. Alle hyllene må holdes samtidig.',
    stuckHint: 'Nøkkelen henger over sjokoladen. Bygg tårnet på flåten, og hopp når dere kjører under den!', stuckFrom: 54.5 * T,
    width: 101 * T, height: 14 * T,
    build(n) {
      const H = 14, a = by(n, 2, 3, 4), ga = Math.min(2, a - 1);
      const shelves = by(n, [2], [3], [4], [3, 3], [4, 3], [4, 4], [4, 3, 3], [4, 4, 3], [4, 4, 4], [4, 4, 3, 3]);
      const under = by(n, 0, 1, 2), w = Math.max(5, (n * 38 + 24) / T);
      return {
        solids: [
          ground(0, 11, 67, H), ground(89, 11, 12, H), box('choco', 67, 12.2, 22, 1.8),
          brick(13, 11 - a, 2, a - ga),
          ...shelves.map((h, i) => thin(24.5 + 7 * i, 11 - h, 3)),
          brick(54, 0, 1, 8),
        ],
        objects: [
          gate('ga', TEAL, 13, 11 - ga, 2, ga), button('ba', TEAL, 18, 11, { latch: true }),
          ...shelves.map((h, i) => button('h' + i, RED, 26 + 7 * i, 11 - h)),
          gate('gb', RED, 54, 8, 1, 3, { need: shelves.length, latch: true }),
          { id: 'rb', type: 'mover', color: YEL, x: 67 * T, y: 11 * T, w: w * T, h: 16, tx: (89 - w) * T, ty: 11 * T, speed: 85, pause: 150 },
        ],
        // akkurat så høyt at den øverste når den når det står `under` stykker under
        key: { x: 78 * T - 14, y: 298 - 40 * under }, door: door(96, 11),
        checkpoints: [cp(5, 11, 0, 14), cp(20, 11, 14, 54.5), cp(60, 11, 54.5, 67), cp(92, 11, 89, 101)],
      };
    },
  },
  {
    // Broer som bare finnes mens noen holder dem, en knapp ingen burde trykke på, og to etasjer som må hjelpe hverandre.
    id: 'porten', name: 'Hold broa!',
    hint: 'Broa er der bare mens noen holder knappene. Og styr unna den rosa!',
    width: 94 * T, height: 14 * T,
    build(n) {
      const H = 14, m = by(n, 1, 1, 1, 2, 2, 3, 3, 4, 4, 4), k = by(n, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3);
      return {
        solids: [
          ground(0, 11, 14, H), box('choco', 14, 12.2, 8, 1.8),
          ground(22, 11, 14, H), box('choco', 36, 12.2, 3, 1.8),
          ground(39, 11, 18, H), box('choco', 57, 12.2, 3, 1.8), ground(60, 11, 9, H), box('choco', 69, 12.2, 6, 1.8), ground(75, 11, 19, H),
          thin(45.5, 9, 4.1), brick(49.5, 7, 6, 1),        // trapp opp til andre etasje
          brick(61.5, 7, 7.5, 1), brick(75, 7, 6, 1),
        ],
        objects: [
          bridge('b1', BLUE, 14, 11, 8, { freed: GREEN, need: m }), ...row('n', BLUE, [12, 10, 8, 6], 11, m), ...row('f', BLUE, [24, 26, 28, 30], 11, m),
          gate('lem', PINK, 36, 11, 3, 0.5, { mode: 'trap' }), button('rosa', PINK, 42, 11),
          // oppe: broene holdes av dem nede. nede: porten holdes av dem oppe.
          bridge('b2', RED, 55.5, 7, 6, { freed: GREEN, needs: c => c('ute') < 2 ? 0 : Math.min(k, c('ute') - 1) }), ...row('l', RED, [51, 53, 55], 11, k),
          gate('g2', TEAL, 61.5, 8, 1, 3, { freed: GREEN, needs: c => c('oppe') ? Math.min(k, c('oppe')) : c('ute') ? k : 0 }), ...row('o', TEAL, [63, 65, 67], 7, k),
          bridge('b3', YEL, 69, 7, 6, { freed: GREEN, needs: c => Math.min(k, c('nede') || k) }), ...row('u', YEL, [64, 66, 68], 11, k),
          bridge('b4', GREEN, 69, 11, 6), button('fri', GREEN, 84, 11, { latch: true }),   // den som kommer fram, slipper inn resten
        ],
        key: key(78, 7), door: door(89, 11),
        zones: {
          ute: (x, y) => x > 22 * T && x < 62 * T && (x < 58.5 * T || y > 8 * T),   // fram til porten og den første broa
          oppe: (x, y) => x >= 58.5 * T && x < 72 * T && y <= 8 * T,
          nede: (x, y) => x >= 62 * T && x < 72 * T && y > 8 * T,
        },
        checkpoints: [cp(3, 11, 0, 14), cp(33, 11, 22, 36), cp(45, 11, 39, 62), cp(65, 11, 62, 69, 8.5), cp(65, 7, 61.5, 69, -99, 7.5), cp(80, 11, 75, 94)],
      };
    },
  },
  {
    // Én tung kake som trapp, en enda større som bro, og en som må brukes til to ting i riktig rekkefølge.
    id: 'kaka', name: 'Den tunge kaka',
    hint: 'Kaka er tung. Dytt samtidig, og tenk over hva dere bruker den til!',
    soloHint: 'Når du øver alene, er kaka lett nok for én.',
    width: 106 * T, height: 14 * T,
    build(n) {
      const H = 14, hold = by(n, 1, 1, 1, 1, 2, 2, 2, 3, 3, 3), sy = by(n, 9, 9, 8);
      const crew = k => k < 4 ? k : k < 7 ? k - 1 : k - 2;                           // nesten alle: noen få har lov til å drømme seg bort
      const holders = k => Math.min(hold, Math.max(0, k - 1));
      const her = (c, z) => c(z) || n;                                             // er ingen kommet dit ennå, vises kravet for hele gruppa
      return {
        solids: [
          ground(0, 11, 60, H), box('ground', 60, 13, 6, 1), ground(66, 11, 40, H), box('choco', 60, 12, 6, 1),
          brick(26, 7, 2, 4),
          thin(30, sy, 6.5), brick(53, 0, 1, 8),
          brick(90, 7, 5, 2), brick(94, 9, 1, 2), brick(95, 9, 3, 2),   // muren med rommet inni, og trapp ned på andre siden
        ],
        objects: [
          block('k1', 13, 11, 3, 13, 23, c => crew(her(c, 'start'))),
          // Noen holder porten, resten dytter. Når kaka ligger i hullet, trykker den på knappen selv.
          ...row('s', RED, [31, 33.2, 35.4], sy, hold), button('bunn', RED, 63, 13, { latch: true }),
          gate('g2', RED, 53, 8, 1, 3, { needs: c => holders(her(c, 'midt')) }),
          block('k2', 41, 11, 6, 41, 60, c => Math.min(Math.max(1, n - hold - (n > 6 ? 1 : 0)), her(c, 'midt') - holders(her(c, 'midt')))),
          // Den stopper én rute fra muren og går lett helt framme: glemte noen nøkkelen, hopper én ned bak og dytter den tilbake.
          block('k3', 80, 11, 3, 74, 86, (c, s) => s.objects.find(o => o.id === 'k3').x > 82 * T ? 1 : crew(her(c, 'slutt'))),
          { ...button('vekt', TEAL, 75.5, 11, { heavy: true }), x: 74.2 * T, w: 2.6 * T },
          gate('g3', TEAL, 90, 9, 1, 2, { needs: c => c('ledige') ? 1 : 0 }),        // står alle inne i muren, er det ingen igjen til å åpne
        ],
        key: key(92.7, 11), door: door(101, 11),
        zones: {
          start: x => x < 26.5 * T,
          midt: x => x >= 26.5 * T && x < 63 * T,
          slutt: x => x >= 63 * T && x < 90 * T,
          ledige: (x, y) => x < 90 * T || y <= 9 * T || x > 95 * T,
        },
        checkpoints: [cp(5, 11, 0, 26.5), cp(36, 11, 26.5, 63), cp(70, 11, 66, 90), cp(98.8, 11, 95, 106)],
      };
    },
  },
  {
    // Finalen: heis for alle, en flåte noen må styre, en vekt som ikke liker at folk stopper opp, og broer styrt fra kjøkkenet.
    id: 'sjoen', name: 'Sjokoladesjøen',
    hint: 'Alle på heisen! Flåten styres fra land. Hopp rett opp når klossen kommer!',
    stuckHint: 'Nøkkelen ligger bortenfor døra, helt til høyre. De andre holder broene.', stuckFrom: 69 * T,
    width: 106 * T, height: 15 * T,
    build(n) {
      const H = 15, m = by(n, 1, 1, 1, 2, 2, 2, 3, 3, 3, 3), lw = Math.max(6, n + 0.8), rw = Math.max(3.6, ((n - m) * 42 + 30) / T);
      const each = [0, 1, 2].map(i => Math.max(1, Math.floor((n + 1 - i) / 3)));     // alle utenom én, delt på tre broer
      const pan = (id, scale, x) => ({ id, type: 'mover', color: YEL, x: x * T, y: 7 * T, w: 4.6 * T, h: 16, tx: x * T, ty: 7 * T, scale, limit: by(n, 1, 1, 1, 2, 2, 2, 3, 3, 4, 4) });
      return {
        solids: [
          ground(0, 12, 17, H), ground(17, 7, 10, H), ground(47, 7, 10, H), ground(69, 7, 10, H),
          box('choco', 27, 9, 20, 6), box('choco', 57, 9, 12, 6), box('choco', 79, 9, 27, 6),
          brick(37, 6, 0.8, 1),                         // hinderet flåten kjører under
          thin(17.6, 5, 6.2), thin(50.4, 5, 6.2),       // styrhusene, så de som venter ikke står på knappene
          thin(75, 5, 4), brick(79, 3, 21, 0.5), brick(100, -8, 1, 11.5),            // kjøkkenet over broene
          box('brick', 85, 7, 2, 1), box('brick', 93, 7, 2, 1), box('brick', 101, 7, 5, 1),
        ],
        objects: [
          { id: 'heis', type: 'lift', color: RED, x: (17 - lw) * T, y: 12 * T, w: lw * T, h: 16, top: 7 * T, zone: { x: -4000, y: 7 * T + 4, w: 4000 + 17 * T + 20, h: 4000 } },
          { id: 'flaate', type: 'mover', color: TEAL, by: TEAL, need: m, x: 27 * T, y: 7 * T, w: rw * T, h: 16, tx: (47 - rw) * T, ty: 7 * T, speed: 95 },
          ...row('n', TEAL, [23.1, 20.7, 18.3], 5, m), ...row('f', TEAL, [51.1, 53.5, 55.9], 5, m),
          pan('v1', 'v2', 58), pan('v2', 'v1', 63.4),
          ...[RED, BLUE, GREEN].flatMap((c, i) => [
            bridge('s' + i, c, [79, 87, 95][i], 7, 6, { need: each[i] }),
            ...row('r' + i, c, [[80, 82, 84], [87, 89, 91], [94, 96, 98]][i], 3, each[i]),
          ]),
        ],
        key: key(104, 7), door: door(72, 7),
        checkpoints: [cp(4, 12, 0, 17, 8), cp(18.5, 7, 17, 27), cp(56, 7, 47, 57), cp(70, 7, 69, 79)],
      };
    },
  },
];

// Verden 2, «Det onde kjøkkenet», er frivillig og ligger rett etter verden 1. Brett uten world hører til verden 1.
LEVELS.push(...WORLD2);
// Verden 3, «Nattmarkedet», er samarbeid igjen, men lurere. Reglene ligger i market.js.
LEVELS.push(...WORLD3);
// Verden 4, «Hotell Bare Hyggelig»: å dø er bare en overnatting til. Reglene ligger i hotel.js.
LEVELS.push(...WORLD4);
// Verden 5, «Over skyene»: ingen dør her oppe. Reglene ligger i sky.js.
LEVELS.push(...WORLD5);

// Er dette det siste brettet i sin verden? Da er det premieutdeling, ikke «neste brett».
export const lastInWorld = i => !LEVELS[i + 1] || (LEVELS[i + 1].world || 1) !== (LEVELS[i].world || 1);
