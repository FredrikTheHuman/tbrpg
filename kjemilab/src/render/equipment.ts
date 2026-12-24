/**
 * Utstyr som ikke er beholdere: laster utstyr.glb og lager levende instanser (displayer, knotter, væskesøyle, glød …).
 *
 *   const kat = await loadEquipment({ rot: 'assets/' });
 *   const v = kat.make('vekt', obj.state, { storrelse });
 *   scene.add(v.object);  v.update(obj.state, avlesning, dt, { visuell });
 *
 * Strømlæren ligger i utstyr-strom.glb, smeltepunkt, fotosyntese, mat, tørking og lignende i utstyr-ekstra.glb, og leirtrekant, propp,
 * laboratorieløft og lignende i utstyr-fag.glb. De hentes første gang noe derfra lages (eller med kat.hent('utstyr-strom')). Til fila er kommet er object tomt, men ankerne er på plass, så kabler og plassering virker med en gang.
 *
 * Modellens origo er undersiden midt på, front mot +z, som i docs/UTSTYR.md. Alt med samme materiale deler program og tekstur.
 */
import { BufferAttribute, BufferGeometry, Color, Group, Mesh, MeshStandardMaterial, Object3D, Quaternion, Vector3, type CanvasTexture, type Material, type ShaderMaterial, type Texture, type WebGLRenderer } from 'three';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { lastFra } from './hent.ts';
import type { LiquidLayerVisual, RGB, VesselVisual } from '../chem/types.ts';
import { ANCHORS, ANCHOR_DIRS, MODELL_INFO } from '../lab/anchors.ts';
import type { Avlesning, Vec3 } from '../lab/types.ts';
import { Bygdmodell, BYGDE, erBygd } from './equipment-grep.ts';
import { Arkmodell } from './equipment-ark.ts';
import { ldpe, legges, utstyrsglass, vaeskemateriale, hoydeFor, type Vaeskemat } from './equipment-glass.ts';
import { detaljer, erMesh, flett, kontaktmateriale, lagMateriale, lastAo, lastTeksturer, type MatDef, type Teksturer } from './equipment-material.ts';
import { lerret, SKJERM, type Visning } from './equipment-trykk.ts';
import { SKJERM_EKSTRA } from './equipment-trykk-ekstra.ts';
import { ALLE_MERKER, ALLE_TRYKK } from './equipment-trykk-strom.ts';
import { OPPFORSEL } from './equipment-oppforsel.ts';
import { tilpass } from './equipment-tilpass.ts';
import type { Prove } from './equipment-ekstra.ts';
import type { Oppdater } from './equipment-hjelp.ts';
import { settKabelkatalog } from './equipment-kabel.ts';

export { kabelgulv, kabelhinder, kassehinder, rundHinder, makeCable, makeKrok, type Ende, type Endetype, type Gulv, type Hinder, type Kabel, type KabelType, type Kabelvalg, type Krok } from './equipment-kabel.ts';

export type Tilstand = Record<string, any>;
/** Det verden vet utover state: innholdet (for pipette, trakt …) og hvor sterkt lys som treffer. */
export interface Kontekst {
  visuell?: VesselVisual | null; storrelse?: string;
  /** Løsningen ved minuspolen (venstre) og plusspolen (høyre) i et Hofmann-apparat. Utelatt når den er lik overalt. */
  armer?: { venstre: VesselVisual; hoyre: VesselVisual };
  /** Ytre diameter i meter på det klemma eller stativringen holder. null = tom. */
  holdt?: number | null;
  /** Omdreininger per minutt for rørermagneten: state.ror på plata den ligger over. */
  rpm?: number;
  /** Propellen sitter på en aksel. Ellers ligger den flatt på benken. */
  montert?: boolean;
  /** Væskeflaten rundt en varmespiral, m over undersiden av modellen. null eller utelatt = i luft. */
  flate?: number | null;
  /**
   * Elektrode som henger på glasskanten: x = avstand fra elektroden ut til midten av glassveggen langs elektrodens +x, y = kanten,
   * m over elektrodens spiss. Strimler og tråder bøyes over kanten.
   */
  kant?: { x: number; y: number } | null;
  /** Stoffet i rørene i smeltepunktapparatet, hull 1–3. null = tomt hull. */
  prover?: (Prove | null)[];
  /** Leirtrekanten ligger på trefoten, og trådnettet er lagt bort. */
  utenNett?: boolean;
  /** Arket ligger på fotplata til et stativ: avstanden fra stanga til midten av arket, m, med fortegn. 0 = ligger på benken. */
  paaFot?: number;
  /** Kortbølget UV-lys (254 nm) som treffer en TLC-plate, 0–1. */
  uv?: number;
}
/** Laget i pipelinen for glass som bryter bildet bak seg (GLASS_LAG i vessel/VesselView). */
const GLASSLAG = 1;
/** Disse kan stå nede i en beholder og må derfor tegnes før den. */
const NEDI = new Set(['termometer', 'glasstav', 'flammetrad', 'phelektrode', 'saltbro', 'pipette', 'drapeteller', 'elektrode', 'verneskjold', 'varmespiral', 'termistor', 'vannplante', 'pipette_liten']);

export interface UtstyrInstans {
  readonly modell: string;
  readonly object: Group;
  /** Synlige flater for strålevalg. userData.eier er delen (knott_varme, bryter …). Glasset ligger på lag 1: raycaster.layers.enable(1). */
  readonly pick: Mesh[];
  update(state: Tilstand, avlesning?: Avlesning | null, dt?: number, k?: Kontekst): void;
  /** Kjøres med en gang modellen er lastet: straks for det meste, etter litt for strømlæren. */
  naarKlar(fn: () => void): void;
  /** Lys tingen gir fra seg akkurat nå, til en punktlyskilde i scenen. styrke 0–1,5 der 1 er full lyspære. null = mørk. */
  readonly lys: Lys | null;
  /** Ankerpunkt som node; matrixWorld gir posisjon, +y er retningen ut. */
  anker(navn: string): Object3D | undefined;
  /** Slår av/på den bakte kontaktskyggen (av når noe henger eller holdes). */
  settKontakt(styrke: number): void;
  dispose(): void;
}
export interface Lys { farge: Color; styrke: number; punkt: Vec3 }
export interface UtstyrKatalog {
  readonly modeller: string[];
  /** Henter en modellfil på forhånd, for eksempel når skapet «Elektrisitet» åpnes. */
  hent(fil: string): Promise<void>;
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
  /** Flater oppførselen har laget selv, og som man skal kunne ta i. */
  readonly nyePick: Mesh[] = [];
  lys: Lys | null = null;
  constructor(readonly modell: string, readonly object: Group, readonly kat: Katalog, public k: Kontekst, readonly ankere: Map<string, Object3D>) {
    object.traverse((o) => { const d = o.userData.del as string | undefined; if (d) { this.deler.set(d, o as Mesh); this.hvile.set(d, o.quaternion.clone()); } });
  }
  anker(n: string): Object3D | undefined { return this.ankere.get(n); }
  /** Bytter innholdet i et trykk (merke:motstand_front …). Samme tekst deler materiale mellom alle instanser. */
  trykk(navn: string, data: string): void {
    let t = this.trykte.get(navn); if (!t) this.trykte.set(navn, (t = { ms: this.medMat(navn), sist: null })); if (t.sist === data) return; t.sist = data;
    if (t.ms.length) { const m = this.kat.trykk(navn, this.modell, data); for (const x of t.ms) x.material = m; }
  }
  private trykte = new Map<string, { ms: Mesh[]; sist: string | null }>();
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
  vaeske(del: string): { /** Gir høyden til flaten over modellens underside, m. */ sett(mL: number, v?: VesselVisual | null): number; settHoyde(y: number): void; mat: Vaeskemat } | undefined {
    const g = this.deler.get(del), ms: Mesh[] = []; g?.traverse((o) => { if (erMesh(o) && (o.material as Material).name.startsWith('vaeske')) ms.push(o); }); if (!ms.length) return;
    const m0 = ms[0]; m0.geometry.computeBoundingBox(); const b = m0.geometry.boundingBox!, M = vaeskemateriale(Math.min(b.max.x - b.min.x, b.max.z - b.min.z) / 2), h = hoydeFor(m0), P = new Vector3(), rot = this.object;
    M.mat.name = 'vaeske'; this.egne.push(M.mat); let y = b.max.y + 1; M.settFarge(null);
    for (const m of ms) { m.material = M.mat; m.renderOrder = 1; }
    const oppd = () => { M.niva.value = P.set(0, y, 0).applyMatrix4(m0.matrixWorld).y; }; m0.onBeforeRender = oppd;
    return {
      mat: M, settHoyde(q) { y = q; for (const m of ms) m.visible = q > b.min.y; },
      sett(mL, v) {
        for (const m of ms) m.visible = mL > 0.01; if (mL <= 0.01) return 0; y = h(mL); m0.updateWorldMatrix(true, false);
        const opp = P.set(0, y, 0).applyMatrix4(m0.matrixWorld).y - rot.matrixWorld.elements[13], l = v?.lag; if (!l?.length) { M.settFarge(null); return opp; }
        const V = l.reduce((a, q) => a + q.volume, 0) || 1, mid = (f: (q: LiquidLayerVisual) => RGB): RGB => [0, 1, 2].map((i) => l.reduce((a, q) => a + f(q)[i] * q.volume, 0) / V) as RGB;
        M.settFarge(mid((q) => q.sigma), l.reduce((a, q) => a + q.turbiditet * q.volume, 0) / V, mid((q) => q.spredfarge)); return opp;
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
      const t = SKJERM[navn] ?? SKJERM_EKSTRA[navn];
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

interface Fil { ao: Texture | null; kontakt?: ShaderMaterial }
class Katalog implements UtstyrKatalog {
  private rot = new Map<string, Object3D>();
  private kilde = new Map<string, MeshStandardMaterial>();
  private mats = new Map<string, Material>();
  private trykktex: CanvasTexture[] = [];
  private filer = new Map<string, Fil>();
  private henter = new Map<string, Promise<void>>();
  constructor(readonly T: Teksturer, readonly valg: LastValg, private rotmappe: string) {}

  hent(fil: string): Promise<void> {
    let p = this.henter.get(fil);
    if (!p) {
      this.henter.set(fil, (p = Promise.all([lastFra(`${this.rotmappe}${fil}.glb`, (u) => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(u)), lastAo(`${this.rotmappe}${fil}-ao.webp`)]).then(([g, ao]) => {
        this.filer.set(fil, { ao, kontakt: ao ? kontaktmateriale(ao) : undefined }); for (const o of [...g.scene.children]) if (o.userData.modell) { o.userData.fil = fil; this.rot.set(o.userData.modell as string, o); }
      })));
      p.catch(() => this.henter.delete(fil)); // prøves igjen neste gang noe derfra lages
    }
    return p;
  }
  get modeller(): string[] { return [...Object.keys(MODELL_INFO).filter((m) => this.har(m)), 'ark', ...BYGDE]; }
  har(m: string): boolean { return m === 'ark' || erBygd(m) || this.rot.has(m) || !!MODELL_INFO[m]?.fil; }
  folie(modell: string, navn: string): [number, number] { return (this.rot.get(modell)!.userData.folier as Record<string, [number, number]>)[navn] ?? [10, 10]; }
  /** Nettet til en del, for ting som finnes i mange eksemplarer. */
  delgeometri(modell: string, del: string): { geo: BufferGeometry; mat: Material } | null {
    let ut: Mesh | null = null; this.rot.get(modell)?.traverse((o) => { if (!ut && erMesh(o) && (o.userData.del === del || o.parent?.userData.del === del)) ut = o; }); const m = ut as Mesh | null;
    return m && { geo: m.geometry, mat: this.materiale(m.material as MeshStandardMaterial, modell) };
  }
  /** Trykk med innhold. De siste 48 huskes. */
  trykk(navn: string, modell: string, data: string | undefined): Material {
    const n = `${navn}|${data ?? ''}|${modell}`; let ut = this.mats.get(n); if (ut) return ut;
    const [type, art] = navn.split(':'), merke = type === 'merke', m = this.kilde.get(navn)!, x = m.userData as Partial<MatDef>, [b, h] = this.folie(modell, navn), L = lerret(b, h, merke ? 16 : 7, Math.min(b / h, h / b) < 0.1 ? 4096 : 1024);
    (merke ? ALLE_MERKER : ALLE_TRYKK)[art](L.c, b, h, data); this.trykktex.push(L.tex);
    const s = lagMateriale(navn, { lin: new Color(1, 1, 1), ru: m.roughness, me: m.metalness, ...x, detalj: undefined }, this.T, this.filer.get(this.rot.get(modell)!.userData.fil)!.ao); s.map = L.tex; s.vertexColors = false;
    if (x.detalj) { detaljer(s, x.detalj, this.T); s.normalMap!.repeat.set(b / this.T.mm(x.detalj), h / this.T.mm(x.detalj)); }
    if (merke) { s.transparent = true; s.depthWrite = false; s.polygonOffset = true; s.polygonOffsetFactor = -1; s.aoMap = null; }
    ut = s; this.mats.set(n, ut); return ut;
  }

  materiale(m: MeshStandardMaterial, modell: string): Material {
    const fil = this.rot.get(modell)!.userData.fil as string, bryt = /^(glass|slip|polykarbonat)/.test(m.name) && !NEDI.has(modell), navn = m.name + (bryt ? '@1' : '') + '#' + fil; let ut = this.mats.get(navn); if (ut) return ut;
    const [type, art] = m.name.split(':'), x = m.userData as Partial<MatDef>, def: MatDef = { lin: m.color, ru: m.roughness, me: m.metalness, ...x }; this.kilde.set(m.name, m);
    if (type === 'glass' || type === 'slip') ut = this.valg.glass?.(type === 'glass' ? 'klar' : 'slip') ?? utstyrsglass(type === 'slip' ? { ruhet: 0.5, matt: 0.75, bryt } : { bryt });
    else if (type === 'glass_massiv') ut = utstyrsglass({ massiv: true });
    else if (type.startsWith('polykarbonat')) ut = utstyrsglass(type === 'polykarbonat' ? { farge: new Color(0.9, 0.96, 1), bryt } : { farge: new Color(0.45, 0.62, 0.72), ruhet: 0.12, matt: 0.3, bryt });
    else if (type === 'ldpe') ut = ldpe(m);
    else if (type === 'vaeske' || type === 'elektrolytt') { const v = vaeskemateriale(0.004); v.settFarge(null); ut = v.mat; }
    else if (art && (ALLE_TRYKK[art] || ALLE_MERKER[art]) && (type === 'trykk' || type === 'merke')) ut = this.trykk(m.name, modell, undefined);
    else {
      ut = lagMateriale(navn, def, this.T, this.filer.get(fil)!.ao);
      if (type === 'gele') { ut.transparent = true; ut.opacity = 0.4; ut.depthWrite = false; }
      if (type === 'sotglass') { ut.transparent = true; ut.opacity = 0.72; ut.depthWrite = false; }
      if (type === 'ledlinse') { ut.transparent = true; ut.depthWrite = false; }
      if (type === 'smeltevoks') { legges(ut as MeshStandardMaterial); (ut as MeshStandardMaterial).opacity = 1; ut.blending = 1; ut.opacity = 0.35; }
      if (type.startsWith('brann')) (ut as MeshStandardMaterial).color.copy(BRANN[art!] ?? m.color);
    }
    ut.name = m.name; ut.userData.bryt = bryt; this.mats.set(navn, ut); return ut;
  }

  make(modell: string, state: Tilstand = {}, k: Kontekst = {}): UtstyrInstans {
    if (modell === 'ark') return new Arkmodell(k); if (erBygd(modell)) return new Bygdmodell(modell, state, k);
    const fil = MODELL_INFO[modell]?.fil; if (!this.har(modell)) throw new Error(`Ingen modell: ${modell}`);
    const g = new Group(), pick: Mesh[] = [], ankere = new Map<string, Object3D>(); g.name = modell; g.userData.modell = modell;
    for (const [n, p] of Object.entries(ANCHORS[modell] ?? {})) {
      const o = new Object3D(), d = ANCHOR_DIRS[modell]?.[n] ?? [0, 1, 0]; o.position.set(...p); o.quaternion.setFromUnitVectors(OPP, V.set(...d)); o.name = `${modell}.${n}`; o.userData.anker = n; ankere.set(n, o); g.add(o);
    }
    let km: ShaderMaterial | undefined, r: Rigg | null = null, opp: Oppdater | undefined, dod = false, kontakt = 1, sist: [Tilstand, Avlesning | null, Kontekst] = [state, null, k]; const venter: (() => void)[] = [];
    const fyll = () => {
      const kilde = this.rot.get(modell)!; if (!kilde.userData.flettet) { flett(kilde); tilpass(modell, kilde); kilde.userData.flettet = true; }
      for (const c of kilde.children) if (!c.userData.anker) g.add(c.clone(true)); g.userData = { ...kilde.userData };
      g.traverse((o) => {
        if (!erMesh(o)) return;
        const m = (o.material = this.materiale(o.material as MeshStandardMaterial, modell)) as Material, gjennom = m.transparent;
        o.castShadow = !gjennom; o.receiveShadow = !gjennom; if (gjennom) o.renderOrder = m.name.startsWith('merke') ? 3 : 2; if (m.userData.bryt) o.layers.set(GLASSLAG);
        let p: Object3D | null = o; while (p && !p.userData.del) p = p.parent; o.userData.eier = p?.userData.del; pick.push(o);
      });
      const kd = kilde.userData.kontakt as { xz: number[]; uv: number[][] } | undefined, F = this.filer.get(kilde.userData.fil as string)!;
      if (kd && F.kontakt && MODELL_INFO[modell].max[1] > 0.002) { // på en linjal på 1 mm ville skyggen lagt seg oppå stålet
        const [x0, z0, x1, z1] = kd.xz, geo = new BufferGeometry();
        geo.setAttribute('position', new BufferAttribute(new Float32Array([x0, 0.0004, z0, x0, 0.0004, z1, x1, 0.0004, z1, x1, 0.0004, z0]), 3));
        geo.setAttribute('uv', new BufferAttribute(new Float32Array(kd.uv.flat()), 2)); geo.setAttribute('kant', new BufferAttribute(new Float32Array([0, 0, 0, 1, 1, 1, 1, 0]), 2)); geo.setIndex([0, 1, 2, 0, 2, 3]);
        km = F.kontakt.clone(); km.uniforms.uAo.value = F.ao; const q = new Mesh(geo, km); q.name = 'kontaktskygge'; q.userData.skygge = false; q.renderOrder = -1; q.raycast = () => {}; g.add(q); inst.settKontakt(kontakt);
      }
      r = new Rigg(modell, g, this, sist[2], ankere); opp = OPPFORSEL[modell]?.(r, sist[0]); pick.push(...r.nyePick); opp?.(sist[0], sist[1], 0, r.k); venter.splice(0).forEach((f) => f());
    };
    const inst: UtstyrInstans = {
      modell, object: g, get pick() { return pick.filter((o) => { for (let p: Object3D | null = o; p && p !== g; p = p.parent) if (!p.visible) return false; return true; }); },
      update(s, a, dt = 0, kk) { sist = [s, a ?? null, kk ? { ...sist[2], ...kk } : sist[2]]; if (!r) return; r.k = sist[2]; opp?.(s, a ?? null, dt, r.k); },
      naarKlar(fn) { r ? fn() : venter.push(fn); }, get lys() { return r?.lys ?? null; }, anker: (n) => ankere.get(n),
      settKontakt(s) { kontakt = s; if (km) { km.uniforms.uStyrke.value = s; g.getObjectByName('kontaktskygge')!.visible = s > 0.01; } },
      dispose() { dod = true; r?.dispose(); km?.dispose(); g.getObjectByName('kontaktskygge')?.traverse((o) => { if (erMesh(o)) o.geometry.dispose(); }); g.removeFromParent(); },
    };
    if (this.rot.has(modell)) fyll(); else void this.hent(fil!).then(() => { if (!dod) fyll(); }, () => {});
    return inst;
  }
  dispose(): void { this.mats.forEach((m) => m.dispose()); this.trykktex.forEach((t) => t.dispose()); Object.values(this.T.detalj).forEach((t) => t.dispose()); this.T.tre.dispose(); this.filer.forEach((f) => f.ao?.dispose()); }
}
const OPP = new Vector3(0, 1, 0);

export async function loadEquipment(v: LastValg = {}): Promise<UtstyrKatalog> {
  const rot = v.rot ?? 'assets/', aniso = Math.min(8, v.renderer?.capabilities.getMaxAnisotropy() ?? 4);
  const k = new Katalog(await lastTeksturer(rot, aniso), v, rot); await k.hent('utstyr'); settKabelkatalog(k); return k;
}
