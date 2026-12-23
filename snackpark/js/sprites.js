// Figurene i Snack Park. Alt er tegnet i kode, ingen bildefiler.
//
// drawChar(ctx, char, x, y, w, h, opts)
//   x, y, w, h  kollisjonsboksen (øverste venstre hjørne). Føttene står på y + h.
//               Lue og sukkerpapir stikker litt utenfor: sett av ca. 0.5*h over
//               og 0.15*w på hver side hvis figuren tegnes på et eget lite lerret.
//   opts.face   -1 eller 1, hvilken vei figuren ser (0 = rett fram)
//   opts.t      tid i sekunder (blunking, gange)
//   opts.moving går den nå?
//   opts.air    er den i lufta?
//   opts.squash høydefaktor, 1 = normal, 0.8 = flatklemt, 1.15 = strukket
//   opts.hat    nisselue, på som standard (send false for å ta den av)
//   opts.horns  små djevlehorn på lua (verden 2)
//   opts.sit    0..1, sitter på rumpa med beina foran seg (se js/flair.js)
//   opts.dead   kryss i øynene og tunga ute
//   opts.mien   (c, t) => tegner øyne og munn selv, i ansiktets egne mål (se js/film/kit.js)
//   opts.halo   glorie i stedet for lue (den lille engelen som stiger opp av sjokoladen)
//   opts.choco  nederste halvdel er dyppet i sjokolade (nettopp falt uti, eller flest fall på resultatlista)
//   opts.ring   farge på en ekstra kant rundt figuren (brukes for "deg")
//   char er 0..11 (se CHARS). Ukjente tall tegnes som cookie.

// label (når den finnes) er navnet med myk bindestrek, til smale knapper: bruk ch.label || ch.name
export const CHARS = [
  { id: 0, name: 'Sjokoladepinner', label: 'Sjoko\u00ADlade\u00ADpinner', color: '#FF8FA3' },
  { id: 1, name: 'Risball', color: '#FFFFFF' },
  { id: 2, name: 'Dango', color: '#1F9E9A' },
  { id: 3, name: 'Drops', color: '#FF6F91' },
  { id: 4, name: 'Ramune', color: '#8FDCF2' },
  { id: 5, name: 'Sukkerstjerne', label: 'Sukker\u00ADstjerne', color: '#C9A7F5' },
  { id: 6, name: 'Mochi', color: '#FFC2CF' },
  { id: 7, name: 'Nudler', color: '#FF6B5E' },
  { id: 8, name: 'Cookie', color: '#E8A565' },
  { id: 9, name: 'Taiyaki', color: '#F5B53F' },
  { id: 10, name: 'Melonbrød', label: 'Melon\u00ADbrød', color: '#D6E67F' },
  { id: 11, name: 'Softis', color: '#FFF3D6' },
];

const RD = '#E5322D', IN = '#1D1A2B', TE = '#1F9E9A', PK = '#FF8FA3';
const T = Math.PI * 2;
const JP = '"Hiragino Sans","Hiragino Kaku Gothic ProN","Yu Gothic","Noto Sans CJK JP","Noto Sans JP",sans-serif';

// Tegnerommet: 128 bredt og 142 høyt, midten i origo, bakken på y = 71.
const UW = 128, UH = 142, GROUND = 71;
const LINE = 8.5;

const pen = (c, l = LINE) => { c.lineWidth = l; c.strokeStyle = IN; c.lineJoin = 'round'; c.lineCap = 'round'; };
function rr(c, x, y, w, h, r, fill, l) {
  c.beginPath(); c.roundRect(x, y, w, h, r);
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (l) { pen(c, l); c.stroke(); }
}
function word(c, s, y, size, color) {
  c.font = `900 ${size}px ${JP}`; c.fillStyle = color;
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, 0, y);
}
function shape(c, fill) { c.fillStyle = fill; c.fill(); pen(c); c.stroke(); }

// fy/fs = ansiktets høyde og størrelse, top = hvor lua sitter, fx = ansiktet litt til siden,
// turns = kroppen speiles når figuren snur (halen skal alltid være bak)
const BODY = [
  { fy: 33, fs: 1.06, top: -70, draw(c) {
    [-33, -11, 11, 33].forEach((a, i) => rr(c, a - 8, -76 + (i % 2) * 8, 16, 50, 7, '#7A3B22', 6));
    rr(c, -54, -46, 108, 108, 15, PK, LINE);
    rr(c, -49.7, -31, 99.4, 41, 0, '#fff');
    word(c, 'チョコ', -10, 30, RD);
  } },
  { fy: 10, fs: 0.95, top: -52, draw(c) {
    c.beginPath(); c.moveTo(-15, -57); c.quadraticCurveTo(0, -78, 15, -57);
    c.lineTo(64, 40); c.quadraticCurveTo(70, 62, 48, 62); c.lineTo(-48, 62);
    c.quadraticCurveTo(-70, 62, -64, 40); c.closePath(); shape(c, '#fff');
    rr(c, -29, 32, 58, 30, [6, 6, 2, 2], IN);
  } },
  { fy: 0, fs: 0.98, top: -62, draw(c) {
    pen(c, 11); c.beginPath(); c.moveTo(0, -60); c.lineTo(0, 66); c.stroke();
    [[-38, PK, 29], [38, TE, 29], [0, '#fff', 34]].forEach(([y, f, r]) => {
      c.beginPath(); c.ellipse(0, y, r * 1.4, r, 0, 0, T); shape(c, f);
    });
  } },
  { fy: 4, fs: 1.05, top: -46, draw(c) {
    [-1, 1].forEach(d => {
      c.beginPath(); c.moveTo(d * 44, 2); c.lineTo(d * 80, -32); c.lineTo(d * 72, 2);
      c.lineTo(d * 80, 36); c.closePath(); shape(c, '#FFD0D8');
    });
    c.beginPath(); c.arc(0, 4, 57, 0, T); c.fillStyle = '#FF6F91'; c.fill();
    c.save(); c.clip(); c.fillStyle = '#FF9DB4'; c.rotate(0.5);
    for (let i = -1; i < 2; i++) c.fillRect(i * 44 - 9, -90, 18, 180);
    c.restore();
    c.beginPath(); c.arc(0, 4, 57, 0, T); pen(c); c.stroke();
  } },
  { fy: 37, fs: 1, top: -68, draw(c) {
    c.beginPath(); c.moveTo(-20, -66); c.lineTo(20, -66); c.lineTo(20, -46);
    c.quadraticCurveTo(48, -36, 48, -14); c.lineTo(48, 48); c.quadraticCurveTo(48, 62, 33, 62);
    c.lineTo(-33, 62); c.quadraticCurveTo(-48, 62, -48, 48); c.lineTo(-48, -14);
    c.quadraticCurveTo(-48, -36, -20, -46); c.closePath(); shape(c, '#8FDCF2');
    rr(c, -26, -75, 52, 20, 7, '#2C7FB8', 7);
    rr(c, -43.7, -21, 87.4, 38, 0, '#fff');
    word(c, 'ラムネ', -1, 27, '#2C7FB8');
  } },
  { fy: 2, fs: 1.08, top: -50, draw(c) {
    c.beginPath();
    for (let i = 0; i <= 64; i++) {
      const a = i / 64 * T + Math.PI / 8, q = 58 + 10 * Math.cos((a - Math.PI / 8) * 8);
      c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q * 1.02, -1 + Math.sin(a) * q);
    }
    c.closePath(); shape(c, '#C9A7F5');
  } },
  { fy: 22, fs: 1.18, top: -42, draw(c) {
    c.beginPath(); c.moveTo(-64, 40); c.bezierCurveTo(-78, -82, 78, -82, 64, 40);
    c.quadraticCurveTo(62, 62, 40, 62); c.lineTo(-40, 62); c.quadraticCurveTo(-62, 62, -64, 40);
    c.closePath(); shape(c, '#FFC2CF');
    c.fillStyle = '#fff';
    [[-38, -8], [-14, -26], [20, -24], [42, -4]].forEach(a => { c.beginPath(); c.arc(a[0], a[1], 4, 0, T); c.fill(); });
  } },
  { fy: 36, fs: 1.02, top: -54, draw(c) {
    c.beginPath(); c.moveTo(-58, -32); c.lineTo(58, -32); c.lineTo(44, 62); c.lineTo(-44, 62);
    c.closePath(); shape(c, '#FF6B5E');
    rr(c, -66, -54, 132, 25, 11, '#fff', LINE);
    word(c, '麺', -3, 40, '#fff');
  } },
  // Cookie: samme mål som originalen (radius 70), bare skalert ned til boksen.
  { fy: 0.5, fs: 0.98, top: -61, draw(c) {
    c.save(); c.translate(0, -3); c.scale(0.9, 0.9);
    c.beginPath(); c.arc(0, 0, 70, 0, T); c.fillStyle = '#E8A565'; c.fill(); pen(c, 9.2); c.stroke();
    c.fillStyle = '#8A4A20';
    [[-30, -38], [8, -48], [38, -26], [-44, 34], [40, 40]].forEach(a => { c.beginPath(); c.arc(a[0], a[1], 8, 0, T); c.fill(); });
    c.restore();
  } },
  // Taiyaki: fiskekake sett fra siden, halen bak, skjell og finne som avtrykk fra jernet
  { fy: 6, fs: 1, fx: 11, top: -45, turns: true, draw(c) {
    c.beginPath(); c.moveTo(-34, 8); // hale
    c.bezierCurveTo(-50, -14, -66, -34, -78, -30); c.bezierCurveTo(-86, -26, -80, -8, -70, 6);
    c.bezierCurveTo(-82, 18, -88, 38, -80, 44); c.bezierCurveTo(-66, 50, -48, 32, -34, 14); c.closePath(); shape(c, '#F0A93A');
    c.beginPath(); c.moveTo(-26, -36); c.bezierCurveTo(-30, -58, -8, -66, 4, -52); c.lineTo(8, -40); c.closePath(); shape(c, '#E89B35'); // ryggfinne
    const body = () => {
      c.beginPath(); c.moveTo(-50, 8); c.bezierCurveTo(-44, -34, -14, -53, 14, -53); c.bezierCurveTo(48, -53, 68, -26, 68, 6);
      c.bezierCurveTo(68, 42, 46, 62, 12, 62); c.bezierCurveTo(-18, 62, -44, 46, -50, 8); c.closePath();
    };
    body(); c.fillStyle = '#E89B35'; c.fill();
    c.save(); c.clip();
    c.fillStyle = '#FFC95F'; c.beginPath(); c.ellipse(12, 1, 48, 45, 0, 0, T); c.fill();
    pen(c, 4.6); c.strokeStyle = '#B9691D';
    [[-24, -22], [-24, 2], [-24, 26], [-41, -10], [-41, 14]].forEach(([a, b]) => { c.beginPath(); c.arc(a - 4, b, 12.5, -1.25, 1.25); c.stroke(); });
    c.restore(); body(); pen(c); c.stroke();
    pen(c, 4.6); c.strokeStyle = '#B9691D'; c.beginPath(); c.moveTo(-60, -10); c.lineTo(-71, -19); c.moveTo(-62, 6); c.lineTo(-68, 6); c.moveTo(-60, 22); c.lineTo(-72, 33); c.stroke();
  } },
  // Melonbrød: rund bolle med sprø, lysegrønn sukkerdeig i ruter, brød nederst
  { fy: 15, fs: 1.1, top: -48, draw(c) {
    rr(c, -62, 8, 124, 54, [18, 18, 26, 26], '#EDAA57', LINE);
    const dome = () => { c.beginPath(); c.moveTo(-66, 30); c.bezierCurveTo(-72, -30, -44, -57, 0, -57); c.bezierCurveTo(44, -57, 72, -30, 66, 30);
      c.quadraticCurveTo(64, 41, 50, 41); c.lineTo(-50, 41); c.quadraticCurveTo(-64, 41, -66, 30); c.closePath(); };
    dome(); c.fillStyle = '#E2EE9C'; c.fill(); c.save(); c.clip();
    pen(c, 4.6); c.strokeStyle = '#A6C64E'; // skrå ruter som buer med bollen
    [-96, -64, -32, 0, 32, 64, 96].forEach(a => [-1, 1].forEach(d => { c.beginPath(); c.moveTo(a * 0.6 - d * 46, -62); c.quadraticCurveTo(a * 1.05 - d * 6, -16, a + d * 44, 52); c.stroke(); }));
    c.fillStyle = '#fff'; [[-46, -4], [-32, -30], [44, -8], [31, -31], [0, -14], [-54, 24], [55, 20]].forEach(([x, y]) => { c.beginPath(); c.arc(x, y, 3.4, 0, T); c.fill(); }); // sukker
    c.restore(); dome(); pen(c); c.stroke();
  } },
  // Softis: tre svinger krem i vaffelbeger
  { fy: 3, fs: 0.98, top: -59, draw(c) {
    c.beginPath(); c.moveTo(-42, 18); c.lineTo(42, 18); c.lineTo(31, 62); c.lineTo(-31, 62); c.closePath(); c.fillStyle = '#EFA548'; c.fill();
    c.save(); c.clip(); pen(c, 4.4); c.strokeStyle = '#B9691D';
    for (let i = -3; i < 5; i++) { c.beginPath(); c.moveTo(i * 20 - 30, 14); c.lineTo(i * 20 + 14, 66); c.moveTo(i * 20 + 30, 14); c.lineTo(i * 20 - 14, 66); c.stroke(); }
    c.restore(); c.beginPath(); c.moveTo(-42, 18); c.lineTo(42, 18); c.lineTo(31, 62); c.lineTo(-31, 62); c.closePath(); pen(c); c.stroke();
    c.beginPath(); c.moveTo(-17, -58); c.bezierCurveTo(-15, -76, 0, -76, 5, -90); c.bezierCurveTo(19, -82, 20, -68, 16, -58); c.closePath(); shape(c, '#FFF6E2'); // tuppen (inni lua når den er på)
    const tier = (y, w, h, k) => { c.save(); c.translate(0, y); c.rotate(-0.09); rr(c, -w / 2, -h / 2, w, h, h / 2, '#FFF6E2'); c.save(); c.clip();
      c.fillStyle = '#FFB9C6'; c.beginPath(); c.ellipse(w * 0.12, h * k, w * 0.64, h * 0.42, 0, 0, T); c.fill(); c.restore(); rr(c, -w / 2, -h / 2, w, h, h / 2, null, LINE); c.restore(); };
    tier(-52, 46, 28, 0.55); tier(-32, 78, 32, 0.55); tier(4, 112, 50, 0.62);
  } },
];

function hat(c, top) {
  c.save(); c.translate(5, top); c.rotate(0.12); c.scale(0.84, 0.84);
  c.beginPath(); c.moveTo(-40, 0); c.quadraticCurveTo(-20, -74, 48, -62);
  c.quadraticCurveTo(34, -30, 40, 0); c.closePath();
  c.fillStyle = RD; c.fill(); pen(c); c.stroke();
  rr(c, -48, -12, 96, 24, 12, '#fff', LINE);
  c.beginPath(); c.arc(52, -58, 14, 0, T); c.fillStyle = '#fff'; c.fill(); c.stroke();
  c.restore();
}

function horns(c, top) { // stikker opp bak lua, ett på hver side
  for (const [x, y, d, a] of [[-34, top - 3, -1, -0.22], [47, top + 5, 1, 0.42]]) {
    c.save(); c.translate(x, y); c.rotate(a); c.scale(d, 1);
    c.beginPath(); c.moveTo(-13, 6); c.quadraticCurveTo(-13, -17, 9, -34); c.quadraticCurveTo(17, -12, 12, 8); c.closePath();
    c.fillStyle = '#FFB02E'; c.fill(); pen(c, 7.5); c.stroke(); c.restore();
  }
}

function halo(c, top) {
  c.beginPath(); c.ellipse(0, top - 17, 34, 11, 0, 0, T);
  pen(c, 17); c.stroke(); pen(c, 8); c.strokeStyle = '#FFD75A'; c.stroke();
}

// Sjokolade over nederste halvdel. Figuren gjøres lys grå først, så alt blir samme brune
// uansett farge, men strekene under fortsatt synes.
function dip(cv, k) {
  const coat = newCanvas(cv.width, cv.height), c = coat.getContext('2d'), top = 12, q = 21, x0 = -84;
  c.drawImage(cv, 0, 0);
  const wash = (mode, color) => { c.globalCompositeOperation = mode; c.fillStyle = color; c.fillRect(0, 0, coat.width, coat.height); };
  wash('saturation', '#808080'); wash('color-dodge', '#A8A8A8'); wash('multiply', '#B26E40');
  c.setTransform(k, 0, 0, k, -BOX.l * k, -BOX.t * k);
  c.globalCompositeOperation = 'source-over'; c.fillStyle = 'rgba(255,236,214,.5)';
  c.beginPath(); c.ellipse(-37, 38, 4, 9, 0.35, 0, T); c.fill();
  c.globalCompositeOperation = 'destination-in'; c.fillStyle = '#000';
  c.beginPath(); c.moveTo(BOX.l, 100); c.lineTo(BOX.l, top); c.lineTo(x0, top);
  for (let i = 0; i < 8; i++) { const x = x0 + i * q, up = i % 2 ? 15 : -17; c.bezierCurveTo(x + q * 0.35, top + up, x + q * 0.65, top + up, x + q, top); }
  c.lineTo(-BOX.l, top); c.lineTo(-BOX.l, 100); c.closePath(); c.fill();
  c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(cv, 0, 0);
  const o = cv.getContext('2d'); o.save(); o.setTransform(1, 0, 0, 1, 0, 0); o.drawImage(coat, 0, 0); o.restore();
}

function newCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h));
  return c;
}

export const bodyOf = (char) => BODY[char] || BODY[8]; // hvor ansiktet (fy) og toppen av hodet (top) er, for det som skal sitte på en figur

// Kroppen er dyr å tegne (mange kurver), så den lagres ferdig rasterisert.
// Ansikt og føtter beveger seg og tegnes oppå hver gang.
const BOX = { l: -100, t: -142, w: 200, h: 224 };
const cache = new Map();
function bodySprite(id, head, choco, ring, px, back) { // head: 'h' lue, 'd' lue med horn, 'o' glorie, 'n' ingenting
  // px = skjermpiksler per enhet, avrundet oppover i trinn slik at zoom ikke fyller minnet
  const bucket = Math.max(-6, Math.ceil(Math.log(px) / Math.log(1.25)));
  const key = id + head + (choco ? 'c' : '') + (back ? 'b' : '') + (ring || '') + bucket;
  let s = cache.get(key);
  if (s) return s;
  if (cache.size > 220) cache.delete(cache.keys().next().value);
  const k = Math.pow(1.25, bucket);
  const paint = () => {
    const cv = newCanvas(BOX.w * k, BOX.h * k), c = cv.getContext('2d');
    c.setTransform(k, 0, 0, k, -BOX.l * k, -BOX.t * k);
    if (back) c.scale(-1, 1);
    BODY[id].draw(c); if (back) c.scale(-1, 1);
    if (choco) dip(cv, k);
    if (head === 'd') horns(c, BODY[id].top);
    if (head === 'h' || head === 'd') hat(c, BODY[id].top); else if (head === 'o') halo(c, BODY[id].top);
    return cv;
  };
  s = paint();
  if (ring) {
    const flat = newCanvas(s.width, s.height), f = flat.getContext('2d');
    f.drawImage(s, 0, 0); f.globalCompositeOperation = 'source-in';
    f.fillStyle = ring; f.fillRect(0, 0, s.width, s.height);
    const cv = newCanvas(s.width, s.height), c = cv.getContext('2d');
    for (let i = 0; i < 20; i++) c.drawImage(flat, Math.cos(i / 20 * T) * 7.5 * k, Math.sin(i / 20 * T) * 7.5 * k);
    c.drawImage(s, 0, 0); s = cv;
  }
  cache.set(key, s);
  return s;
}

function foot(c, x, y, a) {
  c.save(); c.translate(x, y); c.rotate(a);
  c.beginPath(); c.ellipse(0, 0, 15, 9, 0, 0, T); c.fillStyle = IN; c.fill(); c.restore();
}

function drawFace(c, id, dx, dy, t, air, dead, mien) {
  const b = BODY[id], blink = !air && ((t + id * 0.7) % 2.6) < 0.12;
  c.save(); c.translate(dx, b.fy + dy); c.scale(b.fs, b.fs);
  c.fillStyle = 'rgba(255,110,130,.75)';
  c.beginPath(); c.arc(-31, 9, 6.5, 0, T); c.arc(31, 9, 6.5, 0, T); c.fill();
  if (mien) { mien(c, t + id * 0.7); c.restore(); return; } // filmene
  if (dead) { // kryss i øynene og tunga ute
    pen(c, 5); c.beginPath(); for (const x of [-17, 17]) { c.moveTo(x - 6, -6); c.lineTo(x + 6, 6); c.moveTo(x + 6, -6); c.lineTo(x - 6, 6); } c.stroke();
    c.beginPath(); c.moveTo(-9, 12); c.quadraticCurveTo(0, 6, 9, 12); c.stroke();
    c.beginPath(); c.roundRect(1, 10, 9, 13, [0, 0, 5, 5]); c.fillStyle = '#FF7F95'; c.fill(); pen(c, 3.4); c.stroke();
    c.restore(); return;
  }
  c.fillStyle = IN;
  c.beginPath(); c.ellipse(-17, 0, 6.4, blink ? 1.4 : 8, 0, 0, T); c.ellipse(17, 0, 6.4, blink ? 1.4 : 8, 0, 0, T); c.fill();
  if (air) { // glad og litt overrasket
    c.beginPath(); c.arc(0, 7, 7.5, 0, Math.PI); c.closePath(); c.fillStyle = '#B3262F'; c.fill();
    pen(c, 4); c.stroke();
  } else {
    c.beginPath(); c.arc(0, 4, 8, 0.15 * Math.PI, 0.85 * Math.PI); pen(c, 4.6); c.stroke();
  }
  c.restore();
}

export function drawChar(ctx, char, x, y, w, h, opts = {}) {
  const id = BODY[char] ? +char : 8;
  const { face = 1, t = 0, moving = false, air = false, hat: withHat = true, ring = '' } = opts;
  const sq = opts.squash || 1, sit = air || moving ? 0 : opts.sit || 0;
  const u = w / UW, v = h / UH;
  const m = ctx.getTransform(), px = Math.hypot(m.a, m.b) * Math.max(u, v);
  const step = moving && !air ? Math.sin(t * 17) : 0;
  const bob = moving && !air ? -Math.abs(Math.cos(t * 17)) * 5 : Math.sin(t * 2.4 + id) * 1.2;

  ctx.save();
  ctx.translate(x + w / 2, y + h);
  ctx.scale(u * (2 - sq), v * sq);
  ctx.translate(0, -GROUND);
  if (air) { foot(ctx, -18, 63, 0.35); foot(ctx, 20, 60, 0.35); }
  else if (step) {
    foot(ctx, -19 + step * 13 * face, 62 - Math.max(0, step) * 9, -step * 0.35 * face);
    foot(ctx, 19 - step * 13 * face, 62 - Math.max(0, -step) * 9, step * 0.35 * face);
  } else if (!sit) { foot(ctx, -22, 62, 0); foot(ctx, 22, 62, 0); }
  ctx.translate(0, bob + sit * 9);
  if (moving && !air) { ctx.translate(0, 50); ctx.rotate(0.07 * face + step * 0.03); ctx.translate(0, -50); }
  ctx.drawImage(bodySprite(id, opts.halo ? 'o' : withHat ? (opts.horns ? 'd' : 'h') : 'n', !!opts.choco, ring, px, BODY[id].turns && face < 0), BOX.l, BOX.t, BOX.w, BOX.h);
  drawFace(ctx, id, face * 5 + (BODY[id].fx || 0) * (BODY[id].turns && face < 0 ? -1 : 1), air ? -2 : 0, t, air, opts.dead, opts.mien);
  if (sit) for (const d of [-1, 1]) { ctx.save(); ctx.translate(d * (22 + sit * 9), 53 + (1 - sit) * 9 - bob); ctx.rotate(d * 0.35 * sit); ctx.beginPath(); ctx.ellipse(0, 0, 15 - sit * 4, 9 + sit * 5, 0, 0, T); ctx.fillStyle = IN; ctx.fill(); ctx.beginPath(); ctx.ellipse(0, 0.5, 5.5, 8, 0, 0, T); ctx.globalAlpha *= sit; ctx.fillStyle = '#D9A066'; ctx.fill(); ctx.restore(); }
  ctx.restore();
}

// Bare kroppen, uten ansikt, føtter og lue: papiret på pakkene i verden 2. Senter i (x, y), u = piksler per enhet.
export function drawBody(c, char, x, y, u) {
  c.save(); c.translate(x, y); c.scale(u, u); BODY[BODY[char] ? +char : 8].draw(c); c.restore();
}
// Bare lua, med brettekanten i (x, y): flyter igjen når noen er borte i sjokoladen.
export function drawHat(c, x, y, u) {
  c.save(); c.translate(x, y); c.scale(u, u); horns(c, 0); hat(c, 0); c.restore();
}

// Hel figur midt i et eget kvadratisk lerret: figurvelger, spillerliste, vinnerskjerm.
export function drawPortrait(canvas, char, opts = {}) {
  const c = canvas.getContext('2d'), W = canvas.width, H = canvas.height, h = H * 0.66, w = h * 0.9;
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, H);
  drawChar(c, char, (W - w) / 2 - H * 0.02, H * 0.96 - h, w, h, { face: 0, ...opts });
}
