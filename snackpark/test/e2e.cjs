// Prøver hele spillet slik familien bruker det: ekte Chromium-sider med telefonmål og berøring,
// koblet sammen med WebRTC gjennom en lokal PeerServer.
//   SNACK_TEST_MODULES=<mappe med node_modules/peer> node snackpark/test/e2e.cjs [del av et navn]
//   SNACK_SHOTS=<mappe>   lagrer skjermbilder dit
// Alt på en gang tar noen minutter. Kjør heller én og én, f.eks. "fire spiller" eller "ti spillere".
// Robotene fra sim.test.mjs bestemmer hva hver spiller vil, men alt gjøres med fingre på
// knappene (eller taster på PC-en) på den siden spilleren sitter ved.
const http = require('http');
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const { chromium } = require('playwright');
const { PeerServer } = require(require.resolve('peer', { paths: [process.env.SNACK_TEST_MODULES || process.cwd(), __dirname] }));

const ROOT = path.join(__dirname, '..');
const SHOTS = process.env.SNACK_SHOTS;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const outside = new Set();
let browser, web, peerPort;

const startWeb = () => new Promise((done) => {
  const server = http.createServer((req, res) => {
    const name = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/lek\//, '/').replace(/\/$/, '/index.html');
    const file = path.join(ROOT, path.normalize(name));
    if (!file.startsWith(ROOT) || !fs.existsSync(file)) return res.writeHead(404).end();
    res.setHeader('content-type', `${TYPES[path.extname(file)] || 'application/octet-stream'}; charset=utf-8`);
    fs.createReadStream(file).pipe(res);
  });
  server.listen(0, '127.0.0.1', () => done(server));
});
const startPeers = () => new Promise((done) => {
  PeerServer({ port: 0, path: '/', host: '127.0.0.1' }, (server) => done({ port: server.address().port, server }));
});

// ---------------------------------------------------------------- én person ved én skjerm

const PHONE = { viewport: { width: 667, height: 375 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const BIG_PHONE = { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const PC = { viewport: { width: 1366, height: 768 } };

async function person(name, device = PHONE, { context, link, calm } = {}) {
  context ??= await browser.newContext(device);
  const page = await context.newPage();
  const watch = (url) => { const h = new URL(url).hostname; if (h && h !== '127.0.0.1') outside.add(h); };
  page.on('request', (r) => /^https?:/.test(r.url()) && watch(r.url()));
  page.on('websocket', (w) => watch(w.url()));
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(String(e.stack || e)));
  page.on('console', (m) => m.type() === 'error' && page.errors.push(m.text()));
  await page.addInitScript(() => { globalThis.process ??= { argv: [] }; }); // robotfila er skrevet for Node
  // calm: tegner sjeldnere, så ti skjermer på én testmaskin ikke stjeler tiden fra spillet hos verten
  if (calm) await page.addInitScript(() => { const raf = requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => setTimeout(() => raf(f), 60); });
  await page.goto(link || `http://127.0.0.1:${web.address().port}/lek/?peer=127.0.0.1:${peerPort}`);
  const touch = !!device.hasTouch;
  const cdp = touch ? await context.newCDPSession(page) : null;
  const fingers = new Map();
  const spots = {};
  const me = {
    name, page, context, touch, cdp,
    async tap(sel) { if (touch) await me.page.tap(sel); else await me.page.click(sel); },
    async write() { await me.page.fill('#name', name); },
    see: (sel, timeout = 15000) => me.page.waitForSelector(sel, { state: 'visible', timeout }),
    text: (sel) => me.page.locator(sel).innerText(),
    shot: async (file) => { if (SHOTS) await me.page.screenshot({ path: path.join(SHOTS, `${file}.png`) }); },
    // Ekte berøringer gjennom nettleseren, med flere fingre samtidig
    async finger(type, id) { const [x, y] = fingers.get(id); await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [{ id, x, y }] }); },
    async down(id, x, y) { fingers.set(id, [x, y]); await me.finger('touchStart', id); },
    async move(id, x, y) { fingers.set(id, [x, y]); await me.finger('touchMove', id); },
    async up(id) { await me.finger('touchEnd', id); fingers.delete(id); },
    async spot(k) {
      if (!spots[k]) { const b = await me.page.locator(`.pad__btn--${k}`).boundingBox(); spots[k] = [b.x + b.width / 2, b.y + b.height / 2]; }
      return spots[k];
    },
    held: { left: false, right: false, jump: false },
    // Gjør det roboten vil: tommel på retning, tommel på hopp. Snu = gli med samme finger.
    async want(w) {
      const h = me.held;
      if (h.left === !!w.left && h.right === !!w.right && h.jump === !!w.jump) return;
      if (touch) {
        const was = h.left ? 'left' : h.right ? 'right' : '', is = w.left ? 'left' : w.right ? 'right' : '';
        if (was !== is) {
          if (!is) await me.up(1);
          else if (was) await me.move(1, ...await me.spot(is));
          else await me.down(1, ...await me.spot(is));
        }
        if (h.jump !== !!w.jump) { if (w.jump) await me.down(2, ...await me.spot('jump')); else await me.up(2); }
      } else {
        for (const [k, key] of [['left', 'KeyA'], ['right', 'KeyD'], ['jump', 'Space']]) {
          if (h[k] !== !!w[k]) await me.page.keyboard[w[k] ? 'down' : 'up'](key);
        }
      }
      me.held = { left: !!w.left, right: !!w.right, jump: !!w.jump };
    },
  };
  return me;
}

async function makeRoom(host) {
  await host.write();
  await host.tap('#create');
  await host.see('#lobby');
  return host.text('#room-code');
}
async function enter(guest, code) {
  await guest.write();
  await guest.page.fill('#code', code);
  await guest.tap('#join');
  await guest.see('#lobby');
  guest.id = await guest.page.evaluate(() => snackpark.session.id);
}
const deaths = (p) => p.page.evaluate(() => {
  const v = snackpark.shown;
  return JSON.stringify({ total: v.total, players: v.players.map((q) => [q.id, q.name, q.deaths]).sort() });
});
const until = (p, fn, arg, timeout = 15000) => p.page.waitForFunction(fn, arg, { timeout, polling: 50 });

// Robotene ser vertens spill og flytter fingrene på alles skjermer, så lenge `go` er sann.
async function playWithFingers(host, all, { max = 60000, done } = {}) {
  await host.page.evaluate(async () => {
    window.bots ??= await import('./test/sim.test.mjs');
    window.botMemory = { lag: 0.08 };
  });
  const start = Date.now();
  let took = 20; // ms fra roboten ser spillet til fingrene er flyttet: den må vite hvor treg den er, som folk gjør
  while (Date.now() - start < max) {
    const from = Date.now();
    const r = await host.page.evaluate((lag) => {
      botMemory.lag = lag;
      const s = snackpark.session?.state;
      return s && snackpark.shown.phase === 'play' ? { wants: bots.botInputs(s, botMemory), tick: s.tick } : null;
    }, Math.min(0.3, Math.max(0.08, 0.05 + took * 0.0015)));
    if (!r || (done && await done(r))) break;
    await Promise.all(all.map((p) => p.want(r.wants[p.id] || {})));
    took += (Date.now() - from - took) * 0.1;
  }
  await Promise.all(all.map((p) => p.want({})));
  return Date.now() - start;
}

// ---------------------------------------------------------------- prøvene

const tests = {
  // Tre telefoner og en PC: lager rom, blir med, starter og klarer brett 1 med fingrene.
  async 'fire spiller brett 1 med fingrene'() {
    const host = await person('Vert'), ann = await person('Anne', BIG_PHONE), bo = await person('Bo', { ...PHONE, viewport: { width: 375, height: 667 } }), pc = await person('Peder', PC);
    host.id = 'p1';
    const all = [host, ann, bo, pc];
    await host.write();
    await host.shot('01-start-667');
    const code = await makeRoom(host);
    assert.match(code, /^[A-Z]{4}$/);
    assert(await host.page.isDisabled('#begin'), 'man skal ikke kunne starte alene');
    // Lenken fra "Del lenken" fyller inn koden selv
    const url = await host.page.evaluate(async () => {
      let got; Object.defineProperty(navigator, 'share', { configurable: true, value: async (d) => { got = d.url; } });
      document.getElementById('share').click(); await new Promise((r) => setTimeout(r, 50)); return got;
    });
    assert(url.includes(`rom=${code}`), url);
    await ann.page.goto(url);
    assert.equal(await ann.page.inputValue('#code'), code);
    await ann.write();
    await ann.shot('02-invitert-844');
    await ann.tap('#join'); await ann.see('#lobby');
    ann.id = await ann.page.evaluate(() => snackpark.session.id);
    await enter(bo, code.toLowerCase());
    await enter(pc, code);
    await until(host, () => snackpark.shown.players.length === 4);
    // To kan ikke ha samme figur
    const chars = await host.page.evaluate(() => snackpark.shown.players.map((p) => p.char));
    assert.equal(new Set(chars).size, 4);
    const taken = await ann.page.evaluate(() => snackpark.shown.players[0].char);
    assert(await ann.page.locator('#lobby-picker .pick').nth(taken).isDisabled());
    const free = [...Array(12).keys()].find((c) => !chars.includes(c));
    await ann.page.locator('#lobby-picker .pick').nth(free).tap();
    await until(host, ([id, c]) => snackpark.shown.players.find((p) => p.id === id).char === c, [ann.id, free]);
    await sleep(300);
    await host.shot('03-lobby-667'); await ann.shot('03-lobby-gjest-844'); await bo.shot('03-lobby-375x667'); await pc.shot('03-lobby-pc-1366');

    await host.tap('#begin');
    await Promise.all(all.map((p) => p.see('#level')));
    await sleep(500);
    await bo.shot('04-snu');
    await bo.page.setViewportSize({ width: 667, height: 375 }); // snur telefonen
    await sleep(200);
    let shot = false;
    const ms = await playWithFingers(host, all, { done: async (r) => {
      if (!shot && r.tick > 500) { shot = true; await Promise.all([host.shot('05-spill-667'), ann.shot('05-spill-844'), pc.shot('05-spill-pc-1366')]); }
    } });
    assert.equal(await host.page.evaluate(() => snackpark.shown.phase), 'win', 'brett 1 ble ikke vunnet');
    await Promise.all(all.map((p) => p.see('#win')));
    const lists = await Promise.all(all.map(deaths));
    assert(lists.every((l) => l === lists[0]), lists.join('\n'));
    await sleep(500);
    await host.shot('06-vunnet-667'); await ann.shot('06-vunnet-gjest-844'); await pc.shot('06-vunnet-pc-1366');
    await host.tap('#next');
    await until(bo, () => snackpark.shown.phase === 'play' && snackpark.shown.level === 1);
    assert.equal(await bo.text('#level-name'), 'Snacktårnet');
    return `vunnet på ${(ms / 1000).toFixed(0)} s, alle er på brett 2`;
  },

  // Faller i sjokoladen, faller ut av nettet, kommer tilbake. Tallene skal være like hos alle, hele veien.
  async 'dødstelling, frafall, sen ankomst og vert som går'() {
    const host = await person('Vert', PC), ann = await person('Anne'), bo = await person('Bo', BIG_PHONE);
    const code = await makeRoom(host);
    await enter(ann, code); await enter(bo, code);
    await host.page.selectOption('#from-level', '2'); // brett 3: sjokolade like foran startstedet
    await host.tap('#begin');
    await Promise.all([host, ann, bo].map((p) => p.see('#level')));
    const counts = (p) => p.page.evaluate(() => { const v = snackpark.session.frame(performance.now()).view; return JSON.stringify([v.deathsTotal, v.players.map((q) => [q.name, q.deaths]).sort()]); });
    const same = async (want, who) => { // etter et lite øyeblikk viser alle det samme
      for (const p of who) await until(p, (w) => { const v = snackpark.session?.frame(performance.now())?.view; return v && JSON.stringify([v.deathsTotal, v.players.map((q) => [q.name, q.deaths]).sort()]) === w; }, JSON.stringify(want), 8000).catch(async () => { throw new Error(`${p.name} viser ${await counts(p)}, ventet ${JSON.stringify(want)}`); });
      for (const p of who) assert.equal(await p.text('#deaths-n'), String(want[0]), `${p.name}: tallet i hjørnet`);
    };
    const fall = async (p, times) => {
      const have = () => host.page.evaluate((id) => snackpark.session.state.players.find((q) => q.id === id).deaths, p.id);
      const start = Date.now();
      for (let i = 0; await have() < times; i++) { // hopper over de som står i veien
        assert(Date.now() - start < 12000, `${p.name} falt aldri`);
        await p.want({ right: true, jump: i % 8 < 2 && i < 60 });
        await sleep(60);
      }
      await p.want({});
      assert.equal(await have(), times);
    };
    await fall(ann, 1);
    await fall(ann, 2);
    await fall(bo, 1);
    await same([3, [['Anne', 2], ['Bo', 1], ['Vert', 0]]], [host, ann, bo]);
    await ann.tap('#deaths');
    await sleep(300);
    await ann.shot('10-dødsliste-667');
    assert.match(await ann.text('#scores'), /Dødd 3 ganger til sammen/);
    assert.deepEqual(await ann.page.locator('#scores-list .board__name').allInnerTexts(), ['Anne', 'Bo', 'Vert']);
    await ann.tap('#scores');

    // Verten starter brettet på nytt: tallene står
    await host.tap('#restart'); await host.see('#ask'); await host.shot('11-spørsmål-pc'); await host.tap('#ask-yes');
    await sleep(500);
    await same([3, [['Anne', 2], ['Bo', 1], ['Vert', 0]]], [host, ann, bo]);

    // Anne laster siden på nytt og er rett inn igjen, med samme id og samme tall
    await ann.page.reload();
    await until(ann, () => window.snackpark?.session?.id);
    assert.equal(await ann.page.evaluate(() => snackpark.session.id), ann.id);
    await same([3, [['Anne', 2], ['Bo', 1], ['Vert', 0]]], [host, ann, bo]);

    // Bo lukker fanen. De andre får beskjed, og summen beholder hans fall. Så kommer han fra en annen enhet.
    await bo.page.close();
    await until(host, () => snackpark.session.state.players.length === 2);
    await same([3, [['Anne', 2], ['Vert', 0]]], [host, ann]);
    const bo2 = await person('Bo', BIG_PHONE);
    await bo2.write(); await bo2.page.fill('#code', code); await bo2.tap('#join'); await bo2.see('#level');
    bo2.id = await bo2.page.evaluate(() => snackpark.session.id);
    assert.equal(bo2.id, bo.id);
    await same([3, [['Anne', 2], ['Bo', 1], ['Vert', 0]]], [host, ann, bo2]);

    // Cille kommer sent, midt i brettet, og faller én gang
    const cille = await person('Cille');
    await cille.write(); await cille.page.fill('#code', code); await cille.tap('#join'); await cille.see('#level');
    cille.id = await cille.page.evaluate(() => snackpark.session.id);
    await fall(cille, 1);
    const four = [4, [['Anne', 2], ['Bo', 1], ['Cille', 1], ['Vert', 0]]];
    await same(four, [host, ann, bo2, cille]);

    // Annes telefon henger i 8 s (som når skjermen låses): hun er ute og så inne igjen
    await ann.page.evaluate(() => void setTimeout(() => { const t = Date.now(); while (Date.now() - t < 8000); }, 0));
    await until(host, () => snackpark.session.state.players.length === 3, null, 12000);
    await until(host, () => snackpark.session.state.players.length === 4, null, 12000);
    await same(four, [host, ann, bo2, cille]);
    assert(await ann.page.isHidden('#wait'));

    // Verten bytter til en annen fane: alle får vite det, og spillet fortsetter når verten er tilbake
    const hide = (on) => host.page.evaluate((on) => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => on });
      document.dispatchEvent(new Event('visibilitychange'));
    }, on);
    await hide(true);
    await ann.see('#wait');
    await sleep(350);
    await ann.shot('12-vert-borte-667');
    assert.match(await ann.text('#wait'), /Verten er borte/);
    await hide(false);
    await ann.page.waitForSelector('#wait', { state: 'hidden' });
    await fall(ann, 3);

    // Fram til målgang, så listen på vinnerskjermen kan sjekkes. (Selve spillingen prøves i de andre.)
    await host.page.evaluate(() => { for (const p of snackpark.session.state.players) p.done = true; });
    const everyone = [host, ann, bo2, cille];
    await Promise.all(everyone.map((p) => p.see('#win')));
    await sleep(500);
    const boards = await Promise.all(everyone.map((p) => p.text('#win-board')));
    assert(boards.every((b) => b === boards[0]), boards.join('\n--\n'));
    assert.match(await ann.text('.win__sum'), /5 ganger[^]*5/);
    await ann.shot('13-vunnet-667');

    // Et brett til: der begynner "på dette brettet" på null, men summen fortsetter
    await host.tap('#next');
    await until(ann, () => snackpark.shown.level === 3);
    await same([5, [['Anne', 3], ['Bo', 1], ['Cille', 1], ['Vert', 0]]], everyone);
    assert.equal(await ann.page.evaluate(() => snackpark.shown.here), 0);

    // Vertens fane forsvinner: det kan være en ny lasting, så gjestene venter, og kan gå selv
    const last = await person('Dina', PHONE), room2 = await makeRoom(last);
    const eva = await person('Eva'); await enter(eva, room2);
    await last.page.close();
    await until(eva, () => document.getElementById('guest-wait').textContent.startsWith('Verten er borte'));
    // Verten lukker rommet med vilje: gjestene får klar beskjed og kommer til forsiden
    await host.tap('#quit'); await host.tap('#ask-yes'); await host.see('#lobby');
    await host.tap('#leave'); await host.tap('#ask-yes');
    await ann.see('#error');
    assert.match(await ann.text('#error'), /Verten har lukket rommet/);
    await sleep(200);
    await ann.shot('14-vert-gikk-667');
    return 'samme tall hos alle etter fall, omstart, ny lasting, ny enhet, sen ankomst og 8 s dvale';
  },

  // Vertens side forsvinner midt i spillet (ny lasting, krasj, tilbakeknapp): samme kode, samme folk, samme dødstall.
  async 'verten laster siden på nytt, og en gjest får pause'() {
    const host = await person('Vert'), ann = await person('Anne'), bo = await person('Bo', PC);
    const code = await makeRoom(host);
    await enter(ann, code); await enter(bo, code);
    host.page.on('dialog', (d) => d.accept());
    const die = async (p, times) => { for (let i = 0; i < times; i++) { await host.page.evaluate((id) => { snackpark.session.state.players.find((q) => q.id === id).y = 9999; }, p.id); await sleep(120); } };
    const numbers = (p) => p.page.evaluate(() => { const v = snackpark.session.frame(performance.now()).view; return JSON.stringify([v.deathsTotal, v.deathsLevel, v.players.map((q) => [q.name, q.deaths]).sort()]); });
    const same = async (want) => { for (const p of [host, ann, bo]) { await sleep(200); assert.equal(await numbers(p), JSON.stringify(want), p.name); } };
    const back = async (level) => {
      await until(host, () => window.snackpark?.shown?.phase === 'lobby' && snackpark.shown.players.length === 3, null, 20000);
      assert.equal(await host.text('#room-code'), code);
      assert.equal(await host.text('#begin'), 'Fortsett spillet');
      await sleep(200);
      if (level === 3) await host.shot('16-vert-tilbake-667');
      await host.tap('#begin');
      for (const p of [ann, bo]) await until(p, (l) => snackpark.shown.phase === 'play' && snackpark.shown.level === l, level - 1);
      assert.equal(await ann.page.evaluate(() => snackpark.session.id), ann.id);
    };
    await host.page.selectOption('#from-level', '2');
    await host.tap('#begin'); await ann.see('#level'); await sleep(300);
    await die(ann, 3); await die(bo, 1);
    await same([4, 4, [['Anne', 3], ['Bo', 1], ['Vert', 0]]]);
    await host.page.reload();
    await back(3);
    await same([4, 4, [['Anne', 3], ['Bo', 1], ['Vert', 0]]]);
    await die(bo, 1);
    // Nettleseren dreper siden uten forvarsel. (Playwright kan ikke bruke en krasjet side igjen, så fanens minne flyttes til en ny.)
    const memory = await host.page.evaluate(() => ({ ...sessionStorage })), address = host.page.url();
    const crash = await host.context.newCDPSession(host.page);
    crash.send('Page.crash').catch(() => {});
    await ann.see('#wait');
    await ann.shot('15-vert-krasjet-667');
    host.page = Object.assign(await host.context.newPage(), { errors: [] });
    host.page.on('pageerror', (e) => host.page.errors.push(String(e.stack || e)));
    host.page.on('dialog', (d) => d.accept());
    await host.page.addInitScript((m) => { if (!sessionStorage.length && !window.name) { window.name = 'husket'; for (const k in m) sessionStorage.setItem(k, m[k]); } }, memory);
    await host.page.goto(address);
    await back(3);
    await same([5, 5, [['Anne', 3], ['Bo', 2], ['Vert', 0]]]);
    // På vinnerskjermen: da er det neste brett som venter
    await host.page.evaluate(() => { for (const p of snackpark.session.state.players) p.done = true; });
    await ann.see('#win');
    await host.page.reload();
    await back(4);
    await same([5, 0, [['Anne', 3], ['Bo', 2], ['Vert', 0]]]);

    // Bo har lagt fra seg PC-en: verten trykker på navnet hans, og han kommer tilbake med tallet sitt
    await host.tap('#deaths'); await sleep(250);
    await host.shot('17-dødsliste-vert-667');
    await host.tap('#scores-list .board__pick:has-text("Bo")');
    await host.see('#ask'); await sleep(300); await host.shot('18-pause-667');
    await host.tap('#ask-yes');
    await bo.see('#error');
    assert.match(await bo.text('#error'), /pause/);
    await until(host, () => snackpark.session.state.players.length === 2);
    assert.equal(await ann.text('#deaths-n'), '5');
    await bo.tap('#join'); await bo.see('#level');
    await same([5, 0, [['Anne', 3], ['Bo', 2], ['Vert', 0]]]);
    assert.equal(await ann.page.locator('#scores-list .board__pick').count(), 0, 'bare verten kan gi pause');

    // Et annet brett fra rommet er et nytt spill
    await host.page.reload();
    await until(host, () => window.snackpark?.shown?.players.length === 3, null, 20000);
    await host.page.selectOption('#from-level', '0');
    assert.equal(await host.text('#begin'), 'Start spillet');
    await host.tap('#begin'); await until(ann, () => snackpark.shown.phase === 'play');
    await same([0, 0, [['Anne', 0], ['Bo', 0], ['Vert', 0]]]);
    // Når verten har lukket rommet selv, åpnes det ikke igjen av en ny lasting
    await host.tap('#quit'); await host.tap('#ask-yes'); await host.see('#lobby');
    await host.tap('#leave'); await host.tap('#ask-yes'); await host.see('#start');
    await host.page.reload(); await sleep(500);
    assert(await host.page.isVisible('#start') && await host.page.isHidden('#loading'));
    for (const p of [host, ann, bo]) p.page.errors = p.page.errors.filter((e) => !/WebSocket|ERR_/.test(e));
    return 'ny lasting, krasj og vinnerskjerm: samme kode, id og tall. Pause og tilbake med tallet i behold';
  },

  // Nettleseren på eldre iPhone: uten roundRect skal alt virke, og er den enda eldre, skal det stå noe
  async 'en fil som ikke kommer fram'() {
    const shaky = await browser.newContext(PHONE), lost = await browser.newContext(PHONE); let no = 0, css = 0, tries = 0;
    await shaky.route('**/js/deeds.js*', (r) => (++no <= 2 ? r.fulfill({ status: 503, body: '' }) : r.continue()));
    await shaky.route('**/css/film.css*', (r) => (++css === 1 ? r.abort() : r.continue()));
    const p = await person('Skrøpelig', PHONE, { context: shaky });
    await p.page.waitForFunction(() => window.spilletErKlart, null, { timeout: 20000 }); await sleep(2500);
    assert(no >= 3, `hentet ${no} ganger`); assert(await p.page.isHidden('#too-old')); assert.equal(await p.page.evaluate(() => sessionStorage.getItem('snackpark-igjen')), null, 'telleren nullstilles');
    await p.write(); await p.tap('#solo'); await p.see('#level'); p.page.errors.length = 0;
    await lost.route('**/js/deeds.js*', (r) => { tries++; r.fulfill({ status: 503, body: '' }); });
    const q = await person('Uten nett', PHONE, { context: lost });
    await q.see('#too-old', 25000); assert.match(await q.text('#too-old'), /over nettet/); await sleep(1500); await q.shot('63-fil-mangler-667');
    assert(tries >= 5 && tries <= 12, `prøvde ${tries} ganger`); q.page.errors.length = 0;
    return `prøver igjen av seg selv, og sier fra etter ${tries} forsøk`;
  },
  async 'gamle nettlesere'() {
    const old = await browser.newContext(BIG_PHONE);
    await old.addInitScript(() => { window.realRoundRect = CanvasRenderingContext2D.prototype.roundRect; for (const c of [CanvasRenderingContext2D, OffscreenCanvasRenderingContext2D, Path2D]) delete c.prototype.roundRect; });
    const p = await person('Oldefar', BIG_PHONE, { context: old });
    assert.equal(await p.page.locator('#start-picker .pick').count(), 12);
    await p.shot('60-uten-roundrect-844');
    await p.write(); await p.tap('#solo'); await p.see('#level'); await sleep(500);
    await p.shot('61-uten-roundrect-spill-844');
    // Tegner den det samme som nettleserens egen?
    const off = await p.page.evaluate(async () => {
      const ours = CanvasRenderingContext2D.prototype.roundRect, real = window.realRoundRect;
      const draw = (f, args) => { const c = document.createElement('canvas'); c.width = c.height = 80; const x = c.getContext('2d'); x.beginPath(); f.apply(x, args); x.fill(); return x.getImageData(0, 0, 80, 80).data; };
      const worst = [];
      for (const args of [[5, 5, 60, 40, 12], [5, 5, 60, 40, [20, 20, 4, 4]], [5, 5, 60, 10, 30], [5, 5, 30, 60, [15, 0]], [5, 5, 20, 20, 0]]) {
        const a = draw(ours, args), b = draw(real, args); let n = 0;
        for (let i = 3; i < a.length; i += 4) n = Math.max(n, Math.abs(a[i] - b[i]));
        worst.push(n); // kantene glattes litt ulikt, men ingen piksel er fylt hos den ene og tom hos den andre
      }
      return ours === real ? 'samme' : worst;
    });
    assert(Array.isArray(off) && off.every((n) => n < 100), `avvik fra ekte roundRect: ${off}`);
    const ancient = await browser.newContext(PHONE);
    await ancient.route('**/js/main.js*', (r) => r.fulfill({ contentType: 'text/javascript', body: 'let a = ;' }));
    const q = await person('Tippoldefar', PHONE, { context: ancient });
    await q.see('#too-old', 6000);
    assert.match(await q.text('#too-old'), /for gammel/);
    await q.shot('62-for-gammel-667');
    q.page.errors.length = 0;
    assert(await p.page.isHidden('#too-old'));
    return 'uten roundRect tegnes alt likt, og en enda eldre får beskjed';
  },

  // Verden 2 fra rommet til premieutdelingen: rett videre fra verden 1, høyttaleren, årsaker, ny lasting og hopp over
  async 'det onde kjøkkenet, fra verden 1 til premieutdelingen'() {
    const host = await person('Vert'), ann = await person('Anne', BIG_PHONE), bo = await person('Bo', PC), all = [host, ann, bo];
    host.id = 'p1'; host.page.on('dialog', (d) => d.accept());
    const loaded = [];
    ann.page.on('request', (r) => /\.(js|css)(\?|$)/.test(r.url()) && !r.url().includes('/vendor/') && loaded.push(r.url()));
    await ann.page.reload();
    await until(ann, () => window.spilletErKlart);
    const code = await makeRoom(host);
    await enter(ann, code); await enter(bo, code);
    assert(loaded.length > 15 && loaded.every((u) => /\?v=\d+$/.test(u)), `uten nummer: ${loaded.filter((u) => !/\?v=/.test(u))}`);
    assert.deepEqual(await host.page.locator('#from-level optgroup').evaluateAll((g) => g.map((x) => [x.label, x.children.length])), [['Verden 1: Snack Park', 5], ['Verden 2: Det onde kjøkkenet', 5], ['Verden 3: Nattmarkedet', 5], ['Verden 4: Hotell Bare Hyggelig', 5], ['Verden 5: Over skyene', 5]]);
    const finish = async () => { await host.page.evaluate(() => { for (const p of snackpark.session.state.players) p.done = true; }); await Promise.all(all.map((p) => p.see('#win'))); };
    const die = async (p, n = 1) => { for (let i = 0; i < n; i++) { await host.page.evaluate((id) => { const q = snackpark.session.state.players.find((x) => x.id === id); q.ring = false; q.y = 9999; }, p.id); await sleep(80); } };
    const said = (p) => p.page.evaluate(() => (window.lines ??= []));
    const listen = (p) => p.page.evaluate(() => { window.lines = []; new MutationObserver(() => { const t = document.getElementById('say').textContent; if (t && lines.at(-1) !== t) lines.push(t); }).observe(document.getElementById('say'), { childList: true }); });

    // Verden 1 er som før: samme seremoni, og ingen høyttaler
    await host.page.selectOption('#from-level', '4');
    await host.tap('#begin'); await Promise.all(all.map((p) => p.see('#level')));
    await Promise.all(all.map(listen));
    await die(ann, 2); await sleep(600);
    assert.deepEqual(await said(ann), []);
    await host.tap('#restart'); await host.see('#ask'); assert(await host.page.isHidden('#ask-other')); await host.tap('#ask-no');
    await finish(); await host.tap('#next'); await Promise.all(all.map((p) => p.see('#finale')));
    assert.equal(await ann.text('#finale-title'), 'God jul!');
    assert.equal(await host.text('#onward'), 'Klar for det onde kjøkkenet?');
    assert(await host.page.isVisible('#to-market')); // man kan også gå rett til Nattmarkedet
    assert(await ann.page.isHidden('#onward') && await ann.page.isHidden('#to-market'));
    await sleep(400); await Promise.all([host.shot('90-finale1-vert-667'), ann.shot('90-finale1-gjest-844')]);

    // Vertens side lastes på nytt akkurat her, og så går de videre med dødstallene
    await host.page.reload();
    await host.see('#finale', 20000); await until(host, () => snackpark.shown.players.filter((p) => p.on).length === 3, null, 20000);
    await host.tap('#onward');
    for (const p of all) await until(p, () => snackpark.shown.phase === 'play' && snackpark.shown.level === 5);
    await listen(host);
    await sleep(400);
    assert.equal(await ann.text('#deaths-n'), '2');

    // Den første som dør, får en linje, og den er lik hos alle
    await die(bo); await ann.see('#say:not(.is-gone)', 3000); await sleep(150);
    await Promise.all([host.shot('91-høyttaler-667'), ann.shot('91-høyttaler-844'), bo.shot('91-høyttaler-1366')]);
    assert.match((await said(ann))[0], /Bo/);
    for (let i = 0; i < 7; i++) { await die(ann); await sleep(700); }
    // Linja kommer når det har vært stille en stund, og litt senere hos gjestene enn hos verten
    for (const p of all) await until(p, () => window.lines.includes('Ti dødsfall. Dette er bare oppvarmingen.'), null, 8000);
    const lines = await Promise.all(all.map(said));
    assert(lines[0].length >= 2 && lines.every((l) => JSON.stringify(l) === JSON.stringify(lines[0])), JSON.stringify(lines));
    assert(lines[0].includes('Ti dødsfall. Dette er bare oppvarmingen.'), lines[0].join('|'));
    const box = await ann.page.locator('#say').evaluate((e) => { const r = e.getBoundingClientRect(), hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return { h: r.height, top: hit.id }; });
    assert(box.h < 60 && box.top !== 'say', JSON.stringify(box)); // tar aldri imot trykk

    // Et navn er bare tekst
    await host.page.evaluate(() => snackpark.session.onJoin('t1', { name: 'Kåre', char: 5 }));
    await host.page.evaluate(() => { const s = snackpark.session; s.state.players.at(-1).name = '<img src=x>'; });
    await sleep(3500); await die({ id: 't1' }); await sleep(600);
    assert.equal(await ann.page.locator('#say img').count(), 0);
    await host.page.evaluate(() => snackpark.session.onLeave('t1', 'left'));

    // Dødslista sier hva hver enkelt har dødd mest av
    await host.page.evaluate((id) => { const s = snackpark.session.state; s.events.length = 0; s.pend.push(...Array(9).fill({ type: 'die', cause: 'dor', who: id, x: 0, y: 0 })); for (const p of s.players) if (p.id === id) p.deaths += 9; s.deathsTotal += 9; s.deathsLevel += 9; }, bo.id);
    await until(ann, () => +document.getElementById('deaths-n').textContent >= 20);
    await ann.tap('#deaths'); await sleep(300); await ann.shot('92-dødsliste-844');
    const why = async (p, list) => Object.fromEntries(await p.page.locator(`${list} .board__row`).evaluateAll((r) => r.map((x) => [x.querySelector('.board__name').firstChild.textContent, x.querySelector('small').textContent])));
    assert.deepEqual(await why(ann, '#scores-list'), { Bo: 'mest dører', Anne: 'mest sjokolade', Vert: 'ingenting ennå', ...{} });
    await ann.tap('#scores');

    // Ny lasting hos en gjest og hos verten, midt i brettet: årsakene er med
    await ann.page.reload(); await until(ann, () => window.snackpark?.session?.id);
    await host.page.reload();
    await until(host, () => window.snackpark?.shown?.phase === 'lobby' && snackpark.shown.players.length === 3, null, 20000);
    assert.match(await host.page.locator('#from-level option:checked').innerText(), /brett 6/);
    await host.tap('#begin'); await until(ann, () => snackpark.shown.phase === 'play');
    await sleep(400);
    await bo.page.click('#deaths'); await sleep(200); await bo.shot('92-dødsliste-1366');
    assert.equal((await why(bo, '#scores-list')).Bo, 'mest dører');
    await bo.page.click('#scores');

    // Hopp over: i spørsmålet om å starte på nytt, og som en egen liten knapp når det har gått seksti
    assert(await host.page.isHidden('#skip'));
    await host.tap('#restart'); await host.see('#ask-other'); await sleep(300); await host.shot('93-start-på-nytt-667');
    await host.tap('#ask-other'); await until(ann, () => snackpark.shown.level === 6 && snackpark.shown.phase === 'play');
    for (let i = 0; i < 60; i++) await die(ann);
    await host.see('#skip'); await sleep(300); await host.shot('94-hopp-over-667');
    assert(await ann.page.isHidden('#skip'));
    await host.tap('#skip'); await host.see('#ask'); await host.tap('#ask-no');
    await host.tap('#skip'); await host.tap('#ask-yes'); await until(ann, () => snackpark.shown.level === 7 && snackpark.shown.phase === 'play');
    assert(await host.page.isHidden('#skip'));

    // Resten av verden 2, og premieutdelingen
    for (let level = 7; level < 10; level++) {
      await sleep(300); await finish();
      if (level === 7) { await sleep(500); await Promise.all([host.shot('95-vunnet-667'), ann.shot('95-vunnet-844'), bo.shot('95-vunnet-1366')]); }
      await host.tap('#next');
    }
    await Promise.all(all.map((p) => p.see('#finale')));
    await sleep(500); await Promise.all([host.shot('96-finale2-667'), ann.shot('96-finale2-844'), bo.shot('96-finale2-1366')]);
    const titles = await Promise.all(all.map((p) => why(p, '#finale-board')));
    assert.deepEqual(titles[0], titles[1]); assert.deepEqual(titles[0], titles[2]);
    assert.equal(titles[0].Bo, 'Spist av døra'); assert.equal(titles[0].Vert, 'Ikke en skramme'); assert.equal(titles[0].Anne, 'Bor i sjokoladen');
    assert.equal(await ann.text('#finale-title'), 'Dere slapp ut!');
    assert.equal(await host.text('#onward'), 'Videre til Nattmarkedet'); assert(await host.page.isHidden('#to-market'));
    const before = await host.page.evaluate(() => snackpark.shown.total);
    await host.tap('#onward'); for (const p of all) await until(p, () => snackpark.shown.level === 10 && snackpark.shown.phase === 'play');
    assert.equal(await ann.page.evaluate(() => snackpark.shown.total), before); // dødstallene blir med
    for (const p of all) p.page.errors = p.page.errors.filter((e) => !/WebSocket|ERR_/.test(e));
    return `linjer: ${lines[0].join(' / ')}`;
  },

  // Verden 3: alle brettene går hos vert og gjest uten feil, og begge ser det samme. Fra det siste er det premieutdeling.
  async 'nattmarkedet hos vert og gjest'() {
    const host = await person('Vert'), ann = await person('Anne', BIG_PHONE), bo = await person('Bo', PC), all = [host, ann, bo];
    const code = await makeRoom(host);
    await enter(ann, code); await enter(bo, code);
    assert.equal(await host.page.locator('#from-level optgroup').nth(2).getAttribute('label'), 'Verden 3: Nattmarkedet');
    // Fra premieutdelingen i verden 1 går det også rett til Nattmarkedet
    await host.page.selectOption('#from-level', '4');
    await host.tap('#begin'); await Promise.all(all.map((p) => p.see('#level')));
    await host.page.evaluate(() => { for (const p of snackpark.session.state.players) p.done = true; }); await host.see('#win');
    await host.tap('#next'); await host.see('#finale'); await host.tap('#to-market');
    for (let level = 10; level < 15; level++) {
      await Promise.all(all.map((p) => until(p, (l) => snackpark.shown.level === l && snackpark.shown.phase === 'play', level)));
      await sleep(level === 13 ? 7000 : 1500); await Promise.all([host.shot(`w3-${level + 1}-667`), ann.shot(`w3-${level + 1}-844`)]);
      const mine = await host.page.evaluate(() => snackpark.session.state.players.map((p) => p.id + (p.ride ? 'r' : '')).join());
      assert.equal(mine, level === 13 && mine.includes('r') ? 'p1r,p2r,p3r' : 'p1,p2,p3');
      assert(await ann.page.evaluate(() => snackpark.audio.market && !snackpark.audio.evil)); // egen musikk
      if (level === 11) { // hver sin linje: den som får lykta, og bare den
        await host.page.evaluate((id) => { const s = snackpark.session.state; window.lamp = setInterval(() => { const o = s.objects.find((q) => q.type === 'lantern'); if (o) o.who = id; }, 5); }, ann.id);
        if (await host.page.evaluate(() => snackpark.session.state.objects.some((o) => o.type === 'lantern'))) { await until(ann, () => /Du bærer lykta/.test(document.getElementById('role').textContent), null, 6000); assert(!/Du bærer/.test(await bo.page.textContent('#role'))); await ann.shot('w3-rolle-844'); }
        await host.page.evaluate(() => clearInterval(lamp));
        // Står gruppa fast, kommer den samme knappen som i verden 2, og med snillere ord
        assert(await host.page.isHidden('#skip'));
        for (let i = 0; i < 40; i++) { await host.page.evaluate(() => { snackpark.session.state.players[1].y = 9999; }); await sleep(120); if (await host.page.isVisible('#skip')) break; }
        await host.page.evaluate(() => { const s = snackpark.session; for (let i = 0; i < 40; i++) s.state.pend.push({ type: 'fall', id: 'p2', x: 0, y: 0 }); });
        await host.see('#skip'); assert(await ann.page.isHidden('#skip')); await host.shot('w3-hopp-over-667');
        await host.tap('#skip'); await host.see('#ask'); assert(!/kjøkkenet/i.test(await host.text('#ask'))); await host.tap('#ask-yes');
        continue;
      }
      await host.page.evaluate(() => { for (const p of snackpark.session.state.players) p.done = true; }); await Promise.all(all.map((p) => p.see('#win')));
      await host.tap('#next');
    }
    await Promise.all(all.map((p) => p.see('#finale')));
    assert.equal(await host.text('#onward'), 'Videre til Hotell Bare Hyggelig'); assert(await host.page.isHidden('#to-market') && await ann.page.isHidden('#onward'));
    assert.equal(await ann.text('#finale-title'), 'For et fyrverkeri!');
    await sleep(500); await Promise.all([host.shot('w3-finale-667'), ann.shot('w3-finale-844'), bo.shot('w3-finale-1366')]);
    const boards = await Promise.all(all.map((p) => p.text('#finale-board'))), leads = await Promise.all(all.map((p) => p.text('#finale-lead')));
    assert(boards.every((b) => b.replace(/\s/g, '') === boards[0].replace(/\s/g, '')) && leads.every((l) => l === leads[0]), JSON.stringify([boards, leads]));
    const kind = await host.page.locator('#finale-board small').allInnerTexts(); assert.equal(new Set(kind).size, 3, kind.join());
    await host.tap('#onward'); for (const p of all) await until(p, () => snackpark.shown.level === 15 && snackpark.shown.phase === 'play');
    return `${leads[0]} ${kind.join(' / ')}`;
  },

  // Verden 4: hintet kommer én gang, spørsmålstegnet svarer uten ord, å dø er en overnatting, og spillet tåler at verten laster på nytt
  async 'hotellet hos vert og gjest'() {
    const host = await person('Vert', PC), ann = await person('Anne'), both = [host, ann], code = await makeRoom(host); await enter(ann, code);
    const at = (l) => Promise.all(both.map((p) => until(p, (q) => snackpark.shown?.level === q && snackpark.shown.phase === 'play', l, 30000)));
    const hint = async (p) => (await p.page.isVisible('#hint:not(.is-gone)')) ? p.text('#hint') : '';
    const finish = async () => { await sleep(300); await host.page.evaluate(() => { const s = snackpark.session.state; for (const q of s.players) q.done = true; }); await host.see('#win'); };
    await host.page.selectOption('#from-level', '15'); await host.tap('#begin'); await at(15); await sleep(400);
    for (const p of both) { assert.equal(await hint(p), 'Hotellet vil bare hjelpe.'); assert(await p.page.isVisible('#deaths .ico--moon')); }
    assert(await ann.page.isVisible('.pad__btn--jump'), 'gjesten har knapper under tomlene'); await sleep(2600); await Promise.all([host.shot('w4-16-pc'), ann.shot('w4-16-667')]);
    // Gjesten trykker på spørsmålstegnet: hintet går bort, og begge ser hansken vise hvordan
    await ann.tap('#level'); for (const p of both) await until(p, () => (snackpark.session.isHost ? snackpark.session.view : snackpark.session.frame(performance.now())?.view)?.demo?.[0] >= 0, null, 4000);
    assert.equal(await hint(ann), ''); await sleep(1500); await ann.shot('w4-demo-667');
    // Med ekte fingre: gå til piggene, og våkne i senga
    await ann.want({ right: true }); await until(host, () => snackpark.session.state.players[1].x > 400, null, 8000); await ann.want({ right: true, jump: true }); await sleep(300); await ann.want({});
    // Omstart: ingen setning en gang til
    await host.tap('#restart'); await host.see('#ask'); await host.tap('#ask-yes'); await sleep(900); for (const p of both) assert.equal(await hint(p), '');
    await host.page.evaluate(() => { for (let i = 0; i < 12; i++) snackpark.session.state.pend.push({ type: 'stay', who: snackpark.session.state.players[i % 3 ? 0 : 1].id, cause: i % 3 ? 'h_teppe' : 'h_vifte', x: 200, y: 400 }); });
    for (const p of both) await until(p, () => /Så hyggelig at dere blir litt til!/.test(document.body.innerText), null, 4000);
    await finish(); for (const p of both) { await p.see('#win'); assert.equal(await p.text('#win-title'), 'Alle våknet på riktig side!'); } await sleep(700); await Promise.all([host.shot('w4-vunnet-pc'), ann.shot('w4-vunnet-667')]);
    await host.tap('#next'); await at(16); await sleep(400); assert.equal(await hint(ann), 'Der senga står, våkner du.');
    // Verten laster siden på nytt midt i brettet: samme brett, samme frø, og hintet er alt sagt
    const seed = await host.page.evaluate(() => snackpark.session.state.seed);
    await host.page.reload(); await host.see('#lobby', 20000); await until(host, () => snackpark.shown.players.filter((p) => p.on).length === 2, null, 20000); assert.match(await host.text('#begin'), /Fortsett/);
    await host.tap('#begin'); await at(16); await sleep(500); assert.equal(await host.page.evaluate(() => snackpark.session.state.seed), seed); assert.equal(await hint(host), '');
    // Hopp over: uten et ord fra hotellet
    await host.tap('#restart'); await host.see('#ask-other'); await sleep(200); await host.tap('#ask-other'); await at(17);
    for (let l = 17; l < 20; l++) { await finish(); await host.tap('#next'); if (l < 19) await at(l + 1); }
    await Promise.all(both.map((p) => p.see('#finale'))); await sleep(700); await Promise.all([host.shot('w4-finale-pc'), ann.shot('w4-finale-667')]);
    for (const p of both) { assert.equal(await p.text('#finale-title'), 'Dere sjekket ut!'); assert.match(await p.text('#finale-board'), /Fast inventar/); assert.match(await p.text('#finale-board'), /Gikk helt i taket/); }
    // Øv alene: velg et brett, bytt figur, og brettet huskes
    const solo = await person('Solo'); await solo.write(); await solo.tap('#solo'); await solo.see('#level');
    for (let i = 15; i < 20; i++) { await solo.tap('#restart'); await solo.see('#ask-level'); await solo.page.selectOption('#ask-level', String(i)); await solo.tap('#ask-yes'); await until(solo, (l) => snackpark.shown.level === l && snackpark.shown.phase === 'play', i); await sleep(900); assert(await solo.page.isVisible('#swap')); await solo.shot(`w4-alene-${i + 1}-667`); }
    const mine = await solo.page.evaluate(() => snackpark.session.id); await solo.page.dispatchEvent('#swap', 'pointerdown'); assert.notEqual(await solo.page.evaluate(() => snackpark.session.id), mine);
    await solo.tap('#quit'); await solo.tap('#ask-yes'); await solo.page.reload(); await solo.see('#start'); await solo.tap('#solo'); await solo.see('#ask-level'); assert.equal(await solo.page.inputValue('#ask-level'), '19');
    for (const p of both) p.page.errors = p.page.errors.filter((e) => !/WebSocket|ERR_/.test(e));
    return 'hint én gang, demonstrasjon fra gjesten, ny lasting midt i brett 17, hopp over, premier og øving';
  },
  async 'over skyene hos vert og gjest'() {
    const host = await person('Vert', PC), ann = await person('Anne'), both = [host, ann], code = await makeRoom(host); await enter(ann, code);
    const at = (l) => Promise.all(both.map((p) => until(p, (q) => snackpark.shown?.level === q && snackpark.shown.phase === 'play', l, 30000)));
    const hint = async (p) => (await p.page.isVisible('#hint:not(.is-gone)')) ? p.text('#hint') : '';
    const finish = async () => { await sleep(300); await host.page.evaluate(() => { const s = snackpark.session.state; for (const q of s.players) q.done = true; s.status = 'won'; }); };
    const demo = (p) => until(p, () => (snackpark.session.isHost ? snackpark.session.view : snackpark.session.frame(performance.now())?.view)?.demo?.[0] >= 0, null, 4000);
    // Rett videre fra hotellet, med det de døde der
    await host.page.selectOption('#from-level', '19'); await host.tap('#begin'); await at(19); await sleep(300);
    await host.page.evaluate(() => { const s = snackpark.session.state; s.players[1].deaths = s.deathsTotal = 3; }); await finish(); await host.see('#win'); await host.tap('#next'); await Promise.all(both.map((p) => p.see('#finale')));
    assert.equal(await host.text('#onward'), 'Videre over skyene'); assert(await ann.page.isHidden('#onward')); await host.tap('#onward'); await at(20); await sleep(400);
    for (const p of both) { assert.equal(await hint(p), 'Sett deg i et hull, så blir det tett!'); assert(await p.page.isVisible('#deaths .ico--ghost')); assert.equal(await p.text('#deaths-n'), '3'); }
    // Spørsmålstegnet hos gjesten viser det uten ord, også der det aldri kommer av seg selv
    await sleep(2600); await ann.tap('#level'); for (const p of both) await demo(p); assert.equal(await hint(ann), ''); await sleep(1500); await ann.shot('w5-demo-667');
    await host.tap('#restart'); await host.see('#ask'); await host.tap('#ask-yes'); await sleep(900); for (const p of both) assert.equal(await hint(p), '');
    await finish(); for (const p of both) { await p.see('#win'); assert.equal(await p.text('#win-title'), 'Høyere og høyere!'); assert(await p.page.isHidden('#win-here'), 'ingen dør på brettet her oppe'); assert(await p.page.isVisible('#win-total')); } await sleep(700); await Promise.all([host.shot('w5-vunnet-pc'), ann.shot('w5-vunnet-667')]);
    await host.tap('#next'); await at(21); await sleep(400); assert.equal(await hint(ann), '');
    // Med ekte fingre utfor kanten: et poff, og ingen er død
    await host.page.evaluate(() => { const s = snackpark.session.state, p = s.players[1]; p.y = s.height + 400; }); await until(host, () => snackpark.session.state.players[1].away > 0, null, 4000); await until(host, () => !(snackpark.session.state.players[1].away > 0), null, 4000); assert.equal(await ann.text('#deaths-n'), '3');
    // Verten laster siden på nytt midt i verdenen: samme brett, samme frø
    await finish(); await host.see('#win'); await host.tap('#next'); await at(22); await sleep(500); assert.equal(await hint(ann), 'Hoppet ditt er en bro for de andre.');
    const seed = await host.page.evaluate(() => snackpark.session.state.seed);
    await host.page.reload(); await host.see('#lobby', 20000); await until(host, () => snackpark.shown.players.filter((p) => p.on).length === 2, null, 20000); assert.match(await host.text('#begin'), /Fortsett/); assert.equal(await host.page.inputValue('#from-level'), 'fortsett');
    await host.tap('#begin'); await at(22); await sleep(500); assert.equal(await host.page.evaluate(() => snackpark.session.state.seed), seed); assert.equal(await hint(host), '');
    // Hopp over, og helt til slutt: ingen skjerm mellom sola og premiene
    await host.tap('#restart'); await host.see('#ask-other'); await sleep(200); await host.tap('#ask-other'); await at(23); await finish(); await host.see('#win'); await host.tap('#next'); await at(24); await sleep(400); assert.equal(await hint(ann), '');
    // På det siste brettet kommer hintet først når noen er på nattbordet, og da hos begge
    await host.page.evaluate(() => { const s = snackpark.session.state, o = s.objects.find((q) => q.id === 'r4'), p = s.players[0]; Object.assign(p, { x: o.x + 200, y: o.y - p.h - 10, vy: 0, sup: null }); }); await sleep(900); for (const p of both) assert.equal(await hint(p), 'Ikke la sola slumre!');
    await finish(); await Promise.all(both.map((p) => p.see('#finale'))); await sleep(700); await Promise.all([host.shot('w5-finale-pc'), ann.shot('w5-finale-667')]);
    for (const p of both) { assert.equal(await p.text('#finale-title'), 'Sola er oppe!'); assert.equal(await p.text('#finale-lead'), 'Dere døde 3 ganger. Verdt det!'); assert(await p.page.isHidden('#onward')); assert(await p.page.isHidden('#win')); }
    const names = await ann.page.locator('#finale-board small').allInnerTexts(); assert.equal(new Set(names).size, 2, names.join());
    // Etterpå er det morgen på forsiden, også neste gang
    await ann.tap('#finish'); await ann.see('#start.is-morning'); await sleep(900); await ann.shot('w5-forside-667'); await ann.page.reload(); await ann.see('#start.is-morning');
    const solo = await person('Solo'); assert(await solo.page.isHidden('#start.is-morning')); await solo.write(); await solo.tap('#solo'); await solo.see('#level');
    for (let i = 20; i < 25; i++) { await solo.tap('#restart'); await solo.see('#ask-level'); await solo.page.selectOption('#ask-level', String(i)); await solo.tap('#ask-yes'); await until(solo, (l) => snackpark.shown.level === l && snackpark.shown.phase === 'play', i); await sleep(900); assert(await solo.page.isVisible('#swap')); await solo.shot(`w5-alene-${i + 1}-667`); }
    const mine = await solo.page.evaluate(() => snackpark.session.id); await solo.page.dispatchEvent('#swap', 'pointerdown'); assert.notEqual(await solo.page.evaluate(() => snackpark.session.id), mine);
    await solo.tap('#quit'); await solo.tap('#ask-yes'); await solo.page.reload(); await solo.see('#start'); await solo.tap('#solo'); await solo.see('#ask-level'); assert.equal(await solo.page.inputValue('#ask-level'), '24');
    await solo.tap('#ask-yes'); await until(solo, () => snackpark.shown?.level === 24 && snackpark.shown.phase === 'play'); await sleep(300); await solo.page.evaluate(() => { snackpark.session.state.status = 'won'; }); await solo.see('#finale'); assert.equal(await solo.text('#finale-lead'), 'Dere var oppe hele natta. Verdt det!'); await sleep(500); await solo.shot('w5-alene-finale-667');
    for (const p of both) p.page.errors = p.page.errors.filter((e) => !/WebSocket|ERR_/.test(e));
    return 'fra hotellet, hint én gang, demonstrasjon fra gjesten, poff, ny lasting i brett 23, hopp over, rett til premiene, morgen på forsiden, og øving';
  },

  // Ti spillere med lange navn i det onde kjøkkenet: alt får plass, på alle skjermer
  ...Object.fromEntries([
    ['små telefoner', [['568x320', 1], ['740x280', 1], ['320x568', 1]]],
    ['vanlige telefoner', [['667x375', 1], ['844x390', 1], ['390x844', 1]]],
    ['nettbrett og PC', [['1024x768', 1], ['1280x600', 0], ['1366x641', 0], ['1920x1080', 0]]],
  ].map(([title, sizes]) => [`det onde kjøkkenet med ti på ${title}`, async () => {
    const wrong = [];
    await Promise.all(sizes.map(async ([size, touch]) => {
      const [width, height] = size.split('x').map(Number), tall = height > width;
      const p = await person('Svigermor', touch ? { ...PHONE, viewport: { width, height } } : { viewport: { width, height } });
      const box = (sel) => p.page.locator(sel).boundingBox();
      const inside = async (what, sels) => {
        await sleep(300); await p.shot(`99-${what}-${size}`);
        for (const sel of sels) { const r = await box(sel); if (!r || r.y < -1 || r.y + r.height > height + 1 || r.x < -1 || r.x + r.width > width + 1) wrong.push(`${what} ${size}: ${sel} er utenfor ${JSON.stringify(r)}`); }
      };
      const cut = async (what, sel) => { // de to linjene på hver rad får plass i høyden
        const n = await p.page.locator(sel).evaluateAll((rows) => rows.filter((r) => { const b = r.getBoundingClientRect(), s = r.querySelector('small').getBoundingClientRect(); return s.bottom > b.bottom + 0.5; }).length);
        if (n) wrong.push(`${what} ${size}: ${n} rader er for lave`);
      };
      await makeRoom(p);
      await p.page.evaluate(() => { for (let i = 0; i < 9; i++) snackpark.session.onJoin('t' + i, { name: ['Svigerinne Liv', 'Lillesøster', 'Onkel Mønster', 'Tante Tone', 'Fetter', 'Kusine', 'Naboen', 'Hunden', 'Wilhelmina WW'][i], char: i }); });
      await p.page.selectOption('#from-level', '4');
      await p.tap('#begin'); if (tall) await p.tap('#rotate-skip');
      const finish = async () => { await p.page.evaluate(() => { for (const q of snackpark.session.state.players) q.done = true; }); await p.see('#win'); };
      await p.see('#level'); await finish(); await p.tap('#next'); await p.see('#finale');
      await inside('finale1', tall ? [] : ['#onward', '#to-market', '#again', '#finish']);
      await p.tap('#onward'); await until(p, () => snackpark.shown.level === 5 && snackpark.shown.phase === 'play');
      const kill = (cause, k, times) => p.page.evaluate(([cause, k, times]) => { const s = snackpark.session.state; s.players.forEach((q, i) => { if (i % 3 !== k) return; for (let j = 0; j <= times + i; j++) { s.pend.push({ type: 'die', cause, who: q.id, x: q.x, y: q.y }); q.deaths++; s.deathsTotal++; s.deathsLevel++; } }); }, [cause, k, times]);
      await kill('gulv', 0, 7); await kill('tidevann', 1, 6); await kill('ert', 2, 1);
      await p.see('#skip'); await sleep(200);
      await p.page.evaluate(() => { const e = document.getElementById('say'); e.classList.remove('is-gone'); e.textContent = 'Svigerinne Liv sa nei takk til grønnsaker. De kom likevel.'; });
      await inside('spill', ['#say', '#skip', '#deaths', '#quit']);
      const [a, b] = [await box('#say'), await box('#skip')];
      if (a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y) wrong.push(`${size}: høyttaleren ligger over «Hopp over brettet»`);
      for (const b of await p.page.locator('.pad__btn:visible').evaluateAll((l) => l.map((e) => e.getBoundingClientRect().toJSON()))) if (a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y) wrong.push(`${size}: høyttaleren ligger over berøringsknappene`);
      if (a.height > (width >= 1500 ? 80 : 64)) wrong.push(`${size}: høyttaleren er ${a.height} px høy`);
      await p.tap('#restart'); await p.see('#ask-other'); await inside('spørsmål', ['#ask-yes', '#ask-other', '#ask-no']); await p.tap('#ask-no');
      await p.tap('#deaths'); await inside('dødsliste', ['#scores']); await cut('dødsliste', '#scores-list .board__row'); await p.tap('#scores');
      await finish(); await inside('vunnet', tall ? [] : ['#next', '#replay']); await cut('vunnet', '#win-board .board__row');
      for (let i = 6; i < 10; i++) { await p.tap('#next'); await until(p, (l) => snackpark.shown.level === l && snackpark.shown.phase === 'play', i); await finish(); }
      await p.tap('#next'); await p.see('#finale'); await inside('finale2', tall ? [] : ['#onward', '#again', '#finish']); await cut('finale2', '#finale-board .board__row');
      // Verden 3: linja om deg selv, og premieutdelingen
      await p.tap('#onward'); await until(p, () => snackpark.shown.level === 10 && snackpark.shown.phase === 'play');
      await p.page.evaluate(() => { const e = document.getElementById('role'); e.classList.remove('is-gone'); e.textContent = 'Du er stor: tung og sterk, men får ikke plass overalt.'; });
      await inside('nattmarkedet', ['#role']);
      const r = await box('#role'); for (const b of await p.page.locator('.pad__btn:visible').evaluateAll((l) => l.map((e) => e.getBoundingClientRect().toJSON()))) if (r.x < b.x + b.width && r.x + r.width > b.x && r.y < b.y + b.height && r.y + r.height > b.y) wrong.push(`${size}: linja om deg selv ligger over berøringsknappene`);
      for (let i = 10; i < 15; i++) { await until(p, (l) => snackpark.shown.level === l && snackpark.shown.phase === 'play', i); await finish(); await p.tap('#next'); }
      await p.see('#finale'); await inside('finale3', tall ? [] : ['#again', '#finish']); await cut('finale3', '#finale-board .board__row');
    }));
    assert.deepEqual(wrong, []);
    return sizes.map((s) => s[0]).join(', ');
  }])),

  // Øv alene: første gang rett på brett 1, siden velger man selv, også underveis
  async 'øv alene i alle verdenene'() {
    const p = await person('Solo'); await p.write();
    await p.tap('#solo'); await p.see('#level');
    assert.equal(await p.text('#level-no'), '1');
    await p.tap('#restart'); await p.see('#ask-level'); await sleep(300); await p.shot('97-øv-velg-667');
    await p.page.selectOption('#ask-level', '7'); await p.tap('#ask-yes');
    await until(p, () => snackpark.shown.level === 7);
    await p.page.evaluate(() => { snackpark.session.state.players[0].y = 9999; });
    await p.see('#say:not(.is-gone)', 3000);
    await p.tap('#quit'); await p.tap('#ask-yes'); await p.see('#start');
    await p.tap('#solo'); await p.see('#ask-level'); await sleep(300); await p.shot('98-øv-igjen-667');
    assert.equal(await p.page.inputValue('#ask-level'), '7');
    await p.tap('#ask-no'); await sleep(100); assert(await p.page.isVisible('#start'));
    await p.tap('#solo'); await p.page.selectOption('#ask-level', '4'); await p.tap('#ask-yes'); await p.see('#level');
    await p.page.evaluate(() => { for (const q of snackpark.session.state.players) q.done = true; });
    await p.see('#win'); await p.tap('#next'); await p.see('#finale'); await p.tap('#onward');
    await until(p, () => snackpark.shown.level === 5 && snackpark.shown.phase === 'play');
    // Og hvert brett på Nattmarkedet, også etter ny lasting
    for (let i = 10; i < 15; i++) {
      await p.tap('#restart'); await p.see('#ask-level'); await p.page.selectOption('#ask-level', String(i)); await p.tap('#ask-yes');
      await until(p, (l) => snackpark.shown.level === l && snackpark.shown.phase === 'play', i); await sleep(500);
      if (i === 11) await p.shot('98-øv-nattmarkedet-667');
    }
    await p.tap('#quit'); await p.tap('#ask-yes'); await p.page.reload(); await p.see('#start');
    await p.tap('#solo'); await p.see('#ask-level'); assert.equal(await p.page.inputValue('#ask-level'), '14'); await p.tap('#ask-yes'); await p.see('#level');
    assert.equal(await p.text('#level-no'), '15');
    await p.page.evaluate(() => { for (const q of snackpark.session.state.players) q.done = true; }); await p.see('#win'); await p.tap('#next'); await p.see('#finale');
    assert.equal(await p.text('#finale-title'), 'For et fyrverkeri!'); await p.shot('98-øv-finale3-667');
    return 'brett 1, bytte til brett 8, husket det, rett videre fra verden 1, og alle fem på Nattmarkedet';
  },

  // Lenken i adresselinja, invitasjoner i en brukt fane, avbrutt innlogging, og sluttlista når verten går
  async 'rare veier inn og ut av rommet'() {
    const wrong = [], check = (ok, what) => { if (!ok) wrong.push(what); };
    const params = (p) => p.page.evaluate(() => new URLSearchParams(location.search).get('rom'));
    const base = `http://127.0.0.1:${web.address().port}/lek/?peer=127.0.0.1:${peerPort}`;
    // Verten kom selv fra en gammel invitasjon og lager et nytt rom: adressen skal vise det nye
    const host = await person('Vert', PC, { link: `${base}&rom=BCDF` });
    const code = await makeRoom(host);
    check(await params(host) === code, `vertens adresse viser ${await params(host)}, rommet er ${code}`);
    // To faner i samme nettleser: en ny lasting beholder navnet man hadde i rommet
    const ann = await person('Anne', PC, { context: host.context });
    await enter(ann, code);
    const bo = await person('Bo');
    await enter(bo, code);
    await host.page.locator('#lobby-picker .pick:not(.is-taken):not(.is-selected)').first().click();
    await ann.page.reload();
    await until(ann, () => window.snackpark?.session?.id);
    check(await ann.page.evaluate(() => snackpark.shown.players.find((p) => p.id === snackpark.session.id).name) === 'Anne', 'Anne fikk et annet navn etter ny lasting');
    // En fane som har hatt et eget rom, følger likevel en invitasjon til et annet
    const eva = await person('Eva', PC);
    eva.page.on('dialog', (d) => d.accept());
    await makeRoom(eva);
    await eva.page.goto(`${base}&rom=${code}`);
    await sleep(1500);
    check(await eva.page.isVisible('#start') && (await eva.text('#lead')).includes(code), 'invitasjonen åpnet det gamle rommet i stedet');
    // Avbryt og prøv igjen mens verten henger: det første forsøket skal ikke ta plassen til det andre
    if (await eva.page.isVisible('#start')) {
      for (let round = 0; round < 3; round++) {
        await host.page.evaluate(() => void setTimeout(() => { const t = Date.now(); while (Date.now() - t < 2500); }, 0));
        await sleep(50);
        await eva.page.click('#join'); await sleep(300 + 400 * round);
        await eva.page.click('#loading-stop'); await eva.page.click('#join');
        await until(eva, () => window.snackpark?.session?.id || document.getElementById('error').textContent);
        await sleep(2500);
        check(await eva.page.isVisible('#lobby'), `avbryt og prøv igjen: ${await eva.page.locator('#error').textContent()}`);
        if (await eva.page.isVisible('#lobby')) { await eva.page.click('#leave'); await eva.page.click('#ask-yes'); await eva.see('#start'); await eva.page.fill('#code', code); }
      }
    }
    // Sluttlista er premien: den skal bli stående hos gjestene til de selv går videre
    await host.page.selectOption('#from-level', '4');
    await host.tap('#begin'); await Promise.all([host, ann, bo].map((p) => p.see('#level')));
    await host.page.evaluate(() => { for (const p of snackpark.session.state.players) p.done = true; });
    await host.see('#next'); await host.tap('#next');
    await Promise.all([host, ann, bo].map((p) => p.see('#finale')));
    const list = await bo.text('#finale-board');
    await host.tap('#finish'); await host.tap('#ask-yes'); await host.see('#start');
    await sleep(1000);
    check(await bo.page.isVisible('#finale') && await bo.text('#finale-board') === list, 'sluttlista forsvant da verten gikk');
    if (await bo.page.isVisible('#finale')) {
      check(/Verten har lukket rommet/.test(await bo.text('#finale-guest')), `gjesten får ikke vite at verten er gått: ${await bo.text('#finale-guest')}`);
      await bo.shot('80-finale-uten-vert-667');
      await bo.tap('#finish'); await bo.see('#start');
    }
    assert.deepEqual(wrong, []);
    return 'adressen, nytt navn, invitasjon i brukt fane, avbryt og prøv igjen, sluttlista';
  },

  // Det som er lett å overse på små og lave skjermer
  async 'beskjeder og knapper som må synes'() {
    const wrong = [], check = (ok, what) => { if (!ok) wrong.push(what); };
    const seen = (p, sel) => p.page.locator(sel).evaluate((e) => { const r = e.getBoundingClientRect(); return Math.max(0, Math.min(r.bottom, innerHeight) - Math.max(r.top, 0)) / r.height; });
    await Promise.all([[375, 548], [360, 560], [320, 454], [375, 628], [393, 659]].map(async ([width, height]) => {
      const p = await person('Svigermor', { ...PHONE, viewport: { width, height } });
      await p.write(); await p.page.fill('#code', 'QQQQ'); await p.tap('#join'); await p.see('#error'); await sleep(200);
      const part = await seen(p, '#error');
      check(part > 0.98, `${width}x${height}: ${Math.round(part * 100)} % av feilmeldingen synes`);
      await p.shot(`81-feil-${width}x${height}`);
    }));
    // Skjermtastaturet krymper siden i noen nettlesere: den stående siden skal ikke hoppe til liggende
    const typing = await person('Morfar', { ...PHONE, viewport: { width: 360, height: 640 } });
    const way = () => typing.page.evaluate(() => getComputedStyle(document.querySelector('.start__solo')).position);
    const upright = await way();
    await typing.page.setViewportSize({ width: 360, height: 300 });
    check(await way() === upright, 'siden byttet til liggende oppsett bak tastaturet');
    // Lave PC-vinduer: startknappen og rådet synes uten å rulle
    await Promise.all([[1093, 500], [1280, 560], [1280, 600], [1366, 641]].map(async ([width, height]) => {
      const p = await person('Verten', { viewport: { width, height } });
      await makeRoom(p);
      await p.page.evaluate(() => { for (let i = 0; i < 9; i++) snackpark.session.onJoin('t' + i, { name: 'Bestemor' + i, char: i }); });
      await sleep(250);
      for (const sel of ['#begin', '#from-level', '#tip', '#share']) check(await seen(p, sel) > 0.98, `${width}x${height}: ${sel} er under kanten`);
      await p.shot(`82-lobby-${width}x${height}`);
    }));
    // Den minste telefonen på tvers: teksten på knappen får plass, også når det er for få
    for (const [width, height] of [[568, 320], [667, 331]]) {
      const p = await person('Vert', { ...PHONE, viewport: { width, height } });
      await makeRoom(p); await sleep(200);
      const cut = await p.page.evaluate(() => ['#begin', '.player--empty'].filter((s) => { const e = document.querySelector(s), r = document.createRange(); r.selectNodeContents(e); const t = r.getBoundingClientRect(), b = e.getBoundingClientRect(); return t.left < b.left || t.right > b.right || t.top < b.top + 1 || t.bottom > b.bottom - 1; }));
      check(!cut.length, `${width}x${height}: teksten går utenfor ${cut}`);
      await p.shot(`83-alene-${width}x${height}`);
    }
    // Øv alene stående på den minste: knappen for å bytte ligger ikke over tipset, og tipset nevner den
    const solo = await person('Oda', { ...PHONE, viewport: { width: 320, height: 568 } });
    await solo.write(); await solo.tap('#solo'); await solo.tap('#rotate-skip'); await sleep(300);
    const over = await solo.page.evaluate(() => { const a = document.getElementById('hint').getBoundingClientRect(), b = document.getElementById('swap').getBoundingClientRect(); return a.right > b.left && a.left < b.right && a.bottom > b.top && a.top < b.bottom; });
    check(!over, '«Bytt» ligger over tipset');
    check(/Bytt/.test(await solo.text('#hint')), 'tipset sier ikke at man må bytte figur');
    await solo.shot('84-øv-alene-320x568');
    // Vert i stående format på den smaleste: hjemknappen er på skjermen på alle brett
    const names = await solo.page.evaluate(async () => (await import('./js/levels.js')).LEVELS.map((L) => L.name));
    for (const name of names) {
      const right = await solo.page.evaluate((n) => { document.getElementById('level-name').textContent = n; document.getElementById('restart').hidden = false; return document.getElementById('quit').getBoundingClientRect().right; }, name);
      check(right <= 320, `hjemknappen er utenfor på «${name}»: ${right}`);
    }
    // På PC blir tastene stående på brett 1 til man har brukt dem, og «?» henter dem fram igjen
    const pc = await person('Peder', PC), gone = () => pc.page.evaluate(() => document.getElementById('keys').classList.contains('is-gone'));
    await pc.write(); await pc.page.click('#solo'); await pc.see('#level');
    await sleep(15000);
    check(!await gone(), 'tastehjelpen gikk bort før noen tast var brukt');
    await pc.want({ right: true }); await sleep(150); await pc.want({ jump: true }); await sleep(150); await pc.want({});
    await until(pc, () => document.getElementById('keys').classList.contains('is-gone'), null, 10000).catch(() => {});
    check(await gone(), 'tastehjelpen skal gå bort når tastene er prøvd');
    await pc.page.click('#level'); await sleep(100); if (await pc.page.evaluate(() => document.getElementById('hint').classList.contains('is-gone'))) await pc.page.click('#level');
    check(!await gone(), '«?» viser ikke tastene igjen');
    // Tipset følger med: er noen kommet til flåten på brett 2, handler det om den
    const hint = async (x) => { await pc.page.evaluate((x) => { const q = snackpark.session.state.players[0]; q.x = x * 40; q.y = 400; }, x); await sleep(300); await pc.page.click('#level'); if (await pc.page.evaluate(() => document.getElementById('hint').classList.contains('is-gone'))) await pc.page.click('#level'); return pc.text('#hint'); };
    await pc.page.evaluate(() => snackpark.session.start(1));
    check(/Først over muren/.test(await hint(8)), 'feil tips ved muren');
    check(/på flåten/.test(await hint(62)), 'tipset nevner ikke flåten når man står der');
    assert.deepEqual(wrong, []);
    return 'feilmelding, tastatur, lave PC-vinduer, små telefoner, øv alene og tastehjelp';
  },

  // Mange telefoner i samme stue: en gjest hører bare sine egne hopp, knapper og fall. Verten spiller resten.
  async 'lyd bare av det man gjør selv'() {
    const host = await person('Vert'), ann = await person('Anne'), bo = await person('Bo');
    const code = await makeRoom(host);
    await enter(ann, code); await enter(bo, code);
    await host.tap('#begin'); await Promise.all([host, ann, bo].map((p) => p.see('#level')));
    await sleep(800);
    for (const p of [host, ann, bo]) await p.page.evaluate(() => { window.played = []; const play = snackpark.audio.play; snackpark.audio.play = (type) => { played.push(type); return play.call(snackpark.audio, type); }; });
    await host.page.evaluate((id) => { // Bo står på en knapp, og faller så utfor
      const s = snackpark.session.state, p = s.players.find((q) => q.id === id), b = s.objects.find((o) => o.id === 'k0');
      p.x = b.x + 2; p.y = b.y + 8 - 40;
      setTimeout(() => { p.y = 9999; }, 700);
    }, bo.id);
    await sleep(1900);
    const heard = await Promise.all([host, ann, bo].map((p) => p.page.evaluate(() => played.filter((t) => t === 'button' || t === 'fall').join())));
    assert.deepEqual(heard, ['button,fall', '', 'button,fall']);
    return 'knapp og fall høres hos verten og den det gjelder';
  },

  // Små stående telefoner, og en gjest som bruker tid på å snu telefonen
  async 'smale telefoner og tipset'() {
    const sizes = [[320, 568], [360, 640], [375, 667], [390, 664]];
    await Promise.all(sizes.map(async ([width, height]) => {
      const p = await person('Svigermor', { ...PHONE, viewport: { width, height } });
      await makeRoom(p);
      await p.page.evaluate(() => { for (let i = 0; i < 9; i++) snackpark.session.onJoin('t' + i, { name: 'Bestemor' + i, char: i }); document.getElementById('room-code').textContent = 'MWWM'; });
      await sleep(250); await p.shot(`52-lobby-${width}`);
      const r = await p.page.evaluate(() => {
        const range = document.createRange(); range.selectNodeContents(document.getElementById('room-code'));
        const c = range.getBoundingClientRect(), box = (id) => document.getElementById(id).getBoundingClientRect(), s = box('share');
        const cut = ['begin', 'share'].filter((id) => document.getElementById(id).scrollWidth > document.getElementById(id).clientWidth);
        return { hit: c.right > s.left && c.bottom > s.top && c.top < s.bottom, right: Math.max(c.right, box('leave').right, box('begin').right), cut };
      });
      assert(!r.hit && r.right <= width && !r.cut.length, `${width}: ${JSON.stringify(r)}`);
      // Resultatlisten kan rulles med fingeren til den siste knappen
      await p.tap('#begin'); await p.tap('#rotate-skip'); await sleep(200);
      await p.page.evaluate(() => { for (const q of snackpark.session.state.players) q.done = true; });
      await p.see('#win'); await sleep(500);
      const x = width / 2;
      await p.down(1, x, height * 0.8); for (let y = height * 0.8; y > 60; y -= 25) { await p.move(1, x, y); await sleep(16); } await p.up(1);
      await sleep(500);
      const b = await p.page.locator('#replay').boundingBox();
      assert(b.y + b.height <= height, `${width}: "Spill igjen" kan ikke nås, ${JSON.stringify(b)}`);
    }));
    // Tipset venter på den som ikke har snudd telefonen, og på brett 1 til man har prøvd begge deler
    const host = await person('Vert'), ann = await person('Anne', { ...PHONE, viewport: { width: 390, height: 664 } });
    await enter(ann, await makeRoom(host));
    await host.page.evaluate(() => { for (let i = 0; i < 8; i++) snackpark.session.onJoin('t' + i, { name: 'Onkel' + i, char: i }); });
    await sleep(300);
    const wait = await ann.page.locator('#guest-wait').boundingBox();
    assert(wait.y + wait.height <= 665, 'gjesten ser ikke at det bare er å vente');
    await host.tap('#begin'); await ann.see('#rotate'); await sleep(12000);
    await ann.page.setViewportSize({ width: 664, height: 390 }); await sleep(300);
    const shows = (p) => p.page.evaluate(() => !document.getElementById('hint').classList.contains('is-gone'));
    assert(await shows(ann), 'tipset var borte før telefonen var snudd');
    assert(await shows(host), 'på brett 1 blir tipset stående til man har gått og hoppet');
    await host.want({ right: true }); await sleep(100); await host.want({ jump: true }); await sleep(100); await host.want({}); await sleep(200);
    assert(!await shows(host), 'tipset skulle gå bort');
    await host.tap('#level'); assert(await shows(host), 'tipset skal kunne hentes fram igjen');
    return sizes.map((s) => s.join('x')).join(', ') + ', tipset venter på den som snur telefonen';
  },

  // En forklaring kommer av seg selv bare én gang. Står man fast, vinker spørsmålstegnet i stedet
  async 'tipsene kommer én gang'() {
    const p = await person('Solo', PC);
    await p.page.route(/js\/main\.js/, async (r) => { const a = await r.fetch(), b = await a.text(); assert(b.includes('STUCK = 75000')); await r.fulfill({ response: a, body: b.replace('STUCK = 75000', 'STUCK = 2500') }); });
    await p.page.reload(); await p.write(); await p.tap('#solo'); await p.see('#level');
    const gone = (id) => p.page.evaluate((id) => document.getElementById(id).classList.contains('is-gone'), id);
    const waves = () => p.page.evaluate(() => !!document.querySelector('.hud__help.is-waving'));
    assert(!await gone('hint') && !await gone('keys'), 'første gang skal begge forklaringene vises');
    await p.want({ right: true }); await sleep(100); await p.want({ jump: true }); await sleep(100); await p.want({});
    await p.page.click('#level'); assert(await gone('hint'), 'tipset lar seg ikke lukke');
    let seen = false; for (let i = 0; i < 70 && !seen; i++) { await sleep(100); seen = await waves(); assert(await gone('hint'), 'tipset kom tilbake av seg selv'); }
    assert(seen, 'spørsmålstegnet vinket ikke da man sto fast');
    await p.page.click('#level'); assert(!await gone('hint'), 'spørsmålstegnet henter ikke fram tipset');
    await p.page.click('#restart'); await sleep(300); if (await p.page.locator('#ask').isVisible()) await p.page.click('#ask-yes');
    await sleep(700); assert(await gone('hint'), 'tipset kom igjen da brettet startet på nytt');
    return 'tipset og tastene én gang, så vinker spørsmålstegnet';
  },

  // Brett som har et eget råd til den som står fast, sier det. I verden 2 gjorde ingen av dem det
  async 'rådet til den som står fast'() {
    const p = await person('Solo', PC);
    await p.page.route(/js\/main\.js/, async (r) => { const a = await r.fetch(), b = await a.text(); await r.fulfill({ response: a, body: b.replace('STUCK = 75000', 'STUCK = 2500') }); });
    await p.page.reload(); await p.write(); await p.tap('#solo'); await p.see('#level');
    const want = await p.page.evaluate(async () => (await import('./js/levels.js')).LEVELS.map((L, i) => [i, L.stuckHint, L.stuckFrom]).filter((l) => l[1] && !l[2]));
    assert(want.length > 2, `${want.length} brett`);
    for (const [i, text] of want) {
      await p.page.evaluate((i) => snackpark.session.start(i), i); await until(p, (i) => snackpark.shown.level === i && snackpark.shown.phase === 'play', i);
      assert.notEqual(await p.text('#hint'), text, `brett ${i + 1}: rådet kom med en gang`);
      await until(p, (t) => { const e = document.getElementById('hint'); return e.textContent === t && !e.classList.contains('is-gone'); }, text, 9000).catch(() => assert.fail(`brett ${i + 1}: rådet kom aldri`));
    }
    return `brett ${want.map((l) => l[0] + 1).join(', ')}`;
  },

  // Linja om deg selv: hver setning én gang, helt borte etterpå, og aldri over figurene på en stående telefon
  async 'linja om deg selv går bort'() {
    const sizes = [PHONE, { ...PHONE, viewport: { width: 390, height: 844 } }], wrong = [];
    await Promise.all(sizes.map(async (size, i) => {
      const p = await person(['Mina', 'Jonas'][i], size), tall = size.viewport.height > 700;
      await p.write(); await p.tap('#solo'); if (tall) await p.tap('#rotate-skip');
      const line = () => p.page.evaluate(() => { const e = document.getElementById('role'), r = e.getBoundingClientRect(); return { text: e.textContent, gone: e.classList.contains('is-gone'), see: +getComputedStyle(e).opacity, top: r.top, bottom: r.bottom, hint: document.getElementById('hint').getBoundingClientRect().bottom }; });
      const grow = (w, h) => p.page.evaluate(([w, h]) => { for (const q of snackpark.session.state.players) { q.w = w; q.h = h; } }, [w, h]);
      await p.page.evaluate(() => snackpark.session.start(13 - 1)); await until(p, () => snackpark.shown.level === 12 && snackpark.shown.phase === 'play');
      await grow(64, 72); await until(p, () => /Du er stor/.test(document.getElementById('role').textContent) && !document.getElementById('role').classList.contains('is-gone'), null, 6000);
      const now = await line(); await p.shot(`w3-linja-${size.viewport.width}`);
      if (await p.page.evaluate(() => { const a = document.getElementById('role').getBoundingClientRect(), b = document.getElementById('swap').getBoundingClientRect(); return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top; })) wrong.push(`${size.viewport.width}: linja ligger bak «Bytt»`);
      if (tall && (now.top < now.hint || now.bottom > 844 * 0.45)) wrong.push(`stående: linja ligger på ${now.top}-${now.bottom}, tipset slutter på ${now.hint}`);
      await sleep(8600); const later = await line(); if (later.see > 0.02) wrong.push(`${size.viewport.width}: fortsatt synlig (${later.see}) etter at den er lest`);
      await grow(40, 44); await sleep(1500); await grow(64, 72); await sleep(1500);
      if (!(await line()).gone) wrong.push(`${size.viewport.width}: samme setning kom igjen`);
      // Når man flyr opp i fyrverkeriet, er det ingenting å trykke på
      await p.page.evaluate(() => { snackpark.session.start(14); }); await until(p, () => snackpark.shown.level === 14 && snackpark.shown.phase === 'play');
      if (!await p.page.isVisible('.pad__btn--jump')) wrong.push('knappene mangler på brett 15');
      await p.page.evaluate(() => { window.up = setInterval(() => { for (const q of snackpark.session.state.players) q.fly = q.fly || { t: 0 }; }, 5); }); await sleep(400);
      const seen = await p.page.evaluate(() => [getComputedStyle(document.getElementById('pad')).display, document.getElementById('hint').classList.contains('is-gone')]);
      if (seen[0] !== 'none' || !seen[1]) wrong.push(`${size.viewport.width}: knapper eller tips over fyrverkeriet (${seen})`);
      await p.page.evaluate(() => clearInterval(up));
    }));
    assert.deepEqual(wrong, []);
    return '667x375 og 390x844';
  },

  // Flere fingre på en gang, gli mellom knappene, og ingen knapper som henger
  async 'knappene under flere fingre'() {
    const p = await person('Solo');
    await p.write();
    await p.tap('#solo');
    await p.see('#level');
    const now = () => p.page.evaluate(() => { const i = snackpark.input.now; return ['left', 'right', 'jump'].filter((k) => i[k]).join('+'); });
    const [l, r, j] = [await p.spot('left'), await p.spot('right'), await p.spot('jump')];
    await p.down(1, ...r); assert.equal(await now(), 'right');
    await p.down(2, ...j); assert.equal(await now(), 'right+jump', 'hold høyre og trykk hopp');
    await p.shot('20-øving-667');
    await p.up(2); assert.equal(await now(), 'right');
    await p.move(1, ...l); assert.equal(await now(), 'left', 'gli til venstre');
    await p.move(1, l[0] + 20, l[1] - 90); assert.equal(await now(), 'left', 'tommelen kan gli ut av knappen');
    await p.down(2, j[0] - 60, j[1] - 80); assert.equal(await now(), 'left+jump', 'hopp litt utenfor knappen');
    await p.cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
    assert.equal(await now(), '', 'touchcancel slipper alt');
    await p.down(1, ...r); assert.equal(await now(), 'right');
    await p.page.evaluate(() => window.dispatchEvent(new Event('blur'))); assert.equal(await now(), '', 'blur slipper alt');
    await p.move(1, r[0] + 3, r[1]); assert.equal(await now(), '', 'en finger fra før blur teller ikke');
    await p.up(1);
    await p.down(1, ...r);
    await p.page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, value: true }); document.dispatchEvent(new Event('visibilitychange')); });
    assert.equal(await now(), '', 'skjult side slipper alt');
    await p.page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, value: false }); document.dispatchEvent(new Event('visibilitychange')); });
    await p.up(1);
    await p.tap('#mute'); assert(await p.page.evaluate(() => snackpark.audio.muted), 'de små knappene må virke med finger');
    await p.tap('#quit'); await p.see('#ask'); await p.tap('#ask-no');
    await p.page.waitForSelector('#ask', { state: 'hidden' });
    // Øv alene: bytt figur mens den andre står stille
    const at = () => p.page.evaluate(() => snackpark.session.state.players.map((q) => Math.round(q.x)));
    const a = await at();
    await p.down(1, ...r); await sleep(400);
    const box = await p.page.locator('#swap').boundingBox();
    await p.down(3, box.x + 20, box.y + 20); await p.up(3);
    assert.equal(await now(), 'right', 'å trykke på bytt skal ikke slippe retningen');
    await p.up(1); assert.equal(await now(), ''); await sleep(300);
    const b = await at();
    assert(b[0] > a[0] || b[1] > a[1]);
    const who = await p.page.evaluate(() => snackpark.session.id);
    assert.equal(who, 'p2');
    // Tastatur på samme enhet: knappene blir borte, og kommer tilbake ved berøring
    await p.page.keyboard.down('KeyD'); assert.equal(await now(), 'right'); await sleep(50);
    assert(await p.page.isHidden('#pad'));
    await p.page.keyboard.up('KeyD'); assert.equal(await now(), '');
    await p.down(1, 100, 200); await p.up(1);
    assert(await p.page.isVisible('.pad__btn--jump'));
    return 'to fingre, gli, slipp, avbrudd, blur, skjult side, bytt figur og tastatur';
  },

  // Fullt hus: PC-en er vert, ni gjester på telefon og PC, og en ellevte som ikke får plass
  async 'ti spillere, fra rommet til premieutdelingen'() {
    const names = ['Kari', 'Lillebror', 'Onkel Ole', 'Tante Tone', 'Bestefar', 'Svigermor', 'Fetter', 'Kusine', 'Naboen'];
    const devices = [PHONE, BIG_PHONE, PC, PHONE, { ...PHONE, viewport: { width: 1024, height: 768 } }, PHONE, PHONE, PHONE, PHONE];
    const host = await person('Verten', { viewport: { width: 1920, height: 1080 } });
    host.id = 'p1';
    const code = await makeRoom(host);
    const guests = await Promise.all(names.map((n, i) => person(n, devices[i], { calm: i > 0 })));
    for (const g of guests) await enter(g, code);
    const all = [host, ...guests];
    const last = await person('Ellevte');
    await last.write(); await last.page.fill('#code', code); await last.tap('#join');
    await last.see('#error');
    assert.match(await last.text('#error'), /fullt/);
    await last.shot('30-fullt-667'); await last.page.close();
    await sleep(300);
    const [kari, lille, ole] = guests;
    await Promise.all([host.shot('31-lobby10-1920'), kari.shot('31-lobby10-667'), lille.shot('31-lobby10-844'), ole.shot('31-lobby10-1366'), guests[4].shot('31-lobby10-1024')]);
    await host.tap('#begin');
    await Promise.all(all.map((p) => p.see('#level')));
    let shot = false;
    const ms = await playWithFingers(host, all, { max: 70000, done: async (r) => {
      if (!shot && r.tick > 420) { shot = true; await Promise.all([host.shot('32-spill10-1920'), kari.shot('32-spill10-667'), lille.shot('32-spill10-844')]); }
    } });
    assert.equal(await host.page.evaluate(() => snackpark.shown.phase), 'win', `brett 1 med ti ble ikke vunnet: ${await host.page.evaluate(() => bots.where(snackpark.session.state) + ' tikk ' + snackpark.session.state.tick)}`);
    // Hopper fram: late som de har falt, og gå gjennom resten av brettene til premieutdelingen
    const falls = [2, 14, 5, 5, 9, 1, 14, 3, 7, 1];
    for (let level = 1; level < 5; level++) {
      await host.see('#next'); await sleep(100); await host.tap('#next');
      await until(kari, (l) => snackpark.shown.level === l && snackpark.shown.phase === 'play', level);
      if (level === 2) await host.page.evaluate((falls) => { const s = snackpark.session.state; s.players.forEach((p, i) => { p.deaths += falls[i]; s.deathsTotal += falls[i]; s.deathsLevel += falls[i]; }); }, falls);
      await sleep(300);
      if (level === 2) { await kari.tap('#deaths'); await sleep(300); await kari.shot('33-dødsliste10-667'); await kari.tap('#scores'); await host.page.click('#deaths'); await sleep(200); await host.shot('33-dødsliste10-1920'); await host.page.click('#scores'); }
      await host.page.evaluate(() => { for (const p of snackpark.session.state.players) p.done = true; });
      await kari.see('#win');
      if (level === 2) { await sleep(500); await Promise.all([kari.shot('34-vunnet10-667'), lille.shot('34-vunnet10-844'), host.shot('34-vunnet10-1920'), ole.shot('34-vunnet10-1366')]); }
    }
    await host.see('#next'); await host.tap('#next');
    await Promise.all(all.map((p) => p.see('#finale')));
    const lists = await Promise.all(all.map(deaths));
    assert(lists.every((l) => l === lists[0]), lists.join('\n'));
    const boards = await Promise.all(all.map((p) => p.text('#finale-board')));
    assert(boards.every((b) => b === boards[0]));
    await sleep(400);
    await Promise.all([kari.shot('35-finale10-667'), lille.shot('35-finale10-844'), host.shot('35-finale10-1920'), ole.shot('35-finale10-1366'), guests[4].shot('35-finale10-1024')]);
    // Ny runde fra rommet: telleren er nullet
    await host.tap('#again');
    await Promise.all(all.map((p) => p.see('#lobby')));
    await host.tap('#begin');
    await kari.see('#level');
    await until(kari, () => snackpark.shown.total === 0 && snackpark.shown.players.every((p) => p.deaths === 0));
    return `ti med fingrene gjennom brett 1 på ${(ms / 1000).toFixed(0)} s, samme premieliste på alle ti, ny runde fra null`;
  },

  // Uten kontakt med koblingstjenesten: forståelig beskjed, og øving virker likevel
  async 'uten nett kan man øve alene'() {
    const p = await person('Oda', BIG_PHONE, { link: `http://127.0.0.1:${web.address().port}/lek/?peer=127.0.0.1:9` });
    await p.tap('#create'); await p.see('#error');
    assert.match(await p.text('#error'), /navnet ditt/);
    await p.write(); await p.tap('#create'); await p.see('#loading');
    await p.shot('40-laster-844');
    await p.see('#error');
    assert.match(await p.text('#error'), /øve alene/);
    await sleep(200);
    await p.shot('41-uten-nett-844');
    p.page.errors.length = 0; // nettleseren skriver selv at koblingen feilet
    await p.tap('#solo'); await p.see('#level'); await sleep(400);
    await p.shot('42-øving-844');
    // Roboten styrer den ene, så den andre
    await p.page.evaluate(async () => { window.bots = await import('./test/sim.test.mjs'); window.botMemory = {}; });
    let still = 0, since = Date.now();
    while (await p.page.evaluate(() => snackpark.shown.phase) === 'play') {
      const w = await p.page.evaluate(() => bots.botInputs(snackpark.session.state, botMemory)[snackpark.session.id] || {});
      still = w.left || w.right || w.jump ? 0 : still + 1;
      if (still > 12 || Date.now() - since > 4000) {
        await p.want({}); const b = await p.page.locator('#swap').boundingBox();
        if (b) { await p.down(3, b.x + 20, b.y + 20); await p.up(3); }
        still = 0; since = Date.now();
      } else await p.want(w);
      assert(Date.now() - since < 60000);
    }
    await p.want({});
    await p.see('#win'); await sleep(400);
    await p.shot('43-øving-vunnet-844');
    return 'brett 1 øvd alene med to figurer';
  },

  // De vanskelige brettene med fire på hver sin skjerm. Tar ett til fire minutter hver, for robotene er
  // laget for null forsinkelse, så disse kjøres bare når man ber om dem: node e2e.cjs "hele brett 3"
  ...Object.fromEntries([2, 3, 4, 5].map((nr) => [`hele brett ${nr} med fingrene`, async () => {
    const host = await person('Vert'), all = [host, await person('Anne', BIG_PHONE), await person('Bo'), await person('Peder', PC)];
    host.id = 'p1';
    const code = await makeRoom(host);
    for (const g of all.slice(1)) await enter(g, code);
    await host.page.selectOption('#from-level', String(nr - 1));
    await host.tap('#begin');
    await Promise.all(all.map((p) => p.see('#level')));
    const ms = await playWithFingers(host, all, { max: 240000 });
    assert.equal(await host.page.evaluate(() => snackpark.shown.phase), 'win', `ikke vunnet: ${await host.page.evaluate(() => bots.where(snackpark.session.state))}`);
    await Promise.all(all.map((p) => p.see('#win')));
    const lists = await Promise.all(all.map(deaths));
    assert(lists.every((l) => l === lists[0]), lists.join('\n'));
    return `vunnet på ${(ms / 1000).toFixed(0)} s, ${JSON.parse(lists[0]).total} fall, samme tall hos alle`;
  }])),

  // Hele spillet i ett strekk, fra rommet til premieutdelingen, med tre telefoner og en PC. Ingen snarveier.
  async 'hele spillet med fingrene'() {
    const host = await person('Vert'), ann = await person('Anne', BIG_PHONE), bo = await person('Bo'), pc = await person('Peder', PC), all = [host, ann, bo, pc];
    host.id = 'p1';
    const code = await makeRoom(host);
    for (const g of all.slice(1)) await enter(g, code);
    await host.tap('#begin');
    const said = [];
    let before = 0;
    for (let level = 0; level < 5; level++) {
      await Promise.all(all.map((p) => until(p, (l) => snackpark.shown.level === l && snackpark.shown.phase === 'play', level)));
      let next = 300;
      const ms = await playWithFingers(host, all, { max: 300000, done: async (r) => {
        if (SHOTS && r.tick > next) { next += 900; const n = `70-brett${level + 1}-${String(r.tick).padStart(5, '0')}`; await Promise.all([ann.shot(`${n}-844`), pc.shot(`${n}-pc`), bo.shot(`${n}-667`)]); }
      } });
      assert.equal(await host.page.evaluate(() => snackpark.shown.phase), 'win', `brett ${level + 1} ikke vunnet: ${await host.page.evaluate(() => bots.where(snackpark.session.state))}`);
      await Promise.all(all.map((p) => p.see('#win')));
      const lists = await Promise.all(all.map(deaths)), now = JSON.parse(lists[0]);
      assert(lists.every((l) => l === lists[0]), lists.join('\n'));
      assert.equal(now.players.reduce((a, q) => a + q[2], 0), now.total);
      assert(now.total >= before, 'tallet skal aldri gå ned mellom brettene');
      said.push(`brett ${level + 1} ${(ms / 1000).toFixed(0)} s, ${now.total - before} fall`);
      console.log('    ' + said.at(-1));
      before = now.total;
      await sleep(600);
      await Promise.all([ann.shot(`71-vunnet${level + 1}-844`), pc.shot(`71-vunnet${level + 1}-pc`)]);
      await host.tap('#next');
    }
    await Promise.all(all.map((p) => p.see('#finale')));
    const boards = await Promise.all(all.map((p) => p.text('#finale-board')));
    assert(boards.every((b) => b === boards[0]), boards.join('\n--\n'));
    await sleep(600);
    await Promise.all([ann.shot('72-finale-844'), pc.shot('72-finale-pc'), bo.shot('72-finale-667')]);
    return `alle fem brettene, ${before} fall, samme liste hos alle fire`;
  },

  // Hver skjerm i hver størrelse: ingenting på tvers, og knappene man trenger er synlige uten å rulle
  ...Object.fromEntries([
    ['alle størrelser', [['568x320', 1], ['667x375', 1], ['844x390', 1], ['375x667', 1], ['390x844', 1], ['1280x720', 0], ['1366x768', 0], ['1920x1080', 0]]],
    ['alle størrelser med nettleserlinjer', [['1280x600', 0], ['1366x641', 0], ['1536x730', 0], ['1024x768', 1], ['740x280', 1], ['667x325', 1]]], // det som er igjen når faner og adresselinje har tatt sitt
  ].map(([title, sizes]) => [title, async () => {
    await Promise.all(sizes.map(async ([size, touch]) => {
      const [width, height] = size.split('x').map(Number), tall = height > width;
      const device = touch ? { ...PHONE, viewport: { width, height } } : { viewport: { width, height } };
      const p = await person('Svigermor', device);
      const check = async (what, buttons) => {
        await sleep(250);
        await p.shot(`50-${what}-${size}`);
        const wide = await p.page.evaluate(() => Math.max(...[...document.querySelectorAll('.screen, .panel, .lobby')].filter((e) => e.offsetParent !== null || e.offsetWidth).map((e) => e.scrollWidth - e.clientWidth)));
        assert(wide <= 0, `${what} ${size}: ${wide} px for bredt`);
        for (const b of buttons) {
          const r = await p.page.locator(b).boundingBox();
          assert(r && r.y >= 0 && r.y + r.height <= height + 1 && r.x >= 0 && r.x + r.width <= width + 1, `${what} ${size}: ${b} er utenfor skjermen ${JSON.stringify(r)}`);
        }
      };
      const low = height <= 480 && !tall; // der viker logoen for en feilmelding
      await p.write();
      await check('start', ['.logo', '#name', '#create', '#join', '#solo']);
      await p.page.fill('#code', 'QQQQ'); await p.tap('#join'); await p.see('#error');
      await check('feil', ['#name', '#error', '#create', '#join', ...tall ? [] : ['#solo'], ...low ? [] : ['.logo']]);
      const guest = await person('Fetter', device, { link: p.page.url() + '&rom=MWWM' }), own = p.page;
      p.page = guest.page; // samme sjekk på siden man får fra en invitasjon
      assert.match(await guest.text('#lead'), /invitert til rom MWWM/);
      await check('invitert', ['#lead', '#name', '#join', '#create', '#solo']);
      const clipped = await guest.page.evaluate(() => { const e = document.getElementById('code'); return e.scrollWidth - e.clientWidth; });
      assert(clipped <= 0, `${size}: romkoden er kuttet ${clipped} px`);
      p.page = own; await guest.page.close();
      const code = await makeRoom(p), g = await person('Bo');
      await enter(g, code);
      await until(p, () => snackpark.session.canStart());
      await check('lobby', ['#begin', '#share']);
      await p.tap('#leave'); await p.see('#ask'); await check('spørsmål', ['#ask-yes', '#ask-no']); await p.tap('#ask-no');
      await p.tap('#begin');
      if (tall) { await p.see('#rotate'); await p.tap('#rotate-skip'); await p.page.waitForSelector('#rotate', { state: 'hidden' }); }
      await p.see('#level');
      await p.page.evaluate(() => { const s = snackpark.session.state; for (let i = 0; i < 8; i++) snackpark.session.onJoin('t' + i, { name: ['Bestemor', 'Lillesøster', 'Onkel', 'Tante', 'Fetter', 'Kusine', 'Naboen', 'Hunden'][i], char: i }); s.players.forEach((q, i) => { q.deaths = i * 3 % 11; }); s.deathsTotal = 41; s.deathsLevel = 9; });
      await sleep(600);
      await check('spill', ['#mute', '#quit', '#deaths', ...touch ? ['.pad__btn--jump', '.pad__btn--left'] : []]);
      await p.tap('#deaths'); await check('dødsliste', ['#scores']); await p.tap('#scores');
      await p.page.evaluate(() => { for (const q of snackpark.session.state.players) q.done = true; });
      await p.see('#win'); await check('vunnet', ['#next', '#replay']);
      for (let i = 0; i < 4; i++) {
        await p.tap('#next'); await until(p, (l) => snackpark.shown.level === l && snackpark.shown.phase === 'play', i + 1);
        if (i === 0) await sleep(300);
        if (size === '667x375' || size === '1366x768') { await sleep(500); await p.shot(`51-brett${i + 2}-${size}`); }
        await p.page.evaluate(() => { for (const q of snackpark.session.state.players) q.done = true; });
        await p.see('#next');
      }
      await p.tap('#next'); await p.see('#finale'); await check('finale', tall ? [] : ['#again', '#finish']);
      await p.tap('#finish'); await p.see('#ask'); await p.tap('#ask-yes'); await p.see('#start');
    }));
    return sizes.map((s) => s[0]).join(', ');
  }])),

  // Hvor lang tid går det fra fingeren treffer til figuren rører seg på gjestens egen skjerm?
  async 'forsinkelse hos en gjest'() {
    const host = await person('Vert'), ann = await person('Anne');
    await enter(ann, await makeRoom(host));
    await host.tap('#begin');
    await ann.see('#level');
    await sleep(1000);
    await ann.page.evaluate(() => {
      window.lag = { walk: [], jump: [] };
      let pressed = null;
      document.addEventListener('touchstart', (e) => { const w = e.target.closest('.pad__btn--jump') ? 'jump' : 'walk'; pressed = { w, t: performance.now(), from: null }; }, true);
      const { session } = snackpark, frame = session.frame;
      session.frame = (now) => {
        const out = frame(now), p = out?.view.players.find((q) => q.id === session.id);
        if (p && pressed) {
          pressed.from ??= { x: p.x, y: p.y };
          if (Math.abs(p.x - pressed.from.x) > 0.5 || Math.abs(p.y - pressed.from.y) > 0.5) { lag[pressed.w].push(performance.now() - pressed.t); pressed = null; }
        }
        return out;
      };
    });
    for (let i = 0; i < 16; i++) {
      await ann.want(i % 2 ? { jump: true } : i % 4 ? { left: true } : { right: true });
      await sleep(180 + 17 * (i % 5));
      await ann.want({});
      await sleep(700);
    }
    const lag = await ann.page.evaluate(() => lag), mid = (a) => Math.round(a.sort((x, y) => x - y)[a.length >> 1]);
    assert(lag.walk.length > 5 && lag.jump.length > 5);
    return `gå ${mid(lag.walk)} ms, hoppe ${mid(lag.jump)} ms (midterste måling, uten nettforsinkelse)`;
  },
};

// ---------------------------------------------------------------- kjør

async function main() {
  const filter = process.argv[2] || '';
  if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
  web = await startWeb();
  const peers = await startPeers();
  peerPort = peers.port;
  let bad = 0;
  for (const [name, run] of Object.entries(tests)) {
    if (!name.includes(filter) || (!filter && name.startsWith('hele'))) continue;
    const t = Date.now();
    browser = await chromium.launch({ args: ['--autoplay-policy=user-gesture-required'] });
    try {
      const said = await run();
      const errors = browser.contexts().flatMap((c) => c.pages()).flatMap((p) => p.errors || []);
      assert.deepEqual(errors, [], 'feil i konsollen');
      console.log(`OK   ${name}${said ? `: ${said}` : ''} (${((Date.now() - t) / 1000).toFixed(1)} s)`);
    } catch (e) {
      bad++;
      const errors = browser.contexts().flatMap((c) => c.pages()).flatMap((p) => p.errors || []);
      console.log(`FEIL ${name}: ${e.stack}\n${errors.join('\n')}`);
      if (SHOTS) for (const [i, p] of browser.contexts().flatMap((c) => c.pages()).entries()) await p.screenshot({ path: path.join(SHOTS, `feil-${i}.png`) }).catch(() => {});
    }
    await browser.close();
  }
  assert.deepEqual([...outside], [], 'siden snakket med noen utenfor');
  web.closeAllConnections?.(); web.close();
  process.exit(bad ? 1 : 0);
}
main();
