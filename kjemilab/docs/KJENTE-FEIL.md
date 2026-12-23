# Kjente feil og ønsker til grafikk og UI

Ført av koordinator ut fra skjermbilder, filmer og rapporter. Stryk punkter når de er rettet og sett på nytt. Numrene beholdes, så hull i rekka betyr at punktet er løst.

## Sett på bilder
2. Propell i fart: ser riktig ut i film (motorkrets-bryteren-legges-over.mp4). Bare stillbilder ser røde ut. Ingen retting nødvendig.
5. Taggete kant på væskefilmen (skvulp-når-begerglasset-stanser.png, venstre side). Ikke sett igjen i nye filmer på «lav», men heller ikke sjekket på «høy».
9. Filtrering: trakta og kolben er sett på nytt på «høy» uten striper i kolbeveggen (23.12). Det som gjenstår, er en film av at det drypper.
14. Ikke sett på film: sikring som ryker, nullstilling av utstyr.

## Meldt av strømkontrollen

## UI

## Anbefalinger fra dem som laget rommet og strømmodellene (til den som eier src/render)
26. Speilingen i benken er slått av på «enklest», ikke på «lav». Vurder på en ekte skole-PC om den bør av på «lav» også.

## Sett i de første bildene fra appen (03:25)

## Meldt av elektrokjemi og labverden


## Fra den som laget ekstrautstyret (gjelder src/ui og tools)

## Fra prøvebrukerne (23.12)
Resten av funnene er rettet, med regresjonstester i `tests/provebrukere.test.ts`.
40. Destillasjonen mangler vannslanger og klemme på kjøleren. Oppskrift: en slangetype i `src/render/scene/faste.ts` (som gasslangen) fra stussene på `liebigkjoler` til krana, slått på når `state.vann` er sann, og et spor `kjeft` på en ny klemme i `naturfag-b.ts`, oppsettet i `destillasjon-rodvin`.
41. En brennende skål slukkes med «Slukk», uten noe lokk å legge over. Oppskrift: utstyret `metallokk` med tag `lokk` i `catalog-ekstra.ts`, `munnSpor` på skål og digel, og at `flamme` i `gasflow.ts` går tom for oksygen når `apning` er tett.
42. Ved filtrering helles det ikke langs glasstaven, og tuppen av trakta berører ikke glassveggen. Oppskrift: `filtrer` i `actions.ts` holder også `glasstav` (som i `grep.ts`), og `under`-sporet på trakta flyttes `rInni − stilkradius` til siden.
43. Et rør som holdes i flammen uten at det ligger en reagensrørklype på benken, henger løst i lufta. Oppskrift: `Redskap` i `src/render/scene/handlinger.ts` for `test` med reagensrør i brenner, festet i ankeret `grep`.
44. Begerglass under en elektrode i stativklemme: midten står 7–16 mm innenfor kanten på fotplata, men bunnen stikker utenfor. Flyttes glasset lenger inn, får ikke elektrode nummer to 2,4 cm avstand (test 56 i `lab-strom-kontroll`). Oppskrift: dypere fotplate i `MODELL_INFO.stativ` og modellen, eller kortere arm på `klemme`, og så 0.012 for alle i `utAvKanten` i `catalog.ts`.

## Sett ved filming og stillbilder (23.12)
59. Smelteelektrolyse i digel: en tynn, prikkete lys ring ligger rundt elektrodene i en vannrett flate litt over smelten (sett på «høy», 23.12). Oppskrift for å se den: PbBr2 i porselensdigel over brenner, to karbonelektroder og 12 V. Trolig der glassveggens sporing møter elektroden i et tett kar (`src/render/vessel/sporing.glsl.ts`).
60. Konsentrert saltsyre i åpent glass: den tynne røykstripa over kanten er så svak at den ikke ses på bilder på 1280×720. Avgjør om den skal bli tydeligere (`src/render/scene/effekter.ts`).
61. Lærebokmodus (skolemodell) gir feil farge i noen sterke løsninger, og minst 19 håndbokforsøk består ikke der. Vanlig modus er riktig og er nå forvalgt. Oppskrift i overleveringen `laerebokmodus-gir-feil-farge-i-sterke-loesninger.md`.
62. Motoren gir langsomt avkjølt blyjodid som `bunnfall`, ikke `krystaller`. Grafikken retter det selv i `src/render/scene/flak.ts`. Andre salter som krystalliserer langsomt, får ikke den hjelpen.
