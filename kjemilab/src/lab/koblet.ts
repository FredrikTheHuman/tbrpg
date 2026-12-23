/** Hvordan ledningene henger sammen, uansett hvilken rekkefølge og vei de er koblet. Brukes til å se om en krets er bygd riktig. */
import { kontaktAv, kontakter } from './strom-geometri.ts';
import type { LabObject, ObjId } from './types.ts';
import type { World } from './world.ts';

/** Knutepunktet hver kontakt hører til: kontakter som er bundet sammen av ledninger, har det samme. */
function knuter(w: World): (o: LabObject, kontakt: string) => string {
  const far = new Map<string, string>(), rot = (x: string): string => { let r = x; while (far.has(r)) r = far.get(r)!; return r; };
  for (const t of w.tubes) {
    const a = w.objekt(t.fra), b = w.objekt(t.til); if (t.med !== 'ledning' || !a || !b) continue;
    const p = rot(`${a.id}|${kontaktAv(a, t.kontaktFra, t.polFra)}`), q = rot(`${b.id}|${kontaktAv(b, t.kontaktTil, t.polTil)}`); if (p !== q) far.set(p, q);
  }
  return (o, k) => rot(`${o.id}|${k}`);
}

/**
 * `ring`: tingene står etter hverandre i én lukket krets, i hvilken som helst rekkefølge og retning.
 * `over`: den første er koblet utenpå den andre, i parallell. `i`: de har en ledning eller et knutepunkt felles.
 */
export function koblet(w: World, form: 'ring' | 'over' | 'i', ider: readonly ObjId[]): boolean {
  const L = ider.map((id) => w.objekt(id)); if (L.length < 2 || L.some((o) => !o)) return false;
  const k = knuter(w), ledd = (L as LabObject[]).map((o) => [...new Set(kontakter(o).map((x) => k(o, x)))]);
  if (form === 'i') return ledd.slice(1).every((b) => b.some((x) => ledd[0].includes(x)));
  // Knutepunkter som bare finnes på én av tingene, er ledige kontakter
  const felles = ledd.map((a, i) => a.filter((x) => ledd.some((b, j) => j !== i && b.includes(x))));
  if (felles.some((a) => a.length !== 2)) return false;
  if (form === 'over') return felles.slice(1).every((b) => b.every((x) => felles[0].includes(x)));
  const igjen = felles.slice(1); let ved = felles[0][1], n = 1;
  for (let i = igjen.findIndex((a) => a.includes(ved)); i >= 0; i = igjen.findIndex((a) => a.includes(ved))) { const a = igjen.splice(i, 1)[0]; ved = a[0] === ved ? a[1] : a[0]; n++; if (ved === felles[0][0]) break; }
  return n === L.length && ved === felles[0][0];
}
