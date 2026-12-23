/** Reagenser, fargestoffer og kompleksdannere. Fysiske data: CRC Handbook og NIST WebBook (via python-pakken `chemicals`) der annet ikke er nevnt. */
import type { Substance } from '../../../types.ts';

// prettier-ignore
export const DIVERSE: Substance[] = [
  // Hf anslått fra gassfaseverdi og sublimasjonsentalpi
  {
    id: 'luminol', formula: 'C8H7N3O2', navn: '5-amino-2,3-dihydroftalazin-1,4-dion',
    trivial: ['luminol'], synonymer: ['3-aminophthalhydrazide'], cas: '521-31-3',
    fase: 's', tetthet: 1.65, smp: 328, Hf: -190,
    klasse: ['organisk'], former: ['pulver', 'krystaller'], farge: '#f2ecc2', org: 0.01, etanol: 0.1,
    aq: { stoich: { luminol: 1 }, logK: -3.35, dH: 25 },
    ghs: ['GHS07'], H: ['H315', 'H319', 'H335'], signal: 'Advarsel',
    beskrivelse: 'Lysegult pulver. Lyser blått når det oksideres av hydrogenperoksid i basisk løsning med jern- eller kobberkatalysator. Brukes til å påvise blod.', paaHylla: true,
  },
  {
    id: '2,4-dinitrofenylhydrazin', formula: 'C6H6N4O4', navn: '(2,4-dinitrofenyl)hydrazin',
    trivial: ['2,4-DNFH', 'DNFH', '2,4-DNPH'], synonymer: ['2,4-dinitrophenylhydrazine', 'DNPH', 'DNP'], cas: '119-26-6',
    fase: 's', tetthet: 1.65, smp: 197.5, Hf: 54.3,
    klasse: ['organisk'], former: ['pulver', 'krystaller'], farge: '#c8391b', org: 0.1, etanol: 0.8,
    aq: { stoich: { '2,4-dinitrofenylhydrazin': 1 }, s: [[20, 0.02], [50, 0.05]] },
    ghs: ['GHS02', 'GHS07'], H: ['H228', 'H302'], signal: 'Advarsel',
    beskrivelse: 'Oransjerødt, fuktet pulver. Gir gult til oransjerødt bunnfall med aldehyder og ketoner (Bradys reagens). Eksplosivt når det er tørt.', paaHylla: true,
  },
  // Hf anslått
  {
    id: 'propanon-dnfh', formula: 'C9H10N4O4', navn: 'propanon-2,4-dinitrofenylhydrazon',
    trivial: [], synonymer: ['acetone 2,4-dinitrophenylhydrazone'],
    fase: 's', tetthet: 1.45, smp: 126, Hf: 33,
    klasse: ['organisk'], former: ['bunnfall', 'krystaller', 'pulver'], farge: '#f0a32c', org: 1, etanol: 0.3,
    ghs: [],
    beskrivelse: 'Gult til oransje bunnfall som dannes når propanon blandes med 2,4-dinitrofenylhydrazin. Smeltepunktet (126 °C) brukes til å identifisere propanon.', paaHylla: false,
  },
  // Hf anslått fra azobenzen
  {
    id: 'sudan-1', formula: 'C16H12N2O', navn: '1-fenylazo-2-naftol (Sudan I)', cas: '842-07-9',
    trivial: ['sudan I', 'sudan 1', 'solvent yellow 14'], synonymer: ['1-phenylazo-2-naphthol'],
    fase: 's', tetthet: 1.23, smp: 134, Hf: 190,
    klasse: ['organisk'], former: ['bunnfall', 'pulver', 'krystaller'], farge: '#e8501a', org: 1.5, etanol: 0.4,
    ghs: ['GHS07', 'GHS08'], H: ['H317', 'H341', 'H351'], signal: 'Advarsel',
    beskrivelse: 'Oransjerødt azofargestoff som felles når benzendiazonium kobles med 2-naftol. Løses i olje og voks, men ikke i vann. Forbudt i mat.', paaHylla: false,
  },
  {
    id: 'hydroksyazobenzen', formula: 'C12H10N2O', navn: '4-hydroksyazobenzen', cas: '1689-82-3',
    trivial: ['solvent yellow 7'], synonymer: ['4-phenylazophenol'],
    fase: 's', tetthet: 1.2, smp: 153, Hf: 130,
    klasse: ['organisk'], former: ['bunnfall', 'pulver', 'krystaller'], farge: '#e79a2b', org: 2, etanol: 5,
    ghs: ['GHS07', 'GHS08'], H: ['H315', 'H319', 'H335', 'H341'], signal: 'Advarsel',
    beskrivelse: 'Guloransje azofargestoff av benzendiazonium og fenol.', paaHylla: false,
  },
  // Hf anslått
  {
    id: 'etanal-dnfh', formula: 'C8H8N4O4', navn: 'etanal-2,4-dinitrofenylhydrazon',
    trivial: [], synonymer: ['acetaldehyde 2,4-dinitrophenylhydrazone'],
    fase: 's', tetthet: 1.45, smp: 168, Hf: 92,
    klasse: ['organisk'], former: ['bunnfall', 'krystaller', 'pulver'], farge: '#efa02a', org: 1, etanol: 0.3,
    ghs: [],
    beskrivelse: 'Oransjegult bunnfall som dannes når etanal blandes med 2,4-dinitrofenylhydrazin. Smeltepunktet (168 °C) brukes til å identifisere etanal.', paaHylla: false,
  },
  // Hf anslått
  {
    id: 'metanal-dnfh', formula: 'C7H6N4O4', navn: 'metanal-2,4-dinitrofenylhydrazon',
    trivial: [], synonymer: ['formaldehyde 2,4-dinitrophenylhydrazone'],
    fase: 's', tetthet: 1.45, smp: 166, Hf: 140,
    klasse: ['organisk'], former: ['bunnfall', 'krystaller', 'pulver'], farge: '#efb63a', org: 1, etanol: 0.3,
    ghs: [],
    beskrivelse: 'Gult bunnfall som dannes når metanal blandes med 2,4-dinitrofenylhydrazin. Smeltepunktet (166 °C) brukes til å identifisere metanal.', paaHylla: false,
  },
  // Hf anslått
  {
    id: 'propanal-dnfh', formula: 'C9H10N4O4', navn: 'propanal-2,4-dinitrofenylhydrazon',
    trivial: [], synonymer: ['propionaldehyde 2,4-dinitrophenylhydrazone'],
    fase: 's', tetthet: 1.45, smp: 155, Hf: 68,
    klasse: ['organisk'], former: ['bunnfall', 'krystaller', 'pulver'], farge: '#ee9a26', org: 1, etanol: 0.3,
    ghs: [],
    beskrivelse: 'Oransjegult bunnfall som dannes når propanal blandes med 2,4-dinitrofenylhydrazin. Smeltepunktet (155 °C) brukes til å identifisere propanal.', paaHylla: false,
  },
  // Hf anslått
  {
    id: 'butanon-dnfh', formula: 'C10H12N4O4', navn: 'butanon-2,4-dinitrofenylhydrazon',
    trivial: [], synonymer: ['butanone 2,4-dinitrophenylhydrazone'],
    fase: 's', tetthet: 1.45, smp: 117, Hf: 9,
    klasse: ['organisk'], former: ['bunnfall', 'krystaller', 'pulver'], farge: '#f0a32c', org: 1, etanol: 0.3,
    ghs: [],
    beskrivelse: 'Oransjegult bunnfall som dannes når butanon blandes med 2,4-dinitrofenylhydrazin. Smeltepunktet (117 °C) brukes til å identifisere butanon.', paaHylla: false,
  },
  // Hf anslått
  {
    id: 'benzaldehyd-dnfh', formula: 'C13H10N4O4', navn: 'benzaldehyd-2,4-dinitrofenylhydrazon',
    trivial: [], synonymer: ['benzaldehyde 2,4-dinitrophenylhydrazone'],
    fase: 's', tetthet: 1.45, smp: 239, Hf: 198,
    klasse: ['organisk'], former: ['bunnfall', 'krystaller', 'pulver'], farge: '#e3591b', org: 1, etanol: 0.3,
    ghs: [],
    beskrivelse: 'Oransjerødt bunnfall som dannes når benzaldehyd blandes med 2,4-dinitrofenylhydrazin. Smeltepunktet (239 °C) brukes til å identifisere benzaldehyd.', paaHylla: false,
  },
  // Hf anslått
  {
    id: 'ninhydrin', formula: 'C9H6O4', navn: '2,2-dihydroksyindan-1,3-dion',
    trivial: ['ninhydrin'], synonymer: ['2,2-dihydroxyindane-1,3-dione'], cas: '485-47-2',
    fase: 's', tetthet: 1.6, smp: 242, Hf: -770,
    klasse: ['organisk'], former: ['pulver', 'krystaller'], farge: '#fbf7e6', org: 0.01, etanol: 8,
    aq: { stoich: { ninhydrin: 1 }, s: [[20, 2.0], [25, 2.3], [50, 5], [80, 14]] },
    ghs: ['GHS07'], H: ['H302', 'H315', 'H319', 'H335'], signal: 'Advarsel',
    beskrivelse: 'Hvitt til svakt gult pulver. Gir dyp blåfiolett farge med aminosyrer, og brukes til å framkalle TLC-plater og fingeravtrykk.', paaHylla: true,
  },
  {
    id: 'Na2H2EDTA_2H2O', formula: 'Na2C10H14N2O8·2H2O', navn: 'dinatrium-dihydrogenetylendiamintetraacetat-dihydrat',
    trivial: ['EDTA', 'dinatrium-EDTA', 'Titriplex III', 'Komplekson III'], synonymer: ['disodium EDTA', 'Na2EDTA', 'EDTA disodium salt dihydrate', 'C10H18N2Na2O10', 'Na2H2EDTA', 'Na2H2EDTA·2H2O', 'edetat'], cas: '6381-92-6',
    fase: 's', tetthet: 1.01, Hf: -2792.7,
    klasse: ['organisk', 'salt'], former: ['pulver', 'krystaller'], farge: '#ffffff',
    aq: { stoich: { 'Na+': 2, 'EDTA-4': 1, 'H+': 2 }, h2o: 2, s: [[0, 10.6], [20, 11.1], [25, 11.4], [80, 27]] },
    losning: { vanlige: [0.01, 0.05, 0.1] },
    ghs: ['GHS07', 'GHS08'], H: ['H332', 'H373'], signal: 'Advarsel',
    beskrivelse: 'Hvitt, krystallinsk pulver. Binder metallioner 1:1 og brukes til å titrere vannhardhet.', paaHylla: true,
  },
  {
    id: 'H4EDTA', formula: 'C10H16N2O8', navn: 'etylendiamintetraetansyre',
    trivial: ['EDTA-syre', 'edetinsyre', 'etylendiamintetraeddiksyre', 'EDTA fri syre'], synonymer: ['EDTA acid', 'ethylenediaminetetraacetic acid', 'edetic acid'], cas: '60-00-4',
    fase: 's', tetthet: 0.86, smp: 240, Hf: -1774.1,
    klasse: ['organisk', 'syre'], former: ['pulver', 'bunnfall'], farge: '#ffffff',
    aq: { stoich: { 'EDTA-4': 1, 'H+': 4 }, logK: -25.2, dH: 69.3, tau: 30 },
    ghs: ['GHS07'], H: ['H319'], signal: 'Advarsel',
    beskrivelse: 'Hvitt, tungtløselig pulver. Den fullt protonerte formen av EDTA, som felles når en EDTA-løsning gjøres sterkt sur.', paaHylla: true,
  },
  {
    id: 'metylenblatt_pulver', formula: 'C16H18ClN3S', navn: 'metylenblått',
    trivial: ['metylenblått (fast stoff)', 'metylenblåttpulver'], synonymer: ['3,7-bis(dimetylamino)fentiazin-5-iumklorid', 'methylene blue powder', 'methylthioninium chloride'], cas: '61-73-4',
    fase: 's', tetthet: 1, smp: 105, Hf: -27.2,
    klasse: ['indikator', 'organisk'], former: ['pulver', 'krystaller'], farge: '#16283a', etanol: 1.5,
    aq: { stoich: { 'metylenblatt+': 1, 'Cl-': 1 }, s: [[20, 4.4]] },
    ghs: ['GHS07'], H: ['H302'], signal: 'Advarsel',
    beskrivelse: 'Mørkegrønne krystaller med bronseglans som gir dypblå løsning. Avfarges av reduserende sukker i basisk løsning og blir blå igjen med oksygen.', paaHylla: true,
  },
  {
    id: 'metylenblatt', formula: '', navn: 'metylenblåttløsning (0,1 %)',
    trivial: ['metylenblått'], synonymer: ['methylene blue', 'methylthioninium chloride', 'redoksindikator'],
    fase: 'l', tetthet: 1,
    klasse: ['indikator'], former: [], farge: '#1d3fa8',
    blanding: { per: 'L', tetthet: 1, deler: [{ sub: 'metylenblatt_pulver', g: 1 }, { sub: 'H2O', g: 999 }] },
    ghs: [],
    beskrivelse: 'Dypblå løsning som farger det meste. Redoksindikator i «blåflaske»-forsøket og farge for mikroskopi.', paaHylla: true,
  },
  {
    id: 'indigokarmin', formula: 'Na2C16H8N2O8S2', navn: 'dinatrium-indigotin-5,5′-disulfonat',
    trivial: ['indigokarmin', 'indigotin', 'E 132'], synonymer: ['indigo carmine', 'indigotine', 'E132', 'C16H8N2Na2O8S2'], cas: '860-22-0',
    fase: 's', tetthet: 1.6, Hf: -1785.2,
    klasse: ['indikator', 'organisk'], former: ['pulver'], farge: '#1b1f4b',
    aq: { stoich: { 'Na+': 2, 'indigokarmin-2': 1 }, s: [[20, 1.0], [25, 1.1]] },
    ghs: ['GHS07'], H: ['H302'], signal: 'Advarsel',
    beskrivelse: 'Mørkeblått pulver. Redoksindikator i «trafikklys»-forsøket, der glukose og oksygen skifter fargen mellom gul, rød og grønn. E 132.', paaHylla: true,
  },
  {
    id: 'krystallfiolett', formula: 'C25H30ClN3', navn: 'tris[4-(dimetylamino)fenyl]metyliumklorid',
    trivial: ['krystallfiolett', 'gentianafiolett', 'metylfiolett 10B'], synonymer: ['crystal violet', 'gentian violet', 'hexamethyl violet', 'metylfiolett'], cas: '548-62-9',
    fase: 's', tetthet: 1.19, smp: 210, Hf: 72.8,
    klasse: ['indikator', 'organisk'], former: ['pulver', 'krystaller'], farge: '#2b4a2c', etanol: 14,
    aq: { stoich: { 'krystallfiolett+': 1, 'Cl-': 1 }, s: [[20, 0.8], [25, 1.6]] },
    ghs: ['GHS05', 'GHS07', 'GHS08', 'GHS09'], H: ['H302', 'H318', 'H351', 'H410'], signal: 'Fare',
    beskrivelse: 'Mørkegrønt pulver som gir sterkt fiolett løsning. Avfarges av natriumhydroksid i en førsteordens reaksjon, og er gult i sterk syre.', paaHylla: true,
  },
  {
    id: 'briljantblatt', formula: 'Na2C37H34N2O9S3', navn: 'briljantblått FCF',
    trivial: ['blå matfarge', 'konditorfarge blå', 'E 133', 'blå konditorfarge'], synonymer: ['brilliant blue FCF', 'E133', 'blue 1', 'C37H34N2Na2O9S3'], cas: '3844-45-9',
    fase: 's', tetthet: 1.5, Hf: -1985.2,
    klasse: ['organisk'], former: ['pulver', 'granulat'], farge: '#14204f',
    aq: { stoich: { 'Na+': 2, 'briljantblatt-2': 1 }, s: [[20, 20]] },
    ghs: [],
    losning: { vanlige: [0.02, 0.01, 0.001] }, // dråpeflasker med konditorfarge har 1–3 % fargestoff
    beskrivelse: 'Mørkeblått pulver. Syntetisk matfarge E 133 i godteri og sportsdrikk, vanlig i kromatografi og spektrofotometri.', paaHylla: true,
  },
  {
    id: 'tartrazin', formula: 'Na3C16H9N4O9S2', navn: 'tartrazin',
    trivial: ['gul matfarge', 'E 102', 'gul konditorfarge'], synonymer: ['tartrazine', 'E102', 'yellow 5', 'C16H9N4Na3O9S2'], cas: '1934-21-0',
    fase: 's', tetthet: 1.5, Hf: -2425.3,
    klasse: ['organisk'], former: ['pulver', 'granulat'], farge: '#e08a10',
    aq: { stoich: { 'Na+': 3, 'tartrazin-3': 1 }, s: [[20, 14]] },
    ghs: [],
    losning: { vanlige: [0.02, 0.01, 0.001] }, // dråpeflasker med konditorfarge har 1–3 % fargestoff
    beskrivelse: 'Oransjegult pulver. Gul azofarge E 102 i brus og godteri.', paaHylla: true,
  },
  {
    id: 'allurarodt', formula: 'Na2C18H14N2O8S2', navn: 'allurarødt AC',
    trivial: ['rød matfarge', 'E 129', 'rød konditorfarge'], synonymer: ['allura red', 'E129', 'red 40', 'C18H14N2Na2O8S2'], cas: '25956-17-6',
    fase: 's', tetthet: 1.5, Hf: -1885.2,
    klasse: ['organisk'], former: ['pulver', 'granulat'], farge: '#8a1420',
    aq: { stoich: { 'Na+': 2, 'allurarodt-2': 1 }, s: [[20, 18], [25, 22.5]] },
    ghs: [],
    losning: { vanlige: [0.02, 0.01, 0.001] }, // dråpeflasker med konditorfarge har 1–3 % fargestoff
    beskrivelse: 'Mørkerødt pulver. Rød azofarge E 129 i godteri og brus.', paaHylla: true,
  },
  // Hf anslått
  {
    id: 'fluorescein', formula: 'C20H12O5', navn: 'fluorescein',
    trivial: ['uranin', 'sporstoff'], synonymer: ['uranine', 'resorcinolphthalein'], cas: '2321-07-5',
    fase: 's', tetthet: 1.6, smp: 317.5, Hf: -560,
    klasse: ['organisk'], former: ['pulver'], farge: '#c7481a', etanol: 2,
    aq: { stoich: { fluorescein: 1 }, logK: -4, dH: 20 },
    ghs: ['GHS07'], H: ['H319'], signal: 'Advarsel',
    beskrivelse: 'Oransjerødt pulver. Gir gulgrønn, sterkt fluorescerende løsning i basisk vann, og brukes til å spore vannstrømmer.', paaHylla: true,
  },
];
