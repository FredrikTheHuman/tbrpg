/** Et hvitt papirark på benken: hva som står på det, og om man ser krysset gjennom det som står oppå. */
import type { LiquidLayerVisual, VesselVisual } from '../chem/types.ts';
import { profilAv } from './catalog.ts';
import type { GlassProfile } from './profiles.ts';
import type { LabObject, ObjId } from './types.ts';
import type { World } from './world.ts';

/** Så mye av lyset papiret og tusjen sender tilbake. */
const PAPIR = 0.87, TUSJ = 0.05;
/** Speilbildet av taket i glass og væske, som alltid ligger oppå det man ser gjennom dem. */
const GJENSKINN = 0.03;
/** Øyet skiller ikke krysset fra papiret når det er mindre enn 1–2 % mørkere. */
export const MINSTE_KONTRAST = 0.0125;
/** Løst stoff som legger seg som et teppe over bunnen. */
const DEKKER = new Set(['bunnfall', 'pulver', 'krystaller']);

/** Radien på det flate i bunnen av glasset, cm. */
const bunnradius = (p: GlassProfile) => Math.max(1, ...p.outer.filter(([, y]) => y < 0.15).map(([r]) => r));

/** Arket med kryss som glasset står midt på, eller undefined. */
export function kryssUnder(w: World, glass: LabObject): LabObject | undefined {
  const p = profilAv(glass); if (!p) return undefined;
  const g = w.worldPose(glass.id), r = bunnradius(p) * 0.01;
  for (const a of w.objects.values()) {
    if (a.type !== 'ark' || a.storrelse !== 'kryss') continue;
    const q = w.worldPose(a.id).pos; if (Math.abs(g.pos[1] - q[1]) < 0.004 && g.opp[1] > 0.99 && Math.hypot(g.pos[0] - q[0], g.pos[2] - q[2]) < r) return a;
  }
  return undefined;
}

/**
 * Hvor mye mørkere krysset er enn papiret rundt, sett rett ned gjennom væska. 1 = svart på hvitt, 0 = borte.
 * Lyset går ned til arket og opp igjen. På veien opp må det gå rett fram for å vise noe skarpt. Det kornene sprer, legger seg som et hvitt slør.
 * `cm` er dybden på hvert lag, nederst først, og `slam` er hvor tykt bunnfall som ligger på bunnen.
 */
export function kryssKontrast(lag: readonly { l: LiquidLayerVisual; cm: number }[], slam = 0): number {
  const Y = [0.2126, 0.7152, 0.0722]; let papir = 0, tusj = 0;
  for (let i = 0; i < 3; i++) {
    let slor = 0, opp = 1, ned = 1; // ovenfra og ned
    for (const { l, cm } of [...lag].reverse()) {
      const T = Math.exp(-l.sigma[i] * cm), klart = Math.exp(-l.turbiditet * cm);
      slor += opp * T * l.spredfarge[i] * (1 - klart) * (0.5 + 0.5 * klart) + opp * l.emisjon[i]; opp *= T * klart; ned *= T * klart ** 0.45;
    }
    const bak = opp * ned * Math.exp(-slam / 0.006); papir += Y[i] * (bak * PAPIR + slor + GJENSKINN); tusj += Y[i] * (bak * TUSJ + slor + GJENSKINN);
  }
  return (papir - tusj) / papir;
}

/** Kontrasten i krysset under beholderen akkurat nå, eller null når det ikke ligger noe kryss under den. */
export function kryssISikte(w: World, id: ObjId, visuelt?: VesselVisual): number | null {
  const o = w.objekt(id), p = o && profilAv(o); if (!o?.mix || !p || !kryssUnder(w, o)) return null;
  const v = visuelt ?? w.visuell(id), V = v.lag.reduce((a, l) => a + l.volume, 0), dybde = V > 0 ? w.niva(o) * 100 - p.inner[0][1] : 0, flate = Math.PI * bunnradius(p) ** 2;
  return kryssKontrast(v.lag.map((l) => ({ l, cm: (dybde * l.volume) / V })), v.faste.reduce((a, f) => a + (f.hvor === 'bunn' && DEKKER.has(f.form) ? f.volum : 0), 0) / flate);
}
