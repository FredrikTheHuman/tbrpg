#!/usr/bin/env node
/**
 * Skjermbilde og video fra appen eller en dev-side, i hodeløs Chromium (programvare-GL).
 *   node tools/shots/shot.mjs <sti> <ut.png> [--w 1280 --h 720 --wait 1500 --eval "js" --until "js" --port 5199]
 *   … --video ut.mp4 --frames 120 --fps 24   krever window.__steg(dt): stegger simulering + tegner ett bilde
 * Starter en egen Vite-server hvis porten er ledig, og stopper den etterpå.
 */
import { createRequire } from 'node:module';
import { mkdirSync, rmSync } from 'node:fs';
import { spawn, spawnSync } from 'node:child_process';
import { dirname, resolve, join } from 'node:path';
import net from 'node:net';
const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright'); } catch { pw = createRequire('/opt/node22/lib/node_modules/')('playwright'); }

const argv = process.argv.slice(2), pos = [], opt = { w: 1280, h: 720, wait: 1200, port: 5199, dpr: 1, fps: 24, frames: 96, timeout: 90000 };
for (let i = 0; i < argv.length; i++) {
  if (argv[i].startsWith('--')) { const k = argv[i].slice(2), v = argv[++i]; opt[k] = isNaN(+v) || v === '' ? v : +v; } else pos.push(argv[i]);
}
const [url = '/', out = '.shots/shot.png'] = pos;
const root = resolve(import.meta.dirname, '../..');
const up = (p) => new Promise((r) => { const s = net.connect(p, '127.0.0.1').on('connect', () => { s.end(); r(true); }).on('error', () => r(false)); });

let srv;
if (!(await up(opt.port))) {
  srv = spawn(process.execPath, [join(root, 'node_modules/vite/bin/vite.js'), '--port', String(opt.port), '--strictPort', '--host', '127.0.0.1'], { cwd: root, stdio: 'ignore' });
  for (let i = 0; i < 100 && !(await up(opt.port)); i++) await new Promise((r) => setTimeout(r, 100));
}
const browser = await pw.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let code = 0;
try {
  const page = await browser.newPage({ viewport: { width: opt.w, height: opt.h }, deviceScaleFactor: opt.dpr });
  page.setDefaultTimeout(opt.timeout);
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) console.log(`[${m.type()}]`, m.text().slice(0, 600)); });
  page.on('pageerror', (e) => { console.log('[pageerror]', e.message); code = 2; });
  await page.goto(`http://127.0.0.1:${opt.port}${url}`, { waitUntil: 'load' });
  if (opt.until) await page.waitForFunction(opt.until);
  if (opt.eval) { const r = await page.evaluate(opt.eval); if (r !== undefined) console.log(JSON.stringify(r)); }
  await page.waitForTimeout(opt.wait);
  mkdirSync(dirname(resolve(out)), { recursive: true });
  if (opt.video) {
    const dir = resolve('.shots/frames-' + process.pid); mkdirSync(dir, { recursive: true });
    const t0 = Date.now();
    for (let i = 0; i < opt.frames; i++) {
      await page.evaluate((dt) => window.__steg(dt), 1 / opt.fps);
      await page.screenshot({ path: join(dir, String(i).padStart(5, '0') + '.jpg'), type: 'jpeg', quality: 92 });
    }
    spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(opt.fps), '-i', join(dir, '%05d.jpg'), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', '-movflags', '+faststart', resolve(opt.video)], { stdio: 'inherit' });
    rmSync(dir, { recursive: true });
    console.log(`${opt.video}: ${opt.frames} bilder, ${((Date.now() - t0) / opt.frames / 1000).toFixed(2)} s/bilde`);
  } else { await page.screenshot({ path: resolve(out) }); console.log(out); }
} catch (e) { console.log('[feil]', e.message); code = 1; }
await browser.close(); srv?.kill();
process.exit(code);
