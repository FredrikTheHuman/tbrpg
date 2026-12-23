/** Organiske stoffer, indikatorer og husholdningsvarer. */
import type { Substance } from '../../types.ts';
import { HYDROKARBONER } from './organisk/hydrokarboner.ts';
import { ALKOHOLER } from './organisk/alkoholer.ts';
import { KARBONYL } from './organisk/karbonyl.ts';
import { SYRER } from './organisk/syrer.ts';
import { ANHYDRIDER } from './organisk/anhydrider.ts';
import { ESTERE } from './organisk/estere.ts';
import { AMINER } from './organisk/aminer.ts';
import { AMINOSYRER } from './organisk/aminosyrer.ts';
import { SALTER } from './organisk/salter.ts';
import { HALOGEN } from './organisk/halogen.ts';
import { FETT } from './organisk/fett.ts';
import { KARBOHYDRATER } from './organisk/karbohydrater.ts';
import { BIOMOLEKYLER } from './organisk/biomolekyler.ts';
import { DIVERSE } from './organisk/diverse.ts';
import { POLYMERER } from './organisk/polymerer.ts';
import { INDIKATORER } from './organisk/indikatorer.ts';
import { HUSHOLDNING } from './organisk/husholdning.ts';
import { REAGENSLOESNINGER } from './organisk/reagensloesninger.ts';
import { HJELPESTOFFER } from './organisk/hjelpestoffer.ts';
import { HVERDAG } from './organisk/hverdag.ts';
import { MATVARER } from './organisk/matvarer.ts';
import { VARER } from './varer.ts';

export const ORGANISKE: Substance[] = [
  ...HYDROKARBONER,
  ...ALKOHOLER,
  ...KARBONYL,
  ...SYRER,
  ...ANHYDRIDER,
  ...ESTERE,
  ...AMINER,
  ...AMINOSYRER,
  ...SALTER,
  ...HALOGEN,
  ...FETT,
  ...KARBOHYDRATER,
  ...BIOMOLEKYLER,
  ...DIVERSE,
  ...POLYMERER,
  ...INDIKATORER,
  ...HUSHOLDNING,
  ...HVERDAG,
  ...MATVARER,
  ...VARER,
  ...REAGENSLOESNINGER,
  ...HJELPESTOFFER,
];
