/**
 * Det som kastes ut i et uhell: vannsprut, røyk og damp, brennende biter og svimerker.
 *
 * Alt er en ren funksjon av `tau`, sekundene siden det smalt. Skjermkortet regner ut banene, så prosessoren bare lager listene én
 * gang, og sakte film er det samme forløpet med en langsommere klokke. Koordinater i verden, meter.
 */
import {
  DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, ShaderMaterial, Sphere, Vector3, type IUniform,
} from 'three';
import { FX, FX_LAG, FX_ORDEN, fxUniforms, klem, rgb, settBlanding, v3, type Rgb } from './felles.ts';
import { FELLES } from './glsl.ts';
import { KROPP, kroppUniforms, type Vaeskefarge } from './vaeske.ts';

const G = 9.81;
type P3 = readonly [number, number, number];

// ================================================================ baner

/** Klar plate som står på benken og stopper det som kommer mot den. Normalen er vannrett. */
export interface Plate { x: number; z: number; nx: number; nz: number; halvB: number; h: number }
/** Benkeplaten: det som havner utenfor, faller ned på gulvet. */
export const BENK = { x0: -1.1, x1: 1.1, z0: -0.42, z1: 0.38 } as const;
const paaBenken = (x: number, z: number) => x > BENK.x0 && x < BENK.x1 && z > BENK.z0 && z < BENK.z1;

/** Høyden etter t sekunder for noe som kastes med farten vy og bremses av lufta med k (1/s). */
const hoyde = (y: number, vy: number, k: number, t: number) => { const e = (1 - Math.exp(-k * t)) / k; return y + (vy + G / k) * e - (G * t) / k; };

/** Når og hvordan ferden slutter: 1 på benken, 2 på plata, 0 ut av bildet. */
export function landing(p: P3, v: P3, k: number, plate: Plate | null, gulv = 0): { t: number; hvor: 0 | 1 | 2 } {
  let a = 0, b = 0.05; while (b < 6 && hoyde(p[1], v[1], k, b) > gulv) { a = b; b *= 1.4; }
  for (let i = 0; i < 26; i++) { const m = (a + b) / 2; if (hoyde(p[1], v[1], k, m) > gulv) a = m; else b = m; }
  if (plate) {
    const d = (p[0] - plate.x) * plate.nx + (p[2] - plate.z) * plate.nz, vn = v[0] * plate.nx + v[2] * plate.nz, e = -d / vn;
    if (e > 0 && k * e < 1) {
      const t = -Math.log(1 - k * e) / k, y = hoyde(p[1], v[1], k, t), s = (p[0] + v[0] * e - plate.x) * plate.nz - (p[2] + v[2] * e - plate.z) * plate.nx;
      if (t < b && y > 0.004 && y < plate.h && Math.abs(s) < plate.halvB) return { t, hvor: 2 };
    }
  }
  const e = (1 - Math.exp(-k * b)) / k; return paaBenken(p[0] + v[0] * e, p[2] + v[2] * e) ? { t: b, hvor: 1 } : { t: b + 0.25, hvor: 0 };
}

/** Banen til en brennende bit: kast, et par små hopp på benken, og så ligger den. */
export class Bane {
  private seg: { t: number; p: [number, number, number]; v: [number, number, number] }[] = [];
  /** Når den har falt til ro, og om den ligger på benken. */
  ro = 0; ligger = false;
  constructor(p: P3, v: P3, readonly k: number, plate: Plate | null, hopp = 2, sprett = 0.26) {
    let t = 0, q = [...p] as [number, number, number], w = [...v] as [number, number, number];
    for (let i = 0; i <= hopp; i++) {
      this.seg.push({ t, p: q, v: w }); const l = landing(q, w, k, plate), e = (1 - Math.exp(-k * l.t)) / k, ek = Math.exp(-k * l.t);
      q = [q[0] + w[0] * e, hoyde(q[1], w[1], k, l.t), q[2] + w[2] * e]; const ned = (w[1] + G / k) * ek - G / k; t += l.t; this.ro = t; this.ligger = l.hvor === 1;
      if (l.hvor === 0) return;
      if (l.hvor === 2) { const vn = (w[0] * plate!.nx + w[2] * plate!.nz) * ek; w = [(w[0] * ek - 1.25 * vn * plate!.nx) * 0.5, ned * 0.4, (w[2] * ek - 1.25 * vn * plate!.nz) * 0.5]; q[0] -= Math.sign(vn) * plate!.nx * 0.002; q[2] -= Math.sign(vn) * plate!.nz * 0.002; i--; if (this.seg.length > 6) return; }
      else { q[1] = 0.0006; w = [w[0] * ek * 0.5, -ned * sprett, w[2] * ek * 0.5]; if (w[1] < 0.12) break; }
    }
    this.seg.push({ t: this.ro, p: q, v: [0, 0, 0] });
  }
  /** Første gang den treffer noe. */
  get forste() { return this.seg[1]?.t ?? this.ro; }
  private finn(t: number) { let i = this.seg.length - 1; while (i > 0 && this.seg[i].t > t) i--; return this.seg[i]; }
  pos(t: number, ut: Vector3): Vector3 {
    const s = this.finn(t), u = Math.max(0, t - s.t); if (t >= this.ro && this.ligger) return ut.set(...s.p);
    const e = (1 - Math.exp(-this.k * u)) / this.k; return ut.set(s.p[0] + s.v[0] * e, hoyde(s.p[1], s.v[1], this.k, u), s.p[2] + s.v[2] * e);
  }
  fart(t: number, ut: Vector3): Vector3 { const s = this.finn(t); if (t >= this.ro && this.ligger) return ut.set(0, 0, 0); const e = Math.exp(-this.k * Math.max(0, t - s.t)); return ut.set(s.v[0] * e, (s.v[1] + G / this.k) * e - G / this.k, s.v[2] * e); }
}

/** Firkanter der hver har sine egne tall. Skjermkortet flytter dem. */
class Flokk {
  readonly object: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  protected readonly a: InstancedBufferAttribute[]; protected n = 0;
  constructor(readonly maks: number, navn: string[], m: ShaderMaterial, orden: number, lag: number = FX_LAG.effekt) {
    const q = new PlaneGeometry(1, 1), g = new InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.attributes.position);
    this.a = navn.map((k) => { const x = new InstancedBufferAttribute(new Float32Array(maks * 4), 4).setUsage(DynamicDrawUsage); g.setAttribute(k, x); return x; }); g.instanceCount = 0; g.boundingSphere = new Sphere(v3(), 0.1);
    this.object = new Mesh(g, m); this.object.frustumCulled = false; this.object.layers.set(lag); this.object.renderOrder = orden; this.object.visible = false; this.object.matrixAutoUpdate = false;
    this.object.onBeforeRender = (r, _s, k) => { const u = m.uniforms; if (u.uPiksel) u.uPiksel.value = r.domElement.height * 0.5 * k.projectionMatrix.elements[5]; if (lag === FX_LAG.effekt) m.depthTest = FX.uHarDybde.value < 0.5; };
  }
  protected legg(...v: P4[]) { if (this.n >= this.maks) return; v.forEach((x, i) => (this.a[i].array as Float32Array).set(x, this.n * 4)); this.n++; }
  /** Kalles når alt er lagt inn. Midten og radien brukes til å sortere mot glassene. */
  ferdig(midt: P3, radius: number) { const g = this.object.geometry; g.instanceCount = this.n; for (const x of this.a) x.needsUpdate = true; g.boundingSphere!.center.set(...midt); g.boundingSphere!.radius = radius; }
  get antall() { return this.n; }
  toem() { this.n = 0; this.object.geometry.instanceCount = 0; this.object.visible = false; }
  dispose() { this.object.removeFromParent(); this.object.geometry.dispose(); this.object.material.dispose(); }
}
type P4 = readonly [number, number, number, number];
/** Lyset fra smellet, felles for alt som er i lufta: sted, farge og styrke akkurat nå. */
export const glimtUniforms = (): { uGlimtP: IUniform<Vector3>; uGlimtF: IUniform<Vector3> } => ({ uGlimtP: { value: v3() }, uGlimtF: { value: v3() } });
/** Vannflaten i et glass som fortsatt er helt. */
export interface Flate { x: number; z: number; r: number; y: number }
/** Når det som kastes opp, faller ned i glasset igjen. Null når det lander utenfor. */
export function tilbake(p: P3, v: P3, k: number, f: Flate): number | null { const t = landing(p, v, k, null, f.y).t, e = (1 - Math.exp(-k * t)) / k; return Math.hypot(p[0] + v[0] * e - f.x, p[2] + v[2] * e - f.z) < f.r ? t : null; }

type Glimtu = ReturnType<typeof glimtUniforms>;

// ================================================================ vann i lufta og på benken

export interface Draape { p: P3; v: P3; /** Radius, m. */ r: number; /** Født, s etter smellet. */ t?: number }
/** Dråper som fly i bue, og blir liggende som perler på benken eller renner nedover verneskjoldet. */
export class Sprut extends Flokk {
  private u: Record<string, IUniform>; private slutt = 0;
  constructor(maks: number, glimt: Glimtu = glimtUniforms(), private r: () => number = () => 0.5) {
    const u = fxUniforms({ ...kroppUniforms(), ...glimt, uTau: { value: 0 }, uEks: { value: 1 / 60 }, uPiksel: { value: 900 }, uPlateN: { value: v3(0, 0, 1) }, uTork: { value: 0 } });
    const m = new ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: u,
      vertexShader: /* glsl */ `
attribute vec4 aP,aV,aL; uniform float uTau,uEks,uPiksel,uTork; uniform vec3 uPlateN;
varying vec2 vQ; varying vec3 vW,vA,vB; varying vec4 vI;
/* vI: strekk (-1 = ligger stille), dekning, radius i cm, frø */
void main(){
  float t=uTau-aP.w, tl=aL.x, r=aL.y, k=aV.w; vQ=position.xy*2.; vI=vec4(0.,1.,r*100.,aL.w); vW=vA=vB=vec3(0.);
  gl_Position=vec4(2.,2.,2.,1.);
  if(t<=0.||(t>=tl&&aL.z<.5)) return;
  float tt=min(t,tl), ek=exp(-k*tt), e=(1.-ek)/k; vec3 o=vec3(0.,9.81/k,0.);
  vec3 p=aP.xyz+(aV.xyz+o)*e-o*tt, v=(aV.xyz+o)*ek-o;
  if(t>=tl){
    float s=smoothstep(0.,.05,t-tl), R=r*(1.-uTork); if(R<1e-6) return;
    if(aL.z>1.5){ /* på skjoldet: henger litt, og siger så nedover */
      float sig=(.01+.09*fract(aL.w*7.3))*smoothstep(.0009,.0022,r)*(1.-exp(-max(0.,t-tl-.15)*.55));
      vB=vec3(0.,1.,0.); vA=normalize(cross(vB,uPlateN)); p.y=max(p.y-sig,.003); R*=mix(1.,1.15,s); vec2 c=vQ*vec2(1.,1.12+min(.5,sig*14.)*step(0.,vQ.y));
      vW=p+(vA*c.x+vB*c.y)*R;
    } else { vA=vec3(1.,0.,0.); vB=vec3(0.,0.,-1.); R*=mix(1.,1.75,s); vW=vec3(p.x,.0005,p.z)+(vA*vQ.x*(1.+.25*(fract(aL.w*3.7)-.5))+vB*vQ.y)*R; }
    float px=length(cameraPosition-vW)/uPiksel; if(R<px*.35) return; vI.x=-1.; vI.y=min(1.,R/px); vI.z=R*100.;
    gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); return;
  }
  vec3 a=(viewMatrix*vec4(p,1.)).xyz, b=(viewMatrix*vec4(p-v*min(uEks,t),1.)).xyz; if(a.z>-.05) return;
  vec2 d=b.xy/-b.z-a.xy/-a.z; float l=length(d)*-a.z; d=l>1e-7?normalize(d):vec2(1.,0.); vec2 n=vec2(-d.y,d.x);
  float px=-a.z/uPiksel, w=max(r,px*.62); vec3 q=mix(a,b,position.x+.5); q.xy+=n*vQ.y*w+d*vQ.x*w;
  vA=(vec4(d,0.,0.)*viewMatrix).xyz; vB=(vec4(n,0.,0.)*viewMatrix).xyz; vW=p;
  /* vannet i dråpen er smurt ut over streken i løpet av eksponeringen */
  vI.x=.5*l/w; vI.y=min(1.,r*r/(w*w))*mix(1.,r/(r+.35*l),.62); gl_Position=projectionMatrix*vec4(q,1.);
}`,
      fragmentShader: /* glsl */ `${FELLES}${KROPP}
uniform vec3 uGlimtP,uGlimtF; varying vec2 vQ; varying vec3 vW,vA,vB; varying vec4 vI;
void main(){
  if(uHarDybde>.5&&1./gl_FragCoord.w>sceneZ(gl_FragCoord.xy)+.0006) discard;
  vec3 V=normalize(cameraPosition-vW), k; float a;
  if(vI.x<0.){
    float rr=dot(vQ,vQ); if(rr>1.) discard; vec3 op=normalize(cross(vA,vB)); if(dot(op,V)<0.) op=-op;
    vec3 N=normalize(op+(vA*vQ.x+vB*vQ.y)*(.35+.5*rr)); float cm=vI.z*.5*(1.-rr)+.004;
    k=uHarFarge>.5?vaeskekropp(N,V,cm,gl_FragCoord.xy,vI.z*14.*gl_FragCoord.w,mat3(viewMatrix)):lysOgGrums(miljo(-V,3.),N,V,cm);
    if(abs(op.y)<.5) k=mix(k,miljo(normalize(-V-(vA*vQ.x+vB*vQ.y)*1.1),2.5),.7); /* på skjoldet er dråpen en linse: himmelen nederst, benken øverst */
    k*=1.+.30*rr*dot(normalize(vA*vQ.x+vB*vQ.y+1e-5),-uLysR); a=smoothstep(1.,.80,rr)*vI.y;
  } else {
    float s=vQ.x*(1.+vI.x), x=sign(s)*max(abs(s)-vI.x,0.), rr=x*x+vQ.y*vQ.y; if(rr>1.) discard;
    vec3 N=normalize(vA*x+vB*vQ.y+V*sqrt(1.-rr)); float strek=clamp(vI.x*.6,0.,1.);
    vec3 snitt=miljo(vec3(0.,1.,0.),6.)*.34+miljo(reflect(-V,N),3.5)*.42+miljo(-V,5.)*.18; snitt*=exp(-uSigma*vI.z)*(.7+.6*vI.w);
    k=strek>.98?snitt:mix(vaeskelinse(N,V,vec3(0.),vI.z),snitt,strek);
    vec3 g=uGlimtP-vW; float d2=dot(g,g); k+=uGlimtF*(.35+.65*pow(max(0.,1.-abs(dot(N,normalize(g+1e-5)))),2.))*.02/(d2+.02);
    a=vI.y*smoothstep(1.,.55,rr);
  }
  if(a<.004) discard; gl_FragColor=vec4(k*a,a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    });
    settBlanding(m, 'legg-til'); super(maks, ['aP', 'aV', 'aL'], m, FX_ORDEN.utenfor); this.u = u;
  }
  fyll(D: readonly Draape[], plate: Plate | null, farge?: Vaeskefarge, kar: Flate | null = null) {
    this.toem(); this.slutt = 0; if (plate) (this.u.uPlateN.value as Vector3).set(plate.nx, 0, plate.nz);
    if (farge) { (this.u.uSigma.value as Vector3).set(...(farge.sigma as [number, number, number])); this.u.uTurb.value = farge.turbiditet; rgb(farge.spredfarge, this.u.uSpredF.value); }
    for (const d of D) {
      // Små dråper bremses fort av lufta. En på 1 mm mister halve farten på omtrent et sekund.
      const k = 0.35 + 0.00055 / d.r, ned = kar && tilbake(d.p, d.v, k, kar), l = ned ? { t: ned, hvor: 0 } : landing(d.p, d.v, k, plate), f = d.t ?? 0; this.legg([...d.p, f], [...d.v, k], [l.t, d.r, l.hvor, this.r()]); this.slutt = Math.max(this.slutt, f + l.t + (l.hvor === 2 ? 9 : 0.1));
    }
  }
  /** `eks` er lukkertiden i bildet: lang gir streker, kort gir perler. */
  sett(tau: number, eks: number, tork = 0) { const u = this.u; u.uTau.value = Math.min(tau, this.slutt); u.uEks.value = eks; u.uTork.value = tork; this.object.visible = this.n > 0 && tau > 0 && tork < 1; }
  /** Sann når alt ligger stille. */
  rolig(tau: number) { return tau > this.slutt; }
}

// ================================================================ røyk, damp og ild

/** 0 røyk (hvit av natriumhydroksid, svart av sot), 1 vanntåke, 2 ild. */
export type Slag = 0 | 1 | 2;
export interface Dott { p: P3; v: P3; t: number; r0: number; r1: number; liv: number; tett: number; stig?: number; brems?: number; slag?: Slag; /** Hvor lys røyken er, 0–1. */ lys?: number }
/** Skyer av myke dotter med støy i. Hver har sin egen fødsel, ferd og levetid. */
export class Sky extends Flokk {
  private u: Record<string, IUniform>; private slutt = 0;
  constructor(maks: number, glimt: Glimtu = glimtUniforms(), private r: () => number = () => 0.5) {
    const u = fxUniforms({ ...glimt, uTau: { value: 0 }, uVind: { value: v3(0.05, 0, -0.03) }, uLysR: { value: v3(-0.62, 0.6, 0.5).normalize() }, uIld: { value: v3(1, 0.42, 0.06) } });
    const m = new ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: u,
      vertexShader: /* glsl */ `
attribute vec4 aP,aV,aR,aS; uniform float uTau; uniform vec3 uVind; varying vec2 vQ; varying vec3 vW; varying vec4 vI; varying vec3 vJ;
/* vI: alder 0–1, tetthet, radius, frø. vJ: slag, lyshet, sekunder */
void main(){
  float t=uTau-aP.w, liv=aR.z, x=t/liv; vQ=position.xy*2.; vI=vec4(x,0.,0.,aS.y); vJ=vec3(aS.z,aS.w,t); vW=vec3(0.); gl_Position=vec4(2.,2.,2.,1.);
  if(t<=0.||x>=1.) return;
  float k=aV.w, R=mix(aR.x,aR.y,1.-exp(-3.2*x)); vec3 p=aP.xyz+aV.xyz*(1.-exp(-k*t))/k; p.y+=aS.x*t*t/(t+.35); p+=uVind*t*t/(t+1.2)*step(aS.z,1.5);
  p.y=max(p.y,R*.42); vI.y=aR.w*smoothstep(0.,.05,t/liv)*(1.-smoothstep(aS.z>.5&&aS.z<1.5?.15:.3,1.,x)); vI.z=R;
  vec4 c=viewMatrix*vec4(p,1.); if(c.z>-.04) return; c.xy+=vQ*R*1.25; vW=p+(vec4(vQ*R*1.25,0.,0.)*viewMatrix).xyz; gl_Position=projectionMatrix*c;
}`,
      fragmentShader: /* glsl */ `${FELLES}
uniform vec3 uGlimtP,uGlimtF,uLysR,uIld; varying vec2 vQ; varying vec3 vW; varying vec4 vI; varying vec3 vJ;
void main(){
  float rr=dot(vQ,vQ); if(rr>1.) discard; float z=1./gl_FragCoord.w;
  float rom=uHarDybde>.5?clamp((sceneZ(gl_FragCoord.xy)-z)/(vI.z*.55)+.25,0.,1.):1.; if(rom<=0.) discard;
  rom*=smoothstep(.05,.05+vI.z*.8,z);
  /* Støyen følger verden og ikke dotten, så naboene henger sammen til én sky i stedet for å se ut som baller. */
  float r=sqrt(rr), K=.17/exp2(floor(log2(vI.z)+.5)); vec3 s=(vW-vec3(.05,.13,-.03)*vJ.z)*K+vec3(0.,vJ.z*.02,vI.w*.35);
  vec3 w=stoy3(s*.55+.21); s+=w*.10; float n=stoy1(s)*.70+stoy1(s*2.1+.3)*.46+stoy1(s*4.4+.6)*.27, m=stoy1(s*2.1+.3+uLysR*.05)-stoy1(s*2.1+.3-uLysR*.05);
  float d=.62-r*.95+n*1.15; d=smoothstep(.0,1.15,d)*smoothstep(1.,.55,r); if(d<=.002) discard;
  vec3 N=normalize((vec4(vQ*.35+w.xy*.6,.55,0.)*viewMatrix).xyz+vec3(0.,.35,0.));
  if(vJ.x>1.5){ /* ild: lyser selv, kaldest ytterst og mot slutten */
    float h=clamp(d*1.35+n*.35-vI.x*1.05,0.,1.); vec3 e=mix(uIld*vec3(.9,.30,.3),uIld*vec3(4.6,4.2,3.4)+vec3(.8,.5,.12),h*h)*h*2.1; float a=(1.-exp(-d*vI.y*2.))*rom;
    gl_FragColor=vec4(e*uLysskala*a,a*.42*smoothstep(.2,.9,vI.x));
  } else {
    float a=(1.-exp(-d*vI.y*(vJ.x>.5?1.5:2.6)))*rom; if(a<.003) discard;
    vec3 L=miljo(vec3(0.,1.,0.),6.)*(.34+.24*N.y)+miljo(uLysR,4.5)*(.26+.42*max(dot(N,uLysR),0.))+miljo(normalize(vec3(N.x,.1,N.z)),6.)*.22;
    vec3 g=uGlimtP-vW; float d2=dot(g,g);
    vec3 c=vJ.y*L*clamp(.92-.30*d-m*.55+.22*n,.45,1.25); c+=vJ.y*uGlimtF*(.55+.45*dot(N,normalize(g+1e-5)))*.022/(d2+.022);
    gl_FragColor=vec4(c*a,a);
  }
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    });
    settBlanding(m, 'legg-til'); super(maks, ['aP', 'aV', 'aR', 'aS'], m, FX_ORDEN.utenfor + 2); this.u = u;
  }
  fyll(D: readonly Dott[], v: { vind?: P3; ild?: Rgb | string } = {}) {
    this.toem(); this.slutt = 0; if (v.vind) (this.u.uVind.value as Vector3).set(...v.vind); if (v.ild) rgb(v.ild, this.u.uIld.value);
    for (const d of D) { this.legg([...d.p, d.t], [...d.v, d.brems ?? 3], [d.r0, d.r1, d.liv, d.tett], [d.stig ?? 0.12, this.r(), d.slag ?? 0, d.lys ?? 1]); this.slutt = Math.max(this.slutt, d.t + d.liv); }
  }
  sett(tau: number) { this.u.uTau.value = Math.min(tau, this.slutt); this.object.visible = this.n > 0 && tau > 0 && tau < this.slutt; }
  get ferdigVed() { return this.slutt; }
}

// ================================================================ røykhaler

export interface Haleledd { p: P3; t: number; /** Hvor mye røyk det er igjen per lengde, 0–1: en bit som flyr fort, legger etter seg lite. */ tett?: number }
export interface Hale { ledd: Haleledd[]; liv: number; bredde: number; tett: number }
/** Røyken etter en bit som brenner: et bånd gjennom lufta der biten har vært. Ligger biten stille, blir det en tråd som stiger. */
export class Haler extends Flokk {
  private u: Record<string, IUniform>; private slutt = 0;
  constructor(maks: number, glimt: Glimtu = glimtUniforms(), private r: () => number = () => 0.5) {
    const u = fxUniforms({ ...glimt, uTau: { value: 0 }, uVind: { value: v3(0.045, 0, -0.03) }, uLysR: { value: v3(-0.62, 0.6, 0.5).normalize() }, uLys: { value: 1 } });
    const m = new ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: u,
      vertexShader: /* glsl */ `
precision highp sampler3D; uniform sampler3D uStoy; attribute vec4 aF,aP,aQ,aE,aR; uniform float uTau; uniform vec3 uVind; varying vec3 vW; varying vec4 vI;
/* Leddet P–Q med naboene F og E, så båndet bøyer seg uten skjøter. aR: levetid, bredde, tetthet, frø */
vec4 sted(vec4 k){
  float a=max(uTau-k.w,0.); vec3 q=k.xyz+uVind*a*a/(a+.8)+vec3(0.,.17*a*a/(a+.30),0.), n=textureLod(uStoy,vec3(q.xz*1.3+aR.w,q.y*2.1-uTau*.06),0.).rgb*2.-1., m=textureLod(uStoy,vec3(q.xz*4.+aR.w*3.,q.y*5.-uTau*.10),0.).gbr*2.-1.; return viewMatrix*vec4(q+(n*vec3(.07,.02,.07)+m*vec3(.022,.008,.022))*a/(a+.8),1.);
}
void main(){
  float e=position.x+.5, a=uTau-mix(aP.w,aQ.w,e), x=a/aR.x; vI=vec4(0.); vW=vec3(0.); gl_Position=vec4(2.,2.,2.,1.); if(uTau<=aP.w||uTau-aQ.w>aR.x) return;
  vec4 F=sted(aF), P=sted(aP), Q=sted(aQ), E=sted(aE), A=e<.5?F:P, B=e<.5?Q:E, c=e<.5?P:Q; if(max(max(F.z,P.z),max(Q.z,E.z))>-.05) return;
  vec2 d=B.xy/-B.z-A.xy/-A.z; float l=length(d); d=l>1e-6?d/l:vec2(0.,1.); a=max(a,0.); float w=aR.y*(.13+1.9*a/(a+.55));
  c.xy+=vec2(-d.y,d.x)*position.y*2.*w; vW=(vec4(c.xyz-viewMatrix[3].xyz,0.)*viewMatrix).xyz;
  vI=vec4(position.y*2.,aR.z*pow(max(0.,1.-x),1.5)/(1.+4.5*a),w,a); gl_Position=projectionMatrix*c;
}`,
      fragmentShader: /* glsl */ `${FELLES}
uniform vec3 uGlimtP,uGlimtF,uLysR; uniform float uLys; varying vec3 vW; varying vec4 vI;
void main(){
  if(vI.y<=.001) discard; float z=1./gl_FragCoord.w, rom=uHarDybde>.5?clamp((sceneZ(gl_FragCoord.xy)-z)/(vI.z*.8)+.35,0.,1.):1.; if(rom<=0.) discard;
  float g1=min(1.,vI.w*1.8); vec3 s=vW*vec3(4.6,3.2,4.6)-vec3(0.,vI.w*.16,0.); vec3 w=stoy3(s*.6); s+=w*.10; float n=stoy1(s)*.7+stoy1(s*2.3)*.55+stoy1(s*5.)*.35*smoothstep(.004,.02,vI.z);
  float r=abs(vI.x+w.x*.55*g1), d=1.-r*1.2+n*mix(.35,1.9,g1)-.28*g1; d=smoothstep(0.,1.1,d)*smoothstep(1.,.5,abs(vI.x)); float k=1.-vI.x*vI.x, a=(1.-exp(-d*k*k*vI.y*2.3))*rom; if(a<.003) discard;
  vec3 L=miljo(vec3(0.,1.,0.),6.)*.55+miljo(uLysR,4.5)*.42+miljo(normalize(cameraPosition-vW),6.)*.18; vec3 g=uGlimtP-vW; float d2=dot(g,g); vec3 c=uLys*(L*(.86+.22*n)+uGlimtF*.7*.022/(d2+.022));
  gl_FragColor=vec4(c*a,a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    });
    settBlanding(m, 'legg-til'); super(maks, ['aF', 'aP', 'aQ', 'aE', 'aR'], m, FX_ORDEN.utenfor + 1); this.u = u;
  }
  fyll(H: readonly Hale[], lys = 1) {
    this.toem(); this.slutt = 0; this.u.uLys.value = lys; const k = (l: Haleledd): P4 => [...l.p, l.t];
    for (const h of H) { const L = h.ledd, fro = this.r(); for (let i = 0; i + 1 < L.length; i++) this.legg(k(L[Math.max(0, i - 1)]), k(L[i]), k(L[i + 1]), k(L[Math.min(L.length - 1, i + 2)]), [h.liv, h.bredde, h.tett * (L[i].tett ?? 1), fro]); this.slutt = Math.max(this.slutt, L[L.length - 1].t + h.liv); }
  }
  sett(tau: number) { this.u.uTau.value = Math.min(tau, this.slutt); this.object.visible = this.n > 0 && tau > 0 && tau < this.slutt; }
  get ferdigVed() { return this.slutt; }
}

// ================================================================ brennende biter

/** Små, sterkt lysende biter med flamme. Flammen legger seg bakover når biten flyr, og står opp når den ligger. */
export class Brennende extends Flokk {
  private u: Record<string, IUniform>;
  constructor(maks = 16) {
    const u = fxUniforms({ uTid: { value: 0 }, uF: { value: v3(1, 0.5, 0) }, uPiksel: { value: 900 } });
    const m = new ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: u,
      vertexShader: /* glsl */ `
attribute vec4 aA,aB; uniform float uPiksel; varying vec2 vQ; varying vec4 vI; varying float vR;
/* aA: sted og styrke. aB: flammens retning ganger lengde, og radien til biten */
void main(){
  vec3 a=(viewMatrix*vec4(aA.xyz,1.)).xyz, b=(viewMatrix*vec4(aA.xyz+aB.xyz,1.)).xyz; vec2 d=b.xy-a.xy; float l=length(d); d=l>1e-6?d/l:vec2(0.,1.); vec2 n=vec2(d.y,-d.x);
  float r=max(aB.w,1.1*-a.z/uPiksel), B=r*7.; vR=r; vec2 q=vec2(position.x*2.*B, mix(-B,l+B*.6,position.y+.5)); a.xy+=n*q.x+d*q.y; a.z+=(b.z-a.z)*clamp(q.y/max(l,1e-5),0.,1.);
  vQ=q/r; vI=vec4(l/r,aA.w,fract(aA.x*37.+aA.z*91.),min(1.,aB.w*aB.w/(r*r)+.35)); gl_Position=aA.w>.01?projectionMatrix*vec4(a,1.):vec4(2.,2.,2.,1.);
}`,
      fragmentShader: /* glsl */ `${FELLES}
uniform vec3 uF; uniform float uTid; varying vec2 vQ; varying vec4 vI; varying float vR;
void main(){
  /* Selve biten skjules av det som står foran, men gløden går mykt over i benken. */
  float rom=uHarDybde>.5?clamp((sceneZ(gl_FragCoord.xy)-1./gl_FragCoord.w)/(vR*4.)+1.,0.,1.):1.; if(rom<=0.) discard;
  float y=vQ.y/max(vI.x,1.), n=stoy1(vec3(vQ.x*.05+vI.z,vQ.y*.045-uTid*1.6,uTid*.5+vI.z*3.)), m=stoy1(vec3(vQ.x*.11,vQ.y*.10-uTid*2.7,vI.z*7.));
  float x=vQ.x+(n*2.2+m*1.1)*smoothstep(0.,.8,y), b=mix(1.7,2.4,smoothstep(0.,.25,y))*sqrt(max(0.,1.-y))*(1.+.35*n);
  float fl=y>-.12&&y<1.?smoothstep(1.,.25,abs(x)/max(b,.05))*smoothstep(-.12,.05,y)*(1.-.55*y):0.;
  float r2=dot(vQ,vQ), kj=exp(-r2*.9), sk=.10/(1.+r2*.5)*smoothstep(7.,2.,length(vQ));
  vec3 e=uF*(fl*2.6+sk*3.)+(uF*.5+vec3(1.,.9,.7))*(kj*9.+fl*fl*1.2);
  gl_FragColor=vec4(e*vI.y*vI.w*rom*uLysskala,0.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    });
    settBlanding(m, 'legg-til'); super(maks, ['aA', 'aB'], m, FX_ORDEN.flamme + 3); this.u = u;
  }
  farge(f: Rgb | string) { rgb(f, this.u.uF.value); const c = this.u.uF.value as Vector3; c.multiplyScalar(1 / Math.max(c.x, c.y, c.z, 1e-3)); }
  start() { this.n = 0; }
  bit(p: Vector3, styrke: number, retn: Vector3, r: number) { this.legg([p.x, p.y, p.z, styrke], [retn.x, retn.y, retn.z, r]); }
  slutt(tid: number, midt: P3, radius: number) { this.u.uTid.value = this.n ? tid : 0; this.ferdig(midt, radius); this.object.visible = this.n > 0; }
}

// ================================================================ svimerker

/** Brune og svarte merker der noe har ligget og brent på benken. */
export class Svimerker extends Flokk {
  private u: Record<string, IUniform>; private slutt = 0;
  constructor(maks = 16, private r: () => number = () => 0.5) {
    const u = fxUniforms({ uTau: { value: 0 } });
    const m = new ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: u, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
      vertexShader: 'attribute vec4 aM,aN; uniform float uTau; varying vec2 vQ; varying vec3 vI; void main(){ float t=uTau-aN.x; vQ=position.xy*2.; vI=vec3(aM.w*smoothstep(0.,aN.y,t),aN.z,aM.z); gl_Position=t>0.?projectionMatrix*viewMatrix*vec4(aM.x+vQ.x*aM.z,.00025,aM.y-vQ.y*aM.z,1.):vec4(2.,2.,2.,1.); }',
      fragmentShader: /* glsl */ `precision highp sampler3D; uniform sampler3D uStoy; varying vec2 vQ; varying vec3 vI;
float s1(vec3 p){ return texture(uStoy,p).r*2.-1.; }
void main(){
  float r=length(vQ); if(r>1.) discard; vec2 e=vQ/max(r,1e-4);
  float n=s1(vec3(vQ*.21,vI.y))*.5+s1(vec3(vQ*.62,vI.y+.4))*.3+s1(vec3(vQ*1.7,vI.y+.7))*.2, k=s1(vec3(e*.2,vI.y*3.))*.22;
  float x=r*(1.+k)+n*.34, kjerne=smoothstep(.52,.12,x), rand=smoothstep(.98,.42,x)*smoothstep(1.,.86,r);
  vec3 T=mix(vec3(1.),vec3(.46,.30,.18),rand*.85); T=mix(T,vec3(.05,.042,.038),kjerne*(.75+.25*n)); gl_FragColor=vec4(mix(vec3(1.),T,vI.x),1.);
}`,
    });
    settBlanding(m, 'demp'); super(maks, ['aM', 'aN'], m, 3, FX_LAG.opak); this.u = u; this.object.receiveShadow = false;
  }
  fyll(M: readonly { x: number; z: number; r: number; styrke: number; t: number; varer: number }[]) { this.toem(); this.slutt = 0; for (const q of M) { this.legg([q.x, q.z, q.r, klem(q.styrke)], [q.t, q.varer, this.r() * 9, 0]); this.slutt = Math.max(this.slutt, q.t + q.varer); } this.ferdig([0, 0, 0], 2); }
  sett(tau: number) { this.u.uTau.value = Math.min(tau, this.slutt); this.object.visible = this.n > 0 && tau > 0; }
}
