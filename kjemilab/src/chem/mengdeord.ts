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
  { re: 'teskje(?:er|en)?|ts\\.?', mL: 5, en: 'en teskje', flere: 'teskjeer' }, { re: 'spiseskje(?:er|en)?|ss\\.?', mL: 15, en: 'en spiseskje', flere: 'spiseskjeer' }, { re: 'skje(?:er)?', mL: 15, en: 'en spiseskje', flere: 'spiseskjeer' },
  { re: 'spatel(?:er|skje)?', mL: 0.5, en: 'en spatel', flere: 'spatler' }, { re: '(?:engangs)?pipetter?', mL: 3, en: 'en pipette', flere: 'pipetter' },
  { re: 'skvett(?:er)?', mL: 20, en: 'en skvett', flere: 'skvetter' }, { re: 'slurk(?:er)?', mL: 25, en: 'en slurk', flere: 'slurker' }, { re: 'dash|dæsj', mL: 1, en: 'en dæsj', flere: 'dæsj' }, { re: 'klatt(?:er)?', mL: 1, en: 'en klatt', flere: 'klatter' },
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
const KAR: [string, number][] = [['kopp(?:er)?|glass', 200], ['krus', 250], ['boks(?:er)?', 330], ['flasker?', 500], ['kartong(?:er)?|mugger?|kanner?|boller?|liters?flasker?', 1000], ['gryter?|kjeler?|kasseroller?|kar', 2000], ['bøtter?', 10000]];
export const RE_KAR = KAR.map(([re]) => re).join('|');
/** Flasker med en annen vanlig størrelse enn en halv liter. */
const FLASKE: [RegExp, number][] = [[/klorin|vin(?![a-zæøå])|olje|champagne/i, 750], [/øl(?![a-zæøå])|pils/i, 330]];
export const lesKar = (ord: string, vare = ''): number => (/^flaske/i.test(ord) ? FLASKE.find(([re]) => re.test(vare))?.[1] : undefined) ?? KAR.find(([re]) => new RegExp(`^(?:${re})$`, 'i').test(ord))![1];

/** Én enhet av en drikk eller en frukt (mL): «en cola» er en boks, «en kaffe» en kopp, og en sitron gir omtrent 45 mL saft. */
const ENHET: [RegExp, number][] = [
  [/^(?:sitron)$/, 45], [/^eggehvite$/, 33], [/^eggeplomme$/, 17], [/^(?:lime)$/, 30], [/^(?:appelsin)$/, 80], [/cola|pepsi|brus|sprite|solo|fanta|farris|mineralvann|energidrikk|øl$|pils/, 330], [/kaffe|kakao|sjokolade|^te$|(?:svart|grønn) te|melk|juice|saft/, 200], [/vin$/, 150],
];
export const enhetIvaeske = (navn: string): number | undefined => ENHET.find(([re]) => re.test(navn.toLowerCase()))?.[1];

/** Vanlige pakninger (g). «En pose bakepulver» er 15 g, «en pakke smør» 500 g. */
const PAKKE: Record<SubstanceId, number> = {
  gjaer: 11.5, fersk_gjaer: 50, bakepulver: 15, NaHCO3: 5, sakkarose: 1000, NaCl: 1000, hvetemel: 2000, grovt_mel: 1000, stivelse: 400, smor: 500, margarin: 500, ris: 1000, pasta: 500, havregryn: 1100, brunt_sukker: 500,
  mentos: 37, tyggegummi: 14, sjokolade: 100, mork_sjokolade: 100, kaffe_pulver: 250, kakao: 200, gelatin: 14, vaniljesukker: 80, tannkrem: 100, potetgull: 200, rosiner: 250, tobakk: 20, sitronsyre_H2O: 75, sitronsyre: 75,
};
export const pakkevekt = (id: SubstanceId): number | undefined => PAKKE[id];

/** Gjør om sammensatte mengder til tall og enhet: «halvliter», «en kvart liter», «to og en halv dl». */
export const skrivOmMengder = (t: string): string => t
  .replace(/(?<![\wæøå])(?:(?:en|ei|1)\s+)?halvliter(?:s?flaske)?(?:en)?(?![\wæøå])/gi, '500 mL').replace(/(?<![\wæøå])(?:(?:en|et|1)\s+)?kvart\s?(?=liter|l(?![\wæøå]))/gi, '0,25 ').replace(/(?<![\wæøå])(?:(?:en|et)\s+)?tre\s?kvart\s?(?=liter|l(?![\wæøå]))/gi, '0,75 ')
  .replace(/(?<![\wæøå])(en|et|to|tre|fire|fem|\d+)\s+og\s+(?:en|et)\s+halvt?(?=\s)/gi, (_, n: string) => `${{ en: 1, et: 1, to: 2, tre: 3, fire: 4, fem: 5 }[n.toLowerCase()] ?? n},5`)
  .replace(/(?<![\wæøå])hvit(?:en|a)?\s+av\s+(?:(?:et|ett)\s+)?egg(?:et)?(?![\wæøå])/gi, 'eggehvite');
