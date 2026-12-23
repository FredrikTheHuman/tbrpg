/**
 * MØNSTERFORSØK. To fullstendige forsøk som viser hvordan alle de andre skal skrives. Les også docs/SKRIVE-FORSOK.md.
 *
 * Mønstrene:
 *  1. Oppsettet er benken slik læreren har gjort den klar: alt står på plass, løsninger er merket, men ingen av elevens egne
 *     operasjoner er gjort. Det forsøket handler om, står i midten (x ≈ 0, z ≈ 0). Stativet står bak det, flasker til venstre og
 *     litt bak, avfall og det man er ferdig med, til høyre. Verktøy ligger foran. Oppsettet slutter med et kamera som viser alt.
 *  2. Id-ene er korte, norske og beskrivende ('kolbe', 'syre', 'avfall'). Alt som inneholder noe, har etikett. Etikettene er det
 *     som skrives på glasset, så de sier det en elev ville skrevet.
 *  3. Ett steg = én ting eleven gjør og ser. Teksten er i imperativ og har mengdene. «tips» er det læreren ville sagt over skulderen.
 *     «observer» er det man faktisk ser, i presens, uten forklaring. Forklaringen hører hjemme i bakgrunn og resultat.
 *  4. Hvert steg begynner med et kamera som viser det som skal skje, og gjør så det teksten sier, i samme rekkefølge.
 *     Der man må vente, er det «vent» til noe målbart, ikke et gjettet antall sekunder.
 *  5. «ferdig» er det enkleste tegnet på at brukeren selv har gjort steget. Det er usant før steget og sant etterpå, og det er
 *     romslig nok til at 49 mL også duger når det står 50. Steg som bare er å lese av, har ingen «ferdig».
 *  6. «forvent» er de faglige kravene, med ekte toleranser hentet fra «Sjekk» i docs/FORSOK.md. De skal kunne felle motoren.
 *  7. Resultatet regner ut svaret med tallene demoen faktisk gir.
 */
import type { Forsok } from '../types.ts';

const TITRERING: Forsok = {
  id: 'titrering-sterk-syre',
  tittel: 'Titrering av saltsyre med natriumhydroksid',
  niva: 'kjemi1', tema: 'Syrer og baser',
  ingress: 'Finn ut nøyaktig hvor sterk en saltsyre er, med en byrette, en indikator og stø hånd.',
  minutter: 60, vanskelighet: 2,
  hensikt: 'Bestemme konsentrasjonen i en saltsyre som er omtrent 0,1 mol/L, med en usikkerhet på under én prosent.',
  bakgrunn: [
    'Titrering er å måle hvor mye av et stoff som finnes i en prøve, ved å la det reagere fullstendig med et annet stoff som vi kjenner konsentrasjonen av. Her er det saltsyra som er ukjent. Natriumhydroksidløsningen i byretta er kjent, og kalles titreringsløsningen.',
    'Saltsyre er en sterk syre, så alle HCl-molekylene har gitt fra seg protonet sitt til vann. Natriumhydroksid er en sterk base og finnes bare som Na⁺- og OH⁻-ioner i løsningen. Når de blandes, reagerer oksoniumionene fra syra med hydroksidionene fra basen og danner vann. Ett ion reagerer med ett ion. Når det er tilsatt akkurat like mange mol OH⁻ som det var H₃O⁺ i kolben, er vi i ekvivalenspunktet.',
    'Ekvivalenspunktet kan vi ikke se direkte, for alle ionene er fargeløse. Derfor har vi i noen dråper bromtymolblått, en indikator som er gul under pH 6,0, blå over pH 7,6 og grønn imellom. Nær ekvivalenspunktet stiger pH fra omtrent 4 til 10 når det tilsettes bare 0,1 mL lut. Fargeomslaget kommer derfor på riktig sted, og én dråpe er nok til å vippe løsningen fra gult til blått.',
    'Usikkerheten i svaret bestemmes av hvor nøyaktig vi måler volum. En helpipette på 10 mL er nøyaktig til omtrent 0,02 mL, og byretta kan avleses på 0,05 mL nær. Til sammenlikning kan strekene på et begerglass bomme med fem prosent.',
  ],
  utstyr: [
    { type: 'stativ', navn: 'Stativ' },
    { type: 'byretteklemme', navn: 'Byretteklemme' },
    { type: 'byrette', navn: 'Byrette, 50 mL' },
    { type: 'trakt', navn: 'Liten trakt uten filterpapir' },
    { type: 'erlenmeyerkolbe', navn: 'Erlenmeyerkolbe, 250 mL' },
    { type: 'pipette', navn: 'Helpipette, 10 mL, med pipettefyller' },
    { type: 'begerglass', navn: 'Begerglass, 100 mL, til syre og lut', antall: 2 },
    { type: 'begerglass', navn: 'Begerglass, 250 mL, til avfall' },
    { type: 'reagensflaske', navn: 'Reagensflaske med løsning', antall: 2 },
    { type: 'sproyteflaske', navn: 'Sprøyteflaske med destillert vann' },
  ],
  kjemikalier: [
    { hva: { sub: 'HCl', M: 0.0985, mL: 60 }, navn: 'Saltsyre, HCl, ukjent konsentrasjon (ca. 0,1 mol/L)', mengde: '60 mL' },
    { hva: { sub: 'NaOH', M: 0.1, mL: 70 }, navn: 'Natriumhydroksidløsning, NaOH, 0,1000 mol/L', mengde: '70 mL' },
    { hva: { sub: 'bromtymolblatt', drops: 6 }, navn: 'Bromtymolblått (BTB), i dråpeflaske', mengde: '3 dråper per titrering' },
    { hva: { sub: 'H2O', mL: 60 }, navn: 'Destillert vann', mengde: '30 mL per titrering' },
  ],
  hms: {
    tekst: [
      'Bruk vernebriller hele tiden. Saltsyre og natriumhydroksid på 0,1 mol/L er så fortynnet at de ikke regnes som etsende for hud og øyne, men de svir i øynene. Får du sprut i øynene, skyller du straks med vann i minst 15 minutter. Søl på huden skyller du av.',
      'Trakta skal være under øyehøyde når du heller i luten. På en vanlig labbenk står den for høyt. Sett stativet på en krakk eller på gulvet mens du fyller byretta.',
      'Bruk alltid pipettefyller, aldri munnen. Hold helt øverst på pipetta når du setter den på, ellers kan glasset brekke og skjære deg.',
      'Bromtymolblått er løst i vann og litt sprit. Hold flaska unna åpen ild.',
    ],
    vernebriller: true,
    avfall: 'Alt kan helles i vasken med rikelig vann. Hell aldri rester tilbake i flaskene. Skyll byretta straks med vann, ellers setter luten seg fast i krana.',
  },
  oppsett: [
    { a: 'ta-fram', type: 'stativ', id: 'stativ', at: [-0.062, 0.006] },
    { a: 'ta-fram', type: 'byretteklemme', id: 'klemme' },
    { a: 'plasser', id: 'klemme', i: 'stativ' },
    { a: 'ta-fram', type: 'byrette', id: 'byrette', etikett: 'NaOH 0,1000 M' },
    { a: 'plasser', id: 'byrette', i: 'klemme' },
    { a: 'ta-fram', type: 'trakt', id: 'trakt', state: { filterpapir: false } },
    { a: 'plasser', id: 'trakt', i: 'byrette' },
    { a: 'ta-fram', type: 'begerglass', id: 'avfall', storrelse: '250', at: [0.26, -0.13], etikett: 'Avfall' },
    { a: 'plasser', id: 'avfall', i: 'byrette' },
    { a: 'ta-fram', type: 'reagensflaske', id: 'lutflaske', storrelse: '250', at: [-0.3, -0.13], etikett: 'NaOH 0,1000 M', innhold: [{ sub: 'NaOH', M: 0.1, mL: 220 }] },
    { a: 'ta-fram', type: 'reagensflaske', id: 'syreflaske', storrelse: '250', at: [-0.42, -0.13], etikett: 'HCl ca. 0,1 M', innhold: [{ sub: 'HCl', M: 0.0985, mL: 220 }] },
    { a: 'ta-fram', type: 'begerglass', id: 'lut', storrelse: '100', at: [-0.25, 0.03], etikett: 'NaOH' },
    { a: 'ta-fram', type: 'begerglass', id: 'syre', storrelse: '100', at: [-0.36, 0.05], etikett: 'HCl' },
    { a: 'ta-fram', type: 'erlenmeyerkolbe', id: 'kolbe', storrelse: '250', at: [0.17, 0.08] },
    { a: 'ta-fram', type: 'sproyteflaske', id: 'vann', at: [0.42, 0.04] },
    { a: 'ta-fram', type: 'pipette', id: 'pipette', storrelse: '10', at: [-0.12, 0.22] },
    { a: 'kamera', mot: ['stativ', 'byrette', 'syre', 'vann'], vinkel: [8, 12] },
  ],
  steg: [
    {
      tekst: 'Hell omtrent 70 mL natriumhydroksidløsning over i begerglasset som er merket NaOH. Skyll byretta med 8 mL av løsningen, og tapp skyllevæska ut i avfallsglasset.',
      tips: 'Skyll med løsningen som skal være i byretta, ikke med vann. Vanndråper på innsiden ville fortynnet luten. Hold byretta på skrå og drei den, så luten kommer over alt.',
      handlinger: [
        { a: 'kamera', mot: ['lutflaske', 'lut', 'avfall'], vinkel: [-6, 16] },
        { a: 'hell', fra: 'lutflaske', til: 'lut', mL: 70 },
        { a: 'kamera', mot: [-0.05, 0.75, 0], avstand: 0.75, vinkel: [-6, 6] },
        { a: 'hell', fra: 'lut', til: 'byrette', mL: 8 },
        { a: 'kamera', mot: ['byrette', 'avfall'], avstand: 1.35, vinkel: [6, 8] },
        { a: 'kran', id: 'byrette', apning: 0.6 },
        { a: 'vent', til: { t: 'volum', obj: 'byrette', op: '<', mL: 0.5 }, fart: 2 },
        { a: 'kran', id: 'byrette', apning: 0 },
      ],
      observer: 'Luten renner nedover innsiden av glasset i et jevnt lag. Henger det dråper igjen på veggen, er byretta fet og må vaskes.',
      ferdig: { t: 'volum', obj: 'avfall', op: '>', mL: 5 },
      forvent: [
        { hva: 'Skyllevæska er samlet i avfallsglasset', c: { t: 'og', av: [{ t: 'volum', obj: 'avfall', op: '>', mL: 7 }, { t: 'volum', obj: 'avfall', op: '<', mL: 8.1 }] } },
      ],
    },
    {
      tekst: 'Fyll byretta til litt over nullstreken. Ta bort trakta, og tapp forsiktig ut lut til væskeoverflaten står like under null.',
      tips: 'Løft trakta litt mens du heller, så lufta slipper ut. Er det en luftboble i tuppen, åpner du krana helt et øyeblikk, så følger den med ut. Løsner den midt i titreringen, måler du den som lut.',
      handlinger: [
        { a: 'kamera', mot: [-0.05, 0.75, 0], avstand: 0.75, vinkel: [-6, 6] },
        { a: 'hell', fra: 'lut', til: 'byrette', mL: 51 },
        { a: 'vent', til: { t: 'volum', obj: 'trakt', op: '<', mL: 0.05 } },
        { a: 'løsne', id: 'trakt', til: [0.3, 0.2] },
        { a: 'kamera', mot: [0, 0.76, 0], avstand: 0.34, vinkel: [8, 0] },
        { a: 'kran', id: 'byrette', apning: 0.2 },
        { a: 'vent', til: { t: 'volum', obj: 'byrette', op: '<', mL: 49.85 } },
        { a: 'kran', id: 'byrette', apning: 0 },
      ],
      observer: 'Overflaten i det smale røret er buet. Den laveste delen av buen, bunnen av menisken, er det du skal lese av.',
      ferdig: { t: 'og', av: [{ t: 'maler', obj: 'byrette', min: 0, max: 3 }, { t: 'tilstand', obj: 'byrette', felt: 'kran', verdi: 0 }] },
      forvent: [
        { hva: 'Byretta er fylt til like under null', c: { t: 'maler', obj: 'byrette', min: 0.05, max: 0.4 } },
        { hva: 'Luten er basisk med pH 13', c: { t: 'og', av: [{ t: 'pH', obj: 'byrette', op: '>', v: 12.8 }, { t: 'pH', obj: 'byrette', op: '<', v: 13.2 }] } },
      ],
    },
    {
      tekst: 'Les av startvolumet på 0,05 mL nær, og skriv det ned.',
      tips: 'Ha øynene i samme høyde som menisken. Ser du ovenfra, leser du av for lite.',
      handlinger: [
        { a: 'kamera', mot: [0, 0.76, 0], avstand: 0.26, vinkel: [8, 0] },
        { a: 'les-av', id: 'byrette', navn: 'Startvolum' },
      ],
      observer: 'Skalaen går nedover: 0 er øverst og 50 nederst. Startvolumet trenger ikke å være null, bare du vet hva det er.',
    },
    {
      tekst: 'Hell omtrent 60 mL saltsyre i begerglasset som er merket HCl. Skyll pipetta med litt av syra, og slipp skyllevæska ut i avfallsglasset. Pipettér så 20,00 mL syre over i erlenmeyerkolben, altså to ganger med 10 mL-pipetta.',
      tips: 'Sug opp litt over merket, tørk av spissen, og slipp ned til merket. Hold spissen mot glassveggen, og la pipetta renne ut av seg selv. Den siste dråpen skal bli igjen.',
      handlinger: [
        { a: 'kamera', mot: ['syreflaske', 'syre', 'kolbe'], vinkel: [0, 16] },
        { a: 'hell', fra: 'syreflaske', til: 'syre', mL: 60 },
        { a: 'pipetter', fra: 'syre', til: 'avfall', mL: 4 },
        { a: 'pipetter', fra: 'syre', til: 'kolbe', mL: 10 },
        { a: 'pipetter', fra: 'syre', til: 'kolbe', mL: 10 },
      ],
      observer: 'Saltsyra er klar og fargeløs og ser ut som vann.',
      ferdig: { t: 'volum', obj: 'kolbe', op: '>', mL: 19.5 },
      forvent: [
        { hva: 'Det er 1,97 mmol syre i kolben', c: { t: 'og', av: [{ t: 'mol', obj: 'kolbe', ref: 'aq:Cl-', op: '>', v: 1.965e-3 }, { t: 'mol', obj: 'kolbe', ref: 'aq:Cl-', op: '<', v: 1.975e-3 }] } },
        { hva: 'pH er omtrent 1,1', c: { t: 'og', av: [{ t: 'pH', obj: 'kolbe', op: '>', v: 0.9 }, { t: 'pH', obj: 'kolbe', op: '<', v: 1.2 }] } },
      ],
    },
    {
      tekst: 'Skyll ned innsiden av kolben med omtrent 30 mL destillert vann. Tilsett 3 dråper bromtymolblått, og sving kolben.',
      tips: 'Vannet endrer ikke stoffmengden syre, så det trenger ikke måles nøyaktig. Det gir bare nok væske til at fargen er lett å se.',
      handlinger: [
        { a: 'kamera', mot: ['kolbe', 'vann'], vinkel: [0, 14] },
        { a: 'hell', fra: 'vann', til: 'kolbe', mL: 30 },
        { a: 'kamera', mot: 'kolbe', avstand: 0.42, vinkel: [6, 14] },
        { a: 'tilsett', til: 'kolbe', hva: { sub: 'bromtymolblatt', drops: 3 } },
        { a: 'rist', id: 'kolbe', s: 3 },
      ],
      observer: 'Løsningen blir gul. Det er fargen bromtymolblått har i syre.',
      ferdig: { t: 'farge', obj: 'kolbe', hue: [40, 66], metningMin: 0.15 },
      forvent: [
        { hva: 'Løsningen er tydelig gul', c: { t: 'farge', obj: 'kolbe', hue: [45, 62], metningMin: 0.3, lyshetMin: 0.8 } },
        { hva: 'pH er omtrent 1,5 etter fortynningen', c: { t: 'og', av: [{ t: 'pH', obj: 'kolbe', op: '>', v: 1.35 }, { t: 'pH', obj: 'kolbe', op: '<', v: 1.55 }] } },
      ],
    },
    {
      tekst: 'Flytt avfallsglasset til side, og sett kolben under byretta.',
      tips: 'Legg et hvitt ark under kolben. Da er det lettere å se når fargen skifter.',
      handlinger: [
        { a: 'kamera', mot: ['avfall', 'kolbe'], avstand: 0.75, vinkel: [6, 14] },
        { a: 'løsne', id: 'avfall', til: [0.26, -0.13] },
        { a: 'plasser', id: 'kolbe', i: 'byrette' },
      ],
      observer: 'Tuppen av byretta når et lite stykke ned i halsen på kolben, så ingen dråper havner utenfor.',
      ferdig: { t: 'plassert', obj: 'kolbe', i: 'byrette' },
      forvent: [{ hva: 'Kolben står rett under byretta', c: { t: 'plassert', obj: 'kolbe', i: 'byrette', slot: 'under' } }],
    },
    {
      tekst: 'Åpne krana og tilsett omtrent 17 mL lut mens du svinger kolben hele tiden. Steng krana.',
      tips: 'Syra er omtrent 0,1 mol/L, så omslaget må komme rundt 20 mL. Derfor kan du trygt slippe ned 17 mL i ett. Styr krana med den ene hånda og sving kolben med den andre.',
      handlinger: [
        { a: 'kamera', mot: 'kolbe', avstand: 0.5, vinkel: [8, 14] },
        { a: 'kran', id: 'byrette', apning: 0.62 },
        { a: 'rist', id: 'kolbe', s: 12 },
        { a: 'vent', til: { t: 'volum', obj: 'byrette', op: '<', mL: 32.9 }, fart: 1 },
        { a: 'kran', id: 'byrette', apning: 0 },
      ],
      observer: 'Der luten treffer løsningen, blir den blå et øyeblikk, men fargen forsvinner når du svinger. Løsningen er fortsatt gul.',
      ferdig: { t: 'og', av: [{ t: 'volum', obj: 'kolbe', op: '>', mL: 64 }, { t: 'tilstand', obj: 'byrette', felt: 'kran', verdi: 0 }] },
      forvent: [
        { hva: 'Det er tilsatt omtrent 17 mL', c: { t: 'og', av: [{ t: 'volum', obj: 'kolbe', op: '>', mL: 66.5 }, { t: 'volum', obj: 'kolbe', op: '<', mL: 67.8 }] } },
        { hva: 'Løsningen er fortsatt sur, med pH mellom 2 og 3', c: { t: 'og', av: [{ t: 'pH', obj: 'kolbe', op: '>', v: 2.2 }, { t: 'pH', obj: 'kolbe', op: '<', v: 2.8 }] } },
        { hva: 'Løsningen er fortsatt gul', c: { t: 'farge', obj: 'kolbe', hue: [45, 62], metningMin: 0.2 } },
      ],
    },
    {
      tekst: 'Tilsett mer lut, dråpe for dråpe, og til slutt i halve dråper. Stopp så snart hele løsningen er grønn og holder seg grønn når du svinger.',
      tips: 'Når den blå fargen bruker lengre tid på å forsvinne, er du nær. En halv dråpe får du ved å la den henge på tuppen og skylle den ned med litt vann. Blir løsningen blå, er du likevel under én dråpe unna.',
      handlinger: [
        { a: 'kamera', mot: 'kolbe', avstand: 0.4, vinkel: [8, 14] },
        { a: 'titrer', byrette: 'byrette', til: { t: 'farge', obj: 'kolbe', hue: [95, 170], metningMin: 0.08 }, maks: 6 },
      ],
      observer: 'Den siste halve dråpen får hele løsningen til å skifte fra gult til grønt.',
      ferdig: { t: 'farge', obj: 'kolbe', hue: [95, 170], metningMin: 0.08 },
      forvent: [
        { hva: 'Løsningen har skiftet fra gul til grønn', c: { t: 'farge', obj: 'kolbe', hue: [95, 170], metningMin: 0.08 } },
        { hva: 'pH er mellom 6,0 og 7,6, der bromtymolblått er grønt', c: { t: 'og', av: [{ t: 'pH', obj: 'kolbe', op: '>', v: 6 }, { t: 'pH', obj: 'kolbe', op: '<', v: 7.6 }] } },
        { hva: 'Forbruket er 19,70 mL ± 0,10 mL', c: { t: 'og', av: [{ t: 'mol', obj: 'kolbe', ref: 'aq:Na+', op: '>', v: 1.96e-3 }, { t: 'mol', obj: 'kolbe', ref: 'aq:Na+', op: '<', v: 1.982e-3 }] } },
      ],
    },
    {
      tekst: 'Les av sluttvolumet. Forbruket er sluttvolumet minus startvolumet.',
      handlinger: [
        { a: 'kamera', mot: [0, 0.57, 0], avstand: 0.28, vinkel: [8, 0] },
        { a: 'les-av', id: 'byrette', navn: 'Sluttvolum' },
      ],
      observer: 'Menisken står nå like over 20-streken.',
      forvent: [{ hva: 'Byretta viser 19,70 mL mer enn ved start', c: { t: 'maler', obj: 'byrette', min: 19.75, max: 20.05 } }],
    },
    {
      tekst: 'Gjør en parallell: Tøm kolben, skyll den med destillert vann, og titrer 20,00 mL saltsyre på nytt med vann og bromtymolblått som før. Fortsett til to målinger er like innenfor 0,10 mL.',
      tips: 'Sluttvolumet du nettopp leste av, er startvolumet nå. De første 18 mL kan du tilsette raskt. Det er nok lut i byretta til én titrering til. Trenger du en tredje, må du fylle den opp og lese av på nytt.',
      handlinger: [
        { a: 'løsne', id: 'kolbe', til: [0.17, 0.08] },
        { a: 'kamera', mot: ['syre', 'kolbe', 'vann'], vinkel: [0, 15] },
        { a: 'tøm', id: 'kolbe' },
        { a: 'pipetter', fra: 'syre', til: 'kolbe', mL: 10 },
        { a: 'pipetter', fra: 'syre', til: 'kolbe', mL: 10 },
        { a: 'hell', fra: 'vann', til: 'kolbe', mL: 30 },
        { a: 'tilsett', til: 'kolbe', hva: { sub: 'bromtymolblatt', drops: 3 } },
        { a: 'plasser', id: 'kolbe', i: 'byrette' },
        { a: 'kamera', mot: 'kolbe', avstand: 0.5, vinkel: [8, 14] },
        { a: 'titrer', byrette: 'byrette', til: { t: 'farge', obj: 'kolbe', hue: [95, 170], metningMin: 0.08 } },
        { a: 'kamera', mot: [0, 0.38, 0], avstand: 0.3, vinkel: [8, 0] },
        { a: 'les-av', id: 'byrette', navn: 'Sluttvolum, parallell 2' },
      ],
      observer: 'Omslaget kommer etter det samme forbruket som sist.',
      ferdig: { t: 'og', av: [{ t: 'maler', obj: 'byrette', min: 38.5 }, { t: 'farge', obj: 'kolbe', hue: [95, 170], metningMin: 0.08 }] },
      forvent: [
        { hva: 'Forbruket er det samme innenfor 0,10 mL', c: { t: 'og', av: [{ t: 'mol', obj: 'kolbe', ref: 'aq:Na+', op: '>', v: 1.96e-3 }, { t: 'mol', obj: 'kolbe', ref: 'aq:Na+', op: '<', v: 1.982e-3 }] } },
        { hva: 'Løsningen har skiftet fra gul til grønn', c: { t: 'farge', obj: 'kolbe', hue: [95, 170], metningMin: 0.08 } },
      ],
    },
  ],
  resultat: [
    'Forbruket av natriumhydroksidløsning blir 19,70 mL i begge parallellene. Stoffmengden base som er brukt, er n(NaOH) = c · V = 0,1000 mol/L · 0,01970 L = 1,970 · 10⁻³ mol.',
    'Reaksjonen går i forholdet 1 : 1. Det var altså 1,970 · 10⁻³ mol HCl i de 20,00 mL vi pipetterte ut, og konsentrasjonen er c(HCl) = 1,970 · 10⁻³ mol / 0,02000 L = 0,0985 mol/L.',
    'En usikkerhet på 0,05 mL i forbruket gir 0,05/19,70 = 0,3 % usikkerhet i konsentrasjonen. Pipetteringen bidrar med omtrent 0,2 %. Vi kan derfor oppgi 0,0985 mol/L med tre gjeldende siffer.',
  ],
  ligninger: ['H₃O⁺(aq) + OH⁻(aq) → 2H₂O(l)', 'HCl(aq) + NaOH(aq) → NaCl(aq) + H₂O(l)'],
  sporsmal: [
    { q: 'Spiller det noen rolle for resultatet hvor mye vann du har i kolben?', a: 'Nei. Vannet fortynner syra, men stoffmengden syre er den samme, og det er den som avgjør hvor mye lut som trengs.' },
    { q: 'Hvorfor skal byretta skylles med lut, mens kolben godt kan være våt av vann?', a: 'Vann i byretta fortynner titreringsløsningen, så den ikke lenger er 0,1000 mol/L. Da blir forbruket for stort. I kolben betyr vann ingenting, for stoffmengden syre er allerede målt opp.' },
    { q: 'Fenolftalein slår om mellom pH 8,2 og 10. Kunne du brukt det i stedet?', a: 'Ja. pH stiger fra omtrent 4 til 10 i løpet av 0,1 mL, så begge indikatorene skifter farge innenfor to dråper fra ekvivalenspunktet. For en svak syre er stigningen mindre og ligger høyere, og da duger ikke bromtymolblått like godt.' },
    { q: 'Hva blir svaret hvis du tilsetter én dråpe (0,05 mL) for mye?', a: 'Forbruket blir 19,75 mL, og du regner ut 0,0988 mol/L. Det er 0,3 % for høyt.' },
  ],
  feilkilder: [
    'Natriumhydroksidløsning tar opp CO₂ fra lufta og blir litt svakere med tiden. Da blir forbruket for stort.',
    'En luftboble i tuppen av byretta som løsner under titreringen, blir regnet med i forbruket.',
    'Avlesning på skrå, og dråper som henger igjen inne i byretta eller på tuppen.',
    'Omslaget er passert, så løsningen er blå og ikke grønn.',
    'En grønn løsning som får stå, tar opp CO₂ fra lufta og blir gul igjen. Det er det første omslaget som teller, så ikke tilsett mer lut da.',
  ],
  relatert: ['eddiksyre-i-eddik', 'titrerkurve-svak-syre', 'noytralisasjon-koksalt'],
};

const KARBONDIOKSID: Forsok = {
  id: 'pavisning-karbondioksid',
  tittel: 'Påvisning av karbondioksid med kalkvann',
  niva: 'naturfag', tema: 'Gasser',
  ingress: 'Lag en usynlig gass av natron og eddik, og få den til å avsløre seg i kalkvann.',
  minutter: 30, vanskelighet: 1,
  hensikt: 'Framstille karbondioksid og påvise gassen på to måter: med kalkvann og med en brennende flis.',
  bakgrunn: [
    'Karbondioksid, CO₂, er en gass uten farge og nesten uten lukt. Vi puster den ut, den bobler i brus, og det er den som får bakst til å heve seg. Fordi den ikke er til å se, trenger vi en kjemisk prøve for å vite at den er der.',
    'Stoffer som inneholder karbonat eller hydrogenkarbonat, gir karbondioksid når de møter en syre. Natron er natriumhydrogenkarbonat, NaHCO₃, og marmor er kalsiumkarbonat, CaCO₃. Begge bruser i eddik, som er en fortynnet løsning av eddiksyre. Natron er et finkornet pulver som løses lett, og reagerer nesten med en gang. Marmorbiter løses langsomt, og gir en jevn strøm av små bobler.',
    'Kalkvann er en mettet løsning av kalsiumhydroksid, Ca(OH)₂. Når karbondioksid bobler gjennom, dannes det kalsiumkarbonat, som er kalk og nesten uløselig i vann. Ørsmå hvite korn blir svevende, og væska ser ut som melk. Av de vanlige gassene er det ellers bare svoveldioksid som gjør det samme, og den kjenner man på den stikkende lukta. Derfor regnes prøven som et sikkert tegn på karbondioksid.',
    'Hvis det kommer mye mer karbondioksid enn det som trengs, snur det. Vannet blir surt av all gassen, og kalken går i løsning igjen som kalsiumhydrogenkarbonat. Slik løser regnvann opp kalkfjell, og slik blir grotter til.',
  ],
  utstyr: [
    { type: 'erlenmeyerkolbe', navn: 'Erlenmeyerkolbe, 250 mL' },
    { type: 'gummipropp', navn: 'Gummipropp med glassrør og slange' },
    { type: 'reagensrorstativ', navn: 'Reagensrørstativ' },
    { type: 'reagensror', navn: 'Reagensrør', antall: 2 },
    { type: 'malesylinder', navn: 'Målesylinder, 50 mL' },
    { type: 'vekt', navn: 'Vekt' },
    { type: 'urglass', navn: 'Urglass', antall: 2 },
    { type: 'spatel', navn: 'Spatelskje' },
    { type: 'reagensflaske', navn: 'Reagensflaske med løsning', antall: 3 },
    { type: 'treflis', navn: 'Treflis' },
    { type: 'lighter', navn: 'Lighter' },
  ],
  kjemikalier: [
    { hva: { sub: 'NaHCO3', g: 2, form: 'pulver' }, navn: 'Natron, NaHCO₃', mengde: '2,0 g' },
    { hva: { sub: 'eddik', mL: 50 }, navn: 'Eddik, 7 %', mengde: '50 mL' },
    { hva: { sub: 'CaCO3', g: 5, form: 'biter' }, navn: 'Marmorbiter, CaCO₃', mengde: '5 g' },
    { hva: { sub: 'kalkvann', mL: 5 }, navn: 'Kalkvann, mettet Ca(OH)₂ (0,020 mol/L)', mengde: '5 mL' },
    { hva: { sub: 'Ca(OH)2', M: 0.005, mL: 5 }, navn: 'Fortynnet kalkvann (1 del kalkvann og 3 deler destillert vann)', mengde: '5 mL' },
  ],
  hms: {
    tekst: [
      'Bruk vernebriller. Kalkvann er sterkt basisk (pH 12,5). Det irriterer huden og kan gi alvorlig øyeskade. Får du sprut i øynene, skyller du straks med vann i minst 15 minutter og sier fra til læreren. Eddik på 7 % svir også i øynene.',
      'Natron og eddik gir mye gass på kort tid. Vent med proppen til det verste skummet har lagt seg, ellers kan gassen blåse kalkvann ut av røret. Ikke bøy deg over røret.',
      'Kolben må aldri tettes helt. Gassen skal ha en vei ut gjennom slangen, ellers bygger trykket seg opp og proppen spretter av. Pass på at slangen ikke er i klem.',
      'Hold løst hår og ermer unna flisa. Slukk den i eddiken i kolben når du er ferdig.',
    ],
    vernebriller: true,
    avfall: 'Væskene kan helles i vasken med mye vann. Skyll marmorbitene og bruk dem igjen, eller kast dem i restavfallet. Der kaster du også flisa når den er våt og kald.',
  },
  oppsett: [
    { a: 'ta-fram', type: 'erlenmeyerkolbe', id: 'kolbe', storrelse: '250', at: [0, 0] },
    { a: 'ta-fram', type: 'reagensrorstativ', id: 'rorstativ', at: [0.23, -0.02] },
    { a: 'ta-fram', type: 'reagensror', id: 'ror1', etikett: '1' },
    { a: 'plasser', id: 'ror1', i: 'rorstativ', slot: 'hull2' },
    { a: 'ta-fram', type: 'reagensror', id: 'ror2', etikett: '2' },
    { a: 'plasser', id: 'ror2', i: 'rorstativ', slot: 'hull4' },
    { a: 'ta-fram', type: 'gummipropp', id: 'propp', at: [0.09, 0.12] },
    { a: 'ta-fram', type: 'reagensflaske', id: 'kalkflaske', storrelse: '100', at: [0.42, -0.13], etikett: 'Kalkvann', innhold: [{ sub: 'kalkvann', mL: 80 }] },
    { a: 'ta-fram', type: 'reagensflaske', id: 'tynnflaske', storrelse: '100', at: [0.52, -0.13], etikett: 'Kalkvann 1 : 3', innhold: [{ sub: 'Ca(OH)2', M: 0.005, mL: 80 }] },
    { a: 'ta-fram', type: 'reagensflaske', id: 'eddikflaske', storrelse: '250', at: [-0.2, -0.15], etikett: 'Eddik 7 %', innhold: [{ sub: 'eddik', mL: 220 }] },
    { a: 'ta-fram', type: 'malesylinder', id: 'sylinder', storrelse: '50', at: [-0.13, -0.05] },
    { a: 'ta-fram', type: 'vekt', id: 'vekt', at: [-0.42, 0] },
    { a: 'ta-fram', type: 'urglass', id: 'natron', at: [-0.24, 0.1], etikett: 'Natron' },
    { a: 'ta-fram', type: 'urglass', id: 'marmor', at: [-0.13, 0.17], etikett: 'Marmor', innhold: [{ sub: 'CaCO3', g: 5, form: 'biter' }] },
    { a: 'ta-fram', type: 'spatel', id: 'spatel', at: [-0.42, 0.2] },
    { a: 'ta-fram', type: 'treflis', id: 'flis', at: [0.28, 0.2] },
    { a: 'ta-fram', type: 'lighter', id: 'lighter', at: [0.26, 0.26] },
    { a: 'kamera', mot: ['vekt', 'kolbe', 'rorstativ', 'tynnflaske'], vinkel: [4, 18] },
  ],
  steg: [
    {
      tekst: 'Hell omtrent 5 mL kalkvann i reagensrør 1 og 5 mL fortynnet kalkvann i reagensrør 2.',
      tips: '5 mL står omtrent tre centimeter høyt i reagensrøret. Sett korken på flaskene med en gang. Kalkvann blir uklart av å stå åpent, for det er karbondioksid i lufta også.',
      handlinger: [
        { a: 'kamera', mot: ['rorstativ', 'kalkflaske', 'tynnflaske'], vinkel: [0, 14] },
        { a: 'hell', fra: 'kalkflaske', til: 'ror1', mL: 5 },
        { a: 'hell', fra: 'tynnflaske', til: 'ror2', mL: 5 },
        { a: 'sett', id: 'kalkflaske', felt: 'kork', verdi: true },
        { a: 'sett', id: 'tynnflaske', felt: 'kork', verdi: true },
      ],
      observer: 'Begge løsningene er klare og fargeløse som vann.',
      ferdig: { t: 'og', av: [{ t: 'volum', obj: 'ror1', op: '>', mL: 3 }, { t: 'volum', obj: 'ror2', op: '>', mL: 3 }] },
      forvent: [
        { hva: 'Kalkvannet er sterkt basisk, pH omtrent 12,5', c: { t: 'og', av: [{ t: 'pH', obj: 'ror1', op: '>', v: 12.3 }, { t: 'pH', obj: 'ror1', op: '<', v: 12.7 }] } },
        { hva: 'Kalkvannet er fargeløst', c: { t: 'farge', obj: 'ror1', metningMax: 0.05, lyshetMin: 0.95 } },
        { hva: 'Det er ikke synlig kalk i rør 1', c: { t: 'mol', obj: 'ror1', ref: 's:CaCO3', op: '<', v: 2e-6 } },
      ],
    },
    {
      tekst: 'Mål opp 50 mL eddik i målesylinderen, og hell den i erlenmeyerkolben.',
      handlinger: [
        { a: 'kamera', mot: ['eddikflaske', 'sylinder', 'kolbe'], vinkel: [4, 14] },
        { a: 'hell', fra: 'eddikflaske', til: 'sylinder', mL: 50 },
        { a: 'hell', fra: 'sylinder', til: 'kolbe' },
      ],
      observer: 'Eddiken er klar og fargeløs. Du kjenner den på lukta.',
      ferdig: { t: 'volum', obj: 'kolbe', op: '>', mL: 40 },
      forvent: [{ hva: 'Eddik er sur, med pH mellom 2 og 3', c: { t: 'og', av: [{ t: 'pH', obj: 'kolbe', op: '>', v: 2 }, { t: 'pH', obj: 'kolbe', op: '<', v: 3 }] } }],
    },
    {
      tekst: 'Sett det tomme urglasset på vekta, og nullstill. Vei opp 2,0 g natron.',
      tips: 'Når du nullstiller med glasset på, viser vekta bare det du har i. Det kalles å tarere.',
      handlinger: [
        { a: 'kamera', mot: 'vekt', avstand: 0.6, vinkel: [6, 24] },
        { a: 'plasser', id: 'natron', i: 'vekt' },
        { a: 'vent', s: 1.5, fart: 1 },
        { a: 'nullstill', id: 'vekt' },
        { a: 'tilsett', til: 'natron', hva: { sub: 'NaHCO3', g: 2, form: 'pulver' }, metode: 'skje' },
        { a: 'vent', s: 1.5, fart: 1 },
        { a: 'les-av', id: 'vekt', navn: 'Masse natron' },
      ],
      observer: 'Natron er et fint, hvitt pulver uten lukt.',
      ferdig: { t: 'og', av: [{ t: 'fast', obj: 'natron', sub: 'NaHCO3', minG: 1 }, { t: 'plassert', obj: 'natron', i: 'vekt' }] },
      forvent: [{ hva: 'Vekta viser 2,00 g', c: { t: 'maler', obj: 'vekt', min: 1.98, max: 2.02 } }],
    },
    {
      tekst: 'Stikk slangen ned i kalkvannet i rør 1. Hell natronet i kolben, tell til tre, og sett i proppen. Hold den på plass med hånda. Vent til det nesten har sluttet å bruse.',
      tips: 'Den første gassen driver ut noe av lufta mens du teller. Venter du mye lenger, blir det lite gass igjen til kalkvannet. Kjenn på kolben etterpå.',
      handlinger: [
        { a: 'koble', fra: 'propp', til: 'ror1', med: 'slange' },
        { a: 'kamera', mot: ['natron', 'kolbe', 'rorstativ'], avstand: 0.95, vinkel: [2, 13] },
        { a: 'løsne', id: 'natron', til: [-0.12, 0.05] },
        { a: 'hell', fra: 'natron', til: 'kolbe' },
        { a: 'vent', s: 3, fart: 1 },
        { a: 'plasser', id: 'propp', i: 'kolbe' },
        { a: 'kamera', mot: ['kolbe', 'ror1'], avstand: 0.62, vinkel: [2, 11] },
        { a: 'vent', til: { t: 'fast', obj: 'ror1', sub: 'CaCO3', minG: 0.004 }, fart: 1, maks: 60 },
        { a: 'vent', til: { t: 'mol', obj: 'kolbe', ref: 's:NaHCO3', op: '<', v: 1e-5 }, maks: 120 },
        { a: 'vent', s: 20 }, // ellers skyver den siste gassen fra natronet kalken i rør 2 helt igjennom i neste steg
      ],
      observer: 'Det skummer kraftig i kolben. I reagensrøret bobler det, og kalkvannet blir melkehvitt på få sekunder. Kolben kjennes litt kaldere enn før.',
      ferdig: { t: 'fast', obj: 'ror1', sub: 'CaCO3', minG: 0.002 },
      forvent: [
        { hva: 'Kalkvannet i rør 1 er hvitt av kalsiumkarbonat', c: { t: 'fast', obj: 'ror1', sub: 'CaCO3', minG: 0.005 } },
        { hva: 'Det kom fellingsreaksjon i rør 1', c: { t: 'hendelse', id: 'felling:CaCO3', obj: 'ror1' } },
        { hva: 'Gassen over væska i kolben er for det meste karbondioksid', c: { t: 'kons', obj: 'kolbe', ref: 'g:CO2', op: '>', v: 0.5 } },
        { hva: 'Reaksjonen er endoterm: Kolben er minst 2 grader kaldere enn rommet', c: { t: 'temp', obj: 'kolbe', op: '<', C: 18 } },
      ],
    },
    {
      tekst: 'Ta ut proppen, og flytt slangen over i rør 2, det fortynnede kalkvannet. Slipp marmorbitene ned i eddiken som er igjen i kolben, og sett i proppen.',
      tips: 'Ta alltid ut proppen først, så ikke kalkvann suges opp i slangen. Tørk av enden av slangen før den skal i rør 2. Marmor reagerer langsommere enn natron, så her kommer gassen litt etter litt.',
      handlinger: [
        { a: 'kamera', mot: ['marmor', 'kolbe', 'rorstativ'], avstand: 0.95, vinkel: [2, 15] },
        { a: 'løsne', id: 'propp', til: [0.09, 0.12] },
        { a: 'koble-fra', fra: 'propp', til: 'ror1' },
        { a: 'koble', fra: 'propp', til: 'ror2', med: 'slange' },
        { a: 'hell', fra: 'marmor', til: 'kolbe' },
        { a: 'plasser', id: 'propp', i: 'kolbe' },
        { a: 'kamera', mot: ['ror1', 'ror2'], avstand: 0.4, vinkel: [0, 8] },
        { a: 'vent', til: { t: 'fast', obj: 'ror2', sub: 'CaCO3', minG: 0.0015 }, fart: 1, maks: 90 },
      ],
      observer: 'Små bobler stiger fra marmorbitene i en jevn strøm. Det fortynnede kalkvannet blir blakket, men ikke så hvitt som i rør 1.',
      ferdig: { t: 'fast', obj: 'ror2', sub: 'CaCO3', minG: 0.0008 },
      forvent: [
        { hva: 'Rør 2 er blakket av kalsiumkarbonat', c: { t: 'fast', obj: 'ror2', sub: 'CaCO3', minG: 0.0004 } },
        { hva: 'Det er fortsatt marmor igjen i kolben', c: { t: 'fast', obj: 'kolbe', sub: 'CaCO3', minG: 3 } },
      ],
    },
    {
      tekst: 'La gassen fortsette å boble gjennom rør 2 til det ikke skjer mer. Sammenlikn med rør 1.',
      tips: 'Det kan ta flere minutter. Kommer det få bobler, svinger du kolben forsiktig.',
      handlinger: [
        { a: 'kamera', mot: ['ror1', 'ror2'], avstand: 0.36, vinkel: [0, 8] },
        { a: 'vent', til: { t: 'mol', obj: 'ror2', ref: 's:CaCO3', op: '<', v: 1e-7 }, fart: 6, maks: 400 },
      ],
      observer: 'Væska i rør 2 blir klar igjen. Rør 1 er fortsatt hvitt.',
      ferdig: { t: 'mol', obj: 'ror2', ref: 's:CaCO3', op: '<', v: 1e-6 },
      forvent: [
        { hva: 'All kalken i rør 2 er løst', c: { t: 'mol', obj: 'ror2', ref: 's:CaCO3', op: '<', v: 1e-6 } },
        { hva: 'Løsningen i rør 2 er blitt svakt sur', c: { t: 'og', av: [{ t: 'pH', obj: 'ror2', op: '>', v: 5.5 }, { t: 'pH', obj: 'ror2', op: '<', v: 6.6 }] } },
        { hva: 'Minst halvparten av kalken i rør 1 er fortsatt felt', c: { t: 'fast', obj: 'ror1', sub: 'CaCO3', minG: 0.005 } },
      ],
    },
    {
      tekst: 'Ta ut proppen. Tenn treflisa, og stikk den brennende enden ned i åpningen på kolben.',
      tips: 'Karbondioksid er tyngre enn luft. Derfor blir gassen liggende i kolben selv om den er åpen.',
      handlinger: [
        { a: 'kamera', mot: ['kolbe', 'flis', 'lighter'], avstand: 0.85, vinkel: [6, 16] },
        { a: 'løsne', id: 'propp', til: [0.09, 0.12] },
        { a: 'tenn', id: 'lighter' },
        { a: 'test', verktoy: 'flis', i: 'lighter' },
        { a: 'slukk', id: 'lighter' },
        { a: 'kamera', mot: [0, 0.12, 0], avstand: 0.4, vinkel: [6, 10] },
        { a: 'test', verktoy: 'flis', i: 'kolbe', hvor: 'munning' },
      ],
      observer: 'Flammen slukner i det samme den kommer ned i kolben.',
      ferdig: { t: 'hendelse', id: 'test-karbondioksid', obj: 'kolbe' },
      forvent: [
        { hva: 'Flammen ble kvalt av karbondioksid', c: { t: 'hendelse', id: 'test-karbondioksid', obj: 'kolbe' } },
        { hva: 'Flisa er slukket', c: { t: 'tilstand', obj: 'flis', felt: 'tent', verdi: false } },
      ],
    },
  ],
  resultat: [
    'Gassen fra kolben gjorde kalkvannet melkehvitt og slukket flammen. Begge deler stemmer med karbondioksid. Det er kalkvannet som er det sikre beviset. En flamme slukner i nitrogen også.',
    'I rør 1 var det 5 mL kalkvann med 0,020 mol/L kalsiumioner, altså 0,10 mmol. Like mange mol karbondioksid er nok til å felle alt, og det er bare 2,5 mL gass. Derfor blir løsningen hvit nesten med en gang.',
    'To gram natron er 2,0 g / 84,0 g/mol = 0,0238 mol. Ett mol natron gir ett mol karbondioksid, så det dannes 0,0238 mol · 24,5 L/mol = 0,58 L gass ved 25 °C. Det er mer enn dobbelt så mye som kolben rommer, og nok til å drive ut det meste av lufta.',
    'Rør 2 ble klart igjen fordi det var så lite kalk der at overskuddet av karbondioksid klarte å løse alt. I rør 1 er det fire ganger så mye, og da blir omtrent halvparten liggende igjen uansett hvor lenge du bobler.',
  ],
  ligninger: [
    'HCO₃⁻(aq) + CH₃COOH(aq) → CH₃COO⁻(aq) + H₂O(l) + CO₂(g)',
    'CaCO₃(s) + 2CH₃COOH(aq) → Ca²⁺(aq) + 2CH₃COO⁻(aq) + H₂O(l) + CO₂(g)',
    'Ca²⁺(aq) + 2OH⁻(aq) + CO₂(g) → CaCO₃(s) + H₂O(l)',
    'CaCO₃(s) + CO₂(aq) + H₂O(l) → Ca²⁺(aq) + 2HCO₃⁻(aq)',
  ],
  sporsmal: [
    { q: 'Hvorfor ble det fortynnede kalkvannet klart igjen?', a: 'Overskuddet av karbondioksid gjorde vannet surt og løste kalken til kalsiumhydrogenkarbonat, som er lett løselig.' },
    { q: 'Hvor i naturen skjer det samme?', a: 'I kalkfjell. Regnvann med karbondioksid løser kalkstein og lager grotter. Når vannet drypper fra taket og gir fra seg karbondioksid igjen, felles kalken ut som dryppstein.' },
    { q: 'Hvorfor slukner flisa?', a: 'Ilden trenger oksygen. Karbondioksid er tyngre enn luft, blir liggende i kolben og har fortrengt oksygenet. Gassen brenner heller ikke selv.' },
    { q: 'Hvordan kan du vise at det er karbondioksid i lufta du puster ut?', a: 'Blås forsiktig gjennom et rent sugerør ned i kalkvann. Det blir blakket etter noen pust. Bruk vernebriller, og ta sugerøret ut av munnen før du puster inn. Kalkvann skal aldri i munnen.' },
  ],
  feilkilder: [
    'Kalkvann som har stått åpent, er allerede blakket av karbondioksid fra lufta.',
    'Kommer proppen for sent i, går det meste av gassen ut i rommet, og det bobler lite i kalkvannet.',
    'Skummer det så mye at eddik blir med gjennom slangen, nøytraliserer eddiken kalkvannet, og det blir ikke noe bunnfall.',
  ],
  relatert: ['pavisning-hydrogen', 'pavisning-oksygen', 'reaksjonsfart-kalkstein', 'havforsuring'],
};

export const MONSTER: Forsok[] = [TITRERING, KARBONDIOKSID];
