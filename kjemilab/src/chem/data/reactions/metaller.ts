/** Metaller med syre, vann og base, og med de oksiderende syrene HNO₃ og kons. H₂SO₄. */
import type { KineticReaction, RateCtx } from '../../types.ts';
import { C, cH, cOH, finnes, forlopt, klem, met, rx, terskel, tot, vaat, varmer } from './felles.ts';

/** Hvor aggressiv syra er mot et metall: frie protoner, og et bidrag fra udissosiert svak syre som diffunderer inn og avgir H⁺. */
const SVAKE = ['CH3COOH', 'HCOOH', 'propansyre', 'butansyre', 'melkesyre', 'sitronsyre', 'vinsyre', 'eplesyre', 'HSO4-', 'H3PO4', 'H2C2O4'].map((s) => 'aq:' + s);
const svak = (x: RateCtx) => { let c = 0; for (const s of SVAKE) c += x.c(s); return c; };
const syre = (x: RateCtx) => cH(x) + 0.12 * svak(x) + 0.02 * x.c('aq:H2PO4-');
const roer = (x: RateCtx) => 0.6 + 0.4 * x.stir;

/** Oksidhinne på aluminium og krom. 1 = intakt, 0 = borte. Lagres i mem og brytes ned av klorid + syre eller av base. */
export function oksidhinne(x: RateCtx, m: 'Al' | 'Cr'): number {
  const k = 'oksid:' + m;
  if (!x.n('s:' + m)) { delete x.mem[k]; return 1; }
  const angrep = m === 'Al' ? 0.01 * cH(x) * met(x.c('aq:Cl-'), 0.3) + 0.03 * cOH(x) + 2e-4 * cH(x) : 0.01 * cH(x) * met(x.c('aq:Cl-'), 0.5);
  // I salpetersyre uten klorid holder hinnen seg og bygges opp igjen: aluminiumet er passivt.
  const passiv = x.pH < 1.5 && tot(x, 'aq:NO3-') > 0.5 && x.c('aq:Cl-') < 0.1;
  const v = klem((x.mem[k] ?? 1) + (passiv ? 0.1 : -angrep * x.arr(45)) * forlopt(x, k));
  return (x.mem[k] = v);
}

interface Syredata { m: string; navn: string; ion: string; z: number; k: number; Ea: number; obs: string; forkl: string }
// k i mol/(cm²·s·M) ved 25 °C, tilpasset vanlige elevforsøk (Mg-bånd 5 cm i 1 M HCl: ca. 1 min; Zn-granulat i 2 M: mange min;
// 0,3 g aluminiumsfolie i 3 M HCl: et par minutter når den først er i gang). Verdien for aluminium er et anslag som tar med at groper gir større flate.
const SYRE: Syredata[] = [
  { m: 'Mg', navn: 'Magnesium', ion: 'Mg+2', z: 2, k: 2e-5, Ea: 20, obs: 'Det bobler kraftig fra magnesiumet.', forkl: 'Magnesium står langt til venstre i spenningsrekka og gir lett fra seg to elektroner. H⁺-ionene tar dem imot og blir hydrogengass.' },
  { m: 'Al', navn: 'Aluminium', ion: 'Al+3', z: 3, k: 4e-7, Ea: 50, obs: 'Først skjer det lite. Når oksidhinnen er tæret bort, bobler det stadig kraftigere.', forkl: 'Aluminium er dekket av et tynt, tett lag Al₂O₃ som beskytter metallet. Syre og kloridioner løser laget, og da reagerer metallet raskt.' },
  { m: 'Mn', navn: 'Mangan', ion: 'Mn+2', z: 2, k: 8e-6, Ea: 35, obs: 'Det bobler jevnt og metallet løses opp.', forkl: 'Mangan er et uedelt metall og oksideres til Mn²⁺ av H⁺-ionene i syra.' },
  { m: 'Zn', navn: 'Sink', ion: 'Zn+2', z: 2, k: 2e-6, Ea: 38, obs: 'Det stiger en jevn strøm av bobler fra sinken.', forkl: 'Sink er mindre edelt enn hydrogen og oksideres til Zn²⁺. Ren sink reagerer tregt; litt kobber på overflaten setter fart på reaksjonen fordi hydrogenet lettere dannes der.' },
  { m: 'Cr', navn: 'Krom', ion: 'Cr+3', z: 3, k: 5e-7, Ea: 55, obs: 'Etter en stund begynner det å boble, og løsningen farges grønnlig.', forkl: 'Krom beskyttes av en oksidhinne. I saltsyre brytes hinnen ned, og metallet oksideres.' },
  { m: 'Fe', navn: 'Jern', ion: 'Fe+2', z: 2, k: 4e-7, Ea: 50, obs: 'Det kommer små bobler fra jernet, og løsningen blir svakt grønn av Fe²⁺.', forkl: 'Jern ligger til venstre for hydrogen i spenningsrekka, men ikke langt unna. Reaksjonen går derfor, men rolig. Oppvarming hjelper mye.' },
  { m: 'Cd', navn: 'Kadmium', ion: 'Cd+2', z: 2, k: 6e-8, Ea: 50, obs: 'Det kommer noen få bobler fra metallet.', forkl: 'Kadmium er litt mindre edelt enn hydrogen og reagerer langsomt med syre.' },
  { m: 'Co', navn: 'Kobolt', ion: 'Co+2', z: 2, k: 3e-8, Ea: 50, obs: 'Metallet løses svært langsomt, og løsningen blir rosa.', forkl: 'Kobolt er bare så vidt mindre edelt enn hydrogen. Drivkraften er liten og reaksjonen treg.' },
  { m: 'Ni', navn: 'Nikkel', ion: 'Ni+2', z: 2, k: 1.5e-8, Ea: 50, obs: 'Det skjer nesten ingenting. Etter lang tid blir løsningen grønnlig.', forkl: 'Nikkel er bare så vidt mindre edelt enn hydrogen, og reaksjonen er treg.' },
  { m: 'Sn', navn: 'Tinn', ion: 'Sn+2', z: 2, k: 3e-8, Ea: 60, obs: 'Det kommer enkelte bobler. I varm, konsentrert saltsyre går det raskere.', forkl: 'Tinn ligger rett til venstre for hydrogen i spenningsrekka, og drivkraften er liten.' },
  { m: 'Pb', navn: 'Bly', ion: 'Pb+2', z: 2, k: 6e-9, Ea: 55, obs: 'Det skjer omtrent ingenting.', forkl: 'Bly dekkes av tungtløselig PbCl₂ eller PbSO₄ som stenger syra ute, og hydrogenutvikling på bly er svært treg.' },
];

/** Metallet blir bare borte når det er syre nok til alt, og løsningen blir bare varm når det er lite væske til så mye metall. */
function rask(x: RateCtx, d: Syredata): string {
  const n = x.n('s:' + d.m), H = (cH(x) + svak(x) + x.c('aq:H2C2O4')) * x.V;
  const varm = varmer(x, Math.min(n, H / d.z), d.z === 2 ? 467 : 530), borte = n * d.z < 0.9 * H && n / Math.max(1e-12, d.k * x.area(d.m) * syre(x)) < 300;
  const mer = [varm && 'løsningen blir varm', borte && d.m === 'Mg' && 'metallet blir fort mindre'].filter(Boolean);
  return mer.length ? d.obs.replace(/\.$/, `, ${mer.length > 1 ? `${mer[0]}, ` : ''}og ${mer.at(-1)}.`) : d.obs;
}
/** Mens et edlere metall legger seg på overflaten, er det det man ser, ikke de få boblene ved siden av. */
const EDLE = ['Cu+2', 'Ag+', 'Hg+2', 'Pb+2', 'Sn+2'];
const metallSyre: KineticReaction[] = SYRE.map((d) => rx({
  id: `metall-syre-${d.m}`, navn: `${d.navn} og syre`, type: ['redoks', 'gassutvikling'],
  stoich: d.z === 2 ? { ['s:' + d.m]: -1, 'aq:H+': -2, ['aq:' + d.ion]: 1, 'g:H2': 1 } : { ['s:' + d.m]: -2, 'aq:H+': -6, ['aq:' + d.ion]: 2, 'g:H2': 3 },
  krever: ['s:' + d.m],
  rate: (x) => {
    if (x.pH > 6 || !vaat(x)) return 0;
    let k = d.k * x.area(d.m) * syre(x) * x.arr(d.Ea) * roer(x) / (d.z === 3 ? 2 : 1);
    if (d.m === 'Al' || d.m === 'Cr') k *= 1 - oksidhinne(x, d.m);
    // Nitrat tar elektronene i stedet for H⁺ i salpetersyre.
    const no3 = tot(x, 'aq:NO3-');
    if (no3 > 0.05 && x.pH < 1.5) k *= d.m === 'Mg' || d.m === 'Mn' ? 1 / (1 + no3) : 1 / (1 + 30 * no3);
    if (d.m === 'Fe' && no3 > 8) k = 0;
    // Lokalelement: hydrogen dannes lettere på kobber/sølv/platina enn på sink og jern.
    if (d.m === 'Zn' || d.m === 'Fe') k *= 1 + 4 * Math.max(x.c('s:Cu'), x.c('s:Ag'), x.c('s:Pt'));
    // Kobber på magnesium: også en svakt sur saltløsning gir synlige bobler.
    if (d.m === 'Mg' && x.c('s:Cu')) k += 3e-9 * x.area('Mg') * x.arr(d.Ea);
    // Aluminium med kobberbelegg i kloridløsning: oksidhinnen er brutt, og hydrogen dannes på kobberet.
    if (d.m === 'Al' && x.c('s:Cu') && x.c('aq:Cl-') > 0.05) k += 3e-9 * x.area('Al') * met(x.c('aq:Cl-'), 0.3) * x.arr(d.Ea);
    if (d.m === 'Pb') k /= 1 + 200 * x.c('aq:SO4-2') + 2 * x.c('aq:Cl-');
    return k;
  },
  observasjon: d.obs, forklaring: d.forkl, effekter: { lyd: 'fres' },
  // Under 0,1 µL/s ser man ingen bobler. Fortynnet syre gir bare noen få. Aluminium i sterk syre starter også slik, men tar seg opp.
  // I salpetersyre er det nitrogenoksider man ser, ikke det vesle hydrogenet ved siden av.
  iakttas: (x, r) => (r < 4e-9 || (r < 3e-10 * x.area(d.m) && EDLE.some((e) => tot(x, 'aq:' + e) > 1e-3)) || (x.pH < 1.5 && !['Mg', 'Mn'].includes(d.m) && tot(x, 'aq:NO3-') > 0.5) ? null : ['Mg', 'Zn', 'Mn', 'Al'].includes(d.m) && r < Math.max(3e-8, 0.01 * d.k * x.area(d.m)) && !(d.m === 'Al' && syre(x) > 0.05) ? `Det stiger noen få, små bobler fra metallet.` : d.m === 'Mg' || d.m === 'Al' ? rask(x, d) : undefined),
  fare: ['Mg', 'Al', 'Zn', 'Mn'].includes(d.m) ? 'Hydrogengass er svært brannfarlig. Hold åpen flamme unna.' : undefined,
}));

/** Alkali- og jordalkalimetaller i kaldt vann. k i mol/(cm²·s). */
interface Vanndata { m: string; navn: string; z: 1 | 2; ion: string; k: number; tenner?: boolean; obs: string; flamme?: string; fare: string }
const VANN: Vanndata[] = [
  { m: 'Li', navn: 'Litium', z: 1, ion: 'Li+', k: 5e-4, obs: 'Litiumbiten flyter og bruser jevnt mens den blir mindre og mindre.', fare: 'Etsende løsning og brannfarlig gass.' },
  { m: 'Na', navn: 'Natrium', z: 1, ion: 'Na+', k: 2e-3, obs: 'Natriumet smelter til en kule som suser rundt på vannflaten. Løsningen blir sterkt basisk.', fare: 'Bruk bare en bit på størrelse med et riskorn. Større biter kan antennes og eksplodere.' },
  { m: 'K', navn: 'Kalium', z: 1, ion: 'K+', k: 4e-3, tenner: true, flamme: '#b57bff', obs: 'Kaliumet farer rundt på vannet, og hydrogengassen tar fyr med fiolett flamme.', fare: 'Reaksjonen er voldsom. Bare lærerdemonstrasjon bak verneskjold.' },
  { m: 'Rb', navn: 'Rubidium', z: 1, ion: 'Rb+', k: 6e-3, tenner: true, flamme: '#c33a5a', obs: 'Metallet eksploderer nesten straks det treffer vannet.', fare: 'Eksplosjonsfare.' },
  { m: 'Cs', navn: 'Cesium', z: 1, ion: 'Cs+', k: 1e-2, tenner: true, flamme: '#7b6bff', obs: 'Metallet eksploderer i det øyeblikket det treffer vannet.', fare: 'Eksplosjonsfare.' },
  { m: 'Ca', navn: 'Kalsium', z: 2, ion: 'Ca+2', k: 1e-4, obs: 'Kalsiumbiten synker, det bobler jevnt, og vannet blir melkehvitt av kalsiumhydroksid.', fare: 'Etsende løsning og brannfarlig gass.' },
  { m: 'Sr', navn: 'Strontium', z: 2, ion: 'Sr+2', k: 1.6e-4, obs: 'Det bobler livlig og løsningen blir basisk.', fare: 'Etsende løsning og brannfarlig gass.' },
  { m: 'Ba', navn: 'Barium', z: 2, ion: 'Ba+2', k: 2e-4, obs: 'Det bobler livlig og løsningen blir basisk.', fare: 'Bariumioner er giftige.' },
];
const metallVann: KineticReaction[] = VANN.map((d) => rx({
  id: `metall-vann-${d.m}`, navn: `${d.navn} og vann`, type: ['redoks', 'gassutvikling'],
  stoich: d.z === 1 ? { ['s:' + d.m]: -2, H2O: -2, ['aq:' + d.ion]: 2, 'aq:OH-': 2, 'g:H2': 1 } : { ['s:' + d.m]: -1, H2O: -2, ['aq:' + d.ion]: 1, 'aq:OH-': 2, 'g:H2': 1 },
  krever: ['s:' + d.m, 'H2O'],
  rate: (x) => {
    if (x.V < 2e-5) return 0;
    const vann = klem((x.n('H2O') / x.V - 5) / 50); // i etanol o.l. er det lite vann og reaksjonen er treg
    const r = d.k * x.area(d.m) * x.arr(25) * (1 + 3 * cH(x)) * vann;
    // Varmen fra kalium (og store natriumbiter) er nok til å tenne hydrogenet. Laben kjenner størrelsen på hver bit og glasset den ligger i, og sier fra med tenn:<metall>.
    if (r > 0 && (d.tenner || (x.mem['tenn:' + d.m] ?? (d.m === 'Na' && x.n('s:Na') > 0.02 ? 1 : 0)))) x.mem['brann:H2'] = 1;
    return d.z === 1 ? r / 2 : r;
  },
  observasjon: d.obs,
  forklaring: `${d.navn} gir svært lett fra seg ${d.z === 1 ? 'ett elektron' : 'to elektroner'}. Vannmolekylene reduseres til hydrogengass, og hydroksidionene som blir igjen gjør løsningen basisk.`,
  effekter: { lyd: 'fres', ...(d.flamme ? { flamme: { farge: d.flamme, type: 'metall' as const }, gnister: true } : {}) },
  fare: d.fare,
}));

const legeringVann: KineticReaction = rx({
  id: 'metall-vann-NaK', navn: 'Natrium-kalium-legering og vann', type: ['redoks', 'gassutvikling'], stoich: { 's:NaK': -2, H2O: -6, 'aq:Na+': 2, 'aq:K+': 4, 'aq:OH-': 6, 'g:H2': 3 }, krever: ['s:NaK', 'H2O'],
  rate: (x) => { if (x.V < 2e-5) return 0; const r = 6e-3 * x.area('NaK') * x.arr(25) * klem((x.n('H2O') / x.V - 5) / 50); if (r > 0) x.mem['brann:H2'] = 1; return r / 6; },
  observasjon: 'Dråpen med flytende metall tar fyr i det samme den treffer vannet.', forklaring: 'Både natrium og kalium gir lett fra seg elektroner til vannet. Fordi legeringen alt er flytende, trenger den ikke å smelte først, og reaksjonen løper løpsk med en gang.',
  effekter: { lyd: 'fres', flamme: { farge: '#c48bff', type: 'metall' }, gnister: true }, fare: 'Eksplosjonsfare.',
});

// ------------------------------------------------------------------ alkalimetall og alkohol
/** [alkohol, RO, navn på alkoholen, reaktivitet i forhold til etanol] */
const ALKOHOL: [string, string, string, number][] = [
  ['metanol', 'CH₃O', 'metanol', 5], ['etanol', 'C₂H₅O', 'etanol', 1], ['propan-1-ol', 'C₃H₇O', 'propan-1-ol', 0.5], ['propan-2-ol', '(CH₃)₂CHO', 'propan-2-ol', 0.15],
  ['butan-1-ol', 'C₄H₉O', 'butan-1-ol', 0.3], ['2-metylpropan-2-ol', '(CH₃)₃CO', '2-metylpropan-2-ol', 0.01],
];
const alkoholat: KineticReaction[] = ([['Li', 'Litium', 0.3], ['Na', 'Natrium', 1], ['K', 'Kalium', 8]] as const).flatMap(([m, M, km]) => ALKOHOL.map(([a, ro, navn, ka]) => rx({
  id: `${m}-${a}`, navn: `${M} og ${navn}`, type: ['redoks', 'organisk', 'gassutvikling'],
  // RO⁻ føres som OH⁻ minus H₂O, altså som alkohol uten H⁺. Kommer det vann til, blir det dermed hydroksid, slik det skal.
  stoich: { ['s:' + m]: -2, H2O: -2, [`aq:${m}+`]: 2, 'aq:OH-': 2, 'g:H2': 1 }, krever: ['s:' + m, 'aq:' + a],
  ligning: `2${m}(s) + 2${ro}H(l) → 2${m}⁺ + 2${ro}⁻ + H₂(g)`, dH: { Li: -440, Na: -380, K: -400 }[m],
  rate: (x) => { const c = x.c('aq:' + a), vann = x.n('H2O') / Math.max(x.n('aq:' + a), 1e-12); return vann > 0.5 || x.n('aq:' + a) < x.n(`aq:${m}+`) ? 0 : 2e-5 * km * ka * x.area(m) * met(c, 8) * 1.5 * Math.min(x.arr(40), 20); },
  observasjon: m === 'K' ? 'Kaliumbiten synker og bobler kraftig. Den kan bli så varm at hydrogenet tar fyr.' : `${M}biten synker, og det stiger en jevn strøm av bobler fra den. Det går mye roligere enn i vann.`,
  forklaring: `Alkoholer har en OH-gruppe akkurat som vann, og ${M.toLowerCase()} reduserer hydrogenet i den. Det dannes et alkoholat, som er en sterk base. Alkoholer er svakere syrer enn vann, og reaksjonen er derfor roligere.`,
  fare: 'Brannfarlig gass og brannfarlig væske sammen. Hold flammer unna.',
})));
/** Alkohol blandet i et hydrokarbon regnes til den upolare fasen. Alkoholatet drar med seg alkohol nok til å være løst (seks per ion, anslag), og så går reaksjonen videre som over. */
const alkoholatOrg: KineticReaction[] = alkoholat.map((r) => {
  const [m, a] = r.id.split(/-(.*)/);
  return { ...r, id: r.id + '-org', stoich: { ...r.stoich, ['org:' + a]: -12, ['aq:' + a]: 12 }, krever: ['s:' + m, 'org:' + a], iakttas: () => null /* meldes av reaksjonen i alkoholfasen */, rate: (x) => (x.V > 1e-6 && x.n('aq:' + a) > 1e-4 ? 0 : 2e-5 * ({ Li: 0.3, Na: 1, K: 8 }[m] ?? 1) * (ALKOHOL.find((q) => q[0] === a)![3]) * x.area(m) * met(x.c('org:' + a), 8) * 1.5 * Math.min(x.arr(40), 20)) };
});

const alkaliEddik: KineticReaction[] = ([['Li', 'Litium', 0.3], ['Na', 'Natrium', 1], ['K', 'Kalium', 8]] as const).map(([m, M, km]) => rx({
  id: `${m}-iseddik`, navn: `${M} og ren eddiksyre`, type: ['redoks', 'gassutvikling'], stoich: { ['s:' + m]: -2, 'aq:CH3COOH': -2, [`aq:${m}+`]: 2, 'aq:CH3COO-': 2, 'g:H2': 1 },
  ligning: `2${m}(s) + 2CH₃COOH(l) → 2${m}⁺ + 2CH₃COO⁻ + H₂(g)`,
  rate: (x) => (x.c('aq:CH3COOH') < 10 || x.c('H2O') > 8 ? 0 : 3e-5 * km * x.area(m) * Math.min(x.arr(40), 20)),
  observasjon: 'Metallet bruser jevnt og blir borte, og væsken blir varm.', forklaring: `${M} reduserer hydrogenet i syregruppa til hydrogengass, og det dannes et acetat. Uten vann er nesten ingen syremolekyler protolysert, så reaksjonen er roligere enn en skulle tro.`, fare: 'Brannfarlig gass og etsende syre.',
}));

const kobberAmmoniakk: KineticReaction = rx({
  id: 'Cu-ammoniakk-luft', navn: 'Kobber, ammoniakk og luft', type: ['redoks', 'kompleks'], stoich: { 's:Cu': -2, 'aq:O2': -1, 'aq:NH3': -8, H2O: -2, 'aq:Cu(NH3)4+2': 2, 'aq:OH-': 4 },
  // Farten bestemmes av oksygenet som når fram til metallet.
  rate: (x) => (vaat(x) && x.pH > 8 && x.c('aq:NH3') > 0.05 ? 2e-6 * x.area('Cu') * x.c('aq:O2') * met(x.c('aq:NH3'), 1) * x.arr(25) * roer(x) : 0),
  observasjon: 'Etter noen minutter blir væsken blå, først nærmest overflaten der lufta slipper til.', forklaring: 'Oksygen i lufta oksiderer kobber, og ammoniakk binder kobberionene i det mørkeblå komplekset [Cu(NH₃)₄]²⁺. Uten luft skjer det ingenting.',
  iakttas: (x) => (x.n('aq:Cu(NH3)4+2') > 2e-4 * x.V ? undefined : null),
});

/** Magnesium i vann, mol/s. */
const mgVann = (x: RateCtx) => 1e-9 * x.area('Mg') * x.arr(70) * (x.pH > 10.5 ? 0.4 : 1);
/** Ioneproduktet er under Ksp = 5,6·10⁻¹² for Mg(OH)₂, så ionene går ut i løsningen i stedet for å danne belegg. */
const mgUmettet = (x: RateCtx) => x.c('aq:Mg+2') * cOH(x) ** 2 < 3e-12;

const varmtVann: KineticReaction[] = [
  rx({
    id: 'Mg-vann', navn: 'Magnesium og vann', type: ['redoks', 'gassutvikling'],
    stoich: { 's:Mg': -1, H2O: -2, 'aq:Mg+2': 1, 'aq:OH-': 2, 'g:H2': 1 }, krever: ['s:Mg', 'H2O'],
    rate: (x) => (vaat(x) && x.pH > 5 && mgUmettet(x) ? mgVann(x) : 0),
    observasjon: 'Det kommer bare ørsmå, spredte bobler fra magnesiumet.',
    forklaring: 'Magnesium reduserer vann til hydrogen og hydroksidioner. Et tynt belegg av tungtløselig Mg(OH)₂ bremser reaksjonen, så den går mye raskere i varmt vann.',
    iakttas: (x) => {
      const rosa = finnes(x, 'aq:fenolftalein-2');
      return cOH(x) < 3e-6 ? null : x.T < 333 ? (rosa ? 'Det kommer bare ørsmå, spredte bobler fra magnesiumet, men fenolftaleinet blir rosa rundt det.' : undefined) : `Det stiger en jevn strøm av fine bobler fra magnesiumet${rosa ? ', og fenolftaleinet blir rosa rundt det' : ''}.`;
    },
  }),
  rx({
    id: 'Mg-ammonium', navn: 'Magnesium og ammoniumioner', type: ['redoks', 'gassutvikling'],
    stoich: { 's:Mg': -1, 'aq:NH4+': -2, 'aq:Mg+2': 1, 'aq:NH3': 2, 'g:H2': 1 }, krever: ['s:Mg', 'aq:NH4+'],
    rate: (x) => (vaat(x) && x.pH > 3 && x.c('aq:NH4+') > 0.01 ? 4e-8 * x.area('Mg') * Math.min(x.c('aq:NH4+'), 3) * x.arr(35) * roer(x) : 0),
    observasjon: 'Det bobler jevnt fra magnesiumet, og etter hvert lukter det svakt av ammoniakk.',
    forklaring: 'Ammoniumionet er en svak syre og avgir protoner til magnesiumet. Det hindrer også at det legger seg et beskyttende belegg av Mg(OH)₂.', fare: 'Hydrogengass er svært brannfarlig. Hold åpen flamme unna.',
  }),
  rx({
    id: 'Mg-varmt-vann', navn: 'Magnesium og varmt vann', type: ['redoks', 'gassutvikling'],
    stoich: { 's:Mg': -1, H2O: -2, 's:Mg(OH)2': 1, 'g:H2': 1 }, krever: ['s:Mg', 'H2O'],
    rate: (x) => (vaat(x) && x.pH > 5 && !mgUmettet(x) ? mgVann(x) : 0),
    observasjon: 'Det stiger fine bobler fra magnesiumet.',
    forklaring: 'Magnesium reduserer vann til hydrogen, men et belegg av tungtløselig Mg(OH)₂ bremser. I varmt vann går reaksjonen fortere og belegget løsner lettere.',
    effekter: { form: 'belegg', paa: 'Mg' }, iakttas: () => null, // meldes av Mg-vann
  }),
  rx({
    id: 'Al-base', navn: 'Aluminium og lut', type: ['redoks', 'gassutvikling'],
    stoich: { 's:Al': -2, 'aq:OH-': -2, H2O: -6, 'aq:Al(OH)4-': 2, 'g:H2': 3 }, krever: ['s:Al'],
    // 0,3 mg/cm² i minuttet i 1 M NaOH ved romtemperatur, som målt i korrosjonsforsøk (0,2–0,5).
    rate: (x) => (x.pH > 8 ? 0.5 * 2.2e-7 * x.area('Al') * cOH(x) * x.arr(50) * roer(x) * (1 - oksidhinne(x, 'Al')) : 0),
    observasjon: 'Etter kort tid bobler det kraftig, løsningen blir varm, og aluminiumet løses opp.',
    forklaring: 'Aluminiumoksid er amfotert og løses av hydroksidioner. Det bare metallet reduserer deretter vann til hydrogen og går over i aluminationer. Det er slik avløpsåpnere med aluminiumspon virker.',
    effekter: { lyd: 'fres' }, fare: 'Varm lut spruter og er sterkt etsende. Hydrogengassen er brannfarlig.',
  }),
  rx({
    id: 'Zn-base', navn: 'Sink og lut', type: ['redoks', 'gassutvikling'],
    stoich: { 's:Zn': -1, 'aq:OH-': -2, H2O: -2, 'aq:Zn(OH)4-2': 1, 'g:H2': 1 }, krever: ['s:Zn'],
    rate: (x) => (x.pH > 13 ? 1.5e-9 * x.area('Zn') * cOH(x) * x.arr(55) * roer(x) * (1 + 10 * x.c('s:Cu')) : 0),
    observasjon: 'Det kommer små bobler fra sinken.',
    forklaring: 'Sink er amfotert: det løses også i sterk base, og danner tetrahydroksosinkat, Zn(OH)₄²⁻.',
  }),
  rx({
    id: 'CaH2-vann', navn: 'Kalsiumhydrid og vann', type: ['redoks', 'gassutvikling'],
    stoich: { 's:CaH2': -1, H2O: -2, 'aq:Ca+2': 1, 'aq:OH-': 2, 'g:H2': 2 }, krever: ['s:CaH2', 'H2O'],
    rate: (x) => (vaat(x) ? 5e-5 * x.area('CaH2') * x.arr(30) : 0),
    observasjon: 'Det bruser kraftig, og vannet blir hvitt.', forklaring: 'Hydridionet H⁻ tar et proton fra vann og danner hydrogengass.', effekter: { lyd: 'fres' },
  }),
  rx({
    id: 'karbid-vann', navn: 'Kalsiumkarbid og vann', type: ['gassutvikling'],
    stoich: { 's:CaC2': -1, H2O: -2, 'aq:Ca+2': 1, 'aq:OH-': 2, 'g:etyn': 1 }, krever: ['s:CaC2', 'H2O'],
    rate: (x) => (vaat(x) ? 3e-5 * x.area('CaC2') * x.arr(30) : 0),
    observasjon: 'Karbidklumpen bobler kraftig, det lukter løk, og vannet blir grumsete hvitt.',
    forklaring: 'Karbidionet C₂²⁻ tar opp to protoner fra vann og blir etyn (acetylen). Gassen brenner med lysende, sotende flamme og ble brukt i karbidlamper.',
    effekter: { lyd: 'fres', lukt: 'løk' }, fare: 'Etyn danner eksplosive blandinger med luft.',
  }),
];

// ------------------------------------------------------------------ salpetersyre
/** Andelen som reagerer etter «konsentrert»-mønsteret (NO₂) som funksjon av [NO₃⁻] i M. */
const kons = (c: number) => { const q = Math.pow(c / 8.5, 6); return q / (1 + q); };
interface Nitrat { m: string; navn: string; ion: string; z: number; k: number; obsK: string; obsF: string; fortynnet?: number }
const NITRAT: Nitrat[] = [
  { m: 'Cu', navn: 'Kobber', ion: 'Cu+2', z: 2, k: 3.5e-5, obsK: 'Kobberet reagerer voldsomt. Tykk, brun gass velter opp, og løsningen blir grønn og siden blå.', obsF: 'Det bobler rolig. Gassen er fargeløs nede i væsken, men blir brun når den møter luft. Løsningen blir blå.' },
  { m: 'Ag', navn: 'Sølv', ion: 'Ag+', z: 1, k: 1.5e-5, obsK: 'Sølvet løses opp mens det utvikles brun gass. Løsningen er fargeløs.', obsF: 'Sølvet løses langsomt, særlig ved oppvarming.' },
  { m: 'Pb', navn: 'Bly', ion: 'Pb+2', z: 2, k: 2e-6, obsK: 'Blyet angripes, men et hvitt lag av blynitrat bremser reaksjonen.', obsF: 'Blyet løses opp under svak gassutvikling.', fortynnet: 4 },
  { m: 'Zn', navn: 'Sink', ion: 'Zn+2', z: 2, k: 4e-5, obsK: 'Sinken løses voldsomt mens det utvikles brun gass.', obsF: 'Sinken løses raskt. Gassen er for det meste nitrogenoksider, ikke hydrogen.', fortynnet: 6 },
  { m: 'Hg', navn: 'Kvikksølv', ion: 'Hg+2', z: 2, k: 5e-6, obsK: 'Kvikksølvet løses mens det utvikles brun gass.', obsF: 'Kvikksølvet løses langsomt.' },
  { m: 'Ni', navn: 'Nikkel', ion: 'Ni+2', z: 2, k: 2e-6, obsK: 'Nikkelet løses langsomt og løsningen blir grønn.', obsF: 'Nikkelet løses og løsningen blir grønn.', fortynnet: 4 },
];
/** Messing løses som én legering i salpetersyre. Sinken går ikke ut alene, for nitrat angriper kobberet like fort. */
const messing: KineticReaction[] = [true, false].map((sterk) => rx({
  id: sterk ? 'messing-HNO3-kons' : 'messing-HNO3-fort', navn: `Messing og ${sterk ? 'konsentrert' : 'fortynnet'} salpetersyre`, type: ['redoks', 'gassutvikling'],
  stoich: sterk ? { 's:messing': -1, 'aq:H+': -32, 'aq:NO3-': -16, 'aq:Cu+2': 5, 'aq:Zn+2': 3, 'aq:NO2': 16, H2O: 16 } : { 's:messing': -3, 'aq:H+': -64, 'aq:NO3-': -16, 'aq:Cu+2': 15, 'aq:Zn+2': 9, 'g:NO': 16, H2O: 32 },
  krever: ['s:messing', 'aq:NO3-'], ligning: sterk ? 'Cu₅Zn₃(s) + 16NO₃⁻(aq) + 32H⁺(aq) → 5Cu²⁺(aq) + 3Zn²⁺(aq) + 16NO₂(aq) + 16H₂O(l)' : '3Cu₅Zn₃(s) + 16NO₃⁻(aq) + 64H⁺(aq) → 15Cu²⁺(aq) + 9Zn²⁺(aq) + 16NO(g) + 32H₂O(l)',
  rate: (x) => {
    const c = tot(x, 'aq:NO3-'), q = Math.min(c, cH(x) * 1.5);
    if (sterk) return x.pH > 0.5 || c < 3 ? 0 : (4e-5 / 8) * x.area('messing') * kons(c) * x.arr(40);
    return x.pH > 1 || q < 0.2 ? 0 : ((0.05 * 7e-5) / 24) * x.area('messing') * (q / 4) ** 2 * (1 - kons(c)) * x.arr(50);
  },
  observasjon: sterk ? 'Messingen reagerer voldsomt. Tykk, brun gass velter opp, og løsningen blir grønn og siden blå.' : 'Det bobler rolig. Gassen blir brun når den møter luft, og løsningen blir blå.', iakttas: (x) => ((kons(tot(x, 'aq:NO3-')) < 0.4) === sterk ? null : undefined),
  forklaring: 'Messing er kobber og sink. Nitrationet oksiderer begge metallene. Kobberionene gjør løsningen blå, og sinkionene er fargeløse.',
  effekter: sterk ? { roeyk: { farge: '#a5521c', styrke: 1 }, lyd: 'fres', lukt: 'skarp og stikkende av nitrogendioksid' } : { lyd: 'fres' }, fare: 'Nitrogenoksider er giftige. Utføres i avtrekk.',
}));
/** Bronse: kobberet løses, mens tinnet blir igjen som hvitt tinn(IV)oksid. */
const bronse: KineticReaction[] = [true, false].map((sterk) => rx({
  id: sterk ? 'bronse-HNO3-kons' : 'bronse-HNO3-fort', navn: `Bronse og ${sterk ? 'konsentrert' : 'fortynnet'} salpetersyre`, type: ['redoks', 'gassutvikling'],
  stoich: sterk ? { 's:bronse': -1, 'aq:H+': -72, 'aq:NO3-': -38, 'aq:Cu+2': 17, 's:SnO2': 1, 'aq:NO2': 38, H2O: 36 } : { 's:bronse': -3, 'aq:H+': -140, 'aq:NO3-': -38, 'aq:Cu+2': 51, 's:SnO2': 3, 'g:NO': 38, H2O: 70 },
  krever: ['s:bronse', 'aq:NO3-'], ligning: sterk ? 'Cu₁₇Sn(s) + 38NO₃⁻(aq) + 72H⁺(aq) → 17Cu²⁺(aq) + SnO₂(s) + 38NO₂(aq) + 36H₂O(l)' : '3Cu₁₇Sn(s) + 38NO₃⁻(aq) + 140H⁺(aq) → 51Cu²⁺(aq) + 3SnO₂(s) + 38NO(g) + 70H₂O(l)',
  rate: (x) => {
    const c = tot(x, 'aq:NO3-'), q = Math.min(c, cH(x) * 1.5);
    if (sterk) return x.pH > 0.5 || c < 3 ? 0 : (4e-5 / 18) * x.area('bronse') * kons(c) * x.arr(40);
    return x.pH > 1 || q < 0.2 ? 0 : ((0.05 * 7e-5) / 54) * x.area('bronse') * (q / 4) ** 2 * (1 - kons(c)) * x.arr(50);
  },
  observasjon: sterk ? 'Bronsen reagerer voldsomt. Tykk, brun gass velter opp, løsningen blir grønn og siden blå, og et hvitt pulver blir igjen.' : 'Det bobler rolig. Gassen blir brun når den møter luft, løsningen blir blå, og et hvitt pulver blir igjen.', iakttas: (x) => ((kons(tot(x, 'aq:NO3-')) < 0.4) === sterk ? null : undefined),
  forklaring: 'Bronse er kobber og tinn. Kobberet løses som blå ioner, mens tinnet blir til uløselig, hvitt tinn(IV)oksid.',
  effekter: sterk ? { roeyk: { farge: '#a5521c', styrke: 1 }, lyd: 'fres', lukt: 'skarp og stikkende av nitrogendioksid' } : { lyd: 'fres' }, fare: 'Nitrogenoksider er giftige. Utføres i avtrekk.',
}));
const salpetersyre: KineticReaction[] = NITRAT.flatMap((d) => {
  const a = d.z === 2 ? 1 : 2; // antall metallatomer per 2 e⁻
  return [
    rx({
      id: `${d.m}-HNO3-kons`, navn: `${d.navn} og konsentrert salpetersyre`, type: ['redoks', 'gassutvikling'],
      stoich: d.z === 2 ? { ['s:' + d.m]: -1, 'aq:H+': -4, 'aq:NO3-': -2, ['aq:' + d.ion]: 1, 'aq:NO2': 2, H2O: 2 } : { ['s:' + d.m]: -1, 'aq:H+': -2, 'aq:NO3-': -1, ['aq:' + d.ion]: 1, 'aq:NO2': 1, H2O: 1 },
      krever: ['s:' + d.m, 'aq:NO3-'],
      rate: (x) => { const c = tot(x, 'aq:NO3-'); return x.pH > 0.5 || c < 3 ? 0 : d.k * a * x.area(d.m) * kons(c) * x.arr(40); },
      observasjon: d.obsK, iakttas: (x) => (kons(tot(x, 'aq:NO3-')) < 0.4 ? null : undefined),
      forklaring: 'I konsentrert salpetersyre er det nitrationet, ikke H⁺, som er oksidasjonsmiddel. Nitrogen går fra oksidasjonstall +5 til +4, og vi får nitrogendioksid. Derfor løses også metaller som er edlere enn hydrogen.',
      effekter: { roeyk: { farge: '#a5521c', styrke: 1 }, lyd: 'fres', lukt: 'skarp og stikkende av nitrogendioksid' }, fare: 'Nitrogendioksid er svært giftig. Utføres i avtrekk.',
    }),
    rx({
      id: `${d.m}-HNO3-fort`, navn: `${d.navn} og fortynnet salpetersyre`, type: ['redoks', 'gassutvikling'],
      stoich: d.z === 2 ? { ['s:' + d.m]: -3, 'aq:H+': -8, 'aq:NO3-': -2, ['aq:' + d.ion]: 3, 'g:NO': 2, H2O: 4 } : { ['s:' + d.m]: -3, 'aq:H+': -4, 'aq:NO3-': -1, ['aq:' + d.ion]: 3, 'g:NO': 1, H2O: 2 },
      krever: ['s:' + d.m, 'aq:NO3-'],
      rate: (x) => {
        const c = Math.min(tot(x, 'aq:NO3-'), cH(x) * 1.5);
        return x.pH > 1 || c < 0.2 ? 0 : 0.05 * d.k * (d.fortynnet ?? 1) * a / 3 * x.area(d.m) * Math.pow(c / 4, 2) * (1 - kons(c)) * x.arr(50);
      },
      observasjon: d.obsF, iakttas: (x) => (kons(tot(x, 'aq:NO3-')) > 0.4 ? null : undefined),
      forklaring: 'I fortynnet salpetersyre reduseres nitrat til fargeløst nitrogenmonoksid, NO. Når gassen kommer ut i lufta, oksideres den straks til brun NO₂.',
      effekter: { lyd: 'fres' }, fare: 'Nitrogenoksider er giftige. Utføres i avtrekk.',
    }),
  ];
});
salpetersyre.push(
  // Tinn er for uedelt til å stoppe ved Sn²⁺ i sterk salpetersyre: det blir hvitt, vannholdig tinn(IV)oksid (metatinnsyre).
  rx({
    id: 'Sn-HNO3-kons', navn: 'Tinn og konsentrert salpetersyre', type: ['redoks', 'gassutvikling'], stoich: { 's:Sn': -1, 'aq:H+': -4, 'aq:NO3-': -4, 's:SnO2': 1, 'aq:NO2': 4, H2O: 2 }, krever: ['s:Sn', 'aq:NO3-'],
    rate: (x) => { const c = tot(x, 'aq:NO3-'); return x.pH > 0.5 || c < 3 ? 0 : 2.5e-5 * x.area('Sn') * kons(c) * x.arr(45); }, iakttas: (x) => (kons(tot(x, 'aq:NO3-')) < 0.4 ? null : undefined),
    observasjon: 'Tinnet reagerer voldsomt. Tykk, brun gass velter opp, og metallet blir til et hvitt pulver.', forklaring: 'Salpetersyre oksiderer tinn helt til tinn(IV)oksid, som ikke løser seg i syra. Nitrat reduseres til brunt nitrogendioksid.', effekter: { form: 'bunnfall', lyd: 'fres' }, fare: 'NO₂ er svært giftig. Avtrekk.',
  }),
  rx({
    id: 'Sn-HNO3-fort', navn: 'Tinn og fortynnet salpetersyre', type: ['redoks', 'gassutvikling'], stoich: { 's:Sn': -3, 'aq:H+': -4, 'aq:NO3-': -4, 's:SnO2': 3, 'g:NO': 4, H2O: 2 }, krever: ['s:Sn', 'aq:NO3-'],
    rate: (x) => { const c = Math.min(tot(x, 'aq:NO3-'), cH(x) * 1.5); return c < 0.5 ? 0 : 4e-7 * x.area('Sn') * met(c, 4) * c * (1 - kons(tot(x, 'aq:NO3-'))) * x.arr(50); }, iakttas: (x) => (kons(tot(x, 'aq:NO3-')) > 0.4 ? null : undefined),
    observasjon: 'Det bobler rolig fra tinnet, gassen blir brun når den møter luft, og væsken blir hvit og grumsete.', forklaring: 'Salpetersyre oksiderer tinn til hvitt tinn(IV)oksid, som ikke løser seg i syra. Nitrat reduseres til nitrogenmonoksid.', effekter: { form: 'bunnfall' }, fare: 'Nitrogenoksider er giftige. Avtrekk.',
  }),
  rx({
    id: 'Fe-HNO3-fort', navn: 'Jern og fortynnet salpetersyre', type: ['redoks', 'gassutvikling'],
    stoich: { 's:Fe': -1, 'aq:H+': -4, 'aq:NO3-': -1, 'aq:Fe+3': 1, 'g:NO': 1, H2O: 2 }, krever: ['s:Fe', 'aq:NO3-'],
    rate: (x) => { const c = tot(x, 'aq:NO3-'); return x.pH > 1 || c < 0.2 || c > 10 ? 0 : 4e-6 * x.area('Fe') * Math.pow(c / 4, 2) / (1 + Math.pow(c / 8, 8)) * x.arr(45); },
    observasjon: 'Jernet bruser, løsningen blir gulbrun av Fe³⁺, og det dannes brun gass over væsken.',
    forklaring: 'Nitrat oksiderer jern helt til Fe³⁺. I konsentrert salpetersyre stopper reaksjonen fordi jernet dekkes av et tett oksidlag. Det kalles passivering.', effekter: { lyd: 'fres' },
    fare: 'Nitrogenoksider er giftige. Utføres i avtrekk.',
  }),
  rx({
    id: 'Al-kongevann', navn: 'Aluminium og kongevann', type: ['redoks', 'gassutvikling'],
    stoich: { 's:Al': -1, 'aq:H+': -4, 'aq:NO3-': -1, 'aq:Al+3': 1, 'g:NO': 1, H2O: 2 }, krever: ['s:Al', 'aq:NO3-', 'aq:Cl-'],
    // Omtrent dobbelt så fort som i saltsyre med samme surhet (anslag).
    rate: (x) => (x.pH > 0.3 || x.c('aq:Cl-') < 0.5 ? 0 : 8e-7 * x.area('Al') * Math.min(cH(x), 8) * met(tot(x, 'aq:NO3-'), 0.5) * x.arr(50) * (1 - oksidhinne(x, 'Al'))),
    observasjon: 'Først skjer det lite. Så bruser aluminiumet kraftig, blandingen blir varm, og det kommer brun gass.',
    forklaring: 'I konsentrert salpetersyre alene beskytter oksidhinnen aluminiumet. Kloridionene i kongevann bryter hinnen, og da oksiderer nitrationene metallet.', effekter: { lyd: 'fres' },
    fare: 'Kongevann er sterkt etsende, og nitrøse gasser er giftige. Utføres i avtrekk.',
  }),
  rx({
    id: 'gull-kongevann', navn: 'Gull og kongevann', type: ['redoks', 'gassutvikling'],
    stoich: { 's:Au': -1, 'aq:H+': -4, 'aq:NO3-': -1, 'aq:Cl-': -4, 'aq:AuCl4-': 1, 'g:NO': 1, H2O: 2 }, krever: ['s:Au', 'aq:NO3-', 'aq:Cl-'],
    // 10–15 µm/min ved romtemperatur og 25–50 ved 35 °C i 3 : 1-blandingen (cleanroom.byu.edu/wet_etch), dvs. ca. 2·10⁻⁶ mol/(cm²·s)
    rate: (x) => (x.pH > 0 ? 0 : 2e-6 * x.area('Au') * Math.min(1.5, tot(x, 'aq:Cl-') / 8.6) ** 2 * Math.min(1.5, tot(x, 'aq:NO3-') / 3.6) * x.arr(55)),
    observasjon: 'Det bobler rolig fra gullet, som blir tynnere og tynnere. Løsningen blir gul, og det er brun gass over væsken.',
    forklaring: 'Salpetersyra alene klarer ikke å oksidere gull. Kloridionene binder gullionene med en gang som AuCl₄⁻, og da blir det mye lettere å oksidere mer gull.', effekter: { lyd: 'fres' },
    fare: 'Kongevann er sterkt etsende og gir fra seg klor og nitrøse gasser. Utføres i avtrekk, og flasken må aldri lukkes.',
  }),
  rx({
    id: 'Devarda', navn: 'Nitrat reduseres til ammoniakk', type: ['redoks', 'gassutvikling'],
    stoich: { 's:Al': -8, 'aq:NO3-': -3, 'aq:OH-': -5, H2O: -18, 'aq:Al(OH)4-': 8, 'aq:NH3': 3 }, krever: ['s:Al', 'aq:NO3-'],
    rate: (x) => (x.pH > 12 ? 2e-9 * x.area('Al') * cOH(x) * met(x.c('aq:NO3-'), 0.1) * x.arr(50) * (1 - oksidhinne(x, 'Al')) : 0),
    observasjon: 'Det lukter ammoniakk. Holder du fuktig, rødt lakmuspapir over åpningen, blir det blått.', forklaring: 'Aluminium i base er et så sterkt reduksjonsmiddel at nitrat reduseres helt til ammoniakk. Reaksjonen brukes til å påvise nitrat.', effekter: { lukt: 'ammoniakk' },
  }),
);

// ------------------------------------------------------------------ konsentrert svovelsyre
const cSvovel = (x: RateCtx) => (x.V > 1e-6 && x.pH < 1 ? x.n('aq:SO4-2') / x.V : 0);
const svovelsyre: KineticReaction[] = [
  rx({
    id: 'Cu-H2SO4-kons', navn: 'Kobber og varm konsentrert svovelsyre', type: ['redoks', 'gassutvikling'],
    stoich: { 's:Cu': -1, 'aq:H+': -4, 'aq:SO4-2': -2, 's:CuSO4': 1, 'g:SO2': 1, H2O: 2 }, krever: ['s:Cu', 'aq:SO4-2'], ligning: 'Cu(s) + 2H₂SO₄(l) → CuSO₄(s) + SO₂(g) + 2H₂O(l)',
    rate: (x) => { const c = cSvovel(x); return c < 9 ? 0 : 6e-6 * x.area('Cu') * terskel(c, 14.5, 0.8) * Math.min(20, Math.exp(-(90 / 8.314e-3) * (1 / x.T - 1 / C(220)))); },
    observasjon: 'Det stiger bobler av en stikkende gass fra kobberet, og det dannes et gråhvitt stoff som blir blått når det blandes i vann.',
    forklaring: 'Sulfationet er vanligvis et svært dårlig oksidasjonsmiddel. I varm, konsentrert svovelsyre reduseres det likevel til SO₂, og kobber løses selv om det er edlere enn hydrogen.',
    effekter: { lukt: 'stikkende, som en avbrent fyrstikk', form: 'bunnfall' }, fare: 'Varm konsentrert svovelsyre gir alvorlige etseskader, og SO₂ er giftig. Avtrekk.',
  }),
  rx({
    id: 'Ag-H2SO4-kons', navn: 'Sølv og varm konsentrert svovelsyre', type: ['redoks', 'gassutvikling'],
    stoich: { 's:Ag': -2, 'aq:H+': -4, 'aq:SO4-2': -1, 'aq:Ag+': 2, 'g:SO2': 1, H2O: 2 }, krever: ['s:Ag', 'aq:SO4-2'],
    rate: (x) => { const c = cSvovel(x); return c < 9 ? 0 : 8e-7 * x.area('Ag') * terskel(c, 14.5, 0.8) * Math.min(20, Math.exp(-(90 / 8.314e-3) * (1 / x.T - 1 / C(220)))); },
    observasjon: 'Sølvet løses langsomt i den varme syra, og det lukter stikkende.', forklaring: 'Varm konsentrert svovelsyre er et sterkt nok oksidasjonsmiddel til å løse sølv.', fare: 'SO₂ er giftig. Avtrekk.',
  }),
  rx({
    id: 'Zn-H2SO4-kons', navn: 'Sink og konsentrert svovelsyre', type: ['redoks', 'gassutvikling'],
    stoich: { 's:Zn': -1, 'aq:H+': -4, 'aq:SO4-2': -1, 'aq:Zn+2': 1, 'g:SO2': 1, H2O: 2 }, krever: ['s:Zn', 'aq:SO4-2'],
    rate: (x) => { const c = cSvovel(x); return c < 9 ? 0 : 1e-7 * x.area('Zn') * terskel(c, 14.5, 0.8) * x.arr(50); },
    observasjon: 'Det dannes en stikkende gass i stedet for luktfritt hydrogen.', forklaring: 'I konsentrert syre er det sulfat som reduseres, ikke H⁺.', fare: 'SO₂ er giftig. Avtrekk.',
  }),
  rx({
    id: 'C-H2SO4-kons', navn: 'Karbon og varm konsentrert svovelsyre', type: ['redoks', 'gassutvikling'],
    stoich: { 's:C': -1, 'aq:H+': -4, 'aq:SO4-2': -2, 'g:CO2': 1, 'g:SO2': 2, H2O: 2 }, krever: ['s:C', 'aq:SO4-2'],
    rate: (x) => { const c = cSvovel(x); return c < 9 ? 0 : 1e-3 * x.n('s:C') * terskel(c, 14.5, 0.8) * Math.min(20, Math.exp(-(110 / 8.314e-3) * (1 / x.T - 1 / C(260)))); },
    iakttas: (x) => (x.mem.kullsukker ? null : undefined), // i sukkerforsøket kommer det mer kull enn det går bort
    observasjon: 'Kullet forsvinner sakte mens det bobler av CO₂ og SO₂.', forklaring: 'Varm konsentrert svovelsyre oksiderer karbon til karbondioksid.', fare: 'SO₂ er giftig. Avtrekk.',
  }),
  ...([['NaCl', 'Na+', 'Natriumklorid', 'NaHSO₄', 'Cl', 1e-6], ['KCl', 'K+', 'Kaliumklorid', 'KHSO₄', 'Cl', 1e-6], ['NaBr', 'Na+', 'Natriumbromid', 'NaHSO₄', 'Br', 7e-7], ['KBr', 'K+', 'Kaliumbromid', 'KHSO₄', 'Br', 7e-7]] as const).map(([salt, ion, navn, prod, X, k]) => rx({
    id: X === 'Cl' ? `${salt}-H2SO4-kons` : `${salt}-H2SO4-HBr`, navn: `${navn} og konsentrert svovelsyre`, type: ['syre-base', 'gassutvikling'], stoich: { ['s:' + salt]: -1, 'aq:H+': -1, ['aq:' + ion]: 1, [`g:H${X}`]: 1 }, krever: ['s:' + salt, 'aq:SO4-2'],
    ligning: `${salt}(s) + H₂SO₄(l) → ${prod}(s) + H${X}(g)`,
    rate: (x) => { const c = cSvovel(x); return c < 9 ? 0 : k * x.area(salt) * terskel(c, 14, 0.8) * x.arr(40); },
    observasjon: 'Det bruser rundt saltet, og det stiger opp en fargeløs gass som ryker i fuktig luft.',
    forklaring: X === 'Cl' ? 'Svovelsyre er lite flyktig og driver ut det flyktige hydrogenkloridet. Klorid er for vanskelig å oksidere til at det dannes klorgass.' : 'Svovelsyre er lite flyktig og driver ut hydrogenbromid. Noe av bromidet oksideres videre til brom, og derfor blir gassen brun.',
    effekter: { lyd: 'fres', lukt: 'stikkende', roeyk: { farge: '#ffffff', styrke: 0.6 } }, fare: `Hydrogen${X === 'Cl' ? 'klorid' : 'bromid'} etser luftveiene. Avtrekk.`,
  })),
  // Fast bromid og jodid reagerer i overflaten av krystallene, lenge før de er løst. Hastighetene er anslag: et par gram blir mørkt i løpet av sekunder.
  ...([['NaBr', 'Na+'], ['KBr', 'K+']] as const).map(([salt, ion]) => rx({
    id: `${salt}-fast-H2SO4-kons`, navn: 'Bromid og konsentrert svovelsyre', type: ['redoks', 'gassutvikling'],
    stoich: { ['s:' + salt]: -2, 'aq:H+': -4, 'aq:SO4-2': -1, ['aq:' + ion]: 2, 'aq:Br2': 1, 'g:SO2': 1, H2O: 2 }, krever: ['s:' + salt, 'aq:SO4-2'], ligning: `2${salt}(s) + 3H₂SO₄(l) → 2${salt.slice(0, -2)}HSO₄(s) + Br₂(g) + SO₂(g) + 2H₂O(l)`,
    rate: (x) => { const c = cSvovel(x); return c < 9 ? 0 : 1.5e-7 * x.area(salt) * terskel(c, 14, 0.8) * x.arr(50); }, iakttas: () => null, // meldes av NaBr-H2SO4-kons, som følger straks etter
    observasjon: 'Blandingen blir oransjebrun av brom, og det stiger brun damp som lukter stikkende.', forklaring: 'Konsentrert svovelsyre oksiderer bromid til brom.', fare: 'Brom og SO₂ er giftige. Avtrekk.',
  })),
  ...([['NaI', 'Na+'], ['KI', 'K+']] as const).map(([salt, ion]) => rx({
    id: `${salt}-fast-H2SO4-kons`, navn: 'Jodid og konsentrert svovelsyre', type: ['redoks', 'gassutvikling'],
    stoich: { ['s:' + salt]: -8, 'aq:H+': -10, 'aq:SO4-2': -1, ['aq:' + ion]: 8, 's:I2': 4, 'g:H2S': 1, H2O: 4 }, krever: ['s:' + salt, 'aq:SO4-2'], ligning: `8${salt}(s) + 9H₂SO₄(l) → 8${salt.slice(0, -1)}HSO₄(s) + 4I₂(s) + H₂S(g) + 4H₂O(l)`,
    rate: (x) => { const c = cSvovel(x); return c < 9 ? 0 : 1.5e-7 * x.area(salt) * terskel(c, 12, 0.8) * x.arr(40); }, iakttas: () => null, // meldes av KI-H2SO4-kons
    observasjon: 'Det blir straks mørkt av jod, fiolett damp stiger opp, og det lukter råtne egg.', forklaring: 'Jodid er et så godt reduksjonsmiddel at svovel i svovelsyre reduseres helt ned til H₂S.', effekter: { form: 'bunnfall' }, fare: 'H₂S er svært giftig. Avtrekk.',
  })),
  rx({
    id: 'KMnO4-H2SO4-kons', navn: 'Permanganat og konsentrert svovelsyre', type: ['redoks', 'spalting', 'gassutvikling'], stoich: { 'aq:MnO4-': -4, 'aq:H+': -4, 's:MnO2': 4, 'g:O2': 3, H2O: 2 }, krever: ['aq:MnO4-', 'aq:SO4-2'],
    rate: (x) => { const c = cSvovel(x); return c < 9 ? 0 : 5e-5 * x.n('aq:MnO4-') * terskel(c, 14, 0.8) * x.arr(80); },
    observasjon: 'Syra blir mørk og ustabil. Det skiller seg ut oljeaktige dråper av mangan(VII)oksid, som spaltes til brunstein og oksygen.', forklaring: 'Konsentrert svovelsyre trekker vann ut av permanganat, og det dannes Mn₂O₇. Stoffet spaltes av seg selv, og eksplosivt hvis det varmes eller kommer i kontakt med noe brennbart.', effekter: { form: 'bunnfall' }, fare: 'EKSPLOSJONSFARE. Bland aldri kaliumpermanganat med konsentrert svovelsyre.',
  }),
  ...([['S', 'Svovel', { 's:S': -1, 'aq:NO3-': -6, 'aq:H+': -4, 'aq:SO4-2': 1, 'g:NO2': 6, H2O: 2 }, 'Svovelet minker langsomt, og det stiger brun gass.', 'Salpetersyra oksiderer svovel helt til svovelsyre. En dråpe bariumklorid i den fortynnede løsningen gir hvitt bunnfall av bariumsulfat.', 1e-11],
    ['C', 'Karbon', { 's:C': -1, 'aq:NO3-': -4, 'aq:H+': -4, 'g:CO2': 1, 'g:NO2': 4, H2O: 2 }, 'Kullet minker, det bruser, og det stiger brun gass.', 'Varm konsentrert salpetersyre oksiderer karbon til karbondioksid.', 3e-11]] as [string, string, Record<string, number>, string, string, number][]).map(([s, navn, stoich, observasjon, forklaring, k]) => rx({
    id: `${s}-HNO3-kons`, navn: `${navn} og konsentrert salpetersyre`, type: ['redoks', 'gassutvikling'], stoich, krever: ['s:' + s, 'aq:NO3-'], observasjon, forklaring,
    rate: (x) => { const c = tot(x, 'aq:NO3-'); return c < 8 || cH(x) < 1 || x.T < 313 ? 0 : k * x.area(s) * (c / 14) ** 3 * Math.min(x.arr(95), 3000); }, fare: 'NO₂ er svært giftig. Avtrekk.',
  })),
  ...['glukose', 'fruktose'].map((q) => rx({
    id: `${q}-HNO3-kons`, navn: 'Sukker og konsentrert salpetersyre', type: ['redoks', 'organisk', 'gassutvikling'], stoich: { ['aq:' + q]: -1, 'aq:NO3-': -18, 'aq:H+': -12, 'aq:C2O4-2': 3, 'g:NO2': 18, H2O: 12 },
    rate: (x) => { const c = tot(x, 'aq:NO3-'); return c < 7 || cH(x) < 1 || x.T < 308 ? 0 : 1.5e-5 * x.n('aq:' + q) * Math.min((c / 14) ** 3, 1) * Math.min(x.arr(90), 1500); },
    observasjon: 'Det begynner å bruse, og det velter ut brun gass.', forklaring: 'Varm konsentrert salpetersyre er et sterkt oksidasjonsmiddel. Karbonkjeden i sukkeret deles, og hovedproduktet er oksalsyre. Slik ble oksalsyre framstilt første gang.', fare: 'NO₂ er svært giftig. Reaksjonen kan løpe løpsk. Avtrekk.',
  })),
  rx({
    id: 'NaBr-H2SO4-kons', navn: 'Bromid og konsentrert svovelsyre', type: ['redoks', 'gassutvikling'],
    stoich: { 'aq:Br-': -2, 'aq:H+': -4, 'aq:SO4-2': -1, 'aq:Br2': 1, 'g:SO2': 1, H2O: 2 }, krever: ['aq:Br-', 'aq:SO4-2'],
    rate: (x) => { const c = cSvovel(x); return c < 9 ? 0 : 0.02 * x.n('aq:Br-') * terskel(c, 13, 0.8) * x.arr(50); },
    observasjon: 'Blandingen blir oransjebrun av brom. Det stiger brun damp, og det lukter stikkende.', forklaring: 'Konsentrert svovelsyre oksiderer bromid til brom. Klorid er vanskeligere å oksidere og gir bare HCl.', fare: 'Brom og SO₂ er giftige. Avtrekk.',
  }),
  rx({
    id: 'KI-H2SO4-kons', navn: 'Jodid og konsentrert svovelsyre', type: ['redoks', 'gassutvikling'],
    stoich: { 'aq:I-': -8, 'aq:H+': -10, 'aq:SO4-2': -1, 'aq:I2': 4, 'g:H2S': 1, H2O: 4 }, krever: ['aq:I-', 'aq:SO4-2'],
    rate: (x) => { const c = cSvovel(x); return c < 9 ? 0 : 0.03 * x.n('aq:I-') * terskel(c, 12, 0.8) * x.arr(40); },
    observasjon: 'Det blir straks mørkt av jod, fiolett damp stiger opp, og det lukter råtne egg.', forklaring: 'Jodid er et så godt reduksjonsmiddel at svovel i svovelsyre reduseres helt ned til H₂S.', effekter: { lukt: 'råtne egg' }, fare: 'H₂S er svært giftig. Avtrekk.',
  }),
];

export const METALLER: KineticReaction[] = [...metallSyre, ...alkoholat, ...alkoholatOrg, ...alkaliEddik, kobberAmmoniakk, ...metallVann, legeringVann, ...varmtVann, ...salpetersyre, ...messing, ...bronse, ...svovelsyre];
