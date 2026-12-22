/** Det på beholderen som ikke er rotasjonssymmetrisk glass: sidestuss, kran, stempel, kork og lokk. */
import { BoxGeometry, CylinderGeometry, Group, LatheGeometry, LineCurve3, Mesh, MeshPhysicalMaterial, Vector2, Vector3, type Material, type Object3D } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { GlassProfile } from '../../lab/profiles.ts';
import { rorMesh } from './ror.ts';

export interface Deler { group: Group; kran?: (a: number) => void; stempel?: (yCm: number) => void; kork?: Object3D; lokk?: Object3D; inni: boolean; dispose(): void; }
const m = (c: number) => c / 100;
const plast = (farge: number, r = 0.38) => new MeshPhysicalMaterial({ color: farge, roughness: r, ior: 1.49 });
const dreid = (p: [number, number][], mat: Material, n = 48) => new Mesh(new LatheGeometry(p.map(([x, y]) => new Vector2(m(x), m(y))), n), mat);

export function delerFor(p: GlassProfile): Deler {
  const g = new Group(), d: Deler = { group: g, inni: false, dispose() { g.traverse((o) => { const x = o as Mesh; x.geometry?.dispose(); (x.material as Material | undefined)?.dispose?.(); }); } };
  if (p.sidestuss) {
    const { y, r, lengde } = p.sidestuss; let R0 = 0;
    for (let i = 1; i < p.outer.length; i++) { const [a, b] = [p.outer[i - 1], p.outer[i]]; if (b[1] >= y && b[1] > a[1]) { R0 = a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]); break; } }
    const L = R0 - 0.1 + lengde, k = new LineCurve3(new Vector3(m(R0 - 0.12), m(y), 0), new Vector3(m(L), m(y), 0));
    // Slangestuss: tre oliven-ringer ytterst, utvidet rot der den er smeltet på.
    const rad = (s: number) => { const x = s * lengde, rot = 0.28 * Math.exp(-x * 4.5), i = (x - (lengde - 1.7)) / 0.5; return m(r + rot + (i > 0 && i < 3 ? 0.11 * (1 - (i % 1)) : 0)); };
    g.add(rorMesh(k, rad, m(r - 0.16), { n: 70 }));
  }
  if (p.stopcock) {
    const y = m(p.stopcock.y), hvit = plast(0xf2f2ee, 0.42), bla = plast(0x1f5fae, 0.35), kr = new Group(); kr.position.y = y;
    g.add(rorMesh(new LineCurve3(new Vector3(m(-1.25), y, 0), new Vector3(m(1.25), y, 0)), (s) => m(0.8 + 0.07 * Math.max(0, Math.abs(s - 0.5) * 2 - 0.8) * 5), m(0.56), { n: 24 }));
    const cyl = (r0: number, r1: number, l: number, x: number, mat: Material) => { const c = new Mesh(new CylinderGeometry(m(r1), m(r0), m(l), 32), mat); c.rotation.z = -Math.PI / 2; c.position.x = m(x); kr.add(c); return c; };
    cyl(0.5, 0.55, 3.3, 0.05, hvit); cyl(0.62, 0.62, 0.34, -1.5, bla); cyl(0.86, 0.86, 0.16, -1.31, hvit); cyl(0.9, 0.9, 0.16, 1.4, hvit); cyl(0.66, 0.6, 0.5, 1.72, bla);
    const v = new Mesh(new BoxGeometry(m(0.34), m(3.3), m(0.66), 1, 8, 1), bla), a = v.geometry.attributes.position; // vinge, bredest ytterst
    for (let i = 0; i < a.count; i++) { const f = Math.abs(a.getY(i)) / m(1.65); a.setZ(i, a.getZ(i) * (0.72 + 0.5 * f)); a.setX(i, a.getX(i) + m(0.14) * f); }
    v.geometry.computeVertexNormals(); v.position.x = m(2.0); kr.add(v); g.add(kr);
    // Stengt: vingen på tvers av røret. Åpen: på langs.
    d.kran = (x) => { kr.rotation.x = (1 - Math.max(0, Math.min(1, x))) * Math.PI / 2; }; d.kran(0);
  }
  if (p.stempel) {
    const R = p.inner[p.inner.length - 1][0], s = new Group(), topp = p.height, L = topp + 1.8 - 2.6;
    s.add(dreid([[0, 0.02], [R * 0.6, 0.04], [R - 0.06, 0.2], [R - 0.01, 0.32], [R - 0.01, 0.5], [R - 0.12, 0.58], [R - 0.12, 0.8], [R - 0.01, 0.88], [R - 0.01, 1.1], [R - 0.08, 1.2], [0, 1.2]], new MeshPhysicalMaterial({ color: 0x17181a, roughness: 0.55 })));
    const hv = plast(0xe9ebec, 0.3), kryss = mergeGeometries([new BoxGeometry(m(R * 1.75), m(L), m(0.22)), new BoxGeometry(m(0.22), m(L), m(R * 1.75))])!; kryss.translate(0, m(1.2 + L / 2), 0); s.add(new Mesh(kryss, hv));
    s.add(dreid([[0, 1.2 + L], [R + 0.1, 1.2 + L], [R + 0.2, 1.28 + L], [R + 0.2, 1.42 + L], [R + 0.1, 1.5 + L], [0, 1.5 + L]], hv)); g.add(s); d.inni = true;
    d.stempel = (yCm) => { s.position.y = m(yCm); }; d.stempel(p.inner[3]?.[1] ?? 0);
  }
  if (p.kork) {
    const { r, h } = p.kork, y0 = p.height - h * 0.86, prof: [number, number][] = [[0.75 * r, 0], [r - 0.08, 0], [r, 0.08], [r, h - 0.22], [r - 0.06, h - 0.07], [r - 0.22, h], [r - 0.45, h - 0.05], [0, h - 0.05]];
    const k = dreid(prof, plast(0x1656a8, 0.36), 180), a = k.geometry.attributes.position;
    for (let i = 0; i < a.count; i++) { // rifler
      const y = a.getY(i) / m(h), x = a.getX(i), z = a.getZ(i), q = Math.hypot(x, z); if (q < m(r - 0.09) || y < 0.12 || y > 0.86) continue;
      const w = 1 - 0.022 * Math.max(0, Math.cos(Math.atan2(z, x) * 45)) ** 0.5; a.setX(i, x * w); a.setZ(i, z * w);
    }
    k.geometry.computeVertexNormals(); k.position.y = m(y0); g.add(k); d.kork = k;
  }
  if (p.material === 'isopor') {
    const R = p.outer[p.outer.length - 1][0] + 0.35, l = dreid([[0.45, 0], [R - 0.5, 0], [R - 0.5, 0.3], [R, 0.3], [R + 0.05, 0.36], [R + 0.05, 0.75], [R - 0.05, 0.82], [0.45, 0.82], [0.45, 0]], new MeshPhysicalMaterial({ color: 0xe9e9e4, roughness: 0.9, side: 2 }), 64);
    l.position.y = m(p.height - 0.3); l.visible = false; g.add(l); d.lokk = l;
  }
  return d;
}
