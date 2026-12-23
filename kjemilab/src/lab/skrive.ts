/** Blyant og linjal til kromatografi: startlinja, merket ved fronten, og avstandene som gir Rf. */
import { hexToLinear } from '../chem/spectra.ts';
import { fargenavn } from '../chem/tekst.ts';
import { gripepose, hold, type Driver } from './actions.ts';
import { anker, modellAv } from './catalog.ts';
import { klem } from './geom.ts';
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

/** Et tørt ark får startlinje. Har løpemidlet gått, merkes fronten før den tørker bort. */
export function strek(w: World, v: LabObject, i: LabObject, act: Activity): Driver {
  ark(w, i);
  const front = (i.state.front as number) ?? 0, vaatt = front > 0.05, y = vaatt ? front : STARTLINJE, start = w.worldPose(v.id), spiss = anker(modellAv(v), 'spiss'), B = halvbredde(i), INN = 0.7, T = 1.6;
  if (!vaatt && i.state.linje) throw new Avbrudd('Startlinja er tegnet allerede.');
  act.data = { fase: 'inn' };
  return { varighet: INN + T, holder: [v.id], steg: (_dt, x) => {
    const u = klem((x.t - INN) / (T - 0.3), 0, 1), p = w.verdenspunkt(i.id, [-B + 2 * B * u, y * 0.01, 0]);
    hold(w, v.id, start, gripepose(spiss, [0, 0.1, 0], [p[0], p[1] + 0.0006, p[2]], [0.45, 0.75, 0.5]), x.t / INN);
    return x.t >= INN + T;
  }, slutt: () => {
    if (vaatt) i.state.frontmerke = front; else i.state.linje = true;
    act.resultat = vaatt ? 'Merket hvor langt løpemidlet hadde gått.' : `Tegnet startlinja ${nb(STARTLINJE, 1)} cm fra kanten.`;
    w.journal.linjer.push({ t: w.t, type: 'handling', tekst: act.resultat, obj: i.id });
  } };
}

/** «den gule flekken», og banen når flere er like. Hva stoffet heter, ser man ikke på papiret. */
function flekknavn(F: Flekk[]): string[] {
  const baner = [...new Set(F.map((f) => f.x))].sort((a, b) => a - b), bane = (f: Flekk) => ` i bane ${baner.indexOf(f.x) + 1}`;
  const n = F.map((f) => { if (f.uv) return 'den mørke flekken'; const v = fargenavn(hexToLinear(f.farge)).navn.replace(/^(lys|mørk) /, ''); return `den ${/[aeiouyæøå]$/.test(v) ? v : `${v}e`} flekken`; });
  return n.map((t, i) => (n.filter((x) => x === t).length > 1 ? t + bane(F[i]) : t));
}
/** Avstanden fra startlinja til fronten og til midten av hver flekk som synes, avlest til nærmeste millimeter. */
export function maalArk(i: LabObject): { front: number; flekker: { navn: string; cm: number; Rf: number }[]; skjult: number } {
  const mm = (x: number) => Math.round(Math.max(0, x) * 10) / 10, front = mm(((i.state.front as number) ?? 0) - STARTLINJE), alle = (i.state.flekker ?? []) as Flekk[], F = alle.filter((f) => !f.uv || (f.mengde ?? 0) > 0);
  const navn = flekknavn(F), flekker = F.map((f, k) => { const cm = mm((f.y ?? STARTLINJE) - STARTLINJE); return { navn: navn[k], cm, Rf: front > 0 ? Math.min(1, cm / front) : 0 }; });
  return { front, flekker, skjult: alle.length - F.length };
}
export function maal(w: World, v: LabObject, i: LabObject, act: Activity): Driver {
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
