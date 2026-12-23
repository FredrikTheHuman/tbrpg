/**
 * Det eleven skal lære av et uhell: hva som skjedde, hvorfor, hva det hadde gjort i et klasserom, og hvordan det gjøres trygt.
 * Tallene er fra uhellet selv. Kjenner vi ikke årsaken, gir slaget en allmenn forklaring. Kildene til reglene står i docs/ARKITEKTUR.md.
 */
import { stor } from '../chem/tekst.ts';
import type { Uhell, Uhellsforklaring, UhellSlag } from './uhell.ts';

/** 0,0312 → «0,031», 24,3 → «24», 215 → «220». To gjeldende siffer holder. */
export const omtrent = (v: number): string => { return String(+v.toPrecision(2)).replace('.', ','); };
const flere = (n: number, en: string, fl: string) => (n === 1 ? en : `${n} ${fl}`);

type Deler = Omit<Uhellsforklaring, 'id'>;
type Mal = (u: Uhell, t: Record<string, number>) => Deler;

const glasset = (u: Uhell) => u.glass ?? 'glasset';
/** Hva det gikk ut over, i én setning. */
function folge(u: Uhell): string {
  const G = stor(glasset(u)), V = u.vaeske_mL ?? 0, andre = u.knust.filter((id) => id !== u.kilde).length;
  const selv = u.knust.includes(u.kilde) ? `${G} ble knust${V >= 1 ? `, og ${omtrent(V)} mL væske rant ut` : ''}.` : V >= 1 ? `${omtrent(V)} mL væske ble kastet ut.` : '';
  const naboer = [andre ? `${flere(andre, 'ett glass til', 'glass til')} gikk i stykker` : '', u.veltet.length ? `${flere(u.veltet.length, 'én ting', 'ting')} veltet` : ''].filter(Boolean).join(', og ');
  return [selv, naboer && `${stor(naboer)}.`, u.skjermetAv?.length ? 'Verneskjoldet tok imot det som fløy den veien.' : ''].filter(Boolean).join(' ');
}
const setninger = (...s: string[]) => s.filter(Boolean).join(' ');

const SIDE: Record<string, number> = { litium: 5, natrium: 4, kalium: 3 };
const BARE_HER = new Set(['rubidium', 'cesium', 'natrium-kalium-legering']);

const AARSAK: Record<string, Mal> = {
  alkalimetall: (u, t) => {
    const s = u.stoff ?? 'metallet', S = stor(s), straks = (t.s ?? 5) < 1, side = SIDE[s];
    return {
      overskrift: `${S} eksploderte i vannet`,
      hva: setninger(`${omtrent(t.g)} g ${s} ${straks ? 'eksploderte nesten i det samme det traff vannet.' : `tok fyr og eksploderte etter ${omtrent(t.s)} sekunder.`}`, u.brennendeBiter ? 'Brennende dråper av metallet fløy ut.' : '', folge(u)),
      hvorfor: setninger(
        `${S} gir elektroner til vannet, og det dannes hydrogen og lut. ${omtrent(t.g)} g frigjør ${omtrent(t.kJalt)} kJ${t.kJalt >= 4 ? `, nok til å koke opp ${omtrent(t.kJalt / 0.334)} mL kaldt vann` : ''}.`,
        'Når metallet er smeltet, forlater elektronene det så fort at de positive ionene som er igjen, skyver hverandre fra seg. Dråpen river seg i tynne tråder, og da reagerer alt på en gang.',
        t.trang > 1.3 ? 'I et så smalt glass har trykket ingen annen vei ut enn gjennom veggen.' : t.C > 40 ? `Vannet var ${omtrent(t.C)} °C, og da går alt fortere.` : t.papir ? 'På det våte papiret lå metallet stille, og da ble det ekstra varmt.' : ''),
      klasserom: `${u.knust.length ? 'Brennende metall, varm lut og glasskår' : 'Brennende metall og varm lut'} flyr flere meter. Øynene er mest utsatt, og lut kan gi varig skade.${BARE_HER.has(s) ? '' : ' Slike uhell har skjedd på skoler.'}`,
      trygt: BARE_HER.has(s) ? `Skolen kan aldri ha ${s}. Prøv det her i laben, eller se det på film. Vil dere vise mønsteret i gruppe 1, holder det med litium, natrium og kalium.`
        : `Bare læreren gjør forsøket, med en bit på høyst ${side ?? 3} mm i et bredt kar med minst en liter kaldt vann. Det skal stå verneskjold tett ved karet på begge sider. Alle har vernebriller, og klassen er minst to meter unna.`,
    };
  },
  knallgass: (u, t) => ({
    overskrift: 'Knallgass gikk av i glasset',
    hva: setninger(`Hydrogenet og oksygenet i ${glasset(u)} gikk av i ett smell.`, folge(u)),
    hvorfor: `Hydrogen og oksygen er blandet på forhånd, så flammen går gjennom alt på noen tusendels sekunder. Her ga det ${omtrent(u.kJ)} kJ. Den varme gassen vil ta mye større plass, og ${t.trang >= 2 ? 'et stort glass tåler mye mindre trykk enn et reagensrør' : 'trykket når veggen før det slipper ut'}.`,
    klasserom: 'Skårene flyr fortere enn du rekker å lukke øynene. Smellet kan også skade hørselen.',
    trygt: 'Prøv hydrogen i et lite reagensrør, og hold åpningen bort fra folk. Vil dere ha et stort smell, bruker læreren en myk plastflaske, aldri glass.',
  }),
  gassblanding: (u) => ({
    overskrift: 'Gassen eksploderte i glasset',
    hva: setninger(`Gassen i ${glasset(u)} var blandet med oksygen og gikk av i ett smell.`, folge(u)),
    hvorfor: `En brennbar gass som er blandet med luft på forhånd, brenner nesten på en gang. Det frigjorde ${omtrent(u.kJ)} kJ. I et glass med trang åpning bygger trykket seg opp før gassen slipper ut.`,
    klasserom: 'Glasskår og flammer når dem som står nærmest. Vernebriller alene er ikke nok.',
    trygt: 'Tenn gassen der den kommer ut, og ikke etter at den har samlet seg. Bruk små mengder og verneskjold.',
  }),
  dampsmell: (u) => ({
    overskrift: 'Dampen i glasset slo opp i flammer',
    hva: setninger(`Dampen av ${u.stoff ?? 'væska'} i ${glasset(u)} tok fyr, og en stikkflamme slo opp gjennom halsen.`, folge(u)),
    hvorfor: `Det er dampen som brenner, ikke væska. I et glass med trang hals samler den seg og blander seg med luft. Da brenner alt på en gang. Her ga det ${omtrent(u.kJ)} kJ.`,
    klasserom: 'Flammen når ansiktet til den som bøyer seg over. Glasset kan sprekke, og da sprer væska brannen.',
    trygt: 'Tenn aldri på noe i en kolbe eller ei flaske. Brenn små mengder i en åpen skål, og sett flaska langt unna med korken på.',
  }),
  propp: (u, t) => ({
    overskrift: 'Proppen ble skutt ut',
    hva: setninger(`Trykket i ${glasset(u)} steg til ${omtrent(t.bar)} bar, og proppen ble skutt ut.`, u.vaeske_mL && u.vaeske_mL >= 1 ? `Den tok med seg ${omtrent(u.vaeske_mL)} mL væske.` : ''),
    hvorfor: `Gass eller damp tar tusen ganger så stor plass som væska eller stoffet den kommer fra. Når den ikke slipper ut, stiger trykket. En propp på 5 cm² skyves da med like stor kraft som tyngden av ${omtrent(5 * (t.bar - 1))} kg.`,
    klasserom: 'En propp kan skade øyet. Hadde proppen sittet hardere, kunne glasset sprukket i stedet.',
    trygt: 'Lag aldri gass i et tett glass, og varm det aldri opp. Bruk en propp med rør og slange, så gassen har en vei ut.',
  }),
  trykk: (u, t) => ({
    overskrift: 'Trykket sprengte glasset',
    hva: setninger(`Trykket i ${glasset(u)} steg til ${omtrent(t.bar)} bar før glasset ga etter.`, folge(u)),
    hvorfor: 'Det ble laget gass i et glass uten vei ut. Glass tåler dårlig å bli strukket, og en liten ripe er nok til at det ryker. All gassen utvider seg da på en gang.',
    klasserom: 'Skårene blir kastet ut til alle kanter. Det er like farlig med tørris eller bakepulver og eddik i ei lukket flaske som med noe som brenner.',
    trygt: 'Skru aldri korken på noe som bruser eller fordamper. Tørris skal ligge i en åpen boks, og et forsøk som lager gass, skal ha slange ut.',
  }),
  'vann-i-syre': (u, t) => ({
    overskrift: 'Syra kokte opp og sprutet',
    hva: setninger(`${omtrent(t.mL)} mL vann ble helt i konsentrert svovelsyre. Det kokte med en gang, og varm syre sprutet opp av ${glasset(u)}.`),
    hvorfor: `Syra binder vann og frigjør mye varme, her omtrent ${omtrent(u.kJ)} kJ. Vannet er lettere enn syra og blir liggende øverst. All varmen havner i et tynt lag, og det koker på et øyeblikk.`,
    klasserom: 'Konsentrert svovelsyre etser hud og øyne på sekunder, og her er den kokende i tillegg. Får noen det på seg, må de skylle med mye vann i minst 15 minutter.',
    trygt: 'Hell alltid syra i vannet, aldri omvendt. Hell langsomt i en tynn stråle, rør hele tiden, og bruk vernebriller og hansker.',
  }),
  'vann-i-lut': (u, t) => ({
    overskrift: 'Smeltet lut sprutet',
    hva: setninger(`Vannet traff smeltet lut på ${omtrent(t.C)} °C. Det ble til damp på et øyeblikk, og glovarm lut sprutet opp av ${glasset(u)}.`),
    hvorfor: 'Vannet kokte nede i smelta. Dampen tar 1700 ganger så stor plass som vannet, og den slengte ut luta som lå over. Når lut løser seg i vann, blir det dessuten enda varmere.',
    klasserom: 'Lut bryter ned fett og protein, og det gjør at såret fortsetter å bli dypere til den er skylt bort. I øynene kan den gi blindhet.',
    trygt: 'La smelta stivne og bli helt kald før det kommer vann i nærheten. Alt utstyr som skal ned i smelta, må være knusktørt.',
  }),
  'vann-i-varmt': (u, t) => ({
    overskrift: 'Vannet kokte på et øyeblikk',
    hva: setninger(`Vannet traff noe som var ${omtrent(t.C)} °C. Det ble til damp med en gang, og det varme innholdet sprutet ut av ${glasset(u)}.`),
    hvorfor: 'Vann koker ved 100 °C, og dampen tar 1700 ganger så stor plass. Når det skjer nede i noe varmt, blir det som ligger over, slengt ut.',
    klasserom: 'Dråpene er mye varmere enn kokende vann og brenner gjennom tøy. De når ansikt og hender til den som heller.',
    trygt: 'La alt som er varmt, få stå til det er kaldt. Kjøl aldri ned noe glovarmt med vann.',
  }),
  'vann-i-olje': (u, t) => ({
    overskrift: 'Vannet sprengte seg ut av den varme oljen',
    hva: setninger(`Vannet sank ned i olje på ${omtrent(t.C)} °C og ble til damp. ${omtrent(u.vaeske_mL ?? 0)} mL varm olje sprutet ut av ${glasset(u)}.`),
    hvorfor: 'Vann er tyngre enn olje og synker. Under oljen koker det på et øyeblikk, og dampen tar 1700 ganger så stor plass.',
    klasserom: 'Varm olje sitter fast på huden og gir dype brannsår. Treffer den en kokeplate eller en flamme, tar den fyr.',
    trygt: 'Hold vann og våte ting unna varm olje. Tørk poteter og annen mat godt før de skal i.',
  }),
  'vann-paa-olje': (u, t) => ({
    overskrift: 'Vannet gjorde brannen til en ildkule',
    hva: setninger(`Vannet ble helt på brennende olje på ${omtrent(t.C)} °C. Straks sto det en stikkflamme rett opp fra ${glasset(u)}.`),
    hvorfor: `Vann er tyngre enn olje, synker og blir til damp. Dampen river oljen i små dråper, og de har luft på alle kanter. ${omtrent(t.g)} g olje brant på en gang og ga ${omtrent(u.kJ)} kJ.`,
    klasserom: 'Tre milliliter olje er nok til en ildkule på en meter. På et kjøkken når flammene taket. Mange boligbranner starter slik.',
    trygt: 'Legg på et lokk eller et brannteppe, og slå av varmen. La lokket ligge til oljen er kald. Bruk aldri vann.',
  }),
  'vann-paa-metall': (u) => ({
    overskrift: 'Vannet fikk metallbrannen til å blusse opp',
    hva: setninger(`Vannet traff brennende ${u.stoff ?? 'metall'}. Det ga en stikkflamme og et regn av hvite gnister.`, folge(u)),
    hvorfor: `Brennende ${u.stoff ?? 'metall'} er så varmt at det tar oksygenet fra vannet. Det blir hydrogen igjen, og den brenner også. Resten av metallet kunne gi ${omtrent(u.kJ)} kJ.`,
    klasserom: 'Glødende metall fester seg i klær og hud, og lyset kan skade øynene. Vann og CO₂-slukker gjør brannen verre.',
    trygt: 'Kvel metallbranner med tørr sand. Ha en bøtte klar før du tenner, og brenn bare korte biter over et ildfast underlag.',
  }),
  'flamme-i-flaska': (u, t) => ({
    overskrift: 'Flammen slo tilbake langs strålen',
    hva: setninger(`${stor(u.stoff ?? 'væska')} ble helt ved en åpen flamme. Dampen tok fyr, og flammen fulgte strålen tilbake til ${t.benk ? glasset(u) : 'flaska'}.`),
    hvorfor: `Det er dampen av ${u.stoff ?? 'væska'} som brenner, og den ligger rundt hele strålen. Ei halvfull flaske er full av damp, så den kan blåse ut brennende væske som en flammekaster. ${omtrent(t.mL)} mL gir ${omtrent(u.kJ)} kJ.`,
    klasserom: 'Slike uhell har gitt elever på fremste rad alvorlige brannskader. Flammen kan nå flere meter på under et sekund.',
    trygt: 'Fyll aldri på brennbar væske mens noe brenner, heller ikke når flammen ser ut til å være sloknet. Mål opp det som trengs, sett flaska bort med korken på, og tenn etterpå.',
  }),
  'termitt-vann': (u, t) => ({
    overskrift: 'Smeltet jern traff vann',
    hva: setninger(`Termitten laget smeltet jern på over 2000 °C. Da det traff vannet ${t.under ? 'under' : 'i'} ${glasset(u)}, eksploderte det.`, folge(u)),
    hvorfor: `Vannet ble til damp på et øyeblikk og slengte det smeltede jernet til alle kanter. Reaksjonen frigjorde ${omtrent(u.kJ)} kJ. Så varmt jern kan også ta oksygenet fra vannet, og da dannes det hydrogen.`,
    klasserom: 'Smeltet jern brenner gjennom klær, sko og benk. Termitt lager oksygenet sitt selv og kan ikke slukkes.',
    trygt: 'Termitt vises ute, av en lærer med opplæring, over tørr sand og langt fra vann, snø og fuktig jord. Ellers er film det beste valget.',
  }),
  melstov: (u, t) => ({
    overskrift: 'Støvet tok fyr i lufta',
    hva: setninger(`${omtrent(t.g)} g ${u.stoff ?? 'pulver'} ble drysset over flammen. Støvskyen tok fyr og ble til en stikkflamme.`),
    hvorfor: `I en haug ligger kornene så tett at lufta ikke slipper til, og da svir bare toppen. I en støvsky har hvert korn luft rundt seg, og alt brenner på en gang. Det ga ${omtrent(u.kJ)} kJ.`,
    klasserom: 'Flammen når ansikt og hår til den som drysser. I møller og kornsiloer har det samme ødelagt hele bygninger.',
    trygt: 'Læreren kan vise det med en teskje mel i en åpen boks, bak et verneskjold og uten noe brennbart i nærheten. Blås aldri pulver mot en flamme med ansiktet nær.',
  }),
  'varmt-glass': (u, t) => ({
    overskrift: `${stor(glasset(u))} sprakk`,
    hva: `Glasset var ${omtrent(t.C)} °C da væska på ${omtrent(t.Cinn)} °C traff det. Det sprakk, og innholdet renner ut.`,
    hvorfor: 'Glass leder varme dårlig. Innsiden ble kald og trakk seg sammen, mens utsiden fortsatt var varm og stor. Spenningen mellom dem rev glasset i stykker.',
    klasserom: 'Varmt glass ser helt likt ut som kaldt. Skårene er skarpe, og væska kan være etsende eller ta fyr.',
    trygt: 'La glasset stå på en tørr korkplate til det er kaldt. Skal noe varmes, bruk borosilikatglass og varm langsomt.',
  }),
  stotkoking: (u, t) => ({
    overskrift: 'Væska skjøt ut av røret',
    hva: `Væska i ${glasset(u)} kokte støtvis. En stor dampboble presset ${omtrent(u.vaeske_mL ?? 0)} mL kokende væske ut av åpningen.`,
    hvorfor: `Røret var smalt og ${omtrent(t.pst)} % fullt, og flammen sto på samme sted hele tiden. Bunnen ble varmere enn kokepunktet før den første boblen kom. Når den kommer, skyver den alt over seg ut.`,
    klasserom: 'Strålen av kokende væske går rett ut av åpningen og treffer den røret peker mot. Er det syre eller lut i, etser den også.',
    trygt: 'Fyll røret høyst en firedel. Beveg det fram og tilbake gjennom flammen, ha i en kokestein før du varmer, og pek åpningen bort fra alle.',
  }),
  blanding: (u) => ({
    overskrift: 'Blandingen gikk av i ett smell',
    hva: setninger(`Stoffene i ${glasset(u)} reagerte på under et tidels sekund.`, folge(u)),
    hvorfor: `Det ene stoffet gir fra seg oksygen eller elektroner, og det andre tar imot. Da trenger ikke reaksjonen å vente på luft, og alt går på en gang. Den frigjorde ${omtrent(u.kJ)} kJ.`,
    klasserom: 'En slik blanding kan gå av av gnidning eller en gnist, mens noen har hendene i den. Det er dette som gjør hjemmelagde blandinger så farlige.',
    trygt: 'Bland aldri stoffer på måfå, og gni dem aldri sammen. Dette skal ikke gjøres på skolen, heller ikke med små mengder.',
  }),
};

const ALLMENT: Record<UhellSlag, Mal> = {
  eksplosjon: (u) => ({
    overskrift: 'Det eksploderte',
    hva: setninger(`Innholdet i ${glasset(u)} gikk av i ett smell.`, folge(u)),
    hvorfor: `Reaksjonen frigjorde ${omtrent(u.kJ)} kJ på et øyeblikk. Gassen ble så varm at den ville ta mye større plass, og det kan ikke glasset holde på.`,
    klasserom: 'Glasskår og varm væske treffer dem som står nærmest. Øynene er mest utsatt.',
    trygt: 'Bruk små mengder, vernebriller og verneskjold. Finn ut hva stoffene gjør sammen før du blander dem.',
  }),
  utbrudd: (u) => ({
    overskrift: 'Innholdet skjøt ut av glasset',
    hva: `${omtrent(u.vaeske_mL ?? 0)} mL ble presset ut av ${glasset(u)} på en gang.`,
    hvorfor: 'Det ble laget gass eller damp nede i væska fortere enn den slapp opp. Da tar gassen med seg det som ligger over.',
    klasserom: 'Den som står foran åpningen, får væska på seg. Den kan være både varm og etsende.',
    trygt: 'Bruk et romslig glass, varm langsomt, og pek åpningen bort fra alle.',
  }),
  stikkflamme: (u) => ({
    overskrift: 'Det slo opp en stikkflamme',
    hva: `Noe brennbart ved ${glasset(u)} tok fyr på en gang.`,
    hvorfor: `Damp eller støv som er blandet med luft, brenner mye fortere enn en væske eller en haug. Det frigjorde ${omtrent(u.kJ)} kJ.`,
    klasserom: 'Flammen når hår, ansikt og ermer før noen rekker å flytte seg.',
    trygt: 'Hold brennbare stoffer unna åpen flamme. Ha lokk, brannteppe og slukker klart.',
  }),
  sprut: (u) => ({
    overskrift: 'Det sprutet',
    hva: `Varmt innhold sprutet opp av ${glasset(u)}.`,
    hvorfor: `Det ble frigjort ${omtrent(u.kJ)} kJ på et lite sted. Da koker væska der lenge før resten er varm.`,
    klasserom: 'Dråpene treffer hender og ansikt. Er de etsende, haster det å skylle.',
    trygt: 'Tilsett litt om gangen, rør hele tiden, og bruk vernebriller.',
  }),
  sprekk: (u) => ({
    overskrift: 'Glasset sprakk',
    hva: `${stor(glasset(u))} sprakk, og innholdet renner ut.`,
    hvorfor: 'Glass tåler dårlig å bli strukket. Trykk, slag eller en brå endring i temperaturen er nok.',
    klasserom: 'Skårene er skarpe, og væska sprer seg over benken.',
    trygt: 'Se etter riper før du bruker et glass. Varm og kjøl det langsomt.',
  }),
  propp: AARSAK.propp,
};

export function forklarUhell(u: Uhell): Uhellsforklaring {
  const kjent = u.arsak !== undefined && Object.hasOwn(AARSAK, u.arsak);
  return { id: kjent ? u.arsak! : u.slag, ...(kjent ? AARSAK[u.arsak!] : ALLMENT[u.slag])(u, u.tall ?? {}) };
}
/** Årsakene som har sin egen forklaring. */
export const KJENTE_AARSAKER = Object.keys(AARSAK);
