/** Det verktøyet bærer: hauger på spatelen, biter i pinsetten, jernspon på magneten, og fargeflekker på kromatografipapir. */
import { CanvasTexture, Color, ConeGeometry, DynamicDrawUsage, IcosahedronGeometry, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Quaternion, SRGBColorSpace, SphereGeometry, Vector3, type BufferAttribute, type BufferGeometry } from 'three';
import type { Form, SolidVisual, VesselVisual } from '../chem/types.ts';
import type { Rigg, Tilstand } from './equipment.ts';

const tilf = (i: number) => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
/** Glatt 3D-støy, −1..1. */
function stoy(x: number, y: number, z: number): number {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = (t: number) => t * t * (3 - 2 * t), u = f(x - X), v = f(y - Y), w = f(z - Z); let s = 0;
  for (let i = 0; i < 8; i++) { const a = i & 1, b = (i >> 1) & 1, c = i >> 2; s += tilf((X + a) * 17 + (Y + b) * 57 + (Z + c) * 131) * (a ? u : 1 - u) * (b ? v : 1 - v) * (c ? w : 1 - w); }
  return s * 2 - 1;
}
function bulk(g: BufferGeometry, k: number, styrke: number, flat = 0): BufferGeometry {
  const p = g.getAttribute('position') as BufferAttribute, v = new Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const s = 1 + styrke * (stoy(v.x * k + 5, v.y * k, v.z * k) + 0.5 * stoy(v.x * k * 2.3, v.y * k * 2.3 + 9, v.z * k * 2.3)); v.multiplyScalar(s); if (flat) v.y = Math.max(v.y, -flat); p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); return g;
}
const BITER: ReadonlySet<Form> = new Set<Form>(['biter', 'klump', 'granulat', 'krystaller', 'spiker', 'stang', 'plate']), BAND: ReadonlySet<Form> = new Set<Form>(['band', 'strimmel', 'trad', 'fiber']);

export type Sted = 'skje' | 'spiss' | 'perle';
/** Synlig last i spatelskje, mellom spissene på tang/pinsett eller i øyet på platinatråden. */
export class Fangst {
  private m: Mesh; private mat = new MeshStandardMaterial({ roughness: 0.9 }); private art = ''; private bygd: BufferGeometry[] = [];
  constructor(private r: Rigg, private sted: Sted) { this.m = new Mesh(new SphereGeometry(1, 8, 6), this.mat); this.bygd.push(this.m.geometry); this.m.visible = false; this.m.castShadow = this.m.receiveShadow = true; this.m.name = 'last'; r.object.add(this.m); r.egne.push(this.mat, { dispose: () => this.bygd.forEach((g) => g.dispose()) }); }
  /** Returnerer bredden på det som holdes, m. */
  oppdater(v?: VesselVisual | null): number {
    const f = (v?.faste ?? []).reduce<SolidVisual | null>((a, q) => (q.volum > (a?.volum ?? 1e-5) ? q : a), null); this.m.visible = !!f; if (!f) return 0;
    const M = this.mat, form = BAND.has(f.form) ? 'band' : BITER.has(f.form) ? 'bit' : 'haug', b = f.belegg, k = b?.dekning ?? 0; M.color.setRGB(f.farge[0] + ((b?.farge[0] ?? 0) - f.farge[0]) * k, f.farge[1] + ((b?.farge[1] ?? 0) - f.farge[1]) * k, f.farge[2] + ((b?.farge[2] ?? 0) - f.farge[2]) * k);
    const metall = f.metallisk && k < 0.5; M.metalness = metall ? (form === 'haug' ? 0.5 : 1) : 0; M.roughness = metall ? 0.42 : form === 'bit' ? 0.5 : 0.95;
    const g = f.glod ? Math.min(1, (f.glod - 750) / 900) : 0; M.emissive.setRGB(1, 0.12 + 0.6 * g, 0.02 + 0.4 * g * g); M.emissiveIntensity = g > 0 ? 1.5 + 22 * g * g : 0;
    if (this.art !== form) { this.art = form; this.m.geometry = this.form(form); this.rett = null; this.boyd = 0; }
    const s = Math.cbrt(Math.max(1e-4, f.volum) * 1e-6), m = this.m;
    if (this.sted === 'skje') { m.position.set(0, 0.014, -0.0004); m.rotation.set(Math.PI / 2, 0, 0); if (form === 'band') m.scale.set(1, 0.4, 1); else m.scale.set(Math.min(0.0048, s * 0.62), Math.min(0.004, s * 0.42), Math.min(0.012, s * 0.95)); }
    else if (this.sted === 'perle') { m.position.set(0, 0.1754, 0); m.scale.setScalar(Math.min(0.0019, 0.0008 + s * 0.5)); }
    else if (form === 'band') { m.position.set(0, 0.004, 0); m.rotation.set(0, 0, Math.PI); m.scale.setScalar(1); }
    else { m.position.set(0, 0.001 + s * 0.1, 0); m.scale.setScalar(Math.min(0.009, s * 0.62)); }
    return form === 'band' ? 0.0004 : m.scale.x * 2;
  }
  private rett: Float32Array | null = null; private boyd = 0;
  /** Bøyer båndet som henger fra tuppen: b = 1 er omtrent 95 grader, midt på. */
  boy(b: number): void {
    if (this.art !== 'band' || Math.abs(b - this.boyd) < 0.004) return; this.boyd = b;
    const p = this.m.geometry.getAttribute('position') as BufferAttribute; this.rett ??= Float32Array.from(p.array); const N = 60, L = 0.05, X = [0], Y = [0], F = [0];
    for (let i = 1; i <= N; i++) { const t = (i - 0.5) / N, s = Math.min(1, Math.max(0, (t - 0.28) / 0.34)); F[i] = b * 1.65 * s * s * (3 - 2 * s); X[i] = X[i - 1] + (Math.sin(F[i]) * L) / N; Y[i] = Y[i - 1] + (Math.cos(F[i]) * L) / N; }
    for (let i = 0; i < p.count; i++) { const x = this.rett[i * 3], t = Math.min(1, Math.max(0, this.rett[i * 3 + 1] / L)), k = Math.min(N, Math.round(t * N)), f = F[k]; p.setXYZ(i, X[k] + x * Math.cos(f), Y[k] - x * Math.sin(f), this.rett[i * 3 + 2]); }
    p.needsUpdate = true; this.m.geometry.computeVertexNormals(); this.m.geometry.computeBoundingSphere();
  }
  private form(f: string): BufferGeometry {
    let g: BufferGeometry;
    if (f === 'haug') g = bulk(new SphereGeometry(1, 22, 14), 2.2, 0.13, 0.25); else if (f === 'bit') g = bulk(new IcosahedronGeometry(1, 2), 1.2, 0.22);
    else { // buet bånd, 3,2 × 0,2 × 50 mm, som henger ned fra tuppen
      g = new SphereGeometry(1, 8, 48); const p = g.getAttribute('position') as BufferAttribute;
      for (let i = 0; i < p.count; i++) { const t = (1 - p.getY(i)) / 2, a = Math.atan2(p.getZ(i), p.getX(i)), w = Math.sqrt(Math.max(0, Math.min(1, 60 * t * (1 - t)))); p.setXYZ(i, 0.0001 * Math.sign(Math.cos(a)) * w + 0.004 * Math.sin(t * 3.1), t * 0.05, 0.0016 * Math.sin(a) * w + 0.002 * Math.sin(t * 4.4)); }
      g.computeVertexNormals();
    }
    this.bygd.push(g); return g;
  }
}

/** Jernspon som reiser seg langs feltlinjene i endene av magneten. */
export class Jernspon {
  private m: InstancedMesh; private n = 420; private ant = -1;
  constructor(r: Rigg) {
    const g = new ConeGeometry(0.00022, 0.0024, 4); g.translate(0, 0.0012, 0); const mat = new MeshStandardMaterial({ color: 0x3b3a3a, metalness: 0.85, roughness: 0.5 }); this.m = new InstancedMesh(g, mat, this.n); this.m.instanceMatrix.setUsage(DynamicDrawUsage); this.m.castShadow = true; this.m.count = 0; this.m.frustumCulled = false; r.object.add(this.m); r.egne.push(g, mat, this.m);
    const M = new Matrix4(), q = new Quaternion(), p = new Vector3(), d = new Vector3(), s = new Vector3(), Y = new Vector3(0, 1, 0);
    for (let i = 0; i < this.n; i++) {
      const ende = i % 2 ? 1 : -1, u = tilf(i * 3) * 2 - 1, v = tilf(i * 3 + 1) * 2 - 1, inn = Math.pow(tilf(i * 3 + 2), 2.2) * 0.022, paaEnde = i % 5 < 2;
      if (paaEnde) { p.set(ende * 0.05, 0.0055 + v * 0.005, u * 0.0075); d.set(ende, v * 0.8, u * 0.8); }
      else { const side = i % 3; p.set(ende * (0.05 - inn), side === 0 ? 0.0112 : 0.0055 + v * 0.005, side === 0 ? u * 0.0075 : side === 1 ? 0.0081 : -0.0081); d.set(ende * (0.9 - inn * 30) + u * 0.2, side === 0 ? 1 : v * 0.3, side === 0 ? u * 0.3 : side === 1 ? 1 : -1); }
      d.normalize(); const L = (1 - inn * 26) * (0.6 + 0.9 * tilf(i * 7)); s.set(1, Math.max(0.3, L * 1.9), 1); M.compose(p, q.setFromUnitVectors(Y, d), s); this.m.setMatrixAt(i, M);
    }
  }
  oppdater(v?: VesselVisual | null): void { const g = (v?.faste ?? []).reduce((a, f) => a + f.gram, 0), n = Math.round(Math.min(1, Math.sqrt(g / 3)) * this.n); if (n !== this.ant) { this.ant = n; this.m.count = n; this.m.visible = n > 0; } }
}

/**
 * Åpner klemma til tingen den holder. akse x: kjevene lukker mot midten. akse z: armen presser mot faste ruller bak.
 * hvile = modellert åpning og arm = avstand fra hengselet til grepet, begge i m.
 */
export function klemAapning(r: Rigg, h: string, v: string, akse: 'x' | 'z', hvile: number, arm: number): (d: number) => void {
  const maks = 0.42; return (d) => { const w = Math.min(maks, Math.max(-maks, Math.atan(((d - hvile) / arm) * (akse === 'x' ? 0.5 : 1)))) * (akse === 'x' ? 1 : -1); r.drei(h, w); r.drei(v, -w); };
}

interface Flekk { y?: number; x?: number; farge?: string | number[]; Rf?: number; bredde?: number; mengde?: number; uv?: boolean }
/** Papir eller plate med startlinje, løpemiddelfront og flekker. y og front i cm fra underkanten. */
export class Kromatogram {
  private c: CanvasRenderingContext2D; private tex: CanvasTexture; private b: number; private h: number; private nokkel = ''; private S = 8; private mat: MeshStandardMaterial;
  constructor(r: Rigg, navn: string, private grunn: string, private fluor?: string) {
    [this.b, this.h] = (r.kat as unknown as { folie(m: string, n: string): [number, number] }).folie(r.modell, navn); const l = document.createElement('canvas'); l.width = Math.round(this.b * this.S); l.height = Math.round(this.h * this.S); this.c = l.getContext('2d')!;
    this.tex = new CanvasTexture(l); this.tex.colorSpace = SRGBColorSpace; this.tex.anisotropy = 4; const m = r.egetMat(navn)!; m.color.set(0xffffff); m.map = this.tex; m.normalMap = null; m.onBeforeCompile = () => {}; m.customProgramCacheKey = () => 'kromatogram'; m.needsUpdate = true; if (fluor) { m.emissive.set(0xffffff); m.emissiveMap = this.tex; m.emissiveIntensity = 0; } this.mat = m; r.egne.push(this.tex);
  }
  /** uv: kortbølget UV-lys på en plate med fluorescerende sjikt. Den lyser grønt, og stoffer som tar opp lyset, står igjen som mørke flekker. */
  tegn(s: Tilstand, uv = 0): void {
    const F = (s.flekker ?? []) as Flekk[], front = Number(s.front ?? 0), merke = Number(s.frontmerke ?? 0), linje = !!s.linje || F.length > 0, merker = (s.merker ?? []) as number[], ringer = (s.ringer ?? []) as { x: number; y: number; r: number }[], n = merker.join() + JSON.stringify(ringer) + front.toFixed(2) + merke.toFixed(2) + linje + (uv > 0.02) + JSON.stringify(F); if (this.mat.emissiveMap) this.mat.emissiveIntensity = uv * 1.1; if (n === this.nokkel) return; this.nokkel = n;
    const { c, b, h, S } = this, Y = (cm: number) => (h - cm * 10) * S, tilfeldig = (i: number) => tilf(i); c.save(); c.globalCompositeOperation = 'source-over'; const lyser = !!this.fluor && uv > 0.02; c.fillStyle = lyser ? this.fluor! : this.grunn; c.fillRect(0, 0, b * S, h * S);
    c.globalAlpha = 0.05; for (let i = 0; i < 900; i++) { c.strokeStyle = i % 2 ? '#8f8878' : '#ffffff'; c.lineWidth = 0.6; const x = tilfeldig(i) * b * S, y = tilfeldig(i + 9e3) * h * S, a = tilfeldig(i + 2e4) * 6.3, l = 8 + tilfeldig(i + 3e4) * 16; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); } c.globalAlpha = 1;
    if (front > 0.02) { // vått papir er mørkere, med en svakt buet front
      c.beginPath(); c.moveTo(0, h * S); for (let i = 0; i <= 24; i++) { const t = i / 24; c.lineTo(t * b * S, Y(front) + (Math.pow(2 * t - 1, 2) * -0.5 + 0.18 * Math.sin(i * 1.9)) * S); } c.lineTo(b * S, h * S); c.closePath(); c.fillStyle = 'rgba(122,116,100,0.2)'; c.fill(); c.strokeStyle = 'rgba(90,84,70,0.16)'; c.lineWidth = 0.5 * S; c.stroke();
    }
    // Blyantstrekene: startlinja når den er tegnet eller noe er satt på arket, og merket der fronten stoppet
    c.strokeStyle = 'rgba(70,70,74,0.7)'; c.lineWidth = 0.22 * S; const strek = (cm: number) => { c.beginPath(); c.moveTo(1.5 * S, Y(cm)); c.lineTo((b - 1.5) * S, Y(cm) + 0.1 * S); c.stroke(); }; if (linje) strek(1.5); if (merke > 0.02) strek(merke);
    c.globalCompositeOperation = 'multiply';
    F.forEach((f) => {
      const x = (f.x !== undefined ? (Math.abs(f.x) <= 1 ? f.x * b : f.x * 10) : b / 2) * S, y = Y(f.y ?? 1.5), gaatt = Math.max(0, (f.y ?? 1.5) - 1.5), R = ((f.bredde ?? 3.2) / 2 + gaatt * 0.22) * S, a = lyser && f.uv ? 0.85 : Math.min(1, (f.mengde ?? 1) * (1 - gaatt * 0.035)), k = lyser ? new Color(f.uv ? '#1b0f3a' : '#22303a') : typeof f.farge === 'string' ? new Color(f.farge) : new Color().setRGB(...((f.farge ?? [0.05, 0.05, 0.05]) as [number, number, number])), q = k.getStyle().match(/\d+/g)!.join(',');
      c.save(); c.translate(x, y); c.scale(1, 1 + gaatt * 0.09); const g = c.createRadialGradient(0, -R * 0.15, R * 0.1, 0, 0, R); g.addColorStop(0, `rgba(${q},${0.92 * a})`); g.addColorStop(0.55, `rgba(${q},${0.78 * a})`); g.addColorStop(0.85, `rgba(${q},${0.3 * a})`); g.addColorStop(1, `rgba(${q},0)`); c.fillStyle = g; c.beginPath(); c.arc(0, 0, R, 0, 7); c.fill();
      if (gaatt > 0.3) { const L = Math.min(gaatt * 10 * 0.25, 8) * S, t = c.createLinearGradient(0, 0, 0, L); t.addColorStop(0, `rgba(${q},${0.16 * a})`); t.addColorStop(1, `rgba(${q},0)`); c.fillStyle = t; c.fillRect(-R * 0.6, 0, R * 1.2, L); }
      c.restore();
    });
    // Merkene på startlinja, og ringene rundt flekkene: tegnet for hånd, så ringen er litt skjev og går over seg selv.
    c.strokeStyle = 'rgba(64,64,70,0.78)'; c.lineCap = 'round'; c.lineWidth = 0.26 * S; for (const m of merker) { const x = m * b * S; c.beginPath(); c.moveTo(x, Y(1.5) - 2 * S); c.lineTo(x + 0.12 * S, Y(1.5) + 2.1 * S); c.stroke(); }
    c.lineWidth = 0.3 * S; ringer.forEach((r, i) => { const x = r.x * b * S, y = Y(r.y); c.beginPath(); for (let k = 0; k <= 46; k++) { const a = 0.6 + (k / 42) * 2 * Math.PI, R = r.r * S * (1 + 0.045 * Math.sin(a * 2 + i * 1.3) + 0.03 * Math.sin(a * 3 + i) + 0.0016 * k); c[k ? 'lineTo' : 'moveTo'](x + Math.cos(a) * R, y + Math.sin(a) * R * 1.06); } c.stroke(); });
    c.restore(); this.tex.needsUpdate = true;
  }
}
