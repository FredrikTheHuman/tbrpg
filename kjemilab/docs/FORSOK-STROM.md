# Strømforsøk – fagkilde for håndboken

S01–S15 ligger i `src/handbook/forsok/strom.ts` og kommer sist på nivået `naturfag`. Teksten der er den fullstendige beskrivelsen. Her står valgene bak den, tallene den bygger på, og kildene. Kontrolltallene kjøres i `tests/handbok-strom.test.ts`.

Kart over benken og referat med tall: `node tools/kjemi/forsok.ts <id> [--plan]`.

## Læreplan

Gjeldende plan er **NAT01-05**, fra 1. august 2026. Ingen mål nevner Ohms lov eller kretser direkte. Forsøkene støtter disse, gjengitt i kortform:

- **7. trinn:** utforske elektriske og magnetiske krefter, og samtale om hvordan vi utnytter elektrisk energi i dagliglivet (KM13842); lage teknologiske systemer av deler som virker sammen (KM13838)
- **10. trinn:** energibevaring og energikvalitet, og hvordan energi omdannes, transporteres og lagres (KM13864); hypoteser, variabler og datainnsamling (KM13854); bruke modeller; vurdere risiko (KM13857)
- **Vg1 elektro og datateknologi:** elektrisk energi og effekt (KM13904); vekselstrøm og likestrøm, energilagring og virkningsgrad (KM13905)

Serier med formelregning (S03–S05, S08, S10, S14) passer best fra 10. trinn og oppover. Resten kan brukes fra 7. trinn.

## Forsøkene

| Nr. | Id | Viser | Kontrolltall i motoren |
|---|---|---|---|
| S01 | `enkel-krets` | sluttet krets; strømmen blir ikke brukt opp | 0,218 A både før og etter pæra; 4,60 V over pæra |
| S02 | `serie-og-parallell` | deling av spenning og av strøm | serie 2,98 + 2,98 V og 0,176 A; parallell 2 × 0,249 A |
| S03 | `ohms-lov` | U–I for motstand og glødepære | 100 Ω hele veien; pæra 5,7 → 24 Ω fra 0,5 til 6 V |
| S04 | `motstander-fargekoder` | fargekoder, R i serie og parallell, spenningsdeler | 690 Ω og 150 Ω; 3,01 + 6,44 V |
| S05 | `varmespiral` | P = U · I, E = P · t, virkningsgrad | 6,7 W og 27,0 W; 98 % i isoporkopp, 88 % i åpent glass |
| S06 | `motor-og-propell` | spenning → fart, last → strøm, retning | 10,6 mA uten og 85,6 mA med propell på 3 V |
| S07 | `elektromagnet` | strøm, jernkjerne og vindinger, én variabel om gangen | 10 og 23 binders ved 0,49 og 0,98 A; 1 uten jern; 5 med 200 vindinger |
| S08 | `orsted-kompass` | magnetfelt rundt en leder | 34° ved 1,26 A, 19° ved halv strøm |
| S09 | `handgenerator` | induksjon, energikjede, lagring i kondensator | 2,5 V per omdreining i sekundet; 3,1 J i 1 F |
| S10 | `led-formotstand` | terskelspenning og formotstand | rød 1,93 V / 22,7 mA og blå 2,99 V / 19,5 mA med 330 Ω på 9 V |
| S11 | `sikring-kortslutning` | overbelastning og kortslutning | rask 0,5 A-sikring holder 0,42 A, går ved 1,7 A og ved 3 A |
| S12 | `sitronbatteri` | to metaller og en elektrolytt | 1,0 V og 1 mA per sitron; fire i serie gir 4,0 V, 1,5 V med lysdiode |
| S13 | `galvanisk-celle-motor` | indre resistans; serie eller parallell | 1,10 V tomgang, 0,26 V med motor; to i parallell 0,54 V |
| S14 | `elektrolyse-samle-gass` | fri elektrolyse med stativ, gass over elektrodene | 0,9 A på 6 V uten rør, 0,24 A på 12 V med rør; 12 mL H₂ og 6 mL O₂; 1,35 V mellom stavene etterpå |
| S15 | `elektrolyse-saltvann` | klor og base fra saltvann i U-rør | Cl₂ bleker lakmus; pH > 10; 0,30 A på 9 V |

**Avgrensning mot de andre forsøkene.** N19 bruker Hofmann-apparatet og indikator. S14 bygger det samme av løse deler, finner spenningen der det begynner å boble, og viser brenselcella baklengs. N20 er kobberklorid. S15 gir i stedet hydrogen og base ved katoden. E11 handler om cellespenning og Nernst uten last. S13 handler om hva som skjer når cella leverer strøm. E12 (elektroplettering) er ikke gjentatt.

## Fysikk og valg som bør kontrolleres om noen endrer tallene

- **Glødepæra** følger ikke Ohms lov fordi wolframtråden blir varm. Derfor blir strømmen i serie 0,18 A og ikke 0,125 A. Det er forklart i S02, for elevene regner ofte med halvparten.
- **Kompasset.** Jordfeltet i vannrett retning er 15 µT i motoren. Målt på Dombås er det 14,1 µT, og det øker sørover. Med ledningen 2,4–2,5 cm over nåla gir B = μ₀I/2πr det samme utslaget som simuleringen (testen krever 5 %).
- **Lysdioden snudd på 9 V** er over det mange lysdioder er spesifisert for (5 V i sperreretningen). Det står i HMS-teksten.
- **Sikringen i S11** er 0,5 A, rask type (F). IEC 60127-2 krever at en slik sikring holder i minst en time ved 1,5 ganger merkestrømmen og går innen 30 minutter ved 2,1 ganger. En sikring på 1 A ville derfor ikke gått fort ved 1,7 A. Fire pærer på 0,5 A er 3,3 ganger, og det ryker på et øyeblikk. Spenningen skrus rolig opp med én pære, for en kald glødetråd trekker mye strøm.
- **Kortslutningen i S11** går gjennom sikringen og er begrenset til 3 A av strømforsyningen. Teksten advarer mot å kortslutte batterier.
- **S13.** Med saltbro er den indre resistansen omtrent 100 Ω. En vanlig hobbymotor kan stå stille på 0,26 V. Teksten anbefaler en solcellemotor.
- **S14.** Elektrodene må peke opp i rørene. I klasserommet sitter korte karbonstaver på stive, isolerte ledninger med tett skjøt, for kobber i kontakt med løsningen løser seg opp. I laben er det elektroder av formen `krok`, som står på bunnen av begerglasset med tuppen opp i røret. Reagensrør har ikke skala, så elevene lager den selv med tusj og linjal. 0,24 A i 385 s gir 11,6 mL tørr H₂ ved 24 L/mol. Motoren viser 12,0 mL, med vanndamp og avlesning til nærmeste halve mL. Spenningen etterpå er godt over 1,23 V, fordi løsningen er sur ved anoden og basisk ved katoden. Karbonstavene driver ikke motoren etterpå. Med platina går den.
- **S15** er lagt til 3 mol/L NaCl, for i fortynnet løsning blir det mer oksygen og mindre klor. Klor er giftig: alltid avtrekk, kort tid, ingen lukter på gassen, og strømmen av når kloret er påvist. Natriumtiosulfat fjerner resten.
- **Løsningsmotstanden i åpent glass** er R = [ln(4,2 cm / r) + 0,86] / (2πκL) per elektrode: to staver i et sylindrisk glass, der leddet 0,86 kommer av glassveggen (speilladninger). Et reagensrør over elektroden gir i tillegg motstanden gjennom rørkanalen og åpningen.
- **Diffusjonslaget** uten omrøring er 0,4 mm i fortynnet løsning og går som c^(−1/4) i konsentrert (naturlig konveksjon, Wilke-korrelasjonen), ca. 0,12 mm ved 0,5 mol/L.

## Kilder

«Ja» betyr at siden er åpnet og lest. «Sammendrag» betyr at den bare er lest som søkesammendrag. Alt ble hentet 22.–23. desember 2026. Tekstene er skrevet på nytt, og måltallene er våre egne fra motoren. Allmenn lærebokfysikk (Ohm, Kirchhoff, effekt, induksjon, fargekoder) er ikke kildeført.

| Kilde | Lest | Brukt til |
|---|---|---|
| Udir, læreplan i naturfag NAT01-05: [7. trinn](https://www.udir.no/lk20/nat01-05/kompetansemaal-og-vurdering/kv1077), [10. trinn](https://www.udir.no/lk20/nat01-05/kompetansemaal-og-vurdering/kv1078), [Vg1 studieforberedende](https://www.udir.no/lk20/nat01-05/kompetansemaal-og-vurdering/kv1079), [Vg1 elektro og datateknologi](https://www.udir.no/lk20/nat01-05/kompetansemaal-og-vurdering/kv1081) | ja | kompetansemål |
| naturfag.no: [Elektromagnet](https://www.naturfag.no/forsok/vis.html?tid=20560) | ja | S07: binders, jernkjerne, vindinger |
| naturfag.no: [Lag ditt eget batteri](https://www.naturfag.no/forsok/vis.html?tid=652921) | ja | S13: celler i serie til lysdiode |
| naturfag.no: [Fra elektrolyse av vann til brenselcellen](https://www.naturfag.no/forsok/vis.html?tid=895072) | ja | S14: karbonelektroder, 1 mol/L Na₂SO₄, spenning fra gassene; advarselen mot NaCl |
| Nysgjerrigper: [Sitronbatteri](https://www.nysgjerrigper.no/eksperimenter/sitronbatteri/) | ja | S12: galvaniserte spikre, kobber, serie, lysdiode |
| NDLA: [Lag et batteri av frukt og grønnsaker](https://ndla.no/r/naturfag-el/forsok-lag-et-batteri-av-frukt-og-gronnsaker/bde98a0d36) | ja | S12: pussing av metallene, måling |
| NDLA: [Elektrisk energi og effekt](https://ndla.no/nb/r/naturfag-el/elektrisk-energi-og-effekt/7170d7ff03) | ja | S05 |
| Kjell & Company: [Seriekobling og parallellkobling](https://www.kjell.com/no/kunnskap/hvordan-virker-det/elektrisitet-elektronikk/grunnleggende-elkunnskap/seriekobling-og-parallellkobling) | ja | S02, S04 |
| Tromsø geofysiske observatorium: [årsmidler for Dombås](https://flux.phys.uit.no/AnnualMeans/Dombas.html) | ja | S08: H = 14,1 µT (2017) |
| INEOS: [Rafnes](https://www.ineos.com/no/sites/rafnes/) | ja | S15: klor og lut i Norge |
| naturfag.no: [Blir straumen brukt opp i ein krets?](https://www.naturfag.no/grubleoppgave/vis.html?tid=2192728) | sammendrag | S01: hverdagsforestillingen om at strømmen brukes opp |
| naturfag.no: [Straum frå bilbatteri](https://www.naturfag.no/grubleoppgave/vis.html?tid=2000183), [Analyse av elektrisk krets](https://www.naturfag.no/forsok/vis.html?tid=2126371), [Utforsk lyspæra](https://www.naturfag.no/forsok/vis.html?tid=2171195) | sammendrag | S01–S03: hva som er vanlig i skolen |
| Ingebrigtsen: [Elektronikk-kompendium](https://www.naturfag.no/binfil/download2.php?tid=2012701) (naturfag.no) | sammendrag | S03: glødelampa følger ikke Ohms lov |
| UiO, [FYS1000 lab 3](https://uio.no/studier/emner/matnat/fys/nedlagte-emner/FYS1000/v16/Labdokumenter/lab3.pdf) | sammendrag | S01: amperemeter aldri rett over kilden |
| Littelfuse: [217-serien, 5 × 20 mm, rask](https://littelfuse.com/products/fuses/cartridge-fuses/5x20mm-fuses/217/217_5.aspx) | sammendrag | S11: 1,5 · I i minst 60 min, 2,1 · I i høyst 30 min |
| RSC Education: [Electrolysis of brine](https://edu.rsc.org/experiments/electrolysis-of-brine/735.article) | sammendrag | S15: slå av når kloret er påvist, astma, rødt før bleking |
| Universität Bremen: [Elektrolyse av NaCl](https://projekte.chemiedidaktik.uni-bremen.de/salis_zusatz/salis_pdf/elektrolysis_of_NaCl_100.pdf) | sammendrag | S15: karbonelektroder, indikator, påvisning av klor |
