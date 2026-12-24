/** Væske i bevegelse utenfor glasset: stråle, dråper, ringer på overflaten, søl. Og pulver som drysser. */
import {
  BufferAttribute, BufferGeometry, CircleGeometry, Color, DoubleSide, DynamicDrawUsage, IcosahedronGeometry, InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh, Matrix4, Mesh,
  MeshStandardMaterial, PlaneGeometry, Quaternion, ShaderMaterial, Sphere, SphereGeometry, Vector2, Vector3, Vector4,
} from 'three';
import { FX, FX_LAG, FX_ORDEN, fxUniforms, mot, rgb, settBlanding, slump, v3, type Effekt, type Rgb } from './felles.ts';
import { FELLES } from './glsl.ts';

const G = 9.81;

/** Optikken i en liten væskekropp: speiling, omvendt bilde av bakgrunnen, farge etter tykkelse, grums. */
export const KROPP = /* glsl */ `
uniform vec3 uSigma,uSpredF; uniform float uTurb; uniform vec3 uLysR; uniform mat4 projectionMatrix;
vec3 lysOgGrums(vec3 bak, vec3 N, vec3 V, float cm){
  float c=clamp(dot(N,V),0.,1.), F=fresnel(c,1.333);
  vec3 tr=exp(-uSigma*cm), lys=miljo(vec3(0.,1.,0.),6.)*.6+miljo(normalize(N+vec3(0.,.3,0.)),6.)*.5;
  vec3 k=mix(bak*tr,uSpredF*lys*mix(vec3(1.),tr,.5),1.-exp(-uTurb*cm));
  return k*(1.-F)+miljo(reflect(-V,N),.5)*F+pow(max(dot(N,normalize(V+uLysR)),0.),420.)*vec3(5.);
}
/* Rommet i en retning: det som står på skjermen der, ellers miljøkartet */
vec3 rommet(vec3 d){
  vec3 m=miljo(d,1.5); if(uHarFarge<.5) return m;
  vec4 q=projectionMatrix*vec4(mat3(viewMatrix)*d,0.); if(q.w<=.05) return m;
  vec2 uv=q.xy/q.w*.5+.5, k=min(uv,1.-uv); return mix(m,texture2D(uFarge,clamp(uv,.002,.998)).rgb,smoothstep(0.,.12,min(k.x,k.y)));
}
/* En vannsylinder (akse A) eller en dråpe (A = 0) er en sterk linse: strålen brytes inn og ut igjen, og rommet står på hodet.
   r er radius i cm */
vec3 vaeskelinse(vec3 N, vec3 V, vec3 A, float r){
  vec3 T=refract(-V,N,1./1.333), q=T-dot(T,A)*A; float L=clamp(-2.*dot(N,q)/max(dot(q,q),1e-3),0.,3.);
  vec3 n=normalize(N+q*L), ut=refract(T,-n,1.333); if(dot(ut,ut)<.1) ut=reflect(T,-n);
  return lysOgGrums(rommet(ut),N,V,r*L+.01);
}
vec3 vaeskekropp(vec3 N, vec3 V, float cm, vec2 frag, float bryt, mat3 tilSyn){
  float c=clamp(dot(N,V),0.,1.);
  vec3 T=refract(-V,N,1./1.333), bak=miljo(T,2.);
  if(uHarFarge>.5){
    vec3 n=tilSyn*N; vec2 uv=(frag-n.xy*bryt)/uOppl;
    vec3 skjerm=texture2D(uFarge,clamp(uv,.002,.998)).rgb;
    bak=mix(skjerm,miljo(T,3.),smoothstep(.45,.05,c)*.6);
  }
  return lysOgGrums(bak,N,V,cm);
}`;
export const kroppUniforms = () => ({ uSigma: { value: v3() }, uSpredF: { value: v3(0.9, 0.9, 0.9) }, uTurb: { value: 0 }, uLysR: { value: v3(-0.6, 0.75, 0.45).normalize() } });

export interface Vaeskefarge { /** Absorpsjon per cm (LiquidLayerVisual.sigma) */ sigma: Rgb; turbiditet: number; spredfarge: Rgb }
const settFarge = (u: Record<string, { value: any }>, p: Vaeskefarge) => {
  (u.uSigma.value as Vector3).set(p.sigma[0], p.sigma[1], p.sigma[2]); u.uTurb.value = p.turbiditet; rgb(p.spredfarge, u.uSpredF.value);
};

// ================================================================ stråle

export interface StraaleParams extends Vaeskefarge {
  /** mL/s. 0 = strålen slipper og halen faller. */ rate: number;
  /** Tut og treffpunkt i samme rom som `object` sin forelder (vanligvis verden), meter. */
  fraX: number; fraY: number; fraZ: number; tilX: number; tilY: number; tilZ: number;
  visk: number;
  /** Væska renner langs noe, som en glasstav eller en glassvegg, med denne farten i m/s. Utelatt eller 0: den faller fritt. */ langs?: number;
}
export class Straale implements Effekt<StraaleParams> {
  readonly object: Mesh<BufferGeometry, ShaderMaterial>;
  readonly p: StraaleParams = { rate: 0, fraX: 0, fraY: 0.2, fraZ: 0, tilX: 0.03, tilY: 0, tilZ: 0, visk: 1, sigma: [0.004, 0.0012, 0.0006], turbiditet: 0, spredfarge: [0.9, 0.9, 0.9] };
  /** Falltiden fra tut til mål, s. */
  falltid = 0.2;
  private hode = -1; private hale = 9; private t = 0; private r = 0; private v0 = 0.2;
  constructor() {
    const L = 96, K = 28, pos = new Float32Array((L + 1) * (K + 1) * 3), ix: number[] = [];
    for (let i = 0; i <= L; i++) for (let j = 0; j <= K; j++) pos.set([i / L, (j / K) * Math.PI * 2, 0], (i * (K + 1) + j) * 3);
    for (let i = 0; i < L; i++) for (let j = 0; j < K; j++) { const a = i * (K + 1) + j, b = a + K + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(pos, 3)); g.setIndex(ix); g.boundingSphere = new Sphere();
    const u = fxUniforms({ ...kroppUniforms(), uP0: { value: v3() }, uV0: { value: v3() }, uTau: { value: new Vector2() }, uTid: { value: 0 }, uQ: { value: 1e-6 }, uFall: { value: 0.2 }, uVisk: { value: 1 }, uLangs: { value: 0 } });
    const m = new ShaderMaterial({
      transparent: true, depthWrite: true, side: DoubleSide, uniforms: u,
      vertexShader: /* glsl */ `
uniform vec3 uP0,uV0; uniform vec2 uTau; uniform float uTid,uQ,uFall,uVisk,uLangs;
varying vec3 vN,vW,vA; varying float vR,vTau;
void main(){
  /* begynner litt inne i tuten */
  float t0=uTau.x>.001?uTau.x:-.014, tau=mix(t0,uTau.y,position.x), an=position.y;
  float gr=1.-uLangs; vec3 P=uP0+uV0*tau-vec3(0.,4.905*gr*tau*tau,0.), v=uV0-vec3(0.,9.81*gr*tau,0.);
  float sp=length(v); vec3 T=v/sp;
  vec3 S=normalize(cross(T,abs(T.y)>.999&&length(uV0.xz)<1e-3?vec3(1.,0.,0.):vec3(uV0.x+1e-5,0.,uV0.z))), B=cross(T,S);
  /* kontinuitet: raskere væske gir tynnere stråle. Forstyrrelser følger væsken og vokser nedover */
  float R=sqrt(uQ/(3.14159*sp)), f=uTid-tau;
  float vokst=smoothstep(.03,.30,tau)*(.05+.20*smoothstep(.0022,.0008,R))/sqrt(uVisk);
  float b=sin(f*61.+1.3)*.5+sin(f*97.)*.3+sin(f*163.+.7)*.2;
  R*=1.+b*mix(vokst,.07,uLangs);
  /* bred og flat over tuten, og rundere og smalere hele veien ned */
  float fl=mix(.38*exp(-max(tau,0.)/.045),.22,uLangs); /* langs en stav eller en vegg ligger den som en flat stripe */
  float ax=1.+fl, by=1./(1.+fl);
  float e0=clamp((tau-t0)/.012,0.,1.), e1=clamp((uTau.y-tau)/.010,0.,1.);
  float ende=sqrt(1.-(1.-e0)*(1.-e0))*(uTau.y<uFall-.001?sqrt(1.-(1.-e1)*(1.-e1)):1.);
  R*=ende;
  P+=(S*sin(f*23.)+B*sin(f*17.+2.))*.00055*gr*smoothstep(.05,.35,tau);
  /* ligger oppå tuten, og faller så fritt */
  P+=B*(B.y<0.?-1.:1.)*by*R*.8*gr*exp(-max(tau,0.)/.03);
  vec3 o=S*cos(an)*ax+B*sin(an)*by;
  vec4 w=modelMatrix*vec4(P+o*R,1.);
  vN=normalize(mat3(modelMatrix)*(S*cos(an)/ax+B*sin(an)/by)); vA=T; vW=w.xyz; vR=R*100.; vTau=tau;
  gl_Position=projectionMatrix*viewMatrix*w;
}`,
      fragmentShader: /* glsl */ `${FELLES}${KROPP}
varying vec3 vN,vW,vA; varying float vR,vTau;
void main(){
  vec3 V=normalize(cameraPosition-vW), N=normalize(vN);
  if(uHarDybde>.5&&1./gl_FragCoord.w>sceneZ(gl_FragCoord.xy)+.0005) discard;
  N=normalize(N+V*max(0.,.02-dot(N,V))); /* ikke discard: da følger kanten nettet, og den blir jevnet ut */
  /* små krusninger på overflaten */
  N=normalize(N+stoy3(vW*vec3(60.,22.,60.)+vec3(0.,vTau*7.,0.))*.10);
  gl_FragColor=vec4(vaeskelinse(N,V,normalize(vA),vR),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    });
    this.object = new Mesh(g, m); this.object.frustumCulled = false; this.object.layers.set(FX_LAG.effekt); this.object.renderOrder = FX_ORDEN.utenfor; this.object.userData.bakGlass = true; // dybdetesten må være på: uten den skrives ikke dybden heller, og glasset foran finner ikke strålen
  }
  /** Sann når strålen (eller halen) treffer målet nå. */
  get treffer() { return this.hode >= this.falltid && this.hale < this.falltid; }
  /** Fart i treffpunktet, m/s. */
  get fart() { return this.p.langs ? 0.4 * this.p.langs : Math.abs(this.object.material.uniforms.uV0.value.y - G * this.falltid); }
  /**
   * Farten over kanten følger mengden: v³ = g·Q/b for en tut med bredde b (12 mm), og litt til på vei utfor den. Mer væske gir både
   * raskere og tykkere stråle. Når det slutter å renne, holder det siste farten sin.
   */
  utlop(rate: number, dt: number): number { if (rate > 0.01) { const v = Math.min(0.55, 1.25 * Math.cbrt((G * Math.max(0.15, rate) * 1e-6) / 0.012)); this.v0 = this.hode < 0 ? v : mot(this.v0, v, dt, 0.08); } return this.v0; }
  update(dt: number, params?: Partial<StraaleParams>) {
    const p = Object.assign(this.p, params), u = this.object.material.uniforms;
    this.t += dt;
    const fall = Math.max(0.002, p.fraY - p.tilY), vc = this.v0, tid = (v: number) => (v + Math.sqrt(v * v + 2 * G * fall)) / G;
    let vy = -0.1; for (let i = 0; i < 2; i++) { const h = Math.hypot(p.tilX - p.fraX, p.tilZ - p.fraZ) / tid(vy); vy = -Math.sqrt(Math.max(0.005, vc * vc - h * h)); }
    const L = p.langs ?? 0, T = L > 0 ? Math.max(0.004, Math.hypot(p.tilX - p.fraX, fall, p.tilZ - p.fraZ)) / L : tid(vy); if (L > 0) vy = -fall / T; u.uLangs.value = L > 0 ? 1 : 0;
    this.falltid = T;
    (u.uP0.value as Vector3).set(p.fraX, p.fraY, p.fraZ); (u.uV0.value as Vector3).set((p.tilX - p.fraX) / T, vy, (p.tilZ - p.fraZ) / T);
    if (p.rate > 0.01) { if (this.hale > 0) { this.hode = 0; this.hale = 0; } this.hode += dt; this.r = mot(this.r, p.rate, dt, 0.08); }
    else if (this.hode >= 0) { this.hode += dt; this.hale += dt; this.r = mot(this.r, this.r * 0.4, dt, 0.15); }
    if (this.hale > T) { this.hode = -1; this.hale = 9; this.r = 0; }
    const pa = this.object.visible = this.hode > 0 && this.hale < T;
    if (!pa) return;
    const kule = this.object.geometry.boundingSphere!; kule.center.set((p.fraX + p.tilX) / 2, (p.fraY + p.tilY) / 2, (p.fraZ + p.tilZ) / 2); kule.radius = 0.5 * Math.hypot(p.fraX - p.tilX, fall, p.fraZ - p.tilZ) + 0.004;
    u.uTau.value.set(Math.max(0, this.hale), Math.min(T, this.hode)); u.uTid.value = this.t; u.uQ.value = Math.max(0.15, this.r) * 1e-6; u.uFall.value = T; u.uVisk.value = p.visk; settFarge(u, p);
  }
  dispose() { this.object.geometry.dispose(); this.object.material.dispose(); }
}

// ================================================================ dråper

export interface DraapeParams extends Vaeskefarge {
  /** Dråper per sekund fra spissen. */ takt: number;
  /** Dråpestørrelse mL (0,05 = vanlig byrettedråpe). */ mL: number;
  x: number; y: number; z: number;
  /** Høyden dråpen treffer. */ maalY: number;
}
export class Draaper implements Effekt<DraapeParams> {
  readonly object: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  readonly p: DraapeParams = { takt: 0, mL: 0.05, x: 0, y: 0.2, z: 0, maalY: 0.05, sigma: [0.004, 0.0012, 0.0006], turbiditet: 0, spredfarge: [0.9, 0.9, 0.9] };
  vedTreff: ((x: number, y: number, z: number, mL: number) => void) | null = null;
  /** Egen treffsjekk per dråpe (samme rom som posisjonen). true: dråpen er borte. */
  kollisjon: ((x: number, y: number, z: number, r: number, vy: number) => boolean) | null = null;
  private readonly N = 40; private readonly d = new Float32Array(40 * 8).fill(0); // x y z vx vy vz r alder(-1 = ledig)
  private readonly a: InstancedBufferAttribute; private readonly b: InstancedBufferAttribute; private heng = 0; private r = slump(5);
  constructor() {
    const s = new SphereGeometry(1, 22, 16), g = new InstancedBufferGeometry(); g.index = s.index; g.setAttribute('position', s.attributes.position);
    this.a = new InstancedBufferAttribute(new Float32Array((this.N + 1) * 4), 4).setUsage(DynamicDrawUsage); this.b = new InstancedBufferAttribute(new Float32Array((this.N + 1) * 2), 2).setUsage(DynamicDrawUsage);
    g.setAttribute('aP', this.a); g.setAttribute('aF', this.b); g.instanceCount = 0; g.boundingSphere = new Sphere();
    for (let i = 0; i < this.N; i++) this.d[i * 8 + 7] = -1;
    const u = fxUniforms({ ...kroppUniforms() });
    const m = new ShaderMaterial({
      transparent: true, uniforms: u,
      vertexShader: /* glsl */ `
attribute vec4 aP; attribute vec2 aF; varying vec3 vN,vW; varying float vR;
/* aF.x: 0 = fritt fall, ellers hengende dråpe med hals (0..1 før den slipper). aF.y: svingning */
vec3 form(vec3 p){
  if(aF.x>0.){
    float t=p.y*.5+.5, k=aF.x;
    float smal=mix(1.,.30+.70*pow(1.-t,.55)+.12*k,k*.95);
    return vec3(p.x*smal,(p.y-1.)*(1.+.42*k*t)+.0,p.z*smal);
  }
  return vec3(p.x*(1.-aF.y*.5),p.y*(1.+aF.y),p.z*(1.-aF.y*.5));
}
void main(){
  vec3 p=form(position), t1=normalize(abs(position.y)<.99?cross(position,vec3(0.,1.,0.)):vec3(1.,0.,0.)), t2=cross(t1,position);
  vec3 a=form(normalize(position+t1*.02))-p, b=form(normalize(position+t2*.02))-p, n=normalize(cross(b,a)); if(dot(n,position)<0.) n=-n;
  vec4 w=modelMatrix*vec4(aP.xyz+p*aP.w,1.); vN=normalize(mat3(modelMatrix)*n); vW=w.xyz; vR=aP.w*100.;
  gl_Position=projectionMatrix*viewMatrix*w;
}`,
      fragmentShader: /* glsl */ `${FELLES}${KROPP}
varying vec3 vN,vW; varying float vR;
void main(){ vec3 V=normalize(cameraPosition-vW), N=normalize(vN);
  if(uHarDybde>.5&&1./gl_FragCoord.w>sceneZ(gl_FragCoord.xy)+.0005) discard;
  gl_FragColor=vec4(vaeskelinse(N,V,vec3(0.),vR),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    });
    this.object = new Mesh(g, m); this.object.frustumCulled = false; this.object.layers.set(FX_LAG.effekt); this.object.renderOrder = FX_ORDEN.utenfor; this.object.userData.bakGlass = true; // dybdetesten må være på: uten den skrives ikke dybden heller, og glasset foran finner ikke strålen
  }
  /** Slipp en enkelt dråpe (eller et sprut med startfart). */
  slipp(x: number, y: number, z: number, mL = 0.05, vx = 0, vy = 0, vz = 0) {
    for (let i = 0; i < this.N; i++) if (this.d[i * 8 + 7] < 0) { this.d.set([x, y, z, vx, vy, vz, Math.cbrt((mL * 1e-6 * 3) / (4 * Math.PI)), 0], i * 8); return; }
  }
  /** Lite kronesprut der noe treffer overflaten. */
  sprut(x: number, y: number, z: number, n = 5, fart = 0.45) {
    for (let i = 0; i < n; i++) { const a = this.r() * 6.283, f = fart * (0.5 + this.r()); this.slipp(x, y + 0.001, z, 0.0004 + 0.0022 * this.r(), Math.cos(a) * f * 0.35, f, Math.sin(a) * f * 0.35); }
  }
  update(dt: number, params?: Partial<DraapeParams>) {
    const p = Object.assign(this.p, params), D = this.d, A = this.a.array as Float32Array, B = this.b.array as Float32Array;
    if (p.takt > 0) { this.heng += dt * p.takt; while (this.heng >= 1) { this.heng -= 1; this.slipp(p.x, p.y - 0.0042 * Math.cbrt(p.mL / 0.05), p.z, p.mL); } }
    let n = 0;
    for (let i = 0; i < this.N; i++) {
      const o = i * 8; if (D[o + 7] < 0) continue;
      D[o + 7] += dt; D[o] += D[o + 3] * dt; D[o + 1] += D[o + 4] * dt - 0.5 * G * dt * dt; D[o + 2] += D[o + 5] * dt; D[o + 4] -= G * dt;
      if (this.kollisjon?.(D[o], D[o + 1], D[o + 2], D[o + 6], D[o + 4])) { D[o + 7] = -1; continue; }
      if (D[o + 1] - D[o + 6] < p.maalY && D[o + 4] < 0) { const r = D[o + 6]; D[o + 7] = -1; this.vedTreff?.(D[o], p.maalY, D[o + 2], (4 / 3) * Math.PI * r ** 3 * 1e6); continue; }
      A.set([D[o], D[o + 1], D[o + 2], D[o + 6]], n * 4); B[n * 2] = 0; B[n * 2 + 1] = 0.16 * Math.exp(-D[o + 7] * 9) * Math.cos(D[o + 7] * 190); n++;
    }
    if (this.heng > 0.02 && p.takt > 0) {
      const r = Math.cbrt((p.mL * this.heng * 1e-6 * 3) / (4 * Math.PI));
      A.set([p.x, p.y + 0.0004, p.z, r], n * 4); B[n * 2] = Math.max(0.03, this.heng ** 3); B[n * 2 + 1] = 0; n++;
    }
    const kule = this.object.geometry.boundingSphere!; kule.center.set(p.x, (p.y + p.maalY) / 2, p.z); kule.radius = Math.abs(p.y - p.maalY) / 2 + 0.006;
    this.object.geometry.instanceCount = n; this.object.visible = n > 0; this.a.needsUpdate = this.b.needsUpdate = true; settFarge(this.object.material.uniforms, p);
  }
  dispose() { this.object.geometry.dispose(); this.object.material.dispose(); }
}

// ================================================================ ringer på overflaten

/** Bølgeringer etter dråper og stråler. Legges som en tynn skive i væskeoverflaten og endrer bare speilingen. */
export class Ringer implements Effekt<{ radius: number; y: number; uro: number }> {
  readonly object: Mesh<CircleGeometry, ShaderMaterial>;
  readonly p = { radius: 0.03, y: 0.05, uro: 0 };
  /** (x, z, alder s, amplitude). Kan også leses av væskeskyggeren. */
  readonly treffliste = Array.from({ length: 8 }, () => new Vector4(0, 0, 99, 0));
  private i = 0; private t = 0;
  constructor() {
    const u = fxUniforms({ uT: { value: this.treffliste }, uR: { value: 0.03 }, uUro: { value: 0 }, uTid: { value: 0 } });
    const m = new ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: u,
      vertexShader: 'varying vec3 vW; varying vec2 vP; uniform float uR; void main(){ vP=vec2(position.x,-position.y)*uR; vec4 w=modelMatrix*vec4(vP.x,0.,vP.y,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: /* glsl */ `${FELLES}
uniform vec4 uT[8]; uniform float uR,uUro,uTid; varying vec3 vW; varying vec2 vP;
void main(){
  if(uHarDybde>.5&&1./gl_FragCoord.w>sceneZ(gl_FragCoord.xy)+.0005) discard;
  vec2 s=vec2(0.);
  for(int i=0;i<8;i++){
    float t=uT[i].z; if(t>2.5) continue;
    /* kapillarbølger: korte foran, lengre bak, ca. 25 cm/s. Tatt med ett speilbilde fra veggen */
    for(int k=0;k<2;k++){
      vec2 c=uT[i].xy; if(k==1){ float l=length(c); vec2 e=l>1e-4?c/l:vec2(1.,0.); c=e*(2.*uR-l)*(dot(vP,e)>0.?1.:-1.); }
      vec2 d=vP-c; float r=length(d), f=.25*t, x=r-f;
      float kk=mix(620.,1500.,smoothstep(-.02,.004,x));
      float a=uT[i].w*exp(-t*2.6)*exp(-x*x/(.00002+.00006*t))*(k==1?.45:1.)*smoothstep(0.,.03,t);
      s+=d/max(r,1e-4)*cos(x*kk)*a;
    }
  }
  if(uUro>.001){ vec3 q=vec3(vP*28.,uTid*1.7); s+=(stoy3(q).xy+.7*stoy3(q*2.3+.4).xy)*uUro*.42; }
  float m=dot(s,s); if(m<1e-6) discard;
  vec3 V=normalize(cameraPosition-vW), N=normalize(vec3(-s.x,1.,-s.y));
  vec3 a=miljo(reflect(-V,N),.6)*fresnel(max(dot(N,V),0.),1.333), b=miljo(reflect(-V,vec3(0.,1.,0.)),.6)*fresnel(max(V.y,0.),1.333);
  vec3 d=a-b; d+=.10*(s.x*V.x+s.y*V.z);
  gl_FragColor=vec4(max(d,0.),clamp(-dot(d,vec3(.8)),0.,.45))*smoothstep(uR,uR*.96,length(vP));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    });
    settBlanding(m, 'legg-til');
    this.object = new Mesh(new CircleGeometry(1, 48), m); this.object.frustumCulled = false; this.object.layers.set(FX_LAG.effekt); this.object.renderOrder = FX_ORDEN.overflate;
    m.side = 2; this.object.onBeforeRender = () => { m.depthTest = FX.uHarDybde.value < 0.5; };
  }
  treff(x: number, z: number, styrke = 1) { const v = this.treffliste[this.i]; this.i = (this.i + 1) % 8; v.set(x, z, 0, styrke * 0.13); }
  update(dt: number, params?: Partial<{ radius: number; y: number; uro: number }>) {
    const p = Object.assign(this.p, params), u = this.object.material.uniforms; this.t += dt;
    let pa = p.uro > 0.001; for (const v of this.treffliste) { v.z += dt; if (v.z < 2.5) pa = true; }
    this.object.visible = pa; this.object.position.y = p.y; u.uR.value = p.radius; u.uUro.value = p.uro; u.uTid.value = this.t;
  }
  dispose() { this.object.geometry.dispose(); this.object.material.dispose(); }
}

// ================================================================ søl

export interface SoelParams extends Vaeskefarge { mL: number }
/** Blank dam på benken. Origo i midten, y = 0 er benkeflaten. */
export class Soel implements Effekt<SoelParams> {
  readonly object: Mesh<PlaneGeometry, ShaderMaterial>;
  readonly p: SoelParams = { mL: 5, sigma: [0.004, 0.0012, 0.0006], turbiditet: 0, spredfarge: [0.9, 0.9, 0.9] };
  private R = 0;
  constructor(fro = 1) {
    const r = slump(fro), g = new PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2);
    const u = fxUniforms({ ...kroppUniforms(), uR: { value: 0 }, uFro: { value: v3(r() * 7, r() * 7, r() * 7) }, uH: { value: 0.0024 }, uPx: { value: 600 }, uMaks: { value: 0.1 } });
    const m = new ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: u,
      vertexShader: 'varying vec3 vW; varying vec2 vP; uniform float uMaks; void main(){ vP=position.xz*uMaks*2.; vec4 w=modelMatrix*vec4(vP.x,.0004,vP.y,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: /* glsl */ `${FELLES}${KROPP}
uniform float uR,uH,uPx; uniform vec3 uFro; varying vec3 vW; varying vec2 vP;
/* avstand inn fra kanten (m), med ujevn kontur og noen løse dråper rundt */
float inn(vec2 p){
  float r=length(p); vec2 e=p/max(r,1e-5);
  float k=1.+.20*stoy1(vec3(e*.19,0.)+uFro)+.12*stoy1(vec3(e*.52,.3)+uFro)+.018*stoy1(vec3(p*16.,.7)+uFro);
  float d=uR*k-r;
  for(int i=0;i<4;i++){ float a=uFro.x*3.+float(i)*2.4+sin(float(i)*7.+uFro.y); vec2 c=vec2(cos(a),sin(a))*uR*(1.22+.16*float(i&1)); float rr=uR*(.05+.05*fract(uFro.z*float(i+3))); d=max(d,rr-length(p-c)); }
  return d;
}
float hoyde(vec2 p){ float d=inn(p); return d<=0.?0.:uH*(1.-exp(-d/.0017)); }
void main(){
  float d=inn(vP); if(d<=0.) discard;
  if(uHarDybde>.5&&1./gl_FragCoord.w>sceneZ(gl_FragCoord.xy)+.001) discard;
  float e=.00035, h=hoyde(vP); vec2 g=vec2(hoyde(vP+vec2(e,0.))-hoyde(vP-vec2(e,0.)),hoyde(vP+vec2(0.,e))-hoyde(vP-vec2(0.,e)))/(2.*e);
  vec3 N=normalize(vec3(-g.x,1.,-g.y)), V=normalize(cameraPosition-vW);
  float cm=h*100.*(1.+1./max(V.y,.25));
  vec3 k=vaeskekropp(N,V,cm,gl_FragCoord.xy,h*uPx*.9*gl_FragCoord.w,mat3(viewMatrix));
  float kant=smoothstep(0.,max(fwidth(d)*1.2,.00015),d);
  /* lyset samles i en lys rand på den siden som vender fra vinduet */
  k*=1.+.35*smoothstep(.15,.7,length(g))*max(dot(normalize(g+1e-5),normalize(uLysR.xz)),-.6);
  if(uHarFarge>.5) gl_FragColor=vec4(k,1.)*kant;
  else { vec3 tr=exp(-uSigma*cm); float F=fresnel(max(dot(N,V),0.),1.333); float a=1.-dot(tr,vec3(.333))*(1.-F); gl_FragColor=vec4(miljo(reflect(-V,N),.5)*F+tr*.12*(1.-tr),clamp(a,0.,1.))*kant; }
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    });
    settBlanding(m, 'legg-til');
    this.object = new Mesh(g, m); this.object.frustumCulled = false; this.object.layers.set(FX_LAG.effekt); this.object.renderOrder = 5; this.object.userData.bakAlt = 12; // alt annet står oppå dammen
    this.object.onBeforeRender = (rr) => { m.depthTest = FX.uHarDybde.value < 0.5; u.uPx.value = rr.domElement.height; };
  }
  /** Radius nå, meter. */
  get radius() { return this.R; }
  update(dt: number, params?: Partial<SoelParams>) {
    const p = Object.assign(this.p, params), u = this.object.material.uniforms, mal = Math.sqrt((p.mL * 1e-6) / (Math.PI * 0.0022));
    this.R = mot(this.R, mal, dt, mal > this.R ? 0.35 : 4); this.object.visible = this.R > 0.0008;
    u.uR.value = this.R; u.uH.value = Math.min(0.0024, this.R * 0.3); u.uMaks.value = this.R * 1.65 + 0.003; settFarge(u, p);
  }
  dispose() { this.object.geometry.dispose(); this.object.material.dispose(); }
}

// ================================================================ pulver

export interface PulverParams {
  /** g/s */ rate: number; farge: Rgb | string; metallisk: boolean;
  /** Kornstørrelse mm. */ mm: number;
  x: number; y: number; z: number; /** Spredning (m) i skjekanten. */ bredde: number;
  /** Der kornene forsvinner i haugen, og væskeoverflaten (−1 = tørt). I væske synker de sakte. */
  bunnY: number; vaeskeY: number;
  /** Hvor fort korn løses opp i væske, 1/s. */ loeses: number;
}
const _mm = new Matrix4(), _p = new Vector3(), _qq = new Quaternion(), _sk = new Vector3(), _ax = new Vector3(), _c = new Color(), _f = new Vector3();
export class Pulver implements Effekt<PulverParams> {
  readonly object: InstancedMesh<IcosahedronGeometry, MeshStandardMaterial>;
  readonly p: PulverParams = { rate: 0, farge: [0.9, 0.9, 0.9], metallisk: false, mm: 0.35, x: 0, y: 0.12, z: 0, bredde: 0.005, bunnY: 0.003, vaeskeY: -1, loeses: 0 };
  vedTreff: ((x: number, z: number) => void) | null = null;
  private readonly d: Float32Array; private naeste = 0; private rest = 0; private r = slump(9);
  constructor(private readonly N = 3600) {
    this.d = new Float32Array(N * 9); // x y z vx vy vz r alder frø   (r = 0: ledig)
    const g = new IcosahedronGeometry(1, 0), p = g.attributes.position, r = slump(3);
    for (let i = 0; i < p.count; i++) { const k = 0.8 + 0.4 * ((Math.sin(p.getX(i) * 91 + p.getY(i) * 57 + p.getZ(i) * 33) * 0.5 + 0.5)); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); }
    g.computeVertexNormals();
    const m = new MeshStandardMaterial({ roughness: 0.75, flatShading: true }), uPiksel = { value: 1000 };
    // Korn mindre enn en piksel ville blafret bort: skyggeren holder dem på minst en drøy piksel.
    m.onBeforeCompile = (s) => { s.uniforms.uPiksel = uPiksel; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uPiksel;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed*=max(1.,.66*-(modelViewMatrix*vec4(instanceMatrix[3].xyz,1.)).z/uPiksel/length(instanceMatrix[0].xyz));'); };
    this.object = new InstancedMesh(g, m, N);
    this.object.frustumCulled = false; this.object.count = 0; this.object.instanceMatrix.setUsage(DynamicDrawUsage);
    this.object.onBeforeRender = (rr, _s, k) => { uPiksel.value = rr.domElement.height * 0.5 * k.projectionMatrix.elements[5]; };
    for (let i = 0; i < N; i++) this.object.setColorAt(i, _c.setScalar(0.82 + 0.3 * r()));
  }
  update(dt: number, params?: Partial<PulverParams>) {
    const p = Object.assign(this.p, params), D = this.d, r = this.r, m = this.object.material;
    rgb(p.farge, _f); m.color.setRGB(_f.x, _f.y, _f.z); m.metalness = p.metallisk ? 1 : 0; m.roughness = p.metallisk ? 0.42 : 0.75;
    // antall korn begrenses av bufferet: få, litt større korn ser likt ut på avstand
    const vk = ((Math.PI / 6) * p.mm ** 3 * 1e-3) * 2.2, perS = Math.min(p.rate / vk, this.N * (p.vaeskeY > 0 ? 0.9 : 2.2));
    const st = Math.min(1.7, Math.cbrt(p.rate / vk / Math.max(perS, 1)) || 1);
    this.rest += perS * dt; let n = Math.floor(this.rest); this.rest -= n;
    while (n-- > 0) {
      const o = this.naeste * 9; this.naeste = (this.naeste + 1) % this.N; if (D[o + 6] > 0) continue;
      D[o] = p.x + (r() + r() - 1) * p.bredde; D[o + 1] = p.y + (r() - 0.5) * 0.002; D[o + 2] = p.z + (r() + r() - 1) * p.bredde * 0.5; D[o + 3] = (r() - 0.5) * 0.05; D[o + 4] = -0.05 - 0.12 * r(); D[o + 5] = (r() - 0.5) * 0.05;
      D[o + 6] = (p.mm / 2000) * st * (0.55 + 0.9 * r() * r()); D[o + 7] = 0; D[o + 8] = r();
      const a = r() * dt; D[o + 1] += D[o + 4] * a - 0.5 * G * a * a; D[o + 4] -= G * a; // fødes jevnt gjennom bildet
    }
    let k = 0;
    for (let i = 0; i < this.N; i++) {
      const o = i * 9, rad = D[o + 6]; if (rad <= 0) continue;
      const vat = D[o + 1] < p.vaeskeY; D[o + 7] += dt;
      const vt = vat ? 0.03 + 180 * rad : 1.1 + 2200 * rad, tau = vat ? 0.03 : vt / G;
      const e = Math.exp(-dt / tau); D[o + 4] = -vt + (D[o + 4] + vt) * e; D[o + 3] *= vat ? e : 0.995; D[o + 5] *= vat ? e : 0.995;
      const sv = vat ? 0.012 : 0; D[o] += (D[o + 3] + sv * Math.sin(D[o + 7] * 6 + D[o + 8] * 40)) * dt; D[o + 1] += D[o + 4] * dt; D[o + 2] += (D[o + 5] + sv * Math.cos(D[o + 7] * 5 + D[o + 8] * 70)) * dt;
      if (vat && p.loeses > 0) D[o + 6] -= rad * p.loeses * dt + 1e-7 * p.loeses;
      if (!vat && p.vaeskeY > 0 && D[o + 1] + D[o + 4] * dt < p.vaeskeY && D[o + 8] < 0.05) this.vedTreff?.(D[o], D[o + 2]);
      if (D[o + 1] < p.bunnY || D[o + 6] < 2e-5) { D[o + 6] = 0; continue; }
      _ax.set(D[o + 8] - 0.5, Math.sin(D[o + 8] * 99), Math.cos(D[o + 8] * 55)).normalize(); _qq.setFromAxisAngle(_ax, D[o + 7] * (vat ? 5 : 26) + D[o + 8] * 50);
      this.object.setMatrixAt(k++, _mm.compose(_p.set(D[o], D[o + 1], D[o + 2]), _qq, _sk.setScalar(rad)));
    }
    this.object.count = k; this.object.visible = k > 0; this.object.instanceMatrix.needsUpdate = true;
  }
  dispose() { this.object.geometry.dispose(); this.object.material.dispose(); this.object.dispose(); }
}
