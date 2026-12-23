/** Gasser. Henry-data står i HENRY i components.ts. Kilder og regler: se uorganisk.ts. */
import type { Substance } from '../../types.ts';

export const GASSER: Substance[] = [
  {
    id: 'H2', formula: 'H2', navn: 'hydrogen', cas: '1333-74-0', fase: 'g', klasse: ['gass', 'ikke-metall'],
    trivial: ['hydrogengass', 'vannstoff'], synonymer: ['hydrogen gas', 'dihydrogen'], smp: -259.2, kp: -252.9, Hf: 0, Cp: 28.8, aq: { stoich: { H2: 1 } },
    farge: '#ffffff', former: [], brenner: { Tign: 585, flamme: 'nesten usynlig, svakt blå' }, ghs: ['GHS02', 'GHS04'], H: ['H220', 'H280'], signal: 'Fare',
    beskrivelse: 'Den letteste av alle gasser, uten farge og lukt. Blandet med luft gir den et kort, skarpt smell når den tennes – det er hydrogenprøven.', paaHylla: true,
  },
  {
    id: 'O2', formula: 'O2', navn: 'oksygen', cas: '7782-44-7', fase: 'g', klasse: ['gass', 'ikke-metall'],
    trivial: ['oksygengass', 'surstoff'], synonymer: ['oxygen gas', 'dioxygen'], smp: -218.8, kp: -183, Hf: 0, Cp: 29.4, aq: { stoich: { O2: 1 } },
    farge: '#ffffff', former: [], ghs: ['GHS03', 'GHS04'], H: ['H270', 'H280'], signal: 'Fare',
    beskrivelse: 'Fargeløs gass som utgjør 21 % av lufta. Brenner ikke selv, men får en glødende treflis til å flamme opp – det er oksygenprøven.', paaHylla: true,
  },
  {
    id: 'N2', formula: 'N2', navn: 'nitrogen', cas: '7727-37-9', fase: 'g', klasse: ['gass', 'ikke-metall'],
    trivial: ['nitrogengass', 'kvelstoff'], synonymer: ['nitrogen gas', 'dinitrogen'], smp: -210, kp: -195.8, Hf: 0, Cp: 29.1,
    aq: { stoich: { N2: 1 } }, farge: '#ffffff', former: [], ghs: ['GHS04'], H: ['H280'], signal: 'Advarsel',
    beskrivelse: 'Fargeløs, lite reaktiv gass som utgjør 78 % av lufta. Kveler flammer. Flytende nitrogen holder –196 °C.', paaHylla: true,
  },
  {
    // Hf er ført tilbake til 25 °C: −ΔHvap ved −195,8 °C (5,57 kJ/mol) og Cp 57,7 for væsken mot 29,1 J/(mol·K) for gassen (NIST)
    id: 'N2_flytende', formula: 'N2', navn: 'flytende nitrogen', cas: '7727-37-9', fase: 'l', klasse: ['ikke-metall'],
    trivial: ['nitrogen (flytende)', 'LN2'], synonymer: ['liquid nitrogen'], tetthet: 0.807, smp: -210, kp: -195.8, Hf: 0.74, Cp: 57.7, dHvap: 5.57, hylleT: -195.8,
    farge: '#ffffff', former: [], ghs: ['GHS04'], H: ['H281'], signal: 'Advarsel',
    beskrivelse: 'Fargeløs væske på −196 °C som koker ved romtemperatur og blir til 700 ganger så mye gass. Gir frostskader og kan fortrenge oksygenet i små rom.', paaHylla: true,
  },
  {
    id: 'CO2', formula: 'CO2', navn: 'karbondioksid', cas: '124-38-9', fase: 'g', klasse: ['gass', 'oksid'],
    trivial: ['kullsyre', 'karbonsyre', 'kulldioksid', 'CO2-gass', 'kullsyrepatron', 'sodastream'], synonymer: ['carbon dioxide', 'E290', 'H2CO3'], kp: -78.5, Hf: -393.5, Cp: 37.1, dHvap: 25.2,
    aq: { stoich: { 'CO3-2': 1, 'H+': 2 }, h2o: -1 }, farge: '#ffffff', former: [], ghs: ['GHS04'], H: ['H280'], signal: 'Advarsel',
    beskrivelse: 'Fargeløs gass som er tyngre enn luft og slukker flammer. Blakker kalkvann og gjør vann svakt surt. Fast karbondioksid, tørris, går rett over til gass ved –78 °C.', paaHylla: true,
  },
  {
    // Hf er ført tilbake til 25 °C fra sublimasjonsvarmen ved −78,5 °C (25,2 kJ/mol) med Cp for det faste stoffet (54,6 J/(mol·K), CRC)
    id: 'CO2_fast', formula: 'CO2', navn: 'tørris', cas: '124-38-9', fase: 's', klasse: ['oksid'],
    trivial: ['fast karbondioksid', 'karbonis', 'kullsyreis'], synonymer: ['dry ice', 'solid carbon dioxide'], tetthet: 1.56, Hf: -416.9, Cp: 54.6, hylleT: -78.5,
    farge: '#fbfcfd', former: ['biter', 'pulver'], flate: { biter: 2.6, pulver: 40 }, ghs: [],
    beskrivelse: 'Fast karbondioksid, −78,5 °C. Smelter ikke, men går rett over til gass, og lager tett tåke i varmt vann. Gir frostskader og må aldri stå i en tett beholder.', paaHylla: true,
  },
  {
    id: 'CO', formula: 'CO', navn: 'karbonmonoksid', cas: '630-08-0', fase: 'g', klasse: ['gass', 'oksid'],
    trivial: ['kullos', 'kulloksid'], synonymer: ['carbon monoxide'], smp: -205, kp: -191.5, Hf: -110.5, Cp: 29.1, aq: { stoich: { CO: 1 } }, farge: '#ffffff', former: [],
    brenner: { Tign: 605, flamme: 'blå' }, ghs: ['GHS02', 'GHS04', 'GHS06', 'GHS08'], H: ['H220', 'H280', 'H331', 'H360', 'H372'], signal: 'Fare',
    beskrivelse: 'Fargeløs og luktfri gass som dannes ved ufullstendig forbrenning. Svært giftig fordi den binder seg til hemoglobin. Brukes til å redusere jernmalm.', paaHylla: true,
  },
  {
    id: 'NO', formula: 'NO', navn: 'nitrogenmonoksid', cas: '10102-43-9', fase: 'g', klasse: ['gass', 'oksid'],
    trivial: ['nitrogenoksid', 'nitrøse gasser'], synonymer: ['nitric oxide', 'nitrogen monoxide'], smp: -163.6, kp: -151.7, Hf: 91.3, Cp: 29.9, aq: { stoich: { NO: 1 } },
    farge: '#ffffff', former: [], ghs: ['GHS03', 'GHS04', 'GHS05', 'GHS06'], H: ['H270', 'H280', 'H314', 'H330'], signal: 'Fare',
    beskrivelse: 'Fargeløs, giftig gass som straks blir brun i luft fordi den oksideres til nitrogendioksid. Dannes når kobber løses i fortynnet salpetersyre.', paaHylla: true,
  },
  {
    id: 'NO2', formula: 'NO2', navn: 'nitrogendioksid', cas: '10102-44-0', fase: 'g', klasse: ['gass', 'oksid'],
    trivial: ['brun nitrøs gass'], synonymer: ['nitrogen dioxide'], smp: -9.3, kp: 21.2, Hf: 33.2, Cp: 37.2, dHvap: 38.1,
    farge: '#8a3d12', former: [], bands: [{ nm: 400, eps: 170, fwhm: 125 }, { nm: 480, eps: 55, fwhm: 110 }],
    ghs: ['GHS03', 'GHS04', 'GHS05', 'GHS06'], H: ['H270', 'H280', 'H314', 'H330'], signal: 'Fare',
    beskrivelse: 'Rødbrun, tung og svært giftig gass med skarp lukt. Er i likevekt med fargeløst N₂O₄, så gassen blir mørkere når den varmes og lysere når den kjøles.', paaHylla: true,
  },
  {
    id: 'N2O4', formula: 'N2O4', navn: 'dinitrogentetraoksid', cas: '10544-72-6', fase: 'g', klasse: ['gass', 'oksid'],
    trivial: ['nitrogentetroksid'], synonymer: ['dinitrogen tetroxide', 'nitrogen tetroxide', 'dinitrogentetroksid', 'nitrogen(IV)oksid-dimer'], smp: -9.3, kp: 21.2, Hf: 9.2, Cp: 77.3, dHvap: 38.1,
    farge: '#ffffff', former: [], ghs: ['GHS03', 'GHS04', 'GHS05', 'GHS06'], H: ['H270', 'H280', 'H314', 'H330'], signal: 'Fare',
    beskrivelse: 'Fargeløs gass i likevekt med rødbrun nitrogendioksid. Andelen øker når gassen kjøles eller presses sammen, og da blekner fargen. Giftig.', paaHylla: false,
  },
  {
    id: 'NH2Cl', formula: 'NH2Cl', navn: 'kloramin', cas: '10599-90-3', fase: 'g', klasse: ['gass'],
    trivial: ['monokloramin'], synonymer: ['chloramine', 'monochloramine'], smp: -66, Hf: 54, farge: '#ffffff', former: [],
    ghs: ['GHS05', 'GHS06'], H: ['H314', 'H331', 'H335'], signal: 'Fare',
    beskrivelse: 'Stikkende, giftig gass som dannes når klorin blandes med ammoniakk. Står for mye av «klorlukta» i svømmehaller.', paaHylla: false,
  },
  {
    id: 'N2O', formula: 'N2O', navn: 'dinitrogenmonoksid', cas: '10024-97-2', fase: 'g', klasse: ['gass', 'oksid'],
    trivial: ['lystgass', 'dinitrogenoksid'], synonymer: ['nitrous oxide', 'laughing gas', 'dinitrogen oxide', 'E942'], smp: -90.8, kp: -88.5, Hf: 81.6, Cp: 38.6,
    farge: '#ffffff', former: [], ghs: ['GHS03', 'GHS04', 'GHS07'], H: ['H270', 'H280', 'H336'], signal: 'Fare',
    beskrivelse: 'Fargeløs gass med svakt søtlig lukt. Brukes som narkosemiddel og drivgass, og får en glødende treflis til å flamme opp. Kraftig klimagass.', paaHylla: true,
  },
  {
    id: 'SO2', formula: 'SO2', navn: 'svoveldioksid', cas: '7446-09-5', fase: 'g', klasse: ['gass', 'oksid'],
    trivial: ['svovelsyrling'], synonymer: ['sulfur dioxide', 'sulphur dioxide', 'sulfurous acid', 'E220', 'H2SO3'], smp: -75.5, kp: -10, Hf: -296.8, Cp: 39.9,
    aq: { stoich: { 'SO3-2': 1, 'H+': 2 }, h2o: -1 }, farge: '#ffffff', former: [],
    losning: { vanlige: [0.1], merknad: 'Løsningen i vann ble tidligere kalt svovelsyrling.' },
    ghs: ['GHS04', 'GHS05', 'GHS06'], H: ['H280', 'H314', 'H331'], signal: 'Fare',
    beskrivelse: 'Fargeløs, stikkende gass som dannes når svovel brenner. Gir sur nedbør, bleker blomster og brukes til å konservere tørket frukt og vin. Farlig for astmatikere.', paaHylla: true,
  },
  {
    id: 'SO3', formula: 'SO3', navn: 'svoveltrioksid', cas: '7446-11-9', fase: 's', klasse: ['oksid', 'syre'],
    trivial: ['svovelsyreanhydrid'], synonymer: ['sulfur trioxide', 'sulphur trioxide'], tetthet: 1.92, smp: 16.8, kp: 45, Hf: -454.5, dHfus: 8.6, dHvap: 40.7,
    aq: { stoich: { 'SO4-2': 1, 'H+': 2 }, h2o: -1, fri: true }, farge: '#fdfdfd', former: ['krystaller'], ghs: ['GHS05', 'GHS07'], H: ['H314', 'H335'], signal: 'Fare',
    beskrivelse: 'Hvite nåler eller fargeløs væske som ryker kraftig og reagerer voldsomt med vann til svovelsyre. Mellomprodukt i svovelsyreproduksjonen.', paaHylla: false,
  },
  {
    id: 'Cl2', formula: 'Cl2', navn: 'klor', cas: '7782-50-5', fase: 'g', klasse: ['gass', 'ikke-metall'],
    trivial: ['klorgass', 'klorvann'], synonymer: ['chlorine gas', 'chlorine water'], smp: -101.5, kp: -34, Hf: 0, Cp: 33.9, dHvap: 20.41, aq: { stoich: { Cl2: 1 } },
    org: 'fri', farge: '#d9e39a', former: [], bands: [{ nm: 331, eps: 66, fwhm: 62 }, { nm: 395, eps: 4, fwhm: 70 }],
    losning: { konsentrert: 0.09, vanlige: [0.05], merknad: 'Klorvann er mettet ved omtrent 0,09 mol/L.' },
    ghs: ['GHS03', 'GHS04', 'GHS06', 'GHS09'], H: ['H270', 'H280', 'H315', 'H319', 'H331', 'H335', 'H400'], signal: 'Fare',
    beskrivelse: 'Gulgrønn, tung og giftig gass med stikkende lukt av svømmehall. Bleker våte blomster og fortrenger brom og jod fra saltene deres. Må brukes i avtrekk.', paaHylla: true,
  },
  {
    id: 'NH3', formula: 'NH3', navn: 'ammoniakk', cas: '7664-41-7', fase: 'g', klasse: ['gass', 'base'],
    trivial: ['ammoniakkløsning', 'salmiakkvann'], synonymer: ['ammonia', 'ammonium hydroxide', 'aqueous ammonia', 'NH4OH', 'ammoniumhydroksid'],
    smp: -77.7, kp: -33.3, Hf: -45.9, Cp: 35.1, dHvap: 23.33, aq: { stoich: { 'NH4+': 1, 'H+': -1 } }, farge: '#ffffff', former: [],
    losning: { konsentrert: 13.4, vanlige: [0.1, 0.5, 1, 2, 6, 13.4], merknad: 'Konsentrert ammoniakk er 25 % og 13,4 mol/L. Salmiakk fra butikken er 5–10 %.' },
    brenner: { Tign: 651, flamme: 'gulgrønn' }, ghs: ['GHS04', 'GHS05', 'GHS06', 'GHS09'], H: ['H221', 'H280', 'H314', 'H331', 'H410'], signal: 'Fare',
    beskrivelse: 'Fargeløs, stikkende gass som er svært lett løselig i vann og gir en svakt basisk løsning. Danner hvit røyk med hydrogenklorid og dypblått kompleks med kobber(II)-ioner.', paaHylla: true,
  },
  {
    id: 'H2S', formula: 'H2S', navn: 'hydrogensulfid', cas: '7783-06-4', fase: 'g', klasse: ['gass', 'syre'],
    trivial: ['svovelvannstoff', 'dihydrogensulfid'], synonymer: ['hydrogen sulfide', 'hydrogen sulphide', 'sewer gas'],
    smp: -85.5, kp: -59.5, Hf: -20.6, Cp: 34.2, dHvap: 18.67, aq: { stoich: { 'S-2': 1, 'H+': 2 } }, farge: '#ffffff', former: [], brenner: { Tign: 260, flamme: 'blå' },
    ghs: ['GHS02', 'GHS04', 'GHS06', 'GHS09'], H: ['H220', 'H280', 'H330', 'H400'], signal: 'Fare',
    beskrivelse: 'Fargeløs gass med lukt av råtne egg. Svært giftig, og bedøver luktesansen så man slutter å merke den. Svartner sølv og blysalter.', paaHylla: true,
  },
  {
    id: 'HCN', formula: 'HCN', navn: 'hydrogencyanid', cas: '74-90-8', fase: 'l', klasse: ['gass', 'syre'],
    trivial: ['blåsyre', 'cyanvannstoffsyre'], synonymer: ['hydrogen cyanide', 'hydrocyanic acid', 'prussic acid'],
    tetthet: 0.688, smp: -13.3, kp: 26, Hf: 108.9, Cp: 70.6, dHfus: 8.41, dHvap: 25.2, aq: { stoich: { 'H+': 1, 'CN-': 1 }, fri: true }, farge: '#ffffff', former: [],
    ghs: ['GHS02', 'GHS06', 'GHS09'], H: ['H224', 'H300', 'H310', 'H330', 'H410'], signal: 'Fare',
    beskrivelse: 'Fargeløs væske og gass med svak lukt av bitre mandler. Dødelig giftig og forbudt i skolen.', paaHylla: false,
  },
  {
    id: 'O3', formula: 'O3', navn: 'ozon', cas: '10028-15-6', fase: 'g', klasse: ['gass', 'ikke-metall'],
    trivial: [], synonymer: ['ozone', 'trioxygen'], smp: -193, kp: -111.3, Hf: 142.7, Cp: 39.2, farge: '#eef3ff', former: [], bands: [{ nm: 600, eps: 1.3, fwhm: 120 }],
    ghs: ['GHS03', 'GHS05', 'GHS06', 'GHS09'], H: ['H270', 'H314', 'H330', 'H400'], signal: 'Fare',
    beskrivelse: 'Svakt blå gass med skarp lukt, som kjennes ved kopimaskiner og lyn. Giftig nær bakken, men beskytter mot UV-stråling i stratosfæren.', paaHylla: false,
  },
  {
    id: 'He', formula: 'He', navn: 'helium', cas: '7440-59-7', fase: 'g', klasse: ['gass', 'ikke-metall'],
    trivial: [], synonymer: ['helium', 'balloon gas', 'heliumballong', 'ballonggass'], kp: -268.9, Hf: 0, Cp: 20.8, farge: '#ffffff', former: [], ghs: ['GHS04'], H: ['H280'], signal: 'Advarsel',
    beskrivelse: 'Lett edelgass som ikke reagerer med noe. Brukes i ballonger og til å kjøle superledende magneter.', paaHylla: true,
  },
  {
    id: 'Ne', formula: 'Ne', navn: 'neon', cas: '7440-01-9', fase: 'g', klasse: ['gass', 'ikke-metall'],
    trivial: [], synonymer: ['neon'], smp: -248.6, kp: -246, Hf: 0, Cp: 20.8, farge: '#ffffff', former: [], ghs: ['GHS04'], H: ['H280'], signal: 'Advarsel',
    beskrivelse: 'Edelgass som lyser oransjerødt i utladningsrør.', paaHylla: true,
  },
  {
    id: 'Ar', formula: 'Ar', navn: 'argon', cas: '7440-37-1', fase: 'g', klasse: ['gass', 'ikke-metall'],
    trivial: [], synonymer: ['argon'], smp: -189.3, kp: -185.8, Hf: 0, Cp: 20.8, farge: '#ffffff', former: [], ghs: ['GHS04'], H: ['H280'], signal: 'Advarsel',
    beskrivelse: 'Edelgass som utgjør nesten 1 % av lufta. Brukes som beskyttelsesgass ved sveising.', paaHylla: true,
  },
  {
    id: 'PH3', formula: 'PH3', navn: 'fosfin', cas: '7803-51-2', fase: 'g', klasse: ['gass'],
    trivial: ['fosfan', 'hydrogenfosfid'], synonymer: ['phosphine', 'phosphane'], smp: -133.8, kp: -87.7, Hf: 5.4, Cp: 37.1, farge: '#ffffff', former: [],
    ghs: ['GHS02', 'GHS04', 'GHS05', 'GHS06', 'GHS09'], H: ['H220', 'H280', 'H314', 'H330', 'H400'], signal: 'Fare',
    beskrivelse: 'Fargeløs, svært giftig gass med lukt av hvitløk og karbid.', paaHylla: false,
  },
  {
    id: 'SiH4', formula: 'SiH4', navn: 'silan', cas: '7803-62-5', fase: 'g', klasse: ['gass'],
    trivial: ['monosilan'], synonymer: ['silane'], smp: -185, kp: -111.9, Hf: 34.3, Cp: 42.8, farge: '#ffffff', former: [],
    ghs: ['GHS02', 'GHS04'], H: ['H220', 'H280'], signal: 'Fare',
    beskrivelse: 'Fargeløs gass som tar fyr av seg selv i luft med små smell.', paaHylla: false,
  },
];
