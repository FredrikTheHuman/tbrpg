/** Papirarket på benken. Det er bygd her og ikke hentet fra en GLB: et tynt ark med litt sky i papiret, og et tusjkryss på det ene slaget. */
import {
  CanvasTexture, CustomBlending, DoubleSide, Group, Mesh, MeshStandardMaterial, PlaneGeometry, ShaderMaterial, SRGBColorSpace, SrcColorFactor, Vector2, ZeroFactor, type BufferAttribute, type IUniform, type Object3D,
} from 'three';
import { MODELL_INFO } from '../lab/anchors.ts';
import { ARK } from '../lab/catalog-fag.ts';
import type { Kontekst, Tilstand, UtstyrInstans } from './equipment.ts';

/** Rommet lyser opp arket på samme måte som benkeplata det ligger på. Settes når rommet er lastet. */
type Arklys = (m: MeshStandardMaterial, loft: IUniform<number>) => void;
let benklys: Arklys | null = null;
export const settArklys = (f: Arklys | null): void => { benklys = f; };

/** Skygge i skjøten mellom arket og benken, m ut fra kanten. */
const RAND = 0.006;

function stoy(b: number, h: number): Float32Array {
  // Papir er litt ujevnt i tykkelsen: skyer på 2–4 mm, og fibrer på noen tideler.
  const ut = new Float32Array(b * h); let fro = 7; const r = () => ((fro = (fro * 16807) % 2147483647) / 2147483647) - 0.5;
  for (const [rute, styrke] of [[18, 1.1], [7, 0.9], [2, 0.8]] as const) {
    const n = Math.ceil(b / rute) + 2, m = Math.ceil(h / rute) + 2, g = Float32Array.from({ length: n * m }, r);
    for (let y = 0; y < h; y++) for (let x = 0; x < b; x++) {
      const u = x / rute, v = y / rute, i = Math.floor(u), j = Math.floor(v), s = u - i, t = v - j, a = g[j * n + i], c = g[j * n + i + 1], d = g[(j + 1) * n + i], e = g[(j + 1) * n + i + 1];
      ut[y * b + x] += styrke * (a + (c - a) * s + (d - a) * t + (a - c - d + e) * s * t);
    }
  }
  return ut;
}
/** Et tusjkryss på 5 cm. Streken er litt ujevn i kanten og mørkest der tusjen har gått to ganger. */
function kryss(c: CanvasRenderingContext2D, mm: number, x: number, y: number): void {
  c.save(); c.translate(x, y); c.lineCap = 'round'; c.strokeStyle = 'rgba(17,17,21,0.9)';
  for (const [x0, y0, x1, y1, bue] of [[-17.5, -17, 17, 18, 0.6], [17.5, -18, -17, 17, -0.7]]) for (const [b, d] of [[4.6, 0], [3.4, 0.5]]) {
    c.lineWidth = b * mm; c.beginPath(); c.moveTo((x0 + d) * mm, y0 * mm); c.quadraticCurveTo((bue * 1.6 + d) * mm, bue * mm, (x1 + d) * mm, (y1 - d) * mm); c.stroke();
  }
  c.restore();
}
const lager = new Map<string, CanvasTexture>();
function trykk(storrelse: string): CanvasTexture {
  let t = lager.get(storrelse); if (t) return t;
  const l = document.createElement('canvas'); l.width = 1024; l.height = Math.round((1024 * ARK.d) / ARK.b); const c = l.getContext('2d', { willReadFrequently: true })!, mm = 1024 / (ARK.b * 1000), s = stoy(l.width, l.height);
  c.fillStyle = '#f9fafa'; c.fillRect(0, 0, l.width, l.height); if (storrelse === 'kryss') kryss(c, mm, l.width / 2, l.height / 2);
  const d = c.getImageData(0, 0, l.width, l.height); for (let i = 0; i < s.length; i++) for (let k = 0; k < 3; k++) d.data[i * 4 + k] = Math.max(0, d.data[i * 4 + k] * (1 + 0.011 * s[i])); c.putImageData(d, 0, 0);
  t = new CanvasTexture(l); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; lager.set(storrelse, t); return t;
}

export class Arkmodell implements UtstyrInstans {
  readonly modell = 'ark'; readonly object = new Group(); readonly pick: Mesh[]; readonly lys = null;
  private ark: Mesh<PlaneGeometry, MeshStandardMaterial>; private skygge: Mesh<PlaneGeometry, ShaderMaterial>; private loft = { value: 0 }; private heng = 0;
  constructor(k: Kontekst) {
    const g = new PlaneGeometry(ARK.b, ARK.d, 28, 20); g.rotateX(-Math.PI / 2); g.translate(0, ARK.topp, 0);
    const m = new MeshStandardMaterial({ name: 'ark', map: trykk(k.storrelse ?? 'blankt'), roughness: 0.94, metalness: 0, side: DoubleSide }); benklys?.(m, this.loft);
    this.ark = new Mesh(g, m); this.ark.name = 'ark'; this.ark.receiveShadow = true;
    const p = new PlaneGeometry(ARK.b + 2 * RAND, ARK.d + 2 * RAND); p.rotateX(-Math.PI / 2); p.translate(0, ARK.topp * 0.4, 0);
    this.skygge = new Mesh(p, new ShaderMaterial({
      uniforms: { uHalv: { value: new Vector2(ARK.b / 2, ARK.d / 2) }, uK: { value: 1 } }, transparent: true, depthWrite: false, toneMapped: false, blending: CustomBlending, blendSrc: ZeroFactor, blendDst: SrcColorFactor,
      vertexShader: 'varying vec2 vP; void main(){ vP=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform vec2 uHalv; uniform float uK; varying vec2 vP; void main(){ vec2 q=max(abs(vP)-uHalv,0.); float d=length(q)*1000.; gl_FragColor=vec4(vec3(1.-uK*(.34*exp(-d/.5)+.12*exp(-d/2.)*(1.-d/${(RAND * 1000).toFixed(1)}))),1.); }`,
    }));
    this.skygge.name = 'arkskygge'; this.skygge.renderOrder = -11; this.skygge.raycast = () => {}; this.skygge.userData.skygge = this.skygge.userData.speil = false;
    this.object.name = 'ark'; this.object.userData.modell = 'ark'; this.object.add(this.ark, this.skygge); this.pick = [this.ark]; this.legg();
  }
  update(_s: Tilstand, _a?: unknown, _dt?: number, k?: Kontekst): void { if ((k?.paaFot ?? 0) !== this.heng) { this.heng = k?.paaFot ?? 0; this.boy(); } this.legg(); }
  /** Liggende på plata deler arket lys og skygge med den. I hånda eller på en fotplate er det en ting som kaster skygge selv. */
  private legg(): void {
    const y = this.object.position.y, l = Math.min(1, Math.max(0, (y - 0.001) / 0.009)), fri = l > 0; this.loft.value = l * l * (3 - 2 * l);
    this.ark.castShadow = fri; this.ark.userData.skygge = fri ? undefined : false; this.ark.userData.speil = fri; this.skygge.material.uniforms.uK.value = 1 - this.loft.value; this.skygge.visible = l < 1;
  }
  /** På stativet følger arket fotplata, som faller litt mot kantene. Det som stikker utenfor, henger av sin egen vekt. */
  private boy(): void {
    const P = this.ark.geometry.attributes.position as BufferAttribute, f = MODELL_INFO.stativ.max, side = this.heng;
    for (let i = 0; i < P.count; i++) {
      const x = f[0] - Math.abs(side + P.getZ(i)), z = f[2] - Math.abs(0.012 - P.getX(i)), inn = Math.min(x, z), fall = Math.min(1, Math.max(0, (0.026 - inn) / 0.022)), u = Math.max(0, 0.004 - x), v = Math.max(0, 0.004 - z);
      P.setY(i, ARK.topp - (side ? 0.0008 * fall + 1.5 * u * u + 0.8 * v * v : 0));
    }
    P.needsUpdate = true; this.ark.geometry.computeVertexNormals();
  }
  naarKlar(f: () => void): void { f(); }
  anker(): Object3D | undefined { return undefined; }
  settKontakt(): void { /* skyggen langs kanten følger høyden */ }
  dispose(): void { this.object.removeFromParent(); this.ark.geometry.dispose(); this.ark.material.dispose(); this.skygge.geometry.dispose(); this.skygge.material.dispose(); }
}
