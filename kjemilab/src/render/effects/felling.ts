/** Det som skjer inne i væsken: virvler av farge og bunnfall, krystallsnø («gullregn») og kjemiluminescens. */
import {
  DoubleSide, Group, InstancedBufferAttribute, InstancedBufferGeometry, Matrix4, Mesh, PlaneGeometry, PointLight, ShaderMaterial, Sphere, Vector3, Vector4,
} from 'three';
import { antallSteg, FX, FX_LAG, FX_ORDEN, fxUniforms, klem, mot, Profil, PROFIL_GLSL, rgb, settBlanding, slump, v3, Volum, type Effekt, type Rgb } from './felles.ts';
import { DEKKE_GLSL, FELLES } from './glsl.ts';
import { LINSE_GLSL } from './bobler.ts';

// ================================================================ virvler der dråpen treffer

const VIRVEL = /* glsl */ `
uniform vec4 uT[10]; uniform vec4 uU[10]; uniform vec3 uSigma,uSpredF; uniform float uSpred,uOver,uTau,uSynk,uRot;
${PROFIL_GLSL}
/* Hver dråpe går ned som en virvelring med hale, folder seg og blandes ut. */
float felt(vec3 p){
  vec3 w1=stoy3(p*11.+vec3(0.,uTid*.05,0.)), w2=stoy3(p*31.+w1*.12+vec3(.3,uTid*.08,.1)), w3=stoy3(p*83.+w2*.22+vec3(.1,uTid*.06,.7));
  float s=0.;
  for(int i=0;i<10;i++){
    float t=uT[i].z, A=uT[i].w; if(A<=0.||t>uTau*5.) continue;
    float lang=uU[i].x, k=1.-exp(-t/.55);
    vec3 q=p-vec3(uT[i].x,uOver,uT[i].y);
    if(uRot>.01){ float v=uRot*9.*t*(1.-.5*length(p.xz)/uBMaks.x); float c=cos(v),z=sin(v); q.xz=p.xz; q.xz=mat2(c,-z,z,c)*q.xz-uT[i].xy; }
    float a=min(1.,t*.9);
    q+=w1*(.0014+.0085*a*(1.+uRot))+w2*(.0006+.0046*a)+w3*(.0003+.0012*a);
    float d=lang*k+uSynk*t, y=q.y+d, r=length(q.xz);
    float R=.0016+.0056*sqrt(t), th=.0007+.0021*sqrt(t)*(1.+.9*t/uTau);
    float ring=exp(-dot(vec2(r-R,y),vec2(r-R,y))/(th*th));
    float hr=.0006+.0012*sqrt(t);
    float hale=exp(-r*r/(hr*hr))*smoothstep(-.001,.004,y)*smoothstep(d*1.02+.001,d*.7,y)*.55;
    float V=(R*th*th*20.+hr*hr*d*2.)*1e6;
    s+=A*(ring+hale)*exp(-t/uTau)*.34/max(V,.02);
  }
  float f=1.-abs(w3.x*.95+w2.y*.9), g=1.-abs(w2.z*1.3+w3.z*.35);
  return s*(.10+1.9*pow(clamp(f,0.,1.),5.)+1.1*pow(clamp(g,0.,1.),6.));
}
vec4 volum(vec3 ro, vec3 rd, float t0, float t1, float j){
  vec2 c=sylinder(ro,rd,uBMaks.x); float a=max(t0,c.x), b=min(t1,c.y); if(b<=a) discard;
  float ds=(b-a)/float(STEG), sum=0., T=1.; vec3 lys=vec3(0.);
#ifdef SPREDNING
  vec3 L=miljo(vec3(0.,1.,0.),6.)*.8+miljo(normalize(vec3(-1.,.5,.5)),5.)*.4;
#endif
  for(int i=0;i<STEG;i++){
    vec3 p=ro+rd*(a+ds*(float(i)+j));
    if(p.y>uOver||p.y<uPY.x||length(p.xz)>profR(p.y)) continue;
    float d=felt(p); sum+=d;
#ifdef SPREDNING
    float al=1.-exp(-d*uSpred*100.*ds); lys+=T*al*uSpredF*L*(.55+.45*exp(-felt(p+vec3(-.0015,.003,.001))*uSpred*.5)); T*=1.-al;
#endif
  }
#ifdef SPREDNING
  if(T>.9995) discard; return vec4(lys,1.-T);
#else
  return vec4(exp(-uSigma*sum*ds*100.),1.);
#endif
}`;

export interface VirvelParams {
  /** Væskeoverflate, m. */ overflate: number;
  /** Farget løsning: absorpsjon per cm i fersk dråpe. */ sigma: Rgb;
  /** Bunnfall: spredning per cm (0 = bare farge) og fargen på det. */ felling: number; farge: Rgb | string;
  /** Tidskonstant (s) for at virvelen blandes ut eller farges av. Fenolftalein nær omslag: 0,5–4 s. */ tau: number;
  /** Synkefart m/s for tungt bunnfall. */ synk: number; omroring: number;
}
export class Virvel implements Effekt<VirvelParams> {
  readonly object = new Group();
  readonly p: VirvelParams = { overflate: 0.05, sigma: [0, 0, 0], felling: 0, farge: [0.95, 0.95, 0.95], tau: 2.5, synk: 0.002, omroring: 0 };
  private readonly demp: Volum; private readonly spred: Volum; private i = 0; private t = 0; private r = slump(21); private rot = 0;
  private readonly T = Array.from({ length: 10 }, () => new Vector4()); private readonly U = Array.from({ length: 10 }, () => new Vector4());
  constructor(readonly profil: Profil) {
    const r = profil.maksR, min = v3(-r, profil.bunn, -r), maks = v3(r, profil.topp, r);
    const u = { ...profil.uniforms(), uT: { value: this.T }, uU: { value: this.U }, uSigma: { value: v3() }, uSpredF: { value: v3() }, uSpred: { value: 0 }, uOver: { value: 0 }, uTau: { value: 2 }, uSynk: { value: 0 }, uRot: { value: 0 }, uStegN: { value: r > 0.015 ? 40 : 22 } };
    const st = antallSteg('uStegN');
    this.demp = new Volum(VIRVEL, { min, maks, uniforms: u, blanding: 'demp', orden: FX_ORDEN.iVaeske, defines: { STEG: st } });
    this.spred = new Volum(VIRVEL, { min, maks, uniforms: u, orden: FX_ORDEN.iVaeske + 1, defines: { STEG: st, SPREDNING: 1 } });
    this.object.add(this.demp, this.spred);
  }
  /** En dråpe (mengde 1 ≈ 0,05 mL) treffer overflaten i x, z. Store mengder går dypere. */
  tilsett(x: number, z: number, mengde = 1) {
    const d = this.p.overflate - this.profil.bunn;
    this.T[this.i].set(x, z, 0, mengde); this.U[this.i].x = Math.min(d * 0.8, 0.013 * Math.pow(mengde, 0.33) * (0.8 + 0.6 * this.r())); this.i = (this.i + 1) % 10;
  }
  update(dt: number, params?: Partial<VirvelParams>) {
    const p = Object.assign(this.p, params); this.t += dt; this.rot = mot(this.rot, p.omroring, dt, 0.4);
    let pa = false; for (const v of this.T) if (v.w > 0) { v.z += dt * (1 + 2.5 * this.rot); if (v.z > p.tau * 5) v.w = 0; else pa = true; }
    this.demp.visible = pa && p.sigma[0] + p.sigma[1] + p.sigma[2] > 0; this.spred.visible = pa && p.felling > 0;
    for (const v of [this.demp, this.spred]) {
      const u = v.u; u.uTid.value = this.t; (u.uSigma.value as Vector3).set(p.sigma[0], p.sigma[1], p.sigma[2]); rgb(p.farge, u.uSpredF.value);
      u.uSpred.value = p.felling; u.uOver.value = p.overflate; u.uTau.value = p.tau; u.uSynk.value = p.synk; u.uRot.value = this.rot;
    }
  }
  dispose() { this.demp.dispose(); this.spred.dispose(); }
}

// ================================================================ krystallsnø

export interface KrystallParams {
  /** 0..1 andel av krystallene som vises. */ mengde: number;
  overflate: number; farge: Rgb | string;
  /** mm */ mm: number; /** m/s */ fall: number; omroring: number;
  /** Glans: 1 = speilblanke flak (PbI2), 0,2 = matt snø. */ glans: number;
  sigma: Rgb; n: number;
  /** Lyset fra en selvlysende væske rundt krystallene. */ lys: Rgb;
}
const _m = new Matrix4();
/** Hvor stor del av krystallene effekten skal vise for så mange gram svevende stoff. Flak er et par µm tykke, så det er mange flere av dem per gram. */
export const krystallmengde = (gram: number, flak = false): number => Math.min(1, gram * 8 * (flak ? 6 : 1));
/** Tynne sekskantflak som daler, tipper og blinker: PbI2 («gullregn»), KNO3, benzosyre, AgCl-snø. */
export class Krystallsnoe implements Effekt<KrystallParams> {
  readonly object: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  readonly p: KrystallParams = { mengde: 1, overflate: 0.05, farge: [0.93, 0.50, 0.012], mm: 0.7, fall: 0.007, omroring: 0, glans: 1, sigma: [0.004, 0.001, 0], n: 1.333, lys: [0, 0, 0] };
  private t = 0; private m = 0; private front = 0; private sving = 0;
  constructor(readonly profil: Profil, readonly N = 6000, fro = 4) {
    const r = slump(fro), g = new InstancedBufferGeometry(), q = new PlaneGeometry(2, 2); g.index = q.index; g.setAttribute('position', q.attributes.position);
    const a = new Float32Array(N * 4), b = new Float32Array(N * 4); for (let i = 0; i < N * 4; i++) { a[i] = r(); b[i] = r(); }
    g.setAttribute('aA', new InstancedBufferAttribute(a, 4)); g.setAttribute('aB', new InstancedBufferAttribute(b, 4)); g.instanceCount = 0;
    const u = fxUniforms({ ...profil.uniforms(), uKam: { value: v3() }, uN: { value: 1.333 }, uTid: { value: 0 }, uOver: { value: 0 }, uFall: { value: 0 }, uFront: { value: 0 }, uMm: { value: 0.7 }, uSving: { value: 0 }, uRor: { value: 0 }, uFargeK: { value: v3() }, uLysG: { value: v3() }, uGlans: { value: 1 }, uSigma: { value: v3() }, uLysR: { value: v3(-0.62, 0.62, 0.48).normalize() }, uPiksel: { value: 1000 } });
    const m = new ShaderMaterial({
      transparent: true, depthWrite: false, side: DoubleSide, uniforms: u,
      vertexShader: /* glsl */ `
attribute vec4 aA,aB; uniform vec3 uKam,uLysR; uniform float uTid,uOver,uFall,uFront,uMm,uSving,uRor,uPiksel;
${PROFIL_GLSL}${LINSE_GLSL}${DEKKE_GLSL}
varying vec2 vQ; varying vec3 vN,vV; varying float vA,vVei,vTone;
mat3 rot(vec3 a, float v){ float c=cos(v),s=sin(v),t=1.-c; return mat3(t*a.x*a.x+c,t*a.x*a.y+s*a.z,t*a.x*a.z-s*a.y,t*a.x*a.y-s*a.z,t*a.y*a.y+c,t*a.y*a.z+s*a.x,t*a.x*a.z+s*a.y,t*a.y*a.z-s*a.x,t*a.z*a.z+c); }
void main(){
  float H=uOver-uPY.x-.0008, str=.45+1.1*aB.x*aB.x, v=uFall*mix(.6,1.6,aB.x);
  float y=mod(aA.x*H-v*uTid+H*100.,H);
  y+=uRor*.012*sin(uTid*(2.+aB.y*3.)+aA.y*40.)*smoothstep(0.,.01,y)*smoothstep(H,H-.01,y);
  y=clamp(y,0.,H)+uPY.x+.0006;
  float R=profR(y)*.965;
  float a=aA.y*6.2832+uSving*(1.-.45*aA.z)+.5*sin(uTid*.21+aA.w*30.), r=R*sqrt(aA.z)*(1.+.10*sin(uTid*.33+aA.w*50.));
  r=min(r,R);
  vec3 p=vec3(cos(a)*r,y,sin(a)*r);
  p.xz+=vec2(sin(uTid*1.9+aA.w*60.),cos(uTid*1.6+aA.y*70.))*.0011;
  p.xz*=min(1.,R/max(length(p.xz),1e-5));
  float st,vei; vec3 pp=tilsynelatende(p,uKam,profR(y),st,vei);
  /* flakene daler flatt, men vipper; noen tumler helt rundt */
  vec3 ax=normalize(vec3(cos(aB.z*6.28),.25*(aB.w-.5),sin(aB.z*6.28)));
  float vip=aB.w>.72? uTid*(2.+5.*aB.y)+aA.w*6.28 : (.75+.5*uRor)*sin(uTid*(1.6+3.*aB.y)+aA.w*6.28);
  mat3 M=rot(ax,vip)*rot(vec3(0.,1.,0.),aA.w*6.28);
  float s=uMm*.0005*str, px=s*uPiksel, sk=max(1.,.75/max(px,.05));
  vec3 o=M*vec3(position.x,0.,position.y)*s*sk;
  vN=normalize(mat3(modelMatrix)*(M*vec3(0.,1.,0.)));
  vec4 w=modelMatrix*vec4(pp+o,1.); vV=normalize(cameraPosition-w.xyz);
  vQ=position.xy; vVei=vei*100.; vTone=aB.y; vA=smoothstep(uFront+.004,uFront-.004,y)/(sk*sk);
  gl_Position=skjult(uKam,pp)?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*w;
}`,
      fragmentShader: /* glsl */ `${FELLES}
uniform vec3 uFargeK,uSigma,uLysR,uLysG; uniform float uGlans; varying vec2 vQ; varying vec3 vN,vV; varying float vA,vVei,vTone;
void main(){
  if(uHarDybde>.5&&sceneZ(gl_FragCoord.xy)<1./gl_FragCoord.w-vVei*.01-.003) discard; // noe står foran glasset

  vec2 q=abs(vQ); if(max(q.x*.866+q.y*.5,q.y)>.866||vA<.01) discard;
  vec3 N=normalize(vN); if(dot(N,vV)<0.) N=-N;
  vec3 L=miljo(vec3(0.,1.,0.),6.)*.7+miljo(N,5.)*.6+uLysG;
  vec3 k=mix(uFargeK,uFargeK*uFargeK,vTone*.5);
  vec3 R=reflect(-vV,N); float F=mix(.10,.95,pow(1.-max(dot(N,vV),0.),4.));
  /* speilglimt fra vindu/lampe: kort og sterkt. Blanke, fargede flak (bly(II)jodid) speiler med sin egen farge, som gull: hele flaket lyser opp i det det vender riktig. */
  float nh=max(dot(N,normalize(vV+uLysR)),0.), b=pow(nh,90.), bred=pow(nh,14.), gull=smoothstep(.85,1.,uGlans);
  vec3 kg=mix(vec3(1.),vec3(1.,.72,.16)*(uFargeK/max(max(uFargeK.r,uFargeK.g),.01)*.5+.5),gull); F=mix(F,max(F,.62),gull);
  vec3 c=k*L*mix(.95,.55,gull)+(miljo(R,1.5)*F+b*vec3(22.,18.,10.)*(1.+gull*.6)+bred*gull*vec3(2.6,2.,.8))*mix(mix(vec3(1.),k*1.5,.7),kg,gull)*uGlans;
  c*=exp(-uSigma*vVei);
  gl_FragColor=vec4(c,.93)*vA;
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    });
    settBlanding(m, 'legg-til');
    g.boundingSphere = new Sphere(v3(0, (profil.bunn + profil.topp) / 2, 0), Math.hypot(profil.maksR, (profil.topp - profil.bunn) / 2));
    this.object = new Mesh(g, m); this.object.frustumCulled = false; this.object.layers.set(FX_LAG.effekt); this.object.renderOrder = FX_ORDEN.iVaeske + 2;
    this.object.onBeforeRender = (rr, _s, k) => {
      (u.uKam.value as Vector3).setFromMatrixPosition(k.matrixWorld).applyMatrix4(_m.copy(this.object.matrixWorld).invert());
      u.uPiksel.value = (rr.domElement.height * 0.5 * k.projectionMatrix.elements[5]) / Math.max(0.05, (u.uKam.value as Vector3).length()); m.depthTest = FX.uHarDybde.value < 0.5;
    };
  }
  update(dt: number, params?: Partial<KrystallParams>) {
    const p = Object.assign(this.p, params), u = this.object.material.uniforms;
    this.t += dt * (1 + p.omroring * 1.5); this.sving += dt * p.omroring * 5;
    if (p.mengde > this.m) this.front = p.overflate + 0.01;
    // Når utfellingen er over, synker de siste flakene og væsken klarner ovenfra.
    if (p.mengde >= 0.01) this.m = mot(this.m, p.mengde, dt, 1.2);
    else if (p.omroring < 0.05) { this.front -= dt * p.fall * 0.9; if (this.front < this.profil.bunn) this.m = 0; }
    this.object.geometry.instanceCount = Math.round(this.N * klem(this.m)); this.object.visible = this.m > 0.002 && p.overflate > this.profil.bunn + 0.002;
    u.uTid.value = this.t; u.uSving.value = this.sving; u.uOver.value = p.overflate; u.uFall.value = p.fall; u.uFront.value = this.front; u.uMm.value = p.mm; u.uRor.value = p.omroring;
    rgb(p.farge, u.uFargeK.value); u.uGlans.value = p.glans; (u.uLysG.value as Vector3).set(...p.lys); (u.uSigma.value as Vector3).set(p.sigma[0], p.sigma[1], p.sigma[2]); u.uN.value = Math.max(1.0001, p.n);
  }
  dispose() { this.object.geometry.dispose(); this.object.material.dispose(); }
}

// ================================================================ kjemiluminescens

const GLOD = /* glsl */ `
uniform float uOver,uVirvling; uniform vec3 uFargeG;
${PROFIL_GLSL}
vec4 volum(vec3 ro, vec3 rd, float t0, float t1, float j){
  vec2 c=sylinder(ro,rd,uBMaks.x); float a=max(t0,c.x), b=min(t1,c.y); if(b<=a) discard;
  float ds=(b-a)/float(STEG), s=0., M=.03/uBMaks.x;
  for(int i=0;i<STEG;i++){
    vec3 p=ro+rd*(a+ds*(float(i)+j)); float R=profR(p.y);
    if(p.y>uOver||p.y<uPY.x) continue;
    float k=smoothstep(R,R-ds*.6,length(p.xz)); if(k<=0.) continue;
    vec3 q=p*M; float v=uTid*.35*(1.-length(p.xz)/R*.6), cc=cos(v), sn=sin(v); q.xz=mat2(cc,-sn,sn,cc)*q.xz;
    vec3 w=stoy3(q*6.+vec3(0.,uTid*.05,0.));
    float n=stoy1(q*11.+w*.22), n2=stoy1(q*26.+w*.35+.4);
    float f=pow(clamp(1.-abs(n*1.5+n2*.45),0.,1.),4.);
    s+=k*mix(1.,.28+2.6*f+.5*max(n,0.),uVirvling);
  }
  return vec4(uFargeG*s*ds/(2.*uBMaks.x)*uLysskala,0.);
}`;
export interface GlodParams { styrke: number; farge: Rgb | string; overflate: number; /** 1 = stripete der løsningene nettopp møtes, 0 = jevn glød. */ virvling: number }
export class Volumglod implements Effekt<GlodParams> {
  readonly object = new Group(); readonly lys: PointLight;
  readonly p: GlodParams = { styrke: 0.8, farge: [0.02, 0.17, 1.0], overflate: 0.05, virvling: 0.6 };
  private readonly vol: Volum; private t = 0; private s = 0;
  constructor(readonly profil: Profil) {
    const r = profil.maksR; this.lys = new PointLight(0x4488ff, 0, 3, 2);
    this.vol = new Volum(GLOD, { min: v3(-r, profil.bunn, -r), maks: v3(r, profil.topp, r), orden: FX_ORDEN.iVaeske, defines: { STEG: antallSteg(34) }, uniforms: { ...profil.uniforms(), uOver: { value: 0 }, uVirvling: { value: 0.5 }, uFargeG: { value: v3() } } });
    this.object.add(this.vol, this.lys);
  }
  update(dt: number, params?: Partial<GlodParams>) {
    const p = Object.assign(this.p, params), u = this.vol.u; this.t += dt; this.s = mot(this.s, p.styrke, dt, 0.12); this.vol.visible = this.s > 0.002 && p.virvling > 0;
    u.uTid.value = this.t; u.uOver.value = p.overflate; u.uVirvling.value = p.virvling;
    const F = rgb(p.farge, u.uFargeG.value); this.lys.color.setRGB(klem(F.x), klem(F.y), klem(F.z)); F.multiplyScalar(this.s * 0.07); // væsken lyser selv (egenlys i sporing.glsl.ts); dette er bare stripene
    const h = Math.max(0, p.overflate - this.profil.bunn), r = this.profil.radius(this.profil.bunn + h * 0.5);
    this.lys.position.y = this.profil.bunn + h * 0.6; this.lys.intensity = this.s * 0.7 * 2 * r * h * FX.uLysskala.value;
  }
  dispose() { this.vol.dispose(); this.lys.dispose(); }
}
