/** Korte måter å gjøre et forsøk på med ekte data: skriv det du heller oppi, la tiden gå, se hva som skjedde. */
import { Mixture } from '../src/chem/mixture.ts';
import { tolk } from '../src/chem/parse.ts';
import type { ChemEvent, MixEnv } from '../src/chem/types.ts';
import { beskriv, lagfarge, type SettFarge } from '../src/lab/conditions.ts';

export function rea(q: string) {
  const x = tolk(q);
  if (!x.reagens) throw new Error(`«${q}» ble ikke forstått: ${x.feil}`);
  return x.reagens;
}
export const mix = (...q: string[]) => { const m = new Mixture(); for (const s of q) m.add(rea(s)); return m; };

export class Kar {
  m = new Mixture(); t = 0; ev: ChemEvent[] = []; ut: Record<string, number> = {};
  env: Partial<MixEnv> = { Tamb: 293.15, P: 1.01325, UA: 0.05, Cves: 20, stir: 0.5, capacity: 0.25, opening: 30, surface: 30, tent: false, lys: 0.3 };
  constructor(q: string[] = [], env: Partial<MixEnv> = {}) { Object.assign(this.env, env); this.til(...q); }
  til(...q: string[]): this { for (const s of q) this.m.add(rea(s)); return this; }
  ga(s: number, env: Partial<MixEnv> = {}, dt = 0.1): this {
    const e = { ...this.env, ...env };
    for (let i = Math.round(s / dt); i > 0; i--) { const r = this.m.step(dt, e); this.t += dt; this.ev.push(...r.events); for (const k in r.gasOut) this.ut[k] = (this.ut[k] ?? 0) + r.gasOut[k]; }
    return this;
  }
  /** Sekunder til betingelsen er sann, eller Infinity. */
  til_(f: (k: Kar) => boolean, maks: number, env: Partial<MixEnv> = {}, dt = 0.1): number { const t0 = this.t; while (this.t - t0 < maks) { this.ga(dt, env, dt); if (f(this)) return this.t - t0; } return Infinity; }
  /** Vannbad: temperaturen holdes ved C grader. */
  bad(C: number, s: number, env: Partial<MixEnv> = {}, dt = 0.1): this { return this.ga(s, { Tamb: C + 273.15, UA: 8, ...env }, dt); }
  get pH() { return this.m.pH!; }
  get T() { return this.m.state.T - 273.15; }
  g(sub: string) { return this.m.mol('s:' + sub) * this.m.db.info(sub).M; }
  n(ref: string) { return this.m.mol(ref); }
  c(ref: string) { return this.m.conc(ref); }
  /** Fargen sett gjennom `cm` væske. */
  farge(cm = 3, fase: 'polar' | 'upolar' = 'polar'): SettFarge { const l = this.m.visual(cm, this.env).lag.find((q) => q.fase === fase)!; return beskriv(lagfarge(l, cm)); }
  turb() { return this.m.visual(3, this.env).lag.find((l) => l.fase === 'polar')?.turbiditet ?? 0; }
  har(id: string) { return this.ev.some((e) => e.id === id); }
  lign(id: string) { return this.ev.find((e) => e.id === id)?.ligning; }
  faste() { return this.m.state.solids.map((l) => l.sub); }
}
export const kar = (...q: string[]) => new Kar(q);
/** Ligger kulørvinkelen i [a, b]? a > b går gjennom rødt. */
export const iKulor = (h: number | null, a: number, b: number) => h !== null && (a <= b ? h >= a && h <= b : h >= a || h <= b);
