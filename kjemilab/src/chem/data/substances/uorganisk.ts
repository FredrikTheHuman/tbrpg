/**
 * Uorganiske stoffer, samlet fra filene i denne mappa.
 *
 * Kilder
 *  - Hf, Cp, smelte- og kokepunkt, tetthet: CRC Handbook. Hydrater: NBS Tables of Chemical Thermodynamic Properties (1982).
 *  - logK: MINTEQ v4 (NIST 46) og phreeqc.dat, skrevet om til komponentene i components.ts. Sulfider er regnet med pKa2(H2S) = 12,92.
 *    Der CRC har Gf for alle deltakere, er logK kontrollert mot ΔG (tests/data-uorganisk.test.ts). Jern(II)/(III) avviker ca. 2 enheter
 *    fordi CRC bruker eldre Gf for jernionene; her brukes databaseverdiene.
 *  - Løselighet s(T): Wikipedias «Solubility table» for de fleste (bygger på CRC, Lange og Seidell), ellers satt for hånd etter CRC-tall.
 *    Usikre anslag: BiCl3, AlI3, FeI2, K2S, K2MnO4, VOSO4, Hg(NO3)2, Bi(NO3)3, Fe2(SO4)3 og jernalun. Temperaturgrenser følger stabilitetsområdet til fasen.
 *  - dH uten Hf er anslag for en del fosfater, silikater, alun, Mohrs salt, VOSO4, CrCl3-heksahydrat og SnF2.
 *  - Faresetninger: satt etter CLP og kryssjekket mot meldingene PubChem gjengir fra ECHA. Ikke en erstatning for sikkerhetsdatablad. Piktogram og signalord er utledet av H-setningene etter CLP artikkel 26.
 *
 * Regler
 *  - s er gram av stoffet slik det står (medregnet krystallvann) per 100 g tilsatt vann. For hydrater er den regnet om fra tabellverdien S for
 *    vannfritt salt: s = 100·S / (100·r − S·(1 − r)), der r er massebrøken vannfritt salt.
 *  - feller: false på faser som løses, men ikke danner seg av seg selv ved romtemperatur (glødede oksider, dolomitt, vannfrie og metastabile former).
 *    Blant hydrater med samme ioner er det kjernen som velger det mest vannholdige.
 *  - Nyfelte, amorfe hydroksider og sulfider bruker logK for den ferske formen, ikke for det eldede mineralet.
 *  - Kalibrert mot det man ser i forsøk, og derfor ulikt databasene: Al(OH)3 9,5 (NIST 46 amorf 10,8, CRC 10,2; ellers ville det løst seg i
 *    ammoniakk), Cr(OH)3 12,2 (NIST 46 8,8; lærebøkenes 6·10⁻³¹ gir 11,8; ellers løses det ikke i lut) og Ag3PO4 −20,3 (NIST 46 −17,6; ellers vinner
 *    Ag2O over det gule fosfatet i basisk fosfatløsning).
 *  - Silikatene av Fe, Co, Ni, Cu og Mn er anslått som blandingsfase M(OH)2 + SiO2(am) med stabilisering 1 logK-enhet.
 */
import type { Substance } from '../../types.ts';
import { METALLER } from './metaller.ts';
import { IKKEMETALLER } from './ikke-metaller.ts';
import { OKSIDER_HYDROKSIDER } from './oksider-hydroksider.ts';
import { SYRER } from './syrer.ts';
import { GASSER } from './gasser.ts';
import { HALOGENIDER } from './salter-halogenider.ts';
import { NITRATER } from './salter-nitrater.ts';
import { SULFATER } from './salter-sulfater.ts';
import { KARBONATER } from './salter-karbonater.ts';
import { FOSFATER } from './salter-fosfater.ts';
import { SULFIDER } from './salter-sulfider.ts';
import { OKSOANIONSALTER } from './salter-oksoanioner.ts';
import { KOMPLEKSSALTER } from './salter-kompleks.ts';
import { OKSALATER_SILIKATER } from './salter-oksalater-silikater.ts';
import { BINAERE } from './salter-binaere.ts';
import { FLERE_UORGANISKE } from './flere-uorganiske.ts';

export const UORGANISKE: Substance[] = [
  ...METALLER,
  ...IKKEMETALLER,
  ...OKSIDER_HYDROKSIDER,
  ...SYRER,
  ...GASSER,
  ...HALOGENIDER,
  ...NITRATER,
  ...SULFATER,
  ...KARBONATER,
  ...FOSFATER,
  ...SULFIDER,
  ...OKSOANIONSALTER,
  ...KOMPLEKSSALTER,
  ...OKSALATER_SILIKATER,
  ...BINAERE,
  ...FLERE_UORGANISKE,
];
