/** Glass som henger i en stativklemme over et bad eller en varm plate: hvor dypt de står, hvor lavt klemma kan senkes, og hvor høyt løftet kan heves. */
import type { Mixture } from '../chem/mixture.ts';
import { anker, erFingerklemme, hoydeAv, profilAv, rRand, utstyr } from './catalog.ts';
import { LOFT } from './catalog-fag.ts';
import { avstandXZ, klem } from './geom.ts';
import type { LabObject } from './types.ts';
import { stor, type World } from './world.ts';

type Beholder = LabObject & { mix: Mixture };
const cm = 0.01;
const vidde = (o: LabObject): number => { const p = profilAv(o); return p ? Math.max(...p.outer.map((q) => q[0])) * cm : 1; };
/** Høyeste og laveste stilling på stanga, m. */
const HOYDE = { min: 0.05, max: 0.54 };

/** Glasset med tett bunn som klemma holder. */
export function klemtGlass(w: World, kl: LabObject): Beholder | undefined {
  return w.barn(kl.id).find((b) => b.mix && !b.state.invertert && b.state.kran === undefined && w.spor(b)?.kind === 'klemme' && utstyr(b.type).tags.some((t) => t === 'kolbe' || t === 'reagensrør' || t === 'åpen')) as Beholder | undefined;
}

/** Beholderen rett under et klemt glass. `plass` er false når glasset er for vidt til å gå ned i den. */
export function karUnderGlass(w: World, b: LabObject): { kar: Beholder; plass: boolean } | null {
  const P = w.worldPose(b.id); if (P.opp[1] < 0.35) return null;
  let best: { kar: Beholder; plass: boolean } | null = null, topp = -1;
  for (const c of w.objects.values()) {
    if (c === b || !c.mix || c.state.invertert || c.type === 'gassproyte' || c.parent?.id === b.id || c.parent?.id === b.parent?.id && w.spor(c)?.kind === 'klemme') continue;
    const p = profilAv(c); if (!p) continue;
    const C = w.worldPose(c.id), d = avstandXZ(C.pos, P.pos), r = rRand(p);
    if (C.opp[1] < 0.98 || d > r || C.pos[1] > P.pos[1] + 0.3 || C.pos[1] < topp) continue;
    topp = C.pos[1]; best = { kar: c as Beholder, plass: d + vidde(b) < r - 0.001 };
  }
  return best;
}

/** Badet et klemt glass henger nede i, og hvor mange cm av glasset som er under flaten. */
export function badRundt(w: World, b: LabObject): { kar: Beholder; dyp: number } | null {
  if (!b.parent || w.spor(b)?.kind !== 'klemme' || !profilAv(b)) return null;
  const u = karUnderGlass(w, b); if (!u?.plass || u.kar.mix.volume < 1) return null;
  const P = w.worldPose(b.id), dyp = ((w.worldPose(u.kar.id).pos[1] + w.niva(u.kar) - P.pos[1]) * 100) / Math.max(0.35, P.opp[1]);
  return dyp > 0.1 ? { kar: u.kar, dyp: Math.min(dyp, hoydeAv(b) * 95) } : null;
}

/** Laveste høyde klemma kan ha uten at glasset går gjennom bunnen av badet, plata eller benken. `luft` er avstanden til bunnen, m. */
function lavest(w: World, kl: LabObject, b: LabObject, u: ReturnType<typeof karUnderGlass>, luft: number): number {
  const P = w.worldPose(b.id).pos, arm = w.worldPose(kl.id).pos[1];
  let mal = 0.001;
  for (const o of w.objects.values()) if (o.type === 'varmeplate' || o.type === 'laboratorieloft') { const t = w.verdenspunkt(o.id, o.type === 'varmeplate' ? anker('varmeplate', 'topp') : [0, o.state.hoyde as number, 0]); if (avstandXZ(t, P) < 0.07 + vidde(b)) mal = Math.max(mal, t[1] + 0.002); }
  if (u) {
    const p = profilAv(u.kar)!, y = w.worldPose(u.kar.id).pos[1], rand = y + p.height * cm;
    mal = Math.max(mal, u.plass ? Math.max(y + p.inner[0][1] * cm + luft, rand + 0.012 - (arm - P[1])) : rand + 0.004); // selve klemma skal også gå klar av kanten
  }
  return klem(kl.state.hoyde + mal - P[1], HOYDE.min, HOYDE.max);
}

const staarPaa = (w: World, o: LabObject | undefined, under: LabObject): boolean => { for (let x = o; x; x = x.parent && w.objekt(x.parent.id)) if (x === under) return true; return false; };
/** Når det er satt et bad under et klemt glass, senkes klemma til glasset står nede i badet. Er badet for smalt, heves glasset over kanten. */
export function tilpassKlemmer(w: World, flyttet: LabObject): void {
  for (const kl of w.objects.values()) {
    if (!erFingerklemme(kl) && kl.type !== 'stativring') continue;
    const b = klemtGlass(w, kl); if (!b || w.worldPose(b.id).opp[1] < 0.9) continue;
    const u = karUnderGlass(w, b); if (!u || ![b, kl].includes(flyttet) && !staarPaa(w, u.kar, flyttet)) continue;
    if (!utstyr(u.kar.type).tags.some((t) => t === 'bad' || t === 'åpen')) continue;
    const h = lavest(w, kl, b, u, 0.008);
    if (u.plass || kl.state.hoyde < h) kl.state.hoyde = h;
    if (u.plass && u.kar.mix.volume > 20 && utstyr(u.kar.type).tags.includes('bad') && (badRundt(w, b)?.dyp ?? 0) < 0.4) w.meldSjelden(`naarikke:${b.id}`, 60, 'info', `${stor(w.navnB(b))} når ikke ned i væsken i ${w.navnB(u.kar)}, for klemma stopper mot kanten. Fyll på mer, eller bruk et lavere kar.`, b.id);
    if (!u.plass && u.kar.mix.volume > 20 && utstyr(u.kar.type).tags.includes('bad')) w.meldSjelden(`forvid:${b.id}`, 60, 'info', `${stor(w.navnB(b))} er for vid til å gå ned i ${w.navnB(u.kar)}. Bruk et større begerglass eller et glasskar som bad.`, b.id);
  }
}
/** Når høyden er stilt for hånd: glasset stopper mot bunnen av badet, mot plata eller mot benken. */
export function stoppGlass(w: World, kl: LabObject): void {
  const b = klemtGlass(w, kl); if (!b) return;
  kl.state.hoyde = Math.max(kl.state.hoyde, lavest(w, kl, b, w.worldPose(b.id).opp[1] > 0.35 ? karUnderGlass(w, b) : null, 0.002));
}
/** Når laboratorieløftet skrus opp: det stopper når bunnen av badet eller plata når et glass som henger i en klemme over det. */
export function stoppLoft(w: World, l: LabObject): void {
  const topp = w.worldPose(l.id).pos;
  for (const kl of w.objects.values()) {
    if (!erFingerklemme(kl) && kl.type !== 'stativring') continue;
    const b = klemtGlass(w, kl); if (!b || avstandXZ(w.worldPose(b.id).pos, topp) > 0.075 + vidde(b)) continue;
    const u = w.worldPose(b.id).opp[1] > 0.35 ? karUnderGlass(w, b) : null, for_ = lavest(w, kl, b, u && staarPaa(w, u.kar, l) ? u : null, 0.002) - (kl.state.hoyde as number);
    if (for_ > 1e-4) { l.state.hoyde = Math.max(LOFT.min, (l.state.hoyde as number) - for_); w.meldSjelden(`loft:${l.id}`, 20, 'info', `Løftet stopper der ${u ? w.navnB(u.kar) : 'det som står på det'} når ${w.navnB(b)}.`, l.id); }
  }
}
