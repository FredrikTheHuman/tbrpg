// «Hotell Bare Hyggelig», til film 6 og 7 og glimtene: huset utenfra (vinduene er ansiktet), hanskene, lobbyen, sengene,
// og det snacksene har på seg der. Ingenting her er slemt. Det er bare altfor glad i dere.
//
//   hotell(k, x, y, opts)     (x, y) er bakken midt foran inngangen. 500 bredt og 520 høyt når z er 1
//     z        størrelsen. lys: 0..1 hvor opplyst veggen er
//     tent     hvor mye det lyser i hvert vindu: et tall, eller (navn, i) => 0..1. Navnene: 'smil' 0-8, 'oye' 0-1, 'rute' 0-7
//     apen     øynene (rullegardinene) 0..1, look [-1..1, -1..1], brow < 0 bekymret
//     smil     -1..1 hvilken vei vinduene i munnen bøyer. prat: true mens det snakker. kinn: 0..1
//     skilt    0..1 hvor mange av bokstavene som er tent. dor: 0..1 hvor åpen inngangen er, inni(c) tegner det som er i den
//     pust     0..1 full av luft, vri: -1..1 vrikker på seg. tak: hvor mye snø det er på taket. istapp, tarer: 0..1
//     bein     0..1 reiser seg på to rør med tøfler. ga: takten den går i. kl: [time, minutt]. glans: 0 uten skinnet rundt huset
//   HOTELL: målene, for den som skal zoome inn eller løpe ut
//   hanske(c, x, y, s, opts)  en hvit hanske med messingknapp. pose: en av HAND, eller ['apen', 'flat', 0..1]
import { TAU, IN, WH, FONT, clamp, mix, hash, ink, fill, box, disc, line, poly, put, faded, tone, heart, MIENER } from './kit.js';
import { bodyOf } from '../sprites.js';
import { lys as skinn, lysende } from './kveld.js';
import { gradient, stars } from './steder.js';

export const H = { mint: '#CFEBDD', krem: '#FFF6E3', messing: '#D9A441', lilla: '#B9A3DE', rosa: '#FFC2CF', teppe: '#9C82CC', varm: '#FFD98A' };
export const HOTELL = { hoyde: 350, bredde: 210, dor: { w: 104, h: 122 }, oye: [78, -268], minst: [-232, -338], topp: -530, smil: [0, -150] };
const NAVN = [['Hotell', '#FFD3DC'], ['Bare', '#FFE9A0'], ['Hyggelig', '#FFE9A0']];

// ---------------------------------------------------------------- huset utenfra
export function hotell(k, x, y, { z = 1, lys = 1, tent = lys, apen = 1, look = [0, 0], brow = -0.15, smil = 1, prat = false, kinn = lys, skilt = lys, dor = 0, inni, pust = 0, vri = 0, tak = 1, istapp = 0, tarer = 0, bein = 0, ga = 0, kl = [5, 30], glans = 1 } = {}) {
  const { c, t } = k, L = (a, b) => tone(a, b, lys), on = typeof tent === 'function' ? (n, i) => clamp(tent(n, i)) : () => clamp(tent), B = HOTELL.bredde, T = -HOTELL.hoyde, D = HOTELL.dor;
  const mint = L('#4B5F8E', H.mint), mint2 = L('#526898', '#DDF3E8'), krem = L('#7780AE', H.krem), gull = L('#7A6C82', H.messing), plomme = L('#38345F', '#8F79C2'), snow = L('#AEB9DF', '#FFFEFA'), step = (s) => Math.max(0, Math.sin(ga + (s > 0 ? Math.PI : 0)));
  put(c, x, y, () => {
    if (lys * glans > 0.02) lysende(c, () => skinn(c, 0, -230, 470, '#FFB86A', 0.3 * lys));
    if (bein > 0.01) for (const d of [-1, 1]) { // to rør og to tøfler
      const up = step(d) * 26 * bein, fx = d * 104 + (step(d) - 0.3) * 18 * bein; line(c, 25, IN, d * 104, -(LEG + 2) * bein - 4, fx, -12 - up); line(c, 14, gull, d * 104, -(LEG + 2) * bein - 4, fx, -12 - up); line(c, 4, WH, d * 104 - 3, -(LEG + 2) * bein, fx - 3, -18 - up);
      put(c, fx + 10, -up, () => { c.beginPath(); c.moveTo(-34, 0); c.quadraticCurveTo(-38, -26, -6, -26); c.quadraticCurveTo(44, -24, 46, -4); c.quadraticCurveTo(46, 2, 38, 2); c.lineTo(-28, 2); c.closePath(); fill(c, H.lilla, 6); disc(c, 14, -25, 10, H.rosa, 5); }, -up * 0.008);
    }
    c.translate(0, -LEG * bein); c.transform(1, 0, vri * 0.05, 1, 0, 0); c.scale(1 - pust * 0.014 + Math.abs(vri) * 0.012, 1 + pust * 0.03 - Math.abs(vri) * 0.012);
    // tårnene på hver side
    for (const d of [-1, 1]) {
      box(c, d * 232 - 34, T - 40, 68, -T + 40, 4, mint, 6); c.fillStyle = mint2; c.fillRect(d * 232 - 10, T - 36, 20, -T + 34); box(c, d * 232 - 40, T - 52, 80, 16, 6, krem, 5.5);
      c.beginPath(); c.moveTo(d * 232 - 46, T - 50); c.quadraticCurveTo(d * 232 - 16, T - 78, d * 232, T - 150); c.quadraticCurveTo(d * 232 + 16, T - 78, d * 232 + 46, T - 50); c.closePath(); fill(c, plomme, 6);
      if (tak > 0.05) { c.beginPath(); c.moveTo(d * 232 - 40, T - 58); c.quadraticCurveTo(d * 232 - 15, T - 84, d * 232, T - 152); c.quadraticCurveTo(d * 232 + 15, T - 84, d * 232 + 40, T - 58); c.quadraticCurveTo(d * 232 + 26, T - 50 - 26 * tak, d * 232 + 13, T - 62); c.quadraticCurveTo(d * 232, T - 44 - 30 * tak, d * 232 - 13, T - 62); c.quadraticCurveTo(d * 232 - 26, T - 50 - 26 * tak, d * 232 - 40, T - 58); c.closePath(); fill(c, snow, 5); }
      disc(c, d * 232, T - 154, 8, gull, 5);
    }
    // taket, med gavl og klokke
    poly(c, plomme, 6, -B - 4, T, -B + 26, T - 84, B - 26, T - 84, B + 4, T); for (const q of [-28, -56]) line(c, 3.4, L('#2E2B52', '#7B66AE'), -B + 8 - q * 0.3, T + q, B - 8 + q * 0.3, T + q);
    box(c, -46, T - 172, 92, 96, 5, mint, 6); poly(c, plomme, 6, -60, T - 166, 0, T - 222, 60, T - 166); { c.beginPath(); c.moveTo(-64, T - 164); c.lineTo(0, T - 228); c.lineTo(64, T - 164); c.quadraticCurveTo(48, T - 162 + 10 * tak, 34, T - 180); c.quadraticCurveTo(16, T - 178, 0, T - 202); c.quadraticCurveTo(-16, T - 178, -34, T - 180); c.quadraticCurveTo(-48, T - 162 + 10 * tak, -64, T - 164); c.closePath(); if (tak > 0.05) fill(c, snow, 5); }
    disc(c, 0, T - 148, 25, tone('#5E6292', '#FFF1C8', Math.max(lys, 0.1)), 5.5); { const m = kl[1] / 60 * TAU, h = (kl[0] + kl[1] / 60) / 12 * TAU; line(c, 4.6, IN, 0, T - 148, Math.sin(h) * 11, T - 148 - Math.cos(h) * 11); line(c, 3.4, IN, 0, T - 148, Math.sin(m) * 18, T - 148 - Math.cos(m) * 18); }
    // snøen på mønet, i en myk kant
    if (tak > 0.05) { const h = 26 * tak; c.beginPath(); c.moveTo(-B + 14, T - 76); c.quadraticCurveTo(-B + 14, T - 88 - h, -B + 44, T - 86 - h); c.lineTo(B - 44, T - 86 - h); c.quadraticCurveTo(B - 14, T - 88 - h, B - 14, T - 76); const n = 9, w = (2 * B - 28) / n; for (let i = 0; i < n; i++) { const a = B - 14 - i * w; c.quadraticCurveTo(a - w / 2, T - 76 + (10 + hash(i + 3) * 16) * tak, a - w, T - 76); } c.closePath(); fill(c, snow, 5.5); }
    // veggen
    box(c, -B, T, 2 * B, -T, 4, mint, 6); c.fillStyle = mint2; for (let i = -5; i <= 5; i++) c.fillRect(i * 38 - 9, T + 16, 18, -T - 110);
    box(c, -B + 3, -96, 2 * B - 6, 93, 0, krem); line(c, 3.6, gull, -B + 3, -97, B - 3, -97); for (const d of [-1, 1]) box(c, d * (B - 9) - 9, T + 6, 18, -T - 8, 2, krem, 4);
    box(c, -B - 5, -15, 2 * B + 10, 15, 2, L('#5B628F', '#C9BCA8'), 5); box(c, -B - 14, T - 8, 2 * B + 28, 19, 7, krem, 5.5); line(c, 3.4, gull, -B - 4, T + 2, B + 4, T + 2);
    if (istapp > 0.02) for (let i = 0; i < 15; i++) istap(c, -B + 14 + i * 28 + (hash(i) - 0.5) * 12, T + 11, (12 + hash(i + 9) * 30) * clamp(istapp * 1.6 - hash(i + 30) * 0.6), t + i);
    // vinduene som bare er vinduer
    [[-232, T + 116, 32, 42], [232, T + 116, 32, 42], [-232, T + 218, 32, 42], [232, T + 218, 32, 42], [-140, -56, 50, 54], [140, -56, 50, 54]].forEach(([wx, wy, w, h], i) => rute(c, wx, wy, w, h, on('rute', i + 2), krem, snow));
    for (const d of [-1, 1]) { const q = on('rute', d < 0 ? 0 : 1); if (q > 0.02) skinn(c, d * 232, HOTELL.minst[1], 60, '#FFC46A', 0.5 * q); disc(c, d * 232, HOTELL.minst[1], 22, krem, 5); disc(c, d * 232, HOTELL.minst[1], 15.5, tone('#262B58', H.varm, q), 4); }
    for (const d of [-1, 1]) { const q = kinn; disc(c, d * 164, -198, 19, tone('#5F5C8C', '#FF9FB4', q), 0, 14); if (q > 0) skinn(c, d * 164, -198, 50, '#FF8FA3', 0.42 * q, 38); }
    // munnen: ni små vinduer
    const M = Array.from({ length: 9 }, (_, i) => { const q = i / 4 - 1, talk = prat ? Math.max(0, Math.sin(t * 13 - Math.abs(q) * 2.2)) * (1 - q * q * 0.7) : 0; return [q * 124, -166 + smil * (18 - 40 * q * q) + talk * 7, -Math.atan(smil * 80 * q / 124) * -0.62, 26, 28 + talk * 14, on('smil', i)]; });
    for (const [mx, my, , , , q] of M) if (q > 0.02) skinn(c, mx, my, 52, '#FFB45E', 0.5 * q);
    for (const [mx, my, r, w, h, q] of M) put(c, mx, my, () => { box(c, -w / 2 - 4, -h / 2 - 4, w + 8, h + 8, 7, krem, 4.6); box(c, -w / 2, -h / 2, w, h, 4, tone('#262B58', H.varm, q), 3.6); if (q > 0.3) faded(c, 0.7 * q, () => box(c, -w / 2 + 4, -h / 2 + 4, w - 8, h * 0.36, 3, '#FFF3C4')); }, -r);
    // øynene: to store buevinduer med rullegardin
    for (const [i, d] of [-1, 1].entries()) put(c, d * HOTELL.oye[0], HOTELL.oye[1], () => {
      const q = on('oye', i), bue = (g) => { c.beginPath(); c.roundRect(-34 - g, -46 - g, 68 + 2 * g, 90 + 2 * g, [34 + g, 34 + g, 5, 5]); };
      if (q > 0.02) skinn(c, 0, 0, 120, '#FFC06A', 0.55 * q); bue(8); fill(c, krem, 5.5); bue(0); fill(c, tone('#262B58', H.varm, q), 5); c.save(); bue(-1); c.clip();
      if (q > 0.03) { faded(c, 0.8 * q, () => disc(c, 0, 26, 44, '#FFF0BE', 0, 36)); const px = look[0] * 12, py = 6 + look[1] * 14; faded(c, q, () => { disc(c, px, py, 17, '#4A2F4E', 0, 22); disc(c, px + 6, py - 9, 6.4, WH); disc(c, px - 6, py + 8, 3.2, WH); }); }
      const blunk = (t + 1.2) % 4.1 < 0.13 && apen > 0.4 ? 1 : 0, low = -48 + 94 * (1 - clamp(apen) * (1 - blunk)); put(c, 0, low, () => { c.fillStyle = L('#5C5490', H.lilla); c.fillRect(-60, -130, 120, 130); for (let j = 1; j < 8; j++) line(c, 2.4, L('#4C4580', '#A48DCF'), -60, -j * 13, 60, -j * 13); line(c, 5, IN, -60, 0, 60, 0); if (low > -40) disc(c, 0, 5, 4.4, gull, 3.4); }, d * brow * -0.55); c.restore(); bue(0); ink(c, 5);
      box(c, -48, 46, 96, 13, 6, krem, 5); c.beginPath(); c.moveTo(-46, 47); c.quadraticCurveTo(-40, 35, -22, 40); c.quadraticCurveTo(0, 33, 24, 40); c.quadraticCurveTo(42, 35, 46, 47); c.closePath(); fill(c, snow, 4.4);
      if (tarer > 0.02) for (const [a, w] of [[-27, 0.7], [-6, 1], [22, 0.82]]) istap(c, a, 59, 40 * w * clamp(tarer * 1.5 - (1 - w)), t + a, 1.35);
      put(c, 0, -61, () => { box(c, -45, -6, 90, 13, 6, L('#6A6FA0', '#E9C27A'), 5); c.beginPath(); c.moveTo(-45, -3); c.quadraticCurveTo(-34, -19, 0, -17); c.quadraticCurveTo(34, -19, 45, -3); c.closePath(); fill(c, snow, 4.6); }, d * brow * -0.62);
    });
    // inngangen: to dørblader og en matte
    const arch = (g) => { c.beginPath(); c.roundRect(-D.w / 2 - g, -D.h - g, D.w + 2 * g, D.h + g, [D.w / 2 + g, D.w / 2 + g, 0, 0]); }, warm = Math.max(dor, 0);
    arch(12); fill(c, krem, 5.5); arch(5); fill(c, gull, 3.6); arch(0); fill(c, tone('#2B2A55', '#FFD27A', Math.max(lys, warm)), 5);
    if (dor > 0.01) { c.save(); arch(-1); c.clip(); disc(c, 0, 10, 62, '#FFF3C4', 0, 116); c.fillStyle = H.teppe; c.beginPath(); c.moveTo(-18, -26); c.lineTo(18, -26); c.lineTo(44, 4); c.lineTo(-44, 4); c.closePath(); c.fill(); inni?.(c); c.restore(); }
    for (const d of [-1, 1]) { // bladene, hengslet ytterst
      c.save(); c.translate(d * D.w / 2, 0); c.transform(1 - 0.84 * clamp(dor), d * 0.06 * dor, 0, 1, 0, 0); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -D.h + D.w / 2); c.quadraticCurveTo(-d * 3, -D.h + 3, -d * D.w / 2, -D.h); c.lineTo(-d * D.w / 2, 0); c.closePath(); fill(c, L('#575086', H.lilla), 5);
      box(c, d < 0 ? 11 : -41, -76, 30, 58, 5, L('#4B4478', '#A48DCF'), 3.6); disc(c, -d * 42, -46, 5.4, gull, 3.8); c.restore();
    }
    disc(c, 0, -D.h - 17, 12, tone('#6A6FA0', '#FFE9A0', Math.max(lys, warm)), 5); if (Math.max(lys, warm) > 0.05) skinn(c, 0, -D.h - 17, 60, '#FFC46A', 0.5 * Math.max(lys, warm));
    if (bein < 0.02) box(c, -82, -8, 164, 14, 6, L('#6A5F9C', H.teppe), 5);
    navn(c, 0, T - 33, 436, skilt, gull);
  }, 0, z);
}
// Fjellet om natta. klart: 0 = snøstorm, 1 = stjerner. gry: 0..1 en tynn stripe lys i horisonten. topp: der fjelltoppen er
export function fjell(k, { klart = 0, gry = 0, topp = [170, -118], bunn = 210 } = {}) {
  const { c } = k, [x, y] = topp; gradient(k, [[0, tone('#1B2050', '#0F1238', klart)], [0.62, tone('#39417A', tone2('#2A3169', '#5B4A8C', gry), klart)], [1, tone('#59639E', tone2('#4C558F', '#F6B58A', gry), klart)]], -300, bunn - 20); if (klart > 0) stars(k, 60, 60, klart * (1 - gry * 0.4)); const v = k.view;
  for (const [a, b, w, f, s] of [[x - 330, y + 96, 260, '#39407A', '#6A73AC'], [x + 330, y + 60, 280, '#39407A', '#6A73AC'], [x, y, 330, '#444C88', '#C3CDEF']]) {
    c.beginPath(); c.moveTo(a - w, bunn + 40); c.quadraticCurveTo(a - w * 0.4, b + (bunn - b) * 0.55, a - 15, b + 3); c.quadraticCurveTo(a, b - 9, a + 15, b + 3); c.quadraticCurveTo(a + w * 0.4, b + (bunn - b) * 0.5, a + w, bunn + 40); c.closePath(); c.fillStyle = f; c.fill();
    c.beginPath(); c.moveTo(a - 15, b + 3); c.quadraticCurveTo(a, b - 9, a + 15, b + 3); c.quadraticCurveTo(a + 34, b + 40, a + 62, b + 70); c.lineTo(a + 34, b + 62); c.lineTo(a + 18, b + 88); c.lineTo(a - 4, b + 58); c.lineTo(a - 24, b + 92); c.lineTo(a - 38, b + 60); c.lineTo(a - 62, b + 74); c.quadraticCurveTo(a - 34, b + 40, a - 15, b + 3); c.closePath(); c.fillStyle = s; c.fill();
  }
  c.fillStyle = '#39407A'; c.fillRect(v.l, bunn, v.w, Math.max(0, v.b - bunn));
  if (gry > 0) { lysende(c, () => { skinn(c, x * 0.3, bunn, 640, '#FF8E5E', 0.5 * gry, 100); skinn(c, x * 0.3, bunn, 520, '#FFD98A', 0.6 * gry, 26); }); faded(c, gry, () => line(c, 4.5, '#FFEFC4', v.l, bunn, v.r, bunn)); }
}
const rgb = (s) => (s[0] === '#' ? s : '#' + s.match(/\d+/g).map((q) => (+q).toString(16).padStart(2, '0')).join('')), tone2 = (a, b, q) => rgb(tone(a, b, q));
function rute(c, x, y, w, h, q, frame, snow) {
  if (q > 0.02) skinn(c, x, y, w * 1.7, '#FFC46A', 0.4 * q);
  box(c, x - w / 2 - 5, y - h / 2 - 5, w + 10, h + 10, 6, frame, 5); box(c, x - w / 2, y - h / 2, w, h, 3, tone('#262B58', H.varm, q), 3.8); line(c, 3.6, frame, x, y - h / 2 + 3, x, y + h / 2 - 3); line(c, 3.6, frame, x - w / 2 + 3, y - 2, x + w / 2 - 3, y - 2);
  c.beginPath(); c.moveTo(x - w / 2 - 8, y + h / 2 + 7); c.quadraticCurveTo(x - w / 4, y + h / 2 - 7, x + 2, y + h / 2); c.quadraticCurveTo(x + w / 3, y + h / 2 - 6, x + w / 2 + 8, y + h / 2 + 7); c.closePath(); fill(c, snow, 4);
}
function istap(c, x, y, l, t, w = 1) { // med en dråpe som blinker ytterst
  if (l < 2) return; c.beginPath(); c.moveTo(x - 6.5 * w, y); c.quadraticCurveTo(x - 3 * w, y + l * 0.5, x, y + l); c.quadraticCurveTo(x + 3 * w, y + l * 0.5, x + 6.5 * w, y); c.closePath(); fill(c, '#C9ECFA', 3.6); line(c, 2.2 * w, WH, x - 2 * w, y + 3, x - 1.2 * w, y + l * 0.5);
}
const LEG = 62; // så høyt er det på tå
// Navnet på taket, bokstav for bokstav. on: 0..1 så mange som er tent. Den nyeste blinker til
function navn(c, x, y, w, on, rail) {
  c.font = `900 44px ${FONT}`; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; const gap = 13, wide = NAVN.reduce((s, [q]) => s + c.measureText(q).width, 0) + gap * 2, u = w / wide, all = NAVN.reduce((s, [q]) => s + q.length, 0), lit = on * all;
  put(c, x, y, () => {
    for (const q of [-27, -4]) { line(c, 8, IN, -wide / 2 - 14, q, wide / 2 + 14, q); line(c, 3.4, rail, -wide / 2 - 14, q, wide / 2 + 14, q); }
    const glyphs = []; let X = -wide / 2, i = 0; for (const [word, f] of NAVN) { let part = ''; for (const ch of word) { glyphs.push([ch, X + c.measureText(part).width, f, clamp(lit - i++)]); part += ch; } X += c.measureText(word).width + gap; }
    if (on > 0.02) { const far = glyphs[Math.min(all - 1, Math.floor(lit))][1]; for (let q = -wide / 2; q < far + 10; q += 62) skinn(c, q + 20, -15, 74, '#FFB45E', 0.34); }
    c.lineJoin = 'round'; c.lineWidth = 15; c.strokeStyle = IN; for (const [ch, gx] of glyphs) c.strokeText(ch, gx, 0);
    for (const [ch, gx, f, q] of glyphs) { c.fillStyle = tone('#6B6596', f, q); c.fillText(ch, gx, 0); if (q > 0 && q < 1) faded(c, Math.sin(q * Math.PI), () => { c.fillStyle = WH; c.fillText(ch, gx, 0); }); }
  }, 0, u);
}

// ---------------------------------------------------------------- hanskene
// Fingrene: tre med vinkel og lengde, og så tommelen. Peker opp når rot er 0
export const HAND = {
  apen: [-0.42, 25, 0, 29, 0.42, 25, -1.35, 21], flat: [-0.12, 27, 0, 30, 0.12, 27, -0.7, 14], pek: [-0.1, 33, 0.1, 7, 0.2, 6, -0.5, 9], tommel: [0.9, 9, 0.95, 9, 1, 8, -0.15, 28],
  grip: [-0.15, 11, 0, 12, 0.15, 11, -0.7, 10], slapp: [0.5, 17, 0.62, 18, 0.78, 16, -0.35, 13], klyp: [-0.5, 21, 0.1, 9, 0.3, 8, -0.95, 20],
};
export function hanske(c, x, y, s = 1, { pose = 'apen', rot = 0, flip = 1, squash = 1 } = {}) {
  const P = Array.isArray(pose) ? mix(HAND[pose[0]], HAND[pose[1]], clamp(pose[2])) : HAND[pose];
  put(c, x, y, () => {
    const seg = (g) => { for (let i = 0; i < 4; i++) { const a = P[i * 2], l = P[i * 2 + 1], bx = i < 3 ? (i - 1) * 13 : -15, by = i < 3 ? -11 : 6; line(c, (i === 3 ? 14 : 15) + g, g ? IN : WH, bx, by, bx + Math.sin(a) * l, by - Math.cos(a) * l); } c.beginPath(); c.roundRect(-21 - g / 2, -17 - g / 2, 42 + g, 37 + g, 14); c.fillStyle = g ? IN : WH; c.fill(); };
    c.beginPath(); c.roundRect(-17, 17, 34, 15, 6); fill(c, '#EDE7F6', 4.6); seg(9); seg(0);
    for (const d of [-6.5, 6.5]) line(c, 2.6, '#C9C1DD', d, -14 - Math.min(P[1], 10) * 0.2, d, -4); disc(c, 1, 24, 5.4, H.messing, 3.6); disc(c, -0.6, 22.6, 1.5, '#FFF1C8');
  }, rot, s * flip * (2 - squash), s * squash);
}

// ---------------------------------------------------------------- inne: tapet, lamper og en lysekrone som snakker for huset
export function tapet(k, { gulv = 150, lys = 1, y0 = -290 } = {}) {
  const { c, view: v } = k, L = (a, b) => tone(a, b, lys), g = c.createLinearGradient(0, y0, 0, gulv); g.addColorStop(0, L('#3B4880', '#BFE3D6')); g.addColorStop(1, L('#566A9E', '#E6F6EC')); c.fillStyle = g; c.fillRect(v.l, v.t, v.w, gulv - v.t);
  c.fillStyle = L('#6470A4', H.krem); for (let x = Math.floor(v.l / 72) * 72; x < v.r; x += 72) c.fillRect(x, v.t, 30, gulv - v.t);
  faded(c, 0.55, () => { for (let i = 0, y = gulv - 104; y > v.t - 40; i++, y -= 78) for (let x = Math.floor(v.l / 72) * 72 + 51; x < v.r + 20; x += 72) heart(c, x, y - (Math.round(x / 72) % 2 ? 38 : 0), 7, L('#4C5A92', '#A9D8C6'), 0); });
  c.fillStyle = L('#5C5890', '#EBD9F0'); c.fillRect(v.l, gulv - 62, v.w, 62); line(c, 12, IN, v.l, gulv - 63, v.r, gulv - 63); line(c, 5.5, L('#8A7A78', H.messing), v.l, gulv - 63, v.r, gulv - 63); for (let x = Math.floor(v.l / 96) * 96 + 12; x < v.r; x += 96) box(c, x, gulv - 48, 72, 36, 5, L('#514C84', '#DCC6E8'), 3);
  const f = c.createLinearGradient(0, gulv, 0, gulv + 130); f.addColorStop(0, L('#5B4E8A', '#A98FD6')); f.addColorStop(1, L('#3F3768', '#866BB8')); c.fillStyle = f; c.fillRect(v.l, gulv, v.w, v.b - gulv);
  faded(c, 0.5, () => { for (let r = 0, y = gulv + 26; y < v.b && r < 9; r++, y += 34 + r * 4) for (let x = Math.floor(v.l / 84) * 84 + (r % 2) * 42; x < v.r + 20; x += 84) heart(c, x, y, 6 + r, L('#6A5C9C', '#C3AEE6'), 0); });
  line(c, 9, IN, v.l, gulv, v.r, gulv); line(c, 3.6, L('#8A7A78', H.messing), v.l, gulv, v.r, gulv);
}
// Vegglampe med kinn. on: 0..1, sov: øynene igjen
export function lampe(c, x, y, on = 1, t = 0, { sov = false, s = 1 } = {}) {
  put(c, x, y, () => {
    if (on > 0.02) skinn(c, 0, -8, 150, '#FFC46A', 0.55 * on);
    line(c, 11, IN, 0, 42, 0, 18); line(c, 5, H.messing, 0, 42, 0, 18); disc(c, 0, 44, 12, H.messing, 4.6, 8);
    poly(c, tone('#8E7FB0', '#FFE3A6', on), 5.5, -21, -30, 21, -30, 35, 20, -35, 20); line(c, 4, tone('#6E6194', H.rosa, on), -31, 13, 31, 13);
    disc(c, -20, 4, 5.6, tone('#7E6FA0', '#FF9FB4', on), 0, 4); disc(c, 20, 4, 5.6, tone('#7E6FA0', '#FF9FB4', on), 0, 4);
    for (const d of [-10, 10]) { if (sov || on < 0.4) { c.beginPath(); c.moveTo(d - 5, -5); c.quadraticCurveTo(d, 0, d + 5, -5); ink(c, 3.4); } else disc(c, d, -5, 3.6, IN, 0, 4.6); } c.beginPath(); c.moveTo(-6, 4); c.quadraticCurveTo(0, sov ? 7 : 11, 6, 4); ink(c, 3.4);
  }, Math.sin(t * 1.7 + x) * 0.012, s);
}
// Lysekrona i lobbyen: hodet til huset når man er inne. Snoren går opp til y0
export function lysekrone(c, x, y, t, { y0 = -400, on = 1, prat = false, glad = 1, look = [0, 0], svai = 0 } = {}) {
  put(c, x, y0, () => { const D = y - y0; line(c, 8, IN, 0, 0, 0, D - 58); line(c, 3.4, H.messing, 0, 0, 0, D - 58);
    put(c, 0, D, () => {
      skinn(c, 0, 10, 300, '#FFC46A', 0.55 * on); for (const d of [-1, 1]) { c.beginPath(); c.moveTo(d * 30, 18); c.quadraticCurveTo(d * 86, 40, d * 104, -10); ink(c, 13); ink(c, 6, H.messing); }
      for (const [a, b] of [[-104, -16], [104, -16], [-62, -40], [62, -40]]) { box(c, a - 6, b - 16, 12, 20, 3, WH, 4); const f = 13 + Math.sin(t * 9 + a) * 1.6; disc(c, a, b - 25, 14, 'rgba(255,214,120,.5)'); c.beginPath(); c.moveTo(a - 6, b - 19); c.quadraticCurveTo(a - 5, b - 27, a, b - 20 - f); c.quadraticCurveTo(a + 5, b - 27, a + 6, b - 19); c.closePath(); fill(c, '#FFC531', 3.4); disc(c, a, b + 5, 9, H.messing, 4, 5); }
      for (const d of [-1, 1]) line(c, 5, H.messing, d * 62, -34, d * 34, -8); disc(c, 0, 0, 47, '#FFE9B8', 6, 44); disc(c, -12, -18, 16, '#FFF8E0', 0, 11); box(c, -17, -58, 34, 17, 6, H.messing, 5);
      for (let i = 0; i < 7; i++) { const a = (i - 3) * 17, q = 44 - Math.abs(i - 3) * 6; line(c, 3, IN, a, q - 4, a, q + 6); c.beginPath(); c.moveTo(a, q + 4); c.lineTo(a + 6, q + 14); c.lineTo(a, q + 24); c.lineTo(a - 6, q + 14); c.closePath(); fill(c, i % 2 ? H.rosa : '#CDEBF7', 3.4); }
      disc(c, -28, 9, 9, '#FF9FB4', 0, 6.4); disc(c, 28, 9, 9, '#FF9FB4', 0, 6.4); const b = (t + 0.4) % 3.4 < 0.12;
      for (const d of [-1, 1]) { if (glad > 0.8 && !b) { c.beginPath(); c.moveTo(d * 16 - 8, 1); c.quadraticCurveTo(d * 16, -14, d * 16 + 8, 1); ink(c, 5); } else disc(c, d * 16 + look[0] * 5, -3 + look[1] * 5, 5.6, IN, 0, b ? 1.4 : 7.6); }
      const m = prat ? 5 + Math.abs(Math.sin(t * 11)) * 9 : 6 + glad * 5; c.beginPath(); c.moveTo(-14, 11); c.quadraticCurveTo(0, 15, 14, 11); c.quadraticCurveTo(12, 11 + m * 2, 0, 11 + m * 2); c.quadraticCurveTo(-12, 11 + m * 2, -14, 11); c.closePath(); fill(c, '#B3262F', 4);
    }); }, svai);
}

// ---------------------------------------------------------------- senga, sett forfra. (x, y) er gulvet midt under
// folk: [{ i, ... }] tegnes av paint(plass) med munnen like over teppekanten. dyne: 0 = brettet ned, 1 = pent oppunder haka
export function seng(c, x, y, w, { lys = 1, dyne = 1, pute = 1, bak } = {}) {
  const L = (a, b) => tone(a, b, lys), h = 118;
  put(c, x, y, () => {
    c.beginPath(); c.roundRect(-w / 2, -h, w, h - 8, [Math.min(54, w * 0.3), Math.min(54, w * 0.3), 4, 4]); fill(c, L('#7B6AA8', '#C9B4EA'), 6); heart(c, 0, -h + 19, 9, L('#8E6E9C', '#FF9FB4'), 4); for (const d of [-1, 1]) { line(c, 13, IN, d * w / 2, -h + 34, d * w / 2, 4); line(c, 6, L('#A08A78', H.messing), d * w / 2, -h + 34, d * w / 2, 4); disc(c, d * w / 2, -h + 28, 9, L('#A08A78', H.messing), 5); }
    if (pute > 0) { const pw = w - 34; c.beginPath(); c.moveTo(-pw / 2, -88); c.quadraticCurveTo(0, -88 - 13 * pute, pw / 2, -88); c.quadraticCurveTo(pw / 2 + 10, -64, pw / 2, -40); c.lineTo(-pw / 2, -40); c.quadraticCurveTo(-pw / 2 - 10, -64, -pw / 2, -88); c.closePath(); fill(c, L('#AEB4DC', WH), 5); }
    bak?.(c);
    const top = mix(-26, -44, dyne); c.beginPath(); c.moveTo(-w / 2 + 6, 0); c.lineTo(-w / 2 + 2, top + 8); c.quadraticCurveTo(-w / 4, top - 7, 0, top); c.quadraticCurveTo(w / 4, top + 7, w / 2 - 2, top + 2); c.lineTo(w / 2 - 6, 0); c.closePath(); fill(c, L('#6A5C9C', H.lilla), 5.5);
    c.save(); c.clip(); for (let i = -6; i <= 6; i++) for (let j = 0; j < 2; j++) heart(c, i * 30 + (j % 2) * 15, top + 23 + j * 17, 5.4, L('#7D6FAE', '#D3C3F0'), 0); c.restore();
    c.beginPath(); c.moveTo(-w / 2 + 2, top + 8); c.quadraticCurveTo(-w / 4, top - 7, 0, top); c.quadraticCurveTo(w / 4, top + 7, w / 2 - 2, top + 2); c.lineTo(w / 2 - 2, top + 13); c.quadraticCurveTo(w / 4, top + 18, 0, top + 11); c.quadraticCurveTo(-w / 4, top + 4, -w / 2 + 2, top + 19); c.closePath(); fill(c, L('#AEB4DC', WH), 4.4);
    box(c, -w / 2 - 3, -9, w + 6, 13, 6, L('#A08A78', H.messing), 5);
  });
}

// ---------------------------------------------------------------- det snacksene har på seg
// Regner om fra figurens egne mål (se BODY i sprites.js) til scenen. Følger med på vinkel og klem
const paa = (c, char, x, y, size, rot, squash, paint) => put(c, x, y, () => { const u = size * 0.9 / 128, v = size / 142; c.scale(u * (2 - squash), v * squash); c.translate(0, -71); paint(bodyOf(char)); }, rot);
const BR = { 0: 40, 1: 46, 3: 40, 4: 40, 5: 42, 6: 52, 7: 44, 11: 32 }; // halve bredden der skjerfet sitter
export function skjerf(c, char, x, y, size, t, { rot = 0, squash = 1, farge = H.lilla, kant = WH, vind = 0, q = 1, way = -1 } = {}) {
  paa(c, char, x, y, size, rot, squash, (b) => {
    const Y = Math.min(b.fy + 27, 55), W = (BR[char] || 46) * q, wave = (i) => Math.sin(t * (vind > 0.3 ? 15 : 3) - i * 1.5) * (3 + vind * 7) * (i / 3), at = (i) => [way * (W * 0.62 + i * 15 * vind + i * 2), Y + 5 + i * 13 * (1 - vind) + wave(i) * (vind > 0.3 ? 1 : 0.4)];
    const tail = () => { c.beginPath(); c.moveTo(...at(0)); for (let i = 1; i < 4; i++) c.lineTo(...at(i)); }; if (q > 0.7) { tail(); c.lineCap = c.lineJoin = 'round'; c.lineWidth = 23; c.strokeStyle = IN; c.stroke(); tail(); c.lineWidth = 13; c.strokeStyle = farge; c.stroke(); disc(c, ...at(3), 4.5, kant); }
    c.beginPath(); c.moveTo(-W, Y - 8); c.quadraticCurveTo(0, Y + 1, W, Y - 8); c.quadraticCurveTo(W + 5, Y, W, Y + 7); c.quadraticCurveTo(0, Y + 17, -W, Y + 7); c.quadraticCurveTo(-W - 5, Y, -W, Y - 8); c.closePath(); fill(c, farge, 7.5); for (const s of [-0.6, -0.2, 0.2, 0.6]) line(c, 5, kant, W * s - 2, Y - 3 + 5 * (1 - s * s), W * s + 2, Y + 6 + 5 * (1 - s * s));
  });
}
export function natthue(c, char, x, y, size, t, { rot = 0, squash = 1, farge = '#8FA8E8', skeiv = 0 } = {}) {
  paa(c, char, x, y, size, rot, squash, (b) => put(c, 4 + skeiv * 12, b.top + 3, () => {
    const s = Math.sin(t * 2.2) * 3; c.beginPath(); c.moveTo(-40, 0); c.quadraticCurveTo(-26, -58, 12, -58); c.quadraticCurveTo(58, -54, 66, -10 + s); c.quadraticCurveTo(44, -30, 38, 0); c.closePath(); fill(c, farge, 8); c.fillStyle = '#FFF1B8'; for (const [a, d] of [[-10, -26], [16, -40], [18, -14], [44, -34]]) { c.beginPath(); c.arc(a, d, 4, 0, TAU); c.fill(); }
    disc(c, 67, -4 + s, 11, WH, 7); c.beginPath(); c.roundRect(-46, -11, 90, 21, 10); fill(c, WH, 7.5);
  }, 0.08 + skeiv * 0.3, 0.86));
}
export function sengehaar(c, char, x, y, size, t, i, { rot = 0, squash = 1 } = {}) { // tuster som stikker ut under nattlua. Tegnes før den
  paa(c, char, x, y, size, rot, squash, (b) => { for (let j = 0; j < 4; j++) { const d = j % 2 ? 1 : -1, l = 17 + hash(i + j * 5) * 13, X = 4 + d * (27 + (j > 1 ? 7 : 0)), Y = b.top + 4 + (j > 1 ? 7 : -5), up = 0.9 - (j > 1 ? 0.75 : 0) + (hash(i * 3 + j) - 0.5) * 0.7, ex = X + d * Math.cos(up) * l, ey = Y - Math.sin(up) * l + Math.sin(t * 5 + j + i) * 1.5; for (const [w, f] of [[15, IN], [6.5, tone('#7A4A3A', '#E8B070', hash(i + 1))]]) { c.beginPath(); c.moveTo(X, Y); c.quadraticCurveTo(X + d * l * 0.7, Y + 4, ex, ey); ink(c, w, f); } } });
}
export function snohaug(c, char, x, y, size, q, { rot = 0, squash = 1 } = {}) { // snøen de har fått på hodet. q: 0..1 hvor mye som er igjen
  if (q <= 0.03) return;
  paa(c, char, x, y, size, rot, squash, (b) => put(c, 8, b.top - 14, () => { c.beginPath(); c.moveTo(-46, 16); c.quadraticCurveTo(-56, -8, -32, -14); c.quadraticCurveTo(-24, -40, 2, -36); c.quadraticCurveTo(26, -48, 38, -22); c.quadraticCurveTo(62, -14, 50, 14); c.quadraticCurveTo(30, 6, 18, 17); c.quadraticCurveTo(-4, 8, -20, 19); c.quadraticCurveTo(-34, 10, -46, 16); c.closePath(); fill(c, '#F6F8FF', 7.5); }, 0, q));
}
MIENER.kos = (c) => { for (const d of [-17, 17]) { c.beginPath(); c.moveTo(d - 7, 0); c.quadraticCurveTo(d, 7, d + 7, 0); ink(c, 4.6); } c.beginPath(); c.moveTo(-6, 9); c.quadraticCurveTo(0, 15, 6, 9); ink(c, 4.4); }; // sover og smiler
MIENER.skeptisk = (c, t) => { c.fillStyle = IN; for (const d of [-17, 17]) { c.beginPath(); c.ellipse(d, 1, 6.4, (t % 2.6) < 0.12 ? 1.4 : 5.6, 0, 0, TAU); c.fill(); } line(c, 4.6, IN, -27, -11, -10, -11); line(c, 4.6, IN, 10, -13, 27, -18); c.beginPath(); c.moveTo(-7, 13); c.quadraticCurveTo(0, 9, 8, 14); ink(c, 4.4); }; // hvor lenge skal dette vare?
