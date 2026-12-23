/** Et rundt filterpapir som ligger utbrettet på et urglass. Brettene fra trakten synes som et kryss. */
import { BufferGeometry, DoubleSide, Float32BufferAttribute, Mesh, MeshStandardMaterial } from 'three';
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
