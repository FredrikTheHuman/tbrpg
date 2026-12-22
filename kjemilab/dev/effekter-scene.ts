/** Testscene på den ekte pipelinen, med ekte beholdere (VesselView) og utstyr (utstyr.glb). */
import * as T from 'three';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { FX } from '../src/render/effects/felles.ts';
import { Pipeline, type Kvalitetsvalg } from '../src/render/pipeline.ts';
import { VesselView } from '../src/render/vessel/VesselView.ts';
import { loadEquipment, type UtstyrInstans, type UtstyrKatalog } from '../src/render/equipment.ts';
import { ANCHORS } from '../src/lab/anchors.ts';
import { volumeAt, type GlassProfile } from '../src/lab/profiles.ts';
import type { LiquidLayerVisual, SolidVisual, VesselVisual } from '../src/chem/types.ts';

export const q = new URLSearchParams(location.search);
export const tall = (k: string, d: number) => (q.has(k) ? +q.get(k)! : d);
export { T };
export type V3 = [number, number, number];
type Lag = Partial<LiquidLayerVisual> & { /** høyde i cm */ h: number };

export async function lagScene(o: { rom?: number } = {}) {
  const canvas = document.createElement('canvas'); canvas.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh'; document.body.prepend(canvas);
  const pl = new Pipeline(canvas, (q.get('kv') as Kvalitetsvalg) ?? 'høy'), { scene, kamera: cam } = pl, r = pl.renderer; cam.fov = tall('fov', 26);
  const rom = tall('rom', o.rom ?? 1);
  const hdr = (await new HDRLoader().setDataType(T.HalfFloatType).loadAsync('./hdri/small_empty_room_1_1k.hdr')) as T.DataTexture;
  // drei rommet ved å flytte kolonner, så glass, bakgrunn og effekter er enige om hvor vinduet er
  const im = hdr.image as unknown as { data: Uint16Array; width: number; height: number }, W = im.width, sk = Math.round(((tall('rot', 0.6) / (2 * Math.PI)) % 1) * W + W) % W, kopi = im.data.slice();
  for (let y = 0; y < im.height; y++) for (let x = 0; x < W; x++) for (let k = 0; k < 4; k++) im.data[(y * W + x) * 4 + k] = kopi[(y * W + ((x + sk) % W)) * 4 + k];
  const styrke = 1.15 * rom;
  pl.setOmgivelse(hdr, { opptak: new T.Vector3(0, 0.3, 0), boks: { min: new T.Vector3(-3, 0, -3), maks: new T.Vector3(3, 2.3, 3) }, benk: [-1.2, 1.2, -0.5, 0.5], styrke });
  scene.environment = hdr; scene.environmentIntensity = styrke; scene.background = hdr; scene.backgroundBlurriness = 0.22; scene.backgroundIntensity = 0.75 * rom;
  const sol = new T.DirectionalLight(0xfff2e2, 1.3 * rom); sol.position.set(-0.6, 1.1, 0.5); sol.castShadow = true;
  sol.shadow.mapSize.set(1024, 1024); Object.assign(sol.shadow.camera, { left: -0.4, right: 0.4, top: 0.5, bottom: -0.4, near: 0.1, far: 3 }); sol.shadow.radius = 6; sol.shadow.bias = -0.0015; sol.shadow.normalBias = 0.002; scene.add(sol);

  const kn = document.createElement('canvas'); kn.width = kn.height = 512;
  const c2 = kn.getContext('2d')!, id = c2.createImageData(512, 512); let s = 7;
  for (let i = 0; i < 512 * 512; i++) { s = (s * 16807) % 2147483647; const v = 128 + (s / 2147483647 - 0.5) * 60; id.data[i * 4] = id.data[i * 4 + 1] = id.data[i * 4 + 2] = v; id.data[i * 4 + 3] = 255; }
  c2.putImageData(id, 0, 0);
  const kt = new T.CanvasTexture(kn); kt.wrapS = kt.wrapT = T.RepeatWrapping; kt.repeat.set(10, 5); kt.anisotropy = 4;
  const benk = new T.Mesh(new T.PlaneGeometry(2.4, 1), new T.MeshPhysicalMaterial({ color: q.get('benk') === 'lys' ? 0xd9d6ce : 0x4a4c50, roughness: 0.42, roughnessMap: kt, bumpMap: kt, bumpScale: 0.15, map: kt }));
  benk.rotation.x = -Math.PI / 2; benk.receiveShadow = true; scene.add(benk);
  for (const k of ['eksponering', 'korn', 'kontrast', 'metning', 'glod', 'vignett', 'dof', 'fokus', 'ao'] as const) if (q.has(k)) pl.innstilling[k] = tall(k, 0);
  pl.resize();

  const kontroll = new OrbitControls(cam, canvas), kar: { v: VesselView; vis: VesselVisual }[] = [], utstyr: { i: UtstyrInstans; s: Record<string, unknown> }[] = [];
  let kat: UtstyrKatalog | null = null;
  const se = (fra: V3, mot: V3) => { cam.position.set(...fra); if (q.has('kam')) cam.position.set(...(q.get('kam')!.split(',').map(Number) as V3)); if (q.has('mot')) mot = q.get('mot')!.split(',').map(Number) as V3; kontroll.target.set(...mot); kontroll.update(); };
  return {
    pl, r, scene, cam, se, kontroll,
    steg(dt: number) { for (const k of kar) k.v.update(k.vis, dt); for (const u of utstyr) u.i.update(u.s, null, dt); },
    tegn(dt = 1 / 30) { cam.updateMatrixWorld(); pl.render(dt); },
    /** Beholder med væskelag gitt som høyder i cm. Returnerer visningen, som kan endres fritt. */
    kar(p: GlassProfile, x: number, lag: Lag[] = [], o2: Partial<VesselVisual> & { z?: number; faste2?: Partial<SolidVisual>[] } = {}) {
      const v = new VesselView(p); v.group.position.set(x, 0, o2.z ?? 0); scene.add(v.group); let f = 0;
      const vis: VesselVisual = {
        T: 20, lag: lag.map(({ h, ...l }) => { const a = f; f = volumeAt(p.inner, h); return { fase: 'polar', volume: f - a, sigma: [0.0045, 0.0009, 0.0004], turbiditet: 0, spredfarge: [1, 1, 1], emisjon: [0, 0, 0], n: 1.333, visk: 1, ...l } as LiquidLayerVisual; }),
        faste: (o2.faste2 ?? []).map((q2) => ({ sub: 'x', form: 'pulver', farge: [0.9, 0.9, 0.9], metallisk: false, gram: 1, volum: 1, hvor: 'bunn', ...q2 }) as SolidVisual),
        gass: { sigma: [0, 0, 0], relTetthet: 1, damp: 0 }, bobler: { rate: 0, kilde: 'bulk', mm: 1 }, skum: { mL: 0, farge: [1, 1, 1] }, roeyk: null, flamme: null, gnister: 0, lysglimt: null, omroring: 0, ...o2,
      };
      kar.push({ v, vis }); return { v, vis, g: v.group };
    },
    async utstyr(m: string, x: number, z = 0, s: Record<string, unknown> = {}) {
      kat ??= await loadEquipment({ rot: '/assets/', renderer: r });
      const i = kat.make(m, s); i.object.position.set(x, 0, z); scene.add(i.object); utstyr.push({ i, s });
      i.object.traverse((n) => { if ((n as T.Mesh).isMesh) n.castShadow = n.receiveShadow = true; });
      return { i, g: i.object, anker: ANCHORS[m] ?? {} };
    },
    FX,
  };
}
export type Ctx = Awaited<ReturnType<typeof lagScene>>;
export function dreid(pkt: [number, number][], mat: T.Material, n = 64) { const m = new T.Mesh(new T.LatheGeometry(pkt.map(([x, y]) => new T.Vector2(x, y)), n), mat); m.castShadow = m.receiveShadow = true; return m; }
