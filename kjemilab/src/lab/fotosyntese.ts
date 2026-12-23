/** Fotosyntese og celleånding hos vannplanten: CO₂ og O₂ flyttes mellom planten og vannet, og resten (pH, farge) følger av kjemien. */
import type { Mixture } from '../chem/mixture.ts';
import { Rbar } from '../chem/gases.ts';
import { plantelys, ROMLYS } from './plantelys.ts';
import { klem } from './geom.ts';
import type { LabObject } from './types.ts';
import type { World } from './world.ts';

/**
 * Tallene er per gram fersk masse, i mol/s ved 20 °C. Maks 30 µmol CO₂ per time (Van m.fl. 1976, Plant Physiol. 58, hornblad ved lysmetning
 * rundt 600–700 µmol fotoner/m² s og metning av CO₂). Celleåndingen er satt til en tidel (anslag). K er CO₂-konsentrasjonen som gir halv fart, mol/L.
 */
const PLANTE = { maks: 30e-6 / 3600, ande: 3e-6 / 3600, K: 1.5e-4, metning: 650, KO2: 1e-5 };
/** Farten dobles per 10 °C opp til 28,5 °C, der hornblad er på sitt beste, og faller når enzymene i fotosyntesen svikter over 35 °C (anslag). */
const varme = (C: number) => Math.pow(2, (Math.min(C, 28.5) - 20) / 10);
const svikt = (C: number) => 1 / (1 + Math.exp((C - 40) / 2));
/** Skaden per sekund: varmt vann dreper cellene på minutter, og syre, lut og sterkt salt også. */
function skade(T: number, m: Mixture | null): number {
  let s = Math.exp((T - 50) / 3) / 60; if (!m) return s + 1 / 7200; // i lufta tørker det ut på et par timer
  const pH = m.pH; if (pH !== null && (pH < 4 || pH > 10.5)) s += 1 / 300;
  return s;
}
/** Boblene er 1,4 mm vide. */
const BOBLE = 1.4e-3;
/** Steg for gassutvekslingen, s. Farten er så lav at vannet ikke rekker å endre seg på den tiden. */
const HOPP = 10;

function flytt(m: Mixture, art: 'CO2' | 'O2', n: number): void {
  const sp = m.db.spes.get(art); if (!sp) return;
  for (const c in sp.stoich) m.state.aq[c] = (m.state.aq[c] ?? 0) + n * sp.stoich[c];
  m.state.water += n * sp.h2o; m.rt.stille = false;
}

export function vannplante(w: World, o: LabObject, dt: number): void {
  const s = o.state, r = w.rt(o.id).mem; r.acc = (r.acc ?? 0) + dt; if (r.acc < HOPP) return;
  const h = r.acc; r.acc = 0;
  const g = o.parent && w.objekt(o.parent.id), m = g?.mix && g.mix.volume > 3 && g.mix.harPolar ? g.mix : null, T = m ? m.state.T - 273.15 : w.Tamb - 273.15;
  s.helse = klem((s.helse ?? 1) - h * skade(T, m), 0, 1);
  if (s.helse < 0.5) w.meldSjelden('visner', 1e9, 'info', 'Hornbladet er blitt brunt. Cellene er døde, og verken fotosyntesen eller celleåndingen virker lenger.', o.id);
  if (!m || !g) { s.bobler = 0; return; }
  const gram = ((o.state.gram as number) ?? 1) * s.helse, L = (plantelys(w, o.id) + (bakFolie(w, o) ? 0 : ROMLYS)) / PLANTE.metning, V = m.volume / 1000;
  const co2 = m.conc('aq:CO2'), o2 = m.conc('aq:O2');
  // Metningskurve for lyset: 1,2·L/(L + 0,2) er 1 ved metning og halv allerede ved 0,14.
  const foto = PLANTE.maks * gram * (co2 / (PLANTE.K + co2)) * Math.min(1, (1.2 * L) / (L + 0.2)) * varme(T) * svikt(T), ande = PLANTE.ande * gram * varme(T) * svikt(T - 6) * (o2 / (o2 + PLANTE.KO2));
  const netto = Math.min((foto - ande) * h, 0.5 * co2 * V); // mol CO₂ ut av vannet, og like mye O₂ inn
  const tall = Math.max(netto, -0.5 * o2 * V); if (!tall) { s.bobler = 0; return; }
  flytt(m, 'CO2', -tall);
  // Oksygenet løser seg i vannet rundt bladene. Jo nærmere metning vannet er, desto mer kommer som bobler fra snittflaten (anslag: halvparten når vannet er luftmettet).
  const S = o2 / 2.8e-4, b = tall > 0 ? S / (1 + S) : 0;
  flytt(m, 'O2', tall * (1 - b)); if (b > 0) m.addGas('O2', tall * b, m.state.T);
  s.bobler = Math.min(240, ((tall * b) / h) * 60 * ((Rbar * m.state.T) / w.P) * 1000 / BOBLE);
  if (s.bobler > 1) w.meldSjelden('bobler', 1e9, 'info', 'Det kommer små bobler fra stilken på hornbladet. Det er oksygen fra fotosyntesen.', o.id);
  w.endret(g.id);
}
const bakFolie = (w: World, o: LabObject): boolean => { for (let x: LabObject | undefined = o; x; x = x.parent ? w.objekt(x.parent.id) : undefined) if (w.barn(x.id, 'hylse').length) return true; return false; };
