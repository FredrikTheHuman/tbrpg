/** Gass, damp og røyk: farget gass inne i glasset, tung gass som renner over kanten, og røyksøyler. */
import { Group, Vector2, Vector3, Vector4 } from 'three';
import { antallSteg, FX_ORDEN, klem, mot, Profil, PROFIL_GLSL, rgb, slump, v3, Volum, type Effekt, type Rgb } from './felles.ts';
import type { P2 } from '../../lab/profiles.ts';

// ================================================================ farget gass i beholderen

/** Felles tetthetsfelt for gassrommet. Tung gass ligger tettest nederst, lett gass øverst. */
const GASSROM = /* glsl */ `
uniform vec3 uSigma,uSpredF; uniform float uBunn,uTopp,uFront,uLag,uUro,uSpred; uniform float uMerk;
${PROFIL_GLSL}
float tetthet(vec3 p, float R){
  float S=.045/uPY.y*6.;
  vec3 q=p*(.10/uMerk);
  vec3 w=stoy3(q*.8+vec3(uTid*.013,-uTid*.021,uTid*.009));
  float n=stoy1(q*1.6+w*.12+vec3(0.,uTid*.03,0.))*.65+stoy1(q*3.7+w*.2-vec3(uTid*.02,0.,0.))*.35;
  float h=(p.y-uBunn)/max(uTopp-uBunn,1e-4);
  float y=uLag>=0.? h : 1.-h;
  /* fronten mellom gass og luft er bølgete og blir utydeligere jo mer det røres i den */
  float fr=smoothstep(uFront+.10+uUro*.12,uFront-.10-uUro*.05,y+n*(.10+.22*uUro));
  float lag=mix(1.,1.5*exp(-1.3*max(y,0.)),abs(uLag));
  return fr*lag*max(0.,1.+n*(.55+uUro));
}
vec4 volum(vec3 ro, vec3 rd, float t0, float t1, float j){
  vec2 c=sylinder(ro,rd,uBMaks.x); float a=max(t0,c.x), b=min(t1,c.y);
  if(b<=a) discard;
  float ds=(b-a)/float(STEG), sum=0.;
  for(int i=0;i<STEG;i++){
    vec3 p=ro+rd*(a+ds*(float(i)+j));
    if(p.y<uBunn||p.y>uTopp) continue;
    float R=profR(p.y), k=smoothstep(R,R-ds*.5-.0001,length(p.xz));
    if(k<=0.) continue;
    sum+=k*tetthet(p,R);
  }
  sum*=ds*100.;
#ifdef SPREDNING
  float alfa=1.-exp(-sum*uSpred);
  vec3 L=miljo(vec3(0.,1.,0.),6.)*.75+miljo(normalize(vec3(-1.,.6,.4)),5.)*.35;
  return vec4(uSpredF*L*alfa,alfa);
#else
  return vec4(exp(-uSigma*sum),1.);
#endif
}`;

export interface GassromParams {
  /** Absorpsjon per cm, lineær sRGB (VesselVisual.gass.sigma). */
  sigma: Rgb;
  /** Væskehøyde i meter: gassen er over denne. */
  bunn: number;
  /** 0..1 hvor stor del av gassrommet som er fylt. */
  fyll: number;
  /** Tetthet relativt til luft (NO2 1,6, Br2 5,5, I2 8,8, Cl2 2,5). */
  relTetthet: number;
  /** 0..1 virvling (reaksjon pågår). */
  uro: number;
  /** Tåke/aerosol per cm (vanndamp, NH4Cl) og fargen på den. */
  taake: number; taakefarge: Rgb;
}

export class Gassrom implements Effekt<GassromParams> {
  readonly object = new Group();
  readonly p: GassromParams = { sigma: [0, 0, 0], bunn: 0, fyll: 1, relTetthet: 1.6, uro: 0.3, taake: 0, taakefarge: [0.9, 0.9, 0.9] };
  private readonly demp: Volum; private readonly spred: Volum;
  private t: number; private fyll = 0;
  constructor(readonly profil: Profil, fro = 1) {
    this.t = slump(fro)() * 100;
    const r = profil.maksR, min = v3(-r, profil.bunn, -r), maks = v3(r, profil.topp, r);
    const u = { ...profil.uniforms(), uSigma: { value: v3() }, uSpredF: { value: v3() }, uBunn: { value: 0 }, uTopp: { value: profil.topp }, uFront: { value: 1 }, uLag: { value: 0 }, uUro: { value: 0.3 }, uSpred: { value: 0 }, uMerk: { value: Math.max(0.018, r) } };
    this.demp = new Volum(GASSROM, { min, maks, uniforms: u, blanding: 'demp', orden: FX_ORDEN.gassrom, defines: { STEG: antallSteg(22) } });
    this.spred = new Volum(GASSROM, { min, maks, uniforms: u, orden: FX_ORDEN.gassrom + 1, defines: { STEG: antallSteg(22), SPREDNING: 1 } });
    this.object.add(this.demp, this.spred);
  }
  update(dt: number, params?: Partial<GassromParams>) {
    const p = Object.assign(this.p, params);
    this.t += dt * (0.6 + 2 * p.uro);
    this.fyll = mot(this.fyll, p.fyll, dt, 0.8);
    const s = p.sigma, har = this.fyll > 0.005 && this.profil.topp - p.bunn > 0.002;
    this.demp.visible = har && s[0] + s[1] + s[2] > 1e-4; this.spred.visible = har && p.taake > 1e-4;
    for (const v of [this.demp, this.spred]) {
      const u = v.u;
      u.uTid.value = this.t; (u.uSigma.value as Vector3).set(s[0], s[1], s[2]); u.uBunn.value = Math.max(this.profil.bunn, p.bunn);
      u.uFront.value = -0.15 + this.fyll * 1.4; u.uLag.value = klem(Math.log(p.relTetthet) * 0.45, -0.7, 0.7); u.uUro.value = p.uro;
      u.uSpred.value = p.taake; rgb(p.taakefarge, u.uSpredF.value);
    }
  }
  dispose() { this.demp.dispose(); this.spred.dispose(); }
}

// ================================================================ røyksøyle

const ROEYK = /* glsl */ `
uniform float uH,uR0,uR1,uTett,uFart,uKruset,uTraad,uUt; uniform vec3 uRf,uLysR; uniform vec2 uVind; uniform vec4 uHist[8];
float hist(float s){ float f=clamp(s,0.,.999)*31.; int i=int(f); float a=uHist[i>>2][i&3]; i++; float b=uHist[i>>2][i&3]; return mix(a,b,fract(f)); }
float felt(vec3 p, int okt){
  float s=p.y/uH; if(s<0.||s>1.) return 0.;
  float h=hist(s); if(h<.004) return 0.;
  float K=1./(uR0*3.+uR1*.55);            /* støyskala følger søylebredden */
  float v=uTid*uFart;
  p.xz-=uVind*s*s*uH*.55;
  float ro=smoothstep(uKruset,uKruset+.45,s);      /* laminær nederst, turbulent over */
  vec3 q=vec3(p.x,p.y-v,p.z)*K*.10;
  vec3 w=stoy3(q*vec3(.7,.45,.7)+.31);
  p.xz+=w.xz*(uR0*.5+uR1*.80)*(.12*smoothstep(0.,.3,s)+ro*.95);
  float R=uR0+(uR1-uR0)*pow(s,.85);
  float r=length(p.xz)/R;
  q=vec3(p.x,p.y-v*.92,p.z)*K*.21+w*.16*ro;
  float n=stoy1(q)*.60; if(okt>1) n+=stoy1(q*2.17+w*.10+.4)*.38; if(okt>2) n+=stoy1(q*4.6+w*.2+.7)*.24+stoy1(q*9.7+.2)*.13;
  float d=.95-r*1.05+n*(.35+1.7*ro);
  d=smoothstep(.0,1.25,d); d*=d*1.5;
  /* tynne slør: tettheten samler seg i foldede flak */
  float fold=1.-abs(n*1.55+w.y*.35);
  d*=mix(1.,pow(clamp(fold,0.,1.),4.)*2.2,uTraad);
  float uttynn=mix(1.,(uR0*uR0)/(R*R),.62);
  return d*h*uttynn*smoothstep(1.,uUt,s)*smoothstep(0.,.015,s);
}
vec4 volum(vec3 ro, vec3 rd, float t0, float t1, float j){
  float ds=(t1-t0)/float(STEG), T=1.; vec3 sum=vec3(0.);
  vec3 amb=miljo(vec3(0.,1.,0.),6.)*.55+miljo(normalize(vec3(rd.x,.15,rd.z)),6.)*.35, sol=miljo(uLysR,4.)*.85;
  float kos=dot(rd,uLysR), fase=.65+.9*pow(max(kos,0.),4.);
  float steg=(uR0+uR1)*.42;
  for(int i=0;i<STEG;i++){
    vec3 p=ro+rd*(t0+ds*(float(i)+j));
    float d=felt(p,3); if(d<.003) continue;
    float k=d*uTett*100.;                      /* per cm → per m */
    float sk=exp(-(felt(p+uLysR*steg*.55,2)+felt(p+uLysR*steg*1.5,1))*uTett*100.*steg*.9);
    float a=1.-exp(-k*ds);
    sum+=T*a*uRf*(amb*(.45+.55*sk)+sol*sk*fase*1.25); T*=1.-a;
    if(T<.01) break;
  }
  if(T>.9995) discard;
  return vec4(sum,1.-T);
}`;

export type Roeyktype = 'damp' | 'nh4cl' | 'mgo' | 'sot' | 'stearin' | 'brun';
const ROEYKTYPER: Record<Roeyktype, { H: number; r0: number; r1: number; tett: number; fart: number; kruset: number; traad: number; farge: Rgb; ut: number }> = {
  // Vanndamp fordamper igjen: tynn, trådete og borte etter 10–15 cm.
  damp: { H: 0.20, r0: 0.020, r1: 0.034, tett: 0.30, fart: 0.16, kruset: 0.05, traad: 0.85, farge: [0.95, 0.96, 0.98], ut: 0.2 },
  nh4cl: { H: 0.26, r0: 0.009, r1: 0.050, tett: 2.6, fart: 0.10, kruset: 0.0, traad: 0.25, farge: [0.92, 0.93, 0.94], ut: 0.35 },
  mgo: { H: 0.45, r0: 0.005, r1: 0.055, tett: 2.6, fart: 0.42, kruset: 0.02, traad: 0.3, farge: [0.95, 0.95, 0.95], ut: 0.25 },
  sot: { H: 0.40, r0: 0.005, r1: 0.036, tett: 1.7, fart: 0.38, kruset: 0.06, traad: 0.55, farge: [0.03, 0.028, 0.026], ut: 0.3 },
  // Slukket stearinlys: en smal, rett tråd som brått krøller seg.
  stearin: { H: 0.34, r0: 0.0016, r1: 0.024, tett: 4.5, fart: 0.22, kruset: 0.34, traad: 0.5, farge: [0.78, 0.79, 0.82], ut: 0.4 },
  brun: { H: 0.30, r0: 0.010, r1: 0.055, tett: 1.5, fart: 0.16, kruset: 0.06, traad: 0.3, farge: [0.42, 0.16, 0.03], ut: 0.3 },
};
export interface RoeykParams { /** 0..1(+) */ rate: number; farge: Rgb | string; vindX: number; vindZ: number; hoyde: number; radius: number; tetthet: number }

export class Roeyk implements Effekt<RoeykParams> {
  readonly object = new Group();
  readonly p: RoeykParams;
  private readonly vol: Volum; private readonly d; private t: number; private rest = 0;
  private readonly hist = Array.from({ length: 8 }, () => new Vector4());
  private min = v3(); private maks = v3();
  constructor(readonly type: Roeyktype = 'damp', fro = 1, o: Partial<RoeykParams> = {}) {
    const d = this.d = ROEYKTYPER[type];
    this.p = { rate: 1, farge: d.farge, vindX: 0, vindZ: 0, hoyde: d.H, radius: d.r0, tetthet: d.tett, ...o };
    this.t = slump(fro)() * 60;
    this.vol = new Volum(ROEYK, {
      min: v3(-1, 0, -1), maks: v3(1, 1, 1), orden: FX_ORDEN.utenfor, defines: { STEG: antallSteg(38) },
      uniforms: { uH: { value: d.H }, uR0: { value: d.r0 }, uR1: { value: d.r1 }, uTett: { value: d.tett }, uFart: { value: d.fart }, uKruset: { value: d.kruset }, uTraad: { value: d.traad }, uUt: { value: d.ut }, uRf: { value: v3() }, uLysR: { value: v3(-0.62, 0.55, 0.55).normalize() }, uVind: { value: new Vector2() }, uHist: { value: this.hist } },
    });
    this.object.add(this.vol);
  }
  /** Fyll hele søylen med en gang (når scenen åpnes midt i et forsøk). */
  fyll() { for (const v of this.hist) v.setScalar(this.p.rate); }
  update(dt: number, params?: Partial<RoeykParams>) {
    const p = Object.assign(this.p, params), u = this.vol.u, d = this.d;
    this.t += dt;
    // Historikken over utslippet flytter seg oppover med strømmen: 32 prøver langs høyden.
    this.rest += dt; const tau = p.hoyde / d.fart / 31;
    let n = Math.min(32, Math.floor(this.rest / tau)); this.rest -= n * tau;
    while (n-- > 0) for (let i = 31; i >= 0; i--) this.hist[i >> 2].setComponent(i & 3, i ? this.hist[(i - 1) >> 2].getComponent((i - 1) & 3) * 0.995 : p.rate);
    let maks = 0; for (const v of this.hist) maks = Math.max(maks, v.x, v.y, v.z, v.w);
    this.vol.visible = maks > 0.01;
    u.uTid.value = this.t; u.uH.value = p.hoyde; u.uR0.value = p.radius; u.uR1.value = Math.max(d.r1, p.radius * 1.5); u.uTett.value = p.tetthet; rgb(p.farge, u.uRf.value); u.uVind.value.set(p.vindX, p.vindZ);
    const b = u.uR1.value * 1.85 + Math.max(Math.abs(p.vindX), Math.abs(p.vindZ)) * p.hoyde * 0.55;
    this.vol.settBoks(this.min.set(-b, 0, -b), this.maks.set(b, p.hoyde, b));
  }
  dispose() { this.vol.dispose(); }
}

// ================================================================ tung gass over kanten

const TUNG = /* glsl */ `
uniform vec3 uSigma,uSpredF; uniform float uSpred,uFrontY,uFrontR,uBredde,uRate,uGulv; uniform vec2 uRetn;
${PROFIL_GLSL}
float felt(vec3 p){
  float r=length(p.xz), v=uTid;
  vec2 e=p.xz/max(r,1e-4);
  float side=smoothstep(uBredde-.35,uBredde+.35,dot(e,uRetn)+.45*stoy1(vec3(e*.23,v*.02)));
  float d=0.;
  if(p.y>uGulv){
    /* teppe nedover utsiden av glasset, tynnere jo fortere det faller */
    float topp=uPY.y, y=clamp(p.y,uPY.x,topp), R=profR(y);
    float fall=clamp((topp-p.y)/topp,0.,1.);
    float n=stoy1(vec3(e*.42,p.y*4.+v*.55))*.6+stoy1(vec3(e*.95,p.y*9.+v*1.05))*.35;
    float w=.0075*(1.+.7*n)*(1.15-.35*fall);
    float x=r-R;
    float ut=exp(-max(x,0.)/(w*.55))*smoothstep(-.0015,.0005,x);
    if(p.y>topp){ float o=length(vec2(x+.004,(p.y-topp)*1.6)); ut=smoothstep(w*1.6,w*.4,o); }
    d=ut*side*smoothstep(uFrontY-.012,uFrontY+.012,p.y+n*.012)*smoothstep(-.42,.55,n+.25*(1.-fall))*mix(1.,.55,fall);
  }
  /* Utover benken: gassen spres som et tynt lag, blandes med luft på veien og går over i ingenting uten synlig kant. */
  float R0=profR(uPY.x+.001);
  vec3 q=vec3(p.x,p.y*1.6,p.z)*5.; float l=max(r,1e-3), uti=clamp((r-R0)/max(uFrontR-R0,.01),0.,1.3);
  vec2 ut=e*(v*.045);
  float n=stoy1(q*.55-vec3(ut.x,-v*.015,ut.y)*2.7)*.6+stoy1(q*1.3-vec3(ut.x,-v*.025,ut.y)*6.)*.3;
  float arm=1.+.45*stoy1(vec3(e*.26,.3+v*.008))+.25*(side-.5);
  float h=(.010+.012*uti)*(1.+.9*n);
  float g=exp(-pow(max(p.y,0.)/max(h,.003),1.35))*exp(-2.3*pow(uti/max(arm,.4),1.5))*smoothstep(1.25,.55,uti/max(arm,.4))*smoothstep(R0-.002,R0+.001,r)*(.72+.75*n)*.42*smoothstep(uBMaks.x*.99,uBMaks.x*.62,r);
#ifdef SPREDNING
  /* tåke er tettere og har synlige valker der den ruller utover */
  g*=.35+1.5*smoothstep(-.35,.6,n+.5*stoy1(q*2.9-vec3(ut.x,-v*.05,ut.y)*13.));
#endif
  g=max(g,0.);
  return (d*.62+g*smoothstep(.0,.03,uFrontR-R0))*uRate;
}
vec4 volum(vec3 ro, vec3 rd, float t0, float t1, float j){
  vec2 c=sylinder(ro,rd,uBMaks.x); t0=max(t0,c.x); t1=min(t1,c.y); if(t1<=t0) discard;
  float ds=(t1-t0)/float(STEG), sum=0., T=1.; vec3 lys=vec3(0.);
  vec3 L=miljo(vec3(0.,1.,0.),6.)*1.0+miljo(normalize(vec3(-1.,.5,.5)),5.)*.55;
  for(int i=0;i<STEG;i++){
    vec3 p=ro+rd*(t0+ds*(float(i)+j)); if(p.y<0.) continue;
    float d=max(felt(p),0.); if(d<.002) continue;
    sum+=d;
#ifdef SPREDNING
    float o=max(felt(p+vec3(-.003,.005,.003)),0.);
    float a=1.-exp(-d*uSpred*100.*ds); lys+=T*a*uSpredF*L*(.36+.80*exp(-o*uSpred*.75)); T*=1.-a;
#endif
  }
#ifdef SPREDNING
  if(T>.9995) discard; return vec4(lys,1.-T);
#else
  return vec4(exp(-uSigma*sum*ds*100.),1.);
#endif
}`;

export interface TunggassParams { /** 0..1 */ rate: number; sigma: Rgb; taake: number; taakefarge: Rgb; /** Retning gassen helles mot; utelatt lengde 0 = rundt hele kanten. */ retnX: number; retnZ: number }

/** Gass tyngre enn luft som renner over kanten, ned langs glasset og utover benken (Br2, NO2, CO2-tåke fra tørris). */
export class Tunggass implements Effekt<TunggassParams> {
  readonly object = new Group();
  readonly p: TunggassParams = { rate: 0, sigma: [0, 0, 0], taake: 0, taakefarge: [0.92, 0.94, 0.96], retnX: 0, retnZ: 0 };
  private readonly demp: Volum; private readonly spred: Volum; private readonly profil: Profil;
  private t = 0; private rate = 0; private frontY: number; private frontR: number;
  constructor(outer: readonly P2[], readonly rekkevidde = 0.13) {
    // Undersiden (r = 0 → fotkant) hopper vi over: gassen følger veggen fra benken og opp.
    let i = 0; while (i < outer.length - 2 && outer[i + 1][1] <= outer[0][1] + 1e-6) i++;
    const P = this.profil = new Profil(outer.slice(i).filter((q, k, a) => k === 0 || q[1] > a[k - 1][1]));
    this.frontY = P.topp; this.frontR = P.radius(P.bunn);
    const min = v3(-rekkevidde, 0, -rekkevidde), maks = v3(rekkevidde, P.topp + 0.015, rekkevidde);
    const u = { ...P.uniforms(), uSigma: { value: v3() }, uSpredF: { value: v3() }, uSpred: { value: 0 }, uFrontY: { value: P.topp }, uFrontR: { value: 0 }, uBredde: { value: -1.5 }, uRate: { value: 0 }, uGulv: { value: 0.0 }, uRetn: { value: new Vector2(1, 0) } };
    this.demp = new Volum(TUNG, { min, maks, uniforms: u, blanding: 'demp', orden: FX_ORDEN.utenfor - 2, defines: { STEG: antallSteg(56) } });
    this.spred = new Volum(TUNG, { min, maks, uniforms: u, orden: FX_ORDEN.utenfor - 1, defines: { STEG: antallSteg(56), SPREDNING: 1 } });
    this.object.add(this.demp, this.spred);
  }
  update(dt: number, params?: Partial<TunggassParams>) {
    const p = Object.assign(this.p, params), P = this.profil;
    this.t += dt; this.rate = mot(this.rate, p.rate, dt, p.rate > this.rate ? 0.5 : 1.6);
    if (p.rate > 0.02) { this.frontY = Math.max(-0.03, this.frontY - dt * 0.16); if (this.frontY < 0.005) this.frontR = mot(this.frontR, this.rekkevidde * 0.93, dt, 2.2); }
    else if (this.rate < 0.02) { this.frontY = P.topp; this.frontR = P.radius(P.bunn); }
    const s = p.sigma, pa = this.rate > 0.01;
    this.demp.visible = pa && s[0] + s[1] + s[2] > 1e-4; this.spred.visible = pa && p.taake > 1e-4;
    const l = Math.hypot(p.retnX, p.retnZ);
    for (const v of [this.demp, this.spred]) {
      const u = v.u; u.uTid.value = this.t; (u.uSigma.value as Vector3).set(s[0], s[1], s[2]); rgb(p.taakefarge, u.uSpredF.value); u.uSpred.value = p.taake;
      u.uFrontY.value = this.frontY; u.uFrontR.value = this.frontR; u.uRate.value = this.rate; u.uBredde.value = l > 0 ? 0.35 : -1.5;
      if (l > 0) u.uRetn.value.set(p.retnX / l, p.retnZ / l);
    }
  }
  dispose() { this.demp.dispose(); this.spred.dispose(); this.profil.dispose(); }
}
