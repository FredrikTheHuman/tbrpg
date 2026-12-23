// Verden 3 på skjermen: nudelsnora, lyktene med ansikt, mørket, stor og liten, ballen alle styrer, tromma og fyrverkeriet.
// Brukes av render.js når brettet har market: true. Reglene står i market.js, og bakgrunnen i market-bg.js.
//
// Alt følger det tingene sier (st: 0 rolig, 1 straks, 2 i gang, 3 ferdig) og tegnerens egen klokke.
// Hvem noe tilhører, vises alltid med hele snacksen, aldri bare med en farge. Ditt eget har gul kant og en gul pil.
import { drawChar, CHARS } from './sprites.js';
import { paintButton, paintCheck } from './knapper.js';
import { LEVELS } from './levels.js';
import { noodlePath } from './market.js';
import { createStreet, STREETS } from './market-bg.js';

const RD = '#E5322D', IN = '#1D1A2B', YE = '#FFC531', PK = '#FF8FA3', CR = '#FFF1D6', TE = '#1F9E9A', GN = '#27A35A';
const T = Math.PI * 2, PW = 36, PH = 40;
const FONT = 'ui-rounded,"SF Pro Rounded","Hiragino Maru Gothic ProN",Nunito,"Arial Rounded MT Bold",Inter,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif';
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const hash = i => { const s = Math.sin(i * 127.1 + 3) * 43758.5; return s - Math.floor(s); };
const rnd = (a, b) => a + Math.random() * (b - a);
const back = u => { u = clamp(u, 0, 1) - 1; return 1 + 2.7 * u * u * u + 1.7 * u * u; };   // spretter litt forbi målet
const mix = (a, b, k) => a + (b - a) * k;
const calmly = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

// Terrenget: den samme pepperkaka og snøen, slik de ser ut i lykteskinn
export const NIGHT = { earth: ['#A8644F', '#6C3D4C'], dots: 'rgba(72,28,44,.4)', brick: '#D3A08A', mortar: '#A56C66', wafer: '#F0C191', lines: '#C58A60', top: '#F6F1FF' };

// Jobbene i ballen: farge, ord, og en pil som peker dit den fører
const JOB = { left: ['#2F7FE0', 'VENSTRE', Math.PI], right: [RD, 'HØYRE', 0], jump: [GN, 'HOPP', -Math.PI / 2], brake: ['#7A56C8', 'BREMS', null] };
const JOBS = ['left', 'jump', 'right', 'brake'];

// api: det render.js låner bort
export function createMarket({ ctx, rr, symbol, badge, tag, emit, cssColor, symbols, cam, size, marks, nick, pads }) {
  const street = createStreet();
  let W = 1, H = 1, dpr = 1, z = 1, sc = 1, t = 0, dt = 0, v = null, meId = null, still = false, theme = 0;

  // ---------- lagrede småbilder ----------
  const cache = new Map(); let k = 1; // oppløsningen, i trinn, så zoom ikke fyller minnet
  const rezoom = () => { z = cam.z; sc = z * dpr; k = Math.pow(1.3, Math.ceil(Math.log(sc) / Math.log(1.3))); };
  function pic(key, w, h, paint, over = 0, res = k) { // paint tegner i 0..w, 0..h, og over er luft rundt
    const id = key + '@' + res.toFixed(2);
    let s = cache.get(id);
    if (!s) {
      if (cache.size > 200) cache.delete(cache.keys().next().value);
      const cv = document.createElement('canvas'), c = cv.getContext('2d'); cv.width = Math.ceil((w + 2 * over) * res); cv.height = Math.ceil((h + 2 * over) * res);
      c.scale(res, res); c.translate(over, over); c.lineJoin = c.lineCap = 'round'; paint(c, w, h); s = { cv, w: w + 2 * over, h: h + 2 * over, over }; cache.set(id, s);
    }
    return s;
  }
  const put = (s, x, y) => ctx.drawImage(s.cv, x - s.over, y - s.over, s.w, s.h);
  const ink = (c, w = 4) => { c.lineWidth = w; c.strokeStyle = IN; c.stroke(); };
  const fill = (c, f, w = 4) => { c.fillStyle = f; c.fill(); if (w) ink(c, w); };
  const at = (x, y, f, a = 0, sx = 1, sy = sx) => { ctx.save(); ctx.translate(x, y); if (a) ctx.rotate(a); if (sx !== 1 || sy !== 1) ctx.scale(sx, sy); f(ctx); ctx.restore(); };
  const disc = (c, x, y, r, f, w = 0, ry = r) => { c.beginPath(); c.ellipse(x, y, r, ry, 0, 0, T); fill(c, f, w); };
  const text = (c, s, x, y, px, f = IN) => { c.font = `900 ${px}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = f; c.fillText(s, x, y); };
  // Varmt lys rundt noe. Ett lite bilde som strekkes, så det koster nesten ingenting
  const halo = () => pic('skinn', 64, 64, c => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,214,120,.9)'); g.addColorStop(0.4, 'rgba(255,196,96,.42)'); g.addColorStop(1, 'rgba(255,180,80,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); }, 0, 1);
  function shine(x, y, r, a = 0.5) {
    ctx.globalAlpha = a; ctx.drawImage(halo().cv, x - r, y - r, 2 * r, 2 * r); ctx.globalAlpha = 1;
  }
  // Et ord midt over (x, y), like stort på skjermen uansett zoom
  const mine = []; // det som gjelder deg, tegnes til slutt, også over mørket
  function word(s, x, y, me = false, f = '', big = 1.1) { if (me && !word.now) { mine.push([s, x, y, f, big]); return; } const q = tag(s, me, f), u = big / z, w = q.w * u, h = q.h * u; ctx.drawImage(q.cv, x - w / 2, y - h, w, h); marks.push([x - w / 2, y - h, w, h]); return h; }
  const sway = (i, a = 0.05) => still ? 0 : Math.sin(t * 1.6 + i * 0.7) * a;

  // Snacksen selv, uten lue: slik ser man hvem noe tilhører. r = halve høyden
  const snack = (c, char, x, y, r) => drawChar(c, char, x - r * 0.9, y - r, r * 1.8, r * 2, { t: 1, face: 0, hat: false });
  const person = id => v.players.find(p => p.id === id);
  // Rundt merke med en snack i. how: 'min' (gul kant), 'tent', 'annen', 'ingen'
  function mug(char, r, how, res) {
    return pic(`krus${char}r${r}${how}`, r * 2, r * 2, c => {
      if (how === 'min') { disc(c, r, r, r - 1, YE, 3.5); disc(c, r, r, r - 6, '#FFFDF4', 2.6); } else disc(c, r, r, r - 2, how === 'tent' ? '#FFE08A' : how === 'ingen' ? '#CFC6DE' : '#EDE6F2', 3.5);
      if (char === undefined || char === null) text(c, '?', r, r + 1, r * 1.1); else snack(c, char, r, r + 0.5, r * 0.62);
    }, 5, res);
  }
  function arrow(c, x, y, r, a, f, lw = 3.4) { // tykk pil
    c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); c.moveTo(-r, -r * 0.4); c.lineTo(r * 0.05, -r * 0.4); c.lineTo(r * 0.05, -r * 0.95); c.lineTo(r, 0); c.lineTo(r * 0.05, r * 0.95); c.lineTo(r * 0.05, r * 0.4); c.lineTo(-r, r * 0.4); c.closePath(); c.lineJoin = 'round'; fill(c, f, lw); c.restore();
  }
  function jobMark(job, r, on, res) { // rundt skilt med pil. on: noen trykker akkurat nå
    const [col, , a] = JOB[job] || JOB.right;
    return pic(`jobb${job}${r}${on ? 1 : 0}`, r * 2, r * 2, c => { disc(c, r, r, r - 1.5, on ? YE : '#fff', 3); if (a === null) { c.beginPath(); c.roundRect(r * 0.6, r * 0.6, r * 0.8, r * 0.8, 2); fill(c, col, 2.4); } else arrow(c, r, r, r * 0.6, a, col, 2.2); }, 4, res);
  }
  function scaleBadge(have, need, x, y) { // hvor mye vekt som trengs: et lodd og et tall
    const ok = have >= need, s = have + '/' + need, q = pic(`vekt${s}${ok ? 1 : 0}`, 72, 32, c => { c.beginPath(); c.roundRect(2, 2, 68, 28, 14); fill(c, ok ? GN : '#fff', 3.5); const f = ok ? '#fff' : IN; c.beginPath(); c.arc(19, 11, 3.6, 0, T); c.lineWidth = 2.4; c.strokeStyle = f; c.stroke(); c.beginPath(); c.moveTo(13, 14); c.lineTo(25, 14); c.lineTo(28, 24.5); c.lineTo(10, 24.5); c.closePath(); c.fillStyle = f; c.fill(); text(c, s, 47, 17, 18, f); });
    put(q, x - 36, y); marks.push([x - 36, y, 72, 32]);
  }

  // ---------- brettet slik det er tegnet: det som ikke er i øyeblikksbildet ----------
  let plan = null;
  function readLevel() {
    const n = v.players.length; if (plan && plan.level === v.level && plan.mock === v.mock && plan.n === n) return;
    const L = v.mock || LEVELS[v.level] || {}, d = v.mock || (L.build ? L.build(Math.max(1, n)) : {}), fresh = !plan || plan.level !== v.level || plan.mock !== v.mock;
    const objs = d.objects || [];
    plan = { level: v.level, mock: v.mock, n, dark: d.dark || [], defs: new Map(objs.map(o => [o.id, o])), lit: fresh ? new Set() : plan.lit,
      air: new Set(objs.filter(o => o.type === 'food' && !(d.solids || []).some(s => s.kind !== 'choco' && s.x < o.x + o.w && s.x + s.w > o.x && Math.abs(s.y - o.y - o.h) < 30)).map(o => o.id)), lamps: (d.checkpoints || []).map(c => { let x = c.x + 18; for (const s of [0, -34, 34, -62, 62]) if (!objs.some(o => o.x < x + s + 22 && o.x + o.w > x + s - 22 && Math.abs(o.y + o.h - c.y - PH) < 70)) { x += s; break; } return { ...c, x, y: c.y + PH }; }) };
    if (fresh) { was.clear(); rides.clear(); seen.clear(); fires.length = 0; calls.clear(); sky.on = 0; job.now = ''; }
  }
  const def = o => plan.defs.get(o.id) || o;
  // was: når skiftet hver ting tilstand sist?
  const was = new Map();
  function since(o, key = 'st') { const id = key + o.id; let q = was.get(id); if (!q) was.set(id, q = { v: o[key], at: t - 9, from: o[key] }); else if (q.v !== o[key]) { q.from = q.v; q.v = o[key]; q.at = t; } return q; }
  const calls = new Map(), call = (type, x) => { const c = calls.get(type); return c && Math.abs(c.x - x) < 400 ? t - c.t : 99; }; // hvor lenge siden hendelsen

  // ---------- sjekkpunktene: steinlykter som tennes når noen kommer ----------
  function drawLamps(x0, x1) {
    plan.lamps.forEach((c, i) => {
      if (!i) return; if (!plan.lit.has(i) && v.players.some(p => p.ground && !p.done && p.x + 18 >= c.x0 && p.x + 18 <= c.x1 && p.y + 20 > c.y0 && p.y + 20 <= c.y1)) { plan.lit.add(i); c.at = t; if (dt) burst(c.x, c.y - 44, 10, [YE, '#fff', PK], 150); }
      if (c.x < x0 - 70 || c.x > x1 + 70) return; const on = plan.lit.has(i), u = t - (c.at ?? -9);
      if (on) shine(c.x, c.y - 42, 66, 0.55 + sway(i, 0.06));
      const s = pic('stein' + (on ? 1 : 0), 52, 76, c => {
        const g = '#A79BC0', d = '#857A9E'; c.beginPath(); c.roundRect(10, 66, 32, 11, 3); fill(c, d, 3.4); c.beginPath(); c.roundRect(20, 42, 12, 25, 2); fill(c, g, 3.4); c.beginPath(); c.roundRect(11, 38, 30, 8, 3); fill(c, d, 3.4);
        c.beginPath(); c.roundRect(14, 20, 24, 19, 3); fill(c, on ? '#FFD46A' : '#4E4468', 3.4); c.beginPath(); c.moveTo(26, 21); c.lineTo(26, 38); ink(c, 2.4); c.beginPath(); c.moveTo(2, 22); c.quadraticCurveTo(14, 18, 17, 8); c.lineTo(35, 8); c.quadraticCurveTo(38, 18, 50, 22); c.closePath(); fill(c, g, 3.4);
        c.beginPath(); c.moveTo(4, 17); c.quadraticCurveTo(14, 14, 16, 4); c.quadraticCurveTo(26, -3, 36, 4); c.quadraticCurveTo(38, 14, 48, 17); c.quadraticCurveTo(40, 21, 34, 16); c.quadraticCurveTo(26, 22, 18, 16); c.quadraticCurveTo(12, 21, 4, 17); fill(c, '#FBF8FF', 3);
      }, 5);
      const pop = u < 0.3 && !still ? 1 + 0.16 * Math.sin(u / 0.3 * Math.PI) : 1; at(c.x, c.y, () => put(s, -26, -76), 0, pop);
    });
  }

  // ---------- det som har et ansikt ----------
  const owner = o => o.who ? person(o.who) : null;
  // En gul pil over mine egne, som over figuren min, og navnet på de andre, så man vet hvem man skal rope på
  const said = []; // navnene over tingene i dette bildet. Står de tett, flyttes annethvert opp
  function whose(o, p, x, y) { if (!p) return; if (p.id === meId) { const Y = y - 4 - (still ? 0 : Math.abs(Math.sin(t * 4)) * 6); ctx.beginPath(); ctx.moveTo(x - 11, Y - 15); ctx.lineTo(x + 11, Y - 15); ctx.lineTo(x, Y); ctx.closePath(); fill(ctx, YE, 4); } else { const s = nick(p.id); if (s) { const b = s.length * 4.6 + 5; for (const q of said) if (Math.abs(q[0] - x) < q[2] + b && Math.abs(q[1] - y) < 16) y = q[1] - 17; said.push([x, y, b]); ctx.globalAlpha = 0.92; word(s, x, y, false, '', 0.95); ctx.globalAlpha = 1; } } }
  function faceLamp(o) { // papirlykt i lufta: den tennes når eieren er borti den
    const p = owner(o), mine = p && p.id === meId, q = since(o, 'on'), n = since(o, 'who'), u = t - q.at, x = o.x + o.w / 2, top = o.y - 12, sy = symbols().get(o.color) || 0, col = cssColor(o.color);
    if (o.on && !showing()) shine(x, top + 34, def(o).light ? 120 : 74, 0.75 + sway(o.x, 0.08)); else if (mine) shine(x, top + 34, 58, 0.4);
    const how = o.on ? 'tent' : mine ? 'min' : 'annen';
    const s = pic(`lykt${p ? p.char : 'x'}${how}${sy}`, 62, 86, (c, w) => {
      const m = w / 2, body = () => { c.beginPath(); c.moveTo(m - 15, 9); c.bezierCurveTo(m - 40, 14, m - 40, 54, m - 15, 59); c.lineTo(m + 15, 59); c.bezierCurveTo(m + 40, 54, m + 40, 14, m + 15, 9); c.closePath(); };
      if (how === 'min') { body(); c.lineWidth = 14; c.strokeStyle = IN; c.stroke(); c.lineWidth = 8; c.strokeStyle = YE; c.stroke(); }
      body(); c.fillStyle = how === 'tent' ? '#FFCB57' : how === 'min' ? '#F3E6D6' : '#BDB1CF'; c.fill(); c.save(); c.clip(); c.strokeStyle = how === 'tent' ? '#F0A23C' : how === 'min' ? '#D9C2B4' : '#9D90B6'; c.lineWidth = 2; c.beginPath(); for (const y of [17, 26, 43, 52]) { c.moveTo(0, y); c.quadraticCurveTo(m, y + 5, w, y); } c.stroke(); c.restore(); body(); ink(c, 3.8);
      c.globalAlpha = 0.72; disc(c, m, 34, 20, how === 'tent' ? '#FFF3C4' : '#FFFDF6'); c.globalAlpha = 1; if (p) snack(c, p.char, m, 34, 18); else text(c, '?', m, 35, 26);
      c.beginPath(); c.roundRect(m - 15, 3, 30, 8, 3); fill(c, '#6B3345', 3.2); c.beginPath(); c.roundRect(m - 13, 56, 26, 7, 3); fill(c, '#6B3345', 3.2); c.beginPath(); c.moveTo(m, 64); c.lineTo(m, 68); ink(c, 3); symbol(c, sy, m, 76, 7.5, col, 1.8);
      if (how === 'tent') { disc(c, w - 7, 56, 10, GN, 3); c.beginPath(); c.moveTo(w - 11.5, 56); c.lineTo(w - 8, 59.5); c.lineTo(w - 2.5, 52); c.lineWidth = 3; c.strokeStyle = '#fff'; c.stroke(); }
    }, 8);
    const hit = u < 0.9 && !still ? Math.sin(u * 20) * 0.3 * (0.9 - u) : 0, pop = (t - n.at < 0.35 && !still ? 0.7 + 0.3 * back((t - n.at) / 0.35) : 1) * (mine && !o.on && !still ? 1 + 0.04 * Math.sin(t * 5) : 1);
    ctx.lineCap = 'round'; ctx.globalAlpha = 0.55; ctx.beginPath(); ctx.moveTo(x, top - 60); ctx.lineTo(x, top + 4); ink(ctx, 3); ctx.globalAlpha = 1;
    at(x, top, () => put(s, -31, 0), sway(o.x) + hit, pop);
    marks.push([x - 25, top + 12, 50, 44]); if (!o.on) whose(o, p, x, top - 6);
  }
  function anyLamp(o) { // lykt uten ansikt: hvem som helst kan tenne den. På brettet med nudelsnora er den en papirfisk
    const q = since(o, 'on'), u = t - q.at, x = o.x + o.w / 2, top = o.y - 6, col = cssColor(o.color), sy = symbols().get(o.color) || 0, fish = theme === 0, on = o.on;
    if (on) shine(x, top + 30, def(o).light ? 120 : 72, 0.7 + sway(o.x, 0.08));
    const s = pic(`lampe${fish ? 'f' : 'r'}${on ? 1 : 0}${sy}`, 62, 74, (c, w) => {
      const m = w / 2, A = on ? '#FF9A5C' : '#A596BC', B = on ? '#FFE3A8' : '#D3C9E0'; c.beginPath(); c.roundRect(m - 9, 0, 18, 8, 3); fill(c, '#6B3345', 3.2);
      if (fish) { c.beginPath(); c.moveTo(43, 27); c.quadraticCurveTo(57, 6, 60, 16); c.quadraticCurveTo(55, 27, 60, 41); c.quadraticCurveTo(54, 48, 43, 31); c.closePath(); fill(c, B, 3.8); c.beginPath(); c.moveTo(18, 12); c.quadraticCurveTo(28, -1, 40, 13); fill(c, B, 3.4); }
      const body = () => { c.beginPath(); c.ellipse(fish ? 26 : m, 28, fish ? 24 : 23, fish ? 18 : 21, 0, 0, T); }; body(); c.fillStyle = A; c.fill(); c.save(); c.clip(); c.fillStyle = B; if (fish) { c.beginPath(); c.ellipse(24, 45, 24, 12, 0, 0, T); c.fill(); c.beginPath(); for (const [X, Y] of [[34, 22], [41, 28], [34, 34], [27, 28]]) { c.moveTo(X + 4, Y - 4.5); c.arc(X, Y, 5.5, -0.9, 0.9); } c.lineWidth = 2; c.strokeStyle = on ? '#E86A38' : '#8577A0'; c.stroke(); } else { c.globalAlpha = 0.65; c.beginPath(); c.ellipse(m, 29, 15, 13, 0, 0, T); c.fill(); c.globalAlpha = 1; c.beginPath(); for (const y of [12, 19, 38, 45]) { c.moveTo(0, y); c.quadraticCurveTo(m, y + 4, w, y); } c.lineWidth = 2; c.strokeStyle = on ? '#E86A38' : '#8577A0'; c.stroke(); } c.restore(); body(); ink(c, 3.8);
      const e = fish ? 13 : m - 7, f = fish ? 22 : m + 7; for (const X of fish ? [e] : [e, f]) { if (on) disc(c, X, 26, fish ? 3.2 : 2.6, IN); else { c.beginPath(); c.arc(X, 25, 3.4, 0.15 * Math.PI, 0.85 * Math.PI); ink(c, 2.4); } } c.beginPath(); c.arc(fish ? 9 : m, on ? 31 : 32, on ? 4 : 2, 0.1 * Math.PI, 0.9 * Math.PI); ink(c, 2.4);
      c.beginPath(); c.moveTo(m, 49); c.lineTo(m, 55); ink(c, 3); symbol(c, sy, m, 63, 7.5, col, 1.8); if (on) { disc(c, w - 9, 47, 9.5, GN, 3); c.beginPath(); c.moveTo(w - 13.5, 47); c.lineTo(w - 10, 50.5); c.lineTo(w - 4.5, 43); c.lineWidth = 3; c.strokeStyle = '#fff'; c.stroke(); }
    }, 7);
    ctx.lineCap = 'round'; ctx.globalAlpha = 0.55; ctx.beginPath(); ctx.moveTo(x, top - 60); ctx.lineTo(x, top + 3); ink(ctx, 3); ctx.globalAlpha = 1; at(x, top, () => put(s, -31, 0), sway(o.x, 0.07) + (u < 0.9 && !still ? Math.sin(u * 20) * 0.3 * (0.9 - u) : 0));
  }
  function faceButton(o) { // knapp på gulvet med eierens ansikt på skiltet
    const p = owner(o), mine = p && p.id === meId, q = since(o, 'on'), down = o.on ? back((t - q.at) / 0.12) : 0, col = cssColor(o.color), base = o.y + o.h, x = o.x + o.w / 2;
    paintButton(ctx, rr, o, col, o.ferdig ? 1 : clamp(down, 0, 1), t, IN); if (o.ferdig) paintCheck(ctx, x + 24, base - 14, 8, IN);
    const y = base - 46 + sway(o.x, 3); ctx.globalAlpha = o.on ? 0.4 : 1; ctx.beginPath(); ctx.moveTo(x - 6, y + 14); ctx.lineTo(x, y + 28); ctx.lineTo(x + 6, y + 14); fill(ctx, mine ? YE : '#EDE6F2', 3.5); put(mug(p ? p.char : null, 21, mine ? 'min' : p ? 'annen' : 'ingen'), x - 21, y - 21); symbol(ctx, symbols().get(o.color) || 0, x + 19, y + 14, 7, col, 1.8); ctx.globalAlpha = 1;
    if (!o.on) whose(o, p, x, y - 23);
  }
  function plate(o) { // vektplate: en viser som går mot det grønne feltet
    const col = cssColor(o.color), x = o.x + o.w / 2, base = o.y + o.h, u = o.need ? o.have / o.need : 0, q = glide('v' + o.id, u), dip = 5 * q;
    rr(ctx, o.x + 12, base - 5, o.w - 24, 12, 3, '#6B3345', 3.5); rr(ctx, o.x - 2, base - 12 + dip, o.w + 4, 10, 4, col, 4); ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.fillRect(o.x + 5, base - 9.5 + dip, o.w - 10, 2.5);
    const s = pic('skive' + (o.on ? 1 : 0), 52, 40, c => { c.beginPath(); c.arc(26, 30, 24, Math.PI, 0); c.lineTo(50, 36); c.lineTo(2, 36); c.closePath(); fill(c, '#FFFDF4', 3.6); c.beginPath(); c.moveTo(26, 30); c.arc(26, 30, 19, -0.75, 0); c.closePath(); c.fillStyle = o.on ? '#5ED08C' : '#A8E0BC'; c.fill(); c.beginPath(); for (let i = 1; i < 6; i++) { const a = Math.PI + i / 6 * Math.PI; c.moveTo(26 + Math.cos(a) * 15, 30 + Math.sin(a) * 15); c.lineTo(26 + Math.cos(a) * 19, 30 + Math.sin(a) * 19); } ink(c, 2); }, 4);
    const y = base - 62 - 46 * glide('h' + o.id, v.players.some(p => !p.done && p.h > 45 && p.x < o.x + o.w && p.x + p.w > o.x && Math.abs(p.y + p.h - base) < 20) ? 1 : 0); put(s, x - 26, y - 6); at(x, y + 24, c => { c.beginPath(); c.moveTo(0, 0); c.lineTo(-16, 0); c.lineCap = 'round'; c.lineWidth = 4; c.strokeStyle = RD; c.stroke(); disc(c, 0, 0, 3.6, IN); }, Math.PI * clamp(q, 0, 1) * 0.94 + (o.have && !o.on && !still ? Math.sin(t * 9) * 0.04 : 0));
    symbol(ctx, symbols().get(o.color) || 0, x - 38, y + 18, 8, col, 2); 
    const low = v.solids.some(s => s.kind !== 'choco' && s.x < x && s.x + s.w > x && s.y < base - 90 && s.y + s.h > base - 175); // lavt under taket: da står tallet ved siden av viseren
    scaleBadge(o.have || 0, o.need, low ? x + 66 : x, low ? y + 2 : y - 42);
  }
  // Steiner: tykke og varme når de bærer deg, tynne og stiplede når du faller rett gjennom
  function drawStone(o) {
    const p = owner(o), mine = p && p.id === meId, d = def(o), all = d.face === undefined, st = o.st, q = since(o), u = t - q.at, open = v.door && v.door.open, x = o.x + o.w / 2, solid = all || mine || open;
    if (st === 0) { ctx.globalAlpha = 0.5; ctx.setLineDash([6, 8]); rr(ctx, o.x + 3, o.y + 2, o.w - 6, 22, 9, null, 3, '#B9C9E8'); ctx.setLineDash([]); ctx.globalAlpha = 1; return; }
    const s = pic(`helle${o.w}${p ? p.char : 'x'}${all ? 'a' : mine ? 'm' : 'o'}${d.lit ? 'l' : ''}`, o.w, 32, (c, w) => {
      const body = () => { c.beginPath(); c.moveTo(7, 0); c.lineTo(w - 7, 0); c.quadraticCurveTo(w + 1, 1, w - 1, 9); c.quadraticCurveTo(w - 6, 24, w * 0.66, 27); c.lineTo(w * 0.34, 27); c.quadraticCurveTo(6, 24, 1, 9); c.quadraticCurveTo(-1, 1, 7, 0); c.closePath(); };
      if (mine) { body(); c.lineWidth = 12; c.strokeStyle = IN; c.stroke(); c.lineWidth = 6.5; c.strokeStyle = YE; c.stroke(); }
      body(); if (solid || all) { fill(c, d.lit ? '#FFE3A1' : mine ? '#E9DFF5' : '#B3A7CC', 3.8); c.save(); body(); c.clip(); c.fillStyle = d.lit ? '#F2BE6B' : mine ? '#BBAED4' : '#8D81AB'; c.beginPath(); c.moveTo(-2, 14); c.quadraticCurveTo(w / 2, 24, w + 2, 12); c.lineTo(w + 2, 34); c.lineTo(-2, 34); c.fill(); c.fillStyle = '#fff'; c.globalAlpha = 0.85; c.fillRect(0, 0, w, 4.5); c.restore(); body(); ink(c, 3.8); }
      else { c.globalAlpha = 0.34; c.fillStyle = '#CFC4E6'; c.fill(); c.globalAlpha = 0.9; c.setLineDash([5, 6]); c.lineWidth = 3; c.strokeStyle = '#E4DAF5'; c.stroke(); c.setLineDash([]); c.globalAlpha = 1; }
      if (!all) { if (p) { disc(c, w / 2, 17, 16, mine ? '#FFFDF4' : 'rgba(237,230,242,.86)', 3); snack(c, p.char, w / 2, 17, 12.5); } else { disc(c, w / 2, 17, 13, '#CFC6DE', 3); text(c, '?', w / 2, 18, 17); } }
    }, 9);
    const stand = v.players.some(p => p.ground && !p.done && Math.abs(p.y + (p.h || PH) - o.y) < 3 && p.x < o.x + o.w && p.x + (p.w || PW) > o.x), f = glide('s' + o.id, stand ? 4 : 0) + (still ? 0 : Math.sin(t * 1.8 + o.x) * 1.2 * (stand ? 0 : 1));
    if (st === 1 && !still) ctx.globalAlpha = 0.45 + 0.4 * Math.abs(Math.sin(t * 16)); if (d.lit && st === 2) shine(x, o.y + 10, o.w * 0.9, 0.35);
    const pop = u < 0.25 && !still && q.from === 0 ? 0.6 + 0.4 * back(u / 0.25) : 1; at(x + (st === 1 && !still ? Math.sin(t * 50) * 1.6 : 0), o.y + f, () => put(s, -o.w / 2, 0), 0, pop); ctx.globalAlpha = 1;
    if (mine && !stand) at(x, o.y - 9 - (still ? 0 : Math.abs(Math.sin(t * 4 + o.x)) * 5), c => { c.beginPath(); c.moveTo(-8, -8); c.lineTo(8, -8); c.lineTo(0, 2); c.closePath(); fill(c, YE, 3.4); });
  }
  function drawNoren(o) { // forheng: ditt blafrer og er åpent, de andres er bundet igjen
    const p = owner(o), mine = p && p.id === meId, open = glide('n' + o.id, v.door && v.door.open ? 1 : 0), x = o.x + o.w / 2, hw = 21, top = o.y - 4, len = o.h + 2, bot = mix(top + len, top + 26, open);
    const in_ = v.players.some(q => !q.done && q.x < o.x + o.w + 6 && q.x + (q.w || PW) > o.x - 6 && q.y < o.y + o.h && q.y + 40 > o.y), blow = still ? 0 : (in_ ? 9 : mine ? 3.4 : 0.8), sp = in_ ? 15 : 2.6;
    const col = p ? (mine ? '#FFE9B4' : '#8C7FAE') : '#A79BC0', d = mine ? '#F2C368' : '#6F6293';
    for (const s of [-1, 1]) { // to lengder stoff
      const w0 = Math.sin(t * sp + s) * blow, w1 = Math.sin(t * sp + s + 1.2) * blow * 1.6, l = s < 0 ? -hw : 1, r = s < 0 ? -1 : hw, m = (top + bot) / 2;
      ctx.beginPath(); ctx.moveTo(x + l, top); ctx.quadraticCurveTo(x + l + w0, m, x + l + w1 - (in_ ? s * -6 : 0), bot); ctx.lineTo(x + r + w1 - (in_ ? s * -6 : 0), bot - 3); ctx.quadraticCurveTo(x + r + w0, m, x + r, top); ctx.closePath(); ctx.lineJoin = 'round'; fill(ctx, s < 0 ? col : mix2(col, mine), 4);
      if (open < 0.6) { ctx.beginPath(); ctx.moveTo(x + (l + r) / 2 + w0 * 0.5, top + 12); ctx.quadraticCurveTo(x + (l + r) / 2 + w0, m, x + (l + r) / 2 + w1, bot - 10); ctx.lineWidth = 2.4; ctx.strokeStyle = d; ctx.stroke(); }
    }
    const s = pic('bjelke', 74, 24, (c, w) => { c.beginPath(); c.roundRect(2, 8, w - 4, 12, 4); fill(c, '#8A3F46', 3.8); c.beginPath(); c.moveTo(4, 9); c.quadraticCurveTo(6, 1, 16, 2); c.lineTo(w - 16, 2); c.quadraticCurveTo(w - 6, 1, w - 4, 9); for (let i = 4; i > 0; i--) c.quadraticCurveTo(4 + (i - 0.5) * 16.5, 15, 4 + (i - 1) * 16.5, 8.5); fill(c, '#FBF8FF', 3); }, 4); put(s, x - 37, top - 17);
    if (open > 0.5) return;
    const y = top + len * 0.44;
    if (!mine) { ctx.beginPath(); ctx.moveTo(x - hw - 5, y + 25); ctx.quadraticCurveTo(x, y + 36, x + hw + 5, y + 25); ctx.lineCap = 'round'; ink(ctx, 9.5); ctx.lineWidth = 4.5; ctx.strokeStyle = '#E9CE94'; ctx.stroke(); for (const d of [-13, 0, 13]) { const yy = y + 31 - Math.abs(d) * 0.12; ctx.beginPath(); ctx.moveTo(x + d - 3, yy); ctx.lineTo(x + d + 4, yy + 5); ctx.lineTo(x + d - 2, yy + 8); ctx.lineTo(x + d + 5, yy + 15); ctx.lineTo(x + d - 4, yy + 14); ctx.closePath(); fill(ctx, '#fff', 2.2); } }
    put(mug(p ? p.char : null, 24, mine ? 'min' : p ? 'annen' : 'ingen'), x - 24, y - 24); whose(o, p, x, top - 19);
  }
  const mix2 = (c, mine) => mine ? '#FFF3D2' : '#9C90BC';

  // ---------- krok, mat og lokk ----------
  function drawHook(o) {
    const x = o.x + o.w / 2, y = o.y + o.h / 2, on = o.st === 2, me = person(meId), near = me && !me.hook && !on && Math.hypot(me.x + 18 - x, me.y - y) < 150, a = on ? 0 : sway(o.x, 0.07);
    const s = pic('krok', 44, 128, c => { c.beginPath(); c.moveTo(22, 0); c.lineTo(22, 86); ink(c, 8); c.lineWidth = 3.4; c.strokeStyle = '#E9CE94'; c.setLineDash([6, 3]); c.stroke(); c.setLineDash([]); c.beginPath(); c.roundRect(13, 78, 18, 13, 4); fill(c, '#8A3F46', 3.4); c.beginPath(); c.arc(22, 106, 14.5, 0, T); ink(c, 12.5); c.lineWidth = 6; c.strokeStyle = '#fff'; c.stroke(); c.strokeStyle = RD; c.setLineDash([11.4, 11.4]); c.stroke(); c.setLineDash([]); }, 5);
    if (near && !still) { ctx.globalAlpha = 0.5 + 0.4 * Math.sin(t * 7); ctx.beginPath(); ctx.arc(x, y, 26 + Math.sin(t * 7) * 3, 0, T); ctx.lineWidth = 4; ctx.strokeStyle = YE; ctx.stroke(); ctx.globalAlpha = 1; }
    at(x, y - 106, () => put(s, -22, 0), a); if (near) word('Hold hopp!', x, y - 26, true);
  }
  const FOOD = {
    1: ['stor', c => { c.translate(24, 22); disc(c, 0, 7, 19, '#C9773A', 3.6, 9.5); c.beginPath(); c.roundRect(-18, -2, 36, 9, 4); fill(c, '#5A2638', 3.2); disc(c, 0, -5, 19, '#E09A4C', 3.6, 10); c.fillStyle = '#F6C583'; c.beginPath(); c.ellipse(-4, -9, 9, 3, -0.1, 0, T); c.fill(); disc(c, -5, -3, 1.9, IN); disc(c, 5, -3, 1.9, IN); c.beginPath(); c.arc(0, -2, 3, 0.2, Math.PI - 0.2); ink(c, 1.9); }],
    '-1': ['liten', c => { c.translate(24, 21); c.beginPath(); for (let i = 0; i <= 60; i++) { const a = i / 60 * T, q = 14 + 3.6 * Math.cos(a * 8); c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } c.closePath(); fill(c, '#FFB3C6', 3.6); c.fillStyle = '#fff'; c.globalAlpha = 0.8; c.beginPath(); c.ellipse(-5, -7, 4, 2.6, -0.6, 0, T); c.fill(); c.globalAlpha = 1; disc(c, -4.5, 0, 1.8, IN); disc(c, 4.5, 0, 1.8, IN); c.beginPath(); c.arc(0, 1, 2.8, 0.2, Math.PI - 0.2); ink(c, 1.8); }],
    0: ['vanlig', c => { c.translate(24, 22); c.beginPath(); c.moveTo(-15, -9); c.lineTo(15, -9); c.quadraticCurveTo(15, 14, 7, 15); c.lineTo(-7, 15); c.quadraticCurveTo(-15, 14, -15, -9); fill(c, '#4FA7A0', 3.6); disc(c, 0, -9, 15, '#C7E08B', 3.4, 5); c.beginPath(); c.moveTo(-6, -20); c.quadraticCurveTo(-1, -23, -5, -28); c.moveTo(4, -19); c.quadraticCurveTo(9, -22, 5, -27); c.lineWidth = 2.6; c.strokeStyle = '#fff'; c.stroke(); disc(c, -5, 2, 1.8, '#fff'); disc(c, 5, 2, 1.8, '#fff'); }],
  };
  function drawFood(o) {
    const [name, draw] = FOOD[o.kind] || FOOD[0], x = o.x + o.w / 2, base = o.y + o.h + 2, q = since(o), u = t - q.at, gone = o.st === 3;
    put(pic('brett', 44, 12, (c, w) => { c.beginPath(); c.roundRect(2, 1, w - 4, 6, 3); fill(c, '#A8343C', 3.2); c.beginPath(); c.roundRect(9, 7, 5, 5, 1); c.roundRect(w - 14, 7, 5, 5, 1); fill(c, '#6B2230', 2.6); }, 4), x - 22, base - 12);
    if (plan.air.has(o.id)) { ctx.beginPath(); for (const d of [-17, 17]) { ctx.moveTo(x + d, base - 11); ctx.lineTo(x, base - 92); } ctx.moveTo(x, base - 92); ctx.lineTo(x, base - 150); ctx.lineJoin = 'round'; ink(ctx, 5); ctx.lineWidth = 2; ctx.strokeStyle = '#E9CE94'; ctx.stroke(); } // henger i lufta
    if (gone) return;
    const pop = u < 0.3 && !still ? back(u / 0.3) : 1, b = still ? 0 : Math.sin(t * 2.6 + o.x) * 2.5; shine(x, base - 32, 36, 0.4);
    at(x, base - 32 + b, () => put(pic('mat' + name, 48, 44, draw, 6), -24, -22), 0, pop);
    // Et merke som sier hva det gjør: opp = stor, ned = liten, = er vanlig
    at(x + 21, base - 56 + b, () => put(pic('merke' + name, 24, 24, c => { disc(c, 12, 12, 10.5, o.kind > 0 ? RD : o.kind < 0 ? '#2F7FE0' : '#fff', 3); if (o.kind) arrow(c, 12, 12, 7, o.kind > 0 ? -Math.PI / 2 : Math.PI / 2, '#fff', 1.8); else { c.fillStyle = IN; c.fillRect(7, 8, 10, 3); c.fillRect(7, 13, 10, 3); } }, 3), -12, -12), 0, pop);
  }
  function drawLid(o) {
    if (o.st === 3) return; const n = Math.max(1, Math.round(Math.max(o.w, o.h) / 60)), j = o.have > 0 && !still ? Math.sin(t * 46) * Math.min(2, o.have) * 0.7 : 0, hurt = o.need ? Math.min(2, Math.floor(o.have / o.need * 3)) : 0;
    const s = pic(`lokk${o.w}x${o.h}${hurt}`, o.w, o.h, (c, w, h) => { // iskake over hullet, med flere sprekker jo mer den bærer
      c.beginPath(); c.roundRect(0, 0, w, h, 6); fill(c, '#BFE6F5', 4.4); c.save(); c.beginPath(); c.roundRect(0, 0, w, h, 6); c.clip(); c.fillStyle = '#EAF9FF'; c.fillRect(0, 0, w, Math.min(6, h * 0.3)); c.globalAlpha = 0.6; for (let i = 0; i < n * 2; i++) { const x = (i + 0.4) * w / n / 2; c.beginPath(); c.moveTo(x, h); c.lineTo(x + 12, 0); c.lineTo(x + 20, 0); c.lineTo(x + 8, h); c.fill(); } c.globalAlpha = 1;
      c.beginPath(); for (let i = 0; i < n + hurt * 2; i++) { const x = hash(i * 3 + w) * w, y = hash(i + 9) * h; c.moveTo(x, y - h * 0.5); c.lineTo(x + 5, y); c.lineTo(x - 4, y + 6); c.lineTo(x + 3, y + h * 0.6); } ink(c, 2.4); c.restore();
    }, 5);
    put(s, o.x + j, o.y + (o.have ? 1.5 : 0)); scaleBadge(o.have || 0, o.need, o.x + o.w / 2, o.w >= o.h ? o.y - 40 : o.y + o.h / 2 - 16);
  }

  // ---------- nudelsnora ----------
  const PASTA = '#FFDF8E', SOFT = '#FFF3C6';
  function loop(p, front) { // nudelen rundt magen. Halvparten er bak figuren
    const w = p.w || PW, h = p.h || PH, x = p.x + w / 2, y = p.y + h * 0.66; ctx.beginPath(); ctx.ellipse(x, y, w * 0.53, h * 0.13, 0, front ? 0 : Math.PI, front ? Math.PI : T); ctx.lineCap = 'butt'; ink(ctx, 9.5); ctx.lineWidth = 5; ctx.strokeStyle = PASTA; ctx.stroke();
  }
  let ropes = [];
  function readNoodle() {
    ropes = []; if (!v.tie) return; const ps = v.players.filter(p => !p.done); let walls = null;
    for (let i = 0; i + 1 < ps.length && i < v.tie.length; i++) {
      const a = ps[i], b = ps[i + 1], A = { x: a.x + (a.w || PW) / 2, y: a.y + (a.h || PH) * 0.66 }, B = { x: b.x + (b.w || PW) / 2, y: b.y + (b.h || PH) * 0.66 };
      if (!walls) walls = v.solids.filter(s => s.kind !== 'thin' && s.kind !== 'choco').concat(v.objects.filter(o => (o.type === 'gate' && !o.on) || (o.type === 'lid' && o.st < 3) || o.type === 'drum'));
      ropes.push({ a, b, A, B, st: v.tie[i], i, way: v.tie[i] === '2' ? [] : noodlePath(walls, { x: A.x, y: a.y + (a.h || PH) / 2 }, { x: B.x, y: b.y + (b.h || PH) / 2 }, noodleLen()) });
    }
  }
  const noodleLen = () => (plan.noodle ??= ((v.mock || LEVELS[v.level]?.build?.(2) || {}).noodle || {}).len || 150);
  function drawNoodles(x0, x1) {
    if (!ropes.length) return; const L = noodleLen(); ctx.lineJoin = 'round';
    for (const p of new Set(ropes.flatMap(r => [r.a, r.b]))) loop(p, false);
    for (const r of ropes) {
      const { A, B, way, st, i } = r; if (Math.max(A.x, B.x) < x0 - 40 || Math.min(A.x, B.x) > x1 + 40) continue;
      if (st === '2') { // løs: to dinglende ender
        for (const [P, d] of [[A, Math.sign(B.x - A.x) || 1], [B, Math.sign(A.x - B.x) || -1]]) { const s = still ? 0 : Math.sin(t * 4 + P.x) * 5; ctx.beginPath(); ctx.moveTo(P.x + d * 14, P.y); ctx.bezierCurveTo(P.x + d * 34, P.y - 6, P.x + d * 26 + s, P.y + 10, P.x + d * 40 + s, P.y + 13); ctx.lineCap = 'round'; ink(ctx, 9); ctx.lineWidth = 4.6; ctx.strokeStyle = PASTA; ctx.stroke(); }
        if (Math.hypot(A.x - B.x, A.y - B.y) < 900) { ctx.globalAlpha = 0.4; ctx.setLineDash([3, 13]); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y); ctx.lineWidth = 4; ctx.strokeStyle = SOFT; ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1; } continue;
      }
      // Stram: tynn og rett. Slakk: tykk, henger i en bue og ligger i bølger på gulvet
      let len = 0, q = A; for (const c of [...way, B]) { len += Math.hypot(c.x - q.x, c.y - q.y); q = c; }
      const pull = glide('sn' + r.a.id + r.b.id, clamp(st === '1' ? 1 : len / L, 0, 1)), slack = 1 - pull, floor = Math.max(r.a.ground ? r.a.y + (r.a.h || PH) : -1e9, r.b.ground ? r.b.y + (r.b.h || PH) : -1e9), th = mix(8.4, 5.4, pull * pull), hum = pull > 0.97 && !still ? Math.sin(t * 60 + i) * 1.3 : 0;
      ctx.beginPath(); ctx.moveTo(A.x, A.y);
      if (way.length) { for (const c of way) ctx.lineTo(c.x, c.y); ctx.lineTo(B.x, B.y); } else {
        const n = Math.max(6, Math.round(len / 11)), sag = slack * 58, wave = Math.min(7, slack * 13), dx = B.x - A.x, dy = B.y - A.y, flow = still ? 0 : t * 2.2;
        for (let j = 1; j <= n; j++) { const e = j / n, m = 4 * e * (1 - e); let y = A.y + dy * e + sag * m + Math.sin(e * n * 0.95 + flow + i) * wave * Math.min(1, m * 1.6) + hum * m; if (floor > -1e8 && y > floor - 5) y = floor - 5 - Math.abs(Math.sin(e * n * 0.95 + i)) * wave * 0.7 * Math.min(1, m); ctx.lineTo(A.x + dx * e, y); }
      }
      ctx.lineCap = 'butt'; ink(ctx, th + 5); ctx.lineWidth = th; ctx.strokeStyle = PASTA; ctx.stroke(); ctx.save(); ctx.translate(0, -th * 0.18); ctx.lineWidth = th * 0.3; ctx.strokeStyle = SOFT; ctx.stroke(); ctx.restore();
      if (pull > 0.97 && st === '1' && (r.a.ground !== r.b.ground)) { const x = (A.x + B.x) / 2, y = (A.y + B.y) / 2, a = Math.atan2(B.y - A.y, B.x - A.x); at(x, y, c => { c.beginPath(); for (const d of [-1, 1]) { c.moveTo(-5, d * 9); c.lineTo(-8, d * 14); c.moveTo(5, d * 9); c.lineTo(8, d * 14); } c.lineWidth = 3; c.strokeStyle = '#fff'; c.lineCap = 'round'; c.stroke(); }, a); } // strekker seg
    }
  }

  // ---------- det som glir mykt ----------
  const soft = new Map(); function glide(key, to) { const a = soft.get(key), n = a === undefined ? to : a + (to - a) * (1 - Math.exp(-dt * 11)); soft.set(key, n); return n; }

  // ---------- doningen ----------
  const rides = new Map(), riders = new Set();
  function roll(o) { let q = rides.get(o.id); if (!q) rides.set(o.id, q = { x: o.x, a: 0, v: 0 }); const d = o.x - q.x; if (Math.abs(d) < 60) { q.a += d / (o.w / 2); if (dt) q.v += (d / dt - q.v) * 0.15; } else q.v = 0; q.x = o.x; return q; }
  const aboard = o => v.players.filter(p => !p.done && p.job !== undefined && (o.st === 2 || o.st === 1) && p.x > o.x - 20 && p.x + PW < o.x + o.w + 20 && p.y > o.y - 100 && p.y < o.y + o.h + 6 && (o.st === 2 || !p.vx));
  const seats = o => { const ys = new Set(aboard(o).map(p => Math.round(p.y))); return clamp(ys.size, 1, 2); };
  function mood(o) { const f = call('velt', o.x + o.w / 2); return f < 1 ? 'svimmel' : call('dunk', o.x + o.w / 2) < 0.7 ? 'au' : call('hopp', o.x + o.w / 2) < 0.6 ? 'hopp' : o.st === 0 ? 'sover' : o.st === 3 ? 'glad' : ''; }
  function eyes(c, x, y, r, m, look) { // store malte øyne
    for (const d of [-1, 1]) {
      const X = x + d * r * 1.75;
      if (m === 'sover' || m === 'glad') { c.beginPath(); c.arc(X, y + (m === 'glad' ? r * 0.4 : -r * 0.1), r * 0.7, m === 'glad' ? Math.PI * 1.1 : 0.1 * Math.PI, m === 'glad' ? Math.PI * 1.9 : 0.9 * Math.PI); ink(c, 4.4); continue; }
      disc(c, X, y, r, '#fff', 3.8);
      if (m === 'svimmel') { c.beginPath(); for (let i = 0; i < 22; i++) { const a = i * 0.62, q = i / 22 * r * 0.72; c.lineTo(X + Math.cos(a) * q, y + Math.sin(a) * q); } ink(c, 2.6); } else if (m === 'au') { c.beginPath(); c.moveTo(X - d * r * 0.5, y - r * 0.45); c.lineTo(X + d * r * 0.35, y); c.lineTo(X - d * r * 0.5, y + r * 0.45); ink(c, 3.6); }
      else { disc(c, X + look * r * 0.38, y + (m === 'hopp' ? -r * 0.35 : r * 0.08), r * 0.46, IN); disc(c, X + look * r * 0.38 - r * 0.14, y - r * 0.14 + (m === 'hopp' ? -r * 0.35 : 0), r * 0.14, '#fff'); }
      c.beginPath(); c.moveTo(X - r * 1.05, y - r * (d < 0 ? 1.15 : 1.6)); c.quadraticCurveTo(X, y - r * 2, X + r * 1.05, y - r * (d < 0 ? 1.6 : 1.15)); c.lineCap = 'round'; ink(c, 6.4);
    }
  }
  const squash = o => { const x = o.x + o.w / 2, b = call('bom', x), h = call('hopp', x); return still ? 1 : b < 0.4 ? 1 - 0.12 * Math.sin(b / 0.4 * Math.PI) * (1 - b) : h < 0.35 ? 1 + 0.07 * Math.sin(h / 0.35 * Math.PI) : 1; };
  function rideBack(o) {
    const q = roll(o), x = o.x + o.w / 2, y = o.y + o.h / 2, R = o.w / 2; if (!def(o).inside) return;
    shine(x, y, R * 1.35, 0.45); disc(ctx, x, y, R - 3, '#FFEFC9'); const rows = seats(o); q.rows = rows;
    ctx.save(); ctx.beginPath(); ctx.arc(x, y, R - 4, 0, T); ctx.clip(); ctx.fillStyle = '#F7D597'; ctx.fillRect(x - R, y, R * 2, R); for (let r = 0; r < rows; r++) { const yy = y + rows * 20 - r * 40; ctx.fillStyle = '#B06A43'; ctx.fillRect(x - R, yy - 1, R * 2, 6); ctx.fillStyle = IN; ctx.fillRect(x - R, yy + 4, R * 2, 2.6); } ctx.restore();
  }
  function rideFront(o) {
    const q = roll(o), x = o.x + o.w / 2, y = o.y + o.h / 2, R = o.w / 2, m = mood(o), look = clamp(o.lean / 60, -1, 1), u = call('velt', x), wob = m === 'svimmel' && !still ? Math.sin(u * 16) * 0.25 * (1 - u) : clamp(q.v / 2600, -0.09, 0.09);
    if (def(o).inside) {
      const rows = q.rows || 1, hi = -(rows * 20 + 17), lo = rows * 20 + 6;
      const s = pic(`ball${R}r${rows}${m}l${Math.round(look * 2)}`, 2 * R, 2 * R, c => {
        c.translate(R, R); const cap = (a, b) => { c.beginPath(); c.rect(-R - 9, a, 2 * R + 18, b - a); c.clip(); }, circle = () => { c.beginPath(); c.arc(0, 0, R - 3, 0, T); };
        c.save(); cap(-R - 9, hi); circle(); c.fillStyle = '#E0423A'; c.fill(); c.fillStyle = '#F2685C'; c.beginPath(); c.ellipse(-R * 0.42, -R * 0.74, R * 0.3, R * 0.09, -0.62, 0, T); c.fill(); circle(); c.clip(); c.beginPath(); c.moveTo(-R, hi); c.lineTo(R, hi); ink(c, 7); c.restore();
        c.save(); cap(lo, R + 9); circle(); c.fillStyle = '#E0423A'; c.fill(); c.clip(); c.fillStyle = '#C22F33'; c.beginPath(); c.ellipse(0, R + 4, R, R * 0.34, 0, 0, T); c.fill(); c.strokeStyle = '#FFCB57'; c.lineWidth = 5; for (const d of [-1, 1]) { c.beginPath(); c.arc(d * R * 0.62, R * 0.98, R * 0.3, 0, T); c.stroke(); c.beginPath(); c.arc(d * R * 0.62, R * 0.98, R * 0.17, 0, T); c.stroke(); } c.beginPath(); c.moveTo(-R, lo); c.lineTo(R, lo); ink(c, 7); c.restore();
        symbol(c, 0, 0, mix(lo, R, 0.52), Math.min(17, (R - lo) * 0.34), YE, 2.6); eyes(c, 0, mix(-R, hi, rows > 1 ? 0.7 : 0.62), rows > 1 ? 12.5 : 16, m, look);
      }, 6);
      const sq = squash(o); ctx.save(); ctx.translate(x, y + R); ctx.scale(2 - sq, sq); ctx.translate(0, -R); ctx.rotate(wob); put(s, -R, -R); ctx.restore();
      // Kanten ruller, resten står: slik ser man farten
      ctx.save(); ctx.translate(x, y + R); ctx.scale(2 - sq, sq); ctx.translate(0, -R); ctx.beginPath(); ctx.arc(0, 0, R - 5, 0, T); ink(ctx, 15); ctx.lineWidth = 8.5; ctx.strokeStyle = '#B5282E'; ctx.stroke(); ctx.lineCap = 'round'; ctx.setLineDash([0.1, (R - 5) * T / 18 - 0.1]); ctx.lineDashOffset = -q.a * (R - 5); ctx.lineWidth = 6.5; ctx.strokeStyle = '#FFD368'; ctx.stroke(); ctx.setLineDash([]);
      ctx.beginPath(); ctx.arc(0, 0, R - 17, -2.7, -2.2); ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.stroke(); ctx.restore();
      if (Math.abs(q.v) > 60 && o.on && !still && Math.random() < dt * Math.abs(q.v) / 9) emit(1, () => ({ x: x - Math.sign(q.v) * rnd(10, R * 0.6), y: o.y + o.h - 2, vx: -Math.sign(q.v) * rnd(10, 70), vy: rnd(-90, -20), r: rnd(3, 6), max: 0.45, c: '#F6F1FF' }));
      return;
    }
    const h = Math.max(o.h, 30), s = pic(`baat${o.w}x${h}${m}l${Math.round(look * 2)}`, o.w + 60, h + 44, c => { // båt med øyne i baugen, så den finner veien
      c.translate(30, 40); const w = o.w, hull = () => { c.beginPath(); c.moveTo(-26, -24); c.quadraticCurveTo(-14, -2, 6, 1); c.lineTo(w - 6, 1); c.quadraticCurveTo(w + 14, -4, w + 24, -34); c.quadraticCurveTo(w + 34, 2, w - 8, h - 4); c.quadraticCurveTo(w - 16, h + 2, w - 30, h + 2); c.lineTo(28, h + 2); c.quadraticCurveTo(-14, h, -26, -24); c.closePath(); };
      hull(); fill(c, '#D8453C', 5); c.save(); hull(); c.clip(); c.fillStyle = '#FFFDF4'; c.fillRect(-40, 9, w + 90, 8); c.fillStyle = '#FFCB57'; c.fillRect(-40, 17, w + 90, 4.5); c.fillStyle = '#A92E36'; c.fillRect(-40, h - 8, w + 90, 14); c.restore(); hull(); ink(c, 5);
      const e = (x, y, r) => { disc(c, x, y, r, '#fff', 3.4); if (m === 'sover') { c.beginPath(); c.moveTo(x - r, y); c.lineTo(x + r, y); ink(c, 3.4); } else disc(c, x + look * 3 + 1, y, r * 0.5, IN); }; e(w - 6, h * 0.42, 9);
      c.beginPath(); c.moveTo(-26, -24); c.lineTo(-26, -34); ink(c, 5); disc(c, -26, -30, 7, '#FFCB57', 3.4);
    }, 6);
    at(x, o.y + h, () => put(s, -o.w / 2 - 30, -h - 40), clamp(q.v / 4200, -0.05, 0.05) + (still ? 0 : Math.sin(t * 2) * 0.012), 2 - squash(o), squash(o)); shine(o.x - 26, o.y - 30, 34, 0.6);
  }
  function rideCall(o) { // før avgang: hvem mangler?
    const x = o.x + o.w / 2, y = o.y - (def(o).inside ? 12 : 104); if (o.st < 2 && call('velt', x) > 1.2) { badge(o.have || 0, o.need || 1, sc, x, y - 34); word(o.st ? 'Vent på resten!' : 'Alle inn!', x, y - 40, true, '', 1.25); } else if (o.st === 3 && t - since(o).at < 2) word('Framme!', x, y, true, '', 1.4); else if (call('velt', x) < 1.2) word('Oi oi oi!', x, y, false, RD, 1.4);
  }
  // Hvem gjør hva? En rad over doningen: hver jobb med ansiktene til dem som har den. Trykker de, lyser de opp.
  function crewBoard(o, top) {
    const vote = o.mode === 'vote', all = v.players.filter(p => !p.done && p.job !== undefined); if (!all.length) return; const S = clamp(Math.min(H / 420, W / 760), 0.9, 1.5), res = dpr * S;
    const groups = vote ? [['left', all.filter(p => p.act && p.face < 0)], ['', all.filter(p => !p.act)], ['right', all.filter(p => p.act && p.face >= 0)]].filter(g => g[0] || g[1].length) : JOBS.map(j => [j, all.filter(p => (p.job || '').split(' ').includes(j))]).filter(g => g[1].length);
    const D = 27, gap = all.length > 6 ? 17 : 21, wide = ([j, l]) => (j ? 30 : 0) + (l.length ? D + (l.length - 1) * gap : vote ? 12 : 0) + 10, total = groups.reduce((a, g) => a + wide(g) + 7, -7) * S;
    const X = (o.x + o.w / 2 - cam.x) * z + W / 2, Y = ((def(o).inside ? o.y : o.y - 96) - cam.y) * z + H / 2; let x = clamp(X - total / 2, 8, Math.max(8, W - 8 - total)); const y = Math.max(H < 520 ? 58 : 76, top ? top + 6 : 0, Y - 46 * S), h = 34 * S;
    for (const g of groups) {
      const [j, list] = g, w = wide(g) * S, busy = list.some(p => p.act), col = j ? JOB[j][0] : '#6D6286';
      rr(ctx, x, y, w, h, h / 2, busy && j ? '#FFE9A6' : 'rgba(255,253,244,.94)', 3, busy && j ? IN : col); let q = x + 5 * S;
      if (j) { const s = jobMark(j, 13, busy, res); at(q + 13 * S, y + h / 2, () => put(s, -13, -13), 0, S * (busy && !still ? 1.12 + 0.05 * Math.sin(t * 12) : 1)); q += 30 * S; }
      for (const p of list) { const s = mug(p.char, 13, p.id === meId ? 'min' : 'annen', res); at(q + 13 * S, y + h / 2 - (p.act && !still ? 3 * S : 0), () => put(s, -13, -13), 0, S * (p.act ? 1.1 : 0.96)); q += gap * S; }
      x += w + 7 * S;
    }
    if (vote && o.have > 0 && o.need > 1) { const s = tag(`Hopp! ${o.have}/${o.need}`, false, GN); ctx.drawImage(s.cv, X - s.w * 0.6, y + h + 4, s.w * 1.2, s.h * 1.2); }
  }
  // «Du styrer: HØYRE», stort og nederst, der tomlene er
  const job = { now: '', at: -9 };
  function myJob(o, inset) {
    const me = person(meId); if (!me || me.done || me.job === undefined) return; const vote = o.mode === 'vote', key = vote ? 'alle' : me.job; if (!key) return; if (key !== job.now) { job.now = key; job.at = t; }
    const u = t - job.at, S = clamp(Math.min(H / 420, W / 760), 0.92, 1.6), list = vote ? ['left', 'jump', 'right'] : JOBS.filter(j => key.split(' ').includes(j)), one = list.length === 1, res = dpr * S;
    const say = vote ? 'Alle styrer!' : one ? JOB[list[0]][1] : 'ALT!', small = vote ? 'Flest bestemmer' : o.v > 0 ? `Ny jobb om ${o.v}` : 'Du styrer:', low = !vote && o.v > 0;
    const s = pic(`styrer${say}${small}${low ? 1 : 0}`, 238, 54, (c, w, h) => { c.beginPath(); c.roundRect(2, 2, w - 4, h - 4, 25); fill(c, low ? '#FFD9D2' : YE, 4); const x = 56 + (one ? 0 : 40) + (w - 66 - (one ? 0 : 40)) / 2; c.font = `900 26px ${FONT}`; text(c, small, x, 16, 14, low ? '#B3221F' : IN); text(c, say, x, 36, say.length > 9 ? 21 : 25); }, 4, res);
    let w = 238 * S, h = 54 * S, x = W / 2 - w / 2, y = H - h - 14; const touch = inset >= 40;
    if (touch) { const { a, b, y: low } = pads(), L = 34 + a * 2, R = W - 30 - b; if (R - L > w + 10) x = (L + R) / 2 - w / 2; else y = low - Math.max(a, b) - h - 14; y = Math.min(y, H - h - 10); } else y -= 62;
    const pop = u < 0.5 && !still ? 0.6 + 0.4 * back(u / 0.4) : low && !still ? 1 + 0.03 * Math.sin(t * 14) : 1;
    at(x + w / 2, y + h / 2, c => {
      if (u < 1.2 && !still && job.at > 0) { c.globalAlpha = clamp(1.2 - u, 0, 1) * 0.8; c.beginPath(); c.roundRect(-119 - u * 26, -27 - u * 22, 238 + u * 52, 54 + u * 44, 30 + u * 20); c.lineWidth = 6; c.strokeStyle = '#fff'; c.stroke(); c.globalAlpha = 1; }
      put(s, -119, -27); list.forEach((j, i) => { const on = me.act && (one || (j === 'left' ? me.face < 0 : j === 'right' ? me.face > 0 : false)), r = one ? 21 : 15, m = jobMark(j, r, on, res); const X = one ? -90 : -100 + i * 27; at(X, 0, () => put(m, -r, -r), 0, on ? 1.12 : 1); });
    }, 0, pop * S);
    if (u < 1.4 && job.at > 1 && o.st === 2 && call('bytt', o.x + o.w / 2) < 2) { const s = tag('BYTTE!', false, RD), k = 1.5 * S; ctx.drawImage(s.cv, x + w / 2 - s.w * k / 2, y - s.h * k - 6 - Math.sin(clamp(u * 3, 0, 1) * Math.PI) * 8, s.w * k, s.h * k); }
  }

  // ---------- tromma ----------
  function drawDrum(o) {
    const x = o.x + o.w / 2, hitU = call('taiko', x), miss = call('glipp', x), sq = hitU < 0.35 && !still ? 1 - 0.22 * Math.sin(hitU / 0.35 * Math.PI) : 1, hot = o.st === 2, done = o.st === 3, d = def(o);
    if (hot || hitU < 0.4) shine(x, o.y + 10, o.w * 0.62, hot ? 0.8 : 0.8 * (1 - hitU / 0.4));
    const s = pic(`tromme${o.w}x${o.h}${hot ? 1 : done ? 2 : 0}`, o.w, o.h, (c, w, h) => {
      const body = () => { c.beginPath(); c.moveTo(10, 5); c.lineTo(w - 10, 5); c.quadraticCurveTo(w + 5, h * 0.55, w - 12, h); c.lineTo(12, h); c.quadraticCurveTo(-5, h * 0.55, 10, 5); c.closePath(); };
      body(); fill(c, '#A8343C', 4.6); c.save(); body(); c.clip(); c.fillStyle = '#C5484A'; c.fillRect(0, 12, w, 9); c.fillStyle = '#7E2631'; c.fillRect(0, h - 8, w, 9); c.restore(); body(); ink(c, 4.6);
      c.beginPath(); c.roundRect(2, -1, w - 4, 11, 5); fill(c, hot ? '#FFF1A8' : done ? '#CFEBD2' : '#FFF6E0', 4); for (let i = 0; i < Math.round(w / 22); i++) disc(c, 15 + i * (w - 30) / (Math.round(w / 22) - 1), 15.5, 3, '#FFD368', 1.8); // skinn og nagler
      const m = Math.max(1, Math.round(w / 150)); for (let j = 0; j < m; j++) { const X = w * (j + 0.5) / m, Y = h * 0.66; disc(c, X, Y, 11.5, '#FFF6E0', 3); for (let i = 0; i < 3; i++) { const a = i / 3 * T; c.beginPath(); c.arc(X + Math.cos(a) * 4, Y + Math.sin(a) * 4, 3.4, a - 0.6, a + 2.6); c.lineWidth = 2.8; c.strokeStyle = done ? GN : RD; c.stroke(); } }
    }, 6);
    at(x, o.y + o.h, () => put(s, -o.w / 2, -o.h), miss < 0.5 && !still ? Math.sin(miss * 40) * 0.02 * (0.5 - miss) * 2 : 0, 2 - sq, sq);
    if (d.times > 1 && d.times < 9 && !done) for (let i = 0; i < d.times; i++) { const X = o.x + o.w - 16 - (d.times - 1 - i) * 21, on = i < o.n; disc(ctx, X, o.y + o.h - 11, 8, on ? GN : '#FFF6E0', 3); if (on) { ctx.beginPath(); ctx.moveTo(X - 4, o.y + o.h - 11); ctx.lineTo(X - 1, o.y + o.h - 8); ctx.lineTo(X + 4, o.y + o.h - 14.5); ctx.lineWidth = 2.6; ctx.strokeStyle = '#fff'; ctx.stroke(); } }
  }
  function drumCount(o) { // ringen krymper inn til kanten, og akkurat da er det NÅ
    const x = o.x + o.w / 2, y = o.y - 138, q = since(o, 'v'), n = since(o), miss = call('glipp', x), hit = call('taiko', x);
    if (o.st === 3) { if (t - n.at < 1.4) word('Der satt den!', x, o.y - 92, true, '', 1.5); return; }
    if (miss < 0.9 && miss < hit) { word(['Nesten!', 'Ikke helt!', 'En gang til!'][Math.floor(hash(Math.round((t - miss) * 3)) * 3)], x, o.y - 100, false, '#7A56C8', 1.5); return; }
    if (hit < 0.6) { word('DON!', x, o.y - 100 - hit * 30, true, '', 2); return; }
    if (o.st === 2) {
      const k = still ? 1.1 : back((t - n.at) / 0.12) * (1.08 + 0.05 * Math.sin(t * 24)), s = pic('naa', 150, 120, c => { c.translate(75, 60); c.beginPath(); for (let i = 0; i < 28; i++) { const a = i / 28 * T, r = i % 2 ? 0.8 : 1; c.lineTo(Math.cos(a) * 72 * r, Math.sin(a) * 56 * r); } c.closePath(); fill(c, YE, 5.5); c.font = `900 44px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = 11; c.strokeStyle = IN; c.strokeText('HOPP!', 0, 2, 122); c.fillStyle = '#fff'; c.fillText('HOPP!', 0, 2, 122); }, 6);
      at(x, y, () => put(s, -75, -60), 0, k); marks.push([x - 75, y - 60, 150, 120]); if (o.need > 1) badge(o.have || 0, o.need, sc, x, y + 58); return;
    }
    if (o.v > 0) {
      const beat = 0.7, u = clamp((3 - o.v + clamp((t - q.at) / beat, 0, 1)) / 3, 0, 1), R = mix(104, 35, u), c = ctx, col = ['', RD, '#F58A2C', TE][o.v] || TE; disc(c, x, y, 35, CR, 5.5);
      c.beginPath(); c.arc(x, y, R, 0, T); ink(c, 11); c.lineWidth = 5.5; c.strokeStyle = col; c.stroke(); const s = pic('tall' + o.v, 60, 60, c => text(c, String(o.v), 30, 33, 50, col)), p = still ? 1 : 1 + 0.35 * (1 - clamp((t - q.at) / 0.2, 0, 1)); at(x, y, () => put(s, -30, -30), 0, p); marks.push([x - 40, y - 40, 80, 80]); return;
    }
    if (o.st === 1 || o.need > 1) { badge(o.have || 0, o.need || 1, sc, x, o.y - 118); if (o.st === 1 && o.have < o.need) word('Alle opp på tromma!', x, o.y - 124, true, '', 1.2); else if (o.st === 1) word(o.need > 1 ? 'Gjør dere klare …' : 'Gjør deg klar …', x, o.y - 124, true, '', 1.2); }
  }

  // ---------- fyrverkeriet ----------
  const fires = [], sky = { on: 0, next: 0, n: 0, flash: 0 };
  const fire = (x, y, r, c, kind = 'peon', max = 1.7) => { fires.push({ x, y, r, c, kind, t, max, s: hash(x + y) * T }); if (fires.length > 16) fires.shift(); };
  const PARTY = [YE, PK, '#8FE0E0', '#C9A7F5', '#FF6A56', '#B6E67C', '#FFF1D6'];
  function drawFires() {
    if (!fires.length) return; ctx.lineCap = 'round';
    for (let i = fires.length - 1; i >= 0; i--) {
      const f = fires[i], u = (t - f.t) / f.max; if (u >= 1 || u < 0) { fires.splice(i, 1); continue; }
      const e = 1 - (1 - Math.min(1, u * 1.6)) ** 3, drop = u * u * f.r * (f.kind === 'pil' ? 0.8 : 0.28), a = Math.min(1, (1 - u) * 2);
      const ray = (m, q, col, w, tail) => { ctx.beginPath(); for (let j = 0; j < m; j++) { const b = f.s + j / m * T, r1 = f.r * q * e * (0.9 + 0.1 * hash(j + f.x)), r0 = r1 * tail; ctx.moveTo(f.x + Math.cos(b) * r0, f.y + Math.sin(b) * r0 + drop * tail * tail); ctx.lineTo(f.x + Math.cos(b) * r1, f.y + Math.sin(b) * r1 + drop); } ctx.lineWidth = w; ctx.strokeStyle = col; ctx.stroke(); };
      ctx.globalAlpha = a;
      if (f.kind === 'hjerte' || f.kind === 'stjerne') { const m = 30; ctx.beginPath(); for (let j = 0; j < m; j++) { const b = j / m * T; let X, Y; if (f.kind === 'hjerte') { X = 16 * Math.sin(b) ** 3 / 17; Y = -(13 * Math.cos(b) - 5 * Math.cos(2 * b) - 2 * Math.cos(3 * b) - Math.cos(4 * b)) / 17; } else { const w = 5 / T * b % 1, q = 1 - 0.55 * (w < 0.5 ? w * 2 : 2 - w * 2); X = Math.cos(b - T / 4) * q; Y = Math.sin(b - T / 4) * q; } X = f.x + X * f.r * e; Y = f.y + Y * f.r * e + drop; ctx.moveTo(X, Y); ctx.lineTo(X + 0.1, Y); } ctx.lineWidth = 9 * (1 - u * 0.6); ctx.strokeStyle = f.c; ctx.stroke(); ctx.lineWidth = 4 * (1 - u); ctx.strokeStyle = '#fff'; ctx.stroke(); }
      else if (f.kind === 'pil') ray(22, 1, '#FFD98A', 3.6, 0.35 + u * 0.4); else { ray(20, 1, f.c, 5, 0.62 + u * 0.3); ray(13, 0.6, '#FFF6DC', 3.6, 0.55 + u * 0.35); if (u < 0.5) ray(20, 1.02, '#fff', 6, 0.985); }
    }
    ctx.globalAlpha = 1;
  }
  function drawShow(o) { // oppskytingsplassen: ett rør til hver
    const n = Math.min(10, v.players.length), y = o.y + o.h, w = Math.min(o.w - 40, n * 62), x0 = o.x + o.w / 2 - w / 2;
    for (let i = 0; i < n; i++) { const p = v.players[i], x = x0 + (i + 0.5) * w / n; put(pic(`ror${p.char}`, 36, 66, c => { c.beginPath(); c.roundRect(4, 8, 28, 62, 4); fill(c, ['#D8453C', '#3F8FBF', '#E7A23A', '#7A56C8'][i % 4], 4); c.fillStyle = '#FFF6E0'; c.fillRect(6, 30, 24, 26); c.beginPath(); c.moveTo(6, 30); c.lineTo(30, 30); c.moveTo(6, 56); c.lineTo(30, 56); ink(c, 2.6); snack(c, p.char, 18, 43, 11); disc(c, 18, 9, 14, '#4A2A3C', 3.6, 4.5); }, 4), x - 18, y - 66); }
    if (o.st !== 2 && !def(o).by) { const x = o.x + o.w / 2; badge(o.have || 0, o.need || 1, sc, x, y - 156); word('Alle hit!', x, y - 162 - (still ? 0 : Math.abs(Math.sin(t * 4)) * 5), true, '', 1.4); }
  }
  function ground() { // hvor langt ned på skjermen man ser bakgrunnen, når bakken er tett fra kant til kant
    let x = cam.x - W / 2 / z, y = -1e9; const x1 = cam.x + W / 2 / z, y1 = Math.min(v.height, cam.y + H / 2 / z) - 1; // utenfor brettet fortsetter bakken, se prepTerrain i render.js
    const S = v.solids.filter(s => s.kind !== 'choco' && s.kind !== 'thin' && s.y + s.h >= y1 && s.y < y1).map(s => [s.x <= 0 ? -1400 : s.x, s.x + s.w >= v.width ? v.width + 1400 : s.x + s.w, s.y]).sort((a, b) => a[0] - b[0]);
    for (const [a, b, top] of S) { if (b <= x || a >= x1) continue; if (a > x + 0.5) return H; x = Math.max(x, b); y = Math.max(y, top); }
    return x >= x1 ? Math.ceil((y + 14 - cam.y) * z + H / 2) : H;
  }
  const showing = () => { for (const o of v.objects) if (o.type === 'show') return o.st >= 2 ? o : null; return null; };
  function skyShow() { // når alle er oppe: smell på smell, og papirlykter som stiger
    const o = showing(); if (!o || still) return; const up = v.players.filter(p => p.fly === 3), all = up.length === v.players.length; if (!up.length) return;
    if (all && !sky.on) sky.on = t;
    if (t > sky.next || sky.next - t > 5) {
      sky.next = t + (all ? 0.3 : 0.7); const j = sky.n++, w = W / z, h = H / z, p = up[j % up.length], col = (CHARS[p.char] || CHARS[8]).color === '#FFFFFF' ? '#FFF1D6' : (CHARS[p.char] || CHARS[8]).color;
      if (all) fire(cam.x + (hash(j * 3) - 0.5) * w * 0.92, cam.y - h * (0.08 + 0.3 * hash(j * 3 + 1)), rnd(110, 210), j % 2 ? col : PARTY[j % PARTY.length], ['peon', 'pil', 'peon', 'stjerne', 'peon', 'hjerte'][j % 6], 1.9); else fire(p.x + 18 + rnd(-70, 70), p.y + rnd(-50, 40), rnd(60, 100), col);
    }
  }
  function wishes() { // små papirlykter som stiger, i skjermpiksler
    if (!sky.on || still) return; const u = t - sky.on, s = pic('onske', 20, 26, c => { c.beginPath(); c.moveTo(3, 6); c.quadraticCurveTo(10, -2, 17, 6); c.lineTo(15, 23); c.lineTo(5, 23); c.closePath(); c.fillStyle = '#FFC261'; c.fill(); c.fillStyle = '#FFE9A8'; c.beginPath(); c.ellipse(10, 18, 4.5, 6, 0, 0, T); c.fill(); }, 2, dpr);
    for (let i = 0; i < 26; i++) { const q = hash(i + 4), y = H + 40 - (u - q * 3.4) * (34 + q * 40) * H / 400; if (y > H + 30) continue; const Y = ((y + 40) % (H + 80) + H + 80) % (H + 80) - 40, k = 0.6 + hash(i + 11) * 0.8; at(hash(i) * W + Math.sin(t * 0.7 + i * 2) * 16, Y, () => put(s, -10, -13), Math.sin(t + i) * 0.1, k); }
  }
  function nightfall() { // litt mørkere himmel når det smeller, så fargene lyser
    const o = showing(), a = glide('natt', o ? 0.42 : 0); if (a > 0.02) { ctx.globalAlpha = a; ctx.fillStyle = '#170F52'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
    const f = call('smell', cam.x); if (f < 0.25 && !still) { ctx.globalAlpha = 0.09 * (1 - f / 0.25); ctx.fillStyle = '#FFF1C9'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
  }

  // ---------- spillerne ----------
  const seen = new Map();
  function player(p, x, y, w, h, q, paint) {
    let s = seen.get(p.id); if (!s) seen.set(p.id, s = { w: p.w || PW, from: p.w || PW, at: -9, fly: p.fly || 0, flyAt: -9 });
    if (p.w && Math.abs(p.w - s.to) > 4 || s.to === undefined) { if (s.to !== undefined) { s.from = s.now || s.to; s.at = t; } s.to = p.w || PW; }
    const big = p.w ? mix(s.from, s.to, still ? 1 : back((t - s.at) / 0.32)) / (p.w || PW) : 1; s.now = big * (p.w || PW);
    if ((p.fly || 0) !== s.fly) { s.fly = p.fly || 0; s.flyAt = t; }
    if (p.fly === 3) return star(p, x + w / 2, y + h / 2, t - s.flyAt, s);
    if (p.fly === 1 && !still) { x += Math.sin(t * 60) * 1.4; if (Math.random() < dt * 20) emit(1, () => ({ x: x + w / 2 + rnd(-6, 6), y: y + h, vx: rnd(-60, 60), vy: rnd(-120, -40), g: 300, r: rnd(2, 3.4), c: YE, max: 0.35 })); }
    if (p.fly === 2) { // på vei opp, med rakett på ryggen
      at(x + w / 2, y + h, () => put(pic('rakett', 26, 54, c => { c.beginPath(); c.moveTo(5, 14); c.lineTo(13, 0); c.lineTo(21, 14); c.closePath(); fill(c, RD, 3.4); c.beginPath(); c.roundRect(6, 13, 14, 26, 2); fill(c, '#FFF6E0', 3.4); c.fillStyle = TE; c.fillRect(8, 20, 10, 5); c.fillRect(8, 30, 10, 5); c.beginPath(); c.moveTo(13, 39); c.lineTo(13, 54); ink(c, 3.4); }, 4), -13, -26)); const f = 12 + (still ? 0 : Math.sin(t * 70) * 5);
      ctx.beginPath(); ctx.moveTo(x + w / 2 - 7, y + h + 13); ctx.quadraticCurveTo(x + w / 2, y + h + 14 + f * 2.4, x + w / 2 + 7, y + h + 13); fill(ctx, '#FFB02E', 3);
      if (!still) emit(2, i => ({ x: x + w / 2 + rnd(-4, 4), y: y + h + 22, vx: rnd(-40, 40), vy: rnd(40, 160), g: 200, r: rnd(2.5, 5), c: [YE, '#fff', '#FF8A5C'][i], max: 0.55, k: i }));
      paint({ air: true }); return;
    }
    if (big !== 1) { const W2 = w * big, H2 = h * big; x += (w - W2) / 2; y += h - H2; w = W2; h = H2; }
    if (p.w && p.w < 30) { x -= 1.5; w += 3; y -= 3; h += 3; } // bitteliten: litt romslig tegnet, så den er til å se
    if (p.grow && !still) x += Math.sin(t * 44) * 1.3; // har spist, men det er for trangt til å vokse
    paint(p.nap ? { t: 26.05 - (p.char * 0.7 % 2.6) } : p.w > 50 && !still ? { squash: q.sq * (1 + Math.sin(t * 3) * 0.012) } : undefined, x, y, w, h);
    if (p.nap) for (let i = 0; i < 2; i++) { const u = still ? 0.4 + i * 0.3 : (t * 0.5 + i * 0.5 + p.char * 0.3) % 1; ctx.globalAlpha = Math.sin(u * Math.PI); at(x + w * 0.8 + u * 14, y - 2 - u * 22, () => put(pic('z', 18, 18, c => { c.font = `900 17px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 5; c.strokeStyle = IN; c.strokeText('z', 9, 9); c.fillStyle = '#fff'; c.fillText('z', 9, 9); }, 3), -9, -9), 0, 0.8 + u * 0.6); ctx.globalAlpha = 1; }
  }
  function star(p, x, y, u, s) { // snacksen er blitt til et stjerneskudd: stor, med stråler i sin egen farge
    const f = (CHARS[p.char] || CHARS[8]).color, col = f === '#FFFFFF' ? '#FFE9B0' : f, me = p.id === meId, k = still ? 1 : back(u / 0.5), bob = still ? 0 : Math.sin(t * 2 + p.char) * 4; y += bob; shine(x, y, 92 * k, 0.8);
    at(x, y, () => put(pic(`sol${p.char}${me ? 1 : 0}`, 148, 148, c => { c.translate(74, 74); c.beginPath(); for (let i = 0; i < 36; i++) { const a = i / 36 * T, r = i % 2 ? 47 : i % 4 ? 60 : 70; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); fill(c, col, 4.5); disc(c, 0, 0, 44, me ? YE : '#FFFDF4', 3.6); if (me) disc(c, 0, 0, 38, '#FFFDF4', 2.6); }, 5), -74, -74), still ? 0 : t * 0.25 + p.char, k * (still ? 1 : 1 + 0.03 * Math.sin(t * 6 + p.char)));
    const r = Math.max(3, 33 * k); drawChar(ctx, p.char, x - r * 0.9, y - r * 0.92, r * 1.8, r * 2, { t: t + p.char * 0.37, face: 0, air: Math.sin(t * 2 + p.char) > 0 });
    ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = i / 6 * T - t * 0.5 + p.char, q = (74 + 8 * Math.sin(t * 5 + i * 2)) * k, X = x + Math.cos(a) * q, Y = y + Math.sin(a) * q, d = 5.5; ctx.moveTo(X, Y - d); ctx.lineTo(X + 1.6, Y - 1.6); ctx.lineTo(X + d, Y); ctx.lineTo(X + 1.6, Y + 1.6); ctx.lineTo(X, Y + d); ctx.lineTo(X - 1.6, Y + 1.6); ctx.lineTo(X - d, Y); ctx.lineTo(X - 1.6, Y - 1.6); ctx.closePath(); } ctx.fillStyle = '#fff'; ctx.fill();
  }
  function drawLantern(o) { // den store lykta. Den som bærer den, holder den i en pinne
    const p = owner(o), x = o.x + o.w / 2 + (p ? (p.face || 1) * 7 : 0), y = o.y + o.h / 2 - (p ? 13 : 0), free = !p;
    if (p) { const px = p.x + (p.w || PW) / 2, py = p.y + (p.h || PH) * 0.6; ctx.beginPath(); ctx.moveTo(px, py); ctx.quadraticCurveTo(px, y - 34, x, y - 25); ctx.lineCap = 'round'; ink(ctx, 7.5); ctx.lineWidth = 3; ctx.strokeStyle = '#C98B57'; ctx.stroke(); }
    const s = pic('storlykt', 40, 50, (c, w) => { c.beginPath(); c.roundRect(12, 0, 16, 8, 3); fill(c, '#6B3345', 3.4); c.beginPath(); c.ellipse(w / 2, 25, 18, 18.5, 0, 0, T); fill(c, '#FFC94F', 4); c.strokeStyle = '#EE9A34'; c.lineWidth = 2; c.beginPath(); for (const q of [15, 21, 29, 35]) { const r = 18 * Math.sqrt(1 - ((q - 25) / 18.5) ** 2) - 2; c.moveTo(w / 2 - r, q); c.quadraticCurveTo(w / 2, q + 3.5, w / 2 + r, q); } c.stroke(); disc(c, 14.5, 24, 2.4, IN); disc(c, 25.5, 24, 2.4, IN); c.beginPath(); c.arc(w / 2, 26, 4, 0.15 * Math.PI, 0.85 * Math.PI); ink(c, 2.4); c.beginPath(); c.roundRect(12, 41, 16, 7, 3); fill(c, '#6B3345', 3.4); }, 5);
    at(x, y - 25, () => put(s, -20, 0), sway(3, 0.1) + (p && !still ? clamp(-p.vx / 900, -0.25, 0.25) : 0)); if (free) marks.push([x - 52, o.y - 34, 104, 30]); if (free) word('Ta lykta!', x, o.y - 16 - (still ? 0 : Math.abs(Math.sin(t * 4)) * 5), true, '', 1.2);
  }

  // ---------- mørket ----------
  //
  // Et bitte lite bilde (én prikk per 8 piksler) som strekkes over skjermen: mykt av seg selv, og like billig på alle telefoner.
  // Aldri helt svart: man ser alltid omrisset av brettet, og de andre i et svakt skinn.
  let night = null, soft9 = null, hole = null;
  const SHADE = 0.76, F = 90; // hvor mørkt, og hvor bred den myke kanten er
  function drawDark() {
    const zones = plan.dark; if (!zones.length) return; const x0 = cam.x - W / 2 / z, y0 = cam.y - H / 2 / z, x1 = cam.x + W / 2 / z, y1 = cam.y + H / 2 / z;
    if (!zones.some(a => a.x - F < x1 && a.x + a.w + F > x0)) return;
    const w = Math.ceil(W / 8), h = Math.ceil(H / 8); if (!night) { night = document.createElement('canvas').getContext('2d'); }
    if (night.canvas.width !== w || night.canvas.height !== h) { night.canvas.width = w; night.canvas.height = h; }
    if (!soft9) { soft9 = document.createElement('canvas'); soft9.width = soft9.height = 48; const c = soft9.getContext('2d'), d = c.createImageData(48, 48), e = q => { q = clamp(Math.min(q + 0.5, 47.5 - q) / 16, 0, 1); return q * q * (3 - 2 * q); }; for (let i = 0; i < 48 * 48; i++) { d.data[i * 4] = 14; d.data[i * 4 + 1] = 12; d.data[i * 4 + 2] = 44; d.data[i * 4 + 3] = 255 * e(i % 48) * e(Math.floor(i / 48)); } c.putImageData(d, 0, 0); }
    if (!hole) { hole = document.createElement('canvas'); hole.width = hole.height = 64; const c = hole.getContext('2d'), g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#000'); g.addColorStop(0.62, 'rgba(0,0,0,.96)'); g.addColorStop(0.84, 'rgba(0,0,0,.5)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); }
    const c = night, m = z / 8; c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.clearRect(0, 0, w, h); c.setTransform(m, 0, 0, m, -x0 * m, -y0 * m);
    for (const a of zones) { // går sonen helt til kanten av brettet, fortsetter mørket ut av bildet
      const l = a.x <= 0 ? a.x - 900 : a.x - F / 2, r = a.x + a.w >= v.width ? a.x + a.w + 900 : a.x + a.w + F / 2, tp = a.y <= 0 ? a.y - 1500 : a.y - F / 2, b = a.y + a.h >= v.height ? a.y + a.h + 1500 : a.y + a.h + F / 2, X = [l, l + F, r - F, r], Y = [tp, tp + F, b - F, b], S = [0, 16, 32, 48];
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) if (X[i + 1] > X[i] && Y[j + 1] > Y[j]) c.drawImage(soft9, S[i], S[j], 16, 16, X[i], Y[j], X[i + 1] - X[i] + (i < 2 ? 0.6 / m : 0), Y[j + 1] - Y[j] + (j < 2 ? 0.6 / m : 0));
    }
    c.globalCompositeOperation = 'destination-out'; const cuts = [], cut = (x, y, r, a) => { cuts.push([x, y, r]); c.globalAlpha = a; c.drawImage(hole, x - r, y - r, 2 * r, 2 * r); }, warm = [];
    for (const o of v.objects) { const x = o.x + o.w / 2, y = o.y + o.h / 2; if (o.type === 'lantern') { const r = o.r * 1.12 * (still ? 1 : 1 + 0.012 * Math.sin(t * 7) + 0.008 * Math.sin(t * 17)); cut(x, y, r, 1); warm.push([x, y, r]); } else if (o.type === 'button') { const L = def(o).light; if (o.on && L) { const r = L * 1.1 * back(clamp((t - since(o, 'on').at) / 0.5, 0, 1)); cut(x, y, r, 1); warm.push([x, y, r]); } else cut(x, y - 4, o.on ? 95 : 56, o.on ? 0.9 : o.skin || o.who !== undefined ? 0.62 : 0.4); } else if (o.type === 'noren' || o.type === 'food') cut(x, y - 10, 60, 0.5); else if ((o.type === 'stone' && o.st) || o.type === 'drum') cut(x, y, o.w * 0.8, 0.45); }
    for (const p of v.players) if (!p.done) cut(p.x + 18, p.y + 16, p.id === meId ? 66 : 50, p.id === meId ? 0.62 : 0.5); // et svakt skinn, så ingen blir helt borte
    plan.lamps.forEach((q, i) => { if (i && plan.lit.has(i)) cut(q.x, q.y - 42, 86, 0.7); }); if (v.door) cut(v.door.x + 30, v.door.y + 40, v.door.open ? 130 : 70, v.door.open ? 0.95 : 0.55); if (v.key) cut(v.key.x + 14, v.key.y + 14, 60, 0.75);
    c.globalCompositeOperation = 'source-over'; for (const [x, y, r] of warm) { c.globalAlpha = 0.26; c.drawImage(halo().cv, x - r, y - r, 2 * r, 2 * r); } c.globalAlpha = 1;
    if (zones.length === 1 && warm.length) { // det varme skinnet skal også tones ut ved kanten av mørket, ellers blir det en rett strek der
      const a = zones[0], L = a.x - F / 2, E = a.x + a.w + F / 2, g = c.createLinearGradient(L, 0, E, 0), q = F / (E - L); [[0, 0], [q, 1], [1 - q, 1], [1, 0]].forEach(([u, o]) => g.addColorStop(u, `rgba(0,0,0,${o})`));
      c.globalCompositeOperation = 'destination-in'; c.fillStyle = g; c.fillRect(x0 - 99, y0 - 99, x1 - x0 + 198, y1 - y0 + 198); c.globalCompositeOperation = 'source-over';
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.imageSmoothingQuality = 'low'; ctx.globalAlpha = SHADE; ctx.fillStyle = 'rgb(14,12,44)';
    // Rute for rute: der det er helt jevnt mørkt, holder det med en flate. Bare rutene med lys i må skaleres opp
    const B = 48, deep = zones.map(a => [a.x <= 0 ? -1e9 : a.x + F / 2, a.y <= 0 ? -1e9 : a.y + F / 2, a.x + a.w >= v.width ? 1e9 : a.x + a.w - F / 2, a.y + a.h >= v.height ? 1e9 : a.y + a.h - F / 2]), near = zones.map(a => [a.x - F / 2, a.y <= 0 ? -1e9 : a.y - F / 2, a.x + a.w + F / 2, a.y + a.h >= v.height ? 1e9 : a.y + a.h + F / 2]), P = 10 / z;
    for (let Y = 0; Y < H; Y += B) {
      let from = 0, kind = 0; const wy0 = y0 + Y / z, wy1 = wy0 + B / z;
      const flush = X => { if (kind && X > from) { const wide = Math.min(X, w * 8) - from, tall = Math.min(B, h * 8 - Y); if (kind === 1) ctx.fillRect(from, Y, wide, tall); else ctx.drawImage(night.canvas, from / 8, Y / 8, wide / 8, tall / 8, from, Y, wide, tall); } from = X; };
      for (let X = 0; X < W; X += B) {
        const wx0 = x0 + X / z, wx1 = wx0 + B / z, lit = cuts.some(([x, y, r]) => x + r + P > wx0 && x - r - P < wx1 && y + r + P > wy0 && y - r - P < wy1);
        const k = !near.some(a => a[0] < wx1 && a[2] > wx0 && a[1] < wy1 && a[3] > wy0) ? 0 : !lit && deep.some(a => a[0] < wx0 - P && a[2] > wx1 + P && a[1] < wy0 - P && a[3] > wy1 + P) ? 1 : 2;
        if (k !== kind) { flush(X); kind = k; }
      }
      flush(Math.ceil(W / B) * B);
    }
    ctx.globalAlpha = 1;
  }

  // ---------- hendelser ----------
  const burst = (x, y, n, cols, speed = 220, k = 0) => emit(n, i => ({ x, y, vx: Math.cos(i / n * T + 0.3) * rnd(0.5, 1) * speed, vy: Math.sin(i / n * T + 0.3) * rnd(0.5, 1) * speed - 60, g: 480, r: rnd(3, 5.5), c: cols[i % cols.length], o: 1, max: rnd(0.4, 0.75), k: k && i % 2 }));
  const puff = (x, y, n, wide, f = '#F6F1FF') => emit(n, i => ({ x: x + (i % 2 ? 1 : -1) * rnd(4, wide), y, vx: (i % 2 ? 1 : -1) * rnd(40, 180), vy: rnd(-80, -10), r: rnd(4, 9), c: f, max: 0.5 }));
  function events() {
    for (const e of v.events || []) {
      const { x, y, type } = e, p = e.who && person(e.who), col = p ? (CHARS[p.char] || CHARS[8]).color : YE; calls.set(type, { x, t });
      if (type === 'nam') burst(x, y, 8, ['#F6C583', '#fff', PK], 170); else if (type === 'stor') { puff(x, y + 34, 10, 40); burst(x, y, 8, [YE, '#fff'], 240, 1); } else if (type === 'liten' || type === 'vanlig') burst(x, y, 9, [PK, '#fff', '#8FDCF2'], 190, 1);
      else if (type === 'knekk') { const o = v.objects.find(q => q.type === 'lid' && Math.abs(q.x + q.w / 2 - x) < 9), w = o ? o.w / 2 : 40; emit(18, i => ({ x: x + rnd(-w, w), y: y + rnd(-8, 8), vx: rnd(-150, 150), vy: rnd(-280, -40), g: 800, r: rnd(4, 9), c: i % 3 ? '#BFE6F5' : '#fff', o: 1, max: 0.9 })); }
      else if (type === 'lykta') burst(x, y, 10, [YE, '#FFF1C9'], 170, 1); else if (type === 'bytte') burst(x, y, 9, ['#fff', '#C9A7F5'], 170, 1); else if (type === 'krok') burst(x, y, 6, ['#fff', RD], 120); else if (type === 'ombord') burst(x, y + 10, 5, [col, '#fff'], 130);
      else if (type === 'avgang') burst(x, y, 14, [YE, '#fff', PK], 330, 1); else if (type === 'bytt') burst(x, y - 60, 12, [YE, '#fff'], 260, 1); else if (type === 'dunk') burst(x, y, 9, ['#fff', YE], 300, 1); else if (type === 'velt') { burst(x, y, 14, ['#8A4F2C', '#A86A3E', '#fff'], 330); } else if (type === 'framme') burst(x, y, 16, [YE, PK, '#8FDCF2'], 340, 1);
      else if (type === 'bom' || type === 'hopp') { const o = v.objects.find(q => q.type === 'ride'); puff(x, o ? o.y + o.h : y + 60, type === 'bom' ? 12 : 7, 50); } else if (type === 'plask') emit(12, () => ({ x: x + rnd(-80, 80), y: y + 40, vx: rnd(-120, 120), vy: rnd(-300, -100), g: 800, r: rnd(4, 8), c: '#8A4F2C', o: 1, max: 0.8 }));
      else if (type === 'spring') emit(8, i => ({ x: x + rnd(-20, 20), y, vx: rnd(-90, 90), vy: rnd(-260, -90), g: 500, r: rnd(2.5, 4.5), c: i % 2 ? '#FFC2CF' : '#fff', o: 1, max: 0.5 }));
      else if (type === 'taiko') { const o = v.objects.find(q => q.type === 'drum' && Math.abs(q.x + q.w / 2 - x) < 9), w = o ? o.w / 2 : 100; emit(20, i => ({ x: x + (i % 2 ? 1 : -1) * rnd(0, w), y: y - 22, vx: rnd(-90, 90), vy: rnd(-330, -120), g: 560, r: rnd(3, 6), c: [YE, '#fff', PK, '#8FE0E0'][i % 4], o: 1, max: 0.8, k: i % 2 })); }
      else if (type === 'rakett') { puff(x, y + 20, 12, 24, '#FFE9C9'); burst(x, y + 18, 8, [YE, '#FF8A5C'], 200); } else if (type === 'smell') { fire(x, y, 190, col === '#FFFFFF' ? '#FFF1D6' : col, 'peon', 2.1); fire(x, y, 120, YE, 'pil', 2.3); }
    }
  }

  // ---------- det render.js kaller ----------
  const near = (x0, x1, m = 90) => o => o.x < x1 + m && o.x + o.w > x0 - m;
  return {
    is: view => view.mock ? !!view.mock.market : !!LEVELS[view.level]?.market,
    begin(view, time, step, id) { v = view; t = time; dt = step; meId = id; still = calmly.matches; const s = size(); riders.clear(); for (const o of v.objects) if (o.type === 'ride') for (const p of aboard(o)) riders.add(p.id); W = s.W; H = s.H; dpr = s.dpr; theme = v.mock ? v.mock.theme || 0 : ((v.level % 5) + 5) % 5; readLevel(); },
    events,
    background() { street.draw(ctx, theme, cam, W, H, dpr, t, still, ground()); nightfall(); wishes(); },
    // Knappene med ansikt og vektplatene. false: en helt vanlig knapp, som render.js tegner selv
    button(o) { if (o.skin === 'lykt') return true; if (o.who !== undefined) { faceButton(o); return true; } if (def(o).weight) { plate(o); return true; } return false; },
    ready() { rezoom(); readNoodle(); },
    back(x0, x1) {
      const on = near(x0, x1); drawLamps(x0, x1);
      for (const o of v.objects) if (o.type === 'button' && o.skin === 'lykt' && on(o)) { if (o.who !== undefined) faceLamp(o); else anyLamp(o); } // foran gulvene, så ansiktet alltid synes
      for (const o of v.objects) if (o.type === 'show' && on(o)) drawShow(o); // rørene står bak tromma
      for (const o of v.objects) if (on(o)) { if (o.type === 'hook') drawHook(o); else if (o.type === 'drum') drawDrum(o); else if (o.type === 'lid') drawLid(o); else if (o.type === 'food') drawFood(o); else if (o.type === 'stone') drawStone(o); else if (o.type === 'ride') rideBack(o); else if (o.type === 'lantern') shine(o.x + o.w / 2, o.y + o.h / 2, 92, 0.8 + sway(1, 0.05)); }
      drawNoodles(x0, x1); skyShow(); drawFires();
    },
    player,
    front(x0, x1) {
      const on = near(x0, x1); for (const p of new Set(ropes.flatMap(r => [r.a, r.b]))) loop(p, true);
      for (const o of v.objects) if (on(o)) { if (o.type === 'ride') { rideFront(o); rideCall(o); } else if (o.type === 'noren') drawNoren(o); else if (o.type === 'drum') drumCount(o); }
      for (const o of v.objects) if (o.type === 'lantern') drawLantern(o);
    },
    dark: drawDark,
        over(inset, top) { // sist av alt
      ctx.setTransform(sc, 0, 0, sc, (W / 2 - cam.x * z) * dpr, (H / 2 - cam.y * z) * dpr); word.now = true; for (const [s, x, y, f, big] of mine) word(s, x, y, true, f, big); word.now = false; mine.length = said.length = 0; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      for (const o of v.objects) if (o.type === 'ride' && o.st === 2) { if (o.x < cam.x + W / 2 / z && o.x + o.w > cam.x - W / 2 / z) crewBoard(o, top); myJob(o, inset); } },
    // Kameraet skal ha med hele doningen, tallet over tromma og litt av veien framover
    frame(add, me) {
      const near = o => o.st > 0 && o.st < 3 && me && me.x > o.x - 60 && me.x < o.x + o.w + 60;
      for (const o of v.objects) {
        if (o.type === 'ride' && near(o)) { // under ballen: plass til gulvet den skal lande på, og skiltet ditt
          const f = clamp((rides.get(o.id)?.v || 0) / 260, -1, 1); add(o.x - 30 - Math.max(0, -f) * 170, o.y - 40, o.w + 60 + Math.abs(f) * 170, o.h + 40 + (def(o).inside ? 105 : 0));
        } else if (o.type === 'drum' && near(o)) add(o.x + o.w / 2 - 60, o.y - 200, 120, 200);
      }
    },
    treat(d, x, y, u) { // en fisk, en karamell eller dango i pepperkaka, som omriss
      if (u < 0.34) { d.moveTo(x + 13, y); d.ellipse(x, y, 13, 8.5, 0, 0, T); d.moveTo(x + 11, y); d.lineTo(x + 23, y - 8); d.lineTo(x + 20, y); d.lineTo(x + 23, y + 8); d.closePath(); } else if (u < 0.67) { d.moveTo(x + 9, y); d.arc(x, y, 9, 0, T); for (const q of [-1, 1]) { d.moveTo(x + q * 8, y); d.lineTo(x + q * 19, y - 7); d.lineTo(x + q * 16, y); d.lineTo(x + q * 19, y + 7); d.closePath(); } } else for (const q of [-13, 0, 13]) { d.moveTo(x + q + 6.5, y - q * 0.5); d.arc(x + q, y - q * 0.5, 6.5, 0, T); }
    },
    // Så mye plass tar figuren i bildet: [x, y, bredde, høyde]. En som lyser på himmelen, er stor
    box: p => p.fly === 3 ? [p.x - 42, p.y - 40, 120, 112] : [p.x, p.y, p.w || PW, p.h || PH],
    tagless: p => riders.has(p.id) && p.id !== meId,
  };
}
