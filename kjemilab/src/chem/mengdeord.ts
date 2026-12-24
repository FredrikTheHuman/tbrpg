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
  { re: 'te(?:skje|skei|skjei)(?:er|en|a|ar)?|ts\\.?', mL: 5, en: 'en teskje', flere: 'teskjeer' }, { re: '(?:spise|mat)(?:skje|skei|skjei)(?:er|en|a|ar)?|ss\\.?', mL: 15, en: 'en spiseskje', flere: 'spiseskjeer' }, { re: 'barneskje(?:er)?', mL: 10, en: 'en barneskje', flere: 'barneskjeer' }, { re: 'skje(?:er)?|skei(?:er|ar)?|ske', mL: 15, en: 'en spiseskje', flere: 'spiseskjeer' },
  { re: 'spat(?:el(?:skje(?:er|en|a)?|en)?|ler|lar)', mL: 0.5, en: 'en spatel', flere: 'spatler' }, { re: '(?:engangs)?pipetter?', mL: 3, en: 'en pipette', flere: 'pipetter' },
  { re: 'skvett(?:er)?', mL: 20, en: 'en skvett', flere: 'skvetter' }, { re: 'slurk(?:er)?', mL: 25, en: 'en slurk', flere: 'slurker' }, { re: 'klunk(?:er)?', mL: 25, en: 'en klunk', flere: 'klunker' }, { re: 'pump(?:er|et)?', mL: 1.5, en: 'et pump', flere: 'pump' }, { re: 'sprut(?:er)?', mL: 5, en: 'en sprut', flere: 'spruter' }, { re: 'dash|dæsj', mL: 1, en: 'en dæsj', flere: 'dæsj' }, { re: 'skvis(?:er)?', mL: 5, en: 'en skvis', flere: 'skviser' }, { re: 'klatt(?:er)?', mL: 1, en: 'en klatt', flere: 'klatter' },
  { re: 'erteklump(?:er)?', mL: 0.2, en: 'en erteklump', flere: 'erteklumper' }, { re: 'knappenålshod(?:e|er)', mL: 0.004, en: 'et knappenålshode', flere: 'knappenålshoder' },
  { re: 'never?|håndfull(?:er)?', mL: 50, en: 'en neve', flere: 'never' }, { re: '(?:skru)?kork(?:er)?', mL: 15, en: 'en kork', flere: 'korker' }, { re: 'doseringskopp(?:er)?', mL: 75, en: 'en doseringskopp', flere: 'doseringskopper' },
];
/** En klatt smør eller rømme er en god spiseskje mat. En klatt tannkrem er mindre. */
const MATKLATT = /smør|margarin|rømme|majones|yoghurt|kesam|ketchup|sennep|syltetøy|honning|(?<!tann|hud|hånd|sko|skure|bleke)krem|deig|nutella|ost/i;
export const RE_MAAL = MAAL.map((m) => m.re).join('|');
/** «2 toppede teskjeer» → 17,5 mL. En toppet skje rommer omtrent tre firedeler mer enn en strøken. */
export function lesMaal(ord: string, n: number, topp: boolean, vare = ''): { mL: number; navn: string } {
  const maal = MAAL.find((x) => new RegExp(`^(?:${x.re})$`, 'i').test(ord))!, m = /^klatt/.test(maal.re) && MATKLATT.test(vare) ? { ...maal, mL: 10 } : maal, tall = String(n).replace('.', ',');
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
  [/^(?:sitron)$/, 45], [/^rødbete?r?$/, 75], [/^eggehvit(?:e[rn]?|a)$/, 33], [/^(?:egge)?plomme[rn]?$/, 17], [/^(?:lime)$/, 30], [/^(?:appelsin)$/, 80], [/^jordbær$/, 10], [/^(?:bringebær|bjørnebær|kirsebær|drue)$/, 3], [/^(?:blåbær|solbær|rips|tyttebær)$/, 0.5], [/cola|pepsi|brus|sprite|solo|fanta|farris|mineralvann|energidrikk|øl$|pils/, 330], [/kaffe|kakao|sjokolade|^te$|(?:svart|grønn) te|melk|juice|saft/, 200], [/vin$/, 150],
];
export const enhetIvaeske = (navn: string): number | undefined => ENHET.find(([re]) => re.test(navn.toLowerCase()))?.[1];

/** Vanlige pakninger (g). «En pose bakepulver» er 15 g, «en pakke smør» 500 g. */
const PAKKE: Record<SubstanceId, number> = {
  gjaer: 11.5, fersk_gjaer: 50, bakepulver: 15, NaHCO3: 5, sakkarose: 1000, NaCl: 1000, hvetemel: 2000, grovt_mel: 1000, stivelse: 400, smor: 500, margarin: 500, ris: 1000, pasta: 500, havregryn: 1100, brunt_sukker: 500,
  silikagel: 5, mentos: 37, tyggegummi: 14, sjokolade: 100, mork_sjokolade: 100, kaffe_pulver: 250, kakao: 200, gelatin: 14, vaniljesukker: 80, tannkrem: 100, solkrem: 200, potetgull: 200, rosiner: 250, tobakk: 20, sitronsyre_H2O: 75, sitronsyre: 75,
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
const MAALT = `(?=(?:liter|l|dl|desi(?:liter)?|cl|kilo(?:gram)?|kg|hekto|hg|kopp|glass|boks|flaske|${RE_MAAL}|${RE_KAR})${B})`;
const RE_TREKVART = new RegExp(`${F}(?:(?:en|et|tre|3)\\s+)?(?:tre|3)\\s?kvarte?\\s?${MAALT}`, 'giu'), RE_KVART = new RegExp(`${F}(?:(?:en|et|ei|1)\\s+)?kvarte?\\s?${MAALT}`, 'giu');

/** Små stykker målt med noe man kjenner: «et riskorn stort stykke natrium», «en ertestor bit». Vekta er for et lett metall eller et salt. */
const KORN: [string, string][] = [['riskorn', '0,02'], ['knappenålshode', '0,005'], ['(?:erte?|erteklump)', '0,2']];
const RE_KORN = KORN.map(([re, g]): [RegExp, string] => [new RegExp(`${F}(?:(?:et|ett|en|ei)\\s+)?${re}(?:\\s?-?stor[te]?)(?:\\s+(?:stykke|bit|klump|korn))?(?:\\s+(?:av|med))?\\s+(?=[a-zæøå]{3})`, 'giu'), `${g} g `]);
const riskorn = (t: string): string => (/riskorn|ert|knappenål/i.test(t) ? RE_KORN.reduce((s, [re, g]) => s.replace(re, g), t) : t);
/** Begeret maten selges i (mL): «et beger yoghurt» er 175 mL. */
const BEGER: [RegExp, number][] = [[/^yog/i, 170], [/^sk/i, 160], [/^(?:rømme|kes|creme|crème|cott)/i, 300], [/^(?:pudding|gel)/i, 125], [/^is/i, 100]];
const RE_BEGER = new RegExp(`${F}(?:(en|et|ett|to|tre|fire|\\d+|et halvt?)\\s+)?(?:beger|begre)\\s+(?:med\\s+|av\\s+)?(?=((?:yog|skyr|rømme|kesam|cottage|cr[eè]me fr|pudding|gele|iskrem)\\p{L}*))`, 'giu');
const beger = (t: string): string => t.replace(RE_BEGER, (_, n: string | undefined, vare: string) => `${Math.round((/halv/i.test(n ?? '') ? 0.5 : SMAA[(n ?? 'et').toLowerCase()] ?? +n!) * BEGER.find(([re]) => re.test(vare))![1])} mL `);

/** «8 x 20 mL» er 160 mL, men «3 x 100 mL begerglass» er tre glass. */
const RE_GANGE = /(?<![\wæøå.,·])(\d+)\s*[x×*]\s*(\d+(?:[.,]\d+)?)(?=\s*(?:ml|cl|dl|l|liter|g|gram|mg|kg)(?![\wæøå])(?!\s*(?:\p{L}*beger|\p{L}*kolbe|\p{L}*rør|\p{L}*flaske|\p{L}*glass|målesyl|byrett|pipett)))/giu;
/** «En dott stålull»: så mye som ligger i hånda uten å trykkes sammen. */
const RE_DOTT = /(?<![\p{L}\d])(?:(en|et|ei|to|tre|fire|\d+)\s+)?(?:liten\s+|stor\s+)?(?:dott|tott|tust|tjafs)(?:er)?\s+(?:med\s+|av\s+)?(?=(\p{L}{3,}))/giu;
/** «Kilo sukker» er ett kilo. */
const RE_EN_ENHET = /(?:(\S+)(\s+))?(?<![\p{L}\d])(kilo|kilogram|hekto|liter|desiliter)(?=\s+(?!per\s|pr\s)\p{L}{3})/giu, HAR_TALL = /\d$|^(?:en|et|ett|ei|to|tre|fire|fem|seks|sju|syv|åtte|ni|ti|halv|halvt|halve|kvart|par|noen|hundre|tusen|fjerdedels?|tredjedels?|tredels?|femtedels?|hver|per|pr|mange|flere)$/i;

/** Gjør om sammensatte mengder til tall og enhet: «halvliter», «en kvart liter», «to og en halv dl», «tjuefem». */
export const skrivOmMengder = (t: string): string => tallord(beger(riskorn(t)))
  .replace(/(?<![\wæøå])(e[nt]|ei|ett)\s+halvfull(t?)\s+(?=\p{L}+\s+(?:med\s+)?\p{L})/giu, '$1 halv$2 ') // «et halvfullt glass vann»
  // «CuSO4 5H2O» er ett stoff, og i «en bit på 3 gram» er det grammene som gjelder
  .replace(/(?<=(?:^|\s)\(?[A-Z][A-Za-z0-9()]*),?\s+(?:[·*x×]\s*)?(\d+(?:[.,]\d)?)\s?(?=H2O(?![a-z]))/g, '·$1').replace(/(?<![\wæøå])(?:en|et|ei)\s+(?:bit|klump|klatt|stykke|porsjon|haug|skive|mengde)\s+på\s+(?=(?:ca\.?\s+|omtrent\s+)?\d)/gi, '')
  .replace(/(?:(?<![\wæøå])med\s+(?:en\s+)?)?(?<![\wæøå])(?:konsentrasjon(?:en)?|styrke(?:n)?)\s+(?:(?:på|er|lik|=)\s+)?(?=\d+(?:[.,]\d+)?\s*(?:M|mol|mmol|%|prosent)(?![a-zæøå]))/gi, '')
  .replace(/(?<![\wæøå])is\s?vann(?:et)?(?![\wæøå])/gi, 'iskaldt vann').replace(/(?<![\wæøå])(varmt|koke|kaldt)vann(?:et)?(?![\wæøå])/gi, (_, o: string) => `${/^koke/i.test(o) ? 'kokende' : o} vann`).replace(/(?<![\wæøå])(?:(?:et|ett)\s+)?riskorn\s+(?=[a-zæøå]{3})(?!med\s)/gi, '0,02 g ').replace(/(?<![\wæøå])glas(?=\s)/gi, 'glass').replace(/(?<![\wæøå])ei(t|n)(?=\s)/gi, 'e$1').replace(/(?<![\wæøå])vatn(et)?(?![\wæøå])/gi, 'vann$1')
  .replace(/(?<![\wæøå])(?:(?:en|ei|1)\s+)?halvliter(?:s?flaske)?(?:en)?(?![\wæøå])/gi, '500 mL').replace(/(?<![\wæøå])(?:(en|et|ei|to|tre)\s+)?(fjerdedels?|tredjedels?|tredels?|femtedels?)\s+(?=(?:av\s+)?(?:en\s+)?(?:liter|l|dl|desiliter|kopp|glass|boks|flaske)(?![\wæøå]))/gi, (_, n: string | undefined, d: string) => `${String(+(({ to: 2, tre: 3 }[(n ?? '').toLowerCase()] ?? 1) / (/^fj/i.test(d) ? 4 : /^fe/i.test(d) ? 5 : 3)).toFixed(2)).replace('.', ',')} `).replace(RE_TREKVART, '0,75 ').replace(RE_KVART, '0,25 ').replace(/(?<![\wæøå])halvanne[nt](?=\s+[a-zæøå])/gi, '1,5')
  .replace(/(?<![\wæøå])(en|et|to|tre|fire|fem|\d+)\s+og\s+(?:en|et)\s+halvt?(?=\s)/gi, (_, n: string) => `${{ en: 1, et: 1, to: 2, tre: 3, fire: 4, fem: 5 }[n.toLowerCase()] ?? n},5`)
  .replace(/(?<![\wæøå])(halve|hele)\s+(flask|pakk|pos|koss|kopp|boks|tub|glass)(?:e[nt]|a|et|n)\s+(?=(?:med|av)\s)/gi, (_, h: string, x: string) => `${/^ha/i.test(h) ? (/^g/i.test(x) ? 'et halvt' : 'en halv') : /^g/i.test(x) ? 'et' : 'en'} ${/^(?:kopp|boks|glass)$/i.test(x) ? x : `${x}e`} `)
  .replace(/(?<![\wæøå])hvit(?:en|a)?\s+av\s+(?:(?:et|ett)\s+)?egg(?:et)?(?![\wæøå])/gi, 'eggehvite')
  .replace(RE_GANGE, (_, a: string, b: string) => String(+(+a * +b.replace(',', '.')).toFixed(3)).replace('.', ',')).replace(RE_EN_ENHET, (h, foran: string | undefined, rom: string | undefined, enhet: string) => (foran && HAR_TALL.test(foran) ? h : `${foran ?? ''}${rom ?? ''}1 ${enhet}`))
  .replace(/(?<=\p{L}\)?\s*)\s(?:p\.\s?a\.?|pro anal(?:ysi|yse)|puriss\.?|purum)(?=\s|,|$)/giu, '') // renhetsgraden på flasken
  .replace(RE_DOTT, (_, n: string | undefined, vare: string) => `${String((SMAA[(n ?? 'en').toLowerCase()] ?? +n!) * (/^bom|^vatt/i.test(vare) ? 0.5 : 1)).replace('.', ',')} g `)
  .replace(/(?<![\wæøå])(?:lit(?:en|a)|lille)\s+(?:skje|skei|ske)(?=\s)/gi, 'teskje').replace(/(?<![\wæøå])stor\s+(?:skje|skei|ske)(?=\s)/gi, 'spiseskje')
  .replace(/(?<![\wæøå])porsjons?(?:pakke|pose|bit)r?(?=\s+[a-zæøå])/gi, 'stk').replace(/(?<![\wæøå])striper?(?=\s+[a-zæøå])/gi, 'strimmel');
