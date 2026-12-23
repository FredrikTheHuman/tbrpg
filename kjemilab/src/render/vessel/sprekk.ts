/** Sprekken i et glass som ikke tålte temperaturforskjellen: en takkete linje rundt der væska traff, med noen greiner oppover. */
import { BufferAttribute, BufferGeometry, DoubleSide, Mesh, MeshStandardMaterial } from 'three';
import { profileRadius, type GlassProfile } from '../../lab/profiles.ts';

export class Sprekk {
  readonly mesh: Mesh<BufferGeometry, MeshStandardMaterial>;
  /** y: høyden sprekken går rundt i, cm. */
  constructor(p: GlassProfile, y = 2.4) {
    const pos: number[] = [], nor: number[] = [], ytre = p.outer.slice(1);
    let fro = 7; const tilf = () => { fro = (fro * 16807) % 2147483647; return fro / 2147483647; };
    const linje = (pkt: [a: number, y: number][], bredde: number) => {
      for (let i = 0; i + 1 < pkt.length; i++) {
        const [a, ya] = pkt[i], [b, yb] = pkt[i + 1], R = profileRadius(ytre, (ya + yb) / 2) + 0.004, dx = (b - a) * R, dy = yb - ya, l = Math.hypot(dx, dy) || 1;
        const w = bredde * (0.6 + 0.8 * tilf()), px = (-dy / l) * w, py = (dx / l) * w; // på tvers av linja, i glassflaten
        const v = (ang: number, h: number, s: number) => { const c = ang + (s * px) / R; pos.push(R * 0.01 * Math.cos(c), (h + s * py) * 0.01, R * 0.01 * Math.sin(c)); nor.push(Math.cos(c), 0, Math.sin(c)); };
        v(a, ya, -1); v(b, yb, -1); v(b, yb, 1); v(a, ya, -1); v(b, yb, 1); v(a, ya, 1);
      }
    };
    const N = 22, ring: [number, number][] = [];
    for (let i = 0; i <= N; i++) ring.push([(i / N) * Math.PI * 2, y + (i % N ? (tilf() - 0.5) * 0.5 + 0.35 * Math.sin((i / N) * Math.PI * 2) : 0)]);
    const vid = Math.max(1, profileRadius(ytre, y) / 4.5); linje(ring, 0.018 * vid); // i et stort glass står kameraet lenger unna
    for (let k = 0; k < 4; k++) {
      let [a, h] = ring[2 + k * 5]; const g: [number, number][] = [[a, h]], opp = k === 2 ? -1 : 1, n = 4 + Math.floor(5 * tilf());
      for (let i = 0; i < n; i++) { a += (tilf() - 0.5) * 0.5; h += opp * (0.15 + 0.35 * tilf()); if (h < 0.9) break; g.push([a, h]); }
      linje(g, 0.013 * vid);
    }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
    this.mesh = new Mesh(g, new MeshStandardMaterial({ color: 0xf2f6f6, roughness: 0.25, side: DoubleSide }));
  }
  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
