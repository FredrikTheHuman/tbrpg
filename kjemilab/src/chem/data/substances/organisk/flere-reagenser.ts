/**
 * Flere ferdige reagenser, løsninger og blandinger fra skolelaben. Oppskriftene er de vanlige i laboratoriehåndbøker (CRC, Vogel, CLEAPSS Recipe Book),
 * der noe er byttet ut eller utelatt står det i beskrivelsen eller i en kommentar. Faresetningene følger av blandingen etter CLP.
 */
import type { Substance } from '../../../types.ts';
import { fast, vaeske } from './vare.ts';

const REAGENS = ['husholdning'] as Substance['klasse'], LEGERING = { formula: '', fase: 's', Hf: 0, klasse: ['metall'], metallisk: true, ghs: [], paaHylla: true } satisfies Partial<Substance>;

// prettier-ignore
export const FLERE_REAGENSER: Substance[] = [
  // ---------------- påvisning
  vaeske({
    id: 'schiffs', navn: 'Schiffs reagens', trivial: ['Schiff', 'fuksin-svovelsyrling'], synonymer: ['Schiff\'s reagent', 'Schiff reagent'], klasse: REAGENS, farge: '#ffffff', tetthet: 1.02,
    // Fuksin og svoveldioksid danner den fargeløse leukoformen i likevekt. Damper svoveldioksidet bort, blir løsningen rosa igjen, slik den gjør i en gammel flaske.
    deler: [{ sub: 'fuksin_pulver', g: 1 }, { sub: 'Na2S2O5', g: 10 }, { sub: 'HCl', g: 3.6 }],
    ghs: ['GHS08'], H: ['H350'], signal: 'Fare',
    beskrivelse: 'Fargeløs løsning av fuksin og svoveldioksid. Blir rødfiolett med aldehyder, men ikke med ketoner. Skal ikke varmes.',
  }),
  vaeske({
    id: 'lucas', navn: 'Lucas\' reagens', trivial: ['Lucas-reagens', 'Lucas reagens'], synonymer: ['Lucas reagent', 'Lucas\' reagent'], klasse: REAGENS, farge: '#ffffff', tetthet: 1.65,
    deler: [{ sub: 'ZnCl2', g: 931 }, { sub: 'HCl', g: 266 }],
    ghs: ['GHS05', 'GHS07', 'GHS09'], H: ['H290', 'H302', 'H314', 'H335', 'H410'], signal: 'Fare',
    beskrivelse: 'Sinkklorid i konsentrert saltsyre. Tertiære alkoholer blir grumsete med en gang, sekundære etter noen minutter og primære ikke uten varme.',
  }),
  vaeske({
    id: 'barfoed', navn: 'Barfoeds reagens', trivial: ['Barfoed', 'Barfoeds løsning'], synonymer: ['Barfoed\'s reagent', 'Barfoed reagent'], klasse: REAGENS, farge: '#3a93b8', tetthet: 1.04,
    deler: [{ sub: 'Cu(CH3COO)2_H2O', g: 66 }, { sub: 'etansyre', g: 10 }],
    ghs: ['GHS07', 'GHS09'], H: ['H319', 'H411'], signal: 'Advarsel',
    beskrivelse: 'Blå, svakt sur løsning av kobber(II)acetat. Gir rødt bunnfall med monosakkarider etter et par minutters koking, men ikke med laktose og maltose.',
  }),
  vaeske({
    id: 'seliwanoff', navn: 'Seliwanoffs reagens', trivial: ['Seliwanoff', 'Seliwanows reagens'], synonymer: ['Seliwanoff\'s reagent', 'Selivanov\'s reagent'], klasse: REAGENS, farge: '#ffffff', tetthet: 1.055,
    deler: [{ sub: 'resorcinol', g: 1 }, { sub: 'HCl', g: 120 }],
    ghs: ['GHS05', 'GHS07'], H: ['H290', 'H315', 'H319', 'H335'], signal: 'Advarsel',
    beskrivelse: 'Resorcinol i saltsyre. Blir kirsebærrød med fruktose og sukrose når den varmes, men ikke med glukose.',
  }),
  vaeske({
    id: 'molisch', navn: 'Molischs reagens', trivial: ['Molisch', 'naftolløsning'], synonymer: ['Molisch\'s reagent', 'Molisch reagent'], klasse: REAGENS, farge: '#fbf4ea', tetthet: 0.83,
    deler: [{ sub: '1-naftol', g: 50 }, { sub: 'etanol', g: 720 }],
    ghs: ['GHS02', 'GHS05', 'GHS07'], H: ['H225', 'H302', 'H317', 'H318'], signal: 'Fare',
    beskrivelse: '1-naftol løst i etanol. Påviser karbohydrater: et par dråper i prøven og så konsentrert svovelsyre under gir en fiolett ring.',
  }),
  vaeske({
    id: 'ferroinlosning', navn: 'ferroinløsning (0,025 mol/L)', trivial: ['ferroin', 'ferroinløsning'], synonymer: ['ferroin indicator', 'ferroin'], klasse: ['indikator'], farge: '#b3190c', tetthet: 1.005,
    deler: [{ sub: 'fenantrolin', g: 14.87 }, { sub: 'FeSO4_7H2O', g: 6.95 }, { sub: 'H2SO4', g: 0.02 }],
    ghs: [], H: ['H412'],
    beskrivelse: 'Dyprød løsning av jern(II) og fenantrolin. Redoksindikator: blir blekblå når jernet oksideres, som i Belousov–Zjabotinskij-reaksjonen.',
  }),
  vaeske({
    id: 'hydrogenkarbonatindikator', navn: 'hydrogenkarbonatindikator', trivial: ['bikarbonatindikator', 'CO2-indikator', 'karbondioksidindikator'], synonymer: ['hydrogencarbonate indicator', 'bicarbonate indicator'], klasse: ['indikator'], farge: '#d2502c', tetthet: 1,
    // Standardoppskriften er ti ganger fortynnet stamløsning: 0,2 g tymolblått, 0,1 g kresolrødt og 0,84 g natriumhydrogenkarbonat per liter
    deler: [{ sub: 'tymolblatt_pulver', g: 0.02 }, { sub: 'kresolrodt_pulver', g: 0.01 }, { sub: 'NaHCO3', g: 0.084 }, { sub: 'NaOH', g: 0.003 }, { sub: 'KCl', g: 0.75 }],
    ghs: [],
    beskrivelse: 'Rød i vanlig luft, gul når det blir mer karbondioksid og fiolett når det blir mindre. Viser om vannplanter tar opp eller gir fra seg karbondioksid.',
  }),
  vaeske({
    id: 'dragendorff', navn: 'Dragendorffs reagens', trivial: ['Dragendorff'], synonymer: ['Dragendorff\'s reagent', 'Dragendorff reagent'], klasse: REAGENS, farge: '#e0701a', tetthet: 1.09,
    deler: [{ sub: 'Bi(NO3)3_5H2O', g: 8 }, { sub: 'KI', g: 80 }, { sub: 'etansyre', g: 100 }],
    ghs: ['GHS05', 'GHS08'], H: ['H314', 'H372'], signal: 'Fare',
    beskrivelse: 'Oransje løsning av tetrajodovismutat. Gir oransje bunnfall med alkaloider i prøver fra planter.',
  }),
  vaeske({
    id: 'jod-stivelse', navn: 'jod–stivelse-løsning', trivial: ['jod-stivelse', 'jodstivelse', 'jodstivelseløsning', 'stivelse-jod'], synonymer: ['starch-iodine', 'starch iodine complex'], klasse: ['indikator'], farge: '#141a3c', tetthet: 1.002,
    deler: [{ sub: 'stivelse', g: 4 }, { sub: 'I2', g: 0.12 }, { sub: 'KI', g: 0.3 }],
    ghs: [], beskrivelse: 'Blåsvart løsning av jod og stivelse. Blir fargeløs når jodet reduseres, for eksempel av vitamin C, og når den varmes.',
  }),
  // ---------------- oksiderende blandinger
  vaeske({
    id: 'sur-dikromat', navn: 'svovelsur kaliumdikromatløsning', trivial: ['surgjort dikromat', 'sur dikromatløsning', 'surgjort kaliumdikromat', 'sur kaliumdikromatløsning', 'dikromatløsning'], synonymer: ['acidified potassium dichromate', 'acidified dichromate'], klasse: REAGENS, farge: '#e8641a', tetthet: 1.09,
    deler: [{ sub: 'K2Cr2O7', g: 29.4 }, { sub: 'H2SO4', g: 147 }],
    ghs: ['GHS05', 'GHS08', 'GHS09'], H: ['H290', 'H314', 'H317', 'H334', 'H340', 'H350', 'H360', 'H411'], signal: 'Fare',
    beskrivelse: 'Oransje løsning av 0,1 mol/L kaliumdikromat i 1,5 mol/L svovelsyre. Blir grønn når den oksiderer primære og sekundære alkoholer og aldehyder. Kreftfremkallende.',
  }),
  vaeske({
    id: 'kromsvovelsyre', navn: 'kromsvovelsyre', trivial: ['bikromatsvovelsyre'], synonymer: ['chromosulfuric acid', 'chromic acid cleaning solution', 'sulfochromic acid'], klasse: ['syre'], farge: '#7a2a0a', tetthet: 1.82,
    deler: [{ sub: 'K2Cr2O7', g: 15 }, { sub: 'H2SO4', g: 1660 }],
    ghs: ['GHS05', 'GHS06', 'GHS08', 'GHS09'], H: ['H290', 'H314', 'H317', 'H330', 'H334', 'H340', 'H350', 'H360', 'H372', 'H410'], signal: 'Fare',
    beskrivelse: 'Mørk rødbrun, svært etsende blanding av dikromat og konsentrert svovelsyre. Ble brukt til å vaske glass. Kreftfremkallende, og ikke lenger i bruk i skolen.',
  }),
  // ---------------- buffere og saltløsninger
  vaeske({
    id: 'acetatbuffer', navn: 'acetatbuffer (pH 4,7)', trivial: ['acetatbuffer', 'eddiksyre-acetat-buffer', 'natriumacetatbuffer', 'etanoatbuffer', 'buffer pH 5'], synonymer: ['acetate buffer', 'ethanoate buffer'], klasse: REAGENS, farge: '#ffffff', tetthet: 1.004,
    deler: [{ sub: 'CH3COONa', g: 8.2 }, { sub: 'etansyre', g: 6 }],
    ghs: [], beskrivelse: 'Like mye etansyre og natriumetanoat, 0,1 mol/L av hver. pH endrer seg lite når det tilsettes litt syre eller base.',
  }),
  vaeske({
    id: 'PBS', navn: 'fosfatbufret saltvann (PBS, pH 7,4)', trivial: ['PBS', 'fosfatbufret saltvann'], synonymer: ['phosphate buffered saline', 'PBS buffer'], klasse: REAGENS, farge: '#ffffff', tetthet: 1.006,
    deler: [{ sub: 'NaCl', g: 8 }, { sub: 'KCl', g: 0.2 }, { sub: 'Na2HPO4_2H2O', g: 1.6 }, { sub: 'KH2PO4', g: 0.34 }],
    ghs: [], beskrivelse: 'Buffer med samme saltinnhold og pH som blod. Celler verken sveller eller krymper i den.',
  }),
  vaeske({
    id: 'ringer', navn: 'Ringer-løsning', trivial: ['Ringers løsning', 'Ringer', 'Ringers væske'], synonymer: ['Ringer\'s solution'], klasse: REAGENS, farge: '#ffffff', tetthet: 1.005,
    deler: [{ sub: 'NaCl', g: 8.6 }, { sub: 'KCl', g: 0.3 }, { sub: 'CaCl2', g: 0.25 }],
    ghs: [], beskrivelse: 'Saltløsning med natrium, kalium og kalsium i omtrent samme mengder som i blodet.',
  }),
  vaeske({
    id: 'ringer-acetat', navn: 'Ringer-acetat', trivial: ['Ringeracetat', 'Ringer-acetat', 'Ringer-laktat', 'infusjonsvæske'], synonymer: ['Ringer\'s acetate', 'acetated Ringer\'s'], klasse: REAGENS, farge: '#ffffff', tetthet: 1.004,
    deler: [{ sub: 'NaCl', g: 5.86 }, { sub: 'CH3COONa_3H2O', g: 4.08 }, { sub: 'KCl', g: 0.3 }, { sub: 'CaCl2', g: 0.222 }, { sub: 'MgCl2', g: 0.095 }],
    ghs: [], beskrivelse: 'Infusjonsvæsken som gis på norske sykehus når noen har mistet væske. Acetatet blir til hydrogenkarbonat i kroppen.',
  }),
  vaeske({
    id: 'TISAB', navn: 'TISAB', trivial: ['fluoridbuffer', 'TISAB-buffer'], synonymer: ['total ionic strength adjustment buffer'], klasse: REAGENS, farge: '#ffffff', tetthet: 1.05,
    // Handelsvaren har CDTA som kompleksdanner; her er det sitrat, som i den eldste oppskriften
    deler: [{ sub: 'NaCl', g: 58 }, { sub: 'etansyre', g: 60 }, { sub: 'NaOH', g: 28 }, { sub: 'Na3sitrat_2H2O', g: 0.3 }],
    ghs: [], beskrivelse: 'Buffer med pH omkring 5 som blandes i prøven før fluorid måles med elektrode. Den frigjør fluorid som er bundet til jern og aluminium.',
  }),
  // ---------------- oppslemminger og tekniske løsninger
  vaeske({
    id: 'kalkmelk', navn: 'kalkmelk', trivial: ['kalkoppslemming', 'hvittekalk', 'kalklut'], synonymer: ['milk of lime', 'slaked lime slurry'], farge: '#fbfaf6', tetthet: 1.06,
    deler: [{ sub: 'Ca(OH)2', g: 105, form: 'bunnfall' }],
    ghs: ['GHS05', 'GHS07'], H: ['H315', 'H318', 'H335'], signal: 'Fare',
    beskrivelse: 'Hvit oppslemming av omtrent 10 % kalsiumhydroksid i vann. Faststoffet synker til bunns, og over står det klart kalkvann. Brukes til å hvitte murer.',
  }),
  vaeske({
    // Regnet som ren Na₂SiO₃. Handelsvaren har mer silika (SiO₂:Na₂O ca. 3,3) og er litt mindre basisk
    id: 'vannglass', navn: 'vannglass (36 %)', trivial: ['vannglass', 'natronvannglass', 'vannglassløsning'], synonymer: ['water glass', 'sodium silicate solution', 'waterglass'], farge: '#ffffff', tetthet: 1.37,
    deler: [{ sub: 'Na2SiO3', g: 493 }],
    ghs: ['GHS05', 'GHS07'], H: ['H315', 'H318', 'H335'], signal: 'Fare',
    beskrivelse: 'Tyktflytende, sterkt basisk løsning med omtrent 36 % natriumsilikat. Syre gjør den til en gelé av kiselgel. Krystaller av fargede metallsalter vokser opp som planter i løsningen når den er tynnet ut.',
  }),
  vaeske({
    id: 'glyoksal40', navn: 'glyoksalløsning (40 %)', trivial: ['glyoksal', 'oksaldehyd', 'glyoksalløsning'], synonymer: ['glyoxal', 'glyoxal solution'], klasse: ['organisk'], farge: '#fdf9e2', tetthet: 1.265,
    deler: [{ sub: 'glyoksal', g: 506 }],
    ghs: ['GHS07', 'GHS08'], H: ['H315', 'H317', 'H319', 'H332', 'H341'], signal: 'Advarsel',
    beskrivelse: 'Fargeløs til svakt gul løsning av det enkleste dialdehydet. Gir sølvspeil med Tollens reagens.',
  }),
  // ---------------- enzymer og gjær
  ...([
    ['pepsinlosning', 'pepsinløsning (1 %)', 'pepsinløsning', 'pepsin solution', 'pepsin', 10, 'Lysegul løsning av enzymet som bryter ned proteiner i magen. Virker bare når det er surt: tilsett litt saltsyre og hold den ved 37 °C.'],
    ['trypsinlosning', 'trypsinløsning (1 %)', 'trypsinløsning', 'trypsin solution', 'trypsin', 10, 'Lysegul løsning av et enzym fra bukspyttkjertelen. Bryter ned proteiner i svakt basisk løsning ved 37 °C.'],
    ['lipaselosning', 'lipaseløsning (1 %)', 'lipaseløsning', 'lipase solution', 'lipase', 10, 'Lysebrun løsning av et enzym fra bukspyttkjertelen. Deler fett i fettsyrer og glyserol, så pH synker når den virker på melk.'],
    ['katalaselosning', 'katalaseløsning (0,1 %)', 'katalaseløsning', 'catalase solution', 'katalase', 1, 'Svakt brun løsning av enzymet katalase. Får hydrogenperoksid til å bruse kraftig av oksygen.'],
  ] as const).map(([id, navn, triv, eng, sub, g, beskrivelse]) => vaeske({ id, navn, trivial: [triv], synonymer: [eng], klasse: ['biomolekyl'], farge: '#fbf7e8', tetthet: 1.002, deler: [{ sub, g }, { sub: 'NaCl', g: 1 }], ghs: [], beskrivelse })),
  vaeske({
    id: 'gjaerlosning', navn: 'gjærløsning (5 %)', trivial: ['gjærløsning', 'gjærsuspensjon', 'gjæroppslemming', 'gjær i vann'], synonymer: ['yeast suspension', 'yeast solution'], klasse: ['biomolekyl'], farge: '#d9c79c', tetthet: 1.01,
    deler: [{ sub: 'gjaer', g: 50, form: 'pulver' }],
    ghs: [], beskrivelse: 'Tørrgjær rørt ut i lunkent vann. Gjærer sukker til etanol og karbondioksid, og spalter hydrogenperoksid.',
  }),
  // ---------------- legeringer og faste blandinger
  fast({
    id: 'loddetinn', navn: 'loddetinn (blyfritt)', trivial: ['loddetinn', 'loddetråd', 'blyfritt loddetinn'], synonymer: ['solder', 'lead-free solder'], klasse: ['metall'], metallisk: true, former: ['trad'], farge: '#cfd1d2', tetthet: 7.3,
    deler: [{ sub: 'Sn', g: 99.3, form: 'trad' }, { sub: 'Cu', g: 0.7, form: 'trad' }],
    beskrivelse: 'Tråd av tinn med 0,7 % kobber som smelter ved 227 °C. Fester ledninger til kretskort. Eldre loddetinn inneholder bly.',
  }),
  { ...LEGERING, id: 'nikrom', formula: 'Ni7Cr2', navn: 'nikrom', trivial: ['nikromtråd', 'kromnikkeltråd', 'glødetråd til varmeovn', 'motstandstråd'], synonymer: ['nichrome', 'nichrome wire'], tetthet: 8.4, smp: 1400, Cp: 230, former: ['trad'], farge: '#a5a3a0', beskrivelse: 'Legering av 80 % nikkel og 20 % krom. Tåler gløding i luft og brukes i brødristere og som ringen i flammeprøver.' },
  { ...LEGERING, id: 'konstantan', formula: 'Cu9Ni8', navn: 'konstantan', trivial: ['konstantantråd'], synonymer: ['constantan'], tetthet: 8.9, smp: 1220, Cp: 415, former: ['trad'], farge: '#b7a48f', beskrivelse: 'Legering av 55 % kobber og 45 % nikkel. Leder strøm like godt varm som kald, og brukes i termoelementer og motstander.' },
  { ...LEGERING, id: 'duraluminium', formula: 'Al56CuMg', navn: 'duraluminium', trivial: ['dural', 'flyaluminium'], synonymer: ['duralumin'], tetthet: 2.79, smp: 550, Cp: 1400, former: ['plate', 'biter'], farge: '#c4c7ca', beskrivelse: 'Aluminium med omtrent 4 % kobber og litt magnesium. Nesten like lett som aluminium, men mye sterkere. Brukes i fly.' },
  fast({
    id: 'termittblanding', navn: 'termittblanding', trivial: ['termitt'], synonymer: ['thermite'], klasse: REAGENS, former: ['pulver'], farge: '#7d4a40', tetthet: 4.2,
    deler: [{ sub: 'Fe2O3', g: 74.7, form: 'pulver' }, { sub: 'Al', g: 25.3, form: 'pulver' }],
    ghs: ['GHS02'], H: ['H228', 'H261'], signal: 'Fare',
    beskrivelse: 'Rødbrun blanding av jern(III)oksid og aluminiumpulver. Tennes med magnesium og gir hvitglødende, smeltet jern. Bare lærerdemonstrasjon utendørs.',
  }),
  fast({
    id: 'bauksitt', navn: 'bauksitt', trivial: ['aluminiumsmalm'], synonymer: ['bauxite', 'aluminium ore'], klasse: REAGENS, former: ['biter', 'pulver'], farge: '#a9583a', tetthet: 2.5,
    deler: [{ sub: 'Al(OH)3', g: 72 }, { sub: 'Fe2O3', g: 20 }, { sub: 'SiO2', g: 6 }, { sub: 'TiO2', g: 2 }],
    beskrivelse: 'Rødbrun malm av aluminiumhydroksid og jernoksid. Lut løser aluminiumet, mens det røde jernoksidet blir igjen. Råstoff for aluminiumsverkene.',
  }),
  // ---------------- olje
  {
    id: 'soyaolje', formula: '', navn: 'soyaolje', trivial: ['soyabønneolje'], synonymer: ['soybean oil', 'soya oil'], fase: 'l', tetthet: 0.919, klasse: ['husholdning'], former: [], farge: '#f3df8e', blanding: { per: 'L', tetthet: 0.919, deler: [{ sub: 'triolein', g: 919 }] }, ghs: [],
    beskrivelse: 'Lysegul matolje presset av soyabønner. Inneholder mest umettet fett, her regnet som glyseroltrioleat.', paaHylla: true,
  },
];
