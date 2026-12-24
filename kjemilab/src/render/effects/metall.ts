/** Brennende metaller og glødende ting: gnister, treflis, alkalimetall på vann, magnesium, jernull, termitt. */
import {
  BufferAttribute, BufferGeometry, DoubleSide, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshStandardMaterial, PlaneGeometry, PointLight, ShaderMaterial, Sphere, SphereGeometry, Vector2, Vector3,
  type IUniform,
} from 'three';
import { FX, FX_LAG, FX_ORDEN, fxUniforms, klem, mot, mykt, settBlanding, slump, v3, Volum, type Effekt, type Rgb } from './felles.ts';
import { flakk, settLoddrett, Turbulentflamme } from './flammer.ts';
import { Roeyk } from './gass.ts';
import { FELLES } from './glsl.ts';

// ================================================================ gnister

export type Gnisttype = 'jern' | 'termitt' | 'magnesium' | 'kalium' | 'glo';
const GNIST: Record<Gnisttype, { fart: number; spred: number; T: number; liv: number; mm: number; styrke: number; gren: number; luft: number }> = {
  // Karbonholdig jern: gnisten ender i en liten stjerne når karbonet brenner.
  jern: { fart: 0.9, spred: 0.75, T: 2150, liv: 0.55, mm: 0.16, styrke: 26, gren: 0.35, luft: 2.2 },
  termitt: { fart: 2.1, spred: 0.55, T: 2700, liv: 0.85, mm: 0.34, styrke: 60, gren: 0.12, luft: 1.1 },
  magnesium: { fart: 0.5, spred: 1.0, T: 3400, liv: 0.35, mm: 0.18, styrke: 60, gren: 0.0, luft: 3 },
  kalium: { fart: 0.8, spred: 0.9, T: 2300, liv: 0.45, mm: 0.3, styrke: 30, gren: 0.1, luft: 2 },
  glo: { fart: 0.25, spred: 0.5, T: 1500, liv: 0.9, mm: 0.25, styrke: 5, gren: 0, luft: 5 },
};


/** Glødende partikler med bevegelsesstrek. Koordinater i objektets rom; benken er y = `gulv`. */
export class Gnister implements Effekt {
  readonly object: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  gulv = 0;
  private readonly d: Float32Array; private readonly a: InstancedBufferAttribute; private readonly b: InstancedBufferAttribute; private i = 0; private r: () => number; private rest = 0;
  constructor(readonly N = 500, fro = 8) {
    this.r = slump(fro); this.d = new Float32Array(N * 11); // x y z vx vy vz alder liv T mm gren
    const q = new PlaneGeometry(1, 1), g = new InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.attributes.position);
    this.a = new InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(DynamicDrawUsage); this.b = new InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(DynamicDrawUsage);
    g.setAttribute('aA', this.a); g.setAttribute('aB', this.b); g.instanceCount = 0; g.boundingSphere = new Sphere(v3(), 0.12);
    const u = fxUniforms({ uPiksel: { value: 1000 } });
    const m = new ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: u,
      vertexShader: /* glsl */ `attribute vec4 aA,aB; uniform float uPiksel; varying vec2 vQ; varying vec3 vF; varying float vL;
void main(){ vec3 a=(modelViewMatrix*vec4(aA.xyz,1.)).xyz, b=(modelViewMatrix*vec4(aA.xyz-aB.xyz,1.)).xyz;
  vec2 d=b.xy/-b.z-a.xy/-a.z; float l=length(d); d=l>1e-6?d/l:vec2(1.,0.); vec2 n=vec2(-d.y,d.x);
  float s=position.x+.5, px=1./(uPiksel/-a.z), w=max(aA.w,px*.85);
  vec3 p=mix(a,b,s); p.xy+=n*position.y*w*4.+d*(position.x*w*4.);
  vQ=vec2(s,position.y*2.); vF=vec3(aB.w); vL=min(1.,aA.w/w); gl_Position=projectionMatrix*vec4(p,1.); }`,
      fragmentShader: /* glsl */ `${FELLES}
varying vec2 vQ; varying vec3 vF; varying float vL;
vec3 svart(float T){ float q=1000./T; return vec3(1.,clamp(1.42-1.62*q,0.,1.),clamp(1.22-2.45*q,0.,1.)); }
void main(){ if(uHarDybde>.5&&1./gl_FragCoord.w>sceneZ(gl_FragCoord.xy)) discard;
  float T=floor(vF.x), I=fract(vF.x)*100.; float k=exp(-vQ.y*vQ.y*5.)*(1.-.75*vQ.x)*smoothstep(1.,.75,vQ.x)*smoothstep(0.,.06,vQ.x);
  gl_FragColor=vec4(svart(T)*I*k*vL*uLysskala,0.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    });
    settBlanding(m, 'legg-til');
    this.object = new Mesh(g, m); this.object.frustumCulled = false; this.object.layers.set(FX_LAG.effekt); this.object.renderOrder = FX_ORDEN.flamme + 2;
    this.object.onBeforeRender = (rr, _s, k) => { u.uPiksel.value = rr.domElement.height * 0.5 * k.projectionMatrix.elements[5]; m.depthTest = FX.uHarDybde.value < 0.5; };
  }
  private ny(x: number, y: number, z: number, vx: number, vy: number, vz: number, liv: number, T: number, mm: number, gren: number) {
    const o = this.i * 11, D = this.d; this.i = (this.i + 1) % this.N;
    D[o] = x; D[o + 1] = y; D[o + 2] = z; D[o + 3] = vx; D[o + 4] = vy; D[o + 5] = vz; D[o + 6] = 0; D[o + 7] = liv; D[o + 8] = T; D[o + 9] = mm; D[o + 10] = gren;
  }
  /** Send ut n gnister fra et punkt. retn er hovedretningen (trenger ikke være normert). */
  kast(type: Gnisttype, x: number, y: number, z: number, n: number, rx = 0, ry = 1, rz = 0, kraft = 1) {
    const g = GNIST[type], r = this.r;
    for (let k = 0; k < n; k++) {
      const a = r() * 6.283, c = 2 * r() - 1, s = Math.sqrt(1 - c * c) * g.spred, f = g.fart * kraft * (0.25 + 1.1 * r() * r() + 0.35 * r());
      this.ny(x, y, z, (rx + Math.cos(a) * s) * f, (ry + c * g.spred) * f, (rz + Math.sin(a) * s) * f, g.liv * (0.35 + 0.9 * r()), g.T * (0.9 + 0.2 * r()), g.mm * (0.35 + 1.25 * r() ** 3), r() < g.gren ? 1 : 0);
    }
  }
  /** Jevn strøm: antall per sekund. */
  strom(type: Gnisttype, x: number, y: number, z: number, perS: number, dt: number, rx = 0, ry = 1, rz = 0, kraft = 1) {
    this.rest += perS * dt; const n = Math.floor(this.rest); this.rest -= n; this.kast(type, x, y, z, n, rx, ry, rz, kraft);
  }
  update(dt: number) {
    const D = this.d, A = this.a.array as Float32Array, B = this.b.array as Float32Array, r = this.r; let n = 0, R = 0.05;
    for (let i = 0; i < this.N; i++) {
      const o = i * 11; if (D[o + 7] <= 0) continue;
      D[o + 6] += dt; const a = D[o + 6] / D[o + 7];
      if (a >= 1) {
        const g = D[o + 10]; D[o + 7] = 0;
        if (g > 0) for (let k = 0; k < 7; k++) { const v = r() * 6.283, c = 2 * r() - 1, s = Math.sqrt(1 - c * c), f = 0.35 * (0.5 + r()); this.ny(D[o], D[o + 1], D[o + 2], D[o + 3] * 0.4 + Math.cos(v) * s * f, D[o + 4] * 0.4 + c * f, D[o + 5] * 0.4 + Math.sin(v) * s * f, 0.05 + 0.09 * r(), 2500, D[o + 9] * 0.6, 0); }
        continue;
      }
      const br = Math.exp(-dt * 1.6 * (0.16 / Math.max(D[o + 9], 0.05)) ** 0.7); D[o + 3] *= br; D[o + 5] *= br; D[o + 4] = D[o + 4] * br - 9.81 * dt * 0.75;
      D[o] += D[o + 3] * dt; D[o + 1] += D[o + 4] * dt; D[o + 2] += D[o + 5] * dt;
      if (D[o + 1] < this.gulv + 0.0005 && D[o + 4] < 0) { D[o + 1] = this.gulv + 0.0005; D[o + 4] *= -0.35 * r(); D[o + 3] *= 0.6; D[o + 5] *= 0.6; }
      const T = Math.max(900, D[o + 8] * (1 - 0.42 * a * a)), I = Math.min(0.99, ((D[o + 8] / 2150) ** 4 * 0.26 + 0.02) * (T / D[o + 8]) ** 5 * (1 - a * a)), e = 0.013;
      A[n * 4] = D[o]; A[n * 4 + 1] = D[o + 1]; A[n * 4 + 2] = D[o + 2]; A[n * 4 + 3] = D[o + 9] / 1000;
      B[n * 4] = D[o + 3] * e; B[n * 4 + 1] = D[o + 4] * e; B[n * 4 + 2] = D[o + 5] * e; B[n * 4 + 3] = Math.floor(T) + I; n++;
      R = Math.max(R, Math.hypot(D[o], D[o + 1], D[o + 2]));
    }
    this.object.geometry.boundingSphere!.radius = Math.min(R, 0.4); this.object.geometry.instanceCount = n; this.object.visible = n > 0; this.a.needsUpdate = this.b.needsUpdate = true;
  }
  dispose() { this.object.geometry.dispose(); this.object.material.dispose(); }
}

// ================================================================ glødekjerne

/** Gaussisk lysende kule. Integralet langs synsstrålen er analytisk, så den er nesten gratis. */
class Kjerne extends Volum {
  constructor() {
    super(/* glsl */ `uniform vec3 uF,uS; vec4 volum(vec3 ro, vec3 rd, float t0, float t1, float j){
  vec3 o=ro/uS, d=rd/uS; float dd=dot(d,d), tm=-dot(o,d)/dd; vec3 q=o+d*tm; float k=sqrt(dd);
  float I=exp(-dot(q,q))*.5*(erf1((t1-tm)*k)-erf1((t0-tm)*k));
  float n=1.+.35*stoy1(vec3(q.xy*.21+uTid*1.7,uTid*2.3));
  float qq=dot(q,q), bred=.030/(1.+qq*qq*.22)*smoothstep(7.,0.,sqrt(qq))*smoothstep(7.,2.,sqrt(qq));
  return vec4(uF*(pow(max(I*n,0.),1.3)+bred)*uLysskala,0.); }`, { min: v3(-1, -1, -1), maks: v3(1, 1, 1), orden: FX_ORDEN.flamme + 1, uniforms: { uF: { value: v3() }, uS: { value: v3(0.003, 0.004, 0.003) } } });
  }
  private a = v3(); private b = v3();
  sett(rx: number, ry: number, f: Rgb, styrke: number, t: number) {
    (this.u.uS.value as Vector3).set(rx, ry, rx); (this.u.uF.value as Vector3).set(f[0] * styrke, f[1] * styrke, f[2] * styrke); this.u.uTid.value = t;
    this.settBoks(this.a.set(-rx * 7, -ry * 7, -rx * 7), this.b.set(rx * 7, ry * 7, rx * 7)); this.visible = styrke > 0.01;
  }
}

// ================================================================ glødende/brennende treflis

/** Forkullet tupp med glør. Overstyrer ferdig belyst materiale, så kullet får rommets lys og glørne lyser selv. */
function kullmateriale(u: Record<string, IUniform>) {
  const m = new MeshStandardMaterial({ color: 0x15120f, roughness: 0.95 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u, { uStoy: fxUniforms().uStoy, uLysskala: FX.uLysskala });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vKp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvKp=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
precision highp sampler3D; uniform sampler3D uStoy; uniform float uTidK,uGlo,uKullY,uLysskala; varying vec3 vKp;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
float kn=texture(uStoy,vKp*61.).r*.6+texture(uStoy,vKp*170.).g*.4; float kull=smoothstep(uKullY-.004,uKullY+.004,vKp.y+(kn-.5)*.008);
diffuseColor.rgb=mix(vec3(.50,.33,.17)*(.7+.5*kn),mix(vec3(.012,.010,.009),vec3(.30,.29,.27),smoothstep(.60,.78,kn)*.35),kull);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
float ke=texture(uStoy,vKp*95.+vec3(0.,uTidK*.035,0.)).b*.6+texture(uStoy,vKp*240.-vec3(0.,uTidK*.05,0.)).r*.4;
float sone=smoothstep(uKullY+.001,uKullY+.006,vKp.y), gg=smoothstep(.62-.42*uGlo,.80-.15*uGlo,ke)*sone*uGlo*(.8+.35*sin(uTidK*2.1+vKp.y*300.));
totalEmissiveRadiance+=mix(vec3(1.6,.12,.004),vec3(9.,2.6,.28),gg*(.25+.75*uGlo))*gg*(.5+2.*uGlo*uGlo)*uLysskala;`);
  };
  return m;
}
export interface TreflisParams { tilstand: 'brenner' | 'gløder' | 'ute'; /** 0,21 = luft, 1 = ren oksygen. */ oksygen: number }
/**
 * Den forkullede tuppen på en treflis med glød, flamme og røyktråd. Origo i tuppen, flisen går langs −y i lokalt rom.
 * I oksygen (> 0,5) blusser en glødende flis opp igjen av seg selv.
 */
export class Treflis implements Effekt<TreflisParams> {
  readonly object = new Group(); readonly flamme: Turbulentflamme; readonly gnister = new Gnister(60, 31);
  readonly p: TreflisParams = { tilstand: 'gløder', oksygen: 0.21 };
  private readonly u = { uTidK: { value: 0 }, uGlo: { value: 0 }, uKullY: { value: -0.014 } };
  private readonly tupp: Mesh; private readonly lys = new PointLight(0xff5a18, 0, 1, 2); private readonly roeyk = new Roeyk('stearin', 5, { hoyde: 0.2, tetthet: 2.2 });
  private t = 0; private glo = 0;
  constructor(bredde = 0.004, tykkelse = 0.0022, lengde = 0.022) {
    // avrundet, litt skrumpet tupp
    const nY = 14, nA = 20, pos: number[] = [], ix: number[] = [];
    for (let i = 0; i <= nY; i++) for (let j = 0; j <= nA; j++) {
      const y = -lengde * (1 - i / nY), a = (j / nA) * Math.PI * 2, e = klem(-y / 0.003), k = (0.25 + 0.75 * Math.sqrt(e)) * (y > -0.012 ? 0.9 + 0.08 * Math.sin(y * 2600 + a * 2) : 1.02), sq = 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))) ** 0.72;
      pos.push(Math.cos(a) * sq * bredde * 0.5 * k, y, Math.sin(a) * sq * tykkelse * 0.5 * k);
    }
    for (let i = 0; i < nY; i++) for (let j = 0; j < nA; j++) { const a = i * (nA + 1) + j, b = a + nA + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); }
    const topp = pos.length / 3; pos.push(0, 0.0002, 0); for (let j = 0; j < nA; j++) ix.push(nY * (nA + 1) + j, topp, nY * (nA + 1) + j + 1);
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(ix); g.computeVertexNormals();
    this.tupp = new Mesh(g, kullmateriale(this.u)); this.tupp.castShadow = true;
    this.flamme = new Turbulentflamme({ hoyde: 0.045, radius: 0.0055, sot: 1, styrke: 0 }, 6);
    this.object.add(this.tupp, this.flamme.object, this.lys, this.roeyk.object, this.gnister.object); this.flamme.object.position.y = -0.006;
  }
  update(dt: number, params?: Partial<TreflisParams>) {
    const p = Object.assign(this.p, params); this.t += dt; const ox = klem((p.oksygen - 0.21) / 0.79);
    if (p.tilstand === 'gløder' && ox > 0.35 && this.glo > 0.25) { p.tilstand = 'brenner'; this.gnister.kast('glo', 0, 0, 0, 14); }
    const br = p.tilstand === 'brenner';
    this.glo = mot(this.glo, p.tilstand === 'ute' ? 0 : br ? 0.75 + 0.25 * ox : 0.62 + 0.38 * ox, dt, p.tilstand === 'ute' ? 2.5 : 0.25);
    this.u.uTidK.value = this.t; this.u.uGlo.value = this.glo;
    // I ren oksygen er flammen kortere enn man tror, men mye lysere.
    this.flamme.vol.u.uStyrke.value = 1 + 2.6 * ox;
    this.flamme.update(dt, { styrke: br ? 1 : 0, hoyde: 0.042 + 0.028 * ox, radius: 0.0052 + 0.0035 * ox });
    settLoddrett(this.roeyk.object); this.roeyk.update(dt, { rate: br ? 0 : p.tilstand === 'gløder' ? 0.55 * (1 - ox) : 0.12 * this.glo });
    this.gnister.update(dt); this.lys.intensity = this.glo * 0.00035 * (1 + 0.2 * flakk(this.t * 0.4)) * FX.uLysskala.value;
  }
  dispose() { this.tupp.geometry.dispose(); (this.tupp.material as MeshStandardMaterial).dispose(); this.flamme.dispose(); this.roeyk.dispose(); this.gnister.dispose(); this.lys.dispose(); }
}

// ================================================================ alkalimetall på vann

/** Halen av små bobler etter metallet. De ligger på vannflaten i under et sekund og sprekker. */
class Boblespor {
  readonly object: Mesh<InstancedBufferGeometry, ShaderMaterial>; private a: InstancedBufferAttribute; private i = 0; private rest = 0; private t = 0; private sist = -9; private r = slump(29);
  constructor(readonly N = 260) {
    const q = new PlaneGeometry(1, 1), g = new InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.attributes.position); this.a = new InstancedBufferAttribute(new Float32Array(N * 4).fill(-9), 4).setUsage(DynamicDrawUsage); g.setAttribute('aB', this.a); g.instanceCount = N; g.boundingSphere = new Sphere(v3(), 0.05);
    const m = new ShaderMaterial({ transparent: true, depthWrite: false, uniforms: fxUniforms({ uT: { value: 0 }, uPx: { value: 900 } }),
      vertexShader: `attribute vec4 aB; uniform float uT,uPx; varying vec2 vQ; varying vec2 vI; varying vec3 vW;
void main(){ float r=aB.w, f=fract(aB.x*917.+aB.y*463.), liv=.30+.75*f, x=(uT-aB.z)/liv; vQ=position.xy*2.; vec4 c=modelViewMatrix*vec4(aB.x,.0002,aB.y,1.); float px=-c.z/uPx, R=max(r*(.6+.6*x),px*.8); vI=vec2(min(1.,r*r/(R*R)*1.6)*smoothstep(0.,.08,x)*step(x,1.),x); vec4 w=modelMatrix*vec4(aB.x+vQ.x*R,.0002,aB.y-vQ.y*R,1.); vW=w.xyz; gl_Position=x>=1.||x<0.?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `${FELLES}
varying vec2 vQ; varying vec2 vI; varying vec3 vW;
void main(){ float r=length(vQ); if(r>1.) discard; vec3 V=normalize(cameraPosition-vW), N=normalize(vec3(vQ.x,sqrt(max(0.,1.-r*r))+.08,-vQ.y)); float rand=smoothstep(.45,.95,r)*smoothstep(1.,.93,r), F=.05+.9*pow(1.-max(dot(N,V),0.),3.); vec3 c=miljo(reflect(-V,N),1.5)*F+miljo(vec3(0.,1.,0.),6.)*rand*.55; float a=(.10+.55*rand)*vI.x; gl_FragColor=vec4(c*vI.x,a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}` });
    settBlanding(m, 'legg-til'); this.object = new Mesh(g, m); this.object.frustumCulled = false; this.object.visible = false; this.object.layers.set(FX_LAG.effekt); this.object.renderOrder = FX_ORDEN.overflate + 1;
    this.object.onBeforeRender = (rr, _s, k) => { m.uniforms.uPx.value = rr.domElement.height * 0.5 * k.projectionMatrix.elements[5]; m.depthTest = FX.uHarDybde.value < 0.5; };
  }
  update(dt: number, x: number, z: number, y: number, rad: number, perS: number, maksR: number) {
    this.t += dt; this.object.position.y = y; this.rest += perS * dt; const A = this.a.array as Float32Array, r = this.r; let ny = false;
    while (this.rest >= 1) { this.rest--; const v = r() * 6.283, d = rad * (0.55 + 1.5 * r() * r()); let px = x + Math.cos(v) * d, pz = z + Math.sin(v) * d; const l = Math.hypot(px, pz); if (l > maksR) { px *= maksR / l; pz *= maksR / l; } const R = 0.0002 + 0.0007 * r() ** 2.4; A.set([px, pz, this.t - dt * r(), R], this.i * 4); this.i = (this.i + 1) % this.N; ny = true; this.sist = this.t; }
    if (ny) this.a.needsUpdate = true; this.object.visible = this.t - this.sist < 1.1; if (this.object.visible) this.object.material.uniforms.uT.value = this.t;
  }
  dispose() { this.object.geometry.dispose(); this.object.material.dispose(); }
}

export type Alkali = 'Li' | 'Na' | 'K' | 'Rb' | 'Cs';
/** Kula har ekte mål i geometrien, så pipelinen kjenner den igjen som en ting i glasset. */
const KULE = 0.003;
export interface AlkaliParams { aktiv: boolean; /** gram igjen */ gram: number; overflate: number; radius: number; /** brenner hydrogenet? K, Rb og Cs gjør alltid det. */ brenner: boolean }
const ALK: Record<Alkali, { rho: number; fart: number; tenner: boolean; smelter: boolean }> = {
  Li: { rho: 0.534, fart: 0.03, tenner: false, smelter: false }, Na: { rho: 0.97, fart: 0.13, tenner: false, smelter: true }, K: { rho: 0.89, fart: 0.17, tenner: true, smelter: true },
  Rb: { rho: 1.53, fart: 0.2, tenner: true, smelter: true }, Cs: { rho: 1.93, fart: 0.2, tenner: true, smelter: true },
};
/**
 * Metallkule som farer rundt på vannflaten. Natrium smelter til en blank kule og freser, kalium tenner hydrogenet med
 * lilla flamme. Origo er beholderens akse; `overflate` er vannhøyden. `spor` kalles der basen løses ut (fenolftaleinspor).
 */
export class Alkalimetall implements Effekt<AlkaliParams> {
  readonly object = new Group(); readonly gnister = new Gnister(200, 17); readonly flamme: Turbulentflamme;
  readonly p: AlkaliParams;
  /** Posisjon på flaten nå (m), og fart, til bølger og lyd. */
  readonly pos = new Vector2(); fart = 0;
  spor: ((x: number, z: number) => void) | null = null;
  /** Fast sted på flaten, når en film spiller av det som alt har skjedd. */
  styrt: { x: number; z: number } | null = null;
  private readonly bobler = new Boblespor();
  private readonly kule: Mesh<SphereGeometry, MeshStandardMaterial>; private readonly taake = new Roeyk('damp', 7, { hoyde: 0.075, radius: 0.0035, tetthet: 1.4 });
  private v = new Vector2(); private t = 0; private s = 0; private sist = 0; private r = slump(41); private naeste = 0.2;
  constructor(readonly metall: Alkali = 'Na') {
    this.p = { aktiv: true, gram: 0.05, overflate: 0.05, radius: 0.03, brenner: false };
    this.kule = new Mesh(new SphereGeometry(KULE, 28, 20), new MeshStandardMaterial({ color: metall === 'Cs' ? 0xe9d49a : 0xdcdcdf, metalness: 1, roughness: metall === 'Li' ? 0.55 : 0.14 })); this.kule.castShadow = true;
    if (metall === 'Li') { const p = this.kule.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + 0.16 * Math.sin((p.getX(i) / KULE) * 5 + 1) * Math.cos((p.getZ(i) / KULE) * 4) + 0.1 * Math.sin((p.getY(i) / KULE) * 9); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.75, p.getZ(i) * k); } this.kule.geometry.computeVertexNormals(); }
    const F: Record<Alkali, Rgb> = { Li: [1, 0.05, 0.12], Na: [1, 0.5, 0.0], K: [0.62, 0.22, 1.0], Rb: [0.9, 0.12, 0.45], Cs: [0.45, 0.3, 1] };
    this.flamme = new Turbulentflamme({ hoyde: 0.04, radius: 0.007, sot: 0.12, farge: F[metall], styrke: 0 }, 12);
    this.object.add(this.kule, this.flamme.object, this.taake.object, this.gnister.object, this.bobler.object);
  }
  update(dt: number, params?: Partial<AlkaliParams>) {
    const p = Object.assign(this.p, params), a = ALK[this.metall], pa = p.aktiv && p.gram > 1e-5; this.t += dt;
    const rad = Math.cbrt((p.gram / a.rho) * (3 / (4 * Math.PI))) / 100; this.s = mot(this.s, pa ? 1 : 0, dt, 0.08);
    // Rekylen fra hydrogenet skifter retning hele tiden; glassveggen spretter den tilbake.
    if ((this.naeste -= dt) < 0) { this.naeste = 0.12 + 0.35 * this.r(); const v = this.r() * 6.283, k = a.fart * (0.5 + this.r()); this.v.x += Math.cos(v) * k; this.v.y += Math.sin(v) * k; }
    const b = Math.exp(-dt * 2.4); this.v.multiplyScalar(b); if (!pa) this.v.multiplyScalar(0.9);
    this.pos.addScaledVector(this.v, dt); const l = this.pos.length(), R = Math.max(0.001, p.radius - rad * 1.15);
    if (l > R) { const nx = this.pos.x / l, nz = this.pos.y / l, vn = this.v.x * nx + this.v.y * nz; if (vn > 0) { this.v.x -= 1.7 * vn * nx; this.v.y -= 1.7 * vn * nz; } this.pos.multiplyScalar(R / l); }
    if (this.styrt) { this.v.set((this.styrt.x - this.pos.x) / Math.max(dt, 1e-4), (this.styrt.z - this.pos.y) / Math.max(dt, 1e-4)).clampLength(0, 0.3); this.pos.set(this.styrt.x, this.styrt.z); }
    this.fart = this.v.length(); const x = this.pos.x, z = this.pos.y, dirr = 0.0006 * Math.sin(this.t * 71) * (pa ? 1 : 0);
    this.kule.visible = pa; const vb = a.smelter ? 0.1 * Math.sin(this.t * 43) : 0; const sk = rad / KULE; this.kule.scale.set(sk * (1 + vb * 0.4), sk * (0.9 - vb * 0.4), sk * (1 + vb * 0.4));
    this.kule.position.set(x, p.overflate + rad * (a.rho < 0.6 ? 0.45 : 0.32) + dirr, z); this.kule.rotation.set(this.t * 3, this.t * 5, 0);
    const br = pa && (a.tenner || p.brenner);
    this.flamme.object.position.set(x, p.overflate + rad * 0.5, z); this.flamme.update(dt, { styrke: br ? 1 : 0, hoyde: 0.026 + rad * 9, radius: 0.0032 + rad * 1.7, vindX: -this.v.x * 0.9, vindZ: -this.v.y * 0.9 });
    this.flamme.vol.u.uStyrke.value = klem(1 + (rad - 0.003) / 0.0034, 1, 3.4); // en tykkere flamme lyser sterkere
    this.taake.object.position.set(x, p.overflate + rad * 0.6, z); this.taake.update(dt, { rate: pa ? 0.85 : 0, vindX: -this.v.x, vindZ: -this.v.y });
    this.bobler.update(dt, x, z, p.overflate, rad, pa ? 120 + 160 * Math.min(1, rad / 0.003) : 0, p.radius);
    if (pa) { this.gnister.gulv = p.overflate; if (br) this.gnister.strom('kalium', x, p.overflate + rad, z, a.tenner ? 26 : 9, dt); this.sist += dt; if (this.sist > 0.09) { this.sist = 0; this.spor?.(x, z); } }
    this.gnister.update(dt);
  }
  /** En ny bit i det samme glasset: ingen flamme, damp eller gnister fra den forrige, og samme vei som sist. */
  forfra() { for (let i = 0; i < 8; i++) this.update(0.5, { aktiv: false }); this.pos.set(0, 0); this.v.set(0, 0); this.t = this.s = this.sist = 0; this.naeste = 0.2; this.r = slump(41); }
  /** Det lille smellet til slutt, når den siste resten spruter. */
  sprut(n = 40) { this.gnister.kast('kalium', this.pos.x, this.p.overflate + 0.002, this.pos.y, n, 0, 0.8, 0, 1.4); }
  dispose() { this.kule.geometry.dispose(); this.kule.material.dispose(); this.flamme.dispose(); this.taake.dispose(); this.gnister.dispose(); this.bobler.dispose(); }
}

// ================================================================ magnesium

export interface MagnesiumParams { tent: boolean; /** 1 i luft; > 1 i ren oksygen, ca. 0,7 i CO₂. */ styrke: number }
/** Magnesiumbånd som brenner fra enden (origo) og opp langs +y mot tanga. Etterlater hvit, sprø aske. */
export class Magnesiumbaand implements Effekt<MagnesiumParams> {
  readonly object = new Group(); readonly lys = new PointLight(0xf2f6ff, 0, 12, 2); readonly gnister = new Gnister(140, 23);
  readonly p: MagnesiumParams = { tent: false, styrke: 1 };
  /** Brent lengde, m. */ brent = 0;
  private readonly baand: Mesh<BufferGeometry, MeshStandardMaterial>; private readonly kjerne = new Kjerne(); private readonly halo: Turbulentflamme; private readonly roeyk = new Roeyk('mgo', 9, { rate: 0 });
  private readonly u = { uFrontM: { value: 0 }, uTentM: { value: 0 } }; private t = 0; private s = 0;
  constructor(readonly lengde = 0.1, bredde = 0.0032) {
    const N = 70, pos: number[] = [], uv: number[] = [], ix: number[] = [], bue = (y: number) => 0.006 * Math.sin((y / lengde) * 5) * (1 - y / lengde);
    for (let i = 0; i <= N; i++) for (let j = 0; j < 3; j++) { const y = (i / N) * lengde; pos.push((j / 2 - 0.5) * bredde, y, bue(y) + (j === 1 ? 0.0002 : 0)); uv.push(j / 2, y); }
    for (let i = 0; i < N; i++) for (let j = 0; j < 2; j++) { const a = i * 3 + j; ix.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); g.setIndex(ix); g.computeVertexNormals();
    const m = new MeshStandardMaterial({ color: 0xb9bbbd, metalness: 1, roughness: 0.38, side: DoubleSide }), u = this.u;
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u, { uStoy: fxUniforms().uStoy, uLysskala: FX.uLysskala });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nprecision highp sampler3D; uniform sampler3D uStoy; uniform float uFrontM; varying float vY; varying vec3 vPm;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
vY=position.y; vPm=position; float ask=smoothstep(uFrontM+.001,uFrontM-.003,position.y); vec3 sn=texture(uStoy,vec3(position.y*23.,position.x*70.,.4)).rgb-.5;
transformed+=sn*vec3(.0032,.0006,.0045)*ask; transformed.x*=1.-.25*ask; float fall=max(uFrontM-position.y,0.); transformed.z+=fall*fall*2.2; transformed.y+=fall*.12;`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nprecision highp sampler3D; uniform sampler3D uStoy; uniform float uFrontM,uTentM,uLysskala; varying float vY; varying vec3 vPm;')
        .replace('#include <color_fragment>', `#include <color_fragment>
float as=smoothstep(uFrontM+.0005,uFrontM-.0015,vY), an=texture(uStoy,vPm*140.).r; if(as>.5&&an<.33) discard; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.86,.85)*(.65+.5*an),as);`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,1.,as);').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor*=1.-as;')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
float dy=uFrontM-vY; totalEmissiveRadiance+=uTentM*uLysskala*(vec3(80.,82.,88.)*exp(-pow(dy/.0016,2.))+vec3(6.,1.6,.25)*as*exp(-dy/.006));`);
    };
    this.baand = new Mesh(g, m); this.baand.castShadow = true;
    this.halo = new Turbulentflamme({ hoyde: 0.03, radius: 0.0055, sot: 1, tone: [0.94, 0.97, 1.0], styrke: 0 }, 19);
    this.object.add(this.baand, this.kjerne, this.halo.object, this.roeyk.object, this.gnister.object, this.lys);
  }
  update(dt: number, params?: Partial<MagnesiumParams>) {
    const p = Object.assign(this.p, params), pa = p.tent && this.brent < this.lengde * 0.97; this.t += dt;
    // Båndet brenner ujevnt, omtrent 4–6 mm/s.
    if (pa) this.brent += dt * 0.0052 * p.styrke * (1 + 0.5 * flakk(this.t * 0.7));
    this.s = mot(this.s, pa ? p.styrke : 0, dt, pa ? 0.15 : 0.25); const y = this.brent, z = 0.006 * Math.sin((y / this.lengde) * 5) * (1 - y / this.lengde), f = 1 + 0.22 * flakk(this.t * 2.3) + 0.12 * flakk(this.t * 5.1, 2);
    this.u.uFrontM.value = y; this.u.uTentM.value = this.s;
    this.kjerne.position.set(0, y + 0.0015, z); this.kjerne.sett(0.0046 * (0.9 + 0.1 * f), 0.0058 * f, [0.93, 0.97, 1.0], 420 * this.s * f, this.t);
    this.halo.object.position.set(0, y - 0.001, z); this.halo.vol.u.uStyrke.value = 1.6; this.halo.update(dt, { styrke: this.s > 0.05 ? this.s : 0 });
    this.roeyk.object.position.set(0, y + 0.014, z); settLoddrett(this.roeyk.object); this.roeyk.update(dt, { rate: pa ? 0.9 * p.styrke : 0 });
    if (pa) this.gnister.strom('magnesium', 0, y, z, 16, dt); this.gnister.update(dt);
    this.lys.position.set(0, y + 0.004, z + 0.012); this.lys.intensity = 0.9 * this.s * f * FX.uLysskala.value;
  }
  dispose() { this.baand.geometry.dispose(); this.baand.material.dispose(); this.kjerne.dispose(); this.halo.dispose(); this.roeyk.dispose(); this.gnister.dispose(); this.lys.dispose(); }
}

// ================================================================ jernull

export interface JernullParams { tent: boolean; /** 0,21 = luft, 1 = oksygen */ oksygen: number }
/** Dott av fin ståltråd der gløden brer seg fra tennpunktet. Origo midt i dotten. */
export class Jernull implements Effekt<JernullParams> {
  readonly object = new Group(); readonly gnister = new Gnister(420, 29); readonly lys = new PointLight(0xffa050, 0, 3, 2);
  readonly p: JernullParams = { tent: false, oksygen: 0.21 };
  private readonly mesh: Mesh<BufferGeometry, ShaderMaterial>; private t = 0; private front = 0; private readonly pk: Float32Array; private r = slump(77);
  constructor(readonly radius = 0.016, traader = 260, fro = 14) {
    const r = slump(fro), S = 16, pos: number[] = [], tan: number[] = [], inf: number[] = [], ix: number[] = []; const pk: number[] = [];
    for (let k = 0; k < traader; k++) {
      // hver tråd: jevnt krummet kurve gjennom dotten, som tvunnet ull
      const u = r() * 6.283, c = 2 * r() - 1, s = Math.sqrt(1 - c * c), R = radius * Math.cbrt(r()) * 0.92, a = r() * 6.283, b = (r() - 0.5) * 1.4;
      let x = Math.cos(u) * s * R * 1.25, y = c * R * 0.72, z = Math.sin(u) * s * R; let dx = Math.cos(a) * Math.cos(b), dy = Math.sin(b) * 0.7, dz = Math.sin(a) * Math.cos(b);
      const kx = (r() - 0.5) * 2, ky = (r() - 0.5) * 2, kz = (r() - 0.5) * 2, L = radius * (0.09 + 0.11 * r()), w = 0.000022 + 0.00004 * r(), start = pos.length / 3;
      for (let i = 0; i <= S; i++) {
        const d = Math.hypot(x / 1.25, y / 0.72, z) / radius; if (d > 1) { dx -= x * 14; dy -= y * 24; dz -= z * 14; }
        dx += kx * 0.16 + (r() - 0.5) * 0.18; dy += ky * 0.12 + (r() - 0.5) * 0.18; dz += kz * 0.16 + (r() - 0.5) * 0.18; const n = Math.hypot(dx, dy, dz); dx /= n; dy /= n; dz /= n;
        for (const e of [-1, 1]) { pos.push(x, y, z); tan.push(dx, dy, dz); inf.push(e, w, r()); } pk.push(x, y, z);
        x += dx * L; y += dy * L; z += dz * L;
      }
      for (let i = 0; i < S; i++) { const o = start + i * 2; ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
    }
    this.pk = new Float32Array(pk);
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('aT', new BufferAttribute(new Float32Array(tan), 3)); g.setAttribute('aI', new BufferAttribute(new Float32Array(inf), 3)); g.setIndex(ix);
    const m = new ShaderMaterial({
      side: DoubleSide, uniforms: fxUniforms({ uFrontJ: { value: -1 }, uTidJ: { value: 0 }, uStart: { value: v3(radius, -radius * 0.3, 0) }, uPiksel: { value: 1000 }, uHeit: { value: 1 }, uRad: { value: radius } }),
      vertexShader: /* glsl */ `attribute vec3 aT,aI; uniform float uPiksel; uniform vec3 uStart; varying vec3 vT,vV,vP; varying float vD,vS,vDyp,vW; uniform float uRad;
void main(){ vec4 p=modelViewMatrix*vec4(position,1.); vec3 t=normalize(mat3(modelViewMatrix)*aT), n=normalize(cross(t,normalize(-p.xyz)));
  float px=-p.z/uPiksel, w=max(aI.y,px*.52); vW=aI.y/w; p.xyz+=n*aI.x*w; vT=normalize(mat3(modelMatrix)*aT); vP=position; vD=length(position-uStart); vS=aI.z; vDyp=clamp(1.-length(position/vec3(1.25,.72,1.))/uRad,0.,1.);
  vV=normalize(cameraPosition-(modelMatrix*vec4(position,1.)).xyz); gl_Position=projectionMatrix*p; }`,
      fragmentShader: /* glsl */ `${FELLES}
uniform float uFrontJ,uTidJ,uHeit; varying vec3 vT,vV,vP; varying float vD,vS,vDyp,vW;
void main(){
  float n=stoy1(vP*22.)*.0055+stoy1(vP*61.)*.0028, d=uFrontJ-vD+n;            /* tid siden fronten passerte, som lengde */
  float brent=smoothstep(0.,.003,d);
  /* tynn metalltråd: speiler et helt kjegleutsnitt av rommet */
  vec3 N=normalize(vV-vT*dot(vV,vT)); float ao=mix(1.,.22,vDyp);
  vec3 k=mix(vec3(.52,.51,.50),vec3(.055,.06,.085),brent);
  vec3 L=miljo(reflect(-vV,N),3.)*.75+miljo(vec3(0.,1.,0.),6.)*.25;
  vec3 c=k*L*ao*mix(1.,.8,vW);
  /* glød: fort opp, avkjøles på ca. et sekund. Tynne tråder flammer hvitt i oksygen */
  float g=smoothstep(0.,.0022,d)*exp(-max(d,0.)/(.0075*(.6+.8*vS))), fl=.65+.6*stoy1(vec3(vP.xy*70.,uTidJ*2.3+vS*3.));
  float T=g*fl*uHeit; c+=(vec3(2.6,.56,.0)*T+vec3(13.,7.,.7)*T*T*T*T)*uLysskala;
  gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    });
    this.mesh = new Mesh(g, m); this.mesh.castShadow = true; this.mesh.onBeforeRender = (rr, _s, k) => { m.uniforms.uPiksel.value = rr.domElement.height * 0.5 * k.projectionMatrix.elements[5]; };
    this.object.add(this.mesh, this.gnister.object, this.lys);
  }
  /** Andel som har brent, 0..1. */
  get andel() { return klem(this.front / (this.radius * 2.6)); }
  update(dt: number, params?: Partial<JernullParams>) {
    const p = Object.assign(this.p, params), u = this.mesh.material.uniforms, ox = klem((p.oksygen - 0.21) / 0.79); this.t += dt;
    // Fronten går videre et stykke etter at alt har brent, så de siste trådene også får kjølne.
    if (p.tent && this.front < this.radius * 2.6 + 0.09) this.front += dt * (0.0075 + 0.03 * ox);
    const lever = p.tent ? klem(this.front / 0.006) * (1 - mykt(0.8, 1, this.andel)) : 0, st = u.uStart.value as Vector3;
    u.uFrontJ.value = p.tent ? this.front : -1; u.uTidJ.value = this.t; u.uHeit.value = 1 + 0.9 * ox;
    // gnister fra tråder som fronten er i ferd med å passere
    if (lever > 0.05) { let n = (45 + 380 * ox) * lever * dt; n = Math.floor(n) + (this.r() < n % 1 ? 1 : 0);
      for (let i = 0, f = 0; i < 60 && f < n; i++) { const o = Math.floor((this.r() * this.pk.length) / 3) * 3, x = this.pk[o], y = this.pk[o + 1], z = this.pk[o + 2], d = this.front - Math.hypot(x - st.x, y - st.y, z - st.z); if (d > 0 && d < 0.008) { this.gnister.kast('jern', x, y, z, 1, x * 25, y * 20 + 0.5, z * 25, 0.5 + 0.9 * ox); f++; } } }
    this.gnister.gulv = -0.5; this.gnister.update(dt);
    this.lys.intensity = 0.006 * lever * (1 + 5 * ox) * (1 + 0.3 * flakk(this.t * 1.5)) * FX.uLysskala.value;
  }
  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.gnister.dispose(); this.lys.dispose(); }
}

// ================================================================ termitt og andre voldsomme blandinger

/** Fontene av hvitglødende jern og slagg. Origo i digelåpningen. `start()`, varer `varighet` sekunder. */
export class Termitt implements Effekt {
  readonly object = new Group(); readonly lys = new PointLight(0xffd9a0, 0, 12, 2); readonly gnister = new Gnister(1300, 51);
  private readonly kjerne = new Kjerne(); private readonly flamme: Turbulentflamme; private readonly roeyk = new Roeyk('brun', 13, { rate: 0, hoyde: 0.5, radius: 0.02, tetthet: 1.0, farge: [0.55, 0.47, 0.40] });
  private t = 1e9; private T = 0; varighet = 5;
  constructor(radius = 0.017) {
    this.flamme = new Turbulentflamme({ hoyde: 0.16, radius, sot: 1, styrke: 0 }, 33);
    this.object.add(this.kjerne, this.flamme.object, this.roeyk.object, this.gnister.object, this.lys); this.kjerne.position.y = 0.006;
  }
  get aktiv() { return this.t < this.varighet; }
  /** 0..1 hvor voldsomt det er nå (lyd, lys, skjelving). */
  get styrke() { const a = this.t / this.varighet; return a >= 1 ? 0 : mykt(0, 0.22, a) * (1 - mykt(0.55, 1, a)); }
  start(varighet = 5) { this.t = 0; this.varighet = varighet; }
  update(dt: number) {
    this.t += dt; this.T += dt; const s = this.styrke, f = 1 + 0.2 * flakk(this.T * 2.1), forst = this.t < this.varighet * 0.2 ? 1 : 0;
    this.kjerne.sett(0.013 * (0.4 + 0.6 * s), 0.011 * (0.4 + 0.6 * s) * f, [1, 0.80, 0.50], 130 * Math.max(s, this.aktiv ? 0.12 : 0) * f, this.T);
    this.flamme.vol.u.uStyrke.value = 5; this.flamme.update(dt, { styrke: s > 0.02 ? 0.35 + 0.75 * s : 0 });
    this.roeyk.object.position.y = 0.09; this.roeyk.update(dt, { rate: s });
    this.gnister.gulv = -this.object.position.y; if (this.aktiv) { this.gnister.strom('termitt', 0, 0.006, 0, 80 * forst + 950 * s, dt, 0, 1, 0, 0.6 + 0.6 * s); } this.gnister.update(dt);
    this.lys.position.y = 0.05; this.lys.intensity = (0.9 * s + (this.aktiv ? 0.03 : 0)) * f * FX.uLysskala.value;
  }
  dispose() { this.kjerne.dispose(); this.flamme.dispose(); this.roeyk.dispose(); this.gnister.dispose(); this.lys.dispose(); }
}
