/** Mat, planter og ull: gelatin som stivner, bladgrønt i syre, bærfarge i lut, anis i vann og protein i klorin. */
import type { KineticReaction, RateCtx, Ref } from '../../types.ts';
import { cH, cOH, enzym, forlopt, klem, met, rx, tot, vaat } from './felles.ts';

// ------------------------------------------------------------------ gelatin

/** Over 1 % stivner gelatin når den er kaldere enn omtrent 20 °C, og fortest nær 0 °C. En gelé på 3 % er stiv etter noen minutter i isbad og timer i rommet. */
const GELE = 3e-3; // mol/L, omtrent 0,8 %
const gelatin: KineticReaction[] = [
  rx({
    id: 'gelatin-stivner', navn: 'Gelatin stivner', type: ['faseovergang'], stoich: { 'aq:gelatin': -1, 'aq:gelatingel': 1 }, krever: ['aq:gelatin'], ligning: 'gelatin(aq) → gelatin(gelé)',
    rate: (x) => (tot(x, 'aq:gelatin') + tot(x, 'aq:gelatingel') < GELE ? 0 : 1.5e-4 * klem(294 - x.T, 0, 20) * x.n('aq:gelatin')),
    iakttas: (x) => (x.c('aq:gelatingel') > Math.max(0.8 * GELE, 0.4 * tot(x, 'aq:gelatin')) ? undefined : null),
    observasjon: 'Væsken stivner til en klar gelé som skjelver når du rister glasset.', forklaring: 'Når gelatin blir kald, tvinner proteinkjedene seg sammen tre og tre og danner et nett. Vannet blir fanget i nettet. Bindingene er svake, så geleen smelter igjen ved omtrent 30 °C.',
  }),
  rx({
    id: 'gelatin-smelter', navn: 'Geleen smelter', type: ['faseovergang'], stoich: { 'aq:gelatingel': -1, 'aq:gelatin': 1 }, krever: ['aq:gelatingel'], ligning: 'gelatin(gelé) → gelatin(aq)',
    rate: (x) => (x.T < 299 ? 0 : 3e-3 * klem(x.T - 299, 0, 30) * x.n('aq:gelatingel')), iakttas: (x) => (x.c('aq:gelatin') > x.c('aq:gelatingel') ? undefined : null),
    observasjon: 'Geleen smelter og blir flytende igjen.', forklaring: 'Varmen bryter de svake bindingene mellom proteinkjedene. Avkjølt stivner gelatinen på nytt.',
  }),
];

/** Bromelain er mest aktivt ved pH 5–7. 60 g fersk ananas i 2 dl gelé bryter ned gelatinen før den rekker å stivne. */
const frukt = (x: RateCtx) => enzym(x, 'enz:bromelain') * Math.exp(-(((x.pH - 6) / 3.5) ** 2)) * met(tot(x, 'aq:bromelain'), 1e-6) * x.arr(45);
const pepsin = (x: RateCtx) => enzym(x, 'enz:pepsin') * Math.exp(-(((x.pH - 2) / 1.2) ** 2)) * met(tot(x, 'aq:pepsin'), 3e-4) * x.arr(45);
const trypsin = (x: RateCtx) => enzym(x, 'enz:trypsin') * Math.exp(-(((x.pH - 8) / 1.4) ** 2)) * met(tot(x, 'aq:trypsin'), 3e-4) * x.arr(45);
const proteaser: KineticReaction[] = ([['bromelain', 'Fruktenzymet', frukt, 0.02], ['pepsin', 'Pepsin', pepsin, 5e-3], ['trypsin', 'Trypsin', trypsin, 5e-3]] as [string, string, (x: RateCtx) => number, number][]).flatMap(([e, navn, fart, k]) => [
  rx({
    id: `${e}-gelatin`, navn: `${navn} bryter ned gelatin`, type: ['enzym', 'organisk'], stoich: { 'aq:gelatin': -1, H2O: -10, 'aq:gelatinpeptider': 1 }, krever: ['aq:gelatin', `aq:${e}`], ligning: `gelatin(aq) + vann → peptider(aq)   (${e})`,
    rate: (x) => k * x.n('aq:gelatin') * fart(x), iakttas: (x) => (x.n('aq:gelatinpeptider') > x.n('aq:gelatin') + x.n('aq:gelatingel') ? undefined : null),
    observasjon: 'Ingenting synlig skjer, men blandingen stivner ikke når den blir kald.', forklaring: `${e === 'bromelain' ? 'Fersk ananas, kiwi og papaya har enzymer som' : navn} klipper gelatinkjedene i korte biter, og de kan ikke danne noe nett.${e === 'bromelain' ? ' Hermetisk frukt er kokt, så der er enzymet ødelagt, og geleen stivner.' : ''}`,
  }),
  rx({
    id: `${e}-gele`, navn: `${navn} løser opp geleen`, type: ['enzym', 'organisk'], stoich: { 'aq:gelatingel': -1, H2O: -10, 'aq:gelatinpeptider': 1 }, krever: ['aq:gelatingel', `aq:${e}`], ligning: `gelatin(gelé) + vann → peptider(aq)   (${e})`,
    rate: (x) => 0.5 * k * x.n('aq:gelatingel') * fart(x), iakttas: (x) => (x.c('aq:gelatingel') < GELE && x.n('aq:gelatinpeptider') > x.n('aq:gelatingel') ? undefined : null),
    observasjon: 'Geleen blir bløt og renner ut.', forklaring: 'Enzymet klipper proteinkjedene som holder geleen sammen.',
  }),
]);

// ------------------------------------------------------------------ plantefarger

const planter: KineticReaction[] = [
  // Andre orden: k ≈ 3 L/(mol·s) gir minutter i 0,05 mol/L saltsyre og et par timer ved pH 4 (anslag ut fra Mackinney og Joslyn 1940)
  rx({
    id: 'feofytin', navn: 'Klorofyll mister magnesium', type: ['syre-base', 'organisk'], stoich: { 'aq:klorofyll': -1, 'aq:H+': -2, 'aq:feofytin': 1, 'aq:Mg+2': 1 }, krever: ['aq:klorofyll'], ligning: 'klorofyll(aq) + 2H⁺(aq) → feofytin(aq) + Mg²⁺(aq)',
    rate: (x) => (x.pH > 6 ? 0 : 3 * tot(x, 'aq:klorofyll') * x.V * Math.min(cH(x), 1) * x.arr(50)), iakttas: (x) => (x.n('aq:feofytin') > 0.6 * x.n('aq:klorofyll') && tot(x, 'aq:feofytin') > 1e-6 ? undefined : null),
    observasjon: 'Den grønne fargen går over i olivenbrunt.', forklaring: 'Klorofyll har et magnesiumion midt i molekylet. Syre bytter det ut med to H⁺, og det nye stoffet, feofytin, er olivenbrunt. Det samme skjer når grønne grønnsaker kokes lenge.',
  }),
  rx({
    id: 'baerantocyanin-base', navn: 'Bærfargen ødelegges av lut', type: ['organisk'], stoich: { 'aq:baerantocyanin': -1, 'aq:baerkalkon': 1 }, krever: ['aq:baerantocyanin'], ligning: 'antocyanin(aq, blågrønn) → åpnet antocyanin(aq, gul)',
    // Bærfargen har færre skjermende grupper enn rødkål og går fortere i stykker
    rate: (x) => { const b = cOH(x); return b < 1e-4 ? 0 : 0.15 * met(b, 1) * tot(x, 'aq:baerantocyanin') * x.V * Math.min(x.arr(65), 100); },
    iakttas: (x) => (tot(x, 'aq:baerkalkon') > Math.max(3e-6, tot(x, 'aq:baerantocyanin')) ? undefined : null),
    observasjon: 'Saften blir gulbrun for godt. Syre gir ikke lenger den røde fargen tilbake.', forklaring: 'Hydroksidionene åpner en av ringene i fargestoffet. Det nye stoffet er gult.',
  }),
];

// ------------------------------------------------------------------ anis i vann

/** Løselighet av anetol (mol/L): 0,1 g/L i vann, 1,3 g/L i 40 volumprosent sprit og 0,3 g/L i 20 (etter tilstandsdiagrammet til Sitnikova m.fl., Langmuir 21 (2005) 7083). */
const anetolMett = (x: RateCtx) => {
  const f = Math.min(1, (x.n('aq:etanol') * 0.0584 + x.n('aq:metanol') * 0.0407 + x.n('aq:propan-2-ol') * 0.0765 + x.n('aq:propanon') * 0.074) / Math.max(x.V, 1e-9));
  return (0.11 / 148.2) * Math.exp(9.2 * f ** 1.4 + 0.03 * (x.T - 298));
};
const anis: KineticReaction[] = [
  rx({
    id: 'anis-uklar', navn: 'Anisoljen skiller seg ut', type: ['faseovergang'], stoich: { 'aq:anetol': -1, 'aq:anetoldraaper': 1 }, krever: ['aq:anetol'], ligning: 'anetol(aq) → anetol(dråper i vann)',
    rate: (x) => (vaat(x) ? 1 : 0) * (x.stir > 0.05 ? 1.5 : 0.3) * Math.max(0, x.n('aq:anetol') - 1.1 * anetolMett(x) * x.V), iakttas: (x) => (x.c('aq:anetoldraaper') > 2e-4 ? undefined : null),
    observasjon: 'Den klare væsken blir melkehvit.', forklaring: 'Anetol, som smaker anis, løser seg i sprit, men nesten ikke i vann. Når spriten blir tynnet ut, samler anetolet seg i bitte små dråper som sprer lyset. Dråpene holder seg svevende i timevis. Helles det mer sprit i, blir væsken klar igjen.',
  }),
  rx({
    id: 'anis-klar', navn: 'Anisoljen løser seg igjen', type: ['faseovergang'], stoich: { 'aq:anetoldraaper': -1, 'aq:anetol': 1 }, krever: ['aq:anetoldraaper'], ligning: 'anetol(dråper i vann) → anetol(aq)',
    rate: (x) => Math.max(0, Math.min(x.n('aq:anetoldraaper'), anetolMett(x) * x.V - x.n('aq:anetol'))), iakttas: (x) => (x.c('aq:anetoldraaper') < 2e-4 && x.n('aq:anetol') > x.n('aq:anetoldraaper') ? undefined : null),
    observasjon: 'Den melkehvite væsken blir klar igjen.', forklaring: 'Nå er det nok sprit til å løse all anetolen.',
  }),
];

// ------------------------------------------------------------------ gjær i salt, ull i klorin, sulfaminsyre

const SUKRE: Ref[] = ['aq:glukose', 'aq:fruktose', 'aq:sakkarose', 'aq:maltose', 'aq:laktose', 'aq:galaktose'];
/** Oppløste partikler per liter vann som trekker vann ut av cellene (mol/L). */
export const osmolar = (x: RateCtx) => (x.V > 1e-6 ? (2 * (x.n('aq:Na+') + x.n('aq:K+')) + SUKRE.reduce((a, r) => a + x.n(r), 0)) / x.V : 0);
/** Bakegjær: omtrent halv fart ved 5 % salt eller 35 % sukker, nesten stopp ved 10 % salt. */
export const osmoseHemming = (x: RateCtx) => 1 / (1 + (osmolar(x) / 1.8) ** 4);

const HYPO = 'Klorin er basisk og sterkt oksiderende. Det ødelegger bindingene som holder proteinkjedene i ull, silke og hår sammen. Plantefibre er cellulose og tåler det mye bedre. Derfor skal ikke ulltøy vaskes med klorin.';
const proteinfiber = (s: string, navn: string, st: Record<Ref, number>, k: number): KineticReaction => rx({
  id: `klorin-${s}`, navn: `Klorin løser opp ${navn}`, type: ['redoks', 'organisk'], stoich: st, krever: [`s:${s}`, 'aq:ClO-'], ligning: `${navn}(s) + ClO⁻(aq) → korte peptider(aq) + Cl⁻(aq)`,
  // ISO 1833-4: 1 mol/L hypokloritt løser all ull på 40 min ved 20 °C
  rate: (x) => (vaat(x) ? k * x.n(`s:${s}`) * Math.min(x.c('aq:ClO-'), 2) * x.arr(50) : 0),
  iakttas: (x) => { const y = `ull:${s}`, n = x.n(`s:${s}`), topp = (x.mem[y] = Math.max(x.mem[y] ?? 0, n)); return n < 0.85 * topp ? undefined : null; },
  observasjon: `${navn[0].toUpperCase() + navn.slice(1)} blir gul og gelaktig, og fibrene løser seg opp.`, forklaring: HYPO,
});
const diverse: KineticReaction[] = [
  {
    id: 'gjaer-salt', navn: 'Saltet stopper gjæren', type: ['enzym'], stoich: {}, krever: ['s:gjaer'], ligning: 'H₂O(i gjærcellene) → H₂O(i saltlaken)', dH: 0,
    rate: (x) => (osmoseHemming(x) < 0.15 && x.T > 285 && x.T < 325 && SUKRE.slice(0, 4).some((r) => x.c(r) > 0.01) ? 1e-6 : 0),
    iakttas: (x) => ((x.mem.gjaersalt = (x.mem.gjaersalt ?? 0) + forlopt(x, 'gjaersalt')) > 60 ? undefined : null),
    observasjon: 'Det bobler ikke. Gjæren gjærer nesten ikke i så sterk løsning.', forklaring: 'Det er så mye salt eller sukker i vannet at vann trekkes ut av gjærcellene ved osmose, og de slutter nesten å virke. Over omtrent 5 % salt går gjæringen langsommere, og ved 10–15 % stopper den. Slik holder også salt og sukker mat fri for bakterier.',
  },
  proteinfiber('ull', 'ulla', { 's:ull': -4, 'aq:ClO-': -3, 'aq:OH-': -1, 'aq:keratinpeptid-': 1, 'aq:Cl-': 3, H2O: 1 }, 6e-4),
  proteinfiber('silke', 'silken', { 's:silke': -2, 'aq:ClO-': -3, 'aq:OH-': -1, 'aq:silkepeptid-': 1, 'aq:Cl-': 3, H2O: 1 }, 2e-3),
  // k = 170 L²/(mol²·s) for H⁺ + HNO₂ + NH₂SO₃⁻ ved 25 °C (Li, Clifton og Uchida)
  rx({
    id: 'sulfaminsyre-nitritt', navn: 'Sulfaminsyre fjerner nitritt', type: ['redoks', 'gassutvikling'], stoich: { 'aq:NH2SO3-': -1, 'aq:HNO2': -1, 'g:N2': 1, 'aq:SO4-2': 1, 'aq:H+': 1, H2O: 1 }, krever: ['aq:NH2SO3-', 'aq:NO2-'],
    rate: (x) => (x.pH > 6 ? 0 : 170 * x.V * tot(x, 'aq:NH2SO3-') * x.c('aq:HNO2') * Math.min(cH(x), 1) * x.arr(50)), observasjon: 'Det bobler av en fargeløs gass uten lukt.', forklaring: 'Nitrogenet i sulfaminsyra og nitrogenet i salpetersyrlingen går sammen til nitrogengass. Metoden brukes til å fjerne rester av nitritt.',
  }),
];

export const NATURSTOFFER: KineticReaction[] = [...gelatin, ...proteaser, ...planter, ...anis, ...diverse];
