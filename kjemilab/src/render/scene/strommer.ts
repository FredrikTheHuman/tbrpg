/** Væske i lufta: stråler og dråper fra en tut til glasset under, med ringer, fargesky og bunnfall der de treffer. */
import { Vector3 } from 'three';
import type { Mixture } from '../../chem/mixture.ts';
import type { RGB } from '../../chem/types.ts';
import { anker, profilAv } from '../../lab/catalog.ts';
import { stralefarge } from '../../lab/transfer.ts';
import { Draaper, Straale } from '../effects/index.ts';
import { Lyd } from '../lyd.ts';
import { klem, type Ctx } from './felles.ts';
import type { Ting } from './ting.ts';

export interface Farge { sigma: RGB; turbiditet: number; farge: RGB; spredfarge?: RGB }
interface Sky { sigma: RGB; turbiditet: number; spred: RGB; felling: boolean; /** Hvor mye lenger skyen holder: nær omslaget bruker den lang tid på å bli borte. */ liv: number; /** Fargen oppstår i møtet, og er ikke bare to farger som blandes. */ reaktiv: boolean }
const _m = new Vector3(), _l = new Vector3(), _r = new Vector3();

export class Utlop {
  private readonly straale = new Straale(); private readonly draaper = new Draaper();
  private til: Ting | null = null; private sky: Sky | null = null; private skyTid = -9; private samlet = 0; private stille = 0; private etter = -1; private sisteDr = 3;
  /** Retningen væsken har når den forlater kanten, i verden. */
  readonly kast = new Vector3();
  brukt = true;
  constructor(readonly c: Ctx, readonly nokkel: string) {
    c.scene.add(this.straale.object, this.draaper.object);
    this.draaper.vedTreff = (x, y, z, mL) => { const t = this.til; if (!t) return; _r.set(x, y, z); if (t.view && t.view.flate.y > t.view.profile.inner[0][1] * 0.01 + 0.0008) { t.view.treff(_r, mL, Math.min(2, Math.sqrt(19.6 * Math.max(0.01, this.draaper.p.y - y)))); this.legg(_r, mL); } };
  }
  get ferdig() { return this.stille > 1.2; }
  slipp(p: Vector3, mL = 0.05) { if (this.til?.view) this.til.view.blandetid = Math.max(this.til.view.blandetid, 1.5); this.draaper.slipp(p.x, p.y - 0.003, p.z, mL); this.stille = 0; }

  /** Der væsken lander i målet. */
  private maal(fra: Vector3, til: Ting | null, fart: number): Vector3 {
    // Væsken forlater kanten nesten vannrett, med farten den hadde over tuten, og faller fritt derfra.
    const tid = (d: number) => (Math.sqrt(0.152 * fart * fart + 19.62 * Math.max(0.001, d)) - 0.39 * fart) / 9.81; let h = 0.92 * fart, y = til ? til.object.position.y : 0;
    if (til?.view) { y += til.view.flate.y; const c = til.munning(_l), rom = (c.x - fra.x) * this.kast.x + (c.z - fra.z) * this.kast.z + til.randR * 0.5; if (fra.y > c.y) h = Math.min(h, Math.max(0.02, rom / tid(fra.y - c.y))); } // den som heller, sikter innenfor åpningen
    _m.copy(fra).addScaledVector(this.kast, h * tid(fra.y - y));
    if (!til) return _m.setY(0.0012);
    if (!til.view) { // trakt, morter og andre åpne modeller
      const h = til.inst!.modell.includes('trakt') ? til.munning(_l) : til.object.localToWorld(_l.set(0, til.hoyde * 0.5, 0)), dx = _m.x - h.x, dz = _m.z - h.z, d = Math.hypot(dx, dz), R = til.radius * 0.45;
      const k = d > R ? R / d : 1, dybde = til.inst!.modell.includes('trakt') ? 0.026 : 0; return _m.set(h.x + dx * k, h.y - dybde, h.z + dz * k);
    }
    const v = til.view; til.object.worldToLocal(_l.copy(_m)); const form = v.profile.form; let cx = 0; if (form?.type === 'u') cx = (_l.x < 0 ? -1 : 1) * form.a * 0.01;
    const R = Math.max(0.001, v.flate.r * 0.5), d = Math.hypot(_l.x - cx, _l.z), k = d > R ? R / d : 1; _l.set(cx + (_l.x - cx) * k, Math.max(v.flate.y, v.profile.inner[0][1] * 0.01) + 0.0004, _l.z * k); return til.object.localToWorld(_m.copy(_l));
  }

  /** `kilde` er blandingen som renner, til å regne ut hvilken farge den får i det den møter innholdet i målet. */
  oppdater(dt: number, fra: Vector3, til: Ting | null, rate: number, f: Farge, kilde: Mixture | null, visk = 1) {
    this.brukt = true; this.til = til; if (rate > 0 && til?.view) til.view.blandetid = Math.max(til.view.blandetid, rate < 2 ? 1 : 0.5); const s = this.straale, m = this.maal(fra, til, s.utlop(rate, dt)), felles = { sigma: f.sigma, turbiditet: f.turbiditet, spredfarge: f.spredfarge ?? f.farge };
    s.update(dt, { rate, fraX: fra.x, fraY: Math.max(fra.y, m.y + 0.003), fraZ: fra.z, tilX: m.x, tilY: m.y, tilZ: m.z, visk, ...felles });
    this.draaper.update(dt, { x: fra.x, y: fra.y, z: fra.z, maalY: m.y, ...felles });
    // Det siste som henger i tuten, slipper som noen få dråper.
    if (rate > 0.3) { this.etter = 0; this.sisteDr = 0; }
    else if (this.etter >= 0 && this.sisteDr < 3 && this.kast.lengthSq() > 0.5) { this.etter += dt; if (this.etter > [0.05, 0.13, 0.26][this.sisteDr]) { this.sisteDr++; this.draaper.slipp(fra.x + this.kast.x * 0.002, fra.y - 0.003, fra.z + this.kast.z * 0.002, 0.05 - 0.01 * this.sisteDr, this.kast.x * 0.04, 0, this.kast.z * 0.04); } }
    if (kilde && til?.o.mix && (rate > 0 || this.stille < 0.05) && this.c.world.t - this.skyTid > 0.4) { this.skyTid = this.c.world.t; this.sky = moteFarge(this.c, til, kilde); }
    if (s.treffer && til) {
      _r.set(m.x, m.y, m.z);
      if (til.view) { til.view.straale(_r, Math.max(1, rate), s.fart, dt); this.samlet += rate * dt; if (this.samlet > 0.22) { this.legg(_r, this.samlet); this.samlet = 0; } }
      const luft = til.view ? til.view.hoyde - til.view.flate.y : 0.05; this.c.lyd.sett('helling', this.nokkel, klem(0.18 + rate * 0.035), { pan: this.c.pan(m), resonans: Lyd.resonans(luft, til.randR) });
    }
    if (rate > 0 || s.object.visible || this.draaper.object.visible) this.stille = 0; else this.stille += dt;
  }
  private legg(p: Vector3, mL: number) {
    const k = this.sky, t = this.til; if (!k || !t?.view) return;
    if (k.felling) { t.object.worldToLocal(_l.copy(p)); t.fx.sky(_l.x, _l.z, { sigma: k.sigma, turbiditet: k.turbiditet, farge: k.spred }, klem(mL / 0.05, 0.6, 9), klem(1.2 + mL, 1.4, 3.2)); }
    else if (Math.max(...k.sigma) > 0.04) { // en stråle rører godt selv: samme farge i begge glass er blandet på et øyeblikk, en dråpe blir hengende
      const rorer = mL > 0.1 && !k.reaktiv; t.view.addPlume(p, k.sigma.map((s) => Math.exp(-s)) as unknown as RGB, klem(0.55 + mL * 1.6, 0.5, 2) * (rorer ? 0.45 : 1), rorer ? 0.35 : k.liv);
    }
  }
  /** Tegner ferdig det som er i lufta når ingen heller lenger. */
  toem(dt: number) { this.oppdater(dt, _l.set(this.straale.p.fraX, this.straale.p.fraY, this.straale.p.fraZ).clone(), this.til && this.c.ting.has(this.til.id) ? this.til : null, 0, { sigma: this.straale.p.sigma as RGB, turbiditet: this.straale.p.turbiditet, farge: this.straale.p.spredfarge as RGB }, null); }
  dispose() { this.straale.object.removeFromParent(); this.draaper.object.removeFromParent(); this.straale.dispose(); this.draaper.dispose(); }
}

/** Blander litt av det som renner med litt av det som står i glasset: fargen og bunnfallet i skyen rett under treffpunktet. */
function moteFarge(c: Ctx, til: Ting, kilde: Mixture): Sky | null {
  const o = til.o; if (!o.mix || o.mix.volume < 0.2 || !profilAv(o)) return null;
  try {
    const m = o.mix.volume > 3 ? o.mix.clone().takeVolume(2) : o.mix.clone(), b = kilde.volume > 2 ? kilde.clone().takeVolume(1) : kilde.clone(); m.merge(b); m.step(0.05);
    const v = m.visual(1), n = v.lag[0], g = o.mix.visual(1).lag[0]; if (!n || !g) return null; // samme veilengde begge steder: fargen per cm avhenger av den
    // Farge som oppstår i møtet, som en indikator i omslag, og ikke bare av at to farger blandes. Skyen er noen millimeter tykk og ses mot
    // flere centimeter farget løsning. Den forsterkes derfor til den kan ses, slik øyet lett fanger noe som rører seg.
    const Vt = Math.min(2, o.mix.volume), Vk = kilde.volume > 2 ? 1 : kilde.volume, ks = kilde.visual(1).lag[0]?.sigma ?? [0, 0, 0], nytt = (w: readonly number[], del: number) => Math.max(...w.map((s, i) => s - g.sigma[i] * (1 - del) - ks[i] * del));
    const ny = nytt(n.sigma, Vk / (Vt + Vk)), f = ny > 0.03 ? klem(3.2 / ny, 1, 9) - 1 : 0; let liv = 1;
    if (ny > 0.03 && kilde.volume > 0.5 && o.mix.volume > 3) { const q = o.mix.clone().takeVolume(2); q.merge(kilde.clone().takeVolume(0.06)); q.step(0.05); const l = q.visual(1).lag[0]; if (l) liv = 1 + 3 * klem(nytt(l.sigma, 0.03) / ny); } // litt titrant er nok til å snu fargen: nær omslaget
    const turb = Math.max(n.turbiditet, v.faste.reduce((a, f) => a + (f.hvor === 'svevende' ? f.gram * 60 : 0), 0)), felling = turb > g.turbiditet + 0.25;
    return { liv, reaktiv: f > 0, sigma: n.sigma.map((s, i) => (1 + f) * Math.max(0, s - g.sigma[i])) as RGB, turbiditet: Math.max(0, turb - g.turbiditet), spred: n.turbiditet > 0.05 ? n.spredfarge : v.faste.find((f) => f.hvor === 'svevende')?.farge ?? n.spredfarge, felling };
  } catch { return null; }
}

export const fargeAv = (c: Ctx, id: string, topp = true): Farge => {
  if (!c.world.objekt(id)?.mix) return { sigma: [0.004, 0.0012, 0.0006], turbiditet: 0, farge: [1, 1, 1] };
  const l = c.world.visuell(id).lag, x = topp ? l.at(-1) : l[0], f = stralefarge(c.world, id, topp); return { ...f, spredfarge: x?.spredfarge }; };
export const stilk = (t: Ting, ut: Vector3) => (t.o.type === 'liebigkjoler' ? t.punkt('ut', ut) : t.view ? t.object.localToWorld(ut.set(0, 0, 0)) : t.object.localToWorld(ut.set(...anker(t.modell, 'stilk'))));
