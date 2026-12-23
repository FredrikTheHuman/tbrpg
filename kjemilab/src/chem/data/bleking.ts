/**
 * Fargestoffer som ødelegges av klorin og hydrogenperoksid. Hvert av dem får en fargeløs komponent «bleket-…» med fire oksygenatomer mer.
 * klor: L/(mol·s) med ClO⁻ ved 25 °C, oks: L/(mol·s) med HO₂⁻. Antocyaniner blekes på sekunder av fortynnet klorin og på minutter i varm
 * natriumperkarbonat, konditorfarger bruker minutter i klorin og blekes nesten ikke av peroksid. Tallene er anslag som gir de tidene.
 */
import type { ComponentDef } from '../types.ts';

export interface Bleking { id: string; navn: string; klor: number; oks: number }
export const BLEKES: Bleking[] = [
  { id: 'antocyanin-', navn: 'antocyanin', klor: 3, oks: 0.15 }, { id: 'antocyaninkalkon-', navn: 'nedbrutt antocyanin', klor: 3, oks: 0.15 }, { id: 'baerantocyanin', navn: 'antocyanin', klor: 3, oks: 0.15 }, { id: 'baerkalkon', navn: 'nedbrutt antocyanin', klor: 3, oks: 0.15 }, { id: 'ternatin', navn: 'ternatin', klor: 2, oks: 0.05 }, { id: 'betanin-2', navn: 'betanin', klor: 3, oks: 0.15 }, { id: 'betalamat-', navn: 'betalamsyre', klor: 3, oks: 0.05 },
  { id: 'polyfenolbrun-', navn: 'garvestoffer', klor: 1.5, oks: 0.05 }, { id: 'kurkumin-', navn: 'kurkumin', klor: 2, oks: 0.03 }, { id: 'sukkerkulor', navn: 'sukkerkulør', klor: 0.1, oks: 3e-3 },
  { id: 'lakmus-', navn: 'lakmus', klor: 3, oks: 0.05 }, { id: 'metyloransje-', navn: 'metyloransje', klor: 2, oks: 1e-3 }, { id: 'metylrodt-', navn: 'metylrødt', klor: 2, oks: 1e-3 },
  { id: 'bromtymolblatt-2', navn: 'bromtymolblått', klor: 0.5, oks: 1e-3 }, { id: 'fenolrodt-2', navn: 'fenolrødt', klor: 0.5, oks: 1e-3 }, { id: 'fenolftalein-2', navn: 'fenolftalein', klor: 0.3, oks: 1e-3 }, { id: 'tymolftalein-2', navn: 'tymolftalein', klor: 0.3, oks: 1e-3 },
  { id: 'indigokarmin-2', navn: 'indigokarmin', klor: 5, oks: 0.01 }, { id: 'metylenblatt+', navn: 'metylenblått', klor: 0.5, oks: 1e-3 }, { id: 'krystallfiolett+', navn: 'krystallfiolett', klor: 0.5, oks: 2e-3 },
  { id: 'briljantblatt-2', navn: 'briljantblått', klor: 0.25, oks: 1e-3 }, { id: 'allurarodt-2', navn: 'allurarødt', klor: 0.15, oks: 1e-3 }, { id: 'tartrazin-3', navn: 'tartrazin', klor: 0.1, oks: 1e-3 }, { id: 'flavonoid', navn: 'flavonoider', klor: 1.5, oks: 0.05 },
];

export const blekede = (alle: ComponentDef[]): ComponentDef[] => BLEKES.map(({ id, navn }) => {
  const d = alle.find((c) => c.id === id)!;
  return { id: 'bleket-' + id, formula: `${d.formula}O4`, charge: d.charge, navn: `bleket ${navn}`, Hf: d.Hf - 480, lambda0: d.lambda0, kow: d.charge ? undefined : 1e-6 };
});
