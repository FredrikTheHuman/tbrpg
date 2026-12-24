/** Sprekken i et glass som ikke tålte temperaturforskjellen: en takkete linje rundt der væska traff, med noen greiner oppover. */
import { BufferAttribute, BufferGeometry, DoubleSide, Mesh, MeshStandardMaterial } from 'three';
import { profileRadius, type GlassProfile } from '../../lab/profiles.ts';

export class Sprekk {
  readonly mesh: Mesh<BufferGeometry, MeshStandardMaterial>;
  /** y: høyden sprekken går rundt i, cm. */
  constructor(p: GlassProfile, y = 2.4) {
    const pos: number[] = [], nor: number[] = [], ytre = p.outer.slice(1);
    let fro = 7; const tilf = () => { fro = (fro * 16807) % 2147483647; return fro / 2147483647; };
    const R0 = profileRadius(ytre, y), vid = Math.max(1, R0 / 8), tett = Math.max(1, R0 / 2.5), maks = 2 * Math.acos(1 - 0.008 / R0); // så kort at strekene følger veggen
    const linje = (grov: [a: number, y: number][], bredde: number) => {
      const pkt = grov.flatMap(([a, h], i): [number, number][] => { const q = grov[i + 1]; if (!q) return [[a, h]]; const n = Math.ceil(Math.abs(q[0] - a) / maks); return Array.from({ length: Math.max(1, n) }, (_x, k): [number, number] => [a + ((q[0] - a) * k) / Math.max(1, n), h + ((q[1] - h) * k) / Math.max(1, n)]); });
      for (let i = 0; i + 1 < pkt.length; i++) {
        const [a, ya] = pkt[i], [b, yb] = pkt[i + 1], R = profileRadius(ytre, (ya + yb) / 2) + 0.012, dx = (b - a) * R, dy = yb - ya, l = Math.hypot(dx, dy) || 1;
        const w = bredde * (0.4 + 1.2 * tilf() ** 1.5), px = (-dy / l) * w, py = (dx / l) * w; // på tvers av linja, i glassflaten
        const v = (ang: number, h: number, s: number) => { const c = ang + (s * px) / R; pos.push(R * 0.01 * Math.cos(c), (h + s * py) * 0.01, R * 0.01 * Math.sin(c)); nor.push(Math.cos(c), 0, Math.sin(c)); };
        v(a, ya, -1); v(b, yb, -1); v(b, yb, 1); v(a, ya, -1); v(b, yb, 1); v(a, ya, 1);
      }
    };
    const N = Math.round(22 * tett), ring: [number, number][] = [];
    let vandring = 0; for (let i = 0; i <= N; i++) { const inne = i % N > 0; if (inne) vandring = 0.72 * vandring + (tilf() - 0.5) * 0.46; ring.push([((i + (inne ? (tilf() - 0.5) * 0.8 : 0)) / N) * Math.PI * 2, y + (inne ? vandring * Math.min(1, (N - i) / 4) + 0.35 * Math.sin((i / N) * Math.PI * 2) : 0)]); }
    linje(ring, 0.018 * vid); // i et stort glass står kameraet lenger unna
    for (let k = 0; k < 4; k++) {
      let [a, h] = ring[Math.round((2 + k * 5) * tett)]; const g: [number, number][] = [[a, h]], opp = k === 2 ? -1 : 1, n = 4 + Math.floor(5 * tilf());
      for (let i = 0; i < n; i++) { a += ((tilf() - 0.5) * 0.5) / tett; h += opp * (0.15 + 0.35 * tilf()); if (h < 0.9) break; g.push([a, h]); }
      linje(g, 0.013 * vid);
    }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
    this.mesh = new Mesh(g, new MeshStandardMaterial({ color: 0xccd6d5, roughness: 0.3, side: DoubleSide }));
  }
  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
