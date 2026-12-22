# Snack Park

Et lite samarbeidsspill i nettleseren for 2 til 10 spillere. Alle er hver sin japanske snacks, og brettene må løses sammen: fem koselige, og fem i det onde kjøkkenet for dem som liker å dø. Hver spiller bruker sin egen telefon eller PC. Ingen kontoer og ingen installasjon.

## Slik spiller dere

1. Én åpner siden, skriver navnet sitt og trykker **Lag rom**. Er dere mange, bør det være en PC som står i strøm.
2. Trykk **Del lenken** og send den til de andre, eller si koden på fire bokstaver høyt.
3. De andre skriver navn og trykker **Bli med**. Verten trykker **Start spillet**.

Telefon: tommelen til venstre går, tommelen til høyre hopper. PC: A/D eller piltastene, mellomrom hopper.

Verten må ha spillet synlig på skjermen hele tiden. Går verten ut, tar spillet pause. Blir vertens side lastet på nytt, åpnes rommet igjen med samme kode, og verten trykker **Fortsett spillet**. Alle andre kan falle ut og komme tilbake med samme kode. Dødstallene er med hele veien.

Har noen lagt fra seg telefonen midt i et brett? Verten trykker på spøkelset oppe til venstre og så på navnet, og gir en pause. Den som kommer tilbake, trykker **Bli med**.

Føles det tregt? Sett dere nær ruteren, og bruk 5 GHz-nettet hvis dere har to å velge mellom.

**Det onde kjøkkenet** (verden 2) er veldig vanskelig, og det er meningen. Verten velger brett i rommet, eller går rett videre dit etter premieutdelingen i verden 1. Blir det for mye, trykker verten på **Hopp over brettet**. Den ligger bak knappen for å starte på nytt, og dukker opp av seg selv etter åtte minutter på et brett eller seksti dødsfall uten framgang.

**Får noen ikke kontakt?** Koble alle til samme wifi og slå av VPN. Hjelper ikke det, la en annen lage rommet. **Øv alene** virker uten de andre.

## Slik er det laget

Rene filer uten byggesteg, som kan ligge på GitHub Pages i en hvilken som helst mappe.

| Fil | Gjør |
| --- | --- |
| `js/sim.js`, `js/levels.js` | spillogikken og brettene, uten nettleser |
| `js/hazards.js`, `js/world2.js`, `js/w2/` | verden 2: fellene, og ett brett per fil. `kit.js` har byggeklossene |
| `js/net.js` | rom og koder, WebRTC gjennom PeerJS |
| `js/host.js`, `js/guest.js`, `js/playback.js` | verten bestemmer alt, gjestene viser det jevnt |
| `js/input.js` | berøring og tastatur |
| `js/render.js`, `js/sprites.js`, `js/audio.js` | tegning og lyd |
| `js/kitchen.js`, `js/render2.js`, `js/audio2.js` | kjøkkenet, fellene, dødsfallene og lydene i verden 2 (`test/gallery.html?view=feller` og `?view=dod` viser alt) |
| `js/main.js`, `js/ui.js` | skjermene |
| `js/speaker.js`, `js/causes.js` | verden 2: hva høyttaleren sier når noen dør, og titlene etter hva man døde av |
| `js/boot.js` | hjelp til eldre nettlesere |

Eneste kontakt utenfor siden er PeerJS sin åpne tjeneste, som kobler spillerne sammen, og STUN fra Google og Cloudflare. Selve spillet går direkte mellom enhetene. Navn, figur og det pågående spillet huskes bare i nettleseren.

## Ny utgave

Kjør `node test/utgave.mjs` før noe nytt legges ut. Den øker utgavenummeret i `js/net.js` og `index.html`, så ingen blir sittende med gamle filer. Har noen fortsatt en gammel side åpen, får de beskjed om å laste den på nytt. Er en fil i `js/` ny eller borte uten at utgaven skal økes, kjører man `node test/utgave.mjs samme`.

## Tester

```
node test/sim.test.mjs
node test/hazards.test.mjs
node test/speaker.test.mjs
node test/bots2.mjs 6 1,2,5 3      # roboter på brett 6 med 1, 2 og 5 spillere, tre frø hver
for t in test/w2-*.test.mjs; do node $t; done      # hvert brett i verden 2 med egne roboter: går det an, alene og sammen?
SNACK_TEST_MODULES=<mappe med node_modules/peer> node test/net.test.cjs
SNACK_TEST_MODULES=<mappe med node_modules/peer> node test/e2e.cjs "fire spiller"
```

De to siste trenger Playwright med Chromium og pakken `peer`. `test/gallery.html` viser alle figurer og skjermer.

## Lydene

Effektene er én liten fil, `sound/lyder.mp3`, som hentes i bakgrunnen og pakkes ut i åtte deler, så bildet ikke hakker på en treg telefon. Kommer den ikke, spiller `js/audio.js` enklere lyder laget i koden. Instrumentene er ekte opptak fra lydbanken Fluid (R3), og resten er håndlaget. Åpne `test/lyd.html` på telefonen for å høre alt, nytt og gammelt side om side.

Hver lyd er en oppskrift i `sound/oppskrifter.py`. Endrer du en, kjører du `python3 sound/lag.py`, som lager fila på nytt og skriver kartet over den nederst i `js/audio2.js`. Da må de to legges ut sammen. Det trengs numpy, scipy, fluidsynth, ffmpeg og `FluidR3_GM.sf2`. `node test/audio.test.mjs` sjekker at alt henger sammen.

PeerJS ligger i `vendor/` med sin egen MIT-lisens. Lydbanken er også under MIT, se `sound/LISENS.txt`.
