/** Oksidlaget på eloksert aluminium: porene tar opp fargestoff, kokende vann tetter dem, og laget isolerer. */
import { molarMasse } from '../chem/formula.ts';
import type { Mixture } from '../chem/mixture.ts';
import { epsAt, LAMBDA, transmittedRGB } from '../chem/spectra.ts';
import { nedsenket } from './strom-geometri.ts';
import type { LabObject } from './types.ts';
import { stor, type World } from './world.ts';

interface Lag { /** Fargestoff i porene, mol per form. */ stoff: Record<string, number>; /** Hvor tette porene er, 0–1. */ tett: number; /** Høyden og flaten som er eloksert, cm og cm². */ h: number; A: number }
/** Tettheten til det porøse laget er rundt 3,0 g/cm³ (anslag). */
const MOL = 101.96, TETTHET = 3;
export const elokstykkelse = (o: LabObject): number => { const n = o.state.belegg?.Al2O3 ?? 0, l = o.state.eloks as Lag | undefined; return n && l ? ((n * MOL) / TETTHET / l.A) * 1e4 : 0; };
/** Poreveggene er rundt 15 m² per gram oksid, og ett molekyl tar rundt 1 nm² (anslag). Det gir 1 µmol på et lag som veier 40 mg. */
const PLASS = 0.0026;
/** Metter 8 µm på 5–10 min ved 65 °C (SwissEduc, «Eloxieren»). Tykkere lag tar lengre tid, og kaldt bad går saktere. */
const fargetid = (um: number, T: number) => 180 * (um / 8) * Math.exp(3000 * (1 / T - 1 / 338.15));
/** Oksidet tar opp vann og sveller når vannet er varmere enn rundt 80 °C. Ti minutters koking holder. */
const TETTETID = 180;

interface Farge { id: string; c: number; plass: number }
function fargestoffer(m: Mixture): Farge[] {
  const ut: Farge[] = []; if (!m.harPolar) return ut;
  for (const s of m.analyse().species) {
    if (!(s.c > 1e-6)) continue; const sp = m.db.spes.get(s.id), d = m.db.comp.get(s.id) ?? m.db.data.species.find((x) => x.id === s.id);
    if (!sp || !d?.bands?.some((b) => b.eps > 5000) || !/C\d/.test(Object.keys(sp.stoich).map((k) => m.db.comp.get(k)?.formula ?? '').join(' '))) continue;
    ut.push({ id: s.id, c: s.c, plass: sp.z > 0 ? 0.1 : 1 }); // oksidet er positivt ladd og holder best på anioner
  }
  return ut;
}
/** Fargestoffet bytter plass med hydroksid i porene, så det er syreformen som går ut av løsningen. */
function flytt(m: Mixture, id: string, n: number): number {
  const sp = m.db.spes.get(id)!; let g = 0;
  for (const c in sp.stoich) { m.state.aq[c] = (m.state.aq[c] ?? 0) + n * sp.stoich[c]; g += n * sp.stoich[c] * molarMasse(m.db.comp.get(c)!.formula); }
  m.state.aq['H+'] = (m.state.aq['H+'] ?? 0) - n * sp.z; m.state.water += n * sp.h2o; m.rt.stille = false;
  return g - n * sp.z * 1.008;
}

export function eloksert(w: World, o: LabObject, dt: number): void {
  const s = o.state, n = s.sub === 'Al' ? s.belegg?.Al2O3 ?? 0 : 0; if (n < 2e-6) { if (s.eloks) { delete s.eloks; delete s.farget; } return; }
  const r = w.rt(o.id).mem; r.eloks = (r.eloks ?? 0) + dt; if (r.eloks < 1) return; const h = r.eloks; r.eloks = 0;
  const d = o.parent ? nedsenket(w, o) : null, l: Lag = (s.eloks ??= { stoff: {}, tett: 0, h: 0, A: 1 });
  if (n > (r.n ?? 0) + 1e-9 && d) { if (d.A > l.A) { l.A = d.A; l.h = d.dyp; } r.n = n; if (l.tett < 0.5) return; }
  if (!d || !d.v.mix.harPolar) return;
  const m = d.v.mix, T = m.state.T, um = elokstykkelse(o), dekt = Math.min(1, d.dyp / Math.max(0.1, l.h)), apen = (1 - l.tett) ** 3 * dekt;
  let sumn = 0; for (const k in l.stoff) sumn += l.stoff[k];
  if (apen > 1e-3) {
    const F = fargestoffer(m), tau = fargetid(um, T), plass = PLASS * n; let c = 0; for (const f of F) c += f.c * f.plass;
    const mal = plass * (c / (c + 3e-4)), ny = Math.max(0, mal - sumn) * -Math.expm1((-h * apen) / tau); // halv metning ved 0,1 g/L (anslag)
    for (const f of F) { const x = Math.min(ny * ((f.c * f.plass) / c), 0.5 * f.c * m.Vp); if (x > 0) { l.stoff[f.id] = (l.stoff[f.id] ?? 0) + x; s.masse += flytt(m, f.id, -x) * -1; } }
    if (sumn > mal) for (const k in l.stoff) { const x = l.stoff[k] * (1 - mal / sumn) * -Math.expm1((-h * apen) / (6 * tau)); l.stoff[k] -= x; s.masse -= flytt(m, k, x); }
    if (sumn > 0.5 * plass) w.meldSjelden(`farget:${o.id}`, 1e9, 'info', `${stor(w.navnB(o))}: Porene i oksidlaget har tatt opp fargestoff. Blankt aluminium tar ikke farge.`, o.id);
  } else if (l.tett > 0.9 && sumn < 1e-9 && fargestoffer(m).length) w.meldSjelden(`tett:${o.id}`, 1e9, 'info', `${stor(w.navnB(o))}: Oksidlaget er tettet, så fargestoffet slipper ikke inn i porene.`, o.id);
  const pH = m.pH ?? 7;
  if (T > 343 && pH > 3.5 && pH < 9 && l.tett < 1) {
    const x = (1 - l.tett) * -Math.expm1((-h * dekt * Math.min(1, Math.max(0, (T - 348) / 20))) / TETTETID); l.tett += x;
    const v = 0.5 * n * x; if (m.state.water > v) { m.state.water -= v; s.masse += v * 18.015; } // Al₂O₃ + H₂O → 2AlO(OH), rundt halvparten av laget (anslag)
    if (l.tett > 0.95) w.meldSjelden(`tettet:${o.id}`, 1e9, 'info', `${stor(w.navnB(o))}: Oksidet har tatt opp vann og svellet, og porene er tettet.`, o.id);
  }
  // Lyset går gjennom laget to ganger, og metallet under er matt grått.
  const A = LAMBDA.map((x) => { let a = 0; for (const k in l.stoff) { const b = m.db.comp.get(k)?.bands ?? m.db.data.species.find((q) => q.id === k)?.bands; if (b) a += (l.stoff[k] / l.A) * 1000 * epsAt(b, x); } return 2 * a; });
  if (sumn > 0 || s.farget) s.farget = transmittedRGB(A, 1).map((x) => +(0.55 * x).toFixed(3));
}

/**
 * Motstanden gjennom laget, Ω. I sur løsning uten spenning på forhånd leder syra i porene, og kretsen regner selv med oksidet i bunnen. Ellers er
 * laget en isolator: rundt 10⁵ Ω·cm² med åpne porer og 10⁷ Ω·cm² når det er tettet (anslag ut fra impedansmålinger i saltvann).
 */
export function lagmotstand(o: LabObject, A: number, pH: number): number {
  if (elokstykkelse(o) < 0.5) return 0;
  const t = (o.state.eloks as Lag).tett; return (t > 0.3 ? 1e7 : pH < 2.5 ? 0 : 1e5) / Math.max(0.1, A);
}
