# Snack Park

Et lite samarbeidsspill i nettleseren for 2 til 10 spillere. Alle er hver sin japanske snacks, og brettene må løses sammen: fem koselige, fem i det onde kjøkkenet for dem som liker å dø, fem på Nattmarkedet for dem som liker å hjelpe hverandre, fem på et fjellhotell som bare vil hjelpe, og fem over skyene, der sola har forsovet seg. Hver spiller bruker sin egen telefon eller PC. Ingen kontoer og ingen installasjon.

## Slik spiller dere

1. Én åpner siden, skriver navnet sitt og trykker **Lag rom**. Er dere mange, bør det være en PC som står i strøm.
2. Trykk **Del lenken** og send den til de andre, eller si koden på fire bokstaver høyt.
3. De andre skriver navn og trykker **Bli med**. Verten trykker **Start spillet**.

Telefon: tommelen til venstre går, tommelen til høyre hopper. PC: A/D eller piltastene, mellomrom hopper.

Verten må ha spillet synlig på skjermen hele tiden. Går verten ut, tar spillet pause. Blir vertens side lastet på nytt, åpnes rommet igjen med samme kode, og verten trykker **Fortsett spillet**. Alle andre kan falle ut og komme tilbake med samme kode. Dødstallene er med hele veien.

Har noen lagt fra seg telefonen midt i et brett? Verten trykker på spøkelset oppe til venstre og så på navnet, og gir en pause. Den som kommer tilbake, trykker **Bli med**.

Føles det tregt? Sett dere nær ruteren, og bruk 5 GHz-nettet hvis dere har to å velge mellom.

**Det onde kjøkkenet** (verden 2) er veldig vanskelig, og det er meningen. Verten velger brett i rommet, eller går rett videre dit etter premieutdelingen i verden 1. Blir det for mye, trykker verten på **Hopp over brettet**. Den ligger bak knappen for å starte på nytt, og dukker opp av seg selv etter åtte minutter på et brett eller seksti dødsfall uten framgang.

**Knappene** har tre faste regler (`js/knapper.js`): med fjær må noen stå på dem, flate trykkes én gang og blir nede, og rosa med glis er alltid en felle. En grønn hake betyr at knappen er ferdig. Nye brett må følge dem.

**Nattmarkedet** (verden 3) handler om å snakke sammen: alle er bundet i samme nudel, må finne sitt eget ansikt, bytter på å være store og små, og styrer hver sin del av samme ball. Dit kommer man fra rommet eller fra begge premieutdelingene. En liten linje nederst sier hva akkurat du er eller har, og til slutt får alle en tittel etter hva de gjorde for de andre. Står dere fast, kommer **Hopp over brettet** etter ti minutter på et brett, eller fire uten framgang.

**Hotell Bare Hyggelig** (verden 4) har aldri hatt gjester før, og vil så gjerne hjelpe. Å dø er en overnatting: man våkner i senga med en gang, og telleren viser en måne i stedet for et spøkelse. Senga kan dyttes, noen ser det de andre ikke ser, en and passer på at ingen løper, og på det siste brettet går de siste sekundene deres i reprise. Dit kommer man fra rommet eller fra premieutdelingen i verden 3. Hintet på et brett vises én gang. Etterpå svarer spørsmålstegnet uten ord: en hvit hanske viser hvordan. **Hopp over brettet** kommer etter åtte minutter på et brett, eller fire uten framgang. Dødsfall teller ikke her.

**Over skyene** (verden 5) er slutten på hele spillet. Her kan ingen dø: faller man, blir det et poff og en fnising, og så står man der man sto. Hotellet er en ballong som styres med rompa, hikke smitter, hoppet ditt blir en bro av nordlys for de andre, en av dere har døra på ryggen, og til slutt skal sola vekkes og takkes. Kommer én opp, kommer alle opp: det ruller ut en stige, og en liten sky henter den som blir igjen. Spørsmålstegnet og **Hopp over brettet** virker som på hotellet. Dit kommer man fra rommet eller fra premieutdelingen i verden 4. Etter det siste brettet går det rett over i den siste filmen, og den som har fått sola opp, får morgen på forsiden også.

**Får noen ikke kontakt?** Koble alle til samme wifi og slå av VPN. Hjelper ikke det, la en annen lage rommet. **Øv alene** virker uten de andre.

## Slik er det laget

Rene filer uten byggesteg, som kan ligge på GitHub Pages i en hvilken som helst mappe.

| Fil | Gjør |
| --- | --- |
| `js/sim.js`, `js/levels.js` | spillogikken og brettene, uten nettleser |
| `js/hazards.js`, `js/world2.js`, `js/w2/` | verden 2: fellene, og ett brett per fil. `kit.js` har byggeklossene |
| `js/market.js`, `js/world3.js`, `js/w3/` | verden 3: samarbeidsreglene (nudelsnora, ansikter, lykta, størrelser, ballen, tromma), og ett brett per fil |
| `js/hotel.js`, `js/hotel/`, `js/world4.js`, `js/w4/` | verden 4: reglene på hotellet (senger, feller, anda, jakten, ekkoene, utsjekkingen), og ett brett per fil. `kit.js` har byggeklossene |
| `js/sky.js`, `js/sky/`, `js/world5.js`, `js/w5/` | verden 5: reglene over skyene (hotellet i lufta, hikken, nordlyset, døra på ryggen, sola og vekkerklokka, hvileplassene og stigene), og ett brett per fil. `kit.js` har byggeklossene |
| `js/traits.js`, `js/folk.js` | hva slags regler hver verden har, og hvem som er til stede, sover eller står på en ting |
| `js/net.js` | rom og koder, WebRTC gjennom PeerJS |
| `js/host.js`, `js/guest.js`, `js/playback.js` | verten bestemmer alt, gjestene viser det jevnt |
| `js/input.js` | berøring og tastatur |
| `js/render.js`, `js/sprites.js`, `js/audio.js` | tegning og lyd |
| `js/kitchen.js`, `js/render2.js`, `js/audio2.js` | kjøkkenet, fellene, dødsfallene og lydene i verden 2 (`test/gallery.html?view=feller` og `?view=dod` viser alt) |
| `js/market-art.js`, `js/market-bg.js` | nattmarkedet i verden 3: tingene i brettene, mørket, fyrverkeriet og de fem bakgrunnene (`test/gallery.html?view=marked` viser alt) |
| `js/hotel-art.js`, `js/hotel-bg.js`, `js/audio4.js` | hotellet i verden 4: tingene, hanskene, bakgrunnene, musikken og de enkle lydene (`test/gallery.html?view=hotell` viser alt) |
| `js/sky-art.js`, `js/senga-art.js`, `js/sky-bg.js`, `js/audio5.js` | verden 5: tingene, senga til sola, de fem himlene, musikken og de enkle lydene (`test/gallery.html?view=himmel` viser alt) |
| `js/main.js`, `js/ui.js` | skjermene |
| `js/speaker.js`, `js/causes.js` | verden 2: hva høyttaleren sier når noen dør, og titlene etter hva man døde av |
| `js/flair.js`, `js/flair-ui.js`, `css/flair.css` | liv og pynt: ansikter, små reaksjoner, tittelen på brettet, blenden, dansen, snøen mellom skjermene og de som kikker opp på forsiden. Leser bare det som alt er på skjermen, og endrer aldri spillet |
| `js/film/` | de små filmene mellom verdenene, én fil per film. `filmer.js` vet når de vises, `player.js` tegner et øyeblikk, `scene.js` er skjermen, `sound.js` er musikken og `lyder.js` effektene (`test/gallery.html?view=film&film=intro` spiller dem av, `?film=0` slår dem av i spillet) |
| `js/deeds5.js` | verden 5: titlene i den aller siste premieutdelingen |
| `js/roles.js`, `js/deeds.js`, `js/audio3.js` | verden 3: linja om hvem du er nå, titlene etter hva man gjorde for de andre, og musikken og de enkle lydene |
| `js/boot.js` | hjelp til eldre nettlesere |

Eneste kontakt utenfor siden er PeerJS sin åpne tjeneste, som kobler spillerne sammen, og STUN fra Google og Cloudflare. Selve spillet går direkte mellom enhetene. Navn, figur og det pågående spillet huskes bare i nettleseren.

## Ny utgave

Kjør `node test/utgave.mjs` før noe nytt legges ut. Den øker utgavenummeret i `js/net.js` og `index.html`, så ingen blir sittende med gamle filer. Har noen fortsatt en gammel side åpen, får de beskjed om å laste den på nytt. Er en fil i `js/` ny eller borte uten at utgaven skal økes, kjører man `node test/utgave.mjs samme`.

## Tester

```
node test/sim.test.mjs
node test/hazards.test.mjs
node test/market.test.mjs           # verden 3: hver regel, tilfeldige trykk, og folk som kommer og går
node test/w3-skjermer.test.mjs      # verden 3: linja om deg selv, titlene, og hopp over
node test/bots3.mjs sjekk           # rask kontroll av brettene i verden 3
node test/rettet.test.mjs           # ting som har vært galt i verden 2 og 3
for t in test/w3-*.test.mjs; do node $t; done      # hvert brett i verden 3 med egne roboter
node test/hotel.test.mjs            # verden 4: hver regel, pakkene til gjestene, og ny lasting
node test/hotel-art.test.mjs        # verden 4: at alt kan tegnes, for to og for ti
node test/tekst.test.mjs            # verden 4 og 5: ingen setning to ganger, ett hint per brett, og ingen ord i bildet
node test/bots4.mjs sjekk           # rask kontroll av brettene i verden 4
for t in test/w4-*.test.mjs; do node $t; done      # hvert brett i verden 4 med egne roboter
node test/sky.test.mjs              # verden 5: hver regel over skyene, og ny lasting
node test/bots5.mjs sjekk           # rask kontroll av brettene i verden 5. bots5.mjs 23 1,alene,2,10 4 spiller et brett
for t in test/w5-*.test.mjs; do node $t; done      # hvert brett i verden 5 med egne roboter
node test/sky-art.test.mjs          # verden 5: at alt over skyene kan tegnes, og at bildene ikke hoper seg opp
node test/speaker.test.mjs
node test/bots2.mjs 6 1,2,5 3      # roboter på brett 6 med 1, 2 og 5 spillere, tre frø hver
for t in test/w2-*.test.mjs; do node $t; done      # hvert brett i verden 2 med egne roboter: går det an, alene og sammen?
node test/film.test.mjs            # filmene: når de vises, hopp over, sen ankomst, ny lasting, og at alt kan tegnes
node test/flair.test.mjs           # pynten i spillet: rører ikke bildet fra verten, røper ingen feller, og tåler én til ti spillere
node test/film-sound.test.mjs      # lyden i filmene: noter, klokke, hopp over, og målt styrke mot spillets egne lyder (i Chromium)
SNACK_TEST_MODULES=<mappe med node_modules/peer> node test/net.test.cjs
SNACK_TEST_MODULES=<mappe med node_modules/peer> node test/e2e.cjs "fire spiller"
SNACK_TEST_MODULES=<mappe med node_modules/peer> node test/film-e2e.mjs "alle ser"
```

De tre siste trenger Playwright med Chromium og pakken `peer`. `test/gallery.html` viser alle figurer og skjermer. Med `?peer=` i adressen, som testene bruker, er filmene av. `&film=1` slår dem på.

## Filmene

Historien fortelles i ni små filmer på 15 til 26 sekunder (den siste varer i 40) og to glimt underveis, tegnet i koden, med spillernes egne figurer i alle rollene:

| film | når |
|---|---|
| `intro` | før det første brettet: snacksene skal sette stjerna på juletreet, men en grinete dør stikker av med den |
| `kjokkenet` | før det første brettet i verden 2: døra gjemmer seg på det onde kjøkkenet |
| `forklaringen` | etter det siste i verden 2: døra forteller hvorfor, og får en klem. Men stjerna har sluknet |
| `markedet` | før det første i verden 3: på døra som kjelke til Nattmarkedet, der stjerna kan tennes |
| `stjerna` | etter det siste i verden 3: stjerna lyser, og alle kommer hjem til jul |
| `hotellet` | før det første i verden 4: døra har aldri sett sola stå opp, så alle blir med opp på fjellet, og rett inn på Hotell Bare Hyggelig |
| `glimta` | et glimt uten ord, én gang, etter «Bak deg!»: hansken steller på hotellet om natta |
| `utsjekket` | etter det siste i verden 4: alle er ute, og hotellet står alene igjen. Men ikke lenge |
| `overskyene` | før det første i verden 5: klokka er ni, og sola har ikke stått opp. Hotellet trekker pusten og letter |
| `glimtb` | et glimt uten ord, én gang, etter det tredje brettet i verden 5: hvem er det som ligger der oppe og sover? |
| `morgen` | etter det aller siste brettet: sola står opp, døra får et svar, og lyset ruller hjem over alle verdenene (`hjemover.js`). Slutten på hele spillet |

- Verten har klokka, og alle ser det samme samtidig. Den som kommer sent eller laster på nytt, havner på riktig sted og er med på bildet.
- Bare verten kan hoppe over (knappen eller Escape), og da gjelder det alle. En film stopper aldri spillet: den tar slutt av seg selv.
- Knappene toner inn etter et sekund, og omstart og hjem i spillet venter et øyeblikk etter en film. Ellers treffer et dobbelttrykk på «Start spillet» rett på «Hopp over», og et på «Hopp over» rett på omstart.
- Premieutdelingen etter verden 1 sier «Godt jobbet!» og at døra fortsatt har stjerna. «God jul!» er spart til slutten av den siste filmen. Med `?film=0` er det som før.
- De vises bare når en verden begynner eller er rundet, aldri ved omstart, «Spill igjen» eller når et avbrutt spill fortsetter midt i en verden.
- Hvor de hører hjemme leses fra `world` i `LEVELS`. Uten brett i en verden blir filmene dens aldri vist, og uten verden 3 slutter `forklaringen` litt annerledes.
- Teksten skal kunne forstås alene, stå i minst 2,5 sekunder og være på høyst 44 tegn. `test/film.test.mjs` passer på det, og på at alt kan tegnes for én til ti.

## Lydene

Effektene er én liten fil, `sound/lyder.mp3`, som hentes i bakgrunnen og pakkes ut i åtte deler, så bildet ikke hakker på en treg telefon. Kommer den ikke, spiller `js/audio.js` enklere lyder laget i koden. Instrumentene er ekte opptak fra lydbanken Fluid (R3), og resten er håndlaget. Åpne `test/lyd.html` på telefonen for å høre alt, nytt og gammelt side om side. `lydprove/` er den samme siden med egne kopier av filene, så den kan deles alene. Kopier `js/audio*.js`, `js/sprites.js` og `sound/lyder.mp3` dit når lydene endres, og øk tallet i `importmap` der.

Lydene er med vilje myke: `soften` og `master` i `sound/verktoy.py` runder av anslagene og demper bass og sus, og målet for styrken står i hver oppskrift. Dødsfallene skal ligge bare litt over hoppene.

Hver lyd er en oppskrift i `sound/oppskrifter.py`. Endrer du en, kjører du `python3 sound/lag.py`, som lager fila på nytt og skriver kartet over den nederst i `js/audio2.js`. Da må de to legges ut sammen. Det trengs numpy, scipy, fluidsynth, ffmpeg og `FluidR3_GM.sf2`. `node test/audio.test.mjs` sjekker at alt henger sammen.

Hotellet har sin egen fil, `sound/hotell.mp3`, med oppskriftene i `sound/oppskrifter4.py`. Den lages med `BOK=hotell python3 sound/lag.py`, og kartet havner i `js/audio4.js`. De gamle lydene røres ikke. «Over skyene» likedan: `sound/himmel.mp3`, `sound/oppskrifter5.py`, `BOK=himmel` og `js/audio5.js`. Der ligger også én eller to toner av hvert instrument i musikken. Melodien er «Morgenstemning» (Grieg, 1875, i det fri), og den blir lengre for hvert brett.

Musikken i filmene er noter i `js/film/sound.js`. Den leser tidene ut av hver film, så den følger med når et bilde flyttes, og bare verten spiller den.

PeerJS ligger i `vendor/` med sin egen MIT-lisens. Lydbanken er også under MIT, se `sound/LISENS.txt`.
