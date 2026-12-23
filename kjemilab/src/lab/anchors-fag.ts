// Generert av tools/blender/utstyr.py. Ikke rediger for hånd.
import type { ModellInfo } from './anchors.ts';
import type { Vec3 } from './types.ts';

/** Ankerpunkter i meter, lokalt for modellen (underside i y = 0, front mot +z). */
export const ANCHORS_FAG: Record<string, Record<string, Vec3>> = {
  'leirtrekant': { 'digel': [0, 0.0046, 0], 'hviler': [0, 0.0027, 0], 'grep': [0, 0.0046, 0.021] },
  'propp': { 'topp': [0, 0.0265, 0], 'grep': [0, 0.022, 0] },
  'pipette_liten': { 'spiss': [0, 0, 0], 'grep': [0, 0.345, 0] },
  'reagensrorklype': { 'kjeft': [0, 0.0085, 0], 'grep': [0, 0.0085, 0.128] },
  'kolbeklemme': { 'stang': [0, 0, 0], 'kjeft': [0, 0.015, 0.22] },
  'pinsett_lang': { 'spiss': [0, 0, 0], 'grep': [0, 0.165, 0] },
  'laboratorieloft': { 'topp': [0, 0.15, 0], 'under': [0, 0, 0], 'grep': [0, 0.012, 0.06] },
  'blyant': { 'spiss': [0, 0, 0], 'grep': [0, 0.034, 0] },
  'linjal': { 'null': [-0.15, 0.001, -0.0125], 'grep': [0.04, 0.001, 0] },
};

/** Retning ut fra ankeret (enhetsvektor): slangestuss, flamme, spiss, slip … */
export const ANCHOR_DIRS_FAG: Record<string, Record<string, Vec3>> = {
  'leirtrekant': { 'digel': [0, 1, 0], 'hviler': [0, 1, 0], 'grep': [0, 1, 0] },
  'propp': { 'topp': [0, 1, 0], 'grep': [0, 1, 0] },
  'pipette_liten': { 'spiss': [0, -1, 0], 'grep': [0, 1, 0] },
  'reagensrorklype': { 'kjeft': [0, 1, 0], 'grep': [0, 1, 0] },
  'kolbeklemme': { 'stang': [0, 1, 0], 'kjeft': [0, 1, 0] },
  'pinsett_lang': { 'spiss': [0, -1, 0], 'grep': [0, 1, 0] },
  'laboratorieloft': { 'topp': [0, 1, 0], 'under': [0, 1, 0], 'grep': [0, 1, 0] },
  'blyant': { 'spiss': [0, -1, 0], 'grep': [0, 1, 0] },
  'linjal': { 'null': [0, 1, 0], 'grep': [0, 1, 0] },
};

export const MODELL_INFO_FAG: Record<string, ModellInfo> = {
  'leirtrekant': { min: [-0.063, -0.00018, -0.07319], max: [0.06437, 0.00933, 0.03818], fil: 'utstyr-fag' },
  'propp': { min: [-0.01633, 0.0002, -0.01633], max: [0.01633, 0.0266, 0.01633], fil: 'utstyr-fag' },
  'pipette_liten': { min: [-0.0245, -0.00048, -0.0245], max: [0.02565, 0.494, 0.0245], ligger: true, fil: 'utstyr-fag' },
  'reagensrorklype': { min: [-0.01433, 0, -0.0135], max: [0.01433, 0.017, 0.172], fil: 'utstyr-fag' },
  'kolbeklemme': { min: [-0.03623, -0.00305, -0.03281], max: [0.03623, 0.03305, 0.23657], fil: 'utstyr-fag' },
  'pinsett_lang': { min: [-0.00593, -0, -0.00523], max: [0.00593, 0.25002, 0.00523], ligger: true, fil: 'utstyr-fag' },
  'laboratorieloft': { min: [-0.075, 0, -0.075], max: [0.09182, 0.15, 0.075], fil: 'utstyr-fag' },
  'blyant': { min: [-0.00331, 0, -0.00368], max: [0.00331, 0.17606, 0.00368], ligger: true, fil: 'utstyr-fag' },
  'linjal': { min: [-0.1575, 0, -0.0125], max: [0.1575, 0.00102, 0.0125], fil: 'utstyr-fag' },
};
