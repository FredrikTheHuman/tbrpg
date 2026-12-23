/** Påvisningsreaksjoner for aldehyder, sukker og enzymer, og stoffer som reagerer med vann. Hører til stoffene i substances/organisk/flere-*.ts og substances/flere-uorganiske.ts. */
import type { KineticReaction, RateCtx, Ref } from '../../types.ts';
import { cH, cOH, C, enzym, finnes, klem, met, rx, terskel, tot, vaat } from './felles.ts';

const klokke = (x: RateCtx, opt: number, b: number) => Math.exp(-Math.pow((x.pH - opt) / b, 2));

// ------------------------------------------------------------------ aldehyder
const SCHIFF: [string, number][] = [['metanal', 3], ['etanal', 2], ['propanal', 1.5], ['butanal', 1.2], ['pentanal', 1], ['heksanal', 1], ['2-metylpropanal', 0.8], ['3-metylbutanal', 1], ['benzaldehyd', 0.5]];
const schiff = SCHIFF.map(([a, k]) => rx({
  id: `schiff-${a}`, navn: `Schiffs prøve med ${a}`, type: ['organisk'], stoich: { 'aq:fuksin+': -1, [`aq:${a}`]: -2, 'aq:SO3-2': -2, 'aq:H+': -2, [`aq:schiff-${a}-`]: 1, H2O: 2 }, krever: ['aq:fuksin+', `aq:${a}`, 'aq:SO3-2'],
  // Fargen kommer på noen sekunder til et par minutter ved romtemperatur (anslag fra framgangsmåten i Vogel).
  rate: (x) => (x.pH > 6 ? 0 : 0.02 * k * x.n('aq:fuksin+') * met(x.c(`aq:${a}`), 0.02) * met(tot(x, 'aq:SO3-2'), 0.01) * x.arr(40)),
  iakttas: (x) => (tot(x, `aq:schiff-${a}-`) > 1e-5 ? undefined : null), observasjon: 'Den fargeløse løsningen blir rødfiolett.',
  forklaring: 'Svoveldioksid har gjort fuksin fargeløst. Aldehydet binder seg til fargestoffet og gir et nytt, rødfiolett stoff. Ketoner gjør det ikke, så prøven skiller aldehyder fra ketoner.',
}));
const glyoksal: KineticReaction[] = [
  rx({
    id: 'tollens-glyoksal', navn: 'Tollens prøve (sølvspeil) med glyoksal', type: ['redoks', 'felling'], stoich: { 'aq:glyoksal': -1, 'aq:Ag(NH3)2+': -4, 'aq:OH-': -6, 'aq:C2O4-2': 1, 's:Ag': 4, 'aq:NH3': 8, H2O: 4 }, krever: ['aq:glyoksal', 'aq:Ag(NH3)2+'],
    rate: (x) => 3e-3 * x.V * x.c('aq:Ag(NH3)2+') * x.c('aq:glyoksal') * terskel(x.pH, 9.2, 0.3) * (1 + 3 * met(cOH(x), 0.05)) * x.arr(80),
    observasjon: 'Løsningen mørkner først. Så legger det seg et blankt sølvspeil på innsiden av glasset.', forklaring: 'Glyoksal har to aldehydgrupper. Begge oksideres, og det dannes oksalat og sølv.', effekter: { form: 'belegg' },
  }),
  rx({
    id: 'fehling-glyoksal', navn: 'Fehlings/Benedicts prøve med glyoksal', type: ['redoks', 'felling'], stoich: { 'aq:glyoksal': -1, 'aq:Cu+2': -4, 'aq:OH-': -10, 'aq:C2O4-2': 1, 's:Cu2O': 2, H2O: 6 }, krever: ['aq:glyoksal', 'aq:Cu+2'],
    rate: (x) => (x.pH < 7.5 ? 0 : 1.4e-4 * x.n('aq:Cu+2') * x.c('aq:glyoksal') * terskel(x.pH, 9, 0.3) * x.arr(100)), iakttas: (x) => (x.n('s:Cu2O') > 1.7e-3 * x.V ? undefined : null),
    observasjon: 'Den blå løsningen skifter til grønn, gul og oransje, og det felles ut et mursteinsrødt bunnfall.', forklaring: 'Begge aldehydgruppene i glyoksal oksideres, og det dannes oksalat og kobber(I)oksid.', effekter: { form: 'bunnfall' },
  }),
];

// ------------------------------------------------------------------ sukker
const barfoed = ([['glukose', 'aq:glukonat-', 1], ['fruktose', 'aq:glukonat-', 1.3], ['galaktose', 'aq:glukonat-', 0.9], ['mannose', 'aq:glukonat-', 1], ['ribose', 'aq:pentonat-', 1.5], ['xylose', 'aq:pentonat-', 1.5]] as [string, Ref, number][]).map(([a, p, k]) => rx({
  id: `barfoed-${a}`, navn: `Barfoeds prøve med ${a}`, type: ['redoks', 'felling'], stoich: { [`aq:${a}`]: -1, 'aq:Cu+2': -2, H2O: -2, [p]: 1, 's:Cu2O': 1, 'aq:H+': 5 }, krever: [`aq:${a}`, 'aq:Cu+2'],
  // Monosakkarider gir bunnfall etter 1–3 min i kokende vannbad, disakkarider først etter 7–10 min. Ea som for Fehling.
  rate: (x) => (x.pH > 6 || x.pH < 3.5 ? 0 : 4e-7 * k * x.n('aq:Cu+2') * met(x.c(`aq:${a}`), 0.05) * met(tot(x, 'aq:CH3COO-'), 0.1) * x.arr(100)), iakttas: (x) => (x.n('s:Cu2O') > 1.5e-3 * x.V ? undefined : null),
  observasjon: 'Et rødt bunnfall legger seg langsomt på bunnen.', forklaring: 'I svakt sur løsning er kobber(II) et så svakt oksidasjonsmiddel at bare monosakkaridene reduserer det raskt. Laktose og maltose bruker mye lengre tid.', effekter: { form: 'bunnfall' },
}));
const molischSyre = (x: RateCtx) => (x.V < 1e-5 ? 0 : terskel(x.n('aq:SO4-2') / x.V, 6, 0.6));
const sukkerfarger: KineticReaction[] = [
  ...([['fruktose', 1], ['glukose', 0.004]] as const).map(([a, k]) => rx({
    id: `seliwanoff-${a}`, navn: `Seliwanoffs prøve med ${a}`, type: ['organisk'], stoich: { [`aq:${a}`]: -1, 'aq:resorcinol': -2, 'aq:seliwanoffrodt': 1, H2O: 5 },
    // Rød etter omtrent ett minutt i kokende vannbad med fruktose, etter flere minutter med glukose.
    rate: (x: RateCtx) => (x.pH > 0.3 ? 0 : 1.2e-5 * k * x.V * Math.min(cH(x), 6) * x.c(`aq:${a}`) * met(tot(x, 'aq:resorcinol'), 0.01) * 0.02 * x.arr(105)), iakttas: (x: RateCtx) => (tot(x, 'aq:seliwanoffrodt') > 2e-5 ? undefined : null),
    observasjon: a === 'fruktose' ? 'Løsningen blir kirsebærrød.' : 'Løsningen blir langsomt svakt rosa.', forklaring: 'Varm syre trekker vann ut av fruktose, som er en ketose. Produktet kobler med resorcinol og blir rødt. Glukose er en aldose og reagerer mye langsommere.',
  })),
  ...([['glukose', {}, 5, 1], ['fruktose', {}, 5, 3], ['galaktose', {}, 5, 1], ['mannose', {}, 5, 1], ['sakkarose', { 'aq:glukose': 1 }, 4, 3], ['maltose', { 'aq:glukose': 1 }, 4, 1], ['laktose', { 'aq:galaktose': 1 }, 4, 1], ['stivelse', {}, 4, 0.7]] as [string, Record<Ref, number>, number, number][]).map(([a, ut, vann, k]) => rx({
    id: `molisch-${a}`, navn: `Molischs prøve med ${a}`, type: ['organisk'], stoich: { [`aq:${a}`]: -1, 'aq:1-naftol': -2, 'aq:molischfiolett': 1, ...ut, H2O: vann },
    rate: (x: RateCtx) => 0.02 * k * x.V * molischSyre(x) * tot(x, `aq:${a}`) * met(tot(x, 'aq:1-naftol'), 0.002) * 0.05 * x.arr(50), iakttas: (x: RateCtx) => (tot(x, 'aq:molischfiolett') > 2e-5 ? undefined : null),
    observasjon: 'Der den konsentrerte svovelsyra møter prøven, blir det rødfiolett.', forklaring: 'Konsentrert svovelsyre trekker vann ut av sukkeret, og produktet kobler med 1-naftol til et fiolett stoff. Alle karbohydrater gir positiv prøve.', fare: 'Konsentrert svovelsyre etser, og blandingen blir varm.',
  })),
];

// ------------------------------------------------------------------ vitamin C og fargestoffer
const farger: KineticReaction[] = [
  rx({
    id: 'dcpip-askorbat', navn: 'DCPIP og vitamin C', type: ['redoks'], stoich: { 'aq:DCPIP-': -1, 'aq:askorbat-': -1, 'aq:H+': -2, 'aq:leukoDCPIP': 1, 'aq:dehydroaskorbinsyre': 1 }, krever: ['aq:DCPIP-', 'aq:askorbat-'],
    rate: (x) => Math.min(2 * x.n('aq:DCPIP-'), 600 * x.V * tot(x, 'aq:DCPIP-') * tot(x, 'aq:askorbat-') * (1 + 5 * met(cH(x), 1e-4))),
    observasjon: 'Fargen til DCPIP forsvinner med en gang.', forklaring: 'Askorbinsyre reduserer det blå fargestoffet til en fargeløs form, ett til ett. Når all askorbinsyra er brukt opp, blir en ny dråpe DCPIP stående rosa i syre eller blå i vann. Slik måler man vitamin C i juice.',
  }),
  rx({
    id: 'malakittgront-base', navn: 'Malakittgrønt og hydroksid', type: ['organisk'], stoich: { 'aq:malakittgront+': -1, 'aq:OH-': -1, 'aq:malakittgrontkarbinol': 1 }, krever: ['aq:malakittgront+'],
    rate: (x) => (x.pH < 9 ? 0 : 1.9 * x.V * tot(x, 'aq:malakittgront+') * cOH(x) * x.arr(50)), observasjon: 'Den blågrønne fargen blekner jevnt til løsningen er fargeløs.', forklaring: 'OH⁻ binder seg til det sentrale karbonatomet og bryter konjugasjonen. Reaksjonen går omtrent ti ganger så fort som med krystallfiolett.',
  }),
];

const prolin = rx({
  id: 'ninhydrin-prolin', navn: 'Ninhydrinprøven med prolin', type: ['organisk'], stoich: { 'aq:prolin': -1, 'aq:ninhydrin': -1, 'aq:prolingult': 1, 'aq:CO2': 1, H2O: 2 },
  rate: (x) => 2.7e-6 * x.V * tot(x, 'aq:prolin') * tot(x, 'aq:ninhydrin') * terskel(x.pH, 3.5, 0.5) * x.arr(100), observasjon: 'Løsningen blir gul, ikke blåfiolett.', forklaring: 'Prolin har aminogruppen i en ring og ingen fri NH₂-gruppe. Derfor får den gul farge med ninhydrin, mens de andre aminosyrene blir blåfiolette.',
});

// ------------------------------------------------------------------ enzymer
const enzymer: KineticReaction[] = [
  ...([['pepsin', 2, 1.2, 'sur', 'Pepsin virker i magesekken, der det er surt. I nøytral løsning skjer det ingenting.'], ['trypsin', 8, 1.4, 'svakt basisk', 'Trypsin kommer fra bukspyttkjertelen og virker i tynntarmen, der det er svakt basisk.']] as const).flatMap(([e, opt, b, miljo, om]) => {
    // En 1 % løsning gjør en grumsete eggehvitesuspensjon klar på 5–10 min ved 40 °C (CLEAPSS). Handelsvaren er bare delvis enzym.
    const fart = (x: RateCtx) => enzym(x, `enz:${e}`) * klokke(x, opt, b) * met(tot(x, `aq:${e}`), 3e-4) * x.arr(45);
    return [
      rx({
        id: `${e}-koagulert`, navn: `${e[0].toUpperCase() + e.slice(1)} bryter ned protein`, type: ['enzym', 'organisk'], stoich: { 's:protein_koagulert': -1, H2O: -10, 'aq:peptider': 1 }, krever: ['s:protein_koagulert', `aq:${e}`], ligning: `protein(s) + vann → peptider(aq)   (${e})`,
        rate: (x) => (vaat(x) ? 4e-3 * x.n('s:protein_koagulert') * fart(x) : 0), observasjon: 'Den hvite eggehviten løser seg langsomt opp, og væsken blir klarere.', forklaring: `Enzymet klipper peptidbindingene, så proteinet blir til korte, løselige kjeder. ${om}`,
      }),
      rx({
        id: `${e}-protein`, navn: `${e[0].toUpperCase() + e.slice(1)} bryter ned løst protein`, type: ['enzym', 'organisk'], stoich: { 'aq:protein': -1, H2O: -10, 'aq:peptider': 1 }, krever: ['aq:protein', `aq:${e}`], ligning: `protein(aq) + vann → peptider(aq)   (${e})`,
        rate: (x) => 3e-3 * x.n('aq:protein') * fart(x), observasjon: 'Ingenting synlig skjer, men løsningen stivner ikke lenger når den varmes.', forklaring: `Enzymet deler proteinet i peptider i ${miljo} løsning.`,
      }),
      rx({
        id: `${e}-kasein`, navn: `${e[0].toUpperCase() + e.slice(1)} bryter ned kasein`, type: ['enzym', 'organisk'], stoich: { 'aq:kasein-2': -1, H2O: -10, 'aq:kaseinpeptid-2': 1 }, krever: ['aq:kasein-2', `aq:${e}`], ligning: `kasein(aq) + vann → peptider(aq)   (${e})`,
        rate: (x) => (e === 'trypsin' ? 8e-3 : 4e-3) * x.n('aq:kasein-2') * fart(x), observasjon: 'Den hvite melka blir langsomt klarere.', forklaring: `Kaseinet gjør melka hvit. Når enzymet deler det i korte kjeder, slutter det å spre lyset. ${om}`,
      }),
    ];
  }),
  ...([['aq:emulgertfett', 2.5e-3], ['org:triolein', 4e-5]] as [Ref, number][]).map(([f, k]) => rx({
    id: `lipase-${f.slice(0, f.indexOf(':'))}`, navn: 'Lipase deler fett', type: ['enzym', 'organisk'], stoich: { [f]: -1, H2O: -3, 'aq:oleat-': 3, 'aq:H+': 3, 'aq:glyserol': 1 }, krever: [f, 'aq:lipase'], ligning: 'fett + 3H₂O(l) → 3 fettsyrer + glyserol(aq)   (lipase)',
    // Forsøket med melk, soda og fenolftalein bruker 1 % lipase, og rosafargen er borte etter 2–5 min ved 40 °C.
    rate: (x: RateCtx) => k * x.n(f) * enzym(x, 'enz:lipase') * klokke(x, 8, 2) * met(tot(x, 'aq:lipase'), 1e-4) * x.arr(40),
    observasjon: 'pH synker.', iakttas: (x: RateCtx) => (finnes(x, 'aq:fenolftalein-2') ? 'Rosafargen til fenolftalein forsvinner når det er dannet nok fettsyrer.' : undefined), forklaring: 'Lipase hydrolyserer fett til fettsyrer og glyserol. Fettsyrene gjør blandingen surere. Gallesalter deler fettet i små dråper, så enzymet kommer bedre til.',
  })),
];

// ------------------------------------------------------------------ stoffer som reagerer med vann
const SPONTAN = 'Reaksjonen med vann er så voldsom at gassen kan ta fyr. Bruk små biter, briller og avstand.';
const medVann = (id: string, navn: string, stoich: Record<Ref, number>, k: number, observasjon: string, forklaring: string, fare: string | undefined, type: KineticReaction['type'] = ['gassutvikling']): KineticReaction => {
  const s = Object.keys(stoich).find((q) => q.startsWith('s:'))!.slice(2);
  return rx({ id, navn, type, stoich, krever: [`s:${s}`, 'H2O'], rate: (x) => (vaat(x) ? k * x.area(s) * x.arr(30) : 0), observasjon, forklaring, ...(fare ? { fare } : {}) });
};
const vannreaksjoner: KineticReaction[] = [
  medVann('LiH-vann', 'Litiumhydrid og vann', { 's:LiH': -1, H2O: -1, 'aq:Li+': 1, 'aq:OH-': 1, 'g:H2': 1 }, 5e-5, 'Det bruser kraftig, og væsken blir varm og basisk.', 'Hydridionet H⁻ er en svært sterk base. Det tar et proton fra vannet, og det dannes hydrogen og lut.', SPONTAN, ['redoks', 'gassutvikling']),
  medVann('KH-vann', 'Kaliumhydrid og vann', { 's:KH': -1, H2O: -1, 'aq:K+': 1, 'aq:OH-': 1, 'g:H2': 1 }, 3e-4, 'Det freser voldsomt, og væsken blir varm og basisk.', 'Hydridionet H⁻ er en svært sterk base. Det tar et proton fra vannet, og det dannes hydrogen og lut.', SPONTAN, ['redoks', 'gassutvikling']),
  medVann('NaNH2-vann', 'Natriumamid og vann', { 's:NaNH2': -1, H2O: -1, 'aq:Na+': 1, 'aq:OH-': 1, 'aq:NH3': 1 }, 2e-4, 'Det freser og lukter sterkt av ammoniakk. Væsken blir varm.', 'Amidionet NH₂⁻ er en sterkere base enn OH⁻ og tar et proton fra vannet.', 'Ammoniakk er giftig. Avtrekk.'),
  medVann('Al4C3-vann', 'Aluminiumkarbid og vann', { 's:Al4C3': -1, H2O: -12, 's:Al(OH)3': 4, 'g:metan': 3 }, 1.5e-8, 'Det bobler jevnt av en brennbar gass, og det blir hvitt grums i vannet.', 'Karbidionet C⁴⁻ tar protoner fra vannet og blir til metan. Kalsiumkarbid gir etyn på samme måte.', 'Metan er brannfarlig.'),
  medVann('AlN-vann', 'Aluminiumnitrid og vann', { 's:AlN': -1, H2O: -3, 's:Al(OH)3': 1, 'aq:NH3': 1 }, 4e-9, 'Det lukter svakt av ammoniakk.', 'Nitridionet N³⁻ tar protoner fra vannet og blir til ammoniakk. I kaldt vann går det langsomt.', undefined, ['organisk']),
  medVann('K2O2-vann', 'Kaliumperoksid og vann', { 's:K2O2': -2, H2O: -2, 'aq:K+': 4, 'aq:OH-': 4, 'g:O2': 1 }, 2e-4, 'Det bruser av oksygen, og væsken blir varm.', 'Peroksidet gir først hydrogenperoksid, som spaltes til oksygen og vann i den varme luten.', 'Sterkt oksiderende. Må ikke komme i kontakt med brennbart stoff.', ['redoks', 'gassutvikling']),
  medVann('KO2-vann', 'Kaliumsuperoksid og vann', { 's:KO2': -4, H2O: -2, 'aq:K+': 4, 'aq:OH-': 4, 'g:O2': 3 }, 3e-4, 'Det gule pulveret bruser kraftig av oksygen, og væsken blir varm.', 'Superoksidionet O₂⁻ disproporsjonerer: noe blir til oksygen og noe til hydroksid. Stoffet lager pusteluft i ubåter fordi luten også tar opp karbondioksid.', 'Sterkt oksiderende. Må ikke komme i kontakt med brennbart stoff.', ['redoks', 'gassutvikling']),
  rx({
    id: 'borhydrid-vann', navn: 'Borhydrid og vann', type: ['redoks', 'gassutvikling'], stoich: { 'aq:BH4-': -1, H2O: -4, 'aq:B(OH)4-': 1, 'g:H2': 4 }, krever: ['aq:BH4-'],
    // Halveringstiden dobles omtrent ti ganger per pH-enhet: 3,7 s ved pH 6, 6 min ved pH 8 og 10 timer ved pH 10 (Schlesinger 1953).
    rate: (x) => Math.min(1, 2e5 * cH(x)) * x.n('aq:BH4-') * x.arr(60), observasjon: 'Det bobler av hydrogen, kraftigere jo surere løsningen er.', forklaring: 'Borhydridionet gir fra seg hydrid, som reagerer med H⁺ til hydrogen. Løsningen holder seg bare når den er basisk.', fare: 'Hydrogen er brannfarlig.',
  }),
  ...([['propanon', 'propan-2-ol', 1], ['butanon', 'butan-2-ol', 0.5], ['sykloheksanon', 'sykloheksanol', 8], ['syklopentanon', 'syklopentanol', 0.6], ['metanal', 'metanol', 60], ['etanal', 'etanol', 30], ['propanal', 'propan-1-ol', 25], ['butanal', 'butan-1-ol', 25], ['pentanal', 'pentan-1-ol', 25], ['heksanal', 'heksan-1-ol', 25], ['benzaldehyd', 'fenylmetanol', 6]] as const).map(([a, p, k]) => rx({
    id: `borhydrid-${a}`, navn: `Borhydrid reduserer ${a}`, type: ['redoks', 'organisk'], stoich: { 'aq:BH4-': -1, [`aq:${a}`]: -4, H2O: -4, 'aq:B(OH)4-': 1, [`aq:${p}`]: 4 }, krever: ['aq:BH4-', `aq:${a}`],
    rate: (x: RateCtx) => 0.02 * k * x.V * tot(x, 'aq:BH4-') * Math.min(x.c(`aq:${a}`), 2) * x.arr(45), observasjon: 'Blandingen blir varm.', forklaring: `Borhydrid gir hydrid til karbonylkarbonet, og ${a} blir redusert til ${p}. Estere og karboksylsyrer reagerer ikke.`,
  })),
  rx({
    id: 'hydrolyse-benzoylklorid', navn: 'Benzoylklorid og vann', type: ['organisk'], stoich: { 'org:benzoylklorid': -1, H2O: -1, 'aq:benzosyre': 1, 'aq:H+': 1, 'aq:Cl-': 1 },
    rate: (x) => (vaat(x) ? 3e-3 * met(x.c('org:benzoylklorid'), 1) * x.n('org:benzoylklorid') * (0.2 + x.stir) * (1 + 20 * met(cOH(x), 0.5)) * x.arr(60) : 0), observasjon: 'Dråpene forsvinner langsomt, og det kommer hvite krystaller av benzosyre.', forklaring: 'Vann bytter ut kloratomet i syrekloridet. Det dannes benzosyre og saltsyre. Etanoylklorid reagerer mye raskere.', fare: 'Dampen får øynene til å renne. Avtrekk.',
  }),
  rx({
    id: 'hydrolyse-maleinsyreanhydrid', navn: 'Maleinsyreanhydrid og vann', type: ['organisk'], stoich: { 's:maleinsyreanhydrid': -1, H2O: -1, 'aq:maleat-2': 1, 'aq:H+': 2 }, krever: ['s:maleinsyreanhydrid', 'H2O'],
    rate: (x) => (vaat(x) ? 2e-6 * x.area('maleinsyreanhydrid') * x.arr(45) : 0), observasjon: 'Krystallene løser seg, og løsningen blir sur.', forklaring: 'Vannet åpner ringen i anhydridet, og det dannes maleinsyre.',
  }),
  rx({
    id: 'hydrolyse-ftalsyreanhydrid', navn: 'Ftalsyreanhydrid og vann', type: ['organisk'], stoich: { 's:ftalsyreanhydrid': -1, H2O: -1, 'aq:ftalat-2': 1, 'aq:H+': 2 }, krever: ['s:ftalsyreanhydrid', 'H2O'],
    rate: (x) => (vaat(x) ? 1.2e-7 * x.area('ftalsyreanhydrid') * (1 + 30 * met(cOH(x), 0.1)) * x.arr(70) : 0), observasjon: 'I varmt vann løser krystallene seg langsomt, og løsningen blir sur.', forklaring: 'Vannet åpner ringen i anhydridet, og det dannes ftalsyre. Lut gjør det mye raskere.',
  }),
  rx({
    id: 'hydrolyse-tBuBr', navn: 'Hydrolyse av 2-brom-2-metylpropan', type: ['organisk'], stoich: { 'aq:2-brom-2-metylpropan': -1, H2O: -1, 'aq:2-metylpropan-2-ol': 1, 'aq:H+': 1, 'aq:Br-': 1 },
    rate: (x) => (tot(x, 'aq:Br-') > 5 ? 0 : 1 * Math.pow(klem(x.c('H2O') / 55), 3) * x.n('aq:2-brom-2-metylpropan') * x.arr(90)), observasjon: 'Løsningen blir surere.', forklaring: 'Reaksjonen er av første orden (Sₙ1): farten avhenger ikke av OH⁻. Bromalkanet reagerer omtrent førti ganger så fort som kloralkanet, fordi C–Br-bindingen er svakere.',
  }),
  ...([['etanamid', 'aq:CH3COO-', 4.7e-5, 77], ['metanamid', 'aq:HCOO-', 3e-3, 70], ['propanamid', 'aq:C2H5COO-', 4e-5, 77]] as [string, Ref, number, number][]).map(([a, p, k, Ea]) => rx({
    id: `amid-base-${a}`, navn: `Basisk hydrolyse av ${a}`, type: ['organisk'], stoich: { [`aq:${a}`]: -1, 'aq:OH-': -1, [p]: 1, 'aq:NH3': 1 }, krever: [`aq:${a}`],
    rate: (x: RateCtx) => (x.pH < 11 ? 0 : k * x.V * x.c(`aq:${a}`) * cOH(x) * x.arr(Ea)), iakttas: (x: RateCtx) => (x.T > C(45) ? undefined : null), observasjon: 'Det lukter ammoniakk av den varme blandingen. Fuktig, rødt lakmuspapir over åpningen blir blått.', forklaring: 'OH⁻ bryter bindingen mellom karbon og nitrogen i amidet. Det dannes et karboksylat og ammoniakk. Slik påviser man et amid.', effekter: { lukt: 'ammoniakk' },
  })),
];

// ------------------------------------------------------------------ Lucas-prøven med sekundære alkoholer
const lucas = ([['propan-2-ol', '2-klorpropan', 1], ['butan-2-ol', '2-klorbutan', 1.2], ['sykloheksanol', 'klorsykloheksan', 1.5]] as const).map(([a, p, k]) => rx({
  id: `lucas-${a}`, navn: `Lucas-prøven: ${a}`, type: ['organisk'], stoich: { [`aq:${a}`]: -1, 'aq:H+': -1, 'aq:Cl-': -1, [`org:${p}`]: 1, H2O: 1 }, krever: [`aq:${a}`, 'aq:Cl-'],
  // Med sinkklorid i konsentrert saltsyre blir det blakt etter 5–10 min ved romtemperatur, uten sinkklorid skjer det nesten ikke.
  rate: (x: RateCtx) => (x.pH > 0 || tot(x, 'aq:Cl-') < 8 ? 0 : 6e-4 * k * x.n(`aq:${a}`) * met(tot(x, 'aq:Zn+2'), 2) * x.arr(80)), iakttas: (x: RateCtx) => ((x.n(`org:${p}`) + x.n(`aq:${p}`)) / (x.V + x.Vorg) > 0.03 ? undefined : null),
  observasjon: 'Blandingen blir blakk etter noen minutter, og det skiller seg ut et fargeløst lag.', forklaring: 'Sekundære alkoholer reagerer langsommere enn tertiære, fordi karbokationet er mindre stabilt. Primære reagerer ikke merkbart uten varme.', fare: 'Konsentrert saltsyre etser og avgir HCl-damp.',
}));

export const ORGANISK_FLERE: KineticReaction[] = [...schiff, prolin, ...glyoksal, ...barfoed, ...sukkerfarger, ...farger, ...enzymer, ...vannreaksjoner, ...lucas];
