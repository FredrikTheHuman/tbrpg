/**
 * Får skjermkortet til å lage programmene før de trengs, så ingenting hakker første gang noe settes fram, koker eller brenner.
 *
 *   tidlig()    glass, lysbrytning og etterbehandling. Trenger ingen filer, så skjermkortet arbeider mens de hentes.
 *   mens(p)     litt til fra køen når det er ledig kapasitet mens filene hentes
 *   forste()    alt det første bildet trenger. Etter dette kan rommet vises.
 *   resten()    alt som kan dukke opp senere, noen få programmer om gangen mens laben er i bruk
 *   skjul()     det som tas fram før det er klart, venter noen bilder utenfor bildet, i stedet for at alt stopper
 *
 * Et program avhenger av mer enn materialet: målet det tegnes til, lysene som treffer og laget det ligger på. Derfor lages alt i samme
 * sammenheng som i Pipeline.render, og eksemplene tegnes til slutt én gang i miniatyr. Nettleseren lager flere programmer samtidig og sier
 * fra når de er ferdige (KHR_parallel_shader_compile). Kan den ikke det, lages de ett og ett med et pust imellom, så siden lever.
 */
import { Group, Quaternion, Vector3, type InstancedMesh, type Material, type Mesh, type Object3D, type WebGLProgram as Program } from 'three';
import { beaker, burette, cuvette, dish, uTube, calorimeter, type GlassProfile } from '../../lab/profiles.ts';
import type { LiquidLayerVisual, SolidVisual, VesselVisual } from '../../chem/types.ts';
import * as FXE from '../effects/index.ts';
import { rorMesh } from '../vessel/ror.ts';
import { Skaar } from '../vessel/skaar.ts';
import { VesselView } from '../vessel/VesselView.ts';
import { makeCable, type UtstyrInstans, type UtstyrKatalog } from '../equipment.ts';
import type { Pipeline } from '../pipeline.ts';
import type { Rom } from '../room.ts';
import { programandel } from '../../ui/ventetid.ts';
import { rundet } from './kabler.ts';
import { vannprove } from './vannslange.ts';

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

type Lag = () => Slettbar[];
const pause = (ms = 0) => new Promise<void>((r) => setTimeout(r, ms));
const ledig = () => new Promise<void>((r) => ('requestIdleCallback' in globalThis ? requestIdleCallback(() => r(), { timeout: 700 }) : setTimeout(r, 120)));
const nettI = (rot: Object3D): Mesh[] => { const L: Mesh[] = []; rot.traverse((o) => { if (erNett(o)) L.push(o); }); return L; };
const stoffene = (o: Mesh) => (Array.isArray(o.material) ? o.material : [o.material]) as Material[];
/** Beregnet arbeid for et program, i forhold til de andre. Målt på kildekoden: strålesporing og volumer med mange steg koster mest. */
function vekt(kilde: string): number { return /uStegA/.test(kilde) ? 7 : /NFOT/.test(kilde) ? 5 : /STEG/.test(kilde) ? 2 : kilde.length > 60000 ? 0.7 : kilde.length > 9000 ? 0.4 : 0.12; }
/** Det alle programmene til første bilde pleier å veie til sammen. */
const FORSTE_VEKT = 30;

export class Oppvarming {
  private sett = new Set<string>(); private klare = new WeakSet<Material>(); private bedt = new WeakSet<Material>();
  /** Eksemplene beholdes. three sletter et program når det siste materialet som bruker det, er borte. */
  private beholdt: Slettbar[] = [];
  private kat!: UtstyrKatalog; private benk!: Object3D; private rom!: Pick<Rom, 'start' | 'speiling'>; private slutt = false;
  /** Nettleseren kan lage programmer mens siden går. */ readonly parallell: boolean;
  private gl: WebGL2RenderingContext; private vekter = new WeakMap<Program, number>(); private koen: Lag[] | null = null;
  /** Det som skal lages når det er ledig kapasitet, det vanligste først. */ private get ko(): Lag[] { return (this.koen ??= this.effekter()); }
  constructor(readonly pl: Pipeline) { this.gl = pl.renderer.getContext() as WebGL2RenderingContext; this.parallell = !!this.gl.getExtension('KHR_parallel_shader_compile'); }
  koble(kat: UtstyrKatalog, benk: Object3D, rom: Pick<Rom, 'start' | 'speiling'>) { this.kat = kat; this.benk = benk; this.rom = rom; }
  dispose() { this.slutt = true; this.beholdt.splice(0).forEach((e) => e.dispose()); }

  // ---------------------------------------------------------------- hva som skal lages

  private kar(p: GlassProfile, navn: string): Lag { return () => { const v = new VesselView(p, { nokkel: 'varm/' + navn }); try { v.update(VISUELL, 0.016); } catch { /* en form som ikke kan vises her, lages når den brukes */ } v.skygge?.start(this.pl.renderer); const g = new Group(); g.add(v.group); if (v.skygge) g.add(v.skygge.mesh); return [{ object: g, dispose: () => v.dispose() }]; }; }
  private effekt(f: () => Slettbar): Lag { return () => { const e = f(); (e as unknown as { lys?: Object3D }).lys?.removeFromParent(); e.object.traverse((o) => { if ((o as { isLight?: boolean }).isLight) o.visible = false; }); return [e]; }; }
  /** Utstyr. Bare modeller som har et materiale av et slag vi ikke har sett, blir med. */
  private modell(m: string): Lag { return () => { const i: UtstyrInstans = this.kat.make(m, {}); i.update({}, null, 0.016); let ny = false; for (const o of nettI(i.object)) { const n = nokkel(o); if (!this.sett.has(n)) { this.sett.add(n); ny = true; } } if (ny) return [i]; i.dispose(); return []; }; }
  /** Effektene, de vanligste først. */
  private effekter(): Lag[] {
    const inner = beaker(100).inner, outer = beaker(100).outer, P = new FXE.Profil(inner), L: (() => Slettbar)[] = [
      () => new FXE.Bobler(P, { maks: 8 }), () => new FXE.Skum(inner, outer, { maksUte: 20 }), () => new FXE.Draaper(), () => new FXE.Straale(), () => new FXE.Soel(1),
      () => new FXE.Sprut(1), () => new FXE.Sky(1), () => new FXE.Haler(1), () => new FXE.Brennende(1), () => new FXE.Svimerker(1), /* uhell */
      () => { const s = new Skaar(beaker(50), { p: new Vector3(), q: new Quaternion() }, { styrke: 0.1, senter: new Vector3(), enkel: true }); return { object: s.mesh, dispose: () => s.dispose() }; },
      () => new FXE.Bunsenflamme(), () => new FXE.Varmeflimmer(), () => new FXE.Roeyk('damp'), () => new FXE.Virvel(P), () => new FXE.Krystallsnoe(P, 8),
      () => new FXE.Alkalimetall('Na'), () => new FXE.Ildkule(), () => new FXE.Gnister(8), () => new FXE.Tunggass(outer), () => new FXE.Lysflamme('stearinlys'), () => new FXE.Turbulentflamme(), () => new FXE.Flammefront(P), () => new FXE.Volumglod(P), () => new FXE.Termitt(), () => new FXE.Treflis(), () => new FXE.Magnesiumbaand(),
      () => new FXE.Gassrom(P), () => new FXE.Karbonsoyle(inner), () => new FXE.Jernull(0.01, 8), () => new FXE.Pulver(8), vannprove, /* slangene til kjøleren */
    ];
    return L.map((f) => this.effekt(f));
  }
  private sjeldneKar(): Lag[] { return [[burette(50), 'kran'], [dish('digel'), 'digel'], [cuvette(), 'kuvette'], [uTube(), 'uror'], [calorimeter(), 'kalorimeter']].map(([p, n]) => this.kar(p as GlassProfile, n as string)); }
  private ror(): Lag[] {
    return [() => [makeCable(new Vector3(), new Vector3(0.05, 0.05, 0), 0.2, 'slange')], () => { const r = rorMesh(rundet([new Vector3(0, 0, 0), new Vector3(0, 0.05, 0), new Vector3(0.05, 0.05, 0)], 0.01), 0.003, 0.0019, { n: 12, m: 8 }); return [{ object: r, dispose: () => { r.geometry.dispose(); (r.material as Material).dispose(); } }]; }];
  }

  // ---------------------------------------------------------------- framdrift

  private get programmer(): (Program & { isReady(): boolean })[] { return (this.pl.renderer.info.programs ?? []) as (Program & { isReady(): boolean })[]; }
  private veid(p: Program): number { let v = this.vekter.get(p); if (v === undefined) { let k = ''; try { k = (this.gl.getShaderSource(p.vertexShader) ?? '') + (this.gl.getShaderSource(p.fragmentShader) ?? ''); } catch { /* slettet: alt i bruk */ } this.vekter.set(p, (v = k ? vekt(k) : 0.12)); } return v; }
  /** Hvor langt skjermkortet er kommet med programmene det er bedt om. ventet: vekta av alt som skal lages, når ikke alt er bedt om ennå. */
  private tilstand(ventet = 0): { andel: number; ferdig: boolean } { const L = this.programmer.map((p) => ({ vekt: this.veid(p), ferdig: this.parallell ? p.isReady() : this.lenket.has(p) })); return { andel: programandel(L, ventet, traader()), ferdig: L.every((p) => p.ferdig) }; }
  private lenket = new WeakSet<Program>();
  /** Venter til alle programmene er ferdige. Uten parallell kompilering må de hentes ett og ett. */
  private async vent(meld?: (andel: number) => void) {
    let sist = performance.now();
    for (;;) {
      if (this.slutt || this.pl.borte) return; const n = this.programmer.length;
      if (!this.parallell) for (const p of [...this.programmer]) { if (this.lenket.has(p)) continue; this.veid(p); this.gl.getProgramParameter(p.program as WebGLProgram, this.gl.LINK_STATUS); this.lenket.add(p); if (performance.now() - sist > 30) { meld?.(this.tilstand().andel); await pause(); sist = performance.now(); } }
      const s = this.tilstand(); meld?.(s.andel); if (s.ferdig && n === this.programmer.length) return; await pause(25);
    }
  }

  // ---------------------------------------------------------------- rekkefølgen

  /** Det som ikke trenger noen filer. */
  tidlig() { this.beholdt.push(...this.i(this.kar(beaker(100), 'beger'))); this.pl.startEtter(); }
  private i(l: Lag): Slettbar[] { try { const L = l(); for (const e of L) this.pl.start(nettI(e.object).filter((o) => !(o.layers.mask & 1))); return L; } catch (e) { console.warn('oppvarming:', e); return []; } }
  /** Mens filene hentes: litt til fra køen når det er ledig kapasitet. Stopper når filene er her, så det første bildet ikke må vente på noe annet. */
  async mens(filer: Promise<unknown>, meld?: (andel: number, igang: boolean) => void) {
    let her = false; const f = filer.then(() => { her = true; }, () => { her = true; }), n = traader();
    while (!her && !this.slutt) {
      if (this.parallell) { const ute = this.programmer.filter((p) => !p.isReady()).length; if (ute < n - 1 && this.ko.length) { const L = this.i(this.ko.shift()!); this.halve.push(...L); } }
      const s = this.tilstand(FORSTE_VEKT); meld?.(s.andel, this.parallell && !s.ferdig); await Promise.race([f, pause(60)]);
    }
    await f;
  }
  /** Begynt på mens filene ble hentet; tegnes i miniatyr sammen med resten. */
  private halve: Slettbar[] = [];

  /** Alt det første bildet trenger. */
  async forste(meld: (del: 'bygg' | 'program' | 'tegn', andel: number) => void) {
    const { pl } = this, r = pl.renderer; pl.start(pl.scene); for (const o of nettI(this.benk)) (o.userData.kar as VesselView | undefined)?.skygge?.start(r); this.rom.start(nettI(this.benk));
    if (!this.parallell) await pl.tomKo(); /* lyset i rommet er beregnet */ meld('bygg', 1); await this.vent((a) => meld('program', a)); meld('program', 1); if (this.slutt || pl.borte) return;
    // Første gang et program brukes, gjør skjermkortet det siste arbeidet med det. Noen om gangen, så det går an å se hvor langt det er kommet.
    const etter = new Map<string, Mesh[]>(); for (const o of nettI(pl.scene)) if (o.layers.mask & 1 && !(o.userData.kar as unknown)) { const k = stoffene(o).map((m) => m.uuid).join(); etter.get(k)?.push(o) ?? etter.set(k, [o]); }
    // Arbeidet ligger i programmene som ikke er brukt før, så det er de som teller i framdriften.
    const sett = new Set<Program>(), egne = r.properties as unknown as { get(m: Material): { programs?: Map<string, Program> } }, L = [...etter.values()].map((q) => { let v = 0.05; for (const m of stoffene(q[0])) for (const p of egne.get(m).programs?.values() ?? []) if (!sett.has(p)) { sett.add(p); v += this.veid(p); } return { nett: q[0], v }; });
    const alt = L.reduce((s, l) => s + l.v, 0), bolk = this.parallell ? Math.ceil(L.length / 5) : 1; let gjort = 0;
    // Resten av tegnetida er det første hele bildet. Uten skjermkort er det glassene som koster mest der.
    const kar = nettI(this.benk).filter((o) => o.userData.kar).length, del = this.parallell ? 0.6 : 0.68 / (1 + 0.45 * Math.min(8, kar));
    for (let i = 0; i < L.length; i += bolk) { const D = L.slice(i, i + bolk); pl.smak(D.map((l) => l.nett)); await pl.tomKo(); for (const l of D) gjort += l.v; meld('tegn', (del * gjort) / alt); if (this.slutt) return; }
  }

  /** Alt som kan dukke opp senere. Bare noen få programmer er i arbeid samtidig, så det som tas fram imens, ikke havner bakerst i en lang kø. */
  async resten(modeller: string[], straks = false) {
    const forst = !this.senere, L = [...this.ko.splice(0), ...(forst ? this.ror() : []), ...modeller.map((m) => this.modell(m)), ...(forst ? this.sjeldneKar() : [])]; let P: Slettbar[] = this.halve.splice(0);
    const tom = async () => { if (!P.length) return; const p = P; P = []; await this.porsjon(p); if (!straks) await ledig(); };
    if (P.length) await tom();
    for (const l of L) { if (this.slutt) return; const n = this.programmer.length, t = performance.now(); P.push(...this.i(l)); if (P.length) { this.pl.start(P.at(-1)!.object); if (this.programmer.length - n >= 1 || P.length > 5) await tom(); } if (!straks && performance.now() - t > 6) await ledig(); }
    await tom(); if (this.slutt || !forst) return; this.senere = true; this.pl.startEtter(true); await this.vent();
  }
  private senere = false;
  private async porsjon(rydd: Slettbar[]) {
    const { pl } = this, g = new Group(), N = rydd.flatMap((e) => nettI(e.object)); for (const e of rydd) g.add(e.object); this.beholdt.push(...rydd); pl.travelt = true;
    try {
      pl.start(N); this.rom.start(N, true); await this.vent(); if (this.slutt || pl.borte) return;
      g.name = 'oppvarming'; g.scale.setScalar(1e-3); g.position.set(0, -0.15, 0); this.benk.add(g); g.updateMatrixWorld(true); pl.smak(N.filter((o) => o.name !== 'kaustikk')); g.removeFromParent(); for (const o of N) for (const m of stoffene(o)) this.klare.add(m); await pl.tomKo();
    } finally { g.removeFromParent(); pl.travelt = false; }
  }

  /** Det på benken som skjermkortet ikke er ferdig med, tas ut av bildet til det er klart. Gir en funksjon som setter det tilbake, eller null når alt er klart. */
  skjul(): (() => void) | null {
    if (!this.parallell) return null; const bort: Object3D[] = [], egne = this.pl.renderer.properties as unknown as { get(m: Material): { programs?: Map<string, { isReady(): boolean }> } };
    const klar = (m: Material, start: () => void) => { if (this.klare.has(m)) return true; if (!this.bedt.has(m)) { this.bedt.add(m); start(); } const P = egne.get(m).programs; if (P && ![...P.values()].every((p) => p.isReady())) return false; this.klare.add(m); return true; };
    this.benk.traverseVisible((o) => { if (!erNett(o)) return; const k = (o.userData.kar as VesselView | undefined)?.skygge; let ok = true; for (const m of stoffene(o)) if (!klar(m, () => this.pl.start([o]))) ok = false; if (k && !klar(k.materiale, () => k.start(this.pl.renderer))) ok = false; if (!ok) bort.push(o); });
    if (!bort.length) return null; for (const o of bort) o.visible = false; return () => { for (const o of bort) o.visible = true; };
  }
}
/** Så mange programmer nettleseren regnes å lage samtidig. */
const traader = () => Math.max(2, Math.min(4, (navigator.hardwareConcurrency || 4) - 1));
