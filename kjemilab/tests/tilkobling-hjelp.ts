/** Gasslanger og nettledninger uten skjerm: ekte labverden og ekte ankere, men uten modeller. */
import { Group, Object3D, Quaternion, Vector3 } from 'three';
import { ANCHORS, ANCHOR_DIRS } from '../src/lab/anchors.ts';
import { hoydeAv, modellAv, profilAv, utstyr } from '../src/lab/catalog.ts';
import type { World } from '../src/lab/world.ts';
import type { Ctx } from '../src/render/scene/felles.ts';
import { Faste } from '../src/render/scene/faste.ts';
import type { Ting } from '../src/render/scene/ting.ts';

const SNU = new Quaternion(0, 1, 0, 0);
export interface Benk { faste: Faste; scene: Group; ting: Map<string, Ting>; kraner: number[]; /** Henter stillingene fra verden og lar tida gå. */ gaa(sek: number, straks?: boolean): void }
export function lagBenk(w: World): Benk {
  const ting = new Map<string, Ting>(), scene = new Group(), kraner: number[] = [];
  const c = { world: w, scene, ting, enkel: false } as unknown as Ctx, faste = new Faste(c, (nr, a) => { kraner[nr] = a; });
  const synk = () => {
    for (const id of ting.keys()) if (!w.objekt(id)) ting.delete(id);
    for (const o of w.objects.values()) {
      let t = ting.get(o.id);
      if (!t) {
        const object = new Object3D(), modell = modellAv(o), p = profilAv(o), ankere = new Map<string, Object3D>(); scene.add(object);
        for (const [n, x] of Object.entries(ANCHORS[modell] ?? {})) { const a = new Object3D(); a.position.set(...x); a.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(...(ANCHOR_DIRS[modell]?.[n] ?? [0, 1, 0]))); object.add(a); ankere.set(n, a); }
        t = { id: o.id, o, object, modell, view: p ? { profile: p, hoyde: p.height * 0.01 } : null, inst: p ? null : { anker: (n: string) => ankere.get(n) }, styrt: null, iRo: true, radius: utstyr(o.type).radius, hoyde: hoydeAv(o) } as unknown as Ting; ting.set(o.id, t);
      }
      t.o = o;
    }
    faste.fordel();
    for (const [id, t] of ting) { if (t.styrt) { t.object.position.copy(t.styrt.p); t.object.quaternion.copy(t.styrt.q); } else { const P = w.worldPose(id); t.object.position.set(...P.pos); t.object.quaternion.set(...(P.quat as [number, number, number, number])); } if (t.snudd) t.object.quaternion.multiply(SNU); t.object.updateMatrixWorld(true); }
  };
  return { faste, scene, ting, kraner, gaa(sek, straks = false) { for (let i = 0; i < Math.max(1, Math.round(sek * 30)); i++) { synk(); faste.oppdater(1 / 30, straks); } } };
}
