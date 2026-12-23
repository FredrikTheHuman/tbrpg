/** Trykk på strømlærekomponentene: koblingssymbol på oversiden, navn og verdi på frontkanten, batterier, kompasskive og fargeringer. */
import { MERKE, rrekt, strek, tekst, TRYKK, type C, type Tegner } from './equipment-trykk.ts';
import { MERKE_EKSTRA, TRYKK_EKSTRA } from './equipment-trykk-ekstra.ts';
import { MERKE_FAG } from './equipment-trykk-fag.ts';

const B = '#262a2d', R = '#a81d1b', S = 0.55;
type Data = string | undefined;

/** Oversiden: ledningen fra pol til pol ned langs forkanten med koblingssymbolet i midten. z regnes fra midten av sokkelen. */
function topp(poler: [number, number, string?][], ys: number, bredde: number, symbol: (c: C, x: number, y: number) => void, ekstra?: (c: C, x: number, y: number, d: Data) => void): Tegner<Data> {
  return (c, b, h, d) => {
    const x = b / 2, y = h / 2, Y = y + ys; c.strokeStyle = B; c.lineWidth = S; c.lineJoin = 'round';
    poler.forEach(([px, pz, p]) => {
      const s = Math.sign(px); c.beginPath(); c.moveTo(x + px, y + pz + 8.6); c.lineTo(x + px, Y - 1.6); c.arcTo(x + px, Y, x + px - s * 1.6, Y, 1.6); c.lineTo(x + s * bredde, Y); c.stroke();
      if (p) tekst(c, p, x + px + s * 0, y + pz - 12.4, p === '+' || p === '−' ? 6 : 3.6, p === '+' ? R : B, { v: 700 });
    });
    symbol(c, x, Y); ekstra?.(c, x, y, d);
  };
}
/** Frontkanten: navnet til venstre, verdien til høyre. `data` er «verdi|liten tekst». */
const front = (navn: string, standard = ''): Tegner<Data> => (c, b, h, d) => {
  const [v, liten] = (d ?? standard).split('|'); tekst(c, navn, 0.6, h / 2 + 0.2, 4.1, B, { a: 'left', v: 700, sperr: 0.12 });
  if (v) tekst(c, v, b - 0.6, h / 2 + 0.1, 5.2, B, { a: 'right', v: 700 }); if (liten) { c.font = '700 7.2px Arial'; tekst(c, liten, b - 6 - v.length * 3.9, h / 2 + 0.7, 2.9, '#5a6064', { a: 'right' }); }
};

const sirkel = (c: C, x: number, y: number, r: number, fyll = false) => { c.beginPath(); c.arc(x, y, r, 0, 7); if (fyll) { c.fillStyle = B; c.fill(); } else { c.strokeStyle = B; c.lineWidth = S; c.stroke(); } };
const linje = (c: C, p: number[], t = S, farge = B) => { c.strokeStyle = farge; c.lineWidth = t; c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); };
const pil = (c: C, x0: number, y0: number, x1: number, y1: number, s = 1.7) => { linje(c, [x0, y0, x1, y1], 0.45); const a = Math.atan2(y1 - y0, x1 - x0); c.fillStyle = B; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x1 - s * Math.cos(a - 0.42), y1 - s * Math.sin(a - 0.42)); c.lineTo(x1 - s * Math.cos(a + 0.42), y1 - s * Math.sin(a + 0.42)); c.fill(); };
const rekt = (c: C, x: number, y: number, b = 15, h = 5) => { c.strokeStyle = B; c.lineWidth = S; c.strokeRect(x - b / 2, y - h / 2, b, h); };
const trekant = (c: C, x: number, y: number, fyll = true) => { // peker mot minus (venstre)
  c.beginPath(); c.moveTo(x + 3, y - 3.2); c.lineTo(x + 3, y + 3.2); c.lineTo(x - 2.6, y); c.closePath(); c.strokeStyle = B; c.lineWidth = S; c.stroke(); if (fyll) { c.fillStyle = B; c.fill(); } linje(c, [x - 2.6, y - 3.3, x - 2.6, y + 3.3], 0.75); linje(c, [x - 7, y, x + 7, y]);
};
const bokstav = (t: string) => (c: C, x: number, y: number) => { sirkel(c, x, y, 5); tekst(c, t, x, y + 0.2, 4.4, B, { v: 700 }); };
const polAB: [number, number, string][] = [[-42, 2, ''], [42, 2, '']], polPM = (z = 2): [number, number, string][] => [[-42, z, '−'], [42, z, '+']];

export const RINGFARGE = ['#121213', '#54270f', '#ac1217', '#d95f0c', '#e2bd16', '#1d7433', '#1a489a', '#652d8b', '#77797b', '#ecebe5'];
/** Fire ringer: to sifre, tierpotens og toleranse (gull, ±5 %). */
export function fargeringer(ohm: number): string[] {
  let e = Math.floor(Math.log10(ohm) + 1e-9) - 1, n = Math.round(ohm / 10 ** e); if (n >= 100) { n = Math.round(n / 10); e++; }
  return [RINGFARGE[Math.floor(n / 10)], RINGFARGE[n % 10], e >= 0 ? RINGFARGE[Math.min(9, e)] : e === -1 ? 'gull' : 'sølv', 'gull'];
}

export const TRYKK_STROM: Record<string, Tegner<Data>> = {
  motstand_ringer(c, b, h, d) { // d = «ohm|svidd 0..1»
    const [o, sv] = (d ?? '47|0').split('|').map(Number), F = fargeringer(o || 47); c.fillStyle = '#c9b183'; c.fillRect(0, 0, b, h);
    for (let i = 0; i < 400; i++) { c.fillStyle = i % 2 ? 'rgba(120,90,50,0.05)' : 'rgba(255,245,220,0.05)'; c.fillRect(0, (i * 0.618 % 1) * h, b, 0.12); }
    [0.155, 0.335, 0.475, 0.845].forEach((v, i) => { const y = h * (1 - v), t = i === 3 ? 2.5 : 2.7; if (F[i] === 'gull' || F[i] === 'sølv') { const g = c.createLinearGradient(0, y - t / 2, 0, y + t / 2); const [m, l] = F[i] === 'gull' ? ['#a07a2c', '#c79d45'] : ['#8f9294', '#b9bcbe']; g.addColorStop(0, m); g.addColorStop(0.5, l); g.addColorStop(1, m); c.fillStyle = g; } else c.fillStyle = F[i]; c.fillRect(0, y - t / 2, b, t); });
    if (sv > 0) { const g = c.createLinearGradient(0, 0, 0, h); [[0, 0.35], [0.3, 0.8], [0.5, 1], [0.72, 0.75], [1, 0.3]].forEach(([p, a]) => g.addColorStop(p, `rgba(26,15,9,${Math.min(0.96, a * sv).toFixed(3)})`)); c.fillStyle = g; c.fillRect(0, 0, b, h); }
  },
  batteri_aa(c, b, h) { // aksen er loddrett på lerretet, pluss øverst
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#b8862b'); g.addColorStop(0.235, '#c4943a'); g.addColorStop(0.236, '#17191c'); g.addColorStop(1, '#17191c'); c.fillStyle = g; c.fillRect(0, 0, b, h);
    c.fillStyle = '#e8e6df'; c.fillRect(0, h * 0.236, b, 0.5); c.save(); c.translate(b / 2, h / 2); c.rotate(-Math.PI / 2);
    c.fillStyle = '#c9cbcb'; c.fillRect(-h / 2, -b / 2, h * 0.13, b); tekst(c, '1,5 V', -5.2, -1.2, 5.6, '#f0eee8', { v: 700 }); tekst(c, 'ALKALISK  LR6  AA', -5.2, 5.2, 2.2, '#c9a24a', { v: 700, sperr: 0.15 }); tekst(c, '+', 18.6, 0, 7, '#17191c', { v: 700 }); tekst(c, '−', -h / 2 + h * 0.065, 0, 6, '#17191c', { v: 700 });
    tekst(c, 'Må ikke lades', -5.2, 9.4, 1.6, '#8b8f93'); c.restore();
  },
  batteri_45(c, b, h) {
    c.fillStyle = '#1d4f8c'; c.fillRect(0, 0, b, h); const x = b / 2; c.fillStyle = '#e9c52c'; c.fillRect(0, h * 0.62, b, h * 0.13); c.fillStyle = '#ece9e0'; c.fillRect(0, h * 0.75, b, 0.7); c.fillRect(0, h * 0.615, b, 0.7);
    for (const q of [x, 0, b]) { tekst(c, '4,5 V', q, h * 0.36, 13, '#f4f2ea', { v: 700 }); tekst(c, '3LR12  ALKALISK', q, h * 0.685, 3.5, '#14202c', { v: 700, sperr: 0.2 }); tekst(c, 'Tre celler à 1,5 V i serie', q, h * 0.85, 2.7, '#dfe6ee'); tekst(c, '−', q - 17, h * 0.09, 6, '#f4f2ea', { v: 700 }); tekst(c, '+', q + 17, h * 0.09, 6, '#f4f2ea', { v: 700 }); }
  },
  batteri_9(c, b, h) {
    c.fillStyle = '#c9cbcb'; c.fillRect(0, 0, b, h); c.fillStyle = '#15181a'; c.fillRect(0, h * 0.2, b, h * 0.8); c.fillStyle = '#b3231d'; c.fillRect(0, h * 0.2, b, 1.6);
    for (const q of [b / 2, 0, b]) { tekst(c, '9 V', q, h * 0.47, 9.5, '#f2f0ea', { v: 700 }); tekst(c, '6LR61', q, h * 0.68, 3, '#c9ccce', { v: 700, sperr: 0.2 }); tekst(c, 'ALKALISK', q, h * 0.8, 2.5, '#c9ccce', { v: 700 }); tekst(c, '+    −', q, h * 0.1, 5, '#15181a', { v: 700 }); }
  },
  solcelle(c, b, h) {
    c.fillStyle = '#d9dad8'; c.fillRect(0, 0, b, h); const nx = 6, ny = 2, m = 1.6, cb = (b - m) / nx, ch = (h - m) / ny;
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
      const x = m + i * cb, y = m + j * ch, w = cb - m, q = ch - m, f = 1.9, g = c.createLinearGradient(x, y, x + w, y + q), t = ((i * 7 + j * 3) % 5) * 1.4; g.addColorStop(0, `rgb(${10 + t},${17 + t},${38 + t * 1.6})`); g.addColorStop(1, `rgb(${7 + t},${12 + t},${29 + t})`);
      c.fillStyle = g; c.beginPath(); c.moveTo(x + f, y); c.lineTo(x + w - f, y); c.lineTo(x + w, y + f); c.lineTo(x + w, y + q - f); c.lineTo(x + w - f, y + q); c.lineTo(x + f, y + q); c.lineTo(x, y + q - f); c.lineTo(x, y + f); c.closePath(); c.fill();
      c.fillStyle = 'rgba(176,186,200,0.34)'; for (let k = 1; k < 16; k++) c.fillRect(x + 0.5, y + (k * q) / 16, w - 1, 0.07); c.fillStyle = '#b9bcbf'; for (const u of [0.28, 0.72]) c.fillRect(x + w * u - 0.32, y, 0.64, q + (j ? 0 : m));
    }
  },
  ldr_flate(c, b, h) { // CdS-slange mellom to kamelektroder
    c.fillStyle = '#c6b9a0'; c.fillRect(0, 0, b, h); const x = b / 2, y = h / 2, n = 7, H = 1.25; c.save(); c.beginPath(); c.arc(x, y, b * 0.43, 0, 7); c.clip(); c.fillStyle = '#b9bdc0'; c.fillRect(0, 0, b, h); c.strokeStyle = '#9b3a16'; c.lineWidth = 0.72; c.lineJoin = 'round'; c.beginPath();
    for (let i = 0; i <= n; i++) { const yy = y - (n * H) / 2 + i * H, w = Math.sqrt(Math.max(0.1, (b * 0.4) ** 2 - (yy - y) ** 2)) - 0.5, s = i % 2 ? 1 : -1; if (i === 0) c.moveTo(x - w * 0.6, yy); c.lineTo(x + s * -w, yy); c.lineTo(x + s * w, yy); } c.stroke(); c.restore();
  },
  diode_kropp(c, b, h) { c.fillStyle = '#17181a'; c.fillRect(0, 0, b, h); c.fillStyle = '#c9cccd'; c.fillRect(0, h * 0.76, b, h * 0.12); c.save(); c.translate(b / 2, h * 0.42); c.rotate(-Math.PI / 2); tekst(c, '1N 5408', -0.6, 0, 2.5, '#c3c6c8', { v: 700 }); c.restore(); },
  elmotor(c, b, h) { c.fillStyle = '#b9bcbd'; c.fillRect(0, 0, b, h); merkelapp(c, b * 0.62, h * 0.52, 'DC 1,5–6 V', 'EM 32'); },
  generator(c, b, h) { c.fillStyle = '#b9bcbd'; c.fillRect(0, 0, b, h); merkelapp(c, b * 0.62, h * 0.52, 'DC GENERATOR', '0–6 V'); },
  kompass(c, b, h) {
    c.fillStyle = '#eeece3'; c.fillRect(0, 0, b, h); const x = b / 2, y = h / 2, r = b / 2 - 1.2; c.strokeStyle = B; c.lineWidth = 0.18; c.beginPath(); c.arc(x, y, r - 2.6, 0, 7); c.stroke();
    for (let g = 0; g < 360; g += 5) { const a = (g * Math.PI) / 180, l = g % 45 === 0 ? 2.6 : g % 15 === 0 ? 1.8 : 1.1; strek(c, x + Math.sin(a) * r, y - Math.cos(a) * r, x + Math.sin(a) * (r - l), y - Math.cos(a) * (r - l), g % 45 === 0 ? 0.35 : 0.16, B); if (g % 30 === 0 && g % 90) { c.save(); c.translate(x + Math.sin(a) * (r - 4.1), y - Math.cos(a) * (r - 4.1)); c.rotate(a); tekst(c, String(g), 0, 0, 1.5, B); c.restore(); } }
    c.fillStyle = 'rgba(38,42,45,0.13)'; for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, L = i % 2 ? 8 : 14; c.beginPath(); c.moveTo(x + Math.sin(a) * L, y - Math.cos(a) * L); c.lineTo(x + Math.sin(a + 0.4) * 3.4, y - Math.cos(a + 0.4) * 3.4); c.lineTo(x, y); c.lineTo(x + Math.sin(a - 0.4) * 3.4, y - Math.cos(a - 0.4) * 3.4); c.fill(); }
    ([['N', 0, R], ['Ø', 1, B], ['S', 2, B], ['V', 3, B]] as const).forEach(([t, i, f]) => { const a = (i * Math.PI) / 2; tekst(c, t, x + Math.sin(a) * (r - 6), y - Math.cos(a) * (r - 6), 4.6, f, { v: 700 }); });
  },
  ...(Object.fromEntries((['c1000', 'c4700', 'c1f'] as const).map((n) => [`kond_${n}`, ((c, b, h) => {
    const [bunn, stripe, lys] = n === 'c1000' ? ['#1c2a55', '#c9cdd3', '#eceef0'] : n === 'c4700' ? ['#141618', '#b9bdc1', '#eceef0'] : ['#1f5a3c', '#d8d3bd', '#f1eee2'], [v, u] = { c1000: ['1000 µF', '25 V'], c4700: ['4700 µF', '16 V'], c1f: ['1 F', '5,5 V'] }[n], k = b / 78;
    c.fillStyle = bunn; c.fillRect(0, 0, b, h); for (const q of [0.12, 1.12]) { c.fillStyle = stripe; c.fillRect(b * (q - 0.055), 0, b * 0.11, h); for (let i = 0; i < 5; i++) tekst(c, '−', b * q, h * (0.14 + i * 0.18), 7 * k, bunn, { v: 700 }); }
    c.save(); c.translate(b * 0.5, h * 0.48); tekst(c, v, 0, -3.0 * k, 5.1 * k, lys, { v: 700 }); tekst(c, u, 0, 4.6 * k, 4.4 * k, lys, { v: 700 }); tekst(c, '105 °C', 0, 10.6 * k, 2.6 * k, lys); c.restore();
  }) as Tegner<Data>]))),
};
function merkelapp(c: C, x: number, y: number, a: string, b2: string): void { rrekt(c, x - 13, y - 8, 26, 16, 1, '#e9e7df'); tekst(c, a, x, y - 3, 3.0, B, { v: 700 }); tekst(c, b2, x, y + 2.4, 2.6, B); tekst(c, 'KJEMILAB', x, y + 6, 1.6, '#6a7074', { v: 700, sperr: 0.3 }); }

const F = (o: Record<string, [string, string?]>) => Object.fromEntries(Object.entries(o).map(([k, [n, s]]) => [`${k}_front`, front(n, s)]));
export const MERKE_STROM: Record<string, Tegner<Data>> = {
  ...F({ batteri: ['Batteri', '1,5 V'], motstand: ['Motstand', '47 Ω'], skyvemotstand: ['Skyvemotstand', '0–100 Ω|maks 2 A'], bryter: ['Bryter'], trykknapp: ['Trykknapp'], vendebryter: ['Vendebryter'], led: ['Lysdiode'], diode: ['Diode', '3 A'], elmotor: ['Elektrisk motor', '1,5–6 V'], summer: ['Summer', '1,5–6 V'], sikring: ['Sikring', '1 A'],
    kondensator: ['Kondensator', '1000 µF'], spole: ['Spole', '600 vindinger'], solcelle: ['Solcelle', '3 V'], haandgenerator: ['Håndgenerator', '0–6 V'], ldr: ['Lysfølsom motstand', 'LDR'] }),
  motstand_topp: topp(polAB, 16.5, 7.5, (c, x, y) => rekt(c, x, y)),
  ldr_topp: topp(polAB, 17.2, 7.5, (c, x, y) => { rekt(c, x, y); pil(c, x - 6.4, y - 8.2, x - 2.6, y - 3.6); pil(c, x - 2.4, y - 8.2, x + 1.4, y - 3.6); }), sikring_topp: topp(polAB, 16.8, 7.5, (c, x, y) => { rekt(c, x, y); linje(c, [x - 7.5, y, x + 7.5, y]); }),
  skyvemotstand_topp(c, b, h) { const x = b / 2, y = h / 2 + 24.5; linje(c, [x - 90, y, x - 12, y]); linje(c, [x + 12, y, x + 90, y]); rekt(c, x, y, 24, 6); pil(c, x + 4, y - 8, x + 4, y - 3.2, 2.2); },
  bryter_topp: topp([[-49, 2, ''], [49, 2, '']], 17.5, 6.5, (c, x, y) => { sirkel(c, x - 6.5, y, 0.8, true); sirkel(c, x + 6.5, y, 0.8, true); linje(c, [x - 6.5, y, x + 5.6, y - 5], 0.7); }),
  trykknapp_topp: topp([[-42, 4, ''], [42, 4, '']], 21, 6, (c, x, y) => { sirkel(c, x - 6, y, 0.8, true); sirkel(c, x + 6, y, 0.8, true); linje(c, [x - 7, y - 2.4, x + 7, y - 2.4], 0.7); linje(c, [x, y - 2.4, x, y - 4.6]); linje(c, [x - 2, y - 4.6, x + 2, y - 4.6], 0.7); }),
  vendebryter_topp(c, b, h) { const x = b / 2, y = h / 2; tekst(c, 'a', x + 49, y - 32.6, 4.2, B, { v: 700 }); tekst(c, 'b', x + 49, y + 32.4, 4.2, B, { v: 700 }); tekst(c, 'felles', x - 49, y + 11.6, 3.2, B, { v: 700 }); c.save(); c.translate(x - 14, y + 27); sirkel(c, -8, 0, 0.8, true); sirkel(c, 8, -4, 0.8, true); sirkel(c, 8, 4, 0.8, true); linje(c, [-8, 0, 7, -3.6], 0.7); linje(c, [-15, 0, -8, 0]); linje(c, [8, -4, 15, -4]); linje(c, [8, 4, 15, 4]); c.restore(); },
  led_topp: topp(polPM(), 17.4, 7, (c, x, y) => { trekant(c, x, y); pil(c, x - 1.4, y - 4.2, x + 1.6, y - 8, 1.6); pil(c, x + 1.8, y - 4.2, x + 4.8, y - 8, 1.6); }), diode_topp: topp(polPM(), 16.8, 7, (c, x, y) => trekant(c, x, y)),
  elmotor_topp: topp(polPM(14), 25, 5, (c, x, y) => { sirkel(c, x, y - 0.6, 4.2); tekst(c, 'M', x, y - 0.4, 3.8, B, { v: 700 }); }), summer_topp: topp(polPM(5), 19.6, 4.6, (c, x, y) => { c.beginPath(); c.arc(x, y + 2, 5, Math.PI, 0); c.closePath(); c.strokeStyle = B; c.lineWidth = S; c.stroke(); }),
  kondensator_topp: topp(polPM(5), 20, 1.6, (c, x, y) => { linje(c, [x - 1.6, y - 4.2, x - 1.6, y + 4.2], 0.9); linje(c, [x + 1.6, y - 4.2, x + 1.6, y + 4.2], 0.9); tekst(c, '+', x + 4.4, y - 3, 3, B, { v: 700 }); }),
  batteri_topp: topp(polPM(6), 21, 1.6, (c, x, y) => { linje(c, [x + 1.6, y - 4.6, x + 1.6, y + 4.6], 0.6); linje(c, [x - 1.6, y - 2.4, x - 1.6, y + 2.4], 1.3); }), spole_topp: topp([[-46, 28, ''], [46, 28, '']], 32.5, 14, (c, x, y) => { c.strokeStyle = B; c.lineWidth = S; c.beginPath(); for (let i = 0; i < 4; i++) { c.moveTo(x - 14 + i * 7, y); c.arc(x - 10.5 + i * 7, y, 3.5, Math.PI, 0); } c.stroke(); linje(c, [x - 14, y - 5.2, x + 14, y - 5.2], 0.7); }),
  solcelle_topp: topp([[-45, 19, '−'], [45, 19, '+']], 24.5, 1.6, (c, x, y) => { linje(c, [x + 1.6, y - 3.6, x + 1.6, y + 3.6], 0.6); linje(c, [x - 1.6, y - 2, x - 1.6, y + 2], 1.3); pil(c, x - 9, y - 7.6, x - 5, y - 3.4, 1.6); pil(c, x - 5, y - 7.6, x - 1, y - 3.4, 1.6); }),
  haandgenerator_topp(c, b, h) { const x = b / 2, y = h / 2; tekst(c, '−', x + 44, y + 13, 5.6, B, { v: 700 }); tekst(c, '+', x + 74, y + 13, 5.6, R, { v: 700 }); linje(c, [x + 35, y + 25, x + 28, y + 25]); bokstav('G')(c, x + 22, y + 25); linje(c, [x + 17, y + 25, x + 8, y + 25]); },
  summer_merke(c, b, h) { const x = b / 2, y = h / 2; tekst(c, '+', x + 9.4, y, 4.4, '#d8dadb', { v: 700 }); tekst(c, 'DC 1,5–6 V', x, y + 8.4, 2.2, '#c3c6c8', { v: 700 }); },
  spole_flens(c, b, h, d) { tekst(c, d ?? '600', b / 2, h / 2 - 1, 5.4, '#e8e7e1', { v: 700 }); tekst(c, 'vindinger', b / 2, h / 2 + 3.6, 2.3, '#c3c6c8'); },
};

/** Skall på frukten. u går rundt aksen, v langs den, så mønsteret må gå i ett med seg selv i u. */
function skall(c: C, b: number, h: number, bunn: string, flekker: [n: number, r0: number, r1: number, farge: string, a: number][], fro: number): void {
  c.fillStyle = bunn; c.fillRect(0, 0, b, h); let i = fro; const t = () => { i++; const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
  for (const [n, r0, r1, farge, a] of flekker) for (let k = 0; k < n; k++) {
    const x = t() * b, y = t() * h, r = r0 + (r1 - r0) * t() ** 2, s = 0.6 + t() * 0.8, v = t() * 3; c.globalAlpha = a * (0.4 + 0.6 * t());
    for (const o of [-b, 0, b]) if (x + o > -r1 * 2 && x + o < b + r1 * 2) { if (r1 > 4) { const m = c.createRadialGradient(x + o, y, 0, x + o, y, r); m.addColorStop(0, farge); m.addColorStop(1, farge + '00'); c.fillStyle = m; c.fillRect(x + o - r, y - r, 2 * r, 2 * r); } else { c.fillStyle = farge; c.beginPath(); c.ellipse(x + o, y, r, r * s, v, 0, 7); c.fill(); } }
  }
  c.globalAlpha = 1;
}
Object.assign(TRYKK_STROM, {
  sitron(c, b, h) { skall(c, b, h, '#d8a90f', [[40, 10, 26, '#e6bf28', 0.5], [26, 8, 20, '#c18a0a', 0.35], [900, 0.25, 0.5, '#c08a0c', 0.35]], 1); const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(120,132,30,0.6)'); g.addColorStop(0.12, 'rgba(150,150,30,0)'); g.addColorStop(0.92, 'rgba(150,150,30,0)'); g.addColorStop(1, 'rgba(130,130,40,0.5)'); c.fillStyle = g; c.fillRect(0, 0, b, h); },
  appelsin(c, b, h) { skall(c, b, h, '#cc6402', [[40, 12, 28, '#dd7e0c', 0.45], [24, 8, 22, '#ad4002', 0.4], [1500, 0.2, 0.5, '#873202', 0.5], [500, 0.2, 0.4, '#ee9540', 0.35]], 2); },
  eple(c, b, h) { // rødt dekke over gulgrønn bunn, med striper fra stilken og lyse prikker
    skall(c, b, h, '#a3862c', [[18, 14, 34, '#b8902f', 0.5], [30, 10, 30, '#9a2a18', 0.55]], 3); let i = 70; const t = () => { i++; const x = Math.sin(i * 91.7 + 3.3) * 43758.5453; return x - Math.floor(x); };
    for (let k = 0; k < 1100; k++) { const x = t() * b, solside = 0.5 + 0.5 * Math.cos((x / b) * 2 * Math.PI - 1.2), y0 = h * (0.02 + 0.25 * t()), L = h * (0.3 + 0.6 * t()); c.globalAlpha = 0.10 + 0.42 * solside * t(); const q = c.createLinearGradient(0, y0, 0, y0 + L), f = t() > 0.4 ? '#8c0c13' : '#a81c17'; q.addColorStop(0, f + '00'); q.addColorStop(0.3, f); q.addColorStop(0.65, f); q.addColorStop(1, f + '00'); c.strokeStyle = q; c.lineWidth = 0.3 + 2.2 * t() ** 2; const b1 = (t() - 0.5) * 2, b2 = (t() - 0.5) * 4; for (const o of [-b, 0, b]) { c.beginPath(); c.moveTo(x + o, y0); c.quadraticCurveTo(x + o + b1, y0 + L / 2, x + o + b2, y0 + L); c.stroke(); } }
    c.globalAlpha = 1; for (let k = 0; k < 420; k++) { c.fillStyle = `rgba(232,214,160,${0.25 + 0.4 * t()})`; c.beginPath(); c.arc(t() * b, h * (0.08 + 0.9 * t()), 0.18 + 0.2 * t(), 0, 7); c.fill(); }
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(96,84,30,0.95)'); g.addColorStop(0.07, 'rgba(126,120,40,0.7)'); g.addColorStop(0.17, 'rgba(126,120,40,0)'); g.addColorStop(0.94, 'rgba(90,70,30,0)'); g.addColorStop(1, 'rgba(60,45,25,0.9)'); c.fillStyle = g; c.fillRect(0, 0, b, h);
  },
  potet(c, b, h) {
    skall(c, b, h, '#8d6a3c', [[50, 8, 24, '#a37e4c', 0.5], [46, 6, 20, '#6b4a25', 0.45], [14, 5, 15, '#4a3219', 0.4], [2600, 0.12, 0.6, '#5a3d1e', 0.4], [1400, 0.12, 0.4, '#b99a68', 0.35], [40, 0.6, 2.0, '#4a3219', 0.5]], 4);
    for (let k = 0; k < 9; k++) { const x = ((k * 0.381 + 0.1) % 1) * b, y = h * (0.12 + ((k * 0.618) % 1) * 0.76); c.strokeStyle = 'rgba(74,50,26,0.8)'; c.lineWidth = 0.7; c.beginPath(); c.ellipse(x, y, 3.6, 1.8, 0.2, 3.3, 6.1); c.stroke(); c.fillStyle = 'rgba(70,48,26,0.75)'; c.beginPath(); c.ellipse(x, y + 0.5, 1.2, 0.8, 0, 0, 7); c.fill(); }
  },
} satisfies Record<string, Tegner<Data>>);
Object.assign(MERKE_STROM, {
  termistor_front(c, b, h) { tekst(c, 'NTC', b / 2, h / 2 - 2.6, 4, '#e6e7e5', { v: 700 }); tekst(c, '1 kΩ ved 25 °C', b / 2, h / 2 + 3, 2.6, '#c3c7c9'); },
  varmespiral_front(c, b, h) { tekst(c, 'Varmespiral', b / 2, h / 2 - 2.6, 3.8, '#e6e7e5', { v: 700 }); tekst(c, '5 Ω   maks 12 V', b / 2, h / 2 + 3, 2.6, '#c3c7c9'); },
  elektrodeholder(c, b, h) { tekst(c, '−', 5, h / 2, 6, '#d8dadb', { v: 700 }); tekst(c, '+', b - 5, h / 2, 6, '#d8dadb', { v: 700 }); },
  lyspaere_front(c, b, h, d) { tekst(c, d ?? '2,5 V  0,1 A', b / 2, h / 2, 3.4, '#e4e0d6', { v: 700, sperr: 0.15 }); },
} satisfies Record<string, Tegner<Data>>);

/** Alt trykk i alle modellfilene. */
export const ALLE_TRYKK = { ...TRYKK, ...TRYKK_STROM, ...TRYKK_EKSTRA } as Record<string, Tegner<Data>>;
export const ALLE_MERKER = { ...MERKE, ...MERKE_STROM, ...MERKE_EKSTRA, ...MERKE_FAG } as Record<string, Tegner<Data>>;
