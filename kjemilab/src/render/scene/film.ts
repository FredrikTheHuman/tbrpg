/**
 * Sakte film av et uhell. Scenen husker de siste sekundene bilde for bilde: hvor tingene var tegnet, og hva de hadde i seg. Under
 * avspilling ser resten av scenen en kulisse som svarer som World, men med det som var da. Verden selv står stille og blir ikke rørt.
 */
import { Quaternion, Vector3 } from 'three';
import type { VesselVisual } from '../../chem/types.ts';
import type { Avlesning, LabObject, ObjId, Pose } from '../../lab/types.ts';
import type { Uhell } from '../../lab/uhell.ts';
import type { World } from '../../lab/world.ts';
import type { Ting } from './ting.ts';

const _o = new Vector3();
/** Filmen går i en tidel av farten, fra litt før smellet til det meste har falt ned. */
export const FILMFART = 0.1, FOR = 0.5, ETTER = 1.6;
interface Del { o: LabObject; p: Vector3; q: Quaternion; vis: VesselVisual | null; niva: number; mL: number; les: Avlesning | null; bit: [number, number] | null }
interface Rute { t: number; ting: Map<ObjId, Del>; sol: World['sol']; tubes: World['tubes'] }

/** Husker det siste sekundet hele tiden. Smeller det, blir opptaket gående til røyken har begynt å lette. */
export class Filmrull {
  private ruter: Rute[] = []; private klipp: { u: Uhell; ruter: Rute[] } | null = null;
  ta(w: World, ting: ReadonlyMap<ObjId, Ting>) {
    const siste = this.ruter.at(-1); if (siste && w.t < siste.t) { this.ruter.length = 0; this.klipp = null; } else if (siste && w.t === siste.t) return;
    const r: Rute = { t: w.t, ting: new Map(), sol: w.sol.map((s) => ({ ...s })), tubes: w.tubes.slice() };
    for (const [id, t] of ting) { const o = w.objekt(id); if (o) r.ting.set(id, { o: { ...o, state: { ...o.state } }, p: t.object.position.clone(), q: t.object.quaternion.clone(), vis: o.mix ? w.visuell(id) : null, niva: w.niva(o), mL: w.nivamL(o), les: t.lest, bit: t.fx.bitplass }); }
    this.ruter.push(r); while (this.ruter.length > 2 && this.ruter[0].t < w.t - FOR - 0.4) this.ruter.shift();
    const u = w.uhell.at(-1); if (u && u !== this.klipp?.u && w.t - u.t < 1 && !(this.klipp && u.t < this.klipp.u.t + ETTER)) this.klipp = { u, ruter: this.ruter.filter((x) => x.t < r.t && x.t >= u.t - FOR - 0.1) };
    if (this.klipp && r.t <= this.klipp.u.t + ETTER + 0.1) this.klipp.ruter.push(r);
  }
  /** Er det en film å vise av dette uhellet? */
  har(u: Uhell) { return !!this.klipp && Math.abs(this.klipp.u.t - u.t) < ETTER && this.klipp.ruter.length > 4; }
  film(w: World): Film | null { const k = this.klipp; return k && k.ruter.length > 4 ? new Film(w, k.u, k.ruter) : null; }
}

export class Film {
  /** Verden slik den var. */
  readonly verden: World; /** Sekunder i verden. */ t: number; readonly slutt: number; readonly start: number;
  private i = 0; private naa = new Map<ObjId, Del>(); private objekter = new Map<ObjId, LabObject>(); private rute!: Rute; private rt = new Map<ObjId, unknown>();
  constructor(readonly w: World, readonly u: Uhell, private ruter: readonly Rute[]) {
    this.start = this.t = ruter[0].t; this.slutt = Math.max(u.t + 0.5, ruter.at(-1)!.t); const s = this, fast = <T,>(f: () => T) => ({ get: f, configurable: true });
    this.verden = Object.create(w, {
      objects: fast(() => s.objekter), t: fast(() => s.t), sol: fast(() => s.rute.sol), tubes: fast(() => s.rute.tubes), activities: fast(() => []), uhell: fast(() => []),
      visuell: { value: (id: ObjId) => s.naa.get(id)?.vis ?? w.visuell(id) }, niva: { value: (o: LabObject) => s.naa.get(o.id)?.niva ?? 0 }, nivamL: { value: (o: LabObject) => s.naa.get(o.id)?.mL ?? 0 }, reading: { value: (id: ObjId) => s.naa.get(id)?.les ?? null },
      worldPose: { value: (id: ObjId): Pose => { const d = s.naa.get(id); return d ? { pos: d.p.toArray(), quat: d.q.toArray() as Pose['quat'], opp: _o.set(0, 1, 0).applyQuaternion(d.q).toArray() } : { pos: [0, -5, 0], quat: [0, 0, 0, 1], opp: [0, 1, 0] }; } },
      rt: { value: (id: ObjId) => { let r = s.rt.get(id); if (!r) s.rt.set(id, (r = { ...(w.objekt(id) ? w.rt(id) : { mem: {}, env: {}, stir: 0 }), anim: undefined, holdt: undefined })); return r; } },
    }) as World;
    this.steg(0);
  }
  get andel() { return Math.min(1, (this.t - this.start) / (this.slutt - this.start)); }
  get ferdig() { return this.t >= this.slutt; }
  /** Metallbiten på vannet, mellom to bilder i opptaket. */
  bit(id: ObjId) { return this.naa.get(id)?.bit ?? null; }
  /** dt i ekte sekunder. Gir sekundene som gikk i verden. */
  steg(dt: number): number {
    const for_ = this.t; this.t = Math.min(this.slutt, this.t + dt * FILMFART); const R = this.ruter; while (this.i < R.length - 2 && R[this.i + 1].t <= this.t) this.i++;
    const a = R[this.i], b = R[this.i + 1], x = Math.min(1, Math.max(0, (this.t - a.t) / Math.max(1e-6, b.t - a.t))), nyRute = this.rute !== a; this.rute = a; if (nyRute) { this.objekter.clear(); this.naa.clear(); }
    for (const [id, d] of a.ting) {
      const e = b.ting.get(id), n = nyRute ? { ...d, p: new Vector3(), q: new Quaternion() } : this.naa.get(id)!; if (nyRute) { this.naa.set(id, n); this.objekter.set(id, d.o); }
      if (!e) { n.p.copy(d.p); n.q.copy(d.q); continue; } n.p.lerpVectors(d.p, e.p, x); n.q.slerpQuaternions(d.q, e.q, x); n.bit = d.bit && e.bit ? [d.bit[0] + (e.bit[0] - d.bit[0]) * x, d.bit[1] + (e.bit[1] - d.bit[1]) * x] : d.bit;
    }
    return this.t - for_;
  }
}
