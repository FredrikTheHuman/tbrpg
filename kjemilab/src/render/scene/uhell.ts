/**
 * Uhellene på skjermen: følger World.uhell og state.knust og viser dem. Glasset erstattes av skårene sine, det som velter, faller over
 * kanten og triller, og proppen flyr til den faller ned der verden sier at den ligger.
 */
import { Group, Quaternion, Vector3 } from 'three';
import type { Pose, WorldEvent } from '../../lab/types.ts';
import type { Uhell } from '../../lab/uhell.ts';
import { profileRadius } from '../../lab/profiles.ts';
import { Straale, type Plate, type Vaeskefarge } from '../effects/index.ts';
import { Skaar } from '../vessel/skaar.ts';
import { klem, mykt, tilQ, tilV, type Ctx } from './felles.ts';
import { Forlop, type Forlopsdata, type Glass } from './forlop.ts';
import type { Ting } from './ting.ts';

const OPP = new Vector3(0, 1, 0), _p = new Vector3(), _v2 = new Vector3(), _q = new Quaternion(), _q2 = new Quaternion(), _v = new Vector3(), VANN: Vaeskefarge = { sigma: [0.0045, 0.0009, 0.0004], turbiditet: 0, spredfarge: [1, 1, 1] };
/** Systemet ber om lite bevegelse: ingen rykk i kameraet og et mykere glimt. */
export const liteBevegelse = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Et glass som tippes over kanten av bunnen, slår ned og triller litt. */
interface Fall { t: Ting; p0: Vector3; q0: Quaternion; p1: Vector3; q1: Quaternion; kant: Vector3; akse: Vector3; tid: number; rull: number; r: number; T: number; sagt: boolean }
/** En propp eller et lokk som skytes ut. */
interface Kast { t: Ting; p0: Vector3; q0: Quaternion; p1: Vector3; q1: Quaternion; v: number; tid: number; T: number; akse: Vector3; sprett: number; start: number }

export class Uhellscene {
  readonly gruppe = new Group();
  private forlop = new Map<Uhell, Forlop>(); private sett = new WeakSet<Uhell>(); private lose = new Map<string, Skaar>(); private fall: Fall[] = []; private kast: Kast[] = []; private klokke = 0; private sisteBlink = -9;
  /** Hvor mye kameraet skal ristes nå, 0–1. */
  rist = 0;
  constructor(readonly c: Ctx) { this.gruppe.name = 'uhell'; c.scene.add(this.gruppe); }

  hendelse(e: WorldEvent) { if (e.type === 'handling' && e.activity.action.a === 'rydd-opp' && e.fase === 'start') { const id = e.activity.action.id; for (const [u, f] of this.forlop) if (id === undefined || u.kilde === id || u.knust.includes(id)) f.toerk(); } }
  /** Har det meste falt til ro, så det er tid for å lese om det? */
  rolig(u: Uhell) { const f = this.forlop.get(u); return !f || f.tau > f.rolig; }

  private skjold(u: Uhell): Plate | null {
    const o = u.skjermetAv?.map((id) => this.c.world.objekt(id)).find((x) => !!x); if (!o) return null; const P = this.c.world.worldPose(o.id); _v.set(0, 0, 1).applyQuaternion(tilQ(P, _q)); return { x: P.pos[0], z: P.pos[2], nx: _v.x, nz: _v.z, halvB: 0.17, h: 0.4 };
  }
  /** Kalles før tingene flyttes. Da står glassene fortsatt der de sto rett før det smalt, med det de hadde i seg. */
  forst() {
    const { c } = this, w = c.world; if (this.film) return;
    for (const u of w.uhell) {
      if (this.sett.has(u)) continue; this.sett.add(u); const k = c.ting.get(u.kilde), alder = w.t - u.t, sted = u.arsak === 'alkalimetall' && k?.fx.metallbit ? k.fx.metallbit.toArray() as [number, number, number] : u.sted, lag = k?.vist?.lag.at(-1);
      const glass = (t: Ting | undefined): Glass | null => (t?.view ? { id: t.id, profil: t.view.profile, p: t.object.position.clone(), q: t.object.quaternion.clone() } : null), kg = glass(k);
      const d: Forlopsdata = { u: { ...u, sted }, kar: kg && { ...kg, flate: k!.object.localToWorld(_v.set(0, k!.view!.flate.y, 0)).y, r: Math.max(0.004, k!.view!.flate.r) }, knuste: u.knust.map((id) => glass(c.ting.get(id))).filter((x): x is Glass => !!x), plate: this.skjold(u), vaeske: lag ? { sigma: lag.sigma, turbiditet: lag.turbiditet, spredfarge: lag.spredfarge } : VANN, enkel: c.enkel, rolig: liteBevegelse() }, f = new Forlop(d); this.data.set(u, d);
      for (const [id, s] of f.skaar) { s.mesh.userData.id = id; this.lose.get(id)?.dispose(); this.lose.delete(id); } this.forlop.set(u, f); this.gruppe.add(f.gruppe);
      if (alder > 2.5) { f.lydtegn.length = 0; f.hopp(alder); continue; }
      for (const id of u.veltet) { const t = c.ting.get(id); if (t && w.objekt(id)?.state.veltet) this.velt(t, u); }
      if (u.slag === 'propp' || u.slag === 'eksplosjon') for (const id of u.veltet) { const t = c.ting.get(id), o = w.objekt(id); if (t && o && !o.state.veltet && !o.state.knust && t.hoyde < 0.2) this.skyt(t, u); }
    }
  }
  // ---------------------------------------------------------------- sakte film
  private data = new WeakMap<Uhell, Forlopsdata>(); private film: Forlop | null = null; private filmU: Uhell | null = null;
  /** Bygger det samme uhellet på nytt, så det kan spilles fra start mens det som ligger på benken, er skjult. */
  startFilm(u: Uhell): boolean {
    const d = this.data.get(u); if (!d) return false; this.sluttFilm(); for (const f of [...this.fall, ...this.kast]) f.t.styrt = null; this.fall = []; this.kast = [];
    this.film = new Forlop(d); this.film.gruppe.visible = false; this.filmU = u; for (const x of this.gruppe.children) x.visible = false; this.gruppe.add(this.film.gruppe); return true;
  }
  sluttFilm() { if (!this.film) return; this.film.dispose(); this.film = this.filmU = null; for (const x of this.gruppe.children) x.visible = true; }

  private maal(id: string): Pose { const r = this.c.world.rt(id), a = r.anim; r.anim = undefined; const P = this.c.world.worldPose(id); r.anim = a; return P; }
  private velt(t: Ting, u: Uhell) {
    const P = this.maal(t.id), p1 = tilV(P.pos), q1 = tilQ(P), p0 = t.object.position.clone(), q0 = t.object.quaternion.clone(), ut = _v.set(0, 1, 0).applyQuaternion(q1).setY(0).normalize().clone(), p = t.view?.profile, r = p ? p.outer[Math.min(2, p.outer.length - 1)][0] * 0.0095 : t.radius * 0.8;
    this.fall.push({ t, p0, q0, p1, q1, kant: p0.clone().addScaledVector(ut, r), akse: new Vector3().crossVectors(OPP, ut).normalize(), tid: -Math.hypot(p0.x - u.sted[0], p0.z - u.sted[2]) / 12, rull: (u.id + this.fall.length) % 2 ? 1 : -1, r: t.radius, T: 0.2 + 1.3 * t.hoyde, sagt: false });
  }
  private skyt(t: Ting, u: Uhell) {
    const P = this.maal(t.id), p0 = t.object.position.clone(), topp = u.slag === 'propp' ? 0.75 + 1.1 * klem(u.styrke * 1.6) : 0.25 + 1.2 * u.styrke, v = Math.sqrt(2 * 9.81 * topp), p1 = tilV(P.pos), T = (v + Math.sqrt(Math.max(0.01, v * v + 2 * 9.81 * (p0.y - p1.y)))) / 9.81;
    this.kast.push({ t, p0, q0: t.object.quaternion.clone(), p1, q1: tilQ(P), v, tid: 0, T, akse: new Vector3(0.8, 0.1, 0.6).normalize(), sprett: 0, start: 0 });
  }

  /** `fx`: sekunder i verden, `dt`: ekte sekunder. Kalles før tingene plasseres, så det som faller, er på plass i samme bilde. */
  beveg(fx: number) {
    this.fall = this.fall.filter((f) => {
      const t = f.t, o = this.c.world.objekt(t.id); if (!o?.state.veltet || this.c.ting.get(t.id) !== t) { t.styrt = null; return false; } f.tid += fx; const x = Math.max(0, f.tid) / f.T;
      // En stav som faller: sakte i starten, så stadig fortere. Deretter et lite hopp, og så triller det seg i ro.
      const etter = Math.max(0, f.tid - f.T), th = (Math.PI / 2) * (x < 1 ? 0.14 * x + 0.86 * x ** 3 : 1 - 0.07 * Math.max(0, Math.sin((etter / 0.13) * Math.PI)) * Math.exp(-etter / 0.07)), b = mykt(0, 1, klem(etter / 0.9 + (x > 0.55 ? (x - 0.55) * 0.4 : 0)));
      _q.setFromAxisAngle(f.akse, th); const S = t.styrt ?? (t.styrt = { p: new Vector3(), q: new Quaternion(), wp: 160, wq: 120 }); S.p.copy(f.p0).sub(f.kant).applyQuaternion(_q).add(f.kant); S.q.copy(_q).multiply(f.q0); S.p.lerp(f.p1, b); S.q.slerp(f.q1, b);
      const s = f.rull * 0.028 * Math.sin(etter * 4.2) * Math.exp(-etter * 1.5) * klem(etter * 6), a = _v.crossVectors(OPP, f.akse); S.p.addScaledVector(f.akse, s); S.q.premultiply(_q2.setFromAxisAngle(a, -s / Math.max(0.008, f.r)));
      if (!f.sagt && x >= 1) { f.sagt = true; this.c.lyd.spill(t.view ? 'klirr' : 'metall', { styrke: 0.55, pan: this.c.pan(S.p) }); }
      if (etter < 3) return true; t.styrt = null; return false;
    });
    this.kast = this.kast.filter((k) => {
      const t = k.t; if (this.c.ting.get(t.id) !== t || t.styrt && t.styrt.wp !== 161) return false; k.tid += fx; const S = t.styrt ?? (t.styrt = { p: new Vector3(), q: new Quaternion(), wp: 161, wq: 120 }), G = 9.81, x = klem(k.tid / k.T); S.p.lerpVectors(k.p0, k.p1, x);
      if (k.tid < k.T) { S.p.y = k.p0.y + k.v * k.tid - (G / 2) * k.tid ** 2; S.q.setFromAxisAngle(k.akse, 9 * k.tid).multiply(k.q0); return true; }
      if (!k.start) { k.start = k.tid; k.q0.setFromAxisAngle(k.akse, 9 * k.T).multiply(_q.copy(k.q0)); this.c.lyd.spill('klikk', { styrke: 0.7, pan: this.c.pan(k.p1) }); }
      const e = k.tid - k.start, T1 = 0.34, T2 = 0.18, h = e < T1 ? 0.14 * 4 * (e / T1) * (1 - e / T1) : e < T1 + T2 ? 0.04 * 4 * ((e - T1) / T2) * (1 - (e - T1) / T2) : 0; S.p.y = k.p1.y + h; S.q.slerpQuaternions(k.q0, k.q1, mykt(0, 1, klem(e / (T1 + T2)))); if (e < T1 + T2 + 0.1) return true; t.styrt = null; return false;
    });
  }

  /** Punktet på utsiden av et sprukket glass der det lekker, y cm over bunnen. */
  private lekkpunkt(t: Ting, y: number, ut: Vector3): Vector3 { const R = profileRadius(t.view!.profile.outer.slice(1), y) * 0.01, a = 1.15; return t.object.localToWorld(ut.set(R * Math.cos(a), y * 0.01, R * Math.sin(a))); }
  /** Der et søl skal tegnes. Modellen legger det som lekker, midt under glasset, men det samler seg der strålen treffer benken. */
  solsted(x: number, z: number): [number, number] {
    for (const id of this.lekker.keys()) { const t = this.c.ting.get(id); if (!t?.view || Math.hypot(t.object.position.x - x, t.object.position.z - z) > 0.01) continue; const p = this.lekkpunkt(t, 0.3, _p); return [p.x + (p.x - x) * 0.12, p.z + (p.z - z) * 0.12]; }
    return [x, z];
  }
  /** Et sprukket glass lekker gjennom sprekken: en tynn stråle nedover utsiden, og så lenge det er noe igjen over den. */
  private lekk(fx: number) {
    for (const t of this.c.ting.values()) {
      const v = t.view, o = t.o; let s = this.lekker.get(t.id); if (!v || !o.state.sprukket || o.state.knust) { if (s) this.tett(t.id, s); continue; }
      const mL = o.mix?.volume ?? 0, y = Math.min(2.4, v.flate.y * 70), renner = mL > 0.4 && y > 0.3; if (!s && !renner) continue; if (!s) { s = new Straale(); this.lekker.set(t.id, s); this.gruppe.add(s.object); }
      const b = this.lekkpunkt(t, 0.25, _v2), p = this.lekkpunkt(t, y, _p), ux = p.x - t.object.position.x, uz = p.z - t.object.position.z, ul = Math.hypot(ux, uz) || 1, lag = t.vist?.lag.at(-1), rate = renner ? 1.4 : 0; s.utlop(rate, fx);
      s.update(fx, { rate, fraX: p.x, fraY: p.y, fraZ: p.z, tilX: b.x + (0.0015 * ux) / ul, tilY: v.underlag, tilZ: b.z + (0.0015 * uz) / ul, visk: 1, sigma: lag?.sigma ?? VANN.sigma, turbiditet: lag?.turbiditet ?? 0, spredfarge: lag?.spredfarge ?? VANN.spredfarge });
      if (renner) this.c.lyd.sett('helling', `lekk${t.id}`, 0.12, { pan: this.c.pan(p) });
    }
    for (const [id, s] of this.lekker) if (!this.c.ting.has(id)) this.tett(id, s);
  }
  private lekker = new Map<string, Straale>();
  private tett(id: string, s: Straale) { s.object.removeFromParent(); s.dispose(); this.lekker.delete(id); }

  oppdater(fx: number) {
    const { c } = this, w = c.world; this.rist = 0;
    if (this.film) { const tau = w.t - this.filmU!.t; this.film.gruppe.visible = tau > 0; if (tau > this.film.tau) this.film.oppdater(tau - this.film.tau, c.lys, this.film.d.rolig ? 0.12 : 1); for (const t of c.ting.values()) t.skaar = null; return; }
    this.klokke += fx; this.lekk(fx);
    for (const [u, f] of [...this.forlop]) {
      if (!w.uhell.includes(u) || f.borte) { f.dispose(); this.forlop.delete(u); continue; }
      for (const [id, s] of f.skaar) if (!w.objekt(id)?.state.knust) { s.dispose(); f.skaar.delete(id); }
      const for_ = f.tau, ny = for_ === 0 && fx > 0; let demp = f.d.rolig ? 0.12 : 1; if (ny && f.d.u.slag === 'eksplosjon') { if (this.klokke - this.sisteBlink < 0.8) f.svak = 0.15; else this.sisteBlink = this.klokke; } demp *= f.svak;
      if (for_ < f.slutt + 0.5 || f.torkes) f.oppdater(fx, c.lys, demp); if (!f.d.rolig && for_ < 1) this.rist = Math.max(this.rist, u.slag === 'eksplosjon' ? f.styrkeNaa : 0);
      for (const l of f.lydtegn) if (l.t >= for_ && l.t < f.tau) c.lyd.spill(l.navn, { styrke: l.styrke, pan: c.pan(_p.set(...f.d.u.sted)) });
    }
    // Skår fra en benk som er hentet fram igjen: uhellet er ikke lagret, så de bare ligger der.
    for (const t of c.ting.values()) {
      if (!t.o.state.knust || !t.view) { t.skaar = null; continue; } let m = this.lose.get(t.id)?.mesh ?? null; for (const f of this.forlop.values()) m = f.skaar.get(t.id)?.mesh ?? m;
      if (!m) { const P = this.maal(t.id), p = tilV(P.pos), s = new Skaar(t.view.profile, { p, q: tilQ(P) }, { styrke: 0.6, senter: p.clone().setY(p.y + 0.02), enkel: c.enkel, fro: t.id.length * 7 + 1 }); s.sett(1e3); s.mesh.userData.id = t.id; this.lose.set(t.id, s); this.gruppe.add(s.mesh); m = s.mesh; } t.skaar = m;
    }
    for (const [id, s] of this.lose) if (!w.objekt(id)?.state.knust) { s.dispose(); this.lose.delete(id); }
  }
  dispose() { for (const f of this.forlop.values()) f.dispose(); for (const s of this.lose.values()) s.dispose(); for (const s of this.lekker.values()) s.dispose(); this.gruppe.removeFromParent(); }
}
