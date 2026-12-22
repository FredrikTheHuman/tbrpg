/** Karbid, hydrider, nitrider og silisid. Kilder og regler: se uorganisk.ts. */
import type { Substance } from '../../types.ts';

export const BINAERE: Substance[] = [
  {
    id: 'CaC2', formula: 'CaC2', navn: 'kalsiumkarbid', cas: '75-20-7', fase: 's', klasse: ['salt'],
    trivial: ['karbid'], synonymer: ['calcium carbide', 'carbide'], tetthet: 2.22, smp: 2160, Hf: -59.8, Cp: 62.7, farge: '#6f6a66', former: ['biter'],
    flammefarge: { hex: '#e8552a', navn: 'teglrød' }, ghs: ['GHS02', 'GHS05', 'GHS07'], H: ['H260', 'H315', 'H318', 'H335'], signal: 'Fare',
    beskrivelse: 'Gråbrune biter som gir brennbar etyn (acetylen) med vann. Ble tidligere brukt i karbidlamper. Lukten skyldes spor av fosfin.', paaHylla: true,
  },
  {
    id: 'CaH2', formula: 'CaH2', navn: 'kalsiumhydrid', cas: '7789-78-8', fase: 's', klasse: ['salt', 'base'],
    trivial: [], synonymer: ['calcium hydride'], tetthet: 1.7, smp: 1000, Hf: -181.5, Cp: 41, dHfus: 6.7, farge: '#d6d4cf', former: ['granulat', 'pulver'],
    flammefarge: { hex: '#e8552a', navn: 'teglrød' }, ghs: ['GHS02'], H: ['H260'], signal: 'Fare',
    beskrivelse: 'Gråhvitt pulver som reagerer kraftig med vann og gir hydrogen. Brukes til å tørke organiske løsemidler.', paaHylla: true,
  },
  {
    id: 'NaH', formula: 'NaH', navn: 'natriumhydrid', cas: '7646-69-7', fase: 's', klasse: ['salt', 'base'],
    trivial: [], synonymer: ['sodium hydride'], tetthet: 1.39, Hf: -56.3, Cp: 36.4, dHfus: 26, farge: '#d9d7d2', former: ['pulver'],
    flammefarge: { hex: '#ffb020', navn: 'gul' }, ghs: ['GHS02'], H: ['H260'], signal: 'Fare',
    beskrivelse: 'Grått pulver som reagerer voldsomt med vann og gir hydrogen. Leveres i mineralolje.', paaHylla: false,
  },
  {
    id: 'Mg3N2', formula: 'Mg3N2', navn: 'magnesiumnitrid', cas: '12057-71-5', fase: 's', klasse: ['salt'],
    trivial: [], synonymer: ['magnesium nitride'], tetthet: 2.71, Hf: -461.1, farge: '#c9c79a', former: ['pulver'],
    ghs: ['GHS07'], H: ['H315', 'H319', 'H335'], signal: 'Advarsel',
    beskrivelse: 'Gulgrønt pulver som dannes sammen med oksidet når magnesium brenner i luft. Gir ammoniakk med vann.', paaHylla: true,
  },
  {
    id: 'Li3N', formula: 'Li3N', navn: 'litiumnitrid', cas: '26134-62-3', fase: 's', klasse: ['salt'],
    trivial: [], synonymer: ['lithium nitride'], tetthet: 1.27, smp: 813, Hf: -164.6, farge: '#5a2230', former: ['pulver'],
    flammefarge: { hex: '#e0173f', navn: 'karminrød' }, ghs: ['GHS02', 'GHS05'], H: ['H260', 'H314'], signal: 'Fare',
    beskrivelse: 'Rødbrunt stoff som dannes når litium ligger i luft; det eneste alkalimetallet som reagerer med nitrogen ved romtemperatur.', paaHylla: false,
  },
  {
    id: 'Mg2Si', formula: 'Mg2Si', navn: 'magnesiumsilisid', cas: '22831-39-6', fase: 's', klasse: ['salt'],
    trivial: [], synonymer: ['magnesium silicide'], tetthet: 1.99, smp: 1102, Hf: -77.8, farge: '#4c5560', former: ['pulver'],
    ghs: ['GHS02'], H: ['H261'], signal: 'Advarsel',
    beskrivelse: 'Gråblått biprodukt når sand reduseres med magnesium. Gir silan med syre, og gassen antennes av seg selv i luft.', paaHylla: false,
  },
];
