/** Væskeflatens mekanikk på CPU: høyde ved vippet glass, skvulp, virvel og fargeskyer. Lokale cm. */
import { Vector3 } from 'three';
import { heightAt, profileRadius, volumeAt, type P2 } from '../../lab/profiles.ts';

/** Volum (mL) under planet {p : p·n = c} inne i rotasjonsprofilen. */
export function volumUnderPlan(inner: readonly P2[], n: Vector3, c: number, lag = 72): number {
  const y0 = inner[0][1], y1 = inner[inner.length - 1][1], h = (y1 - y0) / lag, t = Math.hypot(n.x, n.z);
  if (t < 1e-5) return volumeAt(inner, n.y > 0 ? c / n.y : y1);
  let V = 0;
  for (let i = 0; i < lag; i++) {
    const y = y0 + (i + 0.5) * h, r = profileRadius(inner, y), s = (c - y * n.y) / t;
    if (s >= r) V += Math.PI * r * r * h;
    else if (s > -r) V += (r * r * (Math.PI - Math.acos(s / r)) + s * Math.sqrt(r * r - s * s)) * h;
  }
  return V;
}

/** Planets høyde c langs normalen n slik at volumet under blir mL. */
export function hoydeForVolum(inner: readonly P2[], n: Vector3, mL: number): number {
  if (Math.hypot(n.x, n.z) < 1e-4) return heightAt(inner, mL) * n.y;
  const R = Math.max(...inner.map((q) => q[0])), H = inner[inner.length - 1][1];
  let lo = -R - Math.abs(H), hi = R + Math.abs(H);
  for (let i = 0; i < 26; i++) { const m = (lo + hi) / 2; if (volumUnderPlan(inner, n, m) < mL) lo = m; else hi = m; }
  return (lo + hi) / 2;
}

const G = 9.81;

/** Første skvulpemodus som dempet fjær i to retninger. Helningen er grensen for flatens normal. */
export class Skvulp {
  hx = 0; hz = 0; private vx = 0; private vz = 0;
  private p = new Vector3(); private v = new Vector3(); private a = new Vector3(); private startet = false;
  /** Bølgeenergi 0..1 til krusninger. */
  uro = 0;

  /** pos: et punkt i beholderen i verden (m). R, h: radius og væskedybde i cm. visk relativt til vann. */
  steg(pos: Vector3, dt: number, R: number, h: number, visk: number) {
    if (dt <= 0) return;
    const d = Math.min(dt, 0.05);
    if (!this.startet) { this.p.copy(pos); this.startet = true; }
    const nv = this.a.subVectors(pos, this.p).divideScalar(dt);
    if (nv.length() > 6) nv.set(0, 0, 0); // flyttet av verden, ikke dyttet
    const ax = (nv.x - this.v.x) / dt, az = (nv.z - this.v.z) / dt;
    this.v.copy(nv); this.p.copy(pos);
    const k = 1.84 / Math.max(0.3, R) * 100, w = Math.sqrt(G * k * Math.tanh(k * Math.max(0.1, h) / 100));
    const c = 2 * w * Math.min(0.7, 0.035 + 0.02 * Math.sqrt(visk) + 0.05 / Math.max(0.5, R));
    const lim = (x: number) => Math.max(-0.5, Math.min(0.5, x)), mx = lim(-ax / G), mz = lim(-az / G), n = Math.max(1, Math.ceil(d * w / 0.4));
    for (let i = 0; i < n; i++) {
      const e = d / n;
      this.vx += (-w * w * (this.hx - mx) - c * this.vx) * e; this.vz += (-w * w * (this.hz - mz) - c * this.vz) * e;
      this.hx = lim(this.hx + this.vx * e); this.hz = lim(this.hz + this.vz * e);
    }
    const E = Math.hypot(this.hx, this.hz) + Math.hypot(this.vx, this.vz) / w;
    this.uro += (Math.min(1, E * 6) - this.uro) * Math.min(1, d * (E * 6 > this.uro ? 12 : 1.6));
  }
  dytt(x: number, z: number) { this.vx += x; this.vz += z; }
}

export interface Fargesky { p: Vector3; r: number; sigma: Vector3; vy: number; alder: number; }

/** Fargefaner der dråper og stråler treffer: synker, vokser og tones ut etter hvor godt det røres. */
export class Fargeskyer {
  readonly liste: Fargesky[] = [];
  legg(p: Vector3, farge: readonly number[], styrke: number) {
    const s = new Vector3(...([0, 1, 2].map((i) => -Math.log(Math.max(0.004, Math.min(0.999, farge[i] ?? 1))) * styrke) as [number, number, number]));
    // Dråper tett etter hverandre på samme sted mater samme sky.
    const nær = this.liste.find((q) => q.alder < 0.5 && q.p.distanceTo(p) < 0.8);
    if (nær) { nær.sigma.lerp(s, 0.5).addScaledVector(s, 0.2); nær.alder *= 0.6; nær.r = Math.min(nær.r + 0.04, 1.2); return; }
    if (this.liste.length >= 6) this.liste.splice(this.liste.reduce((a, q, i, l) => (q.sigma.length() < l[a].sigma.length() ? i : a), 0), 1);
    this.liste.push({ p: p.clone(), r: 0.32, sigma: s, vy: -5, alder: 0 });
  }
  steg(dt: number, omroring: number, R: number, bunn: number) {
    const L = this.liste, tau = 3.2 / (1 + omroring * 9);
    for (let i = L.length - 1; i >= 0; i--) {
      const q = L[i];
      q.alder += dt; q.vy *= Math.exp(-dt * 2.6); q.p.y = Math.max(bunn + q.r * 0.4, q.p.y + (q.vy - 0.35) * dt);
      const r0 = q.r; q.r = Math.min(R * 1.3, q.r + dt * (0.45 + omroring * 4 + 0.7 * Math.exp(-q.alder * 2)));
      // Samme stoffmengde i større volum: halvveis mellom flate- og romfortynning ser riktig ut i en stripete sky.
      q.sigma.multiplyScalar(Math.pow(r0 / q.r, 1.7) * Math.exp(-dt / tau * Math.min(1, q.alder)));
      if (omroring > 0.02) { const a = omroring * 6 * dt, c = Math.cos(a), s = Math.sin(a), x = q.p.x; q.p.x = c * x + s * q.p.z; q.p.z = c * q.p.z - s * x; }
      if (q.sigma.length() < 0.004) L.splice(i, 1);
    }
  }
}
