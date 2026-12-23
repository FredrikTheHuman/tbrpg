/**
 * Kompilerer alt som kan dukke opp på benken før det trengs, så ingenting hakker første gang noe settes fram, koker eller brenner.
 *
 * Et program avhenger av mer enn materialet: målet det tegnes til, lysene som treffer og laget det ligger på. Derfor samles
 * eksempler på alt i én gruppe, kompileres i samme sammenheng som i Pipeline.render, og tegnes til slutt én gang i miniatyr.
 */
import { Group, Vector3, type InstancedMesh, type Material, type Mesh, type Object3D } from 'three';
import { beaker, burette, cuvette, dish, uTube, calorimeter, type GlassProfile } from '../../lab/profiles.ts';
import type { LiquidLayerVisual, SolidVisual, VesselVisual } from '../../chem/types.ts';
import * as FXE from '../effects/index.ts';
import { rorMesh } from '../vessel/ror.ts';
import { VesselView } from '../vessel/VesselView.ts';
import { makeCable, type UtstyrInstans, type UtstyrKatalog } from '../equipment.ts';
import type { Pipeline } from '../pipeline.ts';
import type { Rom } from '../room.ts';
import { rundet } from './kabler.ts';

type Slettbar = { object: Object3D; dispose(): void };
const erNett = (o: Object3D): o is Mesh => (o as Mesh).isMesh || (o as { isPoints?: boolean }).isPoints === true || (o as { isSprite?: boolean }).isSprite === true;

/** Alt programmet til et materiale kan avhenge av hos oss. Like nøkler gir samme program. */
function nokkel(o: Mesh): string {
  const m = (Array.isArray(o.material) ? o.material[0] : o.material) as Material & Record<string, unknown>, g = o.geometry?.attributes ?? {};
  const kart = ['map', 'normalMap', 'aoMap', 'emissiveMap', 'roughnessMap', 'metalnessMap', 'bumpMap', 'alphaMap', 'envMap', 'clearcoat', 'transmission', 'sheen', 'iridescence'].map((k) => (m[k] ? 1 : 0)).join('');
  return [m.type, m.customProgramCacheKey(), JSON.stringify(m.defines ?? 0), kart, m.vertexColors, m.side, m.transparent, m.alphaTest, o.layers.mask, o.receiveShadow, (o as unknown as InstancedMesh).isInstancedMesh, !!(o as unknown as InstancedMesh).instanceColor, Object.keys(g).join(), m.type === 'ShaderMaterial' ? (m.fragmentShader as string).length : 0].join('|');
}

const VISUELL: VesselVisual = {
  T: 25, lag: [{ volume: 20, sigma: [0.4, 0.05, 0.02], spredfarge: [0.9, 0.9, 0.9], turbiditet: 0.4, emisjon: [0, 0, 0], n: 1.335, visk: 1 } as unknown as LiquidLayerVisual],
  faste: (['biter', 'krystaller', 'spon', 'spiker'] as SolidVisual['form'][]).map((form) => ({ sub: 'CuO', gram: 0.4, volum: 0.3, hvor: 'bunn', form, farge: [0.4, 0.3, 0.2], metallisk: false })),
  gass: { sigma: [0, 0, 0], relTetthet: 1, damp: 0 }, bobler: { rate: 0, kilde: 'bulk', mm: 1 }, skum: { mL: 0, farge: [1, 1, 1] }, roeyk: null, flamme: null, gnister: 0, lysglimt: null, omroring: 0,
};

export class Oppvarming {
  private sett = new Set<string>();
  /** Eksemplene beholdes. three sletter et program når det siste materialet som bruker det, er borte. */
  private beholdt: Slettbar[] = [];
  constructor(readonly pl: Pipeline, readonly kat: UtstyrKatalog, readonly benk: Object3D, readonly rom: Pick<Rom, 'speiling' | 'benkSkygge'>) {}

  dispose() { this.beholdt.splice(0).forEach((e) => e.dispose()); }

  /** Det som alltid må være klart: glass, væske, rør og effektene. */
  async grunn(): Promise<void> {
    const g = new Group(), rydd: Slettbar[] = [], legg = (e: Slettbar) => { rydd.push(e); g.add(e.object); };
    const former = new Map<string, GlassProfile>(); for (const p of [beaker(100), cuvette(), uTube(), calorimeter(), dish('digel')]) former.set(`${p.form?.type}|${p.material}`, p);
    former.set('kran', burette(50)); // plasten i kraner, korker og stempler
    for (const p of former.values()) { const v = new VesselView(p, { nokkel: `varm/${p.form?.type}/${p.material}` }); try { v.update(VISUELL, 0.016); } catch { /* en form som ikke kan vises her, kompileres når den brukes */ } if (v.skygge) g.add(v.skygge.mesh); legg({ object: v.group, dispose: () => v.dispose() }); }
    const inner = beaker(100).inner, outer = beaker(100).outer, P = new FXE.Profil(inner);
    const lag: (() => Slettbar)[] = [
      () => new FXE.Bunsenflamme(), () => new FXE.Lysflamme('stearinlys'), () => new FXE.Turbulentflamme(), () => new FXE.Ildkule(), () => new FXE.Flammefront(P), () => new FXE.Varmeflimmer(), () => new FXE.Bobler(P, { maks: 8 }),
      () => new FXE.Virvel(P), () => new FXE.Krystallsnoe(P, 8), () => new FXE.Volumglod(P), () => new FXE.Roeyk('damp'), () => new FXE.Tunggass(outer), () => new FXE.Skum(inner, outer, { maksUte: 20 }), () => new FXE.Gnister(8), () => new FXE.Termitt(), () => new FXE.Treflis(),
      () => new FXE.Alkalimetall('Na'), () => new FXE.Magnesiumbaand(), () => new FXE.Straale(), () => new FXE.Draaper(), () => new FXE.Soel(1),
      () => makeCable(new Vector3(), new Vector3(0.05, 0.05, 0), 0.2, 'slange'), // ledninger og slanger
    ];
    for (const f of lag) try { const e = f(); (e as unknown as { lys?: Object3D }).lys?.removeFromParent(); e.object.traverse((o) => { if ((o as { isLight?: boolean }).isLight) o.visible = false; }); legg(e); } catch (e) { console.warn('oppvarming:', e); }
    const r = rorMesh(rundet([new Vector3(0, 0, 0), new Vector3(0, 0.05, 0), new Vector3(0.05, 0.05, 0)], 0.01), 0.003, 0.0019, { n: 12, m: 8 }); legg({ object: r, dispose: () => { r.geometry.dispose(); (r.material as Material).dispose(); } });
    // De glassene brukes med fotonskygge, som ellers kompileres første gang et kar av formen settes ned.
    await this.kjor(g, rydd, true);
  }

  /** Utstyret i en modellfil. Bare modeller som har et materiale av et slag vi ikke har sett, tas med. */
  async utstyr(modeller: string[]): Promise<void> {
    const g = new Group(), rydd: Slettbar[] = [];
    for (const m of modeller) { let i: UtstyrInstans; try { i = this.kat.make(m, {}); i.update({}, null, 0.016); } catch { continue; } let ny = false; i.object.traverse((o) => { if (erNett(o)) { const n = nokkel(o); if (!this.sett.has(n)) { this.sett.add(n); ny = true; } } }); if (ny) { rydd.push(i); g.add(i.object); } else i.dispose(); }
    if (rydd.length) await this.kjor(g, rydd, false);
  }

  private async kjor(g: Group, rydd: Slettbar[], glass: boolean): Promise<void> {
    const { pl } = this, r = pl.renderer;
    g.name = 'oppvarming'; g.scale.setScalar(1e-3); g.position.set(0, -0.15, 0); this.benk.add(g); g.updateMatrixWorld(true);
    const kull: Object3D[] = []; g.traverse((o) => { if (!erNett(o)) return; if (o.frustumCulled) { o.frustumCulled = false; kull.push(o); } });
    await pl.kompiler(g);
    if (!pl.borte) { if (glass) g.traverse((o) => { const v = o.userData.kar as VesselView | undefined; if (v && o === v.mesh) v.forbered(r); }); const S = this.rom.benkSkygge, n = S.n, sp = this.rom.speiling; S.n = 1; S.endret(); S.oppdater(); S.n = n; this.rom.speiling = sp || pl.kanBli((q) => q.speil); pl.render(1e-4); this.rom.speiling = sp; }
    for (const o of kull) o.frustumCulled = true; g.removeFromParent(); this.beholdt.push(...rydd);
    r.setRenderTarget(null);
  }
}
