/** Reaksjoner elever finner på selv: bleking av farger, klorin og løsemidler, sølvpuss, slim, blekk, azofargestoffer og påvisning av mangan. */
import type { KineticReaction, RateCtx, Ref } from '../../types.ts';
import { C, cH, cOH, forlopt, klem, met, rx, terskel, tot } from './felles.ts';
import { BLEKES } from '../bleking.ts';

// ------------------------------------------------------------------ bleking

const fargeBorte = (dye: Ref) => (x: RateCtx) => (tot(x, dye) > 2e-7 && !(dye === 'aq:flavonoid' && tot(x, 'aq:bleket-antocyanin-') > 0) ? undefined : null);
const KLORBLEK = 'Hypokloritt oksiderer dobbeltbindingene som gir farge. Fargestoffet er ikke vasket bort, men ødelagt, så fargen kommer ikke tilbake med syre eller base. Naturlige fargestoffer i saft og te tåler mye mindre enn syntetiske konditorfarger.';
const OKSBLEK = 'I varm, basisk løsning går noe av hydrogenperoksidet over til HO₂⁻, som oksiderer fargestoffet til fargeløse stoffer. Det er slik flekkfjernere med «aktivt oksygen» virker. Syntetiske matfarger tåler det mye bedre.';
const bleking = BLEKES.flatMap(({ id, navn, klor, oks }): KineticReaction[] => [
  rx({
    // Underklorsyrling er mye mer reaktiv enn hypokloritt, så klorin bleker fortere når den er litt sur
    id: 'klorbleking-' + id, navn: `Klorin bleker ${navn}`, type: ['redoks', 'organisk'], stoich: { ['aq:' + id]: -1, 'aq:ClO-': -4, ['aq:bleket-' + id]: 1, 'aq:Cl-': 4 }, krever: ['aq:' + id, 'aq:ClO-'],
    rate: (x) => klor * x.V * (x.c('aq:ClO-') + 20 * x.c('aq:HClO')) * tot(x, 'aq:' + id) * x.arr(45),
    ligning: `${navn}(aq) + ClO⁻(aq) → fargeløse stoffer(aq) + Cl⁻(aq)`, iakttas: fargeBorte('aq:' + id),
    observasjon: `Fargen av ${navn} blekner og forsvinner${klor < 1 ? ' i løpet av noen minutter' : ''}.`, forklaring: KLORBLEK,
  }),
  rx({
    id: 'oksygenbleking-' + id, navn: `Hydrogenperoksid bleker ${navn}`, type: ['redoks', 'organisk'], stoich: { ['aq:' + id]: -1, 'aq:H2O2': -4, ['aq:bleket-' + id]: 1, H2O: 4 }, krever: ['aq:' + id, 'aq:H2O2'],
    rate: (x) => oks * x.V * x.c('aq:HO2-') * tot(x, 'aq:' + id) * x.arr(60),
    ligning: `${navn}(aq) + H₂O₂(aq) → fargeløse stoffer(aq) + H₂O(l)`, iakttas: fargeBorte('aq:' + id),
    observasjon: `Fargen av ${navn} blekner og forsvinner i løpet av noen minutter.`, forklaring: OKSBLEK,
  }),
]);

// ------------------------------------------------------------------ klorin og løsemidler

/** Samme trinn som i jodoformprøven. Enoliseringen er langsomst for ketoner (0,25 L/(mol·s) for aceton); alkoholene må først oksideres, og det går tregt. */
const HALOFORM: { a: string; navn: string; st: Record<Ref, number>; k: number; Ea: number; alk?: boolean }[] = [
  { a: 'propanon', navn: 'aceton', st: { 'aq:ClO-': -3, 'aq:CH3COO-': 1, 'aq:OH-': 2 }, k: 0.25, Ea: 45 }, { a: 'butanon', navn: 'butanon', st: { 'aq:ClO-': -3, 'aq:C2H5COO-': 1, 'aq:OH-': 2 }, k: 0.12, Ea: 45 },
  { a: 'etanal', navn: 'etanal', st: { 'aq:ClO-': -3, 'aq:HCOO-': 1, 'aq:OH-': 2 }, k: 0.6, Ea: 45 },
  { a: 'etanol', navn: 'etanol', st: { 'aq:ClO-': -4, 'aq:HCOO-': 1, 'aq:Cl-': 1, H2O: 1, 'aq:OH-': 2 }, k: 6e-6, Ea: 70, alk: true }, { a: 'propan-2-ol', navn: 'propan-2-ol', st: { 'aq:ClO-': -4, 'aq:CH3COO-': 1, 'aq:Cl-': 1, H2O: 1, 'aq:OH-': 2 }, k: 6e-5, Ea: 70, alk: true },
];
const haloform = HALOFORM.map(({ a, navn, st, k, Ea, alk }) => rx({
  id: 'haloform-' + a, navn: `Klorin og ${navn} gir kloroform`, type: ['organisk', 'redoks'], stoich: { ['aq:' + a]: -1, ...st, 'org:triklormetan': 1 }, krever: ['aq:' + a, 'aq:ClO-'],
  rate: (x) => { const c = Math.min(x.c('aq:' + a), 5), klor = tot(x, 'aq:ClO-'); return x.pH < 8 || c < 1e-5 ? 0 : alk ? k * x.V * c * klor * x.arr(Ea) : k * x.V * c * Math.min(cOH(x), 1) * met(klor, 2e-3) * x.arr(Ea); },
  iakttas: (x) => (x.n('org:triklormetan') + x.n('aq:triklormetan') > 2e-3 * x.V ? undefined : null),
  observasjon: 'Blandingen blir varm og uklar, og det lukter søtlig. Tunge, klare dråper samler seg på bunnen.', forklaring: `Hypokloritt klorerer metylgruppen ved siden av C=O tre ganger, og så klipper basen den av som triklormetan (kloroform), CHCl₃.${alk ? ' Alkoholen må først oksideres til et keton eller aldehyd, så det går langsommere.' : ''} Det er den samme reaksjonen som jodoformprøven.`,
  effekter: { lukt: 'søtlig, kloroform' }, fare: 'Klorin og aceton eller sprit gir giftig kloroform. Bland dem aldri, og luft godt.',
}));

// ------------------------------------------------------------------ sølvpuss, blekk og slim

/** Hvor godt overflatestoffet dekker oljedråpene (0–1). Kalk og syre tar bort såpa, og i mye salt eller lut skiller den seg ut. Ionene såpa selv har med seg, teller ikke som salt. */
const tensid = (x: RateCtx) => {
  const s = tot(x, 'aq:dodekylsulfat-') + x.c('aq:oleat-') + x.c('aq:palmitat-') + x.c('aq:stearat-');
  return (1 / (1 + (Math.max(0, tot(x, 'aq:Na+') + tot(x, 'aq:K+') - s) / 0.7) ** 4)) * met(s + 20 * tot(x, 'aq:kasein-2'), 2e-3);
};
/** Lecitinet i eggeplomme virker også i salt og eddik. Én plomme holder på et par desiliter olje. */
const lecitin = (x: RateCtx) => met(tot(x, 'aq:lecitin'), 4e-3);
const emulgator = (x: RateCtx) => Math.max(tensid(x), lecitin(x));
const diverse: KineticReaction[] = [
  // Aluminium og sølvsulfid i kontakt, med ionene i løsningen som strømvei. Et svart belegg er borte på et par minutter nær 100 °C og på timer i kaldt vann (anslag).
  rx({
    id: 'solvpuss', navn: 'Aluminium pusser sølv', type: ['redoks'], stoich: { 's:Ag2S': -3, 's:Al': -2, 'aq:OH-': -5, H2O: -3, 's:Ag': 6, 'aq:HS-': 3, 'aq:Al(OH)4-': 2 }, krever: ['s:Ag2S', 's:Al'],
    rate: (x) => (x.V < 1e-3 || x.pH < 7.5 ? 0 : (x.n('s:Ag2S') / 3) * 0.015 * Math.exp(-(50 / 8.314462e-3) * (1 / x.T - 1 / C(90))) * met(tot(x, 'aq:Na+') + tot(x, 'aq:K+'), 0.05) * Math.min(1, x.area('Al') / 20)),
    iakttas: (x) => (x.T < 318 ? 'Det svarte belegget på sølvet blir langsomt lysere.' : undefined),
    observasjon: 'Det svarte belegget forsvinner, og sølvet blir blankt. Det lukter svakt av råtne egg, og folien blir matt.', forklaring: 'Sølvet og folien er et galvanisk element i saltvannet. Aluminium gir fra seg elektroner, og sølvionene i belegget blir til sølv igjen. Ingen sølv går tapt, slik det gjør med pussemiddel.', effekter: { paa: 'Ag', form: 'belegg', lukt: 'svakt av råtne egg' },
  }),
  // Svart, glovarmt kobber dyppes i alkohol
  ...([['metanol', 'aq:metanal', 'metanal', 'stikkende av metanal'], ['etanol', 'aq:etanal', 'etanal', 'skarpt og fruktig av etanal'], ['propan-1-ol', 'aq:propanal', 'propanal', 'skarpt av propanal'], ['butan-1-ol', 'aq:butanal', 'butanal', 'harskt av butanal'], ['propan-2-ol', 'aq:propanon', 'propanon', 'søtt av aceton']] as [string, Ref, string, string][]).map(([a, p, navn, lukt]) => rx({
    id: `CuO-${a}`, navn: `Varmt kobber(II)oksid og ${a}`, type: ['redoks', 'organisk'], stoich: { 's:CuO': -1, [`aq:${a}`]: -1, 's:Cu': 1, [p]: 1, H2O: 1 }, krever: ['s:CuO', `aq:${a}`],
    rate: (x) => {
      const T = Math.max(x.T - 273.15, x.mem.glovarmt ?? 0); if (x.mem.glovarmt) x.mem.glovarmt = Math.max(0, x.mem.glovarmt - 80 * forlopt(x, 'glovarmt:' + a));
      return T < 250 ? 0 : 1.5 * x.n('s:CuO') * met((x.n(`aq:${a}` as Ref) * 0.06) / Math.max(x.V, 1e-6), 0.3);
    },
    observasjon: `Det freser. Det svarte belegget forsvinner, og kobberet blir blankt igjen. Det lukter ${lukt}.`,
    forklaring: `Varmt kobber(II)oksid oksiderer alkoholen til ${navn} og blir selv redusert til kobber. ${a === 'propan-2-ol' ? 'En sekundær alkohol gir et keton.' : 'En primær alkohol gir et aldehyd.'}`, iakttas: (x) => (x.n(`aq:${a}` as Ref) > 0.3 * (x.n('aq:etanol') + x.n('aq:metanol') + x.n('aq:propan-2-ol')) ? undefined : null),
    effekter: { lyd: 'fres', lukt }, fare: 'Alkohol er brannfarlig. Hold flammen unna og bruk liten mengde.',
  })),
  rx({
    id: 'isopor-aceton', navn: 'Isopor faller sammen i aceton', type: ['faseovergang'], stoich: { 's:polystyren': -1, 's:polystyren_myk': 1 }, krever: ['s:polystyren'],
    rate: (x) => { const v = Math.max(x.V, 1e-6), a = (58.08 * x.n('aq:propanon')) / 790 / v + (88.1 * x.n('aq:etyletanoat')) / 900 / v; return a < 0.7 || v < 1e-3 ? 0 : 0.25 * x.n('s:polystyren') * klem((a - 0.7) / 0.25); },
    ligning: 'polystyren(skum) → polystyren(seig) + luft', observasjon: 'Isoporen freser og faller sammen på noen sekunder. Igjen ligger en seig, klebrig klump.', forklaring: 'Isopor er 98 % luft. Aceton trenger inn mellom polymerkjedene og gjør dem myke, så boblene sprekker og luften slipper ut. Kjedene brytes ikke, så plasten er fortsatt polystyren.', effekter: { form: 'klump', lyd: 'fres' },
  }),
  // Katekolgrupper binder jern(III) så sterkt at jern(II) oksideres av lufta på sekunder også i svakt sur løsning
  rx({
    id: 'jerngallus', navn: 'Jern og garvestoff blir blekk', type: ['redoks', 'kompleks'], stoich: { 'aq:Fe+2': -4, 'aq:O2': -1, 'aq:H+': -4, 'aq:Fe+3': 4, H2O: 2 }, krever: ['aq:Fe+2', 'aq:gallat-', 'aq:O2'],
    rate: (x) => 6000 * x.V * tot(x, 'aq:Fe+2') * tot(x, 'aq:gallat-') * x.c('aq:O2') * terskel(x.pH, 4.2, 0.35) * x.arr(45),
    iakttas: (x) => (x.c('aq:Fegallat') > 2e-5 ? undefined : null),
    observasjon: 'Løsningen mørkner til blåsvart.', forklaring: 'Garvestoffer (gallussyre) binder jern(III) i et blåsvart kompleks. Er jernet jern(II), oksiderer oksygen fra lufta det først. Slik ble jerngallusblekk laget i over tusen år, og derfor blir teen svart av jerntabletter.',
  }),
  rx({
    id: 'slim', navn: 'Slim av PVA og boraks', type: ['polymerisering'], stoich: { 'aq:polyvinylalkohol': -20, 'aq:B(OH)4-': -1, 'aq:slimnett-': 1 }, krever: ['aq:polyvinylalkohol', 'aq:H3BO3'],
    rate: (x) => { const b = x.c('aq:B(OH)4-'), p = x.c('aq:polyvinylalkohol'); return b < 1e-3 || p < 0.15 ? 0 : 0.12 * (0.4 + 0.6 * x.stir) * Math.min(x.n('aq:polyvinylalkohol') / 20, x.n('aq:B(OH)4-')) * met(b, 0.01); },
    ligning: 'polyvinylalkohol(aq) + B(OH)₄⁻(aq) ⇌ slim', iakttas: (x) => (x.c('aq:slimnett-') > 2e-3 ? undefined : null),
    observasjon: 'Blandingen stivner til seigt slim. Det kan strekkes, men ryker når man napper i det.', forklaring: 'Boraks gir boration, som binder seg til OH-grupper på to polymerkjeder og holder dem sammen. Bindingene brytes og dannes hele tiden, så slimet flyter sakte. Vannet er fanget i nettverket.',
  }),
  rx({
    id: 'slim-syre', navn: 'Syre løser opp slim', type: ['syre-base'], stoich: { 'aq:slimnett-': -1, 'aq:H+': -1, 'aq:polyvinylalkohol': 20, 'aq:H3BO3': 1, H2O: 1 }, krever: ['aq:slimnett-'],
    rate: (x) => (x.pH > 7.3 ? 0 : 0.15 * (0.4 + 0.6 * x.stir) * x.n('aq:slimnett-') * Math.min(1, 7.3 - x.pH)), ligning: 'slim + H⁺(aq) → polyvinylalkohol(aq) + H₃BO₃(aq) + H₂O(l)',
    observasjon: 'Slimet blir tyntflytende igjen.', forklaring: 'Syra gjør borationene om til borsyre, som ikke binder kjedene sammen. Med mer boraks eller natron kommer slimet tilbake.',
  }),
  // ------------------------------------------------ såpe, syre og olje
  rx({
    id: 'fettsyre-ut', navn: 'Syre ødelegger såpa', type: ['syre-base', 'felling'], stoich: { 'aq:oleat-': -1, 'aq:H+': -1, 'aq:emulgertoljesyre': 1 }, krever: ['aq:oleat-'],
    rate: (x) => (x.c('aq:oljesyre') > 2e-6 ? 2 * x.n('aq:oljesyre') : 0), ligning: 'C₁₇H₃₃COO⁻(aq) + H⁺(aq) → C₁₇H₃₃COOH(l)', iakttas: (x) => (x.c('aq:emulgertoljesyre') > 3e-4 ? undefined : null),
    observasjon: 'Løsningen blir melkehvit og grumsete, og skummet faller sammen.', forklaring: 'Såpe er salter av fettsyrer. Med syre blir de til fettsyrer, som ikke løses i vann. De skiller seg ut som små dråper og samler seg på overflaten. Derfor virker ikke såpe i surt vann.',
  }),
  rx({
    id: 'fettsyre-inn', navn: 'Fettsyre blir såpe', type: ['syre-base'], stoich: { 'aq:emulgertoljesyre': -1, 'aq:OH-': -1, 'aq:oleat-': 1, H2O: 1 }, krever: ['aq:emulgertoljesyre'],
    rate: (x) => (x.pH < 8.5 ? 0 : 1 * x.n('aq:emulgertoljesyre')), iakttas: (x) => (x.c('aq:emulgertoljesyre') > 3e-4 ? undefined : null), observasjon: 'Væsken klarner og skummer igjen.', forklaring: 'Basen tar protonet fra fettsyra, og såpa er tilbake.',
  }),
  rx({
    id: 'fettsyre-samles', navn: 'Fettsyra flyter opp', type: ['felling'], stoich: { 'aq:emulgertoljesyre': -1, 'org:oljesyre': 1 }, krever: ['aq:emulgertoljesyre'],
    rate: (x) => 4e-3 * x.n('aq:emulgertoljesyre'), iakttas: (x) => (x.n('org:oljesyre') > 2e-4 ? undefined : null), ligning: 'C₁₇H₃₃COOH(dråper) → C₁₇H₃₃COOH(l)',
    observasjon: 'Fettsyra samler seg i klumper og en oljehinne på overflaten.', forklaring: 'Fettsyrer har lavere tetthet enn vann.',
  }),
  // Majones: oljen deler seg i dråper med en hinne av lecitin. Farten er den samme, men emulsjonen tåler salt og syre.
  rx({
    id: 'emulsjon-egg', navn: 'Eggeplomme gir en emulsjon', type: ['faseovergang'], stoich: { 'org:triolein': -1, 'aq:emulgertfett': 1 }, krever: ['org:triolein', 'H2O', 'aq:lecitin'],
    rate: (x) => { const v = (x.stir > 0.25 && lecitin(x) >= tensid(x) ? 0.3 * x.stir * x.stir : 0) * lecitin(x) * x.n('org:triolein'); x.mem.emulsjon = klem((x.mem.emulsjon ?? 0) + v * forlopt(x, 'emulsjon-egg'), 0, x.n('aq:emulgertfett') + 1e-3); return v; },
    ligning: 'olje(l) → olje(dråper i vann)', iakttas: (x) => (x.n('org:triolein') < 2 * (x.mem.emulsjon ?? 0) ? undefined : null),
    observasjon: 'Oljen blir borte i blandingen, som blir tykk, gul og ugjennomsiktig.', forklaring: 'Eggeplomme har lecitin. Den ene enden av molekylet liker vann og den andre olje, så det legger seg som en hinne rundt oljedråpene og hindrer dem i å flyte sammen. Det er slik majones lages.',
  }),
  rx({
    id: 'emulsjon', navn: 'Olje og vann blir en emulsjon', type: ['faseovergang'], stoich: { 'org:triolein': -1, 'aq:emulgertfett': 1 }, krever: ['org:triolein', 'H2O'],
    // Ti sekunders kraftig risting med nok såpe deler opp det meste av oljen. Røring er mye svakere (anslag).
    rate: (x) => { const v = (x.stir > 0.25 && tensid(x) > lecitin(x) ? 0.2 * x.stir ** 4 : 0) * tensid(x) * x.n('org:triolein') * (x.V > 0.2 * x.Vorg ? 1 : 0); x.mem.emulsjon = klem((x.mem.emulsjon ?? 0) + v * forlopt(x, 'emulsjon'), 0, x.n('aq:emulgertfett') + 1e-3); return v; },
    ligning: 'olje(l) → olje(dråper i vann)', iakttas: (x) => (x.n('aq:emulgertfett') > 1e-3 * x.V ? undefined : null),
    observasjon: 'Oljen deler seg i bitte små dråper, og blandingen blir melkehvit.', forklaring: 'Såpemolekylene har en ende som liker vann og en hale som liker olje. De legger seg rundt dråpene og hindrer dem i å flyte sammen. Slik fjerner såpe fett.',
  }),
  // Dråper med hel såpehinne flyter opp i løpet av timer. Med halv hinne flyter de sammen på et par minutter, og uten såpe på et halvt minutt (anslag).
  rx({
    id: 'emulsjon-skiller', navn: 'Emulsjonen skiller seg', type: ['faseovergang'], stoich: { 'aq:emulgertfett': -1, 'org:triolein': 1 }, krever: ['aq:emulgertfett'],
    rate: (x) => { const n = Math.min(x.mem.emulsjon ?? 0, x.n('aq:emulgertfett')); if (!(n > 1e-9)) return 0; const v = n * (x.stir > 0.25 ? 0 : (lecitin(x) > tensid(x) ? 1e-6 : 1e-4) + 0.03 * (1 - emulgator(x)) ** 2); x.mem.emulsjon = Math.max(0, x.mem.emulsjon - v * forlopt(x, 'emulsjon-skiller')); return v; },
    ligning: 'olje(dråper i vann) → olje(l)', iakttas: (x) => (x.n('org:triolein') > 3 * x.n('aq:emulgertfett') && x.n('aq:emulgertfett') < 0.05 * x.V ? undefined : null),
    observasjon: 'Oljen samler seg igjen øverst.', forklaring: 'Oljedråpene flyter sammen fordi olje har lavere tetthet enn vann.',
  }),
  // Halveringstiden er rundt ett minutt ved pH 12 (von Elbe m.fl., J. Food Sci. 39 (1974) 334, ekstrapolert)
  rx({
    id: 'betanin-base', navn: 'Betanin spaltes av base', type: ['organisk'], stoich: { 'aq:betanin-2': -1, H2O: -2, 'aq:betalamat-': 1, 'aq:cyklodopaglukosid': 1, 'aq:OH-': 1 }, krever: ['aq:betanin-2'],
    rate: (x) => (x.pH < 9 ? 0 : 1.0 * x.n('aq:betanin-2') * Math.min(cOH(x), 1) * x.arr(75)), ligning: 'betanin(aq) + H₂O(l) → betalamsyre(aq, gul) + cyklo-dopa-glukosid(aq)', iakttas: (x) => (x.n('aq:betalamat-') > 1.5 * tot(x, 'aq:betanin-2') ? undefined : null),
    observasjon: 'Den rødfiolette fargen går over i gult og kommer ikke tilbake med syre.', forklaring: 'Sterk base deler betaninmolekylet i to. Den ene delen, betalamsyre, er gul. Rødkål får også gul farge i sterk base, men tar det flere minutter, og er du rask med syre, kommer den røde fargen tilbake.',
  }),
  // I sterk lut åpner ringen med ladningen seg for godt. Rundt 5 min ved pH 13, under et minutt ved pH 14 og en time ved pH 12 (anslag ut fra klasseromserfaring; målte tall for rødkål er ikke funnet)
  rx({
    id: 'antocyanin-base', navn: 'Rødkålfargen ødelegges av sterk lut', type: ['organisk'], stoich: { 'aq:antocyanin-': -1, H2O: -1, 'aq:antocyaninkalkon-': 1 }, krever: ['aq:antocyanin-'],
    rate: (x) => { const b = cOH(x); return b < 1e-3 ? 0 : 0.05 * met(b, 1) * tot(x, 'aq:antocyanin-') * x.V * Math.min(x.arr(65), 100); }, ligning: 'antocyanin(aq, blågrønn) + H₂O(l) → åpnet antocyanin(aq, gul)',
    iakttas: (x) => (tot(x, 'aq:antocyaninkalkon-') > Math.max(3e-6, tot(x, 'aq:antocyanin-')) ? undefined : null),
    observasjon: 'Saften blir gul for godt. Syre gir ikke lenger den røde fargen tilbake.', forklaring: 'Hydroksidionene åpner en av ringene i fargestoffet. Det nye stoffet er gult. Tilsettes syra med en gang, er det meste av fargestoffet fortsatt helt, og fargen blir rød.',
  }),
];

// ------------------------------------------------------------------ azofargestoffer

const diazo: KineticReaction[] = [
  rx({
    id: 'diazotering-anilin', navn: 'Anilin diazoteres', type: ['organisk'], stoich: { 'aq:anilin': -1, 'aq:NO2-': -1, 'aq:H+': -2, 'aq:benzendiazonium+': 1, H2O: 2 }, krever: ['aq:anilin', 'aq:NO2-'],
    rate: (x) => (x.pH > 3 ? 0 : 6 * x.V * tot(x, 'aq:anilin') * tot(x, 'aq:NO2-') * x.arr(55)), ligning: 'C₆H₅NH₂(aq) + HNO₂(aq) + H⁺(aq) → C₆H₅N₂⁺(aq) + 2H₂O(l)',
    iakttas: (x) => (x.T > 285 ? 'Løsningen blir svakt gul og bruser litt. Diazoniumsaltet tåler ikke romtemperatur og må lages i isbad.' : undefined),
    observasjon: 'Løsningen blir svakt gul og klar. Den inneholder et diazoniumsalt som må holdes under 5 °C.', forklaring: 'Nitritt og syre gir salpetersyrling, som gjør NH₂-gruppen om til en diazoniumgruppe, –N≡N⁺. Den er et av de beste utgangspunktene for å lage fargestoffer.', fare: 'Anilin er giftig gjennom huden. Tørre diazoniumsalter eksploderer.',
  }),
  rx({
    id: 'diazonium-spaltes', navn: 'Diazoniumsaltet spaltes', type: ['organisk', 'gassutvikling'], stoich: { 'aq:benzendiazonium+': -1, H2O: -1, 'aq:fenol': 1, 'aq:N2': 1, 'aq:H+': 1 }, krever: ['aq:benzendiazonium+'],
    rate: (x) => 5e-5 * x.n('aq:benzendiazonium+') * x.arr(114), iakttas: (x) => (x.T > 305 ? undefined : null), ligning: 'C₆H₅N₂⁺(aq) + H₂O(l) → C₆H₅OH(aq) + N₂(g) + H⁺(aq)',
    observasjon: 'Det bobler av nitrogen, og det lukter fenol.', forklaring: 'Over 5–10 °C mister diazoniumionet nitrogen og blir til fenol. Derfor holdes løsningen i isbad.',
  }),
  ...([['naftalen-2-ol', 'naftolat-', 'Sudan I', 'oransjerødt', 3e3], ['fenol', 'fenolat-', '4-hydroksyazobenzen', 'guloransje', 3e2]] as const).map(([st, anion, produkt, farge, k]) => rx({
    id: 'azokobling-' + st, navn: `Azokobling til ${produkt}`, type: ['organisk', 'felling'], stoich: { 'aq:benzendiazonium+': -1, ['aq:' + st]: -1, 'aq:OH-': -1, [st === 'fenol' ? 's:hydroksyazobenzen' : 's:sudan-1']: 1, H2O: 1 }, krever: ['aq:benzendiazonium+', 'aq:' + st],
    // Det er fenolationet som kobler. I sterk lut går diazoniumionet over til diazotat, som ikke gjør det.
    rate: (x) => { const d = 1 / (1 + 10 ** (2 * (x.pH - 12.5))); return Math.min(0.5 * Math.min(x.n('aq:benzendiazonium+'), x.n('aq:' + st)), k * x.n('aq:benzendiazonium+') * d * x.c('aq:' + anion) * x.arr(45)); },
    ligning: st === 'fenol' ? 'C₆H₅N₂⁺(aq) + C₆H₅O⁻(aq) → C₆H₅N=NC₆H₄OH(s)' : 'C₆H₅N₂⁺(aq) + C₁₀H₇O⁻(aq) → C₆H₅N=NC₁₀H₆OH(s)', effekter: { form: 'bunnfall' }, iakttas: (x) => (x.n('s:hydroksyazobenzen') + x.n('s:sudan-1') < 2e-5 || (st === 'fenol' && x.n('s:sudan-1') > x.n('s:hydroksyazobenzen')) ? null : undefined),
    observasjon: `Det felles straks et ${farge} fargestoff.`, forklaring: `Diazoniumionet kobler seg til den elektronrike ringen, og det dannes en azogruppe, –N=N–, mellom to aromatiske ringer. ${produkt} er et azofargestoff${st === 'fenol' ? '' : ', brukt til å farge voks og olje'}. Koblingen trenger base, for det er fenolationet som reagerer.`,
  })),
];

// ------------------------------------------------------------------ sterke oksidasjonsmidler

const konsHCl = (x: RateCtx) => { const c = Math.min(tot(x, 'aq:Cl-'), 14); return x.pH > 0.7 ? 0 : Math.pow(c / 12, 3); };
const KLOR = { effekter: { lukt: 'klor' }, fare: 'Klor er svært giftig. Avtrekk.' };
/** Oksidasjon på overflaten av et pulver, begrenset av hvor fort Mn²⁺ når fram (cm/s). */
const flateMn = (x: RateCtx, sub: string, k: number) => (k * (0.3 + 0.7 * x.stir) * x.area(sub) * tot(x, 'aq:Mn+2')) / 1000;
const FIOLETT = 'Mangan(II) oksideres helt til mangan(VII). Den sterke fiolettfargen av MnO₄⁻ gjør dette til en svært følsom prøve på mangan.';
const oksidanter: KineticReaction[] = [
  rx({
    id: 'PbO2-HCl', navn: 'Bly(IV)oksid og konsentrert saltsyre', type: ['redoks', 'gassutvikling'], stoich: { 's:PbO2': -1, 'aq:H+': -4, 'aq:Cl-': -2, 'aq:Pb+2': 1, 'g:Cl2': 1, H2O: 2 }, krever: ['s:PbO2', 'aq:Cl-'],
    rate: (x) => 2.5e-7 * x.area('PbO2') * konsHCl(x) * Math.min(x.arr(50), 50), observasjon: 'Det brune pulveret forsvinner, og det stiger opp en gulgrønn gass.',
    forklaring: 'Bly(IV) oksiderer klorid til klor og blir selv til bly(II). Det går alt i kald, konsentrert syre, fordi bly(IV) er et sterkere oksidasjonsmiddel enn brunstein.', effekter: { ...KLOR.effekter, roeyk: { farge: '#c9d96a', styrke: 0.6 } }, fare: KLOR.fare,
  }),
  rx({
    id: 'Pb3O4-HCl', navn: 'Mønje og konsentrert saltsyre', type: ['redoks', 'gassutvikling'], stoich: { 's:Pb3O4': -1, 'aq:H+': -8, 'aq:Cl-': -2, 'aq:Pb+2': 3, 'g:Cl2': 1, H2O: 4 }, krever: ['s:Pb3O4', 'aq:Cl-'],
    rate: (x) => 2.5e-7 * x.area('Pb3O4') * konsHCl(x) * Math.min(x.arr(50), 50), observasjon: 'Det oransjerøde pulveret blir hvitt, og det lukter klor.', forklaring: 'Mønje inneholder både bly(II) og bly(IV). Bly(IV) oksiderer klorid til klor, og alt blyet ender som hvitt, tungtløselig bly(II)klorid.', ...KLOR,
  }),
  rx({
    id: 'NaBiO3-HCl', navn: 'Vismutat og saltsyre', type: ['redoks', 'gassutvikling'], stoich: { 's:NaBiO3': -1, 'aq:H+': -6, 'aq:Cl-': -2, 'aq:Bi+3': 1, 'aq:Na+': 1, 'g:Cl2': 1, H2O: 3 }, krever: ['s:NaBiO3', 'aq:Cl-'],
    rate: (x) => (x.pH > 1 ? 0 : 2.5e-7 * x.area('NaBiO3') * Math.pow(Math.min(tot(x, 'aq:Cl-'), 12) / 6, 2) * Math.min(x.arr(50), 50)), observasjon: 'Pulveret løses, og det lukter klor.', forklaring: 'Vismut(V) er et av de sterkeste oksidasjonsmidlene på laben og oksiderer klorid til klor. Derfor brukes salpetersyre, ikke saltsyre, i manganprøven.', ...KLOR,
  }),
  rx({
    id: 'Mn-vismutat', navn: 'Mangan(II) og vismutat', type: ['redoks'], stoich: { 'aq:Mn+2': -2, 's:NaBiO3': -5, 'aq:H+': -14, 'aq:MnO4-': 2, 'aq:Bi+3': 5, 'aq:Na+': 5, H2O: 7 }, krever: ['aq:Mn+2', 's:NaBiO3'],
    rate: (x) => (x.pH > 1.3 || tot(x, 'aq:Cl-') > 0.05 ? 0 : 0.5 * flateMn(x, 'NaBiO3', 8e-3)), iakttas: (x) => (x.c('aq:MnO4-') > 2e-5 ? undefined : null), observasjon: 'Løsningen blir fiolett.', forklaring: 'Vismut(V) er et sterkere oksidasjonsmiddel enn permanganat. ' + FIOLETT,
  }),
  rx({
    id: 'Mn-PbO2', navn: 'Mangan(II) og bly(IV)oksid', type: ['redoks'], stoich: { 'aq:Mn+2': -2, 's:PbO2': -5, 'aq:H+': -4, 'aq:MnO4-': 2, 'aq:Pb+2': 5, H2O: 2 }, krever: ['aq:Mn+2', 's:PbO2'],
    rate: (x) => (x.pH > 1 || tot(x, 'aq:Cl-') > 0.05 || tot(x, 'aq:SO4-2') > 0.5 ? 0 : 0.5 * flateMn(x, 'PbO2', 4e-3) * Math.min(1, 0.03 * x.arr(50))), iakttas: (x) => (x.c('aq:MnO4-') > 2e-5 ? undefined : null), observasjon: 'Væsken over det brune pulveret blir fiolett.', forklaring: FIOLETT,
  }),
  // k = 0,009 L/(mol·s) ved 25 °C for S₂O₈²⁻ + Ag⁺ (House, Chem. Rev. 62 (1962) 185)
  rx({
    id: 'Mn-persulfat', navn: 'Mangan(II), peroksodisulfat og sølvioner', type: ['redoks'], stoich: { 'aq:Mn+2': -2, 'aq:S2O8-2': -5, H2O: -8, 'aq:MnO4-': 2, 'aq:SO4-2': 10, 'aq:H+': 16 }, krever: ['aq:Mn+2', 'aq:S2O8-2', 'aq:Ag+'],
    rate: (x) => (x.pH > 2 ? 0 : 0.2 * 9e-3 * x.V * tot(x, 'aq:S2O8-2') * x.c('aq:Ag+') * x.arr(60) * met(tot(x, 'aq:Mn+2'), 1e-5)), iakttas: (x) => (x.c('aq:MnO4-') > 2e-5 ? undefined : null),
    observasjon: 'Den varme løsningen blir gradvis fiolett.', forklaring: 'Peroksodisulfat er et svært sterkt, men tregt oksidasjonsmiddel. Sølvioner er katalysator: de går opp til sølv(II) og tar elektroner fra mangan. ' + FIOLETT,
  }),
  // ------------------------------------------------ krompentaoksid
  rx({
    id: 'CrO5-dannes', navn: 'Kromat og hydrogenperoksid gir blått peroksid', type: ['redoks', 'kompleks'], stoich: { 'aq:CrO4-2': -1, 'aq:H2O2': -2, 'aq:H+': -2, 'aq:CrO5': 1, H2O: 3 }, krever: ['aq:CrO4-2', 'aq:H2O2'],
    rate: (x) => (x.pH > 4 ? 0 : Math.min(2 * x.n('aq:CrO4-2'), 3e3 * x.V * tot(x, 'aq:CrO4-2') * x.c('aq:H2O2') * Math.min(1, cH(x) * 10) * x.arr(20))), ligning: 'Cr₂O₇²⁻(aq) + 4H₂O₂(aq) + 2H⁺(aq) → 2CrO₅(aq) + 5H₂O(l)',
    iakttas: (x) => (x.c('aq:CrO5') > 1e-4 ? undefined : null),
    observasjon: 'Løsningen blir dypblå et øyeblikk.', forklaring: 'Hydrogenperoksid og kromat gir krom(VI)oksiddiperoksid, CrO(O₂)₂. Det er ustabilt i vann, men holder seg noen minutter i eter. Prøven påviser både krom og hydrogenperoksid.',
  }),
  rx({
    id: 'CrO5-spaltes', navn: 'Det blå kromperoksidet spaltes', type: ['redoks', 'gassutvikling'], stoich: { 'aq:CrO5': -4, 'aq:H+': -12, 'aq:Cr+3': 4, 'aq:O2': 7, H2O: 6 }, krever: ['aq:CrO5'],
    rate: (x) => 0.25 * 0.05 * x.n('aq:CrO5') * klem(cH(x) / 0.05, 0.05, 1) * x.arr(60), iakttas: (x) => (tot(x, 'aq:Cr+3') > 1.5 * tot(x, 'aq:CrO5') ? undefined : null),
    observasjon: 'Blåfargen forsvinner, det bobler av oksygen, og løsningen blir grønn.', forklaring: 'Peroksidet reduserer krom(VI) til grønt krom(III), og oksygen blir fri.',
  }),
  // ------------------------------------------------ kobolt som katalysator
  rx({
    id: 'kobolt-tartrat-1', navn: 'Kobolt oksideres av hydrogenperoksid', type: ['redoks', 'kompleks'], stoich: { 'aq:Co+2': -2, 'aq:H2O2': -1, 'aq:H+': -2, 'aq:Co+3': 2, H2O: 2 }, krever: ['aq:Co+2', 'aq:H2O2', 'aq:tartrat-2'],
    // Selvforsterkende: fargen slår om først etter en stund (Ea 80 kJ/mol er anslag)
    rate: (x) => (x.pH < 4 || tot(x, 'aq:tartrat-2') < 0.02 ? 0 : 0.5 * x.n('aq:Co+2') * met(x.c('aq:H2O2'), 0.05) * (3e-4 + 0.008 * (tot(x, 'aq:Co+3') / (tot(x, 'aq:Co+2') + tot(x, 'aq:Co+3') + 1e-9))) * x.arr(80)),
    iakttas: (x) => (tot(x, 'aq:Co+3') > 0.25 * tot(x, 'aq:Co+2') ? undefined : null), ligning: '2Co²⁺(aq) + H₂O₂(aq) + 4C₄H₄O₆²⁻(aq) → 2[Co(C₄H₄O₆)₂]⁻(aq) + 2OH⁻(aq)',
    observasjon: 'Den rosa løsningen blir grønn, og så begynner det å bruse kraftig.', forklaring: 'Kobolt(II) er katalysator når hydrogenperoksid oksiderer tartrat. Underveis går det over i et grønt kobolt(III)kompleks, så her ser man mellomproduktet.',
  }),
  rx({
    id: 'kobolt-tartrat-2', navn: 'Hydrogenperoksid oksiderer tartrat', type: ['redoks', 'gassutvikling'], stoich: { 'aq:tartrat-2': -1, 'aq:H2O2': -5, 'aq:H+': -2, 'aq:CO2': 4, H2O: 8 }, krever: ['aq:tartrat-2', 'aq:H2O2', 'aq:Cotartrat2-'],
    rate: (x) => 0.012 * x.n('aq:Cotartrat2-') * met(x.c('aq:H2O2'), 0.05) * met(tot(x, 'aq:tartrat-2'), 0.02) * x.arr(80), iakttas: (x) => (x.c('aq:Cotartrat2-') > 6e-3 ? undefined : null),
    observasjon: 'Den grønne løsningen skummer kraftig av karbondioksid og blir varm.', forklaring: 'Hydrogenperoksid og tartrat reagerer nesten ikke uten katalysator. Med kobolt(III) går det på et minutt.',
  }),
  rx({
    id: 'kobolt-tartrat-3', navn: 'Katalysatoren kommer tilbake', type: ['redoks'], stoich: { 'aq:Co+3': -10, 'aq:tartrat-2': -1, H2O: -2, 'aq:Co+2': 10, 'aq:CO2': 4, 'aq:H+': 8 }, krever: ['aq:Cotartrat2-', 'aq:tartrat-2'],
    rate: (x) => (0.1 * x.n('aq:Cotartrat2-') * 0.02 * x.arr(80)) / (1 + 200 * x.c('aq:H2O2')), iakttas: (x) => (tot(x, 'aq:Co+2') > 3 * tot(x, 'aq:Co+3') && x.c('aq:H2O2') < 0.05 ? undefined : null),
    observasjon: 'Brusingen stilner, og den rosa fargen kommer tilbake.', forklaring: 'Når hydrogenperoksidet er brukt opp, reduserer tartrat kobolt(III) til kobolt(II). Katalysatoren er ikke brukt opp.',
  }),
];

export const HVERDAGSREAKSJONER: KineticReaction[] = [...bleking, ...haloform, ...diverse, ...diazo, ...oksidanter];
