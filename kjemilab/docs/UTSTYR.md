# Utstyr – felles liste for labverden, 3D-modeller og UI

Kontrakt mellom `lab/catalog.ts` (EquipmentDef), `render/equipment` (GLB fra Blender) og håndboken.
ID-er er ASCII. Glass med profil lages av `lab/profiles.ts` + glass-skyggeleggeren, resten er noder i `public/assets/utstyr.glb`.
Nodenavn i GLB = modellnavn. Ankere er tomme noder `<modell>.<anker>` og eksporteres også til `src/lab/anchors.ts`
(`ANCHORS[modell][anker] = [x, y, z]` i meter, lokalt, underside av modellen i y = 0).

## Beholdere med profil (Mixture)
| id | navn | størrelser |
|---|---|---|
| begerglass | Begerglass | 50, 100, 250, 400, 600 mL |
| erlenmeyerkolbe | Erlenmeyerkolbe | 100, 250, 500 |
| reagensror | Reagensrør | 16 × 160 mm |
| malesylinder | Målesylinder | 10, 25, 50, 100, 250 |
| malekolbe | Målekolbe | 50, 100, 250, 500 |
| rundkolbe | Rundkolbe | 100, 250 |
| sugekolbe | Sugekolbe | 250 |
| byrette | Byrette | 50 |
| skilletrakt | Skilletrakt | 250 |
| urglass, petriskal, inndampingsskal, digel | Urglass, Petriskål, Inndampingsskål, Digel | – |
| glasskar | Glasskar (vannbad, isbad, oppsamling) | 3 L, 20 cm diameter |
| kalorimeter | Isoporkopp-kalorimeter med lokk | 200 |
| kyvette | Kyvette 1 cm | 4 |
| u-ror | U-rør for elektrolyse | 100 (egen modell, to søyler) |
| gassproyte | Gassprøyte | 100 (bare gass) |
| reagensflaske | Reagensflaske med etikett (det kjemikalieskapet setter fram) | 100, 500 |
| morter | Morter med pistill | 150 |

## Modeller i utstyr.glb
| modell / id | navn | ankere |
|---|---|---|
| stativ | Stativ med stang (55 cm) | stang_bunn, stang_topp |
| byretteklemme | Byretteklemme (dobbel) | stang, holder |
| klemme | Stativklemme | stang, kjeft |
| stativring | Ring til stativ | stang, senter |
| reagensrorstativ | Reagensrørstativ, 6 hull | hull1 … hull6 |
| trefot | Trefot med keramisk nett | topp, under |
| bunsenbrenner | Bunsenbrenner med slange | flamme, luftring, slange |
| varmeplate | Varmeplate med magnetrører | topp, display, bryter_varme, bryter_ror |
| rorermagnet | Rørermagnet | – |
| vekt | Vekt 0,01 g | skal, display, tara |
| termometer | Termometer (væske i glass, −10–110 °C) | kule, topp |
| temperatursensor | Digital temperatursensor | spiss, display |
| phmeter | pH-meter (apparat) | display, kabel |
| phelektrode | pH-elektrode | spiss, kabel |
| konduktivitetsmaler | Ledningsevnemåler | display, spiss, kabel |
| multimeter | Multimeter | display, pluss, minus |
| stromforsyning | Strømforsyning 0–12 V | display, pluss, minus, bryter |
| elektrode | Elektrodestang (materiale = state.sub: Cu, Zn, C, Pt, Fe, Ag, Pb, Ni, Mg, Al) | klemme, bunn |
| saltbro | Saltbro (KNO3) | venstre, hoyre |
| lyspaere | Lyspære i sokkel | pluss, minus, lys |
| trakt | Trakt med filterpapir | munn, stilk |
| buchnertrakt | Büchnertrakt | munn, stilk |
| liebigkjoler | Liebigkjøler | inn, ut, vann_inn, vann_ut |
| destillasjonsbro | Destillasjonshode m/ termometerhylse | kolbe, kjoler, termometer |
| gummipropp | Gummipropp med glassrør | rør_ut, bunn |
| spatel, glasstav, pinsett, digeltang | Spatel, Glasstav, Pinsett, Digeltang | spiss, grep |
| drapeteller | Dråpeteller | spiss |
| pipette | Helpipette med pipettefyller (10, 25 mL) | spiss |
| sproyteflaske | Sprøyteflaske med destillert vann | spiss |
| fyrstikk, treflis, lighter | Fyrstikk, Treflis, Lighter | flamme, grep |
| flammetrad | Platinatråd for flammetest | spiss, grep |
| lakmuspapir, phpapir | Lakmuspapir (rødt/blått), Universalindikatorpapir | spiss |
| kromatografipapir, tlcplate | Kromatografipapir, TLC-plate | bunn, topp |
| spektrofotometer | Kolorimeter/spektrofotometer | kyvette, display |
| uvlampe | UV-lampe | lys |
| stoppeklokke | Stoppeklokke | display |
| telys, stearinlys, alkoholbrenner | Telys, Stearinlys, Spritbrenner | flamme |
| hoffmannapparat | Hofmanns spaltingsapparat (elektrolyse av vann) | pluss, minus, ror_h2, ror_o2 |
| magnet | Stavmagnet | – |
| verneskjold | Vernebriller og hansker (pynt/HMS) | – |

## Strømlære og elektrokjemi (egen gruppe i skapet: «Elektrisitet»)
Labverden: `src/lab/catalog-strom.ts` + `src/lab/circuits.ts`. Modeller: `public/assets/utstyr-strom.glb` (egen fil, lastes når noe herfra tas fram).
Alle komponenter står på liten sokkel med to kontakter (`pluss`/`minus` eller `a`/`b`), slik at bananplugg og krokodilleklemme passer.
| modell / id | navn | størrelser / tilstand | ankere |
|---|---|---|---|
| batteri | Batteri i holder | 1,5 V (AA), 4,5 V, 9 V; indre motstand, kapasitet, utladning | pluss, minus |
| motstand | Motstand | 1, 10, 22, 47, 100, 220, 330, 470 Ω, 1, 2,2, 4,7, 10 kΩ; riktige fargeringer, maks effekt | a, b |
| skyvemotstand | Skyvemotstand | 0–100 Ω, løper state.andel | a, b, loper |
| bryter | Knivbryter | state.pa | a, b, hendel |
| trykknapp | Trykknapp | state.pa mens den holdes | a, b |
| vendebryter | Vendebryter | state.stilling | felles, a, b |
| lyspaere | Lyspære i sokkel (finnes fra før) | 2,5 V, 6 V, 12 V; glødetråd med temperaturavhengig motstand, ryker ved overspenning | pluss, minus, lys |
| led | Lysdiode | rød, gul, grønn, blå, hvit; terskelspenning, ryker uten formotstand | pluss, minus, lys |
| diode | Diode | – | pluss, minus |
| elmotor | Elektrisk motor | 1,5–6 V likestrøm; turtall, motspenning, retning etter polaritet | pluss, minus, aksel |
| propell | Propell | settes på akselen; last og luftstrøm | nav |
| summer | Summer | 1,5–6 V, lyd | pluss, minus |
| sikring | Sikring | 0,5 A, 1 A, 2 A; ryker | a, b |
| kondensator | Kondensator | 1000 µF, 4700 µF, 1 F | pluss, minus |
| spole | Spole med jernkjerne (elektromagnet) | 200, 600 vindinger; løfter binders | a, b, kjerne |
| kompass | Kompass | nåla følger magnetfelt fra ledning, spole og magnet | – |
| solcelle | Solcelle | lysnivå | pluss, minus |
| haandgenerator | Håndgenerator | sveivfart | pluss, minus, sveiv |
| varmespiral | Varmespiral (dyppkoker) | varmer væsken den står i, P = UI | a, b, spiral |
| ldr, termistor | Lysfølsom motstand, NTC-termistor | lys / temperatur | a, b |
| binders | Skål med binders | til elektromagneten | – |
Multimeteret har stilling V, A, mA og Ω. I A og mA skal ledningen i ankeret `pluss_a` / `pluss_ma`.
Elektroder kan holdes i `klemme` på `stativ` og senkes i en hvilken som helst beholder. Gass over en elektrode samles i vannfylt, omvendt reagensrør eller målesylinder.
