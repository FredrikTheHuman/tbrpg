# Ytelse

Målt 23. desember 2026. Maskinen her har ikke skjermkort, så bildetid i ms er ikke målt på ekte maskinvare. Tegnekall,
trekanter og piksler er talt, og de er like på alle maskiner. Selve reguleringen er prøvd i tester med tenkte bildetider.

## Nivåer

| Nivå | Oppløsning, øvre grense | MSAA | Kopier | GTAO | Dybdeuskarphet | Kantutjevning | Kost |
|---|---|---|---|---|---|---|---|
| enklest | 0,65 Mpx | 2 | 3 | nei | nei | FXAA | 0,17 |
| lav | 1,1 Mpx | 2 | 3 | nei | nei | FXAA | 0,42 |
| middels | 2,1 Mpx | 4 | 4 | nei | ja | FXAA | 1 |
| høy | 4,2 Mpx | 4 | 6 | ja | ja | SMAA | 2,3 |
| ultra | 8,8 Mpx | 4 | 12 | ja | ja | SMAA | 5 |

«enklest» velges bare av «auto» (og med `?kvalitet=enklest`). Det er trinnet for en skole-PC med innebygd grafikk. Kost er
et anslag på tiden på skjermkortet i forhold til «middels». Kopier er hvor mange ganger bildet kan kopieres mellom glass
som dekker hverandre. Er det for få, deler de bakerste glassene kopi, og de fremste beholder sin.

Bildet får aldri flere piksler enn grensen, uansett skjerm:

| Skjerm (CSS-piksler, tetthet) | enklest | lav | middels | høy | ultra |
|---|---|---|---|---|---|
| 1366 × 768, 1× | 1075 × 605 | 1366 × 768 | 1366 × 768 | 1366 × 768 | 1366 × 768 |
| 1920 × 1080, 2× | 1075 × 605 | 1398 × 787 | 1920 × 1080 | 2733 × 1537 | 3840 × 2160 |
| 3840 × 2160, 1× | 1075 × 605 | 1398 × 787 | 1932 × 1087 | 2733 × 1537 | 3840 × 2160 |
| 390 × 844, 3× (mobil) | 390 × 844 | 504 × 1091 | 697 × 1507 | 985 × 2132 | 1170 × 2532 |

## Slik holder «auto» bildet flytende

`src/render/regulator.ts` måler tiden mellom bildene, og tiden på skjermkortet der nettleseren tillater det. Den går i en
fast stige av (nivå, oppløsning) fra «enklest» på 55 % til «høy» på 100 %.

- Starten gjettes ut fra navnet på skjermkortet. Innebygd grafikk og mobil starter på «lav».
- Er bildene for trege, går den ned til det trinnet som skal rekke det, i ett hopp. Oppløsningen ofres før nivået.
- Har det gått glatt en stund, prøves ett trinn opp. Går ikke det, blir det firedobbelt så lenge til neste forsøk. Bildet
  skifter derfor ikke fram og tilbake.
- Hjelper det ikke å gå ned, er det prosessoren eller en strømsparegrense som bestemmer. Da går den tilbake og godtar takten.
- `tests/regulator.test.ts` dekker dette (14 tester).

## Tegning bare når noe endrer seg

`src/render/scene/ro.ts` lager en sjekksum av det skjermkortet får: stillinger, farger, uniforms og versjoner av nett og
teksturer. Er den uendret, tegnes ikke bildet. Prøvd i vanlig løkke:

| Situasjon | Bilder tegnet |
|---|---|
| Glass med kobbersulfat står stille på benken, 8 s | 0 |
| Etter at glasset er flyttet og har kommet til ro, 8 s | 0 |

## Tegnekall, trekanter og piksler med dyr stråling

Vindu på 1920 × 1080. «Stille» er med ferdige skygger på benken. «Bevegelse» er når skyggene regnes på nytt samtidig.
«enklest» og «lav» ble målt med to
kopier. Nå har de tre, så glass bak glass koster én bildekopi til der. Stråler er antall piksler med strålesporing gjennom glass og væske, der en piksel med to glass teller to ganger.

| Oppsett | Nivå | Kall, stille | Kall, bevegelse | Trekanter, stille | Stråler |
|---|---|---|---|---|---|
| Startbenken (3 glass) | enklest | 39 | 39 | 192 000 | 38 600 |
| | lav | 49 | 61 | 207 000 | 65 000 |
| | middels | 49 | 49 | 207 000 | 122 400 |
| | høy | 55 | 55 | 207 000 | 122 400 |
| Elektrolyse av kobberklorid | enklest | 115 | 197 | 280 000 | 50 200 |
| | lav | 199 | 284 | 362 000 | 97 800 |
| | middels | 194 | 276 | 366 000 | 203 100 |
| | høy | 199 | 281 | 366 000 | 218 100 |
| Indikatorer, 8 rør og glass | enklest | 75 | 111 | 234 000 | 85 300 |
| | lav | 116 | 157 | 280 000 | 151 400 |
| | middels | 118 | 153 | 285 000 | 296 700 |
| | høy | 124 | 160 | 279 000 | 305 600 |
| Titrering | enklest | 67 | 91 | 233 000 | 91 500 |
| | lav | 121 | 134 | 300 000 | 113 400 |
| | middels | 131 | 147 | 314 000 | 149 400 |
| | høy | 135 | 155 | 320 000 | 121 500 |

- Det dyre er strålene, ikke tegnekallene. «enklest» følger opptil 5 brytninger og én stråle per piksel, «middels» 7 og inntil 3.
- Strålene dekker 6–15 % av bildet i vanlige utsnitt. Fyller ett glass hele bildet, blir det mange ganger mer, og da er det
  reguleringen av oppløsningen som redder bildetiden.
- Skyggene på benken (`BenkSkygge`) regnes i 8 deler, én per bilde, i 6 runder, og bare etter at noe er flyttet.
- Lyset gjennom glass (kaustikk) er 10 240 fotoner per runde, 12–96 runder etter nivå. Så står kartet stille.

## Minne

Tretten slags utstyr (begerglass med etikett, kolbe, rør, sylinder, brenner, måleinstrument, batteri, byrette, vekt …) er
tatt fram og ryddet bort 50 ganger, med nytt innhold hver gang:

| Runde | Geometrier | Teksturer | Programmer | Objekter |
|---|---|---|---|---|
| 1 | 105 | 85 | 38 | 218 |
| 5 | 108 | 89 | 41 | 220 |
| 50 | 108 | 89 | 41 | 220 |

Tallene står stille fra femte runde, så ingenting lekker.

## Skyggeleggere

Alt kompileres mens lasteskjermen står. `src/render/scene/oppvarming.ts` setter fram ett eksempel av hvert slag materiale (glass, væske,
flammer, bobler, skum, plast, alle utstyrsmodeller) og tegner det én gang i miniatyr. `Pipeline.varmOpp()` tar etterbehandlingen, også
det «auto» først slår på når den går opp et nivå. Eksemplene beholdes, for three sletter et program når det siste materialet som bruker
det, er borte.

Prøvd med `?varm` (tvinger full oppvarming også uten skjermkort): ti forsøk etter hverandre (elektrolyse, elefanttannkrem, daniell-celle,
destillasjon, magnesium, luminol, felling, alkalimetaller, titrering, strømkrets) og bytte mellom alle nivåer ga **ingen nye programmer**.
Antallet sto på 149 hele veien. Hovedutsnittet er klart før resten; strømutstyret varmes opp etterpå.

## Mistet WebGL-kontekst

Prøvd med `WEBGL_lose_context`: brukeren får meldingen «Skjermkortet mistet bildet. Det hentes fram igjen …», ingenting på
benken forsvinner, og bildet kommer tilbake når konteksten er tilbake.

## Nedlasting

| Fil | Før | Nå | Med gzip nå |
|---|---|---|---|
| utstyr.glb | 7,60 MB | 3,24 MB | 1,48 MB |
| utstyr-strom.glb (hentes ved behov) | 3,95 MB | 1,81 MB | 0,80 MB |

Pakket med meshopt av `tools/blender/utstyr_pakk.mjs`. `tools/blender/utstyr.py` kjører den selv når modellene bygges om.
