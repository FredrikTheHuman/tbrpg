# Nye forsøk til kjemi 1 – fagkilde for K20–K25

Seks vanlige skoleforsøk som manglet i håndboken. Dokumentet er fagdelen. Skriptene lages etter dette. K21, K22, K23 og K25 ligger i `src/handbook/forsok/kjemi1-c.ts`, og `tests/handbok-kjemi1-c.test.ts` kontrollerer dem. K20 og K24 venter på nytt utstyr.
Feltene og konvensjonene er de samme som i `docs/FORSOK.md`, med to nye felt: **Teori** (råstoff for `bakgrunn`) og **Motorbehov**.

- Alle mengder og svar er regnet ut på nytt for dette dokumentet. Tall fra kilder har nøkkel i hakeparentes, og nøklene står nederst med lenke.
  Tall uten kilde er merket «anslag».
- «Måledata» er laget for forsøket. Der det står «fra simulatoren», er de kjørt i labverdenen.
- Motoren er prøvd 23. desember 2026 mellom kl. 03.33 og 03.46 UTC (omkring commit 86088ac). `src/chem/engine.ts` og `mixture.ts` var da under
  arbeid hos andre, så tallene bør kjøres på nytt når de er ferdige.
- Romtemperaturen i simulatoren er 20 °C. Der er molvolumet 24,1 L/mol, pKa(NH₄⁺) 9,40 og damptrykket til vann 23,4 hPa.
- Læreplankodene er slått opp i KJE01-02, kompetansemål etter kjemi 1 [UDIR-KV532].

| Nr. | id | Tittel | Tid | Vanskegrad | Klar for skript? |
|---|---|---|---|---|---|
| K20 | `molar-masse-butan` | Molar masse til gassen i en lighter | 60 min | 2 | Nei, mangler én handling: å slippe gass fra lighteren |
| K21 | `gravimetri-sulfat` | Gravimetri: sulfat som bariumsulfat | 135 min | 3 | Skrevet. Feil M1 gir fortsatt en falsk advarsel om HCl |
| K22 | `titrering-svak-base` | Titrering av en svak base: salmiakk | 90 min | 3 | Skrevet |
| K23 | `totalsyre-juice` | Totalsyre i juice | 75 min | 2 | Skrevet |
| K24 | `kobberoksid-karbon` | Kobber av kobberoksid og karbon | 45 min | 2 | Nei, reagensrøret blir ikke varmt nok (M2) |
| K25 | `temperatur-reaksjonsfart` | Temperatur og reaksjonsfart: aktiveringsenergi | 80 min | 3 | Skrevet. Temperaturdelen av K09 er flyttet hit |

---

### K20 · `molar-masse-butan` · Molar masse til gassen i en lighter
**Nivå** kjemi1 · **Tema** Mol og støkiometri · **Mål** KM6235, KM6238, KM6237 · **Tid** 60 min · **Vanskegrad** 2

**Hensikt.** Bestemme den molare massen til lightergass ved å veie gassen og måle volumet over vann.

**Teori.**
- Gassen i en lighter er butan under trykk, så den er flytende i beholderen. Når den slippes ut, blir den gass, for butan koker ved −0,5 °C.
- For en gass gjelder pV = nRT. Måler vi trykk, volum og temperatur, kjenner vi stoffmengden. Lighteren veies før og etter, og da er M = m/n.
- Gassen samles over vann og blander seg med vanndamp. Trykket i sylinderen er summen av de to: p(luft) = p(gass) + p(H₂O). Derfor må damptrykket
  til vannet trekkes fra. Det er 23,4 hPa ved 20 °C og 26,4 hPa ved 22 °C.
- Butan løser seg svært dårlig i vann, så nesten ingenting går tapt i karet.
- Vanlig lightergass er en blanding. Ett datablad oppgir inntil 60 % butan, inntil 40 % isobutan og inntil 1 % propan [CLAS-SDB]. Butan og isobutan er isomere og
  har samme molare masse, 58,12 g/mol. Forsøket kan altså ikke skille dem [LECTIO-BUTAN]. Propan (44,10 g/mol) trekker svaret ned.

**Utstyr.** `glasskar`; `malesylinder` 250; `lighter`; `vekt`; `termometer`; `begerglass` 250. I tillegg papir til tørking og et barometer (eller lufttrykket fra nærmeste værstasjon).

**Kjemikalier.**
- `butan` (lightergass), ca. 0,55 g per måling, tre målinger
- `H2O` 2 L vann med romtemperatur

**Framgangsmåte → observasjon.**
1. Fyll karet med 2 L vann som har stått til det har romtemperatur. Mål vanntemperaturen og noter lufttrykket. → F.eks. 21,5 °C og 1008 hPa.
2. Fyll målesylinderen med vann, og snu den i karet uten å slippe inn luft. → Sylinderen er full av vann helt opp.
3. Dypp lighteren i vann, tørk den godt, og vei den. → F.eks. 90,00 g. Nå er den like våt i sprekkene før og etter målingen.
4. Hold munnen på lighteren under sylinderåpningen, og slipp ut gass uten å tenne. Stopp når det er 220–240 mL i sylinderen. → Bobler stiger opp, og vannet synker. Det tar noen minutter (anslag).
5. Vent i 5 minutter. Hev eller senk sylinderen til vannet står like høyt inne og ute, og les av volumet. → F.eks. 232 mL. Trykket i sylinderen er nå det samme som lufttrykket.
6. Tørk lighteren like godt som første gang, og vei den. → F.eks. 89,46 g. Den er 0,54 g lettere.
7. Slipp ut gassen i avtrekket, langt fra flammer. Fyll sylinderen på nytt, og gjør to målinger til. → Tre verdier for M. De bør ligge innenfor ca. ±2 g/mol.
8. Regn ut M med og uten korreksjon for vanndamp. → Uten korreksjon blir svaret 2–3 % for lavt.

**Ligninger.** `C₄H₁₀(l) → C₄H₁₀(g)` ; `pV = nRT` ; `p(C₄H₁₀) = p(luft) − p(H₂O)`

**Måledata.** 21,5 °C, 1008 hPa, p(H₂O) = 25,6 hPa.

| Måling | m før (g) | m etter (g) | Δm (g) | V (mL) | n (mmol) | M (g/mol) |
|---|---|---|---|---|---|---|
| 1 | 90,00 | 89,46 | 0,54 | 232 | 9,30 | 58,0 |
| 2 | 89,46 | 88,95 | 0,51 | 218 | 8,74 | 58,3 |
| 3 | 88,95 | 88,43 | 0,52 | 226 | 9,06 | 57,4 |

**Regneeksempel.** Måling 1: p(gass) = 1008 − 25,6 = 982 hPa. n = 98 240 Pa · 2,32·10⁻⁴ m³ / (8,314 J/(mol·K) · 294,65 K) = 9,30·10⁻³ mol. M = 0,54 g / 9,30·10⁻³ mol = **58,0 g/mol**.
Snittet av de tre er **57,9 g/mol**, 0,4 % under 58,12 g/mol. Uten korreksjon for vanndamp gir måling 1 **56,6 g/mol**.
Usikkerhet: ±0,01 g av 0,54 g er 1,9 %, ±2 mL av 232 mL er 0,9 % og ±1 °C er 0,3 %. Til sammen √(1,9² + 0,9² + 0,3²) = 2,1 %, altså **±1 g/mol**. Veiingen er den største kilden.
Med 100 mL sylinder er Δm bare 0,23 g, og usikkerheten fra veiingen blir 4 %. Det er grunnen til at 250 mL er valgt her.

**HMS.** Butan er ekstremt brannfarlig (H220). Ingen åpne flammer eller gnister i rommet. Ta av tennhjulet på vanlige lightere, eller la være å slå gnist. Slipp ut gassen i avtrekk eller ute. Bruk vernebriller. **Avfall.** Gassen slippes ut i avtrekket. Vannet går i vasken. Lighteren tas vare på eller leveres som farlig avfall.

**Spørsmål.** Hvorfor må lighteren dyppes i vann før den første veiingen? → Den blir våt under forsøket. Er den tørr første gang og fuktig andre gang, ser massetapet for lite ut, og M blir for lav. ;; Hva skjer med M hvis du glemmer vanndampen? → Trykket av gassen settes for høyt, n blir for stor, og M blir ca. 2,5 % for lav ved 21 °C. ;; Kan du avgjøre om gassen er butan eller isobutan? → Nei. De har samme formel, C₄H₁₀, og samme molare masse. ;; En elev får 54 g/mol med nøyaktige målinger. Hva kan gassen være? → En blanding med propan. Med 30 % propan er snittet 0,70 · 58,1 + 0,30 · 44,1 = 53,9 g/mol.

**Feilkilder.** Vann på lighteren ved siste veiing (størst). Gassbobler som slipper utenom åpningen. Luft i sylinderen ved start. Avlesning før gassen har fått romtemperatur; gassen er kald når den kommer ut. Ulik vannhøyde inne og ute: 1 cm vann er 1 hPa, altså 0,1 %. Lufttrykket fra yr er regnet om til havnivå, og det faktiske trykket er ca. 12 hPa lavere per 100 m høyde over havet.

**Sjekk.** 0,55 g butan over vann ved 20 °C og 1013 hPa gir 233 mL ± 3 mL · tørr gass ville gitt 228 mL, så forholdet er 1,024 ± 0,002 · p(H₂O) = 20,6 hPa ved 18 °C, 23,4 ved 20 °C, 26,4 ved 22 °C, 29,8 ved 24 °C (± 0,3) · vekta viser 0,55 g ± 0,01 g mindre etterpå · M regnet av avlesningene er 58,1 ± 1,5 g/mol · volumet synker mindre enn 1 % på 10 min · mindre enn 1 % av butanen er løst i vannet · gassen er fargeløs.

**Motorbehov.**
- *Virker i dag:* fysikken. En labverden med 2 L vann i `glasskar`, 250 mL `malesylinder` i sporet `oppsamling` og 0,55 g butan ført inn med funksjonen `lever()` viser **233 mL**, det samme som regnestykket. Etter 27 minutter er det fortsatt 233 mL, og 0,4 % av butanen er løst i vannet. Ved 22 °C viser den 235–236 mL (regnet: 235).
- *Virker i dag:* `lighter` med `state: { brenselG: 5 }` veier 95,00 g, og 94,45 g når `brenselG` er 4,45. Vekta trenger altså ingen endring.
- *Mangler:* `{ a: 'tilsett', til: 'syl', hva: { sub: 'butan', g: 0.55 } }` avbrytes med «Målesylinderen står opp ned i karet». Det trengs en handling som slipper gass fra lighteren inn i en omvendt sylinder: la `lighter` starte med `brenselG` 5, trekk fra det som slippes ut, og send gassen gjennom `lever()`. Strøm 1–2 mL/s (anslag).
- *Ønske:* våt lighter. 0,05–0,2 g vann (anslag) som forsvinner når den tørkes, viser den viktigste feilkilden.

**Kilde.** [FLINN-BUTAN] [AACT-BUTAN] [LECTIO-BUTAN] [CLAS-SDB] [BEREGNET]

---

### K21 · `gravimetri-sulfat` · Gravimetri: sulfat som bariumsulfat
**Nivå** kjemi1 · **Tema** Analyse · **Mål** KM6233, KM6235, KM6227, KM6238 · **Tid** 135 min · **Vanskegrad** 3

**Hensikt.** Bestemme konsentrasjonen av sulfat i en løsning ved å felle, filtrere, tørke og veie bariumsulfat.

**Teori.**
- I gravimetrisk analyse gjøres stoffet vi leter etter om til et tungtløselig salt som kan veies. Massen gir stoffmengden.
- Bariumsulfat egner seg godt. Ksp = 1,0·10⁻¹⁰ gir en løselighet på ca. 1·10⁻⁵ mol/L, altså 2,4 mg/L i rent vann. Med litt bariumioner til overs er løseligheten enda mindre.
- Bariumklorid tilsettes i ca. 10 % overskudd, så all sulfaten felles.
- Løsningen er varm og litt sur, og bariumkloridet tilsettes sakte. Da får vi færre og større krystaller. Fine korn går gjennom filterpapiret, og en rask felling river med seg flere fremmede ioner. Syren hindrer også at bariumkarbonat felles.
- Til slutt skal bunnfallet stå varmt en stund. De minste krystallene løses opp, og de store vokser. Det kalles å modne bunnfallet.

**Utstyr.** `begerglass` 250, 50; `pipette` 25; `malesylinder` 10, 25, 50; `varmeplate`; `glasstav`; `termometer`; `trakt` med filterpapir; `erlenmeyerkolbe` 250; `sproyteflaske`; `reagensror` ×2; `reagensrorstativ`; `drapeteller`; `urglass`; `vekt`

**Kjemikalier.**
- `Na2SO4` «ukjent» løsning, ca. 0,10 M, 2 × 25,00 mL
- `HCl` 2 M, 1 mL
- `BaCl2_2H2O` 0,25 M, 22 mL (61 g/L av dihydratet)
- `AgNO3` 0,1 M, noen dråper til kloridtest
- `H2O` destillert, 50 mL til fortynning og 3 × 10 mL varmt vann til vask
- `etanol`, 10 mL til den siste skyllingen. Varmeplata skal være av.

**Framgangsmåte → observasjon.**
1. Vei et tørt filterpapir sammen med et urglass. → F.eks. 18,96 g.
2. Pipetter 2 × 25,00 mL av prøven over i et 250 mL begerglass. Tilsett 50 mL vann og 1 mL 2 M saltsyre. Varm til ca. 85 °C uten at det koker. → Klar, fargeløs løsning.
3. Tilsett 22 mL 0,25 M bariumklorid litt om gangen i løpet av et par minutter, mens du rører. → Løsningen blir **melkehvit** ved første dråpe.
4. La bunnfallet synke litt, og tilsett to dråper bariumklorid i den klare væsken. → Ingen ny blakking betyr at all sulfaten er felt.
5. Hold løsningen på 80–90 °C i 15 minutter eller mer, uten omrøring. → Bunnfallet samler seg, og væsken over blir klar.
6. La glasset avkjøles, og filtrer. Skyll de siste restene over med vann fra sprøyteflaska. → Filtratet er klart, og et hvitt bunnfall ligger i papiret.
7. Vask bunnfallet med 3 × 10 mL varmt vann. Samle litt av det siste vaskevannet, og tilsett to dråper sølvnitrat. → Klart vaskevann. Blir det hvitt av AgCl, må du vaske mer.
8. Legg papiret med bunnfallet på urglasset, og tørk i varmeskap ved 105 °C til neste time. → Tørt, hvitt pulver.
9. Avkjøl og vei. Tørk i 15 minutter til, og vei igjen til massen er konstant. → F.eks. 20,12 g, altså **1,16 g** bariumsulfat.

**Ligninger.** `Ba²⁺(aq) + SO₄²⁻(aq) → BaSO₄(s)` ; `Ag⁺(aq) + Cl⁻(aq) → AgCl(s)`

**Måledata.** Papir og urglass 18,96 g. Etter tørking 20,13 g, og etter 15 minutter til 20,12 g.

**Regneeksempel.** m(BaSO₄) = 20,12 − 18,96 = 1,16 g. n = 1,16 g / 233,39 g/mol = 4,97·10⁻³ mol. Alt sulfat kommer fra 50,00 mL prøve, så c(SO₄²⁻) = 4,97·10⁻³ mol / 0,05000 L = **0,0994 mol/L**. Det svarer til **9,5 g/L** sulfat.
Fasit for nøyaktig 0,100 M: 5,00 mmol · 233,39 g/mol = **1,167 g**.
Overskudd: 0,022 L · 0,25 mol/L = 5,5 mmol Ba²⁺, 10 % mer enn 5,0 mmol.
Tap ved løselighet: i 120 mL med 4 mmol/L Ba²⁺ til overs er tapet under 0,01 mg. Selv med rent vaskevann, 30 mL · 2,4 mg/L, er det høyst 0,07 mg.
Usikkerhet: to veiinger på ±0,01 g gir ±0,014 g, altså ±1,2 %. Med en vekt som viser milligram, er usikkerheten i veiingen ca. 0,1 %.

**HMS.** Løselige bariumsalter er giftige å svelge (H301) og farlige å innånde (H332) [PUBCHEM-BACL2]. Bruk hansker og vernebriller, og vask hendene etterpå. Bariumsulfat er så tungtløselig at det ikke er giftig. Sølvnitrat gir svarte flekker på huden. Varmt glass ser ut som kaldt glass. **Avfall.** Filtratet inneholder bariumioner til overs og skal i tungmetallavfallet, eller felles med natriumsulfat først. Sølvrester samles for seg. Tørt bariumsulfat går i restavfallet.

**Spørsmål.** Hvorfor brukes det mer bariumklorid enn nødvendig? → For at all sulfaten skal felles. Bariumioner til overs gjør dessuten bariumsulfatet enda mindre løselig (fellesioneffekt). ;; Hvordan vet du at bunnfallet er vasket nok? → Vaskevannet gir ikke lenger hvitt bunnfall med sølvnitrat. Da er kloriden borte. ;; Du veier før papiret er tørt. Blir konsentrasjonen for høy eller for lav? → For høy, for vannet regnes som bariumsulfat. ;; Hvorfor kan ikke sulfat titreres like enkelt som eddiksyre? → Sulfat er en svært svak base, og det finnes ingen enkel fargeindikator for den vanlige fellingen. ;; Hvor mye sulfat i g/L er det i en løsning som gir 0,58 g BaSO₄ fra 25,00 mL? → 0,58/233,39/0,02500 · 96,06 = 9,5 g/L.

**Feilkilder.** For høyt svar: vått bunnfall, dårlig vask, eller fremmede ioner som er revet med (klorid, nitrat, jern). For lavt svar: fine korn gjennom papiret, bunnfall som blir igjen i begeret, for lite bariumklorid. Karbonat i prøven felles som BaCO₃ hvis syren glemmes.

**Sjekk.** 50 mL 0,100 M Na₂SO₄ + 22 mL 0,25 M BaCl₂ gir m(s:BaSO₄) = 1,167 g ± 1 % · etter 4 mL er det 0,233 g og etter 12 mL 0,700 g (± 2 %) · hvitt bunnfall: metning < 0,05 · temperatur 80–90 °C under fellingen · etter 10 min uten røring er væsken over bunnfallet klar · filtratet er klart, med under 1 mg BaSO₄ · kloriden i papiret synker minst ti ganger per vask, og er under 1·10⁻³ mol/L etter tre · testrør med 0,5 mM Cl⁻ og to dråper AgNO₃ blir synlig blakt · tørr masse 1,17 ± 0,01 g på vekta, og den endres mindre enn 0,01 g på 15 min.

**Motorbehov.**
- *Slik ble skriptet:* Trakta veies med papiret i (48,00 g), for papiret er ikke et løst objekt. Begerglasset skylles med 2 × 10 mL varmt vann, og de siste 10 mL går rett i papiret og samles for seg til kloridprøven. Deretter skylles det med 10 mL **etanol**. Det er vanlig praksis og gjør at papiret tørker på ca. 25 min i stedet for ca. 2 timer, så hele forsøket får plass på én økt. BaSO₄ er enda mindre løselig i etanol. Etter 30 min og 45 min viser vekta 49,17 g, altså **1,17 g** og 0,100 mol/L.
- *Virker i dag:* fellingen. `node tools/kjemi/lek.ts --kort --tid 5 "50 mL 0,1 M natriumsulfat" "50 mL vann" "1 mL 2 M saltsyre" varm:85 "22 mL 0,25 M bariumklorid" vent:60` gir **1,17 g BaSO₄**, pH 1,91 og hvit, uklar væske.
- *Virker i dag:* hele gangen i labverdenen. Bunnfallet synker på 10 min, `filtrer` tar ca. 3 min, og 1,17 g ligger i trakten med under 0,1 mg i filtratet. Tre vaskinger senker Cl⁻ fra 0,12 til 0,0002 mol/L (klorid i vannet som blir igjen i papiret).
- *Virker i dag:* tørking og veiing på to måter (prøvd med 25 mL prøve, 0,583 g). Trakt med papir rett på `vekt`: 48,00 g før og 48,59 g etter lufttørking. Eller `hell` fra trakt til `urglass`, `varmeplate` på 110 °C i 30 min: 18,00 → 18,58 g.
- *Feil som må rettes (M1):* når de siste mikroliterne tørker, oppstår det saltsyre av ingenting. Se M1 nederst. Labben advarer da mot hydrogenklorid og ber om avtrekk midt i et ufarlig steg.
- *Mangler:* vekt med 0,001 g oppløsning (`storrelse`), varmeskap på 105 °C (kammer som tar urglass, skål og digel) og løst filterpapir som kan veies og legges på urglass.
- *Ønske:* bunnfall som er felt kaldt og raskt, bør gå delvis gjennom papiret. I dag holder papiret igjen alt, også når bunnfallet ikke er modnet.
- *Til skriptet:* `vent` stopper etter 60 min hvis ikke `maks` er satt høyere.

**Kilde.** [TRUMAN-SO4] [LIBRE-SO4] [PUBCHEM-BACL2] [BEREGNET]

---

### K22 · `titrering-svak-base` · Titrering av en svak base: salmiakk
**Nivå** kjemi1 · **Tema** Syrer og baser · **Mål** KM6233, KM6228, KM6237 · **Tid** 90 min · **Vanskegrad** 3

**Hensikt.** Finne ammoniakkinnholdet i husholdningssalmiakk, tegne titrerkurven og velge riktig indikator.

**Teori.**
- Ammoniakk er en svak base. I vann har bare en liten del tatt opp et proton: NH₃ + H₂O ⇌ NH₄⁺ + OH⁻.
- Saltsyre er en sterk syre og reagerer fullstendig med ammoniakk. Ved ekvivalenspunktet er all ammoniakk blitt til ammoniumioner.
- Ammonium er en svak syre. Derfor er pH **under** 7 ved ekvivalenspunktet, her ca. 5,3.
- Indikatoren må slå om i det bratte stykket av kurven, mellom ca. pH 7 og 4. Metylrødt slår om mellom 4,4 og 6,2 og passer. Fenolftalein slår om mellom 8,3 og 10,0 og blekner altfor tidlig [WIKI-IND].
- Halvveis til ekvivalenspunktet er det like mye NH₃ og NH₄⁺. Der er pH = pKa for NH₄⁺, 9,24 ved 25 °C og 9,40 ved 20 °C [NBS-NH4].

**Utstyr.** `malekolbe` 500; `pipette` 10, 25; `byrette`; `stativ`; `byretteklemme`; `begerglass` 250; `erlenmeyerkolbe` 250 ×2; `phmeter`; `phelektrode`; `varmeplate` (magnetrører); `rorermagnet`; `malesylinder` 25; `drapeteller`; `reagensflaske` 500

**Kjemikalier.**
- `salmiakk` (10 % ammoniakk), 10,00 mL fortynnet til 500 mL. **Læreren fortynner i avtrekk før timen.**
- `HCl` 0,100 M, 3 × ca. 45 mL
- `metylrodt` 3 dråper, `fenolftalein` 3 dråper
- `H2O` destillert, 25 mL per titrering

**Framgangsmåte → observasjon.**
1. Læreren pipetterer 10,00 mL salmiakk over i en 500 mL målekolbe med vann, fyller til merket og blander. → Fargeløs løsning med svak, stikkende lukt.
2. Pipetter 25,00 mL av den fortynnede løsningen over i et 250 mL begerglass. Tilsett 25 mL vann og 3 dråper metylrødt. Sett i rørermagnet og pH-elektrode. → **Gul** løsning, pH ca. 11.
3. Fyll byretta med 0,100 M saltsyre, og les av. → 0,00 mL.
4. Tilsett 2–5 mL om gangen til 25 mL, og noter pH hver gang. → pH synker fort først, så sakte rundt 9,5. Fargen er gul hele veien.
5. Tilsett 0,1–0,2 mL om gangen fra 27 til 29 mL. → pH stuper fra ca. 8 til under 4. Løsningen skifter fra gul til **rød** ved 28,1 mL.
6. Fortsett med 5 mL om gangen til 40 mL. → pH flater ut mot 2.
7. Titrer en ny prøve i en erlenmeyerkolbe med **fenolftalein**. → Starter rødfiolett, blekner gradvis fra ca. 20 mL og er fargeløs ved ca. 27,1 mL, 1 mL for tidlig.
8. Titrer en siste prøve med metylrødt. → Skarpt omslag på én til to dråper ved 28,1 mL.

**Ligninger.** `NH₃(aq) + H₂O(l) ⇌ NH₄⁺(aq) + OH⁻(aq)` ; `NH₃(aq) + H₃O⁺(aq) → NH₄⁺(aq) + H₂O(l)` ; `NH₄⁺(aq) + H₂O(l) ⇌ NH₃(aq) + H₃O⁺(aq)`

**Måledata.** 25,00 mL 0,1125 M NH₃ og 25 mL vann. Skolemodellen er regnet ved 25 °C, og simulatoren er kjørt ved 20 °C med aktiviteter.

| V(HCl) i mL | 0 | 5 | 10 | 14 | 20 | 25 | 27 | 27,5 | 28,0 | 28,1 | 28,2 | 28,5 | 30 | 35 | 40 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| pH, skolemodell | 11,00 | 9,91 | 9,51 | 9,25 | 8,86 | 8,35 | 7,87 | 7,61 | 6,90 | 6,21 | 4,02 | 3,32 | 2,63 | 2,09 | 1,88 |
| pH, simulator | 11,14 | 10,10 | 9,70 | 9,45 | 9,06 | 8,55 | 8,05 | 7,71 | 5,29 | 3,98 | 3,67 | 3,28 | 2,68 | 2,16 | 1,96 |

I simulatoren kommer spranget 0,1 mL tidligere. Et åpent glass med omrøring taper ca. 0,4 % av ammoniakken til lufta.

**Rettet da skriptet ble skrevet.** I skriptet står prøven åpen og røres i ca. tre minutter mens pH noteres. Da fordamper 1–2 % av ammoniakken, og kurven er brattest ved ca. **27,7 mL**, ikke 28,1. Overslag: Damptrykket over 0,055 M NH₃ er ca. 0,9 mbar. Vann fordamper med ca. 0,6 g i timen fra et 250 mL begerglass ved en trykkforskjell på 12 mbar (anslag), og med samme stoffovergang forsvinner det 2–3 mmol NH₃ i timen, altså 0,1 mmol på tre minutter mens det er mest igjen. Simulatoren mister 0,04 mmol. Tapet er altså ikke for stort. Målt i skriptet:

| V(HCl) i mL | 0 | 5 | 10 | 14 | 20 | 25 | 27 | 27,5 | 27,7 | 27,9 | 28,0 | 28,1 | 28,2 | 28,5 | 30 | 35 | 40 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| pH | 11,14 | 10,10 | 9,71 | 9,46 | 9,05 | 8,51 | 7,91 | 7,34 | 6,09 | 3,72 | 3,53 | 3,39 | 3,29 | 3,08 | 2,63 | 2,16 | 1,95 |

Eleven regner derfor med den raske titreringen med metylrødt: 28,30 − 0,25 = **28,05 mL**. Det gir 5,61 mol/L og **10,0 %**. Fenolftalein gir 27,10 mL og 9,6 %.

**Regneeksempel.** Ekvivalenspunkt 28,1 mL. n(NH₃) = n(HCl) = 0,0281 L · 0,100 mol/L = 2,81·10⁻³ mol. c = 2,81·10⁻³ mol / 0,02500 L = 0,1124 mol/L i den fortynnede løsningen. I flaska: 0,1124 · 500/10,00 = **5,62 mol/L**.
Det er 5,62 · 17,03 = 95,7 g/L. Med tetthet 0,958 g/mL blir det 95,7/958 = **10,0 %**.
pH ved ekvivalenspunktet: c(NH₄⁺) = 2,81 mmol / 78,1 mL = 0,0360 M. [H₃O⁺] = √(0,0360 · 10⁻⁹·²⁵) = 4,5·10⁻⁶, så pH = **5,35**.
Med fenolftalein (27,1 mL) blir svaret 9,6 %, **3,6 % for lavt**.

**HMS.** Husholdningssalmiakk er etsende og irriterer luftveiene. Bruk avtrekk, hansker og vernebriller ved fortynningen. Den fortynnede løsningen er lite farlig. **Bland aldri salmiakk med klorin**, for det gir giftige kloraminer. Saltsyre 0,1 M er svakt irriterende. **Avfall.** Vasken med mye vann.

**Spørsmål.** Hvorfor er pH under 7 ved ekvivalenspunktet? → Løsningen inneholder ammoniumioner, og de er en svak syre. ;; Hvorfor duger ikke fenolftalein? → Det slår om mellom pH 10 og 8,3. Der er det fortsatt ammoniakk igjen, og omslaget er gradvis. ;; Hva er pKa for NH₄⁺ ut fra kurven? → pH ved halve ekvivalensvolumet, 14 mL: ca. 9,25 ved 25 °C. ;; Hva skjer med svaret hvis prøven står åpen i en time? → Ammoniakk fordamper, og svaret blir for lavt. ;; Ville du brukt mer saltsyre hvis basen var sterk, med samme konsentrasjon? → Nei, stoffmengden er lik. Bare formen på kurven endres.

**Feilkilder.** Ammoniakk som fordamper, særlig ved pipettering og kraftig røring. Gal indikator. Overtitrering. pH-meter som ikke er kalibrert. Salmiakk med såpe skummer og kan gi feil volum i pipetta.

**Sjekk.** Start-pH 11,0–11,2 · pH ved 14,0 mL er 9,25 ± 0,05 ved 25 °C og 9,45 ± 0,1 ved 20 °C · ekvivalenspunkt 28,1 ± 0,15 mL i den raske titreringen, og kurven brattest ved 27,5–28,2 mL · pH faller minst 3 enheter mellom 27,5 og 28,2 mL · pH ved 40 mL er 1,9 ± 0,1 · metylrødt: kulør 45–55 (gul) til 27,5 mL, og 340–360 (rød) fra 28,2 mL, metning > 0,7 · fenolftalein: kulør 310–335 fra start, metning > 0,8 til 15 mL og < 0,05 ved 27,1 ± 0,3 mL · lukt av ammoniakk ved start.

**Motorbehov.**
- *Virker i dag:* alt. Hele kurven over er kjørt i labverdenen med byrette og begerglass. `titrer` til metylrødt stopper på **28,10 mL**, bromtymolblått 27,95 mL, metyloransje 28,20 mL, bromkresolgrønt 28,10 mL og fenolftalein **27,10 mL**.
- `node tools/kjemi/lek.ts --kort --tid 5 "20 mL 0,1125 M ammoniakk" "3 dråper metylrødt" "22,4 mL 0,1 M saltsyre"` gir pH 7,08 og gul farge rett før spranget (ekvivalens ved 22,5 mL).
- *Til skriptet:* `10 mL salmiakk` tolkes riktig og inneholder 95,8 g/L NH₃. Vilkår for omslaget: `hue: [330, 42], metningMin: 0.2`.

**Kilde.** [WIKI-IND] [NBS-NH4] [COOP-SDB] [JOVE-TITR] (sammendrag) [BEREGNET]

---

### K23 · `totalsyre-juice` · Totalsyre i juice
**Nivå** kjemi1 · **Tema** Syrer og baser · **Mål** KM6233, KM6236, KM6228, KM6238 · **Tid** 75 min · **Vanskegrad** 2

**Hensikt.** Bestemme hvor mye syre det er i eplejuice og sitronsaft ved titrering med lut.

**Teori.**
- Den sure smaken i frukt kommer av organiske syrer. Epler inneholder mest eplesyre, som kan gi fra seg to protoner. Sitroner inneholder mest sitronsyre, som kan gi fra seg tre.
- pH sier hvor mye H₃O⁺ som er fri akkurat nå. Titreringen teller alle protonene syrene kan gi fra seg. I eplejuice med pH 3,5 er bare 0,3 mmol/L fritt, mens luten finner nesten 60 mmol/L.
- Juice inneholder flere syrer. Derfor oppgir man **totalsyre** og regner som om alt var den viktigste syren: eplesyre i eplejuice og sitronsyre i sitronsaft.
- Noe av syren i frukten er allerede nøytralisert av kalium. Den delen måles ikke, og derfor er totalsyren litt lavere enn det virkelige innholdet av eplesyre.
- Syrene er svake. Ekvivalenspunktet ligger over pH 7, ved ca. 8,5, og fenolftalein passer.

**Utstyr.** `byrette`; `stativ`; `byretteklemme`; `erlenmeyerkolbe` 250 ×4; `pipette` 10, 25; `malekolbe` 100; `malesylinder` 50; `begerglass` 100 ×2; `trakt`; `drapeteller`; `phmeter`; `phelektrode`

**Kjemikalier.**
- `eplejuice` klar og uten tilsatt sukker, 3 × 25,00 mL
- `sitronsaft` silt, 10,00 mL fortynnet til 100 mL
- `NaOH` 0,100 M, ca. 90 mL
- `fenolftalein` 5 dråper per titrering
- `H2O` destillert, 50 mL per titrering

**Framgangsmåte → observasjon.**
1. Mål pH i eplejuicen og i sitronsaften. → Ca. 3,5 og ca. 2,3.
2. Pipetter 25,00 mL eplejuice over i en erlenmeyerkolbe. Tilsett 50 mL vann og 5 dråper fenolftalein. → Gyllen løsning. Vannet gjør fargen lysere, så omslaget blir lettere å se.
3. Fyll byretta med 0,100 M natronlut, og les av. → 0,00 mL.
4. Gjør en rask prøvetitrering. Sving kolben mot et hvitt ark. → Rosa skyer som forsvinner, og så blir løsningen **oransjerød** ved ca. 14,5 mL.
5. Titrer to nye prøver nøyaktig. Tilsett én dråpe om gangen fra 13,5 mL. Stopp når den rødlige fargen varer i minst 10 sekunder. → To avlesninger som skiller seg med høyst 0,1 mL.
6. Pipetter 10,00 mL sitronsaft over i en 100 mL målekolbe, fyll til merket og bland. → Nesten fargeløs, svakt gul løsning.
7. Titrer 25,00 mL av den fortynnede sitronsaften på samme måte. → Tydelig omslag fra fargeløs til **rosa** ved ca. 21,3 mL.
8. Regn ut totalsyren i g/L, og sammenlikn de to. → Sitronsaften inneholder ca. 15 ganger så mange sure protoner per liter.

**Ligninger.** `C₄H₆O₅(aq) + 2OH⁻(aq) → C₄H₄O₅²⁻(aq) + 2H₂O(l)` ; `C₆H₈O₇(aq) + 3OH⁻(aq) → C₆H₅O₇³⁻(aq) + 3H₂O(l)`

**Måledata.** Eplejuice: 14,8 mL (prøvetitrering), 14,50 mL og 14,55 mL. Sitronsaft fortynnet 1 : 10: 21,30 mL. Skriptet gir 14,75 mL, 14,50 mL, 14,50 mL og 21,35 mL. pH er 3,50 i eplejuicen og 2,35 i sitronsaften.

**Regneeksempel.** Eplejuice: snitt 14,53 mL. n(OH⁻) = 0,01453 L · 0,100 mol/L = 1,453 mmol. n(eplesyre) = 1,453/2 = 0,726 mmol. m = 0,726 mmol · 134,09 g/mol = 97,4 mg i 25,00 mL, altså **3,9 g/L**.
Sitronsaft: n(OH⁻) = 2,130 mmol. n(sitronsyre) = 2,130/3 = 0,710 mmol i 2,500 mL saft, altså 0,284 mol/L. Det er 0,284 · 192,12 = **54,6 g/L**.
Til sammenlikning fant et kanadisk undervisningsopplegg 3,96 og 3,84 g/L i to eplejuicer [WATERLOO-JUICE].
Stoffmengde sure protoner: 1,453 mmol/0,02500 L = 58 mmol/L i eplejuice og 2,130 mmol/0,002500 L = 852 mmol/L i sitronsaft. Forholdet er 14,7.

**HMS.** Natronlut 0,1 M irriterer øynene. Bruk vernebriller. Juice som har vært på laben, skal ikke drikkes. **Avfall.** Alt kan gå i vasken.

**Spørsmål.** Hvorfor kan du ikke regne ut syremengden bare av pH? → Syrene er svake, og bare en liten del av protonene er fri. ;; Hvorfor deler vi på 2 for eplesyre og 3 for sitronsyre? → Eplesyre gir fra seg to protoner og sitronsyre tre når de titreres til pH 8–9. ;; Hvor mye natronlut hadde du trengt til 25,00 mL ufortynnet sitronsaft? → Ca. 213 mL, mer enn fire fulle byretter. Derfor fortynnes den. ;; Det legges til vann i kolben før titreringen. Påvirker det svaret? → Nei. Stoffmengden syre er den samme. ;; Hvordan kan du titrere rød druejuice? → Med pH-meter til pH 8,2, for fargen skjuler indikatoren.

**Feilkilder.** Omslaget er vanskelig å se i farget juice. Fruktkjøtt tetter pipetta. Kullsyre i brusende juice regnes som syre og må kokes av. Natronlut som har stått åpen, har tatt opp CO₂ og er svakere enn merket viser. Askorbinsyre og andre syrer er med i totalsyren.

**Sjekk.** pH i eplejuice 3,5 ± 0,15 og i sitronsaft 2,3 ± 0,15 · fortynnet sitronsaft pH 2,6 ± 0,15 · omslag for 25,00 mL eplejuice ved 14,5 ± 0,2 mL · omslag for 25,00 mL fortynnet sitronsaft ved 21,3 ± 0,2 mL · pH ved omslaget 8,0–8,8 · pH går fra 7 til 9,5 på mindre enn 0,3 mL · eplejuice: kulør 30–40 før omslaget, 23–28 ved første varige skifte og 345–360 en til to dråper senere · sitronsaft: metning < 0,05 før og kulør 310–335 etter · fargen holder seg i 5 min.

**Motorbehov.**
- *Virker i dag:* alt. `titrer` i labverdenen stopper på 14,45–14,50 mL for eplejuice (pH 8,3–8,6) og 21,30 mL for fortynnet sitronsaft (pH 8,1). Regnet av sammensetningen i databasen er fasit 14,58 og 21,35 mL.
- `node tools/kjemi/lek.ts --kort --tid 5 "25 mL eplejuice" "50 mL vann" "3 dråper fenolftalein" "14,6 mL 0,1 M NaOH"` gir pH 8,60 og oransje farge (#e38765).
- *Rekkefølge i skriptet:* Sitronsaften fortynnes rett etter pH-målingen. Da brukes pipetta på 10 mL først, og den på 25 mL til resten.
- *Til skriptet:* vilkår for eplejuice `hue: [290, 28], metningMin: 0.2`, og for sitronsaft `hue: [290, 345], metningMin: 0.08`.
- *Ønske:* eplejuicen er mørk (#a4561b i 100 mL begerglass). Klar eplejuice er lysere gul i virkeligheten (anslag, uten måling). Halvert mengde `sukkerkulor` gjør omslaget lettere å se.
- *Ønske:* druejuice og hvitvin finnes ikke. «100 mL hvitvin» tolkes i dag som sinksulfat, og det bør rettes uansett.

**Kilde.** [WATERLOO-JUICE] [CIDER-TITR] [KRC-JUICE] [BEREGNET]

---

### K24 · `kobberoksid-karbon` · Kobber av kobberoksid og karbon
**Nivå** kjemi1 · **Tema** Redoks · **Mål** KM6235, KM6238, KM6226 · **Tid** 45 min · **Vanskegrad** 2

**Hensikt.** Framstille kobber ved å redusere kobber(II)oksid med karbon, og vise at det dannes karbondioksid.

**Teori.**
- Metaller finnes ofte som oksider i naturen. Skal vi få ut metallet, må oksygenet bort. Metallionene må ta opp elektroner, altså reduseres.
- Karbon er et billig reduksjonsmiddel. Karbonet går fra oksidasjonstall 0 til +4 i CO₂, og kobber går fra +2 til 0.
- Reaksjonen avgir varme, ΔH = −79 kJ per mol CO₂, regnet av dannelsesentalpiene −157,3 kJ/mol for CuO og −393,5 kJ/mol for CO₂. Den må likevel varmes kraftig for å komme i gang, fordi aktiveringsenergien er høy.
- Gassen påvises med kalkvann. CO₂ gir hvitt kalsiumkarbonat.
- Jern framstilles på samme måte i masovnen. Metoden slipper ut CO₂, og industrien leter derfor etter andre reduksjonsmidler, for eksempel hydrogen.

**Utstyr.** `morter`; `reagensror` ×2; `stativ`; `klemme`; `gummipropp` med slange; `bunsenbrenner`; `lighter`; `begerglass` 100 ×2, 250; `vekt`; `spatel`; `urglass`

**Kjemikalier.**
- `CuO` tørt pulver, 2,00 g
- `C` trekull i fint, tørt pulver, 0,20 g (ca. 30 % mer enn nødvendig)
- `kalkvann` 50 mL i begerglass
- `H2O` 50 mL til å slemme bort kullrester

**Framgangsmåte → observasjon.**
1. Bland 2,00 g kobberoksid og 0,20 g trekull godt i en tørr morter. → Jevnt, **svart** pulver.
2. Ha blandingen i et tørt reagensrør. Bank røret lett, så pulveret ligger langs siden og gassen kan slippe ut. Vei røret med innhold. → Noter massen.
3. Fest røret nesten vannrett i klemma. Sett i proppen, og før slangen ned i kalkvannet. → Ingenting skjer ennå.
4. Varm forsiktig langs hele røret, og så kraftig der blandingen ligger. → Først kommer det luftbobler. Etter et par minutter **gløder** blandingen rødt, og gløden brer seg.
5. Følg med på kalkvannet. → Det blir **melkehvitt** i løpet av sekunder når gløden brer seg.
6. **Løft slangen opp av kalkvannet før du slukker brenneren.** → Kalkvannet blir ikke sugd tilbake i det varme røret.
7. La røret kjøle seg ned med proppen i, og vei det. → Det er ca. **0,55 g** lettere.
8. Hell innholdet på et urglass. Rør det ut i vann, og hell av det svarte kullet. → **Rødbrune korn og flak** av kobber blir igjen.

**Ligninger.** `2CuO(s) + C(s) → 2Cu(s) + CO₂(g)` ; `CO₂(aq) + Ca²⁺(aq) + 2OH⁻(aq) → CaCO₃(s) + H₂O(l)`

**Måledata.** Rør med blanding 24,20 g. Etter forsøket 23,66 g. Massetap 0,54 g.

**Regneeksempel.** n(CuO) = 2,00 g / 79,55 g/mol = 25,1 mmol. Det trengs 12,6 mmol C, altså **0,151 g**, så 0,20 g er i overskudd. Teoretisk utbytte av kobber: 25,1 mmol · 63,55 g/mol = **1,60 g**.
CO₂: 12,6 mmol · 44,01 g/mol = **0,553 g**, altså 0,31 L ved 25 °C. Målt massetap 0,54 g er 98 % av det.
Rest i røret: 1,60 g Cu + 0,05 g C = 1,65 g.
Kalkvannet: 50 mL mettet løsning har ca. 1,1 mmol Ca(OH)₂. Den første tideldelen av gassen er nok til å felle alt. Kommer det mye mer, løses noe av bunnfallet igjen som hydrogenkarbonat.

**HMS.** Bruk avtrekk og vernebriller. Med karbon i overskudd og høy temperatur dannes også litt karbonmonoksid, som er giftig og uten lukt. Alt må være **tørt**, for fuktig pulver spruter. **Bland aldri kobberoksid med aluminium-, magnesium- eller sinkpulver**, for det kan eksplodere. Røret er svært varmt lenge. Kobberoksid er meget giftig for vannlevende organismer. **Avfall.** Kobber og kobberoksid samles som tungmetallavfall eller til gjenbruk. Kalkvann går i vasken.

**Spørsmål.** Hva oksideres, og hva reduseres? → Karbon oksideres fra 0 til +4. Kobber reduseres fra +2 til 0. ;; Hvorfor skal slangen opp før flammen slukkes? → Gassen i røret trekker seg sammen når den kjøles. Da suges kalkvann inn i det varme røret, og det kan sprekke. ;; Hvorfor skal røret kjøle seg ned med proppen i? → Varmt kobber reagerer med oksygen i lufta og blir svart igjen. ;; Kan du lage magnesium av magnesiumoksid på samme måte? → Nei, ikke med en brenner. Magnesium binder oksygen mye sterkere enn karbon gjør ved disse temperaturene. ;; Hvor mye CO₂ slippes ut per kilo kobber? → 0,553/1,60 = 0,35 kg.

**Feilkilder.** Dårlig blanding eller for lav temperatur gir uomsatt, svart oksid. Fuktighet i kullet gir for stort massetap. Noe av kobberet oksideres når lufta slipper til. Litt pulver blåser med gassen. CO i gassen gjør at massetapet per mol karbon blir mindre enn for ren CO₂.

**Sjekk.** Ingen synlig reaksjon under 300 °C · reaksjonen starter 1–3 min etter at kraftig varming begynner, når blandingen er 450–650 °C · hele omsetningen tar under 2 min når blandingen er over 600 °C · m(s:Cu) = 1,60 g ± 3 % · m(s:C) som er igjen = 0,03–0,05 g · massetap 0,55 ± 0,03 g · 50 mL kalkvann blir melkehvitt (uklart) innen 20 s etter at gløden brer seg · m(s:CaCO₃) er på det høyeste 0,07–0,11 g · produktet er rødbrunt: kulør 10–25 og metning > 0,5 · slukkes brenneren med slangen i væsken, kommer advarselen om tilbakeslag · varmt kobber i åpen luft blir svart på overflaten.

**Motorbehov.**
- *Virker i dag:* reaksjonen i **digel**. 2,00 g CuO og 0,20 g C i `digel` med lokk på `trefot` over full brenner reagerer etter 20 s og gir **1,598 g Cu** innen ett minutt. Digelen når 728 °C. Produktet er rødbrunt (#86472e).
- *Virker i dag:* gass og kalkvann, prøvd ved å tvinge røret til 640 °C. 50 mL kalkvann ble hvitt, med opptil 0,77 mmol CaCO₃ (0,077 g). Slangen i væsken ved slukking ga tilbakeslag med riktig advarsel. Løftet slange ga ingen feil.
- *Mangler (M2):* **reagensrøret blir ikke varmt nok.** Det stanser på 250 °C med vanlig flamme og 285 °C med gass og luft på fullt, uansett hvor mye pulver det er i. Da blir det 0,2 mg kobber på 15 min. I virkeligheten blir glasset rødglødende. Årsak og forslag til rettelse står nederst.
- *Mangler (M3):* fast stoff i røret gir falskt tilbakeslag før brenneren er tent. Se nederst.
- *Bør endres:* karbonmonoksid fra digelen gir hvert 90. sekund rådet «Bruk varmeplate eller vannbad når du varmer brennbare væsker». Det passer ikke for glødende kull. Meldingen bør handle om CO og avtrekk.
- *Nødløsning:* skriv forsøket med digel uten kalkvann. Da faller påvisningen av CO₂ bort, og det er halve poenget. Vent heller på M2.

**Kilde.** [PHYWE-CUO] [SEILNACHT-CUO] [FLINN-CUO] (sammendrag) [RSC-ROR] (sammendrag) [BEREGNET]

---

### K25 · `temperatur-reaksjonsfart` · Temperatur og reaksjonsfart: aktiveringsenergi
**Nivå** kjemi1 · **Tema** Reaksjonsfart og katalyse · **Mål** KM6230, KM6237, KM6238 · **Tid** 80 min · **Vanskegrad** 3

**Overlapp.** K09 `reaksjonsfart-tiosulfat` hadde en temperaturdel. Den er flyttet hit, og K09 handler nå bare om konsentrasjon. Her måles det også under romtemperatur, syra har samme temperatur som resten, og en graf gir aktiveringsenergien.

**Hensikt.** Måle hvordan farten endrer seg fra 10 til 40 °C, og bruke målingene til å finne aktiveringsenergien.

**Teori.**
- Partikler må kollidere med nok energi for å reagere. Den minste energien som trengs, er aktiveringsenergien Ea.
- Når temperaturen stiger fra 20 til 30 °C, øker den gjennomsnittlige farten til partiklene bare med 2 %. Men antallet støt med nok energi blir omtrent doblet når Ea er rundt 55 kJ/mol. Derfor har temperaturen så stor virkning.
- Tiosulfat og syre gir finfordelt svovel, og løsningen blir uklar. Krysset under kolben forsvinner ved den samme mengden svovel hver gang. Farten er derfor proporsjonal med 1/t.
- Arrhenius fant at ln(k) er en rett linje når den tegnes mot 1/T, med T i kelvin. Konsentrasjonene er like i alle forsøkene, så vi kan bruke ln(1/t) i stedet. Stigningstallet er −Ea/R, der R = 8,314 J/(mol·K). *(Arrhenius-ligningen er utvidelse i kjemi 1.)*

**Utstyr.** `erlenmeyerkolbe` 100 ×4; `reagensror` ×4; `malesylinder` 25, 10; `glasskar` ×2 (kaldt og varmt bad); `termometer` eller `temperatursensor`; `stoppeklokke`; `begerglass` 600 (avfall). I tillegg et ark med et tydelig kryss.

**Kjemikalier.**
- `Na2S2O3_5H2O` 0,10 M (24,8 g/L), 4 × 25 mL
- `HCl` 1,0 M, 4 × 5,0 mL
- `H2O` til bad, og isbiter til det kalde badet
- `Na2CO3` 0,5 M, 200 mL i avfallsglasset

**Framgangsmåte → observasjon.**
1. Mål opp 25 mL tiosulfat i fire like kolber og 5,0 mL saltsyre i fire reagensrør. → Alt er fargeløst og klart.
2. Sett en kolbe og et rør med syre i isvann, og et par i romtemperert vann. De to siste parene settes i varmt vann, ca. 36 og 50 °C. → Temperaturen nærmer seg badets. Etter fire minutter er den ca. 10, 20, 30 og 40 °C.
3. Ta opp den kalde kolben når den viser 10 °C. Noter temperaturen, og sett kolben på krysset. → Klar løsning, krysset er tydelig.
4. Hell i syra fra det samme badet på én gang, start klokka og sving én gang rundt. Se rett ned. → Klar i noen sekunder, så blålig, og til slutt **melkehvit med gulskjær**.
5. Stopp klokka når krysset er borte, og mål temperaturen igjen. → Ca. **230 s**. Temperaturen har steget til ca. 11,6 °C. Bruk snittet av de to.
6. Tøm kolben i natriumkarbonatløsningen med en gang. → Reaksjonen stopper, og lukta av SO₂ blir borte. Det bruser lite, for karbonatet er i stort overskudd.
7. Gjør det samme ved 20, 30 og 40 °C. → Ca. **113 s**, **54 s** og **27 s**. Tida halveres omtrent for hver tiende grad.
8. Regn ut 1/T og ln(1/t), og tegn grafen. → Fire punkter på en rett linje som heller nedover.

**Ligninger.** `S₂O₃²⁻(aq) + 2H⁺(aq) → S(s) + SO₂(aq) + H₂O(l)` ; `CO₃²⁻(aq) + H⁺(aq) → HCO₃⁻(aq)` ; `SO₂(aq) + 2CO₃²⁻(aq) + H₂O(l) → SO₃²⁻(aq) + 2HCO₃⁻(aq)`

**Måledata.** Fra simulatoren, én måling per temperatur. På ekte lab bør det være minst to.

| T før (°C) | T etter (°C) | Snitt (°C) | t (s) | 1/t (s⁻¹) | 1/T (10⁻³ K⁻¹) | ln(1/t) |
|---|---|---|---|---|---|---|
| 9,6 | 11,6 | 10,6 | 233 | 0,0043 | 3,524 | −5,45 |
| 19,9 | 19,9 | 19,9 | 113 | 0,0088 | 3,412 | −4,73 |
| 30,4 | 29,8 | 30,1 | 54 | 0,019 | 3,298 | −3,99 |
| 40,6 | 39,9 | 40,3 | 27 | 0,037 | 3,190 | −3,30 |

**Regneeksempel.** Stigningstallet er ((−3,30) − (−5,45)) / ((3,190 − 3,524)·10⁻³ K⁻¹) = −6,4·10³ K. Ea = 6,4·10³ K · 8,314 J/(mol·K) = **54 kJ/mol**.
Fra 20 til 30 °C øker farten 113/54 = **2,1 ganger**.
**Rettet da skriptet ble skrevet.**
- Avfallet: 4 × 5 mmol H⁺ tømmes i 100 mmol CO₃²⁻. Da blir det hydrogenkarbonat og nesten ingen CO₂. «Det bruser» og ligningen med CO₂(g) var derfor feil.
- Temperaturen: Syra i det tynne reagensrøret følger badet raskere enn kolben. Måles temperaturen før syra er i, blir den 0,5–1 °C feil, og Ea ble 58 kJ/mol i den første kjøringen. I skriptet står sensoren i kolben hele tiden, og «ved start» leses av noen sekunder etter blandingen.
- Skriptet gir 10,85 °C 227,9 s; 19,9 °C 110,7 s; 29,95 °C 51,7 s; 39,45 °C 26,0 s. Regresjon gir stigningstall −6,74·10³ K og Ea = **56 kJ/mol**. Tabellen over er fra den første kjøringen.

En måleserie fra et britisk læremiddel, 195 s, 94 s, 53 s og 29,7 s ved 10, 20, 30 og 40 °C [SME-TIO], gir **46 kJ/mol** når den regnes på samme måte, og 52 kJ/mol med alle punktene opp til 60 °C. Elevrapporter og nettkurs oppgir fra ca. 35 til 53 kJ/mol (søkesammendrag). Det finnes altså ikke én sikker fasit.
Usikkerhet: 1 °C feil gir 7–8 % feil i farten. En feil på ±1 °C i begge ender av serien gir ca. ±3–4 kJ/mol i Ea.
Svovel når krysset er borte: 0,18 mmol = 5,8 mg. Bare 7 % av tiosulfatet har reagert, så konsentrasjonen er nesten uendret.

**HMS.** Reaksjonen gir svoveldioksid, som irriterer luftveiene. Astmatikere må være særlig forsiktige. Bruk avtrekk eller god ventilasjon, og varm ikke over 50 °C. Bruk vernebriller. **Avfall.** Tøm hver kolbe i natriumkarbonatløsningen straks. Når svovelet har sunket, filtreres det fra. Løsningen går i vasken og svovelet i restavfallet.

**Spørsmål.** Hvorfor skal syra ha samme temperatur som tiosulfatet? → Kald syre senker temperaturen i blandingen med flere grader. Med syre på 20 °C i den varmeste kolben blir tida 20–25 % lengre. ;; Hvorfor brukes snittet av temperaturen før og etter? → Kolben kjølner eller varmes mens klokka går, og farten følger temperaturen hele veien. ;; Hva betyr en bratt linje i grafen? → Høy aktiveringsenergi. Da påvirkes farten mye av temperaturen. ;; Hvor lang tid ville det tatt ved 0 °C? → T = 273 K gir 1/T = 3,66·10⁻³. Linja gir ln(1/t) ≈ −6,3, altså ca. 560 s. ;; En katalysator senker Ea. Hva skjer med linja? → Den blir slakere og ligger høyere.

**Feilkilder.** Temperaturen endrer seg under målingen. Øyet avgjør når krysset er borte, så den samme personen bør se hver gang. Svovelbelegg i kolben fra forrige måling gjør at krysset forsvinner for tidlig. Ulikt lys. Reaksjonstida ved 40 °C er så kort at en feil på 1–2 s betyr mye.

**Sjekk.** Krysset er borte når n(s:S) = 1,8·10⁻⁴ mol i en 100 mL kolbe (samme grense som i K09, for bunnen er like stor) · tid ved 10, 20, 30 og 40 °C: 244, 112, 54 og 27 s ± 15 % · farten øker 1,9–2,3 ganger per 10 °C · Ea fra de fire punktene 54 ± 5 kJ/mol · temperaturen endrer seg høyst 2,5 °C under målingen · løsningen er blakk: turbiditet ca. 3 per cm, kulør 45–65, metning 0,1–0,2 · pH 1,0–1,2 · kolben når 10, 30 og 40 °C i bad på 5, 36 og 50 °C etter ca. 4 min (3,5–5).

**Motorbehov.**
- *Virker i dag:* alt. Tabellen over er kjørt i labverdenen med bad i `glasskar`, syre i `reagensror` i det samme badet og tid til 1,8·10⁻⁴ mol S.
- `node tools/kjemi/lek.ts --kort --tid 5 "25 mL 0,1 M natriumtiosulfat" "5 mL 1 M saltsyre" vent:108` gir 5,81 mg S (1,81·10⁻⁴ mol) og blakk, lysegul væske ved 19,7 °C.
- *Ønske:* svovelet dannes jevnt fra første sekund, og løsningen blir synlig blakk etter 8 s ved 20 °C. I virkeligheten er det en klar pause først, mens svovelkornene vokser. En pause på 10–20 % av tida (anslag) ville sett riktigere ut.
- *Til skriptet:* bruk `is` for isbiter gjennom tolkeren. I `tilsett` skrives det `{ sub: 'H2O', g: 200, form: 'biter', T: 0 }`.

**Kilde.** [SME-TIO] [LECTIO-TIO] [RSC-448] (sammendrag) [EA-SAMMENDRAG] (sammendrag) [BEREGNET]

---

## Motorbehov samlet, i prioritert rekkefølge

**M1. Stoff oppstår når fuktig, fast stoff tørker (feil, haster).** Gjelder alle forsøk der noe tørkes.
`node tools/kjemi/lek.ts --kort --glass 250 "0,6 g bariumsulfat" "0,1 mL 0,0001 M saltsyre" vent:1800` starter med 1·10⁻⁵ mmol HCl og slipper ut **237 mmol HCl** (8,6 g). Det dannes også 2,6 µg BaCl₂·2H₂O, og pH blir −0,96.
Uten fast stoff til stede er feilen mye mindre, men 1,6·10⁻⁴ mmol ut er fortsatt 16 ganger mer enn det som var i glasset. I labverdenen begynner feilen når væsken er under ca. 2 µL. Massebalansen bør holdes også for de siste mikroliterne, og resten av væsken bør fjernes når den er mindre enn en fast grense.

**M2. Reagensrør i brennerflamme blir for kaldt (K24 og andre forsøk som krever over 300 °C).** I dag 250–285 °C.
Glass leder varme dårlig, 1,1 W/(m·K). Med 1,2 mm vegg er kjøleribben som følger temperaturen til innholdet, bare √(k·t/h) ≈ 0,5–0,8 cm lang. `src/lab/heat.ts` linje 127 (`ribbe`) lar opptil 57 % av hele den tomme veggen, ca. 9 cm, avgi varme.
Et eget regnestykke med tallene i `heat.ts` gir 282 °C med dagens ribbe, **576 °C** med ribbe på høyst 1 cm, og ca. 700 °C hvis flammen også dekker de nederste 2 cm av siden. `flater()` bør dessuten regne med volumet av tørt pulver. I dag brukes bare væskevolumet, så røret regnes som tomt.
Krav: 2 g tørt pulver skal nå 550–700 °C på 1–3 min med åpen luftring. Begerglass og kolber med væske må ikke endres.

**M3. Falskt tilbakeslag når det er fast stoff i røret (feil, liten rettelse).** 5 g NaCl i et reagensrør med slange til kalkvann suger 2,7 mL væske inn i røret ved romtemperatur, uten at noe er varmet. Det samme skjer med 2 g karbon (1,0 mL) og 10 g CuO (1,7 mL).
`gasstrykk()` i `src/lab/gasflow.ts` linje 88 trekker fra væskevolumet, men ikke `mix.fastVolum`. `Mixture.gassvolum` trekker fra begge. Trykket blir derfor regnet for lavt.

**M4. Slippe gass fra lighteren inn i en omvendt sylinder (K20).** Ny handling og `brenselG` i `lighter`, se K20. Gassfysikken og vekta er klare.

**M5. Utstyr til gravimetri (K21, også nyttig for E18 og K17).** Vekt med 0,001 g oppløsning, varmeskap 50–110 °C, og løst filterpapir som kan veies.

**M6. Riktig melding ved CO fra glødende kull (K24).** I dag kommer rådet om vannbad for brennbare væsker gjentatte ganger.

**M7. Små ønsker.** Pause før løsningen blir blakk (K25), lysere eplejuice (K23), fine korn gjennom filteret når felling skjer kaldt (K21), våt lighter (K20), «hvitvin» som ikke blir sinksulfat.

## Kilder

«Lest» betyr at siden eller dokumentet er åpnet og lest. «Sammendrag» betyr at bare søkemotorens sammendrag er brukt, og tallet er ikke kontrollert i originalen.

| Nøkkel | Kilde | Lest | Brukt til |
|---|---|---|---|
| UDIR-KV532 | [Udir, kompetansemål etter kjemi 1 (Grep-API)](https://data.udir.no/kl06/v201906/kompetansemaalsett-lk20/KV532) | ja | Koder og innhold i kompetansemålene |
| FLINN-BUTAN | [Flinn Scientific, Molar Mass of Butane](https://www.flinnsci.com/api/library/Download/a2be5b406f58415b80fbcc3c02c9d932) | ja | Framgangsmåte, dypping av lighteren, størrelsen på feilene |
| AACT-BUTAN | [AACT, Molar Mass of Butane](https://teachchemistry.org/classroom-resources/molar-mass-of-butane) | ja | Lik vannhøyde, fordel med stor sylinder |
| LECTIO-BUTAN | [Dansk øvelse, «Hvad består lightergas af?»](https://www.lectio.dk/lectio/23//lc/65114380368/res/65157294323/lightergas_jan2021.docx) | ja | 250 mL sylinder, butan og isobutan kan ikke skilles |
| CLAS-SDB | [Clas Ohlson, sikkerhetsdatablad for butanpatron](https://www.clasohlson.com/medias/sys_master/h3c/hf3/68911574974494.pdf) | ja | Sammensetning, H220 |
| TRUMAN-SO4 | [Truman State University, Gravimetric Determination of Soluble Sulfate](https://chemlab.truman.edu/files/2015/07/Gravimetric_Determination_of_Soluble_Sulfate.pdf) | ja | 10 % overskudd, sakte tilsetting, modning, kloridtest |
| LIBRE-SO4 | [LibreTexts, Gravimetric Sulfate Determination](https://chem.libretexts.org/Ancillary_Materials/Laboratory_Experiments/Wet_Lab_Experiments/Analytical_Chemistry_Labs/Gravimetric_Sulfate_Determination) | ja | Temperatur, vask, fremmede ioner i bunnfallet |
| PUBCHEM-BACL2 | [PubChem, bariumklorid (CID 25204)](https://pubchem.ncbi.nlm.nih.gov/compound/25204) | ja (GHS-delen) | H301, H332 |
| WIKI-IND | [Wikipedia, pH indicator](https://en.wikipedia.org/wiki/PH_indicator) | ja (tabellen) | Omslagsområder: metylrødt 4,4–6,2, fenolftalein 8,3–10,0, BTB 6,0–7,6. Andre tabeller avviker med noen tideler |
| NBS-NH4 | [Bates og Pinching 1949, NBS RP1982](https://nvlpubs.nist.gov/nistpubs/jres/42/jresv42n5p419_A1b.pdf) | ja (tabell 3) | pKa(NH₄⁺) 9,4002 ved 20 °C og 9,2449 ved 25 °C |
| COOP-SDB | [Coop Danmark, sikkerhetsdatablad for salmiakk](https://info.coop.dk/media/2404/sik_coop-salmiak-500-ml-fr0997-ean7340191142398_dk-da_v1_0.pdf) | ja | 5–10 % ammoniakk, etsende (H314) |
| JOVE-TITR | [JoVE, titrering av svak base](https://www.jove.com/v/14541) | sammendrag | Ekvivalens-pH 5,28 for 0,1 M NH₃ med 0,1 M HCl uten ekstra vann |
| WATERLOO-JUICE | [University of Waterloo, Chem 13 News](https://uwaterloo.ca/centre-advanced-science-education/news/acid-base-titrations-comparing-acid-content-low-acid-fruit) | ja | Totalsyre i to eplejuicer: 3,96 og 3,84 g/L, pH 3,43 og 3,46 |
| CIDER-TITR | [Cider Workshop, Acid titration](https://cider.org.uk/acid_titration.html) | ja | Omslag som varer i 10 s, pH 8,2 |
| KRC-JUICE | [Kemilärarnas resurscentrum, eplesyre i eplejuice](https://www.su.se/download/18.5e74cf3a19ed465ddcdec1/1782394229063/Masshalten_appelsyra_i_appeljuice_2.pdf) | ja | Skoleversjon, avfall i vasken |
| PHYWE-CUO | [Phywe P7154400](https://phywe-itemservice.s3.eu-central-1.amazonaws.com/sites/DMS-Phywe/PROD/de-DE/item/phy_itemtestinstruction/P7/P7154400/P7154400_de.pdf) | ja | Oppsett med kalkvann, oppvarming til glød, avfall |
| SEILNACHT-CUO | [Seilnacht, Reduktion von Kupferoxid](https://seilnacht.com/Download/kupfero2.pdf) | ja | Tørt rør, vannrett klemme, advarsel mot aluminium- og magnesiumpulver |
| FLINN-CUO | [Flinn Scientific, Copper from Copper Oxide](https://www.flinnsci.com/api/library/Download/1e720c17a92a4d6985ed9ad08d756629) | sammendrag | 2 g CuO, karbon i overskudd |
| RSC-ROR | [RSC, Making a reaction tube](https://edu.rsc.org/experiments/making-a-reaction-tube/695.article) | sammendrag | Et pyrexrør i brennerflamme blir rødglødende på ½–2 min |
| SME-TIO | [Save My Exams, WJEC: saltsyre og tiosulfat](https://savemyexams.com/gcse/chemistry_combined-science/wjec/18/revision-notes/chemical-substances-reactions-and-essential-resources/rate-of-chemical-change/hydrochloric-acid-and-sodium-thiosulfate) | ja | Tider ved 10–60 °C (25 mL 40 g/L tiosulfat og 5 mL 1 M HCl). Kan være konstruerte øvingstall |
| LECTIO-TIO | [Dansk øvelse om tiosulfat og syre](https://www.lectio.dk/lectio/23//lc/72080141952/res/72080141953/Reaktionshastighed%20thiosulfat_marts2023.docx) | ja | Konsentrasjoner i skolen |
| RSC-448 | [RSC, The effect of temperature on reaction rate](https://edu.rsc.org/experiments/the-effect-of-temperature-on-reaction-rate/448.article) | sammendrag | Snitt av start- og sluttemperatur |
| EA-SAMMENDRAG | Flere elevrapporter, og [Ask A Scientist](https://webarchive.library.unt.edu/eot2008/20080916005056/http://newton.dep.anl.gov/askasci/chem03/chem03872.htm) | sammendrag | Ea 35–53 kJ/mol. Ingen er en autoritativ kilde |
| BEREGNET | Egne beregninger: gassloven med Bucks formel for damptrykk, støkiometri, protolyse (γ = 1 og Davies), lineær regresjon | – | Alle fasitsvar |
