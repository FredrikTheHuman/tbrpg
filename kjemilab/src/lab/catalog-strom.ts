/** Utstyret i gruppen «Elektrisitet»: kilder, brytere, motstander, lys, motor, magnetisme, og det som trengs til fri elektrokjemi. */
import { ANCHORS } from './anchors.ts';
import { ANCHORS_STROM } from './anchors-strom.ts';
import { sub } from './geom.ts';
import type { EquipmentDef, Kontroll, LabObject, Vec3 } from './types.ts';

const E = 'Elektrisitet' as const;
const PM = ['pluss', 'minus'], AB = ['a', 'b'];
const ank = (m: string, a: string): Vec3 => [...(ANCHORS[m]?.[a] ?? ANCHORS_STROM[m][a])] as Vec3;
const ny = (navn: string): Kontroll => ({ type: 'knapp', navn, action: (o: LabObject) => ({ a: 'nullstill', id: o.id }) });
const str = (...v: [string, string][]) => v.map(([id, navn]) => ({ id, navn }));

/** Kontaktene på det elektriske utstyret som står i catalog.ts. */
export const KONTAKTER: Record<string, string[]> = {
  multimeter: ['pluss', 'minus', 'pluss_ma', 'pluss_a'], stromforsyning: PM, lyspaere: PM, hoffmannapparat: PM, elektrode: ['klemme'],
};
/** Størrelsene lyspæra finnes i: merkespenning og merkestrøm. */
export const PAERER: Record<string, { V: number; A: number }> = { '2.5': { V: 2.5, A: 0.1 }, '6': { V: 6, A: 0.25 }, '12': { V: 12, A: 0.42 } };
export const PAERESTR = ['2.5', '6', '12'].map((id) => ({ id, navn: `${id.replace('.', ',')} V / ${String(PAERER[id].A).replace('.', ',')} A` }));

/** Formene elektrodene finnes i: flate per cm dybde (cm²), volum (cm³), halv bredde (m) og stoffet formen vanligvis er laget av. */
export const ELEKTRODEFORM: Record<string, { navn: string; omkrets?: number; volum?: number; bredde: number; /** Halve tykkelsen, m. Utelatt: rund, like tykk som den er bred. */ tykkelse?: number; sub?: string }> = {
  strimmel: { navn: 'Strimmel eller stang', bredde: 0.0075, tykkelse: 0.0005 },
  plate: { navn: 'Plate, 100 × 40 mm', omkrets: 8.2, volum: 4, bredde: 0.02, tykkelse: 0.0005 },
  spiker: { navn: 'Spiker, 100 × 4 mm', omkrets: 1.257, volum: 1.257, bredde: 0.002, sub: 'Fe' },
  galvanisert: { navn: 'Galvanisert spiker', omkrets: 1.257, volum: 1.257, bredde: 0.002, sub: 'Fe' },
  blyant: { navn: 'Blyantstift, 2 mm', omkrets: 0.628, volum: 0.314, bredde: 0.001, sub: 'C' },
  trad: { navn: 'Tråd, 1 mm', omkrets: 0.314, volum: 0.0785, bredde: 0.0005 },
  krok: { navn: 'Karbonstav på bøyd, isolert ledning', omkrets: 1.885, volum: 1.56, bredde: 0.003, sub: 'C' }, // peker opp fra bunnen av glasset
  nokkel: { navn: 'Nøkkel', omkrets: 3.2, volum: 1.5, bredde: 0.0115, tykkelse: 0.0011, sub: 'Ni' }, // forniklet låsnøkkel, 95 mm
};
/** Over denne strømtettheten vokser metallet ut som løse korn, og under halvparten av den blir det tett. A/cm² (kobber i surt sulfatbad uten omrøring: grensestrømmen er 30–40 mA/cm²). */
export const LOS = 0.036;
/** Sinklaget på en galvanisert spiker, mol: 50 µm · 12,6 cm² · 7,13 g/cm³ / 65,38 g/mol. */
export const SINKLAG = 6.9e-3;

/** Navn på ting brukeren leter etter, og hva man da får: 'sinkplate' → elektrode av sink, formen plate. */
export const VARIANTER: Record<string, { type: string; storrelse?: string; state?: Record<string, unknown> }> = {
  spiker: { type: 'elektrode', storrelse: 'spiker' }, jernspiker: { type: 'elektrode', storrelse: 'spiker' }, galvanisertspiker: { type: 'elektrode', storrelse: 'galvanisert' }, blyantstift: { type: 'elektrode', storrelse: 'blyant' },
  nokkel: { type: 'elektrode', storrelse: 'nokkel' }, dornokkel: { type: 'elektrode', storrelse: 'nokkel' }, lasnokkel: { type: 'elektrode', storrelse: 'nokkel' },
  sinkplate: { type: 'elektrode', storrelse: 'plate', state: { sub: 'Zn' } }, kobberplate: { type: 'elektrode', storrelse: 'plate', state: { sub: 'Cu' } }, blyplate: { type: 'elektrode', storrelse: 'plate', state: { sub: 'Pb' } },
  kobbertrad: { type: 'elektrode', storrelse: 'trad', state: { sub: 'Cu' } }, karbonstav: { type: 'elektrode', state: { sub: 'C' } }, grafittstav: { type: 'elektrode', state: { sub: 'C' } },
  ...Object.fromEntries(([['kobber', 'Cu'], ['sink', 'Zn'], ['jern', 'Fe'], ['magnesium', 'Mg'], ['aluminium', 'Al'], ['aluminiums', 'Al'], ['bly', 'Pb'], ['solv', 'Ag'], ['nikkel', 'Ni'], ['tinn', 'Sn'], ['karbon', 'C']] as const).map(([k, id]) => [k + 'strimmel', { type: 'elektrode', state: { sub: id } }])),
  sitron: { type: 'frukt', storrelse: 'sitron' }, appelsin: { type: 'frukt', storrelse: 'appelsin' }, eple: { type: 'frukt', storrelse: 'eple' }, potet: { type: 'frukt', storrelse: 'potet' },
};

export const LEDFARGER = ['rød', 'gul', 'grønn', 'blå', 'hvit'] as const;
const OHM: [string, string][] = [['1', '1 Ω'], ['10', '10 Ω'], ['22', '22 Ω'], ['47', '47 Ω'], ['100', '100 Ω'], ['220', '220 Ω'], ['330', '330 Ω'], ['470', '470 Ω'], ['1k', '1 kΩ'], ['2k2', '2,2 kΩ'], ['4k7', '4,7 kΩ'], ['10k', '10 kΩ']];
/** Motstandsverdien i ohm: '4k7' → 4700. */
export const ohm = (s: string): number => (s.includes('k') ? parseFloat(s.replace(/k(\d)/, '.$1').replace('k', '')) * 1000 : parseFloat(s));


export const STROMUTSTYR: EquipmentDef[] = [
  { id: 'batteri', navn: 'Batteri i holder', synonymer: ['battery', 'AA-batteri', 'flatt batteri', 'spenningskilde'], kategori: E, tags: ['strøm'], modell: 'batteri', kontakter: PM, radius: 0.04, hoyde: 0.035, masse: 40, slots: [],
    beskrivelse: 'Alkalisk batteri. Spenningen faller når det tappes for mye strøm, fordi batteriet har indre motstand, og etter hvert som det blir utladet.',
    storrelser: str(['1.5', '1,5 V (AA)'], ['4.5', '4,5 V'], ['9', '9 V']), state: { rest: 1, I: 0, U: 0, T: 20 }, kontroller: [ny('Nytt batteri')] },
  { id: 'motstand', navn: 'Motstand', synonymer: ['resistor', 'ohm', 'formotstand', 'seriemotstand'], kategori: E, tags: ['strøm'], modell: 'motstand', kontakter: AB, radius: 0.035, hoyde: 0.024, masse: 12, slots: [],
    beskrivelse: 'Begrenser strømmen: U = R · I. Fargeringene viser verdien. Tåler 2 W, blir varm og ryker hvis effekten blir mye større.',
    storrelser: str(...OHM), standard: '100', state: { I: 0, U: 0, T: 20, royk: 0, rok: false } },
  { id: 'skyvemotstand', navn: 'Skyvemotstand', synonymer: ['variabel motstand', 'reostat', 'potensiometer', 'rheostat'], kategori: E, tags: ['strøm'], modell: 'skyvemotstand', kontakter: ['a', 'b', 'loper'], radius: 0.1, hoyde: 0.07, masse: 350, slots: [],
    beskrivelse: '0–100 Ω. Koble til a og løperen for å regulere strømmen, eller til alle tre for å lage en spenningsdeler.', state: { andel: 0.5, I: 0, U: 0, T: 20, rok: false },
    kontroller: [{ type: 'skyver', felt: 'andel', navn: 'Løper', min: 0, max: 1, steg: 0.01 }] },
  { id: 'bryter', navn: 'Knivbryter', synonymer: ['bryter', 'switch', 'strømbryter'], kategori: E, tags: ['strøm'], modell: 'bryter', kontakter: AB, radius: 0.04, hoyde: 0.05, masse: 30, slots: [],
    beskrivelse: 'Slutter og bryter kretsen. Du ser selv når metallet har kontakt.', state: { pa: false, I: 0, U: 0 }, kontroller: [{ type: 'bryter', felt: 'pa', navn: 'Sluttet' }] },
  { id: 'trykknapp', navn: 'Trykknapp', synonymer: ['push button', 'knapp', 'ringeknapp'], kategori: E, tags: ['strøm'], modell: 'trykknapp', kontakter: AB, radius: 0.035, hoyde: 0.028, masse: 15, slots: [],
    beskrivelse: 'Slutter kretsen så lenge den holdes inne.', state: { pa: false, I: 0, U: 0 }, kontroller: [{ type: 'bryter', felt: 'pa', navn: 'Hold inne' }] },
  { id: 'vendebryter', navn: 'Vendebryter', synonymer: ['vender', 'trappebryter', 'toggle switch'], kategori: E, tags: ['strøm'], modell: 'vendebryter', kontakter: ['felles', 'a', 'b'], radius: 0.044, hoyde: 0.05, masse: 30, slots: [],
    beskrivelse: 'Kobler fellespunktet til a eller b. To vendebrytere kan styre samme lampe fra hvert sitt sted, som i en trapp.', state: { stilling: 'a', I: 0 },
    kontroller: [{ type: 'valg', felt: 'stilling', navn: 'Stilling', valg: str(['a', 'Kontakt a'], ['b', 'Kontakt b']) }] },
  { id: 'led', navn: 'Lysdiode (LED)', synonymer: ['led', 'lysdiode', 'diodelampe'], kategori: E, tags: ['strøm'], modell: 'led', kontakter: PM, radius: 0.035, hoyde: 0.034, masse: 10, slots: [],
    beskrivelse: 'Leder bare fra pluss til minus, og lyser først når spenningen er over terskelen (rød ca. 1,8 V, blå ca. 3 V). Må ha en motstand i serie så strømmen holder seg under 20–30 mA.',
    storrelser: LEDFARGER.map((f) => ({ id: f, navn: f[0].toUpperCase() + f.slice(1) })), state: { lys: 0, I: 0, U: 0, rok: false } },
  { id: 'diode', navn: 'Diode', synonymer: ['likeretter', 'silisiumdiode', '1N4007'], kategori: E, tags: ['strøm'], modell: 'diode', kontakter: PM, radius: 0.035, hoyde: 0.024, masse: 10, slots: [],
    beskrivelse: 'Slipper strømmen gjennom bare den ene veien, fra pluss til minus (streken). Spenningen over den er da ca. 0,7 V.', state: { I: 0, U: 0, T: 20, rok: false } },
  { id: 'elmotor', navn: 'Elektrisk motor', synonymer: ['motor', 'likestrømsmotor', 'dc motor', 'electric motor'], kategori: E, tags: ['strøm'], modell: 'elmotor', kontakter: PM, radius: 0.04, hoyde: 0.062, masse: 45,
    slots: [{ id: 'aksel', kind: 'på', navn: 'på akselen', accepts: ['propell'], pos: () => sub(ank('elmotor', 'aksel'), ank('propell', 'nav')) }],
    beskrivelse: 'Likestrømsmotor for 1,5–6 V. Går motsatt vei når polene byttes. Jo fortere den går, desto større motspenning lager den, og desto mindre strøm trekker den.', state: { rpm: 0, I: 0, U: 0, T: 20, rok: false } },
  { id: 'propell', navn: 'Propell', synonymer: ['propeller', 'vifte', 'vindmølle'], kategori: E, tags: ['propell'], modell: 'propell', radius: 0.05, hoyde: 0.012, masse: 3, slots: [],
    beskrivelse: 'Settes på motorakselen. Luftmotstanden bremser motoren, så strømmen øker.', state: { rpm: 0, luft: 0 } },
  { id: 'summer', navn: 'Summer', synonymer: ['buzzer', 'ringeklokke', 'pipelyd'], kategori: E, tags: ['strøm'], modell: 'summer', kontakter: PM, radius: 0.035, hoyde: 0.034, masse: 15, slots: [],
    beskrivelse: 'Gir en pipelyd når det går strøm fra pluss til minus. Virker fra 1,5 til 6 V.', state: { lyd: 0, hz: 0, I: 0, U: 0, rok: false } },
  { id: 'sikring', navn: 'Sikring', synonymer: ['fuse', 'smeltesikring'], kategori: E, tags: ['strøm'], modell: 'sikring', kontakter: AB, radius: 0.035, hoyde: 0.024, masse: 10, slots: [],
    beskrivelse: 'Tynn tråd som smelter og bryter kretsen når strømmen blir for stor. Jo større strøm, desto raskere går den.', storrelser: str(['0.5', '0,5 A'], ['1', '1 A'], ['2', '2 A']), standard: '1', state: { I: 0, U: 0, varme: 0, rok: false } },
  { id: 'kondensator', navn: 'Kondensator', synonymer: ['capacitor', 'elektrolyttkondensator', 'superkondensator'], kategori: E, tags: ['strøm'], modell: 'kondensator', kontakter: PM, radius: 0.035, hoyde: 0.045, masse: 15, slots: [],
    beskrivelse: 'Lagrer ladning: Q = C · U. Lades opp og ut med tidskonstanten R · C. Må ha riktig polaritet.', storrelser: str(['1000', '1000 µF / 16 V'], ['4700', '4700 µF / 16 V'], ['1F', '1 F / 5,5 V']), state: { uC: 0, U: 0, I: 0, ladning: 0, rok: false },
    kontroller: [ny('Lad ut')] },
  { id: 'spole', navn: 'Spole (elektromagnet)', synonymer: ['elektromagnet', 'coil', 'solenoid', 'spole'], kategori: E, tags: ['strøm'], modell: 'spole', kontakter: AB, radius: 0.055, hoyde: 0.075, masse: 260, slots: [],
    beskrivelse: 'Strømmen lager et magnetfelt. Med jernkjerne blir feltet mye sterkere, og spolen løfter binders. Snu strømmen, så bytter polene plass.', storrelser: str(['200', '200 vindinger'], ['600', '600 vindinger']), standard: '600',
    state: { kjerne: true, I: 0, U: 0, B: 0, binders: 0, T: 20, rok: false }, kontroller: [{ type: 'bryter', felt: 'kjerne', navn: 'Jernkjerne' }] },
  { id: 'kompass', navn: 'Kompass', synonymer: ['kompassnål', 'magnetnål', 'compass'], kategori: E, tags: ['måler'], modell: 'kompass', radius: 0.026, hoyde: 0.014, masse: 20, slots: [],
    beskrivelse: 'Nåla stiller seg etter magnetfeltet. Den slår ut nær en magnet, en spole eller en ledning med strøm, slik Ørsted oppdaget i 1820.', state: { vinkel: 0, vfart: 0 } },
  { id: 'solcelle', navn: 'Solcelle', synonymer: ['solcellepanel', 'solar cell', 'solpanel'], kategori: E, tags: ['strøm'], modell: 'solcelle', kontakter: PM, radius: 0.055, hoyde: 0.075, masse: 45, slots: [],
    beskrivelse: 'Fire celler i serie. Gir opptil 2,3 V og 150 mA i sterkt lys. Strømmen følger lyset, mens spenningen endrer seg lite.', state: { lys: 0.6, I: 0, U: 0 },
    kontroller: [{ type: 'skyver', felt: 'lys', navn: 'Lys', min: 0, max: 1, steg: 0.01 }] },
  { id: 'haandgenerator', navn: 'Håndgenerator', synonymer: ['sveivgenerator', 'dynamo', 'generator', 'hand crank generator'], kategori: E, tags: ['strøm'], modell: 'haandgenerator', kontakter: PM, radius: 0.07, hoyde: 0.09, masse: 220, slots: [],
    beskrivelse: 'Sveiv, og bevegelsen blir til elektrisk energi. Den er tyngre å sveive når den leverer mye strøm.', state: { fart: 0, I: 0, U: 0 },
    kontroller: [{ type: 'skyver', felt: 'fart', navn: 'Sveivfart', min: -3, max: 3, steg: 0.1, enhet: 'o/s' }] },
  { id: 'varmespiral', navn: 'Varmespiral', synonymer: ['dyppkoker', 'varmeelement', 'immersion heater', 'varmetråd'], kategori: E, tags: ['strøm', 'sonde'], modell: 'varmespiral', kontakter: AB, radius: 0.018, hoyde: 0.16, masse: 25, slots: [],
    beskrivelse: 'Motstandstråd på 5 Ω som varmer væsken den står i med effekten P = U · I. Slå aldri på strømmen før den er dekket av væske.', state: { I: 0, U: 0, T: 20, glod: 0, rok: false } },
  { id: 'ldr', navn: 'Lysfølsom motstand (LDR)', synonymer: ['LDR', 'fotomotstand', 'lyssensor', 'photoresistor'], kategori: E, tags: ['strøm'], modell: 'ldr', kontakter: AB, radius: 0.035, hoyde: 0.026, masse: 10, slots: [],
    beskrivelse: 'Motstanden er stor i mørket og liten i lys. Brukes i lysstyrte brytere.', state: { lys: 0.5, R: 1000, I: 0, U: 0 }, kontroller: [{ type: 'skyver', felt: 'lys', navn: 'Lys', min: 0, max: 1, steg: 0.01 }] },
  { id: 'termistor', navn: 'Termistor (NTC)', synonymer: ['NTC', 'temperaturfølsom motstand', 'thermistor'], kategori: E, tags: ['strøm', 'sonde'], modell: 'termistor', kontakter: AB, radius: 0.01, hoyde: 0.16, masse: 8, slots: [],
    beskrivelse: 'Halvleder der motstanden synker når temperaturen stiger. 1 kΩ ved 25 °C. Sett den ned i varmt eller kaldt vann og mål motstanden.', state: { R: 1190, T: 20, I: 0, U: 0 } },
  { id: 'binders', navn: 'Skål med binders', synonymer: ['binders', 'paper clips', 'jernbiter'], kategori: E, tags: ['holder', 'flatbunn'], modell: 'binders', radius: 0.035, hoyde: 0.016, masse: 45, slots: [],
    beskrivelse: 'Tell hvor mange binders elektromagneten klarer å løfte.', state: { antall: 40 } },
  { id: 'frukt', navn: 'Frukt eller potet', synonymer: ['sitronbatteri', 'potetbatteri', 'fruktbatteri', 'lemon battery'], kategori: E, tags: ['flatbunn'], modell: 'frukt', kapasitet: 80, radius: 0.042, hoyde: 0.06, masse: 45,
    beskrivelse: 'Saften inneholder syre og ioner og leder strøm. Med en sinkspiker og en kobberbit blir det et batteri på nesten 1 V.', storrelser: str(['sitron', 'Sitron'], ['appelsin', 'Appelsin'], ['eple', 'Eple'], ['potet', 'Potet']), state: {},
    slots: [{ id: 'i', kind: 'i', navn: 'stukket ned i', accepts: ['elektrode'], max: 4, // spissen 3,5 cm ned i frukten
      pos: (_o, b) => { const n = (b?.state._nr as number) ?? 0, h = ank('frukt', n % 2 ? 'hull2' : 'hull1'); return [h[0], h[1] - 0.035, h[2] + (n > 1 ? 0.012 : 0)]; } }] },
  { id: 'elektrodeholder', navn: 'Elektrodeholder', synonymer: ['elektrodelokk', 'lokk med elektroder', 'electrode holder'], kategori: E, tags: ['skive'], modell: 'elektrodeholder', radius: 0.052, hoyde: 0.022, masse: 30,
    beskrivelse: 'Lokk til begerglass med to klemmer. Holder elektrodene fra hverandre og i samme dybde.', state: { dybde: 0.075 },
    slots: (['a', 'b'] as const).map((id) => ({ id, kind: 'klemme' as const, navn: id === 'a' ? 'i venstre klemme' : 'i høyre klemme', accepts: ['elektrode'],
      pos: (o: LabObject) => { const p = ank('elektrodeholder', id); return [p[0], p[1] - Math.min(o.state.dybde as number, (o.state.maks as number) ?? 1), p[2]] as Vec3; } })),
    kontroller: [{ type: 'skyver', felt: 'dybde', navn: 'Dybde under lokket', min: 0.01, max: 0.09, steg: 0.002, enhet: 'm' }] },
];

/** Bestemt form til setninger. */
export const BESTEMT_STROM: Record<string, string> = {
  batteri: 'batteriet', motstand: 'motstanden', skyvemotstand: 'skyvemotstanden', bryter: 'bryteren', trykknapp: 'trykknappen', vendebryter: 'vendebryteren', led: 'lysdioden', diode: 'dioden', elmotor: 'motoren', propell: 'propellen',
  summer: 'summeren', sikring: 'sikringen', kondensator: 'kondensatoren', spole: 'spolen', kompass: 'kompasset', solcelle: 'solcella', haandgenerator: 'håndgeneratoren', varmespiral: 'varmespiralen', ldr: 'fotomotstanden',
  termistor: 'termistoren', binders: 'skåla med binders', frukt: 'frukten', elektrodeholder: 'elektrodeholderen',
};

/** Saften i frukten. Sitron: ca. 5 % sitronsyre og 1,4 g kalium per kg. Potet: nær nøytral, mest kalium og litt askorbinsyre. */
export const SAFT: Record<string, { navn: string; mL: number; syre: [string, number][]; KCl: number }> = {
  sitron: { navn: 'sitronen', mL: 45, syre: [['sitronsyre', 0.27]], KCl: 0.035 },
  appelsin: { navn: 'appelsinen', mL: 60, syre: [['sitronsyre', 0.05]], KCl: 0.045 },
  eple: { navn: 'eplet', mL: 60, syre: [['eplesyre', 0.045]], KCl: 0.028 },
  potet: { navn: 'poteten', mL: 60, syre: [['sitronsyre', 0.003]], KCl: 0.1 },
};
