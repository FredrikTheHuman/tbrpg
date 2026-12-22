// Verten: kjører spillogikken, eier spillerlista og dødstellingen, og sier til alle hva som gjelder.
// Brukes også av "Øv alene", da uten nett og med to figurer.
//
// Alt gjestene trenger utenom selve bildene, ligger i én romtilstand som sendes hver gang noe endres:
//   { type:'room', phase:'lobby'|'play'|'win'|'final', run, level, from, players:[{id,name,char,deaths,here,on}], total, here, pc }
// run øker hver gang et brett startes, så gjestene vet at bildene begynner på nytt.
import { createState, step, snapshot, addPlayer, removePlayer, TICK } from './sim.js';
import { LEVELS } from './levels.js';
import { HOST_ID, cleanName } from './net.js';
import { CHARS } from './sprites.js';
import { between } from './playback.js';

const IDLE = { left: false, right: false, jump: false };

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
export function createHost({ name, char }, { solo = false, pc = false, onRoom, onNote, onSave, saved = null }) {
  const people = new Map(); // id -> { id, name, char, deaths, start, on, played }. Beholdes når noen faller ut
  const held = {}; // gjestenes siste trykk
  const own = createKeyQueue();
  let net = null, phase = 'lobby', level = 0, from = 0, run = 0, total = 0;
  let state = null, before = null, view = null, acc = 0, lastNow = 0;
  let fresh = [], unsent = [], since = 0; // hendelser som ikke er tegnet / sendt ennå
  let steering = HOST_ID;
  let resume = null; // { level, again, here } når et avbrutt spill venter på å fortsette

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
    const p = { id, name: freeName(cleanName(who.name), id), char: freeChar(who.char, id), deaths: 0, start: 0, on: true, played: false };
    people.set(id, p);
    return p;
  };
  enter(HOST_ID, { name, char });
  if (solo) enter('p2', { name: 'Makker', char: char === 8 ? 1 : 8 });
  if (saved) {
    for (const p of saved.people) people.set(p.id, { ...p, on: p.id === HOST_ID });
    run = saved.run; // teller videre, så gjestene ser at det er noe nytt
    if (saved.game) {
      ({ total, from } = saved.game);
      if (saved.game.final) { phase = 'final'; level = LEVELS.length - 1; }
      else { resume = saved.game; level = resume.level; }
    }
  }

  // ---------- romtilstanden ----------
  const room = () => ({
    type: 'room', phase, run, level, from, pc, total: state ? state.deathsTotal : total, here: state ? state.deathsLevel : 0,
    players: [...people.values()].filter((p) => p.on || (p.played && phase !== 'lobby'))
      .map(({ id, name, char, deaths, start, on }) => ({ id, name, char, deaths, here: deaths - start, on })),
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
    const game = phase === 'play' ? { ...now, level, again: true, here: state.deathsLevel }
      : phase === 'win' && level + 1 < LEVELS.length ? { ...now, level: level + 1, again: false, here: 0 }
        : phase === 'lobby' ? resume : { ...now, final: true };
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
  function sendSnap() {
    if (!net) return;
    net.broadcast({ type: 'snap', s: { ...view, events: unsent } });
    unsent = [];
    since = 0;
  }

  // ---------- gangen i spillet ----------
  // again: samme brett på nytt. Da teller fallene fra forrige forsøk fortsatt med på brettet.
  function begin(index, again = false) {
    count();
    const here = !again ? 0 : state ? state.deathsLevel : resume?.here ?? 0;
    resume = null;
    if (!again) for (const p of people.values()) p.start = p.deaths;
    level = index;
    for (const p of online()) p.played = true;
    state = createState(level, online().map(({ id, name, char, deaths }) => ({ id, name, char, deaths })), { deathsTotal: total, deathsLevel: here, solo });
    before = null;
    view = snapshot(state);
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
    view = snapshot(state);
    fresh.push(...view.events);
    unsent.push(...view.events);
    since++;
    if (view.events.some((e) => e.type === 'fall')) { count(); save(); }
    if (state.status === 'won') {
      sendSnap();
      count();
      phase = 'win';
      publish();
    }
  }

  function toLobby() {
    count();
    state = view = before = null;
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
      const dt = Math.min(0.25, Math.max(0, (now - lastNow) / 1000));
      lastNow = now;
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
      if (index === null && resume) return begin(resume.level, resume.again);
      resume = null;
      state = null;
      total = 0;
      from = index;
      for (const [id, p] of people) { if (!p.on) people.delete(id); p.deaths = p.start = 0; p.played = false; }
      begin(index);
    },
    next() {
      if (phase !== 'win') return;
      if (level + 1 < LEVELS.length) return begin(level + 1);
      phase = 'final';
      publish();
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
      held[id] = IDLE;
      if (state) {
        p.played = true;
        addPlayer(state, { id, name: p.name, char: p.char, deaths: p.deaths });
        count();
        before = null;
        view = snapshot(state);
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
        view = snapshot(state);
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
