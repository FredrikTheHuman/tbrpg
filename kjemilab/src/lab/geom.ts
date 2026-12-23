/** Liten vektor- og kvaternionpakke, så labverdenen slipper three.js. */
import type { Vec3 } from './types.ts';

export type Quat = [number, number, number, number];
export const ENHET: Quat = [0, 0, 0, 1];

export const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const qMul = (a: Quat, b: Quat): Quat => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
];
export const qInv = (q: Quat): Quat => [-q[0], -q[1], -q[2], q[3]];
export const qX = (a: number): Quat => [Math.sin(a / 2), 0, 0, Math.cos(a / 2)];
export const qY = (a: number): Quat => [0, Math.sin(a / 2), 0, Math.cos(a / 2)];
export const qZ = (a: number): Quat => [0, 0, Math.sin(a / 2), Math.cos(a / 2)];
export function rot(q: Quat, v: Vec3): Vec3 {
  const [x, y, z, w] = q;
  const tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]);
  return [v[0] + w * tx + y * tz - z * ty, v[1] + w * ty + z * tx - x * tz, v[2] + w * tz + x * ty - y * tx];
}
export const avstandXZ = (a: Vec3, b: Vec3): number => Math.hypot(a[0] - b[0], a[2] - b[2]);
export const klem = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
/** Korteste rotasjon som dreier retningen a over i b. */
export function qFra(a: Vec3, b: Vec3): Quat {
  const na = Math.hypot(...a) || 1, nb = Math.hypot(...b) || 1, u = a.map((v) => v / na), v = b.map((x) => x / nb), d = u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
  if (d < -0.99999) { const x = -u[2], z = u[0], m = Math.hypot(x, z); return m > 0.1 ? [x / m, 0, z / m, 0] : [0, 0, 1, 0]; } // rett motsatt: en halv omdreining om en akse på tvers
  const q: Quat = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0], 1 + d], n = Math.hypot(...q);
  return [q[0] / n, q[1] / n, q[2] / n, q[3] / n];
}
