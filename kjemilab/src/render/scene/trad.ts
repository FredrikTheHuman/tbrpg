/**
 * Nylontråden: fra hinna mellom de to væskene, opp gjennom glasset til pinsetten, og i bukter fra pinsetten når det er
 * trukket mer enn det er plass til i høyden. På benken legger buktene seg flatt. Hinna selv er en tynn, hvit skive på grensen
 * mellom væskene. Etter omrøring er den borte, og nylonet tegnes som klumper sammen med de andre faste stoffene.
 */
import { fastsumVist, nivaa } from '../../chem/nivaa.ts';
import { BufferAttribute, BufferGeometry, DoubleSide, Matrix4, Mesh, MeshPhysicalMaterial, Vector3 } from 'three';
import { heightAt, profileRadius } from '../../lab/profiles.ts';
import { Slag, type Stykke } from '../vessel/kropper.ts';
import { mykt, type Ctx } from './felles.ts';
import type { Ting } from './ting.ts';

/** Punkter i strekket opp fra hinna, i hver bukt og største antall bukter. */
const OPP = 26, BUKT = 18, MAKS = 16, SIDER = 6, N = OPP + BUKT * MAKS, R = 0.0009;
const tilf = (i: number) => { const x = Math.sin(i * 127.1 + 3.7) * 43758.5453; return x - Math.floor(x); };
const EN = new Matrix4(), _t = new Vector3(), _u = new Vector3(), _w = new Vector3();

class Trad {
  readonly mesh: Mesh<BufferGeometry, MeshPhysicalMaterial>; readonly stykker: Stykke[] = []; brukt = true;
  private P = Array.from({ length: N }, () => new Vector3()); private r = new Float32Array(N); private nokkel = '';
  constructor() {
    const g = new BufferGeometry(), idx: number[] = []; for (const n of ['position', 'normal']) g.setAttribute(n, new BufferAttribute(new Float32Array(N * SIDER * 3), 3));
    for (let i = 0; i < N - 1; i++) for (let j = 0; j < SIDER; j++) { const a = i * SIDER + j, b = i * SIDER + ((j + 1) % SIDER); idx.push(a, b, a + SIDER, b, b + SIDER, a + SIDER); }
    g.setIndex(idx); this.mesh = new Mesh(g, new MeshPhysicalMaterial({ color: 0xf4f2ec, roughness: 0.42, sheen: 0.5, sheenRoughness: 0.4, clearcoat: 0.35, clearcoatRoughness: 0.3 }));
    this.mesh.name = 'nylontråd'; this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.mesh.raycast = () => {}; this.mesh.userData.kjentForm = true;
  }
  /** `fra` er midt på hinna når det trekkes. `spiss` er tuppen av pinsetten, `ut` retningen den peker, og L lengden som er trukket, m. */
  sett(fra: Vector3 | null, spiss: Vector3, ut: Vector3, L: number, kant: number, t: number): void {
    const n = [fra?.y ?? 0, fra?.x ?? 0, spiss.x, spiss.y, spiss.z, ut.x, ut.z, L, fra ? t : 0].map((x) => x.toFixed(4)).join(); if (n === this.nokkel) return; this.nokkel = n;
    const P = this.P, d = fra ? fra.distanceTo(spiss) : 0, rest = Math.max(0, L - d); this.stykker.length = 0;
    for (let i = 0; i < OPP; i++) {
      const q = i / (OPP - 1), u = q * q; // tettest nederst, der hinna løfter seg som et lite telt og snører seg sammen
      if (!fra) { P[i].copy(spiss); this.r[i] = 0; continue; }
      P[i].lerpVectors(fra, spiss, u); const dirr = Math.sin(u * Math.PI) * 0.0012; P[i].x += dirr * Math.sin(t * 2.1 + u * 7); P[i].z += dirr * Math.cos(t * 1.7 + u * 5);
      this.r[i] = R * (1.35 - 0.35 * u) * (1 + 0.16 * Math.sin(u * 60 - t * 5)) + 0.0075 * Math.exp(-(u * d) / 0.0022) * mykt(0, 0.012, d);
    }
    if (fra) for (let i = 0, j = 0; i < OPP - 1 && P[i].y < kant; i = j) { j = Math.min(OPP - 1, i + (i < 9 ? 3 : 6)); this.stykker.push({ a: P[i].clone(), b: P[j].clone(), ra: this.r[i], rb: this.r[j], farge: [0.86, 0.85, 0.81], slag: Slag.matt }); }
    // Buktene: hver går ned, snur og kommer opp igjen til tuppen. Korte ender er like lange som resten rekker til.
    const ant = Math.min(MAKS, Math.ceil(rest / 0.1)), full = ant ? rest / ant / 2 : 0, h0 = Math.min(0.05, full);
    for (let b = 0; b < MAKS; b++) for (let k = 0; k < BUKT; k++) {
      const i = OPP + b * BUKT + k, p = P[i]; if (b >= ant) { p.copy(spiss); this.r[i] = 0; continue; }
      const s = k / (BUKT - 1), a = tilf(b) * 2 * Math.PI, h = h0 * (0.72 + 0.4 * tilf(b + 40)), ned = Math.sin(Math.PI * s) ** 0.8 * h, bred = Math.sin(2 * Math.PI * s) * (0.003 + 0.005 * tilf(b + 80)) * mykt(0.01, 0.05, h) + 0.0022 * Math.sin(b * 2.4) * Math.sin(Math.PI * s);
      p.set(spiss.x + Math.cos(a) * bred, spiss.y - ned, spiss.z + Math.sin(a) * bred); const y0 = 0.0009 + 0.0007 * (b % 4);
      if (p.y < y0) { const over = y0 - p.y, v = Math.atan2(ut.z, ut.x) + (tilf(b + 120) - 0.5) * 2.2 + Math.sin(s * 5 + b) * 0.5; p.x += Math.cos(v) * over * 0.75; p.z += Math.sin(v) * over * 0.75; p.y = y0; } // ligger på benken
      this.r[i] = R * (0.95 + 0.25 * tilf(b * 7 + k));
    }
    this.bygg();
  }
  private bygg() {
    const g = this.mesh.geometry, pos = g.getAttribute('position').array as Float32Array, nor = g.getAttribute('normal').array as Float32Array, P = this.P; _u.set(0, 0, 1);
    for (let i = 0; i < N; i++) {
      _t.copy(P[Math.min(N - 1, i + 1)]).sub(P[Math.max(0, i - 1)]); if (_t.lengthSq() < 1e-14) _t.set(0, 1, 0); _t.normalize(); _u.addScaledVector(_t, -_u.dot(_t)); if (_u.lengthSq() < 1e-6) _u.set(1, 0, 0).addScaledVector(_t, -_t.x); _u.normalize(); _w.crossVectors(_t, _u);
      for (let j = 0; j < SIDER; j++) { const a = (j / SIDER) * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a), k = (i * SIDER + j) * 3; for (let o = 0; o < 3; o++) { const x = _u.getComponent(o) * c + _w.getComponent(o) * s; nor[k + o] = x; pos[k + o] = P[i].getComponent(o) + x * this.r[i]; } }
    }
    for (const a of ['position', 'normal']) g.getAttribute(a).needsUpdate = true;
  }
  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}

/** Nylonhinna mellom vannfasen og den upolare væsken. */
class Hinne {
  readonly mesh: Mesh<BufferGeometry, MeshPhysicalMaterial>; brukt = true;
  constructor(r: number) {
    const q = new BufferGeometry(), RINGER = 22, DELER = 72, P: number[] = [], I: number[] = [];
    for (let i = 0; i <= RINGER; i++) for (let j = 0; j < DELER; j++) { // små folder, mest ut mot veggen der hinna henger fast
      const u = i / RINGER, a = (j / DELER) * 2 * Math.PI, fold = (0.00012 + 0.00035 * u * u) * (Math.sin(a * 9 + u * 7) * Math.sin(u * 21 + a * 2) + 0.6 * Math.sin(a * 17 - u * 13)); P.push(r * u * Math.cos(a), fold * mykt(1, 0.93, u), r * u * Math.sin(a));
      if (i < RINGER) { const b = i * DELER + j, c = i * DELER + ((j + 1) % DELER); I.push(b, c, b + DELER, c, c + DELER, b + DELER); }
    }
    q.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); q.setIndex(I); q.computeVertexNormals();
    this.mesh = new Mesh(q, new MeshPhysicalMaterial({ color: 0xeceae3, roughness: 0.5, sheen: 0.3, side: DoubleSide })); this.mesh.name = 'nylonhinne'; this.mesh.receiveShadow = true; this.mesh.raycast = () => {}; this.mesh.userData.kjentForm = true;
    this.stykker = [{ a: new Vector3(0, -0.00025, 0), b: new Vector3(0, 0.00025, 0), ra: r, rb: r, farge: [0.82, 0.81, 0.77], slag: Slag.matt }];
  }
  readonly stykker: Stykke[];
  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
const NYLON = new Set(['nylon-6.10', 'nylon-6.6']);

export class Trader {
  private liste = new Map<string, Trad>(); private hinner = new Map<string, Hinne>(); private tid = 0;
  constructor(readonly c: Ctx) {}
  /** Det som er nede i glass: trådene i verdensmeter og hinnene rundt sitt eget midtpunkt. */
  *linjer(): Iterable<[Stykke[], Matrix4]> { for (const t of this.liste.values()) if (t.stykker.length) yield [t.stykker, EN]; for (const h of this.hinner.values()) yield [h.stykker, h.mesh.matrixWorld]; }

  oppdater(dt: number) {
    this.tid += dt; for (const t of this.liste.values()) t.brukt = false; const w = this.c.world;
    for (const t of this.c.ting.values()) {
      const cm = (t.o.state.trad as { cm?: number } | undefined)?.cm ?? 0; if (!(cm > 0.05) || !t.inst) continue;
      let s = this.liste.get(t.id); if (!s) { this.liste.set(t.id, (s = new Trad())); this.c.scene.add(s.mesh); } s.brukt = true;
      const spiss = t.punkt('spiss'), ut = _hent(t), a = w.activities.find((x) => x.action.a === 'test' && x.action.verktoy === t.id && x.data.fase === 'trekk'), kar = a && this.c.ting.get((a.action as { i: string }).i), fra = kar && this.skille(kar);
      s.sett(fra ?? null, spiss, ut, cm * 0.01, kar?.view ? kar.object.position.y + kar.view.hoyde : 0, this.tid);
    }
    for (const [id, t] of this.liste) if (!t.brukt) { t.dispose(); this.liste.delete(id); }
    this.hinnene();
  }
  private hinnene() {
    for (const h of this.hinner.values()) h.brukt = false;
    for (const t of this.c.ting.values()) {
      const m = t.o.mix; t.hinne = false; if (!t.view || !m || !m.state.solids.some((l) => NYLON.has(l.sub))) continue;
      const v = this.c.world.visuell(t.id), g = v.faste.reduce((a, f) => a + (NYLON.has(f.sub) ? f.gram : 0), 0); if (v.lag.length < 2 || g < 2e-4 || g > 0.12 || v.omroring > 0.3) continue;
      const y = heightAt(t.view.profile.inner, nivaa(v.lag[0].volume, fastsumVist(v.faste), false)), R = profileRadius(t.view.profile.inner, y) * 0.01 - 0.0004; if (R < 0.003) continue;
      let h = this.hinner.get(t.id); if (!h) { this.hinner.set(t.id, (h = new Hinne(R))); this.c.scene.add(h.mesh); }
      h.brukt = t.hinne = true; t.object.localToWorld(h.mesh.position.set(0, y * 0.01, 0)); h.mesh.updateMatrixWorld(true);
    }
    for (const [id, h] of this.hinner) if (!h.brukt) { h.dispose(); this.hinner.delete(id); }
  }
  /** Midt på grensen mellom de to væskene. */
  private skille(kar: Ting): Vector3 | null {
    if (!kar.view) return null; const { lag, faste } = this.c.world.visuell(kar.id), V = nivaa(lag.length > 1 ? lag[0].volume : (kar.o.mix?.volume ?? 0), fastsumVist(faste), lag.length < 2), y = heightAt(kar.view.profile.inner, V) * 0.01;
    return kar.object.localToWorld(new Vector3(0.002 * Math.sin(this.tid * 0.7), y, 0.002 * Math.cos(this.tid * 0.5)));
  }
  dispose() { for (const t of this.liste.values()) t.dispose(); this.liste.clear(); for (const h of this.hinner.values()) h.dispose(); this.hinner.clear(); }
}
/** Retningen tuppen peker, vannrett. */
function _hent(t: Ting): Vector3 { const a = t.punkt('spiss', new Vector3()), b = t.object.localToWorld(new Vector3(0, 0.1, 0)), v = a.sub(b).setY(0); return v.lengthSq() < 1e-8 ? v.set(1, 0, 0) : v.normalize(); }
