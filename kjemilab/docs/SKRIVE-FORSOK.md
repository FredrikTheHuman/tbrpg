# Slik skriver du et forsøk

Faget står i `docs/FORSOK.md`. Forbildene er `titrering-sterk-syre` og `pavisning-karbondioksid` i `src/handbook/forsok/_monster.ts`.
Les dem før du begynner, og se dem kjørt med `node tools/kjemi/forsok.ts titrering-sterk-syre`.

## Arbeidsgang

1. Skriv `oppsett`, og se på benken: `node tools/kjemi/forsok.ts <id> --plan`
2. Skriv ett steg om gangen, og kjør så langt du er kommet: `node tools/kjemi/forsok.ts <id> --steg 3`
3. Les tallene i rapporten. Stemmer de med «Sjekk» i `docs/FORSOK.md`? Skriv kravene som `forvent`.
4. Kjør hele forsøket til det står «Ingen feil.» `--alle` kjører alle forsøkene, `--kort` viser bare det viktigste. Kjøringen gir opp etter 240 s regnetid og sier fra om det. `--grense 600` gir den lengre tid.
5. Lag en testfil for forsøkene dine:

```ts
import { describe, expect, test } from 'vitest';
import { KJEMI1 } from '../src/handbook/forsok/kjemi1.ts';
import { feiltekst, kjorForsok } from './handbok-rigg.ts';

describe('kjemi 1', () => {
  test.each(KJEMI1.map((f) => [f.id, f] as const))('%s', (_, f) => { expect(kjorForsok(f).feil.map(feiltekst)).toEqual([]); }, 30_000);
});
```

Hvert forsøk skal ta under 5 sekunder å regne ut. Regnetiden står nederst i rapporten.

Gir motoren feil svar, skal du ikke tilpasse teksten eller kravet i stillhet. Skriv ned det minste som viser feilen, og meld fra.

## Hva riggen krever

- Ingen handling blir avbrutt. Alle `forvent` holder både når steget er gjort og når det neste begynner.
- `ferdig` er usann før steget og sann etterpå. Hvert steg har `observer` eller `ferdig`.
- `pass: [{ naar, tekst }]` sier fra én gang når brukeren er på feil vei. Bruk `{ t: 'koblet', form: 'ring' | 'over' | 'i', ting }` for kretser, for den bryr seg ikke om rekkefølge og retning, og `{ t: 'ikke', av }` for det motsatte.
- `ukjent: [id]` på forsøket skjuler pH og innhold i de glassene til forsøket er ferdig eller eleven velger «Vis svaret».
- Alt på benken står i `utstyr` med riktig antall, og alt i `utstyr` blir brukt. Det samme gjelder stoff-id-ene i `kjemikalier`.
- Ingenting overlapper eller står utenfor arbeidsflaten, og det søles ikke mer enn 0,3 mL i et steg.
- Farer som motoren melder, er omtalt i `hms.tekst`.
- Det skjer ikke noe uhell (`src/lab/uhell.ts`) i et steg klassen skal gjøre. Er uhellet meningen, har steget `bareILaben: true`, og da må det skje.
- `slutning` står bare på steg med `observer`. Har ett steg slutning, har forsøket også `oppsummering` med to til fire funn og `svar`.
- Desimalkomma i teksten, mL og L med stor L, 1–5 avsnitt bakgrunn og minst tre steg.

## Slutninger: «Hva betyr det?»

`observer` er det eleven ser. `slutning` er det vi kan slutte av nettopp det. Til slutt kommer kortet «Hva fant vi ut?» med `oppsummering` og `svar`, og så spørsmålene.

```ts
steg: [{ …, observer: 'Begge pærene slukner.',
  slutning: 'Vi brøt kretsen bare ett sted, og likevel stoppet strømmen overalt. Da må det være bare én vei for strømmen å gå.' }],
oppsummering: [{ funn: 'I serie lyste begge pærene svakt, og hver av dem fikk 3 V.', slutning: 'Strømmen er den samme gjennom begge, og de deler spenningen: 3 V + 3 V = 6 V.' }, …],
svar: 'I en seriekrets er strømmen lik overalt, og spenningen fordeles. I en parallellkrets …',
```

Slik kommer det fram:

| Hvor | Hva |
|---|---|
| «Vis meg» | «Vi vil …» først. Etter hvert steg står observasjonen alene med «Hva betyr det?» under, så eleven får tenke. Slutningen kommer etter lesetida og en kort pause |
| «Gjør selv» | Når steget er utført, kommer knappen «Hva betyr det?» |
| Håndboka | Under hvert steg, bak «Hva betyr det?», og øverst i «Resultat og tolkning» |

`hensikt` begynner med et verb i infinitiv («Måle …», «Finne ut …»), for kortet leser den første setningen som «Vi vil måle …».

**Reglene**

1. Bygg på det eleven nettopp så eller målte. Bruk gjerne ordene «så», «altså», «da må» og «det passer med».
2. Si hvor sikker slutningen er. Hva viser forsøket, og hva viser det ikke?
3. Knytt den til hensikten. Hva vet vi nå som vi ikke visste før steget?
4. Aldri gjenta observasjonen, og aldri skriv av læreboka. Kan setningen stå uten at forsøket er gjort, er den bakgrunn og ikke en slutning.
5. Hold deg til nivået. På ungdomsskolen forklares fagordet i samme setning, eller det står i bakgrunnen. I kjemi 1 og 2 regner du med tallene demoen gir.
6. Høyst to korte setninger og 200 tegn. Helst under 150. Et funn er én setning på høyst 120 tegn, og svaret er på høyst 220.
7. Ikke hvert steg trenger en. Oppmåling og oppsett har sjelden noe å slutte av. To til fem i et forsøk er passe.

Står det en forklaring i `observer`, flytter du den til `slutning`. Ellers får eleven svaret før det er tid til å tenke.

| Eleven ser | Dårlig | God |
|---|---|---|
| Løsningen er blå, og fargen forsvinner når sinken står i | «Den blå fargen forsvant.» Gjentar | «Det er kobberionene som er blå. Når fargen er borte, er altså kobberionene brukt opp.» |
| Fehlings løsning blir rød | «Prøven viser at det er glukose.» For sikkert | «Prøven viser at det er et reduserende sukker, men ikke hvilket.» |
| Gassen slukker en brennende flis | «Karbondioksid er tyngre enn luft.» Lærebok, og ikke det vi så | «Gassen holder ikke liv i en flamme. Det passer med karbondioksid, men også med nitrogen, så vi trenger kalkvannet også.» |
| Pæra lyser svakere med to i serie | «Resistansen øker.» Ordet er ikke forklart | «Pærene deler spenningen fra kilden. Hver av dem får bare halvparten, og derfor lyser de svakt.» |
| 50 mL gir 44 s, og 20 mL gir 110 s | «Mer hydrogenperoksid gir høyere fart.» Bruker ikke tallene | «Altså gir 2,5 ganger så mye hydrogenperoksid 2,5 ganger så høy fart, og det kaller vi første orden.» |
| To titreringer gir likt forbruk | «Resultatet er riktig.» Det vet vi ikke | «To like målinger viser at vi arbeider jevnt. De kan likevel ha den samme feilen begge to.» |

`svar` svarer på hensikten, og ikke på hva vi gjorde: «Saltsyra er 0,0985 mol/L, og usikkerheten er under én prosent», ikke «Vi har titrert en saltsyre».

Mønstrene er `alkalimetaller-i-vann` (naturfag), `serie-og-parallell` (strøm), `titrering-sterk-syre` (kjemi 1), `daniell-celle` (kjemi 2) og `jodklokke` (utforsk).
`node tools/kjemi/forsok.ts --slutninger` viser hvilke forsøk som mangler dem, og hva som er galt med dem som finnes. Riggen krever lengdene og sier fra når slutningen er nesten lik observasjonen.
Kontroller tallene mot rapporten fra `node tools/kjemi/forsok.ts <id>` før du skriver dem.

## Laben venter mens eleven leser

Hensikten, steget, observasjonen, slutningen og funnene tar ekte tid, men ingen tid i laben. Klokka og måleren står på det teksten sier, og ingenting brukes opp. Bildet lever: flammer, bobler og bølger tegnes videre. Da er tallene de samme uansett hvor lang teksten er, hvor fort det spilles og hvordan eleven blar. `tests/handbok-lesetid.test.ts` passer på det.

- Etter `vent`, `titrer` og `les-av` står laben med det samme. Slutter steget med noe annet, for eksempel `hell` eller `rør`, går den i tre sekunder til (`ETTERPA` i `runner.ts`), så virvelen roer seg.
- Skal eleven se noe som tar lengre tid, slutter steget med en `vent` med `fart: 1`: `{ a: 'vent', s: 8, fart: 1 }`. Observasjonen står på kortet mens det skjer.
- Trenger noe tid før neste steg (kjøle seg, synke, renne av), må tida stå som `vent`. Lesetida hjelper ikke.
- I «Gjør selv» går laben i vanlig fart mens eleven arbeider. Den står bare når laben har vist steget, eller når eleven leser slutningen, og går igjen så snart eleven tar i noe eller trykker Neste.

## Uhell med vilje: `bareILaben`

Noen regler forstår man først når man ser hva som skjer uten dem. I laben kan klassen se det trygt. Mønsteret er det siste steget i `alkalimetaller-i-vann`, der natriumbiten er for stor.

- Sett steget sist, så forsøket er ferdig for den som gjør det i klasserommet. Kortet og håndboka skriver «Bare her i laben. Gjør det aldri på ordentlig.» over steget.
- Endre bare én ting fra det trygge forsøket. Da viser uhellet hvorfor regelen finnes.
- Hent stoffet med `tilsett` i steget. Mengden skal ikke stå i `kjemikalier`, for lista er det læreren henter.
- `slutning` sier hvorfor regelen er som den er, med tall: «Dobbelt så lang kant gir åtte ganger så mye metall …»
- `hms.tekst` sier at steget bare finnes i laben.

```ts
{ tekst: 'Hva om biten er for stor? …', bareILaben: true, handlinger: [ …, { a: 'vent', til: { t: 'hendelse', id: 'uhell:alkalimetall', obj: 'kar' }, maks: 20, fart: 1 }, { a: 'vent', s: 4, fart: 1 }],
  ferdig: { t: 'hendelse', id: 'uhell:alkalimetall', obj: 'kar' } }
```

## Benken

Arbeidsflaten er x fra −0,95 (venstre) til 0,95 og z fra −0,32 (bak) til 0,34 (foran), i meter.

| Hva | Hvor |
|---|---|
| Det forsøket handler om | x ≈ 0, z ≈ 0 |
| Stativ med byretteklemme | `[-0.062, 0.006]` gir kolben under byretta i (0, 0) |
| Flasker | venstre side, z ≈ −0,13 |
| Glass du heller fra | venstre side, z ≈ 0,03 |
| Avfall, ferdige glass, sprøyteflaske | høyre side |
| Verktøy | foran, z ≈ 0,2 |

Radius: begerglass 100 mL 2,6 cm og 250 mL 3,6 cm, erlenmeyerkolbe 250 mL 4,2 cm, reagensrørstativ 11,6 cm, vekt 11,7 cm. Pipetta ligger og er 50 cm lang.
`--plan` viser avtrykkene.

## Handlingene

- **Sitter noe i noe annet, går det an å utelate `at` i `ta-fram`** når neste handling er `plasser`. Tomt spor finnes selv; skriv `slot` når det er flere.
- **`vent`**: bruk helst `til` med noe målbart, og sett `maks`. Uten `fart` raffes tiden automatisk, først sakte og så raskere.
  `fart: 1` når det skjer noe som skal ses. Et tall over 1 gir fast raffing. `vent` med `s` går på omtrent seks sekunder når `s` er stor.
- **`kamera`**: `vinkel` er [sideveis, høyde] i grader. 0 er rett forfra, positiv sideveis er fra høyre, og høyde er over vannrett. `avstand` er i meter. Regissøren (`src/handbook/regi.ts`) tilpasser bildet til den delen av skjermen som er fri, og snur seg litt når en etikett eller et instrument står foran.
  - Alt i `mot` får plass. Uten `avstand` blir det så stort som mulig. Med en `avstand` som er mye kortere enn det som trengs, blir det et nærbilde av innholdet.
  - Pek på det eleven skal følge med på, ikke på måleren. Kameraet går selv til det som helles i, til prøven, til flammen og til displayet på en `les-av`, og tilbake når steget er ferdig. Du trenger bare en ny `kamera` når eleven skal følge med på noe annet.
  - `tests/kamera-*.test.ts` spiller alle forsøkene på PC, nettbrett og mobil, og feiler når det som skjer, er utenfor den frie delen, for lite eller skjult.
- **`mørkt`** på et steg slukker lyset i rommet mens steget vises: `true` fra starten av steget, eller et tall for hvor mange handlinger som skal være gjort først. Lyset tennes igjen når neste steg ikke har det.
  Uten `avstand` får alt i `mot` plass. Gode valg er `[8, 14]` for et glass, `[0, 8]` for reagensrør og `[8, 0]` for avlesning av byrette.
- **`si`** er fortellerstemmen. Bruk den bare til noe som ikke står i `tekst` eller `tips`.
- **`les-av`** med `navn` gir en måling i rapporten og i journalen.
- **Stoff-id-er** er ikke alltid det du tror: eddiksyre heter `etansyre`, og `eddik` er den ferdige 7 %-løsningen. Slå opp slik, fra `kjemilab/`:
  `node -e "import('./src/chem/parse.ts').then(m=>console.log(m.tolk('20 mL 0,1 M eddiksyre').reagens))"`
- **Stoffmengder** i `mol` og `kons` må ha fase: `aq:Na+`, `s:CaCO3`, `g:CO2` (bar), `org:heptan`. Uten fase blir svaret 0. Riggen sier fra.

## Utstyr laben ikke har

Skriv det i `dessuten: ['Tusj', 'Votter', 'Papirhåndklær']`. Håndboken viser det under «Dessuten i klasserommet». Ikke skriv slike ting inn i navnet på noe annet.
Et stort utvalg finnes: se `docs/UTSTYR.md`. Dette blir lett glemt:

| Trenger du | Bruk |
|---|---|
| digel som skal gløde | `leirtrekant` på trefoten eller stativringen, og digelen i trekanten. På trådnettet blir den bare 350–400 °C |
| tett propp til risting eller lagring | `propp`. `plasser` velger størrelsen selv. Gass og varme skyver den ut. Til slange bruker du `gummipropp` |
| holde et reagensrør i flammen | la en `reagensrorklype` ligge på benken. `test` med `hvor: 'flamme'` griper den selv, og legger den tilbake |
| biter opp av rør og kolber | `pinsett` med `storrelse: 'lang'`: `{ a: 'test', verktoy: 'pinsett', i: 'ror' }`, så `{ a: 'hell', fra: 'pinsett', til: 'urglass' }` |
| hvitt under en kolbe | `ark` med `at`, og glass på samme sted. Under en byrette: `{ a: 'plasser', id: 'ark', i: 'stativ' }`, eller `byretteoppsett('…', true)` |
| kryss som blir borte | `ark` med `storrelse: 'kryss'`. Vent til `{ t: 'kryss', obj: 'kolbe', synlig: false }` |
| 1 eller 5 mL nøyaktig | `pipette` med `storrelse: '1'` eller `'5'` |
| fylle en kyvette | `drapeteller` på benken og `pipetter` til kyvetta. Til andre glass: `med: 'dråpepipette'`, høyst 3 mL |
| veie på milligram | `vekt` med `storrelse: '0.001'` (høyst 320 g), eller `analysevekt` med vindskjerm (220 g) |
| startlinje og front | `{ a: 'test', verktoy: 'blyant', i: 'papir' }`: et tørt ark får startlinje, og et vått får merke ved fronten. Med `linjal` som verktøy måles avstandene, og Rf regnes ut |
| gass over en elektrode i et begerglass | `elektrode` med `storrelse: 'krok'`: karbonstav som peker opp, på isolert ledning over kanten |

## Håndgrepene

Det teksten ber eleven gjøre med hendene, skal «Vis meg» vise. Alt dette er vanlige handlinger. De virker også fra menyen på utstyret og fra skrivefeltet
(«skyll elektroden», «puss båndet», «luft ut skilletrakten»). Sprøyteflaske, tørkepapir, sandpapir og tusj kommer inn i bildet av seg selv. Står de på benken, blir de derfra brukt.

| Grepet | Handling |
|---|---|
| skylle elektrode, sonde, glasstav, saltbro eller propp | `{ a: 'skyll', id: 'elektrode', over: 'avfall' }`. Vannet havner i `over`. Uten `over` brukes glasset som har «Avfall» eller «Skyll» på etiketten. `s` er sekunder med stråle. Finnes det ikke, blir et begerglass merket «Avfall» tatt fram |
| fukte lakmuspapir, universalpapir eller filterpapir | `{ a: 'skyll', id: 'papir' }`. Papiret trenger ikke noe glass under |
| tørke av | `{ a: 'tørk', id: 'elektrode' }` |
| prøve om belegget sitter | `{ a: 'tørk', id: 'nokkel', gni: true }`. Løst belegg smitter av på papiret og blir borte fra flaten, og tett belegg sitter |
| pusse blankt | `{ a: 'puss', id: 'elektrode' }`. `id` kan også være et glass eller ei tang med et bånd i. Med `med: 'tang'` skrapes det med kanten av digeltanga |
| bøye bånd eller tråd | `{ a: 'bøy', id: 'tang' }` når tanga eller pinsetten holder det |
| ta litt av et fast stoff, også en våt filterkake | `{ a: 'hell', fra: 'trakt', til: 'ror', mL: 0.03 }`. Da brukes spatelen på benken når den er ledig. Står det væske over bunnfallet, er det væska som helles; bruk `dekanter: true` når bunnfallet skal bli igjen |
| løfte en bit med pinsett | `{ a: 'test', verktoy: 'pinsett', i: 'urglass' }`, så `{ a: 'hell', fra: 'pinsett', til: 'kar' }` |
| lufte ut skilletrakten | propp i, `rist`, så `{ a: 'luft', id: 'trakt' }`. Trakta snus, og krana åpnes med stilken opp |
| tusjstrek på glass | `{ a: 'merk', id: 'ror' }` ved væskeflata, `cm: [2, 4]` i faste høyder, eller `del: 4` for å dele avstanden mellom to streker i fire. `linjal` på glasset måler strekene |
| startlinje med merker | `{ a: 'test', verktoy: 'blyant', i: 'plate', merker: [0.15, 0.38, 0.62, 0.85] }`. 0 er venstre kant og 1 er høyre |
| ring rundt flekkene | `blyant` på en plate der fronten er merket. Den tegner det du ser, så UV-lampa må være på for flekker som bare synes der. `linjal` måler så til midten av hver ring |
| se om glasset har frosset fast | `{ a: 'løft', id: 'beger' }`. Sitter det fast i skåla under, blir den med opp |
| dott i åpningen | `bomullsdott` (`storrelse: 'glassull'` når det blir varmt) og `plasser`. Den slipper gass ut. Ta den bort før du heller noe i |
| verneskjold | `verneskjold` er en klar plate på to føtter. Den står i veien for det som er bak, så sett den med `flytt` når alt er klart. Brillene og hanskene heter `vernebriller` |
| ta av lokket på en isoporkopp | `{ a: 'sett', id: 'kopp', felt: 'lokk', verdi: false }`, før du heller, tilsetter, rører eller tømmer. Legg det på igjen når du er ferdig, og si begge deler i teksten. Føleren står i hullet midt i lokket. Se ned i koppen med `vinkel: [0, 55]` |
| veie noe riktig | `koble-fra` ledninger og slanger, ta ut føleren og tørk staven først. Det som henger i, drar i vekta. `tests/handbok-orden.ts` sier fra om dette, om helling gjennom lokk, propp og urglass, og om avlesninger teksten ber om og steget mangler |

Å sette et rør eller en sylinder i sporet `oppsamling` skjer rolig: Røret fylles fra karet, åpningen lukkes, røret snus og senkes, og lokket tas bort under vann. Står det en `krok`-elektrode med tuppen opp i karet, går røret ned over den. Da er `i` elektroden: `{ a: 'plasser', id: 'ror', i: 'anode' }`.

Flaten på en elektrode viser hva som har skjedd: `vaat` (skylt), `blank` (pusset), `etset` (matt der den er tært) og `beleggJ`, som er strømtettheten belegget kom ved. Under 0,036 A/cm² blir belegget tett og lyst, og over blir det mørkt og kornete og smitter av. Høyden belegget rekker til, står i `beleggH`, så det sitter igjen når elektroden løftes opp.
Et glass som er kaldere enn 0 °C, får rim på utsiden av seg selv (`rim`).
En nøkkel er `{ type: 'elektrode', storrelse: 'nokkel' }`, og den er forniklet når ikke noe annet er valgt.

## Fallgruver

- Trakta renner etter. Vent til den er tom før du tar den bort, ellers havner luten på benken.
- Steng krana før byretta er tom.
- `ferdig` med `<` er ofte sann før steget. Sjekk noe som *kommer*, ikke noe som mangler.
- Skarpe omslag går forbi på én dråpe. Godta hele området fra første varige fargeskifte: gult til grønt eller blått er `hue: [75, 240]`.
- Natron i eddik skummer kraftig og er ferdig på få sekunder. Koble slangen før du heller. I klasserommet teller elevene til tre før de setter i proppen, så det verste skummet får legge seg: `{ a: 'vent', s: 3 }` før `plasser`. Venter du lenger, blir det lite gass igjen til slangen.
- En løsning som får stå, fordamper litt og tar opp CO₂. Ikke krev mer enn tre gjeldende siffer.

## Oppskrifter

Alle oppskriftene kjøres av `tests/handbok-monster.test.ts`, så de virker med motoren slik den er nå. `slutt` er det som er sant etterpå.

### Titrering

Fylling, skylling og avlesning står i `titrering-sterk-syre`. Dette er kjernen.

```js oppskrift
{ navn: 'titrering',
  oppsett: [
    { a: 'ta-fram', type: 'stativ', id: 'stativ', at: [-0.062, 0.006] },
    { a: 'ta-fram', type: 'byretteklemme', id: 'klemme' }, { a: 'plasser', id: 'klemme', i: 'stativ' },
    { a: 'ta-fram', type: 'byrette', id: 'byrette', innhold: [{ sub: 'NaOH', M: 0.1, mL: 50 }] }, { a: 'plasser', id: 'byrette', i: 'klemme' },
    { a: 'ta-fram', type: 'erlenmeyerkolbe', id: 'kolbe', storrelse: '250', at: [0.2, 0.1], innhold: [{ sub: 'etansyre', M: 0.1, mL: 20 }, { sub: 'H2O', mL: 20 }] },
  ],
  handlinger: [
    { a: 'tilsett', til: 'kolbe', hva: { sub: 'fenolftalein', drops: 3 } },
    { a: 'plasser', id: 'kolbe', i: 'byrette' },
    { a: 'titrer', byrette: 'byrette', til: { t: 'farge', obj: 'kolbe', hue: [290, 345], metningMin: 0.08 } },
    { a: 'les-av', id: 'byrette', navn: 'Sluttvolum' },
  ],
  slutt: [{ t: 'maler', obj: 'byrette', min: 19.8, max: 20.3 }, { t: 'pH', obj: 'kolbe', op: '>', v: 8 }] }
```

### Gassoppsamling over vann

Målesylinderen settes i sporet `oppsamling` i et kar med vann. Da er den full av vann og står opp ned. Den viser gassvolumet.

```js oppskrift
{ navn: 'gassoppsamling',
  oppsett: [
    { a: 'ta-fram', type: 'glasskar', id: 'kar', at: [0.28, 0], innhold: [{ sub: 'H2O', mL: 1500 }] },
    { a: 'ta-fram', type: 'malesylinder', id: 'sylinder', storrelse: '100' }, { a: 'plasser', id: 'sylinder', i: 'kar', slot: 'oppsamling' },
    { a: 'ta-fram', type: 'erlenmeyerkolbe', id: 'kolbe', storrelse: '100', at: [0, 0], innhold: [{ sub: 'HCl', M: 2, mL: 50 }] },
    { a: 'ta-fram', type: 'gummipropp', id: 'propp', at: [-0.12, 0.08] },
  ],
  handlinger: [
    { a: 'koble', fra: 'propp', til: 'sylinder', med: 'slange' },
    { a: 'tilsett', til: 'kolbe', hva: { sub: 'Mg', g: 0.06, form: 'band' } },
    { a: 'plasser', id: 'propp', i: 'kolbe' },
    { a: 'vent', til: { t: 'maler', obj: 'sylinder', min: 40 }, maks: 300 },
    { a: 'vent', s: 60 },
    { a: 'les-av', id: 'sylinder', navn: 'Gassvolum' },
  ],
  slutt: [{ t: 'maler', obj: 'sylinder', min: 50, max: 66 }] }
```

### Kolbe i vannbad som kan senkes

Kolbeklemma når ut over plata, som står ved siden av stativfoten. Løftet kommer først, så plata, så badet. Med `hoyde: 0.06` på løftet er varmen borte fra kolben på et øyeblikk.

```js oppskrift
{ navn: 'bad på løft',
  oppsett: [
    { a: 'ta-fram', type: 'stativ', id: 'stativ', at: [-0.15, -0.02] },
    { a: 'ta-fram', type: 'kolbeklemme', id: 'klemme' }, { a: 'plasser', id: 'klemme', i: 'stativ' },
    { a: 'ta-fram', type: 'rundkolbe', id: 'kolbe', innhold: [{ sub: 'H2O', mL: 50 }] }, { a: 'plasser', id: 'kolbe', i: 'klemme' },
    { a: 'ta-fram', type: 'laboratorieloft', id: 'loft' }, { a: 'plasser', id: 'loft', i: 'klemme', slot: 'under' },
    { a: 'ta-fram', type: 'varmeplate', id: 'plate' }, { a: 'plasser', id: 'plate', i: 'loft' },
    { a: 'ta-fram', type: 'begerglass', id: 'bad', storrelse: '600', innhold: [{ sub: 'H2O', mL: 350, T: 80 }] }, { a: 'plasser', id: 'bad', i: 'plate' },
  ],
  handlinger: [
    { a: 'vent', s: 300 },
    { a: 'sett', id: 'klemme', felt: 'hoyde', verdi: 0.42 },
    { a: 'sett', id: 'loft', felt: 'hoyde', verdi: 0.06 },
  ],
  slutt: [{ t: 'temp', obj: 'kolbe', op: '>', C: 45 }] }
```

### Gløding i digel

I leirtrekanten blir digelen 600–700 °C med blå flamme. Skal stoffet bare miste krystallvann, holder du flammen lav: kobbersulfat spaltes rundt 600 °C.

```js oppskrift
{ navn: 'digel i leirtrekant',
  oppsett: [
    { a: 'ta-fram', type: 'trefot', id: 'trefot', at: [0, 0] },
    { a: 'ta-fram', type: 'leirtrekant', id: 'trekant' }, { a: 'plasser', id: 'trekant', i: 'trefot' },
    { a: 'ta-fram', type: 'digel', id: 'digel', innhold: [{ sub: 'NaHCO3', g: 2 }] }, { a: 'plasser', id: 'digel', i: 'trekant' },
    { a: 'ta-fram', type: 'bunsenbrenner', id: 'brenner' }, { a: 'plasser', id: 'brenner', i: 'trefot' },
  ],
  handlinger: [
    { a: 'tenn', id: 'brenner' },
    { a: 'sett', id: 'brenner', felt: 'luft', verdi: 1 },
    { a: 'vent', s: 400 },
  ],
  slutt: [{ t: 'temp', obj: 'digel', op: '>', C: 550 }, { t: 'fast', obj: 'digel', sub: 'Na2CO3', minG: 1.2 }] }
```

### Kromatografi med blyant og linjal

```js oppskrift
{ navn: 'papirkromatografi',
  oppsett: [
    { a: 'ta-fram', type: 'kromatografipapir', id: 'papir', at: [0, 0.1] },
    { a: 'ta-fram', type: 'blyant', id: 'blyant', at: [0.2, 0.2] }, { a: 'ta-fram', type: 'linjal', id: 'linjal', at: [-0.3, 0.2] },
    { a: 'ta-fram', type: 'begerglass', id: 'gul', storrelse: '100', at: [0.3, 0], innhold: [{ sub: 'tartrazin', M: 0.01, mL: 5 }] },
    { a: 'ta-fram', type: 'begerglass', id: 'kar', storrelse: '250', at: [0, -0.1], innhold: [{ sub: 'H2O', mL: 20 }] },
  ],
  handlinger: [
    { a: 'test', verktoy: 'blyant', i: 'papir' },
    { a: 'pipetter', fra: 'gul', til: 'papir', mL: 0.002 },
    { a: 'plasser', id: 'papir', i: 'kar' },
    { a: 'vent', s: 300 },
    { a: 'løsne', id: 'papir' },
    { a: 'test', verktoy: 'blyant', i: 'papir' },
    { a: 'test', verktoy: 'linjal', i: 'papir' },
  ],
  slutt: [{ t: 'maler', obj: 'papir', min: 2, max: 9 }] }
```

### Filtrering

`filtrer` heller litt om gangen, så trakta ikke renner over. Fell ut stoffet først, og la det synke.

```js oppskrift
{ navn: 'filtrering',
  oppsett: [
    { a: 'ta-fram', type: 'begerglass', id: 'beger', storrelse: '100', at: [-0.12, 0.03], innhold: [{ sub: 'CuSO4', M: 0.2, mL: 20 }] },
    { a: 'ta-fram', type: 'erlenmeyerkolbe', id: 'kolbe', storrelse: '250', at: [0.03, 0] },
    { a: 'ta-fram', type: 'trakt', id: 'trakt', state: { filterpapir: true } }, { a: 'plasser', id: 'trakt', i: 'kolbe' },
  ],
  handlinger: [
    { a: 'tilsett', til: 'beger', hva: { sub: 'NaOH', M: 0.5, mL: 20 } },
    { a: 'rør', id: 'beger', s: 5 },
    { a: 'vent', s: 30 },
    { a: 'filtrer', fra: 'beger', trakt: 'trakt' },
  ],
  slutt: [{ t: 'fast', obj: 'trakt', sub: 'Cu(OH)2', minG: 0.3 }, { t: 'volum', obj: 'kolbe', op: '>', mL: 30 }, { t: 'farge', obj: 'kolbe', metningMax: 0.1 }] }
```

### Destillasjon

Kolben henger i klemma over brenneren. Kjøleren settes i destillasjonshodet, og forlaget (`under`) i kjøleren.

```js oppskrift
{ navn: 'destillasjon',
  oppsett: [
    { a: 'ta-fram', type: 'stativ', id: 'stativ', at: [-0.2, 0] },
    { a: 'ta-fram', type: 'klemme', id: 'klemme' }, { a: 'plasser', id: 'klemme', i: 'stativ' },
    { a: 'ta-fram', type: 'rundkolbe', id: 'kolbe', storrelse: '250', innhold: [{ sub: 'etanol', mL: 50 }, { sub: 'H2O', mL: 50 }] }, { a: 'plasser', id: 'kolbe', i: 'klemme' },
    { a: 'ta-fram', type: 'destillasjonsbro', id: 'hode' }, { a: 'plasser', id: 'hode', i: 'kolbe' },
    { a: 'ta-fram', type: 'liebigkjoler', id: 'kjoler', state: { vann: true } }, { a: 'plasser', id: 'kjoler', i: 'hode' },
    { a: 'ta-fram', type: 'termometer', id: 'termometer' }, { a: 'plasser', id: 'termometer', i: 'hode' },
    { a: 'ta-fram', type: 'erlenmeyerkolbe', id: 'forlag', storrelse: '100' }, { a: 'plasser', id: 'forlag', i: 'kjoler' },
    { a: 'ta-fram', type: 'bunsenbrenner', id: 'brenner' }, { a: 'plasser', id: 'brenner', i: 'stativ', slot: 'fot' },
  ],
  handlinger: [
    { a: 'tenn', id: 'brenner' },
    { a: 'vent', til: { t: 'volum', obj: 'forlag', op: '>', mL: 20 }, maks: 1200 },
    { a: 'les-av', id: 'termometer', navn: 'Damptemperatur' },
    { a: 'slukk', id: 'brenner' },
  ],
  slutt: [{ t: 'volum', obj: 'forlag', op: '>', mL: 20 }, { t: 'kons', obj: 'forlag', ref: 'aq:etanol', op: '>', v: 10 }] }
```

### Elektrolyse

Pluss gir anoden. Hendelsene heter `elektrode:Cl2/Cl-:oks` og `elektrode:Cu+2/Cu:red`. Belegget ligger i `state.belegg`.

Elektrolyse av klorider gir klorgass, og labben advarer mot den. Det skal den gjøre. Sett `avtrekk: true` i `hms`, og nevn klor i `hms.tekst`. `farer` i oppskriften er advarslene testen venter.

```js oppskrift
{ navn: 'elektrolyse',
  oppsett: [
    { a: 'ta-fram', type: 'begerglass', id: 'beger', storrelse: '100', at: [0, 0], innhold: [{ sub: 'CuCl2', M: 0.5, mL: 80 }] },
    { a: 'ta-fram', type: 'elektrode', id: 'anode', state: { sub: 'C' } }, { a: 'plasser', id: 'anode', i: 'beger' },
    { a: 'ta-fram', type: 'elektrode', id: 'katode', state: { sub: 'C' } }, { a: 'plasser', id: 'katode', i: 'beger' },
    { a: 'ta-fram', type: 'stromforsyning', id: 'strom', at: [0.3, -0.1] },
  ],
  handlinger: [
    { a: 'koble', fra: 'strom', til: 'anode', med: 'ledning', polFra: '+' },
    { a: 'koble', fra: 'strom', til: 'katode', med: 'ledning', polFra: '-' },
    { a: 'sett', id: 'strom', felt: 'U', verdi: 4 },
    { a: 'sett', id: 'strom', felt: 'pa', verdi: true },
    { a: 'vent', s: 180 },
    { a: 'sett', id: 'strom', felt: 'pa', verdi: false },
  ],
  slutt: [{ t: 'hendelse', id: 'elektrode:Cl2/Cl-:oks' }, { t: 'hendelse', id: 'elektrode:Cu+2/Cu:red' }],
  farer: [/klorgass.*avtrekk/i] }
```

### Elektrode som pusses, skylles, tørkes og veies

Avfallsglasset finnes på etiketten. `skyll` løfter elektroden opp av glasset den står i, og setter den tilbake. Skal den videre, kommer `plasser` til slutt.

```js oppskrift
{ navn: 'pusse, skylle og veie',
  oppsett: [
    { a: 'ta-fram', type: 'begerglass', id: 'bad', storrelse: '250', at: [0, 0], innhold: [{ sub: 'CuSO4', M: 0.5, mL: 150 }] },
    { a: 'ta-fram', type: 'begerglass', id: 'avfall', storrelse: '250', at: [0.16, 0.06], etikett: 'Avfall' },
    { a: 'ta-fram', type: 'elektrode', id: 'sink', storrelse: 'strimmel', state: { sub: 'Zn' }, at: [-0.2, 0.12] },
    { a: 'ta-fram', type: 'vekt', id: 'vekt', at: [-0.36, 0] },
  ],
  handlinger: [
    { a: 'puss', id: 'sink' },
    { a: 'plasser', id: 'sink', i: 'bad' },
    { a: 'vent', s: 60 },
    { a: 'skyll', id: 'sink' },
    { a: 'tørk', id: 'sink' },
    { a: 'plasser', id: 'sink', i: 'vekt' },
    { a: 'les-av', id: 'vekt', navn: 'Masse etterpå' },
  ],
  slutt: [{ t: 'plassert', obj: 'sink', i: 'vekt' }, { t: 'volum', obj: 'avfall', op: '>', mL: 5 }] }
```

### Reagensrørserie

Fyll rørene med det samme, og tilsett ulike stoffer. Etiketter gjør at eleven vet hva som er hva.

```js oppskrift
{ navn: 'reagensrørserie',
  oppsett: [
    { a: 'ta-fram', type: 'reagensrorstativ', id: 'rorstativ', at: [0, 0] },
    { a: 'ta-fram', type: 'reagensror', id: 'klorid', etikett: 'Cl⁻', innhold: [{ sub: 'NaCl', M: 0.1, mL: 3 }] }, { a: 'plasser', id: 'klorid', i: 'rorstativ', slot: 'hull2' },
    { a: 'ta-fram', type: 'reagensror', id: 'jodid', etikett: 'I⁻', innhold: [{ sub: 'KI', M: 0.1, mL: 3 }] }, { a: 'plasser', id: 'jodid', i: 'rorstativ', slot: 'hull3' },
    { a: 'ta-fram', type: 'reagensror', id: 'nitrat', etikett: 'NO₃⁻', innhold: [{ sub: 'KNO3', M: 0.1, mL: 3 }] }, { a: 'plasser', id: 'nitrat', i: 'rorstativ', slot: 'hull4' },
  ],
  handlinger: [
    { a: 'tilsett', til: 'klorid', hva: { sub: 'AgNO3', M: 0.1, drops: 10 } },
    { a: 'tilsett', til: 'jodid', hva: { sub: 'AgNO3', M: 0.1, drops: 10 } },
    { a: 'tilsett', til: 'nitrat', hva: { sub: 'AgNO3', M: 0.1, drops: 10 } },
    { a: 'vent', s: 3, fart: 1 },
  ],
  slutt: [{ t: 'fast', obj: 'klorid', sub: 'AgCl', minG: 0.005 }, { t: 'fast', obj: 'jodid', sub: 'AgI', minG: 0.008 }, { t: 'farge', obj: 'nitrat', metningMax: 0.05 }] }
```

### Oppvarming

Trefot med brenner under. En varmeplate er tryggere ved brennbare væsker: `sett` feltet `varme` i °C.

```js oppskrift
{ navn: 'oppvarming',
  oppsett: [
    { a: 'ta-fram', type: 'trefot', id: 'trefot', at: [0, 0] },
    { a: 'ta-fram', type: 'begerglass', id: 'beger', storrelse: '250', innhold: [{ sub: 'H2O', mL: 100 }] }, { a: 'plasser', id: 'beger', i: 'trefot', slot: 'topp' },
    { a: 'ta-fram', type: 'bunsenbrenner', id: 'brenner' }, { a: 'plasser', id: 'brenner', i: 'trefot', slot: 'under' },
    { a: 'ta-fram', type: 'termometer', id: 'termometer' }, { a: 'plasser', id: 'termometer', i: 'beger' },
  ],
  handlinger: [
    { a: 'tenn', id: 'brenner' },
    { a: 'vent', til: { t: 'temp', obj: 'beger', op: '>', C: 60 }, maks: 600 },
    { a: 'slukk', id: 'brenner' },
    { a: 'les-av', id: 'termometer', navn: 'Temperatur' },
  ],
  slutt: [{ t: 'temp', obj: 'beger', op: '>', C: 58 }] }
```

### Kalorimeter

Termometeret bruker et halvt minutt på å stille seg inn. Vent før du leser av, både før og etter.

```js oppskrift
{ navn: 'kalorimeter',
  oppsett: [
    { a: 'ta-fram', type: 'kalorimeter', id: 'kalorimeter', at: [0, 0], innhold: [{ sub: 'HCl', M: 1, mL: 50 }] },
    { a: 'ta-fram', type: 'termometer', id: 'termometer' }, { a: 'plasser', id: 'termometer', i: 'kalorimeter' },
    { a: 'ta-fram', type: 'begerglass', id: 'lut', storrelse: '100', at: [-0.15, 0.03], innhold: [{ sub: 'NaOH', M: 1, mL: 50 }] },
  ],
  handlinger: [
    { a: 'vent', s: 40 },
    { a: 'les-av', id: 'termometer', navn: 'Starttemperatur' },
    { a: 'hell', fra: 'lut', til: 'kalorimeter' },
    { a: 'rør', id: 'kalorimeter', s: 10 },
    { a: 'vent', s: 30 },
    { a: 'les-av', id: 'termometer', navn: 'Høyeste temperatur' },
  ],
  slutt: [{ t: 'maler', obj: 'termometer', min: 25.5, max: 27.2 }] }
```
