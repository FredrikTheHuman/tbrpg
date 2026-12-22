/**
 * KONTRAKT – glassprofiler. Felles for fysikk (volum ↔ høyde) og grafikk (rotasjonsflate).
 * Alt i centimeter. y = 0 er undersiden av beholderen (det som står på benken).
 */
export type P2 = readonly [r: number, y: number];

export interface GlassProfile {
  /** Innervegg fra bunnsentrum (r = 0) og opp til kanten. Monotont stigende y. */
  inner: P2[];
  /** Yttervegg fra undersidens sentrum og opp til kanten. */
  outer: P2[];
  /** Total høyde til kanten. */
  height: number;
  /** Nominelt volum mL. */
  capacity: number;
  /** Tut: bredde i radianer og utstikk i cm. */
  spout?: { width: number; out: number };
  /** Målestreker: [mL, tekst?][] plassert av volumeToHeight. */
  marks?: { mL: number; label?: string; long?: boolean }[];
  /** Åpen nederst med kran (byrette, skilletrakt). */
  stopcock?: { y: number };
  /** Slip (NS 14/23, 29/32) i halsen. */
  joint?: 'NS14' | 'NS29';
  material?: 'glass' | 'porselen' | 'plast' | 'metall' | 'isopor';
  /**
   * Beholdere som ikke er rotasjonssymmetriske. `inner`/`outer` er da den volumekvivalente profilen
   * (riktig volum ↔ høyde), mens grafikken tegner den egentlige formen.
   * kasse: kvadratisk kyvette, side = innvendig sidekant. u: U-rør, a = halv avstand mellom beina, r/R = indre/ytre rørradius.
   */
  form?: { type: 'kasse'; side: number; vegg: number } | { type: 'u'; a: number; r: number; R: number };
  /** Sidestuss (sugekolbe): høyde, ytre radius og lengde i cm, peker mot +x. */
  sidestuss?: { y: number; r: number; lengde: number };
  /** Sprøyte: stempelets tetningsflate står i høyden heightAt(inner, mL). */
  stempel?: boolean;
  /** Skrukork (GL45/GL32) med ytre radius og høyde i cm. */
  kork?: { r: number; h: number };
  /** Farget glass: absorpsjon per cm (brunt glass til lysfølsomme stoffer). */
  tint?: [number, number, number];
  /** Fritt skrivefelt (matt emalje) for etikett: midthøyde, bredde og høyde i cm. */
  felt?: { y: number; b: number; h: number };
  /** Påtrykt merke under volumangivelsen, f.eks. «BORO 3.3». */
  merke?: { y: number; tekst: string[]; h: number };
}

/** Forenklet bue mellom to punkter: hjelper til runde hjørner og kolber. */
export function arc(cx: number, cy: number, r: number, a0: number, a1: number, n = 10): P2[] {
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = a0 + ((a1 - a0) * i) / n;
    return [Math.max(0, cx + r * Math.cos(a)), cy + r * Math.sin(a)] as const;
  });
}

export function profileRadius(inner: readonly P2[], y: number): number {
  if (y <= inner[0][1]) return inner[0][0];
  for (let i = 1; i < inner.length; i++) {
    const [r0, y0] = inner[i - 1], [r1, y1] = inner[i];
    if (y <= y1) return y1 === y0 ? r1 : r0 + ((r1 - r0) * (y - y0)) / (y1 - y0);
  }
  return inner[inner.length - 1][0];
}

/** Volum i mL opp til høyde y (kjeglestubber, eksakt for lineære segmenter). */
export function volumeAt(inner: readonly P2[], y: number): number {
  let v = 0;
  for (let i = 1; i < inner.length; i++) {
    const [r0, y0] = inner[i - 1], [r1Full, y1Full] = inner[i];
    if (y <= y0) break;
    const y1 = Math.min(y, y1Full);
    if (y1 <= y0) continue;
    const r1 = r0 + ((r1Full - r0) * (y1 - y0)) / (y1Full - y0);
    v += (Math.PI * (y1 - y0) * (r0 * r0 + r0 * r1 + r1 * r1)) / 3;
  }
  return v;
}

export function heightAt(inner: readonly P2[], mL: number): number {
  const top = inner[inner.length - 1][1];
  let lo = inner[0][1], hi = top;
  if (mL <= 0) return lo;
  if (mL >= volumeAt(inner, top)) return top;
  for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (volumeAt(inner, m) < mL) lo = m; else hi = m; }
  return (lo + hi) / 2;
}

/** Hjørnepunkt med avrundingsradius: [r, y, radius?]. */
type Hj = readonly [number, number, number?];

/** Polygon med avrundede hjørner → polylinje. Gir jevne overganger mellom bunn, vegg, skulder og hals. */
export function avrund(pts: readonly Hj[], bue = 0.26): P2[] {
  const ut: P2[] = [];
  pts.forEach(([x, y, f = 0], i) => {
    if (!f || i === 0 || i === pts.length - 1) { ut.push([x, y]); return; }
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i + 1];
    const la = Math.hypot(ax - x, ay - y), lb = Math.hypot(bx - x, by - y);
    const u = [(ax - x) / la, (ay - y) / la], v = [(bx - x) / lb, (by - y) / lb];
    const cos = u[0] * v[0] + u[1] * v[1], halv = Math.acos(Math.max(-1, Math.min(1, cos))) / 2;
    const d = Math.min(f / Math.tan(halv), la * 0.499, lb * 0.499), R = d * Math.tan(halv);
    const m = Math.hypot(u[0] + v[0], u[1] + v[1]) || 1, c = R / Math.sin(halv);
    const cx = x + ((u[0] + v[0]) / m) * c, cy = y + ((u[1] + v[1]) / m) * c;
    const a0 = Math.atan2(y + u[1] * d - cy, x + u[0] * d - cx);
    let da = Math.atan2(y + v[1] * d - cy, x + v[0] * d - cx) - a0;
    if (da > Math.PI) da -= 2 * Math.PI; else if (da < -Math.PI) da += 2 * Math.PI;
    const n = Math.max(2, Math.ceil(Math.abs(da) / bue));
    for (let k = 0; k <= n; k++) ut.push([Math.max(0, cx + R * Math.cos(a0 + (da * k) / n)), cy + R * Math.sin(a0 + (da * k) / n)]);
  });
  return ut.filter((q, i) => i === 0 || Math.hypot(q[0] - ut[i - 1][0], q[1] - ut[i - 1][1]) > 1e-4);
}

/** Fysisk innervegg skal ha monotont stigende y. */
const stigende = (p: P2[]): P2[] => { let m = -Infinity; return p.map(([r, y]) => [r, (m = Math.max(m, y))] as const); };

const marksEvery = (cap: number, step: number, from: number, labelEvery: number): GlassProfile['marks'] => {
  const m: NonNullable<GlassProfile['marks']> = [];
  for (let i = Math.round(from / step); i * step <= cap + 1e-9; i++) {
    const v = +(i * step).toFixed(4), lab = Math.abs(v / labelEvery - Math.round(v / labelEvery)) < 1e-6;
    m.push({ mL: v, label: lab ? String(v) : undefined, long: lab });
  }
  return m;
};

/** Nærmeste oppføring i en størrelsestabell; mellomstørrelser skaleres med volumets kubikkrot. */
function mål<T extends number[]>(tab: Record<number, T>, mL: number): T {
  if (tab[mL]) return tab[mL];
  const k = Object.keys(tab).map(Number).reduce((a, b) => (Math.abs(Math.log(b / mL)) < Math.abs(Math.log(a / mL)) ? b : a));
  const s = Math.cbrt(mL / k);
  return tab[k].map((v) => v * s) as T;
}

/** Finn x i [lo, hi] slik at den stigende funksjonen f(x) = mål. */
function løs(f: (x: number) => number, mål: number, lo: number, hi: number): number {
  for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if (f(m) < mål) lo = m; else hi = m; }
  return (lo + hi) / 2;
}

/** Lav form, DIN 12331 / ISO 3819: ytre diameter × høyde. */
export function beaker(mL: number): GlassProfile {
  const [D, h, w] = mål({ 50: [4.2, 6.0, 0.12], 100: [5.0, 7.0, 0.13], 250: [7.0, 9.5, 0.14], 400: [8.0, 11.0, 0.15], 600: [9.0, 12.5, 0.16], 1000: [10.5, 14.5, 0.18] }, mL);
  const R = D / 2, r = R - w, b = w * 1.55, k = R * 0.2;
  const inner = stigende(avrund([[0, b * 0.92], [r * 0.45, b], [r, b, k * 0.85], [r, h - 0.42, 0.5], [r + 0.13, h - 0.03]]));
  const outer = avrund([[0, 0.09], [R * 0.55, 0.05], [R * 0.74, 0, 0.3], [R, 0, k], [R, h - 0.42, 0.5], [R + 0.15, h - 0.09, 0.1], [R + 0.13, h - 0.02]]);
  const step = mL <= 50 ? 10 : mL <= 150 ? 20 : mL <= 400 ? 50 : 100;
  return {
    inner, outer, height: h, capacity: mL, spout: { width: 0.36, out: 0.13 * R }, marks: marksEvery(mL * 0.8, step, step, step), material: 'glass',
    felt: { y: h * 0.44, b: R * 0.72, h: h * 0.2 }, merke: { y: h * 0.7, tekst: [`${mL} ml`, 'BORO 3.3'], h: h * 0.05 },
  };
}

/** Smal hals, DIN 1773: ytre bunndiameter, høyde, ytre halsdiameter. */
export function erlenmeyer(mL: number): GlassProfile {
  const [D, h, dh, w] = mål({ 50: [5.1, 9.0, 2.2, 0.11], 100: [6.4, 10.5, 2.2, 0.12], 250: [8.5, 14.5, 3.4, 0.13], 500: [10.5, 18.0, 3.4, 0.15], 1000: [13.1, 22.0, 4.2, 0.17] }, mL);
  const R = D / 2, q = dh / 2, b = w * 1.6, yHals = h - Math.max(2.9, h * 0.265), k = R * 0.2;
  const inner = stigende(avrund([[0, b * 0.92], [R * 0.5, b], [R - w, b, k * 0.9], [R - w - 0.05, k * 1.5, 1.5], [q - w, yHals, 1.7], [q - w, h - 0.35, 0.4], [q - w + 0.11, h - 0.03]]));
  const outer = avrund([[0, 0.1], [R * 0.6, 0.05], [R * 0.76, 0, 0.3], [R, 0, k], [R - 0.05, k * 1.5, 1.5], [q, yHals, 1.7], [q, h - 0.35, 0.4], [q + 0.15, h - 0.12, 0.1], [q + 0.13, h - 0.02]]);
  const step = mL <= 100 ? 25 : mL <= 300 ? 50 : 100;
  return {
    inner, outer, height: h, capacity: mL, marks: marksEvery(mL * 0.8, step, step, step), material: 'glass',
    felt: { y: h * 0.31, b: R * 0.72, h: h * 0.13 }, merke: { y: h * 0.52, tekst: [`${mL} ml`, 'BORO 3.3'], h: h * 0.032 },
  };
}

export function testTube(d = 1.6, h = 16): GlassProfile {
  const w = 0.1, R = d / 2, r = R - w;
  const inner: P2[] = [...arc(0, R + 0.02, r, -Math.PI / 2, 0, 7), [r, h - 0.2], [r + 0.05, h - 0.02]];
  const outer: P2[] = [...arc(0, R, R, -Math.PI / 2, 0, 7), [R, h - 0.32], [R + 0.05, h - 0.2], [R + 0.08, h - 0.1], [R + 0.06, h - 0.02]];
  return { inner, outer, height: h, capacity: volumeAt(inner, h - 0.02), material: 'glass', felt: { y: h * 0.78, b: R * 1.0, h: 2.2 } };
}

/** Høy form, ISO 4788: indre diameter og totalhøyde. */
export function cylinder(mL: number): GlassProfile {
  const [d, h, w] = mål({ 10: [1.1, 14, 0.12], 25: [1.65, 17, 0.13], 50: [2.15, 20, 0.15], 100: [2.65, 25, 0.17], 250: [3.75, 33.5, 0.19], 500: [5.0, 38, 0.21] }, mL);
  const r = d / 2, R = r + w, fot = 0.42 + r * 0.12, F = r * 1.35 + 1.05, y0 = fot + 0.75;
  const inner = stigende(avrund([[0, y0], [r, y0, r * 0.55], [r, h - 0.4, 0.4], [r + 0.1, h - 0.03]]));
  const outer = avrund([[0, 0.16], [F * 0.6, 0.12], [F * 0.7, 0, 0.1], [F, 0, 0.12], [F, fot * 0.8, 0.16], [R + 0.02, fot + 0.12, 0.5], [R, y0 + 0.5, 0.6], [R, h - 0.4, 0.4], [R + 0.13, h - 0.11, 0.09], [R + 0.11, h - 0.02]]);
  const s = mL <= 10 ? 0.2 : mL <= 25 ? 0.5 : mL <= 100 ? 1 : mL <= 250 ? 2 : 5;
  return {
    inner, outer, height: h, capacity: mL, spout: { width: 0.5, out: 0.24 * R + 0.1 }, marks: marksEvery(mL, s, s * (mL <= 10 ? 5 : 10), s * 10), material: 'glass',
    merke: { y: h * 0.93, tekst: [`${mL} ml`], h: 0.09 + r * 0.16 },
  };
}

/** ISO 1042: kroppsdiameter, totalhøyde, indre halsdiameter. Kroppens skulder tilpasses så merket havner midt i halsen. */
export function volumetricFlask(mL: number): GlassProfile {
  const [D, h, dh, w] = mål({ 50: [5.0, 14, 1.1, 0.11], 100: [6.1, 17, 1.25, 0.12], 250: [8.1, 22, 1.55, 0.13], 500: [10.2, 26, 1.9, 0.15], 1000: [12.7, 30, 2.1, 0.17] }, mL);
  const q = dh / 2, b = w * 1.7, yMerke = h * 0.66;
  const lag = (R: number): { inner: P2[]; outer: P2[] } => {
    const ys = R * 1.86, bunn = R * 0.62; // kuleformet kropp som glir over i halsen i en svak konus
    return {
      inner: stigende(avrund([[0, b * 0.92], [bunn - w, b, R * 0.16], [R - w, R * 0.5, R * 0.72], [R - w, R * 1.02, R * 0.8], [q + 0.12, ys, R * 0.5], [q, ys + R * 0.7, 2], [q, h - 2.1], [q + 0.1, h - 0.03]], 0.2)),
      outer: avrund([[0, 0.12], [bunn * 0.7, 0.07], [bunn * 0.82, 0, 0.2], [bunn, 0, R * 0.16], [R, R * 0.48, R * 0.75], [R, R * 1.03, R * 0.82], [q + w + 0.12, ys + 0.07, R * 0.5], [q + w, ys + R * 0.7, 2], [q + w, h - 2.2, 0.4], [q + w + 0.1, h - 1.9, 0.4], [q + w + 0.12, h - 0.1, 0.06], [q + w + 0.05, h - 0.02]], 0.2),
    };
  };
  const R = løs((x) => volumeAt(lag(x).inner, yMerke), mL, D * 0.35, D * 0.65);
  return { ...lag(R), height: h, capacity: mL, joint: 'NS14', material: 'glass', marks: [{ mL, long: true }], merke: { y: R * 1.12, tekst: [`${mL} ml`, 'BORO 3.3', 'A  20 °C'], h: h * 0.03 } };
}

/** DIN 12347 med slip NS 29/32. */
export function roundFlask(mL: number): GlassProfile {
  const [D, h, w] = mål({ 50: [5.1, 9.0, 0.13], 100: [6.4, 10.5, 0.14], 250: [8.5, 14.0, 0.15], 500: [10.5, 16.8, 0.17] }, mL);
  const R = D / 2, qi = 1.29, qo = 1.6, a = Math.asin(Math.min(0.9, qo / R)), ai = Math.asin(Math.min(0.9, qi / (R - w)));
  const inner = stigende([...arc(0, R, R - w, -Math.PI / 2, Math.PI / 2 - ai - 0.12, 15), ...avrund([[qi + 0.09, R + (R - w) * Math.cos(ai) + 0.1], [qi, R + (R - w) * Math.cos(ai) + 0.45, 0.5], [qi, h - 3.2], [1.46, h - 0.05]])]);
  const outer = [...arc(0, R, R, -Math.PI / 2, Math.PI / 2 - a - 0.12, 15), ...avrund([[qo + 0.1, R + R * Math.cos(a) + 0.1], [qo, R + R * Math.cos(a) + 0.5, 0.5], [qo, h - 3.1, 0.3], [qo + 0.1, h - 2.8, 0.3], [qo + 0.14, h - 0.12, 0.08], [qo + 0.06, h - 0.02]])];
  return { inner, outer, height: h, capacity: mL, joint: 'NS29', material: 'glass', merke: { y: R * 1.12, tekst: [`${mL} ml`, 'BORO 3.3'], h: h * 0.036 } };
}

/** Tykkvegget sugekolbe (Büchnerkolbe), DIN 12476. */
export function suctionFlask(mL = 250): GlassProfile {
  const [D, h, dh, w] = mål({ 100: [6.8, 11.0, 2.9, 0.26], 250: [8.9, 15.5, 4.0, 0.3], 500: [10.8, 18.5, 4.0, 0.33] }, mL);
  const R = D / 2, q = dh / 2, b = w * 1.4, yHals = h - h * 0.31, k = R * 0.22;
  const inner = stigende(avrund([[0, b * 0.92], [R - w, b, k * 0.9], [R - w - 0.05, k * 1.6, 1.4], [q - w, yHals, 1.9], [q - w, h - 0.4, 0.3], [q - w + 0.12, h - 0.03]]));
  const outer = avrund([[0, 0.12], [R * 0.76, 0, 0.3], [R, 0, k], [R - 0.05, k * 1.6, 1.4], [q, yHals, 1.9], [q, h - 0.75, 0.2], [q + 0.2, h - 0.6, 0.12], [q + 0.22, h - 0.12, 0.12], [q + 0.1, h - 0.02]]);
  const step = mL <= 100 ? 25 : mL <= 300 ? 50 : 100;
  return {
    inner, outer, height: h, capacity: mL, marks: marksEvery(mL * 0.8, step, step, step), material: 'glass', sidestuss: { y: yHals + (h - yHals) * 0.38, r: 0.5, lengde: 3.6 },
    felt: { y: h * 0.31, b: R * 0.7, h: h * 0.13 }, merke: { y: h * 0.52, tekst: [`${mL} ml`, 'BORO 3.3'], h: h * 0.032 },
  };
}

/** 50 mL byrette, 0,1 mL-streker. Volum avleses ovenfra: 0 øverst. */
export function burette(mL = 50): GlassProfile {
  const r = 0.55, w = 0.1, y0 = 9, h = mL / (Math.PI * r * r), topp = y0 + h + 4.3;
  const inner: P2[] = [[0.03, y0 - 1.6], [0.12, y0 - 1.3], [0.4, y0 - 0.45], [r - 0.04, y0 - 0.12], [r, y0 + 0.1], [r, topp - 0.4], [r + 0.13, topp - 0.03]];
  const outer: P2[] = [[0.07, 0], [0.1, 0.06], [0.17, 1.6], [0.3, 3.4], [0.33, y0 - 1.9], [0.34, y0 - 1.45], [r + w - 0.13, y0 - 0.5], [r + w - 0.03, y0 - 0.12], [r + w, y0 + 0.15], [r + w, topp - 0.45], [r + w + 0.13, topp - 0.13], [r + w + 0.12, topp - 0.02]];
  return {
    inner, outer, height: topp, capacity: mL, stopcock: { y: y0 - 2.9 }, marks: marksEvery(mL, 0.1, 0, 1), material: 'glass',
    merke: { y: y0 + h + 1.9, tekst: [`${mL} ml`, '1/10', '20 °C'], h: 0.3 },
  };
}

/** Pæreformet skilletrakt (Squibb) med stilk og slip. */
export function separatoryFunnel(mL = 250): GlassProfile {
  const s = Math.cbrt(mL / 250), w = 0.16;
  const lag = (R: number): { inner: P2[]; outer: P2[] } => ({
    inner: stigende(avrund([[0.08, 8.3], [0.16, 8.55], [0.42, 9.3, 1], [R - w, 17.6 * s + 1.5, R * 0.95], [R - w - 0.2, 20.8 * s + 1.5, R * 0.75], [1.05, 22.2 * s + 1.9, 0.7], [1.0, 23.4 * s + 2], [1.15, 26 * s + 1.97]], 0.22)),
    outer: avrund([[0.3, 0], [0.42, 0.9], [0.42, 6.6], [0.44, 8.2, 0.6], [0.62, 9.2, 1], [R, 17.6 * s + 1.45, R * 0.97], [R - 0.2, 20.9 * s + 1.55, R * 0.77], [1.22, 22.3 * s + 1.95, 0.7], [1.18, 23.4 * s + 2, 0.3], [1.32, 23.8 * s + 2, 0.3], [1.36, 26 * s + 1.9, 0.08], [1.28, 26 * s + 1.98]], 0.22),
  });
  const R = løs((x) => volumeAt(lag(x).inner, 21.4 * s + 1.7), mL, 2.4 * s, 6.5 * s);
  return { ...lag(R), height: 26 * s + 2, capacity: mL, stopcock: { y: 7.4 }, joint: 'NS29', material: 'glass', merke: { y: 18 * s + 1.5, tekst: [`${mL} ml`, 'BORO 3.3'], h: 0.42 } };
}

export function dish(kind: 'urglass' | 'petriskål' | 'inndampingsskål' | 'digel'): GlassProfile {
  if (kind === 'urglass') {
    const inner = arc(0, 9.17, 9, -Math.PI / 2, -Math.PI / 2 + 0.46, 10), outer = arc(0, 9.17, 9.17, -Math.PI / 2, -Math.PI / 2 + 0.46, 10);
    return { inner, outer, height: inner[10][1], capacity: volumeAt(inner, inner[10][1]), material: 'glass' };
  }
  if (kind === 'petriskål') {
    const inner = avrund([[0, 0.13], [4.38, 0.13, 0.2], [4.38, 1.49]]), outer = avrund([[0, 0.03], [4.1, 0.03], [4.3, 0, 0.1], [4.53, 0, 0.12], [4.53, 1.42, 0.05], [4.49, 1.49]]);
    return { inner, outer, height: 1.5, capacity: volumeAt(inner, 1.49), material: 'glass' };
  }
  if (kind === 'inndampingsskål') {
    const inner = avrund([[0, 0.3], [1.9, 0.34, 1.1], [3.6, 1.9, 2.6], [4.12, 3.62]]), outer = avrund([[0, 0.1], [1.7, 0.1], [1.75, 0, 0.05], [2.1, 0, 0.25], [3.85, 1.75, 2.6], [4.38, 3.48, 0.1], [4.34, 3.6]]);
    return { inner, outer, height: 3.62, capacity: volumeAt(inner, 3.6), spout: { width: 0.34, out: 0.42 }, material: 'porselen' };
  }
  const inner = avrund([[0, 0.26], [0.95, 0.28, 0.5], [1.72, 3.18]]), outer = avrund([[0, 0.08], [0.85, 0.08], [0.9, 0, 0.05], [1.12, 0, 0.16], [1.93, 3.08, 0.08], [1.89, 3.17]]);
  return { inner, outer, height: 3.2, capacity: volumeAt(inner, 3.17), material: 'porselen' };
}

/** Rundt glasskar (krystallisasjonsskål) til vannbad, isbad og oppsamling av gass. */
export function trough(mL = 3000): GlassProfile {
  const s = Math.cbrt(mL / 3000), R = 10 * s, w = 0.28, h = 11.4 * s;
  return {
    inner: stigende(avrund([[0, 0.34], [R - w, 0.36, 1.1], [R - w, h - 0.3, 0.3], [R - w + 0.06, h - 0.05]])),
    outer: avrund([[0, 0.12], [R * 0.82, 0.05], [R * 0.86, 0, 0.3], [R, 0, 1.3], [R, h - 0.5, 0.2], [R + 0.12, h - 0.25, 0.16], [R + 0.05, h - 0.03]]),
    height: h, capacity: mL, spout: { width: 0.16, out: 0.6 }, material: 'glass',
  };
}

/** Kaffekopp-kalorimeter i isopor. Lokket er en egen del i grafikken. */
export function calorimeter(mL = 200): GlassProfile {
  const s = Math.cbrt(mL / 200), w = 0.3;
  return {
    inner: stigende(avrund([[0, 0.45], [2.45 * s, 0.45, 0.35], [3.55 * s, 9.1 * s]])),
    outer: avrund([[0, 0.12], [2.4 * s, 0.12], [2.45 * s, 0, 0.06], [2.45 * s + w, 0, 0.16], [3.5 * s + w, 8.6 * s, 0.1], [3.7 * s + w, 8.7 * s, 0.12], [3.7 * s + w, 9.1 * s, 0.12], [3.6 * s + w * 0.6, 9.12 * s]]),
    height: 9.12 * s, capacity: mL, material: 'isopor',
  };
}

/** Kvadratisk kyvette med 1 cm lysvei (12,5 mm utvendig, 45 mm høy). */
export function cuvette(mL = 4): GlassProfile {
  const side = 1, vegg = 0.125, b = 0.2, h = 4.5, q = side / Math.sqrt(Math.PI), Q = (side + 2 * vegg) / Math.sqrt(Math.PI);
  return { inner: [[0, b], [q, b], [q, h]], outer: [[0, 0], [Q, 0], [Q, h]], height: h, capacity: mL, material: 'glass', form: { type: 'kasse', side, vegg } };
}

/** U-rør: to søyler med felles væskenivå. Ekvivalentprofilen følger volumet i buen eksakt nok til avlesning. */
export function uTube(mL = 100): GlassProfile {
  const h = 16, R = 1.15, r = 1.0, a = 4.2, y0 = R; // buens senter ligger i y = a + R
  const yc = a + R, inner: P2[] = [[0, y0 - r]];
  // Tverrsnittsareal av halvtorusen i høyden y, integrert over rørets dybde.
  const areal = (y: number): number => {
    if (y >= yc) return 2 * Math.PI * r * r;
    let A = 0;
    const N = 60, d = yc - y;
    for (let i = 0; i < N; i++) {
      const z = -r + (2 * r * (i + 0.5)) / N, q = Math.sqrt(r * r - z * z), ytre = Math.sqrt(Math.max(0, (a + q) ** 2 - d * d)), indre = Math.sqrt(Math.max(0, (a - q) ** 2 - d * d));
      A += 2 * (ytre - indre) * ((2 * r) / N);
    }
    return A;
  };
  for (let i = 1; i <= 14; i++) { const y = y0 - r + ((yc - y0 + r) * i) / 14; inner.push([Math.sqrt(areal(y) / Math.PI), y]); }
  inner.push([Math.sqrt(2) * r, h]);
  return { inner, outer: inner.map(([x, y], i) => [i ? x + 0.15 : 0, Math.max(0, i === inner.length - 1 ? y : y - 0.15)] as const), height: h, capacity: mL, material: 'glass', form: { type: 'u', a, r, R } };
}

/** 100 mL gassprøyte: sylinder med spiss nede og stempel som skyves opp av gassen. */
export function gasSyringe(mL = 100): GlassProfile {
  const r = 1.72, w = 0.17, y0 = 2.6, h = y0 + 0.25 + mL / (Math.PI * r * r) + 2.6;
  return {
    inner: [[0.12, y0 - 0.3], [0.3, y0], [r - 0.05, y0 + 0.12], [r, y0 + 0.25], [r, h - 0.03]],
    outer: avrund([[0.2, 0], [0.34, 1.9, 0.3], [0.5, y0 - 0.35, 0.2], [r + w, y0 - 0.1, 0.25], [r + w, h - 0.7, 0.2], [r + w + 0.55, h - 0.5, 0.12], [r + w + 0.55, h - 0.12, 0.12], [r + 0.12, h - 0.02]]),
    height: h, capacity: mL, stempel: true, marks: marksEvery(mL, 1, 0, 10), material: 'glass', merke: { y: h - 1.5, tekst: [`${mL} ml`], h: 0.36 },
  };
}

/** Laboratorieflaske med blå skrukork (ISO 4796). brun = lysbeskyttet glass. */
export function reagentBottle(mL = 500, brun = false): GlassProfile {
  const [D, h, dh, w] = mål({ 100: [5.6, 9.6, 3.0, 0.2], 250: [7.0, 13.4, 4.0, 0.22], 500: [8.6, 17.2, 4.0, 0.24], 1000: [10.1, 22.2, 4.0, 0.26] }, mL);
  const R = D / 2, q = dh / 2, yh = h - 2.3;
  return {
    inner: stigende(avrund([[0, w * 1.5], [R - w, w * 1.7, R * 0.2], [R - w, yh - R * 0.5, R * 0.55], [q - w, yh + 0.1, 0.7], [q - w, h - 0.03]])),
    outer: avrund([[0, 0.2], [R * 0.7, 0.12], [R * 0.78, 0, 0.3], [R, 0, R * 0.2], [R, yh - R * 0.5, R * 0.58], [q, yh, 0.6], [q, h - 0.1, 0.08], [q - 0.05, h - 0.02]]),
    height: h, capacity: mL, material: 'glass', kork: { r: q + 0.42, h: 2.3 }, tint: brun ? [0.9, 3.2, 14] : undefined,
    felt: { y: h * 0.36, b: R * 1.9, h: h * 0.36 },
  };
}

export function mortar(mL = 150): GlassProfile {
  const s = Math.cbrt(mL / 150);
  const m = (p: Hj[]): Hj[] => p.map(([r, y, f]) => [r * s, y * s, f && f * s]);
  return {
    inner: stigende(avrund(m([[0, 1.1], [2.6, 1.15, 2.4], [4.6, 3.6, 2.6], [5.1, 6.1]]))), outer: avrund(m([[0, 0.25], [2.6, 0.25], [2.75, 0, 0.1], [3.3, 0, 0.3], [3.25, 0.9, 0.5], [5.3, 3.3, 2.6], [5.72, 5.9, 0.2], [5.6, 6.1]])),
    height: 6.12 * s, capacity: mL, spout: { width: 0.3, out: 0.5 * s }, material: 'porselen',
  };
}
