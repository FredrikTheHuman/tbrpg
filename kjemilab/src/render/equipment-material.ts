/** Materialene til utstyret: PBR-verdier fra GLB-en, flisbare detaljkart og AO-atlas. Delt mellom alle instanser. */
import {
  BufferAttribute, BufferGeometry, FrontSide, Group, LinearFilter, LinearMipmapLinearFilter, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, MultiplyBlending, NoColorSpace, RepeatWrapping, ShaderMaterial,
  SRGBColorSpace, TextureLoader, Vector2, type Color, type InterleavedBufferAttribute, type Material, type Object3D, type Texture, type WebGLProgramParametersWithUniforms,
} from 'three';

/** uv0 i GLB-en er dm / 16, se utstyr_materialer.py. */
const UV_SKALA = 16;
/** Flisstørrelse i mm og styrke for normal og ruhet. */
const DETALJ: Record<string, { mm: number; n: number; r: number }> = {
  hammer: { mm: 60, n: 0.22, r: 1 }, korn: { mm: 26, n: 0.2, r: 1 }, stoept: { mm: 30, n: 0.11, r: 1 }, gummi: { mm: 30, n: 0.2, r: 1 },
  borstet: { mm: 40, n: 0.05, r: 1 }, slitt: { mm: 90, n: 0.03, r: 0.35 }, papir: { mm: 25, n: 0.6, r: 1 }, nett: { mm: 10, n: 1, r: 0 }, tre: { mm: 210, n: 0.22, r: 1 },
  vikling: { mm: 10, n: 1.6, r: 1 }, skall: { mm: 22, n: 0.5, r: 1 },
};
export type Detalj = keyof typeof DETALJ;

export interface Teksturer { detalj: Record<string, Texture>; tre: Texture; /** Flisstørrelsen til en detalj, mm. */ mm(navn: string): number }

export async function lastTeksturer(rot: string, aniso: number): Promise<Teksturer> {
  const L = new TextureLoader(), detalj: Record<string, Texture> = {};
  const flis = (t: Texture) => { t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = aniso; return t; };
  const [tre] = await Promise.all([
    L.loadAsync(`${rot}utstyr/tre-farge.webp`),
    ...Object.keys(DETALJ).map(async (k) => { detalj[k] = flis(await L.loadAsync(`${rot}utstyr/${k}.webp`)); detalj[k].colorSpace = NoColorSpace; }),
  ]);
  flis(tre); tre.colorSpace = SRGBColorSpace;
  return { detalj, tre, mm: (n) => DETALJ[n].mm };
}
/** AO-atlaset som hører til en modellfil. Mangler det, tegnes modellene uten. */
export async function lastAo(sti: string): Promise<Texture | null> {
  const ao = await new TextureLoader().loadAsync(sti).catch(() => null);
  if (ao) { ao.flipY = false; ao.channel = 1; ao.colorSpace = NoColorSpace; ao.minFilter = LinearMipmapLinearFilter; ao.magFilter = LinearFilter; }
  return ao;
}

/** Delte deler (polskruer, sokler) ligger én gang i fila. Her flettes de inn i modellen, så den ikke koster ett tegnekall per skrue. */
export function flett(rot: Object3D): void {
  rot.updateMatrixWorld(true); const maal = new Map<string, Map<Material, Mesh[]>>(), bort: Object3D[] = [];
  const inn = (del: string, m: Mesh) => { let d = maal.get(del); if (!d) maal.set(del, (d = new Map())); const l = d.get(m.material as Material); l ? l.push(m) : d.set(m.material as Material, [m]); };
  for (const o of rot.children) if (o.userData.flett) { bort.push(o); o.traverse((q) => { if (erMesh(q)) inn(o.userData.flett as string, q); }); }
  if (!bort.length) return;
  for (const del of maal.keys()) {
    let d = rot.children.find((o) => o.userData.del === del) as Object3D | undefined; if (!d) { d = new Group(); d.userData.del = del; rot.add(d); }
    if (erMesh(d)) { const g = new Group(); g.position.copy(d.position); g.quaternion.copy(d.quaternion); g.userData = d.userData; g.name = d.name; rot.remove(d); d.position.set(0, 0, 0); d.quaternion.identity(); d.userData = {}; g.add(d); rot.add(g); d = g; }
    for (const c of [...d.children]) if (erMesh(c)) { const l = maal.get(del)!.get(c.material as Material); if (l) l.push(c); }
    rot.updateMatrixWorld(true); const inv = d.matrixWorld.clone().invert();
    for (const [mat, ms] of maal.get(del)!) { const n = new Mesh(slaSammen(ms.map((m) => [m.geometry, inv.clone().multiply(m.matrixWorld).elements])), mat); for (const m of ms) if (m.parent === d) d.remove(m); d.add(n); }
  }
  bort.forEach((o) => rot.remove(o));
}
/** Slår sammen nett som bare er flyttet i forhold til hverandre. Beholder kvantiseringen. */
function slaSammen(deler: [BufferGeometry, number[]][]): BufferGeometry {
  const ut = new BufferGeometry(), nV = deler.reduce((a, [g]) => a + g.getAttribute('position').count, 0), nI = deler.reduce((a, [g]) => a + g.index!.count, 0), idx = nV > 65535 ? new Uint32Array(nI) : new Uint16Array(nI);
  for (const navn of Object.keys(deler[0][0].attributes)) {
    const a0 = deler[0][0].getAttribute(navn) as InterleavedBufferAttribute, n = a0.itemSize, T = (a0.isInterleavedBufferAttribute ? a0.data.array : (a0 as unknown as BufferAttribute).array).constructor as Uint8ArrayConstructor, F = navn === 'position' ? Float32Array : T === Uint8Array ? Uint8Array : navn === 'normal' ? Int16Array : Uint16Array;
    const A = new BufferAttribute(new F(nV * n), n, navn !== 'position'); let v = 0;
    for (const [g, e] of deler) { const a = g.getAttribute(navn); for (let i = 0; i < a.count; i++, v++) for (let k = 0; k < n; k++) A.setComponent(v, k, a.getComponent(i, k) + (navn === 'position' ? e[12 + k] : 0)); }
    ut.setAttribute(navn, A);
  }
  let i0 = 0, v0 = 0; for (const [g] of deler) { const I = g.index!; for (let i = 0; i < I.count; i++) idx[i0 + i] = I.getX(i) + v0; i0 += I.count; v0 += g.getAttribute('position').count; }
  ut.setIndex(new BufferAttribute(idx, 1)); return ut;
}

/** Ett oppslag gir både normal (RG) og ruhet (B, 0,5 = 1×). */
const NORMAL = /* glsl */`
  vec3 dK = texture2D( normalMap, vNormalMapUv ).xyz;
  vec3 mapN = vec3( ( dK.xy * 2.0 - 1.0 ) * normalScale, 1.0 );
  mapN.z = sqrt( max( 0.05, 1.0 - dot( mapN.xy, mapN.xy ) ) );
  normal = normalize( tbn * mapN );
`;
export function detaljer(m: MeshStandardMaterial, navn: string, T: Teksturer, styrke = 1, mm?: number): void {
  const d = DETALJ[navn], t = T.detalj[navn].clone();
  t.repeat.setScalar((UV_SKALA * 100) / (mm ?? d.mm)); t.needsUpdate = true;
  m.normalMap = t; m.normalScale = new Vector2(d.n * styrke, d.n * styrke);
  const r = d.r;
  koble(m, 'detalj' + r, (s) => {
    s.fragmentShader = s.fragmentShader
      .replace('#include <normal_fragment_maps>', NORMAL)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = roughness * mix( 1.0, texture2D( normalMap, vNormalMapUv ).z * 2.0, ${r.toFixed(2)} );`);
  });
}

/** Lenker flere onBeforeCompile etter hverandre med riktig programnøkkel. */
export function koble(m: Material, nokkel: string, fn: (s: WebGLProgramParametersWithUniforms) => void): void {
  const f0 = m.onBeforeCompile, k0 = m.userData.nokkel as string | undefined, k = (k0 ?? '') + '|' + nokkel;
  m.userData.nokkel = k;
  m.onBeforeCompile = (s, r) => { if (k0) f0.call(m, s, r); fn(s); };
  m.customProgramCacheKey = () => k;
}

export interface MatDef { lin: Color; ru: number; me: number; detalj?: string; /** Egen flisstørrelse for detaljen, mm. */ mm?: number; klarlakk?: number; utklipp?: boolean; dynamisk?: boolean }

export function lagMateriale(navn: string, d: MatDef, T: Teksturer, ao: Texture | null): MeshStandardMaterial {
  const felles = { name: navn, color: d.lin.clone(), roughness: d.ru, metalness: d.me, vertexColors: true, aoMap: ao, aoMapIntensity: 1 };
  const m = d.klarlakk ? new MeshPhysicalMaterial({ ...felles, clearcoat: d.klarlakk, clearcoatRoughness: 0.12 }) : new MeshStandardMaterial(felles);
  if (d.detalj) detaljer(m, d.detalj, T, 1, d.mm);
  if (d.detalj === 'tre') { m.map = T.tre.clone(); m.map.repeat.setScalar((UV_SKALA * 100) / DETALJ.tre.mm); m.map.needsUpdate = true; m.map.channel = 0; }
  const art = navn.replace(/[@#].*$/, ''); if (art === 'kork') kork(m); // navn har pakken med seg, f.eks. «kork#utstyr»
  if (art === 'alu_folie:krollet') krollet(m, d.mm ?? DETALJ[d.detalj!].mm);
  if (d.utklipp) {
    m.side = FrontSide; m.alphaToCoverage = true; m.alphaTest = 0.02;
    koble(m, 'nett', (s) => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.a *= texture2D( normalMap, vNormalMapUv ).a;'); });
  }
  return m;
}

/** Krøllet folie: arket er delt i små, nesten plane felter med skarpe bretter mellom, i to størrelser. Følger uv0, som er plassen på det flate arket. */
function krollet(m: MeshStandardMaterial, mm: number): void {
  koble(m, 'krollet', (s) => {
    s.fragmentShader = s.fragmentShader.replace('void main() {', /* glsl */`vec3 hq( vec2 p ){ vec3 q = vec3( dot( p, vec2( 127.1, 311.7 ) ), dot( p, vec2( 269.5, 183.3 ) ), dot( p, vec2( 419.2, 371.9 ) ) ); return fract( sin( q ) * 43758.5 ); }
      // Hellingen i feltet p ligger i: det nærmeste senteret vinner, med en smal overgang i bretten.
      vec2 felt( vec2 p, float k ){ vec2 g = floor( p ), f = p - g, s = vec2( 0.0 ); float W = 0.0; for ( int j = -1; j <= 1; j ++ ) for ( int i = -1; i <= 1; i ++ ) { vec2 o = vec2( i, j ); vec3 h = hq( g + o ), h2 = hq( g + o + 51.0 ); vec2 d = o + h.xy - f; float w = exp( - k * dot( d, d ) ); s += w * ( vec2( h.z, h2.x ) - 0.5 + 0.25 * d * ( h2.y - 0.5 ) ); W += w; } return s / W; }
      void main() {`)
      .replace('#include <emissivemap_fragment>', /* glsl */`#include <emissivemap_fragment>
        { vec2 pf = vNormalMapUv * ${mm.toFixed(1)}; vec2 vr = vec2( sin( pf.y * 0.37 + 1.7 * sin( pf.x * 0.21 ) ), sin( pf.x * 0.43 + 1.3 * sin( pf.y * 0.17 ) ) );
          vec2 tl = 0.62 * felt( ( pf + 1.1 * vr ) * vec2( 0.17, 0.115 ), 26.0 ) + 0.42 * felt( ( pf - 0.7 * vr ) * vec2( 0.42, 0.30 ) + 7.0, 20.0 ) + 0.20 * felt( pf * vec2( 1.0, 0.8 ) + 23.0, 14.0 );
          normal = normalize( normal + tbn[ 0 ] * tl.x + tbn[ 1 ] * tl.y ); }`);
  });
}

/** Naturkork: grynete av små celler, lysere og mørkere årer, og korte brune porer som går på tvers av proppen. Følger plassen i modellen (m). */
function kork(m: MeshStandardMaterial): void {
  koble(m, 'kork', (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vKo;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvKo = position * 1000.0;');
    s.fragmentShader = s.fragmentShader.replace('void main() {', /* glsl */`varying vec3 vKo;
      float hk( vec3 p ){ return fract( sin( dot( floor( p ), vec3( 12.99, 78.23, 37.72 ) ) ) * 43758.5 ); }
      float sk( vec3 p ){ vec3 f = fract( p ); f *= f * ( 3.0 - 2.0 * f ); float v = 0.0; for ( int i = 0; i < 8; i ++ ) { vec3 o = vec3( i & 1, ( i >> 1 ) & 1, i >> 2 ), w = mix( 1.0 - f, f, o ); v += hk( p + o ) * w.x * w.y * w.z; } return v; }
      void main() {`)
      .replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
        float kA = smoothstep( 0.25, 0.75, sk( vKo * vec3( 0.10, 0.42, 0.30 ) ) ), kG = sk( vKo * 3.6 ), kF = smoothstep( 0.2, 0.8, sk( vKo * 1.3 ) ), kP = sk( vKo * vec3( 0.26, 1.35, 0.90 ) + 7.0 ), kQ = sk( vKo * vec3( 0.60, 2.6, 1.9 ) + 19.0 );
        float por = max( smoothstep( 0.66, 0.74, kP + 0.10 * ( kG - 0.5 ) ), 0.8 * smoothstep( 0.72, 0.80, kQ ) );
        diffuseColor.rgb *= mix( vec3( 0.80, 0.70, 0.60 ), vec3( 1.10, 1.06, 1.00 ), kA ) * ( 0.72 + 0.34 * kG + 0.20 * kF ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.115, 0.052, 0.022 ) * ( 0.7 + 0.8 * kG ), por * 0.85 );`);
  });
}

/** Myk kontaktskygge på underlaget, bakt sammen med AO-atlaset. Ganges inn i bildet. */
export function kontaktmateriale(ao: Texture): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { uAo: { value: ao }, uStyrke: { value: 1 } }, transparent: true, depthWrite: false, blending: MultiplyBlending, premultipliedAlpha: true, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
    vertexShader: 'attribute vec2 kant; varying vec2 vUv; varying vec2 vK; void main(){ vUv = uv; vK = kant; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
    fragmentShader: /* glsl */`uniform sampler2D uAo; uniform float uStyrke; varying vec2 vUv; varying vec2 vK;
      void main(){ float a = texture2D( uAo, vUv ).r; vec2 k = smoothstep( vec2( 0.0 ), vec2( 0.28 ), 0.5 - abs( vK - 0.5 ) );
      a = 1.0 - ( 1.0 - a ) * k.x * k.y * uStyrke; gl_FragColor = vec4( vec3( a ), 1.0 ); }`,
  });
}
export const erMesh = (o: unknown): o is Mesh => (o as Mesh).isMesh === true;
