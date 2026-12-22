/** Enkel RateCtx-attrapp: fri konsentrasjon = total konsentrasjon, areal ∝ n^(2/3), gass i `Vg` liter. Uten likevektsløser. */
import type { KineticReaction, RateCtx, Ref } from '../src/chem/types.ts';
import { FORMEL } from '../src/chem/ligning.ts';
import { tolkFormel } from '../src/chem/formula.ts';
import * as reg from '../src/chem/registry.ts';

export interface Prove { n: Record<Ref, number>; V?: number; Vorg?: number; pH?: number; T?: number; areal?: Record<string, number>; stir?: number; tent?: boolean; lys?: number; Vg?: number; bufret?: boolean }

export class Attrapp {
  n: Record<Ref, number>; mem: Record<string, number> = {}; T: number; t = 0;
  private a0: Record<string, [number, number]> = {};
  constructor(public p: Prove) {
    this.n = { ...p.n }; this.T = p.T ?? 298.15;
    for (const s in p.areal ?? {}) this.a0[s] = [p.areal![s], this.n['s:' + s] ?? 0];
  }
  get V() { return this.p.V ?? 0.1; }
  get pH() {
    if (this.p.pH !== undefined) return this.p.pH;
    const h = (this.n['aq:H+'] ?? 0) / Math.max(this.V, 1e-9);
    return h > 1e-7 ? -Math.log10(h) : h < -1e-7 ? 14 + Math.log10(-h) : 7;
  }
  ctx(dt: number): RateCtx {
    const { p } = this, V = this.V, Vorg = p.Vorg ?? 0, Vg = p.Vg ?? 0.1;
    const n = (r: Ref) => (r === 'H2O' ? (this.n.H2O ?? V * 55.3) : r === 'aq:OH-' ? Math.pow(10, this.pH - 14) * V : Math.max(0, this.n[r] ?? 0));
    return {
      n,
      c: (r) => {
        if (r === 'H2O') return V > 0 ? 55.3 : 0;
        if (r === 'aq:H+') return Math.pow(10, -this.pH);
        if (r.startsWith('aq:')) return V > 0 ? n(r) / V : 0;
        if (r.startsWith('org:')) return Vorg > 0 ? n(r) / Vorg : 0;
        if (r.startsWith('g:')) return (n(r) * 0.0831446 * this.T) / Vg;
        return n(r) > 0 ? 1 : 0;
      },
      area: (s) => { const nn = n('s:' + s); if (!nn) return 0; const a = this.a0[s]; return a && a[1] > 0 ? a[0] * Math.pow(nn / a[1], 2 / 3) : nn * 200; },
      T: this.T, pH: this.pH, V, Vorg, stir: p.stir ?? 0.5, arr: (Ea) => Math.exp((-Ea * 1000 / 8.314462) * (1 / this.T - 1 / 298.15)),
      tent: p.tent ?? false, lys: p.lys ?? 0.2, mem: this.mem, dt,
    };
  }
  bruk(st: Record<Ref, number>, xi: number) { for (const r in st) if (r !== 'H2O') this.n[r] = (this.n[r] ?? 0) + st[r] * xi; else if (this.n.H2O !== undefined) this.n.H2O += st[r] * xi; }
  /** Ett steg med kuraterte reaksjoner, begrenset mot tømming slik kjernen gjør. */
  steg(rx: KineticReaction[], dt: number): number[] {
    const x = this.ctx(dt);
    const omf = rx.map((r) => {
      for (const k of r.krever ?? Object.keys(r.stoich).filter((k) => r.stoich[k] < 0 && k !== 'aq:H+' && k !== 'H2O')) if (x.n(k) <= 0) return 0;
      let xi = r.rate(x) * dt;
      for (const k in r.stoich) if (r.stoich[k] < 0 && k !== 'aq:H+' && k !== 'H2O') xi = Math.min(xi, x.n(k) / -r.stoich[k]);
      return Math.max(0, xi);
    });
    omf.forEach((xi, i) => { if (xi > 0) this.bruk(rx[i].stoich, xi); });
    this.t += dt;
    return omf;
  }
  /** Kjør til betingelsen er sann. Returnerer tiden, eller Infinity. */
  kjor(rx: KineticReaction[], til: (a: Attrapp) => boolean, maks = 3600, dt = 0.05): number {
    while (this.t < maks) { this.steg(rx, dt); if (til(this)) return this.t; }
    return Infinity;
  }
}

/** Formel for en Ref: registeret først, så tabellen i ligning.ts, så id-en selv. null for blandinger. */
export function formelFor(ref: Ref): string {
  if (ref === 'H2O') return 'H2O';
  const id = ref.slice(ref.indexOf(':') + 1);
  if (ref.startsWith('aq:')) { const c = reg.component.get(id); if (c) return c.formula + (c.charge ? (c.charge > 0 ? '+' : '-') + Math.abs(c.charge) : ''); if (reg.aqSpecies.has(id)) return FORMEL[id] ?? id; }
  const s = reg.substance.get(id);
  if (s?.formula) return s.formula;
  return FORMEL[id] ?? id;
}

/** Ubalanse per grunnstoff og ladning; {} når alt stemmer. */
export function ubalanse(st: Record<Ref, number>): Record<string, number> {
  const sum: Record<string, number> = {};
  for (const r in st) {
    const t = tolkFormel(formelFor(r));
    if (!t) throw new Error(`Ukjent formel for ${r}: ${formelFor(r)}`);
    for (const [g, v] of [...Object.entries(t.atomer), ['q', t.ladning] as const]) sum[g] = (sum[g] ?? 0) + v * st[r];
  }
  return Object.fromEntries(Object.entries(sum).filter(([, v]) => Math.abs(v) > 1e-6));
}

export function finnesIRegister(ref: Ref): boolean {
  if (ref === 'H2O') return true;
  const k = ref.indexOf(':'), fase = ref.slice(0, k), id = ref.slice(k + 1);
  return fase === 'aq' ? reg.component.has(id) || reg.aqSpecies.has(id) : reg.substance.has(id);
}
export const registerFylt = () => ({ komponenter: reg.COMPONENTS.length > 0, stoffer: reg.SUBSTANCES.length > 0, organisk: reg.substance.has('etanol'), uorganisk: reg.substance.has('NaCl') });
