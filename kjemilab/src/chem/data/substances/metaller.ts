/** Metaller. Kilder og regler: se uorganisk.ts. */
import type { Substance } from '../../types.ts';

export const METALLER: Substance[] = [
  {
    id: 'Li', formula: 'Li', navn: 'litium', cas: '7439-93-2', fase: 's', klasse: ['metall'],
    trivial: [], synonymer: ['lithium'], tetthet: 0.534, smp: 180.5, kp: 1342, Hf: 0, Cp: 24.8, dHfus: 3, farge: '#c4c6c9', metallisk: true, former: ['biter'],
    brenner: { Tign: 179, flamme: 'karminrød' }, flammefarge: { hex: '#e0173f', navn: 'karminrød' }, ghs: ['GHS02', 'GHS05'], H: ['H260', 'H314'], signal: 'Fare',
    beskrivelse: 'Mykt, sølvhvitt alkalimetall som flyter på olje og er det letteste av alle metaller. Reagerer jevnt og bruser i vann uten å ta fyr av seg selv. Oppbevares under parafinolje.', paaHylla: true,
  },
  {
    id: 'Na', formula: 'Na', navn: 'natrium', cas: '7440-23-5', fase: 's', klasse: ['metall'],
    trivial: [], synonymer: ['sodium'], tetthet: 0.97, smp: 97.8, kp: 882.9, Hf: 0, Cp: 28.2, dHfus: 2.6, farge: '#cfd0d0', metallisk: true, former: ['biter'],
    brenner: { Tign: 120, flamme: 'gul' }, flammefarge: { hex: '#ffb020', navn: 'gul' }, ghs: ['GHS02', 'GHS05'], H: ['H260', 'H314'], signal: 'Fare',
    beskrivelse: 'Mykt metall som kan skjæres med kniv; snittflaten er blank, men anløper på sekunder i luft. Reagerer voldsomt med vann, smelter til en kule og suser over overflaten. Oppbevares under parafinolje.', paaHylla: true,
  },
  {
    id: 'K', formula: 'K', navn: 'kalium', cas: '7440-09-7', fase: 's', klasse: ['metall'],
    trivial: [], synonymer: ['potassium'], tetthet: 0.89, smp: 63.5, kp: 759, Hf: 0, Cp: 29.6, dHfus: 2.33, farge: '#c8c9cc', metallisk: true, former: ['biter'],
    brenner: { Tign: 69, flamme: 'lys fiolett' }, flammefarge: { hex: '#b98cff', navn: 'lys fiolett' }, ghs: ['GHS02', 'GHS05'], H: ['H260', 'H314'], signal: 'Fare',
    beskrivelse: 'Mykere og mer reaktivt enn natrium. Hydrogenet som dannes med vann, tar fyr av seg selv med lys fiolett flamme. Gammelt kalium kan ha eksplosivt superoksid på overflaten.', paaHylla: true,
  },
  {
    id: 'Rb', formula: 'Rb', navn: 'rubidium', cas: '7440-17-7', fase: 's', klasse: ['metall'],
    trivial: [], synonymer: ['rubidium'], tetthet: 1.53, smp: 39.3, kp: 688, Hf: 0, Cp: 31.1, dHfus: 2.19, farge: '#c9c9c6', metallisk: true, former: ['biter'],
    brenner: { Tign: 30, flamme: 'rødfiolett' }, flammefarge: { hex: '#c4477f', navn: 'rødfiolett' }, ghs: ['GHS02', 'GHS05'], H: ['H260', 'H314'], signal: 'Fare',
    beskrivelse: 'Svært reaktivt alkalimetall som tar fyr i luft og reagerer eksplosivt med vann. Skolen kan aldri ha det. Her i laben kan du prøve det trygt.', paaHylla: true,
  },
  {
    id: 'Cs', formula: 'Cs', navn: 'cesium', cas: '7440-46-2', fase: 's', klasse: ['metall'],
    trivial: [], synonymer: ['caesium', 'cesium'], tetthet: 1.873, smp: 28.5, kp: 671, Hf: 0, Cp: 32.2, dHfus: 2.09, farge: '#d8c48a', metallisk: true, former: ['biter'],
    brenner: { Tign: 25, flamme: 'blåfiolett' }, flammefarge: { hex: '#7f78ff', navn: 'blåfiolett' }, ghs: ['GHS02', 'GHS05'], H: ['H260', 'H314'], signal: 'Fare',
    beskrivelse: 'Gullskimrende alkalimetall som smelter i hånda (28 °C), tar fyr i luft og eksploderer med vann. Skolen kan aldri ha det. Her i laben kan du prøve det trygt.', paaHylla: true,
  },
  {
    // Den lavtsmeltende blandingen har 77 % kalium. Det svarer til ett natriumatom for hvert andre kaliumatom.
    id: 'NaK', formula: 'NaK2', navn: 'natrium-kalium-legering', cas: '11135-81-2', fase: 'l', klasse: ['metall'],
    trivial: ['NaK-legering'], synonymer: ['sodium-potassium alloy'], tetthet: 0.866, smp: -12.6, kp: 785, Hf: 0, Cp: 89, dHfus: 5, dHvap: 251, farge: '#d2d3d4', metallisk: true, former: [],
    ghs: ['GHS02', 'GHS05'], H: ['H260', 'H314'], signal: 'Fare',
    beskrivelse: 'Flytende legering av natrium og kalium. Den brukes til kjøling i noen atomreaktorer. Den tar fyr og eksploderer med det samme den treffer vann. Skolen kan aldri ha den. Her i laben kan du prøve den trygt.', paaHylla: true,
  },
  {
    id: 'Mg', formula: 'Mg', navn: 'magnesium', cas: '7439-95-4', fase: 's', klasse: ['metall'],
    trivial: ['magnesiumbånd'], synonymer: ['magnesium', 'magnesium ribbon'], tetthet: 1.74, smp: 650, kp: 1090, Hf: 0, Cp: 24.9, dHfus: 8.48,
    farge: '#c9cccd', pulverfarge: '#8f9294', metallisk: true, former: ['band', 'spon', 'pulver'], brenner: { Tign: 473, flamme: 'blendende hvit' },
    ghs: ['GHS02'], H: ['H228', 'H261', 'H252'], signal: 'Fare',
    beskrivelse: 'Lett, sølvgrått metall. Båndet er dekket av matt oksid og pusses før bruk. Brenner i luft med blendende hvitt lys, og løses raskt i syre med hydrogenutvikling.', paaHylla: true,
  },
  {
    id: 'Ca', formula: 'Ca', navn: 'kalsium', cas: '7440-70-2', fase: 's', klasse: ['metall'],
    trivial: [], synonymer: ['calcium'], tetthet: 1.54, smp: 842, kp: 1484, Hf: 0, Cp: 25.9, dHfus: 8.54, farge: '#bfbfb8', metallisk: true, former: ['granulat', 'biter'],
    brenner: { Tign: 790, flamme: 'teglrød' }, flammefarge: { hex: '#e8552a', navn: 'teglrød' }, ghs: ['GHS02'], H: ['H261'], signal: 'Fare',
    beskrivelse: 'Sølvgrått jordalkalimetall med grålig belegg av oksid og nitrid. Synker i vann og reagerer jevnt med kraftig gassutvikling, mens vannet blir hvitt av kalsiumhydroksid.', paaHylla: true,
  },
  {
    id: 'Sr', formula: 'Sr', navn: 'strontium', cas: '7440-24-6', fase: 's', klasse: ['metall'],
    trivial: [], synonymer: ['strontium'], tetthet: 2.64, smp: 777, kp: 1377, Hf: 0, Cp: 26.8, dHfus: 7.43, farge: '#c5bfa6', metallisk: true, former: ['biter'],
    flammefarge: { hex: '#e8182c', navn: 'høyrød' }, ghs: ['GHS02', 'GHS07'], H: ['H261', 'H315'], signal: 'Fare',
    beskrivelse: 'Mykt metall som gulner raskt i luft og reagerer livligere med vann enn kalsium. Oppbevares under olje.', paaHylla: true,
  },
  {
    id: 'Ba', formula: 'Ba', navn: 'barium', cas: '7440-39-3', fase: 's', klasse: ['metall'],
    trivial: [], synonymer: ['barium'], tetthet: 3.62, smp: 727, kp: 1845, Hf: 0, Cp: 28.1, dHfus: 7.12, dHvap: 140, farge: '#bdbcb4', metallisk: true, former: ['biter'],
    flammefarge: { hex: '#a6d83e', navn: 'gulgrønn' }, ghs: ['GHS02', 'GHS06'], H: ['H261', 'H301', 'H315'], signal: 'Fare',
    beskrivelse: 'Mykt metall som svartner i luft og reagerer raskt med vann. Løselige bariumforbindelser er giftige. Oppbevares under olje.', paaHylla: true,
  },
  {
    id: 'Al', formula: 'Al', navn: 'aluminium', cas: '7429-90-5', fase: 's', klasse: ['metall'],
    trivial: ['aluminiumsfolie', 'aluminiumspulver', 'alufolie', 'sølvpapir', 'brusboks', 'ølboks', 'colaboks', 'aluminiumsboks'], synonymer: ['aluminium foil', 'aluminum', 'stanniol', 'tinfoil'],
    tetthet: 2.7, smp: 660.3, kp: 2519, Hf: 0, Cp: 24.2, dHfus: 10.71, dHvap: 294,
    farge: '#d3d6d8', pulverfarge: '#a9acae', metallisk: true, former: ['strimmel', 'granulat', 'pulver', 'plate', 'trad'],
    flate: { folie: 460 }, // husholdningsfolie, 16 µm: 2/(2,70 g/cm³ · 0,0016 cm)
    brenner: { Tign: 760, flamme: 'blendende hvit' }, ghs: ['GHS02'], H: ['H228', 'H261'], signal: 'Fare',
    beskrivelse: 'Lett metall med et tett oksidlag som beskytter mot både luft og vann. Når laget er borte, reagerer det med både syre og lut. Fint pulver er brannfarlig og brukes i termitt.', paaHylla: true,
  },
  {
    id: 'Zn', formula: 'Zn', navn: 'sink', cas: '7440-66-6', fase: 's', klasse: ['metall'],
    trivial: ['sinkpulver', 'sinkstøv', 'sinkgranulat', 'sinkbit', 'sinkstrimmel', 'sinkplate'], synonymer: ['zinc'], tetthet: 7.134, smp: 419.5, kp: 907, Hf: 0, Cp: 25.4, dHfus: 7.07,
    farge: '#b4babf', pulverfarge: '#868d93', metallisk: true, former: ['granulat', 'strimmel', 'plate', 'pulver'], brenner: { Tign: 460, flamme: 'blågrønn' },
    ghs: ['GHS09'], H: ['H410'], signal: 'Advarsel',
    beskrivelse: 'Blågrått metall som løses i fortynnet syre med hydrogenutvikling. Vanlig anode i galvaniske elementer og beskyttelsesbelegg på stål. Sinkstøv er langt mer reaktivt enn granulat.', paaHylla: true,
  },
  {
    id: 'Fe', formula: 'Fe', navn: 'jern', cas: '7439-89-6', fase: 's', klasse: ['metall'],
    trivial: ['jernspiker', 'jernpulver', 'jernfilspon', 'stålull', 'binders', 'binders av stål', 'knappenål', 'stålspiker', 'spiker', 'skrue', 'ståltråd', 'stål', 'støpejern'], synonymer: ['iron', 'steel wool', 'spikre', 'skruer', 'mutter', 'jernrør', 'stekepanne', 'stiftemaskin'], tetthet: 7.87, smp: 1538, kp: 2861, Hf: 0, Cp: 25.1, dHfus: 13.81,
    farge: '#84878a', pulverfarge: '#4e5052', metallisk: true, former: ['spiker', 'pulver', 'spon', 'fiber', 'plate', 'trad'], brenner: { Tign: 316, flamme: 'oransje gnister' },
    ghs: [],
    beskrivelse: 'Grått, magnetisk metall som ruster i fuktig luft. Løses sakte i fortynnet syre til blekgrønne jern(II)-ioner, og fortrenger kobber fra kobbersulfat. Stålull brenner med gnister.', paaHylla: true,
  },
  {
    id: 'Cu', formula: 'Cu', navn: 'kobber', cas: '7440-50-8', fase: 's', klasse: ['metall'],
    trivial: ['kobbertråd', 'kobberspon', 'kobberrør', 'kobberspiker', 'kobberledning', 'kopper', 'kobberblikk', 'kobberplate'], synonymer: ['copper', 'strømledning', 'elektrisk ledning'], tetthet: 8.96, smp: 1084.6, kp: 2560, Hf: 0, Cp: 24.4, dHfus: 13.26,
    farge: '#c27a52', pulverfarge: '#8d4a30', metallisk: true, former: ['trad', 'strimmel', 'plate', 'spon', 'pulver', 'spiker'], flammefarge: { hex: '#35c57e', navn: 'grønn' },
    ghs: [],
    beskrivelse: 'Rødlig edelt metall som ikke løses i saltsyre, men i salpetersyre med brune nitrøse gasser. Anløper svart ved oppvarming fordi det dannes kobber(II)oksid.', paaHylla: true,
  },
  {
    id: 'Ag', formula: 'Ag', navn: 'sølv', cas: '7440-22-4', fase: 's', klasse: ['metall'],
    trivial: ['sølvring', 'sølvkjede', 'sølvsmykke'], synonymer: ['silver'], tetthet: 10.5, smp: 961.8, kp: 2162, Hf: 0, Cp: 25.4, dHfus: 11.3,
    farge: '#d9d9d4', pulverfarge: '#8c8b88', metallisk: true, former: ['trad', 'plate', 'pulver'], ghs: ['GHS09'], H: ['H410'], signal: 'Advarsel',
    beskrivelse: 'Edelmetallet med best elektrisk ledningsevne. Løses i salpetersyre, men ikke i saltsyre. Svartner av hydrogensulfid fordi det dannes sølvsulfid.', paaHylla: true,
  },
  // Legeringer. Overflaten er dekket av kromoksid eller holder på sinken, så de oppfører seg ikke som en blanding av pulverne
  {
    id: 'rustfritt_stal', formula: 'Fe73Cr18Ni9', navn: 'rustfritt stål (18/8)', cas: '12597-68-1', fase: 's', klasse: ['metall'],
    trivial: ['rustfritt stål', 'syrefast stål', 'rustfri skje', 'stålskje', 'rustfri spiker', 'kjøkkenstål', 'gaffel', 'kniv', 'bestikk', 'kasserolle'], synonymer: ['stainless steel', '18/8'], tetthet: 7.9, smp: 1420, Hf: 0, Cp: 2560,
    farge: '#b9bdc0', metallisk: true, former: ['plate', 'biter', 'trad'], ghs: [],
    beskrivelse: 'Blankt stål med 18 % krom og 8 % nikkel. Kromet danner en tett oksidhinne, så stålet ruster ikke og tåler eddik, sitronsaft og fortynnet salpetersyre.', paaHylla: true,
  },
  {
    id: 'messing', formula: 'Cu5Zn3', navn: 'messing (62 % kobber)', cas: '12597-71-6', fase: 's', klasse: ['metall'],
    trivial: ['messing', 'messingskrue', 'messingbit', 'messingspon', 'nøkkel', 'husnøkkel', 'dørnøkkel', 'nøkler', 'hengelås'], synonymer: ['brass'], tetthet: 8.44, smp: 905, Hf: 0, Cp: 195,
    farge: '#c9a544', pulverfarge: '#a98a3c', metallisk: true, former: ['plate', 'biter', 'spon', 'trad'], ghs: [],
    beskrivelse: 'Gul legering av kobber og sink. Tåler vann og fortynnet saltsyre, men løses i salpetersyre med brun gass. Løsningen brukes til å bestemme kobberinnholdet.', paaHylla: true,
  },
  // Norges Bank: 10- og 20-kronen er 81 % Cu, 10 % Zn og 9 % Ni, 1- og 5-kronen er 75 % Cu og 25 % Ni
  {
    id: 'nysolv', formula: 'Cu16Zn5Ni5', navn: 'nysølv (62 % kobber)', cas: '12742-90-4', fase: 's', klasse: ['metall'],
    trivial: ['nysølv', 'alpakka', 'nysølvskje'], synonymer: ['nickel silver', 'german silver'], tetthet: 8.7, smp: 1060, Hf: 0, Cp: 640,
    farge: '#c4c1b6', pulverfarge: '#8f8c84', metallisk: true, former: ['plate', 'biter', 'trad'], ghs: [],
    beskrivelse: 'Sølvhvit legering av kobber, sink og nikkel, uten sølv. Ikke magnetisk. Løses i salpetersyre til en blågrønn løsning.', paaHylla: true,
  },
  {
    id: 'mynt_gul', formula: 'Cu8ZnNi', navn: 'gul mynt (10- og 20-krone)', fase: 's', klasse: ['metall'],
    trivial: ['tikrone', '10-krone', 'tikroning', 'tjuekrone', '20-krone', 'mynt', 'gullmynt av nordisk gull'], synonymer: ['coin'], tetthet: 8.6, smp: 1000, Hf: 0, Cp: 245,
    farge: '#c9ab5c', pulverfarge: '#a08646', metallisk: true, former: ['plate'], ghs: [],
    beskrivelse: 'Mynt av 81 % kobber, 10 % sink og 9 % nikkel. Ikke magnetisk. Belegget løses av eddik og salt.', paaHylla: true,
  },
  {
    id: 'mynt_hvit', formula: 'Cu11Ni4', navn: 'hvit mynt (1- og 5-krone)', cas: '11114-42-4', fase: 's', klasse: ['metall'],
    trivial: ['kronestykke', '1-krone', 'krone', 'kronemynt', 'tiøring', '10-øring', 'femkrone', 'femkroning', '5-krone', 'kobbernikkel'], synonymer: ['cupronickel', 'cupronickel coin'], tetthet: 8.9, smp: 1200, Hf: 0, Cp: 370,
    farge: '#c3c1bc', pulverfarge: '#8e8c88', metallisk: true, former: ['plate'], ghs: [],
    beskrivelse: 'Mynt av 75 % kobber og 25 % nikkel. Kobberet slår ut nikkelets magnetisme, så en vanlig magnet tar den ikke.', paaHylla: true,
  },
  {
    id: 'Pb', formula: 'Pb', navn: 'bly', cas: '7439-92-1', fase: 's', klasse: ['metall'],
    trivial: ['blylodd', 'fiskelodd', 'blybit', 'blyhagl', 'blysøkke'], synonymer: ['lead', 'lead weight'], tetthet: 11.3, smp: 327.5, kp: 1749, Hf: 0, Cp: 26.4, dHfus: 4.77, dHvap: 179.5,
    farge: '#83888f', metallisk: true, former: ['granulat', 'strimmel', 'plate'], ghs: ['GHS08', 'GHS09'], H: ['H360', 'H362', 'H372', 'H410'], signal: 'Fare',
    beskrivelse: 'Tungt, mykt metall med matt, blågrå overflate. Løses i salpetersyre, men dekkes av tungtløselig salt i saltsyre og svovelsyre. Giftig: hoper seg opp i kroppen og skader nervesystemet, så metallet skal ikke tas på med bare hender.', paaHylla: true,
  },
  {
    id: 'Sn', formula: 'Sn', navn: 'tinn', cas: '7440-31-5', fase: 's', klasse: ['metall'],
    trivial: ['tinnskje'], synonymer: ['tin'], tetthet: 7.287, smp: 231.9, kp: 2602, Hf: 0, Cp: 25.8, dHfus: 7.15,
    farge: '#c9cbcb', metallisk: true, former: ['granulat', 'strimmel'], ghs: [],
    beskrivelse: 'Mykt, sølvhvitt metall med lavt smeltepunkt. Brukes i loddetinn og hermetikkbokser. Reagerer sakte med varm saltsyre til tinn(II)klorid.', paaHylla: true,
  },
  {
    id: 'Ni', formula: 'Ni', navn: 'nikkel', cas: '7440-02-0', fase: 's', klasse: ['metall'],
    trivial: [], synonymer: ['nickel'], tetthet: 8.9, smp: 1455, kp: 2913, Hf: 0, Cp: 26.1, dHfus: 17.48,
    farge: '#b9b7ae', pulverfarge: '#6b6a66', metallisk: true, former: ['strimmel', 'plate', 'pulver'],
    ghs: ['GHS07', 'GHS08'], H: ['H317', 'H351', 'H372', 'H412'], signal: 'Fare',
    beskrivelse: 'Hardt, magnetisk metall med svakt gyllen glans. Pulverisert nikkel er katalysator for hydrogenering. Nikkel er en vanlig årsak til kontaktallergi.', paaHylla: true,
  },
  {
    id: 'Co', formula: 'Co', navn: 'kobolt', cas: '7440-48-4', fase: 's', klasse: ['metall'],
    trivial: [], synonymer: ['cobalt'], tetthet: 8.86, smp: 1495, kp: 2927, Hf: 0, Cp: 24.8, dHfus: 16.2,
    farge: '#a3a6ab', metallisk: true, former: ['granulat', 'pulver'], ghs: ['GHS08'], H: ['H317', 'H334', 'H341', 'H350', 'H360', 'H413'], signal: 'Fare',
    beskrivelse: 'Hardt, magnetisk metall med blåaktig glans. Brukes i legeringer og batterier. Støvet er helsefarlig ved innånding.', paaHylla: true,
  },
  {
    id: 'Cr', formula: 'Cr', navn: 'krom', cas: '7440-47-3', fase: 's', klasse: ['metall'],
    trivial: [], synonymer: ['chromium'], tetthet: 7.15, smp: 1907, kp: 2671, Hf: 0, Cp: 23.4, dHfus: 21, farge: '#c1c6cb', metallisk: true, former: ['biter', 'pulver'],
    ghs: [],
    beskrivelse: 'Svært hardt, blankt metall som holdes blankt av et usynlig oksidlag. Løses i saltsyre til blå krom(II)-ioner som luft oksiderer til grønne krom(III)-ioner.', paaHylla: true,
  },
  {
    id: 'Mn', formula: 'Mn', navn: 'mangan', cas: '7439-96-5', fase: 's', klasse: ['metall'],
    trivial: [], synonymer: ['manganese'], tetthet: 7.3, smp: 1246, kp: 2061, Hf: 0, Cp: 26.3, dHfus: 12.91,
    farge: '#a8a6a2', metallisk: true, former: ['biter', 'pulver'], ghs: [],
    beskrivelse: 'Hardt og sprøtt gråhvitt metall som løses lett i fortynnet syre til nesten fargeløse mangan(II)-ioner. Brukes i stål.', paaHylla: true,
  },
  {
    id: 'Ti', formula: 'Ti', navn: 'titan', cas: '7440-32-6', fase: 's', klasse: ['metall'],
    trivial: [], synonymer: ['titanium'], tetthet: 4.506, smp: 1670, kp: 3287, Hf: 0, Cp: 25, dHfus: 14.15,
    farge: '#a9a7a4', metallisk: true, former: ['strimmel', 'plate', 'spon'], ghs: [],
    beskrivelse: 'Sterkt, lett metall som tåler saltvann og de fleste syrer fordi det er dekket av et tett oksidlag.', paaHylla: true,
  },
  {
    id: 'V', formula: 'V', navn: 'vanadium', cas: '7440-62-2', fase: 's', klasse: ['metall'],
    trivial: [], synonymer: ['vanadium'], tetthet: 6, smp: 1910, kp: 3407, Hf: 0, Cp: 24.9, dHfus: 21.5, farge: '#a8abb0', metallisk: true, former: ['biter'], ghs: [],
    beskrivelse: 'Stålgrått overgangsmetall som er kjent for å ha fire oksidasjonstall med hver sin farge i løsning: fiolett, grønn, blå og gul.', paaHylla: true,
  },
  {
    id: 'Bi', formula: 'Bi', navn: 'vismut', cas: '7440-69-9', fase: 's', klasse: ['metall'],
    trivial: [], synonymer: ['bismuth'], tetthet: 9.79, smp: 271.4, kp: 1564, Hf: 0, Cp: 25.5, dHfus: 11.11, dHvap: 151,
    farge: '#c7b5ae', pulverfarge: '#242122', metallisk: true, former: ['biter', 'krystaller', 'bunnfall'], ghs: [],
    beskrivelse: 'Sprøtt metall med rosa skjær. Krystaller får regnbuefarger av et tynt oksidlag. Et av de minst giftige tungmetallene.', paaHylla: true,
  },
  {
    id: 'Cd', formula: 'Cd', navn: 'kadmium', cas: '7440-43-9', fase: 's', klasse: ['metall'],
    trivial: [], synonymer: ['cadmium'], tetthet: 8.69, smp: 321.1, kp: 767, Hf: 0, Cp: 26, dHfus: 6.21, dHvap: 99.87,
    farge: '#bcc1c6', metallisk: true, former: ['strimmel'], ghs: ['GHS06', 'GHS08', 'GHS09'], H: ['H330', 'H341', 'H350', 'H361', 'H372', 'H410'], signal: 'Fare',
    beskrivelse: 'Mykt, blåhvitt metall som likner sink. Svært giftig og kreftframkallende, og derfor uegnet i skolen.', paaHylla: true,
  },
  {
    id: 'Au', formula: 'Au', navn: 'gull', cas: '7440-57-5', fase: 's', klasse: ['metall'],
    trivial: ['gullring', 'giftering', 'gullkjede', 'gullsmykke', 'bladgull'], synonymer: ['gold'], tetthet: 19.3, smp: 1064.2, kp: 2836, Hf: 0, Cp: 25.4, dHfus: 12.55, dHvap: 324,
    farge: '#dcaa3c', metallisk: true, former: ['trad', 'plate'], ghs: [],
    flate: { folie: 10000 }, // bladgull, 0,1 µm: 2/(19,3 g/cm³ · 0,00001 cm)
    beskrivelse: 'Det edleste av bruksmetallene. Angripes ikke av luft eller enkeltsyrer, bare av kongevann og av cyanidløsning med oksygen.', paaHylla: true,
  },
  {
    id: 'Pt', formula: 'Pt', navn: 'platina', cas: '7440-06-4', fase: 's', klasse: ['metall'],
    trivial: ['platinatråd', 'platinaelektrode'], synonymer: ['platinum'], tetthet: 21.5, smp: 1768.2, kp: 3825, Hf: 0, Cp: 25.9, dHfus: 22.18,
    farge: '#cfcfca', metallisk: true, former: ['trad', 'plate'], ghs: [],
    beskrivelse: 'Edelt metall som brukes som inert elektrode, i flammetestnåler og som katalysator.', paaHylla: true,
  },
  {
    id: 'Hg', formula: 'Hg', navn: 'kvikksølv', cas: '7439-97-6', fase: 'l', klasse: ['metall'],
    trivial: [], synonymer: ['mercury', 'quicksilver'], tetthet: 13.534, smp: -38.8, kp: 356.6, Hf: 0, Cp: 28, dHfus: 2.29, dHvap: 59.1,
    farge: '#c9cacb', pulverfarge: '#5b5c5e', flate: { bunnfall: 9e3 }, metallisk: true, former: [], ghs: ['GHS06', 'GHS08', 'GHS09'], H: ['H330', 'H360', 'H372', 'H410'], signal: 'Fare',
    beskrivelse: 'Det eneste metallet som er flytende ved romtemperatur. Dampen er svært giftig, og kvikksølv er forbudt i norske produkter og skal ikke brukes i skolen.', paaHylla: true,
  },
];
