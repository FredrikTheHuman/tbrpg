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
import { HVERDAG_FLERE } from './organisk/hverdag-flere.ts';
import { MATVARER } from './organisk/matvarer.ts';
import { FLERE_HYDROKARBONER } from './organisk/flere-hydrokarboner.ts';
import { FLERE_OKSYGENFORBINDELSER } from './organisk/flere-oksygenforbindelser.ts';
import { FLERE_NITROGENFORBINDELSER } from './organisk/flere-nitrogenforbindelser.ts';
import { FLERE_BIOMOLEKYLER } from './organisk/flere-biomolekyler.ts';
import { FLERE_FARGESTOFFER } from './organisk/flere-fargestoffer.ts';
import { FLERE_ORGANISKE_SALTER } from './organisk/flere-salter.ts';
import { FLERE_PRODUKTER } from './organisk/flere-produkter.ts';
import { FLERE_REAGENSER } from './organisk/flere-reagenser.ts';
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
  ...HVERDAG_FLERE,
  ...MATVARER,
  ...VARER,
  ...REAGENSLOESNINGER,
  ...HJELPESTOFFER,
  ...FLERE_HYDROKARBONER,
  ...FLERE_OKSYGENFORBINDELSER,
  ...FLERE_NITROGENFORBINDELSER,
  ...FLERE_BIOMOLEKYLER,
  ...FLERE_FARGESTOFFER,
  ...FLERE_ORGANISKE_SALTER,
  ...FLERE_PRODUKTER,
  ...FLERE_REAGENSER,
];
