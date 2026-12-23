/**
 * Løst lokk på isoporkopp, digel og TLC-kammer (state.lokk).
 * Ingenting går gjennom et lokk: Skal noe i, ut eller røres om, løftes lokket av først og legges på igjen etterpå.
 * Er lokket alt av, røres det ikke. Tar eleven det av eller på underveis, er det eleven som bestemmer.
 */
import type { Driver } from './actions.ts';
import type { Action, LabObject, ObjId } from './types.ts';
import type { World } from './world.ts';

/** Glassene som må være åpne mens handlingen varer. */
export const gjennomApningen = (a: Action): ObjId[] =>
  a.a === 'hell' || a.a === 'pipetter' ? [a.fra, a.til] : a.a === 'filtrer' ? [a.fra] : a.a === 'tilsett' ? [a.til] : a.a === 'rør' || a.a === 'tøm' ? [a.id] : [];

/** Hvor mange handlinger som holder lokket løftet nå. */
const loftet = new WeakMap<LabObject, number>();

/** Gjør noe med lokket. Et termometer som sto i hullet, siger rolig over mot kanten når lokket går, og tilbake når det kommer på. */
function rolig<T>(w: World, o: LabObject, gjor: () => T): T {
  const paa = !!o.state.lokk, inni = w.barn(o.id, 'i').map((b) => ({ r: w.rt(b.id), fra: w.worldPose(b.id) })), ut = gjor();
  if (!!o.state.lokk !== paa) for (const { r, fra } of inni) if (!r.holdt) r.anim = { fra, t: 0, T: 0.4, bue: 0 };
  return ut;
}

/** Løft lokket for handlingen `a`, start den, og legg lokket på igjen når den er ferdig eller avbrutt. */
export function medLokketAv(w: World, a: Action, start: () => Driver | null): Driver | null {
  if (a.a === 'sett' && a.felt === 'lokk') { const o = w.objekt(a.id); if (!o) return start(); loftet.delete(o); return rolig(w, o, start); }
  const av = [...new Set(gjennomApningen(a))].flatMap((id) => { const o = w.objekt(id); return o?.mix && (o.state.lokk === true || loftet.has(o)) ? [o] : []; });
  if (!av.length) return start();
  for (const o of av) { loftet.set(o, (loftet.get(o) ?? 0) + 1); rolig(w, o, () => { o.state.lokk = false; }); }
  const pa = () => { for (const o of av) { const n = loftet.get(o); if (n === undefined) continue; if (n > 1) loftet.set(o, n - 1); else { loftet.delete(o); if (w.objekt(o.id) === o) rolig(w, o, () => { o.state.lokk = true; }); } } };
  let d: Driver | null = null;
  try { d = start(); } finally { if (!d) pa(); }
  if (!d) return null;
  const slutt = d.slutt?.bind(d);
  d.slutt = () => { try { slutt?.(); } finally { pa(); } };
  return d;
}
