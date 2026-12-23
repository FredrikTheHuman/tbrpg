/** Trykk og displayer på utstyret i utstyr-ekstra.glb. Alt i mm. */
import { DEMP, HVIT, LCD, lcdBunn, LYS, rrekt, siffer, SPOK, strek, tekst, type C, type Tegner, type Visning } from './equipment-trykk.ts';
import type { Prove } from './equipment-ekstra.ts';

type Data = string | undefined;
const MORK = '#23282c', RIST = 'rgba(255,60,30,0.035)', ROD = '#ff3a1e';
const paa = (c: C, x: number, y: number, r = 1.6) => { c.strokeStyle = HVIT; c.lineWidth = 0.4; c.beginPath(); c.arc(x, y, r, -Math.PI / 2 + 0.6, 1.5 * Math.PI - 0.6); c.moveTo(x, y - r - 0.3); c.lineTo(x, y - 0.1); c.stroke(); };
/** Bølgelinjer: varme. */
const varme = (c: C, x: number, y: number) => { c.strokeStyle = HVIT; c.lineWidth = 0.35; for (const dx of [-1.6, 0, 1.6]) { c.beginPath(); c.moveTo(x + dx, y + 2); c.bezierCurveTo(x + dx - 1.4, y + 0.6, x + dx + 1.4, y - 0.6, x + dx, y - 2); c.stroke(); } };

export const TRYKK_EKSTRA: Record<string, Tegner<Data>> = {
  smeltepunkt(c, b, h) { // 136 × 126, lupa i (68, 36), display (39, 98), bryter for fart (104, 97)
    c.fillStyle = MORK; c.fillRect(0, 0, b, h); tekst(c, 'KJEMILAB', 8, 8, 3, HVIT, { a: 'left', v: 700, sperr: 0.9 }); tekst(c, 'Smeltepunkt', b - 8, 8, 2.6, LYS, { a: 'right' }); tekst(c, 'SMP 3', b - 8, 12, 2, DEMP, { a: 'right' });
    varme(c, 18, 31.5); tekst(c, 'VARMER', 18, 36, 1.7, LYS, { v: 700, sperr: 0.2 }); paa(c, 118, 34); 
    [1, 2, 3].forEach((i) => { tekst(c, String(i), 68 + (i - 2) * 13.4, 67.6, 2.3, LYS, { v: 700 }); strek(c, 68 + (i - 2) * 13.4, 64.2, 68 + (i - 2) * 13.4, 65.6, 0.25, DEMP); });
    rrekt(c, 5.2, 81.4, 67.6, 33.2, 2.6, '#0f1214'); tekst(c, 'Temperatur', 7, 78, 2.1, LYS, { a: 'left' });
    ['1', '2', '5', '10'].forEach((s, i) => { const v = ((-60 + i * 40) * Math.PI) / 180, x = 104 + Math.sin(v) * 16.4, y = 97 - Math.cos(v) * 16.4; strek(c, 104 + Math.sin(v) * 12.6, 97 - Math.cos(v) * 12.6, 104 + Math.sin(v) * 14.2, 97 - Math.cos(v) * 14.2, 0.35, HVIT); tekst(c, s, x, y, 2.3, HVIT, { v: 700 }); });
    tekst(c, '°C per minutt', 104, 113.4, 2.1, LYS); tekst(c, 'Maks 300 °C', 7, 119.4, 1.8, DEMP, { a: 'left' });
  },
  plantelampe(c, b, h) { c.fillStyle = '#2b2f33'; c.fillRect(0, 0, b, h); tekst(c, 'KJEMILAB', 4, h / 2 - 1.8, 2.5, HVIT, { a: 'left', v: 700, sperr: 0.6 }); tekst(c, 'LED 18 W   5000 K', 4, h / 2 + 2.6, 2, LYS, { a: 'left' }); tekst(c, 'AV / PÅ      LYS', b - 3.4, h / 2 + 2.6, 1.8, DEMP, { a: 'right' }); },
  torkeskap(c, b, h) { // 276 × 66, display (98, 29), taster x = 158, 178, 198, bryter (250, 31)
    c.fillStyle = MORK; c.fillRect(0, 0, b, h); tekst(c, 'KJEMILAB', 10, 12, 4, HVIT, { a: 'left', v: 700, sperr: 1.1 }); tekst(c, 'Tørkeskap TS 9', 10, 19, 2.8, LYS, { a: 'left' }); tekst(c, '9 L   600 W   maks 200 °C', 10, h - 8, 2.2, DEMP, { a: 'left' });
    rrekt(c, 58.6, 11.6, 78.8, 34.8, 3, '#0d0f11'); tekst(c, 'Temperatur', 61, 50.4, 2.2, LYS, { a: 'left' });
    [['−', 158], ['+', 178], ['SET', 198]].forEach(([s, x]) => tekst(c, s as string, x as number, 41, s === 'SET' ? 2.5 : 4, HVIT, { v: 700 })); varme(c, 226, 29); tekst(c, 'Varm flate', 226, 35.4, 1.9, LYS); paa(c, 250, 55, 1.9);
  },
  analysevekt(c, b, h) { // 186 × 70, display (63, 27)
    c.fillStyle = '#28323b'; c.fillRect(0, 0, b, h); rrekt(c, 63 - 51, 27 - 19, 102, 38, 2.4, '#101417');
    tekst(c, 'KJEMILAB', 12, h - 12.5, 3, HVIT, { a: 'left', v: 700, sperr: 0.8 }); tekst(c, 'KA 220  analysevekt', 12, h - 6.6, 2.2, LYS, { a: 'left' }); tekst(c, 'Maks 220 g    d = 0,001 g', b - 12, h - 6.6, 2.1, LYS, { a: 'right' });
  },
};
export const MERKE_EKSTRA: Record<string, Tegner<Data>> = {
  analysevekt_taster(c, b, h) { const X = (x: number) => x - 58 + b / 2, Y = (z: number) => z + 7.5 + h / 2; tekst(c, '→0/T←', X(44), Y(-17), 2.5, '#fff', { v: 700 }); tekst(c, 'På / Av', X(72), Y(-17), 2.3, '#15181a', { v: 700 }); tekst(c, 'Enhet', X(44), Y(2), 2.3, '#15181a', { v: 700 }); tekst(c, 'Kal', X(72), Y(2), 2.3, '#15181a', { v: 700 }); },
  dryppebrett(c, b, h) { let n = 0; for (const z of [-26, 0, 26]) for (const x of [-39, -13, 13, 39]) tekst(c, String(++n), b / 2 + x - 10.6, h / 2 + z - 10.4, 2.5, 'rgba(70,84,104,0.75)', { v: 700 }); },
  metallstrimmel_topp(c, b, h, d) { const y = h / 2, B = '#262a2d', L = 0.55; for (const s of [-1, 1]) { strek(c, b / 2 + s * 46, y + 14, b / 2 + s * 46, y + 19, L, B); strek(c, b / 2 + s * 46, y + 19, b / 2 + s * 14, y + 19, L, B); } c.strokeStyle = B; c.lineWidth = L; c.strokeRect(b / 2 - 14, y + 16.6, 28, 4.8); tekst(c, d ?? 'Cu', b / 2, y + 19, 3.1, B, { v: 700 }); tekst(c, '67 mm', b / 2, y - 14, 2.1, '#5a6064'); for (const s of [-1, 1]) { strek(c, b / 2 + s * 5, y - 14, b / 2 + s * 33.5, y - 14, 0.2, '#5a6064'); strek(c, b / 2 + s * 33.5, y - 15.6, b / 2 + s * 33.5, y - 12.4, 0.25, '#5a6064'); } },
  metallstrimmel_front(c, b, h) { tekst(c, 'Metallstrimmel', 0.6, h / 2 + 0.2, 4.1, '#262a2d', { a: 'left', v: 700, sperr: 0.12 }); tekst(c, '100 × 15 × 1 mm', b - 0.6, h / 2 + 0.3, 3, '#5a6064', { a: 'right' }); },
};

const tilf = (i: number) => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
const rgb = (f: readonly number[], k = 1, a = 1) => { const s = (x: number) => Math.round(255 * Math.pow(Math.min(1, Math.max(0, x * k)), 1 / 2.2)); return `rgba(${s(f[0])},${s(f[1])},${s(f[2])},${a})`; };

/** Ett kapillarrør slik det ser ut i lupa, 6 × forstørret. x er midten, y0 bunnen av stoffet. */
function rorbilde(c: C, p: Prove, x: number, y0: number, fro: number): void {
  const R = 3.3, H = Math.min(26, p.mm * 6), sm = p.smelt, topp = y0 - H * (1 - 0.32 * sm); let y = y0;
  c.save(); c.beginPath(); c.moveTo(x - R, -2); c.lineTo(x - R, y0 - R); c.arc(x, y0 - R, R, Math.PI, 0, true); c.lineTo(x + R, -2); c.closePath(); c.clip();
  if (H > 0.05) {
    // Smelten: klar væske som lyser opp i midten, med menisk øverst. Krystallene synker sammen i bunnen etter hvert som de smelter.
    if (sm > 0.1) {
      const m = Math.min(1.5, H * 0.3), g = c.createLinearGradient(x - R, 0, x + R, 0), F = (k: number, a: number) => rgb(p.klar, k, a); g.addColorStop(0, F(0.25, 0.95)); g.addColorStop(0.18, F(0.72, 0.8)); g.addColorStop(0.5, F(1.25, 0.72)); g.addColorStop(0.82, F(0.72, 0.8)); g.addColorStop(1, F(0.25, 0.95));
      c.fillStyle = g; c.beginPath(); c.moveTo(x - R, topp - m); c.quadraticCurveTo(x, topp + m * 1.1, x + R, topp - m); c.lineTo(x + R, y0 + 1); c.lineTo(x - R, y0 + 1); c.closePath(); c.fill();
      c.strokeStyle = 'rgba(20,16,10,0.6)'; c.lineWidth = 0.35; c.beginPath(); c.moveTo(x - R, topp - m); c.quadraticCurveTo(x, topp + m * 1.1, x + R, topp - m); c.stroke();
    }
    const fast = H * (1 - sm) * (sm > 0.1 ? 0.95 : 1), krymp = p.fuktig ? 0.86 : 1; y = y0 - fast;
    if (fast > 0.2) {
      const n = Math.min(900, Math.round(fast * 34)); c.fillStyle = rgb(p.farge, p.fuktig ? 0.5 : 0.62); c.beginPath(); for (let i = 0; i <= 12; i++) { const t = i / 12; c.lineTo(x + (t * 2 - 1) * R * krymp, y + (tilf(i + fro) - 0.5) * (sm > 0.1 ? 2.6 : 0.8)); } c.lineTo(x + R * krymp, y0); c.lineTo(x - R * krymp, y0); c.closePath(); c.fill();
      for (let i = 0; i < n; i++) { const k = i + fro * 97, yy = y0 - tilf(k) * fast + (sm > 0.1 ? tilf(k + 5e3) * 1.2 : 0), xx = x + (tilf(k + 1e3) * 2 - 1) * R * krymp, r = 0.12 + 0.3 * tilf(k + 2e3), l = 0.55 + 0.75 * tilf(k + 3e3) - 0.25 * Math.abs(xx - x) / R; c.fillStyle = rgb(p.farge, l * (p.fuktig ? 0.85 : 1), 0.9); c.beginPath(); c.ellipse(xx, yy, r, r * (0.5 + 0.5 * tilf(k + 4e3)), tilf(k + 6e3) * 3, 0, 7); c.fill(); }
      // Fuktig: stoffet slipper glasset, og små dråper henger på veggen.
      if (p.fuktig || sm > 0.1) for (let i = 0; i < 9; i++) { const s = i % 2 ? 1 : -1, r = 0.35 + 0.35 * tilf(i + fro + 40), yy = y0 - tilf(i + fro + 60) * (fast + (sm > 0.1 ? 1 : 3)); c.fillStyle = rgb(p.klar, 0.9, 0.55); c.beginPath(); c.arc(x + s * (R - r * 0.7), yy, r, 0, 7); c.fill(); c.fillStyle = 'rgba(255,252,240,0.9)'; c.beginPath(); c.arc(x + s * (R - r * 0.7) - r * 0.25, yy - r * 0.3, r * 0.26, 0, 7); c.fill(); }
    }
  }
  c.restore();
  // glassveggen: mørke render ytterst og en lys strek
  c.lineWidth = 0.75; c.strokeStyle = 'rgba(16,13,9,0.82)'; c.beginPath(); c.moveTo(x - R - 0.35, -2); c.lineTo(x - R - 0.35, y0 - R); c.arc(x, y0 - R, R + 0.35, Math.PI, 0, true); c.lineTo(x + R + 0.35, -2); c.stroke();
  c.lineWidth = 0.28; c.strokeStyle = 'rgba(255,250,235,0.75)'; c.beginPath(); c.moveTo(x - R + 0.7, -2); c.lineTo(x - R + 0.7, y0 - R); c.moveTo(x + R - 0.95, -2); c.lineTo(x + R - 0.95, y0 - R * 1.4); c.stroke();
}

export const SKJERM_EKSTRA: Record<string, Tegner<Visning>> = {
  smeltepunkt(c, b, h, d) {
    lcdBunn(c, b, h, d.pa ? '#b4c2a4' : '#8f9a86', d.pa ? '#9fae8f' : '#7f8a77'); if (!d.pa) return; siffer(c, d.tekst, b - 12, 10.4, 13.4, { plasser: 4, spok: SPOK }); tekst(c, '°C', b - 5.6, 14.4, 3.8, LCD, { v: 700 });
    tekst(c, d.kjor ? 'START' : 'KLAR', 4, 6, 2.2, LCD, { a: 'left', v: 700 }); tekst(c, `Start ${String(d.start)} °C`, 4, h - 4.6, 2.3, LCD, { a: 'left', v: 700 }); tekst(c, `${String(d.fart)} °C/min`, b - 4, h - 4.6, 2.3, LCD, { a: 'right', v: 700 }); if (d.kjor) { c.fillStyle = LCD; c.beginPath(); c.moveTo(5, 13.4); c.lineTo(8.4, 11); c.lineTo(8.4, 15.8); c.closePath(); c.save(); c.translate(6.7, 13.4); c.rotate(Math.PI / 2); c.translate(-6.7, -13.4); c.fill(); c.restore(); }
  },
  smeltelupe(c, b, h, d) { // rund skive: belyst kammer med tre hull i metallblokka
    const L = d.pa ? 1 : 0.16, g = c.createRadialGradient(b / 2, h * 0.45, 2, b / 2, h / 2, b * 0.55); g.addColorStop(0, `rgb(${Math.round(196 * L)},${Math.round(178 * L)},${Math.round(142 * L)})`); g.addColorStop(0.7, `rgb(${Math.round(124 * L)},${Math.round(108 * L)},${Math.round(82 * L)})`); g.addColorStop(1, `rgb(${Math.round(24 * L)},${Math.round(20 * L)},${Math.round(15 * L)})`); c.fillStyle = g; c.fillRect(0, 0, b, h);
    c.save(); if (!d.pa) c.globalAlpha = 0.3;
    (d.prover as (Prove | null)[]).forEach((p, i) => { const x = b / 2 + (i - 1) * 13.4; const s = c.createLinearGradient(x - 5, 0, x + 5, 0); s.addColorStop(0, 'rgba(12,10,7,0.75)'); s.addColorStop(0.2, 'rgba(12,10,7,0.12)'); s.addColorStop(0.8, 'rgba(12,10,7,0.12)'); s.addColorStop(1, 'rgba(12,10,7,0.75)'); c.fillStyle = s; c.fillRect(x - 5, 0, 10, h - 5); c.fillStyle = 'rgba(14,11,8,0.7)'; c.fillRect(x - 5, h - 5, 10, 5); if (p) rorbilde(c, p, x, h - 6.6, 11 + i * 131); });
    c.restore(); const v = c.createRadialGradient(b / 2, h / 2, b * 0.36, b / 2, h / 2, b * 0.5); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.92)'); c.fillStyle = v; c.fillRect(0, 0, b, h);
  },
  torkeskap(c, b, h, d) { c.fillStyle = '#050506'; c.fillRect(0, 0, b, h); if (!d.pa) return; siffer(c, d.tekst, b - 14, 11.6, 15.6, { farge: ROD, spok: RIST, plasser: 3 }); tekst(c, '°C', b - 7, 7.4, 3.2, ROD, { v: 700 }); siffer(c, String(d.mal), b - 14, 24.6, 6.6, { farge: '#35e04a', spok: 'rgba(60,255,80,0.03)', plasser: 3 }); tekst(c, 'SET', b - 7.2, 25.6, 2, '#35e04a', { v: 700 }); if (d.varmer) { c.fillStyle = ROD; c.beginPath(); c.arc(6, 6, 1.1, 0, 7); c.fill(); tekst(c, 'VARME', 13.6, 6.2, 2, ROD, { v: 700 }); } },
  analysevekt(c, b, h, d) { lcdBunn(c, b, h, '#a9b8b4', '#93a39f'); siffer(c, d.tekst, b - 13, h / 2 + 0.4, 17.4, { plasser: 6, spok: SPOK }); tekst(c, d.enhet || 'g', b - 6, h / 2 + 6, 5, LCD, { v: 700 }); if (d.stabil) { c.strokeStyle = LCD; c.lineWidth = 0.5; c.beginPath(); c.arc(5, h / 2 + 7.4, 1.6, 0, 7); c.stroke(); } if (d.netto) tekst(c, 'NET', 6, 5.4, 2.3, LCD, { v: 700 }); if (d.dor) tekst(c, 'DØR', 15, 5.4, 2.3, LCD, { v: 700 }); },
};
