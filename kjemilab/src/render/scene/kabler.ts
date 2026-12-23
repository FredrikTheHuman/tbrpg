/** Ledninger, slanger og glassrør mellom tingene, og kontaktene de sitter i. */
import { CurvePath, Group, LineCurve3, Mesh, Object3D, Quaternion, QuadraticBezierCurve3, Vector3 } from 'three';

import { heightAt, profileRadius, volumeAt } from '../../lab/profiles.ts';
import { MODELL_INFO } from '../../lab/anchors.ts';
import { kroklengde } from '../../lab/catalog.ts';
import { kontaktAv, kontakter, kontaktnavn, krokbane } from '../../lab/strom-geometri.ts';
import type { LabObject, Tube } from '../../lab/types.ts';
import { Bobler, Profil } from '../effects/index.ts';
import { kabelgulv, kabelhinder, kassehinder, makeCable, makeKrok, rundHinder, type Ende, type Gulv, type Hinder, type Kabel, type Krok } from '../equipment.ts';
import { Slag, type Stykke } from '../vessel/kropper.ts';
import { rorMesh } from '../vessel/ror.ts';
import { ugjennomsiktig } from '../effects/felles.ts';
import { klem, type Ctx } from './felles.ts';
import type { Faste } from './faste.ts';
import type { Ting } from './ting.ts';

const FARGE = { rod: '#a5141a', svart: '#17181a', bla: '#17418f', gul: '#c79a12' } as const;
/** Noe en ledning eller slange kan festes i. */
export interface Kontakt { id: string; navn: string; tekst: string; ende: Object3D; med: 'ledning' | 'slange' }

/** Rette stykker med runde bøyer. */
export function rundet(P: Vector3[], r: number): CurvePath<Vector3> {
  const c = new CurvePath<Vector3>(); let fra = P[0].clone();
  for (let i = 1; i < P.length - 1; i++) { const a = P[i - 1].distanceTo(P[i]), b = P[i].distanceTo(P[i + 1]), k = Math.min(r, a * 0.49, b * 0.49), inn = P[i].clone().lerp(P[i - 1], k / a), ut = P[i].clone().lerp(P[i + 1], k / b); c.add(new LineCurve3(fra, inn)); c.add(new QuadraticBezierCurve3(inn, P[i].clone(), ut)); fra = ut; }
  c.add(new LineCurve3(fra, P[P.length - 1].clone())); return c;
}

interface Innlop { grp: Group; glass: Mesh; ende: Object3D; spiss: Vector3; bobler?: Bobler; rot?: Object3D; nokkel: string }
interface Forbindelse { kabel: Kabel; slange: boolean; innlop?: Innlop; sett: boolean; gulvNr: number; nr: number; a: Object3D; b: Object3D }

/** Tingen festet hører til. */
const eier = (e: Object3D): string | undefined => { let o: Object3D | null = e; while (o && o.userData.id === undefined) o = o.parent; return o?.userData.id; };

export class Kabler {
  private liste = new Map<string, Forbindelse>(); private kroker = new Map<string, { k: Krok; nokkel: string; linje: Stykke[] }>(); private gulv: Gulv = () => 0; private gulvNr = 0; private gulvNokkel = ''; private gulvTid = 9; private faste = new Map<string, Object3D>(); private hindre: { id: string; kasse: boolean; h: Hinder }[] = [];
  readonly gruppe = new Group();
  /** Gasslanger og nettledninger, som løse ledninger legger seg over. */ tilkoblet: Faste | null = null;
  constructor(readonly c: Ctx) { c.scene.add(this.gruppe); }
  readonly underlag: Gulv = (x, z) => this.gulv(x, z);

  /** Punktet i scenen en kontakt sitter på. */
  punkt(o: LabObject, kontakt?: string): Object3D | null {
    const t = this.c.ting.get(o.id); if (!t) return null;
    if (o.type === 'gummipropp') return t.inst!.anker('ror_ut') ?? null; if (o.type === 'gassproyte') return this.fast(t, 'tut', [0, 0, 0], true); if (o.type === 'lighter') return t.inst!.anker('slange') ?? null;
    if (!t.inst) return null; let k = kontaktAv(o, kontakt); if (o.type === 'elektrode' && (o.state.krok || o.storrelse === 'krok')) return this.kroker.get(o.id)?.k.klemme ?? t.inst.anker('klemme') ?? null;
    if (o.type === 'multimeter' && k === 'pluss') k = o.state.modus === 'A' ? 'pluss_a' : o.state.modus === 'mA' ? 'pluss_ma' : k;
    return (k && t.inst.anker(k)) || null;
  }
  private fast(t: Ting, navn: string, p: [number, number, number], ned: boolean): Object3D { const n = `${t.id}|${navn}`; let x = this.faste.get(n); if (!x || x.parent !== t.object) { x = new Object3D(); x.position.set(...p); if (ned) x.rotation.x = Math.PI; x.name = 'fast.' + navn; t.object.add(x); this.faste.set(n, x); } return x; }

  /** Alt som kan kobles nå. */
  kontakter(): Kontakt[] {
    const ut: Kontakt[] = [];
    for (const t of this.c.ting.values()) {
      const o = t.o, n = this.c.world.navnB(o); if (t.object.visible === false) continue;
      for (const k of kontakter(o)) { if (k.startsWith('pluss_')) continue; const e = this.punkt(o, k); if (e) ut.push({ id: o.id, navn: k, tekst: kontakter(o).length > 1 ? `${kontaktnavn(o, k)} på ${n}` : n, ende: e, med: 'ledning' }); }
      if (o.type === 'gummipropp' || o.type === 'gassproyte' || o.type === 'lighter') { const e = this.punkt(o); if (e) ut.push({ id: o.id, navn: 'ror', tekst: o.type === 'lighter' ? 'tuten på lighteren' : o.type === 'gassproyte' ? 'tuten på gassprøyta' : 'glassrøret i proppen', ende: e, med: 'slange' }); }
      if (o.type === 'phelektrode' || o.type === 'phmeter') { const e = t.inst!.anker('kabel'); if (e) ut.push({ id: o.id, navn: 'kabel', tekst: n, ende: e, med: 'ledning' }); }
    }
    return ut;
  }

  /** Slangene som er trædd på tingen. */
  nett(id: string): Mesh[] { const ut: Mesh[] = []; for (const f of this.liste.values()) if (f.slange && (eier(f.a) === id || eier(f.b) === id)) f.kabel.object.traverse((o) => { if (o instanceof Mesh) ut.push(o); }); return ut; }

  oppdater(dt: number) {
    const w = this.c.world; this.gulvTid += dt;
    if (this.gulvTid > 0.15) {
      this.gulvTid = 0; let n = `${this.tilkoblet?.versjon ?? 0};`; const L: Ting[] = [];
      for (const t of this.c.ting.values()) if (!t.o.parent && !t.styrt) { L.push(t); const p = t.object.position; n += `${t.id}${p.x.toFixed(3)}${p.y.toFixed(3)}${p.z.toFixed(3)}${t.object.rotation.y.toFixed(2)};`; }
      if (n !== this.gulvNokkel) { this.gulvNokkel = n; this.gulv = kabelgulv(L.filter((t) => t.inst)); this.hindre = L.flatMap((t) => this.hinder(t)); this.gulvNr++; }
    }
    this.krokene();
    for (const f of this.liste.values()) f.sett = false;
    const talt = new Map<string, number>(); let nr = 0;
    for (const s of w.tubes) {
      if (s.med === 'saltbro') continue; const n0 = `${s.med}|${s.fra}|${s.kontaktFra ?? s.polFra ?? ''}|${s.til}|${s.kontaktTil ?? s.polTil ?? ''}`, i = talt.get(n0) ?? 0; talt.set(n0, i + 1); const n = `${n0}|${i}`; nr++;
      const f = this.en(s, n, nr); if (f) { f.sett = true; if (f.innlop) this.innlopet(s, f.innlop, dt); }
    }
    for (const [k, f] of this.liste) if (!f.sett) { f.kabel.object.removeFromParent(); f.kabel.dispose(); this.fjernInnlop(f.innlop); this.liste.delete(k); }
  }

  /** Det en ledning må gå rundt eller over når den ligger på benken. */
  private hinder(t: Ting): { id: string; kasse: boolean; h: Hinder }[] {
    const p = t.object.position;
    if (t.view) { const P = [...t.view.profile.outer].sort((a, b) => a[1] - b[1]); return [{ id: t.id, kasse: false, h: rundHinder(p.x, p.y, p.z, t.view.hoyde, (y) => profileRadius(P, y * 100) * 0.01) }]; }
    if (t.modell === 'stativ') { const s = t.inst!.anker('stang_bunn')?.getWorldPosition(new Vector3()) ?? p; return [{ id: t.id, kasse: false, h: rundHinder(s.x, 0, s.z, t.hoyde, () => 0.0065) }]; }
    const h = p.y < 0.02 && t.o.type !== 'elektrode' ? kassehinder(t.modell, t.object.matrixWorld) : null; return h ? [{ id: t.id, kasse: true, h }] : [];
  }
  /** Går kontakten rett ut av siden på kassen? Da ligger ledningen utenfor den hele veien. Kontakter midt på en skrå front må den få gå inn til. */
  private rettUt(id: string, e: Object3D): boolean {
    const t = this.c.ting.get(id), I = t && MODELL_INFO[t.modell]; if (!I) return false;
    const p = t.object.worldToLocal(e.getWorldPosition(new Vector3())), d = new Vector3(0, 1, 0).applyQuaternion(e.getWorldQuaternion(new Quaternion())).applyQuaternion(t.object.getWorldQuaternion(new Quaternion()).invert());
    return [d.x, d.z].some((x, i) => { const k = i * 2, q = k ? p.z : p.x; return Math.abs(x) > 0.9 && (x > 0 ? I.max[k] - q : q - I.min[k]) < 0.005; });
  }
  private hindreFor(A: string, B: string, nr: number, a: Object3D, b: Object3D): Hinder[] {
    const ut = this.hindre.filter((h) => !(h.kasse && ((h.id === A && !this.rettUt(A, a)) || (h.id === B && !this.rettUt(B, b))))).map((h) => h.h); for (const f of this.liste.values()) if (f.nr < nr) ut.push(kabelhinder(f.kabel)); for (const l of this.tilkoblet?.linjer() ?? []) ut.push(kabelhinder(l)); return ut;
  }

  private krokene() {
    const w = this.c.world;
    for (const t of this.c.ting.values()) if (t.o.type === 'elektrode') {
      const paa = !!t.o.state.krok && !!t.o.parent; let k = this.kroker.get(t.id);
      if (!paa && t.o.storrelse === 'krok') { this.losKrok(t, k); continue; }
      if (!paa) { if (k) { k.k.object.removeFromParent(); k.k.dispose(); this.kroker.delete(t.id); } continue; }
      const kar = this.c.ting.get(t.o.parent!.id); if (!kar) continue; const B = krokbane(w, t.id), P = w.worldPose(kar.id); if (B.length < 2) continue;
      const n = B.flat().map((x) => x.toFixed(4)).join() + kar.object.position.toArray().map((x) => x.toFixed(4)).join(); if (k?.nokkel === n) continue;
      const pkt = B.map((p) => new Vector3(p[0] - P.pos[0], p[1] - P.pos[1], p[2] - P.pos[2]).add(kar.object.position)), pol = this.pol(t.id);
      if (!k) { k = { k: makeKrok(pkt, pol === '+' ? FARGE.rod : FARGE.svart), nokkel: n, linje: [] }; this.gruppe.add(k.k.object); this.kroker.set(t.id, k); } else { k.k.update(pkt); k.nokkel = n; }
      k.linje = pkt.slice(1, 5).map((b, i) => ({ a: pkt[i], b, ra: 0.0019, rb: 0.0019, farge: [0.012, 0.012, 0.013] as const, slag: Slag.matt }));
    }
    for (const [id, k] of this.kroker) if (!this.c.ting.has(id)) { k.k.object.removeFromParent(); k.k.dispose(); this.kroker.delete(id); }
  }
  /** Staven på bøyd ledning når den ligger på benken eller holdes: ledningen følger staven i planet den ligger i. */
  private losKrok(t: Ting, k: { k: Krok; nokkel: string; linje: Stykke[] } | undefined) {
    t.object.updateWorldMatrix(true, false);
    const L = kroklengde(t.o), pkt = [[L - 0.006, 0], [L + 0.005, 0], [L + 0.009, 0.022], [L - 0.002, 0.03], [-0.05, 0.032], [-0.058, 0.038], [-0.048, 0.045]].map(([y, z]) => t.object.localToWorld(new Vector3(0, y, z))), n = `løs${pkt[0].toArray().concat(pkt[5].toArray()).map((x) => x.toFixed(4)).join()}`; if (k?.nokkel === n) return;
    if (!k) { k = { k: makeKrok(pkt, this.pol(t.id) === '+' ? FARGE.rod : FARGE.svart), nokkel: n, linje: [] }; this.gruppe.add(k.k.object); this.kroker.set(t.id, k); } else { k.k.update(pkt); k.nokkel = n; k.linje = []; }
  }
  /** Bøylene som går ned i glassene, i verdensmeter. */
  *kroklinjer(): Iterable<Stykke[]> { for (const k of this.kroker.values()) if (k.linje.length) yield k.linje; }
  private pol(id: string): '+' | '-' | undefined { for (const s of this.c.world.tubes) { if (s.fra === id && s.polTil) return s.polTil; if (s.til === id && s.polFra) return s.polFra; } return undefined; }

  /** Rød der pluss er i den ene enden, svart for minus, ellers blå og gul om hverandre. */
  farge(a: string | undefined, b: string | undefined, nr: number): string { const P = (x?: string) => !!x && (x.startsWith('pluss') || x === '+'), M = (x?: string) => x === 'minus' || x === '-'; return P(a) || (P(b) && !M(a)) ? FARGE.rod : M(a) || M(b) ? FARGE.svart : nr % 2 ? FARGE.bla : FARGE.gul; }

  private en(s: Tube, n: string, nr: number): Forbindelse | null {
    const w = this.c.world, A = w.objekt(s.fra), B = w.objekt(s.til); if (!A || !B) return null; let f = this.liste.get(n), a: Object3D | null, b: Object3D | null, innlop: Innlop | undefined;
    if (s.med === 'slange') {
      a = this.gassende(A); b = this.gassende(B); if (!a) return null; if (!b) { innlop = this.lagInnlop(B, a, f?.innlop); b = innlop?.ende ?? null; } if (!b) return null;
    } else if (A.type === 'phelektrode' || B.type === 'phelektrode') { a = this.c.ting.get(A.id)?.inst?.anker('kabel') ?? null; b = this.c.ting.get(B.id)?.inst?.anker('kabel') ?? null; }
    else { a = this.punkt(A, s.kontaktFra); b = this.punkt(B, s.kontaktTil); }
    if (!a || !b) return null;
    if (f && (f.a !== a || f.b !== b)) { f.kabel.object.removeFromParent(); f.kabel.dispose(); this.liste.delete(n); if (f.innlop !== innlop) this.fjernInnlop(f.innlop); f = undefined; }
    if (f && f.gulvNr !== this.gulvNr) { f.gulvNr = this.gulvNr; f.kabel.omgivelse(this.underlag, this.hindreFor(A.id, B.id, nr, a, b)); }
    if (!f) {
      const sensor = A.type === 'phelektrode' || B.type === 'phelektrode', type = s.med === 'slange' ? 'slange' : sensor ? 'sensor' : 'ledning', d = a.getWorldPosition(new Vector3()).distanceTo(b.getWorldPosition(new Vector3()));
      f = { kabel: makeCable(a, b, type === 'slange' ? 0.14 : d < 0.12 ? 0.5 : 0.24, type, { ...(type === 'ledning' && { farge: this.farge(s.kontaktFra ?? s.polFra, s.kontaktTil ?? s.polTil, nr) }), ...(type !== 'ledning' && { endeA: 'ingen' as const, endeB: 'ingen' as const }), benk: this.underlag, hinder: this.hindreFor(A.id, B.id, nr, a, b) }), slange: type === 'slange', innlop, sett: true, gulvNr: this.gulvNr, nr, a, b };
      this.gruppe.add(f.kabel.object); this.liste.set(n, f);
    }
    f.innlop = innlop; f.kabel.update(); return f;
  }
  private gassende(o: LabObject): Object3D | null { if (o.type === 'gummipropp' || o.type === 'gassproyte' || o.type === 'lighter') return this.punkt(o); const p = this.c.world.barn(o.id, 'munn').find((b) => b.type === 'gummipropp'); return p ? this.punkt(p) : null; }

  /** Bøyd glassrør som henger over kanten og ned i væsken, eller opp under et rør med åpningen ned. */
  private lagInnlop(o: LabObject, fra: Object3D, gammel?: Innlop): Innlop | undefined {
    const t = this.c.ting.get(o.id); if (!t?.view) return undefined; const omvendt = !!o.state.invertert, kar = omvendt && o.parent ? this.c.ting.get(o.parent.id) : undefined, holder = kar ?? t; if (omvendt && !kar?.view) return undefined;
    const f = fra.getWorldPosition(new Vector3()), H = holder.view!.hoyde, P = holder.object.position, m = omvendt ? t.munning(new Vector3()) : P.clone(), d = new Vector3(f.x - m.x, 0, f.z - m.z).normalize(), v = Math.round(Math.atan2(d.z, d.x) * 8) / 8, nokkel = `${omvendt}|${v}|${m.x.toFixed(3)}|${m.y.toFixed(3)}|${m.z.toFixed(3)}|${P.x.toFixed(3)}|${P.z.toFixed(3)}`;
    if (gammel?.nokkel === nokkel) return gammel; this.fjernInnlop(gammel); d.set(Math.cos(v), 0, Math.sin(v));
    const p = holder.view!.profile, bunn = P.y + p.inner[0][1] * 0.01, R = p.inner.at(-1)![0] * 0.01, topp = P.y + H + 0.02, q = (r: number, y: number, s = P) => new Vector3(s.x + d.x * r, y, s.z + d.z * r); let L: Vector3[];
    if (omvendt) { const y = Math.max(bunn + 0.006, m.y - 0.012); const ut = q(t.radius + 0.018, y, m); L = [q(R + 0.045, topp + 0.004), ut.clone().setY(topp + 0.004), ut, q(0, y, m), q(0, m.y + 0.004, m)]; }
    else { const x = Math.min(R * 0.35, 0.012); L = [q(R + 0.05, topp + 0.008), q(x, topp + 0.008), q(x * 0.6, bunn + 0.008)]; }
    const g = new Group(), glass = rorMesh(rundet(L, 0.012), 0.003, 0.0019, { n: 70, m: 16 }), ende = new Object3D(), a = L[0], b = L[1]; ende.position.copy(a); ende.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), a.clone().sub(b).normalize()); g.add(glass, ende); this.gruppe.add(g); return { grp: g, glass, ende, spiss: L.at(-1)!, nokkel };
  }
  private fjernInnlop(x?: Innlop) { if (!x) return; x.grp.removeFromParent(); x.glass.geometry.dispose(); (x.glass.material as { dispose(): void }).dispose(); x.rot?.removeFromParent(); x.bobler?.dispose(); }

  private innlopet(s: Tube, x: Innlop, dt: number) {
    const t = this.c.ting.get(s.til)?.view ? this.c.ting.get(s.til)! : this.c.ting.get(s.fra); if (!t?.view || !t.o.mix) return; const v = t.view, rate = klem(s.mLs ?? 0, 0, 6), omv = !!t.o.state.invertert; if (rate < 0.003 && !x.bobler?.antall) return;
    const vis = this.c.world.visuell(t.id).lag.at(-1), sigma = vis?.sigma ?? [0.004, 0.001, 0.0005];
    if (!x.bobler) { x.bobler = new Bobler(new Profil(v.profile.inner), { fro: s.fra.length, maks: 260, tett: ugjennomsiktig(v.profile.material) }); x.rot = new Group(); x.rot.add(x.bobler.object); if (omv) { x.rot.position.y = v.hoyde; x.rot.rotation.x = Math.PI; } t.object.add(x.rot); }
    if (omv) { const full = volumeAt(v.profile.inner, 1e3), gass = Math.max(0, full - t.o.mix.volume); x.bobler.update(dt, { kilde: 'elektrode', rate, mm: 2.6, x: 0, z: 0, kildeR: 0.0015, y0: 0.004, y1: 0.006, overflate: v.hoyde - heightAt(v.profile.inner, gass) * 0.01, sigma, n: 1.335 }); }
    else { const p = t.object.worldToLocal(x.spiss.clone()), under = p.y < v.flate.y - 0.002; x.bobler.flate = (a, b) => v.flateVed(a, b); x.bobler.update(dt, { kilde: 'elektrode', rate: under ? rate : 0, mm: 2.8, x: p.x, z: p.z, kildeR: 0.0016, y0: p.y, y1: p.y + 0.001, overflate: v.flate.y, sigma, n: vis?.n ?? 1.335 }); if (under && rate > 0.02) this.c.lyd.sett('bobler', `slange${t.id}`, Math.min(0.4, 0.14 * Math.sqrt(rate)), { pan: this.c.pan(x.spiss), hoyde: 0.8 }); }
  }

  /** Løs ledning som følger pekeren mens man kobler. */
  forhaandsvis(a: Object3D, til: Vector3, med: 'ledning' | 'slange', kontakt: string): Kabel { const k = makeCable(a, til as Ende, 0.18, med, { ...(med === 'ledning' ? { farge: this.farge(kontakt, undefined, 1), endeB: 'krokodille' as const } : { endeA: 'ingen' as const, endeB: 'ingen' as const }), retnB: new Vector3(0, 1, 0), benk: this.underlag }); this.gruppe.add(k.object); return k; }
  objektFjernet(id: string) { for (const k of [...this.faste.keys()]) if (k.startsWith(id + '|')) this.faste.delete(k); }
}

