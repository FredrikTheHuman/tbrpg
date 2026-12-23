/** Avlesning av en blanding: konsentrasjoner, pH, ledningsevne og redokspotensial. */
import type { Analysis } from './types.ts';
import type { Mixture } from './mixture.ts';
import { nernst } from './redoxmotor.ts';
import { penFormel } from './formula.ts';
import { Rbar } from './gases.ts';

/**
 * Økningen i ledningsevne per grad. De fleste ionene leder 2 % bedre. Hydrogenionet hopper fra vannmolekyl til vannmolekyl og øker bare 1,4 %:
 * Λ for 0,1 M HCl er 275,0 ved 5 °C, 391,1 ved 25 °C og 552,8 ved 55 °C (Hamer og DeWane 1970, NSRDS-NBS 33, tabell 11).
 */
const PER_GRAD = 0.02, PER_GRAD_H = 0.014;

/**
 * Ledningsevne i mS/cm: Σ λ·c med Debye–Hückel–Onsager-korreksjon, utvidet med (1 + 1,3√I) i nevneren.
 * Gir 106 S·cm²/mol for 0,1 M NaCl (CRC: 106,7) og 87 for 1 M (85,8).
 */
export function konduktivitet(m: Mixture): number {
  if (!m.harPolar) return 0;
  const { sys, L } = m.losning(), T = m.state.T - 273.15;
  let I = 0; for (let j = 0; j < sys.ns; j++) I += 0.5 * sys.z[j] ** 2 * (L.n[j] / L.V);
  const r = Math.sqrt(I) / (1 + 1.3 * Math.sqrt(I));
  let k = 0;
  for (let j = 0; j < sys.ns; j++) {
    const z = Math.abs(sys.z[j]); if (!z) continue;
    const l0 = m.db.spes.get(sys.species[j])!.lambda / z;
    k += z * Math.max(0.05 * l0, l0 - z * (30.1 + 0.229 * l0) * r) * (L.n[j] / L.V) * Math.max(0.1, 1 + (sys.species[j] === 'H+' ? PER_GRAD_H : PER_GRAD) * (T - 25));
  }
  // Lite fritt vann gir tregere ioner; ledningsevnen til svovelsyre topper seg derfor rundt 30 %.
  let sum = L.nw; for (let j = 0; j < sys.ns; j++) sum += L.n[j];
  return k * Math.pow(L.nw / sum, 1.5);
}

/** Potensialet til det redoksparet i løsning som har mest av begge former. */
function redokspotensial(m: Mixture, pH: number | null): number | null {
  if (pH === null) return null;
  let best: number | null = null, mx = 1e-7;
  for (const c of m.db.couples) {
    let mn = Infinity;
    for (const d of [c.ox, c.red]) for (const r in d) if (r !== 'H2O' && r !== 'aq:H+') mn = Math.min(mn, r.startsWith('s:') ? (m.areal(r.slice(2)) > 0 ? 1 : 0) : m.conc(r));
    if (mn < Infinity && mn > mx) { mx = mn; best = nernst(c, (r) => m.conc(r), m.state.T, pH); }
  }
  return best;
}

export function analyse(m: Mixture): Analysis {
  const s = m.state, db = m.db, pH = m.pH, species: Analysis['species'] = [];
  let I = 0;
  if (m.harPolar) {
    const { sys, L } = m.losning();
    for (let j = 0; j < sys.ns; j++) {
      const c = L.n[j] / L.V, sp = db.spes.get(sys.species[j])!;
      I += 0.5 * sp.z ** 2 * c;
      if (c > 1e-16) species.push({ id: sp.id, navn: sp.navn, formel: sp.pen, c, ladning: sp.z });
    }
    species.sort((a, b) => b.c - a.c);
  }
  const Vo = m.Vo, Vg = m.gassvolum, gas = Object.entries(s.gas).filter(([, n]) => n > 1e-12);
  return {
    T: s.T - 273.15, pH, vPolar: m.Vp * 1000, vOrg: Vo * 1000, masse: m.vekt(), species,
    org: Object.entries(s.org).filter(([, n]) => n > 0).map(([id, mol]) => ({ id, navn: db.info(id).s.navn, c: mol / Vo, mol })).sort((a, b) => b.mol - a.mol),
    solids: s.solids.map((l) => { const i = db.info(l.sub); return { id: l.sub, navn: i.s.navn, formel: penFormel(i.s.formula || l.sub), mol: l.mol, g: l.mol * i.M, form: l.form, paa: l.paa }; }),
    gas: gas.map(([id, mol]) => { const i = db.info(id); return { id, navn: id === 'H2O' ? 'vanndamp' : i.s.navn, formel: penFormel(i.s.formula || id), p: (mol * Rbar * s.T) / Vg, mol }; }).sort((a, b) => b.p - a.p),
    ionestyrke: I, konduktivitet: konduktivitet(m), Eh: redokspotensial(m, pH),
  };
}
