/** Ett objekt på benken: glasset eller modellen, og hvor det står akkurat nå på skjermen. */
import { Quaternion, Vector3, type Mesh, type Object3D } from 'three';
import type { VesselVisual } from '../../chem/types.ts';
import { anker, erFingerklemme, FOTPLATE, hoydeAv, modellAv, profilAv, rRand, utstyr } from '../../lab/catalog.ts';
import { profileRadius } from '../../lab/profiles.ts';
import { griperKjoler } from '../../lab/stotte.ts';
import type { Avlesning, LabObject, Pose } from '../../lab/types.ts';
import type { Kontekst, UtstyrInstans } from '../equipment.ts';
import { kapillarprove } from '../equipment-ekstra.ts';
import { VesselView } from '../vessel/VesselView.ts';
import { Kareffekter } from './effekter.ts';
import { Fjaer, tilQ, tilV, type Ctx } from './felles.ts';
import { Flak } from './flak.ts';
import { Papirark } from './papir.ts';
import { Sprekk } from '../vessel/sprekk.ts';
import { Rim } from './rim.ts';
import { medSmelte } from './smelte.ts';
import { Tusjstreker } from './streker.ts';

const _p = new Vector3(), _q = new Quaternion(), _i = new Quaternion(), _p2 = new Vector3(), _q2 = new Quaternion(), SNU = new Quaternion(0, 1, 0, 0);
/** Ytre diameter på kappa rundt kjøleren, m. */
const KAPPE = 0.0292;

export class Ting {
  readonly object: Object3D;
  readonly view: VesselView | null = null;
  readonly inst: UtstyrInstans | null = null;
  readonly fjaer = new Fjaer();
  /** Stilling scenen selv bestemmer: ting som dras, og glass som svinges i hånda. */
  styrt: { p: Vector3; q: Quaternion; wp?: number; wq?: number } | null = null;
  /** Satt med baksiden fram: brenneren, når krana slangen går til, står til høyre. Lufthullene er like på begge sider. */
  snudd = false;
  /** Hentes fram fra lufta over benken første gang. */
  ny = true;
  private forrige: Pose | null = null; private merkelapp: string | undefined; private rolig = 0; private bilde = -1;
  private flak = new Flak();
  /** Innholdet slik det skal tegnes: smeltet salt som væske, og blad som har vokst sakte, som krystaller. */
  syn(): VesselVisual { const w = this.c.world; return this.flak.syn(medSmelte(w.visuell(this.o.id)), w.t); }
  /** Skjuler deler av innholdet som en egen effekt tegner (metallbiten som farer rundt på vannet). */
  filter: ((v: VesselVisual) => VesselVisual) | null = null;
  /** Nylonet ligger som en hinne mellom væskene og tegnes av scene/trad.ts. */
  hinne = false;
  /** Erstatter innholdet verden har, for pipetta mens den er i bruk. */
  innhold: VesselVisual | 'tom' | null = null;
  /** Lokket på en beholder som har egen modell til det. */
  private lokk: UtstyrInstans | null = null;
  /** Filterpapir som ligger på et urglass. */
  private papir: Papirark | null = null; private sprekk: Sprekk | null = null; private streker: Tusjstreker | null = null; private rim: Rim | null = null;
  /** Innholdet slik det sist ble tegnet. */
  vist: VesselVisual | null = null;
  /** Siste avlesning, til sakte film. */
  lest: Avlesning | null = null;
  /** Skårene som ligger igjen når glasset er knust. */
  skaar: Mesh | null = null;
  readonly modell: string;
  readonly fx: Kareffekter;

  constructor(readonly c: Ctx, public o: LabObject) {
    const d = utstyr(o.type), p = profilAv(o); this.modell = modellAv(o);
    if (p) {
      this.view = new VesselView(p, { nokkel: `${o.type}/${o.storrelse ?? ''}` }); this.object = this.view.group; this.view.mesh.userData.id = o.id;
      if (d.lokkmodell) { this.lokk = c.kat.make(d.lokkmodell, o.state); this.lokk.object.position.y = this.view.hoyde; this.lokk.settKontakt(0); this.object.add(this.lokk.object); }
    } else { this.inst = c.kat.make(this.modell, o.state, { storrelse: o.storrelse, visuell: o.mix ? c.world.visuell(o.id) : null }); this.object = this.inst.object; }
    this.object.userData.id = o.id; c.scene.add(this.object); this.fx = new Kareffekter(this, c);
  }
  static nokkel(o: LabObject) { return `${o.type}|${o.storrelse ?? ''}`; }
  get id() { return this.o.id; }
  get hoyde() { return hoydeAv(this.o); }
  get radius() { const p = profilAv(this.o); return p ? Math.max(...p.outer.map((q) => q[0])) * 0.01 : utstyr(this.o.type).radius; }
  get randR() { const p = profilAv(this.o); return p ? rRand(p) : utstyr(this.o.type).radius; }

  /** Midt i åpningen, i verden. */
  munning(ut = new Vector3()) {
    if (this.view) return this.object.localToWorld(ut.set(0, this.view.hoyde, 0));
    return this.object.localToWorld(ut.set(...(utstyr(this.o.type).tags.includes('trakt') ? anker(this.modell, 'munn') : ([0, this.hoyde, 0] as [number, number, number]))));
  }
  /** Ankerpunkt i verden. */
  punkt(navn: string, ut = new Vector3()) { this.object.updateWorldMatrix(true, false); return this.object.localToWorld(ut.set(...anker(this.modell, navn))); }

  /** Der væsken renner ut når glasset er vippet: det laveste punktet på kanten. */
  tippunkt(ut = new Vector3()) {
    const v = this.view!, p = v.profile, d = _p.set(0, -1, 0).applyQuaternion(_i.copy(this.object.quaternion).invert()), n = Math.hypot(d.x, d.z) || 1, x = d.x / n, z = d.z / n;
    const r = p.inner[p.inner.length - 1][0] * 0.01 + (p.spout && x > 0.85 ? p.spout.out * 0.01 : 0.0008);
    return this.object.localToWorld(ut.set(x * r, p.height * 0.01, z * r));
  }
  /** Hvor mye glasset heller, rad. */
  get helning() { return Math.acos(Math.max(-1, Math.min(1, _p.set(0, 1, 0).applyQuaternion(this.object.quaternion).y))); }

  /** Flytter tingen mot der verden sier den er. Foreldrene tas først, så det som står i eller på noe, følger med det. */
  plasser(dt: number, bilde: number, straks: boolean) {
    if (this.bilde === bilde) return; this.bilde = bilde;
    const w = this.c.world, o = this.o, r = w.rt(o.id), P = w.worldPose(o.id), S = this.styrt, f = this.fjaer;
    const far = o.parent && this.c.ting.get(o.parent.id);
    if (far && !S) far.plasser(dt, bilde, straks); // først, for den bruker de samme hjelpevektorene
    tilV(P.pos, _p); tilQ(P, _q);
    if (far && !S) {
      if (!r.holdt && !r.anim) { // stilling i forhold til det den står i, lagt på der det er på skjermen
        const F = w.worldPose(far.id); _q2.copy(tilQ(F, _q2)).invert(); _p2.copy(_p).sub(tilV(F.pos, new Vector3())).applyQuaternion(_q2); _q2.multiply(_q);
        _p.copy(_p2).applyQuaternion(far.fjaer.q).add(far.fjaer.p); _q.copy(far.fjaer.q).multiply(_q2);
      }
    }
    if (o.type === 'saltbro' && o.state.fra) this.bro(_p, _q);
    if (S) { _p.copy(S.p); _q.copy(S.q); }
    if (this.snudd) _q.multiply(SNU);
    if (this.ny) {
      this.ny = false; f.settes(_p, _q); this.rolig = 9;
      if (!straks && !o.parent) f.p.y += 0.07, (this.rolig = 0);
    }
    const flyttet = !!S || !!r.holdt || !!r.anim || !this.forrige || Math.abs(P.pos[0] - this.forrige.pos[0]) + Math.abs(P.pos[1] - this.forrige.pos[1]) + Math.abs(P.pos[2] - this.forrige.pos[2]) > 1e-5;
    this.forrige = P;
    if (straks) { f.settes(_p, _q); this.rolig = 9; }
    else if (S) { f.mot(_p, _q, dt, S.wp ?? 22, S.wq ?? 14); this.rolig = 0; }
    else {
      if (flyttet && (r.holdt || r.anim || !far)) this.rolig = 0;
      if (this.rolig < 0.4) {
        // På vei opp løftes glasset før det vippes; på vei ned rettes det opp først.
        f.mot(_p, _q, dt, r.holdt ? 24 : 15, r.holdt ? 13 : 22);
        this.rolig = f.avvik(_p, _q) < 1e-4 ? this.rolig + dt + 0.05 : 0;
      } else f.settes(_p, _q);
    }
    this.object.position.copy(f.p); this.object.quaternion.copy(f.q); this.object.updateMatrixWorld(true);
  }
  /** Nettene som kan pekes på. */
  get pekbare(): Mesh[] { return this.skaar ? [this.skaar] : this.view ? [this.view.mesh] : this.inst!.pick; }
  get iRo() { return this.rolig >= 0.4 && !this.styrt; }

  /** Saltbroen står med ett bein i hvert glass. */
  private bro(p: Vector3, q: Quaternion) {
    const a = this.c.ting.get(this.o.state.fra), b = this.c.ting.get(this.o.state.til); if (!a?.view || !b?.view) return;
    const A = a.object.position, B = b.object.position, bunn = Math.max(A.y + a.view.profile.inner[0][1] * 0.01, B.y + b.view.profile.inner[0][1] * 0.01);
    const kant = Math.max(A.y + a.view.hoyde, B.y + b.view.hoyde); p.addVectors(A, B).multiplyScalar(0.5); p.y = Math.max(bunn + 0.008, kant - 0.078);
    q.setFromAxisAngle(_p2.set(0, 1, 0), Math.atan2(-(B.z - A.z), B.x - A.x));
  }

  /** Innhold, brytere, displayer og alt annet som følger tilstanden. */
  oppdater(dt: number, etiketter: boolean) {
    const w = this.c.world, o = this.o, s = o.state;
    if (this.view) {
      const lys = this.view.skygge?.mesh; if (lys && !!s.knust !== !this.object.visible) lys.visible = !s.knust; // skyggen og det brutte lyset på benken ligger utenfor glasset
      this.object.visible = !s.knust; if (s.knust) return;
      if (this.lokk) this.lokk.object.visible = !!s.lokk;
      if (s.papir && !this.papir) { this.papir = new Papirark(this.view.profile); this.object.add(this.papir.mesh); } else if (!s.papir && this.papir) { this.papir.dispose(); this.papir = null; }
      this.papir?.sett((o.mix?.volume ?? 0) > 0.05);
      if (s.sprukket && !this.sprekk) { this.sprekk = new Sprekk(this.view.profile); this.object.add(this.sprekk.mesh); } else if (!s.sprukket && this.sprekk) { this.sprekk.mesh.removeFromParent(); this.sprekk.dispose(); this.sprekk = null; }
      if (o.type === 'dryppbronn') { const tom = !o.mix || o.mix.isEmpty; this.view.mesh.visible = !tom; if (tom) return; } // brettet har brønnen fra før
      const v = this.view, e = etiketter && o.type !== 'urglass' ? o.etikett : undefined; let vis = this.syn(); if (this.filter) vis = this.filter(vis); if (this.hinne) vis = { ...vis, faste: vis.faste.filter((f) => !f.sub.startsWith('nylon')) };
      if (s.boydSpiker) vis = { ...vis, faste: vis.faste.map((f) => (f.form === 'spiker' ? { ...f, boyd: true } : f)) };
      if (e !== this.merkelapp) { this.merkelapp = e; v.setEtikett(e); }
      if (s.streker?.length || this.streker) { if (!this.streker) { this.streker = new Tusjstreker(v.profile); this.object.add(this.streker.mesh); } this.streker.sett(s.streker ?? []); }
      if (s.rim || this.rim) { if (!this.rim) { this.rim = new Rim(v.profile); this.object.add(this.rim.mesh); } const bad = o.parent?.slot === 'bad' ? w.objekt(o.parent.id) : undefined; this.rim.mesh.userData.bakGlass = !!bad; this.rim.sett(s.rim ?? 0, w.niva(o), bad ? w.worldPose(bad.id).pos[1] + w.niva(bad) - w.worldPose(o.id).pos[1] : 0); }
      if (s.kran !== undefined) v.setKran(Math.max(s.kran, s.lufting ?? 0)); if (s.kork !== undefined) v.setKork(!!s.kork); if (s.lokk !== undefined) v.setLokk(!!s.lokk); if (o.type === 'gassproyte') v.setStempel(s.mL ?? 0);
      const sp = w.spor(o); v.underlag = sp && sp.kind === 'på' && o.parent!.slot !== 'fot' ? Math.max(0, this.object.position.y - (this.styrt ? 0.03 : 0)) : o.parent?.slot === 'fot' ? FOTPLATE : sp?.kind === 'under' ? (this.styrt || w.rt(o.id).holdt || w.rt(o.id).anim ? v.underlag : w.worldPose(o.id).pos[1]) : 0;
      v.dugg = typeof s.dugg === 'number' && s.dugg > 0 ? s.dugg : null; this.rorer(v); v.blandetid += (0.14 - v.blandetid) * Math.min(1, dt * 0.4); if (vis.omroring > 0.25) v.blandetid = Math.min(v.blandetid, 0.4);
      if (s.armer && v.profile.form?.type === 'u') { const h = w.visuellArm(o.id, 'hoyre'), a = w.visuellArm(o.id, 'venstre'); v.hoyre = h.lag[0] ?? null; vis = { ...vis, lag: vis.lag.map((l, i) => (i || !a.lag[0] ? l : { ...a.lag[0], volume: l.volume })) }; } else v.hoyre = null;
      v.update(vis, dt); this.vist = vis;
      return;
    }
    const i = this.inst!; i.settKontakt(this.object.position.y > 0.004 || (this.styrt && this.object.position.y > 0.002) ? 0 : 1);
    this.lest = w.reading(o.id); i.update(s, this.lest, dt, this.kontekst());
  }
  private rorer(v: VesselView) {
    const w = this.c.world, id = this.o.id, rpm = plateRpm(this); let stav = false;
    for (const a of w.activities) if (a.action.a === 'rør' && a.action.id === id && !a.data.morter) stav = true;
    const magnet = rpm > 0 && w.barn(id).some((b) => b.type === 'rorermagnet');
    v.vaeske.rorer = magnet ? 'magnet' : stav ? 'stav' : 'glasset'; v.vaeske.rpm = magnet ? rpm : 0;
  }
  /** Kanten elektroden henger over eller lener seg mot, sett fra bunnen av elektroden. */
  kant: Kontekst['kant'] = null;
  private kontekst(): Kontekst {
    const w = this.c.world, o = this.o, k: Kontekst = { storrelse: o.storrelse };
    if (o.mix) { k.visuell = w.visuell(o.id); if (this.filter) k.visuell = this.filter(k.visuell); }
    if (this.innhold) k.visuell = this.innhold === 'tom' ? null : this.innhold;
    if (o.mix && o.state.armer && !this.innhold && !this.filter) k.armer = { venstre: w.visuellArm(o.id, 'venstre'), hoyre: w.visuellArm(o.id, 'hoyre') };
    switch (o.type) {
      case 'klemme': case 'kolbeklemme': case 'byretteklemme': case 'stativring': {
        const b = w.barn(o.id).find((x) => x.parent!.slot !== 'under'), t = b && this.c.ting.get(b.id); k.holdt = null;
        if (t) { const y = anker(this.modell, erFingerklemme(o) ? 'kjeft' : o.type === 'stativring' ? 'senter' : 'holder'); this.object.localToWorld(_p.set(...y)); t.object.worldToLocal(_p); k.holdt = t.view ? 2 * profileRadius(t.view.profile.outer.slice(1), Math.max(0.1, _p.y * 100)) * 0.01 : b!.type === 'elektrode' ? 0.006 : b!.type === 'liebigkjoler' ? KAPPE : 0.014; }
        else if (erFingerklemme(o) && griperKjoler(w, o)) k.holdt = KAPPE; // klemma holder kjøleren, som sitter fast i kolben eller destillasjonshodet
        break;
      }
      case 'reagensrorklype': { const f = o.parent?.slot === 'klype' && w.objekt(o.parent.id), p = f && profilAv(f); k.holdt = p ? 2 * profileRadius(p.outer.slice(1), p.height * 0.7) * 0.01 : null; break; }
      case 'trefot': k.utenNett = w.barn(o.id, 'topp').some((b) => b.type === 'leirtrekant'); break;
      case 'gummipropp': case 'propp': case 'bomullsdott': { const f = o.parent && w.objekt(o.parent.id), p = f && profilAv(f); if (p) k.holdt = p.form?.type === 'u' ? 2 * p.form.r * 0.01 : rRand(p) * 2; break; }
      case 'rorermagnet': k.rpm = o.parent ? plateRpm(this) : 0; break;
      case 'smeltepunktapparat': k.prover = [1, 2, 3].map((i) => { const b = w.barn(o.id, `ror${i}`)[0]; return b ? kapillarprove(b.state, b.mix ? w.visuell(b.id) : null) : null; }); break;
      case 'tlcplate': k.uv = kortUv(this); break;
      case 'ark': { const f = o.parent?.slot === 'ark' && !this.styrt && this.c.ting.get(o.parent.id); k.paaFot = f ? Math.round(f.object.worldToLocal(_p.copy(this.object.position)).x * 1000) / 1000 : 0; break; }
      case 'propell': k.montert = o.parent?.slot === 'aksel'; break;
      case 'varmespiral': case 'elektrode': {
        const f = o.parent && w.objekt(o.parent.id), t = f && this.c.ting.get(f.id); k.flate = null; this.kant = k.kant = null;
        if (t?.view && f) {
          _p.copy(this.object.position); t.object.worldToLocal(_p); const p = t.view.profile;
          if (f.mix && !f.mix.isEmpty) k.flate = w.niva(f) - _p.y;
          if (o.type === 'elektrode' && o.parent!.slot === 'i' && !o.state.krok && p.form?.type !== 'u') { const R = (p.inner[p.inner.length - 1][0] + p.outer[p.outer.length - 1][0]) * 0.005; this.kant = k.kant = { x: R - Math.hypot(_p.x, _p.z), y: p.height * 0.01 - _p.y }; }
        }
        break;
      }
    }
    return k;
  }

  dispose() { this.lokk?.dispose(); this.papir?.dispose(); this.sprekk?.dispose(); this.streker?.dispose(); this.rim?.dispose(); this.fx.dispose(); this.view?.dispose(); this.inst?.dispose(); }
}

/** Kortbølget UV-lys på en TLC-plate, 0–1: fullt under lampa og svakere ut til siden. */
function kortUv(t: Ting): number {
  let ut = 0; const p = t.c.world.worldPose(t.id).pos;
  for (const l of t.c.world.objects.values()) if (l.type === 'uvlampe' && l.state.pa && String(l.state.nm) === '254') { const q = t.c.world.worldPose(l.id).pos; ut = Math.max(ut, Math.min(1, Math.max(0, 1.6 - Math.hypot(q[0] - p[0], (q[2] - p[2]) * 1.6) / 0.11))); }
  return ut;
}
/** Omdreiningene til røreren under tingen, eller 0. */
export function plateRpm(t: Ting): number {
  for (let o: LabObject | undefined = t.o; o?.parent; ) { o = t.c.world.objekt(o.parent.id); if (o?.type === 'varmeplate') return (o.state.ror as number) || 0; }
  return 0;
}
