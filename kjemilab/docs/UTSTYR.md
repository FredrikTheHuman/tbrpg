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
