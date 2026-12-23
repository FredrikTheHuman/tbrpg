// Over skyene: himmelen bak spillet i verden 5.
// Fem himler, én for hvert brett, og hver av dem har tre trinn: natta går mot morgen. Himmelen viser altså hvor langt dere er kommet.
//   0 letter       tordengrått, som åpner seg mot dypt blått med stjerner
//   1 tordenhikke  dypt blått, tordenet er langt under dere
//   2 nordlys      nordlys, fra svartgrønt til fiolett
//   3 jegdor       fiolett med en tynn stripe rosa
//   4 femminutter  rosa til gull, etter hvor våken sola er
// For gamle telefoner: himlene og skyhavet males én gang og kopieres. Et skifte er én overtoning om gangen. Skyene er malt i nøytrale farger,
// og ett rektangel toner alt. Aldri mer enn fire kopier av hele skjermen i ett bilde, og ingen fargeoverganger lages mens dere spiller.
// Ingenting her har mørk strek rundt seg: det er slik man ser at det er bakgrunn, og ikke noe å stå på.

const T = Math.PI * 2, TILE = 1200, LH = 400;
export const HORISONT = 0.62; // så langt nede på skjermen skyhavet begynner når dere er nederst på brettet

// sky: øverst, midt på, nederst. lys, midt, skygge: skyene. fjell, frost: toppene som stikker opp. tone: [farge, styrke] over alt, for hvert trinn
export const HEAVENS = [
  { name: 'letter', sky: [['#55617F', '#8390AB', '#B3BDD0'], ['#3C4B80', '#7084B8', '#B7C2E0'], ['#121A4C', '#2B3884', '#6C7CC4']], stars: [0, 0.25, 1], lys: '#9DA9C6', midt: '#8593B5', skygge: '#7482A6', bak: '#8794B4', fjell: '#5F6D97', fjell2: '#54618B', frost: '#B9C4DC', strek: '#56648E', tone: [['#6C7690', 0.2], ['#4E5FA0', 0.08], ['#1E2768', 0.34]], tre: '#7E8DB4' },
  { name: 'tordenhikke', sky: [['#1C2766', '#3A4CA0', '#8093DA'], ['#161F5A', '#30408F', '#6A7DCB'], ['#0F1546', '#27307C', '#5A61B4']], stars: [0.7, 0.9, 1.2], lys: '#A3B4EC', midt: '#8A9CDD', skygge: '#7386CC', bak: '#7C8ED2', fjell: '#4A5BAA', fjell2: '#40509C', frost: '#AFBFF0', strek: '#4C5CA6', tone: [['#24307A', 0], ['#1B2568', 0.14], ['#141B56', 0.26]], tre: '#7C90D6' },
  { name: 'nordlys', sky: [['#04122A', '#0B3044', '#2F7678'], ['#07173A', '#133F66', '#3D86A0'], ['#170F40', '#3A2A78', '#8068BC']], stars: [0.9, 1, 1.2], lys: '#8FC7CB', midt: '#73AFBA', skygge: '#5B96A6', bak: '#5F9BAA', fjell: '#2F6078', fjell2: '#28546D', frost: '#9ED6D3', strek: '#2F6474', tone: [['#0E3A4C', 0.1], ['#173A74', 0.16], ['#4A2C90', 0.3]], tre: '#6FB3B5', aurora: [['#5CF2B0', '#2BC7A0', 0.75], ['#62F0C6', '#4A9CF0', 0.85], ['#B78CFF', '#F27AD0', 0.85]] },
  { name: 'jegdor', sky: [['#2A2064', '#5B4598', '#A884C4'], ['#34286F', '#7552A4', '#CE93C2'], ['#463480', '#9A66B2', '#F3AABF']], stars: [0.7, 0.5, 0.3], rosa: [0.35, 0.65, 1], lys: '#D9C0EC', midt: '#C3A7DF', skygge: '#AB8ECF', bak: '#A98CCB', fjell: '#6E55A6', fjell2: '#624A9A', frost: '#D9C2EE', strek: '#73589F', tone: [['#3A2A7C', 0.2], ['#6A3F92', 0.06], ['#F08FB0', 0.12]], tre: '#A98ED6' },
  { name: 'femminutter', sky: [['#6A55A4', '#C187BC', '#FFB9BE'], ['#7F74BE', '#EFA2B6', '#FFD2A8'], ['#6FB6E6', '#FFD9A6', '#FFF0C2']], stars: [0.2, 0.05, 0], rosa: [1, 1, 0.6], lys: '#FFE3E4', midt: '#F9CBD6', skygge: '#E9B0C8', bak: '#E3A8C6', fjell: '#A77DB6', fjell2: '#9A70AC', frost: '#FCE0E6', strek: '#A974A4', tone: [['#8A5FAE', 0.2], ['#FFB48E', 0.08], ['#FFE08A', 0.2]], tre: '#CF9CC6' },
];

const hash = i => { const s = Math.sin(i * 127.1 + 3) * 43758.5; return s - Math.floor(s); };
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const mod = (a, b) => ((a % b) + b) % b;
function newCanvas(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; }
const disc = (c, x, y, rx, f, ry = rx) => { c.fillStyle = f; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, T); c.fill(); };
const poly = (c, f, ...p) => { c.fillStyle = f; c.beginPath(); for (let i = 0; i < p.length; i += 2) c[i ? 'lineTo' : 'moveTo'](p[i], p[i + 1]); c.closePath(); c.fill(); };

// En sovende sky på avstand
export function doze(c, x, y, s, f, kinn = '#FFB9C8') {
  c.globalAlpha = 0.6; disc(c, x - 9 * s, y + 3.6 * s, 3 * s, kinn, 2.1 * s); disc(c, x + 9 * s, y + 3.6 * s, 3 * s, kinn, 2.1 * s); c.globalAlpha = 1;
  c.strokeStyle = f; c.lineWidth = 1.7 * s; c.lineCap = 'round'; c.beginPath(); for (const d of [-5.4, 5.4]) { c.moveTo(x + (d - 2.4) * s, y); c.quadraticCurveTo(x + d * s, y + 2.8 * s, x + (d + 2.4) * s, y); } c.moveTo(x - 1.6 * s, y + 4.6 * s); c.quadraticCurveTo(x, y + 6 * s, x + 1.6 * s, y + 4.6 * s); c.stroke();
}
// Rund sky som svever. (x, y) er midten av undersida
const LUMPS = [[[-0.33, 0.12, 0.13], [-0.15, 0.25, 0.17], [0.08, 0.3, 0.2], [0.3, 0.15, 0.14]], [[-0.34, 0.13, 0.12], [-0.17, 0.22, 0.14], [0.02, 0.24, 0.16], [0.2, 0.2, 0.13], [0.36, 0.11, 0.1]], [[-0.27, 0.16, 0.18], [0.02, 0.3, 0.23], [0.29, 0.16, 0.16]], [[-0.36, 0.1, 0.1], [-0.2, 0.2, 0.15], [-0.01, 0.17, 0.12], [0.17, 0.26, 0.17], [0.36, 0.12, 0.11]]];
function cloud(c, x, y, w, R, seed, face = true) {
  const L = LUMPS[seed % 4], path = () => { c.beginPath(); for (const [a, b, r] of L) { c.moveTo(x + (a + r) * w, y - b * w); c.arc(x + a * w, y - b * w, r * w, 0, T); } c.roundRect(x - w * 0.47, y - w * 0.2, w * 0.94, w * 0.2, w * 0.1); };
  path(); c.fillStyle = R.skygge; c.fill(); c.save(); path(); c.clip(); c.fillStyle = R.midt; c.beginPath(); c.roundRect(x - w * 0.46, y - w * 0.6, w * 0.9, w * 0.53, w * 0.09); c.fill();
  c.fillStyle = R.lys; c.beginPath(); for (const [a, b, r] of L) { c.moveTo(x + (a + r) * w, y - (b + 0.03) * w); c.ellipse(x + (a - 0.015) * w, y - (b + 0.03) * w, r * 0.9 * w, r * 0.86 * w, 0, 0, T); } c.fill(); c.restore();
  if (face) doze(c, x + w * 0.03, y - w * 0.2, w / 88, R.strek);
}
// Et stykke skyhav: rad på rad med runde rygger. y(x) er toppen, og den går rundt på 1200
function billows(c, wrap, y0, amp, r0, seed, light, dark) {
  const n = Math.round(TILE / (r0 * 1.15)), at = i => [(i + 0.5) / n * TILE, y0 + Math.sin((i / n) * T * 2 + seed) * amp + hash(i + seed) * r0 * 0.35, r0 * (0.78 + hash(i + seed * 3) * 0.44)];
  c.fillStyle = dark; for (let i = 0; i < n; i++) { const [x, y, r] = at(i); wrap(x, c => { c.beginPath(); c.arc(0, y + r, r, 0, T); c.fill(); }); }
  c.fillStyle = light; for (let i = 0; i < n; i++) { const [x, y, r] = at(i); wrap(x, c => { c.beginPath(); c.ellipse(-r * 0.06, y + r * 1.02, r * 0.86, r * 0.92, 0, 0, T); c.fill(); }); }
  c.fillStyle = light; c.fillRect(0, y0 + amp + r0 * 1.3, TILE, LH * 2);
}
function peak(c, x, y, w, h, R, seed) { // en fjelltopp som en øy i skyene, med frost øverst
  const j = i => (hash(seed + i) - 0.5) * w * 0.05; poly(c, R.fjell, x - w / 2, y, x - w * 0.27 + j(1), y - h * 0.52, x - w * 0.13, y - h * 0.62, x + j(2), y - h, x + w * 0.12, y - h * 0.7, x + w * 0.24 + j(3), y - h * 0.56, x + w / 2, y);
  poly(c, R.fjell2, x + j(2), y - h, x + w * 0.12, y - h * 0.7, x + w * 0.24 + j(3), y - h * 0.56, x + w / 2, y, x + w * 0.1, y, x + w * 0.03, y - h * 0.42);
  poly(c, R.frost, x + j(2), y - h, x + w * 0.12, y - h * 0.7, x + w * 0.17, y - h * 0.63, x + w * 0.09, y - h * 0.58, x + w * 0.03, y - h * 0.68, x - w * 0.04, y - h * 0.52, x - w * 0.09, y - h * 0.62, x - w * 0.18, y - h * 0.5, x - w * 0.13, y - h * 0.62);
}
export function frostTree(c, x, y, h, f, f2) { // tynt tre med rim på
  c.strokeStyle = f; c.lineCap = 'round'; c.lineWidth = h * 0.045; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + h * 0.03, y - h * 0.5, x, y - h); for (const [q, d, l] of [[0.34, -1, 0.24], [0.46, 1, 0.25], [0.6, -1, 0.2], [0.7, 1, 0.17], [0.83, -1, 0.11]]) { c.moveTo(x + h * 0.02, y - h * q); c.quadraticCurveTo(x + d * h * l * 0.6, y - h * (q + 0.05), x + d * h * l, y - h * (q + 0.19)); } c.stroke();
  for (const [q, d, l] of [[0.34, -1, 0.24], [0.46, 1, 0.25], [0.6, -1, 0.2], [0.7, 1, 0.17], [0.83, -1, 0.11]]) disc(c, x + d * h * l, y - h * (q + 0.19), h * 0.06, f2); disc(c, x, y - h, h * 0.055, f2);
}

// Malerne: tre himler og to lag av skyhav. Himmelen er så stor som skjermen, skyhavet er 1200 bredt og går rundt
function paintSky(R, i, W, H, k) {
  const cv = newCanvas(W * k, H * k), c = cv.getContext('2d'); c.scale(k, k); const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, R.sky[i][0]); g.addColorStop(0.42, R.sky[i][1]); g.addColorStop(0.8, R.sky[i][2]); g.addColorStop(1, R.sky[i][2]); c.fillStyle = g; c.fillRect(0, 0, W, H);
  if (R.rosa) { const y = H * 0.66, h = H * (0.05 + 0.09 * i), q = c.createLinearGradient(0, y - h * 2.2, 0, y + h); q.addColorStop(0, 'rgba(255,150,176,0)'); q.addColorStop(0.7, `rgba(255,160,176,${0.75 * R.rosa[i]})`); q.addColorStop(0.88, `rgba(255,214,190,${0.9 * R.rosa[i]})`); q.addColorStop(1, 'rgba(255,190,190,0)'); c.fillStyle = q; c.fillRect(0, y - h * 2.2, W, h * 3.2); }
  if (R.aurora) aurora(c, W, H, R.aurora[i], i);
  const S = H / 400, n = Math.round(W * H / S / S / 2300 * R.stars[i]); // stjernene, tettest øverst. Noen få er store og har spisser
  for (let j = 0; j < n; j++) { const x = hash(j * 3 + i * 700) * W, y = hash(j * 3 + 1 + i * 700) ** 1.5 * H * 0.86, r = (0.5 + hash(j * 3 + 2) ** 3 * 1.5) * S; c.globalAlpha = 0.45 + hash(j + 9) * 0.5; c.fillStyle = j % 5 ? '#fff' : '#FFE9B8'; if (j % 17) disc(c, x, y, r, c.fillStyle); else { c.beginPath(); const q = 5 * S; c.moveTo(x, y - q); c.quadraticCurveTo(x, y, x + q, y); c.quadraticCurveTo(x, y, x, y + q); c.quadraticCurveTo(x, y, x - q, y); c.quadraticCurveTo(x, y, x, y - q); c.fill(); } } c.globalAlpha = 1;
  if (R.name === 'letter' && i < 2) for (let j = 0; j < 3; j++) { // tunge tordenskyer som henger ned ovenfra, tre rader bak hverandre
    const y = (i ? [104, 58, 22] : [168, 112, 56])[j] * S, r0 = [46, 54, 60][j] * S; c.fillStyle = (i ? ['#5A6CA4', '#51629A', '#48588E'] : ['#7F8CA9', '#717E9D', '#636F8F'])[j]; c.beginPath(); c.rect(0, 0, W, y); for (let x = -r0, q = j * 40; x < W + r0; x += r0 * 1.15, q++) { const r = r0 * (0.75 + hash(q) * 0.5), Y = y + (hash(q + 7) - 0.5) * r0 * 0.5; c.moveTo(x + r, Y); c.ellipse(x, Y, r, r * 0.62, 0, 0, T); } c.fill();
  }
  return cv;
}
function aurora(c, W, H, [a, b, s], i) { // to gardiner av lys, tegnet i smale striper. Dette skjer bare én gang
  const S = H / 400; for (let g = 0; g < 2; g++) { const y0 = (g ? 214 : 156) * S, step = Math.max(2, 3 * S); for (let x = -step; x < W + step; x += step) { const u = x / S / 100, y = y0 + Math.sin(u * 0.9 + g * 2 + i * 1.3) * 36 * S + Math.sin(u * 2.3 + g) * 13 * S, h = (94 + Math.sin(u * 1.7 + i + g * 3) * 34 + Math.sin(u * 7.1) * 12) * S, q = s * (0.34 + 0.3 * Math.sin(u * 3.1 + g) ** 2 + 0.22 * Math.sin(u * 11 + i)) * (g ? 0.62 : 1), l = c.createLinearGradient(0, y - h, 0, y + 12 * S); l.addColorStop(0, b + '00'); l.addColorStop(0.55, b); l.addColorStop(0.9, a); l.addColorStop(1, a + '00'); c.globalAlpha = clamp(q); c.fillStyle = l; c.fillRect(x, y - h, step + 0.5, h + 12 * S); } } c.globalAlpha = 1;
}
function paintSea(R, k) {
  const layer = (h, f) => { const cv = newCanvas(TILE * k, h * k), c = cv.getContext('2d'); c.scale(cv.width / TILE, cv.height / h); f(c, (x, g) => { for (const o of [-TILE, 0, TILE]) if (x + o > -360 && x + o < TILE + 360) { c.save(); c.translate(x + o, 0); g(c); c.restore(); } }); return [cv, h]; };
  const far = layer(190, (c, wrap) => { // fjelltoppene som øyer, og havet mellom dem
    [[150, 260, 122], [430, 190, 84], [700, 330, 150], [985, 220, 104]].forEach(([x, w, h], i) => wrap(x, c => peak(c, 0, 176, w, h, R, i * 9)));
    billows(c, wrap, 106, 9, 40, 2, R.bak, R.skygge); for (const [x, y, s] of [[300, 138, 1.5], [880, 140, 1.35]]) wrap(x, c => doze(c, 0, y, s, R.strek));
  });
  const near = layer(210, (c, wrap) => { // det nærmeste skyhavet, med tynne trær
    [[90, 74], [128, 52], [520, 84], [566, 58], [900, 66], [1105, 80]].forEach(([x, h], i) => wrap(x, c => frostTree(c, 0, 92 + (i % 3) * 5, h, R.tre, R.lys)));
    billows(c, wrap, 62, 10, 58, 5, R.midt, R.skygge); billows(c, wrap, 108, 8, 74, 8, R.lys, R.skygge); for (const [x, y, s] of [[250, 118, 2.2], [735, 112, 1.9], [1010, 160, 2.3], [470, 168, 1.8]]) wrap(x, c => doze(c, 0, y, s, R.strek));
  });
  return { far, near };
}
const MILLS = [340, 795]; // papirvindmøllene i det nærmeste laget
function mill(c, s) { // selve møllehjulet: fire brettede papirblad
  const F = ['#F6A9BE', '#FFE3A0', '#A9C8F2', '#C9B2F0']; for (let i = 0; i < 4; i++) { c.save(); c.rotate(i * T / 4); c.fillStyle = F[i]; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -s); c.quadraticCurveTo(s * 0.62, -s * 0.94, s * 0.56, -s * 0.46); c.closePath(); c.fill(); c.fillStyle = 'rgba(255,255,255,.45)'; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -s); c.lineTo(s * 0.26, -s * 0.5); c.closePath(); c.fill(); c.restore(); } disc(c, 0, 0, s * 0.13, '#fff');
}

// stage: 0, 1 eller 2. x og up: hvor dere er, i verdenspiksler, up er høyden over bunnen. low: herfra og ned dekker bakken hele skjermen
// between(c, sea): tegnes mellom fjellene og det nærmeste skyhavet (månen, hotellet på tur). sea er toppen av skyhavet i skjermpiksler
export function createHeaven() {
  let now = null, fade = 0, from = 0, to = 0, last = -1;
  const ready = (theme, W, H, dpr) => {
    const key = [theme, W, H, dpr].join('|'); if (now && now.key === key) return;
    const R = HEAVENS[theme], S = H / LH, k = Math.min(dpr, 1.5), same = now && now.theme === theme && now.S === S && now.k === k; // snus telefonen, males alt igjen
    now = { key, theme, W, H, k, S, R, skies: [], sea: same ? now.sea : paintSea(R, k * S), puffs: same ? now.puffs : [0, 1, 2, 3].map(i => { const w = [150, 200, 84, 176][i], cv = newCanvas(w * 1.06 * k * S, w * 0.6 * k * S), c = cv.getContext('2d'); c.scale(k * S, k * S); cloud(c, w * 0.53, w * 0.58, w, R, i, i !== 2); return { cv, w: w * 1.06, h: w * 0.6 }; }), hjul: same ? now.hjul : (() => { const cv = newCanvas(80 * k * S, 80 * k * S), c = cv.getContext('2d'); c.scale(k * S, k * S); c.translate(40, 40); mill(c, 36); return cv; })() };
  };
  const sky = i => now.skies[i] ||= paintSky(now.R, i, now.W, now.H, now.k);
  return {
    get fading() { return fade < 1; },
    draw(ctx, theme, { x, up = 0, z = 1, stage = 0 }, W, H, dpr, t, still, low = H, between) {
      const dt = last < 0 ? 0 : clamp(t - last, 0, 0.1), fresh = !now || now.theme !== theme; last = t; ready(theme, W, H, dpr); const { S, R } = now;
      if (fresh) { from = to = stage; fade = 1; } else if (fade >= 1 && stage !== to) { from = to; to = stage; fade = 0; } if (fade < 1) fade = still ? 1 : Math.min(1, fade + dt / 2.4); // én overtoning om gangen
      ctx.imageSmoothingQuality = 'low'; ctx.drawImage(sky(fade < 1 ? from : to), 0, 0, W, H); if (fade < 1) { ctx.globalAlpha = fade; ctx.drawImage(sky(to), 0, 0, W, H); ctx.globalAlpha = 1; }
      else { const n = [0, 1, 2].find(i => !now.skies[i]); if (n !== undefined && now.wait) sky(n); now.wait = true; } // de andre males ett bilde senere, så brettet begynner uten hakk
      const w = TILE * S, band = ([cv, h], f, top) => { // ett lag av skyhavet, bare det som er på skjermen
        const y = top, hh = h * S; if (y >= low) return; if (y + hh > 0) { const b = Math.min(1, (low - y) / hh), a = Math.max(0, -y / hh); for (let X = -mod(x * z * f, w); X < W; X += w) { const l = Math.max(0, -X / w), r = Math.min(1, (W - X) / w); if (r > l && b > a) ctx.drawImage(cv, l * cv.width, a * cv.height, (r - l) * cv.width, (b - a) * cv.height, X + l * w, y + a * hh, (r - l) * w + 0.5, (b - a) * hh); } }
        if (y + hh < low) { ctx.fillStyle = f < 0.2 ? R.bak : R.lys; ctx.fillRect(0, Math.max(0, y + hh - 1), W, low - Math.max(0, y + hh - 1)); }
      };
      const rise = up * z, farY = H * HORISONT - 96 * S + rise * 0.09, nearY = H * HORISONT + 22 * S + rise * 0.2;
      band(now.sea.far, 0.06, farY);
      // skyer som svever for seg selv, i et rutenett som aldri tar slutt. De siger forbi når dere stiger
      const gx = 330 * S, gy = 190 * S, ox = x * z * 0.13 - (still ? 0 : t * 3), oy = -rise * 0.16; for (let i = Math.floor(ox / gx) - 1; i <= (ox + W) / gx; i++) for (let j = Math.floor(oy / gy) - 1; j <= (oy + H) / gy; j++) { const q = i * 31 + j * 57; if (hash(q) < 0.42) continue; const p = now.puffs[Math.floor(hash(q + 5) * 4)], X = i * gx - ox + hash(q + 1) * gx * 0.5, Y = j * gy - oy + hash(q + 2) * gy * 0.4 + (still ? 0 : Math.sin(t * 0.5 + q) * 3 * S), k = 0.7 + hash(q + 3) * 0.4; if (X > W || X + p.w * S * k < 0 || Y > Math.min(low, farY + 90 * S) || Y + p.h * S * k < 0) continue; ctx.drawImage(p.cv, X, Y, p.w * S * k, p.h * S * k); }
      if (between) between(ctx, nearY + 62 * S, S);
      if (nearY < low) { for (const q of MILLS) for (let X = q * S - mod(x * z * 0.22, w); X < W + 60 * S; X += w) if (X > -60 * S && X < W + 60 * S) { const y = nearY + (q === 340 ? 6 : 12) * S; ctx.fillStyle = R.tre; ctx.fillRect(X - 1.6 * S, y, 3.2 * S, 100 * S); ctx.save(); ctx.translate(X, y); ctx.rotate(still ? 0.3 : t * 0.9 + q); ctx.drawImage(now.hjul, -30 * S, -30 * S, 60 * S, 60 * S); ctx.restore(); } }
      band(now.sea.near, 0.22, nearY);
      const A = R.tone[from], B = R.tone[to], tint = ([f, a], m) => { if (a * m > 0.01) { ctx.globalAlpha = a * m; ctx.fillStyle = f; ctx.fillRect(0, 0, W, low); ctx.globalAlpha = 1; } }; if (fade < 1) { tint(A, 1 - fade); tint(B, fade); } else tint(B, 1);
    },
  };
}
