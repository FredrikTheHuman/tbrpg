// Verden 5: hvordan folk blir flyttet på. Poff og fnis, en liten sky som løfter, inn i en ramme, og kastet ut igjen.
//
// p.away > 0: ikke på brettet akkurat nå. p.then sier hva som skjer etterpå:
//   { x, y }   settes ned der
//   'door'     er gjennom døra
//   'vent'     er inne i noe (en ramme på brett 24), til den tingen selv kaller shoot() eller drop()
// p.how: hvorfor den er borte, til tegneren (pose): 'poff', 'sky' eller 'ramme'.
// Ingen fil i js/sky/ må hente js/sky.js: da venter filene på hverandre. Bruk s.mod, eller funksjonene her.
import { tools, xo } from '../hotel/verktoy.js';
import { present, awake, tell } from '../folk.js';

export const POFF = 30, LIFT = 36;
const R = Math.round;

const clean = { vx: 0, vy: 0, rx: 0, ry: 0, drift: 0, sup: null, buf: 0, coyote: 0, air: 0, ground: false, toss: false, still: 0, float: 0, floorT: -999 };

// Sett p ned et sted, nå. j teller opp, så gjestene ikke ser den gli dit.
export function drop(s, p, at) {
  Object.assign(p, clean, { x: R(at.x), y: R(at.y), away: 0, then: '', how: '', ride: '', carry: '' });
  p.j = (p.j + 1) % 1000;
  p.soft = tools.blockedAt(s, p, p);                 // helt fullt: den ligger oppi de andre til den går videre
}

// Ta p ut av brettet i ticks tikk. Kameraet følger stedet den kommer til.
export function send(s, p, then, ticks, how = 'sky', at = then) {
  if (p.hasKey) tools.dropKey(s, p);
  if (then === 'door') at = { x: s.door.x + s.door.w / 2 - p.w / 2, y: s.door.y + s.door.h - p.h };
  Object.assign(p, clean, { away: ticks, then, how, ride: '', carry: '', ...(at && at.x !== undefined ? { x: R(at.x), y: R(at.y) } : {}) });
  p.j = (p.j + 1) % 1000;
}

// Kalles hvert tikk for den som er borte. frozen: alle sover, så ingen settes ned.
export function back(s, p, frozen) {
  if (p.away > 1) { p.away--; return; }
  if (p.then === 'door') { p.away = 0; p.then = p.how = ''; p.done = true; p.vx = p.vy = 0; p.ground = true; tell(s, 'door', p); return; }
  if (frozen || p.then === 'vent') return;
  const how = p.how; drop(s, p, room(s, p, p.then && p.then.x !== undefined ? p.then : { x: p.x, y: p.y }));
  if (how === 'poff') tell(s, 'fnis', p, { who: p.id });
}

// Et ledig sted ved at: litt til siden, ellers oppå de andre. Bare der det er noe å stå på.
export function room(s, p, at) {
  const floor = floorUnder(s, p, at), x0 = floor ? floor.x : at.x - 160, x1 = floor ? floor.x + floor.w : at.x + 200;
  for (let up = 0; up < 5; up++) for (let k = 0; k < 13; k++) {
    const x = at.x + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 40;
    if (x < Math.max(0, x0) || x + p.w > Math.min(s.width, x1)) continue;
    const q = { x, y: at.y - up * 40, w: p.w, h: p.h };
    if (!tools.blockedAt(s, q, p)) return q;
  }
  return at;
}
function floorUnder(s, p, at) {
  const feet = at.y + p.h, box = { x: at.x, w: p.w };
  return [...s.walls, ...s.thin, ...(s.decks || [])].filter(o => !o.off && o.held === undefined && Math.abs(o.y - feet) <= 4 && xo(o, box) > 0).sort((a, b) => b.w - a.w)[0];
}

// ---------- et fall ----------

// Der p står trygt, huskes til neste fall: på fast grunn eller en hvileplass, aldri på noe som kan bli borte. sx, sy er et sted den sto for et
// lite øyeblikk siden (SAFE tikk eller mer), så ingen settes ned rett i det den nettopp gikk inn i. nx, ny er det neste.
const EDGE = 12, SAFE = 20;
export function remember(p) {
  const o = p.sup;
  if (!o || !(o.kind || o.type === 'hvile') || o.pass !== undefined || o.only !== undefined || o.lies || o.w < 60) return;
  if (p.nt > 0) { p.nt--; return; }
  p.sx = p.nx; p.sy = p.ny; p.nt = SAFE;
  p.nx = Math.max(o.x + EDGE, Math.min(o.x + o.w - p.w - EDGE, p.x)); p.ny = o.y - p.h;
}

// Ingen dør her oppe: poff, et halvt sekund i en liten sky som fniser, og så tilbake der man sist sto trygt.
// Brettet kan bestemme stedet selv: onFall(s, p, at) svarer med { x, y } i piksler (øverste venstre hjørne), eller ingenting.
export function poff(s, p, level) {
  const at = { x: p.x, y: p.y };
  s.events.push({ type: 'poff', x: R(p.x + p.w / 2), y: R(Math.min(p.y + p.h, s.height)), who: p.id });
  if (p.nap < 360) p.nap = 0;                          // den som nettopp falt, er ikke sovnet
  const to = (level.onFall && level.onFall(s, p, at)) || { x: p.sx, y: p.sy };
  send(s, p, { x: to.x, y: to.y }, POFF, 'poff');
}

// ---------- kastet ----------

// Kast p. Aldri sett p.vx: uten en tast nede bremser motoren den bort i lufta. Farten varer til man lander, og kan styres ett hakk.
export function toss(s, p, vx, vy) { Object.assign(p, { drift: vx, vx: 0, vy, ry: 0, toss: true, run: 60, sup: null, ground: false, coyote: 0, buf: 0, air: 9 }); }

// Rett opp, og styr som vanlig (hikk). De som står på hodet, blir med.
export function lift(p, vy) { p.vy = -vy; p.ry = 0; p.sup = null; p.ground = false; p.coyote = p.buf = 0; p.air = 9; }

// Ut av noe i farten: legg p der den kan være (aldri inni en vegg), og kast den.
export function shoot(s, p, spots, vx, vy) {
  const free = spots.find(q => !s.walls.some(w => xo({ x: q.x, w: p.w }, w) > 0 && q.y < w.y + w.h && q.y + p.h > w.y && !(w.pass !== undefined && w.pass >> p.seat & 1))) || spots[spots.length - 1];
  drop(s, p, free); p.soft = true; toss(s, p, vx, vy);
}
export const here = s => s.players.filter(present);
export const up = (s, ps = here(s)) => ps.filter(p => awake(s, p));
