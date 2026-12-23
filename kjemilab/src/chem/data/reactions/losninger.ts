/** Redoksreaksjoner, klokker og andre langsomme reaksjoner i vannløsning. */
import type { KineticReaction, RateCtx, Ref } from '../../types.ts';
import { cH, cOH, finnes, forlopt, klem, met, motLikevekt, rx, spalt, terskel, tot, vaat } from './felles.ts';
import { hypojoditt, jodoformSubstrat } from './organisk.ts';

const br = (x: RateCtx) => !!x.mem['BR:aktiv'] || !!x.mem['BR:slutt'];
/** Andelen av H₂O₂/I⁻ som gir jod (surt) i stedet for katalytisk spalting. */
const surt = (x: RateCtx) => met(cH(x), 1e-5);

/** Dushman-reaksjonen IO₃⁻ + 5I⁻ + 6H⁺, mol/s. k ≈ 1,2·10⁹ L⁴/(mol⁴·s). */
const dushman = (x: RateCtx) => { if (br(x)) return 0; const h = cH(x), i = x.c('aq:I-') + 0.5 * x.c('aq:I3-'); return x.V * Math.min(5 * Math.min(tot(x, 'aq:IO3-'), i / 5), 1.2e9 * tot(x, 'aq:IO3-') * i * i * h * h); };
const sulfitt = (x: RateCtx) => tot(x, 'aq:SO3-2') > 1e-6;

/** Hva man ser av jodet, kommer an på om tiosulfat tar det underveis, og om det er stivelse der. */
const jodklokke = (x: RateCtx) => {
  const st = finnes(x, 'aq:stivelse');
  if (x.n('aq:S2O3-2') > 1e-6) return null; // fargeløs så lenge det er tiosulfat igjen
  return x.n('aq:S4O6-2') > 1e-6 ? `Tiosulfatet er brukt opp, og løsningen ${st ? 'slår om til blåsvart på et øyeblikk' : 'blir gul av jod'}.` : st ? 'Litt etter litt oksideres jodidet til jod, og stivelsen farges blåsvart.' : undefined;
};
const klokker: KineticReaction[] = [
  rx({
    id: 'tiosulfat-peroksid-base', navn: 'Tiosulfat og hydrogenperoksid', type: ['redoks'], stoich: { 'aq:S2O3-2': -1, 'aq:H2O2': -4, 'aq:SO4-2': 2, 'aq:H+': 2, H2O: 3 }, krever: ['aq:S2O3-2'],
    // I sur løsning blir tiosulfat til tetrationat og bruker opp syre. Over pH 8 går det helt til sulfat og gir syre, så blandingen blir aldri sterkt basisk av seg selv.
    // k = 0,025 L/(mol·s) ved 25 °C (Lu mfl., Inorg. Chem. 2010). Omslaget ved pH 8 og Ea er anslag.
    rate: (x) => (x.pH < 6.5 ? 0 : 0.025 * x.V * x.c('aq:S2O3-2') * tot(x, 'aq:H2O2') * terskel(x.pH, 8, 0.3) * x.arr(50)),
    observasjon: 'Blandingen blir varm, men skifter ikke farge.', forklaring: 'Hydrogenperoksid oksiderer tiosulfat til sulfat. Tiosulfat brukes til å fjerne jod og peroksid før avfallet helles ut.',
  }),
  rx({
    id: 'tiosulfat-syre', navn: 'Tiosulfat og syre', type: ['redoks', 'felling'], stoich: { 'aq:S2O3-2': -1, 'aq:H+': -2, 's:S': 1, 'aq:SO2': 1, H2O: 1 }, krever: ['aq:S2O3-2'],
    // Tilnærmet 1. orden i tiosulfat og lav orden i H⁺; Ea ca. 55 kJ/mol gir dobling per 10 grader.
    rate: (x) => { const h = cH(x); return x.pH > 4.5 ? 0 : 1.3e-3 * x.n('aq:S2O3-2') * Math.pow(h / 0.2, 0.25) * met(h, 0.005) * x.arr(55); },
    observasjon: 'Løsningen blir blakk og gradvis melkegul av svovel. Det lukter svakt stikkende.', iakttas: (x) => (x.n('s:S') > 1e-4 * x.V ? undefined : null),
    forklaring: 'Tiosulfat disproporsjonerer i syre: det ene svovelatomet blir til fast svovel, det andre til SO₂. Tiden til krysset forsvinner er et mål på reaksjonsfarten. Dobler man konsentrasjonen av tiosulfat, halveres tiden omtrent, og 10 °C varmere halverer den også.',
    effekter: { form: 'bunnfall', lukt: 'stikkende, som en avbrent fyrstikk' }, fare: 'SO₂ irriterer luftveiene. Særlig astmatikere må passe seg.',
  }),
  rx({
    id: 'persulfat-jodid', navn: 'Peroksodisulfat og jodid (jodklokke)', type: ['redoks'], stoich: { 'aq:S2O8-2': -1, 'aq:I-': -2, 'aq:SO4-2': 2, 'aq:I2': 1 },
    rate: (x) => 6e-3 * x.V * tot(x, 'aq:S2O8-2') * tot(x, 'aq:I-') * x.arr(52) * (1 + 2e3 * (tot(x, 'aq:Cu+2') + tot(x, 'aq:Fe+2') + tot(x, 'aq:Fe+3'))),
    observasjon: 'Litt etter litt oksideres jodidet til jod, og løsningen blir gul.', iakttas: jodklokke,
    forklaring: 'Peroksodisulfat oksiderer jodid langsomt til jod. Så lenge det finnes tiosulfat, blir jodet straks redusert igjen. Når tiosulfatet er brukt opp, slår fargen om. Reaksjonen er av første orden i begge reaktantene, og Fe²⁺ eller Cu²⁺ katalyserer den.',
  }),
  rx({
    id: 'H2O2-jodid', navn: 'Hydrogenperoksid og jodid i syre (jodklokke)', type: ['redoks'], stoich: { 'aq:H2O2': -1, 'aq:I-': -2, 'aq:H+': -2, 'aq:I2': 1, H2O: 2 }, krever: ['aq:H2O2', 'aq:I-'],
    // Liebhafsky & Mohammad 1933: k = 0,0115 + 0,175[H⁺] L/(mol·s) ved 25 °C.
    rate: (x) => (br(x) ? 0 : (0.0115 + 0.175 * Math.min(cH(x), 2)) * x.V * x.c('aq:H2O2') * tot(x, 'aq:I-') * x.arr(56) * surt(x)),
    observasjon: 'Litt etter litt oksideres jodidet til jod, og løsningen blir gul.', iakttas: jodklokke,
    forklaring: 'Hydrogenperoksid oksiderer jodid til jod i et langsomt trinn. Tiosulfat fanger jodet til det er brukt opp. Tiden før fargeskiftet viser hvor fort det langsomme trinnet går.',
  }),
  rx({
    id: 'jodat-jodid', navn: 'Jodat og jodid i syre', type: ['redoks'], stoich: { 'aq:IO3-': -1, 'aq:I-': -5, 'aq:H+': -6, 'aq:I2': 3, H2O: 3 }, krever: ['aq:IO3-', 'aq:I-'],
    rate: (x) => (sulfitt(x) ? 0 : dushman(x)),
    iakttas: (x) => (x.n('aq:stivelse') > 1e-6 ? 'Løsningen blir straks blåsvart av jod og stivelse.' : 'Løsningen blir straks brun av jod.'),
    observasjon: 'Løsningen blir straks brun av jod.',
    forklaring: 'Jodat og jodid synproporsjonerer: jod med oksidasjonstall +5 og −1 møtes i 0. Seks H⁺ går med, så reaksjonen trenger syre. Den brukes til å lage nøyaktige jodløsninger til titrering.',
  }),
  rx({
    id: 'landolt', navn: 'Jodat og sulfitt (Landolt-klokka)', type: ['redoks'], stoich: { 'aq:IO3-': -1, 'aq:SO3-2': -3, 'aq:I-': 1, 'aq:SO4-2': 3 },
    // Jodet fra jodat og jodid tas av sulfitten i samme øyeblikk: IO₃⁻ + 5I⁻ → 3I₂ og 3I₂ + 3SO₃²⁻ → 6I⁻ gir til sammen den samme ligningen. Jodid framskynder derfor reaksjonen.
    rate: (x) => x.V * 0.9 * tot(x, 'aq:IO3-') * tot(x, 'aq:SO3-2') * x.arr(35) * met(cH(x), 1e-6) + (sulfitt(x) ? dushman(x) : 0),
    observasjon: 'Løsningen er fargeløs så lenge det er sulfitt igjen. Så blir den brun av jod på et øyeblikk.', iakttas: (x) => (finnes(x, 'aq:stivelse') ? 'Løsningen er fargeløs så lenge det er sulfitt igjen. Så slår den om til blåsvart på et øyeblikk.' : undefined),
    forklaring: 'Jodat reduseres langsomt til jodid av sulfitt. Jod som dannes, tas straks av sulfitten. Først når all sulfitt er brukt opp, blir jodet værende og farger stivelsen.',
  }),
];

/** Br₂ + H₂O ⇌ BrO⁻ + Br⁻ + 2H⁺: 3,5·10⁻⁹ (Beckwith, Wang og Margerum 1996) ganger Ka = 10⁻⁸·⁶⁵ for HBrO. */
const K_BROM = 7.8e-18;
const bromVann = (x: RateCtx) => motLikevekt(x, { 'aq:Br2': -1, 'aq:BrO-': 1, 'aq:Br-': 1, 'aq:H+': 2 }, K_BROM, 0.6);

const oksidanter: KineticReaction[] = [
  rx({
    id: 'permanganat-oksalat', navn: 'Permanganat og oksalsyre', type: ['redoks', 'gassutvikling'], stoich: { 'aq:MnO4-': -2, 'aq:C2O4-2': -5, 'aq:H+': -16, 'aq:Mn+2': 2, 'aq:CO2': 10, H2O: 8 }, krever: ['aq:MnO4-', 'aq:C2O4-2'],
    rate: (x) => (x.pH > 4 ? 0 : 0.5 * x.n('aq:MnO4-') * Math.min(8, (0.035 + 330 * tot(x, 'aq:Mn+2')) * tot(x, 'aq:C2O4-2') * x.arr(70)) * met(cH(x), 0.02)),
    observasjon: 'Den fiolette fargen holder seg en stund. Så blekner den raskere og raskere.', iakttas: (x) => (x.T > 323 ? 'Den fiolette fargen forsvinner nesten med en gang, og det bobler litt.' : undefined),
    forklaring: 'Reaksjonen er treg i starten, men Mn²⁺ som dannes er katalysator for den. Det kalles autokatalyse. Oksalsyre er en urtitersubstans, så reaksjonen brukes til å bestemme konsentrasjonen av permanganatløsninger nøyaktig.',
  }),
  rx({
    id: 'permanganat-HCl', navn: 'Permanganat og konsentrert saltsyre', type: ['redoks', 'gassutvikling'], stoich: { 'aq:MnO4-': -2, 'aq:Cl-': -10, 'aq:H+': -16, 'aq:Mn+2': 2, 'g:Cl2': 5, H2O: 8 }, krever: ['aq:MnO4-', 'aq:Cl-'],
    rate: (x) => { if (x.pH > 0.7) return 0; const c = Math.min(tot(x, 'aq:Cl-'), 14); return 0.5 * x.n('aq:MnO4-') * 0.3 * Math.pow(c / 8, 4) * x.arr(50); },
    observasjon: 'Det bruser, og det utvikles en gulgrønn, stikkende gass.', forklaring: 'Permanganat oksiderer kloridioner til klor. I fortynnet løsning går det for tregt til å merkes, men i konsentrert saltsyre er det en vanlig måte å lage klor på.',
    effekter: { roeyk: { farge: '#c9d96a', styrke: 0.8 }, lukt: 'klor' }, fare: 'Klor er svært giftig. Avtrekk.',
  }),
  rx({
    id: 'MnO2-HCl', navn: 'Brunstein og konsentrert saltsyre', type: ['redoks', 'gassutvikling'], stoich: { 's:MnO2': -1, 'aq:H+': -4, 'aq:Cl-': -2, 'aq:Mn+2': 1, 'g:Cl2': 1, H2O: 2 }, krever: ['s:MnO2', 'aq:Cl-'],
    rate: (x) => { if (x.pH > 0.7) return 0; const c = Math.min(tot(x, 'aq:Cl-'), 14); return 7e-9 * x.area('MnO2') * Math.pow(c / 10, 5) * Math.min(x.arr(100), 300); },
    observasjon: 'Det stiger en gulgrønn gass opp fra den svarte blandingen.', forklaring: 'Slik oppdaget Scheele klor i 1774. Mangan(IV) oksiderer kloridioner til klor.', effekter: { roeyk: { farge: '#c9d96a', styrke: 0.6 }, lukt: 'klor' }, fare: 'Klor er svært giftig. Avtrekk.',
    iakttas: (x) => (x.T < 308 ? 'Blandingen blir mørkebrun, og det lukter klor. Gassen kommer langsomt så lenge blandingen er kald.' : undefined),
  }),
  rx({
    id: 'klorat-HCl', navn: 'Klorat og konsentrert saltsyre', type: ['redoks', 'gassutvikling'], stoich: { 'aq:ClO3-': -1, 'aq:Cl-': -5, 'aq:H+': -6, 'g:Cl2': 3, H2O: 3 }, krever: ['aq:ClO3-', 'aq:Cl-'],
    rate: (x) => { if (x.pH > 0.7) return 0; const c = Math.min(tot(x, 'aq:Cl-'), 14); return x.n('aq:ClO3-') * 0.02 * Math.pow(c / 8, 4) * x.arr(70); },
    observasjon: 'Løsningen blir gulgrønn og det utvikles klor.', forklaring: 'Klorat og klorid synproporsjonerer til klor i sterk syre.', effekter: { lukt: 'klor' }, fare: 'Klor er svært giftig. Avtrekk.',
  }),
  rx({
    id: 'klorin-syre', navn: 'Klorin og syre gir klorgass', type: ['redoks', 'gassutvikling'], stoich: { 'aq:ClO-': -1, 'aq:Cl-': -1, 'aq:H+': -2, 'aq:Cl2': 1, H2O: 1 }, krever: ['aq:ClO-', 'aq:Cl-'],
    // Cl₂ + H₂O ⇌ HClO + H⁺ + Cl⁻, K = 4,5·10⁻⁴; med pKa(HClO) = 7,53 blir K = 7,5·10¹⁰ for reaksjonen slik den står.
    rate: (x) => { if (x.mem.klorinmeldt) x.mem.klorinmeldt += forlopt(x, 'klorinmeldt'); return x.mem.klorvann ? 0 : klorTilbake(x); },
    observasjon: 'Blandingen blir gulgrønn og bruser, og det lukter sterkt av klor.', forklaring: 'Klorin inneholder både hypokloritt og klorid. I sur løsning synproporsjonerer de til giftig klorgass. Klorin må derfor aldri blandes med eddik, kalkfjerner eller andre sure rengjøringsmidler.',
    effekter: { lukt: 'klor', roeyk: { farge: '#c9d96a', styrke: 0.5 } }, fare: 'GIFTIG GASS. Bland aldri klorin med syre.', iakttas: (x) => { if (reduktor(x) || x.n('aq:Cl2') + x.n('g:Cl2') < 1e-7 || (x.c('aq:Cl2') < 5e-3 && x.n('s:Fe(OH)3') > 1e-5) || (x.mem.klorinmeldt ?? 0) > 2) return null; x.mem.klorinmeldt ||= 1e-6; return undefined; }, // meldes én gang
  }),
  // Samme likevekt når løsningen er klorvann: kloret som damper av, dannes på nytt. Det er ingen klorinulykke.
  rx({
    id: 'klorvann-tilbake', navn: 'Klorvann avgir klor', type: ['redoks'], stoich: { 'aq:ClO-': -1, 'aq:Cl-': -1, 'aq:H+': -2, 'aq:Cl2': 1, H2O: 1 }, krever: ['aq:ClO-', 'aq:Cl-'],
    rate: (x) => (x.mem.klorvann ? klorTilbake(x) : 0),
    iakttas: (x) => (reduktor(x) ? null : undefined), observasjon: 'Klorvannet lukter klor. Står det åpent, blir det langsomt svakere.', forklaring: 'Når klor damper av eller løsningen blir surere, forskyves likevekten Cl₂ + H₂O ⇌ HClO + H⁺ + Cl⁻ mot venstre.',
  }),
  rx({
    id: 'klor-vann', navn: 'Klor i vann', type: ['redoks'], stoich: { 'aq:Cl2': -1, H2O: -1, 'aq:ClO-': 1, 'aq:Cl-': 1, 'aq:H+': 2 }, krever: ['aq:Cl2'],
    rate: (x) => { const r = motLikevekt(x, { 'aq:Cl2': -1, 'aq:ClO-': 1, 'aq:Cl-': 1, 'aq:H+': 2 }, 1.33e-11, 0.6); if (r > 0 && x.pH < 5 && x.n('aq:Cl2') > x.n('aq:ClO-') + x.n('aq:HClO')) x.mem.klorvann = 1; return r; },
    observasjon: 'Vannet blir svakt gulgrønt av klor, og det lukter klor.', forklaring: 'Klor disproporsjonerer i vann til underklorsyrling og saltsyre. I basisk løsning går reaksjonen helt over, og vi får hypokloritt. Slik lages klorin.',
    iakttas: (x) => (!x.mem.klorinmeldt && !reduktor(x) && Math.max(x.c('aq:Cl2'), x.n('aq:ClO-') / Math.max(x.V, 1e-9)) > 1e-3 ? (x.pH > 8.5 ? 'Kloret løses i luten uten å farge den, og klorlukten blir svakere.' : undefined) : null),
  }),
  rx({
    id: 'klorin-ammoniakk', navn: 'Klorin og ammoniakk gir kloramin', type: ['redoks'], stoich: { 'aq:ClO-': -1, 'aq:NH3': -1, 'g:NH2Cl': 1, 'aq:OH-': 1 }, krever: ['aq:ClO-', 'aq:NH3'],
    rate: (x) => (x.pH < 6 ? 0 : 2 * Math.min(x.n('aq:ClO-'), x.n('aq:NH3'))),
    observasjon: 'Det utvikles en stikkende, irriterende gass.', forklaring: 'Hypokloritt bytter ut et hydrogenatom i ammoniakk med klor. Kloramin skader lungene, så klorin må aldri blandes med salmiakk.', effekter: { lukt: 'stikkende, som klor i en svømmehall' }, fare: 'GIFTIG GASS. Bland aldri klorin med salmiakk.',
  }),
  rx({
    id: 'jod-base', navn: 'Jod i lut', type: ['redoks'], stoich: { 'aq:I2': -3, 'aq:OH-': -6, 'aq:IO3-': 1, 'aq:I-': 5, H2O: 3 }, krever: ['aq:I2'],
    rate: (x) => (x.pH < 9 ? 0 : (x.n('aq:I2') / 3) * Math.min(4, 30 * cOH(x)) * x.arr(40) * hypojoditt(x) * (jodoformSubstrat(x) ? 0.002 : 1)),
    // Sies når tre firedeler av jodet er borte. I svak lut stanser reaksjonen før det, og løsningen er fortsatt brun.
    observasjon: 'Den brune fargen blekner.', iakttas: (x) => (jodoformSubstrat(x) || x.n('aq:I2') > x.n('aq:IO3-') ? null : finnes(x, 'aq:stivelse') ? 'Den blåsvarte fargen blekner.' : undefined),
    forklaring: 'Jod disproporsjonerer i base til jodid og jodat. Gjøres løsningen sur igjen, snur reaksjonen, og jodfargen kommer tilbake.',
  }),
  rx({
    id: 'brom-base', navn: 'Brom i lut', type: ['redoks'], stoich: { 'aq:Br2': -1, 'aq:OH-': -2, 'aq:BrO-': 1, 'aq:Br-': 1, H2O: 1 }, krever: ['aq:Br2'],
    // Fargen kan bare forsvinne hvis den var til å se: 0,8 mM brom gir en absorbans på rundt 1 gjennom 5 cm, et tydelig gult skjær.
    rate: (x) => (x.pH < 8.5 ? 0 : bromVann(x)), iakttas: (x) => (x.n('aq:Br2') > 8e-4 * x.V ? undefined : null),
    observasjon: 'Den oransje fargen forsvinner.', forklaring: 'Brom disproporsjonerer i basisk løsning til bromid og hypobromitt, BrO⁻. Surgjøres løsningen, kommer bromet tilbake.',
  }),
  rx({
    id: 'brom-vann', navn: 'Brom i vann', type: ['redoks'], stoich: { 'aq:Br2': -1, H2O: -1, 'aq:BrO-': 1, 'aq:Br-': 1, 'aq:H+': 2 }, krever: ['aq:Br2'],
    rate: (x) => (x.pH < 8.5 ? bromVann(x) : 0), iakttas: () => null,
    observasjon: 'Bromvannet blir svakt surt.', forklaring: 'En liten del av bromet reagerer med vann: Br₂ + H₂O ⇌ HBrO + H⁺ + Br⁻.',
  }),
  rx({
    id: 'brom-tilbake', navn: 'Hypobromitt og bromid gir brom i syre', type: ['redoks'], stoich: { 'aq:BrO-': -1, 'aq:Br-': -1, 'aq:H+': -2, 'aq:Br2': 1, H2O: 1 }, krever: ['aq:BrO-', 'aq:Br-'],
    rate: (x) => (x.pH > 9 ? 0 : motLikevekt(x, { 'aq:BrO-': -1, 'aq:Br-': -1, 'aq:H+': -2, 'aq:Br2': 1 }, 1 / K_BROM, 0.6)),
    // I bromvann er det alltid litt HBrO, opptil 1 mmol/L. Det er først når brommet har vært borte i lut at fargen kommer tilbake.
    iakttas: (x) => (x.n('aq:Br2') > 2e-4 * x.V && x.n('aq:BrO-') > Math.max(0.2 * x.n('aq:Br2'), 1.5e-3 * x.V) ? undefined : null),
    observasjon: 'Oransjefargen av brom kommer tilbake når løsningen gjøres sur.', forklaring: 'Hypobromitt og bromid synproporsjonerer i syre. Det er reaksjonen mellom brom og lut som går motsatt vei.',
  }),
  rx({
    id: 'hypobromitt', navn: 'Hypobromitt disproporsjonerer', type: ['redoks'], stoich: { 'aq:BrO-': -3, 'aq:BrO3-': 1, 'aq:Br-': 2 },
    rate: (x) => (x.pH < 8 ? 0 : 3e-5 * x.V * Math.pow(tot(x, 'aq:BrO-'), 2) * x.arr(95)), iakttas: () => null, // sakte i kald lut, raskt over 60 °C (anslag)
    observasjon: 'Ingen synlig endring.', forklaring: 'I varm lut går hypobromitt over til bromat og bromid.',
  }),
  rx({
    id: 'klorin-varm', navn: 'Hypokloritt disproporsjonerer', type: ['redoks'], stoich: { 'aq:ClO-': -3, 'aq:ClO3-': 1, 'aq:Cl-': 2 },
    rate: (x) => (x.T < 310 ? 0 : 3e-9 * x.V * Math.pow(tot(x, 'aq:ClO-'), 2) * 1e2 * x.arr(105)),
    observasjon: 'Ingen synlig endring, men klorinen mister blekekraften.', forklaring: 'I varm løsning går hypokloritt over til klorat og klorid. Klorin bør derfor stå kjølig.',
  }),
  rx({
    id: 'krom3-H2O2', navn: 'Krom(III) oksideres i base', type: ['redoks'], stoich: { 'aq:Cr(OH)4-': -2, 'aq:H2O2': -3, 'aq:OH-': -2, 'aq:CrO4-2': 2, H2O: 8 }, krever: ['aq:Cr+3', 'aq:H2O2'],
    rate: (x) => (x.pH < 11 ? 0 : 0.5 * x.n('aq:Cr+3') * Math.min(2, 0.012 * tot(x, 'aq:H2O2') * x.arr(60))), // HO₂⁻ er like reaktivt som H₂O₂; anslag: gult på under et minutt ved 70 °C
    observasjon: 'Den grønne løsningen blir gul.', forklaring: 'I basisk løsning er hydrogenperoksid sterkt nok til å oksidere krom(III) til gult kromat. I sur løsning går det motsatt vei.', fare: 'Kromater er kreftframkallende.',
  }),
  rx({
    id: 'brunring', navn: 'Brunringprøven for nitrat', type: ['redoks', 'kompleks'], stoich: { 'aq:Fe+2': -3, 'aq:NO3-': -1, 'aq:H+': -4, 'aq:Fe+3': 3, 'aq:NO': 1, H2O: 2 }, krever: ['aq:Fe+2', 'aq:NO3-'],
    rate: (x) => (x.pH > 0.5 ? 0 : 0.05 * Math.min(x.n('aq:Fe+2') / 3, x.n('aq:NO3-')) * terskel(tot(x, 'aq:SO4-2') + 0.3 * tot(x, 'aq:Cl-'), 5, 0.7)),
    observasjon: 'Der den tunge svovelsyra møter løsningen, dannes det en brun ring.', iakttas: (x) => (x.stir > 0.15 ? 'Løsningen blir brun.' : undefined), forklaring: 'Jern(II) reduserer nitrat til NO i sterk syre. NO binder seg til resten av jern(II)-ionene og gir et brunt kompleks.',
  }),
  rx({
    id: 'nitritt-syre', navn: 'Nitritt i syre', type: ['redoks', 'gassutvikling'], stoich: { 'aq:NO2-': -3, 'aq:H+': -2, 'aq:NO3-': 1, 'g:NO': 2, H2O: 1 }, krever: ['aq:NO2-'],
    rate: (x) => (x.pH > 3 ? 0 : (x.n('aq:NO2-') / 3) * Math.min(1, 0.03 * tot(x, 'aq:NO2-') / 0.1 * met(cH(x), 0.01)) * x.arr(100)),
    // Blåfargen ser man bare i konsentrert salpetersyrling, der det er nok N₂O₃ til at det svake båndet merkes.
    iakttas: (x) => (x.n('aq:anilin') + x.n('aq:benzendiazonium+') > x.n('aq:NO2-') && x.T < 288 ? null : x.c('aq:N2O3') > 4e-3 ? undefined : 'Det bobler, og gassen blir brun over væsken.'),
    observasjon: 'Løsningen blir blekblå, det bobler, og gassen blir brun over væsken.', forklaring: 'Nitritt og syre gir salpetersyrling, HNO₂, som er ustabil og disproporsjonerer til nitrat og nitrogenmonoksid.', fare: 'Nitrogenoksider er giftige. Avtrekk.',
  }),
  rx({
    id: 'ammonium-nitritt', navn: 'Ammonium og nitritt gir nitrogen', type: ['redoks', 'gassutvikling'], stoich: { 'aq:NH4+': -1, 'aq:NO2-': -1, 'g:N2': 1, H2O: 2 },
    rate: (x) => (x.T < 310 ? 0 : x.V * tot(x, 'aq:NH4+') * tot(x, 'aq:NO2-') * spalt(x, 80, 110, 0.02) * klem(9 - x.pH)),
    observasjon: 'Den varme løsningen bobler jevnt av en fargeløs gass uten lukt.', forklaring: 'Nitrogen med oksidasjonstall −3 og +3 synproporsjonerer til nitrogengass.', fare: 'Reaksjonen er eksoterm og kan løpe løpsk.',
  }),
  rx({
    id: 'svovel-sulfitt', navn: 'Svovel og sulfitt gir tiosulfat', type: ['redoks', 'syntese'], stoich: { 's:S': -1, 'aq:SO3-2': -1, 'aq:S2O3-2': 1 },
    rate: (x) => (x.pH < 6.5 || x.T < 320 ? 0 : Math.min(x.n('s:S'), x.n('aq:SO3-2')) * spalt(x, 98, 90, 0.002)),
    observasjon: 'Svovelpulveret forsvinner langsomt i den varme blandingen.', forklaring: 'Sulfittionet binder et svovelatom og blir til tiosulfat.',
  }),
  rx({
    id: 'svovel-lut', navn: 'Svovel i varm lut', type: ['redoks'], stoich: { 's:S': -12, 'aq:OH-': -6, 'aq:S5-2': 2, 'aq:S2O3-2': 1, H2O: 3 },
    rate: (x) => (vaat(x) && x.pH > 12 && x.T > 320 ? 5e-12 * x.area('S') * Math.min(cOH(x), 3) * x.arr(70) : 0),
    observasjon: 'Svovelpulveret minker langsomt, og løsningen blir gul og etter hvert oransje.', forklaring: 'Svovel disproporsjonerer i sterk base til sulfid (−2) og tiosulfat. Sulfidet tar opp mer svovel og blir til gule polysulfidioner, som S₅²⁻.', fare: 'Tilsettes syre, dannes giftig hydrogensulfid.',
    iakttas: (x) => (x.n('aq:S5-2') > 1e-4 * x.V ? undefined : null),
  }),
  // ΔG°f(S₅²⁻) = 66,1 kJ/mol (Kamyshny m.fl. 2004) gir log K = −9,5 for 4S(s) + HS⁻ ⇌ S₅²⁻ + H⁺
  rx({
    id: 'svovel-sulfid', navn: 'Svovel og sulfid gir polysulfid', type: ['redoks', 'syntese'], stoich: { 's:S': -4, 'aq:HS-': -1, 'aq:OH-': -1, 'aq:S5-2': 1, H2O: 1 }, krever: ['s:S', 'aq:S-2'],
    rate: (x) => (x.pH < 9 ? 0 : Math.min(2e-8 * x.area('S') * tot(x, 'aq:S-2') * x.arr(50) * (0.3 + x.stir), 0.2 * x.n('aq:S-2'))),
    observasjon: 'Svovelet løses langsomt, og løsningen blir gul.', forklaring: 'Sulfidionet binder svovelatomer i en kjede. Slike polysulfidioner er gule til oransje.',
    iakttas: (x) => (x.n('aq:S5-2') > 1e-4 * x.V ? undefined : null),
  }),
  rx({
    id: 'polysulfid-spaltes', navn: 'Polysulfid spaltes', type: ['redoks', 'felling'], stoich: { 'aq:S5-2': -1, 'aq:H+': -1, 'aq:HS-': 1, 's:S': 4 }, krever: ['aq:S5-2'],
    rate: (x) => motLikevekt(x, { 'aq:S5-2': -1, 'aq:H+': -1, 'aq:HS-': 1 }, 2.9e9, 0.5),
    observasjon: 'Gulfargen forsvinner, og løsningen blir melkehvit av svovel.', forklaring: 'Polysulfid tåler ikke syre. Kjeden faller fra hverandre til svovel og hydrogensulfid.', effekter: { form: 'bunnfall' }, fare: 'H₂S er svært giftig. Avtrekk.',
    iakttas: (x) => (x.n('s:S') > 2e-4 * x.V ? undefined : null),
  }),
];

/**
 * Hydroksidbunnfall av metaller som lett oksideres videre. Oksidasjonsmidlene når hydroksidet i fast form, så reaksjonen går også når det nesten ikke er metallioner løst.
 * [oksidasjonsmiddel, hydroksid, støkiometri, observasjon]
 */
const HYDROKSIDOKS: ['H2O2' | 'ClO-' | 'MnO4-', string, Record<Ref, number>, string][] = [
  ['H2O2', 'Fe(OH)2', { 's:Fe(OH)2': -2, 'aq:H2O2': -1, 's:Fe(OH)3': 2 }, 'Det grønne bunnfallet blir rustbrunt på et øyeblikk.'],
  ['ClO-', 'Fe(OH)2', { 's:Fe(OH)2': -2, 'aq:ClO-': -1, H2O: -1, 's:Fe(OH)3': 2, 'aq:Cl-': 1 }, 'Det grønne bunnfallet blir rustbrunt på et øyeblikk.'],
  ['MnO4-', 'Fe(OH)2', { 's:Fe(OH)2': -3, 'aq:MnO4-': -1, H2O: -2, 's:Fe(OH)3': 3, 's:MnO2': 1, 'aq:OH-': 1 }, 'Den fiolette fargen forsvinner, og bunnfallet blir brunt.'],
  ['H2O2', 'Co(OH)2', { 's:Co(OH)2': -2, 'aq:H2O2': -1, 's:CoOOH': 2, H2O: 2 }, 'Bunnfallet blir brunsvart på et øyeblikk, og det begynner å boble.'],
  ['ClO-', 'Co(OH)2', { 's:Co(OH)2': -2, 'aq:ClO-': -1, 's:CoOOH': 2, 'aq:Cl-': 1, H2O: 1 }, 'Bunnfallet blir brunsvart på et øyeblikk.'],
  ['ClO-', 'Ni(OH)2', { 's:Ni(OH)2': -2, 'aq:ClO-': -1, 's:NiOOH': 2, 'aq:Cl-': 1, H2O: 1 }, 'Det grønne bunnfallet blir svart.'],
  ['ClO-', 'Mn(OH)2', { 's:Mn(OH)2': -1, 'aq:ClO-': -1, 's:MnO2': 1, 'aq:Cl-': 1, H2O: 1 }, 'Det hvite bunnfallet blir brunsvart på et øyeblikk.'],
];
const OKSNAVN = { H2O2: 'hydrogenperoksid', 'ClO-': 'hypokloritt', 'MnO4-': 'permanganat' }, HYDNAVN: Record<string, [string, string]> = { Fe: ['Jern', 'jern(III)hydroksid'], Co: ['Kobolt', 'kobolt(III)oksidhydroksid'], Ni: ['Nikkel', 'nikkel(III)oksidhydroksid'], Mn: ['Mangan', 'mangan(IV)oksid'] };
const hydroksidOks: KineticReaction[] = HYDROKSIDOKS.map(([ox, s, stoich, observasjon]) => {
  const [navn, produkt] = HYDNAVN[s.slice(0, 2)];
  return rx({
    id: `${s}-${ox}`, navn: `${navn}(II)hydroksid og ${OKSNAVN[ox]}`, type: ['redoks'], stoich,
    rate: (x) => (x.pH < 6.5 ? 0 : (s === 'Ni(OH)2' ? 0.2 : 0.8) * x.n('s:' + s) * met(tot(x, 'aq:' + ox), 0.01)),
    // Er oksidasjonsmiddelet der fra før, rekker ingen å se det første bunnfallet.
    iakttas: (x) => (s === 'Ni(OH)2' || x.mem['_sett:' + s] ? undefined : `Blandingen blir straks ${{ Fe: 'tykk og rustbrun', Co: 'brunsvart', Mn: 'brunsvart' }[s.slice(0, 2)]} av ${produkt}.`),
    observasjon, forklaring: `${navn}(II)hydroksid avgir lett elektroner i basisk løsning. ${OKSNAVN[ox][0].toUpperCase()}${OKSNAVN[ox].slice(1)} oksiderer det til ${produkt}.`, effekter: { form: 'bunnfall' },
  });
});

const luft: KineticReaction[] = [
  rx({
    id: 'Co(OH)2-luft', navn: 'Kobolt(II)hydroksid oksideres av luft', type: ['redoks'], stoich: { 's:Co(OH)2': -4, 'aq:O2': -1, 's:CoOOH': 4, H2O: 2 },
    rate: (x) => 0.25 * 1.5e-4 * x.n('s:Co(OH)2') * (x.c('aq:O2') / 2.6e-4) * (0.3 + 0.7 * x.stir), // brunt etter en time eller to (anslag)
    iakttas: (x) => (x.n('s:CoOOH') > 0.1 * x.n('s:Co(OH)2') ? undefined : null),
    observasjon: 'Bunnfallet blir langsomt brunt, først øverst der det er i kontakt med luft.', forklaring: 'Oksygen fra lufta oksiderer kobolt(II) til kobolt(III) i basisk løsning.', effekter: { form: 'bunnfall' },
  }),
  // Stannitt er et sterkt reduksjonsmiddel i lut og brukes som påvisning av vismut.
  rx({
    id: 'stannitt-vismut', navn: 'Stannitt reduserer vismut', type: ['redoks'], stoich: { 's:Bi(OH)3': -2, 'aq:Sn(OH)3-': -3, 'aq:OH-': -3, 's:Bi': 2, 'aq:Sn(OH)6-2': 3 }, krever: ['s:Bi(OH)3', 'aq:Sn+2'],
    rate: (x) => (x.pH < 11 ? 0 : 0.4 * x.n('s:Bi(OH)3') * met(x.c('aq:Sn(OH)3-'), 0.01)),
    observasjon: 'Det hvite bunnfallet blir svart med en gang.', forklaring: 'I sterk lut finnes tinn(II) som stannitt, Sn(OH)₃⁻. Det avgir to elektroner til vismut(III), som blir til svart, finfordelt vismutmetall. Slik påvises vismut.', effekter: { form: 'bunnfall' },
  }),
  rx({
    id: 'Fe2-luft', navn: 'Jern(II) oksideres av luft', type: ['redoks'], stoich: { 'aq:Fe+2': -4, 'aq:O2': -1, 'aq:H+': -4, 'aq:Fe+3': 4, H2O: 2 }, krever: ['aq:Fe+2', 'aq:O2'],
    // Stumm & Lee: −d[Fe²⁺]/dt = k[Fe²⁺]·p(O₂)·[OH⁻]², k = 8·10¹³ L²/(mol²·bar·min).
    rate: (x) => { const o = cOH(x); return x.pH < 4 ? 0 : 0.25 * x.n('aq:Fe+2') * Math.min(3, 1e15 * x.c('aq:O2') * o * o); },
    iakttas: (x) => (x.n('s:Fe(OH)2') > x.n('aq:Fe+2') || x.n('s:Fe(OH)3') + x.n('s:FeOOH') + tot(x, 'aq:Fe+3') * x.V < (x.n('s:Fe') ? 1e-3 : 1e-4) * x.V ? null : undefined), // da er det bunnfallet man ser på, eller det er for lite til at noen ser det
    observasjon: 'Den blekgrønne løsningen blir gradvis gulbrun og grumsete.', forklaring: 'Oksygen fra lufta oksiderer Fe²⁺ til Fe³⁺, som felles som rustbrunt hydroksid. Det går mye raskere i basisk enn i sur løsning. Derfor holdes jern(II)løsninger svakt sure.',
  }),
  rx({
    id: 'Fe(OH)2-luft', navn: 'Jern(II)hydroksid oksideres av luft', type: ['redoks'], stoich: { 's:Fe(OH)2': -4, 'aq:O2': -1, H2O: -2, 's:Fe(OH)3': 4 },
    rate: (x) => 0.25 * 0.02 * x.n('s:Fe(OH)2') * (x.c('aq:O2') / 2.6e-4) * (0.3 + 0.7 * x.stir),
    observasjon: 'Det grønnhvite bunnfallet blir mørkegrønt og så rustbrunt, først øverst der det er i kontakt med luft.', forklaring: 'Jern(II)hydroksid tar lett opp oksygen og blir til jern(III)hydroksid. Bunnfallet er nesten hvitt bare hvis luft holdes helt ute.', effekter: { form: 'bunnfall' },
  }),
  rx({
    id: 'Mn(OH)2-luft', navn: 'Mangan(II)hydroksid oksideres av luft', type: ['redoks'], stoich: { 's:Mn(OH)2': -2, 'aq:O2': -1, 's:MnO2': 2, H2O: 2 },
    rate: (x) => 0.5 * 0.03 * x.n('s:Mn(OH)2') * (x.c('aq:O2') / 2.6e-4) * (0.3 + 0.7 * x.stir),
    observasjon: 'Det hvite bunnfallet blir fort brunt.', forklaring: 'Mangan(II) oksideres til brun mangan(IV)oksid i basisk løsning. Winklers metode for å måle oksygen i vann bygger på dette.', effekter: { form: 'bunnfall' },
  }),
  rx({
    id: 'Mn(OH)2-H2O2', navn: 'Mangan(II)hydroksid og hydrogenperoksid', type: ['redoks'], stoich: { 's:Mn(OH)2': -1, 'aq:H2O2': -1, 's:MnO2': 1, H2O: 2 },
    rate: (x) => (x.pH < 7.5 ? 0 : 0.8 * x.n('s:Mn(OH)2') * met(tot(x, 'aq:H2O2'), 0.02)),
    observasjon: 'Det hvite bunnfallet blir brunsvart på et øyeblikk, og det begynner å boble.', forklaring: 'Hydrogenperoksid oksiderer mangan(II) til mangan(IV)oksid i basisk løsning. Oksidet er katalysator for spalting av resten av hydrogenperoksidet.', effekter: { form: 'bunnfall' },
  }),
  rx({
    id: 'Co-ammin-luft', navn: 'Kobolt(II)ammin oksideres av luft', type: ['redoks', 'kompleks'], stoich: { 'aq:Co(NH3)6+2': -4, 'aq:O2': -1, H2O: -2, 'aq:Co(NH3)6+3': 4, 'aq:OH-': 4 }, krever: ['aq:Co+2', 'aq:O2'],
    rate: (x) => 0.25 * 0.02 * (x.c('aq:Co(NH3)6+2') + x.c('aq:Co(NH3)4+2')) * x.V * (x.c('aq:O2') / 2.6e-4),
    observasjon: 'Den gulbrune løsningen blir gradvis rødbrun.', forklaring: 'Ammoniakk stabiliserer kobolt(III) så sterkt at oksygen fra lufta klarer å oksidere kobolt(II).',
  }),
  rx({
    id: 'rust', navn: 'Jern ruster', type: ['redoks'], stoich: { 's:Fe': -4, 'aq:O2': -3, H2O: -6, 's:Fe(OH)3': 4 }, krever: ['s:Fe', 'aq:O2'],
    rate: (x) => {
      const offer = x.c('s:Zn') || x.c('s:Mg') ? 0.02 : 1, kobber = x.c('s:Cu') || x.c('s:C') ? 4 : 1;
      const salt = 1 + 3 * met(tot(x, 'aq:Cl-'), 0.1), sur = 1 + 4 * met(cH(x), 1e-3), base = 1 / (1 + Math.exp((x.pH - 10) / 0.4));
      if (x.pH < 4) return 0; // i surere løsning går jernet i løsning som Fe²⁺
      if (tot(x, 'aq:Fe(CN)6-3') > 1e-6) return 0; // Fe²⁺ fanges før det blir rust, se ferroksyl
      return 0.25 * 2.2e-7 * x.area('Fe') * x.c('aq:O2') * salt * sur * base * offer * kobber * x.arr(40);
    },
    observasjon: 'Etter en tid får jernet brune flekker, og det legger seg rust på bunnen.', forklaring: 'Jern oksideres der metallet er mest utsatt, og oksygen reduseres et annet sted på overflaten. Elektronene går gjennom metallet, ionene gjennom vannet. Derfor ruster jern fortere i saltvann. Sink eller magnesium i kontakt med jernet oksideres i stedet og beskytter det.',
    effekter: { paa: 'Fe', form: 'belegg' }, iakttas: (x) => (x.n('s:Fe(OH)3') > Math.max(1e-6, 5e-8 * x.area('Fe')) && tot(x, 'aq:Cu+2') < 1e-3 ? undefined : null), // under et kobberbelegg ser ingen rusten
  }),
  // Sinken er anode for alt metallet den har kontakt med. Oksygenet kommer sakte fram til flaten, så farten er omtrent som for jern (anslag: halvparten på sinken selv).
  rx({
    id: 'sinkkorrosjon', navn: 'Sink korroderer', type: ['redoks'], stoich: { 's:Zn': -2, 'aq:O2': -1, H2O: -2, 's:Zn(OH)2': 2 }, krever: ['s:Zn', 'aq:O2'],
    rate: (x) => {
      if (x.pH < 4) return 0; // da er det syra som tar sinken
      const A = 0.5 * x.area('Zn') + x.area('Fe') + x.area('Cu'), salt = 1 + 3 * met(tot(x, 'aq:Cl-'), 0.1), base = 1 / (1 + Math.exp((x.pH - 10) / 0.4));
      return 0.5 * 2.2e-7 * A * x.c('aq:O2') * salt * base * x.arr(40);
    },
    observasjon: 'Sinken blir matt og får hvitt belegg.', forklaring: 'Sink oksideres av oksygenet i vannet, og sinkionene danner hvitt sinkhydroksid. Har sinken kontakt med jern eller kobber, tar oksygenet opp elektroner der også. Da korroderer sinken fortere, og det andre metallet er beskyttet.',
    effekter: { paa: 'Zn', form: 'belegg' }, iakttas: (x) => (x.n('s:Zn(OH)2') > Math.max(1e-7, 5e-8 * x.area('Zn')) ? undefined : null),
  }),
  // Ferroksylprøven: rustingens første trinn, der jern(II) fanges av heksacyanoferrat(III) og hydroksidet blir igjen i løsningen.
  rx({
    id: 'ferroksyl', navn: 'Jern korroderer i ferroksylløsning', type: ['redoks'], stoich: { 's:Fe': -2, 'aq:O2': -1, H2O: -2, 'aq:Fe+2': 2, 'aq:OH-': 4 }, krever: ['s:Fe', 'aq:O2', 'aq:Fe(CN)6-3'],
    rate: (x) => {
      if (x.pH < 4 || tot(x, 'aq:Fe(CN)6-3') <= 1e-6) return 0;
      const offer = x.c('s:Zn') || x.c('s:Mg') ? 0.02 : 1, kobber = x.c('s:Cu') || x.c('s:C') ? 4 : 1, base = 1 / (1 + Math.exp((x.pH - 10) / 0.4));
      return 0.5 * 2.2e-7 * x.area('Fe') * x.c('aq:O2') * (1 + 3 * met(tot(x, 'aq:Cl-'), 0.1)) * base * offer * kobber * x.arr(40);
    },
    observasjon: 'Det blir blått der jernet går i løsning, ofte ved skarpe kanter, spisser og bøyer.',
    forklaring: 'Jern oksideres til Fe²⁺, som gir et blått bunnfall med heksacyanoferrat(III). Et annet sted på overflaten tar oksygen opp elektronene og danner OH⁻. Sink eller magnesium i kontakt med jernet oksideres i stedet og beskytter det.',
    iakttas: (x) => (x.n('s:Fe3[Fe(CN)6]2') > 3e-9 ? undefined : null),
  }),
  ...(['AgCl', 'AgBr', 'AgI'] as const).map((s, i) => rx({
    id: `lys-${s}`, navn: `${['Sølvklorid', 'Sølvbromid', 'Sølvjodid'][i]} mørkner i lys`, type: ['redoks', 'spalting'], stoich: { ['s:' + s]: -2, 's:Ag': 2, [['aq:Cl2', 'aq:Br2', 'aq:I2'][i]]: 1 },
    // Bare overflatelaget svartner: farten avtar kraftig når noen prosent er omdannet.
    rate: (x) => { const n = x.n('s:' + s), a = x.n('s:Ag'); return x.V < 1e-6 ? 0 : 0.5 * [6e-5, 2e-4, 1e-5][i] * x.lys * n / (1 + 60 * a / Math.max(n, 1e-12)); },
    // Meldes når fargen er til å se: rundt en promille av saltet er blitt til sølv.
    iakttas: (x) => (x.n('s:Ag') > 1e-3 * x.n('s:' + s) ? undefined : null),
    observasjon: `Det ${['hvite', 'blekgule', 'gule'][i]} bunnfallet blir ${['gråfiolett', 'grått', 'gråbrunt'][i]} når det står i lys.`, forklaring: 'Lys får et elektron til å gå fra halogenidionet til sølvionet, og det dannes små korn av sølv. Slik virker svart-hvitt-film.', effekter: { form: 'bunnfall' },
  })),
];

const kamelon: KineticReaction[] = [
  rx({
    id: 'kamelon-1', navn: 'Kamelonreaksjonen: fiolett til grønt', type: ['redoks'], stoich: { 'aq:MnO4-': -2, 'aq:glukose': -1, 'aq:OH-': -3, 'aq:MnO4-2': 2, 'aq:glukonat-': 1, H2O: 2 }, krever: ['aq:MnO4-', 'aq:glukose'],
    rate: (x) => (x.pH < 11 ? 0 : 0.5 * x.n('aq:MnO4-') * Math.min(3, 7 * x.c('aq:glukose') * cOH(x) * x.arr(50))),
    observasjon: 'Den fiolette løsningen blir blå og så grønn.', forklaring: 'Glukose reduserer permanganat (Mn +7, fiolett) til manganat (Mn +6, grønn) i basisk løsning. Blåfargen er en blanding av fiolett og grønt.',
  }),
  rx({
    id: 'kamelon-2', navn: 'Kamelonreaksjonen: grønt til gulbrunt', type: ['redoks'], stoich: { 'aq:MnO4-2': -1, 'aq:glukose': -1, 's:MnO2': 1, 'aq:glukonat-': 1, 'aq:OH-': 1 },
    rate: (x) => x.n('aq:MnO4-2') * Math.min(1, 1.6 * x.c('aq:glukose') * Math.min(cOH(x), 0.3) * x.arr(50)),
    observasjon: 'Den grønne løsningen blir gul og til slutt gulbrun.', forklaring: 'Manganat reduseres videre til mangan(IV)oksid (Mn +4), som gir en gulbrun, finfordelt suspensjon.', effekter: { form: 'bunnfall' },
  }),
  rx({
    id: 'kamelon-sukker-1', navn: 'Kamelonreaksjonen med sukker: fiolett til grønt', type: ['redoks'], stoich: { 'aq:MnO4-': -48, 'aq:sakkarose': -1, 'aq:OH-': -72, 'aq:MnO4-2': 48, 'aq:CO3-2': 12, H2O: 47 }, krever: ['aq:MnO4-', 'aq:sakkarose'],
    rate: (x) => (x.pH < 11 ? 0 : (x.n('aq:MnO4-') / 48) * Math.min(3, 6 * x.c('aq:sakkarose') * cOH(x) * x.arr(50))),
    observasjon: 'Den fiolette løsningen blir blå og så grønn.', forklaring: 'Sukkeret reduserer permanganat (Mn +7) til grønt manganat (Mn +6) i basisk løsning. Ligningen viser fullstendig oksidasjon av sukkeret; i virkeligheten stopper mye av det underveis.',
  }),
  rx({
    id: 'kamelon-sukker-2', navn: 'Kamelonreaksjonen med sukker: grønt til gulbrunt', type: ['redoks'], stoich: { 'aq:MnO4-2': -24, 'aq:sakkarose': -1, H2O: -1, 's:MnO2': 24, 'aq:CO3-2': 12, 'aq:OH-': 24 }, krever: ['aq:MnO4-2', 'aq:sakkarose'],
    rate: (x) => (x.n('aq:MnO4-2') / 24) * Math.min(1, 0.5 * x.c('aq:sakkarose') * Math.min(cOH(x), 0.3) * x.arr(50)),
    observasjon: 'Den grønne løsningen blir gul og til slutt gulbrun.', forklaring: 'Manganat reduseres videre til gulbrunt mangan(IV)oksid (Mn +4).', effekter: { form: 'bunnfall' },
  }),
];

const salter: KineticReaction[] = [
  ...([['NH4Cl', 'ammoniumklorid', 'aq:Cl-'], ['NH4SCN', 'ammoniumtiocyanat', 'aq:SCN-'], ['NH4NO3', 'ammoniumnitrat', 'aq:NO3-']] as const).map(([s, n, a]) => rx({
    id: `Ba(OH)2-${s}`, navn: `Bariumhydroksid og ${n}`, type: ['syre-base'], stoich: { 's:Ba(OH)2_8H2O': -1, ['s:' + s]: -2, 'aq:Ba+2': 1, [a]: 2, 'aq:NH3': 2, H2O: 10 },
    rate: (x) => 0.009 * (0.004 + x.stir) * Math.min(x.n('s:Ba(OH)2_8H2O'), x.n('s:' + s) / 2),
    observasjon: 'De to tørre, hvite stoffene blir til en våt grøt når de røres sammen. Det lukter ammoniakk, og blandingen blir iskald. Et beger på en våt trekloss kan fryse fast.',
    forklaring: 'Reaksjonen er endoterm, men går av seg selv fordi entropien øker kraftig: tre faste formelenheter blir til mange frie ioner og molekyler.', effekter: { lukt: 'ammoniakk' }, fare: 'Bariumsalter er giftige.',
  })),
  rx({
    id: 'sulfid-syre-FeS', navn: 'Jernsulfid og syre', type: ['gassutvikling', 'syre-base'], stoich: { 's:FeS': -1, 'aq:H+': -2, 'aq:Fe+2': 1, 'g:H2S': 1 }, krever: ['s:FeS'],
    rate: (x) => (x.pH > 4 ? 0 : 2e-6 * x.area('FeS') * cH(x) * x.arr(40)),
    observasjon: 'Det bobler, og det lukter råtne egg.', forklaring: 'Sulfidionet er en sterk base og tar opp to protoner. Hydrogensulfid slipper ut som gass.', effekter: { lukt: 'råtne egg' }, fare: 'H₂S er svært giftig, og luktesansen lammes ved høye konsentrasjoner. Avtrekk.',
  }),
  rx({
    id: 'Na2O2-vann', navn: 'Natriumperoksid og vann', type: ['redoks', 'gassutvikling'], stoich: { 's:Na2O2': -2, H2O: -2, 'aq:Na+': 4, 'aq:OH-': 4, 'g:O2': 1 },
    rate: (x) => (vaat(x) && x.T > 280 && x.pH > 4 ? 0.5 * x.n('s:Na2O2') * Math.min(x.arr(40), 8) : 0),
    observasjon: 'Det freser kraftig, og løsningen blir varm. Holder du en glødende flis i gassen, tar den fyr.', forklaring: 'Peroksidionet, O₂²⁻, er en sterk base og danner hydrogenperoksid og hydroksid med vann. I den varme, basiske løsningen spaltes hydrogenperoksidet videre til vann og oksygen.', effekter: { lyd: 'fres' }, fare: 'Sterkt oksiderende og etsende. Kan antenne papir og tre.',
  }),
  ...([['Na2O', 'Na+', 'Natriumoksid'], ['K2O', 'K+', 'Kaliumoksid'], ['Li2O', 'Li+', 'Litiumoksid']] as const).map(([s, i, n]) => rx({
    id: `oksid-vann-${s}`, navn: `${n} og vann`, type: ['syre-base'], stoich: { ['s:' + s]: -1, H2O: -1, ['aq:' + i]: 2, 'aq:OH-': 2 },
    rate: (x) => (vaat(x) ? 0.4 * x.n('s:' + s) : 0), observasjon: 'Pulveret løses under kraftig varmeutvikling, og løsningen blir sterkt basisk.', forklaring: 'Oksidionet er en svært sterk base og tar et proton fra vann, slik at det dannes to hydroksidioner. Metalloksider er basiske.', effekter: { lyd: 'fres' }, fare: 'Etsende.',
  })),
];

/** Noe som straks bruker opp klor og hypokloritt. Da er det den reaksjonen man ser, ikke klorlikevekten. */
/**
 * Hydrogenperoksid oksiderer metallsulfid til sulfat uten å løse opp metallet: MS + 4H₂O₂ → MSO₄ + 4H₂O.
 * Svart bly(II)sulfid blir hvitt bly(II)sulfat i løpet av minutter med 3–10 % peroksid. Konservatorer bruker det til å
 * lysne blyhvitt som er svartnet av svovel i lufta (Canadian Conservation Institute, CCI Notes 17/5).
 */
const sulfidPeroksid: KineticReaction[] = ([
  ['PbS', 'bly(II)sulfid', { 's:PbSO4': 1 }, 'Det svarte bunnfallet blir hvitt.'],
  ['CuS', 'kobber(II)sulfid', { 'aq:Cu+2': 1, 'aq:SO4-2': 1 }, 'Det svarte bunnfallet løses langsomt opp, og løsningen blir blå.'],
  ['ZnS', 'sinksulfid', { 'aq:Zn+2': 1, 'aq:SO4-2': 1 }, 'Det hvite bunnfallet løses langsomt opp.'],
] as const).map(([sub, navn, ut, obs]) =>
  rx({
    id: `${sub}-H2O2`, navn: `${navn[0].toUpperCase()}${navn.slice(1)} og hydrogenperoksid`, type: ['redoks'],
    stoich: { ['s:' + sub]: -1, 'aq:H2O2': -4, ...ut, H2O: 4 }, krever: ['s:' + sub, 'aq:H2O2'],
    rate: (x) => 1.2e-7 * x.area(sub) * met(tot(x, 'aq:H2O2'), 0.3) * x.arr(45),
    observasjon: obs, forklaring: 'Sulfidionet oksideres helt til sulfat av peroksidet, mens metallionet beholder ladningen sin. Reaksjonen går på overflaten av kornene, så finfordelt sulfid omdannes mye raskere enn en klump.',
    effekter: { form: 'bunnfall' },
  }),
);

const reduktor = (x: RateCtx) => 4 * x.n('aq:S2O3-2') + x.n('aq:SO3-2') + x.n('aq:I-') / 2 + x.n('aq:Fe+2') / 2 > x.n('aq:Cl2') + x.n('aq:ClO-');
/** HClO + H⁺ + Cl⁻ → Cl₂ mot likevekt, mol/s. */
const klorTilbake = (x: RateCtx) => (x.pH > 8.5 ? 0 : motLikevekt(x, { 'aq:ClO-': -1, 'aq:Cl-': -1, 'aq:H+': -2, 'aq:Cl2': 1 }, 7.5e10, 0.6));

const kobberTiosulfat: KineticReaction[] = [
  rx({
    id: 'Cu-tiosulfat', navn: 'Kobber(II) og tiosulfat', type: ['redoks', 'kompleks'], stoich: { 'aq:Cu+2': -2, 'aq:S2O3-2': -6, 'aq:Cu(S2O3)2-3': 2, 'aq:S4O6-2': 1 },
    // Bare tiosulfat som ikke sitter på kobber(I), kan reagere. Farten er et anslag: avfarget på noen få sekunder.
    rate: (x) => { const c = x.c('aq:S2O3-2'); return x.V < 1e-6 ? 0 : Math.min(300 * x.V * tot(x, 'aq:Cu+2') * c * x.arr(40), (0.05 * c * x.V) / Math.max(x.dt, 1e-3)); },
    observasjon: 'Blåfargen blekner på noen få sekunder. Med nok tiosulfat blir løsningen helt fargeløs.',
    forklaring: 'Tiosulfat reduserer Cu²⁺ til Cu⁺ og blir selv til tetrationat. Kobber(I) bindes i et fargeløst tiosulfatkompleks, som er stabilt så lenge løsningen er kald.',
  }),
  rx({
    id: 'Cu-tiosulfat-varm', navn: 'Kobber(I)tiosulfat spaltes', type: ['redoks', 'felling'], stoich: { 'aq:CuS2O3-': -2, H2O: -1, 's:Cu2S': 1, 'aq:SO4-2': 1, 'aq:S2O3-2': 1, 'aq:H+': 2 }, krever: ['aq:Cu+', 'aq:S2O3-2'],
    rate: (x) => (x.T < 320 || x.pH > 11 ? 0 : 0.5 * x.V * (x.c('aq:CuS2O3-') + 0.3 * x.c('aq:Cu(S2O3)2-3') + 0.1 * x.c('aq:Cu(S2O3)3-5')) * spalt(x, 85, 100)),
    observasjon: 'Den varme løsningen blir brun, og det felles svart kobber(I)sulfid.', forklaring: 'I varmen spaltes tiosulfatet som er bundet til kobber(I). Det ene svovelatomet blir til sulfid, det andre til sulfat.', effekter: { form: 'bunnfall' },
  }),
];

export const LOSNINGER: KineticReaction[] = [...kobberTiosulfat, ...klokker, ...oksidanter, ...hydroksidOks, ...luft, ...kamelon, ...salter, ...sulfidPeroksid];
