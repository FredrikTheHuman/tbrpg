# Kjente feil og ønsker til grafikk og UI

Ført av koordinator ut fra skjermbilder, filmer og rapporter. Stryk punkter når de er rettet og sett på nytt. Numrene beholdes, så hull i rekka betyr at punktet er løst.

## Sett på bilder
2. Propell i fart: ser riktig ut i film (motorkrets-bryteren-legges-over.mp4). Bare stillbilder ser røde ut. Ingen retting nødvendig.
5. Taggete kant på væskefilmen (skvulp-når-begerglasset-stanser.png, venstre side). Ikke sett igjen i nye filmer på «lav», men heller ikke sjekket på «høy».
7. Mørkt rom: flekkete skap og for mørkt (rom-mørkt.png).
9. Filtrering: svake loddrette striper i kolbens vegg over væsken. Stripene i andre glass er speilbildet av vindusrekka og er riktige. Selve filtreringen er ikke sett på nytt.
14. Ikke sett på film: sikring som ryker, nullstilling av utstyr.
17. Luminol i mørkt rom er rettet (luminol-lyser-i-mørkt-rom.png). Gjenstår: en tynn, loddrett, lys strek i ett av vinduene i skumring, der gardinen slutter.

## Meldt av strømkontrollen

## UI

## Anbefalinger fra dem som laget rommet og strømmodellene (til den som eier src/render)
25. Overgangen dag/mørkt: kall `pl.setOmgivelse` på nytt med `rom.envKilder[modus]`. Overgangen for glass er ikke prøvd.
26. Speilingen i benken er slått av på «enklest», ikke på «lav». Vurder på en ekte skole-PC om den bør av på «lav» også.

## Sett i de første bildene fra appen (03:25)

## Meldt av elektrokjemi og labverden
37. Nylon: tråden må tegnes fra grenseflaten i glasset opp til pinsetten mens den trekkes (`act.data.trad`, cm) og henge i pinsetten etterpå (`state.trad`).
38. Filterpapir: farg papiret i trakt og Büchnertrakt etter `state.filterrest` (`farge`, `dekning`). Brunstein skal være brunsvart.
39. Lite reagensrør i kolbe (sporet `ror`): skal stå på skrå under proppen, og ligge når `state.veltet` er satt. Kolben bør tippes litt mens handlingen `tipp` går.
40. Reagensrør opp ned over et annet reagensrør (`invertert` i sporet `munn`): munningene skal møtes uten at glassene går i hverandre.
41. Kolbe i klemme nede i et vannbad: sjekk at badets væske tegnes rundt kolben, og at væskeflaten i badet ikke vises inne i kolben.
42. Smeltet salt med elektroder: bobler og brun bromdamp ved anoden, blank metallsmelte på bunnen av digelen.


## Fra den som laget ekstrautstyret (gjelder src/ui og tools)
53. `src/lab/instruments.ts` viser UV-flekker på TLC-plata også under 365 nm; fluorescensen i plata krever 254 nm.
56. Folieskåla under korken får mørke felt når det står mørkt utstyr nær. Sjekk speilingen.
58. Oppslaget i src/chem/search.ts og parse.ts gir fortsatt et svar på ord det ikke kjenner («saft» → natriumklorid, «eddk» → 1,2-dikloretan). Skrivefeltet stopper dem nå selv (src/ui/sikker.ts), men andre som kaller `tolk()` direkte, får feil stoff. Oppskrift i motorfeil/punkt58-oppslaget-gjetter-paa-korte-ord.md.
60. Helling, siste utgave (grafikk/bilder/ark.png 10:41): strålen er slank og fin, men i mottakerglasset blir det stående et mettet, blåfiolett felt i høyre side (#1020d0-aktig) som ikke blander seg ut og er mørkere enn løsningen som helles i. En lokal sky kan aldri være sterkere farget enn væska som kommer, og den skal synke, virvle og være borte 2–4 s etter at hellingen slutter.
