/**
 * Ett uhell slik det ser ut fra det smeller til alt ligger stille. Modellen bestemmer hva som skjer og hvor kraftig; her velges bare
 * baner, skyer og lys som passer til. Alt følger av `tau`, sekunder siden smellet, og frøet, så det kan spilles om igjen i sakte film.
 */
import { Color, Group, Quaternion, Vector3 } from 'three';
import type { Uhell } from '../../lab/uhell.ts';
import type { GlassProfile } from '../../lab/profiles.ts';
import { Bane, Brennende, FX, glimtUniforms, Haler, Ildkule, klem, mykt, rgb, Sky, slump, Sprut, Svimerker, tilbake, Turbulentflamme, v3, type Dott, type Draape, type Hale, type Plate, type Vaeskefarge } from '../effects/index.ts';
import { Skaar } from '../vessel/skaar.ts';
import { Lyspool } from './felles.ts';

export interface Glass { id: string; profil: GlassProfile; p: Vector3; q: Quaternion }
export interface Forlopsdata {
  u: Uhell;
  /** Glasset det skjedde i, og vannflaten slik den så ut rett før: høyde i verden og radius. */
  kar: (Glass & { flate: number; r: number }) | null;
  knuste: Glass[]; plate: Plate | null; vaeske: Vaeskefarge; enkel: boolean; /** Systemet ber om lite bevegelse. */ rolig?: boolean;
}
export interface Lydtegn { t: number; navn: string; styrke: number }

const ALKALI: Record<string, true> = { Li: true, Na: true, K: true, Rb: true, Cs: true };
const FLAMME: Record<string, [number, number, number]> = { Li: [1, 0.1, 0.12], Na: [1, 0.52, 0.03], K: [0.66, 0.3, 1], Rb: [0.9, 0.2, 0.5], Cs: [0.5, 0.35, 1] };
const _a = new Vector3(), _b = new Vector3(), _c = new Color();

export class Forlop {
  readonly gruppe = new Group(); readonly skaar = new Map<string, Skaar>(); readonly lydtegn: Lydtegn[] = [];
  tau = 0; /** Når ingenting beveger seg mer, og når det er rolig nok til å snakke om det. */ slutt = 0; rolig = 2.5;
  private tork = 0; private torker = false; private glimt = glimtUniforms(); private sprut: Sprut; private sky: Sky; private hale: Haler; private bit = new Brennende(18); private svi: Svimerker;
  private kule: Ildkule | null = null; private kuleT = 0; private soyle: { f: Turbulentflamme; h: number; r: number; varer: number; t: number } | null = null;
  private baner: { b: Bane; r: number; slukker: number; f: number }[] = []; private blaff = { r: 0, i: 0, tid: 0.05 }; private F = v3(1, 0.6, 0.2); private sted: Vector3; private S: number;

  constructor(readonly d: Forlopsdata) {
    const { u } = d, S = (this.S = klem(u.styrke)), r = slump(u.id * 977 + 13), E = d.enkel, k = d.kar; this.sted = v3(...u.sted); this.gruppe.name = 'uhell';
    const alk = u.arsak === 'alkalimetall' || ALKALI[u.stoff ?? ''] || ALKALI[u.brennendeBiter?.sub ?? ''], sub = u.brennendeBiter?.sub ?? u.stoff ?? '';
    if (FLAMME[sub]) this.F.set(...FLAMME[sub]); else if (u.farge) rgb(u.farge, this.F);
    const D: Draape[] = [], P: Dott[] = [], H: Hale[] = [], M: Parameters<Svimerker['fyll']>[0][number][] = [], O = this.sted, knust = d.knuste.some((g) => g.id === u.kilde);
    const y0 = k ? Math.max(O.y, k.flate) : O.y, topp = k ? k.p.y + k.profil.height * 0.01 : y0, Rk = k ? k.profil.inner.at(-1)![0] * 0.01 : 0.05, r0 = k ? k.r : 0.03;
    /** Den bratteste vinkelen fra loddrett som kommer klar av kanten. Er glasset borte, går alt ut til siden. */
    const vid = knust || !k ? 1.45 : klem(Math.atan2(Rk, Math.max(0.004, topp - y0)) * 1.08, 0.1, 1.3);
    const retn = (th: number, a: number, ut = v3()) => ut.set(Math.sin(th) * Math.cos(a), Math.cos(th), Math.sin(th) * Math.sin(a));
    const mm = (a: number, b: number, e = 2.2) => (a + (b - a) * r() ** e) / 1000;
    /** Stråler som deler seg i dråper: de raskeste er de minste og ligger ytterst. */
    const straaler = (antall: number, per: number, v0: number, o: { fra?: number; til?: number; th?: [number, number]; mm?: [number, number]; spred?: number } = {}) => {
      const [t0, t1] = o.th ?? [0, vid], s = v3();
      for (let i = 0; i < antall; i++) {
        const th = t0 + (t1 - t0) * Math.sqrt(r()), a = r() * 6.2832, f = v0 * (0.55 + 0.6 * r()) * (1 - 0.35 * (th / 1.5) ** 2), sp = (o.spred ?? 0.07) * (0.6 + r()), b = r0 * 0.55 * Math.sqrt(r()), t = (o.fra ?? 0) + ((o.til ?? 0.02) - (o.fra ?? 0)) * r(), n = Math.round(per * (0.5 + r()));
        for (let j = 0; j < n; j++) {
          const x = r(), w = f * (0.28 + 0.8 * x); retn(th + (r() - 0.5) * sp * 2, a + ((r() - 0.5) * sp * 2) / Math.max(0.25, Math.sin(th)), s);
          D.push({ p: [O.x + Math.cos(a) * b, y0 + 0.002, O.z + Math.sin(a) * b], v: [s.x * w, s.y * w, s.z * w], r: mm(o.mm?.[0] ?? 0.25, (o.mm?.[1] ?? 2.3) * (1.25 - 0.8 * x)), t: t + 0.012 * r() });
        }
      }
    };
    const taake = (antall: number, v0: number, R: number, o: { t?: number; liv?: number; tett?: number; stig?: number; slag?: 0 | 1 | 2; lys?: number; y?: number; brems?: number; vid?: number } = {}) => {
      for (let i = 0; i < antall; i++) { const th = (o.vid ?? vid) * Math.sqrt(r()) * 0.95, s = retn(th, r() * 6.2832), f = v0 * (0.4 + 0.8 * r()); P.push({ p: [O.x + s.x * r0 * 0.4, (o.y ?? y0) + 0.004, O.z + s.z * r0 * 0.4], v: [s.x * f, s.y * f, s.z * f], t: (o.t ?? 0) * r(), r0: R * 0.22, r1: R * (0.7 + 0.8 * r()), liv: (o.liv ?? 1.2) * (0.6 + 0.8 * r()), tett: o.tett ?? 1, stig: (o.stig ?? 0.05) * (0.6 + 0.8 * r()), brems: o.brems ?? 5, slag: o.slag ?? 1, lys: o.lys ?? 1 }); }
    };
    /** Holder glasset, faller en del av det rett ned i det igjen. */
    const flate = k && !knust ? { x: k.p.x, z: k.p.z, r: Math.max(k.r, Rk), y: y0 - 0.001 } : null;
    const q = E ? 0.3 : 1, v0 = 0.75 + 4.3 * S, vann = (u.vaeske_mL ?? 0) > 0.2 || !!k;
    const brennende = (antall: number, th: [number, number], fart: number, liv: number) => {
      const N = Math.min(antall, E ? 6 : 16), lav = 0.5 - 0.3 * S; // noen lander alltid i nærheten
      for (let i = 0; i < N; i++) {
        const s = retn(th[0] + (th[1] - th[0]) * Math.sqrt((i + r()) / N), (i * 2.39996 + r()) % 6.2832), f = fart * (lav + (1.15 - lav) * r()), b = new Bane([O.x, y0 + 0.004, O.z], [s.x * f, s.y * f, s.z * f], 0.3, d.plate, 2, 0.3), R = mm(0.55, 1.0 + 1.5 * S, 1.4), ned = flate && tilbake([O.x, y0 + 0.004, O.z], [s.x * f, s.y * f, s.z * f], 0.3, flate), slukker = ned ?? Math.max(0.35, b.ro + (b.ligger ? liv * (0.45 + 0.75 * r()) : 0));
        this.baner.push({ b, r: R, slukker, f: r() * 50 }); if (b.ligger && !ned) M.push({ x: b.pos(99, _a).x, z: _a.z, r: 0.005 + R * (5 + 4 * r()), styrke: 0.75 + 0.25 * r(), t: b.ro, varer: slukker - b.ro });
        const ledd: Hale['ledd'] = []; for (let t = 0.008; ; ) { ledd.push({ p: b.pos(t, _a).toArray() as [number, number, number], t, tett: 1 / (1 + 1.9 * b.fart(t, _b).length()) }); if (t >= slukker) break; t = Math.min(slukker, t + (t < b.ro ? (E ? 0.05 : 0.026) : E ? 0.16 : 0.075)); }
        H.push({ ledd, liv: 1.3 + 1.3 * r(), bredde: 0.007 + R * 3, tett: alk ? 0.8 : 0.4 });
      }
    };

    if (u.slag === 'eksplosjon' || u.slag === 'utbrudd') {
      const smell = u.slag === 'eksplosjon', N = (260 + 1900 * S) * q * (vann ? 1 : 0);
      if (smell) { straaler(Math.round((10 + 34 * S) * (E ? 0.6 : 1)), (N * 0.62) / (10 + 34 * S) / (E ? 0.6 : 1), v0); straaler(Math.round(N * 0.16), 1, v0 * 0.55, { mm: [0.3, 3.4], spred: 0.3 }); if (S > 0.25) straaler(Math.round(N * 0.05), 4, v0 * 1.15, { mm: [0.15, 0.7], spred: 0.12 }); }
      else { straaler(Math.round((14 + 40 * S) * (E ? 0.6 : 1)), (N * 0.7) / (14 + 40 * S), v0 * 0.62, { til: 0.55, mm: [0.4, 3.2], spred: 0.13 }); }
      if (vann) taake(Math.round((8 + 16 * S) * (E ? 0.5 : 1)), v0 * 0.55, 0.03 + 0.085 * S, { liv: 0.65 + 0.9 * S, tett: 0.8 + 0.4 * S, t: smell ? 0.02 : 0.5 });
      if (alk) { // lut som røyk: tett og hvit, stiger sakte og driver bort
        const n = (14 + 36 * S) * (E ? 0.45 : 1), royk = { tett: 0.62 + 0.45 * S, slag: 0 } as const;
        taake(Math.round(n * 0.5), v0 * 0.46, 0.045 + 0.13 * S, { ...royk, liv: 4.2 + 3.6 * S, stig: 0.07 + 0.07 * S, t: 0.09, brems: 3.6 });
        taake(Math.round(n * 0.75), 0.3 + 0.13 * v0, 0.06 + 0.13 * S, { ...royk, tett: 0.75 + 0.55 * S, liv: 4.6 + 2.6 * S, stig: 0.035 + 0.04 * S, t: 0.2, brems: 3 }); this.rolig = 3.2 + 1.8 * S;
      } else if (!smell) taake(Math.round(14 * (E ? 0.5 : 1)), 0.7, 0.07, { liv: 2.4, tett: 0.4, stig: 0.2, t: 0.9 });
      if (u.brennendeBiter) brennende(u.brennendeBiter.antall, [0.2, Math.min(1.25, vid)], v0 * 0.85, 2.2 + 2 * S);
      if (smell && (alk || u.farge)) {
        this.kule = Lyspool.losne(new Ildkule()); this.kule.utloes({ radius: 0.022 + 0.13 * S, varighet: 0.14 + 0.2 * S, farge: [this.F.x * 1.2, this.F.y * 1.2, this.F.z * 1.2], sot: 0, styrke: 5, stig: 0.5 * S, fro: u.id }); this.kule.update(0.014); this.kuleT = 0.14 + 0.2 * S;
        this.blaff = { r: 0.006 + 0.03 * S, i: 2.4 + 9 * S, tid: 0.035 + 0.04 * S }; this.lydtegn.push({ t: 0, navn: S < 0.16 ? 'pop' : 'eksplosjon', styrke: S < 0.16 ? 0.8 : 0.35 + 0.5 * S });
      } else { this.blaff.i = 0; this.lydtegn.push(smell ? { t: 0, navn: S < 0.16 ? 'pop' : 'eksplosjon', styrke: 0.3 + 0.4 * S } : { t: 0, navn: 'skvett', styrke: 0.4 + 0.5 * S }); } // bare trykk: ingen flamme
      if (vann && S > 0.2) this.lydtegn.push({ t: (2 * v0 * 0.55) / 9.81 + 0.05, navn: 'skvett', styrke: 0.25 + 0.6 * S });
    } else if (u.slag === 'sprut') {
      const N = (170 + 700 * S) * (E ? 0.45 : 1); for (const [t, a] of [[0, 0.45], [0.16, 0.3], [0.38, 0.25]]) straaler(Math.round(5 + 9 * S), (N * a) / (5 + 9 * S), 0.95 + 1.5 * S, { fra: t, til: t + 0.07, mm: [0.3, 2.3], spred: 0.16 });
      taake(E ? 9 : 24, 0.45, 0.06, { liv: 1.9, tett: 0.8, stig: 0.24, t: 0.9 }); this.lydtegn.push({ t: 0, navn: 'fres', styrke: 0.7 }, { t: 0.32, navn: 'skvett', styrke: 0.18 + 0.3 * S });
    } else if (u.slag === 'stikkflamme') {
      const sot = u.farge ? klem((this.F.x - this.F.z) * 1.3, 0.05, 1) : 1, R = klem(Math.max(r0, 0.02) * (0.9 + 0.6 * S), 0.018, 0.1), h = 0.22 + 0.85 * S;
      // Metall som brenner, er en hvit, blendende kule. Alt annet er en søyle.
      if (sot < 0.3) { this.kule = Lyspool.losne(new Ildkule()); this.kule.utloes({ radius: 0.03 + 0.09 * S, varighet: 0.7, farge: [1, 1, 1], sot: 0, styrke: 6, stig: 0.6 + 0.4 * S, fro: u.id }); this.kuleT = 0.7; }
      else { const f = Lyspool.losne(new Turbulentflamme({ hoyde: h, radius: R, sot, styrke: 0 }, u.id + 2)); f.object.position.copy(O).setY(y0); this.soyle = { f, h, r: R, varer: 0.75 + 0.35 * S, t: 0 }; }
      if (sot > 0.5) { this.kule = Lyspool.losne(new Ildkule()); this.kule.utloes({ radius: R * 1.9 + 0.1 * S, varighet: 0.95, farge: [1, 0.5, 0.1], sot: 0.9, styrke: 1, stig: 0.75 + 0.5 * S, fro: u.id }); this.kuleT = 0.95;
        for (let i = 0; i < (E ? 7 : 18); i++) { const a = r() * 6.28; P.push({ p: [O.x + Math.cos(a) * R * 0.5, y0 + h * (0.5 + 0.5 * r()), O.z + Math.sin(a) * R * 0.5], v: [Math.cos(a) * 0.12, 0.35 + 0.4 * r(), Math.sin(a) * 0.12], t: 0.25 + 0.7 * r(), r0: 0.03, r1: 0.09 + 0.08 * r(), liv: 1.6 + 1.5 * r(), tett: 0.75, stig: 0.35, brems: 1.4, slag: 0, lys: 0.07 }); } }
      const olje = sot > 0.5 && (u.vaeske_mL ?? 0) > 0.2, metall = sot < 0.3; if (!metall) this.F.set(1, 0.5, 0.12); if (u.brennendeBiter) brennende(u.brennendeBiter.antall, [0.15, Math.min(1.1, vid)], 1.5 + 1.7 * S, 1.1); else if (olje) brennende(E ? 6 : 14, [0.15, Math.min(1.1, vid)], 1.3 + 1.3 * S, 1.2); if (olje) taake(E ? 4 : 9, 1.1, 0.07, { liv: 0.7, tett: 0.5 });
      if (metall) taake(E ? 6 : 15, 0.8, 0.09, { liv: 3.2, tett: 0.7, stig: 0.25, slag: 0, t: 0.6, brems: 2.4 }); // hvitt oksid
      this.blaff = metall ? { r: 0.01 + 0.02 * S, i: 5 + 6 * S, tid: 0.3 } : { r: 0, i: 1.2, tid: 0.3 }; this.lydtegn.push({ t: 0, navn: 'blaff', styrke: 0.55 + 0.4 * S }); if (olje || metall) this.lydtegn.push({ t: 0, navn: 'fres', styrke: 0.8 }); this.rolig = 2.6;
    } else if (u.slag === 'propp') { this.lydtegn.push({ t: 0, navn: 'pop', styrke: 0.9 }); if (vann) { straaler(9, 8 * (E ? 0.5 : 1), 1.4 + S, { th: [0, 0.35], mm: [0.2, 1.4] }); taake(5, 1, 0.03, { vid: 0.3, y: topp, liv: 0.8 }); } }
    else if (u.slag === 'sprekk') this.lydtegn.push({ t: 0, navn: 'sprekk', styrke: 0.7 });
    if (d.knuste.length) this.lydtegn.push({ t: u.slag === 'eksplosjon' ? 0.03 : 0, navn: 'knus', styrke: klem(0.35 + 0.6 * S) });

    this.sprut = new Sprut(Math.max(1, D.length), this.glimt, r); this.sprut.fyll(D, d.plate, d.vaeske, flate); this.sprut.ferdig(u.sted, 0.2 + 0.3 * S);
    this.sky = new Sky(Math.max(1, P.length), this.glimt, r); this.sky.fyll(P, { vind: [0.045, 0, -0.03] }); this.sky.ferdig([O.x, y0 + 0.08, O.z], 0.15 + 0.35 * S);
    this.hale = new Haler(Math.max(1, H.reduce((a, h) => a + h.ledd.length, 0)), this.glimt, r); this.hale.fyll(H, u.slag === 'stikkflamme' && !u.brennendeBiter ? 0.12 : 1); this.hale.ferdig([O.x, y0 + 0.05, O.z], 0.1 + 0.3 * S);
    this.svi = new Svimerker(Math.max(1, M.length), r); this.svi.fyll(M); this.bit.farge([this.F.x, this.F.y, this.F.z]);
    d.knuste.forEach((g, i) => { const L = _a.subVectors(g.p, O).setY(0).length(), eget = g.id === u.kilde, s = new Skaar(g.profil, g, { styrke: eget ? S : S * klem(1 - L), senter: v3(O.x, Math.max(O.y, g.p.y + 0.01), O.z), plate: d.plate, enkel: E, fro: u.id * 31 + i, forsink: eget ? 0 : L / 9 }); this.skaar.set(g.id, s); this.gruppe.add(s.mesh); this.slutt = Math.max(this.slutt, s.slutt); });
    this.slutt = Math.max(this.slutt, this.sky.ferdigVed, this.hale.ferdigVed, this.kuleT, (this.soyle?.varer ?? 0) + 1.2, ...this.baner.map((b) => b.slukker + 0.5), D.length ? 2 : 0); this.lydtegn.sort((a, b) => a.t - b.t);
    this.gruppe.add(this.sprut.object, this.sky.object, this.hale.object, this.svi.object, this.bit.object); if (this.kule) { this.kule.object.position.set(O.x, y0 + 0.01 + 0.03 * S, O.z); this.gruppe.add(this.kule.object); } if (this.soyle) this.gruppe.add(this.soyle.f.object);
  }

  /** Lys og rykk akkurat nå, 0–1. `demp` tar ned blinket når det nettopp har vært ett. */
  get styrkeNaa() { return this.S * Math.exp(-this.tau / 0.16); }
  toerk() { this.torker = true; }
  get torkes() { return this.torker; }
  /** Settes ned når det nettopp har vært et annet smell, så det aldri blinker raskt etter hverandre. */
  svak = 1;
  get borte() { return this.torker && this.tork >= 1; }
  /** Går videre dt sekunder. `demp` tar ned blinket når det nettopp har vært et annet, og når systemet ber om lite bevegelse. */
  oppdater(dt: number, lys: { meld(p: Vector3, f: Color, i: number): void; fra(o: object, l: never): void } | null, demp = 1) {
    const t = (this.tau += dt), S = this.S, e = Math.exp(-t / this.blaff.tid), O = this.sted; if (this.torker) this.tork = Math.min(1, this.tork + dt / 0.6);
    // Lukkeren i kameraet: 1/50 s i vanlig fart. Går klokka sakte, er strekene kortere, som i ekte sakte film.
    this.sprut.sett(t, klem(dt * 1.1, 0.0012, 0.02), this.tork); this.sky.sett(t); this.hale.sett(t); this.svi.sett(t); if (this.torker) this.svi.object.visible = false;
    for (const s of this.skaar.values()) s.sett(t);
    this.bit.start(); if (this.blaff.r > 0 && e > 0.02) this.bit.bit(_a.copy(O).setY(O.y + 0.012), this.blaff.i * e * demp, _b.set(0, this.blaff.r * 0.5, 0), this.blaff.r * (0.6 + 0.8 * (1 - e)));
    let bl = 0; for (const b of this.baner) {
      if (t > b.slukker || t <= 0) continue; const x = 1 - t / b.slukker, i = klem(x * 5) * (0.85 + 0.3 * Math.sin(t * 31 + b.f) * Math.sin(t * 17 + b.f * 2)) * mykt(0, 0.03, t), f = b.b.fart(t, _b).length(), R = b.r * (0.55 + 0.45 * Math.sqrt(x)); b.b.pos(t, _a); _a.y += R; bl += i * R;
      const luft = klem(f / 0.6), L = R * (7 + 3 * Math.sin(t * 23 + b.f)); _b.multiplyScalar((-0.02 * luft) / Math.max(1, f)).add(_c0.set(0, L * (1 - 0.7 * luft), 0)); this.bit.bit(_a, i, _b, R);
      if (lys && i * R > 0.001 && b === this.baner[0]) lys.meld(_a, _c.setRGB(this.F.x, this.F.y, this.F.z), 0.02 * i * (this.baner.length > 4 ? 2 : 1) * FX.uLysskala.value);
    }
    this.bit.slutt(t, [O.x, O.y + 0.05, O.z], 0.1 + 0.3 * S);
    if (this.kule) { this.kule.object.visible = this.kule.aktiv; if (this.kule.aktiv) this.kule.update(dt); }
    const s = this.soyle; let flamme = 0; if (s) { const x = t < s.varer ? mykt(0, 0.12, t) : Math.exp(-(t - s.varer) / 0.16); flamme = x > 0.02 ? x : 0; s.f.object.visible = x > 0.02; if (flamme) { s.f.update(dt, { styrke: x, hoyde: s.h * (0.35 + 0.65 * x), radius: s.r }); lys?.meld(_a.copy(s.f.object.position).setY(s.f.object.position.y + s.h * 0.4), _c.setRGB(this.F.x, 0.05 + this.F.y, 0.06 + this.F.z), (0.6 + 1.6 * S) * x * FX.uLysskala.value); } }
    const I = (this.blaff.i * (0.22 + 0.3 * S)) * (e + 0.16 * Math.exp(-t / 0.22)) * demp * (this.soyle ? 0 : 1); if (lys && I > 0.004) lys.meld(_a.copy(O).setY(O.y + 0.03), _c.setRGB(0.45 + 0.55 * this.F.x, 0.45 + 0.55 * this.F.y, 0.45 + 0.55 * this.F.z), I * FX.uLysskala.value);
    const G = this.glimt.uGlimtF.value.copy(this.F).multiplyScalar((this.blaff.i * 0.9 * (e + 0.12 * Math.exp(-t / 0.25)) * demp + flamme * 1.5) * FX.uLysskala.value); if (G.x + G.y + G.z < 1e-3) G.set(0, 0, 0); this.glimt.uGlimtP.value.copy(O).setY(O.y + 0.02 + flamme * 0.2);
  }
  /** Rett til slutten: brukes når noe hentes fram igjen lenge etterpå. */
  hopp(t: number) { this.oppdater(t - this.tau, null, 0); if (this.kule) { this.kule.update(9); this.kule.object.visible = false; } }
  dispose() { this.gruppe.removeFromParent(); this.sprut.dispose(); this.sky.dispose(); this.hale.dispose(); this.svi.dispose(); this.bit.dispose(); this.kule?.dispose(); this.soyle?.f.dispose(); for (const s of this.skaar.values()) s.dispose(); }
}
const _c0 = new Vector3();
