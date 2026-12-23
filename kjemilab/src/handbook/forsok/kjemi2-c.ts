/** Kjemi 2, tredje del: E21–E30 fra docs/FORSOK-NYE-KJEMI2.md. Fasit, kilder og tallene kravene bygger på, står der. */
import type { Action, Cond, ObjId } from '../../lab/types.ts';
import type { Forsok } from '../types.ts';
import { ARKUTSTYR, byretteoppsett, BYRETTEUTSTYR, BYRETTE_FYLT, farge, fargelos, fyllByretta, FYLT_KRAV, fyllTilMerket, kons, mL, mol, og, pH, seByrette, skyllByretta, temp, tilstand, viser } from './kjemi1-hjelp.ts';

const les = (id: ObjId, navn: string): Action => ({ a: 'les-av', id, navn });
const sett = (id: ObjId, felt: string, verdi: unknown): Action => ({ a: 'sett', id, felt, verdi });
const hendt = (id: string, obj: ObjId): Cond => ({ t: 'hendelse', id, obj });
const mer = (obj: ObjId, ml: number): Cond => ({ t: 'volum', obj, op: '>', mL: ml });
/** Les av byretta når den viser omtrent `ml`, med øyet i høyde med menisken. */
const lesByretteVed = (navn: string, ml: number): Action[] => [seByrette(ml), les('byrette', navn)];
/** Tallet i state.felt er mellom min og maks. */
const felt = (obj: ObjId, navn: string, min: number, max?: number): Cond => ({ t: 'tilstand', obj, felt: navn, min, ...(max === undefined ? {} : { max }) });
/** Ledning mellom to kontakter skrevet som 'id.kontakt'. */
const led = (a: string, b: string): Action => {
  const [fra, kontaktFra] = a.split('.'), [til, kontaktTil] = b.split('.');
  return { a: 'koble', fra, til, med: 'ledning', kontaktFra, kontaktTil };
};

// ================================================================ E21

/** Lys gul av litt jod: nå er det tid for stivelse. */
const LYSGUL = (kolbe: ObjId): Cond => ({ t: 'farge', obj: kolbe, metningMax: 0.3, lyshetMin: 0.9 });
const AVBLA = (kolbe: ObjId): Cond => ({ t: 'farge', obj: kolbe, metningMax: 0.04, lyshetMin: 0.96 });
/** mg oksygen per liter som mol/L. */
const mgO2 = (mg: number) => mg / 32000;
/**
 * Mangansulfat først, så alkalisk jodid, og så korken på. Flaska er full til randen og står i en skål: reagensene slippes under vannflata, og like mye vann
 * renner over. Slik gjøres det i metoden (MIT OpenCourseWare 12.097, Lab 1: «submerging the tip of a pipette … well into the sample», og svaret deles på
 * V(flaske) − V(reagenser), her 147 − 2 mL). Syra slippes også under flata, og da er oksygenet alt festet i bunnfallet.
 */
const fest = (flaske: ObjId): Action[] => [
  ...['mangan', 'lut'].map((r): Action => ({ a: 'pipetter', fra: r, til: flaske, mL: 1 })),
  sett(flaske, 'kork', true),
];

const WINKLER: Forsok = {
  id: 'oksygen-i-vann-winkler',
  tittel: 'Oksygen i vann: Winklers metode',
  niva: 'kjemi2', tema: 'Redoks',
  ingress: 'Fisken puster i det. Fang oksygenet i vannet som et brunt bunnfall, og tell molekylene med en byrette.',
  minutter: 60, vanskelighet: 3,
  hensikt: 'Bestemme hvor mye oksygen som er løst i luftet vann og i kokt vann, ved å titrere jod med tiosulfat.',
  bakgrunn: [
    'Vann som står i lufta, inneholder litt oppløst oksygen, omtrent 9 milligram per liter ved 20 °C. Fisk og insekter lever av det. Jo varmere vannet er, desto mindre oksygen er det plass til: 14,6 mg/L ved 0 °C, 11,3 ved 10 °C, 9,1 ved 20 °C og 8,3 ved 25 °C. Når vannet koker, drives nesten alt ut.',
    'Oksygen kan ikke titreres direkte. Den ungarske kjemikeren Lajos Winkler fant i 1888 en vei rundt problemet. Vi feller hvitt mangan(II)hydroksid i vannet. I basisk løsning oksideres det av oksygenet til brun brunstein, MnO₂. Da er oksygenet «festet» i et fast stoff og kan ikke slippe unna.',
    'Så gjør vi løsningen sur. Da oksiderer brunsteinen jodid til jod, og jod kan titreres med tiosulfat. Uten syre skjer det ikke, og uten brunstein blir det ikke noe jod. Mengden jod forteller altså hvor mye oksygen det var.',
    'Følg elektronene: Et O₂-molekyl tar opp fire elektroner når det blir til vann. Hvert tiosulfation gir fra seg ett. Derfor svarer 1 mol O₂ til 4 mol tiosulfat, uansett hvor mange reaksjoner det er på veien.',
    'Lufta er den store fienden. En milliliter luft inneholder like mye oksygen som 31 mL mettet vann. Derfor fyller vi flaskene helt til randen og slipper reagensene ned under vannflata, så det bare er vann som renner over. Det skal ikke være noen luftboble under korken.',
  ],
  utstyr: [
    { type: 'varmeplate', navn: 'Varmeplate' },
    { type: 'erlenmeyerkolbe', navn: 'Erlenmeyerkolbe, 250 mL, én til koking og to til titrering', antall: 3 },
    { type: 'glasskar', navn: 'Kar til å kjøle prøveflaska i' },
    { type: 'temperatursensor', navn: 'Temperatursensor' },
    { type: 'reagensflaske', navn: 'Prøveflaske av borosilikatglass med kork, 100 mL (rommer 147 mL når den er full)', antall: 2 },
    { type: 'petriskal', navn: 'Petriskål til å stå under prøveflaska', antall: 2 },
    { type: 'reagensflaske', navn: 'Reagensflaske med løsning', antall: 4 },
    { type: 'pipette', navn: 'Målepipette' },
    { type: 'malesylinder', navn: 'Målesylinder, 100 mL' },
    ...BYRETTEUTSTYR,
    { type: 'trakt', navn: 'Liten trakt uten filterpapir' },
    { type: 'begerglass', navn: 'Begerglass, 250 mL, til vannprøven og til avfall', antall: 2 },
    { type: 'begerglass', navn: 'Begerglass, 100 mL, til tiosulfatløsningen' },
  ],
  dessuten: ['Pipettefyller', 'Isbiter, ca. 500 g'],
  kjemikalier: [
    { hva: { sub: 'H2O', mL: 350 }, navn: 'Vann som har stått i lufta, 20 °C', mengde: '180 mL til koking og 170 mL som det er' },
    { hva: { sub: 'MnSO4_H2O', M: 2, mL: 2 }, navn: 'Mangan(II)sulfatløsning, MnSO₄, 2,0 mol/L', mengde: '1,0 mL per flaske' },
    { hva: { sub: 'NaOH', M: 8, mL: 2 }, navn: 'Alkalisk jodidløsning: natriumhydroksid, NaOH, 8,0 mol/L', mengde: '1,0 mL per flaske' },
    { hva: { sub: 'KI', M: 3, mL: 2 }, navn: '… med kaliumjodid, KI, 3,0 mol/L, i samme løsning', mengde: 'i den samme milliliteren' },
    { hva: { sub: 'H2SO4', M: 5, mL: 6 }, navn: 'Svovelsyre, H₂SO₄, 5,0 mol/L', mengde: '3,0 mL per flaske' },
    { hva: { sub: 'Na2S2O3_5H2O', M: 0.01, mL: 60 }, navn: 'Natriumtiosulfatløsning, Na₂S₂O₃, 0,0100 mol/L', mengde: '15 mL til to titreringer, og til å fylle byretta' },
    { hva: { sub: 'stivelseslosning', mL: 2 }, navn: 'Stivelsesløsning, 1 %', mengde: '1 mL per titrering' },
  ],
  hms: {
    tekst: [
      'Bruk vernebriller og hansker. Alkalisk jodidløsning er natronlut på 8 mol/L. Den og svovelsyra på 5 mol/L er sterkt etsende. Skyll straks med mye vann ved søl.',
      'Syra og den alkaliske løsningen må aldri blandes ufortynnet, for da blir det svært varmt og spruter. I flaska er de så fortynnet at det bare blir omtrent 1 °C varmere.',
      'Mangansulfat er helseskadelig og giftig for livet i vannet.',
      // Caltech, Vacuum System Safety: «Never evacuate thin walled, Erlenmeyer, or round-bottomed flasks larger than 1 L»
      'Kokende vann skålder. Bruk varmehansker når du heller, og sett flaska i skåla først. Flaska må være av borosilikatglass. Vanlig glass kan sprekke av kokende vann, og alt glass kan sprekke hvis det går rett fra kokende til iskaldt. Sett aldri tett propp eller kork på et glass med kokende vann: Når dampen kjøles, blir det nesten vakuum i glasset, og en kolbe med flat bunn kan knuses.',
    ],
    vernebriller: true, hansker: true,
    avfall: 'Manganholdig løsning samles som tungmetallavfall, også det som har rent ned i skålene. Jodrester avfarges med tiosulfat først.',
  },
  oppsett: [
    ...byretteoppsett('Na₂S₂O₃ 0,0100 M'),
    { a: 'ta-fram', type: 'varmeplate', id: 'plate', at: [-0.78, -0.12] },
    { a: 'ta-fram', type: 'glasskar', id: 'kar', at: [-0.5, -0.19], etikett: 'Kjølebad', innhold: [{ sub: 'H2O', mL: 1800, T: 25 }] },
    { a: 'ta-fram', type: 'erlenmeyerkolbe', id: 'kokekolbe', storrelse: '250', at: [-0.7, 0.12], etikett: 'Kokes', innhold: [{ sub: 'H2O', mL: 180 }] },
    { a: 'ta-fram', type: 'begerglass', id: 'luftet', storrelse: '250', at: [-0.54, 0.05], etikett: 'Luftet vann', innhold: [{ sub: 'H2O', mL: 170 }] },
    { a: 'ta-fram', type: 'temperatursensor', id: 'termometer', at: [-0.5, 0.27] },
    { a: 'ta-fram', type: 'reagensflaske', id: 'tiosulfatflaske', storrelse: '250', at: [-0.31, -0.16], etikett: 'Na₂S₂O₃ 0,0100 M', innhold: [{ sub: 'Na2S2O3_5H2O', M: 0.01, mL: 220 }] },
    { a: 'ta-fram', type: 'begerglass', id: 'tiosulfat', storrelse: '100', at: [-0.27, 0.03], etikett: 'Na₂S₂O₃' },
    { a: 'ta-fram', type: 'erlenmeyerkolbe', id: 'kolbe1', storrelse: '250', at: [0.17, 0.09], etikett: 'Luftet' },
    { a: 'ta-fram', type: 'erlenmeyerkolbe', id: 'kolbe2', storrelse: '250', at: [0.28, 0.09], etikett: 'Kokt' },
    ...([['prove1', 'skal1', 0.41, 'Luftet'], ['prove2', 'skal2', 0.52, 'Kokt']] as const).flatMap(([id, skal, x, etikett]): Action[] => [
      { a: 'ta-fram', type: 'petriskal', id: skal, at: [x, 0.03] },
      { a: 'ta-fram', type: 'reagensflaske', id, storrelse: '100', etikett, state: { kork: false } }, { a: 'plasser', id, i: skal, slot: 'bad' },
    ]),
    { a: 'ta-fram', type: 'reagensflaske', id: 'mangan', storrelse: '100', at: [0.4, -0.15], etikett: 'MnSO₄ 2,0 M', innhold: [{ sub: 'MnSO4_H2O', M: 2, mL: 80 }] },
    { a: 'ta-fram', type: 'reagensflaske', id: 'lut', storrelse: '100', at: [0.48, -0.15], etikett: 'Alkalisk jodid', innhold: [{ sub: 'NaOH', M: 16, mL: 40 }, { sub: 'KI', M: 6, mL: 40 }] },
    { a: 'ta-fram', type: 'reagensflaske', id: 'svovelsyre', storrelse: '100', at: [0.56, -0.15], etikett: 'H₂SO₄ 5,0 M', innhold: [{ sub: 'H2SO4', M: 5, mL: 80 }] },
    { a: 'ta-fram', type: 'malesylinder', id: 'sylinder', storrelse: '100', at: [0.29, -0.07] },
    { a: 'ta-fram', type: 'pipette', id: 'pipette', storrelse: '10', at: [0.4, 0.22] },
    { a: 'kamera', mot: ['plate', 'byrette', 'svovelsyre'], vinkel: [4, 14] },
  ],
  steg: [
    {
      tekst: 'Sett kolben med 180 mL vann på varmeplata, og varm opp til vannet koker. La det koke i to minutter.',
      tips: 'Se nøye på bunnen av kolben mens vannet blir varmt. De første boblene er ikke vanndamp, men luft.',
      handlinger: [
        { a: 'kamera', mot: ['plate', 'kokekolbe'], vinkel: [6, 14] },
        { a: 'plasser', id: 'kokekolbe', i: 'plate' },
        sett('plate', 'varme', 350),
        { a: 'kamera', mot: 'kokekolbe', avstand: 0.45, vinkel: [6, 10] },
        { a: 'vent', til: { t: 'temp', obj: 'kokekolbe', op: '>', C: 99 }, maks: 1800 },
        { a: 'vent', s: 120 },
      ],
      observer: 'Små bobler setter seg på glasset og stiger opp lenge før vannet koker: Gassen som var løst, drives ut. Til slutt koker det kraftig.',
      ferdig: og({ t: 'plassert', obj: 'kokekolbe', i: 'plate' }, { t: 'temp', obj: 'kokekolbe', op: '>', C: 98 }),
      forvent: [
        { hva: 'Vannet koker', c: temp('kokekolbe', 98.5, 101) },
        { hva: 'Nesten alt oksygenet er borte: under 1 mg/L', c: { t: 'kons', obj: 'kokekolbe', ref: 'aq:O2', op: '<', v: mgO2(1) } },
      ],
    },
    {
      tekst: 'Slå av plata. Skyll prøveflaska merket «Kokt» med varmt vann fra springen, og fyll den med det kokende vannet til det renner litt over i skåla. La den stå åpen i fem minutter, og sett den så i karet med lunkent vann fra springen. Når flaska er lunken, har du isen i karet og avkjøler til omtrent 20 °C.',
      tips: 'Går flaska rett fra kokende til iskaldt vann, kan glasset sprekke. Står den for lenge i lufta, tar vannet opp oksygen. I den trange halsen møter vannet nesten ikke luft. I en åpen kolbe ville det tatt opp mye mer oksygen mens det ble kaldt.',
      handlinger: [
        sett('plate', 'varme', 0),
        { a: 'kamera', mot: ['kokekolbe', 'prove2'], vinkel: [0, 16] },
        { a: 'hell', fra: 'kokekolbe', til: 'prove2', mL: 150 },
        { a: 'løsne', id: 'kokekolbe', til: [-0.7, 0.12] },
        { a: 'kamera', mot: 'prove2', avstand: 0.4, vinkel: [6, 12] },
        { a: 'vent', s: 300 },
        { a: 'plasser', id: 'prove2', i: 'kar', slot: 'bad' },
        { a: 'kamera', mot: ['kar', 'prove2'], avstand: 0.6, vinkel: [6, 16] },
        { a: 'vent', til: { t: 'temp', obj: 'prove2', op: '<', C: 40 }, maks: 3600 },
        { a: 'tilsett', til: 'kar', hva: { sub: 'H2O', g: 500, form: 'biter', T: 0 } },
        { a: 'vent', til: { t: 'temp', obj: 'prove2', op: '<', C: 20.5 }, maks: 3600 },
        { a: 'plasser', id: 'prove2', i: 'skal2', slot: 'bad' },
      ],
      observer: 'Vannet synker omtrent en centimeter ned i halsen, for kaldt vann tar mindre plass enn varmt.',
      ferdig: og(mer('prove2', 130), { t: 'temp', obj: 'prove2', op: '<', C: 25 }),
      forvent: [
        { hva: 'Vannet er avkjølt til omtrent 20 °C', c: temp('prove2', 15, 22.5) },
        { hva: 'Det er fortsatt nesten uten oksygen', c: { t: 'kons', obj: 'prove2', ref: 'aq:O2', op: '<', v: mgO2(1) } },
      ],
    },
    {
      tekst: 'Fyll byretta: Skyll den med 8 mL tiosulfatløsning, 0,0100 mol/L. Fyll den så, og tapp ned til like under nullstreken. Les av.',
      handlinger: [
        { a: 'kamera', mot: ['tiosulfatflaske', 'tiosulfat', 'avfall'], vinkel: [-6, 16] },
        { a: 'hell', fra: 'tiosulfatflaske', til: 'tiosulfat', mL: 62 },
        ...skyllByretta('tiosulfat'),
        ...fyllByretta('tiosulfat', [-0.14, 0.2]),
      ],
      observer: 'Løsningen er fargeløs, og det er ingen luftbobler i tuppen.',
      ferdig: BYRETTE_FYLT,
      forvent: [FYLT_KRAV],
    },
    {
      tekst: 'Mål temperaturen i det luftede vannet. Fyll den andre prøveflaska med det, til det renner litt over i skåla. Fyll også opp flaska med kokt vann, med resten fra kolben.',
      tips: 'Hell langsomt langs glassveggen, så det ikke plasker. Begge flaskene skal være fulle helt til randen.',
      handlinger: [
        { a: 'kamera', mot: ['luftet', 'termometer'], vinkel: [-4, 16] },
        { a: 'plasser', id: 'termometer', i: 'luftet' },
        { a: 'vent', s: 10 },
        les('termometer', 'Temperatur, luftet vann'),
        { a: 'løsne', id: 'termometer', til: [-0.5, 0.27] },
        { a: 'kamera', mot: ['luftet', 'prove1', 'prove2'], vinkel: [0, 14] },
        { a: 'hell', fra: 'luftet', til: 'prove1', mL: 150 },
        { a: 'hell', fra: 'kokekolbe', til: 'prove2', mL: 9 },
      ],
      observer: 'Det er umulig å se forskjell på de to flaskene.',
      ferdig: og(mer('prove1', 146), mer('prove2', 146)),
      forvent: [
        { hva: 'Det luftede vannet er mettet: 9,1 mg/L ved 20 °C', c: kons('prove1', 'aq:O2', mgO2(8.7), mgO2(9.5)) },
        { hva: 'Det kokte vannet har tatt opp litt luft, men har under 2 mg/L', c: { t: 'kons', obj: 'prove2', ref: 'aq:O2', op: '<', v: mgO2(2) } },
        { hva: 'Flaskene er fulle', c: og(mer('prove1', 146.5), mer('prove2', 146.5)) },
      ],
    },
    {
      tekst: 'Tilsett 1,0 mL mangansulfatløsning og 1,0 mL alkalisk jodidløsning i det luftede vannet. Hold pipettespissen et stykke under vannflata. Sett i korken med en gang, uten luftbobler under.',
      tips: 'Reagensene er tyngre enn vann og synker. Derfor er det bare vannet øverst som renner over i skåla. Skyll pipetta mellom hver løsning.',
      handlinger: [
        { a: 'kamera', mot: ['mangan', 'lut', 'prove1', 'prove2'], vinkel: [0, 16] },
        ...fest('prove1'),
        { a: 'kamera', mot: 'prove1', avstand: 0.36, vinkel: [6, 10] },
        { a: 'vent', s: 6, fart: 1 },
      ],
      observer: 'To milliliter vann renner over. Når luten kommer i, felles et hvitt stoff som straks blir gulbrunt.',
      ferdig: og(tilstand('prove1', 'kork', true), mer('prove1', 146), { t: 'pH', obj: 'prove1', op: '>', v: 12 }),
      forvent: [
        { hva: 'Løsningen er sterkt basisk', c: { t: 'pH', obj: 'prove1', op: '>', v: 12 } },
        { hva: 'Bunnfallet er brunt', c: farge('prove1', [15, 50], 0.35) },
        { hva: 'Det er dannet brunstein', c: { t: 'mol', obj: 'prove1', ref: 's:MnO2', op: '>', v: 2e-5 } },
      ],
    },
    {
      tekst: 'Gjør det samme med det kokte vannet. Sammenlikn de to flaskene.',
      handlinger: [
        { a: 'kamera', mot: ['mangan', 'lut', 'prove1', 'prove2'], vinkel: [0, 16] },
        ...fest('prove2'),
        { a: 'kamera', mot: ['prove1', 'prove2'], avstand: 0.4, vinkel: [4, 10] },
        { a: 'vent', s: 5, fart: 1 },
      ],
      observer: 'I det kokte vannet er bunnfallet nesten hvitt, bare med et svakt gulbrunt skjær. Forskjellen er oksygenet.',
      ferdig: og(tilstand('prove2', 'kork', true), mer('prove2', 146), { t: 'pH', obj: 'prove2', op: '>', v: 12 }),
      forvent: [
        { hva: 'Bunnfallet i det kokte vannet er mye lysere', c: { t: 'farge', obj: 'prove2', metningMax: 0.3, lyshetMin: 0.6 } },
        { hva: 'Det er dannet under en tredel så mye brunstein som i det luftede vannet', c: { t: 'mol', obj: 'prove2', ref: 's:MnO2', op: '<', v: 2.6e-5 } },
      ],
    },
    {
      tekst: 'Vend begge flaskene i 20 sekunder. La dem stå i to minutter, til bunnfallet har sunket halvveis.',
      tips: 'Bunnfallet må komme i kontakt med alt vannet for å fange opp alt oksygenet.',
      handlinger: [
        { a: 'kamera', mot: ['prove1', 'prove2'], avstand: 0.4, vinkel: [4, 10] },
        { a: 'rist', id: 'prove1', s: 20 },
        { a: 'rist', id: 'prove2', s: 20 },
        { a: 'vent', s: 120 },
      ],
      observer: 'Det flokete bunnfallet synker, og væska over blir klar. Oksygenet fra vannet ligger nå i det brune stoffet på bunnen.',
      forvent: [
        { hva: 'Det er ikke mer oksygen igjen i vannet', c: og({ t: 'kons', obj: 'prove1', ref: 'aq:O2', op: '<', v: mgO2(0.3) }, { t: 'kons', obj: 'prove2', ref: 'aq:O2', op: '<', v: mgO2(0.3) }) },
        { hva: 'Hvert O₂-molekyl har gitt to MnO₂: omtrent 0,08 mmol i det luftede vannet', c: mol('prove1', 's:MnO2', 7.4e-5, 8.8e-5) },
      ],
    },
    {
      tekst: 'Tilsett 3,0 mL svovelsyre, 5,0 mol/L, i hver flaske. Sett i korken, og vend flaskene. La dem stå i et par minutter til, til alt bunnfallet er løst.',
      tips: 'Vent til bunnfallet har sunket, og slipp syra ned et stykke under vannflata. Da er det bare klart vann som renner over. Oksygenet sitter i bunnfallet, så ingenting går tapt.',
      handlinger: [
        { a: 'kamera', mot: ['svovelsyre', 'prove1', 'prove2'], vinkel: [0, 16] },
        ...['prove1', 'prove2'].flatMap((p): Action[] => [
          { a: 'pipetter', fra: 'svovelsyre', til: p, mL: 3 },
          sett(p, 'kork', true),
        ]),
        { a: 'kamera', mot: ['prove1', 'prove2'], avstand: 0.4, vinkel: [4, 10] },
        ...['prove1', 'prove2', 'prove1', 'prove2'].map((p): Action => ({ a: 'rist', id: p, s: 25 })),
        { a: 'vent', s: 150 },
      ],
      observer: 'Bunnfallet forsvinner. Prøven av luftet vann blir klar og gulbrun av jod, og prøven av kokt vann blir svakt gul.',
      ferdig: og({ t: 'pH', obj: 'prove1', op: '<', v: 3 }, { t: 'pH', obj: 'prove2', op: '<', v: 3 }),
      forvent: [
        { hva: 'Løsningene er sure', c: og({ t: 'pH', obj: 'prove1', op: '<', v: 2 }, { t: 'pH', obj: 'prove2', op: '<', v: 2 }) },
        { hva: 'Alt bunnfallet er løst', c: og({ t: 'mol', obj: 'prove1', ref: 's:MnO2', op: '<', v: 5e-7 }, { t: 'mol', obj: 'prove1', ref: 's:Mn(OH)2', op: '<', v: 5e-7 }, { t: 'mol', obj: 'prove2', ref: 's:MnO2', op: '<', v: 5e-7 }) },
        { hva: 'Den luftede prøven er gulbrun', c: farge('prove1', [30, 60], 0.6) },
      ],
    },
    {
      tekst: 'Mål opp 100 mL av den luftede prøven, og hell den i en kolbe. Titrer til løsningen er lys gul. Tilsett 1 mL stivelsesløsning.',
      tips: 'Vent med stivelsen til det bare er litt jod igjen. Mye jod binder seg så hardt til stivelsen at omslaget blir tregt.',
      handlinger: [
        { a: 'kamera', mot: ['prove1', 'sylinder', 'kolbe1'], vinkel: [2, 14] },
        { a: 'hell', fra: 'prove1', til: 'sylinder', mL: 100 },
        { a: 'hell', fra: 'sylinder', til: 'kolbe1' },
        { a: 'løsne', id: 'avfall', til: [0.17, -0.19] },
        { a: 'plasser', id: 'kolbe1', i: 'byrette' },
        { a: 'kamera', mot: 'kolbe1', avstand: 0.5, vinkel: [8, 14] },
        { a: 'kran', id: 'byrette', apning: 0.5 },
        { a: 'vent', til: mer('kolbe1', 108), maks: 120, fart: 2 },
        { a: 'kran', id: 'byrette', apning: 0 },
        { a: 'titrer', byrette: 'byrette', til: LYSGUL('kolbe1') },
        { a: 'tilsett', til: 'kolbe1', hva: { sub: 'stivelseslosning', mL: 1 } },
        { a: 'vent', s: 4, fart: 1 },
      ],
      observer: 'Fargen går fra gulbrun til lys gul. Med stivelse blir den mørkeblå.',
      ferdig: og({ t: 'plassert', obj: 'kolbe1', i: 'byrette' }, { t: 'farge', obj: 'kolbe1', hue: [200, 290], lyshetMax: 0.6 }),
      forvent: [{ hva: 'Løsningen er mørkeblå av jod og stivelse', c: { t: 'farge', obj: 'kolbe1', hue: [200, 290], lyshetMax: 0.5 } }],
    },
    {
      tekst: 'Titrer dråpe for dråpe til den blå fargen forsvinner. Les av byretta.',
      tips: 'Kommer blåfargen tilbake etter noen minutter, er det bare lufta som lager litt nytt jod. Det skal ikke regnes med.',
      handlinger: [
        { a: 'kamera', mot: 'kolbe1', avstand: 0.45, vinkel: [8, 14] },
        { a: 'titrer', byrette: 'byrette', til: AVBLA('kolbe1') },
        ...lesByretteVed('Sluttvolum, luftet vann', 11.2),
      ],
      observer: 'Den blå løsningen blekner og blir helt fargeløs med én dråpe.',
      ferdig: AVBLA('kolbe1'),
      forvent: [
        { hva: 'Forbruket er 11,0 ± 0,5 mL', c: mol('kolbe1', 'aq:S4O6-2', 10.6 * 0.005e-3, 11.5 * 0.005e-3) },
        { hva: 'Løsningen er fargeløs', c: AVBLA('kolbe1') },
      ],
    },
    {
      tekst: 'Skyll målesylinderen. Mål opp 100 mL av den kokte prøven, og titrer den på samme måte. Her er løsningen så lys at du kan ha i stivelsen med en gang.',
      handlinger: [
        { a: 'løsne', id: 'kolbe1', til: [0.17, 0.09] },
        { a: 'tøm', id: 'sylinder' },
        { a: 'kamera', mot: ['prove2', 'sylinder', 'kolbe2'], vinkel: [2, 14] },
        { a: 'hell', fra: 'prove2', til: 'sylinder', mL: 100 },
        { a: 'hell', fra: 'sylinder', til: 'kolbe2' },
        { a: 'plasser', id: 'kolbe2', i: 'byrette' },
        { a: 'tilsett', til: 'kolbe2', hva: { sub: 'stivelseslosning', mL: 1 } },
        { a: 'kamera', mot: 'kolbe2', avstand: 0.5, vinkel: [8, 14] },
        { a: 'vent', s: 3, fart: 1 },
        { a: 'titrer', byrette: 'byrette', til: AVBLA('kolbe2') },
        ...lesByretteVed('Sluttvolum, kokt vann', 13),
      ],
      observer: 'Allerede etter omtrent én milliliter er den blå fargen borte.',
      ferdig: og({ t: 'plassert', obj: 'kolbe2', i: 'byrette' }, { t: 'mol', obj: 'kolbe2', ref: 'aq:S4O6-2', op: '>', v: 1e-6 }, AVBLA('kolbe2')),
      forvent: [
        { hva: 'Forbruket er under en tredel av det for luftet vann', c: { t: 'mol', obj: 'kolbe2', ref: 'aq:S4O6-2', op: '<', v: 3.5 * 0.005e-3 } },
      ],
    },
  ],
  resultat: [
    'Luftet vann brukte 11,65 mL − 0,25 mL = 11,40 mL tiosulfat. n(S₂O₃²⁻) = 0,0100 mol/L · 0,01140 L = 0,1140 mmol, og n(O₂) = 0,1140 mmol / 4 = 0,0285 mmol. Det var i 100 mL, så konsentrasjonen er 0,285 mmol/L · 32,00 g/mol = 9,1 mg/L.',
    'De 2 mL mangansulfat og alkalisk jodid tok plassen til 2 mL av vannprøven. Av de 147 mL i flaska var altså 145 mL prøve, så vi må gange med 147/145. Det gir 9,2 mg/L. Ved 19,5 °C er vann mettet med 9,2 mg/L. Vannet er altså mettet, slik det skal være når det har stått i lufta. Syra regnes ikke med, for da den kom i, var oksygenet festet i bunnfallet.',
    'Det kokte vannet brukte bare 1,15 mL. Den samme utregningen gir 0,9 mg/L. Så godt som alt oksygenet forsvant da vannet kokte. Det lille vi finner, kom tilbake gjennom flaskehalsen mens vannet ble kaldt, og da flaska ble fylt opp.',
    'Ørret trenger minst 5–6 mg/L for å trives. Det luftede vannet er godt nok, men det kokte ville ikke holdt liv i den.',
  ],
  ligninger: [
    'Mn²⁺(aq) + 2OH⁻(aq) → Mn(OH)₂(s)',
    '2Mn(OH)₂(s) + O₂(aq) → 2MnO₂(s) + 2H₂O(l)',
    'MnO₂(s) + 2I⁻(aq) + 4H⁺(aq) → Mn²⁺(aq) + I₂(aq) + 2H₂O(l)',
    'I₂(aq) + 2S₂O₃²⁻(aq) → 2I⁻(aq) + S₄O₆²⁻(aq)',
  ],
  sporsmal: [
    { q: 'Hvorfor må flaska være helt full?', a: '1 mL luft inneholder omtrent 0,28 mg oksygen, like mye som 31 mL mettet vann. Når du vender flaska, løser noe av det seg i vannet. Selv en liten luftlomme under korken gir derfor for høyt svar.' },
    { q: 'Hvorfor svarer 1 mol O₂ til 4 mol tiosulfat?', a: 'O₂ tar opp fire elektroner. Elektronene kommer til slutt fra tiosulfat, og hvert ion gir fra seg ett.' },
    { q: 'Hvorfor må det være basisk når oksygenet skal festes, men surt når jodet skal lages?', a: 'Mangan(II) oksideres bare raskt av oksygen når det er felt som hydroksid. Brunstein trenger H⁺ for å oksidere jodid, og det ser du i likningen.' },
    { q: 'Hvorfor lever ørret dårligere i varmt vann?', a: 'Vannet løser mindre oksygen når temperaturen stiger. Samtidig går stoffskiftet til fisken fortere, så den trenger mer.' },
    { q: 'En prøve fra et tjern ved 10 °C inneholder 5,6 mg/L. Hvor mange prosent metning er det?', a: 'Metningen ved 10 °C er 11,3 mg/L. 5,6/11,3 = 50 %. Så lavt tyder på at bakterier bryter ned mye dødt plantemateriale og bruker oksygen.' },
  ],
  feilkilder: [
    'Luftbobler og plasking gir for høyt svar, særlig i den kokte prøven.',
    'Nitritt og jern(III) i vannet oksiderer jodid og gir for høyt svar. Jern(II) og mye organisk stoff bruker opp oksygen og gir for lavt.',
    'Jod damper av når prøven står åpen. Titrer straks prøven er helt over i kolben.',
    'Er ikke alt bunnfallet løst før du måler ut prøven, mangler noe av jodet.',
  ],
  relatert: ['klorin-jodometri', 'c-vitamin', 'havforsuring', 'pavisning-oksygen'],
};

// ================================================================ E22

/** Første varige rosa. Kulørene går fra rosa over rødt, for litt gult fra fortynnet permanganat blander seg inn. */
const ROSA = (kolbe: ObjId, metningMin = 0.03): Cond => ({ t: 'farge', obj: kolbe, hue: [285, 360], metningMin });

/** Titrer til rosa, vent, og tilsett en dråpe til hvis fargen blekner. Den aller siste resten reagerer langsomt. */
const titrerTilRosa = (kolbe: ObjId): Action[] => [
  { a: 'titrer', byrette: 'byrette', til: ROSA(kolbe, 0.1) },
  { a: 'vent', s: 20, fart: 3 },
  { a: 'titrer', byrette: 'byrette', til: ROSA(kolbe, 0.1), maks: 1 },
  { a: 'vent', s: 30 },
];

const PEROKSID: Forsok = {
  id: 'hydrogenperoksid-permanganat',
  tittel: 'Hvor sterkt er hydrogenperoksidet fra apoteket?',
  niva: 'kjemi2', tema: 'Redoks',
  ingress: 'Det står 3 % på flaska. Stemmer det? La permanganat gi deg svaret, uten indikator.',
  minutter: 60, vanskelighet: 2,
  hensikt: 'Bestemme konsentrasjonen av hydrogenperoksid i en 3 % løsning ved titrering med kaliumpermanganat.',
  bakgrunn: [
    'Hydrogenperoksid, H₂O₂, brukes til å rense sår og bleke hår. Løsningen fra apoteket er merket 3 %. Stoffet spaltes langsomt til vann og oksygen, så en gammel flaske kan være svakere enn etiketten sier.',
    'I hydrogenperoksid har oksygen oksidasjonstallet −I. Det kan gå ned til −II, som i vann, og da er stoffet et oksidasjonsmiddel. Det kan også gå opp til 0, som i oksygengass, og da er det et reduksjonsmiddel. Hva som skjer, avhenger av hva det møter.',
    'Permanganat, MnO₄⁻, er et enda sterkere oksidasjonsmiddel. Mot det må hydrogenperoksidet gi fra seg elektroner. Mangan går fra +VII til +II og tar opp fem elektroner, mens hvert H₂O₂-molekyl gir fra seg to. For at regnskapet skal gå opp, må to permanganationer reagere med fem hydrogenperoksidmolekyler.',
    'Permanganat er dypt fiolett, og Mn²⁺ er nesten fargeløst. Så lenge det finnes hydrogenperoksid i kolben, forsvinner fargen fra hver dråpe. Den første dråpen som blir stående rosa, viser at alt hydrogenperoksidet er brukt opp.',
    'En 3 % løsning er omtrent 0,9 mol/L. Skulle vi titrert den direkte, ville 25 mL krevd nesten en halv liter permanganatløsning. Derfor fortynner vi den nøyaktig 25 ganger først.',
  ],
  utstyr: [
    { type: 'malekolbe', navn: 'Målekolbe, 250 mL' },
    { type: 'propp', navn: 'Propp til målekolben' },
    { type: 'pipette', navn: 'Helpipetter, 10 mL og 25 mL', antall: 2 },
    { type: 'malesylinder', navn: 'Målesylinder, 25 mL' },
    ...BYRETTEUTSTYR,
    { type: 'trakt', navn: 'Liten trakt uten filterpapir' },
    { type: 'erlenmeyerkolbe', navn: 'Erlenmeyerkolbe, 250 mL', antall: 2 },
    { type: 'begerglass', navn: 'Begerglass, 100 mL, til permanganatløsningen' },
    { type: 'begerglass', navn: 'Begerglass, 250 mL, til avfall' },
    { type: 'reagensflaske', navn: 'Reagensflaske med løsning', antall: 3 },
    { type: 'sproyteflaske', navn: 'Sprøyteflaske med destillert vann' },
    ARKUTSTYR,
  ],
  dessuten: ['Pipettefyller'],
  kjemikalier: [
    { hva: { sub: 'H2O2', M: 0.88, mL: 10 }, navn: 'Hydrogenperoksid, H₂O₂, 3 %, fra apoteket', mengde: '10,00 mL' },
    { hva: { sub: 'KMnO4', M: 0.02, mL: 45 }, navn: 'Kaliumpermanganatløsning, KMnO₄, 0,0200 mol/L', mengde: '40 mL til to titreringer, og litt til å skylle byretta' },
    { hva: { sub: 'H2SO4', M: 2, mL: 40 }, navn: 'Svovelsyre, H₂SO₄, 2,0 mol/L', mengde: '20 mL per titrering' },
    { hva: { sub: 'H2O', mL: 240 }, navn: 'Destillert vann', mengde: 'til å fylle målekolben' },
  ],
  hms: {
    tekst: [
      'Bruk vernebriller og hansker. Svovelsyre på 2 mol/L er etsende. Skyll straks med mye vann ved søl.',
      'Kaliumpermanganat er oksiderende, gir brune flekker på hud og klær og er svært giftig for livet i vannet.',
      // CLP vedlegg VI: H319 fra 5 %, H318 fra 8 %, H314 fra 50 %
      'Hydrogenperoksid på 3 % er lite farlig på huden, men svir i øynene. Løsninger på 8 % eller mer kan gi alvorlig øyeskade.',
    ],
    vernebriller: true, hansker: true,
    avfall: 'Avfarg permanganatrester med litt av den fortynnede hydrogenperoksidløsningen. Manganholdig løsning samles som tungmetallavfall. Resten av hydrogenperoksidet kan helles i vasken med mye vann.',
  },
  oppsett: [
    ...byretteoppsett('KMnO₄ 0,0200 M', true),
    { a: 'ta-fram', type: 'reagensflaske', id: 'peroksid', storrelse: '100', at: [-0.56, -0.15], etikett: 'H₂O₂ 3 %', innhold: [{ sub: 'H2O2', M: 0.88, mL: 100 }] },
    { a: 'ta-fram', type: 'malekolbe', id: 'malekolbe', storrelse: '250', at: [-0.54, 0.03], etikett: 'H₂O₂ 1 : 25' },
    { a: 'ta-fram', type: 'propp', id: 'propp', storrelse: 'malekolbe', at: [-0.42, 0.14] },
    { a: 'ta-fram', type: 'reagensflaske', id: 'svovelsyre', storrelse: '250', at: [-0.42, -0.16], etikett: 'H₂SO₄ 2,0 M', innhold: [{ sub: 'H2SO4', M: 2, mL: 200 }] },
    { a: 'ta-fram', type: 'malesylinder', id: 'sylinder', storrelse: '25', at: [-0.38, -0.02] },
    { a: 'ta-fram', type: 'reagensflaske', id: 'permanganatflaske', storrelse: '250', at: [-0.29, -0.16], etikett: 'KMnO₄ 0,0200 M', innhold: [{ sub: 'KMnO4', M: 0.02, mL: 200 }] },
    { a: 'ta-fram', type: 'begerglass', id: 'permanganat', storrelse: '100', at: [-0.24, 0.03], etikett: 'KMnO₄' },
    { a: 'ta-fram', type: 'erlenmeyerkolbe', id: 'kolbe1', storrelse: '250', at: [0.17, 0.08], etikett: '1' },
    { a: 'ta-fram', type: 'erlenmeyerkolbe', id: 'kolbe2', storrelse: '250', at: [0.28, 0.08], etikett: '2' },
    { a: 'ta-fram', type: 'sproyteflaske', id: 'vann', at: [-0.68, 0.02] },
    { a: 'ta-fram', type: 'pipette', id: 'pipette10', storrelse: '10', at: [-0.2, 0.22] },
    { a: 'ta-fram', type: 'pipette', id: 'pipette25', storrelse: '25', at: [-0.2, 0.28] },
    { a: 'kamera', mot: ['vann', 'byrette', 'kolbe2'], vinkel: [4, 14] },
  ],
  steg: [
    {
      tekst: 'Pipettér 10,00 mL hydrogenperoksid i målekolben. Fyll til merket med destillert vann, sett i proppen, og snu kolben ti ganger.',
      tips: 'Hell litt hydrogenperoksid over i et lite glass først hvis flaska skal brukes av flere. Stikk aldri en brukt pipette ned i den.',
      handlinger: [
        { a: 'kamera', mot: ['peroksid', 'malekolbe'], vinkel: [-4, 16] },
        { a: 'pipetter', fra: 'peroksid', til: 'malekolbe', mL: 10 },
        ...fyllTilMerket('malekolbe', 'propp', 236, 4),
        { a: 'løsne', id: 'propp', til: [-0.42, 0.14] },
        { a: 'fjern', id: 'pipette10' },
      ],
      observer: 'Løsningen er klar og fargeløs. Du kan ikke se forskjell på den og vann.',
      ferdig: og(mer('malekolbe', 246), { t: 'mol', obj: 'malekolbe', ref: 'aq:H2O2', op: '>', v: 0.007 }),
      forvent: [
        { hva: 'Målekolben er fylt til 250,0 mL', c: mL('malekolbe', 249.7, 250.3) },
        { hva: 'Den fortynnede løsningen er 0,0352 mol/L', c: kons('malekolbe', 'aq:H2O2', 0.0349, 0.0355) },
        { hva: 'Løsningen er fargeløs', c: fargelos('malekolbe', 0.04) },
      ],
    },
    {
      tekst: 'Hell omtrent 60 mL permanganatløsning i begerglasset. Skyll byretta med 8 mL, fyll den, og tapp ned til like under nullstreken. Les av.',
      tips: 'Løsningen er så mørk at du ikke ser bunnen av menisken. Les av ved overkanten av væska, og gjør det likt hver gang.',
      handlinger: [
        { a: 'kamera', mot: ['permanganatflaske', 'permanganat', 'avfall'], vinkel: [-6, 16] },
        { a: 'hell', fra: 'permanganatflaske', til: 'permanganat', mL: 62 },
        ...skyllByretta('permanganat'),
        ...fyllByretta('permanganat', [0.4, 0.2]),
      ],
      observer: 'Permanganatløsningen er dypt fiolett, nesten svart i byretta.',
      ferdig: BYRETTE_FYLT,
      forvent: [FYLT_KRAV, { hva: 'Løsningen i byretta er mørk fiolett', c: farge('byrette', [285, 345], 0.5) }],
    },
    {
      tekst: 'Pipettér 25,00 mL av den fortynnede løsningen i hver av de to kolbene. Tilsett 20 mL svovelsyre, 2,0 mol/L, i hver.',
      tips: 'Syra kan måles med sylinder. Den skal bare være i overskudd.',
      handlinger: [
        { a: 'kamera', mot: ['malekolbe', 'sylinder', 'kolbe1', 'kolbe2'], vinkel: [0, 16] },
        ...['kolbe1', 'kolbe2'].flatMap((k): Action[] => [
          { a: 'pipetter', fra: 'malekolbe', til: k, mL: 25 },
          { a: 'hell', fra: 'svovelsyre', til: 'sylinder', mL: 20 },
          { a: 'hell', fra: 'sylinder', til: k },
          { a: 'rist', id: k, s: 2 },
        ]),
      ],
      observer: 'Løsningene er fargeløse, og det skjer ingenting når syra kommer i.',
      ferdig: og(mer('kolbe1', 40), mer('kolbe2', 40)),
      forvent: [
        { hva: 'Det er 0,88 mmol hydrogenperoksid i hver kolbe', c: og(mol('kolbe1', 'aq:H2O2', 8.7e-4, 8.9e-4), mol('kolbe2', 'aq:H2O2', 8.7e-4, 8.9e-4)) },
        { hva: 'pH er under 1', c: { t: 'pH', obj: 'kolbe1', op: '<', v: 1 } },
      ],
    },
    {
      tekst: 'Sett kolbe 1 på arket under byretta. Tilsett omtrent 1 mL permanganat mens du svinger kolben, og steng krana. Vent til fargen er borte.',
      tips: 'Se på løsningen mot det hvite arket. Kommer det brunt grums, er det for lite syre.',
      handlinger: [
        { a: 'løsne', id: 'avfall', til: [0.26, -0.14] },
        { a: 'plasser', id: 'kolbe1', i: 'byrette' },
        { a: 'kamera', mot: 'kolbe1', avstand: 0.42, vinkel: [8, 14] },
        { a: 'kran', id: 'byrette', apning: 0.2 },
        { a: 'vent', til: mer('kolbe1', 46), fart: 1, maks: 60 },
        { a: 'kran', id: 'byrette', apning: 0 },
        { a: 'rist', id: 'kolbe1', s: 6 },
        { a: 'vent', til: { t: 'farge', obj: 'kolbe1', metningMax: 0.03 }, maks: 60, fart: 1 },
        { a: 'vent', s: 4, fart: 1 },
      ],
      observer: 'Fiolette skyer løser seg opp og forsvinner. Det sitter små gassbobler på glasset.',
      ferdig: og({ t: 'plassert', obj: 'kolbe1', i: 'byrette' }, { t: 'mol', obj: 'kolbe1', ref: 'aq:Mn+2', op: '>', v: 5e-6 }, tilstand('byrette', 'kran', 0)),
      forvent: [
        { hva: 'Permanganatet er avfarget', c: fargelos('kolbe1', 0.04) },
        { hva: 'Permanganat er blitt til Mn²⁺', c: { t: 'mol', obj: 'kolbe1', ref: 'aq:Mn+2', op: '>', v: 1.5e-5 } },
        { hva: 'Det er fortsatt mye hydrogenperoksid igjen', c: mol('kolbe1', 'aq:H2O2', 7e-4, 8.6e-4) },
      ],
    },
    {
      tekst: 'Titrer videre mens du svinger, og gå over til enkeltdråper når fargen bruker lengre tid på å forsvinne. Stopp ved den første svake rosafargen som holder seg i 30 sekunder. Les av.',
      tips: 'Skyll ned dråper på innsiden av kolben med litt destillert vann før du bestemmer deg. Vannet endrer ikke svaret.',
      handlinger: [
        { a: 'kamera', mot: 'kolbe1', avstand: 0.5, vinkel: [8, 14] },
        ...titrerTilRosa('kolbe1'),
        ...lesByretteVed('Sluttvolum, første titrering', 17.8),
      ],
      observer: 'Hver dråpe avfarges med en gang. Helt mot slutten blir rosafargen hengende i noen sekunder før den blekner, og så kommer den ene dråpen som gir varig farge.',
      ferdig: ROSA('kolbe1'),
      forvent: [
        { hva: 'Omslaget kommer ved 17,60 ± 0,15 mL', c: mol('kolbe1', 'aq:K+', 17.45 * 0.02e-3, 17.75 * 0.02e-3) },
        { hva: 'Rosafargen er svak og holder i 30 sekunder', c: og(ROSA('kolbe1'), { t: 'farge', obj: 'kolbe1', lyshetMin: 0.8 }) },
        { hva: 'Alt hydrogenperoksidet er brukt opp', c: { t: 'mol', obj: 'kolbe1', ref: 'aq:H2O2', op: '<', v: 3e-6 } },
        { hva: 'pH er fortsatt under 1', c: { t: 'pH', obj: 'kolbe1', op: '<', v: 1 } },
      ],
    },
    {
      tekst: 'Titrer kolbe 2 på samme måte. Sluttvolumet fra den første er startvolumet for den andre.',
      tips: 'Nå vet du hvor omslaget kommer, så de første 16 mL kan gå raskt. Skiller de to forbrukene mer enn 0,10 mL, tar du en tredje.',
      handlinger: [
        { a: 'løsne', id: 'kolbe1', til: [0.17, 0.08] },
        { a: 'plasser', id: 'kolbe2', i: 'byrette' },
        { a: 'kamera', mot: ['kolbe2', 'kolbe1'], avstand: 0.55, vinkel: [8, 14] },
        ...titrerTilRosa('kolbe2'),
        ...lesByretteVed('Sluttvolum, andre titrering', 35.4),
      ],
      observer: 'Omslaget kommer etter like mange milliliter som sist.',
      ferdig: og({ t: 'plassert', obj: 'kolbe2', i: 'byrette' }, ROSA('kolbe2')),
      forvent: [
        { hva: 'Omslaget kommer ved 17,60 ± 0,15 mL også denne gangen', c: mol('kolbe2', 'aq:K+', 17.45 * 0.02e-3, 17.75 * 0.02e-3) },
        { hva: 'Rosafargen holder i 30 sekunder', c: ROSA('kolbe2') },
      ],
    },
  ],
  resultat: [
    'Hver titrering brukte 17,60 mL. Da er n(MnO₄⁻) = 0,0200 mol/L · 0,01760 L = 0,352 mmol. To permanganationer reagerer med fem hydrogenperoksidmolekyler, så n(H₂O₂) = 0,352 mmol · 5/2 = 0,880 mmol.',
    'Det var i 25,00 mL fortynnet løsning, og konsentrasjonen der er 0,880 mmol / 25,00 mL = 0,0352 mol/L. Løsningen ble fortynnet fra 10,00 til 250,0 mL. I flaska er konsentrasjonen 25 · 0,0352 mol/L = 0,880 mol/L.',
    'Én liter inneholder 0,880 mol · 34,01 g/mol = 29,9 g hydrogenperoksid og veier omtrent 1010 g. Masseprosenten er 29,9/1010 = 3,0 %. Etiketten stemmer.',
    'Hvert H₂O₂-molekyl gir ett O₂-molekyl. I hver kolbe ble det 0,880 mmol oksygen. Ved 25 °C er det 0,880 mmol · 24,5 L/mol = 21,6 mL gass, omtrent halvparten av volumet av løsningen vi startet med.',
  ],
  ligninger: [
    'MnO₄⁻(aq) + 8H⁺(aq) + 5e⁻ → Mn²⁺(aq) + 4H₂O(l)',
    'H₂O₂(aq) → O₂(g) + 2H⁺(aq) + 2e⁻',
    '2MnO₄⁻(aq) + 5H₂O₂(aq) + 6H⁺(aq) → 2Mn²⁺(aq) + 5O₂(g) + 8H₂O(l)',
  ],
  sporsmal: [
    { q: 'Hva er oksidasjonsmiddelet i denne reaksjonen?', a: 'Permanganat. Mangan går fra +VII til +II og tar imot elektroner. Hydrogenperoksidet er reduksjonsmiddelet, for oksygen går fra −I til 0.' },
    { q: 'Hvorfor bruker vi svovelsyre og ikke saltsyre?', a: 'Permanganat kan oksidere kloridioner til klorgass. Da går det med mer permanganat enn hydrogenperoksidet krever, og svaret blir for høyt.' },
    { q: 'Hva skjer hvis det er for lite syre i kolben?', a: 'Permanganatet blir bare redusert til brun MnO₂. Da tar hvert mangan opp tre elektroner i stedet for fem, og forholdet 2 : 5 gjelder ikke lenger. Brunsteinen spalter dessuten hydrogenperoksid.' },
    { q: 'Hvorfor står hydrogenperoksid i brun flaske med dato på?', a: 'Lys og varme får det til å spaltes fortere til vann og oksygen. Datoen forteller hvor lenge du kan regne med at innholdet er nær 3 %.' },
    { q: 'En gammel flaske gir et forbruk på 11,7 mL. Hvor mange prosent hydrogenperoksid er det igjen?', a: 'Forbruket er proporsjonalt med innholdet: 11,7/17,6 · 3,0 % = 2,0 %.' },
  ],
  feilkilder: [
    'Luftbobler i tuppen av byretta som løsner underveis, gir for høyt forbruk.',
    'Gammel løsning er svakere enn etiketten sier. Det er ikke en målefeil, men det du skal finne ut.',
    'En dråpe permanganat som sitter på glassveggen, er regnet med uten å ha reagert.',
    'Fortynningen: En feil på 0,05 mL i de 10,00 mL gir 0,5 % feil i svaret.',
  ],
  relatert: ['permanganat-jern', 'elefanttannkrem', 'reaksjonsfart-katalysator', 'klorin-jodometri'],
};

// ================================================================ E23

/** Måleplassen, og hvor glassene står når de er målt. */
const MALEPLASS: [number, number] = [0.05, 0.02];
const millivolt = (min: number, max: number): Cond => viser('meter', min, max);
const byttLedninger = (pluss: ObjId, minus: ObjId): Action[] => [
  { a: 'koble-fra', fra: 'meter', til: pluss }, { a: 'koble-fra', fra: 'meter', til: minus },
  { a: 'koble', fra: 'meter', til: pluss, med: 'ledning', polFra: '+' }, { a: 'koble', fra: 'meter', til: minus, med: 'ledning', polFra: '-' },
];
/** Skyll elektroden, sett det nye glasset på måleplassen, slutt kretsen med saltbroa, og les av. */
const maalGlass = (glass: ObjId, forrige: ObjId, parkering: [number, number], navn: string): Action[] => [
  { a: 'kamera', mot: ['skyll', 'glassA', 'meter'], avstand: 0.7, vinkel: [2, 20] },
  { a: 'koble-fra', fra: 'glassA', til: forrige },
  { a: 'skyll', id: 'bro', over: 'skyll', s: 2 },
  { a: 'plasser', id: 'cu2', i: 'skyll' },
  { a: 'vent', s: 3, fart: 1 },
  { a: 'flytt', id: forrige, til: parkering },
  { a: 'flytt', id: glass, til: MALEPLASS },
  { a: 'plasser', id: 'cu2', i: glass },
  { a: 'koble', fra: 'glassA', til: glass, med: 'saltbro' },
  { a: 'kamera', mot: ['glassA', glass, 'meter'], avstand: 0.55, vinkel: [2, 20] },
  { a: 'vent', s: 8, fart: 2 },
  les('meter', navn),
];
/** Ta 10,00 mL av den forrige løsningen, og fyll til merket med KNO₃-løsning (den står i sprøyteflaska). */
const fortynn = (fra: ObjId, til: ObjId): Action[] => [
  { a: 'kamera', mot: [fra, til], vinkel: [-2, 16] },
  { a: 'pipetter', fra, til, mL: 10 },
  ...fyllTilMerket(til, 'propp', 87, 3),
  { a: 'løsne', id: 'propp', til: [-0.52, 0.03] },
];

const NERNST: Forsok = {
  id: 'konsentrasjonscelle-nernst',
  tittel: 'Konsentrasjonscelle og Nernsts likning',
  niva: 'kjemi2', tema: 'Elektrokjemi',
  ingress: 'To kobberstenger og to løsninger av det samme saltet. Kan det bli et batteri? Ja, og spenningen avslører konsentrasjonen.',
  minutter: 60, vanskelighet: 3,
  hensikt: 'Undersøke hvordan spenningen i en kobbercelle avhenger av konsentrasjonen, og bruke grafen til å finne en ukjent konsentrasjon.',
  ukjent: ['ukjentflaske', 'glassX'],
  bakgrunn: [
    'I et vanlig batteri er det to ulike metaller. I ei konsentrasjonscelle er alt likt i de to glassene, bortsett fra konsentrasjonen. Standardspenningen er null, og likevel gir cella spenning.',
    'Naturen jevner ut forskjeller. Her kan ikke ionene gå fra det ene glasset til det andre, men elektronene kan gå gjennom ledningen. I den tynne løsningen går kobber fra elektroden ut i løsningen som Cu²⁺. Det er anoden, minuspolen. I den konsentrerte løsningen felles kobber ut på elektroden. Det er katoden, plusspolen. Resultatet er det samme som om ionene hadde vandret over. Det er økningen i entropi som driver reaksjonen.',
    'Nernsts likning sier hvor stor spenningen blir: E = (2,303 · RT/zF) · log(c_kons/c_tynn). Her er z = 2, fordi hvert kobberion tar opp to elektroner. Ved 20 °C er faktoren foran logaritmen 29,1 mV, og ved 25 °C er den 29,6 mV. Hver gang konsentrasjonen blir ti ganger mindre, skal altså spenningen øke med 29 mV.',
    'Egentlig gjelder likningen aktiviteter, ikke konsentrasjoner. Ioner som står tett, skjermer hverandre og virker færre enn de er. Derfor løser vi alt i kaliumnitrat på 1,0 mol/L. Da er omgivelsene like for kobberionene i alle glassene, og denne virkningen faller bort når vi deler konsentrasjonene på hverandre.',
  ],
  utstyr: [
    { type: 'vekt', navn: 'Vekt med to desimaler' },
    { type: 'begerglass', navn: 'Begerglass, 100 mL, til å løse saltet i og til å skylle elektroden i', antall: 2 },
    { type: 'glasstav', navn: 'Glasstav' },
    { type: 'malekolbe', navn: 'Målekolbe, 100 mL', antall: 4 },
    { type: 'propp', navn: 'Propp til målekolbene' },
    { type: 'pipette', navn: 'Helpipette, 10 mL' },
    { type: 'begerglass', navn: 'Begerglass, 50 mL', antall: 6 },
    { type: 'elektrode', navn: 'Kobberelektrode, pusset med smergelpapir', antall: 2 },
    { type: 'saltbro', navn: 'Saltbro med kaliumnitrat' },
    { type: 'multimeter', navn: 'Multimeter, stilt inn på millivolt' },
    { type: 'temperatursensor', navn: 'Temperatursensor' },
    { type: 'sproyteflaske', navn: 'Sprøyteflaske fylt med kaliumnitratløsning' },
    { type: 'reagensflaske', navn: 'Reagensflaske med ukjent løsning' },
  ],
  dessuten: ['Pipettefyller', '2 ledninger med krokodilleklemmer', 'Fint sandpapir'],
  kjemikalier: [
    { hva: { sub: 'Cu(NO3)2_3H2O', g: 2.42 }, navn: 'Kobber(II)nitrat med krystallvann, Cu(NO₃)₂·3H₂O', mengde: '2,42 g' },
    { hva: { sub: 'KNO3', M: 1, mL: 450 }, navn: 'Kaliumnitratløsning, KNO₃, 1,0 mol/L', mengde: '450 mL. Brukes i stedet for vann i alle løsningene' },
    { hva: { sub: 'Cu(NO3)2_3H2O', M: 0.002, mL: 35 }, navn: 'Ukjent: kobbernitrat i kaliumnitratløsning, 1,0 mol/L', mengde: '35 mL' },
  ],
  hms: {
    tekst: [
      'Bruk vernebriller. Kobbernitrat er etsende for øynene og oksiderende.',
      'Kobbersalter er giftige for livet i vannet. Ingenting av dette skal i vasken.',
    ],
    vernebriller: true, hansker: true,
    avfall: 'Alle kobberløsningene samles i beholderen for tungmetaller. Skyllevannet også.',
  },
  oppsett: [
    { a: 'ta-fram', type: 'vekt', id: 'vekt', at: [-0.73, -0.06] },
    { a: 'ta-fram', type: 'begerglass', id: 'beger', storrelse: '100', at: [-0.42, 0.04] },
    { a: 'ta-fram', type: 'glasstav', id: 'glasstav', at: [-0.42, 0.2] },
    // Sprøyteflaska heter «vann» i hjelpefunksjonen som fyller målekolber. Her er den full av KNO₃-løsning.
    { a: 'ta-fram', type: 'sproyteflaske', id: 'vann', at: [-0.52, -0.19], etikett: 'KNO₃ 1,0 M', innhold: [{ sub: 'KNO3', M: 1, mL: 470 }] },
    { a: 'ta-fram', type: 'malekolbe', id: 'kolbeA', storrelse: '100', at: [-0.36, -0.16], etikett: 'A 0,100 M' },
    { a: 'ta-fram', type: 'malekolbe', id: 'kolbeB', storrelse: '100', at: [-0.27, -0.16], etikett: 'B 0,0100 M' },
    { a: 'ta-fram', type: 'malekolbe', id: 'kolbeC', storrelse: '100', at: [-0.18, -0.16], etikett: 'C 1,00 mM' },
    { a: 'ta-fram', type: 'malekolbe', id: 'kolbeD', storrelse: '100', at: [-0.09, -0.16], etikett: 'D 0,100 mM' },
    { a: 'ta-fram', type: 'reagensflaske', id: 'ukjentflaske', storrelse: '100', at: [0.02, -0.16], etikett: 'Ukjent', innhold: [{ sub: 'KNO3', M: 1, mL: 80 }, { sub: 'Cu(NO3)2_3H2O', mol: 0.002 * 0.08 }] },
    { a: 'ta-fram', type: 'propp', id: 'propp', storrelse: 'malekolbe', at: [-0.52, 0.03] },
    { a: 'ta-fram', type: 'pipette', id: 'pipette', storrelse: '10', at: [-0.3, 0.28] },
    { a: 'ta-fram', type: 'begerglass', id: 'skyll', storrelse: '100', at: [-0.17, 0.03], etikett: 'Skyll' },
    { a: 'ta-fram', type: 'begerglass', id: 'glassA', storrelse: '50', at: [-0.05, 0.02], etikett: 'A' },
    { a: 'ta-fram', type: 'begerglass', id: 'glassA2', storrelse: '50', at: MALEPLASS, etikett: 'A' },
    { a: 'ta-fram', type: 'begerglass', id: 'glassD', storrelse: '50', at: [0.17, 0.02], etikett: 'D' },
    { a: 'ta-fram', type: 'begerglass', id: 'glassC', storrelse: '50', at: [0.25, 0.02], etikett: 'C' },
    { a: 'ta-fram', type: 'begerglass', id: 'glassB', storrelse: '50', at: [0.33, 0.02], etikett: 'B' },
    { a: 'ta-fram', type: 'begerglass', id: 'glassX', storrelse: '50', at: [0.41, 0.02], etikett: '?' },
    { a: 'ta-fram', type: 'elektrode', id: 'cu1', state: { sub: 'Cu' }, at: [-0.3, 0.05], etikett: 'Cu' },
    { a: 'ta-fram', type: 'elektrode', id: 'cu2', state: { sub: 'Cu' }, at: [-0.3, 0.11], etikett: 'Cu' },
    { a: 'ta-fram', type: 'saltbro', id: 'bro', at: [-0.17, 0.17] },
    { a: 'ta-fram', type: 'multimeter', id: 'meter', at: [0, 0.17], state: { modus: 'mV' } },
    { a: 'ta-fram', type: 'temperatursensor', id: 'termometer', at: [0.3, 0.17] },
    { a: 'kamera', mot: ['vekt', 'glassA', 'glassX'], vinkel: [2, 20] },
  ],
  steg: [
    {
      tekst: 'Vei opp 2,42 g kobbernitrat i begerglasset. Løs det i omtrent 50 mL av kaliumnitratløsningen.',
      tips: 'Ikke bruk rent vann. Alle løsningene i dette forsøket skal ha like mye kaliumnitrat.',
      handlinger: [
        { a: 'kamera', mot: ['vekt', 'beger'], avstand: 0.7, vinkel: [4, 24] },
        { a: 'plasser', id: 'beger', i: 'vekt' },
        { a: 'vent', s: 2, fart: 1 },
        { a: 'nullstill', id: 'vekt' },
        { a: 'tilsett', til: 'beger', hva: { sub: 'Cu(NO3)2_3H2O', g: 2.42, form: 'krystaller' } },
        { a: 'vent', s: 3, fart: 1 },
        les('vekt', 'Masse kobbernitrat'),
        { a: 'løsne', id: 'beger', til: [-0.42, 0.04] },
        { a: 'hell', fra: 'vann', til: 'beger', mL: 50 },
        { a: 'kamera', mot: 'beger', avstand: 0.4, vinkel: [-4, 18] },
        { a: 'rør', id: 'beger', s: 30 },
        { a: 'rør', id: 'beger', s: 30 },
      ],
      observer: 'De blå krystallene løses raskt til en klar, blå løsning.',
      ferdig: { t: 'mol', obj: 'beger', ref: 'aq:Cu+2', op: '>', v: 0.0095 },
      forvent: [
        { hva: 'Det er 10,0 mmol kobberioner i løsningen', c: mol('beger', 'aq:Cu+2', 0.00995, 0.01007) },
        { hva: 'Løsningen er blå', c: farge('beger', [180, 220], 0.3) },
      ],
    },
    {
      tekst: 'Hell løsningen over i målekolbe A. Skyll begerglasset to ganger med kaliumnitratløsning, og hell det etter. Fyll til merket med samme løsning, og bland.',
      handlinger: [
        { a: 'kamera', mot: ['beger', 'kolbeA'], vinkel: [-2, 16] },
        { a: 'hell', fra: 'beger', til: 'kolbeA' },
        ...[1, 2].flatMap((): Action[] => [
          { a: 'hell', fra: 'vann', til: 'beger', mL: 8 },
          { a: 'rør', id: 'beger', s: 4 },
          { a: 'hell', fra: 'beger', til: 'kolbeA' },
        ]),
        ...fyllTilMerket('kolbeA', 'propp', 30.5, 2.65),
        { a: 'løsne', id: 'propp', til: [-0.52, 0.03] },
      ],
      observer: 'Løsning A er klar og blå.',
      ferdig: og(mer('kolbeA', 98.5), { t: 'mol', obj: 'kolbeA', ref: 'aq:Cu+2', op: '>', v: 0.0095 }),
      forvent: [
        { hva: 'Målekolbe A er fylt til 100,0 mL', c: mL('kolbeA', 99.8, 100.2) },
        { hva: 'Kobberkonsentrasjonen i A er 0,100 mol/L', c: kons('kolbeA', 'aq:Cu+2', 0.0995, 0.1008) },
      ],
    },
    {
      tekst: 'Pipettér 10,00 mL av A over i målekolbe B, og fyll til merket med kaliumnitratløsning. Bland. Lag C av B, og D av C, på samme måte.',
      tips: 'Skyll pipetta med den løsningen du skal ta av, før du måler. Hver fortynning er nøyaktig ti ganger.',
      handlinger: [...fortynn('kolbeA', 'kolbeB'), ...fortynn('kolbeB', 'kolbeC'), ...fortynn('kolbeC', 'kolbeD'),
        { a: 'kamera', mot: ['kolbeA', 'kolbeD'], avstand: 0.55, vinkel: [0, 16] }, { a: 'vent', s: 4, fart: 1 }],
      observer: 'Blåfargen blir svakere for hver fortynning. B er svakt blå, og C og D ser ut som vann.',
      ferdig: og(mer('kolbeB', 88), mer('kolbeC', 88), mer('kolbeD', 98.5), { t: 'mol', obj: 'kolbeD', ref: 'aq:Cu+2', op: '>', v: 5e-6 }),
      forvent: [
        { hva: 'B er 0,0100 mol/L', c: kons('kolbeB', 'aq:Cu+2', 0.0099, 0.0101) },
        { hva: 'C er 1,00 mmol/L', c: kons('kolbeC', 'aq:Cu+2', 0.98e-3, 1.02e-3) },
        { hva: 'D er 0,100 mmol/L', c: kons('kolbeD', 'aq:Cu+2', 0.97e-4, 1.03e-4) },
        { hva: 'D er fargeløs', c: fargelos('kolbeD', 0.02) },
      ],
    },
    {
      tekst: 'Hell 35 mL av hver løsning i de merkede begerglassene: A i to av dem. Ha 40 mL kaliumnitratløsning i glasset du skal skylle elektroden i. Mål temperaturen i A.',
      handlinger: [
        { a: 'kamera', mot: ['kolbeA', 'glassA', 'glassX'], vinkel: [0, 18] },
        ...([['kolbeA', 'glassA'], ['kolbeA', 'glassA2'], ['kolbeD', 'glassD'], ['kolbeC', 'glassC'], ['kolbeB', 'glassB'], ['ukjentflaske', 'glassX']] as const).map(([fra, til]): Action => ({ a: 'hell', fra, til, mL: 35 })),
        { a: 'hell', fra: 'vann', til: 'skyll', mL: 40 },
        { a: 'plasser', id: 'termometer', i: 'glassA' },
        { a: 'vent', s: 10 },
        les('termometer', 'Temperatur'),
        { a: 'løsne', id: 'termometer', til: [0.3, 0.17] },
      ],
      observer: 'Den ukjente løsningen er så svakt farget at øyet ikke kan si hvor sterk den er.',
      ferdig: og(...['glassA', 'glassA2', 'glassD', 'glassC', 'glassB', 'glassX', 'skyll'].map((g) => mer(g, 25))),
      forvent: [{ hva: 'Løsningene holder romtemperatur', c: temp('glassA', 18.5, 21) }],
    },
    {
      tekst: 'Puss elektrodene blanke. Sett én i hvert av de to glassene med A. Koble pluss på multimeteret til den venstre og minus til den høyre. Sett inn saltbroa, og les av.',
      tips: 'Dette er en kontroll. Er ikke spenningen null, er elektrodene ulike, og da må du pusse dem en gang til.',
      handlinger: [
        { a: 'kamera', mot: ['cu1', 'glassA', 'meter'], vinkel: [0, 20] },
        { a: 'puss', id: 'cu1' }, { a: 'puss', id: 'cu2' },
        { a: 'plasser', id: 'cu1', i: 'glassA' },
        { a: 'plasser', id: 'cu2', i: 'glassA2' },
        { a: 'koble', fra: 'meter', til: 'cu1', med: 'ledning', polFra: '+' },
        { a: 'koble', fra: 'meter', til: 'cu2', med: 'ledning', polFra: '-' },
        { a: 'koble', fra: 'glassA', til: 'glassA2', med: 'saltbro' },
        { a: 'kamera', mot: ['glassA', 'glassA2', 'meter'], avstand: 0.55, vinkel: [2, 20] },
        { a: 'vent', s: 8, fart: 2 },
        les('meter', 'A mot A'),
      ],
      observer: 'Spenningen er null. Når alt er likt på begge sider, er det ingenting som driver elektronene.',
      ferdig: og({ t: 'plassert', obj: 'cu1', i: 'glassA' }, { t: 'plassert', obj: 'cu2', i: 'glassA2' }, millivolt(-1.5, 1.5)),
      forvent: [{ hva: 'Spenningen er 0 ± 1 mV', c: millivolt(-1, 1) }],
    },
    {
      tekst: 'Skyll den høyre elektroden og saltbroa godt. Bytt ut glasset til høyre med D, den tynneste løsningen, og les av.',
      tips: 'Vi går fra den tynneste løsningen til den sterkeste. En dråpe A i glass D ville gjort den mange ganger sterkere, men en dråpe D i glass C betyr ingenting.',
      handlinger: maalGlass('glassD', 'glassA2', [0.17, -0.12], 'A mot D'),
      observer: 'Voltmeteret viser omtrent 86 mV. Tallet er positivt, så elektroden i den sterke løsningen A er plusspolen.',
      ferdig: og({ t: 'plassert', obj: 'cu2', i: 'glassD' }, millivolt(75, 95)),
      forvent: [{ hva: 'Spenningen er 86 ± 4 mV', c: millivolt(82, 90) }],
    },
    {
      tekst: 'Bytt om de to ledningene på elektrodene, og les av igjen.',
      handlinger: [
        ...byttLedninger('cu2', 'cu1'),
        { a: 'vent', s: 5, fart: 1 },
        les('meter', 'A mot D, ledningene byttet om'),
      ],
      observer: 'Tallet er det samme, men med minus foran. Slik finner du ut hvilken elektrode som er plusspol i ei ukjent celle.',
      ferdig: millivolt(-95, -75),
      forvent: [{ hva: 'Spenningen er −86 ± 4 mV', c: millivolt(-90, -82) }],
    },
    {
      tekst: 'Bytt ledningene tilbake. Mål C mot A på samme måte. Skyll elektroden og saltbroa før du bytter glass.',
      handlinger: [...byttLedninger('cu1', 'cu2'), ...maalGlass('glassC', 'glassD', [0.25, -0.12], 'A mot C')],
      observer: 'Spenningen er omtrent 58 mV.',
      ferdig: og({ t: 'plassert', obj: 'cu2', i: 'glassC' }, millivolt(50, 66)),
      forvent: [{ hva: 'Spenningen er 58 ± 2 mV', c: millivolt(56, 60) }],
    },
    {
      tekst: 'Mål B mot A. Regn ut hvor mye spenningen har endret seg for hver gang konsentrasjonen ble ti ganger større.',
      handlinger: maalGlass('glassB', 'glassC', [0.33, -0.12], 'A mot B'),
      observer: 'Spenningen er omtrent 29 mV. Den faller like mye for hver tierpotens.',
      ferdig: og({ t: 'plassert', obj: 'cu2', i: 'glassB' }, millivolt(22, 36)),
      forvent: [{ hva: 'Spenningen er 29,1 ± 1,5 mV', c: millivolt(27.6, 30.6) }],
    },
    {
      tekst: 'Mål den ukjente løsningen mot A. Bruk grafen til å finne konsentrasjonen.',
      tips: 'Tegn spenningen mot log c for A, B, C og D, og trekk en rett linje. Finn den ukjente spenningen på linja, og les av log c.',
      handlinger: maalGlass('glassX', 'glassB', [0.41, -0.12], 'A mot ukjent'),
      observer: 'Spenningen ligger mellom det du målte for B og for C. Da gjør konsentrasjonen det også.',
      ferdig: og({ t: 'plassert', obj: 'cu2', i: 'glassX' }, millivolt(42, 56)),
      forvent: [{ hva: 'Spenningen er 49 ± 2 mV', c: millivolt(47.5, 51) }],
    },
  ],
  resultat: [
    'Spenningene var 0, 29,1, 58,0 og 85,7 mV for A, B, C og D. Log c er −1, −2, −3 og −4. Punktene ligger på en rett linje med stigningstall −28,6 mV per tierpotens. Teorien gir −29,1 mV ved 20 °C.',
    'Stigningstallet er 58,2 mV/z ved 20 °C. Det gir z = 58,2/28,6 = 2,03, altså to elektroner per kobberion.',
    'Linja er E = −28,6 mV · log c − 28,3 mV. Den ukjente løsningen ga 49,3 mV. Da er log c = −(49,3 + 28,3)/28,6 = −2,71, og c = 1,9 · 10⁻³ mol/L. Bruker du 29,1 mV fra teorien i stedet, får du 2,0 · 10⁻³ mol/L. Forskjellen er 3 %.',
    'Når cella leverer strøm, løses kobber i den tynne løsningen og felles ut i den sterke. For B-cella er ΔG = −zFE = −2 · 96 485 C/mol · 0,0291 V = −5,6 kJ/mol. Standardspenningen er null, så likevektskonstanten er 1: Reaksjonen stopper når konsentrasjonene er like.',
  ],
  ligninger: [
    'Cu(s) → Cu²⁺(aq, tynn) + 2e⁻',
    'Cu²⁺(aq, konsentrert) + 2e⁻ → Cu(s)',
    'Cu²⁺(aq, konsentrert) → Cu²⁺(aq, tynn)',
  ],
  sporsmal: [
    { q: 'Hvilken av de to elektrodene taper masse når cella leverer strøm?', a: 'Den i den tynneste løsningen. Der oksideres kobber til Cu²⁺, så den er anoden.' },
    { q: 'Når stopper cella?', a: 'Når konsentrasjonene er blitt like. Da er log(1) = 0, og spenningen er null.' },
    { q: 'Hva ville du målt per tierpotens med sølv og sølvnitrat?', a: 'Dobbelt så mye, omtrent 58 mV ved 20 °C. Sølvioner tar bare opp ett elektron, så z = 1.' },
    { q: 'Hvorfor har alle løsningene like mye kaliumnitrat?', a: 'Da er ionestyrken den samme overalt. Kobberionene påvirkes like mye av naboene sine, og spenningen avhenger bare av kobberkonsentrasjonen.' },
    { q: 'Hvorfor er ikke konsentrasjonscella noe godt batteri?', a: 'Spenningen er bare noen titalls millivolt, og den faller etter hvert som konsentrasjonene nærmer seg hverandre.' },
  ],
  feilkilder: [
    'Oksidbelegg eller fett på kobberet kan gi noen millivolt feil. Kontrollen med A mot A avslører det.',
    'Rester av en sterk løsning på elektroden eller saltbroa gjør en tynn løsning sterkere, og spenningen blir for lav. D er mest utsatt.',
    'Der saltbroa møter løsningene, oppstår det en liten spenning på opptil et par millivolt.',
  ],
  relatert: ['daniell-celle', 'elektroplettering', 'spenningsrekka', 'sitronbatteri'],
};

// ================================================================ E24

const MOTSTANDER = ['10k', '1k', '470', '220', '100', '47'] as const;
const ohm = (R: string) => R.replace('k', ' k') + (R.endsWith('k') ? 'Ω' : ' Ω');
/** Lukk kretsen gjennom amperemeteret og motstanden, vent til spenningen har lagt seg, og les av begge målerne. */
const belast = (R: string, navn: string, s = 30, fart = 6): Action[] => [
  led('ampere.minus', `r${R}.a`), led(`r${R}.b`, 'hydrogen.klemme'),
  { a: 'vent', s, fart },
  les('volt', `Spenning, ${navn}`), les('ampere', `Strøm, ${navn}`),
];

const BRENSELCELLE: Forsok = {
  id: 'brenselcelle',
  tittel: 'Brenselcelle: vann blir til strøm igjen',
  niva: 'kjemi2', tema: 'Elektrokjemi',
  ingress: 'Først spalter du vann med strøm. Så snur du det hele og lar gassene lage strøm.',
  minutter: 75, vanskelighet: 2,
  hensikt: 'Lage hydrogen og oksygen ved elektrolyse, bruke gassene i en brenselcelle, og finne ut hvor mye av energien du får tilbake.',
  bakgrunn: [
    'Når hydrogen brenner, går elektronene rett fra hydrogenet til oksygenet, og energien blir til varme. I ei brenselcelle skjer den samme reaksjonen på to steder. Hydrogenet gir fra seg elektroner ved den ene elektroden, og oksygenet tar imot dem ved den andre. På veien må elektronene gå gjennom ledningen, og der kan de gjøre et arbeid.',
    'Reaksjonen 2H₂ + O₂ → 2H₂O er den motsatte av elektrolysen av vann. Derfor kan det samme utstyret gjøre begge deler: Først bruker vi strøm til å lage gassene, og så får vi strøm tilbake. Elektroden som var minuspol under elektrolysen, er minuspol nå også. Bare strømmen snur.',
    'Standardspenningen er 1,23 V ved 25 °C. I praksis måler du mindre, selv når det ikke går strøm. Oksygenmolekylet er tungt å få i gang, så reaksjonen ved oksygenelektroden er langsom. Platina er en katalysator for begge reaksjonene.',
    'Når du kobler på en motstand, faller spenningen. Litt går tapt i å drive de langsomme reaksjonene, litt i motstanden i løsningen. Tar du ut for mye strøm, rekker ikke gassen å løse seg og nå fram til platinaet, og da stuper spenningen. Mellom de to ytterpunktene er det en belastning som gir størst effekt.',
  ],
  utstyr: [
    { type: 'begerglass', navn: 'Begerglass, 600 mL' },
    { type: 'elektrode', navn: 'Platinaelektrode', antall: 2 },
    { type: 'malesylinder', navn: 'Målesylinder, 10 mL, til å samle gass i', antall: 2 },
    { type: 'stromforsyning', navn: 'Strømforsyning med strømgrense' },
    { type: 'multimeter', navn: 'Multimeter, ett som voltmeter og ett som amperemeter', antall: 2 },
    { type: 'motstand', navn: 'Motstander: 10 kΩ, 1 kΩ, 470 Ω, 220 Ω, 100 Ω og 47 Ω', antall: 6 },
    { type: 'stoppeklokke', navn: 'Stoppeklokke' },
    { type: 'reagensflaske', navn: 'Reagensflaske med svovelsyre' },
  ],
  kjemikalier: [{ hva: { sub: 'H2SO4', M: 1, mL: 450 }, navn: 'Svovelsyre, H₂SO₄, 1,0 mol/L', mengde: '450 mL. Kan brukes om igjen' }],
  hms: {
    tekst: [
      // 1 mol/L er 9 %. CLP vedlegg VI: etsende fra 15 %, irriterende fra 5 %
      'Bruk vernebriller og hansker. Svovelsyre på 1 mol/L irriterer huden og øynene kraftig.',
      'Hydrogen og oksygen i blanding er knallgass. Hold rørene fra hverandre, slipp ikke gassene sammen, og hold flammer og gnister unna.',
      'Slå av strømforsyningen før du kobler om ledninger.',
    ],
    vernebriller: true, hansker: true,
    avfall: 'Hell svovelsyra tilbake på flaska, og bruk den neste gang. Slipp ut gassene én sylinder om gangen, under avtrekket eller ved et åpent vindu. Skyll platinaelektrodene i destillert vann.',
  },
  oppsett: [
    { a: 'ta-fram', type: 'reagensflaske', id: 'syreflaske', storrelse: '500', at: [-0.4, -0.12], etikett: 'H₂SO₄ 1,0 M', innhold: [{ sub: 'H2SO4', M: 1, mL: 500 }] },
    { a: 'ta-fram', type: 'begerglass', id: 'kar', storrelse: '600', at: [0, -0.02] },
    { a: 'ta-fram', type: 'elektrode', id: 'oksygen', state: { sub: 'Pt' }, at: [-0.34, 0.06], etikett: 'Pt (O₂)' },
    { a: 'ta-fram', type: 'elektrode', id: 'hydrogen', state: { sub: 'Pt' }, at: [-0.34, 0.12], etikett: 'Pt (H₂)' },
    { a: 'ta-fram', type: 'malesylinder', id: 'ror_o2', storrelse: '10', at: [-0.22, -0.1], etikett: 'O₂' },
    { a: 'ta-fram', type: 'malesylinder', id: 'ror_h2', storrelse: '10', at: [-0.15, -0.1], etikett: 'H₂' },
    { a: 'ta-fram', type: 'stromforsyning', id: 'strom', at: [0.38, -0.1], state: { U: 0, Imaks: 1, pa: false } },
    { a: 'ta-fram', type: 'multimeter', id: 'volt', at: [-0.15, 0.09], state: { modus: 'V' }, etikett: 'V' },
    { a: 'ta-fram', type: 'multimeter', id: 'ampere', at: [0.14, 0.09], state: { modus: 'mA' }, etikett: 'mA' },
    { a: 'ta-fram', type: 'stoppeklokke', id: 'klokke', at: [0.3, 0.12] },
    ...MOTSTANDER.map((R, i): Action => ({ a: 'ta-fram', type: 'motstand', id: `r${R}`, storrelse: R, at: [-0.28 + 0.107 * i, 0.23], etikett: ohm(R) })),
    { a: 'kamera', mot: ['syreflaske', 'kar', 'strom'], vinkel: [4, 18] },
  ],
  steg: [
    {
      tekst: 'Hell 450 mL svovelsyre, 1,0 mol/L, i begerglasset. Sett ned de to platinaelektrodene. De må ikke være borti hverandre.',
      handlinger: [
        { a: 'kamera', mot: ['syreflaske', 'kar'], vinkel: [-2, 14] },
        { a: 'hell', fra: 'syreflaske', til: 'kar', mL: 450 },
        { a: 'plasser', id: 'oksygen', i: 'kar' },
        { a: 'plasser', id: 'hydrogen', i: 'kar' },
        { a: 'vent', s: 2, fart: 1 },
      ],
      observer: 'Ingenting skjer. Platina reagerer ikke med svovelsyre.',
      ferdig: og(mer('kar', 420), { t: 'plassert', obj: 'oksygen', i: 'kar' }, { t: 'plassert', obj: 'hydrogen', i: 'kar' }),
      forvent: [{ hva: 'Løsningen er sterkt sur', c: { t: 'pH', obj: 'kar', op: '<', v: 0.3 } }],
    },
    {
      tekst: 'Ta litt syre fra karet med et lite begerglass, og fyll en målesylinder helt til randen. Hold for åpningen med en propp, snu sylinderen opp ned, og senk åpningen ned i syra. Ta ut proppen under væska, og sett sylinderen over den ene elektroden. Gjør det samme med den andre.',
      tips: 'Bruk hansker, og ikke hold for med fingeren. Syra irriterer huden. Er det ei luftboble i toppen, leser du av for mye gass. Da må du begynne på nytt.',
      handlinger: [
        { a: 'kamera', mot: ['kar', 'ror_o2'], vinkel: [2, 14] },
        { a: 'plasser', id: 'ror_o2', i: 'oksygen' },
        { a: 'plasser', id: 'ror_h2', i: 'hydrogen' },
        { a: 'kamera', mot: 'kar', avstand: 0.6, vinkel: [6, 12] },
        { a: 'vent', s: 2, fart: 1 },
      ],
      observer: 'Begge sylindrene er fulle av væske.',
      ferdig: og(tilstand('ror_o2', 'invertert', true), tilstand('ror_h2', 'invertert', true)),
      forvent: [{ hva: 'Det er høyst ei bitte lita luftboble i sylindrene', c: og(viser('ror_o2', 0, 0.2), viser('ror_h2', 0, 0.2)) }],
    },
    {
      tekst: 'Koble plusspolen på strømforsyningen til oksygenelektroden og minuspolen til hydrogenelektroden. Koble voltmeteret over de to. Still inn 6 V med en strømgrense på 0,15 A. Slå på, og start klokka.',
      tips: 'Strømgrensen holder strømmen på 0,15 A hele tida. Da er det lett å regne ut ladningen etterpå.',
      handlinger: [
        { a: 'kamera', mot: ['kar', 'strom', 'volt'], vinkel: [4, 20] },
        led('strom.pluss', 'oksygen.klemme'), led('strom.minus', 'hydrogen.klemme'),
        led('volt.pluss', 'oksygen.klemme'), led('volt.minus', 'hydrogen.klemme'),
        sett('strom', 'Imaks', 0.15),
        sett('strom', 'U', 6),
        sett('strom', 'pa', true), sett('klokke', 'gar', true),
        { a: 'kamera', mot: ['kar'], avstand: 0.55, vinkel: [6, 10] },
        { a: 'vent', s: 10, fart: 1 },
        les('strom', 'Strøm under elektrolysen'), les('volt', 'Spenning under elektrolysen'),
      ],
      observer: 'Det bobler fra begge elektrodene, og mest fra den som er koblet til minus.',
      ferdig: og(tilstand('strom', 'pa', true), viser('strom', 0.1, 0.2)),
      forvent: [
        { hva: 'Strømmen er 0,15 A', c: viser('strom', 0.145, 0.155) },
        { hva: 'Det dannes hydrogen ved minus og oksygen ved pluss', c: og(hendt('elektrode:H+/H2:red', 'ror_h2'), hendt('elektrode:O2/H2O:oks', 'ror_o2')) },
      ],
    },
    {
      tekst: 'La strømmen gå til det er 9,0 mL hydrogen. Slå av, stopp klokka, og les av tida og begge volumene.',
      handlinger: [
        { a: 'vent', til: viser('ror_h2', 9, 99), fart: 40, maks: 1500 },
        sett('strom', 'pa', false), sett('klokke', 'gar', false),
        { a: 'vent', s: 3, fart: 1 },
        les('klokke', 'Tid'), les('ror_h2', 'Volum hydrogen'), les('ror_o2', 'Volum oksygen'),
      ],
      observer: 'Hydrogensylinderen fylles dobbelt så fort som oksygensylinderen.',
      ferdig: og(viser('ror_h2', 8.8, 99), tilstand('strom', 'pa', false)),
      forvent: [
        { hva: 'Det tok 455–505 s, slik Faradays lov sier', c: viser('klokke', 455, 505) },
        { hva: 'Det er halvparten så mye oksygen: 4,5 ± 0,5 mL', c: viser('ror_o2', 4, 5) },
      ],
    },
    {
      tekst: 'Koble strømforsyningen helt fra. La voltmeteret stå, vent ett minutt, og les av.',
      tips: 'Nå er det ingen strømforsyning i kretsen lenger, bare to platinaelektroder med hver sin gass rundt.',
      handlinger: [
        { a: 'kamera', mot: ['kar', 'volt'], avstand: 0.7, vinkel: [2, 18] },
        { a: 'koble-fra', fra: 'strom', til: 'oksygen' }, { a: 'koble-fra', fra: 'strom', til: 'hydrogen' },
        { a: 'vent', s: 60, fart: 10 },
        les('volt', 'Tomgangsspenning'),
      ],
      observer: 'Voltmeteret viser over 1 V, og tallet holder seg. Du har laget ei brenselcelle.',
      ferdig: og({ t: 'tid', s: 20 }, viser('volt', 0.8, 1.23), tilstand('strom', 'pa', false)),
      forvent: [{ hva: 'Tomgangsspenningen er 0,95–1,15 V', c: viser('volt', 0.95, 1.15) }],
    },
    {
      tekst: 'Koble amperemeteret og motstanden på 10 kΩ i serie mellom elektrodene. Vent i 30 sekunder, og les av spenningen og strømmen. Bytt så til 1 kΩ, 470 Ω, 220 Ω, 100 Ω og 47 Ω, én om gangen.',
      tips: 'Med 10 kΩ er strømmen så liten at amperemeteret bare gir ett siffer. Da regner du den heller ut: I = U/R.',
      handlinger: [
        { a: 'kamera', mot: ['kar', 'volt', 'ampere', 'r220'], vinkel: [2, 28] },
        led('oksygen.klemme', 'ampere.pluss'),
        ...MOTSTANDER.flatMap((R, i): Action[] => [...belast(R, ohm(R)), ...(i < MOTSTANDER.length - 1 ? [{ a: 'koble-fra', fra: `r${R}` } as Action] : [])]),
      ],
      observer: 'Jo mindre motstand, desto lavere spenning. Strømmen øker mye i begynnelsen, men fra 100 Ω til 47 Ω blir den nesten ikke større.',
      ferdig: og(viser('ampere', 1.5, 20), { t: 'maler', obj: 'volt', min: 0.02, max: 0.35 }),
      forvent: [
        { hva: 'Med 47 Ω er spenningen falt under 0,3 V', c: viser('volt', 0.08, 0.3) },
        { hva: 'Strømmen er 2–5 mA', c: viser('ampere', 2, 5) },
      ],
    },
    {
      tekst: 'Bytt til 100 Ω igjen. Les av hydrogenvolumet, og la cella gå i 15 minutter. Les av volumene på nytt.',
      tips: 'Bruk tida til å tegne grafen: spenning og effekt mot strøm.',
      handlinger: [
        { a: 'koble-fra', fra: 'r47' },
        ...belast('100', '100 Ω, på nytt', 20, 4),
        les('ror_h2', 'Hydrogen før'), les('ror_o2', 'Oksygen før'),
        { a: 'nullstill', id: 'klokke' }, sett('klokke', 'gar', true),
        { a: 'kamera', mot: 'kar', avstand: 0.55, vinkel: [6, 12] },
        { a: 'vent', s: 900, fart: 120 },
        les('ampere', 'Strøm etter 15 min'), les('ror_h2', 'Hydrogen etter'), les('ror_o2', 'Oksygen etter'),
      ],
      observer: 'Væska har steget litt i begge sylindrene, og mest i hydrogensylinderen. Gassene er blitt til vann, og det er den reaksjonen som driver strømmen.',
      ferdig: og(viser('klokke', 850, 1e6), hendt('elektrode:H+/H2:oks', 'ror_h2')),
      forvent: [
        { hva: 'Hydrogenet oksideres ved minuspolen', c: hendt('elektrode:H+/H2:oks', 'ror_h2') },
        { hva: 'Det er brukt 0,2–0,6 mL hydrogen', c: viser('ror_h2', 8.3, 8.85) },
        { hva: 'Det er brukt omtrent halvparten så mye oksygen', c: viser('ror_o2', 4.15, 4.35) },
        { hva: 'Cella leverer fortsatt 2–4 mA', c: viser('ampere', 2, 4) },
      ],
    },
  ],
  resultat: [
    'Elektrolysen: Q = I · t = 0,150 A · 476 s = 71,4 C. Hvert hydrogenmolekyl trenger to elektroner, så n(H₂) = 71,4 C / (2 · 96 485 C/mol) = 0,370 mmol. Ved 20 °C er det 0,370 mmol · 24,1 L/mol = 8,9 mL. Vi leste av 9,0 mL. Oksygenvolumet var først 4,1 mL, litt under halvparten. Noe av oksygenet satt som små bobler på platinaet, og noe hadde løst seg i syra. Da boblene slapp, steg volumet til 4,4 mL.',
    'Vi brukte energien E = U · Q = 4,76 V · 71,4 C = 340 J.',
    'Effekten er P = U²/R. Den er 0,05 mW med 10 kΩ, 0,36 mW med 1 kΩ, 0,63 mW med 470 Ω, 1,0 mW med 220 Ω, 1,2 mW med 100 Ω og 0,7 mW med 47 Ω. Tegner du P mot I, får du en kurve med en topp nær 100 Ω.',
    'Ladningen gikk inn ved 4,76 V og kommer ut igjen ved 0,34 V når belastningen er 100 Ω. Selv om vi bruker all gassen, får vi bare 0,34/4,76 = 7 % av energien tilbake. I ekte anlegg er tallet omtrent 30–40 %.',
    'På 15 minutter ved 3,4 mA gikk det 3,1 C. Det svarer til 0,38 mL hydrogen og 0,19 mL oksygen. Sylindrene viste 0,4 mL og 0,2 mL mindre. Med denne strømmen ville hydrogenet vart i 71,4 C / 0,0034 A = 21 000 s, nesten seks timer.',
  ],
  ligninger: ['H₂(g) → 2H⁺(aq) + 2e⁻', 'O₂(g) + 4H⁺(aq) + 4e⁻ → 2H₂O(l)', '2H₂(g) + O₂(g) → 2H₂O(l)'],
  sporsmal: [
    { q: 'Hvorfor er tomgangsspenningen lavere enn 1,23 V?', a: 'Reduksjonen av oksygen er så langsom at oksygenelektroden ikke når likevektspotensialet sitt, selv på platina.' },
    { q: 'Hvilken elektrode er anode i brenselcella, og hvilken var anode under elektrolysen?', a: 'Anoden er der oksidasjonen skjer. I brenselcella er det hydrogenelektroden. Under elektrolysen var det oksygenelektroden, der vann ble oksidert.' },
    { q: 'Hvorfor øker ikke strømmen stort selv om motstanden halveres til slutt?', a: 'Gassen må løse seg i syra og nå fram til platinaet før den kan reagere. Det går bare så fort, og da er det tilførselen som setter grensen, ikke motstanden.' },
    { q: 'Hvordan får ekte brenselceller mye større strøm?', a: 'De har porøse elektroder med svært stor overflate, der gassen, elektrolytten og katalysatoren møtes på mange steder samtidig.' },
    { q: 'Er en hydrogenbil utslippsfri?', a: 'Ut av bilen kommer det bare vann. Men hydrogenet må lages, og det krever mer energi enn du får igjen. Regnestykket avhenger av hvor strømmen til elektrolysen kommer fra.' },
  ],
  feilkilder: [
    'Litt av gassen løser seg i syra, særlig oksygen i starten. Volumene blir litt for små.',
    'Bobler som sitter på elektrodene, gir ekstra strøm de første sekundene. Vent før du leser av.',
    'Forurensninger setter seg på platinaet og gjør det til en dårligere katalysator.',
  ],
  relatert: ['elektrolyse-samle-gass', 'elektrolyse-vann', 'daniell-celle', 'blyakkumulator'],
};

// ================================================================ E25

/** Lad cella med fast strøm, og les av spenningen på de tidene som er oppgitt. Etter den siste kobles strømforsyningen helt fra. */
const lad = (I: number, navn: string, avles: number[], fart: number): Action[] => [
  { a: 'kamera', mot: ['kar', 'strom', 'volt'], vinkel: [4, 22] },
  { a: 'nullstill', id: 'klokke' },
  sett('strom', 'Imaks', I), sett('strom', 'U', 4),
  led('strom.pluss', 'pluss.klemme'), led('strom.minus', 'minus.klemme'),
  sett('strom', 'pa', true), sett('klokke', 'gar', true),
  ...avles.flatMap((t): Action[] => [{ a: 'vent', til: viser('klokke', t, 1e6), fart, maks: 600 }, les('volt', `Ladespenning, ${navn}, ${t} s`)]),
  les('strom', `Ladestrøm, ${navn}`),
  sett('strom', 'pa', false), sett('klokke', 'gar', false),
  { a: 'koble-fra', fra: 'strom', til: 'pluss' }, { a: 'koble-fra', fra: 'strom', til: 'minus' },
];
/** Lad ut gjennom 10 Ω til spenningen er under 1 V, og ta tida. */
const ladUt = (navn: string, avles: number[]): Action[] => [
  { a: 'kamera', mot: ['kar', 'volt', 'motstand', 'klokke'], vinkel: [2, 26] },
  { a: 'nullstill', id: 'klokke' },
  led('pluss.klemme', 'motstand.a'), led('motstand.b', 'minus.klemme'),
  sett('klokke', 'gar', true),
  ...avles.flatMap((t): Action[] => [{ a: 'vent', til: viser('klokke', t, 1e6), fart: 4, maks: 200 }, les('volt', `Utladespenning, ${navn}, ${t} s`)]),
  { a: 'vent', til: viser('volt', -0.5, 1), fart: 4, maks: 600 },
  sett('klokke', 'gar', false),
  les('klokke', `Utladetid, ${navn}`),
  { a: 'koble-fra', fra: 'motstand' },
];

const BLYAKKUMULATOR: Forsok = {
  id: 'blyakkumulator',
  tittel: 'Blyakkumulatoren: lading, utlading og virkningsgrad',
  niva: 'kjemi2', tema: 'Elektrokjemi',
  ingress: 'Lag ei celle fra et bilbatteri av to blyplater og svovelsyre. Lad den opp, bruk den, og sjekk hvor mye du får igjen.',
  minutter: 60, vanskelighet: 2,
  hensikt: 'Lade opp ei celle av to blyplater, bruke den som batteri og sammenlikne ladning og energi inn og ut.',
  bakgrunn: [
    'Dette er en lærerdemonstrasjon i skolen. Bly er giftig, så elever gjør forsøket bare her i simulatoren.',
    'Sender du strøm gjennom to blyplater i svovelsyre, får plata ved plusspolen først et lag av hvitt blysulfat, og det blir så til brunt bly(IV)oksid, PbO₂. Plata ved minuspolen forblir blankt bly. Nå er platene ulike, og da har du et batteri.',
    'Når cella leverer strøm, går alt den andre veien: Begge platene får blysulfat. Bly(IV)oksid tar opp elektroner ved plusspolen, og bly gir dem fra seg ved minuspolen. Et batteri som kan lades om igjen på denne måten, kalles en akkumulator.',
    'Cella gir omtrent 2 V. Et bilbatteri har seks slike celler etter hverandre, og det blir 12 V. Så høy spenning burde fått vannet til å spaltes, men på bly går gassutviklingen svært tregt. Først når blysulfatet er brukt opp, har strømmen ikke noe annet å gjøre. Da begynner cella å gasse.',
    'Ladningsutbyttet er ladningen du får ut, delt på ladningen du sendte inn. Energiutbyttet er lavere, for spenningen er høyere når du lader enn når du lader ut, og E = U · Q.',
  ],
  utstyr: [
    { type: 'begerglass', navn: 'Begerglass, 250 mL' },
    { type: 'malesylinder', navn: 'Målesylinder, 250 mL' },
    { type: 'elektrode', navn: 'Blyplate, 4 cm bred', antall: 2 },
    { type: 'stromforsyning', navn: 'Strømforsyning med strømgrense' },
    { type: 'multimeter', navn: 'Multimeter' },
    { type: 'motstand', navn: 'Motstand, 10 Ω' },
    { type: 'lyspaere', navn: 'Lyspære i sokkel, 2,5 V' },
    { type: 'stoppeklokke', navn: 'Stoppeklokke' },
    { type: 'reagensflaske', navn: 'Reagensflaske med svovelsyre' },
  ],
  kjemikalier: [{ hva: { sub: 'H2SO4', M: 1, mL: 200 }, navn: 'Svovelsyre, H₂SO₄, 1,0 mol/L', mengde: '200 mL' }],
  hms: {
    tekst: [
      'Bly er giftig og reproduksjonsskadelig og hoper seg opp i kroppen. I skolen er dette bare en lærerdemonstrasjon. Elever gjør forsøket i simulatoren.',
      'Læreren bruker hansker og vernebriller, tar bare i platene med hansker, og vasker hendene etterpå.',
      'Når cella gasser, dannes det knallgass og en fin tåke av syre. Lad i avtrekk, og hold flammer og gnister unna.',
      'Svovelsyre på 1 mol/L irriterer huden og øynene kraftig.',
    ],
    vernebriller: true, hansker: true, avtrekk: true,
    avfall: 'Plater, syre og skyllevann samles som blyavfall. Ingenting av dette skal i vasken.',
  },
  oppsett: [
    { a: 'ta-fram', type: 'reagensflaske', id: 'syreflaske', storrelse: '250', at: [-0.4, -0.12], etikett: 'H₂SO₄ 1,0 M', innhold: [{ sub: 'H2SO4', M: 1, mL: 250 }] },
    { a: 'ta-fram', type: 'malesylinder', id: 'sylinder', storrelse: '250', at: [-0.27, -0.1] },
    { a: 'ta-fram', type: 'begerglass', id: 'kar', storrelse: '250', at: [0, -0.02] },
    { a: 'ta-fram', type: 'elektrode', id: 'pluss', storrelse: 'plate', state: { sub: 'Pb' }, at: [-0.32, 0.06], etikett: 'Pb +' },
    { a: 'ta-fram', type: 'elektrode', id: 'minus', storrelse: 'plate', state: { sub: 'Pb' }, at: [-0.32, 0.14], etikett: 'Pb −' },
    { a: 'ta-fram', type: 'stromforsyning', id: 'strom', at: [0.38, -0.1], state: { U: 0, Imaks: 0.5, pa: false } },
    { a: 'ta-fram', type: 'multimeter', id: 'volt', at: [-0.13, 0.13], state: { modus: 'V' }, etikett: 'V' },
    { a: 'ta-fram', type: 'motstand', id: 'motstand', storrelse: '10', at: [0.03, 0.18], etikett: '10 Ω' },
    { a: 'ta-fram', type: 'stoppeklokke', id: 'klokke', at: [0.16, 0.16] },
    { a: 'ta-fram', type: 'lyspaere', id: 'paere', storrelse: '2.5', at: [0.28, 0.16] },
    { a: 'kamera', mot: ['syreflaske', 'kar', 'strom'], vinkel: [4, 18] },
  ],
  steg: [
    {
      tekst: 'Mål opp 200 mL svovelsyre, 1,0 mol/L, og hell den i begerglasset. Sett ned de to blyplatene uten at de er borti hverandre. Koble voltmeteret mellom dem.',
      handlinger: [
        { a: 'kamera', mot: ['syreflaske', 'sylinder', 'kar'], vinkel: [-2, 14] },
        { a: 'hell', fra: 'syreflaske', til: 'sylinder', mL: 200 },
        { a: 'hell', fra: 'sylinder', til: 'kar' },
        { a: 'plasser', id: 'pluss', i: 'kar' },
        { a: 'plasser', id: 'minus', i: 'kar' },
        { a: 'kamera', mot: ['kar', 'volt'], avstand: 0.6, vinkel: [2, 18] },
        led('volt.pluss', 'pluss.klemme'), led('volt.minus', 'minus.klemme'),
        { a: 'vent', s: 5, fart: 1 },
        les('volt', 'Spenning før lading'),
      ],
      observer: 'Voltmeteret viser null. To like plater i samme løsning er ikke noe batteri.',
      ferdig: og(mer('kar', 180), { t: 'plassert', obj: 'pluss', i: 'kar' }, { t: 'plassert', obj: 'minus', i: 'kar' }),
      forvent: [{ hva: 'Det er ingen spenning', c: viser('volt', -0.05, 0.05) }],
    },
    {
      tekst: 'Koble strømforsyningen til de to platene, og lad med 0,50 A i fem minutter.',
      tips: 'Denne første ladingen kalles formering. Den lager laget av bly(IV)oksid som cella trenger for å virke.',
      handlinger: [
        ...lad(0.5, 'formering', [60, 180, 300], 20),
        { a: 'kamera', mot: 'kar', avstand: 0.45, vinkel: [10, 12] },
        { a: 'vent', s: 3, fart: 1 },
      ],
      observer: 'Plata ved pluss blir brun. Det bobler av hydrogen fra den andre, og etter et par minutter bobler det fra den brune også.',
      ferdig: og(hendt('elektrode:PbO2/PbSO4:oks', 'kar'), viser('klokke', 280, 1e6)),
      forvent: [
        { hva: 'Blysulfat er oksidert til bly(IV)oksid ved pluss', c: hendt('elektrode:PbO2/PbSO4:oks', 'kar') },
        { hva: 'Cella gasser: Vannet spaltes også', c: og(hendt('elektrode:H+/H2:red', 'kar'), hendt('elektrode:O2/H2O:oks', 'kar')) },
      ],
    },
    {
      tekst: 'La cella stå i ett minutt med strømforsyningen koblet fra. Les av tomgangsspenningen.',
      handlinger: [
        { a: 'kamera', mot: ['kar', 'volt'], avstand: 0.6, vinkel: [2, 18] },
        { a: 'vent', s: 60, fart: 10 },
        les('volt', 'Tomgangsspenning'),
      ],
      observer: 'Voltmeteret viser 1,9–2,0 V, mye mer enn du får av kobber og sink. I et bilbatteri er syra sterkere, og da er det 2,1 V per celle.',
      ferdig: og({ t: 'tid', s: 20 }, viser('volt', 1.8, 2.3)),
      // 1,0 mol/L er 9,2 % syre. Craig og Vinal (1940, J. Res. NBS 24, 475), tabell 3: 1,908 V ved 7,44 % og 1,961 V ved 14,72 %, altså 1,92 V i likevekt. Rett etter lading er den litt høyere.
      forvent: [{ hva: 'Tomgangsspenningen er 1,90–2,00 V', c: viser('volt', 1.9, 2) }],
    },
    {
      tekst: 'Koble motstanden på 10 Ω mellom platene, og start klokka. Les av spenningen hvert 20. sekund. Stopp klokka og koble fra når spenningen er under 1 V.',
      tips: 'Med 1,8 V over 10 Ω går det 0,18 A. Så lenge spenningen er jevn, er det lett å regne ut ladningen: Q = U/R · t.',
      handlinger: ladUt('etter formering', [5, 20, 40, 60, 80, 100]),
      observer: 'Spenningen holder seg på omtrent 1,8 V lenge. Så stuper den på omtrent et halvt minutt. Da er laget på en av platene brukt opp.',
      ferdig: og({ t: 'tid', s: 30 }, viser('klokke', 30, 1e6), viser('volt', -0.5, 1.99), hendt('elektrode:PbO2/PbSO4:red', 'kar')),
      forvent: [{ hva: 'Bly(IV)oksid er redusert til blysulfat', c: hendt('elektrode:PbO2/PbSO4:red', 'kar') }],
    },
    {
      tekst: 'Runde 1: Lad med 0,10 A i to minutter. Lad så ut gjennom 10 Ω, og ta tida.',
      tips: 'Les av spenningen underveis i ladingen også. Den trenger du når du skal regne ut energien.',
      handlinger: [...lad(0.1, 'runde 1', [10, 60, 120], 15), { a: 'vent', s: 10, fart: 3 }, ...ladUt('runde 1', [5, 20, 40, 60])],
      observer: 'Du får ut omtrent like mye ladning som du sendte inn. Det bobler nesten ikke.',
      ferdig: og({ t: 'tid', s: 120 }, viser('klokke', 45, 1e6), tilstand('strom', 'Imaks', 0.1), viser('volt', -0.5, 1.99)),
      forvent: [{ hva: 'Utladingen varer i 60–75 s: Over 90 % av ladningen kommer ut', c: viser('klokke', 60, 75) }],
    },
    {
      tekst: 'Runde 2: Lad med 0,10 A i fire minutter, dobbelt så lenge. Lad ut på samme måte.',
      handlinger: [...lad(0.1, 'runde 2', [10, 40, 80, 120, 160, 200, 240], 25), { a: 'vent', s: 10, fart: 3 }, ...ladUt('runde 2', [5, 20, 40, 60, 80, 100])],
      observer: 'Utladingen varer lenger, men ikke dobbelt så lenge. Mot slutten av ladingen steg spenningen, og det begynte å boble.',
      ferdig: og({ t: 'tid', s: 240 }, viser('klokke', 75, 1e6), viser('volt', -0.5, 1.99)),
      forvent: [{ hva: 'Utladingen varer i 80–115 s', c: viser('klokke', 80, 115) }],
    },
    {
      tekst: 'Runde 3: Lad med 0,10 A i åtte minutter. Lad ut på samme måte.',
      handlinger: [...lad(0.1, 'runde 3', [10, 60, 120, 180, 240, 300, 360, 420, 480], 40), { a: 'vent', s: 10, fart: 3 }, ...ladUt('runde 3', [5, 20, 40, 60, 80, 100])],
      observer: 'Utladingen varer ikke lenger enn sist. Alt blysulfatet var brukt opp, og resten av strømmen gikk med til å spalte vann.',
      ferdig: og({ t: 'tid', s: 480 }, viser('klokke', 75, 1e6), viser('volt', -0.5, 1.99)),
      forvent: [{ hva: 'Utladingen varer fortsatt bare i 80–115 s: Under halvparten av ladningen kommer ut', c: viser('klokke', 80, 115) }],
    },
    {
      tekst: 'Lad en siste gang med 0,10 A i fire minutter. Koble lyspæra mellom platene, og se hvor lenge den lyser.',
      handlinger: [
        ...lad(0.1, 'pæra', [120, 240], 25),
        { a: 'kamera', mot: ['kar', 'paere', 'volt'], avstand: 0.65, vinkel: [6, 16] },
        { a: 'nullstill', id: 'klokke' },
        led('pluss.klemme', 'paere.pluss'), led('paere.minus', 'minus.klemme'),
        sett('klokke', 'gar', true),
        { a: 'vent', s: 5, fart: 1 },
        les('volt', 'Spenning med pære'),
        { a: 'vent', til: { t: 'tilstand', obj: 'paere', felt: 'lyser', max: 0.03 }, fart: 12, maks: 600 },
        sett('klokke', 'gar', false),
        les('klokke', 'Tid med lys'),
      ],
      observer: 'Pæra lyser jevnt i noen minutter. Så blir lyset svakere, og på kort tid er det slutt.',
      ferdig: og({ t: 'tid', s: 240 }, viser('klokke', 60, 1e6), viser('volt', -0.5, 1.9)),
      forvent: [{ hva: 'Pæra lyste i 2–6 minutter', c: viser('klokke', 120, 360) }],
    },
  ],
  graf: { x: 'tid', kilde: 'klokke', y: ['volt'], xNavn: 'Tid (s)', yNavn: 'Spenning (V)' },
  resultat: [
    'Ladningen inn er Q = I · t. I runde 1 er det 0,10 A · 120 s = 12,0 C, i runde 2 24,0 C og i runde 3 48,0 C.',
    'Ladningen ut finner du med strømmen I = U/R i hvert tidsrom. I runde 1 var gjennomsnittsspenningen 1,62 V i 73 s. Det gir 1,62 V / 10 Ω · 73 s = 11,8 C. I runde 2 og 3 kom det ut omtrent 19 C begge gangene.',
    'Ladningsutbyttet er 98 % i runde 1, 79 % i runde 2 og 39 % i runde 3. Kapasiteten til disse platene er altså omtrent 19 C, og alt som lades inn utover det, er bortkastet.',
    'Energien er summen av U · I · t. Runde 1 tok 24 J inn og ga 19 J ut, et energiutbytte på 80 %. I runde 2 er det 61 % og i runde 3 bare 25 %.',
    '12,0 C tilsvarer 12,0 C / (2 · 96 485 C/mol) = 0,062 mmol bly(IV)oksid, altså 15 mg. De 29 C som gikk tapt i runde 3, har spaltet 0,15 mmol vann, knapt 3 mg.',
  ],
  ligninger: [
    'Pb(s) + PbO₂(s) + 2H₂SO₄(aq) → 2PbSO₄(s) + 2H₂O(l)',
    'PbO₂(s) + 4H⁺(aq) + SO₄²⁻(aq) + 2e⁻ → PbSO₄(s) + 2H₂O(l)',
    'Pb(s) + SO₄²⁻(aq) → PbSO₄(s) + 2e⁻',
  ],
  sporsmal: [
    { q: 'Hvorfor synker tettheten til syra i et bilbatteri når det lades ut?', a: 'Svovelsyre brukes opp, og det dannes vann. På verkstedet kan man måle tettheten og se hvor mye strøm det er igjen.' },
    { q: 'Hvorfor blir utbyttet dårlig når cella lades lenge?', a: 'Når alt blysulfatet er omdannet, finnes det ikke mer å lade. Resten av strømmen spalter vann til hydrogen og oksygen.' },
    { q: 'Hvor blir det av energien du ikke får igjen?', a: 'Noe blir til varme i cella, fordi det trengs høyere spenning til å lade enn den gir tilbake. Resten ligger i knallgassen som bobler bort.' },
    { q: 'Hvilken plate er anode når cella leverer strøm?', a: 'Blyplata ved minus. Der oksideres bly til blysulfat. Under lading er det plussplata som er anode.' },
    { q: 'Hvorfor skal gamle bilbatterier leveres inn?', a: 'Bly og syre er skadelig for naturen, men nesten alt blyet kan smeltes om og brukes i nye batterier.' },
  ],
  feilkilder: [
    'Bare overflaten av platene deltar, så kapasiteten er liten. Den øker når cella lades og lades ut mange ganger.',
    'Cella slutter ikke brått å lade og begynne å gasse. Overgangen er gradvis, og den er lett å overse.',
    'Spenningen er ikke helt konstant under utladingen. Regner du med gjennomsnittet av målingene, blir feilen liten.',
  ],
  relatert: ['brenselcelle', 'daniell-celle', 'elektroplettering', 'galvanisk-celle-motor'],
};

// ================================================================ E28

/** Seriene: [OH⁻] etter blanding, tida mellom målingene og hvor lenge vi følger dem. */
const SERIER = [
  { n: 1, lut: 'lut1', oh: '0,010 M', hver: 60, slutt: 600 },
  { n: 2, lut: 'lut2', oh: '0,020 M', hver: 60, slutt: 360 },
  { n: 3, lut: 'lut3', oh: '0,040 M', hver: 30, slutt: 240 },
  { n: 4, lut: 'lut4', oh: '0,100 M', hver: 20, slutt: 120 },
] as const;
type Serie = typeof SERIER[number];
const KYVETTPLASS = (n: number): [number, number] => [0.44 + 0.045 * n, 0.13];
/** Mål opp luta, start klokka i det den treffer fargestoffet, rør og fyll kyvetten. */
const bland = ({ n, lut }: Serie): Action[] => [
  { a: 'kamera', mot: [lut, 'sylinder', `cv${n}`], vinkel: [2, 16] },
  { a: 'hell', fra: lut, til: 'sylinder', mL: 25 },
  sett('klokke', 'gar', false),
  { a: 'nullstill', id: 'klokke' },
  { a: 'kamera', mot: ['sylinder', `cv${n}`, 'klokke'], vinkel: [2, 16] },
  sett('klokke', 'gar', true),
  { a: 'hell', fra: 'sylinder', til: `cv${n}` },
  { a: 'rør', id: `cv${n}`, s: 3 },
  { a: 'hell', fra: `cv${n}`, til: `kyv${n}`, mL: 3 },
  { a: 'løsne', id: n === 1 ? 'blind' : `kyv${n - 1}`, til: KYVETTPLASS(n - 1) },
  { a: 'plasser', id: `kyv${n}`, i: 'foto' },
];
/** Les av absorbansen til faste tider på stoppeklokka. Den første målingen kommer straks kyvetten står i. */
const folg = ({ n, oh, hver, slutt }: Serie): Action[] => [
  n < 3 ? { a: 'kamera', mot: ['foto', 'klokke'], avstand: 0.75, vinkel: [-4, 24] } : { a: 'kamera', mot: [`cv${n}`, 'klokke', 'foto'], vinkel: [-4, 24] },
  ...[30, ...Array.from({ length: Math.floor(slutt / hver) }, (_, i) => (i + 1) * hver).filter((t) => t > 30)].flatMap((t): Action[] => [
    { a: 'vent', til: viser('klokke', t, 1e6), maks: 120, fart: Math.max(1, hver / 3) },
    les('foto', `A(590), ${oh} OH⁻, ${t} s`),
  ]),
];
/** Absorbansen ved slutten av serien når k ligger mellom 0,10 og 0,14 L/(mol·s), slik det er målt ved 20 °C. */
const restA = (oh: number, t: number): [number, number] => [0.93 * Math.exp(-0.14 * oh * t), 1.02 * Math.exp(-0.1 * oh * t)];

const FARTSLOV: Forsok = {
  id: 'fartslov-krystallfiolett',
  tittel: 'Fartsloven for avfarging av krystallfiolett',
  niva: 'kjemi2', tema: 'Reaksjonsfart og katalyse',
  ingress: 'En dyp fiolett løsning blekner mens du ser på. Mål hvor fort, og la tallene avsløre fartsloven.',
  minutter: 90, vanskelighet: 3,
  hensikt: 'Finne reaksjonsorden og fartskonstant for reaksjonen mellom krystallfiolett og hydroksid ved å måle absorbans mot tid.',
  bakgrunn: [
    'Krystallfiolett, CV⁺, er et av de sterkeste fargestoffene vi har. Elektronene er delokalisert over tre benzenringer, og derfor tar ionet opp synlig lys. Når et hydroksidion binder seg til karbonatomet i midten, brytes forbindelsen mellom ringene, og stoffet blir fargeløst.',
    'Reaksjonen er så langsom at vi rekker å måle på den. Fartsloven har formen v = k · [CV⁺]ˣ · [OH⁻]ʸ. Eksponentene x og y kan ikke leses ut av reaksjonslikningen. De må måles.',
    'Trikset er å måle én ting om gangen. Vi bruker minst 1000 ganger så mye hydroksid som krystallfiolett. Da brukes nesten ikke noe av luta opp, og [OH⁻] er konstant. Det som er igjen, er v = k′ · [CV⁺]ˣ, der k′ = k · [OH⁻]ʸ.',
    'Absorbansen er proporsjonal med konsentrasjonen (Lambert-Beers lov), så vi kan bruke A i stedet for [CV⁺]. Er x = 0, gir A mot tida en rett linje. Er x = 1, gir ln A en rett linje med stigningstall −k′. Er x = 2, gir 1/A en rett linje. Du tegner alle tre, og ser hvilken som er rett.',
    'Så gjentar vi med mer lut. Blir k′ dobbelt så stor når [OH⁻] dobles, er y = 1.',
  ],
  utstyr: [
    { type: 'spektrofotometer', navn: 'Spektrofotometer' },
    { type: 'kyvette', navn: 'Kyvette, 1 cm lysvei', antall: 5 },
    { type: 'begerglass', navn: 'Begerglass, 100 mL', antall: 4 },
    { type: 'pipette', navn: 'Helpipette, 25 mL' },
    { type: 'malesylinder', navn: 'Målesylinder, 25 mL' },
    { type: 'glasstav', navn: 'Glasstav' },
    { type: 'stoppeklokke', navn: 'Stoppeklokke' },
    { type: 'temperatursensor', navn: 'Temperatursensor' },
    { type: 'reagensflaske', navn: 'Reagensflaske med løsning', antall: 5 },
    { type: 'sproyteflaske', navn: 'Sprøyteflaske med destillert vann' },
  ],
  dessuten: ['Pipettefyller'],
  kjemikalier: [
    { hva: { sub: 'krystallfiolett', M: 2e-5, mL: 100 }, navn: 'Krystallfiolett, 2,0 · 10⁻⁵ mol/L (8,2 mg per liter)', mengde: '4 · 25,00 mL' },
    { hva: { sub: 'NaOH', M: 0.02, mL: 25 }, navn: 'Natriumhydroksidløsning, NaOH, 0,020 mol/L', mengde: '25 mL' },
    { hva: { sub: 'NaOH', M: 0.04, mL: 25 }, navn: 'Natriumhydroksidløsning, NaOH, 0,040 mol/L', mengde: '25 mL' },
    { hva: { sub: 'NaOH', M: 0.08, mL: 25 }, navn: 'Natriumhydroksidløsning, NaOH, 0,080 mol/L', mengde: '25 mL' },
    { hva: { sub: 'NaOH', M: 0.2, mL: 25 }, navn: 'Natriumhydroksidløsning, NaOH, 0,20 mol/L', mengde: '25 mL' },
    { hva: { sub: 'H2O', mL: 3 }, navn: 'Destillert vann', mengde: '3 mL til blindprøven' },
  ],
  hms: {
    tekst: [
      'Bruk vernebriller og hansker. Krystallfiolett farger hud, klær og benk. Det er skadelig for øynene og er mistenkt for å kunne gi kreft.',
      'Natriumhydroksid på 0,20 mol/L irriterer hud og øyne. Skyll straks med mye vann ved søl.',
    ],
    vernebriller: true, hansker: true,
    avfall: 'Samle alle løsningene som organisk avfall, også de som er blitt fargeløse. Fargestoffet er ikke borte, det har bare mistet fargen.',
  },
  oppsett: [
    { a: 'ta-fram', type: 'reagensflaske', id: 'cv', storrelse: '250', at: [-0.42, -0.16], etikett: 'Krystallfiolett 2,0·10⁻⁵ M', innhold: [{ sub: 'krystallfiolett', M: 2e-5, mL: 160 }] },
    ...([['lut1', 0.02, '0,020'], ['lut2', 0.04, '0,040'], ['lut3', 0.08, '0,080'], ['lut4', 0.2, '0,20']] as const).map(([id, M, navn], i): Action => ({ a: 'ta-fram', type: 'reagensflaske', id, storrelse: '100', at: [-0.31 + 0.08 * i, -0.16], etikett: `NaOH ${navn} M`, innhold: [{ sub: 'NaOH', M, mL: 80 }] })),
    { a: 'ta-fram', type: 'sproyteflaske', id: 'vann', at: [-0.56, -0.05] },
    { a: 'ta-fram', type: 'malesylinder', id: 'sylinder', storrelse: '25', at: [-0.31, 0.02] },
    ...SERIER.map(({ n, oh }): Action => ({ a: 'ta-fram', type: 'begerglass', id: `cv${n}`, storrelse: '100', at: [-0.27 + 0.1 * n, 0.03], etikett: oh })),
    { a: 'ta-fram', type: 'pipette', id: 'pipette', storrelse: '25', at: [-0.2, 0.28] },
    { a: 'ta-fram', type: 'glasstav', id: 'glasstav', at: [-0.3, 0.2] },
    { a: 'ta-fram', type: 'temperatursensor', id: 'termometer', at: [0.0, 0.19] },
    { a: 'ta-fram', type: 'stoppeklokke', id: 'klokke', at: [0.33, 0.1] },
    { a: 'ta-fram', type: 'spektrofotometer', id: 'foto', at: [0.54, -0.08] },
    { a: 'ta-fram', type: 'kyvette', id: 'blind', at: KYVETTPLASS(0), etikett: 'Blind' },
    ...SERIER.map(({ n }): Action => ({ a: 'ta-fram', type: 'kyvette', id: `kyv${n}`, at: KYVETTPLASS(n), etikett: `${n}` })),
    { a: 'kamera', mot: ['vann', 'cv2', 'foto'], vinkel: [2, 18] },
  ],
  steg: [
    {
      tekst: 'Still bølgelengden på 590 nm. Fyll blindkyvetta med destillert vann, sett den i spektrofotometeret og nullstill.',
      tips: 'Ved 590 nm tar krystallfiolett opp mest lys. Der gir en liten endring i konsentrasjonen størst utslag.',
      handlinger: [
        { a: 'kamera', mot: ['foto', 'blind'], avstand: 0.7, vinkel: [0, 24] },
        sett('foto', 'nm', 590),
        { a: 'hell', fra: 'vann', til: 'blind', mL: 3 },
        { a: 'plasser', id: 'blind', i: 'foto' },
        { a: 'vent', s: 2, fart: 1 },
        { a: 'nullstill', id: 'foto' },
        { a: 'vent', s: 1, fart: 1 },
        les('foto', 'Absorbans, blindprøve'),
      ],
      observer: 'Skjermen viser 0,000.',
      ferdig: og({ t: 'plassert', obj: 'blind', i: 'foto' }, felt('foto', 'nm', 588, 592), viser('foto', -0.003, 0.003)),
      forvent: [{ hva: 'Absorbansen er null med vann', c: viser('foto', -0.003, 0.003) }],
    },
    {
      tekst: 'Pipettér 25,00 mL krystallfiolettløsning i hvert av de fire begerglassene. Mål temperaturen.',
      handlinger: [
        { a: 'kamera', mot: ['cv', 'cv1', 'cv4'], vinkel: [0, 16] },
        ...SERIER.map(({ n }): Action => ({ a: 'pipetter', fra: 'cv', til: `cv${n}`, mL: 25 })),
        { a: 'plasser', id: 'termometer', i: 'cv1' },
        { a: 'vent', s: 10 },
        les('termometer', 'Temperatur'),
        { a: 'løsne', id: 'termometer', til: [0.0, 0.19] },
      ],
      observer: 'Løsningen er dypt blåfiolett, enda det bare er 8 mg fargestoff i en hel liter.',
      ferdig: og(...SERIER.map(({ n }) => mer(`cv${n}`, 24))),
      forvent: [
        { hva: 'Løsningen er sterkt blåfiolett', c: farge('cv1', [245, 295], 0.4) },
        { hva: 'Det er 0,50 µmol krystallfiolett i hvert glass', c: og(mol('cv1', 'aq:krystallfiolett+', 4.9e-7, 5.1e-7), mol('cv4', 'aq:krystallfiolett+', 4.9e-7, 5.1e-7)) },
        { hva: 'Løsningen holder romtemperatur', c: temp('cv1', 18.5, 21.5) },
      ],
    },
    {
      tekst: 'Serie 1: Mål opp 25 mL natriumhydroksid, 0,020 mol/L. Hell den i det første glasset, og start klokka i samme øyeblikk. Rør, fyll en kyvette, og sett den i spektrofotometeret.',
      tips: 'Når to like store volumer blandes, halveres begge konsentrasjonene. Hydroksidkonsentrasjonen er nå 0,010 mol/L.',
      handlinger: [...bland(SERIER[0]), { a: 'kamera', mot: 'cv1', avstand: 0.28, vinkel: [6, 18] }, { a: 'vent', s: 2.5, fart: 1 },
        { a: 'kamera', mot: ['foto', 'klokke'], avstand: 0.75, vinkel: [-4, 24] }, { a: 'vent', s: 3, fart: 1 }],
      observer: 'Løsningen er fortsatt fiolett. Reaksjonen er i gang, men du ser den ikke ennå.',
      ferdig: og({ t: 'plassert', obj: 'kyv1', i: 'foto' }, mer('kyv1', 1.5), felt('klokke', 'tid', 1)),
      forvent: [
        { hva: 'Absorbansen ved start er 0,85–1,05', c: viser('foto', 0.85, 1.05) },
        { hva: 'Hydroksidkonsentrasjonen er omtrent 0,010 mol/L', c: pH('kyv1', 11.95, 12.25) },
      ],
    },
    {
      tekst: 'Les av absorbansen etter 30 sekunder og så hvert minutt i ti minutter.',
      tips: 'La kyvetten stå i hele tida. Lampa i apparatet varmer den ikke nevneverdig.',
      handlinger: folg(SERIER[0]),
      observer: 'Absorbansen synker hele tida, raskest i starten. Etter ti minutter er omtrent halvparten av fargen borte.',
      ferdig: og({ t: 'plassert', obj: 'kyv1', i: 'foto' }, viser('klokke', 590, 1e6)),
      forvent: [{ hva: 'Absorbansen etter 600 s svarer til k = 0,10–0,14 L/(mol·s)', c: viser('foto', ...restA(0.01, 600)) }],
    },
    {
      tekst: 'Serie 2: Gjør det samme med natriumhydroksid på 0,040 mol/L. Les av hvert minutt i seks minutter.',
      tips: 'Nullstill klokka først. Skyll målesylinderen med den nye luta hvis du er i tvil om den er ren.',
      handlinger: [...bland(SERIER[1]), ...folg(SERIER[1])],
      observer: 'Med dobbelt så mye hydroksid tar det bare halvparten så lang tid å halvere absorbansen, omtrent fem minutter.',
      ferdig: og({ t: 'plassert', obj: 'kyv2', i: 'foto' }, viser('klokke', 350, 1e6)),
      forvent: [{ hva: 'Absorbansen etter 360 s svarer til k = 0,10–0,14 L/(mol·s)', c: viser('foto', ...restA(0.02, 360)) }],
    },
    {
      tekst: 'Serie 3: Bruk natriumhydroksid på 0,080 mol/L. Les av hvert 30. sekund i fire minutter.',
      handlinger: [...bland(SERIER[2]), ...folg(SERIER[2])],
      observer: 'Nå ser du at fargen i glasset blekner fra minutt til minutt.',
      ferdig: og({ t: 'plassert', obj: 'kyv3', i: 'foto' }, viser('klokke', 235, 1e6)),
      forvent: [{ hva: 'Absorbansen etter 240 s svarer til k = 0,10–0,14 L/(mol·s)', c: viser('foto', ...restA(0.04, 240)) }],
    },
    {
      tekst: 'Serie 4: Bruk natriumhydroksid på 0,20 mol/L. Les av etter 30 sekunder og så hvert 20. sekund i to minutter. La glassene stå til det har gått seks minutter, og sammenlikn dem.',
      tips: 'Her haster det. Ha kyvetten klar, og la én lese tida og en annen absorbansen.',
      handlinger: [...bland(SERIER[3]), ...folg(SERIER[3]), { a: 'kamera', mot: ['cv1', 'cv4'], avstand: 0.6, vinkel: [2, 16] },
        { a: 'vent', til: viser('klokke', 360, 1e6), maks: 300, fart: 20 }, les('foto', 'A(590), 0,100 OH⁻, 360 s'), { a: 'vent', s: 4, fart: 1 }],
      observer: 'Etter to minutter er to tredeler av fargen borte, og etter seks minutter er glass 4 nesten fargeløst. De tre andre har stått mye lenger, men har mer farge igjen.',
      ferdig: og({ t: 'plassert', obj: 'kyv4', i: 'foto' }, viser('klokke', 350, 1e6)),
      forvent: [
        { hva: 'Absorbansen etter 360 s svarer til k = 0,09–0,14 L/(mol·s)', c: { t: 'maler', obj: 'foto', min: restA(0.1, 400)[0], max: 1.02 * Math.exp(-0.09 * 0.1 * 360) } },
        { hva: 'Glass 4 er nesten fargeløst, og glass 1 er fortsatt tydelig farget', c: og(farge('cv1', [215, 295], 0.35), { t: 'farge', obj: 'cv4', metningMax: 0.14, lyshetMin: 0.85 }) },
      ],
    },
  ],
  graf: { x: 'tid', kilde: 'klokke', y: ['foto'], xNavn: 'Tid (s)', yNavn: 'Absorbans ved 590 nm' },
  resultat: [
    'Tegn A, ln A og 1/A mot tida for serie 1. Bare ln A gir en rett linje. Reaksjonen er altså av første orden i krystallfiolett: x = 1. Fra 30 til 600 sekunder falt A fra 0,944 til 0,492. Stigningstallet gir k′ = ln(0,944/0,492)/570 s = 1,14 · 10⁻³ s⁻¹. Halveringstida er ln 2/k′ = 606 s, omtrent ti minutter.',
    'De tre andre seriene gir k′ = 2,20 · 10⁻³, 4,2 · 10⁻³ og 9,8 · 10⁻³ s⁻¹ når [OH⁻] er 0,020, 0,040 og 0,100 mol/L. Hver gang hydroksidkonsentrasjonen dobles, dobles farten nesten nøyaktig.',
    'I en graf av log k′ mot log [OH⁻] er stigningstallet 0,94. Ordenen er et helt tall her, så y = 1. Fartsloven er v = k · [CV⁺] · [OH⁻].',
    'Fartskonstanten er k = k′/[OH⁻] = 1,14 · 10⁻³ s⁻¹ / 0,010 mol/L = 0,11 L/(mol·s) ved 20 °C. Publiserte målinger gir 0,118 ved 21 °C.',
  ],
  ligninger: ['C₂₅H₃₀N₃⁺(aq) + OH⁻(aq) → C₂₅H₃₁N₃O(aq)'],
  sporsmal: [
    { q: 'Hvorfor kan vi regne [OH⁻] som konstant?', a: 'I den svakeste blandingen er [OH⁻] 0,010 mol/L og [CV⁺] 0,000010 mol/L. Selv når alt fargestoffet har reagert, er bare 0,1 % av hydroksidet brukt opp.' },
    { q: 'Hvordan ser du på målingene at reaksjonen er av første orden i krystallfiolett?', a: 'Absorbansen faller med like stor brøkdel i like lange tidsrom. I serie 4 går den fra 0,684 ved 40 s til 0,462 ved 80 s og 0,308 ved 120 s. Hvert 40. sekund er to tredeler igjen, uansett hvor mye det var. Derfor er halveringstida også konstant: t½ = ln 2/k′.' },
    { q: 'Hvorfor blir k litt mindre i den sterkeste luta?', a: 'Reaksjonen går mellom to ioner med motsatt ladning. Når det er mange ioner i løsningen, skjermer de tiltrekningen mellom CV⁺ og OH⁻, og de treffer hverandre sjeldnere.' },
    { q: 'Aktiveringsenergien er 61 kJ/mol. Hva skjer med farten når temperaturen stiger fra 20 til 30 °C?', a: 'Den øker med en faktor e^(61000/8,314 · (1/293 − 1/303)) = 2,3. Derfor må alle seriene måles ved samme temperatur.' },
    { q: 'Kan fartsloven forutsies fra reaksjonslikningen?', a: 'Nei. Likningen forteller bare hva som reagerer og hvor mye. Ordenen følger av mekanismen og må måles. Her passer det at trinnet der OH⁻ møter CV⁺, bestemmer farten.' },
  ],
  feilkilder: [
    'Fargestoffet setter seg på glass og plast, og da blir absorbansen for lav.',
    'Klokka startes ikke nøyaktig når løsningene møtes. Det flytter hele kurven, men endrer ikke stigningstallet til ln A.',
    'En grads forskjell i temperatur mellom seriene endrer farten med omtrent 9 %.',
    'Lut tar opp CO₂ fra lufta og blir svakere. Bruk nylaget løsning.',
  ],
  relatert: ['reaksjonsfart-tiosulfat', 'kc-jerntiocyanat', 'indikator-pka', 'kolorimetri-kobber'],
};

// ================================================================ E29

/** De ni bufferne: mL Na₂HPO₄ av totalt 25,0 mL. Resten er KH₂PO₄. */
const BUFRE = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => ({ n, base: 2.5 * n, syre: 25 - 2.5 * n, glass: `g${n}` }));
/** Hele fargerekka fra venstre: saltsyra, de ni bufferne og luta. */
const REKKA = ['sur', ...BUFRE.map((b) => b.glass), 'basisk'];
const REKKEPLASS = (i: number): [number, number] => [-0.62 + 0.072 * i, 0.03];
const INDPLASS = (i: number): [number, number] => [0.36 + 0.035 * i, 0.13];
const kyvette = (glass: ObjId) => `k-${glass}`;
/** Bytt kyvetten i spektrofotometeret, og la tallet falle til ro. */
const byttKyvette = (inn: ObjId, ut?: ObjId): Action[] => [
  ...(ut ? [{ a: 'løsne', id: ut, til: INDPLASS(ut === 'blind' ? 0 : REKKA.indexOf(ut.slice(2)) + 1) } as Action] : []),
  { a: 'plasser', id: inn, i: 'foto' },
  { a: 'vent', s: 2, fart: 1 },
];

const INDIKATOR: Forsok = {
  id: 'indikator-pka',
  tittel: 'pKa for bromtymolblått',
  niva: 'kjemi2', tema: 'Syrer og baser',
  ingress: 'Elleve glass fra gult via grønt til blått. Bruk lys til å finne ut hvor sterk syre fargestoffet er.',
  minutter: 75, vanskelighet: 3,
  hensikt: 'Bestemme pKa for indikatoren bromtymolblått ved å måle absorbansen i bufferløsninger med ulik pH.',
  bakgrunn: [
    'En indikator er en svak syre der syreformen HIn og baseformen In⁻ har ulik farge. For bromtymolblått er syreformen gul og baseformen blå. Er det like mye av begge, ser løsningen grønn ut.',
    'Likevekten HIn ⇌ H⁺ + In⁻ følger bufferlikningen, akkurat som en buffer: pH = pKa + log([In⁻]/[HIn]). Kan vi måle pH og forholdet mellom de to formene, kan vi regne ut pKa.',
    'pH-en bestemmer vi med en fosfatbuffer. Den er omtrent 1600 ganger så konsentrert som indikatoren, så indikatoren må rette seg etter bufferen og ikke omvendt.',
    'Forholdet måler vi med lys. Ved 617 nm tar den blå formen opp mye lys, og den gule nesten ingenting. I saltsyre er alt HIn, og absorbansen er A_syre. I natronlut er alt In⁻, og absorbansen er A_base. En blanding ligger mellom, og forholdet er [In⁻]/[HIn] = (A − A_syre)/(A_base − A). Alle prøvene må ha nøyaktig like mye indikator.',
  ],
  utstyr: [
    { type: 'begerglass', navn: 'Begerglass, 100 mL, til prøvene', antall: 11 },
    { type: 'begerglass', navn: 'Begerglass, 50 mL, med kalibreringsbuffer' },
    { type: 'begerglass', navn: 'Begerglass, 250 mL, til skyllevann' },
    { type: 'pipette', navn: 'Målepipetter: to på 25 mL og én på 1 mL til indikatoren', antall: 3 },
    { type: 'glasstav', navn: 'Glasstav' },
    { type: 'phmeter', navn: 'pH-meter' },
    { type: 'phelektrode', navn: 'pH-elektrode' },
    { type: 'spektrofotometer', navn: 'Spektrofotometer' },
    { type: 'kyvette', navn: 'Kyvette, 1 cm lysvei', antall: 12 },
    { type: 'reagensflaske', navn: 'Reagensflaske med løsning', antall: 5 },
    { type: 'sproyteflaske', navn: 'Sprøyteflaske med destillert vann' },
  ],
  dessuten: ['Pipettefyller'],
  kjemikalier: [
    { hva: { sub: 'Na2HPO4_2H2O', M: 0.05, mL: 112.5 }, navn: 'Dinatriumhydrogenfosfat, Na₂HPO₄, 0,0500 mol/L', mengde: '112,5 mL (8,90 g Na₂HPO₄·2H₂O per liter)' },
    { hva: { sub: 'KH2PO4', M: 0.05, mL: 112.5 }, navn: 'Kaliumdihydrogenfosfat, KH₂PO₄, 0,0500 mol/L', mengde: '112,5 mL (6,80 g per liter)' },
    { hva: { sub: 'HCl', M: 0.01, mL: 25 }, navn: 'Saltsyre, HCl, 0,010 mol/L', mengde: '25 mL' },
    { hva: { sub: 'NaOH', M: 0.01, mL: 25 }, navn: 'Natriumhydroksidløsning, NaOH, 0,010 mol/L', mengde: '25 mL' },
    { hva: { sub: 'bromtymolblatt', mL: 5.5 }, navn: 'Bromtymolblått, 0,1 % løsning', mengde: '0,50 mL i hvert glass' },
    { hva: { sub: 'buffer-7', mL: 25 }, navn: 'Bufferløsning, pH 7,00', mengde: '25 mL til kalibrering' },
    { hva: { sub: 'H2O', mL: 3 }, navn: 'Destillert vann', mengde: '3 mL til blindprøven, og til å skylle med' },
  ],
  hms: {
    tekst: [
      'Bruk vernebriller. Løsningene er tynne og lite farlige, men saltsyre og natriumhydroksid svir i øynene.',
      'Indikatorløsningen inneholder litt etanol. Hold den unna flammer.',
    ],
    vernebriller: true,
    avfall: 'Alt kan helles i vasken med mye vann.',
  },
  oppsett: [
    { a: 'ta-fram', type: 'reagensflaske', id: 'baseflaske', storrelse: '250', at: [-0.66, -0.16], etikett: 'Na₂HPO₄ 0,0500 M', innhold: [{ sub: 'Na2HPO4_2H2O', M: 0.05, mL: 200 }] },
    { a: 'ta-fram', type: 'reagensflaske', id: 'syreflaske', storrelse: '250', at: [-0.56, -0.16], etikett: 'KH₂PO₄ 0,0500 M', innhold: [{ sub: 'KH2PO4', M: 0.05, mL: 200 }] },
    { a: 'ta-fram', type: 'reagensflaske', id: 'hclflaske', storrelse: '100', at: [-0.46, -0.16], etikett: 'HCl 0,010 M', innhold: [{ sub: 'HCl', M: 0.01, mL: 80 }] },
    { a: 'ta-fram', type: 'reagensflaske', id: 'lutflaske', storrelse: '100', at: [-0.38, -0.16], etikett: 'NaOH 0,010 M', innhold: [{ sub: 'NaOH', M: 0.01, mL: 80 }] },
    { a: 'ta-fram', type: 'reagensflaske', id: 'btb', storrelse: '100', at: [-0.3, -0.16], etikett: 'Bromtymolblått', innhold: [{ sub: 'bromtymolblatt', mL: 50 }] },
    ...REKKA.map((id, i): Action => ({ a: 'ta-fram', type: 'begerglass', id, storrelse: '100', at: REKKEPLASS(i), etikett: id === 'sur' ? 'HCl' : id === 'basisk' ? 'NaOH' : id.slice(1) })),
    { a: 'ta-fram', type: 'pipette', id: 'pipette1', storrelse: '25', at: [-0.35, 0.22] },
    { a: 'ta-fram', type: 'pipette', id: 'pipette2', storrelse: '25', at: [-0.35, 0.28] },
    { a: 'ta-fram', type: 'pipette', id: 'pipette3', storrelse: '1', at: [0.2, 0.28] },
    { a: 'ta-fram', type: 'glasstav', id: 'glasstav', at: [-0.35, 0.15] },
    { a: 'ta-fram', type: 'phmeter', id: 'phmeter', at: [0.1, -0.13] },
    { a: 'ta-fram', type: 'begerglass', id: 'buffer7', storrelse: '50', at: [0.19, 0.03], etikett: 'pH 7,00', innhold: [{ sub: 'buffer-7', mL: 30 }] },
    { a: 'ta-fram', type: 'begerglass', id: 'avfall', storrelse: '250', at: [0.3, 0.02], etikett: 'Skyllevann' },
    { a: 'ta-fram', type: 'phelektrode', id: 'elektrode', at: [0.15, 0.2], state: { avvik: 0.08 } },
    { a: 'koble', fra: 'elektrode', til: 'phmeter', med: 'ledning' },
    { a: 'ta-fram', type: 'spektrofotometer', id: 'foto', at: [0.52, -0.09] },
    { a: 'ta-fram', type: 'kyvette', id: 'blind', at: INDPLASS(0), etikett: 'Blind' },
    ...REKKA.map((id, i): Action => ({ a: 'ta-fram', type: 'kyvette', id: kyvette(id), at: INDPLASS(i + 1), etikett: id === 'sur' ? 'HCl' : id === 'basisk' ? 'NaOH' : id.slice(1) })),
    { a: 'ta-fram', type: 'sproyteflaske', id: 'vann', at: [0.295, -0.12] },
    { a: 'kamera', mot: ['baseflaske', 'g5', 'foto'], vinkel: [2, 20] },
  ],
  steg: [
    {
      tekst: 'Lag ni buffere. Begynn med basen: Pipettér 2,5 mL Na₂HPO₄ i glass 1, 5,0 mL i glass 2, 7,5 mL i glass 3 og så videre, 2,5 mL mer for hvert glass. Glass 9 skal ha 22,5 mL.',
      tips: 'Skriv nummer på glassene før du begynner. Det er lett å gå i surr når alt er fargeløst.',
      handlinger: [
        { a: 'kamera', mot: ['baseflaske', 'g1', 'g9'], vinkel: [0, 18] },
        ...BUFRE.map((b): Action => ({ a: 'pipetter', fra: 'baseflaske', til: b.glass, mL: b.base })),
      ],
      observer: 'Væskehøyden stiger som ei trapp fra glass 1 til glass 9.',
      ferdig: og(mer('g1', 2), mer('g5', 12), mer('g9', 22)),
      forvent: [
        { hva: 'Glass 1 har fått 2,5 mL', c: mL('g1', 2.4, 2.6) },
        { hva: 'Glass 9 har fått 22,5 mL', c: mL('g9', 22.3, 22.7) },
      ],
    },
    {
      tekst: 'Fyll opp til 25,0 mL med KH₂PO₄ fra den andre pipetta: 22,5 mL i glass 1, 20,0 mL i glass 2 og så videre ned til 2,5 mL i glass 9.',
      tips: 'Nå har alle glassene like mye fosfat. Bare forholdet mellom syra og basen er forskjellig.',
      handlinger: [
        { a: 'kamera', mot: ['syreflaske', 'g1', 'g9'], vinkel: [0, 18] },
        ...BUFRE.map((b): Action => ({ a: 'pipetter', fra: 'syreflaske', til: b.glass, mL: b.syre })),
      ],
      observer: 'Alle glassene er like fulle.',
      ferdig: og(...BUFRE.map((b) => mer(b.glass, 24))),
      forvent: [
        { hva: 'Alle glassene har 25,0 mL', c: og(...BUFRE.map((b) => mL(b.glass, 24.8, 25.2))) },
        { hva: 'Glass 5 har like mye av syra og basen, og pH er 6,8–6,95', c: pH('g5', 6.8, 6.95) },
      ],
    },
    {
      tekst: 'Pipettér 25,0 mL saltsyre, 0,010 mol/L, i glasset lengst til venstre, og 25,0 mL natriumhydroksid, 0,010 mol/L, i det lengst til høyre. Tilsett 0,50 mL bromtymolblått i alle de elleve glassene med pipetta på 1 mL, og rør.',
      tips: 'Skyll pipetta mellom syra og luten. Ta indikatoren med pipetta på 1 mL: Bommer du med 0,1 mL, er det en feil på 20 %, og da blir forholdet du regner ut feil.',
      handlinger: [
        { a: 'kamera', mot: ['hclflaske', 'sur', 'basisk'], vinkel: [0, 18] },
        { a: 'pipetter', fra: 'hclflaske', til: 'sur', mL: 25 },
        { a: 'pipetter', fra: 'lutflaske', til: 'basisk', mL: 25 },
        { a: 'kamera', mot: ['sur', 'basisk'], avstand: 0.95, vinkel: [0, 16] },
        ...REKKA.flatMap((id): Action[] => [{ a: 'pipetter', fra: 'btb', til: id, mL: 0.5 }, { a: 'rør', id, s: 2 }]),
        { a: 'vent', s: 5, fart: 1 },
      ],
      observer: 'En fargerekke vokser fram: gult i saltsyra og glass 1, gulgrønt i glass 2, grønt i glass 3–6 og blått i glass 7–9 og i luten.',
      ferdig: og(...REKKA.map((id) => mer(id, 25.3))),
      forvent: [
        { hva: 'Saltsyreglasset er gult', c: farge('sur', [40, 68], 0.4) },
        { hva: 'Glass 1 er gult til gulgrønt', c: farge('g1', [50, 85], 0.3) },
        { hva: 'Glass 6 er grønt', c: farge('g6', [80, 190], 0.15) },
        { hva: 'Glass 9 er blått', c: farge('g9', [185, 225], 0.3) },
        { hva: 'Natronlutglasset er blått', c: farge('basisk', [190, 225], 0.4) },
      ],
    },
    {
      tekst: 'Kalibrer pH-meteret i bufferen med pH 7,00. Mål så pH i glass 1–9. Skyll elektroden med destillert vann mellom hvert glass.',
      tips: 'Alle prøvene ligger nær pH 7, så det er der meteret må vise riktig. Vent til tallet står stille.',
      handlinger: [
        { a: 'kamera', mot: ['phmeter', 'buffer7'], avstand: 0.55, vinkel: [2, 22] },
        { a: 'plasser', id: 'elektrode', i: 'buffer7' },
        { a: 'vent', s: 12, fart: 3 },
        les('phmeter', 'pH 7-buffer før kalibrering'),
        { a: 'nullstill', id: 'phmeter' },
        { a: 'vent', s: 3, fart: 1 },
        { a: 'kamera', mot: ['g1', 'phmeter'], vinkel: [0, 18] },
        ...BUFRE.flatMap((b): Action[] => [
          { a: 'skyll', id: 'elektrode', over: 'avfall', s: 2 }, { a: 'plasser', id: 'elektrode', i: b.glass },
          { a: 'vent', s: 15, fart: 4 },
          les('phmeter', `pH, glass ${b.n}`),
        ]),
      ],
      observer: 'pH stiger fra omtrent 6,0 i glass 1 til 7,8 i glass 9. Hoppene er størst i endene av rekka, der bufferen er svakest.',
      ferdig: og({ t: 'plassert', obj: 'elektrode', i: 'g9' }, viser('phmeter', 7.4, 8.1)),
      forvent: [
        { hva: 'Glass 9 har pH 7,8 ± 0,1', c: viser('phmeter', 7.7, 7.9) },
        { hva: 'Glass 1 har pH 6,0 ± 0,1', c: pH('g1', 5.9, 6.1) },
      ],
    },
    {
      tekst: 'Fyll en kyvette med omtrent 3 mL fra hvert glass, og én med destillert vann. Sett kyvettene i samme rekkefølge som glassene.',
      handlinger: [
        { a: 'kamera', mot: ['sur', 'basisk', 'k-basisk'], vinkel: [0, 20] },
        { a: 'hell', fra: 'vann', til: 'blind', mL: 3 },
        ...REKKA.map((id): Action => ({ a: 'hell', fra: id, til: kyvette(id), mL: 3 })),
        { a: 'kamera', mot: ['blind', 'k-basisk'], avstand: 0.5, vinkel: [0, 14] },
        { a: 'vent', s: 3, fart: 1 },
      ],
      observer: 'Fargene er svakere i kyvettene, men rekka er den samme.',
      ferdig: og(mer('blind', 1.5), ...REKKA.map((id) => mer(kyvette(id), 1.5))),
      forvent: [{ hva: 'Kyvettene er tre firedeler fulle', c: og(...REKKA.map((id) => mL(kyvette(id), 2.8, 3.1))) }],
    },
    {
      tekst: 'Still bølgelengden på 617 nm, og nullstill med vann. Ta opp spekteret og les av absorbansen for saltsyreprøven og natronlutprøven.',
      tips: 'Den gule formen har toppen ved 433 nm og den blå ved 617 nm. Ved 617 nm er den gule formen nesten usynlig for apparatet.',
      handlinger: [
        { a: 'kamera', mot: ['foto', 'blind', 'k-basisk'], avstand: 0.75, vinkel: [0, 24] },
        sett('foto', 'nm', 617),
        ...byttKyvette('blind'),
        { a: 'nullstill', id: 'foto' },
        ...byttKyvette('k-sur', 'blind'),
        les('foto', 'spektrum'), les('foto', 'A(617), HCl'),
        ...byttKyvette('k-basisk', 'k-sur'),
        les('foto', 'spektrum'), les('foto', 'A(617), NaOH'),
      ],
      observer: 'Journalen viser hvor toppen ligger for hver prøve: 433 nm for den gule løsningen i syre, og 617 nm for den blå i lut. Selve kurven tegnes ikke her.',
      ferdig: og({ t: 'plassert', obj: 'k-basisk', i: 'foto' }, felt('foto', 'nm', 615, 619), viser('foto', 1, 1.7)),
      forvent: [{ hva: 'A(617) i natronlut er 1,2–1,45', c: viser('foto', 1.2, 1.45) }],
    },
    {
      tekst: 'Mål absorbansen ved 617 nm i de ni bufferne.',
      tips: 'Mål den gule først og den blå sist. Da betyr det minst om det henger igjen en dråpe.',
      handlinger: [
        ...BUFRE.flatMap((b): Action[] => [
          ...byttKyvette(kyvette(b.glass), b.n === 1 ? 'k-basisk' : kyvette(`g${b.n - 1}`)),
          les('foto', `A(617), glass ${b.n}`),
        ]),
        { a: 'kamera', mot: ['sur', 'basisk'], avstand: 0.95, vinkel: [0, 16] },
      ],
      observer: 'Absorbansen stiger for hvert glass, fra omtrent 0,1 til 1,2.',
      ferdig: og({ t: 'plassert', obj: 'k-g9', i: 'foto' }, viser('foto', 0.9, 1.35)),
      forvent: [{ hva: 'Glass 9 har absorbansen 1,1–1,25', c: viser('foto', 1.1, 1.25) }],
    },
  ],
  resultat: [
    'Glass 5 som eksempel: A = 0,556. Med A_syre = 0,002 og A_base = 1,296 blir forholdet [In⁻]/[HIn] = (0,556 − 0,002)/(1,296 − 0,556) = 0,749. pH var 6,89, så pKa = 6,89 − log 0,749 = 7,02.',
    'De ni bufferne gir pKa 7,07, 7,04, 7,03, 7,02, 7,02, 7,00, 7,00, 7,00 og 6,98. Gjennomsnittet er 7,02. Tabellverdien er 7,1.',
    'Tegn log([In⁻]/[HIn]) mot pH. Punktene ligger på en rett linje med stigningstall 1,05, og den krysser null ved pH 7,0. Bufferlikningen sier at stigningstallet skal være 1.',
    'Forholdet går fra 0,08 i glass 1 til 6,7 i glass 9. Øyet ser bare gult når det er ti ganger så mye av syreformen, og bare blått når det er ti ganger så mye av baseformen. Derfor dekker omslaget omtrent én pH-enhet på hver side av pKa.',
  ],
  ligninger: ['HIn(aq) ⇌ H⁺(aq) + In⁻(aq)', 'H₂PO₄⁻(aq) ⇌ H⁺(aq) + HPO₄²⁻(aq)'],
  sporsmal: [
    { q: 'Hvorfor måler vi ved 617 nm og ikke ved 433 nm?', a: 'Ved 617 nm er det bare den blå formen som tar opp lys. Absorbansen er da et direkte mål for [In⁻]. Ved 433 nm absorberer begge formene.' },
    { q: 'Hvorfor passer bromtymolblått når du titrerer en sterk syre med en sterk base?', a: 'Ekvivalenspunktet er ved pH 7, og indikatoren skifter farge rundt pKa, som også er nær 7. Omslaget kommer midt i det bratte pH-spranget.' },
    { q: 'Hvorfor endrer ikke indikatoren pH i bufferen, enda den er en syre?', a: 'Det er omtrent 0,03 mmol/L indikator og 50 mmol/L fosfat. Bufferen har mer enn nok å ta av.' },
    { q: 'Kan du finne pKa rett fra en graf av A mot pH?', a: 'Ja. Der absorbansen ligger midt mellom A_syre og A_base, er det like mye av de to formene. Da er log 1 = 0 og pH = pKa.' },
    { q: 'En løsning med bromtymolblått har A = 0,40 når A_syre = 0 og A_base = 1,30. Hva er pH?', a: 'Forholdet er 0,40/(1,30 − 0,40) = 0,44. pH = 7,0 + log 0,44 = 6,6.' },
  ],
  feilkilder: [
    'Langt fra pKa er det nesten bare én av formene. Da blir forholdet et lite tall delt på et stort, og små målefeil gir store utslag.',
    'pH-meteret er dårlig kalibrert. Feilen går rett inn i pKa.',
    'Ulik mengde indikator i glassene gir punkter som ikke ligger på linja.',
    'pKa avhenger litt av hvor mye salt det er i løsningen. Ionestyrken i glass 9 er mer enn dobbelt så høy som i glass 1, for HPO₄²⁻ har dobbelt ladning og teller fire ganger så mye som H₂PO₄⁻.',
  ],
  relatert: ['buffer', 'rodkal-indikator', 'titrerkurve-svak-syre', 'kc-jerntiocyanat'],
};

// ================================================================ E26

const OMKRYSTALLISERING: Forsok = {
  id: 'omkrystallisering-smeltepunkt',
  tittel: 'Omkrystallisering av benzosyre og smeltepunkt',
  niva: 'kjemi2', tema: 'Organisk kjemi',
  ingress: 'Gjør et skittent stoff rent med bare vann og temperatur, og bevis det med et smeltepunkt.',
  minutter: 150, vanskelighet: 2,
  hensikt: 'Rense forurenset benzosyre ved omkrystallisering fra vann, og bruke utbytte og smeltepunkt til å vurdere resultatet.',
  bakgrunn: [
    'Omkrystallisering bygger på at stoffet løser seg mye bedre i varmt enn i kaldt løsemiddel. I 100 mL vann løser det seg 6,8 g benzosyre ved 95 °C, men bare 0,29 g ved 20 °C.',
    'Forurensninger som ikke løser seg, filtreres fra mens løsningen er varm. De som er lettløselige, blir igjen i det kalde vannet når krystallene vokser. Litt av produktet går alltid tapt.',
    'Et rent stoff smelter skarpt, innenfor en grad eller to. En forurensning som løser seg i smelta, gjør at stoffet begynner å smelte tidligere, og at smeltingen går over et større område.',
    'I smeltepunktapparatet ligger noen få milligram i bunnen av et tynt kapillarrør. Du leser av to temperaturer: når stoffet begynner å synke sammen, og når den siste krystallen er borte.',
  ],
  utstyr: [
    { type: 'varmeplate', navn: 'Varmeplate' },
    { type: 'erlenmeyerkolbe', navn: 'Erlenmeyerkolbe, 250 mL', antall: 2 },
    { type: 'trakt', navn: 'Trakt med foldet filterpapir' },
    { type: 'sugekolbe', navn: 'Sugekolbe' },
    { type: 'buchnertrakt', navn: 'Büchnertrakt med filterpapir' },
    { type: 'glasskar', navn: 'Glasskar til isbad' },
    { type: 'malesylinder', navn: 'Målesylinder, 100 mL' },
    { type: 'temperatursensor', navn: 'Digital temperatursensor' },
    { type: 'glasstav', navn: 'Glasstav' },
    { type: 'urglass', navn: 'Urglass til råstoffet og til produktet', antall: 2 },
    { type: 'vekt', navn: 'Vekt som viser 0,01 g' },
    { type: 'torkeskap', navn: 'Tørkeskap' },
    { type: 'reagensror', navn: 'Reagensrør', antall: 2 },
    { type: 'reagensrorstativ', navn: 'Reagensrørstativ' },
    { type: 'morter', navn: 'Liten morter' },
    { type: 'spatel', navn: 'Spatel' },
    { type: 'smeltepunktapparat', navn: 'Smeltepunktapparat' },
    { type: 'kapillarror', navn: 'Kapillarrør, lukket i den ene enden', antall: 2 },
  ],
  kjemikalier: [
    { hva: { sub: 'benzosyre', g: 2, form: 'pulver' }, navn: 'Benzosyre, C₆H₅COOH, forurenset', mengde: '2,00 g benzosyre blandet med …' },
    { hva: { sub: 'NaCl', g: 0.3, form: 'pulver' }, navn: '… natriumklorid, NaCl', mengde: '0,30 g' },
    { hva: { sub: 'SiO2', g: 0.3, form: 'pulver' }, navn: '… og fin sand, SiO₂', mengde: '0,30 g' },
    { hva: { sub: 'H2O', mL: 100 }, navn: 'Destillert vann', mengde: '80 mL, 10 mL isvann til vask og 2 mL til kloridprøven' },
    { hva: { sub: 'AgNO3', M: 0.1, drops: 6 }, navn: 'Sølvnitrat, AgNO₃, 0,1 mol/L', mengde: '3 dråper i hvert rør' },
    { hva: { sub: 'salisylsyre', g: 0.05, form: 'pulver' }, navn: 'Salisylsyre', mengde: '0,05 g til blandingsprøven' },
  ],
  hms: {
    tekst: [
      // Salisylsyre: H302, H318 og H361d (INRS, fiche toxicologique 331)
      'Bruk vernebriller. Benzosyre kan gi alvorlig øyeskade og irriterer huden. Ikke pust inn støvet.',
      'Salisylsyre er farlig å svelge, kan gi alvorlig øyeskade og er mistenkt for å kunne skade et foster. Gravide skal ikke arbeide med den. Bruk hansker, og unngå støv når du knuser blandingen.',
      'Løsningen er nesten kokende. Bruk varmehanske eller en klut når du heller, og pass deg for dampen.',
      'Sølvnitrat gir svarte flekker på hud og klær.',
      'Smeltepunktapparatet er over 100 °C inni. La det kjøle seg ned før du tar ut rørene.',
    ],
    vernebriller: true, hansker: true,
    avfall: 'Vannløsningen kan helles i vasken. Benzosyra og blandingen med salisylsyre samles som organisk avfall. Innholdet i reagensrørene skal i sølvavfallet. Kapillarrørene kastes som glassavfall.',
  },
  oppsett: [
    { a: 'ta-fram', type: 'varmeplate', id: 'plate', at: [-0.78, -0.05] },
    { a: 'ta-fram', type: 'erlenmeyerkolbe', id: 'kolbe', storrelse: '250', etikett: 'Løsning' }, { a: 'plasser', id: 'kolbe', i: 'plate' },
    { a: 'ta-fram', type: 'urglass', id: 'rastoff', at: [-0.62, 0.16], etikett: 'Råstoff', innhold: [{ sub: 'benzosyre', g: 2, form: 'pulver' }, { sub: 'NaCl', g: 0.3, form: 'pulver' }, { sub: 'SiO2', g: 0.3, form: 'pulver' }] },
    { a: 'ta-fram', type: 'malesylinder', id: 'sylinder', storrelse: '100', at: [-0.56, -0.18] },
    { a: 'ta-fram', type: 'erlenmeyerkolbe', id: 'filtrat', storrelse: '250', at: [-0.5, 0], etikett: 'Varmt filtrat' },
    { a: 'ta-fram', type: 'trakt', id: 'trakt' }, { a: 'plasser', id: 'trakt', i: 'filtrat' },
    { a: 'ta-fram', type: 'temperatursensor', id: 'sensor', at: [-0.62, 0.27] },
    { a: 'ta-fram', type: 'glasstav', id: 'glasstav', at: [-0.2, 0.27] },
    { a: 'ta-fram', type: 'glasskar', id: 'kar', at: [-0.3, -0.02], etikett: 'Isbad', innhold: [{ sub: 'H2O', mL: 1000, T: 1 }, { sub: 'H2O', g: 250, form: 'biter', T: 0 }] },
    { a: 'ta-fram', type: 'sugekolbe', id: 'sugekolbe', at: [-0.1, 0.04] },
    { a: 'ta-fram', type: 'buchnertrakt', id: 'sugetrakt' }, { a: 'plasser', id: 'sugetrakt', i: 'sugekolbe' },
    { a: 'ta-fram', type: 'reagensrorstativ', id: 'rorstativ', at: [0, -0.2] },
    { a: 'ta-fram', type: 'reagensror', id: 'ror1', etikett: 'Filtrat' }, { a: 'plasser', id: 'ror1', i: 'rorstativ', slot: 'hull2' },
    { a: 'ta-fram', type: 'reagensror', id: 'ror2', etikett: 'Produkt' }, { a: 'plasser', id: 'ror2', i: 'rorstativ', slot: 'hull5' },
    { a: 'ta-fram', type: 'morter', id: 'morter', at: [0.06, 0.12] },
    { a: 'ta-fram', type: 'urglass', id: 'produkt', at: [0.18, 0.04], etikett: 'Produkt' },
    { a: 'ta-fram', type: 'spatel', id: 'spatel', at: [0.12, 0.3] },
    { a: 'ta-fram', type: 'kapillarror', id: 'kap1', at: [0.24, 0.18], etikett: 'Rent' },
    { a: 'ta-fram', type: 'kapillarror', id: 'kap2', at: [0.24, 0.23], etikett: 'Blanding' },
    { a: 'ta-fram', type: 'smeltepunktapparat', id: 'apparat', at: [0.28, -0.2], state: { start: 105, fart: '2' } },
    { a: 'ta-fram', type: 'vekt', id: 'vekt', at: [0.46, 0.02] },
    { a: 'ta-fram', type: 'torkeskap', id: 'skap', at: [0.78, -0.1], state: { pa: true, mal: 80, T: 80 } },
    { a: 'kamera', mot: ['plate', 'kar', 'apparat', 'skap'], vinkel: [0, 20] },
  ],
  steg: [
    {
      tekst: 'Ha det forurensede stoffet i kolben. Tilsett 80 mL vann, sett i temperaturføleren og varm til omtrent 94 °C mens du rører.',
      tips: 'Bruk ikke mer vann enn du trenger. Alt vannet tar med seg litt produkt når det blir kaldt.',
      handlinger: [
        { a: 'kamera', mot: ['plate', 'rastoff', 'sylinder'], avstand: 0.75, vinkel: [6, 16] },
        { a: 'hell', fra: 'rastoff', til: 'kolbe' }, { a: 'tilsett', til: 'sylinder', hva: { sub: 'H2O', mL: 80 } }, { a: 'hell', fra: 'sylinder', til: 'kolbe' },
        { a: 'plasser', id: 'sensor', i: 'kolbe' }, sett('plate', 'varme', 260), { a: 'rør', id: 'kolbe', s: 8 },
        { a: 'kamera', mot: 'kolbe', avstand: 0.42, vinkel: [6, 12] },
        { a: 'vent', til: { t: 'temp', obj: 'kolbe', op: '>', C: 75 }, maks: 1500 }, { a: 'rør', id: 'kolbe', s: 20 },
        { a: 'vent', til: { t: 'temp', obj: 'kolbe', op: '>', C: 84 }, maks: 1500 }, sett('plate', 'varme', 100), { a: 'rør', id: 'kolbe', s: 30 }, { a: 'vent', til: { t: 'temp', obj: 'kolbe', op: '>', C: 92 }, fart: 6, maks: 240 }, les('sensor', 'Temperatur før filtrering'),
      ],
      observer: 'I kaldt vann skjer det nesten ingenting. Når løsningen blir varm, forsvinner de hvite krystallene, og bare sand ligger igjen på bunnen.',
      ferdig: og({ t: 'temp', obj: 'kolbe', op: '>', C: 82 }, { t: 'mol', obj: 'kolbe', ref: 'aq:benzosyre', op: '>', v: 0.014 }),
      forvent: [
        { hva: 'All benzosyra er løst', c: { t: 'mol', obj: 'kolbe', ref: 's:benzosyre', op: '<', v: 1e-5 } },
        { hva: 'Sanda ligger igjen', c: { t: 'fast', obj: 'kolbe', sub: 'SiO2', minG: 0.29 } },
        { hva: 'Løsningen holder 88–98 °C, men koker ikke', c: temp('kolbe', 88, 98) },
      ],
    },
    {
      tekst: 'Filtrer med en gang gjennom trakta og ned i den andre kolben. Slå av plata.',
      tips: 'Skyll trakta med kokende vann rett før, så den er varm. I en kald trakt krystalliserer stoffet i papiret.',
      handlinger: [
        { a: 'løsne', id: 'sensor', til: [-0.62, 0.27] }, { a: 'kamera', mot: ['kolbe', 'filtrat'], avstand: 0.6, vinkel: [4, 14] },
        { a: 'filtrer', fra: 'kolbe', trakt: 'trakt' }, sett('plate', 'varme', 0),
        { a: 'vent', til: { t: 'volum', obj: 'trakt', op: '<', mL: 1.5 }, maks: 600, fart: 5 },
      ],
      observer: 'Sanda blir igjen i papiret, sammen med litt benzosyre som rakk å krystallisere. Filtratet er uten sand. De første krystallene kommer alt mens det renner ned.',
      ferdig: { t: 'volum', obj: 'filtrat', op: '>', mL: 65 },
      forvent: [
        { hva: 'All sanda er i filteret', c: og({ t: 'fast', obj: 'trakt', sub: 'SiO2', minG: 0.29 }, { t: 'mol', obj: 'filtrat', ref: 's:SiO2', op: '<', v: 1e-5 }) },
        { hva: 'Under 0,25 g benzosyre er tapt i filteret', c: { t: 'mol', obj: 'trakt', ref: 's:benzosyre', op: '<', v: 0.00205 } },
      ],
    },
    {
      tekst: 'Ta av trakta, og la filtratet kjøle seg langsomt på benken til det er under 35 °C.',
      tips: 'La det stå i ro. Da får du færre og større krystaller, og de stenger urenhetene ute.',
      handlinger: [
        { a: 'løsne', id: 'trakt', til: [-0.42, 0.18] }, { a: 'plasser', id: 'sensor', i: 'filtrat' }, { a: 'kamera', mot: 'filtrat', avstand: 0.36, vinkel: [4, 10] },
        { a: 'vent', til: { t: 'mol', obj: 'filtrat', ref: 's:benzosyre', op: '>', v: 0.0005 }, fart: 30, maks: 3000 }, { a: 'vent', s: 30, fart: 6 },
        { a: 'vent', til: { t: 'temp', obj: 'filtrat', op: '<', C: 34 }, maks: 6000 }, les('sensor', 'Temperatur etter kjøling på benken'),
      ],
      observer: 'Det glitrer i væska. De tynne, blanke flakene blir flere og flere mens løsningen kjøles, og til slutt fyller de hele kolben.',
      ferdig: og({ t: 'temp', obj: 'filtrat', op: '<', C: 40 }, { t: 'fast', obj: 'filtrat', sub: 'benzosyre', minG: 1.2 }),
      forvent: [{ hva: 'Over 1,3 g har krystallisert', c: { t: 'fast', obj: 'filtrat', sub: 'benzosyre', minG: 1.3 } }],
    },
    {
      tekst: 'Sett kolben i isbad i 10 minutter.',
      handlinger: [
        { a: 'plasser', id: 'filtrat', i: 'kar', slot: 'bad' }, { a: 'kamera', mot: ['kar', 'filtrat'], avstand: 0.45, vinkel: [6, 16] }, { a: 'vent', s: 600 }, les('sensor', 'Temperatur i isbadet'),
      ],
      observer: 'Det kommer enda litt mer. Ved 0 °C holder vannet bare 0,17 g benzosyre per 100 mL.',
      ferdig: og({ t: 'plassert', obj: 'filtrat', i: 'kar' }, { t: 'temp', obj: 'filtrat', op: '<', C: 12 }),
      forvent: [{ hva: 'Løsningen er kaldere enn 10 °C', c: temp('filtrat', -1, 10) }],
    },
    {
      tekst: 'Sug av krystallene i büchnertrakta. Vask dem med 10 mL iskaldt vann, og la pumpa gå et par minutter.',
      tips: 'Vaskevannet må være iskaldt. Varmt vann løser produktet.',
      handlinger: [
        { a: 'løsne', id: 'sensor', til: [-0.62, 0.27] }, { a: 'løsne', id: 'filtrat', til: [-0.32, 0.18] }, { a: 'kamera', mot: ['filtrat', 'sugekolbe'], avstand: 0.55, vinkel: [6, 16] },
        { a: 'rist', id: 'filtrat', s: 3 }, { a: 'filtrer', fra: 'filtrat', trakt: 'sugetrakt' }, { a: 'vent', s: 30, fart: 5 },
        { a: 'tilsett', til: 'sylinder', hva: { sub: 'H2O', mL: 10, T: 1 } }, { a: 'hell', fra: 'sylinder', til: 'sugetrakt' }, { a: 'vent', s: 150, fart: 15 },
      ],
      observer: 'Et hvitt, glinsende lag av krystaller ligger på papiret.',
      ferdig: og({ t: 'fast', obj: 'sugetrakt', sub: 'benzosyre', minG: 1.2 }, { t: 'volum', obj: 'sugekolbe', op: '>', mL: 70 }),
      forvent: [{ hva: 'Krystallene er i trakta, og saltet er i sugekolben', c: og({ t: 'fast', obj: 'sugetrakt', sub: 'benzosyre', minG: 1.4 }, { t: 'mol', obj: 'sugekolbe', ref: 'aq:Na+', op: '>', v: 0.0045 }) }],
    },
    {
      tekst: 'Vei et tomt urglass. Skrap krystallene over på det, og tørk dem i tørkeskapet på 80 °C i 40 minutter. La glasset kjøle seg ned, og vei det.',
      tips: 'Tørk godt under smeltepunktet. Benzosyre går dessuten sakte over i gass når den blir varm, så 80 °C er nok.',
      handlinger: [
        { a: 'kamera', mot: ['vekt', 'produkt'], avstand: 0.55, vinkel: [4, 20] }, { a: 'plasser', id: 'produkt', i: 'vekt' }, { a: 'vent', s: 2, fart: 1 }, les('vekt', 'Tomt urglass'),
        { a: 'løsne', id: 'produkt', til: [0.18, 0.04] }, { a: 'kamera', mot: ['sugekolbe', 'produkt'], avstand: 0.5, vinkel: [6, 20] }, { a: 'hell', fra: 'sugetrakt', til: 'produkt' },
        { a: 'kamera', mot: 'skap', avstand: 0.8, vinkel: [-10, 14] },
        sett('skap', 'dor', true), { a: 'plasser', id: 'produkt', i: 'skap' }, sett('skap', 'dor', false), { a: 'vent', s: 2400 },
        sett('skap', 'dor', true), { a: 'løsne', id: 'produkt', til: [0.18, 0.04] }, sett('skap', 'dor', false), sett('skap', 'pa', false), { a: 'vent', s: 480 },
        { a: 'kamera', mot: ['vekt', 'produkt'], avstand: 0.55, vinkel: [4, 20] }, { a: 'plasser', id: 'produkt', i: 'vekt' }, { a: 'vent', s: 2, fart: 1 }, les('vekt', 'Urglass med tørt produkt'),
      ],
      observer: 'Krystallene er tørre og lette, og de glitrer. Du har fått tilbake omtrent 1,7 g av de 2,00 g. Resten er løst i filtratet eller henger igjen i kolben og på papiret.',
      ferdig: og({ t: 'plassert', obj: 'produkt', i: 'vekt' }, { t: 'fast', obj: 'produkt', sub: 'benzosyre', minG: 1.2 }, { t: 'volum', obj: 'produkt', op: '<', mL: 0.01 }),
      forvent: [
        // 80 mL vann på 5 °C holder 0,14 g, filteret tar 0,05–0,2 g, og 0,05–0,1 g henger igjen på glass og papir
        { hva: 'Utbyttet er 1,55–1,78 g', c: mol('produkt', 's:benzosyre', 1.55 / 122.12, 1.78 / 122.12) },
        { hva: 'Produktet er tørt', c: { t: 'volum', obj: 'produkt', op: '<', mL: 0.005 } },
        { hva: 'Det er mindre enn 0,2 mg natrium igjen', c: og({ t: 'mol', obj: 'produkt', ref: 's:NaCl', op: '<', v: 9e-6 }) },
      ],
    },
    {
      tekst: 'Kloridprøve: Ha 2 mL av filtratet i rør 1. Ha en spatelspiss av produktet i rør 2 sammen med 2 mL vann, og rist. Tilsett 3 dråper sølvnitrat i begge.',
      handlinger: [
        { a: 'kamera', mot: ['sugekolbe', 'rorstativ', 'produkt'], avstand: 0.6, vinkel: [2, 18] },
        { a: 'løsne', id: 'produkt', til: [0.18, 0.04] }, { a: 'løsne', id: 'sugetrakt', til: [-0.2, 0.17] },
        { a: 'pipetter', fra: 'sugekolbe', til: 'ror1', mL: 2 }, { a: 'hell', fra: 'produkt', til: 'ror2', mL: 0.04 }, { a: 'tilsett', til: 'ror2', hva: { sub: 'H2O', mL: 2 }, metode: 'pipette' }, { a: 'rist', id: 'ror2', s: 6 },
        { a: 'kamera', mot: ['ror1', 'ror2'], avstand: 0.36, vinkel: [0, 10] },
        ...['ror1', 'ror2'].map((til): Action => ({ a: 'tilsett', til, hva: { sub: 'AgNO3', M: 0.1, drops: 3 }, metode: 'dråpeteller' })), { a: 'rist', id: 'ror1', s: 2 }, { a: 'vent', s: 5, fart: 1 },
      ],
      observer: 'Filtratet blir melkehvitt av sølvklorid. I produktet er det nesten ikke klorid, og vannet er klart. Noen benzosyrekrystaller flyter rundt.',
      ferdig: og(hendt('felling:AgCl', 'ror1'), { t: 'mol', obj: 'ror2', ref: 'aq:NO3-', op: '>', v: 5e-6 }),
      forvent: [
        { hva: 'Filtratet inneholder klorid', c: { t: 'fast', obj: 'ror1', sub: 'AgCl', minG: 1e-3 } },
        { hva: 'Produktet gir minst hundre ganger mindre sølvklorid', c: { t: 'mol', obj: 'ror2', ref: 's:AgCl', op: '<', v: 1e-7 } },
      ],
    },
    {
      tekst: 'Blandingsprøve: Nullstill vekta med morteren på, og vei over omtrent 0,95 g av produktet. Nullstill igjen, vei inn 0,05 g salisylsyre, og knus det godt. Fyll 3 mm av det rene produktet i ett kapillarrør og 3 mm av blandingen i et annet.',
      tips: 'Trykk den åpne enden ned i pulveret, snu røret, og bank det lett i bordet så pulveret synker ned.',
      handlinger: [
        { a: 'kamera', mot: ['vekt', 'morter', 'produkt'], avstand: 0.52, vinkel: [2, 26] },
        { a: 'plasser', id: 'morter', i: 'vekt' }, { a: 'vent', s: 1.5, fart: 1 }, { a: 'nullstill', id: 'vekt' },
        { a: 'hell', fra: 'produkt', til: 'morter', mL: 0.75 }, { a: 'vent', s: 1.5, fart: 1 }, les('vekt', 'Produkt til blandingsprøven'),
        { a: 'nullstill', id: 'vekt' }, { a: 'tilsett', til: 'morter', hva: { sub: 'salisylsyre', g: 0.05, form: 'pulver' }, metode: 'skje' }, { a: 'vent', s: 1.5, fart: 1 }, les('vekt', 'Salisylsyre i blandingen'),
        { a: 'løsne', id: 'morter', til: [0.06, 0.12] },
        { a: 'kamera', mot: ['produkt', 'morter', 'kap1'], avstand: 0.42, vinkel: [0, 34] }, { a: 'rør', id: 'morter', s: 10 },
        { a: 'hell', fra: 'produkt', til: 'kap1' }, { a: 'hell', fra: 'morter', til: 'kap2' },
      ],
      observer: 'De to pulverne ser helt like ut.',
      ferdig: og({ t: 'mol', obj: 'kap1', ref: 's:benzosyre', op: '>', v: 5e-6 }, { t: 'mol', obj: 'kap2', ref: 's:salisylsyre', op: '>', v: 1e-7 }),
      forvent: [{ hva: 'Det er 1–6 mg i hvert rør', c: og(mol('kap1', 's:benzosyre', 0.001 / 122.12, 0.006 / 122.12), mol('kap2', 's:benzosyre', 0.001 / 122.12, 0.006 / 122.12)) }],
    },
    {
      tekst: 'Sett begge rørene i smeltepunktapparatet, og varm raskt til 105 °C. Varm så 2 °C per minutt. Skriv ned når hvert stoff begynner å synke sammen, og når det er helt klart.',
      tips: 'Varmer du for fort, rekker ikke stoffet å følge med termometeret, og du leser av et for høyt smeltepunkt.',
      handlinger: [
        { a: 'plasser', id: 'kap1', i: 'apparat', slot: 'ror1' }, { a: 'plasser', id: 'kap2', i: 'apparat', slot: 'ror2' }, sett('apparat', 'pa', true),
        { a: 'kamera', mot: 'apparat', avstand: 0.36, vinkel: [0, 20] }, { a: 'vent', til: { t: 'tilstand', obj: 'apparat', felt: 'T', min: 104.9 }, maks: 400 }, { a: 'vent', s: 30, fart: 5 },
        sett('apparat', 'kjor', true), { a: 'vent', til: { t: 'tilstand', obj: 'kap1', felt: 'smeltSlutt', min: 100 }, fart: 20, maks: 1200 }, { a: 'vent', s: 5, fart: 1 },
      ],
      observer: 'Blandingen synker sammen først, flere grader før det rene stoffet. Det rene produktet holder seg uendret helt til 122 °C, og så smelter alt nesten på én gang.',
      ferdig: og({ t: 'tilstand', obj: 'kap1', felt: 'smeltSlutt', min: 100 }, { t: 'tilstand', obj: 'kap2', felt: 'smeltSlutt', min: 100 }),
      forvent: [
        { hva: 'Det rene produktet smelter mellom 121 og 124 °C', c: og(felt('kap1', 'smeltStart', 121, 123.5), felt('kap1', 'smeltSlutt', 121.5, 124.5)) },
        { hva: 'Blandingen begynner å smelte minst 4 °C tidligere', c: felt('kap2', 'smeltStart', 105, 118.5) },
      ],
    },
  ],
  resultat: [
    'Utbytte: 1,69 g av 2,00 g, altså 1,69 / 2,00 = 85 %. Omtrent 0,14 g er løst i det kalde filtratet, 0,09 g ble i filteret, og 0,08 g henger igjen i kolben og på papiret.',
    'Hvor ble det av resten? 80 mL vann på 5 °C holder omtrent 0,14 g løst, og 0,09 g krystalliserte i den første trakta, 0,06 g ble igjen i kolben, og 0,02 g satt igjen i büchnertrakta. I en vanlig time blir det igjen mer i kolben, og da er 70–80 % et godt resultat.',
    'Det rene produktet smeltet fra 122,8 til 123,3 °C. Tabellverdien for benzosyre er 122,4 °C, og området er smalt. Stoffet er altså rent. Avlesningen er litt høy fordi stoffet henger etter når temperaturen stiger 2 °C per minutt.',
    'Blandingen med 5 % salisylsyre smeltet fra 113,8 til 119,1 °C. Den begynte altså 9 °C tidligere, og området er ti ganger så bredt.',
    'Regn på det siste tallet: 5,0 g salisylsyre er 36,2 mmol. I 95 g benzosyre blir det 0,381 mol/kg. Når alt er smeltet, er smeltepunktet senket med ΔT = K · b = 8,8 K · kg/mol · 0,381 mol/kg = 3,4 °C. Vi leste av 4,2 °C.',
  ],
  ligninger: ['C₆H₅COOH(s) ⇌ C₆H₅COOH(aq)', 'C₆H₅COOH(s) → C₆H₅COOH(l)', 'Ag⁺(aq) + Cl⁻(aq) → AgCl(s)'],
  sporsmal: [
    { q: 'Hvorfor skal løsningen kjøle seg langsomt?', a: 'Da vokser det store krystaller som stenger urenhetene ute. Kjøler du fort, får du mange små krystaller med urent vann mellom seg.' },
    { q: 'Hvorfor senker ikke sand og salt smeltepunktet, når salisylsyre gjør det?', a: 'Bare stoffer som løser seg i smelta, senker smeltepunktet. Sand og salt løser seg ikke i smeltet benzosyre.' },
    { q: 'Hva skjer med utbyttet hvis du bruker 200 mL vann?', a: 'I isbadet holder 80 mL vann 0,14 g løst. 200 mL holder 0,14 g · 200/80 = 0,35 g, og da blir utbyttet høyst 82 %. Sløyfer du isbadet og filtrerer ved 20 °C, blir 2,00 · 0,29 g = 0,58 g igjen i løsningen, og utbyttet blir høyst 71 %.' },
    { q: 'Du har et ukjent stoff som smelter ved 122 °C. Hvordan kan en blandingsprøve vise om det er benzosyre?', a: 'Bland det med ren benzosyre. Smelter blandingen fortsatt ved 122 °C, er det samme stoff. Er det et annet stoff, smelter blandingen lavere.' },
    { q: 'Hvorfor vasker du med iskaldt vann og ikke med varmt?', a: 'Vannet skal ta med seg saltet på overflaten av krystallene, men ikke krystallene selv. I iskaldt vann løser det seg svært lite benzosyre.' },
  ],
  feilkilder: [
    'For mye vann eller en kald trakt gir lavere utbytte.',
    'Fuktig produkt veier for mye, og det smelter for lavt og over et stort område.',
    'Rask oppvarming gir for høy avlesning av smeltepunktet.',
    'Er blandingen dårlig knust, smelter kornene hver for seg.',
  ],
  relatert: ['aspirin', 'loselighet-kaliumnitrat', 'tynnsjiktkromatografi'],
};

// ================================================================ E27

/** Sett av en tredel av 2 µL på startlinja. x er plassen, fra 0 (venstre) til 1 (høyre). */
const settAv = (fra: ObjId, x: number): Action => ({ a: 'pipetter', fra, til: 'tlc', mL: 0.002 / 3, x });
const TLC: Forsok = {
  id: 'tynnsjiktkromatografi',
  tittel: 'Hva er det i tabletten? Tynnsjiktkromatografi',
  niva: 'kjemi2', tema: 'Organisk kjemi',
  ingress: 'Avslør virkestoffene i en smertestillende tablett med en liten plate, litt løpemiddel og UV-lys.',
  minutter: 60, vanskelighet: 2,
  hensikt: 'Finne virkestoffene i en smertestillende tablett ved å sammenlikne med kjente stoffer på en TLC-plate.',
  bakgrunn: [
    'I tynnsjiktkromatografi (TLC) konkurrerer to faser om stoffene. Den stasjonære fasen er et tynt lag silikagel på plata, og den er svært polar. Den mobile fasen er etyletanoat, som er mindre polar og siger oppover i laget.',
    'Stoffer som danner sterke hydrogenbindinger til silikagelen, vandrer kort. Stoffer som binder svakt, følger med løpemiddelet lenger opp.',
    'Rf-verdien er avstanden stoffet har vandret, delt på avstanden væskefronten har vandret. Begge måles fra startlinja. Rf avhenger av både plata og løpemiddelet. Derfor må de kjente stoffene stå på samme plate som prøven.',
    'Koffein kan ikke gi hydrogen til en hydrogenbinding, men det er svært polart. To C=O-grupper og et fritt nitrogenatom i ringen tar imot hydrogenbindinger fra OH-gruppene på silikagelen. Derfor vandrer det kortest.',
    'Stoffene er fargeløse. Plata inneholder et stoff som lyser grønt i UV-lys med bølgelengde 254 nm. Aromatiske stoffer tar opp dette lyset, og der de ligger, blir plata mørk.',
  ],
  utstyr: [
    { type: 'tlcplate', navn: 'TLC-plate med silikagel og fluorescerende stoff' },
    { type: 'tlckammer', navn: 'TLC-kammer med lokk' },
    { type: 'uvlampe', navn: 'UV-lampe, 254 nm' },
    { type: 'morter', navn: 'Morter med pistill' },
    { type: 'begerglass', navn: 'Begerglass, 50 mL' },
    { type: 'trakt', navn: 'Trakt med filterpapir' },
    { type: 'erlenmeyerkolbe', navn: 'Erlenmeyerkolbe, 100 mL' },
    { type: 'malesylinder', navn: 'Målesylinder, 10 mL' },
    { type: 'reagensror', navn: 'Reagensrør med referansene', antall: 3 },
    { type: 'reagensrorstativ', navn: 'Reagensrørstativ' },
    { type: 'glasstav', navn: 'Glasstav' },
    { type: 'kapillarror', navn: 'Kapillarrør til å sette av med, ett til hver løsning', antall: 4 },
    { type: 'blyant', navn: 'Blyant' },
    { type: 'linjal', navn: 'Linjal' },
  ],
  kjemikalier: [
    { hva: { sub: 'paracetamol', g: 0.125, form: 'pulver' }, navn: 'En kvart tablett med paracetamol …', mengde: '125 mg, og 50 mg til referansen' },
    { hva: { sub: 'koffein', g: 0.016, form: 'pulver' }, navn: '… og koffein', mengde: '16 mg, og 50 mg til referansen' },
    { hva: { sub: 'stivelse', g: 0.05, form: 'pulver' }, navn: '… med stivelse som fyllstoff', mengde: 'omtrent 50 mg' },
    { hva: { sub: 'acetylsalisylsyre', g: 0.05, form: 'pulver' }, navn: 'Acetylsalisylsyre', mengde: '50 mg til referansen' },
    { hva: { sub: 'etanol', pst: 96, mL: 25 }, navn: 'Etanol, 96 %', mengde: '10 mL til tabletten og 5 mL til hver referanse' },
    { hva: { sub: 'etyletanoat', mL: 5 }, navn: 'Etyletanoat, løpemiddel', mengde: '5 mL' },
  ],
  hms: {
    tekst: [
      'Etyletanoat og etanol er svært brannfarlige. Arbeid i avtrekk, og ha ingen åpen flamme i rommet.',
      'Se aldri inn i UV-lampa. Lys på 254 nm skader øynene og huden. Bruk vernebriller som stopper UV-lys.',
      'Ingen tabletter på laben skal svelges, heller ikke rene.',
    ],
    vernebriller: true, hansker: true, avtrekk: true,
    avfall: 'Løpemiddelet og etanolløsningene samles som organisk, halogenfritt avfall. Tablettrester leveres som legemiddelavfall.',
  },
  oppsett: [
    { a: 'ta-fram', type: 'morter', id: 'morter', at: [-0.5, 0.06], etikett: 'Tablettbit', innhold: [{ sub: 'paracetamol', g: 0.125, form: 'klump' }, { sub: 'koffein', g: 0.016, form: 'klump' }, { sub: 'stivelse', g: 0.05, form: 'klump' }] },
    { a: 'ta-fram', type: 'begerglass', id: 'glass', storrelse: '50', at: [-0.38, 0.06] },
    { a: 'ta-fram', type: 'erlenmeyerkolbe', id: 'prove', storrelse: '100', at: [-0.27, 0.06], etikett: 'Prøve' },
    { a: 'ta-fram', type: 'trakt', id: 'trakt' }, { a: 'plasser', id: 'trakt', i: 'prove' },
    { a: 'ta-fram', type: 'malesylinder', id: 'sylinder', storrelse: '10', at: [-0.4, -0.12] },
    { a: 'ta-fram', type: 'glasstav', id: 'glasstav', at: [-0.5, 0.24] },
    { a: 'ta-fram', type: 'reagensrorstativ', id: 'rorstativ', at: [-0.1, -0.13] },
    ...([['ror1', 'acetylsalisylsyre', 'ASA', 'hull1'], ['ror2', 'paracetamol', 'Paracetamol', 'hull3'], ['ror3', 'koffein', 'Koffein', 'hull5']] as const).flatMap(([id, sub, etikett, slot]): Action[] => [
      { a: 'ta-fram', type: 'reagensror', id, etikett, innhold: [{ sub: 'etanol', pst: 96, mL: 5 }, { sub, g: 0.05, form: 'pulver' }] }, { a: 'plasser', id, i: 'rorstativ', slot },
    ]),
    { a: 'ta-fram', type: 'tlcplate', id: 'tlc', at: [-0.08, 0.1] },
    ...[0, 1, 2, 3].map((i): Action => ({ a: 'ta-fram', type: 'kapillarror', id: `kap${i + 1}`, at: [-0.08, 0.2 + 0.02 * i] })),
    { a: 'ta-fram', type: 'blyant', id: 'blyant', at: [0.1, 0.18] },
    { a: 'ta-fram', type: 'linjal', id: 'linjal', at: [0.18, 0.26] },
    { a: 'ta-fram', type: 'tlckammer', id: 'kammer', at: [0.1, 0.02] },
    { a: 'ta-fram', type: 'uvlampe', id: 'lampe', at: [0.28, 0.02], state: { nm: '254' } },
    { a: 'kamera', mot: ['morter', 'rorstativ', 'kammer', 'lampe'], vinkel: [0, 22] },
  ],
  steg: [
    {
      tekst: 'Knus tablettbiten i morteren. Ha pulveret i begerglasset med 10 mL etanol, og rør i ett minutt.',
      tips: 'Vi trenger ikke å veie noe. Forsøket skal vise hvilke stoffer som er der, ikke hvor mye.',
      handlinger: [
        { a: 'kamera', mot: ['morter', 'glass', 'sylinder'], avstand: 0.5, vinkel: [2, 24] },
        { a: 'rør', id: 'morter', s: 10 }, { a: 'hell', fra: 'morter', til: 'glass' },
        { a: 'tilsett', til: 'sylinder', hva: { sub: 'etanol', pst: 96, mL: 10 } }, { a: 'hell', fra: 'sylinder', til: 'glass' }, { a: 'rør', id: 'glass', s: 60 },
      ],
      observer: 'Etanolen blir blakket. Virkestoffene løser seg, men fyllstoffet gjør det ikke.',
      ferdig: og({ t: 'volum', obj: 'glass', op: '>', mL: 8 }, { t: 'mol', obj: 'glass', ref: 'aq:paracetamol', op: '>', v: 0.0006 }),
      forvent: [
        { hva: 'Paracetamolen og koffeinet er løst', c: og(mol('glass', 'aq:paracetamol', 0.00078, 0.00084), mol('glass', 'aq:koffein', 0.000078, 0.000085)) },
        { hva: 'Stivelsen er ikke løst', c: { t: 'fast', obj: 'glass', sub: 'stivelse', minG: 0.04 } },
      ],
    },
    {
      tekst: 'Filtrer løsningen ned i kolben.',
      handlinger: [{ a: 'kamera', mot: ['glass', 'prove'], avstand: 0.42, vinkel: [2, 16] }, { a: 'filtrer', fra: 'glass', trakt: 'trakt' }, { a: 'vent', til: { t: 'volum', obj: 'trakt', op: '<', mL: 1.5 }, fart: 4, maks: 300 }],
      observer: 'Filtratet er klart. Det hvite fyllstoffet ligger igjen i papiret.',
      ferdig: { t: 'volum', obj: 'prove', op: '>', mL: 6 },
      forvent: [{ hva: 'Prøven er klar og uten stivelse', c: og(fargelos('prove'), { t: 'mol', obj: 'prove', ref: 's:stivelse', op: '<', v: 1e-6 }) }],
    },
    {
      tekst: 'Tegn en startlinje med blyant og linjal 1,5 cm fra kanten av plata, og sett fire merker på den. Sett av til sammen 2 µL med et kapillarrør på hvert merke: acetylsalisylsyre, paracetamol, koffein og prøven. Bruk et nytt rør til hver løsning.',
      tips: 'Sett av litt om gangen, tre–fire ganger på samme sted, og la flekken tørke mellom hver gang. Da blir den høyst 2 mm bred. Ikke rør overflaten av plata med fingrene.',
      handlinger: [
        { a: 'kamera', mot: ['rorstativ', 'tlc', 'prove'], avstand: 0.5, vinkel: [0, 34] },
        { a: 'test', verktoy: 'blyant', i: 'tlc', merker: [0.15, 0.38, 0.62, 0.85] },
        // Mens de andre settes av, rekker flekken å tørke.
        ...[1, 2, 3].flatMap(() => [settAv('ror1', 0.15), settAv('ror2', 0.38), settAv('ror3', 0.62), settAv('prove', 0.85)]),
        { a: 'kamera', mot: 'tlc', avstand: 0.3, vinkel: [0, 55] }, { a: 'vent', s: 60, fart: 10 },
      ],
      observer: 'Hver dråpe gir en liten, våt flekk. Når etanolen er borte, ser du ingenting på plata.',
    },
    {
      tekst: 'Ha 5 mL etyletanoat i kammeret, og legg på lokket et par minutter. Sett så plata inn med startlinja ned, og legg på lokket igjen.',
      tips: 'Væska skal stå under startlinja. Ellers løser stoffene seg i kammeret i stedet for å vandre oppover plata.',
      handlinger: [
        { a: 'kamera', mot: ['kammer', 'tlc'], avstand: 0.45, vinkel: [2, 16] },
        sett('kammer', 'lokk', false), { a: 'tilsett', til: 'sylinder', hva: { sub: 'etyletanoat', mL: 5 } }, { a: 'hell', fra: 'sylinder', til: 'kammer' }, sett('kammer', 'lokk', true), { a: 'vent', s: 120, fart: 20 },
        sett('kammer', 'lokk', false), { a: 'plasser', id: 'tlc', i: 'kammer' }, sett('kammer', 'lokk', true), { a: 'vent', s: 6, fart: 1 },
      ],
      observer: 'Du kan se væskefronten som en mørkere kant som siger oppover.',
      ferdig: og({ t: 'plassert', obj: 'tlc', i: 'kammer' }, tilstand('kammer', 'lokk', true)),
      forvent: [{ hva: 'Etyletanoaten står i kammeret, under startlinja', c: mL('kammer', 4, 5.2) }],
    },
    {
      tekst: 'La plata stå i ro til fronten er omtrent en centimeter fra toppen. Ta den ut, og merk fronten med blyant med en gang.',
      tips: 'Fronten går fort i starten og saktere og saktere etter hvert. Den forsvinner når plata tørker, så ikke vent med å merke den.',
      handlinger: [
        { a: 'kamera', mot: 'kammer', avstand: 0.3, vinkel: [4, 8] }, { a: 'vent', til: viser('tlc', 6.98, 9), fart: 40, maks: 1500 }, les('tlc', 'Fronten over nederste kant'),
        sett('kammer', 'lokk', false), { a: 'løsne', id: 'tlc', til: [-0.08, 0.1] }, sett('kammer', 'lokk', true), { a: 'kamera', mot: 'tlc', avstand: 0.3, vinkel: [0, 55] }, { a: 'test', verktoy: 'blyant', i: 'tlc' },
      ],
      observer: 'Fronten er 7,0 cm fra kanten, altså 5,5 cm fra startlinja. Det tok omtrent et kvarter. Stoffene er fortsatt usynlige.',
      ferdig: felt('tlc', 'front', 5),
      forvent: [{ hva: 'Fronten har gått omtrent 7 cm', c: felt('tlc', 'front', 6.8, 7.3) }],
    },
    {
      tekst: 'La plata tørke i avtrekket i noen minutter. Legg den så under UV-lampa, slå på 254 nm, og tegn en ring rundt hver flekk.',
      tips: 'Se på plata, aldri inn i lampa.',
      handlinger: [
        { a: 'vent', s: 240, fart: 30 }, { a: 'plasser', id: 'tlc', i: 'lampe', slot: 'under' }, sett('lampe', 'pa', true), { a: 'kamera', mot: 'lampe', avstand: 0.26, vinkel: [-14, 50] }, { a: 'vent', s: 4, fart: 1 }, { a: 'test', verktoy: 'blyant', i: 'tlc' }, { a: 'vent', s: 2, fart: 1 },
      ],
      observer: 'Plata lyser grønt, og flekkene er mørke. Prøven har to flekker: en stor i samme høyde som paracetamol og en svak i samme høyde som koffein. Det er ingenting i høyde med acetylsalisylsyre.',
      ferdig: og({ t: 'plassert', obj: 'tlc', i: 'lampe' }, tilstand('lampe', 'pa', true)),
      forvent: [{ hva: 'Lampa står på 254 nm', c: tilstand('lampe', 'nm', '254') }],
    },
    {
      tekst: 'Slå av lampa. Mål avstanden fra startlinja til midten av hver flekk, og regn ut Rf.',
      handlinger: [sett('lampe', 'pa', false), { a: 'løsne', id: 'tlc', til: [-0.08, 0.1] }, { a: 'kamera', mot: 'tlc', avstand: 0.3, vinkel: [0, 55] }, { a: 'test', verktoy: 'linjal', i: 'tlc' }, { a: 'vent', s: 2, fart: 1 }],
      observer: 'Acetylsalisylsyre har gått omtrent 2,4 cm, paracetamol 1,3 cm og koffein 0,45 cm.',
      ferdig: tilstand('lampe', 'pa', false),
    },
  ],
  resultat: [
    'Fronten har gått 5,5 cm fra startlinja. Acetylsalisylsyre har gått 2,4 cm, og da er Rf = 2,4 cm / 5,5 cm = 0,44.',
    'Paracetamol: Rf = 1,3 cm / 5,5 cm = 0,24. Koffein: Rf = 0,45 cm / 5,5 cm = 0,08.',
    'Prøven ga to flekker, med Rf 0,24 og 0,08. Tabletten inneholder altså paracetamol og koffein, men ikke acetylsalisylsyre.',
    'Hvor lite er det som skal til? 2 µL av en løsning med 12,5 mg/mL er 25 µg paracetamol. Koffeinflekken kommer av bare 3 µg.',
  ],
  ligninger: ['Rf = avstand stoff / avstand front'],
  sporsmal: [
    { q: 'Hvorfor tegner vi startlinja med blyant og ikke med penn?', a: 'Grafitt løser seg ikke. Blekk er en blanding av fargestoffer som ville fulgt med løpemiddelet oppover og ødelagt resultatet.' },
    { q: 'Hvorfor vandrer paracetamol kortere enn acetylsalisylsyre her?', a: 'Paracetamol har både en OH-gruppe og en NH-gruppe som gir hydrogen til hydrogenbindinger med silikagelen. Det binder seg sterkere til plata.' },
    { q: 'Koffein har verken OH- eller NH-gruppe. Hvorfor vandrer det likevel kortest?', a: 'OH-gruppene på silikagelen gir hydrogen, og koffein tar imot: med to C=O-grupper og et nitrogenatom med ledig elektronpar. Molekylet er dessuten svært polart, så det slipper plata bare en liten del av tida.' },
    { q: 'Hvordan kan du få alle flekkene til å vandre lenger?', a: 'Bruk et mer polart løpemiddel, for eksempel etyletanoat med litt metanol. Da konkurrerer løpemiddelet bedre om plassene på silikagelen.' },
    { q: 'Hvorfor må flekkene settes over væskenivået?', a: 'Står de under, løser stoffene seg rett ut i løpemiddelet, og det blir ikke noe igjen på plata.' },
    { q: 'Er dette et bevis på at det er paracetamol i tabletten?', a: 'Nei, men det er et sterkt tegn. To ulike stoffer kan ha samme Rf i ett løpemiddel. Du kan teste i et løpemiddel til, eller sammenlikne IR-spektrene.' },
  ],
  feilkilder: [
    'For store flekker smelter sammen eller får en hale.',
    'Uten lokk er ikke lufta i kammeret mettet, og fronten blir skjev og langsom.',
    'Fronten ble ikke merket med en gang.',
    'Fingeravtrykk på plata tar opp UV-lys og kan likne på flekker.',
  ],
  relatert: ['papirkromatografi', 'aspirin', 'omkrystallisering-smeltepunkt'],
};

// ================================================================ E30

const ALPLASS: [number, number] = [-0.4, 0.18], BLANKPLASS: [number, number] = [-0.4, 0.24];
/** Tørk strimmelen og vei den på analysevekta med lukket dør. */
const veiStrimmel = (navn: string): Action[] => [
  { a: 'kamera', mot: 'vekt', avstand: 0.6, vinkel: [4, 14] }, sett('vekt', 'dor', true), { a: 'plasser', id: 'al', i: 'vekt' }, sett('vekt', 'dor', false), { a: 'vent', s: 8, fart: 2 }, les('vekt', navn),
  sett('vekt', 'dor', true), { a: 'løsne', id: 'al', til: ALPLASS }, sett('vekt', 'dor', false),
];
const lesStrom = (min: number): Action[] => [{ a: 'vent', til: viser('klokke', 60 * min, 1e6), maks: 1200 }, les('ampere', `Strøm etter ${min} min`)];
const ANODISERING: Forsok = {
  id: 'anodisering-aluminium',
  tittel: 'Anodisering og farging av aluminium',
  niva: 'kjemi2', tema: 'Elektrokjemi og metaller',
  ingress: 'Dyrk et oksidlag på aluminium med strøm, regn ut hvor tykt det er, og farg metallet for godt.',
  minutter: 120, vanskelighet: 2,
  hensikt: 'Lage et tykt oksidlag på aluminium, regne ut tykkelsen med Faradays lov, og farge laget.',
  bakgrunn: [
    'Aluminium har fra naturen et oksidlag på noen få nanometer. Laget er tett, og derfor ruster ikke aluminium bort selv om metallet er svært uedelt.',
    'Er aluminiumet anode i svovelsyre, vokser laget til 5–30 µm, tusen ganger tykkere. Vannet gir oksygenet, og aluminiumet gir elektronene.',
    'Oksidet blir fullt av fine porer, for syra løser litt av det mens det vokser. Porene lar strømmen gå videre, og de kan fylles med fargestoff.',
    'Når laget kokes i vann, dannes det et vannholdig oksid som tar større plass og tetter porene. Da sitter fargen fast. Metoden heter også eloksering og brukes på vindusrammer, kjeler og telefoner.',
  ],
  utstyr: [
    { type: 'begerglass', navn: 'Begerglass, 250 mL, til lut, syre, skyllevann, fargebad og kokende vann', antall: 5 },
    { type: 'elektrode', navn: 'Aluminiumsstrimler (2) og karbonstav (1)', antall: 3 },
    { type: 'stromforsyning', navn: 'Strømforsyning, 12 V' },
    { type: 'multimeter', navn: 'Multimeter' },
    { type: 'varmeplate', navn: 'Varmeplate' },
    { type: 'temperatursensor', navn: 'Digital temperatursensor' },
    { type: 'stoppeklokke', navn: 'Stoppeklokke' },
    { type: 'analysevekt', navn: 'Analysevekt som viser 0,001 g' },
  ],
  dessuten: ['3 ledninger med krokodilleklemmer', 'Tørkepapir'],
  kjemikalier: [
    { hva: { sub: 'NaOH', M: 1, mL: 180 }, navn: 'Natriumhydroksid, NaOH, 1,0 mol/L', mengde: '180 mL til rensing' },
    { hva: { sub: 'H2SO4', M: 2, mL: 200 }, navn: 'Svovelsyre, H₂SO₄, 2,0 mol/L', mengde: '200 mL' },
    { hva: { sub: 'alizaringult_pulver', g: 0.18 }, navn: 'Alizaringult til fargebadet, 1 g/L i vann', mengde: '0,18 g i 180 mL vann på 65 °C' },
    { hva: { sub: 'H2O', mL: 560 }, navn: 'Destillert vann', mengde: '180 mL til skylling, 180 mL til fargebadet og 200 mL til koking' },
  ],
  hms: {
    tekst: [
      'Bruk vernebriller og hansker. Lut på 1 mol/L og svovelsyre på 2 mol/L er etsende. Skyll straks med mye vann ved søl.',
      'Arbeid i avtrekk. Ved karbonstaven dannes det hydrogen, som er brannfarlig, og boblene river med seg en fin tåke av syre. Dekk glasset med et papir.',
      'Slå av strømforsyningen før du rører klemmene eller strimmelen.',
      // Indikatorløsningen har 150 g etanol per liter. 15 % etanol har flammepunkt rundt 40 °C, så den kan ikke stå på ei varm plate.
      'Fargebadet skal være fargepulver løst i vann. Indikatorløsninger inneholder etanol og kan ta fyr på varmeplata.',
      'Kokende vann og varmt fargebad gir brannskader. Ta i den øverste, tørre enden når du løfter strimlene opp.',
    ],
    vernebriller: true, hansker: true, avtrekk: true,
    avfall: 'Svovelsyra og fargebadet samles og kan brukes igjen. Luten nøytraliseres før den helles i vasken.',
  },
  oppsett: [
    { a: 'ta-fram', type: 'analysevekt', id: 'vekt', at: [-0.76, -0.1] },
    { a: 'ta-fram', type: 'begerglass', id: 'lut', storrelse: '250', at: [-0.5, -0.14], etikett: 'NaOH 1 M', innhold: [{ sub: 'NaOH', M: 1, mL: 180 }] },
    { a: 'ta-fram', type: 'begerglass', id: 'skyll', storrelse: '250', at: [-0.39, -0.04], etikett: 'Skyllevann', innhold: [{ sub: 'H2O', mL: 180 }] },
    { a: 'ta-fram', type: 'begerglass', id: 'syre', storrelse: '250', at: [-0.2, -0.02], etikett: 'H₂SO₄ 2 M', innhold: [{ sub: 'H2SO4', M: 2, mL: 200 }] },
    { a: 'ta-fram', type: 'elektrode', id: 'al', state: { sub: 'Al' }, at: ALPLASS, etikett: 'Al 1' },
    { a: 'ta-fram', type: 'elektrode', id: 'blank', state: { sub: 'Al' }, at: BLANKPLASS, etikett: 'Al 2' },
    { a: 'ta-fram', type: 'elektrode', id: 'karbon', state: { sub: 'C' }, at: [-0.4, 0.3] },
    { a: 'ta-fram', type: 'stromforsyning', id: 'strom', at: [0.02, -0.19], state: { U: 0, Imaks: 1, pa: false } },
    { a: 'ta-fram', type: 'multimeter', id: 'ampere', at: [-0.04, 0.05], state: { modus: 'mA' }, etikett: 'mA' },
    { a: 'ta-fram', type: 'stoppeklokke', id: 'klokke', at: [0.06, 0.1] },
    { a: 'ta-fram', type: 'varmeplate', id: 'plate', at: [0.36, -0.08], state: { varme: 95, T: 95 } },
    { a: 'ta-fram', type: 'begerglass', id: 'farge', storrelse: '250', etikett: 'Fargebad', innhold: [{ sub: 'H2O', mL: 180, T: 65 }, { sub: 'alizaringult_pulver', g: 0.18, T: 65 }] }, { a: 'plasser', id: 'farge', i: 'plate' },
    { a: 'ta-fram', type: 'begerglass', id: 'kok', storrelse: '250', at: [0.6, 0.02], etikett: 'Vann', innhold: [{ sub: 'H2O', mL: 200, T: 80 }] },
    { a: 'ta-fram', type: 'temperatursensor', id: 'sensor', at: [0.2, 0.2] },
    { a: 'kamera', mot: ['vekt', 'syre', 'strom', 'kok'], vinkel: [0, 20] },
  ],
  steg: [
    {
      tekst: 'Rens begge aluminiumsstrimlene i luten i ett minutt, og skyll dem godt i vann. Tørk dem.',
      tips: 'Ikke ta på flatene etterpå. Fett fra fingrene gir flekker som ikke tar farge.',
      handlinger: [
        { a: 'kamera', mot: ['lut', 'skyll'], avstand: 0.42, vinkel: [4, 14] }, { a: 'plasser', id: 'al', i: 'lut' }, { a: 'plasser', id: 'blank', i: 'lut' }, { a: 'vent', s: 60, fart: 6 },
        { a: 'plasser', id: 'al', i: 'skyll' }, { a: 'plasser', id: 'blank', i: 'skyll' }, { a: 'vent', s: 10, fart: 3 }, { a: 'løsne', id: 'al', til: ALPLASS }, { a: 'løsne', id: 'blank', til: BLANKPLASS }, { a: 'tørk', id: 'al' }, { a: 'tørk', id: 'blank' },
      ],
      observer: 'Etter en stund bobler det av hydrogen fra metallet. Luten har løst opp oksidlaget og begynner på aluminiumet. Overflaten blir matt.',
    },
    {
      tekst: 'Vei strimmel 1 på analysevekta. Strimmel 2 skal ikke anodiseres. Den er kontrollen.',
      handlinger: veiStrimmel('Strimmel 1 før'),
      observer: 'Strimmelen veier 4,050 g.',
    },
    {
      tekst: 'Sett strimmel 1 og karbonstaven i svovelsyra uten at de rører hverandre. Koble strimmelen til pluss gjennom amperemeteret og karbonstaven til minus.',
      tips: 'Pluss på aluminiumet gjør det til anode, og det er der det blir oksidert. Kobler du motsatt, dannes det bare hydrogen på strimmelen.',
      handlinger: [
        { a: 'kamera', mot: ['syre', 'ampere', 'strom'], avstand: 0.62, vinkel: [2, 22] }, { a: 'plasser', id: 'al', i: 'syre' }, { a: 'plasser', id: 'karbon', i: 'syre' }, { a: 'plasser', id: 'sensor', i: 'syre' },
        led('strom.pluss', 'ampere.pluss'), led('ampere.minus', 'al.klemme'), led('karbon.klemme', 'strom.minus'), { a: 'vent', s: 5, fart: 2 }, les('sensor', 'Temperatur i syra før'),
      ],
      observer: 'Ingenting skjer før strømmen er på.',
      ferdig: og({ t: 'plassert', obj: 'al', i: 'syre' }, { t: 'plassert', obj: 'karbon', i: 'syre' }),
      forvent: [{ hva: 'Det går ikke strøm ennå', c: viser('ampere', -0.5, 0.5) }],
    },
    {
      tekst: 'Still inn 12 V, slå på strømmen, og start klokka. Les av strømmen hvert tiende minutt i 40 minutter.',
      tips: 'Bruk ventetiden til å regne ut hvor mye ladning som må til for å lage et lag på 8 µm.',
      handlinger: [
        sett('strom', 'U', 12), sett('strom', 'pa', true), { a: 'nullstill', id: 'klokke' }, sett('klokke', 'gar', true), { a: 'kamera', mot: 'syre', avstand: 0.34, vinkel: [6, 10] }, { a: 'vent', s: 8, fart: 1 },
        { a: 'kamera', mot: ['syre', 'ampere', 'klokke'], avstand: 0.5, vinkel: [2, 24] },
        ...[1, 10, 20, 30, 40].flatMap(lesStrom), sett('strom', 'pa', false), sett('klokke', 'gar', false), les('sensor', 'Temperatur i syra etter'),
      ],
      observer: 'Karbonstaven bruser av hydrogen, men det er nesten ingen bobler på aluminiumet. Strømmen holder seg jevn på litt under 0,1 A, enda oksidet er en isolator. Den slipper fram gjennom porene.',
      ferdig: og(hendt('elektrode:H+/H2:red', 'syre'), viser('klokke', 2340, 1e6), tilstand('strom', 'pa', false)),
      forvent: [
        { hva: 'Det er dannet 0,36–0,44 mmol aluminiumoksid', c: felt('al', 'belegg.Al2O3', 0.00036, 0.00044) },
        { hva: 'Syra er blitt 1–6 °C varmere', c: temp('syre', 20.5, 26) },
      ],
    },
    {
      tekst: 'Koble fra strimmelen, skyll den i vann, tørk den og vei den igjen.',
      handlinger: [
        { a: 'koble-fra', fra: 'al' }, { a: 'plasser', id: 'al', i: 'skyll' }, { a: 'vent', s: 10, fart: 3 }, { a: 'løsne', id: 'al', til: ALPLASS }, { a: 'tørk', id: 'al' }, ...veiStrimmel('Strimmel 1 etter'),
        { a: 'kamera', mot: ['al', 'blank'], avstand: 0.3, vinkel: [0, 50] }, { a: 'vent', s: 3, fart: 1 },
      ],
      observer: 'Den delen som sto i syra, er gråere og mattere. Strimmelen er blitt 18 mg tyngre.',
    },
    {
      tekst: 'Mål at fargebadet holder omtrent 65 °C. Sett begge strimlene i fargebadet i 10 minutter, og skyll dem etterpå.',
      tips: 'I varmt bad går fargestoffet fortere inn i porene. Over 80 °C begynner porene å tette seg, og da slipper det ikke inn.',
      handlinger: [
        { a: 'plasser', id: 'sensor', i: 'farge' }, { a: 'kamera', mot: ['farge', 'plate'], avstand: 0.42, vinkel: [6, 14] }, { a: 'vent', s: 15, fart: 5 }, les('sensor', 'Temperatur i fargebadet'),
        { a: 'plasser', id: 'al', i: 'farge' }, { a: 'plasser', id: 'blank', i: 'farge' }, { a: 'vent', s: 600 },
        { a: 'plasser', id: 'al', i: 'skyll' }, { a: 'plasser', id: 'blank', i: 'skyll' }, { a: 'vent', s: 15, fart: 3 }, { a: 'løsne', id: 'al', til: ALPLASS }, { a: 'løsne', id: 'blank', til: BLANKPLASS },
        { a: 'kamera', mot: ['al', 'blank'], avstand: 0.3, vinkel: [0, 50] }, { a: 'vent', s: 4, fart: 1 },
      ],
      observer: 'Den anodiserte strimmelen er blitt gul der den sto i syra. Kontrollen er like blank som før, for fargen har ikke noe å feste seg i.',
      ferdig: felt('al', 'farget.2', 0, 0.25),
      forvent: [
        { hva: 'Fargebadet holder 60–72 °C', c: temp('farge', 60, 72) },
        { hva: 'Strimmel 1 er gul: Den sender tilbake mye rødt og lite blått lys', c: og(felt('al', 'farget.0', 0.35), felt('al', 'farget.2', 0, 0.2)) },
        { hva: 'Strimmel 2 har ikke tatt farge', c: tilstand('blank', 'farget', undefined) },
      ],
    },
    {
      tekst: 'Bytt fargebadet med begerglasset med vann, og varm til det nesten koker. Kok strimmel 1 i 10 minutter. Skyll den, og gni den med et papir.',
      tips: 'Kokingen må komme etter fargingen. Gjør du det motsatt, er porene tette.',
      handlinger: [
        { a: 'løsne', id: 'sensor', til: [0.2, 0.2] }, { a: 'løsne', id: 'farge', til: [0.6, 0.16] }, { a: 'plasser', id: 'kok', i: 'plate' }, { a: 'plasser', id: 'sensor', i: 'kok' }, sett('plate', 'varme', 300),
        { a: 'kamera', mot: ['kok', 'plate'], avstand: 0.42, vinkel: [6, 14] }, { a: 'vent', til: { t: 'temp', obj: 'kok', op: '>', C: 97 }, maks: 2400 }, sett('plate', 'varme', 150),
        { a: 'plasser', id: 'al', i: 'kok' }, { a: 'vent', s: 600 }, les('sensor', 'Temperatur i kokevannet'), sett('plate', 'varme', 0),
        { a: 'plasser', id: 'al', i: 'skyll' }, { a: 'vent', s: 10, fart: 3 }, { a: 'løsne', id: 'al', til: ALPLASS }, { a: 'kamera', mot: ['al', 'blank'], avstand: 0.3, vinkel: [0, 50] }, { a: 'tørk', id: 'al', gni: true }, { a: 'vent', s: 4, fart: 1 },
      ],
      observer: 'Vannet blir nesten ikke farget, og fargen lar seg ikke gni av. Porene er tette.',
      ferdig: felt('al', 'eloks.tett', 0.85),
      forvent: [
        { hva: 'Porene er tettet', c: felt('al', 'eloks.tett', 0.9) },
        { hva: 'Vannet er omtrent 95–100 °C', c: temp('kok', 90, 100.8) },
      ],
    },
  ],
  resultat: [
    'Strømmen var 0,0935 A i 2400 s. Ladningen er Q = I · t = 0,0935 A · 2400 s = 224 C.',
    'Hver Al₂O₃ trenger seks elektroner: n(Al₂O₃) = Q/(6F) = 224 C / (6 · 96 485 C/mol) = 3,88 · 10⁻⁴ mol. Det er 3,88 · 10⁻⁴ mol · 101,96 g/mol = 39,5 mg.',
    'Strimmelen sto 4,9 cm nede i syra, og arealet med begge sidene er 15,7 cm². Vi regner med at det porøse laget har tetthet 3,0 g/cm³. Tykkelsen er 0,0395 g / (15,7 cm² · 3,0 g/cm³) = 8,4 · 10⁻⁴ cm = 8,4 µm.',
    'Bare oksygenet kommer i tillegg: 3 · 16,00 g/mol · 3,88 · 10⁻⁴ mol = 18,6 mg. Vekta viste 18 mg mer enn før.',
    'Bransjen har en tommelfingerregel: tid i minutter = 3,12 · tykkelse i µm / strømtetthet i A/dm². Vi hadde 0,0935 A / 0,157 dm² = 0,60 A/dm². Da skal laget være 40 · 0,60 / 3,12 = 7,7 µm. Regelen tar med at syra løser opp litt av laget.',
  ],
  ligninger: ['Anode: 2Al(s) + 3H₂O(l) → Al₂O₃(s) + 6H⁺(aq) + 6e⁻', 'Katode: 2H⁺(aq) + 2e⁻ → H₂(g)', 'Tetting: Al₂O₃(s) + H₂O(l) → 2AlO(OH)(s)'],
  sporsmal: [
    { q: 'Hvorfor blir strimmelen tyngre når den oksideres?', a: 'Aluminiumet forsvinner ikke. Det blir sittende som oksid, og oksygen fra vannet kommer i tillegg.' },
    { q: 'Hvorfor bruker vi svovelsyre og ikke saltsyre?', a: 'Kloridioner ødelegger oksidlaget. Da løses metallet opp i små groper i stedet for å få et jevnt lag.' },
    { q: 'Hvorfor må fargen inn før kokingen?', a: 'Kokingen tetter porene. Etterpå er det ingen vei inn for fargestoffet.' },
    { q: 'Aluminiumoksid er en isolator. Hvorfor går det likevel strøm hele tiden?', a: 'Porene når nesten helt ned til metallet, og de er fulle av syre som leder. Bare et svært tynt lag i bunnen av porene skiller syra fra metallet.' },
    { q: 'Hvor lang tid trenger du for et lag på 20 µm med den samme strømmen?', a: 'Tykkelsen øker like mye hvert minutt. 40 min · 20 / 8,4 = 95 min.' },
  ],
  feilkilder: [
    'Dårlig kontakt i klemmene gir for liten strøm, og fettflekker tar ikke farge.',
    'Syra løser litt av oksidet mens det vokser, mest når den er varmere enn 25 °C. Da blir masseøkningen mindre enn den du regner ut.',
    'Tykkelsen avhenger av tettheten til laget. 3,0 g/cm³ er et anslag, for laget er porøst.',
    'Begge sidene og kantene av strimmelen må regnes med i arealet.',
  ],
  relatert: ['elektroplettering', 'korrosjon', 'daniell-celle'],
};

export const KJEMI2_C: Forsok[] = [WINKLER, PEROKSID, NERNST, BRENSELCELLE, BLYAKKUMULATOR, OMKRYSTALLISERING, TLC, FARTSLOV, INDIKATOR, ANODISERING];
