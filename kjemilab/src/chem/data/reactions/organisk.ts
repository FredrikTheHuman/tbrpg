/** Organiske og biokjemiske reaksjoner: estere, oksidasjon av alkoholer, påvisningsreaksjoner, polymerer, enzymer og fargereaksjoner. */
import type { KineticReaction, RateCtx, Ref } from '../../types.ts';
import { cH, cOH, C, enzym, finnes, forlopt, klem, met, rx, spalt, terskel, tot, vaat, varmer } from './felles.ts';
import { osmoseHemming } from './naturstoffer.ts';

/** mol/L regnet over hele væsken når det er lite vann (konsentrert blanding av syre og alkohol), ellers i vannfasen. */
const blandet = (x: RateCtx) => { const V = x.V + x.Vorg; return V > 1e-7 && x.n('H2O') / V < 25; };
/** Syrekatalysator: H⁺, eller svovelsyre/fosforsyre i nesten vannfri blanding der pH ikke gir mening. */
const kat = (x: RateCtx) => klem(blandet(x) ? Math.max((x.n('aq:SO4-2') + 0.1 * x.n('aq:PO4-3')) / (x.V + x.Vorg), x.V > 0 ? x.c('aq:H+') : 0) : cH(x), 0, 2);
/** Grenseflaten mellom olje og vann i forhold til en rolig flate i et begerglass. Kraftig omrøring lager en emulsjon (anslag). */
const emulsjon = (x: RateCtx) => 0.3 + 3 * x.stir + 25 * Math.max(0, x.stir - 0.4);
/** Konsentrert svovelsyre: 0 under 8 mol/L, 1 over 13. */
const konsSvovel = (x: RateCtx) => (x.V < 1e-5 || x.n('aq:SO4-2') < 8 * x.V ? 0 : terskel(x.n('aq:SO4-2') / x.V, 11, 0.7));
/** Det samme når mye sukker er løst i syra: sukkeret tar plass, men det er forholdet mellom syre og vann som avgjør hvor sterkt syra trekker vann. */
const konsUtenSukker = (x: RateCtx) => { const n = x.n('aq:SO4-2'); return n < 1e-4 || x.V < 1e-5 ? 0 : terskel(n / (0.0535 * n + 0.018 * x.n('H2O')), 11, 0.7); };
/** Hydrolyse trenger fritt vann. I konsentrert syre er nesten alt bundet til H₃O⁺ og svovelsyra. */
const frittVann = (x: RateCtx) => Math.min(1, x.c('H2O') / 50) ** 2;

// ------------------------------------------------------------------ estere

/** olje: syra blander seg med alkohol til en oljefase uten vann, så forestringen må også kunne gå der. */
interface Syre { ref: Ref; stoff: string; anion: Ref; navn: string; olje?: boolean }
const S: Record<string, Syre> = {
  metan: { ref: 'aq:HCOOH', stoff: 'metansyre', anion: 'aq:HCOO-', navn: 'metansyre' },
  etan: { ref: 'aq:CH3COOH', stoff: 'etansyre', anion: 'aq:CH3COO-', navn: 'etansyre' },
  propan: { ref: 'aq:propansyre', stoff: 'propansyre', anion: 'aq:C2H5COO-', navn: 'propansyre' },
  butan: { ref: 'aq:butansyre', stoff: 'butansyre', anion: 'aq:C3H7COO-', navn: 'butansyre', olje: true },
  pentan: { ref: 'aq:pentansyre', stoff: 'pentansyre', anion: 'aq:C4H9COO-', navn: 'pentansyre', olje: true },
  heksan: { ref: 'aq:heksansyre', stoff: 'heksansyre', anion: 'aq:C5H11COO-', navn: 'heksansyre', olje: true },
  benzo: { ref: 'aq:benzosyre', stoff: 'benzosyre', anion: 'aq:C6H5COO-', navn: 'benzosyre' },
  salisyl: { ref: 'aq:salisylsyre', stoff: 'salisylsyre', anion: 'aq:Hsalisylat-', navn: 'salisylsyre' },
};
/** [ester, syre, alkohol, relativ fart for forestring, k(OH⁻) ved 25 °C i L/(mol·s), lukt] */
const ESTERE: [string, keyof typeof S, string, number, number, string][] = [
  ['metylmetanoat', 'metan', 'metanol', 10, 36, 'eterisk, rom'],
  ['etylmetanoat', 'metan', 'etanol', 8, 26, 'rom og bringebær'],
  ['metyletanoat', 'etan', 'metanol', 2, 0.18, 'lim'],
  ['etyletanoat', 'etan', 'etanol', 1, 0.11, 'neglelakkfjerner og pære'],
  ['propyletanoat', 'etan', 'propan-1-ol', 1, 0.087, 'pære'],
  ['butyletanoat', 'etan', 'butan-1-ol', 1, 0.075, 'eple og banan'],
  ['2-metylpropyletanoat', 'etan', '2-metylpropan-1-ol', 0.9, 0.07, 'kirsebær og bringebær'],
  ['pentyletanoat', 'etan', 'pentan-1-ol', 1, 0.07, 'pære og banan'],
  ['3-metylbutyletanoat', 'etan', '3-metylbutan-1-ol', 1, 0.07, 'banan (pæredrops)'],
  ['heksyletanoat', 'etan', 'heksan-1-ol', 1, 0.07, 'frukt og blomster'],
  ['oktyletanoat', 'etan', 'oktan-1-ol', 1, 0.06, 'appelsin'],
  ['benzyletanoat', 'etan', 'fenylmetanol', 1, 0.2, 'sjasmin og pære'],
  ['etylpropanoat', 'propan', 'etanol', 0.9, 0.09, 'ananas'],
  ['metylbutanoat', 'butan', 'metanol', 1, 0.09, 'eple og ananas'],
  ['etylbutanoat', 'butan', 'etanol', 0.5, 0.055, 'ananas'],
  ['pentylbutanoat', 'butan', 'pentan-1-ol', 0.5, 0.04, 'aprikos'],
  ['metylsalisylat', 'salisyl', 'metanol', 0.05, 0.001, 'vintergrønt (tyggegummi og muskelsalve)'],
  ['metylbenzoat', 'benzo', 'metanol', 0.05, 0.008, 'feijoa og blomster'],
  ['propylmetanoat', 'metan', 'propan-1-ol', 8, 24, 'plomme og bær'],
  ['2-metylpropylmetanoat', 'metan', '2-metylpropan-1-ol', 7, 20, 'bringebær'],
  ['propan-2-yletanoat', 'etan', 'propan-2-ol', 0.4, 0.026, 'pære og løsemiddel'],
  ['metylpropanoat', 'propan', 'metanol', 1.8, 0.16, 'rom og solbær'],
  ['propylpropanoat', 'propan', 'propan-1-ol', 0.9, 0.08, 'pære'],
  ['propylbutanoat', 'butan', 'propan-1-ol', 0.5, 0.045, 'ananas og aprikos'],
  ['butylbutanoat', 'butan', 'butan-1-ol', 0.5, 0.04, 'ananas og pære'],
  ['etylpentanoat', 'pentan', 'etanol', 0.5, 0.05, 'eple'],
  ['etylheksanoat', 'heksan', 'etanol', 0.5, 0.05, 'ananas og eple'],
  ['etylbenzoat', 'benzo', 'etanol', 0.04, 0.003, 'kirsebær og blomster'],
  ['etylsalisylat', 'salisyl', 'etanol', 0.04, 0.0008, 'vintergrønt og balsam'],
];
/** Estere som er tyngre enn vann og synker i stedet for å flyte. */
const TUNGE = new Set(['metylsalisylat', 'metylbenzoat', 'benzyletanoat', 'etylsalisylat', 'etylbenzoat']);
/** Estere som er for lite løselige til å ha egen løst form. */
const BARE_ORG = new Set(['heksyletanoat', 'oktyletanoat', 'pentylbutanoat']);

function ester([id, syre, alk, f, kOH, lukt]: (typeof ESTERE)[number]): KineticReaction[] {
  const s = S[syre], E: Ref = (BARE_ORG.has(id) ? 'org:' : 'aq:') + id, A: Ref = 'aq:' + alk;
  // Ligger esteren som et eget lag, eller er den oppløst? Under metning (ca. 0,9 mol/L for etyletanoat) er det ikke noe lag å se.
  const lag = (x: RateCtx, e: string) => x.n('org:' + e) > 2e-4;
  // Netto fart i mol/s. K ≈ 4 for de fleste karboksylsyrer og primære alkoholer (Berthelot).
  const netto = (x: RateCtx) => {
    const b = blandet(x), V = b ? x.V + x.Vorg : x.V;
    if (V < 1e-6) return 0;
    const c = (r: Ref, st: string) => (x.n(r) + (b ? x.n('org:' + st) : 0)) / V;
    const cE = b ? (x.n('aq:' + id) + x.n('org:' + id)) / V : BARE_ORG.has(id) ? 0.002 * Math.min(1, x.n(E) * 1e3) : x.c(E);
    return 4.7e-5 * f * V * kat(x) * (c(s.ref, s.stoff) * c(A, alk) - (cE * x.n('H2O')) / V / 4) * x.arr(60);
  };
  return ([false, ...(s.olje ? [true] : [])] as boolean[]).map((olje) => rx({
      id: 'forestring-' + (olje ? 'olje-' : '') + id, navn: `Forestring: ${id}`, type: ['organisk'], pil: '⇌', stoich: olje ? { ['org:' + s.stoff]: -1, ['org:' + alk]: -1, ['org:' + id]: 1, H2O: 1 } : { [s.ref]: -1, [A]: -1, [E]: 1, H2O: 1 },
      // I tynn, sur løsning dannes det så lite ester at det verken lukter eller synes. Syre og alkohol som ligger i oljefasen, reagerer der.
      rate: (x) => { if (olje !== (!!s.olje && x.n('org:' + s.stoff) > 20 * x.n(s.ref))) return 0; const r = netto(x); return r > 1e-7 * (x.V + x.Vorg) * 1000 * 0.01 ? r : 0; },
      observasjon: `Det lukter av ${lukt}. ${TUNGE.has(id) ? 'Heller du blandingen i vann, skiller esteren seg ut som dråper.' : 'Heller du blandingen i vann, legger esteren seg som et tynt lag på toppen.'}`,
      forklaring: `${s.navn[0].toUpperCase() + s.navn.slice(1)} og ${alk} gir esteren ${id} og vann i en kondensasjonsreaksjon. Konsentrert svovelsyre er katalysator og binder vann. Reaksjonen er en likevekt med K ≈ 4, så like mengder syre og alkohol gir omtrent 67 % utbytte.`,
      effekter: { lukt }, iakttas: (x) => ((x.n('aq:' + id) + x.n('org:' + id)) / (x.V + x.Vorg) > 0.03 ? undefined : null),
    })).concat([
    rx({
      id: 'hydrolyse-' + id, navn: `Sur hydrolyse av ${id}`, type: ['organisk'], pil: '⇌', stoich: { [E]: -1, H2O: -1, [s.ref]: 1, [A]: 1 },
      rate: (x) => {
        const r = x.pH > 5 && !blandet(x) ? 0 : Math.max(0, -netto(x)), k = 'hydrolysert:' + id;
        if (r > 0) x.mem[k] = Math.min((x.mem[k] ?? 0) + r * forlopt(x, 'hydrolyse:' + id), 1); else if (x.mem[k]) x.mem[k] = 0;
        return r;
      },
      // Nær likevekt går litt ester fram og tilbake uten at noen ser det. Er esteren oppløst, finnes det ikke noe esterlag å se minke.
      iakttas: (x) => ((x.mem['hydrolysert:' + id] ?? 0) > 0.1 * (x.n('aq:' + id) + x.n('org:' + id)) ? (lag(x, id) ? undefined : 'Ingenting synlig skjer, men fruktlukten svekkes.') : null),
      observasjon: 'Esterlaget blir langsomt mindre, og fruktlukten svekkes.', forklaring: 'Hydrolyse er det motsatte av forestring. Mye vann skyver likevekten mot syre og alkohol, og H⁺ katalyserer reaksjonen begge veier.',
    }),
    rx({
      id: 'forsaapning-' + id, navn: `Basisk hydrolyse av ${id}`, type: ['organisk'], stoich: { [E]: -1, 'aq:OH-': -1, [s.anion]: 1, [A]: 1 }, krever: [E],
      rate: (x) => (x.pH < 8 || !vaat(x) ? 0 : kOH * x.V * (BARE_ORG.has(id) ? 0.002 * Math.min(1, x.n(E) * 1e3) : x.c(E)) * cOH(x) * x.arr(47)),
      iakttas: (x) => (lag(x, id) ? undefined : 'Ingenting synlig skjer, men fruktlukten blir borte, og pH synker mens esteren spaltes.'),
      observasjon: 'Esterlaget forsvinner etter hvert, og fruktlukten blir borte.', forklaring: 'OH⁻ angriper karbonylkarbonet i esteren. Syreresten som dannes, reagerer ikke med alkoholen, så den basiske hydrolysen går fullstendig. Med indikator ser man at pH synker mens reaksjonen går.',
    }),
  ]);
}

const FETTSYRE = { triolein: 'aq:oleat-', tristearin: 'aq:stearat-', emulgertfett: 'aq:oleat-' } as const;
const forsaapning = (fett: keyof typeof FETTSYRE, fase: 's' | 'org' | 'aq'): KineticReaction => {
  const F: Ref = `${fase}:${fett}`;
  return rx({
    id: `saapekoking-${fett}-${fase}`, navn: 'Forsåpning av fett', type: ['organisk'], stoich: { [F]: -1, 'aq:OH-': -3, [FETTSYRE[fett]]: 3, 'aq:glyserol': 1 }, krever: [F],
    // Går på grenseflaten mellom fett og lut. Etanol gjør at de blander seg, og såpen som dannes emulgerer resten.
    // Tilpasset omtrent 98 % på 15–20 min ved 70 °C med etanol og omrøring, som i skoleforsøket, og et døgn i kald lut uten (anslag).
    rate: (x) => {
      if (x.pH < 11 || !vaat(x) || (fase === 's' && x.T < C(60))) return 0;
      const et = klem(x.n('aq:etanol') / x.V / 5), saape = met(x.n('aq:oleat-') + x.n('aq:stearat-'), 0.02 * x.V);
      return 9e-6 * x.n(F) * Math.min(tot(x, 'aq:Na+') + tot(x, 'aq:K+'), cOH(x) * 1.5, 8) * (1 + 8 * et) * (1 + 3 * saape) * (0.3 + x.stir) * x.arr(55);
    },
    ...(fase === 'aq' ? { iakttas: (x: RateCtx) => (x.n('org:triolein') > 0 || x.n('aq:emulgertfett') < 1e-4 ? null : undefined) } : {}),
    observasjon: 'Blandingen tykner og blir jevn etter hvert som fettet omdannes. Den skummer når man rister den med vann.',
    forklaring: 'Fett er en triester av glyserol og fettsyrer. Lut hydrolyserer esterbindingene, og det dannes glyserol og fettsyresalter, altså såpe. Med mettet NaCl-løsning felles såpen ut (utsalting).',
    fare: 'Varm, konsentrert lut etser kraftig. Bruk briller og hansker.',
  });
};

// ------------------------------------------------------------------ oksidasjon av alkoholer og aldehyder

interface Alk { a: string; p: Ref; navnP: string; k: number }
const PRIM: Alk[] = [
  { a: 'metanol', p: 'aq:metanal', navnP: 'metanal', k: 0.4 }, { a: 'etanol', p: 'aq:etanal', navnP: 'etanal', k: 1 }, { a: 'propan-1-ol', p: 'aq:propanal', navnP: 'propanal', k: 1 },
  { a: 'butan-1-ol', p: 'aq:butanal', navnP: 'butanal', k: 1 }, { a: 'fenylmetanol', p: 'aq:benzaldehyd', navnP: 'benzaldehyd', k: 4 },
  { a: 'pentan-1-ol', p: 'aq:pentanal', navnP: 'pentanal', k: 1 }, { a: 'heksan-1-ol', p: 'aq:heksanal', navnP: 'heksanal', k: 1 }, { a: 'heptan-1-ol', p: 'aq:heptanal', navnP: 'heptanal', k: 1 },
  { a: '2-metylpropan-1-ol', p: 'aq:2-metylpropanal', navnP: '2-metylpropanal', k: 0.9 }, { a: '3-metylbutan-1-ol', p: 'aq:3-metylbutanal', navnP: '3-metylbutanal', k: 1 },
];
const SEK: Alk[] = [
  { a: 'propan-2-ol', p: 'aq:propanon', navnP: 'propanon', k: 1.5 }, { a: 'butan-2-ol', p: 'aq:butanon', navnP: 'butanon', k: 1.5 }, { a: 'sykloheksanol', p: 'aq:sykloheksanon', navnP: 'sykloheksanon', k: 2 },
  { a: 'pentan-2-ol', p: 'aq:pentan-2-on', navnP: 'pentan-2-on', k: 1.5 }, { a: 'pentan-3-ol', p: 'aq:pentan-3-on', navnP: 'pentan-3-on', k: 1.5 }, { a: 'heksan-2-ol', p: 'aq:heksan-2-on', navnP: 'heksan-2-on', k: 1.5 },
  { a: 'oktan-2-ol', p: 'aq:oktan-2-on', navnP: 'oktan-2-on', k: 1.5 }, { a: 'syklopentanol', p: 'aq:syklopentanon', navnP: 'syklopentanon', k: 2 },
];
const ALD: { a: string; syre: Ref; anion: Ref; navn: string; red: boolean }[] = [
  { a: 'metanal', syre: 'aq:HCOOH', anion: 'aq:HCOO-', navn: 'metansyre', red: true }, { a: 'etanal', syre: 'aq:CH3COOH', anion: 'aq:CH3COO-', navn: 'etansyre', red: true },
  { a: 'propanal', syre: 'aq:propansyre', anion: 'aq:C2H5COO-', navn: 'propansyre', red: true }, { a: 'butanal', syre: 'aq:butansyre', anion: 'aq:C3H7COO-', navn: 'butansyre', red: true },
  { a: 'benzaldehyd', syre: 'aq:benzosyre', anion: 'aq:C6H5COO-', navn: 'benzosyre', red: false },
  { a: 'pentanal', syre: 'aq:pentansyre', anion: 'aq:C4H9COO-', navn: 'pentansyre', red: true }, { a: 'heksanal', syre: 'aq:heksansyre', anion: 'aq:C5H11COO-', navn: 'heksansyre', red: true }, { a: 'heptanal', syre: 'aq:heptansyre', anion: 'aq:heptanoat-', navn: 'heptansyre', red: true },
  { a: '2-metylpropanal', syre: 'aq:2-metylpropansyre', anion: 'aq:isobutyrat-', navn: '2-metylpropansyre', red: true }, { a: '3-metylbutanal', syre: 'aq:3-metylbutansyre', anion: 'aq:isovalerat-', navn: '3-metylbutansyre', red: true },
];
const kCr = (x: RateCtx) => { const h = cH(x); return x.pH > 3 || !vaat(x) ? 0 : 2e-3 * x.V * tot(x, 'aq:CrO4-2') * met(h, 0.5) * 1.5 * x.arr(55); };
const kMn = (x: RateCtx) => (x.pH > 4 || !vaat(x) ? 0 : 6e-3 * x.V * tot(x, 'aq:MnO4-') * (0.2 + met(cH(x), 0.3)) * x.arr(50));
const kMnN = (x: RateCtx) => (x.pH <= 4 || !vaat(x) ? 0 : 1.5e-3 * x.V * tot(x, 'aq:MnO4-') * (1 + 20 * met(cOH(x), 0.1)) * x.arr(50));

const FORKL_PRIM = 'Primære alkoholer oksideres først til aldehyd og videre til karboksylsyre. Karbonatomet med OH-gruppen har H-atomer som kan fjernes.';
const FORKL_SEK = 'Sekundære alkoholer oksideres til ketoner og stopper der. Tertiære alkoholer har ikke noe H-atom på karbonet med OH-gruppen og reagerer ikke.';
const CR_FARE = 'Krom(VI) er giftig og kreftfremkallende. Bruk hansker og avtrekk, og samle avfallet.';

const alkoholer: KineticReaction[] = [
  ...[...PRIM.map((q) => ({ ...q, sek: false })), ...SEK.map((q) => ({ ...q, sek: true }))].flatMap(({ a, p, navnP, k, sek }) => {
    const A: Ref = 'aq:' + a, f = sek ? FORKL_SEK : FORKL_PRIM;
    return [
      rx({
        id: 'krom-' + a, navn: `Dikromat oksiderer ${a}`, type: ['redoks'], stoich: { [A]: -3, 'aq:Cr2O7-2': -1, 'aq:H+': -8, [p]: 3, 'aq:Cr+3': 2, H2O: 7 }, krever: [A, 'aq:CrO4-2'],
        rate: (x) => 0.5 * k * kCr(x) * Math.min(x.c(A), 6), observasjon: 'Den oransje løsningen blir brungrønn og etter hvert grønn.',
        forklaring: `${a[0].toUpperCase() + a.slice(1)} oksideres til ${navnP}, mens oransje dikromat (Cr +6) reduseres til grønt Cr³⁺. ${f}`, fare: CR_FARE,
      }),
      rx({
        id: 'permanganat-' + a, navn: `Permanganat oksiderer ${a}`, type: ['redoks'], stoich: { [A]: -5, 'aq:MnO4-': -2, 'aq:H+': -6, [p]: 5, 'aq:Mn+2': 2, H2O: 8 }, krever: [A, 'aq:MnO4-'],
        rate: (x) => 0.5 * k * kMn(x) * Math.min(x.c(A), 6), observasjon: 'Den fiolette fargen blekner og forsvinner.',
        forklaring: `Permanganat oksiderer ${a} til ${navnP} og reduseres selv til nesten fargeløst Mn²⁺ i sur løsning. ${f}`,
      }),
      ...(a === 'metanol' ? [] : [rx({
        id: 'permanganat-noytral-' + a, navn: `Permanganat og ${a} uten syre`, type: ['redoks', 'felling'],
        stoich: sek ? { [A]: -3, 'aq:MnO4-': -2, [p]: 3, 's:MnO2': 2, 'aq:OH-': 2, H2O: 2 } : { [A]: -3, 'aq:MnO4-': -4, [ALD.find((q) => 'aq:' + q.a === p)!.anion]: 3, 's:MnO2': 4, 'aq:OH-': 1, H2O: 4 },
        rate: (x) => (0.5 * k * kMnN(x) * Math.min(x.c(A), 6)) / (sek ? 1 : 2), observasjon: 'Den fiolette løsningen blir brun og grumsete av brunstein.',
        forklaring: 'Uten syre stopper reduksjonen av permanganat ved MnO₂, som er et brunt bunnfall.', effekter: { form: 'bunnfall' as const },
      })]),
    ];
  }),
  ...ALD.flatMap(({ a, syre, navn }) => {
    const A: Ref = 'aq:' + a;
    return [
      rx({
        id: 'krom-' + a, navn: `Dikromat oksiderer ${a}`, type: ['redoks'], stoich: { [A]: -3, 'aq:Cr2O7-2': -1, 'aq:H+': -8, [syre]: 3, 'aq:Cr+3': 2, H2O: 4 }, krever: [A, 'aq:CrO4-2'],
        rate: (x) => kCr(x) * Math.min(x.c(A), 6), observasjon: 'Den oransje løsningen blir grønn.', forklaring: `Aldehyder oksideres lett. Her blir ${a} til ${navn}, og Cr(VI) til grønt Cr³⁺. Ketoner reagerer ikke.`, fare: CR_FARE,
      }),
      rx({
        id: 'permanganat-' + a, navn: `Permanganat oksiderer ${a}`, type: ['redoks'], stoich: { [A]: -5, 'aq:MnO4-': -2, 'aq:H+': -6, [syre]: 5, 'aq:Mn+2': 2, H2O: 3 }, krever: [A, 'aq:MnO4-'],
        rate: (x) => 3 * kMn(x) * Math.min(x.c(A), 6), observasjon: 'Den fiolette fargen forsvinner raskt.', forklaring: `Aldehydet oksideres videre til ${navn}.`,
      }),
    ];
  }),
  rx({
    id: 'permanganat-metansyre', navn: 'Permanganat oksiderer metansyre', type: ['redoks', 'gassutvikling'], stoich: { 'aq:HCOOH': -5, 'aq:MnO4-': -2, 'aq:H+': -6, 'aq:CO2': 5, 'aq:Mn+2': 2, H2O: 8 }, krever: ['aq:HCOOH', 'aq:MnO4-'],
    rate: (x) => kMn(x) * Math.min(x.c('aq:HCOOH'), 6), observasjon: 'Den fiolette fargen forsvinner, og det bobler litt.', forklaring: 'Metansyre har et H-atom på karbonylkarbonet, akkurat som et aldehyd. Derfor kan den oksideres videre til CO₂, i motsetning til etansyre.',
  }),
];

// ------------------------------------------------------------------ påvisning av aldehyder og reduserende sukkere

/** Åpen aldehydform: sukker → produkter ved oksidasjon (uten elektronmottaker). Disakkarider gir et disakkarid av syra; ligningen skrives med det. */
const RED: { a: string; ut: Record<Ref, number>; vann: number; k: number; penInn?: string; penUt?: string }[] = [
  ...ALD.filter((q) => q.red).map((q) => ({ a: q.a, ut: { [q.anion]: 1 }, vann: 3, k: 1.5 })),
  { a: 'glukose', ut: { 'aq:glukonat-': 1 }, vann: 3, k: 1 }, { a: 'fruktose', ut: { 'aq:glukonat-': 1 }, vann: 3, k: 1.6 }, { a: 'galaktose', ut: { 'aq:glukonat-': 1 }, vann: 3, k: 0.9 },
  { a: 'mannose', ut: { 'aq:glukonat-': 1 }, vann: 3, k: 1 }, { a: 'ribose', ut: { 'aq:pentonat-': 1 }, vann: 3, k: 2 }, { a: 'xylose', ut: { 'aq:pentonat-': 1 }, vann: 3, k: 1.5 }, { a: 'deoksyribose', ut: { 'aq:deoksypentonat-': 1 }, vann: 3, k: 1.5 },
  { a: 'maltose', ut: { 'aq:glukonat-': 1, 'aq:glukose': 1 }, vann: 2, k: 0.6, penInn: 'C₁₂H₂₂O₁₁(aq)', penUt: 'C₁₂H₂₁O₁₂⁻(aq)' },
  { a: 'laktose', ut: { 'aq:glukonat-': 1, 'aq:galaktose': 1 }, vann: 2, k: 0.6, penInn: 'C₁₂H₂₂O₁₁(aq)', penUt: 'C₁₂H₂₁O₁₂⁻(aq)' },
];
const pas = <T extends object>(vilk: unknown, o: T) => (vilk ? o : {});
/** OH⁻-avhengighet: Benedict (pH 10) går langsommere enn Fehling (pH 14). */
const fOH = (x: RateCtx) => (x.pH < 7.5 ? 0 : terskel(x.pH, 9, 0.3) * Math.min(1, Math.pow(cOH(x), 0.15)));
const FEHL_F = 'Aldehydgruppen oksideres til karboksylat, mens Cu²⁺ reduseres til Cu⁺ og faller ut som kobber(I)oksid. Tartrat eller sitrat holder Cu²⁺ i løsning i det basiske miljøet. Ketoner, sukrose og stivelse gir negativ prøve.';

const paavisning: KineticReaction[] = RED.flatMap(({ a, ut, vann, k, penInn, penUt }) => {
  const A: Ref = 'aq:' + a;
  return [
    rx({
      id: 'fehling-' + a, navn: `Fehlings/Benedicts prøve med ${a}`, type: ['redoks', 'felling'], stoich: { [A]: -1, 'aq:Cu+2': -2, 'aq:OH-': -5, ...ut, 's:Cu2O': 1, H2O: vann }, krever: [A, 'aq:Cu+2'],
      ...pas(penInn, { ligning: `${penInn} + 2Cu²⁺(aq) + 5OH⁻(aq) → ${penUt} + Cu₂O(s) + 3H₂O(l)` }),
      rate: (x) => 1.4e-4 * 0.5 * k * x.n('aq:Cu+2') * x.c(A) * fOH(x) * x.arr(100) * 2,
      observasjon: 'Den blå løsningen skifter til grønn, gul og oransje, og det felles ut et mursteinsrødt bunnfall.', forklaring: FEHL_F, effekter: { form: 'bunnfall' },
      // Teksten gjelder bare når kobberet var oppløst (Fehling/Benedict). Ligger det kobberhydroksid i glasset, er det Trommers prøve som forteller det.
      // Teksten gjelder bare når kobberet var oppløst (Fehling og Benedict). Lå kobberet som hydroksid i glasset, er det Trommers prøve som forteller det.
      iakttas: (x) => (x.n('s:Cu2O') > 1.7e-3 * x.V && !x.mem[`trommer:${a}`] ? undefined : null),
    }),
    rx({
      id: 'trommer-' + a, navn: `Kobber(II)hydroksid og ${a}`, type: ['redoks', 'felling'], stoich: { [A]: -1, 's:Cu(OH)2': -2, 'aq:OH-': -1, ...ut, 's:Cu2O': 1, H2O: vann }, krever: [A, 's:Cu(OH)2'],
      ...pas(penInn, { ligning: `${penInn} + 2Cu(OH)₂(s) + OH⁻(aq) → ${penUt} + Cu₂O(s) + 3H₂O(l)` }),
      // Trommers prøve er ferdig i løpet av sekunder når blandingen kokes, og tar minutter ved 60–80 °C. Med nok sukker rekker
      // ikke kobberhydroksidet å bli svart kobber(II)oksid, som er det negative utfallet (PCC Academy, «Trommer's test»).
      rate: (x) => { const b = x.n('s:Cu(OH)2'); if (b > 1e-5) x.mem[`trommer:${a}`] = 1; return 7e-4 * k * b * met(x.c(A), 0.1) * fOH(x) * x.arr(100); },
      observasjon: 'Det blå bunnfallet blir gult og så mursteinsrødt.', forklaring: FEHL_F, effekter: { form: 'bunnfall' }, iakttas: (x) => (x.n('s:Cu2O') > 1.7e-3 * x.V ? undefined : null),
    }),
    rx({
      id: 'tollens-' + a, navn: `Tollens prøve (sølvspeil) med ${a}`, type: ['redoks', 'felling'],
      stoich: { [A]: -1, 'aq:Ag(NH3)2+': -2, 'aq:OH-': -3, ...ut, 's:Ag': 2, 'aq:NH3': 4, H2O: vann - 1 }, krever: [A, 'aq:Ag(NH3)2+'],
      ...pas(penInn, { ligning: `${penInn} + 2Ag(NH₃)₂⁺(aq) + 3OH⁻(aq) → ${penUt} + 2Ag(s) + 4NH₃(aq) + 2H₂O(l)` }),
      rate: (x) => 3e-3 * 0.5 * k * x.V * x.c('aq:Ag(NH3)2+') * 2 * x.c(A) * terskel(x.pH, 9.2, 0.3) * (1 + 3 * met(cOH(x), 0.05)) * x.arr(80),
      observasjon: 'Løsningen mørkner først. Så legger det seg et blankt sølvspeil på innsiden av glasset.',
      forklaring: 'Diamminsølv(I)-ionet reduseres til sølv, og aldehydet oksideres til karboksylat. Sølvet fester seg til rent glass som et speil. Ketoner gir negativ prøve.',
      effekter: { form: 'belegg' }, fare: 'Tollens reagens må lages rett før bruk og surgjøres etterpå. Det kan danne eksplosivt sølvnitrid når det står.',
    }),
  ];
});

const DNFH: [string, string][] = [['metanal', 'metanal-dnfh'], ['etanal', 'etanal-dnfh'], ['propanal', 'propanal-dnfh'], ['benzaldehyd', 'benzaldehyd-dnfh'], ['propanon', 'propanon-dnfh'], ['butanon', 'butanon-dnfh'],
  ...['butanal', 'pentanal', 'heksanal', '2-metylpropanal', '3-metylbutanal', 'pentan-2-on', 'pentan-3-on', 'heksan-2-on', 'sykloheksanon', 'syklopentanon', 'acetofenon', 'kanelaldehyd'].map((a): [string, string] => [a, `${a}-dnfh`])];
const dnfh = DNFH.map(([a, p]) => rx({
  id: 'dnfh-' + a, navn: `2,4-DNFH og ${a}`, type: ['organisk', 'felling'], stoich: { ['aq:' + a]: -1, 'aq:2,4-dinitrofenylhydrazin': -1, ['s:' + p]: 1, H2O: 1 },
  rate: (x) => x.V * 8 * Math.min(x.c('aq:' + a), 0.5) * tot(x, 'aq:2,4-dinitrofenylhydrazin') * (0.1 + met(cH(x), 0.05)) * x.arr(45),
  observasjon: 'Det dannes straks et tykt, gult til oransje bunnfall.', forklaring: 'Karbonylgruppen i aldehyder og ketoner kondenserer med 2,4-dinitrofenylhydrazin til et tungtløselig hydrazon. Alkoholer, karboksylsyrer og estere gir ingen reaksjon. Smeltepunktet til hydrazonet avslører hvilket stoff man hadde.', effekter: { form: 'bunnfall' },
}));

/**
 * Hvor mye av jodet som er blitt til HOI og IO⁻ i luten, 0–1. I₂ + OH⁻ ⇌ HOI + I⁻ har K = 54 (fra 5,4·10⁻¹³ for hydrolysen i vann), pKa(HOI) er 10,6, og I₃⁻ holder
 * på jodet (K = 700). Det er disse formene som reagerer i base. I svak base med mye jodid (elefanttannkrem) er det nesten ingenting av dem, og jodet blir værende.
 */
export const hypojoditt = (x: RateCtx) => { const oh = cOH(x), i = Math.max(x.c('aq:I-'), 1e-6), q = ((54 * oh) / i / (1 + 700 * i)) * (1 + oh / 4e-4); return q / (1 + q); };
/** Metylketoner og alkoholer som oksideres til dem. n = I₂ per molekyl. Alkoholene må først oksideres av hypojoditt. Det er det langsomste trinnet, så der teller jodet med: k i L²/(mol²·s). */
const JODOFORM: { a: string; st: Record<Ref, number>; k: number; Ea: number; alk?: boolean }[] = [
  { a: 'propanon', st: { 'aq:I2': -3, 'aq:OH-': -4, 'aq:CH3COO-': 1, 'aq:I-': 3, H2O: 3 }, k: 0.25, Ea: 45 }, { a: 'butanon', st: { 'aq:I2': -3, 'aq:OH-': -4, 'aq:C2H5COO-': 1, 'aq:I-': 3, H2O: 3 }, k: 0.12, Ea: 45 },
  { a: 'pentan-2-on', st: { 'aq:I2': -3, 'aq:OH-': -4, 'aq:C3H7COO-': 1, 'aq:I-': 3, H2O: 3 }, k: 0.1, Ea: 45 },
  { a: 'etanal', st: { 'aq:I2': -3, 'aq:OH-': -4, 'aq:HCOO-': 1, 'aq:I-': 3, H2O: 3 }, k: 0.6, Ea: 45 }, { a: 'etanol', st: { 'aq:I2': -4, 'aq:OH-': -6, 'aq:HCOO-': 1, 'aq:I-': 5, H2O: 5 }, k: 0.01, Ea: 60, alk: true },
  { a: 'propan-2-ol', st: { 'aq:I2': -4, 'aq:OH-': -6, 'aq:CH3COO-': 1, 'aq:I-': 5, H2O: 5 }, k: 0.01, Ea: 60, alk: true },
  ...([['heksan-2-on', 'aq:C4H9COO-', 0.09], ['heptan-2-on', 'aq:C5H11COO-', 0.09], ['acetofenon', 'aq:C6H5COO-', 0.1]] as [string, Ref, number][]).map(([a, syre, k]) => ({ a, st: { 'aq:I2': -3, 'aq:OH-': -4, [syre]: 1, 'aq:I-': 3, H2O: 3 }, k, Ea: 45 })),
  ...([['butan-2-ol', 'aq:C2H5COO-', 0.008], ['pentan-2-ol', 'aq:C3H7COO-', 0.007], ['heksan-2-ol', 'aq:C4H9COO-', 0.007]] as [string, Ref, number][]).map(([a, syre, k]) => ({ a, st: { 'aq:I2': -4, 'aq:OH-': -6, [syre]: 1, 'aq:I-': 5, H2O: 5 }, k, Ea: 60, alk: true })),
];
/** Jodoform hydrolyseres i varm lut. Prøven gjøres derfor ved høyst 60 °C (Vogel); det er borte rundt 75 °C (anslag). */
const jodoformVarme = (x: RateCtx) => klem((348 - x.T) / 10, 0);
/** Finnes det et stoff som gir jodoformprøve? Da rekker ikke jodet å disproporsjonere (brukes av jod-base). */
export const jodoformSubstrat = (x: RateCtx) => jodoformVarme(x) > 0 && JODOFORM.some((q) => x.n('aq:' + q.a) > (q.alk ? 0.02 : 1e-3) * x.V);
const jodoform = JODOFORM.map(({ a, st, k, Ea, alk }) => rx({
  id: 'jodoform-' + a, navn: `Jodoformprøven med ${a}`, type: ['organisk', 'felling'], stoich: { ['aq:' + a]: -1, ...st, 's:trijodmetan': 1 }, krever: ['aq:' + a, 'aq:I2'],
  // For ketoner er dannelsen av enolat langsomst, så farten avhenger ikke av jodkonsentrasjonen.
  // Hydrogenperoksid reduserer hypojoditt, så prøven virker ikke der.
  rate: (x) => (x.pH < 9 || x.n('aq:' + a) < 0.005 * x.V || tot(x, 'aq:H2O2') > 1e-3 ? 0 : k * x.V * Math.min(x.c('aq:' + a), 3) * Math.min(cOH(x), 1) * (alk ? tot(x, 'aq:I2') * hypojoditt(x) : met(tot(x, 'aq:I2'), 2e-4)) * x.arr(Ea) * jodoformVarme(x)),
  observasjon: `Den brune jodfargen ${alk ? 'blekner langsomt' : 'forsvinner'}, og det kommer et lysegult bunnfall med sykehuslukt.`, forklaring: 'Jod og base spalter metylketoner (CH₃–CO–) til gult jodoform, CHI₃, og et karboksylat. Etanol og sekundære alkoholer med CH₃–CHOH– oksideres først av jodet og gir også positiv prøve. Metanol og propan-1-ol gjør det ikke.', effekter: { form: 'bunnfall', lukt: 'antiseptisk, sykehus' }, iakttas: (x) => (x.n('s:trijodmetan') > 2e-5 * x.V ? undefined : null),
}));

// ------------------------------------------------------------------ umettede forbindelser, halogenalkaner og aromater

const addisjon = (id: string, navn: string, st: Record<Ref, number>, fase: 'aq' | 'org', alken: string, k: number): KineticReaction => rx({
  id, navn, type: ['organisk'], stoich: st,
  rate: (x) => { const V = fase === 'aq' ? x.V : x.Vorg; return k * V * x.c(`${fase}:Br2`) * x.c(`${fase}:${alken}`) * (0.1 + x.stir); },
  observasjon: 'Den oransjebrune fargen til bromet forsvinner.', forklaring: 'Brom adderes til dobbeltbindingen, og det dannes et fargeløst dibromalkan. Alkaner har ingen dobbeltbinding og avfarger ikke brom i mørket. Derfor er dette en prøve på umettede forbindelser.', fare: 'Brom er giftig og etsende. Avtrekk og hansker.',
});

const umettet: KineticReaction[] = [
  addisjon('brom-sykloheksen', 'Brom og sykloheksen', { 'org:sykloheksen': -1, 'org:Br2': -1, 'org:1,2-dibromsykloheksan': 1 }, 'org', 'sykloheksen', 5),
  addisjon('bromvann-sykloheksen', 'Bromvann og sykloheksen', { 'aq:sykloheksen': -1, 'aq:Br2': -1, 'org:1,2-dibromsykloheksan': 1 }, 'aq', 'sykloheksen', 400),
  addisjon('brom-heksen', 'Brom og heks-1-en', { 'org:heks-1-en': -1, 'org:Br2': -1, 'org:1,2-dibromheksan': 1 }, 'org', 'heks-1-en', 5),
  addisjon('brom-eten', 'Bromvann og eten', { 'aq:eten': -1, 'aq:Br2': -1, 'aq:1,2-dibrometan': 1 }, 'aq', 'eten', 400),
  ...([['propen', '1,2-dibrompropan'], ['but-1-en', '1,2-dibrombutan'], ['but-2-en', '2,3-dibrombutan'], ['2-metylpropen', '1,2-dibrom-2-metylpropan'], ['buta-1,3-dien', '1,4-dibrombut-2-en']] as const).map(([a, p]) => addisjon(`brom-${a}`, `Bromvann og ${a}`, { [`aq:${a}`]: -1, 'aq:Br2': -1, [`org:${p}`]: 1 }, 'aq', a, 400)),
  addisjon('brom-etyn', 'Bromvann og etyn', { 'aq:etyn': -1, 'aq:Br2': -2, 'org:1,1,2,2-tetrabrometan': 1 }, 'aq', 'etyn', 3),
  ...([['pent-1-en', '1,2-dibrompentan'], ['hept-1-en', '1,2-dibromheptan'], ['okt-1-en', '1,2-dibromoktan'], ['heks-2-en', '2,3-dibromheksan'], ['2-metylbut-2-en', '2,3-dibrom-2-metylbutan'], ['isopren', '1,4-dibrom-2-metylbut-2-en'], ['styren', '1,2-dibrom-1-fenyletan'], ['pinen', '2,6-dibrombornan']] as const)
    .map(([a, p]) => addisjon(`brom-${a}`, `Brom og ${a}`, { [`org:${a}`]: -1, 'org:Br2': -1, [`org:${p}`]: 1 }, 'org', a, 5)),
  addisjon('brom-limonen', 'Brom og limonen', { 'org:limonen': -1, 'org:Br2': -2, 'org:limonentetrabromid': 1 }, 'org', 'limonen', 5),
  rx({
    id: 'brom-heksan-lys', navn: 'Brom og heksan i lys', type: ['organisk'], stoich: { 'org:heksan': -1, 'org:Br2': -1, 'org:1-bromheksan': 1, 'g:HBr': 1 },
    rate: (x) => (x.lys < 0.35 ? 0 : 4e-3 * Math.pow(x.lys, 1.2) * x.n('org:Br2') * met(x.c('org:heksan'), 1)),
    observasjon: 'Bromfargen blekner langsomt i lyset, og det stiger opp en sur gass. Holder du fuktig, blått lakmuspapir over åpningen, blir det rødt.',
    forklaring: 'Lyset spalter Br₂ i radikaler som bytter ut et H-atom i alkanet. Det er en substitusjon, og HBr er biprodukt. I praksis dannes en blanding av 1-, 2- og 3-bromheksan.', fare: 'Brom er giftig og etsende. Avtrekk og hansker.',
  }),
  rx({
    id: 'brom-sykloheksan-lys', navn: 'Brom og sykloheksan i lys', type: ['organisk'], stoich: { 'org:sykloheksan': -1, 'org:Br2': -1, 'org:bromsykloheksan': 1, 'g:HBr': 1 },
    rate: (x) => (x.lys < 0.35 ? 0 : 1.3e-2 * Math.pow(x.lys, 1.2) * x.n('org:Br2') * met(x.c('org:sykloheksan'), 1)),
    observasjon: 'Bromfargen blekner langsomt i lyset, og det stiger opp en sur gass. Holder du fuktig, blått lakmuspapir over åpningen, blir det rødt.',
    forklaring: 'Lyset spalter Br₂ i radikaler som bytter ut et H-atom i sykloheksanet. Det er en substitusjon, og HBr er biprodukt.', fare: 'Brom er giftig og etsende. Avtrekk og hansker.',
  }),
  rx({
    id: 'brom-triolein', navn: 'Brom og umettet fett', type: ['organisk'], stoich: { 'org:triolein': -1, 'org:Br2': -3, 'org:heksabromtriolein': 1 },
    rate: (x) => (5 / 3) * x.Vorg * x.c('org:Br2') * 3 * x.c('org:triolein') * (0.1 + x.stir),
    observasjon: 'Bromfargen forsvinner når oljen ristes med bromvannet.', forklaring: 'Fettsyrekjedene i oljen har dobbeltbindinger, og hver av dem adderer ett Br₂. Jo mer umettet fettet er, desto mer brom (eller jod) tar det opp. Det er grunnlaget for jodtallet.',
  }),
  rx({
    id: 'baeyer-eten', navn: 'Baeyers prøve med eten', type: ['redoks', 'organisk', 'felling'], stoich: { 'aq:eten': -3, 'aq:MnO4-': -2, H2O: -4, 'aq:etan-1,2-diol': 3, 's:MnO2': 2, 'aq:OH-': 2 }, krever: ['aq:eten', 'aq:MnO4-'],
    rate: (x) => 40 * x.V * x.c('aq:eten') * tot(x, 'aq:MnO4-'), observasjon: 'Den fiolette fargen forsvinner, og løsningen blir brun og grumsete.', forklaring: 'Permanganat oksiderer dobbeltbindingen til en diol. Alkaner reagerer ikke.', effekter: { form: 'bunnfall' },
  }),
  rx({
    id: 'baeyer-propen', navn: 'Baeyers prøve med propen', type: ['redoks', 'organisk', 'felling'], stoich: { 'aq:propen': -3, 'aq:MnO4-': -2, H2O: -4, 'aq:propan-1,2-diol': 3, 's:MnO2': 2, 'aq:OH-': 2 }, krever: ['aq:propen', 'aq:MnO4-'],
    rate: (x) => 40 * x.V * x.c('aq:propen') * tot(x, 'aq:MnO4-'), observasjon: 'Den fiolette fargen forsvinner, og løsningen blir brun og grumsete.', forklaring: 'Permanganat oksiderer dobbeltbindingen til en diol.', effekter: { form: 'bunnfall' },
  }),
  ...([['but-1-en', 'butan-1,2-diol'], ['but-2-en', 'butan-2,3-diol'], ['2-metylpropen', '2-metylpropan-1,2-diol'], ['pent-1-en', 'pentan-1,2-diol', 1], ['heks-1-en', 'heksan-1,2-diol', 1], ['hept-1-en', 'heptan-1,2-diol', 1], ['okt-1-en', 'oktan-1,2-diol', 1], ['heks-2-en', 'heksan-2,3-diol', 1],
    ['2-metylbut-2-en', '2-metylbutan-2,3-diol', 1], ['isopren', '3-metylbut-3-en-1,2-diol', 1], ['styren', '1-fenyletan-1,2-diol', 1], ['limonen', 'limonen-1,2-diol', 1], ['pinen', 'pinandiol', 1]] as [string, string, 1?][]).map(([a, p, lag]) => {
    const A: Ref = `${lag ? 'org' : 'aq'}:${a}`;
    return rx({
      id: `baeyer-${a}`, navn: `Baeyers prøve med ${a}`, type: ['redoks', 'organisk', 'felling'], stoich: { [A]: -3, 'aq:MnO4-': -2, H2O: -4, [`aq:${p}`]: 3, 's:MnO2': 2, 'aq:OH-': 2 }, krever: [A, 'aq:MnO4-'],
      // Et alken som ligger som et lag oppå, må ristes inn i permanganatløsningen, på samme måte som sykloheksen.
      rate: (x) => (lag ? (x.V > 1e-6 ? 0.07 * x.V * met(x.c(A), 1) * tot(x, 'aq:MnO4-') * (0.2 + x.stir) : 0) : 40 * x.V * x.c(A) * tot(x, 'aq:MnO4-')),
      observasjon: 'Den fiolette fargen forsvinner, og løsningen blir brun og grumsete.', forklaring: `Permanganat oksiderer dobbeltbindingen i ${a} til en diol, ${p}. Alkaner reagerer ikke.`, effekter: { form: 'bunnfall' },
    });
  }),
  rx({
    id: 'baeyer-sykloheksen', navn: 'Baeyers prøve med sykloheksen', type: ['redoks', 'felling'], stoich: { 'aq:sykloheksen': -3, 'aq:MnO4-': -8, 'aq:adipat-2': 3, 's:MnO2': 8, 'aq:OH-': 2, H2O: 2 },
    rate: (x) => (x.pH <= 3 ? 0 : 25 * x.V * x.c('aq:sykloheksen') * tot(x, 'aq:MnO4-') * (0.2 + x.stir)), observasjon: 'Den fiolette fargen forsvinner, og det dannes brun grums.',
    forklaring: 'Permanganat oksiderer dobbeltbindingen, først til sykloheksan-1,2-diol. Med nok permanganat åpnes ringen, og sluttproduktet er heksandisyre (adipinsyre). Sykloheksan reagerer ikke.', effekter: { form: 'bunnfall' },
  }),
  rx({
    id: 'baeyer-sykloheksen-sur', navn: 'Surt permanganat og sykloheksen', type: ['redoks'], stoich: { 'aq:sykloheksen': -5, 'aq:MnO4-': -8, 'aq:H+': -24, 'aq:heksandisyre': 5, 'aq:Mn+2': 8, H2O: 12 }, krever: ['aq:sykloheksen', 'aq:MnO4-'],
    rate: (x) => (x.pH > 3 ? 0 : 25 * x.V * x.c('aq:sykloheksen') * tot(x, 'aq:MnO4-') * (0.2 + x.stir)), observasjon: 'Den fiolette fargen forsvinner.', forklaring: 'Dobbeltbindingen brytes, og ringen åpnes til heksandisyre. I syre reduseres permanganat helt til Mn²⁺.',
  }),
  rx({
    id: 'lucas-tertiaer', navn: 'Lucas-prøven: tertiær alkohol', type: ['organisk'], stoich: { 'aq:2-metylpropan-2-ol': -1, 'aq:H+': -1, 'aq:Cl-': -1, 'org:2-klor-2-metylpropan': 1, H2O: 1 }, krever: ['aq:2-metylpropan-2-ol', 'aq:Cl-'],
    rate: (x) => { const c = Math.min(tot(x, 'aq:Cl-'), 14); return x.pH > 0 || c < 5 ? 0 : 0.03 * Math.pow(c / 11, 5) * x.n('aq:2-metylpropan-2-ol') * x.arr(70) * (1 + 3 * met(tot(x, 'aq:Zn+2'), 1)); },
    observasjon: 'Blandingen blir blakk nesten med en gang, og det skiller seg ut et fargeløst lag.', forklaring: 'Den tertiære alkoholen danner et stabilt karbokation som tar opp Cl⁻ (Sₙ1). Kloralkanet er uløselig i vann. Sekundære alkoholer bruker 5–10 minutter, og primære reagerer ikke merkbart uten varme.', fare: 'Konsentrert saltsyre etser og avgir HCl-damp.',
  }),
  rx({
    id: 'hydrolyse-tBuCl', navn: 'Hydrolyse av 2-klor-2-metylpropan', type: ['organisk'], stoich: { 'aq:2-klor-2-metylpropan': -1, H2O: -1, 'aq:2-metylpropan-2-ol': 1, 'aq:H+': 1, 'aq:Cl-': 1 },
    rate: (x) => { const c = tot(x, 'aq:Cl-'); return c > 5 ? 0 : 0.03 * Math.pow(klem(x.c('H2O') / 55), 3) * x.n('aq:2-klor-2-metylpropan') * x.arr(94); },
    observasjon: 'Løsningen blir surere.', forklaring: 'Reaksjonen er av første orden (Sₙ1): farten avhenger bare av konsentrasjonen av kloralkanet, ikke av OH⁻.',
  }),
  ...([['brometan', 'etanol', 'Br', 8.7e-5, 89], ['1-brombutan', 'butan-1-ol', 'Br', 6e-5, 89], ['1-klorbutan', 'butan-1-ol', 'Cl', 8e-7, 95], ['1-jodbutan', 'butan-1-ol', 'I', 1.2e-4, 89],
    ['1-brompropan', 'propan-1-ol', 'Br', 6.5e-5, 89], ['2-brompropan', 'propan-2-ol', 'Br', 1.8e-6, 92], ['2-brombutan', 'butan-2-ol', 'Br', 1.5e-6, 92], ['1-klorpropan', 'propan-1-ol', 'Cl', 8e-7, 95], ['jodmetan', 'metanol', 'I', 6.4e-5, 91], ['jodetan', 'etanol', 'I', 8.9e-5, 89], ['2-jodpropan', 'propan-2-ol', 'I', 3e-6, 92], ['benzylklorid', 'fenylmetanol', 'Cl', 5e-5, 85]] as const).map(([h, alk, X, k, Ea]) => rx({
    id: 'sn2-' + h, navn: `${h} og lut`, type: ['organisk'], stoich: { ['aq:' + h]: -1, 'aq:OH-': -1, ['aq:' + alk]: 1, [`aq:${X}-`]: 1 }, krever: ['aq:' + h],
    rate: (x: RateCtx) => (x.pH < 9 ? 0 : k * x.V * x.c('aq:' + h) * cOH(x) * x.arr(Ea)), observasjon: 'Laget av halogenalkan blir langsomt mindre. Surgjør du en prøve med HNO₃, gir den bunnfall med AgNO₃.',
    forklaring: `OH⁻ bytter ut halogenatomet i ett trinn (Sₙ2). Det dannes ${alk}. Jodalkaner reagerer raskest og kloralkaner langsomst, fordi C–Cl-bindingen er sterkest.`,
  })),
  rx({
    id: 'brom-fenol', navn: 'Bromvann og fenol', type: ['organisk', 'felling'], stoich: { 'aq:fenol': -1, 'aq:Br2': -3, 's:2,4,6-tribromfenol': 1, 'aq:H+': 3, 'aq:Br-': 3 },
    rate: (x) => 500 * x.V * tot(x, 'aq:fenol') * tot(x, 'aq:Br2'), observasjon: 'Bromfargen forsvinner straks, og det dannes et hvitt, flokkete bunnfall med antiseptisk lukt.', forklaring: 'OH-gruppen aktiverer ringen, så tre H-atomer byttes ut med brom uten katalysator. Benzen reagerer ikke med bromvann.', effekter: { form: 'bunnfall', lukt: 'antiseptisk' }, fare: 'Fenol og brom er giftige og etsende. Avtrekk og hansker.',
  }),
  rx({
    id: 'dehydrering-etanol', navn: 'Dehydrering av etanol til eten', type: ['organisk', 'gassutvikling'], stoich: { 'aq:etanol': -1, 'g:eten': 1, H2O: 1 },
    rate: (x) => (x.T < C(130) ? 0 : x.n('aq:etanol') * konsSvovel(x) * 4e-3 * Math.exp((-125000 / 8.314) * (1 / x.T - 1 / C(170)))),
    observasjon: 'Den varme blandingen mørkner og skummer, og det utvikles en brennbar gass. Ledes den i bromvann, forsvinner bromfargen.', forklaring: 'Konsentrert svovelsyre trekker vann ut av etanol ved ca. 170 °C, og det dannes eten. Ved ca. 140 °C dannes mest eter.', fare: 'Varm konsentrert svovelsyre er svært etsende.',
  }),
  rx({
    id: 'eterdannelse', navn: 'Etanol til dietyleter', type: ['organisk'], stoich: { 'aq:etanol': -2, 'aq:dietyleter': 1, H2O: 1 },
    rate: (x) => (x.T < C(110) ? 0 : 0.5 * x.n('aq:etanol') * konsSvovel(x) * 2.5e-3 * Math.exp((-90000 / 8.314) * (1 / x.T - 1 / C(140)))),
    observasjon: 'Det dannes en lettflyktig væske med søtlig lukt, som koker av.', forklaring: 'To etanolmolekyler kondenserer til dietyleter når svovelsyra ikke er for varm.', effekter: { lukt: 'eter' }, fare: 'Eterdamp er ekstremt brannfarlig.',
  }),
  rx({
    id: 'dehydrering-sykloheksanol', navn: 'Dehydrering av sykloheksanol', type: ['organisk'], stoich: { 'aq:sykloheksanol': -1, 'org:sykloheksen': 1, H2O: 1 },
    rate: (x) => (x.T < C(80) ? 0 : x.n('aq:sykloheksanol') * met(kat(x), 0.3) * 4e-3 * Math.exp((-110000 / 8.314) * (1 / x.T - 1 / C(130)))),
    observasjon: 'Det dannes en klar væske som ikke blander seg med vann. Den avfarger bromvann.', forklaring: 'Syra protonerer OH-gruppen, vann spaltes av, og det dannes en dobbeltbinding.',
  }),
];

// ------------------------------------------------------------------ synteser og svovelsyre som vanntrekker

const synteser: KineticReaction[] = [
  ...(['org', 'aq'] as const).map((f) => rx({
    id: 'aspirin-' + f, navn: 'Syntese av acetylsalisylsyre', type: ['organisk'], stoich: { [`${f}:salisylsyre`]: -1, [`${f}:etansyreanhydrid`]: -1, [f === 'org' ? 'org:acetylsalisylsyre' : 'aq:acetylsalisylsyre']: 1, 'aq:CH3COOH': 1 },
    rate: (x) => { const V = f === 'org' ? x.Vorg : x.V; return V < 1e-6 ? 0 : 4e-5 * V * x.c(`${f}:salisylsyre`) * x.c(`${f}:etansyreanhydrid`) * (1 + 25 * met(kat(x), 0.1)) * x.arr(65); },
    observasjon: 'Det hvite pulveret løser seg etter hvert. Når blandingen kjøles og får vann i seg, felles det ut hvite nåler.',
    forklaring: 'Fenolgruppen i salisylsyre forestres med etansyreanhydrid. En dråpe konsentrert syre er katalysator. Med FeCl₃ kan man sjekke renheten: rester av salisylsyre gir fiolett farge.', fare: 'Etansyreanhydrid etser og irriterer luftveiene. Avtrekk.',
  })),
  rx({
    id: 'hydrolyse-anhydrid', navn: 'Etansyreanhydrid og vann', type: ['organisk'], stoich: { 'aq:etansyreanhydrid': -1, H2O: -1, 'aq:CH3COOH': 2 },
    rate: (x) => 2.7e-3 * (x.c('H2O') / 55) * x.n('aq:etansyreanhydrid') * (1 + 3 * Math.min(cH(x), 2) + 300 * Math.min(cOH(x), 1)) * x.arr(45), observasjon: 'Dråpene med anhydrid forsvinner langsomt, og blandingen lukter eddik.', iakttas: (x) => (varmer(x, x.n('aq:etansyreanhydrid'), 57) ? 'Dråpene med anhydrid forsvinner langsomt, og blandingen blir varm og lukter eddik.' : undefined), forklaring: 'Anhydridet tar opp vann og blir til to molekyler etansyre.', effekter: { lukt: 'eddik' }, fare: 'Etansyreanhydrid etser og irriterer luftveiene. Avtrekk.',
  }),
  rx({
    id: 'hydrolyse-acetylsalisylsyre', navn: 'Hydrolyse av acetylsalisylsyre', type: ['organisk'], stoich: { 'aq:acetylsalisylat-': -1, 'aq:OH-': -1, 'aq:Hsalisylat-': 1, 'aq:CH3COO-': 1 }, krever: ['aq:acetylsalisylat-'],
    rate: (x) => (x.pH < 9 ? 0 : 0.12 * x.V * x.c('aq:acetylsalisylat-') * cOH(x) * x.arr(50)), observasjon: 'Løsningen holder seg klar. Surgjør du en prøve, gir den sterk fiolett farge med FeCl₃.', forklaring: 'Esterbindingen i acetylsalisylsyre brytes av base ved oppvarming. Det frigjøres salisylat og acetat.',
  }),
  rx({
    id: 'acetanilid', navn: 'Anilin og etansyreanhydrid', type: ['organisk'], stoich: { 'aq:anilin': -1, 'aq:etansyreanhydrid': -1, 'aq:acetanilid': 1, 'aq:CH3COOH': 1 }, rate: (x) => 10 * x.V * x.c('aq:anilin') * x.c('aq:etansyreanhydrid') * x.arr(40),
    observasjon: 'Blandingen blir varm, og det felles ut hvite krystaller.', forklaring: 'Aminogruppen angriper anhydridet, og det dannes et amid.', fare: 'Anilin er giftig og tas opp gjennom huden.',
  }),
  // Claisen–Schmidt: benzaldehyd og et keton i lut. I 1 mol/L lut og halvparten etanol kommer det gult bunnfall etter et par minutter, og det er ferdig på en halvtime.
  ...([['propanon', 'dibenzalaceton', 2, 0.04], ['acetofenon', 'kalkon', 1, 0.06]] as const).map(([k, p, n, fart]) => rx({
    id: 'aldol-' + p, navn: `Benzaldehyd og ${k} i lut`, type: ['organisk'], stoich: { 'aq:benzaldehyd': -n, ['aq:' + k]: -1, ['aq:' + p]: 1, H2O: n }, krever: ['aq:benzaldehyd', 'aq:' + k],
    rate: (x: RateCtx) => (x.pH < 11 ? 0 : fart * x.V * x.c('aq:benzaldehyd') * Math.min(x.c('aq:' + k), 2) * Math.min(cOH(x), 2) * x.arr(45)),
    iakttas: (x: RateCtx) => (x.n('s:' + p as Ref) > 1e-6 ? undefined : null),
    observasjon: `Løsningen blir gul og grumset, og ${p} faller ut som ${p === 'kalkon' ? 'lysegule' : 'gule'} krystaller.`,
    forklaring: `Luten tar et proton fra ketonet, og ionet angriper karbonylgruppen i benzaldehyd. Når det spaltes av vann, blir det en dobbeltbinding${n === 2 ? ' på hver side av karbonylgruppen' : ''}. Reaksjonen heter Claisen–Schmidt-kondensasjon.`,
  })),
  // Paracetamol lages i skolelaben av 4-aminofenol og etansyreanhydrid i vann ved 80 °C. Aminogruppen er mer nukleofil enn vannet,
  // så amidet vinner over hydrolysen av anhydridet. Produktet krystalliserer når løsningen kjøles: 1,28 g/100 mL ved 20 °C.
  rx({
    id: 'paracetamol', navn: '4-aminofenol og etansyreanhydrid', type: ['organisk'], stoich: { 'aq:4-aminofenol': -1, 'aq:etansyreanhydrid': -1, 'aq:paracetamol': 1, 'aq:CH3COOH': 1 },
    rate: (x) => 10 * x.V * x.c('aq:4-aminofenol') * x.c('aq:etansyreanhydrid') * x.arr(40),
    observasjon: 'Blandingen blir varm, og det grumsete stoffet går i løsning.', forklaring: 'Aminogruppen angriper anhydridet, og det dannes et amid: paracetamol. Kjøles løsningen i isbad, felles det ut hvite krystaller.',
  }),
  ...([['dekandioyldiklorid', 'nylon-6.10', 'Nylon 6,10'], ['heksandioyldiklorid', 'nylon-6.6', 'Nylon 6,6']] as const).map(([k, p, navn]) => rx({
    id: p, navn: `${navn} på grenseflaten`, type: ['organisk', 'polymerisering'], stoich: { ['org:' + k]: -1, 'aq:heksan-1,6-diamin': -1, ['s:' + p]: 1, 'aq:H+': 2, 'aq:Cl-': 2 },
    // Hinnen bremser reaksjonen; omrøring eller å trekke ut tråden gir ny grenseflate.
    rate: (x: RateCtx) => 6e-6 * emulsjon(x) * met(x.c('org:' + k), 0.1) * met(tot(x, 'aq:heksan-1,6-diamin'), 0.1),
    observasjon: 'Der de to væskene møtes, dannes det straks en hvit hinne. Den kan løftes opp med en pinsett og trekkes ut til en lang tråd.',
    forklaring: 'Diaminet i vannfasen og disyrekloridet i den upolare fasen kondenserer på grenseflaten til et polyamid. HCl spaltes av og nøytraliseres av overskudd av amin eller lut.', effekter: { form: 'fiber' as const }, fare: 'Disyreklorider etser. Bruk hansker, og skyll tråden før du tar på den.',
  })),
  ...([['dekandioyldiklorid', 'sebasat-2', 'Dekandioyldiklorid'], ['heksandioyldiklorid', 'adipat-2', 'Heksandioyldiklorid']] as const).map(([k, p, navn]) => rx({
    id: k + '-vann', navn: `${navn} og vann`, type: ['organisk'], stoich: { ['org:' + k]: -1, H2O: -2, ['aq:' + p]: 1, 'aq:H+': 4, 'aq:Cl-': 2 },
    // Aminet er en mye bedre nukleofil enn OH⁻ og vann, så hydrolysen merkes først når det er lite amin igjen.
    rate: (x: RateCtx) => (vaat(x) ? 3e-6 * emulsjon(x) * met(x.c('org:' + k), 0.1) * (0.01 + met(cOH(x), 0.1)) : 0),
    iakttas: (x: RateCtx) => (x.n('s:nylon-6.6') + x.n('s:nylon-6.10') > 1e-7 || tot(x, 'aq:heksan-1,6-diamin') > 1e-3 ? null : undefined),
    observasjon: 'Dikloridet forsvinner sakte fra den upolare fasen uten at det dannes noe fast stoff.',
    forklaring: 'Syrekloridet blir hydrolysert til en dikarboksylsyre. I basisk løsning går det fortere, og syra foreligger som ioner.', fare: 'Disyreklorider etser. Bruk hansker.',
  })),
  rx({
    id: 'etanoylklorid-vann', navn: 'Etanoylklorid og vann', type: ['organisk'], stoich: { 'org:etanoylklorid': -1, H2O: -1, 'aq:CH3COOH': 1, 'aq:H+': 1, 'aq:Cl-': 1 }, rate: (x) => (vaat(x) ? 0.3 * (0.2 + x.stir) * x.n('org:etanoylklorid') * x.arr(40) : 0),
    observasjon: 'Det freser kraftig, blandingen blir varm, og det kommer hvit røyk av HCl.', forklaring: 'Syreklorider reagerer voldsomt med vann og gir karboksylsyre og hydrogenklorid.', effekter: { roeyk: { farge: '#f4f4f4', styrke: 0.6 }, lukt: 'stikkende, av hydrogenklorid og eddik' }, fare: 'Reagerer voldsomt med vann. Avtrekk.',
  }),
  // Konsentrert svovelsyre på sukker går i to trinn. Først mister sukkeret litt vann og blir til brune stoffer som er løst i syra (sukkerkulør). Dem
  // tar syra resten av vannet fra, og karbonet blir igjen. Bare det andre trinnet gir mye varme, så det løper løpsk når blandingen er blitt varm.
  ...([['sakkarose', 1, 2], ['glukose', 2, 3], ['fruktose', 2, 3]] as const).flatMap(([q, n, vann]) => (['s', 'aq'] as const).map((f) => rx({
    id: q === 'sakkarose' ? `sukker-svovelsyre-${f}` : `${q}-svovelsyre-${f}`, navn: `Konsentrert svovelsyre på ${q === 'sakkarose' ? 'sukker' : q}`, type: ['organisk'], stoich: { [f + ':' + q]: -n, 'aq:sukkerkulor': 1, H2O: vann }, krever: [f + ':' + q, 'aq:SO4-2'],
    ligning: q === 'sakkarose' ? 'C₁₂H₂₂O₁₁(s) → 12C(s) + 11H₂O(l)' : 'C₆H₁₂O₆(s) → 6C(s) + 6H₂O(l)',
    rate: (x: RateCtx) => (x.n(f + ':' + q) / n) * konsUtenSukker(x) * 1.2e-4 * (1 + 420 * met(x.c('aq:sukkerkulor'), 0.3)) * Math.min(x.arr(50), 25), // det vannet som dannes, løser mer sukker, så det går fortere og fortere
    // Fast og løst sukker av flere slag reagerer samtidig, men det er bare én ting å se.
    iakttas: (x: RateCtx) => { const id = ['s:sakkarose', 'aq:sakkarose', 's:glukose', 'aq:glukose', 's:fruktose', 'aq:fruktose'].indexOf(f + ':' + q) + 1; if (x.n('aq:sukkerkulor') < 2e-3 * x.V || x.mem.kullsukker || (x.mem.sukkerbrunt && x.mem.sukkerbrunt !== id)) return null; x.mem.sukkerbrunt = id; return undefined; },
    observasjon: 'Sukkeret blir gult og så brunt.', forklaring: 'Konsentrert svovelsyre trekker hydrogen og oksygen ut av sukkeret som vann. Når alt vannet er ute, er det bare karbon igjen.',
    fare: 'Konsentrert svovelsyre etser kraftig, og blandingen kan bli over 100 °C. Avtrekk.',
  }))),
  rx({
    id: 'sukkerkull', navn: 'Sukkeret forkuller', type: ['organisk', 'redoks', 'gassutvikling'], stoich: { 'aq:sukkerkulor': -1, 'aq:SO4-2': -2, 'aq:H+': -4, 's:C': 11, 'g:CO2': 1, 'g:SO2': 2, H2O: 11 }, krever: ['aq:sukkerkulor', 'aq:SO4-2'],
    rate: (x) => x.n('aq:sukkerkulor') * konsUtenSukker(x) * 0.0022 * Math.min(x.arr(55), 90),
    iakttas: (x) => { if (x.n('s:C') * 12 < 5 * x.V) return null; x.mem.kullsukker = 1; return x.n('s:C') * 12 + x.n('aq:sukkerkulor') * 132 > 100 * x.V ? undefined : 'Væska blir svart av små karbonkorn.'; },
    observasjon: 'Det brune blir svart og eser opp til en dampende, svart karbonsøyle. Det lukter brent sukker og svovel.',
    forklaring: 'Syra tar det siste vannet fra sukkeret, og bare karbon blir igjen. Reaksjonen er sterkt eksoterm. Vanndamp, CO₂ og SO₂ blåser den seige massen opp til en porøs søyle.',
    effekter: { form: 'klump', roeyk: { farge: '#e6e6e6', styrke: 0.6 }, lukt: 'brent sukker og svovel' }, fare: 'SO₂ er giftig. Avtrekk.',
  }),
  rx({
    id: 'metansyre-svovelsyre', navn: 'Metansyre og konsentrert svovelsyre', type: ['organisk', 'gassutvikling'], stoich: { 'aq:HCOO-': -1, 'aq:H+': -1, 'g:CO': 1, H2O: 1 }, krever: ['aq:HCOO-'],
    ligning: 'HCOOH(l) → CO(g) + H₂O(l)', rate: (x) => x.n('aq:HCOO-') * konsSvovel(x) * 0.01 * x.arr(60),
    observasjon: 'Det bruser av en fargeløs gass som brenner med blå flamme.', forklaring: 'Svovelsyra trekker vann ut av metansyre, og karbonmonoksid blir igjen.', fare: 'KARBONMONOKSID er svært giftig og uten lukt. Bare i avtrekk.',
  }),
  rx({
    id: 'oksalsyre-svovelsyre', navn: 'Oksalsyre og konsentrert svovelsyre', type: ['organisk', 'gassutvikling'], stoich: { 'aq:C2O4-2': -1, 'aq:H+': -2, 'g:CO': 1, 'g:CO2': 1, H2O: 1 }, krever: ['aq:C2O4-2'], rate: (x) => x.n('aq:C2O4-2') * konsSvovel(x) * 5e-4 * x.arr(80),
    observasjon: 'Den varme blandingen bruser av gass.', forklaring: 'Oksalsyre spaltes til CO, CO₂ og vann når svovelsyra trekker ut vannet.', fare: 'KARBONMONOKSID er svært giftig og uten lukt. Bare i avtrekk.',
  }),
];

// ------------------------------------------------------------------ biokjemi

const pHklokke = (x: RateCtx, opt: number, b: number) => Math.exp(-Math.pow((x.pH - opt) / b, 2));
/** Gram gjær; stoffmengden regnes per karbonatom (24,6 g/mol). */
const gGjaer = (x: RateCtx) => x.n('s:gjaer') * 24.63;
const gjaerFart = (x: RateCtx) => 2e-6 * gGjaer(x) * enzym(x, 'enz:gjaer') * Math.exp((-50000 / 8.314) * (1 / Math.min(x.T, 312) - 1 / 308)) * pHklokke(x, 5, 2.5) * klem(1 - tot(x, 'aq:etanol') / 2.6) * osmoseHemming(x)
  / (1 + Math.exp((x.T - 317) / 1.5)); // over 40 °C mister cellene evnen til å gjære lenge før enzymene er ødelagt (anslag: 0,93 ved 40 °C, 0,32 ved 45 °C)
const DEIG = 'Deigen hever. Gjæren lager karbondioksid, og gassen blir fanget som små bobler i den seige deigen.';
const GJAER = { observasjon: 'Det begynner å boble, og det legger seg skum på toppen. Det lukter gjær. Ledes gassen i kalkvann, blir det blakt.', forklaring: 'Gjærceller får energi ved å bryte ned sukker til etanol og CO₂ uten oksygen. Det går best ved 30–35 °C. Over 50 °C dør gjæren, og ved ca. 15 % etanol stopper den.' };

/** Så mye mel at blandingen er en deig: gassen kommer ikke ut, og deigen eser opp i stedet. */
const deig = (x: RateCtx) => 162 * x.n('s:stivelse') + 162 * (x.n('s:hvetemel_masse') + x.n('s:grovt_mel_masse')) > 700 * x.V;
/**
 * Honning har fire sukkerarter. Bare den det er mest av, meldes, og først når væska nærmer seg metning med CO₂ (0,019 mol/L målt ved
 * 35 °C) og boblene er på vei. De første minuttene løser gassen seg i væska, og da er det ingenting å se.
 */
const mestSukker = (st: string) => (x: RateCtx) =>
  (['glukose', 'fruktose', 'sakkarose', 'maltose'].every((q) => q === st || x.c(`aq:${q}`) <= x.c(`aq:${st}`)) && (deig(x) ? x.c('aq:etanol') > 0.02 : x.c('aq:CO2') > (x.stir > 0.3 ? 8e-3 : 0.015)) ? (deig(x) ? DEIG : undefined) : null);
const amylaseFart = (x: RateCtx) => (x.V * tot(x, 'aq:amylase') * enzym(x, 'enz:amylase') * pHklokke(x, 6.9, 1.7) * Math.exp((-40000 / 8.314) * (1 / x.T - 1 / 310))) / (1 + ((x.c('aq:I2') + x.c('aq:I3-')) / 3e-4) ** 2);
const syrehydrolyse = (x: RateCtx) => (x.pH > 2.5 ? 0 : 1.8e-7 * Math.min(cH(x), 6) * x.arr(120));

const bio: KineticReaction[] = [
  rx({ id: 'gjaering-glukose', navn: 'Gjæring av glukose', type: ['enzym', 'gassutvikling'], stoich: { 'aq:glukose': -1, 'aq:etanol': 2, 'aq:CO2': 2 }, krever: ['aq:glukose', 's:gjaer'], rate: (x) => gjaerFart(x) * met(x.c('aq:glukose'), 0.02), iakttas: mestSukker('glukose'), ...GJAER, effekter: { lukt: 'gjær' } }),
  rx({ id: 'gjaering-fruktose', navn: 'Gjæring av fruktose', type: ['enzym', 'gassutvikling'], stoich: { 'aq:fruktose': -1, 'aq:etanol': 2, 'aq:CO2': 2 }, krever: ['aq:fruktose', 's:gjaer'], rate: (x) => 0.7 * gjaerFart(x) * met(x.c('aq:fruktose'), 0.05), iakttas: mestSukker('fruktose'), ...GJAER, effekter: { lukt: 'gjær' } }),
  rx({ id: 'gjaering-sukrose', navn: 'Gjæring av sukker (sukrose)', type: ['enzym', 'gassutvikling'], stoich: { 'aq:sakkarose': -1, H2O: -1, 'aq:etanol': 4, 'aq:CO2': 4 }, krever: ['aq:sakkarose', 's:gjaer'], rate: (x) => 0.45 * gjaerFart(x) * met(x.c('aq:sakkarose'), 0.03), iakttas: mestSukker('sakkarose'), ...GJAER, effekter: { lukt: 'gjær' } }),
  rx({ id: 'gjaering-maltose', navn: 'Gjæring av maltose', type: ['enzym', 'gassutvikling'], stoich: { 'aq:maltose': -1, H2O: -1, 'aq:etanol': 4, 'aq:CO2': 4 }, krever: ['aq:maltose', 's:gjaer'], rate: (x) => 0.25 * gjaerFart(x) * met(x.c('aq:maltose'), 0.03), iakttas: mestSukker('maltose'), ...GJAER, effekter: { lukt: 'gjær' } }),
  // Stivelseskornene sveller og brister i vann over forklistringstemperaturen. Potet- og maisstivelse forklistrer ved 58–68 °C, og
  // over 70 °C er det gjort på sekunder. Da blir oppslemmingen klar, og en tykk blanding blir til klister.
  rx({
    id: 'forklistring', navn: 'Stivelsen forklistrer', type: ['organisk'], stoich: { 's:stivelse': -1, 'aq:stivelse': 1 }, krever: ['s:stivelse'], ligning: 'stivelse(korn) → stivelse(forklistret)',
    rate: (x) => (vaat(x) ? x.n('s:stivelse') * spalt(x, 65, 250, 0.02) : 0),
    observasjon: 'Blandingen tykner brått til en klar, seig klister.',
    // Før en tredjedel av kornene har svellet, er det ikke noe å se.
    iakttas: (x) => (x.n('aq:stivelse') < 0.35 * (x.n('s:stivelse') + x.n('aq:stivelse')) ? null : tot(x, 'aq:stivelse') > 0.2 ? undefined : 'Oppslemmingen klarner, og væsken blir litt tykkere.'),
    forklaring: 'Over forklistringstemperaturen tar kornene opp vann, sveller og brister. Kjedene legger seg ut i vannet og binder vannet, så væsken blir seig. Avkjølt stivner klisteret.',
  }),
  // Hele korn farges også av jod: jodet trenger inn og binder seg til amylosen ytterst i kornet. Derfor blir rått mel, brød og potet blåsvart i kulda.
  // Så mye amylose som jodet kan binde, regnes her som svellet. Det er en liten del av kornene, og resten blir liggende.
  rx({
    id: 'jod-stivelseskorn', navn: 'Jod farger stivelseskornene', type: ['kompleks', 'organisk'], stoich: { 's:stivelse': -1, 'aq:stivelse': 1 }, krever: ['s:stivelse', 'aq:I2'], ligning: 'stivelse(korn) + I₃⁻ → stivelse–jod-kompleks',
    rate: (x) => (vaat(x) ? Math.max(0, Math.min(0.02 * x.n('s:stivelse'), 3 * tot(x, 'aq:I2') * x.V) - tot(x, 'aq:stivelse') * x.V) / 1.5 : 0),
    iakttas: () => null, observasjon: 'Kornene blir blåsvarte.', forklaring: 'Jodet legger seg inne i spiralene i amylosen.',
  }),
  // Enzymet klipper først midt i de lange kjedene. Da blir de til dekstriner, som gir rødbrun farge med jod, og de klippes videre til maltose.
  // Omsetningstallet gjelder handelsvare og spytt, der bare en liten del av massen er enzym: omtrent 20 enheter per mg (1 enhet = 1 µmol
  // maltose i minuttet). Stivelsen binder enzymet bedre enn de korte kjedene.
  // Mye fritt jod ødelegger enzymet, så reaksjonen stopper i prøvene på dryppebrettet. Et par dråper jod i et helt glass gjør lite (halv fart ved 3·10⁻⁴ mol/L, anslag).
  rx({
    id: 'amylase-stivelse', navn: 'Amylase klipper opp stivelse', type: ['enzym', 'organisk'], stoich: { 'aq:stivelse': -1, 'aq:dekstrin': 1 }, krever: ['aq:stivelse', 'aq:amylase'], ligning: 'stivelse(aq) → dekstrin(aq)   (amylase)',
    rate: (x) => 60 * amylaseFart(x) * met(tot(x, 'aq:stivelse'), 0.001),
    observasjon: 'Løsningen blir tynnere og klarere. Tar du prøver med jod underveis, blir de først blåsvarte, så fiolette og rødbrune, og til slutt skifter de ikke farge.', forklaring: 'Amylase i spytt og bukspytt klipper stivelse til dekstriner og videre til maltose. Enzymet virker best ved 37 °C og pH 7. Koking eller sterk syre ødelegger det.',
  }),
  rx({
    id: 'amylase-dekstrin', navn: 'Amylase spalter dekstrin til maltose', type: ['enzym', 'organisk'], stoich: { 'aq:dekstrin': -2, H2O: -1, 'aq:maltose': 1 }, krever: ['aq:dekstrin', 'aq:amylase'],
    rate: (x) => { const D = tot(x, 'aq:dekstrin'); return (62 * amylaseFart(x) * D) / (0.001 + D + 4 * tot(x, 'aq:stivelse')); },
    iakttas: (x) => (x.n('aq:stivelse') > 1e-7 ? null : undefined), observasjon: 'En prøve med jod blir ikke lenger rødbrun.', forklaring: 'Kjedene er til slutt for korte til å holde på jod.',
  }),
  rx({
    id: 'stivelse-syre', navn: 'Sur hydrolyse av stivelse', type: ['organisk'], stoich: { 'aq:stivelse': -1, 'aq:dekstrin': 1 }, ligning: 'stivelse(aq) → dekstrin(aq)   (H⁺, varme)', rate: (x) => 2 * syrehydrolyse(x) * x.n('aq:stivelse'),
    observasjon: 'Løsningen blir tynnere og klarere. Tar du prøver med jod underveis, blir de mindre og mindre blå.', forklaring: 'H⁺ katalyserer hydrolysen av bindingene mellom glukoseenhetene. Først blir det dekstriner, så glukose.',
  }),
  rx({
    id: 'dekstrin-syre', navn: 'Sur hydrolyse av dekstrin', type: ['organisk'], stoich: { 'aq:dekstrin': -1, H2O: -1, 'aq:glukose': 1 }, rate: (x) => 1.5 * syrehydrolyse(x) * x.n('aq:dekstrin'),
    iakttas: (x) => (x.n('aq:stivelse') > 1e-7 ? null : undefined), observasjon: 'En prøve med jod blir ikke lenger rødbrun. Nøytralisert gir løsningen positiv Fehlings prøve.', forklaring: 'H⁺ katalyserer hydrolysen av bindingene mellom glukoseenhetene.',
  }),
  rx({
    id: 'inversjon-sukrose', navn: 'Hydrolyse av sukrose', type: ['organisk'], stoich: { 'aq:sakkarose': -1, H2O: -1, 'aq:glukose': 1, 'aq:fruktose': 1 }, rate: (x) => { const v = x.pH > 4 ? 0 : 6.5e-5 * Math.min(cH(x), 6) * x.n('aq:sakkarose') * x.arr(108) * frittVann(x); if (v) x.mem.invertert = (x.mem.invertert ?? 0) + v * forlopt(x, 'invertert'); return v; }, // Fehlings og Benedicts prøve slår ikke ut på et spor invertsukker: det trengs noen millimol per liter.
    iakttas: (x) => (x.n('s:C') > 1e-6 || x.n('s:gjaer') > 1e-6 || 4 * (x.mem.invertert ?? 0) < x.n('aq:glukose') + x.n('aq:fruktose') || konsSvovel(x) > 0 || x.c('aq:NO3-') > 5 || tot(x, 'aq:glukose') + tot(x, 'aq:fruktose') < 5e-3 ? null : undefined),
    observasjon: 'Ingenting synlig skjer, men etterpå gir løsningen positiv Fehlings prøve.', forklaring: 'Sukrose er ikke et reduserende sukker. Varm syre deler det i glukose og fruktose, som begge er reduserende. Blandingen kalles invertsukker.',
  }),
  ...([['maltose', { 'aq:glukose': 2 }], ['laktose', { 'aq:glukose': 1, 'aq:galaktose': 1 }]] as [string, Record<Ref, number>][]).map(([a, ut]) => rx({
    id: 'hydrolyse-' + a, navn: `Hydrolyse av ${a}`, type: ['organisk'], stoich: { ['aq:' + a]: -1, H2O: -1, ...ut }, rate: (x: RateCtx) => (x.pH > 2.5 ? 0 : 1.2e-7 * Math.min(cH(x), 6) * x.n('aq:' + a) * x.arr(128) * frittVann(x)),
    observasjon: 'Ingenting synlig skjer.', forklaring: 'Disakkaridet deles i to monosakkarider når det kokes med syre.',
  })),
  rx({
    id: 'urease', navn: 'Urease spalter urea', type: ['enzym', 'organisk'], stoich: { 'aq:urea': -1, H2O: -2, 'aq:NH4+': 2, 'aq:CO3-2': 1 }, krever: ['aq:urea', 'aq:urease'],
    rate: (x) => 100 * x.V * tot(x, 'aq:urease') * met(tot(x, 'aq:urea'), 0.003) * enzym(x, 'enz:urease') * pHklokke(x, 7.4, 1.9) * x.arr(35), observasjon: 'Det lukter svakt av ammoniakk, og løsningen blir basisk.', iakttas: (x) => (finnes(x, 'aq:bromtymolblatt-2') ? 'Bromtymolblått slår om fra gult til blått, og det lukter svakt av ammoniakk.' : undefined), forklaring: 'Enzymet urease hydrolyserer urea til ammoniakk og karbondioksid. pH stiger fordi ammoniakk er en base.', effekter: { lukt: 'ammoniakk' },
  }),
  rx({
    id: 'protein-koagulering', navn: 'Protein denatureres', type: ['felling', 'organisk'], stoich: { 'aq:protein': -1, 's:protein_koagulert': 1 },
    rate: (x) => {
      const metall = tot(x, 'aq:Pb+2') + tot(x, 'aq:Hg+2') + tot(x, 'aq:Ag+') + 0.3 * tot(x, 'aq:Cu+2') * (x.pH < 9 ? 1 : 0), v = 0.05 * terskel(x.T, C(68), 2) + 0.05 * terskel(-x.pH, -1.5, 0.3) + 0.05 * terskel(tot(x, 'aq:etanol'), 8, 0.7) + 0.05 * met(metall, 0.03);
      return v < 1e-4 ? 0 : v * x.n('aq:protein');
    },
    iakttas: (x) => (x.n('s:protein_koagulert') < 0.01 * x.n('aq:protein') ? null : x.n('aq:lecitin') > 1e-6 ? 'Eggeplommen stivner til en fast, lysegul masse.' : undefined),
    observasjon: 'Den klare løsningen blir hvit og stivner i flak.', forklaring: 'Varme, syre, alkohol og tungmetallioner ødelegger den tredimensjonale formen til proteinet. Molekylene klumper seg sammen. Prosessen kan ikke snus.', effekter: { form: 'bunnfall' },
  }),
  // Nitrering av tyrosin og tryptofan; ett tyrosin per ca. 24 aminosyrer. Gul etter et halvt minutt i kald konsentrert syre (anslag).
  rx({
    id: 'xantoprotein', navn: 'Xantoproteinprøven', type: ['organisk'], stoich: { 's:protein_koagulert': -1, 'aq:NO3-': -1, 'aq:H+': -1, 's:xantoprotein': 1, H2O: 1 }, krever: ['aq:NO3-'], ligning: 'protein(s) + HNO₃(aq) → nitrert protein(s) + H₂O(l)',
    rate: (x) => (x.pH > 0 ? 0 : 0.03 * x.n('s:protein_koagulert') * terskel(tot(x, 'aq:NO3-'), 8, 1) * x.arr(60)), iakttas: (x) => (x.n('s:xantoprotein') > 0.05 * x.n('s:protein_koagulert') ? undefined : null),
    observasjon: 'Proteinet blir gult.', forklaring: 'Salpetersyra setter NO₂-grupper på de aromatiske ringene i noen av aminosyrene. Det samme skjer med huden, som får gule flekker.', fare: 'Konsentrert salpetersyre etser. Gule flekker på huden betyr at syra har reagert med den.',
  }),
  // Rødkålcellene slipper fargestoffet på 5–10 min i kokende vann og på timer i kaldt (anslag: τ = 150 s ved 100 °C, Ea = 45 kJ/mol).
  ...([['antocyanin_celle', { 'aq:antocyanin-': 1, 'aq:H+': 1 }], ['flavonoid_celle', { 'aq:flavonoid': 1 }]] as [string, Record<Ref, number>][]).map(([a, ut]) => rx({
    id: 'trekker-' + a, navn: 'Rødkålen gir fra seg farge', type: ['organisk'], stoich: { ['s:' + a]: -1, ...ut }, rate: (x: RateCtx) => (vaat(x) ? x.n('s:' + a) * (0.7 + 0.6 * x.stir) * Math.min(1, Math.exp(-(45 / 8.314e-3) * (1 / x.T - 1 / 373.15))) / 150 : 0),
    iakttas: (x: RateCtx) => (a === 'antocyanin_celle' && x.V > 0 && tot(x, 'aq:antocyanin-') > 1.5e-5 ? undefined : null), ligning: 'antocyanin(i cellene) → antocyanin(aq)',
    observasjon: 'Vannet får fiolett farge fra rødkålen.', forklaring: 'Varmen ødelegger cellene i bladene, så fargestoffet slipper ut i vannet.',
  })),
  ...([['glysin', 'aq:metanal'], ['alanin', 'aq:etanal'], ['valin', 'aq:2-metylpropanal'], ['leucin', 'aq:3-metylbutanal'], ['isoleucin', 'aq:2-metylbutanal'], ['fenylalanin', 'aq:fenyletanal'], ['serin', 'aq:hydroksyetanal'], ['treonin', 'aq:2-hydroksypropanal'], ['metionin', 'aq:3-metylsulfanylpropanal'],
    ['tyrosin', 'aq:4-hydroksyfenyletanal'], ['tryptofan', 'aq:indolyletanal'], ['lysin', 'aq:5-aminopentanal'], ['arginin', 'aq:4-guanidinobutanal'], ['histidin', 'aq:imidazolyletanal'], ['asparagin', 'aq:3-oksopropanamid'], ['asparaginsyre', 'aq:3-oksopropansyre'], ['glutaminsyre', 'aq:4-oksobutansyre'],
    ['glutamin', 'aq:4-oksobutanamid'], ['cystein', 'aq:sulfanyletanal']] as [string, Ref][]).map(([a, p]) => rx({
    id: 'ninhydrin-' + a, navn: `Ninhydrinprøven med ${a}`, type: ['organisk'], stoich: { ['aq:' + a]: -1, 'aq:ninhydrin': -2, 'aq:ruhemannspurpur-': 1, 'aq:CO2': 1, [p]: 1, 'aq:H+': 1, H2O: 3 },
    // Ninhydrinprøven kokes: standardmetoden holder prøven i vannbad ved 100 °C i 10–15 min. Kald blir løsningen bare svakt farget på et kvarter.
    // Ea = 100 kJ/mol gir det forholdet mellom varm og kald prøve.
    rate: (x: RateCtx) => 2.7e-6 * x.V * tot(x, 'aq:' + a) * tot(x, 'aq:ninhydrin') * terskel(x.pH, 3.5, 0.5) * x.arr(100), observasjon: 'Løsningen blir dypt blåfiolett.', forklaring: 'Ninhydrin reagerer med den frie aminogruppen i aminosyrer og danner Ruhemanns purpur. Metoden brukes i kromatografi og til å finne fingeravtrykk.',
  })),
];

// ------------------------------------------------------------------ fargereaksjoner

const MB = 'aq:metylenblatt+', LMB = 'aq:leukometylenblatt', I2C = 'aq:indigokarmin-2', I3C = 'aq:semiindigokarmin-3', I4C = 'aq:leukoindigokarmin-4';
const kGlu = (x: RateCtx) => (x.pH < 10.5 ? 0 : x.V * tot(x, 'aq:glukose') * cOH(x) * x.arr(70));
const BLAA = 'I basisk løsning reduserer glukose metylenblått til en fargeløs form. Når man rister, løses det oksygen fra lufta som oksiderer den tilbake til blått. Fargestoffet er katalysator for oksidasjonen av glukose.';
const LYS = 'Indigokarmin har tre oksidasjonstrinn med hver sin farge. Glukose reduserer det trinnvis fra grønt via rødt til gult. Oksygen fra lufta snur reaksjonen når man rister: litt risting gir rødt, kraftig risting gir grønt.';

const farger: KineticReaction[] = [
  // Gul etter ett minutt og brun etter 3–4 min i nesten kokende 2 mol/L lut, og nesten ingenting ved romtemperatur (anslag). Fargestoffene er mange; regnskapet bruker sukkerkulør.
  rx({
    id: 'glukose-lut', navn: 'Glukose brunes av varm lut', type: ['organisk'], stoich: { 'aq:glukose': -3, 'aq:OH-': -2, 'aq:sukkerkulor': 1, 'aq:laktat-': 2, H2O: 5 }, ligning: 'glukose(aq) → brune fargestoffer(aq)   (OH⁻, varme)',
    rate: (x) => (x.T < 320 || cOH(x) < 0.01 ? 0 : (x.n('aq:glukose') / 3) * Math.min(cOH(x), 3) * 1.5e-4 * Math.exp(-(100 / 8.314e-3) * (1 / x.T - 1 / C(95)))), iakttas: (x) => (x.n('aq:sukkerkulor') > 2e-4 * x.V ? undefined : null),
    observasjon: 'Løsningen blir gul, så brun, og lukter karamell.', forklaring: 'Varm lut bryter ned sukkeret. Bitene setter seg sammen til store, brune molekyler (Moores prøve). Ketoner og aldehyder gjør det samme, men ikke sukrose.', effekter: { lukt: 'karamell' },
  }),
  rx({ id: 'blaaflaske-reduksjon', navn: 'Blå flaske: fargen forsvinner', type: ['redoks'], stoich: { [MB]: -1, 'aq:glukose': -1, 'aq:OH-': -2, [LMB]: 1, 'aq:glukonat-': 1, H2O: 1 }, krever: [MB, 'aq:glukose'], rate: (x) => 13 * kGlu(x) * tot(x, MB), observasjon: 'Den blå fargen blekner og blir borte når løsningen står i ro.', forklaring: BLAA }),
  rx({ id: 'blaaflaske-oksidasjon', navn: 'Blå flaske: fargen kommer tilbake', type: ['redoks'], stoich: { [LMB]: -2, 'aq:O2': -1, [MB]: 2, 'aq:OH-': 2 }, rate: (x) => 0.5 * 2e4 * x.V * x.c('aq:O2') * tot(x, LMB) * x.arr(20), observasjon: 'Løsningen blir blå igjen der den får oksygen fra lufta.', forklaring: BLAA }),
  rx({ id: 'trafikklys-1', navn: 'Trafikklys: grønt til rødt', type: ['redoks'], stoich: { [I2C]: -2, 'aq:glukose': -1, 'aq:OH-': -3, [I3C]: 2, 'aq:glukonat-': 1, H2O: 2 }, krever: [I2C, 'aq:glukose'], rate: (x) => 0.5 * 13 * kGlu(x) * tot(x, I2C), observasjon: 'Den grønne løsningen blir rød når den står i ro.', forklaring: LYS }),
  rx({ id: 'trafikklys-2', navn: 'Trafikklys: rødt til gult', type: ['redoks'], stoich: { [I3C]: -2, 'aq:glukose': -1, 'aq:OH-': -3, [I4C]: 2, 'aq:glukonat-': 1, H2O: 2 }, krever: [I3C, 'aq:glukose'], rate: (x) => 0.5 * 4 * kGlu(x) * tot(x, I3C), observasjon: 'Den røde løsningen blir gul etter litt lengre tid.', forklaring: LYS }),
  rx({ id: 'trafikklys-3', navn: 'Trafikklys: gult til rødt', type: ['redoks'], stoich: { [I4C]: -4, 'aq:O2': -1, H2O: -2, [I3C]: 4, 'aq:OH-': 4 }, rate: (x) => 0.25 * 2e4 * x.V * x.c('aq:O2') * tot(x, I4C) * x.arr(20), observasjon: 'Et lett rist gjør den gule løsningen rød.', forklaring: LYS }),
  rx({ id: 'trafikklys-4', navn: 'Trafikklys: rødt til grønt', type: ['redoks'], stoich: { [I3C]: -4, 'aq:O2': -1, H2O: -2, [I2C]: 4, 'aq:OH-': 4 }, rate: (x) => 0.25 * 3e3 * x.V * x.c('aq:O2') * tot(x, I3C) * x.arr(20), observasjon: 'Kraftig risting gjør løsningen grønn igjen.', forklaring: LYS }),
  rx({
    id: 'luminol', navn: 'Luminol lyser', type: ['luminescens', 'redoks'], stoich: { 'aq:luminol': -1, 'aq:H2O2': -2, 'aq:OH-': -2, 'aq:aminoftalat-2': 1, 'aq:N2': 1, H2O: 4 }, krever: ['aq:luminol', 'aq:H2O2'],
    rate: (x) => {
      const k = tot(x, 'aq:Fe(CN)6-3') + 0.6 * tot(x, 'aq:Cu+2') + 0.4 * tot(x, 'aq:Fe+3') + 0.4 * tot(x, 'aq:ClO-') + 0.3 * tot(x, 'aq:MnO4-') + (x.n('s:Fe(OH)3') > 0 ? 2e-4 : 0) + (x.n('s:Cu(OH)2') > 0 ? 3e-4 : 0) + (x.n('s:Cu2(OH)2CO3') > 1e-6 ? 4e-3 : 0); // nyfelt kobberkarbonat er en svært finfordelt katalysator
      return k < 1e-8 ? 0 : 1000 * x.V * tot(x, 'aq:luminol') * Math.min(tot(x, 'aq:H2O2'), 0.1) * Math.min(k, 5e-3) * terskel(x.pH, 9.3, 0.4) * x.arr(30);
    },
    observasjon: 'Løsningen lyser blått. Er rommet mørkt, ser du det godt, og lyset avtar i løpet av et par minutter.', forklaring: 'Hydrogenperoksid oksiderer luminol til 3-aminoftalat i en eksitert tilstand, som sender ut blått lys (425 nm). Det kalles kjemiluminescens. Jern- og kobberioner er katalysatorer, også jernet i blod.', effekter: { lys: { farge: '#304eff', styrke: 150 } },
  }),
  rx({
    id: 'krystallfiolett-base', navn: 'Krystallfiolett og hydroksid', type: ['organisk'], stoich: { 'aq:krystallfiolett+': -1, 'aq:OH-': -1, 'aq:krystallfiolettkarbinol': 1 }, krever: ['aq:krystallfiolett+'], rate: (x) => (x.pH < 9 ? 0 : 0.2 * x.V * tot(x, 'aq:krystallfiolett+') * cOH(x) * x.arr(60)),
    observasjon: 'Den fiolette fargen blekner jevnt til løsningen er fargeløs.', forklaring: 'OH⁻ binder seg til det sentrale karbonatomet og bryter konjugasjonen. Reaksjonen er av første orden i fargestoffet, noe man kan vise med fargemåling (ln A mot tid).',
  }),
  rx({
    id: 'fenolftalein-blekning', navn: 'Fenolftalein blekes i sterk base', type: ['organisk'], stoich: { 'aq:fenolftalein-2': -1, 'aq:OH-': -1, 'aq:fenolftaleinkarbinol-3': 1 }, krever: ['aq:fenolftalein-2'],
    rate: (x) => { if (x.pH < 11.5) return 0; const v = 0.015 * x.V * (x.c('aq:fenolftalein-2') * cOH(x) - x.c('aq:fenolftaleinkarbinol-3') / 60); return v > 0 ? v * x.arr(55) : 0; },
    observasjon: 'Rosafargen blekner langsomt i den sterke luten.', forklaring: 'I sterkt basisk løsning binder OH⁻ seg til fenolftalein, og konjugasjonen brytes. Fargen kommer tilbake når løsningen fortynnes.',
  }),
  rx({
    id: 'fenolftalein-tilbake', navn: 'Fenolftalein får fargen tilbake', type: ['organisk'], stoich: { 'aq:fenolftaleinkarbinol-3': -1, 'aq:fenolftalein-2': 1, 'aq:OH-': 1 },
    rate: (x) => { const v = 2.5e-4 * x.V * (x.c('aq:fenolftaleinkarbinol-3') * (1 + 1e10 * cH(x)) - 60 * x.c('aq:fenolftalein-2') * cOH(x)); return v > 0 ? Math.min(v * x.arr(55), 2 * x.n('aq:fenolftaleinkarbinol-3')) : 0; },
    observasjon: 'Rosafargen kommer tilbake i den fortynnede luten.', forklaring: 'Når det blir mindre OH⁻, spaltes hydroksidgruppen av igjen.',
  }),
];

export const ORGANISK: KineticReaction[] = [
  ...ESTERE.flatMap(ester), forsaapning('triolein', 'org'), forsaapning('emulgertfett', 'aq'), forsaapning('tristearin', 'org'), forsaapning('tristearin', 's'),
  ...alkoholer, ...paavisning, ...dnfh, ...jodoform, ...umettet, ...synteser, ...bio, ...farger,
];
