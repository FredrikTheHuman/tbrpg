/**
 * Utstyr som ikke er beholdere: laster utstyr.glb og lager levende instanser (displayer, knotter, væskesøyle, glød …).
 *
 *   const kat = await loadEquipment({ rot: 'assets/' });
 *   const v = kat.make('vekt', obj.state, { storrelse });
 *   scene.add(v.object);  v.update(obj.state, avlesning, dt, { visuell });
 *
 * Modellens origo er undersiden midt på, front mot +z, som i docs/UTSTYR.md. Alt med samme materiale deler program og tekstur.
 */
import { BufferAttribute, BufferGeometry, Color, Group, Mesh, MeshStandardMaterial, Object3D, Quaternion, Vector3, type CanvasTexture, type Material, type ShaderMaterial, type WebGLRenderer } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { LiquidLayerVisual, RGB, VesselVisual } from '../chem/types.ts';
import type { Avlesning, Vec3 } from '../lab/types.ts';
import { ldpe, legges, utstyrsglass, vaeskemateriale, hoydeFor, type Vaeskemat } from './equipment-glass.ts';
import { erMesh, kontaktmateriale, lagMateriale, lastTeksturer, type MatDef, type Teksturer } from './equipment-material.ts';
import { lerret, MERKE, SKJERM, TRYKK, type Visning } from './equipment-trykk.ts';
import { OPPFORSEL } from './equipment-oppforsel.ts';
import { settKabelkatalog } from './equipment-kabel.ts';

export { makeCable, type Kabel, type KabelType, type Kabelvalg } from './equipment-kabel.ts';

export type Tilstand = Record<string, any>;
/** Det verden vet utover state: innholdet (for pipette, trakt …) og hvor sterkt lys som treffer. */
export interface Kontekst {
  visuell?: VesselVisual | null; storrelse?: string;
  /** Ytre diameter i meter på det klemma eller stativringen holder. null = tom. */
  holdt?: number | null;
  /** Omdreininger per minutt for rørermagneten: state.ror på plata den ligger over. */
  rpm?: number;
}
/** Laget i pipelinen for glass som bryter bildet bak seg (GLASS_LAG i vessel/VesselView). */
const GLASSLAG = 1;
/** Disse kan stå nede i en beholder og må derfor tegnes før den. */
const NEDI = new Set(['termometer', 'glasstav', 'flammetrad', 'phelektrode', 'saltbro', 'pipette', 'drapeteller', 'elektrode', 'verneskjold']);

export interface UtstyrInstans {
  readonly modell: string;
  readonly object: Group;
  /** Synlige flater for strålevalg. userData.eier er delen (knott_varme, bryter …). Glasset ligger på lag 1: raycaster.layers.enable(1). */
  readonly pick: Mesh[];
  update(state: Tilstand, avlesning?: Avlesning | null, dt?: number, k?: Kontekst): void;
  /** Ankerpunkt som node; matrixWorld gir posisjon, +y er retningen ut. */
  anker(navn: string): Object3D | undefined;
  /** Slår av/på den bakte kontaktskyggen (av når noe henger eller holdes). */
  settKontakt(styrke: number): void;
  dispose(): void;
}
export interface UtstyrKatalog {
  readonly modeller: string[];
  har(modell: string): boolean;
  make(modell: string, state?: Tilstand, k?: Kontekst): UtstyrInstans;
  dispose(): void;
}
export interface LastValg { rot?: string; renderer?: WebGLRenderer; /** Erstatter det innebygde glasset. */ glass?: (type: 'klar' | 'slip') => Material }

/** Redskapet oppførselsfunksjonene får. */
export class Rigg {
  readonly deler = new Map<string, Mesh | Group>();
  private hvile = new Map<string, Quaternion>();
  private skjermer = new Map<string, { nokkel: string; tegn: (d: Visning) => void; tex: CanvasTexture; mat: MeshStandardMaterial }>();
  readonly egne: { dispose(): void }[] = [];
  constructor(readonly modell: string, readonly object: Group, readonly kat: Katalog, public k: Kontekst) {
    object.traverse((o) => { const d = o.userData.del as string | undefined; if (d) { this.deler.set(d, o as Mesh); this.hvile.set(d, o.quaternion.clone()); } });
  }
  del(n: string): Object3D | undefined { return this.deler.get(n); }
  /** Dreier en del om sin egen akse, i forhold til modellert stilling. */
  drei(n: string, rad: number): void {
    const o = this.deler.get(n), a = o?.userData.akse as Vec3 | undefined; if (!o || !a) return;
    o.quaternion.setFromAxisAngle(V.set(a[0], a[1], a[2]), rad).multiply(this.hvile.get(n)!);
  }
  vis(n: string, paa: boolean): void { const o = this.deler.get(n); if (o) o.visible = paa; }
  /** Alle mesher med gitt materialnavn (før kolon). */
  medMat(navn: string): Mesh[] { const ut: Mesh[] = []; this.object.traverse((o) => { if (erMesh(o) && ((o.material as Material).name === navn || (o.material as Material).name.split(':')[0] === navn)) ut.push(o); }); return ut; }
  /** Eget eksemplar av materialet på disse meshene, for ting som endrer seg per instans. */
  egetMat(navn: string): MeshStandardMaterial | undefined {
    const ms = this.medMat(navn); if (!ms.length) return;
    const m = (ms[0].material as MeshStandardMaterial).clone(); m.onBeforeCompile = (ms[0].material as Material).onBeforeCompile; m.customProgramCacheKey = (ms[0].material as Material).customProgramCacheKey;
    for (const x of ms) x.material = m; this.egne.push(m); return m;
  }
  /** Væske i en del: egen farge og nivå. nivå settes i mL (eller lokal høyde) og er vannrett uansett hvordan delen står. */
  vaeske(del: string): { sett(mL: number, v?: VesselVisual | null): void; settHoyde(y: number): void; mat: Vaeskemat } | undefined {
    const g = this.deler.get(del), ms: Mesh[] = []; g?.traverse((o) => { if (erMesh(o) && (o.material as Material).name.startsWith('vaeske')) ms.push(o); }); if (!ms.length) return;
    const m0 = ms[0]; m0.geometry.computeBoundingBox(); const b = m0.geometry.boundingBox!, M = vaeskemateriale(Math.min(b.max.x - b.min.x, b.max.z - b.min.z) / 2), h = hoydeFor(m0), P = new Vector3();
    M.mat.name = 'vaeske'; this.egne.push(M.mat); let y = b.max.y + 1; M.settFarge(null);
    for (const m of ms) { m.material = M.mat; m.renderOrder = 1; }
    const oppd = () => { M.niva.value = P.set(0, y, 0).applyMatrix4(m0.matrixWorld).y; }; m0.onBeforeRender = oppd;
    return {
      mat: M, settHoyde(q) { y = q; for (const m of ms) m.visible = q > b.min.y; },
      sett(mL, v) {
        for (const m of ms) m.visible = mL > 0.01; if (mL <= 0.01) return; y = h(mL);
        const l = v?.lag; if (!l?.length) { M.settFarge(null); return; }
        const V = l.reduce((a, q) => a + q.volume, 0) || 1, mid = (f: (q: LiquidLayerVisual) => RGB): RGB => [0, 1, 2].map((i) => l.reduce((a, q) => a + f(q)[i] * q.volume, 0) / V) as RGB;
        M.settFarge(mid((q) => q.sigma), l.reduce((a, q) => a + q.turbiditet * q.volume, 0) / V, mid((q) => q.spredfarge));
      },
    };
  }
  skjerm(navn: string, d: Visning): void {
    let s = this.skjermer.get(navn);
    if (!s) {
      const mesh = this.medMat('lcd:' + navn)[0] ?? this.medMat('led:' + navn)[0]; if (!mesh) return;
      const led = (mesh.material as Material).name.startsWith('led'), [b, h] = this.kat.folie(this.modell, (mesh.material as Material).name), L = lerret(b, h, 8, 1024);
      const mat = new MeshStandardMaterial({ name: 'skjerm', roughness: led ? 0.09 : 0.17, metalness: 0 });
      if (led) { mat.color.set(0x000000); mat.emissive.set(0xffffff); mat.emissiveMap = L.tex; mat.emissiveIntensity = 1.6; } else mat.map = L.tex;
      mesh.material = mat; this.egne.push(mat, L.tex);
      const t = SKJERM[navn];
      s = { nokkel: '', tex: L.tex, mat, tegn: (v) => { L.c.save(); t(L.c, b, h, v); L.c.restore(); L.tex.needsUpdate = true; } };
      this.skjermer.set(navn, s);
    }
    const n = JSON.stringify(d); if (n !== s.nokkel) { s.nokkel = n; s.tegn(d); }
  }
  skjermMat(navn: string): MeshStandardMaterial | undefined { return this.skjermer.get(navn)?.mat; }
  dispose(): void { for (const e of this.egne) e.dispose(); }
}
const V = new Vector3();
/** Ubrent farge på det som kan brenne. */
const BRANN: Record<string, Color> = { tre: new Color('#d9b98a'), hode: new Color('#7d1c14'), veke: new Color('#ddd6c4') };

class Katalog implements UtstyrKatalog {
  private rot = new Map<string, Object3D>();
  private mats = new Map<string, Material>();
  private trykktex = new Map<string, CanvasTexture>();
  private kontakt?: ShaderMaterial;
  constructor(scene: Object3D, readonly T: Teksturer, readonly valg: LastValg) {
    for (const o of [...scene.children]) if (o.userData.modell) this.rot.set(o.userData.modell as string, o);
    if (T.ao) this.kontakt = kontaktmateriale(T.ao);
  }
  get modeller(): string[] { return [...this.rot.keys()]; }
  har(m: string): boolean { return this.rot.has(m); }
  folie(modell: string, navn: string): [number, number] { return (this.rot.get(modell)!.userData.folier as Record<string, [number, number]>)[navn] ?? [10, 10]; }

  materiale(m: MeshStandardMaterial, modell: string): Material {
    const bryt = /^(glass|slip|polykarbonat)/.test(m.name) && !NEDI.has(modell), navn = m.name + (bryt ? '@1' : ''); let ut = this.mats.get(navn); if (ut) return ut;
    const [type, art] = m.name.split(':'), x = m.userData as Partial<MatDef>, def: MatDef = { lin: m.color, ru: m.roughness, me: m.metalness, ...x };
    if (type === 'glass' || type === 'slip') ut = this.valg.glass?.(type === 'glass' ? 'klar' : 'slip') ?? utstyrsglass(type === 'slip' ? { ruhet: 0.5, matt: 0.75, bryt } : { bryt });
    else if (type === 'glass_massiv') ut = utstyrsglass({ massiv: true });
    else if (type.startsWith('polykarbonat')) ut = utstyrsglass(type === 'polykarbonat' ? { farge: new Color(0.9, 0.96, 1), bryt } : { farge: new Color(0.45, 0.62, 0.72), ruhet: 0.12, matt: 0.3, bryt });
    else if (type === 'ldpe') ut = ldpe(m);
    else if (type === 'vaeske' || type === 'elektrolytt') { const v = vaeskemateriale(0.004); v.settFarge(null); ut = v.mat; }
    else if (art && (TRYKK[art] || MERKE[art])) {
      const merke = type === 'merke', [b, h] = this.folie(modell, navn), L = lerret(b, h, merke ? 16 : 7, b / h < 0.1 ? 4096 : 1024);
      (merke ? MERKE : TRYKK)[art](L.c, b, h, undefined); this.trykktex.set(navn, L.tex);
      const s = lagMateriale(navn, { ...def, lin: new Color(1, 1, 1), detalj: undefined }, this.T); s.map = L.tex; s.vertexColors = false;
      if (merke) { s.transparent = true; s.depthWrite = false; s.polygonOffset = true; s.polygonOffsetFactor = -1; s.aoMap = null; }
      ut = s;
    } else {
      ut = lagMateriale(navn, def, this.T);
      if (type === 'gele') { ut.transparent = true; ut.opacity = 0.4; ut.depthWrite = false; }
      if (type === 'smeltevoks') { legges(ut as MeshStandardMaterial); (ut as MeshStandardMaterial).opacity = 1; ut.blending = 1; ut.opacity = 0.35; }
      if (type.startsWith('brann')) (ut as MeshStandardMaterial).color.copy(BRANN[art!] ?? m.color);
    }
    ut.name = m.name; ut.userData.bryt = bryt; this.mats.set(navn, ut); return ut;
  }

  make(modell: string, state: Tilstand = {}, k: Kontekst = {}): UtstyrInstans {
    const kilde = this.rot.get(modell); if (!kilde) throw new Error(`Ingen modell: ${modell}`);
    const g = kilde.clone(true) as Group; g.position.set(0, 0, 0); g.name = modell;
    const pick: Mesh[] = [], ankere = new Map<string, Object3D>();
    g.traverse((o) => {
      if (o.userData.anker) ankere.set(o.userData.anker as string, o);
      if (!erMesh(o)) return;
      const m = (o.material = this.materiale(o.material as MeshStandardMaterial, modell)) as Material, gjennom = m.transparent;
      o.castShadow = !gjennom; o.receiveShadow = !gjennom; if (gjennom) o.renderOrder = m.name.startsWith('merke') ? 3 : 2; if (m.userData.bryt) o.layers.set(GLASSLAG);
      let p: Object3D | null = o; while (p && !p.userData.del) p = p.parent; o.userData.eier = p?.userData.del; pick.push(o);
    });
    let km: ShaderMaterial | undefined; const kd = kilde.userData.kontakt as { xz: number[]; uv: number[][] } | undefined;
    if (kd && this.kontakt) {
      const [x0, z0, x1, z1] = kd.xz, geo = new BufferGeometry();
      geo.setAttribute('position', new BufferAttribute(new Float32Array([x0, 0.0004, z0, x0, 0.0004, z1, x1, 0.0004, z1, x1, 0.0004, z0]), 3));
      geo.setAttribute('uv', new BufferAttribute(new Float32Array(kd.uv.flat()), 2)); geo.setAttribute('kant', new BufferAttribute(new Float32Array([0, 0, 0, 1, 1, 1, 1, 0]), 2)); geo.setIndex([0, 1, 2, 0, 2, 3]);
      km = this.kontakt.clone(); km.uniforms.uAo.value = this.T.ao; const q = new Mesh(geo, km); q.name = 'kontaktskygge'; q.renderOrder = -1; q.raycast = () => {}; g.add(q);
    }
    const r = new Rigg(modell, g, this, k), opp = OPPFORSEL[modell]?.(r, state);
    const inst: UtstyrInstans = {
      modell, object: g, get pick() { return pick.filter((o) => { for (let p: Object3D | null = o; p && p !== g; p = p.parent) if (!p.visible) return false; return true; }); },
      update(s, a, dt = 0, kk) { if (kk) r.k = { ...r.k, ...kk }; opp?.(s, a ?? null, dt, r.k); },
      anker: (n) => ankere.get(n),
      settKontakt(s) { if (km) { km.uniforms.uStyrke.value = s; g.getObjectByName('kontaktskygge')!.visible = s > 0.01; } },
      dispose() { r.dispose(); km?.dispose(); g.getObjectByName('kontaktskygge')?.traverse((o) => { if (erMesh(o)) o.geometry.dispose(); }); g.removeFromParent(); },
    };
    inst.update(state, null, 0); return inst;
  }
  dispose(): void { this.mats.forEach((m) => m.dispose()); this.trykktex.forEach((t) => t.dispose()); Object.values(this.T.detalj).forEach((t) => t.dispose()); this.T.tre.dispose(); this.T.ao?.dispose(); }
}

export async function loadEquipment(v: LastValg = {}): Promise<UtstyrKatalog> {
  const rot = v.rot ?? 'assets/', aniso = Math.min(8, v.renderer?.capabilities.getMaxAnisotropy() ?? 4);
  const [g, T] = await Promise.all([new GLTFLoader().loadAsync(`${rot}utstyr.glb`), lastTeksturer(rot, aniso)]);
  const k = new Katalog(g.scene, T, v); settKabelkatalog(k); return k;
}
