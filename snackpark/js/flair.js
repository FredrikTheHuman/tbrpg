// Liv i spillet: ansikter, små reaksjoner, tittelen på brettet, blenden inn og dansen til slutt.
//
// Bare pynt. Ingenting her leser trykk, endrer bildet fra verten eller venter på noe. Alt regnes ut av det som alt er på
// skjermen, på hver maskin for seg, og kan slettes uten at spillet merker det.
//   createFlair     låner lerretet til render.js og kalles derfra (se nederst for hva som skjer når)
//   danceStep       den felles dansen, brukt både på lerretet og av de små bildene i ui.js
//   portraitPose    blunk, blikk og jubel for bildene på forsiden og i rommet
// Regler: verden 2 er full av feller, så her er det bare ansiktene som endrer seg. Ingen tegner noe foran veien, og
// ansiktene røper aldri noe man ikke kan se selv (falskt gulv, skjulte pigger og dørene med tenner er ikke med).
import { drawChar as drawSnack } from './sprites.js';
import { LEVELS } from './levels.js';
import { MIENER, ease, clamp, hash, sweat, zzz, FONT, IN, CR, RD, YE } from './film/kit.js';

const T = Math.PI * 2, PW = 36, PH = 40;
const calmly = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

// ---------------------------------------------------------------- ansikter

// Et vanlig, blidt ansikt som ser et sted: samme øyne og munn som i sprites.js, men flyttet.
const LOOKS = new Map();
function looking(x, y) { // x: -1..1 der 0 er rett fram, y: -1 er opp. I trinn, så de samme funksjonene brukes om igjen
  const kx = Math.round(x * 8), ky = Math.round(y * 4), key = kx * 100 + ky;
  let m = LOOKS.get(key);
  if (!m) LOOKS.set(key, m = (c, t) => { c.translate(kx / 8 * 6, ky / 4 * 5); MIENER.glad(c, t); });
  return m;
}
// Lett skremt. Større øyne og munn enn i filmene, så det synes på en figur som er 25 piksler høy.
const scared = (c) => {
  c.fillStyle = '#fff'; c.strokeStyle = IN; c.lineWidth = 4; c.lineCap = 'round';
  for (const d of [-17, 17]) { c.beginPath(); c.arc(d, -2, 10.5, 0, T); c.fill(); c.stroke(); }
  c.fillStyle = IN; for (const d of [-17, 17]) { c.beginPath(); c.arc(d, -1, 4, 0, T); c.fill(); }
  c.beginPath(); c.moveTo(-11, 17); c.quadraticCurveTo(-6, 11, 0, 17); c.quadraticCurveTo(6, 23, 11, 17); c.lineWidth = 4.4; c.stroke();
};

// ---------------------------------------------------------------- dansen

const BEAT = 0.46; // sekunder
// Alle i takt. t: felles tid, i av n: plassen i rekka. dx og dy er i kroppsbredder, rot i radianer, turn er bredden når man snurrer.
export function danceStep(t, i = 0, n = 1, still = calmly.matches) {
  const b = Math.floor(t / BEAT), f = t / BEAT - b, k = b % 16, side = b % 2 ? 1 : -1, pump = Math.sin(f * Math.PI);
  if (still) return { dx: 0, dy: 0, rot: 0, turn: 1, face: b % 4 < 2 ? -1 : 1, squash: 1, air: false, mien: MIENER.jubel };
  if (k < 4) return { dx: side * 0.16 * pump, dy: 0, rot: side * 0.17 * pump, turn: 1, face: side, squash: 1 - 0.1 * Math.abs(Math.cos(f * Math.PI)), air: false, mien: MIENER.glad };   // steg til siden
  if (k < 8) { // bølgen går gjennom rekka to ganger
    const u = ((k - 4 + f) % 2) * 1.15 - i / Math.max(1, n) * 1.1, h = u > 0 && u < 0.8 ? Math.sin(u / 0.8 * Math.PI) : 0;
    return { dx: 0, dy: -0.75 * h, rot: 0, turn: 1, face: 0, squash: h ? 1.05 : 0.95, air: h > 0.2, mien: h > 0.1 ? MIENER.jubel : MIENER.glad };
  }
  if (k < 12) { const spin = k === 11 ? Math.cos(ease.innut(f) * T) : 1; return { dx: 0, dy: -0.12 * pump, rot: k === 11 ? 0 : side * 0.24 * Math.cos(f * Math.PI), turn: Math.max(0.12, Math.abs(spin)), face: k === 11 ? 0 : side, squash: 0.96 + 0.06 * pump, air: false, mien: MIENER.glad }; } // vrikk, vrikk, vrikk og snurr
  return { dx: 0, dy: -(k === 15 ? 0.95 : 0.5) * pump, rot: k === 15 ? 0 : side * 0.1, turn: 1, face: 0, squash: f < 0.12 || f > 0.9 ? 0.86 : 1.06, air: pump > 0.3, mien: MIENER.jubel };                                       // og hopp, hopp, hopp
}

// ---------------------------------------------------------------- de små bildene (ui.js tegner)

const eyes = { x: 0, y: 0, at: -9 }; // hvor fingeren eller musa sist var
if (typeof addEventListener === 'function') for (const type of ['pointermove', 'pointerdown']) addEventListener(type, (e) => { eyes.x = e.clientX; eyes.y = e.clientY; eyes.at = performance.now() / 1000; }, { passive: true });

// Gir det som skal legges til tegningen av et bilde akkurat nå, eller null når det kan stå som det er.
// r er det ui.js husker om bildet: { char, cheer: sekundet noen gledet seg, was, box, boxAt }. lift og tilt er flytting av selve lerretet, i prosent og grader.
export function portraitPose(r, canvas, t, walking = false) {
  const u = t - (r.cheer ?? -9);
  if (u >= 0 && u < 0.9 && !calmly.matches) {
    r.was = 'jubel';
    const h = Math.abs(Math.sin(u / 0.9 * T)) * (1 - u * 0.45);
    return { lift: -h * 24, tilt: Math.sin(u * 14) * 5 * (1 - u), draw: { t, mien: MIENER.jubel, air: h > 0.3, squash: h > 0.12 ? 1.04 : 0.86 } };
  }
  const glad = u >= 0 && u < 0.9, blink = (t + r.char * 1.4) % 2.6 < 0.12; // samme takt som blunket i sprites.js, og litt spredt
  let lx = 0, ly = 0;
  if (t - eyes.at < 2.5 && !walking) { // se på fingeren
    if (!r.box || t - r.boxAt > 1) { r.box = canvas.getBoundingClientRect(); r.boxAt = t; }
    const dx = eyes.x - r.box.x - r.box.width / 2, dy = eyes.y - r.box.y - r.box.height * 0.6, d = Math.hypot(dx, dy);
    if (d > 12) { lx = Math.round(dx / d * Math.min(1, d / 90) * 2) / 2; ly = Math.round(dy / d * Math.min(1, d / 90) * 2) / 2; }
  }
  const key = glad ? 'glad' : `${blink}${lx}${ly}`;
  if (key === r.was && !walking) return null; // ingenting nytt: et bilde som står stille, koster ingenting
  r.was = key;
  return { lift: 0, tilt: 0, draw: walking ? {} : { t: blink ? 0 : 1, mien: glad ? MIENER.jubel : (c) => { c.translate(lx * 6, ly * 4); MIENER.glad(c, blink ? 0 : 1); } } };
}

// ---------------------------------------------------------------- på lerretet

const SIT = 9, DOZE = 24;     // sekunder i ro før man setter seg, og før man sovner
const TITLE = 2.5;            // sekunder tittelen henger på himmelen
const IRIS = 0.55;
const SCARY = { spike: 70, crusher: 80, pea: 130, chaser: 230 }; // så nær en felle som varsler eller er i gang, blir man redd

export function createFlair({ ctx, cam, size, emit }) {
  let v = null, t = 0, dt = 0, meId = null, still = false, W = 1, H = 1, dpr = 1;
  let fresh = true, under = 0, level = -1, start = -99, wonAt = -1, gulp = -9, inside = 0, opened = false, held = null, cp = 0, frame = 0;
  const life = new Map(); // id -> det vi husker om hver figur
  let now = null;         // figuren som tegnes akkurat nå

  // ---------- hva hver enkelt føler ----------
  function begin(view, time, step, id) {
    v = view; t = time; dt = step; meId = id; still = calmly.matches; ({ W, H, dpr } = size()); frame++;
    if (fresh || v.level !== level) { level = v.level; fresh = false; start = t; life.clear(); wonAt = -1; inside = v.players.filter((p) => p.done).length; opened = !!v.door?.open; held = v.key?.holder ?? null; cp = v.cp ?? 0; letters = null; }
    const out = v.players.filter((p) => !p.done);
    v.players.forEach((p, i) => feel(p, i, out));
    if (life.size > v.players.length) for (const k of life.keys()) if (!v.players.some((p) => p.id === k)) life.delete(k);
    // det som er verdt å juble for: noen gikk inn, døra gikk opp, nøkkelen er tatt, et nytt sjekkpunkt
    const n = v.players.length - out.length;
    if (n > inside) { gulp = t; cheer(v.door, 0.9); }
    if (v.door?.open && !opened) cheer(v.door, 1.1);
    if (v.key?.holder != null && held == null) cheer(v.players.find((p) => p.id === v.key.holder), 0.7);
    if ((v.cp ?? 0) > cp) cheer(v.players.find((p) => p.id === meId), 0.8);
    inside = n; opened = !!v.door?.open; held = v.key?.holder ?? null; cp = v.cp ?? 0;
    if (v.status === 'won') { if (wonAt < 0) wonAt = t; } else wonAt = -1;
  }
  function cheer(at, long) { // de nærmeste først, så det går en bølge gjennom flokken
    if (!at) return;
    for (const p of v.players) { const m = life.get(p.id), d = Math.abs(p.x - at.x); if (m && !p.done && d < 900) { m.cheer = t + d / 2600 + hash(p.char) * 0.1; m.long = long; } }
  }
  function feel(p, i, out) {
    let m = life.get(p.id);
    if (!m) life.set(p.id, m = { born: t + (p.id === meId || t - start > 0.5 ? 0 : 0.05 + i * 0.04), puff: false, rest: 0, cheer: -9, long: 1, fear: -9, wake: -9, deaths: p.deaths || 0, lx: 0, ly: 0, sit: 0, tower: 0, over: 0, foot: p.char, edge: 0, jolt: -9, air: false });
    if (v.cp === undefined && (p.deaths || 0) > m.deaths) { m.born = t; m.puff = true; } // tilbake etter et bad i sjokoladen
    m.deaths = p.deaths || 0;
    if (p.done || p.job || p.fly || p.hook || (p.away && v.bed !== undefined)) { m.busy = true; return; } // verden 3: sitter i noe, eller henger i nudelsnora
    m.busy = false;
    const w = p.w || PW, h = p.h || PH, cx = p.x + w / 2, feet = p.y + h, idle = p.ground && Math.abs(p.vx) < 12;
    // hvem står på meg, og hvem står jeg på?
    m.over = 0; m.tower = 0; m.foot = p.char; let base = null;
    for (const o of out) { if (o === p) continue; const dx = Math.abs(o.x + (o.w || PW) / 2 - cx); if (dx > (w + (o.w || PW)) / 2 - 4) continue;
      if (Math.abs(o.y + (o.h || PH) - p.y) < 3) m.over = Math.max(m.over, 1 + (life.get(o.id)?.over || 0)); else if (Math.abs(feet - o.y) < 3) base = o; }
    if (base) { const b = life.get(base.id); m.tower = Math.min(8, 1 + (b?.tower || 0)); m.foot = b ? b.foot : p.char; if (m.air && p.ground && b) b.jolt = t; }
    m.air = !p.ground;
    // i ro: se på naboen, sett deg, sov
    if (idle && t - m.cheer > m.long) m.rest += dt; else { if (m.rest > DOZE) m.wake = t; m.rest = 0; m.edge = 0; }
    if ((frame + i) % 10 === 0) look(p, m, cx, feet, w, out);
    const e = 1 - Math.exp(-dt * 9), down = m.rest > SIT + hash(p.char + 2) * 3 && !m.over && !m.tower && !m.edge ? 1 : 0;
    m.lx += ((m.tx || 0) - m.lx) * e; m.ly += ((m.ty || 0) - m.ly) * e; m.sit += (down - m.sit) * (down ? e * 0.7 : Math.min(1, e * 2.5));
  }
  function look(p, m, cx, feet, w, out) { // noen ganger i sekundet er nok
    m.tx = 0; m.ty = 0;
    if (m.over) m.ty = -1;
    else if (m.rest > 0.7) {
      let best = null, d = 330;
      for (const o of out) if (o !== p) { const q = Math.hypot(o.x + PW / 2 - cx, o.y - p.y) * (o.vx || !o.ground ? 0.6 : 1); if (q < d) { d = q; best = o; } } // helst en som gjør noe
      const turn = (t * 0.31 + hash(p.char) * 7) % 1; // og av og til rett ut til deg som ser på
      if (best && turn > 0.3) { m.tx = clamp((best.x - p.x) / 46, -1, 1); m.ty = clamp((best.y - p.y) / 70, -1, 1); }
    }
    m.edge = m.rest > 0.25 && !m.over ? hanging(p, cx, feet, w) : 0;
    if ((v.cp !== undefined || v.bed !== undefined) && near(p, cx, feet)) m.fear = t + 0.45;
  }
  function hanging(p, cx, feet, w) { // står midten av figuren utenfor kanten? -1 / 1 er siden den er på vei utfor
    let l = 1e9, r = -1e9;
    const on = (o) => { if (Math.abs(o.y - feet) < 2 && o.x < p.x + w && o.x + o.w > p.x) { l = Math.min(l, o.x); r = Math.max(r, o.x + o.w); } };
    v.solids.forEach(on); v.objects.forEach((o) => (o.w ? on(o) : 0)); for (const o of v.players) if (o !== p && !o.done) on({ x: o.x, y: o.y, w: o.w || PW });
    return r < l ? 0 : cx > r - 1 ? 1 : cx < l + 1 ? -1 : 0;
  }
  function near(p, cx, feet) { // en felle som alle kan se at er i gang
    for (const o of v.objects) {
      const far = SCARY[o.type]; if (!far || !(o.st === 1 || o.st === 2) || (o.type === 'spike' && o.st === 2)) continue; // pigger som står ute, er bare møbler
      if (o.skin === 'tide') { if (cx > o.x - 60 && cx < o.x + o.w + 60 && o.y - feet < 90) return true; continue; }
      const dx = Math.max(o.x - cx, 0, cx - o.x - o.w), dy = Math.max(o.y - feet, 0, p.y - o.y - o.h); if (dx < far * 0.6 && dy < far * 1.6 || Math.hypot(dx, dy) < far) return true;
    }
    return false;
  }

  // ---------- figuren slik den føler seg ----------
  const act = (p) => { now = p ? life.get(p.id) || null : null; if (now) now.p = p; };
  function draw(c, char, x, y, w, h, o = {}) { // står i stedet for drawChar i render.js
    const m = now; if (!m || c !== ctx) return drawSnack(c, char, x, y, w, h, o);
    const age = t - m.born; if (age < 0) return;
    if (!m.puff && !still) { m.puff = true; for (const d of [-1, 1]) emit(2, () => ({ x: x + w / 2 + d * 8, y: y + h - 3, vx: d * (40 + Math.random() * 60), vy: -20 - Math.random() * 30, r: 4 + Math.random() * 3, max: 0.4 })); }
    let k = age < 0.3 && !still ? 0.4 + 0.6 * ease.sprett(age / 0.3) : 1, sq = o.squash || 1, rot = 0, dx = 0, dy = 0, mien = null;
    const p = m.p, u = t - m.cheer, glad = u >= 0 && u < m.long, ground = p.ground && !m.busy;
    if (!m.busy) {
      if (t < m.fear) mien = scared;
      else if (glad) mien = MIENER.jubel;
      else if (m.rest > DOZE) mien = MIENER.sov;
      else if (t - m.wake < 0.5) mien = MIENER.gisp;
      else if (m.edge) mien = scared;
      else if (m.over > 1) mien = MIENER.knip;
      else if (!p.ground && p.vy > 330 && p.y > v.height - 150) mien = MIENER.rop; // for sent å snu
      else if (ground && Math.abs(p.vx) < 12) { const f = o.face || 0; mien = looking(m.lx - f * 0.8 * Math.min(1, Math.abs(m.lx) + (m.rest > 0.7 ? 0.6 : 0)), m.ly * 0.8); }
    }
    if (!still && ground) {
      if (glad && Math.abs(p.vx) < 12) { const b = Math.sin(u * 13); if (!m.over && !m.tower) { dy = -Math.abs(b) * 5 * (1 - u / m.long); sq *= b * b < 0.06 ? 0.9 : 1.03; } else sq *= 1 + 0.03 * b; }
      if (m.tower || m.over) { // tårnet svaier, mest øverst, og litt ekstra når noen nettopp landet
        const j = Math.exp(-Math.max(0, t - m.jolt) * 5), a = t * 2.3 + m.foot;
        dx = Math.sin(a) * 0.55 * m.tower ** 1.25; rot = Math.cos(a) * 0.012 * m.tower + (m.over ? Math.sin(t * 34) * 0.03 * j : 0); if (m.over) sq *= 0.985 - 0.09 * j;
      }
      if (m.edge && !glad) rot = m.edge * (0.09 + Math.sin(t * 9) * 0.07); // vingler på kanten
      if (m.rest > DOZE && !m.over && !m.tower) rot += Math.sin(t * 1.1 + char) * 0.05 + 0.05;
    }
    const more = { ...o, squash: sq }; if (mien && !o.dead && !(o.mien && v.bed !== undefined)) more.mien = mien; if (m.sit > 0.02) more.sit = m.sit; if (glad && dy < -1.5) more.air = true;
    if (!rot && !dx && !dy && k === 1) return drawSnack(c, char, x, y, w, h, more);
    c.save(); c.translate(x + w / 2 + dx, y + h + dy); if (rot) c.rotate(rot); if (k !== 1) c.scale(k, k); drawSnack(c, char, -w / 2, -h, w, h, more); c.restore();
  }
  function after() { // rett etter figurene: søvn, svette, og dansen når alle er framme
    now = null;
    for (const p of v.players) {
      const m = life.get(p.id); if (!m || p.done || m.busy) continue;
      if (p.nap && v.bed !== undefined) continue; // verden 4: hotel-art.js tegner søvnen
      if (m.rest > DOZE + 1) zzz(ctx, p.x + 30, p.y - 4, still ? 0.8 : t + p.char, 12);
      else if (m.over > 2 && !still && v.cp === undefined) sweat(ctx, p.x + PW / 2, p.y + 8, t, 19, 2);
    }
    if (wonAt >= 0 && v.door) party();
  }

  // ---------- alle er framme: ut igjen og dans foran døra ----------
  function party() {
    const u0 = t - wonAt - 0.3, d = v.door, base = d.y + d.h, mid = d.x + d.w / 2, n = v.players.length; if (u0 < 0) return;
    let l = d.x - 20, r = d.x + d.w + 20;
    for (let i = 0; i < 3; i++) for (const s of v.solids) if (Math.abs(s.y - base) < 3 && s.x < r + 4 && s.x + s.w > l - 4) { l = Math.min(l, s.x + 6); r = Math.max(r, s.x + s.w - 6); } // så bred er bakken
    const half = W / 2 / cam.z - 14; l = Math.max(l, cam.x - half); r = Math.min(r, cam.x + half);
    const gap = Math.min(n < 5 ? 54 : 42, (r - l - PW) / Math.max(1, n - 1)), wide = gap * (n - 1), x0 = clamp(mid - wide / 2, l + PW / 2, Math.max(l + PW / 2, r - PW / 2 - wide));
    v.players.map((p, i) => i).sort((a, b) => (a % 2) - (b % 2)).forEach((i) => { // annenhver litt bak
      const p = v.players[i], u = (u0 - i * 0.05) / 0.42; if (u <= 0) return;
      const q = clamp(u), s = danceStep(Math.max(0, u0 - 0.5) + 12 * BEAT, i, n, still), X = mid + (x0 + i * gap - mid) * ease.ut(q), k = 0.35 + 0.65 * ease.ut(q), arc = Math.sin(q * Math.PI) * 58, on = q >= 1 ? 1 : 0;
      ctx.save(); ctx.translate(X + s.dx * PW * on, base - arc + s.dy * PH * on); ctx.rotate(s.rot * on + (1 - q) * (i % 2 ? 1 : -1) * (still ? 0 : 1.2)); ctx.scale(k * (on ? s.turn : 1), k);
      drawSnack(ctx, p.char, -PW / 2, -PH, PW, PH, { t: t + i * 0.3, face: on ? s.face : 1, air: !on || s.air, squash: on ? s.squash : 1.06, mien: on ? s.mien : MIENER.jubel, ring: p.id === meId ? YE : '', horns: v.cp !== undefined }); ctx.restore();
    });
  }

  // ---------- døra svelger ----------
  function door(paint) {
    const u = (t - gulp) / 0.4, d = v.door;
    if (still || !d || u < 0 || u >= 1) return paint();
    const b = Math.sin(u * T) * (1 - u) * 0.16, x = d.x + d.w / 2, y = d.y + d.h;
    ctx.save(); ctx.translate(x, y); ctx.scale(1 + b, 1 - b); ctx.translate(-x, -y); paint(); ctx.restore();
  }

  // ---------- tittelen henger på himmelen, bak alt man kan gå på ----------
  let letters = null;
  function layout() {
    const name = LEVELS[level]?.name || '', c = document.createElement('canvas').getContext('2d'), px = clamp(Math.min(W * 0.082, H * 0.15), 26, 92);
    c.font = `900 ${px}px ${FONT}`; const wide = c.measureText(name).width, k = Math.min(1, W * 0.86 / wide), s = px * k, glyphs = []; let x = -wide * k / 2;
    for (const ch of name) {
      const w = c.measureText(ch).width * k;
      if (ch.trim()) { const cv = document.createElement('canvas'), q = cv.getContext('2d'), m = s * 0.3; cv.width = Math.ceil((w + 2 * m) * dpr); cv.height = Math.ceil(s * 1.6 * dpr); q.scale(dpr, dpr); q.font = `900 ${s}px ${FONT}`; q.textBaseline = 'alphabetic'; q.lineJoin = 'round';
        q.lineWidth = s * 0.2; q.strokeStyle = IN; q.strokeText(ch, m, s * 1.16); q.fillStyle = v.cp !== undefined ? '#FF8A6E' : CR; q.fillText(ch, m, s * 1.12); glyphs.push({ cv, x: x - m + (w + 2 * m) / 2, w: w + 2 * m, h: s * 1.6 }); }
      x += w;
    }
    letters = { glyphs, s, W, H };
  }
  function sky() { // i skjermpiksler
    const u = t - start; if (u > TITLE || !LEVELS[level]) return;
    if (!letters || letters.W !== W || letters.H !== H) layout();
    const n = letters.glyphs.length, y = Math.max(H * 0.2, under + letters.s * 0.75), out = clamp((u - TITLE + 0.45) / 0.45);
    ctx.save(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    letters.glyphs.forEach((g, i) => {
      const a = clamp((u - 0.12 - i * 0.028) / 0.34); if (a <= 0) return;
      const k = still ? 1 : Math.max(0.01, ease.sprett(a)), up = still ? 0 : ease.inn(clamp(out * 1.5 - i / n * 0.5)) * H * 0.6, bob = still ? 0 : Math.sin(u * 3.2 - i * 0.55) * letters.s * 0.05;
      ctx.globalAlpha = still ? Math.min(a, 1 - out) : 1; ctx.drawImage(g.cv, W / 2 + g.x - g.w / 2 * k, y - g.h / 2 * k + bob - up, g.w * k, g.h * k);
    });
    ctx.restore();
  }

  // ---------- blenden åpner seg rundt figuren din. Spillet er i gang bak den fra første bilde ----------
  function over() {
    const u = (t - start) / IRIS; if (u >= 1 || still) return;
    const p = v.players.find((q) => q.id === meId) || v.players[0], z = cam.z, x = p ? clamp((p.x + PW / 2 - cam.x) * z + W / 2, 0, W) : W / 2, y = p ? clamp((p.y + PH / 2 - cam.y) * z + H / 2, 0, H) : H / 2;
    const far = Math.hypot(Math.max(x, W - x), Math.max(y, H - y)) + 24, r = 96 * z + (far - 96 * z) * ease.inn(u) ** 0.8, n = 26, a0 = t * 0.8;
    ctx.beginPath(); ctx.rect(-2, -2, W + 4, H + 4); // kanten er en krans av snø
    for (let i = n; i >= 0; i--) { const a = a0 + i / n * T, q = a0 + (i + 0.5) / n * T; if (i === n) ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); else ctx.quadraticCurveTo(x + Math.cos(q) * r * 1.09, y + Math.sin(q) * r * 1.09, x + Math.cos(a) * r, y + Math.sin(a) * r); }
    ctx.closePath(); ctx.fillStyle = level > 4 ? '#2A2440' : '#D9F0EC'; ctx.fill('evenodd'); ctx.lineWidth = 5; ctx.strokeStyle = IN; ctx.lineJoin = 'round'; ctx.stroke();
  }

  return {
    draw,                                                       // i stedet for drawChar
    enter(top = 0) { fresh = true; under = top; },              // et brett begynner (main.js)
    begin, sky, door, act, after, over,                         // i den rekkefølgen render.js tegner
  };
}
