/** Proteiner, enzymer og naturlige fargestoffer. Fysiske data: CRC Handbook og NIST WebBook (via python-pakken `chemicals`) der annet ikke er nevnt. */
import type { Substance } from '../../../types.ts';

// prettier-ignore
export const BIOMOLEKYLER: Substance[] = [
  // Formelen er gjennomsnittlig aminosyresammensetning (averagin) × 24; Hf er bare et anslag
  {
    id: 'protein', formula: 'C119H186N33O35S', navn: 'protein (egghvite, albumin)',
    trivial: ['albumin', 'eggehvitepulver', 'protein', 'ovalbumin'], synonymer: ['egg white powder', 'egg albumin', 'protein powder'],
    fase: 's', tetthet: 1.35, Hf: -12000,
    klasse: ['biomolekyl'], former: ['pulver'], farge: '#fbf4dc',
    aq: { stoich: { protein: 1 }, s: [[0, 40], [20, 40], [60, 40]] },
    ghs: [],
    beskrivelse: 'Hvitt til svakt gult pulver av tørket eggehviteprotein. Gir fiolett farge i biuretprøven og koagulerer når det varmes. Mengden regnes per ca. 24 aminosyrer.', paaHylla: true,
  },
  {
    id: 'protein_koagulert', formula: 'C119H186N33O35S', navn: 'koagulert protein',
    trivial: ['denaturert protein', 'kokt eggehvite', 'stivnet eggehvite'], synonymer: ['coagulated protein', 'denatured protein'],
    fase: 's', tetthet: 1.3, Hf: -11990,
    klasse: ['biomolekyl'], former: ['klump', 'bunnfall'], farge: '#fdfbf2',
    brenner: { Tign: 400, flamme: 'gul' },
    ghs: [],
    beskrivelse: 'Hvit, ugjennomsiktig og uløselig masse. Dannes når protein denatureres av varme, syre, etanol eller tungmetallioner.', paaHylla: false,
  },
  {
    id: 'xantoprotein', formula: 'C119H185N34O37S', navn: 'nitrert protein',
    trivial: ['xantoprotein'], synonymer: ['xanthoprotein'],
    fase: 's', tetthet: 1.3, Hf: -11960,
    klasse: ['biomolekyl'], former: ['klump', 'bunnfall'], farge: '#f0c22e',
    brenner: { Tign: 400, flamme: 'gul' },
    ghs: [],
    beskrivelse: 'Gul masse som dannes når protein får konsentrert salpetersyre på seg. Blir oransje i base.', paaHylla: false,
  },
  // Bladvev med 90 % vann (Matvaretabellen). Vannet er bundet i cellene.
  {
    id: 'kaalblad', formula: 'C6H10O5·85H2O', navn: 'kålblad',
    trivial: [], synonymer: ['cabbage'],
    fase: 's', tetthet: 0.95, Hf: -25260,
    klasse: ['biomolekyl'], former: ['biter'], farge: '#7a3f7d',
    ghs: [],
    beskrivelse: 'Finhakkede blader av rødkål uten fargestoffene.', paaHylla: false,
  },
  {
    id: 'antocyanin_celle', formula: 'C33H40O21', navn: 'antocyanin i plantecellene',
    trivial: [], synonymer: [],
    fase: 's', tetthet: 1.5, Hf: -3010,
    klasse: ['biomolekyl'], former: ['biter'], farge: '#5a1f63',
    ghs: [],
    beskrivelse: 'Fargestoffet i rødkål mens det fortsatt ligger inne i cellene.', paaHylla: false,
  },
  {
    id: 'flavonoid_celle', formula: 'C15H10O6', navn: 'flavonoider i plantecellene',
    trivial: [], synonymer: [],
    fase: 's', tetthet: 1.5, Hf: -905,
    klasse: ['biomolekyl'], former: ['biter'], farge: '#e6d36a',
    ghs: [],
    beskrivelse: 'Fargeløse plantefargestoffer som gulner i base, mens de fortsatt ligger inne i cellene.', paaHylla: false,
  },
  // 100 g gir like sterk farge som 200 mL rødkålsaft
  {
    id: 'rodkal', formula: '', navn: 'rødkål',
    trivial: ['hakket rødkål', 'rødkålbiter', 'rødkålblader'], synonymer: ['red cabbage'],
    fase: 's', tetthet: 0.95,
    klasse: ['indikator', 'husholdning'], former: ['biter'], farge: '#7a3f7d',
    blanding: { per: '100g', tetthet: 0.95, deler: [{ sub: 'kaalblad', g: 99.974 }, { sub: 'antocyanin_celle', g: 0.0191 }, { sub: 'flavonoid_celle', g: 0.0068 }] },
    ghs: [],
    beskrivelse: 'Finhakket rødkål. Kok bladene i vann i 5–10 minutter, så gir de fra seg antocyaniner og blir en naturlig pH-indikator.', paaHylla: true,
  },
  // logK gir isoelektrisk utfelling fra ca. pH 5,2 og fullstendig ved pH 4,6 for 27 g/L
  {
    id: 'kasein', formula: 'C119H187N32O37P', navn: 'kasein',
    trivial: ['ostestoff', 'melkeprotein', 'ostemasse'], synonymer: ['casein', 'milk protein', 'curd'],
    fase: 's', tetthet: 1.35, Hf: -12500,
    klasse: ['biomolekyl'], former: ['bunnfall', 'pulver', 'klump'], farge: '#fffdf4',
    aq: { stoich: { 'kasein-2': 1, 'H+': 2 }, logK: -12.6, dH: 0, k: 0.02, tau: 3 },
    ghs: [],
    beskrivelse: 'Hvitt pulver, hovedproteinet i melk. Holder seg svevende ved pH 6,7, men feller ut ved pH 4,6 når melk surner.', paaHylla: true,
  },
  {
    id: 'katalase', formula: 'C10710H16740N2970O3150S90', navn: 'katalase',
    trivial: ['leverekstrakt', 'potetsaft'], synonymer: ['catalase', 'enzym'],
    fase: 's', tetthet: 1.35, Hf: -1080000,
    klasse: ['biomolekyl'], former: ['pulver'], farge: '#c9b98a',
    aq: { stoich: { katalase: 1 }, s: [[20, 5]] },
    ghs: ['GHS08'], H: ['H334'], signal: 'Fare',
    beskrivelse: 'Brungrønt enzym i lever, potet og gjær. Spalter hydrogenperoksid til vann og oksygen svært raskt. Ødelegges av varme.', paaHylla: true,
  },
  {
    id: 'amylase', formula: 'C2499H3906N693O735S21', navn: 'α-amylase',
    trivial: ['amylase', 'spyttamylase', 'diastase'], synonymer: ['alpha-amylase', 'ptyalin', 'enzym'],
    fase: 's', tetthet: 1.35, Hf: -252000,
    klasse: ['biomolekyl'], former: ['pulver'], farge: '#efe3c4',
    aq: { stoich: { amylase: 1 }, s: [[20, 5]] },
    ghs: ['GHS08'], H: ['H334'], signal: 'Fare',
    beskrivelse: 'Hvitt til lysebrunt enzympulver, også i spytt. Bryter ned stivelse til maltose, raskest ved ca. 37 °C og pH 7.', paaHylla: true,
  },
  {
    id: 'urease', formula: 'C24276H37944N6732O7140S204', navn: 'urease',
    trivial: ['soyabønneekstrakt'], synonymer: ['enzym'],
    fase: 's', tetthet: 1.35, Hf: -2448000,
    klasse: ['biomolekyl'], former: ['pulver'], farge: '#efe6cf',
    aq: { stoich: { urease: 1 }, s: [[20, 5]] },
    ghs: ['GHS08'], H: ['H334'], signal: 'Fare',
    beskrivelse: 'Hvitt til gulaktig enzympulver fra soyabønner. Spalter urea til ammoniakk og karbondioksid.', paaHylla: true,
  },
  // Elementsammensetning for gjennomsnittlig biomasse (Roels)
  {
    id: 'gjaer', formula: 'CH1.8O0.5N0.2', navn: 'tørrgjær (Saccharomyces cerevisiae)',
    trivial: ['gjær', 'tørrgjær', 'bakegjær'], synonymer: ['yeast', 'dry yeast', 'Saccharomyces cerevisiae'],
    fase: 's', tetthet: 1.1, Hf: -91,
    klasse: ['biomolekyl'], former: ['granulat', 'pulver'], farge: '#cdb58a',
    ghs: [],
    beskrivelse: 'Lysebrune korn av levende gjærceller. Omdanner glukose til etanol og karbondioksid uten oksygen, og inneholder katalase. Mengden regnes per karbonatom.', paaHylla: true,
  },
  // Hf anslått
  {
    id: 'betakaroten', formula: 'C40H56', navn: 'β-karoten',
    trivial: ['karoten', 'gulrotfarge', 'betakaroten', 'provitamin A'], synonymer: ['beta-carotene', 'carotene', 'E160a'], cas: '7235-40-7',
    fase: 's', tetthet: 1.002, smp: 181.5, Hf: 100,
    klasse: ['organisk', 'biomolekyl'], former: ['krystaller', 'pulver'], farge: '#b8380f', org: 0.11, etanol: 0.003, aceton: 0.02,
    aq: { stoich: { betakaroten: 1 }, s: [[20, 1e-6]], feller: false },
    ghs: [],
    beskrivelse: 'Dyp oransjerøde krystaller. Fargestoffet i gulrot, løselig i fett og heptan, men ikke i vann. E 160a.', paaHylla: true,
  },
  // Hf anslått
  {
    id: 'klorofyll', formula: 'C55H72MgN4O5', navn: 'klorofyll a',
    trivial: ['bladgrønt', 'klorofyll', 'bladfarge'], synonymer: ['chlorophyll', 'chlorophyll a', 'E140'], cas: '479-61-8',
    fase: 's', tetthet: 1.08, smp: 152.3, Hf: -1500,
    klasse: ['organisk', 'biomolekyl'], former: ['pulver'], farge: '#1d3b1a', org: 1, etanol: 1,
    aq: { stoich: { klorofyll: 1 }, s: [[20, 1e-5]], feller: false },
    ghs: [],
    beskrivelse: 'Mørkegrønt, voksaktig pigment i blader. Løses ut med propanon eller etanol og fluorescerer rødt.', paaHylla: true,
  },
];
