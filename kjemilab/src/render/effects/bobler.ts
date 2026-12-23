/** Bobler i væske: fra enkeltperler på en elektrode til kraftig brusing og full koking. */
import { DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, ShaderMaterial, Sphere, Vector2, Vector3, type Camera, type WebGLRenderer, Matrix4 } from 'three';
import { FX, FX_LAG, FX_ORDEN, fxUniforms, klem, Profil, PROFIL_GLSL, settBlanding, slump, v3, type Effekt, type Rgb } from './felles.ts';
import { DEKKE_GLSL, FELLES } from './glsl.ts';

/**
 * Sylinderen av væske virker som en linse. En stråle med avstand h fra aksen brytes inn mot midten, så noe som
 * ligger på tvers x og i dybde z (mot kamera) ses ved h. Løses med noen få fikspunktsteg.
 */
export const LINSE_GLSL = /* glsl */ `
uniform float uN;
float linse(float x, float z, float R){
  float h=x*uN;
  for(int i=0;i<4;i++){
    float a=clamp(h/R,-.999,.999), d=asin(a)-asin(a/uN);
    h=mix(h,uN*(x*cos(d)-z*sin(d)),.7);
  }
  return clamp(h,-R*.985,R*.985);
}
/* Flytter et punkt i væsken dit det ses. Returnerer også strekket i bredden og veilengden (m) ut til glasset. */
vec3 tilsynelatende(vec3 p, vec3 kam, float R, out float strekk, out float vei){
  vec2 f=normalize(p.xz-kam.xz), t=vec2(-f.y,f.x);
  float x=dot(p.xz,t), z=-dot(p.xz,f);
  x=clamp(x,-R*.98,R*.98);
  float h=linse(x,z,R), e=R*.02;
  strekk=clamp((linse(x+e,z,R)-linse(x-e,z,R))/(2.*e),.25,2.6);
  vei=max(sqrt(max(R*R-x*x,0.))-z,0.);
  return vec3(t.x*h-f.x*z,p.y,t.y*h-f.y*z);
}`;

const VERT = /* glsl */ `
attribute vec4 aPos; attribute vec4 aInfo; /* fase, avflating, terning, liv */
uniform vec3 uKam; uniform float uLinse, uTett; uniform vec2 uMunn;
${PROFIL_GLSL}
${LINSE_GLSL}${DEKKE_GLSL}
uniform float uPiksel; varying vec2 vQ; varying vec4 vI; varying float vVei; varying float vR;
void main(){
  vec3 p=aPos.xyz; float st=1., vei=0.;
  float R=profR(p.y);
  if(uLinse>.5&&aInfo.x<1.5) p=tilsynelatende(p,uKam,R,st,vei); else { vec2 f=normalize(p.xz-uKam.xz); vei=max(sqrt(max(R*R-dot(p.xz,p.xz),0.))*.6,0.); }
  vec4 v=modelViewMatrix*vec4(p,1.);
  float r=max(aPos.w,min(1.25/uPiksel,aPos.w*2.2)); // aldri mindre enn et par piksler, ellers forsvinner de i kantutjevningen
  vQ=position.xy*2.2; vI=aInfo; vVei=vei*100.; vR=r;
  v.xy+=position.xy*2.2*r*vec2(st,1.);
  // Tett beholder: boblen ses bare når siktlinja går ut gjennom åpningen.
  if(uTett>.5){ float h=uKam.y-p.y, k=(uMunn.x-p.y)/max(h,1e-5); if(h<=0.||k>=1.||length(mix(p.xz,uKam.xz,k))>uMunn.y){ gl_Position=vec4(2.,2.,2.,1.); return; } }
  gl_Position=skjult(uKam,p)?vec4(2.,2.,2.,1.):projectionMatrix*v;
}`;
const FRAG = /* glsl */ `
${FELLES}
uniform vec3 uSigma; uniform float uTurb; uniform vec3 uLysR; uniform mat3 uVisTilVerden; uniform float uPiksel;
varying vec2 vQ; varying vec4 vI; varying float vVei; varying float vR;
void main(){
  if(uHarDybde>.5&&sceneZ(gl_FragCoord.xy)<1./gl_FragCoord.w-vVei*.01-.003) discard; // noe står foran glasset
  /* store bobler er flattrykte og slår seg i svingninger */
  vec2 q=vQ; q.y*=vI.y;
  float an=atan(q.y,q.x), ustab=clamp((vR-.0012)*160.,0.,.22);
  float rr=length(q)/(1.+ustab*(sin(an*2.+vI.z*40.)*.6+sin(an*3.-vI.z*57.)*.45));
  if(rr>=1.) discard;
  q=q/max(length(q),1e-4)*rr;
  vec3 N=vec3(q,sqrt(1.-rr*rr)), V=vec3(0.,0.,1.);
  float aa=clamp(fwidth(rr),.001,.4), kant=smoothstep(1.,1.-aa*1.5,rr);
  vec3 c; float a;
  float gl=pow(max(dot(N,normalize(uLysR+V)),0.),220.);
  if(vI.x>1.5){
    /* på overflaten: tynn hinne. Lys rand og speilbilde av vinduet, ellers gjennomsiktig */
    float ring=smoothstep(.70,.985,rr);
    vec3 R=uVisTilVerden*reflect(-V,N);
    float F=.035+.55*pow(rr,7.);
    c=miljo(R,1.)*F*1.3+gl*vec3(5.); a=F*.8+ring*.16;
    c+=ring*miljo(vec3(0.,1.,0.),6.)*.16;
  } else {
    float s=rr*1.333;
    if(s>=1.){
      vec3 R=uVisTilVerden*reflect(-V,N);      /* totalrefleksjon ytterst: sølvblank ring */
      c=miljo(R,1.5); a=mix(.95,.42,smoothstep(.80,1.,rr));
    } else {
      float d=2.*(asin(s)-asin(rr));            /* spredes utover gjennom gassen */
      vec2 e=q/max(rr,1e-4);
      vec3 D=uVisTilVerden*vec3(e*sin(d),-cos(d));
      float co=sqrt(1.-rr*rr), F=.02+.98*pow(smoothstep(.45,.76,rr),3.);
      c=mix(miljo(D,3.)*.9,miljo(uVisTilVerden*reflect(-V,N),1.),F); a=smoothstep(.12,.74,rr)*.86;
    }
    c=c*a+gl*vec3(4.);
    /* Bobler på noen få piksler: linsebildet er borte, og de ses som lyse prikker som sprer lyset fra rommet. */
    float liten=smoothstep(3.2,1.2,vR*uPiksel);
    c=mix(c,mix(miljo(vec3(0.,1.,0.),6.),miljo(uVisTilVerden*vec3(uLysR),6.),.5)*.95,liten*.85); a=mix(a,.62,liten);
    c*=exp(-uSigma*vVei);
    float slor=exp(-uTurb*vVei); c*=slor; a*=slor;
  }
  float synlig=clamp(vR*uPiksel*1.4,.45,1.);
  gl_FragColor=vec4(c,a)*kant*vI.w*synlig;
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export type Boblekilde = 'bulk' | 'faststoff' | 'koking' | 'elektrode';
export interface BobleParams {
  /** Gassmengde mL/s (VesselVisual.bobler.rate). */ rate: number;
  kilde: Boblekilde;
  /** Typisk diameter når boblen slipper, mm. */ mm: number;
  /** Væskeoverflate, meter over beholderens underside. */ overflate: number;
  /** Radius (m) på haugen med faststoff på bunnen. */ kildeR: number;
  /** Elektrode/metallstrimmel: loddrett strek i x, z fra y0 til y1 (m), radius kildeR. */
  x: number; z: number; y0: number; y1: number;
  /** Hvor mye streken heller: forskyvning (m) fra y0 til y1. */ dx: number; dz: number;
  /** Væskens absorpsjon per cm og grumsethet. */ sigma: Rgb; turbiditet: number;
  /** Relativ viskositet og skumdannelse 0..1 (såpe, protein: bobler lever lenge på overflaten). */ visk: number; skumming: number;
  /** Brytningsindeks for linseeffekten. 1 slår den av. */ n: number;
}

const _m = new Matrix4();
const enum Fase { ledig = -1, vokser = 0, stiger = 1, overflate = 2 }

export class Bobler implements Effekt<BobleParams> {
  readonly object = new Group();
  readonly p: BobleParams = { rate: 1, kilde: 'faststoff', mm: 2, overflate: 0.05, kildeR: 0.012, x: 0, z: 0, y0: 0.01, y1: 0.05, dx: 0, dz: 0, sigma: [0.004, 0.001, 0], turbiditet: 0, visk: 1, skumming: 0.1, n: 1.333 };
  /** Antall som sprakk siden sist (til lyd og sprut), og samlet uro i overflaten 0..1. */
  sprukket = 0; uro = 0;
  /** Kalles når en stor boble når overflaten: x, z, radius. */
  vedOverflate: ((x: number, z: number, r: number) => void) | null = null;
  /** Høyden (m) til en bølgende overflate i (x, z). Uten den brukes params.overflate. */
  flate: ((x: number, z: number) => number) | null = null;
  /** Vannstrøm (m/s) som tar med seg boblene, f.eks. rotasjonen fra en rørermagnet. */
  strom: ((x: number, y: number, z: number, ut: { x: number; z: number }) => void) | null = null;
  private readonly str = { x: 0, z: 0 };
  private readonly N: number;
  private readonly x: Float32Array; private readonly fase: Int8Array;
  private readonly aPos: InstancedBufferAttribute; private readonly aInfo: InstancedBufferAttribute;
  private readonly geo = new InstancedBufferGeometry(); private readonly mat: ShaderMaterial; private readonly mesh: Mesh;
  private readonly r: () => number;
  private naa = 0; private t = 0; private neste = 0;
  private readonly punkt = new Float32Array(48 * 3); private punktKilde = '';
  constructor(readonly profil: Profil, readonly o: { maks?: number; fro?: number; /** Beholderen er ugjennomsiktig: boblene ses bare ovenfra, og uten linsa et rundt glass er. */ tett?: boolean } = {}) {
    const N = this.N = o.maks ?? 700; this.r = slump(o.fro ?? 11);
    // x, y, z, vx, vy, vz, r, rMål, alder, liv, frø
    this.x = new Float32Array(N * 11); this.fase = new Int8Array(N).fill(Fase.ledig);
    const q = new PlaneGeometry(1, 1); this.geo.index = q.index; this.geo.setAttribute('position', q.attributes.position);
    this.aPos = new InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(DynamicDrawUsage); this.aInfo = new InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(DynamicDrawUsage);
    this.geo.setAttribute('aPos', this.aPos); this.geo.setAttribute('aInfo', this.aInfo); this.geo.instanceCount = 0;
    const u = fxUniforms({ ...profil.uniforms(), uKam: { value: v3() }, uTett: { value: o.tett ? 1 : 0 }, uMunn: { value: new Vector2(profil.topp, profil.radius(profil.topp)) }, uLinse: { value: 1 }, uN: { value: 1.333 }, uSigma: { value: v3() }, uTurb: { value: 0 }, uLysR: { value: v3(-0.6, 0.6, 0.5).normalize() }, uVisTilVerden: { value: null }, uPiksel: { value: 1000 } });
    this.mat = new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: u, transparent: true, depthWrite: false });
    settBlanding(this.mat, 'legg-til');
    this.geo.boundingSphere = new Sphere(v3(0, (profil.bunn + profil.topp) / 2, 0), Math.hypot(profil.maksR, (profil.topp - profil.bunn) / 2));
    this.mesh = new Mesh(this.geo, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = FX_ORDEN.bobler; this.mesh.layers.set(FX_LAG.effekt);
    u.uVisTilVerden.value = new (Object.getPrototypeOf(this.mesh.normalMatrix).constructor)();
    this.mesh.onBeforeRender = (rend: WebGLRenderer, _s: unknown, k: Camera) => {
      (u.uKam.value as Vector3).setFromMatrixPosition(k.matrixWorld).applyMatrix4(_m.copy(this.mesh.matrixWorld).invert());
      u.uVisTilVerden.value.setFromMatrix4(k.matrixWorld);
      u.uPiksel.value = (rend.domElement.height * 0.5 * k.projectionMatrix.elements[5]) / Math.max(0.05, (u.uKam.value as Vector3).length());
      this.mat.depthTest = FX.uHarDybde.value < 0.5;
    };
    this.object.add(this.mesh);
  }
  get antall() { return this.naa; }

  private lagPunkter() {
    const p = this.p, n = this.punkt.length / 3, r = this.r, bunn = this.profil.bunn;
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2;
      let x = 0, y = bunn, z = 0;
      if (p.kilde === 'elektrode') { x = p.x + Math.cos(a) * p.kildeR; z = p.z + Math.sin(a) * p.kildeR; const h = r(); y = p.y0 + h * (Math.min(p.y1, p.overflate) - p.y0); x += p.dx * h; z += p.dz * h; }
      else if (p.kilde === 'bulk') { const yy = bunn + r() * (p.overflate - bunn) * 0.9, R = Math.sqrt(r()) * this.profil.radius(yy) * 0.9; x = Math.cos(a) * R; z = Math.sin(a) * R; y = yy; }
      else {
        const Rb = p.kilde === 'koking' ? this.profil.radius(bunn + 0.004) * 0.85 : p.kildeR, R = Math.sqrt(r()) * Rb;
        x = p.x + Math.cos(a) * R; z = p.z + Math.sin(a) * R;
        // haugen er høyest i midten, og bunnen er rund i kolber og reagensrør
        y = bunn + (p.kilde === 'faststoff' ? (1 - R / Math.max(Rb, 1e-4)) * Rb * 0.35 : 0);
        for (let k = 0; k < 12 && Math.hypot(x, z) > this.profil.radius(y) * 0.96; k++) y += 0.0012;
      }
      this.punkt[i * 3] = x; this.punkt[i * 3 + 1] = y; this.punkt[i * 3 + 2] = z;
    }
  }
  private fod(tVokse: number) {
    for (let k = 0; k < 12; k++) {
      const i = this.neste; this.neste = (this.neste + 1) % this.N;
      if (this.fase[i] !== Fase.ledig) continue;
      const p = this.p, r = this.r, b = i * 11, X = this.x;
      // ved koking er noen få steder mye mer aktive enn andre
      const s = Math.floor((p.kilde === 'koking' ? Math.pow(r(), 2.4) : p.kilde === 'bulk' ? r() : Math.pow(r(), 1.4)) * 48) * 3;
      if (p.kilde === 'bulk') { const yy = this.profil.bunn + r() * (p.overflate - this.profil.bunn) * 0.92, a = r() * 6.283, R = Math.sqrt(r()) * this.profil.radius(yy) * 0.92; X[b] = Math.cos(a) * R; X[b + 1] = yy; X[b + 2] = Math.sin(a) * R; }
      else { X[b] = this.punkt[s]; X[b + 1] = this.punkt[s + 1]; X[b + 2] = this.punkt[s + 2]; }
      if (X[b + 1] > p.overflate - 0.0005) return;
      X[b + 3] = X[b + 4] = X[b + 5] = 0;
      const spred = p.kilde === 'koking' ? 0.45 + 1.3 * r() * r() * 1.6 : 0.65 + 0.75 * r() * (0.4 + r());
      X[b + 7] = (p.mm / 2000) * spred; X[b + 6] = X[b + 7] * 0.15; X[b + 8] = 0; X[b + 9] = tVokse * (0.6 + 0.8 * r()); X[b + 10] = r();
      this.fase[i] = Fase.vokser; return;
    }
  }
  /** Legg inn én ferdig boble, f.eks. luft som bølger og stråler river med seg ned. vy: fart ned, m/s. */
  tilsett(x: number, y: number, z: number, mm: number, vy = 0) {
    for (let k = 0; k < 20; k++) {
      const i = this.neste; this.neste = (this.neste + 1) % this.N; if (this.fase[i] !== Fase.ledig) continue;
      const b = i * 11; this.x.set([x, y, z, 0, -vy, 0, mm / 2000, mm / 2000, 0, 0, this.r()], b); this.fase[i] = Fase.stiger; return;
    }
  }
  update(dt: number, params?: Partial<BobleParams>) {
    const p = Object.assign(this.p, params), X = this.x, P = this.profil, r = this.r, u = this.mat.uniforms;
    const nk = p.kilde + p.x.toFixed(4) + p.z.toFixed(4) + p.kildeR.toFixed(4) + (p.kilde === 'elektrode' ? p.y1.toFixed(3) + p.dx.toFixed(3) + p.dz.toFixed(3) : '');
    if (nk !== this.punktKilde) { this.punktKilde = nk; this.lagPunkter(); }
    this.t += dt; this.sprukket = 0;
    const vb = Math.PI / 6 * p.mm ** 3 * 1.35e-3; // mL per boble
    // Levetiden er kort, men antallet har et tak: ved kraftig brusing blir boblene større i stedet.
    const perS = Math.min(p.rate / vb, this.N * 2.6), tV = klem(30 / Math.max(perS, 0.01), 0.02, 1.6);
    if (p.rate > 0) {
      this.fodRest += perS * dt; let n = Math.floor(this.fodRest); this.fodRest -= n; n = Math.min(n, 400);
      while (n-- > 0) this.fod(tV);
    }
    const steg = Math.max(1, Math.ceil(dt / 0.012)), h = dt / steg;
    for (let s = 0; s < steg; s++) {
      for (let i = 0; i < this.N; i++) {
        const f = this.fase[i]; if (f < 0) continue;
        const b = i * 11; X[b + 8] += h;
        if (f === Fase.vokser) {
          const q = klem(X[b + 8] / X[b + 9]); X[b + 6] = X[b + 7] * (0.15 + 0.85 * Math.cbrt(q));
          if (q >= 1) { this.fase[i] = Fase.stiger; X[b + 8] = 0; }
          continue;
        }
        const rad = X[b + 6], d = rad * 2000; // mm
        if (f === Fase.stiger) {
          // stigefart etter målte kurver: ~5 cm/s ved 0,5 mm, ~23 cm/s fra 1,5 mm og opp
          const vt = (0.245 * (1 - Math.exp(-Math.pow(d / 0.95, 1.55))) * (d > 5 ? 1 + (d - 5) * 0.03 : 1)) / Math.max(1, Math.pow(p.visk, d < 1 ? 0.9 : 0.35));
          X[b + 4] += (vt - X[b + 4]) * (1 - Math.exp(-h / 0.035));
          const sl = klem((d - 0.9) * 0.6) * 0.32 * X[b + 4], w = 34 / Math.max(1, Math.sqrt(d * 0.6)), fi = X[b + 10] * 40 + X[b + 8] * w;
          const uro = klem(p.rate * 0.12, 0.02, 1) * 0.05;
          X[b + 3] += (r() - 0.5) * uro * 0.9; X[b + 5] += (r() - 0.5) * uro * 0.9;
          const ro = Math.exp(-h / 0.12); X[b + 3] *= ro; X[b + 5] *= ro;
          X[b] += (X[b + 3] + Math.cos(fi) * sl) * h; X[b + 2] += (X[b + 5] + Math.sin(fi * (X[b + 10] > 0.5 ? 1 : 0.13)) * sl) * h; X[b + 1] += X[b + 4] * h;
          // gass diffunderer inn underveis; dampbobler i kokende vann vokser kraftig
          X[b + 6] *= 1 + h * (p.kilde === 'koking' ? 2.6 : 0.55);
          if (this.strom) { this.strom(X[b], X[b + 1], X[b + 2], this.str); X[b] += this.str.x * h; X[b + 2] += this.str.z * h; }
          const R = P.radius(X[b + 1]) - X[b + 6] * 1.02, l = Math.hypot(X[b], X[b + 2]);
          if (l > R && l > 1e-6) { const k = Math.max(0, R) / l; X[b] *= k; X[b + 2] *= k; }
          if (X[b + 1] > (this.flate ? this.flate(X[b], X[b + 2]) : p.overflate) - X[b + 6] * 0.35) {
            this.fase[i] = Fase.overflate; X[b + 8] = 0; X[b + 3] = X[b + 5] = 0;
            X[b + 9] = (p.kilde === 'koking' ? 0.03 + 0.10 * r() : (0.12 + 0.9 * r() * r()) * (d < 2 ? 1.4 : 1)) * (1 + p.skumming * 14);
            this.uro += X[b + 6] * X[b + 6] * 900; this.vedOverflate?.(X[b], X[b + 2], X[b + 6]);
          }
        } else {
          if (X[b + 8] > X[b + 9]) { this.fase[i] = Fase.ledig; this.sprukket++; continue; }
          X[b + 1] += ((this.flate ? this.flate(X[b], X[b + 2]) : p.overflate) + rad * 0.18 - X[b + 1]) * Math.min(1, h * (this.flate ? 90 : 40)); if (this.strom) { this.strom(X[b], X[b + 1], X[b + 2], this.str); X[b] += this.str.x * h; X[b + 2] += this.str.z * h; }
          // menisken trekker boblene mot glasset, og de pakker seg mot hverandre
          const l = Math.hypot(X[b], X[b + 2]), R = P.radius(p.overflate) - rad;
          const v = 0.006 + 0.02 * mykere(l / Math.max(R, 1e-4)); if (l > 1e-5 && l < R) { X[b] += (X[b] / l) * v * h; X[b + 2] += (X[b + 2] / l) * v * h; }
          for (let j = i + 1, m = 0; j < this.N && m < 60; j++) {
            if (this.fase[j] !== Fase.overflate) continue; m++;
            const c = j * 11, dx = X[b] - X[c], dz = X[b + 2] - X[c + 2], mi = (rad + X[c + 6]) * 0.94, dd = dx * dx + dz * dz;
            if (dd < mi * mi && dd > 1e-12) { const D = Math.sqrt(dd), k = ((mi - D) / D) * 0.25; X[b] += dx * k; X[b + 2] += dz * k; X[c] -= dx * k; X[c + 2] -= dz * k; }
          }
          const l2 = Math.hypot(X[b], X[b + 2]); if (l2 > R && l2 > 1e-6) { const k = Math.max(R, 0) / l2; X[b] *= k; X[b + 2] *= k; }
        }
      }
    }
    this.uro = klem(this.uro * Math.exp(-dt / 0.15));
    let n = 0; const A = this.aPos.array as Float32Array, I = this.aInfo.array as Float32Array;
    // bakfra og fram er ikke nødvendig: boblene er nesten gjennomsiktige i midten
    for (let i = 0; i < this.N; i++) {
      const f = this.fase[i]; if (f < 0) continue; const b = i * 11, d = X[b + 6] * 2000;
      A[n * 4] = X[b]; A[n * 4 + 1] = X[b + 1] + (f === Fase.vokser ? X[b + 6] * 0.8 : 0); A[n * 4 + 2] = X[b + 2]; A[n * 4 + 3] = X[b + 6];
      I[n * 4] = f; I[n * 4 + 1] = f === Fase.stiger ? 1 + klem((d - 1) * 0.16, 0, 0.55) : f === Fase.overflate ? 1.1 + klem((d - 2) * 0.22, 0, 1.1) : 1; I[n * 4 + 2] = X[b + 10] + X[b + 8] * 0.55; I[n * 4 + 3] = f === Fase.overflate ? klem((X[b + 9] - X[b + 8]) * 30) : 1;
      n++;
    }
    this.naa = n; this.geo.instanceCount = n; this.mesh.visible = n > 0;
    this.aPos.clearUpdateRanges(); this.aPos.addUpdateRange(0, n * 4); this.aPos.needsUpdate = true;
    this.aInfo.clearUpdateRanges(); this.aInfo.addUpdateRange(0, n * 4); this.aInfo.needsUpdate = true;
    (u.uSigma.value as Vector3).set(p.sigma[0], p.sigma[1], p.sigma[2]); u.uTurb.value = p.turbiditet; u.uN.value = Math.max(1.0001, p.n); u.uLinse.value = p.n > 1.01 && !this.o.tett ? 1 : 0;
  }
  private fodRest = 0;
  dispose() { this.geo.dispose(); this.mat.dispose(); }
}
const mykere = (x: number) => x * x * x;
