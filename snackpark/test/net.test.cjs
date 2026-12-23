// Runs js/net.js in real Chromium pages against a local PeerServer.
//   SNACK_TEST_MODULES=<folder with node_modules/peer> node snackpark/test/net.test.cjs [filter]
// The filter is part of a test name; "-ti:" leaves out the ones with ten players in a real game.
// Those run one at a time after the others, and their numbers are only fair on an idle machine.
const http = require('http');
const net = require('net');
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const { chromium } = require('playwright');
const { PeerServer } = require(
  require.resolve('peer', { paths: [process.env.SNACK_TEST_MODULES || process.cwd(), __dirname] }),
);

const ROOT = path.join(__dirname, '..');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const outside = new Set(); // hosts other than this machine that a page asked for
let browser;
const browsers = []; // extra ones, closed after each big test
let web;
let peerPort;

const startPeerServer = (port = 0) =>
  new Promise((resolve) => {
    const app = PeerServer({ port, path: '/', host: '127.0.0.1' }, (server) => {
      const sockets = new Set();
      server.on('connection', (s) => sockets.add(s.on('close', () => sockets.delete(s))));
      const stop = () =>
        new Promise((done) => {
          server.close(done);
          for (const s of sockets) s.destroy();
        });
      resolve({ port: server.address().port, stop });
    });
    app.on('error', () => {});
  });

function startWeb() {
  const server = http.createServer((req, res) => {
    const name = new URL(req.url, 'http://x').pathname;
    if (name === '/') {
      res.setHeader('content-type', 'text/html; charset=utf-8');
      return res.end('<!doctype html><title>net</title><script type="module">window.net = await import("./js/net.js");</script>');
    }
    const file = path.join(ROOT, path.normalize(name));
    if (!file.startsWith(ROOT) || !fs.existsSync(file)) return res.writeHead(404).end();
    res.setHeader('content-type', 'text/javascript; charset=utf-8');
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((r) => server.listen(0, '127.0.0.1', () => r(server)));
}

async function open(port = peerPort, init, from = browser) {
  const context = await from.newContext();
  const page = await context.newPage();
  page.on('request', (r) => {
    const h = new URL(r.url()).hostname;
    if (h !== '127.0.0.1') outside.add(h);
  });
  page.on('websocket', (w) => {
    const h = new URL(w.url()).hostname;
    if (h !== '127.0.0.1') outside.add(h);
  });
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(String(e)));
  if (init) await page.addInitScript(init);
  await page.goto(`http://127.0.0.1:${web.address().port}/?peer=127.0.0.1:${port}`);
  await page.waitForFunction(() => window.net);
  return page;
}

async function host(page) {
  return page.evaluate(async () => {
    const log = (window.log = []);
    window.inputs = {};
    window.history_ = [];
    window.room = await net.hostRoom({
      onJoin: (id, who, extra) => log.push(['join', id, who, extra]),
      onLeave: (id, why) => log.push(['leave', id, why]),
      onInput: (id, input) => {
        inputs[id] = input;
        history_.push([id, input, performance.now()]);
      },
      onStatus: (t) => log.push(['status', t]),
      onMessage: (id, m) => log.push(['message', id, m]),
    });
    return room.code;
  });
}

async function join(page, code, name = 'Kari', char = 1) {
  return page.evaluate(
    async ([code, name, char]) => {
      window.msgs = [];
      window.statuses = [];
      window.closedWith = null;
      const t = performance.now();
      try {
        window.me = await net.joinRoom(code, { name, char }, {
          onMessage: (m) => msgs.push(m),
          onStatus: (s) => statuses.push(s),
          onClose: (s) => (closedWith = s),
        });
        return { id: me.id, ms: Math.round(performance.now() - t) };
      } catch (err) {
        return { error: err.message, code: err.code, ms: Math.round(performance.now() - t) };
      }
    },
    [code, name, char],
  );
}

const log = (page, kind) => page.evaluate((k) => window.log.filter((e) => e[0] === k), kind);
const until = (page, fn, arg, timeout = 15000) => page.waitForFunction(fn, arg, { timeout, polling: 30 });
// Blocks the page's script completely, like a sleeping phone.
const freeze = (page, ms) => page.evaluate((ms) => void setTimeout(() => { const t = Date.now(); while (Date.now() - t < ms); }, 0), ms);

// Streams snapshots like the game does.
const stream = (page, hz = 30, fill = 0) =>
  page.evaluate(
    ([hz, fill]) => {
      let tick = 0;
      window.eventsSent = 0;
      const solids = Array.from({ length: 60 }, (_, i) => ({ x: i * 40, y: 400, w: 40, h: 40, kind: 'ground' }));
      window.snap = () => ({
        tick: ++tick, level: 0, status: 'playing', solids, sent: Date.now(), fill: String(tick % 10).repeat(fill),
        players: [{ id: 'p1', name: 'Vert', char: 0, x: tick, y: 1 }], objects: [], key: null,
        events: tick % 5 ? [] : [{ type: 'jump', x: ++eventsSent, y: 0 }],
      });
      window.streaming = setInterval(() => room.broadcast({ type: 'snap', s: snap() }), 1000 / hz);
    },
    [hz, fill],
  );

// Ten in a real game: the host runs sim.js at 60 Hz and sends 30 snapshots a second, while all press
// buttons at random. The host has a browser of its own, so that its processor use can be measured.
async function bigGame(level = 4) {
  const own = await chromium.launch();
  browsers.push(own);
  const h = await open(peerPort, () => {
    const Real = RTCPeerConnection;
    window.pcs = [];
    window.RTCPeerConnection = class extends Real {
      constructor(...args) {
        super(...args);
        pcs.push(this);
      }
    };
  }, own);
  h.browserProcess = await own.newBrowserCDPSession();
  h.cdp = await h.context().newCDPSession(h);
  await h.cdp.send('Performance.enable');
  const code = await h.evaluate(async (level) => {
    const sim = await import('./js/sim.js');
    const log = (window.log = []);
    const inputs = (window.inputs = {});
    window.state = null;
    window.deathsOf = {};
    window.lobby = [{ id: 'p1', name: 'Verten', char: 0 }];
    window.message = (type) => ({ type, s: { ...sim.snapshot(state), sent: Date.now() } });
    window.room = await net.hostRoom({
      onJoin(id, who, extra) {
        log.push(['join', id, who, extra]);
        if (!state) return lobby.push({ id, ...who });
        sim.addPlayer(state, { id, ...who, deaths: (extra.rejoin && deathsOf[id]) || 0 });
        room.send(id, message('start'));
      },
      onLeave(id, why) {
        log.push(['leave', id, why]);
        delete inputs[id];
        deathsOf[id] = state.players.find((p) => p.id === id).deaths;
        sim.removePlayer(state, id);
      },
      onInput: (id, input) => (inputs[id] = input),
    });
    window.start = () => {
      state = sim.createState(level, lobby);
      room.broadcast(message('start'));
      let last = performance.now();
      let ticks = 0;
      let events = [];
      window.running = true;
      setInterval(() => {
        const now = performance.now();
        for (last = Math.max(last, now - 250); now - last >= 1000 / 60; last += 1000 / 60) {
          if (!running) continue;
          if (ticks % 25 === 0) inputs.p1 = { left: Math.random() < 0.4, right: Math.random() < 0.6, jump: Math.random() < 0.5 };
          sim.step(state, inputs);
          events.push(...state.events);
          if (++ticks % 2) continue;
          const m = message('snap');
          m.s.events = events;
          events = [];
          room.broadcast(m);
        }
      }, 8);
    };
    return room.code;
  }, level);
  const guests = await Promise.all(Array.from({ length: 9 }, () => open()));
  const slow = await guests[4].context().newCDPSession(guests[4]);
  await slow.send('Network.enable');
  const line = (bytes, latency, packetLoss = 0) => slow.send('Network.emulateNetworkConditions', {
    offline: false, latency, downloadThroughput: bytes, uploadThroughput: bytes, packetLoss, packetQueueLength: 20,
  });
  await line(5e6, 1);
  const joined = await Promise.all(guests.map((g, i) => join(g, code, `Navn${i}`, i)));
  assert.ok(joined.every((j) => j.id), JSON.stringify(joined));
  await h.evaluate(() => start());
  await Promise.all(guests.map((g) => g.evaluate(() => {
    window.playing = true;
    setInterval(() => playing && me.send({ left: Math.random() < 0.4, right: Math.random() < 0.6, jump: Math.random() < 0.5 }), 400);
  })));
  return { h, code, guests, joined, slow, line }; // guest 4 has a line that can be made slow
}

async function measure({ h, guests }, ms) {
  const read = async () => {
    const net = await h.evaluate(async () => {
      const sum = { sent: 0, received: 0, packets: 0 };
      for (const pc of pcs) {
        if (pc.connectionState === 'closed') continue;
        for (const s of (await pc.getStats()).values()) {
          if (s.type !== 'transport') continue;
          // 28 bytes of IP and UDP headers per packet are not in the browser's own count
          sum.sent += s.bytesSent + 28 * s.packetsSent;
          sum.received += s.bytesReceived + 28 * s.packetsReceived;
          sum.packets += s.packetsSent;
        }
      }
      return sum;
    });
    const { processInfo } = await h.browserProcess.send('SystemInfo.getProcessInfo');
    const { metrics } = await h.cdp.send('Performance.getMetrics');
    return {
      ...net,
      at: performance.now(),
      cpu: processInfo.reduce((a, p) => a + p.cpuTime, 0),
      page: metrics.find((m) => m.name === 'TaskDuration').value,
    };
  };
  await Promise.all(guests.map((g) => g.evaluate(() => {
    window.seen = [];
    msgs.length = 0;
    msgs.push = (m) => seen.push([Date.now() - (m.s?.sent ?? 0), performance.now(), (msgs[0] = m) && 0]);
  })));
  const from = await read();
  await sleep(ms);
  const to = await read();
  const per = await Promise.all(guests.map((g) => g.evaluate((ms) => {
    const list = seen.splice(0);
    const ages = list.map((e) => e[0]).sort((a, b) => a - b);
    const gaps = list.slice(1).map((e, i) => e[1] - list[i][1]);
    return { hz: Math.round(list.length / ms * 10000) / 10, age95: ages[Math.floor(ages.length * 0.95)], gap: Math.round(Math.max(0, ...gaps)) };
  }, ms)));
  const s = (to.at - from.at) / 1000;
  return {
    guests: per,
    upload: Math.round((to.sent - from.sent) / s / 1000),
    download: Math.round((to.received - from.received) / s / 1000),
    packets: Math.round((to.packets - from.packets) / s),
    cpu: Math.round((to.cpu - from.cpu) / s * 100),
    page: Math.round((to.page - from.page) / s * 100),
  };
}

// What a guest is supposed to see of a snapshot: numbers with two decimals.
const rounded = (o) => JSON.parse(JSON.stringify(o, (_, v) => (typeof v === 'number' ? Math.round(v * 100) / 100 : v)));

// Stops the game, and checks that all nine see exactly what the host has.
async function everyoneAgrees({ h, guests }) {
  await h.evaluate(() => {
    running = false;
    room.broadcast(message('snap')); // it may have stopped at a tick that was not going to be sent
  });
  await sleep(700);
  const strip = ({ events, sent, ...rest }) => rest;
  const truth = rounded(strip(await h.evaluate(() => message('').s)));
  for (const g of guests) {
    const s = await g.evaluate(() => (msgs.at ? msgs.at(-1) : msgs[0]).s);
    assert.deepStrictEqual(strip(s), truth);
  }
  await h.evaluate(() => (running = true));
  assert.ok(Number.isInteger(truth.deathsTotal) && truth.players.every((p) => Number.isInteger(p.deaths)), 'dødsfall mangler');
  return truth.deathsTotal;
}

const tests = {
  async 'bilder pakkes ut likt på alle brett med ti'() {
    const own = (name) => import(require('url').pathToFileURL(path.join(ROOT, 'js', name)).href);
    const [sim, { LEVELS }] = [await own('sim.js'), await own('levels.js')];
    const source = fs.readFileSync(path.join(ROOT, 'js/net.js'), 'utf8') + '\nexport { createPacker, createSender, createReceiver };';
    const inner = await import(`data:text/javascript,${encodeURIComponent(source)}`);
    let seed = 7;
    const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    const sizes = [];
    const ten = Array.from({ length: 10 }, (_, i) => ({ id: `p${i + 1}`, name: `Navn Navnesen${i}`.slice(0, 14), char: i + 2 }));
    for (let level = 0; level < LEVELS.length; level++) {
      const state = sim.createState(level, ten);
      const pack = inner.createPacker();
      let got;
      let heard = [];
      let sent = [];
      const receive = inner.createReceiver((m) => { got = m.s; heard.push(...m.s.events); });
      const fast = [];
      const send = inner.createSender({
        open: true, fastOk: true, buffered: () => 0, fastReady: () => true, fastBuffered: () => 0,
        sendReliable: (t) => receive(JSON.parse(t)),
        sendFast: (t) => fast.push(t.length) && random() > 0.2 && receive(JSON.parse(t)), // every fifth is lost
      });
      const inputs = {};
      let events = [];
      for (let t = 1; t <= 3000; t++) {
        for (const p of ten) if (random() < 0.04) inputs[p.id] = { left: random() < 0.3, right: random() < 0.7, jump: random() < 0.5 };
        if (t === 1000) sim.removePlayer(state, 'p4');
        if (t === 1500) sim.addPlayer(state, { ...ten[3], deaths: 7 });
        sim.step(state, inputs);
        events.push(...state.events);
        if (t % 2) continue;
        const { events: _, ...snap } = sim.snapshot(state);
        sent.push(...events);
        send(pack({ type: 'snap', s: { ...snap, events } }));
        events = [];
        if (got.tick !== snap.tick) continue; // that one was lost
        const { events: __, ...seen } = got;
        assert.deepStrictEqual(seen, rounded(snap));
      }
      assert.ok(heard.length >= sent.length * 0.97, `${heard.length} av ${sent.length} hendelser`);
      sizes.push(Math.round(fast.reduce((a, b) => a + b, 0) / fast.length), Math.max(...fast));
      assert.ok(sizes.at(-1) < 1100, `${sizes.at(-1)} tegn får ikke plass i én nettverkspakke`);
    }
    return `tegn per bilde, snitt/største for hvert brett: ${sizes.map((n, i) => n + (i % 2 ? '  ' : '/')).join('')}`;
  },

  // Verden 2 slik den faktisk går: hele verten, med årsaker og høyttaler, pakket, delvis mistet og pakket ut igjen
  async 'verden 2 fra verten til gjesten, med tap underveis'() {
    const own = (name) => import(require('url').pathToFileURL(path.join(ROOT, 'js', name)).href);
    const [{ createHost }, { LEVELS }] = [await own('host.js'), await own('levels.js')];
    const source = fs.readFileSync(path.join(ROOT, 'js/net.js'), 'utf8') + '\nexport { createPacker, createSender, createReceiver };';
    const inner = await import(`data:text/javascript,${encodeURIComponent(source)}`);
    let seed = 11;
    const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    const said = [];
    for (let level = LEVELS.findIndex((L) => L.hard); LEVELS[level]?.hard; level++) {
      const pack = inner.createPacker();
      const fast = [];
      const heard = [];
      let got = null;
      let room = null;
      const receive = inner.createReceiver((m) => {
        if (m.type === 'room') room = m;
        if (m.type === 'snap') { got = m.s; heard.push(...m.s.events.filter((e) => e.type === 'say').map((e) => e.text)); }
      });
      const send = inner.createSender({
        open: true, fastOk: true, buffered: () => 0, fastReady: () => true, fastBuffered: () => 0,
        sendReliable: (t) => receive(JSON.parse(t)),
        sendFast: (t) => fast.push(Buffer.byteLength(t)) && random() > 0.1 && receive(JSON.parse(t)),
      });
      const host = createHost({ name: 'Tante Tone Bjørg', char: 0 }, { onRoom() {} });
      host.attach({ broadcast: (m) => send(pack(m)), send: (id, m) => send(pack(m)), save: () => ({}) });
      for (let i = 2; i <= 10; i++) host.onJoin(`p${i}`, { name: `Svigerinne nr ${i}`, char: i });
      host.start(level);
      const spoken = [];
      let now = 0;
      let compared = 0;
      for (let t = 1; t <= 4000; t++) {
        for (let i = 1; i <= 10; i++) if (random() < 0.04) {
          const input = { left: random() < 0.25, right: random() < 0.75, jump: random() < 0.5 };
          if (i > 1) host.onInput(`p${i}`, input); else host.input(input);
        }
        const out = host.frame(now += 1000 / 60);
        spoken.push(...out.events.filter((e) => e.type === 'say').map((e) => e.text));
        if (got?.tick !== host.view.tick) continue;
        compared++;
        assert.deepStrictEqual({ ...got, events: 0 }, { ...rounded(host.view), events: 0 });
      }
      assert.ok(compared > 1000, `${compared}`);
      assert.ok(spoken.length > 3 && heard.length >= spoken.length - 1 && heard.every((t) => spoken.includes(t)), `${heard.length} av ${spoken.length} linjer`);
      assert.ok(room.players.length === 10 && room.players.every((p) => p.by));
      const most = Math.max(...fast);
      said.push(`${level + 1}: ${Math.round(fast.reduce((a, b) => a + b, 0) / fast.length)}/${most}`);
      assert.ok(most < 1180, `brett ${level + 1}: ${most} byte får ikke plass i én nettverkspakke`);
    }
    return `byte per bilde med ti, snitt/største: ${said.join('  ')}`;
  },

  // Verden 3 har mange ting med eier, og lykter som blir stående tent. Da er bildet snart langt fra det første, og alt måtte sendes hver gang.
  async 'verden 3 får plass i én nettverkspakke, også langt ut i brettet'() {
    const own = (name) => import(require('url').pathToFileURL(path.join(ROOT, 'js', name)).href);
    const [{ createHost }, { LEVELS }] = [await own('host.js'), await own('levels.js')];
    const source = fs.readFileSync(path.join(ROOT, 'js/net.js'), 'utf8') + '\nexport { createPacker, createSender, createReceiver };';
    const inner = await import(`data:text/javascript,${encodeURIComponent(source)}`);
    let seed = 5;
    const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    const said = [];
    for (let level = LEVELS.findIndex((L) => L.market); LEVELS[level]?.market; level++) {
      const pack = inner.createPacker(), fast = [];
      let got = null, whole = 0;
      const receive = inner.createReceiver((m) => { if (m.type === 'snap') got = m.s; });
      const send = inner.createSender({
        open: true, fastOk: true, buffered: () => 0, fastReady: () => true, fastBuffered: () => 0,
        sendReliable: (t) => { if (t.startsWith('{"k":"t"')) whole++; receive(JSON.parse(t)); },
        sendFast: (t) => fast.push(Buffer.byteLength(t)) && random() > 0.1 && receive(JSON.parse(t)),
      });
      const host = createHost({ name: 'Tante Tone Bjørg', char: 0 }, { onRoom() {} });
      host.attach({ broadcast: (m) => send(pack(m)), send: (id, m) => send(pack(m)), save: () => ({}) });
      for (let i = 2; i <= 10; i++) host.onJoin(`p${i}`, { name: `Svigerinne nr ${i}`, char: i });
      host.start(level);
      let now = 0, compared = 0;
      for (let t = 1; t <= 6000 && host.room.phase === 'play'; t++) {
        for (let i = 1; i <= 10; i++) if (random() < 0.04) {
          const input = { left: random() < 0.25, right: random() < 0.75, jump: random() < 0.5 };
          if (i > 1) host.onInput(`p${i}`, input); else host.input(input);
        }
        const s = host.state, c = s.cps[Math.min(s.cps.length - 1, Math.floor(t / 550))]; // gruppa flyttes framover, og lyktene bak den er tent
        if (t % 550 === 0 && !s.objects.some((o) => o.type === 'ride')) for (const p of s.players) if (!p.fly) { p.x = c.x; p.y = c.y; p.vx = p.vy = 0; }
        for (const o of s.objects) if (o.type === 'button' && o.def.latch && o.x < c.x - 300) o.on = o.latched = true;
        host.frame(now += 1000 / 60);
        if (got?.tick !== host.view.tick) continue;
        compared++;
        assert.deepStrictEqual({ ...got, events: 0 }, { ...rounded(host.view), events: 0 });
      }
      assert.ok(compared > 1000, `${compared}`);
      const mean = Math.round(fast.reduce((a, b) => a + b, 0) / fast.length), big = fast.filter((b) => b >= 1180).length / fast.length;
      said.push(`${level + 1}: ${mean}/${Math.max(...fast)}`);
      assert.ok(big < 0.02 && mean < 1000, `brett ${level + 1}: ${(big * 100).toFixed(1)} % av bildene får ikke plass i én nettverkspakke (snitt ${mean})`);
      assert.ok(whole < 2 + 6000 / 240, `brett ${level + 1}: hele bildet sendt ${whole} ganger`);
    }
    return `byte per bilde med ti, snitt/største: ${said.join('  ')}`;
  },

  // Alle filene hentes med samme nummer, så ingen får noen gamle og noen nye
  async 'utgaven står likt alle steder'() {
    const { VERSION } = await import(require('url').pathToFileURL(path.join(ROOT, 'js/net.js')).href);
    const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    const map = JSON.parse(/<script type="importmap">([^]*?)<\/script>/.exec(html)[1]).imports;
    const files = (dir) => fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(`${dir}/${f.name}`) : f.name.endsWith('.js') ? [`${dir}/${f.name}`] : []));
    const missing = files('js').filter((f) => f !== 'js/boot.js' && f !== 'js/main.js' && map[`./${f}`] !== `./${f}?v=${VERSION}`);
    assert.deepStrictEqual(missing, [], 'disse mangler eller har feil nummer i index.html');
    assert.deepStrictEqual(Object.keys(map).filter((k) => !fs.existsSync(path.join(ROOT, k))), [], 'disse finnes ikke');
    const links = [...html.matchAll(/(?:href|src)="((?:js|css)\/[^"]+)"/g)].map((m) => m[1]);
    assert.ok(links.length > 5 && links.every((l) => l.endsWith(`?v=${VERSION}`)), links.join());
    assert.ok(html.indexOf('importmap"') < html.indexOf('modulepreload'), 'kartet må stå først');
    return `utgave ${VERSION}, ${Object.keys(map).length} filer`;
  },

  // En fane som har stått åpen siden forrige utgave
  async 'gammel og ny utgave får klar beskjed'() {
    const old = async () => {
      const p = await open();
      await p.context().route('**/js/net.js', async (r) => r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(path.join(ROOT, 'js/net.js'), 'utf8').replace(/(export const VERSION = )(\d+)/, (_, a, n) => a + (n - 1)) }));
      await p.reload();
      await p.waitForFunction(() => window.net);
      return p;
    };
    const h = await open();
    const code = await host(h);
    const guest = await old();
    const r = await join(guest, code);
    assert.strictEqual(r.code, 'version', JSON.stringify(r));
    assert.match(r.error, /Last siden på nytt/);
    assert.match((await log(h, 'status')).at(-1)[1], /gammel utgave.*laste siden på nytt/);
    assert.strictEqual((await join(guest, code)).code, 'version');
    assert.strictEqual((await log(h, 'status')).filter((e) => /gammel utgave/.test(e[1])).length, 1, 'verten skal ikke mases på');
    assert.strictEqual((await log(h, 'join')).length, 0);
    const oldHost = await old();
    const code2 = await host(oldHost);
    assert.strictEqual((await join(await open(), code2)).code, 'version');
    assert.match((await log(oldHost, 'status')).at(-1)[1], /ny utgave/);
    return r.error;
  },

  async 'samme snack etter lukket fane og på annen maskin, men ikke for naboen'() {
    const h = await open();
    const code = await host(h);
    const first = await open();
    const context = first.context();
    const tab = async () => {
      const p = await context.newPage();
      await p.goto(first.url());
      await p.waitForFunction(() => window.net);
      return p;
    };
    const { id } = await join(first, code, 'Ola', 5);
    // two people side by side at the same computer get a snack each, whatever they are called
    const side = await tab();
    const other = await join(side, code, 'Ola', 6);
    assert.ok(other.id && other.id !== id, JSON.stringify(other));
    await side.evaluate(() => me.close());
    await until(h, () => log.filter((e) => e[0] === 'leave').length === 1);
    // closed tab, link opened again: same snack
    await first.close({ runBeforeUnload: false });
    await until(h, () => log.filter((e) => e[0] === 'leave').length === 2);
    const again = await tab();
    const back = await join(again, code, 'Ola', 7);
    assert.ok([id, other.id].includes(back.id), JSON.stringify(back));
    const last = (await log(h, 'join')).at(-1);
    assert.deepStrictEqual(last.slice(2), [{ name: 'Ola', char: 7 }, { rejoin: true, auto: false }]);
    // another device with the same name takes over the seat only when it is empty
    await h.evaluate(() => room.setStarted(true));
    const pc = await open();
    const spare = await join(pc, code, 'Ola', 5); // the other empty seat with this name
    assert.ok(spare.id && spare.id !== back.id, JSON.stringify(spare));
    const third = await open();
    assert.strictEqual((await join(third, code, 'Ola', 5)).code, 'started');
    assert.strictEqual((await join(third, code, 'Per', 5)).code, 'started');
    await again.evaluate(() => me.close());
    await until(h, () => log.filter((e) => e[0] === 'leave').length === 3);
    assert.strictEqual((await join(third, code, 'Ola', 5)).id, back.id);
    assert.deepStrictEqual(h.errors, []);
  },

  async 'fullt rom, meldinger, bilder, knapper, spark og stenging'() {
    const h = await open();
    const code = await host(h);
    assert.match(code, /^[BCDFGHJKLMNPRSTVXZ]{4}$/);
    // ten knock at the same moment: nine get in, one is told that the room is full
    const ten = await Promise.all(Array.from({ length: 10 }, () => open()));
    const names = ['  Kari\n\u202e<b>Nordmann</b> er lang ', '', 'Åse 🍡', 'D', 'E', 'F', 'G', 'H', 'I', 'J'];
    const chars = [3, 99, 11, -1, '2', 12, 9, 10, 1.5, 7];
    const answers = await Promise.all(ten.map((p, i) => join(p, i === 1 ? ` ${code.toLowerCase()} ` : code, names[i], chars[i])));
    const refused = answers.findIndex((j) => j.error);
    assert.strictEqual(answers.filter((j) => j.id).length, 9, JSON.stringify(answers));
    assert.strictEqual(answers[refused].code, 'full');
    assert.match(answers[refused].error, /ti spillere/);
    const outsider = ten[refused];
    const guests = ten.filter((p) => p !== outsider);
    const joined = answers.filter((j) => j.id);
    assert.deepStrictEqual(new Set(joined.map((j) => j.id)), new Set([2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => `p${n}`)));
    const who = Object.fromEntries((await log(h, 'join')).map((e) => [e[1], e[2]]));
    assert.strictEqual(Object.keys(who).length, 9);
    answers.forEach((j, i) => {
      if (i === refused) return;
      assert.deepStrictEqual(who[j.id], {
        name: ['Kari bNordmann', 'Spiller'][i] ?? names[i],
        char: [3, 0, 11, 0, 0, 0, 9, 10, 0, 7][i],
      });
    });
    const eleventh = await join(await open(), code);
    assert.strictEqual(eleventh.code, 'full', JSON.stringify(eleventh));

    // lobby message, then a stream, then "won" as the very last snapshot, then a lobby message
    await h.evaluate(() => { for (let i = 0; i < 50; i++) room.broadcast({ type: 'lobby', i }); });
    await stream(h);
    await sleep(2000);
    await h.evaluate(() => {
      clearInterval(streaming);
      room.broadcast({ type: 'snap', s: { ...snap(), status: 'won' } });
      room.broadcast({ type: 'lobby', i: 'etter' });
    });
    await sleep(500);
    const sent = await h.evaluate(() => snap().tick - 1);
    for (const p of guests) {
      const got = await p.evaluate(() => ({
        lobby: msgs.filter((m) => m.type === 'lobby').map((m) => m.i),
        ticks: msgs.filter((m) => m.s).map((m) => m.s.tick),
        events: msgs.filter((m) => m.s).flatMap((m) => m.s.events.map((e) => e.x)),
        last2: msgs.slice(-2).map((m) => m.s?.status ?? m.i),
        solids: msgs.filter((m) => m.s).every((m) => m.s.solids.length === 60 && m.s.solids[59].x === 2360),
        sameSolids: new Set(msgs.filter((m) => m.s).map((m) => m.s.solids)).size,
      }));
      assert.deepStrictEqual(got.lobby, [...Array(50).keys(), 'etter']);
      assert.deepStrictEqual(got.ticks, [...got.ticks].sort((a, b) => a - b));
      assert.ok(got.ticks.length > sent * 0.9, `fikk ${got.ticks.length} av ${sent}`);
      assert.deepStrictEqual(got.last2, ['won', 'etter']);
      assert.ok(got.solids && got.sameSolids === 1);
      assert.deepStrictEqual(got.events, [...Array(got.events.length).keys()].map((i) => i + 1));
    }

    // buttons: every change arrives, and a tap within one tick is still seen as a press
    const id0 = joined[0].id;
    await h.evaluate(() => (history_.length = 0));
    await guests[0].evaluate(() => {
      me.send({ left: false, right: 'ja', jump: 1 }); // not booleans: ignored
      me.send({ left: true, right: false, jump: false });
      me.send({ type: 'input', input: { left: true, right: false, jump: true } });
      me.send({ left: true, right: false, jump: false });
      me.send({ type: 'char', char: 4 });
    });
    await sleep(400);
    const inputs = (await h.evaluate(() => history_)).filter((e) => e[0] === id0);
    assert.deepStrictEqual(inputs.map((e) => e[1]), [
      { left: true, right: false, jump: false },
      { left: true, right: false, jump: true },
      { left: true, right: false, jump: false },
    ]);
    assert.ok(inputs[2][2] - inputs[1][2] >= 30, 'trykket ble for kort');
    assert.deepStrictEqual((await log(h, 'message'))[0], ['message', id0, { type: 'char', char: 4 }]);

    // one leaves, one is kicked, a new one fits, the host closes
    await guests[4].evaluate(() => me.close());
    await h.evaluate((id) => room.kick(id), joined[3].id);
    await until(guests[3], () => closedWith);
    assert.match(await guests[3].evaluate(() => closedWith), /tok deg ut/);
    await until(h, () => log.filter((e) => e[0] === 'leave').length === 2);
    assert.deepStrictEqual((await log(h, 'leave')).map((e) => e[2]).sort(), ['kicked', 'left']);
    assert.strictEqual(await guests[4].evaluate(() => closedWith), null);
    assert.ok((await join(outsider, code)).id);
    await h.evaluate(() => room.close());
    for (const p of [guests[0], guests[1], guests[2], guests[8], outsider]) {
      await until(p, () => closedWith, null, 3000);
      assert.match(await p.evaluate(() => closedWith), /lukket rommet/);
    }
    const again = await join(guests[0], code);
    assert.strictEqual(again.code, 'norom', JSON.stringify(again));
    for (const p of [h, ...ten]) assert.deepStrictEqual(p.errors, []);
    return `blir med på ${Math.min(...joined.map((j) => j.ms))}-${Math.max(...joined.map((j) => j.ms))} ms`;
  },

  async 'feil kode'() {
    const p = await open();
    assert.strictEqual((await join(p, 'AB')).code, 'badcode');
    assert.strictEqual((await join(p, 'AEIO')).code, 'norom');
    const r = await join(p, 'ZZZZ');
    assert.strictEqual(r.code, 'norom', JSON.stringify(r));
    return `${r.ms} ms: ${r.error}`;
  },

  async 'ikke på nett, og tjenesten nede'() {
    const p = await open(1); // nothing listens there
    const down = await join(p, 'BCDF');
    assert.strictEqual(down.code, 'signal', JSON.stringify(down));
    const hostError = await p.evaluate(() => net.hostRoom({}).catch((e) => e.code));
    assert.strictEqual(hostError, 'signal');
    await p.context().setOffline(true);
    assert.strictEqual((await join(p, 'BCDF')).code, 'offline');
    return down.error;
  },

  async 'tjenesten svarer aldri'() {
    const sockets = [];
    const silent = net.createServer((s) => sockets.push(s.on('error', () => {}))).listen(0, '127.0.0.1');
    await new Promise((r) => silent.on('listening', r));
    const p = await open(silent.address().port);
    const r = await join(p, 'BCDF');
    sockets.forEach((s) => s.destroy());
    silent.close();
    assert.strictEqual(r.code, 'signal', JSON.stringify(r));
    return `${r.ms} ms`;
  },

  async 'direkte kontakt er umulig'() {
    const h = await open();
    const code = await host(h);
    const p = await open(peerPort, () => {
      RTCPeerConnection.prototype.addIceCandidate = async () => {};
      const set = RTCPeerConnection.prototype.setRemoteDescription;
      RTCPeerConnection.prototype.setRemoteDescription = function (d) {
        return set.call(this, { type: d.type, sdp: d.sdp.replace(/a=candidate.*\r\n/g, '') });
      };
      const send = WebSocket.prototype.send;
      WebSocket.prototype.send = function (d) {
        if (!String(d).includes('"CANDIDATE"')) send.call(this, d);
      };
    });
    const r = await join(p, code);
    assert.strictEqual(r.code, 'direct', JSON.stringify(r));
    assert.ok(r.ms < 25000);
    assert.deepStrictEqual(await log(h, 'join'), []);
    return `${r.ms} ms: ${r.error}`;
  },

  async 'verten sover når noen vil inn'() {
    const h = await open();
    const code = await host(h);
    const p = await open();
    await freeze(h, 15000);
    const r = await join(p, code);
    assert.strictEqual(r.code, 'noanswer', JSON.stringify(r));
    return `${r.ms} ms: ${r.error}`;
  },

  // Svaret fra verten blir av og til borte underveis. Da ringer gjesten selv opp én gang til.
  async 'verten er våken, men det første svaret forsvinner'() {
    const h = await open(peerPort, () => {
      let left = 1;
      const real = RTCPeerConnection.prototype.setLocalDescription;
      RTCPeerConnection.prototype.setLocalDescription = function (d) {
        return left-- > 0 ? Promise.reject(new DOMException('Failed to apply the description', 'OperationError')) : real.call(this, d);
      };
    });
    const code = await host(h);
    const p = await open();
    const r = await join(p, code);
    assert.ok(r.id, JSON.stringify(r));
    assert.ok(r.ms < 9000, `${r.ms} ms`);
    assert.strictEqual((await log(h, 'join')).length, 1);
    return `inne etter ${r.ms} ms`;
  },

  async 'avbrutt forsøk kommer aldri inn'() {
    const h = await open();
    const code = await host(h);
    const p = await open();
    const stopped = [];
    for (const ms of [0, 60, 150, 300, 600]) {
      stopped.push(await p.evaluate(async ([code, ms]) => {
        const stop = new AbortController();
        setTimeout(() => stop.abort(), ms);
        const start = performance.now();
        try {
          const me = await net.joinRoom(code, { name: 'Kari', char: 1 }, { signal: stop.signal });
          me.close();
          return 'inne';
        } catch (err) {
          return performance.now() - start < ms + 500 ? 'avbrutt' : 'for sent';
        }
      }, [code, ms]));
    }
    assert.ok(stopped[0] === 'avbrutt' && !stopped.includes('for sent'), stopped.join());
    await freeze(h, 2500);
    const both = await p.evaluate(async (code) => {
      const stop = new AbortController();
      const closed = [];
      net.joinRoom(code, { name: 'Kari', char: 1 }, { signal: stop.signal }).catch(() => {});
      await new Promise((r) => setTimeout(r, 700));
      stop.abort();
      window.me = await net.joinRoom(code, { name: 'Kari', char: 1 }, { onClose: (t) => closed.push(t) });
      await new Promise((r) => setTimeout(r, 3000));
      return closed;
    }, code);
    assert.deepStrictEqual(both, []);
    return stopped.join(', ');
  },

  async 'rare navn slipper inn'() {
    const h = await open();
    const code = await host(h);
    const p = await open();
    const r = await join(p, code, '__proto__');
    assert.ok(r.id, JSON.stringify(r));
    const name = (await log(h, 'join'))[0][2].name;
    await h.evaluate((name) => room.broadcast({ type: 'room', players: [{ id: 'p1', name: net.cleanName('__proto__'), char: 0 }, { id: 'p2', name, char: 1 }] }), name);
    await until(p, () => msgs.length === 1);
    return name;
  },

  async 'romkode i bruk'() {
    const h = await open();
    const code = await host(h);
    const other = await open(peerPort, `(() => {
      const real = crypto.getRandomValues.bind(crypto);
      let left = 2;
      crypto.getRandomValues = (a) => {
        if (!(a instanceof Uint32Array) || !left) return real(a);
        left--;
        window.collided = (window.collided ?? 0) + 1;
        [...'${code}'].forEach((c, i) => (a[i] = 'BCDFGHJKLMNPRSTVXZ'.indexOf(c)));
        return a;
      };
    })()`);
    const second = await host(other);
    assert.notStrictEqual(second, code);
    assert.strictEqual(await other.evaluate(() => collided), 2);
    return `${code} -> ${second}`;
  },

  async 'startet spill, telefon som låses, last på nytt, forsvunnet spiller, to faner'() {
    const h = await open();
    const code = await host(h);
    const [a, b, late] = await Promise.all([open(), open(), open()]);
    const [ja, jb] = [await join(a, code, 'Ola', 5), await join(b, code, 'Per', 6)];
    await h.evaluate(() => room.setStarted(true));
    await stream(h);
    assert.strictEqual((await join(late, code)).code, 'started');

    // the phone sleeps for 9 s with a finger on the screen: idle, gone, back as the same snack
    await a.evaluate(() => me.send({ left: false, right: true, jump: false }));
    await until(h, (id) => inputs[id]?.right === true, ja.id);
    const slept = Date.now();
    await freeze(a, 9000);
    await until(h, (id) => inputs[id].right === false, ja.id);
    const idleAfter = Date.now() - slept;
    await until(h, (id) => log.some((e) => e[0] === 'leave' && e[1] === id && e[2] === 'lost'), ja.id);
    const goneAfter = Date.now() - slept;
    assert.ok(idleAfter < 3000 && goneAfter < 8000, `${idleAfter} ${goneAfter}`);
    await until(h, (id) => log.filter((e) => e[0] === 'join' && e[1] === id).length === 2, ja.id);
    const back = Date.now() - slept - 9000;
    const joins = (await log(h, 'join')).filter((e) => e[1] === ja.id);
    assert.deepStrictEqual(joins[1], ['join', ja.id, { name: 'Ola', char: 5 }, { rejoin: true, auto: true }]);
    await until(a, () => statuses.at(-1) === 'Du er med igjen!');
    const count = await a.evaluate(() => msgs.length);
    await until(a, (n) => msgs.length > n + 20, count);
    assert.strictEqual(await a.evaluate(() => closedWith), null);

    // reload: the host hears it at once, and the same tab gets the same id
    await b.reload();
    await b.waitForFunction(() => window.net);
    assert.strictEqual((await join(b, code, 'Per', 6)).id, jb.id);

    // the same tab copied: the new one takes over, the old one stops quietly
    const token = await b.evaluate((c) => sessionStorage.getItem('snackpark-v1-' + c), code);
    const copy = await open();
    await copy.evaluate(([c, t]) => sessionStorage.setItem('snackpark-v1-' + c, t), [code, token]);
    assert.strictEqual((await join(copy, code, 'Per', 6)).id, jb.id);
    await until(b, () => closedWith);
    assert.match(await b.evaluate(() => closedWith), /annen fane/);

    // the page dies without a word
    await h.evaluate(() => (log.length = 0));
    const died = Date.now();
    copy.goto('chrome://crash').catch(() => {});
    await until(h, (id) => log.some((e) => e[0] === 'leave' && e[1] === id), jb.id, 12000);
    return `slipper knappene etter ${idleAfter} ms, ute etter ${goneAfter} ms, tilbake ${back} ms etter vekking, krasj oppdaget på ${Date.now() - died} ms`;
  },

  async 'verten laster siden på nytt, og en gjest får pause'() {
    const h = await open();
    const code = await host(h);
    const [a, b] = await Promise.all([open(), open()]);
    const ids = [(await join(a, code, 'Anne')).id, (await join(b, code, 'Bo')).id];

    // a pause keeps the seat, and the host's page is told why
    await h.evaluate((id) => room.kick(id, { pause: true }), ids[1]);
    await until(b, () => closedWith);
    assert.match(await b.evaluate(() => closedWith), /pause/);
    assert.deepStrictEqual((await log(h, 'leave')).map((e) => e.slice(1)), [[ids[1], 'paused']]);
    assert.strictEqual((await join(b, code, 'Bo')).id, ids[1]);

    // the page goes away without a word from the player: guests wait instead of being thrown out
    const kept = await h.evaluate(() => JSON.parse(JSON.stringify(room.save())));
    await h.reload();
    await h.waitForFunction(() => window.net);
    for (const g of [a, b]) await until(g, () => statuses.at(-1).startsWith('Verten er borte'), null, 3000);
    await h.evaluate(async (resume) => {
      window.log = [];
      window.room = await net.hostRoom({ resume, onJoin: (id, who, extra) => log.push(['join', id, who.name, extra]) });
    }, kept);
    assert.strictEqual(await h.evaluate(() => room.code), code);
    await until(h, () => log.length === 2);
    assert.deepStrictEqual((await log(h, 'join')).sort(), [[ids[0], 'Anne'], [ids[1], 'Bo']].map((e) => ['join', ...e, { rejoin: true, auto: true }]).sort());
    for (const g of [a, b]) assert.strictEqual(await g.evaluate(() => closedWith), null);

    // somebody new gets a new number, and does not take the seat of a namesake who just lost contact
    const c = await open();
    assert.strictEqual((await join(c, code, 'Cille')).id, 'p4');
    await freeze(b, 9000);
    await sleep(7500);
    const other = await join(await open(), code, 'Bo');
    assert.strictEqual(other.id, 'p5', `en med samme navn skal ikke få plassen: ${JSON.stringify(other)}`);
    await until(h, () => log.filter((e) => e[2] === 'Bo').length === 3, null, 12000);
    assert.strictEqual(await b.evaluate(() => me.id), ids[1]);

    // closing on purpose is final at once
    await h.evaluate(() => room.close());
    await until(a, () => closedWith, null, 3000);
    assert.match(await a.evaluate(() => closedWith), /lukket rommet/);
    for (const p of [h, a, b, c]) assert.deepStrictEqual(p.errors, []);
  },

  async 'ser på en annen app'() {
    const h = await open();
    const code = await host(h);
    const p = await open(peerPort, () => {
      let hidden = false;
      Object.defineProperty(document, 'hidden', { get: () => hidden });
      window.setHidden = (v) => {
        hidden = v;
        document.dispatchEvent(new Event('visibilitychange'));
      };
    });
    const { id } = await join(p, code);
    await p.evaluate(() => {
      me.send({ left: true, right: false, jump: false });
      setTimeout(() => setHidden(true), 200);
    });
    await until(h, (id) => inputs[id]?.left === true, id);
    await until(h, (id) => inputs[id]?.left === false, id, 2000);
    await until(h, () => log.some((e) => e[0] === 'leave'), null, 18000);
    await sleep(1500);
    assert.strictEqual((await log(h, 'join')).length, 1, 'skal vente til noen ser på skjermen');
    await p.evaluate(() => setHidden(false));
    await until(h, () => log.filter((e) => e[0] === 'join').length === 2, null, 4000);
    assert.strictEqual((await log(h, 'join'))[1][1], id);
  },

  async 'vertens telefon sover og våkner'() {
    const h = await open();
    const code = await host(h);
    const guests = await Promise.all([open(), open()]);
    const ids = await Promise.all(guests.map((g) => join(g, code)));
    await stream(h);
    await freeze(h, 12000);
    const start = Date.now();
    await until(guests[0], () => statuses.some((s) => s.startsWith('Mistet')), null, 8000);
    for (const g of guests) await until(g, () => statuses.at(-1) === 'Du er med igjen!', null, 40000);
    assert.deepStrictEqual(await Promise.all(guests.map((g) => g.evaluate(() => me.id))), ids.map((i) => i.id));
    for (const g of guests) assert.strictEqual(await g.evaluate(() => closedWith), null);
    return `alle tilbake ${Date.now() - start - 12000} ms etter vekking`;
  },

  async 'tjenesten starter på nytt midt i spillet'() {
    const own = await startPeerServer();
    const h = await open(own.port);
    const code = await host(h);
    const g = await open(own.port);
    await join(g, code);
    await stream(h);
    await own.stop();
    const before = await g.evaluate(() => msgs.length);
    await sleep(3000);
    assert.ok((await g.evaluate(() => msgs.length)) > before + 60, 'spillet skal gå videre');
    const again = await startPeerServer(own.port);
    const late = await open(own.port);
    let r;
    for (let i = 0; i < 10 && !r?.id; i++) {
      r = await join(late, code);
      if (!r.id) await sleep(1000);
    }
    assert.ok(r.id, JSON.stringify(r));
    assert.strictEqual((await log(h, 'leave')).length, 0);
    await again.stop();
  },

  async 'tull fra en fremmed'() {
    const h = await open();
    const code = await host(h);
    const good = await open();
    const { id } = await join(good, code);
    const bad = await open();
    const result = await bad.evaluate(async (code) => {
      await net.joinRoom('ZZZZ', {}, {}).catch(() => {}); // loads PeerJS
      const port = Number(location.search.split(':')[1]);
      const peer = new Peer('fremmed-' + Math.random().toString(36).slice(2), { host: '127.0.0.1', port, path: '/', config: { iceServers: [] } });
      await new Promise((r) => peer.on('open', r));
      const talk = async (first, more = []) => {
        const c = peer.connect('snackpark-v1-' + code, { serialization: 'raw', reliable: true });
        await new Promise((r) => c.on('open', r));
        const got = [];
        c.on('data', (d) => got.push(d));
        for (const m of [].concat(first)) c.send(m);
        await new Promise((r) => setTimeout(r, 300));
        for (const m of more) c.send(m);
        await new Promise((r) => setTimeout(r, 500));
        return got.map((d) => JSON.parse(d));
      };
      const hi = (o) => JSON.stringify({ k: 'hi', v: net.VERSION, token: 'ab'.repeat(16), ...o });
      const version = await talk(hi({ v: 99 }));
      const token = await talk(hi({ token: { x: 1 } }));
      const ok = await talk(['', 'null', '[]', '{', 'x'.repeat(100000), '{"k":5}', '{"__proto__":{"a":1},"k":"hi"}', hi({ name: { toString: 1 }, char: 1e99 })], [
        '{"k":"i","c":"abc"}', '{"k":"i","c":[[1e9,"x"]]}', '{"k":"i","c":[[null,1]]}', '{"k":"i","c":[[2,255]]}',
        '{"k":"m"}', '{"k":"bye2"}', '{"k":"i"}', '{"k":"hi","v":2}',
        ...Array(3000).fill('{"k":"i","c":[[3,1]]}'),
      ]);
      return { version, token, ok };
    }, code);
    assert.strictEqual(result.version[0].why, 'version');
    assert.strictEqual(result.token[0].why, 'refused');
    assert.strictEqual(result.ok[0].k, 'ok');
    const badId = result.ok[0].id;
    const joins = await log(h, 'join');
    assert.deepStrictEqual(joins.at(-1).slice(1, 3), [badId, { name: 'Spiller', char: 0 }]);
    const seen = (await h.evaluate(() => history_)).filter((e) => e[0] === badId).map((e) => e[1]);
    assert.deepStrictEqual(seen[0], { left: true, right: true, jump: true });
    await good.evaluate(() => me.send({ left: false, right: false, jump: true }));
    await until(h, (id) => inputs[id]?.jump === true, id, 2000);
    assert.deepStrictEqual(h.errors, []);
  },

  async 'pakketap og treg linje'() {
    const h = await open();
    const code = await host(h);
    const g = await open();
    const sessions = [];
    const line = (bytes, packetLoss) =>
      Promise.all(sessions.map((s) => s.send('Network.emulateNetworkConditions', {
        offline: false, latency: 30, downloadThroughput: bytes, uploadThroughput: bytes, packetLoss, packetQueueLength: 100,
      })));
    for (const p of [h, g]) {
      sessions.push(await p.context().newCDPSession(p));
      await sessions.at(-1).send('Network.enable');
    }
    await line(500000, 15); // must be set before connecting
    const { id } = await join(g, code);
    await stream(h, 30);
    for (let i = 0; i < 40; i++) {
      await g.evaluate((j) => me.send({ left: false, right: false, jump: j }), i % 2 === 0);
      // a message that happens to contain a snapshot must not be skipped as one
      if (i % 4 === 0) await h.evaluate((nr) => room.broadcast({ type: 'start', nr, s: snap() }), i / 4);
      await sleep(70);
    }
    // resending takes its time on such a line, but everything must arrive in the end
    await until(h, (id) => history_.filter((e) => e[0] === id && e[1].jump).length === 20, id);
    await until(g, () => msgs.some((m) => m.nr === 9));
    await sleep(300);
    const presses = (await h.evaluate(() => history_)).filter((e) => e[0] === id && e[1].jump).length;
    const loss = await g.evaluate(() => {
      const s = msgs.filter((m) => m.s);
      return { got: s.length, starts: msgs.filter((m) => m.type === 'start').map((m) => m.nr), events: s.flatMap((m) => m.s.events.map((e) => e.x)) };
    });
    const sent = await h.evaluate(() => [snap().tick - 1, eventsSent]);
    assert.strictEqual(presses, 20);
    assert.deepStrictEqual(loss.starts, [...Array(10).keys()]);
    // each sound at most once; those older than 0.8 s are dropped on purpose
    assert.deepStrictEqual(loss.events, [...new Set(loss.events)]);
    assert.ok(loss.events.length >= sent[1] * 0.5, `${loss.events.length} av ${sent[1]} hendelser`);

    // far more than the line can take: snapshots are skipped, but what arrives is fresh
    await h.evaluate(() => clearInterval(streaming));
    await g.evaluate(() => {
      msgs.length = 0;
      window.ages = [];
      const push = msgs.push.bind(msgs);
      msgs.push = (m) => { if (m.s) ages.push(Date.now() - m.s.sent); return push(m); };
    });
    await line(60000, 2);
    await stream(h, 60, 4000);
    await sleep(6000);
    await h.evaluate(() => { clearInterval(streaming); room.broadcast({ type: 'slutt', at: Date.now() }); });
    await until(g, () => msgs.at(-1)?.type === 'slutt', null, 5000);
    const heavy = await g.evaluate(() => ({ n: ages.length, max: Math.max(...ages) }));
    const heavySent = await h.evaluate(() => snap().tick - 1);
    assert.ok(heavy.n > 3 && heavy.n < heavySent / 2 && heavy.max < 1500, JSON.stringify(heavy));
    return `tap 15 %: ${loss.got}/${sent[0]} bilder, ${loss.events.length}/${sent[1]} hendelser, 20/20 hopp. Overlast: ${heavy.n}/${heavySent} bilder, eldste ${heavy.max} ms`;
  },

  async 'ti: ekte spill, last hos verten, en veldig treg gjest'() {
    const game = await bigGame();
    const { h, guests, joined, slow, line } = game;
    await sleep(2000);
    const calm = await measure(game, 10000);
    assert.ok(calm.upload < 200, `${calm.upload} kB/s`);
    for (const g of calm.guests) assert.ok(g.hz > 27 && g.age95 < 80 && g.gap < 250, JSON.stringify(g));

    // One guest gets a line of 5 kB/s with 0.3 s of delay, and a processor 20 times slower.
    await line(5000, 300);
    await slow.send('Emulation.setCPUThrottlingRate', { rate: 20 });
    await sleep(2000);
    const hard = await measure(game, 10000);
    const slowOne = hard.guests[4];
    assert.ok(slowOne.hz < 20, `strupingen virket ikke: ${JSON.stringify(slowOne)}`);
    assert.ok(slowOne.age95 < 3000, `gamle bilder hoper seg opp: ${JSON.stringify(slowOne)}`);
    hard.guests.forEach((g, i) => {
      if (i !== 4) assert.ok(g.hz > 27 && g.age95 < 80 && g.gap < 250, JSON.stringify(g));
    });
    await line(5e6, 1);
    await slow.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    await sleep(3000);
    const after = (await measure(game, 2000)).guests[4];
    assert.ok(after.hz > 25 && after.age95 < 150, `kom seg ikke: ${JSON.stringify(after)}`);
    // the host is a phone: a processor six times slower than this one
    await h.cdp.send('Emulation.setCPUThrottlingRate', { rate: 6 });
    await sleep(1000);
    const phone = await measure(game, 5000);
    await h.cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    for (const g of phone.guests) assert.ok(g.hz > 24 && g.gap < 400, `treg vert: ${JSON.stringify(g)}`);
    const lost = (await log(h, 'leave')).filter((e) => e[1] !== joined[4].id);
    assert.deepStrictEqual(lost, []);
    const deaths = await everyoneAgrees(game);
    const worst = (list, key, fn = Math.max) => fn(...list.map((g) => g[key]));
    const others = hard.guests.filter((_, i) => i !== 4);
    return [
      `blir med samtidig på ${worst(joined, 'ms', Math.min)}-${worst(joined, 'ms')} ms`,
      `opplasting ${calm.upload} kB/s = ${(calm.upload * 8 / 1000).toFixed(2)} Mbit/s, ${calm.packets} pakker/s, ned ${calm.download} kB/s`,
      `verten bruker ${calm.page} % av en kjerne i siden, ${calm.cpu} % i hele nettleseren (spillogikk + nett, uten tegning)`,
      `de ni: minst ${worst(calm.guests, 'hz', Math.min)} bilder/s, alder 95 % under ${worst(calm.guests, 'age95')} ms, lengste pause ${worst(calm.guests, 'gap')} ms`,
      `den trege: ${slowOne.hz} bilder/s, alder 95 % ${slowOne.age95} ms; de andre samtidig: minst ${worst(others, 'hz', Math.min)} bilder/s, alder ${worst(others, 'age95')} ms, pause ${worst(others, 'gap')} ms`,
      `den trege etterpå: ${after.hz} bilder/s, alder ${after.age95} ms`,
      `vert med seks ganger tregere prosessor: siden opptar ${phone.page} % av tiden, minst ${worst(phone.guests, 'hz', Math.min)} bilder/s, pause ${worst(phone.guests, 'gap')} ms`,
      `dødsfall: ${deaths}, likt hos alle ti`,
    ].join('\n      ');
  },

  // Verden 5: prøven over blir stående nær starten av brettet. Her flyttes alle ti til hver hvileplass etter tur, og hamrer i vei der også
  async 'bilder pakkes ut likt oppover hele verden 5 med ti'() {
    const own = (name) => import(require('url').pathToFileURL(path.join(ROOT, 'js', name)).href);
    const [sim, { LEVELS }] = [await own('sim.js'), await own('levels.js')];
    const source = fs.readFileSync(path.join(ROOT, 'js/net.js'), 'utf8') + '\nexport { createPacker, createSender, createReceiver };';
    const inner = await import(`data:text/javascript,${encodeURIComponent(source)}`);
    let seed = 5;
    const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    const ten = Array.from({ length: 10 }, (_, i) => ({ id: `p${i + 1}`, name: 'x', char: i }));
    const out = [];
    for (let level = LEVELS.findIndex((L) => L.world === 5); LEVELS[level]?.world === 5; level++) {
      const state = sim.createState(level, ten, { seed: 5 });
      const pack = inner.createPacker();
      let got;
      const receive = inner.createReceiver((m) => { got = m.s; });
      const fast = [];
      const send = inner.createSender({
        open: true, fastOk: true, buffered: () => 0, fastReady: () => true, fastBuffered: () => 0,
        sendReliable: (t) => receive(JSON.parse(t)),
        sendFast: (t) => fast.push(t.length) && receive(JSON.parse(t)),
      });
      const rests = state.objects.filter((o) => o.type === 'hvile').map((o) => o.id);
      const inputs = {};
      let events = [];
      for (let t = 1; t <= rests.length * 900 && state.status !== 'won'; t++) {
        if (t % 900 === 0) {
          const o = state.objects.find((q) => q.id === rests[t / 900]);
          if (o) for (const p of state.players) Object.assign(p, { x: o.x + 20 + p.seat * 30, y: o.y - 120, ride: '', away: 0 });
        }
        for (const p of state.players) {
          const k = (inputs[p.id] ||= {});
          if (random() < 0.05) { const v = random(); k.left = v < 0.3; k.right = v > 0.4; }
          k.jump = (t + p.seat * 7) % 40 < 10;
        }
        sim.step(state, inputs);
        events.push(...state.events);
        if (t % 2) continue;
        const { events: _, ...snap } = sim.snapshot(state);
        send(pack({ type: 'snap', s: { ...snap, events } }));
        events = [];
        const { events: __, ...seen } = got;
        assert.deepStrictEqual(seen, rounded(snap));
      }
      const mean = Math.round(fast.reduce((a, b) => a + b, 0) / fast.length);
      const big = fast.filter((n) => n > 1150).length / fast.length;
      out.push(`${level + 1}: ${mean}/${Math.max(...fast)}, ${(big * 100).toFixed(1)} % over 1150`);
      assert.ok(mean < 1000, out.at(-1));
      assert.ok(big < 0.12, out.at(-1)); // et slikt bilde går i to pakker. Det tåles, men ikke som det vanlige
      assert.ok(Math.max(...fast) < 1500, out.at(-1));
    }
    return out.join(' · ');
  },

  // Det mest krevende brettet i verden 2, målt på de ferdige brettene
  async 'ti: båndbredde på det verste brettet i verden 2'() {
    const own = (name) => import(require('url').pathToFileURL(path.join(ROOT, 'js', name)).href);
    const [sim, { LEVELS }] = [await own('sim.js'), await own('levels.js')];
    const ten = Array.from({ length: 10 }, (_, i) => ({ id: `p${i}`, name: 'x', char: i }));
    // De tingene som endrer seg mest i løpet av tjue sekunder
    const busy = LEVELS.map((L, level) => {
      if (!L.hard) return [0, level];
      const s = sim.createState(level, ten);
      let last = '';
      let n = 0;
      for (let t = 0; t < 1200; t++) {
        sim.step(s, Object.fromEntries(ten.map((p, i) => [p.id, { right: (t + i * 30) % 200 < 150, jump: (t + i * 13) % 60 < 20 }])));
        const now = JSON.stringify(sim.snapshot(s).objects);
        if (now !== last) n += sim.snapshot(s).objects.filter((o, i) => !last.includes(JSON.stringify(o))).length;
        last = now;
      }
      return [n, level];
    }).sort((a, b) => b[0] - a[0])[0][1];
    const game = await bigGame(busy);
    await sleep(2000);
    const m = await measure(game, 10000);
    const deaths = await everyoneAgrees(game);
    assert.ok(m.upload < 260, `${m.upload} kB/s`);
    for (const g of m.guests) assert.ok(g.hz > 25 && g.age95 < 100, JSON.stringify(g));
    return `brett ${busy + 1}: opplasting ${m.upload} kB/s = ${(m.upload * 8 / 1000).toFixed(2)} Mbit/s, ${m.packets} pakker/s, minst ${Math.min(...m.guests.map((g) => g.hz))} bilder/s, alder 95 % under ${Math.max(...m.guests.map((g) => g.age95))} ms, ${deaths} dødsfall likt hos alle`;
  },

  async 'ti: tre faller ut, en laster på nytt, plassene holdes av, verten sover'() {
    const game = await bigGame();
    const { h, code, guests, joined } = game;
    const outsider = await open();
    const [a, b, c, d] = guests;
    const away = Date.now();
    await Promise.all([a, b, c].map((p) => freeze(p, 9000)));
    await until(h, () => log.filter((e) => e[0] === 'leave' && e[2] === 'lost').length === 3);
    const started = await h.evaluate(() => state.tick);
    const eleventh = await join(outsider, code);
    assert.strictEqual(eleventh.code, 'full', 'plassen til en som falt ut skal holdes av');
    await d.reload();
    await d.waitForFunction(() => window.net);
    assert.strictEqual((await join(d, code, 'Navn3', 3)).id, joined[3].id);
    await until(h, () => state.players.length === 10, null, 12000);
    const back = Date.now() - away - 9000;
    assert.ok((await h.evaluate(() => state.tick)) > started, 'de andre skal spille videre');
    assert.strictEqual((await log(h, 'leave')).length, 4);
    // everybody who was away has at least the deaths they left with
    assert.ok(await h.evaluate(() => Object.entries(deathsOf).every(([id, n]) => state.players.find((p) => p.id === id).deaths >= n)));
    await sleep(500);
    await everyoneAgrees(game);

    // somebody who leaves on purpose gives the seat away at once
    await guests[8].evaluate(() => me.close());
    await until(h, () => state.players.length === 9);
    const taker = await join(outsider, code);
    assert.strictEqual(taker.id, 'p11', JSON.stringify(taker));
    guests[8] = outsider;

    // the host sleeps: all nine come back at the same time, as the same snacks
    await freeze(h, 11000);
    const slept = Date.now();
    await until(guests[0], () => statuses.some((s) => s.startsWith('Mistet')), null, 9000);
    await until(h, () => log.filter((e) => e[0] === 'join').length >= 23, null, 30000);
    await until(h, () => state.players.length === 10, null, 30000);
    const awake = Date.now() - slept - 11000;
    await sleep(500);
    const ids = await Promise.all(guests.map((g) => g.evaluate(() => me.id)));
    assert.deepStrictEqual(ids, [...joined.slice(0, 8).map((j) => j.id), 'p11']);
    await everyoneAgrees(game);
    for (const p of [h, ...guests]) assert.deepStrictEqual(p.errors, []);
    return `alle ti samlet ${back} ms etter at tre telefoner våknet, og ${awake} ms etter at verten våknet`;
  },
};

(async () => {
  const filter = process.argv[2] ?? '';
  const main = await startPeerServer();
  peerPort = main.port;
  web = await startWeb();
  browser = await chromium.launch();
  let failed = 0;
  const go = async ([name, run]) => {
    const start = Date.now();
    try {
      const note = await run();
      console.log(`ok    ${name} (${((Date.now() - start) / 1000).toFixed(1)} s)${note ? `\n      ${note}` : ''}`);
    } catch (err) {
      failed++;
      console.log(`FEIL  ${name}\n${err.stack}`);
    }
  };
  const chosen = Object.entries(tests).filter(([name]) =>
    filter.startsWith('-') ? !name.includes(filter.slice(1)) : name.includes(filter));
  const isBig = ([name]) => name.startsWith('ti:');
  await Promise.all(chosen.filter((t) => !isBig(t)).map(go));
  for (const test of chosen.filter(isBig)) {
    await Promise.all(browser.contexts().map((c) => c.close()));
    await go(test);
    await Promise.all(browsers.splice(0).map((b) => b.close()));
  }
  if (outside.size) {
    failed++;
    console.log('FEIL  sidene kontaktet andre maskiner:', [...outside]);
  }
  await browser.close();
  console.log(failed ? `${failed} feilet` : 'alt i orden');
  process.exit(failed ? 1 : 0);
})();
