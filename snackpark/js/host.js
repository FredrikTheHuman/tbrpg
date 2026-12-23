// Verten: kjører spillogikken, eier spillerlista og dødstellingen, og sier til alle hva som gjelder.
// Brukes også av "Øv alene", da uten nett og med to figurer.
//
// Alt gjestene trenger utenom selve bildene, ligger i én romtilstand som sendes hver gang noe endres:
//   { type:'room', phase:'lobby'|'film'|'play'|'win'|'final', run, level, from, players:[{id,name,char,deaths,here,on,by}], total, here, pc }
// by er bare fra verden 2: hvor mange ganger man har dødd av hva der (se causes.js).
// film er bare med i fasen 'film': { name, at: sekunder ut i filmen, cast:[{id,char,name}] }. Verten har klokka, og sier
// fra hvor langt den er kommet med { type:'film', at } to ganger i sekundet.
// did er bare med i premieutdelingen i verden 3: hva man gjorde for de andre (se deeds.js).
// run øker hver gang et brett startes, så gjestene vet at bildene begynner på nytt.
import { createState, step, snapshot, addPlayer, removePlayer, TICK } from './sim.js';
import { LEVELS, lastInWorld } from './levels.js';
import { HOST_ID, cleanName } from './net.js';
import { CHARS } from './sprites.js';
import { between } from './playback.js';
import { createSpeaker } from './speaker.js';
import { topCause } from './causes.js';
import { filmBefore, filmAfter, filmLength } from './film/filmer.js';
import { watchDeeds } from './deeds.js';

const IDLE = { left: false, right: false, jump: false };
// Verden 2: etter så mange tikk på brettet, eller så mange dødsfall uten et nytt sjekkpunkt, kan verten hoppe over det.
const ENOUGH = { ticks: 8 * 60 * 60, deaths: 60 };
// Verden 3 har få dødsfall, så der er det tiden som teller: på brettet i alt, eller siden noen sist kom lenger.
const STUCK = { ticks: 10 * 60 * 60, still: 4 * 60 * 60, deaths: 40 };

// Egne trykk legges i kø med ett steg per tikk, så et raskt trykk aldri blir borte mellom to bilderuter.
function createKeyQueue() {
  let last = IDLE, queue = [];
  return {
    push(input) { queue.push(input); if (queue.length > 12) queue = queue.slice(-12); },
    take() { return (last = queue.shift() || last); },
    clear() { last = queue.length ? queue[queue.length - 1] : last; queue = []; },
  };
}

// saved: det onSave fikk sist, når vertens side er lastet på nytt. Rommet begynner da i lobbyen med alle
// dødstallene, og start(null) fortsetter på brettet de var på.
// films: vis filmene mellom verdenene (js/film/). Av for alle som ikke ber om det, så testene slipper dem.
export function createHost({ name, char }, { solo = false, pc = false, films = false, onRoom, onNote, onSave, saved = null }) {
  const people = new Map(); // id -> { id, name, char, deaths, start, on, played, by }. Beholdes når noen faller ut
  const held = {}; // gjestenes siste trykk
  const own = createKeyQueue();
  let net = null, phase = 'lobby', level = 0, from = 0, run = 0, total = 0;
  let state = null, before = null, view = null, acc = 0, lastNow = 0;
  let fresh = [], unsent = [], since = 0; // hendelser som ikke er tegnet / sendt ennå
  let steering = HOST_ID;
  let film = null; // { name, at, cast, after, told, kept } mens en film går. after: den hører til etter brettet, ikke foran
  let resume = null; // { level, again, here } når et avbrutt spill venter på å fortsette
  const speaker = createSpeaker();
  let still = 0; const lit = new Set(); // verden 3: tikk siden noen kom lenger, og lyktene som er tent
  let spent = 0, stuck = 0, reached = 0; // tikk på brettet, dødsfall siden sjekkpunktet, og hvilket sjekkpunkt det var

  const online = () => [...people.values()].filter((p) => p.on);
  const freeChar = (want, id) => {
    const taken = new Set(online().filter((p) => p.id !== id).map((p) => p.char));
    if (!taken.has(want)) return want;
    return CHARS.map((c) => c.id).find((c) => !taken.has(c)) ?? want;
  };
  const freeName = (want, id) => {
    const taken = new Set(online().filter((p) => p.id !== id).map((p) => p.name.toLowerCase()));
    let n = want;
    for (let i = 2; taken.has(n.toLowerCase()); i++) n = `${want.slice(0, 11).trimEnd()} ${i}`;
    return n;
  };
  const enter = (id, who) => {
    const p = { id, name: freeName(cleanName(who.name), id), char: freeChar(who.char, id), deaths: 0, start: 0, on: true, played: false, by: {}, did: {} };
    people.set(id, p);
    return p;
  };
  enter(HOST_ID, { name, char });
  if (solo) enter('p2', { name: 'Makker', char: char === 8 ? 1 : 8 });
  if (saved) {
    for (const p of saved.people) people.set(p.id, { by: {}, did: {}, ...p, on: p.id === HOST_ID });
    run = saved.run; // teller videre, så gjestene ser at det er noe nytt
    if (saved.game) {
      ({ total, from } = saved.game);
      if (saved.game.final) { phase = 'final'; if (saved.game.film && filmLength(saved.game.film.name)) { phase = 'film'; film = { ...saved.game.film, after: true, told: 0, kept: 0 }; } level = saved.game.level ?? LEVELS.findIndex((_, i) => lastInWorld(i)); }
      else { resume = saved.game; level = resume.level; }
    }
  }

  // ---------- romtilstanden ----------
  const room = () => ({
    type: 'room', phase, ...(film && { film: { name: film.name, at: film.at, cast: film.cast } }), run, level, from, pc, total: state ? state.deathsTotal : total, here: state ? state.deathsLevel : 0,
    players: [...people.values()].filter((p) => p.on || (p.played && phase !== 'lobby'))
      .map(({ id, name, char, deaths, start, on, by, did }) => ({ id, name, char, deaths, here: deaths - start, on, by, ...(phase === 'final' && LEVELS[level].market ? { did } : {}) })),
  });
  function publish() {
    const r = room();
    net?.broadcast(r);
    onRoom(r);
    save();
  }
  // Alt som trengs for å fortsette hvis siden forsvinner: iPhone laster gjerne på nytt av seg selv.
  function save() {
    if (!net || !onSave) return;
    const now = { total: state ? state.deathsTotal : total, from };
    const reel = film && { name: film.name, at: film.at, cast: film.cast };
    const game = phase === 'film' ? (film.after ? { ...now, level, final: true, film: reel } : { ...now, level, again: false, here: 0, film: reel }) : phase === 'play' ? { ...now, level, again: true, here: state.deathsLevel, spent }
      : phase === 'win' && !lastInWorld(level) ? { ...now, level: level + 1, again: false, here: 0 }
        : phase === 'lobby' ? resume : { ...now, level, final: true };
    onSave({ net: net.save(), run, game, people: [...people.values()] });
  }
  function note(text, about) {
    net?.broadcast({ type: 'note', text, about });
    onNote?.(text, about);
  }
  function count() { // dødstallene i spillet er fasit
    if (!state) return;
    total = state.deathsTotal;
    for (const q of state.players) { const p = people.get(q.id); if (p) p.deaths = q.deaths; }
  }
  // Bildet av spillet nå. I verden 2 står det også hva hver enkelt har dødd mest av.
  function look() {
    const now = snapshot(state);
    if (state.hard) for (const p of now.players) p.top = topCause(people.get(p.id)?.by);
    return now;
  }
  function sendSnap() {
    if (!net) return;
    net.broadcast({ type: 'snap', s: { ...view, events: unsent } });
    unsent = [];
    since = 0;
  }

  // ---------- filmene ----------
  // Går den til slutt, eller hopper verten over, fortsetter spillet av seg selv: til brettet, eller til premieutdelingen.
  function roll(name, { after = false, at = 0, cast } = {}) {
    film = { name, at, after, told: at, kept: at, cast: cast || online().map(({ id, char, name: called }) => ({ id, char, name: called })) };
    phase = 'film';
    publish();
  }
  function endFilm() {
    const { after } = film;
    film = null;
    if (after) prizes(); else begin(level);
  }
  function runFilm(dt) {
    film.at += dt;
    if (film.at >= filmLength(film.name)) return endFilm();
    if (film.at - film.told >= 0.5) { film.told = film.at; net?.broadcast({ type: 'film', at: film.at }); }
    if (film.at - film.kept >= 1) { film.kept = film.at; save(); }
  }
  function joinCast(cast, who) { // er det fullt, er det en som har gått, som gir plassen fra seg. Aldri verten
    const gone = cast.length < 10 ? -1 : cast.findIndex((q) => q.id !== HOST_ID && !people.get(q.id)?.on);
    return [...cast.filter((_, i) => i !== gone), who].slice(0, 10);
  }
  // Et brett som ikke er spilt i dette spillet før: er det det første i en verden, kommer filmen foran.
  function open(index) {
    const name = films && filmBefore(index);
    if (!name) return begin(index);
    resume = null;
    level = index;
    roll(name);
  }

  // ---------- gangen i spillet ----------
  // again: samme brett på nytt. Da teller fallene fra forrige forsøk fortsatt med på brettet.
  function begin(index, again = false) {
    count();
    const here = !again ? 0 : state ? state.deathsLevel : resume?.here ?? 0;
    spent = !again ? 0 : state ? spent : resume?.spent ?? 0;
    stuck = reached = still = 0;
    lit.clear();
    speaker.start();
    resume = null;
    if (!again) for (const p of people.values()) p.start = p.deaths;
    level = index;
    for (const p of online()) p.played = true;
    state = createState(level, online().map(({ id, name, char, deaths }) => ({ id, name, char, deaths })), { deathsTotal: total, deathsLevel: here, solo });
    before = null;
    view = look();
    acc = 0; fresh = []; unsent = [];
    own.clear();
    steering = HOST_ID;
    run++;
    phase = 'play';
    publish();
    sendSnap();
  }

  function tick() {
    const inputs = solo ? { [steering]: own.take() } : { ...held, [HOST_ID]: own.take() };
    step(state, inputs);
    before = view;
    view = look();
    fresh.push(...view.events);
    unsent.push(...view.events);
    since++;
    if (state.hard) evil();
    if (state.market) together();
    if (view.events.some((e) => e.type === 'fall' || e.type === 'die')) { count(); save(); }
    if (state.status === 'won') {
      sendSnap();
      count();
      phase = 'win';
      publish();
    }
  }

  // Verden 2: tell hva folk dør av, og la høyttaleren si noe om det. Linja er en hendelse i bildet, så den kommer fram
  // samtidig med dødsfallet og kan aldri holde bildene igjen.
  function evil() {
    const died = view.events.filter((e) => e.who && (e.type === 'fall' || e.type === 'die'));
    spent++;
    for (const { who, cause } of died) { const p = people.get(who); if (p) p.by[cause] = (p.by[cause] || 0) + 1; }
    if (died.length) for (const p of view.players) p.top = topCause(people.get(p.id)?.by);
    if (state.gcp !== reached) { reached = state.gcp; stuck = 0; }
    stuck += died.length;
    const text = speaker.hear(view.events, { players: view.players, total: view.deathsTotal, here: view.deathsLevel });
    if (text) { fresh.push({ type: 'say', text }); unsent.push({ type: 'say', text }); }
  }

  // Verden 3: tell hva folk gjør for hverandre, og følg med på om gruppa kommer videre.
  function together() {
    watchDeeds(view, (id) => people.get(id), lit);
    spent++;
    stuck += view.events.filter((e) => e.type === 'fall').length;
    const far = Math.max(...state.players.map((p) => p.cp)) + (state.door.open ? 100 : 0) + state.players.filter((p) => p.done).length;
    if (far > reached) { reached = far; stuck = still = 0; } else still++;
  }

  // Til neste brett, eller til premieutdelingen etter det siste i en verden.
  function onward() {
    if (!lastInWorld(level)) return begin(level + 1);
    count();
    const name = films && filmAfter(level);
    if (name) roll(name, { after: true }); else prizes();
  }
  function prizes() {
    phase = 'final';
    publish();
  }

  function toLobby() {
    count();
    state = view = before = film = null;
    phase = 'lobby';
    publish();
  }

  return {
    isHost: true,
    solo,
    get id() { return steering; },
    get state() { return state; },
    get view() { return view; },
    get room() { return room(); },
    canStart: () => solo || online().length > 1,
    // Brettet et avbrutt spill kan fortsette på, ellers null
    get resume() { return resume && resume.level; },

    attach(room) { net = room; publish(); },
    // Kalles for hver bilderute. Gir bildet som skal vises, og hendelsene siden sist.
    frame(now) {
      const dt = Math.min(0.25, Math.max(0, (now - lastNow) / 1000)), real = lastNow ? Math.max(0, (now - lastNow) / 1000) : 0;
      lastNow = now;
      if (phase === 'film') runFilm(real > 1.5 ? 0.05 : real); // en treg telefon henger med, men en skjult fane er en pause
      if (phase === 'play') {
        acc += dt;
        while (acc >= TICK && phase === 'play') { acc -= TICK; tick(); }
        if (since >= 2) sendSnap();
      }
      if (!view) return null;
      const events = fresh;
      fresh = [];
      return { view: before && phase === 'play' ? between(before, view, acc / TICK) : view, events };
    },
    film: () => film,
    skipFilm() { if (phase === 'film' && filmLength(film.name) - film.at > 0.1) endFilm(); },
    input: (input) => own.push(input),
    swap() { // bare når man øver alene
      const next = state?.players.find((p) => p.id !== steering);
      if (!next || next.done) return;
      own.push(IDLE);
      own.clear();
      steering = next.id;
    },

    // Nytt spill fra rommet: telleren begynner på null. null fortsetter det avbrutte spillet i stedet.
    start(index) {
      if (index === null && resume) {
        const { film: reel, level: to, again } = resume;
        if (!reel || !films || !filmLength(reel.name)) return begin(to, again);
        resume = null; // avbrutt midt i filmen foran brettet: den fortsetter der den var
        level = to;
        return roll(reel.name, { at: reel.at });
      }
      resume = null;
      state = null;
      total = 0;
      from = index;
      for (const [id, p] of people) { if (!p.on) people.delete(id); p.deaths = p.start = 0; p.played = false; p.by = {}; p.did = {}; }
      open(index);
    },
    next() {
      if (phase === 'win') onward();
      else if (phase === 'final' && LEVELS[level + 1]) open(level + 1); // rett videre til neste verden, med dødstallene
    },
    // Fra premieutdelingen i verden 1 kan man også gå rett til en annen verden enn den neste.
    visit(index) { if (phase === 'final' && LEVELS[index] && lastInWorld(index - 1)) open(index); },
    // Når gruppa har fått nok av et brett i verden 2 eller 3. enough: på tide å tilby det uten at noen spør.
    get enough() {
      if (phase !== 'play') return false;
      if (state.market) return !state.players.some((p) => p.fly) && (spent >= STUCK.ticks || still >= STUCK.still || stuck >= STUCK.deaths);
      return !!state.hard && (spent >= ENOUGH.ticks || stuck >= ENOUGH.deaths);
    },
    skip() {
      if (phase !== 'play' || !(state.hard || state.market)) return;
      const text = state.hard ? 'Brettet er hoppet over. Kjøkkenet later som ingenting.' : 'Brettet er hoppet over. Lyktene lyser like fint for dere.';
      onward();
      note(text);
    },
    replay() { if (phase === 'win') begin(level); },
    restart() { if (phase === 'play') begin(level, true); },
    toLobby,
    pick(c) { change(HOST_ID, c); },
    pause(on) { net?.broadcast({ type: 'pause', on }); },
    close() { net?.close(); net = null; },
    // En som har lagt fra seg telefonen, skal ikke stoppe resten. Plassen og dødstallet venter.
    rest(id) { net?.kick(id, { pause: true }); },

    // ---------- gjestene ----------
    onJoin(id, who, { rejoin, auto } = {}) {
      let p = people.get(id);
      if (p) { // samme person som før: dødstallet følger med
        p.on = true;
        p.name = freeName(auto ? p.name : cleanName(who.name), id); // noen andre kan ha tatt navnet imens
        p.char = freeChar(auto ? p.char : who.char, id);
      } else p = enter(id, who);
      if (film && !film.cast.some((q) => q.id === id)) film.cast = joinCast(film.cast, { id, char: p.char, name: p.name }); // rakk filmen
      held[id] = IDLE;
      if (state) {
        p.played = true;
        addPlayer(state, { id, name: p.name, char: p.char, deaths: p.deaths });
        count();
        before = null;
        view = look();
      }
      publish();
      if (state) net.send(id, { type: 'snap', s: { ...view, events: [] } });
      note(rejoin ? `${p.name} er tilbake` : `${p.name} ble med`, id);
    },
    onLeave(id, reason) {
      const p = people.get(id);
      if (!p) return;
      count();
      p.on = false;
      delete held[id];
      if (state) {
        removePlayer(state, id);
        before = null;
        view = look();
      }
      publish();
      note(reason === 'lost' ? `${p.name} mistet kontakten` : reason === 'paused' ? `${p.name} tar en pause` : `${p.name} gikk`, id);
    },
    onInput(id, input) { held[id] = input; },
    onMessage(id, msg) { if (msg?.type === 'char') change(id, msg.char); },
  };

  function change(id, c) {
    const p = people.get(id);
    if (phase !== 'lobby' || !p?.on || !CHARS.some((x) => x.id === c) || p.char === c) return;
    if (freeChar(c, id) === c) p.char = c;
    publish(); // også når noen andre var først: da ser den som spurte at figuren er tatt
  }
}
