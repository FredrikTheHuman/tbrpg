/** Trykte fronter, skalaer og levende displayer til utstyret. Alt tegnes i millimeter på et lerret. */
import { CanvasTexture, LinearMipmapLinearFilter, SRGBColorSpace } from 'three';

export type C = CanvasRenderingContext2D;
export type Tegner<D = undefined> = (c: C, b: number, h: number, d: D) => void;

const F = 'Arial, "Helvetica Neue", "Liberation Sans", sans-serif';
export const HVIT = '#e9ebea', LYS = '#c3c8ca', DEMP = '#8c9498';

export function lerret(b: number, h: number, pxmm = 8, maks = 1024): { cv: HTMLCanvasElement; c: C; tex: CanvasTexture; k: number } {
  const k = Math.min(pxmm, maks / Math.max(b, h)), cv = document.createElement('canvas');
  cv.width = Math.max(8, Math.round(b * k)); cv.height = Math.max(8, Math.round(h * k));
  const c = cv.getContext('2d')!; c.scale(cv.width / b, cv.height / h);
  const tex = new CanvasTexture(cv); tex.colorSpace = SRGBColorSpace; tex.minFilter = LinearMipmapLinearFilter; tex.anisotropy = 8;
  return { cv, c, tex, k };
}

export function tekst(c: C, s: string, x: number, y: number, mm: number, farge = HVIT, o: { a?: CanvasTextAlign; v?: number; sperr?: number } = {}): void {
  c.font = `${o.v ?? 400} ${mm * 1.38}px ${F}`; c.fillStyle = farge; c.textAlign = o.a ?? 'center'; c.textBaseline = 'middle';
  c.letterSpacing = `${o.sperr ?? 0}px`; c.fillText(s, x, y + mm * 0.05);
}
export function rrekt(c: C, x: number, y: number, b: number, h: number, r: number, farge: string, fyll = true, t = 0.3): void {
  c.beginPath(); c.roundRect(x, y, b, h, r); if (fyll) { c.fillStyle = farge; c.fill(); } else { c.strokeStyle = farge; c.lineWidth = t; c.stroke(); }
}
export function strek(c: C, x0: number, y0: number, x1: number, y1: number, t: number, farge: string): void {
  c.strokeStyle = farge; c.lineWidth = t; c.lineCap = 'butt'; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
}
/** Skala rundt en knott. Vinkler i grader med klokka fra rett opp. */
export function skala(c: C, x: number, y: number, r: number, a0: number, a1: number, n: number, o: { l?: number; stor?: number; tall?: string[]; mm?: number; farge?: string; t?: number } = {}): void {
  const f = o.farge ?? HVIT;
  for (let i = 0; i <= n; i++) {
    const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180, stor = i % (o.stor ?? 1) === 0, l = (o.l ?? 2.4) * (stor ? 1 : 0.55), s = Math.sin(a), k = -Math.cos(a);
    strek(c, x + s * r, y + k * r, x + s * (r + l), y + k * (r + l), stor ? (o.t ?? 0.4) : 0.22, f);
    const T = o.tall?.[i / (o.stor ?? 1)];
    if (stor && T) tekst(c, T, x + s * (r + l + (o.mm ?? 2) * 1.35), y + k * (r + l + (o.mm ?? 2) * 1.05), o.mm ?? 2, f);
  }
}
/** Varselstrekant med varm flate-symbol. */
export function varmSymbol(c: C, x: number, y: number, s: number): void {
  c.save(); c.translate(x, y); c.beginPath(); c.moveTo(0, -s * 0.58); c.lineTo(s * 0.6, s * 0.46); c.lineTo(-s * 0.6, s * 0.46); c.closePath(); c.lineJoin = 'round';
  c.fillStyle = '#e8b81e'; c.strokeStyle = '#16181a'; c.lineWidth = s * 0.09; c.fill(); c.stroke();
  c.lineWidth = s * 0.055; c.beginPath(); for (const dx of [-0.17, 0, 0.17]) { c.moveTo(dx * s, s * 0.2); c.bezierCurveTo((dx + 0.09) * s, s * 0.08, (dx - 0.09) * s, -0.02 * s, dx * s, -0.13 * s); } c.stroke();
  c.beginPath(); c.moveTo(-0.3 * s, 0.31 * s); c.lineTo(0.3 * s, 0.31 * s); c.stroke(); c.restore();
}

// ---------------------------------------------------------------- sjusegment

const SEG: Record<string, string> = {
  0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg', '-': 'g', ' ': '', _: 'd',
  E: 'afged', r: 'eg', o: 'cdeg', L: 'fed', H: 'fbgec', t: 'fged', A: 'abcefg', F: 'aefg', P: 'abefg', C: 'afed', n: 'ceg', d: 'bcdeg', U: 'bcdef', b: 'cdefg', h: 'cefg', i: 'c', u: 'cde',
};
function segment(c: C, id: string, b: number, h: number, t: number): void {
  const g = t * 0.13, m = h / 2, k = t / 2;
  const V = (x: number, y0: number, y1: number, ut: number) => { // stående, fasete ender, utsiden rett
    c.moveTo(x, y0 + g + k * 0.2); c.lineTo(x + ut * t, y0 + g + t * 0.98); c.lineTo(x + ut * t, y1 - g - k * 0.95); c.lineTo(x + ut * k, y1 - g); c.lineTo(x, y1 - g - k * 0.5); c.closePath();
  };
  switch (id) {
    case 'a': c.moveTo(g + k * 0.2, 0); c.lineTo(b - g - k * 0.2, 0); c.lineTo(b - g - t, t); c.lineTo(g + t, t); c.closePath(); break;
    case 'd': c.moveTo(g + k * 0.2, h); c.lineTo(b - g - k * 0.2, h); c.lineTo(b - g - t, h - t); c.lineTo(g + t, h - t); c.closePath(); break;
    case 'g': c.moveTo(g + k, m); c.lineTo(g + t, m - k); c.lineTo(b - g - t, m - k); c.lineTo(b - g - k, m); c.lineTo(b - g - t, m + k); c.lineTo(g + t, m + k); c.closePath(); break;
    case 'f': V(0, 0, m, 1); break;
    case 'b': V(b, 0, m, -1); break;
    case 'e': c.save(); c.translate(0, h); c.scale(1, -1); V(0, 0, m, 1); c.restore(); break;
    case 'c': c.save(); c.translate(0, h); c.scale(1, -1); V(b, 0, m, -1); c.restore(); break;
  }
}
/** Tall med sjusegmenter, høyrejustert i x. `plasser` = antall sifre i glasset (viser svake «spøkelser»). */
export function siffer(c: C, s: string, x: number, y: number, h: number, o: { farge?: string; spok?: string; plasser?: number; skraa?: number; tykk?: number; skygge?: boolean } = {}): void {
  const b = h * 0.52, t = h * (o.tykk ?? 0.125), av = h * 0.72, farge = o.farge ?? '#171c18';
  const tegn: { t: string; dp: boolean; kolon: boolean }[] = [];
  for (const q of s) { if (q === ',' || q === '.') { if (tegn.length) tegn[tegn.length - 1].dp = true; } else if (q === ':') { if (tegn.length) tegn[tegn.length - 1].kolon = true; } else tegn.push({ t: q === '−' ? '-' : q, dp: false, kolon: false }); }
  const n = Math.max(o.plasser ?? 0, tegn.length), topp = y - h / 2;
  const lag = (hva: (i: number) => string, dp: (i: number) => boolean, kol: (i: number) => boolean, dx: number, dy: number) => {
    c.save(); c.translate(x + dx, topp + dy); c.transform(1, 0, -(o.skraa ?? 0.1), 1, (o.skraa ?? 0.1) * h, 0);
    c.beginPath();
    for (let i = 0; i < n; i++) {
      c.save(); c.translate(-(i + 1) * av + (av - b), 0);
      for (const g of hva(i)) segment(c, g, b, h, t);
      if (dp(i)) { const r = t * 0.62; c.moveTo(b + (av - b) / 2 + r, h - r); c.arc(b + (av - b) / 2, h - r, r, 0, 7); }
      if (kol(i)) for (const yy of [0.3, 0.7]) { const r = t * 0.62; c.moveTo(b + (av - b) / 2 + r, h * yy); c.arc(b + (av - b) / 2, h * yy, r, 0, 7); }
      c.restore();
    }
    c.fill(); c.restore();
  };
  const T = (i: number) => tegn[tegn.length - 1 - i];
  if (o.spok) { c.fillStyle = o.spok; lag(() => 'abcdefg', () => false, () => false, 0, 0); }
  const paa = (i: number) => SEG[T(i)?.t ?? ' '] ?? 'g', dp = (i: number) => T(i)?.dp ?? false, ko = (i: number) => T(i)?.kolon ?? false;
  if (o.skygge !== false && !o.farge) { c.fillStyle = 'rgba(20,28,18,0.17)'; lag(paa, dp, ko, h * 0.022, h * 0.035); }
  c.fillStyle = farge; lag(paa, dp, ko, 0, 0);
}

/** Reflekterende LCD-bakgrunn med svak ujevnhet og skygge fra rammen. */
export function lcdBunn(c: C, b: number, h: number, a = '#a3ad96', z = '#8f9a85'): void {
  const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, a); g.addColorStop(1, z); c.fillStyle = g; c.fillRect(0, 0, b, h);
  const s = c.createLinearGradient(0, 0, 0, 3); s.addColorStop(0, 'rgba(10,14,8,0.55)'); s.addColorStop(1, 'rgba(10,14,8,0)'); c.fillStyle = s; c.fillRect(0, 0, b, 3);
  for (const [x0, x1] of [[0, 2], [b, b - 1.4]]) { const v = c.createLinearGradient(x0, 0, x1, 0); v.addColorStop(0, 'rgba(10,14,8,0.35)'); v.addColorStop(1, 'rgba(10,14,8,0)'); c.fillStyle = v; c.fillRect(Math.min(x0, x1), 0, Math.abs(x1 - x0), h); }
}
export const LCD = '#171c18', SPOK = 'rgba(30,40,26,0.045)';

export interface Visning { tekst: string; enhet: string; [k: string]: unknown }

// ---------------------------------------------------------------- trykte flater

export const TRYKK: Record<string, Tegner> = {
  varmeplate(c, b, h) {
    c.fillStyle = '#2a2e31'; c.fillRect(0, 0, b, h); const x = b / 2, y = h / 2 - 2;
    skala(c, x - 58, y, 21, -140, 140, 14, { stor: 2, tall: ['0', '50', '100', '150', '200', '250', '300', '350'], mm: 1.7, l: 2 });
    skala(c, x + 58, y, 21, -140, 140, 15, { stor: 3, tall: ['0', '300', '600', '900', '1200', '1500'], mm: 1.7, l: 2 });
    tekst(c, 'VARME  °C', x - 58, h - 4.4, 2, HVIT, { v: 700, sperr: 0.2 }); tekst(c, 'RØRING  o/min', x + 58, h - 4.4, 2, HVIT, { v: 700, sperr: 0.2 });
    rrekt(c, x - 25.7, h / 2 - 8 - 13.7, 51.4, 27.4, 2.2, '#0c0d0e');
    tekst(c, 'VARM FLATE', x - 26.5, h / 2 + 14, 1.7, LYS, { a: 'left' }); varmSymbol(c, x + 19, h / 2 + 14.6, 8);
    tekst(c, 'KJEMILAB', x, h - 5.6, 2.5, HVIT, { v: 700, sperr: 0.7 }); tekst(c, 'MR 350', x, h - 2.3, 1.5, DEMP);
  },
  varmeplate_topp(c, b, h) {
    c.fillStyle = '#edeeea'; c.fillRect(0, 0, b, h); c.strokeStyle = 'rgba(120,124,126,0.55)'; c.lineWidth = 0.45;
    for (const r of [67.5, 45, 22]) { c.beginPath(); c.arc(b / 2, h / 2, r, 0, 7); c.stroke(); }
    varmSymbol(c, b - 13, h - 13, 9);
    // slitasje: matte brune kokeringer
    c.strokeStyle = 'rgba(120,88,52,0.10)'; c.lineWidth = 1.6; c.beginPath(); c.arc(b / 2 + 4, h / 2 - 3, 35, 0.3, 4.4); c.stroke(); c.strokeStyle = 'rgba(120,88,52,0.06)'; c.lineWidth = 2.6; c.beginPath(); c.arc(b / 2 - 9, h / 2 + 7, 31, 2, 6.7); c.stroke();
  },
  vekt(c, b, h, d) { // d: '0.001' på den som viser milligram
    const mg = d === '0.001'; c.fillStyle = '#28323b'; c.fillRect(0, 0, b, h); rrekt(c, b / 2 - 77, h / 2 - 23, 94, 34, 2.4, '#101417');
    tekst(c, 'KJEMILAB', 12, h - 6.6, 2.7, HVIT, { a: 'left', v: 700, sperr: 0.8 }); tekst(c, mg ? 'KL 320' : 'KL 2200', 42, h - 6.5, 2.2, LYS, { a: 'left' });
    tekst(c, mg ? 'Maks 320 g    d = 0,001 g' : 'Maks 2200 g    d = 0,01 g', b - 12, h - 6.5, 1.9, LYS, { a: 'right' });
  },
  phmeter(c, b, h) {
    c.fillStyle = '#263544'; c.fillRect(0, 0, b, h); rrekt(c, b / 2 - 60.4, h / 2 - 53.4, 120.8, 58.8, 3.4, '#0e1215');
    tekst(c, 'KJEMILAB', 14, h - 9, 3.2, HVIT, { a: 'left', v: 700, sperr: 0.9 }); tekst(c, 'pH 210', 46, h - 8.9, 2.7, LYS, { a: 'left' }); tekst(c, 'pH / mV / °C', b - 14, h - 8.9, 2.3, LYS, { a: 'right' });
  },
};

/** Likestrømstegn: hel strek over stiplet. */
function dc(c: C, x: number, y: number, b: number, farge: string): void {
  strek(c, x - b / 2, y - b * 0.13, x + b / 2, y - b * 0.13, b * 0.1, farge); for (const i of [-1, 0, 1]) strek(c, x + b * (i * 0.36 - 0.12), y + b * 0.17, x + b * (i * 0.36 + 0.12), y + b * 0.17, b * 0.1, farge);
}
/** Dreiebryterens stillinger på multimeteret, grader fra rett opp. */
export const MM_VINKEL: Record<string, number> = { av: -135, V: -75, mV: -45, ohm: -15, mA: 75, A: 105 };
Object.assign(TRYKK, {
  temperatursensor(c, b, h) {
    c.fillStyle = '#22282d'; c.fillRect(0, 0, b, h); tekst(c, 'KJEMILAB', b / 2, 3.2, 1.7, HVIT, { v: 700, sperr: 0.35 });
    tekst(c, 'PÅ', b / 2 + 6.4, h / 2 + 5, 1.5, LYS, { v: 700 }); tekst(c, 'HOLD', b / 2 + 6.8, h / 2 + 15, 1.4, LYS, { v: 700 }); tekst(c, '−40…135 °C', b / 2, h - 2.6, 1.4, DEMP);
  },
  konduktivitetsmaler(c, b, h) {
    c.fillStyle = '#1f4263'; c.fillRect(0, 0, b, h); tekst(c, 'KJEMILAB', b / 2, 4.2, 2.1, HVIT, { v: 700, sperr: 0.5 }); rrekt(c, b / 2 - 12.2, h / 2 - 25.2, 24.4, 17.4, 1.6, '#0c1013');
    tekst(c, 'PÅ', b / 2 - 6.5, h / 2 + 11.4, 1.7, HVIT, { v: 700 }); tekst(c, 'CAL', b / 2 + 6.5, h / 2 + 11.4, 1.7, HVIT, { v: 700 }); tekst(c, 'Ledningsevne', b / 2, h - 12, 2.2, HVIT, { v: 700 }); tekst(c, '0–200 mS/cm', b / 2, h - 7.6, 1.9, LYS);
  },
  multimeter(c, b, h) {
    c.fillStyle = '#25292c'; c.fillRect(0, 0, b, h); const x = b / 2, y = h / 2 + 10, gul = '#e2a81e', roed = '#d2452f';
    rrekt(c, x - 29.6, h / 2 - 64, 59.2, 28, 2.4, '#0e1112'); tekst(c, 'KJEMILAB', 6, 5, 2.2, HVIT, { a: 'left', v: 700, sperr: 0.5 }); tekst(c, 'DMM 40', b - 6, 5, 2, LYS, { a: 'right' });
    rrekt(c, x - 32, h / 2 - 36.4, 64, 12, 2, 'rgba(255,255,255,0.05)');
    const P: [number, string, string, boolean][] = [[-135, 'AV', HVIT, false], [-105, 'V~', roed, false], [-75, 'V', HVIT, true], [-45, 'mV', HVIT, true], [-15, 'Ω', gul, false], [15, '▶|', gul, false], [45, 'µA', HVIT, true], [75, 'mA', HVIT, true], [105, 'A', HVIT, true], [135, 'Hz', gul, false]];
    for (const [a, t, f, d] of P) { const s = Math.sin((a * Math.PI) / 180), k = -Math.cos((a * Math.PI) / 180); strek(c, x + s * 21.8, y + k * 21.8, x + s * 23.8, y + k * 23.8, 0.55, f); const r = 27.6; tekst(c, t, x + s * r, y + k * r - (d ? 0.9 : 0), 2.5, f, { v: 700 }); if (d) dc(c, x + s * r, y + k * r + 1.7, 3, f); }
    [-25.5, -8.5, 8.5, 25.5].forEach((q, i) => { tekst(c, ['10 A', 'mA', 'COM', 'V Ω'][i], x + q, h / 2 + 50, 2.1, i === 2 ? HVIT : roed, { v: 700 }); });
    c.strokeStyle = 'rgba(210,69,47,0.8)'; c.lineWidth = 0.3; c.beginPath(); c.moveTo(x - 25.5, h - 2.4); c.lineTo(x - 25.5, h - 3.9); c.moveTo(x - 25.5, h - 2.4); c.lineTo(x + 25.5, h - 2.4); c.lineTo(x + 25.5, h - 3.9); c.stroke(); rrekt(c, x - 14, h - 3.6, 28, 2.4, 0.4, '#25292c'); tekst(c, 'CAT II 600 V', x, h - 2.4, 1.6, LYS);
  },
  spektrofotometer(c, b, h) {
    c.fillStyle = '#26333d'; c.fillRect(0, 0, b, h); rrekt(c, b / 2 - 77.4, h / 2 - 34.4, 86.8, 44.8, 3, '#0d1114');
    tekst(c, 'KJEMILAB', 8, h - 8, 3.1, HVIT, { a: 'left', v: 700, sperr: 0.9 }); tekst(c, 'SP 380 V', 38, h - 7.9, 2.5, LYS, { a: 'left' }); tekst(c, '380–730 nm', 8, h / 2 + 15, 2.1, LYS, { a: 'left' });
    const g = c.createLinearGradient(28, 0, 91, 0); [[0, '#3d1f78'], [0.17, '#2b49c8'], [0.32, '#16a5b8'], [0.45, '#34a53a'], [0.58, '#d8c52a'], [0.7, '#dd7a1e'], [0.85, '#c02a1c'], [1, '#5a0d0d']].forEach(([p, f]) => g.addColorStop(p as number, f as string));
    c.fillStyle = g; c.fillRect(29, h / 2 + 13.6, 62, 2.6);
  },
  stoppeklokke(c, b, h) {
    c.fillStyle = '#23292e'; c.fillRect(0, 0, b, h); rrekt(c, b / 2 - 31.4, h / 2 - 27.9, 62.8, 29.8, 2.6, '#0d1113'); tekst(c, 'KJEMILAB', b / 2, h - 3.6, 1.9, LYS, { v: 700, sperr: 0.6 });
    ['START/STOPP', 'MODUS', 'NULL'].forEach((t, i) => tekst(c, t, b / 2 + (i - 1) * 21, h / 2 + 7.4, 1.7, HVIT, { v: 700 }));
  },
  stromforsyning(c, b, h) {
    c.fillStyle = '#c9cccb'; c.fillRect(0, 0, b, h); const x = b / 2, y = h / 2, S = '#1c2023';
    for (const q of [-40, 18]) rrekt(c, x + q - 25, y - 47, 50, 22, 1.8, '#101214');
    skala(c, x - 46, y + 2, 15.6, -140, 140, 15, { stor: 3, tall: ['0', '3', '6', '9', '12', '15'], mm: 1.9, l: 2, farge: S }); skala(c, x + 4, y + 2, 15.6, -140, 140, 6, { stor: 1, tall: ['0', '', '1', '', '2', '', '3'], mm: 1.9, l: 2, farge: S });
    tekst(c, 'SPENNING  V', x - 46, y + 20.6, 2, S, { v: 700 }); tekst(c, 'STRØMGRENSE  A', x + 4, y + 20.6, 2, S, { v: 700 });
    tekst(c, '−', x - 46, y + 28.2, 5, S, { v: 700 }); tekst(c, '+', x + 18, y + 28.2, 5, '#b01c1c', { v: 700 }); c.strokeStyle = S; c.lineWidth = 0.4; c.beginPath(); c.moveTo(x - 14, y + 26); c.lineTo(x - 14, y + 28); for (const [i, l] of [[0, 2.6], [0.9, 1.7], [1.8, 0.8]]) { c.moveTo(x - 14 - l, y + 28 + i); c.lineTo(x - 14 + l, y + 28 + i); } c.stroke();
    tekst(c, '0–15 V ⎓  3 A', x + 57, y + 24, 2.3, S, { v: 700 }); tekst(c, 'KJEMILAB', x + 57, y + 37, 3, S, { v: 700, sperr: 0.8 }); tekst(c, 'Strømforsyning PS 15', x + 57, y + 42, 2, '#4b5256'); tekst(c, 'NETT', x + 60, y - 17.6, 2, S, { v: 700 });
  },
  sproyteflaske(c, b, h) {
    c.fillStyle = '#f4f5f3'; c.fillRect(0, 0, b, h); c.fillStyle = '#1f5fa8'; c.fillRect(0, 0, b, 12); tekst(c, 'DESTILLERT VANN', b / 2, 6.4, 4.6, '#ffffff', { v: 700, sperr: 0.4 });
    tekst(c, 'H₂O', b / 2, 28, 13, '#16202a', { v: 700 }); tekst(c, 'M = 18,02 g/mol', b / 2, 40.5, 3, '#3b454c'); strek(c, 6, 46, b - 6, 46, 0.2, '#9aa3a8'); tekst(c, 'Til skylling og fortynning', b / 2, 51, 2.7, '#3b454c'); tekst(c, 'KJEMILAB   500 mL', b / 2, h - 7, 2.7, '#3b454c', { v: 700, sperr: 0.4 });
  },
  uvlampe(c, b, h, d?: string) {
    c.fillStyle = '#23262a'; c.fillRect(0, 0, b, h); tekst(c, 'KJEMILAB', 10, 12, 3.4, HVIT, { a: 'left', v: 700, sperr: 1 }); tekst(c, 'UV-lampe  2 × 6 W', 10, 19, 2.7, LYS, { a: 'left' });
    ['365', '254'].forEach((nm, i) => { const x = b - 34 + i * 19, paa = (d ?? '365') === nm; c.fillStyle = paa ? '#7a5cff' : '#3a3f45'; c.beginPath(); c.arc(x - 6.8, 11.6, 1.3, 0, 7); c.fill(); tekst(c, `${nm} nm`, x, 11.8, 2.6, paa ? HVIT : DEMP, { v: 700 }); });
    c.save(); c.translate(17, 33); c.beginPath(); c.moveTo(0, -6); c.lineTo(6.6, 5); c.lineTo(-6.6, 5); c.closePath(); c.lineJoin = 'round'; c.fillStyle = '#e8b81e'; c.strokeStyle = '#111'; c.lineWidth = 0.9; c.fill(); c.stroke(); c.restore(); tekst(c, '!', 17, 34, 6, '#111', { v: 700 });
    tekst(c, 'Se ikke rett inn i lyset', 27, 34, 2.5, HVIT, { a: 'left' });
  },
} satisfies Record<string, Tegner>);

/** Trykk med gjennomsiktig bunn, lagt oppå en annen flate. */
export const MERKE: Record<string, Tegner> = {
  vekt_taster(c, b, h) {
    const X = (x: number) => x - 52 + b / 2, Y = (z: number) => z + 4 + h / 2;
    tekst(c, '→0/T←', X(38), Y(-14), 2.4, '#fff', { v: 700 }); tekst(c, 'På / Av', X(66), Y(-14), 2.2, '#15181a', { v: 700 }); tekst(c, 'Enhet', X(38), Y(6), 2.2, '#15181a', { v: 700 }); tekst(c, 'Skriv', X(66), Y(6), 2.2, '#15181a', { v: 700 });
  },
  phmeter_taster(c, b, h) {
    ['MÅL', 'CAL', 'pH/mV', '°C'].forEach((s, i) => tekst(c, s, b / 2 + [-48, -16, 16, 48][i], h / 2, 2.6, i ? '#15181a' : '#fff', { v: 700 }));
  },
  spektro_taster(c, b, h) {
    const T = [['A/T', '▲', '1'], ['nm', '▼', '2'], ['SKANN', '◀', '3'], ['0 ABS', '▶', 'OK']];
    T.forEach((r, j) => r.forEach((t, i) => tekst(c, t, b / 2 + (i - 1) * 18, h / 2 + (j - 1.52) * 14.5 - 0.2, t.length > 3 ? 2.3 : 2.9, j === 3 && i === 2 ? '#fff' : '#15181a', { v: 700 })));
  },
  magnet(c, b, h) { tekst(c, 'N', 7, h / 2, 9.5, '#f3f1ea', { v: 700 }); tekst(c, 'S', b - 7, h / 2, 9.5, '#1d2023', { v: 700 }); },
  hoffmann(c, b, h) {
    // 50 mL over 324,8 mm ved Ø14,4 innvendig; 0 rett under krana (y = 436 mm, flaten går 118..440)
    const Y = (v: number) => 4 + v * (1000 / (Math.PI * 7.2 * 7.2));
    for (let v = 0; v <= 100; v++) { const x = v / 2; if (Y(x) > h - 2) break; const l = v % 10 === 0 ? b * 0.52 : v % 2 === 0 ? b * 0.34 : b * 0.2; strek(c, 0.4, Y(x), 0.4 + l, Y(x), 0.22, '#f4f5f2'); if (v % 10 === 0) tekst(c, String(x), b * 0.78, Y(x), 2.5, '#f4f5f2', { v: 700 }); }
    tekst(c, 'mL', b * 0.76, 26.5 / 2 + 3.6, 1.9, '#f4f5f2');
  },
  termometer(c, b, h) {
    // y: 48..280 mm over bunnen, −10 °C i 62 mm og 1,75 mm per grad; b = buelengden foran
    const Y = (T: number) => h - (62 + (T + 10) * 1.75 - 48), m = b / 2;
    for (let T = -10; T <= 110; T++) {
      const l = T % 10 === 0 ? 1.55 : T % 5 === 0 ? 1.2 : 0.8; strek(c, m + 0.55, Y(T), m + 0.55 + l, Y(T), 0.13, '#1a1c1e');
      if (T % 10 === 0) { c.save(); c.translate(m - 0.62, Y(T)); c.scale(0.82, 1); tekst(c, String(T).replace('-', '−'), 0, 0, 1.5, '#1a1c1e', { a: 'right' }); c.restore(); }
    }
    tekst(c, '°C', m, Y(116.5), 1.5, '#1a1c1e');
  },
};

/** Levende displayer. Tegnes på nytt bare når verdiene endrer seg. */
export const SKJERM: Record<string, Tegner<Visning>> = {
  varmeplate(c, b, h, d) {
    c.fillStyle = '#050506'; c.fillRect(0, 0, b, h); const R = '#ff3a1e', G = '#ff3a1e';
    siffer(c, String(d.temp), b - 13, 7.8, 8, { farge: R, spok: 'rgba(255,60,30,0.035)', plasser: 4 }); siffer(c, String(d.rpm), b - 13, 19, 8, { farge: G, spok: 'rgba(255,60,30,0.035)', plasser: 4 });
    tekst(c, '°C', b - 7.5, 9.6, 2.3, R, { v: 700 }); tekst(c, 'o/min', b - 6.6, 20.6, 1.8, G, { v: 700 });
    if (d.varmer) { c.fillStyle = R; c.beginPath(); c.arc(5, 7.8, 0.9, 0, 7); c.fill(); }
    if (d.rorer) { c.fillStyle = G; c.beginPath(); c.arc(5, 19, 0.9, 0, 7); c.fill(); }
  },
  vekt(c, b, h, d) {
    lcdBunn(c, b, h); siffer(c, d.tekst, b - 14, h / 2 + 0.6, 18, { plasser: 6, spok: SPOK }); tekst(c, d.enhet || 'g', b - 6.5, h / 2 + 5.8, 5, LCD, { v: 700 });
    if (d.stabil) { c.strokeStyle = LCD; c.lineWidth = 0.5; c.beginPath(); c.arc(5.4, h / 2 + 7, 1.6, 0, 7); c.stroke(); }
    if (d.netto) tekst(c, 'NET', 6, 6, 2.2, LCD, { v: 700 });
  },
  phmeter(c, b, h, d) {
    lcdBunn(c, b, h, '#b4bfa9', '#9fab95'); siffer(c, d.tekst, b - 24, 25, 29, { plasser: 4, spok: SPOK }); tekst(c, d.enhet || 'pH', b - 11.5, 34, 7, LCD, { v: 700 });
    siffer(c, String(d.temp ?? ''), b - 24, 48, 8, { plasser: 3, spok: SPOK }); tekst(c, '°C', b - 15.5, 49.6, 3.4, LCD, { v: 700 }); tekst(c, 'ATC', 9, 48.8, 2.7, LCD, { v: 700 }); if (d.klar) tekst(c, 'KLAR', 11, 8, 2.8, LCD, { v: 700 });
  },
  temperatursensor(c, b, h, d) { lcdBunn(c, b, h); siffer(c, d.tekst, b - 4.6, h / 2 + 0.3, 7.4, { plasser: 4, spok: SPOK }); tekst(c, '°C', b - 2.6, h - 3, 1.9, LCD, { v: 700 }); },
  konduktivitetsmaler(c, b, h, d) { lcdBunn(c, b, h); siffer(c, d.tekst, b - 2.2, 6.4, 7.6, { plasser: 4, spok: SPOK }); tekst(c, d.enhet || 'mS/cm', b - 5.2, h - 2.6, 2, LCD, { v: 700 }); tekst(c, 'ATC', 3.4, h - 2.6, 1.6, LCD, { v: 700 }); },
  multimeter(c, b, h, d) {
    lcdBunn(c, b, h, '#b1bba4', '#9ba68e'); siffer(c, d.tekst, b - 9.5, h / 2 + 1, 15.5, { plasser: 4, spok: SPOK }); tekst(c, d.enhet, b - 5, h - 7.4, d.enhet.length > 1 ? 3.6 : 4.2, LCD, { v: 700 }); if (!d.enhet.endsWith('Ω')) dc(c, b - 5, 5.4, 4.2, LCD); tekst(c, 'AUTO', 5.6, 3.8, 1.9, LCD, { v: 700 });
    for (let i = 0; i <= 40; i++) strek(c, 6 + i * 1, h - 1.2, 6 + i * 1, h - (i % 10 === 0 ? 3 : i % 5 === 0 ? 2.5 : 2.1), 0.16, LCD); const f = Math.min(1, Math.abs(Number(d.brok ?? 0))); c.fillStyle = LCD; c.fillRect(6, h - 1.9, 40 * f, 0.55);
  },
  spektrofotometer(c, b, h, d) {
    lcdBunn(c, b, h, '#b5c0ab', '#a2ae98'); siffer(c, d.tekst, b - 16, 16.5, 17, { plasser: 5, spok: SPOK }); tekst(c, d.enhet || 'Abs', b - 7.6, 22.2, 4.4, LCD, { v: 700 });
    siffer(c, String(d.nm), b - 16, 34.6, 8.4, { plasser: 3, spok: SPOK }); tekst(c, 'nm', b - 10, 36.4, 3.4, LCD, { v: 700 }); tekst(c, d.modus === 'transmittans' ? 'TRANSMITTANS' : 'ABSORBANS', 4, 4.2, 2.3, LCD, { a: 'left', v: 700 }); if (d.klar) tekst(c, 'KLAR', 4, 36.4, 2.7, LCD, { a: 'left', v: 700 });
  },
  stoppeklokke(c, b, h, d) { lcdBunn(c, b, h); siffer(c, d.tekst, b - 15, h / 2 + 0.4, 15.6, { plasser: 4, spok: SPOK }); siffer(c, String(d.hund), b - 3, h / 2 + 3.6, 9, { plasser: 2, spok: SPOK }); if (d.gar) { c.fillStyle = LCD; c.beginPath(); c.moveTo(3, 3); c.lineTo(5.6, 4.5); c.lineTo(3, 6); c.fill(); } },
  stromforsyning_v(c, b, h, d) { c.fillStyle = '#050506'; c.fillRect(0, 0, b, h); if (d.pa) { siffer(c, d.tekst, b - 9.5, h / 2, 13.6, { farge: '#ff3420', spok: 'rgba(255,60,30,0.035)', plasser: 3 }); tekst(c, 'V', b - 4.6, h / 2 + 4.6, 4.2, '#ff3420', { v: 700 }); } },
  stromforsyning_a(c, b, h, d) { c.fillStyle = '#050506'; c.fillRect(0, 0, b, h); if (d.pa) { siffer(c, d.tekst, b - 9.5, h / 2, 13.6, { farge: '#35e04a', spok: 'rgba(60,255,80,0.03)', plasser: 3 }); tekst(c, 'A', b - 4.6, h / 2 + 4.6, 4.2, '#35e04a', { v: 700 }); if (d.grense) tekst(c, 'CC', 4, 3.6, 2.4, '#ff3420', { v: 700 }); } },
};
