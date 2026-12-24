/**
 * Mat, drikke og ting fra kjøkkenet og hagen. Sammensetningene er typiske verdier fra Matvaretabellen, Norges Bank (mynter),
 * pakningsvedlegg og sikkerhetsdatablad, avrundet. Hjelperne er de samme som i hverdag.ts.
 */
import type { Substance } from '../../../types.ts';
import { fast, vaeske, type Vare } from './vare.ts';

/** Syrlig saft av røde bær: antocyaniner, sukker, syre og litt kalium som holder pH rundt 3. */
const baersaft = (id: string, navn: string, trivial: string[], engelsk: string, farge: string, antocyanin: number, sukker: number, syre: number, mer: Vare['deler'] = [], tekst = ''): Substance => vaeske({
  id, navn, trivial, synonymer: [engelsk], farge, tetthet: +(1 + sukker * 4e-4).toFixed(3), klasse: ['indikator', 'husholdning'],
  deler: [{ sub: 'baerantocyanin_pulver', g: antocyanin }, { sub: 'flavonoid_pulver', g: +(antocyanin * 0.1).toFixed(3) }, { sub: 'glukose', g: sukker / 2 }, { sub: 'fruktose', g: sukker / 2 }, { sub: 'sitronsyre', g: syre }, { sub: 'KOH', g: +(syre * 0.11).toFixed(2) }, ...mer],
  beskrivelse: `Rød, syrlig saft. Fargestoffene er antocyaniner: røde i sterk syre, nesten fargeløse ved pH 4–6 og blå til grønne i base.${tekst}`,
});
/** 40 volumprosent alkohol er 316 g/L. */
const brennevin = (id: string, navn: string, trivial: string[], synonymer: string[], farge: string, kulor: number, beskrivelse: string): Substance => vaeske({
  id, navn: `${navn} (40 volumprosent)`, trivial: [navn, ...trivial], synonymer, farge, tetthet: 0.948, ghs: ['GHS02'], H: ['H226'], signal: 'Advarsel',
  deler: [{ sub: 'etanol', g: 316 }, ...(kulor ? [{ sub: 'sukkerkulor', g: kulor }] : [])], beskrivelse,
});
const melk = (id: string, navn: string, trivial: string[], engelsk: string, fett: number, kasein: number, laktose: number, tetthet: number, beskrivelse: string): Substance => vaeske({
  id, navn, trivial, synonymer: [engelsk], farge: fett > 100 ? '#fffbea' : '#fdfcf5', tetthet,
  deler: [{ sub: 'laktose', g: laktose }, { sub: 'kasein', g: kasein }, { sub: 'NaOH', g: +(kasein * 0.0322).toFixed(3) }, { sub: 'Na3sitrat_2H2O', g: +(kasein * 0.0963).toFixed(2) }, { sub: 'melkefett', g: fett }, { sub: 'proteinsalt', g: +(kasein * 0.33).toFixed(2) }, { sub: 'KCl', g: +(kasein * 0.037).toFixed(2) }, { sub: 'CaCl2', g: +(kasein * 0.0333).toFixed(2) }], beskrivelse,
});
const konditorfarge = (id: string, farge: string, hex: string, trivial: string[], deler: Vare['deler'], beskrivelse: string): Substance => vaeske({ id, navn: `${farge} konditorfarge`, trivial: [`${farge} matfarge`, ...trivial], synonymer: [], farge: hex, tetthet: 1.01, deler, beskrivelse });

// prettier-ignore
export const MATVARER: Substance[] = [
  // ---------------------------------------------------------------- safter, te og vin
  baersaft('tyttebaersaft', 'tyttebærsaft', ['tyttebær', 'tyttebærjuice'], 'lingonberry juice', '#7a0f22', 0.4, 90, 9, [{ sub: 'benzosyre', g: 0.6 }], ' Inneholder benzosyre, som gjør at bærene holder seg lenge.'),
  baersaft('ripssaft', 'ripssaft', ['rips', 'ripsgelé'], 'redcurrant juice', '#a01626', 0.2, 85, 10),
  baersaft('bringebaersaft', 'bringebærsaft', ['bringebær', 'bringebærsirup', 'rød saft', 'husholdningssaft'], 'raspberry juice', '#8f1027', 0.35, 90, 7),
  baersaft('kirsebaersaft', 'kirsebærsaft', ['kirsebær', 'kirsebærjuice', 'morellsaft'], 'cherry juice', '#5d0c20', 0.45, 110, 6),
  baersaft('jordbaersaft', 'jordbærsaft', ['jordbær', 'jordbærjuice'], 'strawberry juice', '#a81d2a', 0.2, 75, 6),
  baersaft('tranebaerjuice', 'tranebærjuice', ['tranebær', 'tranebærsaft'], 'cranberry juice', '#8f1524', 0.25, 110, 8),
  baersaft('druesaft', 'rød druesaft', ['druesaft', 'druejuice', 'rød druejuice', 'blå druer'], 'grape juice', '#4a0f2c', 0.35, 160, 1.5, [{ sub: 'vinsyre', g: 4.5 }, { sub: 'KOH', g: 0.7 }]),
  vaeske({
    id: 'hibiskuste', navn: 'hibiskuste', trivial: ['hibiskus', 'hibiskuste', 'nypete', 'rød urtete'], synonymer: ['hibiscus tea', 'karkade'], farge: '#7d0f2a', klasse: ['indikator', 'husholdning'],
    deler: [{ sub: 'baerantocyanin_pulver', g: 0.2 }, { sub: 'flavonoid_pulver', g: 0.03 }, { sub: 'sitronsyre', g: 1.2 }, { sub: 'KOH', g: 0.1 }],
    beskrivelse: 'Mørkerødt, syrlig trekk av hibiskusblomst. Antocyaninene blir blå og grønne med natron, og syra gir noen bobler. pH ca. 3.',
  }),
  vaeske({
    id: 'gronn_te', navn: 'grønn te', trivial: ['grønn te', 'grønnte'], synonymer: ['green tea'], farge: '#d9d37a',
    deler: [{ sub: 'polyfenolbrun', g: 0.012 }, { sub: 'flavonoid_pulver', g: 0.05 }, { sub: 'gallussyre', g: 0.7 }, { sub: 'koffein', g: 0.15 }, { sub: 'KOH', g: 0.215 }],
    beskrivelse: 'Blekt gulgrønt trekk av teblader som ikke er gjæret. Har mer garvestoff og mindre farge enn svart te, og gir blåsvart farge med jernsalter.',
  }),
  vaeske({
    id: 'hvitvin', navn: 'hvitvin (12 volumprosent)', trivial: ['hvitvin'], synonymer: ['white wine'], farge: '#f2e7a8', tetthet: 0.991,
    deler: [{ sub: 'etanol', g: 94.7 }, { sub: 'glyserol', g: 6 }, { sub: 'vinsyre', g: 3.5 }, { sub: 'eplesyre', g: 2.5 }, { sub: 'glukose', g: 2 }, { sub: 'fruktose', g: 2 }, { sub: 'KOH', g: 0.95 }, { sub: 'sukkerkulor', g: 0.06 }],
    beskrivelse: 'Lysegul og sur vin med omtrent 12 volumprosent etanol. pH ca. 3,2.',
  }),
  vaeske({
    id: 'musserende_vin', navn: 'musserende vin (12 volumprosent)', trivial: ['musserende vin', 'champagne', 'sjampanje', 'prosecco', 'cava'], synonymer: ['sparkling wine'], farge: '#f4ebb8', tetthet: 0.992,
    deler: [{ sub: 'etanol', g: 94.7 }, { sub: 'glyserol', g: 6 }, { sub: 'vinsyre', g: 3.5 }, { sub: 'eplesyre', g: 2 }, { sub: 'fruktose', g: 9 }, { sub: 'KOH', g: 0.85 }, { sub: 'CO2', g: 9 }, { sub: 'sukkerkulor', g: 0.05 }],
    beskrivelse: 'Lysegul vin med karbondioksid fra en ny gjæring i flaska. Bobler lenge i glasset.',
  }),
  vaeske({
    id: 'ol', navn: 'øl (4,7 volumprosent)', trivial: ['øl', 'pils', 'pilsner', 'lettøl'], synonymer: ['beer', 'lager'], farge: '#d99a2b', tetthet: 1.008,
    deler: [{ sub: 'etanol', g: 37 }, { sub: 'dekstrin', g: 25 }, { sub: 'maltose', g: 3 }, { sub: 'melkesyre', g: 0.6 }, { sub: 'sitronsyre', g: 0.2 }, { sub: 'KOH', g: 0.4 }, { sub: 'CO2', g: 5 }, { sub: 'sukkerkulor', g: 0.25 }],
    beskrivelse: 'Gyllen, gjæret drikk av malt med omtrent 4,7 volumprosent etanol og karbondioksid. pH ca. 4,3.',
  }),
  brennevin('vodka', 'vodka', ['brennevin', 'akevitt'], ['spirits'], '#ffffff', 0, 'Fargeløst brennevin av etanol og vann. Dampen tar først fyr når væsken er rundt 26 °C.'),
  brennevin('konjakk', 'konjakk', ['brandy', 'cognac'], ['brandy'], '#b8691c', 0.9, 'Gyllenbrunt brennevin av destillert vin. Må varmes litt før dampen tar fyr, slik man gjør når man flamberer.'),
  brennevin('whisky', 'whisky', ['whiskey', 'bourbon'], ['whiskey'], '#c47c28', 0.7, 'Gyllenbrunt brennevin av korn, lagret på eikefat.'),
  // Kinin: 83 mg/L er grensen i USA, og europeisk tonic har 60–100 mg/L (Methods Protoc. 8 (2025) 5)
  vaeske({
    id: 'tonic', navn: 'tonic', trivial: ['tonic', 'tonic water', 'tonicvann', 'kininvann', 'indian tonic', 'schweppes'], synonymer: ['tonic water'], farge: '#ffffff', tetthet: 1.032,
    deler: [{ sub: 'kinin', g: 0.07 }, { sub: 'sakkarose', g: 80 }, { sub: 'sitronsyre', g: 4 }, { sub: 'CO2', g: 6.5 }],
    beskrivelse: 'Klar, bitter brus med kinin. Kininet lyser blått under UV-lampa. pH ca. 2,5.',
  }),
  // ---------------------------------------------------------------- meieri og mat
  melk('helmelk', 'helmelk (3,5 % fett)', ['helmelk', 'h-melk'], 'whole milk', 36, 27, 47, 1.031, 'Hvit emulsjon av fettdråper og proteinmiceller i vann, med 3,5 % fett. Skiller seg i ostemasse og myse når pH synker mot 4,6.'),
  melk('skummetmelk', 'skummet melk (0,1 % fett)', ['skummet melk', 'skummetmelk', 'skummamelk'], 'skimmed milk', 1, 28, 48, 1.035, 'Hvit, litt blålig melk nesten uten fett. Kaseinet er like mye som i helmelk, så den skiller seg like godt med syre.'),
  melk('flote', 'fløte (35 % fett)', ['fløte', 'kremfløte'], 'cream', 350, 17, 31, 0.997, 'Tykk, gulhvit emulsjon med 35 % melkefett. Lettere enn melk og legger seg øverst når rå melk står.'),
  melk('matflote', 'matfløte (18 % fett)', ['matfløte', 'lettfløte'], 'cooking cream', 182, 26, 39, 1.012, 'Gulhvit emulsjon med 18 % melkefett.'),
  melk('kaffeflote', 'kaffefløte (10 % fett)', ['kaffefløte'], 'coffee cream', 102, 30, 42, 1.024, 'Hvit emulsjon med 10 % melkefett.'),
  vaeske({
    id: 'romme', navn: 'rømme (35 % fett)', trivial: ['rømme', 'seterrømme', 'lettrømme', 'crème fraîche'], synonymer: ['sour cream'], farge: '#fffbea', tetthet: 0.99,
    deler: [{ sub: 'melkefett', g: 345 }, { sub: 'kasein', g: 17, form: 'bunnfall' }, { sub: 'laktose', g: 26 }, { sub: 'melkesyre', g: 6 }, { sub: 'NaOH', g: 1.15 }, { sub: 'proteinsalt', g: 5.6 }, { sub: 'KCl', g: 0.6 }, { sub: 'CaCl2', g: 0.6 }],
    beskrivelse: 'Fløte som melkesyrebakterier har surnet til pH ca. 4,5. Kaseinet har klumpet seg, så den er tykk.',
  }),
  vaeske({
    id: 'tomatjuice', navn: 'tomatjuice', trivial: ['tomatsaft', 'tomatjuice', 'tomat', 'tomatpuré', 'hermetiske tomater'], synonymer: ['tomato juice'], farge: '#c5281a', tetthet: 1.02,
    deler: [{ sub: 'lykopen', g: 0.1 }, { sub: 'glukose', g: 13 }, { sub: 'fruktose', g: 14 }, { sub: 'sitronsyre', g: 4 }, { sub: 'NaCl', g: 5 }, { sub: 'KOH', g: 1.6 }, { sub: 'askorbinsyre', g: 0.15 }],
    beskrivelse: 'Tykk, rød juice med fargestoffet lykopen i fruktkjøttet. Bromvann gir regnbuefarger i den. pH ca. 4,2.',
  }),
  vaeske({
    id: 'ketchup', navn: 'ketchup', trivial: ['ketsjup', 'tomatketchup'], synonymer: ['tomato ketchup'], farge: '#a81e12', tetthet: 1.14,
    deler: [{ sub: 'lykopen', g: 0.2 }, { sub: 'sakkarose', g: 80 }, { sub: 'glukose', g: 80 }, { sub: 'fruktose', g: 80 }, { sub: 'etansyre', g: 11 }, { sub: 'NaCl', g: 24 }, { sub: 'sitronsyre', g: 5 }, { sub: 'KOH', g: 2.5 }],
    beskrivelse: 'Tykk, rød saus av tomat, eddik, sukker og salt. Syra og saltet kan løse belegget på en kobbermynt. pH ca. 3,8.',
  }),
  vaeske({
    id: 'sennep', navn: 'sennep', trivial: ['sennep', 'pølsesennep'], synonymer: ['mustard'], farge: '#d6a11a', tetthet: 1.1, klasse: ['indikator', 'husholdning'],
    deler: [{ sub: 'krydderpulver', g: 130, form: 'pulver' }, { sub: 'kurkumin', g: 0.5, form: 'pulver' }, { sub: 'etansyre', g: 20 }, { sub: 'NaCl', g: 25 }, { sub: 'sakkarose', g: 60 }],
    beskrivelse: 'Gul saus av malte sennepsfrø, eddik og gurkemeie. Gurkemeien blir rødbrun i base.',
  }),
  // Kalsium-kaliumsaltet av parakasein. Løpeenzymet kløyver κ-kaseinet, og kalsium binder micellene sammen (Lucey, Handbook of Food Protein Chemistry)
  {
    id: 'parakasein', formula: 'CaK2(C119H185N32O37P)2', navn: 'ostemasse (parakasein)', trivial: ['hvit ost', 'cottage cheese'], synonymer: ['cheese curd', 'paracasein'], fase: 's', tetthet: 1.1, Hf: -26050,
    klasse: ['biomolekyl', 'husholdning'], former: ['bunnfall', 'biter'], farge: '#fffdf0', ghs: [],
    beskrivelse: 'Hvit, blank masse av protein og kalsium som holder på fett og vann. Dannes når løpe eller syre får melk til å stivne.', paaHylla: false,
  },
  {
    id: 'ost', formula: 'C10H18O4', navn: 'ost', trivial: ['gulost', 'hvitost', 'norvegia', 'jarlsberg', 'parmesan'], synonymer: ['cheese'], fase: 's', tetthet: 1.09, Hf: -1000,
    klasse: ['biomolekyl', 'husholdning'], former: ['biter'], farge: '#f3d568', brenner: { Tign: 400, flamme: 'gul og sotende', flammepunkt: 280 }, ghs: [],
    beskrivelse: 'Halvfast ost av melkeprotein og fett. Løser seg ikke i vann. Formelen er et gjennomsnitt av innholdet.', paaHylla: true,
  },
  // Smeltevarme og smelteområde: Walstra m.fl., Dairy Science and Technology (2006). Formelen svarer til den gjennomsnittlige molarmassen
  {
    id: 'smor', formula: 'C45H86O6', navn: 'smør', trivial: ['meierismør', 'smørfett', 'klaret smør'], synonymer: ['butter', 'butterfat'], fase: 's', tetthet: 0.91, smp: 34, Hf: -2176, dHfus: 55,
    klasse: ['organisk', 'husholdning'], former: ['klump', 'biter'], farge: '#f6dd82', org: 'fri', brenner: { Tign: 400, flamme: 'gul og sotende', flammepunkt: 280 }, ghs: [],
    beskrivelse: 'Gult fett som smelter ved 32–36 °C og flyter på vann. Regnes her som rent fett. Ekte smør har også omtrent 16 % vann.', paaHylla: true,
  },
  // Løpe fra apoteket er stilt inn på omtrent 1 : 10 000. Mengden enzym er regnet som g kymosin
  vaeske({
    id: 'osteloype', navn: 'osteløpe', trivial: ['løpe', 'osteløpe', 'løype', 'ysteløpe', 'løpeenzym', 'flytende løpe'], synonymer: ['rennet', 'chymosin'], farge: '#e9d9a6', tetthet: 1.08,
    deler: [{ sub: 'kymosin', g: 1 }, { sub: 'NaCl', g: 160 }],
    beskrivelse: 'Lysebrun saltlake med enzymet kymosin. Et par dråper får en desiliter lunken melk til å stivne på et kvarter, uten at pH endrer seg.',
  }),
  {
    id: 'kymosin', formula: 'C1590H2430N400O518S13', navn: 'kymosin', trivial: ['rennin'], synonymer: ['chymosin'], fase: 's', tetthet: 1.35, Hf: -160000,
    klasse: ['biomolekyl'], former: ['pulver'], farge: '#efe6cc', aq: { stoich: { kymosin: 1 }, s: [[20, 5]] }, ghs: ['GHS08'], H: ['H334'], signal: 'Fare',
    beskrivelse: 'Enzymet i løpe. Kløyver melkeproteinet kasein på ett bestemt sted, så melka stivner.', paaHylla: false,
  },
  // Skallet er hardt sukker med et ru lag av gummi arabicum; ujevnhetene er noen mikrometer (Coffey, Am. J. Phys. 76 (2008) 551)
  fast({
    id: 'mentos', navn: 'Mentos (pastill)', trivial: ['mentos', 'mentospastill', 'peppermyntepastill', 'mint mentos'], synonymer: ['mint candy'], farge: '#ffffff', tetthet: 1.5, former: ['biter'],
    deler: [{ sub: 'sakkarose', g: 72 }, { sub: 'glukose', g: 22 }, { sub: 'gummi_arabicum', g: 6 }],
    beskrivelse: 'Hvit pastill på 2,7 g med en ru overflate full av mikroskopiske groper. Gropene gir karbondioksidet i brus et sted å danne bobler, så brusen spruter opp.',
  }),
  {
    id: 'gummi_arabicum', formula: 'C6H10O5', navn: 'gummi arabicum', trivial: [], synonymer: ['gum arabic', 'E414'], fase: 's', tetthet: 1.4, Hf: -963, klasse: ['biomolekyl'], former: ['biter', 'pulver'], farge: '#fbf8ee', ghs: [],
    beskrivelse: 'Tørket plantesaft av akasie. Brukes som ru overflate på drops og som lim på frimerker.', paaHylla: false,
  },
  // ---------------------------------------------------------------- tusj, blekk og konditorfarge
  konditorfarge('gronn_konditorfarge', 'grønn', '#1f7a2e', ['grønn tusj'], [{ sub: 'tartrazin', g: 8 }, { sub: 'briljantblatt', g: 3 }], 'Mørkegrønn løsning av et gult og et blått fargestoff. Kromatografi skiller dem.'),
  konditorfarge('oransje_konditorfarge', 'oransje', '#d9661a', ['oransje tusj'], [{ sub: 'tartrazin', g: 8 }, { sub: 'allurarodt', g: 2.5 }], 'Oransje løsning av et gult og et rødt fargestoff. Kromatografi skiller dem.'),
  konditorfarge('lilla_konditorfarge', 'lilla', '#5a2a86', ['fiolett konditorfarge', 'lilla tusj'], [{ sub: 'allurarodt', g: 6 }, { sub: 'briljantblatt', g: 2 }], 'Lilla løsning av et rødt og et blått fargestoff. Kromatografi skiller dem.'),
  vaeske({
    id: 'svart_tusj', navn: 'svart tusj (vannløselig)', trivial: ['svart tusj', 'tusj', 'tusjpenn', 'svart tusjpenn', 'svart filtpenn', 'svart konditorfarge', 'svart matfarge', 'svart blekk'], synonymer: ['black ink', 'black marker'], farge: '#14101a', tetthet: 1.03,
    deler: [{ sub: 'briljantblatt', g: 6 }, { sub: 'allurarodt', g: 9 }, { sub: 'tartrazin', g: 9 }, { sub: 'etan-1,2-diol', g: 80 }],
    beskrivelse: 'Svart blekk som er en blanding av et blått, et rødt og et gult fargestoff. På kromatografipapir skiller de seg.',
  }),
  vaeske({
    id: 'blekk', navn: 'blått blekk', trivial: ['blekk', 'fyllepennblekk', 'blå tusj', 'penneblekk'], synonymer: ['blue ink'], farge: '#1b2f9a', tetthet: 1.01,
    deler: [{ sub: 'briljantblatt', g: 5 }, { sub: 'allurarodt', g: 1 }, { sub: 'glyserol', g: 30 }],
    beskrivelse: 'Vannløselig, blått blekk til fyllepenn. Fargestoffet er bygd som briljantblått.',
  }),
  // ---------------------------------------------------------------- hage, vask og hudpleie
  // 0,42 mbar CO₂ gir 1,4·10⁻⁵ mol/L og pH 5,6
  vaeske({
    id: 'regnvann', navn: 'regnvann', trivial: ['regnvann', 'regn', 'rent regnvann', 'snøvann', 'smeltevann'], synonymer: ['rain water'], farge: '#ffffff', tetthet: 0.998,
    deler: [{ sub: 'CO2', g: 0.00062 }, { sub: 'NaCl', g: 0.003 }],
    beskrivelse: 'Nesten rent vann med karbondioksid fra lufta og litt havsalt. pH ca. 5,6. Regn med lavere pH kalles sur nedbør.',
  }),
  fast({
    id: 'hagekalk', navn: 'hagekalk', trivial: ['kalksteinsmel', 'plenkalk', 'jordbrukskalk', 'kalkmel', 'grovkalk', 'kalk til hagen'], synonymer: ['garden lime', 'agricultural lime'], farge: '#e4e2dc', tetthet: 2.7, former: ['pulver', 'granulat'],
    deler: [{ sub: 'CaCO3', g: 90 }, { sub: 'MgCO3', g: 5 }, { sub: 'SiO2', g: 5 }],
    beskrivelse: 'Lysegrå, finmalt kalkstein som hever pH i sur jord og i sure vann. Bruser med syre.',
  }),
  // Skurekrem har omtrent 35 % kalkmel, og brusing med eddik viser det
  vaeske({
    id: 'skurekrem', navn: 'skurekrem', trivial: ['jif', 'cif', 'jif skurekrem', 'skuremiddel'], synonymer: ['cream cleanser', 'scouring cream'], farge: '#fdfdfa', tetthet: 1.35, ghs: ['GHS07'], H: ['H319'], signal: 'Advarsel',
    deler: [{ sub: 'CaCO3', g: 470, form: 'pulver' }, { sub: 'natriumdodekylsulfat', g: 40 }, { sub: 'Na2CO3', g: 12 }],
    beskrivelse: 'Tykk, hvit krem med omtrent en tredel finmalt kalk som sliper, såpestoff og litt soda. Kalken bruser med eddik. pH ca. 10,5.',
  }),
  // Robie og Hemingway (USGS Bull. 2131, 1995): talk ΔHf = −5900 kJ/mol
  {
    id: 'talkum', formula: 'Mg3Si4O10(OH)2', navn: 'talkum', trivial: ['talkum', 'talk', 'babypudder', 'babypulver', 'talkumpudder'], synonymer: ['talc', 'baby powder', 'talcum'], cas: '14807-96-6', fase: 's', tetthet: 2.75, smp: 1500, Hf: -5900,
    klasse: ['husholdning', 'salt'], former: ['pulver'], farge: '#fbfaf7', ghs: [],
    beskrivelse: 'Mykt, hvitt pulver av et magnesiumsilikat. Løser seg ikke i vann, og verken syre eller base biter på det. Skyver vann fra seg.', paaHylla: true,
  },
  // ---------------------------------------------------------------- tabletter
  fast({
    id: 'syrenoytraliserende', navn: 'syrenøytraliserende tablett', trivial: ['titralac', 'rennie', 'balancid', 'link', 'tums', 'syrenøytraliserende', 'halsbrannstablett', 'magetablett', 'antacid', 'syrenøytraliserende tabletter'], synonymer: ['antacid tablet', 'antacid'], farge: '#ffffff', tetthet: 1.6, former: ['biter', 'pulver'],
    deler: [{ sub: 'CaCO3', g: 52 }, { sub: 'MgCO3', g: 5 }, { sub: 'sakkarose', g: 40 }, { sub: 'stivelse', g: 3 }],
    beskrivelse: 'Tyggetablett på 1,3 g med 0,68 g kalsiumkarbonat, som i Rennie. Bruser med syre og nøytraliserer omtrent 15 mmol. Merkene har litt ulikt innhold.',
  }),
  // Alginat 250 mg, natron 133,5 mg og kalsiumkarbonat 80 mg per tablett
  fast({
    id: 'gaviscon', navn: 'Gaviscon (tyggetablett)', trivial: ['gaviscon', 'galieve'], synonymer: ['alginate antacid'], farge: '#ffffff', tetthet: 1.5, former: ['biter', 'pulver'],
    deler: [{ sub: 'natriumalginat', g: 20 }, { sub: 'NaHCO3', g: 10.7 }, { sub: 'CaCO3', g: 6.4 }, { sub: 'sakkarose', g: 62.9 }],
    beskrivelse: 'Tyggetablett med natriumalginat, natron og kalk. I magesyra blir alginatet til en gelé som flyter opp på karbondioksidboblene.',
  }),
  // ---------------------------------------------------------------- metallting
  fast({
    id: 'hermetikkboks', navn: 'hermetikkboks (fortinnet stål)', trivial: ['hermetikkboks', 'blikkboks', 'blikk', 'konservesboks', 'boks av blikk', 'stålboks'], synonymer: ['tin can', 'tinplate'], farge: '#b9bcbd', tetthet: 7.8, klasse: ['metall'], former: ['plate'],
    deler: [{ sub: 'Fe', g: 99.7, form: 'plate' }, { sub: 'Sn', g: 0.3, form: 'belegg', paa: 'Fe' }],
    beskrivelse: 'Stålblikk med et tynt lag tinn som hindrer rust. Magnetisk, i motsetning til en brusboks av aluminium.',
  }),
  // Fersk gjær er 70 % vann, så 50 g fersk gjær svarer til 15 g tørrgjær (Felleskjøpet og bakeoppskrifter: 50 g fersk ≈ 11–17 g tørr)
  vaeske({
    id: 'fersk_gjaer', navn: 'fersk gjær', trivial: ['fersk gjær', 'pressgjær', 'gjærklump', 'ferskgjær'], synonymer: ['fresh yeast', 'compressed yeast'], farge: '#e8dcbe', tetthet: 1.1, fase: 's', former: ['klump', 'biter'],
    deler: [{ sub: 'gjaer', g: 330, form: 'klump' }],
    beskrivelse: 'Lysebrun, fuktig gjærklump med omtrent 70 % vann. 50 g fersk gjær svarer til 15 g tørrgjær.',
  }),
];
