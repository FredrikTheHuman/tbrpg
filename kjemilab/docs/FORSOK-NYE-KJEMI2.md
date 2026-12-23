# Nye forsøk til Kjemi 2 – fagkilde (E21–E30)

Ti vanlige kjemi 2-forsøk som manglet i håndboken. Oppbygging, feltnavn og konvensjoner er de samme som i `docs/FORSOK.md`, med to felt i tillegg:
**Teori.** (går til `teori`) og **Motorbehov.** (hva motoren og labverdenen klarer i dag, og hva som mangler).
Kildenøklene i hakeparentes står nederst i dette dokumentet. Teksten er skrevet for dette prosjektet, og ingen tekst er kopiert.

- **«Motor:»** er tall jeg har målt i simulatoren 23. desember 2026. **«Anslag»** er tall uten kilde. De skal ikke brukes som testkrav.
- Kompetansemålene er kontrollert mot Udirs eget register for KJE01-02 [UDIR]. Mål merket (K1) hører til Kjemi 1 og er tatt med som repetisjon.
- Motorprøvene er kjørt i `World` ved 20 °C med tidssteg på 1 s.
- Alle ti ligger i `src/handbook/forsok/kjemi2-c.ts`, og elevens utregning prøves i `tests/handbok-kjemi2-c.test.ts`. Der forsøket avviker fra det første utkastet, står grunnen under **Endret.**

| Nr. | id | Forsøk | Status |
|---|---|---|---|
| E21 | `oksygen-i-vann-winkler` | Oksygen i vann | skrevet; oppløsningen av brunsteinen går fortsatt for sakte |
| E22 | `hydrogenperoksid-permanganat` | Hydrogenperoksid fra apoteket | skrevet |
| E23 | `konsentrasjonscelle-nernst` | Konsentrasjonscelle | skrevet, med fast ionestyrke |
| E24 | `brenselcelle` | Brenselcelle | skrevet med platina; karbon virker ikke ennå |
| E25 | `blyakkumulator` | Blyakkumulator | skrevet |
| E26 | `omkrystallisering-smeltepunkt` | Omkrystallisering av benzosyre | skrevet, med smeltepunktapparat |
| E27 | `tynnsjiktkromatografi` | Smertestillende tabletter | skrevet, med ren etyletanoat som løpemiddel |
| E28 | `fartslov-krystallfiolett` | Fartslov | skrevet for romtemperatur; andre temperaturer kan komme nå som `cOH` følger temperaturen |
| E29 | `indikator-pka` | pKa for bromtymolblått | skrevet |
| E30 | `anodisering-aluminium` | Anodisering | skrevet for 12 V |

**Overlapp med forsøk som finnes.** E18 har alt omkrystallisering av acetylsalisylsyre og en liten TLC-kontroll. Derfor bruker E26 benzosyre, og E27 handler om å
kjenne igjen virkestoffer i tabletter. E11 har ett Nernst-punkt, mens E23 lager hele grafen. S14 samler gass med karbonelektroder, mens E24 måler hva cella gir tilbake.

---

### E21 · `oksygen-i-vann-winkler` · Oksygen i vann: Winklers metode
**Nivå** kjemi2 · **Tema** Redoks · **Mål** KM6214, KM6212, KM6221, KM6233 (K1), KM6236 (K1) · **Tid** 60 min · **Vanskegrad** 3
**Hensikt.** Bestemme hvor mye oksygen som er løst i luftet og i kokt vann, ved å titrere jod med tiosulfat.
**Teori.** Oksygen kan ikke titreres direkte. I basisk løsning oksiderer det hvitt mangan(II)hydroksid til brun brunstein, og oksygenet er da «festet» i et fast stoff. Når løsningen gjøres sur, oksiderer brunsteinen jodid til jod. Jodet titreres med tiosulfat. Hvert O₂-molekyl tar opp fire elektroner, så 1 mol O₂ svarer til 4 mol tiosulfat. Løseligheten av oksygen avtar når temperaturen stiger. I ferskvann ved 1 atm er metningen 14,62 mg/L ved 0 °C, 11,29 ved 10 °C, 9,09 ved 20 °C og 8,26 ved 25 °C [USGS].
**Utstyr.** `reagensflaske` 100 ×2 (med kork, rommer 147 mL); `petriskal` ×2; `erlenmeyerkolbe` 250 ×3; `varmeplate`; `glasskar`; `malesylinder` 100; `pipette` 10; `byrette`; `stativ`; `temperatursensor`; `byretteklemme`; `trakt`; `begerglass` ×3
**Kjemikalier.**
- `H2O` romtemperert og luftet, 170 mL; og 180 mL som kokes
- `MnSO4_H2O` 2,0 M, 1,0 mL per flaske
- alkalisk jodid: `NaOH` 8 M og `KI` 3 M i samme flaske, 1,0 mL per flaske
- `H2SO4` 5,0 M, 3,0 mL per flaske
- `Na2S2O3_5H2O` 0,0100 M, i byrette
- `stivelseslosning` 1 %, 1 mL per titrering
**Framgangsmåte → observasjon.**
1. Kok 180 mL vann i 2 min. Fyll prøveflaska med det kokende vannet til det renner over i skåla under. La den stå åpen i 5 min, og kjøl den i isvann til ca. 20 °C. → Små bobler lenge før vannet koker: gassen drives ut.
2. Fyll den andre flaska med luftet vann til det renner over. Fyll opp flaska med kokt vann. Hell langs glassveggen, uten plasking. Begge skal være fulle til randen (147 mL).
3. Tilsett med pipette, med spissen under overflaten: 1,0 mL mangansulfat og 1,0 mL alkalisk jodid. 2 mL vann renner over. Sett i korken med en gang. → Hvitt bunnfall. I det luftede vannet blir det gulbrunt med en gang, i det kokte nesten hvitt.
4. Vend flaska i 20 s, og la bunnfallet synke i 2 min. → Brunt bunnfall under klar væske.
5. La bunnfallet synke. Tilsett 3,0 mL svovelsyre under vannflata, sett i korken og vend til alt er løst. → Bunnfallet forsvinner, og løsningen blir gulbrun av jod. Nå er resultatet ikke lenger følsomt for luft de første minuttene.
6. Mål ut 100 mL i en erlenmeyerkolbe. Titrer til løsningen er lysegul, tilsett 1 mL stivelse, og titrer dråpevis til den blå fargen forsvinner. → Mørkeblå, så brått fargeløs.
7. Gjør det samme med den kokte prøven. → Svakt gul løsning og svært lite forbruk.
**Ligninger.** `Mn²⁺(aq) + 2OH⁻(aq) → Mn(OH)₂(s)` ; `2Mn(OH)₂(s) + O₂(aq) → 2MnO₂(s) + 2H₂O(l)` ; `MnO₂(s) + 2I⁻(aq) + 4H⁺(aq) → Mn²⁺(aq) + I₂(aq) + 2H₂O(l)` ; `I₂(aq) + 2S₂O₃²⁻(aq) → 2I⁻(aq) + S₄O₆²⁻(aq)`
**Regneeksempel.** Forbruk 11,35 mL. n(S₂O₃²⁻) = 0,01135 L · 0,0100 M = 0,1135 mmol, og n(O₂) = 0,1135/4 = 0,0284 mmol i 100 mL. Det gir 0,284 mmol/L · 32,00 g/mol = 9,08 mg/L. De 2 mL reagenser presset ut 2 av de 147 mL vann: 9,08 · 147/(147 − 2) = **9,2 mg/L** [MIT-WINKLER]. Syra regnes ikke med, for da sitter oksygenet i bunnfallet. Metningen ved 19,5 °C er 9,2 mg/L [USGS], altså **100 % metning**. Kokt vann: 0,85 mL → 0,00213 mmol → **0,7 mg/L**.
**HMS.** Vernebriller og hansker. 8 M natronlut og 5 M svovelsyre er sterkt etsende, og blandingen blir varm. Åpne flaska forsiktig. Mangansalter er helse- og miljøskadelige. **Avfall.** Manganholdig løsning samles som tungmetallavfall. Jodrester avfarges med tiosulfat.
**Spørsmål.** Hvorfor må flaska være helt full? → Ei luftboble har mye mer oksygen enn vannet. 1 mL luft inneholder ca. 0,28 mg O₂, like mye som 31 mL mettet vann. ;; Hvorfor svarer 1 mol O₂ til 4 mol tiosulfat? → O₂ tar opp 4 elektroner, og hvert tiosulfation gir fra seg ett. ;; Hvorfor tilsettes stivelsen først mot slutten? → Mye jod binder seg så sterkt til stivelsen at omslaget blir tregt. ;; Hvorfor lever ørret dårligere i varmt vann? → Vannet løser mindre oksygen når temperaturen stiger, samtidig som fisken trenger mer.
**Feilkilder.** Luftbobler og plasking gir for høyt svar. Nitritt og jern(III) oksiderer jodid, mens jern(II) og organisk stoff bruker oksygen. Jod damper av når prøven står åpen.
**Sjekk.** luftet vann ved 20 °C: 8,8–9,7 mg/L (10,6–11,5 mL av 0,0100 M per 100 mL) · kokt vann: under 2,5 mg/L og under 1/3 av det luftede · pH > 12 i flaska før syra, < 2 etter · bunnfallet er brunt i luftet prøve og nesten hvitt i kokt · etter syra er det ikke MnO₂ eller Mn(OH)₂ igjen · samme prøve i en 250 mL `erlenmeyerkolbe` med luft over, ristet: **for høyt** svar, over 12 mg/L
**Motorbehov.**
- *Virker i dag:* hele kjeden, også gassutdrivingen ved koking og opptaket av luft når man heller. Motor, `reagensflaske` 100 full til randen: luftet vann 11,35 mL → 9,2 mg/L; kokt vann 0,85 mL → 0,7 mg/L. Det som renner over, havner i skåla flaska står i (`src/lab/overlop.ts`). En åpen 250 mL kolbe som ristes, gir 13,8 mg/L, slik feilen også er i virkeligheten.
- *Mangler (viktig):* nyfelt brunstein løses for sakte i sur jodidløsning: ca. 2 min med stadig risting og ca. 4 min når flaska også står. Forsøket venter derfor til alt er løst. I virkeligheten tar det sekunder til et halvt minutt (anslag). Reaksjonen `MnO2/Mn+2|I2/I-` i `redoxmotor.ts` bruker arealet til vanlig MnO₂-pulver. Nyfelt stoff bør få minst 10 ganger så stort areal.
- *Ønskelig:* ferdig alkalisk jodid som ett stoff på hylla. I dag lages den av `NaOH` 16 M og `KI` 6 M, 40 mL av hver.
- *Feil i motoren (lav prioritet):* en nøytral 4 M kaliumjodidløsning gulner i lukket flaske på 10 min. I virkeligheten holder den seg i uker.
**Endret.** (1) Lut og jodid står i én flaske. Slik brukes reagenset i vannanalyse, og det blir ett pipettetrinn mindre. (2) Det kokte vannet kjøles i den fulle prøveflaska, som har smal hals, og ikke i en kolbe med propp. Damp som kjøles i en tett kolbe, gir undertrykk, og en kolbe med flat bunn kan knuses. (3) Flaskene er fulle hele veien, og overløpet samles i ei skål. (4) Isvann i stedet for kaldt vann korter kjøletida.
**Kilde.** [MIT-WINKLER] (reagenser, volumer, pH 1–2,5), [CHIMACTIV] (full kolbe, farger), [SERC], [USGS] (løselighet)

### E22 · `hydrogenperoksid-permanganat` · Hvor sterkt er hydrogenperoksidet fra apoteket?
**Nivå** kjemi2 · **Tema** Redoks · **Mål** KM6214, KM6221, KM6233 (K1) · **Tid** 60 min · **Vanskegrad** 2
**Hensikt.** Bestemme konsentrasjonen av hydrogenperoksid i en 3 % løsning ved titrering med kaliumpermanganat.
**Teori.** Hydrogenperoksid er både oksidasjons- og reduksjonsmiddel. Mot permanganat i sur løsning er det reduksjonsmiddelet: oksygen går fra oksidasjonstall −I til 0. Permanganat er sin egen indikator. Så lenge det finnes H₂O₂, avfarges hver dråpe til nesten fargeløst Mn²⁺, og den første varige rosafargen viser endepunktet. En 3 % løsning er ca. 0,88 M og må fortynnes før titrering.
**Utstyr.** `pipette` 10, 25; `malekolbe` 250; `erlenmeyerkolbe` 250 ×3; `byrette`; `stativ`; `trakt`; `malesylinder` 25; `begerglass` 100 ×2; `propp`; `byretteklemme`; `reagensflaske` ×3; `sproyteflaske`; `ark` (hvitt, under kolben)
**Kjemikalier.**
- `H2O2` 3 % (0,88 M), 10,00 mL
- `KMnO4` 0,0200 M, i byrette (ca. 60 mL til tre titreringer)
- `H2SO4` 2,0 M, 20 mL per titrering
- `H2O` til fortynning
**Framgangsmåte → observasjon.**
1. Pipetter 10,00 mL hydrogenperoksid til målekolben, fyll til 250,0 mL og bland. → Klar, fargeløs løsning.
2. Pipetter 25,00 mL av den fortynnede løsningen til en erlenmeyerkolbe, og tilsett 20 mL svovelsyre.
3. Fyll byretta med permanganat, og les av toppen av væskesøylen. → Løsningen er så mørk at bunnen av menisken ikke synes.
4. Tilsett de første dråpene, og vent til fargen er borte. → Rosafargen forsvinner litt langsomt først og så fortere, fordi Mn²⁺ som dannes, er katalysator. Det kommer små gassbobler.
5. Titrer videre under omrøring, dråpevis mot slutten. → Hver dråpe avfarges med en gang.
6. Stopp når en svak rosafarge holder seg i 30 s, og les av.
7. Gjenta. Skiller de to titreringene mer enn 0,10 mL, må det en tredje til.
**Ligninger.** `MnO₄⁻(aq) + 8H⁺(aq) + 5e⁻ → Mn²⁺(aq) + 4H₂O(l)` ; `H₂O₂(aq) → O₂(g) + 2H⁺(aq) + 2e⁻` ; `2MnO₄⁻(aq) + 5H₂O₂(aq) + 6H⁺(aq) → 2Mn²⁺(aq) + 5O₂(g) + 8H₂O(l)`
**Regneeksempel.** Forbruk 17,60 mL. n(MnO₄⁻) = 0,01760 L · 0,0200 M = 0,3520 mmol. n(H₂O₂) = 0,3520 · 5/2 = 0,880 mmol i 25,00 mL, altså 0,0352 M. Før fortynning: 0,0352 M · 25,0 = **0,880 M**. Massekonsentrasjonen er 0,880 · 34,01 = 29,9 g/L. Med tetthet 1,01 g/mL blir det **3,0 %**. Oksygenet som dannes, er 0,880 mmol · 24,5 = **21,6 mL**.
**HMS.** Vernebriller og hansker. Permanganat er oksiderende og lager brune flekker på hud og klær. **Avfall.** Permanganatrester avfarges med litt hydrogenperoksid eller askorbinsyre. Manganholdig løsning samles.
**Spørsmål.** Hvorfor brukes svovelsyre og ikke saltsyre? → Permanganat kan oksidere klorid til klorgass, og da blir forbruket for stort. ;; Hva skjer hvis det er for lite syre? → Det dannes brun MnO₂, og støkiometrien stemmer ikke lenger. ;; Hvorfor skal flaska stå mørkt og ha dato? → Hydrogenperoksid spaltes langsomt til vann og oksygen, fortere i lys og varme. ;; Hva er oksidasjonsmiddelet? → MnO₄⁻. Mn går fra +VII til +II.
**Feilkilder.** Gammel løsning er svakere enn etiketten sier. Avlesing av bunnen i stedet for toppen av menisken er likt i start og slutt og betyr derfor lite. Bobler i byrettespissen gir for høyt forbruk.
**Sjekk.** forbruk 17,4–17,8 mL av 0,0200 M · fargeløs før endepunktet, rosa etter · rosafargen holder i 30 s · pH < 1 ved endepunktet · beregnet innhold 2,9–3,1 % · O₂ dannet 0,85–0,90 mmol per titrering
**Motorbehov.**
- *Virker i dag:* `nice -n 10 node tools/kjemi/lek.ts "2,5 mL 3 % H2O2" "40 mL vann" "10 mL 2 M H2SO4" "1 mL 0,02 M KMnO4"` gir fargeløs løsning innen 5 s og oksygengass. I forsøket: 17,60 mL i begge titreringene (0,25 → 17,85 → 35,45 mL), altså 0,880 M og 3,0 %. Den første rosafargen blekner ofte i løpet av 20 s, og da trengs én dråpe til, slik som i virkeligheten.
- *Mangler (ønskelig):* autokatalysen. Motoren avfarger første dråpe like fort som den tjuende. Fartsuttrykket kan være summen av et lite ledd uten Mn²⁺ og et stort ledd proporsjonalt med [Mn²⁺]. Jeg fant ingen kilde med tall for peroksid, så leddene må være anslag. Teksten i steg 4 skal bare love et langsomt omslag hvis dette er på plass.
**Kilde.** [SACHSEN-PEROKSID] (0,02 M KMnO₄, svovelsur løsning), [LUX-MANGAN] (2 M H₂SO₄, varig rosa), [EGEN]

### E23 · `konsentrasjonscelle-nernst` · Konsentrasjonscelle og Nernsts likning
**Nivå** kjemi2 · **Tema** Elektrokjemi · **Mål** KM6214, KM6239, KM6215, KM6221 · **Tid** 60 min · **Vanskegrad** 3
**Hensikt.** Undersøke hvordan spenningen i en kobbercelle avhenger av konsentrasjonen, og bruke grafen til å finne en ukjent konsentrasjon.
**Teori.** To like elektroder i løsninger med ulik konsentrasjon gir spenning, selv om standardspenningen er null. Den tynne løsningen er anoden: der løses kobber opp. I den konsentrerte løsningen felles kobber ut. Reaksjonen går til konsentrasjonene er like, og det er økningen i entropi som driver den. Nernsts ligning gir E = (2,303 RT/zF) · log(c_kons/c_tynn). For z = 2 er faktoren 29,6 mV ved 25 °C og 29,1 mV ved 20 °C. Ligningen gjelder egentlig aktiviteter. Når alle løsningene har samme, høye konsentrasjon av KNO₃, blir aktivitetskoeffisientene like og faller bort.
**Utstyr.** `begerglass` 50 ×6, og ett til skylling; `malekolbe` 100 ×4; `pipette` 10; `elektrode` (Cu) ×2; `saltbro` (KNO₃); `multimeter`; `vekt`; `temperatursensor`; `glasstav`; `propp`; `sproyteflaske`; `reagensflaske`. Dessuten fint sandpapir og ledninger
**Kjemikalier.**
- `Cu(NO3)2_3H2O` fast, 2,42 g
- `KNO3` 1,0 M, 500 mL (50,6 g) som bakgrunn i alle løsningene
- Ukjent: `Cu(NO3)2_3H2O` 2,0 mM i 1,0 M KNO₃, 50 mL
**Framgangsmåte → observasjon.**
1. Løs 2,42 g kobbernitrat i 1,0 M KNO₃, og fyll til 100,0 mL med samme KNO₃-løsning. Dette er A, 0,100 M. → Klar blå løsning.
2. Pipetter 10,00 mL A til en ny målekolbe, og fyll opp med KNO₃-løsningen: B, 0,0100 M. Fortsett til C (1,00 mM) og D (0,100 mM). → Blåfargen blir svakere, og D er fargeløs.
3. Puss elektrodene blanke. Hell 35 mL A i to begerglass, sett ned elektroder og saltbro, og mål. → 0 mV. Kontrollen viser at elektrodene er like.
4. Bytt ut den ene løsningen med D, så C og B. Skyll elektroden og saltbroen mellom hver, og ta den tynneste løsningen først. → Ca. 86, 58 og 29 mV. Elektroden i A er pluss. Bytt om ledningene én gang. → Samme tall med minus foran.
5. Mål den ukjente løsningen mot A. → Ca. 49 mV.
6. Tegn E mot log c, og finn stigningstallet. → En rett linje.
**Ligninger.** `Cu(s) → Cu²⁺(aq, tynn) + 2e⁻` ; `Cu²⁺(aq, konsentrert) + 2e⁻ → Cu(s)` ; `Cu²⁺(aq, konsentrert) → Cu²⁺(aq, tynn)`
**Regneeksempel.** Målt 0; 29,1; 58,0 og 85,7 mV for log c = −1, −2, −3 og −4. Regresjon gir **−28,6 mV per tierpotens**, mens teorien gir −29,1 mV ved 20 °C (avvik 1,6 %). Antall elektroner: 58,2/28,6 = **2,03 ≈ 2**. Ukjent: 49,3 mV → log(c_A/c) = 49,3/29,1 = 1,69 → c = 0,100/10^1,69 = **2,0 mM**. Likevektskonstanten er 1, fordi E° = 0. ΔG for B-cella er −2 · 96 485 · 0,0291 = **−5,6 kJ/mol**.
**HMS.** Vernebriller. Kobbernitrat er etsende for øynene, oksiderende og giftig for vannlevende organismer. **Avfall.** Alle kobberløsninger samles.
**Spørsmål.** Hvilken elektrode taper masse? → Den i den tynneste løsningen (anoden). ;; Når stopper cella? → Når konsentrasjonene er like. Da er E = 0. ;; Hva ville spenningen vært med sølv i stedet for kobber? → Omtrent det dobbelte per tierpotens, 58 mV ved 20 °C, fordi z = 1. ;; Hvorfor har alle løsningene like mye KNO₃? → Da er ionestyrken lik, og spenningen avhenger bare av kobberkonsentrasjonen.
**Feilkilder.** Belegg på kobberet gir noen millivolt feil. D er så tynn at litt A på elektroden ødelegger målingen. Saltbroen gir et lite diffusjonspotensial. Ekte elevdata uten bakgrunnssalt mot 1 M: 32, 65 og 91 mV for 0,1, 0,01 og 0,001 M kobbernitrat, og 62, 118 og 175 mV for sølvnitrat [ROSTOCK].
**Sjekk.** A mot A: 0 ± 1 mV · B: 29,1 ± 1,5 mV · C: 58 ± 2 mV · D: 86 ± 4 mV (20 °C) · elektroden i A er positiv · stigningstall −29 ± 1,5 mV per tierpotens · ukjent 2,0 ± 0,2 mM · bytter man ledningene, skifter fortegnet
**Motorbehov.**
- *Virker i dag:* hele oppskriften med fortynning i `malekolbe`. Motor: 29,1 / 58,0 / 85,7 mV og 49,3 mV for den ukjente. Sølvnitrat mot 1 M: 58,2 / 116,3 / 174,5 mV.
- *Ta fram KNO₃ som ferdig løsning.* Løses saltet i begerglasset, faller temperaturen, og de første målingene blir ustabile.
- *Mangler (for andre salter):* `nernst()` i `circuits.ts` får konsentrasjoner av fritt ion, ikke aktiviteter. Uten bakgrunnssalt gir motoren 24,8 mV for CuSO₄ 0,1 mot 0,01 M. Med aktivitetskoeffisientene 0,150 ved 0,1 M [TSINGHUA] og ca. 0,41 ved 0,01 M (lærebokverdi) blir det (29,1 mV) · log(10 · 0,150/0,41) = 16 mV. Motoren har alt Davies-aktiviteter til pH og kan bruke dem her.
**Endret.** Rekkefølgen er snudd til tynneste løsning først. Utkastet sa «den tynneste sist», men da følger rester av den sterke løsningen med på elektroden: 0,1 mL A i 35 mL D gjør D nesten fire ganger så sterk og gir 17 mV feil.
**Kilde.** [ROSTOCK] (forsøk 40 og 41, måledata), [SACHSEN-KONS] (kobbernitrat i KNO₃, fortynning), [TSINGHUA]

### E24 · `brenselcelle` · Brenselcelle: vann blir til strøm igjen
**Nivå** kjemi2 · **Tema** Elektrokjemi · **Mål** KM6214, KM6216, KM6215 · **Tid** 75 min · **Vanskegrad** 2
**Hensikt.** Lage hydrogen og oksygen ved elektrolyse, bruke gassene i en brenselcelle, og finne hvor mye av energien vi får tilbake.
**Teori.** Elektrolyse av vann krever energi. I ei brenselcelle går reaksjonen motsatt vei: hydrogen oksideres ved anoden og oksygen reduseres ved katoden. Standardspenningen er 1,23 V ved 25 °C, men tomgangsspenningen er lavere fordi oksygenreduksjonen er treg. Platina er katalysator for begge reaksjonene. Når vi tar ut strøm, faller spenningen: først på grunn av aktivering, så motstanden i løsningen, og til slutt fordi gassen ikke rekker fram til elektroden.
**Utstyr.** `begerglass` 600; `elektrode` (Pt) ×2; `malesylinder` 10 ×2; `stromforsyning`; `multimeter` ×2; `motstand` 10k, 1k, 470, 220, 100, 47; `stoppeklokke`; `reagensflaske`. Dessuten ledninger
**Kjemikalier.**
- `H2SO4` 1,0 M, 450 mL
**Framgangsmåte → observasjon.**
1. Sett elektrodene i begerglasset med svovelsyre, og sett en 10 mL målesylinder full av syre opp ned over hver elektrode.
2. Koble til strømforsyningen med 6 V og strømgrense 0,15 A. Start klokka. → Det bobler ved begge elektrodene, mest ved minuspolen.
3. Stopp når det er samlet 9,0 mL hydrogen, etter ca. 8 min. → Oksygenvolumet er litt under halvparten, 4,1 mL. Det stiger til 4,4 mL når boblene på platinaet slipper.
4. Koble fra strømforsyningen, og mål tomgangsspenningen. → Ca. 1,06 V, og den holder seg.
5. Koble inn én motstand om gangen, vent 30 s, og les av spenning og strøm. → Spenningen faller når strømmen øker.
6. Beregn effekten og tegn U og P mot I. → Effekten har en topp ved ca. 100 Ω.
7. La cella gå på 100 Ω i 15 min. → Hydrogenvolumet minker med 0,4 mL og oksygenvolumet med 0,2 mL.
**Ligninger.** `2H⁺(aq) + 2e⁻ → H₂(g)` ; `2H₂O(l) → O₂(g) + 4H⁺(aq) + 4e⁻` ; `2H₂(g) + O₂(g) → 2H₂O(l)`
**Regneeksempel.** Ladning ved elektrolysen: 0,150 A · 476 s = **71,4 C**. n(H₂) = 71,4/(2 · 96 485) = 0,370 mmol, som er **8,9 mL** ved 20 °C (24,06 L/mol). Energi inn: 4,76 V · 71,4 C = **340 J**. Motorens målinger ut: 100 Ω gir 0,345 V og 3,4 mA, altså **1,2 mW**. Ved denne belastningen er virkningsgraden for lading og utlading samlet 0,345/4,76 = **7 %** hvis all gassen brukes. På 15 min ved 100 Ω går det 3,1 C, som svarer til 0,38 mL H₂ (avlest 0,4 mL) og 0,19 mL O₂ (avlest 0,2 mL).
**HMS.** Vernebriller. Svovelsyre 1 M er etsende. Hydrogen og oksygen i blanding er eksplosivt. Bland ikke gassene, og hold flammer unna. **Avfall.** Svovelsyra helles tilbake på flaska og brukes igjen.
**Spørsmål.** Hvorfor er tomgangsspenningen lavere enn 1,23 V? → Oksygenreduksjonen er treg, så elektroden når ikke likevektspotensialet. ;; Hvor lenge ville hydrogenet vart med 3,4 mA? → 71,4 C/0,0034 A = 21 000 s, knapt 6 timer. ;; Hvorfor flater strømmen ut på 3–4 mA selv om motstanden gjøres mindre? → Gassen må løse seg og diffundere til elektroden, og det setter en grense. ;; Hvordan får ekte brenselceller mye strøm? → Med porøse elektroder som har stor overflate mot både gass, elektrolytt og katalysator.
**Feilkilder.** Gass løser seg i syra. Bobler sitter på elektrodene i starten og gir for høy strøm de første sekundene. Karbonelektroder uten katalysator gir liten strøm.
**Sjekk.** 9,0 mL H₂ etter 455–505 s ved 0,15 A · V(H₂)/V(O₂) = 2,1 ± 0,3 · tomgangsspenning 0,95–1,15 V etter 1 min · U faller hver gang motstanden gjøres mindre · effekttopp mellom 100 og 470 Ω, 0,6–1,2 mW · forbrukt gass følger Faraday innen avlesingen
**Motorbehov.**
- *Virker i dag (platina i syre eller 1 M KOH):* tallene i oppskriften er motorens egne. Spenning ved 10k, 1k, 470, 220, 100, 47 Ω: 0,72 / 0,60 / 0,54 / 0,47 / 0,34 / 0,18 V, tomgang 1,06 V. `tests/lab-strom-elektro.test.ts` dekker prinsippet.
- *`elmotor` går ikke på denne cella.* Den trekker for mye strøm. Uten rør, med platina rett i syra og 1 A i 2 min, går motoren i ca. 5 s på gassen som sitter på elektrodene.
- *Rettet:* oksygenet som brukes, trekkes nå fra gassen i røret. Før minket volumet nesten ikke.
- *Mangler:* karbonelektroder. På naturfag.no går en liten motor i opptil 3 min etter 1–2 min elektrolyse av natriumnitrat eller natriumsulfat med karbon [NATURFAG-BC]. Motor: tomgang 0,67 V, 1,7 mA, og motoren står stille. Porøst karbon må kunne holde på mer gass (`film`), og H₂ og O₂ på karbon trenger større utvekslingsstrøm.
- *Regnetid:* elektroder i gass og væske er dyre å regne på. Forsøket simulerer 30 min og bruker det meste av regnetida på elektrolysen og de 15 minuttene med last.
- *Nikkel:* strimmel er for bred til reagensrøret, men `trad` går. Tomgangsspenning 1,19 V i 1 M KOH, men bare 0,37 mA. Bruk platina.
- *Ønskelig:* en liten propellmotor med startspenning ca. 0,3 V og et par milliampere, slik skolesettene har (anslag).
**Endret.** (1) Målesylindre på 10 mL i stedet for reagensrør: De kan leses av på 0,1 mL, og da går det an å se at hydrogenet brukes opp. Gassen dekker også mer av platinaet, så strømmen blir litt større. (2) 0,15 A i stedet for 0,10 A korter elektrolysen fra 12 til 8 min. Ladespenningen øker fra 3,9 til 4,8 V, og energiutbyttet synker tilsvarende. (3) `elmotor` er tatt ut, for den går ikke på denne cella. (4) 15 min i stedet for 30 min i siste steg er nok til å se 0,4 mL.
**Kilde.** [NATURFAG-BC] (akkumulator og brenselcelle med karbon), [DOITPOMS] (Groves celle med platinatråd), [FU-BERLIN] (virkningsgrad og belastningskurve)

### E25 · `blyakkumulator` · Blyakkumulatoren: lading, utlading og virkningsgrad
**Nivå** kjemi2 · **Tema** Elektrokjemi · **Mål** KM6214, KM6211, KM6221 · **Tid** 60 min · **Vanskegrad** 2 · **Merke** lærerdemonstrasjon; «bare i simulatoren» for elever
**Hensikt.** Lade opp ei celle av to blyplater, bruke den som batteri, og sammenligne energien inn og ut.
**Teori.** Bly i svovelsyre får et tynt lag blysulfat. Under lading blir laget til brunt bly(IV)oksid på plusspolen og til bly på minuspolen. Under utlading blir begge til blysulfat igjen. Spenningen er ca. 2 V, høyere enn i de fleste vannbaserte celler, fordi vannspaltingen på bly er svært treg. Et bilbatteri har seks slike celler. Når blysulfatet er brukt opp, går strømmen til å spalte vann, og cella gasser. Da synker virkningsgraden.
**Utstyr.** `begerglass` 250; `elektrode` (Pb, `plate`) ×2; `stromforsyning`; `multimeter`; `motstand` 10; `lyspaere` 2,5 V; `stoppeklokke`; `malesylinder` 250; `reagensflaske`
**Kjemikalier.**
- `H2SO4` 1,0 M, 200 mL
- `Pb` to plater, 4 cm brede, ca. 5 cm nede i syra
**Framgangsmåte → observasjon.**
1. Sett blyplatene i syra uten at de berører hverandre. → Ingen spenning av betydning.
2. Første lading («formering»): 0,50 A i 5 min. → Plusspolen blir brun. Begge platene gasser etter hvert.
3. Koble fra, og mål tomgangsspenningen. → 1,9–2,0 V.
4. Lad ut gjennom 10 Ω til spenningen faller under 1 V. → Ca. 1,8 V i halvannet minutt, så et fall på rundt et halvt minutt.
5. Lad med 0,10 A i 2 min, og lad ut som i steg 4. Gjenta med 4 og 8 min. → Etter kort lading varer utladingen like lenge som ladingen tilsier. Etter lang lading varer den ikke lenger.
6. Koble inn lyspæra etter en lading. → Pæra lyser i noen minutter og slukner så ganske fort.
**Ligninger.** `Pb(s) + PbO₂(s) + 2H₂SO₄(aq) → 2PbSO₄(s) + 2H₂O(l)` (utlading) ; `PbO₂(s) + 4H⁺(aq) + SO₄²⁻(aq) + 2e⁻ → PbSO₄(s) + 2H₂O(l)` ; `Pb(s) + SO₄²⁻(aq) → PbSO₄(s) + 2e⁻`
**Regneeksempel.** Motorens målinger ved 0,10 A lading og 10 Ω utlading:

| Lading | Q inn | E inn | Q ut | E ut | Ladningsutbytte | Energiutbytte |
|---|---|---|---|---|---|---|
| 120 s | 12,0 C | 24,3 J | 11,8 C | 19,5 J | 98 % | 80 % |
| 240 s | 24,0 C | 53 J | 19,0 C | 32 J | 79 % | 61 % |
| 480 s | 48,0 C | 128 J | 18,8 C | 32 J | 39 % | 25 % |

Q ut og E ut er arealet under kurvene for U/R og U²/R mot tid, med en avlesing hvert 20. sekund og slutt når spenningen er 1 V.
12,0 C gir n(PbO₂) = 12,0/(2 · 96 485) = 0,0622 mmol = **14,9 mg**. Ladningen som er tapt i siste forsøk, 29 C, har spaltet 0,15 mmol vann = **2,7 mg**.
**HMS.** Læreren utfører forsøket. Bly er reproduksjonsskadelig. I Tyskland er arbeid med bly forbudt for elever [PHYWE-PB]; merkingen her er vår egen vurdering, som for U06. Bruk hansker, vask hendene, og lad i avtrekk fordi det dannes knallgass og syredamp. **Avfall.** Plater og syre samles som blyavfall. Ingenting i vasken.
**Spørsmål.** Hvorfor synker tettheten til syra i et bilbatteri når det lades ut? → Svovelsyre brukes opp, og det dannes vann. ;; Hvorfor blir virkningsgraden dårlig ved lang lading? → Når blysulfatet er brukt opp, går strømmen til å spalte vann. ;; Hvor går energien som ikke kommer tilbake? → Til varme i cella, fordi ladespenningen er høyere enn utladespenningen, og til knallgass. ;; Hvorfor leveres bilbatterier inn? → Bly er giftig, men nesten alt kan smeltes om og brukes på nytt.
**Feilkilder.** Kapasiteten er liten fordi bare overflaten av platene deltar. Den øker når cella lades og lades ut flere ganger. Ladetiden er lett å overvurdere når cella gasser.
**Sjekk.** tomgangsspenning 1,90–2,00 V (1,92 V i likevekt i 1,0 M syre [NBS-PB]) · utlading gjennom 10 Ω starter på 1,7–1,9 V · 120 s lading: ladningsutbytte > 90 %, energiutbytte 75–92 % · 480 s lading: ladningsutbytte < 50 % · PbO₂ finnes bare på plusspolen etter lading, PbSO₄ på begge etter utlading · pæra lyser
**Motorbehov.**
- *Virker i dag:* alt. Testen «blyakkumulatoren kan lades og drive en pære» dekker lading i 3 M syre. Pæra trekker 87 mA og slukner etter ca. 250 s.
- *Bør undersøkes:* kapasiteten i 1,0 M syre stoppet på 19 C i alle rundene som ble ladet lenge nok. Ekte plater får større kapasitet for hver runde fordi overflaten blir ru (erfaring, uten kilde). [PREPROOM] nevner at lengre lading gir lengre lys, men bare opp til et punkt. Selvutlading finnes heller ikke. Begge deler kan vente.
**Kilde.** [BAYREUTH-PB] (20 % syre, ca. 2 V), [PREPROOM], [PHYWE-PB] (spenning, elevforbud), [MIT-PB] (halvreaksjoner)

### E26 · `omkrystallisering-smeltepunkt` · Omkrystallisering av benzosyre og smeltepunkt
**Nivå** kjemi2 · **Tema** Organisk kjemi · **Mål** KM6220, KM6212, KM6221 · **Tid** 150 min · **Vanskegrad** 2
**Hensikt.** Rense forurenset benzosyre ved omkrystallisering fra vann, og bruke utbytte og smeltepunkt til å vurdere resultatet.
**Teori.** Omkrystallisering bygger på at stoffet løses mye bedre i varmt enn i kaldt løsemiddel. Benzosyre løses med 6,8 g per 100 mL vann ved 95 °C, men bare 0,29 g ved 20 °C [USP; WIKIBOOKS]. Uløselige forurensninger filtreres fra den varme løsningen. Løselige forurensninger blir igjen i den kalde. Litt av produktet går alltid tapt. Et rent stoff smelter skarpt. En forurensning som løses i smelta, gjør at stoffet smelter lavere og over et større område.
**Utstyr.** `vekt`; `erlenmeyerkolbe` 250; `varmeplate`; `trakt`; `buchnertrakt`; `sugekolbe`; `glasskar`; `glasstav`; `malesylinder` 100, 10; `urglass`; `temperatursensor`; `reagensror` ×2; `reagensrorstativ`; `smeltepunktapparat`; `torkeskap`; `morter`; `spatel`; `kapillarror` ×2
**Kjemikalier.**
- `benzosyre` 2,00 g, forurenset med `NaCl` 0,30 g og sand (`SiO2`) 0,30 g
- `H2O` 80 mL ved 95 °C, og 10 mL isvann til vask
- `AgNO3` 0,1 M, 3 dråper per prøve (kloridprøve)
- `salisylsyre` 0,1 g (til blandingsprøven)
**Framgangsmåte → observasjon.**
1. Bland de tre stoffene i kolben, og tilsett 80 mL vann på 95 °C. Varm og rør til ingen hvite krystaller er igjen. → Benzosyra løses, sanda ligger igjen.
2. Varm til 94 °C, og filtrer raskt gjennom ei forvarmet trakt. → Klart filtrat. Litt benzosyre krystalliserer i filteret.
3. La filtratet kjøle langsomt til under 35 °C. → Glinsende flak fyller etter hvert glasset.
4. Sett glasset i isbad i 10 min. → Mer stoff felles ut.
5. Sug av krystallene i büchnertrakta, og vask med 10 mL isvann. → Hvite krystaller.
6. Kloridprøve: 3 dråper sølvnitrat i 2 mL filtrat, og i 2 mL vann ristet med litt produkt. → Hvitt bunnfall i filtratet, klart i produktprøven.
7. Tørk og vei produktet.
8. Mål smeltepunktet for produktet, og for produkt blandet med 5 % salisylsyre. → Rent: skarpt ved ca. 122 °C. Blandet: noen grader lavere og over flere grader.
**Endret.** (1) Etter isbad blir utbyttet 1,69 g (85 %), med det som henger igjen på glass og papir. Det første tallet, 1,61 g, var uten isbad. Kravet er derfor 1,55–1,78 g. Et elevresultat er 79 %, se feilkilder. (2) Produktet tørkes i tørkeskap på 80 °C, godt under smeltepunktet. (3) Blandingen begynner å smelte 9 °C lavere enn det rene stoffet og er ferdig smeltet 4 °C lavere: 113,8–119,1 °C mot 122,8–123,3 °C. En blanding begynner å smelte ved den eutektiske temperaturen, og øyet ser det når noen prosent er flytende. Regnestykket under gjelder slutten. (4) Forvarming av trakta er et tips. (5) Tørkingen og de to langsomme målingene gjør at forsøket tar 150 min.
**Ligninger.** `C₆H₅COOH(s) ⇌ C₆H₅COOH(aq)` ; `C₆H₅COOH(s) → C₆H₅COOH(l)` ; `Ag⁺(aq) + Cl⁻(aq) → AgCl(s)`
**Regneeksempel.** Produkt 1,61 g av 2,00 g gir et utbytte på **81 %**. Største mulige utbytte: 80 mL vann holder 0,80 · 0,29 = 0,23 g løst ved 20 °C, altså høyst 1,77 g = **88 %**, og 93 % ved 0 °C (0,17 g/100 mL). I skriptet er isbadet 4,5 °C, og utbyttet er 1,69 g = **85 %**, for 0,08 g henger igjen i kolben og på papiret. Smeltepunktsenkning med 5 % salisylsyre: 5,0 g/138,1 = 36,2 mmol i 95 g benzosyre gir 0,381 mol/kg. K = R·T²·M/ΔH = 8,314 · 395,6² · 0,1221/18 000 = 8,8 K·kg/mol, så ΔT = **3,4 °C**.
**HMS.** Vernebriller. Benzosyre irriterer huden og gir alvorlig øyeskade, og støvet er skadelig ved innånding. Salisylsyre er helseskadelig å svelge (H302), gir alvorlig øyeskade (H318) og kan skade det ufødte barnet (H361d) [INRS-331]. Pass på damp og kokende vann. Sølvnitrat gir flekker. **Avfall.** Vannløsningen kan i vasken. Benzosyra og blandingen med salisylsyre er organisk avfall. Sølvprøvene samles.
**Spørsmål.** Hvorfor skal løsningen kjøle langsomt? → Da vokser store krystaller som stenger urenheter ute. Rask avkjøling gir små krystaller med innestengt løsning. ;; Hvorfor senker ikke sand og salt smeltepunktet, mens salisylsyre gjør det? → Bare stoffer som løses i smelta, senker smeltepunktet. ;; Hva skjer med utbyttet hvis du bruker 200 mL vann? → Med isbad blir 0,35 g igjen i løsningen, og utbyttet blir høyst 82 %. Uten isbad, ved 20 °C, blir 0,58 g igjen, og utbyttet blir høyst 71 %. ;; Hvordan kan en blandingsprøve avsløre hvilket stoff du har? → Blander du produktet med et kjent, rent stoff og smeltepunktet ikke endrer seg, er det samme stoff.
**Feilkilder.** For mye vann og kald trakt gir lavt utbytte. Fuktig produkt gir for høyt. Rask oppvarming gir for høyt avlest smeltepunkt. Et ekte elevresultat fra vann: 0,87 g av ca. 1,1 g, 79 % [DEPAUL].
**Sjekk.** alt løst ved 80 mL og > 85 °C · filteret holder tilbake all sand · utbytte 1,55–1,78 g (78–89 %) med isbad · AgCl felles i filtratet, ikke i produktprøven · natrium i det tørre produktet < 0,1 mg · rent stoff smelter innenfor 1,5 °C ved 121,4–123,5 °C · med 5 % salisylsyre er alt smeltet 2–5 °C lavere, og området er over 3 °C bredt
**Motorbehov.**
- *Virker i dag:* hele forsøket. Motor: 80 mL ved 86 °C løser alt på under et minutt; filteret holder 0,300 g sand og 0,097 g benzosyre; 1,58 g har krystallisert ved 33 °C; 1,61 g i büchnertrakta etter avkjøling til 29 °C, uten isbad; 0,05 mg NaCl igjen etter vask. Kloridprøven virker.
- *Virker som nødløsning:* 1,6 g tørr benzosyre i `begerglass` 50 på plate (160 °C) med `temperatursensor`: temperaturen stiger til **122,3 °C** og står stille mens stoffet smelter.
- *Rettet:* smeltepunktapparat med kapillærrør, og smeltepunktsenkning (`src/lab/smeltepunkt.ts`).
- *Mangler:* Varmeovergang til et rør i oljebad: et fylt reagensrør i glyserol på 132 °C stanser på 101 °C, og det er ikke realistisk.
**Kilde.** [UIO-BENZO] (30 mL vann per gram), [STOCKTON] (varmt vann i små porsjoner, isbad), [DEPAUL] (utbytte og smeltepunkt), [USP], [WIKIBOOKS]

### E27 · `tynnsjiktkromatografi` · Hva er det i tabletten? Tynnsjiktkromatografi
**Nivå** kjemi2 · **Tema** Organisk kjemi · **Mål** KM6218, KM6221 · **Tid** 60 min · **Vanskegrad** 2
**Hensikt.** Finne virkestoffene i en smertestillende tablett ved å sammenligne med kjente stoffer på ei TLC-plate.
**Teori.** Den stasjonære fasen er silikagel, som er polar. Den mobile fasen er etyletanoat, som er mindre polar. Stoffer som danner sterke hydrogenbindinger til silikagelen, vandrer kort. Rf er avstanden stoffet har vandret, delt på avstanden væskefronten har vandret, begge målt fra startlinja. Plata inneholder et stoff som lyser grønt i UV-lys ved 254 nm. Aromatiske stoffer tar opp lyset og synes som mørke flekker. Rf avhenger av plate og løpemiddel. Derfor må referansene stå på samme plate som prøven.
**Utstyr.** `tlcplate`; `tlckammer` med lokk; `begerglass` 50; `uvlampe`; `trakt`; `erlenmeyerkolbe` 100; `reagensror` ×3; `reagensrorstativ`; `kapillarror` ×4; `malesylinder` 10; `morter`; `glasstav`; `blyant`; `linjal`
**Kjemikalier.**
- Prøve: en kvart tablett med paracetamol 500 mg og koffein 65 mg [EMC], altså `paracetamol` 0,125 g, `koffein` 0,016 g og `stivelse` 0,05 g (fyllstoff, anslag), i 10 mL `etanol` 96 %
- Referanser: `acetylsalisylsyre`, `paracetamol` og `koffein`, 0,050 g hver i 5 mL etanol
- `etyletanoat` 5 mL (løpemiddel)
**Framgangsmåte → observasjon.**
1. Knus tablettbiten, rist med etanol i 1 min, og filtrer. → Fyllstoffet løses ikke. Filtratet er klart.
2. Tegn en startlinje med blyant 1,5 cm fra kanten, og merk fire punkter.
3. Sett av ca. 2 µL av hver referanse og av prøven med kapillarrør, ett rør til hver løsning. Fordel det på tre små påsettinger, og la flekken tørke mellom hver, så den ikke brer seg. → Små våte flekker som blir usynlige.
4. Ha 5 mL etyletanoat i kammeret. Nivået skal være under startlinja. Sett plata inn, og legg på lokk.
5. Ta ut plata når fronten er nesten øverst, og merk fronten straks. → Ca. 14 min for 7 cm.
6. La plata tørke i avtrekk, og se på den under UV-lampa. → Mørke flekker på grønn bunn. Prøven gir to flekker, i samme høyde som paracetamol og koffein.
7. Mål og regn ut Rf.
**Endret.** Plata står i et eget TLC-kammer med lokk. Rf-verdiene står i en tabell i resultatet, og der er avstandene målt fra startlinja. Motoren gir 0,44, 0,24 og 0,08 med fronten på 6,96 cm. Flere påsettinger på samme sted blir én flekk med mer stoff (`src/lab/avsetting.ts`).
**Ligninger.** `Rf = avstand stoff / avstand front` (ingen kjemisk reaksjon)
**Regneeksempel.** Fronten har gått 5,5 cm fra startlinja. Acetylsalisylsyre har gått 2,5 cm: Rf = 2,5/5,5 = **0,45**. Prøvens flekker ved 1,3 cm og 0,45 cm gir **0,24** og **0,08**, altså paracetamol og koffein. Mengden som er satt av: 2 µL av 12,5 mg/mL = 25 µg paracetamol (0,17 µmol) og 3,2 µg koffein (17 nmol).
**HMS.** Vernebriller. Etyletanoat og etanol er svært brannfarlige. Arbeid i avtrekk uten åpen flamme. Se aldri inn i UV-lampa. Ingen tabletter skal svelges. **Avfall.** Løpemiddelet i organisk, halogenfritt avfall. Tablettrester leveres som legemiddelavfall.
**Spørsmål.** Hvorfor skal startlinja tegnes med blyant? → Blekk er en blanding av fargestoffer som følger løpemiddelet. ;; Hva skjer hvis væska står over startlinja? → Stoffene løses ut i kammeret. ;; Hvorfor går paracetamol kortere enn acetylsalisylsyre i dette løpemiddelet? → Paracetamol har både OH og NH som binder sterkt til silikagelen. ;; Hvordan flytter man alle flekkene høyere? → Bruk et mer polart løpemiddel, for eksempel med litt metanol.
**Feilkilder.** For store flekker gir hale. Kammer uten lokk gir ujevn front. To stoffer kan ha samme Rf i ett løpemiddel. Derfor er TLC et sterkt tegn, men ikke et bevis.
**Sjekk.** Rf i ren etyletanoat (± 0,07): acetylsalisylsyre 0,45 · paracetamol 0,24 · koffein 0,08 · ibuprofen 0,60 [STEVENS] · prøven gir nøyaktig to flekker · ingen flekker synes uten UV-lampe · fronten når 7 cm på 12–16 min · væske over startlinja vasker bort flekkene
**Motorbehov.**
- *Virker i dag:* uttrekking, filtrering, avsetting, framkalling, UV-visning og advarselen om startlinja. Motor: flekkene i tablettprøven er paracetamol og koffein; fronten når 7,0 cm (største verdi) etter ca. 820 s.
- *Vent til stoffet er løst før du pipetterer.* Settes prøven av før det, blir plata tom uten noen forklaring.
- *Mangler:* (1) `ibuprofen` (C₁₃H₁₈O₂, M 206,28 [STEVENS]; smeltepunkt ca. 76 °C, pKa 4–5, tungtløselig i vann og lettløselig i etanol er lærebokverdier som må kontrolleres). (2) Rf som avhenger av løpemiddelet. Tabellen i `kromatografi.ts` gjelder bare 1:1 etyletanoat og heptan, og gir i ren etyletanoat 0,40, 0,15 og 0,05. En enkel modell: tabell for noen løpemidler, og interpolasjon mellom dem. (3) `tablett` som eget stykke med virkestoff og fyllstoff. (4) Hale på flekken når mengden er stor. Lav prioritet.
**Kilde.** [STEVENS] (Rf i etyletanoat, tabletter), [SWISSEDUC-TLC] (halv tablett i 10 mL etanol, svak ibuprofenflekk), [EMC]

### E28 · `fartslov-krystallfiolett` · Fartsloven for avfarging av krystallfiolett
**Nivå** kjemi2 · **Tema** Reaksjonsfart og katalyse · **Mål** KM6221, KM6210, KM6230 (K1), KM6224 (K1), KM6237 (K1) · **Tid** 90 min · **Vanskegrad** 3
**Hensikt.** Finne reaksjonsorden og fartskonstant for reaksjonen mellom krystallfiolett og hydroksid ved å måle absorbans mot tid.
**Teori.** Krystallfiolett (CV⁺) er sterkt farget fordi elektronene er delokalisert over tre ringer. Når OH⁻ binder seg til det sentrale karbonatomet, brytes dette, og stoffet blir fargeløst. Fartsloven er v = k·[CV⁺]ˣ·[OH⁻]ʸ. Vi bruker minst 1000 ganger så mye OH⁻ som CV⁺. Da er [OH⁻] nesten konstant, og v = k′·[CV⁺]ˣ med k′ = k·[OH⁻]ʸ. Er x = 1, gir ln A mot tid en rett linje med stigningstall −k′. Absorbansen er proporsjonal med [CV⁺] (Lambert–Beers lov).
**Utstyr.** `spektrofotometer`; `kyvette` ×5; `begerglass` 100 ×4, 250 ×2; `pipette` 25 ×2; `glasstav`; `stoppeklokke`; `temperatursensor`; `malesylinder`; `reagensflaske` ×5; `sproyteflaske`
**Kjemikalier.**
- `krystallfiolett` 2,0·10⁻⁵ M, 100 mL (8,2 mg per liter)
- `NaOH` 0,020, 0,040, 0,080 og 0,20 M, 25 mL av hver
- `H2O` til blindprøve
**Framgangsmåte → observasjon.**
1. Still spektrofotometeret på 590 nm, og nullstill med vann.
2. Bland 25,0 mL krystallfiolett og 25,0 mL 0,020 M NaOH, og start klokka i samme øyeblikk. Rør i 4 s. → Dyp fiolett løsning.
3. Fyll kyvetten, og les av absorbansen etter 30 s og så hvert 60. s i 10 min. → Absorbansen synker fra ca. 1,0, raskest i starten.
4. Gjenta med de andre NaOH-løsningene: 6 min for 0,020 M, 4 min med avlesing hvert 30. s for 0,040 M, og 2 min med avlesing hvert 20. s for 0,100 M. → Jo mer lut, desto fortere blekner fargen.
5. Tegn A, ln A og 1/A mot t. → Bare ln A gir en rett linje.
6. Tegn log k′ mot log [OH⁻], og finn y og k.
**Ligninger.** `C₂₅H₃₀N₃⁺(aq) + OH⁻(aq) → C₂₅H₃₁N₃O(aq)`
**Regneeksempel.** Motorens målinger ved 20 °C ([OH⁻] etter blanding er det halve):

| [OH⁻] / M | k′ / s⁻¹ | t½ / s | k = k′/[OH⁻] |
|---|---|---|---|
| 0,010 | 0,00115 | 603 | 0,115 |
| 0,020 | 0,00220 | 315 | 0,110 |
| 0,040 | 0,00419 | 165 | 0,105 |
| 0,100 | 0,00984 | 70 | 0,098 |

Fra A = 0,944 ved 30 s til 0,492 ved 600 s: k′ = ln(0,944/0,492)/570 = **1,14·10⁻³ s⁻¹**. Stigningstallet i log–log-grafen er **0,94 ≈ 1**, så v = k·[CV⁺]·[OH⁻] med k ≈ **0,11 L/(mol·s)**. Publiserte verdier er 0,118 (21 °C), 0,130 (30 °C) og 0,16–0,17 L/(mol·s) (romtemperatur) [NSF-CV].
**HMS.** Vernebriller og hansker. Krystallfiolett farger alt, er skadelig for øynene og er mistenkt for å gi kreft. NaOH er etsende. **Avfall.** Fargestoffløsning samles. Nøytralisert, fargeløs løsning er fortsatt organisk avfall.
**Spørsmål.** Hvorfor kan vi regne [OH⁻] som konstant? → Det er 1000 ganger mer OH⁻ enn CV⁺, så høyst 0,1 % brukes opp. ;; Hva er en halveringstid for førsteordens reaksjoner? → Den er uavhengig av startkonsentrasjonen, ln 2/k′. ;; Hvorfor avtar k litt når løsningen blir mer konsentrert? → Reaksjonen er mellom ioner med motsatt ladning. Høyere ionestyrke skjermer tiltrekningen. ;; Hva skjer med k′ når temperaturen stiger fra 20 til 30 °C? → Med Ea = 61 kJ/mol [SCIREP-CV] øker den ca. 2,3 ganger.
**Feilkilder.** Fargestoffet setter seg på plast og glass. Tida fra blanding til første måling må regnes med. Løsningen må ha samme temperatur i alle seriene.
**Sjekk.** A(590) ved start 0,85–1,05 · ln A mot t: R² > 0,998 · t½ ved 0,010 M OH⁻: 500–700 s · dobling av [OH⁻] halverer t½ ± 10 % · orden i OH⁻ 0,9–1,1 · k = 0,10–0,14 L/(mol·s) ved 20 °C (0,09–0,14 for den sterkeste luten)
**Motorbehov.**
- *Virker i dag:* alt over, ved romtemperatur. `krystallfiolett-base` i `reactions/organisk.ts` har k = 0,2 ved 25 °C og Ea = 60 kJ/mol.
- *Rettet 23. desember:* `cOH()` i `reactions/felles.ts` regnet 10^(pH − 14) ved alle temperaturer. Nå følger pKw temperaturen. Dermed ble k ved 20 °C 0,115, ikke 0,17, og det er nær litteraturverdien 0,118.
- *Nå mulig:* en utvidelse med Ea fra målinger ved 10, 20 og 35 °C. Den er ikke skrevet.
- *Kosmetisk:* meldingene kaller løsningen «mørkeblå» (kulør 252). Den bør hete blåfiolett.
**Endret.** Tallene i tabellen er målt på nytt etter rettingen, og kravene er flyttet etter dem: k og t½ er strengere enn før, for nå treffer motoren den publiserte verdien.
**Kilde.** [TRUMAN-CV] (2·10⁻⁵ M, isolasjonsmetoden), [NSF-CV] (sammenstilte fartskonstanter), [SCIREP-CV] (Ea 60,6 kJ/mol)

### E29 · `indikator-pka` · pKa for bromtymolblått
**Nivå** kjemi2 · **Tema** Syrer, baser og likevekt · **Mål** KM6213, KM6239, KM6221, KM6224 (K1) · **Tid** 75 min · **Vanskegrad** 3
**Hensikt.** Bestemme pKa for indikatoren bromtymolblått ved å måle absorbansen i bufferløsninger med ulik pH.
**Teori.** En indikator er en svak syre der syra HIn og basen In⁻ har ulik farge. For bromtymolblått er syreformen gul og baseformen blå. Ved 617 nm tar nesten bare den blå formen opp lys. Forholdet [In⁻]/[HIn] er derfor (A − A_syre)/(A_base − A), der A_syre og A_base er målt i sterkt sur og basisk løsning. Bufferligningen gir pH = pKa + log([In⁻]/[HIn]). En graf av log-forholdet mot pH skal ha stigningstall 1 og krysse null ved pH = pKa.
**Utstyr.** `spektrofotometer`; `kyvette`; `begerglass` 100 ×11; `pipette` 25 ×2 (målepipetter), 1; `phmeter`; `phelektrode`; `glasstav`; `reagensflaske` ×5; `sproyteflaske`
**Kjemikalier.**
- `KH2PO4` 0,0500 M, ferdig løsning (1,70 g til 250 mL)
- `Na2HPO4_2H2O` 0,0500 M, ferdig løsning (2,22 g til 250 mL)
- `bromtymolblatt` 0,1 % løsning, 0,50 mL per prøve
- `HCl` 0,010 M og `NaOH` 0,010 M, 25 mL av hver
**Framgangsmåte → observasjon.**
1. Lag ni buffere på 25,0 mL med 2,5, 5,0, 7,5, 10,0, 12,5, 15,0, 17,5, 20,0 og 22,5 mL Na₂HPO₄ og resten KH₂PO₄.
2. Ha 0,50 mL indikator i hver buffer, i saltsyra og i natronluta. Rør. → En fargerekke fra gul via grønn til blå. Saltsyra er gul, luta blå.
3. Kalibrer pH-meteret, og mål pH i alle bufferne. → Fra 6,0 til 7,8.
4. Ta opp spekteret av de to ytterprøvene. → Topper ved ca. 433 nm (gul) og 617 nm (blå).
5. Mål alle prøvene ved 617 nm. → Absorbansen øker med pH.
6. Regn ut forholdet, og tegn log-forholdet mot pH. → Rett linje.
**Ligninger.** `HIn(aq) ⇌ H⁺(aq) + In⁻(aq)` ; `H₂PO₄⁻(aq) ⇌ H⁺(aq) + HPO₄²⁻(aq)`
**Regneeksempel.** Motorens målinger, A(HCl) = 0,001 og A(NaOH) = 1,327:

| Na₂HPO₄ / mL | pH | A(617) | [In⁻]/[HIn] | pKa |
|---|---|---|---|---|
| 2,5 | 5,98 | 0,104 | 0,084 | 7,05 |
| 7,5 | 6,55 | 0,327 | 0,326 | 7,04 |
| 12,5 | 6,89 | 0,571 | 0,754 | 7,01 |
| 17,5 | 7,24 | 0,847 | 1,76 | 6,99 |
| 22,5 | 7,80 | 1,156 | 6,75 | 6,97 |

For 12,5 mL: (0,571 − 0,001)/(1,327 − 0,571) = 0,754 og pKa = 6,89 − log 0,754 = **7,01**. Snittet av alle ni er **7,02**. Tabellverdien er 7,12 ved ionestyrke 0,1 M [AVDEEF].
**HMS.** Vernebriller. Indikatorløsningen inneholder litt etanol. **Avfall.** Alt kan i vasken med mye vann.
**Spørsmål.** Hvorfor måles det ved 617 nm og ikke 433 nm? → Bare den blå formen tar opp der, så absorbansen er et rent mål for In⁻. ;; Hvorfor passer bromtymolblått til titrering av sterk syre med sterk base? → pKa er nær 7, midt i det bratte pH-spranget. ;; Hvorfor påvirker ikke indikatoren pH i bufferen? → Det er ca. 0,03 mM indikator og 50 mM buffer. ;; Hvor er pKa på grafen hvis du ikke vil regne? → Der A er midt mellom ytterverdiene.
**Feilkilder.** Prøver med pH langt fra pKa gir usikre forhold, fordi differansen er liten. pKa avhenger av ionestyrken, som øker fra ca. 0,06 til 0,14 M i serien. Derfor synker motorens verdier litt. pH-meteret må være kalibrert.
**Sjekk.** pH 6,0–7,8 i serien (± 0,1) · 12,5 mL gir pH 6,8–6,95 · A(617) øker for hver buffer · pKa fra hver buffer 6,9–7,2 · snitt 7,02 ± 0,1 · log-forhold mot pH: stigningstall 0,95–1,1 · farge gul ved pH 6,0, grønn ved 6,9–7,2, blå ved 7,8
**Motorbehov.**
- *Virker i dag:* alt. Tilsett indikatoren med `{ a: 'tilsett', hva: { sub: 'bromtymolblatt', mL: 0.5 } }`.
- *Finjustering (lav prioritet):* motorens pKa ligger ca. 0,1 under tabellverdien ved samme ionestyrke. log K for `Hbromtymolblatt-` på 7,3 kan økes til ca. 7,4.
**Endret.** Fosfatløsningene står ferdige, og de måles opp med målepipetter i stedet for byretter. Å veie inn og fylle to målekolber tar tid og er øvd på i andre forsøk. Her er det målingene som teller.
**Kilde.** [TRUMAN-BTB] (fosfatserie, to bølgelengder, log-forhold), [AVDEEF] (pKa 7,12)

### E30 · `anodisering-aluminium` · Anodisering og farging av aluminium
**Nivå** kjemi2 · **Tema** Elektrokjemi og metaller · **Mål** KM6214, KM6211, KM6221 · **Tid** 120 min · **Vanskegrad** 2
**Hensikt.** Lage et tykt oksidlag på aluminium, regne ut tykkelsen med Faradays lov, og farge laget.
**Teori.** Aluminium har fra naturen et oksidlag på noen nanometer. Når aluminium er anode i svovelsyre, vokser laget til 5–30 µm [OPENLEARN]. Oksidet blir porøst, fordi syra løser litt av det mens det vokser. Porene lar strømmen gå videre, og de kan fylles med fargestoff. Når laget så kokes i vann, dannes det vannholdig oksid som tar større plass og lukker porene. Prosessen heter eloksering og brukes på vindusrammer, kasseroller og telefoner.
**Utstyr.** `begerglass` 250 ×5; `elektrode` (Al) ×2; `elektrode` (C); `stromforsyning`; `multimeter`; `varmeplate`; `temperatursensor`; `stoppeklokke`; `analysevekt`
**Kjemikalier.**
- `Al` strimmel, 4,9 cm nede i syra (areal 15,7 cm² med begge sider)
- `NaOH` 1,0 M, 180 mL (rensing)
- `H2SO4` 2,0 M, 200 mL (ca. 18 %)
- fargebad ved 65 °C, 180 mL: tekstilfarge eller fyllepennblekk [CREATIVE]. I skriptet er det 0,18 g `alizaringult_pulver` i 180 mL vann, altså 1 g/L (eget valg, ikke hentet fra en oppskrift)
- `H2O` til skylling og koking
**Framgangsmåte → observasjon.**
1. Rens strimmelen i lut i 1 min, og skyll godt. Ta ikke på flata etterpå. → Det bobler svakt av hydrogen, og overflaten blir matt.
2. Vei strimmelen tørr. Sett den som anode og karbonstanga som katode i svovelsyra.
3. Slå på 12 V, og les av strømmen hvert 10. minutt i 40 min. → Livlig hydrogenutvikling ved katoden, lite ved anoden. Løsningen blir noen grader varmere.
4. Slå av, skyll strimmelen, tørk og vei. → Aluminiumet er litt gråere og matt. Det har blitt tyngre.
5. Farg i 10 min i fargebadet ved 65 °C. Ta med en strimmel som ikke er anodisert. → Den anodiserte delen tar farge, resten blir blank.
6. Kok strimmelen i vann i 10 min, og gni med et papir. → Fargen sitter fast.
**Endret.** Strømforsyningen på laben går til 12 V. Derfor står strimmelen i 40 min på 12 V i stedet for 20 min på 15 V. Ladningen blir den samme: 0,0935 A · 2400 s = 224 C, og laget blir like tykt. Med halve strømtettheten blir tommelfingerregelen 7,7 µm.
**Ligninger.** `2Al(s) + 3H₂O(l) → Al₂O₃(s) + 6H⁺(aq) + 6e⁻` (anode) ; `2H⁺(aq) + 2e⁻ → H₂(g)` (katode) ; `Al₂O₃(s) + H₂O(l) → 2AlO(OH)(s)` (tetting)
**Regneeksempel (15 V i 20 min).** 0,187 A i 1200 s gir **225 C**. n(Al₂O₃) = 225/(6 · 96 485) = 0,388 mmol = **39,6 mg**. Med areal 15,7 cm² og tetthet 3,0 g/cm³ (anslag for porøst lag) blir tykkelsen 0,0396/(15,7 · 3,0) = 8,4·10⁻⁴ cm = **8,4 µm**. Strømtettheten er 1,19 A/dm². Industriens tommelfingerregel, minutter = µm · 3,12/(A/dm²) [PF-312], gir 20 · 1,19/3,12 = **7,6 µm**. Massen øker med oksygenet i laget: 0,388 · 3 · 16,00 = **18,6 mg**.
**HMS.** Vernebriller og hansker. Lut og 2 M svovelsyre er etsende. Boblene gir en fin syretåke, så arbeid i avtrekk og dekk glasset med papir. Slå av strømmen før du rører klemmene. **Avfall.** Syra samles og kan brukes igjen. Fargebadet samles.
**Spørsmål.** Hvorfor øker massen når anoden oksideres? → Aluminiumet blir værende som oksid, og oksygen fra vannet kommer i tillegg. ;; Hvorfor bruker man svovelsyre og ikke saltsyre? → Klorid ødelegger oksidlaget lokalt, og metallet løses opp i groper. ;; Hvorfor må fargen inn før kokingen? → Kokingen lukker porene. ;; Hvorfor er ikke strømmen null når oksidet er en isolator? → Porene når nesten ned til metallet, og bare et tynt lag i bunnen skiller.
**Feilkilder.** Dårlig kontakt og fett gir flekker. Litt av oksidet løses i syra, særlig over 25 °C, så målt masseøkning blir lavere enn den beregnede. Begge sider og kantene må regnes med i arealet.
**Sjekk.** strøm 0,08–0,11 A ved 12 V (0,15–0,25 A ved 15 V) og jevn · Al₂O₃ dannet = Q/6F innen 3 % · masseøkning 17–20 mg ved 225 C · tykkelse 7–9 µm · temperaturen i badet stiger 1–5 °C · farge bare på anodisert flate
**Motorbehov.**
- *Virker i dag:* oksidlaget. Motor med karbonkatode ved 15 V: 0,187 A, 224,6 C, 0,387 mmol Al₂O₃, 4,0500 → 4,0685 g, badet 20,0 → 23,3 °C. Ved 12 V: 0,096 A og 115 C på 20 min. Rensingen i lut gir hydrogen.
- *Rettet:* fargeopptak og tetting (`src/lab/eloksering.ts`).
- *Mangler:* litt oppløsning av laget, slik at utbyttet blir 85–95 % (anslag fra forskjellen mellom 7,6 og 8,4 µm).
**Kilde.** [CREATIVE] (15 V i 30 min, fargebad 10 min, koking 10 min), [SWISSEDUC-ELOKS] (20 % syre, 65 °C, 5–10 min), [DARMSTADT] (200 g/L svovelsyre), [OPENLEARN], [PF-312]

---

## Motorbehov samlet, i prioritert rekkefølge

| Pri. | Behov | Gjelder | Hvor |
|---|---|---|---|
| – | *Rettet:* `cOH` bruker pKw(T), så [OH⁻] er riktig ved alle temperaturer | E28 og alle basiske reaksjoner | `reactions/felles.ts` |
| – | *Rettet:* smeltepunktapparat og smeltepunktsenkning | E26, og E18 | `smeltepunkt.ts` |
| – | *Rettet:* farging og tetting av anodisert aluminium | E30 | `eloksering.ts` |
| – | *Rettet:* Rf som avhenger av løpemiddelet | E27, E18 | `kromatografi.ts` |
| 5 | Nyfelt brunstein løses mye fortere i sur jodid | E21 | `redoxmotor.ts` |
| 6 | Karbonelektroder som holder på gass etter elektrolyse | E24, S14 | `circuits.ts` |
| 7 | Aktiviteter i stedet for konsentrasjoner i Nernsts ligning | E23 uten bakgrunnssalt, E11 | `circuits.ts`, `electro.ts` |
| 8 | Varmeovergang fra bad til rør med tørt stoff | E26 | labverdenen |
| 9 | Autokatalyse i permanganattitrering | E22, E07 | `redoxmotor.ts` |
| 10 | Finjustering: pKa for bromtymolblått, økende kapasitet i blycella | E29, E25 | stoffdata, `circuits.ts` |

## Kilder

Hentet 23. desember 2026. Kilder merket * er bare lest i sammendraget fra søkemotoren, ikke som hel side.

- [UDIR] Utdanningsdirektoratet, læreplan i kjemi KJE01-02: <https://data.udir.no/kl06/v201906/kompetansemaalsett-lk20/KV533> (Kjemi 2) og <https://data.udir.no/kl06/v201906/kompetansemaalsett-lk20/KV532> (Kjemi 1)
- [USGS] USGS, *National Field Manual* A6.2, tabell 6.2-2: <https://pubs.usgs.gov/tm/09/a6.2/tm9a6.2.pdf>
- [MIT-WINKLER] MIT OCW 12.097: <https://ocw.mit.edu/courses/12-097-chemical-investigations-of-boston-harbor-january-iap-2006/bfec1d2aade7c814f43c4eb138cc4398_dissolved_oxygen.pdf>
- [CHIMACTIV] AgroParisTech: <https://chimactiv.agroparistech.fr/en/aliments/analyse-eau/theorie-illustree/30>
- [SERC] Carleton College: <https://serc.carleton.edu/microbelife/research_methods/environ_sampling/oxygen.html>
- [SACHSEN-PEROKSID] <https://cms.sachsen.schule/fileadmin/_special/gruppen/807/Redoxtitration-Zahnbleichgel.pdf>
- [LUX-MANGAN] <https://educhimie.script.lu/sites/default/files/inline-files/2%20-%20Manganometrie%20-%20VE.pdf>
- [ROSTOCK] Universität Rostock, *Elektrochemie 3*, forsøk 40 og 41: <https://www.didaktik.chemie.uni-rostock.de/storages/uni-rostock/Alle_MNF/Chemie_Didaktik/Forschung/Elektrochemie/Elektrochemie3.pdf>
- [SACHSEN-KONS] <https://cms.sachsen.schule/fileadmin/_special/gruppen/807/Konzentrationszellen.pdf>
- [TSINGHUA] Tabell over aktivitetskoeffisienter: <https://www.expcenter.chemeng.tsinghua.edu.cn/ChemLab/userfiles/file/ExperimetDocuments/%E5%B8%B8%E7%94%A8%E9%85%B8%E3%80%81%E7%A2%B1%E3%80%81%E7%9B%90%E6%BA%B6%E6%B6%B2%E7%9A%84%E6%B4%BB%E5%BA%A6%E7%B3%BB%E6%95%B0.doc>
- [NATURFAG-BC] naturfag.no, «Fra elektrolyse av vann til brenselcellen»: <https://www.naturfag.no/forsok/vis.html?tid=895072>
- [DOITPOMS] University of Cambridge: <https://www.doitpoms.ac.uk/tlplib/fuel-cells/grove_cell.php>
- [FU-BERLIN] PhysLab: <https://www.physik.fu-berlin.de/physlab/schuelerlabor/skripte/brennstoffzelle.pdf>
- [BAYREUTH-PB] <https://daten.didaktikchemie.uni-bayreuth.de/experimente/exkursion/elcell_pb.htm>
- [PREPROOM] <https://www.preproom.org/practicals/pr.aspx?prID=1013>
- [PHYWE-PB] <https://phywe-itemservice.s3.eu-central-1.amazonaws.com/sites/DMS-Phywe/PROD/de-DE/item/phy_itemtestinstruction/P1/P1397400/P1397400_de.pdf>
- [NBS-PB] Craig og Vinal, *J. Res. NBS* 24 (1940) 475, tabell 3: <https://nvlpubs.nist.gov/nistpubs/jres/24/jresv24n4p475_A1b.pdf>
- [MIT-PB] MIT OCW 3.014: <https://ocw.mit.edu/courses/3-014-materials-laboratory-fall-2006/5d7ae248e1715f864144ee021ab45531_b1_leadacid.pdf>
- [UIO-BENZO] Universitetet i Oslo, Skolelaboratoriet: <https://www.mn.uio.no/kjemi/forskning/grupper/skole/ressurser/gronn-kjemi/organisk-syntese-med-fokus-pa-gronn-kjemi/forsoksbeskrivelser-oksidasjon-av-benzaldehyd.pdf>
- [STOCKTON] <https://blogs.stockton.edu/chem2/files/2020/12/Recrystallization_S20.pdf>
- [DEPAUL] Elevrapport fra DePaul University: <https://condor.depaul.edu/mdintzne/171-03*SampleLabReport.pdf>
- [USP]* Universidade de São Paulo, løselighet 6,8 g/100 mL ved 95 °C: <https://edisciplinas.usp.br/mod/resource/view.php?id=314878>
- [WIKIBOOKS]* løselighet 1,7 g/L ved 0 °C og 2,9 g/L ved 20 °C: <https://de.wikibooks.org/wiki/Praktikum_Organische_Chemie/_Trennung_und_Isolierung_niedermolekularer_organischer_Verbindungen/_Trennungen_durch_Kristallisation>
- [INRS-331] INRS, *Fiche toxicologique* 331, salisylsyre: <https://www.inrs.fr/publications/bdd/fichetox/fiche.html?refINRS=FICHETOX_331>
- [STEVENS] Studentrapport, Stevens Institute of Technology: <https://web.stevens.edu/wit/research/samples/plipsy_organic_chemistry_lab_report>
- [SWISSEDUC-TLC] <https://www.swisseduc.ch/chemie/praktikum_ksb/05_ksbs_glf_prakt_duennschichtchromatografie/docs/ksbs_glf_prakt_duennschichtchromatografie.docx>
- [EMC] Preparatomtale, 500 mg paracetamol og 65 mg koffein: <https://www.medicines.org.uk/emc/product/4503/smpc>
- [TRUMAN-CV] <https://chemlab.truman.edu/files/2015/07/Kinetics-of-Crystal-Violet-Bleaching.pdf>
- [NSF-CV] Tabell med publiserte fartskonstanter: <https://par.nsf.gov/servlets/purl/10399671>
- [SCIREP-CV] *Scientific Reports* 2020: <https://www.ncbi.nlm.nih.gov/pmc/articles/PMC7736580/>
- [TRUMAN-BTB] <https://chemlab.truman.edu/?p=460>
- [AVDEEF] *ADMET & DMPK* 2023, 11(3), 419–432: <https://pmc.ncbi.nlm.nih.gov/articles/PMC10567066>
- [CREATIVE] <https://www.creative-chemistry.org.uk/activities/anodising>
- [SWISSEDUC-ELOKS] <https://www.swisseduc.ch/chemie/praktikum_ksb/07_ksba_glf_prakt_eloxieren/docs/ksba_glf_prakt_eloxieren.docx>
- [DARMSTADT] <https://download.mmag.hrz.tu-darmstadt.de/media/FB07/Juniorlabor/MS_Aluminium_und_Eloxalverfahren_Silberflasche_Nov_2020__Befehlsform.pdf>
- [OPENLEARN]* oksidlag på 5–30 µm: <https://www.open.edu/openlearn/science-maths-technology/engineering-technology/anodising>
- [PF-312] Products Finishing: <https://pfonline.com/articles/calculating-anodizing-rate-for-type-ii-and-type-iii-coatings>
- [EGEN] egne beregninger og motorprøver
