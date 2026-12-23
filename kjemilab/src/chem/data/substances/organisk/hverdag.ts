/**
 * Hverdagsvarer elever vil prøve: te, kaffe, saft, krydder, såpe, lim, aske, tabletter og metallting.
 * Sammensetningene er typiske verdier fra Matvaretabellen, Felleskatalogen og sikkerhetsdatablad, avrundet. Delene summerer til tettheten.
 */
import type { Substance } from '../../../types.ts';

const FELLES = { formula: '', synonymer: [], former: [], ghs: [], paaHylla: true } as const;
type Vare = Pick<Substance, 'id' | 'navn' | 'trivial' | 'farge' | 'beskrivelse'> & { deler: NonNullable<Substance['blanding']>['deler'] } & Partial<Substance>;
/** Væske: resten opp til tettheten er vann. Oppskriften er per liter. */
const vaeske = ({ deler, tetthet = 1, ...v }: Vare): Substance => ({
  ...FELLES, fase: 'l', klasse: ['husholdning'], ...v, former: [], synonymer: v.synonymer ?? [], ghs: v.ghs ?? [], tetthet,
  blanding: { per: 'L', tetthet, deler: [...deler, { sub: 'H2O', g: +(1000 * tetthet - deler.reduce((s, d) => s + (d.g ?? 0), 0)).toFixed(4) }] },
});
/** Fast vare, per 100 g. */
const fast = ({ deler, tetthet = 1, ...v }: Vare): Substance => ({
  ...FELLES, fase: 's', klasse: ['husholdning'], ...v, former: v.former ?? ['pulver'], synonymer: v.synonymer ?? [], ghs: v.ghs ?? [], tetthet, blanding: { per: '100g', tetthet, deler },
});

// prettier-ignore
export const HVERDAG: Substance[] = [
  // ---------------------------------------------------------------- drikke og saft
  vaeske({
    id: 'te', navn: 'svart te', trivial: ['te', 'svart te', 'kald te', 'tevann'], synonymer: ['tea', 'black tea'], farge: '#a9551c',
    deler: [{ sub: 'polyfenolbrun', g: 0.06 }, { sub: 'gallussyre', g: 0.6 }, { sub: 'koffein', g: 0.2 }, { sub: 'KOH', g: 0.185 }],
    beskrivelse: 'Rødbrun trekk av teblader. Garvestoffene blekner i syre og mørkner i base, og gir blåsvart farge med jernsalter. pH ca. 5.',
  }),
  vaeske({
    id: 'kaffe', navn: 'kaffe', trivial: ['svart kaffe', 'filterkaffe'], synonymer: ['coffee'], farge: '#2a1508', tetthet: 1.003,
    deler: [{ sub: 'polyfenolbrun', g: 0.9 }, { sub: 'sukkerkulor', g: 6 }, { sub: 'gallussyre', g: 0.5 }, { sub: 'koffein', g: 0.5 }, { sub: 'KOH', g: 0.18 }],
    beskrivelse: 'Mørkebrun drikk med brente sukkerstoffer, garvestoffer og koffein. pH ca. 5. Blir litt mørkere i base.',
  }),
  vaeske({
    id: 'rodbetsaft', navn: 'rødbetsaft', trivial: ['rødbete', 'rødbetejuice', 'rødbeteindikator', 'rødbetvann'], synonymer: ['beetroot juice', 'beet juice'], farge: '#8a0f3c', tetthet: 1.03, klasse: ['indikator', 'husholdning'],
    deler: [{ sub: 'betanin_pulver', g: 0.4 }, { sub: 'sakkarose', g: 70 }, { sub: 'sitronsyre', g: 1.2 }, { sub: 'KOH', g: 0.86 }],
    beskrivelse: 'Mørkerød saft. Fargestoffet betanin er rødt fra pH 3 til 7, blir rødfiolett i svak base og spaltes til et gult stoff i sterk base.',
  }),
  vaeske({
    id: 'blabaersaft', navn: 'blåbærsaft', trivial: ['blåbær', 'blåbærjuice'], synonymer: ['blueberry juice', 'bilberry juice'], farge: '#4b0f33', tetthet: 1.035, klasse: ['indikator', 'husholdning'],
    deler: [{ sub: 'antocyanin_pulver', g: 0.6 }, { sub: 'flavonoid_pulver', g: 0.06 }, { sub: 'glukose', g: 30 }, { sub: 'fruktose', g: 33 }, { sub: 'sitronsyre', g: 6 }, { sub: 'KOH', g: 0.8 }],
    beskrivelse: 'Mørk rødfiolett saft av blåbær. Antocyaninene er røde i syre og blir blå og grønne i base, slik som i rødkål. pH ca. 3.',
  }),
  vaeske({
    id: 'solbaersaft', navn: 'solbærsaft', trivial: ['solbær', 'solbærsirup', 'solbærtoddy'], synonymer: ['blackcurrant juice'], farge: '#57102c', tetthet: 1.045, klasse: ['indikator', 'husholdning'],
    deler: [{ sub: 'antocyanin_pulver', g: 0.5 }, { sub: 'flavonoid_pulver', g: 0.04 }, { sub: 'sakkarose', g: 95 }, { sub: 'sitronsyre', g: 8 }, { sub: 'askorbinsyre', g: 0.3 }, { sub: 'KOH', g: 0.7 }],
    beskrivelse: 'Mørkerød, syrlig saft av solbær. Skifter farge med pH som rødkål. pH ca. 3.',
  }),
  // Surnet melk: kaseinet har allerede felt seg ut som fine fnokker
  vaeske({
    id: 'kulturmelk', navn: 'kulturmelk', trivial: ['surmelk', 'kefir', 'skummet kulturmelk', 'yoghurt'], synonymer: ['buttermilk', 'sour milk'], farge: '#fdfcf4', tetthet: 1.033,
    deler: [{ sub: 'kasein', g: 27, form: 'bunnfall' }, { sub: 'laktose', g: 39 }, { sub: 'melkesyre', g: 9 }, { sub: 'NaOH', g: 2.7 }, { sub: 'melkefett', g: 15 }, { sub: 'KCl', g: 2.8 }, { sub: 'CaCl2', g: 0.9 }],
    beskrivelse: 'Melk som melkesyrebakterier har surnet til pH ca. 4,4. Kaseinet har klumpet seg, så den er tykk. Bruser med natron.',
  }),
  vaeske({
    id: 'honning', navn: 'honning', trivial: ['flytende honning', 'bihonning'], synonymer: ['honey'], farge: '#e8a93a', tetthet: 1.42,
    deler: [{ sub: 'fruktose', g: 560 }, { sub: 'glukose', g: 440 }, { sub: 'maltose', g: 100 }, { sub: 'sakkarose', g: 20 }, { sub: 'sitronsyre', g: 1.5 }, { sub: 'KOH', g: 0.6 }, { sub: 'sukkerkulor', g: 0.25 }],
    beskrivelse: 'Seig, gyllen blanding av fruktose, glukose og litt vann. Gjær bryter den ned til etanol og karbondioksid når den er tynnet med vann.',
  }),
  // ---------------------------------------------------------------- krydder, mat og aske
  fast({
    id: 'gurkemeie', navn: 'gurkemeie', trivial: ['kurkuma', 'gurkemeiepulver'], synonymer: ['turmeric'], farge: '#dc9a14', klasse: ['indikator', 'husholdning'], tetthet: 0.9,
    deler: [{ sub: 'krydderpulver', g: 96.5 }, { sub: 'kurkumin', g: 3.5 }],
    beskrivelse: 'Gult krydder. Fargestoffet kurkumin løses i sprit og er en pH-indikator: gult i syre og nøytralt, rødbrunt i base.',
  }),
  fast({
    id: 'karri', navn: 'karri', trivial: ['karripulver'], synonymer: ['curry powder'], farge: '#c98a1f', klasse: ['indikator', 'husholdning'], tetthet: 0.9,
    deler: [{ sub: 'krydderpulver', g: 99.2 }, { sub: 'kurkumin', g: 0.8 }],
    beskrivelse: 'Krydderblanding med gurkemeie. Karriflekker blir røde av såpe, fordi kurkumin er rødbrunt i base.',
  }),
  fast({
    id: 'potet', navn: 'rå potet', trivial: ['potet', 'potetbit', 'rå potetbit', 'potetskive'], synonymer: ['potato', 'raw potato'], farge: '#f0e2ae', former: ['biter'], tetthet: 1.08,
    deler: [{ sub: 'potetvev', g: 98 }, { sub: 'stivelse', g: 2 }],
    beskrivelse: 'Potetbit med friske snittflater. Enzymet katalase i cellene får hydrogenperoksid til å skumme, og stivelsen blir blåsvart med jod.',
  }),
  fast({
    id: 'lever', navn: 'rå lever', trivial: ['lever', 'leverbit', 'kyllinglever', 'okselever'], synonymer: ['raw liver'], farge: '#5d1f1a', former: ['biter'], tetthet: 1.06,
    deler: [{ sub: 'levervev', g: 100 }],
    beskrivelse: 'Mørkt, rødbrunt vev som er svært rikt på katalase. Skummer kraftig med hydrogenperoksid.',
  }),
  // Vedaske: 10–15 % løses, resten er mest kalk (Misra m.fl., Biomass and Bioenergy 4 (1993) 103)
  fast({
    id: 'treaske', navn: 'treaske', trivial: ['aske', 'vedaske', 'bjørkeaske', 'aske fra ovnen'], synonymer: ['wood ash'], farge: '#a5a29b', tetthet: 0.8, ghs: ['GHS05'], H: ['H315', 'H318'], signal: 'Fare',
    deler: [{ sub: 'CaCO3', g: 58 }, { sub: 'Ca(OH)2', g: 5 }, { sub: 'K2CO3', g: 13 }, { sub: 'K2SO4', g: 4 }, { sub: 'MgO', g: 7 }, { sub: 'SiO2', g: 12 }, { sub: 'C', g: 1 }],
    beskrivelse: 'Grå aske av ved. Kaliumkarbonat (potaske) og litt kalk løser seg og gir en sterkt basisk lut som før ble brukt til å koke såpe.',
  }),
  // ---------------------------------------------------------------- vask, lim og hudpleie
  vaeske({
    id: 'gronnsape', navn: 'grønnsåpe', trivial: ['grønnsåpe', 'flytende grønnsåpe'], synonymer: ['soft soap', 'linseed soap'], farge: '#c8a83c', tetthet: 1.02,
    deler: [{ sub: 'natriumoleat', g: 90 }, { sub: 'K2CO3', g: 4 }, { sub: 'sukkerkulor', g: 0.3 }],
    beskrivelse: 'Gulbrun, seig såpe av fettsyresalter i vann, pH ca. 10. Syre og hardt vann ødelegger den.',
  }),
  // Teknisk kalsiumhypokloritt inneholder alltid klorid. Uten det ble det ingen klorgass med syre (sikkerhetsdatablad: 65–73 % Ca(ClO)₂, resten NaCl, CaCl₂, Ca(OH)₂ og vann)
  fast({
    id: 'bassengklor', navn: 'bassengklor', trivial: ['klorgranulat', 'poolklor', 'bassengklor granulat', 'klortabletter', 'klor til basseng'], synonymer: ['pool chlorine', 'pool shock', 'HTH'], farge: '#fbfbf6', tetthet: 2.1, former: ['granulat', 'pulver'], ghs: ['GHS03', 'GHS05', 'GHS07', 'GHS09'], H: ['H272', 'H302', 'H314', 'H400'], signal: 'Fare',
    deler: [{ sub: 'Ca(ClO)2', g: 70 }, { sub: 'NaCl', g: 15 }, { sub: 'CaCl2', g: 4 }, { sub: 'Ca(OH)2', g: 3 }, { sub: 'H2O', g: 8 }],
    beskrivelse: 'Hvite korn av teknisk kalsiumhypokloritt til svømmebasseng. Gir giftig klorgass med alle syrer, også eddik og sitronsaft.',
  }),
  fast({
    id: 'klorkalk', navn: 'klorkalk', trivial: ['blekepulver', 'blekekalk'], synonymer: ['bleaching powder', 'chlorinated lime'], farge: '#fbfbf6', tetthet: 1.9, former: ['pulver'], ghs: ['GHS03', 'GHS05', 'GHS07', 'GHS09'], H: ['H272', 'H302', 'H314', 'H400'], signal: 'Fare',
    deler: [{ sub: 'Ca(ClO)2', g: 50 }, { sub: 'CaCl2', g: 28 }, { sub: 'Ca(OH)2', g: 14 }, { sub: 'H2O', g: 8 }],
    beskrivelse: 'Hvitt pulver av klor og lesket kalk, brukt til bleking og desinfeksjon. Gir giftig klorgass med syre.',
  }),
  fast({
    id: 'flekkfjerner', navn: 'flekkfjerner med aktivt oksygen', trivial: ['oxi clean', 'oxiclean', 'vanish', 'vanish oxi action', 'oxi'], synonymer: ['oxygen bleach'], farge: '#ffffff', tetthet: 1, former: ['granulat'], ghs: ['GHS05', 'GHS07'], H: ['H302', 'H318'], signal: 'Fare',
    deler: [{ sub: 'Na2CO3_1.5H2O2', g: 50 }, { sub: 'Na2CO3', g: 46 }, { sub: 'natriumdodekylsulfat', g: 4 }],
    beskrivelse: 'Hvite korn av natriumperkarbonat og soda. Gir hydrogenperoksid i varmt vann, som bleker rødvin, saft og kaffe.',
  }),
  vaeske({
    id: 'hobbylim', navn: 'hobbylim (hvitt)', trivial: ['hobbylim', 'hvitlim', 'hvitt lim', 'trelim', 'skolelim'], synonymer: ['white glue', 'school glue', 'PVA glue'], farge: '#ffffff', tetthet: 1.05,
    deler: [{ sub: 'polyvinylacetat_emulsjon', g: 330 }, { sub: 'polyvinylalkohol', g: 45 }],
    beskrivelse: 'Hvitt, vannbasert lim av polyvinylacetat og polyvinylalkohol. Blir til slim når det får boraks.',
  }),
  vaeske({
    id: 'magnesiamelk', navn: 'magnesiamelk', trivial: ['magnesiamikstur'], synonymer: ['milk of magnesia'], farge: '#fbfbfa', tetthet: 1.045,
    deler: [{ sub: 'Mg(OH)2', g: 80, form: 'bunnfall' }],
    beskrivelse: 'Hvit, melkeaktig oppslemming av 8 % magnesiumhydroksid i vann. Nøytraliserer magesyre og virker avførende.',
  }),
  vaeske({
    id: 'jodtinktur', navn: 'jodtinktur', trivial: ['jodsprit'], synonymer: ['tincture of iodine', 'iodine tincture'], farge: '#4a1505', tetthet: 0.96, ghs: ['GHS02', 'GHS07'], H: ['H226', 'H319'], signal: 'Advarsel',
    deler: [{ sub: 'I2', g: 25 }, { sub: 'KI', g: 25 }, { sub: 'etanol', g: 400 }],
    beskrivelse: 'Mørkebrun løsning av jod og kaliumjodid i sprit. Desinfiserer sår og gir blåsvart farge med stivelse.',
  }),
  // 10 % povidonjod gir 1 % fritt jod
  vaeske({
    id: 'betadine', navn: 'povidonjod (10 %)', trivial: ['betadine', 'betadin', 'povidonjod', 'jodopax'], synonymer: ['povidone-iodine'], farge: '#5a1c08', tetthet: 1.02,
    deler: [{ sub: 'I2', g: 10 }, { sub: 'KI', g: 12 }],
    beskrivelse: 'Rødbrun, desinfiserende jodløsning. Jodet er bundet løst til en polymer, her regnet som jod i kaliumjodid. Gir blåsvart farge med stivelse.',
  }),
  // ---------------------------------------------------------------- tabletter
  ...([
    ['globoid', 'Globoid', ['globoid', 'aspirintablett', 'aspirin tablett', 'aspirin 500 mg'], [{ sub: 'acetylsalisylsyre', g: 85 }, { sub: 'stivelse', g: 15 }], 'Hvit tablett med 0,5 g acetylsalisylsyre og stivelse. Løser seg dårlig i vann, men lett i base.'],
    ['dispril', 'Dispril', ['dispril', 'løselig aspirin'], [{ sub: 'acetylsalisylsyre', g: 50 }, { sub: 'CaCO3', g: 15 }, { sub: 'sitronsyre', g: 5 }, { sub: 'stivelse', g: 30 }], 'Hvit tablett med 0,3 g acetylsalisylsyre, kalk og sitronsyre. Bruser svakt og faller fra hverandre i vann.'],
    ['paracet', 'Paracet', ['paracet', 'pinex', 'paracetamoltablett', 'panodil'], [{ sub: 'paracetamol', g: 84 }, { sub: 'stivelse', g: 16 }], 'Hvit tablett med 0,5 g paracetamol og stivelse.'],
  ] as [string, string, string[], NonNullable<Substance['blanding']>['deler'], string][]).map(([id, navn, trivial, deler, beskrivelse]) => fast({ id, navn: `${navn} (tablett)`, trivial, deler, beskrivelse, farge: '#ffffff', tetthet: 1.35, former: ['biter', 'pulver'], ghs: ['GHS07'], H: ['H302'], signal: 'Advarsel' })),
  // ---------------------------------------------------------------- metall
  fast({
    id: 'anlopt_solv', navn: 'anløpt sølv', trivial: ['anløpt sølvskje', 'svart sølvskje', 'anløpt sølvtøy', 'sølvskje', 'sølvbestikk', 'sølvtøy'], synonymer: ['tarnished silver'], farge: '#5b5348', tetthet: 10.4, klasse: ['metall'], former: ['plate'],
    deler: [{ sub: 'Ag', g: 99.95, form: 'plate' }, { sub: 'Ag2S', g: 0.05, form: 'belegg', paa: 'Ag' }],
    beskrivelse: 'Sølv med et tynt, gulbrunt til svart belegg av sølvsulfid. Aluminiumsfolie og varmt natronvann gjør det blankt igjen.',
  }),
  {
    ...FELLES, id: 'potetvev', formula: 'C6H10O5·30H2O', navn: 'potetvev', trivial: [], synonymer: [], former: ['biter'], ghs: [], klasse: ['biomolekyl'], fase: 's', tetthet: 1.08, Hf: -9530, farge: '#f0e2ae', paaHylla: false,
    beskrivelse: 'Potetceller med vann, stivelse og enzymet katalase.',
  },
  {
    ...FELLES, id: 'levervev', formula: 'C6H10O5·20H2O', navn: 'levervev', trivial: [], synonymer: [], former: ['biter', 'pulver'], ghs: [], klasse: ['biomolekyl'], fase: 's', tetthet: 1.06, Hf: -6670, farge: '#5d1f1a', paaHylla: false,
    beskrivelse: 'Leverceller med vann, protein og svært mye katalase.',
  },
  {
    ...FELLES, id: 'krydderpulver', formula: 'C6H10O5', navn: 'plantefiber fra krydder', trivial: [], synonymer: [], former: ['pulver'], ghs: [], klasse: ['biomolekyl'], fase: 's', tetthet: 1.3, Hf: -963, farge: '#dba63a', paaHylla: false,
    beskrivelse: 'Malte planterester. Løser seg ikke.',
  },
  {
    id: 'kurkumin', formula: 'C21H20O6', navn: 'kurkumin', trivial: ['E 100'], synonymer: ['curcumin'], cas: '458-37-7', fase: 's', tetthet: 1.3, smp: 183, Hf: -960,
    klasse: ['indikator', 'biomolekyl'], former: ['pulver'], farge: '#e8a012', etanol: 1, aceton: 5, org: 0.02,
    aq: { stoich: { 'kurkumin-': 1, 'H+': 1 }, logK: -14.4, k: 0.05 }, ghs: ['GHS07'], H: ['H315', 'H319'], signal: 'Advarsel',
    beskrivelse: 'Oransjegult fargestoff i gurkemeie. Nesten uløselig i vann, løselig i sprit. Gult til pH 7,5 og rødbrunt over pH 8,5.', paaHylla: true,
  },
  {
    id: 'betanin_pulver', formula: 'C24H26N2O13', navn: 'betanin', trivial: ['rødbetefarge', 'E 162'], synonymer: ['betanin', 'beetroot red'], cas: '7659-95-2', fase: 's', tetthet: 1.6, Hf: -2300,
    klasse: ['indikator', 'biomolekyl'], former: ['pulver'], farge: '#5c0a2c', aq: { stoich: { 'betanin-2': 1, 'H+': 2 }, fri: true }, ghs: [],
    beskrivelse: 'Rødfiolett fargestoff fra rødbeter, brukt i mat. Rødt fra pH 3 til 7. Spaltes i sterk base til gul betalamsyre.', paaHylla: true,
  },
  {
    id: 'polyfenolbrun', formula: 'C29H24O12', navn: 'teaflavin', trivial: [], synonymer: ['theaflavin'], fase: 's', tetthet: 1.5, Hf: -2100,
    klasse: ['biomolekyl'], former: ['pulver'], farge: '#6b2a10', aq: { stoich: { 'polyfenolbrun-': 1, 'H+': 1 }, fri: true }, ghs: [],
    beskrivelse: 'Brune garvestoffer som dannes når teblader gjærer.', paaHylla: false,
  },
  {
    id: 'polyvinylacetat_emulsjon', formula: 'C4H6O2', navn: 'polyvinylacetat (emulsjon)', trivial: [], synonymer: ['PVAc'], fase: 's', tetthet: 1.19, Hf: -430,
    klasse: ['polymer', 'organisk'], former: ['klump'], farge: '#ffffff', aq: { stoich: { polyvinylacetat: 1 }, fri: true }, ghs: [],
    beskrivelse: 'Ørsmå plastdråper i vann. De smelter sammen til en klar film når limet tørker.', paaHylla: false,
  },
  {
    id: 'vaselin', formula: 'C25H52', navn: 'vaselin', trivial: ['petrolatum', 'smørefett'], synonymer: ['vaseline', 'petroleum jelly'], cas: '8009-03-8', fase: 's', tetthet: 0.87, smp: 45, kp: 400, Hf: -765, dHfus: 40,
    klasse: ['organisk', 'husholdning'], former: ['klump'], farge: '#f6efc9', org: 'fri', brenner: { Tign: 290, flamme: 'gul og sotende', flammepunkt: 204 }, ghs: [],
    beskrivelse: 'Mykt, gulhvitt fett av langkjedede alkaner. Reagerer ikke med syrer og baser, flyter på vann og smelter i hånda.', paaHylla: true,
  },
];
