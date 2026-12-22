/**
 * Attrapper til dev/ui.html: et lite utvalg uorganiske stoffer når registeret mangler dem, en enkel setningstolk,
 * tre forsøk og en forsøkskjører. Alt byttes ut med de virkelige modulene i src/main.ts.
 */
import type { Substance } from '../src/chem/types.ts';
import { substance, SUBSTANCES } from '../src/chem/registry.ts';
import type { Forsok } from '../src/handbook/types.ts';
import type { World } from '../src/lab/world.ts';
import type { Modus, RunnerTjeneste } from '../src/ui/tjenester.ts';

type S = Partial<Substance> & Pick<Substance, 'id' | 'formula' | 'navn' | 'klasse' | 'beskrivelse'>;
const L: S[] = [
  { id: 'H2O', formula: 'H2O', navn: 'vann', trivial: ['destillert vann'], klasse: ['løsemiddel'], fase: 'l', tetthet: 0.998, smp: 0, kp: 100, Hf: -285.8, beskrivelse: 'Rent, avionisert vann.' },
  { id: 'HCl', formula: 'HCl', navn: 'hydrogenklorid', trivial: ['saltsyre'], cas: '7647-01-0', klasse: ['syre'], fase: 'l', tetthet: 1.18, Hf: -167.2, aq: { stoich: { 'H+': 1, 'Cl-': 1 }, fri: true }, losning: { konsentrert: 12, vanlige: [0.1, 0.5, 1, 2] }, ghs: ['GHS05', 'GHS07'], H: ['H290', 'H314', 'H335'], signal: 'Fare', beskrivelse: 'Sterk syre. Løser uedle metaller og karbonater under gassutvikling. Magesyra er ca. 0,1 mol/L saltsyre.' },
  { id: 'H2SO4', formula: 'H2SO4', navn: 'svovelsyre', trivial: ['batterisyre'], cas: '7664-93-9', klasse: ['syre'], fase: 'l', tetthet: 1.84, Hf: -814, aq: { stoich: { 'H+': 2, 'SO4-2': 1 }, fri: true }, losning: { konsentrert: 18, vanlige: [0.1, 0.5, 1] }, ghs: ['GHS05'], H: ['H314'], signal: 'Fare', beskrivelse: 'Sterk, toprotisk syre. Hell alltid syra i vannet, aldri omvendt.' },
  { id: 'NaOH', formula: 'NaOH', navn: 'natriumhydroksid', trivial: ['lut', 'kaustisk soda', 'natronlut'], cas: '1310-73-2', klasse: ['base'], tetthet: 2.13, smp: 323, Hf: -425.6, aq: { stoich: { 'Na+': 1, 'H+': -1 }, h2o: 2, s: [[0, 42], [20, 109], [60, 174]] }, losning: { konsentrert: 19, vanlige: [0.1, 0.5, 1, 2] }, former: ['granulat'], ghs: ['GHS05'], H: ['H290', 'H314'], signal: 'Fare', beskrivelse: 'Sterk base. Pellets trekker vann fra lufta og blir varme når de løses.' },
  { id: 'NH3', formula: 'NH3', navn: 'ammoniakk', trivial: ['ammoniakkvann'], cas: '7664-41-7', klasse: ['base'], fase: 'l', tetthet: 0.91, Hf: -80.3, aq: { stoich: { 'NH4+': 1, 'H+': -1 }, fri: true }, losning: { konsentrert: 14.8, vanlige: [0.1, 1, 2] }, ghs: ['GHS05', 'GHS07', 'GHS09'], H: ['H314', 'H335', 'H400'], signal: 'Fare', beskrivelse: 'Svak base med stikkende lukt. Gir mørkeblått kompleks med kobber(II)ioner.' },
  { id: 'NaCl', formula: 'NaCl', navn: 'natriumklorid', trivial: ['koksalt', 'bordsalt', 'steinsalt'], cas: '7647-14-5', klasse: ['salt'], tetthet: 2.17, smp: 801, kp: 1465, Hf: -411.2, aq: { stoich: { 'Na+': 1, 'Cl-': 1 }, s: [[0, 35.7], [20, 35.9], [100, 39.2]] }, losning: { vanlige: [0.1, 1] }, former: ['krystaller', 'pulver'], flammefarge: { hex: '#ffb000', navn: 'gul' }, beskrivelse: 'Vanlig bordsalt.' },
  { id: 'CuSO4_5H2O', formula: 'CuSO4·5H2O', navn: 'kobber(II)sulfat-pentahydrat', trivial: ['blåstein', 'kobbervitriol'], cas: '7758-99-8', klasse: ['salt'], tetthet: 2.29, smp: 110, Hf: -2279.7, farge: '#2467c9', aq: { stoich: { 'Cu+2': 1, 'SO4-2': 1 }, h2o: 5, s: [[0, 23.1], [20, 32], [100, 114]] }, losning: { vanlige: [0.1, 0.5, 1] }, former: ['krystaller', 'pulver'], flammefarge: { hex: '#2fd37c', navn: 'grønn' }, ghs: ['GHS07', 'GHS05', 'GHS09'], H: ['H302', 'H318', 'H410'], signal: 'Fare', beskrivelse: 'Blå krystaller som blir hvite når krystallvannet drives av ved oppvarming.' },
  { id: 'AgNO3', formula: 'AgNO3', navn: 'sølvnitrat', trivial: ['lapis', 'helvetesstein'], cas: '7761-88-8', klasse: ['salt'], tetthet: 4.35, smp: 210, Hf: -124.4, aq: { stoich: { 'Ag+': 1, 'NO3-': 1 }, s: [[0, 122], [20, 216], [100, 733]] }, losning: { vanlige: [0.05, 0.1] }, former: ['krystaller'], ghs: ['GHS03', 'GHS05', 'GHS09'], H: ['H272', 'H314', 'H410'], signal: 'Fare', beskrivelse: 'Påviser halogenidioner. Gir svarte flekker på hud og klær.' },
  { id: 'BaCl2_2H2O', formula: 'BaCl2·2H2O', navn: 'bariumklorid-dihydrat', trivial: [], cas: '10326-27-9', klasse: ['salt'], tetthet: 3.1, Hf: -1456.9, aq: { stoich: { 'Ba+2': 1, 'Cl-': 2 }, h2o: 2, s: [[20, 35.8], [100, 59]] }, losning: { vanlige: [0.1, 0.5] }, former: ['krystaller'], ghs: ['GHS06'], H: ['H301', 'H332'], signal: 'Fare', beskrivelse: 'Påviser sulfationer.' },
  { id: 'Na2SO4', formula: 'Na2SO4', navn: 'natriumsulfat', trivial: ['glaubersalt'], klasse: ['salt'], tetthet: 2.7, Hf: -1387.1, aq: { stoich: { 'Na+': 2, 'SO4-2': 1 }, s: [[0, 4.9], [20, 19.5]] }, losning: { vanlige: [0.1, 1] }, former: ['pulver'], beskrivelse: 'Hvitt, lettløselig salt.' },
  { id: 'NaHCO3', formula: 'NaHCO3', navn: 'natriumhydrogenkarbonat', trivial: ['natron', 'bakepulver'], cas: '144-55-8', klasse: ['base', 'salt'], tetthet: 2.2, Hf: -950.8, aq: { stoich: { 'Na+': 1, 'H+': 1, 'CO3-2': 1 }, s: [[0, 6.9], [20, 9.6], [60, 16.4]] }, losning: { vanlige: [0.1, 0.5] }, former: ['pulver'], beskrivelse: 'Gir CO₂ med syrer. Brukes i baking.' },
  { id: 'KMnO4', formula: 'KMnO4', navn: 'kaliumpermanganat', trivial: ['kali'], cas: '7722-64-7', klasse: ['salt'], tetthet: 2.7, farge: '#3b1330', Hf: -837.2, aq: { stoich: { 'K+': 1, 'MnO4-': 1 }, s: [[0, 2.8], [20, 6.3], [60, 22]] }, losning: { vanlige: [0.02, 0.1] }, former: ['krystaller'], ghs: ['GHS03', 'GHS07', 'GHS05', 'GHS09'], H: ['H272', 'H302', 'H314', 'H410'], signal: 'Fare', beskrivelse: 'Sterkt oksidasjonsmiddel med intens fiolett farge i løsning.' },
  { id: 'Mg', formula: 'Mg', navn: 'magnesium', trivial: ['magnesiumbånd'], cas: '7439-95-4', klasse: ['metall'], tetthet: 1.74, smp: 650, kp: 1090, Hf: 0, farge: '#c9ccd0', metallisk: true, former: ['band', 'spon', 'pulver'], ghs: ['GHS02'], H: ['H228', 'H261'], signal: 'Fare', beskrivelse: 'Lett metall som brenner med blendende hvitt lys.' },
  { id: 'Zn', formula: 'Zn', navn: 'sink', trivial: [], cas: '7440-66-6', klasse: ['metall'], tetthet: 7.14, smp: 420, kp: 907, Hf: 0, farge: '#a9b0b5', metallisk: true, former: ['biter', 'strimmel', 'pulver'], beskrivelse: 'Uedelt metall. Gir hydrogengass med syre.' },
  { id: 'Cu', formula: 'Cu', navn: 'kobber', trivial: [], cas: '7440-50-8', klasse: ['metall'], tetthet: 8.96, smp: 1085, kp: 2562, Hf: 0, farge: '#c4703f', metallisk: true, former: ['strimmel', 'trad', 'spon'], beskrivelse: 'Rødlig, edelt metall som leder strøm godt.' },
  { id: 'CO2', formula: 'CO2', navn: 'karbondioksid', trivial: ['kullsyre'], cas: '124-38-9', klasse: ['gass'], fase: 'g', Hf: -393.5, ghs: ['GHS04'], H: ['H280'], signal: 'Advarsel', beskrivelse: 'Fargeløs gass som er tyngre enn luft.' },
];
export function fyllRegister(): void {
  for (const s of L) if (!substance.has(s.id)) {
    const x: Substance = { trivial: [], synonymer: [], fase: 's', former: [], ghs: [], farge: '#f2f2ef', paaHylla: true, ...s };
    SUBSTANCES.push(x); substance.set(x.id, x);
  }
}

export const FORSOK: Forsok[] = [
  { id: 'titrering', tittel: 'Titrering av saltsyre med natriumhydroksid', niva: 'kjemi1', tema: 'Syrer og baser', ingress: 'Finn konsentrasjonen i en ukjent saltsyreløsning med byrette og fenolftalein.', minutter: 40, vanskelighet: 2,
    hensikt: 'Å bestemme konsentrasjonen av saltsyre ved å titrere med natriumhydroksid av kjent konsentrasjon.',
    bakgrunn: ['Ved en titrering tilsettes en løsning med kjent konsentrasjon (titrator) til en løsning med ukjent konsentrasjon, helt til de to stoffene har reagert akkurat i forholdet reaksjonsligningen viser. Dette punktet kalles ekvivalenspunktet.', 'Saltsyre er en sterk syre og natriumhydroksid en sterk base. Da er pH 7 i ekvivalenspunktet, og pH stiger bratt mellom omtrent 4 og 10. Fenolftalein slår om fra fargeløs til rosa mellom 8,2 og 10,0 og passer derfor godt.'],
    utstyr: [{ type: 'byrette', navn: 'Byrette, 50 mL' }, { type: 'stativ', navn: 'Stativ med byretteklemme' }, { type: 'erlenmeyerkolbe', navn: 'Erlenmeyerkolbe, 250 mL' }, { type: 'pipette', navn: 'Helpipette, 25 mL' }, { type: 'drapeteller', navn: 'Dråpeteller' }],
    kjemikalier: [{ hva: { sub: 'HCl', mL: 25, M: 0.1 }, navn: 'Saltsyre, ukjent', mengde: '25,0 mL' }, { hva: { sub: 'NaOH', mL: 50, M: 0.1 }, navn: 'NaOH(aq), 0,100 mol/L', mengde: '50 mL' }, { hva: { sub: 'fenolftalein', drops: 3 }, navn: 'Fenolftalein', mengde: '3 dråper' }],
    hms: { tekst: ['Natriumhydroksid etser på øynene også i tynne løsninger. Skyll straks med vann i minst 15 minutter ved søl i øyet.'], vernebriller: true, hansker: true, avfall: 'Løsningene er nøytrale etter titreringen og kan helles i vasken med mye vann.' },
    oppsett: [{ a: 'ta-fram', type: 'erlenmeyerkolbe', id: 'kolbe1', storrelse: '250', at: [0, 0.1] }, { a: 'ta-fram', type: 'begerglass', id: 'beger1', storrelse: '100', at: [0.18, 0.05] }],
    steg: [
      { tekst: 'Mål opp 25,0 mL saltsyre med pipetten og ha den i erlenmeyerkolben.', tips: 'Skyll pipetten med litt av syra først, så blir den ikke fortynnet.', handlinger: [{ a: 'tilsett', til: 'kolbe1', hva: { sub: 'HCl', mL: 25, M: 0.1 } }], ferdig: { t: 'volum', obj: 'kolbe1', op: '>', mL: 24 } },
      { tekst: 'Tilsett 3 dråper fenolftalein.', observer: 'Løsningen er fortsatt fargeløs. Fenolftalein er fargeløs i sur løsning.', handlinger: [{ a: 'tilsett', til: 'kolbe1', hva: { sub: 'fenolftalein', drops: 3 } }] },
      { tekst: 'Tilsett 0,100 mol/L NaOH litt etter litt mens du svinger på kolben. Drypp langsomt når rosafargen begynner å henge igjen.', observer: 'Rosafargen forsvinner når du blander, men blir stadig lengre. En dråpe til slutt gir svak rosa som varer i 30 sekunder.', handlinger: [{ a: 'tilsett', til: 'kolbe1', hva: { sub: 'NaOH', mL: 25.1, M: 0.1 } }], ferdig: { t: 'pH', obj: 'kolbe1', op: '>', v: 8.5 } },
      { tekst: 'Les av volumet på byretta og noter det.', handlinger: [] },
    ],
    resultat: ['Forbruket er 25,0 mL. Stoffmengden NaOH er n = c · V = 0,100 mol/L · 0,0250 L = 2,50 · 10⁻³ mol. HCl og NaOH reagerer 1 : 1, så konsentrasjonen av saltsyra er 2,50 · 10⁻³ mol / 0,0250 L = 0,100 mol/L.'],
    ligninger: ['HCl(aq) + NaOH(aq) → NaCl(aq) + H₂O(l)', 'H₃O⁺(aq) + OH⁻(aq) → 2H₂O(l)'],
    sporsmal: [{ q: 'Hvorfor gjør det ingenting om du skyller ned dråper på kolbeveggen med destillert vann?', a: 'Vannet endrer volumet, men ikke stoffmengden syre i kolben. Det er stoffmengden som avgjør hvor mye base som trengs.' }, { q: 'Hva blir pH i ekvivalenspunktet hvis saltsyra byttes med eddiksyre?', a: 'Over 7, omtrent 8,7. Løsningen inneholder da natriumacetat, og acetation er en svak base.' }],
    feilkilder: ['Luftboble i byrettespissen når du starter.', 'Avlesning over eller under øyehøyde (parallaksefeil).'], relatert: ['kobbersulfat'] },
  { id: 'kobbersulfat', tittel: 'Krystallvann i kobbersulfat', niva: 'naturfag', tema: 'Salter og fellinger', ingress: 'Blått blir hvitt, og hvitt blir blått igjen.', minutter: 20, vanskelighet: 1, hensikt: 'Å vise at krystaller kan inneholde vann.', bakgrunn: ['CuSO₄·5H₂O er blått.'], utstyr: [{ type: 'digel', navn: 'Digel' }], kjemikalier: [{ hva: { sub: 'CuSO4_5H2O', g: 2 }, navn: 'Kobbersulfat', mengde: '2 g' }], hms: { tekst: ['Farlig ved svelging.'], vernebriller: true, avfall: 'Tungmetallavfall.' }, oppsett: [], steg: [{ tekst: 'Varm forsiktig.', handlinger: [] }], resultat: ['Fargen forsvinner.'], ligninger: ['CuSO₄·5H₂O(s) → CuSO₄(s) + 5H₂O(g)'], sporsmal: [] },
  { id: 'daniell', tittel: 'Daniellcellen', niva: 'kjemi2', tema: 'Redoks og elektrokjemi', ingress: 'Bygg et batteri av sink og kobber, og mål spenningen.', minutter: 45, vanskelighet: 3, hensikt: 'Å lage en galvanisk celle.', bakgrunn: ['Sink avgir elektroner lettere enn kobber.'], utstyr: [], kjemikalier: [], hms: { tekst: [], vernebriller: true, avfall: 'Tungmetallavfall.' }, oppsett: [], steg: [{ tekst: 'Koble.', handlinger: [] }], resultat: [], ligninger: [], sporsmal: [] },
];

export class AttrappRunner implements RunnerTjeneste {
  forsok: Forsok | null = null; modus: Modus | null = null; steg = 0; utfort: boolean[] = []; spiller = false; framdrift = 0; fart = 1;
  private w: World; private startet = -1;
  constructor(w: World) { this.w = w; }
  settOpp(f: Forsok): void { this.stopp(); this.w.clear(); for (const a of f.oppsett) this.w.do(a, { straks: true }); }
  start(f: Forsok, m: Modus): void { this.settOpp(f); this.forsok = f; this.modus = m; this.gaTil(0); this.spiller = m === 'demo'; }
  spill(): void { this.spiller = true; } pause(): void { this.spiller = false; }
  neste(): void { this.utfort[this.steg] = true; this.gaTil(this.steg + 1); } forrige(): void { this.gaTil(this.steg - 1); }
  gaTil(i: number): void { this.steg = Math.max(0, Math.min(this.forsok!.steg.length, i)); this.framdrift = 0; this.startet = -1; if (i === 0) this.utfort = []; }
  visSteg(): void { for (const a of this.forsok!.steg[this.steg].handlinger) this.w.do(a); this.utfort[this.steg] = true; }
  stopp(): void { this.forsok = null; this.modus = null; this.spiller = false; }
  steg_(dt: number): void {
    if (this.modus !== 'demo' || !this.spiller || !this.forsok || this.steg >= this.forsok.steg.length) return;
    if (this.startet !== this.steg) { this.startet = this.steg; for (const a of this.forsok.steg[this.steg].handlinger) this.w.do(a); }
    this.framdrift += (dt * this.fart) / 8; if (this.framdrift >= 1) this.neste();
  }
}
