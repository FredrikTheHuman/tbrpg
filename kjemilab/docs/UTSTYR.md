# Utstyr – felles liste for labverden, 3D-modeller og UI

> Kjente feil og ønsker til grafikk og UI står i [KJENTE-FEIL.md](KJENTE-FEIL.md). Den som eier src/render, src/ui eller src/main.ts, leser den først.

Kontrakt mellom `lab/catalog.ts` (EquipmentDef), `render/equipment` (GLB fra Blender) og håndboken.
ID-er er ASCII. Glass med profil lages av `lab/profiles.ts` + glass-skyggeleggeren, resten er noder i `public/assets/utstyr.glb`.
Nodenavn i GLB = modellnavn. Ankere er tomme noder `<modell>.<anker>` og eksporteres også til `src/lab/anchors.ts`
(`ANCHORS[modell][anker] = [x, y, z]` i meter, lokalt, underside av modellen i y = 0).

## Beholdere med profil (Mixture)
| id | navn | størrelser |
|---|---|---|
| begerglass | Begerglass | 50, 100, 250, 400, 600 mL |
| erlenmeyerkolbe | Erlenmeyerkolbe | 100, 250, 500 |
| reagensror | Reagensrør | 16 × 160 mm, `10x75` (lite rør som går ned i en kolbe) |
| malesylinder | Målesylinder | 10, 25, 50, 100, 250 |
| malekolbe | Målekolbe | 50, 100, 250, 500 |
| rundkolbe | Rundkolbe | 100, 250 |
| sugekolbe | Sugekolbe | 250 |
| byrette | Byrette | 50 |
| skilletrakt | Skilletrakt | 250 |
| urglass, petriskal, inndampingsskal, digel | Urglass (med løst filterpapir: `papir`), Petriskål (sporet `bad` tar ei flaske og fanger det som renner over), Inndampingsskål, Digel | – |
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
| varmeplate | Varmeplate med magnetrører | topp, display, bryter_varme, bryter_ror, nett |
| rorermagnet | Rørermagnet | – |
| vekt | Vekt 0,01 g | skal, display, tara, nett |
| termometer | Termometer (væske i glass, −10–110 °C) | kule, topp |
| temperatursensor | Digital temperatursensor | spiss, display |
| phmeter | pH-meter (apparat) | display, kabel, nett |
| phelektrode | pH-elektrode | spiss, kabel |
| konduktivitetsmaler | Ledningsevnemåler | display, spiss, kabel |
| multimeter | Multimeter | display, pluss, minus |
| stromforsyning | Strømforsyning 0–15 V | display, pluss, minus, bryter, nett |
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
| pipette | Helpipette med pipettefyller (1, 5, 10, 25 mL) | spiss |
| sproyteflaske | Sprøyteflaske med destillert vann | spiss |
| fyrstikk, treflis | Fyrstikk, Treflis | flamme, grep |
| lighter | Lighter | flamme, grep, slange |
| flammetrad | Platinatråd for flammetest | spiss, grep |
| lakmuspapir, phpapir | Lakmuspapir (rødt/blått), Universalindikatorpapir | spiss |
| kromatografipapir, tlcplate | Kromatografipapir, TLC-plate | bunn, topp |
| spektrofotometer | Kolorimeter/spektrofotometer | kyvette, display, nett |
| uvlampe | UV-lampe | lys, nett |
| stoppeklokke | Stoppeklokke | display |
| telys, stearinlys, alkoholbrenner | Telys, Stearinlys, Spritbrenner | flamme |
| hoffmannapparat | Hofmanns spaltingsapparat (elektrolyse av vann) | pluss, minus, ror_h2, ror_o2 |
| magnet | Stavmagnet | – |
| vernebriller | Vernebriller og hansker (pynt/HMS), modellfil `verneskjold` | – |
| verneskjold | Verneskjold: klar plate på to føtter (bygd i `src/render/equipment-grep.ts`) | – |
| tusj, sandpapir, torkepapir | Tusj, sandpapir, tørkepapir til håndgrepene (bygd samme sted) | – |
| bomullsdott | Dott i en åpning: `bomull`, `glassull` (bygd samme sted) | – |

## Strømlære og elektrokjemi (egen gruppe i skapet: «Elektrisitet»)
Labverden: `src/lab/catalog-strom.ts` + `src/lab/circuits.ts`. Modeller: `public/assets/utstyr-strom.glb` (egen fil, lastes når noe herfra tas fram).
Alle komponenter står på liten sokkel med to kontakter (`pluss`/`minus` eller `a`/`b`), slik at bananplugg og krokodilleklemme passer.
Ankere og mål legges i `src/lab/anchors.ts` (som ellers) eller i `src/lab/anchors-strom.ts` (samme form: `ANCHORS_STROM`, `ANCHOR_DIRS_STROM`, `MODELL_INFO_STROM`).
Fila finnes med foreløpige mål; modellskriptet kan skrive over den. Labverdenen bruker ankrene til kontaktpunkter, magnetfelt og plassering.

| modell / id | navn | størrelser (`storrelse`) | ankere |
|---|---|---|---|
| batteri | Batteri i holder | `1.5` (AA), `4.5`, `9` V; indre motstand, kapasitet, utladning | pluss, minus |
| motstand | Motstand | `1 10 22 47 100 220 330 470 1k 2k2 4k7 10k` Ω; riktige fargeringer, maks 2 W | a, b |
| skyvemotstand | Skyvemotstand | 0–100 Ω, løper `state.andel` (0 = løperen ved a) | a, b, loper |
| bryter | Knivbryter | – | a, b, hendel |
| trykknapp | Trykknapp | – | a, b |
| vendebryter | Vendebryter | – | felles, a, b |
| lyspaere | Lyspære i sokkel (finnes fra før) | `2.5`, `6`, `12` V | pluss, minus, lys |
| led | Lysdiode | `rød gul grønn blå hvit` | pluss, minus, lys |
| diode | Diode | – | pluss, minus |
| elmotor | Elektrisk motor | 1,5–6 V likestrøm | pluss, minus, aksel |
| propell | Propell | settes i sporet `aksel` på motoren | nav |
| summer | Summer | 1,5–6 V | pluss, minus |
| sikring | Sikring | `0.5`, `1`, `2` A | a, b |
| kondensator | Kondensator | `1000`, `4700` µF, `1F` | pluss, minus |
| spole | Spole (elektromagnet) | `200`, `600` vindinger; løs jernkjerne `state.kjerne` | a, b, kjerne |
| kompass | Kompass | – | naal |
| solcelle | Solcelle | – | pluss, minus |
| haandgenerator | Håndgenerator | – | pluss, minus, sveiv |
| varmespiral | Varmespiral (dyppkoker) | henges ned i væsken; 5 Ω | a, b, spiral |
| ldr | Lysfølsom motstand (LDR) | – | a, b |
| termistor | NTC-termistor, 1 kΩ ved 25 °C, på lang tynn føler som kan stå i væske | – | a, b, spiss |
| binders | Skål med binders | – | topp |
| frukt | Frukt eller potet (elektrolytt til sitronbatteri) | `sitron`, `appelsin`, `eple`, `potet` | hull1, hull2 (der elektrodene stikkes ned) |
| elektrodeholder | Elektrodeholder: lokk med to klemmer, ligger på et begerglass | – | a, b (gjennomføringene), bunn |

### Tilstand grafikken leser
Alle felt ligger i `LabObject.state`. Strøm i A, spenning i V, temperatur i °C. For komponenter er `I` positiv når strømmen går inn i `pluss`/`a` og ut av `minus`/`b`,
og `U` er spenningen på `pluss`/`a` minus `minus`/`b`. For kilder (batteri, solcelle, håndgenerator, strømforsyning) er `I` positiv når kilden leverer strøm.
Verdiene oppdateres 5–10 ganger i sekundet, så grafikken må glatte dem. `rok: true` betyr ødelagt (brent av, brent sikring); `nullstill` setter inn en ny.

| id | felt |
|---|---|
| **alle** | `I`, `U`, `rok`; der det gir mening `T` (°C) og `royk` 0–1 (røyk akkurat nå) |
| **batteri** | `rest` 1 → 0 (ladning igjen), `Ri` |
| **motstand** | `T` 20 → ca. 350 °C, `royk`, `rok`; motstanden står i `storrelse` |
| **skyvemotstand** | `andel` 0–1 (løperens plass fra a mot b), `T` |
| **bryter, trykknapp** | `pa` true = sluttet |
| **vendebryter** | `stilling` `'a'` eller `'b'` |
| **lyspaere** | `lyser` 0–1,6 (1 = normal lysstyrke), `T` (glødetråden, °C), `rok` |
| **led** | `lys` 0–1,5 (1 = 20 mA; logaritmisk mot svak strøm, så 0,1 mA gir 0,07), `rok` |
| **elmotor** | `rpm` med fortegn (positiv = mot klokka sett mot akselen, altså forfra), `T`, `rok`; propellen er barn i sporet `aksel` |
| **propell** | `rpm` (samme som motoren), `luft` (lufthastighet, m/s, med fortegn) |
| **summer** | `lyd` 0–1, `hz` |
| **kondensator** | `U` = spenningen over den, `ladning` (C), `rok` (sprukket) |
| **spole** | `B` (T ved polen, med fortegn), `kjerne` true/false, `binders` (antall som henger i kjernen) |
| **binders** | `antall` igjen i skåla |
| **kompass** | `vinkel` (rad): nålas dreining om +y i forhold til huset. 0 = nordenden peker mot −z i husets eget system. Ferdig dempet og svingt, så ingen ekstra glatting |
| **solcelle** | `lys` 0–1 (innstilt lys) |
| **haandgenerator** | `fart` (omdreininger per sekund, −3 til 3) |
| **varmespiral** | `T` (overflaten), `glod` 0–1 |
| **ldr, termistor** | `R` (Ω), `lys` 0–1 / `T` |
| **frukt** | innhold som `Mixture` (saften) |
| **elektrodeholder** | elektrodene er barn i sporene `a` og `b`; `dybde` (m under lokket) |
| **elektrode** | `sub`, `storrelse` `strimmel` (100 × 15 × 1 mm), `plate` (100 × 40 × 1 mm), `spiker` (100 × 4 mm), `galvanisert` (spiker med sink), `blyant` (stift, 100 × 2 mm), `trad` (100 × 1 mm); `I` (positiv = anode), `E` (V mot SHE), `dybde` (m nedsenket, fra spissen), `belegg` (mol per stoff), `gass` `{ sub, mLs }` eller null, `krok` true når den står i isolert, bøyd holder og peker opp fra bunnen (se under) |
| **multimeter** | `modus` `V`, `mV`, `mA`, `A`, `ohm`; `rok` = sikringen er brent. Avlesningen har enhet V, mV, mA, A, Ω, kΩ eller MΩ, og teksten «O.L» når måleren er utenfor området |
| **stromforsyning** | `pa`, `U` (innstilt), `Uut` (faktisk), `I`, `Imaks`, `begrenset` |
| **reagensror, malesylinder i sporet oppsamling** | `invertert`, `over` = id-en til elektroden den står over |
| **gummipropp i U-rør** | sporene `propp_venstre`, `propp_hoyre` |

### Ledninger
`Tube.kontaktFra` / `kontaktTil` er ankernavnet ledningen sitter i (`pluss`, `minus`, `a`, `b`, `loper`, `felles`, `klemme`, `pluss_a`, `pluss_ma`).
`polFra`/`polTil` settes fortsatt når kontakten er en pluss eller minus. `Tube.A` er strømmen fra `fra` til `til`.
`EquipmentDef.kontakter` lister kontaktene som kan velges. På multimeteret følger ledningen i `pluss` innstillingen: grafikken setter den i `pluss_a` i stilling A og i `pluss_ma` i stilling mA.
`kontaktpunkt(w, id, kontakt)` i `lab/circuits.ts` gir kontaktens plass og retning i verden, også for en elektrode med `krok` (der sitter klemmen oppe ved glasskanten).

### Elektroder i beholdere
- I sporet `i`: henger på glasskanten. I `klemme` på `stativ`: høyden styres av klemmas `hoyde`, og `sving` dreier klemma om stanga. I `elektrodeholder`: `dybde`.
- En elektrode er bare med i kretsen når spissen er under væskeflaten. Arealet følger `dybde`.
- Gassoppsamling: sett et reagensrør eller en målesylinder på elektroden (`plasser` med `i: <elektrode>`), eller i sporet `oppsamling` på begeret. Røret fylles med
  løsningen, snus og settes over elektroden, som da får `krok: true`: den står loddrett med spissen opp inne i røret, og ledningen går i en isolert bøyle langs bunnen og over glasskanten.
  `krokbane(w, id)` i `lab/circuits.ts` gir punktene for bøylen.

### Grafikken (`src/render/equipment*.ts`)
Skrevet for den som kobler labverdenen til scenen. Prøvesidene `dev/utstyr.html` (én modell) og `dev/utstyr-scener.html` (hele oppsett) bruker det samme.

```ts
const kat = await loadEquipment({ rot, renderer });         // utstyr.glb. utstyr-strom.glb hentes første gang noe herfra lages
await kat.hent('utstyr-strom');                             // valgfritt: hent den på forhånd, f.eks. når skapet «Elektrisitet» åpnes
const i = kat.make(modell, state, { storrelse });           // tomt til fila er lastet; i.naarKlar(fn) kalles når modellen er på plass
i.update(state, avlesning, dt, { storrelse, visuell, … });  // hvert bilde
const k = makeCable(fra.anker('pluss')!, til.anker('a')!);  // velger sikkerhetsplugg, stablebar plugg eller krokodilleklemme selv
const k2 = makeCable(a, b, 0.3, 'ledning', { benk: kabelgulv(alle) }); // alle = instansene på benken: ledningen legger seg over stativfot og sokler
const b = makeKrok(krokbane(w, id), farge); b.klemme;       // bøylen under en elektrode i et oppsamlingsrør; klemma festes i b.klemme
```

**Gasslange og nettledning.** `src/render/scene/faste.ts` tegner en gasslange fra hver bunsenbrenner (ankeret `slange`) til et eget utløp på en av gasskranene, og en nettledning fra alt
som har ankeret `nett`, over bakkanten av benken. Modellen lager bare strekkavlasteren (`nettkabel` i `tools/blender/utstyr_varme.py`). Det som går på batteri, har ikke ankeret. Slangene er ikke
med i labverdenen, og kan verken velges eller stå i veien. Veien regnes ut i `scene/legging.ts` når noe er flyttet, og håndtaket på kranen (`rom.settKran`) står åpent mens brenneren er tent.

**Kjøleren.** `Faste` tegner også to klare vannslanger til hver `liebigkjoler` som er satt opp: fra vannkrana til `vann_inn` nederst, og fra `vann_ut` øverst og ned i vasken (`leggVann`
i `scene/legging.ts`, materialet i `scene/vannslange.ts`). Når `state.vann` er på, fylles slangen inn, så kappa, så slangen ut, og så renner det i vasken. `src/lab/kjoling.ts` gir
tilstanden `allonge` (lengden på det bøyde glassrøret fra kjøleren og ned i forlaget, m; mangler når det ikke er plass), og `kjolertut(o)` er punktet det drypper fra. `src/lab/stotte.ts` lar
en klemme som står ledig alene på et stativ, gripe om kjøleren: `klemme.state.stotter` er id-en til kjøleren, og `slapp` er satt når eleven har flyttet klemma selv. Klemma er fortsatt ikke
forelder til kjøleren. Spør `griperKjoler(w, klemme)`.

**Filtrering.** Glasset under en trakt settes slik at tuppen av stilken berører veggen (`veggVed`, `STILK` i `catalog.ts`), og filtratet renner ned langs den. Er det en ledig glasstav framme og
filterpapir i trakta, helles det langs staven: `act.data.stav` er punktet væska forlater den i. `trakt.state.fuktet` er satt når papiret er fuktet med sprøyteflaska.

| Felt i konteksten | når |
|---|---|
| `montert` | propell i sporet `aksel`: true. Løs propell legges flatt på benken |
| `flate` | varmespiral i beholder: høyden til væskeflaten over modellens origo (m); null = i luft. Styrer konveksjonsstripene |
| `kant` | elektrode i sporet `i`: `{ x, y }` fra elektroden til midten av glasskanten (m, langs elektrodens +x og over spissen). Strimler, plater og tråder bøyes over kanten, og ankeret `klemme` følger med. Ikke i klemme, holder eller krok |
| `prover` | smeltepunktapparat: hva lupa viser for `ror1`–`ror3`, fra `kapillarprove(state, visuell)`; null = tomt hull |
| `uv` | TLC-plate: 0–1, hvor sterkt en tent 254 nm-lampe lyser på plata |

- `i.lys` = `{ farge, styrke, punkt }` når pæra eller lysdioden lyser, ellers null. Scenen kan sette et punktlys der.
- `pluss` på multimeteret flytter seg til `pluss_a` / `pluss_ma` etter `modus`, så ledningen må ha `update()` når innstillingen endres.
- Elektrodemodellen er 120 mm, 20 mm lengre enn i labverdenen, så det er plass til klemme og ledning øverst. Med `krok: true` er den 100 mm og isolert nederst.
- Perlene som sitter på elektroden, tegnes av modellen (`gass.mLs`). De frie boblene lages av `effects/bobler.ts` med `kilde: 'elektrode'`. I et omvendt oppsamlingsrør legges
  de i en gruppe under rørets `group` som snur tilbake (`position.y` = rørets høyde, `rotation.x` = π), se `dev/utstyr-scener.ts`.
- Røyk (`royk`) og lyd (`lyd`, `hz`) lages av scenen.

Tilstandsfelt lagt til i strømkontrollen: `byttet` og `rorgass` (Hofmann-apparat med byttede poler og hvilken gass hvert rør har), `masse0` (`{sub, g}`) og `taert` (elektrode som er løst opp).

## Ekstrautstyr (`utstyr-ekstra.glb`)
Labverden: `src/lab/catalog-ekstra.ts`. Modeller: `public/assets/utstyr-ekstra.glb` (egen fil, pakket med meshopt, lastes når noe herfra tas fram). Ankere: `src/lab/anchors-ekstra.ts`.
Bygges med `tools/blender/utstyr.py --sett ekstra`, som ikke rører de andre pakkene. Oppførsel: `src/render/equipment-ekstra.ts`.

| modell / id | navn | størrelser eller spor | ankere |
|---|---|---|---|
| smeltepunktapparat | Smeltepunktapparat | sporene `ror1`, `ror2`, `ror3` tar kapillarrør | ror1, ror2, ror3, lupe, display, start, nett |
| kapillarror | Kapillarrør | 100 mm, 1,06 mm² innvendig, rommer 0,1 mL | bunn, grep |
| vannplante | Kvist av hornblad, 7 cm og 1,0 g | går ned i reagensrør og beger med snittflaten opp | boble, bunn, grep |
| foliehylse | Hylse av aluminiumsfolie | settes i sporet `hylse` på et reagensrør på 16 × 160 mm | bunn, grep |
| plantelampe | Plantelampe, 18 W hvit LED | – | lys, bryter, dimmer, nett |
| matholder | Nål i kork på folieskål | sporet `naal` tar mat | naal, flamme, grep |
| mat | Mat å brenne | `cashewnott` (halv, 0,5 g), `peanott` (0,65 g), `potetgull` (1,7 g), `knekkebrod` (1,6 g) | feste, flamme, grep |
| dryppebrett | Dryppebrett med 12 brønner | hver brønn er en egen beholder, se under | bronn1, bronn12, topp |
| metallstrimmel | Metallstrimmel med to kontakter | metallene fra `elektrode`, i `state.sub` | a, b, strimmel |
| torkeskap | Tørkeskap 40–200 °C | sporene `hylle1`, `hylle2` | display, hylle1, hylle2, dor, foler, nett |
| eksikkator | Eksikkator med silikagel | sporet `plate` | plate, lokk |
| analysevekt | Analysevekt 0,001 g, 220 g | sporet `skal` | display, tara, skal, dor, nett |

`tlckammer` er et glass med profil (62 mm lysning, 105 mm høyt) og sporet `i`. Lokket er modellen `tlclokk`, som kammeret tegner selv når `state.lokk` er sann (`EquipmentDef.lokkmodell`). `uvlampe` har fått bølgelengden 254 nm og sporet `under` til en TLC-plate. `lighter` har fått festepunktet `slange`.

**Brønnene.** Når `dryppebrett` tas fram, lager labverdenen også `<id>_1` til `<id>_12` (type `dryppbronn`, 1 mL), nummerert fra venstre med bakerste rad først. De er vanlige beholdere:
`{ a: 'tilsett', til: 'brett_3', hva: … }`. De sitter fast (`World.sitterFast`), flyttes og ryddes bort sammen med brettet, og er ikke med i utstyrslista.

**Dør og lokk.** Sporene i `torkeskap`, `eksikkator`, `analysevekt` og `tlckammer` har `stengt` (`SlotDef`): grunnen til at det er lukket. Da går det verken å sette noe inn eller ta noe ut, før `dor` eller `lokk` er åpnet.

**Overflater som regnes ut i materialet.** Kork (`kork`) og krøllet folie (`alu_folie:krollet`) ligger i `src/render/equipment-material.ts`, og de fire slagene mat med brenning, glør og aske i `matmateriale` i `src/render/equipment-ekstra.ts`. Modellene har bare hovedformen.

## Det klasserommet har (`utstyr-fag.glb`)
Labverden: `src/lab/catalog-fag.ts`, `src/lab/gripe.ts` (pinsetten) og `src/lab/skrive.ts` (blyant og linjal). Ankere: `src/lab/anchors-fag.ts`. Bygges med `tools/blender/utstyr.py --sett fag`. Oppførsel: `src/render/equipment-fag.ts`, trykk: `src/render/equipment-trykk-fag.ts`.

| id | navn | størrelser eller spor | ankere |
|---|---|---|---|
| leirtrekant | Leirtrekant | ligger på trefot eller stativring, sporet `digel` | digel, hviler, grep |
| propp | Gummipropp uten hull | `reagensror` 15 mm, `malekolbe` 18 mm, `flaske` 24 mm, `kolbe` 32 mm. Får størrelsen som passer når den settes i | topp, grep |
| reagensrorklype | Reagensrørklype av tre | settes i sporet `klype` på et reagensrør | kjeft, grep |
| kolbeklemme | Trefingret klemme, 22 cm lang | sporene `kjeft` og `under`, som `klemme` | stang, kjeft |
| laboratorieloft | Laboratorieløft 15 × 15 cm | sporet `topp`, `hoyde` 0,06–0,25 m | topp, under, grep |
| blyant | Blyant | – | spiss, grep |
| linjal | Stållinjal 30 cm | – | null, grep |
| ark | Hvitt ark, A5 (210 × 148 mm) | `blankt`, `kryss` (svart tusjkryss på 5 cm). På stativet: sporet `ark` på fotplata | – |

`vekt` har fått størrelsen `0.001` (tre desimaler, høyst 320 g), og `elektrode` størrelsen `krok`: karbonstav på isolert, bøyd ledning. Den går bare ned i begerglass og glasskar.

**Ark.** Et ark er aldri i veien: glass og stativer settes oppå uten kollisjon og uten å løftes, og flere kan stå på samme ark. Bare to ark kan ikke ligge oppå hverandre. `plasser` et glass på et ark flytter glasset til midten av arket, og `plasser` arket på et glass skyver det inn under glasset. Drar man arket, blir glassene stående. Vilkåret `{ t: 'kryss', obj: 'kolbe', synlig: false }` er sant når krysset under kolben ikke lenger synes rett ovenfra (`src/lab/ark.ts`).

**Modell etter størrelse.** `pipette` på 1 og 5 mL har modellen `pipette_liten`, og `pinsett` `lang` (25 cm) har `pinsett_lang`. Begge har ankerne `spiss` og `grep`. `EquipmentDef.modeller` peker fra størrelse til modell. Bruk `modellAv(o)` i `src/lab/catalog.ts`, ikke `def.modell`, når du trenger mål eller ankere for en bestemt ting.

| id | hva grafikken leser |
|---|---|
| **laboratorieloft** | `hoyde` (m). Saksene, spindelen og toppen følger med, og det som står på toppen flyttes av `worldPose` |
| **leirtrekant** | trefoten skjuler trådnettet mens trekanten ligger på den (`Kontekst.utenNett`) |
| **propp**, **reagensrorklype** | `Kontekst.holdt`: åpningen proppen sitter i, og ytre mål på røret klypa griper om, m |
| **kromatografipapir**, **tlcplate** | `linje` (startlinja er tegnet) og `frontmerke` (cm fra kanten). Startlinja vises også når det er satt noe på arket |
| **ark** | `storrelse`. Arket er bygd i `src/render/equipment-ark.ts` og ligger ikke i en GLB. På benken får det lyset og skyggene plata har; løftet eller på fotplata lyses det som resten av utstyret |
| **elektrode** `krok` | uten beholder ligger ledningen langs staven. I et glass går den over kanten, som for `state.krok` på strimler |

### Feltene grafikken leser, og hva motoren fyller
«Styres» settes av brukeren i panelet. Resten regnes ut i labverdenen: `stegEkstra` i `src/lab/ekstra.ts` kaller én funksjon per type hvert steg, etter varmen og før blandingene. Uten verdi står utstyret stille på startverdien, og ingenting stopper opp.

| id | styres | regnes ut av motoren |
|---|---|---|
| **smeltepunktapparat** | `pa`, `start` (30–300 °C), `fart` (tekst: `'1'`, `'2'`, `'5'`, `'10'` °C per minutt), `kjor` | `T` (°C, vises med én desimal). Raskt til `start`, venter der til `kjor`, så `fart`. Kapillarrørene i `ror1`–`ror3` får blokka som omgivelser (`rt.rom`). `src/lab/smeltepunkt.ts` |
| **kapillarror** | – | Lupa og røret leser innholdet (`Mixture`). Høyden er samlet volum / 0,0106 cm², og smeltet andel er væskevolum / samlet volum. `hell` fra et glass med tørt stoff tar bare det som trengs til 3 mm. Motoren setter `smeltStart` og `smeltSlutt` (°C, slik eleven leser dem av) og sier fra. Smeltingen av blandinger regnes i `src/chem/smelting.ts`. Feltene `mm`, `smelt`, `farge` og `tilstand` går foran innholdet hvis noen setter dem |
| **vannplante** | – | `bobler` (antall per minutt, 0–240) og `helse` (1 = frisk, 0 = brun). Boblene stiger fra ankeret `boble` og tegnes av scenen, bare når ankeret er under vannflaten. Hver boble er 1,4 mm vid, omtrent 1,4 µL. CO₂ og O₂ flyttes i blandingen planten står i, så pH og farge følger av kjemien. `gram` (1) er massen. `src/lab/fotosyntese.ts` |
| **plantelampe** | `pa`, `lysstyrke` 0,05–1, `retning` `'hoyre'` eller `'venstre'` | Lyset på en ting: `plantelys(w, id)` i `src/lab/plantelys.ts`, i µmol fotoner/m² s. Avtar med avstanden, er 0 bak foliehylse og er skilt fra UV-feltet `lys`. Med full styrke gir den rundt 350 i et rør 20 cm unna. 2,5 µmol/J er et anslag. N28 regner 600–700 som metning. Glass og vann imellom demper ikke lyset i denne funksjonen |
| **foliehylse** | – | ingen felt. Den er barn i sporet `hylse` |
| **mat** | `tent` | `brenselG` (brennbart igjen, g; starter på masse − rest), `glor` (glør uten flamme), og `tent: false` når den er brent ut. Bruning og forkulling følger `brenselG / brennbart(storrelse)`. `rest` leses bare når `brenselG` mangler. `brensel` er sorten. Regnes ut i `src/lab/mat.ts` |
| **metallstrimmel** | `sub` | `I`, `U`, `T` (gløder fra ca. 520 °C). Mellom kontaktene: 67 mm, tverrsnitt 15 mm². `LAG` i `src/lab/strom-komponenter.ts` |
| **torkeskap** | `pa`, `mal` (40–200 °C), `dor` | `T` (°C). Det som står på hyllene, får lufta i skapet som omgivelser (`rt.rom`) og viftas trekk. `src/lab/torking.ts` |
| **eksikkator** | `lokk` | `torkemiddel` 1 → 0 (oransje → grønn). Med lokket på er lufta rundt det som står på plata, tørr. Utenfor tar vannfrie salter opp fuktighet fra romlufta (`fuktopptak-…` i `src/chem/data/reactions/spalting.ts`). `src/lab/torking.ts` |
| **analysevekt** | `dor`, knappen «Nullstill» | `vis` (g, tre desimaler), `brutto` og `tara`. Åpen dør gir trekk på noen milligram, og varme prøver veier for lite. Når døra er åpen, vises ikke tegnet for stabil verdi. `src/lab/torking.ts` og `instruments.ts` |
| **tlckammer** | `lokk` | metning med damp, om det trengs |
| **uvlampe** | `pa`, `nm` `'254'` eller `'365'` | Bare 254 nm får TLC-plata til å lyse og viser flekker med `uv: true`, både i grafikken og i `instruments.ts` (nærmere enn 0,35 m) |
| **tlcplate** | – | `front` (cm) og `flekker` med `Rf` og `y`. Rf avhenger av løpemidlet i glasset og regnes ut mens fronten stiger. `src/lab/kromatografi.ts` |
| **elektrode** av Al | – | Etter eloksering: `belegg.Al2O3` (mol), `eloks` (`stoff` i porene, `tett` 0–1, `h`, `A`) og `farget` (lineær `[r, g, b]`), som er fargen på oksidlaget når det har tatt opp fargestoff. `src/lab/eloksering.ts` |
| **lighter** | `gass` (slipper gass uten flamme) | gass gjennom slangen: `tubes[].mLs`. `koble` med `med: 'slange'` går fra lighteren til en beholder, en gassprøyte eller en gummipropp. Regnes ut i `src/lab/lightergass.ts` |

### Glass i glass, bad og prøver
| Hvor | hva grafikken og UI-et leser |
|---|---|
| **lite reagensrør i kolbe** | sporet `ror`. Røret lener seg mot veggen under proppen til handlingen `{ a: 'tipp', id: <kolbe> }`. Da settes `state.veltet: true` på røret, det ligger skrått over bunnen, og innholdet renner ut i kolben. `worldPose` gir plassen i begge tilfeller |
| **rør over rør** | gass som er lettere enn luft samles i et rør som settes opp ned (`state.invertert: true`) i sporet `munn` på et annet rør |
| **glass i stativklemme over bad eller plate** | `state.hoyde` på klemma senkes av seg selv når badet settes under, så glasset står nede i væsken. `badRundt(w, glass)` i `lab/nedsenk.ts` gir badet og hvor mange cm som står under flaten |
| `dugg` 0–1 | på glass etter hydrogenprøven og når et glass holdes over en flamme. Går mot 0 når vannet er fordampet |
| `trad` `{ sub, cm }` på pinsetten | nylontråd som følger med opp. Mens den trekkes, har handlingen `data.trad` (cm trukket hittil) |
| `filterrest` `{ farge: [r, g, b], dekning: 0–1 }` på trakt og Büchnertrakt | bunnfallet som ligger igjen på papiret, f.eks. brunsvart brunstein |
| **elektroder i smeltet salt** | digel, reagensrør eller skål med smelte: `dybde` og `gass.sub` (`Br2`, `Cl2`, `I2`, `O2`) som i vann. Metallet ligger som fast stoff eller smelte i `mix` og ikke som belegg |
