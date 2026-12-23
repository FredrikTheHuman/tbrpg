/** Forbrenning og andre reaksjoner som må tennes eller varmes: gasser, faste grunnstoffer, metall + ikke-metall, reduksjon av oksider.
 * Brennbare væsker og organiske faste stoffer (etanol, parafin, sukker …) brenner av seg selv i engine.ts ut fra Substance.brenner. */
import type { KineticReaction, RateCtx, Ref } from '../../types.ts';
import { C, flamme, forlopt, klem, met, rx, spalt, torr } from './felles.ts';

// ------------------------------------------------------------------ gasser
interface Gass { id: string; navn: string; c: number; h: number; o?: number; nedre: number; ovre: number; Tign: number; farge: string; obs: string; forkl?: string; sot?: boolean }
const GASSER: Gass[] = [
  { id: 'metan', navn: 'metan', c: 1, h: 4, nedre: 0.044, ovre: 0.17, Tign: 595, farge: '#4f7bff', obs: 'Gassen brenner med blå, nesten lydløs flamme. Holder du et kaldt, tørt glass over, dugger det.' },
  { id: 'etan', navn: 'etan', c: 2, h: 6, nedre: 0.024, ovre: 0.143, Tign: 515, farge: '#5a86ff', obs: 'Gassen brenner med blå flamme.' },
  { id: 'propan', navn: 'propan', c: 3, h: 8, nedre: 0.017, ovre: 0.109, Tign: 470, farge: '#5f8dff', obs: 'Gassen brenner med blå flamme med gul topp.' },
  { id: 'butan', navn: 'butan', c: 4, h: 10, nedre: 0.014, ovre: 0.093, Tign: 372, farge: '#ffb84a', obs: 'Gassen brenner med gul, lysende flamme som i en lighter.' },
  { id: 'eten', navn: 'eten', c: 2, h: 4, nedre: 0.023, ovre: 0.36, Tign: 440, farge: '#ffc35a', obs: 'Gassen brenner med gul, svakt sotende flamme.' },
  { id: 'propen', navn: 'propen', c: 3, h: 6, nedre: 0.02, ovre: 0.111, Tign: 485, farge: '#ffc35a', obs: 'Gassen brenner med gul, sotende flamme.', sot: true },
  { id: 'etyn', navn: 'etyn (acetylen)', c: 2, h: 2, nedre: 0.023, ovre: 0.99, Tign: 305, farge: '#ffe08a', obs: 'Gassen brenner med sterkt lysende, sotende flamme. Svarte sotflak daler ned.', sot: true },
  { id: '2-metylpropan', navn: '2-metylpropan', c: 4, h: 10, nedre: 0.018, ovre: 0.084, Tign: 460, farge: '#ffb84a', obs: 'Gassen brenner med gul, lysende flamme som i en lighter.' },
  { id: '2,2-dimetylpropan', navn: '2,2-dimetylpropan', c: 5, h: 12, nedre: 0.014, ovre: 0.075, Tign: 450, farge: '#ffb84a', obs: 'Gassen brenner med gul, lysende flamme.' },
  { id: 'syklopropan', navn: 'syklopropan', c: 3, h: 6, nedre: 0.024, ovre: 0.104, Tign: 495, farge: '#ffc35a', obs: 'Gassen brenner med gul flamme.' },
  { id: 'but-1-en', navn: 'but-1-en', c: 4, h: 8, nedre: 0.016, ovre: 0.1, Tign: 385, farge: '#ffc35a', obs: 'Gassen brenner med gul, sotende flamme.', sot: true },
  { id: 'but-2-en', navn: 'but-2-en', c: 4, h: 8, nedre: 0.017, ovre: 0.097, Tign: 325, farge: '#ffc35a', obs: 'Gassen brenner med gul, sotende flamme.', sot: true },
  { id: '2-metylpropen', navn: '2-metylpropen', c: 4, h: 8, nedre: 0.018, ovre: 0.096, Tign: 465, farge: '#ffc35a', obs: 'Gassen brenner med gul, sotende flamme.', sot: true },
  { id: 'buta-1,3-dien', navn: 'buta-1,3-dien', c: 4, h: 6, nedre: 0.02, ovre: 0.12, Tign: 420, farge: '#ffd070', obs: 'Gassen brenner med gul, sterkt sotende flamme.', sot: true },
  { id: 'propyn', navn: 'propyn', c: 3, h: 4, nedre: 0.017, ovre: 0.4, Tign: 340, farge: '#ffe08a', obs: 'Gassen brenner med sterkt lysende, sotende flamme.', sot: true },
  { id: 'but-1-yn', navn: 'but-1-yn', c: 4, h: 6, nedre: 0.02, ovre: 0.329, Tign: 400, farge: '#ffe08a', obs: 'Gassen brenner med sterkt lysende, sotende flamme.', sot: true },
  { id: 'dimetyleter', navn: 'dimetyleter', c: 2, h: 6, o: 1, nedre: 0.034, ovre: 0.27, Tign: 350, farge: '#5a86ff', obs: 'Gassen brenner med blå, sotfri flamme.', forkl: 'Dimetyleter brenner til karbondioksid og vann. Oksygenatomet i molekylet gjør at det ikke soter.' },
  { id: 'CO', navn: 'karbonmonoksid', c: 1, h: 0, o: 1, nedre: 0.109, ovre: 0.74, Tign: 607, farge: '#3a62ff', obs: 'Gassen brenner med klar blå flamme.' },
];
/** Forbrenning av CcHhOo med hele koeffisienter. */
function forbrenn(ref: Ref, c: number, h: number, o = 0): Record<Ref, number> {
  let k = 1;
  const o2 = c + h / 4 - o / 2;
  while ((o2 * k) % 1 || ((h / 2) * k) % 1) k *= 2;
  return { [ref]: -k, 'g:O2': -o2 * k, ...(c ? { 'g:CO2': c * k } : {}), ...(h ? { 'g:H2O': (h / 2) * k } : {}) };
}
/** Gassblanding innenfor eksplosjonsområdet går i ett smell; for fet blanding brenner rolig der den møter luft. */
function gassflamme(x: RateCtx, id: string, nedre: number, ovre: number, Tign: number): number {
  const p = x.c('g:' + id), n = x.n('g:' + id), k = 'brann:' + id;
  if (n < 1e-9 || p < nedre * 0.5) { x.mem[k] = 0; return 0; }
  if (p >= nedre && x.c('g:O2') > 0.05 && (x.tent || x.T > C(Tign))) x.mem[k] = 1;
  if (!x.mem[k]) return 0;
  const f = klem(x.c('g:O2') / 0.15);
  if (f < 0.05) { x.mem[k] = 0; return 0; }
  return n * (p < ovre ? 25 : 0.4) * f;
}
const gasser: KineticReaction[] = GASSER.map((g) => {
  const st = forbrenn('g:' + g.id, g.c, g.h, g.o);
  return rx({
    id: `forbrenning-${g.id}`, navn: `Forbrenning av ${g.navn}`, type: ['forbrenning', 'redoks'], stoich: st,
    rate: (x) => gassflamme(x, g.id, g.nedre, g.ovre, g.Tign) / -st['g:' + g.id],
    observasjon: g.obs, forklaring: g.forkl ?? 'Ved fullstendig forbrenning av et hydrokarbon reagerer det med oksygen til karbondioksid og vann. Bindingene i produktene er sterkere enn i reaktantene, så det frigis mye energi.',
    effekter: { flamme: { farge: g.farge, type: 'gass' }, ...(g.sot ? { roeyk: { farge: '#15120f', styrke: 0.8 } } : {}) },
    varmeandel: 0.05, fare: 'Brannfarlig gass. En blanding med luft kan eksplodere.',
  });
});
gasser.unshift(rx({
  id: 'forbrenning-H2', navn: 'Knallgassreaksjonen', type: ['forbrenning', 'redoks', 'syntese'], stoich: { 'g:H2': -2, 'g:O2': -1, 'g:H2O': 2 },
  rate: (x) => gassflamme(x, 'H2', 0.04, 0.75, 560) / 2,
  observasjon: 'Hydrogenet tar fyr med et «pop».',
  // Et smell må ha både hydrogen og oksygen i karet: 7 mL hydrogen med oksygen til er nok til et skarpt smell. Er det for lite oksygen, brenner gassen rolig der den møter lufta.
  iakttas: (x) => (x.c('g:H2') > 0.75 ? 'Hydrogenet brenner rolig med en nesten usynlig flamme der det møter lufta.' : Math.min(x.n('g:H2'), 2 * x.n('g:O2')) > 3e-4 ? 'Hydrogenet og oksygenet går av med et kraftig smell.' : undefined),
  forklaring: 'Hydrogen og oksygen danner vann. To volumdeler hydrogen og én volumdel oksygen er den mest eksplosive blandingen og kalles knallgass. Smellet er en rask utvidelse av varm vanndamp.',
  effekter: { flamme: { farge: '#ffd9b0', type: 'gass' }, lyd: 'pop' }, varmeandel: 0.05, fare: 'Bruk små mengder (reagensrør). Større mengder knallgass kan sprenge glass.',
}));

// ------------------------------------------------------------------ faste stoffer
/** Overflate per mol avgjør om et metall kan brenne: stålull og pulver ja, spiker nei. */
const finhet = (x: RateCtx, s: string) => x.area(s) / Math.max(x.n('s:' + s), 1e-12);
/** Folie er like tynn som et pulverkorn, men oksidhinnen holder på det smeltede metallet, så den brenner ikke i en gassflamme. */
const pulverfinhet = (x: RateCtx, s: string) => (x.pulver ?? x.area)(s) / Math.max(x.n('s:' + s), 1e-12);
/** Oksidlaget på jerntrådene stenger mer og mer. I luft dør gløden ut når omtrent to tredeler er omsatt, i oksygen brenner nesten alt. */
const apentMetall = (x: RateCtx) => { const o = 3 * x.n('s:Fe3O4'), n = o + x.n('s:Fe'); return n > 0 ? klem(1 - o / n / (x.c('g:O2') > 0.4 ? 0.97 : 0.65)) : 0; };
const FM = { type: 'metall' as const };
/** Metallpulver blandet med oksid av et edlere metall: da er det reaksjonen mellom de to som går, ikke forbrenning i luft. */
const medOksid = (x: RateCtx, m: string) => x.n('s:CuO') + (m === 'Mg' && finhet(x, 'Mg') > 3000 ? x.n('s:Fe2O3') + x.n('s:SiO2') : 0) > 0.1 * x.n('s:' + m);
const faste: KineticReaction[] = [
  rx({
    id: 'forbrenning-Mg', navn: 'Magnesium brenner i luft', type: ['forbrenning', 'redoks', 'syntese'], stoich: { 's:Mg': -2, 'g:O2': -1, 's:MgO': 2 },
    rate: (x) => (finhet(x, 'Mg') > 150 && !medOksid(x, 'Mg') ? 0.5 * 1e-4 * x.area('Mg') * torr(x) * flamme(x, 'Mg', { Tign: 473, ok: x.n('s:Mg') > 1e-7 && torr(x) > 0.5, o2min: 0.05 }) : 0),
    observasjon: 'Magnesiumet brenner med et blendende hvitt lys. Tilbake ligger et hvitt, sprøtt pulver, og det stiger hvit røyk.',
    forklaring: 'Magnesium gir fra seg elektroner til oksygen og danner ioneforbindelsen MgO. Gitterenergien er stor, så reaksjonen er svært eksoterm. Oksidet gløder ved nesten 3000 °C.',
    effekter: { lys: { farge: '#f4f8ff', styrke: 1 }, flamme: { farge: '#ffffff', ...FM }, roeyk: { farge: '#ffffff', styrke: 0.7 }, form: 'pulver' }, varmeandel: 0.35, fare: 'Se ikke rett på flammen. Lyset kan skade øynene.',
  }),
  rx({
    id: 'Mg-CO2', navn: 'Magnesium brenner i karbondioksid', type: ['forbrenning', 'redoks'], stoich: { 's:Mg': -2, 'g:CO2': -1, 's:MgO': 2, 's:C': 1 },
    rate: (x) => {
      const p = x.c('g:CO2');
      if (!(x.mem['brann:Mg'] || (x.T > C(650) && torr(x) > 0.5)) || p < 0.25 || x.c('g:O2') > 0.15) return 0;
      x.mem['brann:Mg'] = 1; x.mem['kvalt:Mg'] = 0;
      return 0.5 * 5e-5 * x.area('Mg') * met(p, 0.3);
    },
    observasjon: 'Magnesiumet slukner ikke, men spraker og brenner videre. Etterpå er det svarte prikker av karbon i det hvite oksidet.',
    forklaring: 'Magnesium er et så sterkt reduksjonsmiddel at det tar oksygenet fra karbondioksid. Derfor kan ikke en CO₂-slukker brukes på metallbrann.',
    effekter: { lys: { farge: '#fff2d8', styrke: 0.6 }, flamme: { farge: '#fff4e0', ...FM }, gnister: true }, varmeandel: 0.4,
  }),
  rx({
    id: 'Mg-damp', navn: 'Magnesium brenner i vanndamp', type: ['forbrenning', 'redoks'], stoich: { 's:Mg': -1, 'g:H2O': -1, 's:MgO': 1, 'g:H2': 1 },
    rate: (x) => {
      const p = x.c('g:H2O');
      if (!(x.mem['brann:Mg'] || (x.T > C(600) && torr(x) > 0.5)) || p < 0.35 || x.c('g:O2') > 0.15) return 0;
      x.mem['brann:Mg'] = 1; x.mem['kvalt:Mg'] = 0;
      return 5e-5 * x.area('Mg') * met(p, 0.3);
    },
    observasjon: 'Magnesiumet gløder opp i dampen, og gassen som kommer ut kan tennes.', forklaring: 'Magnesium reduserer vanndamp til hydrogen. Magnesiumbranner må derfor aldri slukkes med vann.',
    effekter: { lys: { farge: '#ffffff', styrke: 0.8 }, flamme: { farge: '#ffffff', ...FM } }, varmeandel: 0.4,
  }),
  rx({
    id: 'forbrenning-Fe', navn: 'Jern brenner', type: ['forbrenning', 'redoks', 'syntese'], stoich: { 's:Fe': -3, 'g:O2': -2, 's:Fe3O4': 1 },
    rate: (x) => (finhet(x, 'Fe') > 2500 && !medOksid(x, 'Fe') && x.n('s:MgO') < 0.5 * x.n('s:Fe') && x.n('s:S') < 0.1 * x.n('s:Fe') ? (6e-6 / 3) * x.area('Fe') * torr(x) * apentMetall(x) * flamme(x, 'Fe', { Tign: 420, ok: x.n('s:Fe') > 1e-6 && torr(x) > 0.5, o2min: 0.12 }) : 0),
    observasjon: 'Jernet gløder og spraker, gnister spruter, og metallet blir blåsvart og sprøtt. Det veier mer enn før.',
    // Et par milligram oksid ytterst i en haug er ikke noe å se. Ti milligram er et anslag.
    iakttas: (x) => (x.n('s:Fe3O4') < Math.min(4e-5, 0.1 * x.n('s:Fe')) ? null : undefined),
    forklaring: 'Stålull og jernpulver har stor overflate, så oksygenet kommer til raskt nok til at jernet brenner. Produktet er magnetitt, Fe₃O₄, og massen øker fordi oksygen bindes. En spiker brenner ikke.',
    effekter: { gnister: true, flamme: { farge: '#ff9a3c', type: 'fast' }, form: 'klump' }, varmeandel: 0.4,
  }),
  rx({
    id: 'forbrenning-Al', navn: 'Aluminiumpulver brenner', type: ['forbrenning', 'redoks', 'syntese'], stoich: { 's:Al': -4, 'g:O2': -3, 's:Al2O3': 2 },
    // Blandet med metalloksid er det termittreaksjonen som går, og den tennes ikke av en gassbrenner.
    rate: (x) => (pulverfinhet(x, 'Al') > 3000 && x.n('s:Fe2O3') + x.n('s:CuO') < 0.1 * x.n('s:Al') ? (2e-5 / 4) * x.area('Al') * torr(x) * flamme(x, 'Al', { Tign: 650, ok: x.n('s:Al') > 1e-6 && torr(x) > 0.5, o2min: 0.1 }) : 0),
    observasjon: 'Pulveret brenner med hvitt lys og gnister.', forklaring: 'I pulverform har aluminium så stor overflate at oksidhinnen ikke rekker å beskytte metallet.',
    effekter: { lys: { farge: '#ffffff', styrke: 0.8 }, gnister: true, flamme: { farge: '#ffffff', ...FM } }, varmeandel: 0.35,
  }),
  rx({
    id: 'forbrenning-Zn', navn: 'Sinkpulver brenner', type: ['forbrenning', 'redoks', 'syntese'], stoich: { 's:Zn': -2, 'g:O2': -1, 's:ZnO': 2 },
    rate: (x) => (finhet(x, 'Zn') > 3000 && !medOksid(x, 'Zn') ? (4e-6 / 2) * x.area('Zn') * torr(x) * flamme(x, 'Zn', { Tign: 500, ok: x.n('s:Zn') > 1e-6 && torr(x) > 0.5 }) : 0),
    observasjon: 'Sinken brenner med blågrønn flamme og danner lett, hvit «ull» av sinkoksid. Oksidet er gult så lenge det er varmt.', forklaring: 'Sink fordamper i varmen, og dampen reagerer med oksygen til sinkoksid.',
    effekter: { flamme: { farge: '#8fe8d8', ...FM }, roeyk: { farge: '#ffffff', styrke: 0.6 } }, varmeandel: 0.35,
  }),
  ...([['Na', 'Natrium', 120, '#ffc21a', 'gul', 4, 2, 'Na2O'], ['K', 'Kalium', 70, '#b57bff', 'fiolett', 4, 2, 'K2O'], ['Li', 'Litium', 180, '#ff2e4a', 'karminrød', 4, 2, 'Li2O'], ['Ca', 'Kalsium', 600, '#ff6a33', 'murstensrød', 2, 2, 'CaO']] as const).map(([m, navn, Ta, farge, fn, a, b, oks]) => rx({
    id: `forbrenning-${m}`, navn: `${navn} brenner i luft`, type: ['forbrenning', 'redoks', 'syntese'], stoich: { ['s:' + m]: -a, 'g:O2': -1, ['s:' + oks]: b },
    rate: (x) => (2e-5 / a) * x.area(m) * torr(x) * flamme(x, m, { Tign: Ta, ok: x.n('s:' + m) > 1e-7 && torr(x) > 0.5, o2min: 0.08 }),
    observasjon: `Metallet smelter og brenner med ${fn} flamme.`, forklaring: `${navn} oksideres av oksygenet i lufta. Flammefargen kommer av at varmen eksiterer metallatomene, som sender ut lys med bestemte bølgelengder.${m === 'Na' || m === 'K' ? ' I virkeligheten dannes det også peroksid og superoksid.' : ''}`,
    effekter: { flamme: { farge, ...FM }, roeyk: { farge: '#ffffff', styrke: 0.4 } }, varmeandel: 0.35, fare: 'Metallbrann må slukkes med tørr sand, aldri vann.',
  })),
  rx({
    id: 'Cu-oksideres', navn: 'Kobber oksideres ved oppvarming', type: ['redoks', 'syntese'], stoich: { 's:Cu': -2, 'g:O2': -1, 's:CuO': 2 },
    rate: (x) => (x.T < C(180) ? 0 : (0.5 * 2e-8 * x.area('Cu') * Math.min(30, Math.exp(-(90 / 8.314e-3) * (1 / x.T - 1 / C(450)))) * torr(x) * klem(x.c('g:O2') / 0.21, 0, 5)) / (1 + 2e5 * x.n('s:CuO') / Math.max(x.area('Cu'), 0.01))),
    iakttas: (x) => (x.n('s:C') > 0.1 * x.n('s:Cu') ? null : undefined), // kullet tar oksygenet tilbake, så kobberet holder seg rødbrunt
    observasjon: 'Kobberet får først anløpsfarger og blir så matt svart.', forklaring: 'Kobber er for edelt til å brenne, men når det er varmt nok reagerer overflaten med oksygen og dekkes av svart kobber(II)oksid.', effekter: { paa: 'Cu', form: 'belegg' },
  }),
  rx({
    id: 'forbrenning-S', navn: 'Svovel brenner', type: ['forbrenning', 'redoks', 'syntese'], stoich: { 's:S': -1, 'g:O2': -1, 'g:SO2': 1 },
    // Blandet med jernpulver er det sulfiddannelsen som går; bare litt av svovelet brenner i overflaten.
    // Omtrent 1 mg/(cm²·s) fra ei skål. Svovel brenner lenge etter at et stearinlys ville sluknet.
    rate: (x) => 4e-4 * (x.n('s:KClO3') > 0.05 * x.n('s:S') ? 0 : x.n('s:Fe') > 0.3 * x.n('s:S') && finhet(x, 'Fe') > 1000 ? 0.1 : 1) * Math.min(1, x.n('s:S') / 0.01) * torr(x) * flamme(x, 'S', { Tign: 235, ok: x.n('s:S') > 1e-7 && torr(x) > 0.5, o2min: 0.08 }),
    observasjon: 'Svovelet smelter til en rød væske og brenner med svak, blå flamme. Det lukter stikkende.', forklaring: 'Svovel reagerer med oksygen til svoveldioksid. Gassen løses i vann og gir en sur løsning. Det er en av årsakene til sur nedbør.',
    effekter: { flamme: { farge: '#3d5bff', type: 'fast' }, lukt: 'stikkende, som en avbrent fyrstikk' }, varmeandel: 0.25, fare: 'SO₂ irriterer luftveiene. Utføres i avtrekk.',
  }),
  rx({
    id: 'forbrenning-C', navn: 'Karbon brenner', type: ['forbrenning', 'redoks', 'syntese'], stoich: { 's:C': -1, 'g:O2': -1, 'g:CO2': 1 },
    rate: (x) => 4e-4 * Math.min(1, x.n('s:C') / 0.05) * torr(x) * flamme(x, 'C', { Tign: 450, ok: x.n('s:C') > 1e-6 && torr(x) > 0.5 && !svidd(x), o2min: 0.12 }),
    observasjon: 'Kullet gløder rødt, nesten uten flamme.', iakttas: (x) => (x.n('s:C') < 5e-3 || x.T < C(525) ? null : x.c('g:O2') > 0.4 ? 'Kullet lyser sterkt opp i oksygenet og spraker.' : undefined), forklaring: 'Karbon oksideres til karbondioksid. Det finnes ingen brennbar damp over kull, og derfor gløder det i stedet for å flamme.',
    effekter: { flamme: { farge: '#ff7a2a', type: 'fast' }, gnister: true }, varmeandel: 0.4,
  }),
  rx({
    id: 'forbrenning-P', navn: 'Fosfor brenner', type: ['forbrenning', 'redoks', 'syntese'], stoich: { 's:P': -4, 'g:O2': -5, 's:P4O10': 1 },
    rate: (x) => 4e-4 * Math.min(1, x.n('s:P') / 0.01) * torr(x) * flamme(x, 'P', { Tign: 260, ok: x.n('s:P') > 1e-7 && torr(x) > 0.5, o2min: 0.06 }),
    observasjon: 'Rødt fosfor brenner med sterkt gulhvitt lys og danner tett, hvit røyk.', forklaring: 'Fosfor danner tetrafosfordekaoksid. Oksidet reagerer med vann til fosforsyre, så en våt indikatorstrimmel blir rød.',
    effekter: { lys: { farge: '#fff3c4', styrke: 0.5 }, flamme: { farge: '#ffe9a0', type: 'fast' }, roeyk: { farge: '#ffffff', styrke: 1.5 } }, varmeandel: 0.3, fare: 'Røyken er etsende. Avtrekk.',
  }),
  rx({
    id: 'P4O10-vann', navn: 'Fosforoksid og vann', type: ['syre-base'], stoich: { 's:P4O10': -1, H2O: -6, 'aq:H+': 12, 'aq:PO4-3': 4 }, krever: ['s:P4O10', 'H2O'],
    rate: (x) => (x.V > 2e-5 ? 0.5 * x.n('s:P4O10') : 0), observasjon: 'Pulveret freser i vannet, og løsningen blir sur.', forklaring: 'Ikke-metalloksider er sure: med vann danner fosforoksid fosforsyre.', effekter: { lyd: 'fres' },
  }),
  rx({
    id: 'forbrenning-H2S', navn: 'Hydrogensulfid brenner', type: ['forbrenning', 'redoks'], stoich: { 'g:H2S': -2, 'g:O2': -3, 'g:SO2': 2, 'g:H2O': 2 },
    rate: (x) => gassflamme(x, 'H2S', 0.04, 0.45, 260) / 2, observasjon: 'Gassen brenner med blå flamme og gir stikkende lukt.', forklaring: 'Hydrogensulfid oksideres til svoveldioksid og vann.', effekter: { flamme: { farge: '#4a66ff', type: 'gass' }, lukt: 'stikkende, som en avbrent fyrstikk' }, varmeandel: 0.05, fare: 'H₂S og SO₂ er giftige.',
  }),
];

// ------------------------------------------------------------------ metall + ikke-metall
/** Reaksjon mellom to pulvere: må startes (flamme eller temperatur), og går så av seg selv på egen varme. */
function pulverreaksjon(x: RateCtx, id: string, a: string, b: string, na: number, nb: number, Tstart: number, k: number, flammeTenner = true): number {
  const key = 'glod:' + id, xi = Math.min(x.n('s:' + a) / na, x.n('s:' + b) / nb);
  if (xi < 1e-8 || torr(x) < 0.5) { x.mem[key] = 0; return 0; }
  if (x.T > C(Tstart) || (x.tent && flammeTenner)) x.mem[key] = 1;
  if (!x.mem[key]) return 0;
  // Grove biter har for liten kontaktflate.
  return k * xi * klem(finhet(x, a) / 1500, 0.02);
}
const syntese: KineticReaction[] = [
  rx({
    id: 'Fe-S', navn: 'Jern og svovel', type: ['redoks', 'syntese'], stoich: { 's:Fe': -1, 's:S': -1, 's:FeS': 1 },
    rate: (x) => pulverreaksjon(x, 'FeS', 'Fe', 'S', 1, 1, 230, 0.12),
    observasjon: 'Blandingen begynner å gløde, og gløden brer seg gjennom den av seg selv. Igjen ligger et gråsvart stoff.',
    forklaring: 'Jernatomene gir to elektroner til svovelatomene, og det dannes jern(II)sulfid. Reaksjonen er eksoterm, så varmen fra den holder den i gang. Blandingen kan skilles med magnet før reaksjonen, men ikke etter.',
    effekter: { form: 'klump', lukt: 'svovel' }, fare: 'Litt SO₂ kan dannes. Bruk avtrekk, og sett en løs dott glassull i åpningen hvis du bruker reagensrør.',
  }),
  rx({
    id: 'Zn-S', navn: 'Sink og svovel', type: ['redoks', 'syntese'], stoich: { 's:Zn': -1, 's:S': -1, 's:ZnS': 1 },
    rate: (x) => pulverreaksjon(x, 'ZnS', 'Zn', 'S', 1, 1, 250, 2.5),
    observasjon: 'Blandingen tar fyr med et kraftig grønnblått lysglimt og en hvitgul røyksky.', forklaring: 'Sinkpulver og svovel reagerer svært eksotermt til sinksulfid.',
    effekter: { lys: { farge: '#d9ffe8', styrke: 0.7 }, flamme: { farge: '#baffd8', type: 'fast' }, roeyk: { farge: '#fff8d8', styrke: 1.5 }, lyd: 'sus', form: 'pulver' }, varmeandel: 0.5, fare: 'Kraftig og rask. Bare små mengder, i avtrekk.',
  }),
  rx({
    id: 'Cu-S', navn: 'Kobber og svovel', type: ['redoks', 'syntese'], stoich: { 's:Cu': -2, 's:S': -1, 's:Cu2S': 1 },
    rate: (x) => pulverreaksjon(x, 'Cu2S', 'Cu', 'S', 2, 1, 300, 0.1, false),
    observasjon: 'Kobberet gløder opp i svoveldampen og blir til et blåsvart, sprøtt stoff.', forklaring: 'Kobber og svovel danner kobber(I)sulfid. Masseforholdet er alltid 4 : 1, og forsøket kan brukes til å bestemme formelen.', effekter: { form: 'klump' },
  }),
  rx({
    id: 'termitt', navn: 'Termittreaksjonen', type: ['redoks'], stoich: { 's:Al': -2, 's:Fe2O3': -1, 's:Fe': 2, 's:Al2O3': 1 },
    rate: (x) => (pulverfinhet(x, 'Al') < 3000 ? 0 : pulverreaksjon(x, 'termitt', 'Al', 'Fe2O3', 2, 1, 900, 0.6, !!x.mem['brann:Mg'])),
    observasjon: 'Det bryter ut et hvitglødende fyrverkeri. Smeltet jern renner ut i bunnen.',
    forklaring: 'Aluminium binder oksygen sterkere enn jern gjør. Reaksjonen frigir 852 kJ per mol Fe₂O₃, og temperaturen passerer 2000 °C, så jernet smelter. Den har vært brukt til å sveise jernbaneskinner.',
    effekter: { lys: { farge: '#fff0d0', styrke: 1 }, flamme: { farge: '#ffd9a0', type: 'metall' }, gnister: true, roeyk: { farge: '#e8e0d8', styrke: 1.5 }, lyd: 'fres', form: 'klump' }, varmeandel: 0.75, fare: 'Bare lærerdemonstrasjon utendørs. Kan ikke slukkes.',
  }),
  rx({
    id: 'Al-CuO', navn: 'Aluminium og kobber(II)oksid', type: ['redoks'], stoich: { 's:Al': -2, 's:CuO': -3, 's:Cu': 3, 's:Al2O3': 1 },
    rate: (x) => (pulverfinhet(x, 'Al') < 3000 ? 0 : pulverreaksjon(x, 'AlCuO', 'Al', 'CuO', 2, 3, 800, 8, !!x.mem['brann:Mg'])),
    observasjon: 'Blandingen forsvinner i et smell og et hvitt lysglimt.', forklaring: 'Drivkraften er enda større enn i vanlig termitt, og reaksjonen er nesten eksplosiv.', effekter: { lys: { farge: '#ffffff', styrke: 1 }, gnister: true, lyd: 'smell', roeyk: { farge: '#d8a080', styrke: 2 } }, varmeandel: 0.5, fare: 'Eksplosiv. Skal ikke utføres på skolen.',
  }),
  ...([
    ['Mg', 'Magnesium', 1, 1, 's:MgO', 450, 3, 'Blandingen brenner av i et blendende hvitt glimt. Rødbrunt kobber og hvitt oksid blir igjen.', 'Voldsom. Bare spatelspisser, bak verneskjold.'],
    ['Zn', 'Sink', 1, 1, 's:ZnO', 400, 0.6, 'Blandingen gløder opp, og gløden brer seg av seg selv. Resten er rødbrun av kobber, med oksid som er gult mens det er varmt og hvitt etterpå.', 'Kan sprute. Små mengder og vernebriller.'],
    ['Fe', 'Jern', 2, 3, 's:Fe2O3', 500, 0.1, 'Blandingen gløder svakt, og det kommer rødbrune korn av kobber.', undefined],
  ] as const).map(([m, navn, a, b, oks, T, k, obs, fare]) => rx({
    id: `CuO-${m}`, navn: `${navn} og kobber(II)oksid`, type: ['redoks'], stoich: { ['s:' + m]: -a, 's:CuO': -b, 's:Cu': b, [oks]: 1 },
    rate: (x) => pulverreaksjon(x, 'CuO' + m, m, 'CuO', a, b, T, k), observasjon: obs,
    forklaring: `${navn} er mindre edelt enn kobber og tar oksygenet fra kobber(II)oksid. Metallet oksideres og kobberionene reduseres. Reaksjonen er eksoterm og holder seg i gang når den først er tent.`,
    effekter: { ...(m === 'Fe' ? {} : { gnister: true, lys: { farge: '#ffffff', styrke: m === 'Mg' ? 1 : 0.4 }, roeyk: { farge: '#ffffff', styrke: 0.6 } }), form: 'pulver' as const }, varmeandel: 0.5, fare,
  })),
  rx({
    id: 'Fe2O3-Mg', navn: 'Magnesium og jern(III)oksid', type: ['redoks'], stoich: { 's:Mg': -3, 's:Fe2O3': -1, 's:Fe': 2, 's:MgO': 3 },
    rate: (x) => (finhet(x, 'Mg') < 3000 ? 0 : pulverreaksjon(x, 'MgFe2O3', 'Mg', 'Fe2O3', 3, 1, 550, 1.5)),
    observasjon: 'Blandingen brenner av med et skarpt hvitt lys og gnister. En magnet trekker til seg jern fra resten.', forklaring: 'Magnesium er mindre edelt enn jern og tar oksygenet fra jernoksidet. Det er samme type reaksjon som i termitt.',
    effekter: { lys: { farge: '#ffffff', styrke: 1 }, gnister: true, roeyk: { farge: '#ffffff', styrke: 1 }, form: 'klump' }, varmeandel: 0.5, fare: 'Voldsom. Bare spatelspisser, bak verneskjold.',
  }),
  rx({
    id: 'SiO2-Mg', navn: 'Magnesium og sand', type: ['redoks'], stoich: { 's:Mg': -2, 's:SiO2': -1, 's:Si': 1, 's:MgO': 2 },
    rate: (x) => (finhet(x, 'Mg') < 3000 ? 0 : pulverreaksjon(x, 'MgSiO2', 'Mg', 'SiO2', 2, 1, 500, 0.4)),
    observasjon: 'Det begynner å gløde der flammen treffer, og gløden brer seg gjennom blandingen. Resten er mørkegrå av silisium.', forklaring: 'Magnesium tar oksygenet fra silisiumdioksid. Med overskudd av magnesium dannes det også magnesiumsilisid. Magnesiumoksidet kan løses bort med saltsyre, og silisiumet blir igjen.',
    effekter: { lys: { farge: '#ffd9b0', styrke: 0.5 }, gnister: true, form: 'pulver' }, varmeandel: 0.6, fare: 'Bruk tørr sand. Resten kan gi små smell i syre på grunn av selvantennelig silan.',
  }),
  rx({
    id: 'Zn-NH4NO3', navn: 'Sink og ammoniumnitrat, tent med vann', type: ['redoks', 'forbrenning'], stoich: { 's:Zn': -1, 's:NH4NO3': -1, 's:ZnO': 1, 'g:N2': 1, 'g:H2O': 2 },
    // Klorid katalyserer, og noen dråper vann løser nok salt til å starte. For mye vann kjøler blandingen.
    rate: (x) => {
      const xi = Math.min(x.n('s:Zn'), x.n('s:NH4NO3')), k = 'glod:ZnNH4NO3', klorid = x.n('s:NH4Cl') + x.n('aq:Cl-') > 0.02 * x.n('s:NH4NO3');
      if (xi < 1e-6 || finhet(x, 'Zn') < 3000 || x.V > 0.06 * (x.n('s:NH4NO3') + x.n('aq:NO3-'))) { x.mem[k] = 0; return 0; }
      if (klorid && x.V > 2e-5) x.mem[k] = (x.mem[k] ?? 0) + forlopt(x, k); else if (x.T > C(230)) x.mem[k] = 10;
      return (x.mem[k] ?? 0) > 4 ? 0.8 * xi : 0;
    },
    observasjon: 'Etter noen sekunder begynner det å ryke, og så slår det opp en blågrønn flamme med tykk, hvit røyk.', forklaring: 'Vannet løser litt av saltene, og nitrat begynner å oksidere sinken. Reaksjonen er sterkt eksoterm, og ammoniumnitratet spaltes i varmen. Her er det vann som tenner brannen.',
    effekter: { flamme: { farge: '#8fe8d8', type: 'fast' }, roeyk: { farge: '#ffffff', styrke: 2.5 }, lyd: 'fres', form: 'pulver' }, varmeandel: 0.4, fare: 'Selvantenner med vann. Skal ikke utføres av elever.',
  }),
  rx({
    id: 'Na-Cl2', navn: 'Natrium og klor', type: ['redoks', 'syntese'], stoich: { 's:Na': -2, 'g:Cl2': -1, 's:NaCl': 2 },
    rate: (x) => { const p = x.c('g:Cl2'), k = 'brann:NaCl'; if (p < 0.02 || torr(x) < 0.5) { x.mem[k] = 0; return 0; } if (x.tent || x.T > C(98)) x.mem[k] = 1; return x.mem[k] ? 1.5e-5 * x.area('Na') * met(p, 0.3) : 1e-8 * x.area('Na'); },
    observasjon: 'Det smeltede natriumet brenner med sterkt gult lys i kloret, og det legger seg hvitt salt på veggene.', forklaring: 'Et giftig metall og en giftig gass blir til vanlig bordsalt. Hvert natriumatom gir ett elektron til et kloratom.',
    effekter: { flamme: { farge: '#ffc21a', ...FM }, roeyk: { farge: '#ffffff', styrke: 1 }, lys: { farge: '#ffd75a', styrke: 0.4 } }, varmeandel: 0.4, fare: 'Klor er giftig. Avtrekk.',
  }),
  rx({
    id: 'Fe-Cl2', navn: 'Jern og klor', type: ['redoks', 'syntese'], stoich: { 's:Fe': -2, 'g:Cl2': -3, 's:FeCl3': 2 },
    rate: (x) => { const p = x.c('g:Cl2'), k = 'brann:FeCl3'; if (p < 0.05 || torr(x) < 0.5 || finhet(x, 'Fe') < 2500) { x.mem[k] = 0; return 0; } if (x.tent || x.T > C(200) || x.mem['brann:Fe']) x.mem[k] = 1; return x.mem[k] ? 3e-6 * x.area('Fe') * met(p, 0.3) : 0; },
    observasjon: 'Jernet gløder i kloret, og det velter opp brun røyk som legger seg som brune krystaller.', forklaring: 'Klor er et sterkere oksidasjonsmiddel enn oksygen fra lufta i denne sammenhengen og oksiderer jern helt til jern(III)klorid.', effekter: { roeyk: { farge: '#7a3b12', styrke: 1.5 }, gnister: true }, varmeandel: 0.4, fare: 'Klor er giftig. Avtrekk.',
  }),
  rx({
    id: 'Cu-Cl2', navn: 'Kobber og klor', type: ['redoks', 'syntese'], stoich: { 's:Cu': -1, 'g:Cl2': -1, 's:CuCl2': 1 },
    rate: (x) => { const p = x.c('g:Cl2'); return p < 0.05 || torr(x) < 0.5 || x.T < C(150) ? 0 : 2e-6 * x.area('Cu') * met(p, 0.3); },
    observasjon: 'Det varme kobberet gløder i kloret og dekkes av et gulbrunt stoff som blir blågrønt i vann.', forklaring: 'Kobber oksideres til kobber(II)klorid.', effekter: { roeyk: { farge: '#8a6a2a', styrke: 0.8 }, form: 'belegg', paa: 'Cu' }, varmeandel: 0.4, fare: 'Klor er giftig. Avtrekk.',
  }),
  rx({
    id: 'H2-Cl2', navn: 'Hydrogen og klor (klorknallgass)', type: ['redoks', 'syntese'], stoich: { 'g:H2': -1, 'g:Cl2': -1, 'g:HCl': 2 },
    rate: (x) => {
      const a = x.c('g:H2'), b = x.c('g:Cl2'), k = 'brann:HCl';
      if (Math.min(a, b) < 0.03) { x.mem[k] = 0; return 0; }
      if (x.tent || x.T > C(250) || x.lys > 0.8) x.mem[k] = 1;
      return Math.min(x.n('g:H2'), x.n('g:Cl2')) * (x.mem[k] ? 25 : 0.002 * x.lys);
    },
    observasjon: 'Gassblandingen går av med et smell.', iakttas: (x) => (x.mem['brann:HCl'] ? undefined : null), forklaring: 'Lys spalter klormolekyler til kloratomer (radikaler), og de setter i gang en kjedereaksjon som gir hydrogenklorid.', effekter: { lyd: 'smell' }, varmeandel: 0.05, fare: 'Eksplosiv og giftig.',
  }),
  rx({
    id: 'Al-I2', navn: 'Aluminium og jod', type: ['redoks', 'syntese'], stoich: { 's:Al': -2, 's:I2': -4, 'aq:Al+3': 2, 'aq:I-': 6, 'g:I2': 1 }, krever: ['s:Al', 's:I2'], ligning: '2Al(s) + 3I₂(s) → 2AlI₃(s)',
    // Haugen blir flere hundre grader varm, selv om glasset bare blir lunkent. Rundt en firedel av joden driver av som damp (anslag).
    rate: (x) => {
      const k = 'glod:AlI', xi = Math.min(x.n('s:Al') / 2, x.n('s:I2') / 4);
      if (xi < 1e-8 || x.V > 0.003 || pulverfinhet(x, 'Al') < 3000) { x.mem[k] = 0; return 0; }
      if (x.V > 1e-5 || x.T > C(120)) x.mem[k] = (x.mem[k] ?? 0) + forlopt(x, k) * x.arr(50);
      return (x.mem[k] ?? 0) > 8 ? 0.15 * xi : 0;
    },
    observasjon: 'Etter noen sekunder ulmer blandingen, og en stor, fiolett sky av joddamp stiger opp. Så flammer den opp.', forklaring: 'En dråpe vann løser litt jod og setter i gang reaksjonen. Den er svært eksoterm, og varmen får resten av joden til å sublimere.', effekter: { roeyk: { farge: '#7a2fb0', styrke: 2 }, gnister: true }, varmeandel: 0.5, fare: 'Joddamp er helseskadelig. Avtrekk.',
  }),
  rx({
    id: 'Zn-I2', navn: 'Sink og jod', type: ['redoks', 'syntese'], stoich: { 's:Zn': -1, 's:I2': -1, 'aq:Zn+2': 1, 'aq:I-': 2 }, krever: ['s:Zn', 's:I2'],
    rate: (x) => (x.V < 1e-5 ? 0 : 0.03 * Math.min(x.n('s:Zn'), x.n('s:I2')) * klem(finhet(x, 'Zn') / 3000, 0.02) * x.arr(35) * (0.3 + x.stir) * klem(0.02 / x.V, 0, 3)),
    observasjon: 'Blandingen blir varm, og fiolett joddamp stiger opp.', forklaring: 'Sink oksideres til Zn²⁺ og jod reduseres til I⁻. Saltet sinkjodid kan spaltes tilbake til grunnstoffene med elektrolyse.', effekter: { roeyk: { farge: '#7a2fb0', styrke: 0.6 } }, fare: 'Joddamp er helseskadelig.',
  }),
  rx({
    id: 'Al-Br2', navn: 'Aluminium og brom', type: ['redoks', 'syntese'], stoich: { 's:Al': -2, 'aq:Br2': -3, 'aq:Al+3': 2, 'aq:Br-': 6 }, krever: ['s:Al', 'aq:Br2'],
    rate: (x) => {
      const k = 'glod:AlBr';
      if (x.n('s:Al') < 1e-8 || x.n('aq:Br2') / Math.max(x.V, 1e-9) < 8) { x.mem[k] = 0; return 0; }
      x.mem[k] = (x.mem[k] ?? 0) + forlopt(x, k) * x.arr(50);
      return x.mem[k] > 20 ? 1e-5 * x.area('Al') : 0;
    },
    observasjon: 'Folien ligger rolig i bromen et halvt minutt. Så begynner den å gløde og sprake, og rødbrun damp velter opp.', forklaring: 'Når oksidhinnen brytes, reagerer aluminium voldsomt med brom.', effekter: { gnister: true, flamme: { farge: '#ff8a3a', type: 'metall' }, roeyk: { farge: '#8a2f0e', styrke: 1.5 } }, varmeandel: 0.4, fare: 'Brom er svært giftig og etsende. Avtrekk.',
  }),
];

// ------------------------------------------------------------------ reduksjon av oksider
const oksider: KineticReaction[] = [
  rx({
    id: 'CuO-H2', navn: 'Kobber(II)oksid reduseres med hydrogen', type: ['redoks'], stoich: { 's:CuO': -1, 'g:H2': -1, 's:Cu': 1, 'g:H2O': 1 },
    rate: (x) => (x.T < C(120) ? 0 : 0.02 * x.n('s:CuO') * x.c('g:H2') * Math.min(10, Math.exp(-(70 / 8.314e-3) * (1 / x.T - 1 / C(300)))) * torr(x)),
    observasjon: 'Det svarte pulveret gløder opp og blir kobberrødt, og {dugg}.', forklaring: 'Hydrogen tar oksygenet fra kobber(II)oksid. Kobber reduseres og hydrogen oksideres. Metoden brukes til å bestemme formelen til oksidet.', fare: 'All luft må være drevet ut før hydrogenet tennes. Ellers eksploderer blandingen.',
  }),
  rx({
    id: 'CuO-C', navn: 'Kobber(II)oksid reduseres med karbon', type: ['redoks', 'gassutvikling'], stoich: { 's:CuO': -2, 's:C': -1, 's:Cu': 2, 'g:CO2': 1 },
    // Kornene må ligge inntil hverandre, så den er halvveis på rundt 20 s også når den gløder (anslag).
    rate: (x) => Math.min(x.n('s:CuO') / 2, x.n('s:C')) * Math.min(0.035, spalt(x, 550, 160)) * torr(x),
    iakttas: (x) => (x.T < C(560) ? 'Det dukker opp rødbrune kobberkorn i det svarte pulveret. Ledes gassen i kalkvann, blir det melkehvitt.' : undefined), // under dette ser man ingen glød
    observasjon: 'Blandingen gløder, og det dukker opp rødbrune kobberkorn. Ledes gassen i kalkvann, blir det melkehvitt.', forklaring: 'Karbon binder oksygen sterkere enn kobber gjør. Slik har man framstilt metaller fra malm i tusenvis av år.',
  }),
  rx({
    id: 'PbO-C', navn: 'Bly(II)oksid reduseres med karbon', type: ['redoks', 'gassutvikling'], stoich: { 's:PbO': -2, 's:C': -1, 's:Pb': 2, 'g:CO2': 1 },
    rate: (x) => Math.min(x.n('s:PbO') / 2, x.n('s:C')) * spalt(x, 600, 170) * torr(x),
    observasjon: 'Det gule pulveret blir til blanke dråper av smeltet bly.', forklaring: 'Karbon reduserer blyoksid til metall.', fare: 'Blyforbindelser er giftige.',
  }),
  rx({
    id: 'Fe2O3-CO', navn: 'Masovnsreaksjonen', type: ['redoks'], stoich: { 's:Fe2O3': -1, 'g:CO': -3, 's:Fe': 2, 'g:CO2': 3 },
    rate: (x) => x.n('s:Fe2O3') * met(x.c('g:CO'), 0.3) * spalt(x, 600, 110) * torr(x),
    observasjon: 'Det rødbrune pulveret blir svart og magnetisk.', forklaring: 'Karbonmonoksid reduserer jernmalm til jern i masovnen.', fare: 'CO er svært giftig og lukter ikke.',
  }),
  rx({
    id: 'Fe2O3-C', navn: 'Jern(III)oksid reduseres med karbon', type: ['redoks', 'gassutvikling'], stoich: { 's:Fe2O3': -2, 's:C': -3, 's:Fe': 4, 'g:CO2': 3 },
    rate: (x) => Math.min(x.n('s:Fe2O3') / 2, x.n('s:C') / 3) * spalt(x, 850, 200) * torr(x),
    observasjon: 'Blandingen gløder, og det blir igjen grå korn som en magnet trekker til seg.', forklaring: 'Karbon reduserer jernoksid når temperaturen er høy nok.',
  }),
  rx({
    id: 'CuO-CO', navn: 'Kobber(II)oksid reduseres med karbonmonoksid', type: ['redoks'], stoich: { 's:CuO': -1, 'g:CO': -1, 's:Cu': 1, 'g:CO2': 1 },
    rate: (x) => x.n('s:CuO') * met(x.c('g:CO'), 0.3) * spalt(x, 250, 70, 0.02) * torr(x),
    observasjon: 'Det svarte pulveret blir kobberrødt.', forklaring: 'Karbonmonoksid er et godt reduksjonsmiddel ved høy temperatur.', fare: 'CO er svært giftig.',
  }),
  rx({
    id: 'Boudouard', navn: 'Karbon og karbondioksid', type: ['redoks', 'gassutvikling'], stoich: { 's:C': -1, 'g:CO2': -1, 'g:CO': 2 },
    rate: (x) => x.n('s:C') * met(x.c('g:CO2'), 0.3) * spalt(x, 900, 210) * torr(x),
    observasjon: 'Kullet gløder og minker, og gassen over kan brenne med blå flamme.', forklaring: 'Over ca. 700 °C er karbonmonoksid mer stabilt enn karbondioksid sammen med karbon.', fare: 'CO er svært giftig.',
  }),
];

// ------------------------------------------------------------------ oksidanter + brensel
const pyro: KineticReaction[] = [
  // Flerverdige alkoholer antennes av seg selv på pulverisert permanganat. Glykol er mindre seig enn glyserol og tenner fortere (Kwok m.fl., Fire Mater. 2002, og skoledemonstrasjoner)
  ...([['glyserol', 'Glyserol', 'glyserolen', { 's:KMnO4': -14, 'aq:glyserol': -3, 's:MnO2': 14, 's:K2CO3': 7, 'g:CO2': 2, 'g:H2O': 12 }, 25, 'Etter 20–40 sekunder'], ['etan-1,2-diol', 'Glykol', 'glykolen', { 's:KMnO4': -10, 'aq:etan-1,2-diol': -3, 's:MnO2': 10, 's:K2CO3': 5, 'g:CO2': 1, 'g:H2O': 9 }, 12, 'Etter 10–20 sekunder'], ['propan-1,2-diol', 'Propylenglykol', 'glykolen', { 's:KMnO4': -16, 'aq:propan-1,2-diol': -3, 's:MnO2': 16, 's:K2CO3': 8, 'g:CO2': 1, 'g:H2O': 12 }, 20, 'Etter 15–30 sekunder']] as [string, string, string, Record<string, number>, number, string][]).map(([a, navn, den, stoich, vent, tid]) => rx({
    id: `${a}-KMnO4`, navn: `${navn} og kaliumpermanganat`, type: ['redoks', 'forbrenning'], stoich,
    rate: (x) => {
      const g = x.n('aq:' + a), xi = Math.min(x.n('s:KMnO4') / -stoich['s:KMnO4'], g / 3), k = 'glod:' + a;
      if (xi < 1e-8 || g / (g + x.n('H2O')) < 0.6) { x.mem[k] = 0; return 0; }
      x.mem[k] = (x.mem[k] ?? 0) + forlopt(x, k) * x.arr(85) * klem(finhet(x, 'KMnO4') / 8000, 0.3, 2);
      return x.mem[k] > vent ? 0.25 * xi : 0;
    },
    observasjon: `Først skjer ingenting. ${tid} begynner det å ryke, og så slår det opp en kraftig, rosafiolett flamme.`, forklaring: `Permanganat er et sterkt oksidasjonsmiddel. Reaksjonen er eksoterm og går stadig fortere til ${den} antennes. Fargen på flammen kommer fra kalium.`,
    effekter: { flamme: { farge: '#e6b0ff', type: 'fast' }, roeyk: { farge: '#e8e8ee', styrke: 1.5 }, gnister: true, lyd: 'fres' }, varmeandel: 0.4, fare: 'Selvantenner. Bare små mengder på ildfast underlag.',
  })),
  rx({
    id: 'KClO3-sukker', navn: 'Kaliumklorat og sukker', type: ['redoks', 'forbrenning'], stoich: { 's:KClO3': -8, 's:sakkarose': -1, 's:KCl': 8, 'g:CO2': 12, 'g:H2O': 11 },
    rate: (x) => {
      const xi = Math.min(x.n('s:KClO3') / 8, x.n('s:sakkarose')), k = 'glod:klorat';
      if (xi < 1e-5 && x.mem[k]) { x.mem.front = 8; x.mem['dt:front'] = 0; }
      if (xi < 1e-8 || x.V > 0.002) { x.mem[k] = 0; return 0; }
      if ((x.tent && torr(x) > 0.5) || x.T > C(220) || (x.V > 0 && x.n('aq:SO4-2') / x.V > 12)) x.mem[k] = 1;
      return x.mem[k] ? 0.6 * xi : 0;
    },
    observasjon: 'Blandingen brenner voldsomt med fiolett flamme og hvit røyk. En dråpe konsentrert svovelsyre er nok til å tenne den.', forklaring: 'Klorat avgir oksygen til sukkeret, så blandingen inneholder både brensel og oksidasjonsmiddel. Svovelsyra danner det svært reaktive klordioksid, som starter forbrenningen.',
    effekter: { flamme: { farge: '#d49bff', type: 'fast' }, roeyk: { farge: '#ffffff', styrke: 2 }, gnister: true, lyd: 'fres' }, varmeandel: 0.4, fare: 'Klorat og brennbart stoff må aldri rives sammen. Eksplosjonsfare.',
  }),
  rx({
    id: 'KClO3-S', navn: 'Kaliumklorat og svovel', type: ['redoks', 'forbrenning'], stoich: { 's:KClO3': -2, 's:S': -3, 's:KCl': 2, 'g:SO2': 3 },
    rate: (x) => { const xi = Math.min(x.n('s:KClO3') / 2, x.n('s:S') / 3), k = 'glod:kloratsvovel'; if (xi < 1e-8 || torr(x) < 0.5) { x.mem[k] = 0; return 0; } if (x.tent || x.T > C(150)) x.mem[k] = 1; return x.mem[k] ? 6 * xi : 0; },
    observasjon: 'Blandingen går av med et kraftig smell, et fiolett glimt og stikkende røyk.', forklaring: 'Klorat er et sterkt oksidasjonsmiddel og svovel et lett antennelig brensel. Blandingen er så følsom at den kan gå av bare ved gnidning. Den ble brukt i gamle knallpulver og er årsak til mange ulykker.',
    effekter: { flamme: { farge: '#c9a8ff', type: 'fast' }, roeyk: { farge: '#ffffff', styrke: 2 }, lyd: 'smell' }, varmeandel: 0.4, fare: 'EKSPLOSJONSFARE. Klorat og svovel må aldri blandes.',
  }),
  rx({
    id: 'KNO3-sukker', navn: 'Kaliumnitrat og sukker', type: ['redoks', 'forbrenning'], stoich: { 's:KNO3': -48, 's:sakkarose': -5, 's:K2CO3': 24, 'g:CO2': 36, 'g:H2O': 55, 'g:N2': 24 },
    rate: (x) => {
      const xi = Math.min(x.n('s:KNO3') / 48, x.n('s:sakkarose') / 5), k = 'glod:salpetersukker';
      if (xi < 1e-5 && x.mem[k] > 1.5) { x.mem.front = 8; x.mem['dt:front'] = 0; } // sukkeret som er til overs, forkuller i den glødende resten
      if (xi < 1e-9 || torr(x) < 0.5) { x.mem[k] = 0; return 0; }
      if (x.T > C(350)) x.mem[k] = 2; else if (x.tent) x.mem[k] = (x.mem[k] ?? 0) + forlopt(x, k);
      return (x.mem[k] ?? 0) > 1.5 ? 0.5 * xi + 3e-5 * klem(xi / 1e-5) : 0; // brennfronten går et par mm i sekundet
    },
    observasjon: 'Sukkeret smelter og blir brunt. Så tar blandingen fyr og brenner fresende med fiolett flamme og tykk, hvit røyk.', forklaring: 'Kaliumnitrat avgir oksygen til sukkeret, så blandingen brenner uten luft. Det er den samme blandingen som brukes i enkle røykbomber og modellraketter.',
    effekter: { flamme: { farge: '#dca8ff', type: 'fast' }, roeyk: { farge: '#ffffff', styrke: 2.5 }, lyd: 'fres' }, varmeandel: 0.4, fare: 'Brenner voldsomt og kan ikke kveles. Skal ikke utføres av elever.',
  }),
  ...([['metanol', 'CH₃OH', 2, 1, 1, 2], ['etanol', 'C₂H₅OH', 4, 2, 2, 3]] as const).map(([a, fa, cr, ok, co2, v]) => rx({
    id: `CrO3-${a}`, navn: `Krom(VI)oksid og ${a}`, type: ['redoks', 'forbrenning'], stoich: { 's:CrO3': -cr, ['aq:' + a]: -1, 's:Cr2O3': ok, 'g:CO2': co2, 'g:H2O': v },
    ligning: `${cr}CrO₃(s) + ${fa}(l) → ${ok > 1 ? ok : ''}Cr₂O₃(s) + ${co2 > 1 ? co2 : ''}CO₂(g) + ${v}H₂O(g)`,
    rate: (x) => (x.V < 1e-5 || x.n('H2O') > 0.3 * x.n('aq:' + a) ? 0 : 0.4 * x.n('s:CrO3') / cr),
    observasjon: 'Alkoholen tar fyr i samme øyeblikk som den treffer de røde krystallene. Et grønt pulver blir igjen.', forklaring: 'Krom(VI)oksid er et så kraftig oksidasjonsmiddel at varmen fra reaksjonen antenner alkoholen. Krom reduseres fra +VI til +III.',
    effekter: { flamme: { farge: '#ffb050', type: 'væske' }, roeyk: { farge: '#d8e0d0', styrke: 1 }, lyd: 'fres', form: 'pulver' }, varmeandel: 0.4, fare: 'Selvantenner. Krom(VI) er kreftframkallende. Skal ikke brukes på skolen.',
  })),
  rx({
    id: 'krutt', navn: 'Svartkrutt', type: ['redoks', 'forbrenning'], stoich: { 's:KNO3': -2, 's:S': -1, 's:C': -3, 's:K2S': 1, 'g:N2': 1, 'g:CO2': 3 },
    rate: (x) => { const xi = Math.min(x.n('s:KNO3') / 2, x.n('s:S'), x.n('s:C') / 3), k = 'glod:krutt'; if (xi < 1e-8 || torr(x) < 0.5) { x.mem[k] = 0; return 0; } if (x.tent || x.T > C(300)) x.mem[k] = 1; return x.mem[k] ? 5 * xi : 0; },
    observasjon: 'Blandingen brenner lynraskt med gul flamme og tett, hvit røyk.', forklaring: 'Kaliumnitrat leverer oksygenet, mens karbon og svovel er brensel. Store mengder varm gass dannes på et øyeblikk.', effekter: { flamme: { farge: '#ffd27a', type: 'fast' }, roeyk: { farge: '#f2f2f2', styrke: 2.5 }, lyd: 'fres', gnister: true }, varmeandel: 0.4, fare: 'Eksplosivt. Skal ikke lages på skolen.',
  }),
];

/** Bare en svidd flekk på en haug mel eller sukker. Den ulmer ikke videre av seg selv. */
const svidd = (x: RateCtx) => x.n('s:C') < 5e-3 && 0.16 * (x.n('s:stivelse') + x.n('s:cellulose')) + 0.34 * x.n('s:sakkarose') > 0.05 * x.n('s:C');
export const FORBRENNING: KineticReaction[] = [...gasser, ...faste, ...syntese, ...oksider, ...pyro];
