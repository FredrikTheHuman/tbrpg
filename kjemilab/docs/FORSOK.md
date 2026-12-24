# Forsøk – fagkilde for håndboken

94 forsøk: naturfag (N01–N33), Kjemi 1 (K01–K25), Kjemi 2 (E01–E30) og Utforsk (U01–U06). De 15 strømforsøkene (S01–S15) står i
`docs/FORSOK-STROM.md`, så håndboken har 109 til sammen. 70 av forsøkene er beskrevet her. De 24 nyeste står i oversikten, men er beskrevet for seg:
N26–N33 i `docs/FORSOK-NYE-NATURFAG.md`, K20–K25 i `docs/FORSOK-NYE-KJEMI1.md` og E21–E30 i `docs/FORSOK-NYE-KJEMI2.md`. Kildene deres står der. Dokumentet er råstoff for
`src/handbook/` (typen `Forsok`), og «Sjekk»-linjene er råstoff for tester. Teksten er skrevet for dette prosjektet.
Kildenøkler i hakeparentes er forklart i `docs/kilder.md`.

## Slik leses hvert forsøk

Feltene står alltid i denne rekkefølgen, med fet etikett:

| Felt | Innhold | Går til i `Forsok` |
|---|---|---|
| overskrift | `### <nr> · <id> · <tittel>` | `id`, `tittel` |
| **Nivå** · **Tema** · **Mål** · **Tid** · **Vanskegrad** (· **Merke**) | `naturfag`, `kjemi1`, `kjemi2`, `utforsk`; Udir-koder; minutter; 1–3; «bare i simulatoren» | `niva`, `tema`, `minutter`, `vanskelighet` |
| **Hensikt.** | én setning | `hensikt` |
| **Utstyr.** | `id` størrelse ×antall, skilt med semikolon; ID-er fra `docs/UTSTYR.md`; flere størrelser skilles med komma | `utstyr`, `oppsett` |
| **Kjemikalier.** | `stoff-id`, konsentrasjon eller fast form, mengde, plass | `kjemikalier`, `oppsett` |
| **Framgangsmåte → observasjon.** | nummererte steg; det som står etter → er det eleven ser | `steg[].tekst`, `steg[].observer` |
| **Ligninger.** | balanserte, i kodetegn, skilt med ` ; ` | `ligninger` |
| **Regneeksempel.** | med fasit i fet skrift | `resultat` |
| **HMS.** og **Avfall.** | | `hms` |
| **Spørsmål.** | spørsmål → svar, skilt med ` ;; ` | `sporsmal` |
| **Feilkilder.** | | `feilkilder` |
| **Sjekk.** | målbare påstander med toleranse, skilt med ` · ` | tester, `forvent` |
| **Kilde.** | nøkler til `docs/kilder.md` | – |

## Konvensjoner

- **Gassvolum** gjelder 25 °C og 1 atm (Vm = 24,5 L/mol), tørr gass. Over vann ved 25 °C er volumet 3,2 % større.
- **pH-tall** er regnet med skolemodellen (konsentrasjoner, γ = 1, `config.ideell = true`). Der det står «ideell/Davies», er tall nummer to
  regnet med Davies-aktiviteter, slik motoren gjør til vanlig. Forskjellen er opptil 0,3 pH-enheter ved høye ladninger.
- **Temperaturendringer** er regnet uten varmetap, med varmekapasitet for løsningen. Skoleresultater ligger ofte 5–15 % lavere.
- **«Typisk»** betyr erfaringstall eller anslag uten måleserie bak. Det skal ikke brukes som testkrav.
- **Bare i simulatoren** merker forsøk med kromat (krever godkjenning etter REACH), bly og koboltsalter (kreftfremkallende eller reproduksjonsskadelige).
  For bly og kobolt er merkingen vår egen vurdering, ikke et sitert forbud.
- **Dråpe** = 0,05 mL. Romtemperatur = 20–25 °C.
- **Fasit for framgangsmåten** er forsøket i `src/handbook/forsok/`. N-delen er oppdatert etter det 23. desember 2026.
- HMS-tekstene er skrevet for et ekte laboratorium. De erstatter ikke sikkerhetsdatablad og lærerens risikovurdering.

## Kompetansemål (LK20)

Kodene er Utdanningsdirektoratets egne. Her er målene gjengitt i kortform; full tekst ligger på udir.no.
Gjeldende planer er NAT01-05 (naturfag, fra 1. august 2026) og KJE01-02 (kjemi). Ordlyden i naturfagmålene under er den samme som i NAT01-04, men kodene er nye.
Strømforsøkene S01–S15 har sine mål i `docs/FORSOK-STROM.md`.

| Kode | Fag | Kortform |
|---|---|---|
| KM13854 | naturfag 10. trinn | spørsmål, hypoteser, variabler og datainnsamling |
| KM13855 | naturfag 10. trinn | analysere og bruke innsamlede data, vurdere kvaliteten |
| KM13857 | naturfag 10. trinn | risikovurdering og sikkerhetstiltak |
| KM13861 | naturfag 10. trinn | kjemiske reaksjoner, massebevaring, forbrenning |
| KM13862 | naturfag 10. trinn | atommodeller og periodesystemet |
| KM13863 | naturfag 10. trinn | drivhuseffekt og klimaendringer |
| KM13864 | naturfag 10. trinn | energibevaring, omdanning og lagring av energi |
| KM13868 | naturfag 10. trinn | levende og ikke-levende faktorer, energi og stoff i kretsløp |
| KM13870 | naturfag 10. trinn | fotosyntese, celleånding og karbonkretsløpet |
| KM13877 | naturfag Vg1 SF | risikovurdere egne forsøk og håndtere avfallet |
| KM13880 | naturfag Vg1 SF | kjemiske bindinger og stoffers egenskaper |
| KM13881 | naturfag Vg1 SF | organiske og uorganiske karbonforbindelser |
| KM13882 | naturfag Vg1 SF | elektromagnetisk og ioniserende stråling |
| KM13885 | naturfag Vg1 SF | bioteknologi |
| KM13888 | naturfag Vg1 SF | næringsstoffer og kosthold |
| KM6238 | Kjemi 1 | planlegge og gjennomføre forsøk, usikkerhet og feilkilder |
| KM6237 | Kjemi 1 | data, simuleringer og beregninger |
| KM6231 | Kjemi 1 | kjemisk binding, struktur og egenskaper |
| KM6235 | Kjemi 1 | beregninger på reaksjoner, reaksjonstyper |
| KM6236 | Kjemi 1 | konsentrasjonsenheter, vann- og luftkvalitet |
| KM6226 | Kjemi 1 | grønn kjemi og bærekraftig utvikling |
| KM6233 | Kjemi 1 | volumetrisk og gravimetrisk titreranalyse |
| KM6224 | Kjemi 1 | spektre og spektroskopiske metoder |
| KM6229 | Kjemi 1 | entalpi |
| KM6230 | Kjemi 1 | kollisjonsteori, reaksjonsfart og likevekt |
| KM6227 | Kjemi 1 | løselighet: ladning, polaritet, temperatur |
| KM6228 | Kjemi 1 | syre, base, protolyse og pH |
| KM6221 | Kjemi 2 | planlegge og gjennomføre forsøk, risiko og usikkerhet |
| KM6214 | Kjemi 2 | redoksreaksjoner og elektrokjemiske beregninger |
| KM6239 | Kjemi 2 | likevekter og massevirkningsloven |
| KM6215 | Kjemi 2 | entropi, entalpi og spontanitet |
| KM6213 | Kjemi 2 | pH-beregninger og buffere |
| KM6212 | Kjemi 2 | løselighetsberegninger |
| KM6216 | Kjemi 2 | katalyserte reaksjoner |
| KM6240 | Kjemi 2 | organiske reaksjonstyper og mekanismer |
| KM6220 | Kjemi 2 | synteser, utbytte og renhet |
| KM6218 | Kjemi 2 | kromatografi |
| KM6217 | Kjemi 2 | biologiske makromolekyler |
| KM6211 | Kjemi 2 | metaller, plast og grønn kjemi |
| KM6210 | Kjemi 2 | utforske en egen problemstilling |

## Oversikt

| Nr | id | Tittel | Tema | Tid | Vansk. |
|---|---|---|---|---|---|
| N01 | `pavisning-hydrogen` | Påvisning av hydrogengass | Gasser | 15 min | 1 |
| N02 | `pavisning-oksygen` | Påvisning av oksygengass | Gasser | 15 min | 1 |
| N03 | `pavisning-karbondioksid` | Påvisning av karbondioksid med kalkvann | Gasser | 30 min | 1 |
| N04 | `magnesium-brenner` | Magnesium brenner | Forbrenning | 10 min | 1 |
| N05 | `jern-og-svovel` | Jern og svovel: fra blanding til forbindelse | Kjemiske reaksjoner | 25 min | 2 |
| N06 | `alkalimetaller-i-vann` | Litium, natrium og kalium i vann | Periodesystemet | 15 min | 2 |
| N07 | `flammefarger` | Flammefarger | Atommodellen | 20 min | 1 |
| N08 | `stearinlys-forbrenning` | Hva brenner i et telys? | Forbrenning | 25 min | 1 |
| N09 | `massebevaring` | Bevares massen? | Kjemiske reaksjoner | 45 min | 1 |
| N10 | `rodkal-indikator` | Rødkål som syre–base-indikator | Syrer og baser | 30 min | 1 |
| N11 | `noytralisasjon-koksalt` | Nøytralisasjon: fra syre og base til koksalt | Syrer og baser | 40 min | 2 |
| N12 | `fellingsreaksjoner` | Fellingsreaksjoner | Salter | 30 min | 2 |
| N13 | `spenningsrekka` | Spenningsrekka | Redoks | 40 min | 2 |
| N14 | `blastein-krystallvann` | Blåstein mister krystallvannet | Kjemiske reaksjoner | 40 min | 2 |
| N15 | `destillasjon-rodvin` | Destillasjon av rødvin | Separasjon | 60 min | 2 |
| N16 | `papirkromatografi` | Papirkromatografi av konditorfarger | Separasjon | 40 min | 1 |
| N17 | `salt-og-sand` | Skille salt og sand: filtrering og inndamping | Separasjon | 40 min | 1 |
| N18 | `elefanttannkrem` | Elefanttannkrem | Reaksjonsfart og katalyse | 15 min | 1 |
| N19 | `elektrolyse-vann` | Elektrolyse av vann | Elektrokjemi | 45 min | 2 |
| N20 | `elektrolyse-kobberklorid` | Elektrolyse av kobber(II)klorid | Elektrokjemi | 45 min | 2 |
| N21 | `pavisning-stivelse-protein-fett` | Påvisning av stivelse, protein og fett | Næringsstoffer | 45 min | 1 |
| N22 | `pavisning-glukose` | Påvisning av glukose med Fehlings væske | Næringsstoffer | 30 min | 1 |
| N23 | `eksoterm-endoterm` | Eksoterme og endoterme prosesser | Energi | 40 min | 1 |
| N24 | `reaksjonsfart-kalkstein` | Reaksjonsfart: kalkstein og saltsyre | Reaksjonsfart og katalyse | 45 min | 2 |
| N25 | `havforsuring` | Hva skjer med vannet når det tar opp CO₂? | Miljø og klima | 40 min | 1 |
| N26 | `gjaring-karbondioksid` | Gjæring: Gjær lager karbondioksid | Biokjemi | 50 min | 2 |
| N27 | `amylase-stivelse` | Enzymet amylase spalter stivelse | Næringsstoffer | 50 min | 2 |
| N28 | `fotosyntese-vannplante` | Fotosyntese: Planten endrer fargen på vannet | Biokjemi | 90 min | 2 |
| N29 | `ledningsevne-stoffer` | Hvilke stoffer leder strøm? | Elektrisitet | 45 min | 1 |
| N30 | `termisk-spalting` | Termisk spalting av natron og kobberkarbonat | Kjemiske reaksjoner | 50 min | 2 |
| N31 | `energi-i-nott` | Hvor mye energi er det i en nøtt? | Energi | 45 min | 2 |
| N32 | `ammoniakk-framstilling` | Framstilling og påvisning av ammoniakk (lærerdemonstrasjon) | Gasser | 40 min | 3 |
| N33 | `tetthet-metaller` | Tetthet: hva veier en kubikkcentimeter? | Stoffers egenskaper | 30 min | 1 |
| K01 | `lage-losning-malekolbe` | Lag en løsning med kjent konsentrasjon, og fortynn den | Konsentrasjon | 40 min | 1 |
| K02 | `titrering-sterk-syre` | Titrering av saltsyre med natriumhydroksid | Syrer og baser | 60 min | 2 |
| K03 | `eddiksyre-i-eddik` | Hvor mye eddiksyre er det i eddik? | Syrer og baser | 60 min | 2 |
| K04 | `titrerkurve-svak-syre` | Titrerkurve for en svak og en sterk syre | Syrer og baser | 70 min | 3 |
| K05 | `sterke-og-svake-syrer` | Sterke og svake syrer og baser: pH og ledningsevne | Syrer og baser | 40 min | 2 |
| K06 | `noytralisasjonsentalpi` | Nøytralisasjonsentalpi | Energi og entalpi | 45 min | 2 |
| K07 | `hess-kobbersulfat` | Hess’ lov: hydratisering av kobbersulfat | Energi og entalpi | 60 min | 3 |
| K08 | `forbrenningsentalpi-alkoholer` | Forbrenningsentalpi for alkoholer | Energi og entalpi | 70 min | 2 |
| K09 | `reaksjonsfart-tiosulfat` | Konsentrasjon og reaksjonsfart: tiosulfat og syre | Reaksjonsfart og katalyse | 60 min | 2 |
| K10 | `reaksjonsfart-katalysator` | Katalysatorer for spalting av hydrogenperoksid | Reaksjonsfart og katalyse | 60 min | 2 |
| K11 | `likevekt-jerntiocyanat` | Kjemisk likevekt: jern(III) og tiocyanat | Likevekt | 40 min | 2 |
| K12 | `likevekt-kobolt` | Kjemisk likevekt: rosa og blå kobolt *(bare i simulatoren)* | Likevekt | 30 min | 2 |
| K13 | `likevekt-kromat-dikromat` | Kjemisk likevekt: kromat og dikromat *(bare i simulatoren)* | Likevekt | 20 min | 1 |
| K14 | `loselighet-kaliumnitrat` | Løselighet og temperatur: kaliumnitrat | Løselighet | 60 min | 2 |
| K15 | `jod-ekstraksjon` | Ekstraksjon av jod: likt løser likt | Løselighet | 30 min | 2 |
| K16 | `klorid-i-saltvann` | Klorid i sjøvann ved fellingstitrering | Analyse | 70 min | 3 |
| K17 | `formel-magnesiumoksid` | Formelen til magnesiumoksid | Mol og støkiometri | 50 min | 2 |
| K18 | `molvolum-hydrogen` | Molvolumet til en gass | Mol og støkiometri | 40 min | 2 |
| K19 | `kolorimetri-kobber` | Kolorimetri: kobber i en ukjent prøve | Analyse | 90 min | 3 |
| K20 | `molar-masse-butan` | Molar masse til gassen i en lighter | Mol og støkiometri | 60 min | 2 |
| K21 | `gravimetri-sulfat` | Gravimetri: sulfat som bariumsulfat | Analyse | 225 min | 3 |
| K22 | `titrering-svak-base` | Titrering av en svak base: salmiakk | Syrer og baser | 90 min | 3 |
| K23 | `totalsyre-juice` | Totalsyre i juice | Syrer og baser | 75 min | 2 |
| K24 | `kobberoksid-karbon` | Kobber av kobberoksid og karbon | Redoks | 45 min | 2 |
| K25 | `temperatur-reaksjonsfart` | Temperatur og reaksjonsfart: aktiveringsenergi | Reaksjonsfart og katalyse | 80 min | 3 |
| E01 | `loselighetsprodukt-kalsiumhydroksid` | Løselighetsproduktet til kalsiumhydroksid | Løselighet | 60 min | 2 |
| E02 | `kc-jerntiocyanat` | Likevektskonstanten for FeSCN²⁺ | Likevekt | 90 min | 3 |
| E03 | `entropi-endoterm-reaksjon` | En endoterm reaksjon som går av seg selv | Energi og entropi | 15 min | 1 |
| E04 | `buffer` | Buffere: pH som ikke vil flytte seg | Syrer og baser | 60 min | 2 |
| E05 | `fosforsyre-titrering` | Titrering av en flerprotisk syre | Syrer og baser | 70 min | 3 |
| E06 | `saltanalyse` | Kvalitativ uorganisk analyse: finn det ukjente saltet | Analyse | 90 min | 3 |
| E07 | `permanganat-jern` | Jern i stålull ved permanganattitrering | Redoks | 80 min | 3 |
| E08 | `klorin-jodometri` | Hvor mye hypokloritt er det i klorin? | Redoks | 60 min | 3 |
| E09 | `c-vitamin` | C-vitamin i en tablett | Redoks | 60 min | 2 |
| E10 | `edta-vannhardhet` | Hvor hardt er vannet? | Analyse | 60 min | 3 |
| E11 | `daniell-celle` | Daniellcella: spenning fra sink og kobber | Elektrokjemi | 45 min | 2 |
| E12 | `elektroplettering` | Elektroplettering: legg kobber på en nøkkel | Elektrokjemi | 45 min | 2 |
| E13 | `korrosjon` | Korrosjon: hvor ruster spikeren? | Elektrokjemi | 30 min + ett døgn | 1 |
| E14 | `oksidasjon-alkoholer` | Oksidasjon av primære, sekundære og tertiære alkoholer | Organisk kjemi | 40 min | 2 |
| E15 | `aldehyd-keton` | Aldehyd eller keton? Tre prøver | Organisk kjemi | 70 min | 3 |
| E16 | `bromvann-alken` | Bromvann avslører dobbeltbindinger | Organisk kjemi | 25 min | 1 |
| E17 | `estersyntese` | Esterne: syntese av etyletanoat og en duftserie | Organisk kjemi | 120 min | 3 |
| E18 | `aspirin` | Acetylsalisylsyre: syntese, utbytte og renhet | Organisk kjemi | 120 min | 3 |
| E19 | `sape` | Såpe: basisk hydrolyse av fett | Organisk kjemi | 70 min | 2 |
| E20 | `nylon` | Nylontråden | Organisk kjemi | 30 min | 2 |
| E21 | `oksygen-i-vann-winkler` | Oksygen i vann: Winklers metode | Redoks | 60 min | 3 |
| E22 | `hydrogenperoksid-permanganat` | Hvor sterkt er hydrogenperoksidet fra apoteket? | Redoks | 60 min | 2 |
| E23 | `konsentrasjonscelle-nernst` | Konsentrasjonscelle og Nernsts likning | Elektrokjemi | 60 min | 3 |
| E24 | `brenselcelle` | Brenselcelle: vann blir til strøm igjen | Elektrokjemi | 75 min | 2 |
| E25 | `blyakkumulator` | Blyakkumulatoren: lading, utlading og virkningsgrad *(lærerdemonstrasjon)* | Elektrokjemi | 60 min | 2 |
| E26 | `omkrystallisering-smeltepunkt` | Omkrystallisering av benzosyre og smeltepunkt | Organisk kjemi | 150 min | 2 |
| E27 | `tynnsjiktkromatografi` | Hva er det i tabletten? Tynnsjiktkromatografi | Organisk kjemi | 60 min | 2 |
| E28 | `fartslov-krystallfiolett` | Fartsloven for avfarging av krystallfiolett | Reaksjonsfart og katalyse | 90 min | 3 |
| E29 | `indikator-pka` | pKa for bromtymolblått | Syrer og baser | 75 min | 3 |
| E30 | `anodisering-aluminium` | Anodisering og farging av aluminium | Elektrokjemi og metaller | 120 min | 2 |
| U01 | `jodklokke` | Jodklokka | Reaksjonsfart og katalyse | 50 min | 2 |
| U02 | `briggs-rauscher` | Briggs–Rauscher: klokka som slår fram og tilbake | Reaksjonsfart og katalyse | 20 min | 2 |
| U03 | `kamelon` | Den kjemiske kamelonen | Redoks | 15 min | 1 |
| U04 | `bla-flaske` | Den blå flaska | Redoks | 20 min | 1 |
| U05 | `luminol` | Kaldt lys med luminol | Energi og lys | 15 min | 2 |
| U06 | `gyllent-regn` | Gyllent regn *(bare i simulatoren)* | Løselighet | 30 min | 2 |

## Naturfag

### N01 · `pavisning-hydrogen` · Påvisning av hydrogengass
**Nivå** naturfag · **Tema** Gasser · **Mål** KM13861, KM13862, KM13857 · **Tid** 15 min · **Vanskegrad** 1
**Hensikt.** Lage hydrogen av et uedelt metall og en syre, og påvise gassen med smellprøven.
**Utstyr.** `reagensror` ×2; `reagensrorstativ`; `malesylinder` 10; `fyrstikk`; `pinsett`; `gummipropp`; `glasskar`; `reagensflaske`
**Kjemikalier.**
- `Mg` bånd 0,050 g (ca. 5 cm), rør 1
- `HCl` 2,0 M, 5,0 mL, rør 1
**Framgangsmåte → observasjon.**
1. Sett rør 1 i stativet og hell i 5,0 mL 2,0 M saltsyre. → Klar, fargeløs væske.
2. Slipp magnesiumbiten ned i syra. → Kraftig brusing. Røret blir tydelig varmt (25–35 grader opp), og båndet er borte etter omtrent ett minutt (typisk).
3. Hold straks et tomt reagensrør (rør 2) opp ned over munningen og samle gassen i 20–30 s. → Gassen er fargeløs og luktfri. Den er lettere enn luft og blir værende i det omvendte røret.
4. Tenn en fyrstikk, hold rør 2 fortsatt opp ned og før flammen til munningen. → Et kort «pjoff» eller «pip». Litt dugg på innsiden av glasset.
**Ligninger.** `Mg(s) + 2H⁺(aq) → Mg²⁺(aq) + H₂(g)` ; `2H₂(g) + O₂(g) → 2H₂O(l)`
**Regneeksempel.** Hvor mye hydrogen gir 0,050 g Mg? n(Mg) = 0,050 g / 24,31 g/mol = 2,06 mmol = n(H₂). V = 2,06·10⁻³ mol · 24,5 L/mol = **50 mL** (25 °C, 1 atm). Syra er i overskudd: 10 mmol H⁺ mot 4,1 mmol som trengs.
**HMS.** Vernebriller. Hydrogen + luft er eksplosivt (4–75 % H₂); bruk aldri større beholder enn et reagensrør. Saltsyre 2 M irriterer hud og øyne. **Avfall.** Løsningen fortynnes og helles i vasken.
**Spørsmål.** Hvorfor holdes røret opp ned? → Hydrogen har lavere tetthet enn luft (2,0 mot 29 g/mol) og stiger. ;; Hva er dugget? → Vann, produktet når hydrogen brenner. ;; Hvilket metall ville ikke gitt gass? → Kobber, som er edlere enn hydrogen.
**Feilkilder.** Blandes gassen med for mye luft blir det bare et svakt blaff. Ren hydrogen brenner stille.
**Sjekk.** n(g:H2) dannet = 2,06 mmol ± 5 % · Mg helt oppløst · T i røret > 40 °C · tennprøve gir hendelsen `smell`/lyd `pop`.
**Kilde.** [GASSTEST] (smellprøve), [EGEN]

### N02 · `pavisning-oksygen` · Påvisning av oksygengass
**Nivå** naturfag · **Tema** Gasser · **Mål** KM13861, KM13857 · **Tid** 15 min · **Vanskegrad** 1
**Hensikt.** Spalte hydrogenperoksid med brunstein som katalysator og påvise oksygen med glødende flis.
**Utstyr.** `reagensror` ×1; `reagensrorstativ`; `malesylinder` 10; `spatel`; `treflis`; `lighter`; `reagensflaske`
**Kjemikalier.**
- `H2O2` 3 %, 5,0 mL (0,89 M)
- `MnO2` pulver 0,10 g (en liten spatelspiss)
**Framgangsmåte → observasjon.**
1. Hell 5,0 mL 3 % hydrogenperoksid i reagensrøret. → Klar væske, ingen synlig gassutvikling.
2. Tilsett 0,10 g mangan(IV)oksid. → Det bruser straks. Væsken er svart av svevende pulver, og røret blir lunkent (opp mot 15–20 grader varmere).
3. Tenn treflisa, blås ut flammen så den bare gløder, og stikk den ned i gassen uten å berøre væsken. → Flisa blusser opp og brenner med klar flamme.
4. Gjenta til flisa ikke lenger tennes. La røret stå til brusingen er slutt. → Det svarte pulveret ligger igjen på bunnen, uforandret.
**Ligninger.** `2H₂O₂(aq) → 2H₂O(l) + O₂(g)`
**Regneeksempel.** n(H₂O₂) = 0,89 mol/L · 0,0050 L = 4,45 mmol. n(O₂) = 2,23 mmol. V = 2,23·10⁻³ · 24,5 L/mol = **54 mL**.
**HMS.** Vernebriller. 3 % H₂O₂ er ikke merkepliktig, men bleker klær. MnO₂ er helseskadelig ved innånding av støv. **Avfall.** Filtrer av MnO₂ og bruk den på nytt; filtratet er vann.
**Spørsmål.** Hvorfor brukes ikke brunsteinen opp? → Den er katalysator: den senker aktiveringsenergien, men inngår ikke i totalregnskapet. ;; Hva er forskjellen på prøven for O₂ og H₂? → O₂ får glødende flis til å blusse opp, H₂ smeller med flamme.
**Feilkilder.** Gammelt peroksid har lavere konsentrasjon. Fuktig flis slukner.
**Sjekk.** n(g:O2) = 2,2 mmol ± 10 % · m(s:MnO2) uendret · flistest = antent.
**Kilde.** [NDLA-21991], [GASSTEST] (flisprøve)

### N03 · `pavisning-karbondioksid` · Påvisning av karbondioksid med kalkvann
**Nivå** naturfag · **Tema** Gasser · **Mål** KM13861, KM13881 · **Tid** 30 min · **Vanskegrad** 1
**Hensikt.** Lage CO₂ av natron og eddik og påvise gassen med kalkvann.
**Utstyr.** `erlenmeyerkolbe` 250; `gummipropp`; `reagensror` ×2; `reagensrorstativ`; `malesylinder` 50; `vekt`; `urglass` ×2; `spatel`; `reagensflaske` ×3; `treflis`; `lighter`
**Kjemikalier.**
- `NaHCO3` pulver 2,0 g, kolbe
- `eddik` 7 %, 50 mL, kolbe
- `CaCO3` marmorbiter 5 g, kolbe (jevn gass til rør 2)
- `kalkvann` (mettet Ca(OH)₂, 0,020 M), 5,0 mL i rør 1
- `Ca(OH)2` 0,0050 M (kalkvann fortynnet 1 : 4), 5,0 mL i rør 2
**Framgangsmåte → observasjon.**
1. Hell 5,0 mL kalkvann i rør 1 og 5,0 mL fortynnet kalkvann i rør 2. → Begge er klare og fargeløse.
2. Mål opp 50 mL eddik i kolben, og vei opp 2,0 g natron på urglasset. → Klar væske og hvitt pulver.
3. Stikk slangen ned i rør 1. Hell natronet i kolben, tell til tre, og sett i proppen. → Kraftig skumming; kolben blir ca. 3 grader kaldere, for reaksjonen er endoterm. Kalkvannet blir melkehvitt på få sekunder; bare 2,5 mL CO₂ trengs for å felle alt.
4. Vent til det nesten har sluttet å bruse. Ta ut proppen før slangen flyttes over i rør 2, slipp marmorbitene ned i eddiken som er igjen, og sett i proppen. → Jevn strøm av små bobler; rør 2 blir blakket.
5. La gassen boble videre i noen minutter. → Rør 2 blir **klart igjen**. Rør 1 er fortsatt hvitt: ved 1 atm CO₂ er om lag halvparten av kalken uløst uansett hvor lenge du bobler.
6. Ta ut proppen, og stikk en brennende flis ned i kolben. → Flammen slukner med det samme.
**Ligninger.** `HCO₃⁻(aq) + CH₃COOH(aq) → CH₃COO⁻(aq) + H₂O(l) + CO₂(g)` ; `Ca²⁺(aq) + 2OH⁻(aq) + CO₂(g) → CaCO₃(s) + H₂O(l)` ; `CaCO₃(s) + CO₂(aq) + H₂O(l) → Ca²⁺(aq) + 2HCO₃⁻(aq)`
**Regneeksempel.** n(NaHCO₃) = 2,0/84,01 = 23,8 mmol; n(CH₃COOH) = 1,18 mol/L · 0,050 L = 59 mmol, altså er natron begrensende, og det er syre igjen til marmoren. V(CO₂) = 23,8·10⁻³ · 24,5 = **0,58 L**, mer enn dobbelt så mye som kolben rommer.
**HMS.** Vernebriller. Kalkvann er sterkt basisk (pH 12,5) og kan gi alvorlig øyeskade. Vent med proppen til det verste skummet har lagt seg, og tett aldri kolben helt. **Avfall.** Vasken.
**Spørsmål.** Hvorfor blir det fortynnede kalkvannet klart igjen? → Overskudd av CO₂ gjør kalken om til løselig kalsiumhydrogenkarbonat. ;; Hvor i naturen skjer det samme? → I kalkgrotter, der CO₂-holdig vann løser kalkstein. ;; Hvorfor slukner flisa? → CO₂ er tyngre enn luft og fortrenger oksygenet.
**Feilkilder.** Kalkvann som har stått åpent er allerede blakket av CO₂ fra lufta. Medrevet eddik nøytraliserer kalkvannet.
**Sjekk.** rør 1: s:CaCO3 > 80 % av Ca når CO₂/Ca ≈ 1 · rør 2: turbiditet stiger og går tilbake til ~0 ved p(CO₂) → 1 bar · rør 1 ved 1 bar CO₂: 50–55 % av Ca fortsatt felt, pH 6,0.
**Kilde.** [GASSTEST] (kalkvann), [BEREGNET-CaCO3] (oppklaring bare i fortynnet kalkvann)

### N04 · `magnesium-brenner` · Magnesium brenner
**Nivå** naturfag · **Tema** Forbrenning · **Mål** KM13861, KM13862, KM13857 · **Tid** 10 min · **Vanskegrad** 1
**Hensikt.** Se en syntese mellom metall og oksygen og kjenne igjen produktet.
**Utstyr.** `bunsenbrenner`; `digeltang`; `inndampingsskal`; `urglass`; `lighter`; `drapeteller`; `sproyteflaske`
**Kjemikalier.**
- `Mg` bånd 0,050 g (ca. 5 cm)
- `universalindikator` 2 dråper (kontroll av asken)
- `H2O` 1 mL
**Framgangsmåte → observasjon.**
1. Undersøk båndet: bøy det og skrap overflaten. → Sølvgrått, bøyelig metall med matt oksidhinne.
2. Tenn brenneren, hold båndet i digeltanga og før enden inn i den ytre flammekjeglen. **Se ikke rett på flammen.** → Etter 2–5 s tar det fyr og brenner med intenst hvitt lys og hvit røyk.
3. Hold det over skåla til det slukner. → Et skjørt, hvitt pulver i båndets form.
4. Legg asken på urglasset, tilsett 1 mL vann og 2 dråper universalindikator. → Blågrønn til blå farge, pH ca. 10.
**Ligninger.** `2Mg(s) + O₂(g) → 2MgO(s)` ; `3Mg(s) + N₂(g) → Mg₃N₂(s)` ; `MgO(s) + H₂O(l) → Mg(OH)₂(s)`
**Regneeksempel.** m(MgO) = 0,050/24,31 · 40,30 = **0,083 g**, altså 66 % tyngre enn metallet. Frigjort energi: 2,06 mmol · 602 kJ/mol = 1,24 kJ.
**HMS.** Vernebriller med mørkt glass eller se til siden; lyset inneholder UV. Brennende magnesium kan aldri slokkes med vann eller CO₂; bruk tørr sand. **Avfall.** Asken i restavfall.
**Spørsmål.** Hvorfor er asken tyngre? → Oksygenatomer fra lufta er bundet i MgO; massen er bevart når oksygenet regnes med. ;; Hva slags binding er det i MgO? → Ionebinding mellom Mg²⁺ og O²⁻.
**Feilkilder.** Noe MgO forsvinner som røyk. En liten del blir gulgrått magnesiumnitrid.
**Sjekk.** antennelse når flammeT ≥ 473 °C (tynt bånd) · m(s:MgO)+m(s:Mg3N2) ≈ 0,08 g · lysglimt hvitt.
**Kilde.** [NDLA-45682], [ILLINOIS-UI] og [PURDUE-UI] (styrken på universalindikatoren)

### N05 · `jern-og-svovel` · Jern og svovel: fra blanding til forbindelse
**Nivå** naturfag · **Tema** Kjemiske reaksjoner · **Mål** KM13861, KM13862, KM13880 · **Tid** 25 min · **Vanskegrad** 2
**Hensikt.** Vise forskjellen på en blanding og en kjemisk forbindelse.
**Utstyr.** `morter`; `vekt`; `urglass`; `reagensror` ×2; `stativ`; `klemme`; `bunsenbrenner`; `lighter`; `magnet`; `spatel`; `bomullsdott` (glassull); `drapeteller`
**Kjemikalier.**
- `Fe` pulver 1,40 g
- `S` pulver 0,80 g
- `HCl` 2,0 M, noen dråper (lærerprøve i avtrekk)
**Framgangsmåte → observasjon.**
1. Vei 1,40 g jernpulver og 0,80 g svovel og rør dem forsiktig sammen. → Grågul blanding der begge stoffene synes.
2. Før magneten, pakket i papir, over litt av blandingen. → Jernet trekkes ut; svovelet blir igjen.
3. Fyll resten i et reagensrør, legg en løs dott glassull i åpningen og fest det i stativet. Varm opp bunnen kraftig til det gløder. → Svovelet smelter (115 °C), blir brunt, og en rødglødende sone starter.
4. Ta brenneren bort. → Gløden brer seg gjennom hele blandingen av seg selv.
5. La røret bli kaldt og ta ut klumpen. Prøv magneten. → Svartgrått, sprøtt stoff som en svak magnet ikke trekker. En sterk magnet kan likevel få tak: naturlig jernsulfid har litt jernunderskudd og er svakt magnetisk, og noe jern kan være uforbrukt.
6. Lærer: drypp saltsyre på et lite korn i avtrekk. → Lukt av råtne egg (H₂S).
**Ligninger.** `Fe(s) + S(s) → FeS(s)` ; `FeS(s) + 2H⁺(aq) → Fe²⁺(aq) + H₂S(g)`
**Regneeksempel.** n(Fe) = 1,40/55,85 = 25,1 mmol; n(S) = 0,80/32,06 = 25,0 mmol, forhold 1 : 1. m(FeS) = 25,0 mmol · 87,9 g/mol = **2,2 g**. Frigjort energi ≈ 0,025 mol · 100 kJ/mol = 2,5 kJ.
**HMS.** Vernebriller, avtrekk. Brennende svovel gir SO₂; tett røret løst med glassull. H₂S er svært giftig, bare et fnugg. **Avfall.** Jernsulfid samles som fast avfall; aldri i syreavfall.
**Spørsmål.** Hvordan vet du at det er skjedd en kjemisk reaksjon? → Nytt stoff med nye egenskaper, varme frigjøres, og stoffene kan ikke lenger skilles med magnet. ;; Hvorfor fortsetter gløden? → Reaksjonen er eksoterm og leverer aktiveringsenergien til neste lag.
**Feilkilder.** Overskudd av jern gir fortsatt magnetisk produkt. Svovel damper av ved for sterk oppvarming.
**Sjekk.** start krever T > ~450 K · etterpå m(s:FeS) = 2,2 g ± 5 %, s:Fe og s:S ≈ 0 · selvgående etter tenning (glod > 750 K).
**Kilde.** [RSC-FES] og [MAINE-FES] (søkesammendrag: masseforhold 7 : 4, magnetprøven), [EGEN]

### N06 · `alkalimetaller-i-vann` · Litium, natrium og kalium i vann
**Nivå** naturfag · **Tema** Periodesystemet · **Mål** KM13861, KM13862 · **Tid** 15 min · **Vanskegrad** 2
**Hensikt.** Sammenligne reaktiviteten nedover gruppe 1. Lærerdemonstrasjon.
**Utstyr.** `glasskar` ×1; `pinsett`; `verneskjold`; `urglass`; `drapeteller`
**Kjemikalier.**
- `H2O` 1,0 L i karet
- `fenolftalein` 10 dråper
- `Li` biter 0,050 g
- `Na` biter 0,050 g (terning på knapt 4 mm)
- `K` biter 0,020 g (terning på knapt 3 mm)
**Framgangsmåte → observasjon.**
1. Fyll karet med 1,0 L vann, tilsett 10 dråper fenolftalein og sett verneskjoldet foran. → Fargeløs løsning.
2. Slipp litiumbiten på vannet. → Flyter (0,53 g/cm³) og bruser rolig, uten å smelte (smp. 181 °C). Rosa striper der den går.
3. Slipp natriumbiten på vannet. → Smelter til en blank kule (smp. 98 °C) som farer fresende rundt på overflaten i 5–15 s. Tar normalt ikke fyr når den kan bevege seg fritt.
4. Slipp kaliumbiten på vannet. → Tar fyr straks med **fiolett** flamme, freser rundt og ender ofte med et lite smell. Vannet er nå kraftig rosa.
**Ligninger.** `2Li(s) + 2H₂O(l) → 2Li⁺(aq) + 2OH⁻(aq) + H₂(g)` ; `2Na(s) + 2H₂O(l) → 2Na⁺(aq) + 2OH⁻(aq) + H₂(g)` ; `2K(s) + 2H₂O(l) → 2K⁺(aq) + 2OH⁻(aq) + H₂(g)`
**Regneeksempel.** 0,050 g Na = 2,17 mmol gir 1,09 mmol H₂ = 27 mL, og [OH⁻] = 2,17·10⁻³ M i 1 L, altså **pH 11,3**. 0,050 g Li gir 88 mL, og 0,020 g K gir 6 mL. Med alle tre i samme vann blir pH 12,0.
**HMS.** Verneskjold og vernebriller til alle, 2 m avstand. Aldri større biter. Metallene oppbevares under parafinolje. **Avfall.** Metallrester løses i propan-2-ol. Løsningen nøytraliseres og helles i vasken.
**Spørsmål.** Hvorfor øker reaktiviteten nedover? → Ytterelektronet er lenger fra kjernen og bedre skjermet, så det avgis lettere. ;; Hvilken gass brenner? → Hydrogen. Kaliumatomer farger flammen fiolett.
**Feilkilder.** Hvit oksidskorpe forsinker starten; skjær friske flater. Såperester gjør at natrium kan feste seg og antennes.
**Sjekk.** n(g:H2) = 3,60 / 1,09 / 0,26 mmol for Li / Na / K · pH etter alle tre ≈ 12,0–12,1 · fart K > Na > Li · bare K antennes.
**Kilde.** [EGEN], smeltepunkter fra [CHEMICALS]

### N07 · `flammefarger` · Flammefarger
**Nivå** naturfag · **Tema** Atommodellen · **Mål** KM13862, KM13882, KM6224 · **Tid** 20 min · **Vanskegrad** 1
**Hensikt.** Kjenne igjen metallioner på fargen de gir i en flamme.
**Utstyr.** `bunsenbrenner`; `lighter`; `flammetrad`; `urglass` ×7; `begerglass` 50
**Kjemikalier.**
- `HCl` 6,0 M, 10 mL i begerglass (rensing av tråden)
- `LiCl` 0,2 g
- `NaCl` 0,2 g
- `KCl` 0,2 g
- `CaCl2` 0,2 g
- `SrCl2_6H2O` 0,2 g
- `BaCl2_2H2O` 0,2 g
- `CuCl2_2H2O` 0,2 g
**Framgangsmåte → observasjon.**
1. Tenn brenneren og åpne luftringen til flammen er blå og nesten fargeløs. → Blå, susende flamme.
2. Dypp platinatråden i saltsyra og hold den i flammen. Gjenta til den ikke gir farge. → Først gul (natriumspor), så fargeløs.
3. Dypp den våte tråden i LiCl og før den inn i kanten av flammen. → Karminrød.
4. Rens og gjenta med de andre saltene. → Na: sterkt gul · K: svakt fiolett (se gjennom koboltglass) · Ca: murstensrød/oransjerød · Sr: høyrød · Ba: blekt gulgrønn · Cu: blågrønn.
**Ligninger.** ingen (emisjon: eksitert atom → grunntilstand + foton)
**Regneeksempel.** Natriumlyset har λ = 589 nm. E = hc/λ = 6,626·10⁻³⁴ · 2,998·10⁸ / 589·10⁻⁹ = **3,37·10⁻¹⁹ J** per foton, eller 203 kJ/mol.
**HMS.** Vernebriller. BaCl₂ er giftig ved svelging. 6 M HCl er etsende. Spray aldri etanolløsninger mot åpen flamme. **Avfall.** Rester av Ba, Sr, Li og Cu i beholder for metallioner.
**Spørsmål.** Hvorfor er det metallionet som bestemmer fargen? → Kloridet er felles i alle saltene, likevel er fargene ulike. ;; Hvorfor brukes koboltglass til kalium? → Det absorberer det gule natriumlyset. ;; Hvor kjenner du fargene igjen? → Fyrverkeri og gamle gatelykter.
**Feilkilder.** Natrium forurenser alt og overdøver svake farger.
**Sjekk.** `flammefarge` for Li, Na, K, Ca, Sr, Ba, Cu stemmer med navnene over.
**Kilde.** [NDLA-38651] [UIO-FLAMME]

### N08 · `stearinlys-forbrenning` · Hva brenner i et telys?
**Nivå** naturfag · **Tema** Forbrenning · **Mål** KM13861, KM13854, KM13881 · **Tid** 25 min · **Vanskegrad** 1
**Hensikt.** Påvise forbrenningsproduktene og vise at lyset bruker oksygen.
**Utstyr.** `telys`; `lighter`; `begerglass` 250 ×3, 600; `stoppeklokke`; `spatel`; `malesylinder` 10; `reagensflaske`; `vekt`
**Kjemikalier.**
- parafin (regnet som C₂₅H₅₂) i lyset
- `kalkvann` 10 mL
- `CuSO4` pulver 0,2 g (vannfritt, hvitt; påviser vann)
**Framgangsmåte → observasjon.**
1. Tenn lyset, vei det, la det brenne i 5 min og vei igjen. → Parafinen smelter og suges opp i veken. Massen synker ca. 0,26 g.
2. Hold et tørt 250 mL begerglass med romtemperatur opp ned over flammen i 5 s. → Dugg på glasset. (Et glass rett fra kjøleskapet dugger av seg selv.)
3. Tørk av dugget med vannfritt kobbersulfat. → Det hvite pulveret blir blått: dugget er vann.
4. Hold begerglasset opp ned over flammen i 15 s, snu det, hell i 10 mL kalkvann med en gang og sving rundt i 20 s. → Kalkvannet blir blakket: CO₂.
5. Sett et 600 mL begerglass over lyset og ta tiden. Gjenta med 250 mL. → Flammen krymper og slukner etter ca. 27 s (600 mL) og 13 s (250 mL). Et stearinlys brenner fortere: Målt i skoleforsøk 16–19 s i 600 mL.
**Ligninger.** `C₂₅H₅₂(g) + 38O₂(g) → 25CO₂(g) + 26H₂O(g)` ; `CuSO₄(s) + 5H₂O(l) → CuSO₄·5H₂O(s)` ; `Ca²⁺(aq) + 2OH⁻(aq) + CO₂(g) → CaCO₃(s) + H₂O(l)`
**Regneeksempel.** 0,26 g parafin = 0,74 mmol krever 28 mmol O₂ = 0,69 L O₂, altså ca. **3,3 L luft**. I et 600 mL glass slukner lyset når O₂ har falt fra 21 % til ca. 16 %; da er bare 11 mg parafin brukt.
**HMS.** Vernebriller ved kalkvann. Langt hår samles. **Avfall.** Vasken; lysrester i restavfall.
**Spørsmål.** Hva er det egentlig som brenner? → Parafindamp. Tenner du på røyken like etter at lyset er slukket, hopper flammen ned til veken. ;; Er alt oksygenet brukt opp når lyset slukner? → Nei, rundt 16 % er igjen.
**Feilkilder.** Fuktig glass. CO₂ fra pusten blakker også kalkvann.
**Sjekk.** flamme slukner ved p(O2) ≈ 0,16 bar · n(CO2):n(H2O) = 25 : 26 · s:CuSO4 → s:CuSO4_5H2O · kalkvann i glasset: s:CaCO3 > 2 mg.
**Kilde.** [EGEN]

### N09 · `massebevaring` · Bevares massen?
**Nivå** naturfag · **Tema** Kjemiske reaksjoner · **Mål** KM13861, KM13854 · **Tid** 45 min · **Vanskegrad** 1
**Hensikt.** Undersøke massen før og etter en reaksjon i åpent og lukket system.
**Utstyr.** `vekt`; `erlenmeyerkolbe` 250, 500; `urglass`; `inndampingsskal`; `bunsenbrenner`; `lighter`; `malesylinder` 50; `propp`; `reagensflaske` ×2; `digeltang`
**Kjemikalier.**
- `NaHCO3` pulver 2,00 g og `eddik` 7 %, 50 mL (åpent forsøk)
- `CaCO3` biter 0,35 g og `HCl` 2,0 mol/L, 25 mL (lukket forsøk)
- `Fe` fiber (stålull) 2,00 g
**Framgangsmåte → observasjon.**
1. **Åpent:** Still kolben med 50 mL eddik og et urglass med 2,00 g natron på vekta og noter totalmassen. Hell natron i kolben. → Bruser kraftig, og vekta viser stadig mindre.
2. Les av når brusingen er slutt. → Massen har minket med **0,95–1,05 g**.
3. **Lukket:** 25 mL saltsyre i kolben på 500 mL, tett propp. Nullstill, slipp i 0,35 g marmorbiter og sett proppen på igjen. → Bruser i flere minutter, og vekta står på **0,35 g** hele tiden. (Natron er for raskt: med natron slipper 0,03 g gass ut før proppen er på.)
4. Ta ut proppen og legg den på vekta. → Det suser, og vekta synker ca. 0,1 g.
5. **Stålull:** Vei 2,00 g lett oppluftet stålull i skåla. Varm den opp med brenneren til den gløder gjennom, og vei når den er kald. → Gnister og glød, blåsvart produkt. Massen har **økt** med 0,2–0,6 g (typisk).
**Ligninger.** `HCO₃⁻(aq) + CH₃COOH(aq) → CH₃COO⁻(aq) + H₂O(l) + CO₂(g)` ; `3Fe(s) + 2O₂(g) → Fe₃O₄(s)`
**Regneeksempel.** 2,00 g NaHCO₃ gir 23,8 mmol CO₂ = 1,05 g. Ca. 1,7 mmol (0,07 g) blir løst i de 50 mL væske, så vekta viser ca. **0,97 g** tap. Full omsetning av 2,00 g Fe til Fe₃O₄ ville gitt 2,77 g.
**HMS.** Vernebriller. 0,35 g marmor gir ca. 0,09 L CO₂, altså 0,2 bar overtrykk i 500 mL (0,4 bar i 250 mL). Aldri mer marmor med proppen på, og ikke ansiktet over den. Gnister fra stålull: brannsikkert underlag. **Avfall.** Vasken; stålull i restavfall.
**Spørsmål.** Er massebevaringsloven brutt i det åpne forsøket? → Nei, gassen forlater vekta. ;; Hvorfor øker massen av stålull? → Oksygen fra lufta bindes til jernet.
**Feilkilder.** Sprut fra skummet. Litt gass slipper ut før proppen er på. Med gassprøyte eller ballong i stedet for propp fortrenger gassen luft (85 mL ≈ 0,1 g), så oppsettet veier litt for lite.
**Sjekk.** åpent: Δm = −0,97 ± 0,08 g · lukket: total masse i Mixture + gass uendret innen 0,1 % · stålull: Δm > 0.
**Kilde.** [UDIR-NAT] (målet), [EGEN]

### N10 · `rodkal-indikator` · Rødkål som syre–base-indikator
**Nivå** naturfag · **Tema** Syrer og baser · **Mål** KM13861, KM6228 · **Tid** 30 min · **Vanskegrad** 1
**Hensikt.** Lage en fargeskala med rødkålsaft og bruke den på stoffer hjemmefra.
**Utstyr.** `begerglass` 250; `varmeplate`; `reagensrorstativ`; `reagensror` ×6; `malesylinder` 10; `drapeteller`; `phpapir`; `trakt`; `erlenmeyerkolbe` 250; `begerglass` 50; `reagensflaske` ×5; `sproyteflaske`
**Kjemikalier.**
- `rodkalsaft` 2 mL per rør
- `HCl` 0,10 M, 5 mL (rør 1, pH 1)
- `eddik` 7 %, 5 mL (rør 2, pH 2,3–2,5)
- `H2O` 5 mL (rør 3, pH ca. 6–7)
- `NaHCO3` 0,1 M, 5 mL (rør 4, pH 8,3)
- `NH3` 0,10 M, 5 mL (rør 5, pH 11,1)
- `NaOH` 0,10 M, 5 mL (rør 6, pH 13)
- `lakmus` og `universalindikator` til sammenligning
**Framgangsmåte → observasjon.**
1. Hell 100 mL nykokt vann over 50 g finhakket rødkål, småkok i 3–10 min og sil av saften. → Dyp fiolett saft.
2. Hell 5 mL av hver løsning i rør 1–6. → Alle er fargeløse.
3. Tilsett 2 mL rødkålsaft i hvert rør og bland. → 1: rød · 2: rosarød · 3: blåfiolett · 4: blå til blågrønn · 5: grønn til gulgrønn · 6: gulgrønn, blir gul etter noen minutter.
4. Mål pH med pH-papir og skriv verdien under hvert rør. → Fargeskala fra pH 1 til 13.
5. Drypp 0,10 M HCl i rør 6 og se fargene gå baklengs. → Grønn → blå → fiolett → rød (går ikke helt tilbake hvis løsningen er blitt gul).
**Ligninger.** `HIn(aq) + H₂O(l) ⇌ In⁻(aq) + H₃O⁺(aq)`
**Regneeksempel.** 0,10 M HCl har pH 1 og 0,010 M har pH 2. Hvor mange ganger mer H₃O⁺ er det i rør 1 (pH 1) enn i rør 4 (pH 8,3)? 10^(8,3−1,0) = 10^7,3 ≈ **2·10⁷ ganger**.
**HMS.** Vernebriller. 0,10 M løsninger er lite farlige. **Avfall.** Vasken.
**Spørsmål.** Hvorfor egner rødkål seg bedre enn lakmus til en pH-skala? → Antocyaninene har flere fargeskift, lakmus har ett (rødt–blått rundt pH 5–8). ;; Er vannet nøytralt? → Destillert vann i luft har pH ca. 5,6 på grunn av CO₂.
**Feilkilder.** Saften varierer med kålsort, mengde og koketid; kildene er uenige om hvor grensene går (én dansk skala har grønt alt ved pH 8,8 og gult over 10,5). Fargeinntrykk er subjektivt.
**Sjekk.** kulør: pH 1 ≈ 340–360° (rød), pH 7 ≈ 270–300° (fiolett), pH 8,3 ≈ 170–240° (blå–blågrønn), pH 11 ≈ 80–180° (grønn), pH 13 ≈ 60–80° (gul).
**Kilde.** [DK-RODKAL] (fargeskala), [EGEN]

### N11 · `noytralisasjon-koksalt` · Nøytralisasjon: fra syre og base til koksalt
**Nivå** naturfag · **Tema** Syrer og baser · **Mål** KM13861, KM13880, KM6228 · **Tid** 40 min · **Vanskegrad** 2
**Hensikt.** Nøytralisere saltsyre med natronlut og isolere saltet.
**Utstyr.** `begerglass` 100; `malesylinder` 10; `drapeteller`; `glasstav`; `temperatursensor`; `inndampingsskal`; `trefot`; `bunsenbrenner`; `lighter`; `vekt`; `reagensflaske` ×2; `sproyteflaske`
**Kjemikalier.**
- `HCl` 1,0 M, 10,0 mL
- `NaOH` 1,0 M, ca. 10 mL
- `bromtymolblatt` 3 dråper
**Framgangsmåte → observasjon.**
1. Mål 10,0 mL 1,0 M HCl i begeret og tilsett 3 dråper BTB. Les av temperaturen. → Gul løsning, ca. 20 °C.
2. Tilsett NaOH: først 9 mL under røring, så dråpevis. → Blå skyer som forsvinner; temperaturen stiger ca. 6 grader.
3. Ta de siste dråpene med lut som er tynnet ut 1 : 200, og stopp når fargen er grønn. Én dråpe 1,0 M lut er nok til å hoppe over grønt. Blir den blå, tilsett en dråpe syre. → Grønn løsning, pH ca. 7, etter ca. 10,0 mL.
4. Vei den tomme skåla, hell over løsningen og damp inn forsiktig. → Koker og blir tykkere. Mot slutten spretter hvite krystaller.
5. La skåla avkjøles og vei. → Hvitt salt, ca. 0,58 g (lett farget av BTB).
**Ligninger.** `H₃O⁺(aq) + OH⁻(aq) → 2H₂O(l)` ; `Na⁺(aq) + Cl⁻(aq) → NaCl(s)`
**Regneeksempel.** n(HCl) = 1,0 mol/L · 0,0100 L = 0,0100 mol = n(NaCl). m = 0,0100 mol · 58,44 g/mol = **0,58 g**. Temperaturøkning: 0,0100 mol · 55,8 kJ/mol = 0,56 kJ; ΔT = 560 J/(20 g · 4,18 J/(g·K)) = 6,7 K.
**HMS.** Vernebriller. 1 M NaOH er etsende. Smak aldri på saltet. **Avfall.** Vasken.
**Spørsmål.** Hvilke ioner er tilskuerioner? → Na⁺ og Cl⁻. ;; Hvorfor blir ikke løsningen varmere når du heller i mer lut etter omslaget? → Da er det ingen H₃O⁺ igjen å reagere med.
**Feilkilder.** Saltsprut ved for sterk varme. Fuktig salt veier for mye.
**Sjekk.** pH 6–8 ved 10,0 mL · ΔT_maks = +6,0 ± 0,8 K · etter inndamping s:NaCl = 0,58 g ± 3 %.
**Kilde.** [EGEN], [BEREGNET-TERMO]

### N12 · `fellingsreaksjoner` · Fellingsreaksjoner
**Nivå** naturfag · **Tema** Salter · **Mål** KM13861, KM13880, KM6227 · **Tid** 30 min · **Vanskegrad** 2
**Hensikt.** Finne ut hvilke ionepar som gir tungtløselige salter, og skrive fellingsligninger.
**Utstyr.** `reagensrorstativ`; `reagensror` ×6; `drapeteller`; `reagensflaske` ×12; `vernebriller`
**Kjemikalier.** (alle 0,10 M, 2,0 mL av hver)
- rør 1: `AgNO3` + `NaCl`
- rør 2: `BaCl2_2H2O` + `Na2SO4`
- rør 3: `CuSO4_5H2O` + `NaOH` (0,20 M)
- rør 4: `FeCl3_6H2O` + `NaOH` (0,30 M)
- rør 5: `CaCl2` + `Na2CO3`
- rør 6: `KNO3` + `NaCl`
**Framgangsmåte → observasjon.**
1. Hell 2,0 mL av den første løsningen i hvert rør. → 3 er lyseblått, 4 er gulbrunt, resten fargeløst.
2. Tilsett 2,0 mL av den andre løsningen i rør 1 og bland. → Hvitt, osteaktig bunnfall. Blir gråfiolett i lys.
3. Rør 2. → Hvitt, svært fint bunnfall som gir melkehvit løsning og synker sakte.
4. Rør 3. → Lyseblått, geléaktig bunnfall; væsken over blir nesten fargeløs.
5. Rør 4. → Rustbrunt, geléaktig bunnfall.
6. Rør 5. → Hvitt bunnfall. Drypp på 2 M saltsyre: det bruser og løses.
7. Rør 6. → Ingen reaksjon.
**Ligninger.** `Ag⁺(aq) + Cl⁻(aq) → AgCl(s)` ; `Ba²⁺(aq) + SO₄²⁻(aq) → BaSO₄(s)` ; `Cu²⁺(aq) + 2OH⁻(aq) → Cu(OH)₂(s)` ; `Fe³⁺(aq) + 3OH⁻(aq) → Fe(OH)₃(s)` ; `Ca²⁺(aq) + CO₃²⁻(aq) → CaCO₃(s)`
**Regneeksempel.** n(Ag⁺) = 0,10 · 0,0020 = 0,20 mmol. m(AgCl) = 0,20 mmol · 143,3 g/mol = **29 mg**. Tilsvarende BaSO₄ 47 mg, Cu(OH)₂ 20 mg, Fe(OH)₃ 21 mg, CaCO₃ 20 mg.
**HMS.** Vernebriller og hansker. AgNO₃ gir svarte flekker; BaCl₂ er giftig. **Avfall.** Ag, Ba og Cu i beholder for tungmetallioner. Rør 4–6 i vasken.
**Spørsmål.** Hvorfor skjer det ingenting i rør 6? → Alle fire kombinasjoner (KNO₃, KCl, NaNO₃, NaCl) er lettløselige. ;; Hvilket bunnfall løses i syre, og hvorfor? → CaCO₃, fordi H⁺ fjerner CO₃²⁻ som CO₂.
**Feilkilder.** Karbonat i gammel lut gir falske bunnfall. Skitne dråpetellere.
**Sjekk.** s:AgCl, s:BaSO4, s:Cu(OH)2, s:Fe(OH)3, s:CaCO3 dannes innen 2 s med massene over ± 5 %; rør 6 turbiditet 0.
**Kilde.** [UIO-TREKKPAPIR] (flere av fellingene), [EGEN]

### N13 · `spenningsrekka` · Spenningsrekka
**Nivå** naturfag · **Tema** Redoks · **Mål** KM13861, KM13862, KM6235, KM6214 · **Tid** 40 min · **Vanskegrad** 2
**Hensikt.** Rangere Mg, Zn, Fe, Cu og Ag etter hvor lett de avgir elektroner.
**Utstyr.** `reagensrorstativ` ×2; `reagensror` ×12; `malesylinder` 10; `pinsett`; `stoppeklokke`; `reagensflaske` ×5; `sproyteflaske`; `begerglass`; `urglass`
**Kjemikalier.** (5 mL løsning og én metallbit per rør)
- `Mg` bånd 0,05 g (5 cm); `Zn` strimmel, `Fe` spiker og `Cu` strimmel, ca. 0,2 g av hver bit
- `HCl` 2,0 M
- `CuSO4_5H2O` 0,10 M
- `FeSO4_7H2O` 0,10 M
- `ZnSO4_7H2O` 0,10 M
- `AgNO3` 0,10 M
**Framgangsmåte → observasjon.**
1. **Syre:** 5 mL 2,0 M HCl i fire rør. Slipp i Mg, Zn, Fe og Cu. → Mg: voldsom brusing. Zn: jevn brusing. Fe: langsomme, små bobler. Cu: ingenting.
2. **CuSO₄:** Mg, Zn og Fe i hvert sitt rør. → Alle får rødbrunt kobberbelegg. Blåfargen blekner, raskest med Mg, som også gir hydrogenbobler.
3. **FeSO₄:** Mg og Zn. → Mørkt, svartgrått jernbelegg. Mg reagerer tydelig, Zn sakte.
4. **ZnSO₄:** Mg og Cu. → Mg får mørkegrå sinksvamp. Cu: ingenting.
5. **AgNO₃:** Cu. → Grå, glitrende sølvnåler vokser på kobberet, og løsningen blir lyseblå i løpet av 5–15 min.
6. Ranger metallene. → Mg > Zn > Fe > (H) > Cu > Ag.
**Ligninger.** `Zn(s) + 2H⁺(aq) → Zn²⁺(aq) + H₂(g)` ; `Fe(s) + Cu²⁺(aq) → Fe²⁺(aq) + Cu(s)` ; `Mg(s) + Zn²⁺(aq) → Mg²⁺(aq) + Zn(s)` ; `Cu(s) + 2Ag⁺(aq) → Cu²⁺(aq) + 2Ag(s)`
**Regneeksempel.** E°: Mg −2,37 V, Zn −0,76 V, Fe −0,45 V, H 0, Cu +0,34 V, Ag +0,80 V. For Cu + 2Ag⁺: E° = 0,80 − 0,34 = **+0,46 V** > 0, altså spontan. For Cu + Zn²⁺: −0,76 − 0,34 = −1,10 V, skjer ikke. 5 mL 0,10 M Ag⁺ = 0,50 mmol gir 54 mg sølv og løser 16 mg kobber.
**HMS.** Vernebriller. Ingen flamme nær rørene med syre. **Avfall.** Cu-, Zn- og Ag-løsninger i beholder for tungmetallioner, også saltsyra fra røret med sink; de tre andre syrerørene i vasken; metaller skylles og brukes om igjen.
**Spørsmål.** Hvorfor er aluminium tregere enn forventet? → Tett oksidlag beskytter det (E° = −1,66 V). ;; Hvorfor kan du ikke lagre kobbersulfat i en jernbøtte? → Jern løses og kobber felles ut.
**Feilkilder.** Oksidbelegg: puss metallene med sandpapir. Gammel FeSO₄ inneholder Fe³⁺ (gulbrun).
**Sjekk.** belegg s:Cu på Zn/Fe/Mg · s:Ag på Cu og aq:Cu+2 > 0 · Cu i HCl: ingen H₂ · rekkefølge i gassfart Mg ≫ Zn > Fe.
**Kilde.** [NDLA-13962] (rekkefølgen), E° fra [REDOX-TS]

### N14 · `blastein-krystallvann` · Blåstein mister krystallvannet
**Nivå** naturfag · **Tema** Kjemiske reaksjoner · **Mål** KM13861, KM13854, KM6235 · **Tid** 40 min · **Vanskegrad** 2
**Hensikt.** Drive ut krystallvannet, finne hvor mye det veier og vise at reaksjonen er reversibel.
**Utstyr.** `vekt`; `digel`; `digeltang`; `trefot`; `bunsenbrenner`; `lighter`; `glasstav`; `spatel`; `drapeteller`; `temperatursensor`; `leirtrekant`
**Kjemikalier.**
- `CuSO4_5H2O` krystaller (knust) 2,50 g
- `H2O` 1–2 mL til slutt
**Framgangsmåte → observasjon.**
1. Vei digelen tom og med 2,50 g blåstein. → Klare blå krystaller.
2. Varm forsiktig og rør av og til. → Fra ca. 60–110 °C blekner blåfargen til lyseblå, og det kommer vanndamp.
3. Fortsett til alt er gråhvitt (over ca. 200 °C). Ikke la det gløde: over ca. 600 °C blir det svart CuO og giftig SO₃. → Hvitt pulver.
4. Avkjøl og vei. → Ca. **1,60 g**.
5. Stikk temperatursensoren i pulveret og drypp på vann. → Blått igjen med det samme. Temperaturen spretter opp mot 80–100 °C, og det freser og damper.
**Ligninger.** `CuSO₄·5H₂O(s) → CuSO₄(s) + 5H₂O(g)` ; `CuSO₄(s) + 5H₂O(l) → CuSO₄·5H₂O(s)`
**Regneeksempel.** n = 2,50/249,7 = 10,0 mmol. m(CuSO₄) = 10,0 mmol · 159,6 = 1,60 g. Tap 0,90 g vann = 50 mmol, altså 5 H₂O per CuSO₄. Vannandel **36,1 %**.
**HMS.** Vernebriller. Kobbersulfat er helseskadelig ved svelging og meget giftig for vannlevende organismer. **Avfall.** Beholder for tungmetallioner, eller samles til gjenbruk.
**Spørsmål.** Hvordan kan hvitt kobbersulfat brukes i analyse? → Som test på vann. ;; Er oppvarmingen eksoterm eller endoterm? → Endoterm; tilbakereaksjonen avgir ca. 79 kJ/mol.
**Feilkilder.** Ikke alt vann drevet ut. Det hvite saltet trekker fukt fra lufta mens det kjølner. Sprut.
**Sjekk.** m_slutt = 1,60 g ± 2 % · trinnvis: ingen omdanning < 50 °C, vannfritt > 220 °C · ved tilsatt 0,9 mL vann: T_maks > 70 °C, farge blå.
**Kilde.** [EGEN], [BEREGNET-TERMO]

### N15 · `destillasjon-rodvin` · Destillasjon av rødvin
**Nivå** naturfag · **Tema** Separasjon · **Mål** KM13854, KM13880 · **Tid** 60 min · **Vanskegrad** 2
**Hensikt.** Skille etanol fra vann og fargestoff ved å utnytte forskjell i kokepunkt.
**Utstyr.** `rundkolbe` 250; `destillasjonsbro`; `liebigkjoler`; `termometer`; `varmeplate`; `begerglass` 600 (oljebad), 250; `malesylinder` 25 ×2; `inndampingsskal` ×2; `lighter`; `stativ`; `kolbeklemme`; `temperatursensor`
**Kjemikalier.**
- `rodvin` 12 volum-%, 100 mL
- kokesteiner (`SiO2` biter) 3 stk
- `solsikkeolje` 350 mL til oljebad, slik at badet når opp til vinen i kolben som henger i klemma
**Framgangsmåte → observasjon.**
1. Hell 100 mL rødvin og tre kokesteiner i rundkolben. Fest kolbehalsen i `kolbeklemme`, så kolben henger i oljebadet uten å stå på bunnen. Sett sammen apparatet og slå på kjølevannet nederst i kjøleren. → Mørkerød væske.
2. Varm til koking. → Koker ved ca. **91–92 °C**, ikke ved 78 °C. Damptemperaturen øverst stiger brått til ca. 92 °C når dampen når fram, og videre til ca. 97 °C etter 20 mL. Uten kolonne er den nesten lik temperaturen i kolben (duggpunktet til dampen).
3. Samle de første 10 mL i målesylinder 1 og de neste 10 mL i målesylinder 2. → Klare, fargeløse dråper. Kokepunktet i kolben kryper oppover (94 °C etter 10 mL, 97 °C etter 20 mL).
4. Stopp etter 20 mL. → Vinen i kolben er fortsatt rød.
5. Hell 2 mL fra hver sylinder i en skål og tenn på. → Fraksjon 1 brenner med blå, nesten usynlig flamme. Fraksjon 2 brenner dårligere eller ikke i det hele tatt.
**Ligninger.** `C₂H₅OH(l) → C₂H₅OH(g)` ; `C₂H₅OH(g) + 3O₂(g) → 2CO₂(g) + 3H₂O(g)`
**Regneeksempel.** 100 mL vin med 12 volum-% inneholder 12,0 mL = 9,5 g etanol (0,206 mol). Beregnet enkel destillasjon: de første 10 mL holder ca. **53 volum-%**; etter 20 mL er 76 % av etanolen over, med samlet styrke ca. 46 volum-%.
**HMS.** Vernebriller. Etanoldamp er meget brannfarlig: bruk varmeplate, ikke åpen flamme. Destillatet skal aldri drikkes; hjemmebrenning er forbudt etter alkoholloven. **Avfall.** Små mengder i vasken med mye vann.
**Spørsmål.** Hvorfor blir ikke destillatet ren etanol? → Vann fordamper også. Etanol og vann danner dessuten en azeotrop på 95,6 masse-%. ;; Hvorfor følger ikke rødfargen med? → Fargestoffene er store, lite flyktige molekyler.
**Feilkilder.** For rask koking gir vannrikt destillat. Lekkasjer i slipene.
**Sjekk.** kokestart 91,5 ± 1 °C · første 10 mL: 50–58 volum-% etanol · farge på destillat: metning 0.
**Kilde.** [DK-DEST] (oppsett og brennprøve), [DE-DEST] (ca. 45 % for at det skal brenne), [BEREGNET-VLE]

### N16 · `papirkromatografi` · Papirkromatografi av konditorfarger
**Nivå** naturfag · **Tema** Separasjon · **Mål** KM13854, KM13880, KM6218 · **Tid** 40 min · **Vanskegrad** 1
**Hensikt.** Skille fargestoffene i en grønn konditorfarge og beregne Rf-verdier.
**Utstyr.** `begerglass` 400; `kromatografipapir`; `kapillarror` ×4 (ett til hver farge); `glasstav`; `stoppeklokke`; `urglass`; `blyant`; `linjal`; `drapeteller`; `malesylinder`; `reagensflaske` ×4
**Kjemikalier.**
- `tartrazin` (E102, gul) 1 % løsning, 1 liten flekk
- `briljantblatt` (E133, blå) 1 % løsning, 1 liten flekk
- `allurarodt` (E129, rød) 1 % løsning, 1 liten flekk
- grønn blanding: `tartrazin` + `briljantblatt` 1 : 1, 1 liten flekk
- `NaCl` 1 % løsning (0,17 M), 30 mL (løpemiddel)
**Framgangsmåte → observasjon.**
1. Tegn startlinja med **blyant** 1,5 cm fra kanten og sett fire flekker på maks 3 mm. La dem tørke. → Rød, gul, blå og grønn prikk.
2. Hell løpemiddel i begeret til knapt 1 cm dybde. Heng papiret slik at flekkene er over væskenivået, og dekk til. → Væsken stiger, først raskt, så saktere.
3. Ta papiret ut når fronten er ca. 7,5 cm over startlinja (7–18 min). Merk fronten straks. → Den grønne flekken er delt i en gul og en blå.
4. Mål avstandene og regn ut Rf. → Fargestoffene har ulik Rf. Blå (E133) følger nesten fronten; gul og rød henger etter (rekkefølgen mellom dem avhenger av papir og saltinnhold).
**Ligninger.** ingen (fordeling mellom stasjonær fase, vann bundet til cellulose, og mobil fase)
**Regneeksempel.** *Tallene er valgt for eksemplets skyld, ikke målt.* Fronten har gått 7,5 cm og den blå flekken 7,1 cm: Rf = 7,1/7,5 = **0,95**. Gul 5,3 cm gir 0,71 og rød 3,4 cm gir 0,45. Vi fant ingen etterprøvd Rf-tabell for disse fargestoffene i saltvann.
**HMS.** Ingen særskilt fare. **Avfall.** Restavfall og vask.
**Spørsmål.** Hvorfor blyant og ikke penn? → Blekket ville blitt med løpemidlet; grafitt er uløselig. ;; Hva forteller to flekker fra den grønne prikken? → At den er en blanding av minst to stoffer.
**Feilkilder.** For store flekker, flekkene ned i væsken, papiret berører glasset.
**Sjekk.** grønn → 2 flekker · Rf(briljantblått) > 0,9 og størst; de to andre lavere · front–tid følger omtrent √t.
**Kilde.** [URI-KROM] (metode, saltvann som løpemiddel), [EGEN]

### N17 · `salt-og-sand` · Skille salt og sand: filtrering og inndamping
**Nivå** naturfag · **Tema** Separasjon · **Mål** KM13854, KM13880 · **Tid** 40 min · **Vanskegrad** 1
**Hensikt.** Bruke forskjell i løselighet til å skille en blanding og få igjen begge stoffene.
**Utstyr.** `begerglass` 100 ×2; `glasstav`; `trakt`; `stativ`; `stativring`; `inndampingsskal`; `trefot`; `bunsenbrenner`; `lighter`; `vekt`; `malesylinder` 50; `sproyteflaske`; `urglass`; `torkeskap`
**Kjemikalier.**
- `NaCl` pulver 5,0 g
- `SiO2` pulver (sand) 5,0 g
- `H2O` 30 mL + 10 mL skyllevann
**Framgangsmåte → observasjon.**
1. Bland salt og sand. → Grålig blanding.
2. Tilsett 30 mL vann og rør i 2 min. → Saltet løses; sanden synker. Temperaturen faller 2–3 grader.
3. Filtrer, og skyll sanden med 10 mL vann. → Klart, fargeløst filtrat. Sanden ligger igjen i filteret.
4. Damp inn filtratet i skåla. Skru ned varmen når det begynner å sprute. → Hvite saltkrystaller.
5. Tørk begge deler og vei. Vei skåla og et tørt filterpapir på forhånd, og trekk fra. → Ca. 5 g av hver.
**Ligninger.** `NaCl(s) → Na⁺(aq) + Cl⁻(aq)` ; `Na⁺(aq) + Cl⁻(aq) → NaCl(s)`
**Regneeksempel.** Løseligheten av NaCl er 36 g per 100 g vann ved 20 °C. 5,0 g krever minst 5,0/0,36 = **14 g vann**. Å fordampe 40 g vann fra 20 °C krever 40 · (4,18 · 80 + 2257) J ≈ 104 kJ.
**HMS.** Vernebriller under inndamping. **Avfall.** Restavfall og vask.
**Spørsmål.** Hva er residuet og hva er filtratet? → Sanden er residu, saltvannet er filtrat. ;; Kunne du skilt salt og sukker slik? → Nei, begge løses i vann.
**Feilkilder.** Hull i filteret. Salt igjen i sanden hvis den ikke skylles. Sprut.
**Sjekk.** filtrat: turbiditet 0, aq Na⁺ = 85,6 mmol · s:SiO2 i filter = 5,0 g · etter inndamping s:NaCl > 4,8 g.
**Kilde.** [EGEN]

### N18 · `elefanttannkrem` · Elefanttannkrem
**Nivå** naturfag · **Tema** Reaksjonsfart og katalyse · **Mål** KM13861, KM13857, KM6230, KM6216 · **Tid** 15 min · **Vanskegrad** 1
**Hensikt.** Vise hvor raskt hydrogenperoksid spaltes med katalysator. Lærerdemonstrasjon.
**Utstyr.** `malesylinder` 250; `glasskar`; `begerglass` 50; `malesylinder` 25; `vekt`; `verneskjold`; `glasstav`; `reagensflaske` ×2; `treflis`; `lighter`
**Kjemikalier.**
- `H2O2` 20 % (6,3 M), 20 mL
- `oppvaskmiddel` 10 mL
- `KI` krystaller 15 g løst i 10 mL `H2O`
- `briljantblatt` (konditorfarge), 5 dråper (valgfritt)
**Framgangsmåte → observasjon.**
1. Sett 250 mL-sylinderen i karet. Hell i 20 mL 20 % H₂O₂ og 10 mL oppvaskmiddel, og bland rolig. → Klar, seig væske.
2. Løs 15 g kaliumjodid i 10 mL vann på 50 °C. → Glasset blir kaldt (oppløsningen er endoterm). Med kaldt vann havner løsningen under 0 °C, og reaksjonen starter tregt.
3. Hell jodidløsningen raskt i sylinderen og trekk hånda bort. → En tykk skumsøyle skyter opp i løpet av 10–20 s og renner over. Det damper av skummet, som er gult til gulbrunt av jod.
4. Før en glødende flis inn i skummet. → Den blusser opp.
**Ligninger.** `H₂O₂(aq) + I⁻(aq) → H₂O(l) + IO⁻(aq)` ; `H₂O₂(aq) + IO⁻(aq) → H₂O(l) + I⁻(aq) + O₂(g)` ; `2H₂O₂(aq) → 2H₂O(l) + O₂(g)`
**Regneeksempel.** n(H₂O₂) = 6,3 · 0,020 = 0,126 mol gir 0,063 mol O₂ = **1,5 L** gass, som er 6 ganger volumet av sylinderen. Varme: 0,126 mol · 94,7 kJ/mol = 11,9 kJ, nok til å varme blandingen 50–70 grader.
**HMS.** Vernebriller, hansker og verneskjold. 20 % H₂O₂ gir alvorlig øyeskade, er farlig å svelge og bleker hud. Kaliumjodid må ikke svelges: mye jodid skader skjoldbruskkjertelen. Skummet er varmt og farger klær. **Avfall.** Skylles i vasken med mye vann.
**Spørsmål.** Hva gjør jodidionene? → De er katalysator: brukes i første trinn og dannes igjen i andre. ;; Hvorfor blir reaksjonen raskere og raskere? → Varmen øker temperaturen og dermed farten. ;; Hva er i boblene? → Oksygen (og litt vanndamp).
**Feilkilder.** Gammelt peroksid. For lite såpe gir sprut i stedet for skum.
**Sjekk.** 90 % av H₂O₂ omsatt etter 10–25 s · T_maks 65–95 °C · n(g:O2) = 63 mmol ± 5 % · skum > 500 mL.
**Kilde.** [NDLA-17272] [KIN-H2O2]

### N19 · `elektrolyse-vann` · Elektrolyse av vann
**Nivå** naturfag · **Tema** Elektrokjemi · **Mål** KM13861, KM13864, KM6214 · **Tid** 45 min · **Vanskegrad** 2
**Hensikt.** Spalte vann til hydrogen og oksygen og bestemme volumforholdet.
**Utstyr.** `hoffmannapparat`; `stromforsyning`; `multimeter`; `stoppeklokke`; `treflis`; `lighter`; `begerglass`; `glasstav`
**Kjemikalier.**
- `Na2SO4` 0,50 M, 150 mL
- `bromtymolblatt` 2 mL (juster til grønn, pH 7)
**Framgangsmåte → observasjon.**
1. Fyll apparatet med grønn løsning til begge rør er fulle, uten bobler. → Grønn i hele apparatet.
2. Koble til 12 V likestrøm og still strømgrensa på 0,067 A. Start klokka. → Bobler ved begge elektrodene, mest ved minuspolen.
3. Følg fargene. → Rundt minuspolen (katoden) blir løsningen **blå**, rundt plusspolen (anoden) **gul**.
4. Slå av etter 30 min og les av volumene. → Ca. 15 mL gass ved minus og 7–8 mL ved pluss.
5. Tapp gassene og test: flamme på den største, glødende flis på den minste. → Smell (H₂). Flisa blusser opp (O₂).
6. Tapp alt ut i et beger og rør. → Løsningen blir grønn igjen.
**Ligninger.** `2H₂O(l) + 2e⁻ → H₂(g) + 2OH⁻(aq)` ; `2H₂O(l) → O₂(g) + 4H⁺(aq) + 4e⁻` ; `2H₂O(l) → 2H₂(g) + O₂(g)`
**Regneeksempel.** Q = I·t = 0,067 A · 1800 s = 120 C. n(e⁻) = 120/96 485 = 1,24 mmol. n(H₂) = 0,62 mmol = **15,2 mL**; n(O₂) = 0,31 mmol = **7,6 mL** (25 °C).
**HMS.** Vernebriller. Bland ikke gassene: det er knallgass. **Avfall.** Vasken.
**Spørsmål.** Hvorfor må vi ha natriumsulfat i vannet? → For å lede strøm; rent vann har for få ioner. Verken Na⁺ eller SO₄²⁻ reagerer. ;; Hvorfor blir løsningen grønn når alt blandes? → Det dannes like mye H⁺ som OH⁻.
**Feilkilder.** Oksygen er litt løselig i vann og angriper karbonelektroder, så volumet blir ofte mindre enn halvparten.
**Sjekk.** V(H2):V(O2) = 2,0 ± 0,15 · 15,2 mL H₂ ved 120 C · pH katode > 10, anode < 4 · minst 1,23 V (i praksis > ca. 1,8 V) før det skjer noe.
**Kilde.** [NATURFAG-895072] (Na₂SO₄ som elektrolytt, indikatorfarger ved polene) [NDLA-17261]

### N20 · `elektrolyse-kobberklorid` · Elektrolyse av kobber(II)klorid
**Nivå** naturfag · **Tema** Elektrokjemi · **Mål** KM13861, KM13864, KM6214 · **Tid** 45 min · **Vanskegrad** 2
**Hensikt.** Spalte et salt i grunnstoffene det er laget av.
**Utstyr.** `begerglass` 250 ×2 (det ene til skyllevann); `elektrode` ×2 (C); `stromforsyning`; `multimeter`; `stoppeklokke`; `lakmuspapir`; `vekt`; `malesylinder` 100; `sproyteflaske`; `reagensflaske`
**Kjemikalier.**
- `CuCl2_2H2O` 0,50 M, 100 mL (8,52 g til 100 mL)
**Framgangsmåte → observasjon.**
1. Hell 100 mL løsning i begeret. Sett i to karbonstaver som ikke berører hverandre. → Blågrønn løsning.
2. Vei katodestaven tørr, koble til 3–4 V likestrøm og juster til 0,25 A. → Rødbrunt belegg på minuspolen med det samme. Bobler på plusspolen.
3. Hold fuktig, blått lakmuspapir over plusspolen i avtrekket. Lukt ikke på gassen. → Papiret blir først rødt og **blekes** så hvitt. Det er blekingen som viser klor.
4. Slå av etter 20 min. Skyll, tørk og vei katoden. → Kobberfarget lag, ca. 0,10 g tyngre enn før.
5. Bytt polene og slå på i 5 min. Vei på nytt. → Kobberet forsvinner fra den ene staven og legger seg på den andre. I så mye klorid går det meste ut som kobber(I), CuCl₂⁻, og da løses det opptil dobbelt så mye kobber per coulomb.
**Ligninger.** `Cu²⁺(aq) + 2e⁻ → Cu(s)` ; `2Cl⁻(aq) → Cl₂(g) + 2e⁻` ; `Cu²⁺(aq) + 2Cl⁻(aq) → Cu(s) + Cl₂(g)`
**Regneeksempel.** Q = 0,25 A · 1200 s = 300 C; n(e⁻) = 3,11 mmol; n(Cu) = 1,55 mmol; m(Cu) = 1,55 · 63,55 = **0,099 g**. n(Cl₂) = 1,55 mmol = 38 mL, men en del løses i vannet.
**HMS.** Klorgass er giftig og irriterer øyne og luftveier: arbeid i avtrekk, og lukt aldri på gassen. Den som har astma, holder seg unna. Slå av strømmen så snart du er ferdig. Vernebriller. Kobberklorid er farlig å svelge og kan gi alvorlig øyeskade. **Avfall.** Beholder for tungmetallioner.
**Spørsmål.** Hvilken elektrode er katode? → Minuspolen; der skjer reduksjonen. ;; Hvorfor dannes ikke oksygen ved anoden? → Kloridkonsentrasjonen er høy og oksygenutvikling har stort overpotensial.
**Feilkilder.** Løst kobber faller av. For høy strøm gir svart, løst belegg.
**Sjekk.** Δm(Cu) = 0,099 g ± 3 % · g:Cl2 + aq:Cl2 = 1,55 mmol · terskelspenning ca. 1,0–1,4 V.
**Kilde.** [NDLA-45705] (CuCl₂-elektrolyse, 3 V), [EGEN]

### N21 · `pavisning-stivelse-protein-fett` · Påvisning av stivelse, protein og fett
**Nivå** naturfag · **Tema** Næringsstoffer · **Mål** KM13888, KM6217 · **Tid** 45 min · **Vanskegrad** 1
**Hensikt.** Lære tre fargeprøver og bruke dem på matvarer.
**Utstyr.** `reagensrorstativ`; `reagensror` ×6; `malesylinder` 10; `drapeteller`; `spatel`; `varmeplate`; `begerglass` 250; filterpapir; `reagensrorklype`; `propp` ×3; `urglass` ×2; `reagensflaske` ×7; `sproyteflaske`
**Kjemikalier.**
- `stivelse` 1 % løsning, 5 mL
- `I2` 0,010 M i `KI` 0,03 M («jodløsning»), 3 dråper per prøve
- `eggehvite` fortynnet 1 : 1 med vann (ca. 5 % protein), 5 mL
- `NaOH` 10 % (2,8 M), 5 mL per prøve
- `CuSO4_5H2O` 1 % (0,040 M), 3 dråper per prøve
- `solsikkeolje` 3 dråper
- `etanol` 96 %, 3 mL
- `H2O` til blindprøver
**Framgangsmåte → observasjon.**
1. **Stivelse:** 5 mL stivelsesløsning i rør 1, 5 mL vann i rør 2. Tre dråper jodløsning i begge. → Rør 1: dyp blåsvart. Rør 2: svakt gulbrun.
2. Varm rør 1 i vannbad til ca. 80 °C, og avkjøl i et glass med kaldt vann. → Fargen forsvinner når det er varmt og kommer igjen når det blir kaldt.
3. **Protein (biuret):** 5 mL eggehviteløsning i rør 3, 5 mL vann i rør 4. Tilsett 5 mL NaOH, så 3 dråper CuSO₄ i begge. → Rør 3: **fiolett**. Rør 4: lyseblått med litt bunnfall.
4. **Fett, papirprøve:** gni en dråpe olje og en dråpe vann på papir og la tørke. → Vannflekken blir borte; fettflekken er fortsatt gjennomskinnelig.
5. **Fett, emulsjonsprøve:** 3 dråper olje + 3 mL etanol, rist, hell i 3 mL vann. → Melkehvit emulsjon.
6. Test potet, brød, melk, egg og nøtter på samme måte. → Potet/brød: stivelse. Melk/egg: protein. Nøtter: alle tre.
**Ligninger.** `I₂(aq) + I⁻(aq) ⇌ I₃⁻(aq)` (I₃⁻/I₅⁻ legger seg i stivelsesspiralen og gir blåsvart kompleks)
**Regneeksempel.** Hvor mye I₂ er det i 3 dråper? 3 · 0,05 mL · 0,010 mol/L = 1,5 µmol = **0,4 mg**. Prøven er altså svært følsom.
**HMS.** Vernebriller og hansker. 10 % NaOH er sterkt etsende. Sett propp i røret før du rister, aldri tommelen. Mat på laben skal ikke spises. **Avfall.** Kobberprøvene i metallioneavfall, resten i vasken.
**Spørsmål.** Hvorfor trenger vi blindprøve? → For å se fargen uten næringsstoffet. ;; Hva reagerer kobberionene med? → Peptidbindingene. ;; Hvorfor forsvinner jodfargen i varme? → Spiralen løsner, og jod slipper ut.
**Feilkilder.** For mye kobbersulfat gir blått som skjuler fiolett. Tyggete prøver inneholder spytt (amylase), som bryter ned stivelse.
**Sjekk.** rør 1: absorbans ved 580–620 nm > 1/cm · T > 70 °C ⇒ blekner · biuret: maks ved ca. 540–550 nm.
**Kilde.** [NDLA-13799] [NDLA-40711]

### N22 · `pavisning-glukose` · Påvisning av glukose med Fehlings væske
**Nivå** naturfag · **Tema** Næringsstoffer · **Mål** KM13888, KM13881, KM6214 · **Tid** 30 min · **Vanskegrad** 1
**Hensikt.** Skille reduserende sukkerarter fra vanlig sukker.
**Utstyr.** `reagensrorstativ`; `reagensror` ×4; `malesylinder` 10; `begerglass` 250, 50; `varmeplate`; `temperatursensor`; `stoppeklokke`; `reagensrorklype`; `pipette`; `glasstav`; `reagensflaske` ×5; `sproyteflaske`
**Kjemikalier.**
- Fehling A: `CuSO4_5H2O` 0,28 M (69,3 g/L), 1,0 mL per rør
- Fehling B: `KNatartrat_4H2O` 1,2 M (346 g/L) og `NaOH` 3,0 M (120 g/L), 1,0 mL per rør
- `glukose` 5 % (0,28 M), 2,0 mL, rør 1
- `fruktose` 5 %, 2,0 mL, rør 2
- `sakkarose` 5 %, 2,0 mL, rør 3
- `H2O` 2,0 mL, rør 4
**Framgangsmåte → observasjon.**
1. Bland like deler Fehling A og B rett før bruk. → Klar, dyp blå løsning, uten bunnfall.
2. Hell 2,0 mL av hver prøve i rør 1–4 og tilsett 2,0 mL Fehlings væske. → Alle er blå.
3. Sett rørene i vannbad på 80–90 °C i 6 min. Fyll badet fra vannkokeren. → Rør 1 og 2: grønt → gult → **mursteinsrødt** bunnfall på 1–3 min. Rør 3 og 4: fortsatt blå.
4. La stå til bunnfallet synker. → Fargeløs til gulaktig væske over rødt Cu₂O, hvis sukkeret er i overskudd.
**Ligninger.** `C₆H₁₂O₆(aq) + 2Cu²⁺(aq) + 5OH⁻(aq) → C₆H₁₁O₇⁻(aq) + Cu₂O(s) + 3H₂O(l)`
**Regneeksempel.** n(Cu²⁺) = 0,278 · 0,0010 = 0,278 mmol krever 0,139 mmol glukose; vi har 0,56 mmol, altså overskudd. m(Cu₂O) = 0,139 mmol · 143,1 = **20 mg**.
**HMS.** Vernebriller og hansker. Fehling B er sterkt etsende. Fehling A er farlig å svelge og kan gi alvorlig øyeskade. Rør i kokende vannbad kan støtkoke. Bruk klype. **Avfall.** Metallioneavfall.
**Spørsmål.** Hvorfor reagerer ikke sakkarose? → Begge ringene er låst sammen, så ingen aldehydgruppe kan åpnes. Etter hydrolyse med syre blir prøven positiv. ;; Hvorfor må tartrat være med? → Det holder Cu²⁺ løst i sterkt basisk løsning. ;; Hva er oksidert? → Glukose, til glukonsyreion.
**Feilkilder.** For lite sukker gir bare grønnfarge. Overoppheting kan spalte sakkarose.
**Sjekk.** rør 1: s:Cu2O = 20 mg ± 10 % etter 3 min ved 85 °C · rør 3: s:Cu2O < 0,5 mg · ved 20 °C nesten ingen reaksjon på 5 min.
**Kilde.** [NDLA-13797] [NDLA-40711]

### N23 · `eksoterm-endoterm` · Eksoterme og endoterme prosesser
**Nivå** naturfag · **Tema** Energi · **Mål** KM13861, KM13864, KM13854, KM6229 · **Tid** 40 min · **Vanskegrad** 1
**Hensikt.** Måle temperaturendringer og avgjøre hvilken vei varmen går.
**Utstyr.** `kalorimeter` ×1; `temperatursensor`; `malesylinder` 50; `vekt`; `urglass` ×4; `glasstav`; `begerglass`; `reagensflaske`; `spatel`
**Kjemikalier.**
- a) `NH4Cl` pulver 5,35 g i `H2O` 50 mL
- b) `CaCl2` granulat (vannfritt) 5,0 g i `H2O` 50 mL
- c) `sitronsyre` 3,8 g løst i `H2O` 50 mL, + `NaHCO3` 5,0 g
- d) `CuSO4_5H2O` 0,50 M, 25 mL, + `Zn` pulver 1,5 g, og 30 mL kobbersulfat til oppryddingen
**Framgangsmåte → observasjon.**
1. a) 50 mL vann i koppen, les av temperaturen, tilsett NH₄Cl og rør. → Synker fra 20 °C til ca. **13 °C** på under ett minutt.
2. b) Skyll. 50 mL vann + kalsiumklorid. → Stiger til ca. **36–38 °C**.
3. c) Skyll. Løs sitronsyra, noter temperaturen og tilsett natron litt etter litt. → Bruser kraftig, og temperaturen synker ca. **8 grader**, fra 18 °C til 10 °C.
4. d) Skyll. 25 mL kobbersulfat + sinkpulver, rør. → Stiger ca. **24 grader**. Blåfargen forsvinner, og sinken blir rødbrun av kobber.
5. Hell 30 mL kobbersulfat til i koppen, og rør i 5 min. → Fortsatt svakt blå væske: sinken er brukt opp, og kobberet kan filtreres fra.
**Ligninger.** `NH₄Cl(s) → NH₄⁺(aq) + Cl⁻(aq)` ; `CaCl₂(s) → Ca²⁺(aq) + 2Cl⁻(aq)` ; `C₆H₈O₇(aq) + 3HCO₃⁻(aq) → C₆H₅O₇³⁻(aq) + 3CO₂(g) + 3H₂O(l)` ; `Zn(s) + Cu²⁺(aq) → Zn²⁺(aq) + Cu(s)`
**Regneeksempel.** d) n(Cu²⁺) = 0,0125 mol, ΔH = −219 kJ/mol. q = 2,73 kJ. ΔT = 2730/(25 · 4,18) = **26 K**. a) 0,100 mol · (+14,8 kJ/mol) = +1,48 kJ gir ΔT = −1480/(55 g · 3,9) = −6,9 K.
**HMS.** Vernebriller. CaCl₂, NH₄Cl og sitronsyre irriterer øynene. CuSO₄ kan gi alvorlig øyeskade. Vannfritt CaCl₂ og fuktig sinkpulver blir varme; sinkpulver er brannfarlig, og vått sinkpulver skal aldri i tett beholder. **Avfall.** d) i metallioneavfall når sinken er brukt opp, resten i vasken.
**Spørsmål.** Hvor kommer varmen fra i b)? → Når ionene hydratiseres frigjøres mer energi enn det koster å bryte ionegitteret. ;; Hvorfor kan a) skje av seg selv når den krever energi? → Uordenen (entropien) øker. ;; Hvor brukes dette? → Kulde- og varmeposer.
**Feilkilder.** Varmetap, treg sensor, fuktig CaCl₂.
**Sjekk.** ΔT: a) −6,5 ± 0,7 · b) +16,5 ± 1,5 · c) −8 ± 1 · d) +24 ± 2 K.
**Kilde.** [EGEN], [BEREGNET-TERMO]

### N24 · `reaksjonsfart-kalkstein` · Reaksjonsfart: kalkstein og saltsyre
**Nivå** naturfag · **Tema** Reaksjonsfart og katalyse · **Mål** KM13861, KM13854, KM6230 · **Tid** 45 min · **Vanskegrad** 2
**Hensikt.** Undersøke hvordan konsentrasjon og overflate påvirker farten.
**Utstyr.** `vekt`; `erlenmeyerkolbe` 250 ×3; `malesylinder` 50; `stoppeklokke`; `urglass`; `bomullsdott` ×3; `spatel`; `reagensflaske` ×2
**Kjemikalier.**
- forsøk 1: `CaCO3` biter 10,0 g + `HCl` 2,0 M, 40 mL
- forsøk 2: `CaCO3` biter 10,0 g + `HCl` 1,0 M, 40 mL
- forsøk 3: `CaCO3` pulver 10,0 g + `HCl` 2,0 M, 40 mL
**Framgangsmåte → observasjon.**
1. Sett kolben med 40 mL syre og en løs bomullsdott i halsen på vekta, og nullstill. Ta ut dotten, hell i marmorbitene, sett dotten tilbake og start klokka. → Jevn brusing; vekta synker.
2. Les av masse hvert 30. s i 5–10 min (forsøk 1). → Rask nedgang først, så flater kurven ut mot **−1,5 g**.
3. Gjenta med 1,0 M syre. → Omtrent halvparten så bratt start, og flater ut ved ca. **−0,7 g**.
4. Gjenta med pulver. Tilsett litt om gangen. → Skummer voldsomt og er over på noen sekunder. Samme sluttverdi som forsøk 1.
5. Tegn massetap mot tid for alle tre i samme diagram. → Tre kurver; brattest for pulver.
**Ligninger.** `CaCO₃(s) + 2H⁺(aq) → Ca²⁺(aq) + H₂O(l) + CO₂(g)`
**Regneeksempel.** n(HCl) = 2,0 · 0,040 = 0,080 mol gir 0,040 mol CO₂ = **1,76 g**. Bare 4,0 g av de 10,0 g CaCO₃ brukes, så syra er begrensende. Med 1,0 M: 0,88 g. Ca. 0,07 g CO₂ blir værende løst, og CO₂ som ligger igjen i kolben, veier ca. 0,13 g mer enn lufta den har fortrengt. Vekta kan derfor ikke vise mer enn ca. 1,55 g og 0,7 g.
**HMS.** Vernebriller. 2 M HCl irriterer. Pulver + syre gir skum. **Avfall.** Vasken; marmor skylles og brukes igjen.
**Spørsmål.** Hvorfor er kurven brattest i starten? → Konsentrasjonen av H⁺ er høyest da, så det er flest kollisjoner per sekund. ;; Hvorfor gir pulver samme sluttverdi? → Mengden syre er den samme; bare farten er endret.
**Feilkilder.** Sprut ut av kolben. Bitene har ulik størrelse.
**Sjekk.** Δm_slutt på vekta = 1,40–1,60 / 0,59–0,71 / 1,40–1,60 g · startfart(2 M)/startfart(1 M) ≈ 2 · t½(biter 2 M) 1–4 min, t½(pulver) < 15 s.
**Kilde.** [EGEN], [CHEMGUIDE-FART] (søkesammendrag: pulver raskere, samme sluttverdi)

### N25 · `havforsuring` · Hva skjer med vannet når det tar opp CO₂?
**Nivå** naturfag · **Tema** Miljø og klima · **Mål** KM13863, KM13881, KM6236, KM6228 · **Tid** 40 min · **Vanskegrad** 1
**Hensikt.** Vise at CO₂ gjør vann surere, og at oppløst salt av karbonsyre demper endringen.
**Utstyr.** `erlenmeyerkolbe` 250; `gummipropp`; `begerglass` 100 ×2; `phmeter`; `phelektrode`; `drapeteller`; `malesylinder` 50; `vekt`; `urglass` ×2; `reagensflaske` ×3; `sproyteflaske`; `spatel`
**Kjemikalier.**
- `H2O` 50 mL (beger 1)
- `sjovann` 50 mL (beger 2; pH 8,1, alkalitet 2,3 mmol/L)
- `bromtymolblatt` 10 dråper i hvert beger
- `NaHCO3` 2 · 2,0 g og `eddik` 2 · 25 mL i kolben (CO₂-kilde)
**Framgangsmåte → observasjon.**
1. Hell vann og sjøvann i hvert sitt beger, tilsett BTB og mål pH. → Destillert vann: gult, pH ca. 5,8. Sjøvann: blå, pH ca. 8,1.
2. Bland natron og eddik i kolben og led gassen gjennom beger 1 i 1 min. Ta slangen opp før du måler pH. → Fortsatt gult; pH ned mot **4,1**.
3. Led like mye gass gjennom beger 2. → Blå → grønn → gul; pH stopper på ca. **5,3** etter ett minutt (5,0 når vannet er mettet).
4. La begge begrene stå åpne i et kvarter. → pH stiger langsomt igjen fordi CO₂ går ut.
**Ligninger.** `CO₂(aq) + H₂O(l) ⇌ HCO₃⁻(aq) + H⁺(aq)` ; `CO₂(aq) + CO₃²⁻(aq) + H₂O(l) ⇌ 2HCO₃⁻(aq)`
**Regneeksempel.** Havets pH har falt fra 8,2 til 8,1 siden førindustriell tid. Endring i [H⁺]: 10^(−8,1)/10^(−8,2) = 1,26, altså **26 % mer H⁺**.
**HMS.** Vernebriller. **Avfall.** Vasken.
**Spørsmål.** Hvorfor endrer sjøvannet seg mindre? → Hydrogenkarbonat og karbonat virker som buffer. ;; Hvorfor er dette et problem for skjell og koraller? → Karbonationer brukes opp, så det blir vanskeligere å bygge CaCO₃.
**Feilkilder.** Eddikdråper i slangen senker pH mye mer enn CO₂. Pust i sugerør virker også (ca. 4 % CO₂).
**Sjekk.** rent vann ved 1 bar CO₂: pH 3,9 ± 0,1 · sjøvann (alkalitet 2,3 mM, I ≈ 0,7) ved 1 bar: pH 5,0 ± 0,15 · ved p = 0,42 mbar: 5,6 (rent vann) og 8,1–8,2 (sjøvann).
**Kilde.** [NDLA-20270] [BEREGNET-CaCO3]

## Kjemi 1

### K01 · `lage-losning-malekolbe` · Lag en løsning med kjent konsentrasjon, og fortynn den
**Nivå** kjemi1 · **Tema** Konsentrasjon · **Mål** KM6238, KM6236 · **Tid** 40 min · **Vanskegrad** 1
**Hensikt.** Lage 100,0 mL 0,100 mol/L kobbersulfat og fortynne den nøyaktig 10 ganger.
**Utstyr.** `vekt`; `urglass`; `begerglass` 100; `malekolbe` 100 ×2; `trakt`; `glasstav`; `sproyteflaske`; `pipette` 10; `propp`; `ark`
**Kjemikalier.**
- `CuSO4_5H2O` krystaller 2,50 g
- `H2O` til 100,0 mL (to ganger)
**Framgangsmåte → observasjon.**
1. Regn ut massen og vei inn 2,50 g blåstein. → Vekta viser 2,50 g.
2. Løs i ca. 50 mL vann i begerglasset. → Blå, klar løsning etter 1–2 min røring.
3. Hell over i målekolben gjennom trakt og skyll beger, stav og trakt to ganger med litt vann. → Alt blått kommer med.
4. Fyll til 1 cm under streken og drypp til menisken står på streken. Kork og vend 10 ganger. → Jevn blå farge i hele kolben.
5. Pipettér 10,00 mL over i en ny 100 mL målekolbe, fyll til merket og bland. → Tydelig lysere blå.
**Ligninger.** `CuSO₄·5H₂O(s) → Cu²⁺(aq) + SO₄²⁻(aq) + 5H₂O(l)`
**Regneeksempel.** n = 0,100 mol/L · 0,1000 L = 0,0100 mol; m = 0,0100 · 249,7 = **2,50 g** (med krystallvann!). Fortynning: c₂ = c₁V₁/V₂ = 0,100 · 10,00/100,0 = **0,0100 mol/L**.
**HMS.** Vernebriller. Kobbersulfat gir alvorlig øyeirritasjon og er meget giftig i vann. **Avfall.** Spar løsningen til K19, ellers tungmetallioneavfall.
**Spørsmål.** Hvorfor fylles ikke 100 mL vann rett på? → Volumet skal være 100,0 mL *løsning*, ikke løsemiddel. ;; Hva skjer med c hvis du brukte vannfritt salt, men samme masse? → 2,50 g/159,6 = 15,7 mmol, altså 0,157 mol/L.
**Feilkilder.** Fylt over streken, ikke skylt trakten, løsningen varm da kolben ble fylt.
**Sjekk.** c(aq:Cu+2 total) = 0,1001 M og 0,01001 M ± 0,5 % · absorbansforhold 10,0.
**Kilde.** [UDIR-K1] (målet), [EGEN]

### K02 · `titrering-sterk-syre` · Titrering av saltsyre med natriumhydroksid
**Nivå** kjemi1 · **Tema** Syrer og baser · **Mål** KM6238, KM6233, KM6228 · **Tid** 60 min · **Vanskegrad** 2
**Hensikt.** Bestemme konsentrasjonen i en saltsyre av ukjent styrke.
**Utstyr.** `byrette`; `stativ`; `byretteklemme`; `erlenmeyerkolbe` 250; `pipette` 10; `begerglass` 100 ×2 og 250 (avfall); `trakt` uten papir; `reagensflaske` ×2; `sproyteflaske`; `ark` (hvitt, under kolben)
**Kjemikalier.**
- `HCl` «ca. 0,1 M» (fasit 0,0985 M), 20,00 mL per titrering, 60 mL i alt
- `NaOH` 0,1000 M, 70 mL: 8 mL til skylling, resten i byretta
- `bromtymolblatt` 3 dråper (alternativt `fenolftalein`)
- `H2O` 30 mL per titrering
**Framgangsmåte → observasjon.**
1. Skyll byretta med 8 mL lut, og tapp ut i avfallsglasset. Fyll den gjennom trakta til litt over null, ta bort trakta, og tapp ned til like under null. → Luftboblen i tuppen følger med ut. Les av startvolumet på 0,05 mL nær, med øyet i høyde med menisken.
2. Skyll pipetta med litt syre. Pipettér 20,00 mL (2 × 10 mL) i kolben, og tilsett ca. 30 mL vann og 3 dråper BTB. → Gul løsning.
3. Sett kolben på det hvite arket under byretta. Tilsett ca. 17 mL raskt mens du svinger kolben, så dråpevis og til slutt i halve dråper. → Blå skyer som forsvinner stadig langsommere.
4. Stopp når hele løsningen er grønn og holder seg grønn når du svinger. Én dråpe til gjør den blå. Les av. → Forbruk **19,70 mL**.
5. Gjør en parallell. Lut til to titreringer får plass i byretta; trengs en tredje, må den fylles. → To målinger skal stemme innen 0,10 mL.
**Ligninger.** `H₃O⁺(aq) + OH⁻(aq) → 2H₂O(l)`
**Regneeksempel.** n(NaOH) = 0,1000 · 0,01970 = 1,970 mmol = n(HCl). c(HCl) = 1,970 mmol/20,00 mL = **0,0985 mol/L**. Usikkerhet ±0,05 mL på 19,70 mL gir ±0,3 %.
**HMS.** Vernebriller. 0,1 M løsninger regnes ikke som etsende, men svir i øynene. Fyll byretta under øyehøyde, og bruk pipettefyller. **Avfall.** Vasken; tøm og skyll byretta.
**Spørsmål.** Spiller det noen rolle hvor mye vann du tilsetter i kolben? → Nei, stoffmengden syre er den samme. ;; Hvorfor passer både BTB og fenolftalein? → pH går fra 4 til 10 på 0,1 mL. ;; Hva er titrert og hva er titrator? → Saltsyra titreres; NaOH i byretta er titreringsløsningen.
**Feilkilder.** NaOH tar opp CO₂. En grønn løsning som får stå, gulner av CO₂ fra lufta; det første omslaget teller. Luftboble i tuppen. Byretta vått skylt med vann i stedet for lut.
**Sjekk.** pH etter V: 0 → 1,0; 10 → 1,5; 19,0 → 2,7; 19,65 → 3,9; 19,70 → 7,0; 19,75 → 10,1; 21 → 11,5 (uten fortynningsvann, ideell modell; Davies ±0,1) · BTB skal stå **grønt** (kulør 95–170°) i hele omslaget fra pH 6,0 til 7,6, ikke hoppe fra gult til blått.
**Kilde.** [NATURFAG-655626], [BEREGNET-PH]

### K03 · `eddiksyre-i-eddik` · Hvor mye eddiksyre er det i eddik?
**Nivå** kjemi1 · **Tema** Syrer og baser · **Mål** KM6238, KM6236, KM6233, KM6228 · **Tid** 60 min · **Vanskegrad** 2
**Hensikt.** Kontrollere varedeklarasjonen på 7 % eddik ved titrering.
**Utstyr.** `byrette`; `stativ`; `byretteklemme`; `malekolbe` 100; `pipette` 10; `erlenmeyerkolbe` 250; `trakt`; `begerglass` 100; `sproyteflaske`; `propp`; `reagensflaske` ×2; `ark`
**Kjemikalier.**
- `eddik` 7 %, 10,00 mL
- `NaOH` 0,100 M, ca. 50 mL
- `fenolftalein` 2–3 dråper
- `H2O` til fortynning
**Framgangsmåte → observasjon.**
1. Pipettér 10,00 mL eddik i en 100 mL målekolbe og fyll til merket. → Tifortynnet, fargeløs, pH ca. 2,9.
2. Overfør 2 × 10,00 mL av den fortynnede eddiken til kolben, tilsett ca. 30 mL vann og 3 dråper fenolftalein. → Fargeløs.
3. Titrer med 0,100 M NaOH til den første svake rosafargen som holder seg i 30 s. → Omslag ved ca. **23,5 mL**.
4. Gjenta til to paralleller stemmer innen 0,1 mL.
**Ligninger.** `CH₃COOH(aq) + OH⁻(aq) → CH₃COO⁻(aq) + H₂O(l)`
**Regneeksempel.** n(NaOH) = 0,100 · 0,02348 = 2,348 mmol i 20,00 mL ⇒ 0,1174 mol/L fortynnet ⇒ **1,17 mol/L** i eddiken. Massekonsentrasjon 1,174 · 60,05 = 70,5 g/L; med tetthet 1,007 g/mL gir det **7,0 masse-%**.
**HMS.** Vernebriller. **Avfall.** Vasken.
**Spørsmål.** Hvorfor fortynner vi eddiken først? → 20 mL ufortynnet eddik ville krevd 235 mL lut. ;; Hvorfor ikke metyloransje? → Omslaget 3,1–4,4 kommer lenge før ekvivalenspunktet, der pH er 8,7. ;; Er 7 % mat- eller rengjøringseddik? → Mateddik; 35 % må fortynnes.
**Feilkilder.** Overtitrering (kraftig rosa). Fargen blekner når CO₂ fra lufta tas opp. Brun eddik skjuler omslaget; bruk klar.
**Sjekk.** V_ekv = 23,48 ± 0,1 mL · pH(0) = 2,85 · pH(11,74) = 4,76 (Davies 4,68) · pH(ekv) = 8,7.
**Kilde.** [DK-EDDIK], [NATURFAG-655626], [BEREGNET-PH]

### K04 · `titrerkurve-svak-syre` · Titrerkurve for en svak og en sterk syre
**Nivå** kjemi1 · **Tema** Syrer og baser · **Mål** KM6237, KM6233, KM6228, KM6213 · **Tid** 70 min · **Vanskegrad** 3
**Hensikt.** Registrere pH mot tilsatt volum, finne ekvivalenspunktet og bestemme Ka.
**Utstyr.** `byrette`; `stativ`; `byretteklemme`; `begerglass` 100 ×2; `phmeter`; `phelektrode`; `varmeplate`; `rorermagnet`; `pipette` 25; `trakt`; `reagensflaske` ×3; `sproyteflaske`
**Kjemikalier.**
- `etansyre` 0,100 M, 25,00 mL
- `HCl` 0,100 M, 25,00 mL (sammenligning)
- `NaOH` 0,100 M, 2 × 50 mL
- `fenolftalein` 2 dråper
**Framgangsmåte → observasjon.**
1. Kalibrer pH-meteret i buffer pH 4 og 7. → Viser 4,0 og 7,0.
2. 25,00 mL 0,100 M eddiksyre i begeret, rørermagnet og elektrode i. → pH **2,9**.
3. Tilsett 2,5 mL om gangen til 22,5 mL, så 0,5 mL, og 0,1 mL nær spranget. Noter pH. → Bratt i starten, så flatt parti rundt pH 4,8, sprang ved 25 mL.
4. Fortsett til 50 mL. → pH flater ut mot 12,5. Fenolftalein slår om akkurat i spranget.
5. Gjenta med 0,100 M HCl. → Starter på pH 1,0 og har et mye høyere sprang (ca. 4–10), også ved 25 mL.
**Ligninger.** `CH₃COOH(aq) + OH⁻(aq) → CH₃COO⁻(aq) + H₂O(l)` ; `CH₃COOH(aq) + H₂O(l) ⇌ CH₃COO⁻(aq) + H₃O⁺(aq)`
**Regneeksempel.** Fasittabell (eddiksyre, ideell): V = 0 → 2,88 · 5 → 4,16 · 12,5 → **4,76** · 20 → 5,36 · 24 → 6,14 · 24,9 → 7,15 · 25,0 → **8,73** · 25,1 → 10,30 · 26 → 11,29 · 30 → 11,95 · 50 → 12,52. Halvtitrerpunktet gir pKa = 4,76 og Ka = 1,7·10⁻⁵. Med aktiviteter (Davies) er verdiene ca. 0,08 lavere.
**HMS.** Vernebriller. Pass på at magneten ikke treffer glasselektroden. **Avfall.** Vasken.
**Spørsmål.** Hvorfor er pH over 7 ved ekvivalenspunktet? → Acetation er en svak base. ;; Hva er sammensetningen ved 12,5 mL? → Like mye CH₃COOH og CH₃COO⁻, altså en buffer. ;; Trenger man like mye lut til de to syrene? → Ja, stoffmengden er lik; styrken påvirker formen på kurven, ikke volumet.
**Feilkilder.** Dårlig kalibrering, for store steg nær spranget, treg elektrode.
**Sjekk.** tabellen over ± 0,1 pH.
**Kilde.** [BEREGNET-PH] [UDIR-K1]

### K05 · `sterke-og-svake-syrer` · Sterke og svake syrer og baser: pH og ledningsevne
**Nivå** kjemi1 · **Tema** Syrer og baser · **Mål** KM6237, KM6228 · **Tid** 40 min · **Vanskegrad** 2
**Hensikt.** Sammenligne sju 0,10 M løsninger og forklare forskjellene med protolysegrad.
**Utstyr.** `begerglass` 100 ×7; `phmeter`; `phelektrode`; `konduktivitetsmaler`; `reagensror` ×2; `reagensrorstativ`; `malesylinder` 10
**Kjemikalier.** (50 mL 0,10 M av hver)
- `HCl`, `etansyre`, `NH4Cl`, `NaCl`, `CH3COONa`, `NH3`, `NaOH`
- `Mg` bånd 2 × 0,10 g
**Framgangsmåte → observasjon.**
1. Mål pH i hver løsning. Skyll elektroden mellom hver. → 1,1 · 2,9 · 5,3 · 6,4 · 8,8 · 11,3 · 13,0. (Saltvannet er under 7 fordi vannet har tatt opp CO₂ fra lufta.)
2. Mål ledningsevnen. → Ved 20 °C: HCl ca. 35 mS/cm, NaOH 20, NH₄Cl 11,5, NaCl 9,5, natriumetanoat 6,5, NH₃ og eddiksyre bare 0,3–0,5. Tabellverdier gjelder 25 °C og ligger omtrent 10 % høyere.
3. Hell 5 mL HCl og 5 mL eddiksyre i to rør og slipp en magnesiumbit i hver. → HCl bruser mye kraftigere, men begge gir til slutt samme gassmengde dersom syra er i overskudd.
**Ligninger.** `HCl(aq) + H₂O(l) → H₃O⁺(aq) + Cl⁻(aq)` ; `CH₃COOH(aq) + H₂O(l) ⇌ CH₃COO⁻(aq) + H₃O⁺(aq)` ; `NH₃(aq) + H₂O(l) ⇌ NH₄⁺(aq) + OH⁻(aq)` ; `NH₄⁺(aq) + H₂O(l) ⇌ NH₃(aq) + H₃O⁺(aq)` ; `CH₃COO⁻(aq) + H₂O(l) ⇌ CH₃COOH(aq) + OH⁻(aq)`
**Regneeksempel.** Eddiksyre: [H₃O⁺] ≈ √(1,75·10⁻⁵ · 0,10) = 1,32·10⁻³ mol/L, pH = **2,88**; protolysegrad 1,3 %. NH₃: [OH⁻] = √(1,76·10⁻⁵ · 0,10) = 1,33·10⁻³, pH = 14,00 − 2,88 = **11,12**.
**HMS.** Vernebriller. **Avfall.** Vasken.
**Spørsmål.** Er en svak syre det samme som en fortynnet syre? → Nei. Svak betyr at få molekyler protolyserer; fortynnet betyr få molekyler per liter. ;; Hvorfor leder saltsyre bedre enn NaCl? → H₃O⁺ har svært høy ionemobilitet.
**Feilkilder.** CO₂ i NaCl-løsningen gir pH 5,6–6. Rester på elektroden.
**Sjekk.** pH ± 0,3 · ledningsevne ved 20 °C: 35 / 0,47 / 11,5 / 9,5 / 6,5 / 0,32 / 20 mS/cm ± 10 %, altså ca. 10 % under tabellverdiene 39,1 / 0,52 / 12,9 / 10,7 / 7,3 / 0,36 / 22 ved 25 °C.
**Kilde.** [BEREGNET-PH]; ledningsevne fra λ° i [KOMPONENTER-TS]

### K06 · `noytralisasjonsentalpi` · Nøytralisasjonsentalpi
**Nivå** kjemi1 · **Tema** Energi og entalpi · **Mål** KM6238, KM6229 · **Tid** 45 min · **Vanskegrad** 2
**Hensikt.** Måle ΔH for reaksjonen mellom en sterk syre og en sterk base.
**Utstyr.** `kalorimeter`; `temperatursensor`; `malesylinder` 50 ×2; `begerglass` 100 ×2; `stoppeklokke`; `glasstav`; `reagensflaske` ×3
**Kjemikalier.**
- `HCl` 1,00 M, 50,0 mL
- `NaOH` 1,00 M, 50,0 mL
- `etansyre` 1,00 M, 50,0 mL (utvidelse)
**Framgangsmåte → observasjon.**
1. Hell 50,0 mL saltsyre i isoporkoppen. La luten få samme temperatur. Noter temperaturen hvert 30. s i 2 min. → Stabil, f.eks. 20,0 °C.
2. Hell all luten i på én gang, sett på lokket og rør. Noter temperaturen hvert 15. s. → Stiger til ca. **26,5 °C** på 10–20 s.
3. Følg temperaturen i 5 min og ekstrapoler avkjølingskurven tilbake til blandingsøyeblikket. → Synker ca. 0,1 grad per minutt.
4. Gjenta med 1,00 M eddiksyre. → Nesten like stor økning, ca. 6,6 grader.
**Ligninger.** `H₃O⁺(aq) + OH⁻(aq) → 2H₂O(l)` ; `CH₃COOH(aq) + OH⁻(aq) → CH₃COO⁻(aq) + H₂O(l)`
**Regneeksempel.** ΔT = 6,6 K, m = 100 g, c = 4,18 J/(g·K): q = 2,76 kJ. n = 0,0500 mol. ΔH = −2,76/0,0500 = **−55 kJ/mol** (tabell −55,8 kJ/mol ved 25 °C).
**HMS.** Vernebriller. 1 M NaOH er etsende. **Avfall.** Vasken.
**Spørsmål.** Hvorfor blir ΔH omtrent lik for HCl og HNO₃? → Nettoreaksjonen er den samme; Na⁺, Cl⁻ og NO₃⁻ er tilskuere. ;; Hva skjer med ΔT hvis du dobler begge volumene? → Den er uendret: dobbelt så mye varme fordeles på dobbelt så mye vann.
**Feilkilder.** Varmetap, koppens varmekapasitet, 4,18 J/(g·K) er litt for høyt for 0,5 M NaCl (ca. 4,0), ulik starttemperatur.
**Sjekk.** ΔT = 6,6 ± 0,3 K uten varmetap · ΔH fra Hf-data −55,8 kJ/mol.
**Kilde.** [EGEN], [BEREGNET-TERMO]

### K07 · `hess-kobbersulfat` · Hess’ lov: hydratisering av kobbersulfat
**Nivå** kjemi1 · **Tema** Energi og entalpi · **Mål** KM6238, KM6229 · **Tid** 60 min · **Vanskegrad** 3
**Hensikt.** Finne en entalpiendring som ikke kan måles direkte, ved å gå en omvei.
**Utstyr.** `kalorimeter`; `temperatursensor`; `vekt`; `urglass` ×2; `malesylinder` 50; `glasstav`; `stoppeklokke`; `sproyteflaske`
**Kjemikalier.**
- `CuSO4` pulver (vannfritt) 3,99 g (0,0250 mol) i `H2O` 50,0 mL
- `CuSO4_5H2O` pulver 6,24 g (0,0250 mol) i `H2O` 47,8 mL
**Framgangsmåte → observasjon.**
1. 50,0 mL vann i kalorimeteret. Noter temperaturen i 2 min. → Stabil.
2. Tilsett 3,99 g hvitt kobbersulfat og rør. → Blir blått; temperaturen stiger **7,7 grader** (fasit fra Hf-data: 8,5).
3. Skyll. Mål 47,8 mL vann (krystallvannet bidrar med 2,2 mL). Tilsett 6,24 g finknust blåstein og rør til alt er løst. → Temperaturen synker **1,3 grader**. Bruk 0,01 °C oppløsning.
4. Regn ut ΔH₁ og ΔH₂, og bruk Hess' lov.
**Ligninger.** `CuSO₄(s) → Cu²⁺(aq) + SO₄²⁻(aq)` ; `CuSO₄·5H₂O(s) → Cu²⁺(aq) + SO₄²⁻(aq) + 5H₂O(l)` ; `CuSO₄(s) + 5H₂O(l) → CuSO₄·5H₂O(s)`
**Regneeksempel.** ΔH₁ = −(54,0 g · 3,95 J/(g·K) · 7,7 K)/0,0250 mol = −66 kJ/mol. ΔH₂ = +(54,0 · 3,95 · 1,3)/0,0250 = +11 kJ/mol. ΔH = ΔH₁ − ΔH₂ = −66 − 11 = **−77 kJ/mol**. Tabellverdiene for oppløsningsentalpiene er −73 og +11,7 kJ/mol; summen, som er det forsøket måler, treffer innenfor noen få kJ/mol.
**HMS.** Vernebriller. **Avfall.** Tungmetallioneavfall.
**Spørsmål.** Hvorfor kan ikke hydratiseringen måles direkte? → Det er umulig å få akkurat 5 H₂O til å reagere jevnt med et fast pulver. ;; Hvor er feilen størst? → I ΔH₂, fordi ΔT er så liten: ±0,1 K gir ±14 %.
**Feilkilder.** Det vannfrie saltet har alt tatt opp fukt (blått skjær). Langsom oppløsning gir varmetap.
**Sjekk.** ΔT₁ = +7,7 ± 0,8 K · ΔT₂ = −1,3 ± 0,4 K · ΔH = −77 ± 6 kJ/mol (Hf-data gir −79).
**Kilde.** [EGEN], [BEREGNET-TERMO]

### K08 · `forbrenningsentalpi-alkoholer` · Forbrenningsentalpi for alkoholer
**Nivå** kjemi1 · **Tema** Energi og entalpi · **Mål** KM6238, KM6237, KM6229 · **Tid** 70 min · **Vanskegrad** 2
**Hensikt.** Måle varmen fra forbrenning av tre alkoholer og sammenligne med tabellverdier.
**Utstyr.** `alkoholbrenner` ×3; `stativ`; `klemme`; `begerglass` 400; `temperatursensor`; `vekt`; `lighter`; `malesylinder` 250; `glasstav`
**Kjemikalier.**
- `metanol` ca. 20 mL i brenner 1
- `etanol` ca. 20 mL i brenner 2
- `propan-1-ol` ca. 20 mL i brenner 3
- `H2O` 200 mL per forsøk
**Framgangsmåte → observasjon.**
1. 200 mL vann i begeret, 3–5 cm over veken. Noter temperaturen. → F.eks. 20,0 °C.
2. Vei brenneren med lokk. Tenn, og varm vannet nøyaktig 30 grader under røring. → Metanol: nesten usynlig blå flamme. Propan-1-ol: gulere flamme og litt sot.
3. Slokk med lokket og vei straks. → Brukt masse (50 % virkningsgrad): metanol **2,2 g**, etanol **1,7 g**, propan-1-ol **1,5 g**.
4. Regn ut kJ per gram og kJ per mol.
**Ligninger.** `2CH₃OH(l) + 3O₂(g) → 2CO₂(g) + 4H₂O(l)` ; `C₂H₅OH(l) + 3O₂(g) → 2CO₂(g) + 3H₂O(l)` ; `2C₃H₇OH(l) + 9O₂(g) → 6CO₂(g) + 8H₂O(l)`
**Regneeksempel.** Etanol: q = 200 · 4,18 · 30 = 25,1 kJ. n = 1,69/46,07 = 0,0367 mol. ΔH = −25,1/0,0367 = **−684 kJ/mol**, mot tabellverdien −1367 kJ/mol. Virkningsgrad 50 %. Tabell: metanol −726, propan-1-ol −2021 kJ/mol; hver CH₂-gruppe gir ca. 650 kJ/mol mer.
**HMS.** Vernebriller. Alkoholene er meget brannfarlige; metanol er giftig ved innånding og hudkontakt. Fyll aldri en varm brenner. **Avfall.** Organisk halogenfritt.
**Spørsmål.** Hvorfor blir svaret så lavt? → Varme går til luft og glass, og forbrenningen er ufullstendig. ;; Hvorfor øker ΔH med kjedelengden? → Flere C–H- og C–C-bindinger brytes og flere C=O- og O–H-bindinger dannes.
**Feilkilder.** Varmetap (dominerende), fordamping av alkohol, sot.
**Sjekk.** Hf-basert: −726 / −1367 / −2021 kJ/mol ± 0,5 % · netto virkningsgrad i modellen 35–60 %.
**Kilde.** [RSC-ALKOHOL] og [OPENLEARN] (søkesammendrag: metode, typisk resultat ca. 700 kJ/mol), [CHEMICALS]

### K09 · `reaksjonsfart-tiosulfat` · Konsentrasjon og reaksjonsfart: tiosulfat og syre
**Nivå** kjemi1 · **Tema** Reaksjonsfart og katalyse · **Mål** KM6238, KM6237, KM6230 · **Tid** 60 min · **Vanskegrad** 2
**Avgrensning.** Forsøket handler bare om konsentrasjonen. Temperaturen undersøkes i K25 `temperatur-reaksjonsfart` (docs/FORSOK-NYE-KJEMI1.md).
**Hensikt.** Undersøke hvordan konsentrasjonen av tiosulfat påvirker tiden til et kryss forsvinner, og bruke resultatet til å forutsi en ny måling.
**Utstyr.** `erlenmeyerkolbe` 100 ×5; `malesylinder` 50 ×2, 10; `stoppeklokke`; `temperatursensor`; `begerglass` 600 (avfall); `reagensflaske` ×2; `sproyteflaske`; `ark`
**Kjemikalier.**
- `Na2S2O3_5H2O` 0,20 M (50 g/L), 50 / 40 / 30 / 20 / 10 mL, og 25 mL til den siste målingen
- `H2O` 0 / 10 / 20 / 30 / 40 mL, og 25 mL
- `HCl` 2,0 M, 5,0 mL per forsøk
- `Na2CO3` 0,5 M, 150 mL i avfallsglasset
**Framgangsmåte → observasjon.**
1. Lag fem løsninger på 50 mL. Mål temperaturen i kolbe 1 og 5. → Fargeløse, klare og like varme.
2. Sett kolbe 1 på et kryss på hvitt papir. Tilsett 5,0 mL 2 M HCl, start klokka og sving kolben. Se rett ned. → Klar i noen sekunder, så gulhvit blakking. Krysset borte etter ca. **30 s** (20 °C).
3. Tøm kolben i natriumkarbonatløsningen med en gang. → Svovelet blir med, og lukta av SO₂ blir borte. Karbonatet er i overskudd og tar opp H⁺ som HCO₃⁻, så det bruser lite.
4. Gjenta med de fortynnede løsningene. → Ca. 35, 44–50, 64–75 og 126–150 s.
5. Regn ut hvor lang tid 25 mL tiosulfat og 25 mL vann skal ta. Mål. → Omtrent dobbelt så lang tid som 50 mL.
6. Plott 1/t mot konsentrasjon. → Rett linje gjennom origo.
**Ligninger.** `S₂O₃²⁻(aq) + 2H⁺(aq) → S(s) + SO₂(aq) + H₂O(l)` ; `CO₃²⁻(aq) + H⁺(aq) → HCO₃⁻(aq)`
**Måledata.** Fra simulatoren, 20 °C: 29,2 s, 34,8 s, 44,2 s, 64,1 s og 125,8 s for 50, 40, 30, 20 og 10 mL, og 52,3 s for 25 mL.
**Regneeksempel.** Startkonsentrasjon med 50 mL: 0,20 · 50/55 = 0,18 mol/L; med 25 mL er den 0,091 mol/L, og tiden skal bli dobbelt så lang: 2 · 29 = 58 s. Målt 52 s er 10 % kortere.
**HMS.** Vernebriller, avtrekk eller god ventilasjon: SO₂ er giftig og kan utløse astma. Tøm kolbene straks i natriumkarbonatløsning. **Avfall.** Vasken etter nøytralisering. Svovelet går i restavfallet.
**Spørsmål.** Hvorfor holder vi totalvolumet konstant? → Ellers endres syrekonsentrasjonen og lagtykkelsen du ser gjennom. ;; Hvorfor måler vi temperaturen når vi undersøker konsentrasjon? → Én grad gir ca. 8 % utslag i farten, så alle kolbene må være like varme.
**Feilkilder.** Når «forsvinner» krysset? Samme person må lese av. Svovelbelegg fra forrige forsøk. Ulik temperatur i kolbene.
**Sjekk.** t(50 mL) = 30 ± 10 s · t ∝ 1/[S₂O₃²⁻] innen 15 % · t(25 mL)/t(50 mL) = 2 ± 15 % · temperaturen lik innen 0,5 °C. Tidene er modellverdier (se Kilde).
**Kilde.** [RSC-TIO] (søkesammendrag: volumer og stamløsning). Tidene er en **modell** (t ∝ 1/c, ankret til 30 s ved 20 °C), ikke måledata; ingen måleserie for akkurat dette oppsettet ble funnet

### K10 · `reaksjonsfart-katalysator` · Katalysatorer for spalting av hydrogenperoksid
**Nivå** kjemi1 · **Tema** Reaksjonsfart og katalyse · **Mål** KM6238, KM6230, KM6216 · **Tid** 60 min · **Vanskegrad** 2
**Hensikt.** Sammenligne uorganiske katalysatorer med enzymet katalase ved å måle gassvolum mot tid.
**Utstyr.** `erlenmeyerkolbe` 100; `gummipropp`; `gassproyte`; `stativ`; `klemme`; `stoppeklokke`; `malesylinder` 50; `vekt`; `urglass` ×2; `begerglass` ×3; `glasstav`; `varmeplate`; `trakt`; `reagensflaske` ×3
**Kjemikalier.** (50 mL 0,15 M `H2O2` per forsøk)
- a) uten katalysator
- b) `MnO2` pulver 0,10 g
- c) `KI` 0,10 M, 5 mL
- d) `FeCl3_6H2O` 0,10 M, 5 mL
- e) `katalase` (0,5 g tørrgjær i 5 mL vann)
- f) `SiO2` pulver 0,10 g (kontroll)
**Framgangsmåte → observasjon.**
1. 50 mL 0,15 M H₂O₂ i kolben. Koble til gassprøyta og nullstill. → Ingen gass på 5 min (a). Proppen skyver omtrent 3 mL luft inn i sprøyta når den settes i; det kommer i tillegg til gassen i alle målingene.
2. Tilsett MnO₂, sett i proppen og start klokka. Les av hvert 10. s. → Bruser straks; 90 mL på 1–2 min (typisk).
3. Gjenta med de andre. → KI: jevn, langsommere og gul løsning, 4 mL etter 1 min og 7 mL etter 5 min. FeCl₃: brunere løsning, så stadig raskere, 11,5 mL etter 4 min. Gjær: svært rask, med skum, 78 mL på 1 min. Sand: ingenting.
4. Kok litt gjærløsning, avkjøl og prøv igjen. → Nesten ingen reaksjon.
5. Filtrer og vei brunsteinen. → 0,10 g, uendret.
**Ligninger.** `2H₂O₂(aq) → 2H₂O(l) + O₂(g)`
**Regneeksempel.** n(H₂O₂) = 0,15 · 0,050 = 7,5 mmol gir 3,75 mmol O₂ = **92 mL**, som akkurat får plass i en 100 mL gassprøyte.
**HMS.** Vernebriller. Ikke bruk tett propp uten sprøyte. **Avfall.** Mn- og Fe-rester filtreres/samles; resten i vasken.
**Spørsmål.** Hvorfor er sluttvolumet likt med alle katalysatorene? → Katalysatoren endrer farten, ikke stoffmengden eller likevekten. ;; Hvorfor virker ikke kokt gjær? → Enzymet er denaturert. ;; Ea uten katalysator er ca. 75 kJ/mol, med I⁻ ca. 56. Hva betyr det? → En større andel kollisjoner fører fram.
**Feilkilder.** Gass lekker før proppen er i. Stempelet henger. Varmeutvikling.
**Sjekk.** V_maks = 92 ± 4 mL · rekkefølge e ≳ b > c > a, f · KI-fart: v = 0,0115 · [I⁻][H₂O₂] mol/(L·s) ved 25 °C.
**Kilde.** [NDLA-21991], [KIN-H2O2], [EGEN]

### K11 · `likevekt-jerntiocyanat` · Kjemisk likevekt: jern(III) og tiocyanat
**Nivå** kjemi1 · **Tema** Likevekt · **Mål** KM6237, KM6230, KM6239 · **Tid** 40 min · **Vanskegrad** 2
**Hensikt.** Forskyve en likevekt og bruke fargen til å se hvilken vei den går.
**Utstyr.** `begerglass` 100; `reagensrorstativ`; `reagensror` ×6; `malesylinder` 50, 10; `drapeteller`; `begerglass` 250; `glasskar`; `varmeplate`; `glasstav`; `termometer`; `sproyteflaske`
**Kjemikalier.**
- `FeCl3_6H2O` 0,10 M, 1,0 mL (stamblanding) og 0,5 mL (rør 2)
- `KSCN` 0,10 M, 1,0 mL (stamblanding) og 0,5 mL (rør 3)
- `H2O` til 50 mL, og 0,5 mL i rør 1
- `NaOH` 1,0 M, 0,5 mL (rør 4)
**Framgangsmåte → observasjon.**
1. Bland 1,0 mL FeCl₃ og 1,0 mL KSCN i begeret og fyll opp til 50 mL med vann. → Blodrødt konsentrat som blir klart oransjerødt når det fortynnes.
2. Fordel 5 mL i hvert av rør 0–5. Rør 0 er referanse. → Lik farge i alle.
3. Rør 1: 0,5 mL vann. → Litt lysere.
4. Rør 2: 0,5 mL 0,10 M FeCl₃. → **Mye mørkere rød.**
5. Rør 3: 0,5 mL 0,10 M KSCN. → **Mørkere rød.**
6. Rør 4: 0,5 mL 1,0 M NaOH. → Rødfargen forsvinner, rustbrunt bunnfall.
7. Rør 5: varm i vannbad (60 °C), sett så i isvann. → Litt lysere når det er varmt, litt mørkere når det er kaldt.
**Ligninger.** `Fe³⁺(aq) + SCN⁻(aq) ⇌ FeSCN²⁺(aq)` ; `Fe³⁺(aq) + 3OH⁻(aq) → Fe(OH)₃(s)`
**Regneeksempel.** Stamblandingen har [Fe³⁺]₀ = [SCN⁻]₀ = 2,0 mM. Med Kc = 138: x/(2,0 − x)² · 10³ = 138 gir x = **0,37 mM** FeSCN²⁺ (18 % omdannet; beregning med aktiviteter gir 0,35 mM). Tilsatt FeCl₃ (rør 2) gir ca. 1,1 mM, altså tre ganger så mye.
**HMS.** Vernebriller. Bland aldri tiocyanat med sterk syre og varme (HCN). FeCl₃ er etsende og gir flekker. **Avfall.** Vasken (små mengder), bunnfall i restavfall.
**Spørsmål.** Hvilket prinsipp bruker du i rør 2 og 3? → Le Châteliers prinsipp: likevekten går mot høyre og bruker opp noe av det tilsatte. ;; Endres K i rør 2? → Nei, bare temperatur endrer K. ;; Er reaksjonen mot høyre eksoterm eller endoterm? → Svakt eksoterm, siden fargen blekner i varme.
**Feilkilder.** Tilsetting fortynner også; derfor rør 1. Fe³⁺ hydrolyserer og gir gulfarge.
**Sjekk.** aq:FeSCN+2: rør 0 = 0,35 ± 0,05 mM · rør 1 ≈ 0,29 · rør 2 ≈ 1,1 · rør 3 ≈ 0,88 mM · rør 4 ≈ 0.
**Kilde.** [RSC-FESCN] og [HARVARD-FESCN] (søkesammendrag), [BEREGNET-LIKEVEKT]

### K12 · `likevekt-kobolt` · Kjemisk likevekt: rosa og blå kobolt
**Nivå** kjemi1 · **Tema** Likevekt · **Mål** KM6237, KM6230, KM6239 · **Tid** 30 min · **Vanskegrad** 2 · **Merke** bare i simulatoren
**Hensikt.** Vise temperaturens virkning på en endoterm likevekt.
**Utstyr.** `begerglass` 100; `reagensrorstativ`; `reagensror` ×4; `malesylinder` 25; `glasskar`; `begerglass` 250; `varmeplate`; `drapeteller`; `glasstav`; `termometer`; `vekt`; `reagensflaske`; `sproyteflaske`
**Kjemikalier.**
- `CoCl2_6H2O` 1,0 g i `H2O` 10 mL (0,42 M)
- `HCl` konsentrert (12 M), 15 mL
- `H2O` 3 mL (rør 3)
**Framgangsmåte → observasjon.**
1. Løs koboltsaltet i 10 mL vann. → Rosa løsning.
2. Tilsett 15 mL konsentrert saltsyre **i avtrekk**, litt om gangen, til fargen er fiolett. → Rosa → fiolett → blå.
3. Fordel i tre rør. Rør 1 i vannbad (80 °C). → **Blå.**
4. Rør 2 i isbad. → **Rosa.** Bytt om rørene: fargene bytter også.
5. Rør 3: tilsett 3 mL vann. → Rosa.
**Ligninger.** `Co(H₂O)₆²⁺(aq) + 4Cl⁻(aq) ⇌ CoCl₄²⁻(aq) + 6H₂O(l)`
**Regneeksempel.** Blandingen inneholder 4,2 mmol Co²⁺ og 188 mmol Cl⁻ i ca. 25 mL: [Co²⁺]₀ = 0,17 M og [Cl⁻] ≈ **7,5 M**. Kloridet er i stort overskudd, så det er [Cl⁻]⁴ og temperaturen som bestemmer fargen.
**HMS.** Koboltsalter er klassifisert som kreftfremkallende, mutagene og reproduksjonsskadelige. **Bruk simulatoren, film eller en forseglet ampulle i klasserommet.** Konsentrert HCl er etsende og gir damp. **Avfall.** Tungmetallioneavfall.
**Spørsmål.** Hvilken vei er endoterm? → Mot blått; oppvarming favoriserer den endoterme retningen. ;; Hvorfor gjør vann løsningen rosa? → Kloridkonsentrasjonen faller, og vann er et reaksjonsprodukt på høyre side.
**Feilkilder.** For mye syre gir blått uansett temperatur.
**Sjekk.** kulør ved 20 °C 260–320° · 80 °C 210–248° · 0 °C 318–352° · ΔH = +50 ± 10 kJ/mol. Motoren gir 246° i det varme røret ved 76 °C, altså i den fiolette enden av blått, men innenfor kravet.
**Kilde.** [TEMPLE-KOBOLT]; [RSC-KOBOLT] (søkesammendrag)

### K13 · `likevekt-kromat-dikromat` · Kjemisk likevekt: kromat og dikromat
**Nivå** kjemi1 · **Tema** Likevekt · **Mål** KM6237, KM6230, KM6239 · **Tid** 20 min · **Vanskegrad** 1 · **Merke** bare i simulatoren
**Hensikt.** Forskyve en likevekt med syre og base, fram og tilbake.
**Utstyr.** `reagensrorstativ`; `reagensror` ×2; `drapeteller`; `phpapir`; `malesylinder` 10; `reagensflaske`
**Kjemikalier.**
- `K2CrO4` 0,10 M, 5,0 mL i hvert rør
- `H2SO4` 1,0 M, 0,50 mL
- `NaOH` 2,0 M, 0,50 mL
- `BaCl2_2H2O` 0,10 M, 3 dråper (utvidelse)
**Framgangsmåte → observasjon.**
1. 5,0 mL kromatløsning i begge rør. Rør 2 er referanse. → Klart gul, pH ca. 9.
2. Drypp svovelsyre i rør 1. → Etter 0,1 mL (pH 6,7) gyllent, etter 0,25 mL **oransje**.
3. Drypp NaOH i rør 1 til fargen snur. → **Gul** igjen.
4. Gjenta så ofte du vil. → Reaksjonen er fullt reversibel.
5. Utvidelse: 3 dråper bariumklorid i rør 2. → Gult bunnfall av BaCrO₄.
**Ligninger.** `2CrO₄²⁻(aq) + 2H⁺(aq) ⇌ Cr₂O₇²⁻(aq) + H₂O(l)` ; `Ba²⁺(aq) + CrO₄²⁻(aq) → BaCrO₄(s)`
**Regneeksempel.** 5,0 mL · 0,10 M = 0,50 mmol CrO₄²⁻ krever 0,50 mmol H⁺, altså **0,25 mL** 1,0 M H₂SO₄ for full omdanning. Beregnet: etter 0,25 mL er pH 4,1 og 75 % av kromet i Cr₂O₇²⁻ (resten er HCrO₄⁻).
**HMS.** Krom(VI) er kreftfremkallende og sterkt giftig. Kromater og dikromater står på REACH-lista over stoffer som krever godkjenning, og **brukes ikke lenger i norsk skole**. Gjør forsøket bare i simulatoren. **Avfall.** (Reelt: reduseres til Cr³⁺ og leveres som farlig avfall.)
**Spørsmål.** Er dette en redoksreaksjon? → Nei, krom har oksidasjonstall +VI på begge sider. ;; Hva skjer hvis Ba²⁺ tilsettes den oransje løsningen? → BaCrO₄ felles likevel, og likevekten trekkes mot kromat.
**Feilkilder.** For mye syre fortynner fargen.
**Sjekk.** 0,10 mL syre: pH 6,7, 26 % som dikromat · 0,25 mL: pH 4,1, 75 % · tilbake til > 99 % CrO₄²⁻ etter NaOH.
**Kilde.** [UIO-KROMFRI] (forbudet), [BEREGNET-LIKEVEKT]

### K14 · `loselighet-kaliumnitrat` · Løselighet og temperatur: kaliumnitrat
**Nivå** kjemi1 · **Tema** Løselighet · **Mål** KM6238, KM6227 · **Tid** 60 min · **Vanskegrad** 2
**Hensikt.** Tegne løselighetskurven for KNO₃ og bruke den til omkrystallisering.
**Utstyr.** `begerglass` 400, 100; `varmeplate`; `temperatursensor`; `glasstav`; `vekt`; `malesylinder` 25, 10; `trakt`; `glasskar`; `sproyteflaske`; `erlenmeyerkolbe`
**Kjemikalier.**
- `KNO3` 20,0 g
- `H2O` 20,0 mL, deretter 4 × 5,0 mL
**Framgangsmåte → observasjon.**
1. 20,0 g KNO₃ + 20,0 mL vann i et 100 mL begerglass, varm i vannbad til alt er løst. → Klar løsning over ca. 60 °C.
2. La den avkjøles under røring. Noter temperaturen når de første krystallene kommer. → Ca. **56 °C**: glitrende nåler.
3. Tilsett 5,0 mL vann, varm opp og gjenta. → 25 mL: 47 °C · 30 mL: 41 °C · 35 mL: 36 °C · 40 mL: 32 °C.
4. Regn ut g KNO₃ per 100 g vann og tegn kurven. → Bratt stigende kurve.
5. Avkjøl løsningen med 25 mL vann til 5 °C, filtrer og vei. → Lange hvite nåler, ca. 15 g.
**Ligninger.** `KNO₃(s) ⇌ K⁺(aq) + NO₃⁻(aq)`
**Regneeksempel.** 20,0 g i 25,0 g vann = 80 g/100 g ⇒ mettet ved 47–48 °C. Ved 20 °C er løseligheten 31,6 g/100 g: 25 g vann holder 7,9 g, så **12,1 g** krystalliserer. Ved 5 °C: 15,7 g.
**HMS.** Vernebriller. KNO₃ er brannfremmende. **Avfall.** Vasken; krystallene spares.
**Spørsmål.** Er oppløsningen endoterm? → Ja (ca. +35 kJ/mol); derfor øker løseligheten med temperaturen. ;; Hvorfor er NaCl dårlig egnet til omkrystallisering? → Løseligheten er nesten den samme ved 0 og 100 °C. ;; Hva er en overmettet løsning? → En som inneholder mer løst stoff enn likevekten tillater.
**Feilkilder.** Underkjøling gir for lav temperatur; fordamping gir for høy.
**Sjekk.** krystalliseringstemperatur 55,9 / 47,5 / 41,3 / 36,3 / 32,3 °C ± 1,5 K · s:KNO3 ved 20 °C med 25 mL = 12,1 g ± 3 %.
**Kilde.** [WIKI-LOSELIGHET] (13,3 / 20,9 / 31,6 / 45,8 / 63,9 / 85,5 / 110 g per 100 g vann ved 0, 10 … 60 °C), [EGEN]

### K15 · `jod-ekstraksjon` · Ekstraksjon av jod: likt løser likt
**Nivå** kjemi1 · **Tema** Løselighet · **Mål** KM6231, KM6227 · **Tid** 30 min · **Vanskegrad** 2
**Hensikt.** Vise hvordan polaritet styrer fordelingen av et stoff mellom to væsker.
**Utstyr.** `skilletrakt`; `stativ`; `stativring`; `malesylinder` 10, 25; `begerglass` 50 ×2; `reagensror` ×2; `reagensrorstativ`; `propp` ×2; `reagensflaske` ×4
**Kjemikalier.**
- `I2` 1,0 mM i `KI` 2,5 mM (vannfase), 10 mL
- `heptan` 5,0 mL
- `KI` 0,50 M, 10 mL
- `CuSO4_5H2O` 0,10 M, 5 mL + `heptan` 5 mL (sammenligning)
**Framgangsmåte → observasjon.**
1. Hell 10 mL jodløsning i skilletrakten. → Gulbrun.
2. Tilsett 5,0 mL heptan. → To lag; heptan (0,68 g/mL) ligger øverst, fargeløst.
3. Sett i proppen, vend forsiktig 20 ganger og slipp ut trykket mellom hver gang. La lagene skille seg. → Øverste lag er **fiolett**, vannlaget nesten fargeløst.
4. Tapp av vannlaget og erstatt det med 10 mL 0,50 M KI. Rist igjen. → Heptanlaget blekner; vannlaget blir brunt.
5. Rist kobbersulfatløsning og heptan i et reagensrør. → All blåfarge blir i vannet.
**Ligninger.** `I₂(aq) ⇌ I₂(org)` ; `I₂(aq) + I⁻(aq) ⇌ I₃⁻(aq)`
**Regneeksempel.** n(I₂) = 1,0·10⁻³ · 0,010 = 10 µmol = 2,5 mg. Med fordelingskoeffisient D = 36 og litt I₃⁻ er **87 %** i heptan etter én ekstraksjon. Uten jodid ville andelen vært D·V(org)/(D·V(org)+V(aq)) = 36 · 5/(36 · 5 + 10) = 95 %.
**HMS.** Vernebriller, avtrekk. Heptan er meget brannfarlig; ingen flammer i rommet. **Avfall.** Organisk halogenfritt; vannfasen med jod reduseres med tiosulfat og helles i vasken.
**Spørsmål.** Hvorfor er jod fiolett i heptan, men brunt i vann? → I heptan er I₂-molekylene nesten upåvirket; i vann og med I⁻ dannes komplekser som absorberer annerledes. ;; Hvorfor trekker KI jodet tilbake til vannet? → Det dannes I₃⁻, et ion som er løselig i vann.
**Feilkilder.** For lite risting. Emulsjon. Jod damper av.
**Sjekk.** andel I₂ i org: 85 ± 7 % · etter 0,50 M KI: < 10 % · kulør org 270–310°, aq 30–50°.
**Kilde.** [RSC-JOD] (søkesammendrag), [BEREGNET-LIKEVEKT] (D ≈ 36 er en husket verdi; basen har kow = 40)

### K16 · `klorid-i-saltvann` · Klorid i sjøvann ved fellingstitrering
**Nivå** kjemi1 · **Tema** Analyse · **Mål** KM6238, KM6236, KM6233, KM6227 · **Tid** 70 min · **Vanskegrad** 3
**Hensikt.** Bestemme kloridinnholdet i sjøvann, både volumetrisk og gravimetrisk, uten kromat.
**Utstyr.** `byrette`; `stativ`; `byretteklemme`; `erlenmeyerkolbe` 250; `pipette` 10; `malekolbe` 100; `drapeteller`; `begerglass` 100; `phpapir`; `trakt`; `propp`; `malesylinder`; `reagensflaske`; `sproyteflaske`; `ark`
**Kjemikalier.**
- `sjovann` 5,00 mL til 100,0 mL (fortynnet 1 : 20)
- `AgNO3` 0,0500 M, ca. 30 mL
- `K2HPO4` 0,009 M, 3 mL
- `NaOH` 0,10 M, noen få dråper
- `fenolftalein` 3 dråper
**Framgangsmåte → observasjon.**
1. Pipettér 5,00 mL sjøvann i målekolben og fyll til merket. → Klar løsning.
2. 20,00 mL av den fortynnede prøven i kolben, tilsett 3 mL K₂HPO₄, 3 dråper fenolftalein og så lite NaOH at det akkurat blir rosa. → Svakt rosa (pH ca. 10).
3. Titrer med 0,0500 M AgNO₃ under kraftig omrøring. → Hvit melkeaktig AgCl; rosafargen blir.
4. Stopp når rosafargen forsvinner og bunnfallet får et svakt gulskjær. → Omslag ved ca. **11,2–11,9 mL**.
5. **Gravimetrisk variant:** ha AgNO₃-løsningen i en dråpeflaske på vekta og noter massen brukt i stedet for volumet. → Ca. 11,3 g.
6. Kjør en blindprøve med 20 mL destillert vann og trekk fra. → 0,2–0,5 mL.
**Ligninger.** `Ag⁺(aq) + Cl⁻(aq) → AgCl(s)` ; `3Ag⁺(aq) + HPO₄²⁻(aq) + OH⁻(aq) → Ag₃PO₄(s) + H₂O(l)`
**Regneeksempel.** Ekvivalenspunkt 11,19 mL: n(Cl⁻) = 0,0500 · 0,01119 = 0,560 mmol i 20,00 mL ⇒ 0,0280 M ⇒ sjøvann **0,56 mol/L = 19,8 g/L** Cl⁻ (saltholdighet 35).
**HMS.** Vernebriller og hansker: AgNO₃ gir svarte flekker og er etsende. **Avfall.** Sølvavfall samles.
**Spørsmål.** Hvorfor forsvinner rosafargen ved omslaget? → Når Cl⁻ er brukt opp, felles Ag₃PO₄, som bruker OH⁻; pH faller. ;; Hvorfor brukes ikke kromat (Mohrs metode)? → Kromat er kreftfremkallende og ute av bruk i skolen.
**Feilkilder.** Overtitrering 3–6 % uten blindprøve. For mye fosfat eller NaOH forsinker omslaget. Bromid telles som klorid.
**Sjekk.** ekvivalenspunkt 11,2 mL for S = 35 (motorens `sjovann` inneholder 0,572 M Cl⁻ og gir 11,45 mL) · s:Ag3PO4 først etter ekvivalenspunktet · pH < 9 senest 1,2 mL etter.
**Kilde.** [UIO-KLORID], [BEREGNET-LIKEVEKT]

### K17 · `formel-magnesiumoksid` · Formelen til magnesiumoksid
**Nivå** kjemi1 · **Tema** Mol og støkiometri · **Mål** KM6238, KM6235 · **Tid** 50 min · **Vanskegrad** 2
**Hensikt.** Finne forholdet mellom Mg og O i magnesiumoksid ved veiing.
**Utstyr.** `digel`; `digeltang`; `trefot`; `bunsenbrenner`; `lighter`; `vekt`; `sproyteflaske`; `leirtrekant`
**Kjemikalier.**
- `Mg` bånd 0,49 g (ca. 50 cm, pusset og rullet løst)
- `H2O` noen dråper
**Framgangsmåte → observasjon.**
1. Vei tom digel med lokk, så med magnesium. → F.eks. Δ = 0,49 g.
2. Varm kraftig med lokket på. Løft lokket litt hvert halve minutt. → Metallet glimter hvitt når luft slipper til. Lite røyk skal ut.
3. Når det ikke glimter mer: varm uten lokk i 5 min. → Hvitt til lysegrått pulver.
4. Avkjøl, tilsett 5 dråper vann og varm til tørt. → Svak ammoniakklukt: magnesiumnitrid omdannes til oksid.
5. Avkjøl og vei; gjenta til konstant masse. → Ca. **0,81 g** produkt.
**Ligninger.** `2Mg(s) + O₂(g) → 2MgO(s)` ; `Mg₃N₂(s) + 6H₂O(l) → 3Mg(OH)₂(s) + 2NH₃(g)` ; `Mg(OH)₂(s) → MgO(s) + H₂O(g)`
**Regneeksempel.** m(O) = 0,806 − 0,486 = 0,320 g. n(Mg) = 0,486/24,31 = 0,0200 mol; n(O) = 0,320/16,00 = 0,0200 mol. Forhold 1 : 1 ⇒ **MgO**. Mangler 5 % av massen til slutt (0,766 g), blir forholdet Mg : O = 1 : 0,88.
**HMS.** Vernebriller; se ikke rett på lyset. Digelen er svært varm lenge. **Avfall.** Restavfall.
**Spørsmål.** Hvorfor må lokket løftes, men bare litt? → Oksygen må inn, men MgO-røyk må ikke ut. ;; Hva skjer med svaret hvis du ikke fjerner nitridet? → For lav masse, fordi 3 Mg binder 2 N (28 g) i stedet for 3 O (48 g).
**Feilkilder.** Tap av røyk, ufullstendig forbrenning, nitrid.
**Sjekk.** m(s:MgO) = 0,806 g ± 3 % med åpen luft · n(O)/n(Mg) = 0,97–1,00.
**Kilde.** [EGEN], [NDLA-45682] (forbrenningen)

### K18 · `molvolum-hydrogen` · Molvolumet til en gass
**Nivå** kjemi1 · **Tema** Mol og støkiometri · **Mål** KM6238, KM6235, KM6236 · **Tid** 40 min · **Vanskegrad** 2
**Hensikt.** Bestemme volumet av ett mol hydrogen ved romtemperatur.
**Utstyr.** `erlenmeyerkolbe` 100; `gummipropp`; `gassproyte`; `stativ`; `klemme`; `vekt`; `malesylinder` 25; `temperatursensor`; `reagensror`; `reagensrorstativ`; `urglass`; `glasskar`; `reagensflaske`
**Kjemikalier.**
- `Mg` bånd 0,080 g
- `HCl` 2,0 M, 20 mL
**Framgangsmåte → observasjon.**
1. Vei magnesiumbåndet så nøyaktig du kan (skolevekt ±0,01 g; bruk lengde · masse per meter for bedre nøyaktighet). → 0,080 g.
2. 20 mL saltsyre i kolben, gassprøyta på 0. Slipp i båndet og sett proppen i straks. → Kraftig brusing i ca. ett minutt.
3. Vent til kolben har romtemperatur og les av. → Ca. **83 mL**.
4. Noter temperatur og lufttrykk, korriger for vanndamp. → 80–81 mL tørr gass.
**Ligninger.** `Mg(s) + 2H⁺(aq) → Mg²⁺(aq) + H₂(g)`
**Regneeksempel.** n(H₂) = 0,080/24,31 = 3,29 mmol. Vm = V/n = 80,5 mL/3,29 mmol = **24,5 L/mol** (25 °C, 1 atm). Uten vanndampkorreksjon: 83,1/3,29 = 25,3 L/mol, 3 % for høyt.
**HMS.** Vernebriller, ingen flammer. **Avfall.** Vasken.
**Spørsmål.** Hvor stor er usikkerheten fra vekta? → ±0,01 g av 0,080 g er ±12 %; det dominerer alt annet. ;; Hvorfor er Vm lik for H₂ og CO₂? → I en ideell gass er molekylenes eget volum og tiltrekningskrefter neglisjerbare.
**Feilkilder.** Gass lekker før proppen er på, varm gass, oksid på båndet.
**Sjekk.** V tørr = 80,5 ± 1,5 mL ved 25 °C, 1 atm; +3,2 % med vanndamp; 79,2 mL ved 20 °C.
**Kilde.** [EGEN]

### K19 · `kolorimetri-kobber` · Kolorimetri: kobber i en ukjent prøve
**Nivå** kjemi1 · **Tema** Analyse · **Mål** KM6238, KM6236, KM6224 · **Tid** 90 min · **Vanskegrad** 3
**Hensikt.** Lage en standardkurve og bruke Lambert–Beers lov.
**Utstyr.** `malekolbe` 50 ×6; `pipette` 10; `byrette`; `stativ`; `byretteklemme`; `kyvette` ×6; `spektrofotometer`; `drapeteller`; `malesylinder` 10; `sproyteflaske`; `propp`; `trakt`; `begerglass` ×3; `reagensflaske` ×3
**Kjemikalier.**
- `CuSO4_5H2O` 0,0500 M, 2,00 / 4,00 / 6,00 / 8,00 / 10,00 mL (fra byrette)
- `NH3` 4,0 M, 10 mL i hver kolbe
- `CuSO4_5H2O` ukjent prøve (fasit 5,6 mM ferdig fortynnet), 10,00 mL av 0,0280 M
- `H2O` til 50,0 mL
**Framgangsmåte → observasjon.**
1. Mål opp kobberløsningen i fem målekolber, tilsett 10 mL ammoniakk i hver og fyll til 50,0 mL. → Først lyseblått bunnfall, så klar **mørkeblå** løsning. Serien er 2, 4, 6, 8 og 10 mM.
2. Lag den ukjente på samme måte. → Blåfarge midt i serien.
3. Ta opp spekteret av 10 mM-løsningen fra 400 til 750 nm. → Bredt absorpsjonsbånd med topp rundt 600–620 nm.
4. Nullstill med ammoniakkløsning uten kobber, og mål absorbansen til alle ved toppen. → Jevnt stigende: 0,121 · 0,237 · 0,355 · 0,471 · 0,585.
5. Tegn A mot c, legg en rett linje gjennom punktene og les av den ukjente. → R² > 0,99.
**Ligninger.** `Cu²⁺(aq) + 4NH₃(aq) ⇌ Cu(NH₃)₄²⁺(aq)`
**Regneeksempel.** Med ε = 58,5 L/(mol·cm) og l = 1,00 cm: A(10 mM) = 0,585, stigningstall 0,0585 per mM. Ukjent A = 0,329 ⇒ c = 0,329/0,0585 = **5,6 mM** i kolben, altså 5,6 · 50,0/10,00 = 28 mM i prøven.
**HMS.** Vernebriller, hansker og avtrekk: ammoniakk 4,0 mol/L er etsende og stikkende. **Avfall.** Tungmetallioneavfall.
**Spørsmål.** Hvorfor tilsettes ammoniakk? → Komplekset absorberer 4–5 ganger sterkere enn Cu(H₂O)₆²⁺. ;; Hvorfor måler vi ved 610 nm og ikke 450 nm? → Der er absorbansen størst, og en liten feil i bølgelengde betyr minst. ;; Når gjelder ikke Beers lov? → Ved høye konsentrasjoner, eller når likevekten forskyves.
**Feilkilder.** Fingermerker på kyvetten, for lite ammoniakk, bobler. Med svakere ammoniakk enn 4 mol/L blir ikke alt kobberet bundet som kompleks, og det lyseblå hydroksidet blir liggende.
**Sjekk.** λmaks 590–620 nm · lineært (R² > 0,999) i modellen · A(ukjent)/A(10 mM) = 0,56 ± 0,01 · bruk motorens ε, ikke 50.
**Kilde.** [UIO-GW] (kobberioner og farge), [UDIR-K1]; ε ≈ 50 er en husket verdi

## Kjemi 2

### E01 · `loselighetsprodukt-kalsiumhydroksid` · Løselighetsproduktet til kalsiumhydroksid
**Nivå** kjemi2 · **Tema** Løselighet · **Mål** KM6212, KM6239, KM6221 · **Tid** 60 min · **Vanskegrad** 2
**Hensikt.** Bestemme Ksp for Ca(OH)₂ ved å titrere en mettet løsning.
**Utstyr.** `begerglass` 250; `trakt`; `erlenmeyerkolbe` 250 ×2; `pipette` 25; `byrette`; `stativ`; `byretteklemme`; `vekt`; `temperatursensor`; `urglass`; `malesylinder`; `varmeplate`; `rorermagnet`; `reagensflaske`; `sproyteflaske`; `ark`
**Kjemikalier.**
- `Ca(OH)2` pulver 2,0 g i `H2O` 250 mL
- `HCl` 0,0500 M, ca. 30 mL
- `fenolftalein` 2 dråper
**Framgangsmåte → observasjon.**
1. Rør 2,0 g kalsiumhydroksid i 250 mL vann i 10 min og la det synke. → Hvit suspensjon; bare ca. 0,4 g løses.
2. Filtrer gjennom tørt filter til en tørr kolbe. Dekk til. → Klart filtrat, pH ca. 12,4–12,5.
3. Pipettér 25,00 mL i en kolbe og tilsett 2 dråper fenolftalein. → Kraftig rosa.
4. Titrer med 0,0500 M HCl til fargeløst. → Omslag ved **20–23 mL**, avhengig av temperaturen.
5. Mål temperaturen i den mettede løsningen. → Løseligheten *synker* når temperaturen stiger.
**Ligninger.** `Ca(OH)₂(s) ⇌ Ca²⁺(aq) + 2OH⁻(aq)` ; `OH⁻(aq) + H⁺(aq) → H₂O(l)`
**Regneeksempel.** Forbruk 21,6 mL: n(OH⁻) = 0,0500 · 0,0216 = 1,08 mmol i 25,00 mL ⇒ [OH⁻] = 0,0432 M og s = 0,0216 M. Ksp = [Ca²⁺][OH⁻]² = 4s³ = **4,0·10⁻⁵**. Tabellverdien er ca. 5·10⁻⁶.
**HMS.** Vernebriller; mettet kalkvann er etsende for øynene. **Avfall.** Vasken.
**Spørsmål.** Hvorfor blir svaret ca. 8 ganger større enn tabellverdien? → Ionestyrken er 0,05 M, så aktivitetene er mindre enn konsentrasjonene (γ for Ca²⁺ ≈ 0,45, for OH⁻ ≈ 0,82, som sammen gir faktor 0,30), og noe kalsium foreligger som CaOH⁺. ;; Hva skjer hvis du løser Ca(OH)₂ i 0,10 M NaOH? → Løseligheten faller sterkt (fellesioneffekt).
**Feilkilder.** Grums i filtratet titreres med. CO₂ fra lufta feller CaCO₃.
**Sjekk.** s = 0,0204–0,0233 M (motorens `kalkvann` er laget med 1,6 g/L = 0,0216 M) · termodynamisk Ksp 4,5–6,5·10⁻⁶ · naiv 4s³ = 3,4–5·10⁻⁵.
**Kilde.** [WIKI-LOSELIGHET] (0,173 g/100 mL ved 20 °C), [BEREGNET-CaCO3], [EGEN]

### E02 · `kc-jerntiocyanat` · Likevektskonstanten for FeSCN²⁺
**Nivå** kjemi2 · **Tema** Likevekt · **Mål** KM6239, KM6221 · **Tid** 90 min · **Vanskegrad** 3
**Hensikt.** Bestemme Kc spektrofotometrisk.
**Utstyr.** `reagensrorstativ`; `reagensror` ×6; `pipette` 10; `byrette`; `stativ`; `byretteklemme`; `kyvette` ×6; `spektrofotometer`; `temperatursensor`; `trakt`; `begerglass` ×6
**Kjemikalier.** (alt i 0,50 M `HNO3`)
- `Fe(NO3)3_9H2O` 2,00 mM, 5,00 mL per rør
- `KSCN` 2,00 mM, 1,00 / 2,00 / 3,00 / 4,00 / 5,00 mL
- `HNO3` 0,50 M til 10,00 mL
- standard: `Fe(NO3)3_9H2O` 0,100 M, 9,00 mL + `KSCN` 0,200 mM, 1,00 mL
**Framgangsmåte → observasjon.**
1. Lag de fem blandingene. → Stigende oransjerød farge.
2. Lag standarden med stort overskudd av Fe³⁺. → Lys oransje; nesten alt SCN⁻ er bundet.
3. Nullstill spektrofotometeret med 0,50 M HNO₃ tilsatt jern(III)nitrat, og mål A ved ca. 450–460 nm. → A stiger fra ca. 0,1 til 0,5.
4. Finn [FeSCN²⁺] fra standarden, sett opp tabell (start–endring–likevekt) og regn ut Kc for hvert rør. → Omtrent samme verdi i alle.
**Ligninger.** `Fe³⁺(aq) + SCN⁻(aq) ⇌ FeSCN²⁺(aq)`
**Regneeksempel.** Rør 3: start 1,00 mM Fe³⁺ og 0,600 mM SCN⁻. Målt [FeSCN²⁺] = 0,0692 mM. Likevekt: Fe³⁺ 0,931 mM, SCN⁻ 0,531 mM. Kc = 6,92·10⁻⁵/(9,31·10⁻⁴ · 5,31·10⁻⁴) = **1,4·10²**. Alle fem: 2,40 / 4,71 / 6,92 / 9,04 / 11,07 ·10⁻⁵ M.
**HMS.** Vernebriller, hansker: 0,50 M HNO₃ er etsende. **Avfall.** Samles; ikke bland med sterk base og varme.
**Spørsmål.** Hvorfor må løsningen være sur? → Ellers dannes FeOH²⁺ og Fe(OH)₃. ;; Hvorfor er Kc omtrent lik i alle rørene når konsentrasjonene er ulike? → Massevirkningsloven: K avhenger bare av temperaturen (og svakt av ionestyrken).
**Feilkilder.** Fargen blekner i lys og med tiden. Temperaturendring. «Alt SCN⁻ er bundet» stemmer bare til 90–93 % i standarden.
**Sjekk.** Kc 90–170 ved 25 °C (avhenger av ionestyrken) · spredning mellom rørene < 5 % i modellen.
**Kilde.** [HARVARD-FESCN] (søkesammendrag, K ≈ 113 ved 20 °C), [BEREGNET-LIKEVEKT]

### E03 · `entropi-endoterm-reaksjon` · En endoterm reaksjon som går av seg selv
**Nivå** kjemi2 · **Tema** Energi og entropi · **Mål** KM6215 · **Tid** 15 min · **Vanskegrad** 1
**Hensikt.** Vise at entropien kan drive en endoterm reaksjon.
**Utstyr.** `begerglass` 100; `glasstav`; `temperatursensor`; `vekt`; `urglass` ×2; `lakmuspapir`; `sproyteflaske`; `glasskar`
**Kjemikalier.**
- `Ba(OH)2_8H2O` pulver 16,0 g
- `NH4Cl` pulver 5,4 g
**Framgangsmåte → observasjon.**
1. Drypp litt vann på en trebit og sett begerglasset oppå. → Vannfilm under glasset.
2. Ha begge de faste stoffene i begeret og rør godt med glasstaven. → I løpet av det første halve minuttet blir pulveret fuktig og så flytende. Stikkende lukt.
3. Følg temperaturen. → Faller fra 20 °C til godt under 0 °C på et par minutter.
4. Hold fuktig rødt lakmuspapir over. → Blått: ammoniakk.
5. Løft begeret. → Trebiten er frosset fast.
**Ligninger.** `Ba(OH)₂·8H₂O(s) + 2NH₄Cl(s) → BaCl₂·2H₂O(s) + 2NH₃(g) + 8H₂O(l)`
**Regneeksempel.** 16,0/315,5 = 50,7 mmol Ba(OH)₂·8H₂O og 5,4/53,49 = 101 mmol NH₄Cl: støkiometrisk 1 : 2. ΔH° = **+132 kJ/mol**, så full reaksjon krever 0,0507 · 132 = 6,7 kJ. Skal ΔG = ΔH − TΔS < 0 ved 298 K, må ΔS > 132 000/298 = **443 J/(K·mol)**.
**HMS.** Avtrekk (NH₃), vernebriller og hansker. Bariumsalter er giftige. **Avfall.** Tungmetallavfall (barium).
**Spørsmål.** Hvorfor øker entropien så mye? → Tre mol fast stoff blir til blant annet to mol gass og åtte mol væske. ;; Hvorfor fryser vannet under glasset? → Reaksjonen henter varme fra omgivelsene.
**Feilkilder.** Grove krystaller reagerer tregt.
**Sjekk.** T_min < 0 °C (tallet −20 °C går igjen i kilder, men er ikke etterprøvd her) · n(NH3) → 0,10 mol · ΔH fra Hf-data +132 kJ/mol (RSC oppgir +135).
**Kilde.** [RSC-ENDOTERM] (søkesammendrag), [BEREGNET-TERMO]

### E04 · `buffer` · Buffere: pH som ikke vil flytte seg
**Nivå** kjemi2 · **Tema** Syrer og baser · **Mål** KM6213, KM6239 · **Tid** 60 min · **Vanskegrad** 2
**Hensikt.** Lage en buffer og sammenligne den med rent vann når syre og base tilsettes.
**Utstyr.** `begerglass` 250 ×3; `malesylinder` 50; `phmeter`; `phelektrode`; `sproyteflaske`; `pipette` 10; `glasstav`; `reagensflaske` ×2
**Kjemikalier.**
- `etansyre` 0,10 M, 2 × 50,0 mL
- `CH3COONa` 0,10 M, 2 × 50,0 mL
- `HCl` 1,0 M, i porsjoner på 1,0 mL
- `NaOH` 1,0 M, i porsjoner på 1,0 mL
- `H2O` 100 mL
- `metylrodt` 5 dråper (valgfritt)
**Framgangsmåte → observasjon.**
1. Bland 50 mL etansyre og 50 mL natriumetanoat i beger 1 og 2. Mål pH. → **4,76** (med aktiviteter ca. 4,67).
2. Mål pH i 100 mL destillert vann i beger 3. → 5,6–7, ustabil.
3. Tilsett 1,0 mL 1,0 M HCl til beger 1 og til beger 3. → Buffer: 4,58. Vann: **2,0**.
4. Tilsett 1,0 mL 1,0 M NaOH til beger 2. → 4,93. (I rent vann: 12,0.)
5. Fortsett med HCl i beger 1, 1 mL om gangen. → 4,39 · 4,15 · 3,80 · så kollaps: 2,9 etter 5 mL, 2,0 etter 6 mL.
6. Fortynn en ny buffer ti ganger. → pH er nesten uendret.
**Ligninger.** `CH₃COOH(aq) + H₂O(l) ⇌ CH₃COO⁻(aq) + H₃O⁺(aq)` ; `CH₃COO⁻(aq) + H₃O⁺(aq) → CH₃COOH(aq) + H₂O(l)` ; `CH₃COOH(aq) + OH⁻(aq) → CH₃COO⁻(aq) + H₂O(l)`
**Regneeksempel.** 5,0 mmol av hver. Etter 1,0 mmol H⁺: 6,0 mmol syre og 4,0 mmol base. pH = 4,76 + lg(4,0/6,0) = **4,58**. Kapasiteten er brukt opp når all base (5,0 mmol) er protonert, altså etter 5 mL.
**HMS.** Vernebriller; 1 M HCl og NaOH er etsende. **Avfall.** Vasken.
**Spørsmål.** Hvilken buffer regulerer pH i blodet? → Først og fremst CO₂/HCO₃⁻ (pH 7,4). ;; Hvordan lager du en buffer med pH 5,06? → Forhold base : syre = 10^0,30 = 2 : 1. ;; Hvorfor er kapasiteten størst ved pH = pKa? → Da er det like mye av begge til å ta imot syre og base.
**Feilkilder.** Dårlig røring, ukalibrert pH-meter.
**Sjekk.** ideell/Davies: 4,76/4,67 · +1 mL HCl 4,58/4,50 · +1 mL NaOH 4,93/4,84 · +4 mL HCl 3,81 · +5: 2,89 · +6: 2,02 · 10× fortynnet 4,76/4,73.
**Kilde.** [BEREGNET-PH], [EGEN]

### E05 · `fosforsyre-titrering` · Titrering av en flerprotisk syre
**Nivå** kjemi2 · **Tema** Syrer og baser · **Mål** KM6213, KM6239, KM6233 · **Tid** 70 min · **Vanskegrad** 3
**Hensikt.** Ta opp titrerkurven til fosforsyre og finne pKa1 og pKa2.
**Utstyr.** `byrette`; `stativ`; `byretteklemme`; `begerglass` 100; `phmeter`; `phelektrode`; `varmeplate`; `rorermagnet`; `pipette` 10; `trakt`; `erlenmeyerkolbe` ×2; `reagensflaske` ×2; `sproyteflaske`
**Kjemikalier.**
- `H3PO4` 0,0500 M, 20,00 mL
- `NaOH` 0,100 M, 35 mL
- `metyloransje` 2 dråper; i en ny prøve `tymolftalein` 2 dråper
**Framgangsmåte → observasjon.**
1. 20,00 mL fosforsyre i begeret, elektrode og magnet i. → pH 1,8.
2. Titrer og noter pH for hver 1,0 mL; 0,2 mL nær 10 og 20 mL. → To sprang: ved **10,0 mL** (pH ca. 4,7) og **20,0 mL** (pH ca. 9,6).
3. Fortsett til 35 mL. → Ikke noe tredje sprang; kurven flater ut mot pH 12.
4. Gjenta med indikator. → Metyloransje: oransje → gul rundt 10 mL. Tymolftalein: fargeløs → blå rundt 20 mL.
**Ligninger.** `H₃PO₄(aq) + OH⁻(aq) → H₂PO₄⁻(aq) + H₂O(l)` ; `H₂PO₄⁻(aq) + OH⁻(aq) → HPO₄²⁻(aq) + H₂O(l)` ; `HPO₄²⁻(aq) + OH⁻(aq) ⇌ PO₄³⁻(aq) + H₂O(l)`
**Regneeksempel.** 20,00 mL · 0,0500 M = 1,00 mmol ⇒ 10,0 mL til hvert proton. Ved 15,0 mL er [H₂PO₄⁻] = [HPO₄²⁻], så pH = pKa2 = **7,20** (ca. 6,9 målt på grunn av ionestyrken). Første ekvivalenspunkt: pH ≈ (2,15 + 7,20)/2 = 4,7.
**HMS.** Vernebriller. **Avfall.** Vasken.
**Spørsmål.** Hvorfor ser du ikke det tredje spranget? → pKa3 er 12,4; HPO₄²⁻ er så svak at den ikke reagerer fullstendig i fortynnet lut. ;; Hvor finner du fosforsyre til daglig? → I cola; der er pH ca. 2,5.
**Feilkilder.** CO₂ i luten forskyver det andre spranget.
**Sjekk.** ideell/Davies: V 0: 1,81/1,82 · 5: 2,35/2,33 · 10: 4,72/4,58 · 15: 7,20/6,93 · 20: 9,63/9,31 · 25: 11,79/11,50 · 30: 12,10/11,86.
**Kilde.** [BEREGNET-PH], [EGEN]

### E06 · `saltanalyse` · Kvalitativ uorganisk analyse: finn det ukjente saltet
**Nivå** kjemi2 · **Tema** Analyse · **Mål** KM6239, KM6212, KM6210 · **Tid** 90 min · **Vanskegrad** 3
**Hensikt.** Identifisere kation og anion i ukjente salter med få reagenser.
**Utstyr.** `reagensrorstativ` ×2; `reagensror` ×12; `drapeteller`; `sproyteflaske`; `phpapir`; `bunsenbrenner`; `lighter`; `flammetrad`; `begerglass` 100; `glasstav`
**Kjemikalier.**
- ukjent A `CuSO4_5H2O`, B `FeCl3_6H2O`, C `ZnSO4_7H2O`, D `NiCl2_6H2O`, E `BaCl2_2H2O`, F `Na2CO3`: 0,5 g av hvert
- `HCl` 2 M · `HNO3` 2 M · `NaOH` 2 M · `NH3` 2 M · `AgNO3` 0,1 M · `Ba(NO3)2` 0,1 M
- `K4[Fe(CN)6]_3H2O` 2 % · `KSCN` 2 % · `KI` 10 % · `dimetylglyoksim` 1 % i etanol
**Framgangsmåte → observasjon.**
1. Noter farge og form på saltet. → Blått: Cu²⁺ · gulbrunt: Fe³⁺ · grønt: Ni²⁺, Fe²⁺ · rosa: Co²⁺ · hvitt: resten.
2. Løs en spatelspiss i 10 mL vann. Mål pH. → Fe³⁺, Cu²⁺ og Zn²⁺ gir sur løsning; CO₃²⁻ gir pH over 11.
3. Fordel i fem rør og tilsett ett reagens i hvert. → Bunnfall eller fargeskift etter tabellen under; noter både «litt» og «overskudd».
4. Test anionet i tre nye rør med HCl, med HNO₃ + AgNO₃ og med HCl + Ba(NO₃)₂. → Brusing med HCl: CO₃²⁻ · hvitt med AgNO₃: Cl⁻ · hvitt med Ba(NO₃)₂: SO₄²⁻.
5. Bekreft med flammeprøve og test konklusjonen mot en kjent prøve av samme salt. → Ba: gulgrønn · Cu: grønn til blågrønn · Na: gul · K: fiolett · Ca: teglrød.

| Ion | NaOH, litt → overskudd | NH₃, litt → overskudd | K₄Fe(CN)₆ | KSCN | KI | Dimetylglyoksim + NH₃ |
|---|---|---|---|---|---|---|
| Cu²⁺ | blått bunnfall → uløst | lyseblått → mørkeblå løsning | rødbrunt | – | gulbrunt (CuI + I₂) | brun løsning |
| Fe³⁺ | rustbrunt → uløst | rustbrunt → uløst | mørkeblått | blodrød løsning | brun løsning | rødbrun løsning |
| Fe²⁺ | grønt, brunes i luft | grønt | lyseblått | – | – | rød løsning |
| Zn²⁺ | hvitt → løses | hvitt → løses | hvitt | – | – | – |
| Ni²⁺ | lysegrønt → uløst | grønt → blå løsning | lysegrønt | – | – | lakserødt bunnfall |
| Al³⁺ | hvitt → løses | hvitt → uløst | – | – | – | – |
| Ag⁺ | brunt Ag₂O | brunt → løses | hvitt | hvitt | gult | – |
| Pb²⁺ | hvitt → løses | hvitt → uløst | hvitt | – | gult | – |
| Ca²⁺ | hvitt (konsentrert) | – | gulhvitt | – | – | – |
| Ba²⁺ | – | – | hvitt (konsentrert) | – | – | – |

**Ligninger.** `Zn(OH)₂(s) + 2OH⁻(aq) → Zn(OH)₄²⁻(aq)` ; `Cu(OH)₂(s) + 4NH₃(aq) → Cu(NH₃)₄²⁺(aq) + 2OH⁻(aq)` ; `2Cu²⁺(aq) + 4I⁻(aq) → 2CuI(s) + I₂(s)` ; `Ba²⁺(aq) + SO₄²⁻(aq) → BaSO₄(s)` ; `4Fe³⁺(aq) + 3Fe(CN)₆⁴⁻(aq) → Fe₄(Fe(CN)₆)₃(s)`
**Regneeksempel.** Er AgNO₃-prøven følsom nok? 1 dråpe (0,05 mL) 0,1 M Ag⁺ i 2 mL gir [Ag⁺] = 2,4 mM. Ksp(AgCl) = 1,8·10⁻¹⁰ ⇒ bunnfall når [Cl⁻] > **7·10⁻⁸ M**.
**HMS.** Vernebriller og hansker. Ni- og Pb-salter er helseskadelige; surt sulfid gir H₂S. K₄Fe(CN)₆ må ikke varmes med sterk syre. **Avfall.** Tungmetallioneavfall.
**Spørsmål.** Hvorfor tilsettes HNO₃ før AgNO₃? → For å fjerne karbonat og hydroksid, som også feller sølv. ;; Hvordan skiller du Zn²⁺ fra Al³⁺? → Bare sinkhydroksid løses i overskudd av ammoniakk.
**Feilkilder.** For mye reagens på én gang skjuler overgangen «litt → overskudd». Forurensede dråpetellere.
**Sjekk.** Hver celle i tabellen gir riktig bunnfall/farge i motoren ved 0,1 M salt og 2 dråper → 2 mL reagens.
**Kilde.** [UIO-TREKKPAPIR] (reaksjonstabell for Cu, Ni, Fe, Zn, Ca, Ag, Pb, Ba med K₄Fe(CN)₆, KSCN, KI og DMG, konsentrasjoner), [EGEN] (NaOH- og NH₃-kolonnene, Al³⁺)

### E07 · `permanganat-jern` · Jern i stålull ved permanganattitrering
**Nivå** kjemi2 · **Tema** Redoks · **Mål** KM6214, KM6221, KM6233 · **Tid** 80 min · **Vanskegrad** 3
**Hensikt.** Bestemme masseprosent jern i stålull ved redokstitrering.
**Utstyr.** `vekt`; `erlenmeyerkolbe` 100, 250; `varmeplate`; `trakt`; `malekolbe` 100; `pipette` 10; `byrette`; `stativ`; `byretteklemme`; `begerglass` 100; `malesylinder` 50; `urglass`; `bomullsdott`; `propp`; `reagensflaske` ×2; `sproyteflaske`
**Kjemikalier.**
- `Fe` fiber (stålull) 0,500 g
- `H2SO4` 2,0 M, 50 mL + 10 mL per titrering
- `KMnO4` 0,0200 M, ca. 30 mL
- `H2O` 20 mL per titrering, og til å fylle målekolben
**Framgangsmåte → observasjon.**
1. 0,500 g stålull + 50 mL 2,0 M H₂SO₄ i kolbe med vattpropp, i avtrekk. Varm forsiktig. → Bobler av H₂; stålullen løses på 15–30 min. Løsningen blir svakt lysegrønn, med litt svarte karbonkorn.
2. Avkjøl, filtrer ned i 100 mL målekolbe, skyll og fyll til merket. → Svakt grønn, klar.
3. Pipettér 10,00 mL i en ren kolbe og tilsett 10 mL 2,0 M H₂SO₄ og 20 mL vann. → Nesten fargeløs.
4. Titrer med 0,0200 M KMnO₄. Les av øverst på menisken, siden løsningen er mørk. → Fiolettfargen forsvinner med det samme for hver dråpe.
5. Stopp ved den første **svakt rosa** fargen som varer i 30 s. → Ca. **8,8 mL**.
**Ligninger.** `Fe(s) + 2H⁺(aq) → Fe²⁺(aq) + H₂(g)` ; `MnO₄⁻(aq) + 5Fe²⁺(aq) + 8H⁺(aq) → Mn²⁺(aq) + 5Fe³⁺(aq) + 4H₂O(l)`
**Regneeksempel.** 8,82 mL: n(MnO₄⁻) = 0,0200 · 0,00882 = 0,1764 mmol; n(Fe²⁺) = 5 · 0,1764 = 0,882 mmol i 10,00 mL ⇒ 8,82 mmol i 100,0 mL. m(Fe) = 8,82 · 55,85 = 0,493 g ⇒ **98,5 %**. Rent jern ville gitt 8,95 mL.
**HMS.** Vernebriller, hansker, avtrekk: H₂ er brannfarlig, 2 M H₂SO₄ er etsende. KMnO₄ gir brune flekker. **Avfall.** Mangan- og jernløsning i metallioneavfall.
**Spørsmål.** Hvorfor trengs ingen indikator? → MnO₄⁻ er sterkt fiolett, mens Mn²⁺ er nesten fargeløst. ;; Hvorfor brukes ikke saltsyre? → Permanganat oksiderer Cl⁻ til Cl₂ og gir for høyt forbruk. ;; Hva skjer med for lite syre? → Det dannes brunt MnO₂.
**Feilkilder.** Fe²⁺ oksideres av luft hvis løsningen står. Uløst stålull.
**Sjekk.** rent Fe: ekvivalenspunkt 8,95 ± 0,05 mL · pH < 1 hele tiden · rosa ved overskudd > 0,02 mL.
**Kilde.** [DK-JERN]

### E08 · `klorin-jodometri` · Hvor mye hypokloritt er det i klorin?
**Nivå** kjemi2 · **Tema** Redoks · **Mål** KM6214, KM6221, KM6233 · **Tid** 60 min · **Vanskegrad** 3
**Hensikt.** Bestemme NaClO i et blekemiddel ved jodometri.
**Utstyr.** `malekolbe` 100; `pipette` 10; `erlenmeyerkolbe` 250; `byrette`; `stativ`; `byretteklemme`; `vekt`; `malesylinder` 25, 50; `begerglass` 100; `propp`; `urglass` ×2; `trakt`; `reagensflaske` ×3; `sproyteflaske`
**Kjemikalier.**
- `klorin` 5,00 mL
- `KI` 1,0 g per titrering
- `HCl` 1,0 M, 10 mL per titrering
- `Na2S2O3_5H2O` 0,0500 M, ca. 30 mL
- `stivelseslosning` 1 %, 1 mL
**Framgangsmåte → observasjon.**
1. Fortynn 5,00 mL klorin til 100,0 mL i målekolbe. → Svakt gulgrønn, svømmehallslukt.
2. Pipettér 10,00 mL i en kolbe med 50 mL vann og 1,0 g KI løst. → Svakt gul.
3. Tilsett 10 mL 1,0 M HCl **etter** at KI er løst, i avtrekk. → Mørk brun: jod.
4. Titrer med tiosulfat til lys gul. Tilsett 1 mL stivelse. → Blåsvart.
5. Titrer dråpevis til fargeløst. → Omslag ved ca. **12,9 mL**.
**Ligninger.** `ClO⁻(aq) + 2I⁻(aq) + 2H⁺(aq) → Cl⁻(aq) + I₂(aq) + H₂O(l)` ; `I₂(aq) + 2S₂O₃²⁻(aq) → 2I⁻(aq) + S₄O₆²⁻(aq)`
**Regneeksempel.** n(S₂O₃²⁻) = 0,0500 · 0,0129 = 0,645 mmol ⇒ n(ClO⁻) = 0,322 mmol i 10,00 mL. Ufortynnet: 0,0322 · 20 = **0,645 mol/L** = 48 g/L NaClO, eller 4,5 masse-% (tetthet 1,07).
**HMS.** Vernebriller, hansker, avtrekk. **Bland aldri klorin med syre uten jodid til stede: det gir giftig klorgass.** Heller ikke med ammoniakk. **Avfall.** Vasken når løsningen er fargeløs.
**Spørsmål.** Hvorfor tilsettes stivelsen først mot slutten? → Mye jod bindes hardt i stivelsen og slipper langsomt. ;; Hvorfor titrerer vi ikke hypoklorittet direkte med tiosulfat? → Da går reaksjonen delvis helt til sulfat, uten fast støkiometri.
**Feilkilder.** Gammel klorin har lavere innhold. Luft oksiderer jodid i sur løsning. Jod damper.
**Sjekk.** ekvivalenspunkt 12,90 ± 0,1 mL med motorens `klorin` (48 g/L NaClO) · blåsvart fra stivelse til < 0,02 mL før omslag.
**Kilde.** [ORKLA-SDS] (søkesammendrag), [NTNU-LABHEFTE] (jodometri), [EGEN]

### E09 · `c-vitamin` · C-vitamin i en tablett
**Nivå** kjemi2 · **Tema** Redoks · **Mål** KM6214, KM6221, KM6233 · **Tid** 60 min · **Vanskegrad** 2
**Hensikt.** Bestemme innholdet av askorbinsyre ved titrering med jod.
**Utstyr.** `morter`; `vekt`; `malekolbe` 250; `trakt`; `pipette` 10; `erlenmeyerkolbe` 250; `byrette`; `stativ`; `byretteklemme`; `propp`; `begerglass` ×3; `reagensflaske`; `sproyteflaske`
**Kjemikalier.**
- `askorbinsyre` 0,500 g (én tablett, knust)
- `I2` 0,0100 M i `KI` 0,03 M, ca. 60 mL
- `stivelseslosning` 1 %, 1 mL
- `H2O` til 250,0 mL i målekolben
- `appelsinjuice` 20,00 mL (utvidelse)
**Framgangsmåte → observasjon.**
1. Knus tabletten, løs i vann og fyll til 250,0 mL. → Klar, svakt sur løsning.
2. Pipettér 2 × 10,00 mL i kolben og tilsett 1 mL stivelse. → Fargeløs.
3. Titrer med jodløsningen. → Blå flekker som forsvinner med en gang.
4. Stopp ved varig blåfarge (30 s). → Ca. **22,7 mL**.
5. Gjenta med 20 mL silt appelsinjuice. → Grønnblått omslag etter 3–6 mL (typisk).
**Ligninger.** `C₆H₈O₆(aq) + I₂(aq) → C₆H₆O₆(aq) + 2H⁺(aq) + 2I⁻(aq)`
**Regneeksempel.** n(I₂) = 0,0100 · 0,0227 = 0,227 mmol = n(askorbinsyre) i 20,00 mL. I 250,0 mL: 2,84 mmol. m = 2,84 · 176,1 = **500 mg**.
**HMS.** Vernebriller. Jodløsning gir flekker. **Avfall.** Vasken etter avfarging med litt tiosulfat.
**Spørsmål.** Hva blir askorbinsyra oksidert til? → Dehydroaskorbinsyre. ;; Hvorfor bør du titrere raskt? → Askorbinsyre oksideres av oksygen i lufta, særlig med spor av Cu²⁺ og ved høy pH.
**Feilkilder.** Bindemidler i tabletten løses ikke. Andre reduserende stoffer i juice.
**Sjekk.** ekvivalenspunkt 22,71 ± 0,1 mL · 1 : 1-støkiometri.
**Kilde.** [KJEMI-OL] (jodometri-prinsippet), [EGEN]

### E10 · `edta-vannhardhet` · Hvor hardt er vannet?
**Nivå** kjemi2 · **Tema** Analyse · **Mål** KM6239, KM6212, KM6233 · **Tid** 60 min · **Vanskegrad** 3
**Hensikt.** Bestemme summen av Ca²⁺ og Mg²⁺ ved kompleksometrisk titrering.
**Utstyr.** `byrette`; `stativ`; `byretteklemme`; `erlenmeyerkolbe` 250; `pipette` 25; `malekolbe` 250; `vekt`; `malesylinder` 10; `varmeplate`; `phpapir`; `urglass`; `propp`; `trakt` ×2; `temperatursensor`; `begerglass` ×2; `reagensflaske` ×2; `sproyteflaske`; `ark`
**Kjemikalier.**
- vannprøve: `CaCl2` 1,50 mM + `MgSO4_7H2O` 0,50 mM, 50,00 mL
- `Na2H2EDTA_2H2O` 0,0100 M (0,931 g til 250,0 mL), ca. 30 mL
- buffer pH 10: `NH4Cl` 1,0 M + `NH3` 6 M, 5 mL
- `eriokromsvart` 3 dråper
**Framgangsmåte → observasjon.**
1. 2 × 25,00 mL vannprøve i kolben, tilsett 5 mL buffer. → pH ca. 10.
2. Tilsett 3 dråper eriokromsvart T. → **Vinrød.** (Uten Ca²⁺/Mg²⁺: blå.)
3. Varm til ca. 50–60 °C og titrer langsomt med EDTA. → Rødt → fiolett → **ren blå**.
4. Les av. → **10,0 mL**.
5. Gjør det samme med springvann hjemmefra. → Norsk springvann bruker ofte under 5 mL (typisk).
**Ligninger.** `Ca²⁺(aq) + H₂EDTA²⁻(aq) → CaEDTA²⁻(aq) + 2H⁺(aq)` ; `Mg²⁺(aq) + H₂EDTA²⁻(aq) → MgEDTA²⁻(aq) + 2H⁺(aq)`
**Regneeksempel.** n(EDTA) = 0,0100 · 0,0100 = 0,100 mmol i 50,00 mL ⇒ 2,00 mmol/L. Tyske hardhetsgrader: 2,00 · 5,608 = **11,2 °dH**, middels hardt. Grensene varierer fra land til land; ofte brukes 0–4 svært bløtt, 4–8 bløtt, 8–17 middels, over 17 hardt.
**HMS.** Vernebriller, hansker, avtrekk: bufferen inneholder ammoniakk 6 mol/L og er etsende. **Avfall.** Vasken.
**Spørsmål.** Hvorfor må pH være 10? → Lavere pH gir svakere EDTA-kompleks; høyere feller Mg(OH)₂. ;; Hvorfor må det være litt Mg²⁺ til stede? → Omslaget styres av det røde Mg-indikatorkomplekset; Ca-komplekset er for svakt. ;; Hva merker du til hardt vann? → Kalkbelegg, og såpa skummer dårlig.
**Feilkilder.** Titrert for fort: kompleksdannelsen med Mg²⁺ er treg i kaldt vann. Indikatoren ødelegges av Fe³⁺ og Cu²⁺.
**Sjekk.** ekvivalenspunkt 10,00 ± 0,1 mL · kulør 320–345° → 215–240° innen 0,2 mL.
**Kilde.** [NTNU-LABHEFTE], [BTU-HARDHET]

### E11 · `daniell-celle` · Daniellcella: spenning fra sink og kobber
**Nivå** kjemi2 · **Tema** Elektrokjemi · **Mål** KM6214, KM6221 · **Tid** 45 min · **Vanskegrad** 2
**Hensikt.** Bygge en galvanisk celle, måle cellespenningen og bruke Nernsts likning.
**Utstyr.** `begerglass` 100 ×3, 250 (skyllevann); `elektrode` ×3 (Zn, Cu, Ag); `saltbro`; `multimeter`; `lyspaere`; `temperatursensor`; `sandpapir`; `reagensflaske` ×4; `sproyteflaske`
**Kjemikalier.**
- `ZnSO4_7H2O` 1,0 M, 50 mL
- `CuSO4_5H2O` 1,0 M, 50 mL, og 0,010 M, 50 mL
- `AgNO3` 0,10 M, 50 mL (utvidelse)
**Framgangsmåte → observasjon.**
1. Puss elektrodene. Sett Zn i sinksulfat og Cu i kobbersulfat. → Ingen strøm; voltmeteret viser 0.
2. Sett i saltbroa og koble voltmeteret (Zn til minus, Cu til pluss). → **1,10 V** (1,08–1,10 V i praksis).
3. Bytt om ledningene. → −1,10 V.
4. Bytt til 0,010 M CuSO₄. → Faller til ca. **1,06 V** (Nernst med konsentrasjoner gir 1,04).
5. Ta ut saltbroa. → 0 V.
6. Bytt Cu/Cu²⁺ med Ag/0,10 M Ag⁺. → Ca. **1,52 V** (beregnet 1,50).
7. Koble til en lyspære. → Den lyser vanligvis ikke: cella leverer for liten strøm, omtrent 10 mA kortsluttet mot de 200 mA pæra trenger. La den stå kortsluttet i 30 min: sink tæres, kobber legger seg på katoden.
**Ligninger.** `Zn(s) → Zn²⁺(aq) + 2e⁻` ; `Cu²⁺(aq) + 2e⁻ → Cu(s)` ; `Zn(s) + Cu²⁺(aq) → Zn²⁺(aq) + Cu(s)` ; `Zn(s) + 2Ag⁺(aq) → Zn²⁺(aq) + 2Ag(s)`
**Regneeksempel.** E° = 0,342 − (−0,762) = 1,104 V. Med 0,010 M Cu²⁺: E = 1,104 − (0,0592/2)·lg(1,0/0,010) = 1,104 − 0,059 = **1,04 V**. ΔG° = −nFE° = −2 · 96 485 · 1,104 = −213 kJ/mol.
**HMS.** Vernebriller og hansker. Sink- og kobbersulfat er giftige for vannlevende organismer, og 1,0 M løsninger gir alvorlig øyeskade. **Avfall.** Tungmetallioneavfall.
**Spørsmål.** Hva gjør saltbroa? → Slutter kretsen: anioner vandrer mot sinksiden og kationer mot kobbersiden, så løsningene holder seg elektrisk nøytrale. ;; Hvilken elektrode er anode? → Sink; der skjer oksidasjonen. I en galvanisk celle er anoden minuspol. ;; Hva er spenningen når cella er «flat»? → 0 V, da er det likevekt.
**Feilkilder.** Oksid på elektrodene. Tørr saltbro. Målingen belaster cella hvis voltmeteret har lav motstand.
**Sjekk.** 1,10 ± 0,01 V · 1,06 ± 0,02 V · uten saltbro 0 V · Ag 0,10 M / Zn 1,0 M: 1,52 ± 0,02 V. De to siste ligger 0,02 V over Nernst med konsentrasjoner, fordi aktivitetene i de sterke løsningene er mindre enn konsentrasjonene.
**Kilde.** [NDLA-13972], [NATURFAG-652921] (at cella er for svak til en lyspære), E° fra [REDOX-TS]

### E12 · `elektroplettering` · Elektroplettering: legg kobber på en nøkkel
**Nivå** kjemi2 · **Tema** Elektrokjemi · **Mål** KM6214, KM6211 · **Tid** 45 min · **Vanskegrad** 2
**Hensikt.** Dekke en gjenstand med kobber og kontrollere Faradays lov.
**Utstyr.** `begerglass` 250 ×2 (bad og skyllevann); `stromforsyning`; `multimeter`; `elektrode` ×3 (Cu og to nikkelnøkler); `vekt`; `stoppeklokke`; `sproyteflaske`; `malesylinder` ×2; `sandpapir`; `torkepapir`; `reagensflaske` ×2
**Kjemikalier.**
- `CuSO4_5H2O` 0,50 M, 200 mL
- `H2SO4` 1,0 M, 10 mL
**Framgangsmåte → observasjon.**
1. Puss kobberplata og nøkkelen med fint sandpapir, skyll med destillert vann og tørk. Vei begge. → 13,44 g og 13,37 g i laben.
2. Koble **kobber til pluss** og **gjenstanden til minus**. Senk dem i badet. → Uten strøm skjer det ikke noe synlig med det første.
3. Slå på og juster til 0,30 A. La det gå i 20 min. → Lakserosa kobberlag på gjenstanden i løpet av sekunder. Kobberanoden blir matt.
4. Slå av, skyll, tørk og vei. → Gjenstanden **+0,11 g** (vekta viser to desimaler), anoden −0,12 g. Blåfargen er uendret.
5. Prøv 1,5 A i 2 min på den andre nøkkelen. Skyll, tørk, og gni begge nøklene med tørkepapir. → Det raske belegget er mørkt og løst og smitter av på papiret. Det langsomme sitter fast.
**Ligninger.** `Cu(s) → Cu²⁺(aq) + 2e⁻` ; `Cu²⁺(aq) + 2e⁻ → Cu(s)`
**Regneeksempel.** Q = 0,30 A · 1200 s = 360 C; n(e⁻) = 360/96 485 = 3,73 mmol; n(Cu) = 1,87 mmol; m = 1,87 · 63,55 = **0,119 g**. Fordelt på 20 cm²: 0,119/(8,96 · 20) = 6,6·10⁻⁴ cm = **6,6 µm**.
**HMS.** Vernebriller; badet er surt. **Avfall.** Badet spares; ellers tungmetallioneavfall.
**Spørsmål.** Hvorfor er kobberkonsentrasjonen konstant? → Like mye Cu løses ved anoden som det felles ved katoden. ;; Hva ville skjedd med karbonanode? → Vann ville blitt oksidert til O₂, og Cu²⁺ brukt opp. ;; Hvorfor pletteres stål ofte med nikkel først? → Jern feller ut løst kobber av seg selv, som gir dårlig feste.
**Feilkilder.** Fett på overflaten. Belegg som faller av. Ujevn strøm.
**Sjekk.** Δm = ±0,119 g ± 2 % · n(aq:Cu+2) konstant innen 0,5 % · ved for høy strømtetthet dannes H₂.
**Kilde.** [NDLA-45705], [NDLA-22024]

### E13 · `korrosjon` · Korrosjon: hvor ruster spikeren?
**Nivå** kjemi2 · **Tema** Elektrokjemi · **Mål** KM6214, KM6211 · **Tid** 30 min + ett døgn · **Vanskegrad** 1
**Hensikt.** Synliggjøre anode- og katodeområder på jern og undersøke katodisk beskyttelse.
**Utstyr.** `petriskal` ×4; `begerglass` 250; `glasstav`; `pinsett`; `malesylinder` 100; `vekt`; `urglass` ×2; `ark` ×2
**Kjemikalier.**
- `Fe` spiker 5 stk (én bøyd)
- `Zn` strimmel, `Cu` strimmel (tvinnet rundt hver sin spiker)
- rustindikator, 200 mL: `NaCl` 4,0 g + `K3[Fe(CN)6]` 0,40 g + `fenolftalein` 0,1 % 4 mL (+ 2 g gelatin/agar hvis fargene skal bli stående)
**Framgangsmåte → observasjon.**
1. Legg i skål 1 en rett spiker, i 2 en bøyd, i 3 en spiker med sink, i 4 en spiker med kobber.
2. Hell over 50 mL rustindikator i hver og la dem ligge i ro. → Gul løsning i starten.
3. Se etter 10 min, og gjerne igjen etter 30 min. → 1: **blått** ved hodet og spissen, **rosa** langs midten. 2: ekstra blått i bøyen.
4. Skål 3. → Ingen blåfarge på jernet; rosa rundt jernet, hvitaktig rundt sinken.
5. Skål 4. → Sterk blåfarge på jernet, rosa langs kobberet.
6. Se igjen dagen etter. → Brun rust der det var blått.
**Ligninger.** `Fe(s) → Fe²⁺(aq) + 2e⁻` ; `O₂(g) + 2H₂O(l) + 4e⁻ → 4OH⁻(aq)` ; `2Fe(s) + O₂(g) + 2H₂O(l) → 2Fe(OH)₂(s)` ; `4Fe(OH)₂(s) + O₂(g) → 4FeO(OH)(s) + 2H₂O(l)` ; `3Fe²⁺(aq) + 2Fe(CN)₆³⁻(aq) → Fe₃(Fe(CN)₆)₂(s)`
**Regneeksempel.** Hvor mye sink trengs for å beskytte et båtskrog i ett år ved 0,10 A? Q = 0,10 · 3,15·10⁷ = 3,15·10⁶ C; n(Zn) = Q/(2F) = 16,3 mol ⇒ **1,07 kg**.
**HMS.** Vernebriller. K₃Fe(CN)₆ må ikke blandes med sterk syre og varme. **Avfall.** Metaller tas ut; resten i metallioneavfall.
**Spørsmål.** Hvorfor blir det blått ved hodet og spissen? → Der er metallet deformert (spenninger i gitteret), så jernet oksideres lettest. ;; Hvorfor beskytter sink selv når laget er ripet? → Sink er mindre edelt og oksideres først (offeranode). ;; Hva skjer med blikk (tinn) når laget ripes? → Jernet ruster raskere, for tinn er edlere.
**Feilkilder.** Fett på spikeren. Løsningen flyttes og fargene blandes.
**Sjekk.** med Zn: aq:Fe+2 ≈ 0 · med Cu: korrosjonsfart > uten · blått = Fe²⁺ + Fe(CN)₆³⁻, rosa = pH > 8,2. Det blå kommer i løpet av minutter og måles først; rust (Fe(OH)₃) kommer først etter et døgn. Den rosa sonen er lokal, rundt katodeområdet, ikke i hele skåla.
**Kilde.** [NDLA-21950] (oppskriften: 10 g NaCl, 1 g K₃Fe(CN)₆ og 10 mL 0,1 % fenolftalein til 500 mL)

### E14 · `oksidasjon-alkoholer` · Oksidasjon av primære, sekundære og tertiære alkoholer
**Nivå** kjemi2 · **Tema** Organisk kjemi · **Mål** KM6214, KM6240 · **Tid** 40 min · **Vanskegrad** 2
**Hensikt.** Skille mellom tre alkoholtyper uten bruk av krom(VI).
**Utstyr.** `reagensrorstativ`; `reagensror` ×4; `malesylinder` 10; `begerglass` 250; `varmeplate`; `drapeteller`; `phpapir`; `stoppeklokke`
**Kjemikalier.**
- `propan-1-ol` 1,0 mL (rør 1)
- `propan-2-ol` 1,0 mL (rør 2)
- `2-metylpropan-2-ol` 1,0 mL (rør 3)
- `H2O` 1,0 mL (rør 4, kontroll)
- `KMnO4` 0,020 M, 1,0 mL i hvert rør
**Framgangsmåte → observasjon.**
1. Tilsett 1,0 mL permanganat i hvert rør. → Alle er fiolette.
2. Sett rørene i vannbad på 60–70 °C i 2 min. → Rør 1 og 2: fiolett → **brunt bunnfall**. Rør 3 og 4: fortsatt **fiolett**.
3. La bunnfallet synke. → Fargeløs væske over brunstein i rør 1 og 2.
4. Mål pH i rør 1 og 2. → Rør 1 er mindre basisk enn rør 2, fordi det dannes propansyre.
5. Lukt forsiktig på rør 2. → Søtlig, neglelakkfjerner: propanon.
**Ligninger.** `3C₃H₇OH(aq) + 4MnO₄⁻(aq) → 3C₂H₅COO⁻(aq) + 4MnO₂(s) + OH⁻(aq) + 4H₂O(l)` ; `3C₃H₇OH(aq) + 2MnO₄⁻(aq) → 3C₃H₆O(aq) + 2MnO₂(s) + 2OH⁻(aq) + 2H₂O(l)`
**Regneeksempel.** 1,0 mL propan-1-ol (0,80 g) = 13,4 mmol, mens 1,0 mL 0,020 M KMnO₄ = 0,020 mmol. Alkoholen er i enormt overskudd; det dannes høyst 0,020 mmol · 86,9 = **1,7 mg MnO₂**.
**HMS.** Vernebriller. Alkoholene er meget brannfarlige: ingen flammer. **Avfall.** Organisk halogenfritt; MnO₂ filtreres fra.
**Spørsmål.** Hvorfor oksideres ikke tertiær alkohol? → Karbonatomet med OH-gruppa har ikke noe hydrogenatom å gi fra seg. ;; Hva blir produktet av en primær alkohol hvis det destilleres av underveis? → Aldehyd. ;; Hvorfor brukes ikke dikromat lenger? → Krom(VI) er kreftfremkallende.
**Feilkilder.** For varmt eller for lenge: også rør 3 kan brunes svakt. Forurensede rør.
**Sjekk.** etter 2 min ved 65 °C: aq:MnO4- < 5 % i rør 1 og 2, > 95 % i rør 3 og 4 · pH(rør 1) < pH(rør 2).
**Kilde.** [UIO-ALKOHOL]

### E15 · `aldehyd-keton` · Aldehyd eller keton? Tre prøver
**Nivå** kjemi2 · **Tema** Organisk kjemi · **Mål** KM6214, KM6240 · **Tid** 70 min · **Vanskegrad** 3
**Hensikt.** Påvise karbonylgruppen og skille aldehyder fra ketoner.
**Utstyr.** `reagensrorstativ`; `reagensror` ×6; `malesylinder` 10; `drapeteller`; `begerglass` 250; `varmeplate`; `temperatursensor`; `sproyteflaske`; `reagensflaske`
**Kjemikalier.**
- `propanal` 5 dråper per prøve
- `propanon` 5 dråper per prøve
- `glukose` 5 %, 1 mL (gir penest sølvspeil)
- `2,4-dinitrofenylhydrazin` mettet i sur løsning (2 M `HCl`), 2 mL per prøve
- `AgNO3` 0,10 M, 5,0 mL + `NaOH` 2,0 M, 1 dråpe + `NH3` 2,0 M, ca. 2 mL (Tollens reagens, lages rett før bruk)
- Fehling A og B, 1,0 mL av hver: `CuSO4_5H2O` 0,28 M; `KNatartrat_4H2O` 1,2 M og `NaOH` 3,0 M
**Framgangsmåte → observasjon.**
1. **2,4-DNFH:** 2 mL reagens + 5 dråper propanal i rør 1 og propanon i rør 2. → **Gult til oransje bunnfall i begge**: karbonylgruppe.
2. **Tollens reagens:** AgNO₃ + 1 dråpe NaOH i et helt rent rør. → Brunt Ag₂O. Tilsett NH₃ dråpevis til bunnfallet *akkurat* er løst. → Fargeløst.
3. Fordel i to rør og tilsett propanal (eller glukose) i det ene og propanon i det andre. Vannbad 60 °C, uten risting. → Aldehyd: **sølvspeil** etter ca. 2 min. Keton: ingenting.
4. **Fehling:** 2 mL blandet reagens + 5 dråper av hver. Vannbad 80 °C i 3 min. → Aldehyd: mursteinsrødt Cu₂O. Keton: fortsatt blått.
**Ligninger.** `C₂H₅CHO(aq) + 2Ag(NH₃)₂⁺(aq) + 3OH⁻(aq) → C₂H₅COO⁻(aq) + 2Ag(s) + 4NH₃(aq) + 2H₂O(l)` ; `C₂H₅CHO(aq) + 2Cu²⁺(aq) + 5OH⁻(aq) → C₂H₅COO⁻(aq) + Cu₂O(s) + 3H₂O(l)` ; `C₃H₆O(aq) + C₆H₆N₄O₄(aq) → C₉H₁₀N₄O₄(s) + H₂O(l)`
**Regneeksempel.** 2,5 mL 0,10 M Ag⁺ = 0,25 mmol gir høyst 0,25 · 107,9 = **27 mg Ag**. Fordelt på 15 cm² glass blir laget 27·10⁻³/(10,5 · 15) = 1,7·10⁻⁴ cm = 1,7 µm.
**HMS.** Vernebriller, hansker, avtrekk. **Tollens reagens må aldri lagres: det kan danne eksplosivt sølvnitrid.** Skyll straks med mye vann og surgjør. 2,4-DNFH er giftig og eksplosivt når det er tørt. **Avfall.** Sølvrester løses i HNO₃ og samles; organisk avfall for DNFH.
**Spørsmål.** Hvorfor reagerer ikke ketoner med Tollens? → De har ikke noe H-atom på karbonylkarbonet og oksideres bare av sterkere midler. ;; Hva slags reaksjon er den med 2,4-DNFH? → Kondensasjon (addisjon fulgt av eliminasjon av vann). ;; Hvordan kan du bruke 2,4-DNF-hydrazonet videre? → Smeltepunktet identifiserer karbonylforbindelsen.
**Feilkilder.** Skittent rør gir svart sølv i stedet for speil. For mye NH₃ gjør reagenset tregt.
**Sjekk.** DNFH positiv for begge · s:Ag bare med aldehyd/glukose, > 80 % av Ag⁺ etter 3 min ved 60 °C · s:Cu2O bare med aldehyd.
**Kilde.** [WASHINGTON-TOLLENS], [RSC-TOLLENS] (søkesammendrag), [NDLA-40711] (Fehling/Benedict), [EGEN] (2,4-DNFH)

### E16 · `bromvann-alken` · Bromvann avslører dobbeltbindinger
**Nivå** kjemi2 · **Tema** Organisk kjemi · **Mål** KM6240 · **Tid** 25 min · **Vanskegrad** 1
**Hensikt.** Skille mettede og umettede forbindelser ved addisjon av brom.
**Utstyr.** `reagensrorstativ`; `reagensror` ×5; `drapeteller`; `malesylinder` 10; `propp` ×5; `uvlampe`; `phpapir`
**Kjemikalier.**
- `Br2` 0,010 M («bromvann»), 2,0 mL per rør
- `sykloheksen` 10 dråper (rør 1)
- `sykloheksan` 10 dråper (rør 2 og 3)
- `solsikkeolje` 10 dråper (rør 4)
- `H2O` 10 dråper (rør 5, kontroll)
**Framgangsmåte → observasjon.**
1. 2,0 mL bromvann i hvert av fem rør, og propp i alle, ellers fordamper bromet mens rørene venter. Rør 5 er kontroll. → Gulbrunt.
2. Tilsett sykloheksen i rør 1, kork og rist. → **Fargeløst** i løpet av sekunder.
3. Sykloheksan i rør 2, rist. → Vannlaget blekner, men det organiske laget blir **gulbrunt**: brom er bare flyttet, ikke brukt.
4. Sett rør 3 med sykloheksan i sterkt lys (eller UV-lampe) i noen minutter. → Blekner langsomt. HBr løser seg i vannlaget, så pH i vannlaget synker (mål før og etter). Et papir over røret viser lite, for nesten all HBr blir i vannet.
5. Solsikkeolje i rør 4, rist godt. → Fargen forsvinner, tregere enn i rør 1.
6. Destillert vann i rør 5, rist. → Fortsatt gult.
**Ligninger.** `C₆H₁₀(l) + Br₂(aq) → C₆H₁₀Br₂(l)` ; `C₆H₁₂(l) + Br₂(aq) → C₆H₁₁Br(l) + HBr(aq)`
**Regneeksempel.** 2,0 mL 0,010 M Br₂ = 0,020 mmol. 10 dråper sykloheksen ≈ 0,40 g = 4,9 mmol, altså 250 ganger så mye som trengs. Én dråpe ville holdt.
**HMS.** Avtrekk, hansker og vernebriller: brom er giftig og etsende; ha natriumtiosulfat klart. Sykloheksen er brannfarlig og lukter kraftig. **Avfall.** Organisk **halogenholdig** avfall.
**Spørsmål.** Hva slags reaksjon er rør 1, og hva slags er rør 3? → Elektrofil addisjon; radikalsubstitusjon. ;; Hvorfor trengs lys i rør 3? → Lyset spalter Br₂ i radikaler. ;; Er mer umettet fett mer eller mindre reaktivt? → Mer, og det harskner lettere.
**Feilkilder.** For mye bromvann. For lite risting (reaksjonen skjer i grenseflaten). I vann dannes også bromhydrin (2-bromsykloheksanol).
**Sjekk.** rør 1: aq+org Br₂ < 2 % etter 10 s risting · rør 2: Br₂ totalt uendret, > 80 % i org · rør 3: avfarging bare med lys.
**Kilde.** [EGEN]

### E17 · `estersyntese` · Esterne: syntese av etyletanoat og en duftserie
**Nivå** kjemi2 · **Tema** Organisk kjemi · **Mål** KM6220, KM6239, KM6240 · **Tid** 120 min · **Vanskegrad** 3
**Hensikt.** Framstille en ester, regne utbytte og forklare det med likevekt.
**Utstyr.** `rundkolbe` 100; `liebigkjoler`; `stativ` ×3; `klemme` ×2 (kolben og kjøleren); `varmeplate`; `begerglass` 400, 250, 100 ×4, 50 ×2; `destillasjonsbro`; `termometer`; `skilletrakt`; `propp`; `stativring`; `erlenmeyerkolbe` 100 ×2; `malesylinder` 10, 25; `vekt`; `reagensror` ×4; `reagensrorstativ`. Dessuten slanger og slipklemmer
**Kjemikalier.**
- `etansyre` konsentrert (17,5 M), 10,0 mL
- `etanol` absolutt, 10,0 mL
- `H2SO4` konsentrert, 1 mL (katalysator)
- `NaHCO3` mettet (ca. 1 M), 20 mL til vask og 25 mL i hvert av fire glass til duftserien. Hydrogenkarbonat, ikke sterk base: den hydrolyserer esteren
- `CaCl2` vannfritt granulat, 5 g (tørking)
- kokesteiner (`SiO2` biter) 3 stk
- duftserie, 1 mL syre + 1 mL alkohol + 3 dr. H₂SO₄: `etansyre`+`pentan-1-ol`; `etansyre`+`metanol`; `butansyre`+`etanol`; `salisylsyre` 0,5 g+`metanol`
**Framgangsmåte → observasjon.**
1. Mål syre og etanol i rundkolben med tre kokesteiner, og tilsett svovelsyra langsomt til slutt. → Blir varmt.
2. Fyll vannbadet med 300 mL på 95 °C. Sett kjøleren loddrett (tilbakeløp), fest kolbe og kjøler i hver sin klemme, og kok i 10 min. → Koker ved 66–80 °C; dråper renner tilbake, og væskenivået holder seg. Med svovelsyre som katalysator er likevekten nådd på under ti minutter.
3. Hev kolben opp av badet, bygg om til destillasjon, og samle ca. 15 mL. → Klar væske med lukt av pæredrops og lim. Dampen holder **69–70 °C**, ikke esterens eget kokepunkt på 77 °C, fordi ester, etanol og vann danner en azeotrop som koker ved 70 °C. Stiger dampen over 85 °C, er det mest etansyre og vann igjen. Bytt til et lite begerglass for de siste dråpene.
4. Rist destillatet med 20 mL NaHCO₃-løsning i skilletrakt med propp, tre ganger, og luft gjennom krana med stilken opp etter hver gang. → Bruser av CO₂. Esteren er øverst (0,90 g/mL).
5. Tapp av vannfasen, tapp esteren over i en tørr kolbe, og tørk med 5 g CaCl₂ i 10 min. → 9,5 g i laben; 6–9 g er vanlig på skolen.
6. **Duftserie:** la rørene stå i vannbad på 55 °C i 10 min, og hell hvert rør i sitt glass med 25 mL NaHCO₃-løsning. → Pentyletanoat: banan og pære. Metyletanoat: lim. Etylbutanoat: ananas. Metylsalisylat: vintergrønt. Badet må ikke være varmere: metanol koker ved 65 °C og metyletanoat ved 57 °C.
**Ligninger.** `CH₃COOH(l) + C₂H₅OH(l) ⇌ CH₃COOC₂H₅(l) + H₂O(l)`
**Regneeksempel.** n(syre) = 0,175 mol, n(etanol) = 0,171 mol ⇒ teoretisk utbytte 0,171 · 88,1 = **15,1 g**. Med K ≈ 4 stanser reaksjonen ved ca. 67 %: 0,115 mol = 10,2 g; etter tilbakeløpet måler vi 0,105 mol, altså 61 %. Destillasjonen fjerner esteren og forskyver likevekten: 0,136 mol = **12,0 g i forlaget, 80 %**. Etter vask og tørking er 0,108 mol igjen, 9,5 g eller 63 %. Dobler du etanolmengden i stedet, stiger omsetningen av syra til 85 %.
**HMS.** Vernebriller, hansker, avtrekk. Konsentrert H₂SO₄ og etansyre er sterkt etsende; estrene er meget brannfarlige. **Avfall.** Organisk halogenfritt; vannfasen kan i vasken.
**Spørsmål.** Hva gjør svovelsyra? → Katalyserer, og binder litt av vannet. ;; Hvordan kan du øke utbyttet? → Overskudd av én reaktant, eller fjern ester/vann underveis. ;; Hva slags reaksjon er dette? → Kondensasjon; den omvendte er hydrolyse.
**Feilkilder.** Tap ved destillasjon og vask. Azeotroper mellom etyletanoat, etanol og vann.
**Sjekk.** likevektsomsetning 61–67 % ved 1 : 1 etter tilbakeløp · damptemperatur 68–77 °C under destillasjonen · uten syrekatalysator < 1 % på 30 min · etyletanoat i øvre fase etter vask.
**Kilde.** [RSC-ESTER] (søkesammendrag: duftserie), [EGEN]

### E18 · `aspirin` · Acetylsalisylsyre: syntese, utbytte og renhet
**Nivå** kjemi2 · **Tema** Organisk kjemi · **Mål** KM6220, KM6218, KM6240 · **Tid** 120 min · **Vanskegrad** 3
**Hensikt.** Framstille og omkrystallisere acetylsalisylsyre og kontrollere renheten.
**Utstyr.** `erlenmeyerkolbe` 250 ×2; `begerglass` 600; `varmeplate`; `glasskar`; `temperatursensor`; `buchnertrakt`; `sugekolbe`; `vekt`; `malesylinder` 10, 100; `glasstav`; `reagensror` ×3; `reagensrorstativ`; `tlcplate`; `uvlampe`; `begerglass` 100; `urglass`; `blyant`
**Kjemikalier.**
- `salisylsyre` 5,00 g
- `etansyreanhydrid` 10,0 mL
- `H2SO4` konsentrert, 5 dråper
- `H2O` iskaldt, 100 mL
- `etanol` 96 %, 15 mL (omkrystallisering)
- `FeCl3_6H2O` 0,1 M, 2 dråper per prøve
- `etyletanoat` 5 mL + `heptan` 5 mL (løpemiddel, TLC)
**Framgangsmåte → observasjon.**
1. Ha salisylsyra i en **tørr** kolbe. Tilsett anhydridet og så svovelsyra. → Hvit grøt.
2. Varm i vannbad ved 80 °C i 15–20 min. → Alt løses til en klar væske.
3. Avkjøl til romtemperatur og så i isbad; skrap med glasstaven. → Hvite krystaller.
4. Tilsett 100 mL isvann litt etter litt. → Mer krystaller; overskuddet av anhydrid hydrolyseres (varme, eddiklukt).
5. Filtrer med vakuum, vask med litt isvann, la tørke. → Hvitt, glitrende pulver, typisk **4–5,5 g**.
6. Omkrystalliser: løs i 15 mL varm etanol, tilsett 40 mL varmt vann, avkjøl langsomt. → Lange nåler.
7. **Renhet:** litt råprodukt, renset produkt og salisylsyre i 2 mL etanol/vann, + 2 dråper FeCl₃. → Salisylsyre: **dypt fiolett**. Råprodukt: svakt fiolett. Renset: gulaktig.
8. **TLC** av de samme prøvene; se under UV 254 nm. → Rent produkt gir én flekk; råproduktet viser også salisylsyre.
**Ligninger.** `C₇H₆O₃(s) + C₄H₆O₃(l) → C₉H₈O₄(s) + CH₃COOH(l)` ; `C₄H₆O₃(l) + H₂O(l) → 2CH₃COOH(aq)`
**Regneeksempel.** n(salisylsyre) = 5,00/138,1 = 36,2 mmol; anhydrid 10,0 mL · 1,08 g/mL/102,1 = 106 mmol (overskudd). Teoretisk 36,2 mmol · 180,2 = **6,52 g**. Med 4,90 g er utbyttet 4,90/6,52 = **75 %**.
**HMS.** Vernebriller, hansker, avtrekk. Etansyreanhydrid er etsende, giftig ved innånding og reagerer kraftig med vann. **Produktet skal ikke smakes på.** **Avfall.** Filtratet nøytraliseres; TLC-løsning i organisk halogenfritt.
**Spørsmål.** Hvorfor må kolben være tørr? → Vann hydrolyserer anhydridet. ;; Hvorfor gir ASA ikke fiolett farge med Fe³⁺? → Fenolgruppen er forestret. ;; Hvorfor lukter gammel aspirin eddik? → Esteren hydrolyseres til salisylsyre og etansyre.
**Feilkilder.** Fuktig produkt gir utbytte over 100 %. For varm omkrystallisering hydrolyserer produktet. Smeltepunktet (tabell 135–143 °C) er dårlig renhetskriterium fordi stoffet spaltes under oppvarming.
**Sjekk.** omsetning av salisylsyre > 95 % etter 15 min ved 80 °C · ingenting fast igjen i den varme kolben · teoretisk 6,52 g · Fe³⁺-prøve: absorbans ved ca. 530 nm proporsjonal med salisylsyre. Uten søl på benken gir motoren 6,3 g råprodukt; i en skolelab er 4–5,5 g vanlig.
**Kilde.** [DK-ASPIRIN] (eksperiment 29 og 30: 80 °C, isvann, Fe³⁺-prøven, smeltepunktområdet), [EGEN]

### E19 · `sape` · Såpe: basisk hydrolyse av fett
**Nivå** kjemi2 · **Tema** Organisk kjemi · **Mål** KM6240, KM6220 · **Tid** 70 min · **Vanskegrad** 2
**Hensikt.** Lage såpe og undersøke hvordan den virker i bløtt og hardt vann.
**Utstyr.** `begerglass` 250 ×2, 400 (vannbad); `varmeplate`; `glasstav`; `rorermagnet`; `vekt`; `malesylinder` 25, 100; `buchnertrakt`; `sugekolbe`; `reagensrorstativ`; `reagensror` ×3; `propp` ×2; `phpapir`; `urglass`
**Kjemikalier.**
- `olivenolje` 10,0 g (regnes som `triolein`)
- `NaOH` 5,0 M, 10,0 mL
- `etanol` 96 %, 10 mL
- `NaCl` mettet løsning (26 %), 50 mL
- `CaCl2` 0,10 M, 2 mL
- `H2O` 150 mL på 82 °C til badet, iskaldt til vask, og 2 × 5 mL til skumprøvene (2 × 0,15 g av såpa)
**Framgangsmåte → observasjon.**
1. Bland olje, etanol og NaOH i begerglasset. → To lag.
2. Sett begeret i vannbad (fylt med vann på 82 °C, plata på 120 °C), med urglass som lokk, og rør i 30 min. → Emulsjon som blir tykk og jevn, uten oljedråper. Noe av såpa krystalliserer alt her.
3. Hell blandingen i 50 mL mettet saltløsning og rør. → Såpa flyter opp som hvit ostemasse (utsalting).
4. Filtrer med vakuum og vask med litt iskaldt vann. Vei den på et nullstilt urglass. → Hvit masse, 8,9 g fuktig. pH i filtratet er 13: luten er i overskudd.
5. Ha 0,15 g såpe i 5 mL destillert vann (rør 1) og i 5 mL vann med 2 mL CaCl₂ (rør 2). Sett propp i begge, og rist like lenge. → Rør 1: mye, varig skum. Rør 2: lite skum, hvitt grums (kalksåpe).
6. Tilsett noen dråper olje i rør 1, sett i proppen og rist. → Melkehvit emulsjon.
**Ligninger.** `C₅₇H₁₀₄O₆(l) + 3NaOH(aq) → 3C₁₈H₃₃O₂Na(s) + C₃H₈O₃(aq)` ; `Ca²⁺(aq) + 2C₁₈H₃₃O₂⁻(aq) → Ca(C₁₈H₃₃O₂)₂(s)`
**Regneeksempel.** n(triolein) = 10,0/885,4 = 11,3 mmol krever 33,9 mmol NaOH = 1,36 g; vi har 50 mmol (ca. 50 % overskudd). Teoretisk utbytte: 33,9 mmol · 304,4 = **10,3 g såpe** og 1,04 g glyserol. Vekta viser 8,9 g, men såpa er fuktig: 7,4 g er natriumoleat, altså 72 %. Resten står igjen i filtratet, for etanolen holder den i løsning.
**HMS.** Vernebriller og hansker: 5 M NaOH gir alvorlige etseskader, særlig varm. Etanol er brannfarlig: ikke åpen flamme. **Skolesåpe skal ikke brukes på huden** (overskudd av lut). **Avfall.** Vasken etter nøytralisering.
**Spørsmål.** Hvorfor virker såpe rensende? → Den ioniske enden er vannelskende og kjeden fettelskende, så fett pakkes inn i miceller. ;; Hvorfor feller NaCl ut såpa? → Høy [Na⁺] presser likevekten mot fast natriumsalt (fellesioneffekt). ;; Hvorfor virker såpe dårlig i surt vann? → Den blir til uløselig fettsyre.
**Feilkilder.** Ufullstendig hydrolyse gir fet såpe. Vann i produktet.
**Sjekk.** triolein < 2 % igjen etter 30 min ved 78 °C med etanol, betydelig tregere uten · s:natriumoleat etter utsalting 5–10 g · Ca²⁺ gir `kalsiumoleat`.
**Kilde.** [NDLA-40318] (husholdningssåpe: 500 g kokosfett, 65 g NaOH, 150 g vann), [EGEN]

### E20 · `nylon` · Nylontråden
**Nivå** kjemi2 · **Tema** Organisk kjemi · **Mål** KM6240, KM6220, KM6211 · **Tid** 30 min · **Vanskegrad** 2
**Hensikt.** Lage et polyamid ved kondensasjonspolymerisasjon i en grenseflate.
**Utstyr.** `begerglass` 100, 250; `pinsett`; `glasstav`; `malesylinder` 50; `vekt`; `sproyteflaske`
**Kjemikalier.**
- `heksan-1,6-diamin` 2,2 g i `H2O` 50 mL (0,38 M)
- `dekandioyldiklorid` 1,5 g i `sykloheksan` 50 mL (0,125 M)
- `NaOH` 1,0 M, 10 mL (binder HCl)
- `fenolftalein` 5 dråper (gjør vannfasen synlig)
**Framgangsmåte → observasjon.**
1. Hell den vandige aminløsningen med NaOH og fenolftalein i 250 mL begeret. → Rosa.
2. Hell sykloheksanløsningen langsomt ned langs glassveggen. → To lag, og en hvit hinne i grenseflaten **med en gang**.
3. Ta tak i midten av hinna med pinsetten og løft rolig. → En hvit tråd følger etter; ny hinne dannes hele tiden.
4. Tvinn tråden på glasstaven. → Flere meter kan trekkes opp (typisk).
5. Vask tråden godt med vann før du tar på den. → Hvit, glinsende, litt skjør tråd.
6. Rør om resten til alt har reagert. → Klumper.
**Ligninger.** `C₆H₁₆N₂(aq) + C₁₀H₁₆O₂Cl₂(org) → C₁₆H₃₀N₂O₂(s) + 2HCl(aq)`
**Regneeksempel.** Diklorid: 1,5/239,1 = 6,27 mmol, begrensende (diamin 18,9 mmol). Repeterende enhet C₁₆H₃₀N₂O₂ har M = 282,4 g/mol ⇒ maks **1,77 g nylon-6,10**. Hvert diklorid gir fra seg to HCl, altså 12,5 mmol: de 10 mmol NaOH tar mesteparten, og diaminoverskuddet resten.
**HMS.** Vernebriller, hansker, avtrekk. Dikloridet og diaminet er etsende; sykloheksan er meget brannfarlig. Ta aldri på uvasket tråd. **Avfall.** Nylon i restavfall etter vask; væskene i organisk (halogenholdig) avfall.
**Spørsmål.** Hvorfor heter det nylon-6,10? → 6 C-atomer i diaminet, 10 i disyredelen. ;; Hvilken binding dannes, og hvor finner du den i kroppen? → Amidbinding; i proteiner heter den peptidbinding. ;; Hvorfor blir reaksjonen begrenset til grenseflaten? → Monomerene er i hver sin fase, og hinna hindrer videre blanding.
**Feilkilder.** Lagene blandes hvis man heller for fort. Gammelt diklorid er hydrolysert.
**Sjekk.** s:nylon-6.10 dannes bare i grenseflaten · maks 6,27 mmol enheter · HCl nøytraliseres av NaOH.
**Kilde.** [RSC-NYLON] (søkesammendrag: mengdene)

## Utforsk og show

### U01 · `jodklokke` · Jodklokka
**Nivå** utforsk · **Tema** Reaksjonsfart og katalyse · **Mål** KM6230, KM6216, KM6210 · **Tid** 50 min · **Vanskegrad** 2
**Hensikt.** Se et brått fargeskifte og bruke tiden til å finne reaksjonsordenen.
**Utstyr.** `begerglass` 250 ×5, 100 ×5; `malesylinder` 25, 10 ×2, 50 ×2; `pipette` 10 (tiosulfat); `reagensflaske`; `glasstav`; `stoppeklokke`; `rorermagnet`; `varmeplate`; `temperatursensor`
**Kjemikalier.** (per blanding, totalt 100 mL)
- beger 1: `KI` 0,25 M, 20 mL + `Na2S2O3_5H2O` 0,0200 M, 10 mL + `stivelseslosning` 1 %, 5 mL + `H2O` (55 − x) mL
- beger 2: `H2O2` 0,10 M, x mL (50 / 40 / 30 / 20 / 10) + `HCl` 0,20 M, 10 mL
**Framgangsmåte → observasjon.**
1. Mål opp beger 1 (A1–A5) og beger 2 (B1–B5) for x = 50, 40, 30, 20 og 30 mL. → Alle er fargeløse, A-blandingene litt uklare av stivelsen.
2. Hell B1 i A1 under røring og start klokka. → Ingenting skjer i nesten et minutt … så blir alt **blåsvart på et øyeblikk**.
3. Gjenta med de andre x-verdiene. → Laben ved 20 °C: **44 · 55 · 73 · 110 s**. Fartsloven gir 39 · 50 · 66 · 100 s ved 20 °C og 27 · 34 · 45 · 68 s ved 25 °C, altså omtrent 30 % kortere.
4. Plott 1/t mot x. → Rett linje gjennom origo: første orden i H₂O₂.
5. Varm A5 til 35 °C, og hell i B5, som holder romtemperatur (x = 30). → Blandingen starter på omtrent 30 °C, plata varmer den til 34–35 °C, og tiden blir **30 s** i stedet for 73 s.
**Ligninger.** `H₂O₂(aq) + 2I⁻(aq) + 2H⁺(aq) → I₂(aq) + 2H₂O(l)` ; `I₂(aq) + 2S₂O₃²⁻(aq) → 2I⁻(aq) + S₄O₆²⁻(aq)`
**Regneeksempel.** 0,20 mmol S₂O₃²⁻ i 100 mL fanger 0,10 mmol I₂, altså 1,0·10⁻³ mol/L. Med x = 50 er t = 44 s og farten 1,0·10⁻³/44 = **2,3·10⁻⁵ mol/(L·s)** ved 20 °C. Modell ved 25 °C: v = (0,0115 + 0,175[H⁺])·[H₂O₂][I⁻].
**HMS.** Vernebriller. **Avfall.** Avfarg med tiosulfat og hell i vasken.
**Spørsmål.** Hvorfor kommer fargen så plutselig? → Tiosulfat bruker opp jodet like fort som det dannes, helt til tiosulfatet er slutt. ;; Hva skjer med tiden hvis du dobler tiosulfatmengden? → Den dobles. ;; Er jodid katalysator her? → Nei, det brukes og gjendannes så lenge det er tiosulfat, men omdannes til jod til slutt.
**Feilkilder.** Unøyaktige volumer; temperaturen varierer; gammel stivelse gir brunfiolett.
**Sjekk.** t(20 °C) = 39/50/66/100 s ± 15 % · aq:I2 < 10⁻⁶ M før omslag · t ∝ n(S₂O₃²⁻) · 1/t rett linje gjennom origo mot x innen 5 %. Toleransen er 15 % fordi publiserte fartskonstanter for jod–hydrogenperoksid spriker omtrent så mye, og fordi én grad i romtemperatur alene endrer tiden 7–8 %.
**Kilde.** [NDLA-17281] og [NATURFAG-1039356] (varianter), [RSC-KLOKKE] (søkesammendrag), [KIN-H2O2] (fartsloven); egne volumer

### U02 · `briggs-rauscher` · Briggs–Rauscher: klokka som slår fram og tilbake
**Nivå** utforsk · **Tema** Reaksjonsfart og katalyse · **Mål** KM6216, KM6210 · **Tid** 20 min · **Vanskegrad** 2
**Hensikt.** Se en oscillerende reaksjon.
**Utstyr.** `begerglass` 600, 250 ×3; `rorermagnet`; `varmeplate`; `malesylinder` 100; `stoppeklokke`; `vekt`; `verneskjold`
**Kjemikalier.**
- A: `H2O2` 4,0 M (ca. 13 %), 100 mL
- B: `KIO3` 0,20 M + `H2SO4` 0,077 M, 100 mL (4,3 g KIO₃ + 0,43 mL konsentrert H₂SO₄)
- C: `malonsyre` 0,308 M, 50 mL + `MnSO4_H2O` 0,040 M, 50 mL + `stivelseslosning` 1 %, 3 mL
- `Na2S2O3_5H2O` 1 M, ca. 40 mL (til opprydding)
**Framgangsmåte → observasjon.**
1. Lag de tre løsningene. Rør B til alt jodatet er løst. → A og B er fargeløse, C er svakt rosa av mangansaltet og litt uklar av stivelsen.
2. Sett verneskjoldet foran, og 600 mL begeret på magnetrøreren. Hell i A, så B, så C, i lik mengde. → Etter noen sekunder: **ravgul**.
3. Vent. → Plutselig **mørkeblå**, så gradvis **fargeløs**, så ravgul igjen …
4. Ta tiden på hver periode. → Kildene: ca. 15 s ved 25 °C, 10–20 svingninger på 3–5 min. Laben: 8 s mellom de to første, så lengre og lengre, og snaut åtte minutter i alt. Oksygen bobler ut.
5. La den gå ut. → Blir stående blåsvart, med joddamp.
6. Rydd: tilsett tiosulfatløsning i avtrekk, litt om gangen, til fargen er borte. → Blandingen blir blakket av svovel og merkbart varmere.
**Ligninger.** `IO₃⁻(aq) + 2H₂O₂(aq) + C₃H₄O₄(aq) + H⁺(aq) → C₃H₃IO₄(aq) + 2O₂(g) + 3H₂O(l)`
**Regneeksempel.** Etter blanding: [H₂O₂] = 1,3 M, [IO₃⁻] = 0,066 M, [malonsyre] = 0,051 M. Malonsyra er begrensende; reagerer alt, dannes 2 · 0,0154 mol = 0,031 mol O₂ = **0,75 L** (i tillegg spaltes noe H₂O₂ direkte).
**HMS.** Vernebriller, hansker, **avtrekk**: det frigjøres joddamp. Jodmalonsyre virker på øynene (tåregass). **Avfall.** Avfarges med tiosulfat, nøytraliseres med karbonat.
**Spørsmål.** Bryter dette med termodynamikken? → Nei, ΔG for totalreaksjonen avtar hele tiden; det er bare mellomproduktene (I₂ og I⁻) som svinger. ;; Når er løsningen gul, og når er den blå? → Gul når I₂ er høyt og I⁻ lavt; blå når begge er til stede, fordi stivelse–I₃⁻/I₅⁻ dannes. ;; Hva stopper den? → Malonsyre eller jodat er brukt opp.
**Feilkilder.** Kloridforurensning stopper svingningene. For varmt gir svært korte perioder.
**Sjekk.** > 8 svingninger · periode 10–25 s ved 25 °C, kortere når det er varmere · slutt: blåsvart.
**Kilde.** [MIT-BR] (oppskriften, ca. 15 s, ca. 5 min), [CSUB-BR] (3–5 min, blåsvart slutt), [NDLA-17282] (halvparten så store mengder; siden skriver «maleinsyre (propandisyre)», men propandisyre er **malonsyre**)

### U03 · `kamelon` · Den kjemiske kamelonen
**Nivå** utforsk · **Tema** Redoks · **Mål** KM6214, KM6210 · **Tid** 15 min · **Vanskegrad** 1
**Hensikt.** Se mangan i tre oksidasjonstrinn i samme beger.
**Utstyr.** `begerglass` 250 ×2; `malesylinder` 100; `vekt`; `glasstav`; `stoppeklokke`
**Kjemikalier.**
- A: `KMnO4` 0,005 g (noen få korn) i `H2O` 100 mL (0,32 mM)
- B: `NaOH` 3,0 g + `glukose` 3,0 g i `H2O` 100 mL
**Framgangsmåte → observasjon.**
1. Løs permanganatet. → Klar **fiolett**.
2. Løs natriumhydroksid og så glukose. → Fargeløs, varm. Avkjøl. (Gulner hvis den står lenge.)
3. Hell B i A og rør én gang. → Fiolett → **blå** → **grønn** i løpet av noen sekunder.
4. Vent. → Grønn → **gul** → gulbrun i løpet av et halvt til tre minutter (typisk).
**Ligninger.** `2MnO₄⁻(aq) + C₆H₁₂O₆(aq) + 3OH⁻(aq) → 2MnO₄²⁻(aq) + C₆H₁₁O₇⁻(aq) + 2H₂O(l)` ; `MnO₄²⁻(aq) + C₆H₁₂O₆(aq) → MnO₂(s) + C₆H₁₁O₇⁻(aq) + OH⁻(aq)`
**Regneeksempel.** 5 mg KMnO₄ = 0,032 mmol. Mangan går fra +VII via +VI til +IV: 3 elektroner per Mn, altså 0,095 mmol e⁻, som krever bare 0,047 mmol glukose av de 16,7 mmol vi har.
**HMS.** Vernebriller og hansker: sterkt basisk løsning. **Avfall.** Nøytraliser; MnO₂ filtreres fra.
**Spørsmål.** Hvorfor er løsningen blå et øyeblikk? → Det er en blanding av fiolett MnO₄⁻ og grønt MnO₄²⁻ (et eget blått hypomanganat, Mn(V), er også foreslått). ;; Hvorfor trengs base? → Manganat er bare stabilt i sterkt basisk løsning.
**Feilkilder.** For mye permanganat gir bare brun grums. Vann med organisk stoff misfarger A.
**Sjekk.** rekkefølge i kulør 290° → 220° → 130° → 45° · aq:MnO4-2 topper før s:MnO2 dannes.
**Kilde.** [CSUB-KAMELON] (søkesammendrag; mengdene varierer mye mellom kilder), [EGEN]. NDLAs «Kameleon» er et annet forsøk (jernsalter)

### U04 · `bla-flaske` · Den blå flaska
**Nivå** utforsk · **Tema** Redoks · **Mål** KM6214, KM6230 · **Tid** 20 min · **Vanskegrad** 1
**Hensikt.** Se en reaksjon som startes på nytt hver gang flaska ristes.
**Utstyr.** `erlenmeyerkolbe` 500; `vekt`; `malesylinder` 100; `drapeteller`; `stoppeklokke`; `propp`
**Kjemikalier.**
- `NaOH` 6,0 g i `H2O` 300 mL (0,50 M)
- `glukose` 10,0 g
- `metylenblatt` 0,1 %, 2 mL
**Framgangsmåte → observasjon.**
1. Løs NaOH i 300 mL vann, avkjøl og løs glukosen. → Fargeløs.
2. Tilsett metylenblått og bland. → **Blå.**
3. La kolben stå stille. → Blir **fargeløs** på ½–2 min, sist øverst mot lufta.
4. Kork og rist kraftig. → **Blå igjen** med en gang. Gjenta.
5. Rist kort og rist lenge. → Lengre risting gir mer oksygen og lengre blåperiode.
**Ligninger.** `2C₆H₁₂O₆(aq) + O₂(aq) + 2OH⁻(aq) → 2C₆H₁₁O₇⁻(aq) + 2H₂O(l)` ; `C₁₆H₁₈N₃S⁺(aq) + H₂O(l) + 2e⁻ → C₁₆H₁₉N₃S(aq) + OH⁻(aq)`
**Regneeksempel.** Luftrommet på ca. 250 mL inneholder 0,21 · 250/24,5 = 2,1 mmol O₂, nok til å oksidere 4,3 mmol av de 55,5 mmol glukose. Hver full risting løser maks ca. 0,26 mM · 0,30 L = 0,08 mmol, altså **ca. 25 ristinger** før lufta må skiftes.
**HMS.** Vernebriller og hansker: 0,5 M NaOH er etsende, og hold i proppen. **Avfall.** Vasken.
**Spørsmål.** Hva er metylenblått i denne reaksjonen? → Katalysator (elektronbærer): reduseres av glukose og oksideres av O₂. ;; Er dette en likevekt? → Nei. Det er to irreversible reaksjoner med ulik fart; glukosen brukes opp. ;; Hvorfor gulner løsningen etter noen timer? → Glukose brytes ned i sterk base.
**Feilkilder.** For mye indikator gir lang blåperiode. Kald løsning er treg.
**Sjekk.** avfarget på 20–180 s ved 22 °C · blå innen 1 s etter risting · syklus > 10 ganger.
**Kilde.** [NDLA-17280] (mengdene av NaOH, glukose og vann)

### U05 · `luminol` · Kaldt lys med luminol
**Nivå** utforsk · **Tema** Energi og lys · **Mål** KM6214, KM6216, KM6224 · **Tid** 15 min · **Vanskegrad** 2
**Hensikt.** Se kjemisk energi bli til lys uten varme.
**Utstyr.** `begerglass` 600, 250 ×2; `malesylinder` 250; `vekt`; `glasstav`; `drapeteller`; `temperatursensor`
**Kjemikalier.**
- A (250 mL): `luminol` 0,05 g + `Na2CO3` 1,0 g + `NaHCO3` 6,0 g + `(NH4)2CO3` 0,13 g + `CuSO4_5H2O` 0,10 g
- B (250 mL): `H2O2` 30 %, 1,25 mL i vann (0,05 M)
**Framgangsmåte → observasjon.**
1. Løs stoffene i A i rekkefølgen over. → Svakt blågrønn løsning.
2. Lag B. → Fargeløs.
3. Slukk lyset i rommet og la øynene venne seg i ett minutt. Hell først A og så B i det store begeret. → **Klart blått lys** med det samme, som svekkes over ett minutt eller to.
4. Drypp litt B i restene når lyset er svakt. → Blusser opp hvis luminol er igjen.
5. Mål temperaturen. → Nesten uendret.
**Ligninger.** `C₈H₇N₃O₂(aq) + 2H₂O₂(aq) + 2OH⁻(aq) → C₈H₅NO₄²⁻(aq) + N₂(g) + 4H₂O(l) + lys`
**Regneeksempel.** Blått lys med λ ≈ 430 nm har energien N_A·hc/λ = 0,1196/(430·10⁻⁹) J/mol = **278 kJ/mol** fotoner. Med 0,05 g luminol (0,28 mmol) og 1 % kvanteutbytte (anslag) blir det 0,8 J lys.
**HMS.** Vernebriller og hansker: 30 % H₂O₂ er etsende og sterkt oksiderende. Mørkt rom: rydd gulvet først. **Avfall.** Metallioneavfall (kobber).
**Spørsmål.** Hva gjør kobberionene? → Katalyserer spaltingen av H₂O₂. ;; Hvor brukes luminol? → Til å finne blodspor: jernet i hemoglobin er katalysator. ;; Hva er forskjellen på dette og en glødelampe? → Lyset kommer fra elektroner som faller fra et eksitert molekyl, ikke fra høy temperatur.
**Feilkilder.** Gammel, lysutsatt luminolløsning. For lav pH slokker lyset.
**Sjekk.** lyseffekt blå (ca. 425–450 nm) · intensitet avtar tilnærmet eksponentielt · ikke noe lys uten Cu²⁺ eller uten H₂O₂.
**Kilde.** [LT-LUMINOL] (oppskriften, skalert til ¼); bølgelengden er en husket verdi, ikke bekreftet av kilden

### U06 · `gyllent-regn` · Gyllent regn
**Nivå** utforsk · **Tema** Løselighet · **Mål** KM6227, KM6212 · **Tid** 30 min · **Vanskegrad** 2 · **Merke** bare i simulatoren
**Hensikt.** Løse et bunnfall i varmt vann og se det krystallisere i gullflak.
**Utstyr.** `erlenmeyerkolbe` 250; `begerglass` 100; `malesylinder` 50; `vekt`; `varmeplate`; `temperatursensor`; `glasskar` med 2 L vann
**Kjemikalier.**
- `Pb(NO3)2` 0,216 g i `H2O` 50 mL (13 mM)
- `KI` 0,216 g i `H2O` 50 mL (26 mM)
**Framgangsmåte → observasjon.**
1. Lag de to løsningene i hver sin beholder. → Begge er fargeløse.
2. Bland dem i kolben. → **Knallgult** bunnfall straks.
3. Varm under omrøring med plata på 300 °C til bunnfallet er borte. → Bunnfallet løses gradvis; ved 80–88 °C er løsningen **klar og nesten fargeløs**.
4. Slå av plata, og la kolben stå i ro i romtemperatur, mot lyset, til den er under 45 °C. → Fra ca. 73 °C vokser glitrende **gullflak** som daler som regn.
5. Kjøl til slutt i karet med vann til ca. 30 °C. → 0,20 g krystaller.
**Ligninger.** `Pb²⁺(aq) + 2I⁻(aq) ⇌ PbI₂(s)`
**Regneeksempel.** 0,216 g Pb(NO₃)₂ = 0,652 mmol og 0,216 g KI = 1,30 mmol gir 0,652 mmol · 461,0 = **0,30 g PbI₂**. 100 mL vann løser 0,42 g ved 100 °C, men bare 0,076 g ved 20 °C ⇒ 0,30 − 0,08 = 0,22 g krystalliserer hvis løsningen kjøles helt ned. Laben: 0,05 g ved 73 °C, 0,16 g ved 45 °C og 0,20 g ved 30 °C.
**HMS.** Blysalter er giftige, reproduksjonsskadelige og miljøfarlige. **Gjør forsøket bare i simulatoren.** **Avfall.** (Reelt: farlig avfall, tungmetaller.)
**Spørsmål.** Hvorfor blir krystallene så fine når det kjøles langsomt? → Få kim får tid til å vokse seg store. ;; Hva skjer hvis du bruker stort overskudd av KI? → Bunnfallet løses som PbI₄²⁻. ;; Er oppløsningen endoterm? → Ja, siden løseligheten øker med temperaturen.
**Feilkilder.** For mye bunnfall løser seg aldri. Rask avkjøling gir gult pulver.
**Sjekk.** s:PbI2 = 0,22 g ± 10 % ved 20 °C før varming (resten er løst) · helt løst mellom 80 og 90 °C · de første krystallene kommer igjen ved 73 ± 8 °C, ikke først når løsningen er kald · etter avkjøling til 20 °C 0,22 g ± 10 % · krystallform «gullflak».
**Kilde.** [WIKI-LOSELIGHET] (PbI₂: 0,076 g/100 mL ved 20 °C, 0,42 ved 100 °C)

## Vedlegg: stoffer som brukes

Alle stoff-ID-er i kjemikalielistene, og hvor de brukes. Lista er generert fra teksten over.

| Stoff-id | Brukes i |
|---|---|
| `(NH4)2CO3` | U05 |
| `2,4-dinitrofenylhydrazin` | E15 |
| `2-metylpropan-2-ol` | E14 |
| `AgNO3` | N12, N13, K16, E06, E11, E15 |
| `allurarodt` | N16 |
| `appelsinjuice` | E09 |
| `askorbinsyre` | E09 |
| `Ba(NO3)2` | E06 |
| `Ba(OH)2_8H2O` | E03 |
| `BaCl2_2H2O` | N07, N12, K13, E06 |
| `Br2` | E16 |
| `briljantblatt` | N16, N18 |
| `bromtymolblatt` | N11, N19, N25, K02 |
| `butansyre` | E17 |
| `Ca(OH)2` | N03, E01 |
| `CaCl2` | N07, N12, N23, E10, E17, E19 |
| `CaCO3` | N24 |
| `CH3COONa` | K05, E04 |
| `CoCl2_6H2O` | K12 |
| `Cu` | N13, E13 |
| `CuCl2_2H2O` | N07, N20 |
| `CuSO4` | N08, K07 |
| `CuSO4_5H2O` | N12, N13, N14, N21, N22, N23, K01, K07, K15, K19, E06, E11, E12, E15, U05 |
| `dekandioyldiklorid` | E20 |
| `dimetylglyoksim` | E06 |
| `eddik` | N03, N09, N10, N25, K03 |
| `eggehvite` | N21 |
| `eriokromsvart` | E10 |
| `etanol` | N21, K08, E17, E18, E19 |
| `etansyre` | K04, K05, K06, E04, E17 |
| `etansyreanhydrid` | E18 |
| `etyletanoat` | E18 |
| `Fe` | N05, N09, N13, E07, E13 |
| `Fe(NO3)3_9H2O` | E02 |
| `FeCl3_6H2O` | N12, K10, K11, E06, E18 |
| `fenolftalein` | N06, K02, K03, K04, K16, E01, E13, E20 |
| `FeSO4_7H2O` | N13 |
| `fruktose` | N22 |
| `glukose` | N22, E15, U03, U04 |
| `H2O` | N04, N06, N10, N14, N17, N18, N21, N22, N23, N25, K01, K02, K03, K07, K08, K09, K11, K12, K14, K17, K19, E01, E04, E07, E09, E14, E16, E18, E19, E20, U01, U03, U04, U06 |
| `H2O2` | N02, N18, K10, U01, U02, U05 |
| `H2SO4` | K13, E07, E12, E17, E18, U02 |
| `H3PO4` | E05 |
| `HCl` | N01, N05, N07, N10, N11, N13, N24, K02, K04, K05, K06, K09, K12, K18, E01, E04, E06, E08, E15, U01 |
| `heksan-1,6-diamin` | E20 |
| `heptan` | K15, E18 |
| `HNO3` | E02, E06 |
| `I2` | N21, K15, E09 |
| `K` | N06 |
| `K2CrO4` | K13 |
| `K2HPO4` | K16 |
| `K3[Fe(CN)6]` | E13 |
| `K4[Fe(CN)6]_3H2O` | E06 |
| `kalkvann` | N03, N08 |
| `katalase` | K10 |
| `KCl` | N07 |
| `KI` | N18, N21, K10, K15, E06, E08, E09, U01, U06 |
| `KIO3` | U02 |
| `klorin` | E08 |
| `KMnO4` | E07, E14, U03 |
| `KNatartrat_4H2O` | N22, E15 |
| `KNO3` | N12, K14 |
| `KSCN` | K11, E02, E06 |
| `lakmus` | N10 |
| `Li` | N06 |
| `LiCl` | N07 |
| `luminol` | U05 |
| `malonsyre` | U02 |
| `metanol` | K08, E17 |
| `metylenblatt` | U04 |
| `metyloransje` | E05 |
| `metylrodt` | E04 |
| `Mg` | N01, N04, N13, K05, K17, K18 |
| `MgSO4_7H2O` | E10 |
| `MnO2` | N02, K10 |
| `MnSO4_H2O` | U02 |
| `Na` | N06 |
| `Na2CO3` | N12, K09, E06, E17, U05 |
| `Na2H2EDTA_2H2O` | E10 |
| `Na2S2O3_5H2O` | K09, E08, U01, U02 |
| `Na2SO4` | N12, N19 |
| `NaCl` | N07, N12, N16, N17, K05, E13, E19 |
| `NaHCO3` | N03, N09, N10, N23, N25, U05 |
| `NaOH` | N10, N11, N12, N21, N22, K02, K03, K04, K05, K06, K11, K13, K16, E04, E05, E06, E15, E19, E20, U03, U04 |
| `NH3` | N10, K05, K19, E06, E10, E15 |
| `NH4Cl` | N23, K05, E03, E10 |
| `NiCl2_6H2O` | E06 |
| `olivenolje` | E19 |
| `oppvaskmiddel` | N18 |
| `parafin` | N08 |
| `Pb(NO3)2` | U06 |
| `pentan-1-ol` | E17 |
| `propan-1-ol` | K08, E14 |
| `propan-2-ol` | E14 |
| `propanal` | E15 |
| `propanon` | E15 |
| `rodkalsaft` | N10 |
| `rodvin` | N15 |
| `S` | N05 |
| `sakkarose` | N22 |
| `salisylsyre` | E17, E18 |
| `SiO2` | N15, N17, K10, E17 |
| `sitronsyre` | N23 |
| `sjovann` | N25, K16 |
| `solsikkeolje` | N21, E16 |
| `SrCl2_6H2O` | N07 |
| `stivelse` | N21, U02 |
| `stivelseslosning` | E08, E09, U01 |
| `sykloheksan` | E16, E20 |
| `sykloheksen` | E16 |
| `tartrazin` | N16 |
| `triolein` | E19 |
| `tymolftalein` | E05 |
| `universalindikator` | N04, N10 |
| `Zn` | N13, N23, E13 |
| `ZnSO4_7H2O` | N13, E06, E11 |
