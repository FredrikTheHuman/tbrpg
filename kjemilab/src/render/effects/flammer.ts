/**
 * Flammer som strålefulgte volumer. Alle har origo der brennstoffet kommer ut (brennermunning, vekefot,
 * flistupp) og står alltid loddrett i verden, også når verktøyet de sitter på vippes.
 */
import { Group, PlaneGeometry, Mesh, PointLight, Quaternion, ShaderMaterial, Vector2, Vector3, type Object3D } from 'three';
import { antallSteg, Profil, PROFIL_GLSL, FX, FX_LAG, FX_ORDEN, fxUniforms, klem, mot, mykt, rgb, settBlanding, slump, v3, Volum, type Effekt, type Rgb } from './felles.ts';
import { FELLES } from './glsl.ts';

const _q = new Quaternion();
export function settLoddrett(o: Object3D) {
  if (!o.parent) return;
  o.parent.getWorldQuaternion(_q); o.quaternion.copy(_q.invert());
}

/** Langsom, jevn støy i tid for flakking: sum av sinuser med innbyrdes irrasjonale frekvenser. */
export const flakk = (t: number, fase = 0) =>
  0.5 * Math.sin(t * 7.13 + fase) + 0.3 * Math.sin(t * 11.71 + fase * 1.7 + 1.3) + 0.2 * Math.sin(t * 17.93 + fase * 0.6 + 4.1);

// ================================================================ bunsenbrenner

const BUNSEN = /* glsl */ `
uniform float uLuft,uGass,uTenn,uTak,uSaltS,uRor; uniform vec3 uSalt,uSaltF; uniform vec2 uVind;
/* Strømlinjene mot en plate over brenneren: under platen bøyer gassen utover og flammen brer seg. */
vec3 platestrom(vec3 p){
  if(uTak<=0.) return p;
  float L=max(1.5,uTak*.45), k=clamp((uTak-p.y)/L,0.,1.);
  float r=length(p.xz), re=r*sqrt(k);
  return vec3(p.xz*(re/max(r,1e-4)),p.y+(r-re)).xzy;
}
vec4 volum(vec3 ro, vec3 rd, float t0, float t1, float j){
  ro*=100.; t0*=100.; t1*=100.;
  float apen=smoothstep(.22,.75,uLuft), sot=smoothstep(.62,.04,uLuft);
  float g=max(uGass,.05), H=uTenn*mix(17.5,12.2,apen)*pow(g,.72), Hi=uTenn*mix(7.5,3.9,smoothstep(.3,1.,uLuft))*pow(g,.95);
  float RB=uRor, tid=uTid;
  vec3 sum=vec3(0.); float skygge=0.;

  /* ---- ytre kappe, lysende sot og saltfarge */
  float Rm=uTak>0.?uBMaks.x*100.:RB*4.2;
  vec2 c=sylinder(ro,rd,Rm); float a=max(t0,c.x), b=min(t1,c.y);
  if(b>a){
    float ds=(b-a)/float(STEG), dF=0., t=a; bool har=false;
    for(int i=0;i<=STEG;i++){
      float tn=clamp(a+ds*(float(i)-1.+j),a,b);
      vec3 p0=ro+rd*tn, p=platestrom(p0);
      if((uTak>0.&&p0.y>uTak)||p.y<-.1||p.y>H*1.35){ har=false; t=tn; continue; }
      float s=clamp(p.y/H,0.,1.35);
      /* slingring som vandrer oppover, sterkest for den late gule flammen */
      float amp=mix(1.35,.30,apen);
      vec3 w=stoy3(vec3(.13+tid*.05,p.y*.022-tid*mix(.75,1.9,apen),.37));
      vec2 xz=p.xz-uVind*p.y*p.y*.02-w.xz*amp*pow(s,1.4);
      float n=stoy1(vec3(xz.x*.11,p.y*.045-tid*mix(1.1,2.6,apen),xz.y*.11));
      float topp=H*(1.+w.y*mix(.22,.10,apen));
      float q=clamp(p.y/topp,0.,1.);
      float R=RB*(1.04+mix(1.35,1.05,apen)*smoothstep(0.,mix(.38,.30,apen),q))*pow(1.-q,mix(.62,.72,apen));
      float r=length(xz), d=r-R-n*mix(.55,.20,apen)*(.15+q);
      if(har){
        float l=tn-t, y=p.y;
        /* kappen: CO og H2 brenner ferdig i luft. Svak, blåfiolett, lysest i kanten */
        float bl=smoothstep(1.08,.55,q)*smoothstep(-.1,.6,y);
        float ka=skall(dF,d,.30)*.050+skall(dF,d,.10)*.055;
        float inne=smoothstep(.15,-.5,.5*(d+dF));
        sum+=l*bl*(vec3(.17,.23,1.)*ka*mix(.7,1.9,apen)+vec3(.09,.20,1.)*inne*.030*apen);
        /* lukket luftring: glødende sot. Mørk kjerne av uforbrent gass nederst */
        float dyp=-.5*(d+dF);
        float st=mix(.10,.62,smoothstep(.08,.55,uLuft));
        float opp=smoothstep(st,st+.34,q);
        float kj=mix(smoothstep(RB*1.25,RB*.35,dyp),1.,smoothstep(.30,.62,q));
        float so=sot*opp*kj*smoothstep(-.05,.42,dyp)*smoothstep(1.02,.80,q);
        so*=.80+.55*n;
        float het=clamp(dyp/(RB*1.4),0.,1.)*(1.-.45*q);
        sum+=l*so*mix(vec3(3.5,1.20,.07),vec3(6.6,3.75,.62),het);
        skygge+=l*so*.10;
        /* blå rand nederst på den gule flammen */
        sum+=l*sot*vec3(.10,.26,1.)*skall(dF,d,.11)*1.1*smoothstep(.34,.02,q);
        /* metallsalt: linjelyset oppstår der saltet fordamper, og følger gassen oppover */
        if(uSaltS>0.){
          vec3 m=.5*(p0+ro+rd*t)-uSalt; float dy=m.y;
          vec2 e=m.xz+uSalt.xz-mix(uSalt.xz,uSalt.xz*.25+w.xz*amp*.7,smoothstep(0.,6.,dy));
          float wr=.17+.155*max(dy,0.)*(1.+.35*n);
          float pl=exp(-dot(e,e)/(wr*wr))*smoothstep(-.16,.16,dy)/(.16+wr);
          float ut=1.-smoothstep(H*.80,H*1.22,y+n*1.6);
          pl*=ut*(.72+.75*stoy1(vec3(m.x*.35,y*.10-tid*2.7,m.z*.35)))*smoothstep(.9,-.15,.5*(d+dF));
          float naer=1.+2.2*exp(-dot(m,m)*7.);
          sum+=l*uSaltS*pl*naer*uSaltF*1.15; skygge+=l*uSaltS*pl*.30;
        }
      }
      dF=d; t=tn; har=true;
    }
  }
  /* ---- indre kjegle: tynn reaksjonssone der den ferdigblandede gassen brenner */
  if(apen>.01){
    c=sylinder(ro,rd,RB*1.35); a=max(t0,c.x); b=min(t1,c.y);
    if(b>a){
      float ds=(b-a)/float(STEGI), dF=0., t=a; bool har=false;
      float tall=1./sqrt(1.+(RB*RB)/(Hi*Hi));
      for(int i=0;i<=STEGI;i++){
        float tn=clamp(a+ds*(float(i)-1.+j),a,b);
        vec3 p=ro+rd*tn;
        if(p.y<0.||p.y>Hi*1.25||(uTak>0.&&p.y>uTak)){ har=false; t=tn; continue; }
        vec3 w=stoy3(vec3(.71,p.y*.05-tid*3.1,.2));
        float hi=Hi*(1.+.05*w.y), q=p.y/hi;
        float r=length(p.xz-w.xz*.07*q*q);
        float n=stoy1(vec3(p.x*.25,p.y*.12-tid*4.,p.z*.25));
        float d=(r-RB*.97*(1.-pow(clamp(q,0.,1.4),1.22)))*tall+n*.018*q;
        if(q>1.) d=max(d,length(vec2(r,p.y-hi)));
        if(har){
          float l=tn-t, rot=smoothstep(0.,.14,p.y);
          float k=skall(dF,d,.030);
          float gl=skall(dF,d,.11);
          sum+=l*apen*rot*(vec3(.075,.50,1.)*k*13.*(1.+.35*q)+vec3(.05,.20,1.)*gl*.8);
        }
        dF=d; t=tn; har=true;
      }
    }
  }
  return vec4(sum*uLysskala*smoothstep(0.,.25,uTenn),1.-exp(-skygge));
}`;

export interface BunsenParams {
  paa: boolean;
  /** 0 = luftringen lukket (gul, sotende), 1 = helt åpen (blå, brusende). */
  luft: number;
  /** Gassmengde 0..1. */
  gass: number;
  /** Høyde i meter fra munningen til en plate/kolbe over flammen, 0 = fritt. */
  tak: number;
  /** Trekk i xz, ca. −1..1. */
  vindX: number; vindZ: number;
  /** Flammetest: grunnstoffsymbol, hex eller lineær rgb, og styrke 0..1. */
  saltfarge: string | Rgb | undefined;
  salt: number;
  /** Hvor tråden er, meter fra munningen. */
  saltX: number; saltY: number; saltZ: number;
}

export class Bunsenflamme implements Effekt<BunsenParams> {
  readonly object = new Group();
  readonly lys = new PointLight(0xffffff, 0, 3, 2);
  readonly p: BunsenParams = { paa: true, luft: 1, gass: 1, tak: 0, vindX: 0, vindZ: 0, saltfarge: undefined, salt: 0, saltX: 0.004, saltY: 0.03, saltZ: 0 };
  /** 0..1, for lyd og oppvarming */
  tent = 0;
  private readonly vol: Volum;
  private t = 0;
  private salt = 0;
  private min = v3(); private maks = v3();
  constructor(ror = 0.0065) {
    this.vol = new Volum(BUNSEN, {
      min: v3(-0.035, -0.001, -0.035), maks: v3(0.035, 0.24, 0.035), orden: FX_ORDEN.flamme,
      defines: { STEG: antallSteg(30), STEGI: antallSteg(18) },
      uniforms: { uLuft: { value: 1 }, uGass: { value: 1 }, uTenn: { value: 0 }, uTak: { value: 0 }, uSaltS: { value: 0 }, uRor: { value: ror * 100 }, uSalt: { value: v3() }, uSaltF: { value: v3() }, uVind: { value: new Vector2() } },
    });
    this.object.add(this.vol, this.lys);
  }
  /** Høyden på flammen i meter slik den er nå. */
  get hoyde() { return this.tent * (0.175 - 0.053 * mykt(0.22, 0.75, this.p.luft)) * Math.pow(Math.max(0.05, this.p.gass), 0.72); }
  update(dt: number, params?: Partial<BunsenParams>) {
    const p = Object.assign(this.p, params), u = this.vol.u;
    settLoddrett(this.object);
    this.t += dt;
    this.tent = mot(this.tent, p.paa && p.gass > 0.01 ? 1 : 0, dt, p.paa ? 0.09 : 0.05);
    this.salt = mot(this.salt, p.salt, dt, p.salt > this.salt ? 0.18 : 0.35);
    this.vol.visible = this.tent > 0.01;
    u.uTid.value = this.t; u.uLuft.value = p.luft; u.uGass.value = p.gass; u.uTenn.value = this.tent; u.uTak.value = p.tak * 100;
    u.uSaltS.value = this.salt; rgb(p.saltfarge, u.uSaltF.value); (u.uSalt.value as Vector3).set(p.saltX * 100, p.saltY * 100, p.saltZ * 100);
    u.uVind.value.set(p.vindX, p.vindZ);
    const r = p.tak > 0 ? 0.075 : 0.042, h = p.tak > 0 ? p.tak : 0.25;
    this.vol.settBoks(this.min.set(-r, -0.001, -r), this.maks.set(r, h, r));
    // Lysstyrken følger flammens areal ganger radians, så en gul flamme lyser opp rommet og en blå nesten ikke.
    const gul = mykt(0.62, 0.04, p.luft), f = 1 + 0.09 * flakk(this.t), F = u.uSaltF.value as Vector3, s = this.salt * 0.0035;
    const g = gul * 0.012 * p.gass, b = (1 - gul) * 0.0006 * p.gass;
    const R = g + b * 0.3 + F.x * s, G = g * 0.46 + b * 0.6 + F.y * s, B = g * 0.09 + b * 1.2 + F.z * s, m = Math.max(R, G, B, 1e-9);
    this.lys.color.setRGB(R / m, G / m, B / m);
    this.lys.intensity = m * f * this.tent * FX.uLysskala.value;
    this.lys.position.y = p.tak > 0 ? p.tak * 0.6 : this.hoyde * 0.5;
  }
  dispose() { this.vol.dispose(); this.lys.dispose(); }
}

// ================================================================ stearinlys, telys, sprit, fyrstikk

const LYS = /* glsl */ `
uniform float uH,uR,uGul,uBlaa,uTenn,uUro,uVeke; uniform vec2 uVind; uniform vec3 uFargeInn;
vec4 volum(vec3 ro, vec3 rd, float t0, float t1, float j){
  ro*=100.; t0*=100.; t1*=100.;
  float H=uH*uTenn, tid=uTid; vec3 sum=vec3(0.); float skygge=0.;
  vec2 c=sylinder(ro,rd,uR*(1.7+uUro*1.5)); float a=max(t0,c.x), b=min(t1,c.y);
  if(b<=a) discard;
  float ds=(b-a)/float(STEG), dF=0., t=a; bool har=false;
  for(int i=0;i<=STEG;i++){
    float tn=clamp(a+ds*(float(i)-1.+j),a,b);
    vec3 p=ro+rd*tn; float s=p.y/H;
    if(s<-.02||s>1.2){ har=false; t=tn; continue; }
    vec3 w=stoy3(vec3(.21+tid*.07,p.y*.045/uH*3.-tid*1.15,.63));
    float bue=s*s;
    vec2 xz=p.xz-(uVind*H*.35+w.xz*uR*(.10+1.5*uUro))*bue;
    float topp=1.+w.y*(.03+.35*uUro), q=clamp(s/topp,0.,1.);
    /* dråpeform: bratt nederst, bredest i nedre tredel, spiss øverst */
    float R=uR*2.40*pow(q,.46)*pow(1.-q,.90);
    float n=stoy1(vec3(xz.x*.16/uR,p.y*.12/uR-tid*2.1,xz.y*.16/uR));
    float r=length(xz), d=(r-R)-n*uR*uUro*(.3+q*1.2);
    if(har){
      float l=tn-t, dyp=clamp(-.5*(d+dF)/uR,0.,1.), rr=clamp(r/max(R,.02),0.,1.);
      /* mørk sone av voksdamp rundt veken, åpner seg oppover */
      float kj=mix(smoothstep(.15,.95,rr)*.55,1.,smoothstep(uVeke,uVeke+.34,q));
      float sot=uGul*smoothstep(.05,.44,q)*kj*smoothstep(0.,.36,dyp)*(1.-.35*smoothstep(.72,1.,q));
      float het=clamp(dyp*1.5,0.,1.)*(1.-.42*smoothstep(.45,1.,q));
      sum+=l/uR*sot*mix(vec3(3.7,1.38,.10),vec3(7.8,4.5,.96),het);
      skygge+=l/uR*sot*.16;
      /* blå reaksjonssone: skålen nederst */
      float ba=skall(dF,d,.10*uR+.012);
      sum+=l/uR*uBlaa*uFargeInn*ba*mix(smoothstep(.30,.02,q),smoothstep(1.02,.25,q),clamp(1.-uGul*1.6,0.,1.));
      sum+=l/uR*uBlaa*(1.-clamp(uGul*1.6,0.,1.))*vec3(.05,.10,.55)*smoothstep(0.,.5,dyp)*.10*(1.-q);
    }
    dF=d; t=tn; har=true;
  }
  return vec4(sum*uLysskala*smoothstep(0.,.3,uTenn),1.-exp(-skygge));
}`;

export type Lystype = 'stearinlys' | 'telys' | 'sprit' | 'fyrstikk' | 'lighter';
const LYSTYPER: Record<Lystype, { H: number; R: number; gul: number; blaa: number; uro: number; veke: number; farge: Rgb; cd: number }> = {
  stearinlys: { H: 3.9, R: 0.52, gul: 1.0, blaa: 0.42, uro: 0.0, veke: 0.10, farge: [0.10, 0.30, 1.0], cd: 0.0062 },
  telys: { H: 2.3, R: 0.42, gul: 0.95, blaa: 0.42, uro: 0.0, veke: 0.10, farge: [0.10, 0.30, 1.0], cd: 0.0036 },
  // Etanol brenner nesten uten sot: svak blå kappe med et hint av gult øverst.
  sprit: { H: 5.6, R: 0.95, gul: 0.02, blaa: 0.30, uro: 0.14, veke: 0.42, farge: [0.10, 0.22, 1.0], cd: 0.0006 },
  fyrstikk: { H: 2.7, R: 0.52, gul: 0.95, blaa: 0.45, uro: 0.07, veke: 0.04, farge: [0.12, 0.28, 1.0], cd: 0.0048 },
  lighter: { H: 2.6, R: 0.40, gul: 0.9, blaa: 0.9, uro: 0.03, veke: 0.12, farge: [0.10, 0.32, 1.0], cd: 0.0040 },
};
export interface LysParams { paa: boolean; /** Skalerer flammen, 1 = normal. */ styrke: number; vindX: number; vindZ: number; /** 0..1 ekstra uro (trekk, pust). */ uro: number }

/** Stearinlys, telys, spritbrenner, fyrstikk og lighter. Origo ved vekens fot. */
export class Lysflamme implements Effekt<LysParams> {
  readonly object = new Group();
  readonly lys = new PointLight(0xffffff, 0, 4, 2);
  readonly p: LysParams = { paa: true, styrke: 1, vindX: 0, vindZ: 0, uro: 0 };
  tent = 0;
  private readonly vol: Volum;
  private readonly d;
  private t: number;
  constructor(readonly type: Lystype = 'stearinlys', fro = 1) {
    this.d = LYSTYPER[type];
    this.t = slump(fro)() * 50;
    const r = (this.d.R * 2.6) / 100, h = (this.d.H * 1.45) / 100;
    this.vol = new Volum(LYS, {
      min: v3(-r, -0.001, -r), maks: v3(r, h, r), orden: FX_ORDEN.flamme, defines: { STEG: antallSteg(22) },
      uniforms: { uH: { value: this.d.H }, uR: { value: this.d.R }, uGul: { value: this.d.gul }, uBlaa: { value: this.d.blaa }, uTenn: { value: 0 }, uUro: { value: this.d.uro }, uVeke: { value: this.d.veke }, uVind: { value: new Vector2() }, uFargeInn: { value: v3(...this.d.farge) } },
    });
    const gul = klem(this.d.gul * 1.4);
    this.lys.color.setRGB(0.25 + 0.75 * gul, 0.4 + 0.08 * gul, 1 - 0.88 * gul);
    this.object.add(this.vol, this.lys);
  }
  update(dt: number, params?: Partial<LysParams>) {
    const p = Object.assign(this.p, params), u = this.vol.u;
    settLoddrett(this.object);
    this.t += dt;
    this.tent = mot(this.tent, p.paa ? p.styrke : 0, dt, p.paa ? 0.16 : 0.045);
    this.vol.visible = this.tent > 0.02;
    const f = flakk(this.t * (0.35 + p.uro), 2);
    u.uTid.value = this.t; u.uTenn.value = this.tent * (1 + 0.03 * f); u.uUro.value = this.d.uro + p.uro * 0.35;
    u.uVind.value.set(p.vindX, p.vindZ);
    this.lys.intensity = this.d.cd * this.tent * (1 + (0.04 + 0.12 * p.uro) * f) * FX.uLysskala.value;
    this.lys.position.set(p.vindX * 0.004, (this.d.H * 0.55 * this.tent) / 100, p.vindZ * 0.004);
  }
  dispose() { this.vol.dispose(); this.lys.dispose(); }
}

// ================================================================ turbulent flamme (treflis, sprit i skål, stor brann)

const TURB = /* glsl */ `
uniform float uH,uR,uTenn,uSot,uFart,uDybdeS; uniform vec2 uVind,uKant; uniform vec3 uTone,uBlaaF; uniform float uBlaa,uStyrke,uEgen;
vec4 volum(vec3 ro, vec3 rd, float t0, float t1, float j){
  /* i en tett skål ses bare det av flammen som ikke er bak veggen: over kanten, eller inn gjennom åpningen */
  if(uKant.y>0.){ float tk=(uKant.x-ro.y)/(abs(rd.y)<1e-5?1e-5:rd.y); if(rd.y>0.) t0=max(t0,tk); else if(tk<=0.||length(ro.xz+rd.xz*tk)>uKant.y) t1=min(t1,tk); if(t1<=t0) discard; }
  /* regn i enheter av flammens radius */
  float S=1./uR; ro*=S; t0*=S; t1*=S;
  float H=uH*S*max(uTenn,.02), tid=uTid;
  vec2 c=sylinder(ro,rd,uBMaks.x*S); float a=max(t0,c.x), b=min(t1,c.y);
  if(b<=a) discard;
  float ds=(b-a)/float(STEG), T=1.; vec3 sum=vec3(0.);
  for(int i=0;i<STEG;i++){
    vec3 p=ro+rd*(a+ds*(float(i)+j));
    float s=p.y/H; if(s<-.12||s>1.45) continue;
    float sk=clamp(s,0.,1.3);
    p.xz-=uVind*sk*sk*H*.4;
    float v=tid*uFart*S;
    /* store virvler flytter flammen, små river den opp i tunger */
    vec3 w=stoy3(vec3(p.x*.10,p.y*.075-v*.055,p.z*.10)+.17);
    vec3 q=p+w*vec3(1.25,.8,1.25)*(.12+sk*1.25);
    float n=stoy1(vec3(q.x*.20,q.y*.105-v*.10,q.z*.20)+.5);
    float n2=stoy1(vec3(q.x*.46,q.y*.19-v*.17,q.z*.46));
    float n3=stoy1(vec3(q.x*.95,q.y*.33-v*.30,q.z*.95)+.3);
    float r=length(q.xz);
    float R=mix(1.,.82,sk)*pow(max(1.-sk*.80,0.),.75)*smoothstep(-.12,.10,s);
    float f=R-r+(n*.95+n2*.48+n3*.22)*(.18+sk*1.0)-smoothstep(.55,1.4,sk)*.55;
    if(f<-.2) continue;
    float kant=smoothstep(-.02,.30,f);
    float kjerne=1.-.72*smoothstep(.25,.95,f)*smoothstep(.55,.05,sk);
    /* sotet ligger i tynne, foldede flak: lyst der støyen skifter fortegn */
    float fold=1.-abs(n2*1.5+n3*.9+n*.35); float flak=.16+1.9*pow(clamp(fold,0.,1.),2.6);
    float sot=uSot*kant*kjerne*flak*smoothstep(-.02,.16,s);
    float het=clamp(f*1.35,0.,1.)*(1.-.5*sk);
    vec3 e=mix(vec3(2.1,.50,.0),vec3(4.8,2.55,.09),het); e=mix(e*uTone,uTone*(e.x+e.y)*.6,uEgen)*sot;
    float d1=(f-.05)/.11; e+=uBlaaF*uBlaa*(exp(-d1*d1)*1.15+kant*.10)*smoothstep(1.25,.15,sk);
    float k=sot*uDybdeS*ds;
    sum+=T*e*ds*uStyrke; T*=exp(-k);
  }
  return vec4(sum*uLysskala*smoothstep(0.,.3,uTenn),1.-T);
}`;

export interface TurbulentParams {
  /** 0..1(+) */ styrke: number;
  /** meter */ hoyde: number; radius: number;
  /** 0 = ren blå gassflamme, 1 = gul sotflamme. */ sot: number;
  /** Fargetone fra metallsalter, 'Sr' osv. Utelatt: vanlig flamme. */ farge: string | Rgb | undefined;
  /** Flammens egen farge i stedet for gulglød, f.eks. hvit metallflamme. */ tone?: Rgb;
  /** Brennende magnesium: så sterkt lys at flammen bare ses som hvitt. */ blender?: boolean;
  /** Tett skål rundt foten av flammen: høyden til kanten over bunnen av flammen, og radien i åpningen. */ kant?: { y: number; r: number };
  vindX: number; vindZ: number;
}

/** Urolig diffusjonsflamme: brennende treflis, etanol i skål, metallpulver med salt, stor flamme. Origo midt i bunnen. */
export class Turbulentflamme implements Effekt<TurbulentParams> {
  readonly object = new Group();
  readonly lys = new PointLight(0xffa040, 0, 6, 2);
  readonly p: TurbulentParams;
  tent = 0;
  readonly vol: Volum;
  protected t: number;
  private min = v3(); private maks = v3();
  constructor(o: Partial<TurbulentParams> = {}, fro = 3) {
    this.p = { styrke: 1, hoyde: 0.05, radius: 0.008, sot: 1, farge: undefined, vindX: 0, vindZ: 0, ...o };
    this.t = slump(fro)() * 40;
    this.vol = new Volum(TURB, {
      min: v3(-1, 0, -1), maks: v3(1, 1, 1), orden: FX_ORDEN.flamme, defines: { STEG: antallSteg(46) },
      uniforms: { uH: { value: 0.05 }, uR: { value: 0.008 }, uTenn: { value: 0 }, uSot: { value: 1 }, uFart: { value: 1 }, uDybdeS: { value: 0.35 }, uVind: { value: new Vector2() }, uKant: { value: new Vector2() }, uTone: { value: v3(1, 1, 1) }, uBlaaF: { value: v3(0.12, 0.25, 1) }, uBlaa: { value: 0.4 }, uStyrke: { value: 1 }, uEgen: { value: 0 } },
    });
    this.object.add(this.vol, this.lys);
  }
  update(dt: number, params?: Partial<TurbulentParams>) {
    const p = Object.assign(this.p, params), u = this.vol.u;
    settLoddrett(this.object);
    this.t += dt;
    this.tent = mot(this.tent, p.styrke, dt, p.styrke > this.tent ? 0.12 : 0.18);
    this.vol.visible = this.tent > 0.015;
    // Lufttilstrømningen gir store flammer pulsering med f ≈ 1,5/√D.
    const puls = 1 + 0.07 * Math.sin(this.t * 2 * Math.PI * Math.min(12, 1.5 / Math.sqrt(p.radius * 2))) + 0.06 * flakk(this.t);
    u.uTid.value = this.t; u.uTenn.value = this.tent * puls; u.uH.value = p.hoyde; u.uR.value = p.radius; u.uSot.value = p.sot;
    u.uFart.value = 0.35 + 1.6 * Math.sqrt(p.hoyde); u.uBlaa.value = 0.05 + 0.95 * (1 - p.sot);
    u.uVind.value.set(p.vindX, p.vindZ); u.uKant.value.set(p.kant?.y ?? 0, p.kant?.r ?? 0);
    const tone = u.uTone.value as Vector3, bl = u.uBlaaF.value as Vector3;
    if (p.farge) { rgb(p.farge, bl); tone.set(bl.x * 1.0 + 0.04, bl.y * 1.9 + 0.03, bl.z * 3.2 + 0.02); bl.multiplyScalar(1.6); }
    else { tone.set(1, 1, 1); bl.set(0.12, 0.25, 1); }
    u.uEgen.value = p.tone ? 1 : 0; if (p.tone) tone.set(p.tone[0], p.tone[1], p.tone[2]);
    const r = p.radius * 2.3, h = p.hoyde * 1.45 * Math.max(1, p.styrke);
    this.vol.settBoks(this.min.set(-r, -p.hoyde * 0.1, -r), this.maks.set(r, h, r));
    const A = p.hoyde * p.radius * 1.3 * 6 * p.sot + p.hoyde * p.radius * 0.6;
    if (p.blender) u.uStyrke.value = 4;
    const egen = !!p.tone, cr = tone.x, cg = (egen ? 1 : 0.45) * tone.y, cb = egen ? tone.z : 0.09 * tone.z + (1 - p.sot) * 0.7 * bl.z, m = Math.max(cr, cg, cb, 1e-6);
    this.lys.color.setRGB(cr / m, cg / m, cb / m);
    this.lys.intensity = Math.max(A, p.blender ? 0.9 : 0) * m * this.tent * (1 + 0.13 * flakk(this.t * 1.4, 1)) * FX.uLysskala.value;
    this.lys.position.y = p.hoyde * 0.45;
  }
  dispose() { this.vol.dispose(); this.lys.dispose(); }
}

// ================================================================ flammefront: knallgass, «hvesende flaske», deflagrasjon

const KULE = /* glsl */ `
uniform float uAlder,uR,uStyrke,uSot,uFro; uniform vec3 uF1;
vec4 volum(vec3 ro, vec3 rd, float t0, float t1, float j){
  float S=1./uR; ro*=S; t0*=S; t1*=S;
  /* skall med turbulent rand som utvider seg og stiger */
  float bq=dot(ro,rd), cq=dot(ro,ro)-2.6, h=bq*bq-cq; if(h<0.) discard; h=sqrt(h);
  float a=max(t0,-bq-h), b=min(t1,-bq+h); if(b<=a) discard;
  float ds=(b-a)/float(STEG), T=1.; vec3 sum=vec3(0.);
  for(int i=0;i<STEG;i++){
    vec3 p=ro+rd*(a+ds*(float(i)+j));
    vec3 w=stoy3(p*.16+uFro-vec3(0.,uAlder*.12,0.));
    vec3 q=p+w*(.65+.15*uSot);
    float n=stoy1(q*vec3(.36,.24,.36)+uFro*3.1)*.75+stoy1(q*vec3(.8,.5,.8)+uFro)*.36+stoy1(q*2.1)*.13;
    float r=length(p), f=1.-r+n*(.35+uAlder*.8+uSot*.55);
    if(f<0.) continue;
    float front=exp(-pow((f-.12)/.16,2.));
    float inni=smoothstep(.05,.6,f);
    float kald=smoothstep(.15,1.,uAlder);
    float liv=1.-smoothstep(.35,1.,uAlder+(.5-n)*.35);
    vec3 e=uF1*(front*1.6+inni*.55)*(1.-kald*.8)*(1.-.93*uSot);
    float fold=1.-abs(stoy1(q*.80+w*.12+uFro*2.)*1.5+stoy1(q*1.9)*.45+n*.4);
    e+=uSot*mix(vec3(4.6,2.25,.10),vec3(1.9,.34,.0),clamp(kald+.30-f*.35,0.,1.))*inni*(.09+1.35*pow(clamp(fold,0.,1.),2.2));
    float k=uSot*inni*(1.1+1.9*kald)*ds;
    sum+=T*e*liv*ds; T*=exp(-k*liv);
  }
  return vec4(sum*uStyrke*uLysskala,(1.-T)*uSot);
}`;

/** Kort glimt/ildkule. `utloes()` starter den, og den slukker selv. */
export class Ildkule implements Effekt {
  readonly object = new Group();
  readonly lys = new PointLight(0xffffff, 0, 8, 2);
  private readonly vol: Volum;
  private t = 9;
  private varighet = 0.2;
  private R0 = 0.01; private R1 = 0.03; private stig = 0; private cd = 0; private styrke = 1;
  private min = v3(); private maks = v3();
  constructor() {
    this.vol = new Volum(KULE, {
      min: v3(-1, -1, -1), maks: v3(1, 1, 1), orden: FX_ORDEN.flamme + 1, defines: { STEG: antallSteg(30) },
      uniforms: { uAlder: { value: 0 }, uR: { value: 0.03 }, uStyrke: { value: 1 }, uSot: { value: 0 }, uFro: { value: 0 }, uF1: { value: v3(0.4, 0.6, 1) } },
    });
    this.object.add(this.vol, this.lys); this.vol.visible = false;
  }
  get aktiv() { return this.t < this.varighet; }
  /** radius i meter ved største utbredelse. */
  utloes(o: { radius: number; varighet: number; farge?: Rgb | string; sot?: number; styrke?: number; stig?: number; fro?: number }) {
    this.t = 0; this.varighet = o.varighet; this.R0 = o.radius * 0.25; this.R1 = o.radius; this.stig = o.stig ?? 0; this.styrke = o.styrke ?? 1;
    const u = this.vol.u;
    rgb(o.farge ?? [0.45, 0.62, 1], u.uF1.value); u.uSot.value = o.sot ?? 0; u.uFro.value = (o.fro ?? 1) * 0.317;
    const F = u.uF1.value as Vector3, s = o.sot ?? 0;
    this.lys.color.setRGB(klem(F.x + s), klem(F.y + s * 0.5), klem(F.z + s * 0.1));
    this.cd = o.radius * o.radius * 9 * this.styrke;
  }
  update(dt: number) {
    if (this.t >= this.varighet) { this.vol.visible = false; this.lys.intensity = 0; return; }
    const a = this.t / this.varighet, u = this.vol.u, R = this.R0 + (this.R1 - this.R0) * (1 - Math.pow(1 - a, 3));
    this.vol.visible = true;
    u.uAlder.value = a; u.uR.value = R; u.uStyrke.value = this.styrke * (a < 0.08 ? 0.4 + a * 7.5 : 1);
    this.vol.position.y = this.stig * this.t;
    const b = R * 1.6; this.vol.settBoks(this.min.set(-b, -b, -b), this.maks.set(b, b, b));
    this.lys.position.y = this.vol.position.y;
    this.lys.intensity = this.cd * Math.pow(1 - a, 1.5) * FX.uLysskala.value;
    this.t += dt;
  }
  dispose() { this.vol.dispose(); this.lys.dispose(); }
}

/** Flammefront gjennom et rør eller en flaske fylt med gass/luft-blanding, som i knallgassprøven og «hvesende flaske». */
const FRONT = /* glsl */ `
uniform float uFront,uTykk,uStyrke; uniform vec3 uF1,uF2;
PROFIL
vec4 volum(vec3 ro, vec3 rd, float t0, float t1, float j){
  vec2 c=sylinder(ro,rd,uBMaks.x); float a=max(t0,c.x), b=min(t1,c.y); if(b<=a) discard;
  float ds=(b-a)/float(STEG), R0=uBMaks.x; vec3 sum=vec3(0.);
  for(int i=0;i<STEG;i++){
    vec3 p=ro+rd*(a+ds*(float(i)+j));
    if(p.y<uPY.x||p.y>uPY.y) continue;
    float R=profR(p.y)*.985, r=length(p.xz); if(r>R) continue;
    float n=stoy1(p*(.22/R0)*vec3(1.,.6,1.)+vec3(0.,uTid*1.3,0.));
    float n2=stoy1(p*(.6/R0)+vec3(0.,uTid*2.,.4));
    /* fronten er buet: den går fortest i midten */
    float y=p.y-uFront-(1.-(r*r)/(R*R))*-R*.9-n*R*.8-n2*R*.3;
    float fr=exp(-pow(y/uTykk,2.))*2.2;
    float et=smoothstep(0.,uTykk,y)*exp(-max(y,0.)/(uTykk*7.));
    sum+=(uF1*fr+uF2*et*(.55+.7*n2))*ds/R0;
  }
  return vec4(sum*uStyrke*uLysskala,0.);
}`;

export class Flammefront implements Effekt {
  readonly object = new Group();
  readonly lys = new PointLight(0x88aaff, 0, 4, 2);
  private readonly vol: Volum;
  private t = 9; private varighet = 1; private styrke = 1;
  constructor(readonly profil: Profil) {
    const r = profil.maksR;
    this.vol = new Volum(FRONT.replace('PROFIL', PROFIL_GLSL), {
      min: v3(-r, profil.bunn, -r), maks: v3(r, profil.topp, r), orden: FX_ORDEN.gassrom, defines: { STEG: antallSteg(28) },
      uniforms: { ...profil.uniforms(), uFront: { value: 0 }, uTykk: { value: 0.006 }, uStyrke: { value: 1 }, uF1: { value: v3(0.2, 0.42, 1) }, uF2: { value: v3(0.1, 0.12, 0.45) } },
    });
    this.vol.visible = false; this.object.add(this.vol, this.lys);
  }
  get aktiv() { return this.t < this.varighet; }
  /** Knallgass i et reagensrør: 0,03–0,06 s. Etanoldamp i stor flaske: 1–2 s. */
  utloes(o: { varighet?: number; farge?: Rgb | string; etterglod?: Rgb; styrke?: number } = {}) {
    this.t = 0; this.varighet = o.varighet ?? 0.09; this.styrke = o.styrke ?? 3;
    rgb(o.farge ?? [0.25, 0.48, 1], this.vol.u.uF1.value);
    const e = o.etterglod ?? [0.16, 0.14, 0.4]; (this.vol.u.uF2.value as Vector3).set(e[0], e[1], e[2]);
    const F = this.vol.u.uF1.value as Vector3; this.lys.color.setRGB(klem(F.x), klem(F.y), klem(F.z));
  }
  update(dt: number) {
    if (this.t >= this.varighet) { this.vol.visible = false; this.lys.intensity = 0; return; }
    const a = this.t / this.varighet, P = this.profil, u = this.vol.u, H = P.topp - P.bunn;
    this.vol.visible = true;
    u.uTid.value = this.t; u.uFront.value = P.topp - H * 1.12 * a; u.uTykk.value = P.maksR * 0.42;
    u.uStyrke.value = this.styrke * (1 - mykt(0.8, 1, a));
    this.lys.position.y = u.uFront.value; this.lys.intensity = 0.02 * P.maksR * P.maksR * 100 * this.styrke * FX.uLysskala.value;
    this.t += dt;
  }
  dispose() { this.vol.dispose(); this.lys.dispose(); }
}

// ================================================================ varmeflimmer

const FLIMMER_FRAG = /* glsl */ `
${FELLES}
uniform float uTid,uStyrke,uH; varying vec2 vUv; varying float vPx,vZ;
// Det nærmeste i et lite kryss, så en kantpiksel som er blandet av nært og fjernt, regnes som nær.
float naermest(vec2 p){ return min(min(sceneZ(p+vec2(1.5,1.5)),sceneZ(p-vec2(1.5,1.5))),min(sceneZ(p+vec2(1.5,-1.5)),sceneZ(p+vec2(-1.5,1.5)))); }
void main(){
  if(uHarFarge<.5||uHarDybde<.5) discard;
  vec2 p=vec2(vUv.x-.5,vUv.y); float br=mix(.14,.36,sqrt(p.y));
  float m=smoothstep(br,br*.25,abs(p.x))*smoothstep(0.,.08,p.y)*smoothstep(1.,.35,p.y);
  if(m<.004) discard;
  // Lyset bøyes i den varme lufta, så det som står foran den, er urørt, og det som står bak, flytter seg mer jo lenger bak det er.
  float z=naermest(gl_FragCoord.xy), bak=z-vZ; if(bak<.012) discard;
  vec3 q=vec3(p.x*.55,p.y*.42-uTid*.62/uH*.16,uTid*.11);
  vec3 a=stoy3(q)+.55*stoy3(q*2.3+vec3(.3,-uTid*.12,.1));
  vec2 o=a.xy*vec2(1.,.55)*uStyrke*m*vPx*min(bak,4.)/z;
  if(naermest(gl_FragCoord.xy+o)-vZ<.012) discard; // ellers ble noe foran lufta kopiert inn ved siden av seg selv
  gl_FragColor=vec4(texture2D(uFarge,(gl_FragCoord.xy+o)/uOppl).rgb,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** Bøyd lys gjennom varm luft over en flamme eller plate. Trenger `FX.uFarge`, ligger på FX_LAG.brytning. */
export class Varmeflimmer implements Effekt<{ styrke: number }> {
  readonly object: Mesh<PlaneGeometry, ShaderMaterial>;
  private t = 0; private s = 0; styrke = 1;
  constructor(bredde = 0.09, hoyde = 0.3) {
    const g = new PlaneGeometry(1, 1); g.translate(0, 0.5, 0);
    const m = new ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: fxUniforms({ uTid: { value: 0 }, uStyrke: { value: 0 }, uH: { value: hoyde }, uMaal: { value: new Vector2(bredde, hoyde) } }),
      vertexShader: /* glsl */ `uniform vec2 uMaal; uniform vec2 uOppl; varying vec2 vUv; varying float vPx,vZ;
        void main(){ vUv=uv; vec4 o=viewMatrix*modelMatrix*vec4(0.,0.,0.,1.);
          vec3 opp=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz), h=normalize(cross(opp,normalize(-o.xyz)));
          vec3 v=o.xyz+h*position.x*uMaal.x+opp*position.y*uMaal.y;
          gl_Position=projectionMatrix*vec4(v,1.); vZ=-v.z; vPx=uOppl.y*projectionMatrix[1][1]*.5*.0045; }`,
      fragmentShader: FLIMMER_FRAG,
    });
    settBlanding(m, 'legg-til');
    this.object = new Mesh(g, m); this.object.layers.set(FX_LAG.brytning); this.object.renderOrder = FX_ORDEN.varme; this.object.frustumCulled = false;
    this.object.onBeforeRender = () => { m.depthTest = FX.uHarDybde.value < 0.5; };
  }
  update(dt: number, params?: { styrke?: number }) {
    if (params?.styrke !== undefined) this.styrke = params.styrke;
    this.t += dt; this.s = mot(this.s, this.styrke, dt, 0.5);
    settLoddrett(this.object);
    this.object.material.uniforms.uTid.value = this.t; this.object.material.uniforms.uStyrke.value = this.s * 1.6; this.object.visible = this.s > 0.01;
  }
  dispose() { this.object.geometry.dispose(); this.object.material.dispose(); }
}
