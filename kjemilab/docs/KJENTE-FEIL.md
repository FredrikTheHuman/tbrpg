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
54. `utstyr_eksport.py` må pakke alle tre settene med meshopt, ellers blir utstyr.glb og utstyr-strom.glb store igjen ved nytt bygg. `meshoptimizer` må stå i package.json (devDependencies).
56. Folieskåla under korken får mørke felt når det står mørkt utstyr nær. Sjekk speilingen.
57. Strålen ved helling (helling-av-kobbersulfat-ny.mp4, 1,5 s): taggene på væskeflaten er borte, men strålen har sagtannet venstre kant, en utbuling like under tuten, og er for bred. Den skal ha glatt kant, være bredest ved tuten og smalne jevnt (A·v = konstant). Etter hellingen skal siste rest gå over i dråper fra tuten.
58. Oppslaget i src/chem/search.ts og parse.ts gir fortsatt et svar på ord det ikke kjenner («saft» → natriumklorid, «eddk» → 1,2-dikloretan). Skrivefeltet stopper dem nå selv (src/ui/sikker.ts), men andre som kaller `tolk()` direkte, får feil stoff. Oppskrift i motorfeil/punkt58-oppslaget-gjetter-paa-korte-ord.md.
59. Titrering («vis-meg-titrering-med-avspiller.png»): teksten sier at løsningen blir blå et øyeblikk der luten treffer, men i bildet er løsningen jevnt gul rundt strålen. Vis en liten sky med indikatorens basefarge der strålen eller dråpen treffer, som sprer seg og forsvinner på 1–2 s, og som varer lenger nær omslaget. Gjelder alle titreringer med indikator (også fenolftalein: rosa sky). Sjekk på film.
