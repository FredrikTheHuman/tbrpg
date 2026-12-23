/** Reaksjoner i gassrommet, og gasser som reagerer med vann. */
import type { KineticReaction, RateCtx } from '../../types.ts';
import { C, klem, met, motLikevekt, rx, spalt, vaat } from './felles.ts';

const RT = (x: RateCtx) => 0.0831446 * x.T;
const NO2st = { 'g:NO2': -2, 'g:N2O4': 1 } as const, N2O4st = { 'g:N2O4': -1, 'g:NO2': 2 } as const;
/** Bare når gassen er alene i karet og temperaturen avviker fra rommet, ser man fargeendringen. */
const gassAlene = (x: RateCtx) => x.V + x.Vorg < 1e-3;
/** Kp for 2NO₂ ⇌ N₂O₄, bar⁻¹: 6,8 ved 25 °C, ΔH = −57,2 kJ/mol. */
const kN2O4 = (x: RateCtx) => 6.8 * Math.exp((57.2 / 8.314462e-3) * (1 / x.T - 1 / 298.15));
const HIst = { 'g:H2': -1, 'g:I2': -1, 'g:HI': 2 } as const, HIrev = { 'g:HI': -2, 'g:H2': 1, 'g:I2': 1 } as const;
/** Kp for H₂ + I₂(g) ⇌ 2HI: 54 ved 425 °C, ΔH = −9,5 kJ/mol. */
const kHI = (x: RateCtx) => 54 * Math.exp((9.5 / 8.314462e-3) * (1 / x.T - 1 / C(425)));
const tauHI = (x: RateCtx) => 60 * Math.exp((165 / 8.314462e-3) * (1 / x.T - 1 / C(425)));
const KN = (x: RateCtx) => 0.25 * Math.exp(-(176 / 8.314462e-3) * (1 / x.T - 1 / C(338)));

export const GASS: KineticReaction[] = [
  rx({
    id: 'torris', ligning: 'CO₂(s) → CO₂(g)', navn: 'Tørris sublimerer', type: ['faseovergang', 'gassutvikling'], stoich: { 's:CO2_fast': -1, 'g:CO2': 1 },
    // En gassfilm rundt bitene bremser varmen: omtrent 300 W/(m²·K) i væske og 15 i luft (anslag). Sublimasjonsvarmen er 25,2 kJ/mol.
    rate: (x) => (x.area('CO2_fast') * (x.V + x.Vorg > 1e-3 ? 0.03 : 0.0015) * Math.max(0, x.T - 194.65)) / 25200,
    iakttas: (x) => (x.V + x.Vorg > 1e-3 ? (x.T < 278 ? 'Tørrisen bobler rolig i den kalde væsken.' : undefined) : 'Tørrisen blir langsomt mindre uten å smelte. Det danner seg rim på glasset.'),
    observasjon: 'Tørrisen bobler voldsomt, og tett, hvit tåke velter ut av glasset og siger nedover.', forklaring: 'Fast karbondioksid går rett over til gass ved −78,5 °C. Gassen er usynlig. Tåka er små vanndråper som dannes når den kalde gassen kjøler ned fuktig luft.',
    effekter: { roeyk: { farge: '#ffffff', styrke: 1 } }, fare: 'Tørris gir frostskader. Bruk hansker, og ha den aldri i en tett beholder.',
  }),
  rx({
    id: 'flytende-nitrogen', ligning: 'N₂(l) → N₂(g)', navn: 'Flytende nitrogen koker', type: ['faseovergang', 'gassutvikling'], stoich: { 'org:N2_flytende': -1, 'g:N2': 1 },
    // I vann holder en gassfilm varmen igjen: rundt 150 W/(m²·K) (filmkoking). Alene i glasset er det varmen fra rommet som avgjør.
    rate: (x) => (5 * Math.pow(Math.max(0.05, x.n('org:N2_flytende') * 34.7), 2 / 3) * (x.V > 1e-3 ? 0.015 : 0.5) * Math.max(0, x.T - 77.35)) / 5570,
    iakttas: (x) => (x.V > 1e-3 ? undefined : 'Væsken koker stille og rolig, og hvit tåke renner ned langs glasset. Det danner seg rim.'),
    observasjon: 'Det koker voldsomt, og tett, hvit tåke velter ut over kanten.', forklaring: 'Nitrogen koker ved −196 °C. Vannet er nesten 220 grader varmere og gir fra seg varme til nitrogenet. Tåka er små vanndråper og iskrystaller fra lufta.',
    effekter: { roeyk: { farge: '#ffffff', styrke: 1 } }, fare: 'Flytende nitrogen gir frostskader. Gassen fortrenger oksygenet i små rom, og en tett beholder sprenges.',
  }),
  rx({
    id: 'NO-O2', navn: 'Nitrogenmonoksid og oksygen', type: ['redoks', 'syntese'], stoich: { 'g:NO': -2, 'g:O2': -1, 'g:NO2': 2 },
    rate: (x) => { const p = x.c('g:NO'), o = x.c('g:O2'), rt = RT(x); return p <= 0 ? 0 : 7e3 * Math.pow(p / rt, 2) * (o / rt) * ((x.n('g:NO') * rt) / p); },
    observasjon: 'Den fargeløse gassen blir brun i det øyeblikket den møter luft.', forklaring: 'NO er et radikal og reagerer direkte med oksygen til brunt nitrogendioksid. Det samme skjer med eksos i byluft.', fare: 'NO₂ er svært giftig.',
  }),
  rx({
    id: 'NO2-dimer', navn: 'Nitrogendioksid danner dimeren N₂O₄', type: ['syntese'], stoich: { ...NO2st }, pil: '⇌',
    rate: (x) => motLikevekt(x, NO2st, kN2O4(x), 0.05),
    observasjon: 'Avkjøles gassen, blir den blekere. Varmes den, blir den mørkere brun.', forklaring: '2NO₂ (brun) ⇌ N₂O₄ (fargeløs) er en eksoterm likevekt. Etter Le Châteliers prinsipp forskyves den mot N₂O₄ når temperaturen synker eller trykket øker.', fare: 'NO₂ er svært giftig.', iakttas: (x) => (gassAlene(x) && x.T < 291 ? undefined : null),
  }),
  rx({
    id: 'N2O4-spalting', navn: 'N₂O₄ spaltes til nitrogendioksid', type: ['spalting'], stoich: { ...N2O4st }, pil: '⇌',
    rate: (x) => motLikevekt(x, N2O4st, 1 / kN2O4(x), 0.05),
    observasjon: 'Gassen blir mørkere brun når den varmes.', forklaring: 'Å bryte N–N-bindingen krever energi. Høyere temperatur forskyver derfor likevekten mot brunt NO₂.', fare: 'NO₂ er svært giftig.', iakttas: (x) => (gassAlene(x) && x.T > 300 ? undefined : null),
  }),
  rx({
    id: 'NO2-vann', navn: 'Nitrogendioksid og vann', type: ['redoks', 'syre-base'], stoich: { 'g:NO2': -3, H2O: -1, 'aq:H+': 2, 'aq:NO3-': 2, 'g:NO': 1 }, krever: ['g:NO2', 'H2O'],
    rate: (x) => (vaat(x) && x.pH > -0.2 ? (x.n('g:NO2') / 3) * 0.015 * (0.3 + x.stir) : 0),
    observasjon: 'Den brune fargen forsvinner langsomt når gassen ristes med vann, og vannet blir surt.', forklaring: 'NO₂ disproporsjonerer i vann til salpetersyre og NO. Det er siste trinn i framstillingen av salpetersyre, og en av årsakene til sur nedbør.',
  }),
  // Løst NO₂ er bare holdbart i konsentrert salpetersyre.
  rx({
    id: 'NO2-aq-vann', navn: 'Løst nitrogendioksid og vann', type: ['redoks', 'syre-base'], stoich: { 'aq:NO2': -3, H2O: -1, 'aq:H+': 2, 'aq:NO3-': 2, 'g:NO': 1 }, krever: ['aq:NO2', 'H2O'],
    rate: (x) => (vaat(x) ? (x.n('aq:NO2') / 3) * 2 * klem(1 - (x.n('aq:NO3-') / x.V - 6) / 2) : 0), iakttas: () => null,
    observasjon: 'Gulfargen forsvinner når syra fortynnes, og det bobler litt.', forklaring: 'NO₂ disproporsjonerer i vann til salpetersyre og NO.',
  }),
  rx({
    id: 'NH3-HCl', navn: 'Ammoniakk og hydrogenklorid', type: ['syre-base', 'syntese'], stoich: { 'g:NH3': -1, 'g:HCl': -1, 's:NH4Cl': 1 },
    rate: (x) => { const a = x.c('g:NH3'), b = x.c('g:HCl'); return a * b <= KN(x) || a * b < 1e-12 ? 0 : 4 * Math.min(x.n('g:NH3'), x.n('g:HCl')); },
    observasjon: 'Det dannes tett, hvit røyk der gassene møtes.', forklaring: 'Begge gassene er fargeløse. Når de møtes, overføres et proton fra HCl til NH₃, og det dannes bittesmå krystaller av ammoniumklorid. Ammoniakk diffunderer raskest fordi molekylet er lettest.',
    effekter: { roeyk: { farge: '#ffffff', styrke: 2 }, form: 'pulver' }, fare: 'Begge gassene er etsende. Avtrekk.',
  }),
  rx({
    id: 'H2S-SO2', navn: 'Hydrogensulfid og svoveldioksid', type: ['redoks', 'syntese'], stoich: { 'g:H2S': -2, 'g:SO2': -1, 's:S': 3, H2O: 2 },
    rate: (x) => 0.2 * Math.min(x.n('g:H2S') / 2, x.n('g:SO2')) * met(x.c('g:H2O') + (vaat(x) ? 0.02 : 0), 0.005),
    observasjon: 'Det legger seg et gult belegg av svovel på glasset.', forklaring: 'Svovel med oksidasjonstall −2 og +4 møtes i 0. Vulkaner avsetter svovel på denne måten.', effekter: { form: 'belegg' }, fare: 'Begge gassene er giftige.',
  }),
  rx({
    id: 'H2S-SO2-aq', navn: 'Hydrogensulfid og svoveldioksid i vann', type: ['redoks', 'felling'], stoich: { 'aq:H2S': -2, 'aq:SO2': -1, 's:S': 3, H2O: 2 },
    rate: (x) => (vaat(x) ? 20 * x.V * x.c('aq:H2S') * x.c('aq:SO2') * x.arr(30) : 0),
    observasjon: 'Løsningen blir straks blakk og melkehvit av svovel, og de stikkende luktene blir svakere.', forklaring: 'Svovel med oksidasjonstall −2 og +4 møtes i 0. Det er en synproporsjonering.', effekter: { form: 'bunnfall' }, fare: 'Begge gassene er giftige.',
  }),
  rx({
    id: 'SO3-vann', navn: 'Svoveltrioksid og vann', type: ['syre-base'], stoich: { 'g:SO3': -1, H2O: -1, 'aq:H+': 2, 'aq:SO4-2': 1 }, krever: ['g:SO3', 'H2O'],
    rate: (x) => (vaat(x) ? 0.3 * x.n('g:SO3') : 0), observasjon: 'Gassen løses under sterk varmeutvikling, og det dannes hvit tåke.', forklaring: 'Svoveltrioksid og vann gir svovelsyre.', effekter: { roeyk: { farge: '#ffffff', styrke: 1 } }, fare: 'Svært etsende.',
  }),
  rx({
    id: 'SO2-O2-katalysator', navn: 'Kontaktprosessen', type: ['redoks', 'syntese'], stoich: { 'g:SO2': -2, 'g:O2': -1, 'g:SO3': 2 }, pil: '⇌',
    rate: (x) => {
      if (x.T < C(300) || !(x.c('s:V2O5') || x.c('s:Pt'))) return 0;
      const st = { 'g:SO2': -2, 'g:O2': -1, 'g:SO3': 2 }, K = Math.exp((197 / 8.314462e-3) * (1 / x.T - 1 / 1050));
      return motLikevekt(x, st, K, 5 / spalt(x, 450, 80, 1));
    },
    observasjon: 'Det dannes hvit tåke når gassen etterpå møter fuktig luft.', forklaring: 'Reaksjonen er eksoterm, så lav temperatur gir mest SO₃, men da går den for sakte. En katalysator av vanadium(V)oksid gjør at 450 °C er nok. SO₃ brukes til å lage svovelsyre.', fare: 'Svoveloksider er giftige.',
  }),
  rx({
    id: 'NH3-O2-Pt', navn: 'Ammoniakk oksideres over platina (Ostwald)', type: ['redoks'], stoich: { 'g:NH3': -4, 'g:O2': -5, 'g:NO': 4, 'g:H2O': 6 },
    rate: (x) => { const k = 'glod:Ostwald'; if (!x.c('s:Pt') || x.c('g:NH3') < 0.02 || x.c('g:O2') < 0.05) { x.mem[k] = 0; return 0; } if (x.T > C(200) || x.tent) x.mem[k] = 1; return x.mem[k] ? 0.05 * x.n('g:NH3') * klem(x.c('g:O2') / 0.2) : 0; },
    observasjon: 'Den varme platinatråden fortsetter å gløde i blandingen av ammoniakk og luft, og det dannes brun gass.', forklaring: 'Platina er katalysator. Reaksjonen er eksoterm og holder tråden glødende. Den er første trinn i framstillingen av salpetersyre og kunstgjødsel.', fare: 'Nitrogenoksider er giftige.',
  }),
  rx({
    id: 'H2-I2', navn: 'Hydrogen og jod', type: ['syntese', 'redoks'], stoich: { ...HIst }, pil: '⇌',
    rate: (x) => (x.T < C(200) ? 0 : motLikevekt(x, HIst, kHI(x), tauHI(x))),
    observasjon: 'Den fiolette fargen av joddamp blir svakere, men forsvinner aldri helt.', forklaring: 'Blandingen når en likevekt der både H₂, I₂ og HI er til stede. Ved 425 °C er likevektskonstanten 54.',
  }),
  rx({
    id: 'HI-spalting', navn: 'Hydrogenjodid spaltes', type: ['spalting', 'redoks'], stoich: { ...HIrev }, pil: '⇌',
    rate: (x) => (x.T < C(200) ? 0 : motLikevekt(x, HIrev, 1 / kHI(x), tauHI(x))),
    observasjon: 'Den fargeløse gassen blir svakt fiolett.', forklaring: 'Likevekten H₂ + I₂ ⇌ 2HI nås fra begge sider og gir samme sammensetning.',
  }),
];
