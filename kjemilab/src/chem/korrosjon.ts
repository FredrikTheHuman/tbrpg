/** Korrosjon i stille væske: ved katoden tar oksygenet opp elektroner og gjør vannet basisk, og ved anoden felles jern(II) der det går i løsning. */
import { Mixture, flate } from './mixture.ts';
import { sigmaRGB } from './spectra.ts';
import { absorbans } from './visual.ts';
import type { Fargefelt, RGB } from './types.ts';

/** Mol O₂ som reduseres per omgang av hver reaksjon. Hvert O₂ gir fire OH⁻ ved katoden. */
const OKSYGEN: Record<string, number> = { rust: 3, ferroksyl: 1, sinkkorrosjon: 1 };
const KATODE = '_korr:katode', ANODE = '_korr:anode', BLAA = 'Fe3[Fe(CN)6]2';
/**
 * Sjiktet ved katoden: tykkelse i cm, og hvor fort det blandes inn når væska står i ro, s. Ingen bobler rører her, så det holder seg lenger enn ved elektrodene i
 * electro.ts. OH⁻ går da 0,5 mm ved diffusjon (D = 5,3·10⁻⁵ cm²/s) før strømningene i væska tar over: 0,3 cm · 0,05 cm / D ≈ 300 s.
 */
const SJIKT = 0.3, TAU = 300;
/** Andelen av det blå bunnfallet som blir sittende der det dannes (anslag). Resten driver av gårde som en sky. */
const FESTER = 0.8;

/** Kalles for hver reaksjonsomgang: `xi` mol er omsatt. */
export function korroder(m: Mixture, id: string, xi: number): void {
  const o = OKSYGEN[id]; if (!o) return;
  const mem = m.state.mem, A = m.areal('Fe') + m.areal('Cu') + m.areal('Zn');
  if (A > 0) mem[KATODE] = Math.max(-0.01, (mem[KATODE] ?? 0) - (4 * o * xi) / ((A * SJIKT) / 1000));
  if (id === 'ferroksyl') mem[ANODE] = (mem[ANODE] ?? 0) + (2 / 3) * xi;
}

/** Sjiktet blandes inn i væska, og bunnfallet fester seg på jernet eller virvles opp. */
export function korrosjonssjikt(m: Mixture, stir: number, h: number): void {
  const mem = m.state.mem;
  if (mem[KATODE]) { mem[KATODE] *= Math.exp(-h * (1 / TAU + 0.5 * stir)); if (mem[KATODE] > -1e-9) delete mem[KATODE]; }
  const jern = m.areal('Fe'); if (mem[ANODE] === undefined) return;
  const i = m.db.info(BLAA), fast = m.state.solids.find((l) => l.sub === BLAA && l.paa), loest = m.state.solids.find((l) => l.sub === BLAA && !l.paa);
  if (stir > 0.1 && fast) { const n = fast.mol * (1 - Math.exp(-h * stir)); fast.area *= 1 - n / fast.mol; fast.mol -= n; m.leggFast({ sub: BLAA, mol: n, form: 'bunnfall', area: flate(i, 'bunnfall', n * i.M), susp: 1 }); mem[ANODE] = 0; return; }
  const n = Math.min(loest?.mol ?? 0, FESTER * mem[ANODE]);
  if (!(n > 1e-12) || !loest || !(jern > 0)) return;
  mem[ANODE] -= n / FESTER; loest.area *= 1 - n / loest.mol; loest.mol -= n; if (loest.mol < 1e-15) m.state.solids.splice(m.state.solids.indexOf(loest), 1);
  m.leggFast({ sub: BLAA, mol: n, form: 'belegg', area: Math.min(flate(i, 'belegg', n * i.M), 3 * jern), susp: 0, paa: 'Fe' });
}

/** Væska helt inntil katodeområdet på et metall som korroderer, eller null når den er som ellers i glasset. */
export function katodelag(m: Mixture): Mixture | null {
  const d = m.state.mem[KATODE] ?? 0;
  return d < -1e-7 ? sjikt(m, d) : null;
}

/** 1 mL av løsningen med `d` mol/L mer (eller mindre) H⁺. */
export function sjikt(m: Mixture, d: number): Mixture | null {
  const V = m.Vp;
  if (V < 1e-6 || m.state.water < 1e-6) return null;
  const f = 1e-3 / V, aq: Record<string, number> = {};
  for (const k in m.state.aq) aq[k] = m.state.aq[k] * f;
  aq['H+'] = (aq['H+'] ?? 0) + d * 1e-3;
  return new Mixture({ T: m.state.T, water: m.state.water * f, aq }, m.db);
}

const husket = new WeakMap<Mixture, { nokkel: string; felt: Fargefelt[] }>();
/** Indikatoren slår om i sjiktet ved katoden. Den er på kobberet når det er med, ellers på jernet. */
export function fargefelt(m: Mixture, cm: number): Fargefelt[] {
  const d = m.state.mem[KATODE] ?? 0; if (!(d < -1e-7)) return [];
  const nokkel = `${Math.log(-d).toFixed(1)}|${(m.pH ?? 7).toFixed(1)}|${m.Vp.toPrecision(2)}|${cm.toFixed(1)}`, g = husket.get(m);
  if (g?.nokkel === nokkel) return g.felt;
  const l = sjikt(m, d), ved = ['Cu', 'Fe', 'Zn'].find((s) => m.areal(s) > 0), felt: Fargefelt[] = [];
  if (l && ved) {
    const inne = sigmaRGB(absorbans(l, 'polar'), cm), ute = sigmaRGB(absorbans(m, 'polar'), cm), sigma = inne.map((v, k) => Math.max(0, v - ute[k])) as RGB;
    if (Math.max(...sigma) > 0.02) felt.push({ ved, del: 'katode', sigma, pH: l.pH ?? 7 });
  }
  husket.set(m, { nokkel, felt });
  return felt;
}
