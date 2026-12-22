# Snack Park

Et lite samarbeidsspill i nettleseren for 2 til 10 spillere. Alle er hver sin japanske snacks, og fem brett må løses sammen. Hver spiller bruker sin egen telefon eller PC. Ingen kontoer og ingen installasjon.

## Slik spiller dere

1. Én åpner siden, skriver navnet sitt og trykker **Lag rom**. Er dere mange, bør det være en PC som står i strøm.
2. Trykk **Del lenken** og send den til de andre, eller si koden på fire bokstaver høyt.
3. De andre skriver navn og trykker **Bli med**. Verten trykker **Start spillet**.

Telefon: tommelen til venstre går, tommelen til høyre hopper. PC: A/D eller piltastene, mellomrom hopper.

Verten må ha spillet synlig på skjermen hele tiden. Går verten ut, tar spillet pause. Blir vertens side lastet på nytt, åpnes rommet igjen med samme kode, og verten trykker **Fortsett spillet**. Alle andre kan falle ut og komme tilbake med samme kode. Dødstallene er med hele veien.

Har noen lagt fra seg telefonen midt i et brett? Verten trykker på spøkelset oppe til venstre og så på navnet, og gir en pause. Den som kommer tilbake, trykker **Bli med**.

Føles det tregt? Sett dere nær ruteren, og bruk 5 GHz-nettet hvis dere har to å velge mellom.

**Får noen ikke kontakt?** Koble alle til samme wifi og slå av VPN. Hjelper ikke det, la en annen lage rommet. **Øv alene** virker uten de andre.

## Slik er det laget

Rene filer uten byggesteg, som kan ligge på GitHub Pages i en hvilken som helst mappe.

| Fil | Gjør |
| --- | --- |
| `js/sim.js`, `js/levels.js` | spillogikken og brettene, uten nettleser |
| `js/net.js` | rom og koder, WebRTC gjennom PeerJS |
| `js/host.js`, `js/guest.js`, `js/playback.js` | verten bestemmer alt, gjestene viser det jevnt |
| `js/input.js` | berøring og tastatur |
| `js/render.js`, `js/sprites.js`, `js/audio.js` | tegning og lyd |
| `js/main.js`, `js/ui.js` | skjermene |
| `js/boot.js` | hjelp til eldre nettlesere |

Eneste kontakt utenfor siden er PeerJS sin åpne tjeneste, som kobler spillerne sammen, og STUN fra Google og Cloudflare. Selve spillet går direkte mellom enhetene. Navn, figur og det pågående spillet huskes bare i nettleseren.

## Tester

```
node test/sim.test.mjs
SNACK_TEST_MODULES=<mappe med node_modules/peer> node test/net.test.cjs
SNACK_TEST_MODULES=<mappe med node_modules/peer> node test/e2e.cjs "fire spiller"
```

De to siste trenger Playwright med Chromium og pakken `peer`. `test/gallery.html` viser alle figurer og skjermer.

PeerJS ligger i `vendor/` med sin egen MIT-lisens.
