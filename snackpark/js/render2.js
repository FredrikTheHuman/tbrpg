// Verden 2 på skjermen: fellene, skiltene, og alle måtene å dø på. Brukes av render.js når brettet er slemt.
//
// Alt følger det fellene sier (st: 0 rolig, 1 varsler, 2 farlig, 3 ferdig) og tegnerens egen klokke.
// Et varsel er alltid både form, bevegelse og et utropstegn, aldri bare en farge.
// Hvert dødsfall får en kort scene der det skjedde (acts), et spøkelse med noen ord, og et lite minne på figuren
// etterpå. Ingenting av det venter: figuren er alt i gang igjen ved sjekkpunktet.
import { drawChar, drawBody, drawHat, CHARS } from './sprites.js';
import { LEVELS } from './levels.js';
import { createKitchen, ROOMS } from './kitchen.js';

const RD = '#E5322D', IN = '#1D1A2B', YE = '#FFC531', PK = '#FF8FA3', CR = '#FFF1D6', GR = '#8FD14A';
const T = Math.PI * 2, PW = 36, PH = 40;
const FONT = 'ui-rounded,"SF Pro Rounded","Hiragino Maru Gothic ProN",Nunito,"Arial Rounded MT Bold",Inter,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif';
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const hash = i => { const s = Math.sin(i * 127.1 + 3) * 43758.5; return s - Math.floor(s); };
const rnd = (a, b) => a + Math.random() * (b - a);
const back = u => { u = clamp(u, 0, 1) - 1; return 1 + 2.7 * u * u * u + 1.7 * u * u; };   // spretter litt forbi målet
const calmly = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

// Terrenget: den samme pepperkaka, litt for lenge i ovnen, med bringebærglasur i stedet for snø
export const BURNT = { earth: ['#9A5B47', '#6A3B3B'], dots: 'rgba(60,24,34,.4)', brick: '#C58E70', mortar: '#935E4E', wafer: '#EBB987', lines: '#BB7F55', top: '#FFE4EC' };

// Det spøkelset sier. Kort nok til å leses mens man ler av det forrige.
const WORDS = {
  pigg: ['Au!', 'Stikk!', 'Pffff …', 'Hvem la den der?', 'Prikk!'], hammer: ['Mos!', 'Flat!', 'Pannekake!', 'Splætt!', 'Ny frisyre'], klem: ['God klem!', 'Mos!', 'Trangt her'],
  pinner: ['Nam!', 'Takk for maten!', 'Opp og hopp!', 'Itadakimasu!'], istapp: ['Brrr!', 'Iskaldt!', 'Kald skulder', 'Kling!'], ert: ['Pang!', 'Poff!', 'Midt i fleisen!', 'Ertelyst!'],
  ball: ['Rullet!', 'Risikabelt!', 'Fikk ikke ris til det', 'Rundt og rundt'], dor: ['Feil dør!', 'Slurp!', 'Den hadde tenner!', 'Bank, bank …'], tidevann: ['Høyvann!', 'Blubb!', 'Bada bing'],
  gulv: ['Oi!', 'Det var ikke gulv', 'Hvor ble det av?', 'Hallo?!'], sjokolade: ['Plask!', 'Dypp!', 'Fondue!', 'Mmm … nei!'],
};
const TAUNT = ['Hihi!', 'For treg!', 'Nesten!', 'Ikke i dag!', 'Glem det!'];
const WET = { sjokolade: 1, tidevann: 1, gulv: 1 }, FLAT = { hammer: 1, klem: 1, ball: 1 };
const GHOST = 1.75, AFTER = 2.6; // sekunder

// api: det render.js låner bort
export function createEvil({ ctx, rr, symbol, badge, tag, emit, cssColor, symbols, drawDoor, cam, size, marks }) {
  const kitchen = createKitchen();
  let W = 1, H = 1, dpr = 1, z = 1, sc = 1, t = 0, dt = 0, v = null, meId = null, still = false;

  // ---------- lagrede småbilder ----------
  const cache = new Map(); let k = 1, mesh = '@1'; // oppløsningen, i trinn, så zoom ikke fyller minnet
  const rezoom = () => { z = cam.z; sc = z * dpr; k = Math.pow(1.3, Math.ceil(Math.log(sc) / Math.log(1.3))); mesh = '@' + k.toFixed(2); };
  function pic(key, w, h, paint, over = 0) { // paint tegner i 0..w, 0..h, og over er luft rundt
    const id = key + mesh;
    let s = cache.get(id);
    if (!s) {
      if (cache.size > 220) cache.delete(cache.keys().next().value);
      const cv = document.createElement('canvas'), c = cv.getContext('2d'); cv.width = Math.ceil((w + 2 * over) * k); cv.height = Math.ceil((h + 2 * over) * k);
      c.scale(k, k); c.translate(over, over); c.lineJoin = c.lineCap = 'round'; paint(c, w, h); s = { cv, w: w + 2 * over, h: h + 2 * over, over }; cache.set(id, s);
    }
    return s;
  }
  const put = (s, x, y) => ctx.drawImage(s.cv, x - s.over, y - s.over, s.w, s.h);
  const ink = (c, w = 4) => { c.lineWidth = w; c.strokeStyle = IN; c.stroke(); };
  const fill = (c, f, w = 4) => { c.fillStyle = f; c.fill(); if (w) ink(c, w); };
  const at = (x, y, f, a = 0, sx = 1, sy = sx) => { ctx.save(); ctx.translate(x, y); if (a) ctx.rotate(a); if (sx !== 1 || sy !== 1) ctx.scale(sx, sy); f(ctx); ctx.restore(); };

  // Ansiktet til alt som er slemt: hvite øyne med skrå lokk, så ingen tar det for en av snacksene. s = avstand fra midten til øyet.
  function face(c, x, y, s, mood, look = 0) {
    const r = s * 0.62, m = y + s * 1.25; c.lineCap = c.lineJoin = 'round';
    for (const d of [-1, 1]) {
      const ex = x + d * s;
      if (mood === 'sleep' || mood === 'full' || mood === 'tired') { c.beginPath(); if (mood === 'tired') { c.moveTo(ex - r * 0.8, y + r * 0.2); c.lineTo(ex + r * 0.8, y); } else c.arc(ex, y - r * 0.2, r * 0.8, 0.15 * Math.PI, 0.85 * Math.PI); ink(c, s * 0.3); continue; }
      if (mood === 'dizzy') { c.beginPath(); c.moveTo(ex - r * 0.7, y - r * 0.7); c.lineTo(ex + r * 0.7, y + r * 0.7); c.moveTo(ex + r * 0.7, y - r * 0.7); c.lineTo(ex - r * 0.7, y + r * 0.7); ink(c, s * 0.3); continue; }
      c.beginPath(); c.arc(ex, y, r, 0, T); fill(c, '#fff', s * 0.24); c.beginPath(); c.arc(ex + (look || 0) * r * 0.4 - d * (look ? 0 : r * 0.2), y + r * (mood === 'shock' ? 0 : 0.18), r * (mood === 'shock' ? 0.3 : 0.45), 0, T); c.fillStyle = IN; c.fill();
      if (mood !== 'shock') { c.beginPath(); c.moveTo(ex + d * r * 1.25, y - r * 1.15); c.lineTo(ex - d * r * 1.05, y - r * (mood === 'smug' ? 0.55 : 0.2)); ink(c, s * 0.42); }
    }
    c.beginPath();
    if (mood === 'shock') { c.ellipse(x, m, s * 0.4, s * 0.52, 0, 0, T); fill(c, '#7C2036', s * 0.22); } else if (mood === 'sleep') { c.arc(x, m - s * 0.1, s * 0.24, 0, T); ink(c, s * 0.22); } else if (mood === 'dizzy' || mood === 'tired') {
      c.moveTo(x - s * 0.7, m); c.quadraticCurveTo(x - s * 0.35, m - s * 0.45, x, m); c.quadraticCurveTo(x + s * 0.35, m + s * 0.45, x + s * 0.7, m); ink(c, s * 0.24);
      if (mood === 'tired') { c.beginPath(); c.roundRect(x - s * 0.1, m + s * 0.1, s * 0.6, s * 0.85, [0, 0, s * 0.3, s * 0.3]); fill(c, '#FF7F95', s * 0.2); }
    } else if (mood === 'smug' || mood === 'full') { c.moveTo(x - s * 0.8, m - s * 0.15); c.quadraticCurveTo(x, m + s * 0.6, x + s * 0.85, m - s * 0.35); ink(c, s * 0.24); } else { // tenner
      const w = s * 1.15, h = s * 0.85, box = () => { c.beginPath(); c.moveTo(x - w, m - h * 0.35); c.quadraticCurveTo(x, m + h * 0.1, x + w, m - h * 0.35); c.quadraticCurveTo(x + w * 0.75, m + h, x, m + h); c.quadraticCurveTo(x - w * 0.75, m + h, x - w, m - h * 0.35); c.closePath(); };
      box(); c.fillStyle = '#7C2036'; c.fill(); c.save(); c.clip(); c.fillStyle = '#fff';
      for (let i = -2; i <= 2; i++) { const q = x + i * w * 0.42; c.beginPath(); c.moveTo(q - w * 0.21, m - h * 0.6); c.lineTo(q + w * 0.21, m - h * 0.6); c.lineTo(q + w * 0.17, m); c.lineTo(q, m + h * 0.36); c.lineTo(q - w * 0.17, m); c.fill(); } c.restore(); box(); ink(c, s * 0.24);
    }
  }
  // Varselet: et gult skilt med utropstegn som spretter fram. Aldri mindre enn at det synes på en telefon.
  const alarms = [];
  const bang = (x, y, u) => alarms.push([x, y, u]); // tegnes til slutt, oppå navnelappene
  function drawBang(x, y, u) {
    const s = pic('bang', 30, 34, c => { c.beginPath(); c.moveTo(15, 1); c.lineTo(29.5, 28); c.quadraticCurveTo(30, 33, 25, 33); c.lineTo(5, 33); c.quadraticCurveTo(0, 33, 0.5, 28); c.closePath(); fill(c, YE, 4); c.fillStyle = IN; c.beginPath(); c.roundRect(12.6, 10.5, 4.8, 11.5, 2.4); c.arc(15, 27, 2.8, 0, T); c.fill(); }, 4);
    const k = Math.max(1.1, 1 / z) * (still ? 1 : back(u / 0.14)), j = still ? 0 : Math.sin(t * 44) * 0.13;
    at(x, y, () => put(s, -15, -34), j, k);
  }

  // ---------- brettet slik det er tegnet: det som ikke er i øyeblikksbildet ----------
  let plan = null;
  function readLevel() {
    if (plan && plan.level === v.level && plan.mock === v.mock) return;
    const L = v.mock || LEVELS[v.level] || {}, d = v.mock || (L.build ? L.build(1) : {});
    plan = { level: v.level, mock: v.mock, signs: L.signs || [], cps: d.checkpoints || [], defs: new Map((d.objects || []).map(o => [o.id, o])), solids: v.solids };
    plan.lamps = plan.cps.map(c => { // lyktene står ikke foran skiltene
      const near = plan.signs.filter(s => Math.abs(s.y - c.y - PH) < 120), room = x => Math.min(34, ...near.map(s => Math.abs(s.x - x) - wrap(s.text).w / 2 - 13)); let best = c.x + 18, score = -999;
      for (let i = 1; i < 40; i++) { const x = c.x - 2 + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * 20, r = room(x) - i * 0.2; if (x > c.x0 + 14 && x < c.x1 - 14 && r > score) { best = x; score = r; } } return best;
    });
    was.clear(); lastCp = null; acts.length = ghosts.length = stuck.length = says.length = 0; after.clear();
  }
  const def = o => plan.defs.get(o.id) || o;
  // was: når skiftet hver ting tilstand sist?
  const was = new Map();
  function since(o) { let q = was.get(o.id); if (!q) was.set(o.id, q = { st: o.st, at: t - 9, from: o.st, x: o.x }); else if (q.st !== o.st) { q.from = q.st; q.st = o.st; q.at = t; } return q; }

  // ---------- pigger ----------
  function drawSpike(o) {
    const q = since(o), u = t - q.at, side = o.dir === 'left' || o.dir === 'right', len = side ? o.h : o.w, h = side ? o.w : o.h, n = Math.max(1, Math.round(len / 18)), b = len / n;
    const hid = !!(def(o).hidden || def(o).near), mad = o.st === 2;
    const s = pic(`spike${len}x${h}${mad ? 1 : 0}`, len, h, c => {
      for (let i = 0; i < n; i++) { // tannpirkere med wasabi på tuppen. Litt høyere enn der de treffer
        const x = i * b, top = i % 2 ? -2 : -8, tooth = () => { c.beginPath(); c.moveTo(x + 0.3, h + 8); c.lineTo(x + 1, h - 6); c.lineTo(x + b / 2 - 1.6, top); c.quadraticCurveTo(x + b / 2, top - 2.4, x + b / 2 + 1.6, top); c.lineTo(x + b - 1, h - 6); c.lineTo(x + b - 0.3, h + 8); c.closePath(); };
        tooth(); c.fillStyle = '#FFF7E6'; c.fill(); c.save(); c.clip(); c.fillStyle = '#74BE3A'; c.beginPath(); c.moveTo(x - 1, -14); c.lineTo(x + b + 1, -14); c.lineTo(x + b + 1, top + 13); c.quadraticCurveTo(x + b * 0.66, top + 19, x + b * 0.5, top + 12); c.quadraticCurveTo(x + b * 0.3, top + 9, x - 1, top + 16); c.fill();
        c.fillStyle = '#B6E67C'; c.beginPath(); c.ellipse(x + b / 2 - 2, top + 7, 1.5, 4, 0.25, 0, T); c.fill(); c.restore(); tooth(); ink(c, 3.2);
      }
      const k = Math.max(1, Math.round(len / 90)); // ett par øyne her og der, som gleder seg
      for (let i = 0; i < k; i++) { const x = b * Math.round(n * (i + 0.5) / k - 0.5) + b / 2; for (const d of [-1, 1]) { const ex = x + d * 6, ey = h - 11.5; c.beginPath(); c.arc(ex, ey, 5.4, 0, T); fill(c, '#fff', 2.6); c.beginPath(); c.arc(ex - d * 1.4, ey + (mad ? 0.2 : 1.2), 2.3, 0, T); c.fillStyle = IN; c.fill(); c.beginPath(); c.moveTo(ex + d * 6, ey - 7.2); c.lineTo(ex - d * 5, ey - 3); ink(c, 3.4); } }
    }, 14);
    let e = o.st === 2 ? (hid || u < 0.5 ? back(u / 0.12) * 0.62 + 0.38 : 1) : o.st === 1 ? 0.5 : 0.12; // hvor langt ute
    if (o.st === 0 && u < 0.14) e = 1 - 0.88 * u / 0.14;
    const jx = o.st === 1 && !still ? Math.sin(t * 70) * 1.8 : 0, a = { up: 0, down: Math.PI, left: -Math.PI / 2, right: Math.PI / 2 }[o.dir] || 0;
    const bx = o.dir === 'left' ? o.x + o.w : o.dir === 'right' ? o.x : o.x + o.w / 2, by = o.dir === 'up' ? o.y + o.h : o.dir === 'down' ? o.y : o.y + o.h / 2;
    at(bx, by, () => put(s, -len / 2 + jx, -h * e), a);
  }
  function warnSpike(o) { if (o.st !== 1 || !(def(o).near || def(o).hidden || def(o).onBy)) return; const d = o.dir; bang(o.x + o.w / 2 + (d === 'left' ? -26 : d === 'right' ? 26 : 0), d === 'down' ? o.y + o.h + 46 : o.dir === 'up' ? o.y - 12 : o.y + o.h / 2 + 14, t - since(o).at); }

  // ---------- gulv som slipper ----------
  function drawCracker(o) {
    if (o.skin === 'falsk') return drawFake(o);
    const q = since(o), u = t - q.at, m = o.st === 1 ? 'shock' : 'sleep', n = Math.max(1, Math.round(o.w / 80));
    if (o.st === 2 && u > 0.7) { // en stiplet kant der den kommer igjen
      ctx.globalAlpha = 0.4; ctx.setLineDash([7, 8]); rr(ctx, o.x + 4, o.y + 2, o.w - 8, o.h - 4, 6, null, 3, '#FFE4EC'); ctx.setLineDash([]); ctx.globalAlpha = 1; return;
    }
    const half = (mood, part) => pic(`crack${o.w}x${o.h}${mood}${part}`, o.w, o.h, (c, w, h) => { // riskjeks med sprekker
      c.save(); if (part) { c.beginPath(); const x = w / 2; c.moveTo(part < 0 ? -9 : w + 9, -9); c.lineTo(x, -9); c.lineTo(x - 5, h * 0.3); c.lineTo(x + 6, h * 0.6); c.lineTo(x - 2, h + 9); c.lineTo(part < 0 ? -9 : w + 9, h + 9); c.closePath(); c.clip(); }
      c.beginPath(); c.roundRect(0, 0, w, h, 8); fill(c, '#E9A85A', 5); c.save(); c.beginPath(); c.roundRect(0, 0, w, h, 8); c.clip(); c.fillStyle = '#F6CB83'; c.fillRect(0, 0, w, 6);
      c.fillStyle = '#C47C35'; for (let i = 0; i < w / 9; i++) { c.beginPath(); c.arc(hash(i + w) * w, 8 + hash(i + 40) * (h - 10), 1.7, 0, T); c.fill(); } c.restore();
      c.strokeStyle = IN; c.lineWidth = 2.4; c.beginPath(); for (let i = 0; i < w / 40; i++) { const x = 40 * i + 11 + hash(i + w) * 18; if (part && Math.abs(x - w / 2) < 9) continue; c.moveTo(x, 1); c.lineTo(x - 4, h * 0.34); c.lineTo(x + 4, h * 0.55); c.lineTo(x, h * 0.85); c.moveTo(x + 4, h * 0.55); c.lineTo(x + 10, h * 0.66); } c.stroke();
      for (let i = 0; i < n; i++) { const x = w * (i + 0.5) / n + (n === 1 ? 0 : 0); c.fillStyle = '#F6CB83'; c.beginPath(); c.ellipse(x, h * 0.6, 14, h * 0.36, 0, 0, T); c.fill(); face(c, x, h * 0.44, 6, mood); }
      c.restore();
    }, 7);
    if (o.st < 2) {
      const pop = q.from === 2 && u < 0.25 ? back(u / 0.25) : 1, j = o.st === 1 && !still ? [Math.sin(t * 80) * 2, Math.abs(Math.sin(t * 57)) * 2] : [0, 0];
      at(o.x + o.w / 2 + j[0], o.y + o.h / 2 + j[1], () => put(half(m, 0), -o.w / 2, -o.h / 2), 0, pop);
      if (o.st === 1 && !still && Math.random() < dt * 22) emit(1, () => ({ x: o.x + rnd(4, o.w - 4), y: o.y + o.h, vy: 30, g: 700, r: rnd(2, 3.5), c: '#E9A85A', o: 1, max: 0.5 }));
    } else for (const d of [-1, 1]) at(o.x + o.w / 2 + d * u * 30, o.y + o.h / 2 + 900 * u * u, () => put(half('shock', d), -o.w / 2, -o.h / 2), d * u * 1.3);
  }
  // Falskt gulv: ser ut som resten av bakken, helt ned. Røpes av en tynn sprekk på hver side og et bitte lite glis.
  function fakeDepth(o) {
    if (o.deep !== undefined) return o.deep;
    const m = plan.deep || (plan.deep = new Map()); let h = m.get(o.id);
    if (h === undefined) {
      const S = plan.solids.filter(s => s.kind !== 'choco'), mid = o.x + o.w / 2, low = Math.min(v.height, ...S.filter(s => s.x < mid && s.x + s.w > mid && s.y > o.y + 4).map(s => s.y));
      const wall = d => S.some(s => { const g = d < 0 ? mid - s.x - s.w : s.x - mid; return s.kind === 'ground' && g >= 0 && g < 360 && s.y <= o.y + 2 && s.y + s.h >= low - 4; });
      h = wall(-1) && wall(1) ? low - o.y + (low >= v.height ? 60 : 0) : o.h; m.set(o.id, h);
    }
    return h;
  }
  function drawFake(o, below) { // below: det som skal dekke sjokoladen, tegnes en gang til etter den
    const q = since(o), u = t - q.at, h = fakeDepth(o), deep = h > o.h + 4, H1 = Math.min(h, 520);
    if (o.st === 2 && u > 0.6) return; if (below && (!deep || o.st === 2)) return;
    const s = pic(`fake${o.w}x${H1}${deep ? 1 : 0},${o.y - v.height}`, o.w, H1, (c, w, h) => {
      const g = c.createLinearGradient(0, v.height - 220 - o.y, 0, v.height + 60 - o.y); g.addColorStop(0, BURNT.earth[0]); g.addColorStop(1, BURNT.earth[1]);
      c.beginPath(); if (deep) c.rect(0, 0, w, h); else c.roundRect(0, 0, w, h, 8); c.fillStyle = deep ? g : BURNT.wafer; c.fill(); if (!deep) { ink(c, 4); c.strokeStyle = BURNT.lines; c.lineWidth = 3; c.beginPath(); for (let x = 14; x < w - 8; x += 16) { c.moveTo(x, 9); c.lineTo(x, h - 3); } c.stroke(); }
      if (deep) { c.fillStyle = BURNT.dots; for (let y = 34, j = 0; y < h - 8; y += 30, j++) for (let x = 14 + (j % 2) * 24; x < w - 8; x += 48) if (hash(x + y * 1.7) > 0.35) { c.beginPath(); c.ellipse(x + hash(x + y) * 12 - 6, y, 2.4 + hash(y) * 2.6, 2.6, 0, 0, T); c.fill(); }
        c.strokeStyle = 'rgba(40,18,30,.3)'; c.lineWidth = 1.7; c.beginPath(); for (const x of [1, w - 1]) { c.moveTo(x, 12); for (let y = 20; y < h; y += 13) c.lineTo(x + (hash(y + x) - 0.5) * 3.4, y); } c.stroke();
        c.strokeStyle = 'rgba(60,24,34,.5)'; c.lineWidth = 2; const x = w * 0.62; c.beginPath(); c.moveTo(x - 5, 26); c.lineTo(x - 4.9, 27.5); c.moveTo(x + 5, 26); c.lineTo(x + 5.1, 27.5); c.moveTo(x - 6, 31.5); c.quadraticCurveTo(x, 36, x + 6.5, 31); c.stroke(); } // gliset
      const n = Math.max(1, Math.round(w / 26)), b = w / n, top = () => { c.beginPath(); c.moveTo(0, -2.5); c.lineTo(w, -2.5); c.lineTo(w, 6); for (let i = n; i > 0; i--) { const d = (deep ? 13 : 2) * (0.75 + hash(i * 18.2 + o.y) * 0.6); c.bezierCurveTo(i * b - 1, 4 + d, (i - 1) * b + 1, 4 + d, (i - 1) * b, 6); } c.closePath(); };
      top(); c.strokeStyle = IN; c.lineWidth = 5; c.stroke(); c.fillStyle = BURNT.top; c.fill();
    }, 6);
    const lake = below ? v.solids.find(l => l.kind === 'choco' && l.x < o.x + o.w && l.x + l.w > o.x) : 0;
    ctx.save(); ctx.beginPath(); const y0 = below ? (lake ? lake.y : v.height - 34) - 14 : o.y - 8; ctx.rect(o.x - (deep ? 0 : 6), y0, o.w + (deep ? 0 : 12), v.height + 300 - y0); ctx.clip();
    put(s, o.x, o.y + (o.st === 2 ? 1500 * u * u : o.st === 1 && !still ? Math.abs(Math.sin(t * 60)) * 3 : 0)); ctx.restore();
  }

  // ---------- hammer, spisepinner, istapp ----------
  function ceiling(o) { // hvor langt opp skaftet rekker
    const m = plan.roof || (plan.roof = new Map()); let y = m.get(o.id);
    if (y === undefined) { const d = def(o); y = Math.max(-400, d.y - 700, ...plan.solids.filter(s => s.kind !== 'choco' && s.x < d.x + d.w / 2 && s.x + s.w > d.x + d.w / 2 && s.y + s.h <= d.y + 30).map(s => s.y + s.h - 24)); m.set(o.id, y); } return y;
  }
  function drawCrusher(o) {
    const q = since(o), u = t - q.at, d = def(o), way = { down: 0, up: Math.PI, left: Math.PI / 2, right: -Math.PI / 2 }[o.dir] || 0, side = o.dir === 'left' || o.dir === 'right';
    const w = side ? o.h : o.w, h = side ? o.w : o.h, down = way === 0, rest = Math.abs(o.x - d.x) + Math.abs(o.y - d.y) < 3 || (down && Math.abs(o.y - d.y) < 3);
    const j = still ? 0 : o.st === 1 ? Math.sin(t * 64) * 2.6 : o.st === 3 && d.hold >= 90 && u > d.hold / 60 - 0.6 && u < d.hold / 60 + 0.6 ? Math.sin(t * 50) * 1.8 : 0, lift = o.st === 1 && down && rest ? -7 * Math.min(1, u / 0.18) : 0;
    const fall = o.st === 2, hang = down ? o.y + lift - ceiling(o) + 10 : 420;
    at(o.x + o.w / 2 + j, o.y + o.h / 2 + lift, c => {
      const x = -w / 2, y = -h / 2;
      if (fall && !still) { c.strokeStyle = 'rgba(255,241,214,.75)'; c.lineWidth = 4; c.beginPath(); for (const f of [0.12, 0.5, 0.88]) { const L = 46 + f * 40; c.moveTo(x + w * f, y - 12); c.lineTo(x + w * f, y - 12 - L); } c.stroke(); }
      if (o.skin === 'pinner') return sticks(c, o, w, h, u, hang);
      if (o.skin === 'istapp') return icicle(c, o, w, h, u, rest);
      const mood = o.st === 1 || fall ? 'mad' : o.st === 3 ? (rest || o.need !== undefined ? 'sleep' : 'smug') : 'sleep', col = o.color && symbols().has(o.color) ? cssColor(o.color) : '', hammer = o.skin === 'hammer';
      c.lineJoin = 'round'; rr(c, -9, y - hang, 18, hang + 8, 4, hammer ? '#E3B27C' : '#8E8AA8', 4.5);
      if (hammer) { c.fillStyle = '#C48D55'; c.fillRect(2, y - hang, 4.5, hang + 4); }
      put(pic(`${hammer ? 'kine' : 'jern'}${w}x${h}${mood}${col}`, w, h, c => { // trehammeren til mochi, eller en tung jernklump
        const a = hammer ? '#CB8A4E' : '#6E6A8C', b = hammer ? '#A5693A' : '#504C6E', body = () => { c.beginPath(); c.roundRect(0, 0, w, h, [13, 13, 9, 9]); };
        body(); c.fillStyle = a; c.fill(); c.save(); c.clip(); c.fillStyle = b; c.fillRect(0, 0, w, 9); c.fillRect(0, h - 13, w, 13); if (col) { c.fillStyle = col; c.fillRect(0, 0, w, 12); }
        c.strokeStyle = b; c.lineWidth = 2.5; c.beginPath(); for (const [p, r] of [[0.1, 0.34], [0.12, 0.62], [0.9, 0.3], [0.88, 0.66]]) { c.moveTo(w * p - 9, h * r); c.lineTo(w * p + 9, h * r); } c.stroke();
        if (hammer) { c.beginPath(); c.moveTo(-4, h + 4); c.lineTo(-4, h - 8); const n = Math.round(w / 16); for (let i = 0; i < n; i++) c.quadraticCurveTo((i + 0.5) * w / n, h - 15 - hash(i + w) * 8, (i + 1) * w / n, h - 7); c.lineTo(w + 4, h + 4); c.fillStyle = '#FFF6F2'; c.fill(); ink(c, 3); } // mochi som sitter igjen
        c.restore(); body(); ink(c, 5); face(c, w / 2, h * 0.38, Math.min(15, h * 0.23), mood);
      }, 5), x, y);
      if (mood === 'sleep' && !still) zzz(c, w * 0.28, y - 4, o.x);
    }, way);
    if (o.need > 0) { // må holdes oppe av venner
      const cx = o.x + o.w / 2, y = Math.max(o.y - 34, cam.y - H / 2 / z + 96); badge(o.have || 0, o.need, sc, cx + 16, y); if (symbols().has(o.color)) symbol(ctx, symbols().get(o.color), cx - 32, y + 16, 12, cssColor(o.color), 2.4);
    } else if (o.color && symbols().has(o.color)) symbol(ctx, symbols().get(o.color), o.x + o.w / 2, o.y - 16, 10, cssColor(o.color), 2.4);
  }
  function zzz(c, x, y, seed) { // liten z som stiger. Ferdig tegnet, for tekst med omriss er dyrt
    const s = pic('zzz', 16, 16, c => { c.font = `900 15px ${FONT}`; c.textAlign = 'center'; c.lineWidth = 3.5; c.strokeStyle = IN; c.strokeText('z', 8, 12); c.fillStyle = '#fff'; c.fillText('z', 8, 12); }, 2);
    for (let i = 0; i < 2; i++) { const u = (t * 0.45 + i * 0.5 + hash(seed)) % 1, q = (10 + u * 7) / 15; c.globalAlpha = Math.sin(u * Math.PI) * 0.9; c.drawImage(s.cv, x + u * 16 - 10 * q, y - u * 20 - 14 * q, 20 * q, 20 * q); } c.globalAlpha = 1;
  }
  // Der den treffer: en skygge som vokser, og et utropstegn på plassen man bør forlate
  function zone(o, over) {
    if (o.st !== 1 && o.st !== 2) return; const d = def(o), u = t - since(o).at, drop = d.drop || 160;
    if (o.dir && o.dir !== 'down') { if (o.st === 1 && over) bang(o.x + o.w / 2 + (o.dir === 'left' ? -1 : o.dir === 'right' ? 1 : 0) * (o.w / 2 + 24), o.dir === 'up' ? o.y - 12 : o.y + o.h / 2 + 14, u); return; }
    const y = d.y + o.h + drop, cx = o.x + o.w / 2, k = o.st === 2 ? 1 : 0.55 + 0.45 * Math.min(1, u / 0.45);
    if (over) { if (o.st === 1) bang(cx, y - 62, u); return; }
    ctx.fillStyle = 'rgba(29,16,43,.42)'; ctx.beginPath(); ctx.ellipse(cx, y - 1, o.w * 0.56 * k, 6, 0, 0, T); ctx.fill();
    if (o.st === 1) { ctx.strokeStyle = YE; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); for (const s of [-1, 1]) { const x = cx + s * (o.w * 0.5 + 9 - (still ? 0 : Math.abs(Math.sin(t * 16)) * 5)); ctx.moveTo(x + s * 7, y - 13); ctx.lineTo(x, y - 7); ctx.lineTo(x + s * 7, y - 1); } ctx.save(); ctx.lineWidth = 8; ctx.strokeStyle = IN; ctx.stroke(); ctx.restore(); ctx.stroke(); }
  }
  function sticks(c, o, w, h, u, hang) { // to pinner og ett blikk
    const open = o.st === 0 ? 0.62 + Math.sin(t * 2) * 0.05 : o.st === 1 ? (still ? 1 : 0.78 + 0.22 * Math.sin(t * 34)) : o.st === 2 ? 0.5 : u < 0.2 ? 0.02 + 0.5 * (1 - u / 0.07 > 0 ? 1 - u / 0.07 : 0) : 0.02;
    for (const d of [-1, 1]) {
      const tip = d * (5 + open * (w / 2 - 9)), top = d * (13 + open * 8), y0 = -h / 2 - hang, y1 = h / 2;
      const X = f => top + (tip - top) * f, p = (f, r) => [X(f) - r, y0 + (y1 - y0) * f, X(f) + r];
      const quad = (f0, f1, r0, r1, col) => { const a = p(f0, r0), b = p(f1, r1); c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(a[2], a[1]); c.lineTo(b[2], b[1]); c.lineTo(b[0], b[1]); c.closePath(); c.fillStyle = col; c.fill(); };
      const f = q => 1 - q / (y1 - y0); c.lineCap = 'butt';
      quad(0, 1, 11, 5.5, IN); quad(0, 1 - 0.004, 8.4, 3, '#D43A34'); quad(f(26), 1 - 0.004, 5, 3, '#4A2330'); quad(f(38), f(32), 5.6, 5.4, YE); quad(f(150), f(140), 7, 7, YE); quad(f(162), f(156), 7, 7, YE);
      c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 2.2; c.beginPath(); c.moveTo(X(f(136)) - 2.6, y1 - 136); c.lineTo(X(f(66)) - 2, y1 - 66); c.stroke();
      const ey = y1 - 92, ex = X(f(92)), wild = o.st === 1 || o.st === 2, r = wild ? 10 : 8.5; // øynene, ett på hver
      c.beginPath(); c.arc(ex, ey, r, 0, T); fill(c, '#fff', 3.4); c.fillStyle = IN; c.beginPath(); c.arc(ex - d * 2, ey + 2, wild ? 3 : 4, 0, T); c.fill();
      c.lineCap = 'round'; c.beginPath(); c.moveTo(ex + d * r, ey - r); c.lineTo(ex - d * r, ey - (wild ? 1.5 : 5)); ink(c, 4.5);
    }
  }
  function icicle(c, o, w, h, u, rest) {
    const y = -h / 2, broken = o.st === 3 && !rest;
    if (broken) { if (u < 0.6) for (let i = 0; i < 5; i++) { const x = (i - 2) * w * 0.32; c.globalAlpha = clamp((0.6 - u) * 5, 0, 1); c.beginPath(); c.moveTo(x - 7, h / 2); c.lineTo(x + (i - 2) * 3, h / 2 - 17 + (i % 2) * 7); c.lineTo(x + 7, h / 2); c.closePath(); fill(c, '#C9F0FF', 3); c.globalAlpha = 1; } return; }
    const g = o.st === 3 ? clamp(u / 1.4, 0.12, 1) : 1; // vokser ut igjen
    c.save(); c.translate(0, y); c.scale(0.5 + 0.5 * g, g); c.translate(0, -y);
    put(pic(`ice${w}x${h}${o.st === 0 || o.st === 3 ? 0 : 1}`, w, h, c => {
      const p = () => { c.beginPath(); c.moveTo(-3, -4); c.lineTo(w + 3, -4); c.quadraticCurveTo(w + 2, h * 0.3, w * 0.72, h * 0.62); c.quadraticCurveTo(w * 0.62, h * 0.85, w / 2, h); c.quadraticCurveTo(w * 0.36, h * 0.86, w * 0.26, h * 0.6); c.quadraticCurveTo(-2, h * 0.3, -3, -4); c.closePath(); };
      p(); c.fillStyle = '#BDEBFB'; c.fill(); c.save(); c.clip(); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(4, 0); c.lineTo(11, 0); c.lineTo(13, h * 0.6); c.closePath(); c.fill(); c.fillStyle = '#86CDEB'; c.beginPath(); c.moveTo(w, 0); c.lineTo(w - 8, 0); c.lineTo(w / 2 + 1, h); c.lineTo(w, h); c.fill(); c.restore(); p(); ink(c, 4.5);
      face(c, w / 2, h * 0.24, w * 0.21, o.st === 0 || o.st === 3 ? 'smug' : 'mad');
    }, 7), -w / 2, y); c.restore();
    if (rest) { c.beginPath(); c.moveTo(-w * 0.72, y - 8); c.lineTo(w * 0.72, y - 8); c.quadraticCurveTo(w * 0.72, y + 5, w * 0.4, y + 2); c.quadraticCurveTo(w * 0.1, y + 9, -w * 0.2, y + 2); c.quadraticCurveTo(-w * 0.72, y + 7, -w * 0.72, y - 8); fill(c, '#fff', 3.5); }
    if (o.st === 1) { c.beginPath(); c.arc(0, h / 2 + 6 + (u * 150) % 60, 3.4, 0, T); fill(c, '#BDEBFB', 2.6); }
  }

  // ---------- rullebånd ----------
  const run = new Map();
  function drawBelt(o, x0, x1) {
    const p = (run.get(o.id) || 0) + o.v * dt; run.set(o.id, p);
    const a = Math.max(o.x, Math.floor(x0 / 40) * 40 - 40), b = Math.min(o.x + o.w, x1 + 40), way = Math.sign(o.v) || 1, warn = o.st === 1 && Math.sin(t * 26) > 0, col = o.color ? cssColor(o.color) : '';
    // tallerkenene ligger bak kanten og er bare til pynt
    const n = Math.max(1, Math.round((o.w - 30) / 130)), gap = o.w / n;
    for (let i = 0; i < n; i++) { const x = o.x + ((((i + 0.5) * gap + p) % o.w) + o.w) % o.w, e = clamp(Math.min(x - o.x, o.x + o.w - x) / 24, 0, 1); if (x > x0 - 30 && x < x1 + 30 && e > 0.05) at(x, o.y, () => put(sushi((i + o.w) % 4), -17, -18), 0, e); }
    rr(ctx, o.x, o.y, o.w, o.h, 12, '#4A4560', 5);
    ctx.save(); ctx.beginPath(); ctx.roundRect(o.x + 2, o.y + 2, o.w - 4, o.h - 4, 10); ctx.clip();
    ctx.fillStyle = '#756E93'; ctx.fillRect(o.x, o.y, o.w, 8); ctx.fillStyle = IN; ctx.beginPath(); for (let x = Math.floor((a - p) / 20) * 20 + p; x < b; x += 20) ctx.rect(x, o.y, 3.2, 8); ctx.fill(); ctx.fillRect(o.x, o.y + 8, o.w, 2.5);
    if (col) { ctx.fillStyle = col; ctx.fillRect(o.x, o.y + o.h - 8, o.w, 6); }
    ctx.lineJoin = ctx.lineCap = 'round'; ctx.beginPath(); // pilene sier alltid hvilken vei det går
    const q = 34, cy = o.y + 21; for (let x = Math.floor((a - p) / q) * q + p; x < b + q; x += q) { ctx.moveTo(x - way * 5, cy - 6.5); ctx.lineTo(x + way * 4, cy); ctx.lineTo(x - way * 5, cy + 6.5); }
    ctx.strokeStyle = warn ? '#fff' : YE; ctx.lineWidth = warn ? 7 : 5; ctx.stroke(); ctx.restore();
    if (o.st === 1) { const cx = clamp(o.x + o.w / 2, x0 + 60, x1 - 60); if (cx > o.x && cx < o.x + o.w) turnSign(cx, o.y + 20, -way); }
    if (o.color && symbols().has(o.color)) symbol(ctx, symbols().get(o.color), clamp((x0 + x1) / 2, o.x + 24, o.x + o.w - 24), o.y + o.h + 14, 10, col, 2.4);
  }
  function turnSign(x, y, way) { at(x, y, c => { c.beginPath(); c.roundRect(-22, -15, 44, 30, 9); fill(c, YE, 4.5); c.beginPath(); c.moveTo(-10, 0); c.lineTo(8, 0); c.moveTo(2, -7); c.lineTo(10, 0); c.lineTo(2, 7); ink(c, 5); }, 0, way * (still ? 1 : 1 + Math.sin(t * 20) * 0.12), 1); }
  const sushi = k => pic('sushi' + k, 34, 18, c => {
    c.beginPath(); c.roundRect(1, 12, 32, 5, 2.5); fill(c, ['#7FC6C2', '#F2A0AE', '#FFD873', '#B9A6E8'][k], 3);
    if (k === 1) { for (const x of [10, 24]) { c.beginPath(); c.roundRect(x - 6, 0, 12, 12, 3); fill(c, '#2E3B33', 2.8); c.beginPath(); c.ellipse(x, 2, 5, 2.4, 0, 0, T); fill(c, '#fff', 1.6); c.beginPath(); c.arc(x, 2, 1.7, 0, T); c.fillStyle = k ? '#FF8A5C' : RD; c.fill(); } return; }
    c.beginPath(); c.roundRect(5, 5, 24, 8, 4); fill(c, '#fff', 2.8); c.beginPath(); c.moveTo(3, 7); c.quadraticCurveTo(6, -1, 18, 0); c.quadraticCurveTo(31, 0, 31, 7); c.closePath(); fill(c, ['#FF8A6E', '', '#FFD25C', '#F25F5C'][k], 2.8); if (k === 2) { c.fillStyle = '#2E3B33'; c.fillRect(14, 0, 6, 12); }
  }, 4);

  // ---------- erter ----------
  const RAD = { right: 0, left: Math.PI, down: Math.PI / 2, up: -Math.PI / 2 };
  function drawShot(o) { // en feit bambusblåser med lepper
    const q = since(o), u = t - q.at, d = def(o), a = d.vx !== undefined || d.vy !== undefined ? Math.atan2(d.vy || 0, d.vx || 0) : RAD[o.dir] || 0, left = Math.cos(a) < -0.01, puff = o.st === 1 ? 1 + 0.2 * Math.min(1, u / 0.25) : q.from === 1 && u < 0.18 ? 0.86 : 1, r = o.w / 2;
    at(o.x + r, o.y + r, c => {
      c.save(); c.rotate(a); if (left) c.scale(1, -1); const kick = q.from === 1 && o.st === 0 ? -7 * Math.max(0, 1 - u / 0.2) : 0;
      c.beginPath(); c.roundRect(4 + kick, -9, r + 5, 18, 5); fill(c, '#9CC765', 4.5); c.beginPath(); c.roundRect(r + 3 + kick, -12, 8, 24, 4); fill(c, o.st === 1 ? '#FF6F7F' : '#E2596C', 4.5); c.restore();
      put(pic(`blow${o.st === 1 ? 1 : 0}${left ? 1 : 0}`, 40, 40, c => { c.beginPath(); c.arc(20, 20, 18, 0, T); fill(c, '#5FA845', 5); c.fillStyle = '#86C95A'; c.beginPath(); c.ellipse(15, 12, 8, 5, -0.5, 0, T); c.fill(); face(c, 20 + (left ? -2 : 2), 17, 7.4, o.st === 1 ? 'shock' : 'smug', left ? -1 : 1); c.fillStyle = 'rgba(255,110,130,.8)'; if (o.st === 1) { c.beginPath(); c.arc(6, 25, 5, 0, T); c.arc(34, 25, 5, 0, T); c.fill(); } }, 5), -20, -20);
    }, o.st === 1 && !still ? Math.sin(t * 60) * 0.06 : 0, puff);
    if (o.color && symbols().has(o.color)) symbol(ctx, symbols().get(o.color), o.x + r, o.y - 14, 9, cssColor(o.color), 2.4);
  }
  function drawPea(o) {
    if (o.st !== 2) { was.delete(o.id); return; }
    const q = was.get(o.id) || { x: o.x, y: o.y, a: 0 }, vx = o.x - q.x, vy = o.y - q.y, far = Math.hypot(vx, vy); was.set(o.id, q); if (far > 0.01 && far < 60) q.a = Math.atan2(vy, vx); q.x = o.x; q.y = o.y;
    const r = o.w / 2, left = Math.cos(q.a) < 0;
    at(o.x + r, o.y + r, c => { c.save(); c.rotate(q.a); c.globalAlpha = 0.5; c.beginPath(); c.moveTo(0, -r * 0.8); c.lineTo(-r * 4.6, 0); c.lineTo(0, r * 0.8); c.fillStyle = '#C8F08A'; c.fill(); c.globalAlpha = 1; c.restore(); if (left) c.scale(-1, 1);
      put(pic('pea' + o.w, o.w, o.w, (c, w) => { c.beginPath(); c.arc(w / 2, w / 2, w * 0.62, 0, T); fill(c, '#8FD14A', 4); c.fillStyle = '#C8F08A'; c.beginPath(); c.ellipse(w * 0.32, w * 0.24, w * 0.18, w * 0.11, -0.6, 0, T); c.fill(); face(c, w * 0.62, w * 0.42, w * 0.23, 'mad'); }, 6), -r, -r); });
  }

  // ---------- trampolinen ----------
  function drawPad(o) {
    const q = since(o), u = t - q.at, d = def(o), cx = o.x + o.w / 2, base = o.y + o.h, up = o.st === 2, boing = up ? 1 + 1.5 * Math.exp(-u * 13) * Math.cos(u * 36) : 1 + Math.sin(t * 3 + o.x) * 0.03, lean = clamp((d.vx || 0) / 900, -0.24, 0.24);
    const s = pic(`mochi${o.w}${up ? 1 : 0}`, o.w, 30, (c, w, h) => { // blid til den har fått deg i lufta
      c.beginPath(); c.moveTo(1, h); c.bezierCurveTo(-5, h * 0.2, w * 0.2, 0, w / 2, 0); c.bezierCurveTo(w * 0.8, 0, w + 5, h * 0.2, w - 1, h); c.closePath(); fill(c, '#FFC2CF', 5); c.fillStyle = '#FFE6EC'; c.beginPath(); c.ellipse(w * 0.34, 7, w * 0.17, 3.4, -0.1, 0, T); c.fill();
      if (up) face(c, w / 2, 13, 8, 'mad'); else { c.fillStyle = 'rgba(255,90,120,.6)'; c.beginPath(); c.arc(w * 0.26, 20, 4, 0, T); c.arc(w * 0.74, 20, 4, 0, T); c.fill(); c.fillStyle = IN; c.beginPath(); c.arc(w * 0.38, 15, 2.8, 0, T); c.arc(w * 0.62, 15, 2.8, 0, T); c.fill(); c.beginPath(); c.arc(w / 2, 16, 5, 0.1 * Math.PI, 0.9 * Math.PI); ink(c, 2.8); }
    }, 5);
    rr(ctx, o.x + 4, base - 7, o.w - 8, 12, 4, '#8E5AA8', 4);
    at(cx, base - 4, c => { c.transform(1, 0, -lean * 1.6, 1, 0, 0); put(s, -o.w / 2, -23); }, 0, 2 - clamp(boing, 0.5, 1.7), clamp(boing, 0.45, 2.2));
  }

  // ---------- det som kommer etter dere ----------
  const roll = new Map();
  function drawBall(o) {
    const q = roll.get(o.id) || { x: o.x, y: o.y, a: 0 }, u = t - since(o).at; roll.set(o.id, q);
    const mv = Math.hypot(o.x - q.x, o.y - q.y), way = Math.sign(o.x - q.x) || q.way || Math.sign((def(o).tx ?? o.x) - o.x) || 1; if (mv < 60) q.a += way * mv / (o.w / 2); q.way = way; q.x = o.x; q.y = o.y;
    const R = o.w / 2, mood = o.st === 0 ? 'sleep' : o.st === 3 ? 'dizzy' : 'mad', j = o.st === 1 && !still ? Math.sin(t * 50) * 3 : 0;
    if (o.st === 2 && !still && Math.random() < dt * 20) emit(1, () => ({ x: o.x + R - way * R * 0.6, y: o.y + o.h, vx: -way * 60, vy: rnd(-120, -40), g: 400, r: rnd(3, 6), c: '#fff', o: 1, max: 0.45 }));
    at(o.x + R + j, o.y + R, c => {
      put(pic(`ris${o.w}`, o.w, o.w, (c, w) => {
        const rim = () => { c.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * T, r = w / 2 + Math.sin(a * 11) * 1.8; c[i ? 'lineTo' : 'moveTo'](w / 2 + Math.cos(a) * r, w / 2 + Math.sin(a) * r); } c.closePath(); }; rim(); c.save(); c.fillStyle = '#FFFDF6'; c.fill(); c.clip();
        c.fillStyle = '#E3DCEB'; for (let i = 0; i < 46; i++) { const a = hash(i) * T, r = Math.sqrt(hash(i + 60)) * w * 0.48; c.save(); c.translate(w / 2 + Math.cos(a) * r, w / 2 + Math.sin(a) * r); c.rotate(hash(i + 9) * 3); c.beginPath(); c.ellipse(0, 0, 4.6, 2.1, 0, 0, T); c.fill(); c.restore(); }
        c.fillStyle = '#2B3A34'; for (let i = 0; i < 3; i++) { c.save(); c.translate(w / 2, w / 2); c.rotate(i * T / 3 + 0.4); c.beginPath(); c.roundRect(-w * 0.15, w * 0.35, w * 0.3, w * 0.3, 7); c.fill(); ink(c, 3); c.restore(); } c.restore(); rim(); ink(c, 5.5);
      }, 6), -R, -R);
    }, q.a);
    for (const g of stuck) if (g.ball === o.id) { const a = g.a + q.a - g.q; at(o.x + R + Math.cos(a) * R * 0.86, o.y + R + Math.sin(a) * R * 0.86, c => drawChar(c, g.char, -20, -20, 40, 40, { t, face: 0, dead: true, hat: true, horns: true, squash: 0.62 }), a + Math.PI / 2); }
    at(o.x + R + j + (o.st === 2 ? way * R * 0.16 : 0), o.y + R + (still ? 0 : Math.sin(q.a * 2) * 3), c => put(pic('risfjes' + mood + o.w, o.w, o.w, (c, w) => face(c, w / 2, w * 0.4, w * 0.19, mood), 2), -R, -R), Math.sin(q.a) * 0.13);
    if (o.st === 0 && !still) zzz(ctx, o.x + o.w * 0.8, o.y + 6, 1);
    if (o.st === 1) bang(o.x + R, o.y - 8, u);
  }
  function drawTide(o, x0, x1) {
    const u = t - since(o).at, warn = o.st === 1, y = o.y + (warn && !still ? Math.sin(t * 40) * 2 : 0), a = Math.max(o.x, x0 - 20), b = Math.min(o.x + o.w, x1 + 20), low = Math.min(o.y + o.h, v.height + 300), edge = Math.min(y, cam.y + H / 2 / z);
    if (b <= a) return; if (o.st === 0 && o.y > v.height - 20) return;
    ctx.save(); ctx.beginPath(); ctx.rect(o.x, y - 60, o.w, low - y + 60); ctx.clip();
    const wave = (dy, amp, sp, ph) => { ctx.beginPath(); ctx.moveTo(a - 4, low); for (let x = Math.floor(a / 14) * 14; x <= b + 14; x += 14) ctx.lineTo(x, y + dy + Math.sin(x * 0.05 + t * sp + ph) * amp); ctx.lineTo(b + 18, low); ctx.closePath(); };
    wave(-3, 6, 3.4, 2); fill(ctx, '#9A5A34', 4.5); wave(9, 5, 2.6, 0); ctx.fillStyle = '#6E3B1F'; ctx.fill();
    const cx = clamp(cam.x, o.x + 50, o.x + o.w - 50); ctx.fillStyle = 'rgba(255,226,190,.35)'; for (let x = Math.ceil(a / 70) * 70; x < b; x += 70) { const q = hash(x), f = (t * (0.5 + q * 0.5) + q) % 1; ctx.beginPath(); ctx.arc(x + q * 30, y + 120 - f * 100, 3 + q * 5, 0, T); ctx.fill(); }
    ctx.restore(); if (o.st) at(cx, y + 17 + Math.sin(t * 3) * 3, c => put(pic('tidefjes', 90, 60, c => face(c, 45, 18, 17, 'mad'), 4), -45, -20)); // sjokolade med vond vilje
    if (warn) { bang(clamp(cx, x0 + 40, x1 - 40), edge - 14, u); if (!still && Math.random() < dt * 30) emit(1, () => ({ x: rnd(a, b), y: edge, vy: rnd(-260, -120), g: 700, r: rnd(3, 6), c: '#8A4F2C', o: 1, max: 0.6 })); }
  }

  // ---------- dører ----------
  function drawMimic(o, k) {
    const q = since(o), u = t - q.at, w = o.w, h = o.h, cx = o.x + w / 2, base = o.y + h;
    if (o.st === 0 || (o.st === 3 && !u)) { // nesten som den ordentlige: puster litt, og tunga stikker ut under
      const b = still ? 0 : Math.max(0, Math.sin(t * 1.6 + o.x)) ** 6 * 0.03; ctx.save(); ctx.translate(cx, base); ctx.scale(1 + b, 1 - b); ctx.translate(-cx, -base); drawDoor({ door: { x: o.x, y: o.y, w, h, open: false, mimic: true }, players: [] }, t, k, sc);
      ctx.beginPath(); ctx.roundRect(cx + 4, base - 5, 12, 9, [0, 0, 5, 5]); fill(ctx, '#FF7F95', 3); ctx.restore(); return;
    }
    const chew = o.st === 2 ? (u < 0.09 ? 1 : 0.28 + 0.34 * Math.abs(Math.sin((u - 0.09) * 15))) : 0, grow = o.st === 2 && !still ? 1.12 + 0.1 * Math.sin(u * 30) * Math.exp(-u * 3) : 1.04;
    at(cx, base, c => { // kjeft der døra var
      const top = -h * (0.42 + 0.34 * chew), jaw = -h * 0.36 * (1 - 0.35 * chew), wd = w + 14;
      c.beginPath(); c.roundRect(-wd / 2 + 4, top, wd - 8, -top, 6); fill(c, '#5A1630', 4.5);
      if (chew) { c.beginPath(); c.ellipse(2, jaw + 6, w * 0.3, h * 0.17, 0, 0, T); fill(c, '#FF7F95', 4); }
      const teeth = (y, d) => { c.beginPath(); c.moveTo(-w / 2, y); for (let i = 0; i < 5; i++) { c.lineTo(-w / 2 + (i + 0.5) * w / 5, y + d * 15); c.lineTo(-w / 2 + (i + 1) * w / 5, y); } c.closePath(); fill(c, '#fff', 3.4); };
      c.beginPath(); c.roundRect(-wd / 2, jaw, wd, -jaw + 2, [4, 4, 10, 10]); if (chew) teeth(jaw + 3, -1); c.beginPath(); c.roundRect(-wd / 2, jaw, wd, -jaw + 2, [4, 4, 10, 10]); fill(c, '#1F9E9A', 4.5); c.strokeStyle = 'rgba(29,26,43,.35)'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(-w * 0.17, jaw + 4); c.lineTo(-w * 0.17, -2); c.moveTo(w * 0.17, jaw + 4); c.lineTo(w * 0.17, -2); c.stroke();
      if (chew) teeth(top, 1); c.beginPath(); c.moveTo(-wd / 2, top + 3); c.lineTo(-wd / 2, top - 6); c.bezierCurveTo(-wd / 2, top - 44, wd / 2, top - 44, wd / 2, top - 6); c.lineTo(wd / 2, top + 3); c.closePath(); fill(c, '#8A4A20', 4.5);
      c.beginPath(); c.moveTo(-wd / 2 - 6, top - 8); c.bezierCurveTo(-wd / 2, top - 58, wd / 2, top - 58, wd / 2 + 6, top - 8); c.quadraticCurveTo(wd / 2 - 8, top - 16, wd / 4, top - 22); c.quadraticCurveTo(0, top - 30, -wd / 4, top - 22); c.quadraticCurveTo(-wd / 2 + 8, top - 16, -wd / 2 - 6, top - 8); fill(c, '#FFFEFA', 3.5);
      const f = pic('mimfjes' + (o.st === 2 ? 1 : 0), 60, 40, c => { for (const d of [-1, 1]) { c.beginPath(); c.arc(30 + d * 12, 18, 9.5, 0, T); fill(c, '#fff', 3.6); if (o.st === 2) { c.fillStyle = IN; c.beginPath(); c.arc(30 + d * 9.5, 20, 4, 0, T); c.fill(); c.beginPath(); c.moveTo(30 + d * 23, 6); c.lineTo(30 + d * 3, 14); ink(c, 5); } else { c.beginPath(); c.moveTo(30 + d * 5, 18); c.quadraticCurveTo(30 + d * 12, 25, 30 + d * 19, 18); ink(c, 3.6); } } }, 4); put(f, -30, top - 40);
      if (o.st === 3) { c.beginPath(); c.moveTo(-w * 0.2, jaw + 9); c.quadraticCurveTo(0, jaw + 19, w * 0.2, jaw + 7); ink(c, 4); c.beginPath(); c.moveTo(w * 0.24, jaw + 6); c.lineTo(w * 0.62, jaw - 7); ink(c, 6); c.strokeStyle = '#FFE1A8'; c.lineWidth = 2.6; c.stroke(); } // mett, med tannpirker
    }, o.st === 2 && !still ? Math.sin(u * 30) * 0.05 * Math.exp(-u * 4) : 0, grow, o.st === 3 ? 1.04 : 2.1 - grow);
  }
  // Den ordentlige døra, når den er av den feige sorten
  const doorVis = { x: 0, dir: 1, puff: 0 };
  function door(view, k) {
    const d = view.door; if (!d) return;
    if (d.st === undefined || d.open || (d.st === 0 && !d.i)) { doorVis.x = d.x; return drawDoor(view, t, k, sc); }
    const vx = dt ? (d.x - doorVis.x) / dt : 0; if (Math.abs(vx) > 20) doorVis.dir = Math.sign(vx); doorVis.x = d.x;
    const runs = d.st === 2, spent = d.st === 3, cx = d.x + d.w / 2, base = d.y + d.h, near = view.players.find(p => p.hasKey), look = near ? Math.sign(near.x - cx) || 1 : -doorVis.dir;
    const hop = runs ? Math.abs(Math.sin(t * 24)) * 7 : 0, lift = spent ? 5 : 12, s = Math.sin(t * 24), breathe = spent && !still ? Math.sin(t * 7) * 0.035 : 0;
    for (const f of [-1, 1]) { // beina
      const swing = runs ? f * s * 15 : f * 2, up = runs ? Math.max(0, f * s) * 9 : 0, x = cx + f * 14, y = base - lift - hop - 2; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + swing * 0.2, y + 8, x + swing, base - 4 - up); ctx.lineWidth = 7; ctx.strokeStyle = IN; ctx.stroke(); ctx.beginPath(); ctx.ellipse(x + swing + doorVis.dir * 4, base - 3 - up, 10, 5.5, 0, 0, T); fill(ctx, RD, 3.5);
    }
    ctx.save(); ctx.translate(cx, base); ctx.rotate(runs ? doorVis.dir * 0.13 + s * 0.04 : spent ? 0.06 : !still && near && Math.abs(near.x - cx) < 260 ? Math.sin(t * 40) * 0.015 : 0); ctx.scale(1 + breathe, 1 - breathe); ctx.translate(-cx, -base - lift - hop);
    drawDoor({ door: { ...d, open: false }, players: [] }, t, k, sc);
    at(cx, d.y + d.h * 0.2, c => { // øynene over kransen, som blir en rund munn
      if (spent) face(c, 0, 0, 11, 'tired'); else for (const f of [-1, 1]) { c.beginPath(); c.arc(f * 11, 0, 10, 0, T); fill(c, '#fff', 3.8); c.fillStyle = IN; c.beginPath(); c.arc(f * 11 + look * 4, 1, 3.6, 0, T); c.fill(); c.beginPath(); c.moveTo(f * 18, -14); c.lineTo(f * 5, -18); ink(c, 4); }
    }); ctx.restore();
    if ((runs || spent) && !still) for (let i = 0; i < 3; i++) { const u = (t * (runs ? 2.4 : 0.9) + i / 3) % 1, w = runs ? -doorVis.dir : i % 2 ? 1 : -1, x = cx + w * (26 + u * 34), y = d.y + 4 - Math.sin(u * 2.6) * 18 + u * 26; ctx.globalAlpha = 1 - u * u; ctx.beginPath(); ctx.moveTo(x, y - 8); ctx.quadraticCurveTo(x + 7, y + 2, x, y + 4); ctx.quadraticCurveTo(x - 7, y + 2, x, y - 8); fill(ctx, '#8FDCF2', 3); ctx.globalAlpha = 1; } // svettedråper
    if (runs && !still && Math.random() < dt * 30) emit(1, () => ({ x: cx - doorVis.dir * 20, y: base, vx: -doorVis.dir * 90, vy: -40, r: rnd(4, 7), max: 0.4 }));
  }

  // ---------- skilt, lykter og pakker ----------
  function drawSigns(x0, x1) {
    for (const s of plan.signs) {
      if (s.x < x0 - 160 || s.x > x1 + 160) continue;
      const lines = wrap(s.text), wd = lines.w + 26, hd = lines.length * 20 + 13, k = clamp(13.5 / (17 * z), 1, 1.35); // k: aldri mindre skrift enn at en telefon klarer det
      const b = pic('skilt' + s.text, wd, hd + 62, (c, w) => {
        c.beginPath(); c.roundRect(w / 2 - 5, hd - 4, 10, 66, 2); fill(c, '#9B653F', 4);
        c.save(); c.translate(w / 2, hd / 2); c.rotate((hash(s.x) - 0.5) * 0.07); c.translate(-w / 2, -hd / 2);
        c.beginPath(); c.moveTo(3, 1); c.lineTo(w - 5, 0); c.lineTo(w, hd * 0.3); c.lineTo(w - 4, hd * 0.55); c.lineTo(w - 1, hd - 1); c.lineTo(5, hd); c.lineTo(0, hd * 0.7); c.lineTo(4, hd * 0.4); c.closePath(); fill(c, '#F0C58B', 4.5);
        c.strokeStyle = 'rgba(155,101,63,.5)'; c.lineWidth = 2; c.beginPath(); for (let y = 12; y < hd - 5; y += 14) { c.moveTo(9, y); c.lineTo(9 + w * 0.16, y + 1); c.moveTo(w - 9, y + 5); c.lineTo(w - 9 - w * 0.12, y + 4); } c.stroke();
        c.fillStyle = IN; c.font = `900 17px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; lines.forEach((l, i) => c.fillText(l, w / 2, 17 + i * 20)); c.restore();
      }, 8);
      at(s.x, s.y + 3, () => put(b, -wd / 2, -hd - 62), 0, k); marks.push([s.x - wd / 2 * k, s.y - (hd + 60) * k, wd * k, hd * k]);
    }
  }
  const wrapped = new Map(); let pen = null;
  function wrap(text) {
    let L = wrapped.get(text); if (L) return L; pen = pen || document.createElement('canvas').getContext('2d'); pen.font = `900 17px ${FONT}`; L = [];
    for (const v of text.split(' ')) { const w = v.replace('|', ''), q = L.length ? L[L.length - 1] + ' ' + w : w; if (L.length && (v !== w || pen.measureText(q).width > 150)) L.push(w); else L[Math.max(0, L.length - 1)] = q; }
    L.w = Math.max(...L.map(l => pen.measureText(l).width)); wrapped.set(text, L); return L;
  }
  let lastCp = null, litAt = -9;
  function drawLamps(x0, x1) { // et sjekkpunkt er en lykt som våkner når den første er framme
    if (v.cp === undefined) return;
    if (lastCp !== null && v.cp > lastCp) { litAt = t; const c = plan.cps[v.cp]; if (c) { emit(16, i => ({ x: plan.lamps[v.cp], y: c.y - 30, vx: Math.cos(i / 16 * T) * rnd(80, 170), vy: Math.sin(i / 16 * T) * rnd(80, 170), r: rnd(3, 5), c: i % 2 ? YE : '#fff', o: 1, max: 0.6, k: 1 })); say(plan.lamps[v.cp], c.y - 66, ['Trygt! For nå.', 'Framgang!', 'Alle er med hit'][v.cp % 3], 1.5); } } lastCp = v.cp;
    plan.cps.forEach((c, i) => {
      if (!i || c.x < x0 - 80 || c.x > x1 + 80) return; const on = i <= v.cp, x = plan.lamps[i], y = c.y + PH, u = i === v.cp ? t - litAt : 9;
      if (on) { ctx.globalAlpha = 0.2 + (still ? 0 : Math.sin(t * 5 + i) * 0.03); ctx.fillStyle = '#FFC766'; ctx.beginPath(); ctx.arc(x, y - 56, 46, 0, T); ctx.fill(); ctx.globalAlpha = 1; }
      ctx.beginPath(); ctx.moveTo(x - 17, y); ctx.lineTo(x - 17, y - 86); ctx.lineTo(x + 2, y - 86); ctx.lineTo(x + 2, y - 78); ctx.lineCap = ctx.lineJoin = 'round'; ctx.lineWidth = 8; ctx.strokeStyle = IN; ctx.stroke(); ctx.lineWidth = 3; ctx.strokeStyle = '#C98B57'; ctx.stroke();
      at(x + 2, y - 78, () => put(pic('lykt' + (on ? 1 : 0), 34, 40, (c, w) => { c.beginPath(); c.roundRect(w / 2 - 9, 0, 18, 7, 3); fill(c, '#5B3A56', 3.4); c.beginPath(); c.ellipse(w / 2, 20, 16, 14.5, 0, 0, T); fill(c, on ? '#FFC04D' : '#80729A', 4); c.strokeStyle = on ? '#E8933A' : '#665A80'; c.lineWidth = 2; c.beginPath(); c.moveTo(3, 13); c.quadraticCurveTo(w / 2, 17, w - 3, 13); c.moveTo(3, 28); c.quadraticCurveTo(w / 2, 32, w - 3, 28); c.stroke();
        c.fillStyle = IN; if (on) { c.beginPath(); c.arc(w / 2 - 5.5, 19, 2.3, 0, T); c.arc(w / 2 + 5.5, 19, 2.3, 0, T); c.fill(); c.beginPath(); c.arc(w / 2, 20.5, 4, 0.1 * Math.PI, 0.9 * Math.PI); ink(c, 2.4); } else { c.beginPath(); for (const d of [-6, 6]) { c.moveTo(w / 2 + d - 3, 20); c.lineTo(w / 2 + d + 3, 20); } ink(c, 2.4); } c.beginPath(); c.roundRect(w / 2 - 8, 33, 16, 6, 3); fill(c, '#5B3A56', 3.4); }, 4), -17, 0), still ? 0 : Math.sin(t * 1.7 + i) * 0.08 + (u < 0.8 ? Math.sin(u * 22) * 0.3 * (0.8 - u) : 0));
    });
  }
  function drawRest(o) {
    const q = since(o), u = t - q.at; if (!o.st) return;
    const s = pic('rest' + o.v, o.w, o.h, (c, w, h) => { // snacksen er pakket inn i seg selv
      const p = () => { c.beginPath(); c.roundRect(0, 0, w, h, 5); }; p(); c.save(); c.fillStyle = (CHARS[o.v] || CHARS[8]).color; c.fill(); c.clip(); drawBody(c, o.v, w / 2, h / 2 - (([33, 10, 0, 4, 37, 2, 22, 36, 0, 6, 15, 3][o.v] || 0) - 10) * 0.36, 0.42); c.fillStyle = 'rgba(29,26,43,.12)'; c.fillRect(0, h - 5, w, 5); c.restore();
      c.fillStyle = RD; c.fillRect(0, 2, w, 5.5); c.strokeStyle = IN; c.lineWidth = 1.6; c.beginPath(); c.moveTo(0, 8); c.lineTo(w, 8); c.stroke(); p(); ink(c, 4);
      for (const d of [-1, 1]) { c.beginPath(); c.moveTo(w / 2, 2); c.quadraticCurveTo(w / 2 + d * 13, -10, w / 2 + d * 14, -1); c.quadraticCurveTo(w / 2 + d * 12, 7, w / 2, 3); fill(c, '#FF5A50', 3); } c.beginPath(); c.arc(w / 2, 2.5, 3.2, 0, T); fill(c, RD, 2.6); // sløyfe
      const y = 15.5; c.fillStyle = '#fff'; c.globalAlpha = 0.55; c.beginPath(); c.ellipse(w / 2, y + 2, 13, 7.5, 0, 0, T); c.fill(); c.globalAlpha = 1; c.beginPath(); c.moveTo(w / 2 - 10, y - 2); c.lineTo(w / 2 - 5, y - 3.8); c.moveTo(w / 2 + 10, y - 2); c.lineTo(w / 2 + 5, y - 3.8); ink(c, 1.8); // trist
      c.fillStyle = IN; c.beginPath(); c.ellipse(w / 2 - 6.5, y + 0.8, 2, 2.5, 0, 0, T); c.ellipse(w / 2 + 6.5, y + 0.8, 2, 2.5, 0, 0, T); c.fill(); c.beginPath(); c.arc(w / 2, y + 7.4, 3.6, 1.15 * Math.PI, 1.85 * Math.PI); ink(c, 2.2); c.beginPath(); c.ellipse(w / 2 + 8.6, y + 5, 1.7, 2.4, 0, 0, T); c.fillStyle = '#4FB4E8'; c.fill();
    }, 9);
    const pop = q.from === 0 && u < 0.22 ? back(u / 0.22) : 1; ctx.globalAlpha = o.st === 1 ? (still ? 0.6 : 0.45 + 0.4 * Math.sin(t * 14)) : 1;
    at(o.x + o.w / 2 + (o.st === 1 && !still ? Math.sin(t * 40) : 0), o.y + o.h, () => put(s, -o.w / 2, -o.h), 0, 2 - pop, pop); ctx.globalAlpha = 1;
  }

  // ---------- å dø ----------
  const acts = [], ghosts = [], stuck = [], says = [], after = new Map(), turn = {};
  let shake = 0, shakeAt = -9, lost = -9;
  const next = (k, n) => (turn[k] = ((turn[k] ?? Math.floor(Math.random() * n)) + 1) % n); // ny variant hver gang, ikke bare tilfeldig
  const say = (x, y, text, max = 1.1) => { // en ny boble tar plassen til den som alt er der, så ti på en gang ikke blir en haug
    for (let i = says.length - 1; i >= 0; i--) if (Math.abs(says[i].x - x) < 150 && Math.abs(says[i].y - y) < 60) says.splice(i, 1);
    says.push({ x, y, text, t, max }); if (says.length > 4) says.shift(); };
  const jolt = (k, x) => { const near = clamp(1.3 - Math.abs(x - cam.x) * z / W, 0, 1) * k; if (near > shake || t - shakeAt > 0.2) { shake = near; shakeAt = t; } };
  const burst = (x, y, n, cols, speed = 220) => emit(n, i => ({ x, y, vx: Math.cos(i / n * T + 0.3) * rnd(0.5, 1) * speed, vy: Math.sin(i / n * T + 0.3) * rnd(0.5, 1) * speed - 60, g: 520, r: rnd(3, 6), c: cols[i % cols.length], o: 1, max: rnd(0.4, 0.75) }));
  function near(type, x, y) { let best = null, d = 260; for (const o of v.objects) if (o.type === type) { const q = Math.hypot(clamp(x, o.x, o.x + o.w) - x, clamp(y, o.y, o.y + o.h) - y); if (q < d) { d = q; best = o; } } return best; }

  function events() {
    for (const e of v.events || []) {
      if (e.type === 'die' || e.type === 'fall') died(e);
      else if (e.type === 'ring') {
        const p = v.players.find(q => q.id === e.who), x = e.x, y = e.y - 18;
        if (e.cause === 'ny') { burst(x, y, 10, [YE, '#fff', PK], 150); say(x, y - 44, ['Værsågod, badering', 'Så, så. Ta en and', 'Til de aller minste'][next('ny', 3)], 1.7); } else { burst(x, y, 12, [YE, '#fff', PK], 260); acts.push({ kind: 'ring', x, y, t, way: next('w', 2) ? 1 : -1 }); if (p) say(x, y - 44, 'Kvakk!', 0.8); }
      } else if (e.type === 'slam') { jolt(3.2, e.x); const o = near('crusher', e.x, e.y); if (o) { const ice = o.skin === 'istapp', y = o.y + o.h; emit(ice ? 9 : 8, i => ({ x: e.x + (i % 2 ? 1 : -1) * rnd(6, o.w / 2), y, vx: (i % 2 ? 1 : -1) * rnd(60, 190), vy: rnd(-170, -30), g: 500, r: rnd(3, 6), c: ice ? '#C9F0FF' : '#FFF1D6', o: 1, max: 0.45 })); } } else if (e.type === 'snap') emit(4, i => ({ x: e.x + rnd(-16, 16), y: e.y, vx: rnd(-70, 70), vy: rnd(-90, -20), r: rnd(3, 5), max: 0.35, c: CR }));
      else if (e.type === 'spring') emit(8, i => ({ x: e.x + rnd(-20, 20), y: e.y, vx: rnd(-90, 90), vy: rnd(-260, -90), g: 500, r: rnd(2.5, 4.5), c: i % 2 ? '#FFC2CF' : '#fff', o: 1, max: 0.5 }));
      else if (e.type === 'flee') { const d = v.door; say(e.x, e.y - 74, TAUNT[((d && d.i) || 1) % TAUNT.length], 1.2); emit(10, () => ({ x: e.x + rnd(-24, 24), y: e.y + 38, vx: rnd(-120, 120), vy: rnd(-60, 0), r: rnd(4, 8), max: 0.5 })); }
    }
  }
  function died(e) {
    const p = v.players.find(q => q.id === e.who), cause = WORDS[e.cause] ? e.cause : e.type === 'fall' ? 'sjokolade' : 'pigg', me = e.who === meId, char = p ? p.char : 8, x = e.x, y = Math.min(e.y, v.height + 10), g = next(cause, 60);
    after.set(e.who, { cause, t }); if (me) { lost = t; jolt(6, cam.x); } else jolt(2, x);
    const a = { kind: cause, v: g % 3, char, x, y, t, way: g % 2 ? 1 : -1, me };
    if (cause === 'pinner') { const o = near('crusher', x, y); a.of = o && o.id; a.x = o ? o.x + o.w / 2 : x; }
    if (cause === 'ert') { const o = near('pea', x, y - 20); if (o) { const q = was.get(o.id); a.way = q && q.a !== undefined ? (Math.cos(q.a) < 0 ? -1 : 1) : a.way; } }
    if (cause === 'ball') { const o = near('chaser', x, y), q = o && roll.get(o.id); if (q) { stuck.push({ ball: o.id, a: Math.atan2(y - 20 - o.y - o.h / 2, x - o.x - o.w / 2), q: q.a, char, t }); if (stuck.length > 5) stuck.shift(); a.v = 3; } }
    if (cause === 'dor') { const o = near('mimic', x, y); if (o) { a.x = o.x + o.w / 2; a.y = o.y + o.h; } }
    acts.push(a); if (acts.length > 9) acts.shift();
    const say = p && p.deaths > 0 && p.deaths % 10 === 0 ? `Nummer ${p.deaths}!` : WORDS[cause][Math.floor(g / 1) % WORDS[cause].length]; // hvert tiende er et jubileum
    ghosts.push({ char, x, y: y - PH, t: t + 0.22, text: say, me, i: g }); if (ghosts.length > 10) ghosts.shift();
    if (WET[cause]) burst(x, y - 6, 8, ['#8A4F2C', '#A86A3E'], 260); else if (cause === 'istapp') burst(x, y - 20, 10, ['#C9F0FF', '#fff'], 240); else if (cause === 'ert') burst(x, y - 20, 9, [GR, '#C8F08A'], 230); else burst(x, y - 18, 8, ['#fff', (CHARS[char] || CHARS[8]).color], 200);
  }
  function star(x, y, u, col) { // tegneseriesmellet: her døde noen
    if (u > 0.2) return; const k = still ? 1 : back(u / 0.09); ctx.globalAlpha = clamp((0.2 - u) * 14, 0, 1); at(x, y, () => put(pic('smell' + col, 92, 92, c => { c.beginPath(); for (let i = 0; i < 20; i++) { const a = i / 20 * T, r = i % 2 ? 25 : 40 + hash(i) * 6; c[i ? 'lineTo' : 'moveTo'](46 + Math.cos(a) * r, 46 + Math.sin(a) * r); } c.closePath(); fill(c, col, 5); c.beginPath(); for (let i = 0; i < 20; i++) { const a = i / 20 * T, r = i % 2 ? 14 : 26; c[i ? 'lineTo' : 'moveTo'](46 + Math.cos(a) * r, 46 + Math.sin(a) * r); } c.closePath(); c.fillStyle = '#fff'; c.fill(); }, 4), -46, -46), hash(x) * 3, k); ctx.globalAlpha = 1;
  }
  const COL = { pigg: GR, hammer: YE, klem: YE, ball: '#fff', pinner: '#FF8A6E', istapp: '#9BE0FA', ert: GR, dor: '#FF8FA3' };
  function drawActs() {
    for (let i = acts.length - 1; i >= 0; i--) {
      const a = acts[i], u = t - a.t, k = a.kind, who = { t: t + 0.4, face: a.way, dead: true, horns: true }; if (u > 1.5 || u < 0) { acts.splice(i, 1); continue; }
      const body = (c, o = {}, s = 1) => drawChar(c, a.char, -PW / 2 * s, -PH * s, PW * s, PH * s, { ...who, ...o });
      if (COL[k]) star(a.x, a.y - 18, u, COL[k]);
      if (k === 'ring') { // baderingen flyr av gårde og tømmes for luft
        if (u < 0.9) at(a.x + a.way * u * 190 + Math.sin(u * 22) * 22, a.y - 130 * u - Math.cos(u * 17) * 20, () => { put(ringPic('hel'), -28, -16); }, u * 11 * a.way, 1 - u * 0.8);
      } else if (still) { if (u < 0.5 && !WET[k]) { ctx.globalAlpha = 1 - u * 2; at(a.x, a.y, c => body(c, FLAT[k] ? { squash: 0.3 } : {})); ctx.globalAlpha = 1; }
      } else if (k === 'pigg') {
        if (a.v === 0 && u < 0.95) at(a.x + a.way * u * 70 + Math.sin(u * 19) * 60 * u, a.y - 14 - u * 170 + Math.cos(u * 15) * 34 * u, c => { c.translate(0, 16); body(c, { air: true }); if (Math.random() < dt * 40) emit(1, () => ({ x: a.x + a.way * u * 70 + Math.sin(u * 19) * 60 * u, y: a.y - 14 - u * 170, vx: rnd(-40, 40), vy: rnd(0, 60), r: rnd(3, 6), max: 0.4 })); }, a.way * u * 13, 1.12 - u, 1.12 - u); // ballong det går luft ut av
        else if (a.v === 1 && u < 0.6) at(a.x, a.y - 9 + Math.min(5, u * 20), c => { body(c, { squash: 1.16 }); for (let q = 0; q < 3; q++) { const b = u * 9 + q * T / 3; symbol(c, 0, Math.cos(b) * 24, -50 + Math.sin(b) * 7, 5, YE, 1.8); } }, Math.sin(u * 60) * 0.12 * (1 - u)); // sitter fast og ser stjerner
        else if (a.v === 2 && u < 0.85) at(a.x + a.way * u * 60, a.y - Math.sin(u / 0.85 * Math.PI) * 120, c => { c.translate(0, 18); body(c, { air: true, dead: u > 0.5, squash: 1.1 }); }, a.way * u * 8, 1 - Math.max(0, u - 0.6) * 3);
      } else if (FLAT[k] && a.v < 3) {
        if (u < 0.45) at(a.x, a.y, c => body(c, { squash: 0.24 + (a.v === 1 ? Math.abs(Math.sin(u * 26)) * 0.35 * u : 0) }));
        else if (a.v === 1 && u < 1) at(a.x + a.way * (u - 0.45) * 90, a.y, c => body(c, { squash: 0.45 + 0.4 * Math.sin(u * 30), moving: true }), 0, 1 - Math.max(0, u - 0.8) * 5); // trekkspill
        else if (a.v !== 1 && u < 1.25) { const q = u - 0.45; ctx.globalAlpha = clamp((1.25 - u) * 4, 0, 1); at(a.x + Math.sin(q * 9) * 26, a.y - q * 90, c => { c.translate(0, 8); body(c, { squash: 0.24 }); }, Math.cos(q * 9) * 0.5 * a.way); ctx.globalAlpha = 1; } // løsner som et ark
      } else if (k === 'pinner') { // med opp til den som er sulten
        const o = v.objects.find(q => q.id === a.of), up = u < 0.12 ? 0 : (u - 0.12) ** 2 * 1500; if (u < 0.85) at(a.x, a.y - up, c => { c.translate(0, -10); body(c, { air: true, dead: a.v === 2, face: Math.sin(u * 40) > 0 ? 1 : -1, squash: 1.12 }); if (o && o.skin === 'pinner' && up > 0) for (const d of [-1, 1]) { c.beginPath(); c.moveTo(d * 15, -14); c.lineTo(d * 24, -150); c.lineWidth = 11; c.strokeStyle = IN; c.stroke(); c.lineWidth = 5.5; c.strokeStyle = '#D43A34'; c.stroke(); } }, Math.sin(u * 32) * 0.18);
      } else if (k === 'istapp') {
        if (u < 0.5) at(a.x, a.y, c => { body(c); c.beginPath(); c.roundRect(-25, -52, 50, 54, 9); c.fillStyle = 'rgba(160,226,250,.62)'; c.fill(); ink(c, 4); c.beginPath(); c.moveTo(-17, -40); c.lineTo(-8, -46); c.moveTo(-18, -28); c.lineTo(-13, -32); c.strokeStyle = '#fff'; c.lineWidth = 4; c.stroke(); if (u > 0.3) { c.beginPath(); c.moveTo(4, -52); c.lineTo(-4, -34); c.lineTo(9, -22); c.lineTo(-3, 0); ink(c, 3); } }, u > 0.3 ? Math.sin(u * 90) * 0.05 : 0); // isbit
        else if (!a.done) { a.done = true; burst(a.x, a.y - 24, 12, ['#C9F0FF', '#fff', '#9BE0FA'], 280); }
      } else if (k === 'ert') {
        if (u < 1.05) { if (a.v === 2 && a.way > 0 !== a.x > cam.x) glass(a, u, body); else at(a.x + a.way * u * 330, a.y - 380 * u + 620 * u * u, c => { c.translate(0, 20); body(c, { air: true }); }, a.way * u * 15); }
      } else if (k === 'dor') { // bare lua kommer ut igjen
        if (u > 0.55) { const q = u - 0.55; at(a.x + a.way * (18 + q * 130), a.y - 46 - 210 * q + 480 * q * q, c => drawHat(c, 0, 0, 0.3), a.way * q * 9); if (!a.done) { a.done = true; say(a.x, a.y - 100, ['Rap!', 'Mmm!', 'Mer!'][a.v], 0.9); burst(a.x, a.y - 40, 6, ['#fff'], 120); } }
      } else if (WET[k]) { // lua flyter litt til
        const q = Math.min(1, u / 0.2), s = clamp((1.5 - u) * 3, 0, 1); if (a.y > -40) at(a.x, a.y - 12 + Math.sin(u * 7) * 3 + (1 - s) * 16, c => { if (a.v === 1 && u < 0.9) { for (const d of [-1, 1]) { c.beginPath(); c.moveTo(d * 7, 14); c.lineTo(d * 8 + Math.sin(u * 40 + d) * 4, -10); ink(c, 7); c.beginPath(); c.ellipse(d * 8 + Math.sin(u * 40 + d) * 4 + 3, -13, 8, 5, 0, 0, T); c.fillStyle = IN; c.fill(); } } else drawHat(c, 0, 4, 0.3); }, Math.sin(u * 5) * 0.2, q);
        if (u > 0.2 && Math.random() < dt * 9) emit(1, () => ({ x: a.x + rnd(-10, 10), y: a.y - 6, vy: rnd(-50, -20), r: rnd(3, 5), c: '#A86A3E', o: 1, max: 0.4 }));
      }
    }
    for (let i = stuck.length - 1; i >= 0; i--) if (t - stuck[i].t > 3 || !v.objects.some(o => o.id === stuck[i].ball && o.st)) stuck.splice(i, 1);
  }
  function glass(a, u, body) { // en sjelden gang: rett i ruta, og sakte ned
    const q = Math.min(1, u / 0.18), slide = Math.max(0, u - 0.3) ** 2 * 130; ctx.globalAlpha = clamp((1.05 - u) * 4, 0, 1);
    at(a.x + a.way * 40 * q, a.y - 90 * q + slide, c => { body(c, { squash: u > 0.18 && u < 0.3 ? 0.8 : 0.95, face: 0 }, 1 + q * 1.1); }, a.way * 0.14 * q); ctx.globalAlpha = 1;
  }
  function drawGhosts() {
    const busy = ghosts.length > 5;
    for (let i = ghosts.length - 1; i >= 0; i--) {
      const g = ghosts[i], u = (t - g.t) / GHOST; if (u >= 1) { ghosts.splice(i, 1); continue; } if (u < 0) continue;
      const low = cam.y + H / 2 / z - 40, up = 1 - (1 - u) * (1 - u), x = g.x + (still ? 0 : Math.sin(u * 9 + g.i) * 9), y = Math.min(g.y, low - PH) - 10 - up * 92, s = 0.86, w = PW * s, h = PH * s, flap = still ? 0 : Math.sin(t * 17 + i) * 0.5;
      ctx.globalAlpha = clamp(u * 9, 0, 1) * clamp((1 - u) * 2.8, 0, 1) * 0.92;
      for (const d of [-1, 1]) at(x + d * w * 0.42, y - h * 0.5, c => { c.beginPath(); c.moveTo(0, 2); c.quadraticCurveTo(d * 9, -15, d * 21, -9); c.quadraticCurveTo(d * 22, -2, d * 15, 1); c.quadraticCurveTo(d * 13, 6, d * 7, 5); c.closePath(); fill(c, '#fff', 3); }, d * flap); // små vinger
      drawChar(ctx, g.char, x - w / 2, y - h, w, h, { t, face: 0, air: g.i % 3 > 0, dead: g.i % 3 === 0, halo: true });
      if (g.me || !busy || g.i % 2) { const q = tag(g.text, false), m = Math.max(1, 1.12 / z) * (g.me ? 1.18 : 1), e = back(u / 0.12), b = q.w * m; ctx.drawImage(q.cv, x - b * e / 2, y - h * 1.62 - q.h * m * e, b * e, q.h * m * e); }
      ctx.globalAlpha = 1;
    }
    for (let i = says.length - 1; i >= 0; i--) { const s = says[i], u = t - s.t; if (u > s.max || u < 0) { says.splice(i, 1); continue; } bubble(s.x, s.y, s.text, still ? 1 : back(u / 0.15) * clamp((s.max - u) * 8, 0, 1)); }
  }
  function bubble(x, y, text, k) {
    const L = wrap(text), w = L.w + 22, h = L.length * 20 + 12, m = Math.max(1, 0.95 / z), vx = clamp(x, cam.x - W / 2 / z + w * m / 2 + 8, cam.x + W / 2 / z - w * m / 2 - 8);
    at(vx, y, () => put(pic('sagt' + text, w, h + 10, c => { c.beginPath(); c.roundRect(0, 0, w, h, 11); fill(c, '#fff', 4.5); c.beginPath(); c.moveTo(w / 2 - 7, h - 2); c.lineTo(w / 2, h + 10); c.lineTo(w / 2 + 8, h - 2); c.fillStyle = '#fff'; c.fill(); ink(c, 4); c.fillRect(w / 2 - 8, h - 5, 17, 4.6); c.fillStyle = IN; c.font = `900 17px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; L.forEach((l, i) => c.fillText(l, w / 2, 16.5 + i * 20)); }, 5), -w / 2, -h - 10), 0, k * m);
  }

  // ---------- spillerne ----------
  const ringPic = part => pic('bade' + part, 56, 32, c => { // badering med andehode. Ingen ser kul ut i den
    const y = 20, seg = () => { c.save(); c.beginPath(); c.ellipse(28, y, 26, 10.5, 0, 0, T); c.ellipse(28, y - 1.5, 14, 4, 0, 0, T); c.clip('evenodd'); c.fillStyle = '#FFD93F'; c.fillRect(0, 0, 56, 40); c.fillStyle = '#fff'; for (let i = 0; i < 5; i++) { const a = 0.25 + i * T / 5; c.beginPath(); c.moveTo(28, y); c.lineTo(28 + Math.cos(a) * 40, y + Math.sin(a) * 17); c.lineTo(28 + Math.cos(a + 0.42) * 40, y + Math.sin(a + 0.42) * 17); c.fill(); } c.restore(); c.beginPath(); c.ellipse(28, y, 26, 10.5, 0, 0, T); ink(c, 3.6); c.beginPath(); c.ellipse(28, y - 1.5, 14, 4, 0, 0, T); ink(c, 3); };
    c.save(); c.beginPath(); if (part === 'bak') c.rect(-6, -20, 70, y + 18.5); else if (part === 'foran') c.rect(-6, y - 1.5, 70, 40); else c.rect(-6, -20, 70, 70); c.clip(); seg(); c.restore();
    if (part !== 'bak') { c.beginPath(); c.arc(50, 9, 8.5, 0, T); fill(c, '#FFD93F', 3.6); c.beginPath(); c.moveTo(56, 7); c.quadraticCurveTo(66, 8, 65, 12); c.quadraticCurveTo(60, 14, 55, 12.5); c.closePath(); fill(c, '#FF8A2E', 3); c.fillStyle = IN; c.beginPath(); c.arc(51, 7, 1.9, 0, T); c.fill(); }
  }, 12);
  // Rundt drawChar i render.js: draw(ekstra) tegner figuren
  function player(p, x, y, w, h, sq, draw) {
    const a = after.get(p.id), u = a ? t - a.t : 99, face = p.face || 1, big = w / PW; let squash = sq;
    if (FLAT[a && a.cause] && u < 1.1 && !still) squash *= 1 - 0.62 * Math.exp(-u * 3.4) * Math.abs(Math.cos(u * 11)); // spretter seg tilbake i form
    if (p.safe) ctx.globalAlpha = still ? 0.6 : 0.62 + 0.38 * Math.sin(t * 30);
    const ring = f => at(x + w / 2, y + h * 0.62, () => put(ringPic(f), -28, -20), 0, face * big * 1.06, big * 1.06);
    if (p.ring) ring('bak'); draw({ horns: true, squash }); if (p.ring) ring('foran');
    ctx.globalAlpha = 1; if (!a || u > AFTER) return;
    if (a.cause === 'istapp') { for (const d of [-9, 0, 9]) { const l = 8 + (d ? 0 : 3); ctx.beginPath(); ctx.moveTo(x + w / 2 + d - 3, y + h * 0.72); ctx.lineTo(x + w / 2 + d + 3, y + h * 0.72); ctx.lineTo(x + w / 2 + d, y + h * 0.72 + l * Math.min(1, (AFTER - u) * 2)); ctx.closePath(); fill(ctx, '#C9F0FF', 2.4); } } else if (a.cause === 'ball') { for (let i = 0; i < 5; i++) at(x + w * (0.12 + 0.19 * i), y + h * (0.34 + 0.5 * hash(i + p.char)), c => { c.beginPath(); c.ellipse(0, 0, 4, 2.1, 0, 0, T); fill(c, '#fff', 1.8); }, i * 1.3); } else if (!WET[a.cause]) at(x + w / 2 + face * 9, y + h * 0.3, () => put(pic('plaster', 18, 18, c => { c.translate(9, 9); for (const r of [0.75, -0.75]) { c.save(); c.rotate(r); c.beginPath(); c.roundRect(-8.5, -3, 17, 6, 3); fill(c, '#F7C99B', 2.4); c.restore(); } }, 3), -9, -9));
  }

  // ---------- det render.js kaller ----------
  return {
    begin(view, time, step, id) { v = view; t = time; dt = step; meId = id; still = calmly.matches; const s = size(); W = s.W; H = s.H; dpr = s.dpr; readLevel(); },
    background(theme) { kitchen.draw(ctx, theme, cam, W, H, dpr); },
    events,
    wet: id => { const a = after.get(id); return a && WET[a.cause] ? a.t : 0; }, // når ble den sist dyppet i sjokolade?
    lag: () => (t - lost < 0.3 && t >= lost ? 0.3 : 1), // kameraet blir igjen et lite blunk, så man rekker å se hva som skjedde
    shake() { const u = t - shakeAt, k = still || u > 0.24 || u < 0 ? 0 : shake * (1 - u / 0.24); return k ? [Math.sin(t * 91) * k, Math.cos(t * 77) * k * 0.8] : [0, 0]; },
    back(x0, x1) { rezoom(); alarms.length = 0; drawLamps(x0, x1); drawSigns(x0, x1); const on = o => o.x < x1 + 160 && o.x + o.w > x0 - 160; for (const o of v.objects) if (on(o)) { if (o.type === 'spike') drawSpike(o); else if (o.type === 'crusher') drawCrusher(o); else if (o.type === 'pad') drawPad(o); else if (o.type === 'chaser' && o.skin !== 'tide') drawBall(o); } },
    door,
    things(x0, x1, k) { const on = o => o.x < x1 + 90 && o.x + o.w > x0 - 90; for (const o of v.objects) if (on(o)) { if (o.type === 'crusher') zone(o); else if (o.type === 'belt') drawBelt(o, x0, x1); else if (o.type === 'crumble') drawCracker(o); else if (o.type === 'shot') drawShot(o); else if (o.type === 'mimic') drawMimic(o, k); else if (o.type === 'rest') drawRest(o); } },
    front(x0, x1) { for (const o of v.objects) if (o.x < x1 + 90 && o.x + o.w > x0 - 90) { if (o.type === 'pea') drawPea(o); else if (o.type === 'spike') warnSpike(o); else if (o.type === 'crusher') zone(o, true); else if (o.type === 'crumble' && o.skin === 'falsk') drawFake(o, true); else if (o.type === 'chaser' && o.skin === 'tide') drawTide(o, x0, x1); } drawActs(); },
    ghosts: drawGhosts, player,
    over() { if (!alarms.length) return; ctx.setTransform(sc, 0, 0, sc, (W / 2 - cam.x * z) * dpr, (H / 2 - cam.y * z) * dpr); for (const [x, y, u] of alarms) drawBang(x, Math.max(y, cam.y - H / 2 / z + 92), u); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); },
    air() { // glør fra komfyren i stedet for snø
      ctx.fillStyle = ROOMS[(((v.level | 0) % 5) + 5) % 5].air; ctx.globalAlpha = 0.6; ctx.beginPath(); for (let i = 0; i < 16; i++) { const w = W + 40, h = H + 30, x = ((hash(i) * w + (still ? 0 : Math.sin(t * 0.9 + i) * 26) - cam.x * z * 0.6) % w + w) % w - 20, y = h - ((hash(i + 9) * h + (still ? 0 : t * (24 + hash(i + 4) * 30))) % h) - 15, r = 1 + hash(i + 3) * 1.7; ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, T); } ctx.fill(); ctx.globalAlpha = 1;
    },
  };
}
