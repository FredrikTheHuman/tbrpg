/** Tusjstrekene eleven har satt på et glass: korte, svarte buer utenpå veggen, litt ujevne som når de er satt for hånd. */
import { BufferAttribute, BufferGeometry, Mesh, MeshStandardMaterial } from 'three';
import { strekbue, type Strek } from '../../lab/grep.ts';
import { profileRadius, type GlassProfile } from '../../lab/profiles.ts';

const N = 28, TYKK = 0.00055;
export class Tusjstreker {
  readonly mesh: Mesh<BufferGeometry, MeshStandardMaterial>; private n = -1;
  constructor(readonly p: GlassProfile) {
    this.mesh = new Mesh(new BufferGeometry(), new MeshStandardMaterial({ name: 'tusjstrek', color: 0x0a0a0c, roughness: 0.48, side: 2 })); this.mesh.raycast = () => {}; this.mesh.userData.skygge = false; this.mesh.frustumCulled = false; this.mesh.renderOrder = 1;
  }
  sett(S: readonly Strek[]): void {
    if (S.length === this.n) return; this.n = S.length;
    const pos: number[] = [], nor: number[] = [], ix: number[] = [], ytre = this.p.outer.slice(1);
    S.forEach((s, k) => {
      const R = profileRadius(ytre, s.cm) * 0.01 + 0.00012, B = strekbue(R, s.kort), i0 = pos.length / 3;
      for (let i = 0; i <= N; i++) {
        const u = i / N, a = -B + 2 * B * u, e = Math.min(u, 1 - u), t = TYKK * (0.86 + 0.14 * Math.sin(u * 9 + k * 2.1)) * Math.min(1, 0.45 + e * 22), y = s.cm * 0.01 + 0.00022 * Math.sin(u * 5 + k * 1.7) + 0.00016 * (u - 0.5);
        for (const q of [-1, 1]) { pos.push(Math.sin(a) * R, y + q * t, Math.cos(a) * R); nor.push(Math.sin(a), 0, Math.cos(a)); }
        if (i) { const j = i0 + i * 2; ix.push(j - 2, j, j - 1, j - 1, j, j + 1); }
      }
    });
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)); g.setIndex(ix); this.mesh.geometry.dispose(); this.mesh.geometry = g; this.mesh.visible = S.length > 0;
  }
  dispose(): void { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
