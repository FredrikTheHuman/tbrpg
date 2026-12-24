/**
 * Det utstyret er koblet til hele tiden: gasslangen fra hver bunsenbrenner til et utløp på en av gasskranene, og nettledningen fra alt
 * med strekkavlaster (ankeret «nett») over bakkanten av benken. En kjøler som er i bruk, har to vannslanger: inn nederst fra vannkrana, og
 * ut øverst og ned i vasken. De er bare til å se på: de er ikke med i labverdenen, kan ikke velges, og er ikke i veien for noe.
 *
 * Veien regnes ut i legging.ts, og bare når noe er flyttet slik at den må endres. Mens den ene enden bæres, følger slangen etter og siger
 * på plass. Ligger alt stille, gjøres ingenting, og bildet tegnes ikke på nytt.
 */
import { BufferAttribute, BufferGeometry, Group, Mesh, MeshStandardMaterial, Vector3, type Object3D } from 'three';
import { ANCHORS, MODELL_INFO } from '../../lab/anchors.ts';
import { utstyr } from '../../lab/catalog.ts';
import { profileRadius } from '../../lab/profiles.ts';
import type { ObjId } from '../../lab/types.ts';
import { Straale } from '../effects/index.ts';
import { klem, type Ctx } from './felles.ts';
import { fordelUtlop, HENGENDE, INNSTUSS, KRANER, LAV, legg, leggVann, sirkel, utenfor, UTLOP, VANNENDER, VANNPUNKTER, VASK, type Brenner, type Ende3, type Hinder2, type Hinder3, type Linje, type P2, type P3 } from './legging.ts';
import { vannmateriale, type Vannmat } from './vannslange.ts';
import type { Ting } from './ting.ts';

/** Rød gummislange 13 mm, rund nettledning 6,4 mm og klar vannslange 11 mm. `enkel` er delingen på de laveste nivåene. */
const SLAG = {
  slange: { r: 0.0065, n: 48, stivhet: 0.064, rett: 0.024, sider: 12, ledd: 3, enkel: [8, 2] },
  nett: { r: 0.0032, n: 30, stivhet: 0.035, rett: 0.004, sider: 8, ledd: 3, enkel: [6, 2] },
  vanninn: { r: 0.0055, n: VANNPUNKTER - HENGENDE, stivhet: 0.05, rett: 0.02, sider: 12, ledd: 2, enkel: [8, 1] },
  vannut: { r: 0.0055, n: VANNPUNKTER - HENGENDE, stivhet: 0.05, rett: 0.02, sider: 12, ledd: 2, enkel: [8, 1] },
} as const;
/** Slangen er trædd så langt inn på stussen på brenneren og på kranen. */
const INNPAA = 0.017, INNKRAN = 0.024;
/** Fra vannet settes på til det renner i vasken, s. */
const FYLT = 3.1;
const FOTPLATE = 0.0155, _v = new Vector3(), _d = new Vector3();

/** Bøyelig rør som bygges om på stedet. En slange (`ender`) har tykkere, lukkede ender. En ledning ender i en gummiring i bakplata. */
class Ror {
  readonly geo = new BufferGeometry(); private pos: Float32Array; private nor: Float32Array; private langs: Float32Array | null = null; private nr = 0; /** Lengden, m. */ L = 0;
  /** `vid`: så mye videre slangen er der den er trædd på vannkrana. Vannslanger har også avstanden langs slangen med. */
  constructor(readonly ledd: number, readonly r: number, readonly m: number, readonly del: number, readonly ender: boolean, readonly vid = 0) {
    const n = (ledd - 1) * del + 5, idx: number[] = []; this.pos = new Float32Array(n * m * 3); this.nor = new Float32Array(n * m * 3);
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < m; j++) { const a = i * m + j, b = i * m + ((j + 1) % m), c = a + m, d = b + m; idx.push(a, b, c, b, d, c); }
    this.geo.setAttribute('position', new BufferAttribute(this.pos, 3)); this.geo.setAttribute('normal', new BufferAttribute(this.nor, 3)); this.geo.setIndex(idx); if (vid) this.geo.setAttribute('aLangs', new BufferAttribute((this.langs = new Float32Array(n * m * 4)), 4));
  }
  private vei = 0;
  private ring(p: Vector3, r: number, a: Vector3, b: Vector3, flat: Vector3 | null) {
    const { m, pos, nor, langs, t } = this; let k = this.nr++ * m * 3; if (langs) for (let j = 0, q = (k / 3) * 4; j < m; j++, q += 4) { langs[q] = t.x; langs[q + 1] = t.y; langs[q + 2] = t.z; langs[q + 3] = this.vei; }
    for (let j = 0; j < m; j++, k += 3) {
      const w = (j / m) * 2 * Math.PI, c = Math.cos(w), s = Math.sin(w), x = a.x * c + b.x * s, y = a.y * c + b.y * s, z = a.z * c + b.z * s;
      pos[k] = p.x + x * r; pos[k + 1] = p.y + y * r; pos[k + 2] = p.z + z * r; nor[k] = flat ? flat.x : x; nor[k + 1] = flat ? flat.y : y; nor[k + 2] = flat ? flat.z : z;
    }
  }
  private p = new Vector3(); private f = new Vector3(); private t = new Vector3(); private a = new Vector3(0, 0, 1); private b = new Vector3(); private n = new Vector3();
  bygg(X: readonly Vector3[]) {
    const { ledd, del, r, ender, p, t, a, b, n } = this, N = (ledd - 1) * del; this.nr = 0; a.set(0, 0, 1); let vei = 0;
    const punkt = (i: number, ut: Vector3) => { // Catmull–Rom
      const k = Math.min(ledd - 2, Math.floor(i / del)), s = i / del - k, s2 = s * s, s3 = s2 * s, h = (q: number) => X[klem(q, 0, ledd - 1)];
      return ut.set(0, 0, 0).addScaledVector(h(k - 1), -0.5 * s3 + s2 - 0.5 * s).addScaledVector(h(k), 1.5 * s3 - 2.5 * s2 + 1).addScaledVector(h(k + 1), -1.5 * s3 + 2 * s2 + 0.5 * s).addScaledVector(h(k + 2), 0.5 * s3 - 0.5 * s2);
    };
    const L = (this.L = X.reduce((s, q, i) => (i ? s + q.distanceTo(X[i - 1]) : 0), 0));
    for (let i = 0; i <= N; i++) {
      punkt(Math.min(N, i + 1), t); punkt(Math.max(0, i - 1), n); t.sub(n).normalize(); a.addScaledVector(t, -a.dot(t)); if (a.lengthSq() < 1e-8) a.set(1, 0, 0).addScaledVector(t, -t.x); a.normalize(); b.crossVectors(t, a);
      punkt(i, p); if (i) vei += p.distanceTo(this.f); this.f.copy(p); this.vei = vei; const kant = Math.min(vei, L - vei), R = ender ? r * (1 + 0.07 * klem((0.03 - kant) / 0.008) + Math.max(0, this.vid - 1.07) * klem((0.036 - L + vei) / 0.012)) : r; // utvidet der den sitter på stussen
      if (ender && !i) { n.copy(t).negate(); this.ring(p, 0.0036, a, b, n); this.ring(p, R * 0.93, a, b, n); p.addScaledVector(t, 0.0007); }
      if (ender && i === N) { p.addScaledVector(t, -0.0007); this.ring(p, R, a, b, null); p.addScaledVector(t, 0.0007); this.ring(p, R * 0.93, a, b, t); this.ring(p, 0.0036, a, b, t); } else this.ring(p, R, a, b, null);
      if (!ender && i === N) { n.set(0, 0, -1); a.set(1, 0, 0); b.set(0, 1, 0); p.z -= 0.0045; this.ring(p, R, a, b, n); this.ring(p, 0.0088, a, b, n); p.z += 0.0008; this.ring(p, 0.0102, a, b, null); p.z += 0.006; this.ring(p, 0.0102, a, b, null); }
    }
    for (const k of this.langs ? ['position', 'normal', 'aLangs'] : ['position', 'normal']) this.geo.getAttribute(k).needsUpdate = true; this.geo.computeBoundingSphere(); this.geo.computeBoundingBox();
  }
}

type Slag = keyof typeof SLAG;
/** Rekkefølgen de legges i, og festet på modellen. */
const ORDEN: readonly Slag[] = ['nett', 'slange', 'vannut', 'vanninn'], ANKER: Record<Slag, string> = { nett: 'nett', slange: 'slange', vannut: 'vann_ut', vanninn: 'vann_inn' };
const erVann = (s: Slag): s is 'vanninn' | 'vannut' => s === 'vanninn' || s === 'vannut';
/** To slanger på samme kjøler må ha hver sin nøkkel. */
const nokkelTil = (id: ObjId, s: Slag): string => (erVann(s) ? `${id}/${s}` : id);
interface Fast extends Linje { id: ObjId; slag: Slag; /** Retningen stussen på kjøleren peker, og materialet til slangen. */ d3?: P3; vann?: Vannmat; utlop?: number; ende: Ende3; /** Der festet var da veien ble regnet ut. */ fra: P3; mal: Vector3[]; naa: Vector3[]; vist: Vector3[]; ror: Ror; mesh: Mesh; rolig: boolean; forbi: boolean; lavt: number; tid: number; fro: number; punkter: Vector3[] }

/** Glass, mat, planter og alt som har stoff i eller på seg, går slangen utenom uansett hvor lavt det er. Verktøy, papir og foten på stativet kan den ligge over. */
const skalStaaFritt = (t: Ting): boolean => { const d = utstyr(t.o.type); return !!t.view || (!!t.o.mix && !t.o.mix.isEmpty) || d.tags.some((x) => x === 'mat' || x === 'plante' || x === 'sonde') || t.modell === 'dryppebrett'; };
/** Det som er i veien for en slange på benken, sett ovenfra. */
export function hindreFor(t: Ting): Hinder2[] { const H = benkhindre(t); if (H.length && skalStaaFritt(t)) for (const h of H) h.topp = Math.max(h.topp, LAV + 0.001); return H; }
function benkhindre(t: Ting): Hinder2[] {
  const o = t.object, p = o.position; if (p.y > 0.02 || t.styrt || t.o.type === 'ark') return [];
  o.updateWorldMatrix(true, false); const e = o.matrixWorld.elements, I = MODELL_INFO[t.modell], P = t.view?.profile;
  if (t.modell === 'trefot') return [90, 210, 330].map((g) => { const a = (g * Math.PI) / 180; _v.set(0.081 * Math.cos(a), 0, 0.081 * Math.sin(a)).applyMatrix4(o.matrixWorld); return sirkel(_v.x, _v.z, 0.01); });
  if (P && e[5] > 0.95) { const U = [...P.outer].sort((a, b) => a[1] - b[1]); let r = 0; for (let y = 0.2; y < 6; y += 0.4) if (y < P.height) r = Math.max(r, profileRadius(U, y) * 0.01); return [sirkel(p.x, p.z, P.height < 6 ? t.radius : r, t.view!.hoyde)]; }
  if (t.modell === 'bunsenbrenner' || (!I && !P)) return [sirkel(p.x, p.z, t.radius, t.hoyde)];
  const R = t.radius, nett = ANCHORS[t.modell]?.nett, lo = I ? [...I.min] : [-R, 0, -R], hi = I ? [...I.max] : [R, t.hoyde, R]; if (nett) lo[2] = nett[2] + 0.012;
  const midt = _v.set((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2).applyMatrix4(o.matrixWorld), akser = [0, 1, 2].map((k) => ({ x: e[k * 4], y: e[k * 4 + 1], z: e[k * 4 + 2], h: (hi[k] - lo[k]) / 2 })).sort((a, b) => Math.abs(a.y) - Math.abs(b.y)), [a, b, c] = akser, l = Math.hypot(a.x, a.z) || 1;
  const kasse = (topp: number): Hinder2 => ({ x: midt.x, z: midt.z, ux: a.x / l, uz: a.z / l, hx: a.h, hz: b.h, r: 0, topp });
  if (t.modell !== 'stativ') return [kasse(midt.y + c.h)];
  const fot = kasse(FOTPLATE), s = t.inst!.anker('stang_bunn')?.getWorldPosition(new Vector3()) ?? p; return [fot, sirkel(s.x, s.z, 0.0075)];
}
/** Kranene og stussene på dem. */
const FASTE: readonly Hinder2[] = KRANER.flatMap(([x, z]) => [sirkel(x, z, 0.03), { x, z, ux: 1, uz: 0, hx: 0.08, hz: 0.004, r: 0.004, topp: 0.08 }]);

export class Faste {
  readonly gruppe = new Group(); /** Øker når noe har lagt seg et nytt sted, så løse ledninger kan legge seg over. */ versjon = 0;
  /** Hvor åpne håndtakene på gasskranene er, i samme rekkefølge som UTLOP. */ readonly kraner = UTLOP.map(() => 0);
  private liste = new Map<string, Fast>(); private utlop = new Map<ObjId, number>(); private hindre: Hinder2[] = []; private nokkel = ''; private sett = ''; private tid = 9; private enkel = false;
  /** Det andre som står på benken og ikke er utstyr. */ andre: () => Hinder2[] = () => [];
  private mat = { slange: new MeshStandardMaterial({ name: 'kabel:gass', color: 0xa8492a, roughness: 0.74 }), nett: new MeshStandardMaterial({ name: 'kabel:nett', color: 0x17181a, roughness: 0.52 }) };
  constructor(readonly c: Ctx, private readonly settKran: (nr: number, aapen: number) => void = () => {}) { this.gruppe.name = 'faste'; c.scene.add(this.gruppe); }

  /** Det som ligger på benken nå. */
  linjer(): Iterable<Linje & { id: ObjId; utlop?: number }> { return this.liste.values(); }
  /** Slangen eller ledningen som sitter på tingen. */
  nett(id: ObjId): Mesh[] { return [...this.liste.values()].filter((f) => f.id === id).map((f) => f.mesh); }
  get rolig(): boolean { for (const f of this.liste.values()) if (!f.rolig || f.forbi) return false; return true; }

  /** Velger utløp til brennerne og snur dem, så stussen peker mot krana slangen går til. Kalles før tingene får plassen sin i bildet. */
  fordel() {
    const B: Brenner[] = [], w = this.c.world, L = [...this.c.ting.values()].filter((t) => t.o.type === 'bunsenbrenner' && t.inst && t.object.visible !== false);
    for (const t of L) { const r = w.rt(t.id), [x, , z] = t.styrt ? t.styrt.p.toArray() : w.worldPose(t.id).pos; B.push({ id: t.id, x, z, loftet: !!t.styrt || !!r.holdt || !!r.anim }); }
    if (B.length || this.utlop.size) this.utlop = fordelUtlop(B, this.utlop);
    L.forEach((t, i) => { const n = this.utlop.get(t.id); t.snudd = n !== undefined && !t.o.state.veltet && UTLOP[n].x > B[i].x; });
  }

  oppdater(dt: number, straks = false) {
    const alle: [Ting, Slag][] = [];
    for (const t of this.c.ting.values()) {
      if (!t.inst || t.object.visible === false) continue;
      if (ANCHORS[t.modell]?.nett) alle.push([t, 'nett']); else if (t.o.type === 'bunsenbrenner') alle.push([t, 'slange']);
      else if (t.o.type === 'liebigkjoler' && ['kjoler', 'munn', 'kjeft'].includes(t.o.parent?.slot ?? '') && (straks || t.iRo || this.liste.has(nokkelTil(t.id, 'vannut')))) alle.push([t, 'vannut'], [t, 'vanninn']);
    }
    this.handtakene(dt, straks);
    for (const [id, f] of this.liste) if (!alle.some(([t, s]) => nokkelTil(t.id, s) === id && s === f.slag)) { this.fjern(f); this.liste.delete(id); }
    if (!alle.length) { this.nokkel = this.sett = ''; this.vannet(dt, straks); return; }
    if (this.enkel !== this.c.enkel) this.byttDeling();
    this.omgivelsene(dt, straks || alle.some(([t, s]) => !this.liste.has(nokkelTil(t.id, s))));
    alle.sort((a, b) => ORDEN.indexOf(a[1]) - ORDEN.indexOf(b[1])); let igjen = straks ? 99 : 1; const for_: Fast[] = [];
    for (const [t, slag] of alle) {
      const S = SLAG[slag], a = t.inst!.anker(ANKER[slag]); if (!a) continue; const nr = slag === 'slange' ? this.utlop.get(t.id) : undefined; let f = this.liste.get(nokkelTil(t.id, slag));
      const ny = !f; if (!f) f = this.lag(t.id, slag); this.festet(a, slag === 'slange' ? INNPAA : erVann(slag) ? INNSTUSS : 0, f.ende); if (erVann(slag)) f.d3 = [_d.x, _d.y, _d.z]; f.tid += dt;
      const flyttet = avst(f.ende.p, f.fra), byttet = f.utlop !== nr; f.utlop = nr; if (byttet) f.forbi = true;
      const venter = flyttet > 5e-5; // festet er på vei, eller står et annet sted enn veien er regnet ut fra
      if (ny || ((f.forbi || venter) && igjen > 0 && (straks || !venter || f.tid > (t.iRo ? 0.02 : 0.08)))) {
        igjen--; const foer = [...f.mal]; this.nyVei(f, S, for_, ny || (byttet && !straks)); if (ny || straks || byttet) f.mal.forEach((p, i) => f!.naa[i].copy(p));
        if (t.iRo || ny || straks) { this.versjon++; for (const g of this.liste.values()) if (g !== f && !for_.includes(g) && (naer(g, f.mal, f.r) || naer(g, foer, f.r))) g.forbi = true; }
      }
      for_.push(f); this.flytt(f, dt);
    }
    this.vannet(dt, straks);
  }

  /** Hvor lenge vannet har stått på i hver kjøler, s. Først fylles slangen inn, så kappa, så slangen ut, og så renner det i vasken. */
  private paa = new Map<ObjId, number>(); private straale: Straale | null = null; private strom = 0;
  private vannet(dt: number, straks: boolean) {
    let renner: Fast | null = null, gaar = false; const L = [...this.liste.values()].filter((f) => f.vann); for (const id of this.paa.keys()) if (!L.some((f) => f.id === id)) this.paa.delete(id);
    for (const f of L) {
      const paa = !!this.c.world.objekt(f.id)?.state.vann; let t = this.paa.get(f.id); if (f.slag === 'vannut' || t === undefined) { t = t === undefined || straks ? (paa ? 9 : 0) : klem(paa ? t + dt : Math.min(t, FYLT) - 2 * dt, 0, 9); this.paa.set(f.id, t); }
      const u = f.vann!.uVann.value, S = f.ror.L + 0.01, k = f.slag === 'vanninn' ? klem(t / 0.9) : klem((t - 2.1) / (FYLT - 2.1)); if (f.slag === 'vanninn') { u[0] = k ? S * (1 - k) - 0.01 : 9; u[1] = S; } else { u[0] = -0.01; u[1] = k ? S * k : -1; } if (paa) gaar = true; if (f.slag === 'vannut' && paa && t >= FYLT) renner = f;
    }
    if (gaar) this.strom = (this.strom + 0.42 * dt) % 210; for (const f of L) f.vann!.uStrom.value = f.slag === 'vanninn' ? 420 - this.strom : 210 + this.strom; // inn: mot stussen. ut: fra den
    const R = renner as Fast | null; if (!R && !this.straale?.object.visible) return; if (!this.straale) { this.straale = new Straale(); this.c.scene.add(this.straale.object); }
    const s = this.straale, e = R?.vist.at(-1), rate = R ? 14 : 0; s.utlop(rate, dt); if (e) Object.assign(s.p, { fraX: e.x, fraY: e.y, fraZ: e.z, tilX: e.x + 0.004, tilY: VASK.bunn + 0.002, tilZ: e.z + 0.002 }); s.update(straks && R ? 1 : dt, { rate });
  }
  private kappa(id: ObjId): { a: P3; b: P3; r: number } { const o = this.c.ting.get(id)!.object, p = (y: number): P3 => { const q = o.localToWorld(new Vector3(0, y, 0)); return [q.x, q.y, q.z]; }; return { a: p(0), b: p(0.36), r: 0.0146 }; }
  /** Det som henger eller står et stykke over benken, og som slangene skal gå klar av på vei ned. */
  private iLufta(kjoler: ObjId): Hinder3[] {
    const ut: Hinder3[] = []; for (const t of this.c.ting.values()) if (t.id !== kjoler && t.object.visible !== false && t.object.position.y > 0.02 && !['klemme', 'kolbeklemme', 'byretteklemme', 'stativring'].includes(t.o.type)) { const p = t.object.position; ut.push({ x: p.x, z: p.z, r: t.radius, y0: p.y, y1: p.y + t.hoyde }); } return ut;
  }

  private handtakene(dt: number, straks: boolean) {
    const maal = this.kraner.map(() => 0); for (const [id, nr] of this.utlop) { const o = this.c.world.objekt(id); if (o?.state.tent) maal[nr] = 1; }
    maal.forEach((m, i) => { const x = this.kraner[i]; if (x === m) return; const y = straks || Math.abs(m - x) < 0.004 ? m : x + (m - x) * (1 - Math.exp(-dt * 9)); this.kraner[i] = y; this.settKran(i, y); });
  }
  /** Er noe satt ned eller tatt bort? Da må de slangene som ikke lenger ligger riktig, legges på nytt. */
  private omgivelsene(dt: number, straks: boolean) {
    this.tid += dt; if (this.tid < 0.12 && !straks) return; this.tid = 0; let n = ''; const L: Ting[] = [];
    for (const t of this.c.ting.values()) if (!t.styrt && t.object.position.y < 0.02) { L.push(t); const p = t.object.position; n += `${t.id}${p.x.toFixed(3)}${p.z.toFixed(3)}${t.object.rotation.y.toFixed(2)};`; }
    const andre = this.andre(); for (const h of andre) n += `${h.x.toFixed(3)},${h.z.toFixed(3)};`;
    if (n === this.nokkel) { this.sett = n; return; } if (n !== this.sett && !straks) { this.sett = n; return; } // vent til det står
    this.nokkel = this.sett = n; this.hindre = [...FASTE, ...L.flatMap(hindreFor), ...andre]; for (const f of this.liste.values()) if (this.maaFlyttes(f)) f.forbi = true;
  }
  private lavt(f: Pick<Fast, 'mal' | 'r'>): number { let s = 0; for (const h of this.hindre) if (h.topp <= LAV) for (const p of f.mal) if (utenfor(h, p.x, p.z) < f.r * 0.6) s += h.topp; return s; }
  private maaFlyttes(f: Fast): boolean {
    for (const h of this.hindre) if (h.topp > LAV) for (let i = 3; i < f.mal.length - 3; i++) { const p = f.mal[i]; if (p.y > -0.001 && (!f.vann || p.y - f.r < h.topp) && utenfor(h, p.x, p.z) < f.r - 0.001) return true; }
    return Math.abs(this.lavt(f) - f.lavt) > 1e-4;
  }

  private festet(a: Object3D, inn: number, ut: Ende3) {
    a.updateWorldMatrix(true, false); _v.setFromMatrixPosition(a.matrixWorld); _d.set(0, 1, 0).transformDirection(a.matrixWorld); const l = Math.hypot(_d.x, _d.z) || 1; ut.d = [_d.x / l, _d.z / l]; ut.p = [_v.x - _d.x * inn, _v.y - _d.y * inn, _v.z - _d.z * inn];
  }
  private ror(slag: Slag): Ror { const S = SLAG[slag], [m, del] = this.c.enkel ? S.enkel : [S.sider, S.ledd]; return new Ror(S.n + HENGENDE, S.r, m, del, slag !== 'nett', slag === 'vanninn' ? 1.5 : slag === 'vannut' ? 1.07 : 0); }
  /** Kvalitetsnivået er byttet: samme vei, men finere eller grovere rør. */
  private byttDeling() { this.enkel = this.c.enkel; for (const f of this.liste.values()) { f.ror.geo.dispose(); f.ror = this.ror(f.slag); f.mesh.geometry = f.ror.geo; f.ror.bygg(f.vist); } }
  private lag(id: ObjId, slag: Slag): Fast {
    const S = SLAG[slag], n = S.n + HENGENDE, ror = this.ror(slag), V = () => Array.from({ length: n }, () => new Vector3());
    const vann = erVann(slag) ? vannmateriale(S.r) : undefined, mesh = new Mesh(ror.geo, vann?.mat ?? this.mat[slag as 'slange' | 'nett']); mesh.name = 'kabel'; mesh.castShadow = mesh.receiveShadow = true; mesh.raycast = () => {}; this.gruppe.add(mesh);
    let fro = 0; for (const c of nokkelTil(id, slag)) fro = (fro * 31 + c.charCodeAt(0)) % 997; const mal = V();
    const f: Fast = { id, slag, vann, r: S.r, ende: { p: [0, 0, 0], d: [1, 0] }, fra: [9, 9, 9], mal, punkter: mal, naa: V(), vist: V(), ror, mesh, rolig: false, forbi: true, lavt: 0, tid: 9, fro: fro / 997 }; this.liste.set(nokkelTil(id, slag), f); return f;
  }
  private nyVei(f: Fast, S: (typeof SLAG)[Slag], for_: readonly Fast[], frisk: boolean) {
    const u = f.utlop === undefined ? undefined : UTLOP[f.utlop], til: Ende3 | undefined = u && { p: [u.x - u.side * INNKRAN, u.y, u.z], d: [u.side, 0] };
    if (!frisk) { const d = [0, 1, 2].map((k) => f.ende.p[k] - f.fra[k]); f.naa.forEach((p, i) => { const k = this.med(f, i); p.x += d[0] * k; p.y += d[1] * k; p.z += d[2] * k; }); } // der den er på skjermen nå
    const P = erVann(f.slag) ? leggVann({ fra: f.ende.p, d: f.d3!, til: f.slag === 'vanninn' ? 'kran' : 'vask', r: f.r, hindre: this.hindre, luft: this.iLufta(f.id), kappe: this.kappa(f.id), andre: for_, gammel: frisk ? undefined : f.mal.slice(VANNENDER[0], -VANNENDER[1]).map((p): P2 => [p.x, p.z]), fro: f.fro })
      : legg({ fra: f.ende, til, r: f.r, n: til ? S.n + HENGENDE : S.n, stivhet: S.stivhet, rett: S.rett, hindre: this.hindre, andre: for_, gammel: frisk ? undefined : f.mal.map((p): P2 => [p.x, p.z]), fro: f.fro });
    P.forEach((p, i) => f.mal[i].set(p[0], p[1], p[2])); f.fra = [...f.ende.p]; f.forbi = false; f.tid = 0; f.lavt = this.lavt(f); f.rolig = false;
  }
  /** Hvor mye et punkt følger med når festet flyttes, før veien er regnet ut på nytt. */
  private med(f: Fast, i: number): number { const t = klem(1 - i / (f.mal.length * 0.35)); return t * t * (3 - 2 * t); }
  private flytt(f: Fast, dt: number) {
    const e = f.ende.p, d = [e[0] - f.fra[0], e[1] - f.fra[1], e[2] - f.fra[2]], borte = Math.abs(d[0]) + Math.abs(d[1]) + Math.abs(d[2]) > 5e-5; if (f.rolig && !borte) return;
    const k = 1 - Math.exp(-dt * 9); let mest = 0; f.naa.forEach((p, i) => { p.lerp(f.mal[i], k); mest = Math.max(mest, p.distanceToSquared(f.mal[i])); });
    if (mest < 1e-8) { f.naa.forEach((p, i) => p.copy(f.mal[i])); f.rolig = !borte; }
    f.naa.forEach((p, i) => { const q = borte ? this.med(f, i) : 0, x = f.vist[i].copy(p); x.x += d[0] * q; x.y = Math.max(p.y < 0 ? -1 : f.r, p.y + d[1] * q); x.z += d[2] * q; }); f.ror.bygg(f.vist);
  }
  private fjern(f: Fast) { f.mesh.removeFromParent(); f.ror.geo.dispose(); f.vann?.mat.dispose(); for (const g of this.liste.values()) if (g !== f && naer(g, f.mal, f.r)) g.forbi = true; this.versjon++; }
  dispose() { for (const f of this.liste.values()) { f.ror.geo.dispose(); f.vann?.mat.dispose(); } if (this.straale) { this.straale.object.removeFromParent(); this.straale.dispose(); } this.liste.clear(); this.gruppe.removeFromParent(); this.mat.slange.dispose(); this.mat.nett.dispose(); }
}
const avst = (a: P3, b: P3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** Ligger slangen inntil punktene et sted? */
function naer(f: Linje, P: readonly Vector3[], r: number): boolean { const m = (f.r + r + 0.02) ** 2; for (const a of f.punkter) for (const b of P) if ((a.x - b.x) ** 2 + (a.z - b.z) ** 2 < m) return true; return false; }
