/** Kameraet: går i ro rundt benken, med treghet, og holder motivet midt i den delen av bildet som er fri. */
import { Vector3, type PerspectiveCamera } from 'three';
import { klem } from './felles.ts';

const INGEN: Fritt = { venstre: 0, hoyre: 0, topp: 0, bunn: 0 };
const G = Math.PI / 180, _h = new Vector3(), _o = new Vector3();
/** Hvor mye av hver kant panelene dekker, i piksler. */
export interface Fritt { venstre: number; hoyre: number; topp: number; bunn: number }
interface Stilling { mot: Vector3; r: number; az: number; el: number }

export class Kamerastyring {
  readonly mal: Stilling = { mot: new Vector3(0, 0.1, 0), r: 1, az: 0, el: 18 * G };
  readonly naa: Stilling = { mot: new Vector3(0, 0.1, 0), r: 1, az: 0, el: 18 * G };
  private v = { r: 0, az: 0, el: 0, mot: new Vector3() }; private driv = { az: 0, el: 0 }; private tregt = 9; private b = 1; private h = 1;
  private fritt = INGEN; private vis = { ...INGEN }; private visMal = INGEN;
  /** Sann mens brukeren holder i kameraet. */
  holdt = false;
  constructor(readonly k: PerspectiveCamera) {}

  storrelse(b: number, h: number) { this.b = b; this.h = h; }
  /** Med `skyv` glir bildet over i den frie delen med en gang, ellers først neste gang kameraet flytter seg. */
  settFritt(f: Fritt, skyv = true) { this.fritt = { ...f }; if (skyv) this.visMal = this.fritt; }
  get fri(): Readonly<Fritt> { return this.fritt; }
  /** Skjermen og det som er fritt av den, til regissøren. */
  get skjerm() { return { b: this.b, h: this.h, ...this.fritt, fov: this.k.fov }; }
  /** Bildevinkel og sideforhold i den frie delen av bildet. */
  get utsnitt() { const f = this.fritt, h = Math.max(0.3, (this.h - f.topp - f.bunn) / this.h), b = Math.max(0.3, (this.b - f.venstre - f.hoyre) / this.b); return { fov: (2 * Math.atan(Math.tan((this.k.fov * G) / 2) * h)) / G, aspekt: (b * this.b) / (h * this.h) }; }

  fra(pos: readonly number[], mot: readonly number[]) { this.mal.mot.set(mot[0], mot[1], mot[2]); _h.set(pos[0], pos[1], pos[2]).sub(this.mal.mot); const r = _h.length(); this.mal.r = r; this.mal.el = Math.asin(klem(_h.y / r, -1, 1)); const az = Math.atan2(_h.x, _h.z); this.mal.az = az + Math.round((this.naa.az - az) / (2 * Math.PI)) * 2 * Math.PI; this.driv.az = this.driv.el = 0; this.tregt = 5.2; this.visMal = this.fritt; this.begrens(); }
  /** Stillingen kameraet er på vei til. */
  maal(): { pos: [number, number, number]; mot: [number, number, number] } { const m = this.mal, c = Math.cos(m.el), mot = m.mot.toArray() as [number, number, number]; return { mot, pos: [mot[0] + m.r * Math.sin(m.az) * c, mot[1] + m.r * Math.sin(m.el), mot[2] + m.r * Math.cos(m.az) * c] }; }
  straks() { this.naa.mot.copy(this.mal.mot); this.naa.r = this.mal.r; this.naa.az = this.mal.az; this.naa.el = this.mal.el; this.v.r = this.v.az = this.v.el = 0; this.v.mot.set(0, 0, 0); this.vis = { ...this.fritt }; this.bruk(); }

  roter(dx: number, dy: number, dt = 0.016) { const k = 0.0052; this.mal.az -= dx * k; this.mal.el += dy * k * 0.8; this.driv.az = this.driv.az * 0.6 - ((dx * k) / Math.max(dt, 0.008)) * 0.4; this.driv.el = this.driv.el * 0.6 + ((dy * k * 0.8) / Math.max(dt, 0.008)) * 0.4; this.tregt = 26; this.begrens(); }
  panorer(dx: number, dy: number) { const s = (2 * this.naa.r * Math.tan((this.k.fov * G) / 2)) / this.h; _h.setFromMatrixColumn(this.k.matrixWorld, 0); _o.setFromMatrixColumn(this.k.matrixWorld, 1).multiplyScalar(0.7); _o.addScaledVector(new Vector3(-Math.sin(this.naa.az), 0, -Math.cos(this.naa.az)), Math.sin(this.naa.el)); this.mal.mot.addScaledVector(_h, -dx * s).addScaledVector(_o, dy * s); this.tregt = 26; this.begrens(); }
  /** f < 1 går nærmere. `punkt` er det pekeren er over, så man zoomer mot det. */
  zoom(f: number, punkt?: Vector3 | null) { const r0 = this.mal.r; this.mal.r = klem(r0 * f, 0.16, 1.9); if (punkt) this.mal.mot.lerp(punkt, klem(1 - this.mal.r / r0, -0.4, 0.5) * 0.7); this.tregt = 12; this.begrens(); }
  slipp() { this.holdt = false; }
  stans() { this.driv.az = this.driv.el = 0; }

  private begrens() { const m = this.mal; m.el = klem(m.el, 1.5 * G, 82 * G); m.r = klem(m.r, 0.14, 2.9); m.mot.set(klem(m.mot.x, -0.95, 0.95), klem(m.mot.y, -0.03, 0.95), klem(m.mot.z, -0.36, 0.38)); m.az = klem(m.az, -150 * G + Math.round(m.az / (2 * Math.PI)) * 2 * Math.PI, 150 * G + Math.round(m.az / (2 * Math.PI)) * 2 * Math.PI); }
  oppdater(dt: number) {
    if (!this.holdt && (Math.abs(this.driv.az) > 0.01 || Math.abs(this.driv.el) > 0.01)) { this.mal.az += this.driv.az * dt; this.mal.el += this.driv.el * dt; const e = Math.exp(-dt * 4.2); this.driv.az *= e; this.driv.el *= e; this.begrens(); }
    const w = this.tregt, e = Math.exp(-w * dt), n = this.naa, m = this.mal, v = this.v, s = (x: number, t: number, q: number): [number, number] => { const d = x - t, a = q + w * d; return [t + (d + a * dt) * e, (q - w * a * dt) * e]; };
    [n.r, v.r] = s(n.r, m.r, v.r); [n.az, v.az] = s(n.az, m.az, v.az); [n.el, v.el] = s(n.el, m.el, v.el); for (const k of ['x', 'y', 'z'] as const) [n.mot[k], v.mot[k]] = s(n.mot[k], m.mot[k], v.mot[k]);
    const f = 1 - Math.exp(-dt * 9); for (const k of ['venstre', 'hoyre', 'topp', 'bunn'] as const) this.vis[k] += (this.visMal[k] - this.vis[k]) * f; this.bruk();
  }
  private bruk() {
    const n = this.naa, k = this.k, c = Math.cos(n.el); k.position.set(n.mot.x + n.r * Math.sin(n.az) * c, Math.max(0.012, n.mot.y + n.r * Math.sin(n.el)), n.mot.z + n.r * Math.cos(n.az) * c); k.lookAt(n.mot);
    const v = this.vis, x = (v.hoyre - v.venstre) / 2, y = (v.bunn - v.topp) / 2; if (Math.abs(x) + Math.abs(y) > 0.5) k.setViewOffset(this.b, this.h, x, y, this.b, this.h); else if (k.view?.enabled) k.clearViewOffset(); k.updateMatrixWorld(true);
  }
}
