/** Fargen og grumset i skyen der en stråle eller dråpe treffer væsken i et glass. */
import type { Mixture } from '../../chem/mixture.ts';
import type { RGB } from '../../chem/types.ts';
import { klem } from './felles.ts';

export interface Sky { sigma: RGB; turbiditet: number; spred: RGB; felling: boolean; /** Hvor mye lenger skyen holder: nær omslaget bruker den lang tid på å bli borte. */ liv: number; /** Fargen oppstår i møtet, og er ikke bare to farger som blandes. */ reaktiv: boolean }

/** Blander litt av det som renner med litt av det som står i glasset: fargen og bunnfallet i skyen rett under treffpunktet. */
export function moteSky(glass: Mixture, kilde: Mixture): Sky | null {
  if (glass.volume < 0.2) return null;
  try {
    const m = glass.volume > 3 ? glass.clone().takeVolume(2) : glass.clone(), b = kilde.volume > 2 ? kilde.clone().takeVolume(1) : kilde.clone(); m.merge(b); m.step(0.05);
    const v = m.visual(1), n = v.lag[0], g = glass.visual(1).lag[0]; if (!n || !g) return null; // samme veilengde begge steder: fargen per cm avhenger av den
    // Farge som oppstår i møtet, som en indikator i omslag, og ikke bare av at to farger blandes. Skyen er noen millimeter tykk og ses mot
    // flere centimeter farget løsning. Den forsterkes derfor til den kan ses, slik øyet lett fanger noe som rører seg.
    // Ny er den bare når den er sterkere enn i begge væskene: fargen i RGB øker ikke jevnt med konsentrasjonen, så en ren fortynning av permanganat ligger også over den rette linja.
    const ks = kilde.visual(1).lag[0]?.sigma ?? [0, 0, 0], nytt = (w: readonly number[]) => Math.max(...w.map((s, i) => s - Math.max(g.sigma[i], ks[i])));
    const ny = nytt(n.sigma), f = ny > 0.03 ? klem(3.2 / ny, 1, 9) - 1 : 0; let liv = 1;
    if (ny > 0.03 && kilde.volume > 0.5 && glass.volume > 3) { const q = glass.clone().takeVolume(2); q.merge(kilde.clone().takeVolume(0.06)); q.step(0.05); const l = q.visual(1).lag[0]; if (l) liv = 1 + 3 * klem(nytt(l.sigma) / ny); } // litt titrant er nok til å snu fargen: nær omslaget
    // Bare det fine blir en sky. Grove krystaller som følger med strålen, tegnes som krystaller.
    const fint = v.faste.filter((f) => f.hvor === 'svevende' && (f.form === 'bunnfall' || f.form === 'pulver')), turb = Math.max(n.turbiditet, fint.reduce((a, f) => a + f.gram * 60, 0)), felling = turb > g.turbiditet + 0.25;
    return { liv, reaktiv: f > 0, sigma: n.sigma.map((s, i) => (1 + f) * Math.max(0, (f ? s : Math.min(s, Math.max(g.sigma[i], ks[i]))) - g.sigma[i])) as RGB, turbiditet: Math.max(0, turb - g.turbiditet), spred: n.turbiditet > 0.05 ? n.spredfarge : fint[0]?.farge ?? n.spredfarge, felling };
  } catch { return null; }
}
