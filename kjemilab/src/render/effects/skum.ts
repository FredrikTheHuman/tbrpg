/** Skum: fra et tynt lag på væsken til «elefanttannkrem» som velter ut av glasset og nedover benken. */
import { Box3, BufferAttribute, BufferGeometry, DynamicDrawUsage, Group, Mesh, MeshStandardMaterial, Sphere, type IUniform } from 'three';
import { fxUniforms, klem, mot, mykt, Profil, rgb, slump, v3, type Effekt, type Rgb } from './felles.ts';
import { heightAt, volumeAt, type P2 } from '../../lab/profiles.ts';

/**
 * Skum av bobler i tre størrelser, tett i tett, hver med hinne og mørkere skille mot naboen. De som blir mindre
 * enn et par piksler tones ut, så skummet har synlig struktur på alle avstander uten å flimre. Lyset spres inne i skummet og
 * kommer ut igjen i nærheten, og ytterst mot kanten er det bare tynne hinner å se tvers gjennom.
 */
function skummateriale(u: Record<string, IUniform>) {
  const m = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, vertexColors: true, alphaToCoverage: true });
  m.onBeforeCompile = (s) => {
    const f = fxUniforms(); Object.assign(s.uniforms, u, { uStoy: f.uStoy, uMiljoS: f.uMiljo, uHarMiljoS: f.uHarMiljo, uMiljoStyrkeS: f.uMiljoStyrke, uMiljoLodS: f.uMiljoLod });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSk;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSk=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
precision highp sampler3D; uniform sampler3D uStoy; uniform float uCelle,uFlyt,uFlekk,uRand; uniform vec3 uSkumF; varying vec3 vSk;
uniform sampler2D uMiljoS; uniform float uHarMiljoS,uMiljoStyrkeS,uMiljoLodS;
const mat3 SKM=mat3(.36,.48,-.8,-.8,.6,0.,.48,.64,.6);
vec3 sVekt,sMidt; float sHul,sGlans,sSkille;
vec3 rnd3(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
/* Bobleceller: retning ut fra nærmeste senter (xyz) og avstand til skillet mot naboboblen (w). id er tilfeldig for boblen. */
vec4 boble(vec3 q,out float id){ q-=.5; vec3 b=floor(q),f=q-b,r=vec3(0.); float d1=9.,d2=9.; id=0.;
  for(int i=0;i<8;i++){ vec3 o=vec3(i&1,(i>>1)&1,i>>2),h=rnd3(b+o+64.),e=f-o-(h-.5)*.62; float d=length(e)-.16*h.y; if(d<d1){ d2=d1; d1=d; r=e; id=h.z; } else d2=min(d2,d); }
  return vec4(r,d2-d1); }
vec3 skumLys(vec3 d){ return uHarMiljoS>.5?textureLod(uMiljoS,vec2(atan(d.z,d.x)/6.2831853+.5,asin(clamp(d.y,-1.,1.))/3.14159265+.5),6.5+uMiljoLodS).rgb*uMiljoStyrkeS:vec3(.4); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
float sPx=length(fwidth(vSk))*uCelle; sVekt=vec3(smoothstep(.50,.14,sPx),smoothstep(1.2,.35,sPx),smoothstep(2.6,.9,sPx));
vec3 sQ=vSk; sQ.y-=uFlyt; sQ=SKM*(sQ+(texture(uStoy,sQ*31.).rgb-.5)*.0016)*uCelle; vec3 sG=vec3(0.); float sId,sTone=1.; sHul=0.; sGlans=0.;
/* fine bobler overalt, mellomstore i flekker, og noen få store ytterst: der ser man gjennom hinnen og inn i skummet */
{ vec4 c=boble(sQ*1.7,sId); sMidt=vSk-c.xyz*SKM/(1.7*uCelle)*sVekt.x; sSkille=c.w; float w=sVekt.x*mix(.22,1.,smoothstep(.36,.64,texture(uStoy,sQ*.045).g*.6+texture(uStoy,sQ*.16).r*.4)); sG+=c.xyz*.55*w; sTone*=1.-(.24*(1.-smoothstep(.0,.2,c.w))+.10*(sId-.5))*w; }
for(int k=0;k<2;k++){ vec4 c=boble(k==0?sQ.zxy*.72+7.3:sQ.yzx*.30+3.1,sId); float R=mix(.24,.44,fract(sId*17.3)),l=length(c.xyz)/R,w=(k==0?sVekt.y*step(.62,sId):sVekt.z*step(.80,sId))*smoothstep(0.,.05,c.w),i=smoothstep(1.,.90,l)*w,kant=smoothstep(.62,.97,l);
  sTone*=1.-.16*w*smoothstep(1.25,1.,l)*(1.-i); sG=mix(sG,c.xyz/R*mix(.35,.8,kant),i); sTone=mix(sTone,mix(k==0?.90:.84,1.03,kant),i); sGlans=max(sGlans*(1.-i),i*(k==0?.7:1.)); if(k==1) sHul=i*(1.-kant); }
diffuseColor.rgb*=uSkumF*sTone;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(.6,.16,sGlans);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
vec3 sN0=normal;
{ vec3 g=(viewMatrix*vec4(sG*SKM,0.)).xyz; normal=normalize(normal+(g-normal*dot(g,normal))*.9); }
/* mot omrisset stikker enkeltbobler ut, og mellom dem ser man gjennom hinnene */
float sC=abs(dot(sN0,normalize(vViewPosition))); diffuseColor.a=smoothstep(-.02,.14,sC+(sTone-.9)*.3)*(1.-.35*sHul*(1.-sC));
/* for lite skum til å dekke flaten: flak av hele bobler, flest inntil glasset, der menisken trekker dem */
if(uFlekk>0.){ float r6=pow(min(1.,length(sMidt.xz)/uRand),6.), m=texture(uStoy,sMidt*vec3(11.,3.,11.)+.21).r*.6+texture(uStoy,sMidt*vec3(41.,9.,41.)+.4).g*.4+(r6-.25)*.22-uFlekk; diffuseColor.a*=mix(smoothstep(-.012,.012,m),step(0.,m)*smoothstep(0.,.16,sSkille+m*9.),sVekt.x); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{ vec3 nW=normalize((vec4(sN0,0.)*viewMatrix).xyz); float t=pow(1.-sC,2.);
  totalEmissiveRadiance+=diffuseColor.rgb*(skumLys(normalize(nW+vec3(0.,.6,0.)))*.16+skumLys(-normalize((vec4(normalize(vViewPosition),0.)*viewMatrix).xyz))*.22*t); }`)
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\nif(gl_FragColor.a<.04) discard;');
  };
  return m;
}

export interface SkumParams {
  /** Samlet skumvolum mL (VesselVisual.skum.mL). */ mL: number;
  /** Væskehøyde under skummet, m. */ bunn: number;
  farge: Rgb | string;
  /** Boblestørrelse mm. Tannkrem 0,6, såpeskum 2. */ celle: number;
}

/** Et skumlag er minst én boble tykt, m. Er det mindre skum enn det, ligger det i flak. */
const LAG = 0.0014;
/** Andelen av en flate på `A` cm² som `mL` skum dekker. */
export const skumdekning = (mL: number, A: number): number => klem(mL / (A * LAG * 100));
/** Tilnærmet kvantil i normalfordelingen: grensen som slipper gjennom andelen c. */
const kvantil = (c: number) => { const p = klem(c, 1e-3, 1 - 1e-3); return (Math.pow(1 - p, 0.135) - Math.pow(p, 0.135)) / 0.1975; };

/** Skum i og utenfor en beholder. Ugjennomsiktig: lag 0. Lokale koordinater som beholderen. */
export class Skum implements Effekt<SkumParams> {
  readonly object = new Group();
  readonly p: SkumParams = { mL: 0, bunn: 0.03, farge: [0.93, 0.93, 0.92], celle: 0.9 };
  private readonly u = { uCelle: { value: 250 }, uSkumF: { value: v3(1, 1, 1) }, uFlyt: { value: 0 }, uFlekk: { value: 0 }, uRand: { value: 0.03 } };
  private readonly mat = skummateriale(this.u);
  // ---- søylen inne i glasset
  private readonly soyle: Mesh<BufferGeometry>; private readonly NA = 56; private readonly NV = 26; private topp = 0;
  // ---- det som har veltet ut
  private readonly ute: Mesh<BufferGeometry>; private readonly P: Float32Array; private n = 0; private r = slump(61); private readonly r0: number; private H = 0; /** Cellebredde i nabosøket: største avstand klumpene kjenner hverandre på. */ private cd = 0;
  private readonly nx: number; private readonly ny: number; private readonly nz: number; private readonly h: number; private readonly o = [0, 0, 0]; private readonly felt: Float32Array; private readonly idx: Int32Array;
  private readonly pos: BufferAttribute; private readonly nor: BufferAttribute; private readonly col: BufferAttribute; private readonly ind: BufferAttribute; private vent = 0; private ro = 0; private readonly for_: Float32Array; private fortid = 0;
  private readonly profil: Profil; private readonly ytre: Profil; private readonly halsR: number; private readonly R: number; private readonly celler: Int32Array; private readonly neste: Int32Array; private readonly cn: number[];
  constructor(readonly inner: readonly P2[], outer: readonly P2[], o: { /** Største skumvolum utenfor glasset, mL. */ maksUte?: number; rekkevidde?: number; partikler?: number } = {}) {
    this.object.userData.egenForm = true; // skummet må letes opp i dybdebildet også når glasset det står i, er en kjent form i et større kar
    this.profil = new Profil(inner); let i = 0; while (i < outer.length - 2 && outer[i + 1][1] <= outer[0][1] + 1e-6) i++;
    this.ytre = new Profil(outer.slice(i).filter((q, k, a) => k === 0 || q[1] > a[k - 1][1])); this.halsR = this.profil.radius(this.profil.topp - 0.004);
    const maksN = o.partikler ?? 900, V = o.maksUte ?? 600;
    this.r0 = Math.max(0.0045, Math.cbrt((V * 1e-6) / maksN / 0.62)); this.P = new Float32Array(maksN * 8); this.for_ = new Float32Array(maksN * 3);
    const nA = this.NA, nV = this.NV, g = new BufferGeometry(), ix: number[] = [], N = (nA + 1) * (nV + 1);
    for (let a = 0; a < nV; a++) for (let b = 0; b < nA; b++) { const k = a * (nA + 1) + b, l = k + nA + 1; ix.push(k, l, k + 1, l, l + 1, k + 1); }
    g.setIndex(ix); g.setAttribute('position', new BufferAttribute(new Float32Array(N * 3), 3).setUsage(DynamicDrawUsage)); g.setAttribute('normal', new BufferAttribute(new Float32Array(N * 3), 3).setUsage(DynamicDrawUsage)); g.setAttribute('color', new BufferAttribute(new Float32Array(N * 3).fill(1), 3));
    g.boundingSphere = new Sphere(v3(0, this.profil.topp / 2, 0), this.profil.topp); g.boundingBox = new Box3();
    this.soyle = new Mesh(g, this.mat); this.soyle.castShadow = this.soyle.receiveShadow = true;

    const R = (this.R = o.rekkevidde ?? Math.max(0.12, this.halsR * 2 + 0.07)), H = this.profil.topp + 0.16; this.h = this.r0 * 0.68;
    this.nx = this.nz = Math.ceil((2 * R) / this.h) + 1; this.ny = Math.ceil(H / this.h) + 3; this.o = [-R, -this.h * 1.5, -R];
    this.H = H; this.cd = this.r0 * 1.42 * 1.25 * 1.19; this.cn = [Math.ceil((2 * R) / this.cd) + 2, Math.ceil(H / this.cd) + 2]; this.celler = new Int32Array(this.cn[0] ** 2 * this.cn[1]); this.neste = new Int32Array(maksN);
    this.felt = new Float32Array(this.nx * this.ny * this.nz); this.idx = new Int32Array(this.felt.length);
    const vm = 26000, q = new BufferGeometry(), dyn = (n: number, k: number) => new BufferAttribute(new Float32Array(n * k), k).setUsage(DynamicDrawUsage);
    q.setAttribute('position', (this.pos = dyn(vm, 3))); q.setAttribute('normal', (this.nor = dyn(vm, 3))); q.setAttribute('color', (this.col = dyn(vm, 3))); q.setIndex((this.ind = new BufferAttribute(new Uint32Array(vm * 6), 1).setUsage(DynamicDrawUsage)));
    q.boundingSphere = new Sphere(v3(0, H / 2, 0), Math.hypot(R, H)); q.boundingBox = new Box3(v3(-R, 0, -R), v3(R, H, R)); q.setDrawRange(0, 0);
    this.ute = new Mesh(q, this.mat); this.ute.castShadow = this.ute.receiveShadow = true; this.ute.visible = false; this.soyle.userData.skygge = this.ute.userData.skygge = 0.62; /* lyset siger gjennom skummet */ this.object.add(this.soyle, this.ute);
  }
  /** mL skum som ligger utenfor beholderen. */
  get utenfor() { return Math.max(0, this.p.mL - Math.max(0, volumeAt(this.inner, 1e9) - volumeAt(this.inner, this.p.bunn * 100))); }

  private formSoyle(y0: number, y1: number, kuv: number) {
    const g = this.soyle.geometry, P = g.attributes.position as BufferAttribute, N = g.attributes.normal as BufferAttribute, nA = this.NA, nV = this.NV, nc = 9, nw = nV - nc, t = this.fortid;
    for (let i = 0; i <= nV; i++) {
      const vegg = i <= nw, s = vegg ? i / nw : 1 - (i - nw) / nc, Rb = Math.min(this.profil.radius(y1), (y1 - y0) * 4) /* et tynt lag ligger flatt */, y = vegg ? y0 + (y1 - y0) * s : y1, R0 = this.profil.radius(y) * 0.992, R = vegg ? R0 : R0 * s;
      for (let j = 0; j <= nA; j++) {
        const a = (j / nA) * Math.PI * 2, c = Math.cos(a), e = Math.sin(a), k = i * (nA + 1) + j;
        const hump = vegg ? 0 : (kuv * (1 - s * s) + (1 - s ** 6) * Rb * (0.05 * Math.sin(3 * a + t * 0.7 + s * 5) + 0.045 * Math.sin(5 * a - s * 7 + 1.3) + 0.03 * Math.sin(9 * a + s * 11)));
        P.setXYZ(k, c * R, y + hump, e * R);
        vegg ? N.setXYZ(k, c, 0, e) : N.setXYZ(k, c * s * (0.35 + (kuv / R0) * 1.2) * 0.8, 1, e * s * 0.4);
      }
    }
    g.boundingBox!.min.set(-this.halsR, y0, -this.halsR); g.boundingBox!.max.set(this.halsR, y1 + kuv, this.halsR); // pipelinen leter etter ting i glasset med denne
    P.needsUpdate = N.needsUpdate = true; this.soyle.visible = y1 > y0 + 0.0004;
  }

  /** Klumper av skum som skyver hverandre ut av halsen, klistrer seg til glasset og siger ned. */
  private steg(dt: number, mal: number, stig: number) {
    const P = this.P, r0 = this.r0, D = r0 * 1.42, top = this.profil.topp, hR = Math.max(0.0005, this.halsR - r0 * 0.55), r = this.r;
    while (this.n < mal) { const o = this.n * 8, a = r() * 6.283, q = Math.sqrt(r()) * hR; P[o] = Math.cos(a) * q; P[o + 1] = top - r0 * (0.2 + 0.5 * r()); P[o + 2] = Math.sin(a) * q; P[o + 3] = 0; P[o + 4] = stig; P[o + 5] = 0; P[o + 6] = 0; P[o + 7] = 0.8 + 0.45 * r(); this.n++; }
    const n = this.n, R = this.R - r0 * 2.2, C = this.celler, Q = this.neste, [cx, cy] = this.cn, iv = 0.4 / dt;
    // Skum har flytegrense: ferskt skum presses lett fram, eldre skum står og siger bare så vidt.
    for (let i = 0; i < n; i++) {
      const o = i * 8, drag = 9 + 30 * mykt(0.5, 2.6, P[o + 6]) * mykt(0.16, 0.02, Math.hypot(P[o + 3], P[o + 4], P[o + 5])), dv = Math.exp(-dt * drag);
      P[o + 6] += dt; P[o + 4] -= 2.6 * dt; P[o + 3] *= dv; P[o + 4] *= dv; P[o + 5] *= dv; P[o] += P[o + 3] * dt; P[o + 1] += P[o + 4] * dt; P[o + 2] += P[o + 5] * dt;
    }
    for (let it = 0; it < 3; it++) {
      C.fill(-1);
      for (let i = 0; i < n; i++) { const o = i * 8, c = this.celle(P[o], P[o + 1], P[o + 2]); Q[i] = C[c]; C[c] = i; }
      for (let i = 0; i < n; i++) {
        const a = i * 8, c0 = this.celle(P[a], P[a + 1], P[a + 2]);
        for (let nb = 0; nb < 27; nb++) {
          const c = c0 + (nb % 3) - 1 + ((Math.floor(nb / 3) % 3) - 1) * cx + (Math.floor(nb / 9) - 1) * cx * cy; if (c < 0 || c >= C.length) continue;
          for (let j = C[c]; j >= 0; j = Q[j]) {
            if (j <= i) continue; const b = j * 8, dx = P[a] - P[b], dy = P[a + 1] - P[b + 1], dz = P[a + 2] - P[b + 2], d2 = dx * dx + dy * dy + dz * dz, m = D * 0.5 * (P[a + 7] + P[b + 7]);
            if (d2 > m * m * 1.5 || d2 < 1e-12) continue; const d = Math.sqrt(d2), k = d < m ? ((m - d) / d) * 0.36 : -((d - m) / d) * 0.07;
            P[a] += dx * k; P[a + 1] += dy * k; P[a + 2] += dz * k; P[b] -= dx * k; P[b + 1] -= dy * k; P[b + 2] -= dz * k;
            for (let q = 3; q < 6; q++) { const u = (q === 3 ? dx : q === 4 ? dy : dz) * k * iv, w = (P[a + q] - P[b + q]) * 0.12; P[a + q] += u - w; P[b + q] -= u - w; } // trykk og seighet
          }
        }
      }
      for (let i = 0; i < n; i++) {
        const o = i * 8, l = Math.hypot(P[o], P[o + 2]) || 1e-5, re = r0 * 0.62;
        if (P[o + 1] < top + r0 * 0.3) {
          if (l < this.halsR) { if (P[o + 1] < top - r0 * 0.15) P[o + 1] += (top - r0 * 0.15 - P[o + 1]) * 0.6; if (P[o + 1] < top && l > hR) { P[o] *= hR / l; P[o + 2] *= hR / l; } }
          else { const Ry = this.ytre.radius(Math.max(P[o + 1], this.ytre.bunn)) + re; if (l < Ry) { P[o] *= Ry / l; P[o + 2] *= Ry / l; const fr = Math.exp(-dt * 5); P[o + 3] *= fr; P[o + 4] = Math.max(P[o + 4], -0.05); P[o + 5] *= fr; } }
        }
        if (l > R) { P[o] *= R / l; P[o + 2] *= R / l; }
        if (P[o + 1] < re) { P[o + 1] = re; if (P[o + 4] < 0) P[o + 4] = 0; const fr = Math.exp(-dt * 12); P[o + 3] *= fr; P[o + 5] *= fr; }
        P[o + 1] = Math.min(P[o + 1], this.H - r0 * 2.2); for (let q = 3; q < 6; q++) P[o + q] = klem(P[o + q], -0.5, 0.5);
      }
    }
  }
  private celle(x: number, y: number, z: number) {
    const cx = this.cn[0], cy = this.cn[1], d = this.cd, a = Math.floor((x + this.R) / d) + 1, b = Math.floor(y / d) + 1, c = Math.floor((z + this.R) / d) + 1;
    return (a < 1 ? 1 : a > cx - 2 ? cx - 2 : a) + ((b < 1 ? 1 : b > cy - 2 ? cy - 2 : b) + (c < 1 ? 1 : c > cx - 2 ? cx - 2 : c) * cy) * cx;
  }

  /** Felt fra klumpene → overflatenett («surface nets»): én hjørnepunkt per celle som skjæres. */
  private nett() {
    const { nx, ny, nz, h, felt: F, idx, P } = this, [ox, oy, oz] = this.o, sx = 1, sy = nx, sz = nx * ny; F.fill(0); let X0 = nx, X1 = 0, Y0 = ny, Y1 = 0, Z0 = nz, Z1 = 0;
    for (let i = 0; i < this.n; i++) {
      const o = i * 8, R = this.r0 * 2.3 * P[o + 7] * (0.35 + 0.65 * mykt(0, 0.25, P[o + 6])), k = 1 / (R * R), px = (P[o] - ox) / h, py = (P[o + 1] - oy) / h, pz = (P[o + 2] - oz) / h, q = R / h;
      const x0 = Math.max(0, Math.ceil(px - q)), x1 = Math.min(nx - 1, Math.floor(px + q)), y0 = Math.max(0, Math.ceil(py - q)), y1 = Math.min(ny - 1, Math.floor(py + q)), z0 = Math.max(0, Math.ceil(pz - q)), z1 = Math.min(nz - 1, Math.floor(pz + q));
      if (x0 < X0) X0 = x0; if (x1 > X1) X1 = x1; if (y0 < Y0) Y0 = y0; if (y1 > Y1) Y1 = y1; if (z0 < Z0) Z0 = z0; if (z1 > Z1) Z1 = z1;
      for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) for (let x = x0, c = z * sz + y * sy + x0; x <= x1; x++, c++) { const d = ((x - px) ** 2 + (y - py) ** 2 + (z - pz) ** 2) * h * h * k; if (d < 1) F[c] += (1 - d) * (1 - d); }
    }
    // Ikke skum inne i glassveggen eller under benken.
    const iso = 0.46, A = this.pos.array as Float32Array, B = this.nor.array as Float32Array, C = this.col.array as Float32Array, I = this.ind.array as Uint32Array; let nv = 0, ni = 0; const vm = this.pos.count - 1;
    X0 = Math.max(0, X0 - 1); Y0 = Math.max(0, Y0 - 1); Z0 = Math.max(0, Z0 - 1); X1 = Math.min(nx - 2, X1 + 1); Y1 = Math.min(ny - 2, Y1 + 1); Z1 = Math.min(nz - 2, Z1 + 1);
    for (let z = Z0; z <= Z1; z++) for (let y = Y0; y <= Y1; y++) for (let x = X0, c = z * sz + y * sy + X0; x <= X1; x++, c++) {
      const a = F[c] - iso, b = F[c + 1] - iso, d = F[c + sy] - iso, e = F[c + sy + 1] - iso, f = F[c + sz] - iso, g = F[c + sz + 1] - iso, i = F[c + sz + sy] - iso, j = F[c + sz + sy + 1] - iso;
      const m = (a > 0 ? 1 : 0) + (b > 0 ? 1 : 0) + (d > 0 ? 1 : 0) + (e > 0 ? 1 : 0) + (f > 0 ? 1 : 0) + (g > 0 ? 1 : 0) + (i > 0 ? 1 : 0) + (j > 0 ? 1 : 0);
      if (m === 0 || m === 8 || nv >= vm) { idx[c] = -1; continue; }
      let X = 0, Y = 0, Z = 0, n = 0;
      if (a > 0 !== b > 0) { X += a / (a - b); n++; } if (d > 0 !== e > 0) { X += d / (d - e); Y += 1; n++; } if (f > 0 !== g > 0) { X += f / (f - g); Z += 1; n++; } if (i > 0 !== j > 0) { X += i / (i - j); Y += 1; Z += 1; n++; }
      if (a > 0 !== d > 0) { Y += a / (a - d); n++; } if (b > 0 !== e > 0) { Y += b / (b - e); X += 1; n++; } if (f > 0 !== i > 0) { Y += f / (f - i); Z += 1; n++; } if (g > 0 !== j > 0) { Y += g / (g - j); X += 1; Z += 1; n++; }
      if (a > 0 !== f > 0) { Z += a / (a - f); n++; } if (b > 0 !== g > 0) { Z += b / (b - g); X += 1; n++; } if (d > 0 !== i > 0) { Z += d / (d - i); Y += 1; n++; } if (e > 0 !== j > 0) { Z += e / (e - j); X += 1; Y += 1; n++; }
      X /= n; Y /= n; Z /= n; const vx = ox + (x + X) * h, vy = Math.max(0.0003, oy + (y + Y) * h), vz = oz + (z + Z) * h;
      let gx = (b - a + e - d + g - f + j - i), gy = (d - a + e - b + i - f + j - g), gz = (f - a + g - b + i - d + j - e); const gl = Math.hypot(gx, gy, gz) || 1; gx /= -gl; gy /= -gl; gz /= -gl;
      A[nv * 3] = vx; A[nv * 3 + 1] = vy; A[nv * 3 + 2] = vz; B[nv * 3] = gx; B[nv * 3 + 1] = gy; B[nv * 3 + 2] = gz;
      // omgivelsesskygge: hvor mye skum er det litt utenfor overflaten?
      const qx = Math.round(x + X + gx * 2.4), qy = Math.round(y + Y + gy * 2.4), qz = Math.round(z + Z + gz * 2.4), ao = 1 - 0.62 * klem((qx >= 0 && qy >= 0 && qz >= 0 && qx < nx && qy < ny && qz < nz ? F[qz * sz + qy * sy + qx] : 0) * 2.6) - 0.35 * mykt(0.01, 0, vy) * (gy < 0.3 ? 1 : 0.2);
      C[nv * 3] = C[nv * 3 + 1] = C[nv * 3 + 2] = klem(ao, 0.12, 1); idx[c] = nv++;
    }
    const maksI = I.length - 6;
    for (let z = Z0 + 1; z <= Z1; z++) for (let y = Y0 + 1; y <= Y1; y++) for (let x = X0 + 1, c = z * sz + y * sy + X0 + 1; x <= X1; x++, c++) {
      const inn = F[c] > iso; if (ni >= maksI) break;
      for (let ax = 0; ax < 3; ax++) {
        const s = ax === 0 ? sx : ax === 1 ? sy : sz, u = ax === 0 ? sy : ax === 1 ? sz : sx, v = ax === 0 ? sz : ax === 1 ? sx : sy; if (F[c + s] > iso === inn) continue;
        const a = idx[c], b = idx[c - u], d = idx[c - u - v], e = idx[c - v]; if (a < 0 || b < 0 || d < 0 || e < 0) continue;
        if (inn) { I[ni++] = a; I[ni++] = b; I[ni++] = d; I[ni++] = a; I[ni++] = d; I[ni++] = e; } else { I[ni++] = a; I[ni++] = d; I[ni++] = b; I[ni++] = a; I[ni++] = e; I[ni++] = d; }
      }
    }
    for (const q of [this.pos, this.nor, this.col]) { q.clearUpdateRanges(); q.addUpdateRange(0, nv * 3); q.needsUpdate = true; }
    this.ind.clearUpdateRanges(); this.ind.addUpdateRange(0, ni); this.ind.needsUpdate = true; this.ute.geometry.setDrawRange(0, ni); this.ute.visible = ni > 0;
  }

  update(dt: number, params?: Partial<SkumParams>) {
    const p = Object.assign(this.p, params); this.fortid += dt; rgb(p.farge, this.u.uSkumF.value); this.u.uCelle.value = 250 / Math.max(0.2, p.celle);
    const v0 = volumeAt(this.inner, p.bunn * 100), top = this.profil.topp, mal = Math.min(top, heightAt(this.inner, v0 + p.mL) / 100), for_ = this.topp;
    this.topp = this.topp < p.bunn ? p.bunn : mot(this.topp, Math.max(p.bunn, mal), dt, mal > this.topp ? 0.12 : 0.8);
    this.u.uFlyt.value += Math.max(0, this.topp - for_) * 0.8;
    const ute = this.utenfor, maksN = this.P.length / 8, Vb = (this.r0 ** 3 * 0.62 * 1e6);
    const Rf = this.profil.radius(p.bunn), dekk = skumdekning(p.mL, Math.PI * (Rf * 100) ** 2); this.u.uFlekk.value = dekk < 0.995 ? 0.5 + 0.13 * kvantil(dekk) : 0; this.u.uRand.value = Rf;
    this.soyle.visible = p.mL > 0.05 && dekk > 0.02; this.soyle.castShadow = dekk > 0.6; if (this.soyle.visible) this.formSoyle(p.bunn - 0.0005, Math.max(this.topp, p.bunn + LAG), ute > 0 ? this.halsR * 0.4 : Math.min(this.topp - p.bunn, this.profil.radius(this.topp) * 0.12));
    let n = Math.min(maksN, Math.floor(ute / Vb)); if (p.mL <= 0.05) n = 0; if (n < this.n) { this.n = Math.max(n, this.n - Math.ceil(dt * 60)); this.ro = 0; }
    // Mange nye på én gang presses ut jevnt, ellers eksploderer haugen.
    const nye = n > this.n; if (nye) this.ro = 0;
    if ((n > 0 || this.n > 0) && this.ro < 1) {
      const fart = (Math.max(0, n - this.n) * Vb * 1e-6) / Math.max(1e-6, Math.PI * this.halsR ** 2) / Math.max(dt, 1e-3), st = Math.max(1, Math.ceil(dt / 0.017));
      n = Math.max(this.n, Math.min(n, this.n + Math.ceil(dt * 150))); for (let s = 0; s < st; s++) this.steg(dt / st, this.n + (n - this.n) * ((s + 1) / st), Math.min(0.3, fart));
      // Ligger haugen nesten stille, regnes den ikke mer. Farten i P er et mål på trykk, så her måles virkelig flytting.
      let m = 0; const P = this.P, Q = this.for_; for (let i = 0; i < this.n; i++) for (let k = 0; k < 3; k++) { const x = P[i * 8 + k]; m += Math.abs(x - Q[i * 3 + k]); Q[i * 3 + k] = x; }
      this.ro = !nye && m / this.n / dt < 0.006 ? this.ro + dt : 0;
      if ((this.vent -= dt) <= 0) { this.vent = 1 / 31; this.nett(); }
    } else if (!this.n) this.ute.visible = false;
  }
  dispose() { this.soyle.geometry.dispose(); this.ute.geometry.dispose(); this.mat.dispose(); this.profil.dispose(); this.ytre.dispose(); }
}
