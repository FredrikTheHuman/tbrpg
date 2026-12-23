/**
 * Mus og berøring i 3D-bildet. Klikk velger, dra flytter det man tar i, og tomt sted dreier kameraet. Holdes et glass med væske over et
 * annet, heller det til man slipper. Knotter og kraner stilles med rullehjulet eller ved å dra i dem. Fra en kontakt drar man en ledning.
 */
import { Plane, Quaternion, Raycaster, Vector2, Vector3, type Object3D } from 'three';
import { profilAv, randvolum, utstyr } from '../../lab/catalog.ts';
import { forslagSpor, mulige, spornavn, type Sporforslag } from '../../lab/placement.ts';
import type { Action, Activity, Kontroll, ObjId } from '../../lab/types.ts';
import type { Kabel } from '../equipment.ts';
import { klem, type Ctx } from './felles.ts';
import type { Kabler, Kontakt } from './kabler.ts';
import type { Kamerastyring } from './kamera.ts';
import type { Ting } from './ting.ts';
import './pek.css';

export interface Pekemottaker {
  velg(id: ObjId | null): void;
  /** Navnelapp ved pekeren. */
  pek(id: ObjId | null, x?: number, y?: number): void;
  valgt(): ObjId | null;
  /** Panelet venter på at man velger et mål. */
  mal(): boolean;
  /** Kan det man peker på, være målet? */
  kanVaereMal?(id: ObjId): boolean;
  /** Sann mens et forsøk vises og brukeren ikke skal flytte på noe. */
  laast(): boolean;
}
interface Treff { t: Ting; del?: string; p: Vector3; d: number }
type Modus =
  | { m: 'trykk'; treff: Treff | null; knapp: number }
  | { m: 'dreier' } | { m: 'panorerer' }
  | { m: 'drar'; t: Ting; plan: Plane; avvik: Vector3; loft: number; spor: Sporforslag | null; under: Ting | null; over: number; x: number; z: number; skjerm: Vector2 }
  | { m: 'heller'; t: Ting; til: Ting; akt: Activity; x: number; y: number; fra: Extract<Modus, { m: 'drar' }> }
  | { m: 'stiller'; t: Ting; felt: Felt; v0: number }
  | { m: 'klemme'; t: Ting; h0: number; s0: number }
  | { m: 'kobler'; k: Kontakt; kabel: Kabel; ende: Vector3; naer: Kontakt | null }
  | { m: 'holder'; t: Ting; felt: string };
interface Felt { felt: string; min: number; max: number; steg: number; enhet?: string; navn: string }

/** Delen på modellen → feltet den stiller. */
const KNOTT: Record<string, string> = { gasskran: 'gass', luftring: 'luft', knott_varme: 'varme', knott_ror: 'ror', knott_u: 'U', knott_i: 'Imaks', loper: 'andel', hjul: 'fart', dimmer: 'lysstyrke' };
const _r = new Raycaster(), _n = new Vector2(), _a = new Vector3(), _b = new Vector3(), Y = new Vector3(0, 1, 0), SNUDD = new Quaternion(0, 0, 1, 0);
_r.layers.enable(1);
const tekstTall = (x: number, steg: number) => x.toFixed(steg >= 1 ? 0 : steg >= 0.1 ? 1 : 2).replace('.', ',');

export class Peker {
  private modus: Modus | null = null; private fingre = new Map<number, Vector2>(); private klype = 0; private ned = new Vector2(); private naa = new Vector2(-1, -1); private sist = new Vector2(); private tid = 0; private inne = false;
  private readonly lag = document.createElement('div'); private readonly hint = document.createElement('div'); private merker: HTMLElement[] = []; private hover: Treff | null = null; private hoverTid = 0; private beroring = false; private kontakter: Kontakt[] = [];
  private meldAv: (() => void)[] = [];
  constructor(readonly c: Ctx, readonly kabler: Kabler, readonly kam: Kamerastyring, readonly lerret: HTMLCanvasElement, readonly ut: Pekemottaker) {
    this.lag.className = 'pekelag'; this.hint.className = 'hint'; this.hint.hidden = true; this.hint.setAttribute('role', 'status'); this.lag.append(this.hint); lerret.after(this.lag); lerret.style.touchAction = 'none';
    const pa = <K extends keyof HTMLElementEventMap>(n: K, f: (e: HTMLElementEventMap[K]) => void, o?: AddEventListenerOptions) => { lerret.addEventListener(n, f, o); this.meldAv.push(() => lerret.removeEventListener(n, f, o)); };
    pa('pointerdown', (e) => this.trykk(e)); pa('pointermove', (e) => this.flytt(e)); pa('pointerup', (e) => this.slipp(e)); pa('pointercancel', (e) => this.slipp(e, true)); pa('pointerleave', () => { this.inne = false; if (!this.modus) this.ut.pek(null); });
    pa('contextmenu', (e) => e.preventDefault()); pa('wheel', (e) => this.hjul(e), { passive: false }); pa('dblclick', (e) => { const t = this.treff(e.clientX, e.clientY); if (t) this.vedFokus?.(t.t.id); });
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && (this.venter || (this.modus && this.modus.m !== 'dreier' && this.modus.m !== 'trykk'))) { e.stopPropagation(); this.avbryt(); } }; addEventListener('keydown', esc, true); this.meldAv.push(() => removeEventListener('keydown', esc, true));
  }
  vedFokus: ((id: ObjId) => void) | null = null;
  get aktiv() { return !!this.modus && this.modus.m !== 'trykk'; }

  // ---------------------------------------------------------------- strålevalg

  private straal(x: number, y: number) { const r = this.lerret.getBoundingClientRect(); _n.set(((x - r.left) / r.width) * 2 - 1, 1 - ((y - r.top) / r.height) * 2); _r.setFromCamera(_n, this.c.kamera); return _r; }
  private ett(x: number, y: number, uten?: Set<string>): Treff | null {
    const r = this.straal(x, y), L: Object3D[] = []; for (const t of this.c.ting.values()) { if (uten?.has(t.id) || !t.object.visible) continue; if (t.view) L.push(t.view.mesh); else L.push(...t.inst!.pick); }
    for (const h of r.intersectObjects(L, false)) { let o: Object3D | null = h.object; while (o && o.userData.id === undefined) o = o.parent; const t = o && this.c.ting.get(o.userData.id as string); if (t) return { t, del: h.object.userData.eier as string | undefined, p: h.point.clone(), d: h.distance }; } return null;
  }
  /** Det som er under punktet. Tynne ting får litt slingringsmonn, mest for fingre. */
  treff(x: number, y: number, uten?: Set<string>, slakk = this.beroring ? 15 : 7): Treff | null {
    const rett = this.ett(x, y, uten); if (rett && rett.t.o.type !== 'ark' && (rett.t.view || rett.t.radius > 0.025)) return rett;
    const ark = rett?.t.o.type === 'ark' ? rett : null; let best = ark ? null : rett; // det som ligger på et ark, har like mye slingringsmonn som på benken
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]]) { if (best) break; best = this.ett(x + dx * slakk, y + dy * slakk, uten); if (ark && best && !best.t.view && (best.t.o.type === 'ark' || best.t.radius > 0.025)) best = null; } return best ?? ark;
  }
  /** Punktet på benken, eller null når man peker over den. */
  benk(x: number, y: number, hoyde = 0): [number, number] | null { const p = this.straal(x, y).ray.intersectPlane(new Plane(Y, -hoyde), _a); return p && Math.abs(p.x) < 1.15 && p.z > -0.5 && p.z < 0.5 ? [klem(p.x, -0.93, 0.93), klem(p.z, -0.3, 0.32)] : null; }
  private skjerm(p: Vector3, ut = new Vector2()) { const r = this.lerret.getBoundingClientRect(); _b.copy(p).project(this.c.kamera); return _b.z > 1 ? ut.set(-9999, -9999) : ut.set(r.left + (_b.x * 0.5 + 0.5) * r.width, r.top + (0.5 - _b.y * 0.5) * r.height); }

  // ---------------------------------------------------------------- hendelser

  private trykk(e: PointerEvent) {
    this.beroring = e.pointerType === 'touch'; this.fingre.set(e.pointerId, new Vector2(e.clientX, e.clientY)); this.c.lyd.laasOpp(); try { this.lerret.setPointerCapture(e.pointerId); } catch { /* syntetiske hendelser har ingen peker å fange */ }
    this.kam.stans(); this.naa.set(e.clientX, e.clientY); this.sist.copy(this.naa); this.ut.pek(null);
    if (this.fingre.size === 2) { if (this.modus?.m === 'drar' || this.modus?.m === 'heller') return; this.modus = { m: 'panorerer' }; const [a, b] = [...this.fingre.values()]; this.klype = a.distanceTo(b); this.sist.copy(a).add(b).multiplyScalar(0.5); return; }
    this.ned.copy(this.naa); this.tid = performance.now();
    if (this.venter) { const fra = this.venter, k = e.button === 0 ? this.andreEnde(fra) : null; this.venter = null; this.vis(null); if (k) { this.koble(fra, k); this.modus = null; return; } }
    if (e.button === 0 && !e.shiftKey && !this.ut.laast() && !this.ut.mal()) { const k = this.naerKontakt(e.clientX, e.clientY, this.beroring ? 24 : 13); if (k && (this.kontakter.some((q) => q.ende === k.ende) || this.beroring)) return this.startKobling(k); }
    const t = this.treff(e.clientX, e.clientY); this.modus = { m: 'trykk', treff: t, knapp: e.shiftKey ? 2 : e.button };
    if (t && e.button === 0 && t.t.o.type === 'trykknapp' && t.del?.startsWith('knapp')) { this.gjor({ a: 'sett', id: t.t.id, felt: 'pa', verdi: true }); this.modus = { m: 'holder', t: t.t, felt: 'pa' }; }
  }

  private flytt(e: PointerEvent) {
    this.inne = true; this.naa.set(e.clientX, e.clientY); const f = this.fingre.get(e.pointerId); if (f) f.copy(this.naa); const m = this.modus; if (!m) return;
    if (this.fingre.size === 2) { const [a, b] = [...this.fingre.values()], d = a.distanceTo(b), midt = a.clone().add(b).multiplyScalar(0.5); if (m.m === 'panorerer') { this.kam.zoom(this.klype / Math.max(20, d)); this.kam.panorer(midt.x - this.sist.x, midt.y - this.sist.y); this.klype = d; this.sist.copy(midt); } return; }
    const dx = this.naa.x - this.sist.x, dy = this.naa.y - this.sist.y; this.sist.copy(this.naa);
    if (m.m === 'trykk') { if (this.naa.distanceTo(this.ned) < (this.beroring ? 8 : 5)) return; this.start(m); return; }
    if (m.m === 'dreier') { const f = this.beroring ? 0.6 : 1; this.kam.roter(dx * f, dy * f); } else if (m.m === 'panorerer') this.kam.panorer(dx, dy);
    else if (m.m === 'stiller') { const s = m.felt.max - m.felt.min; this.still(m.t, m.felt, m.v0 + ((this.naa.x - this.ned.x - (this.naa.y - this.ned.y)) / 220) * s); }
    else if (m.m === 'klemme') { const s = (2 * this.c.kamera.position.distanceTo(m.t.object.position) * Math.tan((this.c.kamera.fov * Math.PI) / 360)) / this.lerret.clientHeight; const h = m.h0 - (this.naa.y - this.ned.y) * s; this.gjor({ a: 'sett', id: m.t.id, felt: 'hoyde', verdi: Math.round(h * 200) / 200 }); if (m.t.o.type === 'klemme' && Math.abs(this.naa.x - this.ned.x) > 14) this.gjor({ a: 'sett', id: m.t.id, felt: 'sving', verdi: Math.round(m.s0 + (this.naa.x - this.ned.x) * 0.4) }); }
    else if (m.m === 'heller') { if (Math.hypot(this.naa.x - m.x, this.naa.y - m.y) > 70) { this.stoppHelling(m); m.fra.over = -0.6; this.modus = m.fra; this.grip(m.fra); } }
  }

  private start(m: Extract<Modus, { m: 'trykk' }>) {
    if (m.knapp !== 0) { this.modus = { m: 'panorerer' }; return; } let T = m.treff; if (T && this.c.world.sitterFast(T.t.o)) { const far = this.c.ting.get(T.t.o.parent!.id); if (far) T = { ...T, t: far, del: undefined }; } // brønnene løftes med brettet
    if (!T || this.ut.laast() || this.ut.mal()) { this.modus = { m: 'dreier' }; this.kam.holdt = true; return; }
    const felt = this.feltVed(T); if (felt) { this.modus = { m: 'stiller', t: T.t, felt, v0: Number(T.t.o.state[felt.felt]) || 0 }; return; }
    const o = T.t.o; if (o.parent && ['klemme', 'kolbeklemme', 'stativring', 'byretteklemme'].includes(o.type)) { this.modus = { m: 'klemme', t: T.t, h0: o.state.hoyde as number, s0: (o.state.sving as number) ?? 0 }; return; }
    if (this.c.world.erOpptatt(o.id)) { this.modus = { m: 'dreier' }; this.kam.holdt = true; return; }
    const p = T.t.object.position, flatt = Math.abs(this.kam.naa.el) < 0.16, n = flatt ? _b.copy(this.c.kamera.position).sub(T.p).setY(0).normalize().clone() : Y.clone(), plan = new Plane().setFromNormalAndCoplanarPoint(n, T.p);
    // Alt som står på eller i det som løftes, følger med.
    const d: Extract<Modus, { m: 'drar' }> = { m: 'drar', t: T.t, plan, avvik: p.clone().sub(T.p), loft: 0, spor: null, under: null, over: 0, x: p.x, z: p.z, skjerm: this.skjerm(p).sub(this.ned) }; this.modus = d; this.grip(d); this.c.lyd.spill('klirr', { styrke: T.t.view ? 0.12 : 0.05, pan: this.c.pan(p) });
  }
  private grip(d: Extract<Modus, { m: 'drar' }>) { d.t.styrt = { p: d.t.object.position.clone(), q: d.t.object.quaternion.clone(), wp: 24, wq: 13 }; }
  private medfolge(id: string, ut = new Set<string>()): Set<string> { ut.add(id); for (const b of this.c.world.barn(id)) this.medfolge(b.id, ut); return ut; }

  private slipp(e: PointerEvent, avbrutt = false) {
    this.fingre.delete(e.pointerId); const m = this.modus; if (!m) return; if (this.fingre.size) { if (m.m === 'panorerer') { this.sist.copy([...this.fingre.values()][0]); this.modus = { m: 'dreier' }; } return; } this.modus = null; this.kam.holdt = false; if (m.m !== 'dreier') this.kam.stans(); this.vis(null);
    if (avbrutt) { this.modus = m; this.avbryt(); return; }
    switch (m.m) {
      case 'trykk': if (m.knapp === 0) this.klikk(m.treff); break;
      case 'drar': this.sett(m); break; case 'heller': this.stoppHelling(m); break; case 'holder': this.gjor({ a: 'sett', id: m.t.id, felt: m.felt, verdi: false }); break;
      case 'kobler': m.kabel.object.removeFromParent(); m.kabel.dispose(); if (this.naa.distanceTo(this.ned) < 10) { // et trykk, ikke et drag: velg tingen først, og så kontakten ledningen skal gå fra
        if (!this.beroring || (this.ut.valgt() === m.k.id && this.avst(m.k) < 15)) this.venter = m.k; else this.klikk(this.treff(this.naa.x, this.naa.y)); } else if (m.naer) this.koble(m.k, m.naer); else { const t = this.treff(this.naa.x, this.naa.y); const L = t ? this.kabler.kontakter().filter((k) => k.id === t.t.id && k.id !== m.k.id) : []; if (L.length) this.koble(m.k, L.sort((a, b) => this.avst(a) - this.avst(b))[0]); else if (t && m.k.med === 'slange' && t.t.id !== m.k.id && t.t.o.mix) this.gjor({ a: 'koble', fra: m.k.id, til: t.t.id, med: 'slange' }); } break;
    }
  }
  avbryt() {
    this.venter = null;
    const m = this.modus; this.modus = null; this.kam.holdt = false; this.vis(null); if (!m) return; if (m.m === 'drar') this.tilbake(m.t); else if (m.m === 'heller') this.stoppHelling(m); else if (m.m === 'kobler') { m.kabel.object.removeFromParent(); m.kabel.dispose(); } else if (m.m === 'holder') this.gjor({ a: 'sett', id: m.t.id, felt: m.felt, verdi: false });
  }

  /** Målet man peker på. Et stativ står ofte foran røret man vil treffe, og da gjelder røret. */
  private malVed(T: Treff | null): ObjId | null {
    const kan = (id: ObjId) => this.ut.kanVaereMal?.(id) ?? true; if (!T) return null; if (kan(T.t.id)) return T.t.id;
    let best: ObjId | null = null, bd = this.beroring ? 26 : 16; for (const id of this.medfolge(T.t.id)) { const t = this.c.ting.get(id); if (!t || id === T.t.id || !kan(id)) continue; const a = this.skjerm(t.object.getWorldPosition(_a)), b = this.skjerm(t.munning(_a)), u = b.clone().sub(a), l = u.lengthSq(), k = klem(l > 0 ? this.naa.clone().sub(a).dot(u) / l : 0, 0, 1), d = a.addScaledVector(u, k).distanceTo(this.naa); if (d < bd) { bd = d; best = id; } }
    return best ?? T.t.id;
  }
  private klikk(T: Treff | null) {
    if (this.ut.mal()) { this.ut.velg(this.malVed(T)); return; } if (!T) { this.ut.velg(null); return; } const o = T.t.o, d = T.del ?? '';
    if (!this.ut.laast()) {
      const K = utstyr(o.type).kontroller ?? [], brytere = K.filter((k): k is Extract<Kontroll, { type: 'bryter' }> => k.type === 'bryter'), bryter = brytere.find((k) => k.felt === d) ?? brytere[0];
      if (o.type === 'bryter' || (bryter && /^(bryter|blad|lokk|kork|blade|dor)/.test(d))) { if (bryter) this.gjor({ a: 'sett', id: o.id, felt: bryter.felt, verdi: !o.state[bryter.felt] }); this.c.lyd.spill('klikk', { styrke: 0.5, pan: this.c.pan(T.p) }); }
      else if (o.type === 'vendebryter') { this.gjor({ a: 'sett', id: o.id, felt: 'stilling', verdi: o.state.stilling === 'a' ? 'b' : 'a' }); this.c.lyd.spill('klikk', { styrke: 0.5 }); }
      else if (d.startsWith('velger') || K.some((k) => k.type === 'valg' && k.felt === d)) { const v = K.find((k): k is Extract<Kontroll, { type: 'valg' }> => k.type === 'valg'); if (v) { const i = v.valg.findIndex((x) => x.id === o.state[v.felt]); this.gjor({ a: 'sett', id: o.id, felt: v.felt, verdi: v.valg[(i + 1) % v.valg.length].id }); this.c.lyd.spill('klikk', { styrke: 0.4 }); } }
      else if (o.type === 'stoppeklokke' && d.startsWith('knapp')) { if (d.endsWith('0')) this.gjor({ a: 'sett', id: o.id, felt: 'gar', verdi: !o.state.gar }); else this.gjor({ a: 'nullstill', id: o.id }); this.c.lyd.spill('klikk', { styrke: 0.4 }); }
      else if (o.type === 'lighter' && d.startsWith('avtrekker')) this.gjor(o.state.tent ? { a: 'slukk', id: o.id } : { a: 'tenn', id: o.id });
    }
    this.ut.velg(o.id);
  }

  // ---------------------------------------------------------------- knotter

  private feltVed(T: Treff): Felt | null {
    const o = T.t.o, K = utstyr(o.type).kontroller ?? []; let f = T.del ? KNOTT[Object.keys(KNOTT).find((k) => T.del!.startsWith(k)) ?? ''] : undefined;
    if (o.state.kran !== undefined && T.t.view) { const y = T.t.object.worldToLocal(_a.copy(T.p)).y, kr = (T.t.view.profile.stopcock?.y ?? 3) * 0.01; if (Math.abs(y - kr) < 0.022) f = 'kran'; } if (!f) return null;
    const k = K.find((x): x is Extract<Kontroll, { type: 'skyver' }> => x.type === 'skyver' && x.felt === f); return k ? { felt: k.felt, min: k.min, max: k.max, steg: k.steg, enhet: k.enhet, navn: k.navn } : null;
  }
  private still(t: Ting, f: Felt, v: number) { const x = klem(Math.round(v / f.steg) * f.steg, f.min, f.max); if (x !== t.o.state[f.felt]) this.gjor(f.felt === 'kran' ? { a: 'kran', id: t.id, apning: x } : { a: 'sett', id: t.id, felt: f.felt, verdi: x }); this.vis(`${f.navn}: ${f.enhet || f.max > 1 ? `${tekstTall(x, f.steg)} ${f.enhet ?? ''}` : `${Math.round(x * 100)} %`}`); }
  private hjul(e: WheelEvent) {
    e.preventDefault(); const d = klem(e.deltaY * (e.deltaMode === 1 ? 18 : 1), -160, 160), T = this.treff(e.clientX, e.clientY, undefined, 0), f = T && !this.ut.laast() ? this.feltVed(T) : null; this.naa.set(e.clientX, e.clientY);
    if (T && f) { const s = f.felt === 'kran' ? 0.03 : Math.max(f.steg, (f.max - f.min) / 40); this.still(T.t, f, (Number(T.t.o.state[f.felt]) || 0) - Math.sign(d) * s); this.hintTil = performance.now() + 900; return; }
    if (e.ctrlKey || Math.abs(e.deltaX) < Math.abs(e.deltaY) * 2) this.kam.zoom(Math.exp(d * (e.ctrlKey ? 0.006 : 0.0011)), T?.p ?? null); else this.kam.roter(-e.deltaX * 0.5, 0);
  }

  // ---------------------------------------------------------------- dra, sette fra seg, helle

  private gjor(a: Action): Activity { return this.c.world.do(a); }
  /** La objektet gå videre fra der det er på skjermen, ikke fra der verden sist hadde det. Skal det rett ned, senkes det uten å løftes først. */
  private fraHer(t: Ting, T: number) {
    const p = t.object.position, q = t.object.quaternion, u = _a.set(0, 1, 0).applyQuaternion(q), w = this.c.world; t.styrt = null; if (!w.objekt(t.id)) return;
    const r = w.rt(t.id); r.anim = undefined; const M = w.worldPose(t.id).pos;
    r.anim = { fra: { pos: [p.x, p.y, p.z], quat: [q.x, q.y, q.z, q.w], opp: [u.x, u.y, u.z] }, t: 0, T, bue: klem((Math.hypot(M[0] - p.x, M[2] - p.z) - 0.02) / 0.12) * (M[1] < p.y ? 0.6 : 1) };
  }
  private tilbake(t: Ting) { this.fraHer(t, 0.55); }

  private drar(d: Extract<Modus, { m: 'drar' }>, dt: number) {
    const w = this.c.world, t = d.t, o = t.o, bi = t.styrt!; if (!w.objekt(o.id)) { this.modus = null; this.vis(null); return; }
    const uten = this.medfolge(o.id), p = this.straal(this.naa.x, this.naa.y).ray.intersectPlane(d.plan, _a); if (p) { d.x = klem(p.x + d.avvik.x, -0.95, 0.95); d.z = klem(p.z + d.avvik.z, -0.34, 0.36); }
    const ark = o.type === 'ark' ? [] : [...this.c.ting.values()].filter((q) => q.o.type === 'ark').map((q) => q.id), under = this.treff(this.naa.x, this.naa.y, new Set([...uten, ...ark]), 2)?.t ?? this.naboTing(uten, d.skjerm); // glass settes på arket som på benken
    const ny = under !== d.under; d.under = under;
    // Sporet må ligge der man ser tingen, ikke bare der den ville stått på benken.
    const vil = _n.copy(this.naa).add(d.skjerm).clone(), px = this.beroring ? 64 : 46; let best: Sporforslag | null = null, bd = px;
    const alle = forslagSpor(w, o.id, [d.x, 0, d.z], 3); for (const s of alle) { const q = this.skjerm(_a.set(...s.pos)); let a = q.distanceTo(vil); const f = this.c.ting.get(s.i)!; if (this.dypt(under, s.i)) a = Math.min(a * 0.55, px * 0.75); if (this.skjerm(f.munning(_a)).distanceTo(this.naa) < px * 0.8) a = Math.min(a, px * 0.5); if (a < bd) { bd = a; best = s; } }
    if (best && o.mix && o.mix.volume < 0.05 && ['bad', 'i', 'oppsamling'].includes(best.slot)) best = this.gassplass(alle, best) ?? best;
    // Et fullt rør over et kar skal snus og samle gass, ikke stå på skrå i vannet
    if (best && w.objekt(best.i)?.type === 'glasskar' && ['bad', 'i'].includes(best.slot) && o.mix && !o.mix.state.solids.length && o.mix.volume > 0.85 * randvolum(o)) best = alle.find((x) => x.i === best!.i && x.slot === 'oppsamling') ?? best;
    const kanHelle = this.kanHelle(t, under); if (kanHelle && best && best.i === under!.id && utstyr(under!.o.type).slots.find((s) => s.id === best!.slot)?.kind !== 'munn') best = null;
    if (best && under?.id === best.i && /avfall/i.test(under.o.etikett ?? '') && this.virkning(t, under)?.action.a === 'skyll') best = null; // over avfallsglasset skylles det
    d.spor = best; d.over = kanHelle && !best ? (ny ? 0 : d.over + dt) : 0;
    let y = 0; for (const q of this.c.ting.values()) { if (uten.has(q.id) || q.o.parent) continue; const l = Math.hypot(q.object.position.x - d.x, q.object.position.z - d.z), topp = q.object.position.y + (q.o.type === 'stativ' ? 0.02 : q.hoyde); if (l < q.radius + t.radius * 0.7 && topp < 0.3) y = Math.max(y, topp + 0.012); }
    d.loft += ((o.type === 'ark' ? 0 : Math.max(0.035, y)) - d.loft) * Math.min(1, dt * 9); // et ark skyves langs benken, inn under glassene
    if (best) { bi.p.set(best.pos[0], best.pos[1] + 0.012, best.pos[2]); bi.q.setFromAxisAngle(Y, o.rotY + (best.slot === 'ark' ? Math.PI / 2 : 0)); }
    else if (kanHelle) { const m = under!.munning(_a), s = d.x <= m.x ? -1 : 1; bi.p.set(m.x + s * (t.randR + 0.012), m.y + 0.03, m.z); bi.q.setFromAxisAngle(Y, o.rotY); }
    else { bi.p.set(d.x, d.loft, d.z); if (o.state.invertert) { bi.p.y += t.hoyde; bi.q.setFromAxisAngle(Y, o.rotY).multiply(SNUDD); } }
    if (d.over > 0.32) { this.startHelling(d, under!); return; }
    const saltbro = this.broplass(d); this.vis(best ? `Slipp for å sette ${w.navnB(o)} ${this.sted(best)}` : kanHelle ? `Hold stille for å helle i ${w.navnB(under!.id)}` : saltbro ? 'Slipp for å sette saltbroen mellom glassene' : under && this.virkning(t, under) ? this.virkning(t, under)!.navn : null);
  }
  /** Et tomt rør over et glass med en elektrode eller en gasslange i skal samle gass: opp ned over elektroden, ikke på skrå i badet. */
  private gassplass(alle: Sporforslag[], s: Sporforslag): Sporforslag | undefined {
    const w = this.c.world, opptatt = new Set(w.barn(s.i, 'oppsamling').map((x) => x.state.over)), vei = (x: Sporforslag) => this.skjerm(this.c.ting.get(x.i)!.object.getWorldPosition(_a)).distanceTo(this.naa);
    const E = alle.filter((x) => w.objekt(x.i)?.type === 'elektrode' && w.objekt(x.i)!.parent?.id === s.i); if (E.length) return E.filter((x) => !opptatt.has(x.i)).sort((x, y) => vei(x) - vei(y))[0];
    return w.objekt(s.i)?.type === 'glasskar' || w.tubes.some((r) => r.med === 'slange' && r.til === s.i) ? alle.find((x) => x.i === s.i && x.slot === 'oppsamling') : undefined;
  }
  /** «på stanga på stativet», «i klemma», «på nettet». Navnet på det tingen festes i, sløyfes når sporet alt sier det. */
  private sted(s: Sporforslag): string { const f = this.c.world.objekt(s.i)!, n = spornavn(this.c.world, f, utstyr(f.type).slots.find((x) => x.id === s.slot)) ?? 'i', b = this.c.world.navnB(f), siste = n.split(' ').at(-1)!; if (n === 'ned i badet') return `ned i ${b}`; return b.endsWith(siste) || /^(på nettet|på akselen|under trefoten)$/.test(n) ? n : /^(ned i|opp ned i|over|i|på|under|stukket ned i)$/.test(n) ? `${n} ${b}` : `${n} på ${b}`; }
  private dypt(under: Ting | null, id: string): boolean { for (let t = under; t; t = t.o.parent ? this.c.ting.get(t.o.parent.id) ?? null : null) if (t.id === id) return true; return false; }
  /** Glasset som åpningen på det man drar er nærmest i bildet. */
  private naboTing(uten: Set<string>, bunn: Vector2): Ting | null { let b: Ting | null = null, bd = this.beroring ? 56 : 34; for (const t of this.c.ting.values()) { if (uten.has(t.id) || !t.o.mix || !t.view) continue; const m = this.skjerm(t.munning(_a)), dy = this.naa.y - m.y, a = Math.min(Math.hypot(this.naa.x - m.x, this.beroring && dy < 0 ? dy * 0.6 : dy), Math.hypot(this.naa.x + bunn.x - m.x, (dy + bunn.y) * (dy + bunn.y < 0 ? 0.6 : 0.9))); if (a < bd) { bd = a; b = t; } } return b; } // Også når det er bunnen av glasset man holder, som er rett over åpningen. Fingeren dekker glasset, så den treffer ofte litt over.
  private kanHelle(t: Ting, u: Ting | null): boolean { const o = t.o, n = u?.o; return !!u && !!n?.mix && !!t.view && !!o.mix && o.mix.volume > 0.05 && o.state.kran === undefined && !['gassproyte', 'byrette'].includes(o.type) && !o.state.invertert && (!!profilAv(n) || utstyr(n.type).tags.includes('trakt')) && !['gassproyte', 'byrette', 'glasskar', 'kyvette'].includes(n.type) && !n.state.invertert && this.c.world.ledigVolum(n) > 0.05; }
  private virkning(t: Ting, u: Ting) { const m = mulige(this.c.world, t.id, u.id).find((x) => !['hell', 'pipetter', 'plasser', 'filtrer'].includes(x.action.a)); return m ?? null; }
  private broplass(d: Extract<Modus, { m: 'drar' }>): [Ting, Ting] | null { if (d.t.o.type !== 'saltbro' || d.t.o.state.fra) return null; const L = [...this.c.ting.values()].filter((t) => t.o.type === 'begerglass' && t.o.mix && t.o.mix.volume > 1).map((t) => ({ t, a: Math.hypot(t.object.position.x - d.x, t.object.position.z - d.z) })).filter((x) => x.a < 0.2).sort((a, b) => a.a - b.a); return L.length > 1 ? [L[0].t, L[1].t] : null; }

  private sett(d: Extract<Modus, { m: 'drar' }>) {
    const w = this.c.world, t = d.t, o = t.o; if (!w.objekt(o.id)) return; this.ut.velg(o.id); const bro = this.broplass(d);
    if (bro) { this.gjor({ a: 'koble', fra: bro[0].id, til: bro[1].id, med: 'saltbro' }); this.fraHer(t, 0.45); return; }
    if (d.spor) { const a = this.gjor({ a: 'plasser', id: o.id, i: d.spor.i, slot: d.spor.slot }); if (a.avbrutt) this.tilbake(t); else { this.fraHer(t, 0.28); this.c.lyd.spill(t.view ? 'glass' : 'klikk', { styrke: 0.2, pan: this.c.pan(t.object.position) }); } return; }
    if (d.under) { const v = this.virkning(t, d.under); if (v) { if (o.parent) { this.fraHer(t, 0.3); } const a = this.gjor(v.action); if (a.avbrutt || !w.erOpptatt(o.id)) this.tilbake(t); else t.styrt = null; return; } }
    const a = this.gjor(o.parent ? { a: 'løsne', id: o.id, til: [d.x, d.z] } : { a: 'flytt', id: o.id, til: [d.x, d.z] }); this.fraHer(t, a.avbrutt ? 0.55 : 0.26); if (!a.avbrutt) this.landing = { t, om: 0.24 };
  }
  private landing: { t: Ting; om: number } | null = null;

  private startHelling(d: Extract<Modus, { m: 'drar' }>, til: Ting) {
    const w = this.c.world, o = d.t.o, V = o.mix!.volume, p = d.t.object.position, q = d.t.object.quaternion; if (o.parent) { this.gjor({ a: 'løsne', id: o.id, til: [d.x, d.z] }); }
    const u = _a.set(0, 1, 0).applyQuaternion(q); w.rt(o.id).anim = undefined; w.rt(o.id).holdt = { pos: [p.x, p.y, p.z], quat: [q.x, q.y, q.z, q.w], opp: [u.x, u.y, u.z] };
    const trakt = utstyr(til.o.type).tags.includes('trakt') && !!til.o.state.filterpapir, a = this.gjor(trakt ? { a: 'filtrer', fra: o.id, trakt: til.id } : { a: 'hell', fra: o.id, til: til.id, varighet: 1.2 + klem(V / 9, 2.5, 9) }); d.t.styrt = null;
    if (a.avbrutt || a.ferdig) { w.rt(o.id).holdt = undefined; d.over = -1e9; this.grip(d); return; } this.modus = { m: 'heller', t: d.t, til, akt: a, x: this.naa.x, y: this.naa.y, fra: d };
  }
  private stoppHelling(m: Extract<Modus, { m: 'heller' }>) { if (!m.akt.ferdig) this.c.world.avbryt(m.akt, ''); }

  // ---------------------------------------------------------------- ledninger og slanger

  private avst(k: Kontakt) { return this.skjerm(k.ende.getWorldPosition(_a)).distanceTo(this.naa); }
  private naerKontakt(x: number, y: number, r: number, ikke?: Kontakt): Kontakt | null { _n.set(x, y); const m = _n.clone(); let b: Kontakt | null = null, bd = r; for (const k of this.kabler.kontakter()) { if (ikke && (k.ende === ikke.ende || (ikke.med === 'slange') !== (k.med === 'slange'))) continue; const d = this.skjerm(k.ende.getWorldPosition(_a)).distanceTo(m); if (d < bd) { bd = d; b = k; } } return b; }
  /** Kontakten ledningen fra `fra` skal til når man trykker her: den nærmeste, eller den beste på tingen man traff. */
  private andreEnde(fra: Kontakt): Kontakt | null {
    const k = this.naerKontakt(this.naa.x, this.naa.y, this.beroring ? 34 : 18, fra); if (k) return k; const t = this.treff(this.naa.x, this.naa.y)?.t; if (!t || t.id === fra.id) return null;
    return this.kabler.kontakter().filter((q) => q.id === t.id && (q.med === 'slange') === (fra.med === 'slange')).sort((a, b) => this.avst(a) - this.avst(b))[0] ?? null;
  }
  private venter: Kontakt | null = null;
  private startKobling(k: Kontakt) { const ende = k.ende.getWorldPosition(new Vector3()); this.modus = { m: 'kobler', k, kabel: this.kabler.forhaandsvis(k.ende, ende, k.med, k.navn), ende, naer: null }; }
  private koble(a: Kontakt, b: Kontakt) { const navn = (k: Kontakt) => (['ror', 'kabel'].includes(k.navn) ? undefined : k.navn); const r = this.gjor({ a: 'koble', fra: a.id, til: b.id, med: a.med, kontaktFra: navn(a), kontaktTil: navn(b) }); if (!r.avbrutt) this.c.lyd.spill('klikk', { styrke: 0.35, pan: this.c.pan(b.ende.getWorldPosition(_a)) }); }
  private kobler(m: Extract<Modus, { m: 'kobler' }>) {
    m.naer = this.naerKontakt(this.naa.x, this.naa.y, this.beroring ? 40 : 26, m.k); if (m.naer?.id === m.k.id && (this.avst(m.naer) > 16 || this.avst(m.k) < 10)) m.naer = null; if (m.naer) m.naer.ende.getWorldPosition(m.ende); else { const g = this.treff(this.naa.x, this.naa.y, undefined, 0), s = m.k.ende.getWorldPosition(_b); if (g) m.ende.copy(g.p); else { const n = this.c.kamera.getWorldDirection(new Vector3()), q = this.straal(this.naa.x, this.naa.y).ray.intersectPlane(new Plane().setFromNormalAndCoplanarPoint(n, s.clone()), _a); if (q) m.ende.copy(q); m.ende.y = Math.max(0.01, m.ende.y); } }
    m.kabel.update(m.k.ende, m.ende); this.vis(m.naer ? `${stor(m.k.tekst)} til ${m.naer.tekst}` : m.k.med === 'slange' ? 'Dra slangen til et glass eller en annen propp' : `Ledning fra ${m.k.tekst}`);
  }

  // ---------------------------------------------------------------- hvert bilde

  private hintTil = 0;
  private vis(t: string | null) { this.hint.hidden = !t; if (t && this.hint.textContent !== t) this.hint.textContent = t; }

  /** Før tingene plasseres. */
  oppdater(dt: number) {
    const m = this.modus; if (m?.m === 'drar') this.drar(m, dt); else if (m?.m === 'kobler') this.kobler(m);
    else if (m?.m === 'heller') { const d = m.akt.data; if (m.akt.ferdig) { this.modus = null; this.vis(null); } else this.vis(`${tekstTall(d.overfort ?? 0, (d.overfort ?? 0) < 10 ? 0.1 : 1)} mL i ${this.c.world.navnB(m.til.id)}\nSlipp for å stoppe`); }
    if (this.landing && (this.landing.om -= dt) <= 0) { const t = this.landing.t; this.landing = null; if (this.c.ting.has(t.id)) this.c.lyd.spill(t.view ? 'glass' : 'klikk', { styrke: 0.16, pan: this.c.pan(t.object.position) }); }
    if (this.venter && (!this.c.ting.has(this.venter.id) || this.ut.mal())) this.venter = null;
    if (!m && this.venter) { this.vis(`${this.beroring ? 'Trykk' : 'Klikk'} på det ${this.venter.med === 'slange' ? 'slangen' : 'ledningen'} fra ${this.venter.tekst} skal til`); this.hintTil = performance.now() + 120; }
    if (!m && !this.hint.hidden && performance.now() > this.hintTil) this.vis(null);
    const R = this.lerret.getBoundingClientRect(); if (!this.hint.hidden) { const b = this.hint.offsetWidth; this.hint.style.transform = `translate(${klem(this.naa.x - R.left + 18, 8, R.width - b - 8)}px, ${Math.max(8, this.naa.y - R.top - (this.beroring ? 74 : 40))}px)`; }
    this.peking(dt); this.merk();
  }
  private peking(dt: number) {
    this.hoverTid += dt; if (this.modus) { if (this.modus.m !== 'trykk') this.lerret.style.cursor = this.modus.m === 'dreier' || this.modus.m === 'drar' ? 'grabbing' : ''; return; } if (this.hoverTid < 0.05) return; this.hoverTid = 0;
    this.hover = this.inne && !this.beroring ? this.treff(this.naa.x, this.naa.y) : null; this.ut.pek(this.hover && this.hint.hidden ? this.hover.t.id : null, this.naa.x, this.naa.y); this.lerret.style.cursor = this.hover ? (this.hover.del && (this.feltVed(this.hover) || /^(bryter|knapp|velger|blad|arm)/.test(this.hover.del)) ? 'pointer' : 'grab') : '';
  }
  /** Ringer over kontaktene på det man peker på, har valgt, eller kan koble til. */
  private merk() {
    const m = this.modus, fra = m?.m === 'kobler' ? m.k : !m || m.m === 'trykk' ? this.venter : null, valgt = this.ut.valgt(), L: Kontakt[] = []; if (!this.ut.laast()) for (const k of m && m.m !== 'kobler' && m.m !== 'trykk' ? [] : this.kabler.kontakter()) { if (fra) { if (k.ende !== fra.ende && (k.med === 'slange') === (fra.med === 'slange')) L.push(k); } else if (k.id === valgt || k.id === this.hover?.t.id || (this.inne && !this.beroring && this.avst(k) < 26)) L.push(k); }
    this.kontakter = L; const F = this.kam.fri, R = this.lerret.getBoundingClientRect(), naer = m?.m === 'kobler' ? m.naer : L.reduce<Kontakt | null>((b, k) => (this.avst(k) < 13 && (!b || this.avst(k) < this.avst(b)) ? k : b), null);
    while (this.merker.length < L.length) { const e = document.createElement('div'); e.className = 'kontakt'; this.lag.append(e); this.merker.push(e); }
    this.merker.forEach((e, i) => { const k = L[i]; e.hidden = !k; if (!k) return; const s = this.skjerm(k.ende.getWorldPosition(_a)); if (s.x < R.left + F.venstre || s.x > R.right - F.hoyre || s.y > R.bottom - F.bunn) { e.hidden = true; return; } e.style.translate = `${(s.x - R.left).toFixed(1)}px ${(s.y - R.top).toFixed(1)}px`; e.dataset.pol = this.c.world.objekt(k.id)?.type === 'lyspaere' ? '' : k.navn.startsWith('pluss') ? '+' : k.navn === 'minus' ? '-' : ''; e.classList.toggle('naer', naer?.ende === k.ende); });
    if (!m && naer && this.inne && !this.venter) { this.lerret.style.cursor = 'crosshair'; this.vis(`Dra ut en ${naer.med === 'slange' ? 'slange' : 'ledning'} fra ${naer.tekst}`); this.hintTil = performance.now() + 120; this.ut.pek(null); }
  }
  dispose() { for (const f of this.meldAv) f(); this.lag.remove(); }
}
const stor = (s: string) => (/^[a-zæøå][A-ZÆØÅ]/.test(s) ? s : s.charAt(0).toUpperCase() + s.slice(1));
