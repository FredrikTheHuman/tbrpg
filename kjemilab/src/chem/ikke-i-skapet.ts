/**
 * Stoffer og ting folk spør etter, som laben ikke har. Oppslaget svarer med hvorfor, og med det nærmeste som står i skapet.
 * Tabellen brukes bare når navnet eller formelen ikke finnes i registeret.
 */
import { GRUNNSTOFF } from './elements.ts';
import { annetStoff, erVelformet } from './navneregler.ts';
import { avstand, normaliser } from './search.ts';

/** Hva laben svarer, og hva man kan bruke i stedet (navn fra registeret). */
export interface Savnet { beskjed: string; isteden: string[] }

const SPRENG = 'Det er et sprengstoff.', GIFT = 'Det er svært giftig.', VANN = 'Det reagerer voldsomt med vann, også med fukten i lufta.';
const MEDISIN = 'Av medisiner finnes blant annet paracetamol, ibuprofen og acetylsalisylsyre.', FORBUDT = 'Det er forbudt fordi det skader miljøet.';
const LIM = 'Hvitt lim finnes.', BATTERI = '=# er en ting, ikke et stoff. Et batteri til strømkretser ligger blant utstyret.', UTSTYR = '=# ligger blant utstyret.', SJELDEN = 'Det brukes nesten aldri i skolen.';

/** Navn skilt med «|», grunnen, og det som kan brukes i stedet. Svaret er «Laben har ikke # …» og grunnen, eller hele setningen når den begynner med «=». */
const RADER: [string, string, string?][] = [
  // ---------------------------------------------------------------- sprengstoff
  ['TNT|trinitrotoluen|2,4,6-trinitrotoluen|pikrinsyre|2,4,6-trinitrofenol|nitroglyserin|glyseroltrinitrat|glyserol trinitrat|sprenggelatin|dynamitt|blyazid|RDX|acetonperoksid|TATP|nitrogentrijodid|NI3|sølvfulminat|kvikksølvfulminat|knallsølv', SPRENG],
  ['ammoniumklorat|NH4ClO3', 'Det kan eksplodere av seg selv.', 'kaliumklorat'], ['natriumazid|NaN3', 'Det er svært giftig, og danner sprengstoff sammen med tungmetaller.'],
  ['klordioksid|ClO2', 'Gassen er giftig og eksploderer lett.', 'klorin'],
  // ---------------------------------------------------------------- svært giftig
  ['fosgen|karbonylklorid|arsin|AsH3|hydrogenselenid|H2Se|hydrazin|N2H4|fenylhydrazin|etylenoksid|oksiran|propylenoksid|metyloksiran|propenal|akrolein|allylalkohol|prop-2-en-1-ol|propargylalkohol|prop-2-yn-1-ol|2-kloretanol|2-kloroetanol|etylenklorhydrin|laktonitril|propannitril|propionitril|brommetan|metylbromid|CH3Br|etylkloracetat|etylkloretanoat|osmiumtetroksid|OsO4|sennepsgass|sarin|kobbercyanid|kobber(I)cyanid|sinkcyanid|jerncyanid|kvikksølvcyanid', GIFT], ['asbest', 'Støvet gir kreft.'], ['COCl2', '=COCl2 er fosgen, som er svært giftig. Kobolt(II)klorid skrives CoCl2.', 'kobolt(II)klorid heksahydrat'],
  ['fluor|fluorgass|F2', 'Gassen er svært giftig og angriper nesten alt, også glass.', 'klor|natriumfluorid'], ['arsen|As|arsenikk', GIFT], ['beryllium|Be|tallium|Tl', GIFT],
  ['amalgam|natriumamalgam|sølvamalgam', 'Det inneholder kvikksølv.'],
  // ---------------------------------------------------------------- forbudt
  ['DDT|lindan|heksaklorsykloheksan|PCB|freon|KFK|CFC|klorfluorkarbon|haloner', FORBUDT],
  // ---------------------------------------------------------------- ustabile stoffer som lages der de brukes
  ['klorsyre|HClO3', 'Syra finnes bare i løsning og spaltes lett.', 'kaliumklorat'],
  ['underklorsyrling|hypoklorsyrling|hypoklorsyre|underklorsyre|HClO|HOCl', 'Den finnes bare i løsning. Den dannes når hypokloritt får litt svak syre.', 'klorin'],
  ['klorsyrling|HClO2|natriumkloritt|NaClO2|kaliumhypokloritt|KClO', 'Klorin er løsningen som vanligvis brukes.', 'klorin|kalsiumhypokloritt'],
  ['salpetersyrling|nitrogensyrling|HNO2', 'Syra finnes bare kald og fortynnet. Den dannes når natriumnitritt får syre.', 'natriumnitritt'],
  ['jern(III)tiocyanat|jerntiocyanat|Fe(SCN)3|jern(III)rodanid|jernrodanid', 'Den røde løsningen dannes når jern(III)klorid og kaliumtiocyanat blandes.', 'jern(III)klorid heksahydrat|kaliumtiocyanat'],
  ['dinitrogenpentaoksid|dinitrogenpentoksid|N2O5|dinitrogentrioksid|N2O3', 'Oksidet spaltes ved romtemperatur.', 'nitrogendioksid'],
  ['kalsiumhydrogenkarbonat|kalsiumbikarbonat|Ca(HCO3)2', 'Saltet finnes bare løst i vann. Det dannes når karbondioksid ledes lenge gjennom kalkvann.', 'hardt vann|kalkvann'],
  ['magnesiumhydrogenkarbonat|Mg(HCO3)2', 'Saltet finnes bare løst i vann.', 'hardt vann'],
  ['ammoniumnitritt|NH4NO2', 'Saltet spaltes lett. Det dannes når ammoniumklorid og natriumnitritt løses sammen.', 'ammoniumklorid|natriumnitritt'],
  ['ammoniumsulfid|(NH4)2S', 'Løsningen spaltes til ammoniakk og hydrogensulfid.', 'natriumsulfid'],
  ['jern(III)acetat|jern(III)etanoat', 'Den rødbrune løsningen dannes når jern(III)klorid og natriumacetat blandes.', 'jern(III)klorid heksahydrat|natriumacetat'],
  ['kaliumperjodat|KIO4|natriumperjodat|NaIO4|perjodsyre', 'Det er et sterkt oksidasjonsmiddel. Jodat finnes.', 'kaliumjodat'], ['kaliumselenat|natriumselenat|kaliumselenitt|natriumselenitt|bariumselenat', GIFT],
  ['kaliumcyanat|KOCN|natriumcyanat|NaOCN|skandium|trioktanoylglyserol|trikaprylin', SJELDEN], ['sinknitrid|Zn3N2|kobbernitrid|Cu3N|jernnitrid|kalsiumnitrid|Ca3N2', 'Magnesiumnitrid finnes.', 'magnesiumnitrid'],
  // ---------------------------------------------------------------- voldsomt med vann
  ['fosfortriklorid|PCl3|fosforpentaklorid|PCl5|tionylklorid|SOCl2|silisiumtetraklorid|SiCl4|titantetraklorid|titan(IV)klorid|TiCl4|butyllitium|n-butyllitium|BuLi|Grignards reagens|Grignard-reagens|grignardreagens|metylmagnesiumbromid|etylmagnesiumbromid', VANN],
  ['kalsiumfosfid|Ca3P2|natriumfosfid|sinkfosfid|aluminiumfosfid', 'Med vann gir det fosfin, en svært giftig gass som tar fyr av seg selv.', 'kalsiumkarbid'],
  ['litiumaluminiumhydrid|litiumtetrahydridoaluminat|LiAlH4', VANN, 'natriumborhydrid'], ['rykende salpetersyre|rykende HNO3', 'Den sterkeste i skapet er konsentrert salpetersyre på omtrent 65 %.', 'salpetersyre'], ['oleum|rykende svovelsyre|disvovelsyre|H2S2O7', VANN, 'svovelsyre'],
  // ---------------------------------------------------------------- gasser og blandinger
  ['tungtvann|deuteriumoksid|D2O|deuterium|D2|tritium|T2O', 'Deuterium reagerer nesten som vanlig hydrogen.', 'vann'],
  ['knallgass', '=Knallgass er to deler hydrogen og én del oksygen. Ta ut gassene hver for seg.', 'hydrogen|oksygen'],
  ['luft|romluft', '=Luft trenger du ikke å ta ut. Alle åpne glass er fulle av den.', 'oksygen|nitrogen'], ['utåndingsluft|pust', '=Utåndingsluft er luft med omtrent 4 % karbondioksid.', 'karbondioksid'], ['flytende luft', 'Flytende nitrogen ligner mest.', 'flytende nitrogen'],
  ['vanngass|syntesegass|bygass|generatorgass', '=# er en blanding av hydrogen og karbonmonoksid. Ta ut gassene hver for seg.', 'hydrogen|karbonmonoksid'],
  // ---------------------------------------------------------------- reagenser som lages av noe annet
  ['Nesslers reagens|Nessler|Millons reagens|Millon', 'Det inneholder kvikksølv.'],
  ['Fentons reagens|Fenton', 'Det lages av jern(II)sulfat og hydrogenperoksid.', 'jern(II)sulfat heptahydrat|hydrogenperoksid'],
  ['Griess reagens|Griess|Griess\' reagens|nitrittreagens', 'Surt kaliumjodid med stivelse viser også nitritt.', 'kaliumjodid|stivelsesløsning'],
  ['Raney-nikkel|raneynikkel', 'Pulveret tar fyr i luft.', 'nikkel'],
  ['lakmuspapir|pH-papir|pH-strips|pH-strimler|universalindikatorpapir|indikatorpapir|termometer', UTSTYR],
  ['koboltkloridpapir|koboltpapir', 'Kobolt(II)klorid viser vann på samme måte.', 'kobolt(II)klorid heksahydrat'], ['blyacetatpapir', 'Bly(II)acetat viser hydrogensulfid på samme måte.', 'blyacetat'],
  ['kaliumjodid-stivelsespapir|kaliumjodidstivelsespapir|jodstivelsespapir', 'Kaliumjodid og stivelse i vann viser det samme.', 'kaliumjodid|stivelsesløsning'],
  // ---------------------------------------------------------------- medisin og rusmidler
  ['morfin|kodein|heroin|kokain|amfetamin|metamfetamin|THC|LSD|MDMA', 'Det er narkotika.'], ['nikotin|nikotintyggegummi|Nicorette|nikotinplaster', 'Nikotin er svært giftig.'],
  ['penicillin|adrenalin|dopamin|acetylkolin|histamin|lidokain|fenacetin|hydrokortison|kortison|kortisonkrem|melatonin|insulin|naproksen|Naproxen|Voltaren|diklofenak|Nexium|Otrivin|Zyrtec|allergitablett|Laxoberal|hostesaft|Sana-sol|antibiotika', MEDISIN, 'Paracet|Ibux|Globoid'],
  ['Corsodyl|klorheksidin|klorhexidin|Pyrisept', 'Av desinfeksjon finnes sprit og hydrogenperoksid.', 'desinfeksjonssprit|hydrogenperoksid fra apoteket (3 %)'],
  // ---------------------------------------------------------------- husholdning og ting
  ['Suketter|Canderel|Hermesetas|stevia|søttabletter', 'Søtstoffene aspartam, sakkarin og sukralose finnes hver for seg.', 'aspartam|sakkarin|sukralose'],
  ['superlim|Loctite|epoksylim|epoksy|epoxy|kontaktlim|Karlssons lim|Karlssons klister|limstift|tapetlim|tapetklister|lakk|parkettlakk', LIM, 'hobbylim'],
  ['batteri|batterier|AA-batteri|AAA-batteri|litiumbatteri|bilbatteri|knappcellebatteri|lommelyktbatteri', BATTERI],
  ['Roundup|glyfosat|ugressmiddel|maurgift|rottegift|musegift|myggmiddel|insektmiddel|plantevernmiddel', 'Det er gift mot ugress eller skadedyr.'], ['myggspray|myggstift|DEET|dietyltoluamid|ikaridin', 'Den lukter slik at myggen holder seg unna, og er ikke et skolestoff.'],
  ['barberskum|barbergele', 'Det er såpe og vann pisket med gass.', 'såpeløsning|glyserol'], ['hårbleking|hårblekemiddel', 'Det som bleker, er hydrogenperoksid.', 'hydrogenperoksid'], ['hårfarge', 'Fargen dannes med hydrogenperoksid.', 'hydrogenperoksid'],
  ['impregnering|impregneringsspray|skoimpregnering|teltimpregnering', 'Den gjør tøy vannavvisende. Parafinvoks gjør noe av det samme.', 'parafin'], ['tabasco|sriracha|chilisaus|sweet chili', 'Eddik er det som gjør chilisaus sur.', 'eddik'], ['chiafrø|linfrø|basilikumfrø', 'Frøene lager gele i vann. Det gjør gelatin også.', 'gelatin'],
  ['sinkbatteri|zinkbatteri|sink-karbon-batteri|knappcelle|knappebatteri', BATTERI],
  ['sølvpuss', 'Aluminiumsfolie og varmt vann med natron pusser også sølv.', 'natron|alufolie'], ['kobberpuss|messingpuss', 'Eddik og salt pusser også kobber.', 'eddik|bordsalt'],
  ['bilvoks|skismøring|skivoks|gulvvoks|møbelvoks|skokrem', 'Bivoks og parafin er også voks.', 'bivoks|parafin'], ['sparkelmasse|sparkel|gipssparkel|veggsparkel', 'Den er gips eller kalkstein med lim i.', 'brent gips|kalsiumkarbonat'],
  ['asfalt|bitumen|bek|tjære|tretjære|steinkulltjære', 'Det er en seig blanding av store hydrokarboner. Parafin er også store hydrokarboner.', 'parafin'], ['beis|trebeis|terrassebeis', 'Beis er tynn maling. Maling finnes.', 'maling'],
  ['kikerter|kikert|erter|bønner|kidneybønner|soyabønner|linser|belgfrukter', 'Det er mest stivelse og protein.', 'potetmel|gelatin'], ['kikertlake|aquafaba', 'Den skummer på grunn av protein, slik eggehvite gjør.', 'eggehvite'], ['tofu', 'Tofu er protein som er felt ut av soyamelk med en syre eller et salt.', 'soyamelk|eddik'], ['kaviar|rogn|lakserogn', 'Det er saltet fiskerogn.', 'egg|bordsalt'],
  ['sjokolademelk|Litago|kakaomelk', 'Den er melk med kakao og sukker.', 'melk|kakaopulver|sukker'], ['gløgg', 'Gløgg er saft eller rødvin med krydder.', 'solbærsaft|rødvin'], ['alkoholfritt øl|alkoholfri øl|Munkholm|alkoholfri vin|alkoholfri pils|vørterøl', 'Ølet i skapet har 4,7 % alkohol.', 'øl'],
  ['hvitt gull|hvitgull|rødt gull|rødgull|rosegull', 'Det er gull blandet med andre metaller, som palladium, sølv eller kobber.', 'gull'], ['brannslukkepulver|brannslukningspulver|slukkepulver', 'Pulveret er ammoniumfosfat eller natron.', 'ammoniumdihydrogenfosfat|natron'],
  ['N,N-dimetylanilin|dimetylanilin|N,N-dietylanilin|N-metylanilin', 'Anilin ligner mest.', 'anilin'],
  ['stjerneskudd', 'Gnistene er glødende jernspon.', 'jernpulver'], ['fyrstikkhode|fyrstikkhoder', 'Satsen er kaliumklorat og svovel.', 'kaliumklorat|svovel'], ['kvikksølvtermometer', 'Et vanlig termometer ligger blant utstyret.'],
  ['brannslukningsapparat|brannslukker', 'Apparatene er fylt med karbondioksid eller pulver.', 'karbondioksid|natron'], ['blyant', 'Stiften er grafitt og leire.', 'blyantmine'], ['glødelampe|lyspære', UTSTYR],
  ['kamferdråper', 'Det er kamfer løst i sprit.', 'kamfer|desinfeksjonssprit'], ['bleie|bleier|kunstig snø|superabsorbent|natriumpolyakrylat', 'Pulveret i bleier er natriumpolyakrylat.', 'natriumalginat'],
  ['slim|slime|leketøysslim', '=Slim lages av hobbylim og boraks løst i vann.', 'hobbylim|boraks'], ['vulkan|natronvulkan|skumvulkan', '=En vulkan lages av natron og eddik. Litt oppvaskmiddel gir mer skum.', 'natron|eddik'], ['elefanttannkrem|elefanttannpasta', '=Elefanttannkrem lages av hydrogenperoksid, oppvaskmiddel og gjær eller kaliumjodid.', 'hydrogenperoksid|kaliumjodid|gjær'], ['lavalampe', '=En lavalampe lages av vann, matolje og en brusetablett.', 'matolje|brusetablett'], ['kjøkkensvamp|svamp|vaskesvamp', 'Mange svamper er av cellulose.', 'cellulose'], ['plastelina|modelleire|modellkitt', 'Vanlig leire finnes.', 'leire'], ['blod', 'Av kroppsvæsker finnes bare fysiologisk saltvann.', 'fysiologisk saltvann'], ['iskrem|softis', 'Fløte, melk og sukker finnes.', 'fløte|sukker'], ['salatdressing', 'Majones, olje og eddik finnes.', 'majones|solsikkeolje|eddik'],
  ['surdeig|surdeigsstarter', 'Den er mel og vann der gjær og melkesyrebakterier lever.', 'hvetemel|gjær'], ['kalkmørtel|kalkpuss', 'Den er lesket kalk, sand og vann.', 'lesket kalk|sand'],
  ['safran', 'Gurkemeie farger også gult.', 'gurkemeie'], ['bremsevæske', 'Frostvæske finnes.', 'frostvæske'], ['møbelpolish', 'Bivoks finnes.', 'bivoks|linolje'], ];

/** Det laben ikke har, men der noe annet i skapet er nesten likt og kan brukes. Svaret sier alltid hva som er brukt. */
const NESTEN: [string, string, string?][] = [
  ['kattesand|bentonitt|bleikleire', 'leire', ' av et annet slag'], ["O'boy|oboy|nesquik|sjokoladepulver", 'kakaopulver'], ['skyr|gresk yoghurt', 'yoghurt'], ['kefir', 'kulturmelk'], ['kokosmelk|mandelmelk|havremelk|havredrikk|rismelk', 'soyamelk'],
  ['Urge|Villa|Mountain Dew|Mozell|ingefærøl|ginger ale|ginger beer|*brus', 'sitronbrus', ' med like mye syre og sukker'], ['Villa Farris', 'mineralvann'], ['riseddik|riseddiksaus|sushieddik', 'hvitvinseddik', ', som er litt sterkere'],
  ['tyttebærsyltetøy', 'syltetøy', ' av andre bær, uten benzosyra i tyttebær'], ['*syltetøy|*marmelade|marmelade', 'syltetøy', ' av andre bær'], ['*yoghurt', 'yoghurt', ' uten smak'],
  ['brønnvann|grunnvann|elvevann|bekkevann|innsjøvann|ferskvann|kildevann|borevann', 'springvann'], ['totaktsbensin|totaktsblanding', 'bensin', ' uten oljen'], ['palmeolje|palmefett|palmekjerneolje', 'kokosfett', ', som er et annet fast plantefett'],
  ['gin|rom|lys rom|hvit rom|tequila|akevitt|akvavitt|snaps', 'vodka', ' med like mye alkohol'], ['mørk rom|brun rom', 'whisky', ' med like mye alkohol'], ['sider|cider|eplesider|pæresider', 'øl', ' med omtrent like mye alkohol'],
  ['sherry|hetvin|madeira|marsala|vermut|vermouth|martini', 'hvitvin', ', som har mindre alkohol'], ['portvin', 'rødvin', ', som har mindre alkohol'], ['sake|risvin', 'hvitvin', ', som har litt mindre alkohol'],
  ['ricinusolje|lakserolje|kastorolje|castorolje|amerikansk olje', 'solsikkeolje', ', som er en annen planteolje'], ['totaktsolje|totaktolje|gearolje|kompressorolje|sagkjedeolje', 'motorolje', ' av et annet slag'], ['silikonspray', 'smørespray', ', som er uten silikon'],
  ['urtesalt|kryddersalt|sellerisalt|hvitløkssalt|løksalt|Herbamare', 'bordsalt', ' uten urtene'], ['rismel|maismel|bokhvetemel|havremel|kikertmel|glutenfritt mel', 'hvetemel', ', som er et annet mel'], ['fiskesaus|østerssaus|worcestersaus', 'soyasaus', ', som også er en salt saus'],
  ['kaffegrut|brukt kaffe', 'malt kaffe', '. Kaffegrut har gitt fra seg det meste av smaken og fargen'], ['Alka-Seltzer', 'brusetablett', ' med C-vitamin i stedet for acetylsalisylsyre'], ['tannkrem uten fluor|fluorfri tannkrem', 'tannkrem', ' med fluor'],
  ['rosévin|rosevin|rosé', 'hvitvin'], ['husholdningssaft', 'bringebærsaft'], ['smågodt|vingummi|gummibjørn|gummibamse', 'seigmann'],
];
const nesten = new Map(NESTEN.flatMap(([l, navn, hva]) => l.split('|').filter((x) => x[0] !== '*').map((x): [string, [string, string]] => [normaliser(x), [navn, hva ?? '']])));
/** Det i skapet som ligner mest, og hva slags likhet det er. */
export function ligner(ord: string, kjent = false): [navn: string, hva: string] | undefined {
  const n = normaliser(ord), uten = n.replace(/(?:en|et|n|a)$/, ''), helt = nesten.get(n) ?? nesten.get(uten); if (helt || kjent || !/^[a-zæøåéè-]+$/i.test(ord)) return helt;
  const slag = SLAG.find(([siste]) => siste.length + 3 <= uten.length && (n.endsWith(siste) || uten.endsWith(siste))); return slag && [slag[1][0], slag[1][1]];
}
/** «*syltetøy» gjelder alle ord som slutter slik, også de laben ikke kjenner. */
const SLAG = NESTEN.flatMap(([l, navn, hva]) => l.split('|').filter((x) => x[0] === '*').map((x): [string, [string, string]] => [normaliser(x), [navn, hva ?? '']]));

/** Det som lages av andre stoffer: en ferdig setning som gjør det. */
const OPPSKRIFT: [RegExp, string][] = [[/vulkan(?:en)?$/i, 'ha 5 g natron i 50 mL eddik'], [/slim(?:e|et)?$/i, 'bland 20 mL hobbylim og 5 mL 4 % boraks'], [/elefanttann(?:krem|pasta)(?:en)?$/i, 'ha 1 g kaliumjodid og 5 mL oppvaskmiddel i 50 mL 10 % hydrogenperoksid'], [/lavalampe(?:n)?$/i, 'bland 50 mL vann, 100 mL matolje og en brusetablett']];
/** «Jeg vil lage en vulkan» → «ha 5 g natron i 50 mL eddik». */
export const oppskrift = (t: string): string | undefined => (/\d/.test(t) ? undefined : OPPSKRIFT.find(([re]) => re.test(t.trim().replace(/[.!?]+$/, '')))?.[1]);

const tabell = new Map<string, [grunn: string, isteden: string[]]>();
for (const [navn, grunn, isteden] of RADER) for (const n of navn.split('|')) tabell.set(normaliser(n), [grunn, isteden?.split('|') ?? []]);
for (const g of GRUNNSTOFF) for (const n of [g.navn, g.symbol].map(normaliser)) if (!tabell.has(n)) tabell.set(n, [g.nr > 83 || g.nr === 43 || g.nr === 61 ? 'Grunnstoffet er radioaktivt.' : 'Grunnstoffet brukes nesten aldri i skolen.', []]);

/** Kjent, men ikke i laben. Symboler på én eller to bokstaver må stå med riktig stor og liten bokstav. */
export function savnet(ord: string): Savnet | undefined {
  const n = normaliser(ord), t = n.length > 2 || /^[A-Z]\w*\d$/.test(ord) || GRUNNSTOFF.some((g) => g.symbol === ord) ? tabell.get(n) : undefined; if (!t) return undefined;
  return { beskjed: t[0][0] === '=' ? t[0].slice(1).replace('#', ord[0].toUpperCase() + ord.slice(1)) : `Laben har ikke ${ord}. ${t[0]}`, isteden: t[1] };
}
const utenDoble = (n: string): string => n.replace(/(.)\1+/g, '$1');
/** Navnene lange nok til at én feil ikke gjør dem til noe annet, etter første bokstav. */
const lange = new Map<string, string[]>();
for (const x of tabell.keys()) if (x.length > 7 && !/\d/.test(x)) lange.set(x[0], [...(lange.get(x[0]) ?? []), x]);
const uteDoble = new Map([...tabell.keys()].filter((n) => n.length > 5).map((n) => [utenDoble(n), n]));
/** «Sukketter», «glyfossat»: et savnet stoff med en bokstav for mye eller for lite. */
export function nestenSavnet(ord: string): Savnet | undefined {
  const n = normaliser(ord), treff = n.length > 5 ? uteDoble.get(utenDoble(n)) ?? (/\d/.test(n) ? undefined : lange.get(n[0]))?.find((x) => avstand(n, x, 1) === 1 && !erVelformet(n) && !annetStoff(n, x)) : undefined; if (!treff) return undefined;
  const navn = SAVNEDE.find((x) => normaliser(x) === treff) ?? treff, s = savnet(navn); return s && { ...s, beskjed: `Leste «${ord}» som ${navn}. ${s.beskjed}` };
}
/** Formelen til et stoff laben ikke har, skrevet helt riktig: COCl2 er ikke CoCl2. */
export const savnetFormel = (ord: string): boolean => /[A-Z].*[A-Z\d]/.test(ord) && SAVNEDE.includes(ord);
/** Alle navnene som brukes som erstatning. Testen sjekker at de finnes. */
export const ERSTATNINGER: string[] = [...new Set(RADER.flatMap((r) => r[2]?.split('|') ?? []))];
/** Alle navnene i tabellen. */
export const SAVNEDE: string[] = RADER.flatMap((r) => r[0].split('|'));
/** Navnene som får noe som ligner i stedet. */
export const LIGNENDE: string[] = NESTEN.flatMap((r) => r[0].split('|').map((x) => x.replace('*', 'mango')));
