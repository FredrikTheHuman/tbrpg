/**
 * Flere varer fra kjøkkenet og apoteket, og stoffene de trenger: proteinenes syregrupper, bærfarge, anisolje og sulfaminsyre.
 * Innholdet er typiske verdier fra Matvaretabellen og varedeklarasjoner, avrundet.
 */
import type { Substance } from '../../../types.ts';
import { fast, vaeske } from './vare.ts';

const SKJULT = { trivial: [] as string[], synonymer: [] as string[], fase: 's', former: ['pulver'], ghs: [], paaHylla: false } satisfies Partial<Substance>;
const DYRKET = { klasse: ['husholdning'], former: ['biter'] } satisfies Partial<Substance>;

// prettier-ignore
export const HVERDAG_FLERE: Substance[] = [
  // ---------------------------------------------------------------- protein
  {
    ...SKJULT, id: 'proteinsalt', formula: 'K5C36H51N8O20', navn: 'syregrupper på protein (kaliumsalt)', tetthet: 1.35, Hf: -5427, klasse: ['biomolekyl'], farge: '#fbf4dc',
    aq: { stoich: { 'proteinbuffer-3': 2, 'H+': 1, 'K+': 5 }, fri: true, k: 0.02 }, beskrivelse: 'Sidekjedene som gjør at protein tar opp syre. Regnet for seg, så pH endrer seg like langsomt som i ekte melk, egg og mel.',
  },
  {
    ...SKJULT, id: 'proteinsyre', formula: 'C18H28N4O10', navn: 'syregrupper på protein (sur form)', tetthet: 1.35, Hf: -2092, klasse: ['biomolekyl'], farge: '#fbf4dc',
    aq: { stoich: { 'proteinbuffer-3': 1, 'H+': 3 }, fri: true, k: 0.02 }, beskrivelse: 'Sidekjedene på protein i sur form.',
  },
  {
    ...SKJULT, id: 'natriumkaseinat', formula: 'Na2C119H185N32O37P', navn: 'natriumkaseinat', tetthet: 1.35, Hf: -12980, klasse: ['biomolekyl'], farge: '#fffdf4', trivial: ['kaseinat'], synonymer: ['sodium caseinate'],
    aq: { stoich: { 'kasein-2': 1, 'Na+': 2 }, s: [[0, 25], [20, 30], [60, 40]], feller: false, k: 0.03 }, beskrivelse: 'Kasein som er gjort løselig med lut. Tørket melk har kaseinet i denne formen.', paaHylla: true,
  },
  {
    ...SKJULT, id: 'soyaprotein', formula: 'C119H187N32O37S', navn: 'soyaprotein', tetthet: 1.35, Hf: -12200, klasse: ['biomolekyl'], former: ['bunnfall', 'klump', 'pulver'], farge: '#fbf6e2',
    aq: { stoich: { 'soyaprotein-2': 1, 'H+': 2 }, logK: -12.8, dH: 0, k: 0.02, tau: 3 }, beskrivelse: 'Hvit masse som skiller seg ut når soyamelk får syre.',
  },
  // Tofu: ioner med ladning 2+ binder proteinkjedene sammen. log K er anslag som gir ostemasse ved 0,02–0,03 mol/L salt, som i oppskriftene
  ...([['Mg', 'Mg+2', 'magnesium', -4.6], ['Ca', 'Ca+2', 'kalsium', -5]] as const).map(([e, ion, navn, logK]): Substance => ({
    ...SKJULT, id: `soyaprotein_${e}`, formula: `${e}C119H185N32O37S`, navn: `soyaprotein med ${navn}ioner (tofu)`, tetthet: 1.1, Hf: e === 'Mg' ? -12640 : -12715, klasse: ['biomolekyl'], former: ['bunnfall', 'klump'], farge: '#fbf6e2',
    aq: { stoich: { 'soyaprotein-2': 1, [ion]: 1 }, logK, dH: -25, k: 0.005, tau: 6 }, beskrivelse: `Myk, hvit masse. ${navn[0].toUpperCase() + navn.slice(1)}ionene holder proteinkjedene sammen.`,
  })),
  fast({
    id: 'torrmelk', navn: 'tørrmelk (skummet)', trivial: ['tørrmelk', 'melkepulver', 'skummetmelkpulver', 'skummet melkepulver', 'helmelkpulver'], synonymer: ['milk powder', 'dried milk'], farge: '#fdf9ea', romvekt: 0.5, tetthet: 1.45,
    deler: [{ sub: 'laktose', g: 52 }, { sub: 'natriumkaseinat', g: 28 }, { sub: 'proteinsalt', g: 8.8 }, { sub: 'Na3sitrat_2H2O', g: 2.8 }, { sub: 'KCl', g: 1.6 }, { sub: 'CaCl2_2H2O', g: 1.3 }, { sub: 'melkefett', g: 1 }, { sub: 'H2O', g: 3.7 }],
    beskrivelse: 'Skummet melk der vannet er tørket bort. Har omtrent 52 % melkesukker og 36 % protein. Løst i ti ganger så mye vann blir den vanlig melk, og med syre skiller den seg i ostemasse og myse.',
  }),
  vaeske({
    id: 'soyamelk', navn: 'soyamelk', trivial: ['soyadrikk', 'soyadrikke'], synonymer: ['soy milk', 'soya milk'], farge: '#f7efd9', tetthet: 1.025,
    deler: [{ sub: 'soyaprotein', g: 33 }, { sub: 'NaOH', g: 1.05 }, { sub: 'proteinsalt', g: 4 }, { sub: 'melkefett', g: 18 }, { sub: 'sakkarose', g: 9 }, { sub: 'KCl', g: 1.2 }],
    beskrivelse: 'Hvit væske av kokte, malte soyabønner med 3–4 % protein og 2 % fett. Bittersalt eller kalsiumsalt i varm soyamelk får proteinet til å skille seg ut. Presset sammen er det tofu.',
  }),
  // ---------------------------------------------------------------- egg, kokt mat og frukt
  fast({
    id: 'kokt_potet', navn: 'kokt potet', trivial: ['kokte poteter', 'kokt potetbit', 'potetmos', 'bakt potet', 'stekt potet'], synonymer: ['boiled potato', 'cooked potato'], farge: '#f3e3a3', former: ['biter'], tetthet: 1.08, stykk: 100, klasse: ['husholdning'],
    deler: [{ sub: 'kokt_plantevev', g: 85 }, { sub: 'stivelse', g: 15, form: 'biter' }],
    beskrivelse: 'Potet kokt mør. Varmen har ødelagt enzymet katalase, så hydrogenperoksid bobler ikke. Stivelsen blir blåsvart med jod.',
  }),
  fast({
    id: 'kokt_lever', navn: 'kokt lever', trivial: ['stekt lever'], synonymer: ['cooked liver'], farge: '#8a6a58', former: ['biter'], tetthet: 1.06, stykk: 5, klasse: ['husholdning'],
    deler: [{ sub: 'kokt_plantevev', g: 100 }],
    beskrivelse: 'Lever som er varmet gjennom. Enzymet katalase er ødelagt, så hydrogenperoksid bobler ikke slik det gjør med rå lever.',
  }),
  {
    ...SKJULT, id: 'kokt_plantevev', formula: 'C6H10O5·30H2O', navn: 'kokt vev', former: ['biter'], klasse: ['biomolekyl'], tetthet: 1.06, Hf: -9530, farge: '#f3e3a3', beskrivelse: 'Kokte celler med vann. Enzymene er ødelagt.',
  },
  ...([
    ['ananas', 'fersk ananas', ['ananas', 'ananasbit', 'ananasskive', 'ananasring', 'rå ananas'], 'pineapple', '#f2d455', 60, 0.05, 0.9, 'Gul frukt med 13 % sukker. Enzymet bromelain klipper opp protein, så gelé med fersk ananas stivner ikke. En skive veier omtrent 60 g.'],
    ['kiwi', 'fersk kiwi', ['kiwi', 'kiwifrukt', 'kiwiskive', 'papaya', 'fersk papaya'], 'kiwi fruit', '#8fae3a', 60, 0.04, 1.2, 'Grønn frukt med 9 % sukker. Enzymet aktinidin klipper opp protein, så gelé med fersk kiwi stivner ikke.'],
    ['hermetisk_ananas', 'hermetisk ananas', ['ananas på boks', 'ananas i boks', 'kokt ananas', 'ananas fra boks'], 'canned pineapple', '#f0cf5c', 60, 0, 0.6, 'Ananas som er varmet opp i boksen. Enzymet er ødelagt, så gelé med hermetisk ananas stivner som vanlig.'],
  ] as [string, string, string[], string, string, number, number, number, string][]).map(([id, navn, trivial, engelsk, farge, stykk, enzym, syre, beskrivelse]) => fast({
    ...DYRKET, id, navn, trivial, synonymer: [engelsk], farge, tetthet: 0.98, stykk,
    deler: [{ sub: 'fruktkjott', g: +(87 - enzym - syre).toFixed(3) }, { sub: 'sakkarose', g: 7 }, { sub: 'glukose', g: 3 }, { sub: 'fruktose', g: 3 }, { sub: 'sitronsyre', g: syre }, ...(enzym ? [{ sub: 'bromelain', g: enzym }] : [])], beskrivelse,
  })),
  {
    ...SKJULT, id: 'fruktkjott', formula: 'C6H10O5·80H2O', navn: 'fruktkjøtt', former: ['biter'], klasse: ['biomolekyl'], tetthet: 0.98, Hf: -23829, farge: '#f2d98a', beskrivelse: 'Celler med vann og fiber.',
  },
  vaeske({
    id: 'ananasjuice', navn: 'ananasjuice (kartong)', trivial: ['ananasjuice', 'ananassaft'], synonymer: ['pineapple juice'], farge: '#f0cf5c', tetthet: 1.052,
    deler: [{ sub: 'sakkarose', g: 62 }, { sub: 'glukose', g: 30 }, { sub: 'fruktose', g: 30 }, { sub: 'sitronsyre', g: 7.5 }, { sub: 'eplesyre', g: 1.5 }, { sub: 'KOH', g: 1.9 }, { sub: 'karotenemulsjon', g: 0.12 }],
    beskrivelse: 'Gul, uklar juice. Juicen er varmebehandlet, så enzymet bromelain er ødelagt og gelé stivner. Vil du se enzymet virke, må ananasen være fersk. pH ca. 3,5.',
  }),
  {
    ...SKJULT, id: 'bromelain', formula: 'C1050H1610N290O310S11', navn: 'proteinspaltende fruktenzym (bromelain)', tetthet: 1.35, Hf: -108000, klasse: ['biomolekyl'], farge: '#efe6cf',
    aq: { stoich: { bromelain: 1 }, s: [[20, 5]] }, beskrivelse: 'Enzym fra ananas som klipper opp protein. Aktinidin fra kiwi og papain fra papaya virker på samme måte.',
  },
  // Rabarbra: omtrent 0,5 % oksalsyre og 1,2 % eplesyre (Matvaretabellen, NIH oksalattabell)
  fast({
    ...DYRKET, id: 'rabarbra', navn: 'rabarbra', trivial: ['rabarbrastilk', 'rabarbrabit'], synonymer: ['rhubarb'], farge: '#c9606a', tetthet: 0.95, stykk: 50,
    deler: [{ sub: 'fruktkjott', g: 97 }, { sub: 'eplesyre', g: 1.5 }, { sub: 'oksalsyre', g: 0.4 }, { sub: 'glukose', g: 1.1 }],
    beskrivelse: 'Sur stilk med omtrent 1,5 % eplesyre og 0,4 % oksalsyre. Oksalsyra feller kalsium som hvitt kalsiumoksalat og løser belegg av metalloksid i kjeler.',
  }),
  vaeske({
    id: 'rabarbrasaft', navn: 'rabarbrasaft (usøtet)', trivial: ['rabarbrasaft', 'rabarbrajuice'], synonymer: ['rhubarb juice'], farge: '#e3909a', tetthet: 1.02, klasse: ['husholdning'],
    deler: [{ sub: 'baerantocyanin_pulver', g: 0.05 }, { sub: 'glukose', g: 10 }, { sub: 'eplesyre', g: 13 }, { sub: 'oksalsyre', g: 3 }, { sub: 'KOH', g: 3.2 }],
    beskrivelse: 'Lys rød, sur saft med eplesyre og omtrent 3 g oksalsyre per liter. Kalsiumsalter gir hvitt, grumsete kalsiumoksalat. pH ca. 3,2.',
  }),
  // ---------------------------------------------------------------- fargestoffer fra planter
  {
    ...SKJULT, id: 'baerantocyanin_pulver', formula: 'C21H21ClO11', navn: 'antocyanin fra bær (cyanidinglukosid)', trivial: ['bærantocyanin'], synonymer: ['cyanidin-3-glucoside', 'kuromanin'], cas: '7084-24-4', tetthet: 1.6, Hf: -1860, klasse: ['indikator', 'biomolekyl'], farge: '#5a0f22',
    aq: { stoich: { baerantocyanin: 1, 'Cl-': 1, 'H+': 1 }, h2o: -1, fri: true }, beskrivelse: 'Mørkerødt fargestoff i bær, druer og hibiskus.',
  },
  {
    ...SKJULT, id: 'ternatin_pulver', formula: 'C33H40O21', navn: 'ternatin', synonymer: ['ternatin'], tetthet: 1.5, Hf: -3000, klasse: ['indikator', 'biomolekyl'], farge: '#1f2a7a',
    aq: { stoich: { ternatin: 1 }, fri: true }, beskrivelse: 'Blått fargestoff fra blomstene til blå erteblomst.',
  },
  vaeske({
    id: 'erteblomstte', navn: 'te av blå erteblomst', trivial: ['erteblomstte', 'erteblomst-te', 'blå erteblomst-te', 'blå erteblomstte', 'blå te', 'blåerteblomst-te', 'sommerfuglertete'], synonymer: ['butterfly pea tea', 'butterfly pea flower tea', 'butterfly pea', 'blue tea'], farge: '#2b3fa0', klasse: ['indikator', 'husholdning'],
    deler: [{ sub: 'ternatin_pulver', g: 0.1 }, { sub: 'proteinsalt', g: 0.05 }],
    beskrivelse: 'Klar, blå te av tørkede blomster (Clitoria ternatea). Sitronsaft gjør den fiolett og rosa, og natron gjør den blågrønn.',
  }),
  {
    ...SKJULT, id: 'feofytin', formula: 'C55H74N4O5', navn: 'feofytin a', synonymer: ['pheophytin a'], cas: '603-17-8', tetthet: 1.07, Hf: -1040, klasse: ['organisk', 'biomolekyl'], farge: '#4a4426', org: 1, etanol: 1,
    aq: { stoich: { feofytin: 1 }, s: [[20, 1e-5]], feller: false }, beskrivelse: 'Klorofyll uten magnesium. Olivenbrunt, som kokte grønnsaker.',
  },
  {
    ...SKJULT, id: 'lutein', formula: 'C40H56O2', navn: 'xantofyller (lutein)', trivial: ['lutein', 'xantofyll'], synonymer: ['lutein', 'xanthophyll', 'E161b'], cas: '127-40-2', tetthet: 1.0, Hf: -260, klasse: ['organisk', 'biomolekyl'], farge: '#e09a1a', org: 0.02, etanol: 0.04, aceton: 0.08,
    aq: { stoich: { lutein: 1 }, s: [[20, 1e-5]], feller: false }, beskrivelse: 'Gule karotenoider med oksygen. Finnes i alle grønne blader og blir synlige når klorofyllet brytes ned.',
  },
  // ---------------------------------------------------------------- anis
  // Smeltepunkt, kokepunkt og logP 3,39: PubChem 637563. Løselighet i vann 0,11 g/L
  // Hf for de to ketonene er anslått fra bindingsenergier (kondensasjon ≈ −30 kJ/mol per C=C)
  {
    id: 'dibenzalaceton', formula: 'C17H14O', navn: '1,5-difenylpenta-1,4-dien-3-on', trivial: ['dibenzalaceton', 'dibenzylidenaceton'], synonymer: ['dibenzalacetone', 'dibenzylideneacetone', 'dba'], cas: '35225-79-7', fase: 's', tetthet: 1.1, smp: 111, Hf: 92, dHfus: 28,
    klasse: ['organisk'], former: ['krystaller', 'pulver'], farge: '#f4df5e', org: 20, etanol: 1.6, aq: { stoich: { dibenzalaceton: 1 }, s: [[25, 5e-4]] }, ghs: ['GHS07'], H: ['H315', 'H319', 'H317'], signal: 'Advarsel',
    beskrivelse: 'Gule krystaller som lages av benzaldehyd og propanon i lut. Tar opp ultrafiolett lys og har vært brukt i solkrem.', paaHylla: true,
  },
  {
    id: 'kalkon', formula: 'C15H12O', navn: '1,3-difenylprop-2-en-1-on', trivial: ['kalkon', 'benzalacetofenon'], synonymer: ['chalcone', 'benzylideneacetophenone'], cas: '94-41-7', fase: 's', tetthet: 1.07, smp: 57, kp: 346, Hf: 45, dHfus: 21,
    klasse: ['organisk'], former: ['krystaller', 'pulver'], farge: '#f5ecab', org: 40, etanol: 6, aq: { stoich: { kalkon: 1 }, s: [[25, 2e-3]] }, ghs: ['GHS07'], H: ['H315', 'H319'], signal: 'Advarsel',
    beskrivelse: 'Lysegule krystaller som lages av benzaldehyd og acetofenon i lut. Mange gule plantefarger er bygd opp på samme måte.', paaHylla: true,
  },
  {
    id: 'anetol', formula: 'CH3OC6H4CHCHCH3', navn: '1-metoksy-4-(prop-1-enyl)benzen', trivial: ['anetol', 'aniskamfer'], synonymer: ['anethole', 'trans-anethole'], cas: '4180-23-8', fase: 's', tetthet: 0.99, smp: 21.4, kp: 234, Hf: -85, dHfus: 16, klasse: ['organisk'], former: ['krystaller'], farge: '#ffffff',
    org: 'fri', etanol: 200, aq: { stoich: { anetol: 1 }, s: [[25, 0.011]], feller: false }, brenner: { Tign: 445, flamme: 'gul og sotende', flammepunkt: 90 }, ghs: ['GHS07'], H: ['H317'], signal: 'Advarsel',
    beskrivelse: 'Hvite krystaller som smelter i hånden og lukter sterkt av anis. Løser seg lett i sprit, men nesten ikke i vann.', paaHylla: true,
  },
  vaeske({
    id: 'anisolje', navn: 'anisolje', trivial: ['stjerneanisolje', 'fennikelolje'], synonymer: ['anise oil', 'aniseed oil', 'star anise oil'], farge: '#fdfbea', tetthet: 0.98, klasse: ['organisk', 'husholdning'], ghs: ['GHS07'], H: ['H317'], signal: 'Advarsel',
    deler: [{ sub: 'anetol', g: 880 }, { sub: 'limonen', g: 100 }], brenner: { Tign: 445, flamme: 'gul og sotende', flammepunkt: 90 },
    beskrivelse: 'Eterisk olje av anis eller stjerneanis med omtrent 90 % anetol. Stivner når den settes kaldt. Løst i sprit blir den melkehvit når det kommer vann til.',
  }),
  fast({
    id: 'anis', navn: 'anis', trivial: ['anisfrø', 'stjerneanis', 'malt anis'], synonymer: ['anise', 'aniseed', 'star anise'], farge: '#8c7648', former: ['pulver', 'biter'], tetthet: 0.9, romvekt: 0.45, klasse: ['husholdning'],
    deler: [{ sub: 'krydderpulver', g: 98 }, { sub: 'anetol', g: 2 }],
    beskrivelse: 'Små, gråbrune frukter med omtrent 2 % eterisk olje. Lukten kommer av anetol, som løser seg i sprit og ikke i vann.',
  }),
  vaeske({
    id: 'ouzo', navn: 'ouzo (40 volumprosent)', trivial: ['ouzo', 'raki', 'sambuca', 'anisbrennevin', 'arak'], synonymer: ['ouzo'], farge: '#ffffff', tetthet: 0.948, ghs: ['GHS02'], H: ['H226'], signal: 'Advarsel',
    deler: [{ sub: 'etanol', g: 316 }, { sub: 'anetol', g: 1.2 }], beskrivelse: 'Fargeløst brennevin smakt til med anis. Klar i flaska, men melkehvit når den blandes med vann.',
  }),
  vaeske({
    id: 'pastis', navn: 'pastis (45 volumprosent)', trivial: ['pastis', 'pernod', 'ricard', 'absint'], synonymer: ['pastis', 'absinthe'], farge: '#e8d36a', tetthet: 0.94, ghs: ['GHS02'], H: ['H226'], signal: 'Advarsel',
    deler: [{ sub: 'etanol', g: 355 }, { sub: 'anetol', g: 1.9 }, { sub: 'sukkerkulor', g: 0.12 }, { sub: 'sakkarose', g: 10 }], beskrivelse: 'Gult anisbrennevin. Blir gulhvitt og ugjennomsiktig når det blandes med vann.',
  }),
  // ---------------------------------------------------------------- apotek og vask
  vaeske({
    id: 'salisylsprit', navn: 'salisylsprit (2 %)', trivial: ['salisylsprit'], synonymer: ['salicylic alcohol', 'salicylic acid solution'], farge: '#ffffff', tetthet: 0.89, ghs: ['GHS02', 'GHS07'], H: ['H225', 'H319'], signal: 'Fare',
    deler: [{ sub: 'etanol', g: 545 }, { sub: 'salisylsyre', g: 18 }], beskrivelse: 'To prosent salisylsyre i sprit. Brukes på uren hud. Blir dypt fiolett med jern(III)klorid.',
  }),
  // Løselighet: CRC. Hf: NIST. pKa 1,0
  {
    id: 'sulfaminsyre', formula: 'H3NSO3', navn: 'amidosvovelsyre', trivial: ['sulfaminsyre', 'amidosulfonsyre', 'kaffetrakteravkalker', 'avkalkingspulver', 'avkalkerpulver'], synonymer: ['sulfamic acid', 'amidosulfuric acid', 'amidosulfonic acid', 'aminosulfonsyre'], cas: '5329-14-6',
    fase: 's', tetthet: 2.13, smp: 205, Hf: -674.9, klasse: ['syre'], former: ['krystaller'], farge: '#ffffff', aq: { stoich: { 'NH2SO3-': 1, 'H+': 1 }, s: [[0, 14.7], [20, 21.3], [40, 29.5], [60, 37.1], [80, 47.1]] },
    ghs: ['GHS07'], H: ['H315', 'H319', 'H412'], signal: 'Advarsel', beskrivelse: 'Hvite krystaller av en sterk syre som ikke fordamper. Brukes i avkalkingspulver til kaffetraktere, fordi kalsiumsaltet er lettløselig.', paaHylla: true,
  },
  // ---------------------------------------------------------------- metall
  fast({
    id: 'rustent_jern', navn: 'rustent jern', trivial: ['rusten spiker', 'rusten jernspiker', 'rusten skrue', 'rusten stålull', 'rustent stål'], synonymer: ['rusty nail', 'rusty iron'], farge: '#8a4a22', tetthet: 7.5, klasse: ['metall'], former: ['spiker'], stykk: 2.5,
    deler: [{ sub: 'Fe', g: 98, form: 'spiker' }, { sub: 'Fe(OH)3', g: 1.2, form: 'belegg', paa: 'Fe' }, { sub: 'FeOOH', g: 0.8, form: 'belegg', paa: 'Fe' }],
    beskrivelse: 'Jernspiker med et rødbrunt belegg av rust. Fosforsyre, sitronsyre og oksalsyre løser rusten.',
  }),
];
