/**
 * Utsalting: et salt som binder mye vann, skyver alkohol eller aceton ut av vannet, og de legger seg som et eget lag øverst.
 * Løsemiddelet går ut når aktiviteten x·γ(van Laar)·e^(k·m) kommer over 0,7. For kaliumkarbonat (0,6 per mol/kg) følger det
 * målingene til Salabat og Hashemi (J. Chem. Eng. Data 51 (2006) 1194) for etanol og propanolene fra 0,3 til 7 mol/kg. Natriumklorid får
 * etanolen aldri til å skille seg ut, men propan-2-ol og aceton. Bidragene fra de andre ionene er anslag etter Hofmeister-rekka.
 */
import type { Mixture } from './mixture.ts';
import type { ChemDb } from './db.ts';
import type { System } from './solver.ts';
import { vanLaar } from './thermo.ts';

const X_MAKS = 0.3;
/** Aktiviteten der løsemiddelet går ut. Aceton og vann er helt blandbare også med tiocyanat til stede, og trenger rundt 1,5 mol/kg natriumklorid. */
const LOSEMIDLER = new Map([['etanol', 0.7], ['propan-1-ol', 0.7], ['propan-2-ol', 0.7], ['propanon', 0.8]]);
/** ln-bidrag per mol ion og kg vann */
const ION: Record<string, number> = {
  'CO3-2': 0.46, 'SO4-2': 0.26, 'PO4-3': 0.7, 'HPO4-2': 0.35, 'HCO3-': 0.08, 'SO3-2': 0.3, 'S2O3-2': 0.3, 'sitrat-3': 0.7, 'tartrat-2': 0.35, 'CrO4-2': 0.3, 'C2O4-2': 0.3, 'F-': 0.08, 'OH-': 0.08,
  'CH3COO-': 0.05, 'Cl-': 0.01, 'NO3-': -0.03, 'I-': -0.05, 'SCN-': -0.05, 'Na+': 0.09, 'K+': 0.07, 'NH4+': 0.03, 'Mg+2': 0.12, 'Ca+2': 0.05, 'H+': 0,
};
const bidrag = new WeakMap<System, Float64Array>();
function hPerArt(m: Mixture, sys: System): Float64Array {
  let h = bidrag.get(sys);
  if (!h) {
    h = Float64Array.from(sys.species, (id, j) => {
      if (id in ION) return ION[id];
      if (!sys.z[j]) return 0;
      let sum = 0; const st = m.db.spes.get(id)!.stoich;
      if ((st['H+'] ?? 0) > 0) return 0.02;
      for (const k in st) sum += st[k] * (ION[k] ?? 0);
      return Math.max(0, sum);
    });
    bidrag.set(sys, h);
  }
  return h;
}

/** Hvor stor del av alkoholen (og acetonen) som ikke får plass i vannet. 0 når alt er én væske. */
export function utsaltet(m: Mixture): number {
  const s = m.state;
  let n = 0, mest = 0, hoved = '';
  for (const id of LOSEMIDLER.keys()) { const v = (s.aq[id] ?? 0) + (s.org[id] ?? 0); n += v; if (v > mest) { mest = v; hoved = id; } }
  if (!(n > 2e-3 * s.water) || s.water < 1e-3) return 0;
  const { sys, L } = m.losning(), h = hPerArt(m, sys);
  let k = 0, sur = 0; for (let j = 0; j < sys.ns; j++) { if (h[j]) k += h[j] * L.n[j]; if (sys.species[j] === 'H+') sur = L.n[j]; }
  // En sterk syre binder vannet, men protonene binder alkoholen også. Etanol og svovelsyre blandes i alle forhold.
  k -= 0.3 * sur;
  const e = Math.exp(k / (s.water * 0.018015)), a = (x: number) => x * Math.exp(vanLaar(hoved, x)[0]) * e;
  const topp = LOSEMIDLER.get(hoved)!;
  if (!(a(X_MAKS) > topp)) return 0;
  let lo = 0, hi = X_MAKS;
  for (let i = 0; i < 30; i++) { const x = 0.5 * (lo + hi); if (a(x) > topp) hi = x; else lo = x; }
  const plass = (hi / (1 - hi)) * s.water;
  return n > 1.01 * plass ? 1 - plass / n : 0;
}

/** Løsemidlene som går i det øverste laget sammen med alkoholen. */
export const erLosemiddel = (id: string) => LOSEMIDLER.has(id);

const paaKull = new WeakMap<ChemDb, [string, string, Record<string, number>][]>();
/** Stoffer aktivt kull tar opp: fargede organiske stoffer over 150 g/mol, jod og koffein. */
export function adsorberes(db: ChemDb): [string, string, Record<string, number>][] {
  let l = paaKull.get(db);
  if (!l) {
    l = [];
    const enkelt = new Set(['Na+', 'K+', 'Cl-', 'H+']);
    for (const c of db.comp.values()) if (c.id === 'I2' || c.id === 'koffein' || (c.bands && db.spes.get(c.id)!.M > 150 && /C\d/.test(c.formula) && !/Fe|Co|Cu|Ni|Mn/.test(c.formula))) {
      for (const i of db.stoff.values()) if (i.s.fase === 's' && !i.s.blanding && i.s.aq?.stoich[c.id] === 1 && !i.s.aq.h2o && Object.keys(i.s.aq.stoich).every((k) => k === c.id || enkelt.has(k))) { l.push([c.id, i.s.id, i.s.aq.stoich]); break; }
    }
    paaKull.set(db, l);
  }
  return l;
}

const fargestoffer = new WeakMap<ChemDb, [string, string, Record<string, number>][]>();
/** Store fargede ioner fra organiske fargestoffer: [komponent, fast stoff, støkiometri]. De liker seg bedre i alkoholen enn i saltvannet. */
export function fargestoffliste(db: ChemDb): [string, string, Record<string, number>][] {
  let l = fargestoffer.get(db);
  if (!l) {
    l = [];
    for (const c of db.comp.values()) if (c.charge < 0 && c.bands && db.spes.get(c.id)!.M > 250) {
      for (const i of db.stoff.values()) if (i.s.fase === 's' && i.s.aq?.stoich[c.id] === 1 && !i.s.aq.h2o) { l.push([c.id, i.s.id, i.s.aq.stoich]); break; }
    }
    fargestoffer.set(db, l);
  }
  return l;
}
