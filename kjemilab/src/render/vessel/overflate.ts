/** Væskeflatens mekanikk på CPU: høyde ved vippet glass, og fargeskyer. Bølgene ligger i skvulp.ts. Lokale cm. */
import { Vector3 } from 'three';
import { heightAt, profileRadius, volumeAt, type P2 } from '../../lab/profiles.ts';

/** Volum (mL) under planet {p : p·n = c} inne i rotasjonsprofilen. */
export function volumUnderPlan(inner: readonly P2[], n: Vector3, c: number, lag = 72): number {
  const y0 = inner[0][1], y1 = inner[inner.length - 1][1], h = (y1 - y0) / lag, t = Math.hypot(n.x, n.z);
  if (t < 1e-5) return n.y > 0 ? volumeAt(inner, c / n.y) : volumeAt(inner, y1) - volumeAt(inner, c / n.y); // opp ned: væsken er alt over planet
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
  if (Math.hypot(n.x, n.z) < 1e-4) return heightAt(inner, n.y > 0 ? mL : Math.max(0, volumeAt(inner, inner[inner.length - 1][1]) - mL)) * n.y;
  const R = Math.max(...inner.map((q) => q[0])), H = inner[inner.length - 1][1];
  let lo = -R - Math.abs(H), hi = R + Math.abs(H);
  for (let i = 0; i < 26; i++) { const m = (lo + hi) / 2; if (volumUnderPlan(inner, n, m) < mL) lo = m; else hi = m; }
  return (lo + hi) / 2;
}

export interface Fargesky { p: Vector3; r: number; sigma: Vector3; vy: number; alder: number; /** Hvor mange ganger lenger enn vanlig den holder. */ liv: number; }

/** Fargefaner der dråper og stråler treffer: synker, vokser og tones ut etter hvor godt det røres. */
export class Fargeskyer {
  readonly liste: Fargesky[] = [];
  legg(p: Vector3, farge: readonly number[], styrke: number, liv = 1) {
    const s = new Vector3(...([0, 1, 2].map((i) => -Math.log(Math.max(0.004, Math.min(0.999, farge[i] ?? 1))) * styrke) as [number, number, number]));
    // Dråper tett etter hverandre på samme sted mater samme sky.
    const nær = this.liste.find((q) => q.alder < 0.5 && q.p.distanceTo(p) < 0.8);
    if (nær) { const tak = nær.sigma.clone().max(s); nær.sigma.lerp(s, 0.5).addScaledVector(s, 0.2).min(tak); nær.alder *= 0.6; nær.r = Math.min(nær.r + 0.04, 1.2); nær.liv = liv; return; }
    if (this.liste.length >= 6) this.liste.splice(this.liste.reduce((a, q, i, l) => (q.sigma.length() < l[a].sigma.length() ? i : a), 0), 1);
    this.liste.push({ p: p.clone(), r: 0.32, sigma: s, vy: -5, alder: 0, liv });
  }
  /** Det skyen gir i tillegg til væsken rundt seg: den blandes med laget og kan ikke bli mørkere enn det som kom. */
  tillegg(q: Fargesky, rundt: { x: number; y: number; z: number }, ut: Vector3): Vector3 { return ut.set(Math.max(0, q.sigma.x - rundt.x), Math.max(0, q.sigma.y - rundt.y), Math.max(0, q.sigma.z - rundt.z)); }
  /** strom: horisontal fart (cm/s, kar-akser) i en gitt høyde, så fanene gynger med væsken. */
  steg(dt: number, omroring: number, R: number, bunn: number, strom?: (y: number) => readonly [number, number]) {
    const L = this.liste, tau = 3.2 / (1 + omroring * 9);
    for (let i = L.length - 1; i >= 0; i--) {
      const q = L[i];
      q.alder += dt; q.vy *= Math.exp(-dt * 2.6); q.p.y = Math.max(bunn + q.r * 0.4, q.p.y + (q.vy - 0.35) * dt);
      if (strom) { const [ux, uz] = strom(q.p.y); q.p.x += ux * dt; q.p.z += uz * dt; const l = Math.hypot(q.p.x, q.p.z); if (l > R * 0.9) { q.p.x *= (R * 0.9) / l; q.p.z *= (R * 0.9) / l; } }
      const r0 = q.r; q.r = Math.min(R * 1.3, q.r + dt * (0.45 + omroring * 4 + 0.7 * Math.exp(-q.alder * 2)));
      // Samme stoffmengde i større volum: halvveis mellom flate- og romfortynning ser riktig ut i en stripete sky.
      q.sigma.multiplyScalar(Math.pow(r0 / q.r, 1.7) * Math.exp(-dt / (tau * q.liv) * Math.min(1, q.alder)));
      if (omroring > 0.02) { const a = omroring * 6 * dt, c = Math.cos(a), s = Math.sin(a), x = q.p.x; q.p.x = c * x + s * q.p.z; q.p.z = c * q.p.z - s * x; }
      if (q.sigma.length() < 0.004) L.splice(i, 1);
    }
  }
}
