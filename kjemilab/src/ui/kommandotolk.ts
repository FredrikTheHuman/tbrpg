/**
 * Tolker fri tekst til handlinger: «50 mL 0,1 M saltsyre i beger 1», «varm opp», «mål pH», «bland eddik og natron», «koble batteriet til elektrodene».
 * Uten DOM, så den kan testes i Node. Selve stoffnavnet og mengden tolkes av chem/parse.ts via KjemiTjeneste.
 */
import { oppskrift } from '../chem/ikke-i-skapet.ts';
import { navnFinnes, slaaOpp } from '../chem/oppslag.ts';
import { normaliser } from '../chem/search.ts';
import { kanBoyes, kanMerkes, kanPusses, kanSkylles, kanTorkes, metallnavn } from '../lab/grep.ts';
import type { Action, EquipmentDef, LabObject } from '../lab/types.ts';
import { stoffordet } from './sikker.ts';
import { alias, etter, finnAlle, finnObjekt, finnUtstyrITekst, iEksempel, iSetning, liten, stor, TALLORD, type TolkKontekst, type Utstyrstreff } from './finn.ts';
import * as lag from './kommandoplan.ts';
import { mengdeTekst } from './kontekst.ts';
import { lesSetning, type Omtale } from './setning.ts';
import { sagtLost, sagtMed, storeNok, tapt, tolkRamme } from './setningsramme.ts';
import { bokmaal, EGENSKAP, erFyll, klasse, NOE_AV } from './setningsord.ts';
import type { Tolkning } from './tjenester.ts';

export { finnObjekt, finnUtstyrITekst, type TolkKontekst } from './finn.ts';

export type Styring = 'pause' | 'start' | 'nullstill' | 'hjelp' | 'fortere' | 'saktere' | 'lys' | 'mørkt' | 'angre';
export type Kommando =
  | { slag: 'tilsett'; tolkning: Tolkning; /** Alle stoffene når setningen har flere enn ett. */ flere?: Tolkning[]; mal: LabObject | null; nyttMal?: { def: EquipmentDef; storrelse?: string }; malErValgt: boolean; /** Det som gjøres etterpå: «og rør». */ sa?: string; handlinger: Action[] }
  | { slag: 'utstyr'; def: EquipmentDef; storrelse?: string; antall: number; handlinger: Action[] }
  | { slag: 'handling'; tekst: string; /** Noe brukeren bør vite. */ merk?: string; handlinger: Action[] }
  | { slag: 'velg'; objekt: LabObject; /** Svar på et spørsmål: «pH i begerglasset er 4,2». */ svar?: string; handlinger: Action[] }
  | { slag: 'apne'; panel: 'kjemikalier' | 'utstyr' | 'handbok' | 'oppslag' | 'journal'; data?: unknown; tekst: string; handlinger: [] }
  | { slag: 'styring'; hva: Styring; handlinger: Action[] }
  | { slag: 'ukjent'; feil: string; /** Stoffer som kan ha vært ment. */ mente?: string[]; /** Ordene forslagene skal stå i stedet for. Tomt: hele setningen. */ bytt?: string; handlinger: [] };

/** Del av teksten som er skrevet halvferdig, og hva slags forslag som passer der. */
export interface Halvferdig { fra: number; tekst: string; venter: 'stoff' | 'objekt' | 'alt'; verb: string }

const PREP = /\s(?:oppi|opp i|ned i|nedi|over i|over på|oppå|inn i|i|til|på|under|over|ved)\s+/gi;
const MENGDE = /^(?:(?:ca\.?|omtrent|en|ett|et|to|tre|fire|fem|noen|litt|[\d.,\/\u202f]+)\s*)?(?:(?:mL|ml|cL|cl|dL|dl|L|l|liter|milliliter|desiliter|µL|g|mg|kg|gram|milligram|mol|mmol|M|mM|mol\/L|mol\/l|molar|%|stk|biter?|strimler?|dråper?|draper?|spiker|spatelspisser?|skjeer?|teskjeer?|ts|ss|cm|°C|grader)(?=\s|$)\s*)?/i;

type Verb = 'tilsett' | 'pipetter' | 'hell' | 'titrer' | 'taframm' | 'rør' | 'bland' | 'rist' | 'fjern' | 'tøm' | 'tenn' | 'slukk' | 'les-av' | 'mål' | 'vei' | 'velg' | 'plasser' | 'løsne' | 'varm' | 'kjøl' | 'løs' | 'fyll' | 'fortynn' | 'filtrer' | 'koble' | 'koble-fra' | 'på' | 'av' | 'åpne' | 'lukk' | 'test' | 'still' | 'dekanter' | 'tipp' | 'null' | 'vent' | 'forsøk' | 'nøytraliser' | 'puss' | 'tørk' | 'gni' | 'fukt' | 'luft' | 'merk' | 'bøy' | 'løft';
const s = '(?:\\s+|$)';
const V = (re: string): RegExp => new RegExp(`^(?:${re})${s}`, 'i');
const VERB: [RegExp, Verb][] = [
  [V('koble? (?:i )?fra|kople? fra|trekk ut|disconnect'), 'koble-fra'], [V('koble? sammen|koble? til|koble?|kople?|sett ledning(?:er)?|connect'), 'koble'],
  [V('slå på|skru på|sett på|start|turn on|switch on'), 'på'], [V('slå av|skru av|stopp|steng av|turn off|switch off'), 'av'], [V('åpne?|open'), 'åpne'], [V('lukke?|steng|close'), 'lukk'],
  [V('varme? opp|varme?|hett opp|kok(?:e)? opp|kok(?:e)?(?: bort| inn)?|damp(?:e)? (?:inn|bort)|inndamp|heat up|heat|boil'), 'varm'], [V('avkjøle?|kjøle? ned|kjøle? av|kjøle?|cool down|cool|chill'), 'kjøl'],
  [V('løse? opp|løse?|oppløse?|dissolve'), 'løs'], [V('fyll(?:e)? opp|fyll(?:e)? på|fyll(?:e)?|fill'), 'fyll'], [V('fortynne?|tynn ut|spe(?: ut)?|dilute'), 'fortynn'], [V('filtrere?r?|filter|sil'), 'filtrer'], [V('dekanter(?:e)?'), 'dekanter'],
  [V('tilsett(?:e)?(?: mer| litt mer)?|ha oppi|ha i|ha|drypp(?:e)?|hell oppi|legge? i|legge?|slipp(?:e)? oppi|slipp(?:e)?|putte?|kast|mål opp|vei opp|vei inn|vei ut|vei av|dryss(?:e)?|strø|add'), 'tilsett'],
  [V('pipettér|pipettere?'), 'pipetter'], [V('hell over|helle?|overføre?|tøm over|pour|transfer'), 'hell'], [V('titrér|titrere?|titrate'), 'titrer'],
  [V('ta fr[ae]m|sette? fr[ae]m|hente?|finne? fr[ae]m|gi meg|ny|nytt|få|jeg trenger|trenger|get|take'), 'taframm'],
  [V('rør om i|røre?(?: (?:litt|godt|forsiktig|rolig|sakte|raskt|skikkelig|rundt|om))*|stir'), 'rør'], [V('bland(?:e)? sammen|bland(?:e)?|mikse?|mix|combine'), 'bland'], [V('riste?|vend|sving|shake|swirl'), 'rist'],
  [V('fjerne?|rydd bort|ryd vekk|rydd vekk|rydde?|slette?|ta bort|ta vekk|sett bort|kast ut|remove|delete'), 'fjern'],
  [V('pusse?(?: blankt?)?|skrape?|slipe?'), 'puss'], [V('tørke?(?: av)?'), 'tørk'], [V('gni(?: på)?'), 'gni'], [V('fukte?'), 'fukt'], [V('lufte?(?: ut)?'), 'luft'], [V('bøye?'), 'bøy'], [V('løfte?(?: opp)?'), 'løft'],
  [V('merke?(?: av)?|(?:sett|tegn|lag) (?:en |ei )?(?:tusj)?strek|del(?=\\s+(?:avstanden|strekene))|tegn(?:e)?(?=\\s+(?:en |ei )?(?:startlinj|ring))'), 'merk'],
  [V('tøm og vask|tøm og skyll|tøm(?:me)?|vaske?(?: opp)?|skylle?|hell ut|hell bort|hell vekk|slå ut|empty|rinse|clean'), 'tøm'], [V('tenne? på|tenne?|antenne?|brenne?(?: opp)?|sett fyr på|fyr opp|light|ignite|burn'), 'tenn'], [V('slukke?|slokke?|blås ut|kvel|extinguish'), 'slukk'],
  [V('les av|noter(?:e)?|loggfør|før i journalen'), 'les-av'], [V('måle?|sjekke?|finn|measure|check'), 'mål'], [V('veie?|weigh'), 'vei'], [V('velge?|vise?(?: meg)?|se på|gå til|select|show'), 'velg'],
  [V('dyppe?|stikk|test(?:e)?|prøve?|holde?'), 'test'], [V('still(?:e)?(?: inn)?|juster(?:e)?|øke?|skru opp|skru ned|senke?|senk|sett opp|sett ned|set'), 'still'],
  [V('sette?|plasser(?:e)?|flytte?|heng(?:e)?|heis|stille|put|place|move'), 'plasser'], [V('ta ned|løsne?|ta av|ta ut|ta opp'), 'løsne'], [V('tippe?|velte?'), 'tipp'], [V('nullstill|tarer?|tara|kalibrer|zero'), 'null'], [V('vente?|wait'), 'vent'],
  [V('gjør forsøke?t?(?: med)?|vis forsøke?t?(?: med)?|forsøk(?:et)?(?: med)?|eksperiment(?:et)?(?: med)?|åpne forsøke?t?'), 'forsøk'], [V('nøytraliser(?:e)?|neutralize'), 'nøytraliser'], [V('ta'), 'tilsett'],
];
/** Verb som peker på noe som alt står på benken. */
const PAA_TING = new Set<Verb | ''>(['rør', 'rist', 'fjern', 'tenn', 'slukk', 'les-av', 'løsne', 'velg', 'plasser', 'hell', 'pipetter', 'tøm', 'varm', 'kjøl', 'mål', 'vei', 'filtrer', 'dekanter', 'koble', 'koble-fra', 'på', 'av', 'åpne', 'lukk', 'still', 'test', 'tipp', 'null', 'titrer', 'fyll', 'fortynn', 'nøytraliser', 'puss', 'tørk', 'gni', 'fukt', 'luft', 'merk', 'bøy', 'løft']);

const STYRING: [RegExp, Styring][] = [
  [/^(?:pause|stopp(?: tiden)?|frys|stop|stans|vent litt)$/i, 'pause'], [/^(?:start(?: tiden)?|fortsett|spill(?: av)?|play|resume|kjør)$/i, 'start'],
  [/^(?:rydd(?: opp)?(?: (?:på )?(?:benken|bordet|alt))?|nullstill(?: alt| benken)?|tøm benken|(?:fjern|slett|ta bort|ta vekk) alt(?: på benken)?|start på nytt|begynn på nytt|ny benk|clear|reset|vask benken)$/i, 'nullstill'],
  [/^(?:hjelp(?: meg)?|help|\?|hva kan jeg (?:gjøre|skrive)(?: her)?|hvordan (?:virker|fungerer|bruker jeg) (?:dette|det|appen)|kommandoer)$/i, 'hjelp'],
  [/^(?:fortere|raskere|spol(?: fram)?|faster|skru opp farten|øk farten)$/i, 'fortere'], [/^(?:saktere|sakte(?: film)?|slower|senk farten)$/i, 'saktere'],
  [/^(?:mørkt?|mørke|mørklegg(?: rommet)?|(?:slå|skru) av lyset|natt|lights off|dark)$/i, 'mørkt'], [/^(?:(?:slå|skru) på lyset|dagslys|dag|lights on)$/i, 'lys'], [/^(?:angre|undo|gjør om|ctrl\+?z|(?:(?:kan du |vil du )?(?:angre|ta bort|ta vekk|fjern|slett|gå tilbake|ta tilbake)(?: på)? (?:det siste|det forrige|det jeg (?:nettopp )?gjorde|siste|forrige)(?: (?:steget|grepet|jeg gjorde|jeg la i|vi gjorde))?))$/i, 'angre'],
];
const PANEL: [RegExp, Extract<Kommando, { slag: 'apne' }>['panel'], unknown, string][] = [
  [/^(?:periodesystem(?:et)?|grunnstoff(?:er|ene)?|periodic table)$/i, 'oppslag', 'periode', 'periodesystemet'], [/^(?:løselighet(?:s(?:tabell(?:en)?|produkt))?|hva er løselig|fellingstabell(?:en)?)$/i, 'oppslag', 'losing', 'løselighetstabellen'],
  [/^(?:spenningsrekk[ae]n?|standardpotensial(?:er)?|e0)$/i, 'oppslag', 'spenning', 'spenningsrekka'], [/^(?:indikator(?:er|ene|tabell(?:en)?)|omslagsområder?)$/i, 'oppslag', 'indikator', 'indikatorene'],
  [/^(?:syrer og baser|syrekonstanter?|pka|pks|ka|kb)$/i, 'oppslag', 'syre', 'syrer og baser'], [/^(?:regn(?:e?hjelp|ut)?|regn ut|kalkulator|beregn(?:e|ing(?:er)?)?|molberegning(?:er)?)$/i, 'oppslag', 'regn', 'regnehjelpen'],
  [/^(?:balanser(?:e|ing)?(?: (?:en )?(?:lig|lik)ning(?:er)?)?|(?:lig|lik)ning(?:er)?)$/i, 'oppslag', 'ligning', 'balanseringen'], [/^(?:oppslag|tabeller)$/i, 'oppslag', undefined, 'oppslag'],
  [/^(?:journal(?:en)?|logg(?:en)?|notater|målinger|resultater)$/i, 'journal', undefined, 'journalen'], [/^(?:(?:vis |tegn |lag )?(?:en )?(?:graf(?:en)?|kurve|diagram)|titrerkurve|plott?)$/i, 'journal', 'graf', 'grafen'],
  [/^(?:håndbok(?:a|en)?|forsøk(?:ene)?|eksperiment(?:er|ene)?|vis forsøk(?:ene)?|øvelser|experiments)$/i, 'handbok', undefined, 'håndboka'], [/^(?:kjemikalie(?:r|ne|skap(?:et)?)|stoffer|stoff)$/i, 'kjemikalier', undefined, 'kjemikaliene'], [/^(?:utstyr(?:et|sskap(?:et)?)?|glassutstyr|equipment)$/i, 'utstyr', undefined, 'utstyret'],
];
const HOFLIG = /^(?:(?:kan|vil|skal|må|bør) (?:du|jeg|vi)(?: (?:vær så snill å|gjerne|få|prøve å|bare))?|jeg (?:vil gjerne|vil|skal|ønsker å|har lyst til å|må)(?: ha)?|vær så snill(?: å)?|vennligst|please|nå (?:skal|vil) (?:jeg|vi)|la oss|la meg|prøv å|forsøk å|deretter|etterpå|først|så|og så|og|gjerne|bare|can you|i want to|å)\s+/i;

/** Start på en ny ordre midt i setningen: «ta fram et beger og hell i 100 mL vann». */
const NY_ORDRE = /^(?:så |deretter |etterpå )?(?:ta fram|ta frem|ta ut|hent|hell|ha |tilsett|rør|varm|sett|mål|kok|tenn|slukk|fyll|rist|bland|løs|filtrer|titrer|koble|vei|fjern|tøm|legg|slipp|dypp|test|kjøl|avkjøl|vent|pipett|plasser|slå|skru|åpne|lukk|drypp|vis|puss|skrap|tørk|gni|skyll|fukt|luft|merk|bøy|løft|heat|stir|pour|add|turn|light)/i;
function del(t: string): string[] {
  const ut: string[] = []; let start = 0;
  for (const m of t.matchAll(/(?:\s*[;→]\s*|\s*(?<!(?<![\p{L}])(?:mr|dr|ca|nr|st|kons|evt|min|maks))\.\s+(?=\p{L})|,?\s+(?:og så|og deretter|and then|then|og|så|and)\s+|,\s+)/giu)) if (m.index > start && NY_ORDRE.test(t.slice(m.index + m[0].length)) && !/(?:tøm|vask|skyll|kom)$/i.test(t.slice(start, m.index))) { ut.push(t.slice(start, m.index)); start = m.index + m[0].length; }
  ut.push(t.slice(start));
  return ut.map((x) => x.trim()).filter(Boolean);
}
/** Kortform til oppsummering når én setning blir flere handlinger. */
export function oppsummer(c: Kommando, k: TolkKontekst): string {
  if (c.slag === 'utstyr') return `Ta fram ${c.antall > 1 ? `${c.antall} ` : ''}${liten(c.def.navn)}`;
  if (c.slag === 'handling') return c.tekst;
  if (c.slag === 'velg') return `Velg ${iSetning(c.objekt, k)}`;
  if (c.slag === 'tilsett') { const n = (c.flere ?? [c.tolkning]).map((t) => t.stoff?.navn ?? '').join(' og '); return c.mal || c.nyttMal ? `Ha ${n} i ${c.mal ? iSetning(c.mal, k) : c.nyttMal!.def.bestemt ?? 'glasset'}` : `Ta fram ${n}`; }
  return '';
}

/** «lag en strømkrets med batteri og lampe» og «få en lampe til å lyse» er begge å koble de to sammen. */
const krets = (t: string): string => {
  const ting = '(?:en |ei |et )?(batteri(?:et)?|lyspære[an]?|lampe[an]?|lysdiode[n]?|motor(?:en)?|summer(?:en)?)', a = new RegExp(`^(?:lag|bygg|sett opp|koble opp|lage?)\\s+(?:en |ei |et )?(?:enkel |lukket )?(?:strøm|elektrisk )?krets\\s+(?:med|av)\\s+${ting}\\s+og\\s+${ting}$`, 'i').exec(t.trim());
  if (a) return `koble ${/^bat/i.test(a[2]) ? `${a[2]} til ${a[1]}` : `${a[1]} til ${a[2]}`}`;
  const b = /^få\s+(?:en |ei |et )?(lyspære[an]?|lampe[an]?|lysdiode[n]?)\s+til\s+å\s+(?:lyse|tenne|virke)$/i.exec(t.trim()); return b ? `koble batteri til ${b[1]}` : t;
};
/**
 * Mønstrene her tolker korte, vanlige setninger. Svaret gjelder bare når alt i setningen er kommet med (`tapt`); ellers leses hele setningen
 * i lag av setning.ts og setningsramme.ts.
 */
export function tolkKommando(sagt: string, k: TolkKontekst): Kommando {
  const c = lesKommando(sagt, k), o = c.slag === 'ukjent' ? oppskrift(sagt) : undefined;
  // «En bøtte regnvann» er mer enn benken tåler, og da foreslås en mengde som går
  if (c.slag === 'tilsett' && !c.flere && /^Så mye får ikke plass/.test(c.tolkning.feil ?? '') && c.tolkning.stoff) {
    const s = c.tolkning.stoff, V = `500 ${s.fase === 's' && !c.tolkning.losning ? 'g' : 'mL'}`, m = lesSetning(sagt, k).del.find((x) => x.oppslag?.stoff === s)?.mengde;
    return ukjent(c.tolkning.feil!, [m && sagt.includes(m) ? sagt.trim().replace(m, V) : `${V} ${s.navn.replace(/ \(.*\)$/, '')}`], '');
  }
  if (c.slag === 'ukjent' && o) return { ...c, feil: c.feil.includes(o) ? c.feil : `${c.feil} Skriv for eksempel «${o}».`, mente: [o], bytt: '' };
  return c;
}
/** Laben sier nei til å smake, lukte og ta på, uansett hva det gjelder. */
const VETT: [RegExp, string][] = [
  [/(?<!\p{L})(?:drikke?|drikkes|spise?|spises|smake?(?: på)?|svelge?|slikke?(?: på)?|drikkelig|spiselig|drikkbart?)(?!\p{L})/iu, 'Smak, drikk eller spis aldri noe i en lab, heller ikke det som er mat hjemme.'],
  [/(?<!\p{L})(?:lukte?(?: på)?|snuse?(?: på| inn)?|puste inn)(?!\p{L})/iu, 'Hold ikke nesa rett over glasset. Vift litt av dampen mot deg med hånda, og bruk avtrekk når gassen er giftig.'],
  [/(?<!\p{L})(?:ta(?: borti)? (?:på |i )?(?:det |den |dette )?med (?:hendene|hånda|fingrene)|ta på (?:det|den|dette|syra|syren|lut\S*))(?!\p{L})/iu, 'Ta ikke på stoffene med bare hender. Bruk spatel, pinsett eller tang, og hansker når stoffet etser.'],
];
const SPOR_OM_LOV = /^(?:(?:kan|får|tør|bør|må|skal)\s+(?:jeg|man|vi|du|en|eleven[ea]?)|(?:er|går)\s+(?:det|dette|den|vannet|løsningen)|er\s+\S+\s+(?=(?:drikk|spis)))(?!\p{L})/iu, BARE_SMAKE = /^(?:drikk|spis|smak|svelg|slikk|lukt|snus)(?!\p{L})/iu;
function lesKommando(sagt: string, k: TolkKontekst): Kommando {
  const rett = sagt.trim(), vett = (SPOR_OM_LOV.test(rett) && !/\d/.test(rett) || BARE_SMAKE.test(rett)) && VETT.find(([re]) => re.test(rett)); if (vett) return ukjent(vett[1]);
  // «Hvor er natronet, jeg vil ha 2 gram» er en ordre med et spørsmål foran
  const tekst = krets(bokmaal(sagt)).replace(/^\s*hvor\s+(?:er|har dere|har du|finner (?:jeg|vi)|står|ligger)\s+(?=.*(?<!\p{L})(?:vil ha|trenger|skal ha|skal bruke|må ha|gi meg)(?!\p{L}))/iu, 'finn ');
  if (/^(?:brenn|tenn|hold)\s+(?:på\s+)?(?:et |litt )?(?:magnesium(?:bånd(?:et)?|et)?|Mg)\s+(?:(?:inn )?i (?:flammen|(?:gass|bunsen)?brenneren)|(?:med|over) (?:en |ei )?(?:gass|bunsen)?brenner(?:en)?)$/i.test(tekst.trim())) return lag.bandIFlammen(k);
  const c = tolkMonster(tekst, k); if (c.slag === 'styring' || c.slag === 'apne' || !/[\p{L}]{2}/u.test(tekst)) return c;
  const S = lesSetning(tekst, k), mangler = tapt(S, c, k); if (c.slag !== 'ukjent' && !mangler.length) return storeNok(c, k, S);
  // Et spørsmål er ikke en ordre
  const sporsmaal = /^(?:hva|hvor|hvorfor|hvordan|hvilke[nt]?|når|hvem)(?![\wæøå])(?!.*(?:hvis|når|om) | skjer med )/i.test(tekst.trim()) && !(/^hvordan\s+(?:lager|lage|blander)/i.test(tekst.trim()) && S.del.filter((x) => x.slag === 'stoff').length > 1); if (sporsmaal && c.slag === 'velg' && mangler.filter((x) => x.slag === 'stoff' && x.oppslag?.slag === 'sikkert').length < 2) return sagtMed(c, sagMangler(mangler.filter((x) => /^(?:ukjent|stoff|ting)$/.test(x.slag) && !/^(?:varmt?|kaldt?|surt?|basisk|tungt?)$/i.test(x.tekst))));
  const r = tolkRamme(S, k, tolkMonster), savnet = S.del.some((x) => x.slag === 'stoff' && x.oppslag?.beskjed);
  // «Amperemeter i kretsen» må forklares av den som kjenner ordet
  const igjen = r && r.slag !== 'ukjent' ? tapt(S, r, k) : [];
  if (r && r.slag !== 'ukjent' && !(c.slag === 'ukjent' && (sporsmaal || igjen.some((x) => x.slag === 'kjent')))) return storeNok(sagtMed(r, sagMangler(igjen)), k, S);
  if (c.slag === 'tilsett' && (c.flere ?? [c.tolkning]).some((x) => !x.reagens)) return c;
  if (c.slag !== 'ukjent') return r?.slag === 'ukjent' ? r : storeNok(sagtMed(c, sagMangler(mangler)), k, S);
  // Begge spør: den som sier hva ordet betyr eller har noe å velge blant, er til mest hjelp
  return r?.slag === 'ukjent' && !sporsmaal && (savnet || (!c.mente || r.mente) && /[«]/.test(r.feil) && S.del.some((x) => x.slag === 'stoff' || x.slag === 'ukjent')) ? r : c;
}
const sagMangler = (alle: Omtale[]): string => { const l = alle.filter((x) => x.slag !== 'løst'), lost = alle.filter((x) => x.slag === 'løst').map(sagtLost), n = l.filter((x) => x.slag !== 'prep').map((x) => `«${x.tekst}»`); return [...lost, ...(n.length ? [`Skjønte ikke ${n.join(' og ')}, så det er ikke gjort noe med det.`] : [])].join(' '); };

/** «Hell ut alt og begynn på nytt»: når alt skal bort og det siste er å begynne på nytt, er det benken som skal ryddes. */
const alleBort = (t: string): boolean => { const l = t.split(/\s*[,.]\s*(?:og\s+)?|\s+og\s+(?:så\s+)?/i).filter(Boolean), ny = STYRING.find(([, h]) => h === 'nullstill')![0]; return l.length > 1 && ny.test(l.at(-1)!) && l.slice(0, -1).every((x) => ny.test(x) || /^(?:hell|tøm|kast|vask|rydd|fjern|skyll|ta|slå)(?:\s+(?:ut|bort|vekk|opp|av))?\s+(?:alt|alle|alt sammen|glassene|begrene|dette|det)(?:\s+\S+)?$/i.test(x)); };

function tolkMonster(tekst: string, k: TolkKontekst): Kommando {
  let t = tekst.trim().replace(/[!?.]+$/, (m) => (m.includes('?') && m.length === tekst.trim().length ? m : '')).replace(/\s+/g, ' ');
  if (alleBort(t)) t = 'nullstill';
  if (!t) return ukjent('Skriv hva du vil gjøre, for eksempel «50 mL 0,1 M saltsyre» eller «250 mL beger».');
  // «2 dråper fenolftalein i alle brønnene»
  const alle = /^(.+?)\s+(i|på|oppi)\s+(?:alle(?:\s+(?:de|dem))?|hver(?:\s+av)?|samtlige)\s*(?:brønne?ne?|brønner|hull(?:ene)?|glass(?:ene)?|rør(?:ene)?|reagensrør(?:ene)?|beger(?:e|ne|glassene)?|begre|kolbe(?:r|ne|ene)?)$/i.exec(t);
  if (alle) {
    const ord = t.slice(alle[0].lastIndexOf(' ') + 1), type = /^br|^hull/i.test(ord) ? 'dryppbronn' : /^r/i.test(ord) ? 'reagensror' : /^be/i.test(ord) ? 'begerglass' : /^k/i.test(ord) ? 'erlenmeyerkolbe' : null, mal = k.objekter.filter((o) => o.mix && (type ? o.type === type : !/flaske|trakt|dryppbronn/.test(o.type)));
    if (!mal.length) return ukjent(`Det står ingen ${ord.replace(/ene$/, '')} på benken. Ta fram noen først, for eksempel med «3 reagensrør» eller «dryppebrett».`);
    const c = mal.map((o) => tolkEn(alle[1], { ...k, valgt: o, sist: o, objekter: k.objekter }));
    if (c[0].slag === 'ukjent') return c[0];
    if (c.every((x, i) => x.slag === 'tilsett' && x.mal === mal[i] && x.handlinger.length > 0)) return { slag: 'handling', tekst: `${alle[1].trim()} i ${mal.length === 1 ? iSetning(mal[0], k) : `${mal.length} ${type === 'dryppbronn' ? 'brønner' : type === 'reagensror' ? 'rør' : 'glass'}`}`, handlinger: c.flatMap((x) => x.handlinger) };
  }
  const deler = del(t);
  if (deler.length < 2) return tolkEn(t, k);
  // «ta 2 g natron og hell i begeret» er én ordre
  if (deler.length === 2) { const m = /^(?:hell|ha|slipp|legg|drypp|tilsett|put)(?: (?:det|den|dem|alt))?\s+((?:oppi|i|ned i|nedi|over i|på)\s+.+)$/i.exec(deler[1]), u = m && !finnUtstyrITekst(deler[0].replace(VERB.find(([re]) => re.test(deler[0]))?.[0] ?? /^$/, '')); if (m && u) { const c = tolkEn(`${deler[0]} ${m[1]}`, k); if (c.slag !== 'ukjent') return c; } }
  let kn = k; const H: Action[] = [], T: string[] = []; let merk = '', siste: Kommando | null = null;
  const maalene = deler.map((x) => { const m = NOE_AV.test(x) && /\s(?:opp|ned|over)?\s?i\s+(\S.*)$/i.exec(x), o = m ? finnObjekt(m[1], k) : null; return o?.mix ? o.id : ''; });
  for (const [i, d] of deler.entries()) {
    const c = tolkEn(d, { ...kn, opptatt: new Set(maalene.slice(i + 1).filter(Boolean)) });
    if (c.slag === 'ukjent') { const hele = tolkEn(t, k); return hele.slag === 'ukjent' ? { ...c, feil: i ? `${c.feil} (Gjelder «${d}».)` : c.feil } : hele; }
    if (c.slag === 'styring' || c.slag === 'apne') return ukjent(i ? `Skriv «${d}» for seg selv, etter at resten er gjort.` : `Skriv «${d}» for seg selv først, og så resten.`);
    const h = c.handlinger.length ? c.handlinger : c.slag === 'tilsett' ? lag.flasker(c.flere ?? [c.tolkning], kn) : [];
    H.push(...h); T.push(oppsummer(c, kn)); if (c.slag === 'handling' && c.merk) merk = c.merk; siste = c;
    kn = etter(kn, h);
    // «varm vannet i kolben og ha i salt»: saltet skal i det glasset setningen alt handler om
    const g = [...h].reverse().flatMap((a) => ('til' in a && typeof a.til === 'string' ? [a.til] : 'id' in a ? ['i' in a ? a.i : a.id, a.id] : [])).map((id) => kn.objekter.find((o) => o.id === id)).find((o) => o?.mix && !/flaske/.test(o.type)); if (g) kn = { ...kn, valgt: g, sist: g };
  }
  if (!H.length) return siste!;
  return { slag: 'handling', tekst: T.map((x, i) => (i ? x.charAt(0).toLowerCase() + x.slice(1) : x)).join(', ').replace(/, ([^,]*)$/, ' og $1'), ...(merk ? { merk } : {}), handlinger: H };
}
const ukjent = lag.ukjent;

function tolkEn(tekst: string, k: TolkKontekst): Kommando {
  let inn = tekst;
  for (let i = 0; i < 4; i++) { const m = HOFLIG.exec(inn); if (!m || m[0].length >= inn.length) break; inn = inn.slice(m[0].length); }
  inn = inn.replace(/(\d+(?:[.,]\d+)?)\s*(?:graders?|°C|°)\s+(varmt\s+|kaldt\s+)?([\p{L}]+)/iu, (_h, C, _v, x) => (/^(?:i|på|til|og|c)$/i.test(x) ? _h : `${x} ${C} °C`)).replace(/^(?:et|ett|1) glass (?:med )?(?=(?:varmt |kaldt )?(?:vann|melk|cola|eddik|saft|juice))/i, 'et beger med 200 mL ')
    .replace(/^(?:knuse?|smuldre?|male?|pulveriser(?:e)?|crush|grind)\s+(?:en bit |litt |noe )?([\p{L}() ]+?)(?=\s+(?:i|oppi|med)\s|$)/iu, (h, x) => (k.kjemi.tolk(x).stoff && !finnObjekt(x, k) ? `${x} pulver` : h)).replace(/kobbermynt(?:er|en|ene)?(?![\p{L}])/iu, 'kobberbit').replace(/^blås\s+(?:luft |pusten )?(?:gjennom et sugerør )?(?:i|ned i|oppi)\s+/i, '100 mL karbondioksid i ')
    .replace(/^test tubes?\b/i, (m) => (m.endsWith('s') ? '3 reagensrør' : 'reagensrør')).replace(/\s+(?:takk|please|nå|da|igjen|helt|forsiktig|sakte|godt)$/i, '');
  // Etter et uhell betyr «rydd opp» å feie skårene og tørke opp, ikke å fjerne alt som står der.
  if (/^(?:rydd(?: opp)?(?: etter uhellet)?|(?:fei|kost|tørk|sop)(?: opp)?(?: (?:skårene|sølet|glasset|glasskårene|vannet))?)$/i.test(inn) && k.objekter.some((o) => o.state.knust || o.state.sprukket || o.state.veltet)) return { slag: 'handling', tekst: 'Rydd opp etter uhellet', handlinger: [{ a: 'rydd-opp' }] };
  for (const [re, hva] of STYRING) if (re.test(inn)) return { slag: 'styring', hva, handlinger: [] };
  for (const [re, panel, data, navn] of PANEL) if (re.test(inn.replace(/^(?:vis|åpne|se)(?: meg)?(?: på)? /i, ''))) return { slag: 'apne', panel, data, tekst: `Åpne ${navn}`, handlinger: [] };
  const hvis = /^hva skjer(?: det)? (?:hvis|når|om)(?: jeg| vi| man| du)? (?:blander|har|heller|tar|kombinerer)\s+(.+)$/i.exec(inn); if (hvis) return tolkEn(`bland ${hvis[1]}`, k);
  const mm = /^(?:molar masse|molmasse|molekylmasse|formelmasse|hva veier (?:et|ett|1) mol|egenskaper|fakta(?: om)?|les om|fortell om|info(?:rmasjon)?(?: om)?)\s+(?:til |av |for |om )?(.+)$/i.exec(inn), mo = mm && k.kjemi.tolk(mm[1]).stoff; if (mo) return { slag: 'apne', panel: 'kjemikalier', data: mo.id, tekst: `Les om ${mo.navn}`, handlinger: [] };
  const sp = sporsmal(inn, k); if (sp) return sp;
  const ba = /^(?:lag |ta fram |sett |stikk |ha )?(?:(.+?) i )?(?:et )?(is|varmt vann|vann)bad(?:et)?$/i.exec(inn); if (ba && !k.objekter.some((o) => o.type === 'glasskar')) return lag.bad(/^is/i.test(ba[2]), ba[1] ?? '', k);
  const maks = /^(?:skru|sett|still|slå|vri)\s+(?:opp\s+)?(varmen|varmeplat\S*|plata|brenneren?)?\s*(?:på|til)\s+\S/i.exec(inn); if (maks && lag.FULLT.test(inn)) return lag.avPa(`${maks[1] ?? ''} fullt`, true, k)!;
  if (/^saltbro\S*\s+mellom/i.test(inn)) return lag.koble(inn, k);
  if (/^(?:ledning(?:er|en)?|krokodilleklemmer?|kabel|kabler|ledningen?e?)$/i.test(inn)) return ukjent('Ledninger henger klare. Skriv hva de skal mellom, for eksempel «koble batteriet til lyspæra».');
  if (/^(?:leder|er)\b.*\b(?:strøm|ledende)/i.test(inn)) return lag.maal('ledningsevne', k)!;
  if (/^(?:ta tida?|ta tiden|start klokka|start tida)$/i.test(inn)) return lag.maal('tid', k)!;
  const rg = /^(?:balanser(?:e|er)?|balance)\s+(.+)$/i.exec(inn); if (rg) return { slag: 'apne', panel: 'oppslag', data: 'ligning', tekst: 'Åpne balanseringen', handlinger: [] };
  if (/^(?:regn ut|beregn|finn konsentrasjon)/i.test(inn)) return { slag: 'apne', panel: 'oppslag', data: 'regn', tekst: 'Åpne regnehjelpen', handlinger: [] };
  if (/^elektrolys(?:e|er|ér)\w*\s+\S/i.test(inn)) { const f = finnForsok(`elektrolyse ${inn.replace(/^\S+\s+(?:av\s+)?/, '')}`, k) ?? finnForsok('elektrolyse', k); if (f) return f; }
  // «lag oksygen», «lag et batteri»: et forsøk som gjør nettopp det
  const lagX = /^(?:lage?|framstill(?:e)?|produser(?:e)?|make)\s+(.+)$/i.exec(inn); if (lagX && !/\d/.test(lagX[1]) && !/løsning/i.test(lagX[1])) { const f = finnForsok(lagX[1].replace(/^(?:(?:et|en) )?batteri$/i, 'sitronbatteri'), k); if (f) return f; }
  if (/^(?:knallgass|flis(?:e|en)?prøve|flamme(?:test|prøve|farge))/i.test(inn)) return lag.test(inn, k, inn)!;
  const helt = k.forsok?.find((f) => normaliser(f.tittel) === normaliser(inn) || normaliser(f.id) === normaliser(inn)); if (helt) return { slag: 'apne', panel: 'handbok', data: helt.id, tekst: `Åpne forsøket «${helt.tittel}»`, handlinger: [] };

  let verb: Verb | '' = '', rest = inn;
  for (const [re, v] of VERB) { const m = re.exec(inn); if (m) { verb = v; rest = inn.slice(m[0].length).trim(); break; } }
  if (!verb && /^(?:fra|av)\s/i.test(rest)) verb = 'hell';
  // Engelske bindeord bare når verbet er engelsk, for «in» og «to» betyr noe annet på norsk
  if (verb && /^(?:burn|connect|heat|boil|cool|chill|dissolve|fill|dilute|add|pour|transfer|titrate|get|take|stir|mix|combine|shake|swirl|remove|empty|rinse|light|ignite|measure|check|weigh|select|show|set|put|place|move|turn|switch)\b/i.test(inn)) rest = rest.replace(/\s(?:into|in|to|onto|on)\s/gi, ' i ').replace(/\swith\s/gi, ' med ').replace(/\sand\s/gi, ' og ').replace(/\sfrom\s/gi, ' fra ').replace(/\bthe\s/gi, '');

  const r = verb ? VERBHANDLING[verb]?.(rest, k, inn) : null;
  if (r) return r;
  return stoffEllerUtstyr(verb, rest, k, inn);
}

// ---------------------------------------------------------------- spørsmål

function sporsmal(t: string, k: TolkKontekst): Kommando | null {
  const m = /^(?:hva(?: er| skjer| har| blir| slags| står)?|hvor(?:for| mye| varmt| kaldt| surt| basisk| mange| tung| tungt)?|hvilke[nt]?|er (?:det|den|løsningen)|what(?:'s| is)?|how|why)\b\s*(.*)$/i.exec(t); if (!m) return null;
  const bak = /\s(?:i|til|på|av|with|in)\s+(.+)$/i.exec(` ${m[1]}`)?.[1] ?? '', o = (bak && finnObjekt(bak, k)) || lag.aktuelt(k, 'innhold');
  const hva = lag.storrelse(t), annet = bak && !finnObjekt(bak, k) ? k.kjemi.tolk(bak).stoff : undefined;
  if (/^hvilke[nt]? (?:stoffer|kjemikalier)\b/i.test(t)) return { slag: 'apne', panel: 'kjemikalier', tekst: 'Åpne kjemikaliene', handlinger: [] };
  if (/^hvilke[nt]? (?:utstyr|glass)/i.test(t)) return { slag: 'apne', panel: 'utstyr', tekst: 'Åpne utstyret', handlinger: [] };
  if (/farge/i.test(t) && k.kjemi.tolk(m[1].replace(/^.*(?:har|får|blir)\s+/i, '')).stoff?.klasse.includes('indikator')) return { slag: 'apne', panel: 'oppslag', data: 'indikator', tekst: 'Åpne indikatorene', handlinger: [] };
  // «Hvor mye er en spiseskje salt?» spør om målet, ikke om det som står på benken
  const maalet = /^hvor (?:mye|mange \p{L}+)\s+(?:(?:er|veier|blir)\s+(?:det i\s+)?|(?:salt|sukker) er det i\s+)?(.+)$/iu.exec(t)?.[1].replace(/\?$/, ''), r = maalet && !finnObjekt(maalet, k) && /^(?:en|et|ei|ett|\d|halv|to|tre)/i.test(maalet) ? k.kjemi.tolk(maalet) : undefined, bare = r && !r.stoff ? k.kjemi.tolk(`${maalet} vann`).reagens : undefined; // «hvor mye er en dl?»
  if (bare?.mL) return ukjent(`${stor(maalet!)} er omtrent ${mengdeTekst(bare)}.`, [`${mengdeTekst(bare)} vann`]);
  if (r?.reagens && r.stoff && /^hvor mange mol\b/i.test(t)) {
    const q = r.reagens, M = r.stoff.formula ? k.kjemi.molarMasse(r.stoff.formula) : null, g = q.g ?? (q.mL && !q.M && !q.pst && r.stoff.fase === 'l' && r.stoff.tetthet ? q.mL * r.stoff.tetthet : undefined), n = q.mL && q.M ? (q.mL / 1000) * q.M : g && M ? g / M : undefined;
    return ukjent(n ? `${stor(maalet!)} er omtrent ${String(+n.toPrecision(2)).replace('.', ',')} mol.` : `Skriv mengden i gram, for eksempel «hvor mange mol er 5 g ${r.stoff.navn}».`, [`${mengdeTekst(q)} ${r.stoff.navn}`]);
  }
  if (r?.reagens && r.stoff) return ukjent(`${stor(maalet!)} er omtrent ${mengdeTekst(r.reagens)}.`, [`${mengdeTekst(r.reagens)} ${r.stoff.navn}`]);
  if (hva === 'pH' && annet) return ukjent(`Det står ikke noe ${bak.toLowerCase()} på benken. Ta det fram og mål, for eksempel «50 mL ${bak}», så «mål pH».`);
  if (hva && /pH|temperatur|volum|masse/.test(hva)) {
    if (!o) return ukjent('Det er ikke noe i glassene ennå. Skriv for eksempel «50 mL 0,1 M saltsyre».');
    const a = k.innhold?.(o), n = iSetning(o, k), tall = (v: number, d: number) => v.toFixed(d).replace('.', ',').replace('-', '−');
    const svar = !a ? undefined : hva === 'pH' ? (a.pH == null ? `Det er ingen løsning å måle pH i ${n}.` : `pH i ${n} er ${tall(a.pH, 1)}.`) : hva === 'temperatur' ? `Temperaturen i ${n} er ${tall(a.T, 0)} °C.` : hva === 'volum' ? `Det er ${tall(a.mL, a.mL < 10 ? 1 : 0)} mL i ${n}.` : `Innholdet i ${n} veier ${tall(a.g, 1)} g.`;
    return { slag: 'velg', objekt: o, svar, handlinger: [] };
  }
  const emne = m[1].replace(/^(?:er|en|et|det|den)\s+/i, '').trim(), ting = emne && !/^(?:i|her|på|det|skjer|skjedde|gjøre|jeg)\b/i.test(emne) ? k.kjemi.tolk(emne).stoff : undefined;
  if (/^hva er/i.test(t) && ting && !finnObjekt(emne, k)) return { slag: 'apne', panel: 'kjemikalier', data: ting.id, tekst: `Les om ${ting.navn}`, handlinger: [] };
  if (/skjer|skjedde|hvorfor|\bi\b|her|dannet|farge|surt|basisk|innhold|oppi/i.test(t) && o) {
    const a = k.innhold?.(o), N = stor(iSetning(o, k)), tall = (v: number, d: number) => v.toFixed(d).replace('.', ',').replace('-', '−');
    return { slag: 'velg', objekt: o, svar: !a ? undefined : a.mL < 0.01 && a.g < 1e-3 ? `${N} er tomt.` : /hvorfor|skjer|skjedde|dannet/i.test(t) ? `Se under «Hva skjer?».` : `${N}: ${[a.mL > 0.01 ? `${tall(a.mL, a.mL < 10 ? 1 : 0)} mL` : `${tall(a.g, 1)} g`, `${tall(a.T, 0)} °C`, a.pH != null && a.mL > 0.01 ? `pH ${tall(a.pH, 1)}` : ''].filter(Boolean).join(', ')}.`, handlinger: [] };
  }
  const f = finnForsok(emne.replace(/\b(?:kan|skal|må|gjør|jeg|man|vi|du)\b/gi, ' ').replace(/titrerer|titrere/i, 'titrering').trim(), k); if (f) return f;
  return ukjent('Klikk på et glass for å se hva som er i det og hva som skjer. Skriv for eksempel «hva er i begeret» eller «hva er natron».');
}
/** Forsøket i håndboka som handler om det som er skrevet. */
function finnForsok(q: string, k: TolkKontekst): Kommando | null {
  const FYLL = /^(?:med|for|og|av|til|et|en|et|den|det|på|i|uten|hvordan|lage|lag|gjøre|gjør|vise|vis|forsøk|forsøket)$/, ord = normaliser(q.replace(/[-–]/g, ' ')).length >= 4 ? q.toLowerCase().split(/[\s,-]+/).filter((x) => x.length > 1 && !FYLL.test(x)).map(normaliser) : [];
  // «Selv», «kald» og «vitamin» sier ikke hvilket forsøk det gjelder
  if (ord.length === 1 && (erFyll(q.trim().toLowerCase()) || EGENSKAP.test(q.trim().toLowerCase()) || slaaOpp(q).forslag.length > 1)) return null;
  if (!ord.length || !k.forsok?.length || stoffordet(q).length < q.trim().length - 12 || /^\s*[\d.,]+\s*\p{L}/u.test(q)) return null; // «5 g lim» er ikke et forsøk
  let best: ForsokTreff | null = null;
  for (const f of k.forsok) {
    const n = normaliser(f.tittel), id = f.id.replace(/-/g, ''), idord = f.id.split('-'), i = (x: string) => (x.length > 5 ? n.includes(x) || id.includes(x) : [...f.tittel.split(/[\s,-]+/).map(normaliser), ...idord].some((y) => (x.length > 2 ? y.startsWith(x) : y === x))); // «la» er ikke «lag»
    // Hele ordet i navnet går foran et ord som bare begynner likt: «hydrogen» er ikke «hydrogenperoksid»
    const alle = ord.every((x) => idord.includes(x)) ? 4 + 1 / idord.length + (idord[0] === ord[0] ? 0.5 : 0) : ord.every(i) ? (n.startsWith(ord[0]) || id.startsWith(ord[0]) ? 3 : 2) : ord.length > 1 && ord.every((x) => (n + normaliser(f.tema)).includes(x)) ? 1 : 0;
    if (alle && (!best || alle > best.p)) best = { f, p: alle };
  }
  return best ? { slag: 'apne', panel: 'handbok', data: best.f.id, tekst: `Åpne forsøket «${best.f.tittel}»`, handlinger: [] } : null;
}
interface ForsokTreff { f: { id: string; tittel: string }; p: number }

// ---------------------------------------------------------------- mål: «i begeret»

interface Delt { mal: LabObject | null; nytt: Utstyrstreff | null; hva: string; bak: string }
/** Siste «i/til/på» der det som står bak, er noe på benken eller et glass vi kan ta fram. */
function delMal(rest: string, k: TolkKontekst): Delt {
  for (const m of [...` ${rest}`.matchAll(PREP)].reverse()) {
    const bak = rest.slice(m.index + m[0].length - 1), foran = rest.slice(0, Math.max(0, m.index - 1)).trim(), nytt = /^(?:et nytt|en ny|et tomt|en tom|et|en|ei|a|an|nytt|ny)\s/i.test(bak);
    const u = finnUtstyrITekst(bak), o = nytt && u && !/^(?:et|en) av\b/i.test(bak) ? null : finnObjekt(bak, k);
    if (o || u) return { mal: o, nytt: o ? null : u, hva: foran, bak };
  }
  return { mal: null, nytt: null, hva: rest, bak: '' };
}

// ---------------------------------------------------------------- hvert verb

type H = (rest: string, k: TolkKontekst, hele: string) => Kommando | null;
const enkel = (a: 'rør' | 'rist' | 'tøm' | 'fjern' | 'les-av' | 'løsne' | 'tipp', tekst: string, krev: (o: LabObject, k: TolkKontekst) => boolean, mangler: string): H => (rest, k) => {
  const q = rest.replace(/^(?:om )?(?:i|oppi|på|av|med)\s+/i, '').replace(/^(?:innholdet i|alt i)\s+/i, '');
  if (q) {
    const l = finnAlle(q, k);
    if (!l.length) return ukjent(ikkePaaBenken(q, k));
    // «fjern reagensrørene» gjelder alle
    const alle = a === 'fjern' || a === 'tøm' ? (/(?:ene|ane)$|^(?:alle|begge)\s/i.test(q) ? l : [l[0]]) : [l[0]];
    return { slag: 'handling', tekst: `${tekst} ${alle.length > 1 ? `${alle.length} ting` : iSetning(alle[0], k)}`, handlinger: alle.map((o) => ({ a, id: o.id }) as Action) };
  }
  const o = k.valgt && krev(k.valgt, k) ? k.valgt : a === 'fjern' || a === 'løsne' ? null : lag.aktuelt(k, 'glass', krev);
  return o ? { slag: 'handling', tekst: `${tekst} ${iSetning(o, k)}`, handlinger: [{ a, id: o.id } as Action] } : ukjent(mangler);
};
/** Forklarer at tingen ikke står framme, og hva man kan skrive. */
function ikkePaaBenken(q: string, k: TolkKontekst): string {
  const u = finnUtstyrITekst(q, true), glass = k.objekter.find((o) => o.mix);
  if (u) return `Fant ikke «${q}» på benken. Skriv «${liten(u.def.navn)}» for å ta det fram.`;
  return `Fant ikke «${q}» på benken.${glass ? ` Er det et stoff, må mengden være med, for eksempel «50 mL vann». Det som står framme, kan du kalle «${iEksempel(glass, k)}».` : ' Skriv for eksempel «250 mL beger» for å ta fram et glass.'}`;
}
const hand = (tekst: string, ...handlinger: Action[]): Kommando => ({ slag: 'handling', tekst, handlinger });
/** «skyll elektroden over avfallsglasset»: det som ikke er et glass, spyles med sprøyteflaska. */
function skyllTing(rest: string, k: TolkKontekst): Kommando | null {
  const m = /^(.+?)(?:\s+med (?:destillert |rent )?vann)?(?:\s+over\s+(.+))?$/i.exec(rest), o = m && finnObjekt(m[1], k); if (!m || !o || !kanSkylles(o)) return null;
  const over = m[2] ? finnObjekt(m[2], k) : null; return hand(`${/papir$/.test(o.type) ? 'Fukt' : 'Skyll'} ${iSetning(o, k)}${over?.mix ? ` over ${iSetning(over, k)}` : ' med vann'}`, { a: 'skyll', id: o.id, ...(over?.mix ? { over: over.id } : {}) });
}
const harMix = (o: LabObject) => !!o.mix, tent = (o: LabObject) => 'tent' in o.state;

const VERBHANDLING: Partial<Record<Verb, H>> = {
  rist: enkel('rist', 'Rist', harMix, 'Ta fram et glass først, for eksempel «250 mL beger».'),
  fjern: (rest, k) => {
    if (/ledning/i.test(rest)) return lag.kobleFra(/fra\s+(.+)$/i.exec(rest)?.[1] ?? '', k);
    if (/^(?:varmen|flammen)$/i.test(rest)) return lag.avPa(rest, false, k);
    return enkel('fjern', 'Fjern', () => true, 'Klikk på det du vil fjerne, eller skriv for eksempel «fjern begeret». «Rydd benken» fjerner alt.')(rest, k, rest);
  },
  puss: (rest, k) => {
    const m = /^(.*?)(?:\s*(?:blankt?|rent?))?(?:\s+med\s+(.+))?$/i.exec(rest)!, tang = m[2] ? finnObjekt(m[2], k) : null, ord = (m[1] ?? '').toLowerCase(), pussbare = k.objekter.filter(kanPusses), o = m[1] ? finnObjekt(m[1], k) ?? pussbare.find((x) => metallnavn(x).some((n) => ord.includes(n))) ?? (/bånd|metall|strimmel|tråd|bit|stykk/.test(ord) ? pussbare[0] : null) : k.valgt && kanPusses(k.valgt) ? k.valgt : k.objekter.find(kanPusses);
    if (!o) return ukjent(m[1] ? ikkePaaBenken(m[1], k) : 'Det er ikke noe metall på benken å pusse.');
    return hand(`Puss ${iSetning(o, k)} blankt`, { a: 'puss', id: o.id, ...(tang && ['digeltang', 'tang', 'pinsett', 'spatel'].includes(tang.type) ? { med: tang.id } : {}) });
  },
  tørk: (rest, k) => { const q = rest.replace(/\s*med (?:tørke)?papir\w*$/i, ''), o = q ? finnObjekt(q, k) : k.valgt && kanTorkes(k.valgt) ? k.valgt : k.objekter.find((x) => (x.state.vaat ?? 0) > 0.05); return o ? hand(`Tørk ${iSetning(o, k)}`, { a: 'tørk', id: o.id }) : ukjent(q ? ikkePaaBenken(q, k) : 'Skriv hva du vil tørke, for eksempel «tørk elektroden».'); },
  gni: (rest, k) => { const q = rest.replace(/\s*med (?:tørke)?papir\w*$/i, ''), o = q ? finnObjekt(q, k) : k.valgt?.type === 'elektrode' ? k.valgt : k.objekter.find((x) => x.type === 'elektrode'); return o ? hand(`Gni på ${iSetning(o, k)} med papir`, { a: 'tørk', id: o.id, gni: true }) : ukjent(q ? ikkePaaBenken(q, k) : 'Skriv hva du vil gni på, for eksempel «gni på elektroden».'); },
  fukt: (rest, k) => { const q = rest.replace(/\s*med (?:destillert )?vann$/i, ''), o = q ? finnObjekt(q, k) : k.objekter.find((x) => /^(?:lakmus|ph)papir$/.test(x.type) && !x.state.bleket); return o ? hand(`Fukt ${iSetning(o, k)} med vann`, { a: 'skyll', id: o.id }) : ukjent(q ? ikkePaaBenken(q, k) : 'Ta fram lakmuspapir først.'); },
  luft: (rest, k) => { const o = rest ? finnObjekt(rest.replace(/^ut\s+/i, ''), k) : k.objekter.find((x) => x.type === 'skilletrakt'); return o ? hand(`Luft ut ${iSetning(o, k)}`, { a: 'luft', id: o.id }) : ukjent(rest ? ikkePaaBenken(rest, k) : 'Det er skilletrakten som luftes ut. Ta fram en først.'); },
  bøy: (rest, k) => { const o = (rest ? finnObjekt(rest, k) : null) ?? k.objekter.find(kanBoyes); return o ? hand(`Bøy ${kanBoyes(o) ? 'stykket i ' : ''}${iSetning(o, k)}`, { a: 'bøy', id: o.id }) : ukjent('Ta stykket i digeltanga eller pinsetten først, så kan du bøye det.'); },
  løft: (rest, k, hele) => { const o = rest ? finnObjekt(rest, k) : k.valgt; return o && (!o.parent || (o.parent.slot === 'bad' && (o.mix?.state.T ?? 300) < 273)) ? hand(`Løft ${iSetning(o, k)}`, { a: 'løft', id: o.id }) : VERBHANDLING.løsne!(rest, k, hele); },
  merk: (rest, k, hele) => {
    const ark = k.objekter.find((x) => x.type === 'tlcplate' || x.type === 'kromatografipapir'), blyant = k.objekter.find((x) => x.type === 'blyant');
    if (/front|startlinj|\bring|flekk/i.test(hele) && !/strek/i.test(hele)) return ark && blyant ? hand(/front/i.test(hele) ? 'Merk av fronten' : /ring|flekk/i.test(hele) ? 'Tegn en ring rundt hver flekk' : 'Tegn startlinja', { a: 'test', verktoy: blyant.id, i: ark.id }) : ukjent(ark ? 'Ta fram en blyant først.' : 'Ta fram en TLC-plate eller et kromatografipapir først.');
    const del = /^(?:avstanden|strekene).*?\s(?:i|på)\s+(\S+)/i.exec(rest), n = del ? TALLORD[del[1].toLowerCase()] ?? parseInt(del[1], 10) : 0, cm = /(\d+(?:[.,]\d+)?)\s*cm/i.exec(rest), q = rest.replace(/^(?:ved|på) (?:væske)?(?:flata|overflata|flaten|overflaten|væskeflata)\s*(?:på|i|til)?\s*/i, '').replace(/^\s*(?:på|i|av)\s+/i, '').replace(/\s*(?:ved|på|med) (?:væske|over)?(?:flata|flaten|tusj|væskeflata)$/i, '').replace(/^\d+(?:[.,]\d+)?\s*cm\s*(?:over bunnen\s*)?(?:på|i)?\s*/i, '');
    const o = del ? k.objekter.find((x) => (x.state.streker ?? []).length > 1) : (q ? finnObjekt(q, k) : k.valgt && kanMerkes(k.valgt) ? k.valgt : null) ?? (q ? null : k.objekter.find((x) => kanMerkes(x) && (x.mix?.volume ?? 0) > 0.05));
    if (!o) return ukjent(del ? 'Sett minst to streker på glasset først.' : q ? ikkePaaBenken(q, k) : 'Hell noe i et glass først, så du vet hvor streken skal være.');
    return hand(del ? `Del avstanden mellom strekene i ${n || 5}` : `Sett strek på ${iSetning(o, k)}`, { a: 'merk', id: o.id, ...(del ? { del: n || 5 } : cm ? { cm: parseFloat(cm[1].replace(',', '.')) } : {}) });
  },
  tøm: (rest, k, hele) => skyllTing(rest, k) ?? enkel('tøm', 'Tøm og skyll', harMix, 'Det er ingenting å tømme. Skriv for eksempel «tøm begeret».')(rest.replace(/^(?:opp|ut|innholdet i)\s+/i, '').replace(/^(?:alt|det|alt sammen|innholdet|løsningen)$/i, '').replace(/\s*(?:i vasken|i avfallet|i søppel\w*)$/i, ''), k, hele),
  løsne: enkel('løsne', 'Ta ut', (o) => !!o.parent, 'Klikk på det du vil ta ut, eller skriv for eksempel «ta ut termometeret».'),
  tipp: enkel('tipp', 'Tipp', harMix, 'Skriv for eksempel «tipp kolben».'),
  'les-av': enkel('les-av', 'Les av', () => true, 'Skriv for eksempel «les av termometeret».'),
  rør: (rest, k, hele) => {
    // «rør natron i vannet» er å ha noe i
    const d = delMal(rest, k); if (d.hva && d.mal?.mix && !/^om\b/i.test(d.hva) && k.kjemi.tolk(d.hva).stoff) return lag.tilsett([d.hva], { mal: d.mal, nytt: null }, k, true);
    if (/magnetrører|magnet/i.test(rest)) return lag.avPa('magnetrøreren', true, k);
    return enkel('rør', 'Rør i', harMix, 'Ta fram et glass først, for eksempel «250 mL beger».')(rest.replace(/\s*med (?:en )?(?:glasstav|skje|spatel|rørepinne)\w*$|^med (?:en )?(?:glasstav|skje|spatel|rørepinne)\w*$/i, '').replace(/^(?:alt|det|alt sammen|løsningen|blandingen)$/i, ''), k, hele);
  },
  bland: (rest, k) => {
    if (/^(?:alt|det|alt sammen|det hele|løsningen|godt)$/i.test(rest)) rest = '';
    if (!rest || (finnObjekt(rest.replace(/^i\s+/i, ''), k) && !/\s(?:og|med|\+)\s/i.test(rest))) return VERBHANDLING.rør!(rest, k, rest);
    const deler = rest.split(/\s+(?:og|med|sammen med)\s+|\s*\+\s*|\s*&\s*/i), [a, b] = deler.length === 2 ? deler.map((x) => finnObjekt(x.replace(/^innholdet i\s+/i, ''), k)) : [];
    if (a?.mix && b?.mix && a !== b) return { slag: 'handling', tekst: `Hell ${iSetning(b, k)} over i ${iSetning(a, k)} og rør`, handlinger: [{ a: 'hell', fra: b.id, til: a.id }, { a: 'rør', id: a.id }] };
    const d = delMal(rest, k); return lag.bland(d.hva && (d.mal?.mix || d.nytt) ? d.hva : rest, d.mal?.mix || d.nytt ? { mal: d.mal, nytt: d.nytt } : null, k);
  },
  løs: (rest, k) => {
    const m = /^(.+?)\s+(?:oppi|i|med)\s+(.+)$/i.exec(rest), d = delMal(rest, k);
    if (m && !d.mal && !d.nytt) return lag.bland(`${m[2]} + ${m[1]}`, null, k, 'losning') ?? ukjent(`Skjønte ikke «${rest}». Skriv for eksempel «løs 5 g koksalt i 200 mL vann».`);
    // «løs 5 g salt i 200 mL vann i et beger»
    const inni = /^(.+?)\s+(?:oppi|i|med)\s+(.+)$/i.exec(d.hva); if (inni && k.kjemi.tolk(inni[1]).stoff) return lag.bland(`${inni[2]} + ${inni[1]}`, { mal: d.mal, nytt: d.nytt }, k, 'losning');
    const o = d.mal ?? (d.nytt ? null : lag.aktuelt(k, 'innhold'));
    if (!d.hva) return ukjent('Hva skal løses? Skriv for eksempel «løs 5 g koksalt i 200 mL vann».');
    if (o && (k.innhold?.(o)?.mL ?? 1) > 0.5) return lag.tilsett([d.hva], { mal: o, nytt: null }, k, true);
    return lag.bland(`100 mL vann + ${d.hva}`, d.mal || d.nytt ? { mal: d.mal, nytt: d.nytt } : null, k, 'losning');
  },
  fyll: (rest, k) => lag.fyll(rest, k), fortynn: (rest, k) => lag.fortynn(rest, k),
  varm: (rest, k, hele) => lag.varm(rest, k, /^(?:kok|damp|inndamp|boil)/i.test(hele)), kjøl: (rest, k) => lag.kjol(rest, k),
  mål: (rest, k, hele) => {
    if (/\d\s*(?:ml|l|dl|g|mg)\b/i.test(rest) && k.kjemi.tolk(rest).reagens) return null;
    if (/^finn\b/i.test(hele)) { const f = finnObjekt(rest, k); if (f) return { slag: 'velg', objekt: f, handlinger: [] }; if (finnUtstyrITekst(rest)) return null; }
    return lag.maal(rest, k);
  },
  vei: (rest, k) => (/\d/.test(rest) && k.kjemi.tolk(rest.replace(/^(?:opp|ut|av|inn)\s+/i, '')).reagens ? null : lag.vei(rest, k)),
  filtrer: (rest, k) => lag.filtrer(rest, k), koble: (rest, k) => lag.koble(rest, k), 'koble-fra': (rest, k) => lag.kobleFra(rest, k),
  dekanter: (rest, k) => { const d = delMal(rest, k), fra = d.hva ? finnObjekt(d.hva, k) : lag.aktuelt(k, 'innhold'); return fra && d.mal ? { slag: 'handling', tekst: `Dekanter ${iSetning(fra, k)} over i ${iSetning(d.mal, k)}`, handlinger: [{ a: 'hell', fra: fra.id, til: d.mal.id, dekanter: true }] } : ukjent('Skriv hvor væsken skal, for eksempel «dekanter begeret i kolben».'); },
  på: (rest, k) => lag.avPa(rest, true, k), av: (rest, k) => lag.avPa(rest, false, k),
  åpne: (rest, k, hele) => (/kran/i.test(rest) || !rest ? lag.avPa(rest || 'krana', true, k) : /^forsøk/i.test(rest) ? finnForsok(rest.replace(/^\S+\s*/, ''), k) : lag.avPa(rest, true, k) ?? ukjent(`Skjønte ikke «${hele}». Skriv for eksempel «åpne krana».`)), lukk: (rest, k) => lag.avPa(rest || 'krana', false, k),
  tenn: (rest, k) => {
    if (/^lyset$/i.test(rest) && !k.objekter.some((o) => /lys$/.test(o.type))) return { slag: 'styring', hva: 'lys', handlinger: [] };
    const o = rest ? finnObjekt(rest, k) : k.valgt && tent(k.valgt) ? k.valgt : k.objekter.find((x) => tent(x) && /brenner/.test(x.type)) ?? k.objekter.find(tent);
    if (o && (tent(o) || o.type === 'uvlampe' || o.mix)) return { slag: 'handling', tekst: `Tenn ${o.mix && !tent(o) ? 'på innholdet i ' : ''}${iSetning(o, k)}`, handlinger: [{ a: 'tenn', id: o.id }] };
    const u = finnUtstyrITekst(rest || 'bunsenbrenner', true) ?? (/brenner|gass|flamme/i.test(rest) ? finnUtstyrITekst('bunsenbrenner') : null);
    if (u && u.def.state && 'tent' in u.def.state) { const id = k.nyId(u.def.id); return { slag: 'handling', tekst: `Ta fram ${liten(u.def.storrelser?.find((s) => s.id === u.storrelse)?.navn ?? u.def.navn)} og tenn ${u.def.bestemt ?? ''}`.trim(), handlinger: [{ a: 'ta-fram', type: u.def.id, id, ...(u.storrelse ? { storrelse: u.storrelse } : {}) }, { a: 'tenn', id }] }; }
    // «tenn magnesium»: noe som brenner, i en digel
    return rest && k.kjemi.tolk(rest).stoff ? lag.brenn(rest, k) : ukjent(`Fant ikke «${rest}» på benken. Skriv for eksempel «tenn brenneren» eller «tenn magnesiumbånd».`);
  },
  slukk: (rest, k) => (/^lyset$/i.test(rest) && !k.objekter.some((o) => /lys$/.test(o.type)) ? { slag: 'styring', hva: 'mørkt', handlinger: [] } : lag.slukk(rest, k)),
  still: (rest, k, hele) => lag.still(rest, k, hele), null: (rest, k) => lag.nullstill(rest, k),
  vent: (rest) => { const m = /^(\d+(?:[.,]\d+)?|et|en|ett|to|tre|fem|ti)?\s*(s|sek|sekund(?:er)?|min|minutt(?:er)?|time[r]?)?/i.exec(rest), n = m?.[1] ? TALLORD[m[1].toLowerCase()] ?? +m[1].replace(',', '.') : 10, s_ = n * (/^min/i.test(m?.[2] ?? '') ? 60 : /^time/i.test(m?.[2] ?? '') ? 3600 : 1); return { slag: 'handling', tekst: `Vent ${n} ${/^min/i.test(m?.[2] ?? '') ? (n === 1 ? 'minutt' : 'minutter') : /^time/i.test(m?.[2] ?? '') ? 'timer' : 'sekunder'}`, handlinger: [{ a: 'vent', s: Math.min(7200, s_) }] }; },
  forsøk: (rest, k) => (rest ? finnForsok(rest, k) ?? ukjent(`Fant ikke noe forsøk om «${rest}». Skriv «håndbok» for å se alle.`) : { slag: 'apne', panel: 'handbok', tekst: 'Åpne håndboka', handlinger: [] }),
  nøytraliser: (rest, k) => { const b = k.objekter.find((o) => o.type === 'byrette'); return b ? titrer('til pH 7', k) : ukjent('Tilsett syre eller base litt om gangen og følg med på pH. Skriv for eksempel «10 mL 0,1 M natriumhydroksid i begeret».'); },
  titrer: (rest, k) => titrer(rest, k),
  test: (rest, k, hele) => lag.test(rest, k, hele),
  velg: (rest, k, hele) => {
    const o = finnObjekt(rest, k); if (o) return { slag: 'velg', objekt: o, handlinger: [] };
    if (/^(?:vis|show)/i.test(hele)) { const f = finnForsok(rest, k); if (f) return f; const t = k.kjemi.tolk(rest).stoff; if (t) return { slag: 'apne', panel: 'kjemikalier', data: t.id, tekst: `Les om ${t.navn}`, handlinger: [] }; }
    return ukjent(rest ? ikkePaaBenken(rest, k) : 'Skriv hva du vil se på, for eksempel «vis begeret».');
  },
  hell: (rest, k) => hell(rest, k, false), pipetter: (rest, k) => hell(rest, k, true),
  plasser: (rest, k, hele) => (/^(?:[\d.,]+\s*(?:mL|dL|cl)|alt|halvparten|innholdet|resten)\b/i.test(rest) ? hell(rest, k, false) : lag.plasser(rest, k, delMal, hele)),
  tilsett: (rest, k, hele) => {
    if (!rest) return ukjent('Hva skal tilsettes? Skriv for eksempel «2 g natron i begeret».');
    // «ta et beger», «legg propp i kolben»
    if (/^ta\b/i.test(hele) && finnUtstyrITekst(rest)) return stoffEllerUtstyr('taframm', rest, k, hele);
    const d = delMal(rest, k);
    if (/^(?:legg|slipp|putt|ha|stikk)/i.test(hele) && (d.mal || d.nytt) && d.hva && !k.kjemi.tolk(d.hva).reagens && (finnUtstyrITekst(d.hva) || (finnObjekt(d.hva, k) && !k.kjemi.tolk(d.hva).stoff))) return lag.plasser(rest, k, delMal, hele);
    // «tilsett 10 mL eddik» gjelder det man holder på med
    if (/^(?:tilsett|drypp|add|ha (?:i|oppi)\b|hell oppi|legg i\b|slipp|dryss|strø)/i.test(hele) && !d.mal && !d.nytt && !k.valgt?.mix && !/\s(?:oppi|i|ned i)\s/i.test(rest)) { const g = iBruk(k); if (g) return lag.tilsett(rest.split(/\s+og\s+/i), { mal: g, nytt: null }, k); }
    return null;
  },
  'taframm': () => null,
};

/** Glasset «tilsett» og «hell i» handler om når det ikke er nevnt. */
const iBruk = (k: TolkKontekst) => (k.valgt?.mix && k.valgt.type !== 'reagensflaske' ? k.valgt : lag.aktuelt(k, 'innhold', (o) => o.type !== 'reagensflaske' && o.type !== 'sproyteflaske'));
function hell(rest: string, k: TolkKontekst, pip: boolean): Kommando | null {
  const verb = pip ? 'Pipettér' : 'Hell', inni = /^(?:i|oppi|over|på)\s+(?=\d|litt\b|noe\b|en dråpe|noen dråper)/i.exec(rest); if (inni) return lag.tilsett([rest.slice(inni[0].length)], { mal: iBruk(k), nytt: null }, k);
  if (/^(?:ut|bort|vekk)\s+(?:halvparten|halve|litt|noe|\d)/i.test(rest)) { const g = lag.aktuelt(k, 'innhold'); return g ? ukjent(`Hvor skal det helles? Ta fram et glass til, for eksempel «hell halvparten av ${iEksempel(g, k)} i et beger».`) : ukjent('Det er ikke noe å helle ut. Skriv for eksempel «50 mL vann i begeret».'); }
  if (/^(?:ut|bort|vekk)\b|(?:i vasken|i avfallet|i sluket|i søppel\w*)$/i.test(rest)) return VERBHANDLING.tøm!(rest.replace(/\s*i vasken$|^(?:ut|bort|vekk)\s*/gi, ''), k, rest);
  const d = delMal(rest, k); let hva = d.hva, mL: number | undefined, del: number | undefined;
  const m = /^([\d.,]+)\s*(mL|cl|dL|l)\s*(?:av\s+|fra\s+|til\s+)?/i.exec(hva); if (m) { mL = +m[1].replace(',', '.') * (/^d/i.test(m[2]) ? 100 : /^c/i.test(m[2]) ? 10 : /^l/i.test(m[2]) ? 1000 : 1); hva = hva.slice(m[0].length); }
  else { const b = /^(alt|resten|det hele|halvparten|halve|en fjerdedel|litt|noe|en dråpe|noen dråper)\s*(?:av\s+|fra\s+|innholdet i\s+)?/i.exec(hva); if (b) { hva = hva.slice(b[0].length); const o = b[1].toLowerCase(); del = /^halv/.test(o) ? 0.5 : /fjerde/.test(o) ? 0.25 : undefined; if (/^(?:litt|noe)/.test(o)) mL = 10; if (/dråpe/.test(o)) mL = 0.15; } }
  hva = hva.replace(/^(?:fra|av|over|innholdet i|innholdet av)\s+/i, '');
  const kilde = hva ? finnObjekt(hva, k) : d.mal || d.nytt ? lag.aktuelt(k, 'innhold', (o) => o !== d.mal) : null;
  if (!kilde?.mix) return hva && k.kjemi.tolk(d.hva).stoff ? null : ukjent(hva ? ikkePaaBenken(hva, k) : `Skriv hva som skal helles, for eksempel «50 mL vann i begeret» eller «hell begeret i kolben».`);
  if (d.mal === kilde && hva) { const andre = finnAlle(d.bak, { ...k, valgt: null, sist: null }).find((o) => o !== kilde && o.mix); if (andre) d.mal = andre; }
  if (del !== undefined) mL = Math.max(0.1, +((k.innhold?.(kilde)?.mL ?? 0) * del).toFixed(1)) || undefined;
  if (d.mal === kilde || (!d.mal && !d.nytt)) { const andre = k.objekter.find((o) => o.mix && o !== kilde); return hva && k.kjemi.tolk(d.hva).reagens ? null : ukjent(`Hvor skal innholdet i ${iSetning(kilde, k)} helles? Skriv for eksempel «hell ${iEksempel(kilde, k)} i ${andre ? iEksempel(andre, k) : 'en kolbe'}».`); }
  const forst: Action[] = [], til = d.mal ?? lag.ny(d.nytt!, k, forst);
  if (!til.mix) return ukjent(`${stor(iSetning(til, k))} kan ikke ha innhold. Hell i et glass, for eksempel «hell ${iEksempel(kilde, k)} i en kolbe».`);
  if (til.type === 'trakt' || til.type === 'buchnertrakt') return { slag: 'handling', tekst: `Filtrer ${iSetning(kilde, k)} gjennom ${iSetning(til, k)}`, handlinger: [...forst, { a: 'filtrer', fra: kilde.id, trakt: til.id }] };
  const n = mL !== undefined ? `${String(+mL.toFixed(2)).replace('.', ',')} mL` : 'alt';
  return { slag: 'handling', tekst: `${verb} ${n} fra ${iSetning(kilde, k)} i ${iSetning(til, k)}`, handlinger: [...forst, pip && mL ? { a: 'pipetter', fra: kilde.id, til: til.id, mL } : { a: 'hell', fra: kilde.id, til: til.id, mL }] };
}

/** Glasset som står under byretta, ellers det med elektrode i, ellers kolbe før beger. */
function underByretta(b: LabObject | undefined, k: TolkKontekst): LabObject | undefined {
  const glass = k.objekter.filter((o) => o.mix && o !== b && /kolbe|beger/.test(o.type)), holder = b?.parent?.id;
  return glass.find((o) => holder && o.parent?.id === holder) ?? glass.find((o) => k.objekter.some((e) => e.type === 'phelektrode' && e.parent?.id === o.id)) ?? glass.find((o) => o.type === 'erlenmeyerkolbe') ?? glass[0];
}
/** pH-en der indikatoren har skiftet farge. */
const OMSLAG: Record<string, [number, number]> = { fenolftalein: [4.5, 8.8], bromtymolblatt: [6.2, 7.4], metyloransje: [3.3, 4.3], metylrodt: [4.6, 6], tymolftalein: [9, 10], fenolrodt: [7, 8], bromkresolgront: [4, 5.2], tymolblatt: [8, 9.2], lakmus: [6, 8], universalindikator: [6.5, 7.5], rodkalsaft: [6.5, 7.5], bromfenolblatt: [3.2, 4.4] };
function titrer(rest: string, k: TolkKontekst): Kommando {
  const b = k.objekter.find((o) => o.type === 'byrette'), u = k.valgt?.mix && k.valgt !== b ? k.valgt : underByretta(b, k), m = /^(?:.*?\s)?(?:til\s+)?pH\s*=?\s*([\d.,]+)$/i.exec(rest), n = m ?? /^(?:til\s+)?([\d.,]+)$/i.exec(rest);
  if (!b || !u) return ukjent('Titrering trenger en fylt byrette over en kolbe eller et beger. Skriv «byrette», så «fyll byretta med 0,1 M NaOH».');
  const pH = k.pH?.(u) ?? k.innhold?.(u)?.pH ?? 0;
  let v = n ? +n[1].replace(',', '.') : NaN, tekst = `Titrer til pH ${n?.[1].replace('.', ',')} i ${iSetning(u, k)}`;
  if (!n) {
    if (rest && !/omslag|farge|rosa|blå|gul|rød|grønn|fiolett|skifter|endepunkt|ekvivalens|nøytral|ferdig|slutt/i.test(rest)) return ukjent('Skriv hvor langt du vil titrere, for eksempel «titrer til pH 8» eller «titrer til omslag».');
    const ind = k.innhold?.(u)?.stoffer?.find((x) => OMSLAG[x]);
    if (/nøytral/i.test(rest)) v = 7;
    else if (ind) v = OMSLAG[ind][pH < 7 ? 1 : 0];
    else return ukjent(`Det er ingen indikator i ${iSetning(u, k)}. Skriv «3 dråper fenolftalein i ${iSetning(u, k)}» først, eller «titrer til pH 8».`);
    tekst = ind ? `Titrer til fargen skifter i ${iSetning(u, k)}` : `Titrer til pH 7 i ${iSetning(u, k)}`;
  }
  return { slag: 'handling', tekst, handlinger: [{ a: 'titrer', byrette: b.id, til: { t: 'pH', obj: u.id, op: pH < v ? '>' : '<', v } }] };
}

// ---------------------------------------------------------------- uten verb: stoff eller utstyr

function stoffEllerUtstyr(verb: Verb | '', rest: string, k: TolkKontekst, hele: string): Kommando {
  const fram = verb === 'taframm', ren = rest.toLowerCase().replace(/^(?:en|et|noe|litt)\s+/, '');
  const mange = klasse(ren); if (mange) return lag.ukjent(mange.sporsmaal, mange.mente, ren);
  if (!verb || fram) {
    const u = finnUtstyrITekst(rest);
    // Et glass som alt står der, velges i stedet for å tas fram på nytt når nummeret stemmer
    const o = !fram && (/\d$/.test(rest) || (/(?:et|en|a)$/i.test(rest) && !/^(?:et|en|ei|\d)/i.test(rest))) ? finnObjekt(rest, k) : null;
    const tallet = /\d+$/.exec(rest)?.[0], erStorrelse = u?.def.storrelser?.some((x) => x.id === tallet || String(x.mL) === tallet);
    if (o && !erStorrelse && (alias(o, k).some((a) => a === rest.toLowerCase().replace(/[^a-z0-9æøå]/g, '')) || (u && !/\d/.test(rest)) || (!u && !k.kjemi.tolk(rest).stoff) || (u && /\d$/.test(rest)))) return { slag: 'velg', objekt: o, handlinger: [] };
    if (u) return lag.utstyr(u, k);
    const ledd = rest.split(/\s*(?:,|\s(?:og|and|pluss)\s)\s*/i).filter(Boolean), alle = ledd.length > 1 ? ledd.map((x) => finnUtstyrITekst(x)) : [];
    if (alle.length > 1 && alle.every((x) => x)) { let kn = k; const H: Action[] = []; for (const x of alle) { const c = lag.utstyr(x!, kn); H.push(...c.handlinger); kn = etter(kn, c.handlinger); } return { slag: 'handling', tekst: `Ta fram ${alle.map((x) => `${x!.antall > 1 ? `${x!.antall} ` : ''}${liten(x!.def.navn)}`).join(', ').replace(/, ([^,]*)$/, ' og $1')}`, handlinger: H }; }
    // «et beger med 100 mL vann», «reagensrør med 5 mL kobbersulfat»
    const med = /^(.+?)\s+(?:med|fylt med|som inneholder|with)\s+(.+)$/i.exec(rest), kar = med && finnUtstyrITekst(med[1]);
    if (med && kar) { const o2 = /^(?:et|en|ei|\d)\s?/i.test(med[1]) ? null : finnObjekt(med[1], k), er = o2 && k.def(o2)?.bestemt?.toLowerCase() === med[1].toLowerCase() ? o2 : null; return lag.tilsett(med[2].split(/\s+(?:og|\+)\s+/i), { mal: er, nytt: er ? null : kar }, k) ?? ukjent(`Skjønte ikke «${med[2]}». Skriv for eksempel «${med[1]} med 100 mL vann».`); }
    const e = /^(.+?)\s+(?:oppi|i|ned i|inn i|over|under|på)\s+(.+)$/i.exec(rest), ting = e && finnUtstyrITekst(e[1]);
    const metall = e && /^(?:elektrode|foliehylse)$/.test(ting?.def.id ?? '') && !/elektrod|electrod|stav/i.test(e[1]) && !finnObjekt(e[2], k) && !finnUtstyrITekst(e[2]) && k.kjemi.tolk(e[1]).stoff && k.kjemi.tolk(e[2]).stoff;
    if (e && ting && !metall) { if (/^(?:lakmuspapir|phpapir)$/.test(ting.def.id)) return lag.test(rest, k, hele)!; const p = lag.plasser(rest, k, delMal, hele); if (p && p.slag !== 'ukjent') return p; }
  }
  const d = delMal(rest, k);
  // Målet var kanskje en del av navnet
  if (d.hva !== rest && !d.hva) { const t = k.kjemi.tolk(rest); if (!t.stoff) return ukjent(`Skriv hva som skal i ${d.mal ? iSetning(d.mal, k) : 'glasset'}, for eksempel «50 mL vann i ${d.mal ? iEksempel(d.mal, k) : 'begeret'}».`); }
  if (d.mal && !d.mal.mix) return ukjent(`${stor(iSetning(d.mal, k))} kan ikke ha innhold. Velg et glass, for eksempel «50 mL vann i begeret».`);
  const til = { mal: d.mal, nytt: d.nytt };
  if (/(?:^|\s)\+\s|\S\+\S*\s|\S\+[A-Z]/.test(d.hva) || (!d.mal && !d.nytt && /^(.+?)\s+(?:oppi|i|ned i|med|sammen med)\s+(.+)$/i.test(rest) && slaaOpp(rest).slag !== 'sikkert' && !k.kjemi.tolk(rest).reagens)) {
    const m = /^(.+?)\s+(?:oppi|ned i|i|sammen med|med)\s+(.+)$/i.exec(d.hva), r = /\+/.test(d.hva) && !m ? lag.bland(d.hva, d.mal || d.nytt ? til : null, k) : m ? lag.bland(`${m[2]} + ${m[1]}`, d.mal || d.nytt ? til : null, k, 'i') : null;
    if (r && r.slag !== 'ukjent') return r;
  }
  const flere = k.kjemi.tolkFlere?.(d.hva) ?? [], alleOk = flere.length > 1 && flere.every((x) => x.reagens);
  const deler = alleOk ? null : d.hva.split(/\s*(?:,(?!\d)|\+|&|\s(?:og|and)\s)\s*/i).filter(Boolean);
  const svar = lag.tilsett(alleOk ? flere : deler && deler.length > 1 && deler.every((x) => k.kjemi.tolk(x).stoff) ? deler : [d.hva], til, k, false, fram) ?? (d.hva !== rest ? lag.tilsett([rest], { mal: null, nytt: null }, k, false, fram) : null);
  if (svar) return svar;
  // Ikke noe stoff: skrivefeil i utstyr, et forsøk i håndboka, eller noe vi ikke har
  const veid = /\d\s*(?:g|mg|kg|gram|mol|mmol|mol\/l|M|%|dråper?)\s+\S/.test(rest), t = k.kjemi.tolk(d.hva), u = !veid && !t.forslag?.length && (!verb || fram) ? finnUtstyrITekst(rest, true) : null; if (u) return lag.utstyr(u, k);
  const f = !verb ? finnForsok(rest, k) : null; if (f) return f;
  if (t.feil && /mengde|større enn|Så mye|Prosent|Temperatur|tungtløselig|løses ikke/i.test(t.feil) && !t.savnet || t.feil && t.savnet && !t.forslag?.length && !finnUtstyrITekst(stoffordet(d.hva))) return ukjent(t.feil);
  if (/^(?:[\d.,]+\s*(?:ml|l|dl|cl|g|mg|gram|m|mol(?:\/l)?|dråper?|stk|%)?\s*)+$/i.test(d.hva)) return ukjent('Hvilket stoff? Skriv navnet eller formelen også, for eksempel «50 mL saltsyre».');
  const bo = rest.length > 4 && !t.forslag?.length ? finnAlle(rest, k)[0] : null; if (bo) return { slag: 'velg', objekt: bo, handlinger: [] };
  if (t.forslag?.length) return lag.ukjentStoff(t);
  // «5 g termometer»: en ting i laben, ikke et stoff
  const ting = finnUtstyrITekst(stoffordet(d.hva)); if (ting) return ukjent(`${stor(liten(ting.def.navn))} er utstyr, ikke et stoff. Skriv «${liten(ting.def.navn)}» for å ta det fram.`);
  return ukjent(`Fant ikke «${stoffordet(d.hva || rest) || d.hva || rest}». Du kan skrive et stoff med mengde («50 mL 0,1 M saltsyre»), utstyr («250 mL beger») eller noe du vil gjøre («varm opp begeret»).`);
}

/** Hvilket ord som er under arbeid ved enden av teksten. */
export function halvferdig(tekst: string, k: TolkKontekst): Halvferdig {
  let fra = 0;
  const v = VERB.find(([re]) => re.test(tekst) && /\s/.test(tekst.slice(re.exec(tekst)![0].trimEnd().length))); if (v) fra = v[0].exec(tekst)![0].length;
  const verb = v?.[1] ?? '';
  let etterPrep: number | null = null;
  for (const m of tekst.matchAll(PREP)) etterPrep = m.index + m[0].length;
  if (etterPrep != null && etterPrep >= fra) { const foran = tekst.slice(fra, etterPrep).replace(/\s(?:oppi|opp i|ned i|over i|i|til|på|under)\s+$/i, ''); if (verb || k.kjemi.tolk(foran).stoff) return { fra: etterPrep, tekst: tekst.slice(etterPrep), venter: 'objekt', verb }; }
  if (/^(?:hell|pipetter)$/.test(verb)) { const m = MENGDE.exec(tekst.slice(fra)); if (m && /\d.*\s$/.test(m[0]) && !/^(?:fra|av)\b/i.test(tekst.slice(fra + m[0].length))) { fra += m[0].length; for (let i = 0; i < 3; i++) { const n = MENGDE.exec(tekst.slice(fra)); if (!n || !/\d.*\s$/.test(n[0])) break; fra += n[0].length; } return { fra, tekst: tekst.slice(fra), venter: 'stoff', verb }; } }
  if (PAA_TING.has(verb)) return { fra, tekst: tekst.slice(fra), venter: 'objekt', verb };
  const start = fra;
  // Tallet først i «2-oksopropansyre» og «2 propanol» hører til navnet
  const inavn = (t: string) => /^\d+(?:,\d+)*-[a-zæøå(]/i.test(t) || /^\d+ \S/.test(t) && navnFinnes(t);
  for (let i = 0; i < 4 && !inavn(tekst.slice(fra)); i++) { const m = MENGDE.exec(tekst.slice(fra)); if (!m || !m[0] || (!/\s$/.test(m[0]) && !/\d/.test(m[0])) || (fra === start && !/^(?:\d|ca|omtrent|en |ett |et |to |tre |fire |fem |noen |litt )/i.test(m[0]))) break; if (/^[\d.,]+$/.test(m[0]) && fra + m[0].length === tekst.length) break; fra += m[0].length; const av = /^(?:av|med)\s+/i.exec(tekst.slice(fra)); if (av) fra += av[0].length; }
  return { fra, tekst: tekst.slice(fra), venter: fra > start || verb === 'tilsett' || verb === 'bland' || verb === 'løs' ? 'stoff' : 'alt', verb };
}
