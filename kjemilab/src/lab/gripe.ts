/** Pinsetten: ta faste biter ut av et glass, og legg dem fra seg et annet sted. */
import type { Mixture } from '../chem/mixture.ts';
import { substance } from '../chem/registry.ts';
import type { Form } from '../chem/types.ts';
import { gripepose, hold, type Driver } from './actions.ts';
import { anker, hoydeAv, modellAv, profilAv, rRand } from './catalog.ts';
import { klem } from './geom.ts';
import { apning, hellI, tomUt } from './transfer.ts';
import type { Action, Activity, LabObject, Vec3 } from './types.ts';
import { Avbrudd, type World } from './world.ts';

type Beholder = LabObject & { mix: Mixture };
/** Former som er store nok til å gripes. */
export const STYKKER = new Set<Form>(['biter', 'band', 'strimmel', 'trad', 'spiker', 'stang', 'plate', 'folie', 'klump', 'granulat']);
const stykker = (m: Mixture) => m.state.solids.filter((l) => STYKKER.has(l.form) && !l.paa && l.mol > 1e-7);
/** Kan pinsetten ta noe opp av dette? */
export const harBiter = (o: LabObject): boolean => !!o.mix && stykker(o.mix).length > 0;
/** Fingrene må være over kanten: 2 cm av pinsetten går bort til grepet. */
const GREP = 0.02;

/** Hvorfor pinsetten ikke når ned til bitene, eller null. */
function naarIkke(w: World, v: LabObject, i: LabObject): string | null {
  const p = profilAv(i), L = hoydeAv(v); if (!p || i.state.invertert) return null;
  if (rRand(p) < 0.004) return `Åpningen på ${w.navnB(i)} er for trang til pinsetten.`;
  const dyp = hoydeAv(i) - p.inner[0][1] * 0.01;
  return dyp > L - GREP ? `Pinsetten er ${Math.round(L * 100)} cm og når ikke ned til bunnen av ${w.navnB(i)}. ${v.storrelse === 'lang' ? 'Hell bitene ut i en skål først.' : 'Bruk den lange på 25 cm.'}` : null;
}

/** Ta alle bitene av ett stoff ut av glasset. Pulver og bunnfall blir igjen. */
export function gripBiter(w: World, v: Beholder, i: Beholder, act: Activity): Driver {
  if (!v.mix.isEmpty) throw new Avbrudd('Legg fra deg det du holder i pinsetten først.');
  const m = w.barn(i.id, 'munn')[0]; if (m) throw new Avbrudd(`Ta av ${w.navnB(m)} først.`);
  const b = stykker(i.mix), vol = (sub: string) => b.filter((l) => l.sub === sub).reduce((a, l) => a + l.mol * i.mix.db.info(l.sub).M, 0), sub = [...new Set(b.map((l) => l.sub))].sort((p, q) => vol(q) - vol(p))[0];
  if (!sub) throw new Avbrudd(i.mix.state.solids.some((l) => l.mol > 1e-8) ? `Det er bare pulver i ${w.navnB(i)}, og det får ikke pinsetten tak i. Bruk en spatel, eller filtrer.` : `Det er ingen biter å gripe i ${w.navnB(i)}.`);
  const kort = naarIkke(w, v, i); if (kort) throw new Avbrudd(kort);
  const varm = i.mix.state.T > 343, start = w.worldPose(v.id), spiss = anker(modellAv(v), 'spiss'), INN = 0.8, TA = 0.7, UT = 0.8, p = profilAv(i), navn = substance.get(sub)?.navn ?? sub;
  act.data = { fase: 'inn', hvor: 'bunn' };
  return { varighet: INN + TA + UT, holder: [v.id], steg: (_dt, x) => {
    const o = apning(w, i).pos, bunn = w.verdenspunkt(i.id, [0, ((p?.inner[0][1] ?? 0) + 0.3) * 0.01, 0]), ned = klem((x.t - INN * 0.5) / (INN * 0.5), 0, 1), opp = klem((x.t - INN - TA) / UT, 0, 1), y = o[1] + 0.03 + (bunn[1] - o[1] - 0.03) * (ned - opp);
    const s = p && rRand(p) < 0.012 ? 0 : klem(p ? rRand(p) / Math.max(0.03, hoydeAv(i)) : 1, 0, 0.5); // i et trangt rør må pinsetten stå rett
    hold(w, v.id, start, gripepose(spiss, [spiss[0], spiss[1] + 0.1, spiss[2]], [o[0], y, o[2]], [s * 0.5, 1, s * 0.2]), x.t / (INN * 0.5));
    if (x.t >= INN + TA * 0.6 && !x.data.gjort) {
      x.data.gjort = true; x.data.fase = 'opp';
      v.mix.merge(i.mix.takeSolid(sub)); w.endret(i.id); w.endret(v.id); w.lyd('klirr', i.id, 0.4);
      act.resultat = `Tok ${navn} ut av ${w.navnB(i)} med pinsetten.${varm ? ' Bitene er varme.' : ''}`;
      w.journal.linjer.push({ t: w.t, type: 'handling', tekst: act.resultat, obj: i.id });
    }
    return x.t >= INN + TA + UT;
  } };
}

/** Legg fra seg det pinsetten eller tanga holder: tuppen føres bort til underlaget eller ned i åpningen, og kjevene åpnes. */
export function leggFra(w: World, fra: Beholder, til: Beholder, act: Activity): Driver {
  const start = w.worldPose(fra.id), spiss = anker(modellAv(fra), 'spiss'), INN = 0.8, UT = 0.5, farge = w.visuell(fra.id).faste[0]?.farge, navn = substance.get(fra.mix.state.solids.find((l) => !l.paa)?.sub ?? '')?.navn ?? 'bitene';
  act.data = { fase: 'opp', fast: true, biter: true, farge, mLs: 0 };
  return { varighet: INN + 0.3 + UT, holder: [fra.id], steg: (_dt, x) => {
    const o = apning(w, til).pos, mal: Vec3 = [o[0], o[1] + 0.012, o[2]];
    hold(w, fra.id, start, gripepose(spiss, [spiss[0], spiss[1] + 0.1, spiss[2]], mal, [0.35, 0.9, 0.2]), x.t / INN);
    if (x.t >= INN + 0.1 && !x.data.ferdig) {
      const bit = tomUt(w, fra); bit.state.gas = {}; hellI(w, til, bit); x.data.ferdig = true; x.data.fase = 'ned'; w.lyd(til.mix.volume > 1 ? 'plask' : 'klirr', til.id, 0.4);
      w.journal.linjer.push({ t: w.t, type: 'handling', tekst: `La ${navn} ${til.mix.volume > 0.5 ? 'ned i' : 'i'} ${w.navnB(til)}.`, obj: til.id });
    }
    return x.t >= INN + 0.3 + UT;
  } };
}
