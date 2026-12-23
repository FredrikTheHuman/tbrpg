# Kjente feil og ønsker til grafikk og UI

Ført av koordinator ut fra skjermbilder, filmer og rapporter. Stryk punkter når de er rettet og sett på nytt.

## Sett på bilder
1. Elektroder i farget væske (elektrolyse-av-kobberklorid-i-stativklemme.png): to «hengende» mørke biter med lyse, grønnhvite firkanter under flaten mellom stavene. Brytning/speiling mot væskeflaten henter feil piksler.
2. Propell i fart: ser riktig ut i film (motorkrets-bryteren-legges-over.mp4). Bare stillbilder ser røde ut. Ingen retting nødvendig.
3. Reagensrør med fiolett væske: hard skrå fargeskjøt rosa/fiolett (skvulping-ny.mp4).
4. Begerflaten får mørk flekk når bølgen treffer høyre kant. Virvelen har harde, mørke reflekser ved veggen.
5. Taggete kant på væskefilmen (skvulp-når-begerglasset-stanser.png, venstre side).
6. Skum: overflaten glipper og viser mørke hull. Elefanttannkrem må filmes på nytt i rommet.
7. Mørkt rom: flekkete skap og for mørkt (rom-mørkt.png).
8. Kobbersulfat for turkis. BTB pH 7 skal være grønn, basisk blå. Fenolftalein pH 9 rosa.
9. Filtrering: ledning/klemme ok, men kolbens vegg over væsken har svake loddrette striper.
10. Kvalitet «høy»: skrå striper i skyggene (GTAO) i src/render/pipeline.ts. Forslag til rettelse står i rapporter/strommodeller.md.
11. Avkuttede speilbilder av klemmer og ledninger i begerglass med væske (src/render/vessel/*). Trolig samme årsak som punkt 1.
12. Ledninger går gjennom glass og andre ledninger.
13. Elektrodemodellen er 120 mm, labverdenen regner med 100 mm. Må samstemmes.
14. Ikke sett på film: sikring som ryker, nullstilling av utstyr.
15. Hovedutsnitt dag (rom-03-hovedutsnitt-dag-med-glass.png): glassene har nesten ingen skygge/kontaktskygge på benken og ser litt svevende ut. Benkeplaten er jevngrå uten slitasje eller speiling. Mørk stripe nederst (benkekanten) bør ut av utsnittet.
16. Rom dag (rom-04): brune, skitne flekker langs kantene på skapdørene i arbeidsbenken (lysmap-lekkasje). Rom skumring (rom-05): vinduet er helt hvitt uten utsikt og for lyst mot rommet; flekker på vegg ved avtrekk og vindu. Punkt 7 er ellers mye bedre.
17. Skumring (rom-08): speilbildet av flammen er rettet (mykt i rom-10-det-blir-skumring-med-flamme.mp4). Gjenstår: gjenskinnet fra luminolglasset er pikselert i kanten, og en lys, tynn strek på et skap til høyre.

## Meldt av strømkontrollen
18. Hofmann-apparatet: `src/render/equipment-oppforsel.ts` må bruke `state.byttet` og `state.rorgass`. Nå vises gassen i feil arm når polene er byttet, og Cl₂ vises som O₂.
19. Flate elektroder i stativklemme er dreid 90° i labverdenen. Sjekk at klemma griper riktig. Belegget `Al2O3` mangler egen farge.
20. Ledninger og bøyler over glasskanten tegnes med `makeKrok`/`makeCable` fra `kontaktpunkt` og `krokbane` i src/lab/circuits.ts. Papirbro (saltbro av filterpapir) mangler tegning.

## UI
21. «Koble ledning» i src/ui/inspektor.ts må la brukeren velge kontakt fra `EquipmentDef.kontakter`, også to kontakter på samme gjenstand. «Koble fra» må kunne ta én ledning.
22. Grafen i journalen må kunne vise en måling mot en annen (U mot I), ikke bare mot tid og volum.
23. Inspektøren viser ikke turtall, kompassvinkel, antall binders eller magnetfelt.

## Anbefalinger fra dem som laget rommet og strømmodellene (til den som eier src/render)
24. `pipeline.ts`: `glod` 0,015 og `kontrast` 1,18 (som i bildene rom-03 til rom-10). Dybdeuskarphet med nytt felt `band`: `max(0., abs(z-uFokus)-band)`, `dof` 8–9, `fokus` 1, `band` 0,5.
25. Overgangen dag/mørkt: kall `pl.setOmgivelse` på nytt med `rom.envKilder[modus]`. Overgangen for glass er ikke prøvd.
26. `rom.speiling` av på kvalitet «lav».
27. Kvalitet «høy»: striper i GTAO, se punkt 10.

## Sett i de første bildene fra appen (03:25)
28. Elektrolyse av kobber(II)klorid etter 30 s med 0,25 A: ingen synlige klorbobler ved anoden, og kobberbelegget på katoden synes ikke gjennom den grønne løsningen. Sjekk om boblene tegnes og om belegget kommer.
29. Ledningene på lyspæra og batteriet lager stramme, bratte løkker ved kontaktene. De bør ligge roligere på benken.
30. Benken er svært ensfarget i store utsnitt, og svak kontaktskygge gjør at små gjenstander kan se ut som de svever (batteri, bryter, sokkel).
31. Rett ovenfra: væska i begeret får en ujevn, mørk flekk med taggete kant (avrundet form som ikke følger glasset). Skal være jevn og rund.
32. Punkt 1 er fortsatt der: lyse, firkantede felt ved elektrodene i farget løsning (appen-elektrolyse-med-gassoppsamling-og-indikator.png).
33. Panelet «I løsningen» viser etanol øverst (fra indikatoren), og løst nitrogen og oksygen. Vis først ionene og stoffene som betyr noe for reaksjonen. Løsemiddelspor og luftgasser hører hjemme under «Vis alle».
34. Teksten «Fenolftalein (fargeløs lakton) avgir protoner til basen» er for teknisk for ungdomsskolen. Den bør hete «Fenolftalein» i meldinger og nøytralisasjonen av H₃O⁺ og OH⁻ bør stå først.
35. Forslagene i skrivefeltet: «15 mL 0,1 M s» foreslår svovelblomme, sot og stekeolje. Når teksten har volum og konsentrasjon, skal bare stoffer som finnes som løsning foreslås, og de vanligste først (saltsyre, svovelsyre, salpetersyre, sølvnitrat …).

## Meldt av elektrokjemi og labverden
36. Dugg: tegn `state.dugg` (0–1) som matt, prikkete film på innsiden av glasset. Den kommer etter hydrogenprøven og når et glass holdes over en flamme.
37. Nylon: tråden må tegnes fra grenseflaten i glasset opp til pinsetten mens den trekkes (`act.data.trad`, cm) og henge i pinsetten etterpå (`state.trad`).
38. Filterpapir: farg papiret i trakt og Büchnertrakt etter `state.filterrest` (`farge`, `dekning`). Brunstein skal være brunsvart.
39. Lite reagensrør i kolbe (sporet `ror`): skal stå på skrå under proppen, og ligge når `state.veltet` er satt. Kolben bør tippes litt mens handlingen `tipp` går.
40. Reagensrør opp ned over et annet reagensrør (`invertert` i sporet `munn`): munningene skal møtes uten at glassene går i hverandre.
41. Kolbe i klemme nede i et vannbad: sjekk at badets væske tegnes rundt kolben, og at væskeflaten i badet ikke vises inne i kolben.
42. Smeltet salt med elektroder: bobler og brun bromdamp ved anoden, blank metallsmelte på bunnen av digelen.
43. UI: handlingen `tipp` og forslagene «Hold begerglasset opp ned over flammen» og «Trekk opp en tråd» kommer fra `mulige()`. Sjekk at de vises i menyen.
44. Oppslemmet kobber(II)hydroksid (uiarb/a4.png: 0,4 M CuSO₄ med lut, 937 mg bunnfall i ca. 150 mL) tegnes mettet mørkeblått, nesten som tetraamminkobber. I virkeligheten er det en lys blå, melkete og ugjennomsiktig masse. Sjekk spredningen (hvitt lys tilbake fra partiklene) for alle lyse bunnfall: Cu(OH)₂, AgCl, BaSO₄, CaCO₃, PbI₂, Fe(OH)₂.
45. Panelet foreslår «20 mL natronlut, blir det bunnfall?» like etter at lut er tilsatt og bunnfallet er kommet. Forslag som alt er gjort i samme glass, bør byttes ut.
46. Uskarp bakgrunn (nytt-utstyr-på-benken.png): kantene på skap, benk og flasker blir kornete og prikkete der dybdeuskarpheten går fra skarp til uskarp. Skal være jevn, som i et foto. Sjekk antall prøver, støymønster og blanding ved kantene.

## Viktigst nå: helling (sett 06:59 i grafikk/bilder/f2-hell)
47. Der strålen treffer væska, reiser flaten seg i høye, spisse tagger med skarpe kanter, som krøllet glass, opptil 4–5 cm over flaten, og de står der fortsatt etter at hellingen er slutt (bilde 0087). I virkeligheten: en grop og et lavt, rundt søkk rundt strålen, små ringer, bobler som dras ned, og korte sprut. Flaten skal være glatt i alle bilder (overflatespenning demper korte bølger raskest), utslaget begrenset til noen få millimeter ved rolig helling, og ro seg på 1–2 s. Sjekk drivkraften fra strålen, demping av høye svingeformer, og at høydefeltet ikke brettes.
48. Strålen er grågrønn og ugjennomsiktig, bred som en trakt øverst og med en knekk og fargeskifte der den går bak glasskanten. Den skal ha samme gjennomsiktige farge som væska (tynn, altså lysere), være glatt og blank med høylys, smalne nedover etter farten og følge tuten.
49. Samme feil må ikke finnes når man heller i kolbe, reagensrør og sylinder, eller når dråper faller fra byretta. Film alle fire og se bilde for bilde.

## Fra den som laget ekstrautstyret (gjelder src/ui og tools)
50. Nytt utstyr uten glassprofil vises som en enkel boks i utstyrsskapet. Tegn små strekbilder i samme stil som resten.
51. Skapet gir bare cashewnøtt. Peanøtt, potetgull og knekkebrød må kunne velges der.
52. «2 dråper bromtymolblått i brønn 3» må forstås i skrivefeltet (dryppebrettet lager beholderne `<id>_1` … `<id>_12`).
53. `src/lab/instruments.ts` viser UV-flekker på TLC-plata også under 365 nm; fluorescensen i plata krever 254 nm.
54. `utstyr_eksport.py` må pakke alle tre settene med meshopt, ellers blir utstyr.glb og utstyr-strom.glb store igjen ved nytt bygg. `meshoptimizer` må stå i package.json (devDependencies).
55. Bobler tegnes foran ting som står foran dem (sett på trestativet foran reagensrør). `src/render/effects/bobler.ts` mangler dybdetesten som `vaeske.ts` har.
56. Folieskåla under korken får mørke felt når det står mørkt utstyr nær. Sjekk speilingen.
57. Strålen ved helling (helling-av-kobbersulfat-ny.mp4, 1,5 s): taggene på væskeflaten er borte, men strålen har sagtannet venstre kant, en utbuling like under tuten, og er for bred. Den skal ha glatt kant, være bredest ved tuten og smalne jevnt (A·v = konstant). Etter hellingen skal siste rest gå over i dråper fra tuten.
58. Skrivefeltet gjetter stille på helt andre stoffer når det ikke finner det som er skrevet («saft» → natriumklorid, «tran» → fumarsyre, «pepper» → mentol, «lim» → kalsiumkarbonat, «blylodd» → blyjodid, «natriumbismutat» → natriumhydrogensulfat, «treaske» → cellulose). Er treffet usikkert, skal ingenting tilsettes: si «Fant ikke …» og vis inntil tre forslag å trykke på. Skrivefeil med én eller to bokstaver i et langt navn kan fortsatt tolkes, men da skal meldingen si hva det ble lest som. Gjelder både src/ui/kommandotolk.ts og oppslaget i src/chem/search.ts og parse.ts.
59. Titrering («vis-meg-titrering-med-avspiller.png»): teksten sier at løsningen blir blå et øyeblikk der luten treffer, men i bildet er løsningen jevnt gul rundt strålen. Vis en liten sky med indikatorens basefarge der strålen eller dråpen treffer, som sprer seg og forsvinner på 1–2 s, og som varer lenger nær omslaget. Gjelder alle titreringer med indikator (også fenolftalein: rosa sky). Sjekk på film.
