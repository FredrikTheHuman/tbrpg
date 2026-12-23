/** Kobler den virkelige labverdenen og stoffregisteret til kontrakten i tjenester.ts. */
import { molarMasse } from '../chem/formula.ts';
import { substance, SUBSTANCES } from '../chem/registry.ts';
import { sok } from '../chem/search.ts';
import { tolk, tolkFlere } from '../chem/parse.ts';
import type { Forsok } from '../handbook/types.ts';
import { CATALOG, utstyr } from '../lab/catalog.ts';
import { mulige, taFramMedStotte } from '../lab/placement.ts';
import type { World } from '../lab/world.ts';
import type { LabTjeneste, Tjenester } from './tjenester.ts';

export interface Koblinger extends Pick<Tjenester, 'tid' | 'runner' | 'uhell' | 'benkPunkt' | 'objektVed' | 'miniatyr'> {
  world: World;
  forsok: () => readonly Forsok[];
}

export function labTjeneste(w: World): LabTjeneste {
  return {
    objekter: () => w.objects.values(),
    hent: (id) => w.objects.get(id),
    utfor: (a, v) => {
      // «titrer til pH 8»: kolben flyttes bort under byretta når den ikke står der.
      if (a.a === 'titrer' && 'obj' in a.til && a.til.obj && w.objekt(a.byrette)?.parent) { const k = w.objekt(a.til.obj), m = w.worldPose(a.byrette).pos, p = k && w.worldPose(k.id).pos; if (k && p && Math.hypot(p[0] - m[0], p[2] - m[2]) > 0.02) w.do({ a: 'plasser', id: k.id, i: a.byrette }, { straks: true }); }
      if (a.a !== 'ta-fram' || v?.alene || !CATALOG.some((d) => d.id === a.type && d.trenger)) return w.do(a, v);
      // Byretta kommer fram i stativet, og reagensrøret i stativet sitt.
      const { a: _a, type, id, at, ...resten } = a, L = taFramMedStotte(w, utstyr(type).id, id, resten), forst = L[0];
      if (at && forst.a === 'ta-fram') forst.at = at;
      let ut: ReturnType<World['do']> | undefined;
      for (const x of L) { const r = w.do(x, v); if (r.avbrutt) return r; if (x.a === 'ta-fram' && x.id === id) ut = r; }
      return ut!;
    },
    avbryt: (a) => w.avbryt(a),
    aktiviteter: () => w.activities,
    avles: (id) => (w.objects.has(id) ? w.reading(id) : null),
    lytt: (f) => w.on(f),
    tid: () => w.t,
    katalog: () => CATALOG,
    mulige: (a, b) => mulige(w, a, b),
    forbindelser: () => w.tubes,
    journal: () => w.journal,
    analyse: (o) => (o.mix ? w.analyse(o.id) : null),
    visual: (o) => (o.mix ? w.visuell(o.id) : null),
    nullstill: () => w.clear(),
    lagre: () => JSON.parse(w.serialize()) as unknown,
    gjenopprett: (d) => w.restore(JSON.stringify(d)),
  };
}

/** Ligger det skår, søl eller noe veltet på benken? Det er det «Rydd opp» tar. */
export const rotete = (w: World): boolean => w.sol.length > 0 || [...w.objects.values()].some((o) => o.state.knust || o.state.sprukket || (o.state.veltet && !o.parent));

export function lagTjenester(k: Koblinger): Tjenester {
  const { world, ...rest } = k;
  return {
    ...rest,
    lab: labTjeneste(world),
    kjemi: { stoffer: () => SUBSTANCES, stoff: (id) => substance.get(id), sok: (q, v) => sok(q, v), tolk, tolkFlere, molarMasse: (f) => { try { return molarMasse(f); } catch { return null; } } },
  };
}
