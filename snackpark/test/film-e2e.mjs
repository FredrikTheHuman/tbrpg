// Filmene i ekte nettlesere, koblet sammen med WebRTC gjennom en lokal PeerServer.
//   SNACK_TEST_MODULES=<mappe med node_modules/peer> node snackpark/test/film-e2e.mjs [del av et navn]
//   SNACK_SHOTS=<mappe>   lagrer skjermbilder dit
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url), { chromium } = require('playwright');
const { PeerServer } = require(require.resolve('peer', { paths: [process.env.SNACK_TEST_MODULES || process.cwd()] }));
const ROOT = fileURLToPath(new URL('../', import.meta.url)), SHOTS = process.env.SNACK_SHOTS;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PHONE = { viewport: { width: 667, height: 375 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, BIG = { ...PHONE, viewport: { width: 844, height: 390 } }, TALL = { ...PHONE, viewport: { width: 390, height: 844 } }, PC = { viewport: { width: 1366, height: 768 } };
let browser, web, peerPort, pretend = false; // pretend: to brett til, som om verden 3 fantes. Bare her, aldri i spillet

async function person(name, device = PHONE, { param = '&film=1', context } = {}) {
  context ??= await browser.newContext(device);
  const page = await context.newPage(); page.errors = [];
  page.on('pageerror', (e) => page.errors.push(String(e.stack || e)));
  page.on('console', (m) => (m.type() === 'error' || /^film/.test(m.text())) && page.errors.push(m.text()));
  await page.goto(`http://127.0.0.1:${web.address().port}/?peer=127.0.0.1:${peerPort}${param}`);
  const me = { name, page, context,
    tap: (sel) => (device.hasTouch ? page.tap(sel) : page.click(sel)), see: (sel, timeout = 15000) => page.waitForSelector(sel, { state: 'visible', timeout }), text: (sel) => page.locator(sel).innerText(),
    until: (fn, arg, timeout = 15000) => page.waitForFunction(fn, arg, { timeout, polling: 40 }),
    film: () => page.evaluate(() => { const f = snackpark.shown?.phase === 'film' && snackpark.session.film(performance.now()); return f ? { name: f.name, at: f.at, cast: f.cast.length, wall: Date.now() } : null; }),
    shot: async (file) => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${file}.png`) }); } };
  return me;
}
async function makeRoom(host) { await host.page.fill('#name', host.name); await host.tap('#create'); await host.see('#lobby'); return host.text('#room-code'); }
async function enter(p, code, want = '#lobby') { await p.page.fill('#name', p.name); await p.page.fill('#code', code); await p.tap('#join'); await p.see(want); }
// Hvor langt unna hverandre er de? Klokka på veggen trekkes fra, siden de ikke spørres i samme øyeblikk.
async function apart(...all) {
  const f = await Promise.all(all.map((p) => p.film())); assert(f.every(Boolean), `ikke alle ser film: ${JSON.stringify(f)}`); assert.equal(new Set(f.map((x) => x.name)).size, 1, 'ulike filmer');
  const zero = f.map((x) => x.at - x.wall / 1000); return Math.max(...zero) - Math.min(...zero);
}
const painted = (p) => p.page.evaluate(() => { const c = document.getElementById('film-canvas'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, seen = new Set(); for (let i = 0; i < d.length; i += 4 * 997) seen.add((d[i] >> 4) * 256 + (d[i + 1] >> 4) * 16 + (d[i + 2] >> 4)); return seen.size; });

const tests = {
  async 'alle ser det samme, en kommer sent, en laster på nytt, og brettet begynner av seg selv'() {
    const host = await person('Vert', PC), ann = await person('Anne'), bo = await person('Bo', BIG, { param: '' }), code = await makeRoom(host); // Bo har ikke bedt om film, men følger verten
    await enter(ann, code); await enter(bo, code); await host.tap('#begin');
    await Promise.all([host, ann, bo].map((p) => p.see('#film'))); await sleep(1100);
    let gap = await apart(host, ann, bo); assert(gap < 0.25, `${gap} s fra hverandre`);
    assert(await host.page.isVisible('#film-skip')); assert(!await host.page.isVisible('#film-guest'));
    for (const p of [ann, bo]) { assert(!await p.page.isVisible('#film-skip'), 'gjester kan ikke hoppe over'); assert.equal(await p.text('#film-guest'), 'Verten kan hoppe over'); assert(await painted(p) > 12, 'lerretet er tomt'); }
    assert.match(await ann.page.locator('#film-read').textContent(), /Julaften/);
    await Promise.all([host.shot('film-pc'), ann.shot('film-667'), bo.shot('film-844')]);
    await sleep(1200); const cat = await person('Kari', TALL); await enter(cat, code, '#film'); await sleep(400);
    const late = await cat.film(); assert(late.at > 3 && late.cast === 4, JSON.stringify(late)); assert(await cat.page.isVisible('#rotate'), 'på høykant skal den be om å bli snudd'); await cat.shot('film-hoykant');
    await cat.tap('#rotate-skip'); await sleep(200); await cat.shot('film-staaende'); await cat.page.setViewportSize({ width: 844, height: 390 });
    await ann.page.reload(); await ann.see('#film', 20000); await sleep(1300); gap = await apart(host, ann, bo, cat); assert(gap < 0.3, `etter ny lasting: ${gap} s fra hverandre`);
    await Promise.all([host, ann, bo, cat].map((p) => p.until(() => snackpark.shown.phase === 'play' && snackpark.session.frame(performance.now())?.view.players.length === 4, null, 30000)));
    for (const p of [host, ann, bo, cat]) { assert(await p.page.isVisible('#level')); assert(!await p.page.isVisible('#film')); }
    return `høyst ${Math.round(gap * 1000)} ms fra hverandre`;
  },
  async 'hopp over, omstart, og verten som laster på nytt midt i'() {
    const host = await person('Vert', PHONE), ann = await person('Anne', BIG), code = await makeRoom(host); await enter(ann, code);
    host.page.on('dialog', (d) => d.accept()); // «Forlate siden?»
    await host.tap('#begin'); await ann.see('#film'); await sleep(3000); await host.tap('#film-skip');
    await Promise.all([host, ann].map((p) => p.until(() => snackpark.shown.phase === 'play'))); assert(!await host.page.isVisible('#film'));
    await host.tap('#restart'); await host.tap('#ask-yes'); await sleep(300); assert.equal(await host.page.evaluate(() => snackpark.shown.phase), 'play', 'ingen film ved omstart');
    await host.tap('#quit'); await host.tap('#ask-yes'); await ann.see('#lobby'); await host.page.selectOption('#from-level', '5'); await host.tap('#begin'); await ann.see('#film'); assert.equal((await ann.film()).name, 'kjokkenet'); await sleep(4200);
    await host.page.reload(); await ann.see('#wait'); assert.match(await ann.text('#wait-title'), /Verten er borte/); await ann.shot('film-verten-borte');
    await host.see('#lobby', 20000); await ann.see('#lobby', 25000); assert.equal(await host.text('#begin'), 'Fortsett spillet'); await host.tap('#begin'); await ann.see('#film');
    const at = await host.film(); assert(at.name === 'kjokkenet' && at.at > 2.5 && at.at < 6, JSON.stringify(at));
    await host.page.keyboard.press('Escape'); await ann.until(() => snackpark.shown.phase === 'play' && snackpark.shown.level === 5);
  },
  async 'verten legger bort siden, og går helt'() {
    const host = await person('Vert', PC), ann = await person('Anne'), code = await makeRoom(host); await enter(ann, code); await host.tap('#begin'); await ann.see('#film'); await sleep(2000);
    // En skjult fane får ingen bilderuter. Det gjøres på liksom, for nettleseren her regner alle sider som synlige.
    await host.page.evaluate(() => { const raf = window.requestAnimationFrame; window.waiting = []; window.requestAnimationFrame = (f) => waiting.push(f); window.show = () => { window.requestAnimationFrame = raf; waiting.forEach((f) => raf(f)); Object.defineProperty(document, 'hidden', { configurable: true, value: false }); document.dispatchEvent(new Event('visibilitychange')); }; Object.defineProperty(document, 'hidden', { configurable: true, value: true }); document.dispatchEvent(new Event('visibilitychange')); });
    await ann.see('#wait'); const a = await host.film(); await sleep(3500); const b = await ann.film(); assert(b.at < a.at + 1.6, `filmen løp fra verten: ${a.at} -> ${b.at}`);
    await host.page.evaluate(() => show()); await ann.page.waitForSelector('#wait', { state: 'hidden' }); await sleep(1200); assert(await apart(host, ann) < 0.3);
    await host.context.close(); await ann.until(() => ['wait', 'start'].some((id) => !document.getElementById(id).hidden)); if (await ann.page.isVisible('#wait')) await ann.tap('#wait-leave'); await ann.see('#start'); assert(!await ann.page.isVisible('#film'));
  },
  async 'øv alene, i alle former, og med mindre bevegelse'() {
    for (const [name, device] of [['667', PHONE], ['844', BIG], ['pc', PC], ['rolig', { ...PC, reducedMotion: 'reduce' }], ['smal', { ...PHONE, viewport: { width: 568, height: 320 } }]]) {
      const p = await person('Du', device); await p.tap('#solo'); await p.see('#film'); await p.until(() => snackpark.session.film().at > 4.9);
      const box = await p.page.locator('.film__bar').boundingBox(), { width } = device.viewport; assert(box.x > width * 0.4 && box.x + box.width <= width && box.y >= 0, JSON.stringify(box)); assert(await painted(p) > 12);
      await p.shot(`film-alene-${name}`); await p.tap('#film-skip'); await p.until(() => snackpark.shown.phase === 'play'); await p.context.close();
    }
    const off = await person('Du', PC, { param: '' }); await off.tap('#solo'); await off.until(() => snackpark.shown.phase === 'play'); // testene er uten film
  },
  async 'hele overgangen etter brett 10 og inn i neste verden'() {
    const p = await person('Du', PC); await p.page.evaluate(() => localStorage.setItem('snackpark-ovelse', '9')); await p.tap('#solo'); await p.tap('#ask-yes'); await p.until(() => snackpark.shown.phase === 'play');
    await p.page.evaluate(() => { const s = snackpark.session.state; for (const q of s.players) q.done = true; s.status = 'won'; }); await p.see('#win'); await p.tap('#next'); await p.see('#film'); assert.equal((await p.film()).name, 'forklaringen'); assert(!await p.page.isVisible('#win'));
    await p.see('#finale', 25000); assert.equal(await p.text('#finale-title'), 'Dere slapp ut!');
    const more = await p.page.evaluate(async () => (await import('./js/levels.js')).LEVELS.length > 10);
    if (more) { await p.tap('#onward'); await p.see('#film'); assert.equal((await p.film()).name, 'markedet'); await p.tap('#film-skip'); await p.until(() => snackpark.shown.level === 10); } else assert(!await p.page.isVisible('#onward'));
    return more ? 'med verden 3' : 'uten verden 3';
  },
  async 'filmene rundt verden 3: til markedet, ingen mellom brettene, og stjerna helt til slutt'() {
    pretend = true;
    const host = await person('Vert', PC), ann = await person('Anne'), code = await makeRoom(host), both = [host, ann]; await enter(ann, code);
    const [first, last] = await host.page.evaluate(async () => { const { LEVELS } = await import('./js/levels.js'), w3 = LEVELS.flatMap((L, i) => (L.world === 3 ? [i] : [])); return [w3[0], w3.at(-1)]; });
    const win = () => host.page.evaluate(() => { const s = snackpark.session.state; for (const q of s.players) q.done = true; s.status = 'won'; }), play = (nr) => Promise.all(both.map((p) => p.until((n) => snackpark.shown.phase === 'play' && snackpark.shown.level === n, nr)));
    await host.page.evaluate((n) => snackpark.session.start(n), first); await ann.see('#film'); assert.equal((await ann.film()).name, 'markedet'); await sleep(2500); await ann.shot('film-markedet'); await host.tap('#film-skip'); await play(first);
    if (last > first + 1) await host.page.evaluate((n) => snackpark.session.start(n), last - 1); // rett til det nest siste
    await play(last - 1); await sleep(300); await win(); await host.see('#win'); await host.tap('#next'); await play(last); assert(!await ann.page.isVisible('#film'), 'ingen film mellom brettene');
    await win(); await host.see('#win'); await host.tap('#next'); await ann.see('#film'); assert.equal((await ann.film()).name, 'stjerna'); assert(await host.page.isVisible('#film-skip'));
    await ann.until(() => snackpark.session.film(performance.now())?.at > 21.5, null, 30000); assert(await apart(host, ann) < 0.3); assert(await ann.page.evaluate(() => document.getElementById('film').classList.contains('is-clean')), 'det siste bildet skal være uten knapper'); await ann.shot('film-god-jul');
    await Promise.all(both.map((p) => p.see('#finale', 15000))); assert.equal(await host.page.isVisible('#onward'), await host.page.evaluate(async () => (await import('./js/levels.js')).LEVELS.some((L) => L.world === 4)), 'videre til hotellet når det finnes'); pretend = false;
  },
  async 'filmene rundt verden 4: opp til hotellet, et glimt midt i, og alle sjekker ut'() {
    const host = await person('Vert', PC), ann = await person('Anne'), code = await makeRoom(host), both = [host, ann]; await enter(ann, code);
    const [first, mid, last] = await host.page.evaluate(async () => { const { LEVELS } = await import('./js/levels.js'), at = (q) => LEVELS.findIndex(q); return [at((L) => L.world === 4), at((L) => L.id === 'bakdeg'), LEVELS.findLastIndex((L) => L.world === 4)]; }); if (first < 0) return 'verden 4 finnes ikke ennå';
    const win = async () => { await sleep(300); await host.page.evaluate(() => { const s = snackpark.session.state; for (const q of s.players) q.done = true; s.status = 'won'; }); await host.see('#win'); await host.tap('#next'); }, play = (nr) => Promise.all(both.map((p) => p.until((n) => snackpark.shown.phase === 'play' && snackpark.shown.level === n, nr)));
    const film = async (name, at, shot) => { await ann.see('#film'); assert.equal((await ann.film()).name, name); await ann.until((q) => snackpark.session.film(performance.now())?.at > q, at, 30000); assert(await apart(host, ann) < 0.3); await ann.shot(shot); };
    await host.page.evaluate((n) => snackpark.session.start(n), first); await film('hotellet', 19.5, 'film-hotellet'); await play(first);
    await host.page.evaluate((n) => snackpark.session.start(n), mid); await play(mid); await win(); await film('glimta', 4.2, 'film-glimta'); await play(mid + 1); assert(!await ann.page.isVisible('#film'));
    await host.page.evaluate((n) => snackpark.session.start(n), last); await play(last); await win(); await film('utsjekket', 19.8, 'film-utsjekket'); await Promise.all(both.map((p) => p.see('#finale', 15000)));
  },
  async 'filmene rundt verden 5: hotellet letter, et glimt av en som sover, og den aller siste morgenen'() {
    const host = await person('Vert', PC), ann = await person('Anne'), code = await makeRoom(host), both = [host, ann]; await enter(ann, code);
    const [first, mid, last] = await host.page.evaluate(async () => { const { LEVELS } = await import('./js/levels.js'), at = (q) => LEVELS.findIndex(q); return [at((L) => L.world === 5), at((L) => L.id === 'nordlys'), LEVELS.findLastIndex((L) => L.world === 5)]; }); if (first < 0) return 'verden 5 finnes ikke ennå';
    const won = async () => { await sleep(300); await host.page.evaluate(() => { const s = snackpark.session.state; for (const q of s.players) q.done = true; s.status = 'won'; }); }, play = (nr) => Promise.all(both.map((p) => p.until((n) => snackpark.shown.phase === 'play' && snackpark.shown.level === n, nr)));
    const film = async (name, at, shot) => { await ann.see('#film'); assert.equal((await ann.film()).name, name); await ann.until((q) => snackpark.session.film(performance.now())?.at > q, at, 45000); assert(await apart(host, ann) < 0.3); await ann.shot(shot); };
    await host.page.evaluate((n) => snackpark.session.start(n), first); await film('overskyene', 14.6, 'film-overskyene'); await play(first);
    await host.page.evaluate((n) => snackpark.session.start(n), mid); await play(mid); await won(); await host.see('#win'); await host.tap('#next'); await film('glimtb', 3.9, 'film-glimtb'); await play(mid + 1); assert(!await ann.page.isVisible('#film'));
    await host.page.evaluate((n) => snackpark.session.start(n), last); await play(last); await won(); await film('morgen', 38.9, 'film-morgen'); assert(await ann.page.evaluate(() => document.getElementById('film').classList.contains('is-clean')), 'det siste bildet skal være uten knapper'); await Promise.all(both.map((p) => p.see('#finale', 15000)));
  },
  async 'dobbelttrykk: på «Start spillet» hopper ikke over filmen, og på «Hopp over» spør ikke om omstart'() {
    // To raske trykk på samme sted, slik folk gjør når de er i tvil om det første gikk inn. Det andre treffer det som kom under fingeren.
    const twice = async (p, sel, high, ms) => { const b = await p.page.locator(sel).boundingBox(), x = b.x + b.width / 2, y = b.y + b.height * high, hit = () => (p.touch ? p.page.touchscreen.tap(x, y) : p.page.mouse.click(x, y)); await hit(); await sleep(ms); await hit(); };
    let n = 0;
    for (const size of [[667, 375], [568, 320], [844, 390]]) {
      const device = { ...PHONE, viewport: { width: size[0], height: size[1] } }, host = await person('Vert', device), ann = await person('Anne'), code = await makeRoom(host); host.touch = true; await enter(ann, code);
      for (const [high, ms] of [[0.3, 120], [0.5, 250], [0.3, 500]]) {
        await sleep(300); await twice(host, '#begin', high, ms); await sleep(700); n++;
        for (const p of [host, ann]) assert.equal(await p.page.evaluate(() => snackpark.shown.phase), 'film', `${size} ${high} ${ms} ms: ${p.name} fikk ikke se filmen`);
        await sleep(500); await twice(host, '#film-skip', 0.5, Math.min(ms, 250)); await ann.until(() => snackpark.shown.phase === 'play'); await sleep(200);
        assert(!await host.page.isVisible('#ask'), `${size} ${ms} ms: «Hopp over» to ganger åpnet et spørsmål`); assert.equal(await host.page.evaluate(() => snackpark.shown.phase), 'play');
        await host.tap('#quit'); await host.tap('#ask-yes'); await ann.see('#lobby'); // og knappene virker som de skal rett etterpå
      }
      await host.context.close(); await ann.context.close();
      const p = await person('Du', device); p.touch = true; await twice(p, '#solo', 0.5, 200); await sleep(500); assert.equal(await p.page.evaluate(() => snackpark.shown.phase), 'film', `${size}: «Øv alene»`); await p.context.close();
    }
    const pc = await person('Du', PC); await pc.tap('#solo'); await pc.see('#film'); await pc.page.keyboard.press('Escape'); await sleep(300); assert.equal((await pc.film())?.name, 'intro', 'Esc i samme øyeblikk'); await sleep(900); await pc.page.keyboard.press('Escape'); await pc.until(() => snackpark.shown.phase === 'play');
    return `${n} ganger`;
  },
  async 'øv alene husker verdenen man kom til, også når siden lastes på nytt midt i filmen'() {
    const p = await person('Du', PC), kept = () => p.page.evaluate(() => localStorage.getItem('snackpark-ovelse')); await p.page.evaluate(() => localStorage.setItem('snackpark-ovelse', '4')); await p.tap('#solo'); await p.tap('#ask-yes'); await p.until(() => snackpark.shown.phase === 'play');
    await p.page.evaluate(() => { const s = snackpark.session.state; for (const q of s.players) q.done = true; s.status = 'won'; }); await p.see('#win'); await p.tap('#next'); await p.see('#finale');
    assert.notEqual(await p.text('#finale-title'), 'God jul!', 'jakten er ikke over ennå'); assert.match(await p.text('#finale-lead'), /døra har fortsatt stjerna/);
    await p.tap('#onward'); await p.see('#film'); await sleep(1500); assert.equal(await kept(), '5'); await p.page.reload(); await p.tap('#solo'); await p.see('#ask'); assert.match(await p.text('#ask-text'), /Helt trygt/); await p.tap('#ask-yes'); await p.see('#film'); assert.equal((await p.film()).name, 'kjokkenet');
  },
};

if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
web = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/\/$/, '/index.html')); if (!f.startsWith(ROOT) || !fs.existsSync(f)) return r.writeHead(404).end(); r.setHeader('content-type', TYPES[path.extname(f)] || 'application/octet-stream'); 
  if (pretend && f.endsWith('js/levels.js')) return r.end(`${fs.readFileSync(f)}\nif (!LEVELS.some((L) => L.world === 3)) LEVELS.push({ ...LEVELS[0], id: 'liksom-1', world: 3 }, { ...LEVELS[1], id: 'liksom-2', world: 3 });`);
  fs.createReadStream(f).pipe(r); });
await new Promise((done) => web.listen(0, '127.0.0.1', done));
peerPort = await new Promise((done) => PeerServer({ port: 0, path: '/', host: '127.0.0.1' }, (s) => done(s.address().port)));
let bad = 0;
for (const [name, run] of Object.entries(tests)) {
  if (!name.includes(process.argv[2] || '')) continue;
  const start = Date.now(); browser = await chromium.launch();
  try {
    const said = await run(), errors = browser.contexts().flatMap((c) => c.pages()).flatMap((p) => p.errors || []).filter((e) => !/WebSocket|ERR_/.test(e)); assert.deepEqual(errors, [], 'feil i konsollen');
    console.log(`OK   ${name}${said ? `: ${said}` : ''} (${((Date.now() - start) / 1000).toFixed(0)} s)`);
  } catch (e) { bad++; console.log(`FEIL ${name}: ${e.stack}`); if (SHOTS) for (const [i, p] of browser.contexts().flatMap((c) => c.pages()).entries()) await p.screenshot({ path: path.join(SHOTS, `feil-${i}.png`) }).catch(() => {}); }
  await browser.close();
}
process.exit(bad ? 1 : 0);
