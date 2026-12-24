/** Nynorsk til bokmål, så resten av tolken bare trenger én skrivemåte. */
const NYNORSK: Record<string, string> = { kva: 'hva', korleis: 'hvordan', kvifor: 'hvorfor', kvar: 'hvor', ikkje: 'ikke', eg: 'jeg', frå: 'fra', noko: 'noe', nokre: 'noen', mykje: 'mye', vatn: 'vann', vatnet: 'vannet', saltvatn: 'saltvann', begerglas: 'begerglass', lagar: 'lager', blandar: 'blander', varmar: 'varmer', kokar: 'koker', tek: 'tar', gjer: 'gjør', hellar: 'heller', løyser: 'løser', løys: 'løs', ver: 'vær', dersom: 'hvis', viss: 'hvis' };
const RE_NYNORSK = new RegExp(`(?<![\\p{L}\\d])(?:${Object.keys(NYNORSK).join('|')})(?![\\p{L}\\d])`, 'giu');
/** «Tett kolben (med en propp)» er å sette proppen i den. */
const TETT = /(?<![\p{L}])(?:tette?|(?:lukke?|steng(?:e)?)(?=.*\smed\s))\s+(?:igjen\s+|til\s+)?(\p{L}+(?:\s\d)?)(?:\s+med\s+(?:en\s+|ei\s+)?(\p{L}*propp|kork))?(?=\s*(?:$|[,.]|og\s))/iu;
export const bokmaal = (t: string): string => t.replace(RE_NYNORSK, (x) => (NYNORSK[x.toLowerCase()] ?? x)).replace(TETT, (_, x: string, p?: string) => `sett ${p ?? 'propp'} i ${x}`);

/** Ordene setningstolken kjenner som ikke er stoffer eller utstyr: handlinger, preposisjoner og fyllord. Bokmål først, så dialekt, nynorsk og vanlige skrivefeil. */
import { RE_KAR, RE_MAAL } from '../chem/mengdeord.ts';

export type Handling = 'legg' | 'hell' | 'hent' | 'bruk' | 'lag' | 'bland' | 'løs' | 'varm' | 'smelt' | 'kjøl' | 'tenn' | 'rør' | 'blås' | 'fortynn' | 'titrer' | 'fyll' | 'mål' | 'annet';

/** Handlingene. «Legg» setter noe ned i det som står der, «hell» tømmer noe over det, og «hent» samler ting som skal brukes etterpå. */
const VERB: [string, Handling][] = [
  ['sleng|slenge|slenger|slengte|kastet|puttet|slapp|satte|hold|holde|holder|legg|legge|legger|leggje|legges|putt|putte|putter|puttes|slipp|slippe|slipper|slippes|dypp|dyppe|dypper|dyppes|sett|sette|setter|settes|kast|kaste|kaster|kastes|hiv|hive|hiver|stikk|stikke|stikker|senk|senke|senker|plasser|plassere|plasserer|plump|plumpe|dropp|droppe|dropper|dump|dumpe|dumper|stapp|stappe|ha|haes|hatt|has|ligge|bløtlegg|trekk|trekke|trekker|smøre|smører|smurte', 'legg'],
  ['helte|tilsatte|dryppet|strødde|hell|helle|heller|helles|hæll|hælle|hæller|hel|tilsett|tilsette|tilsetter|tilsettes|tilsatt|drypp|dryppe|drypper|dryppes|strø|strøs|strør|dryss|drysse|drysser|drysses|sprut|sprute|spruter|spray|spraye|sprayer|sprøyt|sprøyte|sprøyter|skvis|skvise|skviser|skvett|skvette|skvetter|press|presse|presser|klem|klemme|skyll|skylle|skyller|spyl|spyle|spyler|øs|øse|øser|pøs|kjør|kjøre|kjører|pipetter|pipettere|pipetterer|pipettér|send|overfør|overføre|overfører|led|lede|leder|boble|bobl|add|pour|spe|bland inn|krydre', 'hell'],
  ['tok|hentet|fant|ga|fikk|kjøpte|kjøp|kjøpe|kjøper|henta|trengte|ta|tar|tas|tek|tak|hent|hente|henter|hentes|finn|finne|finner|gi|gir|få|trenger|treng|trengs|trenge|skaff|skaffe|bestill|klipp|klippe|klipper|klippes|skjær|skjære|skjærer|kutt|kutte|kutter|del|dele|deler|riv|rive|river|knus|knuse|knuser|knuses|mos|mose|moser|smuldr|smuldre|smuldrer|smuler|skrap|skrape|skraper|rasp|raspe|rasper|brekk|knekk|knekke|mal|male|spiss|spisse|skrell|get|take|grip|plukk|plukke|vei|veie|veier|veies|veg', 'hent'],
  ['brukte|bruk|bruke|bruker|brukes|brukar', 'bruk'],
  ['lagde|lag|lage|lager|lages|laga|dyrk|dyrke|dyrker|gro|framstill|framstille|produser|produsere', 'lag'],
  ['møter|møte|møtes|reagerer|reagere|bland|blande|blander|blandes|blandet|miks|mikse|mikser|kombiner|kombinere|visp|vispe|visper|mix', 'bland'],
  ['oppløst|løste|løs|løse|løser|løses|løys|oppløs|oppløse|oppløses|dissolve', 'løs'],
  ['varm|varme|varmer|varmes|varmar|oppvarm|oppvarmes|kok|koke|koker|kokes|hett|damp|dampe|inndamp|inndampe', 'varm'], ['smelt|smelte|smelter|smeltes', 'smelt'],
  ['kjøl|kjøle|kjøler|kjøles|avkjøl|avkjøle|avkjøles|nedkjøl', 'kjøl'], ['tenn|tenne|tenner|tennes|antenn|antenne|antenner|antennes|brenn|brenne|brenner|brennes|fyr|fyre', 'tenn'],
  ['rørte|rør|røre|rører|røres|rist|riste|rister|ristes|sving|svinge|virvle', 'rør'], ['blås|blåse|blåser|blåses|pust|puste|puster', 'blås'],
  ['fortynn|fortynne|fortynner|fortynnes', 'fortynn'], ['titrer|titrere|titrerer|titreres|titrér', 'titrer'], ['fyll|fylle|fyller|fylles', 'fyll'],
  ['mål|måle|måler|måles|sjekk|sjekke|sjekker|test|teste|tester|undersøk|undersøke|avles|noter|registrer', 'mål'],
  ['filtrer|filtrere|filtrerer|filtreres|sil|sile|dekanter|dekantér|dekantere|avkalk|avkalke|avkalkes|tøm|tømme|tømmer|tømmes|vask|vaske|vasker|rens|rense|rydd|rydde|fjern|fjerne|fjerner|slett|slukk|slukke|slukker|slokk|slå|skru|åpne|åpner|lukk|lukke|steng|koble|kobl|kople|kobler|puss|pusse|pusser|tørk|tørke|tørker|gni|gnikke|fukt|fukte|luft|lufte|merk|merke|bøy|bøye|løft|løfte|vent|vente|velg|velge|vis|vise|viser|snu|tipp|velt|nullstill|tarer|se|ser|still|stille|stiller|juster|øk|øke|skift|flytt|flytte|flytter|heng|henge|henger|løsne|start|starte|stopp|stoppe|kjenn|lukt|lukte|spis|spise|drikk|drikke|smak|smake|nøytraliser|nøytralisere|elektrolyser|pump|sveiv', 'annet'],
];
export const HANDLING = new Map<string, Handling>(VERB.flatMap(([l, h]) => l.split('|').map((x): [string, Handling] => [x, h])));
/** Ord som er en handling foran det som skal brukes, og ellers et stoff: «smør litt vaselin på glasset», men «smør og mel». */
export const OGSAA_STOFF = new Map<string, Handling>([['smør', 'legg']]);
/** Handlinger på to eller flere ord. */
export const HANDLINGSFRASER: [RegExp, Handling][] = [
  [/^hvordan\s+(?:lager|lage|får)\s+(?:jeg|vi|man|du|eg|æ|en)(?:\s+til)?(?=\s|$)/, 'lag'], [/^hvordan\s+blander\s+(?:jeg|vi|man|du|eg|æ|en)(?=\s|$)/, 'bland'], [/^(?:ta|tar|finn|les av)\s+(?=(?:temperatur|temp|ph|vekt|volum)(?:en|et|a)?(?:\s|$))/, 'mål'],
  [/^(?:sett|skru|slå)\s+på\s+(?:varmen?|fyr)\s+(?:under|på|til|i)(?=\s)/, 'varm'], [/^(?:ta|tar)\s+(?:bort|vekk)(?=\s|$)/, 'annet'], [/^(?:spe|spe(?:r|es)|fyll|fylle|fyller|fortynn|fortynne|fortynner)\s+(?:på|opp|ut|videre)(?=\s+med\s)/, 'fyll'],
  [/^(?:sett(?:e|er)?|få|ta|tar)\s+(?:fyr|ild)\s+(?:på|i)(?=\s|$)/, 'tenn'], [/^(?:fyr|tenn(?:e|er)?|antenn(?:e|er)?|brenn(?:e|er)?)\s+(?:på|opp|løs|av)(?=\s|$)/, 'tenn'], [/^(?:vei|veie|veier|mål|måle|måler)\s+(?:opp|ut|av|inn)(?=\s|$)/, 'hent'],
  [/^(?:ta|tar|sett|finn|hent|klipp|skjær|kutt|riv|del|mal|bryt)(?:e|er|te)?\s+(?:fram|frem|opp|av|løs|ut)(?=\s|$)/, 'hent'], [/^(?:rør|bland|miks|visp)(?:e|er)?\s+(?:sammen)(?=\s|$)/, 'bland'], [/^(?:hell|heller|helle|ha)\s+sammen(?=\s|$)/, 'bland'], [/^slå\s+(?:sammen)(?=\s|$)/, 'bland'],
  [/^(?:trekk|trekke|trekker)\s+(?:ut|av)(?=\s|$)/, 'annet'], [/^slå\s+(?:i|oppi|opp i|over|på)(?=\s+(?:\d|litt|en |et |noe))/, 'hell'], [/^(?:varm|kok|hett|damp|smelt)(?:e|er)?\s+(?:opp|inn|ut)(?=\s|$)/, 'varm'],
  [/^(?:spør|spurte|spurde|ber|ba|bad)\s+(?:om|etter)(?=\s|$)/, 'hent'],
  [/^(?:har|fins|finnes|finst|fås)\s+(?:dere|du|de|det|dokker|laben)(?:\s+(?:noe|noen|litt|noko))?(?=\s|$)/, 'hent'], [/^(?:er|står) det (?:noe|noen|litt)(?=\s|$)/, 'hent'],
];
/** Småord etter verbet som hører til handlingen. */
export const PARTIKKEL = new Set('opp ut ned inn av bort fram frem om rundt sammen godt vekk løs'.split(' '));

export type Prep = 'i' | 'med' | 'fra' | 'for' | 'av' | 'gjennom' | 'mellom' | 'under' | 'uten';
export const PREPFRASER: [RegExp, Prep][] = [
  [/^(?:uten|utan|unntatt|bortsett fra|i stedet for|istedenfor|istedet for|i staden for|heller enn)(?=\s|$)/, 'uten'], // står først, så «i stedet for» ikke leses som «i»
  [/^(?:helt |rett )?(?:oppå |øverst |på )(?:toppen|topp|oversiden)(?: av)?(?=\s|$)/, 'i'], [/^(?:helt )?(?:nederst )?(?:i|på) (?:bunnen|botnen)(?: av)?(?=\s|$)/, 'i'], [/^(?:oppå|oppi|nedi|uti|innpå|nedpå|oppå|ovenpå|utover|borti)(?=\s|$)/, 'i'],
  [/^(?:opp|ned|ut|inn|over|bort|nedover|rett|midt|helt)\s+(?:i|på|over|til)(?=\s|$)/, 'i'], [/^(?:i|på|over|til|mot|ved|inni|te|ti)(?=\s|$)/, 'i'],
  [/^(?:sammen med|ilag med|saman med)(?=\s|$)/, 'med'], [/^(?:med|me|m\/)(?=\s|$)/, 'med'], [/^(?:ut av|opp av|ifra|frå|fra)(?=\s|$)/, 'fra'], [/^(?:for|hos)(?=\s|$)/, 'for'], [/^(?:av|a|tå)(?=\s)/, 'av'], [/^gjennom(?=\s|$)/, 'gjennom'], [/^mellom(?=\s|$)/, 'mellom'], [/^under(?=\s|$)/, 'under'],
];
/** «Ta 20 g sand, uten vann, bare …»: her er det slutt på det som ikke skal med. */
export const BARE = /^(?:bare|kun|berre|men)$/;
export const NEKT = /^(?:(?:du |vi |jeg )?(?:ikke|ikkje|aldri|itj|ikkj) (?:bruk|ta|ha|tilsett|hell|bland)(?: i| oppi)?|ikke noe|ikke noen|ikke|ikkje)(?=\s|$)/;
export const KONJ = /^(?:og|samt|pluss|and|samt|\+|&|òg)$/;

/** «Halvfullt», «tre kvart fullt»: hvor mye av glasset som skal fylles. */
export const FYLLGRAD = /^(?:(?:halv|(?:tre ?)?kvart ?)(?:veis|fullt?|fulle)|(?:opp |helt )?til (?:streken|målestreken|merket))(?=\s|$)/;
/** Uttrykk uten innhold for laben. De telles i hele fraser, for «i» og «til» alene betyr noe. */
/** Steder ingen har i en lab. De leses før «bad» og «ovn» blir til utstyr, og laben sier fra om dem. */
export const STEDER = /^(?:fra (?:badet|badetommet|vasken|toalettet|vaskerommet)|i (?:steke)?ovnen)(?=\s|[,.;]|$)/;
/** Alt brenner i luft, så der sier ordene ingenting nytt. */
export const I_LUFT = /^i (?:vanlig |ren |fri )?luft(?:a|en)?(?=\s|[,.;]|$)/;
export const FYLLFRASER: RegExp[] = [
  FYLLGRAD, /^(?:helt )?full(?= med\s|$)/, /^(?:helt )?(?:ned|øv)erst(?=\s|[,.;]|$)/,
  /^(?:for eksempel|det vil si|også kalt|for ordens skyld|for moro skyld)(?=\s|$)/,
  // Overskriften, klokka og den som har sagt det: «Oppgave 3: løs …», «kl 10 skal vi …», «læreren sa at vi skulle …»
  /^(?:oppgave|steg|trinn|punkt|forsøk|øvelse|runde|spørsmål)(?: nr)? \d+(?: ?[a-d])?(?= [:.,)]| \p{L}|$)/u, /^(?:kl|klokka|klokken) \d+(?:[.:]\d+)?(?=\s|$)/, /^(?:sa|sier|mente|mener|skrev|skriver|ba oss om|står)(?: at)(?=\s)/,
  /^(?:vær så (?:snill|god)|er du snill|hvis (?:det går|du vil|du kan|du har)|om (?:du vil|du kan|mulig|det går)|så (?:du )?(?:kan|snill))(?: å)?(?=\s|$)/, /^(?:til|på) slutt(?:en)?(?=\s|$)/, /^i så fall(?=\s|$)/, /^(?:i tillegg|for seg selv|med en gang|en gang til|om gangen|av gangen|til sammen|på nytt|på en gang|så fort som mulig|så mye som mulig|hele tiden|hele tida|på forhånd)(?=\s|$)/,
  /^(?:fra|på|i|til) (?:peisen|ovnen|butikken|kjøkkenet|springen|krana|kranen|apoteket|skapet|kjemikalieskapet|kjøleskapet|fryseren|hylla|hyllen|laben|labben|hagen|stranda|stranden|skogen|naturen|havet|garasjen|boden|kiosken|bensinstasjonen|freia|tine|plantasjen|rema|kiwi|pakken|posen|boksen|tuben|esken)(?=\s|$)/,

  // Det man venter å få: «så vi får slim». Laben ser selv hva som blir laget
  /^(?:så|slik at|sånn at|for å) (?:(?:vi|jeg|man|du|det) )?(?:får|få|blir|bli|lage)(?: vi| det)? (?:en |et |litt )?[^\s\d,.;]+(?=\s*(?:$|[,.;]))/,
  /^(?:lurer|lurte|lure) på(?: om)?(?=\s|$)/, /^i (?:det |ett og )?(?:samme|same) (?:glass(?:et)?|beger(?:et)?|kolben?|skåla?)(?=\s|$)/,
  /^på (?:en |ei )?(?:finger(?:en|tuppen)?|hånda|hånden|skjea|skjeen|spatelen)(?=\s|$)/,
  /^(?:på (?:størrelse|storleik) med|(?:så )?stor[et]? som) (?:en |et |ei )?\S+/, /^i (?:en |et )?(?:liten |stor )?(?:haug|bunke|dunge|ring|rad)(?=\s|$)/,
  /^til (?:et )?(?:fint |finere )?(?:pulver|støv|mel|smuler|mos)(?=\s|$)/,
  /^(?:har|får|vil|kan) (?:lyst til|lov til|gjerne)(?: å)?(?=\s|$)/, /^(?:har lyst på|kunne tenke (?:meg|oss)|tenkte|tenker)(?: å)?(?=\s|$)/, /^hva skjer(?: det)?(?: nå)? (?:hvis|når|om|viss)(?=\s|$)/, /^(?:hvis|når|om|viss|dersom) (?:jeg|vi|man|du|eg|en|eleven)(?=\s|$)/, /^i (?:små)?(?:biter|bitar|stykker|terninger|skiver|strimler|småbiter|småbitar|deler|halve)(?=\s|$)/, /^i to(?=$| og | ,| ;)/,
  /^med (?:en |ei |et )?(?:skje|spatel|glasstav|pinsett|tang|digeltang|dråpeteller|sugerør|hånda|hånden|fingrene|hendene|engangspipette|dråpepipette|gaffel|trakt)(?=\s|$)/, /^(?:for å se|så (?:får|skal|kan) vi se|og se)(?: hva som skjer| (?:om|hva|hvordan|hvor|hvilken|at|når) (?:(?!(?:og|så|men) )[^,.;])*)?(?=\s|$)/, /^(?:se|ser) (?:hva som skjer|om det (?:(?!(?:og|så|men) )[^,.;])*)(?=\s|$)/, /^er det (?:mulig|lov) å(?=\s|$)/, /^går det an å(?=\s|$)/,
];
/** Det som sier hvor lenge eller når. Laben gjør det ikke av seg selv, så det må sies fra om. */
/** Leddsetninger som sier hvorfor. De endrer ikke hva som skal gjøres. Står det en mengde i dem, kan det likevel være noe å gjøre. */
export const HVORFOR = /^(?:må til )?(?:for at|slik at|sånn at|så at|fordi)(?:\s(?!(?:og|så|men)\s)[^\s,.;:\d]+)+(?=\s|$)|^må til(?=\s|$)/;
/** Verbformen som har noen foran seg: «mamma tok», «hver gruppe henter». «Ta» og «hentes» har det ikke. */
export const BOYD = /^(?!(?:møter|reagerer|er|har|blir|var)$)(?:.*[^e]?(?:er|ar)|.+(?:te|et|de)|tok|ga|fikk|fant|slapp|spør|spurte|ber|ba|vil|får|trenger)$/;
/** Ord som viser at det neste sier nøyaktig hva det forrige var: «brus, typ Sprite», «flekkfjerner av typen Vanish». */
export const ALTSA = /^(?:altså|sånn|sånt|typ|type|typen|merket|merke|dvs|kalt|også kalt|det vil si|for eksempel|f\.?eks|eks|nemlig|gjerne|helst)$/;
/** Et sted eller et formål utenfor laben: «på salaten», «i brøddeigen», «fra pappas bod». Bestemt form viser at det er noe man alt har. */
export const BESTEMT_FORM = /^.{3,}(?:en|et|a|ene|ane|erne|enne)$/;
/** Eieren foran: «pappas bod», «min hage». */
export const EIER = /^(?:min|mitt|mi|mine|din|ditt|di|dine|sin|sitt|si|sine|vår|vårt|våre|hans|hennes|deres|.{3,}s)$/;
/** Egenskaper laget med endelse, så de kan kjennes uten å stå i lista: «sukkerfri», «skummende», «blåaktig». */
export const EGENSKAPSFORM = /^.{2,}(?:fri|fritt|frie|holdig|holdige|rik|aktige?|ende|lige?|ske|iske?)$/;
/** Et ord for mange stoffer. Laben kan ikke velge, så den spør, med de vanligste å velge mellom. */
const KLASSE: [RegExp, string, string, string[]][] = [
  [/^(?:syr(?:e|a|en|er)|(?:(?:noe|litt) (?:(?:som )?(?:er|smaker) )?)?surt?|acid)$/, 'Hvilken syre', '«50 mL 0,1 M saltsyre» eller «20 mL eddik»', ['50 mL 0,1 M saltsyre', '20 mL eddik', '5 g sitronsyre', '20 mL 1 M svovelsyre']],
  [/^(?:bas(?:e|en|er)|(?:(?:noe|litt) (?:(?:som )?er )?)?basisk|lut|luta|luten)$/, 'Hvilken base', '«50 mL 0,1 M natriumhydroksid» eller «2 g natron»', ['50 mL 0,1 M natriumhydroksid', '2 g natron', '20 mL ammoniakk', '5 g natriumkarbonat']],
  [/^metall(?:et|er)?$/, 'Hvilket metall', '«2 g sink» eller «3 cm magnesiumbånd»', ['2 g sink', '3 cm magnesiumbånd', '2 g jern', '2 g kobber']],
  [/^gass(?:er)?$/, 'Hvilken gass', '«50 mL oksygen» eller «100 mL karbondioksid»', ['50 mL oksygen', '100 mL karbondioksid', '50 mL hydrogen']],
  [/^indikator(?:en|er)?$/, 'Hvilken indikator', '«3 dråper fenolftalein» eller «3 dråper bromtymolblått»', ['3 dråper fenolftalein', '3 dråper bromtymolblått', '5 mL rødkålsaft', '3 dråper metyloransje']],
  [/^alkohol(?:en|er)?$/, 'Hvilken alkohol', '«20 mL etanol» eller «20 mL propan-1-ol»', ['20 mL etanol', '20 mL metanol', '20 mL propan-1-ol']],
  [/^salter$/, 'Hvilket salt', '«5 g natriumklorid» eller «2 g kaliumnitrat»', ['5 g natriumklorid', '2 g kaliumnitrat', '2 g kobbersulfat']],
  [/^(?:(?:mettet|fortynnet|konsentrert|sterk|svak|vandig) )?løsning$/, 'Hvilken løsning', '«50 mL 0,1 M kobbersulfat»', ['50 mL 0,1 M kobbersulfat', '50 mL 0,1 M natriumklorid']], [/^væske$/, 'Hvilken væske', '«100 mL vann»', ['100 mL vann', '50 mL etanol', '50 mL eddik']],
  [/^pulver$/, 'Hvilket pulver', '«2 g natron»', ['2 g natron', '5 g potetmel', '2 g kobber(II)oksid']], [/^oksid(?:er)?$/, 'Hvilket oksid', '«2 g kobber(II)oksid»', ['2 g kobber(II)oksid', '2 g kalsiumoksid', '2 g jern(III)oksid']], [/^ester(?:en|er)?$/, 'Hvilken ester', '«10 mL etyletanoat»', ['10 mL etyletanoat']],
];
export const klasse = (ord: string): { sporsmaal: string; mente: string[] } | undefined => { const x = KLASSE.find(([re]) => re.test(ord.toLowerCase())); return x && { sporsmaal: `${x[1]}? Skriv for eksempel ${x[2]}.`, mente: x[3] }; };
export const TILLEGG: RegExp[] = [
  /^(?:mens|imens) (?:det|den|de|alt|\p{L}+(?:en|et|a|ene)) (?:(?:er|blir|står) \p{L}+|\p{L}+r)(?=[\s,.;]|$)/u, // «mens vannet koker»
  /^(?:helt )?til (?:det|den|de|alt|væsken|løsningen|vannet|blandingen|fargen|boblene?|bruset|skummet) [^,.;]*?(?=\s(?:og|så)\s|[,.;]|$)/, /^(?:over natt[ae]n?|natta over|til i morgen|hele natt[ae]n?)(?=\s|$)/, /^(?:i|etter|om) (?:cirka |ca\.? |omtrent |minst )?(?:en|et|ett|to|tre|fire|fem|ti|noen|et par|\d+) (?:sekund(?:er)?|minutt(?:er)?|min|sek|time[r]?|timar|dager?|døgn|uke[r]?)(?=\s|$)/, /^en stund(?=\s|$)/,
];

const FYLL = new Set(`jeg eg æ e du vi mi han hun ho hen dere dokker dykk man oss meg deg seg selv sjøl mæ dæ kan kunne kain vil ville skal skulle ska må måtte bør burde får fikk la lar går prøv prøve prøver ønsker ønske begynn begynner blir ble er var har hadde være vært vil vill
eleven elevene eleva læreren lærer lærarinna mamma pappa mor far barna barnet ungene ungen gutten jenta broren søsteren bestemor bestefar vennen sønnen datteren klassen gruppa gruppen noko vennligst please takk gjerne snill god hei hallo heisann ok okei okay ja jo nei oi æsj jaja altså liksom egentlig kanskje visst bare berre kun da nå no så først deretter etterpå også forsiktig forsiktigt sakte langsomt rolig raskt fort kjapt godt skikkelig helt veldig ganske igjen der her hit dit sånn slik slikt sånt å at som om opp ned inn fram frem bort rundt sammen ut ekstra
dråpevis porsjonsvis gradvis pent ordentlig nøye straks snart akkurat nettopp faktisk rett oppi videre vekk hvis når viss dersom ikke-så fullt ferdig klar klart lyst denne dette disse sin sitt sine si min mitt mine mi din ditt dine vår vårt våre annen annet andre samme sist siste neste stund gang ganger liter? to-tre selve egen eget egne vanlig vanlige vanleg både enten enda ennå til å-bruke bruke-litt følgende deres eventuelt evt gjør gjøre gjort gjerne-litt the a an of to then now some again well`.split(/\s+/));
export const erFyll = (l: string): boolean => FYLL.has(l);
export const PRONOMEN = /^(?:den|det|dem|de|dei|dette|disse|denne|alt|alle|begge|blandingen|blandinga|løsningen|løsninga|innholdet|resten|alt sammen)$/;

/** Beholdere fra kjøkkenet som laben ikke har. Et glass som er stort nok, gjør samme nytten. */
export const BEHOLDER: [RegExp, string][] = [
  [/^bøtt(?:e|a|en|er)$|^spann(?:et)?$/, 'bøtte'], [/^boll(?:e|en|er)$|^bakebolle(?:n)?$|^glassbolle(?:n)?$/, 'bolle'], [/^krukk(?:e|a|en)$/, 'krukke'], [/^vase(?:n)?$/, 'vase'], [/^ballong(?:en|er)?$/, 'ballong'], [/^kasserolle(?:n|r)?$/, 'kasserolle'], [/^gryt(?:e|a|en)$/, 'gryte'], [/^kjele(?:n)?$/, 'kjele'],
  [/^(?:steke)?pann(?:e|a|en)$/, 'panne'], [/^mugge(?:n|a)?$/, 'mugge'], [/^kann(?:e|a|en)$/, 'kanne'], [/^termos(?:en)?$/, 'termos'], [/^(?:sylte(?:tøy)?|norges)glass(?:et)?$/, 'syltetøyglass'], [/^krus(?:et)?$/, 'krus'], [/^balje(?:n|a)?$/, 'balje'], [/^(?:bade)?kar(?:et)?$/, 'kar'], [/^dunk(?:en)?$/, 'dunk'], [/^tank(?:en)?$/, 'tank'], [/^vask(?:en)?$|^vaskekummen$/, 'vask'], [/^flask(?:e|a|en)$/, 'flaske'], [/^boks(?:en)?$/, 'boks'], [/^(?:plast|fryse|zip(?:lock)?-?|brød)?pose(?:n)?$/, 'pose'], [/^vannkoker(?:en)?$/, 'vannkoker'], [/^kaffe(?:trakter|koker)(?:en)?$/, 'kaffetrakter'],
];
/** «Shotglass» og «ølglass» er glass, også når ingen har tenkt på akkurat det. Stoffene («vannglass») og glassene laben har, er lest før dette. */
export const beholder = (l: string): string | undefined => BEHOLDER.find(([re]) => re.test(l))?.[1] ?? /^(\p{L}{2,}glass)(?:et)?$/u.exec(l)?.[1];

// ---------------------------------------------------------------- mengder

export const RE_MAALORD = new RegExp(`^(?:${RE_MAAL})$`, 'i');
export const RE_KARORD = new RegExp(`^(?:${RE_KAR})$`, 'i');
/** Enheter som alltid er en mengde, også uten stoffet rett bak. */
export const ENHET = new RegExp(`^(?:ml|milliliter|cm\\^?3|ccm|kubikk|cl|centiliter|dl|desiliter|desi|liter|l|[μµu]l|gram|gr|g|mg|milligram|kilogram|kilo|kg|hg|hekto|mmol|mol|dråp(?:e|er|a|ar)|dråpene|dr|drops|cm|centimeter|mm|${RE_MAAL})$`, 'i');
/** Pakninger og stykker: bare en mengde når stoffet står rett bak. */
export const PAKNING = /^(?:pose[r]?|dott(?:er)?|tott(?:er)?|tust(?:er)?|pakke[r]?|pk|pakning(?:er)?|eske[r]?|tube[r]?|stk|stykk(?:e|er|a)?|skive[r]?|ark|blad(?:er)?|bit(?:er|ar|en)?|klump(?:er)?|stripe[r]?|strim(?:mel|ler)|plate[r]?|tråd(?:er)?|stang|stenger|korn|krystall(?:er)?|tablett(?:er)?|porsjon(?:er)?|porsjons(?:pakke|pose)[r]?|isbit(?:er)?|båt(?:er)?|terning(?:er)?|rute[r]?|fedd|del|deler)$/i;
export const TALLORD = /^(?:en|ei|ett|et|ein|eit|to|tre|fire|fem|seks|sju|syv|åtte|ni|ti|elleve|tolv|femten|tjue|tretti|førti|femti|hundre|halv|halvt|halve|noen|nokre|par)$/;
export const TALL = /^(?:\d+(?:[.,]\d+)?|\d+\/\d+)$/;
export const OMTRENT = /^(?:ca|cirka|sirka|omtrent|omlag|rundt|sånn|cirka|nesten|drøyt|knapt|minst|høyst|maks|circa|akkurat|nøyaktig|totalt)$/;
/** Det man gjør rent med. Som formål («for å vaske») er det ikke en ordre til laben. */
export const RENS = /^(?:vask|skyll|rens|rengjør|skrubb|tøm|fjern|puss|tørk|rydd|desinfiser|avkalk)/i;
/** En flamme som gir varme, men som laben ikke varmer med. */
export const LYS = /^(?:(?:et|en|ett|noen|to|tre) )?(?:te|stearin|kubbe|kron|grav|voks)?lys(?:et|ene)?$/i;
/** Selges som en pakning eller er et apparat, men etter «i» er det noe å ha i: «i en pose med fenolrødt», «i vannkokeren». */
export const ETTER_I = /^(?:pose|vannkoker|kaffetrakter|bøtte|balje|kar)$/;
/** Ord foran en enhet: «en god klunk», «3 store skjeer». */
export const GRAD = /^(?:toppet|toppede|toppa|strøken|strøkne|strøket|store|stor|stort|svær|svære|diger|liten|lita|lite|små|god|gode|godt|drøy|knapp|rund|full|fullt|fulle|hel|helt|hele|halv|halvt|ny|nytt|(?:kjempe|bitte|ør|mikro)(?:liten|lita|lite|små)|bitte|veldig|skikkelig|høyt?|høye)$/;
/** Grader som ikke sier noe om hvor mye det er, og som mengdetolken ikke leser. */
export const SKRYT = /^(?:(?:kjempe|bitte|ør|mikro)(?:liten|lita|lite|små)|bitte|veldig|skikkelig|høyt?|høye|svær|svære|diger|ny|nytt|hel|helt|hele)$/i;
export const UBESTEMT = /^(?:litt|litegrann|litegranne|noe|noko|noen|nokre|masse|mye|mykje|mer|meir|nok|bittelitt|overskudd|smule)$/;

/** Ord som beskriver stoffet, og som mengdetolken i chem/parse.ts leser. */
export const EGENSKAP = /^(?:kokende|kokvarmt?|glovarmt?|varmt?|varme|lunkent?|lunka|lunken|iskaldt?|iskalde?|kaldt?|kalde|romtemperert|konsentrert|kons|konsentrerte|fortynna|fortynnet|fortynnede|sterk|sterkt|svak|svakt|mettet|metta|vandig|fast|flytende|smelta|smeltet|vannfri|vannfritt|tørr|tørt|tørka|tørket|rent?|reine?|reint|rusten|rustent|rustne|knust|knuste|malt|finmalt|finknust|pulverisert|destillert|ionebyttet|deionisert|kokt|kokte|råt?|rå|fersk|ferske|ferskt|vått|våt|gammel|gammelt|gamle|vanlig|vanleg|hjemmelaget|ekte|økologisk|norsk|fin|fint|fine|grov|grovt|grove|hvit|hvitt|kvit|kvitt|svart|sort|rød|rødt|raud|raudt|gul|gult|grønn|grønt|blå|blått|brun|brunt|oransje|klar|klart|søt|søtt|sur|surt|naturell|usaltet|saltet|absolutt|teknisk|rør|tynn|tynt|tykk|tykt|lett|liten|lita|lite|stor|stort|store|små|høy|høyt|høye|smal|smalt|bred|bredt|halv|hel|hele|løs|vill|billig|kunstig|skolens)$/;
export const EGENSKAP_BAK = /^(?:pulver|pulveret|plater|pastiller|flak|kuler|tabletter|stenger|granulat|granuler|krystaller|krystall|biter|bit|spon|pellets|perler|løsning|løsninga|løsningen|oppløsning|band|bånd|tråd|folie|plate|ull|korn|klump|stang|støv|gass|gassen|(?:hemi|mono|di|tri|tetra|penta|heksa|hepta|okta|nona|deka)hydrat|vannfri|vannfritt|\((?:aq|s|l|g)\))$/;

/** Egenskaper som også skrives etter navnet: «svovelsyre konsentrert», «vann varmt». */
export const ETTERSTILT = /^(?:konsentrert|kons|fortynna|fortynnet|mettet|flytende|fast|knust|kokende|varmt|kaldt|lunkent|smeltet|smelta|rent?|tørrt?|tørt)$/;
/** Utstyr som også er navnet på et stoff: uten mengde er det tingen som menes. */
export const HEL_TING = /^(?:stearinlys|fyrstikk|treflis|propp)$/;
/** Et tall med en enhet som ikke er en mengde. */
export const VERDI = /^(?:V|A|mA|mV|W|nm|Hz|rpm|[Vv]olt|[Aa]mpere?|[Oo]hm|Ω|s|sek|sekund(?:er)?|min|minutt(?:er)?|time[r]?)$/;
/** Egenskaper som ikke gjør stoffet til et annet. */
export const PYNT = /^(?:vanlig|vanleg|hjemmelaget|ekte|økologisk|norsk|billig|skolens|kunstig|lett|liten|lita|lite|stor|stort|store|små|halv|hel|hele|løs|vill|fersk|ferske|ferskt|gammel|gammelt|gamle|fin|fint|fine|klar|klart|naturell|teknisk)$/;

/** Når bare noe skal helles videre, må det blandes i et annet glass enn det skal til. */
export const NOE_AV = /(?<!\p{L})(?:halvparten|tredjedelen|fjerdedelen|(?:litt|noe|\d+ ?ml) av (?:det|den|dette|denne|løsning\S*|blanding\S*))(?!\p{L})/iu;
/** Det man kan spørre et måleinstrument om. */
export const STORRELSE = /^(?:temperatur(?:en|a)?|temp(?:en)?|ph(?:-?en|-?verdi(?:en)?)?|surhet(?:en|sgrad(?:en)?)?|ledningsevne(?:n)?|ledningsevna|spenning(?:en|a)?|strøm(?:men|styrke|styrken)?|vekt(?:en)?|masse(?:n|a)?|volum(?:et)?|tid(?:en|a)?|absorbans(?:en)?|motstand(?:en)?|tetthet(?:en)?|farge(?:n)?|varme(?:n)?|gass(?:en)?|flamme(?:n)?)$/;
export const ILD = /^(?:gass|brenner)?flamme(?:n)?$|^(?:ilden|bålet|varmen)$/i;
/** Ord som hører til mønstrene i kommandotolk.ts. */
export const KJENT_ANNET = /^(?:halvparten|tredjedelen|fjerdedelen|omslag(?:et)?|rosa|fiolett|lilla|endepunkt(?:et)?|ekvivalenspunkt(?:et)?|koking|koker|bunnfall(?:et)?|benken|bordet|ledning(?:er|en|ene)?|slange[nr]?|gasslange[nr]?|pluss|minus|plusspolen?|minuspolen?|pol(?:en)?|kran(?:a|en)?|bad(?:et)?|isbad(?:et)?|vannbad(?:et)?|knallgass(?:en|prøven?)?|flisprøven?|flisa|flis|flammetest|flammeprøve|flammefarge|saltbro(?:en|a)?|mørkt?|lyset?|strek(?:er|en)?|startlinja|fronten|kretsen|omrøring(?:en)?|rører(?:en)?|pumpa|kjølevannet|grader|celsius|volt|ampere?|nm|rpm|sekund(?:er)?|minutt(?:er)?|time[r]?|forsøk(?:et)?|eksperiment(?:et)?|stoff(?:et|er|ene)?|kjemikalier|utstyr|glødende|brennende|sug(?:et)?|vakuum|spenningen|basisk|sur|surt|hva|hvor|hvorfor|hvordan|hvilken|hvilke|hvilket|mye|skjer)$/;
