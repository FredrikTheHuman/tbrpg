/** Det som skjer mens en handling pågår: helling, redskap som kommer inn fra siden, svinging, dråper og lyd. */
import { BoxGeometry, CylinderGeometry, DoubleSide, LatheGeometry, Mesh, MeshStandardMaterial, Quaternion, Vector2, Vector3, type Object3D } from 'three';
import type { Mixture } from '../../chem/mixture.ts';
import type { Form, RGB, Reagens, VesselVisual } from '../../chem/types.ts';
import { navnILab } from '../../chem/parse.ts';
import { substance } from '../../chem/registry.ts';
import { anker, utstyr } from '../../lab/catalog.ts';
import { reagentBottle } from '../../lab/profiles.ts';
import { mottaker } from '../../lab/transfer.ts';
import type { Activity, Pose } from '../../lab/types.ts';
import { Pulver, Straale } from '../effects/index.ts';
import { Saks } from '../effects/saks.ts';
import type { UtstyrInstans } from '../equipment.ts';
import { handkurve, omslag, rist, sving } from '../vessel/bevegelse.ts';
import { VesselView } from '../vessel/VesselView.ts';
import { klem, mykt, tilQ, tilV, type Ctx } from './felles.ts';
import type { Papirferd } from '../../lab/filterpapir.ts';
import { Papirferden } from './papir.ts';
import { fargeAv, stilk, Utlop, vedVeggen, type Farge } from './strommer.ts';
import { plateRpm, type Ting } from './ting.ts';

const Y = new Vector3(0, 1, 0), _a = new Vector3(), _b = new Vector3(), _q = new Quaternion();
const RUNDE = new Set<Form>(['trad', 'spiker', 'stang']);
const tallN = (x: number) => String(+x.toPrecision(3)).replace('.', ',');

/** Et redskap som bare finnes mens det brukes: reagensflaska, skjeen, dråpetelleren, pinsetten, lighteren. */
class Redskap {
  readonly object: Object3D; readonly view?: VesselView; readonly inst?: UtstyrInstans;
  /** Dit det kommer fra og går til, og arbeidsstillingen. */
  readonly ute = new Vector3(); readonly uteQ = new Quaternion(); readonly p = new Vector3(); readonly q = new Quaternion();
  private losMesh?: Mesh; ut = -1; brukt = true; state: Record<string, unknown> = {}; visuell: VesselVisual | null = null; private fraP = new Vector3(); private fraQ = new Quaternion();
  constructor(readonly c: Ctx, hva: VesselView | string | Mesh, storrelse?: string) {
    if (hva instanceof Mesh) this.object = this.losMesh = hva;
    else if (typeof hva === 'string') { this.inst = c.kat.make(hva, {}, { storrelse }); this.object = this.inst.object; } else { this.view = hva; this.object = hva.group; }
    c.scene.add(this.object); this.object.visible = false;
  }
  /** u = 0 utenfor bildet, 1 i arbeid. Dreiningen kommer litt etter flyttingen. */
  sett(u: number, loft = 0.05) {
    const s = handkurve(u), r = handkurve(klem((u - 0.35) / 0.65)); this.object.position.lerpVectors(this.ute, this.p, s); this.object.position.y += Math.sin(Math.PI * s) * loft; this.object.quaternion.slerpQuaternions(this.uteQ, this.q, r); this.object.visible = u > 0.001;
  }
  /** Går ut igjen av seg selv når handlingen er slutt. Sann når det er borte. */
  gaaUt(dt: number): boolean {
    if (this.ut < 0) { this.ut = 0; this.fraP.copy(this.object.position); this.fraQ.copy(this.object.quaternion); }
    this.ut += dt; const s = handkurve(this.ut / 0.75), r = handkurve(this.ut / 0.4); this.object.position.lerpVectors(this.fraP, this.ute, s); this.object.position.y += Math.sin(Math.PI * s) * 0.04; this.object.quaternion.slerpQuaternions(this.fraQ, this.uteQ, r); return this.ut > 0.75;
  }
  tegn(dt: number) { if (this.view) this.view.update(this.visuell, dt); else this.inst?.update(this.state, null, dt, { visuell: this.visuell, holdt: this.state.holdt as number | undefined }); }
  dispose() { this.object.removeFromParent(); this.losMesh?.traverse((o) => { if (o instanceof Mesh) { o.geometry.dispose(); (o.material as MeshStandardMaterial).dispose(); } }); this.view?.dispose(); this.inst?.dispose(); }
}
interface Sak { r: Redskap; pulver?: Pulver; bit?: { m: Mesh; y: number; v: number }; mix?: Mixture; fast?: VesselVisual; farge: Farge; side: Vector3; start: number; rotar: number }

export class Handlinger {
  private papir = new Map<number, Papirferden>(); private utlop = new Map<string, Utlop>(); private saker = new Map<number, Sak>(); private slutt: Sak[] = []; private drypp = new Map<string, number>(); private drypptid = new Map<string, number>();
  private sving = new Map<string, { p: Vector3; q: Quaternion; t: number; uid: number; s: number }>();
  constructor(readonly c: Ctx) {}

  private strom(k: string) { let u = this.utlop.get(k); if (!u) this.utlop.set(k, (u = new Utlop(this.c, k))); return u; }
  /** Vannrett retning mot høyre i bildet, og et punkt utenfor kanten av det. */
  private hoyre(ut: Vector3) { return ut.setFromMatrixColumn(this.c.kamera.matrixWorld, 0).setY(0).normalize(); }
  private utenfor(m: Vector3, side: Vector3, ut: Vector3) {
    const k = this.c.kamera, d = k.position.distanceTo(m), halv = d * Math.tan((k.fov * Math.PI) / 360) * Math.min(1.8, k.aspect);
    return ut.copy(m).addScaledVector(side, klem(halv + 0.14, 0.24, 0.75)).add(_b.set(0, 0.1, 0)).addScaledVector(_b.set(k.position.x - m.x, 0, k.position.z - m.z).normalize(), 0.06);
  }

  /** Før tingene plasseres: glass som svinges eller ristes i hånda. */
  forst(dt: number) {
    const w = this.c.world, aktive = new Set<string>();
    for (const a of w.activities) {
      const x = a.action, id = x.a === 'rist' ? x.id : x.a === 'titrer' ? (a.data.kolbe as string) : null; if (!id) continue; const t = this.c.ting.get(id); if (!t?.view || (t.o.type === 'skilletrakt' && w.rt(id).holdt && w.barn(id, 'munn').length)) continue; // med propp snus skilletrakten på hodet, og den ferden kommer fra verden
      if (x.a === 'titrer' && (plateRpm(t) > 0 || a.data.fase === 'venter')) continue;
      aktive.add(id); let s = this.sving.get(id); if (!s || s.uid !== a.uid) this.sving.set(id, (s = { p: t.fjaer.p.clone(), q: t.fjaer.q.clone(), t: s?.t ?? 0, uid: a.uid, s: s?.s ?? 0 }));
      if (x.a === 'titrer') { const P = w.worldPose(id), f = 1 - Math.exp(-dt * 9); s.p.lerp(tilV(P.pos, _a), f); s.q.slerp(tilQ(P, _q), f); } // kolben kan være på vei bort under byretta når titreringen begynner
      s.t += dt; const ror = utstyr(t.o.type).tags.includes('reagensrør'), rister = x.a === 'rist', maal = rister ? omslag(a.t, Math.max(a.varighet, a.t), 0.45, 0.5) : 0.6; s.s += (maal - s.s) * Math.min(1, dt * 6);
      const h = ror ? rist(s.t, s.s) : sving(s.t, s.s, rister ? 2.05 : 1.7, rister ? 0.011 : 0.0055), loft = rister ? (t.o.parent ? 0.06 : 0.022) * omslag(a.t, Math.max(a.varighet, a.t), 0.35, 0.35) : 0;
      const st = (t.styrt ??= { p: new Vector3(), q: new Quaternion(), wp: 60, wq: 60 }); st.p.copy(s.p).add(_a.set(h.dx, h.dy + loft, h.dz)); st.q.setFromAxisAngle(_a.set(1, 0, 0), h.rx).multiply(_q.setFromAxisAngle(_b.set(0, 0, 1), h.rz)).multiply(s.q);
      const spor = w.rt(id); if (rister && spor.holdt) spor.holdt = { ...spor.holdt, pos: [st.p.x, st.p.y, st.p.z] };
    }
    for (const id of this.sving.keys()) if (!aktive.has(id)) { this.sving.delete(id); const t = this.c.ting.get(id); if (t) t.styrt = null; }
  }

  /** Etter at tingene er plassert og innholdet er oppdatert. */
  oppdater(dt: number) {
    const w = this.c.world; for (const u of this.utlop.values()) u.brukt = false; for (const s of this.saker.values()) s.r.brukt = false;
    for (const l of this.lant.values()) l.brukt = false; for (const l of this.sprut.values()) l.brukt = false;
    for (const a of w.activities) {
      const x = a.action; if (a.data.redskap) this.redskap(a, dt);
      if (a.data.papir) { let p = this.papir.get(a.uid); if (!p) { this.papir.set(a.uid, (p = new Papirferden())); this.c.scene.add(p.mesh); } p.sett(a.data.papir as Papirferd); }
      switch (x.a) {
        case 'skyll': this.skyll(a, dt); break;
        case 'plasser': if (a.data.helle) this.fyllRor(a, dt); break;
        case 'hell': case 'filtrer': this.hell(a, dt); break;
        case 'tilsett': this.tilsett(a, dt); break;
        case 'pipetter': this.pipetter(a, dt); break;
        case 'rør': this.ror(a, dt); break;
        case 'tenn': this.tennmed(a, dt); break;
        case 'slukk': if (a.data.lokk !== undefined) this.slukkelokk(a, dt); break;
      }
    }
    for (const [k, p] of this.papir) if (!w.activities.some((a) => a.uid === k)) { p.dispose(); this.papir.delete(k); }
    this.kraner(dt);
    for (const [k, l] of this.lant) if (!l.brukt) { const borte = l.r.gaaUt(dt); l.r.tegn(dt); if (borte) { l.r.dispose(); this.lant.delete(k); } }
    for (const [k, l] of this.sprut) if (!l.brukt) { l.s.update(dt, { rate: 0 }); if (!l.s.object.visible) { l.s.object.removeFromParent(); l.s.dispose(); this.sprut.delete(k); } }
    for (const [k, u] of this.utlop) if (!u.brukt) { u.toem(dt); if (u.ferdig) { u.dispose(); this.utlop.delete(k); } }
    for (const [k, s] of this.saker) if (!s.r.brukt) { this.saker.delete(k); this.slutt.push(s); }
    this.slutt = this.slutt.filter((s) => { const borte = s.r.gaaUt(dt); this.bifall(s, dt); s.pulver?.update(dt, { rate: 0 }); s.r.tegn(dt); if (borte) { s.r.dispose(); if (s.pulver) { s.pulver.object.removeFromParent(); s.pulver.dispose(); } } return !borte; });
  }

  /** Redskap verden har bestemt stillingen til: sprøyteflaske, papir, tusj, lokk. Verden sier hvor langt det er kommet inn, og her finnes stedet det kommer fra. */
  private redskap(a: Activity, dt: number) {
    for (const [type, d] of Object.entries(a.data.redskap as Record<string, { p: Pose; s: number; state: Record<string, unknown>; visuell?: VesselVisual }>)) {
      const k = `${a.uid}|${type}`; let l = this.lant.get(k); tilV(d.p.pos, _a); tilQ(d.p, _q);
      if (!l) {
        const saks = type === 'saks' ? new Saks() : null, r = new Redskap(this.c, saks?.mesh ?? type, d.state.storrelse as string | undefined), side = this.hoyre(new Vector3()); if (type === 'propp' || type === 'glassplate' || type === 'torkepapir') side.multiplyScalar(0.9); if (saks) side.negate(); this.lant.set(k, (l = { r, brukt: true, saks })); this.utenfor(_a.clone(), side, r.ute); r.uteQ.copy(_q);
        if (type === 'sproyteflaske') { const m = this.c.world.nyMix(); m.add({ sub: 'H2O', mL: 330 }); r.visuell = m.visual(6); }
      }
      l.brukt = true; l.saks?.sett(d.state.apen as number); const r = l.r; r.p.copy(_a); r.q.copy(_q); r.state = d.state; if (d.visuell) r.visuell = d.visuell; r.sett(d.s, 0.03); r.object.updateMatrixWorld(true); r.tegn(dt);
    }
  }
  /** Et stållokk med knott som legges over åpningen, så flammen ikke får ny luft. */
  private slukkelokk(a: Activity, dt: number) {
    const t = this.c.ting.get((a.action as { id: string }).id); if (!t) return; const k = `${a.uid}|lokk`; let l = this.lant.get(k); const p = t.munning(_a).clone();
    if (!l) {
      const R = t.randR * 1.1 + 0.002, P = ([[0, 0.0032], [R * 0.86, 0.0024], [R * 0.93, 0.001], [R, 0.0004], [R, 0.0012], [R * 0.93, 0.0019], [R * 0.86, 0.0034], [0.0052, 0.0042], [0.0042, 0.006], [0.0042, 0.011], [0.0078, 0.0135], [0.0082, 0.0175], [0.006, 0.0195], [0, 0.02]] as const).map(([x, y]) => new Vector2(x, y));
      const m = new Mesh(new LatheGeometry(P, 64), new MeshStandardMaterial({ color: 0xb9bdc0, metalness: 1, roughness: 0.32, side: DoubleSide })); m.castShadow = m.receiveShadow = true; m.raycast = () => {};
      const r = new Redskap(this.c, m); this.lant.set(k, (l = { r, brukt: true })); this.utenfor(p.clone(), this.hoyre(new Vector3()), r.ute); r.uteQ.setFromAxisAngle(_b.set(0, 0, 1), -0.35);
    }
    l.brukt = true; l.r.p.copy(p); l.r.q.identity(); l.r.sett(a.data.lokk as number, 0.09); l.r.object.updateMatrixWorld(true); l.r.tegn(dt);
  }
  private lant = new Map<string, { r: Redskap; brukt: boolean; saks?: Saks | null }>(); private sprut = new Map<number, { s: Straale; brukt: boolean }>();

  /** Strålen fra sprøyteflaska mot det som skylles, og vannet som renner av nederst og ned i glasset under. */
  private skyll(a: Activity, dt: number) {
    const d = a.data; if (!d.treff || !d.sprut) return; const mLs = d.mLs as number, vann: Farge = { sigma: [0.004, 0.0012, 0.0006], turbiditet: 0, farge: [1, 1, 1] };
    let j = this.sprut.get(a.uid); if (!j) { j = { s: new Straale(), brukt: true }; this.c.scene.add(j.s.object); this.sprut.set(a.uid, j); } j.brukt = true;
    const [fx, fy, fz] = d.sprut as number[], [tx, ty, tz] = d.treff as number[]; j.s.utlop(mLs * 0.6, dt); j.s.update(dt, { rate: mLs * 0.6, fraX: fx, fraY: fy, fraZ: fz, tilX: tx, tilY: ty, tilZ: tz, visk: 1, sigma: vann.sigma, turbiditet: 0, spredfarge: [0.9, 0.9, 0.9] });
    const kar = d.over ? this.c.ting.get(d.over as string) : null; if (!kar) return; const u = this.strom(`skyll${a.uid}`); u.kast.set(0, 0, 0); const p = tilV(d.nede as [number, number, number], _a).clone(); u.oppdater(dt, p, kar, mLs, vann, null);
    if (d.fase === 'drypp' && a.t - (this.drypptid.get(`s${a.uid}`) ?? 0) > 0.22) { this.drypptid.set(`s${a.uid}`, a.t); u.slipp(p); }
    if (mLs > 0) this.c.lyd.sett('helling', `sprut${a.uid}`, 0.16, { pan: this.c.pan(p) });
  }

  /** Røret som skal samle gass, fylles fra et begerglass med væske fra karet. */
  private fyllRor(a: Activity, dt: number) {
    const d = a.data, h = d.helle as { u: number; mLs: number; mL: number }, ror = this.c.ting.get((a.action as { id: string }).id), kar = this.c.ting.get(d.kar as string); if (!ror || !kar?.o.mix) return;
    const s = this.sak(a, () => { const stor = h.mL > 60, mix = kar.o.mix!.clone(); mix.takeVolume(Math.max(0, mix.volume - Math.max(8, h.mL * 1.12))); const r = new Redskap(this.c, new VesselView(utstyr('begerglass').profil!(stor ? '250' : '50'), { nokkel: `begerglass/${stor ? '250' : '50'}` })); r.visuell = mix.visual(stor ? 6 : 3.5); return { r, mix, farge: fargeAv(this.c, kar.id, false) }; });
    if (!s) return; const r = s.r, v = r.view!, side = s.side, lag = r.visuell?.lag[0], P = v.profile, R = (P.inner.at(-1)![0] + 0.05) * 0.01, V = Math.max(0.05, h.mL * 1.06 + 0.4), apning = ror.munning(new Vector3()); if (lag) lag.volume = V;
    // Glasset må vippes mer etter hvert som det blir tomt.
    const full = klem(V / Math.PI / (R * 100 - 0.05) ** 2 / P.height), vil = h.mLs > 0 ? Math.max(0.6, 1.5 - 1.25 * full) : 0.35; s.rotar += (vil - s.rotar) * Math.min(1, dt * 6);
    r.uteQ.identity(); if (P.spout) r.uteQ.setFromUnitVectors(_a.set(1, 0, 0), _b.copy(side).negate()); _b.crossVectors(Y, side).negate(); r.q.setFromAxisAngle(_b, s.rotar).multiply(r.uteQ);
    const kant = apning.addScaledVector(side, ror.randR * 0.35), lokal = side.clone().multiplyScalar(-R - (P.spout?.out ?? 0) * 0.01).applyQuaternion(_q.copy(r.uteQ).invert()).setY(v.hoyde); kant.y += 0.012; r.p.copy(kant).sub(_b.copy(lokal).applyQuaternion(r.q)); this.utenfor(ror.munning(_b).clone(), side, r.ute);
    r.sett(h.u); r.object.updateMatrixWorld(true); r.tegn(dt); const u = this.strom(`fyll${a.uid}`); u.kast.copy(side).negate(); u.oppdater(dt, r.object.localToWorld(_a.copy(lokal)), ror, h.mLs, s.farge, null, lag?.visk);
  }

  private hell(a: Activity, dt: number) {
    const x = a.action as { fra: string; til?: string; trakt?: string }, fra = this.c.ting.get(x.fra), til = this.c.ting.get((x.til ?? x.trakt)!); const spyler = fra?.o.type === 'sproyteflaske'; if (!fra || !til || (!fra.view && !spyler) || fra.o.state.kran !== undefined) return;
    const u = this.strom(`hell${a.uid}`), d = a.data, tut = spyler ? fra.punkt('spiss', _a) : fra.tippunkt(_a), w = this.c.world, P = w.worldPose(fra.id), vil = Math.acos(klem(P.opp[1], -1, 1)), klar = spyler || fra.helning > Math.min(vil - 0.16, 1.35);
    u.kast.copy(tut).sub(fra.object.localToWorld(_b.set(0, fra.view?.hoyde ?? 0.17, 0))).setY(0).normalize();
    u.langs = d.stav ? tilV(d.stav as [number, number, number], new Vector3()) : null;
    const lag = w.visuell(fra.id).lag.at(-1); // fargen huskes når glasset er tomt
    u.oppdater(dt, tut, til, d.fast ? 0 : d.fase === 'hell' && klar ? d.mLs : 0, d.sigma ? { sigma: d.sigma, turbiditet: d.turbiditet ?? 0, farge: d.farge, spredfarge: lag?.spredfarge } : { sigma: [0, 0, 0], turbiditet: 0, farge: [1, 1, 1] }, fra.o.mix && fra.o.mix.volume > 0.02 ? fra.o.mix : null, lag?.visk);
  }

  /** Byretter, skilletrakter, trakter og kjølere: det som renner ut nederst. */
  private kraner(dt: number) {
    const w = this.c.world;
    for (const t of this.c.ting.values()) {
      const o = t.o; if (o.state.kran === undefined && !utstyr(o.type).tags.includes('trakt') && o.type !== 'liebigkjoler') continue;
      const r = w.rt(o.id), n = r.drypp, sist = this.drypp.get(o.id) ?? n, rate = r.strom >= (this.utlop.get(`kran${o.id}`)?.langs ? 0.12 : 0.35) ? r.strom : 0; this.drypp.set(o.id, n); this.drypptid.set(o.id, (this.drypptid.get(o.id) ?? 9) + dt);
      if (rate <= 0 && n <= sist && !this.utlop.has(`kran${o.id}`)) continue;
      const m = mottaker(w, o), til = m ? this.c.ting.get(m.id) ?? null : null, u = this.strom(`kran${o.id}`), p = stilk(t, _a); u.kast.set(0, 0, 0); u.langs = o.type === 'trakt' && vedVeggen(p, til) ? 'vegg' : null; // langs glasset renner også litt væske i ett, og drypper ikke fritt
      // Mange dråper i samme bilde (tidsraffing) blir et par synlige.
      if (n > sist && this.drypptid.get(o.id)! > 0.05) { for (let i = 0; i < Math.min(2, n - sist); i++) u.slipp(p); this.drypptid.set(o.id, 0); this.c.lyd.spill('drypp', { styrke: 0.25, pan: this.c.pan(p) }); }
      const kilde = o.mix && o.mix.volume > 0.01 ? o.mix : null; if (rate > 0 || u.brukt === false) u.oppdater(dt, p, til, rate, fargeAv(this.c, o.id, false), kilde);
    }
  }

  private sak(a: Activity, lag: () => Omit<Sak, 'side' | 'start' | 'rotar'> | null): Sak | null {
    let s = this.saker.get(a.uid); if (s) { s.r.brukt = true; return s; }
    const n = lag(); if (!n) return null; s = { ...n, side: this.hoyre(new Vector3()), start: a.t, rotar: 0 }; this.saker.set(a.uid, s); return s;
  }

  private tilsett(a: Activity, dt: number) {
    const x = a.action as { til: string; hva: Reagens }, til = this.c.ting.get(x.til), d = a.data; if (!til || !d.metode) return; const mL = d.mL as number, metode = d.metode as string, vaat = mL > 1e-6;
    const s = this.sak(a, () => {
      let mix: Mixture | undefined; const hva = { ...x.hva }, flaske = vaat && metode === 'hell', V = mL > 140 ? 500 : mL > 50 ? 250 : 100;
      try { mix = this.c.world.nyMix(); if (vaat) { const n = flaske ? Math.max(V * 0.62, Math.min(V, mL * 1.15)) : metode === 'dråpeteller' ? 1.4 : Math.max(1, mL); for (const k of ['g', 'mol', 'drops'] as const) delete hva[k]; mix.add({ ...hva, mL: n }); } else mix.add(hva); } catch { mix = undefined; }
      const vis = mix?.visual(flaske ? 8 : 1), topp = vis?.lag.at(-1), farge: Farge = { sigma: (topp?.sigma ?? d.sigma ?? [0.004, 0.001, 0.0005]) as RGB, turbiditet: topp?.turbiditet ?? 0, farge: d.farge, spredfarge: topp?.spredfarge };
      let r: Redskap;
      if (flaske) { const M = hva.M, st = substance.get(hva.sub), n0 = st ? navnILab(st, M !== undefined) : (d.navn as string), navn = `${n0.charAt(0).toUpperCase()}${n0.slice(1)}${M !== undefined ? ` ${tallN(M)} mol/L` : hva.pst !== undefined ? ` ${tallN(hva.pst)} %` : ''}`; r = new Redskap(this.c, new VesselView(reagentBottle(V), { etikett: navn })); r.view!.setKork(false); }
      else if (!vaat && !vis?.faste.length) return null;
      else r = new Redskap(this.c, vaat ? (metode !== 'pipette' ? 'drapeteller' : mL <= 5 ? 'pipette_liten' : 'pipette') : metode === 'pinsett' ? 'pinsett' : 'spatel', mL <= 1 ? '1' : mL <= 5 ? '5' : mL <= 10 ? '10' : '25');
      r.visuell = vis ?? null; let pulver: Pulver | undefined; const f = vis?.faste[0];
      if (!vaat && metode !== 'pinsett' && f) { pulver = new Pulver(1600); this.c.scene.add(pulver.object); Object.assign(pulver.p, { farge: f.farge, metallisk: f.metallisk, mm: f.form === 'krystaller' || f.form === 'granulat' ? 0.7 : 0.32 }); }
      return { r, mix, fast: vis, farge, pulver };
    });
    if (!s) return; const r = s.r, INN = 0.62, apning = til.munning(_a).clone(), side = s.side;
    if (r.view) { // flaska vippes over kanten
      const v = r.view, p = v.profile, H = v.hoyde, R = (p.inner.at(-1)![0] + 0.05) * 0.01, rent = klem(d.overfort / Math.max(mL, 1e-6)), vinkel = d.fase === 'hell' ? 1.48 + 0.3 * rent : d.fase === 'inn' ? 1.25 : 1.1;
      s.rotar += (vinkel - s.rotar) * (s.rotar ? Math.min(1, dt * 7) : 1); const k = this.c.kamera.position; // etiketten vender mot kameraet hele veien
      r.uteQ.setFromAxisAngle(Y, Math.atan2(k.x - apning.x, k.z - apning.z)); _b.crossVectors(Y, side).negate(); r.q.setFromAxisAngle(_b, s.rotar).multiply(r.uteQ);
      const kant = apning.addScaledVector(side, Math.min(til.randR * 0.35, 0.014)), lokal = side.clone().multiplyScalar(-R).applyQuaternion(_q.copy(r.uteQ).invert()).setY(H); kant.y += 0.014; r.p.copy(kant).sub(_b.copy(lokal).applyQuaternion(r.q));
      this.utenfor(til.munning(_b).clone(), side, r.ute); r.ute.y -= H * 0.5;
      const f = r.visuell; if (f?.lag.length) { const V0 = s.mix!.volume; f.lag[0].volume = V0 - (d.overfort ?? 0) * (V0 / Math.max(V0, mL * 1.15)); }
      r.sett(klem((a.t - s.start) / INN)); r.object.updateMatrixWorld(true); r.tegn(dt);
      const tut = r.object.localToWorld(_a.copy(lokal)), u = this.strom(`tilsett${a.uid}`); u.kast.copy(side).negate(); u.oppdater(dt, tut, til, d.fase === 'hell' ? d.mLs : 0, s.farge, s.mix ?? null, f?.lag[0]?.visk); return;
    }
    // Redskap med spissen i origo og grepet oppover
    const skje = !!s.pulver, helle = skje ? mykt(0.55, 0.85, a.t) : 0; r.p.copy(apning).add(_b.set(0, skje ? 0.026 : vaat ? 0.003 : 0.012, 0)).addScaledVector(side, skje ? Math.min(0.012, til.randR * 0.5) : 0);
    const ned = d.metode === 'pinsett' ? 0.75 : vaat ? 0.12 : 1.35 - 0.95 * helle; _b.copy(side).multiplyScalar(Math.sin(ned)).addScaledVector(Y, Math.cos(ned)).normalize(); r.q.setFromUnitVectors(Y, _b);
    _b.copy(side).multiplyScalar(Math.sin(skje ? 1.35 : 0.8)).addScaledVector(Y, Math.cos(skje ? 1.35 : 0.8)); r.uteQ.setFromUnitVectors(Y, _b.normalize()); this.utenfor(apning, side, r.ute);
    r.sett(klem((a.t - s.start) / INN), 0.03); r.object.updateMatrixWorld(true);
    if (vaat) { if (r.visuell?.lag[0]) r.visuell.lag[0].volume = Math.max(0.05, s.mix!.volume - d.overfort); } else if (r.visuell && s.fast) { const p = klem(d.overfort ?? 0); r.visuell = p >= 0.999 || s.bit ? { ...s.fast, faste: [] } : { ...s.fast, faste: s.fast.faste.map((f) => ({ ...f, gram: f.gram * (1 - p), volum: f.volum * (1 - p) })) }; }
    if (vaat) { const u = this.strom(`tilsett${a.uid}`), n = d.drypp ?? 0, sist = this.drypp.get(`t${a.uid}`) ?? 0; if (n > sist) { u.slipp(r.object.localToWorld(_a.set(0, 0, 0)), mL / Math.max(1, Math.round(mL / 0.05))); this.drypp.set(`t${a.uid}`, n); } u.kast.set(0, 0, 0); u.oppdater(dt, r.object.localToWorld(_a.set(0, 0, 0)), til, metode === 'dråpeteller' ? 0 : d.fase === 'hell' ? d.mLs : 0, s.farge, s.mix ?? null); }
    if (s.pulver) {
      const g = s.fast!.faste.reduce((q, f) => q + f.gram, 0), T = Math.max(0.3, a.varighet - 1.1), ut = r.object.localToWorld(_a.set(0, 0, 0)), v = til.view, y0 = til.object.position.y, tom = v ? v.flate.y <= v.profile.inner[0][1] * 0.01 + 0.0008 : true;
      s.pulver.vedTreff = (px, pz) => v?.treff(_b.set(px, y0 + v.flate.y, pz), 0.01, 0.6);
      s.pulver.update(dt, { rate: d.fase === 'hell' ? g / T : 0, x: ut.x, y: ut.y, z: ut.z, bredde: Math.min(0.006, til.randR * 0.4), bunnY: y0 + (v ? v.profile.inner[0][1] * 0.01 + 0.002 : til.hoyde * 0.4), vaeskeY: tom || !v ? -1 : y0 + v.flate.y, loeses: tom ? 0 : 0.6 }); if (d.fase === 'hell' && Math.random() < dt * 6) this.c.lyd.spill('pulver', { styrke: 0.12, pan: this.c.pan(ut) });
    }
    if (metode === 'pinsett' && !s.bit && a.t > 0.66 && s.fast?.faste[0]) s.bit = this.lagBit(s, r.object.localToWorld(_a.set(0, 0, 0)), til);
    this.bifall(s, dt); r.tegn(dt);
  }
  private lagBit(s: Sak, p: Vector3, til: Ting) {
    const f = s.fast!.faste[0], V = Math.max(0.004, f.volum), rund = RUNDE.has(f.form as Form), L = rund || f.form === 'strimmel' || f.form === 'band' ? 0.03 : Math.cbrt(V) * 0.011, tv = Math.sqrt((V * 1e-6) / L);
    const m = new Mesh(rund ? new CylinderGeometry(tv * 0.56, tv * 0.56, L, 10) : new BoxGeometry(L === 0.03 ? Math.min(0.008, tv * 3) : L, L, L === 0.03 ? tv * 0.4 : L * 0.8), new MeshStandardMaterial({ metalness: f.metallisk ? 1 : 0, roughness: f.metallisk ? 0.35 : 0.8 }));
    (m.material as MeshStandardMaterial).color.setRGB(...f.farge); m.castShadow = true; m.position.copy(p); m.rotation.set(0.3, 0.5, 0.15); this.c.scene.add(m); const v = til.view; return { m, v: 0, y: til.object.position.y + (v ? Math.max(v.flate.y, v.profile.inner[0][1] * 0.01) : til.hoyde * 0.5) };
  }
  private bifall(s: Sak, dt: number) { const b = s.bit; if (!b || !b.m.parent) return; b.v += 9.81 * dt; b.m.position.y -= b.v * dt; b.m.rotation.x += dt * 5; if (b.m.position.y < b.y) { b.m.removeFromParent(); b.m.geometry.dispose(); (b.m.material as MeshStandardMaterial).dispose(); } }

  private pipetter(a: Activity, dt: number) {
    const x = a.action as { fra: string; til: string; mL: number }, fra = this.c.ting.get(x.fra), til = this.c.ting.get(x.til), d = a.data; if (!fra || !til) return; const papir = !til.view, farge: Farge = { sigma: d.sigma ?? [0, 0, 0], turbiditet: d.turbiditet ?? 0, farge: d.farge };
    const vis = (mL: number): VesselVisual | null => { const v = this.c.world.visuell(fra.id); return mL > 0.001 && v.lag.length ? { ...v, lag: [{ ...v.lag.at(-1)!, volume: mL }], faste: [], bobler: { rate: 0, kilde: 'bulk', mm: 1 }, skum: { mL: 0, farge: [1, 1, 1] }, roeyk: null, flamme: null, gnister: 0, lysglimt: null } : null; };
    let spiss: Vector3; const eget = d.verktoy ? this.c.ting.get(d.verktoy) : undefined;
    if (eget) { eget.innhold = vis(d.inne ?? 0) ?? 'tom'; spiss = eget.object.localToWorld(new Vector3()); if (a.ferdig || d.fase === 'ut') eget.innhold = null; }
    else {
      const s = this.sak(a, () => ({ r: new Redskap(this.c, x.mL < 1 || papir || d.draper ? 'drapeteller' : x.mL <= 5 ? 'pipette_liten' : 'pipette', x.mL <= 1 ? '1' : x.mL <= 5 ? '5' : x.mL <= 10 ? '10' : '25'), farge })); if (!s) return; const r = s.r, t = a.t, SUG = klem(x.mL / 8, 0.8, 4), t2 = 0.8 + SUG;
      const iFra = fra.object.localToWorld(new Vector3(0, fra.view ? Math.max(fra.view.profile.inner[0][1] * 0.01 + 0.004, fra.view.flate.y - 0.02) : 0.01, 0)), iTil = papir ? til.object.localToWorld(new Vector3(0, 0.02, 0.004)) : til.munning().add(_b.set(0, -Math.min(0.02, til.hoyde * 0.2), 0)), over = (v: Vector3, h: number) => v.clone().setY(h);
      r.q.set(0, 0, 0, 1); r.uteQ.set(0, 0, 0, 1); const topp = Math.max(fra.munning(_a).y, til.munning(_b).y) + 0.05; this.utenfor(iTil, s.side, r.ute); r.ute.y = topp + 0.05;
      if (papir) { r.p.copy(iTil); r.sett(klem(t / 0.7)); } else if (t < 0.8) { const h = over(iFra, topp); if (t < 0.5) { r.p.copy(h); r.sett(t / 0.5); } else { r.object.visible = true; r.object.position.lerpVectors(h, iFra, handkurve((t - 0.5) / 0.3)); } }
      else if (t < t2) r.object.position.copy(iFra); else if (t < t2 + 1) { const u = (t - t2) / 1, h1 = over(iFra, topp), h2 = over(iTil, topp); if (u < 0.3) r.object.position.lerpVectors(iFra, h1, handkurve(u / 0.3)); else if (u < 0.75) r.object.position.lerpVectors(h1, h2, handkurve((u - 0.3) / 0.45)); else r.object.position.lerpVectors(h2, iTil, handkurve((u - 0.75) / 0.25)); } else r.object.position.copy(iTil);
      r.visuell = vis(papir ? 0.8 : d.inne ?? 0); r.object.updateMatrixWorld(true); r.tegn(dt); spiss = r.object.localToWorld(new Vector3());
    }
    const u = this.strom(`pip${a.uid}`); if (papir) return; u.kast.set(0, 0, 0); u.oppdater(dt, spiss, til, d.fase === 'slipp' ? d.mLs : 0, farge, fra.o.mix && fra.o.mix.volume > 0.05 ? fra.o.mix : null);
  }

  private ror(a: Activity, dt: number) {
    const t = this.c.ting.get((a.action as { id: string }).id); if (!t) return; const st = a.data.morter ? 0.4 : 0.3; this.c.lyd.sett('rorer', t.id, st * omslag(a.t, a.varighet, 0.6, 0.5), { pan: this.c.pan(t.object.position) });
    if (a.data.verktoy || a.data.morter || !t.view) return; const s = this.sak(a, () => ({ r: new Redskap(this.c, 'glasstav'), farge: { sigma: [0, 0, 0], turbiditet: 0, farge: [1, 1, 1] } }))!, p = t.view.profile, f = a.t * 2 * Math.PI * 1.4, rb = (p.inner.find((q) => q[1] > p.height * 0.2)?.[0] ?? 1) * 0.0055;
    const bunn = t.object.localToWorld(new Vector3(Math.cos(f) * rb, (p.inner[0][1] + 0.4) * 0.01, Math.sin(f) * rb)), topp = t.object.localToWorld(_a.set(Math.cos(f) * 0.006 + 0.008, t.view.hoyde + 0.05, Math.sin(f) * 0.006 + 0.012));
    s.r.p.copy(bunn); s.r.q.setFromUnitVectors(Y, topp.sub(bunn).normalize()); s.r.uteQ.copy(s.r.q); s.r.ute.copy(bunn).addScaledVector(s.side, 0.16); s.r.ute.y += t.view.hoyde + 0.22;
    // Staven går opp over kanten før den går ned i glasset.
    const u = klem(a.t / 0.6), h = bunn.clone().setY(t.object.position.y + t.view.hoyde + 0.03); if (u < 0.6) { s.r.p.copy(h); s.r.sett(u / 0.6, 0); } else { s.r.object.visible = true; s.r.object.quaternion.copy(s.r.q); s.r.object.position.lerpVectors(h, bunn, handkurve((u - 0.6) / 0.4)); } s.r.ute.copy(h).addScaledVector(s.side, 0.12).add(_b.set(0, 0.16, 0)); s.r.tegn(dt);
  }

  /** Lighteren tenner brennere, lys og det som skal brenne i en skål. */
  private tennmed(a: Activity, dt: number) {
    const t = this.c.ting.get((a.action as { id: string }).id); if (!t || t.o.type === 'lighter' || t.o.type === 'uvlampe') return; const s = this.sak(a, () => ({ r: new Redskap(this.c, 'lighter'), farge: { sigma: [0, 0, 0], turbiditet: 0, farge: [1, 1, 1] } }))!, r = s.r;
    const m = t.o.state.tent !== undefined ? t.punkt('flamme', new Vector3()) : t.view ? t.object.localToWorld(new Vector3(0, Math.max(t.view.flate.y, 0.004) + 0.006, 0)) : t.munning(new Vector3()), fl = anker('lighter', 'flamme'), g = anker('lighter', 'grep');
    _a.set(g[0] - fl[0], g[1] - fl[1], g[2] - fl[2]).normalize(); _b.copy(s.side).multiplyScalar(0.85).addScaledVector(Y, 0.5).normalize(); r.q.setFromUnitVectors(_a, _b); r.uteQ.copy(r.q); r.p.copy(m).add(_a.set(0.003, 0.004, 0)).sub(_a.set(...fl).applyQuaternion(r.q)); this.utenfor(m, s.side, r.ute);
    r.sett(klem(a.t / 0.42), 0.02); r.state = { tent: a.t > 0.38 }; r.tegn(dt);
  }
  dispose() { for (const u of this.utlop.values()) u.dispose(); for (const s of [...this.saker.values(), ...this.slutt]) s.r.dispose(); for (const l of this.lant.values()) l.r.dispose(); for (const l of this.sprut.values()) l.s.dispose(); }
}
