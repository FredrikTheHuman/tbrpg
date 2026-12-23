// Tegner et øyeblikksbilde (snapshot) av spillet på et lerret.
//
//   const r = createRenderer(canvas);
//   r.resize();                      // etter at størrelsen er endret (skjer også av seg selv)
//   r.draw(view, { t, meId });       // hver bilderute. t = sekunder, jevnt økende
//
// Hendelser i view.events tegnes én gang per view.tick, så det gjør ingenting om
// det samme bildet tegnes flere ganger. Slår du sammen flere tick til ett bilde,
// må hendelsene fra alle tick ligge i det siste.
// Når players[].deaths øker, stiger en liten engel opp der figuren falt, og figuren er
// sjokoladedyppet noen sekunder etter at den er tilbake. Det trengs ingen egen hendelse for det.
// Valgfritt i draw: top = underkanten av et tips som står øverst (verden 3). bottomInset = piksler nederst som er dekket av knapper. Uten den ser tegneren
// selv etter om berøringsknappene er framme (.has-touch / .has-keys på <body>, ellers om det er mus).

import { createFlair } from './flair.js';
import { paintButton, paintCheck } from './knapper.js';
import { createEvil, BURNT } from './render2.js';
import { createMarket, NIGHT } from './market-art.js';
import { createHotel } from './hotel-art.js';
import { createSky } from './sky-art.js';

const CR = '#FFF1D6', RD = '#E5322D', IN = '#1D1A2B', TE = '#1F9E9A', YE = '#FFC531', PK = '#FF8FA3';
const T = Math.PI * 2;
const FONT = 'ui-rounded,"SF Pro Rounded","Hiragino Maru Gothic ProN",Nunito,"Arial Rounded MT Bold",Inter,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif';
const PW = 36, PH = 40;
const MIN_ZOOM = 0.62; // da er en figur 25 px høy, omtrent det minste som er til å kjenne igjen
const CROWD = 6;       // flere enn dette: korte navn, og bare så mange lapper som får plass

// Plasser en navnelapp kan få, i prioritert rekkefølge: over hodet (rad 0, 1 …), under føttene, til siden
const SLOTS = ['up0', 'up1', 'down', 'up2'], SLOTS_CROWD = ['up0', 'down', 'up1'], SLOTS_LOADED = ['right', 'left', 'down'];

const PALETTE = ['#E5322D', '#2F7FE0', '#FFC531', '#9B5FE0', '#27A35A', '#F5822C', '#1F9E9A', '#FF8FA3'];
const NAMED = {
  red: '#E5322D', rod: '#E5322D', 'rød': '#E5322D', blue: '#2F7FE0', 'blå': '#2F7FE0', yellow: '#FFC531', gul: '#FFC531',
  purple: '#9B5FE0', lilla: '#9B5FE0', green: '#27A35A', 'grønn': '#27A35A', orange: '#F5822C', oransje: '#F5822C',
  teal: '#1F9E9A', turkis: '#1F9E9A', pink: '#FF8FA3', rosa: '#FF8FA3',
};
const cssColor = c => typeof c === 'number' ? PALETTE[c % PALETTE.length] : NAMED[c] || c || TE;

const THEMES = [
  { sky: ['#6FC6C6', '#C9E8DC', '#FFEBCB'], far: '#A9D8D3', cap: '#F6FBF4', mid: '#7DBDB9', near: '#4F9F9D', snow: '#EAF5EC', sun: '#FFF6DF', night: 0 },
  { sky: ['#F5B04E', '#FCD58F', '#FFF0D2'], far: '#F0C27F', cap: '#FFF8E6', mid: '#D99E5B', near: '#B87944', snow: '#FFF3DC', sun: '#FFFBEA', night: 0 },
  { sky: ['#7FB2E3', '#BFD9EE', '#F8EADB'], far: '#AFCBE4', cap: '#F8FBFD', mid: '#86ABCF', near: '#5D87B3', snow: '#EDF4F8', sun: '#FFF9E8', night: 0 },
  { sky: ['#F08FA0', '#FBC2B8', '#FFE9CD'], far: '#F2AFB0', cap: '#FFF4EA', mid: '#DB8D99', near: '#B9687F', snow: '#FFEFE6', sun: '#FFF1D6', night: 0 },
  { sky: ['#37386F', '#6F5E9C', '#D99AAE'], far: '#7F70A8', cap: '#D8CDE9', mid: '#5D5590', near: '#433F75', snow: '#CFC6E4', sun: '#FFF1D6', night: 1 },
];

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const hash = i => { const s = Math.sin(i * 127.1 + 3) * 43758.5; return s - Math.floor(s); };
const ease = (dt, speed) => 1 - Math.exp(-dt * speed);

function rr(c, x, y, w, h, r, fill, lw, stroke = IN) {
  c.beginPath(); c.roundRect(x, y, w, h, r);
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (lw) { c.lineWidth = lw; c.strokeStyle = stroke; c.lineJoin = 'round'; c.stroke(); }
}
function newCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h));
  return c;
}

// Åtte former som hører sammen med hver sin farge, så knapp og port kan kobles
// også av dem som ikke ser forskjell på fargene.
function symbolPath(c, k, x, y, r) {
  c.beginPath();
  const poly = (n, r1, r2, a0) => {
    for (let i = 0; i < n; i++) { const a = a0 + i / n * T, q = i % 2 ? r2 : r1; c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y + Math.sin(a) * q); }
    c.closePath();
  };
  switch (k % 8) {
    case 0: poly(10, r * 1.12, r * 0.5, -Math.PI / 2); break;                 // stjerne
    case 1: c.arc(x, y, r * 0.86, 0, T); break;                               // sirkel
    case 2: y += r * 0.18; poly(3, r * 1.12, r * 1.12, -Math.PI / 2); break;  // trekant
    case 3: c.moveTo(x, y + r * 0.95); c.bezierCurveTo(x - r * 1.9, y - r * 0.4, x - r * 0.7, y - r * 1.4, x, y - r * 0.4); // hjerte
      c.bezierCurveTo(x + r * 0.7, y - r * 1.4, x + r * 1.9, y - r * 0.4, x, y + r * 0.95); break;
    case 4: c.rect(x - r * 0.78, y - r * 0.78, r * 1.56, r * 1.56); break;    // firkant
    case 5: poly(4, r * 1.1, r * 1.1, -Math.PI / 2); break;                   // rute
    case 6: { const a = r * 0.36, b = r; c.moveTo(x - a, y - b); c.lineTo(x + a, y - b); c.lineTo(x + a, y - a); c.lineTo(x + b, y - a);
      c.lineTo(x + b, y + a); c.lineTo(x + a, y + a); c.lineTo(x + a, y + b); c.lineTo(x - a, y + b); c.lineTo(x - a, y + a);
      c.lineTo(x - b, y + a); c.lineTo(x - b, y - a); c.lineTo(x - a, y - a); c.closePath(); break; } // kryss
    default: for (let i = 0; i < 5; i++) { const a = i / 5 * T - Math.PI / 2, px = x + Math.cos(a) * r * 0.62, py = y + Math.sin(a) * r * 0.62; c.moveTo(px + r * 0.44, py); c.arc(px, py, r * 0.44, 0, T); } // blomst
      c.moveTo(x + r * 0.5, y); c.arc(x, y, r * 0.5, 0, T);
  }
}
function crescent(c, x, y, r) { // månen på nattehimmelen
  c.moveTo(x + Math.cos(0.95) * r, y + Math.sin(0.95) * r); c.arc(x, y, r, 0.95, T - 0.95);
  c.bezierCurveTo(x - r * 0.42, y - r * 0.55, x - r * 0.42, y + r * 0.55, x + Math.cos(0.95) * r, y + Math.sin(0.95) * r); c.closePath();
}
function symbol(c, k, x, y, r, fill = '#fff', lw = 2.6) {
  symbolPath(c, k, x, y, r); c.lineJoin = 'round';
  c.lineWidth = lw * 2; c.strokeStyle = IN; c.stroke(); c.fillStyle = fill; c.fill();
}
function person(c, x, y, s, fill) { // liten figur: "så mange trengs"
  c.fillStyle = fill; c.beginPath(); c.arc(x, y - s * 0.42, s * 0.3, 0, T); c.fill();
  c.beginPath(); c.roundRect(x - s * 0.42, y - s * 0.04, s * 0.84, s * 0.58, [s * 0.36, s * 0.36, s * 0.1, s * 0.1]); c.fill();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d', { alpha: false });
  let W = 1, H = 1, dpr = 1;
  let sized = false, safeL = 0, safeR = 0, safeB = 0;
  const cam = { x: 0, y: 0, z: 1, up: 0, key: '', out: new Set() };
  const flair = createFlair({ ctx, cam, size: () => ({ W, H, dpr }), emit: (n, f) => emit(n, f) }), drawChar = flair.draw; // ansikter og liv
  // Henger maskinen ikke med, prøves lavere oppløsning en stund. Den beholdes bare hvis det faktisk går fortere:
  // en telefon i strømsparing viser 30 bilder i sekundet uansett, og skal ikke få et uskarpt bilde for ingenting.
  let quality = 1, slow = 0, pace = 1 / 60, probe = null, useless = 0;
  function watchPace(gap) {
    if (!(gap > 0 && gap < 0.2)) return;
    pace += (gap - pace) * 0.05;
    if (probe) {
      if (++probe.frames < 90) return;
      if (pace > probe.pace * 0.85) { quality = probe.quality; useless = probe.pace * 1.3; sized = false; }
      probe = null; slow = 0;
      return;
    }
    slow = gap > 0.026 ? slow + 1 : Math.max(0, slow - 2);
    if (slow > 90 && quality > 0.6 && pace > useless) { probe = { quality, pace, frames: 0 }; quality *= quality === 1 ? 0.66 : 0.8; sized = false; }
  }

  // ---------- lagrede småbilder ----------
  const sprites = new Map();
  function sprite(key, w, h, scale, paint) {
    const k = Math.pow(1.3, Math.ceil(Math.log(scale) / Math.log(1.3)));
    const id = key + '@' + k.toFixed(3);
    let s = sprites.get(id);
    if (!s) {
      if (sprites.size > 160) sprites.delete(sprites.keys().next().value);
      const cv = newCanvas(w * k, h * k), c = cv.getContext('2d');
      c.scale(k, k); paint(c);
      s = { cv, w, h }; sprites.set(id, s);
    }
    return s;
  }
  const blit = (s, x, y) => ctx.drawImage(s.cv, x, y, s.w, s.h);

  const meter = newCanvas(4, 4).getContext('2d');
  // Navnelapp i skjermpiksler. Returnerer bilde med bredde/høyde.
  function tag(text, me, fill) {
    meter.font = `800 12px ${FONT}`;
    const tw = Math.ceil(meter.measureText(text).width), w = tw + (me || fill ? 18 : 10), h = 22;
    const big = clamp(Math.min(H / 480, W / 850), 1, 1.6); // større lapper på nettbrett og PC
    const s = sprite('tag' + (me ? 1 : 0) + (fill || '') + text, w, h, dpr * big, c => {
      c.font = `800 12px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      if (me || fill) { rr(c, 1.5, 1.5, w - 3, h - 3, 9, fill || YE, 2.5); c.fillStyle = fill ? '#fff' : IN; c.fillText(text, w / 2, h / 2 + 0.7); return; }
      c.lineJoin = 'round'; c.lineWidth = 4.5; c.strokeStyle = IN; c.strokeText(text, w / 2, h / 2 + 0.7);
      c.fillStyle = '#fff'; c.fillText(text, w / 2, h / 2 + 0.7);
    });
    return { cv: s.cv, w: w * big, h: h * big };
  }
  // Teller "1/3" med personer, i verdensmål
  function counter(have, need, scale, ok = have >= need) {
    const text = have + '/' + need;
    const wide = text.length > 3 ? (text.length - 3) * 10 : 0, w = 66 + wide;
    return sprite((ok ? 'n' : 'x') + text, w, 32, scale, c => {
      rr(c, 2, 2, w - 4, 28, 14, ok ? '#27A35A' : '#fff', 3.5);
      person(c, 17, 16.5, 15, ok ? '#fff' : IN);
      c.font = `900 18px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillStyle = ok ? '#fff' : IN; c.fillText(text, 42 + wide / 2, 17);
    });
  }
  const marks = []; // tellere i dette bildet, i verdensmål: navnelapper skal ikke dekke dem
  const badge = (have, need, scale, cx, y, ok) => { const b = counter(have, need, scale, ok); blit(b, cx - b.w / 2, y); marks.push([cx - b.w / 2, y, b.w, b.h]); };

  // ---------- bakgrunn ----------
  let bg = null;
  const TILE = 1200;
  function buildBackground(theme) {
    const th = THEMES[theme], S = Math.max(0.9, H / 400), LH = 330;
    const k = dpr * S;
    const sky = newCanvas(W * Math.min(dpr, 1.5), H * Math.min(dpr, 1.5)), s = sky.getContext('2d');
    s.scale(sky.width / W, sky.height / H);
    const g = s.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, th.sky[0]); g.addColorStop(0.55, th.sky[1]); g.addColorStop(0.95, th.sky[2]);
    s.fillStyle = g; s.fillRect(0, 0, W, H);
    const mx = W * 0.78, my = H * 0.24, mr = 25 * S;
    if (th.night) {
      s.fillStyle = 'rgba(255,241,214,.85)';
      for (let i = 0; i < 60; i++) { s.beginPath(); s.arc(hash(i) * W, hash(i + 90) * H * 0.6, 0.6 + hash(i + 40) * 1.3, 0, T); s.fill(); }
      s.fillStyle = 'rgba(255,241,214,.10)'; s.beginPath(); s.arc(mx, my, mr * 1.7, 0, T); s.fill();
      s.fillStyle = th.sun; s.beginPath(); crescent(s, mx, my, mr); s.fill();
    } else {
      s.fillStyle = th.sun;
      [[1.9, 0.18], [1.4, 0.3], [1, 1]].forEach(([q, a]) => { s.globalAlpha = a; s.beginPath(); s.arc(mx, my, mr * q, 0, T); s.fill(); });
      s.globalAlpha = 1;
    }
    const layer = paint => {
      const cv = newCanvas(TILE * k, LH * k), c = cv.getContext('2d'); c.scale(cv.width / TILE, cv.height / LH);
      const wrap = (x, f) => [-TILE, 0, TILE].forEach(o => { c.save(); c.translate(x + o, 0); f(c); c.restore(); });
      paint(c, wrap); return cv;
    };
    const hills = (c, base, amp, a, b, fill) => {
      c.beginPath(); c.moveTo(-5, LH);
      for (let x = -5; x <= TILE + 5; x += 8) c.lineTo(x, base - Math.sin(x / TILE * T * a + 1) * amp - Math.sin(x / TILE * T * b) * amp * 0.45);
      c.lineTo(TILE + 5, LH); c.fillStyle = fill; c.fill();
    };
    const hillY = (x, base, amp, a, b) => base - Math.sin(x / TILE * T * a + 1) * amp - Math.sin(x / TILE * T * b) * amp * 0.45;
    const far = layer((c, wrap) => {
      // et fjell alle kjenner igjen
      wrap(430, c => {
        c.fillStyle = th.far; c.beginPath(); c.moveTo(-330, LH); c.quadraticCurveTo(-90, 190, -42, 62); c.lineTo(42, 62); c.quadraticCurveTo(90, 190, 330, LH); c.fill();
        c.fillStyle = th.cap; c.beginPath(); c.moveTo(-42, 62); c.lineTo(42, 62); c.quadraticCurveTo(56, 106, 76, 142);
        c.lineTo(50, 126); c.lineTo(30, 150); c.lineTo(6, 128); c.lineTo(-20, 154); c.lineTo(-44, 128); c.lineTo(-76, 142); c.quadraticCurveTo(-56, 106, -42, 62); c.fill();
      });
      hills(c, 245, 16, 2, 5, th.far);
    });
    const mid = layer((c, wrap) => {
      const y = x => hillY(x, 235, 18, 2, 3);
      const tree = (x, z) => wrap(x, c => { c.translate(0, y(x) + 6); c.scale(z, z); c.fillStyle = th.near; [0, 1, 2].forEach(i => { c.beginPath(); c.moveTo(0, -74 + i * 18); c.lineTo(15 + i * 6, -40 + i * 20); c.lineTo(-15 - i * 6, -40 + i * 20); c.fill(); }); });
      [40, 75, 330, 560, 600, 905, 1130].forEach((x, i) => tree(x, 0.6 + hash(i) * 0.45));
      const house = (x, w) => wrap(x, c => {
        c.translate(0, y(x)); c.fillStyle = th.near; c.fillRect(-w / 2, -28, w, 44);
        c.fillStyle = th.snow; c.beginPath(); c.moveTo(-w / 2 - 8, -26); c.lineTo(0, -56); c.lineTo(w / 2 + 8, -26); c.fill();
        c.fillStyle = YE; c.globalAlpha = 0.9; c.fillRect(-w / 4 - 5, -18, 10, 12); c.fillRect(w / 4 - 5, -18, 10, 12);
      });
      house(190, 50); house(250, 40); house(1030, 52);
      wrap(760, c => { // pagode
        c.translate(0, y(760) + 8);
        [[34, 0], [28, -30], [22, -58]].forEach(([w, b]) => {
          c.fillStyle = th.near; c.fillRect(-w / 2, b - 24, w, 26);
          c.fillStyle = YE; c.globalAlpha = 0.85; c.fillRect(-4, b - 15, 8, 10); c.globalAlpha = 1;
          c.fillStyle = th.snow; c.beginPath(); c.moveTo(-w / 2 - 16, b - 20); c.quadraticCurveTo(-w / 2, b - 26, -w / 2 + 3, b - 35); c.lineTo(w / 2 - 3, b - 35); c.quadraticCurveTo(w / 2, b - 26, w / 2 + 16, b - 20); c.fill();
        });
        c.fillStyle = th.near; c.fillRect(-1.5, -112, 3, 20);
      });
      hills(c, 235, 18, 2, 3, th.mid);
    });
    const near = layer((c, wrap) => {
      const y = x => hillY(x, 268, 14, 1, 4);
      const tree = (x, z) => wrap(x, c => {
        c.translate(0, y(x) + 8); c.scale(z, z);
        [0, 1, 2].forEach(i => {
          c.fillStyle = th.near; c.beginPath(); c.moveTo(0, -120 + i * 28); c.lineTo(24 + i * 9, -66 + i * 32); c.lineTo(-24 - i * 9, -66 + i * 32); c.fill();
          c.fillStyle = th.snow; c.beginPath(); c.moveTo(0, -121 + i * 28); c.lineTo(11 + i * 4, -97 + i * 29); c.lineTo(3, -102 + i * 29); c.lineTo(-4, -94 + i * 29); c.lineTo(-11 - i * 4, -97 + i * 29); c.fill();
        });
      });
      [70, 140, 420, 700, 745, 1090].forEach((x, i) => tree(x, 0.62 + hash(i + 7) * 0.4));
      wrap(900, c => { // torii
        c.translate(0, y(900) + 6); c.fillStyle = th.night ? '#8E3558' : '#D9544D';
        c.fillRect(-30, -70, 8, 76); c.fillRect(22, -70, 8, 76); c.fillRect(-36, -58, 72, 6);
        c.beginPath(); c.moveTo(-50, -84); c.quadraticCurveTo(0, -74, 50, -84); c.lineTo(46, -72); c.quadraticCurveTo(0, -65, -46, -72); c.fill();
        c.fillStyle = th.snow; c.beginPath(); c.moveTo(-50, -85); c.quadraticCurveTo(0, -75, 50, -85); c.lineTo(48, -90); c.quadraticCurveTo(0, -80, -48, -90); c.fill();
      });
      hills(c, 268, 14, 1, 4, th.snow);
    });
    bg = { theme, W, H, dpr, S, LH, sky, layers: [[far, 0.1, 0], [mid, 0.22, 10], [near, 0.4, 26]] };
  }
  function drawBackground(theme, cam) {
    if (!bg || bg.theme !== theme || bg.W !== W || bg.H !== H || bg.dpr !== dpr) buildBackground(theme);
    ctx.drawImage(bg.sky, 0, 0, W, H);
    const w = TILE * bg.S, h = bg.LH * bg.S;
    for (const [cv, f, dy] of bg.layers) {
      let x = -((cam.x * cam.z * f) % w); if (x > 0) x -= w;
      const y = H - h + dy + clamp(-cam.up * f * 0.5, -10, 80);
      for (; x < W; x += w) if (x + w > 0) ctx.drawImage(cv, x, y, w, h);
      if (y + h < H) { ctx.fillStyle = THEMES[theme].snow; ctx.fillRect(0, y + h - 1, W, H - y - h + 1); }
    }
  }

  // ---------- terreng ----------
  let terrain = null, terrainKey = '';
  const isLake = k => /lake|choc|sjok|water|vann|lava|hazard/i.test(k || '');
  function prepTerrain(v) {
    let sum = 0; for (const s of v.solids) sum += s.x * 3 + s.y * 5 + s.w * 7 + s.h * 11;
    const look = v.cp !== undefined ? BURNT : fest ? NIGHT : null, key = [v.level, v.solids.length, v.width, v.height, sum].join('|');
    if (key === terrainKey) return;
    terrainKey = key;
    const all = v.solids.filter(s => !isLake(s.kind));
    const ext = all.map(s => {
      const l = s.x <= 0 ? 1500 : 0, r = s.x + s.w >= v.width ? 1500 : 0, b = s.y + s.h >= v.height - 1 ? 700 : 0, t = s.y <= 0 ? 700 : 0;
      return { x: s.x - l, y: s.y - t, w: s.w + l + r, h: s.h + b + t, src: s };
    });
    const touches = (px, py, me) => ext.some(o => o !== me && px >= o.x && px <= o.x + o.w && py >= o.y && py <= o.y + o.h);
    const t = { outline: new Path2D(), earth: new Path2D(), brick: new Path2D(), mortar: new Path2D(), wafer: new Path2D(), dots: new Map(), lines: new Path2D(), snow: new Path2D(), lakes: [], fill: ctx.createLinearGradient(0, v.height - 220, 0, v.height + 60) };
    t.look = look; t.fill.addColorStop(0, look ? look.earth[0] : '#CE8850'); t.fill.addColorStop(1, look ? look.earth[1] : '#A9642F');
    ext.forEach((e, n) => {
      const R = Math.min(9, e.w / 2, e.h / 2), q = 2;
      const rad = [touches(e.x - q, e.y + q, e) || touches(e.x + q, e.y - q, e), touches(e.x + e.w + q, e.y + q, e) || touches(e.x + e.w - q, e.y - q, e),
        touches(e.x + e.w + q, e.y + e.h - q, e) || touches(e.x + e.w - q, e.y + e.h + q, e), touches(e.x - q, e.y + e.h - q, e) || touches(e.x + q, e.y + e.h + q, e)].map(b => b ? 0 : R);
      const brick = /brick|wall|vegg/i.test(e.src.kind || ''), thin = /thin|plat|wafer|kjeks|shelf|plank/i.test(e.src.kind || '') || (!brick && e.src.h <= 30 && e.src.w > e.src.h && e.h < 60);
      t.outline.roundRect(e.x, e.y, e.w, e.h, rad);
      (thin ? t.wafer : brick ? t.brick : t.earth).roundRect(e.x, e.y, e.w, e.h, rad);
      const x0 = Math.max(e.x, -500), x1 = Math.min(e.x + e.w, v.width + 500), y1 = Math.min(e.y + e.h, v.height + 160);
      if (thin) for (let x = x0 + 14; x < x1 - 8; x += 16) { t.lines.moveTo(x, e.y + 9); t.lines.lineTo(x, y1 - 3); }
      else if (brick) {
        const yt = Math.max(e.y, -700); // murmønster som følger rutenettet
        for (let y = Math.ceil((yt + 6) / 20) * 20; y < y1 - 4; y += 20) { t.mortar.moveTo(x0, y); t.mortar.lineTo(x1, y); }
        for (let y = Math.floor(yt / 20) * 20; y < y1; y += 20) for (let x = Math.ceil((x0 + 5) / 40) * 40 + (y / 20 % 2 ? 20 : 0) - 40; x < x1 - 4; x += 40) if (x > x0 + 4) { t.mortar.moveTo(x, Math.max(y, yt)); t.mortar.lineTo(x, Math.min(y + 20, y1)); }
      } else for (let y = Math.max(e.y, -200) + 34, j = 0; y < y1 - 8; y += 30, j++) for (let x = x0 + 14 + (j % 2) * 24; x < x1 - 10; x += 48) {
        const i = x * 0.37 + y * 1.7 + n; if (hash(i) < 0.35) continue;
        const px = x + hash(i + 1) * 12 - 6, py = y + hash(i + 2) * 10 - 5, r = 2.2 + hash(i + 3) * 2.8;
        const c = Math.floor(px / 400); let d = t.dots.get(c); if (!d) t.dots.set(c, d = new Path2D()); // delt opp, så bare det synlige tegnes
        d.moveTo(px + r, py); d.ellipse(px, py, r, r * 0.8, 0, 0, T);
        if (fest && hash(i + 4) > 0.93) market.treat(d, px, py + 14, hash(i + 5)); // nedgravd godteri
      }
      // snø på alle flater det går an å stå på
      let open = [[e.x, e.x + e.w]];
      for (const o of ext) if (o !== e && o.y < e.y && o.y + o.h >= e.y - 1) open = open.flatMap(([a, b]) => o.x >= b || o.x + o.w <= a ? [[a, b]] : [[a, o.x], [o.x + o.w, b]].filter(z => z[1] - z[0] > 3));
      if (e.src.y > 0) for (let [a, b] of open) {
        a = Math.max(a, -520); b = Math.min(b, v.width + 520);
        const y = e.y, deep = thin ? 2 : Math.min(e.src.h * 0.45, 13), steps = Math.max(1, Math.round((b - a) / 26)), sw = (b - a) / steps;
        const la = !touches(a - 3, y + 3, e), lb = !touches(b + 3, y + 3, e);
        t.snow.moveTo(a + (la ? 5 : 0), y - 2.5); t.snow.lineTo(b - (lb ? 5 : 0), y - 2.5);
        t.snow.quadraticCurveTo(b + (lb ? 3 : 0), y - 2, b + (lb ? 2 : 0), y + 6);
        for (let i = steps; i > 0; i--) {
          const xr = a + i * sw, xl = xr - sw, d = deep * (0.75 + hash(xl * 0.7 + y) * 0.6);
          t.snow.bezierCurveTo(xr - 1, y + 4 + d, xl + 1, y + 4 + d, xl - (i === 1 && la ? 2 : 0), y + (thin ? 4 : 6));
        }
        t.snow.quadraticCurveTo(a - (la ? 3 : 0), y - 2, a + (la ? 5 : 0), y - 2.5); t.snow.closePath();
      }
    });
    // Sjokolade i alle hull i bunnen, i tillegg til innsjøer som banen selv oppgir
    const given = v.solids.filter(s => isLake(s.kind)).concat(v.objects.filter(o => isLake(o.type)));
    for (const s of given) t.lakes.push({ x: s.x, y: s.y, w: s.w, h: Math.max(s.h, v.height + 700 - s.y) });
    let gaps = [[-600, v.width + 600]];
    for (const o of ext.filter(e => e.y + e.h > v.height).concat(given)) gaps = gaps.flatMap(([a, b]) => o.x >= b || o.x + o.w <= a ? [[a, b]] : [[a, o.x], [o.x + o.w, b]].filter(z => z[1] - z[0] > 6));
    for (const [a, b] of gaps) t.lakes.push({ x: a, y: v.height - 34, w: b - a, h: 720 });
    terrain = t;
  }
  function drawTerrain(x0, x1) {
    const t = terrain, B = t.look; // verden 2 er den samme pepperkaka, litt brent. Verden 3: i lykteskinn
    ctx.lineJoin = 'round'; ctx.strokeStyle = IN; ctx.lineWidth = 7; ctx.stroke(t.outline);
    ctx.fillStyle = t.fill; ctx.fill(t.earth);
    ctx.fillStyle = B ? B.dots : 'rgba(110,52,18,.45)'; for (let c = Math.floor(x0 / 400) - 1; c <= x1 / 400; c++) if (t.dots.has(c)) ctx.fill(t.dots.get(c));
    ctx.fillStyle = B ? B.brick : '#EDB877'; ctx.fill(t.brick); ctx.strokeStyle = B ? B.mortar : '#CB8D4F'; ctx.lineWidth = 2.5; ctx.stroke(t.mortar);
    ctx.fillStyle = B ? B.wafer : '#F6CD92'; ctx.fill(t.wafer);
    ctx.strokeStyle = B ? B.lines : '#D79A55'; ctx.lineWidth = 3; ctx.stroke(t.lines);
    ctx.strokeStyle = IN; ctx.lineWidth = 5; ctx.stroke(t.snow);
    ctx.fillStyle = B ? B.top : '#FFFEFA'; ctx.fill(t.snow);
  }
  function drawLakes(t, x0, x1) {
    for (const l of terrain.lakes) {
      const a = Math.max(l.x, x0 - 40), b = Math.min(l.x + l.w, x1 + 40); if (b <= a) continue;
      ctx.save(); ctx.beginPath(); ctx.rect(a, l.y - 40, b - a, l.h + 40); ctx.clip();
      const wave = (dy, amp, sp, ph) => {
        ctx.beginPath(); ctx.moveTo(a - 4, l.y + l.h);
        for (let x = Math.floor(a / 14) * 14; x <= b + 14; x += 14) ctx.lineTo(x, l.y + dy + Math.sin(x * 0.045 + t * sp + ph) * amp);
        ctx.lineTo(b + 18, l.y + l.h); ctx.closePath();
      };
      wave(-1, 3, 1.5, 2); ctx.fillStyle = '#8A4F2C'; ctx.fill(); ctx.lineWidth = 3.5; ctx.strokeStyle = IN; ctx.stroke();
      wave(9, 3, 1.1, 0); ctx.fillStyle = '#6E3B1F'; ctx.fill();
      ctx.fillStyle = 'rgba(255,226,190,.35)';
      for (let x = Math.ceil(a / 90) * 90; x < b; x += 90) { const q = hash(x); ctx.beginPath(); ctx.ellipse(x + q * 40 + Math.sin(t + q * 9) * 6, l.y + 22 + q * 26, 12 + q * 8, 2.4, 0, 0, T); ctx.fill(); }
      for (let x = Math.ceil(a / 170) * 170; x < b - 30; x += 170) { // marshmallows
        const q = hash(x + 5); if (x + q * 80 > l.x + l.w - 30 || x + q * 80 < l.x + 24) continue;
        ctx.save(); ctx.translate(x + q * 80, l.y + 1 + Math.sin(t * 1.5 + x) * 3); ctx.rotate(Math.sin(t * 1.1 + x) * 0.12);
        rr(ctx, -11, -11, 22, 17, 6, q > 0.5 ? '#fff' : '#FFC9D3', 3); ctx.restore();
      }
      ctx.restore();
    }
  }

  // ---------- ting ----------
  const anim = new Map(); // id -> verdi som glir mykt mot målet
  function glide(key, target, k) { const a = anim.get(key), n = a === undefined ? target : a + (target - a) * k; anim.set(key, n); return n; }
  let symbols = new Map(), symbolKey = '';
  function prepSymbols(v) {
    const key = v.level + ':' + v.objects.length; if (key === symbolKey) return;
    symbolKey = key; symbols = new Map();
    for (const o of v.objects) if ((o.type === 'button' || o.type === 'gate' || o.type === 'drum') && !symbols.has(o.color)) {
      let i = PALETTE.indexOf(cssColor(o.color)); const used = [...symbols.values()];
      if (i < 0 || used.includes(i)) i = [0, 1, 2, 3, 4, 5, 6, 7].find(q => !used.includes(q)) || 0;
      symbols.set(o.color, i);
    }
  }
  function drawBridge(o, k, sc, t) { // plank som bare finnes mens noen holder knappene (on = borte)
    const gone = glide('g' + o.id, o.on ? 1 : 0, k), col = cssColor(o.color), sy = symbols.get(o.color) || 0, cx = o.x + o.w / 2;
    if (gone > 0.02) {
      ctx.globalAlpha = 0.8 * gone; ctx.setLineDash([11, 10]); ctx.lineDashOffset = -t * 10; rr(ctx, o.x + 5, o.y + 3, o.w - 10, o.h - 6, 7, 'rgba(255,255,255,.28)', 3.5, col); ctx.setLineDash([]); ctx.globalAlpha = 1;
    }
    if (gone < 0.98) {
      const s = sprite(`bridge${col}${sy}${o.w}x${o.h}`, o.w + 8, o.h + 8, sc, c => {
        c.translate(4, 4); rr(c, 0, 0, o.w, o.h, 7, col); c.fillStyle = 'rgba(255,255,255,.4)'; c.beginPath(); c.roundRect(5, 3.5, o.w - 10, 4, 2); c.fill();
        c.strokeStyle = 'rgba(29,26,43,.55)'; c.lineWidth = 2.5; c.beginPath(); for (let x = 40; x < o.w - 8; x += 40) { c.moveTo(x, 3); c.lineTo(x, o.h - 3); } c.stroke();
        rr(c, 0, 0, o.w, o.h, 7, null, 4.5); for (let x = 20; x < o.w; x += 80) symbol(c, sy, x, o.h / 2 + 0.5, 6, '#fff', 1.6);
      });
      ctx.globalAlpha = 1 - gone; blit(s, o.x - 4, o.y - 4 + gone * 14); ctx.globalAlpha = 1;
    }
    if (gone > 0.3) { // hva som skal til for å få den fram
      symbol(ctx, sy, o.need > 1 ? cx - 44 : cx, o.y - 24, 11, col, 2.4); if (o.need > 1) badge(o.have || 0, o.need, sc, cx + 8, o.y - 40);
    }
  }
  function drawScale(pans) { // skålvekt: taljer og tau som viser at den ene går opp når den andre går ned
    if (pans.length !== 2) return; const [a, b] = pans[0].x < pans[1].x ? pans : [pans[1], pans[0]], top = (a.y + b.y) / 2 - 184;
    const line = () => {
      ctx.beginPath(); ctx.moveTo(a.x + a.w / 2, top); ctx.lineTo(b.x + b.w / 2, top);
      for (const p of [a, b]) { const c = p.x + p.w / 2, y = Math.min(p.y - 90, top + 84); ctx.moveTo(c, top); ctx.lineTo(c, y); ctx.moveTo(p.x + 5, p.y + 4); ctx.lineTo(c, y); ctx.lineTo(p.x + p.w - 5, p.y + 4); }
      ctx.stroke();
    };
    ctx.lineJoin = ctx.lineCap = 'round'; ctx.strokeStyle = IN; ctx.lineWidth = 7.5; line(); ctx.strokeStyle = '#EBC98F'; ctx.lineWidth = 3; line();
    for (const p of [a, b]) { ctx.beginPath(); ctx.arc(p.x + p.w / 2, top, 13, 0, T); ctx.fillStyle = YE; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = IN; ctx.stroke(); ctx.beginPath(); ctx.arc(p.x + p.w / 2, top, 3.5, 0, T); ctx.fillStyle = IN; ctx.fill(); }
  }
  function drawGate(o, k, sc) {
    const open = glide('g' + o.id, o.on ? 1 : 0, k), col = cssColor(o.color), sy = symbols.get(o.color) || 0;
    const vertical = o.h >= o.w, many = o.need > 1;
    if (open > 0.02) { // spor etter porten, så man ser hva som ble åpnet
      ctx.globalAlpha = 0.55 * open; ctx.setLineDash([7, 8]); rr(ctx, o.x + 4, o.y + 2, o.w - 8, o.h - 4, 7, null, 3, col); ctx.setLineDash([]); ctx.globalAlpha = 1;
      symbol(ctx, sy, o.x + o.w / 2, o.y + o.h / 2, 8, col, 0.01);
    }
    if (open > 0.97) return;
    const s = sprite(`gate${many}${col}${sy}${o.w}x${o.h}`, o.w + 8, o.h + 8, sc, c => {
      c.translate(4, 4); c.save(); c.beginPath(); c.roundRect(0, 0, o.w, o.h, 8); c.fillStyle = col; c.fill(); c.clip();
      c.fillStyle = 'rgba(255,255,255,.38)'; c.beginPath();
      for (let i = -o.w * 2; i < o.w + o.h + 40; i += 34) { c.moveTo(-4, i); c.lineTo(o.w + 4, i - o.w * 0.8 - 6); c.lineTo(o.w + 4, i + 11 - o.w * 0.8); c.lineTo(-4, i + 17); }
      c.fill(); c.restore(); rr(c, 0, 0, o.w, o.h, 8, null, 4.5);
      const n = many ? 0 : Math.max(1, Math.round(Math.max(o.w, o.h) / 95));
      if (many) symbol(c, sy, vertical ? o.w / 2 : o.w * 0.2, vertical ? o.h * 0.25 : o.h / 2, 13);
      for (let i = 0; i < n; i++) { const f = (i + 0.5) / n; symbol(c, sy, vertical ? o.w / 2 : o.w * f, vertical ? o.h * f : o.h / 2, Math.min(13, Math.min(o.w, o.h) * 0.42)); }
    });
    if (vertical) { // glir ned i bakken
      ctx.save(); ctx.beginPath(); ctx.rect(o.x - 6, o.y - 6, o.w + 12, o.h + 6); ctx.clip(); blit(s, o.x - 4, o.y - 4 + (o.h + 6) * open); ctx.restore();
    } else { ctx.globalAlpha = 1 - open; blit(s, o.x - 4, o.y - 4); ctx.globalAlpha = 1; }
    if (many && open < 0.3) badge(o.have || 0, o.need, sc, o.x + o.w / 2, o.y + o.h * (vertical ? 0.58 : 0.5) - 16);
  }
  function drawButton(o, k, t, sc) {
    const down = glide('b' + o.id, o.on || o.ferdig ? 1 : 0, k * 1.6 > 1 ? 1 : k * 1.6), col = cssColor(o.color), sy = symbols.get(o.color) || 0;
    const base = o.y + o.h, cx = o.x + o.w / 2;
    paintButton(ctx, rr, o, col, down, t, IN); // hver regel har sitt eget utseende, se knapper.js
    if (o.ferdig) { paintCheck(ctx, cx, base - 30, 11, IN); return; }
    // skilt som svever over knappen
    const y = base - 48 + Math.sin(t * 3 + o.x) * 2.5 * (1 - down);
    ctx.globalAlpha = 1 - down * 0.75;
    const s = sprite(`sign${col}${sy}`, 40, 48, sc, c => {
      c.beginPath(); c.arc(20, 19, 15.5, 0.8, Math.PI - 0.8, true); c.lineTo(20, 42); c.closePath();
      c.fillStyle = col; c.fill(); c.lineWidth = 3.5; c.lineJoin = 'round'; c.strokeStyle = IN; c.stroke(); symbol(c, sy, 20, 18.5, 8, '#fff', 1.6);
    });
    blit(s, cx - 20, y - 24); ctx.globalAlpha = 1;
    if (o.need > 1) badge(o.have || 0, o.need, sc, cx, y - 56);
  }
  function drawBlock(o, sc, t) { // tung japansk julekake med krem og jordbær
    const s = sprite(`block${o.w}x${o.h}`, o.w + 10, o.h + 26, sc, c => {
      c.translate(5, 21); const w = o.w, h = o.h, n = Math.max(1, Math.round(w / 28));
      const berry = (x, y, r) => {
        c.beginPath(); c.moveTo(x, y + r); c.bezierCurveTo(x - r * 1.7, y - r * 0.1, x - r * 0.9, y - r * 1.1, x, y - r * 0.7); c.bezierCurveTo(x + r * 0.9, y - r * 1.1, x + r * 1.7, y - r * 0.1, x, y + r);
        c.fillStyle = RD; c.fill(); c.lineWidth = 3; c.strokeStyle = IN; c.stroke();
        c.fillStyle = '#FFD9A0'; [[-0.35, -0.15], [0.35, -0.15], [0, 0.3]].forEach(([a, b]) => { c.beginPath(); c.arc(x + a * r, y + b * r, 1.1, 0, T); c.fill(); });
      };
      for (let i = 0; i < n; i++) berry(w * (i + 0.5) / n, -6, 9);
      c.save(); c.beginPath(); c.roundRect(0, 0, w, h, 9); c.fillStyle = '#F4BE68'; c.fill(); c.clip();
      c.fillStyle = '#E3A24C'; for (let i = 0; i < w * h / 260; i++) { c.beginPath(); c.arc(hash(i + 2) * w, hash(i + 70) * h, 1.6, 0, T); c.fill(); }
      const m = h * 0.62; c.fillStyle = '#FFFDF6'; c.fillRect(0, m - 8, w, 16); c.fillStyle = RD; // krem og jordbærskiver i midten
      for (let x = 10; x < w; x += 20) { c.beginPath(); c.ellipse(x, m, 6, 4.5, 0, 0, T); c.fill(); }
      c.strokeStyle = IN; c.lineWidth = 2.5; c.beginPath(); c.moveTo(0, m - 8); c.lineTo(w, m - 8); c.moveTo(0, m + 8); c.lineTo(w, m + 8); c.stroke();
      const k = Math.max(2, Math.round(w / 20)), q = w / k; // krem som renner
      c.beginPath(); c.moveTo(-4, -4); c.lineTo(w + 4, -4); c.lineTo(w + 4, 12);
      for (let i = k; i > 0; i--) { const d = 24 + hash(i * 3) * 12; c.bezierCurveTo(i * q - 1, d, (i - 1) * q + 1, d, (i - 1) * q, 12); }
      c.lineTo(-4, 12); c.closePath(); c.fillStyle = '#FFFDF6'; c.fill(); c.lineWidth = 3; c.stroke(); c.restore();
      rr(c, 0, 0, w, h, 9, null, 4.5);
    });
    const jam = jammed(o), x = o.x + (jam ? Math.sin(t * 38) * 1.6 : 0); // nok folk, men noen står i veien: kaka dirrer
    blit(s, x - 5, o.y - 21);
    if (o.need > 0) badge(o.have || 0, o.need, sc, x + o.w / 2, o.y + (o.h > 52 ? o.h * 0.62 - 16 : o.h / 2 - 16), jam ? false : undefined);
  }
  const jammed = o => !!o.stop && anim.get('stop' + o.id) > 0.5;
  function drawJam(v, o, t, k) { // «Flytt deg!» over den som sperrer
    glide('stop' + o.id, o.stop ? 1 : 0, k * 0.3);
    const p = jammed(o) && v.players.find(q => q.id === o.stop); if (!p) return;
    const s = tag('Flytt deg!', false, RD), z = 1.15 / cam.z, w = s.w * z, h = s.h * z, x = p.x + PW / 2 - w / 2, y = p.y - h - 14 * z - Math.abs(Math.sin(t * 6)) * 4;
    ctx.drawImage(s.cv, x, y, w, h); marks.push([x, y - 2, w, h + 6]);
  }
  const isScale = o => o.type === 'mover' && (o.mode === 'scale' || /^v\d$/.test(o.id));
  function drawPlatform(o, t, sc) {
    const lift = o.type === 'lift', held = !lift && o.need > 0 && symbols.has(o.color), pan = isScale(o), col = lift ? RD : held ? cssColor(o.color) : pan ? '#F0A93A' : TE;
    const s = sprite(`${o.type}${col}${o.w}x${o.h}`, o.w + 8, o.h + 8, sc, c => {
      c.translate(4, 4); const r = Math.min(9, o.h / 2);
      c.save(); c.beginPath(); c.roundRect(0, 0, o.w, o.h, r); c.fillStyle = '#fff'; c.fill(); c.clip(); c.fillStyle = col; c.beginPath();
      for (let x = -o.h; x < o.w + o.h; x += 26) { c.moveTo(x, o.h); c.lineTo(x + o.h * 0.7, 0); c.lineTo(x + o.h * 0.7 + 13, 0); c.lineTo(x + 13, o.h); }
      c.fill(); c.restore(); rr(c, 0, 0, o.w, o.h, r, null, 4.5);
    });
    blit(s, o.x - 4, o.y - 4);
    const y = o.y + o.h + 20, cx = besidePads(o, lift ? 124 : 100, y);
    if (lift) {
      const ok = o.have >= o.need; badge(o.have || 0, o.need || 1, sc, cx, y - 12);
      const dy = ok ? -((t * 26) % 8) : 0; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.strokeStyle = ok ? '#27A35A' : IN;
      [-52, 52].forEach(d => { if (o.w < 120) return; ctx.beginPath(); ctx.moveTo(cx + d - 6, y + 7 + dy); ctx.lineTo(cx + d, y + dy); ctx.lineTo(cx + d + 6, y + 7 + dy); ctx.stroke(); });
    } else if (held) { // flåte som går mens noen holder knappene med samme merke
      const many = o.need > 1; symbol(ctx, symbols.get(o.color), many ? cx - 44 : cx, y + 4, 11, col, 2.4); if (many) badge(o.have || 0, o.need, sc, cx + 8, y - 12);
    } else if (!pan) {
      ctx.fillStyle = YE; ctx.strokeStyle = IN; ctx.lineWidth = 3; // små bjeller under
      [0.2, 0.5, 0.8].forEach((f, i) => { const x = o.x + o.w * f; ctx.save(); ctx.translate(x, o.y + o.h + 1); ctx.rotate(Math.sin(t * 4 + i) * 0.3); ctx.beginPath(); ctx.arc(0, 6, 5.5, 0, T); ctx.fill(); ctx.stroke(); ctx.restore(); });
    }
  }
  function drawDoorGlow(v, t) { // lys ut av åpen dør, bak terrenget
    const d = v.door, a = d ? anim.get('door') || 0 : 0; if (a < 0.05) return;
    ctx.globalAlpha = 0.3 * a * (0.85 + 0.15 * Math.sin(t * 3)); ctx.fillStyle = '#FFF0A8';
    ctx.beginPath(); ctx.arc(d.x + d.w / 2, d.y + d.h / 2, d.h * 0.95, 0, T); ctx.fill(); ctx.globalAlpha = 1;
  }
  function drawDoor(v, t, k, sc) {
    const d = v.door; if (!d) return;
    const w = d.w, h = d.h, a = glide(d.mimic ? 'mimic' : 'door', d.open ? 1 : 0, k * 0.7), M = 26;
    const frame = open => sprite(`door${open}${w}x${h}`, w + M * 2, h + M + 6, sc, c => {
      c.translate(M, M + 2);
      rr(c, -7, -4, w + 14, h + 5, [w / 2, w / 2, 0, 0], '#8A4A20', 4.5);
      if (open) {
        rr(c, 1, 4, w - 2, h - 4, [w / 2, w / 2, 0, 0], '#FFDE7A', 3.5);
        c.save(); c.clip(); c.fillStyle = '#FFF3C4'; c.beginPath(); c.ellipse(w / 2, h, w * 0.42, h * 0.72, 0, 0, T); c.fill(); c.restore();
      } else {
        rr(c, 1, 4, w - 2, h - 4, [w / 2, w / 2, 0, 0], TE, 3.5);
        c.strokeStyle = 'rgba(29,26,43,.35)'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(w * 0.33, 10); c.lineTo(w * 0.33, h); c.moveTo(w * 0.67, 10); c.lineTo(w * 0.67, h); c.stroke();
        const y = h * 0.36, r = Math.min(w * 0.24, 13); c.lineWidth = r * 0.95; c.strokeStyle = IN; c.beginPath(); c.arc(w / 2, y, r, 0, T); c.stroke();
        c.lineWidth = r * 0.95 - 5; c.strokeStyle = '#3FB56B'; c.stroke();
        for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(w / 2 + Math.cos(i * T / 6) * r, y + Math.sin(i * T / 6) * r, 2, 0, T); c.fillStyle = RD; c.fill(); }
        rr(c, w / 2 - 8, h * 0.64 - 9, 16, 21, 4, YE, 3); c.fillStyle = IN; c.beginPath(); c.arc(w / 2, h * 0.64 - 1.5, 3, 0, T); c.fill(); c.fillRect(w / 2 - 1.5, h * 0.64, 3, 7);
      }
      c.beginPath(); c.moveTo(-13, h * 0.2); c.bezierCurveTo(-10, -30, w + 10, -30, w + 13, h * 0.2); c.quadraticCurveTo(w + 7, h * 0.3, w + 2, h * 0.17); c.quadraticCurveTo(w * 0.8, -2, w / 2, 1); c.quadraticCurveTo(w * 0.2, -2, -2, h * 0.17); c.quadraticCurveTo(-7, h * 0.3, -13, h * 0.2);
      c.closePath(); c.fillStyle = '#FFFEFA'; c.fill(); c.lineWidth = 3.5; c.strokeStyle = IN; c.lineJoin = 'round'; c.stroke();
    });
    blit(frame(1), d.x - M, d.y - M - 2);
    if (a < 0.98) { ctx.globalAlpha = 1 - a; blit(frame(0), d.x - M, d.y - M - 2); ctx.globalAlpha = 1; }
    if (d.open) {
      const total = v.players.length, done = v.players.filter(p => p.done).length, y = d.y - 62 + Math.sin(t * 5) * 4;
      badge(done, total, sc, d.x + w / 2, y - 8);
      ctx.beginPath(); ctx.moveTo(d.x + w / 2 - 9, y + 27); ctx.lineTo(d.x + w / 2 + 9, y + 27); ctx.lineTo(d.x + w / 2, y + 37); ctx.closePath();
      ctx.lineJoin = 'round'; ctx.lineWidth = 5; ctx.strokeStyle = IN; ctx.stroke(); ctx.fillStyle = YE; ctx.fill();
    }
  }
  const keyVis = { x: 0, y: 0, on: false };
  function drawKey(v, t, dt, sc) {
    const q = v.key; if (!q) { keyVis.on = false; return; }
    let tx = q.x + 14, ty = q.y + 14 + Math.sin(t * 3) * 3; const h = q.holder != null && v.players.find(p => p.id === q.holder);
    if (h) { tx = h.x + (h.w || PW) / 2 - (h.face || 1) * (h.w > 50 ? 46 : 32); ty = h.y + 12 + Math.sin(t * 5) * 3; }
    if (!keyVis.on || Math.hypot(tx - keyVis.x, ty - keyVis.y) > 400) { keyVis.x = tx; keyVis.y = ty; keyVis.on = true; }
    const e = ease(dt, 14); keyVis.x += (tx - keyVis.x) * e; keyVis.y += (ty - keyVis.y) * e;
    const s = sprite('key', 48, 48, sc, c => {
      c.translate(24, 24); c.rotate(-0.6); c.lineJoin = 'round';
      const p = () => { c.beginPath(); c.arc(-9, 0, 7.5, 0, T); c.moveTo(-1, 0); c.lineTo(17, 0); c.moveTo(9, 0); c.lineTo(9, 7); c.moveTo(16, 0); c.lineTo(16, 8); };
      c.lineCap = 'round'; p(); c.lineWidth = 11; c.strokeStyle = IN; c.stroke(); p(); c.lineWidth = 5; c.strokeStyle = YE; c.stroke();
      c.lineWidth = 1.6; c.strokeStyle = '#FFF3C4'; c.beginPath(); c.arc(-9, 0, 8, 3.4, 4.9); c.stroke();
    });
    if (!h) { // stråler, så den synes på avstand
      ctx.save(); ctx.translate(keyVis.x, keyVis.y); ctx.rotate(t * 0.6); ctx.strokeStyle = '#FFF6D0'; ctx.lineWidth = 3.5; ctx.lineCap = 'round'; ctx.beginPath();
      for (let i = 0; i < 8; i++) { const a = i / 8 * T, r = 25 + (i % 2) * 3; ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); ctx.lineTo(Math.cos(a) * (r + 6), Math.sin(a) * (r + 6)); }
      ctx.stroke(); ctx.restore();
    }
    blit(s, keyVis.x - 24, keyVis.y - 24);
  }

  // ---------- partikler ----------
  const parts = [];
  const emit = (n, f) => { for (let i = 0; i < n && parts.length < 160; i++) parts.push(Object.assign({ life: 0, max: 0.6, g: 0, vx: 0, vy: 0, r: 4, c: '#fff', o: 0, k: 0 }, f(i))); };
  const rnd = (a, b) => a + Math.random() * (b - a);
  let lastTick = -1;
  function takeEvents(v) {
    if (v.tick === lastTick) return; lastTick = v.tick;
    if (hard) evil.events(); if (fest) market.events(); if (extra) extra.events();
    for (const e of v.events || []) {
      const x = e.x, y = e.y;
      if (e.type === 'jump') emit(4, () => ({ x: x + rnd(-10, 10), y, vx: rnd(-50, 50), vy: rnd(-30, 0), r: rnd(3, 5), max: 0.35 }));
      if (e.type === 'land') emit(6, i => ({ x: x + (i % 2 ? 9 : -9), y, vx: (i % 2 ? 1 : -1) * rnd(30, 90), vy: rnd(-40, -5), r: rnd(3, 6), max: 0.4 }));
      if (e.type === 'button') emit(6, i => ({ x, y, vx: Math.cos(i / 6 * Math.PI) * 110, vy: -Math.sin(i / 6 * Math.PI) * 110 - 20, r: 3.5, c: YE, o: 1, max: 0.4 }));
      if (e.type === 'key') emit(14, i => ({ x, y, vx: Math.cos(i / 14 * T) * rnd(90, 170), vy: Math.sin(i / 14 * T) * rnd(90, 170), r: rnd(3, 5.5), c: i % 2 ? YE : '#fff', o: 1, max: 0.6, k: 1 }));
      if (e.type === 'door') emit(18, i => ({ x: x + rnd(-14, 14), y: y + rnd(-20, 20), vx: rnd(-150, 150), vy: rnd(-220, -40), g: 420, r: rnd(3, 6), c: [YE, '#fff', PK, TE][i % 4], o: 1, max: 0.9, k: 1 }));
      if (e.type === 'fall') emit(16, () => ({ x: x + rnd(-16, 16), y: Math.min(y, v.height - 14), vx: rnd(-110, 110), vy: rnd(-330, -120), g: 800, r: rnd(3.5, 7.5), c: '#8A4F2C', o: 1, max: 0.9 }));
    }
  }
  function drawParts(dt) {
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; p.life += dt; if (p.life >= p.max) { parts.splice(i, 1); continue; }
      p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; const f = 1 - p.life / p.max, r = p.r * (0.35 + 0.65 * f);
      if (p.k) symbolPath(ctx, 0, p.x, p.y, r * 1.3); else { ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, T); }
      if (p.o) { ctx.lineWidth = 3; ctx.strokeStyle = IN; ctx.stroke(); }
      ctx.globalAlpha = p.o ? 1 : f; ctx.fillStyle = p.c; ctx.fill(); ctx.globalAlpha = 1;
    }
  }
  function drawSnow(t, cam) {
    for (let l = 0; l < 2; l++) {
      ctx.beginPath(); const n = l ? 16 : 26, w = W + 40, h = H + 30;
      for (let i = 0; i < n; i++) {
        const j = i + l * 60, f = l ? 0.9 : 0.45;
        const x = ((hash(j) * w + Math.sin(t * 0.8 + j) * 22 - cam.x * cam.z * f) % w + w) % w - 20;
        const y = ((hash(j + 9) * h + t * (l ? 44 : 26) * (0.7 + hash(j + 4) * 0.6)) % h + h) % h - 15, r = (l ? 2.2 : 1.3) + hash(j + 3) * 1.6;
        ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, T);
      }
      ctx.fillStyle = l ? 'rgba(255,255,255,.9)' : 'rgba(255,255,255,.65)'; ctx.fill();
    }
  }
  let wonAt = -1;
  function drawConfetti(v, t) {
    if (v.status !== 'won') { wonAt = -1; return; }
    if (wonAt < 0) wonAt = t; const u = t - wonAt, C = [RD, TE, YE, PK, '#fff'];
    ctx.globalAlpha = clamp((6 - u) * 1.2, 0, 1);
    if (u < 6) for (let i = 0; i < 70; i++) {
      const y = -20 + (u * (110 + hash(i + 9) * 150) - hash(i + 5) * 260), x = hash(i) * W + Math.sin(u * 2 + i) * 20; if (y < -15 || y > H + 10) continue;
      ctx.save(); ctx.translate(x, y); ctx.rotate(u * (2 + hash(i) * 5) + i); ctx.scale(1, Math.cos(u * 6 + i)); ctx.fillStyle = C[i % 5]; ctx.fillRect(-5, -3.5, 10, 7); ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  // ---------- kamera ----------
  function moveCamera(v, meId, dt, inset) {
    const act = v.players.filter(p => !p.done), small = extra && inset >= 40 && H < 520, base = clamp(Math.min(H / ((small && extra.tall()) || 405), W / 660), 0.76, 2.4), minZ = Math.max(MIN_ZOOM, base * 0.52);
    const me = act.find(p => p.id === meId) || act.slice().sort((a, b) => a.x - b.x)[act.length >> 1];
    // luft rundt figurene, i skjermpiksler: plass til lue, navn og knapper
    const lift = hard && inset >= 40 && H < 520 ? 28 : 0; // verden 2 på liggende telefon: gulvet over knappene, så ingen felle gjemmer seg bak dem
    const thumbs = small ? 56 : 0; // hotellet: litt mer gulv nederst på telefonen, av samme grunn
    const padX = Math.max(Math.min(W * 0.13, 110), safeL + 26, safeR + 26), padT = 62, padB = 34 + inset + lift;
    let x0, x1, y0, y1, fx, fy, inn = act;
    const add = (x, y, w, h) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x + w); y0 = Math.min(y0, y); y1 = Math.max(y1, y + h); };
    const measure = () => {
      x0 = y0 = Infinity; x1 = y1 = -Infinity;
      for (const p of inn) { const [x, y, w, h] = boxOf(p); add(x, clamp(y, -200, v.height - PH), w, h); }
      if (fest) market.frame(add, me); if (extra) extra.frame(add, me);
      if (me) add(clamp(me.x - 130, 0, me.x), y0, 0, 0), add(clamp(me.x + PW + 130, me.x, Math.max(me.x, v.width)), y0, 0, 0); // se litt fram, også når du går først
      else if (v.door) add(v.door.x, v.door.y, v.door.w, v.door.h); else add(0, 0, v.width, v.height);
      fx = (W - padX * 2) / (x1 - x0); fy = (H - padT - padB) / (y1 - y0);
    };
    measure();
    if (me) { // får ikke alle plass, slippes de som er lengst unna deg, og de får piler i kanten
      const far = p => Math.hypot(p.x - me.x, (p.y - me.y) * 1.5) * (cam.out.has(p.id) ? 1.12 : 1);
      const near = act.slice().sort((a, b) => far(a) - far(b)); inn = near;
      const ok = () => { const q = inn.some(p => cam.out.has(p.id)) ? 1.05 : 1; return fx >= minZ * q && fy >= minZ * 0.84 * q; }; // litt treghet, så ingen blinker ut og inn
      while (inn.length > 1 && !ok()) { inn = inn.slice(0, -1); measure(); }
      cam.out = new Set(near.slice(inn.length).map(p => p.id));
    }
    let z = clamp(Math.min(fx, fy), fy < minZ ? minZ * 0.84 : minZ, base); // høye tårn får zoome litt lenger ut
    const hw = W / 2 / z, hh = H / 2 / z;
    // litt under midten når det er god plass, så man ser mer av det som er over
    let cx = (x0 + x1) / 2, cy = (y0 + y1) / 2 + (padB - padT) / 2 / z - Math.max(0, (H / z - (y1 - y0)) * 0.06);
    cx = v.width <= hw * 2 ? v.width / 2 : clamp(cx, hw, v.width - hw);
    cy = Math.min(Math.max(cy, hh - 260), v.height + (safeB * (inset > 40) + Math.max(0, inset - safeB - 60) + lift + thumbs) / z - hh);
    const lock = extra && extra.lock && extra.lock(W, H, inset); if (lock) { cx = lock.x; cy = lock.y; z = lock.z; cam.out.clear(); } // verden 5: rom der bildet står stille
    const key = v.level + '|' + v.width + '|' + W + 'x' + H;
    if (cam.key !== key) { cam.key = key; cam.x = cx; cam.y = cy; cam.z = z; }
    const lag = hard ? evil.lag() : 1;
    cam.x += (cx - cam.x) * ease(dt, 6 * lag); cam.y += (cy - cam.y) * ease(dt, 5 * lag); cam.z += (z - cam.z) * ease(dt, z < cam.z ? 4 : 1.6);
    cam.up = (cam.y + H / 2 / cam.z - v.height) * cam.z; // hvor langt opp fra bunnen vi ser
  }

  // ---------- spillere ----------
  const vis = new Map(), ghosts = [];
  const DIP = 3.2; // sekunder med sjokolade på seg etter et fall
  function visual(p, t, dt) {
    let q = vis.get(p.id);
    if (!q) vis.set(p.id, q = { y: p.y, vy: 0, ground: p.ground, landT: -9, out: p.done ? 1 : 0, airT: 0, jumpT: -9, deaths: p.deaths || 0, dip: -99, lx: p.x, ly: p.y });
    const deaths = p.deaths || 0;
    if (hard) { if (evil.wet(p.id) > (q.wet || 0)) q.dip = q.wet = evil.wet(p.id); } // verden 2: hendelsen sier hva som skjedde
    else if (extra) q.dip = -99; // verden 4: hotel-art.js viser hva som skjedde
    else if (deaths > q.deaths) { q.dip = t; ghosts.push({ char: p.char, x: q.lx, y: q.ly, t }); if (ghosts.length > 10) ghosts.shift(); }
    q.deaths = deaths; q.lx = p.x; q.ly = p.y;
    if (dt > 0) q.vy += ((p.y - q.y) / dt - q.vy) * 0.5; q.y = p.y;
    if (p.ground && !q.ground && q.airT > 0.08) q.landT = t; if (!p.ground && q.ground) q.jumpT = t;
    q.airT = p.ground ? 0 : q.airT + dt; q.ground = p.ground;
    q.out = clamp(q.out + (p.done ? dt * 3.5 : -dt * 6), 0, 1);
    const l = (t - q.landT) / 0.2, s = l >= 0 && l < 1 ? 1 - 0.2 * Math.sin((1 - l) * Math.PI * 0.8) : 1;
    q.sq = p.ground ? s : 1 + clamp(Math.abs(q.vy) / 4200, 0, 0.12);
    return q;
  }
  function drawPlayers(v, meId, t, dt) {
    const order = v.players.slice().sort((a, b) => b.y - a.y || (a.id === meId ? 1 : b.id === meId ? -1 : 0));
    for (const p of order) { flair.act(p);
      const q = visual(p, t, dt); if (q.out >= 1) continue;
      let { x, y } = p, w = p.w || PW, h = p.h || PH; const w0 = w, h0 = h;
      if (q.out > 0) { const f = 1 - q.out, d = v.door; const cx = d ? x + (d.x + d.w / 2 - w / 2 - x) * q.out : x; w *= f; h *= f; x = cx + (w0 - w) / 2; y = y + h0 - h; }
      const paint = (more, X = x, Y = y, W2 = w, H2 = h) => drawChar(ctx, p.char, X, Y, W2, H2, { face: p.face || 1, t: t + p.char * 0.37, moving: Math.abs(p.vx) > MOVE_EPS, air: q.airT > 0.06, squash: q.sq, ring: p.id === meId ? YE : '', choco: t - q.dip < DIP && t >= q.dip, ...more });
      if (hard) evil.player(p, x, y, w, h, q.sq, paint); else if (fest) market.player(p, x, y, w, h, q, paint); else if (extra) extra.player(p, x, y, w, h, q, paint); else paint();
      if (t - q.dip >= DIP && q.dip > 0) { q.dip = -99; emit(7, () => ({ x: x + rnd(4, w - 4), y: y + rnd(12, h), vx: rnd(-70, 70), vy: rnd(-90, 0), g: 500, r: rnd(2.5, 4.5), c: '#8A4F2C', o: 1, max: 0.45 })); }
    }
    flair.after();
    if (vis.size > v.players.length) for (const id of vis.keys()) if (!v.players.some(p => p.id === id)) vis.delete(id);
  }
  function drawGhosts(v, t) { // en engel for hvert fall
    for (let i = ghosts.length - 1; i >= 0; i--) {
      const g = ghosts[i], u = (t - g.t) / 1.7; if (u >= 1 || u < 0) { ghosts.splice(i, 1); continue; }
      const floor = Math.min(v.height - 30, cam.y + H / 2 / cam.z - 20), up = 1 - (1 - u) * (1 - u);
      const x = g.x + Math.sin(u * 9 + i) * 7, y = Math.min(g.y, floor - PH) - 14 - up * 96;
      ctx.globalAlpha = clamp(u * 8, 0, 1) * clamp((1 - u) * 2.6, 0, 1) * 0.86;
      drawChar(ctx, g.char, x, y, PW * 0.86, PH * 0.86, { t, face: 0, air: true, halo: true });
      const s = tag('+1', false), k = 1.15 / cam.z; ctx.drawImage(s.cv, x + PW * 0.86 + 1, y + 2, s.w * k, s.h * k); ctx.globalAlpha = 1;
    }
  }
  const short = (s, n) => s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s;
  let nameKey = '', nick = new Map();
  function prepNames(v) { // med mange på skjermen holder fornavnet, så sant ingen andre har det samme
    const key = v.players.map(p => p.id + p.name).join('|'); if (key === nameKey) return; nameKey = key; nick = new Map();
    const first = p => String(p.name || '').trim().split(/\s+/)[0], many = v.players.length > CROWD;
    for (const p of v.players) {
      const f = first(p), alone = f.length > 1 && !v.players.some(o => o !== p && first(o).toLowerCase() === f.toLowerCase());
      nick.set(p.id, short(many && alone ? f : String(p.name || '').trim(), many ? 10 : 11));
    }
  }
  // Berøringsknappene på skjermen: a = bredden på venstre/høyre, b = på hopp, y = underkanten. Samme mål som .pad__btn i style.css
  function pads() {
    const tall = W < H && W <= 700;
    return { a: tall ? 84 : clamp(H * 0.22, 76, 92), b: tall ? 100 : clamp(H * 0.27, 90, 112), y: H - 18 - safeB };
  }
  // Et merke under en plattform flyttes langs den, så det ikke havner bak en knapp
  function besidePads(o, w, y) {
    const mid = o.x + o.w / 2, half = w / 2; if (!touchUi() || o.w < w) return mid;
    const { a, b, y: low } = pads(), z = cam.z, bottom = (y + 24 - cam.y) * z + H / 2, wx = X => (X - W / 2) / z + cam.x;
    const lo = bottom > low - a ? wx(safeL + 34 + a * 2) + half : -Infinity, hi = bottom > low - b ? wx(W - 24 - safeR - b) - half : Infinity;
    return clamp(clamp(mid, Math.min(lo, hi), hi), o.x + half, o.x + o.w - half);
  }
  const tags = new Map(); // id -> { a, dx, dy }: synlighet og plass i forhold til hodet, begge glir
  function drawTags(v, meId, t, dt, inset) { // i skjermpiksler
    prepNames(v);
    const z = cam.z, sx = x => (x - cam.x) * z + W / 2, sy = y => (y - cam.y) * z + H / 2, act = v.players.filter(p => !p.done);
    const placed = [], away = [], seen = [], order = act.length > CROWD ? SLOTS_CROWD : SLOTS;
    for (const p of act) {
      const [bx, by, bw, bh] = boxOf(p), X = sx(bx + bw / 2), Y = sy(by), hw = bw / 2 * z, ph = bh * z;
      if (X < -hw * 0.4 || X > W + hw * 0.4 || Y < -ph * 0.6 || Y > H) { away.push([p, X, Y + ph / 2]); tags.delete(p.id); } else seen.push([p, X, Y, hw, ph]);
    }
    const hits = (b, x, y, w, h) => x < b[0] + b[2] && x + w > b[0] && y < b[1] + b[3] && y + h > b[1];
    const faces = seen.map(([p, X, Y, hw, ph]) => [X - hw * 0.8, Y + 2, hw * 1.6, ph * 0.8, p]); // heller ingen lapp enn et dekket ansikt
    if (inset >= 40) { // ikke under berøringsknappene (samme mål som .pad__btn i style.css)
      const { a, b, y } = pads(); placed.push([safeL, y - a, 34 + a * 2, a + 18 + safeB], [W - 20 - safeR - b, y - b, b + 20, b + 18 + safeB]);
    }
    for (const [x, y, w, h] of marks) placed.push([sx(x), sy(y), w * z, h * z]);
    const edge = placeAway(away, meId, inset); for (const g of edge) placed.push([g.x - 12, g.y, g.w + 24, g.h + (g.show.length > 1 ? 0 : 20)]);
    const rank = p => p.id === meId ? 0 : (tags.get(p.id) || { a: 0 }).a > 0.5 ? 1 : 2; // de som alt har lapp får beholde den
    seen.sort((a, b) => rank(a[0]) - rank(b[0]));
    for (const [p, X, Y, hw, ph] of seen) {
      if (fest && market.tagless(p)) { tags.delete(p.id); continue; } // i ballen står ansiktene i en egen rad
      if (extra && extra.tagless(p)) { tags.delete(p.id); continue; } // borte et øyeblikk
      const me = p.id === meId, s = tag(nick.get(p.id) || '', me), arrow = me ? 10 : 0; let g = tags.get(p.id);
      const loaded = act.some(o => o !== p && Math.abs(o.x - p.x) < 33 && Math.abs(o.y + (o.h || PH) - p.y) < 8); // noen står på hodet
      const mid = clamp(X - s.w / 2, 3, W - s.w - 3), side = Y + ph / 2 - s.h / 2, top = Y - 21 * z - s.h - arrow;
      const at = { up0: [mid, top], up1: [mid, top - s.h + 4], up2: [mid, top - 2 * s.h + 8], down: [mid, Y + ph + 7 + arrow], right: [X + hw + 6 + arrow, side], left: [X - hw - 6 - arrow - s.w, side] };
      const free = k => { const [x, y] = at[k]; return x > 2 && x + s.w < W - 2 && y > 2 && y + s.h < H && !placed.some(b => hits(b, x, y + 2, s.w, s.h - 4)) && !faces.some(b => b[4] !== p && hits(b, x, y + 4, s.w, s.h - 7)); };
      const list = loaded ? SLOTS_LOADED : order; let slot = null;
      if (me || p.name) slot = g && list.includes(g.slot) && g.slot !== 'up2' && free(g.slot) && (!me || g.slot === list[0]) ? g.slot : list.find(free) || null; // helst samme plass som sist
      if (me && !slot) tri(X, Y + ph + 9 - Math.sin(t * 5) * 2, -Math.PI / 2); // ingen plass til navnet: bare pilen, under føttene
      const ok = !!slot, [x, y] = at[slot || (g && g.slot) || 'up0']; if (ok) placed.push([x, slot === 'down' ? y - arrow : y, s.w, s.h + (slot[0] === 'u' || slot === 'down' ? arrow : 0)]);
      if (!g) { if (!ok) continue; tags.set(p.id, g = { a: dt ? 0 : 1, dx: x - X, dy: y - Y }); }
      if (ok && g.slot && g.slot !== slot && !(g.slot[0] === 'u' && slot[0] === 'u')) { g.a = 0; } // bytter side: ton inn på ny plass, ikke gli over ansiktet
      if (ok) g.slot = slot;
      if (g.a < 0.05) { g.dx = x - X; g.dy = y - Y; }
      g.a = clamp(g.a + (ok ? dt * 6 : -dt * 7), 0, 1); if (ok) { const e = ease(dt, 20); g.dx += (x - X - g.dx) * e; g.dy += (y - Y - g.dy) * e; }
      if (g.a <= 0) continue;
      const gx = X + g.dx, gy = Y + g.dy; ctx.globalAlpha = g.a; blit(s, gx, gy); ctx.globalAlpha = 1;
      if (me) {
        const pulse = Math.sin(t * 5) * 2.5, cy = gy + s.h / 2;
        if (g.slot === 'right') tri(gx - 6 - pulse, cy, Math.PI); else if (g.slot === 'left') tri(gx + s.w + 6 + pulse, cy, 0);
        else if (g.slot === 'down') tri(X, gy - 4 - pulse, -Math.PI / 2); else tri(X, gy + s.h + 4 + pulse, Math.PI / 2);
      }
    }
    if (tags.size > act.length) for (const id of tags.keys()) if (!act.some(p => p.id === id)) tags.delete(id);
    drawAway(edge, meId, t);
  }
  // Piler til dem som er utenfor bildet, samlet i én boks per kant, litt over hodehøyde så den ikke dekker noen
  function placeAway(away, meId, inset) {
    const lo = 92, hi = H < 520 ? H - 168 : H - 90 - inset, groups = [[], [], [], []], D = 32, h = D + 6, max = 5;
    for (const a of away) groups[a[1] < 0 ? 0 : a[1] > W ? 1 : a[2] < H / 2 ? 2 : 3].push(a);
    return groups.map((g, side) => {
      if (!g.length) return null;
      g.sort((a, b) => (a[0].id === meId ? -1 : b[0].id === meId ? 1 : 0));
      const show = (g.length > max ? g.slice(0, max - 1) : g).map(a => a[0]), rest = g.length - show.length, gap = 21;
      const w = D + 6 + (show.length - 1) * gap + (rest ? 25 : 0), X = g.reduce((q, a) => q + a[1], 0) / g.length, Y = g.reduce((q, a) => q + a[2], 0) / g.length - 46;
      const x = side === 0 ? 22 + safeL : side === 1 ? W - 22 - safeR - w : clamp(X - w / 2, 24, W - 24 - w), top = extra && !side ? 116 : lo, y = (side < 2 ? clamp(Y, top, Math.max(top, hi)) : side === 2 ? lo : hi) - h / 2;
      return { side, show, rest, gap, x, y, w, h, D };
    }).filter(Boolean);
  }
  function drawAway(edge, meId, t) {
    for (const { side, show, rest, gap, x, y, w, h, D } of edge) {
      const me = show[0].id === meId, push = 2 + Math.sin(t * 6) * 2;
      ctx.save(); // pilen
      if (side < 2) ctx.translate(side ? x + w + push : x - push, y + h / 2); else ctx.translate(x + w / 2, side === 2 ? y - push : y + h + push);
      ctx.rotate([Math.PI, 0, -Math.PI / 2, Math.PI / 2][side]); ctx.beginPath(); ctx.moveTo(1, -11); ctx.lineTo(13, 0); ctx.lineTo(1, 11); ctx.closePath();
      ctx.lineJoin = 'round'; ctx.lineWidth = 5; ctx.strokeStyle = IN; ctx.stroke(); ctx.fillStyle = me ? YE : '#fff'; ctx.fill(); ctx.restore();
      rr(ctx, x, y, w, h, h / 2, me ? YE : CR, 3);
      for (let i = show.length - 1; i >= 0; i--) drawChar(ctx, show[i].char, x + 3 + D / 2 - 11.5 + i * gap, y + 6, 23, 25.5, { t, hat: false, face: side === 0 ? -1 : 1 });
      if (rest) { ctx.font = `900 15px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = IN; ctx.fillText('+' + rest, x + w - 18, y + h / 2 + 1); }
      if (show.length === 1) { const s = tag(nick.get(show[0].id) || '', me); blit(s, clamp(x + w / 2 - s.w / 2, 4, W - 4 - s.w), y + h - 2); }
    }
  }
  function tri(x, y, a) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(-5, -7); ctx.lineTo(5, 0); ctx.lineTo(-5, 7); ctx.closePath();
    ctx.lineJoin = 'round'; ctx.lineWidth = 5; ctx.strokeStyle = IN; ctx.stroke(); ctx.fillStyle = YE; ctx.fill(); ctx.restore();
  }

  // ---------- verden 2 ----------
  let hard = false; // slemt brett? Da tegner render2.js fellene, dødsfallene og kjøkkenet bak
  const evil = createEvil({ ctx, rr, symbol, badge, tag, emit, cssColor, drawDoor, cam, marks, symbols: () => symbols, size: () => ({ W, H, dpr }) });
  // ---------- verden 3 ----------
  let fest = false; // nattmarkedet? Da tegner market-art.js det som er nytt der, og render2.js låner bort bånd, trampoliner og skilt
  const market = createMarket({ ctx, rr, symbol, badge, tag, emit, cssColor, cam, marks, symbols: () => symbols, size: () => ({ W, H, dpr }), nick: id => nick.get(id), pads: () => pads() });
  // ---------- verden 4 og 5 ----------
  let extra = null; // tegneren til verdenen vi er i, eller null. Den tegner alt som ikke er likt i hele spillet: bakgrunn, gulv, dør, plater og ting
  const lent = { ctx, badge, tag, emit, cssColor, cam, marks, symbols: () => symbols, size: () => ({ W, H, dpr }), nick: id => nick.get(id) }, worlds = [createHotel(lent), createSky(lent)];
  const boxOf = p => fest ? market.box(p) : extra ? extra.box(p) : [p.x, p.y, PW, PH];

  // ---------- hovedløkke ----------
  function resize() {
    const r = canvas.getBoundingClientRect(), w = Math.round(r.width || window.innerWidth), h = Math.round(r.height || window.innerHeight);
    const d = clamp(window.devicePixelRatio || 1, 1, Math.max(1, Math.min(2, Math.sqrt(3.7e6 / (w * h))))) * quality, pw = Math.round(w * d), ph = Math.round(h * d);
    if (w === W && h === H && d === dpr && canvas.width === pw && canvas.height === ph) { sized = true; return; }
    const css = getComputedStyle(document.documentElement);
    safeL = parseFloat(css.getPropertyValue('--sal')) || 0; safeR = parseFloat(css.getPropertyValue('--sar')) || 0; safeB = parseFloat(css.getPropertyValue('--sab')) || 0;
    W = w; H = h; dpr = d; canvas.width = pw; canvas.height = ph; sized = true;
  }
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => { sized = false; }).observe(canvas);

  // Synes berøringsknappene? Samme regel som i style.css.
  const mouse = typeof matchMedia === 'function' ? matchMedia('(hover: hover) and (pointer: fine)') : { matches: false };
  const touchUi = () => { const b = document.body.classList; return b.contains('has-touch') || (!b.contains('has-keys') && !mouse.matches); };
  let last = null;
  function draw(view, { t = performance.now() / 1000, meId = null, bottomInset, top = 0 } = {}) {
    if (!sized) resize();
    if (!view || W < 2 || H < 2) return;
    const gone = last === null ? 0 : t - last, dt = clamp(gone, 0, 0.05); last = t;
    watchPace(gone); if (!sized) resize();
    const inset = bottomInset === undefined ? (touchUi() ? (H < 520 ? 52 : 116) + safeB : 24) : bottomInset;
    const theme = (((view.level | 0) % THEMES.length) + THEMES.length) % THEMES.length;
    hard = view.cp !== undefined; if (hard) evil.begin(view, t, dt, meId); // verden 2
    fest = !hard && market.is(view); if (fest) { evil.begin(view, t, dt, meId); market.begin(view, t, dt, meId); } // verden 3
    extra = hard || fest ? null : worlds.find(w => w.is(view)) || null; if (extra) extra.begin(view, t, dt, meId); // verden 4 og 5
    if (!extra) prepTerrain(view); prepSymbols(view); takeEvents(view); moveCamera(view, meId, dt, inset);
    flair.begin(view, t, dt, meId);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (hard) evil.background(theme); else if (fest) market.background(); else if (extra) extra.background(); else drawBackground(theme, cam);
    const [qx, qy] = hard ? evil.shake() : [0, 0];
    if (!extra) flair.sky();
    const z = cam.z, sc = z * dpr, k = ease(dt, 11);
    ctx.setTransform(sc, 0, 0, sc, (W / 2 - cam.x * z + qx) * dpr, (H / 2 - cam.y * z + qy) * dpr);
    const x0 = cam.x - W / 2 / z, x1 = cam.x + W / 2 / z, seen = o => !o.off && o.x < x1 + 60 && o.x + o.w > x0 - 60;
    const objs = view.objects || []; marks.length = 0;
    if (fest) market.ready(); if (extra) extra.ready();
    if (!extra) drawDoorGlow(view, t);
    if (extra) extra.ground(x0, x1);
    for (const o of objs) if (o.type === 'gate' && seen(o) && !(fest && o.mode === 'trap' && o.on)) { if (o.mode === 'bridge') drawBridge(o, k, sc, t); else drawGate(o, k, sc); }
    drawScale(objs.filter(isScale));
    for (const o of objs) if (o.type === 'button' && seen(o) && !(fest && market.button(o))) drawButton(o, k, t, sc);
    if (hard || fest) evil.back(x0, x1);
    if (!extra) drawTerrain(x0, x1);
    if (hard) evil.things(x0, x1, k); flair.door(() => (hard ? evil.door(view, k) : extra ? extra.door(view.door) : drawDoor(view, t, k, sc)));
    if (extra) extra.back(x0, x1);
    if (fest) { evil.things(x0, x1, k); market.back(x0, x1); }
    for (const o of objs) if ((o.type === 'lift' || o.type === 'mover') && seen(o)) { if (extra) extra.platform(o); else drawPlatform(o, t, sc); }
    for (const o of objs) if (o.type === 'block' && seen(o)) drawBlock(o, sc, t);
    if (view.key && view.key.holder == null) drawKey(view, t, dt, sc);
    drawPlayers(view, meId, t, dt);
    for (const o of objs) if (o.type === 'block') drawJam(view, o, t, k);
    if (extra) { extra.water(x0, x1); extra.front(x0, x1); flair.sky(); } else drawLakes(t, x0, x1); // hotellet har ting i taket: tittelen kommer foran dem
    if (hard) { evil.front(x0, x1); evil.ghosts(); } else drawGhosts(view, t);
    if (fest) { evil.front(x0, x1); market.front(x0, x1); }
    if (view.key && view.key.holder != null) drawKey(view, t, dt, sc);
    drawParts(dt);
    if (fest) market.dark();

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (hard) evil.air(); else if (extra) extra.air(); else drawSnow(t, cam);
    drawTags(view, meId, t, dt, inset);
    if (hard || fest) evil.over(); if (fest) market.over(inset, top); if (extra) extra.over(inset);
    drawConfetti(view, t);
    flair.over();
  }

  resize();
  return { draw, resize, enter: flair.enter };
}

const MOVE_EPS = 12; // px/s
