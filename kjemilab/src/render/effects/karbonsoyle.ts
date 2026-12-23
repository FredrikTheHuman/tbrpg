/** Den svarte, porøse karbonmassen fra sukker og konsentrert svovelsyre: fyller glasset, stiger over kanten som en brødformet søyle og stivner. */
import { Box3, BufferAttribute, BufferGeometry, DynamicDrawUsage, Group, Mesh, MeshStandardMaterial, Sphere, type IUniform } from 'three';
import { fxUniforms, klem, mot, mykt, Profil, v3, type Effekt } from './felles.ts';
import { heightAt, volumeAt, type P2 } from '../../lab/profiles.ts';

/** Kull: svart og matt innover i porene, blankt som bek der massen fortsatt er seig. Alle mønstre sitter fast i massen (uFlyt = toppen). */
function kullmateriale(u: Record<string, IUniform>) {
  const m = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, vertexColors: true });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u, { uStoy: fxUniforms().uStoy });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vK;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvK=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
precision highp sampler3D; uniform sampler3D uStoy; uniform float uFlyt,uSeig; varying vec3 vK;
vec3 kH(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
/* Runde porer der gassen har gått ut: retning fra midten (xyz) og avstand delt på radien (w). */
vec4 pore(vec3 q,float andel){ vec3 b=floor(q),f=q-b; vec4 r=vec4(0.,0.,0.,9.);
  for(int i=0;i<27;i++){ vec3 o=vec3(i%3,(i/3)%3,i/9)-1.,h=kH(b+o+70.); if(h.z>andel) continue; vec3 e=f-o-h; float l=length(e*vec3(1.,1.35,1.))/mix(.16,.52,h.y*h.x); if(l<r.w) r=vec4(e,l); }
  return r; }
float kGlans;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
float kPx=length(fwidth(vK)); vec3 kQ=vK; kQ.y-=uFlyt; vec3 kS=texture(uStoy,kQ*22.).rgb-.5; vec3 kG=vec3(0.); float kM=1.;
for(int k=0;k<3;k++){ float c=k==0?115.:k==1?290.:760.; float w=smoothstep(.9,.3,kPx*c); if(w<=0.) continue; vec4 p=pore((kQ+kS*.0035)*c,k==0?.34:.5); float i=smoothstep(1.,.72,p.w); kG+=normalize(p.xyz+1e-5)*i*w*(k==0?1.5:1.); kM*=1.-.82*w*smoothstep(1.,.35,p.w); }
vec3 kB=texture(uStoy,kQ*60.).rgb-.5, kC=texture(uStoy,kQ*170.+.3).rgb-.5; kG+=kB*1.5+kC*1.3*smoothstep(1.,.2,kPx*170.);
kGlans=smoothstep(.02,.24,texture(uStoy,kQ*17.+.6).r-.5+uSeig*.22)*kM;
diffuseColor.rgb*=mix(vec3(.026,.0245,.023),vec3(.011,.0095,.0085),kGlans)*(.35+.65*kM)*(1.+kB.x);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(.88,.27,kGlans);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{ vec3 g=(viewMatrix*vec4(kG,0.)).xyz; normal=normalize(normal+(g-normal*dot(g,normal))*.62); }');
  };
  return m;
}

export interface KarbonParams {
  /** Romvolumet av massen, mL. */ mL: number;
  /** 1 = fersk, varm og blank som bek. 0 = tørr og matt. */ seig: number;
}

/** Uregelmessig, men glatt: summen av noen få bølger rundt og oppover, faste i massen. */
const bukl = (a: number, s: number) =>
  0.5 * Math.sin(2 * a + 1.1 + 40 * s) + 0.36 * Math.sin(3 * a - 63 * s + 0.4) + 0.3 * Math.sin(5 * a + 128 * s + 2.2) + 0.22 * Math.sin(8 * a - 205 * s) + 0.16 * Math.sin(13 * a + 331 * s + 0.8);

/** Lokale koordinater som beholderen, meter. Ugjennomsiktig: lag 0, så strålesporingen i glasset finner den i dybdebildet. */
export class Karbonsoyle implements Effekt<KarbonParams> {
  readonly object = new Group(); readonly p: KarbonParams = { mL: 0, seig: 1 };
  /** Toppen av massen midt i glasset, m. */ topp = 0;
  private readonly u = { uFlyt: { value: 0 }, uSeig: { value: 1 } }; private readonly mat = kullmateriale(this.u);
  private readonly mesh: Mesh<BufferGeometry>; private readonly profil: Profil; private readonly NA = 88; private readonly NV = 74; private mL = 0; private tegnet = -1; private readonly fullt: number; private readonly halsR: number;
  constructor(private readonly inner: readonly P2[]) {
    this.profil = new Profil(inner); this.fullt = volumeAt(inner, 1e9); this.halsR = this.profil.radius(this.profil.topp - 0.004);
    const nA = this.NA, nV = this.NV, N = (nA + 1) * (nV + 1), g = new BufferGeometry(), ix: number[] = [], dyn = () => new BufferAttribute(new Float32Array(N * 3), 3).setUsage(DynamicDrawUsage);
    for (let a = 0; a < nV; a++) for (let b = 0; b < nA; b++) { const k = a * (nA + 1) + b, l = k + nA + 1; ix.push(k, l, k + 1, l, l + 1, k + 1); }
    g.setIndex(ix); for (const n of ['position', 'normal', 'color']) g.setAttribute(n, dyn()); g.boundingBox = new Box3(); g.boundingSphere = new Sphere();
    this.mesh = new Mesh(g, this.mat); this.mesh.castShadow = this.mesh.receiveShadow = true; this.object.add(this.mesh); this.object.userData.egenForm = true;
  }
  /** Radien (m) ved høyde y i retning a når toppen er i `topp`. Inne i glasset ligger massen an mot veggen, over kanten eser den litt ut. */
  private radius(a: number, y: number, topp: number) {
    const kant = this.profil.topp, s = topp - y, ut = y - kant, b = bukl(a, s), R = this.profil.radius(Math.min(y, kant - 0.002));
    if (ut <= -0.004) return R * (0.985 - 0.05 * Math.max(0, b - 0.35) - 0.012 * mykt(-0.02, -0.004, ut));
    return R * (0.955 + 0.13 * mykt(0, 0.016, ut)) * (1 + 0.075 * b * mykt(-0.004, 0.012, ut)) * (1 - 0.05 * mykt(0.03, 0.12, ut));
  }
  private form() {
    const { NA, NV } = this, g = this.mesh.geometry, P = g.attributes.position as BufferAttribute, N = g.attributes.normal as BufferAttribute, C = g.attributes.color as BufferAttribute;
    const y0 = this.profil.bunn + 0.0003, T = this.topp, H = T - y0, Rt = this.radius(0, T, T), hatt = Math.min(H * 0.55, Rt * 0.62), nc = 26, nw = NV - nc, lut = klem((T - this.profil.topp) / 0.12) * 0.012;
    let maksR = 0;
    for (let i = 0; i <= NV; i++) for (let j = 0; j <= NA; j++) {
      const a = ((j % NA) / NA) * Math.PI * 2, vegg = i <= nw, f = vegg ? 0 : ((i - nw) / nc) * Math.PI * 0.5, y = vegg ? y0 + (H - hatt) * (i / nw) : T - hatt + hatt * Math.sin(f);
      const yv = Math.min(y, T - hatt), q = Math.cos(f) ** 0.8, R = this.radius(a, yv, T) * (vegg ? 1 : q), bul = vegg ? 0 : 0.09 * hatt * bukl(a * 1 + 0.7, 0.012 * q + 0.004) * mykt(0, 0.5, q) + 0.05 * hatt * Math.sin(3.1 + q * 7);
      const h = Math.max(0, y - this.profil.topp), x = R * Math.cos(a) + lut * (h / 0.12) ** 1.3, z = R * Math.sin(a), k = i * (NA + 1) + j; P.setXYZ(k, x, y + bul, z); maksR = Math.max(maksR, Math.hypot(x, z));
    }
    // Normaler av naboene. Første og siste kolonne er samme punkt.
    const A = P.array as Float32Array, at = (i: number, j: number) => ((i < 0 ? 0 : i > NV ? NV : i) * (NA + 1) + ((j + NA) % NA)) * 3;
    for (let i = 0; i <= NV; i++) for (let j = 0; j <= NA; j++) {
      const n = at(i + 1, j), s = at(i - 1, j), e = at(i, j + 1), w = at(i, j - 1), ux = A[n] - A[s], uy = A[n + 1] - A[s + 1], uz = A[n + 2] - A[s + 2], vx = A[e] - A[w], vy = A[e + 1] - A[w + 1], vz = A[e + 2] - A[w + 2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz); if (l < 1e-12) { nx = 0; ny = 1; nz = 0; } else { nx /= l; ny /= l; nz /= l; }
      const k = i * (NA + 1) + j, c = at(i, j); if (nx * A[c] + nz * A[c + 2] + ny * 1e-3 < 0) { nx = -nx; ny = -ny; nz = -nz; }
      N.setXYZ(k, nx, ny, nz); const y = A[c + 1], b = bukl(((j % NA) / NA) * Math.PI * 2, T - y), ao = klem(0.78 + 0.3 * b, 0.35, 1) * (0.55 + 0.45 * mykt(-0.004, 0.02, y - this.profil.topp)); C.setXYZ(k, ao, ao, ao);
    }
    P.needsUpdate = N.needsUpdate = C.needsUpdate = true; g.boundingBox!.min.set(-maksR, y0, -maksR); g.boundingBox!.max.set(maksR, T + 0.005, maksR); g.boundingSphere!.center.set(0, (y0 + T) / 2, 0); g.boundingSphere!.radius = Math.hypot(maksR, H / 2 + 0.005); this.u.uFlyt.value = T;
  }
  update(dt: number, params?: Partial<KarbonParams>) {
    const p = Object.assign(this.p, params); this.mL = this.mL <= 0 || dt <= 0 ? p.mL : mot(this.mL, p.mL, dt, 0.35); this.object.visible = p.mL > 0.3; if (!this.object.visible) { this.mL = 0; return; }
    this.u.uSeig.value = mot(this.u.uSeig.value, p.seig, Math.max(dt, 0.001), 4);
    const over = Math.max(0, this.mL - this.fullt);
    // Det som er over kanten, er en stamme med rund topp. 0,86: toppen er avrundet, og stammen er bulkete.
    const V = this.mL, i0 = Math.min(V, this.fullt), y = heightAt(this.inner, i0) / 100 + (over * 1e-6) / (Math.PI * (this.halsR * 1.06) ** 2) + (over > 0 ? 0.3 : 0.12) * this.halsR * klem(V / 8);
    if (Math.abs(y - this.tegnet) > 0.0002) { this.tegnet = this.topp = y; this.form(); }
  }
  dispose() { this.mesh.geometry.dispose(); this.mat.dispose(); this.profil.dispose(); }
}
