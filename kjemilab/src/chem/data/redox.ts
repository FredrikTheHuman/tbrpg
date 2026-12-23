/**
 * Halvreaksjoner. E° (V mot SHE, 298 K) fra CRC Handbook, tabellen «Electrochemical Series».
 * Der tabellen gjelder en annen form enn våre masterspecies (gass i stedet for løst gass, HClO i stedet for ClO⁻,
 * Cr₂O₇²⁻ i stedet for CrO₄²⁻) er E° regnet om med pKa / Henry / dannelseskonstant. Omregningen testes mot ΔGf° i
 * tests/redoks-data.test.ts.
 *
 * kOx/kRed: relativ kinetisk villighet. Produktet 1 betyr «ferdig idet det blandes», 1e-4 minutter, 0 aldri.
 */
import type { Ref, RedoxCouple } from '../types.ts';
import { lagHalvreaksjon } from '../ligning.ts';

type Opt = Pick<RedoxCouple, 'eta' | 'pH' | 'syre'>;
const p = (id: string, ox: Record<Ref, number>, n: number, red: Record<Ref, number>, E0: number, kOx: number, kRed: number, o: Opt = {}): RedoxCouple =>
  ({ id, ox, red, n, E0, kOx, kRed, ...o, ligning: lagHalvreaksjon(ox, red, n) });
/** Metallion/metall. */
const m = (ion: string, metall: string, n: number, E0: number, kOx: number, kRed: number, o: Opt = {}) =>
  p(`${ion}/${metall}`, { [`aq:${ion}`]: 1 }, n, { [`s:${metall}`]: 1 }, E0, kOx, kRed, o);

export const COUPLES: RedoxCouple[] = [
  // --- spenningsrekka
  m('Li+', 'Li', 1, -3.0401, 0, 0.3), m('Cs+', 'Cs', 1, -3.026, 0, 0.3), m('Rb+', 'Rb', 1, -2.98, 0, 0.3), m('K+', 'K', 1, -2.931, 0, 0.3),
  m('Ba+2', 'Ba', 2, -2.912, 0, 0.3), m('Sr+2', 'Sr', 2, -2.899, 0, 0.3), m('Ca+2', 'Ca', 2, -2.868, 0, 0.3), m('Na+', 'Na', 1, -2.71, 0, 0.3),
  m('Mg+2', 'Mg', 2, -2.372, 0, 1), m('Al+3', 'Al', 3, -1.662, 0, 1), m('Mn+2', 'Mn', 2, -1.185, 0.2, 1), m('V+2', 'V', 2, -1.175, 0, 0.01),
  m('Zn+2', 'Zn', 2, -0.7618, 1, 1, { eta: 0.05 }), m('Cr+3', 'Cr', 3, -0.744, 0, 0.01), m('Fe+2', 'Fe', 2, -0.447, 0.3, 0.6, { eta: 0.15 }), m('Cd+2', 'Cd', 2, -0.403, 1, 0.6),
  m('Co+2', 'Co', 2, -0.28, 0.2, 0.2, { eta: 0.15 }), m('Ni+2', 'Ni', 2, -0.257, 0.2, 0.1, { eta: 0.15 }), m('Sn+2', 'Sn', 2, -0.1375, 1, 0.5), m('Pb+2', 'Pb', 2, -0.1262, 1, 0.4),
  p('H+/H2', { 'aq:H+': 2 }, 2, { 'g:H2': 1 }, 0, 1, 0, { eta: 0.3 }),
  m('Bi+3', 'Bi', 3, 0.308, 1, 0.3), m('Cu+2', 'Cu', 2, 0.3419, 1, 0.6), m('Cu+', 'Cu', 1, 0.521, 1, 0.3), m('Ag+', 'Ag', 1, 0.7996, 1, 0.3), m('Hg+2', 'Hg', 2, 0.851, 1, 0.3),
  p('AuCl4-/Au', { 'aq:AuCl4-': 1 }, 3, { 's:Au': 1, 'aq:Cl-': 4 }, 1.002, 1, 0),
  p('Hg+2/Hg2+2', { 'aq:Hg+2': 2 }, 2, { 'aq:Hg2+2': 1 }, 0.92, 0.3, 0), p('Hg2Cl2/Hg', { 's:Hg2Cl2': 1 }, 2, { 's:Hg': 2, 'aq:Cl-': 2 }, 0.268, 1, 0),
  p('AgCl/Ag', { 's:AgCl': 1 }, 1, { 's:Ag': 1, 'aq:Cl-': 1 }, 0.2223, 0.05, 0),
  p('PbSO4/Pb', { 's:PbSO4': 1 }, 2, { 's:Pb': 1, 'aq:SO4-2': 1 }, -0.3588, 0.01, 0),
  p('PbO2/PbSO4', { 's:PbO2': 1, 'aq:SO4-2': 1, 'aq:H+': 4 }, 2, { 's:PbSO4': 1, H2O: 2 }, 1.6913, 0, 0),
  p('PbO2/Pb+2', { 's:PbO2': 1, 'aq:H+': 4 }, 2, { 'aq:Pb+2': 1, H2O: 2 }, 1.455, 0.05, 0, { syre: 0.1 }),

  // --- overgangsmetallioner i løsning
  p('Fe+3/Fe+2', { 'aq:Fe+3': 1 }, 1, { 'aq:Fe+2': 1 }, 0.771, 0.3, 1),
  p('Fe(CN)6-3/-4', { 'aq:Fe(CN)6-3': 1 }, 1, { 'aq:Fe(CN)6-4': 1 }, 0.358, 0.01, 0.3),
  p('Sn+4/Sn+2', { 'aq:Sn+4': 1 }, 2, { 'aq:Sn+2': 1 }, 0.151, 0.05, 1),
  p('Cu+2/Cu+', { 'aq:Cu+2': 1 }, 1, { 'aq:Cu+': 1 }, 0.153, 0.1, 1),
  p('Cu+2/CuI', { 'aq:Cu+2': 1, 'aq:I-': 1 }, 1, { 's:CuI': 1 }, 0.86, 1, 0),
  p('Cu+2/CuCl', { 'aq:Cu+2': 1, 'aq:Cl-': 1 }, 1, { 's:CuCl': 1 }, 0.559, 0.1, 0),
  p('Co+3/Co+2', { 'aq:Co+3': 1 }, 1, { 'aq:Co+2': 1 }, 1.92, 0.3, 0),
  p('Cr+3/CrO4', { 'aq:CrO4-2': 1, 'aq:H+': 8 }, 3, { 'aq:Cr+3': 1, H2O: 4 }, 1.507, 1, 0, { syre: 0.01 }),
  p('MnO4-/Mn+2', { 'aq:MnO4-': 1, 'aq:H+': 8 }, 5, { 'aq:Mn+2': 1, H2O: 4 }, 1.507, 1, 0, { pH: [-3, 3.5] }),
  p('MnO4-/MnO2', { 'aq:MnO4-': 1, 'aq:H+': 4 }, 3, { 's:MnO2': 1, H2O: 2 }, 1.679, 0.3, 0, { pH: [3.5, 12.3] }),
  p('MnO4-/MnO4-2', { 'aq:MnO4-': 1 }, 1, { 'aq:MnO4-2': 1 }, 0.558, 0.3, 0.1, { pH: [12.3, 16] }),
  p('MnO4-2/MnO2', { 'aq:MnO4-2': 1, 'aq:H+': 4 }, 2, { 's:MnO2': 1, H2O: 2 }, 2.24, 0.02, 0),
  p('MnO2/Mn+2', { 's:MnO2': 1, 'aq:H+': 4 }, 2, { 'aq:Mn+2': 1, H2O: 2 }, 1.224, 1, 0, { syre: 0.1 }),
  p('VO2+/VO+2', { 'aq:VO2+': 1, 'aq:H+': 2 }, 1, { 'aq:VO+2': 1, H2O: 1 }, 0.991, 0.5, 0.05),
  p('VO+2/V+3', { 'aq:VO+2': 1, 'aq:H+': 2 }, 1, { 'aq:V+3': 1, H2O: 1 }, 0.337, 0.25, 0.1),
  p('V+3/V+2', { 'aq:V+3': 1 }, 1, { 'aq:V+2': 1 }, -0.255, 0.15, 1),

  // --- halogener
  p('Cl2/Cl-', { 'aq:Cl2': 1 }, 2, { 'aq:Cl-': 2 }, 1.396, 1, 0, { eta: 0.1 }),
  p('Br2/Br-', { 'aq:Br2': 1 }, 2, { 'aq:Br-': 2 }, 1.0873, 1, 0.5, { eta: 0.05 }),
  p('I2/I-', { 'aq:I2': 1 }, 2, { 'aq:I-': 2 }, 0.621, 1, 1, { eta: 0.02 }),
  p('ClO-/Cl-', { 'aq:ClO-': 1, 'aq:H+': 2 }, 2, { 'aq:Cl-': 1, H2O: 1 }, 1.705, 1, 0),
  p('ClO-/Cl2', { 'aq:ClO-': 2, 'aq:H+': 4 }, 2, { 'aq:Cl2': 1, H2O: 2 }, 2.02, 0, 0),
  p('ClO3-/Cl-', { 'aq:ClO3-': 1, 'aq:H+': 6 }, 6, { 'aq:Cl-': 1, H2O: 3 }, 1.451, 0.001, 0, { syre: 1 }),
  p('BrO-/Br-', { 'aq:BrO-': 1, 'aq:H+': 2 }, 2, { 'aq:Br-': 1, H2O: 1 }, 1.594, 0.3, 0),
  p('BrO3-/Br2', { 'aq:BrO3-': 2, 'aq:H+': 12 }, 10, { 'aq:Br2': 1, H2O: 6 }, 1.482, 0.05, 0, { syre: 0.3 }),
  p('BrO3-/Br-', { 'aq:BrO3-': 1, 'aq:H+': 6 }, 6, { 'aq:Br-': 1, H2O: 3 }, 1.423, 0, 0),
  p('IO3-/I2', { 'aq:IO3-': 2, 'aq:H+': 12 }, 10, { 'aq:I2': 1, H2O: 6 }, 1.195, 1, 0, { syre: 0.003 }),
  p('IO3-/I-', { 'aq:IO3-': 1, 'aq:H+': 6 }, 6, { 'aq:I-': 1, H2O: 3 }, 1.085, 0, 0),

  // --- oksygen og hydrogenperoksid (løst O₂, derfor 0,04 V over tabellverdien for gass)
  p('O2/H2O', { 'aq:O2': 1, 'aq:H+': 4 }, 4, { H2O: 2 }, 1.271, 1e-5, 0, { eta: 0.6 }),
  p('O2/H2O2', { 'aq:O2': 1, 'aq:H+': 2 }, 2, { 'aq:H2O2': 1 }, 0.779, 0, 1),
  p('H2O2/H2O', { 'aq:H2O2': 1, 'aq:H+': 2 }, 2, { H2O: 2 }, 1.763, 0.05, 0),

  // --- svovel
  p('S2O8-2/SO4-2', { 'aq:S2O8-2': 1 }, 2, { 'aq:SO4-2': 2 }, 1.96, 0.01, 0, { eta: 0.6 }),
  p('S4O6-2/S2O3-2', { 'aq:S4O6-2': 1 }, 2, { 'aq:S2O3-2': 2 }, 0.08, 0, 1),
  p('SO4-2/S2O3-2', { 'aq:SO4-2': 2, 'aq:H+': 10 }, 8, { 'aq:S2O3-2': 1, H2O: 5 }, 0.284, 0, 0.3),
  p('SO4-2/SO3-2', { 'aq:SO4-2': 1, 'aq:H+': 2 }, 2, { 'aq:SO3-2': 1, H2O: 1 }, -0.108, 0, 1),
  p('SO4-2/SO2', { 'aq:SO4-2': 1, 'aq:H+': 4 }, 2, { 'g:SO2': 1, H2O: 2 }, 0.154, 0, 0),
  p('S/S-2', { 's:S': 1 }, 2, { 'aq:S-2': 1 }, -0.4447, 0, 1),

  // --- nitrogen. Nitrat er kinetisk tregt og håndteres av kuraterte reaksjoner.
  p('NO3-/NO2', { 'aq:NO3-': 1, 'aq:H+': 2 }, 1, { 'g:NO2': 1, H2O: 1 }, 0.773, 0, 0),
  p('NO3-/NO', { 'aq:NO3-': 1, 'aq:H+': 4 }, 3, { 'g:NO': 1, H2O: 2 }, 0.957, 0, 0),
  p('NO3-/NO2-', { 'aq:NO3-': 1, 'aq:H+': 2 }, 2, { 'aq:NO2-': 1, H2O: 1 }, 0.835, 0, 0.1),
  p('NO3-/NH4+', { 'aq:NO3-': 1, 'aq:H+': 10 }, 8, { 'aq:NH4+': 1, H2O: 3 }, 0.88, 0, 0),
  p('NO2-/NO', { 'aq:NO2-': 1, 'aq:H+': 2 }, 1, { 'g:NO': 1, H2O: 1 }, 1.175, 0.3, 0, { syre: 0.01 }),

  // --- organiske par
  p('CO2/C2O4-2', { 'aq:CO2': 2 }, 2, { 'aq:C2O4-2': 1 }, -0.51, 0, 0.001),
  p('CO2/HCOO-', { 'aq:CO2': 1, 'aq:H+': 1 }, 2, { 'aq:HCOO-': 1 }, -0.18, 0, 1e-4),
  p('dehydroaskorbinsyre/askorbat', { 'aq:dehydroaskorbinsyre': 1, 'aq:H+': 1 }, 2, { 'aq:askorbat-': 1 }, 0.27, 0, 1),
  p('HCOO-/metanal', { 'aq:HCOO-': 1, 'aq:H+': 3 }, 2, { 'aq:metanal': 1, H2O: 1 }, 0.167, 0, 0),
  p('CH3COO-/etanal', { 'aq:CH3COO-': 1, 'aq:H+': 3 }, 2, { 'aq:etanal': 1, H2O: 1 }, 0.02, 0, 0),
  p('etanal/etanol', { 'aq:etanal': 1, 'aq:H+': 2 }, 2, { 'aq:etanol': 1 }, 0.197, 0, 0),
];

/**
 * Oksidanter som bare reagerer med metaller og med de parene som står i PARFAKTOR. Metallioner i løsning reduseres
 * sjelden av andre løste stoffer (de feller eller danner komplekser i stedet), og løst O₂ er spinnforbudt og treg.
 */
export const BARE_LISTET = new Set([
  'O2/H2O', 'Fe(CN)6-3/-4', 'S2O8-2/SO4-2', 'Cu+2/CuI', 'Cu+2/CuCl', 'AgCl/Ag', 'PbSO4/Pb', 'Hg2Cl2/Hg', 'Hg+2/Hg2+2',
  ...COUPLES.filter((c) => /^\w+\+\d?\/[A-Z][a-z]?$/.test(c.id) && Object.keys(c.red).some((r) => r.startsWith('s:'))).map((c) => c.id),
]);

/**
 * Hvordan farten avhenger av [H⁺], etter par (oksidasjonsmiddel|reduksjonsmiddel) eller oksidasjonsmiddelets halvreaksjon alene.
 * Jodid og luft: v = k·[H⁺][I⁻][O₂] (fartsloven er velkjent, k er et anslag), og faktoren i PARFAKTOR gjelder ved 0,1 mol/L. Derfor gulner surt
 * kaliumjodid på minutter, mens en nøytral løsning holder seg fargeløs i ukevis. Nitritt oksiderer bare som HNO₂ og NO⁺, altså i syre: en nøytral
 * blanding av nitritt og jodid er fargeløs til noen har i syre. Manganat er stabilt i sterk lut og går over til permanganat og brunstein når luten er svak.
 */
export const FARTSLOV: Record<string, (cH: number) => number> = {
  'O2/H2O|I2/I-': (h) => Math.min(h / 0.1, 10),
  'NO2-/NO': (h) => Math.min(1, (h / 1e-3) ** 2),
  'MnO4-2/MnO2|MnO4-/MnO4-2': (h) => h / (h + 1e-12),
};

/**
 * Par (oksidasjonsmiddel|reduksjonsmiddel) der hastigheten kOx·kRed er feil.
 * 0 = skjer ikke i praksis, eller en kuratert reaksjon i data/reactions har overtatt.
 */
export const PARFAKTOR: Record<string, number> = {
  // Overtatt av kuraterte reaksjoner
  'Cu+2/Cu+|S4O6-2/S2O3-2': 0,
  'H2O2/H2O|O2/H2O2': 0, 'H2O2/H2O|I2/I-': 0, 'O2/H2O|Fe+2/Fe': 0, 'MnO4-/Mn+2|CO2/C2O4-2': 0, 'IO3-/I2|I2/I-': 0, 'IO3-/I2|SO4-2/SO3-2': 0, 'IO3-/I2|O2/H2O2': 0, 'Fe+3/Fe+2|O2/H2O2': 0, 'Cr+3/CrO4|O2/H2O2': 0, 'Co+3/Co+2|O2/H2O2': 0, 'I2/I-|O2/H2O2': 0, 'Cu+2/Cu+|O2/H2O2': 0,
  // Tiosulfat: jod gir tetrationat, sterkere oksidanter går helt til sulfat
  'I2/I-|SO4-2/S2O3-2': 0, 'Fe+3/Fe+2|SO4-2/S2O3-2': 0, 'Cu+2/Cu+|SO4-2/S2O3-2': 0, 'H2O2/H2O|SO4-2/S2O3-2': 0,
  'Fe+3/Fe+2|S4O6-2/S2O3-2': 0.003, 'S2O8-2/SO4-2|S4O6-2/S2O3-2': 1e-6, 'H2O2/H2O|S4O6-2/S2O3-2': 2e-5,
  'BrO-/Br-|S4O6-2/S2O3-2': 0, 'BrO-/Br-|Br2/Br-': 0, 'BrO-/Br-|O2/H2O2': 1, 'Cl2/Cl-|S4O6-2/S2O3-2': 0, 'Br2/Br-|S4O6-2/S2O3-2': 0, 'ClO-/Cl-|S4O6-2/S2O3-2': 0, 'Cr+3/CrO4|S4O6-2/S2O3-2': 0, 'VO2+/VO+2|SO4-2/S2O3-2': 0,
  'MnO4-/Mn+2|S4O6-2/S2O3-2': 0, 'MnO4-/MnO2|S4O6-2/S2O3-2': 0, 'MnO4-/MnO4-2|S4O6-2/S2O3-2': 0, 'MnO4-2/MnO2|S4O6-2/S2O3-2': 0,
  // Permanganat og jern(II) reagerer på et øyeblikk (k > 10⁴ L/(mol·s)), så ekvivalenspunktet blir skarpt
  'MnO4-/Mn+2|Fe+3/Fe+2': 20,
  // Jod titreres med diffusjonskontrollert fart, så det blir aldri jod til overs før reduksjonsmiddelet er brukt opp
  'I2/I-|S4O6-2/S2O3-2': 1e4, 'I2/I-|dehydroaskorbinsyre/askorbat': 1e4,
  // Sulfitt: 1,7·10⁶ L/(mol·s) med HSO₃⁻ og 3,1·10⁹ med SO₃²⁻ (Yiin og Margerum 1990). Derfor er jodklokka fargeløs helt til sulfitten er brukt opp.
  'I2/I-|SO4-2/SO3-2': 1e6,
  'MnO4-2/MnO2|SO4-2/SO3-2': 1e-4, // grønt manganat holder seg i flere minutter i sterk lut, også med overskudd av sulfitt
  // v = 60 s⁻¹ · [ClO⁻][I⁻]/[OH⁻], altså over på et øyeblikk også ved pH 11
  'ClO-/Cl-|I2/I-': 200,
  // Vanadium og sink: alle trinnene styres av hvor fort ionene når fram til sinken, så løsningen rekker å bli fiolett før syra har tatt metallet
  'VO2+/VO+2|Zn+2/Zn': 0.8, 'VO+2/V+3|Zn+2/Zn': 0.8, 'V+3/V+2|Zn+2/Zn': 1.5,
  // Løst oksygen
  'O2/H2O|I2/I-': 1e-7, 'O2/H2O|SO4-2/SO3-2': 2e-3, 'O2/H2O|Sn+4/Sn+2': 5e-4, 'O2/H2O|V+3/V+2': 0.05, 'O2/H2O|VO+2/V+3': 1e-4, 'O2/H2O|Cu+2/Cu+': 0.05,
  'O2/H2O|dehydroaskorbinsyre/askorbat': 2e-5,
  // Persulfat
  'S2O8-2/SO4-2|Fe+3/Fe+2': 0.01, 'S2O8-2/SO4-2|SO4-2/SO3-2': 1e-3, 'S2O8-2/SO4-2|Sn+4/Sn+2': 1e-3, 'S2O8-2/SO4-2|dehydroaskorbinsyre/askorbat': 1e-4, 'S2O8-2/SO4-2|Br2/Br-': 1e-6,
  // Klorat er svært tregt i fortynnet syre: jodid gir bare en svak gulfarge etter mange minutter
  'ClO3-/Cl-|I2/I-': 2e-7,
  // Bromid og jodid
  'H2O2/H2O|Br2/Br-': 1e-7, 'Cr+3/CrO4|Br2/Br-': 1e-5, 'MnO4-/Mn+2|Br2/Br-': 0.02, 'MnO4-/MnO2|Br2/Br-': 0, 'BrO3-/Br2|Br2/Br-': 0.01, 'MnO2/Mn+2|Br2/Br-': 0.002,
  // Brunstein i surt jodid: nyfelt (Winkler) er borte etter omtrent et halvt minutts vending (anslag)
  'MnO2/Mn+2|I2/I-': 5,
  'MnO4-/MnO2|I2/I-': 0.01, 'Cr+3/CrO4|I2/I-': 0.05, 'Cu+2/CuI|I2/I-': 1, 'Cu+2/Cu+|I2/I-': 0, 'I2/I-|Cu+2/Cu+': 0,
  // Jern
  'H2O2/H2O|Fe+3/Fe+2': 0.06, 'MnO2/Mn+2|Fe+3/Fe+2': 0.3, 'Ag+/Ag|Fe+3/Fe+2': 1e-4, 'Fe+3/Fe+2|S/S-2': 0.3, 'Fe+3/Fe+2|SO4-2/SO3-2': 0.002,
  'Fe+3/Fe+2|Fe(CN)6-3/-4': 0, 'Cu+2/Cu+|Fe(CN)6-3/-4': 0, 'I2/I-|Fe(CN)6-3/-4': 0, 'Fe+3/Fe+2|MnO4-/MnO4-2': 0,
  // Kobber og sølv: disproporsjonering av Cu⁺, og reduksjon med askorbinsyre, tinn(II) og sulfitt
  'Cu+/Cu|Cu+2/Cu+': 1, 'Cu+2/Cu+|Cu+2/Cu': 0, 'Cu+2/CuI|dehydroaskorbinsyre/askorbat': 0.05, 'Cu+2/Cu+|dehydroaskorbinsyre/askorbat': 1e-3, 'Cu+2/Cu|dehydroaskorbinsyre/askorbat': 1e-4,
  'Cu+2/Cu+|SO4-2/SO3-2': 1e-3, 'Cu+2/CuI|SO4-2/SO3-2': 0.05, 'Cu+2/CuCl|SO4-2/SO3-2': 1e-3, 'Cu+2/Cu+|S/S-2': 0,
  'Ag+/Ag|dehydroaskorbinsyre/askorbat': 0.05, 'Ag+/Ag|Sn+4/Sn+2': 0.3, 'Ag+/Ag|SO4-2/SO3-2': 1e-4, 
  // Tinn(II) tar kvikksølv(II) i to trinn: først hvitt Hg₂Cl₂, så grått kvikksølv
  'Hg+2/Hg|Sn+4/Sn+2': 0, 'Hg+2/Hg2+2|Sn+4/Sn+2': 0.3, 'Hg2Cl2/Hg|Sn+4/Sn+2': 0.3,
  // Oksalat, metanoat, nitritt: bare de sterkeste oksidantene
  'Cr+3/CrO4|CO2/C2O4-2': 1e-4, 'Fe+3/Fe+2|CO2/C2O4-2': 0, 'I2/I-|CO2/C2O4-2': 0, 'Cu+2/Cu+|CO2/C2O4-2': 0, 'H2O2/H2O|CO2/C2O4-2': 0,
  'Fe+3/Fe+2|CO2/HCOO-': 0, 'I2/I-|CO2/HCOO-': 0, 'Cu+2/Cu+|CO2/HCOO-': 0,
  'NO2-/NO|NO3-/NO2-': 0, 'I2/I-|NO3-/NO2-': 0, 'Fe+3/Fe+2|NO3-/NO2-': 0,
};
