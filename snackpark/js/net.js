// Nettverk for Snack Park: ett rom, én vert som bestemmer, inntil ni gjester.
//
// Each guest has one WebRTC connection to the host with two data channels:
//   reliable  ordered, made by PeerJS: hello/welcome, lobby and level messages
//   fast      unordered, no retransmits: snapshots, input and heartbeats
// Until the fast channel is proven to work, everything also goes over the reliable one.
//
// Frames are JSON strings { k: kind, ... }. Kinds:
//   hi  guest -> host   token, name, char        ok / no   host -> guest  welcome / refused
//   m   app message                              t         baseline: a whole snapshot
//   s   snapshot, as changes from the baseline   i         input history, newest snapshot seen
//   h   heartbeat                                bye       deliberate goodbye

export const MAX_PLAYERS = 10;
export const HOST_ID = 'p1';
// No vowels (no accidental words) and no letters that are easily mixed up.
export const CODE_ALPHABET = 'BCDFGHJKLMNPRSTVXZ';

const PREFIX = 'snackpark-v1-';
// One number for the whole release: raise it here and in index.html (?v=) every time something new goes out.
// The files are then fetched anew, and a page that is still open with the old ones is told to reload.
export const VERSION = 11;
const NAME_MAX = 14;
const NO_NAME = 'Spiller';
const CHAR_COUNT = 12;

const SIGNAL_TIMEOUT = 12000; // reaching the signalling service
const ANSWER_FIRST = 5000; // the host's phone answers at all. An answer is lost now and then, so then
const ANSWER_TIMEOUT = 8000; // the guest calls once more, and waits longer
const DIRECT_TIMEOUT = 22000; // direct connection is up
const HELLO_TIMEOUT = 8000;

const BEAT_GUEST = 250; // input heartbeat
const BEAT_HOST = 1000;
const INPUT_STALE = 1500; // host lets go of the buttons of a silent player
const VANISHED = 6000; // host gives up on a silent player
const HOST_SILENT = 5000; // guest starts reconnecting
const HIDDEN_AWAY = 15000; // guest that looks at another app leaves the level meanwhile
const SEAT_HELD = 45000; // in a full room nobody new takes the place of a player who dropped out
const NAME_WAIT = 30000; // so long a seat waits for its own phone before the name alone is enough
const RECONNECT_BUDGET = 600000; // a host that takes a phone call; the screen has a way out meanwhile
const HOST_GONE = 180000; // the host's page went away: reloaded, or closed for good
const REOPEN_BUDGET = 70000; // a reloaded host may have to wait for the service to forget the old page
const TAP_HOLD = 34; // a quick tap stays pressed this long, so a tick always sees it
const TAIL_DELAY = 120; // last snapshot is repeated reliably after this pause

const FAST_BUFFER_MAX = 2000; // bytes waiting before snapshots are skipped
const RELIABLE_BUFFER_MAX = 6000;
const OPENING_MAX = 24; // connections being set up at once: a full room twice over
const FROM_GUEST_MAX = 4096; // characters per frame
const FROM_HOST_MAX = 200000;
const SEND_MAX = 60000;
const QUEUE_BAD = 250; // ms a snapshot may wait in the network before the guest gets fewer
const QUEUE_GOOD = 100;
const GAP_MAX = 500; // even the slowest guest gets two a second,
const GAP_DRAIN = 1500; // but not while more than a second of old ones is on its way
const EVENT_REPEATS = 4; // an event rides along with this many snapshots
const EVENT_FEW = { band: 2 }; // world 5: ten people leave a ribbon with every jump. A lost one is only a puff, so two rides are enough
const EVENT_AGE_MAX = 800;

const TEXT = {
  offline: 'Du ser ikke ut til å være på nett. Sjekk wifi eller mobildata, og prøv igjen.',
  signal: 'Får ikke kontakt med tjenesten som kobler spillerne sammen. Sjekk nettet, vent litt og prøv igjen.',
  browser: 'Denne nettleseren klarer ikke å koble seg til spillet. Åpne lenken i Safari, Chrome eller Edge.',
  load: 'Spillet ble ikke lastet helt inn. Last siden på nytt.',
  badcode: 'Romkoden er på fire bokstaver. Sjekk koden og prøv igjen.',
  norom: 'Fant ikke rommet. Sjekk koden, og at verten har spillet åpent på skjermen.',
  noanswer: 'Verten svarer ikke. Be verten holde spillet åpent på skjermen, og prøv igjen.',
  direct: 'Fikk ikke direkte kontakt med verten. Koble alle til samme wifi, slå av VPN hvis noen bruker det, og prøv igjen. Hjelper det ikke, la en annen lage rommet.',
  full: 'Beklager, rommet er fullt! Det er plass til ti spillere. Kanskje du kan bytte på med noen?',
  started: 'Spillet er allerede i gang. Be verten slippe deg inn ved neste start.',
  version: 'Du og verten har ulike versjoner av spillet. Last siden på nytt hos begge, og prøv igjen.',
  refused: 'Verten kunne ikke slippe deg inn. Last siden på nytt, og prøv igjen.',
  closed: 'Verten har lukket rommet.',
  kicked: 'Verten tok deg ut av rommet.',
  paused: 'Verten ga deg en pause. Trykk «Bli med» når du er klar igjen.',
  taken: 'Du er med i spillet fra en annen fane. Fortsett der.',
  lost: 'Mistet kontakten med rommet. Trykk «Bli med» for å komme inn igjen.',
  gone: 'Verten kom ikke tilbake. Prøv «Bli med» igjen, eller skriv den nye koden hvis verten har laget et nytt rom.',
  busy: 'Rommet ser ut til å være åpent i en annen fane. Fortsett der.',
  oldGuest: 'Noen vil inn med en gammel utgave av spillet. Be dem laste siden på nytt.',
  oldHost: 'Det er kommet en ny utgave av spillet. Last siden på nytt, så slipper de andre inn.',
};
// Trying again by itself will not help with these.
const FINAL = new Set(['full', 'started', 'version', 'refused', 'browser', 'load', 'taken']);

function netError(code) {
  const err = new Error(TEXT[code]);
  err.code = code;
  return err;
}

// ---------------------------------------------------------------- small helpers

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function randomHex(bytes) {
  return Array.from(crypto.getRandomValues(new Uint8Array(bytes)), (b) => b.toString(16).padStart(2, '0')).join('');
}

function randomCode() {
  let code = '';
  for (const n of crypto.getRandomValues(new Uint32Array(4))) code += CODE_ALPHABET[n % CODE_ALPHABET.length];
  return code;
}

export function normalizeCode(code) {
  return String(code ?? '').toUpperCase().replace(/[^\p{L}\p{N}]/gu, '');
}

export function cleanName(name) {
  const text = (typeof name === 'string' ? name : '')
    .slice(0, 200)
    .normalize('NFC')
    .replace(/[\p{C}\p{Z}\s]+/gu, ' ')
    .replace(/[<>&"`\\]/g, '')
    .replace(/(\p{M}{2})\p{M}+/gu, '$1')
    .replace(/__+/g, '_') // parseFrame drops everything that says __proto__
    .trim();
  return Array.from(text).slice(0, NAME_MAX).join('').trim() || NO_NAME;
}

export function cleanChar(char) {
  return Number.isInteger(char) && char >= 0 && char < CHAR_COUNT ? char : 0;
}

const toBits = (input) =>
  (input?.left === true ? 1 : 0) | (input?.right === true ? 2 : 0) | (input?.jump === true ? 4 : 0);
const fromBits = (bits) => ({ left: !!(bits & 1), right: !!(bits & 2), jump: !!(bits & 4) });

function call(fn, ...args) {
  if (typeof fn !== 'function') return;
  try {
    fn(...args);
  } catch (err) {
    console.error(err);
  }
}

function parseFrame(data, maxLength) {
  if (typeof data !== 'string' || data.length > maxLength || data.includes('__proto__')) return null;
  try {
    const frame = JSON.parse(data);
    return frame && typeof frame === 'object' && typeof frame.k === 'string' ? frame : null;
  } catch {
    return null;
  }
}

// One token per room and tab: it lets a reloaded or woken phone get its own snack back, with
// everything the host has counted for it. The device remembers it too, for somebody who closes the
// tab and opens the link again. A tab that somebody is looking at right now keeps its token to
// itself, and so does one with another name, so two people can share a computer.
const TOKEN = /^[0-9a-f]{32}$/;
const OLD_ROOM = new RegExp(`^${PREFIX}[A-Z]{4}$`);
const TOKEN_BUSY = 4000; // a tab in use renews its mark well within this time

function readDevice(key) {
  try {
    const kept = JSON.parse(localStorage.getItem(key));
    return kept && TOKEN.test(kept.token) ? kept : null;
  } catch {
    return null;
  }
}

function roomToken(code, name) {
  const key = PREFIX + code;
  let token = null;
  try {
    token = sessionStorage.getItem(key);
  } catch {
    // storage is switched off: the token lasts as long as the page
  }
  if (!TOKEN.test(token ?? '')) {
    const kept = readDevice(key);
    token = kept?.name === name && Math.abs(Date.now() - kept.at) > TOKEN_BUSY ? kept.token : randomHex(16);
  }
  try {
    sessionStorage.setItem(key, token);
  } catch {
    // as above
  }
  return {
    token,
    mark(inUse) {
      try {
        const kept = readDevice(key);
        if (kept && kept.token !== token && Math.abs(Date.now() - kept.at) < TOKEN_BUSY) return;
        if (!kept) for (const old of Object.keys(localStorage)) if (OLD_ROOM.test(old)) localStorage.removeItem(old);
        localStorage.setItem(key, JSON.stringify({ token, name, at: inUse ? Date.now() : 0 }));
      } catch {
        // as above
      }
    },
  };
}

// ---------------------------------------------------------------- PeerJS

let peerLibrary = null;

function loadPeer() {
  if (globalThis.Peer) return Promise.resolve(globalThis.Peer);
  peerLibrary ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = new URL('../vendor/peerjs.min.js', import.meta.url).href;
    script.onload = () => (globalThis.Peer ? resolve(globalThis.Peer) : reject(netError('load')));
    script.onerror = () => {
      peerLibrary = null;
      script.remove();
      reject(netError(navigator.onLine === false ? 'offline' : 'load'));
    };
    document.head.append(script);
  });
  return peerLibrary;
}

// STUN lets devices on different networks find each other. The relay servers PeerJS has as its
// default no longer exist in DNS (checked December 2026), so there is no TURN fallback: when two
// networks refuse direct contact, the answer is "use the same wifi". A TURN server goes here.
const ICE_SERVERS = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];

// ?peer=host:port uses a local PeerServer. Only this machine or the home network, so that
// a doctored link cannot send anybody to a stranger's server.
function peerOptions() {
  const value = new URLSearchParams(location.search).get('peer');
  const m = /^(localhost|127\.0\.0\.1|10(?:\.\d{1,3}){3}|192\.168(?:\.\d{1,3}){2}|172\.(?:1[6-9]|2\d|3[01])(?:\.\d{1,3}){2}):(\d{1,5})$/.exec(value ?? '');
  if (!m) return { debug: 0, config: { iceServers: ICE_SERVERS } };
  return { debug: 0, host: m[1], port: Number(m[2]), path: '/', secure: false, config: { iceServers: [] } };
}

async function openPeer(id) {
  const Peer = await loadPeer();
  if (typeof RTCPeerConnection === 'undefined') throw netError('browser');
  if (navigator.onLine === false) throw netError('offline');
  return new Promise((resolve, reject) => {
    const peer = new Peer(id, peerOptions());
    const finish = (err) => {
      clearTimeout(timer);
      peer.off('open', opened);
      peer.off('error', failed);
      if (!err) return resolve(peer);
      peer.destroy();
      reject(err);
    };
    const opened = () => finish();
    const failed = (err) => {
      if (err.type === 'unavailable-id') finish(Object.assign(netError('signal'), { code: 'collision' }));
      else finish(netError(err.type === 'browser-incompatible' ? 'browser' : 'signal'));
    };
    const timer = setTimeout(() => finish(netError('signal')), SIGNAL_TIMEOUT);
    peer.on('open', opened);
    peer.on('error', failed);
  });
}

// ---------------------------------------------------------------- one connection

// Wraps an open PeerJS connection and adds the fast channel.
function createLink(conn, maxLength, onFrame, onDown) {
  const link = {
    open: true,
    heard: Date.now(),
    fastOk: false, // something has arrived on the fast channel, so it works
    buffered: () => conn.dataChannel?.bufferedAmount ?? 0,
    sendReliable(text) {
      if (!link.open) return;
      if (text.length > SEND_MAX) return console.error('Snack Park: melding for stor', text.length);
      conn.send(text);
    },
    fastReady: () => fast?.readyState === 'open',
    fastBuffered: () => fast?.bufferedAmount ?? 0,
    sendFast(text) {
      if (!link.open) return;
      if (link.fastReady()) {
        try {
          fast.send(text);
          if (link.fastOk) return;
        } catch {
          // a full or closing channel: the reliable one takes over below
        }
      }
      if (link.buffered() < RELIABLE_BUFFER_MAX) link.sendReliable(text);
    },
    // A goodbye needs a moment to get out before the connection is cut.
    close(frame) {
      if (!link.open) return;
      if (frame) link.sendReliable(JSON.stringify(frame));
      link.open = false;
      if (frame) setTimeout(() => conn.close(), 300);
      else conn.close();
    },
  };

  let windowStart = 0;
  let inWindow = 0;
  const receive = (data, isFast) => {
    if (!link.open) return;
    const now = Date.now();
    if (now - windowStart > 1000 || now < windowStart) {
      windowStart = now;
      inWindow = 0;
    }
    if (++inWindow > 400) return; // nobody honest sends this much
    const frame = parseFrame(data, maxLength);
    if (!frame) return;
    link.heard = now;
    if (isFast) link.fastOk = true;
    onFrame(frame, link);
  };

  let fast = null;
  try {
    fast = conn.peerConnection.createDataChannel('fast', {
      negotiated: true,
      id: 50,
      ordered: false,
      maxRetransmits: 0,
    });
    fast.onmessage = (event) => receive(event.data, true);
  } catch {
    fast = null; // the reliable channel carries everything
  }

  conn.on('data', (data) => receive(data, false));
  conn.on('close', () => {
    if (!link.open) return;
    link.open = false;
    onDown(link);
  });
  return link;
}

// ---------------------------------------------------------------- snapshots, host side

const isSnapshot = (o) =>
  !!o && typeof o === 'object' && Number.isFinite(o.tick) && Array.isArray(o.players) && Array.isArray(o.objects);

// Finds the snapshot in a message: the message itself (''), one of its fields, or null.
function snapshotPath(msg) {
  if (!msg || typeof msg !== 'object' || Array.isArray(msg)) return null;
  if (isSnapshot(msg)) return '';
  for (const key of Object.keys(msg)) if (isSnapshot(msg[key])) return key;
  return null;
}

// With ten players the host sends every snapshot nine times, so it must be small, and preferably
// fit in one network packet. A whole snapshot (the baseline) is sent reliably when the level or the
// set of players changes. After that each snapshot is only what differs from the baseline. It never
// depends on the previous snapshot, so a lost one does no harm, and it is encoded once for everybody.
//
// A level in world 3 drifts far from its baseline (every lantern lit, every face with a new owner), and all
// of that is sent again in every snapshot. There a big difference is worth a new baseline, now and then.
//
// A changed row is [index, mask, values...]: bit i of the mask is field i of the baseline row.
// A changed boolean has no value, as it can only be the opposite.
const BIG_CHANGE = 850; // characters. With events around it, more than this is close to a full packet
const REBASE_GAP = 120; // snapshots between two such baselines, about four seconds
const FIXED = new Set(['id', 'name', 'char', 'type', 'color']); // a change here means a new baseline

const same = (a, b) => a === b || (!!a && !!b && typeof a === 'object' && JSON.stringify(a) === JSON.stringify(b));
const hundredths = (_, v) => (typeof v === 'number' && !Number.isInteger(v) ? Math.round(v * 100) / 100 : v);
const short = (v) => (v && typeof v === 'object' ? JSON.parse(JSON.stringify(v, hundredths)) : hundredths('', v));

function splitSnapshot({ players, objects, solids, events, ...top }) {
  return { solids: solids ?? [], lists: [[top], players, objects] };
}

// The changed rows of one list, or null when the baseline does not fit any more.
function diffRows(rows, base) {
  if (rows.length !== base.length) return null;
  const changed = [];
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const old = base[i];
    const out = [i, 0];
    let bit = 1;
    let fields = 0;
    for (const key in row) if (row[key] !== undefined) fields++;
    for (const key in old) {
      const value = short(row[key]);
      if (value === undefined) return null;
      fields--;
      if (!same(value, old[key])) {
        if (FIXED.has(key)) return null;
        out[1] += bit;
        if (typeof old[key] !== 'boolean') out.push(value);
        else if (typeof value !== 'boolean') return null;
      }
      bit *= 2;
    }
    if (fields) return null;
    if (out[1]) changed.push(out);
  }
  return changed;
}

function applyRows(base, changed) {
  const rows = base.map((row) => ({ ...row }));
  for (const [i, mask, ...values] of changed) {
    let bit = 1;
    let next = 0;
    for (const key in base[i]) {
      if (Math.floor(mask / bit) % 2) {
        const value = typeof base[i][key] === 'boolean' ? !base[i][key] : values[next++];
        if (!FIXED.has(key)) rows[i][key] = value;
      }
      bit *= 2;
    }
  }
  return rows;
}

// Events are nearly always { type, x, y }; those travel as three values. World 2 adds cause and who, world 5 often only who.
function packEvent(event) {
  const { type, x, y, cause, who, ...more } = event ?? {};
  const plain = typeof type === 'string' && Number.isFinite(x) && Number.isFinite(y) && !Object.keys(more).length;
  if (plain && who && (cause || cause === undefined)) return [type, Math.round(x), Math.round(y), cause || '', who];
  return plain && !cause && !who ? [type, Math.round(x), Math.round(y)] : [event];
}
const unpackEvent = ([a, x, y, cause, who]) => (typeof a === 'string' ? { type: a, x, y, ...(cause ? { cause } : {}), ...(who ? { who } : {}) } : a);

// Prepares a message once for all receivers. Events are numbered per receiver so that a lost
// packet does not lose a sound.
function createPacker() {
  let base = null;
  let solids = '';
  let baseText = '';
  let version = 0;
  let since = REBASE_GAP; // snapshots since the baseline was replaced for being too far away
  return (msg, forceReliable) => {
    const path = forceReliable ? null : snapshotPath(msg);
    if (path === null) return { text: JSON.stringify({ k: 'm', d: msg }) };
    const snap = path ? msg[path] : msg;
    const now = splitSnapshot(snap);
    const solidsNow = JSON.stringify(now.solids);
    let changes = base && solidsNow === solids ? now.lists.map((rows, i) => diffRows(rows, base[i])) : [null];
    const far = ++since > REBASE_GAP && snap.tie !== undefined && !changes.includes(null) && JSON.stringify(changes).length > BIG_CHANGE;
    if (far) since = 0;
    if (far || changes.includes(null)) {
      baseText = JSON.stringify(now, hundredths);
      base = JSON.parse(baseText).lists; // exactly what the receivers get
      solids = solidsNow;
      version++;
      changes = [[], [], []];
    }
    const { [path]: _, ...around } = path ? msg : {};
    return {
      snapshot: true,
      kind: `${path}|${path ? (msg.type ?? msg.t ?? msg.kind ?? '') : ''}`,
      baseText,
      version,
      events: Array.isArray(snap.events) ? snap.events.map(packEvent) : [],
      body: `"p":${JSON.stringify(path)},"d":${JSON.stringify(around)},"c":${JSON.stringify(changes)}`,
    };
  };
}

// Sends app messages and snapshots on one link, in an order the receiver can restore.
function createSender(link) {
  let reliableCount = 0; // app messages + baselines sent; lets the receiver order both channels
  let version = 0;
  let seq = 0;
  let kind = null; // what the previous message was
  let eventId = 0;
  let recent = []; // events that may not have arrived: { id, event, sends, at }
  let tail = null; // newest snapshot, not yet known to have arrived
  let tailTimer = 0;
  // A slow line hides a queue of old snapshots somewhere in the network. The guest tells which
  // snapshot it has seen, so a growing delay shows, and this guest alone is sent fewer.
  const sentAt = new Map(); // seq -> time
  let quickest = [Infinity, Infinity]; // shortest delay in this period and in the one before
  let periodAt = 0;
  let gap = 0; // ms between snapshots; 0 = as often as they are made
  let bad = 0;
  let falls = 0;
  let goodAt = 0; // when the full speed came back
  let lastSent = 0;

  const flushTail = () => {
    clearTimeout(tailTimer);
    if (tail) link.sendReliable(tail);
    tail = null;
  };
  const onTail = () => {
    if (!link.open || !tail) return;
    if (link.buffered() < RELIABLE_BUFFER_MAX) flushTail();
    else tailTimer = setTimeout(onTail, TAIL_DELAY);
  };

  const send = (packed) => {
    if (!link.open) return;
    if (!packed.snapshot) {
      flushTail();
      reliableCount++;
      kind = null;
      link.sendReliable(packed.text);
      return;
    }
    if (version !== packed.version) {
      flushTail();
      version = packed.version;
      reliableCount++;
      link.sendReliable(`{"k":"t","d":${packed.baseText}}`);
    }
    seq++;
    const now = Date.now();
    recent = recent.filter((e) => e.sends < EVENT_REPEATS && Math.abs(now - e.at) < EVENT_AGE_MAX);
    for (const event of packed.events) recent.push({ id: ++eventId, event, sends: EVENT_REPEATS - (EVENT_FEW[event[0]] || EVENT_REPEATS), at: now });
    recent = recent.slice(-32);
    const events = JSON.stringify(recent.map((e) => [e.id, ...e.event]));
    clearTimeout(tailTimer);
    // The first snapshot of a new kind may carry news ("level started"): it must arrive, and
    // counts as an app message so that later snapshots cannot overtake it.
    const first = packed.kind !== kind;
    if (first) flushTail();
    tail = `{"k":"s","q":${seq},"r":${reliableCount},"n":${first ? 1 : 0},"e":${events},${packed.body}}`;
    if (first) {
      kind = packed.kind;
      reliableCount++;
      flushTail();
      return;
    }
    tailTimer = setTimeout(onTail, TAIL_DELAY);
    // On a slow link old snapshots are worthless: skip this one, the next is newer.
    if (gap && now - lastSent < gap && now >= lastSent) return;
    lastSent = now;
    sentAt.set(seq, now);
    if (sentAt.size > 300) sentAt.delete(sentAt.keys().next().value);
    if (link.fastOk && link.fastReady()) {
      if (link.fastBuffered() >= FAST_BUFFER_MAX) return;
      link.sendFast(tail);
      for (const e of recent) e.sends++;
    } else if (link.buffered() < RELIABLE_BUFFER_MAX) {
      flushTail();
    }
  };

  // seen: [seq of the newest snapshot, how many ms the guest has had it]
  send.seen = (seen) => {
    if (!Array.isArray(seen) || !Number.isInteger(seen[0]) || !(seen[1] >= 0)) return;
    const at = sentAt.get(seen[0]);
    if (at === undefined) return;
    for (const old of sentAt.keys()) {
      if (old >= seen[0]) break;
      sentAt.delete(old);
    }
    const now = Date.now();
    const delay = Math.max(0, now - at - seen[1]);
    if (Math.abs(now - periodAt) > 6000) {
      periodAt = now;
      quickest = [Infinity, quickest[0]];
    }
    quickest[0] = Math.min(delay, quickest[0]);
    const queue = delay - Math.min(...quickest);
    if (queue > QUEUE_BAD) {
      if (++bad < 2) return; // a hiccup in the wifi is no reason
      if (bad === 2) falls++;
      gap = Math.min(Math.max(gap, 33) * 2, queue > 1000 ? GAP_DRAIN : GAP_MAX);
    } else if (queue < QUEUE_GOOD) {
      // Back up again, more carefully for each time it went wrong.
      bad = 0;
      gap = gap > 20 ? Math.min(gap, GAP_MAX) * ([0.85, 0.85][falls] ?? 0.94) : 0;
      if (gap) goodAt = now;
      else if (now - goodAt > 20000) falls = 0;
    }
  };
  return send;
}

// ---------------------------------------------------------------- snapshots, guest side

function cleanPlayers(list) {
  if (!Array.isArray(list)) return;
  list.length = Math.min(list.length, 50); // result lists may include players who have left
  for (const p of list) {
    if (!p || typeof p !== 'object') continue;
    if ('name' in p) p.name = cleanName(p.name);
    if ('char' in p) p.char = cleanChar(p.char);
  }
}

function createReceiver(deliver) {
  let count = 0;
  let base = null;
  let seq = 0;
  let eventId = 0;
  let held = null; // snapshot that overtook a reliable message
  let newest = 0;
  let newestAt = 0;

  const show = (frame) => {
    let snap;
    try {
      const [[top], players, objects] = base.lists.map((rows, i) => applyRows(rows, frame.c[i]));
      snap = { ...top, solids: base.solids, players, objects, events: [] };
    } catch {
      return; // not from our own code
    }
    if (!isSnapshot(snap)) return;
    seq = frame.q;
    for (const entry of Array.isArray(frame.e) ? frame.e : []) {
      if (!Array.isArray(entry) || !(entry[0] > eventId)) continue;
      eventId = entry[0];
      const event = unpackEvent(entry.slice(1));
      if (event && typeof event === 'object') snap.events.push(event);
    }
    if (!frame.p) return deliver(snap);
    cleanPlayers(frame.d?.players);
    deliver({ ...frame.d, [frame.p]: snap });
  };
  const release = () => {
    if (!held || held.r > count) return;
    const frame = held;
    held = null;
    if (frame.r === count) show(frame);
  };

  const receive = (frame) => {
    if (frame.k === 's' && frame.q > newest) {
      newest = frame.q;
      newestAt = Date.now();
    }
    if (frame.k === 'm') {
      count++;
      cleanPlayers(frame.d?.players);
      deliver(frame.d);
      release();
    } else if (frame.k === 't') {
      count++;
      base = Array.isArray(frame.d?.solids) && Array.isArray(frame.d.lists) ? frame.d : null;
      cleanPlayers(base?.lists[1]); // names and characters never change within a baseline
      release();
    } else if (frame.k === 's') {
      if (!Number.isInteger(frame.q) || !Number.isInteger(frame.r) || frame.q <= seq || frame.r < count) return;
      if (frame.r === count) {
        show(frame);
        if (frame.n === 1) {
          count++;
          release();
        }
      } else if (!held || frame.q > held.q) {
        // Keep the sounds of the one it replaces; duplicates are sorted out when shown.
        if (Array.isArray(held?.e) && Array.isArray(frame.e)) frame.e = [...held.e, ...frame.e].slice(-64);
        held = frame;
      }
    }
  };
  receive.seen = () => (newest ? [newest, Math.max(0, Date.now() - newestAt)] : undefined);
  return receive;
}

// ---------------------------------------------------------------- host

// Applies a guest's input history in order, and never lets a quick tap vanish between ticks.
function createInputQueue(apply) {
  let seq = 0;
  let bits = 0;
  let pressedAt = 0;
  let queue = [];
  let timer = 0;
  let stale = false;

  const set = (next) => {
    if (next & ~bits) pressedAt = Date.now();
    if (next === bits) return;
    bits = next;
    apply(fromBits(bits));
  };
  const drain = () => {
    timer = 0;
    while (queue.length) {
      const wait = pressedAt + TAP_HOLD - Date.now();
      if (bits & ~queue[0] && wait > 0 && wait <= TAP_HOLD) {
        timer = setTimeout(drain, wait);
        return;
      }
      set(queue.shift());
    }
  };
  return {
    receive(list) {
      if (!Array.isArray(list) || list.length > 8) return;
      for (const entry of list) {
        if (!Array.isArray(entry) || !Number.isInteger(entry[0]) || !Number.isInteger(entry[1])) return;
        const isNew = entry[0] > seq;
        if (!isNew && !(stale && entry[0] === seq)) continue;
        seq = entry[0];
        stale = false;
        queue.push(entry[1] & 7);
      }
      queue = queue.slice(-16);
      if (!timer) drain();
    },
    letGo(isStale) {
      clearTimeout(timer);
      timer = 0;
      queue = [];
      stale = isStale;
      set(0);
    },
  };
}

// resume: what save() gave before the host's page was reloaded. The room gets the same code, and
// everybody who was in it finds their own seat again.
export async function hostRoom({ onJoin, onLeave, onInput, onStatus, onMessage, resume } = {}) {
  call(onStatus, resume ? 'Åpner rommet igjen …' : 'Åpner rommet …', 'work');

  let peer = null;
  let code = '';
  const start = Date.now();
  for (let tries = 0, failures = 0; !peer; tries++) {
    code = resume ? resume.code : randomCode();
    try {
      peer = await openPeer(PREFIX + code);
    } catch (err) {
      if (err.code === 'collision' && resume) {
        if (Date.now() - start > REOPEN_BUDGET) throw netError('busy');
        await sleep(1500);
        continue;
      }
      if (err.code === 'collision' && tries < 8) continue; // somebody has this code
      if (err.code === 'signal' && failures++ < 1) {
        await sleep(800);
        continue;
      }
      throw err.code === 'collision' ? netError('signal') : err;
    }
  }

  const seats = new Map(); // token -> { id, name, link, lostAt, send, input }; kept so that players can return
  const waiting = new Set(); // connections that have not said hello yet
  const pack = createPacker();
  let nextId = resume?.nextId ?? 2;
  for (const { token, id, name, left } of resume?.seats ?? []) seats.set(token, { id, name, link: null, lostAt: left ? 0 : Date.now() });
  let started = false;
  let toldAt = 0; // when the host last heard about another version
  let closed = false;

  const active = () => [...seats.values()].filter((s) => s.link);
  const seatOf = (id) => active().find((s) => s.id === id);

  function drop(seat, reason, goodbye) {
    const { link, input } = seat;
    if (!link) return;
    seat.link = null;
    seat.lostAt = reason === 'lost' ? Date.now() : 0;
    input.letGo(false);
    link.close(goodbye && { k: 'bye', why: goodbye });
    call(onLeave, seat.id, reason);
  }

  function admit(link, frame) {
    const refuse = (why) => link.close({ k: 'no', why });
    if (frame.v !== VERSION) {
      if (Number.isInteger(frame.v) && Math.abs(Date.now() - toldAt) > 15000) {
        toldAt = Date.now();
        call(onStatus, frame.v > VERSION ? TEXT.oldHost : TEXT.oldGuest, 'warn');
      }
      return refuse('version');
    }
    if (typeof frame.token !== 'string' || !/^[0-9a-f]{32}$/.test(frame.token)) return refuse('refused');

    const name = cleanName(frame.name);
    const held = [...seats.values()].filter((s) => !s.link && Date.now() - s.lostAt < SEAT_HELD).length;
    const isFull = active().length + held >= MAX_PLAYERS - 1;
    let seat = seats.get(frame.token);
    if (!seat && name !== NO_NAME) {
      // The same person in another browser or on another device: hand over the empty seat. A phone that
      // just lost contact gets a while to come back first, as two people may have the same name.
      const old = [...seats].find(([, s]) => !s.link && s.name === name && (isFull || Date.now() - s.lostAt > NAME_WAIT));
      if (old) {
        seat = old[1];
        seats.delete(old[0]);
        seats.set(frame.token, seat);
      }
    }
    const rejoin = !!seat;
    if (!seat && started) return refuse('started');
    if (seat?.link) drop(seat, 'lost', 'taken'); // same player, new connection
    if (rejoin ? active().length >= MAX_PLAYERS - 1 : isFull) return refuse('full');
    if (!seat) {
      seat = { id: `p${nextId++}`, lostAt: 0 };
      seats.set(frame.token, seat);
    }
    seat.name = name;
    seat.link = link;
    seat.send = createSender(link);
    seat.input = createInputQueue((input) => call(onInput, seat.id, input));
    link.seat = seat;
    link.sendReliable(JSON.stringify({ k: 'ok', id: seat.id }));
    // auto: the phone came back by itself, so name and char are the ones it first joined with
    call(onJoin, seat.id, { name, char: cleanChar(frame.char) }, { rejoin, auto: rejoin && frame.auto === 1 });
  }

  function onFrame(frame, link) {
    const seat = link.seat;
    if (!seat) {
      if (frame.k === 'hi' && waiting.delete(link)) admit(link, frame);
      return;
    }
    if (seat.link !== link) return;
    if (frame.k === 'i') {
      seat.input.receive(frame.c);
      seat.send.seen(frame.a);
      if (frame.ask === 1) link.sendFast('{"k":"h"}');
    } else if (frame.k === 'm') {
      call(onMessage, seat.id, frame.d);
    } else if (frame.k === 'bye') {
      drop(seat, frame.why === 'away' ? 'lost' : 'left');
    }
  }

  const onDown = (link) => {
    waiting.delete(link);
    if (link.seat?.link === link) drop(link.seat, 'lost');
  };

  let opening = 0;
  peer.on('connection', (conn) => {
    doubtAt = 0;
    if (closed || conn.serialization !== 'raw' || opening + waiting.size >= OPENING_MAX) return conn.close();
    opening++;
    let done = false;
    const settle = () => {
      if (done) return false;
      done = true;
      opening--;
      clearTimeout(timer);
      return true;
    };
    const timer = setTimeout(() => settle() && conn.close(), DIRECT_TIMEOUT + 3000);
    conn.on('error', () => !conn.open && settle());
    conn.on('open', () => {
      if (!settle()) return;
      if (closed) return conn.close();
      const link = createLink(conn, FROM_GUEST_MAX, onFrame, onDown);
      waiting.add(link);
      setTimeout(() => waiting.delete(link) && link.close(), HELLO_TIMEOUT);
    });
  });

  // The signalling socket dies when the host's phone sleeps or changes network. The game goes on
  // without it, but nobody new can find the room, so it is opened again with the same code.
  let signalTimer = 0;
  let signalTries = 0;
  function reopen(delay) {
    clearTimeout(signalTimer);
    if (closed) return;
    signalTimer = setTimeout(() => {
      if (closed || peer.open) return;
      if (signalTries++ === 1) call(onStatus, 'Nye spillere får ikke koblet seg til akkurat nå. Prøver igjen …', 'warn');
      const wait = Math.min(1000 * 2 ** signalTries, 15000);
      peer.off('disconnected', onSignalLost);
      if (!peer.disconnected) peer.disconnect(); // an attempt that never got an answer
      peer.on('disconnected', onSignalLost);
      peer.reconnect();
      reopen(Math.max(wait, 7000));
    }, delay);
  }
  const onSignalLost = () => reopen(signalTries ? Math.min(1000 * 2 ** signalTries, 15000) : 300);
  peer.on('disconnected', onSignalLost);
  peer.on('open', () => {
    clearTimeout(signalTimer);
    if (signalTries > 1) call(onStatus, 'Rommet er åpent igjen.', 'ok');
    signalTries = 0;
  });
  peer.on('error', () => {}); // everything that matters also shows up as 'disconnected'

  let lastTick = Date.now();
  let lastBeat = 0;
  let doubtAt = 0; // when to replace the signalling socket after a sleep
  function tick() {
    const now = Date.now();
    const gap = now - lastTick;
    lastTick = now;
    if (gap > 3000 || gap < 0) {
      // This phone was asleep, not the others: give them time to be heard.
      for (const seat of active()) seat.link.heard = now;
      signalTries = 0;
      // The signalling socket may look open but be dead. Replace it, unless somebody gets through.
      if (peer.disconnected) reopen(0);
      else doubtAt = now + 2000;
    }
    if (doubtAt && now >= doubtAt) {
      doubtAt = 0;
      if (!opening && !peer.disconnected) peer.disconnect();
    }
    const beat = now - lastBeat >= BEAT_HOST - 50 || now < lastBeat;
    if (beat) lastBeat = now;
    for (const seat of active()) {
      const silent = now - seat.link.heard;
      if (silent > VANISHED) {
        drop(seat, 'lost');
        continue;
      }
      if (silent > INPUT_STALE) seat.input.letGo(true);
      if (beat) seat.link.sendFast('{"k":"h"}');
    }
  }
  const timer = setInterval(tick, 500);
  const onVisible = () => !document.hidden && tick();
  const onOnline = () => {
    signalTries = 0;
    if (!peer.open) reopen(0);
  };
  const onPageHide = (event) => !event.persisted && close('back'); // perhaps only a reload: the guests wait a while
  document.addEventListener('visibilitychange', onVisible);
  addEventListener('online', onOnline);
  addEventListener('pagehide', onPageHide);

  function close(why = 'closed') {
    if (closed) return;
    closed = true;
    clearInterval(timer);
    clearTimeout(signalTimer);
    document.removeEventListener('visibilitychange', onVisible);
    removeEventListener('online', onOnline);
    removeEventListener('pagehide', onPageHide);
    for (const seat of active()) {
      seat.link.close({ k: 'bye', why });
      seat.link = null;
      seat.input.letGo(false);
    }
    for (const link of waiting) link.close({ k: 'no', why: 'refused' });
    waiting.clear();
    peer.disconnect(); // the code is free at once
    setTimeout(() => peer.destroy(), 400);
  }

  call(onStatus, 'Rommet er åpent.', 'ok');
  return {
    code,
    id: HOST_ID,
    // Snapshots are recognised by their shape and may be skipped; all else always arrives.
    broadcast(msg, { reliable = false } = {}) {
      if (closed) return;
      const packed = pack(msg, reliable);
      for (const seat of active()) seat.send(packed);
    },
    send(id, msg, { reliable = false } = {}) {
      if (!closed) seatOf(id)?.send(pack(msg, reliable));
    },
    // pause: the seat is kept, so the same person can come back whenever they like.
    kick(id, { pause = false } = {}) {
      const seat = seatOf(id);
      if (!seat) return;
      if (pause) return drop(seat, 'paused', 'paused');
      for (const [token, s] of seats) if (s === seat) seats.delete(token);
      drop(seat, 'kicked', 'kicked');
    },
    // While true only players who have been in the room before get in.
    setStarted(value) {
      started = !!value;
    },
    // Plain data for hostRoom({ resume }) after a reload.
    save: () => ({ code, nextId, seats: [...seats].map(([token, { id, name, link, lostAt }]) => ({ token, id, name, left: !link && !lostAt })) }),
    close: () => close(),
  };
}

// ---------------------------------------------------------------- guest

// signal: an AbortSignal that stops the attempt at once, so it cannot take the seat of the next one.
export async function joinRoom(code, { name, char } = {}, { onMessage, onStatus, onClose, signal } = {}) {
  code = normalizeCode(code);
  if (!/^[A-Z]{4}$/.test(code)) throw netError('badcode');
  if ([...code].some((c) => !CODE_ALPHABET.includes(c))) throw netError('norom');

  name = cleanName(name);
  char = cleanChar(char);
  const { token, mark } = roomToken(code, name);
  let id = null;
  let peer = null;
  let link = null;
  let greeting = null; // a link that has said hello and not been let in yet
  let closed = false;
  let reconnecting = false;
  let wake = null; // ends the current pause between attempts

  // Input: the last few changes travel together, so one lost packet never loses a jump.
  let bits = 0;
  let inputSeq = 0;
  let history = [[0, 0]];
  let seen = null; // tells the newest snapshot of the current link
  const sendInput = (ask) => link?.sendFast(JSON.stringify({ k: 'i', c: history, a: seen?.(), ask: ask ? 1 : undefined }));
  function setInput(next) {
    if (next === bits) return;
    bits = next;
    history = [...history, [++inputSeq, bits]].slice(-4);
    sendInput();
    setTimeout(sendInput, 40);
    setTimeout(sendInput, 100);
  }

  function dropLink(goodbye) {
    const oldPeer = peer;
    (link ?? greeting)?.close(goodbye && { k: 'bye', why: goodbye });
    link = greeting = null;
    peer = null;
    if (oldPeer) setTimeout(() => oldPeer.destroy(), goodbye ? 400 : 0);
  }

  // One full attempt: signalling, direct connection, hello, welcome.
  async function connect(answerTimeout = ANSWER_FIRST) {
    let conn = null;
    const mine = await openPeer(`snackpark-g-${randomHex(12)}`);
    if (closed) {
      mine.destroy();
      throw netError('closed');
    }
    peer = mine;
    try {
      await new Promise((resolve, reject) => {
        const giveUp = setTimeout(() => reject(netError(answered() ? 'direct' : 'noanswer')), DIRECT_TIMEOUT);
        const noAnswer = setTimeout(() => !answered() && reject(netError('noanswer')), answerTimeout);
        const answered = () => !!conn?.peerConnection?.remoteDescription;
        const stop = (fn) => (value) => {
          clearTimeout(giveUp);
          clearTimeout(noAnswer);
          fn(value);
        };
        resolve = stop(resolve);
        const fail = stop(reject);
        if (!reconnecting) call(onStatus, 'Leter etter rommet …', 'work');
        mine.on('error', (err) => {
          // Late 'peer-unavailable' can come from a leftover candidate; reject after open is a no-op.
          if (err.type === 'peer-unavailable') fail(netError('norom'));
          else if (err.type === 'webrtc') fail(netError('direct'));
          else if (!answered()) fail(netError('signal'));
        });
        conn = mine.connect(PREFIX + code, { serialization: 'raw', reliable: true });
        if (!conn) return fail(netError('signal'));
        conn.on('error', () => fail(netError('direct')));
        conn.on('open', resolve);
        conn.peerConnection.addEventListener('signalingstatechange', () => {
          if (answered() && !reconnecting) call(onStatus, 'Fant rommet. Kobler deg til …', 'work');
        });
      });

      await new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(netError('noanswer')), HELLO_TIMEOUT);
        const receive = createReceiver((msg) => !closed && call(onMessage, msg));
        let welcome = false;
        const fresh = createLink(
          conn,
          FROM_HOST_MAX,
          (frame) => {
            if (closed) return;
            if (welcome) return onFrame(frame, fresh, receive);
            if (frame.k === 'ok' && typeof frame.id === 'string' && /^p\d{1,6}$/.test(frame.id)) {
              welcome = true;
              clearTimeout(timer);
              id = frame.id;
              link = fresh;
              greeting = null;
              seen = receive.seen;
              mark(!document.hidden);
              history = [[++inputSeq, bits]];
              sendInput();
              resolve();
            } else if (frame.k === 'no') {
              clearTimeout(timer);
              reject(netError(FINAL.has(frame.why) ? frame.why : 'refused'));
            }
          },
          () => {
            clearTimeout(timer);
            if (link === fresh) reconnect();
            else reject(netError('direct'));
          },
        );
        greeting = fresh;
        fresh.sendReliable(JSON.stringify({ k: 'hi', v: VERSION, token, name, char, auto: reconnecting ? 1 : 0 }));
      });
      if (closed) throw netError('closed');
    } catch (err) {
      if (peer === mine) dropLink();
      mine.destroy();
      throw err;
    }
  }

  function onFrame(frame, from, receive) {
    if (from !== link) return;
    if (frame.k === 'bye' && frame.why === 'back') reconnect(true);
    else if (frame.k === 'bye') finish(TEXT[frame.why] ? frame.why : 'closed');
    else receive(frame);
  }

  function finish(why) {
    if (closed) return;
    stop();
    call(onClose, TEXT[why], why);
  }

  function stop(goodbye) {
    closed = true;
    clearInterval(timer);
    document.removeEventListener('visibilitychange', onVisibility);
    removeEventListener('online', onOnline);
    removeEventListener('pagehide', onPageHide);
    removeEventListener('pageshow', onPageShow);
    dropLink(goodbye);
    if (id) mark(false);
    wake?.();
  }

  const pause = (ms) =>
    new Promise((resolve) => {
      const t = setTimeout(resolve, ms);
      wake = () => {
        clearTimeout(t);
        resolve();
      };
    });

  // hostLeft: the host's page said that it went away, and a reload brings it back.
  async function reconnect(hostLeft = false) {
    if (closed || reconnecting) return;
    reconnecting = true;
    dropLink();
    if (hostLeft) call(onStatus, 'Verten er borte et øyeblikk …', 'warn', 'host');
    else call(onStatus, 'Mistet kontakten. Kobler til igjen …', 'warn', 'net');
    let wait = 300;
    for (let used = 0; used < (hostLeft ? HOST_GONE : RECONNECT_BUDGET); ) {
      while (document.hidden && !closed) await pause(60000); // no point while nobody is looking
      if (closed) return;
      const start = Date.now();
      try {
        await connect();
        reconnecting = false;
        call(onStatus, 'Du er med igjen!', 'ok');
        return;
      } catch (err) {
        if (closed) return;
        if (FINAL.has(err.code)) return finish(err.code);
      }
      await pause(wait * (0.7 + Math.random() * 0.6)); // so that nine guests do not knock in step
      wait = Math.min(wait * 1.7, used < 60000 ? 4000 : 8000);
      used += Math.min(Math.max(Date.now() - start, 300), 30000);
    }
    finish(hostLeft ? 'gone' : 'lost');
  }

  let lastTick = Date.now();
  let hiddenSince = 0;
  let markedAt = 0;
  function tick() {
    const now = Date.now();
    const gap = now - lastTick;
    lastTick = now;
    if (!link) return;
    if (!document.hidden && Math.abs(now - markedAt) > 1000) {
      markedAt = now;
      mark(true);
    }
    if (document.hidden && hiddenSince && now - hiddenSince > HIDDEN_AWAY) {
      // Others should not have to wait for somebody who is reading messages.
      dropLink('away');
      reconnect();
      return;
    }
    // After sleep, give a host that is still there a short chance to say so.
    if (gap > 3000 || gap < 0) link.heard = now - HOST_SILENT + 2000;
    const silent = now - link.heard;
    if (silent > HOST_SILENT) reconnect();
    else sendInput(silent > 1500 || gap > 3000);
  }
  const timer = setInterval(tick, BEAT_GUEST);
  function onVisibility() {
    if (document.hidden) {
      hiddenSince = Date.now();
      setInput(0);
      if (id) mark(false);
      return;
    }
    hiddenSince = 0;
    wake?.();
    tick();
  }
  const onOnline = () => wake?.();
  const onPageHide = () => {
    dropLink('left');
    if (id) mark(false);
  };
  const onPageShow = (event) => event.persisted && reconnect(); // back button brought the page back
  document.addEventListener('visibilitychange', onVisibility);
  addEventListener('online', onOnline);
  addEventListener('pagehide', onPageHide);
  addEventListener('pageshow', onPageShow);

  const aborted = new Promise((_, reject) => {
    const abort = () => {
      if (!closed) stop('left');
      reject(netError('closed'));
    };
    if (signal?.aborted) abort();
    else signal?.addEventListener('abort', abort);
  });
  aborted.catch(() => {}); // it may also be aborted later, when nobody waits for it

  async function firstConnect() {
    const tried = new Set();
    for (;;) {
      try {
        return await connect(tried.has('noanswer') ? ANSWER_TIMEOUT : ANSWER_FIRST);
      } catch (err) {
        // A hiccup in the signalling service and a lost answer are worth one more try each.
        if (closed || tried.has(err.code) || !['signal', 'noanswer'].includes(err.code)) throw err;
        tried.add(err.code);
        if (err.code === 'signal') await sleep(800);
        if (closed) throw err;
      }
    }
  }

  call(onStatus, 'Kobler til …', 'work');
  try {
    await Promise.race([aborted, firstConnect()]);
  } catch (err) {
    if (!closed) stop();
    throw err;
  }
  call(onStatus, 'Du er med!', 'ok');

  return {
    get id() {
      return id;
    },
    // Input may be sent bare ({left,right,jump}) or as { input: {...} }; every frame is fine.
    send(msg) {
      if (closed || !msg || typeof msg !== 'object') return;
      const input = msg.input && typeof msg.input === 'object' ? msg.input : msg;
      if ('left' in input || 'right' in input || 'jump' in input) setInput(document.hidden ? 0 : toBits(input));
      else link?.sendReliable(JSON.stringify({ k: 'm', d: msg }));
    },
    close() {
      if (!closed) stop('left');
    },
  };
}
