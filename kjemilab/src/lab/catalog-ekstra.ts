/** Utstyret i utstyr-ekstra.glb: smeltepunkt, fotosyntese, energi i mat, dryppebrett, ledningsevne i metall, tørking, analysevekt og TLC-kammer. */
import { ANCHORS_EKSTRA } from './anchors-ekstra.ts';
import { qMul, qX, qZ } from './geom.ts';
import { avrund, volumeAt, type GlassProfile } from './profiles.ts';
import type { EquipmentDef, Kontroll, LabObject, SlotDef, Tag, Vec3 } from './types.ts';

const ank = (m: string, a: string): Vec3 => [...ANCHORS_EKSTRA[m][a]] as Vec3;
const str = (...v: [string, string][]) => v.map(([id, navn]) => ({ id, navn }));

/** Hornblad i handelen heter ofte noe annet. Vasspest er forbudt å omsette i Norge, så den er bare et søkeord. */
export const VARIANTER_EKSTRA: Record<string, { type: string; storrelse?: string; state?: Record<string, unknown> }> = {
  peanott: { type: 'mat', storrelse: 'peanott' }, peanutt: { type: 'mat', storrelse: 'peanott' }, cashewnott: { type: 'mat', storrelse: 'cashewnott' }, cashew: { type: 'mat', storrelse: 'cashewnott' }, nott: { type: 'mat', storrelse: 'cashewnott' },
  potetgull: { type: 'mat', storrelse: 'potetgull' }, potetgullflak: { type: 'mat', storrelse: 'potetgull' }, knekkebrod: { type: 'mat', storrelse: 'knekkebrod' }, knekkebrodbit: { type: 'mat', storrelse: 'knekkebrod' },
};

/** Maten: masse (g) med det som blir igjen som kull og aske, og navnet i bestemt form. `brenselG` starter på masse − rest. */
export const MAT: Record<string, { navn: string; bestemt: string; g: number; restG: number }> = {
  cashewnott: { navn: 'Halv cashewnøtt', bestemt: 'cashewnøtta', g: 0.5, restG: 0.05 },
  peanott: { navn: 'Peanøtt', bestemt: 'peanøtta', g: 0.65, restG: 0.065 },
  potetgull: { navn: 'Potetgullflak', bestemt: 'potetgullflaket', g: 1.7, restG: 0.17 },
  knekkebrod: { navn: 'Bit av knekkebrød', bestemt: 'knekkebrødbiten', g: 1.6, restG: 0.2 },
};
/** Det brennbare i en bit fra starten av, g. */
export const brennbart = (storrelse?: string): number => { const m = MAT[storrelse ?? 'cashewnott'] ?? MAT.cashewnott; return +(m.g - m.restG).toFixed(3); };

/** Brønnene i dryppebrettet: 21 mm vide og 7 mm dype, 1,3 mL til kanten. Halvkuleform, i glassert porselen. */
const bronn = ((): GlassProfile => {
  const inner = avrund([[0, 0.055], [0.62, 0.17, 1.2], [1.01, 0.6, 1.4], [1.045, 0.73]]), outer = avrund([[0, 0], [0.64, 0.115], [1.035, 0.57], [1.075, 0.73]]); // like innenfor kanten på brettet
  return { inner, outer, height: 0.75, capacity: 1, material: 'porselen' };
})();
/** TLC-kammer: rett glass med flat bunn, 62 mm lysning og 105 mm høyt, slipt øverst for lokket. */
const kammer = ((): GlassProfile => {
  const inner = avrund([[0, 0.3], [3.1, 0.32, 0.35], [3.1, 10.46]]), outer = avrund([[0, 0.1], [2.9, 0.06], [3.05, 0, 0.1], [3.42, 0, 0.3], [3.42, 10.4, 0.06], [3.36, 10.48]]);
  return { inner, outer, height: 10.5, capacity: volumeAt(inner, 10.4), material: 'glass' };
})();

export interface Felles {
  PA_FLATE: Tag[]; velter: NonNullable<SlotDef['krav']>; iSpor: SlotDef; tennKnapp: Kontroll; metaller: { id: string; navn: string; tetthet: number }[];
  /** Flere ting side om side rundt et punkt. */ radPaa(slot: string, senter: (o: LabObject) => Vec3): SlotDef['pos'];
  hoyde(o: LabObject): number; radius(o: LabObject): number; /** Ligger når den settes fra seg. */ ligger(o: LabObject): boolean; navn(o: LabObject): string;
}

/** Høyden mellom ristene i tørkeskapet, og plassen under lokket i eksikkatoren. */
const FRI = { torkeskap: 0.078, eksikkator: 0.058 };

/** catalog.ts sender med det som er felles for sporene, så filene ikke må importere hverandre. */
export function lagEkstra(h: Felles): { katalog: EquipmentDef[]; skjult: EquipmentDef[] } {
  const hylle = (i: 1 | 2): SlotDef => ({
    id: `hylle${i}`, kind: 'på', navn: i === 1 ? 'på nederste hylle i' : 'på øverste hylle i', accepts: ['beholder', 'skål', 'digel', 'skive', 'papir', 'plante'], max: 3, bredde: 0.19, pos: h.radPaa(`hylle${i}`, () => ank('torkeskap', `hylle${i}`)),
    stengt: (o) => (o.state.dor ? null : 'Åpne døra på tørkeskapet først.'),
    krav: (o, b) => (h.hoyde(b) > FRI.torkeskap ? `${h.navn(b)} er for høy til hyllene i tørkeskapet.` : h.velter(o, b)),
  });
  const katalog: EquipmentDef[] = [
    // ---- smeltepunkt
    { id: 'smeltepunktapparat', navn: 'Smeltepunktapparat', synonymer: ['smeltepunktsapparat', 'melting point apparatus', 'smeltepunktmåler', 'smp-apparat'], kategori: 'Måling', tags: ['måler'], modell: 'smeltepunktapparat', radius: 0.1, hoyde: 0.13, masse: 1900,
      beskrivelse: 'Varmer opp til tre kapillarrør samtidig, og du ser stoffet gjennom lupa. Still inn starttemperaturen omtrent 15 °C under ventet smeltepunkt og varm 1–2 °C per minutt det siste stykket. Et rent stoff smelter innenfor 1–2 grader, et urent smelter lavere og over et bredere område.',
      state: { pa: false, T: 20, start: 100, fart: '2', kjor: false },
      kontroller: [{ type: 'bryter', felt: 'pa', navn: 'På' }, { type: 'skyver', felt: 'start', navn: 'Starttemperatur', min: 30, max: 300, steg: 5, enhet: '°C' },
        { type: 'valg', felt: 'fart', navn: 'Oppvarmingsfart', valg: str(['1', '1 °C per minutt'], ['2', '2 °C per minutt'], ['5', '5 °C per minutt'], ['10', '10 °C per minutt']) }, { type: 'bryter', felt: 'kjor', navn: 'Start oppvarmingen' }],
      slots: [1, 2, 3].map((i) => ({ id: `ror${i}`, kind: 'på' as const, navn: `i hull ${i} på`, accepts: ['kapillar'] as Tag[], pos: () => ank('smeltepunktapparat', `ror${i}`) })) },
    { id: 'kapillarror', navn: 'Kapillarrør', synonymer: ['kapillar', 'smeltepunktsrør', 'capillary tube', 'kapillarrør til smeltepunkt'], kategori: 'Måling', tags: ['kapillar'], modell: 'kapillarror', radius: 0.01, hoyde: 0.1, masse: 0.2, kapasitet: 0.1, slots: [],
      beskrivelse: 'Tynt glassrør som er smeltet igjen i den ene enden. Bank 2–4 mm tørt, finknust stoff ned i bunnen og sett røret i smeltepunktapparatet.', state: {} },

    // ---- fotosyntese
    { id: 'vannplante', navn: 'Kvist av hornblad', synonymer: ['hornblad', 'vannplante', 'vasspest', 'akvarieplante', 'ceratophyllum', 'elodea', 'vannpest'], kategori: 'Annet', tags: ['plante'], modell: 'vannplante', radius: 0.015, hoyde: 0.072, masse: 1, slots: [],
      beskrivelse: 'Et friskt skudd på 7 cm og 1,0 g. I lys kommer det oksygenbobler fra snittflaten, som skal peke opp. Vasspest er en fremmed art som det er forbudt å selge i Norge, så bruk hornblad fra akvariebutikken.', state: { bobler: 0, helse: 1 } },
    { id: 'foliehylse', navn: 'Hylse av aluminiumsfolie', synonymer: ['foliehylse', 'aluminiumsfolie', 'folie', 'mørkerør', 'alufolie', 'tinfoil'], kategori: 'Annet', tags: ['hylse'], modell: 'foliehylse', radius: 0.012, hoyde: 0.14, masse: 0.9, slots: [],
      beskrivelse: 'Settes rundt et reagensrør på 16 × 160 mm så det ikke slipper inn lys.' },
    { id: 'plantelampe', navn: 'Plantelampe', synonymer: ['arbeidslampe', 'vekstlys', 'lampe', 'led-lampe', 'grow light', 'desk lamp', 'lyskaster'], kategori: 'Annet', tags: [], modell: 'plantelampe', radius: 0.1, hoyde: 0.22, masse: 1400, slots: [],
      beskrivelse: 'Hvit LED-lampe på fot. Lyset som treffer planten, avtar med avstanden: dobbelt så langt unna gir omtrent en firedel så mye lys. Still styrken med dimmeren, eller flytt lampa.', state: { pa: false, lysstyrke: 1, retning: 'hoyre' },
      kontroller: [{ type: 'bryter', felt: 'pa', navn: 'På' }, { type: 'skyver', felt: 'lysstyrke', navn: 'Lysstyrke', min: 0.05, max: 1, steg: 0.05 }, { type: 'valg', felt: 'retning', navn: 'Lyser mot', valg: str(['hoyre', 'Høyre'], ['venstre', 'Venstre']) }] },

    // ---- energi i mat
    { id: 'matholder', navn: 'Nål i kork', synonymer: ['nøtteholder', 'nåleholder', 'korkholder', 'holder til nøtt', 'matholder', 'needle in cork'], kategori: 'Varme', tags: ['varmekilde', 'holder', 'flatbunn'], modell: 'matholder', radius: 0.035, hoyde: 0.063, masse: 6.2,
      beskrivelse: 'Holder nøtta eller potetgullet mens det brenner. Folieskåla tar imot aske og fett. Vei hele holderen med maten på, før og etter.',
      slots: [{ id: 'naal', kind: 'på', navn: 'på nåla', accepts: ['mat'], pos: () => ank('matholder', 'naal') }] },
    { id: 'mat', navn: 'Mat å brenne', synonymer: ['nøtt', 'nut', 'crisps', 'chips', 'crispbread', 'matbit'], kategori: 'Varme', tags: ['mat', 'lys'], modell: 'mat', radius: 0.025, hoyde: 0.014, slots: [],
      beskrivelse: 'Fett og karbohydrater brenner med gul, sotende flamme. Sett biten på nåla, tenn på, og varm vann med flammen for å måle energiinnholdet.', storrelser: Object.entries(MAT).map(([id, m]) => ({ id, navn: m.navn })), standard: 'cashewnott',
      masse: (o) => (MAT[o.storrelse ?? 'cashewnott'] ?? MAT.cashewnott).restG, state: { tent: false, glor: false }, kontroller: [h.tennKnapp] },

    // ---- små prøver
    { id: 'dryppebrett', navn: 'Dryppebrett', synonymer: ['dråpebrett', 'brønnbrett', 'spot plate', 'spotting tile', 'dryppeplate', 'prøvebrett'], kategori: 'Glass', tags: ['flatbunn'], modell: 'dryppebrett', radius: 0.07, hoyde: 0.0135, masse: 185, bronner: { type: 'dryppbronn', antall: 12 },
      beskrivelse: 'Hvit porselensplate med 12 brønner på 1 mL. Fin til å se farger og bunnfall av noen få dråper, og til å sammenligne mange prøver samtidig. Brønnene er nummerert fra venstre, bakerste rad først.',
      slots: Array.from({ length: 12 }, (_, i) => ({ id: `bronn${i + 1}`, kind: 'på' as const, accepts: [], pos: () => ank('dryppebrett', `bronn${i + 1}`) })) }, // tar bare brønnene som lages sammen med brettet
    { id: 'metallstrimmel', navn: 'Metallstrimmel med to kontakter', synonymer: ['metallstrimmel', 'metallbånd', 'ledningsevneprøve', 'metal strip', 'kobberstrimmel', 'aluminiumsstrimmel'], kategori: 'Elektrisitet', tags: ['strøm'], modell: 'metallstrimmel', kontakter: ['a', 'b'], radius: 0.065, hoyde: 0.034, slots: [],
      beskrivelse: 'Strimmel på 100 × 15 × 1 mm spent fast mellom to polskruer, 67 mm fra hverandre. Alle metaller leder strøm så godt at motstanden er langt under en ohm. Grafitt leder dårligere.', masse: (o) => 46 + 1.5 * (h.metaller.find((m) => m.id === o.state.sub)?.tetthet ?? 8),
      state: { sub: 'Cu', I: 0, U: 0 }, kontroller: [{ type: 'valg', felt: 'sub', navn: 'Metall', valg: h.metaller.map(({ id, navn }) => ({ id, navn })) }] },

    // ---- tørking og veiing
    { id: 'torkeskap', navn: 'Tørkeskap', synonymer: ['varmeskap', 'tørkeovn', 'drying oven', 'inkubator', 'ovn'], kategori: 'Varme', tags: [], modell: 'torkeskap', radius: 0.17, hoyde: 0.33, masse: 21000, slots: [hylle(1), hylle(2)],
      beskrivelse: 'Varmeskap med vifte, 40–200 °C. Tørk krystaller og filterpapir ved 50–110 °C til massen ikke endrer seg lenger. Velg en temperatur godt under smeltepunktet til stoffet.', state: { pa: false, mal: 105, T: 20, dor: false },
      kontroller: [{ type: 'bryter', felt: 'pa', navn: 'På' }, { type: 'skyver', felt: 'mal', navn: 'Temperatur', min: 40, max: 200, steg: 5, enhet: '°C' }, { type: 'bryter', felt: 'dor', navn: 'Åpen dør' }] },
    { id: 'eksikkator', navn: 'Eksikkator', synonymer: ['ekskikator', 'eksikator', 'desiccator', 'tørkekar', 'silikagel'], kategori: 'Separasjon', tags: [], modell: 'eksikkator', radius: 0.093, hoyde: 0.19, masse: 2600,
      beskrivelse: 'Tett glasskar med silikagel under en porselensplate. Varme digler og skåler avkjøles her uten å trekke til seg fuktighet fra lufta. Silikagelen er oransje når den er tørr og grønn når den er brukt opp.', state: { lokk: true, torkemiddel: 1 },
      kontroller: [{ type: 'bryter', felt: 'lokk', navn: 'Lokk på' }],
      slots: [{ id: 'plate', kind: 'på', navn: 'på porselensplata i', accepts: ['skål', 'digel', 'skive', 'papir'], max: 3, bredde: 0.13, pos: h.radPaa('plate', () => ank('eksikkator', 'plate')),
        stengt: (o) => (o.state.lokk ? 'Skyv av lokket på eksikkatoren først.' : null),
        krav: (o, b) => (h.hoyde(b) > FRI.eksikkator || h.radius(b) > 0.062 ? `${h.navn(b)} er for stor til eksikkatoren.` : h.velter(o, b)) }] },
    { id: 'analysevekt', navn: 'Analysevekt', synonymer: ['presisjonsvekt', 'milligramvekt', 'analytical balance', 'vekt med vindskjold'], kategori: 'Måling', tags: ['måler'], modell: 'analysevekt', radius: 0.16, hoyde: 0.29, masse: 6200,
      beskrivelse: 'Viser 0,001 g og tåler 220 g. Vindskjoldet holder trekk unna. Åpne skyvedøra når du skal sette noe inn, og lukk den før du leser av.', state: { tara: 0, vis: 0, dor: false },
      slots: [{ id: 'skal', kind: 'på', navn: 'på vekta', accepts: h.PA_FLATE.concat('varmekilde'), max: 2, bredde: 0.1, pos: h.radPaa('skal', () => ank('analysevekt', 'skal')),
        stengt: (o) => (o.state.dor ? null : 'Åpne døra i vindskjoldet først.'),
        krav: (o, b) => (h.hoyde(b) > (h.ligger(b) ? 0.23 : 0.19) || h.radius(b) > 0.07 ? `${h.navn(b)} er for stor til vindskjoldet. Bruk den vanlige vekta.` : h.velter(o, b)) }],
      kontroller: [{ type: 'bryter', felt: 'dor', navn: 'Åpen dør' }, { type: 'knapp', navn: 'Nullstill', action: (o) => ({ a: 'nullstill', id: o.id }) }] },

    // ---- kromatografi
    { id: 'tlckammer', navn: 'TLC-kammer', synonymer: ['tlc-kammer', 'fremkallingskammer', 'kromatografikammer', 'tlc chamber', 'utviklingskar', 'kromatografikar'], kategori: 'Separasjon', tags: ['beholder', 'åpen', 'flatbunn'], radius: 0.035, hoyde: 0.105, masse: 210, profil: () => kammer, lokkmodell: 'tlclokk',
      beskrivelse: 'Rett glass med slipt lokk. Ha i 5 mm løpemiddel, sett plata nedi og legg på lokket, så lufta blir mettet med damp og løpemidlet stiger jevnt.', state: { lokk: true }, kontroller: [{ type: 'bryter', felt: 'lokk', navn: 'Lokk på' }],
      slots: [{ ...h.iSpor, stengt: (o) => (o.state.lokk ? 'Ta av lokket på TLC-kammeret først.' : null) }] },
  ];
  const skjult: EquipmentDef[] = [
    { id: 'dryppbronn', navn: 'Brønn i dryppebrettet', bestemt: 'brønnen', synonymer: [], kategori: 'Glass', tags: ['beholder', 'åpen', 'skål'], beskrivelse: 'Brønn på 1 mL i dryppebrettet.', profil: () => bronn, radius: 0.011, hoyde: 0.0075, masse: 0, slots: [{ ...h.iSpor, accepts: ['papir', 'verktøy', 'sonde'], max: 1 }] },
  ];
  return { katalog, skjult };
}

/** Under UV-lampa: plata ligger flatt med sjiktet opp, på langs under røret. */
export const underLampa: SlotDef = {
  id: 'under', kind: 'på', navn: 'under UV-lampa', accepts: ['papir'], pos: () => [-0.04, 0.0006, 0], quat: () => qMul(qX(-Math.PI / 2), qZ(-Math.PI / 2)),
};

/** Bestemt form til setninger. */
export const BESTEMT_EKSTRA: Record<string, string> = {
  smeltepunktapparat: 'smeltepunktapparatet', kapillarror: 'kapillarrøret', vannplante: 'hornbladet', foliehylse: 'foliehylsa', plantelampe: 'plantelampa', matholder: 'nåla i korken', mat: 'maten', dryppebrett: 'dryppebrettet', metallstrimmel: 'metallstrimmelen',
  torkeskap: 'tørkeskapet', eksikkator: 'eksikkatoren', analysevekt: 'analysevekta', tlckammer: 'TLC-kammeret', dryppbronn: 'brønnen',
};
