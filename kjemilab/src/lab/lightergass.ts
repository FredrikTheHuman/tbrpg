/** Butan fra lighteren uten flamme: gjennom en slange til det den er koblet til, eller rett ut i rommet. */
import { flammeNaer } from './heat.ts';
import { gjennomSlange, lever, slangeFra } from './gasflow.ts';
import { anker, utstyr } from './catalog.ts';
import { Rbar } from '../chem/gases.ts';
import type { LabObject } from './types.ts';
import type { World } from './world.ts';

/** Gasstrømmen med knappen helt inne, mL/s. Anslag: en flamme på 40 W bruker 0,4 mL/s, og ventilen åpner mer når den ikke skal tenne. */
const STROM = 1.5;
const M_BUTAN = 58.12;

export function lightergass(w: World, dt: number): void {
  for (const o of w.objects.values()) if (o.type === 'lighter') slipp(w, o, dt);
}
function slipp(w: World, o: LabObject, dt: number): void {
  const s = o.state, k = slangeFra(w, o.id);
  if (!s.gass || s.tent || !(s.brenselG > 0)) {
    if (k) k.slange.mLs = 0;
    if (s.gass && !s.tent && s.brenselG <= 0) { s.gass = false; w.melding('info', 'Lighteren er tom for gass. Ta fram en ny.', o.id); }
    return;
  }
  const mot = k?.mot.type === 'gummipropp' && k.mot.parent ? w.objekt(k.mot.parent.id) : k?.mot;
  const n = Math.min((STROM / 1000) * (w.P / (Rbar * w.Tamb)) * dt, s.brenselG / M_BUTAN);
  if (!k || !mot) {
    s.brenselG -= n * M_BUTAN;
    const p = w.verdenspunkt(o.id, anker(utstyr(o.type).modell ?? o.type, 'flamme'));
    if (flammeNaer(w, p, 0.12, o.id)) { s.tent = true; s.gass = false; w.meldSjelden('antent', 30, 'fare', 'Gassen fra lighteren tar fyr i flammen ved siden av.', o.id); }
    else w.meldSjelden('ut', 120, 'advarsel', 'Butan strømmer rett ut i rommet. Gassen er brannfarlig og tyngre enn luft. Fest en slange på tuten, eller slipp knappen.', o.id);
    return;
  }
  const rest = lever(w, k.mot, gjennomSlange(w, k.slange, { butan: n }), w.Tamb, dt)?.butan ?? 0, ut = n - rest;
  s.brenselG = Math.max(0, s.brenselG - ut * M_BUTAN);
  k.slange.mLs = STROM * (ut / n);
}
