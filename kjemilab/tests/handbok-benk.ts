/** Kontroll av benken: står noe utenfor arbeidsflaten, eller oppå noe annet? */
import { hvile, profilAv, utstyr } from '../src/lab/catalog.ts';
import { qY, rot } from '../src/lab/geom.ts';
import { BENK, kolliderer } from '../src/lab/placement.ts';
import type { LabObject, ObjId } from '../src/lab/types.ts';
import type { World } from '../src/lab/world.ts';

/** Fotavtrykket: linjestykket fra a til b med radius r. Glass og apparater er en sirkel, verktøy som ligger, er avlange. */
export interface Avtrykk { a: [number, number]; b: [number, number]; r: number }
export function avtrykk(w: World, o: LabObject): Avtrykk {
  const p = w.worldPose(o.id).pos, [x, z] = o.parent ? [p[0], p[2]] : [o.pos[0], o.pos[2]], h = hvile(o), prof = profilAv(o), d = rot(qY(o.rotY), [h.halvlengde, 0, 0]);
  const r = h.halvlengde > 0 ? h.halvbredde : prof ? Math.max(...prof.outer.map((q) => q[0])) * 0.01 : utstyr(o.type).radius;
  return h.halvlengde > 0 && !o.parent ? { a: [x - d[0], z - d[2]], b: [x + d[0], z + d[2]], r } : { a: [x, z], b: [x, z], r };
}
/** Avstand fra et punkt til midtlinja i avtrykket. */
export function tilPunkt(f: Avtrykk, x: number, z: number): number {
  const dx = f.b[0] - f.a[0], dz = f.b[1] - f.a[1], l = dx * dx + dz * dz, t = l > 0 ? Math.max(0, Math.min(1, ((x - f.a[0]) * dx + (z - f.a[1]) * dz) / l)) : 0;
  return Math.hypot(f.a[0] + t * dx - x, f.a[1] + t * dz - z);
}
const mellom = (p: Avtrykk, q: Avtrykk) => Math.min(tilPunkt(p, ...q.a), tilPunkt(p, ...q.b), tilPunkt(q, ...p.a), tilPunkt(q, ...p.b)) - p.r - q.r;

export function plassfeil(w: World): { id: ObjId; grunn: string }[] {
  const ut: { id: ObjId; grunn: string }[] = [], fritt = [...w.objects.values()].filter((o) => !o.parent && !(o.type === 'saltbro' && o.state.fra)), tall = (v: number) => v.toFixed(2).replace('.', ',');
  const under = [...w.objects.values()].filter((o) => o.parent && w.spor(o)?.kind === 'under'), sett = new Set<string>();
  const navn = (o: LabObject) => { const f = avtrykk(w, o); return `${o.id} (${o.type}, ${f.a[0] === f.b[0] ? `x = ${tall(f.a[0])}` : `x = ${tall(f.a[0])}…${tall(f.b[0])}`}, z = ${tall(f.a[1])}, ${tall(f.r * 100)} cm radius)`; };
  for (const o of fritt) {
    const f = avtrykk(w, o);
    if ([f.a, f.b].some(([x, z]) => x < BENK.x[0] || x > BENK.x[1] || z < BENK.z[0] || z > BENK.z[1])) { ut.push({ id: o.id, grunn: `${navn(o)} er utenfor arbeidsflaten.` }); continue; }
    if (!kolliderer(w, o, o.pos[0], o.pos[2])) continue;
    const q = [...fritt, ...under].filter((x) => x !== o && !tilhorer(w, x, o.id)).map((x) => ({ x, d: mellom(f, avtrykk(w, x)) })).sort((a, b) => a.d - b.d)[0];
    if (!q || q.d > 0.001) { ut.push({ id: o.id, grunn: `${navn(o)} stikker utenfor kanten av arbeidsflaten.` }); continue; }
    const par = [o.id, q.x.id].sort().join('|');
    if (!sett.has(par)) { sett.add(par); ut.push({ id: par, grunn: `${navn(o)} overlapper ${tall(-q.d * 100)} cm med ${navn(q.x)}.` }); }
  }
  return ut;
}
function tilhorer(w: World, o: LabObject, id: ObjId): boolean { for (let x: LabObject | undefined = o; x?.parent; x = w.objekt(x.parent.id)) if (x.parent.id === id) return true; return false; }
