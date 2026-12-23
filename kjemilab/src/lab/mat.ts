/** Mat som brenner på nåla: energien følger av fett, karbohydrat, protein og fiber, og flammen dør ut når bare kull og aske er igjen. */
import { brennbart, MAT } from './catalog-ekstra.ts';
import { klem } from './geom.ts';
import type { Flamme } from './heat.ts';
import type { LabObject, Vec3 } from './types.ts';
import type { World } from './world.ts';

/**
 * Næringsinnhold i g per 100 g fra Matvaretabellen (Mattilsynet, matvaretabellen.no/api/nb/foods.json): cashewnøtter, peanøtter, potetchips og
 * «Knekkebrød, rug, Ryvita». W er effekten når hele biten brenner. Den er et anslag ut fra rundt 110 kW per m² brennende overflate for fet mat og det
 * halve for tørt brød. `tenn` er tiden en lighterflamme må holdes mot biten før den brenner selv, s. Skolenes framgangsmåter oppgir 10–20 s for en nøtt.
 */
const SORT: Record<string, { fett: number; karb: number; protein: number; fiber: number; W: number; tenn: number }> = {
  cashewnott: { fett: 43.9, karb: 29.4, protein: 18.2, fiber: 3, W: 75, tenn: 15 },
  peanott: { fett: 49.2, karb: 7.6, protein: 25.8, fiber: 9, W: 85, tenn: 15 },
  potetgull: { fett: 29.3, karb: 50.5, protein: 6.1, fiber: 6, W: 250, tenn: 5 },
  knekkebrod: { fett: 1.1, karb: 64.6, protein: 9.1, fiber: 16, W: 130, tenn: 12 },
};
const sort = (o: LabObject) => SORT[o.storrelse ?? 'cashewnott'] ?? SORT.cashewnott;
/** Energi per gram, kJ, med faktorene på varedeklarasjonen: fett 37, karbohydrat og protein 17 og fiber 8 kJ/g (matinformasjonsforordningen, EU 1169/2011). */
export const energiPerGram = (sort: string): number => { const s = SORT[sort] ?? SORT.cashewnott; return (37 * s.fett + 17 * (s.karb + s.protein) + 8 * s.fiber) / 100; };
/** Maten i samme form som de andre brenslene. Vannet i røyken regnes av fettet, skrevet som olein. */
export const MATBRENSEL = Object.fromEntries(Object.keys(SORT).map((k) => [k, { navn: MAT[k].navn.toLowerCase(), kJg: +energiPerGram(k).toFixed(2), W: SORT[k].W, formel: 'C57H104O6' }]));

export const tenntid = (o: LabObject): number => (o.state.brenselG < 0.97 * brennbart(o.storrelse) ? 0.4 : 1) * sort(o).tenn; // det som alt er varmt og forkullet, tar lettere fyr

const andel = (o: LabObject) => klem((o.state.brenselG as number) / brennbart(o.storrelse), 0, 1);
/** Flammen bruker noen sekunder på å spre seg over biten, og minker når det meste av fettet er brent. */
export function matflamme(w: World, o: LabObject, pos: Vec3): Flamme | null {
  if (!(o.state.brenselG > 0)) return null;
  const x = andel(o), t = w.t - (w.rt(o.id).mem.tentVed ??= w.t), W = sort(o).W * klem(0.35 + t / 12, 0, 1) * klem(0.15 + x / 0.35, 0, 1);
  return { id: o.id, W, T: 1350, pos, h: 0.012 + 0.024 * Math.sqrt(W / 75), k: 26, type: 'gul' };
}

/** Kalles hvert steg for hver matbit. Brenner opp det brennbare, og lar resten gløde ut når flammen dør. */
export function brennMat(w: World, o: LabObject, f: Flamme | null, dt: number): void {
  const s = o.state, m = w.rt(o.id).mem, navn = (MAT[o.storrelse ?? 'cashewnott'] ?? MAT.cashewnott).bestemt, N = navn[0].toUpperCase() + navn.slice(1);
  if (s.tent && f) {
    s.brenselG = Math.max(0, s.brenselG - (f.W / 1000 / energiPerGram(o.storrelse ?? 'cashewnott')) * dt);
    if (andel(o) > 0.03) return;
    s.tent = false; s.glor = true; w.melding('info', `Flammen slukner. ${N} er brent ut, og det er bare kull og aske igjen.`, o.id);
  } else if (!s.tent) delete m.tentVed;
  if (!s.glor) return;
  // Glør: det siste brennbare forsvinner på rundt et halvt minutt.
  if (andel(o) > 0.05) { m.glorTil ??= w.t + 15; if (w.t > m.glorTil) { s.glor = false; delete m.glorTil; } return; }
  s.brenselG = Math.max(0, s.brenselG - (brennbart(o.storrelse) * 0.03 * dt) / 25);
  if (s.brenselG <= 0) s.glor = false;
}
