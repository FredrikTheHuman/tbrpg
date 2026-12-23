/** Liten linjegraf på canvas: flere serier med samme enhet, avlesning ved peker, derivert i eget felt under. */
import { fast, tall } from './tekst.ts';
import { h } from './dom.ts';

export interface GrafSerie { navn: string; enhet: string; x: number[]; y: number[]; farge: number }
export interface GrafData {
  serier: GrafSerie[];
  xNavn: string; xEnhet: string;
  /** Vis Δy/Δx for første serie og marker bratteste punkt (ekvivalenspunkt). */
  derivert?: boolean;
  /** Enkeltpunkter i stedet for kurve: en måling mot en annen. x må fortsatt være sortert. */
  punkter?: boolean;
  /** Rett linje gjennom punktene i første serie (minste kvadraters metode). */
  linje?: boolean;
}

export class Graf {
  readonly el: HTMLElement;
  private c = h('canvas', { tabIndex: 0, role: 'img' });
  private tips = h('div.graf-tips', { hidden: true });
  private d: GrafData = { serier: [], xNavn: '', xEnhet: '' };
  private peker: number | null = null;
  private hoyde: number;
  private omr = { x0: 0, x1: 1, px: 0, pw: 1 };
  private ro: ResizeObserver;

  constructor(hoyde = 220) {
    this.hoyde = hoyde;
    this.el = h('div.graf', null, this.c, this.tips);
    this.ro = new ResizeObserver(() => this.tegn());
    this.ro.observe(this.el);
    this.c.addEventListener('pointermove', (e) => { this.peker = e.offsetX; this.tegn(); });
    this.c.addEventListener('pointerleave', () => { this.peker = null; this.tegn(); });
    this.c.addEventListener('blur', () => { this.peker = null; this.tegn(); });
    this.c.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault(); e.stopPropagation();
      this.peker = Math.max(this.omr.px, Math.min(this.omr.px + this.omr.pw, (this.peker ?? this.omr.px + this.omr.pw) + (e.key === 'ArrowLeft' ? -6 : 6)));
      this.tegn();
    });
  }
  sett(d: GrafData): void { this.d = d; this.tegn(); }
  png(): string { return this.c.toDataURL('image/png'); }

  private tegn(): void {
    const B = this.el.clientWidth, der = this.d.derivert && this.d.serier.length > 0, H = this.hoyde + (der ? 84 : 0), dpr = Math.min(3, devicePixelRatio || 1);
    if (!B) return;
    if (this.c.width !== Math.round(B * dpr) || this.c.height !== Math.round(H * dpr)) { this.c.width = Math.round(B * dpr); this.c.height = Math.round(H * dpr); this.c.style.height = `${H}px`; }
    const g = this.c.getContext('2d')!, cs = getComputedStyle(this.el), f = (n: string) => cs.getPropertyValue(n).trim();
    const blekk = f('--blekk-2'), svak = f('--strek'), papir = f('--papir'), akse = f('--strek-2'), farge = (i: number) => f(`--serie-${(i % 6) + 1}`);
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, B, H);
    g.font = `500 13px ${cs.fontFamily}`; g.textBaseline = 'middle';
    const s = this.d.serier.filter((x) => x.x.length > 0);
    if (!s.length) return;
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const q of s) { for (const v of q.x) { if (v < x0) x0 = v; if (v > x1) x1 = v; } for (const v of q.y) { if (v < y0) y0 = v; if (v > y1) y1 = v; } }
    if (x1 - x0 < 1e-9) x1 = x0 + 1;
    const spenn = y1 - y0, min = { pH: 1, '°C': 2 }[s[0].enhet] ?? Math.max(Math.abs(y1) * 0.02, 1e-3);
    if (spenn < min) { const m = (y0 + y1) / 2; y0 = m - min / 2; y1 = m + min / 2; }
    const ty = trinn(y0, y1, 5); y0 = Math.floor(y0 / ty) * ty; y1 = Math.ceil(y1 / ty) * ty;
    if (s[0].enhet === 'pH') { y0 = Math.max(0, y0); y1 = Math.min(14, y1); }
    const dy = desimaler(ty), pl = Math.max(...[y0, y1].map((v) => g.measureText(fast(v, dy)).width)) + 12, pr = 14, pt = 24, pb = 38, hh = this.hoyde - pt - pb;
    const X = (v: number) => pl + ((v - x0) / (x1 - x0)) * (B - pl - pr), Y = (v: number) => pt + (1 - (v - y0) / (y1 - y0)) * hh;
    this.omr = { x0, x1, px: pl, pw: B - pl - pr };
    // Rutenett og akser
    g.lineWidth = 1; g.fillStyle = blekk; g.textAlign = 'right';
    for (let v = y0; v <= y1 + ty * 0.01; v += ty) {
      const y = Math.round(Y(v)) + 0.5;
      g.strokeStyle = Math.abs(v - y0) < ty * 0.01 ? akse : svak; g.beginPath(); g.moveTo(pl, y); g.lineTo(B - pr, y); g.stroke();
      g.fillText(fast(v, dy), pl - 7, y);
    }
    const tx = trinn(x0, x1, Math.max(3, Math.floor((B - pl) / 76))), dx = desimaler(tx);
    g.textAlign = 'center';
    const bunn = this.hoyde - pb;
    for (let v = Math.ceil(x0 / tx - 1e-6) * tx; v <= x1 + tx * 0.001; v += tx) { const x = Math.round(X(v)) + 0.5; g.strokeStyle = akse; g.beginPath(); g.moveTo(x, bunn); g.lineTo(x, bunn + 4); g.stroke(); g.fillText(fast(v, dx), x, bunn + 14); }
    g.textAlign = 'left'; g.fillText(s[0].enhet === 'pH' ? 'pH' : `${s.length === 1 ? s[0].navn + ', ' : ''}${s[0].enhet}`, 0, 8);
    g.textAlign = 'right'; g.fillText([this.d.xNavn, this.d.xEnhet].filter(Boolean).join(', '), B - pr, this.hoyde - 7);
    // Serier
    g.lineJoin = g.lineCap = 'round';
    if (this.d.punkter) for (const q of s) q.x.forEach((v, i) => punkt(g, X(v), Y(q.y[i]), 3, farge(q.farge), papir));
    else for (const q of s) {
      g.strokeStyle = farge(q.farge); g.lineWidth = 2; g.beginPath();
      const n = q.x.length, hopp = Math.max(1, Math.floor(n / (2 * B)));
      for (let i = 0; i < n; i += hopp) { const x = X(q.x[i]), y = Y(q.y[i]); if (i) g.lineTo(x, y); else g.moveTo(x, y); }
      g.lineTo(X(q.x[n - 1]), Y(q.y[n - 1])); g.stroke();
      punkt(g, X(q.x[n - 1]), Y(q.y[n - 1]), 3.5, farge(q.farge), papir);
    }
    const L = this.d.linje ? rettLinje(s[0].x, s[0].y) : null;
    if (L) {
      g.save(); g.beginPath(); g.rect(pl, pt, B - pl - pr, hh); g.clip(); g.strokeStyle = blekk; g.lineWidth = 1.5; g.setLineDash([6, 4]); g.beginPath(); g.moveTo(X(x0), Y(L.a * x0 + L.b)); g.lineTo(X(x1), Y(L.a * x1 + L.b)); g.stroke(); g.restore();
      const t = `Stigning ${tall(L.a)} ${[s[0].enhet, this.d.xEnhet].filter(Boolean).join('/')}`, w = g.measureText(t).width, vx = L.a > 0 ? pl + 8 : B - pr - w - 8; // hjørnet linja ikke går gjennom
      g.fillStyle = papir; g.fillRect(vx - 3, pt - 2, w + 6, 17); g.fillStyle = blekk; g.textAlign = 'left'; g.fillText(t, vx, pt + 7);
    }
    if (der) this.tegnDerivert(g, s[0], X, B, pl, pr, H, { blekk, svak, akse, papir, farge: farge(s[0].farge), Y });
    this.visPeker(g, s, X, Y, { blekk, papir, farge, topp: pt, bunn: der ? H - 18 : bunn }, B);
    this.c.setAttribute('aria-label', `Graf: ${s.map((q) => `${q.navn} fra ${tall(q.y[0])} til ${tall(q.y[q.y.length - 1])} ${q.enhet}`).join('; ')}. ${this.d.xNavn} fra ${tall(x0)} til ${tall(x1)} ${this.d.xEnhet}.`);
  }

  private tegnDerivert(g: CanvasRenderingContext2D, q: GrafSerie, X: (v: number) => number, B: number, pl: number, pr: number, H: number, f: { blekk: string; svak: string; akse: string; papir: string; farge: string; Y: (v: number) => number }): void {
    const D = derivert(q.x, q.y), topp = this.hoyde + 14, bunn = H - 18;
    g.strokeStyle = f.akse; g.lineWidth = 1; g.beginPath(); g.moveTo(pl, bunn + 0.5); g.lineTo(B - pr, bunn + 0.5); g.stroke();
    g.fillStyle = f.blekk; g.textAlign = 'left'; g.fillText(`Δ${q.enhet === 'pH' ? 'pH' : q.enhet}/Δ${this.d.xEnhet}`, 0, topp - 6);
    if (D.x.length < 3) return;
    const m = Math.max(...D.y.map(Math.abs)); if (!(m > 0)) return;
    g.strokeStyle = f.farge; g.lineWidth = 1.5; g.beginPath();
    D.x.forEach((v, i) => { const x = X(v), y = bunn - (Math.abs(D.y[i]) / m) * (bunn - topp); if (i) g.lineTo(x, y); else g.moveTo(x, y); });
    g.stroke();
    const e = ekvivalens(q.x, q.y);
    if (e) {
      const x = X(e.x);
      g.strokeStyle = f.blekk; g.lineWidth = 1.5; g.setLineDash([6, 4]); g.beginPath(); g.moveTo(x, 22); g.lineTo(x, bunn); g.stroke(); g.setLineDash([]);
      punkt(g, x, f.Y(e.y), 4, f.blekk, f.papir);
      const t = `Ekvivalenspunkt ${fast(e.x, 2)} ${this.d.xEnhet}`, w = g.measureText(t).width, hoyre = x + w + 12 < B - pr;
      g.fillStyle = f.papir; g.fillRect(hoyre ? x + 5 : x - w - 9, 22, w + 4, 15); g.fillStyle = f.blekk; g.textAlign = hoyre ? 'left' : 'right'; g.fillText(t, hoyre ? x + 7 : x - 7, 30);
    }
  }

  private visPeker(g: CanvasRenderingContext2D, s: GrafSerie[], X: (v: number) => number, Y: (v: number) => number, f: { blekk: string; papir: string; farge: (i: number) => string; topp: number; bunn: number }, B: number): void {
    const { x0, x1, px, pw } = this.omr;
    if (this.peker == null || this.peker < px - 6 || this.peker > px + pw + 6) { this.tips.hidden = true; return; }
    const v = x0 + ((this.peker - px) / pw) * (x1 - x0), i0 = naermest(s[0].x, v), xv = s[0].x[i0], x = Math.round(X(xv)) + 0.5;
    g.strokeStyle = f.blekk; g.lineWidth = 1; g.beginPath(); g.moveTo(x, f.topp); g.lineTo(x, f.bunn); g.stroke();
    this.tips.replaceChildren(h('div.dempet', null, `${tall(xv, 4)} ${this.d.xEnhet}`), ...s.map((q) => {
      const i = naermest(q.x, xv); punkt(g, X(q.x[i]), Y(q.y[i]), 4, f.farge(q.farge), f.papir);
      return h('div', null, h('i', { style: { background: `var(--serie-${(q.farge % 6) + 1})` } }), h('b', null, `${tall(q.y[i], 4)}${q.enhet === 'pH' ? '' : ' ' + q.enhet}`), s.length > 1 ? h('span.dempet', null, q.navn) : null);
    }));
    this.tips.hidden = false;
    const w = this.tips.offsetWidth;
    this.tips.style.left = `${x + 12 + w > B ? x - w - 12 : x + 12}px`;
  }
}

function punkt(g: CanvasRenderingContext2D, x: number, y: number, r: number, farge: string, ring: string): void {
  g.fillStyle = ring; g.beginPath(); g.arc(x, y, r + 2, 0, 7); g.fill(); g.fillStyle = farge; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
}
function trinn(a: number, b: number, n: number): number { const r = (b - a) / n, p = 10 ** Math.floor(Math.log10(r)), m = r / p; return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p; }
const desimaler = (t: number) => Math.max(0, -Math.floor(Math.log10(t) + 1e-9));
function naermest(x: readonly number[], v: number): number {
  let lo = 0, hi = x.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (x[m] <= v) lo = m; else hi = m; }
  return Math.abs(x[lo] - v) <= Math.abs(x[hi] - v) ? lo : hi;
}

/** Slår sammen punkter som ligger tettere enn 1/300 av spennet, så støy i avlesningen ikke blåses opp i den deriverte. */
export function derivert(x: readonly number[], y: readonly number[]): { x: number[]; y: number[] } {
  const spenn = (x[x.length - 1] ?? 0) - (x[0] ?? 0), min = Math.max(spenn / 300, 1e-9), px: number[] = [], py: number[] = [];
  for (let i = 0; i < x.length; i++) if (!px.length || x[i] - px[px.length - 1] >= min) { px.push(x[i]); py.push(y[i]); }
  const ux: number[] = [], uy: number[] = [];
  for (let i = 1; i < px.length; i++) { ux.push((px[i] + px[i - 1]) / 2); uy.push((py[i] - py[i - 1]) / (px[i] - px[i - 1])); }
  return { x: ux, y: uy };
}
/** Rett linje y = a·x + b. null når punktene ikke har noen utstrekning. */
export function rettLinje(x: readonly number[], y: readonly number[]): { a: number; b: number } | null {
  const n = x.length; if (n < 2) return null;
  const mx = x.reduce((p, v) => p + v, 0) / n, my = y.reduce((p, v) => p + v, 0) / n; let sxx = 0, sxy = 0; for (let i = 0; i < n; i++) { sxx += (x[i] - mx) ** 2; sxy += (x[i] - mx) * (y[i] - my); }
  return sxx > 0 ? { a: sxy / sxx, b: my - (sxy / sxx) * mx } : null;
}
/** Bratteste punkt, funnet som toppen av en parabel gjennom de tre største naboene. null uten tydelig topp. */
export function ekvivalens(x: readonly number[], y: readonly number[]): { x: number; y: number } | null {
  const d = derivert(x, y); if (d.x.length < 7) return null;
  const a = d.y.map(Math.abs); let i = 0; a.forEach((v, k) => { if (v > a[i]) i = k; });
  const snitt = Math.abs((y[y.length - 1] - y[0]) / (x[x.length - 1] - x[0]));
  if (i < 1 || i > a.length - 2 || a[i] < 4 * snitt) return null;
  const [y1, y2, y3] = [a[i - 1], a[i], a[i + 1]], n = y1 - 2 * y2 + y3, hh = (d.x[i + 1] - d.x[i - 1]) / 2, xe = n ? d.x[i] + (0.5 * hh * (y1 - y3)) / n : d.x[i];
  const k = Math.max(1, x.findIndex((v) => v >= xe)), t = (xe - x[k - 1]) / (x[k] - x[k - 1] || 1);
  return { x: xe, y: y[k - 1] + t * (y[k] - y[k - 1]) };
}
