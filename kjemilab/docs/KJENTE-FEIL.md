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
39. Lite reagensrør i kolbe (sporet `ror`): røret står på skrå under proppen og ligger etterpå, sett på bilder 23.12. Gjenstår: at kolben tippes litt mens handlingen `tipp` går, er ikke sett.


## Fra den som laget ekstrautstyret (gjelder src/ui og tools)

## Fra prøvebrukerne (23.12, rettet i samme slengen; regresjonstester i tests/provebrukere.test.ts)
40. Destillasjonen mangler vannslanger og klemme på kjøleren. Oppskrift: en slangetype i `src/render/scene/faste.ts` (som gasslangen) fra stussene på `liebigkjoler` til krana, slått på når `state.vann` er sann, og et spor `kjeft` på en ny klemme i `naturfag-b.ts`, oppsettet i `destillasjon-rodvin`.
41. En brennende skål slukkes med «Slukk», uten noe lokk å legge over. Oppskrift: utstyret `metallokk` med tag `lokk` i `catalog-ekstra.ts`, `munnSpor` på skål og digel, og at `flamme` i `gasflow.ts` går tom for oksygen når `apning` er tett.
42. Ved filtrering helles det ikke langs glasstaven, og tuppen av trakta berører ikke glassveggen. Oppskrift: `filtrer` i `actions.ts` holder også `glasstav` (som i `grep.ts`), og `under`-sporet på trakta flyttes `rInni − stilkradius` til siden.
43. Et rør som holdes for hånd i flammen, har ingen synlig reagensrørklype. Oppskrift: `Redskap` i `src/render/scene/handlinger.ts` for `test` med reagensrør i brenner, festet i ankeret `grep`.
44. «På benken» i Utstyr har ikke søkefelt.
