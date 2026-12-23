/**
 * Er noe i bildet endret siden sist? Et stille bilde trenger ikke tegnes på nytt, og da får skolemaskinen hvile.
 *
 * Vi spør ikke delene om de beveger seg, for da ville det første noen glemte å melde, blitt stående frosset. I stedet
 * regnes en sjekksum av det skjermkortet får: stillinger, farger, uniforms og versjonene til teksturer og nett.
 */
import type { BufferGeometry, InstancedMesh, Material, Mesh, Object3D, PerspectiveCamera, Texture, WebGLRenderer } from 'three';

let h1 = 0, h2 = 0;
/** NaN og uendelig smitter over på hele summen, og da ville bildet stått stille til noen fjernet det som ga tallet. De teller derfor som faste verdier. */
const tall = (y: number) => { const x = Number.isFinite(y) ? y : y > 0 ? 7e7 : y < 0 ? -7e7 : 3e7; h1 = (h1 * 31 + x * 8191.37) % 1e9; h2 = (h2 * 17 + x * 131.071) % 1e9; };
const liste = (e: ArrayLike<number>) => { for (let i = 0; i < e.length; i++) tall(e[i]); };
/** Verdier av alle slag en uniform kan ha. */
function verdi(v: unknown, dybde = 0): void {
  if (typeof v === 'number') return tall(v); if (typeof v === 'boolean') return tall(v ? 1 : 0); if (!v || typeof v !== 'object') return;
  const o = v as { isTexture?: boolean; id?: number; version?: number; elements?: number[]; x?: number; y?: number; z?: number; w?: number; r?: number; g?: number; b?: number };
  if (o.isTexture) { tall(o.id!); tall(o.version!); return; }
  if (o.elements) return liste(o.elements);
  if (o.r !== undefined) { tall(o.r); tall(o.g!); tall(o.b!); return; }
  if (o.x !== undefined) { tall(o.x); tall(o.y!); if (o.z !== undefined) tall(o.z); if (o.w !== undefined) tall(o.w); return; }
  if (Array.isArray(v) || ArrayBuffer.isView(v)) { const L = v as unknown as unknown[]; if (typeof L[0] === 'number') return liste(L as number[]); if (dybde < 2) for (const x of L) verdi(x, dybde + 1); }
}
const felles = new WeakSet<object>();
/** Uniforms som pipelinen selv setter hvert bilde, eller som bare er klokka til noe som ikke synes. */
export const utenom = (...u: object[]) => u.forEach((x) => felles.add(x));

type Uniforms = Record<string, { value: unknown }>;
/** Egne uniforms som er føyd til i onBeforeCompile (belegg, glød, vind …). */
const egne = new WeakMap<object, { value: unknown }[]>();
function tillegg(r: WebGLRenderer, m: Material): { value: unknown }[] | undefined {
  const u = (r.properties.get(m) as { uniforms?: Uniforms }).uniforms; if (!u) return undefined; let L = egne.get(u);
  if (!L) egne.set(u, (L = Object.keys(u).filter((k) => /^u[A-Z]/.test(k) && !felles.has(u[k])).map((k) => u[k]))); return L;
}
function materiale(r: WebGLRenderer, m: Material & Record<string, unknown>, stille: boolean): void {
  tall(m.id); tall(m.version); tall(m.opacity); tall(m.visible ? 1 : 0);
  const u = m.uniforms as Uniforms | undefined;
  if (u) { for (const k in u) { const x = u[k]; if (felles.has(x) || (stille && k === 'uTid')) continue; verdi(x.value); } return; }
  if (m.color) verdi(m.color); if (m.emissive) { verdi(m.emissive); tall(m.emissiveIntensity as number); } if (m.roughness !== undefined) { tall(m.roughness as number); tall(m.metalness as number); }
  for (const k of ['map', 'emissiveMap', 'normalMap']) { const t = m[k] as Texture | null | undefined; if (t) { tall(t.version); tall(t.offset.x); tall(t.offset.y); } }
  const e = tillegg(r, m); if (e) for (const x of e) verdi(x.value);
}
const nett = (g: BufferGeometry) => { tall(g.id); tall(g.drawRange.count); for (const k in g.attributes) { const v = (g.attributes[k] as { version?: number }).version; if (v) tall(v); } };

/** Sjekksum over alt synlig under `rot`. `levende` sier om et kar har noe i seg som skifter med klokka (sky, damp, grums). */
export function sjekksum(rend: WebGLRenderer, rot: readonly Object3D[], k: PerspectiveCamera, ekstra: readonly number[]): string {
  h1 = 7; h2 = 3; liste(k.matrixWorld.elements); liste(k.projectionMatrix.elements); liste(ekstra);
  for (const r of rot) r.traverseVisible((o) => {
    const m = o as Mesh, l = o as unknown as { isLight?: boolean; intensity: number; color: unknown };
    if (l.isLight) { if (l.intensity > 1e-5) { tall(l.intensity); verdi(l.color); liste(o.matrixWorld.elements); } return; }
    if (!m.material) return; liste(o.matrixWorld.elements); tall(o.layers.mask);
    const i = o as unknown as InstancedMesh; if (i.isInstancedMesh) { tall(i.count); tall(i.instanceMatrix.version); if (i.instanceColor) tall(i.instanceColor.version); }
    if (m.geometry) nett(m.geometry); const kar = o.userData.kar as { levende: boolean } | undefined, M = m.material as Material | Material[];
    if (Array.isArray(M)) for (const x of M) materiale(rend, x as never, false); else materiale(rend, M as never, !!kar && !kar.levende);
  });
  return h1.toFixed(2) + '|' + h2.toFixed(2);
}
