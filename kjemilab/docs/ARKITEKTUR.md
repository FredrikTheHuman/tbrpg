# Kjemilab – arkitektur og arbeidsregler

3D-kjemilaboratorium i nettleseren (Vite, TypeScript, three.js 0.188, WebGL2). Alt brukervendt er på **bokmål**.
Mål: typiske forsøk fra naturfag, Kjemi 1 og Kjemi 2 skal oppføre seg som i virkeligheten, og brukeren skal
fritt kunne blande det hun vil. Kjemien **regnes ut**; den er ikke forhåndsskrevet per forsøk.

```
src/chem/      kjemikjernen: ren TS, kjører i Node. types.ts er kontrakten.
src/lab/       labverdenen: utstyr, spor, handlinger, instrumenter. Hodeløs. types.ts er kontrakten.
src/render/    three.js. Leser World og Mixture.visual(); endrer aldri kjemi.
src/ui/        DOM-panelene.
src/handbook/  forsøk som data + runner. regi.ts bestemmer hvor kameraet står, for den frie delen av skjermen. types.ts er kontrakten.
dev/           isolerte testsider (dev/glass.html …) for én del om gangen.
tools/         Blender-skript og skjermbildeverktøy.
tests/         vitest.
```

Avhengighetsretning: chem ← lab ← handbook ← ui/render. Aldri motsatt.
Importer med `.ts`-endelse. Ingen nye npm-avhengigheter uten god grunn.

## ID-er

**Stoffer** (`SubstanceId`): uorganiske med ASCII-formel, krystallvann med understrek: `NaCl`, `CuSO4_5H2O`,
`Na2CO3_10H2O`, `KMnO4`, `HCl` (syra/gassen), `H2SO4`, `NH3`, `H2O2`, `Cu`, `MnO2`, `CaCO3`, `Fe2O3`.
Organiske med systematisk norsk navn i ASCII (æ→ae, ø→o, å→a, bindestreker beholdes): `etanol`, `metansyre`,
`etansyre`, `propan-1-ol`, `propan-2-ol`, `propanon`, `etyletanoat`, `heptan`, `sykloheksen`, `glukose`,
`sakkarose`, `stivelse`, `askorbinsyre`, `sitronsyre`, `oksalsyre_2H2O`, `acetylsalisylsyre`, `salisylsyre`.
Indikatorer: `fenolftalein`, `bromtymolblatt`, `metyloransje`, `metylrodt`, `lakmus`, `universalindikator`, `rodkalsaft`.
Husholdning/blandinger: `eddik` (7 %), `klorin`, `natron` er synonym for NaHCO3 (ikke eget stoff).
Hydrogenklorid: `HCl` brukes både for gassen og for saltsyre; `Reagens.M` avgjør at det er løsning.

**Komponenter** (`ComponentId`): formel + ladning med tegn først og tall etter: `H+`, `Na+`, `Cu+2`, `Fe+3`, `SO4-2`,
`PO4-3`, `Cl-`, `CH3COO-`, `NH4+`. Nøytrale: `I2`, `Br2`, `Cl2`, `H2O2`, `O2`, `etanol`, `glukose`.
Molekylære løste stoffer bruker samme id som stoffet. Hver oksidasjonstilstand er egen komponent.

Faste valg av masterspecies (ALLE må bruke disse):
`H+ Na+ K+ Li+ Rb+ Cs+ NH4+ Mg+2 Ca+2 Sr+2 Ba+2 Al+3 Zn+2 Pb+2 Sn+2 Sn+4 Ag+ Cu+ Cu+2 Fe+2 Fe+3 Co+2 Co+3 Ni+2 Mn+2 MnO4- MnO4-2 Cr+3
CrO4-2 Hg+2 Bi+3 Cd+2 VO2+ VO+2 V+3 V+2 F- Cl- Br- I- I2 Br2 Cl2 ClO- ClO3- BrO3- IO3- S-2 S2O3-2 S4O6-2 SO3-2 SO4-2 S2O8-2
NO3- NO2- PO4-3 CO3-2 HCO3-: NEI (bruk CO3-2 + H+) CN- SCN- C2O4-2 CH3COO- HCOO- H3BO3 SiO3-2 H2O2 O2 H2 EDTA-4 sitrat-3 tartrat-2
askorbat- salisylat-2 Fe(CN)6-3 Fe(CN)6-4`.
Cr2O7²⁻ er sekundær: 2 CrO4-2 + 2 H+ → Cr2O7-2 + H2O. HSO4⁻, HCO3⁻, H2CO3/CO2(aq), NH3(aq), HS⁻, HPO4²⁻ osv. er sekundære.
I3⁻ = I- + I2 er sekundær. Indikator «X» har masterspecies `X-` (basisk form) eller `X-2`, sur form er sekundær.

Sekundære species: vanlig formel + ladning på samme måte: `OH-`, `HCO3-`, `CO2`, `NH3`, `CH3COOH`, `Cu(NH3)4+2`, `FeSCN+2`, `Al(OH)4-`.

## Kjemimodellen

1. **Likevekt i vannfasen** (`solver.ts`): tablåmetoden som i PHREEQC/MINEQL. Ukjente er ln a for frie komponenter,
   massebalanse per komponent, TOTH kan være negativ. Newton i logrom med demping, aktivitetskoeffisienter etter Davies
   (I kappes ved 0,5). `config.ideell = true` gir skolemodellen γ = 1. logK(T) med van 't Hoff.
2. **Faste faser**: tungtløselige via logK, lettløselige via løselighetskurve s(T). Likevektsmengden regnes ut, og mengden
   relakserer dit med stoffets egen hastighet (utfelling rask, oppløsning flate- og omrøringsavhengig).
3. **Gasser**: Henry-likevekt mot partialtrykk i gassrommet; overmettet løsning bobler. Koking når Σ damptrykk ≥ P.
4. **Redoks**: aldri likevekt, alltid kinetikk. Generell motor over `RedoxCouple` (drivkraft fra Nernst, hastighet fra
   kOx·kRed) pluss kuraterte `KineticReaction` som overstyrer der virkeligheten er spesiell (passivering, autokatalyse,
   klokker, tregt nitrat, inert sulfat/perklorat).
5. **Varme**: total entalpi H(tilstand) = Σ n·ΔHf + Cp-ledd. All temperaturendring følger av den: oppløsning,
   nøytralisasjon, felling, forbrenning. Ingen håndsatte ΔT.
6. **Farge**: absorpsjonsspektre (Band) → Beer–Lambert → CIE → lineær sRGB (`spectra.ts`). Aldri håndsatt løsningsfarge.
7. **To væskefaser**: polar (vann og alt vannblandbart, også når det ikke er vann der) og upolar. Fordeling via kow.

Konsentrasjon er mol per liter faktisk væskevolum. Kinetikk i mol/s for hele blandingen, substeppes i `engine.ts`.

Hver påstand om virkeligheten skal kunne forsvares. Bruk fagdata (CRC, NIST, PHREEQC-databasene) og ikke hukommelse når det
finnes et oppslag. Lokalt tilgjengelig referanse: Python-miljøet `/tmp/claude-0/s/097228059219/scratchpad/ref/pv/bin/python`
med `phreeqpython` (databaser i `…/site-packages/phreeqpython/database/*.dat`) og `chemicals` (CRC-tabeller:
Hfs/Hfl/Hfg, Tm, Tb, Tc, rho, Cp …).

## Fra ord til stoff

Alt som skrives inn, går gjennom `slaaOpp(ord)` i `chem/oppslag.ts`: `sikkert`, `spor` (ett til tre forslag, og ingenting i glasset) eller `ukjent`.
`tolk(tekst)` i `parse.ts` leser i tillegg mengde, styrke og form. `sok()` i `search.ts` er bare for lister man velger fra, aldri for å bestemme et stoff.
Nye navn legges som `trivial` eller `synonymer` på stoffet. Vanlige norske ord som blir tatt for et stoff, legges i `ordliste.ts`. `LEDD` der er hverdagsledd i sammensatte ord, så «tinnsoldat» ikke blir tinn.
Stoffer folk spør etter, men som laben ikke har (sprengstoff, svært giftige og ustabile stoffer, medisiner), står i `ikke-i-skapet.ts` med en grunn og det nærmeste som finnes. `NESTEN` er varer som gjør samme nytte; «*brus» gjelder alle ord som ender slik.
Et salt uten hydrat i navnet er varen slik den selges: «kobber(II)klorid» er dihydratet. Vil man ha det tørre, skriver man «vannfritt».
Vekten av ett stykke (`stykk`) og løs romtetthet (`romvekt`) står på varen. Fasiten er `tests/oppslag-ord.test.ts` med ordlistene i `tests/data/`.

Hele setninger leses i tre lag, og `tolkKommando` i `ui/kommandotolk.ts` binder dem sammen:

1. Mønstrene i `kommandotolk.ts` prøves først. De er raske og riktige for korte ordrer.
2. `lesSetning` i `ui/setning.ts` finner alle omtaler i setningen: stoff med mengde, styrke og temperatur, ting på benken, handling, preposisjon og fyllord. Ordlistene ligger i `ui/setningsord.ts`. Et stoff er lengste treff i `slaaOpp`, og bare sikre treff teller. `ui/setningsrydd.ts` samler så det som hører sammen (regel 1, 3 og 4 under).
3. `tolkRamme` i `ui/setningsramme.ts` deler omtalene i ledd, ett for hver handling, og fyller «ha A i B». Det som alt står på benken, brukes før noe nytt hentes.

`tapt` sammenligner svaret med omtalene. Mangler noe i svaret fra mønstrene, tar rammen over. Mangler det fortsatt, står det i beskjeden, eller så spør laben. Et ord skal aldri bli borte i det stille.
`storeNok` ser til slutt etter at glasset rommer alt, og bytter til et større eller sier fra.
**Regler for det som ikke forstås** (vedtatt 23. desember, etter ordprøve 2; prøv dem i `tests/setninger.test.ts`). Et ukjent ord skal aldri stoppe noe laben ellers forstår, og aldri gå tapt i stillhet:

1. *Stoffet er sikkert, og resten er et løst tillegg.* Er stoff og mengde lest sikkert, og det ukjente er et ledd med «fra», «til», «på», «for», «over», «av typen», en person foran verbet («mamma tok», «hver gruppe henter») eller et formål («må til for at»), gjør laben det den forstår. Beskjeden sier hva som ble gjort, og hva den så bort fra: «La til 20 g kalk. «til plenen» har ingen betydning her.» Skill mellom et sted på benken, som må finnes, og et sted utenfor laben.
2. *Laben er usikker på stoffet, mengden eller glasset.* Da gjøres ingenting, men svaret er et ferdig forslag med knapp: «Mente du 3 spatler mangandioksid?» Aldri bare «Fant ikke …» når et kjent stoff står i setningen.
3. *Mengden kan stå hvor som helst:* foran, bak et komma, etter stoffet eller i neste ledd («finn natriumtiosulfat og løs 4 g», «eddik i glasset, en dl»). Et mål bak et komma hører til stoffet, ikke til størrelsen på glasset.
4. *Samme stoff nevnt to ganger* i én setning («fiskeolje, altså tran», «sitronbrus, typ Sprite») er ett stoff. Den omtalen som har mengde, vinner. «Av hver» gjelder stoffene som er nevnt, ikke glassene på benken.
5. *Bare et slag stoff* («syre», «noe basisk») gir et spørsmål med tre–fire vanlige valg.
6. *Stavefeil* rettes av seg selv bare når ordet ikke kan bety noe annet: ombyttede nabobokstaver, enkel eller dobbel konsonant, glemt aksent eller bindestrek, og bare når ett stoff er i nærheten. Ellers står forslaget på en knapp, og ingenting tas fram. «Kalklut» er ikke «kalilut», «vanngass» er ikke «vannglass», og «mentaol» kan være både metanol og mentol.
7. *Finnes ikke stoffet,* pek på det nærmeste som gjør samme nytte, og velg etter det folk er ute etter: titanionet i titan(III)klorid, ikke kloridet; bensin for totaktsbensin; kokosfett for palmeolje.

Et nytt verb, fyllord eller beholdernavn er én linje i `setningsord.ts`. Et nytt mønster i `kommandotolk.ts` trengs bare når grepet er nytt. Fasiten er `tests/setninger.test.ts` med setningene i `tests/data/setninger-*.json`.

## Uhell

Farlige forsøk skal gå galt slik de gjør i virkeligheten, og eleven skal få vite hvorfor. Små, riktige elevforsøk gir aldri uhell; `tests/handbok-rigg.ts` sjekker det for hele håndboka.

- `lab/uhell-regler.ts` bestemmer **når**. Reglene leser det modellen alt har regnet ut: energien (`mix.rt.braa` er det som gikk av i siste steg), trykket, temperaturen, og størrelsen på biten og glasset.
- `lab/uhell.ts` gjør **hva**: `skje()` knuser, sprekker, velter, søler og legger hendelsen i `World.uhell`. Alt følger av tallene, uten tilfeldighet, så samme oppsett gir samme utfall.
- `lab/uhell-tekst.ts` forklarer: `forklarUhell(u)` gir overskrift, hva, hvorfor, klasserom og trygt, med tallene fra nettopp dette uhellet. En ny regel trenger en ny `arsak` der.

Tegningen og lyden leser `World.uhell`, `state.knust`, `state.sprukket` og `state.veltet`, og avgjør ingenting selv. I journalen heter hendelsen `uhell:<arsak>`. «Rydd opp» er handlingen `rydd-opp`.

På skjermen:

- `render/scene/uhell.ts` følger med på `World.uhell` og lager ett `Forlop` (`render/scene/forlop.ts`) per uhell: baner, skyer, lys og lyder som passer til slaget og styrken. Alt i forløpet følger av `tau`, sekunder siden smellet, og et frø fra `uhell.id`. Et nytt slag trenger en gren der. Når `tau` har passert `slutt`, står alt stille, og bildet går i ro.
- `render/effects/uhell.ts` tegner dråper, røyk, røykhaler, brennende biter og svimerker. Banene regnes på skjermkortet, så ett uhell er noen få tegnekall uansett størrelse. `render/vessel/skaar.ts` deler glasset i skår etter profilen.
- `render/scene/film.ts` husker de siste sekundene bilde for bilde. Under sakte film ser scenen en kulisse av `World`, og den ekte verden står stille.
- `ui/uhellkort.ts` viser forklaringen når `rolig(u)` er sann, og husker benken fra rett før handlingen, så den kan prøves på nytt.
- Blinket er ett, aldri flere på rad: et nytt smell innen 0,8 s lyser svakt. Ber systemet om redusert bevegelse, rykker ikke kameraet, og blinket er dempet.

**Styrken** er 0,361 · (E · trang)^0,365, der E er kJ frigjort på under 0,1 s og `trang` sier hvor mye glasset holder på trykket. Den er tilpasset at 0,6 kJ sprekker et begerglass (0,3), 4 kJ splintrer det (0,6) og 16 kJ rydder benken (1). De tre punktene er anslag.

**Alkalimetaller**: siden på terningen avgjør, i romkaldt vann i et vidt kar. Natrium tar fyr fra 5,5 mm og eksploderer fra 6 mm, kalium tar alltid fyr og eksploderer fra 4,5 mm, og litium eksploderer ikke. Rubidium, cesium og natrium-kalium-legering eksploderer nesten med en gang, også små biter (grensene er anslag). Varmt vann, vått papir, trangt glass, lite vann og syre gjør at biten virker inntil dobbelt så stor (anslag). Halvparten av energien går i selve smellet (anslag).
Kilder: ASE, *Reacting sodium with water* (3 mm natrium, aldri over 4 mm, to skjold, to meter, vått filterpapir gir eksplosjon); RSC Education, *Alkali metals* (Li 5, Na 4, K 3 mm); Harvard Natural Sciences Lecture Demonstrations (ertestor natriumbit tar fyr og eksploderer ofte); Mason m.fl., *Nature Chemistry* 7, 250 (2015) om hvorfor det smeller. Energiene er regnet av ΔHf i CRC Handbook.
**Resten**: RSC, *Fat pan fires* (3 mL olje gir en meter høy flamme) og *A controlled explosion using hydrogen and air* (plastflaske, aldri glass); US Chemical Safety Board om flammer som slår tilbake i flaska; varmen i svovelsyre og vann etter Thomsen. Grensene for hvor varmt glass tåler kaldt vann, og for støtkoking, er anslag.

Laben lærer ikke bort hvordan man lager sprengstoff. Stoffer i `ikke-i-skapet.ts` blir der, og forklaringene gir aldri blandingsforhold.

## Grafikk

Enheter: meter, y opp, benkeplaten i y = 0, arbeidsflaten x ∈ [-0,95, 0,95], z ∈ [-0,32, 0,34]. Kameraet starter ved ca. (0, 0,42, 0,95) og ser mot (0, 0,1, 0).
Glassprofiler ligger i `lab/profiles.ts` (cm) og deles av fysikk og grafikk. Hvor høyt væska står når det ligger faste stoffer i glasset, regnes bare i `chem/nivaa.ts` (`w.nivamL(o)` og `w.niva(o)` i laben, `lagvis(v)` i tegningen). Bruk aldri `mix.volume` som høyde.

Lineær HDR hele veien, AgX eller ACES til slutt. Rommet er forhåndsbelyst i Blender Cycles (lysmap + HDR-omgivelse fra benken).
Væske er ett volum per beholder som strålefølges i skyggeleggeren (radius-tekstur fra profilen), med plan overflate som er
vannrett i verden også når glasset vippes, flere lag, bunnfall, svevende partikler og absorpsjon etter veilengde.
Glass er tynnvegget med Fresnel-refleksjon, kantabsorpsjon og ekte tykk bunn/kant.
`emisjon` i `LiquidLayerVisual` er lys som også synes i mørket. `dagfluor` er dagslys som sendes ut igjen i en annen farge (fluorescein), og slukner med lyset i rommet.
Navnet på det som ligger på et urglass, står på et brettet kort foran glasset (`render/scene/merkelapp.ts`).
Må gå på vanlig bærbar med integrert grafikk i 1080p (mål 60 fps på «middels»), og ha kvalitetsnivåer lav/middels/høy/ultra.

## Arbeidsregler

- Hver fil har én eier. Rør ikke andres filer; trenger du en endring i en kontrakt (`types.ts`, `profiles.ts`), gjør den bakoverkompatibel
  (nye valgfrie felt) og nevn den i sluttrapporten.
- Bare du kjører samtidig med flere andre: ingen `git commit`, `git add`, `git stash`, `git checkout` eller `npm install`.
- `npx tsc --noEmit` skal være ren for dine filer. Tester i `tests/<ditt område>*.test.ts`. Kjør bare egne tester mens du jobber: `npx vitest run tests/<fil>`.
- Skjermbilder: `node tools/shots/shot.mjs /dev/<side>.html .shots/<navn>.png --port <egen port>`. Se på bildene med Read-verktøyet og forbedre til det ser ekte ut.
- Maskinen har 4 kjerner uten GPU. Hold enkeltkommandoer under ca. ett minutt når det går, og kjør uavhengige ting parallelt med måte.
- Midlertidige filer i `/tmp/claude-0/s/097228059219/scratchpad/<ditt område>/`, ikke i repoet.
- Fremdriftsbilder til brukeren legges i `/tmp/claude-0/s/097228059219/scratchpad/framdrift/` med beskrivende norsk filnavn, bare når noe er verdt å vise.
- Kommentarer i koden: kort, på norsk, bare der hvorfor ikke er åpenbart. Ingen TODO-er, ingen døde stubber.

## Når laben åpnes

Det meste av ventetida er skjermkortet som lager programmer (shadere). `render/scene/oppvarming.ts` styrer rekkefølgen:

1. `tidlig` og `mens`: de største programmene settes i gang mens filene hentes. Lyskartene pakkes ut i egne tråder (`render/hent.ts`).
2. `forste`: bare det som er med i det første bildet. Så vises rommet.
3. `resten`: glass, effekter og utstyr som kan bli tatt fram senere, noen få programmer om gangen mens laben er i bruk. Det som ikke er klart ennå, er usynlig noen bilder (`skjul`) i stedet for å stanse siden.

Et nytt effektmateriale må inn i lista i `effekter()`, ellers hakker det første gang effekten brukes. `?varm` i adressen lager alt før rommet vises.

`ui/ventetid.ts` regner ut hvor lenge det er igjen av det som er målt på maskinen, og prøves med oppdiktede tidsserier i `tests/ventetid.test.ts`. `ui/lasteskjerm.ts` viser det og husker tidene i `localStorage` når nettleseren tillater det.
