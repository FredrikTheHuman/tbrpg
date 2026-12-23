/**
 * Rekkefølgen i et forsøk: Er lokket av før noe går gjennom åpningen? Er ledningene av før noe veies?
 * Motoren retter opp noe av dette selv (lokket løftes av og på), men i en framgangsmåte skal det stå som egne handlinger, så eleven gjør det samme.
 * Riggen spør før hver handling i stegene, og handbok-orden.test.ts spiller gjennom alle forsøkene uten å vente på kjemien.
 */
import type { Forsok } from '../src/handbook/types.ts';
import { erPropp, utstyr } from '../src/lab/catalog.ts';
import type { Action, LabObject, ObjId } from '../src/lab/types.ts';
import { World } from '../src/lab/world.ts';

const VEKT = ['vekt', 'analysevekt'];
/** Tingen og alt som sitter i den. */
const alt = (w: World, id: ObjId): LabObject[] => [w.krev(id), ...w.barn(id).flatMap((b) => alt(w, b.id))];
/** Glassene handlingen går gjennom åpningen på, og hva som skjer der. */
const gjennom = (a: Action): [ObjId, string][] =>
  a.a === 'hell' || a.a === 'pipetter' ? [[a.fra, a.a === 'hell' ? 'helles' : 'suges opp'], [a.til, a.a === 'hell' ? 'helles' : 'slippes']]
    : a.a === 'filtrer' ? [[a.fra, 'helles']] : a.a === 'tilsett' ? [[a.til, 'tilsettes']] : a.a === 'rør' ? [[a.id, 'røres']] : a.a === 'tøm' ? [[a.id, 'tømmes']] : [];

/** Det som er galt med å gjøre handlingen nå. Verden er slik den er rett før. */
export function ordensfeil(w: World, a: Action): string[] {
  const ut: string[] = [];
  for (const [id, hva] of gjennom(a)) {
    const o = w.objekt(id); if (!o?.mix) continue;
    if (o.state.lokk) ut.push(`Det ${hva} gjennom lokket på ${id}. Ta av lokket først: sett ${id}.lokk = false.`);
    const m = w.barn(id, 'munn').find((b) => erPropp(b) || b.type === 'urglass'); if (m) ut.push(`Det ${hva} gjennom ${m.type === 'urglass' ? 'urglasset' : 'proppen'} i ${id}. Ta bort ${m.id} først.`);
  }
  const paaVekt = a.a === 'plasser' && VEKT.includes(w.objekt(a.i)?.type ?? '') ? alt(w, a.id) : a.a === 'les-av' && VEKT.includes(w.objekt(a.id)?.type ?? '') ? w.barn(a.id, 'skal').flatMap((b) => alt(w, b.id)) : null;
  if (!paaVekt) return ut;
  if (!paaVekt.length) ut.push(`${a.a === 'les-av' ? a.id : ''} er tom når den leses av.`);
  for (const o of paaVekt) {
    const t = w.tubes.find((x) => (x.fra === o.id || x.til === o.id) && x.med !== 'saltbro');
    if (t) ut.push(`${o.id} veies med ${t.med === 'slange' ? 'slangen' : 'ledningen'} på (${t.fra}–${t.til}). Koble den fra først.`);
    if (o.type === 'elektrode' && o.state.vaat > 0.2) ut.push(`${o.id} er våt når den veies. Tørk den først.`);
    if (utstyr(o.type).tags.includes('sonde') && o.parent && !VEKT.includes(w.krev(o.parent.id).type)) ut.push(`${o.id} står i ${o.parent.id} når det veies. Løft den ut først.`);
  }
  return ut;
}

/** Spill gjennom handlingene uten å vente. Verden er ikke like nøyaktig som i riggen, men lokk, propper, ledninger og plasser er riktige. */
export function ordenI(f: Forsok): string[] {
  const w = new World(), ut: string[] = [];
  for (const a of f.oppsett) w.do(a, { straks: true });
  f.steg.forEach((s, i) => s.handlinger.forEach((a) => {
    if (a.a === 'vent' || a.a === 'kamera' || a.a === 'si') return;
    ut.push(...ordensfeil(w, a).map((x) => `${f.id}, steg ${i + 1}: ${x}`));
    w.do((a.a === 'rør' || a.a === 'rist') && (a.s ?? 0) > 2 ? { ...a, s: 2 } : a, { straks: true });
  }));
  return [...new Set(ut)];
}

const TALL: Record<string, number> = { ett: 1, et: 1, to: 2, tre: 3, fire: 4, fem: 5, seks: 6, åtte: 8, ti: 10, halvt: 0.5, andre: 2, tredje: 3, femte: 5, tiende: 10 };
const tall = (s: string): number => TALL[s.toLowerCase()] ?? parseFloat(s.replace(',', '.'));
/** Avlesninger teksten ber om, men som steget ikke gjør: «les av» uten les-av, og «hvert 30. sekund i to minutter» med for få. */
export function avlesningsfeil(f: Forsok): string[] {
  return f.steg.flatMap((s, i) => {
    const n = s.handlinger.filter((a) => a.a === 'les-av').length, m = s.tekst.match(/hver?t? (\S+?)\.? (sekund|minutt) (?:i|de første) (?:de første )?(\S+) minutt/i);
    if (/\bles av\b/i.test(s.tekst) && !n) return [`${f.id}, steg ${i + 1}: Teksten sier «les av», men steget leser ikke av noe.`];
    const vil = m ? Math.floor((tall(m[3]) * 60) / (tall(m[1]) * (m[2] === 'minutt' ? 60 : 1)) + 1e-9) : 0;
    return n < vil ? [`${f.id}, steg ${i + 1}: Teksten sier «${m![0]}», altså minst ${vil} avlesninger, men steget har ${n}.`] : [];
  });
}
