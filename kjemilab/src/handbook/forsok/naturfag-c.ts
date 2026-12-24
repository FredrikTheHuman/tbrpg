/** Naturfag, del 3: N26–N32 fra docs/FORSOK-NYE-NATURFAG.md, og N33 om tetthet. */
import type { Action, Cond, ObjId } from '../../lab/types.ts';
import type { Forsok } from '../types.ts';

const og = (...av: Cond[]): Cond => ({ t: 'og', av });
const viser = (obj: ObjId, min: number, max?: number): Cond => ({ t: 'maler', obj, min, ...(max === undefined ? {} : { max }) });
const felt = (obj: ObjId, navn: string, min: number, max?: number): Cond => ({ t: 'tilstand', obj, felt: navn, min, ...(max === undefined ? {} : { max }) });
const mol = (obj: ObjId, ref: string, min: number, max: number): Cond => og({ t: 'mol', obj, ref, op: '>', v: min }, { t: 'mol', obj, ref, op: '<', v: max });
const temp = (obj: ObjId, min: number, max: number): Cond => og({ t: 'temp', obj, op: '>', C: min }, { t: 'temp', obj, op: '<', C: max });
const pH = (obj: ObjId, min: number, max: number): Cond => og({ t: 'pH', obj, op: '>', v: min }, { t: 'pH', obj, op: '<', v: max });
const hendt = (id: string, obj?: ObjId): Cond => ({ t: 'hendelse', id, ...(obj ? { obj } : {}) });

const vent = (s: number): Action => ({ a: 'vent', s, fart: 1 });
const les = (id: ObjId, navn: string): Action => ({ a: 'les-av', id, navn });
const sett = (id: ObjId, navn: string, verdi: unknown): Action => ({ a: 'sett', id, felt: navn, verdi });
/** Ledning mellom to kontakter skrevet som 'id.kontakt'. */
const led = (a: string, b: string): Action => {
  const [fra, kontaktFra] = a.split('.'), [til, kontaktTil] = b.split('.');
  return { a: 'koble', fra, til, med: 'ledning', kontaktFra, kontaktTil };
};

// ------------------------------------------------------------------------------------------------ N29

/** Holderen med karbonstavene hviler her når den ikke står i en prøve. */
const HVILE: [number, number] = [0.1, 0.03];
const PROVER: Record<string, number> = { fastsalt: -0.27, vann: -0.18, spring: -0.09, salt01: 0, sukker: 0.09, saltsyre: 0.18, eddiksyre: 0.27 };
/** Senk stavene i prøven, og hold bryteren sluttet i fem sekunder. */
const provStrom = (glass: ObjId, navn: string): Action[] => [
  { a: 'kamera', mot: [glass, 'pare', 'multimeter'], avstand: 0.62, vinkel: [2, 32] },
  { a: 'plasser', id: 'holder', i: glass },
  sett('bryter', 'pa', true), vent(5), les('multimeter', `Strøm, ${navn}`), sett('bryter', 'pa', false),
];
/** Løft stavene opp, og dypp dem i skyllevannet. */
const SKYLL: Action[] = [{ a: 'løsne', id: 'holder', til: HVILE }, { a: 'plasser', id: 'holder', i: 'skyllevann' }, vent(1.5), { a: 'løsne', id: 'holder', til: HVILE }];
/** Klem begge krokodilleklemmene på samme stav eller strimmel. */
const klemPaa = (id: ObjId, navn: string, fra = 'a', til = 'b'): Action[] => [
  led('bryter.b', `${id}.${fra}`), led(`${id}.${til}`, 'pare.pluss'),
  sett('bryter', 'pa', true), vent(2), les('multimeter', `Strøm, ${navn}`), sett('bryter', 'pa', false), vent(0.5),
];
/** Mål, og dypp så måleren i skyllevannet før neste prøve. */
const malLedning = (glass: ObjId, navn: string): Action[] => [{ a: 'plasser', id: 'maler', i: glass }, vent(2.5), les('maler', `Ledningsevne, ${navn}`), { a: 'plasser', id: 'maler', i: 'skyllevann' }, vent(1.5), { a: 'løsne', id: 'maler', til: [0.42, 0.16] }];
const mork: Cond = felt('pare', 'lyser', 0, 0.02);

const LEDNINGSEVNE: Forsok = {
  id: 'ledningsevne-stoffer',
  tittel: 'Hvilke stoffer leder strøm?',
  niva: 'naturfag', tema: 'Elektrisitet',
  ingress: 'Metall, salt, sukker og syre: Hvem får pæra til å lyse, og hvorfor?',
  minutter: 45, vanskelighet: 1,
  hensikt: 'Undersøke om metaller, salt, sukker og syrer leder strøm, og forklare resultatet med partiklene stoffene er bygd av.',
  bakgrunn: [
    'Strøm er ladning som flytter seg. Et stoff leder bare hvis det inneholder ladde partikler som er frie til å bevege seg.',
    'I et metall er de ytterste elektronene løse. De vandrer mellom atomene, og derfor leder metaller i fast form. Grafitt, som blyanter og karbonstaver er laget av, har også slike elektroner, enda karbon ikke er et metall.',
    'Koksalt, natriumklorid, er bygd av positive og negative ioner. I et saltkorn sitter ionene låst i et gitter. Når saltet løses i vann, slipper de taket i hverandre og kan bevege seg hver for seg.',
    'Sukker består av hele molekyler uten ladning. Molekylene skiller lag når sukkeret løses, men de blir ikke til ioner.',
    'Syrer er også molekyler, men de reagerer med vann og lager ioner. I saltsyre har alle molekylene reagert. I etansyre, syra i eddik, har bare omtrent ett av hundre molekyler gjort det når konsentrasjonen er 0,1 mol/L.',
  ],
  utstyr: [
    { type: 'batteri', navn: 'Batteri, 9 V' },
    { type: 'bryter', navn: 'Knivbryter' },
    { type: 'lyspaere', navn: 'Lyspære i sokkel, 6 V' },
    { type: 'multimeter', navn: 'Multimeter' },
    { type: 'elektrodeholder', navn: 'Elektrodeholder' },
    { type: 'elektrode', navn: 'Karbonstav', antall: 2 },
    { type: 'metallstrimmel', navn: 'Strimler av kobber, sink og jern med kontakt i hver ende', antall: 3 },
    { type: 'begerglass', navn: 'Begerglass, 7 stk. på 100 mL til prøvene og 1 på 250 mL til skyllevann', antall: 8 },
    { type: 'vekt', navn: 'Vekt' },
    { type: 'urglass', navn: 'Urglass', antall: 2 },
    { type: 'spatel', navn: 'Spatel' },
    { type: 'glasstav', navn: 'Glasstav' },
    { type: 'konduktivitetsmaler', navn: 'Ledningsevnemåler' },
  ],
  kjemikalier: [
    { hva: { sub: 'NaCl', g: 30, form: 'pulver' }, navn: 'Natriumklorid (koksalt), NaCl, fast', mengde: '30 g i ett glass og 3,5 g til å løse i vann' },
    { hva: { sub: 'NaCl', M: 0.1, mL: 60 }, navn: 'Natriumkloridløsning, 0,10 mol/L', mengde: '60 mL' },
    { hva: { sub: 'sakkarose', g: 10 }, navn: 'Sukker (sakkarose), C₁₂H₂₂O₁₁', mengde: '10 g' },
    { hva: { sub: 'HCl', M: 0.1, mL: 60 }, navn: 'Saltsyre, HCl, 0,10 mol/L', mengde: '60 mL' },
    { hva: { sub: 'etansyre', M: 0.1, mL: 60 }, navn: 'Etansyre, CH₃COOH, 0,10 mol/L', mengde: '60 mL' },
    { hva: { sub: 'springvann', mL: 60 }, navn: 'Springvann', mengde: '60 mL' },
    { hva: { sub: 'H2O', mL: 120 }, navn: 'Destillert vann', mengde: '2 · 60 mL, og 150 mL til å skylle elektrodene i' },
  ],
  dessuten: ['Papirhåndklær'],
  hms: {
    tekst: [
      'Bruk vernebriller. Saltsyre og etansyre på 0,10 mol/L er lite farlige, men skyll med vann hvis du søler på deg.',
      'Hold bryteren sluttet i bare noen sekunder. I løsninger med klorid dannes det litt klorgass ved den positive elektroden, og den er giftig å puste inn. Arbeid i avtrekk eller i et rom med god lufting.',
      'Bruk batteri, aldri strøm fra stikkontakten. Vann og 230 V sammen er livsfarlig.',
    ],
    vernebriller: true, avtrekk: true,
    avfall: 'Løsningene kan helles i vasken. Det tørre saltet er rent og kan brukes igjen.',
  },
  oppsett: [
    { a: 'ta-fram', type: 'batteri', id: 'batteri', storrelse: '9', at: [-0.2, -0.22] },
    { a: 'ta-fram', type: 'bryter', id: 'bryter', at: [-0.24, -0.05] },
    { a: 'ta-fram', type: 'lyspaere', id: 'pare', storrelse: '6', at: [0.22, -0.05] },
    { a: 'ta-fram', type: 'multimeter', id: 'multimeter', at: [0.1, -0.22], state: { modus: 'mA' } },
    led('batteri.pluss', 'bryter.a'), led('pare.minus', 'multimeter.pluss'), led('multimeter.minus', 'batteri.minus'),
    { a: 'ta-fram', type: 'elektrodeholder', id: 'holder', at: HVILE },
    { a: 'ta-fram', type: 'elektrode', id: 'karbon1', state: { sub: 'C' } }, { a: 'plasser', id: 'karbon1', i: 'holder', slot: 'a' },
    { a: 'ta-fram', type: 'elektrode', id: 'karbon2', state: { sub: 'C' } }, { a: 'plasser', id: 'karbon2', i: 'holder', slot: 'b' },
    { a: 'ta-fram', type: 'metallstrimmel', id: 'kobber', state: { sub: 'Cu' }, at: [-0.08, -0.06] },
    { a: 'ta-fram', type: 'metallstrimmel', id: 'sink', state: { sub: 'Zn' }, at: [-0.06, 0.07] },
    { a: 'ta-fram', type: 'metallstrimmel', id: 'jern', state: { sub: 'Fe' }, at: [0.07, -0.1] },
    { a: 'ta-fram', type: 'begerglass', id: 'fastsalt', storrelse: '100', at: [PROVER.fastsalt, 0.16], etikett: 'NaCl(s)', innhold: [{ sub: 'NaCl', g: 30, form: 'pulver' }] },
    { a: 'ta-fram', type: 'begerglass', id: 'vann', storrelse: '100', at: [PROVER.vann, 0.16], etikett: 'Destillert vann', innhold: [{ sub: 'H2O', mL: 60 }] },
    { a: 'ta-fram', type: 'begerglass', id: 'spring', storrelse: '100', at: [PROVER.spring, 0.16], etikett: 'Springvann', innhold: [{ sub: 'springvann', mL: 60 }] },
    { a: 'ta-fram', type: 'begerglass', id: 'salt01', storrelse: '100', at: [PROVER.salt01, 0.16], etikett: 'NaCl 0,10 M', innhold: [{ sub: 'NaCl', M: 0.1, mL: 60 }] },
    { a: 'ta-fram', type: 'begerglass', id: 'sukker', storrelse: '100', at: [PROVER.sukker, 0.16], etikett: 'Sukker', innhold: [{ sub: 'H2O', mL: 60 }] },
    { a: 'ta-fram', type: 'begerglass', id: 'saltsyre', storrelse: '100', at: [PROVER.saltsyre, 0.16], etikett: 'HCl 0,10 M', innhold: [{ sub: 'HCl', M: 0.1, mL: 60 }] },
    { a: 'ta-fram', type: 'begerglass', id: 'eddiksyre', storrelse: '100', at: [PROVER.eddiksyre, 0.16], etikett: 'CH₃COOH 0,10 M', innhold: [{ sub: 'etansyre', M: 0.1, mL: 60 }] },
    { a: 'ta-fram', type: 'begerglass', id: 'skyllevann', storrelse: '250', at: [0.32, 0.04], etikett: 'Skyllevann', innhold: [{ sub: 'H2O', mL: 150 }] },
    { a: 'ta-fram', type: 'konduktivitetsmaler', id: 'maler', at: [0.42, 0.16] },
    { a: 'ta-fram', type: 'vekt', id: 'vekt', at: [-0.46, -0.08] },
    { a: 'ta-fram', type: 'urglass', id: 'glass1', at: [-0.42, 0.12], etikett: 'Salt' },
    { a: 'ta-fram', type: 'urglass', id: 'glass2', at: [-0.52, 0.12], etikett: 'Sukker' },
    { a: 'ta-fram', type: 'spatel', id: 'spatel', at: [-0.47, 0.2] },
    { a: 'ta-fram', type: 'glasstav', id: 'glasstav', at: [-0.13, 0.25] },
    { a: 'kamera', mot: ['vekt', 'batteri', 'pare', 'skyllevann'], vinkel: [2, 30] },
  ],
  steg: [
    {
      tekst: 'Batteriet, bryteren, pæra og amperemeteret er koblet etter hverandre, men det mangler ett ledd. Klem de to løse krokodilleklemmene på samme karbonstav, slutt bryteren i et par sekunder, og les av strømmen.',
      tips: 'Slik kontrollerer du at kretsen virker. Pæra er laget for 6 V og får litt for mye, så ikke la den stå på.',
      handlinger: [
        { a: 'kamera', mot: ['batteri', 'holder', 'pare', 'multimeter'], avstand: 0.62, vinkel: [2, 34] },
        ...klemPaa('karbon1', 'karbonstav', 'klemme', 'klemme'),
        { a: 'koble-fra', fra: 'karbon1' },
      ],
      observer: 'Pæra lyser sterkt, og amperemeteret viser 300 mA. Kretsen virker.',
      forvent: [{ hva: 'Pæra er uskadd', c: { t: 'tilstand', obj: 'pare', felt: 'rok', verdi: false } }],
    },
    {
      tekst: 'Bytt ut karbonstaven med en strimmel av kobber, så sink og så jern. Fest én klemme i hver ende, slik at strømmen må gå gjennom hele strimmelen. Slutt bryteren et øyeblikk hver gang.',
      handlinger: [
        { a: 'kamera', mot: ['kobber', 'sink', 'pare', 'multimeter'], avstand: 0.6, vinkel: [-4, 36] },
        ...klemPaa('kobber', 'kobber'), { a: 'koble-fra', fra: 'kobber' },
        ...klemPaa('sink', 'sink'), { a: 'koble-fra', fra: 'sink' },
        ...klemPaa('jern', 'jern'), { a: 'koble-fra', fra: 'jern' },
      ],
      observer: 'Pæra lyser like sterkt med alle tre, og strømmen er den samme.',
      slutning: 'Kobber, sink og jern leder så godt at det er pæra som bestemmer strømmen. Vi har prøvd bare tre metaller, men alle metaller har løse elektroner, så vi venter det samme av de andre.',
      forvent: [{ hva: 'Pæra er uskadd', c: { t: 'tilstand', obj: 'pare', felt: 'rok', verdi: false } }],
    },
    {
      tekst: 'Fest én ledning til hver karbonstav, slik at stavene blir det åpne leddet i kretsen. Sett stavene ned i det tørre saltet, og slutt bryteren.',
      handlinger: [
        { a: 'kamera', mot: ['fastsalt', 'holder', 'pare'], avstand: 0.7, vinkel: [0, 32] },
        led('bryter.b', 'karbon1.klemme'), led('karbon2.klemme', 'pare.pluss'),
        { a: 'plasser', id: 'holder', i: 'fastsalt' },
        sett('bryter', 'pa', true), vent(4), les('multimeter', 'Strøm, tørt salt'),
      ],
      observer: 'Pæra er mørk, og amperemeteret viser 0 mA.',
      slutning: 'Tørt salt leder ikke, enda det er bygd av ioner. Det er altså ikke nok at partiklene har ladning, de må også kunne flytte seg.',
      ferdig: { t: 'plassert', obj: 'holder', i: 'fastsalt' },
      forvent: [
        { hva: 'Det går ikke strøm gjennom fast salt', c: viser('multimeter', 0, 0.1) },
        { hva: 'Pæra er mørk', c: mork },
        { hva: 'Bryteren er sluttet', c: { t: 'tilstand', obj: 'bryter', felt: 'pa', verdi: true } },
      ],
    },
    {
      tekst: 'Åpne bryteren. Dypp stavene i skyllevannet, og tørk dem med papir. Prøv springvann, skyll igjen, og prøv destillert vann.',
      tips: 'Skyll og tørk stavene på samme måte mellom alle prøvene. Noen få saltkorn er nok til å forandre resultatet i rent vann.',
      handlinger: [
        sett('bryter', 'pa', false), ...SKYLL, { a: 'tørk', id: 'karbon1' }, { a: 'tørk', id: 'karbon2' }, ...provStrom('spring', 'springvann'), ...SKYLL,
        { a: 'kamera', mot: ['vann', 'pare', 'multimeter'], avstand: 0.62, vinkel: [2, 32] },
        { a: 'plasser', id: 'holder', i: 'vann' },
        sett('bryter', 'pa', true), vent(5), les('multimeter', 'Strøm, destillert vann'),
      ],
      observer: 'Pæra er mørk i begge. I springvann viser amperemeteret litt over 1 mA. I destillert vann er det nesten null.',
      ferdig: { t: 'plassert', obj: 'holder', i: 'vann' },
      forvent: [
        { hva: 'Destillert vann leder nesten ikke', c: viser('multimeter', 0, 0.1) },
        { hva: 'Pæra er mørk', c: mork },
      ],
    },
    {
      tekst: 'Vei opp 3,5 g salt på et urglass. Løft stavene opp av det destillerte vannet, hell i saltet og rør til det er løst. Sett stavene tilbake, og slutt bryteren i fem sekunder.',
      tips: 'Det er det samme saltet og det samme vannet som nettopp ikke ledet hver for seg.',
      handlinger: [
        sett('bryter', 'pa', false),
        { a: 'kamera', mot: ['vekt', 'glass1'], avstand: 0.55, vinkel: [2, 26] },
        { a: 'plasser', id: 'glass1', i: 'vekt' }, vent(1.5), { a: 'nullstill', id: 'vekt' },
        { a: 'tilsett', til: 'glass1', hva: { sub: 'NaCl', g: 3.5, form: 'pulver' }, metode: 'skje' }, vent(1.5), les('vekt', 'Masse salt'),
        { a: 'kamera', mot: ['vann', 'pare', 'multimeter'], avstand: 0.62, vinkel: [2, 32] },
        { a: 'løsne', id: 'holder', til: HVILE },
        { a: 'hell', fra: 'glass1', til: 'vann' }, { a: 'løsne', id: 'glass1', til: [-0.42, 0.12] },
        { a: 'rør', id: 'vann', s: 12 },
        { a: 'plasser', id: 'holder', i: 'vann' },
        sett('bryter', 'pa', true), vent(5), les('multimeter', 'Strøm, NaCl 1,0 mol/L'), sett('bryter', 'pa', false),
      ],
      observer: 'Nå lyser pæra, og amperemeteret viser over 200 mA. Det bobler fra begge stavene, og det lukter svakt av klor.',
      slutning: 'Verken saltet eller vannet ledet alene. Det nye må være at vannet har løst ionene fra hverandre, så de kan flytte seg og ta med ladningen.',
      ferdig: hendt('elektrode:Cl2/Cl-:oks', 'vann'),
      forvent: [
        { hva: 'Alt saltet er løst: 60 mmol natriumioner', c: og(mol('vann', 'aq:Na+', 0.0585, 0.0605), { t: 'mol', obj: 'vann', ref: 's:NaCl', op: '<', v: 1e-4 }) },
        { hva: 'Det er dannet klor ved plusselektroden', c: hendt('elektrode:Cl2/Cl-:oks', 'vann') },
        { hva: 'Det er dannet hydrogen ved minuselektroden', c: { t: 'kons', obj: 'vann', ref: 'g:H2', op: '>', v: 1e-4 } },
      ],
    },
    {
      tekst: 'Skyll stavene. Prøv saltvann som er ti ganger tynnere, 0,10 mol/L. Se på både pæra og amperemeteret.',
      handlinger: [...SKYLL, ...provStrom('salt01', 'NaCl 0,10 mol/L')],
      observer: 'Pæra er mørk, men amperemeteret viser rundt 110 mA.',
      slutning: 'Løsningen leder, men strømmen er for liten til at glødetråden lyser. En mørk pære betyr altså ikke at stoffet ikke leder, så vi må se på måleren også.',
      ferdig: hendt('lukt:Cl2', 'salt01'),
      forvent: [{ hva: 'Det har gått strøm gjennom løsningen: Det lukter klor', c: hendt('lukt:Cl2', 'salt01') }],
    },
    {
      tekst: 'Vei opp 10 g sukker, og løs det i glasset med 60 mL destillert vann. Skyll stavene, og prøv sukkervannet.',
      handlinger: [
        { a: 'kamera', mot: ['vekt', 'glass2'], avstand: 0.55, vinkel: [2, 26] },
        { a: 'plasser', id: 'glass2', i: 'vekt' }, vent(1.5), { a: 'nullstill', id: 'vekt' },
        { a: 'tilsett', til: 'glass2', hva: { sub: 'sakkarose', g: 10 }, metode: 'skje' }, vent(1.5), les('vekt', 'Masse sukker'),
        { a: 'kamera', mot: ['sukker', 'pare', 'multimeter'], avstand: 0.62, vinkel: [2, 32] },
        { a: 'hell', fra: 'glass2', til: 'sukker' }, { a: 'løsne', id: 'glass2', til: [-0.52, 0.12] },
        { a: 'rør', id: 'sukker', s: 20 },
        ...SKYLL, { a: 'plasser', id: 'holder', i: 'sukker' },
        sett('bryter', 'pa', true), vent(5), les('multimeter', 'Strøm, sukkervann'),
      ],
      observer: 'Mørk pære og nesten 0 mA, akkurat som i rent vann.',
      slutning: 'Sukkeret er løst, men det er ikke blitt til ioner. Å løse seg i vann er altså ikke nok for å lede strøm.',
      ferdig: og({ t: 'plassert', obj: 'holder', i: 'sukker' }, { t: 'mol', obj: 'sukker', ref: 'aq:sakkarose', op: '>', v: 0.025 }),
      forvent: [
        { hva: 'Alt sukkeret er løst: 29 mmol', c: mol('sukker', 'aq:sakkarose', 0.0285, 0.0296) },
        { hva: 'Sukkervann leder ikke bedre enn vann', c: viser('multimeter', 0, 0.1) },
        { hva: 'Pæra er mørk', c: mork },
      ],
    },
    {
      tekst: 'Prøv de to syrene på samme måte: først saltsyre på 0,10 mol/L og så etansyre på 0,10 mol/L. Skyll stavene mellom dem.',
      handlinger: [
        sett('bryter', 'pa', false), ...SKYLL, ...provStrom('saltsyre', 'HCl 0,10 mol/L'), ...SKYLL,
        { a: 'kamera', mot: ['eddiksyre', 'pare', 'multimeter'], avstand: 0.62, vinkel: [2, 32] },
        { a: 'plasser', id: 'holder', i: 'eddiksyre' },
        sett('bryter', 'pa', true), vent(5), les('multimeter', 'Strøm, etansyre 0,10 mol/L'),
      ],
      observer: 'Saltsyra får pæra til å lyse svakt, med omtrent 190 mA. I etansyra er den mørk, og strømmen er bare rundt 7 mA.',
      slutning: 'Det er like mye syre i hver liter, så forskjellen må være hvor mange av molekylene som er blitt til ioner. I etansyra er det bare noen få.',
      ferdig: { t: 'plassert', obj: 'holder', i: 'eddiksyre' },
      forvent: [
        { hva: 'Etansyra leder litt', c: viser('multimeter', 3, 15) },
        { hva: 'Pæra er mørk i etansyra', c: mork },
        { hva: 'Det er dannet klor i saltsyra', c: hendt('lukt:Cl2', 'saltsyre') },
      ],
    },
    {
      tekst: 'Åpne bryteren, og løft stavene opp. Mål alle løsningene med ledningsevnemåleren, og skriv dem opp i rekkefølge fra dårligst til best leder. Skyll måleren mellom hver prøve.',
      tips: 'Måleren sender bare en ørliten vekselstrøm gjennom løsningen. Derfor blir det ikke dannet noen gass.',
      handlinger: [
        sett('bryter', 'pa', false), { a: 'løsne', id: 'holder', til: HVILE },
        { a: 'kamera', mot: ['vann', 'eddiksyre', 'maler'], avstand: 0.72, vinkel: [2, 26] },
        ...malLedning('sukker', 'sukkervann'), ...malLedning('spring', 'springvann'), ...malLedning('eddiksyre', 'etansyre 0,10 mol/L'),
        ...malLedning('salt01', 'NaCl 0,10 mol/L'), ...malLedning('saltsyre', 'HCl 0,10 mol/L'),
        { a: 'plasser', id: 'maler', i: 'vann' }, vent(2.5), les('maler', 'Ledningsevne, NaCl 1,0 mol/L'),
      ],
      observer: 'Måleren skiller mellom alle løsningene, også de som ikke tente pæra: Sukkervann er nesten null, og så kommer springvann, etansyre, tynt saltvann, saltsyre og til slutt sterkt saltvann.',
      ferdig: { t: 'plassert', obj: 'maler', i: 'vann' },
      forvent: [{ hva: 'Saltvann på 1,0 mol/L leder best, omtrent 71 mS/cm', c: viser('maler', 68, 80) }],
    },
  ],
  resultat: [
    'Disse leder: metallene, karbon, og løsninger av salt og syre. Disse leder ikke, eller nesten ikke: tørt salt, destillert vann og sukkervann.',
    'Typiske målinger ved 20 °C: springvann 0,08 mS/cm, etansyre 0,48, NaCl 0,10 mol/L 9,4, HCl 0,10 mol/L 36 og NaCl 1,0 mol/L 71 mS/cm. Tabeller gjelder oftest 25 °C og ligger omtrent 10 % høyere, for ionene beveger seg lettere i varmt vann.',
    'Ti ganger så mye salt i vannet ga knapt åtte ganger så stor ledningsevne. Når ionene står tett, bremser de hverandre.',
    'Saltsyra leder 35,5/0,48 ≈ 74 ganger bedre enn etansyra, enda det er like mange syremolekyler i hver liter. Da kan bare litt over 1 av 100 etansyremolekyler ha blitt til ioner.',
    'Hvor mye klor lager du? 0,22 A i 5 s er 1,1 coulomb. Det gir omtrent 6 milliondels mol klor, eller 0,14 mL gass. Det er nok til at du kjenner lukta, men ikke farlig når bryteren åpnes med en gang.',
  ],
  ligninger: [
    'NaCl(s) → Na⁺(aq) + Cl⁻(aq)',
    'C₁₂H₂₂O₁₁(s) → C₁₂H₂₂O₁₁(aq)',
    'HCl(g) + H₂O(l) → H₃O⁺(aq) + Cl⁻(aq)',
    'CH₃COOH(aq) + H₂O(l) ⇌ CH₃COO⁻(aq) + H₃O⁺(aq)',
  ],
  oppsummering: [
    { funn: 'Karbon, kobber, sink og jern ga sterkt lys.', slutning: 'De leder uten at det skjer noe med dem. Det passer med at det er løse elektroner som flytter seg, og ikke atomene selv.' },
    { funn: 'Tørt salt ga 0 mA. Det samme saltet løst i vann ga over 200 mA.', slutning: 'Ionene må komme løs fra krystallen før de kan flytte seg. I vann er det altså de som fører strømmen.' },
    { funn: 'Sukkervann og destillert vann ga nesten 0 mA, og springvann litt over 1 mA.', slutning: 'Uten ioner går det nesten ingen strøm. Vannet fra springen må ha litt i seg, og det kommer fra kalk og andre salter.' },
    { funn: 'Saltsyre ledet over 70 ganger bedre enn etansyre, enda konsentrasjonen var den samme.', slutning: 'Syrer lager ioner i vann, men ikke like mange. Bare rundt én av hundre etansyremolekyler er blitt til ioner.' },
  ],
  svar: 'Metaller leder fordi elektronene er løse, og salt og syre i vann fordi ionene er det. I tørt salt sitter ionene fast, og sukker har ingen ioner, så de leder ikke.',
  sporsmal: [
    { q: 'Hvorfor leder saltvann strøm når tørt salt ikke gjør det?', a: 'Det er ioner i begge, men i det faste saltet sitter de fast i gitteret. I vann kan de flytte seg. Smelter du saltet ved 801 °C, leder det også.' },
    { q: 'Hvilke partikler flytter seg i kobberet, og hvilke i saltvannet?', a: 'I kobberet er det elektroner. I saltvannet er det natriumioner og kloridioner, og de går hver sin vei.' },
    { q: 'Pæra er mørk i saltvann på 0,10 mol/L. Leder løsningen strøm?', a: 'Ja. Amperemeteret viser over 100 mA. Pæra trenger rundt 150 mA før tråden gløder synlig, så den er en dårlig måler for svak strøm.' },
    { q: 'Rent vann leder nesten ikke. Hvorfor er det likevel livsfarlig med elektriske apparater i badekaret?', a: 'Badevann er springvann med salter, såpe og svette i, og alt dette gir ioner. Kroppen din er full av saltvann og leder enda bedre.' },
    { q: 'Hvorfor må du skylle stavene mellom hver prøve?', a: 'Ellers tar du med deg ioner til neste glass. I destillert vann skal det bare noen milligram salt til før strømmen blir merkbar.' },
  ],
  feilkilder: [
    'Stavene er ikke skylt og tørket godt nok.',
    'Stavene står ulikt dypt, eller avstanden mellom dem endrer seg.',
    'Gassbobler på stavene dekker en del av flaten og bremser strømmen når bryteren står på lenge.',
    'Rustne eller skitne krokodilleklemmer gir dårlig kontakt.',
  ],
  relatert: ['enkel-krets', 'elektrolyse-kobberklorid', 'klorid-i-saltvann'],
};

// ------------------------------------------------------------------------------------------------ N30

const VED_VEKTA: Action = { a: 'kamera', mot: 'vekt', avstand: 0.5, vinkel: [4, 20] };
/** Vei røret i begerglasset på vekta. Begerglasset er nullstilt bort. */
const veiRor = (id: ObjId, navn: string): Action[] => [{ a: 'plasser', id, i: 'holder' }, vent(1.5), les('vekt', navn)];
/** Fest røret på skrå, mål opp 5 mL kalkvann, og led slangen ned i det. */
const klargjor = (ror: ObjId, kalk: ObjId): Action[] => [
  { a: 'kamera', mot: ['stativ', 'rorstativ', 'kalkvann'], avstand: 0.95, vinkel: [0, 16] },
  { a: 'plasser', id: ror, i: 'klemme' },
  { a: 'hell', fra: 'kalkvann', til: 'sylinder', mL: 5 }, { a: 'hell', fra: 'sylinder', til: kalk },
  { a: 'plasser', id: 'propp', i: ror }, { a: 'koble', fra: 'propp', til: kalk, med: 'slange' },
  vent(1),
];
/** Brenneren tennes på benken og flyttes så inn under røret. */
const TENN: Action[] = [{ a: 'tenn', id: 'lighter' }, { a: 'test', verktoy: 'lighter', i: 'brenner' }, { a: 'slukk', id: 'lighter' }, { a: 'plasser', id: 'brenner', i: 'klemme' }, { a: 'nullstill', id: 'klokke' }, sett('klokke', 'gar', true)];
/** Slangen opp av kalkvannet først, så flammen. */
const AVSLUTT: Action[] = [sett('klokke', 'gar', false), { a: 'koble-fra', fra: 'propp' }, { a: 'slukk', id: 'brenner' }, { a: 'løsne', id: 'brenner', til: [-0.13, 0.11] }];

const TERMISK_SPALTING: Forsok = {
  id: 'termisk-spalting',
  tittel: 'Termisk spalting av natron og kobberkarbonat',
  niva: 'naturfag', tema: 'Kjemiske reaksjoner',
  ingress: 'Varm to pulvere til de går i stykker, fang gassen, og finn ut hvor mye som ble borte.',
  minutter: 50, vanskelighet: 2,
  hensikt: 'Spalte to karbonater med varme, påvise gassen som dannes, og bruke vekta til å vise at noe har forlatt røret.',
  bakgrunn: [
    'I de fleste reaksjoner blir to stoffer til noe nytt. I en termisk spalting er det omvendt: Ett stoff deler seg i flere når det blir varmt nok. Det koster energi å bryte bindingene, så reaksjonen stopper når du tar bort flammen.',
    'Natron er natriumhydrogenkarbonat, NaHCO₃. Varmen gjør det om til soda (natriumkarbonat), vanndamp og karbondioksid. Det er denne gassen som hever vafler og kaker. Både natron og soda er hvite pulvere, så du kan ikke se på stoffet at det har skjedd noe.',
    'Det grønne pulveret på flaska merket kobberkarbonat er egentlig et basisk salt, Cu₂(OH)₂CO₃. I naturen finnes det som mineralet malakitt, en grønn stein som brukes til smykker. Varmes det, blir det til svart kobber(II)oksid.',
    'Atomer blir ikke borte i en kjemisk reaksjon. Innholdet i røret blir lettere fordi gassene slipper ut, og massetapet er akkurat massen av vanndampen og karbondioksidet.',
  ],
  utstyr: [
    { type: 'reagensror', navn: 'Tørre reagensrør, 2 til pulver og 2 til kalkvann', antall: 4 },
    { type: 'reagensrorstativ', navn: 'Reagensrørstativ' },
    { type: 'stativ', navn: 'Stativ' },
    { type: 'klemme', navn: 'Klemme' },
    { type: 'bunsenbrenner', navn: 'Bunsenbrenner' },
    { type: 'lighter', navn: 'Lighter' },
    { type: 'gummipropp', navn: 'Gummipropp med slange' },
    { type: 'vekt', navn: 'Vekt som viser 0,01 g' },
    { type: 'begerglass', navn: 'Begerglass, 100 mL, til å holde røret på vekta' },
    { type: 'spatel', navn: 'Spatel' },
    { type: 'malesylinder', navn: 'Målesylinder, 10 mL' },
    { type: 'reagensflaske', navn: 'Reagensflaske med kalkvann' },
    { type: 'stoppeklokke', navn: 'Stoppeklokke' },
  ],
  kjemikalier: [
    { hva: { sub: 'NaHCO3', g: 2, form: 'pulver' }, navn: 'Natron (natriumhydrogenkarbonat), NaHCO₃', mengde: '2,00 g' },
    { hva: { sub: 'Cu2(OH)2CO3', g: 1, form: 'pulver' }, navn: 'Basisk kobberkarbonat, Cu₂(OH)₂CO₃', mengde: '1,00 g' },
    { hva: { sub: 'kalkvann', mL: 10 }, navn: 'Kalkvann, mettet Ca(OH)₂', mengde: '2 · 5 mL' },
  ],
  hms: {
    tekst: [
      'Bruk vernebriller, og sett opp langt hår. Åpningen på røret skal aldri peke mot noen.',
      'Ta slangen opp av kalkvannet før du slår av brenneren. Gjør du det i feil rekkefølge, suges kaldt vann inn i det varme røret, og glasset kan sprekke.',
      'Varmt glass ser ut som kaldt glass. La røret kjølne i klemma til du kan holde på det.',
      'Kobberkarbonat er farlig å svelge og irriterer øyne og hud. Unngå å virvle opp støv. Kalkvann er etsende for øynene.',
    ],
    vernebriller: true,
    avfall: 'Soda og kalkvann kan helles i vasken. Kobberoksid og rester av kobberkarbonat samles i beholderen for tungmetaller.',
  },
  oppsett: [
    { a: 'ta-fram', type: 'stativ', id: 'stativ', at: [0.03, -0.12] },
    { a: 'ta-fram', type: 'klemme', id: 'klemme', state: { vinkel: 95 } }, { a: 'plasser', id: 'klemme', i: 'stativ' },
    { a: 'ta-fram', type: 'bunsenbrenner', id: 'brenner', at: [-0.13, 0.11], state: { gass: 1, luft: 1 } },
    { a: 'ta-fram', type: 'lighter', id: 'lighter', at: [-0.16, 0.22] },
    { a: 'ta-fram', type: 'reagensrorstativ', id: 'rorstativ', at: [0.32, -0.02] },
    { a: 'ta-fram', type: 'reagensror', id: 'ror1', etikett: '1 natron' }, { a: 'plasser', id: 'ror1', i: 'rorstativ', slot: 'hull1' },
    { a: 'ta-fram', type: 'reagensror', id: 'ror2', etikett: '2 kobberkarbonat' }, { a: 'plasser', id: 'ror2', i: 'rorstativ', slot: 'hull2' },
    { a: 'ta-fram', type: 'reagensror', id: 'kalk1', etikett: '3 kalkvann' }, { a: 'plasser', id: 'kalk1', i: 'rorstativ', slot: 'hull4' },
    { a: 'ta-fram', type: 'reagensror', id: 'kalk2', etikett: '4 kalkvann' }, { a: 'plasser', id: 'kalk2', i: 'rorstativ', slot: 'hull6' },
    { a: 'ta-fram', type: 'gummipropp', id: 'propp', at: [0.2, 0.14] },
    { a: 'ta-fram', type: 'reagensflaske', id: 'kalkvann', storrelse: '250', at: [0.52, -0.08], etikett: 'Kalkvann', innhold: [{ sub: 'kalkvann', mL: 150 }] },
    { a: 'ta-fram', type: 'malesylinder', id: 'sylinder', storrelse: '10', at: [0.48, 0.06] },
    { a: 'ta-fram', type: 'vekt', id: 'vekt', at: [-0.38, -0.05] },
    { a: 'ta-fram', type: 'begerglass', id: 'holder', storrelse: '100', at: [-0.22, -0.04] },
    { a: 'ta-fram', type: 'spatel', id: 'spatel', at: [-0.38, 0.15] },
    { a: 'ta-fram', type: 'stoppeklokke', id: 'klokke', at: [0.1, 0.22] },
    { a: 'kamera', mot: ['vekt', 'stativ', 'rorstativ'], vinkel: [2, 16] },
  ],
  steg: [
    {
      tekst: 'Sett et begerglass på vekta, og nullstill den. Vei det tomme, tørre rør 1 i begerglasset. Ha i 2,00 g natron, og vei på nytt.',
      tips: 'Skriv ned begge tallene. Du trenger det tomme røret for å finne ut hvor mye pulver som er igjen til slutt.',
      handlinger: [
        VED_VEKTA, { a: 'plasser', id: 'holder', i: 'vekt' }, vent(1.5), { a: 'nullstill', id: 'vekt' }, ...veiRor('ror1', 'Rør 1, tomt'),
        { a: 'tilsett', til: 'ror1', hva: { sub: 'NaHCO3', g: 2, form: 'pulver' }, metode: 'skje' }, vent(1.5), les('vekt', 'Rør 1 med natron'),
      ],
      observer: 'Natron er et fint, hvitt pulver. Vekta viser 2,00 g mer enn for det tomme røret.',
      ferdig: { t: 'fast', obj: 'ror1', sub: 'NaHCO3', minG: 1.8 },
      forvent: [{ hva: 'Det er 23,8 mmol natron i røret', c: mol('ror1', 's:NaHCO3', 0.0236, 0.024) }],
    },
    {
      tekst: 'Fest rør 1 i klemma med åpningen litt lavere enn bunnen. Mål 5 mL kalkvann over i rør 3. Sett proppen i rør 1, og led slangen ned i kalkvannet.',
      tips: 'Det dannes vann i røret. Når åpningen peker litt ned, renner dråpene bort fra det varme glasset i stedet for tilbake.',
      handlinger: klargjor('ror1', 'kalk1'),
      observer: 'Kalkvannet er klart og fargeløst.',
      ferdig: og({ t: 'plassert', obj: 'propp', i: 'ror1' }, { t: 'volum', obj: 'kalk1', op: '>', mL: 4 }),
      forvent: [
        { hva: 'Kalkvannet er klart og sterkt basisk', c: og({ t: 'pH', obj: 'kalk1', op: '>', v: 12.3 }, { t: 'farge', obj: 'kalk1', metningMax: 0.05, lyshetMin: 0.95 }, { t: 'mol', obj: 'kalk1', ref: 's:CaCO3', op: '<', v: 1e-6 }) },
        { hva: 'Natronet er ikke forandret', c: mol('ror1', 's:NaHCO3', 0.0236, 0.024) },
      ],
    },
    {
      tekst: 'Tenn brenneren med blå flamme, sett den under bunnen av røret, og start klokka. Følg med på kalkvannet.',
      handlinger: [
        ...TENN,
        { a: 'kamera', mot: ['ror1', 'kalk1'], avstand: 0.75, vinkel: [0, 8] },
        { a: 'vent', til: { t: 'mol', obj: 'kalk1', ref: 's:CaCO3', op: '>', v: 4e-5 }, fart: 3, maks: 120 },
        les('klokke', 'Tid til kalkvannet er hvitt'),
      ],
      observer: 'Etter mindre enn ett minutt bobler det i kalkvannet, og det blir hvitt som melk. Det dugger ved åpningen av røret. Pulveret er like hvitt som før, men det rører på seg fordi gassen strømmer ut.',
      slutning: 'Det kommer både karbondioksid og vann ut av ett eneste stoff. Pulveret ser likt ut, men det kan ikke være natron lenger der gassen er gått ut.',
      ferdig: hendt('felling:CaCO3', 'kalk1'),
      forvent: [
        { hva: 'Kalkvannet er blitt hvitt av kalsiumkarbonat', c: hendt('felling:CaCO3', 'kalk1') },
        { hva: 'Det har tatt under ett minutt', c: viser('klokke', 10, 60) },
        { hva: 'Spaltingen er i gang', c: { t: 'mol', obj: 'ror1', ref: 's:Na2CO3', op: '>', v: 2e-4 } },
      ],
    },
    {
      tekst: 'Varm videre til det slutter å boble i kalkvannet. Ta slangen opp av kalkvannet først, og slå så av brenneren.',
      tips: 'Rekkefølgen er viktig. Gassen i røret trekker seg sammen når den kjølner, og da suges væska bakover gjennom slangen.',
      handlinger: [
        { a: 'vent', til: { t: 'mol', obj: 'ror1', ref: 's:NaHCO3', op: '<', v: 1e-5 }, maks: 400 }, { a: 'vent', s: 20, fart: 4 },
        les('klokke', 'Tid til boblingen stopper'), ...AVSLUTT,
      ],
      observer: 'Boblingen avtar og stopper. Kalkvannet er litt mindre hvitt enn det var på det meste.',
      slutning: 'Det kommer ikke mer gass, så alt natronet er trolig spaltet. Kalkvannet ble mindre hvitt fordi mye karbondioksid løser opp noe av kalken igjen.',
      ferdig: og({ t: 'mol', obj: 'ror1', ref: 's:Na2CO3', op: '>', v: 0.0112 }, { t: 'tilstand', obj: 'brenner', felt: 'tent', verdi: false }),
      forvent: [
        { hva: 'Så å si alt natronet er spaltet', c: { t: 'mol', obj: 'ror1', ref: 's:NaHCO3', op: '<', v: 6e-4 } },
        { hva: 'Det er dannet 11,9 mmol soda, 1,26 g', c: mol('ror1', 's:Na2CO3', 0.0117, 0.0121) },
        { hva: 'Det er ikke sugd kalkvann tilbake i røret', c: og({ t: 'volum', obj: 'kalk1', op: '>', mL: 4.7 }, { t: 'volum', obj: 'ror1', op: '<', mL: 0.2 }) },
      ],
    },
    {
      tekst: 'La røret kjølne i klemma. Ta ut proppen, og vei røret i begerglasset på vekta.',
      tips: 'Vei aldri varmt glass. Lufta over det stiger og løfter litt på vekta, så den viser for lite.',
      handlinger: [
        { a: 'vent', til: { t: 'temp', obj: 'ror1', op: '<', C: 25 }, maks: 1800 },
        VED_VEKTA, { a: 'løsne', id: 'propp', til: [0.2, 0.14] }, ...veiRor('ror1', 'Rør 1 etter oppvarming'),
      ],
      observer: 'Innholdet veier nå bare rundt 1,3 g. Mer enn en tredel av massen er borte, enda pulveret ser helt likt ut.',
      slutning: 'Gassene veide det som mangler: 18,93 g − 18,20 g = 0,73 g. Reaksjonsligningen gir 0,74 g, så det passer med at natronet er blitt til soda.',
      ferdig: og({ t: 'plassert', obj: 'ror1', i: 'holder' }, { t: 'mol', obj: 'ror1', ref: 's:Na2CO3', op: '>', v: 0.0112 }),
      forvent: [
        { hva: 'Røret er kaldt', c: temp('ror1', 18, 26) },
        { hva: 'Det er 1,26 g soda i røret', c: og({ t: 'fast', obj: 'ror1', sub: 'Na2CO3', minG: 1.24 }, mol('ror1', 's:Na2CO3', 0.0117, 0.0121)) },
      ],
    },
    {
      tekst: 'Gjør det samme med kobberkarbonat. Vei rør 2 tomt, ha i 1,00 g av det grønne pulveret, og vei igjen. Fest røret i klemma, og led slangen ned i 5 mL nytt kalkvann i rør 4.',
      handlinger: [
        VED_VEKTA, { a: 'plasser', id: 'ror1', i: 'rorstativ', slot: 'hull1' }, vent(1), { a: 'nullstill', id: 'vekt' }, ...veiRor('ror2', 'Rør 2, tomt'),
        { a: 'tilsett', til: 'ror2', hva: { sub: 'Cu2(OH)2CO3', g: 1, form: 'pulver' }, metode: 'skje' }, vent(1.5), les('vekt', 'Rør 2 med kobberkarbonat'),
        ...klargjor('ror2', 'kalk2'),
      ],
      observer: 'Pulveret er lyst grønt. Det nye kalkvannet er klart.',
      ferdig: og({ t: 'plassert', obj: 'propp', i: 'ror2' }, { t: 'fast', obj: 'ror2', sub: 'Cu2(OH)2CO3', minG: 0.9 }, { t: 'volum', obj: 'kalk2', op: '>', mL: 4 }),
      forvent: [
        { hva: 'Det er 4,5 mmol kobberkarbonat i røret', c: mol('ror2', 's:Cu2(OH)2CO3', 0.00448, 0.00456) },
        { hva: 'Pulveret er grønt', c: { t: 'farge', obj: 'ror2', hue: [130, 180], metningMin: 0.15 } },
      ],
    },
    {
      tekst: 'Tenn brenneren, og varm til alt det grønne er borte. Ta slangen opp av kalkvannet, og slå av brenneren.',
      tips: 'Kobberkarbonatet trenger høyere temperatur enn natron. Bruk full, blå flamme, og ha tålmodighet.',
      handlinger: [
        ...TENN,
        { a: 'kamera', mot: ['ror2', 'kalk2'], avstand: 0.75, vinkel: [0, 8] },
        { a: 'vent', til: { t: 'mol', obj: 'kalk2', ref: 's:CaCO3', op: '>', v: 3e-5 }, fart: 4, maks: 200 },
        les('klokke', 'Tid til kalkvann 2 er hvitt'),
        { a: 'kamera', mot: 'ror2', avstand: 0.4, vinkel: [-10, 6] },
        { a: 'vent', til: { t: 'mol', obj: 'ror2', ref: 's:Cu2(OH)2CO3', op: '<', v: 1.4e-4 }, maks: 600 },
        les('klokke', 'Tid til alt er svart'), ...AVSLUTT,
      ],
      observer: 'Pulveret mørkner nederst, og det svarte brer seg oppover til alt er svart. Kalkvannet blir hvitt også denne gangen, og det dugger i røret.',
      slutning: 'Kobberkarbonat gir de samme to gassene som natron. Her ser vi reaksjonen på pulveret også, for det svarte er et nytt stoff: kobberoksid.',
      ferdig: og({ t: 'mol', obj: 'ror2', ref: 's:CuO', op: '>', v: 0.0075 }, { t: 'tilstand', obj: 'brenner', felt: 'tent', verdi: false }),
      forvent: [
        { hva: 'Minst 95 % er blitt til kobberoksid', c: mol('ror2', 's:CuO', 0.0086, 0.0091) },
        { hva: 'Pulveret er svart', c: { t: 'farge', obj: 'ror2', lyshetMax: 0.3, metningMax: 0.35 } },
        { hva: 'Kalkvannet er blitt hvitt av kalsiumkarbonat', c: hendt('felling:CaCO3', 'kalk2') },
      ],
    },
    {
      tekst: 'La røret kjølne, ta ut proppen, og vei det.',
      handlinger: [
        { a: 'vent', til: { t: 'temp', obj: 'ror2', op: '<', C: 25 }, maks: 1800 },
        VED_VEKTA, { a: 'løsne', id: 'propp', til: [0.2, 0.14] }, ...veiRor('ror2', 'Rør 2 etter oppvarming'),
        { a: 'kamera', mot: ['ror1', 'ror2', 'vekt'], avstand: 0.9, vinkel: [2, 14] },
      ],
      observer: 'Det svarte pulveret veier omtrent 0,72 g. Litt over en firedel av massen er borte.',
      slutning: 'Kobberkarbonatet mistet 28 % av massen, og natronet 37 %. Hvor mye som blir gass, er altså bestemt av hvilket stoff vi spalter.',
      ferdig: og({ t: 'plassert', obj: 'ror2', i: 'holder' }, { t: 'fast', obj: 'ror2', sub: 'CuO', minG: 0.6 }),
      forvent: [
        { hva: 'Røret er kaldt', c: temp('ror2', 18, 26) },
        { hva: 'Det er 0,72 g kobberoksid i røret', c: og({ t: 'fast', obj: 'ror2', sub: 'CuO', minG: 0.685 }, mol('ror2', 's:CuO', 0.0086, 0.0091)) },
      ],
    },
  ],
  resultat: [
    'Massetap for natron, beregnet: 2,00 g natron er 2,00/84,0 = 0,0238 mol. Det gir halvparten så mye soda, 0,0119 mol · 106,0 g/mol = 1,262 g. Da er 0,738 g borte, altså 37 %.',
    'De 0,738 grammene er 0,214 g vanndamp og 0,524 g karbondioksid. Legger du sammen soda, vann og karbondioksid, får du 2,000 g igjen. Ingenting er blitt borte, det har bare flyttet seg.',
    'Massetap for kobberkarbonat, beregnet: 1,00 g gir 0,72 g kobberoksid. 0,28 g er borte, altså 28 %.',
    'Det er vanlig å måle litt mindre enn det. Veier innholdet mer enn ventet, er det dugg igjen i røret, eller pulver som ikke er spaltet.',
    'Karbondioksidet fra 2,00 g natron fyller 0,0119 mol · 24,5 L/mol = 0,29 L, mer enn ti reagensrør. 5 mL kalkvann er brukt opp av bare 2,5 mL gass. Derfor blir det hvitt så fort.',
  ],
  ligninger: [
    '2NaHCO₃(s) → Na₂CO₃(s) + H₂O(g) + CO₂(g)',
    'Cu₂(OH)₂CO₃(s) → 2CuO(s) + H₂O(g) + CO₂(g)',
    'Ca(OH)₂(aq) + CO₂(g) → CaCO₃(s) + H₂O(l)',
  ],
  oppsummering: [
    { funn: 'Begge pulverne ga dugg i røret og gjorde kalkvannet hvitt.', slutning: 'Vi tilsatte ingenting, bare varme. Vannet og karbondioksidet må altså ha vært bundet i pulveret fra starten.' },
    { funn: 'Natronet så ut som før, men veide 0,73 g mindre.', slutning: 'Øyet er ikke nok til å si om det har skjedd en reaksjon. Vekta og kalkvannet avslørte den.' },
    { funn: '1,00 g kobberkarbonat ble til 0,72 g svart pulver.', slutning: 'Etter reaksjonsligningen skal gassene veie 0,28 g, og det er akkurat det som mangler. Massen er altså ikke borte, men ute i lufta.' },
  ],
  svar: 'Når natron og kobberkarbonat blir varme nok, deler de seg i et fast stoff, vanndamp og karbondioksid. Innholdet i røret blir lettere fordi gassene går ut.',
  sporsmal: [
    { q: 'Pulveret i rør 1 var hvitt hele tiden. Hvordan vet du at det har skjedd en reaksjon?', a: 'Gassen gjorde kalkvannet hvitt, det kom dugg i røret, og innholdet ble lettere. Rørte du ut restene i vann, ville løsningen dessuten vært mye mer basisk enn natronløsning.' },
    { q: 'Bryter forsøket loven om at massen er bevart?', a: 'Nei. Gassene veier akkurat så mye som mangler. Hadde vi samlet dem i en lukket beholder, ville vekta vist det samme før og etter.' },
    { q: 'Hvorfor må slangen opp av kalkvannet før du slår av flammen?', a: 'Når gassen i røret kjølner, trekker den seg sammen, og trykket synker. Lufttrykket ville da presset kalkvann inn i det varme røret, og glasset kunne sprukket.' },
    { q: 'Hvorfor blir kalkvannet klarere igjen når det bobler lenge?', a: 'Karbondioksid i overskudd gjør kalsiumkarbonatet om til kalsiumhydrogenkarbonat, som er løselig. Slik blir også kalksteinsgrotter til.' },
    { q: 'Hvorfor kan du ikke spalte soda på samme måte?', a: 'Natriumkarbonat er mye mer stabilt. Det smelter ved 851 °C uten å gå i stykker, og så varmt blir det ikke i et reagensrør.' },
  ],
  feilkilder: [
    'Oppvarmingen varte for kort, så noe av pulveret er ikke spaltet.',
    'Dugg øverst i røret blir veid med.',
    'Gassen river med seg litt pulver ut av røret.',
    'Røret er fortsatt varmt når det veies.',
  ],
  relatert: ['pavisning-karbondioksid', 'massebevaring', 'blastein-krystallvann'],
};

// ------------------------------------------------------------------------------------------------ N32

const AMMONIAKK: Forsok = {
  id: 'ammoniakk-framstilling',
  tittel: 'Framstilling og påvisning av ammoniakk (lærerdemonstrasjon)',
  niva: 'naturfag', tema: 'Gasser',
  ingress: 'To hvite pulvere blir til en stikkende gass som lager røyk av ingenting og suger vann opp i en kolbe.',
  minutter: 40, vanskelighet: 3,
  hensikt: 'Lage ammoniakkgass av to faste stoffer, og vise at gassen er en base, lager røyk sammen med hydrogenklorid og løser seg svært godt i vann.',
  bakgrunn: [
    'Læreren gjør dette forsøket i avtrekk, og elevene observerer. Ammoniakk, NH₃, er en fargeløs gass med stikkende lukt. Det lages over 150 millioner tonn av den i året, og det meste blir til kunstgjødsel.',
    'Ammoniumsalter gir fra seg ammoniakk når de blandes med en sterk base. Basen tar et proton, H⁺, fra ammoniumionet, og da er det et nøytralt ammoniakkmolekyl igjen. Her er basen kalsiumhydroksid. Litt varme får reaksjonen til å gå fort.',
    'Ammoniakk er selv en base. I vann tar noen få av molekylene opp et proton fra vannet, og det blir hydroksidioner igjen. Derfor blir fuktig, rødt lakmuspapir blått.',
    'Når ammoniakk møter hydrogenklorid, en gass som damper av konsentrert saltsyre, går protonet fra HCl til NH₃. Produktet er ammoniumklorid, som er et fast stoff. To usynlige gasser blir til en hvit røyk av ørsmå korn.',
    'Vann kan løse flere hundre ganger sitt eget volum av ammoniakk. Slipper det litt vann inn i en kolbe med gassen, forsvinner gassen ned i vannet. Da faller trykket i kolben, og lufta utenfor presser mer vann inn.',
  ],
  utstyr: [
    { type: 'vekt', navn: 'Vekt' },
    { type: 'urglass', navn: 'Urglass', antall: 2 },
    { type: 'spatel', navn: 'Spatel' },
    { type: 'morter', navn: 'Morter med pistill' },
    { type: 'reagensror', navn: 'Reagensrør, helt tørt' },
    { type: 'stativ', navn: 'Stativ', antall: 2 },
    { type: 'klemme', navn: 'Klemme', antall: 2 },
    { type: 'bunsenbrenner', navn: 'Bunsenbrenner' },
    { type: 'lighter', navn: 'Lighter' },
    { type: 'lakmuspapir', navn: 'Rødt lakmuspapir' },
    { type: 'phpapir', navn: 'Universalpapir, 2 strimler', antall: 2 },
    { type: 'gummipropp', navn: 'Gummipropp med slange', antall: 2 },
    { type: 'erlenmeyerkolbe', navn: 'Erlenmeyerkolbe, 250 mL' },
    { type: 'rundkolbe', navn: 'Rundkolbe, 250 mL, helt tørr' },
    { type: 'begerglass', navn: 'Begerglass, 400 mL' },
    { type: 'drapeteller', navn: 'Dråpeteller' },
  ],
  kjemikalier: [
    { hva: { sub: 'NH4Cl', g: 2, form: 'pulver' }, navn: 'Ammoniumklorid (salmiakk), NH₄Cl', mengde: '2,0 g' },
    { hva: { sub: 'Ca(OH)2', g: 2, form: 'pulver' }, navn: 'Kalsiumhydroksid (lesket kalk), Ca(OH)₂', mengde: '2,0 g' },
    { hva: { sub: 'HCl', pst: 37, mL: 0.5 }, navn: 'Konsentrert saltsyre, HCl, 37 %', mengde: '0,5 mL' },
    { hva: { sub: 'fenolftalein', drops: 6 }, navn: 'Fenolftalein', mengde: '6 dråper' },
    { hva: { sub: 'H2O', mL: 202 }, navn: 'Destillert vann', mengde: '200 mL i begerglasset og 2 mL til kolben' },
  ],
  hms: {
    tekst: [
      'Bare læreren gjør forsøket, i avtrekk, med vernebriller og hansker. Ammoniakk er giftig å puste inn og etser øyne og luftveier. Lukt aldri direkte over røret.',
      'Konsentrert saltsyre er sterkt etsende, og dampen av hydrogenklorid svir i nese og hals. Ha bare den halve milliliteren framme, og sett flaska tilbake med korken på.',
      'Et tett rør må aldri varmes, for da stiger trykket. Blandingen lager gass en stund etter at flammen er slukket. Ta derfor proppen ut av røret før du tar av slangen.',
      'Slangen fra det varme røret skal aldri stikke ned i vann. Da kan vannet suges inn i røret, og glasset sprekker. I kolben til slutt er innsugingen ønsket, for den er kald.',
      'Glass og stativ er varme lenge etter at brenneren er slukket.',
    ],
    vernebriller: true, hansker: true, avtrekk: true,
    avfall: 'La røret kjølne i avtrekket. Løs restene i mye vann, nøytraliser med fortynnet saltsyre, og hell i vasken. Kolbene skylles med vann i avtrekket.',
  },
  oppsett: [
    { a: 'ta-fram', type: 'stativ', id: 'stativ1', at: [-0.06, -0.12] },
    { a: 'ta-fram', type: 'klemme', id: 'klemme1', state: { vinkel: 95 } }, { a: 'plasser', id: 'klemme1', i: 'stativ1' },
    { a: 'ta-fram', type: 'reagensror', id: 'ror' }, { a: 'plasser', id: 'ror', i: 'klemme1' },
    { a: 'ta-fram', type: 'bunsenbrenner', id: 'brenner', at: [-0.2, 0.08], state: { gass: 0.6, luft: 0.8 } },
    { a: 'ta-fram', type: 'lighter', id: 'lighter', at: [-0.22, 0.2] },
    { a: 'ta-fram', type: 'stativ', id: 'stativ2', at: [0.42, -0.14] },
    { a: 'ta-fram', type: 'klemme', id: 'klemme2', state: { hoyde: 0.24 } }, { a: 'plasser', id: 'klemme2', i: 'stativ2' },
    { a: 'ta-fram', type: 'rundkolbe', id: 'rundkolbe', storrelse: '250' }, { a: 'plasser', id: 'rundkolbe', i: 'klemme2' },
    { a: 'ta-fram', type: 'erlenmeyerkolbe', id: 'syrekolbe', storrelse: '250', at: [0.2, 0.04], etikett: 'HCl konsentrert' },
    { a: 'ta-fram', type: 'begerglass', id: 'beger', storrelse: '400', at: [0.62, 0.06], etikett: 'Vann med fenolftalein', innhold: [{ sub: 'H2O', mL: 200 }] },
    { a: 'ta-fram', type: 'gummipropp', id: 'propp1', at: [0.08, 0.14] },
    { a: 'ta-fram', type: 'gummipropp', id: 'propp2', at: [0.5, 0.18] },
    { a: 'ta-fram', type: 'lakmuspapir', id: 'lakmus', state: { variant: 'rødt' }, at: [0.02, 0.22] },
    { a: 'ta-fram', type: 'phpapir', id: 'papir1', at: [0.12, 0.22] },
    { a: 'ta-fram', type: 'phpapir', id: 'papir2', at: [0.22, 0.22] },
    { a: 'ta-fram', type: 'drapeteller', id: 'drapeteller', at: [0.3, 0.17] },
    { a: 'ta-fram', type: 'vekt', id: 'vekt', at: [-0.62, -0.06] },
    { a: 'ta-fram', type: 'urglass', id: 'salmiakk', at: [-0.67, 0.14], etikett: 'NH₄Cl' },
    { a: 'ta-fram', type: 'urglass', id: 'kalk', at: [-0.55, 0.14], etikett: 'Ca(OH)₂' },
    { a: 'ta-fram', type: 'spatel', id: 'spatel', at: [-0.6, 0.24] },
    { a: 'ta-fram', type: 'morter', id: 'morter', at: [-0.38, 0.06] },
    { a: 'kamera', mot: ['vekt', 'stativ1', 'stativ2', 'beger'], vinkel: [2, 16] },
  ],
  steg: [
    {
      tekst: 'Vei opp 2,0 g ammoniumklorid og 2,0 g kalsiumhydroksid på hvert sitt urglass, og nullstill vekta med tomt glass på hver gang.',
      tips: 'Avtrekket skal være på fra starten og til alt er ryddet.',
      handlinger: [
        { a: 'kamera', mot: 'vekt', avstand: 0.55, vinkel: [4, 26] },
        { a: 'plasser', id: 'salmiakk', i: 'vekt' }, vent(1.5), { a: 'nullstill', id: 'vekt' },
        { a: 'tilsett', til: 'salmiakk', hva: { sub: 'NH4Cl', g: 2, form: 'pulver' }, metode: 'skje' }, vent(1.5), les('vekt', 'Masse NH₄Cl'),
        { a: 'løsne', id: 'salmiakk', til: [-0.67, 0.14] },
        { a: 'plasser', id: 'kalk', i: 'vekt' }, vent(1.5), { a: 'nullstill', id: 'vekt' },
        { a: 'tilsett', til: 'kalk', hva: { sub: 'Ca(OH)2', g: 2, form: 'pulver' }, metode: 'skje' }, vent(1.5), les('vekt', 'Masse Ca(OH)₂'),
        { a: 'løsne', id: 'kalk', til: [-0.55, 0.14] },
      ],
      observer: 'To hvite pulvere som likner på hverandre. Ingen av dem lukter noe særlig hver for seg.',
      ferdig: og({ t: 'fast', obj: 'salmiakk', sub: 'NH4Cl', minG: 1.8 }, { t: 'fast', obj: 'kalk', sub: 'Ca(OH)2', minG: 1.8 }),
      forvent: [
        { hva: 'Det er 37 mmol ammoniumklorid', c: mol('salmiakk', 's:NH4Cl', 0.0368, 0.038) },
        { hva: 'Det er 27 mmol kalsiumhydroksid, mer enn nok', c: mol('kalk', 's:Ca(OH)2', 0.0266, 0.0274) },
      ],
    },
    {
      tekst: 'Bland pulverne godt i morteren, og hell blandingen i det tørre reagensrøret. Røret henger på skrå med åpningen litt lavere enn bunnen.',
      tips: 'Røret må være helt tørt. Ammoniakk løser seg i den minste vanndråpe og kommer ikke fram til åpningen.',
      handlinger: [
        { a: 'kamera', mot: 'morter', avstand: 0.42, vinkel: [6, 32] },
        { a: 'hell', fra: 'salmiakk', til: 'morter' }, { a: 'hell', fra: 'kalk', til: 'morter' }, { a: 'rør', id: 'morter', s: 8 },
        { a: 'kamera', mot: ['morter', 'ror'], avstand: 0.7, vinkel: [2, 14] },
        { a: 'hell', fra: 'morter', til: 'ror' }, vent(2),
      ],
      observer: 'Du kjenner en stikkende lukt allerede nå.',
      slutning: 'Hver for seg luktet pulverne nesten ingenting. Lukta må altså komme av et nytt stoff, så reaksjonen er i gang der kornene ligger inntil hverandre.',
      ferdig: og({ t: 'fast', obj: 'ror', sub: 'NH4Cl', minG: 1.5 }, { t: 'fast', obj: 'ror', sub: 'Ca(OH)2', minG: 1.2 }),
      forvent: [{ hva: 'Så å si alt pulveret er i røret', c: og({ t: 'fast', obj: 'ror', sub: 'NH4Cl', minG: 1.9 }, { t: 'fast', obj: 'ror', sub: 'Ca(OH)2', minG: 1.9 }) }],
    },
    {
      tekst: 'Varm røret forsiktig med blå flamme. Fukt et rødt lakmuspapir og en strimmel universalpapir med vann, og hold dem ved åpningen etter tur.',
      tips: 'Papiret må være fuktig. Gassen må løse seg i vann før det kan dannes hydroksidioner.',
      handlinger: [
        { a: 'kamera', mot: ['ror', 'brenner'], avstand: 0.6, vinkel: [6, 8] },
        { a: 'plasser', id: 'brenner', i: 'klemme1' }, { a: 'tenn', id: 'lighter' }, { a: 'test', verktoy: 'lighter', i: 'brenner' }, { a: 'slukk', id: 'lighter' },
        { a: 'vent', s: 21, fart: 3 }, { a: 'skyll', id: 'lakmus' }, { a: 'skyll', id: 'papir1' },
        { a: 'test', verktoy: 'lakmus', i: 'ror', hvor: 'munning' }, vent(1.5),
        { a: 'test', verktoy: 'papir1', i: 'ror', hvor: 'munning' }, vent(1.5),
      ],
      observer: 'Lakmuspapiret blir blått, og universalpapiret blir mørkt blått, omtrent pH 11. Det dugger ved åpningen.',
      slutning: 'Gassen er en base, og nesten ingen andre gasser enn ammoniakk er det. Duggen viser at reaksjonen lager vanndamp også.',
      ferdig: hendt('test-lakmus-blå', 'ror'),
      forvent: [
        { hva: 'Det røde lakmuspapiret ble blått', c: hendt('test-lakmus-blå', 'ror') },
        { hva: 'Universalpapiret viser pH 10–11,5', c: felt('papir1', 'pH', 10, 11.5) },
        { hva: 'Ammoniumkloridet er i ferd med å reagere', c: { t: 'mol', obj: 'ror', ref: 's:NH4Cl', op: '<', v: 0.0365 } },
      ],
    },
    {
      tekst: 'Drypp 0,5 mL konsentrert saltsyre i erlenmeyerkolben. Stikk slangen ned i kolben først, og sett så proppen i det varme reagensrøret.',
      tips: 'Slangen skal ende i lufta over syra, ikke nede i den. Sitter proppen i før gassen har en vei ut, stiger trykket fort.',
      handlinger: [
        { a: 'kamera', mot: ['ror', 'syrekolbe'], avstand: 0.6, vinkel: [0, 10] },
        { a: 'tilsett', til: 'syrekolbe', hva: { sub: 'HCl', pst: 37, mL: 0.5 }, metode: 'dråpeteller' },
        { a: 'koble', fra: 'propp1', til: 'syrekolbe', med: 'slange' }, { a: 'plasser', id: 'propp1', i: 'ror' },
        { a: 'vent', til: hendt('NH3-HCl', 'syrekolbe'), fart: 1, maks: 30 }, vent(8),
      ],
      observer: 'Kolben fylles av tett, hvit røyk. Etter en stund legger den seg som et tynt, hvitt belegg på glasset.',
      slutning: 'To usynlige gasser er blitt til et fast stoff. Det er ammoniumklorid, det samme vi startet med, så ammoniakken er bundet i saltet igjen.',
      ferdig: hendt('NH3-HCl', 'syrekolbe'),
      forvent: [{ hva: 'Ammoniakk og hydrogenklorid er blitt til ammoniumklorid', c: hendt('NH3-HCl', 'syrekolbe') }],
    },
    {
      tekst: 'Ha 6 dråper fenolftalein i vannet i begerglasset. Flytt så slangen over i den tørre rundkolben, og la ammoniakken strømme inn i halvannet minutt. I virkeligheten skal kolben henge med åpningen ned, og slangen skal nå helt opp mot bunnen.',
      tips: 'Ammoniakk er lettere enn luft (17 mot 29 g/mol). I en kolbe som henger opp ned, samler gassen seg øverst og skyver lufta ut nedenfra. Her i laben står kolben rett vei. Da stiger mye av ammoniakken ut igjen, og bare rundt 30 % av gassen i kolben blir ammoniakk. Gjør begerglasset klart først.',
      handlinger: [
        { a: 'kamera', mot: ['rundkolbe', 'beger'], avstand: 0.8, vinkel: [2, 12] },
        { a: 'tilsett', til: 'beger', hva: { sub: 'fenolftalein', drops: 6 }, metode: 'dråpeteller' }, { a: 'rør', id: 'beger', s: 3 },
        { a: 'kamera', mot: ['ror', 'rundkolbe'], avstand: 0.85, vinkel: [0, 10] },
        { a: 'koble', fra: 'propp1', til: 'rundkolbe', med: 'slange' },
        { a: 'vent', s: 90 },
      ],
      observer: 'Du ser ingenting i kolben, for ammoniakk er fargeløs. Vannet med fenolftalein er også fargeløst.',
      ferdig: { t: 'kons', obj: 'rundkolbe', ref: 'g:NH3', op: '>', v: 0.2 },
      forvent: [
        { hva: 'Mellom 20 og 45 % av gassen i kolben er ammoniakk', c: og({ t: 'kons', obj: 'rundkolbe', ref: 'g:NH3', op: '>', v: 0.2 }, { t: 'kons', obj: 'rundkolbe', ref: 'g:NH3', op: '<', v: 0.45 }) },
        { hva: 'Vannet i begerglasset er fargeløst', c: { t: 'farge', obj: 'beger', metningMax: 0.05 } },
      ],
    },
    {
      tekst: 'Slå av brenneren, ta proppen ut av reagensrøret, og ta slangen ut av rundkolben. Sprøyt straks 2 mL vann inn i rundkolben, sett i den andre proppen, og stikk enden av slangen ned i begerglasset.',
      tips: 'Vær to om det, og vær raske. Hvert sekund kolben står åpen, slipper det ut ammoniakk og inn luft.',
      handlinger: [
        { a: 'slukk', id: 'brenner' }, { a: 'løsne', id: 'propp1', til: [0.08, 0.14] },
        { a: 'kamera', mot: ['rundkolbe', 'beger'], avstand: 0.7, vinkel: [4, 8] },
        { a: 'koble-fra', fra: 'propp1' },
        { a: 'tilsett', til: 'rundkolbe', hva: { sub: 'H2O', mL: 2 }, metode: 'pipette', varighet: 1.5 },
        { a: 'plasser', id: 'propp2', i: 'rundkolbe' }, { a: 'koble', fra: 'propp2', til: 'beger', med: 'slange' },
        { a: 'vent', s: 60, fart: 4 },
      ],
      observer: 'Vannet kryper opp gjennom slangen av seg selv og strømmer inn i kolben. Der blir det rødfiolett, mens vannet i begerglasset fortsatt er fargeløst. Etter omtrent ett minutt går innsugingen mye saktere.',
      slutning: 'Gassen løser seg i vannet, og trykket i kolben faller. Da presser lufta utenfor inn mer vann, og fargen viser at det er en base som har løst seg.',
      ferdig: { t: 'volum', obj: 'rundkolbe', op: '>', mL: 40 },
      forvent: [
        { hva: 'Det er sugd inn 60–110 mL vann', c: og({ t: 'volum', obj: 'rundkolbe', op: '>', mL: 60 }, { t: 'volum', obj: 'rundkolbe', op: '<', mL: 112 }) },
        { hva: 'Vannet i kolben er rødfiolett', c: { t: 'farge', obj: 'rundkolbe', hue: [290, 345], metningMin: 0.2 } },
        { hva: 'Vannet i begerglasset er fortsatt fargeløst', c: { t: 'farge', obj: 'beger', metningMax: 0.05 } },
        { hva: 'Brenneren er slukket', c: { t: 'tilstand', obj: 'brenner', felt: 'tent', verdi: false } },
      ],
    },
    {
      tekst: 'Ta ut proppen, og mål pH i vannet i kolben med en ny strimmel universalpapir. Hold strimmelen opp mot fargeskalaen.',
      handlinger: [
        { a: 'kamera', mot: ['rundkolbe', 'papir2'], avstand: 0.6, vinkel: [2, 12] },
        { a: 'løsne', id: 'propp2', til: [0.5, 0.18] },
        { a: 'test', verktoy: 'papir2', i: 'rundkolbe', hvor: 'væske' }, vent(2),
      ],
      observer: 'Papiret viser pH 11.',
      slutning: 'Natriumhydroksid med like mange mol ville gitt pH over 12. Bare en liten del av ammoniakken har altså laget OH⁻, og derfor kaller vi den en svak base.',
      ferdig: hendt('test-indikatorpapir', 'rundkolbe'),
      forvent: [
        { hva: 'pH i kolben er 10,8–11,4', c: pH('rundkolbe', 10.8, 11.4) },
        { hva: 'Papiret viser omtrent 11', c: felt('papir2', 'pH', 10.5, 11.6) },
      ],
    },
  ],
  resultat: [
    '2,0 g NH₄Cl er 2,0/53,5 = 37 mmol, og 2,0 g Ca(OH)₂ er 2,0/74,1 = 27 mmol. Det trengs bare halvparten så mange mol kalsiumhydroksid som ammoniumklorid. Ammoniumkloridet bestemmer altså hvor mye gass det blir: 37 mmol NH₃, eller 0,037 · 24,5 = 0,92 L.',
    'Rundkolben rommer omtrent 320 mL til randen. Er 30 % av gassen ammoniakk, kan vannet i beste fall fylle 0,30 · 320 = 96 mL. Typisk blir det 60–80 mL i løpet av ett minutt. Noe ammoniakk forsvinner ut mens kolben står åpen, og resten av gassen er luft, som nesten ikke løser seg.',
    'Med ren ammoniakk ville vannet fylt nesten hele kolben. Slik lages det kjente ammoniakkspringvannet.',
    'Slipper all ammoniakken ut i et klasserom på 200 m³, blir det 0,92 L i 200 000 L luft, altså 4,6 milliondeler (ppm). Grensa for en arbeidsdag er 15 ppm. Rett over røret er det tusen ganger mer, og derfor arbeider læreren i avtrekk.',
  ],
  ligninger: [
    '2NH₄Cl(s) + Ca(OH)₂(s) → CaCl₂(s) + 2NH₃(g) + 2H₂O(g)',
    'NH₃(aq) + H₂O(l) ⇌ NH₄⁺(aq) + OH⁻(aq)',
    'NH₃(g) + HCl(g) → NH₄Cl(s)',
  ],
  oppsummering: [
    { funn: 'Gassen gjorde fuktig, rødt lakmuspapir blått.', slutning: 'Lakmus blir blått av OH⁻. Det må ha blitt til da gassen møtte vannet på papiret: Ammoniakk tar et H⁺ fra vannet, og da blir OH⁻ igjen.' },
    { funn: 'Over konsentrert saltsyre ble gassen til hvit røyk.', slutning: 'Her tok ammoniakken imot H⁺ rett fra hydrogenkloridet. En syre og en base kan altså reagere uten å være løst i vann.' },
    { funn: 'Vannet strømmet av seg selv inn og fylte nesten en firedel av kolben.', slutning: 'Mye ammoniakk får plass i lite vann. Det stoppet fordi resten av gassen var luft, og den løser seg nesten ikke.' },
  ],
  svar: 'Ammoniumklorid og kalsiumhydroksid gir ammoniakk når vi varmer dem. Gassen er en base, blir til et hvitt salt med hydrogenklorid og løser seg svært godt i vann.',
  sporsmal: [
    { q: 'Hvorfor må lakmuspapiret være fuktig?', a: 'Lakmus skifter farge på grunn av hydroksidioner. Ammoniakkgass inneholder ingen ioner. De dannes først når gassen løser seg i vannet på papiret.' },
    { q: 'Hva er den hvite røyken?', a: 'Små korn av fast ammoniumklorid, NH₄Cl. Protonet er flyttet fra HCl til NH₃, og ionene som blir til, setter seg sammen til et salt.' },
    { q: 'Vannet stiger opp i kolben uten at noen suger. Hvor kommer kraften fra?', a: 'Fra lufttrykket. Når ammoniakken løser seg, blir det færre gassmolekyler i kolben, og trykket der synker. Lufta presser like hardt på vannet i begerglasset som før, og vannet går dit trykket er lavest.' },
    { q: 'Ammoniakk er lettere enn luft. Hvordan bør du da holde en kolbe som skal fylles med gassen?', a: 'Opp ned, med slangen helt opp til bunnen. Da samler ammoniakken seg øverst og skyver lufta ut nedenfra. Kolben i laben står rett vei, og derfor blir det mye luft igjen i den. Med kolben opp ned ville vannet steget mye høyere.' },
    { q: 'Hvorfor bør ikke bonden spre kunstgjødsel med ammonium og kalk samtidig?', a: 'Kalken er en base og driver ut ammoniakk, akkurat som i røret. Da forsvinner nitrogenet i lufta i stedet for å bli næring for plantene.' },
  ],
  feilkilder: [
    'Fukt i røret, slangen eller rundkolben løser gassen før den kommer fram.',
    'Det er luft igjen i rundkolben, så vannet slutter å stige før kolben er full.',
    'Rundkolben står rett vei mens den fylles, og ammoniakken stiger ut av åpningen.',
    'Blått lakmuspapir skifter ikke farge i en base. Bruk rødt.',
  ],
  relatert: ['pavisning-karbondioksid', 'rodkal-indikator', 'noytralisasjon-koksalt'],
};

// ------------------------------------------------------------------------------------------------ N26

/** De fire kolbene som måles samtidig: [kolbe, propp, gassprøyte, bad, temperatur]. Kolbe 5 er kontrollen uten gjær. */
const GJARSERIE = [['kolbe2', 'propp2', 's40', 'kar40', 40], ['kolbe3', 'propp3', 's20', 'kar20', 20], ['kolbe4', 'propp4', 's60', 'kar60', 60], ['kolbe5', 'propp5', 's0', 'kar40', 40]] as const;
const kolbeplass = (i: number): [number, number] => [0.46 + 0.08 * i, 0.05];
const LEGG_GJAR = (kolbe: ObjId): Action[] => [{ a: 'tilsett', til: kolbe, hva: { sub: 'gjaer', g: 1, form: 'pulver' }, metode: 'skje' }, { a: 'rist', id: kolbe, s: 3 }];
const malBad = (kar: ObjId, navn: string): Action[] => [{ a: 'plasser', id: 'sensor', i: kar }, vent(7), les('sensor', navn)];
const lesSproyter = (tid: string): Action[] => [les('s20', `20 °C etter ${tid}`), les('s40', `40 °C etter ${tid}`), les('s60', `60 °C etter ${tid}`), les('s0', `40 °C uten gjær etter ${tid}`)];

const GJARING: Forsok = {
  id: 'gjaring-karbondioksid',
  tittel: 'Gjæring: Gjær lager karbondioksid',
  niva: 'naturfag', tema: 'Biokjemi',
  ingress: 'Gi gjær sukker å spise, fang gassen, og finn ut hvilken temperatur den trives best i.',
  minutter: 50, vanskelighet: 2,
  hensikt: 'Påvise gassen gjær lager av sukker, og undersøke hvordan temperaturen påvirker gjæringen.',
  bakgrunn: [
    'Gjær er encellede sopper. Uten oksygen skaffer de seg energi ved å spalte sukker til etanol og karbondioksid. Det kalles alkoholgjæring. Karbondioksidet hever brøddeigen og lager boblene i øl.',
    'Inne i cellene er det enzymer som styrer reaksjonen. Enzymer er proteiner som får en reaksjon til å gå fortere uten å bli brukt opp. De arbeider raskere når det blir varmere. Blir det for varmt, mister proteinet formen sin, og da virker det aldri igjen.',
    'Vanlig sukker, sakkarose, er to sukkerringer som henger sammen. Gjæren deler det først i glukose og fruktose, og det er dem den lever av.',
    'Det går noen minutter før du ser noe. 50 mL vann på 40 °C kan løse rundt 30 mL karbondioksid, og først når vannet er nesten mettet, bobler gassen ut for alvor.',
  ],
  utstyr: [
    { type: 'erlenmeyerkolbe', navn: 'Erlenmeyerkolbe, 100 mL', antall: 5 },
    { type: 'glasskar', navn: 'Glasskar til vannbad', antall: 3 },
    { type: 'gummipropp', navn: 'Gummipropp med slange', antall: 5 },
    { type: 'gassproyte', navn: 'Gassprøyte, 100 mL', antall: 4 },
    { type: 'stativ', navn: 'Stativ', antall: 2 },
    { type: 'klemme', navn: 'Klemme', antall: 4 },
    { type: 'reagensror', navn: 'Reagensrør' },
    { type: 'reagensrorstativ', navn: 'Reagensrørstativ' },
    { type: 'vekt', navn: 'Vekt' },
    { type: 'urglass', navn: 'Urglass' },
    { type: 'spatel', navn: 'Spatel' },
    { type: 'malesylinder', navn: 'Målesylindre på 50 mL og 10 mL', antall: 2 },
    { type: 'temperatursensor', navn: 'Digital temperatursensor' },
    { type: 'stoppeklokke', navn: 'Stoppeklokke' },
  ],
  kjemikalier: [
    { hva: { sub: 'sakkarose', g: 25 }, navn: 'Sukker (sakkarose), C₁₂H₂₂O₁₁', mengde: '5,0 g i hver kolbe' },
    { hva: { sub: 'gjaer', g: 4, form: 'pulver' }, navn: 'Tørrgjær', mengde: '1,0 g i kolbe 1–4, ingenting i kolbe 5' },
    { hva: { sub: 'kalkvann', mL: 5 }, navn: 'Kalkvann, mettet Ca(OH)₂', mengde: '5 mL' },
    { hva: { sub: 'H2O', mL: 4750 }, navn: 'Vann', mengde: '50 mL i hver kolbe og 1,5 L i hvert vannbad' },
  ],
  hms: {
    tekst: [
      'Bruk vernebriller. Kalkvann er etsende og kan skade øynene.',
      'Sett aldri en tett propp på en kolbe med gjær. Trykket stiger, og glasset kan sprekke. Kontroller at slangen er åpen, og at stempelet i gassprøyta glir lett.',
      'Vannet på 60 °C er varmt nok til å skålde. Smak ikke på noe i laboratoriet, heller ikke sukkervann.',
    ],
    vernebriller: true,
    avfall: 'Alt kan skylles ned i vasken med mye vann.',
  },
  oppsett: [
    { a: 'ta-fram', type: 'glasskar', id: 'kar20', at: [-0.27, -0.02], etikett: '20 °C' },
    { a: 'ta-fram', type: 'glasskar', id: 'kar40', at: [0, -0.02], etikett: '40 °C', innhold: [{ sub: 'H2O', mL: 1500, T: 41.5 }] },
    { a: 'ta-fram', type: 'glasskar', id: 'kar60', at: [0.27, -0.02], etikett: '60 °C' },
    { a: 'ta-fram', type: 'stativ', id: 'stativ1', at: [-0.135, -0.215] }, { a: 'ta-fram', type: 'stativ', id: 'stativ2', at: [0.135, -0.215] },
    ...([['s20', 'stativ1', 0.44, '20 °C'], ['s40', 'stativ1', 0.32, '40 °C'], ['s60', 'stativ2', 0.44, '60 °C'], ['s0', 'stativ2', 0.32, 'Uten gjær']] as const).flatMap(([id, i, hoyde, etikett]): Action[] => [
      { a: 'ta-fram', type: 'klemme', id: `klemme-${id}`, state: { hoyde } }, { a: 'plasser', id: `klemme-${id}`, i },
      { a: 'ta-fram', type: 'gassproyte', id, etikett }, { a: 'plasser', id, i: `klemme-${id}` },
    ]),
    { a: 'ta-fram', type: 'erlenmeyerkolbe', id: 'kolbe1', storrelse: '100', at: [-0.42, 0.14], etikett: '1' },
    ...GJARSERIE.map(([id], i): Action => ({ a: 'ta-fram', type: 'erlenmeyerkolbe', id, storrelse: '100', at: kolbeplass(i), etikett: id.slice(-1), innhold: [{ sub: 'sakkarose', g: 5 }] })),
    { a: 'ta-fram', type: 'gummipropp', id: 'propp1', at: [0.08, 0.2] },
    ...GJARSERIE.flatMap(([, propp, s], i): Action[] => [{ a: 'ta-fram', type: 'gummipropp', id: propp, at: [0.19 + 0.11 * i, 0.2] }, { a: 'koble', fra: propp, til: s, med: 'slange' }]),
    { a: 'ta-fram', type: 'reagensrorstativ', id: 'rorstativ', at: [-0.1, 0.2] },
    { a: 'ta-fram', type: 'reagensror', id: 'kalk', etikett: 'Kalkvann' }, { a: 'plasser', id: 'kalk', i: 'rorstativ', slot: 'hull4' },
    { a: 'ta-fram', type: 'vekt', id: 'vekt', at: [-0.6, -0.08] },
    { a: 'ta-fram', type: 'urglass', id: 'urglass', at: [-0.52, 0.1] },
    { a: 'ta-fram', type: 'spatel', id: 'spatel', at: [-0.56, 0.2] },
    { a: 'ta-fram', type: 'malesylinder', id: 'sylinder50', storrelse: '50', at: [-0.34, 0.15] },
    { a: 'ta-fram', type: 'malesylinder', id: 'sylinder10', storrelse: '10', at: [-0.27, 0.18] },
    { a: 'ta-fram', type: 'temperatursensor', id: 'sensor' }, { a: 'plasser', id: 'sensor', i: 'kar40' },
    { a: 'ta-fram', type: 'stoppeklokke', id: 'klokke', at: [0.64, 0.2] },
    { a: 'kamera', mot: ['vekt', 'stativ1', 'stativ2', 'kar60'], vinkel: [2, 18] },
  ],
  steg: [
    {
      tekst: 'Vei opp 5,0 g sukker i kolbe 1. Hell i 50 mL vann på 40 °C, sving kolben til sukkeret er løst, og sett den i vannbadet på 40 °C.',
      tips: 'Kolbe 2 til 5 har fått 5,0 g sukker på forhånd. De skal du bruke i del to.',
      handlinger: [
        { a: 'kamera', mot: ['vekt', 'kolbe1'], avstand: 0.62, vinkel: [4, 20] },
        { a: 'plasser', id: 'kolbe1', i: 'vekt' }, vent(1.5), { a: 'nullstill', id: 'vekt' },
        { a: 'tilsett', til: 'kolbe1', hva: { sub: 'sakkarose', g: 5 }, metode: 'skje' }, vent(1.5), les('vekt', 'Masse sukker'),
        { a: 'løsne', id: 'kolbe1', til: [-0.42, 0.14] },
        { a: 'tilsett', til: 'sylinder50', hva: { sub: 'H2O', mL: 50, T: 40 }, metode: 'hell' }, { a: 'hell', fra: 'sylinder50', til: 'kolbe1' },
        { a: 'rist', id: 'kolbe1', s: 8 },
        { a: 'kamera', mot: ['kar40', 'kolbe1'], avstand: 0.8, vinkel: [2, 24] },
        { a: 'plasser', id: 'kolbe1', i: 'kar40', slot: 'bad' }, les('sensor', 'Vannbad 40 °C ved start'),
      ],
      observer: 'Sukkeret løser seg helt, og løsningen er klar og fargeløs.',
      ferdig: og({ t: 'mol', obj: 'kolbe1', ref: 'aq:sakkarose', op: '>', v: 0.012 }, { t: 'volum', obj: 'kolbe1', op: '>', mL: 45 }),
      forvent: [
        { hva: 'Det er 14,6 mmol sukker i kolben', c: mol('kolbe1', 'aq:sakkarose', 0.0144, 0.0148) },
        { hva: 'Vannbadet holder omtrent 40 °C', c: viser('sensor', 38.5, 40.5) },
      ],
    },
    {
      tekst: 'Mål 5 mL kalkvann over i reagensrøret. Vei opp 1,0 g tørrgjær på urglasset.',
      handlinger: [
        { a: 'kamera', mot: ['sylinder10', 'kalk'], avstand: 0.5, vinkel: [0, 14] },
        { a: 'tilsett', til: 'sylinder10', hva: { sub: 'kalkvann', mL: 5 }, metode: 'hell' }, { a: 'hell', fra: 'sylinder10', til: 'kalk' },
        { a: 'kamera', mot: ['vekt', 'urglass'], avstand: 0.55, vinkel: [4, 26] },
        { a: 'plasser', id: 'urglass', i: 'vekt' }, vent(1.5), { a: 'nullstill', id: 'vekt' },
        { a: 'tilsett', til: 'urglass', hva: { sub: 'gjaer', g: 1, form: 'pulver' }, metode: 'skje' }, vent(1.5), les('vekt', 'Masse gjær'),
      ],
      observer: 'Kalkvannet er klart og fargeløst. Tørrgjær er små, lysebrune korn. Cellene sover, men de lever.',
      ferdig: og({ t: 'volum', obj: 'kalk', op: '>', mL: 4 }, { t: 'fast', obj: 'urglass', sub: 'gjaer', minG: 0.9 }),
      forvent: [
        { hva: 'Kalkvannet er klart og sterkt basisk', c: og({ t: 'pH', obj: 'kalk', op: '>', v: 12.3 }, { t: 'farge', obj: 'kalk', metningMax: 0.05, lyshetMin: 0.95 }) },
        { hva: 'Vekta viser 1,0 g', c: viser('vekt', 0.98, 1.02) },
      ],
    },
    {
      tekst: 'Hell gjæren i kolbe 1, og sving den godt. Led slangen ned i kalkvannet, sett proppen i kolben, og start klokka.',
      handlinger: [
        { a: 'kamera', mot: ['kar40', 'kalk'], avstand: 0.62, vinkel: [6, 24] },
        { a: 'hell', fra: 'urglass', til: 'kolbe1' }, { a: 'løsne', id: 'urglass', til: [-0.52, 0.1] }, { a: 'rist', id: 'kolbe1', s: 4 },
        { a: 'koble', fra: 'propp1', til: 'kalk', med: 'slange' }, { a: 'plasser', id: 'propp1', i: 'kolbe1' },
        { a: 'nullstill', id: 'klokke' }, sett('klokke', 'gar', true), vent(5),
      ],
      observer: 'Løsningen i kolben blir grumsete og lysebrun. Et par bobler kommer ut av slangen med det samme. Så blir det stille.',
      slutning: 'De første boblene er luft som proppen skjøv foran seg. Kalkvannet er klart ennå, så foreløpig vet vi ikke om gjæren lager noe.',
      ferdig: og({ t: 'plassert', obj: 'propp1', i: 'kolbe1' }, { t: 'tilstand', obj: 'klokke', felt: 'gar', verdi: true }),
      forvent: [{ hva: 'Kalkvannet er fortsatt klart', c: og({ t: 'farge', obj: 'kalk', metningMax: 0.05, lyshetMin: 0.95 }, { t: 'mol', obj: 'kalk', ref: 's:CaCO3', op: '<', v: 2e-6 }) }],
    },
    {
      tekst: 'Vent til kalkvannet forandrer seg. Les av klokka, og ta slangen opp av røret.',
      handlinger: [
        { a: 'vent', til: { t: 'mol', obj: 'kalk', ref: 's:CaCO3', op: '>', v: 1.5e-5 }, maks: 600 },
        les('klokke', 'Tid til kalkvannet er blakt'), vent(4), { a: 'koble-fra', fra: 'propp1' },
      ],
      observer: 'Boblene kommer først langsomt og så tettere. Etter sju–åtte minutter er kalkvannet blakt. Det legger seg skum i kolben, og det lukter gjær og alkohol.',
      slutning: 'Kalkvannet viser at gassen er karbondioksid. Lukta av alkohol passer også med gjæring, der gjæren deler sukkeret i alkohol og karbondioksid.',
      ferdig: { t: 'mol', obj: 'kalk', ref: 's:CaCO3', op: '>', v: 1e-5 },
      forvent: [
        { hva: 'Det er felt kalsiumkarbonat i kalkvannet', c: hendt('felling:CaCO3', 'kalk') },
        { hva: 'Det tok mellom fem og ti minutter', c: viser('klokke', 300, 600) },
        { hva: 'Gjæren har laget etanol', c: { t: 'mol', obj: 'kolbe1', ref: 'aq:etanol', op: '>', v: 5e-4 } },
      ],
    },
    {
      tekst: 'Nå skal temperaturen undersøkes. Tøm kolbe 1. Fyll halvannen liter vann på 20 °C i det første karet og på 60 °C i det siste, og spe på med litt varmt vann til badet i midten holder 40 °C igjen. Kontroller alle tre med temperatursensoren.',
      tips: 'Skriv ned en hypotese først: Hvilken kolbe kommer til å lage mest gass?',
      handlinger: [
        sett('klokke', 'gar', false), { a: 'løsne', id: 'propp1', til: [0.08, 0.2] }, { a: 'løsne', id: 'kolbe1', til: [-0.42, 0.14] }, { a: 'tøm', id: 'kolbe1' },
        { a: 'kamera', mot: ['kar20', 'kar40', 'kar60'], avstand: 0.95, vinkel: [2, 26] },
        { a: 'tilsett', til: 'kar20', hva: { sub: 'H2O', mL: 1500, T: 20.5 }, metode: 'hell' }, { a: 'tilsett', til: 'kar60', hva: { sub: 'H2O', mL: 1500, T: 64 }, metode: 'hell' },
        { a: 'tilsett', til: 'kar40', hva: { sub: 'H2O', mL: 150, T: 75 }, metode: 'hell' },
        ...malBad('kar20', 'Vannbad 1'), ...malBad('kar40', 'Vannbad 2'), ...malBad('kar60', 'Vannbad 3'),
      ],
      observer: 'De tre badene holder omtrent 20, 40 og 60 °C.',
      ferdig: og({ t: 'volum', obj: 'kar20', op: '>', mL: 1000 }, { t: 'volum', obj: 'kar60', op: '>', mL: 1000 }),
      forvent: [
        { hva: 'Kaldt bad: 20 °C', c: temp('kar20', 18.5, 21) },
        { hva: 'Lunkent bad: 40 °C', c: temp('kar40', 38.5, 41.5) },
        { hva: 'Varmt bad: 60 °C', c: temp('kar60', 57.5, 62) },
      ],
    },
    {
      tekst: 'Kolbe 2 til 5 har fått 5,0 g sukker hver. Hell i 50 mL vann med samme temperatur som badet kolben skal stå i, sving, og sett kolbe 2 og 5 på 40 °C, kolbe 3 på 20 °C og kolbe 4 på 60 °C.',
      tips: 'Da er alt likt i kolbene, bortsett fra det du vil undersøke.',
      handlinger: [
        { a: 'kamera', mot: ['kar40', 'kar60', 'kolbe5'], avstand: 0.95, vinkel: [2, 24] },
        ...GJARSERIE.flatMap(([id, , , kar, T]): Action[] => [{ a: 'tilsett', til: id, hva: { sub: 'H2O', mL: 50, T }, metode: 'hell' }, { a: 'rist', id, s: 5 }, { a: 'plasser', id, i: kar, slot: 'bad' }]),
      ],
      observer: 'Fire klare, fargeløse løsninger.',
      ferdig: og(...GJARSERIE.map(([id, , , kar]): Cond => ({ t: 'plassert', obj: id, i: kar })), { t: 'volum', obj: 'kolbe2', op: '>', mL: 45 }),
      forvent: GJARSERIE.map(([id]) => ({ hva: `Sukkeret i kolbe ${id.slice(-1)} er løst`, c: mol(id, 'aq:sakkarose', 0.0143, 0.0148) })),
    },
    {
      tekst: 'Ha 1,0 g gjær i kolbe 2 (40 °C), kolbe 3 (20 °C) og kolbe 4 (60 °C), og sving dem. Kolbe 5 (40 °C) skal ikke ha gjær. Skyv stemplene i gassprøytene inn til 0 mL, sett i proppene, og start klokka.',
      tips: 'Kolben uten gjær er kontrollen. Den viser hva som skjer når alt annet er likt.',
      handlinger: [
        { a: 'kamera', mot: ['kar20', 'kar40', 'kar60'], avstand: 0.95, vinkel: [2, 28] },
        ...LEGG_GJAR('kolbe2'), ...LEGG_GJAR('kolbe3'), ...LEGG_GJAR('kolbe4'),
        ...GJARSERIE.map(([, , s]): Action => ({ a: 'nullstill', id: s })),
        ...GJARSERIE.map(([k, p]): Action => ({ a: 'plasser', id: p, i: k })),
        { a: 'nullstill', id: 'klokke' }, sett('klokke', 'gar', true),
        { a: 'kamera', mot: ['s20', 's60', 'kar20', 'kar60'], avstand: 1.25, vinkel: [2, 12] }, vent(3), les('s20', 'Luft fra proppen'),
      ],
      observer: 'Hver propp skyver et par milliliter luft inn i gassprøyta. Ellers skjer det lite.',
      ferdig: og(...GJARSERIE.map(([k, p]): Cond => ({ t: 'plassert', obj: p, i: k })), { t: 'fast', obj: 'kolbe2', sub: 'gjaer', minG: 0.8 }),
      forvent: [{ hva: 'Det er gjær i kolbe 2, 3 og 4, men ikke i kolbe 5', c: og({ t: 'fast', obj: 'kolbe2', sub: 'gjaer', minG: 0.9 }, { t: 'fast', obj: 'kolbe3', sub: 'gjaer', minG: 0.9 }, { t: 'fast', obj: 'kolbe4', sub: 'gjaer', minG: 0.9 }, { t: 'mol', obj: 'kolbe5', ref: 's:gjaer', op: '<', v: 1e-9 }) }],
    },
    {
      tekst: 'Les av alle gassprøytene etter 3 minutter.',
      handlinger: [
        { a: 'vent', til: { t: 'maler', obj: 'klokke', min: 180 }, maks: 200 },
        { a: 'kamera', mot: ['s20', 's60', 's40', 's0'], avstand: 0.8, vinkel: [2, 6] }, ...lesSproyter('3 min'),
      ],
      observer: 'Foreløpig har alle stemplene flyttet seg bare noen få milliliter. Sprøyta på 60 °C ligger litt foran. På 40 °C er det kommet et par milliliter mer enn i kontrollen uten gjær.',
      slutning: 'Lufta utvider seg når den blir varm, og mest på 60 °C. At den sprøyta ligger foran nå, betyr derfor ikke at gjæren trives best der.',
      ferdig: og({ t: 'maler', obj: 'klokke', min: 170 }, { t: 'plassert', obj: 'propp2', i: 'kolbe2' }),
      forvent: [
        { hva: '60 °C: under 7 mL', c: viser('s60', 0, 7) },
        { hva: '40 °C: rundt 6 mL, litt mer enn uten gjær', c: og(viser('s40', 5, 14), viser('s0', 2, 4.5)) },
      ],
    },
    {
      tekst: 'Vent til det har gått 10 minutter, og les av alle sammen på nytt.',
      handlinger: [
        { a: 'kamera', mot: ['s20', 's60', 'kar20', 'kar60'], avstand: 1.25, vinkel: [2, 12] },
        { a: 'vent', til: { t: 'maler', obj: 'klokke', min: 600 }, maks: 620 },
        { a: 'kamera', mot: ['s20', 's60', 's40', 's0'], avstand: 0.8, vinkel: [2, 6] }, ...lesSproyter('10 min'), sett('klokke', 'gar', false),
      ],
      observer: 'Sprøyta på 40 °C viser rundt 26 mL, og den på 20 °C bare 6 mL. På 60 °C har stempelet gått litt tilbake, til 5 mL. I kolben uten gjær har det flyttet seg 3 mL.',
      slutning: 'Kontrollen sier at 3 mL er luft. Da har gjæren gitt 23 mL ved 40 °C og 3 mL ved 20 °C, og ved 60 °C ser vi ikke noe annet enn luft.',
      ferdig: og({ t: 'maler', obj: 'klokke', min: 590 }, viser('s40', 15)),
      forvent: [
        // Gjæren lager 52 mL karbondioksid på ti minutter. 30 mL av det løser seg i vannet før det bobler, og proppen og varmen gir 3 mL luft.
        { hva: '40 °C: 20–35 mL', c: viser('s40', 20, 35) },
        { hva: '20 °C: 4–10 mL', c: viser('s20', 4, 10) },
        { hva: '60 °C: under 7 mL', c: viser('s60', 0, 7) },
        { hva: 'Uten gjær: 2–5 mL', c: viser('s0', 2, 5) },
        { hva: 'Løst karbondioksid har gjort kolben sur', c: pH('kolbe2', 3.9, 4.6) },
      ],
    },
  ],
  resultat: [
    'Noe av volumet er luft. På 40 °C viser kontrollen uten gjær at det er 3 mL. Kolben på 20 °C ble ikke varmet, men også der skjøv proppen inn 3 mL. Trekker du fra dette, er det omtrent 23 mL karbondioksid ved 40 °C, 3 mL ved 20 °C og ingenting ved 60 °C.',
    'Det kom altså sju–åtte ganger så mye gass ut av den varme kolben som av den kalde. Selve gjæringen går likevel bare omtrent tre ganger så fort. I begge kolbene måtte vannet først mettes med karbondioksid, og den gassen ser du ikke i sprøyta.',
    'Hvor mye sukker er brukt? 23 mL gass er 0,023 L / 24,5 L/mol = 0,94 mmol karbondioksid. Fire CO₂ kommer fra hvert sukkermolekyl, så det svarer til 0,23 mmol, eller 0,23 · 0,342 g = 0,08 g sukker. Gjæren har brukt mer enn dobbelt så mye, for over halvparten av gassen er løst i vannet: 53 mL med rundt 0,023 mol/L er 1,2 mmol CO₂ til. Til sammen er det nesten 0,2 g sukker, 4 % av de 5,0 grammene.',
    'Hadde alt sukkeret gjæret, ville det blitt 0,0146 mol · 4 · 24,5 L/mol = 1,4 L gass.',
  ],
  ligninger: [
    'C₁₂H₂₂O₁₁(aq) + H₂O(l) → 4C₂H₅OH(aq) + 4CO₂(g)',
    'C₆H₁₂O₆(aq) → 2C₂H₅OH(aq) + 2CO₂(g)',
    'Ca(OH)₂(aq) + CO₂(g) → CaCO₃(s) + H₂O(l)',
  ],
  oppsummering: [
    { funn: 'På 40 °C kom det 26 mL med gjær og 3 mL uten.', slutning: 'Gjæren må altså til for at sukkervannet skal gi gass. Om den lager gass når den ikke får sukker, har vi ikke undersøkt.' },
    { funn: 'Av de tre temperaturene ga 40 °C klart mest gass.', slutning: 'Enzymene i gjæren arbeider fortere i varmen, men bare til et visst punkt. Om 35 °C eller 45 °C er enda bedre, vet vi ikke.' },
    { funn: 'På 60 °C gikk stempelet tilbake fra 6,5 til 5 mL.', slutning: 'Badet kjølnet, og lufta trakk seg sammen. Hadde gjæren laget gass, ville stempelet ha gått utover, så enzymene er trolig ødelagt.' },
  ],
  svar: 'Gassen er karbondioksid. Gjæren laget mye av den ved 40 °C, lite ved 20 °C og ikke noe vi kunne måle ved 60 °C, for der er det for varmt for enzymene.',
  sporsmal: [
    { q: 'Hvordan vet du at gassen er karbondioksid?', a: 'Den gjør kalkvannet blakt. Karbondioksid reagerer med kalsiumhydroksidet og danner kalsiumkarbonat, som er tungt løselig og hvitt.' },
    { q: 'Hvorfor trenger vi en kolbe uten gjær?', a: 'Lufta i kolben utvider seg når den blir varm, og proppen skyver inn litt luft. Kontrollen viser hvor mye det betyr, så vi kan trekke det fra.' },
    { q: 'Hvorfor kom det ikke mer gass ved 60 °C?', a: 'Enzymene i gjæren tåler ikke så høy temperatur. De mister formen, og cellene dør. Gjæren våkner ikke igjen om du kjøler kolben ned.' },
    { q: 'Hvilken temperatur bør vannet ha når du setter en gjærdeig?', a: 'Rundt 37 °C er vanlig. Er vannet for kaldt, hever deigen langsomt. Er det over 50 °C, kan gjæren dø.' },
    { q: 'Gjæringen lager også alkohol. Hvorfor blir du ikke beruset av brød?', a: 'Det er lite av den, og nesten alt fordamper i ovnen.' },
  ],
  feilkilder: [
    'Over halvparten av karbondioksidet blir værende i vannet.',
    'Gass slipper ut rundt proppen, eller stempelet går tregt.',
    'De varme badene kjølner underveis.',
    'Gammel gjær har færre levende celler.',
  ],
  graf: { x: 'tid', kilde: 'klokke', y: ['s20', 's40', 's60', 's0'], xNavn: 'Tid (s)', yNavn: 'Gassvolum (mL)' },
  relatert: ['pavisning-karbondioksid', 'amylase-stivelse', 'temperatur-reaksjonsfart'],
};

// ------------------------------------------------------------------------------------------------ N27

/** Rør, buffer og bad. Rør 4 er kontrollen uten enzym. */
const AMYLASERIE: [ObjId, string, ObjId][] = [['ror1', 'buffer-7', 'isbad'], ['ror2', 'buffer-7', 'bad37'], ['ror3', 'buffer-7', 'bad80'], ['ror4', 'buffer-7', 'bad37'], ['ror5', 'buffer-4', 'bad37'], ['ror6', 'buffer-10', 'bad37']];
/** Brønnen i dryppebrettet som får prøven fra rør 2 etter i minutter. De to andre prøvene kommer i den fremste raden. */
const prove = (i: number): ObjId => `brett_${i + 1}`;
const FRA_IS = 'brett_9', FRA_80 = 'brett_12';
const drypp = (rorId: ObjId, glass: ObjId): Action => ({ a: 'pipetter', fra: rorId, til: glass, mL: 0.05 });
const JOD_PAA = (glass: ObjId): Action => ({ a: 'tilsett', til: glass, hva: { sub: 'jodlosning', drops: 1 }, metode: 'dråpeteller' });
const JOD_I = (rorId: ObjId): Action[] => [{ a: 'tilsett', til: rorId, hva: { sub: 'jodlosning', drops: 3 }, metode: 'dråpeteller' }, { a: 'rist', id: rorId, s: 2 }];
const tilStativ = (rorId: ObjId): Action => ({ a: 'plasser', id: rorId, i: 'rorstativ', slot: `hull${rorId.slice(-1)}` });
const etter = (s: number): Action => ({ a: 'vent', til: viser('klokke', s), maks: 400 });
const svart = (obj: ObjId): Cond => ({ t: 'farge', obj, lyshetMax: 0.25 });
const gult = (obj: ObjId): Cond => ({ t: 'farge', obj, hue: [25, 62], metningMin: 0.3, lyshetMin: 0.35 });

const AMYLASE: Forsok = {
  id: 'amylase-stivelse',
  tittel: 'Enzymet amylase spalter stivelse',
  niva: 'naturfag', tema: 'Næringsstoffer',
  ingress: 'Følg med minutt for minutt mens enzymet fra spytt klipper opp stivelse, og finn ut hva det ikke tåler.',
  minutter: 50, vanskelighet: 2,
  hensikt: 'Følge hvordan amylase bryter ned stivelse, og undersøke hvilken temperatur og hvilken pH enzymet virker best ved.',
  bakgrunn: [
    'Stivelse er lange kjeder av glukose. De er altfor store til å komme gjennom tarmveggen, så kroppen må klippe dem opp. Det starter i munnen, for spytt inneholder enzymet amylase. Det klipper på tilfeldige steder inne i kjedene, så bitene blir kortere og kortere. Til slutt er det mest igjen av sukkeret maltose, som er to glukoseenheter.',
    'Jod legger seg inne i de snodde stivelseskjedene og gir en blåsvart farge. Halvlange biter gir rødbrun farge, og de korteste gir ingen. Derfor går fargen fra blåsvart via rødbrun til jodets egen gule farge. En prøve som ikke lenger blir blåsvart eller rødbrun med jod, inneholder altså ikke stivelse.',
    'Et enzym er et protein med en helt bestemt form. Stivelsen må passe inn i formen for å bli klippet. Varme får reaksjonen til å gå raskere, men et sted over 60–70 °C faller formen sammen, og enzymet er ødelagt for godt. Kulde ødelegger ikke noe. Den gjør bare at alt går langsomt.',
    'Også pH påvirker formen. Amylasen i spytt virker best omtrent ved pH 7. For å holde pH fast mens enzymet arbeider bruker vi buffere, løsninger som motstår endringer i pH.',
  ],
  utstyr: [
    { type: 'reagensror', navn: 'Reagensrør', antall: 6 },
    { type: 'reagensrorstativ', navn: 'Reagensrørstativ' },
    { type: 'begerglass', navn: 'Begerglass, 400 mL, til vannbad', antall: 3 },
    { type: 'varmeplate', navn: 'Varmeplate' },
    { type: 'begerglass', navn: 'Begerglass, 100 mL, til skyllevann' },
    { type: 'dryppebrett', navn: 'Dryppebrett med 12 brønner' },
    { type: 'drapeteller', navn: 'Dråpetellere, én til hver løsning' },
    { type: 'temperatursensor', navn: 'Digital temperatursensor' },
    { type: 'stoppeklokke', navn: 'Stoppeklokke' },
  ],
  kjemikalier: [
    { hva: { sub: 'stivelseslosning', mL: 30 }, navn: 'Stivelsesløsning, 1 %', mengde: '5,0 mL i hvert rør' },
    { hva: { sub: 'amylaselosning', mL: 10 }, navn: 'Amylaseløsning, 0,1 %', mengde: '2,0 mL i rør 1, 2, 3, 5 og 6' },
    { hva: { sub: 'buffer-4', mL: 1 }, navn: 'Buffer, pH 4', mengde: '1,0 mL' },
    { hva: { sub: 'buffer-7', mL: 4 }, navn: 'Buffer, pH 7', mengde: '4 · 1,0 mL' },
    { hva: { sub: 'buffer-10', mL: 1 }, navn: 'Buffer, pH 10', mengde: '1,0 mL' },
    { hva: { sub: 'jodlosning', mL: 1.3 }, navn: 'Jodløsning, 0,05 mol/L', mengde: 'omtrent 25 dråper i alt' },
    { hva: { sub: 'H2O', mL: 900 }, navn: 'Vann og is', mengde: '2,0 mL i rør 4 og 300 mL i hvert bad' },
  ],
  hms: {
    tekst: [
      'Bruk vernebriller og hansker. Jodløsning lager flekker på hud og klær.',
      'Enzymer i pulverform kan gi allergi når de pustes inn. Bruk derfor ferdig løsning.',
      'Vann på 80 °C gir brannskader. La badet stå på varmeplata, og hold reagensrørene øverst.',
      'Bruker dere spytt i stedet for ferdig enzym, skal hver elev bare røre sitt eget.',
    ],
    vernebriller: true, hansker: true,
    avfall: 'Alt kan skylles ned i vasken med mye vann.',
  },
  oppsett: [
    { a: 'ta-fram', type: 'begerglass', id: 'isbad', storrelse: '400', at: [-0.24, -0.15], etikett: 'Isvann', innhold: [{ sub: 'H2O', mL: 200, T: 1 }, { sub: 'H2O', g: 100, form: 'biter', T: 0 }] },
    { a: 'ta-fram', type: 'begerglass', id: 'bad37', storrelse: '400', at: [0, -0.15], etikett: '37 °C', innhold: [{ sub: 'H2O', mL: 300, T: 39.5 }] },
    { a: 'ta-fram', type: 'varmeplate', id: 'plate', at: [0.25, -0.15], state: { varme: 125, T: 125 } },
    { a: 'ta-fram', type: 'begerglass', id: 'bad80', storrelse: '400', etikett: '80 °C', innhold: [{ sub: 'H2O', mL: 300, T: 83 }] }, { a: 'plasser', id: 'bad80', i: 'plate' },
    { a: 'ta-fram', type: 'temperatursensor', id: 'sensor' }, { a: 'plasser', id: 'sensor', i: 'isbad' },
    { a: 'ta-fram', type: 'reagensrorstativ', id: 'rorstativ', at: [-0.12, 0.08] },
    ...AMYLASERIE.flatMap(([id]): Action[] => [{ a: 'ta-fram', type: 'reagensror', id, etikett: id.slice(-1) }, tilStativ(id)]),
    { a: 'ta-fram', type: 'dryppebrett', id: 'brett', at: [0.14, 0.12] },
    { a: 'ta-fram', type: 'drapeteller', id: 'drapeteller', at: [-0.12, 0.24] },
    { a: 'ta-fram', type: 'begerglass', id: 'avfall', storrelse: '100', at: [0.3, 0.12], etikett: 'Avfall' },
    { a: 'ta-fram', type: 'stoppeklokke', id: 'klokke', at: [0.42, 0.1] },
    { a: 'kamera', mot: ['isbad', 'plate', 'rorstativ', 'brett'], vinkel: [2, 28] },
  ],
  steg: [
    {
      tekst: 'Tre vannbad står klare i begerglass: et med vann og is, et på 37 °C og et på 80 °C. Kontroller temperaturen i alle tre.',
      handlinger: [
        { a: 'kamera', mot: ['isbad', 'bad37', 'bad80'], avstand: 0.75, vinkel: [2, 22] },
        vent(5), les('sensor', 'Isbad'), ...malBad('bad37', 'Bad på 37 °C'), ...malBad('bad80', 'Bad på 80 °C'),
      ],
      observer: 'Isvannet holder seg nær 0 °C så lenge det er is igjen i det.',
      forvent: [
        { hva: 'Isbadet er under 5 °C', c: temp('isbad', -0.5, 5) },
        { hva: 'Det andre badet er kroppsvarmt', c: temp('bad37', 35.5, 39) },
        { hva: 'Det tredje badet er rundt 80 °C', c: temp('bad80', 77, 83) },
      ],
    },
    {
      tekst: 'Ha 5,0 mL stivelsesløsning i seks rør. Tilsett 1,0 mL buffer: pH 7 i rør 1 til 4, pH 4 i rør 5 og pH 10 i rør 6. Sett rør 1 i isvannet, rør 3 på 80 °C og resten på 37 °C. La dem stå i 3 minutter.',
      tips: 'Rørene må få samme temperatur som badet før enzymet kommer i.',
      handlinger: [
        { a: 'kamera', mot: ['rorstativ'], avstand: 0.5, vinkel: [2, 14] },
        ...AMYLASERIE.map(([id]): Action => ({ a: 'tilsett', til: id, hva: { sub: 'stivelseslosning', mL: 5 }, metode: 'pipette', varighet: 2 })),
        ...AMYLASERIE.map(([id, sub]): Action => ({ a: 'tilsett', til: id, hva: { sub, mL: 1 }, metode: 'pipette', varighet: 1.5 })),
        { a: 'kamera', mot: ['isbad', 'bad37', 'bad80', 'rorstativ'], avstand: 0.85, vinkel: [2, 22] },
        ...AMYLASERIE.map(([id, , i]): Action => ({ a: 'plasser', id, i, slot: 'bad' })),
        { a: 'vent', s: 180 },
      ],
      observer: 'Løsningene er fargeløse og litt blakke. De ser helt like ut.',
      ferdig: og(...AMYLASERIE.map(([id, , i]): Cond => ({ t: 'plassert', obj: id, i })), { t: 'volum', obj: 'ror6', op: '>', mL: 5 }),
      forvent: [
        { hva: 'Rør 1 er kaldt', c: temp('ror1', 0, 6) },
        { hva: 'Rør 2 er lunkent', c: temp('ror2', 32, 38) },
        { hva: 'Rør 3 er varmt', c: temp('ror3', 65, 80) },
        { hva: 'Det er 0,31 mmol glukoseenheter i hvert rør', c: og(mol('ror2', 'aq:stivelse', 0.0003, 0.000315), mol('ror5', 'aq:stivelse', 0.0003, 0.000315)) },
      ],
    },
    {
      tekst: 'Drypp én dråpe jodløsning i hver av de seks første brønnene i dryppebrettet. De skal brukes til prøver etter 0, 1, 2, 3, 4 og 5 minutter. Ha 2,0 mL vann i rør 4 og 2,0 mL amylaseløsning i rør 1, 3, 5, 6 og til slutt rør 2. Start klokka, og ta med det samme én dråpe fra rør 2 over i den første brønnen.',
      tips: 'Rør 4 er kontrollen. Det får vann i stedet for enzym, men ellers er alt likt.',
      handlinger: [
        { a: 'kamera', mot: 'brett', avstand: 0.34, vinkel: [2, 48] },
        ...[0, 1, 2, 3, 4, 5].map((i) => JOD_PAA(prove(i))),
        { a: 'kamera', mot: ['isbad', 'bad37', 'bad80', 'brett'], avstand: 0.85, vinkel: [2, 24] },
        { a: 'tilsett', til: 'ror4', hva: { sub: 'H2O', mL: 2 }, metode: 'pipette', varighet: 1.5 },
        ...['ror1', 'ror3', 'ror5', 'ror6', 'ror2'].map((id): Action => ({ a: 'tilsett', til: id, hva: { sub: 'amylaselosning', mL: 2 }, metode: 'pipette', varighet: 1.5 })),
        { a: 'nullstill', id: 'klokke' }, sett('klokke', 'gar', true), drypp('ror2', prove(0)),
        { a: 'kamera', mot: 'brett', avstand: 0.34, vinkel: [2, 48] }, vent(2),
      ],
      observer: 'Jodet er brunt. Dråpen fra rør 2 blir blåsvart i samme øyeblikk.',
      slutning: 'Enzymet har ikke rukket å gjøre noe ennå, så det er mye stivelse her. Når en prøve ikke lenger blir mørk, vet vi at stivelsen er brukt opp.',
      ferdig: og({ t: 'volum', obj: 'ror2', op: '>', mL: 7 }, svart(prove(0))),
      forvent: [
        { hva: 'Den første prøven er blåsvart', c: svart(prove(0)) },
        { hva: 'Jodet i de andre brønnene er brunt', c: { t: 'farge', obj: prove(5), hue: [15, 45], metningMin: 0.3, lyshetMin: 0.35 } },
        { hva: 'pH 7,2 i rør 2', c: pH('ror2', 7, 7.4) },
        { hva: 'pH 4,7 i rør 5', c: pH('ror5', 4.4, 5) },
        { hva: 'pH 9,7 i rør 6', c: pH('ror6', 9.5, 9.9) },
      ],
    },
    {
      tekst: 'Ta en ny dråpe fra rør 2 hvert minutt, og drypp den i jodet i neste brønn. Fortsett i 5 minutter.',
      tips: 'Skyll dråpetelleren mellom hver prøve.',
      handlinger: [
        { a: 'kamera', mot: ['bad37', 'brett'], avstand: 0.62, vinkel: [2, 34] },
        ...[1, 2, 3, 4, 5].flatMap((i): Action[] => [etter(60 * i - 1), drypp('ror2', prove(i)), vent(1), ...(i < 5 ? [{ a: 'skyll', id: 'drapeteller', over: 'avfall' } as Action] : [])]),
        { a: 'kamera', mot: 'brett', avstand: 0.32, vinkel: [2, 52] }, vent(1),
      ],
      observer: 'De første prøvene blir blåsvarte, og så blir de mørkt rødbrune. Etter fire–fem minutter blir jodet bare gulbrunt og litt tynnere.',
      slutning: 'Fargen endret seg litt etter litt, så kjedene blir klippet kortere og kortere. Når jodet beholder sin egen farge, er det ikke stivelse igjen i rør 2.',
      ferdig: og(gult(prove(5)), viser('klokke', 280), { t: 'mol', obj: 'ror2', ref: 'aq:stivelse', op: '<', v: 1e-5 }),
      forvent: [
        { hva: 'Etter 1 og 2 min: blåsvart', c: og(svart(prove(1)), svart(prove(2))) },
        { hva: 'Etter 5 min: gulbrunt', c: gult(prove(5)) },
        { hva: 'Stivelsen i rør 2 er brukt opp', c: { t: 'kons', obj: 'ror2', ref: 'aq:stivelse', op: '<', v: 1e-4 } },
        { hva: 'Den er blitt til 0,15 mmol maltose', c: mol('ror2', 'aq:maltose', 0.00014, 0.00016) },
      ],
    },
    {
      tekst: 'Ta rør 2, 4, 5 og 6 opp av badet med en gang, og sett dem i stativet. Drypp 3 dråper jodløsning i hvert, og rist.',
      handlinger: [
        { a: 'kamera', mot: 'rorstativ', avstand: 0.45, vinkel: [2, 12] },
        ...['ror2', 'ror4', 'ror5', 'ror6'].map(tilStativ), ...['ror2', 'ror4', 'ror5', 'ror6'].flatMap(JOD_I), vent(2),
      ],
      observer: 'Bare rør 2, med pH 7, er gult. Rør 5 (pH 4) og rør 6 (pH 10) er blåsvarte, akkurat som rør 4 uten enzym.',
      slutning: 'Uten enzym skjer det ingenting, så det er enzymet som spalter stivelsen. Av de tre pH-verdiene vi prøvde, er 7 den eneste som passer det godt.',
      ferdig: og(gult('ror2'), svart('ror4'), svart('ror5'), svart('ror6')),
      forvent: [
        { hva: 'pH 7: gult', c: gult('ror2') },
        { hva: 'Uten enzym: blåsvart', c: svart('ror4') },
        { hva: 'pH 4: blåsvart', c: svart('ror5') },
        { hva: 'pH 10: blåsvart', c: svart('ror6') },
        { hva: 'Uten enzym er det ikke dannet maltose', c: { t: 'mol', obj: 'ror4', ref: 'aq:maltose', op: '<', v: 1e-7 } },
        { hva: 'Ved pH 4 og pH 10 er over halvparten av stivelsen igjen', c: og({ t: 'mol', obj: 'ror5', ref: 'aq:stivelse', op: '>', v: 0.000154 }, { t: 'mol', obj: 'ror6', ref: 'aq:stivelse', op: '>', v: 0.000154 }) },
      ],
    },
    {
      tekst: 'Tøm og skyll rør 5 og 6. Rør 2 og 4 blir stående til sammenlikning. Når klokka viser 8 minutter, drypper du én dråpe jodløsning i to nye brønner i den fremste raden. Ha en dråpe fra rør 1 (isvann) i den til venstre og en dråpe fra rør 3 (80 °C) i den til høyre. Flytt så begge rørene over i badet på 37 °C, start klokka på nytt, og slå av varmeplata.',
      handlinger: [
        ...['ror5', 'ror6'].map((id): Action => ({ a: 'tøm', id })),
        { a: 'kamera', mot: ['isbad', 'bad80', 'brett'], avstand: 0.8, vinkel: [2, 28] },
        etter(480), JOD_PAA(FRA_IS), JOD_PAA(FRA_80), drypp('ror1', FRA_IS), drypp('ror3', FRA_80),
        { a: 'plasser', id: 'ror1', i: 'bad37', slot: 'bad' }, { a: 'plasser', id: 'ror3', i: 'bad37', slot: 'bad' }, { a: 'nullstill', id: 'klokke' }, sett('klokke', 'gar', true), sett('plate', 'varme', 20),
        { a: 'kamera', mot: ['bad37', 'brett'], avstand: 0.6, vinkel: [2, 32] }, vent(2),
      ],
      observer: 'Begge prøvene er blåsvarte. Verken det kalde eller det varme enzymet har klart jobben. Men er det av samme grunn?',
      slutning: 'Vi vet bare at det er stivelse igjen i begge. Enzymet kan være tregt eller ødelagt, og det finner vi ut når begge rørene får 37 °C.',
      ferdig: og({ t: 'plassert', obj: 'ror1', i: 'bad37' }, { t: 'plassert', obj: 'ror3', i: 'bad37' }),
      forvent: [
        { hva: 'Prøven fra isvann er blåsvart', c: svart(FRA_IS) },
        { hva: 'Prøven fra 80 °C er blåsvart', c: svart(FRA_80) },
        { hva: 'I isvannet er 50–80 % av stivelsen igjen', c: mol('ror1', 'aq:stivelse', 0.000154, 0.000246) },
        { hva: 'På 80 °C er over 40 % igjen', c: { t: 'mol', obj: 'ror3', ref: 'aq:stivelse', op: '>', v: 0.000123 } },
      ],
    },
    {
      tekst: 'La de to rørene stå på 37 °C i 6 minutter. Sett dem i stativet, drypp 3 dråper jodløsning i hvert, og rist.',
      tips: 'Et varmt rør må kjøles før du tilsetter jod. Jodet slipper taket i varm stivelse, så fargen blir svakere enn den skal.',
      handlinger: [
        etter(360), { a: 'kamera', mot: 'rorstativ', avstand: 0.45, vinkel: [2, 12] },
        tilStativ('ror1'), tilStativ('ror3'), ...JOD_I('ror1'), ...JOD_I('ror3'), vent(2),
      ],
      observer: 'Røret som sto i isvann, er nå gult som rør 2. Røret som sto på 80 °C, er fortsatt blåsvart som rør 4.',
      slutning: 'Kulden hadde bare bremset enzymet, for i varmen gjorde det jobben. Varmen på 80 °C ødela det, og da hjelper det ikke å kjøle det ned.',
      ferdig: og(gult('ror1'), svart('ror3')),
      forvent: [
        { hva: 'Fra isvann til 37 °C: gult', c: gult('ror1') },
        { hva: 'Fra 80 °C til 37 °C: blåsvart', c: svart('ror3') },
      ],
    },
  ],
  resultat: [
    'Ved 37 °C og pH 7 er stivelsen borte etter fire–fem minutter. Ved pH 4 og pH 10 er det meste igjen etter samme tid. Kroppstemperatur og nøytral pH, som i munnen, passer altså best.',
    'Kulde og varme ga samme svar etter 8 minutter, men av ulik grunn. Det kalde enzymet var bare langsomt, og det våknet i varmen. Det varme hadde mistet formen for godt.',
    'Hvor mye er spaltet? 5,0 mL av en 1 % løsning inneholder 0,050 g stivelse. Tar det 4,3 minutter, blir det 50 mg / 4,3 min = 12 mg stivelse i minuttet.',
    'Hver glukoseenhet i stivelsen veier 162 g/mol: 0,050 g / 162 g/mol = 0,31 mmol. To enheter gir én maltose, altså 0,15 mmol · 342 g/mol = 0,053 g maltose. Massen er blitt litt større fordi det bygges inn ett vannmolekyl for hver maltose.',
  ],
  ligninger: ['2C₆H₁₀O₅(aq) + H₂O(l) → C₁₂H₂₂O₁₁(aq)'],
  oppsummering: [
    { funn: 'Ved 37 °C og pH 7 var stivelsen borte etter fire–fem minutter.', slutning: 'Amylase klipper stivelse til biter som er for korte for jodet. Jodprøven viser at stivelsen er borte, men ikke hva den er blitt til.' },
    { funn: 'Ved pH 4 og pH 10 var rørene fortsatt blåsvarte.', slutning: 'Enzymet i spytt passer til munnen, der pH er rundt 7. Vil vi vite nøyaktig hva som er best, må vi prøve flere verdier.' },
    { funn: 'Etter isvann kom enzymet i gang igjen, men ikke etter 80 °C.', slutning: 'To rør kan se like ut av helt forskjellig grunn. Først da vi ga dem samme temperatur, så vi hvilket enzym som var ødelagt.' },
  ],
  svar: 'Amylase klipper opp stivelse på noen minutter, og av det vi prøvde, gikk det best ved 37 °C og pH 7. Kulde gjør enzymet tregt, og 80 °C ødelegger det for godt.',
  sporsmal: [
    { q: 'Hva er vitsen med rør 4, som ikke fikk enzym?', a: 'Det viser at stivelsen ikke forsvinner av seg selv når den står i varmt vann. Uten kontrollen kunne vi ikke vært sikre på at det var enzymet som gjorde jobben.' },
    { q: 'Hvorfor virker det kalde enzymet igjen når det blir varmt, men ikke det som har stått på 80 °C?', a: 'I kulde har molekylene bare lite fart, så de støter sjelden sammen. Formen på enzymet er hel. På 80 °C folder proteinet seg ut, og det finner ikke tilbake til den riktige formen. Vi sier at enzymet er denaturert. Det samme skjer med eggehvite i stekepanna.' },
    { q: 'Hvorfor smaker brød søtt når du tygger det lenge?', a: 'Amylasen i spyttet klipper stivelsen i brødet til maltose, som er et sukker.' },
    { q: 'Hva skjer med amylasen når du svelger?', a: 'I magesekken er pH omtrent 1–3. Der mister enzymet formen og slutter å virke. Stivelsen brytes ned videre i tynntarmen, med ny amylase fra bukspyttkjertelen.' },
    { q: 'Enzymløsningen var bare 0,1 %. Hvordan kan så lite spalte så mye stivelse?', a: 'Et enzym er en katalysator. Det blir ikke brukt opp, så det samme molekylet kan klippe tusenvis av ganger.' },
  ],
  feilkilder: [
    'Rørene blir ikke helt like varme som badet, og enzymløsningen er kald når den helles i.',
    'Det er skjønn å avgjøre når jodet ikke lenger blir svart. Fargen går gradvis fra blåsvart via fiolett og rødbrunt til gult.',
    'Dråpetelleren er ikke skylt mellom prøvene.',
    'Dråpene er ulikt store. En for stor prøve kan bruke opp jodet.',
  ],
  relatert: ['pavisning-stivelse-protein-fett', 'pavisning-glukose', 'gjaring-karbondioksid'],
};

// ------------------------------------------------------------------------------------------------ N28

/** Rør, hull i stativet, plante eller ikke og folie eller ikke. De to rørene i lys står nærmest lampa. */
const FOTORIGG: { id: ObjId; hull: number; plante?: ObjId; folie?: ObjId; propp: ObjId }[] = [
  { id: 'ror1', hull: 1, plante: 'kvist1', propp: 'propp1' }, { id: 'ror2', hull: 2, propp: 'propp2' },
  { id: 'ror3', hull: 5, plante: 'kvist3', folie: 'folie3', propp: 'propp3' }, { id: 'ror4', hull: 6, plante: 'kvist4', folie: 'folie4', propp: 'propp4' },
];
const PLASS: Record<ObjId, [number, number]> = {
  kvist1: [-0.62, 0.16], kvist3: [-0.52, 0.16], kvist4: [-0.42, 0.16], propp1: [-0.2, 0.17], propp2: [-0.09, 0.17], propp3: [0.02, 0.17], propp4: [0.13, 0.17], folie3: [-0.1, 0.27], folie4: [0.08, 0.27],
};
const gul: (obj: ObjId) => Cond = (obj) => ({ t: 'farge', obj, hue: [40, 70], metningMin: 0.1 });
const gronn: (obj: ObjId) => Cond = (obj) => ({ t: 'farge', obj, hue: [70, 170], metningMin: 0.05 });
const blaa: (obj: ObjId) => Cond = (obj) => ({ t: 'farge', obj, hue: [185, 250], metningMin: 0.1 });
const fyllRor = (id: ObjId): Action[] => [{ a: 'hell', fra: 'kolbe', til: 'liten', mL: 18 }, { a: 'hell', fra: 'liten', til: id }];
/** Vei kvisten og sett den ned i røret med snittflaten opp. */
const veiKvist = (id: ObjId, ror: ObjId, nr: string): Action[] => [{ a: 'plasser', id, i: 'vekt' }, vent(1.5), les('vekt', `Hornblad til rør ${nr}`), { a: 'plasser', id, i: ror }];
const malRor = (id: ObjId): Action[] => [...(id === 'ror1' ? [] : [{ a: 'skyll', id: 'elektrode', over: 'avfall' } as Action]), { a: 'plasser', id: 'elektrode', i: id }, vent(12), les('meter', `pH i rør ${id.slice(-1)}`)];
const SE_ROR: Action = { a: 'kamera', mot: ['ror1', 'ror4'], avstand: 0.5, vinkel: [2, 8] };

const FOTOSYNTESE: Forsok = {
  id: 'fotosyntese-vannplante',
  tittel: 'Fotosyntese: Planten endrer fargen på vannet',
  niva: 'naturfag', tema: 'Biokjemi',
  ingress: 'Sett en vannplante i gult vann, slå på lampa, og kom tilbake om en time. Da er vannet blått. Hva har planten gjort?',
  minutter: 90, vanskelighet: 2,
  hensikt: 'Vise at en vannplante bruker karbondioksid i lys og lager karbondioksid i mørke.',
  bakgrunn: [
    'Planter lager sukker av karbondioksid og vann. Energien får de fra lyset, og oksygen blir til overs. Det kalles fotosyntese.',
    'Planter ånder også, hele døgnet. I celleåndingen brukes sukker og oksygen, og det dannes karbondioksid. I sterkt lys går fotosyntesen mye fortere enn celleåndingen. I mørket er det bare celleånding.',
    'Karbondioksid gjør vann svakt surt. Tar planten det opp, stiger pH. Indikatoren bromtymolblått (BTB) viser det med farger: gul under pH 6, grønn rundt pH 7 og helt blå over pH 7,6. Mellom dem glir fargene over i hverandre.',
    'Vi bruker hornblad, en vannplante som vokser vilt i Norge. Mange utenlandske oppskrifter bruker vasspest. Den sprer seg så kraftig i norske vann at det er forbudt å innføre, selge og sette den ut.', // FOR-2015-06-19-716 §§ 5 og 9 og vedlegg I (lovdata.no)
  ],
  utstyr: [
    { type: 'reagensror', navn: 'Reagensrør, 16 × 160 mm', antall: 4 },
    { type: 'propp', navn: 'Gummipropp uten hull, til reagensrør', antall: 4 },
    { type: 'reagensrorstativ', navn: 'Reagensrørstativ' },
    { type: 'plantelampe', navn: 'Plantelampe med hvitt LED-lys' },
    { type: 'foliehylse', navn: 'Hylse av aluminiumsfolie', antall: 2 },
    { type: 'vannplante', navn: 'Friske skudd av hornblad, 7 cm', antall: 3 },
    { type: 'erlenmeyerkolbe', navn: 'Erlenmeyerkolbe, 250 mL' },
    { type: 'malesylinder', navn: 'Målesylinder, 100 mL og 25 mL', antall: 2 },
    { type: 'reagensflaske', navn: 'Flaske med springvann' },
    { type: 'drapeteller', navn: 'Dråpeteller' },
    { type: 'vekt', navn: 'Vekt' },
    { type: 'begerglass', navn: 'Begerglass, 250 mL, til skyllevann' },
    { type: 'phmeter', navn: 'pH-meter' },
    { type: 'phelektrode', navn: 'pH-elektrode' },
    { type: 'stoppeklokke', navn: 'Stoppeklokke' },
  ],
  dessuten: ['Lang pinsett til å løfte plantene opp av rørene med', 'Tørkepapir'],
  kjemikalier: [
    { hva: { sub: 'springvann', mL: 100 }, navn: 'Springvann', mengde: '100 mL' },
    { hva: { sub: 'bromtymolblatt', drops: 20 }, navn: 'Bromtymolblått (BTB)', mengde: '20 dråper' },
    { hva: { sub: 'mineralvann', drops: 18 }, navn: 'Mineralvann med kullsyre', mengde: '15–20 dråper' },
  ],
  hms: {
    tekst: [
      'Hold vann og strøm fra hverandre. Tørk opp søl før du slår på lampa, og ta ikke i støpselet med våte hender.',
      'Du kan også få vannet gult ved å blåse forsiktig gjennom et sugerør. Bruk ditt eget, og blås, ikke sug.',
    ],
    vernebriller: true,
    avfall: 'Vannplanter skal aldri ut i naturen eller i vasken, for en bit på noen få centimeter kan bli til en ny bestand. Tørk plantene, og kast dem i restavfallet. Løsningen kan helles i vasken.',
  },
  oppsett: [
    { a: 'ta-fram', type: 'plantelampe', id: 'lampe', at: [-0.33, -0.2] },
    { a: 'ta-fram', type: 'reagensrorstativ', id: 'rorstativ', at: [0, 0] },
    ...FOTORIGG.flatMap(({ id, hull }): Action[] => [{ a: 'ta-fram', type: 'reagensror', id, etikett: id.slice(-1) }, { a: 'plasser', id, i: 'rorstativ', slot: `hull${hull}` }]),
    ...FOTORIGG.map(({ propp }): Action => ({ a: 'ta-fram', type: 'propp', id: propp, storrelse: 'reagensror', at: PLASS[propp] })),
    ...['folie3', 'folie4'].map((id): Action => ({ a: 'ta-fram', type: 'foliehylse', id, at: PLASS[id] })),
    ...['kvist1', 'kvist3', 'kvist4'].map((id): Action => ({ a: 'ta-fram', type: 'vannplante', id, at: PLASS[id] })),
    { a: 'ta-fram', type: 'vekt', id: 'vekt', at: [-0.56, 0] },
    { a: 'ta-fram', type: 'erlenmeyerkolbe', id: 'kolbe', storrelse: '250', at: [0.19, 0], etikett: 'Vann med BTB' },
    { a: 'ta-fram', type: 'malesylinder', id: 'stor', storrelse: '100', at: [0.28, -0.03] },
    { a: 'ta-fram', type: 'malesylinder', id: 'liten', storrelse: '25', at: [0.35, -0.03] },
    { a: 'ta-fram', type: 'reagensflaske', id: 'springvann', storrelse: '500', at: [0.24, -0.17], etikett: 'Springvann', innhold: [{ sub: 'springvann', mL: 300 }] },
    { a: 'ta-fram', type: 'drapeteller', id: 'drapeteller', at: [0.31, 0.15] },
    { a: 'ta-fram', type: 'phmeter', id: 'meter', at: [0.53, -0.02] },
    { a: 'ta-fram', type: 'phelektrode', id: 'elektrode', at: [0.53, 0.14] },
    { a: 'koble', fra: 'elektrode', til: 'meter', med: 'ledning' },
    { a: 'ta-fram', type: 'begerglass', id: 'avfall', storrelse: '250', at: [0.42, 0.25], etikett: 'Avfall' },
    { a: 'ta-fram', type: 'stoppeklokke', id: 'klokke', at: [0.3, 0.25] },
    { a: 'kamera', mot: ['vekt', 'lampe', 'rorstativ', 'meter'], vinkel: [2, 16] },
  ],
  steg: [
    {
      tekst: 'Mål opp 100 mL springvann i kolben, tilsett 20 dråper BTB, og bland. Mål pH. Mål så 18 mL av løsningen over i rør 4.',
      handlinger: [
        { a: 'kamera', mot: ['springvann', 'kolbe', 'liten'], vinkel: [0, 16] },
        { a: 'hell', fra: 'springvann', til: 'stor', mL: 100 }, { a: 'hell', fra: 'stor', til: 'kolbe' },
        { a: 'tilsett', til: 'kolbe', hva: { sub: 'bromtymolblatt', drops: 20 }, metode: 'dråpeteller' }, { a: 'rist', id: 'kolbe', s: 4 },
        { a: 'plasser', id: 'elektrode', i: 'kolbe' }, vent(12), les('meter', 'pH i springvannet'), { a: 'løsne', id: 'elektrode', til: [0.53, 0.14] },
        { a: 'kamera', mot: ['ror4', 'kolbe', 'liten'], vinkel: [0, 14] },
        ...fyllRor('ror4'),
      ],
      observer: 'Vannet er blått med et svakt skjær av grønt, og pH er omtrent 7,5. Springvann inneholder litt hydrogenkarbonat, og derfor er det svakt basisk.',
      ferdig: og(blaa('kolbe'), { t: 'volum', obj: 'ror4', op: '>', mL: 15 }),
      forvent: [
        { hva: 'Springvannet har pH 7,2–7,6', c: pH('kolbe', 7.2, 7.6) },
        { hva: 'Løsningen er blå med et skjær av grønt', c: og(blaa('kolbe'), blaa('ror4')) },
      ],
    },
    {
      tekst: 'Drypp mineralvann i resten av løsningen, og sving kolben mellom dråpene. Stopp når fargen er blitt gul, etter 15–20 dråper. Mål pH.',
      tips: 'Mineralvann er vann med mye karbondioksid. Ikke ha i mer enn du må. Er det for mye, bruker planten hele dagen på å ta det opp.',
      handlinger: [
        { a: 'kamera', mot: 'kolbe', avstand: 0.42, vinkel: [2, 12] },
        { a: 'tilsett', til: 'kolbe', hva: { sub: 'mineralvann', drops: 6 }, metode: 'dråpeteller' }, { a: 'rist', id: 'kolbe', s: 4 }, vent(1),
        { a: 'tilsett', til: 'kolbe', hva: { sub: 'mineralvann', drops: 12 }, metode: 'dråpeteller' }, { a: 'rist', id: 'kolbe', s: 4 }, vent(1),
        { a: 'kamera', mot: ['kolbe', 'meter'], vinkel: [2, 16] },
        { a: 'plasser', id: 'elektrode', i: 'kolbe' }, vent(12), les('meter', 'pH med kullsyre'), { a: 'løsne', id: 'elektrode', til: [0.53, 0.14] },
      ],
      observer: 'Fargen går fra blå via grønn til gul, og pH synker til omtrent 6,2.',
      slutning: 'Gult betyr altså mye karbondioksid i vannet. Tar planten opp gassen, skal fargen gå motsatt vei, mot blått.',
      ferdig: og(gul('kolbe'), { t: 'kons', obj: 'kolbe', ref: 'aq:CO2', op: '>', v: 5e-4 }),
      forvent: [
        { hva: 'pH er 6,0–6,4', c: pH('kolbe', 6, 6.4) },
        { hva: 'Løsningen er gul', c: gul('kolbe') },
      ],
    },
    {
      tekst: 'Mål 18 mL av den gule løsningen over i rør 1, 2 og 3. Kvistene med hornblad er tørket av. Vei dem, og sett én i rør 1, én i rør 3 og én i rør 4. Snittflaten skal peke opp. Sett propp i alle rørene.',
      tips: 'Rør 2 får ingen plante. Det er kontrollen som viser hva lyset gjør alene.',
      handlinger: [
        { a: 'kamera', mot: ['ror1', 'kolbe', 'liten'], vinkel: [0, 14] },
        ...['ror1', 'ror2', 'ror3'].flatMap(fyllRor),
        { a: 'kamera', mot: ['vekt', 'rorstativ'], vinkel: [-2, 18] }, { a: 'nullstill', id: 'vekt' },
        ...FOTORIGG.flatMap(({ id, plante }) => (plante ? veiKvist(plante, id, id.slice(-1)) : [])),
        ...FOTORIGG.map(({ id, propp }): Action => ({ a: 'plasser', id: propp, i: id })), SE_ROR, vent(1),
      ],
      observer: 'Rør 1, 2 og 3 er like gule. Rør 4 er blått. Hver kvist veier 1,0 g.',
      ferdig: og(...FOTORIGG.flatMap(({ id, plante, propp }): Cond[] => [...(plante ? [{ t: 'plassert', obj: plante, i: id } as Cond] : []), { t: 'plassert', obj: propp, i: id }])),
      forvent: [
        { hva: 'Rør 1, 2 og 3 er gule', c: og(gul('ror1'), gul('ror2'), gul('ror3')) },
        { hva: 'Rør 4 er blått', c: blaa('ror4') },
      ],
    },
    {
      tekst: 'Tre en hylse av folie over rør 3 og rør 4, så de står i mørke. Sett lampa 20 cm fra rør 1, slå den på, og start klokka. Følg med i et kvarter.',
      tips: 'LED-lampa gir mye lys og lite varme. En gammeldags lyspære hadde varmet opp rørene, og da måtte du satt et glass vann foran den.',
      handlinger: [
        { a: 'plasser', id: 'folie3', i: 'ror3', slot: 'hylse' }, { a: 'plasser', id: 'folie4', i: 'ror4', slot: 'hylse' },
        { a: 'kamera', mot: ['lampe', 'rorstativ'], vinkel: [2, 14] },
        { a: 'flytt', id: 'lampe', til: [-0.3, 0] },
        sett('lampe', 'pa', true), { a: 'nullstill', id: 'klokke' }, sett('klokke', 'gar', true), vent(3),
        { a: 'kamera', mot: 'ror1', avstand: 0.34, vinkel: [0, 6] },
        { a: 'vent', s: 890 }, vent(4),
      ],
      observer: 'Det kommer små bobler fra stilken på hornbladet i rør 1. Vannet er fortsatt gult. I rør 2 skjer det ingenting.',
      slutning: 'Boblene kommer fra planten, for lyset alene gir ingen. De er trolig oksygen fra fotosyntesen, men det har vi ikke prøvd.',
      ferdig: og({ t: 'tilstand', obj: 'lampe', felt: 'pa', verdi: true }, { t: 'plassert', obj: 'folie3', i: 'ror3' }, { t: 'plassert', obj: 'folie4', i: 'ror4' }, viser('klokke', 800)),
      forvent: [
        { hva: 'Hornbladet i lys lager bobler', c: felt('kvist1', 'bobler', 1) },
        { hva: 'Hornbladet i mørke gjør det ikke', c: og(felt('kvist3', 'bobler', 0, 0), felt('kvist4', 'bobler', 0, 0)) },
        { hva: 'pH stiger i rør 1', c: { t: 'pH', obj: 'ror1', op: '>', v: 6.35 } },
      ],
    },
    {
      tekst: 'Se på rør 1 hvert kvarter, og skriv ned fargen. Vent til det har stått i 75 minutter.',
      handlinger: [
        SE_ROR, { a: 'vent', til: viser('klokke', 1800), maks: 1000 }, vent(2), { a: 'vent', til: viser('klokke', 2700), maks: 1000 }, vent(2),
        { a: 'vent', til: viser('klokke', 3600), maks: 1000 }, vent(2), { a: 'vent', til: viser('klokke', 4500), maks: 1000 }, vent(1),
      ],
      observer: 'Rør 1 blir gulgrønt, så grønt etter omtrent 40 minutter, og blått etter litt over en time. Rør 2 er fortsatt gult.',
      slutning: 'Karbondioksidet i rør 1 er nesten brukt opp. Rør 2 fikk like mye lys og er like gult, så det må være planten som har tatt det.',
      ferdig: og(blaa('ror1'), viser('klokke', 4000)),
      forvent: [
        { hva: 'Rør 1 er blitt blått', c: blaa('ror1') },
        { hva: 'Rør 2, uten plante, er fortsatt gult', c: gul('ror2') },
      ],
    },
    {
      tekst: 'Slå av lampa. Ta folien av rør 3 og rør 4, og sammenlikn fargene i de fire rørene.',
      handlinger: [
        sett('klokke', 'gar', false), sett('lampe', 'pa', false),
        { a: 'løsne', id: 'folie3', til: PLASS.folie3 }, { a: 'løsne', id: 'folie4', til: PLASS.folie4 }, SE_ROR, vent(3),
      ],
      observer: 'Rør 1 (lys og plante) er blått. Rør 2 (lys uten plante) og rør 3 (mørke og plante) er gule. Rør 4 begynte som blått, men er blitt grønt i mørket.',
      slutning: 'Rør 3 viser at planten trenger lys for å ta opp karbondioksid. I rør 4 ble vannet surere, så i mørket gir den fra seg karbondioksid i stedet.',
      ferdig: og({ t: 'tilstand', obj: 'lampe', felt: 'pa', verdi: false }, gronn('ror4')),
      forvent: [
        { hva: 'Lys og plante: blått', c: blaa('ror1') },
        { hva: 'Lys uten plante: gult', c: gul('ror2') },
        { hva: 'Mørke og plante: gult', c: gul('ror3') },
        { hva: 'Mørke og plante, blått fra starten: grønt', c: gronn('ror4') },
      ],
    },
    {
      tekst: 'Ta ut proppene, løft plantene opp, og legg dem til tørk. Mål pH i alle rørene. Skyll elektroden mellom hver måling.',
      handlinger: [
        { a: 'kamera', mot: ['rorstativ', 'meter'], vinkel: [2, 16] },
        ...FOTORIGG.flatMap(({ id, plante, propp }): Action[] => [{ a: 'løsne', id: propp, til: PLASS[propp] }, ...(plante ? [{ a: 'løsne', id: plante, til: PLASS[plante] } as Action] : []), ...malRor(id)]),
      ],
      observer: 'pH er høyest i rør 1, omtrent 7,6. Rør 2 og rør 3 ligger på 6,3, og rør 4 er på 6,9.',
      slutning: 'Tallene bekrefter fargene: I lys steg pH fra 6,2 til 7,6, og i mørke falt den fra 7,5 til 6,9. Men pH-skalaen er ikke jevn, så hvor mye karbondioksid det er, ser vi ikke rett av tallet.',
      ferdig: { t: 'plassert', obj: 'elektrode', i: 'ror4' },
      forvent: [
        { hva: 'Rør 1: pH 7,4–8,0', c: pH('ror1', 7.4, 8) },
        { hva: 'Rør 2: pH 6,1–6,5', c: pH('ror2', 6.05, 6.5) },
        { hva: 'Rør 3: pH 6,0–6,4', c: pH('ror3', 5.95, 6.4) },
        { hva: 'Rør 4: pH 6,6–7,0', c: pH('ror4', 6.6, 7) },
      ],
    },
  ],
  resultat: [
    'Sammenlikn to og to rør. Rør 1 og 2 viser at det er planten, og ikke lyset alene, som endrer fargen. Rør 1 og 3 viser at planten trenger lys for å gjøre det.',
    'Rør 4 viser celleåndingen. I mørket lager planten karbondioksid, og det blå vannet blir surere. Det samme skjer i rør 3, men der er det vanskelig å se fordi vannet var gult fra før.',
    'Hvor mye karbondioksid tok planten opp? Springvannet inneholder 0,65 mmol/L hydrogenkarbonat. Ved pH 6,2 er det 0,98 mmol/L CO₂ i vannet, og ved pH 7,6 bare 0,04 mmol/L. Forskjellen er 0,94 mmol/L · 0,018 L = 17 µmol.',
    'Planten lager like mye oksygen som den bruker karbondioksid: 17 µmol · 24,5 mL/mmol = 0,4 mL. En god del av det løser seg i vannet. Derfor er fargen lettere å følge enn gassen.',
  ],
  ligninger: [
    '6CO₂(aq) + 6H₂O(l) → C₆H₁₂O₆(aq) + 6O₂(g)',
    'C₆H₁₂O₆(aq) + 6O₂(aq) → 6CO₂(aq) + 6H₂O(l)',
    'CO₂(aq) + H₂O(l) ⇌ HCO₃⁻(aq) + H⁺(aq)',
  ],
  oppsummering: [
    { funn: 'I lys gjorde planten gult vann blått. Uten plante skjedde det ingenting.', slutning: 'Vannet ble mindre surt fordi planten tok opp karbondioksid. Det er dette den lager sukker av.' },
    { funn: 'I mørke ble gult vann ikke blått, og blått vann ble grønt.', slutning: 'Uten lys er det bare celleånding. Den foregår nok i lys også, men der ser vi den ikke fordi fotosyntesen bruker mer enn den lager.' },
  ],
  svar: 'I lys tar vannplanten opp mer karbondioksid enn den lager. I mørke er det omvendt, for da ånder den bare, og karbondioksidet gjør vannet surere.',
  sporsmal: [
    { q: 'Hvorfor har vi med et rør uten plante?', a: 'Det viser at lyset alene ikke endrer fargen. Uten den kontrollen kunne vi ikke vært sikre på at det var planten som gjorde det.' },
    { q: 'Hva skjer med karbonet planten tar opp?', a: 'Det blir bygd inn i sukker, og videre i cellulose og andre stoffer i planten.' },
    { q: 'Lager planten karbondioksid også når det er lyst?', a: 'Ja. Celleåndingen går hele døgnet, men i sterkt lys bruker fotosyntesen omtrent ti ganger så mye som celleåndingen lager.' },
    { q: 'Hva skjer med rør 1 hvis det blir stående i mørket over natta?', a: 'Da er det bare celleånding. Karbondioksidet kommer tilbake, og vannet går fra blått til grønt og videre mot gult.' },
    { q: 'Resten av løsningen i den åpne kolben blir også blå etter hvert, enda det ikke er noen plante der. Hvorfor?', a: 'Karbondioksidet slipper ut i lufta, og da stiger pH. Derfor må rørene ha tett propp.' },
    { q: 'Hvordan kan du bruke den samme riggen til å undersøke hva lysstyrken betyr?', a: 'Sett like rør i ulik avstand fra lampa, og ta tida til de er grønne. Alt annet må være likt: vannet, massen av planten og temperaturen.' },
  ],
  feilkilder: [
    'Kvisten er skadet eller har stått lenge i mørke, og da går fotosyntesen saktere.',
    'Det er for mye karbondioksid i vannet fra starten av. 1 mL mineralvann i hvert rør tar mange timer å bruke opp.',
    'Rørene er ikke tette. Da slipper karbondioksid ut, og vannet blir litt mindre surt av seg selv.',
    'Kvistene har ulik masse, eller rørene får ulikt med lys.',
  ],
  relatert: ['havforsuring', 'gjaring-karbondioksid', 'pavisning-oksygen'],
};

// ------------------------------------------------------------------------------------------------ N31

/** Fyll 50 mL kaldt vann i kolben, og mål temperaturen når føleren har stilt seg inn. */
const nyttVann = (mat: string): Action[] => [
  { a: 'kamera', mot: ['vannflaske', 'sylinder', 'kolbe'], vinkel: [-2, 14] },
  { a: 'hell', fra: 'vannflaske', til: 'sylinder', mL: 50 }, { a: 'hell', fra: 'sylinder', til: 'kolbe' }, { a: 'plasser', id: 'sensor', i: 'kolbe' }, vent(20), les('sensor', `${mat}: vann før`),
];
/** Her står holderen når maten tennes, utenfor oppsettet. */
const BRENNPLASS: [number, number] = [0.16, 0.14];
/** Vei holderen. Den blir stående på vekta. */
const veiMat = (mat: string, naar: string): Action[] => [{ a: 'kamera', mot: ['vekt', 'holder'], avstand: 0.5, vinkel: [2, 18] }, { a: 'plasser', id: 'holder', i: 'vekt' }, vent(1.5), les('vekt', `${mat}: holder ${naar}`)];
const TIL_BRENNPLASS: Action = { a: 'løsne', id: 'holder', til: BRENNPLASS };
/** Tenn maten, skyv den under kolben med en gang, og vent til den er brent ut. */
const brennUt = (id: ObjId, mat: string): Action[] => [
  { a: 'kamera', mot: [id, 'kolbe'], avstand: 0.55, vinkel: [4, 10] },
  { a: 'tenn', id }, { a: 'plasser', id: 'holder', i: 'klemme', slot: 'under' }, vent(6),
  { a: 'vent', til: { t: 'tilstand', obj: id, felt: 'tent', verdi: false }, fart: 8, maks: 400 }, { a: 'rør', id: 'kolbe', s: 6 }, vent(5), les('sensor', `${mat}: vann etter`),
];

const ENERGI_MAT: Forsok = {
  id: 'energi-i-nott',
  tittel: 'Hvor mye energi er det i en nøtt?',
  niva: 'naturfag', tema: 'Energi',
  ingress: 'Tenn på en halv nøtt, og se hvor varmt vannet blir. Så regner du ut energien og sammenlikner med det som står på posen.',
  minutter: 45, vanskelighet: 2,
  hensikt: 'Brenne en nøtt og et potetgullflak under en kolbe med vann, regne ut energien per gram og sammenlikne med varedeklarasjonen.',
  bakgrunn: [
    'Mat inneholder kjemisk energi. Kroppen frigjør den litt etter litt i celleåndingen. Når nøtta brenner, frigjøres den på noen minutter som varme og lys. Stoffene som går inn og kommer ut, er de samme: Fett og oksygen blir til karbondioksid og vann.',
    'Varmen fanger vi opp i vann. Det trengs 4,18 J for å varme 1 g vann én grad. Varmen vannet har fått, er q = m · c · ΔT.',
    'Fett har over dobbelt så mye energi per gram som karbohydrat og protein. Nøtter er nesten halvparten fett og brenner derfor lenge og godt.',
    'Mye av varmen går forbi kolben og ut i rommet. Derfor blir målingen alltid lavere enn tallet på pakken. Målt energi delt på energien i maten kaller vi virkningsgraden.',
  ],
  utstyr: [
    { type: 'erlenmeyerkolbe', navn: 'Erlenmeyerkolbe, 100 mL' },
    { type: 'stativ', navn: 'Stativ' },
    { type: 'klemme', navn: 'Klemme' },
    { type: 'temperatursensor', navn: 'Digital temperatursensor' },
    { type: 'matholder', navn: 'Nål i kork på folieskål' },
    { type: 'mat', navn: 'Halv cashewnøtt og potetgullflak', antall: 2 },
    { type: 'vekt', navn: 'Vekt som viser 0,01 g' },
    { type: 'malesylinder', navn: 'Målesylinder, 50 mL' },
    { type: 'reagensflaske', navn: 'Flaske med kaldt vann' },
    { type: 'glasstav', navn: 'Glasstav' },
    { type: 'lighter', navn: 'Lighter' },
  ],
  kjemikalier: [
    { hva: { sub: 'H2O', mL: 100 }, navn: 'Kaldt vann', mengde: '2 · 50 mL' },
  ],
  hms: {
    tekst: [
      'Spør om nøtteallergi før timen. Er noen i klassen allergiske, eller noen som skal bruke rommet etterpå, skal dere ikke brenne nøtter i det hele tatt. Bruk bare potetgull eller knekkebrød.',
      'Bruk vernebriller, og ha håret samlet. Arbeid på et ildfast underlag i avtrekk eller i et rom med god lufting.',
      'Kolben, klemma og holderen er varme lenge etter at flammen er slukket.',
      'Ingen skal spise av maten på laben.',
    ],
    vernebriller: true, avtrekk: true,
    avfall: 'Kalde rester kastes i restavfallet. Vannet kan helles i vasken.',
  },
  oppsett: [
    { a: 'ta-fram', type: 'stativ', id: 'stativ', at: [-0.06, -0.06] },
    { a: 'ta-fram', type: 'klemme', id: 'klemme', state: { hoyde: 0.17 } }, { a: 'plasser', id: 'klemme', i: 'stativ' },
    { a: 'ta-fram', type: 'erlenmeyerkolbe', id: 'kolbe', storrelse: '100' }, { a: 'plasser', id: 'kolbe', i: 'klemme' },
    { a: 'ta-fram', type: 'temperatursensor', id: 'sensor', at: [-0.1, 0.24] },
    { a: 'ta-fram', type: 'reagensflaske', id: 'vannflaske', storrelse: '250', at: [-0.3, -0.12], etikett: 'Vann', innhold: [{ sub: 'H2O', mL: 200 }] },
    { a: 'ta-fram', type: 'malesylinder', id: 'sylinder', storrelse: '50', at: [-0.27, 0.02] },
    { a: 'ta-fram', type: 'matholder', id: 'holder', at: BRENNPLASS },
    { a: 'ta-fram', type: 'mat', id: 'nott', storrelse: 'cashewnott', at: [0.27, 0.16] },
    { a: 'ta-fram', type: 'mat', id: 'flak', storrelse: 'potetgull', at: [0.36, 0.16] },
    { a: 'ta-fram', type: 'vekt', id: 'vekt', at: [0.36, -0.04] },
    { a: 'ta-fram', type: 'lighter', id: 'lighter', at: [0.18, 0.26] },
    { a: 'ta-fram', type: 'glasstav', id: 'glasstav', at: [-0.1, 0.29] },
    { a: 'kamera', mot: ['vannflaske', 'stativ', 'holder', 'vekt'], vinkel: [2, 16] },
  ],
  steg: [
    {
      tekst: 'Mål opp 50 mL kaldt vann, og hell det i kolben. Mål temperaturen.',
      tips: 'Klemma er stilt slik at kolben kommer til å henge omtrent 3 cm over nøtta.',
      handlinger: [...nyttVann('Nøtt')],
      observer: 'Vannet har romtemperatur, omtrent 20 °C.',
      ferdig: og({ t: 'volum', obj: 'kolbe', op: '>', mL: 45 }, { t: 'plassert', obj: 'sensor', i: 'kolbe' }),
      forvent: [{ hva: 'Det er 50 mL vann på 20 °C i kolben', c: og(temp('kolbe', 19, 21), { t: 'volum', obj: 'kolbe', op: '>', mL: 49 }, { t: 'volum', obj: 'kolbe', op: '<', mL: 51 }) }],
    },
    {
      tekst: 'Vei holderen tom, sett nøtta på nåla, og vei på nytt.',
      tips: 'Vi veier hele holderen med folieskåla. Den tar imot aske og fett, så ingenting blir borte.',
      handlinger: [
        ...veiMat('Nøtt', 'tom'), { a: 'plasser', id: 'nott', i: 'holder' }, vent(1.5), les('vekt', 'Nøtt: holder før'), TIL_BRENNPLASS,
      ],
      observer: 'Den halve nøtta veier 0,50 g.',
      ferdig: { t: 'plassert', obj: 'nott', i: 'holder' },
    },
    {
      tekst: 'Hold flammen mot nøtta til den brenner av seg selv. Skyv holderen inn under kolben med en gang. Vent til flammen dør ut, rør forsiktig, og les av den høyeste temperaturen.',
      tips: 'Det tar 10–20 sekunder før nøtta tar fyr. Alt som brenner før holderen er på plass under kolben, er varme du mister.',
      handlinger: brennUt('nott', 'Nøtt'),
      observer: 'Nøtta brenner med gul flamme i omtrent tre minutter, og det legger seg svart sot under kolben. Vannet blir rundt 20 grader varmere.',
      slutning: 'Energien i nøtta er blitt til varme, og noe av den havnet i vannet. Sota viser at ikke alt brant helt opp, så litt energi er igjen der.',
      ferdig: og(temp('kolbe', 35, 55), { t: 'tilstand', obj: 'nott', felt: 'tent', verdi: false }),
      forvent: [
        { hva: 'Vannet er 18–28 grader varmere', c: temp('kolbe', 38, 48) },
        { hva: 'Kolben er sotet', c: felt('kolbe', 'sot', 0.2) },
        { hva: 'Bare kull og aske er igjen', c: felt('nott', 'brenselG', 0, 0.02) },
      ],
    },
    {
      tekst: 'Vent til holderen er kald, og vei den igjen. Forskjellen er det som har brent.',
      handlinger: [TIL_BRENNPLASS, { a: 'vent', s: 60 }, ...veiMat('Nøtt', 'etter')],
      observer: 'Det er igjen en svart klump på omtrent 0,05 g. Altså har 0,45 g av nøtta brent.',
      slutning: 'Vannet fikk 50 g · 4,18 J/(g · K) · 20,2 K = 4,2 kJ fra 0,45 g nøtt. Det er 9,4 kJ/g, og regnet per gram kan vi sammenlikne ulik mat.',
      ferdig: { t: 'plassert', obj: 'holder', i: 'vekt' },
      forvent: [{ hva: 'Holderen med resten av nøtta veier 6,25 g', c: viser('vekt', 6.23, 6.28) }],
    },
    {
      tekst: 'Tøm kolben, tørk av sota, og hell i 50 mL nytt, kaldt vann. Ta resten av nøtta av nåla, vei holderen, sett på et potetgullflak, og vei på nytt.',
      tips: 'Vil du sammenlikne to slags mat, må alt annet være likt: vannet, kolben og avstanden.',
      handlinger: [
        { a: 'løsne', id: 'sensor', til: [-0.1, 0.24] }, { a: 'tøm', id: 'kolbe' }, ...nyttVann('Potetgull'),
        { a: 'kamera', mot: ['vekt', 'holder'], avstand: 0.5, vinkel: [2, 18] }, { a: 'fjern', id: 'nott' },
        ...veiMat('Potetgull', 'tom'), { a: 'plasser', id: 'flak', i: 'holder' }, vent(1.5), les('vekt', 'Potetgull: holder før'), TIL_BRENNPLASS,
      ],
      observer: 'Et stort flak veier 1,7 g, mer enn tre ganger så mye som den halve nøtta.',
      ferdig: og({ t: 'plassert', obj: 'flak', i: 'holder' }, { t: 'volum', obj: 'kolbe', op: '>', mL: 45 }),
      forvent: [{ hva: 'Det er 50 mL kaldt vann i kolben', c: og(temp('kolbe', 19, 24), { t: 'volum', obj: 'kolbe', op: '>', mL: 49 }) }],
    },
    {
      tekst: 'Tenn flaket, og skyv det inn under kolben. Les av den høyeste temperaturen, og vei holderen når den er kald.',
      handlinger: [...brennUt('flak', 'Potetgull'), TIL_BRENNPLASS, { a: 'vent', s: 60 }, ...veiMat('Potetgull', 'etter')],
      observer: 'Potetgullet tar fyr med en gang og brenner med stor flamme. Det meste av varmen slår opp langs sidene av kolben. Vannet blir varmere enn med nøtta, men så har det også brent mer mat.',
      slutning: 'Vannet ble 40,8 grader varmere, men da hadde 1,53 g brent. Det gir 5,6 kJ/g, så det er nøtta som gir mest for hvert gram.',
      ferdig: og(temp('kolbe', 40, 90), { t: 'tilstand', obj: 'flak', felt: 'tent', verdi: false }),
      forvent: [{ hva: 'Det meste av flaket har brent', c: felt('flak', 'brenselG', 0, 0.06) }],
    },
  ],
  resultat: [
    'Nøtt: 0,45 g brant, og 50 mL vann ble 20,2 grader varmere. q = 50 g · 4,18 J/(g · K) · 20,2 K = 4220 J = 4,22 kJ. Per gram blir det 4,22 kJ / 0,45 g = 9,4 kJ/g.',
    'På posen står det 2458 kJ per 100 g, altså 24,6 kJ/g. Virkningsgraden er 9,4 / 24,6 = 38 %. Resten av varmen gikk til lufta, glasset og stativet.',
    'Potetgull: 1,53 g brant, og vannet ble 40,8 grader varmere. Det gir 8,5 kJ og 5,6 kJ/g. På posen står det 2093 kJ per 100 g, altså 20,9 kJ/g. Virkningsgraden er bare 27 %, for den store flammen slår forbi kolben.',
    'Rekkefølgen er likevel riktig: Det er mer energi i ett gram nøtt enn i ett gram potetgull. Cashewnøtter er 44 % fett, og potetgull er 29 %.',
    'Andre som har gjort forsøket med en peanøtt, har fått 11–12 kJ/g når de satte en skjerm rundt flammen. Det er omtrent halvparten av tallet på posen.',
  ],
  ligninger: ['C₅₇H₁₀₄O₆(l) + 80O₂(g) → 57CO₂(g) + 52H₂O(g)'],
  oppsummering: [
    { funn: 'Nøtta ga 9,4 kJ/g, og potetgullet ga 5,6 kJ/g.', slutning: 'Posene viser den samme rekkefølgen. Det passer med at nøtta har mest fett, men fettet målte vi ikke selv.' },
    { funn: 'På posene står det 24,6 og 20,9 kJ/g.', slutning: 'Vannet fikk bare 38 % og 27 % av energien. Tapet var ulikt, så forskjellen på nøtt og potetgull ser større ut hos oss enn den er.' },
  ],
  svar: 'Vi målte 9,4 kJ/g i nøtta og 5,6 kJ/g i potetgullet. Det er under halvparten av det som står på posene, for mye av varmen går forbi kolben og ut i rommet.',
  sporsmal: [
    { q: 'Hvorfor blir svaret lavere enn det som står på pakken?', a: 'Mye av varmen går til lufta og glasset. Sota viser dessuten at forbrenningen ikke er fullstendig: Karbonet i sota kunne ha brent og gitt mer varme.' },
    { q: 'Hvordan kan du få et bedre resultat?', a: 'Sett en skjerm av folie rundt flammen, ha lokk på kolben, og sørg for at det er kort vei fra flammen til glasset.' },
    { q: 'Hvorfor er det mer energi i nøtta enn i potetgullet?', a: 'Den inneholder mer fett. Fett gir 37 kJ per gram, mens karbohydrat og protein bare gir 17.' },
    { q: 'Hvor kom energien i nøtta fra?', a: 'Fra sola. Treet lagret den i fett gjennom fotosyntesen.' },
    { q: 'En gutt trenger 11 000 kJ per dag. Hvor mange gram cashewnøtter svarer det til?', a: '11 000 kJ / 24,6 kJ/g = 447 g, altså nesten en halv kilo.' },
  ],
  feilkilder: [
    'Varme som går forbi kolben. Dette er den klart største feilkilden.',
    'Maten brenner litt før den kommer på plass under kolben.',
    'Sot isolerer glasset, og varmen som glasset selv tar opp, er ikke regnet med.',
    'Vekta viser 0,01 g. For en halv nøtt er det en usikkerhet på 2 %.',
  ],
  relatert: ['stearinlys-forbrenning', 'eksoterm-endoterm', 'pavisning-stivelse-protein-fett', 'fotosyntese-vannplante'],
};

// ------------------------------------------------------------------------------------------------ N33

/** Metall, masse (g) av tre like stenger, plass fra venstre og navnet på målingene. Volumene er 10, 10, 10 og 12 cm³. */
const METALLER: { id: string; g: number; x: number; navn: string; merke: string }[] = [
  { id: 'Al', g: 27, x: -0.18, navn: 'aluminium', merke: 'Aluminium' }, { id: 'Fe', g: 78.7, x: -0.05, navn: 'jern', merke: 'Jern' },
  { id: 'Cu', g: 89.6, x: 0.08, navn: 'kobber', merke: 'Kobber' }, { id: 'Zn', g: 85.6, x: 0.21, navn: 'ukjent metall', merke: 'Ukjent' },
];
/** Vei metallet i den nullstilte skåla, la det gli ned i sylinderen, og les av i øyehøyde. */
const veiOgSenk = ({ id, x, navn }: (typeof METALLER)[number]): Action[] => [
  { a: 'kamera', mot: ['vekt', `skal${id}`], avstand: 0.6, vinkel: [2, 24] },
  { a: 'nullstill', id: 'vekt' }, { a: 'hell', fra: `skal${id}`, til: 'tom' }, vent(2.5), les('vekt', `Masse, ${navn}`),
  { a: 'kamera', mot: [x, 0.08, 0], avstand: 0.4, vinkel: [0, 4] },
  { a: 'hell', fra: 'tom', til: `syl${id}` }, vent(3), les(`syl${id}`, `Vann og ${navn}`), vent(1.5),
];
const senket = (id: string, min: number): Cond => og({ t: 'fast', obj: `syl${id}`, sub: id, minG: min }, { t: 'volum', obj: `syl${id}`, op: '>', mL: 49 });

const TETTHET: Forsok = {
  id: 'tetthet-metaller',
  tittel: 'Tetthet: hva veier en kubikkcentimeter?',
  niva: 'naturfag', tema: 'Stoffers egenskaper',
  ingress: 'Mål hvor mye plass et metall tar, med vann. Så avslører du et ukjent metall med vekt og målesylinder.',
  minutter: 30, vanskelighet: 1,
  hensikt: 'Finne tettheten til aluminium, jern og kobber, og bruke tettheten til å kjenne igjen et ukjent metall.',
  bakgrunn: [
    'Tetthet er hvor mye én kubikkcentimeter av et stoff veier. Du finner den ved å dele massen på volumet: ρ = m / V. Tegnet ρ er den greske bokstaven rho. Vann har tettheten 1,0 g/cm³.',
    'Volumet kan du måle med vann. Metallet skyver unna like mye vann som sitt eget volum, og vannet i målesylinderen stiger. 1 mL er det samme som 1 cm³.',
    'Tettheten er den samme enten biten er stor eller liten. Derfor kan du bruke den til å kjenne igjen et stoff.',
    'Tettheten til noen metaller i g/cm³: magnesium 1,74, aluminium 2,70, titan 4,51, sink 7,13, jern 7,87, messing 8,4, kobber 8,96, bly 11,3.',
  ],
  utstyr: [
    { type: 'vekt', navn: 'Vekt' },
    { type: 'malesylinder', navn: 'Målesylinder, 100 mL', antall: 4 },
    { type: 'urglass', navn: 'Urglass', antall: 5 },
    { type: 'magnet', navn: 'Magnet' },
  ],
  dessuten: ['Lommeregner', 'Tørkepapir'],
  kjemikalier: [
    { hva: { sub: 'Al', g: 27, form: 'stang' }, navn: 'Aluminium, Al, korte stenger', mengde: '27,0 g (10 cm³)' },
    { hva: { sub: 'Fe', g: 78.7, form: 'stang' }, navn: 'Jern, Fe, korte stenger', mengde: '78,7 g (10 cm³)' },
    { hva: { sub: 'Cu', g: 89.6, form: 'stang' }, navn: 'Kobber, Cu, korte stenger', mengde: '89,6 g (10 cm³)' },
    { hva: { sub: 'Zn', g: 85.6, form: 'stang' }, navn: 'Ukjent metall, korte stenger (fasit: sink, Zn)', mengde: '85,6 g (12 cm³)' },
    { hva: { sub: 'H2O', mL: 200 }, navn: 'Vann', mengde: '50 mL i hver målesylinder' },
  ],
  hms: {
    tekst: [
      'Metallbitene er tunge. Slipper du dem rett ned i målesylinderen, kan bunnen sprekke. Hold sylinderen på skrå, og la dem gli ned langs glasset.',
      'Bruk vernebriller i tilfelle glasset knuser. Tørk opp vannsøl, så ingen sklir.',
    ],
    vernebriller: true,
    avfall: 'Tørk metallene, og lever dem tilbake. De kan brukes igjen. Vannet helles i vasken.',
  },
  oppsett: [
    { a: 'ta-fram', type: 'vekt', id: 'vekt', at: [-0.4, 0] },
    { a: 'ta-fram', type: 'urglass', id: 'tom' }, { a: 'plasser', id: 'tom', i: 'vekt' },
    ...METALLER.flatMap(({ id, g, x, merke }): Action[] => [
      { a: 'ta-fram', type: 'malesylinder', id: `syl${id}`, storrelse: '100', at: [x, 0], etikett: merke },
      { a: 'ta-fram', type: 'urglass', id: `skal${id}`, at: [x, 0.17], etikett: merke, innhold: [{ sub: id, g, form: 'stang' }] },
    ]),
    { a: 'ta-fram', type: 'magnet', id: 'magnet', at: [0.34, 0.17] },
    { a: 'kamera', mot: ['vekt', 'sylAl', 'sylZn', 'skalAl', 'skalZn'], vinkel: [2, 24] },
  ],
  steg: [
    {
      tekst: 'Hell 50 mL vann i hver av de fire målesylindrene. Les av nederst på den buede vannflata, med øyet i samme høyde.',
      tips: 'Har du bare én målesylinder, tømmer du den og fyller i 50 mL på nytt til hver prøve.',
      handlinger: [
        { a: 'kamera', mot: ['sylAl', 'sylZn'], avstand: 0.62, vinkel: [0, 10] },
        ...METALLER.map(({ id }): Action => ({ a: 'tilsett', til: `syl${id}`, hva: { sub: 'H2O', mL: 50 }, metode: 'hell', varighet: 3 })),
        { a: 'kamera', mot: ['sylAl', 'sylZn'], avstand: 0.5, vinkel: [0, 3] }, vent(1.5), les('sylAl', 'Vann før'),
      ],
      observer: 'Vannet står på 50 mL i alle fire.',
      ferdig: og(...METALLER.map(({ id }): Cond => ({ t: 'volum', obj: `syl${id}`, op: '>', mL: 48 }))),
      forvent: METALLER.map(({ id, merke }) => ({ hva: `${merke}: 50 mL vann`, c: viser(`syl${id}`, 49.5, 50.5) })),
    },
    {
      tekst: 'Nullstill vekta med et tomt urglass på. Vei aluminiumet. La det gli ned i den første målesylinderen, og les av hvor høyt vannet står nå.',
      tips: 'Metallet må ligge helt under vann. Sitter det luftbobler på det, banker du lett på glasset.',
      handlinger: veiOgSenk(METALLER[0]),
      observer: 'Aluminiumet veier 27,0 g. Vannet stiger fra 50 til 60 mL, så volumet er 10 cm³. Tettheten blir 27,0 g / 10 cm³ = 2,7 g/cm³.',
      slutning: 'Én kubikkcentimeter aluminium veier altså 2,7 g. Det stemmer med tabellen, så vi kan stole på målemetoden når vi går videre.',
      ferdig: senket('Al', 26),
      forvent: [{ hva: 'Vekta er tilbake på null, og vannet står på 60 mL', c: og(viser('vekt', -0.05, 0.05), viser('sylAl', 59.5, 60.5)) }],
    },
    {
      tekst: 'Gjør det samme med jernet. Regn ut tettheten.',
      tips: 'Volumet er forskjellen mellom de to avlesningene, ikke det sylinderen viser til slutt.',
      handlinger: veiOgSenk(METALLER[1]),
      observer: 'Jernet veier 78,7 g, og også her stiger vannet til 60 mL. Tettheten blir 78,7 g / 10 cm³ = 7,9 g/cm³. Jernet tar like mye plass som aluminiumet, men veier nesten tre ganger så mye.',
      slutning: 'Volumet er det samme, så forskjellen må ligge i selve stoffet. Da kan tettheten skille to grå metaller som likner på hverandre.',
      ferdig: senket('Fe', 78),
      forvent: [{ hva: 'Vannet står på 60 mL', c: viser('sylFe', 59.5, 60.5) }],
    },
    {
      tekst: 'Gjør det samme med kobberet, og regn ut tettheten.',
      handlinger: veiOgSenk(METALLER[2]),
      observer: 'Kobberet veier 89,6 g, og vannet stiger til 60 mL igjen. Tettheten blir 89,6 g / 10 cm³ = 9,0 g/cm³.',
      ferdig: senket('Cu', 89),
      forvent: [{ hva: 'Vannet står på 60 mL', c: viser('sylCu', 59.5, 60.5) }],
    },
    {
      tekst: 'Prøv om magneten trekker på det ukjente metallet. Vei det, og mål volumet på samme måte. Regn ut tettheten, og let i tallene under «Bakgrunn». Hvilket metall er det?',
      tips: 'Det ukjente metallet er lysegrått, akkurat som aluminium. Fargen er altså ikke nok til å kjenne det igjen.',
      handlinger: [
        { a: 'kamera', mot: ['skalZn', 'magnet'], avstand: 0.42, vinkel: [2, 26] }, { a: 'test', verktoy: 'magnet', i: 'skalZn' },
        ...veiOgSenk(METALLER[3]), { a: 'kamera', mot: ['sylAl', 'sylZn'], avstand: 0.5, vinkel: [0, 3] }, vent(2),
      ],
      observer: 'Magneten trekker ikke på metallet. Det veier 85,6 g, og vannet stiger til 62 mL.',
      slutning: 'Tettheten er 85,6 g / 12 cm³ = 7,1 g/cm³. Det ligger nærmest sink, og jern er utelukket fordi magneten ikke virker.',
      ferdig: senket('Zn', 85),
      forvent: [
        { hva: 'Metallet er ikke magnetisk', c: hendt('test-umagnetisk') },
        { hva: 'Vannet står på 62 mL', c: viser('sylZn', 61.5, 62.5) },
        { hva: 'De fire sylindrene viser 60, 60, 60 og 62 mL', c: og(viser('sylAl', 59.5, 60.5), viser('sylFe', 59.5, 60.5), viser('sylCu', 59.5, 60.5)) },
      ],
    },
  ],
  resultat: [
    'Det ukjente metallet har tettheten 85,6 g / 12 cm³ = 7,1 g/cm³. Det passer med sink, som har 7,13 g/cm³. Det neste i lista er jern med 7,87 g/cm³, men jern ville hengt fast i magneten.',
    'De tre andre stemmer godt med tabellen: aluminium 2,7, jern 7,9 og kobber 9,0 g/cm³. Én kubikkcentimeter kobber veier altså over tre ganger så mye som én kubikkcentimeter aluminium.',
    'Det er to grunner til forskjellen. Et kobberatom veier mer enn dobbelt så mye som et aluminiumatom, og atomene i kobber ligger tettere sammen.',
  ],
  ligninger: ['ρ = m / V', 'V = V(etter) − V(før)'],
  oppsummering: [
    { funn: '10 cm³ av aluminium, jern og kobber veide 27,0 g, 78,7 g og 89,6 g.', slutning: 'Hvert metall har sin egen tetthet: 2,7, 7,9 og 9,0 g/cm³. Derfor kan vi bruke den som kjennetegn.' },
    { funn: 'Det ukjente metallet så ut som aluminium, men 12 cm³ veide 85,6 g.', slutning: 'Aluminium ville bare ha veid 32 g. Vekt og volum sammen sier mer enn fargen.' },
    { funn: 'Vannet steg med 12 mL, og vi kan lese av omtrent en halv milliliter feil.', slutning: 'Tettheten ligger da mellom 6,8 og 7,4 g/cm³, og i tabellen passer bare sink. Tinn har 7,3 og står ikke i tabellen, så helt sikre er vi ikke.' },
  ],
  svar: 'Aluminium har tettheten 2,7 g/cm³, jern 7,9 og kobber 9,0. Det ukjente metallet har 7,1 g/cm³ og er ikke magnetisk, så det er trolig sink.',
  sporsmal: [
    { q: 'Det ukjente metallet veier mer enn jernet og mindre enn kobberet. Hvorfor kan du ikke finne ut hva det er fra massen alene?', a: 'Massen avhenger også av hvor stor biten er. Sink er lettere enn jern per kubikkcentimeter, men det er mer av den. Du må dele på volumet for å kunne sammenlikne.' },
    { q: 'Du sager en kobberstang i to like deler. Hva skjer med massen, volumet og tettheten til hver del?', a: 'Massen og volumet blir halvparten. Tettheten er den samme.' },
    { q: 'Tinn har tettheten 7,3 g/cm³. Kan du være sikker på at metallet ikke er tinn?', a: 'Ikke helt. Leser du av en halv milliliter feil, blir svaret et sted mellom 6,8 og 7,4 g/cm³. Med en større bit betyr feilen mindre, og da blir svaret sikrere.' },
    { q: 'En ring veier 5,8 g og har volumet 0,50 cm³. Rent gull har tettheten 19,3 g/cm³. Er ringen av rent gull?', a: 'Nei. Tettheten er 5,8 g / 0,50 cm³ = 11,6 g/cm³. Gullet er blandet med lettere metaller, eller så er ringen bare forgylt.' },
    { q: 'Kan du måle volumet til en trekloss på samme måte?', a: 'Ikke uten videre, for tre har lavere tetthet enn vann og flyter. Du må skyve klossen helt under med noe tynt, for eksempel en nål.' },
  ],
  feilkilder: [
    'Vannet leses av på skrå eller øverst på den buede flata.',
    'Luftbobler på metallet gjør at volumet ser for stort ut.',
    'Vann skvetter ut når metallet slippes ned.',
    'Metallet er ikke rent. Mye av det vi kaller jern, er stål, og det finnes mange legeringer av aluminium.',
  ],
  relatert: ['massebevaring', 'jern-og-svovel', 'spenningsrekka'],
};

export const NATURFAG_C: Forsok[] = [GJARING, AMYLASE, FOTOSYNTESE, ENERGI_MAT, LEDNINGSEVNE, TERMISK_SPALTING, AMMONIAKK, TETTHET];
