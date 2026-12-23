/**
 * Varer fra kjøkkenet, badet, boden og apoteket. Innhold og styrke er typiske verdier fra varedeklarasjoner, Matvaretabellen,
 * preparatomtaler og sikkerhetsdatablad, avrundet. Der merkene er ulike, er den vanligste typen valgt.
 */
import type { Substance } from '../../types.ts';
import { fast, vaeske, type Vare } from './organisk/vare.ts';

type Deler = Vare['deler'];
/** Tørr væske: vannfri blanding av oljer og løsemidler. */
const oljeaktig = ({ deler, tetthet = 1, ...v }: Vare): Substance => ({ formula: '', synonymer: [], ghs: [], fase: 'l', klasse: ['husholdning'], paaHylla: true, ...v, former: [], tetthet, blanding: { per: 'L', tetthet, deler } });

/** Rent, tregt materiale: løser seg ikke, og formelen er et gjennomsnitt av innholdet. */
const stoff = (id: string, navn: string, trivial: string[], farge: string, tetthet: number, formula: string, Hf: number, beskrivelse: string, mer: Partial<Substance> = {}): Substance => ({
  id, formula, navn, trivial, synonymer: [], fase: 's', tetthet, Hf, klasse: ['husholdning'], former: ['biter'], farge, ghs: [], beskrivelse, paaHylla: true, ...mer,
});

interface Mat extends Omit<Vare, 'deler' | 'beskrivelse'> {
  beskrivelse: string;
  /** Gram kjente stoffer per 100 g. Resten er planterester, vann og fett som ikke gjør noe. */
  deler?: Deler;
  /** Vann per glukoseenhet i resten: 0 er tørt, 30 er 85 % vann. */
  vann?: number;
  /** Tørr og fet mat brenner; resten har da omtrent samme brennverdi som nøtter. */
  fet?: boolean;
  brenner?: Substance['brenner'];
  smp?: number;
}
/** Mat og andre varer der det meste er tregt materiale. Gir varen og den indre delen, som ikke står i skapet. */
const mat = ({ deler = [], vann = 0, fet, brenner, smp, ...v }: Mat): Substance[] => {
  const former = v.former ?? ['biter', 'pulver'], rest = +(100 - deler.reduce((s, d) => s + (d.g ?? 0), 0)).toFixed(6), id = v.id + '_masse';
  return [
    fast({ ...v, former, deler: [{ sub: id, g: rest }, ...deler] }),
    {
      id, navn: v.navn, trivial: [], synonymer: [], fase: 's', tetthet: v.tetthet ?? 1, klasse: ['biomolekyl'], former, farge: v.farge, ghs: [], paaHylla: false,
      formula: fet ? 'C10H18O4' : vann ? `C6H10O5·${vann}H2O` : 'C6H10O5', Hf: fet ? -1000 : +(-963 - 285.83 * vann).toFixed(1),
      ...(brenner ? { brenner } : fet ? { brenner: { Tign: 380, flamme: 'gul og sotende' } } : vann ? {} : { brenner: { Tign: 300, flamme: 'gul' } }), ...(smp !== undefined ? { smp, dHfus: fet ? 12 : 9 } : {}),
      beskrivelse: `Det meste av innholdet i ${v.navn}. Løser seg ikke i vann.`,
    },
  ];
};
/** Malt krydder: tørre, luftige planterester som flyter på vann. */
const krydder = (id: string, navn: string, trivial: string[], engelsk: string, farge: string, tekst: string, deler: Deler = []): Substance[] =>
  mat({ id, navn, trivial, synonymer: [engelsk], farge, tetthet: 0.9, former: ['pulver'], romvekt: 0.45, brenner: { Tign: 250, flamme: 'gul' }, deler, beskrivelse: `${tekst} Løser seg ikke i vann.` });

const brus = (id: string, navn: string, trivial: string[], synonymer: string[], farge: string, sukker: number, deler: Deler, beskrivelse: string): Substance =>
  vaeske({ id, navn, trivial, synonymer, farge, tetthet: +(1 + sukker * 3.9e-4).toFixed(3), deler: [...(sukker ? [{ sub: 'sakkarose', g: sukker }] : []), ...deler, { sub: 'CO2', g: 6.5 }], beskrivelse });

const tablett = (id: string, navn: string, trivial: string[], stykk: number, deler: Deler, beskrivelse: string, mer: Partial<Substance> = {}): Substance =>
  fast({ id, navn: /tablett/.test(navn) ? navn : `${navn} (tablett)`, trivial, deler, beskrivelse, stykk, farge: '#ffffff', tetthet: 1.35, former: ['biter', 'pulver'], ...mer });

const ETSER: Partial<Substance> = { ghs: ['GHS05'], H: ['H314'], signal: 'Fare' }, OYE: Partial<Substance> = { ghs: ['GHS07'], H: ['H319'], signal: 'Advarsel' }, BRANN: Partial<Substance> = { ghs: ['GHS02', 'GHS07'], H: ['H225', 'H319'], signal: 'Fare' };

// prettier-ignore
export const VARER: Substance[] = [
  // ---------------------------------------------------------------- salt og sukker
  fast({
    id: 'jodert_salt', navn: 'jodert salt', trivial: ['jodert bordsalt'], synonymer: ['iodized salt', 'iodised salt'], farge: '#ffffff', tetthet: 2.16, former: ['krystaller'], romvekt: 1.2,
    deler: [{ sub: 'NaCl', g: 99.9974 }, { sub: 'KI', g: 0.0026 }],
    beskrivelse: 'Bordsalt med 20 mg jod per kilo, tilsatt som kaliumjodid. Det er for lite til å gi farge med stivelse.',
  }),
  fast({
    id: 'veisalt', navn: 'veisalt', trivial: ['strøsalt'], synonymer: ['road salt', 'rock salt'], farge: '#e9e8e4', tetthet: 2.16, former: ['granulat'], romvekt: 1.15,
    deler: [{ sub: 'NaCl', g: 99.5 }, { sub: 'CaSO4_2H2O', g: 0.5 }],
    beskrivelse: 'Grovt natriumklorid, over 99 % rent. Senker frysepunktet til vann, så isen smelter.',
  }),
  fast({
    id: 'mineralsalt', navn: 'mineralsalt', trivial: ['seltin'], synonymer: ['low sodium salt'], farge: '#ffffff', tetthet: 2, former: ['krystaller'], romvekt: 1.1,
    deler: [{ sub: 'NaCl', g: 50 }, { sub: 'KCl', g: 40 }, { sub: 'MgSO4_7H2O', g: 10 }],
    beskrivelse: 'Bordsalt der halvparten av natriumkloridet er byttet med kaliumklorid og magnesiumsulfat.',
  }),
  fast({
    id: 'nitrittsalt', navn: 'nitrittsalt (0,6 %)', trivial: ['pøkelsalt'], synonymer: ['curing salt'], farge: '#ffffff', tetthet: 2.16, former: ['krystaller'], romvekt: 1.2,
    deler: [{ sub: 'NaCl', g: 99.4 }, { sub: 'NaNO2', g: 0.6 }],
    beskrivelse: 'Koksalt med 0,6 % natriumnitritt. Brukes i spekemat og pølser, der nitritten hindrer bakterier og gir rosa farge.',
  }),
  fast({
    id: 'badesalt', navn: 'badesalt', trivial: ['fotbadsalt'], synonymer: ['bath salt'], farge: '#ffffff', tetthet: 2, former: ['krystaller'],
    deler: [{ sub: 'NaCl', g: 70 }, { sub: 'MgSO4_7H2O', g: 28 }, { sub: 'NaHCO3', g: 2 }],
    beskrivelse: 'Grove krystaller av koksalt og bittersalt med litt natron. Løser seg i badevannet.',
  }),
  vaeske({
    id: 'fysiologisk_saltvann', navn: 'fysiologisk saltvann (0,9 %)', trivial: ['fysiologisk saltvannsløsning', 'linsevæske', 'nesespray', 'saltvannsspray'], synonymer: ['saltvannsløsning', 'saline solution'], farge: '#ffffff', tetthet: 1.005,
    deler: [{ sub: 'NaCl', g: 9 }],
    beskrivelse: 'Koksalt i vann med samme saltstyrke som kroppsvæskene, 0,15 mol/L. Brukes til sårskylling, kontaktlinser og nesespray.',
  }),
  vaeske({
    id: 'saltlake', navn: 'saltlake (20 %)', trivial: ['lake'], synonymer: ['brine'], farge: '#ffffff', tetthet: 1.148,
    deler: [{ sub: 'NaCl', g: 229.6 }],
    beskrivelse: 'Sterk koksaltløsning, omtrent 3,9 mol/L. Et rått egg og en potet flyter i den, og den fryser først ved −16 °C.',
  }),
  fast({
    id: 'sukkerbit', navn: 'sukkerbit', trivial: ['sukkerbiter', 'raffinade'], synonymer: ['sugar cube'], farge: '#ffffff', tetthet: 1.59, former: ['biter'], stykk: 2.5, romvekt: 0.7,
    deler: [{ sub: 'sakkarose', g: 100, form: 'biter' }],
    beskrivelse: 'Presset sukker, omtrent 2,5 g per bit. Løser seg saktere enn strøsukker, og brenner bare med litt aske på.',
  }),
  fast({
    id: 'brunt_sukker', navn: 'brunt sukker', trivial: ['brun farin', 'muscovadosukker'], synonymer: ['brown sugar', 'demerarasukker'], farge: '#b98550', tetthet: 1.57, former: ['krystaller'], romvekt: 0.85,
    deler: [{ sub: 'sakkarose', g: 95.85, form: 'krystaller' }, { sub: 'sukkerkulor', g: 0.15, form: 'belegg', paa: 'sakkarose' }, { sub: 'glukose', g: 2 }, { sub: 'fruktose', g: 2 }],
    beskrivelse: 'Sukker med 3–5 % melasse, som gir brun farge og karamellsmak. Løser seg som vanlig sukker og gir en gulbrun løsning.',
  }),
  fast({
    id: 'syltesukker', navn: 'syltesukker', trivial: ['gelesukker'], synonymer: ['jam sugar'], farge: '#ffffff', tetthet: 1.58, former: ['krystaller'], romvekt: 0.88,
    deler: [{ sub: 'sakkarose', g: 98 }, { sub: 'sitronsyre', g: 0.7 }, { sub: 'gummi_arabicum', g: 1.3, form: 'pulver' }],
    beskrivelse: 'Sukker med sitronsyre og omtrent 1 % pektin, som får syltetøy til å stivne. Pektinet er her regnet som en annen plantegummi.',
  }),
  fast({
    id: 'vaniljesukker', navn: 'vaniljesukker', trivial: ['vaniljinsukker'], synonymer: ['vanilla sugar'], farge: '#fffdf6', tetthet: 1.58, former: ['pulver'], romvekt: 0.7,
    deler: [{ sub: 'sakkarose', g: 98 }, { sub: 'vanillin', g: 2 }],
    beskrivelse: 'Finmalt sukker med 2 % vanillin.',
  }),
  // Hf og smeltepunkt: CRC Handbook. Oppløsningen tar 23 kJ/mol fra vannet, og derfor kjennes sukkeret kjølig på tunga
  {
    id: 'erytritol', formula: 'C4H10O4', navn: 'butan-1,2,3,4-tetrol', trivial: ['erytritol', 'sukrin', 'sukrin gold'], synonymer: ['erythritol', 'E968', 'steviastrø'], cas: '149-32-6',
    fase: 's', tetthet: 1.45, smp: 121, Hf: -910.4, dHfus: 42, klasse: ['organisk', 'husholdning'], former: ['krystaller', 'pulver'], farge: '#ffffff',
    aq: { stoich: { erytritol: 1 }, s: [[10, 36], [20, 49], [30, 70], [40, 97], [60, 185]] }, ghs: [],
    beskrivelse: 'Hvite krystaller med søt smak og nesten ingen kalorier. Vannet blir merkbart kaldere når det løser seg.', paaHylla: true,
  },
  {
    id: 'xylitol', formula: 'C5H12O5', navn: 'pentan-1,2,3,4,5-pentol', trivial: ['xylitol', 'bjørkesukker'], synonymer: ['E967'], cas: '87-99-0',
    fase: 's', tetthet: 1.52, smp: 93, Hf: -1118.5, dHfus: 37.4, klasse: ['organisk', 'husholdning'], former: ['krystaller', 'pulver'], farge: '#ffffff',
    aq: { stoich: { xylitol: 1 }, s: [[10, 138], [20, 168], [30, 217], [40, 292], [50, 400]] }, ghs: [],
    beskrivelse: 'Hvitt søtstoff i tyggegummi og pastiller. Tar varme fra vannet når det løser seg, så det kjennes kjølig i munnen.', paaHylla: true,
  },
  vaeske({
    id: 'sukkervann', navn: 'sukkervann (10 %)', trivial: ['sukkerlake'], synonymer: ['sugar water'], farge: '#ffffff', tetthet: 1.038,
    deler: [{ sub: 'sakkarose', g: 103.8 }],
    beskrivelse: 'Sukker løst i vann, 10 g per 100 g løsning. Leder ikke strøm bedre enn rent vann.',
  }),
  vaeske({
    id: 'sirup', navn: 'lys sirup', trivial: ['sirup', 'sukkersirup'], synonymer: ['golden syrup', 'syrup'], farge: '#e3a63a', tetthet: 1.4,
    deler: [{ sub: 'sakkarose', g: 400 }, { sub: 'glukose', g: 300 }, { sub: 'fruktose', g: 420 }, { sub: 'sukkerkulor', g: 0.15 }, { sub: 'NaCl', g: 5 }],
    beskrivelse: 'Seig, gyllen væske med omtrent 80 % sukker. Tyngre enn vann, så den legger seg nederst.',
  }),
  vaeske({
    id: 'mork_sirup', navn: 'mørk sirup', trivial: ['melasse'], synonymer: ['treacle', 'molasses'], farge: '#3a1a08', tetthet: 1.4,
    deler: [{ sub: 'sakkarose', g: 430 }, { sub: 'glukose', g: 280 }, { sub: 'fruktose', g: 370 }, { sub: 'sukkerkulor', g: 12 }, { sub: 'KCl', g: 20 }],
    beskrivelse: 'Mørkebrun, seig sirup med omtrent 78 % sukker og salter fra sukkerroene.',
  }),
  vaeske({
    id: 'lonnesirup', navn: 'lønnesirup', trivial: [], synonymer: ['maple syrup', 'maple'], farge: '#b5701f', tetthet: 1.33,
    deler: [{ sub: 'sakkarose', g: 850 }, { sub: 'glukose', g: 10 }, { sub: 'fruktose', g: 10 }, { sub: 'sukkerkulor', g: 0.25 }, { sub: 'eplesyre', g: 0.8 }, { sub: 'KOH', g: 0.6 }],
    beskrivelse: 'Innkokt saft av sukkerlønn, omtrent to tredeler sakkarose i vann.',
  }),
  // ---------------------------------------------------------------- mel, gryn og bakst
  ...mat({
    id: 'hvetemel', navn: 'hvetemel', trivial: ['mel', 'siktet hvetemel', 'speltmel', 'bakemel'], synonymer: ['wheat flour', 'flour', 'byggmel'], farge: '#f7f1e1', tetthet: 1.45, former: ['pulver'], romvekt: 0.6,
    deler: [{ sub: 'stivelse', g: 72 }, { sub: 'sakkarose', g: 1 }, { sub: 'proteinsalt', g: 0.8 }, { sub: 'proteinsyre', g: 0.3 }],
    beskrivelse: 'Fint, gulhvitt pulver med omtrent 70 % stivelse, 10 % protein og 14 % vann. Blir blåsvart med jod og tykner når det kokes i vann.',
  }),
  ...mat({
    id: 'grovt_mel', navn: 'grovt mel', trivial: ['rugmel', 'sammalt mel', 'sammalt hvete'], synonymer: ['whole wheat flour', 'rye flour'], farge: '#c9ae86', tetthet: 1.4, former: ['pulver'], romvekt: 0.55,
    deler: [{ sub: 'stivelse', g: 60 }, { sub: 'sakkarose', g: 1 }, { sub: 'proteinsalt', g: 1.3 }, { sub: 'proteinsyre', g: 0.5 }],
    beskrivelse: 'Mel der skallet på kornet er med. Har omtrent 60 % stivelse og mer fiber enn siktet mel, og blir blåsvart med jod.',
  }),
  ...mat({
    id: 'semulegryn', navn: 'semulegryn', trivial: ['semule', 'couscous'], synonymer: ['semolina'], farge: '#f3e2ae', tetthet: 1.45, former: ['granulat'], romvekt: 0.7,
    deler: [{ sub: 'stivelse', g: 70 }],
    beskrivelse: 'Grovmalt durumhvete med omtrent 70 % stivelse og 11 % protein. Sveller i varmt vann og blir blåsvart med jod.',
  }),
  ...mat({
    id: 'byggryn', navn: 'byggryn', trivial: ['byggkorn', 'perlebygg', 'bygg'], synonymer: ['barley', 'pearl barley'], farge: '#e6d3a8', tetthet: 1.4, former: ['biter'], romvekt: 0.8,
    deler: [{ sub: 'stivelse', g: 62, form: 'biter' }],
    beskrivelse: 'Korn av bygg med omtrent 62 % stivelse. Jod farger snittflatene blåsvarte. Spirende bygg er malt, som brukes til øl.',
  }),
  ...mat({
    id: 'havregrot', navn: 'havregrøt', trivial: ['grøt'], synonymer: ['porridge', 'oatmeal'], farge: '#d9c9a4', tetthet: 1.05, former: ['klump'], vann: 116,
    deler: [{ sub: 'stivelse', g: 9 }, { sub: 'NaCl', g: 0.5 }],
    beskrivelse: 'Havregryn kokt i vann, omtrent 84 % vann og 9 % stivelse. Stivelsen har svelt og holder på vannet. Blir blåsvart med jod.',
  }),
  ...mat({
    id: 'havregryn', navn: 'havregryn', trivial: ['havre', 'lettkokte havregryn'], synonymer: ['oats', 'rolled oats'], farge: '#e3d3ae', tetthet: 1.3, romvekt: 0.35,
    deler: [{ sub: 'stivelse', g: 58, form: 'biter' }],
    beskrivelse: 'Valsede korn med omtrent 58 % stivelse, 13 % protein og litt fett. Jod farger grynene blåsvarte.',
  }),
  ...mat({
    id: 'ris', navn: 'ris', trivial: ['riskorn', 'ukokt ris'], synonymer: ['rice'], farge: '#f7f4ea', tetthet: 1.45, former: ['biter'], romvekt: 0.85,
    deler: [{ sub: 'stivelse', g: 78, form: 'biter' }],
    beskrivelse: 'Tørre korn med omtrent 78 % stivelse. Jod farger dem blåsvarte, og kokevannet blir hvitt av stivelse.',
  }),
  ...mat({
    id: 'pasta', navn: 'pasta (tørr)', trivial: ['spagetti', 'makaroni', 'nudler', 'spaghetti'], synonymer: ['macaroni'], farge: '#ecd58c', tetthet: 1.45, former: ['biter'], romvekt: 0.4,
    deler: [{ sub: 'stivelse', g: 70, form: 'biter' }],
    beskrivelse: 'Tørket deig av hvete med omtrent 70 % stivelse. Brenner med gul flamme når den er tørr.',
  }),
  ...mat({
    id: 'brod', navn: 'brød', trivial: ['brødskive', 'loff', 'brødsmuler', 'brødbit', 'kneipp'], synonymer: ['bread'], farge: '#c99a5e', tetthet: 0.35, former: ['biter'], romvekt: 0.25, stykk: 35, brenner: { Tign: 350, flamme: 'gul' },
    deler: [{ sub: 'stivelse', g: 45, form: 'biter' }, { sub: 'NaCl', g: 1 }], vann: 5,
    beskrivelse: 'Stekt gjærdeig med omtrent 45 % stivelse og 37 % vann. Jod farger skiva blåsvart. Ei skive veier omtrent 35 g.',
  }),
  ...mat({
    id: 'kake', navn: 'kake', trivial: ['formkake', 'muffins', 'kakebit'], synonymer: ['cake'], farge: '#d9a860', tetthet: 0.45, former: ['biter'], romvekt: 0.35, stykk: 60, vann: 8,
    deler: [{ sub: 'stivelse', g: 20, form: 'biter' }, { sub: 'sakkarose', g: 28, form: 'biter' }, { sub: 'NaCl', g: 0.5 }],
    beskrivelse: 'Formkake med omtrent 28 % sukker, 20 % stivelse og 25 % vann. Smulene blir blåsvarte med jod.',
  }),
  ...mat({
    id: 'knekkebrod', navn: 'knekkebrød', trivial: ['kjeks', 'kavring'], synonymer: ['crispbread', 'biscuit'], farge: '#b98a55', tetthet: 0.45, former: ['biter'], romvekt: 0.25, stykk: 12,
    deler: [{ sub: 'stivelse', g: 58, form: 'biter' }, { sub: 'NaCl', g: 1 }],
    beskrivelse: 'Tørt, sprøtt brød med omtrent 58 % stivelse. Brenner godt, og kan brukes til å måle energien i mat.',
  }),
  ...mat({
    id: 'potetgull', navn: 'potetgull', trivial: ['potetchips', 'chips', 'potetskruer', 'ostepop'], synonymer: ['crisps', 'potato chips'], farge: '#e6bb52', tetthet: 0.6, former: ['biter'], romvekt: 0.1, stykk: 2, fet: true,
    deler: [{ sub: 'stivelse', g: 50, form: 'biter' }, { sub: 'NaCl', g: 1.4 }],
    beskrivelse: 'Tynne, stekte potetskiver med omtrent 33 % fett, 50 % stivelse og 1,4 % salt. Fettet gjør at de brenner lenge med gul flamme.',
  }),
  // ---------------------------------------------------------------- sjokolade, godteri og nøtter
  ...mat({
    id: 'kakao', navn: 'kakaopulver', trivial: ['kakao', 'bakekakao'], synonymer: ['cocoa', 'cocoa powder'], farge: '#5c331d', tetthet: 1.3, former: ['pulver'], romvekt: 0.45,
    beskrivelse: 'Brunt pulver av malte kakaobønner uten det meste av fettet. Løser seg ikke, men svever i vann og melk og farger dem brune.',
  }),
  ...mat({
    id: 'sjokolade', navn: 'melkesjokolade', trivial: ['sjokolade', 'freia melkesjokolade', 'kvikk lunsj', 'sjokoladebit', 'sjokoladepålegg'], synonymer: ['chocolate', 'milk chocolate', 'nugatti'], farge: '#7a4526', tetthet: 1.3, former: ['biter'], stykk: 5, fet: true, smp: 32,
    beskrivelse: 'Lysebrun blanding av sukker, kakaosmør, melk og kakao. Kakaosmøret smelter ved 32–34 °C, like under kroppstemperaturen.',
  }),
  ...mat({
    id: 'mork_sjokolade', navn: 'mørk sjokolade', trivial: ['kokesjokolade', 'blokksjokolade'], synonymer: ['dark chocolate'], farge: '#3d2013', tetthet: 1.3, former: ['biter'], stykk: 5, fet: true, smp: 34,
    beskrivelse: 'Mørkebrun blanding av kakaomasse og sukker. Smelter ved omtrent 34 °C.',
  }),
  fast({
    id: 'sukkertoy', navn: 'sukkertøy', trivial: ['drops', 'godteri', 'karamell'], synonymer: ['candy', 'hard candy'], farge: '#d8323a', tetthet: 1.5, former: ['biter'], stykk: 4,
    deler: [{ sub: 'sakkarose', g: 63.98, form: 'biter' }, { sub: 'glukose', g: 35 }, { sub: 'sitronsyre', g: 1 }, { sub: 'allurarodt', g: 0.02, form: 'belegg', paa: 'sakkarose' }],
    beskrivelse: 'Hardt kokt sukker og glukose med litt sitronsyre og rødt fargestoff. Løser seg langsomt i vann og karamelliserer når det varmes.',
  }),
  fast({
    id: 'seigmann', navn: 'seigmann', trivial: ['seigmenn', 'vingummi', 'gummibjørn', 'gelégodteri'], synonymer: ['gummy bear', 'jelly baby'], farge: '#e0a53a', tetthet: 1.35, former: ['biter'], stykk: 5,
    deler: [{ sub: 'sakkarose', g: 54.9, form: 'biter' }, { sub: 'glukose', g: 36 }, { sub: 'gelatin', g: 8, form: 'biter' }, { sub: 'sitronsyre', g: 1 }, { sub: 'tartrazin', g: 0.1, form: 'belegg', paa: 'sakkarose' }],
    beskrivelse: 'Seigt godteri av sukker, glukose og gelatin. Smelter bort i varmt vann og brenner voldsomt i smeltet kaliumklorat.',
  }),
  ...mat({
    id: 'lakris', navn: 'salt lakris', trivial: ['lakris', 'salmiakkpastill', 'tyrkisk pepper', 'lakrisbåt'], synonymer: ['liquorice', 'licorice'], farge: '#1c1512', tetthet: 1.35, former: ['biter'], stykk: 3,
    deler: [{ sub: 'sakkarose', g: 45 }, { sub: 'NH4Cl', g: 5 }],
    beskrivelse: 'Svart godteri med lakrisrot, sukker og 2–8 % salmiakk (ammoniumklorid). Lukter ammoniakk når det får lut på seg.',
  }),
  ...mat({
    id: 'tyggegummi', navn: 'tyggegummi', trivial: ['tyggis', 'stimorol'], synonymer: ['chewing gum'], farge: '#f4f5f2', tetthet: 1.2, former: ['biter'], stykk: 1.4, brenner: { Tign: 380, flamme: 'gul og sotende' },
    deler: [{ sub: 'xylitol', g: 64 }, { sub: 'mentol', g: 1 }],
    beskrivelse: 'Seig, uløselig gummimasse med omtrent 65 % xylitol og mentol. Søtstoffet løser seg ut, og gummien blir igjen.',
  }),
  ...mat({
    id: 'marsipan', navn: 'marsipan', trivial: ['mandelmasse'], synonymer: ['marzipan'], farge: '#f0e0bc', tetthet: 1.35, former: ['klump'], fet: true,
    deler: [{ sub: 'sakkarose', g: 48, form: 'pulver' }],
    beskrivelse: 'Malte mandler og melis i omtrent like deler. Sukkeret løser seg i vann, mandlene blir igjen.',
  }),
  ...mat({
    id: 'mandler', navn: 'mandler', trivial: ['mandel', 'nøtter', 'nøtt', 'valnøtt', 'hasselnøtt'], synonymer: ['almonds', 'nuts'], farge: '#a8713f', tetthet: 1.05, former: ['biter'], romvekt: 0.6, stykk: 1.2, fet: true,
    beskrivelse: 'Nøtter med omtrent 50 % fett og 20 % protein. Brenner lenge med gul, sotende flamme og gir omtrent 25 kJ per gram.',
  }),
  ...mat({
    id: 'peanotter', navn: 'peanøtter', trivial: ['peanøtt', 'jordnøtt', 'saltede peanøtter', 'cashewnøtt'], synonymer: ['peanut', 'peanuts'], farge: '#d9b27a', tetthet: 1.05, former: ['biter'], romvekt: 0.6, stykk: 0.7, fet: true,
    beskrivelse: 'Nøtter med omtrent 48 % fett. En tent peanøtt varmer vannet i et reagensrør, og slik kan man måle energien i mat.',
  }),
  ...mat({
    id: 'peanottsmor', navn: 'peanøttsmør', trivial: [], synonymer: ['peanut butter'], farge: '#b57d40', tetthet: 1.08, former: ['klump'], fet: true,
    beskrivelse: 'Seig, brun masse av malte peanøtter med omtrent halvparten fett.',
  }),
  ...mat({
    id: 'kokosmasse', navn: 'kokosmasse', trivial: ['revet kokos', 'kokos'], synonymer: ['desiccated coconut'], farge: '#fbf8f0', tetthet: 0.95, former: ['biter'], romvekt: 0.35, fet: true,
    beskrivelse: 'Tørket og revet kokosnøtt med omtrent 65 % fett.',
  }),
  ...mat({
    id: 'popkorn', navn: 'popkorn', trivial: ['popcorn'], synonymer: [], farge: '#fbf3d6', tetthet: 0.2, former: ['biter'], romvekt: 0.03, stykk: 0.15,
    deler: [{ sub: 'stivelse', g: 60, form: 'biter' }],
    beskrivelse: 'Maiskorn som er sprengt av vanndamp. Skummet er mest stivelse og blir blåsvart med jod.',
  }),
  // ---------------------------------------------------------------- frukt og grønt
  ...mat({
    id: 'banan', navn: 'banan', trivial: ['bananskive', 'bananbit'], synonymer: ['banana'], farge: '#f1e2a4', tetthet: 0.95, former: ['biter'], stykk: 120, vann: 27, beskrivelse: 'Frukt med omtrent 75 % vann og 20 % sukker og stivelse, bundet i cellene. En skrelt banan veier rundt 120 g.' }),
  ...mat({
    id: 'eple', navn: 'eple', trivial: ['epler', 'eplebit', 'eplebåt', 'pære'], synonymer: ['apple'], farge: '#efe3b6', tetthet: 0.85, former: ['biter'], stykk: 150, vann: 53, beskrivelse: 'Frukt med omtrent 85 % vann, 11 % sukker og litt eplesyre, bundet i cellene. Lettere enn vann, så den flyter.' }),
  ...mat({
    id: 'rosiner', navn: 'rosiner', trivial: ['rosin', 'tørket frukt'], synonymer: ['raisins'], farge: '#3b1e1c', tetthet: 1.35, former: ['biter'], romvekt: 0.6, stykk: 0.5, vann: 2, beskrivelse: 'Tørkede druer med omtrent 70 % sukker innenfor skallet.' }),
  ...mat({
    id: 'lok', navn: 'løk', trivial: ['gul løk', 'rødløk', 'løkbit'], synonymer: ['onion'], farge: '#f3ecd2', tetthet: 0.95, former: ['biter'], stykk: 100, vann: 70, beskrivelse: 'Grønnsak med omtrent 90 % vann. Svovelstoffene som gir lukt og tårer, er ikke med her.' }),
  ...mat({
    id: 'hvitlok', navn: 'hvitløk', trivial: ['hvitløksfedd', 'hvitløkfedd', 'hvitløkbåt', 'hvitløksbåt'], synonymer: ['garlic'], farge: '#f7f1df', tetthet: 1.05, former: ['biter'], stykk: 4, vann: 15, beskrivelse: 'Fedd av hvitløk med omtrent 60 % vann. Lukten kommer av svovelforbindelser, som ikke er med her.' }),
  ...mat({
    id: 'agurk', navn: 'agurk', trivial: ['agurkskive', 'slangeagurk'], synonymer: ['cucumber'], farge: '#bcd68a', tetthet: 0.96, former: ['biter'], vann: 200, beskrivelse: 'Grønnsak med omtrent 96 % vann.' }),
  ...mat({
    id: 'kal', navn: 'kål', trivial: ['hvitkål', 'blomkål', 'kålblad'], synonymer: ['cabbage', 'white cabbage'], farge: '#dfe8bd', tetthet: 0.95, former: ['biter'], vann: 85, beskrivelse: 'Grønnsak med omtrent 92 % vann. Lys kål har ikke fargestoffet som gjør rødkål til en indikator.' }),
  ...mat({
    id: 'gulrot', navn: 'gulrot', trivial: ['gulrøtter', 'gulrotbit', 'gulrotskive'], synonymer: ['carrot'], farge: '#ec7f2a', tetthet: 1.04, former: ['biter'], stykk: 80, vann: 178, deler: [{ sub: 'sakkarose', g: 4 }, { sub: 'glukose', g: 1.5 }, { sub: 'fruktose', g: 1.5 }, { sub: 'betakaroten', g: 0.008 }],
    beskrivelse: 'Grønnsak med omtrent 88 % vann og 7 % sukker. Fargen er betakaroten, som løser seg i olje og ikke i vann.',
  }),
  ...mat({
    id: 'spinat', navn: 'spinat', trivial: ['spinatblad', 'grønne blader', 'gress', 'løvblad'], synonymer: ['spinach'], farge: '#3f7a2c', tetthet: 0.95, former: ['biter'], vann: 95, deler: [{ sub: 'klorofyll', g: 0.1 }, { sub: 'lutein', g: 0.02 }, { sub: 'betakaroten', g: 0.006 }],
    beskrivelse: 'Grønne blader med omtrent 91 % vann. Aceton eller sprit trekker ut klorofyll og karoten, som kan skilles med kromatografi.' }),
  // ---------------------------------------------------------------- egg, fett og pålegg
  // Skall 10 %, hvite 60 % og plomme 30 % av vekta. Innmaten er lukket inne til skallet er borte
  ...mat({
    id: 'kjottdeig', navn: 'kjøttdeig', trivial: ['karbonadedeig', 'kjøtt', 'biff', 'kjøttbit'], synonymer: ['minced meat', 'meat'], farge: '#b0423c', tetthet: 1.05, former: ['klump', 'biter'], vann: 17,
    beskrivelse: 'Malt storfekjøtt med omtrent 65 % vann, 18 % protein og 14 % fett. Myoglobin gir den røde fargen.',
  }),
  ...mat({
    id: 'laks', navn: 'laks', trivial: ['laksefilet', 'fiskebit', 'fiskefilet'], synonymer: ['salmon'], farge: '#f08a62', tetthet: 1.05, former: ['biter'], vann: 18,
    beskrivelse: 'Fiskefilet med omtrent 66 % vann, 20 % protein og 13 % fett. Fargen er astaxantin.',
  }),
  ...mat({
    id: 'egg', navn: 'egg', trivial: ['helt egg', 'rått egg', 'kokt egg', 'hønseegg', 'hardkokt egg'], synonymer: ['whole egg', 'boiled egg'], farge: '#e9cfae', tetthet: 1.06, former: ['biter'], stykk: 60, vann: 28,
    deler: [{ sub: 'CaCO3', g: 10, form: 'plate' }],
    beskrivelse: 'Et egg på omtrent 60 g, der skallet er 6 g kalsiumkarbonat. Eddik bruser og løser skallet på et døgn, så bare hinnen er igjen. Bruk eggehvite eller eggeplomme når egget skal være knekt.',
  }),
  vaeske({
    id: 'eggeplomme', navn: 'eggeplomme (rå)', trivial: ['plomme'], synonymer: ['egg yolk', 'yolk'], farge: '#f0a81c', tetthet: 1.03,
    deler: [{ sub: 'protein', g: 135 }, { sub: 'proteinsalt', g: 30 }, { sub: 'melkefett', g: 230 }, { sub: 'lecitin', g: 90 }, { sub: 'karotenemulsjon', g: 0.6 }, { sub: 'NaCl', g: 2 }],
    beskrivelse: 'Tykk, gul emulsjon med omtrent 32 % fett og 16 % protein i vann. Lecitinet i plommen holder på fettdråpene, og proteinet stivner ved omtrent 68 °C.',
  }),
  stoff('margarin', 'margarin', ['stekemargarin', 'melange', 'bremykt', 'soft flora', 'plantemargarin'], '#f8e595', 0.92, 'C51H96O6', -2180, 'Gult fett av planteoljer som smelter ved omtrent 35 °C. Regnes her som rent fett. Ekte margarin har også 16–40 % vann.',
    { klasse: ['organisk', 'husholdning'], former: ['klump', 'biter'], smp: 35, dHfus: 60, org: 'fri', brenner: { Tign: 400, flamme: 'gul og sotende', flammepunkt: 280 }, synonymer: ['margarine'], romvekt: 0.9 }),
  stoff('kokosfett', 'kokosfett', ['kokosolje', 'delfiafett', 'delfia', 'kokosnøttolje'], '#fdfdf8', 0.92, 'C39H74O6', -1850, 'Hvitt fett, mest av laurinsyre. Smelter allerede ved 24 °C til en klar olje, så det er flytende på en varm dag.',
    { klasse: ['organisk', 'husholdning'], former: ['klump', 'biter'], smp: 24, dHfus: 70, org: 'fri', brenner: { Tign: 380, flamme: 'gul og sotende', flammepunkt: 270 }, synonymer: ['coconut oil'], romvekt: 0.9 }),
  stoff('smult', 'smult', ['svinefett', 'ister', 'andefett'], '#fcfaf1', 0.92, 'C53H100O6', -2250, 'Hvitt svinefett som smelter ved omtrent 38 °C. Brukes til steking og smultringer.',
    { klasse: ['organisk', 'husholdning'], former: ['klump', 'biter'], smp: 38, dHfus: 60, org: 'fri', brenner: { Tign: 400, flamme: 'gul og sotende', flammepunkt: 280 }, synonymer: ['lard'], romvekt: 0.9 }),
  oljeaktig({ id: 'tran', navn: 'tran', trivial: ['møllers tran', 'torskeleverolje', 'fiskeolje', 'omega-3-olje'], synonymer: ['cod liver oil', 'fish oil'], farge: '#f0d47a', tetthet: 0.922, deler: [{ sub: 'triolein', g: 921.9992 }, { sub: 'betakaroten', g: 0.0008 }],
    beskrivelse: 'Lysegul olje fra torskelever med umettede fettsyrer og A- og D-vitamin. Vitaminene er for små mengder til å merkes. Blander seg ikke med vann.' }),
  oljeaktig({ id: 'linolje', navn: 'linolje', trivial: ['kokt linolje', 'rå linolje', 'treolje'], synonymer: ['linseed oil'], farge: '#d9a23a', tetthet: 0.93, deler: [{ sub: 'triolein', g: 929.994 }, { sub: 'betakaroten', g: 0.006 }],
    beskrivelse: 'Gul olje av linfrø med mange dobbeltbindinger. Tørker langsomt til en hard film i luft, men det tar dager.' }),
  vaeske({
    id: 'majones', navn: 'majones', trivial: ['ekte majones', 'remulade'], synonymer: ['mayonnaise', 'mayo'], farge: '#f8efc8', tetthet: 0.94,
    deler: [{ sub: 'melkefett', g: 735 }, { sub: 'lecitin', g: 6 }, { sub: 'proteinsalt', g: 2 }, { sub: 'etansyre', g: 5 }, { sub: 'NaCl', g: 8 }, { sub: 'sakkarose', g: 12 }, { sub: 'karotenemulsjon', g: 0.006 }],
    beskrivelse: 'Tykk emulsjon med omtrent 78 % olje fordelt som små dråper i eddik og vann. Eggeplomme holder på dråpene. pH ca. 3,8.',
  }),
  vaeske({
    id: 'yoghurt', navn: 'yoghurt (naturell)', trivial: ['naturell yoghurt', 'jogurt', 'yogurt'], synonymer: ['yoghurt naturell'], farge: '#fefcf3', tetthet: 1.035,
    deler: [{ sub: 'kasein', g: 30, form: 'bunnfall' }, { sub: 'laktose', g: 38 }, { sub: 'melkesyre', g: 10 }, { sub: 'NaOH', g: 2.45 }, { sub: 'proteinsalt', g: 9 }, { sub: 'melkefett', g: 33 }, { sub: 'KCl', g: 1 }, { sub: 'CaCl2', g: 0.9 }],
    beskrivelse: 'Tykk, syrnet melk. Bakterier har laget melkesyre av laktosen, så kaseinet har stivnet. pH ca. 4,3. Bruser litt med natron.',
  }),
  ...mat({
    id: 'brunost', navn: 'brunost', trivial: ['geitost', 'gudbrandsdalsost', 'prim', 'mysost'], synonymer: ['brown cheese'], farge: '#a5693a', tetthet: 1.2, former: ['biter'], fet: true,
    beskrivelse: 'Innkokt myse med omtrent 40 % laktose og 30 % fett. Fargen kommer av at melkesukker og protein bruner når mysa kokes.',
  }),
  vaeske({
    id: 'syltetoy', navn: 'syltetøy', trivial: ['jordbærsyltetøy', 'bringebærsyltetøy', 'rørte bær'], synonymer: ['jam'], farge: '#8f1a26', tetthet: 1.2, klasse: ['indikator', 'husholdning'],
    deler: [{ sub: 'baerantocyanin_pulver', g: 0.4 }, { sub: 'flavonoid_pulver', g: 0.04 }, { sub: 'sakkarose', g: 300 }, { sub: 'glukose', g: 100 }, { sub: 'fruktose', g: 100 }, { sub: 'sitronsyre', g: 9 }, { sub: 'KOH', g: 1.2 }],
    beskrivelse: 'Bær kokt med omtrent 45 % sukker. Fargestoffene i røde bær er røde i syre og blålilla i base. pH ca. 3,2.',
  }),
  vaeske({
    id: 'soyasaus', navn: 'soyasaus', trivial: ['soya', 'kinasoya'], synonymer: ['soy sauce'], farge: '#24110a', tetthet: 1.17,
    deler: [{ sub: 'NaCl', g: 165 }, { sub: 'sukkerkulor', g: 14 }, { sub: 'natriumglutamat', g: 15 }, { sub: 'glukose', g: 25 }, { sub: 'melkesyre', g: 9 }, { sub: 'KOH', g: 4 }, { sub: 'etanol', g: 18 }],
    beskrivelse: 'Mørkebrun, gjæret saus med omtrent 15 % salt og smaksstoffet glutamat. Leder strøm godt. pH ca. 4,8.',
  }),
  ...mat({
    id: 'buljong', navn: 'buljongterning', trivial: ['buljong', 'buljongpulver'], synonymer: ['stock cube', 'bouillon cube'], farge: '#b98d4c', tetthet: 1.6, former: ['biter', 'pulver'], stykk: 10,
    deler: [{ sub: 'NaCl', g: 55 }, { sub: 'natriumglutamat', g: 15 }, { sub: 'sakkarose', g: 5 }, { sub: 'sukkerkulor', g: 0.5 }],
    beskrivelse: 'Presset terning på 10 g med over halvparten salt, glutamat, fett og krydder. Gir en gulbrun, salt væske i varmt vann.',
  }),
  // Aminosyresammensetning som et utsnitt på 24 rester av kollagen. Løser seg først over ca. 35 °C
  {
    id: 'gelatin', formula: 'C102H151N31O39', navn: 'gelatin', trivial: ['gelatinplater', 'gelatinplate', 'gelatinpulver', 'husblas'], synonymer: ['gelatine'], cas: '9000-70-8', fase: 's', tetthet: 1.35, Hf: -12600,
    klasse: ['biomolekyl', 'husholdning'], former: ['pulver', 'plate', 'biter'], farge: '#f3e8c4', stykk: 1.7, aq: { stoich: { gelatin: 1 }, s: [[0, 0.02], [25, 0.1], [32, 1], [40, 25], [60, 45]], dH: 0, feller: false, k: 0.02 }, ghs: [],
    beskrivelse: 'Protein kokt ut av skinn og bein. Sveller i kaldt vann og løser seg i varmt. En plate veier 1,7 g.', paaHylla: true,
  },
  // ---------------------------------------------------------------- krydder
  ...krydder('pepper', 'pepper', ['sort pepper', 'svart pepper', 'malt pepper', 'pepperkorn', 'kvernet pepper'], 'black pepper', '#4b3b2c', 'Gråbrune korn som flyter på vann.'),
  ...krydder('kanel', 'kanel', ['malt kanel', 'kanelstang', 'kanelpulver'], 'cinnamon', '#a0602f', 'Brunt pulver av bark. Lukten kommer av kanelaldehyd.'),
  ...krydder('nellik', 'nellik', ['malt nellik', 'nellikspiker'], 'cloves', '#54301f', 'Brune, tørkede blomsterknopper. Lukten kommer av eugenol.'),
  ...krydder('paprikapulver', 'paprikapulver', ['paprika', 'paprikakrydder', 'røkt paprika'], 'paprika powder', '#b8391a', 'Rødt pulver av tørket paprika, farget av karotenoider.', [{ sub: 'betakaroten', g: 0.2 }]),
  ...krydder('chili', 'chilipulver', ['chili', 'kajennepepper', 'chilipepper'], 'chili powder', '#a62b16', 'Rødt pulver av tørket chili. Den brennende smaken kommer av kapsaicin.', [{ sub: 'betakaroten', g: 0.15 }]),
  ...krydder('kardemomme', 'kardemomme', ['malt kardemomme'], 'cardamom', '#a99a72', 'Grågult pulver av frø.'),
  ...krydder('ingefaer', 'ingefær', ['malt ingefær', 'ingefærpulver'], 'ginger', '#d8bd84', 'Lysebrunt pulver av tørket rot.'),
  ...krydder('muskat', 'muskat', ['muskatnøtt', 'malt muskat'], 'nutmeg', '#8b6139', 'Brunt pulver av en frøkjerne.'),
  ...krydder('timian', 'tørkede urter', ['timian', 'oregano', 'basilikum', 'laurbærblad', 'tørket timian', 'urtekrydder', 'rosmarin'], 'dried herbs', '#6a7240', 'Grågrønne, tørkede blader.'),
  ...krydder('karve', 'karve', ['karvefrø', 'spisskummen'], 'caraway', '#7c5a34', 'Brune, tørkede frukter med sterk lukt.'),
  ...krydder('tacokrydder', 'tacokrydder', ['krydderblanding', 'grillkrydder'], 'taco seasoning', '#b5532a', 'Krydderblanding med omtrent 20 % salt. Saltet løser seg, og resten blir liggende.', [{ sub: 'NaCl', g: 20 }]),
  vaeske({
    id: 'vaniljeekstrakt', navn: 'vaniljeekstrakt', trivial: ['vaniljeessens'], synonymer: ['vanilla extract'], farge: '#8a5a2a', tetthet: 0.955, ghs: ['GHS02'], H: ['H226'], signal: 'Advarsel',
    deler: [{ sub: 'etanol', g: 276 }, { sub: 'vanillin', g: 2 }, { sub: 'sukkerkulor', g: 0.35 }],
    beskrivelse: 'Brun løsning av vanillin og andre smaksstoffer i sprit og vann, 35 volumprosent alkohol.',
  }),
  ...krydder('vaniljestang', 'vaniljestang', ['vaniljefrø', 'vanilje'], 'vanilla bean', '#2d1a12', 'Mørkebrun, tørket frukt av en orkidé med omtrent 2 % vanillin.', [{ sub: 'vanillin', g: 2 }]),
  // ---------------------------------------------------------------- brus, kaffe, te og eddik
  brus('cola_uten_sukker', 'cola uten sukker', ['cola zero', 'pepsi max', 'coca-cola zero', 'cola light', 'pepsimax', 'sukkerfri cola'], ['diet coke', 'coke zero', 'cola uten sukker'], '#3a1a08', 0, [{ sub: 'H3PO4', g: 0.55 }, { sub: 'sitronsyre', g: 0.3 }, { sub: 'KOH', g: 0.15 }, { sub: 'koffein', g: 0.12 }, { sub: 'sukkerkulor', g: 0.8 }],
    'Mørkebrun brus med fosforsyre, koffein og karbondioksid. Søtstoffet er så lite at det ikke er med. Lettere enn vanlig cola fordi sukkeret mangler. pH ca. 2,8.'),
  brus('appelsinbrus', 'appelsinbrus', ['solo', 'fanta', 'oransje brus', 'mirinda'], ['orange soda'], '#f6951f', 97, [{ sub: 'sitronsyre', g: 2.6 }, { sub: 'Na3sitrat_2H2O', g: 0.4 }, { sub: 'askorbinsyre', g: 0.2 }, { sub: 'allurarodt', g: 0.0012 }, { sub: 'karotenemulsjon', g: 0.15 }],
    'Oransje, litt uklar brus med sukker, sitronsyre og karoten. pH ca. 2,9.'),
  brus('julebrus', 'julebrus', ['eventyrbrus', 'rød brus', 'bringebærbrus'], ['red soda'], '#a5381c', 95, [{ sub: 'sitronsyre', g: 2 }, { sub: 'Na3sitrat_2H2O', g: 0.4 }, { sub: 'sukkerkulor', g: 0.15 }, { sub: 'allurarodt', g: 0.006 }],
    'Rødbrun brus med sukker, sitronsyre og fargestoff. pH ca. 3.'),
  brus('energidrikk', 'energidrikk', ['red bull', 'redbull', 'monster'], ['energy drink'], '#e3b23c', 108, [{ sub: 'sitronsyre', g: 7 }, { sub: 'Na3sitrat_2H2O', g: 3 }, { sub: 'koffein', g: 0.32 }, { sub: 'sukkerkulor', g: 0.08 }],
    'Gyllen brus med 32 mg koffein per 100 mL, sukker, sitronsyre og taurin. pH ca. 3,4.'),
  vaeske({
    id: 'solbaersirup', navn: 'solbærsirup (ufortynnet)', trivial: ['solbærtoddy', 'saftkonsentrat', 'blandesaft'], synonymer: ['blackcurrant cordial', 'cordial'], farge: '#2c0818', tetthet: 1.23, klasse: ['indikator', 'husholdning'],
    deler: [{ sub: 'baerantocyanin_pulver', g: 2 }, { sub: 'flavonoid_pulver', g: 0.16 }, { sub: 'sakkarose', g: 300 }, { sub: 'glukose', g: 130 }, { sub: 'fruktose', g: 130 }, { sub: 'sitronsyre', g: 28 }, { sub: 'askorbinsyre', g: 1 }, { sub: 'KOH', g: 2.5 }],
    beskrivelse: 'Mørk, tykk saft med omtrent 45 % sukker. Blandes med fem deler vann til drikkeklar saft. Skifter farge med pH som rødkål.',
  }),
  ...mat({
    id: 'kaffe_pulver', navn: 'malt kaffe', trivial: ['friele', 'kaffepulver', 'kaffegrut', 'friele frokostkaffe', 'kokmalt kaffe', 'kaffebønner'], synonymer: ['ground coffee', 'evergood'], farge: '#3f2413', tetthet: 0.95, former: ['pulver'], romvekt: 0.35,
    deler: [{ sub: 'sukkerkulor', g: 10 }, { sub: 'polyfenolbrun', g: 1.5 }, { sub: 'gallussyre', g: 0.83 }, { sub: 'koffein', g: 1.1 }, { sub: 'K2CO3', g: 0.37 }],
    beskrivelse: 'Brente og malte kaffebønner. Vann trekker ut omtrent 15 % av vekta, resten er grut. 60 g per liter er vanlig styrke.',
  }),
  fast({
    id: 'pulverkaffe', navn: 'pulverkaffe', trivial: ['nescafé', 'nescafe', 'instantkaffe'], synonymer: ['instant coffee'], farge: '#4a2a14', tetthet: 1, former: ['granulat', 'pulver'], romvekt: 0.25,
    deler: [{ sub: 'sukkerkulor', g: 46 }, { sub: 'dekstrin', g: 37.7 }, { sub: 'polyfenolbrun', g: 7 }, { sub: 'gallussyre', g: 3.8 }, { sub: 'koffein', g: 3.8 }, { sub: 'K2CO3', g: 1.7 }],
    beskrivelse: 'Tørket kaffe som løser seg helt i vann. 2 g holder til en kopp.',
  }),
  ...mat({
    id: 'te_pulver', navn: 'teblader', trivial: ['tepose', 'teposer', 'tørr te', 'løste'], synonymer: ['tea bag', 'tea leaves'], farge: '#33201a', tetthet: 1.1, former: ['pulver', 'biter'], romvekt: 0.35, stykk: 2,
    deler: [{ sub: 'polyfenolbrun', g: 0.6 }, { sub: 'gallussyre', g: 6 }, { sub: 'koffein', g: 2 }, { sub: 'K2CO3', g: 2.28 }],
    beskrivelse: 'Tørkede, gjærede blader, 2 g i en pose. Vann trekker ut garvestoffer og koffein. Garvestoffene gir blåsvart farge med jernsalter.',
  }),
  vaeske({
    id: 'limejuice', navn: 'limejuice', trivial: ['limesaft', 'lime'], synonymer: ['lime juice'], farge: '#e4eab0', tetthet: 1.03,
    deler: [{ sub: 'sitronsyre', g: 55 }, { sub: 'eplesyre', g: 2.5 }, { sub: 'askorbinsyre', g: 0.3 }, { sub: 'fruktose', g: 6 }, { sub: 'glukose', g: 6 }, { sub: 'KOH', g: 2.5 }, { sub: 'karotenemulsjon', g: 0.008 }],
    beskrivelse: 'Blekt gulgrønn, svært sur saft med 5–6 % sitronsyre. pH ca. 2,2.',
  }),
  vaeske({
    id: 'eplecidereddik', navn: 'eplecidereddik (5 %)', trivial: ['eplesidereddik', 'sidereddik'], synonymer: ['apple cider vinegar'], farge: '#e8c070', tetthet: 1.01,
    deler: [{ sub: 'etansyre', g: 50.5 }, { sub: 'eplesyre', g: 1.5 }, { sub: 'KOH', g: 1 }, { sub: 'sukkerkulor', g: 0.07 }],
    beskrivelse: 'Gyllen eddik av gjæret eplesaft med 5 % etansyre, ca. 0,84 mol/L.',
  }),
  vaeske({
    id: 'hvitvinseddik', navn: 'hvitvinseddik (6 %)', trivial: ['vineddik', 'riseddik'], synonymer: ['white wine vinegar'], farge: '#f6edc4', tetthet: 1.01,
    deler: [{ sub: 'etansyre', g: 60.6 }, { sub: 'vinsyre', g: 1.5 }, { sub: 'KOH', g: 0.6 }, { sub: 'sukkerkulor', g: 0.04 }],
    beskrivelse: 'Lysegul eddik av hvitvin med 6 % etansyre, ca. 1,0 mol/L.',
  }),
  vaeske({
    id: 'rodvinseddik', navn: 'rødvinseddik (6 %)', trivial: [], synonymer: ['red wine vinegar'], farge: '#9c3a3a', tetthet: 1.01, klasse: ['indikator', 'husholdning'],
    deler: [{ sub: 'etansyre', g: 60.6 }, { sub: 'vinsyre', g: 1.5 }, { sub: 'KOH', g: 0.6 }, { sub: 'baerantocyanin_pulver', g: 0.05 }, { sub: 'sukkerkulor', g: 0.05 }],
    beskrivelse: 'Rød eddik av rødvin med 6 % etansyre, ca. 1,0 mol/L. Fargen blir blågrønn i base.',
  }),
  vaeske({
    id: 'balsamico', navn: 'balsamicoeddik (6 %)', trivial: ['balsamico', 'balsamisk eddik'], synonymer: ['balsamic vinegar'], farge: '#2a120a', tetthet: 1.09,
    deler: [{ sub: 'etansyre', g: 65 }, { sub: 'glukose', g: 85 }, { sub: 'fruktose', g: 85 }, { sub: 'vinsyre', g: 3 }, { sub: 'KOH', g: 1.5 }, { sub: 'sukkerkulor', g: 6 }],
    beskrivelse: 'Mørkebrun, søt eddik med 6 % etansyre og omtrent 16 % sukker.',
  }),
  // ---------------------------------------------------------------- vask og rengjøring
  vaeske({
    id: 'handsape', navn: 'håndsåpe (flytende)', trivial: ['flytende såpe', 'flytende håndsåpe', 'dusjsåpe', 'dusjgelé'], synonymer: ['hand soap', 'liquid soap', 'shower gel'], farge: '#fbfaf4', tetthet: 1.02,
    deler: [{ sub: 'natriumdodekylsulfat', g: 100 }, { sub: 'NaCl', g: 15 }, { sub: 'glyserol', g: 20 }, { sub: 'sitronsyre', g: 0.5 }, { sub: 'Na3sitrat_2H2O', g: 3 }],
    beskrivelse: 'Seig, klar såpe med omtrent 10 % tensid og litt glyserol. pH ca. 5,5, omtrent som huden, så hardt vann og syre ødelegger den ikke.',
  }),
  // Skolens såpeløsning er ekte såpe, ikke syntetisk tensid, for den skal vise forskjellen på hardt og bløtt vann.
  vaeske({
    id: 'sapelosning', navn: 'såpeløsning (1 %)', trivial: ['såpeløsning'], synonymer: ['soap solution'], farge: '#fbf8ea', tetthet: 1,
    deler: [{ sub: 'natriumoleat', g: 10 }],
    beskrivelse: 'Ekte såpe, natriumsaltet av en fettsyre, løst i vann. Skummer i bløtt vann. I hardt vann faller det ut kalksåpe, og i syre skilles fettsyra ut. pH ca. 9.',
  }),
  vaeske({
    id: 'sapevann', navn: 'såpevann', trivial: ['såpevatn', 'oppvaskvann', 'vaskevann'], synonymer: ['soapy water'], farge: '#ffffff', tetthet: 0.999,
    deler: [{ sub: 'natriumdodekylsulfat', g: 4 }, { sub: 'NaCl', g: 0.3 }],
    beskrivelse: 'Litt oppvaskmiddel i vann, omtrent 0,4 % tensid. Skummer når det ristes og løser fettflekker.',
  }),
  vaeske({
    id: 'sjampo', navn: 'sjampo', trivial: ['hårsjampo', 'shampo', 'shampoo', 'define', 'bilsjampo', 'bilshampoo'], synonymer: ['hair shampoo'], farge: '#f6ecc6', tetthet: 1.03,
    deler: [{ sub: 'natriumdodekylsulfat', g: 130 }, { sub: 'NaCl', g: 12 }, { sub: 'glyserol', g: 10 }, { sub: 'sitronsyre', g: 0.8 }, { sub: 'Na3sitrat_2H2O', g: 2.5 }],
    beskrivelse: 'Seig såpe med omtrent 13 % tensid i vann. pH ca. 5,5. Skummer kraftig.',
  }),
  vaeske({
    id: 'balsam', navn: 'hårbalsam', trivial: ['balsam', 'hårkur'], synonymer: ['hair conditioner', 'conditioner'], farge: '#fbf7ee', tetthet: 0.99,
    deler: [{ sub: 'melkefett', g: 60 }, { sub: 'glyserol', g: 20 }, { sub: 'melkesyre', g: 1.5 }, { sub: 'NaOH', g: 0.3 }],
    beskrivelse: 'Hvit, tykk emulsjon av fettstoffer i vann. pH ca. 4. Skummer ikke. Tensidene i balsam er positivt ladd og er ikke med her.',
  }),
  vaeske({
    id: 'toymykner', navn: 'tøymykner', trivial: ['skyllemiddel', 'comfort'], synonymer: ['fabric softener'], farge: '#dcebf7', tetthet: 1,
    deler: [{ sub: 'melkefett', g: 60 }, { sub: 'briljantblatt', g: 0.0005 }, { sub: 'sitronsyre', g: 0.3 }],
    beskrivelse: 'Lyseblå, melkeaktig emulsjon av fettstoffer som legger seg på tøyet. pH ca. 3. Tensidene er positivt ladd og er ikke med her.',
  }),
  fast({
    id: 'vaskepulver', navn: 'vaskepulver', trivial: ['omo', 'blenda', 'ariel', 'tøyvaskepulver', 'blenda white', 'omo pulver'], synonymer: ['washing powder', 'laundry detergent'], farge: '#fbfbfb', tetthet: 2, former: ['granulat', 'pulver'], romvekt: 0.65, ...OYE,
    deler: [{ sub: 'Na2CO3', g: 20 }, { sub: 'NaHCO3', g: 9 }, { sub: 'Na2CO3_1.5H2O2', g: 14 }, { sub: 'natriumdodekylsulfat', g: 12 }, { sub: 'Na2SO4', g: 29 }, { sub: 'kaolinitt', g: 15, form: 'pulver' }, { sub: 'Na2SiO3', g: 1 }],
    beskrivelse: 'Hvite korn med soda, tensid, natriumsulfat og oksygenbleking av natriumperkarbonat. Et leirmineral tar opp kalken. Gir en basisk såpeløsning, pH ca. 10,5. Enzymene er ikke med.',
  }),
  vaeske({
    id: 'flytende_vaskemiddel', navn: 'flytende vaskemiddel', trivial: ['vaskemiddel', 'tøyvaskemiddel', 'milo', 'ullvaskemiddel', 'flytende omo'], synonymer: ['liquid detergent'], farge: '#bcdcf2', tetthet: 1.04, ...OYE,
    deler: [{ sub: 'natriumdodekylsulfat', g: 150 }, { sub: 'propan-1,2-diol', g: 50 }, { sub: 'etanol', g: 15 }, { sub: 'Na3sitrat_2H2O', g: 20 }, { sub: 'sitronsyre', g: 0.05 }, { sub: 'briljantblatt', g: 0.0006 }],
    beskrivelse: 'Lyseblå, seig væske med omtrent 15 % tensid og sitrat som binder kalk. Uten bleking. pH ca. 8.',
  }),
  vaeske({
    id: 'allrengjoring', navn: 'allrengjøringsmiddel', trivial: ['ajax', 'universalrengjøring', 'gulvvask', 'allrengjøring', 'gulvvaskemiddel'], synonymer: ['household cleaner'], farge: '#cfe9d2', tetthet: 1.01, ...OYE,
    deler: [{ sub: 'natriumdodekylsulfat', g: 40 }, { sub: 'Na2CO3', g: 5 }, { sub: 'etanol', g: 10 }, { sub: 'briljantblatt', g: 0.0004 }, { sub: 'tartrazin', g: 0.001 }],
    beskrivelse: 'Svakt grønn såpeløsning med omtrent 4 % tensid og litt soda. pH ca. 11.',
  }),
  fast({
    id: 'oppvasktablett', navn: 'oppvasktablett', trivial: ['oppvaskmaskintabletter', 'maskinoppvaskmiddel', 'finish', 'oppvasktabletter', 'sun tabletter', 'oppvaskmaskintablett', 'maskinoppvasktablett', 'oppvaskmaskinpulver'], synonymer: ['dishwasher tablet'], farge: '#eef4fb', tetthet: 1.6, former: ['biter', 'pulver'], stykk: 18, ...OYE,
    deler: [{ sub: 'Na3sitrat_2H2O', g: 35 }, { sub: 'Na2CO3', g: 27 }, { sub: 'NaHCO3', g: 11 }, { sub: 'Na2CO3_1.5H2O2', g: 15 }, { sub: 'Na2SO4', g: 8 }, { sub: 'Na2SiO3', g: 2 }, { sub: 'natriumdodekylsulfat', g: 1.999 }, { sub: 'briljantblatt', g: 0.001 }],
    beskrivelse: 'Presset tablett på omtrent 18 g med soda, natriumsitrat og oksygenbleking av natriumperkarbonat. Sterkt basisk i vann, pH ca. 10,5, og skummer lite.',
  }),
  fast({
    id: 'skurepulver', navn: 'skurepulver', trivial: [], synonymer: ['scouring powder'], farge: '#f7f7f3', tetthet: 2.5, former: ['pulver'], ...OYE,
    deler: [{ sub: 'CaCO3', g: 88, form: 'pulver' }, { sub: 'Na2CO3', g: 9 }, { sub: 'natriumdodekylsulfat', g: 3 }],
    beskrivelse: 'Hvitt pulver av finmalt kalk som sliper, med litt soda og tensid. Bruser med syre.',
  }),
  fast({
    id: 'malervask', navn: 'malervask (malerkrystaller)', trivial: ['malerkrystaller'], synonymer: ['sugar soap'], farge: '#ffffff', tetthet: 2.2, former: ['krystaller', 'pulver'], ghs: ['GHS05'], H: ['H315', 'H318'], signal: 'Fare',
    deler: [{ sub: 'Na2CO3', g: 75 }, { sub: 'Na2SiO3', g: 5 }, { sub: 'Na2SO4', g: 17 }, { sub: 'natriumdodekylsulfat', g: 3 }],
    beskrivelse: 'Hvite krystaller av soda og silikat som løser fett og matter ned gammel maling. Sterkt basisk, pH ca. 11,5.',
  }),
  vaeske({
    id: 'kalkfjerner', navn: 'kalkfjerner (10 % sitronsyre)', trivial: ['avkalker', 'kjelerens', 'kaffetrakterrens', 'descaler', 'flytende avkalkingsmiddel', 'viakal', 'glansemiddel'], synonymer: ['limescale remover', 'rinse aid'], farge: '#ffffff', tetthet: 1.04, ...OYE,
    deler: [{ sub: 'sitronsyre', g: 104 }, { sub: 'natriumdodekylsulfat', g: 5 }],
    beskrivelse: 'Klar, sur væske med omtrent 10 % sitronsyre og litt tensid. Løser kalk under brusing. Andre merker bruker eddiksyre, sulfaminsyre eller fosforsyre. pH ca. 1,8.',
  }),
  vaeske({
    id: 'baderomsrens', navn: 'baderomsrens (sur)', trivial: ['jif baderom', 'sur baderomsrens', 'baderomsspray', 'toalettand', 'cillit bang'], synonymer: ['bathroom cleaner'], farge: '#f3f7fb', tetthet: 1.02, ...OYE,
    deler: [{ sub: 'sitronsyre', g: 40 }, { sub: 'natriumdodekylsulfat', g: 20 }, { sub: 'NaOH', g: 2 }],
    beskrivelse: 'Sur såpeløsning med omtrent 4 % sitronsyre som løser kalk og såperester. pH ca. 2,3. Må ikke blandes med klorin.',
  }),
  // 9 g saltsyre per 100 g i Harpic Power Plus (sikkerhetsdatablad)
  vaeske({
    id: 'toalettrens', navn: 'toalettrens (9 % saltsyre)', trivial: ['wc-rens', 'harpic', 'toalettrensemiddel', 'klorfri toalettrens'], synonymer: ['toilet cleaner'], farge: '#5aa0dc', tetthet: 1.045, ghs: ['GHS05', 'GHS07'], H: ['H290', 'H314', 'H335'], signal: 'Fare',
    deler: [{ sub: 'HCl', g: 94 }, { sub: 'natriumdodekylsulfat', g: 10 }, { sub: 'briljantblatt', g: 0.03 }],
    beskrivelse: 'Blå, sterkt sur væske med omtrent 9 % saltsyre, 2,6 mol/L. Løser kalk og rust. Gir giftig klorgass hvis den blandes med klorin.',
  }),
  vaeske({
    id: 'vinduspuss', navn: 'vinduspuss', trivial: ['vindusvask', 'glassex', 'vindusvaskemiddel', 'glasspuss', 'windex'], synonymer: ['window cleaner', 'glass cleaner'], farge: '#d3e9fa', tetthet: 0.985,
    deler: [{ sub: 'propan-2-ol', g: 50 }, { sub: 'etanol', g: 40 }, { sub: 'natriumdodekylsulfat', g: 0.5 }, { sub: 'NH3', g: 1 }, { sub: 'briljantblatt', g: 0.0006 }],
    beskrivelse: 'Lyseblå blanding av vann og omtrent 10 % alkohol med litt tensid og ammoniakk. Fordamper uten å etterlate striper.',
  }),
  vaeske({
    id: 'ovnsrens', navn: 'ovnsrens (4 % lut)', trivial: ['ovnrens', 'grillrens', 'stekeovnsrens'], synonymer: ['oven cleaner'], farge: '#f5efdc', tetthet: 1.05, ...ETSER,
    deler: [{ sub: 'NaOH', g: 42 }, { sub: 'natriumdodekylsulfat', g: 15 }, { sub: 'propan-1,2-diol', g: 30 }],
    beskrivelse: 'Etsende skum med omtrent 4 % natriumhydroksid, 1 mol/L. Luten gjør innbrent fett om til såpe.',
  }),
  vaeske({
    id: 'plumbo_flytende', navn: 'flytende avløpsåpner (15 % lut)', trivial: ['plumbo flytende', 'flytende plumbo', 'mudin flytende'], synonymer: ['liquid drain cleaner'], farge: '#fbf7e6', tetthet: 1.164, ...ETSER,
    deler: [{ sub: 'NaOH', g: 175 }, { sub: 'natriumdodekylsulfat', g: 5 }],
    beskrivelse: 'Tykk, sterkt etsende natronlut, omtrent 4,4 mol/L. Løser fett og hår i avløp.',
  }),
  // ---------------------------------------------------------------- hygiene og hud
  vaeske({
    id: 'tannkrem', navn: 'tannkrem', trivial: ['solidox', 'colgate', 'zendium', 'tannpasta', 'fluortannkrem', 'fluortannpasta', 'sensodyne', 'pepsodent'], synonymer: ['toothpaste'], farge: '#fbfcfc', tetthet: 1.35,
    deler: [{ sub: 'H2SiO3', g: 250, form: 'bunnfall' }, { sub: 'TiO2', g: 5, form: 'pulver' }, { sub: 'glyserol', g: 480 }, { sub: 'natriumdodekylsulfat', g: 20 }, { sub: 'NaF', g: 4.3 }, { sub: 'Na2HPO4', g: 2 }, { sub: 'NaH2PO4_H2O', g: 1.2 }],
    beskrivelse: 'Hvit pasta av finmalt silika som sliper, glyserol, tensid og 0,32 % natriumfluorid (1450 ppm fluor). pH ca. 7. Noen merker bruker kalk i stedet for silika.',
  }),
  vaeske({
    id: 'fluorskyll', navn: 'fluorskyll (0,2 % natriumfluorid)', trivial: ['flux', 'munnskyll', 'munnvann', 'flux fluorskyll', 'munnskyllevann', 'fluorskyllevann'], synonymer: ['mouthwash', 'fluoride rinse'], farge: '#cfeaf5', tetthet: 1.01,
    deler: [{ sub: 'NaF', g: 2 }, { sub: 'glyserol', g: 40 }, { sub: 'natriumdodekylsulfat', g: 0.5 }, { sub: 'briljantblatt', g: 0.0006 }],
    beskrivelse: 'Lyseblått munnskyll med 0,2 % natriumfluorid, 48 mmol/L. Fluoridet gjør emaljen mer motstandsdyktig mot syre. Skal ikke svelges.',
  }),
  vaeske({
    id: 'hudkrem', navn: 'hudkrem', trivial: ['nivea', 'fuktighetskrem', 'bodylotion', 'håndkrem', 'ansiktskrem', 'krem', 'bepanthen'], synonymer: ['skin cream', 'moisturizer', 'lotion'], farge: '#fdfcf7', tetthet: 0.98,
    deler: [{ sub: 'melkefett', g: 280 }, { sub: 'glyserol', g: 60 }, { sub: 'melkesyre', g: 1 }, { sub: 'NaOH', g: 0.42 }],
    beskrivelse: 'Hvit, tykk emulsjon av omtrent 28 % fett og voks i vann med glyserol, som holder på fuktigheten. pH ca. 5.',
  }),
  vaeske({
    id: 'solkrem', navn: 'solkrem', trivial: ['solkrem spf 30', 'solfaktor'], synonymer: ['sunscreen', 'sun cream'], farge: '#fffefa', tetthet: 1.03,
    deler: [{ sub: 'melkefett', g: 250 }, { sub: 'glyserol', g: 50 }, { sub: 'TiO2', g: 60, form: 'pulver' }, { sub: 'ZnO', g: 40, form: 'pulver' }],
    beskrivelse: 'Hvit emulsjon med titandioksid og sinkoksid, som sprer og tar opp UV-stråler. Mange merker bruker organiske UV-filter i stedet.',
  }),
  fast({
    id: 'sinksalve', navn: 'sinksalve (20 % sinkoksid)', trivial: ['sinkpasta', 'sinkkrem', 'sinkliniment'], synonymer: ['zinc ointment', 'zinc paste'], farge: '#fdfcf6', tetthet: 1.05, former: ['klump'], romvekt: 1,
    deler: [{ sub: 'vaselin', g: 80, form: 'klump' }, { sub: 'ZnO', g: 20, form: 'belegg', paa: 'vaselin' }],
    beskrivelse: 'Hvit, feit salve av 20 % sinkoksid i vaselin. Blander seg ikke med vann. Smelter i varme, og syre løser sinkoksidet langsomt.',
  }),
  vaeske({
    id: 'antiperspirant', navn: 'antiperspirant (aluminiumklorid)', trivial: ['deodorant', 'deo', 'absolut torr', 'roll-on'], synonymer: ['antiperspirant roll-on'], farge: '#ffffff', tetthet: 1.02, ghs: ['GHS02', 'GHS07'], H: ['H226', 'H315', 'H319'], signal: 'Advarsel',
    deler: [{ sub: 'AlCl3_6H2O', g: 200 }, { sub: 'etanol', g: 250 }],
    beskrivelse: 'Klar, sur løsning av aluminiumklorid i sprit og vann. Aluminiumsaltet lager en propp i svettekjertlene. pH ca. 2,5.',
  }),
  vaeske({
    id: 'parfyme', navn: 'parfyme', trivial: ['eau de toilette', 'aftershave', 'etterbarberingsvann', 'hårspray', 'cologne'], synonymer: ['perfume'], farge: '#f8f0cf', tetthet: 0.85, ...BRANN,
    deler: [{ sub: 'etanol', g: 640 }, { sub: 'benzyletanoat', g: 2 }],
    beskrivelse: 'Duftstoffer løst i omtrent 80 volumprosent sprit. Svært brannfarlig, og alkoholen fordamper fra huden på et par minutter.',
  }),
  // Lakken selv er nitrocellulose. Den er her regnet som et tregt pigmentert bindemiddel
  oljeaktig({
    id: 'neglelakk', navn: 'neglelakk (rød)', trivial: ['rød neglelakk'], synonymer: ['nail polish'], farge: '#b3122a', tetthet: 1, ...BRANN, H: ['H225', 'H319', 'H336'],
    deler: [{ sub: 'etyletanoat', g: 420 }, { sub: 'butyletanoat', g: 380 }, { sub: 'neglelakk_masse', g: 200, form: 'bunnfall' }],
    beskrivelse: 'Rødt pigment og nitrocellulose i etyletanoat og butyletanoat. Tørker når løsemidlet fordamper, og løses igjen av aceton.',
  }),
  stoff('neglelakk_masse', 'neglelakk (tørr)', [], '#b3122a', 1.4, 'C6H8N2O9', -830, 'Tørr lakkfilm av nitrocellulose og pigment.', { former: ['bunnfall', 'biter'], paaHylla: false, aceton: 20 }),
  // ---------------------------------------------------------------- apotek
  vaeske({
    id: 'magesyre', navn: 'magesyre (0,1 mol/L saltsyre)', trivial: ['magesaft', 'kunstig magesyre', 'kunstig magesaft'], synonymer: ['stomach acid', 'gastric acid'], farge: '#ffffff', tetthet: 1.001,
    deler: [{ sub: 'HCl', g: 3.65 }, { sub: 'NaCl', g: 2 }, { sub: 'KCl', g: 0.6 }],
    beskrivelse: 'Saltsyre på omtrent 0,1 mol/L med litt salter, slik den er i en tom mage. pH ca. 1. Nøytraliseres av natron og syrenøytraliserende tabletter.',
  }),
  vaeske({
    id: 'hydrogenperoksid_3', navn: 'hydrogenperoksid fra apoteket (3 %)', trivial: ['apotekets hydrogenperoksid'], synonymer: ['hydrogen peroxide from pharmacy'], farge: '#ffffff', tetthet: 1.01,
    deler: [{ sub: 'H2O2', g: 30 }],
    beskrivelse: 'Fargeløs 3 % løsning, omtrent 0,9 mol/L. Bruser i sår fordi enzymet katalase spalter den til vann og oksygen.',
  }),
  tablett('ibux', 'Ibux', ['ibumetin', 'ibuprofentablett'], 0.6, [{ sub: 'ibuprofen', g: 67 }, { sub: 'stivelse', g: 20 }, { sub: 'cellulose', g: 13, form: 'pulver' }],
    'Hvit tablett på omtrent 0,6 g med 400 mg ibuprofen. Løser seg dårlig i vann og magesyre, men godt i base. Finnes også med 200 mg.', { ghs: ['GHS07'], H: ['H302'], signal: 'Advarsel' }),
  tablett('fluortablett', 'fluortablett', ['fluortablett', 'fluortabletter', 'flux tabletter', 'fludent'], 0.25, [{ sub: 'xylitol', g: 99.78 }, { sub: 'NaF', g: 0.22 }],
    'Sugetablett på omtrent 0,25 g med 0,25 mg fluor, det vil si 0,55 mg natriumfluorid. Resten er søtstoff.'),
  tablett('jodtablett', 'jodtablett', ['jodtablett', 'jodtabletter', 'kaliumjodidtablett'], 0.25, [{ sub: 'KI', g: 26 }, { sub: 'laktose', g: 54 }, { sub: 'cellulose', g: 20, form: 'pulver' }],
    'Tablett med 65 mg kaliumjodid. Metter skjoldkjertelen med vanlig jod etter en atomulykke. Klorvann eller hydrogenperoksid i syre gjør jodidet om til brunt jod.'),
  tablett('jerntablett', 'jerntablett', ['jerntablett', 'jerntabletter', 'duroferon', 'ferro-retard', 'jerntilskudd'], 0.45, [{ sub: 'FeSO4', g: 60.4 }, { sub: 'laktose', g: 20 }, { sub: 'stivelse', g: 19.6 }],
    'Tablett med 100 mg jern som jern(II)sulfat. Jerninnholdet kan bestemmes ved å titrere med permanganat i svovelsyre. Blåsvart med te og garvesyre.', { farge: '#e9efe4', ghs: ['GHS07'], H: ['H302'], signal: 'Advarsel' }),
  tablett('kalsiumtablett', 'kalsiumtablett', ['kalsiumtablett', 'kalktablett', 'kalktabletter', 'kalsiumtabletter', 'calcigran', 'kalktilskudd'], 1.9, [{ sub: 'CaCO3', g: 66, form: 'pulver' }, { sub: 'xylitol', g: 34 }],
    'Tyggetablett med 1,25 g kalsiumkarbonat, som gir 500 mg kalsium. Bruser med syre, også med magesyra.'),
  tablett('magnesiumtablett', 'magnesiumtablett', ['magnesiumtablett', 'magnesiumtabletter', 'magnesiumtilskudd'], 1, [{ sub: 'MgO', g: 50 }, { sub: 'cellulose', g: 30, form: 'pulver' }, { sub: 'stivelse', g: 20 }],
    'Tablett med 0,5 g magnesiumoksid, som gir 300 mg magnesium. Løser seg dårlig i vann, men godt i syre.'),
  tablett('sinktablett', 'sinktablett', ['sinktablett', 'sinktabletter', 'solvezink'], 0.3, [{ sub: 'ZnSO4_7H2O', g: 36.7 }, { sub: 'laktose', g: 40 }, { sub: 'stivelse', g: 23.3 }], 'Tablett med 110 mg sinksulfat, som gir 25 mg sink.'),
  tablett('kulltablett', 'kulltablett', ['kulltablett', 'kulltabletter'], 0.4, [{ sub: 'aktivtkull', g: 62.5, form: 'granulat' }, { sub: 'sakkarose', g: 37.5 }],
    'Svart tablett med 250 mg aktivt kull. Kullet binder fargestoffer og mange gifter til overflaten.', { farge: '#1a1a1a' }),
  tablett('c_vitamintablett', 'C-vitamintablett', ['c-vitamintablett', 'c-vitamintabletter', 'c-vitamin tyggetablett', 'askorbinsyretablett'], 0.8, [{ sub: 'askorbinsyre', g: 62.5 }, { sub: 'xylitol', g: 27.5 }, { sub: 'cellulose', g: 10, form: 'pulver' }],
    'Tablett med 500 mg askorbinsyre uten natron, så den bruser ikke i vann. Avfarger jodløsning.'),
  tablett('koffeintablett', 'koffeintablett', ['koffeintablett', 'koffeintabletter'], 0.25, [{ sub: 'koffein', g: 40 }, { sub: 'stivelse', g: 60 }], 'Tablett med 100 mg koffein, som i en stor kopp kaffe.', { ghs: ['GHS07'], H: ['H302'], signal: 'Advarsel' }),
  tablett('vitamintablett', 'vitamintablett', ['folsyre', 'folsyretablett', 'b12', 'vitamin b12', 'multivitamin', 'nycoplus', 'd-vitamintablett', 'multivitamintablett'], 0.25, [{ sub: 'cellulose', g: 60, form: 'pulver' }, { sub: 'laktose', g: 40 }],
    'Liten tablett der nesten alt er fyllstoff. Vitamin D, B12 og folsyre måles i mikrogram, så de gir ingen synlig kjemi.'),
  // 140 mg aluminium og 118 mg magnesium per tablett (preparatomtalen). Sorbitolet er regnet som xylitol
  tablett('novaluzid', 'Novaluzid', ['aluminiumhydroksidtablett'], 1.5, [{ sub: 'Al(OH)3', g: 27 }, { sub: 'Mg(OH)2', g: 18.9 }, { sub: 'xylitol', g: 54.1 }],
    'Tyggetablett med aluminiumhydroksid og magnesiumhydroksid. Nøytraliserer magesyre uten å bruse.'),
  // 2,13 g natriumhydrogenkarbonat i en pose på 4 g (preparatomtalen)
  fast({
    id: 'samarin', navn: 'Samarin (brusepulver)', trivial: ['brusepulver', 'samarinpose', 'fruktsalt', 'eno'], synonymer: ['fruit salt', 'effervescent powder'], farge: '#ffffff', tetthet: 1.6, former: ['pulver'], stykk: 4, romvekt: 0.9,
    deler: [{ sub: 'NaHCO3', g: 53.5 }, { sub: 'sitronsyre', g: 42.3 }, { sub: 'Na2CO3', g: 3 }, { sub: 'KNatartrat_4H2O', g: 1.2 }],
    beskrivelse: 'Hvitt pulver av natron og sitronsyre, 4 g i en pose. Bruser kraftig i vann og nøytraliserer magesyre.',
  }),
  fast({
    id: 'badebombe', navn: 'badebombe', trivial: ['badekule', 'brusende badekule'], synonymer: ['bath bomb'], farge: '#f6b9cf', tetthet: 1.3, former: ['biter', 'pulver'], stykk: 100, ...OYE,
    deler: [{ sub: 'NaHCO3', g: 58 }, { sub: 'sitronsyre', g: 29 }, { sub: 'stivelse', g: 10 }, { sub: 'kokosfett', g: 2.98, form: 'klump' }, { sub: 'allurarodt', g: 0.02 }],
    beskrivelse: 'Presset kule av natron og sitronsyre med litt fett, duft og farge. Bruser kraftig i vann fordi det dannes karbondioksid, og farger vannet rosa.',
  }),
  vaeske({
    id: 'gaviscon_mikstur', navn: 'Gaviscon mikstur', trivial: ['gavisconmikstur', 'gaviscon flytende'], synonymer: ['gaviscon liquid'], farge: '#fbeff0', tetthet: 1.06,
    deler: [{ sub: 'natriumalginat', g: 35 }, { sub: 'NaHCO3', g: 26.7 }, { sub: 'CaCO3', g: 16, form: 'pulver' }],
    beskrivelse: 'Tykk mikstur med natriumalginat, natron og kalk. I magesyra stivner alginatet til en gelé som flyter opp på boblene.',
  }),
  oljeaktig({
    id: 'peppermynteolje', navn: 'peppermynteolje', trivial: ['mynteolje', 'eterisk olje'], synonymer: ['peppermint oil', 'essential oil'], farge: '#f7f5d8', tetthet: 0.9, ghs: ['GHS07'], H: ['H315', 'H317'], signal: 'Advarsel',
    deler: [{ sub: 'mentol', g: 420 }, { sub: 'limonen', g: 480 }],
    beskrivelse: 'Eterisk olje med omtrent 45 % mentol og sterk peppermyntelukt. De andre luktstoffene er her regnet som terpenet limonen. Flyter på vann.',
  }),
  ...mat({
    id: 'tobakk', navn: 'tobakk', trivial: ['sigarett', 'rulletobakk', 'sigar'], synonymer: ['tobacco', 'cigarette'], farge: '#7a5028', tetthet: 0.7, former: ['biter'], romvekt: 0.2, stykk: 0.8, ghs: ['GHS06', 'GHS08'], H: ['H301', 'H350'], signal: 'Fare',
    deler: [{ sub: 'KNO3', g: 1 }, { sub: 'K2CO3', g: 1 }],
    beskrivelse: 'Tørkede blader av tobakksplanten. Gløder og brenner. Nikotinen er ikke med her.',
  }),
  ...mat({
    id: 'snus', navn: 'snus', trivial: ['snusporsjon', 'løssnus'], synonymer: ['snuff'], farge: '#4d3018', tetthet: 1.1, former: ['pulver'], stykk: 0.8, vann: 9, ghs: ['GHS06'], H: ['H301'], signal: 'Fare',
    deler: [{ sub: 'NaCl', g: 4 }, { sub: 'Na2CO3', g: 2 }],
    beskrivelse: 'Fuktig, malt tobakk med salt og soda. Soda gjør den basisk, pH ca. 8,5–10. Nikotinen er ikke med her.',
  }),
  // ---------------------------------------------------------------- bil, garasje og brensel
  {
    id: 'diesel', formula: 'C14H28', navn: 'diesel', trivial: ['autodiesel', 'dieselolje', 'fyringsolje', 'anleggsdiesel', 'marin diesel'], synonymer: ['diesel fuel', 'gas oil'], cas: '68334-30-5', fase: 'l', tetthet: 0.84, smp: -20, kp: 270, Hf: -390, Cp: 420, dHvap: 58, dHfus: 40,
    klasse: ['organisk', 'husholdning'], former: [], farge: '#f5e29a', bands: [{ nm: 390, eps: 0.012, fwhm: 130 }], org: 'fri', brenner: { Tign: 225, flamme: 'gul og sotende', flammepunkt: 60 }, ghs: ['GHS02', 'GHS07', 'GHS08', 'GHS09'], H: ['H226', 'H304', 'H315', 'H332', 'H351', 'H373', 'H411'], signal: 'Fare',
    beskrivelse: 'Lysegul blanding av hydrokarboner med 10–20 karbonatomer, her regnet som et gjennomsnitt. Tar ikke fyr av en fyrstikk ved romtemperatur, for flammepunktet er omtrent 60 °C.', paaHylla: true,
  },
  {
    id: 'motorolje', formula: 'C30H60', navn: 'motorolje', trivial: ['smøreolje', 'girolje', 'hydraulikkolje', 'symaskinolje', 'sykkelolje', 'kjedeolje'], synonymer: ['motor oil', 'engine oil', 'lubricating oil'], fase: 'l', tetthet: 0.87, smp: -30, kp: 440, Hf: -790, Cp: 900, dHvap: 95, dHfus: 60,
    klasse: ['organisk', 'husholdning'], former: [], farge: '#c98b2e', bands: [{ nm: 390, eps: 0.12, fwhm: 170 }, { nm: 520, eps: 0.012, fwhm: 160 }], org: 'fri', brenner: { Tign: 340, flamme: 'gul og sterkt sotende', flammepunkt: 220 }, ghs: [],
    beskrivelse: 'Seig, gulbrun mineralolje av hydrokarboner med 20–40 karbonatomer. Flyter på vann og blander seg ikke med det. Flammepunkt rundt 220 °C.', paaHylla: true,
  },
  {
    id: 'mineralolje', formula: 'C22H46', navn: 'mineralolje (medisinsk)', trivial: ['parafinolje', 'flytende parafin', 'parafin flytende', 'babyolje', 'massasjeolje', 'hvitolje', 'paraffinum liquidum'], synonymer: ['mineral oil', 'baby oil', 'liquid paraffin'], cas: '8042-47-5', fase: 'l', tetthet: 0.85, smp: -10, kp: 370, Hf: -650, Cp: 690, dHvap: 80, dHfus: 50,
    klasse: ['organisk', 'husholdning'], former: [], farge: '#ffffff', org: 'fri', brenner: { Tign: 300, flamme: 'gul og sotende', flammepunkt: 180 }, ghs: ['GHS08'], H: ['H304'], signal: 'Fare',
    beskrivelse: 'Fargeløs, luktfri og seig olje av rensede alkaner. Reagerer ikke med syrer og baser, og brukes i babyolje og til å dekke natrium.', paaHylla: true,
  },
  oljeaktig({
    id: 'smorespray', navn: 'smørespray', trivial: ['wd-40', 'wd40', 'universalspray', 'multispray', 'rustløser', 'universalolje'], synonymer: ['5-56', 'CRC 5-56', 'penetrating oil'], farge: '#f7e9b8', tetthet: 0.8, ghs: ['GHS02', 'GHS08'], H: ['H226', 'H304', 'H336'], signal: 'Fare',
    deler: [{ sub: 'dekan', g: 550 }, { sub: 'diesel', g: 250 }],
    beskrivelse: 'Tynn blanding av white spirit og litt tyngre olje. Løsemidlet kryper inn i rusten og fordamper, mens oljen blir igjen og smører.',
  }),
  oljeaktig({
    id: 'lighterbensin', navn: 'lighterbensin', trivial: ['renset bensin', 'tennbensin', 'lightervæske', 'zippo-bensin', 'rensebensin'], synonymer: ['lighter petrol', 'naphtha'], farge: '#ffffff', tetthet: 0.68, ghs: ['GHS02', 'GHS07', 'GHS08', 'GHS09'], H: ['H225', 'H304', 'H315', 'H336', 'H411'], signal: 'Fare',
    deler: [{ sub: 'heksan', g: 140 }, { sub: 'heptan', g: 540 }],
    beskrivelse: 'Fargeløs, svært brannfarlig blanding av lette alkaner med 5–8 karbonatomer. Løser fett og limrester.',
  }),
  vaeske({
    id: 'spylervaeske', navn: 'spylervæske (ferdigblandet)', trivial: ['vindusspylervæske', 'vindusspyler'], synonymer: ['windshield washer fluid', 'screenwash'], farge: '#bfe0f7', tetthet: 0.965, ghs: ['GHS02'], H: ['H226'], signal: 'Advarsel',
    deler: [{ sub: 'etanol', g: 235 }, { sub: 'propan-2-ol', g: 15 }, { sub: 'natriumdodekylsulfat', g: 1 }, { sub: 'briljantblatt', g: 0.0012 }],
    beskrivelse: 'Lyseblå blanding av vann, omtrent 30 volumprosent sprit og litt såpe. Fryser først ved omtrent −18 °C.',
  }),
  vaeske({
    id: 'kjolevaeske', navn: 'kjølevæske (50 % glykol)', trivial: ['kjølervæske', 'radiatorvæske', 'ferdigblandet frostvæske'], synonymer: ['coolant', 'engine coolant'], farge: '#8fd3c4', tetthet: 1.07, ghs: ['GHS07', 'GHS08'], H: ['H302', 'H373'], signal: 'Advarsel',
    deler: [{ sub: 'etan-1,2-diol', g: 557 }, { sub: 'briljantblatt', g: 0.0012 }, { sub: 'tartrazin', g: 0.002 }],
    beskrivelse: 'Blågrønn blanding av like deler etylenglykol og vann. Fryser først ved omtrent −37 °C. Smaker søtt og er giftig.',
  }),
  // 32,5 % urea etter ISO 22241
  vaeske({
    id: 'adblue', navn: 'AdBlue (32,5 % urea)', trivial: ['ad blue', 'dieseleksosvæske', 'eksosvæske'], synonymer: ['diesel exhaust fluid'], farge: '#ffffff', tetthet: 1.09,
    deler: [{ sub: 'urea', g: 354.3 }],
    beskrivelse: 'Fargeløs løsning av 32,5 % urea i vann, 5,9 mol/L. I varm eksos spaltes urea til ammoniakk, som gjør nitrogenoksider om til nitrogen.',
  }),
  vaeske({
    id: 'rustfjerner', navn: 'rustfjerner (20 % fosforsyre)', trivial: ['rustomdanner', 'rustsyre'], synonymer: ['rust remover', 'naval jelly'], farge: '#ffffff', tetthet: 1.115, ...ETSER,
    deler: [{ sub: 'H3PO4', g: 223 }, { sub: 'natriumdodekylsulfat', g: 3 }],
    beskrivelse: 'Klar, etsende løsning av omtrent 20 % fosforsyre, 2,3 mol/L. Løser rust og legger igjen et grått fosfatlag på jernet.',
  }),
  fast({
    id: 'grillbriketter', navn: 'grillbriketter', trivial: ['grillbrikett', 'briketter', 'kullbriketter'], synonymer: ['charcoal briquettes'], farge: '#2b2a29', tetthet: 1.1, former: ['biter'], romvekt: 0.5, stykk: 25,
    deler: [{ sub: 'C', g: 80, form: 'biter' }, { sub: 'CaCO3', g: 12, form: 'pulver' }, { sub: 'stivelse', g: 8 }],
    beskrivelse: 'Presset trekullstøv med stivelse som lim og litt kalk, som gir hvit aske når de er klare. Gløder lenge uten flamme.',
  }),
  fast({
    id: 'krutt', navn: 'svartkrutt', trivial: ['krutt', 'kruttblanding'], synonymer: ['gunpowder', 'black powder'], farge: '#2f2f2f', tetthet: 1.7, former: ['pulver'], romvekt: 0.9, ghs: ['GHS01'], H: ['H203'], signal: 'Fare',
    deler: [{ sub: 'KNO3', g: 75, form: 'pulver' }, { sub: 'C', g: 15, form: 'pulver' }, { sub: 'S', g: 10, form: 'pulver' }],
    beskrivelse: 'Blanding av 75 % kaliumnitrat, 15 % trekull og 10 % svovel. Brenner nesten øyeblikkelig med mye hvit røyk når den tennes. Nitratet leverer oksygenet.',
  }),
  fast({
    id: 'tennbriketter', navn: 'tennbriketter', trivial: ['tennbrikett', 'opptenningsbriketter', 'opptenningsved'], synonymer: ['firelighters'], farge: '#d9c39c', tetthet: 0.8, former: ['biter'], stykk: 10,
    deler: [{ sub: 'ved', g: 50, form: 'biter' }, { sub: 'parafin', g: 50, form: 'biter' }],
    beskrivelse: 'Trefiber dynket i parafin. Tar lett fyr og brenner i flere minutter.',
  }),
  // ---------------------------------------------------------------- tre, papir, plast og tekstil
  stoff('ved', 'ved', ['tre', 'trebit', 'fyrstikk', 'fyrstikker', 'treflis', 'sagflis', 'grillspyd', 'ispinne', 'tannpirker', 'treverk', 'planke', 'vedkubbe'], '#c89f68', 0.55, 'C6H9O4', -780, 'Tørt tre av cellulose, hemicellulose og lignin. Flyter på vann og brenner med gul flamme. Etterpå er det kull og litt aske igjen.',
    { klasse: ['biomolekyl', 'husholdning'], synonymer: ['wood', 'sawdust'], brenner: { Tign: 280, flamme: 'gul' }, romvekt: 0.25 }),
  stoff('kork', 'kork', ['vinkork', 'korkpropp', 'korkbit'], '#c4935a', 0.2, 'C6H9O4', -780, 'Lett bark fra korkeik, full av små luftrom. Flyter høyt på vann og tåler de fleste væsker. Brenner sakte.',
    { klasse: ['biomolekyl', 'husholdning'], synonymer: ['cork'], stykk: 4, brenner: { Tign: 350, flamme: 'gul' }, romvekt: 0.12 }),
  stoff('ull', 'ull', ['saueull', 'ullgarn', 'ulltråd', 'ullgenser', 'hår', 'hårstrå', 'hårlokk', 'fjær', 'negler'], '#efe8d8', 1.3, 'C4H7N1O2', -400, 'Fibre av proteinet keratin. Løser seg ikke i vann og syre. Svis når det holdes i en flamme, men slokker av seg selv og lukter brent hår.',
    { klasse: ['biomolekyl', 'husholdning'], synonymer: ['wool', 'hair'], former: ['fiber'] }),
  stoff('silke', 'silke', ['silketråd', 'silkestoff', 'silkeskjerf'], '#f4ecdc', 1.34, 'C5H8N2O2', -420, 'Fibre av proteinet fibroin, bygd av glysin, alanin og serin. Løser seg ikke i vann. Svis når det holdes i en flamme, og lukter brent hår.',
    { klasse: ['biomolekyl', 'husholdning'], synonymer: ['silk'], cas: '9007-76-5', former: ['fiber'] }),
  stoff('laer', 'lær', ['skinn', 'lærbit', 'skolær'], '#7b4a28', 0.9, 'C4H6N1O1.5', -300, 'Garvet dyrehud av proteinet kollagen. Løser seg ikke i vann.', { klasse: ['biomolekyl', 'husholdning'], synonymer: ['leather'] }),
  stoff('gummi', 'gummi', ['gummibit', 'viskelær', 'sykkelslange', 'gummihanske', 'latekshanske', 'dekk'], '#8c6a48', 0.95, 'C5H8', -20, 'Kryssbundet naturgummi av polyisopren. Løser seg ikke, men sveller i bensin og aceton. Brenner med sotende flamme og sterk lukt.',
    { klasse: ['polymer', 'husholdning'], synonymer: ['rubber', 'latex'], brenner: { Tign: 350, flamme: 'gul og sterkt sotende' } }),
  fast({ id: 'gummistrikk', navn: 'gummistrikk', trivial: ['strikk', 'gummistrikker'], synonymer: ['rubber band'], farge: '#c9a06a', tetthet: 0.95, former: ['biter'], stykk: 0.5, deler: [{ sub: 'gummi', g: 100, form: 'biter' }], beskrivelse: 'Ring av naturgummi på omtrent et halvt gram. Blir varm når den strekkes fort.' }),
  fast({ id: 'ballong', navn: 'ballong (lateks)', trivial: ['gummiballong'], synonymer: ['balloon'], farge: '#c9a06a', tetthet: 0.95, former: ['biter'], stykk: 3, deler: [{ sub: 'gummi', g: 100, form: 'biter' }], beskrivelse: 'Tom ballong av naturgummi, omtrent 3 g. Appelsinskall og bensin svekker gummien.' }),
  stoff('PET', 'polyetylentereftalat', ['PET', 'plastflaske', 'brusflaske', 'colaflaske', 'polyester', 'PET-flaske', 'tomflaske', 'fleece', 'vannflaske'], '#eef4f6', 1.38, 'C10H8O4', -720, 'Klar, sterk plast i brusflasker og fleece. Synker i vann. Mykner ved 75 °C og smelter ved 255 °C.',
    { klasse: ['polymer', 'husholdning'], synonymer: ['polyethylene terephthalate'], cas: '25038-59-9', former: ['biter', 'fiber'], smp: 255, dHfus: 24, stykk: 25, brenner: { Tign: 480, flamme: 'gul og sotende' } }),
  stoff('PMMA', 'polymetylmetakrylat', ['pleksiglass', 'PMMA', 'akrylglass', 'plexiglas'], '#f2f7f8', 1.18, 'C5H8O2', -443, 'Klar, hard plast som slipper gjennom mer lys enn glass. Mykner ved 105 °C og i aceton. Brenner med blå og gul flamme uten mye sot.',
    { klasse: ['polymer', 'husholdning'], synonymer: ['poly(methyl methacrylate)', 'acrylic glass', 'plexiglass'], cas: '9011-14-7', former: ['biter', 'plate'], brenner: { Tign: 460, flamme: 'blå og gul' } }),
  stoff('PVC', 'polyvinylklorid', ['PVC', 'PVC-rør', 'avløpsrør', 'vinyl', 'regnjakke'], '#c9ccd0', 1.4, 'C2H3Cl', -95, 'Hard eller myk plast med 57 % klor, brukt i rør og gulvbelegg. Synker i vann. Slokker av seg selv, og gir hydrogenklorid når den brenner.',
    { klasse: ['polymer', 'husholdning'], synonymer: ['polyvinyl chloride'], cas: '9002-86-2' }),
  stoff('PTFE', 'polytetrafluoreten', ['teflon', 'PTFE', 'teflonteip', 'gjengeteip'], '#fbfbfb', 2.2, 'C2F4', -820, 'Hvit, glatt plast som ingen vanlige kjemikalier biter på. Brukes i stekepanner og gjengeteip.', { klasse: ['polymer', 'husholdning'], synonymer: ['polytetrafluoroethylene'], cas: '9002-84-0', smp: 327, dHfus: 5 }),
  stoff('ABS', 'ABS-plast', ['lego', 'legokloss', 'legoklosser', 'ABS'], '#c4161c', 1.05, 'C15H17N', 180, 'Hard, blank plast av akrylnitril, butadien og styren. Brukes i legoklosser. Mykner i aceton.', { klasse: ['polymer', 'husholdning'], synonymer: ['acrylonitrile butadiene styrene'], stykk: 2.3, brenner: { Tign: 460, flamme: 'gul og sterkt sotende' } }),
  stoff('silikon', 'silikon (polydimetylsiloksan)', ['silikonfug', 'fugemasse'], '#e6e8e8', 1.1, 'C2H6OSi', -600, 'Myk, gummiaktig polymer av silisium og oksygen med metylgrupper. Tåler syrer, baser og varme opptil 250 °C.', { klasse: ['polymer', 'husholdning'], synonymer: ['silicone', 'PDMS'] }),
  stoff('bivoks', 'bivoks', [], '#e0a93c', 0.96, 'C46H92O2', -1250, 'Gul voks fra bier, mest estere av lange syrer og alkoholer. Smelter ved 63 °C, flyter på vann og brenner i en veke.', { klasse: ['organisk', 'husholdning'], synonymer: ['beeswax'], former: ['biter', 'klump'], smp: 63, dHfus: 120, org: 'fri', brenner: { Tign: 260, flamme: 'gul', flammepunkt: 240 } }),
  fast({ id: 'telys', navn: 'telys', trivial: ['kubbelys', 'parafinlys'], synonymer: ['tea light', 'candle'], farge: '#fdfdfb', tetthet: 0.9, former: ['klump'], stykk: 12, deler: [{ sub: 'parafin', g: 99.7, form: 'klump' }, { sub: 'cellulose', g: 0.3, form: 'fiber' }],
    beskrivelse: 'Lys på omtrent 12 g av parafinvoks med en veke av bomull. Det er dampen av smeltet voks som brenner.' }),
  // ---------------------------------------------------------------- lim, maling og byggevarer
  vaeske({
    id: 'maling', navn: 'maling (hvit, vannbasert)', trivial: ['veggmaling', 'vannmaling', 'hvit maling', 'akrylmaling', 'husmaling', 'takmaling'], synonymer: ['paint', 'wall paint'], farge: '#fdfdfb', tetthet: 1.35,
    deler: [{ sub: 'TiO2', g: 230, form: 'pulver' }, { sub: 'CaCO3', g: 200, form: 'pulver' }, { sub: 'polyvinylacetat_emulsjon', g: 260 }, { sub: 'propan-1,2-diol', g: 20 }],
    beskrivelse: 'Hvit, tykk blanding av titandioksid, kalk og plastdråper i vann. Når vannet fordamper, flyter dråpene sammen til en film rundt pigmentet.',
  }),
  // Klinkeren er regnet som treg. Det er kalken den gir fra seg, som gjør sementvann sterkt basisk
  {
    // Hf gir 114 kJ per mol klinker, altså 500 J/g (Taylor, Cement Chemistry)
    id: 'Ca3Si2O7_3H2O', formula: 'Ca3Si2O7_3H2O', navn: 'kalsiumsilikathydrat', trivial: [], synonymer: ['C-S-H', 'calcium silicate hydrate'], fase: 's', tetthet: 2.6, Hf: -4849, klasse: ['husholdning'], former: ['klump'], farge: '#a3a5a1', ghs: [], beskrivelse: 'Limet i stivnet sement: et nett av fine nåler som vokser ut fra sementkornene.', paaHylla: false,
  },
  {
    id: 'klinker', formula: 'Ca3SiO5', navn: 'sementklinker', trivial: [], synonymer: ['alite'], fase: 's', tetthet: 3.15, Hf: -2931, klasse: ['husholdning'], former: ['pulver'], farge: '#9b9d9a', ghs: [], beskrivelse: 'Brent kalkstein og leire, hoveddelen av sement. Stivner langsomt med vann.', paaHylla: false,
  },
  fast({
    id: 'sement', navn: 'sement', trivial: ['portlandsement', 'sementpulver', 'mørtel', 'murmørtel'], synonymer: ['cement', 'portland cement', 'mortar'], farge: '#9b9d9a', tetthet: 3.1, former: ['pulver'], romvekt: 1.2, ghs: ['GHS05', 'GHS07'], H: ['H315', 'H317', 'H318', 'H335'], signal: 'Fare',
    deler: [{ sub: 'klinker', g: 85 }, { sub: 'Ca(OH)2', g: 5 }, { sub: 'CaSO4_2H2O', g: 5 }, { sub: 'CaCO3', g: 5, form: 'pulver' }],
    beskrivelse: 'Grått pulver av kalsiumsilikater med litt gips. Vannet over det blir sterkt basisk, pH ca. 12,5, og etser hud. Blandet med vann til en grøt stivner det i løpet av noen timer.',
  }),
  fast({
    id: 'betong', navn: 'betong', trivial: ['betongbit', 'mur', 'støpt betong'], synonymer: ['concrete'], farge: '#a4a5a1', tetthet: 2.4, former: ['biter'],
    deler: [{ sub: 'stein', g: 85, form: 'biter' }, { sub: 'CaCO3', g: 10, form: 'biter' }, { sub: 'Ca(OH)2', g: 5, form: 'biter' }],
    beskrivelse: 'Sand og stein limt sammen av stivnet sement. Porevannet er sterkt basisk og beskytter armeringen mot rust. Syre bruser på kalken.',
  }),
  stoff('kaolinitt', 'leire (kaolinitt)', ['kaolin', 'blåleire', 'porselensleire', 'keramikkleire', 'kattesand', 'bentonitt'], '#cbbfae', 2.6, 'Al2Si2O5(OH)4', -4119.6, 'Finkornet leirmineral. Gjør vann grumsete lenge fordi kornene er så små, og blir formbart når det er fuktig. Verken syre eller lut biter på det.',
    { synonymer: ['clay', 'kaolinite', 'cat litter'], cas: '1318-74-7', former: ['pulver', 'klump'], romvekt: 0.8 }),
  ...mat({
    id: 'jord', navn: 'jord', trivial: ['plantejord', 'hagejord', 'matjord', 'blomsterjord', 'torv', 'kompost'], synonymer: ['soil', 'peat'], farge: '#3b2a1c', tetthet: 1.2, former: ['pulver', 'klump'], romvekt: 0.6, vann: 3,
    deler: [{ sub: 'SiO2', g: 35, form: 'pulver' }, { sub: 'kaolinitt', g: 15, form: 'pulver' }], beskrivelse: 'Mørk blanding av sand, leire og nedbrutte planterester (humus). Gjør vann brunt og grumsete til den synker.' }),
  stoff('glass', 'glass', ['vindusglass', 'glassbit', 'glasskår', 'glassperler', 'glasskule', 'klinkekule'], '#e6f1ee', 2.5, 'Na2CaSi6O14', -6260, 'Smeltet sand, soda og kalk som har stivnet uten å danne krystaller. Løses ikke av vanlige syrer, bare av flussyre. Mykner rundt 700 °C.', { synonymer: ['glass beads'], former: ['biter', 'granulat'] }),
  stoff('porselen', 'porselen', ['keramikk', 'flis', 'porselensskår', 'potteskår'], '#f7f6f1', 2.4, 'Al2Si2O7', -3900, 'Brent leire med feltspat og kvarts. Hardt og tett, og tåler syrer og sterk varme.', { synonymer: ['porcelain', 'ceramic'] }),
  stoff('murstein', 'murstein', ['tegl', 'teglstein', 'takstein'], '#a5482f', 1.9, 'Al2Si2O7', -3900, 'Brent leire. Rødfargen kommer av jern(III)oksid. Suger vann, men reagerer ikke med syrer og baser.', { synonymer: ['brick'] }),
  stoff('stein', 'stein (granitt)', ['grus', 'småstein', 'granitt', 'gråstein', 'pukk', 'singel'], '#8f8d89', 2.65, 'KAlSi3O8', -3980, 'Grå bergart av feltspat, kvarts og glimmer. Bruser ikke med syre, i motsetning til kalkstein og marmor.', { synonymer: ['gravel', 'granite'], romvekt: 1.5 }),
  fast({
    id: 'tavlekritt', navn: 'tavlekritt', trivial: ['skolekritt', 'krittstykke', 'krittbit', 'kritt til tavla'], synonymer: ['blackboard chalk'], farge: '#fbfbf8', tetthet: 2.3, former: ['biter', 'pulver'], stykk: 8,
    deler: [{ sub: 'CaCO3', g: 60 }, { sub: 'CaSO4_2H2O', g: 40 }], beskrivelse: 'Hvit stang på omtrent 8 g. Er laget av kalk, gips eller begge deler. Kalken bruser med syre, gipsen gjør det ikke.' }),
  // ---------------------------------------------------------------- hage og fukt
  vaeske({
    id: 'plantenaering', navn: 'plantenæring (flytende)', trivial: ['blomstergjødsel', 'flytende gjødsel', 'blomsternæring', 'flytende plantenæring', 'substral'], synonymer: ['liquid fertilizer', 'plant food'], farge: '#6aa9a0', tetthet: 1.08,
    deler: [{ sub: 'NH4NO3', g: 60 }, { sub: 'KNO3', g: 70 }, { sub: 'KH2PO4', g: 25 }, { sub: 'urea', g: 30 }, { sub: 'briljantblatt', g: 0.0015 }, { sub: 'sukkerkulor', g: 0.03 }],
    beskrivelse: 'Blågrønn løsning med nitrogen, fosfor og kalium. Tynnes med vann før bruk, ofte 5 mL per liter.',
  }),
  fast({
    id: 'silikagel', navn: 'silikagel', trivial: ['tørkepose', 'silikaposer', 'silikakuler', 'kiselgelkuler'], synonymer: ['silica gel', 'silicagel', 'silica gel beads'], farge: '#f6f8f8', tetthet: 2.2, former: ['granulat'], romvekt: 0.7, stykk: 3,
    deler: [{ sub: 'H2SiO3', g: 100, form: 'granulat' }], beskrivelse: 'Tørre, klare kuler av porøs kiselgel i små poser. Trekker til seg vanndamp fra lufta og reagerer ikke med vanlige syrer.' }),
  ...mat({
    id: 'sneglegift', navn: 'sneglegift (jernfosfat)', trivial: ['ferramol', 'snegleskorn', 'sneglekorn'], synonymer: ['slug bait'], farge: '#4a78a8', tetthet: 1.3, former: ['granulat'], romvekt: 0.75,
    deler: [{ sub: 'FePO4_2H2O', g: 1.2, form: 'pulver' }, { sub: 'stivelse', g: 65 }], beskrivelse: 'Korn av hvete med omtrent 1 % jern(III)fosfat. Løser seg svært dårlig i vann.' }),
  // ---------------------------------------------------------------- metallting
  fast({
    id: 'galvanisert_stal', navn: 'galvanisert stål', trivial: ['sinkspann', 'forsinket stål', 'galvanisert bøtte', 'galvanisert spiker', 'takrenne'], synonymer: ['galvanized steel', 'galvanised steel'], farge: '#b3b8bb', tetthet: 7.85, klasse: ['metall'], former: ['plate'], stykk: 5,
    deler: [{ sub: 'Fe', g: 97, form: 'plate' }, { sub: 'Zn', g: 3, form: 'belegg', paa: 'Fe' }],
    beskrivelse: 'Stål med et lag sink. Sinken tæres først og beskytter stålet mot rust, også der det er riper. Bruser i saltsyre til sinken er borte.',
  }),
  {
    id: 'bronse', formula: 'Cu17Sn', navn: 'bronse', trivial: ['bronsemedalje', 'tinnbronse', 'femtiøring', '50-øring'], synonymer: ['bronze'], fase: 's', tetthet: 8.8, smp: 1000, Hf: 0, Cp: 445, klasse: ['metall'], metallisk: true, former: ['plate', 'biter'], farge: '#b0793f', pulverfarge: '#8d6133', ghs: [],
    beskrivelse: 'Rødbrun legering av omtrent 90 % kobber og 10 % tinn. Hardere enn kobber og tåler vann og fortynnet saltsyre godt.', paaHylla: true,
  },
  stoff('magnet', 'magnet', ['kjøleskapsmagnet', 'ferrittmagnet', 'hesteskomagnet', 'stavmagnet'], '#2e2f33', 4.9, 'SrFe12O19', -5500, 'Svart, hard keramikk av strontium og jernoksid. Tiltrekker seg jern, nikkel og kobolt, også gjennom vann. Rent aluminium og kobber blir ikke tiltrukket.', { synonymer: ['ferrite magnet'], stykk: 15 }),
];
