/** Blyant og linjal til kromatografi: startlinja, merket ved fronten, og avstandene som gir Rf. */
import { hexToLinear } from '../chem/spectra.ts';
import { fargenavn } from '../chem/tekst.ts';
import { gripepose, hold, type Driver } from './actions.ts';
import { anker, modellAv } from './catalog.ts';
import { klem } from './geom.ts';
import { kanMerkes, maalGlass } from './grep.ts';
import { STARTLINJE, type Flekk } from './kromatografi.ts';
import type { Activity, LabObject, Vec3 } from './types.ts';
import { Avbrudd, type World } from './world.ts';

export const erArk = (o: LabObject): boolean => o.type === 'kromatografipapir' || o.type === 'tlcplate';
const nb = (x: number, d: number): string => x.toFixed(d).replace('.', ',');
const ark = (w: World, i: LabObject): void => {
  if (!erArk(i)) throw new Avbrudd('Blyanten og linjalen er til kromatografipapir og TLC-plater.');
  if (i.parent && w.objekt(i.parent.id)?.mix) throw new Avbrudd(`Ta ${w.navnB(i)} opp av ${w.navnB(i.parent.id)} først.`);
};
const halvbredde = (i: LabObject): number => (i.type === 'tlcplate' ? 0.0185 : 0.011);

/** Ring med blyant rundt en flekk: x som på startlinja, høyden i cm og radien i mm. */
export interface Ring { x: number; y: number; r: number }
/** Flekker som bare synes i UV-lyset, og som synes nå. Dem tegner man en ring rundt, for de blir borte når lampa slås av. */
const lyseflekker = (i: LabObject): Flekk[] => ((i.state.flekker ?? []) as Flekk[]).filter((f) => f.uv && (f.mengde ?? 0) > 0);
const ring = (i: LabObject, f: Flekk): Ring | undefined => ((i.state.ringer ?? []) as Ring[]).find((r) => r.x === f.x && Math.abs(r.y - (f.y ?? STARTLINJE)) < 0.05);
/** Hva blyanten er til på dette arket nå, eller null. */
export function blyantjobb(i: LabObject): 'linje' | 'front' | 'ringer' | null {
  const front = (i.state.front as number) ?? 0;
  if (front > 0.05 && Math.abs(((i.state.frontmerke as number) ?? 0) - front) > 0.05) return 'front';
  if (lyseflekker(i).some((f) => !ring(i, f))) return 'ringer';
  return front <= 0.05 && !i.state.linje ? 'linje' : null;
}

/** Et tørt ark får startlinje, og korte merker der dråpene skal settes. Har løpemidlet gått, merkes fronten før den tørker bort. I UV-lyset får flekkene en ring. */
export function strek(w: World, v: LabObject, i: LabObject, act: Activity, merker: number[] = []): Driver {
  ark(w, i);
  const jobb = blyantjobb(i) ?? (merker.length && !(((i.state.front as number) ?? 0) > 0.05) ? 'merker' : null), y = jobb === 'front' ? (i.state.front as number) : STARTLINJE, start = w.worldPose(v.id), spiss = anker(modellAv(v), 'spiss'), B = halvbredde(i), INN = 0.7, T = jobb === 'merker' ? 0.2 : 1.6, HVER = 1.1, KORT = 0.4;
  if (!jobb) throw new Avbrudd(((i.state.front as number) ?? 0) > 0.05 ? 'Fronten er merket allerede. Under UV-lampa kan du tegne en ring rundt hver flekk.' : 'Startlinja er tegnet allerede.');
  const F = jobb === 'ringer' ? lyseflekker(i).filter((f) => !ring(i, f)) : [], M = jobb === 'linje' || jobb === 'merker' ? merker : [], slutt = INN + (F.length ? F.length * HVER : T + M.length * KORT) + 0.2, bredde = 2 * paaBredde(i);
  const nyRing = (f: Flekk): Ring => ({ x: f.x, y: f.y ?? STARTLINJE, r: +((f.bredde ?? 3.2) / 2 + Math.max(0, (f.y ?? STARTLINJE) - STARTLINJE) * 0.22 + 1.1).toFixed(2) });
  act.data = { fase: 'inn' };
  return { varighet: slutt, holder: [v.id], steg: (_dt, x) => {
    const t = x.t - INN; let l: Vec3, loft = 0;
    if (F.length) {
      const k = Math.min(F.length - 1, Math.max(0, Math.floor(t / HVER))), u = klem((t - k * HVER) / HVER, 0, 1), r = nyRing(F[k]), a = -0.6 - 2 * Math.PI * klem((u - 0.22) / 0.6, 0, 1); l = [(r.x - 0.5) * bredde + Math.cos(a) * r.r * 1e-3, r.y * 0.01 + Math.sin(a) * r.r * 1e-3, 0]; loft = 0.005 * (klem(1 - u / 0.2, 0, 1) + klem((u - 0.85) / 0.15, 0, 1));
      const R = (i.state.ringer ??= []) as Ring[]; F.forEach((f, n) => { if ((n < k || (n === k && u > 0.8)) && !ring(i, f)) R.push(nyRing(f)); });
    } else if (t < T || !M.length) l = jobb === 'merker' ? [(M[0] - 0.5) * bredde, STARTLINJE * 0.01 + 0.002, 0] : [-B + 2 * B * klem(t / (T - 0.3), 0, 1), y * 0.01, 0];
    else {
      if (jobb === 'linje') i.state.linje = true;
      const k = Math.min(M.length - 1, Math.floor((t - T) / KORT)), u = klem((t - T - k * KORT) / KORT, 0, 1); l = [(M[k] - 0.5) * bredde, STARTLINJE * 0.01 + 0.0022 - 0.0044 * klem((u - 0.35) / 0.4, 0, 1), 0]; loft = 0.004 * klem(1 - u / 0.3, 0, 1);
      const R = (i.state.merker ??= []) as number[]; M.forEach((m, n) => { if ((n < k || (n === k && u > 0.7)) && !R.includes(m)) R.push(m); });
    }
    l[2] = 0.0006 + loft; const p = w.verdenspunkt(i.id, l);
    hold(w, v.id, start, gripepose(spiss, [0, 0.1, 0], [p[0], p[1] + 0.0004, p[2]], [0.45, 0.75, 0.5]), x.t / INN);
    return x.t >= slutt;
  }, slutt: () => {
    if (act.t < slutt && act.avbrutt) return;
    if (jobb === 'front') i.state.frontmerke = y; else if (jobb === 'linje') i.state.linje = true;
    for (const f of F) if (!ring(i, f)) ((i.state.ringer ??= []) as Ring[]).push(nyRing(f)); for (const m of M) if (!((i.state.merker ??= []) as number[]).includes(m)) (i.state.merker as number[]).push(m);
    act.resultat = jobb === 'front' ? 'Merket hvor langt løpemidlet hadde gått.' : jobb === 'ringer' ? `Tegnet en ring rundt ${F.length > 1 ? `${F.length} flekker` : 'flekken'}.` : `${jobb === 'linje' ? `Tegnet startlinja ${nb(STARTLINJE, 1)} cm fra kanten` : ''}${M.length ? `${jobb === 'linje' ? ', og satte' : 'Satte'} ${M.length} merker på den` : ''}.`;
    w.journal.linjer.push({ t: w.t, type: 'handling', tekst: act.resultat, obj: i.id });
  } };
}
/** Halve bredden på hele arket, m. Plassen x på startlinja går fra kant til kant. */
const paaBredde = (_i: LabObject): number => 0.02;

/** «den gule flekken», og banen når flere er like. Hva stoffet heter, ser man ikke på papiret. */
function flekknavn(i: LabObject, F: Flekk[]): string[] {
  const baner = [...new Set(F.map((f) => f.x))].sort((a, b) => a - b), bane = (f: Flekk) => ` i bane ${baner.indexOf(f.x) + 1}`;
  const n = F.map((f) => { if (f.uv) return (f.mengde ?? 0) > 0 || !ring(i, f) ? 'den mørke flekken' : 'ringen'; const v = fargenavn(hexToLinear(f.farge)).navn.replace(/^(lys|mørk) /, ''); return `den ${/[aeiouyæøå]$/.test(v) ? v : `${v}e`} flekken`; });
  return n.map((t, i) => (n.filter((x) => x === t).length > 1 ? t + bane(F[i]) : t));
}
/** Avstanden fra startlinja til fronten og til midten av hver flekk som synes, avlest til nærmeste millimeter. */
export function maalArk(i: LabObject): { front: number; flekker: { navn: string; cm: number; Rf: number }[]; skjult: number } {
  const mm = (x: number) => Math.round(Math.max(0, x) * 10) / 10, front = mm(((i.state.front as number) ?? 0) - STARTLINJE), alle = (i.state.flekker ?? []) as Flekk[], F = alle.filter((f) => !f.uv || (f.mengde ?? 0) > 0 || !!ring(i, f));
  const navn = flekknavn(i, F), flekker = F.map((f, k) => { const cm = mm((f.y ?? STARTLINJE) - STARTLINJE); return { navn: navn[k], cm, Rf: front > 0 ? Math.min(1, cm / front) : 0 }; });
  return { front, flekker, skjult: alle.length - F.length };
}
export function maal(w: World, v: LabObject, i: LabObject, act: Activity): Driver {
  if (!erArk(i) && kanMerkes(i)) return maalGlass(w, v, i, act); // avstanden mellom tusjstrekene
  ark(w, i);
  const start = w.worldPose(v.id), P = w.worldPose(i.id), INN = 0.8, T = 2;
  act.data = { fase: 'inn' };
  return { varighet: INN + T, holder: [v.id], steg: (_dt, x) => {
    // Linjalen legges langs arket med nullstreken på startlinja.
    const n = anker('linjal', 'null'), l: Vec3 = [halvbredde(i) + 0.004, STARTLINJE * 0.01, 0.0006], mal = w.verdenspunkt(i.id, l), opp = w.verdenspunkt(i.id, [l[0], l[1] + 0.05, l[2]]);
    const d: Vec3 = [opp[0] - mal[0], 0, opp[2] - mal[2]], a = Math.atan2(-d[2], d[0]), q: [number, number, number, number] = [0, Math.sin(a / 2), 0, Math.cos(a / 2)], c = Math.cos(a), s = Math.sin(a);
    hold(w, v.id, start, { ...P, pos: [mal[0] - (c * n[0] + s * n[2]), P.pos[1] - 0.0004, mal[2] - (-s * n[0] + c * n[2])], quat: q }, x.t / INN);
    return x.t >= INN + T;
  }, slutt: () => {
    const m = maalArk(i);
    if (m.front < 0.05) act.resultat = `Startlinja er ${nb(STARTLINJE, 1)} cm fra kanten. Løpemidlet har ikke gått forbi den ennå.`;
    else {
      act.resultat = `Fra startlinja til fronten er det ${nb(m.front, 1)} cm. ${m.flekker.map((f, k) => `${k ? 'Til' : 'Til midten av'} ${f.navn}: ${nb(f.cm, 1)} cm, og Rf = ${nb(f.cm, 1)}/${nb(m.front, 1)} = ${nb(f.Rf, 2)}.`).join(' ')}${m.skjult ? ' Det er fargeløse flekker på plata som bare synes under UV-lampa.' : ''}`.trim();
      w.journal.malinger.push({ t: w.t, obj: i.id, navn: 'Startlinje til front', verdi: +m.front.toFixed(1), enhet: 'cm' }, ...m.flekker.map((f) => ({ t: w.t, obj: i.id, navn: `Startlinje til ${f.navn}`, verdi: +f.cm.toFixed(1), enhet: 'cm' })));
    }
    w.journal.linjer.push({ t: w.t, type: 'måling', tekst: act.resultat, obj: i.id });
  } };
}
