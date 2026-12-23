// Generert av tools/blender/utstyr.py. Ikke rediger for hånd.
import type { ModellInfo } from './anchors.ts';
import type { Vec3 } from './types.ts';

/** Ankerpunkter i meter, lokalt for modellen (underside i y = 0, front mot +z). */
export const ANCHORS_EKSTRA: Record<string, Record<string, Vec3>> = {
  'smeltepunktapparat': { 'ror1': [-0.008, 0.06, -0.052], 'ror2': [0, 0.06, -0.052], 'ror3': [0.008, 0.06, -0.052], 'lupe': [0, 0.11378, 0.03194], 'display': [-0.029, 0.06322, 0.07121], 'start': [0.05, 0.11304, 0.01493], 'nett': [0.044, 0.032, -0.114] },
  'kapillarror': { 'bunn': [0, 0.00072, 0], 'grep': [0, 0.08, 0] },
  'vannplante': { 'boble': [0, 0.0723, 0], 'bunn': [0, 0, 0], 'grep': [0, 0.066, 0] },
  'foliehylse': { 'bunn': [0, 0.0008, 0], 'grep': [0, 0.0966, 0] },
  'plantelampe': { 'lys': [0.03756, 0.20318, 0], 'bryter': [-0.03, 0.02, 0.022], 'dimmer': [0.03, 0.027, 0.022], 'nett': [0.014, 0.009, -0.076] },
  'matholder': { 'naal': [0, 0.0572, 0], 'flamme': [0, 0.064, 0], 'grep': [0, 0.014, 0] },
  'mat': { 'feste': [0, 0, 0], 'flamme': [0, 0.0035, 0], 'grep': [0, 0.004, 0] },
  'dryppebrett': { 'bronn1': [-0.039, 0.00545, -0.026], 'bronn2': [-0.013, 0.00545, -0.026], 'bronn3': [0.013, 0.00545, -0.026], 'bronn4': [0.039, 0.00545, -0.026], 'bronn5': [-0.039, 0.00545, 0], 'bronn6': [-0.013, 0.00545, 0], 'bronn7': [0.013, 0.00545, 0], 'bronn8': [0.039, 0.00545, 0], 'bronn9': [-0.039, 0.00545, 0.026], 'bronn10': [-0.013, 0.00545, 0.026], 'bronn11': [0.013, 0.00545, 0.026], 'bronn12': [0.039, 0.00545, 0.026], 'topp': [0, 0.013, 0] },
  'metallstrimmel': { 'a': [-0.046, 0.0323, 0], 'b': [0.046, 0.0323, 0], 'strimmel': [0, 0.017, 0] },
  'torkeskap': { 'display': [-0.04, 0.053, 0.09905], 'hylle1': [0, 0.1198, 0.011], 'hylle2': [0, 0.2018, 0.011], 'dor': [0.118, 0.198, 0.151], 'foler': [0.07, 0.258, -0.049], 'nett': [0.09, 0.04, -0.139] },
  'eksikkator': { 'plate': [0, 0.0705, 0], 'lokk': [0, 0.184, 0] },
  'analysevekt': { 'display': [-0.03, 0.04834, 0.09588], 'tara': [0.044, 0.05264, 0.08786], 'nett': [0.06, 0.034, -0.162], 'skal': [0, 0.0758, -0.028], 'dor': [0.104, 0.169, 0.04] },
  'tlclokk': { 'knott': [0, 0.0206, 0] },
};

/** Retning ut fra ankeret (enhetsvektor): slangestuss, flamme, spiss, slip … */
export const ANCHOR_DIRS_EKSTRA: Record<string, Record<string, Vec3>> = {
  'smeltepunktapparat': { 'ror1': [0, 1, 0], 'ror2': [0, 1, 0], 'ror3': [0, 1, 0], 'lupe': [0, 0.79083, 0.61203], 'display': [0, 0.79083, 0.61203], 'start': [0, 0.79083, 0.61203], 'nett': [0, 0, -1] },
  'kapillarror': { 'bunn': [0, -1, 0], 'grep': [0, 1, 0] },
  'vannplante': { 'boble': [0, 1, 0], 'bunn': [0, -1, 0], 'grep': [0, 1, 0] },
  'foliehylse': { 'bunn': [0, -1, 0], 'grep': [0, 1, 0] },
  'plantelampe': { 'lys': [0.89101, -0.45399, 0], 'bryter': [0, 1, 0], 'dimmer': [0, 1, 0], 'nett': [0, 0, -1] },
  'matholder': { 'naal': [0, 1, 0], 'flamme': [0, 1, 0], 'grep': [0, 1, 0] },
  'mat': { 'feste': [0, -1, 0], 'flamme': [0, 1, 0], 'grep': [0, 1, 0] },
  'dryppebrett': { 'bronn1': [0, 1, 0], 'bronn2': [0, 1, 0], 'bronn3': [0, 1, 0], 'bronn4': [0, 1, 0], 'bronn5': [0, 1, 0], 'bronn6': [0, 1, 0], 'bronn7': [0, 1, 0], 'bronn8': [0, 1, 0], 'bronn9': [0, 1, 0], 'bronn10': [0, 1, 0], 'bronn11': [0, 1, 0], 'bronn12': [0, 1, 0], 'topp': [0, 1, 0] },
  'metallstrimmel': { 'a': [0, 1, 0], 'b': [0, 1, 0], 'strimmel': [0, 1, 0] },
  'torkeskap': { 'display': [0, 0, 1], 'hylle1': [0, 1, 0], 'hylle2': [0, 1, 0], 'dor': [0, 0, 1], 'foler': [0, 0, 1], 'nett': [0, 0, -1] },
  'eksikkator': { 'plate': [0, 1, 0], 'lokk': [0, 1, 0] },
  'analysevekt': { 'display': [0, 0.94174, 0.33634], 'tara': [0, 0.94174, 0.33634], 'nett': [0, 0, -1], 'skal': [0, 1, 0], 'dor': [1, 0, 0] },
  'tlclokk': { 'knott': [0, 1, 0] },
};

export const MODELL_INFO_EKSTRA: Record<string, ModellInfo> = {
  'smeltepunktapparat': { min: [-0.07525, 0, -0.1152], max: [0.07525, 0.13142, 0.10373], fil: 'utstyr-ekstra' },
  'kapillarror': { min: [-0.00075, 0, -0.00073], max: [0.00075, 0.1, 0.00073], ligger: true, fil: 'utstyr-ekstra' },
  'vannplante': { min: [-0.00635, -0.00512, -0.00628], max: [0.0063, 0.07215, 0.00637], ligger: true, fil: 'utstyr-ekstra' },
  'foliehylse': { min: [-0.00885, 0.0002, -0.0089], max: [0.00909, 0.14107, 0.00891], ligger: true, fil: 'utstyr-ekstra' },
  'plantelampe': { min: [-0.065, 0, -0.0772], max: [0.065, 0.25754, 0.065], fil: 'utstyr-ekstra' },
  'matholder': { min: [-0.03507, 0.00069, -0.03508], max: [0.03517, 0.0632, 0.035], fil: 'utstyr-ekstra' },
  'mat': { min: [-0.02396, -4e-05, -0.01949], max: [0.02559, 0.01348, 0.01965], fil: 'utstyr-ekstra' },
  'dryppebrett': { min: [-0.056, -2e-05, -0.043], max: [0.056, 0.01354, 0.043], fil: 'utstyr-ekstra' },
  'metallstrimmel': { min: [-0.063, 0, -0.029], max: [0.063, 0.0323, 0.02905], fil: 'utstyr-ekstra' },
  'torkeskap': { min: [-0.152, 0, -0.1402], max: [0.15, 0.336, 0.151], fil: 'utstyr-ekstra' },
  'eksikkator': { min: [-0.092, -0, -0.092], max: [0.092, 0.19, 0.092], fil: 'utstyr-ekstra' },
  'analysevekt': { min: [-0.103, 0, -0.1632], max: [0.1031, 0.282, 0.15272], fil: 'utstyr-ekstra' },
  'tlclokk': { min: [-0.03449, -0.004, -0.03449], max: [0.03449, 0.0206, 0.03449], fil: 'utstyr-ekstra' },
};
