/**
 * Gullregn. Bly(II)jodid som felles ut når to løsninger blandes, er et fint, gult pulver. Kommer det i stedet sakte ut av en varm løsning som
 * får kjøle seg i ro, vokser de få kimene til tynne, blanke sekskanter. Motoren kjenner bare stoffet og mengden, så her følges det hvordan det kom ut.
 */
import type { SubstanceId, VesselVisual } from '../../chem/types.ts';

const BLAD: SubstanceId[] = ['PbI2'];
/** Flakene er et par µm tykke, så det er flere av dem per gram enn av andre krystaller. */
const TYNN = 3;
interface Vekst { /** gram pulver */ fint: number; /** gram flak */ blad: number }
const sum = (v: VesselVisual, ja: (f: VesselVisual['faste'][number]) => boolean) => v.faste.reduce((a, f) => a + (ja(f) ? f.gram : 0), 0);

export class Flak {
  private vekst = new Map<SubstanceId, Vekst>(BLAD.map((s) => [s, { fint: 0, blad: 0 }]));
  private t = 0; private V = 0; private T = 20; private tilsatt = -1e9; private inn: VesselVisual | null = null; private ut: VesselVisual | null = null;

  /** Utseendet slik det skal tegnes: flakene svever som krystaller og gjør ikke væsken grumsete. Er det ingen flak, er svaret `v` selv. */
  syn(v: VesselVisual, t: number): VesselVisual {
    if (v === this.inn) return this.ut!;
    const V = v.lag.reduce((a, l) => a + l.volume, 0), dt = t - this.t; if (V > this.V + 0.02) this.tilsatt = t;
    // Kimene er mange når noe er tømt i, når det røres og når kjølingen går fort. Er det hoppet langt fram, må temperaturen avgjøre.
    const uro = v.omroring > 0.5 || (dt > 5 ? v.T < 35 : t - this.tilsatt < 5 || (dt > 0 && (this.T - v.T) / dt > 0.3)), blad = new Set<SubstanceId>();
    for (const [sub, x] of this.vekst) {
      const g = V > 0.05 && dt >= 0 ? sum(v, (f) => f.sub === sub && f.form === 'bunnfall') : 0, d = g - x.fint - x.blad;
      if (d < 0) { const f = Math.min(x.fint, -d); x.fint -= f; x.blad = Math.max(0, x.blad + d + f); } // de minste kornene løses først
      else if (uro || x.fint > x.blad) x.fint += d; else x.blad += d; // det nye legger seg på de kornene som er der
      if (x.blad > x.fint && x.blad > 1e-6) blad.add(sub);
    }
    this.t = t; this.V = V; this.T = v.T; this.inn = v; if (!blad.size) return (this.ut = v);
    const alt = sum(v, (f) => f.hvor === 'svevende'), klar = 1 - 0.9 * (alt > 0 ? sum(v, (f) => f.hvor === 'svevende' && blad.has(f.sub)) / alt : 1);
    return (this.ut = { ...v, lag: v.lag.map((l) => ({ ...l, turbiditet: l.turbiditet * klar })), faste: v.faste.map((f) => (f.hvor === 'svevende' && f.form === 'bunnfall' && blad.has(f.sub) ? { ...f, form: 'krystaller' as const } : f)) });
  }
}
/** Vokser stoffet til tynne, speilblanke flak? */
export const bladformet = (sub: SubstanceId): boolean => BLAD.includes(sub);
/** Hvor stor del av krystallene effekten skal vise for så mange gram svevende stoff. */
export const krystallmengde = (sub: SubstanceId, gram: number): number => Math.min(1, gram * 8 * (BLAD.includes(sub) ? TYNN : 1));
