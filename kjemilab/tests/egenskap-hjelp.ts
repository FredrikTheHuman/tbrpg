/** Lager en tilfeldig blanding av stoffer fra hylla, lar den gå, og kontrollerer det som alltid må gjelde. */
import { Mixture } from '../src/chem/mixture.ts';
import { SUBSTANCES } from '../src/chem/registry.ts';
import { tolkFormel } from '../src/chem/formula.ts';
import type { MixEnv, Reagens, Substance } from '../src/chem/types.ts';

const HYLLE = SUBSTANCES.filter((s) => s.paaHylla);
/** Fast frø: samme blandinger hver gang (mulberry32). */
export const tilfeldig = (a: number) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/** Gram: fra 0,1 mg til mer enn det er plass til. */
const GRAM = [0, 1e-4, 0.01, 0.2, 1, 5, 20, 100], ML = [0, 0.05, 1, 10, 50, 100, 1000], MOLAR = [0, 1e-6, 0.01, 0.1, 1, 6, 18];

function reagens(s: Substance, r: () => number): Reagens {
  const v = <T,>(l: T[]) => l[Math.floor(r() * l.length)], T = r() < 0.2 ? Math.round(-40 + 130 * r()) : undefined;
  const q: Reagens = { sub: s.id, ...(T !== undefined ? { T } : {}) };
  if (!s.blanding && s.aq && r() < 0.5) return r() < 0.8 ? { ...q, M: v(MOLAR), mL: v(ML) } : { ...q, pst: Math.round(100 * r()), mL: v(ML) };
  if (s.fase === 's' && !(s.blanding?.per === 'L')) return { ...q, g: v(GRAM), ...(s.former.length ? { form: v(s.former) } : {}) };
  return r() < 0.1 ? { ...q, g: v(GRAM) } : { ...q, mL: v(ML) };
}

/** Mol av hvert grunnstoff utenom C, H, N og O, som lufta også har. `ut` er gassen som har gått til rommet. */
export function grunnstoffer(m: Mixture, ut: Record<string, number> = {}): Map<string, number> {
  const sum = new Map<string, number>(), s = m.state;
  const til = (formel: string, n: number) => { const a = tolkFormel(formel)?.atomer ?? {}; for (const e in a) if (!'CHNO'.includes(e)) sum.set(e, (sum.get(e) ?? 0) + n * a[e]); };
  for (const k in s.aq) til(m.db.comp.get(k)!.formula, s.aq[k]);
  for (const o of [s.org, s.gas, ut]) for (const k in o) til(m.db.info(k).s.formula, o[k]);
  for (const l of s.solids) til(m.db.info(l.sub).s.formula, l.mol);
  return sum;
}
const like = (a: Map<string, number>, b: Map<string, number>) => { const f: string[] = []; for (const e of new Set([...a.keys(), ...b.keys()])) { const x = a.get(e) ?? 0, y = b.get(e) ?? 0; if (!(Math.abs(x - y) <= 1e-6 * Math.max(x, y) + 1e-9)) f.push(`${e}: ${x} mol mot ${y}`); } return f; };

/** Er alt i orden med tallene? Tom liste når svaret er ja. */
export function sjekk(m: Mixture, masseInn: number, kaldest = -80): string[] {
  const f: string[] = [], s = m.state;
  let z = 0, sum = 0; for (const k in s.aq) { const c = m.db.comp.get(k)!.charge * s.aq[k]; z += c; sum += Math.abs(c); }
  if (!(Math.abs(z) <= 1e-9 * sum + 1e-11)) f.push(`ladning ${z} av ${sum}`);
  const masse = m.totalmasse() + m.rt.regnskap.gUt;
  if (!(Math.abs(masse - masseInn) <= 1e-6 * masseInn + 1e-7)) f.push(`masse ${masse} mot ${masseInn}`);
  const T = s.T - 273.15; if (!(T > kaldest && T < 1500)) f.push(`T ${T}`);
  const pH = m.pH; if (pH !== null && !(pH > -3 && pH < 17)) f.push(`pH ${pH}`);
  for (const [navn, o] of [['tilstand', s], ['analyse', m.analyse()], ['utseende', m.visual(5)]] as const) JSON.stringify(o, (k, v) => { if (typeof v === 'number' && !Number.isFinite(v)) f.push(`${navn}: ${k} = ${v}`); return v; });
  for (const [k, n] of [...Object.entries(s.aq).filter(([k]) => k !== 'H+'), ...Object.entries(s.org), ...Object.entries(s.gas), ['H2O', s.water] as const, ...s.solids.map((l) => [l.sub, Math.min(l.mol, l.area)] as const)]) if (n < 0) f.push(`${k} = ${n}`);
  return f;
}

export interface Valg { stoffer?: Reagens[]; tid?: number; vis?: (t: string) => void }
export function blandingsprove(fro: number, valg: Valg = {}): string[] {
  const r = tilfeldig(fro), m = new Mixture(), antall = 1 + Math.floor(4 * r()), oppskrift: string[] = [], start = performance.now();
  const env: Partial<MixEnv> = { Tamb: 293.15, P: 1.01325, UA: 0.12, Cves: 50, stir: r() < 0.3 ? 0 : r(), capacity: r() < 0.1 ? 0.02 : 1.2, opening: r() < 0.15 ? 0 : 40, surface: 40, tent: false, lys: 0.3, heatW: 0 };
  let inn = 0; const gasser: Record<string, number> = {}, grunn = new Map<string, number>();
  const steg = (dt: number) => { const u = m.step(dt, env).gasOut; for (const k in u) gasser[k] = (gasser[k] ?? 0) + u[k]; };
  const feil = (f: string[]) => f.map((q) => `frø ${fro} [${oppskrift.join(' + ')}] ${q}`);
  try {
    const liste = valg.stoffer ?? Array.from({ length: antall }, () => reagens(HYLLE[Math.floor(r() * HYLLE.length)], r));
    const kaldest = liste.some((q) => q.sub === 'N2_flytende') ? -197 : -80; // flytende nitrogen koker ved -196 °C
    for (const q of liste) {
      oppskrift.push(JSON.stringify(q)); valg.vis?.(JSON.stringify(q));
      const ny = Mixture.fraReagens(q); inn += ny.totalmasse(); for (const [e, n] of grunnstoffer(ny)) grunn.set(e, (grunn.get(e) ?? 0) + n); m.merge(ny);
      const f = sjekk(m, inn, kaldest); if (f.length) return feil(f);
      for (let k = 0; k < 10; k++) steg([0.05, 0.1, 0.3][k % 3]);
      const g = [...sjekk(m, inn, kaldest), ...like(grunnstoffer(m, gasser), grunn)]; if (g.length) return feil(g);
    }
    env.heatW = r() < 0.3 ? 400 * r() : 0; env.tent = r() < 0.15;
    if (env.heatW || env.tent) oppskrift.push(`${env.heatW!.toFixed(0)} W${env.tent ? ' flamme' : ''}`);
    for (let t = 0; t < (valg.tid ?? 12); t += 0.4) steg(0.4);
    env.heatW = 0; env.tent = false; steg(30); steg(0);
    const f = [...sjekk(m, inn, kaldest), ...like(grunnstoffer(m, gasser), grunn)]; if (f.length) return feil(f);
  } catch (e) { return feil([`unntak ${(e as Error).stack?.split('\n').slice(0, 3).join(' ')}`]); }
  const ms = performance.now() - start; if (ms > 20_000) return feil([`brukte ${(ms / 1000).toFixed(0)} s`]);
  return [];
}
