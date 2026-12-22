/**
 * Glassrør: sidestusser, kraner, bøyde rør, kjølere. Tverrsnittet er en sirkel rundt en senterlinje, så
 * brytningen regnes i den lokale sylinderen. Kan stå tomt eller ha væske opp til en verdenshøyde.
 *   const m = rorMesh(kurve, 0.005, 0.0038);  // meter
 */
import { BufferAttribute, BufferGeometry, NoBlending, Mesh, ShaderMaterial, Vector3, Vector4, Matrix3, Matrix4, Vector2, type Curve, type IUniform } from 'three';
import { fxUniforms } from '../effects/felles.ts';
import { FELLES } from './omgivelse.ts';
import { KJERNE, SYN } from './sporing.glsl.ts';
import { vek3, vek4 } from './karmateriale.ts';
import { tomtTrykk } from './trykk.ts';

const VERT = `
attribute vec3 aSenter, aTangent; attribute vec2 aRad; attribute float aEnde;
varying vec3 vV, vS, vT, vNn; varying vec2 vR; varying float vE;
void main(){ vec4 w=modelMatrix*vec4(position,1.); mat3 m=mat3(modelMatrix); vV=w.xyz; vS=(modelMatrix*vec4(aSenter,1.)).xyz; vT=m*aTangent; vNn=m*normal; vR=aRad; vE=aEnde; gl_Position=projectionMatrix*viewMatrix*w; }`;
const FRAG = `
varying vec3 vV, vS, vT, vNn; varying vec2 vR; varying float vE;
float gPiksCm = .01; float uTrykkLod(){ return 0.; }
${KJERNE}
${SYN}
uniform vec4 uRorV; uniform vec3 uRorFarge; uniform float uMatt;
// Avstand langs strålen til sylinderen med radius r, i planet vinkelrett på aksen. s=+1: ut av, −1: inn i.
float syl(vec2 o, vec2 d, float r, float s){ float A=dot(d,d),B=dot(o,d),C=dot(o,o)-r*r,D=B*B-A*C; if(D<0.||A<1e-9) return -1.; return (-B+s*sqrt(D))/A; }
void main(){
  vec3 dW=normalize(vV-cameraPosition), T=normalize(vT), n=normalize(vNn);
  float sn=dot(n,dW); if(sn>-.02) n=normalize(n-dW*(sn+.02));
  vec3 r0=reflect(dW,n); float lod=clamp(log2(length(fwidth(r0))*uKubePix+1e-4)-.4,0.,5.)+uMatt*4., ct;
  float F=fresnel(-dot(dW,n),1./N_GLASS,ct);
  vec3 col=F*miljo(vV,r0,lod), thr=vec3(1.-F), d=refract(dW,n,1./N_GLASS);
  vec3 e1=normalize(abs(T.y)<.9?cross(T,vec3(0.,1.,0.)):cross(T,vec3(1.,0.,0.))), e2=cross(T,e1), q=vV-vS;
  vec2 o=vec2(dot(q,e1),dot(q,e2)), h=vec2(dot(d,e1),dot(d,e2)); vec3 P=vV; float R=vR.x*1.0001, r=vR.y;
  vec3 dL=dW;
  if(vE<.5){
    float t=syl(o,h,r,-1.);
    if(t>0.){
      P+=d*t; o+=h*t; thr*=exp(-uGlassAbs*t*100.);
      bool v=P.y<uRorV.w; float nk=v?1.335:1.; vec2 m2=-o/r; vec3 m=e1*m2.x+e2*m2.y; // inn mot aksen
      m=-m; float c=-dot(d,m), e=N_GLASS/nk; F=fresnel(max(c,.001),e,ct);
      if(F<1.){
        col+=thr*F*miljo(P,reflect(dW,m),lod); thr*=1.-F; d=normalize(e*d+(e*c-ct)*m); dL=d; h=vec2(dot(d,e1),dot(d,e2));
        t=max(syl(o,h,r,1.),0.); if(v) thr*=exp(-uRorV.rgb*t*100.); P+=d*t; o+=h*t;
        m2=-o/r; m=e1*m2.x+e2*m2.y; c=-dot(d,m); e=nk/N_GLASS; F=fresnel(max(c,.001),e,ct); col+=thr*F*miljo(P,reflect(d,m),lod); thr*=1.-F; d=normalize(e*d+(e*c-ct)*m);
      } else d=reflect(d,m);
      h=vec2(dot(d,e1),dot(d,e2));
    }
    for(int i=0;i<3;i++){
      t=max(syl(o,h,R,1.),0.); P+=d*t; o+=h*t; thr*=exp(-uGlassAbs*t*100.);
      vec2 m2=o/R; vec3 m=e1*m2.x+e2*m2.y; float c=dot(d,m); F=fresnel(max(c,.001),N_GLASS,ct);
      if(F>=1.){ d=reflect(d,m); h=vec2(dot(d,e1),dot(d,e2)); continue; }
      col+=thr*F*miljo(P,reflect(dL,m),lod); thr*=1.-F; d=normalize(N_GLASS*d+(ct-N_GLASS*c)*m); break;
    }
  } else d=dW;
  thr*=uRorFarge;
  vec3 u=utIRommet(P,d); vec2 px=fwidth(u.xy)*vec2(textureSize(uBak,0));
  float lB=clamp(log2(max(px.x,px.y)+1e-4)-.6,0.,2.5)+uMatt*4., lE=clamp(log2(length(fwidth(d))*uKubePix+1e-4)-.4,0.,4.)+uMatt*4.;
  vec3 bak=u.z>0.?textureLod(uBak,u.xy,lB).rgb:vec3(0.); if(u.z<1.) bak=mix(miljo(P,d,lE),bak,u.z);
  if(uMatt>0.){ vec3 l=irr(n)*.75; bak=mix(bak,l,uMatt*.55); }
  gl_FragColor=vec4(min(col+thr*bak,vec3(60.)),1.);
}`;

export function rorMateriale(o: { matt?: number; farge?: [number, number, number] } = {}) {
  const t = tomtTrykk();
  const u = {
    ...FELLES, uStoy: fxUniforms().uStoy as IUniform, uRorV: { value: new Vector4(0, 0, 0, -1e3) }, uRorFarge: { value: new Vector3(...(o.farge ?? [1, 1, 1])) }, uMatt: { value: o.matt ?? 0 },
    uGlassAbs: { value: new Vector3(0.06, 0.018, 0.03) }, uNL: { value: 0 }, uLag: { value: vek4(3) }, uAbs: { value: vek4(3) }, uSpr: { value: vek4(3) }, uEmi: { value: vek3(3) }, uPl: { value: vek4(6) }, uPlF: { value: vek3(6) },
    uS: { value: vek4(4) }, uNo: { value: vek4(4) }, uAnt: { value: new Vector2() }, uVirvel: { value: new Vector4(0, 1, 0, 0) }, uOpp: { value: new Vector3(0, 1, 0) }, uSed: { value: new Vector4(-1, 0, 1, 0) }, uSedM: { value: new Vector4(0, 1, 0, 0) },
    uTrykk: { value: t.tekstur }, uEtikett: { value: t.tekstur }, uTrykkR: { value: t.omrade }, uEtikettR: { value: t.omrade }, uL2W: { value: new Matrix4() }, uRot: { value: new Matrix3() },
  };
  return new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: u as unknown as Record<string, IUniform>, defines: { MAKS_SEG: 4, FLATESTEG: 2, TINGSTEG: 2, SKYSTEG: 2, UTSTEG: 7, SPRETT: 1 }, blending: NoBlending, toneMapped: false });
}

/** Rør langs en kurve (m). R ytre, r indre radius; kan variere med s ∈ [0, 1]. */
export function rorGeometri(k: Curve<Vector3>, R: number | ((s: number) => number), r: number | ((s: number) => number), n = 48, m = 28): BufferGeometry {
  const f = k.computeFrenetFrames(n, false), pos: number[] = [], nor: number[] = [], sen: number[] = [], tan: number[] = [], rad: number[] = [], ende: number[] = [], idx: number[] = [];
  const Rs = (s: number) => (typeof R === 'number' ? R : R(s)), rs = (s: number) => (typeof r === 'number' ? r : r(s)), c = new Vector3(), v = new Vector3();
  const punkt = (i: number, a: number, q: number) => { k.getPointAt(i / n, c); v.copy(f.normals[i]).multiplyScalar(Math.cos(a)).addScaledVector(f.binormals[i], Math.sin(a)); return [c.x + v.x * q, c.y + v.y * q, c.z + v.z * q]; };
  for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) {
    const a = (j / m) * 2 * Math.PI; pos.push(...punkt(i, a, Rs(i / n))); nor.push(v.x, v.y, v.z); sen.push(c.x, c.y, c.z); tan.push(f.tangents[i].x, f.tangents[i].y, f.tangents[i].z); rad.push(Rs(i / n), rs(i / n)); ende.push(0);
    if (i && j) { const b = i * (m + 1) + j, d = b - m - 1; idx.push(d - 1, d, b - 1, b - 1, d, b); }
  }
  for (const i of [0, n]) { // endeflater
    const b0 = pos.length / 3, t = f.tangents[i], s = i ? 1 : -1;
    for (let j = 0; j <= m; j++) for (const q of [rs(i / n), Rs(i / n)]) { pos.push(...punkt(i, (j / m) * 2 * Math.PI, q)); nor.push(t.x * s, t.y * s, t.z * s); sen.push(c.x, c.y, c.z); tan.push(t.x, t.y, t.z); rad.push(Rs(i / n), rs(i / n)); ende.push(1); }
    for (let j = 0; j < m; j++) { const a = b0 + j * 2; s > 0 ? idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) : idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  }
  for (let i = 0; i < idx.length; i += 3) {
    const [A, B, C] = [idx[i], idx[i + 1], idx[i + 2]].map((q) => q * 3), u = [0, 1, 2].map((q) => pos[B + q] - pos[A + q]), w = [0, 1, 2].map((q) => pos[C + q] - pos[A + q]);
    if ((u[1] * w[2] - u[2] * w[1]) * nor[B] + (u[2] * w[0] - u[0] * w[2]) * nor[B + 1] + (u[0] * w[1] - u[1] * w[0]) * nor[B + 2] < 0) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
  }
  const g = new BufferGeometry(), at = (n: string, a: number[], s: number) => g.setAttribute(n, new BufferAttribute(new Float32Array(a), s));
  at('position', pos, 3); at('normal', nor, 3); at('aSenter', sen, 3); at('aTangent', tan, 3); at('aRad', rad, 2); at('aEnde', ende, 1); g.setIndex(idx); g.computeBoundingSphere();
  return g;
}
export function rorMesh(k: Curve<Vector3>, R: number | ((s: number) => number), r: number | ((s: number) => number), o: { matt?: number; n?: number; m?: number; farge?: [number, number, number] } = {}) {
  const x = new Mesh(rorGeometri(k, R, r, o.n, o.m), rorMateriale(o)); x.layers.set(1); return x;
}
