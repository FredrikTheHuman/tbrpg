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

| Felt i konteksten | når |
|---|---|
| `montert` | propell i sporet `aksel`: true. Løs propell legges flatt på benken |
| `flate` | varmespiral i beholder: høyden til væskeflaten over modellens origo (m); null = i luft. Styrer konveksjonsstripene |
| `kant` | elektrode i sporet `i`: `{ x, y }` fra elektroden til midten av glasskanten (m, langs elektrodens +x og over spissen). Strimler, plater og tråder bøyes over kanten, og ankeret `klemme` følger med. Ikke i klemme, holder eller krok |

- `i.lys` = `{ farge, styrke, punkt }` når pæra eller lysdioden lyser, ellers null. Scenen kan sette et punktlys der.
- `pluss` på multimeteret flytter seg til `pluss_a` / `pluss_ma` etter `modus`, så ledningen må ha `update()` når innstillingen endres.
- Elektrodemodellen er 120 mm, 20 mm lengre enn i labverdenen, så det er plass til klemme og ledning øverst. Med `krok: true` er den 100 mm og isolert nederst.
- Perlene som sitter på elektroden, tegnes av modellen (`gass.mLs`). De frie boblene lages av `effects/bobler.ts` med `kilde: 'elektrode'`. I et omvendt oppsamlingsrør legges
  de i en gruppe under rørets `group` som snur tilbake (`position.y` = rørets høyde, `rotation.x` = π), se `dev/utstyr-scener.ts`.
- Røyk (`royk`) og lyd (`lyd`, `hz`) lages av scenen.

Tilstandsfelt lagt til i strømkontrollen: `byttet` og `rorgass` (Hofmann-apparat med byttede poler og hvilken gass hvert rør har), `masse0` (`{sub, g}`) og `taert` (elektrode som er løst opp).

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
