/** Materialene til utstyret: PBR-verdier fra GLB-en, flisbare detaljkart og AO-atlas. Delt mellom alle instanser. */
import {
  FrontSide, LinearFilter, LinearMipmapLinearFilter, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, MultiplyBlending, NoColorSpace, RepeatWrapping, ShaderMaterial,
  SRGBColorSpace, TextureLoader, Vector2, type Color, type Material, type Texture, type WebGLProgramParametersWithUniforms,
} from 'three';

/** uv0 i GLB-en er dm / 16, se utstyr_materialer.py. */
const UV_SKALA = 16;
/** Flisstørrelse i mm og styrke for normal og ruhet. */
const DETALJ: Record<string, { mm: number; n: number; r: number }> = {
  hammer: { mm: 60, n: 0.22, r: 1 }, korn: { mm: 26, n: 0.2, r: 1 }, stoept: { mm: 30, n: 0.11, r: 1 }, gummi: { mm: 30, n: 0.2, r: 1 },
  borstet: { mm: 40, n: 0.05, r: 1 }, slitt: { mm: 90, n: 0.03, r: 1 }, papir: { mm: 25, n: 0.6, r: 1 }, nett: { mm: 10, n: 1, r: 0 }, tre: { mm: 210, n: 0.22, r: 1 },
};
export type Detalj = keyof typeof DETALJ;

export interface Teksturer { detalj: Record<string, Texture>; tre: Texture; ao: Texture | null }

export async function lastTeksturer(rot: string, aniso: number): Promise<Teksturer> {
  const L = new TextureLoader(), detalj: Record<string, Texture> = {};
  const flis = (t: Texture) => { t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = aniso; return t; };
  const [ao, tre] = await Promise.all([
    L.loadAsync(`${rot}utstyr-ao.webp`).catch(() => null), L.loadAsync(`${rot}utstyr/tre-farge.webp`),
    ...Object.keys(DETALJ).map(async (k) => { detalj[k] = flis(await L.loadAsync(`${rot}utstyr/${k}.webp`)); detalj[k].colorSpace = NoColorSpace; }),
  ]);
  flis(tre); tre.colorSpace = SRGBColorSpace;
  if (ao) { ao.flipY = false; ao.channel = 1; ao.colorSpace = NoColorSpace; ao.minFilter = LinearMipmapLinearFilter; ao.magFilter = LinearFilter; }
  return { detalj, tre, ao };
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

export interface MatDef { lin: Color; ru: number; me: number; detalj?: string; klarlakk?: number; utklipp?: boolean; dynamisk?: boolean }

export function lagMateriale(navn: string, d: MatDef, T: Teksturer): MeshStandardMaterial {
  const felles = { name: navn, color: d.lin.clone(), roughness: d.ru, metalness: d.me, vertexColors: true, aoMap: T.ao, aoMapIntensity: 1 };
  const m = d.klarlakk ? new MeshPhysicalMaterial({ ...felles, clearcoat: d.klarlakk, clearcoatRoughness: 0.12 }) : new MeshStandardMaterial(felles);
  if (d.detalj) detaljer(m, d.detalj, T);
  if (d.detalj === 'tre') { m.map = T.tre.clone(); m.map.repeat.setScalar((UV_SKALA * 100) / DETALJ.tre.mm); m.map.needsUpdate = true; m.map.channel = 0; }
  if (d.utklipp) {
    m.side = FrontSide; m.alphaToCoverage = true; m.alphaTest = 0.02;
    koble(m, 'nett', (s) => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.a *= texture2D( normalMap, vNormalMapUv ).a;'); });
  }
  return m;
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
