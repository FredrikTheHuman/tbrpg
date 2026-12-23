/**
 * Briggs–Rauscher-reaksjonen: H₂O₂, jodat, malonsyre, Mn²⁺, syre og stivelse.
 *
 * Den fulle mekanismen har over 30 trinn. Her er den redusert til tre balanserte delreaksjoner som flytter jod mellom
 * IO₃⁻, I₂ og I⁻, og en bryter som slår om ved konsentrasjonsterskler slik radikal- og jodidkontrollen gjør i den ekte
 * reaksjonen (relaksasjonsoscillator). Fargene følger av I₂ (ravgul) og I₂ + I⁻ + stivelse (blåsvart), ikke av noe håndsatt.
 *
 *  fase 0  radikalprosessen: jodat blir til I₂, nesten uten I⁻     → fargeløs → ravgul
 *  fase 1  ikke-radikal: I₂ joderer malonsyre og gir I⁻           → blåsvart som falmer
 *  fase 2  I⁻ brukes opp mens det er lite I₂                       → fargeløs
 */
import type { KineticReaction, RateCtx } from './types.ts';
import { lagLigning } from './ligning.ts';
import { finnes, forlopt } from './data/reactions/felles.ts';

const cH = (x: RateCtx) => Math.pow(10, -x.pH);
/** Jodmengden som svinger, mol/L. */
const X = 1.4e-3;
const MALON = 'aq:malonsyre', JODMALON = 'aq:jodmalonsyre';
const malon = (x: RateCtx) => (x.V > 0 ? x.n(MALON) / x.V : 0);

/** Er alle ingrediensene til stede i mengder som gir svingninger? */
export function svinger(x: RateCtx): boolean {
  if (x.V < 1e-4) return false;
  const h = cH(x), V = x.V;
  return x.n('aq:H2O2') / V > 0.15 && x.n('aq:IO3-') / V > 0.008 && malon(x) > 0.005 && x.n('aq:Mn+2') / V > 4e-4 && h > 0.008 && h < 0.8 && x.T < 325 && x.n('aq:Cl-') / V < 0.03;
}

/** Oppdaterer fasen. Kalles én gang per steg, av den første delreaksjonen. */
function faseNaa(x: RateCtx): number {
  const m = x.mem;
  const d = forlopt(x, 'BR');
  if (!svinger(x)) { if (m['BR:aktiv']) m['BR:slutt'] = 1; delete m['BR:aktiv']; return -1; }
  if (!m['BR:aktiv']) { delete m['BR:slutt']; m['BR:aktiv'] = 1; m['BR:fase'] = 0; m['BR:t'] = 0; }
  m['BR:t'] += d * x.arr(50);
  const i2 = x.n('aq:I2') / x.V;
  if (m['BR:fase'] === 0 && i2 >= X) { m['BR:fase'] = 1; m['BR:t'] = 0; }
  else if (m['BR:fase'] === 1 && i2 < 0.002 * X) { m['BR:fase'] = 2; m['BR:t'] = 0; }
  else if (m['BR:fase'] === 2 && m['BR:t'] > 1 && x.n('aq:I-') / x.V < 0.01 * X) { m['BR:fase'] = 0; m['BR:t'] = 0; }
  return m['BR:fase'];
}
const fase = (x: RateCtx) => (x.mem['BR:aktiv'] ? x.mem['BR:fase'] : -1);

const FORKL = 'To prosesser konkurrerer. Den ene lager jod raskt når det er lite jodid, den andre bruker opp jodet og lager jodid. Når jodidkonsentrasjonen passerer en terskel, slår reaksjonen om. Jod alene er ravgult, mens jod og jodid sammen med stivelse er blåsvart. Svingningene stopper når malonsyra eller jodatet er brukt opp; energien kommer hele tiden fra hydrogenperoksid.';
/** Hvert ledd har sin egen farge. Blåsvart kommer bare med stivelse i løsningen. */
const OBS: Record<string, [medStivelse: string, uten: string]> = {
  'BR-jodat': ['Løsningen blir ravgul av jod, og det bobler. Fargene kommer til å skifte om og om igjen.', 'Løsningen blir ravgul av jod, og det bobler. Fargen kommer til å komme og gå.'],
  'BR-malonsyre': ['Det ravgule slår om til blåsvart når jod og jodid møter stivelsen.', 'Den ravgule fargen begynner å blekne.'],
  'BR-jodid': ['Den blåsvarte fargen blekner, og løsningen blir nesten fargeløs.', 'Løsningen er nesten fargeløs igjen.'],
};
const lag = (id: string, navn: string, stoich: KineticReaction['stoich'], krever: string[], rate: KineticReaction['rate']): KineticReaction =>
  ({ id, navn, type: ['redoks'], stoich, krever, rate, ligning: lagLigning(stoich), observasjon: OBS[id][0], iakttas: (x) => (finnes(x, 'aq:stivelse') ? undefined : OBS[id][1]), forklaring: FORKL, fare: 'Jod og hydrogenperoksid er helseskadelige. Bruk hansker og avtrekk.' });

export const OSCILLATOR: KineticReaction[] = [
  lag('BR-jodat', 'Briggs–Rauscher: jodat blir til jod', { 'aq:IO3-': -2, 'aq:H2O2': -5, 'aq:H+': -2, 'aq:I2': 1, 'g:O2': 5, H2O: 6 }, ['aq:IO3-', 'aq:H2O2', 'aq:Mn+2'],
    (x) => (faseNaa(x) === 0 ? (x.V * X * 0.35 * x.arr(50) * Math.min(1.5, Math.pow((x.n('aq:IO3-') / x.V / 0.067) * (cH(x) / 0.07), 0.25))) : 0)),
  lag('BR-jodid', 'Briggs–Rauscher: jodid brukes opp', { 'aq:I-': -1, 'aq:H2O2': -3, 'aq:IO3-': 1, H2O: 3 }, ['aq:H2O2', 'aq:I-', 'aq:Mn+2'],
    (x) => (fase(x) === 2 || fase(x) === 0 ? 2.5 * x.n('aq:I-') * x.arr(50) : 0)),
  lag('BR-malonsyre', 'Briggs–Rauscher: malonsyre joderes', { 'aq:I2': -1, [MALON]: -1, [JODMALON]: 1, 'aq:I-': 1, 'aq:H+': 1 }, ['aq:I2', MALON, 'aq:Mn+2'],
    // Etter siste svingning holder jodering og jodat en stasjonær blanding av I₂ og I⁻, og den er blåsvart med stivelse.
    (x) => (x.mem['BR:slutt'] ? (x.n('aq:I-') < 0.4 * x.n('aq:I2') ? 0.2 * x.n('aq:I2') : 0) : fase(x) === 1 ? (0.12 * X * x.V + 0.6 * x.n('aq:I2')) * x.arr(50) * Math.min(1.3, 0.3 + 0.7 * (malon(x) / 0.05)) : 0)),
];
