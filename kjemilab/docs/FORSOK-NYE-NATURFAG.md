# Nye naturfagforsøk (N26–N32) – fagkilde for håndboken

Sju vanlige skoleforsøk som manglet i håndboken. Dokumentet er råstoff for skriptene i `src/handbook/forsok/` og har samme oppbygging som
`docs/FORSOK.md`, med tre felt i tillegg: **Teori.** (går til `bakgrunn`), **Måledata.** og **Motorbehov.** Konvensjonene i `docs/FORSOK.md` gjelder også her:
gassvolum ved 25 °C og 1 atm (Vm = 24,5 L/mol), 1 dråpe = 0,05 mL, romtemperatur 20–25 °C.

| Nr | id | Skrevet? | Det viktigste som mangler i motoren |
|---|---|---|---|
| N26 | `gjaring-karbondioksid` | ja | gassfarten synker ikke mellom 40 og 50 °C |
| N27 | `amylase-stivelse` | ja, med dryppebrett | jod stopper ikke enzymet; mellomfargene fiolett og rødbrun |
| N28 | `fotosyntese-vannplante` | ja | bobler fra planten |
| N29 | `ledningsevne-stoffer` | ja, med metallstrimler | – |
| N30 | `termisk-spalting` | ja | brennerflammen gir for lav temperatur i reagensrøret |
| N31 | `energi-i-nott` | ja, med potetgull som nøttefritt alternativ | – |
| N32 | `ammoniakk-framstilling` | ja, også vann som suges inn | omvendt kolbe; ekte springvann med stråle |
| N33 | `tetthet-metaller` | ja, kom til senere og har ikke egen fagdel | store stykker tegnes som høyst tre stenger |

Alle sju forsøkene er skrevet. De ligger i `src/handbook/forsok/naturfag-c.ts`, og `tests/handbok-naturfag-c.test.ts` regner ut resultatene slik eleven gjør. Der skriptet avviker fra den første utgaven av fagdelen, står det en linje merket **Endret.** med grunnen.

**Slik er tallene merket.** Tall fra andre har lenke. «Lest» og «sammendrag» i kildelista nederst sier om siden er åpnet eller bare sett som søkesammendrag.
«Beregnet» er vår egen utregning. «Anslag» er erfaringstall uten kilde og skal ikke brukes som testkrav. «Motor» er det simulatoren ga 23. desember 2026. Motoren ble endret av andre samme dag, så kjør kommandoene på nytt før tallene blir testkrav.

**Avgrensning mot forsøk som finnes.** Ingen av de sju dobler et forsøk i håndboken, men flere ligger tett på:

- N26 bruker kalkvannsprøven fra N03. Her er den et middel, ikke målet.
- N27 fortsetter der jodprøven i N21 slutter.
- N28 bruker samme indikator og samme likevekt som N25, men i motsatt retning: Planten tar opp CO₂.
- N29 handler om *hvilke stofftyper* som leder. K05 sammenlikner sterke og svake syrer, S01 bygger kretsen, og S15 ser på hva som dannes ved elektrodene.
- N31 er naturfagutgaven av K08. Det nye er mat, varedeklarasjon og energi per gram.

## Kompetansemål

Kodene er fra NAT01-05 ([10. trinn](https://www.udir.no/lk20/nat01-05/kompetansemaal-og-vurdering/kv1078), [Vg1 studieforberedende](https://www.udir.no/lk20/nat01-05/kompetansemaal-og-vurdering/kv1079)), kontrollert mot Udirs eget
grensesnitt 23. desember 2026. Målene er gjengitt i kortform. De som er merket med ny, kom inn i håndboken med disse forsøkene. Temaet «Biokjemi» (N26 og N28) er også nytt.

| Kode | Trinn | Kortform |
|---|---|---|
| KM13854 | 10. trinn | spørsmål, hypoteser, variabler og datainnsamling |
| KM13855 (ny) | 10. trinn | analysere og bruke innsamlede data, vurdere kvaliteten |
| KM13857 | 10. trinn | risikovurdering og sikkerhetstiltak |
| KM13861 | 10. trinn | kjemiske reaksjoner, massebevaring, forbrenning |
| KM13862 | 10. trinn | atommodeller og periodesystemet |
| KM13864 | 10. trinn | energibevaring, omdanning og lagring av energi |
| KM13868 (ny) | 10. trinn | levende og ikke-levende faktorer, energi og stoff i kretsløp |
| KM13870 (ny) | 10. trinn | fotosyntese og celleånding gir energi til alt levende gjennom karbonkretsløpet |
| KM13877 (ny) | Vg1 SF | risikovurdere egne forsøk og håndtere avfallet |
| KM13880 | Vg1 SF | kjemiske bindinger og stoffers egenskaper |
| KM13881 | Vg1 SF | organiske og uorganiske karbonforbindelser |
| KM13885 (ny) | Vg1 SF | bioteknologi |
| KM13888 | Vg1 SF | næringsstoffer og kosthold |

---

## Forsøkene

### N26 · `gjaring-karbondioksid` · Gjæring: Gjær lager karbondioksid
**Nivå** naturfag · **Tema** Biokjemi · **Mål** KM13870, KM13854, KM13855, KM13881, KM13885 · **Tid** 50 min · **Vanskegrad** 2
**Hensikt.** Påvise gassen gjær lager av sukker, og undersøke hvordan temperaturen påvirker gjæringen.
**Teori.**
- Gjær er encellede sopper. Når de ikke får oksygen, skaffer de seg energi ved å spalte sukker til etanol og karbondioksid. Det er denne gassen som hever brøddeigen og lager bobler i øl.
- Enzymer i gjærcellene styrer reaksjonen. Enzymer er proteiner som får reaksjoner til å gå fortere. De arbeider raskere når det blir varmere, men blir det for varmt, mister proteinet formen og slutter å virke for godt.
- Vanlig sukker, sakkarose, er to sukkerringer som henger sammen. Gjæren kløyver det først til glukose og fruktose.
- Vann løser mye karbondioksid. 50 mL vann tar opp omtrent 40 mL av gassen ved 25 °C før resten bobler ut. Derfor går det noen minutter før du ser noe.

**Utstyr.** `erlenmeyerkolbe` 100 ×5; `glasskar` ×3; `gummipropp` ×4; `reagensror`; `reagensrorstativ`; `gassproyte`; `vekt`; `malesylinder` 50, 10; `spatel`; `temperatursensor`; `stoppeklokke`; `stativ` ×2; `klemme` ×4; `urglass`
**Kjemikalier.**
- `sakkarose` 5,0 g i hver kolbe
- `gjaer` (tørrgjær) 1,0 g i kolbe 1–4; ingen i kolbe 5
- `H2O` 50 mL i hver kolbe, med samme temperatur som badet
- `kalkvann` 5 mL i reagensrøret
- `H2O` 1500 mL per vannbad (20, 40 og 60 °C)

Mengdene er de samme som i kjente oppskrifter: 5 g glukose og 1 g gjær i 50 mL vann på 30–40 °C ([RSC-GJAR](https://edu.rsc.org/experiments/fermentation-of-glucose-using-yeast-14-16-years/470.article)), og 1,0 g gjær og 10 g sukker i 100 mL ([LECTIO-GJAR](https://www.lectio.dk/lectio/291//lc/74184170918/res/74184170919/G%C3%A6ring.pdf)).

**Framgangsmåte → observasjon.**
1. Vei opp 5,0 g sukker i kolbe 1 og tilsett 50 mL vann på 40 °C. Sving til sukkeret er løst, og sett kolben i vannbadet på 40 °C. → Klar, fargeløs løsning.
2. Mål 5 mL kalkvann over i reagensrøret. → Klart og fargeløst.
3. Tilsett 1,0 g gjær, sving kolben, sett i proppen og led slangen ned i kalkvannet. Start klokka. → Løsningen blir grumsete og lysebrun. De første minuttene skjer det lite.
4. Vent til kalkvannet forandrer seg. → Boblene kommer langsomt og så tettere. Kalkvannet blir blakt og så melkehvitt. Gassen er karbondioksid. Det legger seg skum i kolben, og det lukter gjær og alkohol.
5. Ta slangen opp av kalkvannet, og tøm kolbe 1. Gjør klar tre bad på 20, 40 og 60 °C. → Kontroller med temperatursensoren.
6. Løs 5,0 g sukker i 50 mL vann i kolbe 2–5, med samme temperatur som badet. Kolbe 2 og 5 på 40 °C, kolbe 3 på 20 °C, kolbe 4 på 60 °C. → Klare løsninger.
7. Ha 1,0 g gjær i kolbe 2, 3 og 4. Kolbe 5 uten gjær er kontrollen. Skyv gassprøytene til 0 mL, sett i proppene og start klokka. → Hver propp skyver ca. **2 mL** luft inn i sprøyta.
8. Les av etter 3 min og etter 10 min. → 40 °C: rundt **35 mL**. 20 °C: rundt **7 mL**, for det meste av gassen er fortsatt løst i vannet. 60 °C: rundt 6 mL, som ikke stiger etter 3 min. Gjæren er død. Uten gjær: 3–4 mL luft.

**Endret.** Punkt 5–8 måler alle fire kolbene samtidig i hvert sitt bad, ikke én om gangen i samme kar. Da er tida den samme for alle, badene rekker ikke å bli kalde, og alt får plass i en skoletime.

**Ligninger.** `C₁₂H₂₂O₁₁(aq) + H₂O(l) → 4C₂H₅OH(aq) + 4CO₂(g)` ; `C₆H₁₂O₆(aq) → 2C₂H₅OH(aq) + 2CO₂(g)` ; `Ca(OH)₂(aq) + CO₂(g) → CaCO₃(s) + H₂O(l)`

**Måledata.**

| Vannbad | Gass etter 10 min, motor | Uten luft |
|---|---|---|
| 20 °C | 7 mL | 5 mL (− 2 mL fra proppen) |
| 40 °C | 35 mL | 31 mL (− 3,5 mL, kontrollen) |
| 60 °C | 5,5 mL; 6,5 mL etter 3 min | 0 mL |
| 40 °C uten gjær | 3,5 mL | – |

**Endret.** Kontrollen på 40 °C gjelder bare for kolber på 40 °C. Den viser luft som proppen skyver inn (2 mL) *og* luft som utvider seg i varmen. Kolben på 20 °C blir ikke varmet, så der skal bare de 2 mL fra proppen trekkes fra. Før ble hele kontrollen trukket fra.
Gassen som kommer *ut*, er seks ganger så mye ved 40 °C som ved 20 °C, men gjæringen går bare omtrent tre ganger så fort (målt på etanolen). Resten av forskjellen skyldes at vannet i begge kolbene må mettes med CO₂ først.

Ekte målinger viser samme mønster: En studentmåling ga 483 µL gass på 30 min ved 20 °C, 2450 µL ved 35 °C og 3123 µL ved 40 °C ([UBC-GJAR](https://ojs.library.ubc.ca/index.php/expedition/article/view/184143/183932)), altså seks ganger mer ved 40 °C enn ved 20 °C.
Toppen ligger et sted mellom 31 og 40 °C, litt avhengig av gjæren ([UBC-GJAR2](https://ojs.library.ubc.ca/index.php/expedition/article/view/188352)).

**Regneeksempel.** 5,0 g sakkarose: n = 5,0/342,3 = 0,0146 mol. Det kan gi 4 · 0,0146 = 0,0584 mol CO₂, altså V = 0,0584 · 24,5 = **1,43 L**.
Målt 31 mL CO₂ ved 40 °C: n = 0,031/24,5 = 1,27 mmol, som svarer til 1,27/4 = 0,316 mmol sakkarose = **0,11 g**. Gassen som er løst i vannet, kommer i tillegg: 53 mL med rundt 0,02 mol/L er 0,9 mmol. Til sammen er nesten 0,2 g, 4 % av sukkeret, brukt etter 10 min.

**HMS.** Bruk vernebriller. Kalkvann er etsende og kan skade øynene. Sett aldri en tett propp på en kolbe med gjær: Trykket stiger, og kolben kan sprekke. Kontroller at slangen er åpen. Hold flammer unna. Du skal ikke smake på noe. **Avfall.** Alt kan skylles ned i vasken med mye vann.
**Spørsmål.** Hvordan vet du at gassen er karbondioksid? → Kalkvannet blir blakt av kalsiumkarbonat. ;; Hvorfor trenger vi en kontroll uten gjær? → For å se hvor mye av volumet som er luft: Proppen skyver litt inn, og lufta i kolben utvider seg når den varmes. ;; Hvorfor stopper gjæringen ved 60 °C? → Enzymene mister formen, og gjæren dør. Den våkner ikke igjen om du kjøler den. ;; Hvorfor kommer det nesten ikke gass de første minuttene? → Karbondioksidet løser seg i vannet til det er mettet, og gjæren trenger tid på å våkne. ;; Hvor blir det av alkoholen når vi baker brød? → Den fordamper i ovnen.
**Feilkilder.** Mye av gassen blir løst i vannet. Lekkasje rundt proppen. Vannbadet blir kaldere underveis. Gammel gjær gir mindre gass. Bobler det lenge i kalkvannet, løser bunnfallet seg igjen.
**Sjekk.** 40 °C, 10 min: 25–40 mL i gassprøyta · 20 °C, 10 min: 5–12 mL · 60 °C: under 7 mL, og ikke mer etter 10 min enn etter 3 min · uten gjær ved 40 °C: 2–5 mL · forholdet 40 °C : 20 °C etter korreksjon: 4–9 · kalkvann (5 mL) ved 40 °C: tydelig blakt etter 3–6 min, `s:CaCO3` > 1·10⁻⁵ mol etter 5 min · pH i kolben 3,9–4,6 etter 10 min · temperatur i kolben innenfor 3 °C av badet, unntatt ved 60 °C (53–57 °C)
**Kilde.** [RSC-GJAR] [CASE-42] [LECTIO-GJAR] [UBC-GJAR] [UBC-GJAR2] [EP-GJAR]

**Motorbehov.**
*Virker i dag.* Hele forsøket er skrevet, og kravene er grønne. Tallene i tabellen kommer derfra. Badene fylles med 20,5, 41,5 og 64 °C, for karene er kalde. Kalkvannet er tydelig blakt etter 4 min 40 s.
Kalkvann ved 40 °C: turbiditet 0,09 /cm etter 3 min, 0,46 etter 5 min og 2,6 etter 10 min.
- `nice -n 10 node tools/kjemi/lek.ts --glass 100 "50 mL vann" "5 g glukose" varm:40 "1 g gjær" vent:300 --tid 1` ga 16,6 mL CO₂ ut av kolben på 5 min. Med `varm:20` ble det 3,8 mL, med `varm:60` 0,7 mL.
- Farten er realistisk. Motoren gir ca. 3,4 mL/min per gram gjær ved 28 °C med rikelig sukker. Et patent på bakegjær oppgir 145–195 mL på 165 min for 285 mg tørrstoff i søt deig, altså 3,1–4,1 mL/min per gram ([EP-GJAR](https://data.epo.org/publication-server/rest/v1.2/patents/EP0306107NWA2/document.pdf)).

*Mangler.*
1. **Regnetid.** Motoren er blitt raskere. Hele forsøket med fire kolber tar 10–15 s på en maskin med mye annet arbeid. En ledig kjerne er ikke målt.
2. **Temperaturoptimum.** Gassfarten er flat fra 39 °C til ca. 51 °C, og `varm:50` ga mer gass enn `varm:40` (19,6 mot 16,6 mL). Ekte gjær taper seg over ca. 40 °C. Forslag: gang `gjaerFart` med 1/(1 + exp((T − 317 K)/1,5 K)). Det gir 0,93 ved 40 °C, 0,32 ved 45 °C og 0,02 ved 50 °C (anslag). Inntil da må skriptet unngå 45–52 °C.
3. **Oppvåkning.** Tørrgjær bruker rundt 10 min på å komme i gang ([CASE-42](https://www.energi.case.dtu.dk/english/-/media/subsites/energi_paa_lager/energi-paa-lager-english/pdf/eksperimenter-enkeltvis/case_eksperimenthaefte_ex42-100511-.pdf)). Motoren har ingen slik forsinkelse, men CO₂ som løser seg i vannet, gir nesten samme inntrykk. Lav prioritet.

---

### N27 · `amylase-stivelse` · Enzymet amylase spalter stivelse
**Nivå** naturfag · **Tema** Næringsstoffer · **Mål** KM13888, KM13854, KM13855 · **Tid** 50 min · **Vanskegrad** 2
**Hensikt.** Følge hvordan amylase bryter ned stivelse, og undersøke hvilken temperatur og pH enzymet trives best ved.
**Teori.**
- Stivelse er lange kjeder av glukose. Kjedene er for store til å komme gjennom tarmveggen, så kroppen må klippe dem opp. Det begynner allerede i munnen: Spytt inneholder enzymet amylase, som klipper på tilfeldige steder inne i kjedene. Bitene blir kortere og kortere, og til slutt er det mest igjen av maltose, som er to glukoseenheter.
- Jod legger seg inne i de lange, snodde stivelseskjedene og gir en blåsvart farge. Halvlange biter gir rødbrun farge, og de korteste gir ingen. Slik kan vi se når stivelsen er brukt opp.
- Et enzym er et protein med en nøyaktig form. Varme gjør at reaksjonen går fortere, men over 60–70 °C faller formen sammen, og enzymet blir ødelagt for godt. Kulde ødelegger ikke enzymet, den gjør det bare langsomt.
- pH virker også inn. Amylase i spytt arbeider best rundt pH 7. I magesekken er det altfor surt.

**Utstyr.** `reagensror` ×6; `reagensrorstativ`; `begerglass` 400 ×3; `varmeplate`; `drapeteller`; `dryppebrett`; `temperatursensor`; `stoppeklokke`
**Kjemikalier.**
- `stivelseslosning` 1 %, 5,0 mL per rør
- `amylaselosning` 0,1 %, 2,0 mL per rør
- `buffer-4`, `buffer-7`, `buffer-10`, 1,0 mL per rør
- `jodlosning` 0,05 mol/L, 3 dråper per rør
- `H2O` 2,0 mL i kontrollen; `H2O` og is til tre vannbad

Volumene følger vanlige oppskrifter: 2 mL stivelse, 2 mL amylase og 1 mL buffer med 1 % løsninger ([PB-AMYLASE](https://practicalbiology.org/bio-molecules/factors-affecting-enzyme-activity/investigating-the-effect-of-ph-on-amylase-activity)), eller 10 mL 1 % stivelse og 2 mL enzym med 3 min temperering ([WJEC-AMYLASE](https://resource.download.wjec.co.uk/vtc/2016-17/Eduqas%20roundup/Biology/teacher%20sheets/Investigation%20into%20factors%20affecting%20enzyme%20action.pdf)). Enzymløsningen her er svakere, så tidene blir lette å måle.

**Framgangsmåte → observasjon.**
1. Gjør klar tre vannbad i begerglass: isvann, 37 °C og 80 °C. → Isvannet holder 0–5 °C så lenge det er is igjen.
2. Ha 5,0 mL stivelsesløsning i seks rør. Tilsett 1,0 mL buffer: pH 7 i rør 1–4, pH 4 i rør 5 og pH 10 i rør 6. Sett rør 1 i isvann, rør 3 i badet på 80 °C og resten i badet på 37 °C. Vent 3 min. → Fargeløse, litt blakke løsninger.
3. Drypp én dråpe jodløsning i brønnene på dryppebrettet. Tilsett 2,0 mL vann i rør 4 og 2,0 mL amylase i de andre, rør 2 til slutt. Start klokka, og ta en dråpe fra rør 2 til den første brønnen. → **Blåsvart.**
4. Ta en dråpe fra rør 2 til neste brønn hvert minutt. → Først blåsvart. Etter **4–5 min** beholder jodet den gulbrune fargen sin: Stivelsen er borte.
5. Ta med en gang rør 2, 4, 5 og 6 opp, og drypp 3 dråper jodløsning i hvert. → Rør 2 (pH 7): **gult**. Rør 4 (uten enzym), rør 5 (pH 4) og rør 6 (pH 10): blåsvarte.
6. Etter 8 min: Prøv en dråpe fra rør 1 og en fra rør 3 på jod. Flytt begge rørene over i badet på 37 °C. → Begge prøvene er blåsvarte.
7. Vent 6 min, ta rørene opp og drypp 3 dråper jodløsning i hvert. → Det kalde røret blir nå **gult**, men det varme er fortsatt blåsvart. Kulde bremser enzymet, varme ødelegger det.

**Endret.** Prøvene settes av på et dryppebrett, ikke på seks urglass, med én dråpe jodløsning i hver brønn. Med tre dråper blir den lille prøven borte i den brune fargen. Alle seks rørene går i samme runde. Før trengte forsøket tre runder og ni rør, og det rekker ingen på 50 minutter. Rør 1 og 3 prøves med en dråpe på brettet, så de samme rørene kan varmes videre.

**Ligninger.** `2C₆H₁₀O₅(aq) + H₂O(l) → C₁₂H₂₂O₁₁(aq)`

**Måledata (motor).** Tid fra enzymet tilsettes, til jod ikke lenger gir blåfarge:

| Temperatur (pH 7) | Tid | pH (37 °C) | Stivelse igjen etter 5 min |
|---|---|---|---|
| isvann, 1–4 °C | ca. 20 min (framskrevet); 64 % igjen etter 8 min | 4 (4,7 i blandingen) | 73 % |
| 20 °C | 8–9 min | 7 (7,2) | 0 % |
| 37 °C (34 °C i røret) | 4–5 min | 10 (9,7) | 91 % |
| 80 °C (70 °C i røret) | aldri; stopper med 57 % igjen | – | – |

Et britisk oppgavesett bruker 50 s som tid ved pH 6 med sterkere enzym ([SME-AMYLASE](https://savemyexams.com/gcse/biology_combined-science/ocr-gateway/18/revision-notes/7-practical-skills/7-1-practical-skills/7-1-4-practical---investigating-enzymatic-reactions)). Vi fant ingen publisert måleserie med samme mengder som her, så tidene over er motorens egne.

**Regneeksempel.** 5,0 mL av en 1 % løsning inneholder 0,050 g stivelse. Hver glukoseenhet i kjeden veier 162,1 g/mol: n = 0,050/162,1 = 0,308 mmol. To enheter gir én maltose: 0,154 mmol · 342,3 g/mol = **0,053 g maltose**. Massen øker litt fordi vann blir bygd inn. Ved 37 °C tar det rundt 4,3 min, altså spaltes det 50/4,3 = **12 mg stivelse per minutt**.
**HMS.** Bruk vernebriller og hansker. Jodløsning farger hud og klær. Enzympulver kan gi allergi og luftveisplager, så bruk ferdig løsning. Under 1 % regnes amylaseløsning som lite farlig ([PB-AMYLASE]). Bruker dere spytt, skal hver elev bare håndtere sitt eget. Vann på 80 °C gir brannskader. **Avfall.** Vasken. Jodrester kan avfarges med litt tiosulfat først.
**Spørsmål.** Hva viser røret uten enzym? → At stivelsen ikke forsvinner av seg selv. ;; Hvorfor virker det kalde enzymet igjen når det blir varmt, men ikke det kokte? → Kulde gjør bare molekylene langsomme. Varme ødelegger formen på enzymet. ;; Hvorfor må prøven fra 80 °C kjøles før du tilsetter jod? → Varmt jod slipper taket i stivelsen, og fargen blir svak selv om det er stivelse igjen. ;; Hvorfor smaker brød søtt når du tygger lenge? → Amylasen lager maltose, som er et sukker. ;; Hva skjer med amylasen i magesekken? → pH er 1–3, og enzymet slutter å virke.
**Feilkilder.** Rørene når ikke helt temperaturen i badet. Enzymløsningen er kald når den tilsettes. For store prøvedråper bruker opp jodet. Uten buffer stiger pH mot 8 fordi amylaseløsningen avgir CO₂, og da går det langsommere.
**Sjekk.** 37 °C, pH 7: `aq:stivelse` < 1·10⁻⁴ mol/L og gul farge med jod etter 5,5 min (4–6 min) · 20 °C, pH 7: ferdig etter 7–10 min · isvann etter 8 min: 50–80 % av stivelsen igjen, svart med jod · 80 °C etter 8 min: over 40 % igjen, svart med jod, og uendret etter 6 min til på 37 °C · kontroll: uendret stivelse, svart · isrøret flyttet til 37 °C i 6 min: gult · pH 4 og pH 10 etter 5 min på 37 °C: svart med jod · pH i blandingene: 4,7 ± 0,3, 7,2 ± 0,2 og 9,7 ± 0,2
**Kilde.** [PB-AMYLASE] [WJEC-AMYLASE] [LECTIO-SPYTT] [SME-AMYLASE]

**Motorbehov.**
*Virker i dag.* Hele forsøket er skrevet, og kravene er grønne: tre begerglass som vannbad (sporet `bad`), reagensrør, pipettering og jodprøve. Resultatene er de i tabellen. Kald, varm og flyttet prøve oppfører seg riktig, også at varmen ødelegger enzymet for godt.
- Prøvene i punkt 4 er også prøvd: 0,1 mL jodløsning på hvert urglass og `pipetter` 0,05 mL fra røret. Svart etter 0, 1, 2 og 3 min, oransje etter 4 min.
- Hele forsøket med seks rør tar 12–16 s å regne ut på en maskin med mye annet arbeid. En ledig kjerne er ikke målt. Rør og urglass med jod koster mest, så skriptet tømmer dem som er ferdig avlest.
- `nice -n 10 node tools/kjemi/lek.ts --glass 25 "5 mL stivelseslosning" "1 mL amylaselosning" vent:120 --hver 30` viser at pH stiger fra 7,0 til 8,1 uten buffer. Buffer må derfor være med.

*Mangler.*
1. *Rettet:* **Dryppebrett** med 12 brønner er i katalogen og i bruk.
2. **Mellomfargene.** I virkeligheten går fargen med jod fra blåsvart til fiolett, rødbrun og gul, fordi kjedene blir gradvis kortere. Motoren går rett fra svart til gul, selv om teksten i `amylase-stivelse` lover fiolett og brunt. Forslag: et mellomstoff `dekstrin` med eget jodkompleks (topp ca. 520–540 nm, rødbrunt), dannet fra stivelse og videre spaltet til maltose med samme fartslov.
3. **Jod stopper ikke enzymet.** Prøvene på urglassene blekner fra svart til gult av seg selv etter 7–10 min, fordi amylasen arbeider videre i jodet. I virkeligheten hemmer jod enzymet, og prøvene kan sammenliknes når serien er ferdig. Meldt til motoren.
4. **Små prøver.** Handlingen `pipetter` med 0,05 mL bør vises som én dråpe fra dråpetelleren.

---

### N28 · `fotosyntese-vannplante` · Fotosyntese: Planten endrer fargen på vannet
**Nivå** naturfag · **Tema** Biokjemi · **Mål** KM13870, KM13868, KM13854, KM13855 · **Tid** 90 min (60 min venting) · **Vanskegrad** 2
**Hensikt.** Vise at en vannplante bruker opp karbondioksid i lys og lager karbondioksid i mørke.

> **Viktig: Ikke bruk vasspest (vannpest).** Vasspest (*Elodea canadensis*) og smal vasspest (*Elodea nuttallii*) står i nesten alle utenlandske oppskrifter, men i Norge har det siden 2009 vært
> forbudt å innføre, holde, selge og sette dem ut ([MDIR-VASSPEST](https://www.miljodirektoratet.no/globalassets/publikasjoner/M347/M347.pdf), FOR-2009-02-17-212). Bruk **hornblad** (*Ceratophyllum demersum*), som vokser vilt i Norge ([SNL-HORNBLAD](https://snl.no/hornblad)) og brukes i samme forsøk ved et
> amerikansk universitet ([ABLE-43](https://www.ableweb.org/volumes/vol-43/?art=24)). Brasiliansk vasspest (*Egeria densa*) er ikke omfattet av dette forbudet, men er vurdert til høy risiko ([SNL-EGERIA](https://snl.no/Egeria_densa)) og bør også unngås. Miljødirektoratet foreslo i februar 2026 forbud mot flere arter
> ([MDIR-2026](https://www.miljodirektoratet.no/aktuelt/nyheter/2026/februar-2026/102-fremmede-arter-kan-bli-forbudt/)). Sjekk gjeldende liste før bestilling. Håndboken skal vise og skrive «hornblad».

**Teori.**
- Planter lager sukker av karbondioksid og vann. Energien får de fra lyset, og oksygen blir til overs. Det kalles fotosyntese.
- Planter ånder også, hele døgnet. I celleåndingen brukes sukker og oksygen, og det dannes karbondioksid. I sterkt lys går fotosyntesen mye raskere enn celleåndingen. I mørket er det bare celleånding.
- Karbondioksid gjør vann svakt surt. Tar planten det opp, stiger pH. Bromtymolblått (BTB) viser det med farger: gul under pH 6, grønn rundt 7 og helt blå over 7,6. Mellom dem glir fargene over i hverandre.

**Utstyr.** `reagensror` ×4; `reagensrorstativ`; `erlenmeyerkolbe` 250; `malesylinder` 100; `drapeteller`; `vekt`; `phmeter`; `phelektrode`; `stoppeklokke`; `plantelampe`; `foliehylse` ×2; `malesylinder` 25; `propp` ×4; `vannplante` ×3; `reagensflaske`; `begerglass`
**Kjemikalier.**
- `springvann` 100 mL
- `bromtymolblatt` 20 dråper
- `mineralvann` 15–20 dråper til de 82 mL som er igjen i kolben, eller pust gjennom et sugerør
- hornblad, tre skudd à 1,0 g, til rør 1, 3 og 4

**Framgangsmåte → observasjon.**
1. Ha 100 mL springvann i kolben og tilsett 20 dråper BTB. → Blå løsning, pH ca. 7,4. Hell 18 mL over i rør 4.
2. Drypp mineralvann i resten av løsningen til den akkurat blir gul. → Blå → grønn → **gul**, pH ca. 6,2.
3. Fyll rør 1, 2 og 3 med 18 mL gul løsning. Tørk av plantebitene med papir, vei dem og legg 1,0 g i rør 1, 2 og 4. Rør 3 er uten plante. Sett på propper. → Rør 1–3 er like gule.
4. Pakk rør 2 og 4 inn i aluminiumsfolie. Sett alle rørene 20 cm fra lampa, med et begerglass vann imellom som tar varmen. → Etter noen minutter kommer det små bobler på bladene i rør 1.
5. Se på rør 1 hvert kvarter. → **Gul → grønn** etter ca. 45 min og **blå** etter ca. 60 min.
6. Ta av folien og sammenlikn etter 60 min. → Rør 1 (lys og plante): blått. Rør 2 (mørke og plante): fortsatt gult. Rør 3 (lys uten plante): fortsatt gult. Rør 4 (blått fra start, mørke og plante): **grønt**.
7. Mål pH i alle rørene. → Omtrent 7,6, 6,1, 6,2 og 6,8.

**Endret.** (1) Rør 2 er nå røret *uten* plante, og rør 3 står i mørket. Da kommer kontrollene i samme rekkefølge som spørsmålene eleven stiller: Er det lyset? Er det planten? (2) Det trengs 18 dråper mineralvann, ikke 10. En del av karbondioksidet slipper ut når kolben svinges. (3) Rørene står i 75 minutter. Etter 60 var rør 1 fortsatt på vei fra grønt til blått. (4) Vannglasset foran lampa er tatt bort, for lampa er en LED-lampe som nesten ikke varmer. (5) 18 mL måles i en sylinder på 25 mL.
**Ligninger.** `6CO₂(aq) + 6H₂O(l) → C₆H₁₂O₆(aq) + 6O₂(g)` ; `C₆H₁₂O₆(aq) + 6O₂(aq) → 6CO₂(aq) + 6H₂O(l)` ; `CO₂(aq) + H₂O(l) ⇌ HCO₃⁻(aq) + H⁺(aq)`

**Måledata.** Kjente tider: grønt til blått etter 30–60 min med et 6 cm skudd i et rør på 25 × 150 mm, og fortsatt gulgrønt i mørke ([CAROLINA-FOTO](https://knowledge.carolina.com/wp-content/uploads/pdfs/Photosynthesis_Teach_Essentials.pdf)). 45 min med 7–8 cm hornblad i et rør på 15 mL ([ABLE-43]). 20–30 min i sol eller sterkt lampelys ([STHLM-FOTO](https://asovuxengymnasium.stockholm.se/siteassets/provningar/tillgangliga-pdfer-for-provningar-i-naturvetenskap/laboration-fotosyntes.pdf)). pH-verdiene i punkt 7 er beregnet.

**Regneeksempel.** Hvor mye CO₂ må planten ta opp? Springvannet har 0,65 mmol/L HCO₃⁻, og pKa = 6,38 ved 20 °C.
[CO₂] = [HCO₃⁻] · 10^(6,38 − pH). Ved pH 6,2: 0,98 mmol/L. Ved pH 7,6: 0,04 mmol/L. Forskjellen er 0,94 mmol/L · 0,018 L = **17 µmol CO₂**.
Planten lager like mye oksygen: 17 µmol · 24,5 mL/mmol = **0,4 mL O₂**. Det meste løser seg i vannet. Derfor er fargen lettere å se enn gassen.
**HMS.** Lampa blir varm, og vann og strøm må holdes fra hverandre. Bruk eget sugerør, og blås, ikke sug. **Avfall.** Vannplanter skal aldri i naturen eller i vasken. En bit på noen få centimeter kan bli en ny bestand. Tørk plantene og kast dem i restavfallet. Løsningen kan helles i vasken.
**Spørsmål.** Hvorfor har vi et rør uten plante? → For å vise at lyset alene ikke endrer fargen. ;; Hva skjer med karbonet planten tar opp? → Det blir bygd inn i sukker og videre i cellulose og andre stoffer i planten. ;; Lager planten karbondioksid i lyset også? → Ja, men den bruker mye mer enn den lager. ;; Hva skjer i rør 1 hvis det blir stående i mørket over natten? → Celleåndingen lager CO₂, og vannet blir gult igjen. 
**Feilkilder.** Svak eller skadet plante. For mye CO₂ i starten: 1 mL mineralvann per rør tar mange timer å bruke opp. Lufta i røret tar opp CO₂. Varme fra lampa øker farten.
**Sjekk.** Startløsning: pH 7,4 ± 0,2 og blå · med 0,6 mL mineralvann per 100 mL: pH 6,2 ± 0,2 og gul · 1,0 g plante i 18 mL i lys: pH 7,0 etter 45 ± 15 min og 7,6 etter 60 ± 20 min, kulør blå · mørke: pH synker med 0,0–0,2 på 60 min, fortsatt gul · uten plante: pH endres mindre enn 0,1 · rør 4: fra pH 7,4 til 6,8 ± 0,2 på 60 min, grønn · O₂ dannet : CO₂ brukt = 1,0 ± 0,05
**Kilde.** [ABLE-43] [CAROLINA-FOTO] [STHLM-FOTO] [AU-FOTO] [KR-FOTO] [VAN-1976] [HYLDGAARD-2012] [MDIR-VASSPEST] [SNL-HORNBLAD] [SNL-EGERIA]

**Motorbehov.**
*Virker i dag.* Hele forsøket er skrevet, og kravene er grønne: hornblad, fotosyntese og celleånding, plantelampe, foliehylse og tett propp. Etter 40 minutter er rør 1 grønt, og etter 75 er pH 7,6. Rør 3 har pH 6,3 og rør 4 pH 6,9. Vannkjemien alene: `nice -n 10 node tools/kjemi/lek.ts --glass 100 --tid 3 luft:0 "100 mL springvann" "20 dråper bromtymolblått" "0,6 mL kullsyrevann"` ga pH 6,22 og gul farge (CO₂ 0,91 mmol/L, HCO₃⁻ 0,66 mmol/L). Uten mineralvann er pH 7,43 og fargen blå.

*Bestillingen.* Punkt 1–5 er laget, se `src/lab/plantelys.ts` og `docs/UTSTYR.md`. Punkt 6 gjenstår.
1. **Stoffet `hornblad`**: grønt plantestoff, tetthet ca. 1,0 g/mL, løses ikke, veies i gram fersk masse. Modell: grønt skudd på 6–8 cm som passer i reagensrør.
2. **Fotosyntese** som reaksjon: `6CO₂ + 6H₂O → C₆H₁₂O₆ + 6O₂`. Sukkeret blir i planten, ikke i vannet.
   Fart = Vmaks · m · [CO₂]/(Km + [CO₂]) · 1,2 · L/(L + 0,2) · Q10-faktor 2 (maks ved 28,5 °C), der L er lyset fra 0 til 1 (L = 1 er metning) og m er fersk masse.
   - Vmaks = **30 µmol CO₂ per gram fersk masse og time ved 20 °C** (anslag ut fra to kilder og de kjente tidene): lys- og CO₂-mettet fart er 50–60 µmol O₂ per mg klorofyll og time ved 30 °C ([VAN-1976](https://pmc.ncbi.nlm.nih.gov/articles/PMC542304/)), med ca. 1 mg klorofyll per gram fersk plante (anslag). En annen studie fant 88–395 µmol O₂ per gram tørrmasse og time ([HYLDGAARD-2012](https://connectsci.au/fp/article/39/9/774/54414/Geographically-distinct-Ceratophyllum-demersum)), som blir 7–32 per gram fersk masse med 8 % tørrstoff (anslag). 50 ved 30 °C svarer til 25 ved 20 °C.
   - Km = **0,15 mmol/L CO₂** (150–170 µmol/L ved pH 4 og 75–95 ved pH 8, [VAN-1976]). Lysmetning ved 600–700 µmol fotoner per m² og s.
   - Kontroll: Med 1,0 g i 18 mL, fullt lys og celleåndingen i punkt 3 trukket fra gir dette pH 7,0 etter 46 min og pH 7,6 etter 63 min. Det passer med kildene.
3. **Celleånding** hele tiden: `C₆H₁₂O₆ + 6O₂ → 6CO₂ + 6H₂O`, **3 µmol CO₂ per gram fersk masse og time ved 20 °C** (anslag, 10 % av Vmaks; vi fant ingen målt verdi), Q10 = 2.
4. **Lys i labverdenen**: `lampe` (vanlig hvitt lys, bryter og avstand) som setter `lys` i beholderen, og **folie** rundt et reagensrør som setter `lys` til 0. I dag finnes bare UV-lampe, og `lys` brukes til UV-reaksjoner. Hvitt lys må være en egen størrelse, ellers vil lampa også sverte sølvklorid og spalte klor.
5. **Tett propp på reagensrør** uten at rommet over regnes som åpent (finnes for gummipropp uten slange; må prøves med planten).
6. *Kan vente:* **oksygenbobler** og oppsamling i omvendt reagensrør under trakt. Med tallene over gir 5 g plante bare 3–4 mL O₂ i timen i beste fall, så det krever et døgn eller tidsraffing. Forsøket bør bygges på BTB.

---

### N29 · `ledningsevne-stoffer` · Hvilke stoffer leder strøm?
**Nivå** naturfag · **Tema** Elektrisitet · **Mål** KM13880, KM13862, KM13854 · **Tid** 45 min · **Vanskegrad** 1
**Hensikt.** Undersøke om metall, salt, sukker og syre leder strøm, og forklare resultatet med partiklene stoffene er bygd av.
**Teori.**
- Strøm er ladde partikler i bevegelse. Et stoff leder bare hvis det har ladninger som kan flytte seg.
- I metaller er de ytterste elektronene løse og kan vandre fra atom til atom. Derfor leder metaller i fast form. Grafitt gjør det samme, selv om det ikke er et metall.
- Salter består av positive og negative ioner. I fast salt sitter ionene fast i et gitter, og stoffet leder ikke. Når saltet løses i vann, blir ionene fri til å bevege seg, og løsningen leder.
- Sukker består av molekyler uten ladning. De blir ikke til ioner i vann, så sukkervann leder ikke.
- Syrer er også molekyler, men de reagerer med vann og lager ioner. Saltsyre gjør det fullt ut og leder godt. Bare litt over 1 % av etansyremolekylene i 0,1 mol/L eddiksyre gjør det, og løsningen leder dårlig.

**Utstyr.** `batteri` 9; `bryter`; `lyspaere` 6; `multimeter`; `elektrodeholder`; `elektrode` (`C`) ×2; `begerglass` 100 ×8; `konduktivitetsmaler`; `vekt`; `spatel`; `glasstav`; `metallstrimmel` ×3 (kobber, sink og jern); `urglass` ×2
**Kjemikalier.**
- `NaCl` fast, 30 g i beger 1
- `H2O` 60 mL i beger 2
- `NaCl` 0,10 mol/L, 60 mL (0,35 g salt) i beger 3
- `NaCl` 1,0 mol/L, 60 mL (3,5 g salt) i beger 4
- `sakkarose` 10 g i 60 mL vann i beger 5
- `HCl` 0,10 mol/L, 60 mL i beger 6
- `etansyre` 0,10 mol/L, 60 mL i beger 7
- `springvann` 60 mL i beger 8

**Framgangsmåte → observasjon.**
1. Koble batteri, bryter, lyspære og multimeter (mA) i serie. Klem de to løse krokodilleklemmene på samme karbonstav, og slutt bryteren et øyeblikk. → Pæra lyser, og amperemeteret viser 300 mA. Kretsen virker, og grafitt leder strøm.
2. Bytt ut karbonstaven med en strimmel av kobber, sink og jern etter tur. → Pæra lyser like sterkt hver gang, 300 mA. Alle metaller leder.
3. Sett elektrodene ned i det faste saltet og slutt bryteren. → Pæra er mørk, og amperemeteret viser **0 mA**.
4. Skyll og tørk elektrodene. Prøv destillert vann. → Mørkt, 0,02 mA.
5. Prøv saltløsningene. Hold bryteren sluttet i bare 5 sekunder. → 0,10 mol/L: mørk pære, men **110 mA**. 1,0 mol/L: Pæra **lyser**, 220 mA. Det bobler ved elektrodene og lukter svakt av klor.
6. Prøv sukkerløsningen. → Mørkt, 0,02 mA, akkurat som rent vann.
7. Prøv saltsyre og etansyre med samme konsentrasjon. → Saltsyra får pæra til å **lyse svakt** (196 mA). Med etansyra er den mørk (7 mA).
8. Mål alle løsningene med ledningsevnemåleren og sett dem i rekkefølge. → Måleren skiller også mellom løsningene som ikke tenner pæra.

**Endret.** Metallene er strimler av kobber, sink og jern, med en klemme i hver ende, så strømmen må gå gjennom hele metallet. Løsningen på 1,0 mol/L lages av det destillerte vannet som nettopp ble prøvd. Da ser eleven at salt og vann ikke leder hver for seg, men sammen. Løsningen er 3,5 g i 60 mL vann.
Punkt 8 måler med skylling mellom hver prøve, fra dårligst til best leder, så rester betyr minst mulig.

**Ligninger.** `NaCl(s) → Na⁺(aq) + Cl⁻(aq)` ; `C₁₂H₂₂O₁₁(s) → C₁₂H₂₂O₁₁(aq)` ; `HCl(g) + H₂O(l) → H₃O⁺(aq) + Cl⁻(aq)` ; `CH₃COOH(aq) + H₂O(l) ⇌ CH₃COO⁻(aq) + H₃O⁺(aq)`

**Måledata (motor, 20 °C, 9 V-batteri og 6 V-pære).** Lysstyrke 1 er normal styrke.

| Prøve | Lysstyrke | Strøm | Ledningsevne | Tabellverdi ved 25 °C |
|---|---|---|---|---|
| karbonstav, kobber, sink, jern | 1,6 | 301 mA | – | – |
| NaCl, fast | 0 | 0 mA | 0 | – |
| destillert vann | 0 | 0,02 mA | 0,0008 mS/cm | – |
| springvann | 0 | 1,4 mA | 0,08 mS/cm | – |
| sakkarose, 10 g i 60 mL (0,44 mol/L) | 0 | 0,02 mA | 0,0007 mS/cm | – |
| etansyre 0,10 mol/L | 0 | 7,5 mA | 0,48 mS/cm | 0,52 (beregnet) |
| NaCl 0,10 mol/L | 0 | 109 mA | 9,4 mS/cm | 10,7 ([LENNTECH](https://www.lenntech.com/data-sheets/filmtec-conductivity-solutions-l.pdf)) |
| HCl 0,10 mol/L | 0,27 | 196 mA | 35,5 mS/cm | 39,2 ([LENNTECH]) |
| NaCl 1,0 mol/L | 0,57 | 218 mA | 71 mS/cm | – |

Ledningsevnen er rundt 10 % lavere ved 20 °C enn ved 25 °C, så motoren stemmer med tabellen. Mønsteret er det samme som i en demonstrasjon fra University of Oregon: Fast salt og fast sukker gir ikke lys, saltløsning gir sterkt lys, sukkerløsning ikke lys og 1 mol/L eddiksyre svakt lys ([OREGON-LED](https://cider.uoregon.edu/node/379), større pære og høyere spenning enn her).

**Regneeksempel.** Saltvann, 0,10 mol/L: Tabellen gir 107 µS/cm for hver mmol/L. 107 · 100 = 10 700 µS/cm = **10,7 mS/cm**.
Etansyre, 0,10 mol/L: [H₃O⁺] = √(1,75·10⁻⁵ · 0,10) = 1,3·10⁻³ mol/L, altså er 1,3 % av molekylene blitt til ioner. Ledningsevnen blir (350 + 41) · 1,3·10⁻³ = **0,52 mS/cm**. Saltsyra leder 39,2/0,52 = **75 ganger** bedre.
Klorgass på 5 s: 0,22 A · 5 s = 1,1 C. n = 1,1/(2 · 96 485) = 5,7 µmol, eller **0,14 mL**.
**HMS.** Bruk vernebriller. Bruk aldri mer enn 12 V, og aldri strøm fra stikkontakten. Hold bryteren sluttet i bare noen sekunder: I kloridløsninger dannes det litt giftig klorgass ved den positive elektroden. Sørg for god lufting eller avtrekk. Saltsyre på 0,10 mol/L er lite farlig, men skyll søl med vann. **Avfall.** Vasken.
**Spørsmål.** Hvorfor leder ikke fast salt når saltvann gjør det? → Ionene sitter fast i gitteret og kan ikke flytte seg før saltet løses eller smelter. ;; Hvilke partikler fører strømmen i metallet, og hvilke i saltvannet? → Elektroner i metallet, ioner i saltvannet. ;; Pæra er mørk i 0,1 mol/L saltvann. Betyr det at løsningen ikke leder? → Nei, det går 110 mA, men det er for lite til at tråden gløder. ;; Hvorfor er det farlig å bruke elektriske apparater i badekaret når rent vann nesten ikke leder? → Badevann inneholder oppløste ioner, og kroppen inneholder saltvann. ;; Hvorfor skyller vi elektrodene mellom hver prøve? → Rester av salt gjør at neste løsning leder bedre enn den skal.
**Feilkilder.** Dårlig skylte elektroder. Ulik dybde og avstand mellom elektrodene. Bobler på elektrodene bremser strømmen etter hvert. Pæra trenger ca. 0,15 A før den gløder synlig.
**Sjekk.** Fast NaCl: < 0,1 mA og mørk pære · destillert vann og sukkerløsning: < 0,1 mA · NaCl 1,0 mol/L: 180–260 mA, lysstyrke > 0,3 · NaCl 0,10 mol/L: 80–140 mA, lysstyrke 0 · HCl 0,10 mol/L: 150–230 mA, lysstyrke 0,1–0,5 · etansyre 0,10 mol/L: 3–15 mA · ledningsevne ved 20 °C: NaCl 0,10 mol/L 9,5 ± 0,5, HCl 0,10 mol/L 35 ± 2, etansyre 0,10 mol/L 0,48 ± 0,05, springvann 0,05–0,2 mS/cm · forholdet HCl : etansyre 65–85
**Kilde.** [RSC-LEDER] [OREGON-LED] [LECTIO-ION] [LENNTECH]

**Motorbehov.**
*Virker i dag.* Alt i tabellen er kjørt i labverdenen: `batteri` 9 → `bryter` → `lyspaere` 6 → `elektrode` C i `elektrodeholder` på `begerglass` 100 med 60 mL → `multimeter` i stilling mA → tilbake. Elektroder i tørt salt gir brutt krets, slik det skal være. Motoren melder også klorlukt og bobler.
- Bruk 9 V-batteri og **6 V-pære**. Pæra på 2,5 V ryker på 9 V. Med 4,5 V-batteri og 2,5 V-pære lyser 1,0 mol/L NaCl svakt (0,27) og 0,10 mol/L HCl knapt (0,08).
- Multimeteret i stilling mA leses av i mA, også i betingelsen `maler` (180–260). Tidligere var avlesningen i ampere.
- Metallene: Begge ledningene settes på den ene kontakten til strimmelen (`klemme`). Da går strømmen gjennom selve klemma, og alle strimlene gir samme strøm. Det er riktig svar for metaller, men en tråd med stor motstand kan ikke prøves slik.
- Holderen må løftes av begeret før noe kan tilsettes. Bytt derfor beger, eller løft holderen med `løsne`.

*Mangler.*
1. **To kontakter på strimmelen** (punkt 1 og 2). `elektrode` har bare én kontakt (`klemme`), så begge ledningene må sitte på samme sted. Gi `elektrode` en kontakt til i den andre enden (`spiss`), med motstand regnet fra materiale og mål (en kobberstrimmel på 100 × 15 × 1 mm har 0,1 mΩ).
2. To elektroder som berører hverandre, bør slutte kretsen (kontrollen i punkt 1). Lav prioritet. Inntil da kan skriptet kontrollere kretsen ved å koble ledningen forbi elektrodene.

---

### N30 · `termisk-spalting` · Termisk spalting av natron og kobberkarbonat
**Nivå** naturfag · **Tema** Kjemiske reaksjoner · **Mål** KM13861, KM13881, KM13857 · **Tid** 50 min · **Vanskegrad** 2
**Hensikt.** Spalte to karbonater med varme, påvise gassen og vise med vekta at noe har forsvunnet.
**Teori.**
- I en termisk spalting deler ett stoff seg i flere når det blir varmt. Reaksjonen krever energi hele tiden, så den stopper når du tar bort flammen.
- Natron er natriumhydrogenkarbonat, NaHCO₃. Varme gjør det om til soda, vanndamp og karbondioksid. Det er denne gassen som hever en kake med natron i. Begge stoffene er hvite, så du ser ikke på pulveret at noe har skjedd.
- Kobberkarbonat fra flaska er egentlig et basisk salt med samme sammensetning som mineralet malakitt, Cu₂(OH)₂CO₃. Det er grønt og blir til svart kobber(II)oksid.
- Ingen atomer forsvinner. Rørene blir lettere fordi gassene slipper ut.

**Utstyr.** `reagensror` ×4; `reagensrorstativ`; `stativ`; `klemme`; `bunsenbrenner`; `lighter`; `gummipropp`; `vekt`; `spatel`; `malesylinder` 10; `stoppeklokke`; `begerglass`; `reagensflaske`
**Kjemikalier.**
- `NaHCO3` pulver 2,00 g i rør 1
- `Cu2(OH)2CO3` pulver 1,00 g i rør 2
- `kalkvann` 5 mL i rør 3 og 5 mL i rør 4

RSC bruker ca. 2 g av hvert karbonat og 10 mL kalkvann ([RSC-KARBONAT](https://edu.rsc.org/resources/thermal-decomposition-ofmetal-carbonates/450.article)).

**Framgangsmåte → observasjon.**
1. Vei et tørt reagensrør, tilsett 2,00 g natron og vei igjen. → Noter begge massene.
2. Fest røret i klemma med åpningen litt lavere enn bunnen, så vannet som dannes, ikke renner tilbake på det varme glasset. Sett i proppen, og led slangen ned i 5 mL kalkvann. → Klart kalkvann.
3. Tenn brenneren med blå flamme og varm forsiktig. → Etter et halvt minutt bobler det i kalkvannet, som blir **melkehvitt**. Det dugger øverst i røret. Pulveret er fortsatt hvitt, men «koker» av gass.
4. Varm til det slutter å boble, etter 2–3 min. **Ta slangen opp av kalkvannet før du slår av brenneren.** → Boblingen avtar og stopper.
5. La røret bli kaldt og vei det. → Innholdet veier **1,26 g**. 0,74 g er borte.
6. Gjenta med 1,00 g kobberkarbonat og nytt kalkvann. → Det grønne pulveret blir **svart** fra bunnen og oppover. Kalkvannet blir hvitt.
7. La røret bli kaldt og vei det. → Innholdet veier **0,72 g**.

**Ligninger.** `2NaHCO₃(s) → Na₂CO₃(s) + H₂O(g) + CO₂(g)` ; `Cu₂(OH)₂CO₃(s) → 2CuO(s) + H₂O(g) + CO₂(g)` ; `Ca(OH)₂(aq) + CO₂(g) → CaCO₃(s) + H₂O(l)`

**Måledata.**

| Stoff | Før | Etter, beregnet | Massetap | Målt i termovekt |
|---|---|---|---|---|
| NaHCO₃ | 2,00 g | 1,26 g | 36,9 % | 36,95 %, hovedtrinn fra 135 °C, raskest ved 171 °C ([NETZSCH-141](https://analyzing-testing.netzsch.com/_Resources/Persistent/7/8/2/b/782bd5fcce32d3806264bce9e898a895b163701b/2007-141_NaHCO3.pdf)) |
| Cu₂(OH)₂CO₃ | 1,00 g | 0,72 g | 28,1 % | 28,9 %, trinn fra 250 til 362 °C, ferdig ved 375 °C ([QUT-MALAKITT](https://eprints.qut.edu.au/1024/1/3_02_Thermal_stability_of_azurite_and_malachite-TCA-revised.pdf)) |

**Regneeksempel.** 2,00 g natron: n = 2,00/84,01 = 0,0238 mol. Det gir 0,0119 mol Na₂CO₃ = 0,0119 · 106,0 = **1,26 g**, 0,21 g vann og 0,52 g CO₂. Summen er 2,00 g (1,262 + 0,214 + 0,524). Gassvolumet er 0,0119 · 24,5 = **0,29 L CO₂**.
1,00 g kobberkarbonat: n = 1,00/221,1 = 4,52 mmol. Det gir 9,05 mmol CuO = **0,72 g** og 4,52 mmol CO₂ = **0,11 L**.
Kalkvann, 5 mL med 0,02 mol/L, felles helt av 0,10 mmol CO₂, altså bare **2,5 mL gass**. Derfor blir det hvitt så fort.
**HMS.** Bruk vernebriller, og ha håret samlet. Pek aldri åpningen mot noen. Ta slangen opp av kalkvannet før du slutter å varme. Ellers suges kaldt vann inn i det varme røret, og glasset sprekker. Varmt glass ser ut som kaldt glass. Kobberkarbonat er farlig å svelge og irriterer øyne og hud. Ikke virvle opp støv. **Avfall.** Soda og kalkvann i vasken. Kobberoksid og kobberkarbonat samles som tungmetallavfall.
**Spørsmål.** Hvordan vet du at natronet har reagert når det ser likt ut? → Gassen gjør kalkvannet blakt, det dugger i røret, og massen er mindre. ;; Er loven om bevaring av masse brutt? → Nei. Gassene veier akkurat det som mangler. ;; Hvorfor skal slangen opp før du slår av flammen? → Gassen i røret trekker seg sammen når den blir kald, og da suges vannet bakover. ;; Hvorfor blir kalkvannet klart igjen hvis det bobler lenge? → Overskudd av CO₂ gjør kalsiumkarbonatet om til løselig kalsiumhydrogenkarbonat. ;; Hvorfor kan vi ikke spalte soda på samme måte? → Natriumkarbonat er mye mer stabilt og tåler flammen fra en vanlig brenner.
**Feilkilder.** For kort oppvarming, så alt ikke er spaltet. Dugg øverst i røret som veies med. Pulver som blåses ut av gassen. Vei aldri varmt glass: Lufta over stiger, og vekta viser for lite.
**Sjekk.** NaHCO₃ 2,00 g i full blå flamme: `s:NaHCO3` < 0,05 g etter 2–4 min, `s:Na2CO3` 1,26 ± 0,02 g, innholdet veier 1,26–1,30 g etter avkjøling · kalkvann (5 mL): blakt innen 45 s, pH under 7 etter 60–90 s (overskudd av CO₂) · Cu₂(OH)₂CO₃ 1,00 g: minst 85 % til `s:CuO` etter 5 min i full flamme, massetap 28,1 ± 0,5 % når alt er spaltet · ingen `tilbakeslag` når slangen tas opp først; `tilbakeslag` når 10 mL kalkvann står på slangen og brenneren slukkes etter at natronet er ferdig spaltet
**Kilde.** [RSC-KARBONAT] [NETZSCH-141] [QUT-MALAKITT] [OAK-NATRON]

**Motorbehov.**
*Virker i dag.* Alt er kjørt i labverdenen med reagensrør i `klemme`, brenner i sporet `under`, propp og slange til kalkvann.
- Skriptet bruker vinkel 95 grader, altså åpningen så vidt ned. **Endret** fra 100 grader, for motoren varmer ikke rør som peker mer nedover. Meldt til motoren.
- I skriptet: Kalkvannet er hvitt etter 30 s, boblingen stopper etter 2 min 21 s, og innholdet veier 1,27 g. Kobberkarbonat: hvitt kalkvann etter 47 s, alt svart etter 1 min 47 s, innholdet veier 0,72 g.
- NaHCO₃ 2,00 g, `gass` 1 og `luft` 1: 0,27 g igjen etter 90 s, alt spaltet etter 120 s, 1,262 g Na₂CO₃. Innholdet veide 1,29 g etter 5 min avkjøling (med gass og litt fukt). Med standardinnstillingen (`gass` 0,8, `luft` 0,6) tar det 3 min.
- Cu₂(OH)₂CO₃ 1,00 g i full flamme: 48 % spaltet etter 2,5 min, 88 % etter 5 min og 94 % etter 6 min. Kalkvannet blir blakt etter ca. 1 min.
- Tilbakeslag virker: Med 10 mL kalkvann, 4 min oppvarming og slangen nede ble 5 mL sugd inn i røret, med faremelding. Med 5 mL kalkvann suges bare 0,5 mL inn, fordi `sugTilbake` stopper når det er mindre enn 5 mL igjen i glasset.

*Mangler.*
1. **Flammen er for svak mot reagensrør.** Innholdet stopper på 285 °C (natron) og 275–283 °C (kobberkarbonat) selv med full, blå flamme. I virkeligheten blir et reagensrør i den blå flammen 400–500 °C (anslag), og 1 g kobberkarbonat blir svart på 1–2 min (anslag). Et undervisningsopplegg oppgir blakt kalkvann etter 22 s for kobberkarbonat ([SME-KARBONAT](https://savemyexams.com/gcse/chemistry/wjec/18/revision-notes/1-chemical-substances-reactions-and-essential-resources/1-6-limestone/thermal-stability-of-carbonates)). Se på varmeovergangen i `src/lab/heat.ts` for små glass midt i flammen. Inntil det er rettet, må skriptet bruke 1,00 g, full flamme og 6 min.
2. **Falskt tilbakeslag ved oppsett.** Settes propp og slange på med `straks` i samme øyeblikk, er gassrommet i et rør med bare fast stoff ennå tomt (trykk 0), og kalkvann suges inn. Med vanlig avspilling (0,7 s mellom handlingene) skjer det ikke. Gassrommet bør fylles med luft når proppen settes i. Skriptet bør sette i proppen i et steg, ikke i `oppsett`.
3. `sugTilbake` bør virke helt til glasset er tomt, eller til enden av slangen kommer over væsken. I dag er faren nesten borte med den vanlige mengden kalkvann, 5 mL.

---

### N31 · `energi-i-nott` · Hvor mye energi er det i en nøtt?
**Nivå** naturfag · **Tema** Energi · **Mål** KM13864, KM13861, KM13888, KM13855 · **Tid** 45 min · **Vanskegrad** 2
**Hensikt.** Brenne en nøtt under en kolbe med vann, regne ut energien per gram og sammenlikne med varedeklarasjonen.
**Teori.**
- Mat inneholder kjemisk energi. Kroppen frigjør den litt etter litt i celleåndingen. Når nøtta brenner, frigjøres den på noen minutter som varme og lys, men stoffene som går inn og ut, er de samme: Fett og oksygen blir til karbondioksid og vann.
- Varmen fanger vi opp i vann. Det trengs 4,18 J for å varme 1 g vann 1 grad. Varmen vannet har fått, er q = m · c · ΔT.
- Fett har over dobbelt så mye energi per gram som karbohydrat og protein. Nøtter er nesten halvparten fett og brenner derfor lenge og godt.
- Mye av varmen går forbi kolben og ut i rommet. Målingen blir derfor alltid lavere enn tallet på pakken. Forholdet mellom de to kaller vi virkningsgrad.

**Utstyr.** `erlenmeyerkolbe` 100; `stativ`; `klemme`; `temperatursensor`; `vekt`; `malesylinder` 50; `lighter`; `glasstav`; `matholder` (nål i en kork); `mat` ×2; `reagensflaske`
**Kjemikalier.**
- cashewnøtt, en halv, 0,50 g
- potetgull, ca. 1,7 g, som nøttefritt alternativ
- `H2O` 50 mL per forsøk

**Framgangsmåte → observasjon.**
1. Mål 50 mL vann i kolben, fest den i klemma ca. 3 cm over holderen og mål temperaturen. → F.eks. 20,0 °C.
2. Sett nøtta på nåla og vei holderen med nøtta. → Nøtta veier 0,50 g.
3. Tenn nøtta utenfor oppsettet. Hold flammen mot den til den brenner selv. → Det tar 10–20 s. Flammen er gul og soter.
4. Skyv holderen inn under kolben med en gang. Rør forsiktig i vannet. → Temperaturen stiger jevnt. Bunnen av kolben blir svart av sot.
5. Vent til flammen slukner av seg selv, rør og les av den høyeste temperaturen. → Rundt **43 °C** etter omtrent 3 min.
6. La holderen bli kald og vei den igjen. → 0,05 g svart rest. 0,45 g har brent.
7. Regn ut energien per gram og sammenlikn med varedeklarasjonen. → Du får rundt **11 kJ/g**. På pakken står det 25 kJ/g.
8. Gjenta med ostepop og nytt vann. → Den brenner raskere og gir mindre varme per gram.

**Endret.** (1) Potetgull er det nøttefrie alternativet i stedet for ostepop, for det ligger i katalogen og står i samme tabell. (2) Holderen veies sammen med maten før og etter, så eleven slipper å ta av den varme resten. (3) Nøtta ga 20,0 → 40,2 °C med 0,45 g brent, altså 9,4 kJ/g. Potetgullet ga 20,0 → 60,8 °C med 1,53 g brent, altså 5,6 kJ/g. Det brenner fortere og med større flamme, så mer av varmen går forbi kolben.
**Ligninger.** Fettet i nøtta kan skrives som olein: `C₅₇H₁₀₄O₆(l) + 80O₂(g) → 57CO₂(g) + 52H₂O(g)`

**Måledata.** Energi i mat ([MATVARETABELLEN](https://www.matvaretabellen.no/gruppe/notter/), per 100 g; [ostepop](https://www.matvaretabellen.no/ostepop/) og [potetchips](https://www.matvaretabellen.no/potetchips/) har egne sider):

| Matvare | Energi | Fett | Protein | Karbohydrat |
|---|---|---|---|---|
| cashewnøtter | 2458 kJ | 43,9 g | 18,2 g | 29,4 g |
| peanøtter | 2458 kJ | 49,2 g | 25,8 g | 7,6 g |
| mandler | 2485 kJ | 52,1 g | 21,2 g | 6,6 g |
| valnøtter | 2805 kJ | 66,5 g | 14,1 g | 2,8 g |
| ostepop | 2279 kJ | 35,5 g | 8,5 g | 47,0 g |
| potetchips | 2093 kJ | 29,3 g | 6,1 g | 50,5 g |

Ekte måleresultater:

| Oppsett | Resultat | Andel av tallet på pakken |
|---|---|---|
| Peanøtt 0,29 g, 50 mL vann i kolbe med skjerm rundt ([FLINN-NOTT](https://www.flinnsci.com/api/library/Download/f1b0e8cf06624228b2fb45539e215b94)) | 36,6 → 53,3 °C, 12,0 kJ/g | 49 % |
| Peanøtt 0,20 g, samme oppsett ([FLINN-NOTT]) | ΔT = 10,6 °C, 11,1 kJ/g | 45 % |
| Ostepop 0,46 g, samme oppsett ([FLINN-NOTT]) | ΔT = 16,5 °C, 7,5 kJ/g | 33 % |
| Nøttekjerner 0,2 g, 50 mL vann, isolert kalorimeter ([SIS-45](https://scienceinschool.org/wp-content/uploads/2018/11/issue45_nutshells.pdf)) | ca. 50 % under litteraturverdien | ca. 50 % |
| Andefett 0,76 g, 25 mL vann i åpent reagensrør ([CASE-41](https://www.energi.case.dtu.dk/english/-/media/subsites/energi_paa_lager/energi-paa-lager-english/pdf/eksperimenter-enkeltvis/case_eksperimenthaefte_ex41-100511-.pdf)) | 22,4 → 53,3 °C, 4,3 kJ/g | 11 % |

**Regneeksempel.** 0,45 g cashewnøtt brant, og 50 mL vann gikk fra 20,0 til 43,0 °C.
q = 50 g · 4,18 J/(g·K) · 23,0 K = 4810 J = **4,8 kJ**. Per gram: 4,81/0,45 = **10,7 kJ/g**. Varedeklarasjonen: 2458 kJ/100 g = 24,6 kJ/g. Virkningsgraden er 10,7/24,6 = **43 %**.
Bare teorien: 0,45 · 24,6 = 11,1 kJ ville ha varmet vannet 53 grader.
**HMS.** **Spør om nøtteallergi før timen.** Er noen i klassen eller blant dem som bruker rommet etterpå, allergiske, skal dere ikke bruke nøtter i det hele tatt: Rester kan henge i lufta etter brenningen ([SIS-45]). Bruk ostepop eller potetchips. Bruk vernebriller, ha håret samlet og arbeid på et ildfast underlag i avtrekk eller et godt luftet rom. Ingen skal spise av maten på laben. Glasset og holderen er varme lenge. **Avfall.** Kalde rester i restavfallet, vannet i vasken.
**Spørsmål.** Hvorfor blir svaret lavere enn på pakken? → Mye av varmen går til lufta og glasset, og sot viser at forbrenningen ikke er fullstendig. ;; Hvordan kan du få et bedre resultat? → Sett en skjerm av folie rundt flammen, ha lokk på kolben og sørg for liten avstand. ;; Hvorfor har valnøtt mer energi enn ostepop? → Den inneholder nesten dobbelt så mye fett. ;; Hvor kom energien i nøtta fra? → Fra sola. Treet lagret den i fett gjennom fotosyntesen. ;; En gutt trenger 11 000 kJ per dag. Hvor mange gram nøtter er det? → 11 000/24,6 = 447 g.
**Feilkilder.** Varme som går forbi kolben (størst). Nøtta brenner litt før den kommer under kolben. Sot isolerer glasset. Varmen i glasset er ikke regnet med. Nøtta blir ikke helt utbrent.
**Sjekk.** 0,50 g cashewnøtt under 50 mL vann, 3 cm avstand: ΔT 18–28 °C · brenntid 1,5–4 min · rest 0,03–0,10 g · energi per brent gram 8–13 kJ/g · virkningsgrad 35–55 % · brenning av 0,45 g frigjør 11,1 ± 0,3 kJ i motoren · potetgull gir lavere kJ/g enn nøtt · kolben får sot
**Kilde.** [FLINN-NOTT] [CASE-41] [SIS-45] [MATVARETABELLEN]

**Motorbehov.**
*Virker i dag.* Hele forsøket er skrevet, og kravene er grønne. Før nøtta kom, ble oppvarmingen prøvd med et stearinlys som stedfortreder (70 W) i sporet `under` på klemma og 50 mL vann i `erlenmeyerkolbe` 100: 12,3 kJ frigjort på 180 s ga 20,0 → 46,0 °C, altså en virkningsgrad på **44 %**. Det er midt i det de ekte forsøkene viser.

*Bestillingen, som er laget.*
1. **`nott` som utstyr**: et brennbart objekt på nål i kork. Tilstand som lysene har: `tent`, `brensel`, `brenselG`. Nye linjer i `BRENSEL`: cashew 24,6 kJ/g, peanøtt 24,6, valnøtt 28,0, mandel 24,9, ostepop 22,8, potetchips 20,9. Brennverdien målt i kalorimeter er litt høyere enn på varedeklarasjonen (cashew 25,5 og valnøtt 29,3 kJ/g ifølge [TI-NOTT](https://education.ti.com/-/media/7FE2B5A4BDBB4896AE5FF7E3B2066B95)), men tallet på pakken er det eleven sammenlikner med.
2. **Effekt** 70 W for en halv nøtt på 0,5 g (anslag; gir 2,6 min brenntid), og 120 W for ostepop. Effekten bør avta mot slutten.
3. **Rest**: 10 % av massen blir igjen som svart kull, og flammen slukner når bare det er igjen. Holderen må kunne stå på vekta, både før og etter. Massetapet må stemme med `brenselG`.
4. **Tenning** tar 10–20 s med lighter (anslag), ikke et øyeblikk. Flammen er gul, 3–4 cm høy og gir sot på glasset (`state.sot` finnes for gul brennerflamme).
5. Tre–fire modeller: cashew, peanøtt, valnøtt og ostepop, i hel og brent utgave.

---

### N32 · `ammoniakk-framstilling` · Framstilling og påvisning av ammoniakk (lærerdemonstrasjon)
**Nivå** naturfag · **Tema** Gasser · **Mål** KM13861, KM13857, KM13877 · **Tid** 40 min · **Vanskegrad** 3 · **Demonstrasjon** (læreren, i avtrekk)
**Hensikt.** Lage ammoniakkgass av to faste stoffer og vise at gassen er basisk, løser seg svært godt i vann og danner et fast stoff med hydrogenklorid.
**Teori.**
- Ammoniakk, NH₃, er en fargeløs gass med stikkende lukt. Den er lettere enn luft. Verden lager enorme mengder av den til kunstgjødsel.
- Ammoniumsalter gir fra seg ammoniakk når de blandes med en sterk base. Basen tar et proton fra ammoniumionet. Her er basen kalsiumhydroksid, og litt varme får det til å gå fort.
- Ammoniakk er selv en base. I vann tar noen av molekylene opp et proton fra vannet, og det blir hydroksidioner igjen. Derfor blir fuktig rødt lakmuspapir blått.
- Når ammoniakk møter hydrogenklorid, går protonet andre veien, og det dannes små, hvite korn av ammoniumklorid. To usynlige gasser blir til en hvit røyk.
- Vann løser flere hundre ganger sitt eget volum av ammoniakk. Slipper det litt vann inn i en kolbe med gassen, forsvinner den nesten, trykket faller, og lufttrykket presser mer vann inn.

**Utstyr.** `reagensror`; `stativ` ×2; `klemme` ×2; `bunsenbrenner`; `lighter`; `gummipropp` ×2; `rundkolbe` 250; `erlenmeyerkolbe` 250; `begerglass` 400, 100; `lakmuspapir` rødt; `phpapir`; `vekt`; `morter`; `drapeteller`; `urglass` ×2; `spatel`
**Kjemikalier.**
- `NH4Cl` pulver 2,0 g
- `Ca(OH)2` pulver 2,0 g
- `HCl` konsentrert, 37 %, 0,5 mL i erlenmeyerkolben
- `H2O` 200 mL med `fenolftalein` 6 dråper i begeret på 400 mL
- `H2O` 2 mL til å starte innsugingen

Mengdene er de samme som i et dansk undervisningsopplegg, der røret varmes i ca. 3 min under en omvendt kolbe ([CASE-54](https://www.energi.case.dtu.dk/english/-/media/subsites/energi_paa_lager/energi-paa-lager-english/pdf/eksperimenter-enkeltvis/case_eksperimenthaefte_ex54-100511-.pdf)). RSCs springvann bruker 5 g av hver ([RSC-SPRINGVANN](https://edu.rsc.org/experiments/ammonia-fountain-demonstration/979.article)).

**Framgangsmåte → observasjon.**
1. Slå på avtrekket. Vei opp 2,0 g ammoniumklorid og 2,0 g kalsiumhydroksid, bland dem godt og ha blandingen i et tørt reagensrør. → Det lukter svakt av ammoniakk allerede før du varmer.
2. Fest røret på skrå i klemma og varm forsiktig med blå flamme. → Det dugger øverst i røret. Lukta blir stikkende.
3. Hold et fuktig, rødt lakmuspapir over åpningen, og deretter et fuktig universalpapir. → Lakmuspapiret blir **blått**. Universalpapiret viser pH ca. **11**.
4. Stikk slangen ned i erlenmeyerkolben med 0,5 mL konsentrert saltsyre, og sett så proppen i røret. → Det dannes **tett, hvit røyk** som legger seg som hvitt pulver i kolben.
5. Flytt slangen til en tørr rundkolbe og fyll den med ammoniakk i 1–2 min. Slå av brenneren, og ta proppen ut av reagensrøret. → Ingenting å se. Gassen er fargeløs.
6. Sprøyt 2 mL vann inn i rundkolben, sett straks i en propp med slange, og sett enden av slangen ned i vannet med fenolftalein. → Vannet stiger i slangen av seg selv og strømmer inn i kolben. Der blir det **rødfiolett**. Vannet i begeret blir også rosa, for proppen presser litt ammoniakk ut gjennom slangen. Etter ca. ett minutt går det mye saktere.
   Gjør begerglasset med fenolftalein klart på forhånd. Kolben må ikke stå åpen mer enn et par sekunder.
7. Mål pH i vannet i kolben. → Ca. 11.

**Ligninger.** `2NH₄Cl(s) + Ca(OH)₂(s) → CaCl₂(s) + 2NH₃(g) + 2H₂O(g)` ; `NH₃(aq) + H₂O(l) ⇌ NH₄⁺(aq) + OH⁻(aq)` ; `NH₃(g) + HCl(g) → NH₄Cl(s)`

**Endret.** Punkt 4: Slangen skal på plass før proppen settes i det varme røret. Gassen må ha en vei ut, ellers stiger trykket.
Punkt 6: En åpen kolbe mister ammoniakk hele tiden, i motoren rundt 3 % i sekundet. Da fenolftaleinet ble gjort klart mens kolben sto åpen, ble det sugd inn bare 38 mL. Med alt klart på forhånd og kolben åpen i ca. tre sekunder ble det 66–68 mL.

**Måledata.** Reaksjonen NH₃ + HCl → NH₄Cl frigjør 176 kJ/mol ([SACHSEN-NH4CL](https://cms.sachsen.schule/fileadmin/_special/gruppen/807/Ammoniumchlorid.pdf)). Ved 0 °C løser 1 L vann 1176 L ammoniakk ([WURZBURG-NH3](https://www.chemie.uni-wuerzburg.de/fileadmin/08020000/pdf/erlebnis/ammoniakspringbrunnen.pdf)).
Motor: Med 1,0 g av hvert stoff var 80 % av ammoniumkloridet brukt opp etter 105 s. Med 2,0 g av hvert var halvparten brukt etter 2 min. Rundkolben fikk 30 % ammoniakk etter 90 s. I skriptet, der kolben står åpen i ca. tre sekunder, suges det inn 66–68 mL på 60 s, pH 11,1. En tidligere kjøring, før skriptet fantes, ga 90 mL.

**Regneeksempel.** 2,0 g NH₄Cl: n = 2,0/53,49 = 37,4 mmol. 2,0 g Ca(OH)₂: n = 2,0/74,09 = 27,0 mmol. Det trengs bare halvparten så mange mol kalsiumhydroksid, 18,7 mmol, så ammoniumkloridet bestemmer. Det kan gi 37,4 mmol NH₃ = 0,0374 · 24,5 = **0,92 L** gass, nok til å fylle kolben tre ganger.
Rundkolben på 250 mL rommer 320 mL til randen. Er 30 % av gassen ammoniakk, kan vannet i beste fall fylle 0,30 · 320 = **96 mL**. Typisk blir det 60–80 mL.
Slipper all ammoniakken ut i et klasserom på 200 m³, blir det 0,92 L/200 000 L = 4,6 ppm. Grenseverdien er 15 ppm. Rett over røret er det langt mer.
**HMS.** Læreren gjør forsøket i avtrekk med vernebriller og hansker. Ammoniakk er giftig å puste inn og etser øyne og luftveier. Grenseverdien er 15 ppm (11 mg/m³) over en dag og 50 ppm over 15 minutter. For hydrogenklorid er 5 ppm en grense som aldri skal overskrides ([AT-GRENSE](https://www.arbeidstilsynet.no/regelverk/forskrifter/forskrift-om-tiltaks--og-grenseverdier/8/1/)). Lukt aldri direkte over røret. Konsentrert saltsyre er sterkt etsende og ryker. Varm aldri et rør som er tett, og ta proppen ut av røret før du tar av slangen: Blandingen lager gass en stund etter at flammen er slukket. **Avfall.** La røret bli kaldt i avtrekket. Løs restene i mye vann, nøytraliser med fortynnet saltsyre og hell i vasken.
**Spørsmål.** Hvorfor må lakmuspapiret være fuktig? → Ammoniakk må løse seg i vann for å lage hydroksidioner. ;; Hva består den hvite røyken av? → Små korn av ammoniumklorid, NH₄Cl. ;; Hvorfor stiger vannet opp i kolben av seg selv? → Gassen løser seg i vannet, trykket i kolben faller, og lufttrykket utenfor presser vann inn. ;; Hvorfor bør kolben som samler opp gassen, stå opp ned? → Ammoniakk er lettere enn luft og stiger. ;; Hvorfor skal man ikke bruke ammoniumgjødsel og kalk på åkeren samtidig? → Basen driver ut ammoniakk, og nitrogenet går tapt til lufta.
**Feilkilder.** Fuktig rør eller fuktig kolbe løser gassen før den kommer fram. Luft i kolben gir mindre innsuging. For svak saltsyre gir lite røyk. Blått lakmus viser ingenting: Bruk rødt.
**Sjekk.** Rødt lakmuspapir blir blått innen 60 s oppvarming (`test-lakmus-blå`) · universalpapir viser 10–11,5 · `NH3-HCl` med hvit røyk innen 15 s med 37 % HCl · 1,0 g av hvert stoff: minst 70 % av `s:NH4Cl` brukt etter 2 min · ammoniakk ledet gjennom 50 mL vann med fenolftalein i 2 min: pH 11,2–11,7, rødfiolett · rundkolbe med 25–35 % NH₃ suger inn 60–100 mL på 60 s · pH i kolben 10,8–11,4
**Kilde.** [CASE-54] [RSC-AMMONIAKK] [RSC-SPRINGVANN] [SACHSEN-NH4CL] [WURZBURG-NH3] [AT-GRENSE]

**Motorbehov.**
*Virker i dag.* Alle sju punktene er kjørt i labverdenen, også innsugingen av vann.
- `lakmuspapir` må tas fram i rød utgave (`state: { variant: 'rødt' }`). Uten det kommer papiret i blått, og det skifter ikke farge.
- Motoren gir advarselen «Det lukter stikkende av ammoniakk. Sørg for god ventilasjon.» Sett `avtrekk: true` i `hms`.
- Ikke ta slangen av mens proppen sitter i det varme røret, heller ikke etter at brenneren er slukket: Blandingen lager fortsatt gass, og labben melder at proppen spretter av ved 1,4 bar. Bruk `slukk`, så `løsne` på proppen, så `koble-fra`.

*Mangler.*
1. **Omvendt, tørr kolbe over røret.** Slik samles ammoniakk i virkeligheten ([CASE-54]). I dag kan bare reagensrør og målesylinder snus, og bare i et kar med vann. Klemma må kunne holde en kolbe opp ned (vinkel 180), og gassflyten må ta hensyn til tettheten: NH₃ fortrenger lufta ovenfra. I dag blandes gassen helt i en kolbe som står rett vei. Det gir 30 % ammoniakk, mens en ekte kolbe stående rett vei ville beholdt mindre.
2. **Melding ved ønsket innsuging.** Punkt 6 gir «fare: Tilbakeslag!». Meldingen bør bare komme når glasset som får vann inn, er varmt (over ca. 60 °C) eller blir varmet.
3. **Ekte springvann (kan vente).** Det krever omvendt kolbe høyt i stativ, propp med rett glassrør som rekker opp i kolben, begerglass under, noen dråper vann inn gjennom proppen, og en vannstråle som grafikken tegner fra rørspissen. Trykkfallet og fargen er alt på plass. Med 95 % ammoniakk blir kolben nesten full. RSC gjør forsøket i liten skala. Bygg dette først når punkt 1 er på plass, og kall det gjerne et eget forsøk.
4. **Glasstav dyppet i saltsyre** holdt over røråpningen er den vanlige måten å vise røyken på. I dag må gassen ledes til en kolbe med saltsyre. Lav prioritet.

---

## Samlet motorbehov, i prioritert rekkefølge

| Nr | Behov | Forsøk | Omfang |
|---|---|---|---|
| 1 | Brennbar mat på holder: `nott` med `BRENSEL`-verdier, massetap, kullrest, tenning, modeller | N31 | middels, bygger på lysene |
| 2 | Vannplante `hornblad` med fotosyntese og celleånding, hvit `lampe` og folie; hvitt lys skilt fra UV | N28 | stort |
| 3 | `elektrode` med to kontakter, så strømmen går gjennom hele metallstrimmelen | N29 (går i dag med begge klemmene på samme sted) | lite |
| 4 | Varmere reagensrør i brennerflammen (400–500 °C i stedet for 285 °C) | N30, og flere forsøk med gløding | lite, men må etterprøves i alle brennerforsøk |
| 5 | Jod skal stoppe amylase | N27 | lite |
| 6 | Falskt tilbakeslag når propp og slange settes på med `straks`; tilbakeslag også når det er under 5 mL igjen; meldingen bare for varmt glass | N30, N32 | lite |
| 7 | Omvendt kolbe i klemme og oppsamling av gass som er lettere enn luft | N32, også hydrogen | middels |
| 8 | Dryppebrett med 12 hull | N27, også fellinger og indikatorer | lite |
| 9 | Temperaturoptimum for gjær rundt 40 °C | N26 | lite |
| 10 | Dekstrin med rødbrun jodfarge | N27 | lite |
| 11 | Ammoniakkspringvann med stråle | N32 | stort |
| 12 | Varme i reagensrør som peker mer enn 5 grader nedover | N30 | lite |

## Kilder

Nøklene er nye og står bare her. De må flyttes til `docs/kilder.md` når forsøkene tas inn i `docs/FORSOK.md`. Alle sidene ble hentet 23. desember 2026. Kildene er brukt til mengder, metode og tall, ikke til formuleringer.

| Nøkkel | Kilde | Lest | Brukt til |
|---|---|---|---|
| **[RSC-GJAR]** | RSC/Nuffield: [Fermentation of glucose using yeast](https://edu.rsc.org/experiments/fermentation-of-glucose-using-yeast-14-16-years/470.article) | sammendrag | N26, mengder |
| **[CASE-42]** | DTU, Energi på lager: [Eksperiment 4.2, gjæring](https://www.energi.case.dtu.dk/english/-/media/subsites/energi_paa_lager/energi-paa-lager-english/pdf/eksperimenter-enkeltvis/case_eksperimenthaefte_ex42-100511-.pdf) | ja | N26, bobler etter ca. 10 min |
| **[LECTIO-GJAR]** | Dansk gymnas: [Gæring](https://www.lectio.dk/lectio/291//lc/74184170918/res/74184170919/G%C3%A6ring.pdf) | ja | N26, mengder og temperaturer |
| **[UBC-GJAR]** | University of British Columbia, studentarbeid: [CO₂ fra gjær ved 20–40 °C](https://ojs.library.ubc.ca/index.php/expedition/article/view/184143/183932) | ja | N26, måledata |
| **[UBC-GJAR2]** | Samme tidsskrift: [topp ved 31 °C](https://ojs.library.ubc.ca/index.php/expedition/article/view/188352) | sammendrag | N26, optimum |
| **[EP-GJAR]** | Patent [EP0306107A2](https://data.epo.org/publication-server/rest/v1.2/patents/EP0306107NWA2/document.pdf) | ja | N26, gassfart for bakegjær |
| **[PB-AMYLASE]** | Nuffield/Practical Biology: [pH og amylase](https://practicalbiology.org/bio-molecules/factors-affecting-enzyme-activity/investigating-the-effect-of-ph-on-amylase-activity) | sammendrag | N27, mengder og HMS |
| **[WJEC-AMYLASE]** | WJEC/Eduqas, lærerark: [faktorer som påvirker enzymer](https://resource.download.wjec.co.uk/vtc/2016-17/Eduqas%20roundup/Biology/teacher%20sheets/Investigation%20into%20factors%20affecting%20enzyme%20action.pdf) | ja | N27, metode |
| **[LECTIO-SPYTT]** | Dansk gymnas: [Spyt spalter stivelse](https://www.lectio.dk/lectio/287//lc/74801059621/res/74801059622/Spyt%20spalter%20stivelse%20-%20med%20amylase%20fra%20novozymes.doc) | ja | N27, 0, 37 og 100 °C, avkjøling før jod |
| **[SME-AMYLASE]** | Save My Exams: [amylase ved ulik pH](https://savemyexams.com/gcse/biology_combined-science/ocr-gateway/18/revision-notes/7-practical-skills/7-1-practical-skills/7-1-4-practical---investigating-enzymatic-reactions) | sammendrag | N27, 50 s ved pH 6 |
| **[ABLE-43]** | Firooznia og Morillo 2023: [fotosyntese i hornblad målt med BTB](https://www.ableweb.org/volumes/vol-43/?art=24) | ja | N28, metode og tid |
| **[CAROLINA-FOTO]** | Carolina: [Photosynthesis, lærerark](https://knowledge.carolina.com/wp-content/uploads/pdfs/Photosynthesis_Teach_Essentials.pdf) | ja | N28, tid og farger |
| **[STHLM-FOTO]** | Åsö vuxengymnasium, Stockholm: [Laboration fotosyntes](https://asovuxengymnasium.stockholm.se/siteassets/provningar/tillgangliga-pdfer-for-provningar-i-naturvetenskap/laboration-fotosyntes.pdf) | ja | N28, metode og tid |
| **[AU-FOTO]** | Aarhus Universitet: [Fotosyntese og respiration](https://projekter.au.dk/fileadmin/projekter/havet/Vejledninger/FOTOSYNTESE-OG-RESPIRATION.pdf) | ja | N28, kontrollrør og folie |
| **[KR-FOTO]** | Dansk gymnas: [Fotosyntese og respirasjon](https://www.lectio.dk/lectio/30//lc/68230486270/res/68230486271/%C3%98velsesvejledning%20Foto-resp.%20%28KR%29.pdf) | ja | N28, kullsyrevann som CO₂-kilde |
| **[VAN-1976]** | Van, Haller og Bowes 1976: [fotosyntese i tre vannplanter](https://pmc.ncbi.nlm.nih.gov/articles/PMC542304/) | ja (sammendraget i artikkelen) | N28, fart, Km, lysmetning, 28,5 °C |
| **[HYLDGAARD-2012]** | [Hornblad fra to land](https://connectsci.au/fp/article/39/9/774/54414/Geographically-distinct-Ceratophyllum-demersum) | ja (sammendraget i artikkelen) | N28, 88–395 µmol O₂ per gram tørrmasse og time |
| **[MDIR-VASSPEST]** | Miljødirektoratet M347: [Handlingsplan mot vasspest](https://www.miljodirektoratet.no/globalassets/publikasjoner/M347/M347.pdf) | ja | N28, forbudet |
| **[MDIR-2026]** | Miljødirektoratet: [102 fremmede arter kan bli forbudt](https://www.miljodirektoratet.no/aktuelt/nyheter/2026/februar-2026/102-fremmede-arter-kan-bli-forbudt/) | sammendrag | N28, forslag til nye forbud |
| **[SNL-HORNBLAD]**, **[SNL-EGERIA]** | Store norske leksikon: [hornblad](https://snl.no/hornblad), [Egeria densa](https://snl.no/Egeria_densa) | ja | N28, valg av plante |
| **[RSC-LEDER]** | RSC: [Which substances conduct electricity?](https://edu.rsc.org/experiments/which-substances-conduct-electricity/1789.article) | sammendrag | N29, 6 V, 6 V-pære, karbonelektroder |
| **[OREGON-LED]** | University of Oregon: [demonstrasjon av ledningsevne](https://cider.uoregon.edu/node/379) | sammendrag | N29, fast stoff, løsning og svak syre |
| **[LECTIO-ION]** | Dansk gymnas: [Ionforbindelser, ledningsevne](https://www.lectio.dk/lectio/245//lc/70525472684/res/70525472686/%C3%98vIonforbindelser%20-%20ledningsevne%20og%20elektrolyse%20-%20L%C3%86RER%20%282%29%20%281%29.docx) | ja | N29, fast og oppløst salt |
| **[LENNTECH]** | Lenntech/FilmTec: [Conductivity of solutions](https://www.lenntech.com/data-sheets/filmtec-conductivity-solutions-l.pdf) | ja | N29, tabellverdier |
| **[RSC-KARBONAT]** | RSC: [Thermal decomposition of metal carbonates](https://edu.rsc.org/resources/thermal-decomposition-ofmetal-carbonates/450.article) | sammendrag | N30, 2 g og 10 mL kalkvann |
| **[NETZSCH-141]** | NETZSCH: [Application Sheet 141, NaHCO₃](https://analyzing-testing.netzsch.com/_Resources/Persistent/7/8/2/b/782bd5fcce32d3806264bce9e898a895b163701b/2007-141_NaHCO3.pdf) | ja | N30, massetap og temperatur |
| **[QUT-MALAKITT]** | Queensland University of Technology: [Thermal stability of azurite and malachite](https://eprints.qut.edu.au/1024/1/3_02_Thermal_stability_of_azurite_and_malachite-TCA-revised.pdf) | sammendrag | N30, massetap og temperatur |
| **[OAK-NATRON]** | Oak National Academy: [ligning fra massetap, NaHCO₃](https://www.thenational.academy/teachers/programmes/chemistry-secondary-ks4-higher-aqa/units/calculations-involving-masses/lessons/determining-an-equation-experimentally-sodium-hydrogencarbonate) | sammendrag | N30, ca. 5 g i digel i ca. 10 min |
| **[SME-KARBONAT]** | Save My Exams: [Thermal stability of carbonates](https://savemyexams.com/gcse/chemistry/wjec/18/revision-notes/1-chemical-substances-reactions-and-essential-resources/1-6-limestone/thermal-stability-of-carbonates) | sammendrag | N30, 22 s til blakt kalkvann |
| **[FLINN-NOTT]** | Flinn Scientific: [The Great Peanut Problem](https://www.flinnsci.com/api/library/Download/f1b0e8cf06624228b2fb45539e215b94) | ja | N31, måledata |
| **[CASE-41]** | DTU, Energi på lager: [Eksperiment 4.1, Brænd en nød](https://www.energi.case.dtu.dk/english/-/media/subsites/energi_paa_lager/energi-paa-lager-english/pdf/eksperimenter-enkeltvis/case_eksperimenthaefte_ex41-100511-.pdf) | ja | N31, metode og måledata |
| **[SIS-45]** | Science in School 45: [Bioenergy in a nutshell](https://scienceinschool.org/wp-content/uploads/2018/11/issue45_nutshells.pdf) | ja | N31, 50 % avvik og nøtteallergi |
| **[MATVARETABELLEN]** | Mattilsynet: [matvaretabellen.no](https://www.matvaretabellen.no/gruppe/notter/), tall fra [åpne data](https://www.matvaretabellen.no/api/nb/foods.json) | ja | N31, energi og næringsinnhold |
| **[TI-NOTT]** | Vernier/Texas Instruments: [lærerark om energi i mat](https://education.ti.com/-/media/7FE2B5A4BDBB4896AE5FF7E3B2066B95) | sammendrag | N31, brennverdier |
| **[CASE-54]** | DTU, Energi på lager: [Eksperiment 5.4, Ammoniak i piller](https://www.energi.case.dtu.dk/english/-/media/subsites/energi_paa_lager/energi-paa-lager-english/pdf/eksperimenter-enkeltvis/case_eksperimenthaefte_ex54-100511-.pdf) | ja | N32, mengder og oppsamling |
| **[RSC-AMMONIAKK]** | RSC: [Making and testing ammonia](https://edu.rsc.org/experiments/making-and-testing-ammonia/433.article) | sammendrag | N32, metode |
| **[RSC-SPRINGVANN]** | RSC: [Ammonia fountain demonstration](https://edu.rsc.org/experiments/ammonia-fountain-demonstration/979.article) | sammendrag | N32, 5 g av hvert stoff, liten skala |
| **[SACHSEN-NH4CL]** | Sachsen, lærerressurs: [Bildung und Zerfall von Ammoniumchlorid](https://cms.sachsen.schule/fileadmin/_special/gruppen/807/Ammoniumchlorid.pdf) | ja | N32, 176 kJ/mol |
| **[WURZBURG-NH3]** | Universität Würzburg: [Ammoniak-Springbrunnen](https://www.chemie.uni-wuerzburg.de/fileadmin/08020000/pdf/erlebnis/ammoniakspringbrunnen.pdf) | ja | N32, løselighet og avfall |
| **[AT-GRENSE]** | Arbeidstilsynet: [grenseverdier for forurensning i arbeidsatmosfæren](https://www.arbeidstilsynet.no/regelverk/forskrifter/forskrift-om-tiltaks--og-grenseverdier/8/1/) | ja | N32, NH₃ og HCl |

**Fant ikke:** en norsk skoleveiledning med måledata for noen av de sju forsøkene (Inspiria har et ark om peanøtt og 20 mL vann, men det lot seg ikke åpne), en måleserie for amylase med tid mot temperatur, celleånding for hornblad i mørke, og hvor lenge en nøtt av kjent masse brenner. RSC og Practical Biology stenger for automatisk henting, så de er bare lest som sammendrag. Åpne dem for hånd før tallene siteres videre.
