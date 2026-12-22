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
  material?: 'glass' | 'porselen' | 'plast' | 'metall';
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

/** Skaler slik at innvendig volum opp til `fillFrac` av høyden blir nøyaktig capacity. */
function fit(inner: P2[], outer: P2[], capacity: number, fillFrac: number, rest: Partial<GlassProfile> = {}): GlassProfile {
  const h0 = outer[outer.length - 1][1];
  let s = 1;
  for (let i = 0; i < 30; i++) {
    const sc = inner.map(([r, y]) => [r * s, y * s] as const);
    s *= Math.cbrt(capacity / volumeAt(sc, h0 * s * fillFrac));
  }
  // Veggtykkelsen beholdes (skaleres ikke): flytt ytterveggen tilsvarende.
  const inn = inner.map(([r, y]) => [r * s, y * s] as const);
  const out = outer.map(([r, y]) => [r * s, y * s] as const);
  return { inner: inn, outer: out, height: h0 * s, capacity, ...rest };
}

const marksEvery = (cap: number, step: number, from: number, labelEvery: number): GlassProfile['marks'] => {
  const m: NonNullable<GlassProfile['marks']> = [];
  for (let i = Math.round(from / step); i * step <= cap + 1e-9; i++) {
    const v = +(i * step).toFixed(4), lab = Math.abs(v / labelEvery - Math.round(v / labelEvery)) < 1e-6;
    m.push({ mL: v, label: lab ? String(v) : undefined, long: lab });
  }
  return m;
};

export function beaker(mL: number): GlassProfile {
  const w = 0.045;
  const inner: P2[] = [[0, 0.06], [0.82, 0.06], ...arc(0.82, 0.24, 0.18, -Math.PI / 2, 0, 6), [1, 2.45], [1.03, 2.55], [1.07, 2.6]];
  const outer: P2[] = [[0, 0], [0.84, 0], ...arc(0.84, 0.2, 0.2 + w * 0, -Math.PI / 2, 0, 6).map(([r, y]) => [r + w * 0.2, y] as const), [1 + w, 2.45], [1.075, 2.55], [1.115, 2.6]];
  const step = mL <= 50 ? 10 : mL <= 150 ? 20 : mL <= 400 ? 50 : 100;
  return fit(inner, outer, mL, 0.86, { spout: { width: 0.55, out: 0.42 }, marks: marksEvery(mL * 0.8, step, step, step), material: 'glass' });
}

export function erlenmeyer(mL: number): GlassProfile {
  const inner: P2[] = [[0, 0.06], [1.22, 0.06], ...arc(1.22, 0.26, 0.2, -Math.PI / 2, 0.1, 6), [0.52, 2.35], [0.46, 2.55], [0.45, 3.15], [0.5, 3.25]];
  const outer: P2[] = [[0, 0], [1.25, 0], ...arc(1.25, 0.24, 0.23, -Math.PI / 2, 0.1, 6), [0.565, 2.37], [0.505, 2.56], [0.495, 3.12], [0.56, 3.25]];
  const step = mL <= 100 ? 25 : mL <= 300 ? 50 : 100;
  return fit(inner, outer, mL, 0.7, { marks: marksEvery(mL * 0.8, step, step, step), material: 'glass' });
}

export function testTube(d = 1.6, h = 16): GlassProfile {
  const w = 0.09, R = d / 2, r = R - w;
  const inner: P2[] = [...arc(0, R, r, -Math.PI / 2, 0, 10), [r, h - 0.15], [r + 0.05, h]];
  const outer: P2[] = [...arc(0, R, R, -Math.PI / 2, 0, 10), [R, h - 0.3], [R + 0.1, h - 0.1], [R + 0.08, h]];
  return { inner, outer, height: h, capacity: volumeAt(inner, h), material: 'glass' };
}

export function cylinder(mL: number): GlassProfile {
  // Høyde/diameter fra vanlige glasserier (10, 25, 50, 100, 250 mL).
  const r = Math.cbrt(mL / (Math.PI * 14)) * 0.98, hFill = mL / (Math.PI * r * r), foot = 1.0, w = 0.13;
  const y0 = foot + 0.15;
  const inner: P2[] = [[0, y0], [r * 0.8, y0], ...arc(r * 0.8, y0 + r * 0.2, r * 0.2, -Math.PI / 2, 0, 5), [r, y0 + hFill * 1.13], [r + 0.12, y0 + hFill * 1.16]];
  const outer: P2[] = [[0, 0], [r * 2.1, 0], [r * 2.1, 0.35], [r + w + 0.15, 0.6], [r + w, foot], [r + w, y0 + hFill * 1.12], [r + w + 0.14, y0 + hFill * 1.16]];
  const step = mL / (mL === 25 ? 50 : mL <= 10 ? 50 : 100) * 1;
  const s = mL <= 10 ? 0.2 : mL <= 25 ? 0.5 : mL <= 100 ? 1 : 2;
  return { inner, outer, height: y0 + hFill * 1.16, capacity: mL, spout: { width: 0.7, out: 0.35 }, marks: marksEvery(mL, s, Math.max(s, step), s * 10), material: 'glass' };
}

export function volumetricFlask(mL: number): GlassProfile {
  const inner: P2[] = [[0, 0.07], [0.62, 0.07], ...arc(0, 0.92, 0.98, -0.95, 1.22, 18), [0.2, 2.15], [0.17, 2.4], [0.17, 4.1], [0.19, 4.2]];
  const outer: P2[] = [[0, 0], [0.66, 0], ...arc(0, 0.92, 1.03, -0.96, 1.22, 18), [0.25, 2.17], [0.215, 2.4], [0.215, 4.0], [0.26, 4.2]];
  const p = fit(inner.sort((a, b) => a[1] - b[1]), outer, mL, 0.74, { joint: 'NS14', material: 'glass' });
  return { ...p, marks: [{ mL, label: `${mL} mL`, long: true }] };
}

export function roundFlask(mL: number): GlassProfile {
  const inner: P2[] = [...arc(0, 1, 0.95, -Math.PI / 2, 1.16, 22), [0.36, 2.0], [0.34, 2.15], [0.34, 2.95], [0.37, 3.0]];
  const outer: P2[] = [...arc(0, 1, 1, -Math.PI / 2, 1.17, 22), [0.42, 2.02], [0.4, 2.16], [0.4, 2.9], [0.46, 3.0]];
  return fit(inner, outer, mL, 0.62, { joint: 'NS29', material: 'glass' });
}

/** 50 mL byrette, 0,1 mL-streker. Volum avleses ovenfra: 0 øverst. */
export function burette(mL = 50): GlassProfile {
  const r = 0.55, w = 0.1, y0 = 9, h = mL / (Math.PI * r * r);
  const inner: P2[] = [[0.02, y0 - 1.2], [0.12, y0 - 1.0], [r, y0], [r, y0 + h], [r, y0 + h + 4], [r + 0.15, y0 + h + 4.3]];
  const outer: P2[] = [[0.07, 0], [0.22, 4.5], [0.3, y0 - 1.2], [r + w, y0], [r + w, y0 + h + 4], [r + w + 0.12, y0 + h + 4.3]];
  return { inner, outer, height: y0 + h + 4.3, capacity: mL, stopcock: { y: y0 - 2.6 }, marks: marksEvery(mL, 0.1, 0, 1), material: 'glass' };
}

export function separatoryFunnel(mL = 250): GlassProfile {
  const inner: P2[] = [[0.06, 1.6], [0.12, 1.75], [1.0, 3.6], ...arc(0, 3.95, 1.06, -0.32, 1.12, 12), [0.4, 5.05], [0.34, 5.2], [0.34, 5.7]];
  const outer: P2[] = [[0.1, 0], [0.14, 1.5], [0.2, 1.75], [1.05, 3.57], ...arc(0, 3.95, 1.11, -0.32, 1.13, 12), [0.46, 5.07], [0.4, 5.2], [0.42, 5.7]];
  return fit(inner, outer, mL, 0.86, { stopcock: { y: 0.24 }, joint: 'NS29', material: 'glass' });
}

export function dish(kind: 'urglass' | 'petriskål' | 'inndampingsskål' | 'digel'): GlassProfile {
  if (kind === 'urglass') {
    const inner = arc(0, 9.12, 9, -Math.PI / 2, -Math.PI / 2 + 0.46, 12), outer = arc(0, 9.12, 9.12, -Math.PI / 2, -Math.PI / 2 + 0.455, 12);
    return { inner, outer, height: inner[12][1], capacity: volumeAt(inner, inner[12][1]), material: 'glass' };
  }
  if (kind === 'petriskål') {
    const inner: P2[] = [[0, 0.12], [4.3, 0.12], [4.4, 0.25], [4.4, 1.5]], outer: P2[] = [[0, 0], [4.45, 0], [4.55, 0.15], [4.55, 1.5]];
    return { inner, outer, height: 1.5, capacity: volumeAt(inner, 1.5), material: 'glass' };
  }
  if (kind === 'inndampingsskål') {
    const inner: P2[] = [[0, 0.3], [1.6, 0.35], [2.9, 1.2], [3.8, 2.6], [4.1, 3.4]], outer: P2[] = [[0, 0], [1.6, 0], [3.1, 1.0], [4.05, 2.55], [4.4, 3.4]];
    return { inner, outer, height: 3.4, capacity: volumeAt(inner, 3.4), spout: { width: 0.5, out: 0.4 }, material: 'porselen' };
  }
  const inner: P2[] = [[0, 0.25], [0.9, 0.28], [1.25, 0.9], [1.75, 3.2]], outer: P2[] = [[0, 0], [1.05, 0], [1.45, 0.85], [1.95, 3.2]];
  return { inner, outer, height: 3.2, capacity: volumeAt(inner, 3.2), material: 'porselen' };
}
