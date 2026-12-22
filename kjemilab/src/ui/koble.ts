/** Kobler den virkelige labverdenen og stoffregisteret til kontrakten i tjenester.ts. */
import { molarMasse } from '../chem/formula.ts';
import { substance, SUBSTANCES } from '../chem/registry.ts';
import { sok } from '../chem/search.ts';
import { tolk, tolkFlere } from '../chem/parse.ts';
import type { Forsok } from '../handbook/types.ts';
import { CATALOG } from '../lab/catalog.ts';
import type { World } from '../lab/world.ts';
import type { LabTjeneste, Tjenester } from './tjenester.ts';

export interface Koblinger extends Pick<Tjenester, 'tid' | 'runner' | 'benkPunkt' | 'objektVed' | 'miniatyr'> {
  world: World;
  forsok: () => readonly Forsok[];
}

export function labTjeneste(w: World): LabTjeneste {
  return {
    objekter: () => w.objects.values(),
    hent: (id) => w.objects.get(id),
    utfor: (a, v) => w.do(a, v),
    avbryt: (a) => w.avbryt(a),
    aktiviteter: () => w.activities,
    avles: (id) => (w.objects.has(id) ? w.reading(id) : null),
    lytt: (f) => w.on(f),
    tid: () => w.t,
    katalog: () => CATALOG,
    forbindelser: () => w.tubes,
    journal: () => w.journal,
    analyse: (o) => (o.mix ? w.analyse(o.id) : null),
    visual: (o) => (o.mix ? w.visuell(o.id) : null),
    nullstill: () => w.clear(),
    lagre: () => JSON.parse(w.serialize()) as unknown,
    gjenopprett: (d) => w.restore(JSON.stringify(d)),
  };
}

export function lagTjenester(k: Koblinger): Tjenester {
  const { world, ...rest } = k;
  return {
    ...rest,
    lab: labTjeneste(world),
    kjemi: { stoffer: () => SUBSTANCES, stoff: (id) => substance.get(id), sok: (q, v) => sok(q, v), tolk, tolkFlere, molarMasse: (f) => { try { return molarMasse(f); } catch { return null; } } },
  };
}
