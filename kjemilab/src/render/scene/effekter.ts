/** Bobler, damp, røyk, flammer, skum, gnister og lysglimt for hver ting på benken, styrt av VesselVisual og tilstanden. */
import { medSmelte, varmGassfarge } from './smelte.ts';
import { Color, Group, Quaternion, Vector3, type Mesh, type Object3D, type ShaderMaterial } from 'three';
import { skumtid } from '../../chem/skum.ts';
import type { RGB, SolidVisual, VesselVisual } from '../../chem/types.ts';
import { anker, KROK, kroklengde } from '../../lab/catalog.ts';
import { heightAt, profileRadius, volumeAt } from '../../lab/profiles.ts';
import type { LabObject } from '../../lab/types.ts';
import { Alkalimetall, Bobler, Bunsenflamme, Flammefront, Gnister, Ildkule, Karbonsoyle, Krystallsnoe, krystallmengde, Lysflamme, Magnesiumbaand, Profil, Roeyk, Skum, skumdekning, Termitt, Treflis, Tunggass, Turbulentflamme, Varmeflimmer, Virvel, Volumglod, type Alkali, type Effekt, type Lystype, type Roeyktype } from '../effects/index.ts';
import { ugjennomsiktig } from '../effects/felles.ts';
import { klem, Lyspool, type Ctx } from './felles.ts';
import { plateRpm, type Ting } from './ting.ts';

const _qi = new Quaternion(), _v = new Vector3(), _w = new Vector3(), _f = new Color();
const TOMT: RGB = [0.004, 0.001, 0.0005];
/** Oksygen fra snittflaten på vannplanten: 1,4 mm vide bobler, og hvor mange mL effekten regner per boble. */
const PLANTEBOBLE = { mm: 1.4, mL: (Math.PI / 6) * 1.4 ** 3 * 1.35e-3 };
const ALKALI = new Set(['Li', 'Na', 'K', 'Rb', 'Cs']);
const utenAlkali = (v: VesselVisual): VesselVisual => ({ ...v, faste: v.faste.filter((q) => !ALKALI.has(q.sub)) });
const lys = (c: readonly number[]) => c[0] * 0.21 + c[1] * 0.72 + c[2] * 0.07;

/** Det som brenner: flammen på en brenner, et lys, en flis. */
class Brann {
  bunsen?: Bunsenflamme; lysf?: Lysflamme; flis?: Treflis; flimmer?: Varmeflimmer; private slokt = 9;
  oksygenTil = -1;
  constructor(readonly t: Ting, readonly c: Ctx) {}
  private fest(e: { object: Object3D }) { const [x, y, z] = anker(this.t.modell, 'flamme'); e.object.position.set(x, y, z); this.t.object.add(e.object); }
  oppdater(dt: number) {
    const { t, c } = this, s = t.o.state, paa = !!s.tent, glor = !!s.glor;
    this.slokt = paa || glor ? 0 : this.slokt + dt; if (this.slokt > 1.2) { if (this.bunsen) this.bunsen.object.visible = false; if (this.lysf) this.lysf.object.visible = false; if (this.flis) this.flis.object.visible = !!s.brent; if (this.flimmer) this.flimmer.object.visible = false; return; }
    if (t.o.type === 'bunsenbrenner') {
      if (!this.bunsen) { this.bunsen = Lyspool.losne(new Bunsenflamme()); this.fest(this.bunsen); }
      const b = this.bunsen, gass = klem(s.gass ?? 0.8), y0 = t.punkt('flamme', _v).y; b.object.visible = true;
      const salt = s.flammefarge?.hex as string | undefined; b.update(dt, { paa, gass, luft: klem(s.luft ?? 0.6), tak: this.tak(_v, y0), saltfarge: salt ?? b.p.saltfarge, salt: salt ? 1 : 0, saltX: 0.004, saltY: 0.045 });
      c.lys.fra(b.object, b.lys); if (paa) c.lyd.sett('brenner', t.id, 0.5 * gass * (0.35 + 0.65 * (s.luft ?? 0.6)), { pan: c.pan(_v) });
      if (!c.enkel) { if (!this.flimmer) { this.flimmer = new Varmeflimmer(0.09, 0.24); this.flimmer.object.position.set(0, 0.2, 0); t.object.add(this.flimmer.object); } this.flimmer.object.visible = true; this.flimmer.update(dt, { styrke: b.tent * gass }); }
      return;
    }
    if (t.o.type === 'treflis') {
      if (!this.flis) { this.flis = new Treflis(); Lyspool.losne(this.flis.flamme); this.fest(this.flis); }
      this.flis.object.visible = true; this.flis.update(dt, { tilstand: paa ? 'brenner' : glor ? 'gløder' : 'ute', oksygen: c.world.t < this.oksygenTil ? 1 : 0.21 }); c.lys.fra(this.flis.flamme.object, this.flis.flamme.lys);
      if (paa) c.lyd.sett('knitring', t.id, 0.12, { pan: c.pan(t.object.position) }); return;
    }
    if (!this.lysf) { const type = ({ telys: 'telys', stearinlys: 'stearinlys', alkoholbrenner: 'sprit', fyrstikk: 'fyrstikk', lighter: 'lighter' } as Record<string, Lystype>)[t.o.type] ?? 'stearinlys'; this.lysf = Lyspool.losne(new Lysflamme(type, t.id.length + 3)); this.fest(this.lysf); }
    this.lysf.object.visible = true; this.lysf.update(dt, { paa, styrke: 1, uro: Math.min(1, t.fjaer.fart * 3) }); c.lys.fra(this.lysf.object, this.lysf.lys);
  }
  /** Avstanden opp til plata, nettet eller glasset som står over flammen. */
  private tak(p: Vector3, y0: number): number {
    let best = 0;
    for (const q of this.c.ting.values()) {
      if (q === this.t) continue; let y = -1, r = 0;
      if (q.o.type === 'trefot' && !this.c.world.barn(q.id, 'topp').some((b) => b.type === 'leirtrekant')) { y = q.object.position.y + 0.2085; r = 0.07; } else if (q.view && q.object.position.y > y0 && q.helning < 0.5) { y = q.object.position.y; r = q.radius; }
      if (y > y0 + 0.008 && y < y0 + 0.24 && Math.hypot(q.object.position.x - p.x, q.object.position.z - p.z) < r && (best === 0 || y - y0 < best)) best = y - y0;
    }
    return best;
  }
  dispose() { this.bunsen?.dispose(); this.lysf?.dispose(); this.flis?.dispose(); this.flimmer?.dispose(); }
}

/** Effektene i og over én beholder. De lages først når det skjer noe. */
export class Kareffekter {
  readonly profil: Profil | null;
  private bobler?: Bobler; private damp?: Roeyk; private roeyk?: Roeyk; private syre?: Roeyk; private tung?: Tunggass; private skum?: Skum; private soyle?: Karbonsoyle; private flamme?: Turbulentflamme; private gnister?: Gnister;
  private front?: Flammefront; private kule?: Ildkule; private sno?: Krystallsnoe; private glod?: Volumglod; private termitt?: Termitt; private mg?: { e: Magnesiumbaand; g: Group };
  private alkali?: { e: Alkalimetall; sub: string }; private alkSlutt = 0; private brann?: Brann;
  /** Skyer av farge og bunnfall der noe helles i. */
  virvel?: Virvel; private virvelTil = -1;
  private el = new Map<string, { b: Bobler; rot: Object3D; av: number }>();
  private glimt = 0; private glimtf: RGB = [1, 1, 1]; private t = 0; private dampS = 0; private syd = 0;
  constructor(readonly ting: Ting, readonly c: Ctx) {
    const p = ting.view?.profile; this.profil = p ? new Profil(p.inner) : null;
    if (ting.o.state.tent !== undefined) this.brann = new Brann(ting, c);
  }
  private inne<T extends { object: Object3D }>(e: T): T {
    this.ting.object.add(e.object); const v = this.ting.view;
    if (v) e.object.traverse((o) => { const u = ((o as Mesh).material as ShaderMaterial | undefined)?.uniforms; if (u?.uProfil && u.uDekke) { u.uDekke.value = v.dekke; u.uMerke.value = v.merke; } });
    return e;
  }

  hendelse(id: string, kind: string) {
    if (id.startsWith('uhell:')) return; // Uhellscene viser det
    const t = this.ting, topp = t.view ? t.view.hoyde : 0.05;
    if (id === 'test-oksygen') for (const a of this.c.world.activities) if (a.action.a === 'test' && a.action.i === t.id) { const v = this.c.ting.get(a.action.verktoy); v?.fx.brennIOksygen(this.c.world.t + 3); }
    if (id === 'termitt') { if (!this.termitt) { this.termitt = Lyspool.losne(new Termitt()); this.c.scene.add(this.termitt.object); } if (!this.termitt.aktiv) this.termitt.start(6); return; }
    const pop = id === 'test-hydrogen' || id === 'test-brennbar', smell = kind === 'smell' || /knall|eksplosjon/.test(id);
    if (!pop && !smell) return;
    if (this.profil && t.view!.profile.form === undefined) { this.front ??= this.inne(Lyspool.losne(new Flammefront(this.profil))); this.front.utloes({ varighet: pop ? 0.1 : 0.22, styrke: pop ? 1 : 1.8 }); }
    this.kule ??= this.inne(Lyspool.losne(new Ildkule())); this.kule.object.position.y = topp + 0.004; const r = t.randR;
    this.kule.utloes(pop ? { radius: Math.max(0.016, r * 1.6), varighet: 0.16, farge: [0.22, 0.36, 1], sot: 0, styrke: 0.6, stig: 0.15 } : { radius: Math.max(0.05, r * 2.6), varighet: 0.5, farge: [0.5, 0.45, 0.6], sot: 0.7, stig: 0.25 });
    if (t.view) t.view.dytt(0.12, 0.05);
  }
  /** Metallbiten på vannet, i glassets egne koordinater. */
  get bitplass(): [number, number] | null { const e = this.alkali?.e; return e?.object.visible ? [e.pos.x, e.pos.y] : null; }
  /** Der metallbiten på vannet er tegnet nå, i verden. */
  get metallbit(): Vector3 | null { const e = this.alkali?.e; return e?.object.visible ? this.ting.object.localToWorld(new Vector3(e.pos.x, e.p.overflate, e.pos.y)) : null; }
  brennIOksygen(til: number) { if (this.brann) this.brann.oksygenTil = til; }

  /** En dråpe eller stråle med lokal farge og grums treffer i (x, z) i beholderens egne koordinater. */
  sky(x: number, z: number, v: { sigma: RGB; turbiditet: number; farge: RGB }, mengde: number, tau: number) {
    if (!this.profil) return;
    this.virvel ??= this.inne(new Virvel(this.profil)); this.virvel.object.visible = true; this.virvelTil = this.t + tau * 5;
    Object.assign(this.virvel.p, { sigma: v.sigma, felling: Math.min(10, v.turbiditet), farge: v.farge, tau, synk: v.turbiditet > 1 ? 0.004 : 0.001 }); this.virvel.tilsett(x, z, mengde);
  }

  oppdater(dt: number) {
    const { ting: t, c } = this, o = t.o; this.t += dt; this.brann?.oppdater(dt);
    if (this.termitt) { this.termitt.object.position.copy(t.munning(_v)); this.termitt.update(dt); c.lys.fra(this.termitt.object, this.termitt.lys); if (this.termitt.aktiv) c.lyd.sett('fresing', t.id, this.termitt.styrke, { pan: c.pan(_v) }); }
    if (this.front?.aktiv) { this.front.update(dt); c.lys.fra(this.front.object, this.front.lys); } if (this.kule) { this.kule.object.visible = this.kule.aktiv; if (this.kule.aktiv) { this.kule.update(dt); c.lys.fra(this.kule.object, this.kule.lys); } }
    if (!o.mix) return;
    const v0 = c.world.visuell(o.id), smeltet = medSmelte(v0) !== v0, v = t.syn(), view = t.view, topplag = v.lag.at(-1), sigma = topplag?.sigma ?? TOMT, vaat = !!topplag && topplag.volume > 0.05;
    if (view && this.profil && view.profile.form === undefined) this.iKaret(dt, v, sigma, vaat);
    this.overKaret(dt, v, vaat, smeltet);
    if (view) this.elektroder(dt, v, sigma);
  }

  private iKaret(dt: number, v: VesselVisual, sigma: RGB, vaat: boolean) {
    const { ting: t, c } = this, view = t.view!, p = view.profile, P = this.profil!, y = view.flate.y, topp = v.lag.at(-1), opp = t.helning < 1.2, invertert = !!t.o.state.invertert;
    const alk = vaat && !invertert ? v.faste.find((f) => ALKALI.has(f.sub) && f.gram > 1e-4) : undefined;
    // Elektrodene har sine egne bobler, så her tegnes bare det som kommer fra resten av væsken.
    const b = v.bobler, rate = vaat && opp && b.kilde !== 'elektrode' && !alk && !invertert && !v.faste.some((f) => f.soyle) ? b.rate : 0; // gassen i karbonsøylen går ut gjennom porene
    // Uten noe som holder på hinnene sprekker boblene etter et par sekunder. Da flyter de enkeltvis og blanke på væska, og først når de dekker nesten hele flaten, ligner de et hvitt skum.
    const staar = v.skum.mL > 0 ? skumtid(t.o.mix!) : 0, brus = staar < 3, skummL = brus ? v.skum.mL * klem((skumdekning(v.skum.mL, Math.PI * profileRadius(p.inner, y * 100) ** 2) - 0.8) / 0.2) : v.skum.mL;
    if (rate > 0.004 && !this.bobler) this.bobler = this.inne(new Bobler(P, { fro: t.id.length * 7 + 3, maks: c.enkel ? 420 : 900, tett: ugjennomsiktig(p.material) }));
    if (this.bobler && (rate > 0 || this.bobler.antall > 0)) {
      const fast = v.faste.filter((f) => f.hvor === 'bunn').reduce((a, f) => a + f.volum, 0), Rb = profileRadius(p.inner, p.inner[0][1] + 0.4) * 0.01, rpm = plateRpm(t), w = v.omroring * 6;
      this.bobler.flate = (x, z) => view.flateVed(x, z); this.bobler.strom = w > 0.3 || rpm > 0 ? (x, _y, z, ut) => { ut.x = z * w; ut.z = -x * w; } : null;
      this.bobler.update(dt, { rate, kilde: b.kilde, mm: Math.max(0.3, b.mm), overflate: y, x: 0, z: 0, kildeR: klem(Math.cbrt(Math.max(fast, 0.02)) * 0.011, 0.003, Rb * 0.85), sigma, turbiditet: topp?.turbiditet ?? 0, visk: topp?.visk ?? 1, n: topp?.n ?? 1.333, skumming: brus ? klem((staar / 0.42 - 1) / 14) : v.skum.mL > 0.5 ? 0.6 : 0.1 });
      this.bobler.object.visible = true;
    } else if (this.bobler) this.bobler.object.visible = false;
    this.syd += ((b.kilde === 'koking' ? 0 : rate) - this.syd) * Math.min(1, dt * 4);
    const pan = c.pan(t.object.position); if (this.syd > 0.02) c.lyd.sett('bobler', t.id, Math.min(0.7, 0.13 * Math.sqrt(this.syd)), { pan, hoyde: klem(1.6 - b.mm * 0.2, 0.6, 1.8) });
    if (b.kilde === 'koking' && b.rate > 0.05) c.lyd.sett('koking', t.id, Math.min(0.8, 0.2 * Math.sqrt(b.rate)), { pan });

    // Karbonsøylen fra sukker og svovelsyre
    const kull = v.faste.find((f) => f.soyle);
    if (kull && !this.soyle) { this.soyle = this.inne(new Karbonsoyle(p.inner)); view.innhold = true; }
    if (this.soyle) this.soyle.update(dt, { mL: kull?.volum ?? 0, seig: klem((v.T - 60) / 180) });

    // Skum
    if (skummL > 0.25 && !this.skum) this.skum = this.inne(new Skum(p.inner, p.outer, { maksUte: c.enkel ? 500 : 900 }));
    if (this.skum) { const s = this.skum; s.object.visible = skummL > 0.05 || s.p.mL > 0.05; if (s.object.visible) s.update(dt, { mL: skummL, bunn: Math.max(y, p.inner[0][1] * 0.01), farge: v.skum.mL > 0 ? v.skum.farge : s.p.farge /* det siste av skummet beholder fargen */, celle: v.skum.mL > 150 ? 0.8 : 1.6 }); }

    // Glitrende krystaller som daler
    const sv = vaat ? v.faste.find((f) => f.hvor === 'svevende' && f.form === 'krystaller') : undefined, m = sv ? krystallmengde(sv.gram, sv.flak) : 0;
    if (m > 0.03 && !this.sno && !ugjennomsiktig(p.material)) { this.sno = this.inne(new Krystallsnoe(P, c.enkel ? 700 : undefined)); if (!sv?.flak) this.sno.p.fall = klem(0.012 * (sv?.mm ?? 0.5) ** 0.5, 0.007, 0.02); }
    if (this.sno) { const n = (this.sno.p.mengde += (m - this.sno.p.mengde) * Math.min(1, dt * 0.8)); this.sno.object.visible = n > 0.02; if (this.sno.object.visible) this.sno.update(dt, { overflate: y, farge: sv?.farge ?? this.sno.p.farge, glans: !sv ? this.sno.p.glans : sv.flak ? 1 : 0.8, mm: sv?.mm ? klem(sv.mm, 0.35, 1.5) : this.sno.p.mm, omroring: v.omroring, sigma, n: topp?.n ?? 1.333, lys: (topp?.emisjon ?? [0, 0, 0]).map((x) => x * 2.5) as RGB }); }

    // Selvlysende væske
    const em = topp?.emisjon ?? [0, 0, 0], S = Math.max(...em);
    if (S > 0.004 && !this.glod) this.glod = this.inne(Lyspool.losne(new Volumglod(P)));
    if (this.glod) { this.glod.object.visible = S > 0.002; if (S > 0.002) { this.glod.update(dt, { styrke: Math.min(1.5, S), farge: em.map((x) => x / S) as RGB, overflate: y, virvling: Math.max(...t.o.mix!.rt.lys) > 0.002 ? klem(0.25 + v.omroring) : 0 /* fluorescens er jevn og står stille */ }); c.lys.fra(this.glod.object, this.glod.lys); } }

    if (this.virvel) { this.virvel.object.visible = this.t < this.virvelTil && vaat; if (this.virvel.object.visible) this.virvel.update(dt, { overflate: y, omroring: v.omroring }); }
    this.alkalimetall(dt, alk, y);
  }

  private alkalimetall(dt: number, f: SolidVisual | undefined, y: number) {
    const t = this.ting, view = t.view!;
    if (f && this.alkali?.sub !== f.sub) { this.alkali?.e.dispose(); this.alkali?.e.object.removeFromParent(); const e = this.inne(Lyspool0(new Alkalimetall(f.sub as Alkali))); view.innhold = true; this.alkali = { e, sub: f.sub };
      e.spor = (x, z) => { view.treff(t.object.localToWorld(_w.set(x, view.flate.y, z)), 0.03, 0.5); const s = this.c.world.visuell(t.id).lag.at(-1); if (s && Math.max(...s.sigma) > 0.05) this.sky(x, z, { sigma: s.sigma.map((q) => q * 2) as RGB, turbiditet: 0, farge: [1, 1, 1] }, 0.8, 3); };
    }
    const a = this.alkali; if (!a) return; if (f) t.filter ??= utenAlkali; // også når en ny bit legges i etter at den første er borte
    if (!f) { // biten er borte: den siste flammen og gnistene får dø ut
      t.filter = null; if (!a.e.object.visible) return; if (this.alkSlutt <= 0) { this.alkSlutt = 0.7; if (a.e.p.brenner) a.e.sprut(24); }
      a.e.update(dt, { aktiv: false }); this.alkSlutt -= dt; if (this.alkSlutt <= 0) a.e.object.visible = false; return;
    }
    if (!a.e.object.visible || this.alkSlutt > 0) { a.e.forfra(); this.alkSlutt = 0; }
    const film = this.c.film?.bit(t.id); a.e.styrt = film ? { x: film[0], z: film[1] } : null; a.e.object.visible = true; a.e.update(dt, { aktiv: true, gram: f.gram, overflate: y, radius: view.flate.r * 0.96, brenner: f.sub !== 'Na' && f.sub !== 'Li' ? true : !!this.c.world.visuell(t.id).flamme }); this.c.lys.fra(a.e.flamme.object, a.e.flamme.lys);
    this.c.lyd.sett('fresing', t.id, Math.min(0.5, 0.2 + f.gram), { pan: this.c.pan(t.object.position) });
  }

  private overKaret(dt: number, v: VesselVisual, vaat: boolean, smelte: boolean) {
    const { ting: t, c } = this, view = t.view, w = c.world, id = t.id, lukket = w.barn(id, 'munn').some((b) => b.type !== 'trakt') || !!t.o.state.kork || !!t.o.state.invertert || (t.o.type === 'kalorimeter' && t.o.state.lokk);
    const over = (ut: Vector3) => (this.soyle?.object.visible ? t.object.localToWorld(ut.set(0, this.soyle.topp - 0.004, 0)) : view ? (vaat && view.profile.height < 14 && !view.profile.form ? t.object.localToWorld(ut.set(0, Math.min(view.hoyde - 0.004, Math.max(view.flate.y + 0.006, view.hoyde * 0.72)), 0)) : t.munning(ut)) : t.object.localToWorld(ut.set(...anker(t.modell, 'spiss'))));
    // Damp fra varmt vann
    const ds = !lukket && vaat && !smelte ? klem((v.T - 58) / 40) * (v.bobler.kilde === 'koking' ? 1.25 : 0.8) : 0; this.dampS += (ds - this.dampS) * Math.min(1, dt * 0.8);
    if (this.dampS > 0.03 && !this.damp && view) { this.damp = new Roeyk('damp', id.length + 2, { radius: Math.max(0.006, t.randR * 0.8) }); c.scene.add(this.damp.object); }
    if (this.damp) { this.damp.object.visible = this.dampS > 0.02; if (this.damp.object.visible) { this.damp.object.position.copy(over(_v)); this.damp.update(dt, { rate: this.dampS }); } }
    // Røyk og gass ut av åpningen
    // Rykende syre: hydrogenklorid trekker fuktighet fra lufta og gir en svak, hvit røyk ved åpningen. Gassen er knapt tyngre enn luft og renner ikke utover benken.
    const ryker = !lukket && !smelte && v.roeyk?.tung && Math.max(...v.gass.sigma) < 0.02 && v.gass.relTetthet < 1.2 ? v.roeyk.rate : 0;
    if (ryker > 0.02 && !this.syre && view) { this.syre = new Roeyk('damp', id.length + 5, { radius: Math.max(0.004, t.randR * 0.6), hoyde: 0.085, tetthet: 1.1 }); c.scene.add(this.syre.object); }
    if (this.syre) { this.syre.object.position.copy(over(_v)); this.syre.update(dt, { rate: ryker }); }
    const r = lukket || ryker || !v.roeyk ? null : smelte && v.roeyk.tung ? { rate: v.roeyk.rate * 1.6, farge: varmGassfarge(v.gass.sigma), tung: false } : v.roeyk;
    if (r && r.rate > 0.01) {
      if (r.tung) { if (!this.tung && view) this.tung = this.inne(new Tunggass(view.profile.outer)); }
      else if (!this.roeyk) { const L = lys(r.farge), type: Roeyktype = r.farge[0] > r.farge[2] * 2 && L < 0.5 ? 'brun' : L < 0.15 ? 'sot' : 'nh4cl'; this.roeyk = new Roeyk(type, id.length, { radius: Math.max(0.005, t.randR * 0.7) }); c.scene.add(this.roeyk.object); }
    }
    if (this.tung) { const s = v.gass.sigma, hvit = Math.max(...s) < 0.02, R = r?.tung ? klem(r.rate) : 0; this.tung.update(dt, { rate: R, sigma: s, taake: hvit ? 0.8 : 0 }); }
    if (this.roeyk) { const R = r && !r.tung ? klem(r.rate, 0, 1.4) : 0; this.roeyk.object.position.copy(over(_v)); this.roeyk.update(dt, r && !r.tung ? { rate: R, farge: r.farge } : { rate: 0 }); }

    // Flammer
    const f = v.flamme, mg = f && !view ? v.faste.some((q) => q.sub === 'Mg') : false;
    if (mg && !this.mg) { const e = Lyspool.losne(new Magnesiumbaand(0.07)), g = new Group(); g.position.set(...anker(t.modell, 'spiss')); g.position.y -= 0.068; g.add(e.object); t.object.add(g); this.mg = { e, g }; t.filter = (x) => ({ ...x, faste: x.faste.filter((q) => q.sub !== 'Mg') }); }
    if (this.mg) { const m = this.mg, paa = mg; m.e.update(dt, { tent: paa || m.e.brent > 0, styrke: 1 }); m.g.visible = paa; if (!paa) t.filter = null; else { c.lys.fra(m.e.object, m.e.lys); c.lyd.sett('fresing', id, 0.35, { pan: c.pan(t.object.position) }); } if (!paa && m.e.brent > 0) { m.e.dispose(); m.g.removeFromParent(); this.mg = undefined; } }
    else if (f && !this.termitt?.aktiv && !this.alkali?.e.object.visible) {
      const R = view ? (f.type === 'gass' ? t.randR * 0.9 : Math.max(0.006, Math.min(view.flate.r, t.randR) * 0.85)) : 0.008, metall = f.type === 'metall', h = klem(0.05 + R * 3.2, 0.05, 0.22) * (0.6 + 0.4 * klem(f.styrke));
      if (!this.flamme) { this.flamme = Lyspool.losne(new Turbulentflamme({ hoyde: h, radius: R, sot: metall ? (Math.min(...f.farge) > 0.8 ? 1 : 0.2) : f.farge[0] > f.farge[2] * 1.6 ? 0.8 : 0.15 })); c.scene.add(this.flamme.object); }
      const m = Math.max(...f.farge, 1e-3), hvit = Math.min(...f.farge) / m > 0.6;
      this.flamme.object.position.copy(f.type === 'gass' || !view ? over(_v) : t.object.localToWorld(_v.set(0, vaat ? view.flate.y : Math.max(0.004, view.profile.inner[0][1] * 0.01 + 0.003), 0)));
      this.flamme.object.visible = true; this.flamme.update(dt, { styrke: klem(f.styrke, 0.15, 1.3), ...(metall ? {} : { sot: f.farge[2] > f.farge[0] ? 0.01 : f.farge[0] > f.farge[2] * 1.6 ? 0.8 : 0.15 }), ...(metall || hvit ? { tone: f.farge.map((x) => x / m) as RGB } : {}), blender: metall && hvit, kant: f.type !== 'gass' && view && view.profile.material !== undefined && view.profile.material !== 'glass' ? { y: view.profile.inner.at(-1)![1] * 0.01 - Math.max(0.004, vaat ? view.flate.y : view.profile.inner[0][1] * 0.01 + 0.003), r: view.profile.inner.at(-1)![0] * 0.01 } : undefined }); c.lys.fra(this.flamme.object, this.flamme.lys); c.lyd.sett('flamme', id, 0.3 * klem(f.styrke), { pan: c.pan(_v) });
    } else if (this.flamme) { this.flamme.update(dt, { styrke: 0 }); this.flamme.object.visible = this.flamme.p.styrke > 0.01; }

    if (v.gnister > 0.02 && !this.termitt?.aktiv) {
      if (!this.gnister) { this.gnister = new Gnister(c.enkel ? 160 : 360, id.length + 5); c.scene.add(this.gnister.object); }
      const p = view ? t.object.localToWorld(_v.set(0, Math.max(view.flate.y, 0.006), 0)) : over(_v); this.gnister.strom(v.faste.some((q) => q.sub === 'Fe') ? 'jern' : 'magnesium', p.x, p.y, p.z, 90 * klem(v.gnister, 0, 2), dt, 0, 1, 0, 0.8);
    }
    this.gnister?.update(dt);
    if (v.lysglimt && v.lysglimt.styrke > 0.02) { this.glimt = v.lysglimt.styrke; this.glimtf = v.lysglimt.farge; } else this.glimt *= Math.exp(-dt / 0.12);
    if (this.glimt > 0.02) c.lys.meld(t.munning(_v), _f.setRGB(...this.glimtf), 0.25 * this.glimt);
  }

  /** Gassen stiger fra hver elektrode for seg. Står det et rør over, samles den der. */
  private elektroder(dt: number, v: VesselVisual, sigma: RGB) {
    const { ting: t, c } = this, view = t.view!, w = c.world;
    for (const x of this.el.values()) x.av += dt;
    const E: { o: LabObject; mLs: number }[] = []; const seEtter = (id: string) => { for (const b of w.barn(id)) if (b.type === 'elektrode') { const g = b.state.gass as { mLs: number } | null; if (g && g.mLs > 1e-5) E.push({ o: b, mLs: g.mLs }); } else if (b.type === 'vannplante') { const n = klem(Number(b.state.bobler) || 0, 0, 240); if (n > 0) E.push({ o: b, mLs: (n / 60) * PLANTEBOBLE.mL }); } else if (b.type === 'elektrodeholder') seEtter(b.id); };
    seEtter(t.id);
    for (const q of c.ting.values()) if (q.o.type === 'elektrode' && q.o.parent && q.o.parent.id !== t.id && w.objekt(q.o.parent.id)?.type !== 'elektrodeholder') { // i en stativklemme over glasset
      const p = q.object.position, g = q.o.state.gass as { mLs: number } | null; if (g && g.mLs > 1e-5 && Math.hypot(p.x - t.object.position.x, p.z - t.object.position.z) < t.randR && p.y > t.object.position.y && p.y < t.object.position.y + view.hoyde) E.push({ o: q.o, mLs: g.mLs });
    }
    for (const { o, mLs } of E) {
      const q = c.ting.get(o.id); if (!q) continue; let x = this.el.get(o.id); const ror = [...c.ting.values()].find((r) => r.view && r.o.state.over === o.id), k = ror ? ror.id : t.id;
      if (x && x.rot.userData.k !== k) { x.b.dispose(); x.rot.removeFromParent(); this.el.delete(o.id); x = undefined; }
      const form = view.profile.form;
      if (!x) {
        const rot = new Group(); rot.userData.k = k; const pr = ror ? new Profil(ror.view!.profile.inner) : form?.type === 'u' ? new Profil([[0, 0.05], [form.r * 0.9, 0.1], [form.r, 0.4], [form.r, view.profile.height]]) : this.profil!;
        const b = new Bobler(pr, { fro: o.id.length * 5 + this.el.size, maks: c.enkel ? 420 : 900, tett: ugjennomsiktig(view.profile.material) }); rot.add(b.object);
        if (ror) { rot.position.y = ror.view!.hoyde; rot.rotation.x = Math.PI; ror.object.add(rot); } else t.object.add(rot);
        this.el.set(o.id, (x = { b, rot, av: 0 }));
      }
      x.av = 0; const plate = o.storrelse === 'plate';
      const synlig = Math.max(mLs, 0.004); // en håndfull bobler vises også når strømmen er svak
      if (ror) { const R = ror.view!, full = volumeAt(R.profile.inner, 1e3), gass = Math.max(0, full - (ror.o.mix?.volume ?? full)); x.b.update(dt, { kilde: 'elektrode', rate: synlig, mm: 0.7, x: 0, z: 0, kildeR: 0.0036, y0: 0.003, y1: kroklengde(o) - (KROK.apning - KROK.fot) - 0.004, overflate: R.hoyde - heightAt(R.profile.inner, gass) * 0.01, sigma, n: 1.335 }); }
      else {
        const p = t.object.worldToLocal(_v.copy(q.object.position)); let px = p.x; if (form?.type === 'u') { const s = Math.sign(p.x) || 1; x.rot.position.x = s * form.a * 0.01; px = p.x - x.rot.position.x; }
        const niva = form?.type === 'u' ? w.niva(t.o) : view.flate.y; if (form?.type !== 'u') x.b.flate = (a, b) => view.flateVed(a, b);
        // En stiv stang lener seg mot kanten, og boblene slipper langs hele den våte delen av den.
        const kant = q.kant, stiv = o.state.sub === 'C' && o.storrelse !== 'plate' || ['spiker', 'galvanisert', 'blyant'].includes(o.storrelse ?? ''); _v.set(stiv && kant ? Math.max(0, kant.x - 0.004) / Math.max(0.02, kant.y) : 0, 0, 0).applyQuaternion(q.object.quaternion).applyQuaternion(_qi.copy(t.object.quaternion).invert()).multiplyScalar(Math.max(0, niva - p.y));
        const dx = _v.x, dz = _v.z, pz = p.z;
        if (o.type === 'vannplante') { t.object.worldToLocal(q.punkt('boble', _v)); x.b.update(dt, { kilde: 'elektrode', rate: mLs, mm: PLANTEBOBLE.mm, x: _v.x, z: _v.z, dx: 0, dz: 0, kildeR: 0.0005, y0: _v.y + 0.0002, y1: _v.y + 0.0006, overflate: niva, sigma, turbiditet: v.lag.at(-1)?.turbiditet ?? 0, n: 1.335 }); continue; }
        x.b.update(dt, { kilde: 'elektrode', rate: synlig, mm: 0.7, x: px, z: pz, dx, dz, kildeR: plate ? 0.012 : 0.0042, y0: p.y + 0.001, y1: niva, overflate: niva, sigma, turbiditet: v.lag.at(-1)?.turbiditet ?? 0, n: 1.335 });
      }
    }
    for (const [id, x] of this.el) if (x.av > 0) { if (x.b.antall > 0) x.b.update(dt, { rate: 0 }); else if (x.av > 3) { x.b.dispose(); x.rot.removeFromParent(); this.el.delete(id); } }
  }

  dispose() {
    for (const e of [this.bobler, this.damp, this.roeyk, this.syre, this.tung, this.skum, this.soyle, this.flamme, this.gnister, this.front, this.kule, this.sno, this.glod, this.termitt, this.virvel, this.alkali?.e, this.mg?.e, this.brann?.flis, this.brann?.lysf, this.brann?.bunsen] as (Effekt | undefined)[]) if (e) { e.object.removeFromParent(); e.dispose(); }
    for (const x of this.el.values()) { x.rot.removeFromParent(); x.b.dispose(); }
  }
}
/** Alkalimetallet har lyset i flammen sin. */
const Lyspool0 = <T extends { flamme: Turbulentflamme }>(e: T): T => { Lyspool.losne(e.flamme); return e; };
