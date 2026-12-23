/**
 * Skygge og kaustikk fra en beholder på benken. Fotoner trekkes etter rommets lysfordeling, spores gjennom
 * den samme glass- og væskemodellen i en vertekskyggelegger og summeres i et lite kart som benken ganges med.
 * Hvert foton som treffer glasset, trekkes fra der det ellers ville landet og legges til der det faktisk lander.
 */
import {
  AddEquation, BufferAttribute, BufferGeometry, CustomBlending, HalfFloatType, LinearFilter, Mesh, OneFactor, OrthographicCamera, PlaneGeometry, Points, Scene, ShaderMaterial,
  SrcColorFactor, Vector3, Vector4, Matrix3, WebGLRenderTarget, ZeroFactor, type IUniform, type WebGLRenderer,
} from 'three';
import type { KjerneUniforms } from './karmateriale.ts';
import { MAKS_SEG } from './profilgeo.ts';
import { FELLES } from './omgivelse.ts';
import { KJERNE } from './sporing.glsl.ts';

const VERT = /* glsl */ `
precision highp float; precision highp int;
uniform sampler2D uRetninger;
uniform vec3 uSenter;   // omsluttende kule, lokale cm
uniform float uRad, uVekt, uHalv, uFro, uKeramisk, uMunnR, uPunkt;
uniform mat3 uRot;      // lokal → verden
uniform vec3 uPos;      // verdensposisjon i cm relativt til kartets midte
varying vec3 vL;
${KJERNE}
// R3-følgen (kvasitilfeldig) i heltall: jevnt fordelte fotoner gir lite støy selv med få runder.
float r3(uint i, uint a) { return float(i * a + 2147483648U) / 4294967296.; }
void main() {
  gl_Position = vec4(2., 2., 0., 1.); gl_PointSize = 1.; vL = vec3(0.);
  uint s = uint(gl_VertexID) / 2U + uint(uFro) * NFOT; bool pluss = (gl_VertexID & 1) == 1;
  int i = int(r3(s, 3518319155U) * 4095.99);
  vec3 w = texelFetch(uRetninger, ivec2(i % 64, i / 64), 0).xyz;
  vec3 a = normalize(abs(w.y) > .9 ? cross(w, vec3(1., 0., 0.)) : cross(w, vec3(0., 1., 0.))), b = cross(w, a);
  float r = sqrt(r3(s, 2882110345U)) * uRad, f = r3(s, 2360945575U) * 6.2831853;
  vec3 oW = a * cos(f) * r + b * sin(f) * r + w * uRad * 1.6;    // relativt til kulens senter
  vec3 cW = uRot * uSenter + uPos, dW = -w;
  vec3 land; vec3 L = vec3(1.);
  vec3 o = oW * uRot + uSenter, d = dW * uRot, n; float t, ct;
  // Første treff utenfra: ytterflaten, eller munningen.
  t = 1e9; int k = -1; float ff = 0.; vec3 n1; bool munn = false;
#ifdef KASSE
  { float H = uForm.x + uForm.y; float q = boks(o, d, vec3(-H, 0., -H), vec3(H, uTopp, H), false, n1); if (q < 1e8) { t = q; k = 0; } }
#elif defined(UROR)
  if (treffU(o, d, uForm.z, 1., t, n1)) k = 0;
#else
  for (int j = 0; j < uAnt.x; j++) kjegle(j, o, d, -1., t, ff, k);
  if (k >= 0) n1 = segNormal(k, ff, o + d * t);
  if (d.y < 0.) { float tm = (uTopp - o.y) / d.y; vec3 q = o + d * tm; if (tm < t && length(q.xz) < uMunnR) { t = tm; munn = true; k = 0; } }
#endif
  if (k < 0) return;
  float skala = uVekt / max(w.y, .12);
  if (!pluss) {
    vec3 q = oW + cW; q += dW * (q.y / w.y); land = q; L = vec3(-1.);
  } else {
    vec3 p = o + d * t; bool iGlass = !munn, ute = false, spredt = false; int lag = 0;
    if (uKeramisk > .5) return;
    if (munn) lag = lagVed(p); else { float F = fresnel(-dot(d, n1), 1. / N_GLASS, ct); L *= 1. - F; d = refract(d, n1, 1. / N_GLASS); }
    for (int i = 0; i < 9; i++) {
      if (iGlass) {
        bool ytre; if (!treffGlass(p, d, t, n, ytre)) { L = vec3(0.); break; }
        p += d * t; L *= exp(-uGlassAbs * t); float c = dot(d, n), e;
        if (!ytre) { if (uSed.x >= 0. && p.y < uSed.x) { L = vec3(0.); break; } lag = lagVed(p); }
        e = N_GLASS / (ytre ? 1. : brytning(lag));
        float F = fresnel(c, e, ct); if (F >= 1.) { d = reflect(d, n); continue; }
        L *= 1. - F; d = normalize(e * d + (ct - e * c) * n); if (ytre) { ute = true; break; } iGlass = false;
      } else {
        bool vegg = treffVegg(p, d, t, n); if (!vegg) t = d.y > 1e-4 ? (uTopp - p.y) / d.y : 50.;
        int kF = -1;
        if (lag < uNL) { float q = treffFlate(lag, p, d, -1., t); if (q > 0.) { t = q; kF = lag; } }
        if (lag > 0) { float q = treffFlate(lag - 1, p, d, 1., t); if (q > 0.) { t = q; kF = lag - 1; } }
        // Grums kaster lite av lyset tilbake. Resten når bunnen, men fra alle kanter, så det brutte lyset og skyggen blir uskarpe.
        if (lag < uNL) {
          vec4 ab = absVed(lag, p + d * t * .5); float a = ab.a * t; bool spres = !spredt && r3(s, 2654435769U) > exp(-.6 * a);
          if (spres) { float q = r3(s, 1779033703U); t *= q; a *= q; }
          // Et stoff som fluorescerer, sender det blå lyset ut igjen til alle kanter, så benken rundt får farge av det.
          if (!spredt && uDag[lag].g > 0.) {
            if (r3(s, 3144134277U) < .4) { float y = 2. * r3(s, 1779033703U) - 1., v = 6.2831853 * r3(s, 1013904243U); L = L.bbb * uDag[lag] * 4.; p += d * min(t * .5, .4); d = vec3(sqrt(1. - y * y) * vec2(cos(v), sin(v)), y).xzy; spredt = true; continue; }
            L /= .6; spredt = true;
          }
          L *= exp(-ab.rgb * t) / (1. + .25 * a);
          if (spres) { p += d * t; float y = 2. * r3(s, 3144134277U) - 1., v = 6.2831853 * r3(s, 1013904243U); d = normalize(d * 1.2 + vec3(sqrt(1. - y * y) * vec2(cos(v), sin(v)), y).xzy); spredt = true; continue; }
        }
        p += d * t;
        if (kF >= 0) {
          bool over = kF == lag - 1; int k2 = over ? lag - 1 : lag + 1; vec3 m = flateNormal(kF, p); if (!over) m = -m;
          float c = max(-dot(d, m), .001), e = brytning(lag) / brytning(k2), F = fresnel(c, e, ct);
          if (F >= 1.) { d = reflect(d, m); continue; }
          L *= 1. - F; d = normalize(e * d + (e * c - ct) * m); lag = k2;
        } else if (vegg) {
          float e = brytning(lag) / N_GLASS, c = -dot(d, n), F = fresnel(c, e, ct); L *= 1. - F; d = normalize(e * d + (e * c - ct) * n); iGlass = true;
        } else { ute = true; break; }
      }
    }
    if (!ute) return;
    vec3 qW = uRot * p + uPos, eW = uRot * d;
    if (eW.y > -.02) { if (qW.y < .3) land = qW; else return; } else land = qW + eW * (qW.y / -eW.y);
  }
  vL = L * skala;
  gl_Position = vec4(land.x / uHalv, -land.z / uHalv, 0., 1.);
  gl_PointSize = uPunkt;
}`;
const FRAG = /* glsl */ `precision highp float; varying vec3 vL;
void main() { vec2 q = gl_PointCoord * 2. - 1.; float g = max(1. - dot(q, q), 0.); gl_FragColor = vec4(vL * g * 2., 0.); }`;

const N = 10240, OPPL = 176, PUNKT = 4;
let punkter: BufferGeometry | null = null;
const ortho = new OrthographicCamera();

export class Kaustikk {
  /** Legges i verden, ikke i beholderens gruppe: ligger flatt på underlaget. */
  readonly mesh: Mesh<PlaneGeometry, ShaderMaterial>;
  private mal = [0, 1].map(() => new WebGLRenderTarget(OPPL, OPPL, { type: HalfFloatType, depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter }));
  private scene = new Scene(); private pts: Points<BufferGeometry, ShaderMaterial>; private u: Record<string, IUniform>;
  private n = 0; private runde = 0; private signatur = ''; private halv: number; private fot: number;
  maks = 48;
  /** Kartet blir fortsatt finere, og det må tegnes flere bilder. */
  get uferdig() { return this.mesh.visible && this.n < this.maks; }
  /** Målene er tomme etter at WebGL-konteksten har vært borte. */
  forfra() { this.n = 0; this.signatur = ''; }

  constructor(kjerne: KjerneUniforms, senter: Vector3, rad: number, defines: Record<string, unknown>, opak: boolean, munn: number, fot = 0) {
    if (!punkter) { punkter = new BufferGeometry(); punkter.setAttribute('position', new BufferAttribute(new Float32Array(N * 2 * 3), 3)); }
    this.halv = rad * 2.3; this.fot = fot;
    this.u = {
      ...(kjerne as unknown as Record<string, IUniform>), uRetninger: FELLES.uRetninger as IUniform, uSenter: { value: senter }, uRad: { value: rad }, uVekt: { value: 1 }, uHalv: { value: this.halv },
      uFro: { value: 0 }, uPunkt: { value: PUNKT }, uKeramisk: { value: opak ? 1 : 0 }, uMunnR: { value: munn }, uRot: { value: new Matrix3() }, uPos: { value: new Vector3() },
    };
    const d: Record<string, unknown> = { MAKS_SEG, FLATESTEG: 5, NFOT: `${N}U` }; for (const k of ['KASSE', 'UROR']) if (defines[k]) d[k] = 1;
    const m = new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: this.u, defines: d, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneFactor, depthTest: false, depthWrite: false, transparent: true, toneMapped: false });
    this.pts = new Points(punkter, m); this.pts.frustumCulled = false; this.scene.add(this.pts);
    const dm = new ShaderMaterial({
      uniforms: { uKart: { value: this.mal[0].texture }, uK: { value: 0 }, uTx: { value: 1 / OPPL }, uFot: { value: new Vector4(fot, 0, opak ? 0.72 : 0.68, this.halv) } }, // halv som uniform: samme program for alle størrelser
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform sampler2D uKart; uniform float uK,uTx; uniform vec4 uFot; varying vec2 vUv;
        void main(){ vec3 c=texture2D(uKart,vUv).rgb*.4; for(int i=0;i<6;i++){ float a=float(i)*1.0472; c+=texture2D(uKart,vUv+vec2(cos(a),sin(a))*uTx*1.1).rgb*.1; }
        vec2 q=vUv*2.-1.; float f=1.-smoothstep(.72,1.,max(abs(q.x),abs(q.y))); float d=length(q)*uFot.w-uFot.x;
        // Foten stenger for lyset langs benken: en smal, mørk rand der glasset står, som kartet er for grovt til å vise. Midt under glasset kommer lyset ovenfra.
        float k=uFot.y*uFot.z*(d>0.?.4*exp(-d/.16)+.34*exp(-d/.7)+.36*exp(-d/2.6):mix(.1,1.,exp(d/.3))); gl_FragColor=vec4(max(1.+c*uK*f,vec3(.03))*(1.-k*f),1.); }`,
      blending: CustomBlending, blendEquation: AddEquation, blendSrc: ZeroFactor, blendDst: SrcColorFactor, depthWrite: false, transparent: true, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    });
    const g = new PlaneGeometry(this.halv * 0.02, this.halv * 0.02); g.rotateX(-Math.PI / 2);
    this.mesh = new Mesh(g, dm); this.mesh.renderOrder = -10; this.mesh.visible = false; this.mesh.name = 'kaustikk';
  }

  /** Setter i gang programmene som sporer fotonene, uten å vente på dem. */
  start(r: WebGLRenderer) { const m = r.getRenderTarget(); r.setRenderTarget(this.mal[0]); r.compile(this.scene, ortho); r.compile(kopiScene, ortho); r.setRenderTarget(m); }
  get materiale() { return this.pts.material; }
  /** Oppdater kartet når noe har endret seg. Gir true når det ble sporet fotoner. bolger: flaten er i bevegelse nå. rot/pos: beholderens verdensstilling (m). underlag: y for flaten den kaster lys på. */
  tegn(r: WebGLRenderer, rot: Matrix3, pos: Vector3, underlag: number, signatur: string, bolger = false): boolean {
    if (!FELLES.uRetninger.value || pos.y - underlag > 0.5) { this.mesh.visible = false; return false; }
    if (signatur !== this.signatur) { this.signatur = signatur; this.n = Math.min(this.n, 9); }
    // Bølger: bare de siste rundene teller, så det brutte lyset danser med flaten.
    if (bolger) this.n = Math.min(this.n, 5);
    if (this.n >= this.maks) return false;
    (this.u.uRot.value as Matrix3).copy(rot); (this.u.uPos.value as Vector3).set(0, (pos.y - underlag) * 100, 0);
    const auto = r.autoClear; r.autoClear = false;
    for (let i = this.n < 8 ? 4 : 1; i > 0; i--) {
      // Glidende middel: nye fotoner blandes inn, så kartet følger endringer uten å flimre. Få fotoner → bred kjerne.
      this.n++; const [A, B] = this.mal, w = 1 / this.n, P = Math.max(PUNKT, 15 / Math.cbrt(this.n));
      const flukt = (Math.PI * (this.u.uRad.value as number) ** 2) / N, piks = (2 * this.halv / OPPL) ** 2; // Σ over punktet = π(P/2)² piksler
      this.u.uPunkt.value = P; this.u.uVekt.value = (flukt / piks / (Math.PI * (P / 2) ** 2)) * w; this.u.uFro.value = this.runde++ % 4096;
      kopi.uniforms.t.value = A.texture; kopi.uniforms.k.value = 1 - w; kopi.uniformsNeedUpdate = true; r.setRenderTarget(B); r.render(kopiScene, ortho);
      this.pts.material.uniformsNeedUpdate = true; r.render(this.scene, ortho); this.mal.reverse();
    }
    r.setRenderTarget(null); r.autoClear = auto;
    this.mesh.material.uniforms.uKart.value = this.mal[0].texture; this.mesh.material.uniforms.uK.value = 1.2;
    this.mesh.material.uniforms.uFot.value.y = this.fot > 0 ? Math.max(0, 1 - (pos.y - underlag) / 0.012) * Math.max(0, rot.elements[4] - 0.9) * 10 : 0;
    this.mesh.position.set(pos.x, underlag + 0.0004, pos.z); this.mesh.visible = true;
    return true;
  }
  dispose() { this.mal.forEach((m) => m.dispose()); this.pts.material.dispose(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
const kopi = new ShaderMaterial({ uniforms: { t: { value: null }, k: { value: 1 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'uniform sampler2D t; uniform float k; varying vec2 vUv; void main(){ gl_FragColor=texture2D(t,vUv)*k; }', depthTest: false, depthWrite: false, toneMapped: false });
const kopiMesh = new Mesh(new PlaneGeometry(2, 2), kopi); kopiMesh.frustumCulled = false;
const kopiScene = new Scene(); kopiScene.add(kopiMesh);
