/** Smelting av blandinger av organiske stoffer: et stoff som løser seg i smelta til et annet, senker smeltepunktet og gjør intervallet bredere. */
import { flate, type Mixture } from './mixture.ts';
import { R } from './thermo.ts';
import type { SubstanceId } from './types.ts';

interface Del { id: SubstanceId; n: number; smelt: number; Tm: number; H: number }
/** Løseligheten i en ideell smelte (Schröder–van Laar): ln x = −ΔH/R·(1/T − 1/Tm). De faste stoffene regnes som rene korn uten blandkrystaller. */
const x = (d: Del, T: number): number => (T >= d.Tm ? 1 : Math.exp((-d.H / R) * (1 / T - 1 / d.Tm)));

/** Hvor mye av hvert stoff som er smeltet ved likevekt, mol. */
export function smeltetVed(deler: Del[], T: number): number[] {
  const xs = deler.map((d) => x(d, T)), hel = new Set<number>(); // hel: stoffene som er helt smeltet
  for (;;) {
    let sum = 0, nU = 0, forst = -1, q = Infinity;
    deler.forEach((d, i) => { if (hel.has(i)) nU += d.n; else { sum += xs[i]; if (d.n / xs[i] < q) { q = d.n / xs[i]; forst = i; } } });
    if (forst < 0) return deler.map((d) => d.n);
    const N = sum < 1 ? nU / (1 - sum) : Infinity;
    if (N <= q) return deler.map((d, i) => (hel.has(i) ? d.n : xs[i] * N));
    hel.add(forst);
  }
}

/** Tiden det tar før korn som ligger inntil hverandre, er i likevekt med smelta mellom dem, s (anslag for finknust stoff). */
const TAU = 2;

/** Smelter eller størkner blandingen. Gir stoffene den tok seg av, eller null når det er ett rent stoff. `C` er varmekapasiteten i J/K. */
export function blandsmelte(m: Mixture, h: number, C: number): { deler: Set<SubstanceId>; navn: string[]; for: number; etter: number } | null {
  const s = m.state, d = new Map<SubstanceId, Del>();
  if (s.solids.length < 2) return null;
  let kald = Infinity;
  for (const l of s.solids) {
    const i = m.db.info(l.sub).s;
    if (i.fase !== 's' || !i.dHfus || i.smp === undefined || !i.klasse.includes('organisk') || i.klasse.includes('salt')) continue;
    let e = d.get(l.sub); if (!e) { d.set(l.sub, (e = { id: l.sub, n: 0, smelt: 0, Tm: i.smp + 273.15, H: i.dHfus * 1000 })); kald = Math.min(kald, e.Tm); }
    e.n += l.mol; if (l.smeltet) e.smelt += l.mol;
  }
  if (d.size < 2 || s.T < kald - 130 || m.volume > 0.05 * m.fastVolum) return null;
  const deler = [...d.values()], n = deler.reduce((a, e) => a + e.n, 0), mest = Math.max(...deler.map((e) => e.n));
  if (n - mest < 2e-3 * n) return null; // så lite flytter ikke smeltepunktet mer enn en tidel
  const smeltet = deler.reduce((a, e) => a + e.smelt, 0), T0 = s.T, ut = { deler: new Set(d.keys()), navn: deler.map((e) => e.id), for: smeltet / n, etter: smeltet / n };
  const over = smeltetVed(deler, T0).reduce((a, v) => a + v, 0) - smeltet;
  if (Math.abs(over) < 1e-7 * n || (over < 0 && smeltetVed(deler, T0 + 1).reduce((a, v) => a + v, 0) > smeltet)) return ut; // smelta underkjøles litt før den størkner
  // Smeltingen tar varme, så temperaturen og mengden må finnes sammen: C·(T0 − T) = Σ ΔH·Δn.
  let lo = T0 - (over > 0 ? 40 : 0), hi = T0 + (over < 0 ? 40 : 0);
  const rest = (T: number) => C * (T0 - T) - smeltetVed(deler, T).reduce((a, v, i) => a + deler[i].H * (v - deler[i].smelt), 0);
  for (let k = 0; k < 40; k++) { const T = (lo + hi) / 2; if (rest(T) > 0) lo = T; else hi = T; }
  const mal = smeltetVed(deler, lo), f = -Math.expm1(-h / TAU);
  deler.forEach((e, i) => {
    let dn = f * (mal[i] - e.smelt); const inn = dn > 0, info = m.db.info(e.id); dn = Math.abs(dn); if (dn < 1e-14) return;
    ut.etter += (inn ? dn : -dn) / n;
    for (const l of s.solids.filter((q) => q.sub === e.id && !q.smeltet === inn)) {
      const b = Math.min(l.mol, dn); if (b <= 0) continue;
      m.leggFast({ sub: e.id, mol: b, form: inn ? l.form : 'klump', area: inn ? l.area * (b / l.mol) : flate(info, 'klump', b * info.M), susp: 0, smeltet: inn || undefined });
      l.area *= 1 - b / l.mol; l.mol -= b; dn -= b;
    }
  });
  m.ryddFast();
  return ut;
}
