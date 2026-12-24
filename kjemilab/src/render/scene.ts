/**
 * Den synlige labben: holder glass, utstyr, ledninger og effekter i takt med World, og lar mus og fingre styre dem.
 *
 *   const lab = await LabScene.last(lerret, world, { kvalitet: 'auto', framdrift });
 *   lab.mottaker = { velg, pek, valgt, mal, laast };
 *   hvert bilde: world.step(…); lab.oppdater(dt, fart); lab.tegn(dt);
 */
import { Box3, Group, Vector3, type DataTexture, type Object3D, type Scene } from 'three';
import { hoydeAv, modellAv, profilAv, rRand, utstyr } from '../lab/catalog.ts';
import type { LabObject, ObjId, WorldEvent } from '../lab/types.ts';
import type { Uhell } from '../lab/uhell.ts';
import type { World } from '../lab/world.ts';
import { heleBenken, siktMot, utenforBildet, utsnitt } from '../handbook/runner.ts';
import { Regi, type Bilde, type KameraHandling } from '../handbook/regi.ts';
import { MODELL_INFO } from '../lab/anchors.ts';
import { FX, Soel } from './effects/index.ts';
import { loadEquipment, type UtstyrInstans, type UtstyrKatalog } from './equipment.ts';
import { settArklys } from './equipment-ark.ts';
import { Lyd } from './lyd.ts';
import { Pipeline, type Kvalitetsvalg } from './pipeline.ts';
import { erProgramvare, NIVAER } from './quality.ts';
import { loadRoom, type Rom, type RomModus } from './room.ts';
import { klem, Lyspool, type Ctx } from './scene/felles.ts';
import { Handlinger } from './scene/handlinger.ts';
import { Faste } from './scene/faste.ts';
import { Merkelapper } from './scene/merkelapp.ts';
import { finnInnhold } from './scene/innhold.ts';
import { Kabler } from './scene/kabler.ts';
import { blandKart } from './scene/overgang.ts';
import { Trader } from './scene/trad.ts';
import { Kamerastyring, type Fritt } from './scene/kamera.ts';
import { Oppvarming } from './scene/oppvarming.ts';
import { Peker, type Pekemottaker } from './scene/pek.ts';
import { sjekksum, utenom } from './scene/ro.ts';
import { Ting } from './scene/ting.ts';
import { Uhellscene } from './scene/uhell.ts';
import { Filmrull, type Film } from './scene/film.ts';
import { FELLES } from './vessel/omgivelse.ts';
import { VesselView } from './vessel/VesselView.ts';

export interface SceneValg {
  kvalitet?: Kvalitetsvalg; modus?: RomModus; lyd?: Lyd;
  /** Hvor langt oppvarmingen er kommet, 0–1. igang = false når den venter på noe annet. */ framdrift?: Framdrift;
  /** Straks det er klart om prosessoren må tegne. */ vedSkjermkort?: (mangler: boolean) => void;
}
type Framdrift = (del: 'bygg' | 'program' | 'tegn', andel: number, igang?: boolean) => void;
export type { Pekemottaker };
/** Middelfargen i rom-benk-farge.webp, lineær. */
const BENKFARGE: [number, number, number] = [0.27, 0.282, 0.286];
const BOKS = { min: new Vector3(-4.4, -0.9, -3.4), maks: new Vector3(4.4, 1.95, 4.6) }, OPPTAK = new Vector3(0, 0.15, 0);
const _v = new Vector3();
/** Sakte film spilles uten lyd. */
const STUM = { spill() {}, sett() {}, laasOpp() {} } as unknown as Lyd;

export class LabScene {
  readonly pl: Pipeline; readonly kam: Kamerastyring; /** Bestemmer hvor kameraet står. Avspilleren bruker den samme. */ readonly regi: Regi; readonly ting = new Map<ObjId, Ting>(); readonly lyd: Lyd;
  readonly peker: Peker; readonly kabler: Kabler; /** Gasslanger og nettledninger. */ readonly faste: Faste; private lapper: Merkelapper; readonly trader: Trader; readonly handlinger: Handlinger; readonly uhell: Uhellscene;
  /** Alt som står på eller over benken. Benkeplaten regner skygge fra og speiler nettopp dette. */
  readonly benk = new Group();
  etiketter = true;
  mottaker: Pekemottaker = { velg() {}, pek() {}, valgt: () => null, mal: () => false, laast: () => false };
  private readonly c: Ctx; private soel: { s: Soel; mL: number }[] = []; private bilde = 0; private forste = true; private spokelse: { o: Object3D; slutt(): void } | null = null; private meldAv: () => void; private obs: ResizeObserver;

  static async last(lerret: HTMLCanvasElement, world: World, v: SceneValg = {}): Promise<LabScene> {
    const pl = new Pipeline(lerret, v.kvalitet ?? 'auto'), varmer = new Oppvarming(pl), treg = erProgramvare(pl.renderer.getContext() as WebGL2RenderingContext); v.vedSkjermkort?.(treg);
    const filer = Promise.all([loadRoom(pl.renderer, { speil: NIVAER[pl.niva].speil, skyggekvalitet: NIVAER[pl.niva].skyggeretninger }), loadEquipment({ rot: import.meta.env.BASE_URL + 'assets/', renderer: pl.renderer })]);
    // Skjermkortet får noe å gjøre mens filene hentes.
    if (!treg) { varmer.tidlig(); await varmer.mens(filer, (a, igang) => v.framdrift?.('program', a, igang)); }
    const [rom, kat] = await filer; return new LabScene(pl, rom, kat, world, v, varmer);
  }

  private constructor(pl: Pipeline, readonly rom: Rom, readonly kat: UtstyrKatalog, readonly world: World, v: SceneValg, varmer: Oppvarming) {
    this.varmer = varmer; varmer.koble(kat, this.benk, rom); this.pl = pl; this.lyd = v.lyd ?? new Lyd(); const s = pl.scene, k = pl.kamera; this.kam = new Kamerastyring(k); this.regi = new Regi(world); this.regi.naa = () => this.kam.maal(); const lys = new Lyspool(3); this.benk.name = 'benk'; s.add(rom.group, rom.nokkellys, lys.gruppe, this.benk); s.environment = rom.env; rom.benkSkygge.sett(this.benk); settArklys(rom.arklys);
    const self = this; this.c = { get world() { return self.film?.verden ?? world; }, get film() { return self.film; }, scene: this.benk as Object3D as Scene, kat, kamera: k, ting: this.ting, lys, get lyd() { return self.film ? STUM : self.lyd; }, get enkel() { return self.pl.niva === 'lav' || self.pl.niva === 'enklest'; }, pan: (p) => klem(_v.copy(p).project(k).x * 0.7, -1, 1) } as Ctx;
    if (v.modus && v.modus !== rom.modus) rom.setMode(v.modus, 0); this.settOmgivelse();
    this.kabler = new Kabler(this.c); this.faste = this.kabler.tilkoblet = new Faste(this.c, rom.settKran); this.lapper = new Merkelapper(this.c); this.faste.andre = () => this.lapper.hindre(); this.trader = new Trader(this.c); this.handlinger = new Handlinger(this.c); this.uhell = new Uhellscene(this.c);
    this.peker = new Peker(this.c, this.kabler, this.kam, pl.canvas, { velg: (i) => this.mottaker.velg(i), pek: (i, x, y) => this.mottaker.pek(i, x, y), valgt: () => this.mottaker.valgt(), mal: () => this.mottaker.mal(), kanVaereMal: (i) => this.mottaker.kanVaereMal?.(i) ?? true, laast: () => !!this.film || this.mottaker.laast() }); this.peker.vedFokus = (id) => this.fokusTil(id);
    this.meldAv = world.on((e) => this.hendelse(e)); this.obs = new ResizeObserver(() => this.storrelse()); this.obs.observe(pl.canvas); this.storrelse(); this.fokusTil('benk'); this.kam.straks(); pl.vedGjenoppretting.push(() => { rom.gjenopprett(); this.settOmgivelse(); for (const t of this.ting.values()) t.view?.skygge?.forfra(); this.sum = ''; }); pl.vedNiva = () => this.nyttNiva(); this.nyttNiva(); utenom(...Object.values(FX), ...Object.values(FELLES));
  }

  // ---------------------------------------------------------------- rom, kvalitet og kamera

  /** Glasset speiler og bryter rommet slik det er lyst akkurat nå. */
  private settOmgivelse() {
    const r = this.rom, s = r.andel, K = r.envKilder, blandet = s > 0 && s < 1 ? blandKart(K.dag, K['mørkt'], s) : null; this.pl.innstilling.eksponering = r.eksponering; this.pl.setOmgivelse(blandet ?? (s < 1 ? K.dag : K['mørkt']), { opptak: OPPTAK, boks: BOKS, benk: [-1.1, 1.1, -0.42, 0.38], benkfarge: BENKFARGE });
    this.blandet?.dispose(); this.blandet = blandet; this.omgivelse = s;
  }
  private blandet: DataTexture | null = null; private omgivelse = 0;
  settModus(m: RomModus, overgang = 1.4) { if (m === this.rom.modus) return; this.rom.setMode(m, overgang); if (!overgang) this.settOmgivelse(); }
  settKvalitet(k: Kvalitetsvalg) { this.pl.setQuality(k); this.storrelse(); }
  /** «auto» eller brukeren har byttet kvalitet. */
  private nyttNiva() { const q = NIVAER[this.pl.niva], b = this.rom.benkSkygge; this.rom.speiling = q.speil; if (b.n !== q.skyggeretninger) { b.n = q.skyggeretninger; b.endret(); } this.sum = ''; }
  storrelse() { const l = this.pl.canvas; if (!l.clientWidth) return; this.kam.storrelse(l.clientWidth, l.clientHeight); this.regi.skjerm = this.kam.skjerm; this.pl.resize(); }
  /** Delen av bildet panelene dekker, i CSS-piksler. */
  /** `skyv`: bildet glir med en gang. Det gjør det i «Vis meg», der regissøren regner med at det ligger midt i den frie delen. */
  settFritt(f: Fritt, skyv = false) { this.kam.settFritt(f, skyv); this.regi.skjerm = this.kam.skjerm; this.nyttFritt = skyv ? null : f; }
  private nyttFritt: Fritt | null = null; private somVelges: ObjId | null = null;
  /** Kalles når noe velges. Står det utenfor bildet, rygger kameraet til alt på benken synes. */
  visValgt(id: ObjId | null) { this.somVelges = id; }
  private synlig() {
    const id = this.somVelges; if (!id || this.peker.aktiv || !this.ting.has(id)) return; this.somVelges = null; this.pl.kamera.updateMatrixWorld(true); const r = this.ramme(id)!, l = this.pl.canvas.getBoundingClientRect(), f = this.kam.fri, mx = r.x + r.b / 2, my = r.y + r.h / 2;
    if (mx < l.left + f.venstre + 10 || mx > l.right - f.hoyre - 10 || my < l.top + f.topp + 10 || my > l.bottom - f.bunn - 10 || r.y < l.top - 40 || r.b > l.width) { if (l.height > l.width) this.folg([id]); else this.fokusTil('benk'); }
  }
  /** Et panel som åpnes skyver bare bildet når det ellers ville dekket det valgte, og aldri mens man holder i noe. */
  private skyvFritt() {
    const f = this.nyttFritt; if (!f || this.peker.aktiv) return; this.nyttFritt = null; const id = this.mottaker.valgt(), r = id ? this.ramme(id) : null, l = this.pl.canvas.getBoundingClientRect();
    if (!r || r.x < l.left + f.venstre || r.x + r.b > l.right - f.hoyre || r.y + r.h * 0.5 > l.bottom - f.bunn) this.kam.settFritt(f);
  }

  /** Kameraet glir til ett objekt, flere, et punkt på benken eller oversikten. */
  fokusTil(mot: ObjId | ObjId[] | 'benk' | [number, number, number], v: { avstand?: number; vinkel?: [number, number]; straks?: boolean } = {}) {
    const u = this.kam.utsnitt; let k: KameraHandling = { a: 'kamera', mot: mot as ObjId, avstand: v.avstand, vinkel: v.vinkel };
    if (mot === 'benk') {
      const vinkel = v.vinkel ?? [0, 14], n = heleBenken(this.world, vinkel, u); this.vis(utsnitt(this.world, { a: 'kamera', ...n, vinkel }, u), v.straks); return;
    } else if (typeof mot === 'string' && !v.avstand && !v.vinkel && this.avlesning(mot, v.straks)) return;
    else if (typeof mot === 'string' || typeof mot[0] === 'string') k.vinkel ??= [klem((this.kam.naa.az * 180) / Math.PI, -50, 50), klem((this.kam.naa.el * 180) / Math.PI, 7, 28)];
    this.kamera(k, v.straks);
  }
  /** En byrette leses av ved menisken, med øyet i samme høyde. Er kameraet der alt, vises hele byretta i stedet. */
  private avlesning(id: ObjId, straks?: boolean): boolean {
    const w = this.world, o = w.objekt(id); if (o?.type !== 'byrette' || (o.mix?.volume ?? 0) < 0.05) return false;
    const p = w.worldPose(id).pos, y = p[1] + w.niva(o as Parameters<typeof w.niva>[0]), u = this.kam.maal(); if (Math.abs(u.mot[1] - y) < 0.03 && Math.hypot(...u.pos.map((x, i) => x - u.mot[i])) < 0.34) return false;
    this.kamera({ a: 'kamera', mot: [p[0], y, p[2]], avstand: 0.2, vinkel: [klem((this.kam.naa.az * 180) / Math.PI, -20, 20), 0] }, straks); return true;
  }
  /** Kamerahandling: samme regler som i forsøkene, så det man ser på, havner midt i den frie delen av bildet uten noe foran seg. */
  kamera(k: KameraHandling, straks = false) { this.vis(this.regi.kamera(k), straks); }
  /** Kameraet glir til dette bildet. */
  vis(b: Bilde, straks = false) { this.kam.fra(b.pos, b.mot); if (straks) this.kam.straks(); }
  /** Kameraet følger det forsøket gjør, men rører seg bare når det ellers ville skjedd utenfor bildet. */
  folg(ider: ObjId[], apning = false) { const v = this.kam.utsnitt, u = this.kam.maal(), L = ider.filter((id) => this.world.objekt(id)); if (!L.length || !utenforBildet(this.world, L, u, v, apning)) return; const n = siktMot(this.world, L, u, v); this.kam.fra(n.pos, n.mot); }

  benkPunkt(x: number, y: number) { return this.peker.benk(x, y); }
  objektVed(x: number, y: number): ObjId | null { return this.peker.treff(x, y)?.t.id ?? null; }

  /** Det som dras ut av skapet, vises på benken mens man holder det. */
  dra(d: { fase: 'start' | 'flytt' | 'slipp' | 'avbrutt'; type?: string; storrelse?: string; x: number; y: number }) {
    if (d.fase === 'slipp' || d.fase === 'avbrutt') { this.spokelse?.slutt(); this.spokelse = null; return; } if (!d.type) return;
    if (!this.spokelse) {
      const def = utstyr(d.type), o = { id: '_dra', type: d.type, storrelse: d.storrelse ?? def.standard ?? def.storrelser?.[0].id, pos: [0, 0, 0], rotY: 0, state: { ...def.state } } as LabObject, p = profilAv(o); let i: UtstyrInstans | null = null, vv: VesselView | null = null;
      if (p) vv = new VesselView(p, { nokkel: `${o.type}/${o.storrelse ?? ''}` }); else i = this.kat.make(modellAv(o), o.state, { storrelse: o.storrelse }); const g = vv?.group ?? i!.object; this.benk.add(g); this.spokelse = { o: g, slutt: () => { g.removeFromParent(); vv?.dispose(); i?.dispose(); } };
    }
    const b = this.benkPunkt(d.x, d.y), g = this.spokelse.o; g.visible = !!b; if (b) g.position.set(b[0], 0.03, b[1]);
  }

  // ---------------------------------------------------------------- hendelser

  private hendelse(e: WorldEvent) {
    this.uhell.hendelse(e);
    if (e.type === 'lyd') { const t = e.obj ? this.ting.get(e.obj) : undefined; this.lyd.spill(e.lyd, { styrke: e.styrke ?? 1, pan: t ? this.c.pan(t.object.position) : 0 }); }
    else if (e.type === 'kjemi') this.ting.get(e.obj)?.fx.hendelse(e.ev.id ?? '', e.ev.kind);
    else if (e.type === 'objekt' && (e.hva === 'plassert' || e.hva === 'ny') && !this.forste) { const t = this.ting.get(e.obj); if (e.hva === 'plassert' && t && !this.peker.aktiv) this.lyd.spill(t.view ? 'glass' : 'klikk', { styrke: 0.14, pan: this.c.pan(t.object.position) }); }
  }

  // ---------------------------------------------------------------- hvert bilde

  private synk() {
    const w = this.c.world; for (const [id, t] of this.ting) { const o = w.objekt(id); if (o !== t.o && (!o || Ting.nokkel(o) !== Ting.nokkel(t.o) || !o.mix !== !t.o.mix)) { t.object.removeFromParent(); t.dispose(); this.kabler.objektFjernet(id); this.ting.delete(id); } else if (o) t.o = o; }
    let nye = 0; for (const o of w.objects.values()) if (!this.ting.has(o.id)) { this.ting.set(o.id, new Ting(this.c, o)); nye++; } return nye;
  }
  // ---------------------------------------------------------------- sakte film

  /** Filmen som spilles nå. Så lenge den går, må verden stå stille. */
  film: Film | null = null; private rull = new Filmrull(); private kutt = false;
  harFilm(u: Uhell) { return this.rull.har(u); }
  /** Vis det siste uhellet en gang til i en tidel av farten. */
  spillFilm(): boolean { const f = this.rull.film(this.world); if (!f || !this.uhell.startFilm(f.u)) return false; this.film = f; this.kutt = true; return true; }
  stoppFilm() { if (!this.film) return; this.film = null; this.uhell.sluttFilm(); this.kutt = true; }

  /** dt i ekte sekunder. fart er hvor fort tiden går i verden; 0 er pause. */
  oppdater(dt: number, fart = 1) {
    if (this.film?.ferdig) this.stoppFilm(); const film = this.film, w = this.c.world, fx = film ? film.steg(dt) : fart <= 0 ? 0 : dt * Math.min(1, fart); this.uhell.forst(); const nye = this.synk(), straks = this.forste || this.kutt || nye > 3; this.bilde++; this.forste = this.kutt = false;
    this.skyvFritt(); this.synlig(); this.kam.oppdater(dt); this.rist(dt); this.pl.kamera.updateMatrixWorld(); this.peker.oppdater(dt); this.handlinger.forst(fx);
    this.uhell.beveg(fx);
    this.faste.fordel(); for (const t of this.ting.values()) t.plasser(dt * klem(fart, 1, 3), this.bilde, straks);
    for (const t of this.ting.values()) { t.oppdater(fx, this.etiketter); const l = t.inst?.lys; if (l && l.styrke > 0) this.c.lys.meld(t.object.localToWorld(_v.set(...l.punkt)), l.farge, l.styrke * 0.05); }
    for (const t of this.ting.values()) t.fx.oppdater(fx);
    this.handlinger.oppdater(fx); this.lapper.oppdater(this.etiketter); this.faste.oppdater(dt, straks); this.kabler.oppdater(fx); this.trader.oppdater(fx); finnInnhold(this.ting, this.kabler, this.trader); this.sol(fx); this.uhell.oppdater(fx); this.c.lys.fordel(dt); for (const t of this.ting.values()) t.view?.belys(this.c.lys.lys); this.lyd.update(); this.rom.oppdater(dt); { const s = this.rom.andel; if (s !== this.omgivelse && (Math.abs(Math.log((1.003 - s) / (1.003 - this.omgivelse))) > 0.9 || s === 0 || s === 1)) this.settOmgivelse(); } this.pl.innstilling.eksponering = this.rom.eksponering; this.fokus();
    const v = this.mottaker.valgt(), t = v ? this.ting.get(v) : undefined; this.pl.valgt = t && !film && !w.erOpptatt(t.id) ? t.pekbare : []; this.pl.dekker = t && this.pl.valgt.length ? [...this.faste.nett(t.id), ...this.kabler.nett(t.id)] : []; if (!film && fx > 0) this.rull.ta(this.world, this.ting);
  }
  private ristT = 0;
  /** Trykkstøtet får kameraet til å rykke til. */
  private rist(dt: number) { const a = this.uhell.rist, k = this.pl.kamera; if (a < 0.01) { this.ristT = 0; return; } const t = (this.ristT += dt), A = a * a * 0.011 + a * 0.003; k.position.y += A * 0.5 * Math.sin(t * 95); k.position.x += A * 0.35 * Math.sin(t * 71 + 1); k.rotateX(A * 0.8 * Math.sin(t * 83 + 0.6)); k.rotateZ(A * 0.6 * Math.sin(t * 61)); }
  /** Rommet bak benken blir mykt, mest på nært hold. Det man arbeider med, er alltid skarpt. */
  private fokus() { const I = this.pl.innstilling, r = this.kam.naa.r; I.fokus = r; I.band = 0.2 + r * 0.28; I.dof = !NIVAER[this.pl.niva].dof ? 0 : klem(8 / Math.max(0.3, r), 7, 20); }
  private sol(dt: number) {
    const w = this.c.world, S = w.sol; while (this.soel.length > S.length) { const s = this.soel.pop()!.s; s.object.removeFromParent(); s.dispose(); }
    S.forEach((x, i) => { let s = this.soel[i]; if (!s) { s = { s: new Soel(i * 3 + 1), mL: 0 }; this.soel.push(s); this.benk.add(s.s.object); } const [sx, sz] = this.uhell.solsted(x.pos[0], x.pos[2]); s.s.object.position.set(sx, 0, sz); s.s.update(dt, { mL: Math.min(this.world.uhell.length ? 420 : 60, x.mL), sigma: x.farge.map((f) => Math.min(8, -Math.log(klem(f, 0.001, 0.999)) / 0.4)) as [number, number, number] }); });
    for (const { s: a } of this.soel) for (const { s: b } of this.soel) if (b.radius > a.radius && b.object.visible && a.object.position.distanceTo(b.object.position) + a.radius * 0.3 < b.radius * 0.9) a.object.visible = false; // små dammer går i ett med den store
  }
  private sum = ''; private still = 0; private sekund = 0;
  /** Tegner bildet hvis noe har endret seg siden sist. `tving` tegner uansett. Gir sann når det ble tegnet. */
  tegn(dt: number, tving = false): boolean {
    const pl = this.pl, k = pl.kamera, I = pl.innstilling, b = this.rom.benkSkygge; if (pl.borte) return false;
    _v.copy(this.rom.klokke).project(k); if (Math.abs(_v.x) < 1.1 && Math.abs(_v.y) < 1.1 && _v.z < 1) this.sekund = Math.floor(Date.now() / 1000);
    const s = sjekksum(pl.renderer, [this.benk, this.c.lys.gruppe], k, [I.eksponering, I.dof, I.fokus, I.band, pl.canvas.width, pl.canvas.height, this.sekund, this.rom.nokkellys.intensity, pl.valgt.length, ...pl.valgt.map((o) => o.id), ...this.faste.kraner]);
    if (s !== this.sum) { this.sum = s; this.still = 0; } else this.still++;
    if (!tving && this.still > 2 && !pl.uferdig && !b.aktiv) { pl.opphold(); return false; }
    pl.renderer.shadowMap.autoUpdate = false; if (this.still < 3 || b.aktiv) pl.renderer.shadowMap.needsUpdate = true;
    const tilbake = this.varmer.skjul(); if (tilbake) this.sum = ''; pl.render(dt); tilbake?.(); return true;
  }
  private readonly varmer: Oppvarming;
  /** Gjør klart alt det første bildet trenger. Resten tas etterpå med `ettertenn`, mens laben er i bruk. `alt` tar alt nå. */
  async varmOpp(alt = false, framdrift?: Framdrift) {
    this.oppdater(1 / 60); await this.varmer.forste((d, a) => framdrift?.(d, a)); this.tegn(1 / 60, true); await this.pl.tomKo(); framdrift?.('tegn', 1); if (alt) await this.varmer.resten(this.modeller(undefined), true);
  }
  private modeller(fil: string | undefined) { return this.kat.modeller.filter((m) => MODELL_INFO[m]?.fil === fil); }
  /** Gjør klart alt som kan tas fram senere, og henter modellfilene som lastes ved behov, litt om gangen. Uten skjermkort koster hvert program sekunder, og da lages de når de trengs. */
  async ettertenn() {
    if (erProgramvare(this.pl.renderer.getContext() as WebGL2RenderingContext)) return; await this.varmer.resten(this.modeller(undefined));
    for (const fil of new Set(Object.values(MODELL_INFO).map((i) => i.fil).filter((f): f is string => !!f))) try { await this.kat.hent(fil); await new Promise<void>((r) => ('requestIdleCallback' in globalThis ? requestIdleCallback(() => r(), { timeout: 4000 }) : setTimeout(r, 500))); await this.varmer.resten(this.modeller(fil)); } catch { /* hentes på nytt når noe derfra tas fram */ }
  }

  /** Rammen rundt objektene på skjermen, i CSS-piksler. Til tester og skjermbilder. */
  ramme(id: ObjId) { const t = this.ting.get(id); if (!t) return null; const b = new Box3(); for (const m of t.pekbare) if (!(m as { isInstancedMesh?: boolean }).isInstancedMesh) b.expandByObject(m, true); const l = this.pl.canvas.getBoundingClientRect(); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let i = 0; i < 8; i++) { _v.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).project(this.pl.kamera); const x = l.left + (_v.x * 0.5 + 0.5) * l.width, y = l.top + (0.5 - _v.y * 0.5) * l.height; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return { x: x0, y: y0, b: x1 - x0, h: y1 - y0 }; }
  dispose() { this.meldAv(); this.obs.disconnect(); this.peker.dispose(); this.handlinger.dispose(); this.uhell.dispose(); this.trader.dispose(); this.faste.dispose(); this.lapper.dispose(); for (const t of this.ting.values()) t.dispose(); this.varmer.dispose(); this.rom.dispose(); this.kat.dispose(); this.lyd.dispose(); this.pl.dispose(); }
}
