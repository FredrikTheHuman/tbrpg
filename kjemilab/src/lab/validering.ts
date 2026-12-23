/** Sjekk av feltene i en handling og en betingelse, så feil og mangler gir en forklaring på norsk i stedet for et unntak eller NaN. */
import { substance } from '../chem/registry.ts';
import { finnUtstyr } from './catalog.ts';
import type { Action, Cond } from './types.ts';
import { Avbrudd } from './world.ts';

/** Feltnavn med ! må være med. */
type Slag = 'id' | 'tekst' | 'tall' | 'pluss' | 'ikkeneg' | 'punkt' | 'reagens' | 'reagenser' | 'cond' | 'tilstand' | 'noe' | 'kameramål' | 'pol' | 'arm' | 'med' | 'hvor' | 'pipettype' | 'høyder';
export const KRAV: { [K in Action['a']]: Record<string, Slag> } = {
  'ta-fram': { 'type!': 'tekst', 'id!': 'id', storrelse: 'tekst', at: 'punkt', etikett: 'tekst', state: 'tilstand', innhold: 'reagenser' },
  'fjern': { 'id!': 'id' }, 'rydd-opp': { id: 'id' }, 'tøm': { 'id!': 'id' }, 'flytt': { 'id!': 'id', 'til!': 'punkt' }, 'plasser': { 'id!': 'id', 'i!': 'id', slot: 'tekst' }, 'løsne': { 'id!': 'id', til: 'punkt' },
  'tilsett': { 'til!': 'id', 'hva!': 'reagens', metode: 'tekst', varighet: 'pluss' }, 'hell': { 'fra!': 'id', 'til!': 'id', mL: 'pluss', varighet: 'pluss', medPapir: 'noe' }, 'pipetter': { 'fra!': 'id', 'til!': 'id', 'mL!': 'pluss', x: 'tall', med: 'pipettype' },
  'kran': { 'id!': 'id', 'apning!': 'tall' }, 'titrer': { 'byrette!': 'id', 'til!': 'cond', maks: 'pluss' }, 'rør': { 'id!': 'id', s: 'ikkeneg' }, 'rist': { 'id!': 'id', s: 'ikkeneg' }, 'tipp': { 'id!': 'id' },
  'skyll': { 'id!': 'id', over: 'id', s: 'pluss' }, 'tørk': { 'id!': 'id', gni: 'noe' }, 'puss': { 'id!': 'id', med: 'id' }, 'bøy': { 'id!': 'id' }, 'luft': { 'id!': 'id' }, 'merk': { 'id!': 'id', cm: 'høyder', del: 'pluss' }, 'løft': { 'id!': 'id', s: 'ikkeneg' },
  'sett': { 'id!': 'id', 'felt!': 'tekst', 'verdi!': 'noe' }, 'tenn': { 'id!': 'id' }, 'slukk': { 'id!': 'id' }, 'test': { 'verktoy!': 'id', 'i!': 'id', hvor: 'hvor', s: 'ikkeneg', arm: 'tekst', klokke: 'id', merker: 'høyder' },
  'filtrer': { 'fra!': 'id', 'trakt!': 'id' }, 'koble': { 'fra!': 'id', 'til!': 'id', 'med!': 'med', polFra: 'pol', polTil: 'pol', kontaktFra: 'tekst', kontaktTil: 'tekst' }, 'koble-fra': { 'fra!': 'id', til: 'id', kontaktFra: 'tekst' },
  'nullstill': { 'id!': 'id' }, 'les-av': { 'id!': 'id', navn: 'tekst', arm: 'arm' }, 'vent': { til: 'cond', s: 'ikkeneg', fart: 'pluss', maks: 'pluss' }, 'kamera': { 'mot!': 'kameramål', avstand: 'pluss', vinkel: 'punkt' }, 'si': { 'tekst!': 'tekst' },
};
const FORKLARING: Record<string, string> = { id: 'hva handlingen gjelder', i: 'hvor det skal', fra: 'hvor det kommer fra', til: 'hvor det skal', hva: 'hvilket stoff', type: 'hvilket utstyr', felt: 'hvilken innstilling', verdi: 'den nye verdien', mL: 'volumet', apning: 'hvor mye kranen skal åpnes', byrette: 'hvilken byrette', verktoy: 'hva du tester med', trakt: 'hvilken trakt', med: 'slange, ledning eller saltbro', mot: 'hva kameraet skal se på', tekst: 'teksten' };
const VALG: Partial<Record<Slag, readonly string[]>> = { pol: ['+', '-'], arm: ['H2', 'O2'], med: ['slange', 'ledning', 'saltbro'], hvor: ['munning', 'væske', 'flamme'], pipettype: ['dråpepipette'] };
const erTall = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const feil = (t: string): never => { throw new Avbrudd(t); };

export function sjekkHandling(a: Action): void {
  if (!a || typeof a !== 'object') feil('Handlingen er tom.');
  const krav = KRAV[a.a]; if (!krav) feil(typeof a.a === 'string' ? `Ukjent handling: «${String(a.a)}».` : 'Det står ikke hvilken handling dette er.');
  for (const k in krav) {
    const maa = k.endsWith('!'), felt = maa ? k.slice(0, -1) : k, v = (a as unknown as Record<string, unknown>)[felt];
    if (v === undefined || v === null || (v === '' && (maa || krav[k] === 'tekst' || krav[k] === 'id'))) { if (maa) feil(`Handlingen «${a.a}» mangler «${felt}»: ${FORKLARING[felt] ?? 'feltet må fylles ut'}.`); continue; }
    sjekkFelt(a.a, felt, krav[k], v);
  }
}
function sjekkFelt(navn: string, felt: string, slag: Slag, v: unknown): void {
  const her = `«${felt}» i handlingen «${navn}»`;
  switch (slag) {
    case 'id': case 'tekst': if (typeof v !== 'string') feil(`${her} må være tekst.`); return;
    case 'tall': if (!erTall(v)) feil(`${her} må være et tall.`); return;
    case 'pluss': if (!erTall(v)) feil(`${her} må være et tall.`); if (!((v as number) > 0)) feil(felt === 'mL' ? 'Oppgi et volum større enn 0 mL.' : `${her} må være større enn 0.`); return;
    case 'ikkeneg': if (!erTall(v)) feil(`${her} må være et tall.`); if ((v as number) < 0) feil(`${her} kan ikke være negativt.`); return;
    case 'punkt': if (!Array.isArray(v) || v.length !== 2 || !v.every(erTall)) feil(`${her} må være to tall.`); return;
    case 'kameramål': if (!(typeof v === 'string' || (Array.isArray(v) && v.length > 0 && (v.every((x) => typeof x === 'string') || (v.length === 3 && v.every(erTall)))))) feil(`${her} må være en ting, flere ting eller et punkt.`); return;
    case 'høyder': for (const x of [v].flat()) if (!erTall(x) || x <= 0) feil(`${her} må være høyden over bunnen i centimeter, eller flere slike tall.`); return;
    case 'tilstand': if (typeof v !== 'object' || Array.isArray(v)) feil(`${her} må være et sett med innstillinger.`); for (const [k, x] of Object.entries(v as object)) if (typeof x === 'number' && !Number.isFinite(x)) feil(`Innstillingen «${k}» må være et tall.`); return;
    case 'reagens': sjekkReagens(v); return;
    case 'reagenser': if (!Array.isArray(v)) feil(`${her} må være en liste med stoffer.`); for (const r of v as unknown[]) sjekkReagens(r); return;
    case 'cond': sjekkCond(v); return;
    case 'pol': case 'arm': case 'med': case 'hvor': case 'pipettype': if (!VALG[slag]!.includes(v as string)) feil(`${her} må være ${VALG[slag]!.map((x) => `«${x}»`).join(' eller ')}.`); return;
    case 'noe': if (typeof v === 'number' && !Number.isFinite(v)) feil(`${her} må være et tall.`);
  }
}

function sjekkReagens(v: unknown): void {
  if (!v || typeof v !== 'object') feil('Oppgi stoffet og mengden.');
  const r = v as Record<string, unknown>;
  if (typeof r.sub !== 'string' || !r.sub) feil('Oppgi hvilket stoff du vil bruke.');
  if (r.form !== undefined && r.form !== null && typeof r.form !== 'string') feil('Formen på stoffet må være tekst, for eksempel «pulver» eller «biter».');
  const navn = substance.get(r.sub as string)?.navn ?? (r.sub as string);
  const mengder = ['g', 'mL', 'mol', 'drops'].filter((k) => r[k] !== undefined && r[k] !== null);
  if (!mengder.length) feil(`Oppgi hvor mye ${navn} du vil bruke, for eksempel i gram eller milliliter.`);
  for (const k of mengder) if (!erTall(r[k]) || (r[k] as number) < 0) feil(`Mengden ${navn} må være et tall som ikke er negativt.`);
  if (mengder.every((k) => r[k] === 0)) feil(`Mengden ${navn} må være større enn 0.`);
  if (r.M !== undefined && (!erTall(r.M) || (r.M as number) < 0)) feil(`Konsentrasjonen av ${navn} må være et tall som ikke er negativt.`);
  if (r.pst !== undefined && (!erTall(r.pst) || (r.pst as number) < 0 || (r.pst as number) > 100)) feil(`Masseprosenten av ${navn} må være mellom 0 og 100.`);
  if (r.T !== undefined && (!erTall(r.T) || (r.T as number) < -200 || (r.T as number) > 1500)) feil(`Temperaturen på ${navn} må være mellom −200 og 1500 °C.`);
}

const COND: { [K in Cond['t']]: Record<string, 'tekst' | 'tall' | 'op' | 'tall?' | 'tekst?' | 'av' | 'noe'> } = {
  tid: { s: 'tall' }, temp: { obj: 'tekst', op: 'op', C: 'tall' }, pH: { obj: 'tekst', op: 'op', v: 'tall' }, kons: { obj: 'tekst', ref: 'tekst', op: 'op', v: 'tall' }, mol: { obj: 'tekst', ref: 'tekst', op: 'op', v: 'tall' }, volum: { obj: 'tekst', op: 'op', mL: 'tall' },
  farge: { obj: 'tekst', metningMin: 'tall?', metningMax: 'tall?', lyshetMax: 'tall?', lyshetMin: 'tall?' }, hendelse: { id: 'tekst', obj: 'tekst?' }, fast: { obj: 'tekst', sub: 'tekst', minG: 'tall?' }, maler: { obj: 'tekst', min: 'tall?', max: 'tall?' },
  plassert: { obj: 'tekst', i: 'tekst', slot: 'tekst?' }, koblet: { form: 'tekst', ting: 'noe' }, kryss: { obj: 'tekst' }, finnes: { type: 'tekst', antall: 'tall?' }, tilstand: { obj: 'tekst', felt: 'tekst', min: 'tall?', max: 'tall?' }, og: { av: 'av' }, eller: { av: 'av' }, ikke: { av: 'noe' },
};
export function sjekkCond(c: unknown): void {
  if (!c || typeof c !== 'object') feil('Betingelsen er tom.');
  const x = c as Record<string, unknown>, krav = COND[x.t as Cond['t']];
  if (!krav) feil(typeof x.t === 'string' ? `Ukjent betingelse: «${x.t}».` : 'Det står ikke hva det skal ventes på.');
  for (const k in krav) {
    const s = krav[k], v = x[k];
    if (s.endsWith('?')) { if (v === undefined) continue; if (s === 'tall?' ? typeof v !== 'number' || Number.isNaN(v) : typeof v !== 'string') feil(`«${k}» i betingelsen «${String(x.t)}» er ikke gyldig.`); continue; }
    if (s === 'av') { if (!Array.isArray(v)) feil(`Betingelsen «${String(x.t)}» mangler en liste med betingelser.`); for (const y of v as unknown[]) sjekkCond(y); continue; }
    if (s === 'op' ? v !== '>' && v !== '<' : s === 'tall' ? !erTall(v) : typeof v !== 'string' || !v) feil(`«${k}» i betingelsen «${String(x.t)}» mangler eller er ikke gyldig.`);
  }
  if (x.t === 'ikke') sjekkCond(x.av);
  if (x.t === 'koblet' && !(['ring', 'over', 'i'].includes(x.form as string) && Array.isArray(x.ting) && x.ting.length > 1 && x.ting.every((y) => typeof y === 'string'))) feil('Betingelsen «koblet» må si hvilke ting som skal være koblet, og hvordan.');
  if (x.t === 'kryss' && typeof x.synlig !== 'boolean') feil('Betingelsen «kryss» må si om krysset skal være synlig eller ikke.');
  if (x.t === 'finnes' && !finnUtstyr(x.type as string)) feil(`Ukjent utstyr: ${String(x.type)}.`);
}
