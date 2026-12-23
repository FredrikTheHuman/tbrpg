// Gjesten: viser det verten sender, og sender egne trykk tilbake. Bestemmer ingenting selv.
import { createPlayback } from './playback.js';
import { createFilmClock } from './film/clock.js';

const NEAR = 40; // hopp, landinger og knapper lenger unna enn dette er noen andres

export function createGuest({ onRoom, onNote, onPause }) {
  const playback = createPlayback(), reel = createFilmClock();
  let net = null, room = null, run = -1, frameNo = 0;

  return {
    isHost: false,
    solo: false,
    get id() { return net?.id ?? null; },
    get room() { return room; },
    get delay() { return playback.delay; },
    // Hvor lenge er det siden verten sist sendte et bilde? (ms)
    silence: (now) => { const last = Math.max(playback.lastPush, reel.heard); return last ? now - last : 0; },
    film: (now) => (room?.film ? { ...room.film, at: reel.read(now) } : null),
    attach(value) { net = value; if (room) onRoom(room); },
    onMessage(msg) {
      if (msg?.type === 'room' && Array.isArray(msg.players)) {
        if (msg.run !== run) { run = msg.run; playback.reset(); } // nytt brett: bildene teller fra null igjen
        if (msg.film && msg.film.name !== room?.film?.name) reel.reset();
        if (msg.film) reel.hear(Number(msg.film.at) || 0, performance.now());
        room = msg;
        if (net) onRoom(room);
      } else if (msg?.type === 'snap' && msg.s) playback.push(msg.s, performance.now());
      else if (msg?.type === 'film') reel.hear(Number(msg.at) || 0, performance.now());
      else if (msg?.type === 'note') { if (msg.about !== net?.id) onNote(String(msg.text).slice(0, 60)); }
      else if (msg?.type === 'pause') onPause(!!msg.on);
    },
    frame(now) {
      const out = playback.sample(now);
      if (!out) return null;
      // Tegneren tar hendelser én gang per tick, så hvert bilde får sitt eget nummer her.
      return { view: { ...out.view, tick: ++frameNo, events: out.events }, events: out.events };
    },
    // Ti telefoner i samme stue: hver av dem lager bare lyd av det man gjør selv. Verten spiller alt.
    hears(e, view) {
      if (e.type === 'fall') return e.id === net?.id; // figuren er alt tilbake ved start når lyden kommer
      if (!['jump', 'land', 'button'].includes(e.type)) return true;
      const me = view.players.find((p) => p.id === net?.id);
      return !!me && Math.abs(e.x - me.x - 18) < NEAR && Math.abs(e.y - me.y - 40) < NEAR * 2;
    },
    // Verden 2 bråker mer. En gjest hører sine egne dødsfall, og feller like ved seg.
    hearsEvil(e, view) {
      if (e.who) return e.who === net?.id;
      const me = view.players.find((p) => p.id === net?.id);
      return !!me && Math.abs(e.x - me.x - 18) < 320 && Math.abs(e.y - me.y - 20) < 320;
    },
    // Verden 3: det man gjør selv, og de store øyeblikkene. Nedtellingen og resten spiller verten, så ti telefoner ikke teller i utakt.
    hearsMarket(e, view) {
      if (e.type === 'bytte') return view.objects.some((o) => o.who === net?.id && Math.abs(o.x + o.w / 2 - e.x) < 60); // det nye ansiktet er ditt
      return e.who ? e.who === net?.id : ['taiko', 'naa', 'bytt', 'avgang', 'framme', 'nedtelling', 'knekk', 'velt'].includes(e.type);
    },
    // Verden 4: messingklokka, hammerslagene, pipet, fløyta og klokkene hører alle. Resten bare den som er like ved, eller det gjelder.
    hearsHotel(e, view) {
      if (['stay', 'fikset', 'pip', 'floyte', 'klokke', 'klem', 'win'].includes(e.type)) return true;
      if (e.who) return e.who === net?.id;
      const me = view.players.find((p) => p.id === net?.id);
      return !!me && Math.abs(e.x - me.x - 18) < 320 && Math.abs(e.y - me.y - 20) < 320;
    },
    demo() { net?.send({ type: 'demo' }); },
    input(input) { net?.send(input); },
    pick(char) { net?.send({ type: 'char', char }); },
    close() { net?.close(); net = null; },
  };
}
