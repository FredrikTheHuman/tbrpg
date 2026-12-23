/** En vanlig saks i stål: to like halvdeler som dreier om en skrue. Spissen er i origo, og grepet peker oppover (+y). */
import { CylinderGeometry, ExtrudeGeometry, Mesh, MeshStandardMaterial, Shape, TorusGeometry } from 'three';

const SKRUE = 0.056, RING = 0.0135;

export class Saks {
  readonly mesh: Mesh; private andre: Mesh;
  constructor() {
    const s = new Shape(); // den ene halvdelen: bladet til venstre for midten, skaftet over til høyre
    s.moveTo(0.0004, 0); s.lineTo(-0.0052, SKRUE - 0.012); s.quadraticCurveTo(-0.0062, SKRUE, -0.0025, SKRUE + 0.008); s.quadraticCurveTo(0.0035, SKRUE + 0.018, 0.0062, SKRUE + 0.034);
    s.lineTo(0.0108, SKRUE + 0.034); s.quadraticCurveTo(0.0085, SKRUE + 0.014, 0.0042, SKRUE + 0.004); s.quadraticCurveTo(0.0022, SKRUE - 0.004, 0.0004, SKRUE - 0.012); s.closePath();
    const g = new ExtrudeGeometry(s, { depth: 0.0011, bevelEnabled: true, bevelThickness: 0.00025, bevelSize: 0.00025, bevelSegments: 2, curveSegments: 10 }); g.translate(0, -SKRUE, 0.0002);
    const m = new MeshStandardMaterial({ color: 0xc6cacd, metalness: 1, roughness: 0.24 }), ring = new TorusGeometry(RING, 0.0021, 12, 40); ring.scale(0.86, 1.15, 1); ring.rotateZ(-0.2); ring.translate(0.0165, 0.034 + RING * 1.05, 0.0008);
    const halv = (snu: boolean) => { const b = new Mesh(g, m), r = new Mesh(ring, m); b.add(r); if (snu) b.rotation.y = Math.PI; for (const x of [b, r]) { x.castShadow = x.receiveShadow = true; x.raycast = () => {}; } return b; };
    const skrue = new CylinderGeometry(0.0026, 0.0026, 0.0042, 20); skrue.rotateX(Math.PI / 2); skrue.translate(0, SKRUE, 0);
    this.mesh = new Mesh(skrue, m); this.mesh.castShadow = true; this.mesh.raycast = () => {}; const a = halv(false); this.andre = halv(true); a.position.y = this.andre.position.y = SKRUE; this.mesh.add(a, this.andre); this.forste = a; this.sett(1);
  }
  private forste: Mesh;
  /** 1 = åpen, 0 = lukket. */
  sett(apen: number): void { const v = 0.03 + 0.27 * apen; this.forste.rotation.z = -v; this.andre.rotation.set(0, Math.PI, -v); }
}
