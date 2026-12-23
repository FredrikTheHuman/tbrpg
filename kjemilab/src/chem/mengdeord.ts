/**
 * Mengdene folk bruker hjemme: «en toppet teskje», «en neve», «halvliter», «en pakke smør», «et glass».
 * Målene er de som står i norske kokebøker og på emballasjen, avrundet.
 */
import type { SubstanceId } from './types.ts';

interface Maal { re: string; mL: number; en: string; flere: string }
/** Målene i mL, strøket. Lange navn står før korte som begynner likt. */
const MAAL: Maal[] = [
  { re: 'spatelspiss(?:er)?', mL: 0.08, en: 'en spatelspiss', flere: 'spatelspisser' }, { re: 'kniv(?:s)?(?:odd|spiss)(?:er)?', mL: 0.08, en: 'en knivsodd', flere: 'knivsodder' },
  { re: 'kryddermål|krm\\.?', mL: 1, en: 'et kryddermål', flere: 'kryddermål' }, { re: 'klyper?', mL: 0.35, en: 'en klype', flere: 'klyper' }, { re: 'dryss|drysj', mL: 0.35, en: 'et dryss', flere: 'dryss' },
  { re: 'te(?:skje|skei|skjei)(?:er|en|a|ar)?|ts\\.?', mL: 5, en: 'en teskje', flere: 'teskjeer' }, { re: '(?:spise|mat)(?:skje|skei|skjei)(?:er|en|a|ar)?|ss\\.?', mL: 15, en: 'en spiseskje', flere: 'spiseskjeer' }, { re: 'barneskje(?:er)?', mL: 10, en: 'en barneskje', flere: 'barneskjeer' }, { re: 'skje(?:er)?|skei(?:er|ar)?', mL: 15, en: 'en spiseskje', flere: 'spiseskjeer' },
  { re: 'spatel(?:er|skje)?', mL: 0.5, en: 'en spatel', flere: 'spatler' }, { re: '(?:engangs)?pipetter?', mL: 3, en: 'en pipette', flere: 'pipetter' },
  { re: 'skvett(?:er)?', mL: 20, en: 'en skvett', flere: 'skvetter' }, { re: 'slurk(?:er)?', mL: 25, en: 'en slurk', flere: 'slurker' }, { re: 'klunk(?:er)?', mL: 25, en: 'en klunk', flere: 'klunker' }, { re: 'pump(?:er|et)?', mL: 1.5, en: 'et pump', flere: 'pump' }, { re: 'sprut(?:er)?', mL: 5, en: 'en sprut', flere: 'spruter' }, { re: 'dash|dæsj', mL: 1, en: 'en dæsj', flere: 'dæsj' }, { re: 'klatt(?:er)?', mL: 1, en: 'en klatt', flere: 'klatter' },
  { re: 'erteklump(?:er)?', mL: 0.2, en: 'en erteklump', flere: 'erteklumper' }, { re: 'knappenålshod(?:e|er)', mL: 0.004, en: 'et knappenålshode', flere: 'knappenålshoder' },
  { re: 'never?|håndfull(?:er)?', mL: 50, en: 'en neve', flere: 'never' }, { re: '(?:skru)?kork(?:er)?', mL: 15, en: 'en kork', flere: 'korker' }, { re: 'doseringskopp(?:er)?', mL: 75, en: 'en doseringskopp', flere: 'doseringskopper' },
];
export const RE_MAAL = MAAL.map((m) => m.re).join('|');
/** «2 toppede teskjeer» → 17,5 mL. En toppet skje rommer omtrent tre firedeler mer enn en strøken. */
export function lesMaal(ord: string, n: number, topp: boolean): { mL: number; navn: string } {
  const m = MAAL.find((x) => new RegExp(`^(?:${x.re})$`, 'i').test(ord))!, tall = String(n).replace('.', ',');
  const navn = n === 1 ? m.en : n === 0.5 ? m.en.replace(/^(en|et) /, (_, a) => (a === 'en' ? 'en halv ' : 'et halvt ')) : `${tall} ${n < 1 ? m.en.replace(/^\w+ /, '') : m.flere}`;
  return { mL: n * m.mL * (topp ? 1.75 : 1), navn: topp ? navn.replace(/^(\S+) /, n === 1 ? '$1 toppet ' : '$1 toppede ') : navn };
}

/** Beholdere fra kjøkkenet med vanlig volum (mL). Her rommer de både væsker og pulver. */
const KAR: [string, number][] = [['(?:kaffe|te)kopp(?:er)?|vinglass', 150], ['shot(?:glass|s)?|dram(?:mer)?|(?:snaps|dramme)glass', 40], ['kopp(?:er)?|(?:vann|melke|drikke)?glass', 200], ['krus', 250], ['boks(?:er)?', 330], ['flasker?', 500], ['kartong(?:er)?|mugger?|kanner?|boller?|krukker?|termos(?:er)?|liters?flasker?', 1000], ['gryter?|kjeler?|kasseroller?|kar', 2000], ['bøtter?', 10000]];
export const RE_KAR = KAR.map(([re]) => re).join('|');
/** Flasker med en annen vanlig størrelse enn en halv liter. */
const FLASKE: [RegExp, number][] = [[/klorin|vin(?![a-zæøå])|olje|champagne/i, 750], [/øl(?![a-zæøå])|pils/i, 330]];
const BOKS: [RegExp, number][] = [[/red\s?bull|energidrikk/i, 250], [/øl(?![a-zæøå])|pils|battery|monster/i, 500]];
export const lesKar = (ord: string, vare = ''): number => (/^flaske|^boks/i.test(ord) ? (/^f/i.test(ord) ? FLASKE : BOKS).find(([re]) => re.test(vare))?.[1] : undefined) ?? KAR.find(([re]) => new RegExp(`^(?:${re})$`, 'i').test(ord))![1];

/** Én enhet av en drikk eller en frukt (mL): «en cola» er en boks, «en kaffe» en kopp, og en sitron gir omtrent 45 mL saft. */
const ENHET: [RegExp, number][] = [
  [/^(?:sitron)$/, 45], [/^eggehvite$/, 33], [/^eggeplomme$/, 17], [/^(?:lime)$/, 30], [/^(?:appelsin)$/, 80], [/^jordbær$/, 10], [/^(?:bringebær|bjørnebær|kirsebær|drue|plomme)$/, 3], [/^(?:blåbær|solbær|rips|tyttebær)$/, 0.5], [/cola|pepsi|brus|sprite|solo|fanta|farris|mineralvann|energidrikk|øl$|pils/, 330], [/kaffe|kakao|sjokolade|^te$|(?:svart|grønn) te|melk|juice|saft/, 200], [/vin$/, 150],
];
export const enhetIvaeske = (navn: string): number | undefined => ENHET.find(([re]) => re.test(navn.toLowerCase()))?.[1];

/** Vanlige pakninger (g). «En pose bakepulver» er 15 g, «en pakke smør» 500 g. */
const PAKKE: Record<SubstanceId, number> = {
  gjaer: 11.5, fersk_gjaer: 50, bakepulver: 15, NaHCO3: 5, sakkarose: 1000, NaCl: 1000, hvetemel: 2000, grovt_mel: 1000, stivelse: 400, smor: 500, margarin: 500, ris: 1000, pasta: 500, havregryn: 1100, brunt_sukker: 500,
  mentos: 37, tyggegummi: 14, sjokolade: 100, mork_sjokolade: 100, kaffe_pulver: 250, kakao: 200, gelatin: 14, vaniljesukker: 80, tannkrem: 100, solkrem: 200, potetgull: 200, rosiner: 250, tobakk: 20, sitronsyre_H2O: 75, sitronsyre: 75,
};
export const pakkevekt = (id: SubstanceId): number | undefined => PAKKE[id];

const TIER: Record<string, number> = { tjue: 20, tyve: 20, tretti: 30, tredve: 30, førti: 40, femti: 50, seksti: 60, sytti: 70, åtti: 80, nitti: 90 };
const SMAA: Record<string, number> = { en: 1, ett: 1, et: 1, ei: 1, to: 2, tre: 3, fire: 4, fem: 5, seks: 6, sju: 7, syv: 7, åtte: 8, ni: 9 };
const TENAR: Record<string, number> = { elleve: 11, tolv: 12, tretten: 13, fjorten: 14, femten: 15, seksten: 16, sytten: 17, atten: 18, nitten: 19 };
const F = '(?<![\\p{L}\\d])', B = '(?![\\p{L}\\d])', smaa = Object.keys(SMAA).join('|'), tier = Object.keys(TIER).join('|');
const RE_SAMMENSATT = new RegExp(`${F}(${tier})[\\s-]?(${smaa})?${B}`, 'giu'), RE_BAKVENDT = new RegExp(`${F}(${smaa})og(${tier})${B}`, 'giu'), RE_TENAR = new RegExp(`${F}(${Object.keys(TENAR).join('|')})${B}`, 'giu');
const RE_HUNDRE = new RegExp(`${F}(?:(${smaa}|\\d)\\s?)?hundre(?:\\s?og\\s?(${smaa}|\\d{1,2})${B})?(?=\\s+\\p{L})`, 'giu');
/** «tjuefem», «femogtjue», «to hundre og femti». Små tall står, for «tre» er også et stoff. */
const tallord = (t: string): string => (!/hundre|t(?:i|en|jue|yve|redve)(?!\p{L})|t(?:jue|i)\p{L}|elleve|tolv/iu.test(t) ? t : t
  .replace(RE_BAKVENDT, (_, e: string, ti: string) => String(TIER[ti.toLowerCase()] + SMAA[e.toLowerCase()])).replace(RE_SAMMENSATT, (h: string, ti: string, e?: string) => (e && /\s/.test(h) ? h : String(TIER[ti.toLowerCase()] + (e ? SMAA[e.toLowerCase()] : 0)))).replace(RE_TENAR, (o) => String(TENAR[o.toLowerCase()]))
  .replace(RE_HUNDRE, (_, n?: string, r?: string) => String((n ? SMAA[n.toLowerCase()] ?? +n : 1) * 100 + (r ? SMAA[r.toLowerCase()] ?? +r : 0))));
const MAALT = `(?=(?:liter|l|dl|desi(?:liter)?|cl|kopp|glass|boks|flaske|${RE_MAAL}|${RE_KAR})${B})`;
const RE_TREKVART = new RegExp(`${F}(?:(?:en|et|tre|3)\\s+)?(?:tre|3)\\s?kvarte?\\s?${MAALT}`, 'giu'), RE_KVART = new RegExp(`${F}(?:(?:en|et|ei|1)\\s+)?kvarte?\\s?${MAALT}`, 'giu');

/** Gjør om sammensatte mengder til tall og enhet: «halvliter», «en kvart liter», «to og en halv dl», «tjuefem». */
export const skrivOmMengder = (t: string): string => tallord(t)
  .replace(/(?:(?<![\wæøå])med\s+(?:en\s+)?)?(?<![\wæøå])(?:konsentrasjon(?:en)?|styrke(?:n)?)\s+(?:(?:på|er|lik|=)\s+)?(?=\d+(?:[.,]\d+)?\s*(?:M|mol|mmol|%|prosent)(?![a-zæøå]))/gi, '')
  .replace(/(?<![\wæøå])is\s?vann(?:et)?(?![\wæøå])/gi, 'iskaldt vann').replace(/(?<![\wæøå])(varmt|koke|kaldt)vann(?:et)?(?![\wæøå])/gi, (_, o: string) => `${/^koke/i.test(o) ? 'kokende' : o} vann`).replace(/(?<![\wæøå])(?:(?:et|ett)\s+)?riskorn\s+(?=[a-zæøå]{3})(?!med\s)/gi, '0,02 g ').replace(/(?<![\wæøå])glas(?=\s)/gi, 'glass').replace(/(?<![\wæøå])ei(t|n)(?=\s)/gi, 'e$1').replace(/(?<![\wæøå])vatn(et)?(?![\wæøå])/gi, 'vann$1')
  .replace(/(?<![\wæøå])(?:(?:en|ei|1)\s+)?halvliter(?:s?flaske)?(?:en)?(?![\wæøå])/gi, '500 mL').replace(/(?<![\wæøå])(?:(en|et|ei|to|tre)\s+)?(fjerdedels?|tredjedels?|tredels?|femtedels?)\s+(?=(?:av\s+)?(?:en\s+)?(?:liter|l|dl|desiliter|kopp|glass|boks|flaske)(?![\wæøå]))/gi, (_, n: string | undefined, d: string) => `${String(+(({ to: 2, tre: 3 }[(n ?? '').toLowerCase()] ?? 1) / (/^fj/i.test(d) ? 4 : /^fe/i.test(d) ? 5 : 3)).toFixed(2)).replace('.', ',')} `).replace(RE_TREKVART, '0,75 ').replace(RE_KVART, '0,25 ').replace(/(?<![\wæøå])halvanne[nt](?=\s+[a-zæøå])/gi, '1,5')
  .replace(/(?<![\wæøå])(en|et|to|tre|fire|fem|\d+)\s+og\s+(?:en|et)\s+halvt?(?=\s)/gi, (_, n: string) => `${{ en: 1, et: 1, to: 2, tre: 3, fire: 4, fem: 5 }[n.toLowerCase()] ?? n},5`)
  .replace(/(?<![\wæøå])(halve|hele)\s+(flask|pakk|pos|koss|kopp|boks|tub|glass)(?:e[nt]|a|et|n)\s+(?=(?:med|av)\s)/gi, (_, h: string, x: string) => `${/^ha/i.test(h) ? (/^g/i.test(x) ? 'et halvt' : 'en halv') : /^g/i.test(x) ? 'et' : 'en'} ${/^(?:kopp|boks|glass)$/i.test(x) ? x : `${x}e`} `)
  .replace(/(?<![\wæøå])hvit(?:en|a)?\s+av\s+(?:(?:et|ett)\s+)?egg(?:et)?(?![\wæøå])/gi, 'eggehvite')
  .replace(/(?<![\wæøå])porsjons?(?:pakke|pose|bit)r?(?=\s+[a-zæøå])/gi, 'stk').replace(/(?<![\wæøå])striper?(?=\s+[a-zæøå])/gi, 'strimmel');
