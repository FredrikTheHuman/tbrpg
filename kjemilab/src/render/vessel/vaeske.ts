/**
 * Væsken i én beholder i bevegelse: kobler karets stilling i verden til bølgefeltet (skvulp.ts), legger feltet og veggfukten
 * i teksturer, og lager sprut og luftbobler når det går hardt for seg. VesselView eier én av disse.
 */
import { ClampToEdgeWrapping, DataTexture, DataUtils, HalfFloatType, LinearFilter, Quaternion, RepeatWrapping, RGBAFormat, Vector3, type Group, type Matrix4, type Object3D } from 'three';
import { fastsumVist, nivaa, type Fastsum } from '../../chem/nivaa.ts';
import type { LiquidLayerVisual, VesselVisual } from '../../chem/types.ts';
import { heightAt, profileRadius, type GlassProfile, type P2 } from '../../lab/profiles.ts';
import { Bobler } from '../effects/bobler.ts';
import { Profil, slump, ugjennomsiktig } from '../effects/felles.ts';
import { Draaper } from '../effects/vaeske.ts';
import { STEG, type KarUniforms, type KjerneUniforms } from './karmateriale.ts';
import { Bolgefelt, FELTKANT, FILMPUNKTER, type Bevegelse, type Lag } from './skvulp.ts';

const _p = new Vector3(), _w = new Vector3(), _q = new Quaternion(), _d = new Quaternion(), _s = new Vector3(), _l = new Vector3();
/** Hånd og glass har masse: bevegelsen glattes litt, så musehakk ikke blir til hammerslag. rad/s. */
const TREG = 75;
/** Hva som får væsken til å rotere når VesselVisual.omroring > 0. Ved svinging og risting er det glassets egen bevegelse. */
export type Rorer = 'magnet' | 'stav' | 'glasset';
const halv = DataUtils.toHalfFloat;

/** Lag nedenfra med tykkelse og radius. Tettheten følger av fasen: olje over vann, tunge løsemidler under. */
export function lagdata(inner: readonly P2[], lag: readonly LiquidLayerVisual[], fast?: Fastsum): Lag[] {
  let s = 0, y0 = inner[0][1]; const n = lag.length;
  return lag.map((l, i) => {
    s += l.volume; const y = heightAt(inner, fast ? nivaa(s, fast, i === n - 1) : s), R = Math.max(0.12, profileRadius(inner, y)), upolar = l.fase === 'upolar';
    // Smalner karet av, regnes dybden i væsken som volum delt på flaten.
    const h = Math.min(4 * R + (y - y0), l.volume / (Math.PI * R * R)); y0 = y;
    const rho = upolar ? (i === n - 1 ? 0.78 : 1.35) : 1; return { h, R, rho, nu: (0.01 * Math.max(0.2, l.visk || 1)) / rho, sig: (upolar ? 26 : 71) / rho };
  });
}

export class Vaeskebevegelse {
  felt: Bolgefelt;
  /** Turtall på rørermagneten. null: regnes ut fra omrøringen (1 = 900 o/min). */
  rpm: number | null = null;
  rorer: Rorer = 'magnet';
  /** Dråper i lufta. Ligger i verden, ikke i glasset; pipelinen legger dem i scenen. */
  sprut: Draaper | null = null;
  /** Luft som er revet med ned i væsken. Ligger i beholderens gruppe. */
  luft: Bobler | null = null;
  private tekstur!: DataTexture; private data!: Uint16Array; private film: DataTexture; private filmData = new Uint16Array(FILMPUNKTER * 4);
  private x = new Vector3(); private v = new Vector3(); private o = new Vector3(); private forrigeQ = new Quaternion(); private startet = false; private yaw = 0; private vol = -1;
  private b: Bevegelse = { ax: 0, ay: 0, az: 0, bx: 0, bz: 0 }; private skrevet = false; private r = slump(31); private rest = 0; private luftRest = 0; private profil: Profil | null = null;
  private niva = 0; private topp = 0; private n = 0; private R = 1; private opp = new Vector3(0, 1, 0); private M: Matrix4 | null = null; private sigma: readonly [number, number, number] = [0, 0, 0]; private stralt = 0;

  constructor(private readonly profile: GlassProfile, private readonly gruppe: Group, private readonly k: KjerneUniforms, private readonly u: KarUniforms) {
    this.felt = this.lagFelt();
    this.film = new DataTexture(this.filmData, FILMPUNKTER, 1, RGBAFormat, HalfFloatType); this.film.minFilter = this.film.magFilter = LinearFilter; this.film.wrapS = RepeatWrapping; this.film.needsUpdate = true; u.uFilm.value = this.film;
  }
  private lagFelt(): Bolgefelt {
    const { felt: N, xi } = STEG.v, f = this.profile.form; this.tekstur?.dispose();
    this.data = new Uint16Array(N * N * 4); const t = (this.tekstur = new DataTexture(this.data, N, N, RGBAFormat, HalfFloatType)); t.minFilter = t.magFilter = LinearFilter; t.wrapS = t.wrapT = ClampToEdgeWrapping; t.needsUpdate = true;
    this.k.uFelt.value = t; this.skrevet = false;
    return new Bolgefelt(N, xi, f?.type === 'u' ? { a: f.a, r: f.r, L: 2 * f.a * Math.PI * 0.5 + 12 } : null);
  }
  /** Volumriktig nivå for det øverste laget langs loddlinjen, settes av VesselView før steg(). */
  settNiva(niva: number, opp: Vector3) { this.niva = niva; this.opp.copy(opp); }

  /** Bølgehøyden regnet med: lokal høyde (cm) til flaten over (x, z), også når glasset er skrått. */
  hoyde(x: number, z: number): number { const u = this.opp, e = this.skrevet ? this.felt.ved(x / this.R, z / this.R) : 0; return (this.niva + e - x * u.x - z * u.z) / Math.max(0.3, u.y); }

  /** Dråpe eller stråle treffer flaten. pos i verden (m), mL, fart i m/s. Gir ringer, krater og dønning. */
  treff(pos: Vector3, mL: number, fart: number, bredde = 0.62 * Math.cbrt(mL / 0.05) * 0.55) {
    const c = this.senter(_w), x = (pos.x - c.x) * 100, z = (pos.z - c.z) * 100;
    this.felt.treff(x, z, mL, fart * 100, Math.max(0.2, bredde));
  }
  /**
   * Kalles hvert bilde så lenge en stråle treffer: trykket fra den er ujevnt, så flaten koker litt rundt treffpunktet.
   * En kraftig stråle går ned gjennom flaten og river med seg luft. Bare en del av trykket virker på selve flaten.
   */
  straale(pos: Vector3, mLs: number, fart: number, dt: number) {
    const r = this.r, V = (mLs * dt) / (1 + (mLs * fart * 100) / (110 * Math.min(4, this.R) ** 2)); if (mLs * dt <= 0) return;
    _p.set(pos.x + (r() - 0.5) * 0.004, pos.y, pos.z + (r() - 0.5) * 0.004); this.treff(_p, V, fart * (0.35 + 1.3 * r()), 0.45);
    this.stralt = Math.min(1, this.stralt + dt * 6); this.riv(mLs * Math.max(0, fart - 0.6) * 5 * dt, pos, fart * 0.35);
  }
  private senter(ut: Vector3) { return ut.set(0, this.topp / 100, 0).applyMatrix4(this.M ?? this.gruppe.matrixWorld); }

  /** antall (kan være brøk) luftbobler rundt pos (verden, m). */
  private riv(antall: number, pos: Vector3, ned: number) {
    this.luftRest += antall; let k = Math.min(12, Math.floor(this.luftRest)); this.luftRest -= Math.floor(this.luftRest); if (k <= 0 || this.R < 0.9 || this.profile.form) return;
    if (!this.luft) { this.profil ??= new Profil(this.profile.inner); this.luft = new Bobler(this.profil, { maks: 160, fro: 5, tett: ugjennomsiktig(this.profile.material) }); this.luft.flate = (x, z) => this.hoyde(x * 100, z * 100) / 100; this.luft.strom = (x, y, z, ut) => this.rotasjon(x, y, z, ut); this.gruppe.add(this.luft.object); }
    const r = this.r; _l.copy(pos); this.gruppe.worldToLocal(_l);
    while (k-- > 0) this.luft.tilsett(_l.x + (r() - 0.5) * 0.008, Math.max(this.profile.inner[0][1] / 100 + 0.002, _l.y - 0.002 - r() * 0.012), _l.z + (r() - 0.5) * 0.008, 0.35 + 1.5 * r() * r(), ned * (0.4 + r()));
  }
  /** Rotasjonen i væsken, m/s: som et hjul i kjernen, avtagende utover. */
  private rotasjon(x: number, _y: number, z: number, ut: { x: number; z: number }) { const k = this.felt.kjerne / 100, w = this.felt.spinn / (1 + (x * x + z * z) / (4 * k * k)); ut.x = -z * w; ut.z = x * w; }

  steg(v: VesselVisual, lag: readonly LiquidLayerVisual[], q: Quaternion, dt: number) {
    const p = this.profile, inner = p.inner, F = (this.felt.N !== STEG.v.felt ? (this.felt = this.lagFelt()) : this.felt), k = this.k, u = this.u, n = lag.length, M = (this.M = this.gruppe.matrixWorld);
    const fast = fastsumVist(v.faste), vol = nivaa(lag.reduce((a, l) => a + l.volume, 0), fast), ld = lagdata(inner, lag, fast), topp = n ? heightAt(inner, vol) : inner[0][1]; this.n = n; this.topp = topp; this.R = p.form?.type === 'u' ? p.form.a + p.form.r : n ? ld[n - 1].R : 1;
    F.settKar(ld);
    // Dreining om loddlinjen (sving-vri-oppdeling), så bølgene står stille i rommet når glasset vris.
    this.yaw = 2 * Math.atan2(q.y, q.w);
    this.akselerasjon(M, q, dt, Math.abs(vol - this.vol) > 0.2 * Math.max(1, vol)); this.vol = vol;
    if (n && dt > 0 && !p.stempel) {
      const dybde = topp - inner[0][1], R = this.R, omr = v.omroring, magnet = this.rorer !== 'glasset' && omr > 0.02 && p.form?.type !== 'u';
      // Fri virvel med kjerne: v = Γr/(r² + a²) gir dybden Ω²a²/g. Væsken henger etter magneten, mer jo seigere den er.
      const W = (this.rpm ?? omr * 900) * (2 * Math.PI / 60), a = Math.min(0.42 * R, 0.95), seig = 1 / (1 + ld[n - 1].nu * 6), We = W * 0.62 * seig * Math.min(1, 2 * R / (dybde + 0.5)) ** 0.35;
      const virvel = magnet ? Math.min(dybde * 0.96, (We * a) ** 2 / 981 * (this.rorer === 'stav' ? 0.5 : 1)) : 0;
      const antall = Math.max(1, Math.ceil(dt / 0.02));
      for (let i = 0; i < antall; i++) F.steg(dt / antall, this.b, { virvel, kjerne: a * (1 + 0.3 * Math.min(1, virvel / 3)), spinn: magnet ? We * 0.45 : 0 });
      const kok = v.bobler.kilde === 'koking' ? Math.min(1, v.bobler.rate * 0.12) : Math.min(0.35, v.bobler.rate * 0.05);
      F.uro(dt, Math.min(1, kok + (magnet ? 0.5 * omr * omr : 0)));
      this.sigma = lag[n - 1].sigma; this.voldsomt(dt, magnet && virvel > dybde * 0.8 ? (virvel / dybde - 0.8) * 5 : 0, dybde);
      if (!p.form && !v.faste.some((f) => f.soyle)) this.brus(dt, v.bobler.rate, v.skum.mL);
    }
    if (F.aktiv && n) {
      const tut = Math.max(0.05, inner[inner.length - 1][1] - topp - 0.12); F.skriv(this.yaw, tut, topp - inner[0][1] - 0.05); this.last(F);
      const b = 0.5 / (FELTKANT * this.R), Ri = n > 1 ? ld[n - 2].R : this.R; k.uFeltK.value.set(b, 0.5 / (FELTKANT * Ri), 1 / F.N); k.uFeltG.value.set(F.bunn[0], F.topp[0], F.bunn[1], F.topp[1]); this.skrevet = true;
    } else { if (this.skrevet) k.uFeltG.value.set(0, 0, 0, 0); this.skrevet = false; k.uFeltK.value.set(0, 0, 0); }
    if (n && dt > 0 && !p.form) {
      const o = this.opp; F.stegFilm(dt, (fi, e) => {
        let y = topp; const c = Math.cos(fi) * o.x + Math.sin(fi) * o.z; for (let i = 0; i < 2; i++) y = (this.niva + e - profileRadius(inner, y) * c) / Math.max(0.3, o.y); return Math.min(y + 0.1, inner[inner.length - 1][1] - 0.05);
      });
      if (F.filmAktiv) { for (let i = 0; i < this.filmData.length; i++) this.filmData[i] = halv(Math.max(-1000, F.film[i])); this.film.needsUpdate = true; }
      u.uFilmK.value.x = F.filmAktiv ? ld[n - 1].nu / 981 : 0;
    } else if (!n) u.uFilmK.value.x = 0;
    this.sprut?.update(dt, { takt: 0, maalY: 0, y: this.senter(_w).y + 0.05, x: _w.x, z: _w.z, sigma: this.sigma, turbiditet: n ? lag[n - 1].turbiditet : 0, spredfarge: n ? lag[n - 1].spredfarge : [1, 1, 1] });
    if (this.luft) { this.luft.update(dt, { rate: 0, overflate: this.hoyde(0, 0) / 100, sigma: this.sigma, turbiditet: n ? lag[n - 1].turbiditet : 0, visk: n ? lag[n - 1].visk : 1, n: n ? lag[n - 1].n : 1.333 }); }
    this.stralt = Math.max(0, this.stralt - dt * 2);
  }
  /** Beveget flaten seg nok i dette bildet til at lyset på benken må regnes på nytt? */
  get bolger() { return this.skrevet && this.felt.topp[0] - this.felt.bunn[0] > 0.05; }

  private last(F: Bolgefelt) { const a = F.felt, d = this.data; for (let i = 0; i < a.length; i++) d[i] = halv(a[i]); this.tekstur.needsUpdate = true; }

  /** Akselerasjonen til midten av flaten og vinkelakselerasjonen, ut fra hvor glasset er i verden. */
  private akselerasjon(M: Matrix4, q: Quaternion, dt: number, hopp: boolean) {
    const b = this.b, x = this.senter(_p); b.ax = b.ay = b.az = b.bx = b.bz = 0;
    if (!this.startet || hopp) { this.x.copy(x); if (!this.startet) { this.v.set(0, 0, 0); this.o.set(0, 0, 0); this.forrigeQ.copy(q); } this.startet = true; if (hopp) return; }
    if (dt <= 0) return;
    if (_l.subVectors(x, this.x).length() > 0.12 + 5 * dt) { this.x.copy(x); this.v.set(0, 0, 0); this.o.set(0, 0, 0); this.forrigeQ.copy(q); return; } // flyttet av programmet, ikke av en hånd
    // Kritisk dempet følger, løst eksakt.
    const e = Math.exp(-TREG * dt), vx = this.v.x, vy = this.v.y, vz = this.v.z;
    for (const c of ['x', 'y', 'z'] as const) { const d = this.x[c] - x[c], j = this.v[c] + TREG * d; this.x[c] = x[c] + (d + j * dt) * e; this.v[c] = (this.v[c] - TREG * j * dt) * e; }
    b.ax = ((this.v.x - vx) / dt) * 100; b.ay = ((this.v.y - vy) / dt) * 100; b.az = ((this.v.z - vz) / dt) * 100;
    _d.copy(q).multiply(this.forrigeQ.invert()); this.forrigeQ.copy(q); if (_d.w < 0) _d.set(-_d.x, -_d.y, -_d.z, -_d.w);
    const f = (1 - Math.exp(-TREG * 0.6 * dt)), ox = this.o.x, oz = this.o.z; this.o.x += ((2 * _d.x) / dt - ox) * f; this.o.z += ((2 * _d.z) / dt - oz) * f;
    b.bx = (this.o.x - ox) / dt; b.bz = (this.o.z - oz) / dt;
  }

  /** Bratte topper slår over: små dråper fra kammen og bobler som rives ned. Dyp virvel suger luft ned til magneten. */
  private voldsomt(dt: number, sug: number, dybde: number) {
    const kr = this.felt.krone, R = this.R, r = this.r; if (R < 0.9) return;
    if (sug > 0) { this.senter(_w); _w.y -= (dybde - 0.4) / 100; this.riv(60 * sug * dt, _w, 0.05); }
    const over = kr.bratt - 0.8; if (over <= 0) return;
    const c = this.senter(_s), mot = kr.v < 0 ? kr.fi + Math.PI : kr.fi, f = mot + (r() - 0.5) * 0.9, d = (R * 0.86) / 100;
    this.riv(26 * Math.min(1.5, over) * dt, _w.set(c.x + Math.cos(f) * d, c.y + (kr.a * 0.6) / 100, c.z + Math.sin(f) * d), 0.12);
    const v = Math.abs(kr.v) / 100; this.rest += 34 * Math.min(1.4, over) * Math.min(1, v * 3) * dt;
    while (this.rest >= 1) {
      this.rest -= 1; this.sprut ??= this.lagSprut(); const g = mot + (r() - 0.5) * 1.1, D = d * (0.75 + 0.25 * r()), opp = 0.25 + v * (0.7 + 0.8 * r()), ut = 0.02 + 0.1 * r();
      this.sprut.slipp(c.x + Math.cos(g) * D, c.y + (kr.a * (0.8 + 0.4 * r()) + 0.15) / 100, c.z + Math.sin(g) * D, 0.0006 + 0.006 * r() ** 3, Math.cos(g) * ut - Math.sin(g) * (r() - 0.5) * 0.2, opp, Math.sin(g) * ut + Math.cos(g) * (r() - 0.5) * 0.2);
    }
  }
  /** Når bobler sprekker, kaster de opp små dråper. Det synes når det bruser kraftig, og ikke når et skum som varer, ligger over (mL gass per s og mL skum). */
  private brus(dt: number, rate: number, skum: number) {
    const R = this.R, q = rate / (Math.PI * R * R); if (q < 0.6 || skum > 5 * rate) return; // q er farten gassen løfter flaten med, cm/s
    const r = this.r; this.rest += Math.min(30, 9 * (q - 0.6)) * dt;
    while (this.rest >= 1) {
      this.rest -= 1; this.sprut ??= this.lagSprut(); const c = this.senter(_s), g = r() * 6.283, D = Math.sqrt(r()) * R * 0.0085, ut = 0.16 * r() * r(), opp = 0.35 + 0.95 * r() * Math.min(1, 0.5 + q / 8);
      this.sprut.slipp(c.x + Math.cos(g) * D, c.y + Math.min(0.02, skum / (Math.PI * R * R) / 100) + 0.0015, c.z + Math.sin(g) * D, 0.0004 + 0.0014 * r() ** 2, Math.cos(g) * ut, opp, Math.sin(g) * ut);
    }
  }
  private lagSprut() {
    const s = new Draaper(), inner = this.profile.inner, H = inner[inner.length - 1][1];
    s.kollisjon = (x, y, z, rad, vy) => {
      _l.set(x, y, z); this.gruppe.worldToLocal(_l).multiplyScalar(100); const l = Math.hypot(_l.x, _l.z); if (_l.y > H || _l.y < 0 || l > this.profile.outer[this.profile.outer.length - 1][0] + 1) return false;
      if (l > profileRadius(inner, _l.y) - rad * 100) { // blir hengende på veggen
        const i = (Math.round((Math.atan2(_l.z, _l.x) / (2 * Math.PI)) * FILMPUNKTER) + FILMPUNKTER) % FILMPUNKTER, F = this.felt.film, o = i * 4; if (_l.y > F[o] && _l.y - F[o] < 1.6) { F[o] = _l.y; F[o + 1] = 0.4; F[o + 2] = 0.004; F[o + 3] = 1; this.felt.filmAktiv = true; } return true;
      }
      if (vy < 0 && _l.y < this.hoyde(_l.x, _l.z)) { this.treff(_w.set(x, y, z), Math.min(0.02, (4 / 3) * Math.PI * (rad * 100) ** 3), -vy, 0.25); return true; }
      return false;
    };
    return s;
  }
  strom(y: number): readonly [number, number] { const [a, b] = this.felt.strom(this.topp - y), c = Math.cos(this.yaw), s = Math.sin(this.yaw); return [a * c - b * s, a * s + b * c]; }
  get verdensting(): Object3D[] { return this.sprut ? [this.sprut.object] : []; }
  dispose() { this.tekstur.dispose(); this.film.dispose(); this.sprut?.object.removeFromParent(); this.sprut?.dispose(); this.luft?.dispose(); this.profil?.dispose(); }
}

