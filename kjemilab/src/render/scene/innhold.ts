/** Finner det som står nede i glassene hvert bilde, så strålesporingen i hvert glass kjenner formen på det. */
import { Matrix4, Vector3 } from 'three';
import { Slag, stykkerFraNett, stykkerFraProfil, type Stykke } from '../vessel/kropper.ts';
import type { Kabler } from './kabler.ts';
import type { Ting } from './ting.ts';
import type { Trader } from './trad.ts';

/** Lange, enkle former. Alt annet (spiraler, papir, tenger) finnes ved å lete i dybdebildet. */
const ENKLE = new Set(['glasstav', 'termometer', 'temperatursensor', 'phelektrode', 'konduktivitetsmaler', 'spatel', 'rorermagnet', 'pipette', 'pipette_liten', 'drapeteller', 'flammetrad', 'treflis', 'lakmuspapir', 'phpapir']);
const rot = new Matrix4(), _p = new Vector3();
const SALTBRO: Stykke[] = [-0.05, 0.05].map((x) => ({ a: new Vector3(x, 0, 0), b: new Vector3(x, 0.07, 0), ra: 0.005, rb: 0.005, farge: [1, 1, 1] as const, slag: Slag.glass }));

const huskes = new WeakMap<object, Stykke[]>();
/** Formen til en ting, lokalt. null = ukjent, let i dybdebildet. */
function former(t: Ting): readonly Stykke[] | null {
  if (t.view) { let s = huskes.get(t.view.profile); if (!s) huskes.set(t.view.profile, (s = stykkerFraProfil(t.view.profile))); return s; }
  const o = t.object, egne = o.userData.kropp as Stykke[] | undefined; if (egne) return egne; if (t.o.type === 'saltbro' && t.modell === 'saltbro') return SALTBRO; if (!ENKLE.has(t.modell)) return null;
  let s = huskes.get(o); if (!s) { s = stykkerFraNett(o); if (s.length) huskes.set(o, s); } return s;
}

export function finnInnhold(ting: Map<string, Ting>, kabler: Kabler, trader: Trader) {
  for (const k of ting.values()) {
    const v = k.view; if (!v) continue; v.nullstillKropper(); const P = k.object.matrixWorld.elements, R = v.radius, H = v.hoyde;
    for (const t of ting.values()) {
      if (t === k || (t.view && (t.view.radius > R * 1.02 || t.o.id === k.o.parent?.id))) continue;
      const Q = t.object.matrixWorld.elements, rekk = H + R + t.hoyde + 0.12; if (Math.abs(Q[12] - P[12]) > rekk || Math.abs(Q[13] - P[13]) > rekk || Math.abs(Q[14] - P[14]) > rekk) continue;
      const S = former(t); if (S?.length) { t.object.userData.kjentForm = true; v.leggKropper(S, t.object.matrixWorld); }
    }
    for (const L of kabler.kroklinjer()) { if (_p.copy(L[0].a).distanceTo(k.object.position) < H + 0.1) v.leggKropper(L, rot.identity()); }
    for (const [L, M] of trader.linjer()) if (_p.copy(L[0].a).applyMatrix4(M).distanceTo(k.object.position) < H + 0.1) v.leggKropper(L, M);
  }
}
