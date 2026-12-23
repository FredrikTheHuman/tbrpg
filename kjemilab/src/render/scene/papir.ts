/** Et rundt filterpapir som ligger utbrettet på et urglass. Brettene fra trakten synes som et kryss. */
import { BufferAttribute, BufferGeometry, Color, ConeGeometry, DoubleSide, Float32BufferAttribute, Mesh, MeshStandardMaterial } from 'three';
import type { Papirferd } from '../../lab/filterpapir.ts';
import type { GlassProfile } from '../../lab/profiles.ts';

const R = 0.0625, RINGER = 14, DELER = 64;

export class Papirark {
  readonly mesh: Mesh<BufferGeometry, MeshStandardMaterial>;
  constructor(p: GlassProfile) {
    const rand = p.inner[p.inner.length - 1][0] * 0.01 * 0.97, topp = p.inner[p.inner.length - 1][1] * 0.01, bunn = p.inner[0][1] * 0.01, pos: number[] = [], idx: number[] = [];
    for (let i = 0; i <= RINGER; i++) for (let j = 0; j < DELER; j++) {
      const r = (R * i) / RINGER, v = (2 * Math.PI * j) / DELER, u = r / rand, brett = Math.abs(Math.cos(2 * v)) ** 6; // fire bretter, 90° fra hverandre
      const y = bunn + (topp - bunn) * (u <= 1 ? u * u : 1 + 0.5 * (u - 1)) + 0.0004 + 0.0022 * brett * (r / R) ** 2;
      pos.push(Math.cos(v) * r, y, Math.sin(v) * r);
      if (i < RINGER) { const a = i * DELER + j, b = i * DELER + ((j + 1) % DELER); idx.push(a, b, a + DELER, b, b + DELER, a + DELER); }
    }
    const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    this.mesh = new Mesh(g, new MeshStandardMaterial({ color: 0xf1efe8, roughness: 0.95, side: DoubleSide }));
    this.mesh.name = 'filterpapir'; this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.raycast = () => {};
  }
  /** Vått papir er litt gråere og mer blankt. */
  sett(vaatt: boolean): void { this.mesh.material.color.setHex(vaatt ? 0xd9d8d2 : 0xf1efe8); this.mesh.material.roughness = vaatt ? 0.7 : 0.95; }
  dispose(): void { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}

/** Papiret mens det løftes fra en trakt til et urglass eller omvendt. Underveis brettes det sammen til en kjegle eller ut igjen. */
export class Papirferden {
  readonly mesh: Mesh<BufferGeometry, MeshStandardMaterial>; private haug: Mesh<ConeGeometry, MeshStandardMaterial>;
  constructor() {
    const idx: number[] = []; for (let i = 0; i < RINGER; i++) for (let j = 0; j < DELER; j++) { const a = i * DELER + j, b = i * DELER + ((j + 1) % DELER); idx.push(a, b, a + DELER, b, b + DELER, a + DELER); }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array((RINGER + 1) * DELER * 3), 3)); g.setIndex(idx);
    this.mesh = new Mesh(g, new MeshStandardMaterial({ color: 0xf1efe8, roughness: 0.95, side: DoubleSide })); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.mesh.raycast = () => {};
    this.haug = new Mesh(new ConeGeometry(1, 1, 24), new MeshStandardMaterial({ roughness: 0.95 })); this.haug.raycast = () => {}; this.mesh.add(this.haug);
  }
  sett(f: Papirferd): void {
    const u = f.u * f.u * (3 - 2 * f.u), a = f.kjegleFra ? 1 : 0, b = f.kjegleTil ? 1 : 0, q = Math.min(1, Math.max(0, (f.u - 0.2) / 0.55)), k = a + (b - a) * q * q * (3 - 2 * q); // k = 1: kjegle med 60° åpning
    const v = Math.PI / 2 - (k * Math.PI) / 3, s = Math.sin(v), c = Math.cos(v), P = this.mesh.geometry.getAttribute('position') as BufferAttribute;
    for (let i = 0; i <= RINGER; i++) for (let j = 0; j < DELER; j++) {
      const r = (R * i) / RINGER, w = (2 * Math.PI * j) / DELER, brett = Math.abs(Math.cos(2 * w)) ** 6, h = (1 - k) * (0.10 * (r / R) ** 2 * R + 0.0022 * brett * (r / R) ** 2) + k * 0.0012 * Math.sin(w * 2 + 1) * (r / R); // flatt papir henger litt ned på midten når det løftes i kanten
      P.setXYZ(i * DELER + j, Math.cos(w) * r * s, r * c + h, Math.sin(w) * r * s);
    }
    P.needsUpdate = true; this.mesh.geometry.computeVertexNormals();
    // Rett opp av trakten først, så over, og rolig ned.
    const op = (x: number) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); }, over = Math.max(f.fra[1], f.til[1]) + 0.11, y = f.u < 0.5 ? f.fra[1] + (over - f.fra[1]) * op(f.u / 0.42) : f.til[1] + (over - f.til[1]) * op((1 - f.u) / 0.42), w = op((f.u - 0.22) / 0.56);
    this.mesh.position.set(f.fra[0] + (f.til[0] - f.fra[0]) * w, y, f.fra[2] + (f.til[2] - f.fra[2]) * w); this.mesh.rotation.z = 0.12 * Math.sin(Math.PI * u) * Math.sign(f.til[0] - f.fra[0] || 1);
    const H = this.haug; H.visible = !!f.farge && f.mL > 0.01; if (H.visible) { const e = Math.cbrt((f.mL * 1e-6) / 0.4); H.material.color = new Color().setRGB(...f.farge!); H.scale.set(e * (1.25 - 0.4 * k), e * (0.45 + 0.5 * k), e * (1.25 - 0.4 * k)); H.rotation.x = k > 0.5 ? Math.PI : 0; H.position.y = H.scale.y * 0.5 + 0.001 + k * e * 0.35; }
  }
  dispose(): void { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.haug.geometry.dispose(); this.haug.material.dispose(); }
}
