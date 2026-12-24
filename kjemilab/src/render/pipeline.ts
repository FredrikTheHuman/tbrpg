/**
 * Opptegningen, fra opak HDR til ferdig bilde.
 *
 *   lag 0  alt opakt: rom, utstyr, faste stoffer (+ skyggekart fra glass på benken, + GTAO på «høy»)
 *   lag 1  glass: VesselView og rorMesh. Sorteres bakfra og fram; beholdere som dekker hverandre på skjermen,
 *          tegnes i egne trinn med ny kopi av bildet og dybden imellom, så man ser glass gjennom glass
 *   lag 2  halvgjennomsiktige effekter (FX_LAG.effekt). Sorteres sammen med glasset. Effekter med renderOrder < 100
 *          eller med sentrum inne i en beholder tegnes rett før beholderen og sees brutt og farget gjennom den
 *   lag 3  varmeflimmer (FX_LAG.brytning), til slutt
 *   så     glød → dybdeskarphet → AgX → vignett og korn → FXAA/SMAA
 *
 * Effekter leser `FX.uDybde`, `FX.uFarge` og `FX.uMiljo`; pipelinen fyller dem. Alt som ligger på lag 0–3 et sted i `scene`,
 * blir med uten registrering. Ting som skal gjøres hver gang konteksten gjenopprettes, legges i `vedGjenoppretting`.
 */
import {
  Color, CustomBlending, DepthTexture, DstColorFactor, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, DoubleSide, MeshBasicMaterial, Matrix4, Mesh, NearestFilter, NoBlending, NoToneMapping, OrthographicCamera,
  PCFShadowMap, PerspectiveCamera, PlaneGeometry, RGBAFormat, RedFormat, Scene, ShaderMaterial, Sphere, UnsignedByteType, UnsignedIntType, Vector2, Vector3, WebGLRenderer, WebGLRenderTarget, ZeroFactor,
  type DataTexture, type IUniform, type Material, type Object3D, type Texture,
} from 'three';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
import { FXAAShader } from 'three/examples/jsm/shaders/FXAAShader.js';
import { FX, FX_LAG, settKvalitet as settEffektKvalitet } from './effects/felles.ts';
import { gjettKvalitet, NIVAER, type Kvalitetsniva, type Kvalitetsvalg } from './quality.ts';
import { autoStige, fastStige, Gputid, Regulator } from './regulator.ts';
import { settSteg } from './vessel/karmateriale.ts';
import { FELLES, settOmgivelse, type OmgivelseValg } from './vessel/omgivelse.ts';
import { GLASS_LAG, type VesselView } from './vessel/VesselView.ts';

export { FX_LAG, GLASS_LAG };
export type { Kvalitetsvalg, OmgivelseValg };

const VERT = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
const post = (f: string, u: Record<string, IUniform>, o: Record<string, unknown> = {}) => new ShaderMaterial({ vertexShader: VERT, fragmentShader: 'varying vec2 vUv;\n' + f, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false, blending: NoBlending, ...o });

interface Ting { o: Mesh; kar?: VesselView; effekt: boolean; dist: number; x0: number; y0: number; x1: number; y1: number; trinn: number; maske: number; orden: number; /** Glasset en stråle eller dråpe er inne i, og som skal ligge foran den. */ foran?: Ting; /** Glasset dette står nede i. */ inni?: Ting; }

const GTAO = /* glsl */ `
uniform highp sampler2D uDybde; uniform vec2 uNF, uPx; uniform mat4 uInvP; uniform float uRad, uProj;
vec3 pos(vec2 u){ u=(floor(u/uPx)+.5)*uPx; float z=textureLod(uDybde,u,0.).r; vec4 p=uInvP*vec4(vec3(u,z)*2.-1.,1.); return p.xyz/p.w; }
void main(){
  vec2 vU=(floor(vUv/uPx)+.5)*uPx; float z0=textureLod(uDybde,vU,0.).r; if(z0>=1.){ gl_FragColor=vec4(1.); return; }
  vec3 P=pos(vU), a=pos(vU+vec2(uPx.x,0.))-P, b=P-pos(vU-vec2(uPx.x,0.)), c=pos(vU+vec2(0.,uPx.y))-P, d=P-pos(vU-vec2(0.,uPx.y));
  vec3 N=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d)), V=normalize(-P);
  float n0=(float((((int(gl_FragCoord.x)+int(gl_FragCoord.y))&3)<<2)+(int(gl_FragCoord.x)&3))+.5)/16., sR=min(uRad*uProj/-P.z,.16), ut=0.;
  for(int s=0;s<3;s++){
    float f=(float(s)+n0)*1.0471976; vec2 w=vec2(cos(f),sin(f));
    vec3 D=vec3(w,0.), o=D-dot(D,V)*V, ax=normalize(cross(D,V)), pn=N-ax*dot(N,ax); float pl=length(pn)+1e-5;
    float n=sign(dot(o,pn))*acos(clamp(dot(pn,V)/pl,-1.,1.)); vec2 h=vec2(-1.);
    for(int k=0;k<4;k++){
      float r=(float(k)+fract(n0*7.+float(k)*.618))/4.; vec2 q=w*max(r*r*sR,1.5*uPx.y)*vec2(uPx.x/uPx.y,1.);
      vec3 e=pos(vU+q)-P, g=pos(vU-q)-P; float le=length(e), lg=length(g);
      h.x=max(h.x,mix(-1.,dot(e,V)/le,1.-smoothstep(.5,1.,le/uRad))); h.y=max(h.y,mix(-1.,dot(g,V)/lg,1.-smoothstep(.5,1.,lg/uRad)));
    }
    vec2 t=vec2(n+min(acos(h.x)-n,1.5708),n+max(-acos(h.y)-n,-1.5708));
    ut+=pl*.25*(-cos(2.*t.x-n)+cos(n)+2.*t.x*sin(n)-cos(2.*t.y-n)+cos(n)+2.*t.y*sin(n));
  }
  gl_FragColor=vec4(clamp(ut/3.,0.,1.));
}`;
const GTAO_UT = /* glsl */ `
uniform sampler2D uAO; uniform highp sampler2D uDybde; uniform vec2 uNF, uAPx; uniform float uK;
float lin(float z){ return uNF.x*uNF.y/(uNF.y-z*(uNF.y-uNF.x)); }
float raa(vec2 u){ return textureLod(uDybde,u,0.).r; }
float slakest(float a, float b){ return abs(a)<abs(b)?a:b; }
// Dybden sammenliknes med flata punktet ligger på. Ellers teller nesten ingen naboer på en benk sett på skrå, og støymønsteret blir stående.
void main(){ vec2 p=1./vec2(textureSize(uDybde,0)), px=vec2(p.x,0.), py=vec2(0.,p.y); float r=raa(vUv), z=lin(r), s=0., v=0.;
  vec2 g=vec2(slakest(raa(vUv+px)-r,r-raa(vUv-px)),slakest(raa(vUv+py)-r,r-raa(vUv-py)))/p;
  for(int i=-2;i<=1;i++) for(int j=-2;j<=1;j++){ vec2 u=vUv+(vec2(i,j)+.5)*uAPx; float w=1./(.01+abs(lin(raa(u))-lin(r+dot(g,u-vUv)))/z*12.); s+=w; v+=w*textureLod(uAO,u,0.).r; }
  gl_FragColor=vec4(vec3(mix(1.,v/s,uK)),1.); }`;
const NED = /* glsl */ `
uniform sampler2D t; uniform vec2 px; uniform float forst;
vec3 g(vec2 o){ vec3 c=min(textureLod(t,vUv+o*px,0.).rgb,vec3(60.)); return forst>.5?c/(1.+max(c.r,max(c.g,c.b))*.05):c; }
void main(){ vec3 c=g(vec2(0.))*.125+(g(vec2(-1.,-1.))+g(vec2(1.,-1.))+g(vec2(-1.,1.))+g(vec2(1.,1.)))*.125+(g(vec2(-2.,0.))+g(vec2(2.,0.))+g(vec2(0.,2.))+g(vec2(0.,-2.)))*.0625+(g(vec2(-2.,-2.))+g(vec2(2.,-2.))+g(vec2(-2.,2.))+g(vec2(2.,2.)))*.03125; gl_FragColor=vec4(c,1.); }`;
const OPP = /* glsl */ `
uniform sampler2D t, u; uniform vec2 px;
void main(){ vec3 c=texture2D(t,vUv).rgb*4.; for(int i=0;i<4;i++){ vec2 a=vec2(i<2?-1.:1.,(i&1)==0?-1.:1.); c+=texture2D(t,vUv+a*px).rgb+2.*texture2D(t,vUv+(i<2?vec2(a.y,0.):vec2(0.,a.y))*px).rgb; } gl_FragColor=vec4(c/16.*1.1+texture2D(u,vUv).rgb,1.); }`;
const SLUTT = /* glsl */ `
uniform sampler2D uBilde, uGlod, uValgt; uniform highp sampler2D uDybde; uniform float uGlodK, uTid, uKorn, uVig, uDof, uDofR, uFokus, uBand, uKontrast, uValgtK, uMetning; uniform vec2 uNF, uPx; uniform int uTone;
#include <tonemapping_pars_fragment>
// AgX slik Blender viser den: samme matriser og kurve som three, men med CDL-kontrast og -metning i visningsrommet.
// Tilpasset mot Cycles-bilder; gjennomsnittlig avvik 1,5/255 med kontrast 1,15 og metning 1,05.
vec3 agx(vec3 c){
  const mat3 I=mat3(.856627153,.137318973,.111898213,.095121241,.761241991,.076799419,.048251606,.101439036,.811302368), O=mat3(1.127100582,-.141329763,-.141329763,-.110606643,1.157823702,-.110606643,-.016493939,-.016493939,1.251936407);
  c=I*(LINEAR_SRGB_TO_LINEAR_REC2020*(c*toneMappingExposure*1.1)); c=clamp((log2(max(c,1e-10))+12.47393)/16.5,0.,1.);
  c=pow(max(agxDefaultContrastApprox(c),0.),vec3(uKontrast)); c=max(mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,uMetning),0.);
  return clamp(LINEAR_REC2020_TO_LINEAR_SRGB*pow(max(O*c,0.),vec3(2.2)),0.,1.);
}
float lin(float z){ return uNF.x*uNF.y/(uNF.y-z*(uNF.y-uNF.x)); }
// Radien på uskarpheten i piksler. Foran skarphetsplanet er den liten: bare uskarpe piksler samler prøver, så noe bredt og nært ville
// ellers smørt seg ut til en gjennomskinnelig kopi som stopper brått der bildet blir skarpt.
float uskarp(float z){ return clamp(uDof*max(0.,abs(z-uFokus)-uBand)/z,0.,z<uFokus?uDofR*.18:uDofR); }
float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
void main(){
  vec3 c=textureLod(uBilde,vUv,0.).rgb;
  float zP=lin(textureLod(uDybde,vUv,0.).r), rP=uskarp(zP);
  if(rP>.6){ // det som er skarpt, er de fleste pikslene, og trenger ingen prøver
    // Uskarpheten vokser med avstanden fra skarphetsplanet. Prøvene ligger i en gyllen spiral og leses fra et litt mindre bilde, så
    // de få som trengs, dekker hele skiven. Ingen tilfeldig dreining: den ga korn langs kantene.
    float z=zP, r=rP; vec3 s=c; float v=1., L=max(log2(uDofR/7.),0.)+.7;
    for(int i=1;i<25;i++){ float a=float(i)*2.39996, q=sqrt((float(i)-.5)/24.)*uDofR; vec2 u=vUv+vec2(cos(a),sin(a))*q*uPx; float zi=lin(textureLod(uDybde,u,0.).r), ri=uskarp(zi); if(zi>z) ri=min(ri,r); float w=smoothstep(q-1.,q+1.,ri); if(w>0.){ vec3 b=min(textureLod(uBilde,u,L*smoothstep(1.,6.,ri)).rgb,vec3(8.)); s+=b*w; v+=w; } }
    c=mix(c,s/v,smoothstep(.6,1.4,r));
  }
  c=mix(c,textureLod(uGlod,vUv,0.).rgb,uGlodK);
  vec2 q=vUv-.5; c*=1.-uVig*dot(q,q)*1.6;
  c=uTone==0?agx(c):ACESFilmicToneMapping(c);
  c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));
  if(uValgtK>0.){ // tynn, myk strek rett utenfor omrisset av det som er valgt
    float m=textureLod(uValgt,vUv,0.).r, s=0.; for(int i=0;i<12;i++){ float a=float(i)*.5236; s+=textureLod(uValgt,vUv+vec2(cos(a),sin(a))*(i%2==0?1.1:2.1)*uPx*uValgtK,0.).r; }
    float k=smoothstep(.08,.5,s/12.)*(1.-m); c=mix(c,vec3(1.,.965,.88),k*.82);
  }
  c+=(h(gl_FragCoord.xy+fract(uTid)*71.)-.5)*(uKorn*(1.-.6*c.g)+1./255.);
  gl_FragColor=vec4(c,1.);
}`;

/** Formen er alt gitt til glasset (scene/innhold.ts), så det skal ikke letes etter tingen i dybdebildet. */
const kjent = (o: Object3D): boolean => { for (let p: Object3D | null = o, i = 0; p && i < 5; p = p.parent, i++) { if (p.userData.egenForm) return false; if (p.userData.kjentForm || p.name === 'krok') return true; } return false; };
const _s = new Sphere(), _v = new Vector3(), _w = new Vector3(), _hoyre = new Vector3(), _opp = new Vector3();

export class Pipeline {
  readonly renderer: WebGLRenderer;
  readonly scene = new Scene();
  readonly kamera = new PerspectiveCamera(32, 1, 0.02, 20);
  get camera() { return this.kamera; }
  /** Lineært HDR-bilde før etterbehandling. */
  get hdr() { return this.A; }
  /** Bilde for bilde-innstillinger. Kan endres når som helst. */
  readonly innstilling = { eksponering: 1, tone: 'agx' as 'agx' | 'aces', glod: 0.015, korn: 0.012, vignett: 0.18, kontrast: 1.18, metning: 1.05, ao: 0.85, dof: 0, fokus: 0.6, /** Så mange meter foran og bak fokus er helt skarpe. */ band: 0 };
  /** Flatene som får en tynn strek rundt seg. */
  valgt: Object3D[] = [];
  /** Slanger og ledninger som sitter på det valgte. Stussen inne i slangen får ikke strek, for den synes ikke. */
  dekker: Object3D[] = [];
  private valgtMaal: WebGLRenderTarget | null = null; private hvit = new MeshBasicMaterial({ color: 0xffffff, side: DoubleSide }); private svart = new MeshBasicMaterial({ color: 0, side: DoubleSide });
  /** Utstyr av klart glass og plast. Det skriver ikke dybde når det tegnes, men skarpheten i sluttbildet må følge det og ikke veggen bak. */
  private klart: Mesh[] = []; private bareDybde = new MeshBasicMaterial({ colorWrite: false, side: DoubleSide });
  readonly vedGjenoppretting: (() => void)[] = [];
  /** Skjermkortet mistet bildet (false) eller er tilbake (true). */ vedKontekst: ((paa: boolean) => void) | null = null;
  get borte() { return this.tapt; }
  readonly statistikk = { fps: 60, trinn: 0, kar: 0, skala: 1, tegnet: 0 };
  niva: Kvalitetsniva = 'middels';
  private valg: Kvalitetsvalg = 'auto';
  private A!: WebGLRenderTarget; private ldr!: WebGLRenderTarget; private ldr2!: WebGLRenderTarget; private ao!: WebGLRenderTarget; private ned: WebGLRenderTarget[] = []; private opp: WebGLRenderTarget[] = [];
  private b = 1; private h = 1; private skala = 1; private tapt = false; private bilde = 0; private tid = 0; private sistMs = 0; private reg!: Regulator; private gputid!: Gputid; private flate = [0, 0, 0];
  /** Sann mens noe som regnes ut over flere bilder (det brutte lyset under glassene), ikke er ferdig. */ uferdig = false; private nyttNedi = false;
  /** Av når bildene tegnes ett om gangen til skjermbilder og film: da sier tiden mellom dem ingenting. */ regulerer = true;
  /** Kalles når «auto» har byttet nivå. */ vedNiva: (() => void) | null = null;
  private ps = new Scene(); private pk = new OrthographicCamera(-1, 1, 1, -1, 0, 1); private pm = new Mesh(new PlaneGeometry(2, 2));
  private smaa: SMAAPass | null = null; private kart: { t: DataTexture; o: OmgivelseValg } | null = null;
  private vp = new Matrix4(); private ting: Ting[] = [];

  private mGtao = post(GTAO, { uDybde: { value: null }, uNF: FELLES.uNF, uPx: { value: new Vector2() }, uInvP: { value: new Matrix4() }, uRad: { value: 0.07 }, uProj: { value: 1 } });
  private mGtaoUt = post(GTAO_UT, { uAO: { value: null }, uDybde: { value: null }, uNF: FELLES.uNF, uAPx: { value: new Vector2() }, uK: { value: 1 } }, { blending: CustomBlending, blendSrc: DstColorFactor, blendDst: ZeroFactor, transparent: true });
  private mNed = post(NED, { t: { value: null }, px: { value: new Vector2() }, forst: { value: 0 } });
  private mOpp = post(OPP, { t: { value: null }, u: { value: null }, px: { value: new Vector2() } });
  private mSlutt = post(SLUTT, {
    uBilde: { value: null }, uGlod: { value: null }, uDybde: { value: null }, uGlodK: { value: 0 }, uTid: { value: 0 }, uKorn: { value: 0 }, uVig: { value: 0 }, uDof: { value: 0 }, uDofR: { value: 14 }, uFokus: { value: 1 }, uBand: { value: 0 }, uValgt: { value: null }, uValgtK: { value: 0 }, uKontrast: { value: 0 }, uMetning: { value: 1 },
    uNF: FELLES.uNF, uPx: { value: new Vector2() }, uTone: { value: 0 }, toneMappingExposure: { value: 1 },
  });
  private mFxaa = post('', { tDiffuse: { value: null }, resolution: { value: new Vector2() } });

  constructor(readonly canvas: HTMLCanvasElement, kvalitet: Kvalitetsvalg = 'auto') {
    const r = (this.renderer = new WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, depth: false, powerPreference: 'high-performance' }));
    r.autoClear = false; r.toneMapping = NoToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = PCFShadowMap; r.info.autoReset = false; r.debug.checkShaderErrors = import.meta.env.DEV; // hver sjekk er tre turer til skjermkortet og tilbake per program
    this.mFxaa.fragmentShader = FXAAShader.fragmentShader; this.mFxaa.vertexShader = FXAAShader.vertexShader; this.mFxaa.needsUpdate = true;
    this.pm.frustumCulled = false; this.ps.add(this.pm); this.gputid = new Gputid(r.getContext() as WebGL2RenderingContext);
    this.scene.background = new Color(0x202225);
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.tapt = true; this.vedKontekst?.(false); });
    canvas.addEventListener('webglcontextrestored', () => {
      this.tapt = false; this.gputid = new Gputid(r.getContext() as WebGL2RenderingContext); this.lagMaal(); for (const f of this.vedGjenoppretting) f(); if (this.kart) this.setOmgivelse(this.kart.t, this.kart.o); this.vedKontekst?.(true);
    });
    this.setQuality(kvalitet);
  }

  /** Rommets HDR-panorama (ekvirektangulært, med data på CPU). Brukes av glass, væske, skygger og effekter. */
  setOmgivelse(kart: DataTexture, o: OmgivelseValg = {}) {
    this.kart = { t: kart, o }; settOmgivelse(this.renderer, kart, o);
    FX.uMiljo.value = kart; FX.uHarMiljo.value = 1; FX.uMiljoStyrke.value = o.styrke ?? 1; FX.uMiljoRot.value = 0;
  }

  setQuality(k: Kvalitetsvalg) {
    if (k !== 'auto' && !(k in NIVAER)) k = 'auto'; this.valg = k; this.niva = k === 'auto' ? gjettKvalitet(this.renderer.getContext() as WebGL2RenderingContext) : k;
    const S = k === 'auto' ? autoStige() : fastStige(k); this.reg = new Regulator(S, S.findLastIndex((t) => t.niva === this.niva)); this.skala = 1;
    this.bruk();
  }
  private bruk() {
    settSteg(NIVAER[this.niva].steg); settEffektKvalitet(this.niva);
    if (NIVAER[this.niva].aa === 'smaa') this.smaa ??= new SMAAPass();
    this.resize(...(this.flate[0] ? this.flate as [number, number, number] : [])); this.vedNiva?.();
  }

  /** Uten argumenter brukes størrelsen lerretet har på siden. */
  resize(b = this.canvas.clientWidth || this.canvas.width, h = this.canvas.clientHeight || this.canvas.height, dpr = globalThis.devicePixelRatio || 1) {
    this.flate = [b, h, dpr]; const q = NIVAER[this.niva]; let f = Math.min(dpr, Math.max(q.dpr, Math.sqrt((0.5 * q.maksPiksler) / Math.max(1, b * h)))); // små skjermer med tette piksler får bruke mer av dem
    f *= Math.min(1, Math.sqrt(q.maksPiksler / Math.max(1, b * h * f * f))) * this.skala;
    const B = Math.max(2, Math.round(b * f)), H = Math.max(2, Math.round(h * f));
    this.kamera.aspect = b / Math.max(1, h); this.kamera.updateProjectionMatrix();
    if (B === this.b && H === this.h && this.A?.samples === q.msaa) return;
    this.b = B; this.h = H; this.renderer.setPixelRatio(1); this.renderer.setSize(B, H, false); this.lagMaal();
  }
  private lagMaal() {
    const { b, h } = this, q = NIVAER[this.niva], lin = { minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false } as const;
    this.slettMaal();
    this.A = new WebGLRenderTarget(b, h, { type: HalfFloatType, format: RGBAFormat, samples: q.msaa, depthBuffer: true, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter });
    const d = new DepthTexture(b, h, UnsignedIntType); d.minFilter = d.magFilter = NearestFilter; this.A.depthTexture = d;
    this.ldr = new WebGLRenderTarget(b, h, { ...lin, type: UnsignedByteType }); this.ldr2 = new WebGLRenderTarget(b, h, { ...lin, type: UnsignedByteType });
    this.ao = new WebGLRenderTarget(Math.max(1, b >> 1), Math.max(1, h >> 1), { type: UnsignedByteType, format: RedFormat, minFilter: NearestFilter, magFilter: NearestFilter, depthBuffer: false });
    this.ned = []; this.opp = []; let x = b >> 1, y = h >> 1;
    for (let i = 0; i < 6 && Math.min(x, y) > 6; i++, x >>= 1, y >>= 1) { this.ned.push(new WebGLRenderTarget(x, y, { ...lin, type: HalfFloatType })); this.opp.push(new WebGLRenderTarget(x, y, { ...lin, type: HalfFloatType })); }
    if (q.aa === 'smaa') this.smaa?.setSize(b, h);
  }
  private slettMaal() { for (const t of [this.A, this.ldr, this.ldr2, this.ao, ...this.ned, ...this.opp]) { t?.depthTexture?.dispose(); t?.dispose(); } }
  private fyll(m: ShaderMaterial, mal: WebGLRenderTarget | null) { this.pm.material = m; m.uniformsNeedUpdate = true; this.renderer.setRenderTarget(mal); this.renderer.render(this.ps, this.pk); }

  /** Finn glass og effekter i scenen, med omriss på skjermen og avstand. */
  private samle() {
    const L = this.ting, k = this.kamera; L.length = this.klart.length = 0;
    const hode = _hoyre.setFromMatrixColumn(k.matrixWorld, 0), opp = _opp.setFromMatrixColumn(k.matrixWorld, 1), opak: Mesh[] = [];
    this.scene.traverseVisible((o: Object3D) => {
      const m = o as Mesh; if (!m.isMesh && !(o as { isPoints?: boolean }).isPoints && !(o as { isSprite?: boolean }).isSprite) return;
      const glass = (m.layers.mask & (1 << GLASS_LAG)) !== 0, effekt = (m.layers.mask & (1 << FX_LAG.effekt)) !== 0;
      const mt = m.material as Material; if (m.layers.mask & 3 && mt.transparent && mt.visible && mt.blending === CustomBlending && !mt.depthWrite && m.name !== 'kaustikk' && !(m.geometry as { isInstancedBufferGeometry?: boolean }).isInstancedBufferGeometry && mt.name !== 'rom-glass') this.klart.push(m);
      if (!glass && !effekt) { if (m.isMesh && !kjent(m) && !(m as { isInstancedMesh?: boolean }).isInstancedMesh && m.layers.mask & 1) opak.push(m); return; }
      const g = m.geometry; if (g && !g.boundingSphere) g.computeBoundingSphere();
      g?.boundingSphere ? _s.copy(g.boundingSphere).applyMatrix4(m.matrixWorld) : _s.set(_v.setFromMatrixPosition(m.matrixWorld), 0.05);
      const t: Ting = { o: m, kar: m.userData.kar as VesselView | undefined, effekt, dist: _w.copy(_s.center).sub(k.position).length() + ((m.userData.bakAlt as number | undefined) ?? 0), x0: 9, y0: 9, x1: -9, y1: -9, trinn: 0, maske: m.layers.mask, orden: m.renderOrder };
      for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        _v.copy(_s.center).addScaledVector(hode, a * _s.radius).addScaledVector(opp, b * _s.radius).project(k);
        t.x0 = Math.min(t.x0, _v.x); t.x1 = Math.max(t.x1, _v.x); t.y0 = Math.min(t.y0, _v.y); t.y1 = Math.max(t.y1, _v.y);
      }
      if (effekt) (t as Ting & { c?: Vector3 }).c = _s.center.clone();
      if (t.x1 > -1.05 && t.x0 < 1.05 && t.y1 > -1.05 && t.y0 < 1.05) L.push(t);
    });
    const kar = L.filter((t) => t.kar);
    // Et rør i et beger tegnes før begeret, ellers skjuler veggen foran det. Bunnen eller åpningen må stå nedi.
        for (const t of kar) for (const q of kar) if (q !== t && q.kar!.radius > t.kar!.radius * 1.02) for (const y of [0.004, t.kar!.hoyde - 0.004]) {
      _v.set(0, y, 0); t.o.localToWorld(_v); q.o.worldToLocal(_v); if (_v.y > 0 && _v.y < q.kar!.hoyde - 0.002 && Math.hypot(_v.x, _v.z) < q.kar!.radius) { t.dist = Math.max(t.dist, q.dist + 4e-3); t.inni = q; }
    }
    // Effekter inne i eller rett over en beholder skal sees gjennom den.
    for (const e of L) if (e.effekt) {
      const c = (e as Ting & { c: Vector3 }).c; let best = Infinity;
      for (const t of kar) { _v.copy(c); t.o.worldToLocal(_v); const r = Math.hypot(_v.x, _v.z); if (r < t.kar!.radius && _v.y > -0.01 && _v.y < t.kar!.hoyde + (e.orden < 100 ? 0.3 : 0.12) && t.dist < best) { best = t.dist; const bak = !!e.o.userData.bakGlass; e.dist = t.dist + 1e-3 - (bak ? 0 : e.orden * 1e-7); e.foran = bak ? t : undefined; } }
    }
    if (this.bilde % 3 === 0) for (const t of kar) { const ja = opak.some((m) => this.staar(m, t)); if (ja !== !!t.kar!.harOpakt) this.nyttNedi = true; t.kar!.harOpakt = ja; }
    for (const t of kar) t.kar!.autoInnhold = t.kar!.harOpakt || L.some((e) => e.foran === t);
    this.statistikk.kar = kar.length;
    return L;
  }
  /** Går en opak gjenstand ned i beholderen? Fem punkter langs den lengste aksen til omslutningsboksen, og langs høyden når den er omtrent like lang, som på en propp. */
  private staar(m: Mesh, t: Ting): boolean {
    if (m.parent?.userData.kar || m.name === 'kaustikk') return false;
    const g = m.geometry; if (!g.boundingBox) g.computeBoundingBox(); const b = g.boundingBox!; b.getSize(_w);
    if (_w.length() > 1.2) return false;
    const lengst = _w.x > _w.y && _w.x > _w.z ? 0 : _w.y > _w.z ? 1 : 2, R = t.kar!.radius, H = t.kar!.hoyde, n = lengst !== 1 && _w.y > 0.6 * _w.getComponent(lengst) ? 10 : 5;
    for (let j = 0; j < n; j++) {
      const a = j < 5 ? lengst : 1, i = j % 5; b.getCenter(_v); _v.setComponent(a, b.min.getComponent(a) + (_w.getComponent(a) * (0.02 + 0.96 * i)) / 4); m.localToWorld(_v); t.o.worldToLocal(_v);
      if (_v.y > 0.001 && _v.y < H && Math.hypot(_v.x, _v.z) < R) return true;
    }
    return false;
  }
  /** Bakfra og fram. Glass som dekker noe som er tegnet i trinn n, må vente til trinn n + 1. */
  private del(L: Ting[]): number {
    L.sort((a, b) => b.dist - a.dist); const maks = NIVAER[this.niva].kopier - 1; let n = 0;
    L.forEach((t, i) => {
      let s = 0;
      for (let j = 0; j < i; j++) { const q = L[j]; if (q.x1 <= t.x0 || q.x0 >= t.x1 || q.y1 <= t.y0 || q.y0 >= t.y1) continue; s = Math.max(s, q.trinn + (t.effekt ? 0 : 1)); }
      t.trinn = s; n = Math.max(n, s + 1);
    });
    // Er det ikke nok kopier til alle, deler de bakerste den første. De fremste, som man ser på, får hver sin.
    const overskudd = n - 1 - maks; if (overskudd > 0) {
      for (const t of L) t.trinn = Math.max(0, t.trinn - overskudd); n = maks + 1;
      // En kolbe i et bad må likevel være ferdig før badet tegnes, ellers blir den borte bak væska der. Det som står foran, kan ikke tegnes før det det dekker.
      L.forEach((t, i) => { for (let j = 0; j < i; j++) { const q = L[j]; if (q.x1 <= t.x0 || q.x0 >= t.x1 || q.y1 <= t.y0 || q.y0 >= t.y1) continue; t.trinn = Math.min(maks, Math.max(t.trinn, q.trinn + (q.inni === t ? 1 : 0))); } });
    }
    // Rakk vi ikke en ny kopi av bildet mellom strålen og glasset, må strålen tegnes oppå, ellers blir den borte.
    for (let i = 0; i < L.length; i++) { const e = L[i], t = e.foran; if (t && t.trinn <= e.trinn && L.indexOf(t) > i) { L.splice(i, 1); L.splice(L.indexOf(t) + 1, 0, e); e.foran = undefined; i--; } }
    return n;
  }

  /** Sett til {} for å måle ms per pass. Hvert pass tømmes helt før neste, så bildet blir tregere mens det måles. */
  tider: Record<string, number> | null = null; private merketid = 0;
  private merk(navn?: string) {
    if (!this.tider) return;
    const mal = this.renderer.getRenderTarget(); this.renderer.setRenderTarget(null); this.renderer.getContext().readPixels(0, 0, 1, 1, 6408, 5121, new Uint8Array(4)); this.renderer.setRenderTarget(mal); const n = performance.now();
    if (navn) this.tider[navn] = (this.tider[navn] ?? 0) + n - this.merketid; this.merketid = n;
  }

  render(dt: number) {
    if (this.tapt) return;
    this.takt(); this.gputid.start(); const r = this.renderer, k = this.kamera, s = this.scene, I = this.innstilling, q = NIVAER[this.niva];
    this.tid += dt; this.bilde++; r.info.reset();
    s.updateMatrixWorld(); k.updateMatrixWorld(); this.vp.multiplyMatrices(k.projectionMatrix, k.matrixWorldInverse);
    FELLES.uVP.value.copy(this.vp); FELLES.uNF.value.set(k.near, k.far); FX.uNF.value.set(k.near, k.far); FX.uOppl.value.set(this.b, this.h);
    const L = this.samle(), auto = s.matrixWorldAutoUpdate; s.matrixWorldAutoUpdate = false;
    for (const t of L) if (t.kar) for (const o of t.kar.vaeske.verdensting) if (!o.parent) s.add(o);
    this.merk();
    // Fotonene koster like mye som beholderen selv, så bare noen få skyggekart oppdateres per bilde, på omgang.
    this.uferdig = false; const K = L.filter((t) => t.kar?.skygge); const hver = q.skyggerPerBilde < 2 || this.niva === 'lav' ? 2 : 1, runde = Math.floor(this.bilde / hver); let igjen = this.bilde % hver ? 0 : q.skyggerPerBilde; // «lav»: annethvert bilde
    for (let i = 0; i < K.length && igjen > 0; i++) {
      const v = K[(i + runde * q.skyggerPerBilde) % K.length].kar!, sk = v.skygge!; if (!sk.mesh.parent) s.add(sk.mesh); sk.maks = q.fotoner;
      if (v.forbered(r)) igjen--; sk.mesh.updateMatrixWorld(true);
    }
    for (const t of K) if (t.kar!.skygge!.uferdig) this.uferdig = true;
    if (this.nyttNedi) { this.uferdig = true; this.nyttNedi = false; } // glasset får vite det i neste bilde, så det må tegnes også når alt ellers står stille

    this.merk('kaustikk');
    FX.uHarDybde.value = 0; FX.uHarFarge.value = 0;
    k.layers.set(0); r.setRenderTarget(this.A); r.clear(); r.render(s, k);
    this.merk('rom');
    const D = this.A.depthTexture!, C = this.A.texture as Texture;
    if (q.gtao && I.ao > 0) {
      const u = this.mGtao.uniforms; u.uDybde.value = D; u.uPx.value.set(1 / this.b, 1 / this.h); u.uInvP.value.copy(k.projectionMatrixInverse); u.uProj.value = k.projectionMatrix.elements[5] * 0.5;
      this.fyll(this.mGtao, this.ao);
      const v = this.mGtaoUt.uniforms; v.uAO.value = this.ao.texture; v.uDybde.value = D; v.uAPx.value.set(1 / this.ao.width, 1 / this.ao.height); v.uK.value = I.ao; this.fyll(this.mGtaoUt, this.A);
    }
    this.merk('ao');
    // Fra her leses A (oppløst bilde og dybde) mens det tegnes i MSAA-bufferen til A.
    FELLES.uBak.value = C; FELLES.uDybde.value = D; FX.uDybde.value = D; FX.uHarDybde.value = 1; FX.uFarge.value = C; FX.uHarFarge.value = 1;
    const bg = s.background, sm = r.shadowMap.autoUpdate; s.background = null; r.shadowMap.autoUpdate = false;
    const n = this.del(L); this.statistikk.trinn = n;
    L.forEach((t, i) => { t.o.layers.mask = 1 << (10 + t.trinn); t.o.renderOrder = i * 1000 + t.orden; });
    r.setRenderTarget(this.A);
    for (let i = 0; i < n; i++) { k.layers.set(10 + i); r.render(s, k); }
    for (const t of L) { t.o.layers.mask = t.maske; t.o.renderOrder = t.orden; }
    if (q.dof && I.dof > 0 && this.klart.length) {
      const m = this.klart.map((o) => o.layers.mask); for (const o of this.klart) o.layers.set(29);
      s.overrideMaterial = this.bareDybde; k.layers.set(29); r.render(s, k); s.overrideMaterial = null; this.klart.forEach((o, i) => (o.layers.mask = m[i]));
    }
    k.layers.set(FX_LAG.brytning); r.render(s, k); // etter dybden til klart glass, for flimmeret skal bare røre det som står bak den varme lufta
    k.layers.set(0);
    s.background = bg; r.shadowMap.autoUpdate = sm; s.matrixWorldAutoUpdate = auto;

    this.merk('glass og effekter');
    let inn: Texture = C; const N = this.ned.length;
    if (q.glod && I.glod > 0) {
      for (let i = 0; i < N; i++) { const u = this.mNed.uniforms, w = i ? this.ned[i - 1].width : this.b, h = i ? this.ned[i - 1].height : this.h; u.t.value = inn; u.forst.value = i ? 0 : 1; u.px.value.set(1 / w, 1 / h); this.fyll(this.mNed, this.ned[i]); inn = this.ned[i].texture; }
      for (let i = N - 2; i >= 0; i--) { const u = this.mOpp.uniforms, f = i === N - 2 ? this.ned[N - 1] : this.opp[i + 1]; u.t.value = f.texture; u.u.value = this.ned[i].texture; u.px.value.set(1 / f.width, 1 / f.height); this.fyll(this.mOpp, this.opp[i]); }
      this.mSlutt.uniforms.uGlod.value = this.opp[0].texture; this.mSlutt.uniforms.uGlodK.value = I.glod / N * 2;
    } else { this.mSlutt.uniforms.uGlod.value = C; this.mSlutt.uniforms.uGlodK.value = 0; }
    this.merk('gjenskinn');
    const u = this.mSlutt.uniforms;
    u.uBilde.value = C; u.uDybde.value = D; u.uTid.value = this.tid; u.uKorn.value = I.korn; u.uVig.value = I.vignett; u.uDof.value = I.dof * this.h / 1080; u.uDofR.value = Math.max(5, 17 * this.h / 1080); u.uFokus.value = I.fokus; u.uBand.value = I.band; u.uValgtK.value = this.maske(); u.uValgt.value = this.valgtMaal?.texture ?? C; u.uKontrast.value = I.kontrast; u.uMetning.value = I.metning; u.uPx.value.set(1 / this.b, 1 / this.h); u.uTone.value = I.tone === 'agx' ? 0 : 1; u.toneMappingExposure.value = I.eksponering;
    this.fyll(this.mSlutt, q.aa === 'ingen' ? null : this.ldr);
    if (q.aa === 'fxaa') { this.mFxaa.uniforms.tDiffuse.value = this.ldr.texture; this.mFxaa.uniforms.resolution.value.set(1 / this.b, 1 / this.h); this.fyll(this.mFxaa, null); }
    else if (q.aa === 'smaa' && this.smaa) { this.smaa.renderToScreen = true; this.smaa.render(r, this.ldr2, this.ldr, 0, false); }
    r.setRenderTarget(null); this.merk('sluttbilde'); this.gputid.slutt(); this.statistikk.tegnet++;
  }

  /** Tegner det valgte som hvit maske. Gir strektykkelsen i piksler, 0 når ingenting er valgt. */
  private maske(): number {
    const L = this.valgt.filter((o) => o.visible); if (!L.length) return 0; const r = this.renderer, s = this.scene, k = this.kamera;
    if (this.valgtMaal?.width !== this.b || this.valgtMaal.height !== this.h) { this.valgtMaal?.dispose(); this.valgtMaal = new WebGLRenderTarget(this.b, this.h, { type: UnsignedByteType, format: RedFormat, minFilter: LinearFilter, magFilter: LinearFilter }); }
    const bg = s.background, sm = r.shadowMap.autoUpdate, D = this.dekker.filter((o) => o.visible), dm = D.map((o) => o.layers.mask), m = L.map((o) => o.layers.mask), auto = s.matrixWorldAutoUpdate, env = s.environment; s.background = null; s.environment = null; s.matrixWorldAutoUpdate = false; r.shadowMap.autoUpdate = false; for (const o of L) o.layers.set(30);
    s.overrideMaterial = this.hvit; k.layers.set(30); r.setRenderTarget(this.valgtMaal); r.clear(); r.render(s, k); L.forEach((o, i) => (o.layers.mask = m[i]));
    if (D.length) { for (const o of D) o.layers.set(30); s.overrideMaterial = this.svart; r.render(s, k); D.forEach((o, i) => (o.layers.mask = dm[i])); }
    s.overrideMaterial = null; k.layers.set(0); s.background = bg; s.environment = env; s.matrixWorldAutoUpdate = auto; r.shadowMap.autoUpdate = sm; return Math.max(1, this.h / 900);
  }

  /** Et opphold der ingenting ble tegnet. */
  opphold() { this.reg.avbrudd(); this.sistMs = 0; }
  /** Måler hvor lenge bildene tar, og går et trinn opp eller ned i kvalitet (regulator.ts). */
  private takt() {
    const n = performance.now(), ms = this.sistMs ? n - this.sistMs : 0; this.sistMs = n; const gpu = this.gputid.les(); if (!this.regulerer || this.erTravelt) return;
    if (this.reg.bilde(ms, gpu)) { const t = this.reg.trinn, nytt = t.niva !== this.niva; this.skala = t.skala; if (nytt) { this.niva = t.niva; this.bruk(); } else this.resize(...(this.flate as [number, number, number])); }
    this.statistikk.fps = this.reg.fps; this.statistikk.skala = this.skala;
  }

  /** Kan «auto» (eller det valgte nivået) komme til et nivå der dette gjelder? */
  kanBli(f: (q: (typeof NIVAER)[Kvalitetsniva]) => boolean): boolean { return this.reg.stige.some((t) => f(NIVAER[t.niva])); }
  // ---------------------------------------------------------------- oppvarming (rekkefølgen bestemmes i scene/oppvarming.ts)

  /** Setter skjermkortet i gang med programmene til etterbehandlingen, alle på én gang, uten å vente på dem. `alt` tar med det «auto» kan slå på senere. */
  startEtter(alt = false) {
    const r = this.renderer, q = NIVAER[this.niva], kan = (f: (q: (typeof NIVAER)[Kvalitetsniva]) => boolean) => f(q) || (alt && this.kanBli(f)), forrige = r.getRenderTarget();
    const lag = (m: Material, mal: WebGLRenderTarget | null) => { this.pm.material = m as ShaderMaterial; r.setRenderTarget(mal); r.compile(this.ps, this.pk); };
    lag(this.mSlutt, this.ldr); if (kan((q) => q.aa === 'fxaa')) lag(this.mFxaa, null); if (kan((q) => q.glod)) { lag(this.mNed, this.ldr); lag(this.mOpp, this.ldr); } if (kan((q) => q.gtao)) { lag(this.mGtao, this.ao); lag(this.mGtaoUt, this.A); }
    if (kan((q) => q.aa === 'smaa')) { const s = (this.smaa ??= new SMAAPass()) as unknown as Record<'_materialEdges' | '_materialWeights' | '_materialBlend', ShaderMaterial>; lag(s._materialEdges, this.ldr); lag(s._materialWeights, this.ldr); lag(s._materialBlend, null); }
    lag(this.bareDybde, this.A); r.setRenderTarget(forrige);
  }
  /** Setter i gang programmene til alt under `rot` i samme sammenheng som det tegnes i render(): opakt med lysene, glass og effekter uten. Venter ikke. */
  start(rot: Object3D | Object3D[]) {
    const r = this.renderer, k = this.kamera, L: Object3D[][] = [[], []], legg = (o: Object3D) => { if ((o as Mesh).material) L[o.layers.mask & 1 ? 0 : 1].push(o); }; if (Array.isArray(rot)) rot.forEach(legg); else rot.traverse(legg);
    const mal = r.getRenderTarget(), lag = k.layers.mask; r.setRenderTarget(this.A);
    L.forEach((l, i) => { if (!l.length) return; k.layers.set(i ? 20 : 0); r.compile({ traverse: (f: (o: Object3D) => void) => l.forEach(f), traverseVisible() {} } as unknown as Scene, k, this.scene); });
    k.layers.mask = lag; r.setRenderTarget(mal);
  }
  /** Tegner disse én gang i et hjørne på 8 × 8 piksler. Skjermkortet gjør programmene helt ferdige først når de brukes, og da er det gjort. */
  smak(L: Mesh[]) {
    const r = this.renderer, k = this.kamera, s = this.scene, A = this.A, lys: Object3D[] = [], maske = L.map((o) => o.layers.mask), kull = L.map((o) => o.frustumCulled), klag = k.layers.mask, bg = s.background, sm = r.shadowMap.autoUpdate; if (this.tapt) return;
    s.traverse((o) => { if ((o as { isLight?: boolean }).isLight) lys.push(o); }); L.forEach((o) => { o.frustumCulled = false; o.layers.set(o.layers.mask & 1 ? 21 : 22); });
    A.viewport.set(0, 0, 8, 8); A.scissor.set(0, 0, 8, 8); A.scissorTest = true; s.background = null; r.shadowMap.autoUpdate = false; r.setRenderTarget(A);
    for (const o of lys) o.layers.enable(21); k.layers.set(21); r.render(s, k); for (const o of lys) o.layers.disable(21); k.layers.set(22); r.render(s, k);
    A.viewport.set(0, 0, this.b, this.h); A.scissor.set(0, 0, this.b, this.h); A.scissorTest = false; k.layers.mask = klag; s.background = bg; r.shadowMap.autoUpdate = sm; r.setRenderTarget(null); L.forEach((o, i) => { o.layers.mask = maske[i]; o.frustumCulled = kull[i]; });
  }
  /** Venter til skjermkortet har gjort alt det er bedt om, uten at siden stopper opp. */
  async tomKo() {
    const g = this.renderer.getContext() as WebGL2RenderingContext, s = g.fenceSync(g.SYNC_GPU_COMMANDS_COMPLETE, 0); if (!s) return; g.flush();
    while (!this.tapt && !g.isContextLost() && g.getSyncParameter(s, g.SYNC_STATUS) !== g.SIGNALED) await new Promise((r) => setTimeout(r, 8)); g.deleteSync(s);
  }
  /** Bildetakten sier ingenting om kvaliteten mens skjermkortet lager programmer i bakgrunnen. */
  set travelt(t: boolean) { this.erTravelt = t; if (!t) this.opphold(); }
  private erTravelt = false;

  dispose() { this.slettMaal(); this.valgtMaal?.dispose(); this.hvit.dispose(); this.svart.dispose(); this.bareDybde.dispose(); this.smaa?.dispose(); for (const m of [this.mGtao, this.mGtaoUt, this.mNed, this.mOpp, this.mSlutt, this.mFxaa]) m.dispose(); this.renderer.dispose(); }
}
