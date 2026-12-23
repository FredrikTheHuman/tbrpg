// Hvem er her, hvem er våken, og hvem gjelder en ting for? Felles for verden 4 og 5. Uten nettleser, klokke og tilfeldighet.
//
//   p.done   er gjennom døra
//   p.away   så mange tikk til er man ikke på brettet: død og ikke våknet, inne i en ramme, i armene på en hanske
//   p.nap    så mange tikk siden sist man rørte en tast
//   p.job    tikket noe sist trengte at man sto akkurat der. Da får man stå stille lenger før man sovner
//   p.soft   man kan gå forbi den bak: den sover, eller har nettopp våknet og står fortsatt oppi noen
//   p.home   senga den som nettopp døde, skal våkne i, når det ikke er den nyeste (bedOf på brettet)
//   p.seat   plassen, 0-9. Den har man så lenge man er med i spillet

// ---------- plasser og masker ----------

export const SEATS = 10, KEEP = 1800;   // så lenge holdes plassen av til en som gikk (30 s)

// Er kroppen på brettet akkurat nå? Brukes i alt som handler om kropper: kollisjon, stabler, knapper, soner, farer.
export const present = p => !p.done && !(p.away > 0);

// Hvem en ting gjelder for, er ett tall med én bit for hver plass. Klosser, baller og senger har ingen plass.
export const bit = p => (p && p.seat >= 0 ? 1 << p.seat : 0);
export const passes = (o, e) => o.pass !== undefined && e.seat >= 0 && (o.pass >> e.seat & 1) === 1;    // går rett gjennom
export const holds = (o, e) => o.only === undefined || (e.seat >= 0 && (o.only >> e.seat & 1) === 1);   // kan stå på den

// Den laveste ledige plassen. Den som kommer tilbake, får sin egen. Er alt opptatt, ryker den som har vært holdt av lengst.
// s.seats[k] = { id, gone }: gone er tikket den gikk, -1 mens den er her. want: plassen den hadde på forrige brett.
export function takeSeat(s, p, want) {
  const q = s.seats, free = k => !q[k] || (q[k].gone >= 0 && s.tick - q[k].gone >= KEEP);
  let k = q.findIndex(e => e && e.id === p.id);
  if (k < 0 && want >= 0 && want < SEATS && free(want)) k = want;
  for (let i = 0; i < SEATS && k < 0; i++) if (free(i)) k = i;
  if (k < 0) q.forEach((e, i) => { if (e.gone >= 0 && (k < 0 || e.gone < q[k].gone)) k = i; });
  if (k >= 0) { if (q[k] && q[k].id !== p.id) clearSeat(s, k); q[k] = { id: p.id, gone: -1 }; }
  p.seat = k;
}
export function leaveSeat(s, p) { const e = s.seats[p.seat]; if (e && e.id === p.id) e.gone = s.tick; }

// Den eneste måten en plass skifter person på: alt som huskes for plassen, nullstilles.
export function clearSeat(s, seat) {
  s.seats[seat] = null;
  if (s.mod && s.mod.clear) s.mod.clear(s, seat);
}

// ---------- tilfeldig, men likt hver gang ----------

// Et tall fra 0 til 1 av frøet og en nøkkel. Samme nøkkel gir alltid samme tall, så ingenting må huskes eller sendes.
export function hash(seed, key) {
  let h = 2166136261 ^ seed;
  for (const c of String(key)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h = Math.imul(h ^ h >>> 15, 2246822507); h = Math.imul(h ^ h >>> 13, 3266489909);
  return ((h ^ h >>> 16) >>> 0) / 4294967296;
}
// Stokk en liste etter frøet.
export const deal = (s, key, list) => list.map((v, i) => [s.rnd(key + ':' + i), v]).sort((a, b) => a[0] - b[0]).map(e => e[1]);

// ---------- våken eller ikke ----------

export const NAP = 360, NAP_JOB = 1200, QUIET = 720;
const busy = (s, p) => p.nap < (p.long || NAP_JOB) && s.tick - p.job <= 2;
export const awake = (s, p) => !p.done && (s.solo || p.nap < NAP || busy(s, p));
export const quiet = (s, p) => !s.solo && p.nap >= QUIET && !busy(s, p);   // så stille at brettet kan avsluttes uten den
// long: så lenge akkurat denne jobben holder en våken (verden 5: rompa i et hull under lokket). Er det to jobber i samme tikk, gjelder den lengste
export const job = (s, p, long = NAP_JOB) => { p.long = s.tick - p.job > 0 ? long : Math.max(p.long || 0, long); p.job = s.tick; };

const xo = (a, b) => Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
const yo = (a, b) => Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
export const hit = (a, b) => xo(a, b) > 0 && yo(a, b) > 0;
const gap = (a, b) => Math.hypot(a.x + a.w / 2 - b.x - b.w / 2, a.y + a.h / 2 - b.y - b.h / 2);
export const mid = o => ({ x: o.x + o.w / 2, y: o.y + o.h / 2 });
export const nearest = (list, o) => list.reduce((a, p) => (!a || gap(p, o) < gap(a, o) ? p : a), null);
export const tell = (s, type, o, more) => s.events.push({ type, x: Math.round(o.x + (o.w || 0) / 2), y: Math.round(o.y + (o.h || 0) / 2), ...more });

export const FOLK = { nap: 0, job: -99, soft: false, away: 0, then: '', j: 0, slept: 0, lap: 0, tuckT: -9999, dead: false };

// Kalles først i hvert tikk. Sant når ingen er våkne: da står hele brettet stille til noen rører en tast.
export function count(s, inputs) {
  const show = s.demo.i >= 0 && s.tick - s.demo.at < 420;     // mens hanskene viser noe, sovner ingen
  for (const p of s.players) if (!p.done) {
    const i = (inputs && inputs[p.id]) || {};
    if (i.left || i.right || i.jump) p.nap = 0; else if (!show && !s.solo) p.nap++;
  }
  const up = s.players.some(p => awake(s, p));
  if (up) s.clock++;
  return !up;
}

// Den som sover, er bare noe å lande på: man går forbi bak den. Den blir fast igjen når den er våken og ikke står oppi noen.
export function soften(s, bodies) {
  for (const p of bodies) {
    if (!awake(s, p)) { p.soft = true; p.slept++; continue; }
    p.slept = 0; p.lap = 0;
    if (p.soft && !p.ride && !p.carry && !bodies.some(q => q !== p && !q.soft && hit(p, q)) && !s.walls.some(o => !passes(o, p) && hit(p, o))) p.soft = false;
  }
}

// Nøkkelen sover aldri: den svever til den nærmeste som er våken, ellers til hvilestedet sitt.
// Den som står ved døra med den, venter på vennene sine: da får man stå stille lenger. Sovner man likevel der, blir nøkkelen hengende
// (here), så den neste som kommer, kan ta den. Den skal ikke tilbake til senga når den alt er framme.
const DOOR = 480;
export function passKey(s, bodies, rest) {
  const h = s.key && s.players.find(p => p.id === s.key.holder), at = h && present(h) && !s.door.open && gap(h, s.door) < DOOR;
  if (at) job(s, h);
  if (!h || awake(s, h)) return;
  h.hasKey = false;
  const to = nearest(bodies.filter(p => p !== h && awake(s, p) && gap(p, h) <= 160), h);
  if (to) { s.key.holder = to.id; to.hasKey = true; tell(s, 'key', to); } else { s.key.holder = null; s.key.loose = true; if (at && h.sup) { s.key.here = true; s.key.x = h.x + 4; s.key.y = h.y - 20; } else rest(); }
}

// Den som sover langt fra de andre, eller midt i veien, blir båret hjem. home: der den skal ligge.
export const TUCK = { after: 720, far: 400, lap: 120, again: 600, time: 36 };
export function tuck(s, bodies, home, go) {
  const up = bodies.filter(p => awake(s, p));
  for (const p of bodies) if (!awake(s, p) && !p.ride && !p.carry) {
    // Senga på hjul: sover noen der man skal stå og dytte, havner de andre på hodet til den. Da blir den også lagt i senga
    const near = home && gap(p, home) < 160, block = near && home.q && !home.q.fixed && p.sup !== home;
    if (up.some(q => (block ? q.sup === p : hit(p, q)))) p.lap++;
    if (s.tick - p.tuckT < TUCK.again || (near && !(block && p.lap >= TUCK.lap))) continue;
    const n = nearest(up, p);
    if (p.lap >= TUCK.lap || (p.slept >= TUCK.after && n && gap(n, p) > TUCK.far)) { p.tuckT = s.tick; p.lap = 0; tell(s, 'tuck', p, { who: p.id }); go(p); }
  }
}

// ---------- hvem har vunnet ----------

// Sant når brettet er klart. Er noen gjennom, og resten har vært stille i 12 s, blir de båret inn av carry.
export function finish(s, carry) {
  const out = s.players.filter(p => !p.done);
  if (!out.length) return s.players.length > 0;
  if (out.length < s.players.length && out.every(p => p.then === 'door' || quiet(s, p))) for (const p of out) if (p.then !== 'door') carry(p);
  return false;
}

// ---------- krav som gir seg ----------

// ease: [første, andre, hver]. Så mange tikk etter at noen begynte på det uten å klare det, faller kravet ett hakk, og så ett til
// for hver gang. Aldri under halvparten, rundet opp. have: så mye er på plass nå.
export function ease(s, o, need, have) {
  const e = o.def.ease; if (!e || need < 1) return need;
  if (have >= need || (o.ez === undefined && have < 1)) { if (have >= need) o.ez = undefined; return need; }
  if (o.ez === undefined) o.ez = s.clock;
  const t = s.clock - o.ez, [a, b, every = 900] = e;
  const less = t < a ? 0 : t < b ? 1 : 2 + Math.floor((t - b) / every);
  return Math.max(1, Math.ceil(need / 2), need - less);
}
