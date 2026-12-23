/** Utstyret i utstyr-fag.glb: leirtrekant, hel propp, reagensrørklype, kolbeklemme, laboratorieløft, blyant og linjal, og de små fullpipettene og den lange pinsetten. */
import { ANCHORS_FAG } from './anchors-fag.ts';
import type { GlassProfile } from './profiles.ts';
import type { EquipmentDef, LabObject, SlotDef, Tag, Vec3 } from './types.ts';

const ank = (m: string, a: string): Vec3 => [...ANCHORS_FAG[m][a]] as Vec3;

// ---------------------------------------------------------------- mål som laben og grafikken deler

/** Laboratorieløftet, m: høyden modellen er bygd i, ytterstillingene, lengden på armene og høyden fra plata til ledden innerst på den. */
export const LOFT = { modell: 0.15, min: 0.06, maks: 0.25, arm: 0.132, lag: 0.011 } as const;
/** Vinkelen armene står i når plata er `h` over benken: to kryss oppå hverandre. */
export const loftvinkel = (h: number): number => Math.asin(Math.min(1, Math.max(0, (h - 2 * LOFT.lag) / 2 / LOFT.arm)));

/** Papirarket, A5 på tvers, m. `topp` er høyden på oversiden over det arket ligger på: lavere enn skyggen under et glass, som ligger 0,4 mm oppe. */
export const ARK = { b: 0.21, d: 0.148, topp: 0.0002 } as const;

/** Åpningen hver propp er laget til, m. */
const PROPP: Record<string, number> = { reagensror: 0.015, malekolbe: 0.0185, flaske: 0.024, kolbe: 0.0325 };
/** Diameteren midt på proppen og høyden, m, for en propp som passer i åpningen `d` (m, eller navnet på størrelsen). Vide propper er også høyere. */
export const proppMaal = (d?: number | string | null): { d: number; h: number } => { const x = typeof d === 'number' ? d : PROPP[d ?? ''] ?? PROPP.kolbe; return { d: x, h: 0.0135 + 0.5 * x }; };
/** Størrelsen som passer best i en åpning. */
export const proppTil = (d: number): string => Object.keys(PROPP).reduce((a, b) => (Math.abs(PROPP[b] - d) < Math.abs(PROPP[a] - d) ? b : a));

/** Verneskjoldet av klar plast, m: bredde, høyde på plata over benken, og hvor dype føttene er. */
export const SKJERM = { b: 0.34, h: 0.4, d: 0.13, t: 0.004 } as const;
/** Dotten i en åpning, m: hvor langt den stikker ned, og hvor høyt den står opp. */
export const DOTT = { ned: 0.017, opp: 0.009 } as const;

/** Rørene i leirtrekanten: avstanden fra midten til aksen, og radien, cm. */
const LEIRE = { D: 2.1, R: 0.46 };
/** Hvor høyt over undersiden av leirtrekanten bunnen av digelen havner, m. Rørene bærer den der veggen er like vid som plassen mellom dem. */
export function digelITrekant(p: GlassProfile): number {
  const O = [...p.outer].sort((a, b) => a[1] - b[1]); let y = 0;
  for (let i = 1; i < O.length; i++) for (let k = 0; k <= 12; k++) {
    const t = k / 12, r = O[i - 1][0] + (O[i][0] - O[i - 1][0]) * t, h = O[i - 1][1] + (O[i][1] - O[i - 1][1]) * t, dx = LEIRE.D - r;
    if (dx < LEIRE.R) y = Math.max(y, Math.sqrt(Math.max(0, LEIRE.R ** 2 - Math.max(0, dx) ** 2)) - h);
  }
  return ank('leirtrekant', 'digel')[1] + y * 0.01;
}

// ---------------------------------------------------------------- katalogen

export const BESTEMT_FAG: Record<string, string> = {
  leirtrekant: 'leirtrekanten', propp: 'proppen', reagensrorklype: 'reagensrørklypa', kolbeklemme: 'kolbeklemma', laboratorieloft: 'laboratorieløftet', blyant: 'blyanten', linjal: 'linjalen', ark: 'arket',
  tusj: 'tusjen', sandpapir: 'sandpapiret', torkepapir: 'tørkepapiret', bomullsdott: 'dotten', verneskjold: 'verneskjoldet',
};
/** Navn på størrelser: 'langpinsett' er en pinsett på 250 mm. */
export const VARIANTER_FAG: Record<string, { type: string; storrelse?: string; state?: Record<string, unknown> }> = {
  langpinsett: { type: 'pinsett', storrelse: 'lang' }, pinsettlang: { type: 'pinsett', storrelse: 'lang' }, milligramsvekt: { type: 'vekt', storrelse: '0.001' }, vektmedtredesimaler: { type: 'vekt', storrelse: '0.001' }, proppreagensror: { type: 'propp', storrelse: 'reagensror' }, reagensrorpropp: { type: 'propp', storrelse: 'reagensror' },
  kolbepropp: { type: 'propp', storrelse: 'kolbe' }, flaskepropp: { type: 'propp', storrelse: 'flaske' }, karbonkrok: { type: 'elektrode', storrelse: 'krok' }, karbonelektrodekrok: { type: 'elektrode', storrelse: 'krok' }, elektrodekrok: { type: 'elektrode', storrelse: 'krok' },
  karbonelektrodepaboydledning: { type: 'elektrode', storrelse: 'krok' }, karbonelektrodemedboydledning: { type: 'elektrode', storrelse: 'krok' }, boydkarbonelektrode: { type: 'elektrode', storrelse: 'krok' },
  glassull: { type: 'bomullsdott', storrelse: 'glassull' }, glassulldott: { type: 'bomullsdott', storrelse: 'glassull' }, dottmedglassull: { type: 'bomullsdott', storrelse: 'glassull' }, dottavglassull: { type: 'bomullsdott', storrelse: 'glassull' }, glassvatt: { type: 'bomullsdott', storrelse: 'glassull' },
  arkmedkryss: { type: 'ark', storrelse: 'kryss' }, hvittarkmedkryss: { type: 'ark', storrelse: 'kryss' }, papirmedkryss: { type: 'ark', storrelse: 'kryss' }, arketmedkrysset: { type: 'ark', storrelse: 'kryss' }, kryssark: { type: 'ark', storrelse: 'kryss' }, kryssarket: { type: 'ark', storrelse: 'kryss' }, kryss: { type: 'ark', storrelse: 'kryss' }, krysset: { type: 'ark', storrelse: 'kryss' },
};

export interface FellesFag {
  velter: NonNullable<SlotDef['krav']>; iKlemme(ank: string): Pick<SlotDef, 'pos' | 'tilt'>; under(navn: string): SlotDef; klemmer: Tag[]; radius(o: LabObject): number; navn(o: LabObject): string; profil(o: LabObject): GlassProfile | undefined; /** Midten av det varme feltet på varmeplata. */ platesenter(): Vec3;
}

/** catalog.ts sender med det som er felles for sporene, så filene ikke må importere hverandre. */
export function lagFag(h: FellesFag): EquipmentDef[] {
  return [
    { id: 'leirtrekant', navn: 'Leirtrekant', synonymer: ['pipestilktrekant', 'digeltrekant', 'leirtriangel', 'pipeclay triangle', 'trekant', 'triangel'], kategori: 'Stativ og holdere', tags: ['trekant'], modell: 'leirtrekant', radius: 0.07, hoyde: 0.01, masse: 22,
      beskrivelse: 'Tre rør av brent leire på ståltråd. Legges på trefoten i stedet for trådnettet, eller på en stativring, og bærer en digel midt i flammen. Da blir digelen rødglødende. Til glass bruker du trådnettet.',
      slots: [{ id: 'digel', kind: 'på', navn: 'i', accepts: ['digel'], pos: (_o, b) => { const p = b && h.profil(b); return [0, p ? digelITrekant(p) : 0, 0]; } }] },
    { id: 'propp', navn: 'Gummipropp uten hull', synonymer: ['hel propp', 'tett propp', 'kork', 'gummikork', 'propp uten glassrør', 'propp uten hull', 'solid stopper'], kategori: 'Gass', tags: ['propp'], modell: 'propp', radius: 0.0165, hoyde: 0.03, masse: (o) => +(1.15e6 * 0.785 * proppMaal(o.storrelse).d ** 2 * proppMaal(o.storrelse).h).toFixed(1),
      storrelser: [{ id: 'reagensror', navn: 'Til reagensrør (15 mm)' }, { id: 'malekolbe', navn: 'Til målekolbe (18 mm)' }, { id: 'flaske', navn: 'Til flaske (24 mm)' }, { id: 'kolbe', navn: 'Til kolbe (32 mm)' }], standard: 'reagensror',
      beskrivelse: 'Hel propp til å tette reagensrør, kolber og flasker når noe skal ristes eller stå. Den slipper ikke ut gass, så bruk proppen med glassrør når det utvikles gass eller skal varmes.', slots: [] },
    { id: 'reagensrorklype', navn: 'Reagensrørklype', synonymer: ['rørklype', 'klype', 'reagensrørholder', 'treklype', 'trykklype', 'test tube holder'], kategori: 'Stativ og holdere', tags: ['klype'], modell: 'reagensrorklype', radius: 0.03, hoyde: 0.017, masse: 24, slots: [],
      beskrivelse: 'Treklype med fjær som griper om reagensrøret like under kanten, så du kan holde det i flammen uten å brenne fingrene. Hold røret på skrå, og pek åpningen bort fra folk.' },
    { id: 'kolbeklemme', navn: 'Kolbeklemme, lang', synonymer: ['kolbeklemme', 'trefingerklemme', 'lang stativklemme', 'lang klemme', 'three-finger clamp'], kategori: 'Stativ og holdere', tags: ['klemme'], modell: 'kolbeklemme', radius: 0.05, hoyde: 0.03, masse: 340, trenger: 'stativ', state: { hoyde: 0.32, vinkel: 0, sving: 0 },
      beskrivelse: 'Trefingret klemme med vinyltrekk og 22 cm lang stang. Den når ut over en varmeplate som står ved siden av stativet, så en kolbe kan henge ned i et bad på plata. Grip rundt halsen.',
      slots: [{ id: 'kjeft', kind: 'klemme', navn: 'i klemma', accepts: h.klemmer, ...h.iKlemme('kjeft'), krav: (_o, b) => (b.type === 'begerglass' && h.radius(b) > 0.045 ? 'Begerglasset er for vidt til klemma. Den åpner seg 9 cm.' : null) }, h.under('under glasset')],
      kontroller: [{ type: 'skyver', felt: 'hoyde', navn: 'Høyde', min: 0.05, max: 0.54, steg: 0.005, enhet: 'm' }, { type: 'skyver', felt: 'vinkel', navn: 'Vinkel', min: -60, max: 110, steg: 1, enhet: '°' }, { type: 'skyver', felt: 'sving', navn: 'Sving om stanga', min: -180, max: 180, steg: 1, enhet: '°' }] },
    { id: 'laboratorieloft', navn: 'Laboratorieløft', synonymer: ['løftebord', 'labjack', 'lab jack', 'jekk', 'hevebord', 'heisebord', 'labløft', 'løft'], kategori: 'Stativ og holdere', tags: ['løft'], modell: 'laboratorieloft', radius: 0.09, hoyde: 0.06, masse: 1900, state: { hoyde: LOFT.min },
      beskrivelse: 'Bord på 15 × 15 cm som skrus opp og ned, fra 6 til 25 cm. Sett varmeplata eller badet på løftet, så kan du senke varmen bort fra kolben uten å røre oppsettet. Det er den raskeste måten å stoppe en reaksjon som koker for hardt.',
      slots: [{ id: 'topp', kind: 'på', navn: 'på', accepts: ['beholder', 'skål', 'digel', 'bad', 'varmekilde', 'holder', 'lys', 'stativ'], krav: (o, b) => (b.type === 'stativ' ? 'Stativet må stå støtt på benken.' : b.type === 'trefot' && (o.state.hoyde as number) > 0.12 ? 'Senk løftet før du setter trefoten på det.' : h.velter(o, b)), pos: (o, b) => { const t = b?.type === 'varmeplate' ? h.platesenter() : [0, 0, 0]; return [-t[0], Math.min(LOFT.maks, Math.max(LOFT.min, (o.state.hoyde as number) ?? LOFT.min)), -t[2]]; } }] /* plata settes så det varme feltet er midt over løftet */,
      kontroller: [{ type: 'skyver', felt: 'hoyde', navn: 'Høyde', min: LOFT.min, max: LOFT.maks, steg: 0.005, enhet: 'm' }] },
    { id: 'blyant', navn: 'Blyant', synonymer: ['pencil', 'gråblyant'], kategori: 'Verktøy', tags: ['skrivesak'], modell: 'blyant', radius: 0.015, hoyde: 0.176, masse: 5, slots: [],
      beskrivelse: 'Til startlinja og merkene på kromatografipapir og TLC-plater. Grafitten løser seg ikke i løpemiddelet, og det gjør blekk. Trykk lett, så laget på plata ikke skrapes av.' },
    { id: 'linjal', navn: 'Linjal', synonymer: ['ruler', 'stållinjal', 'målestokk', '30 cm linjal'], kategori: 'Måling', tags: ['skrivesak'], modell: 'linjal', radius: 0.158, hoyde: 0.001, masse: 62, slots: [],
      beskrivelse: 'Stållinjal på 30 cm med millimeterdeling. Mål fra startlinja til fronten og til midten av hver flekk, og del for å finne Rf.' },
    { id: 'ark', navn: 'Hvitt ark', synonymer: ['papir', 'papirark', 'hvitt papir', 'hvitt papirark', 'A4-ark', 'hvitt A4-ark', 'A4-papir', 'A5-ark', 'ark', 'blankt ark', 'ark med kryss', 'kryssark', 'kopipapir', 'skrivepapir', 'white paper', 'sheet of paper'], kategori: 'Verktøy', tags: ['ark'], radius: 0.13, hoyde: ARK.topp, masse: 2.5, slots: [],
      storrelser: [{ id: 'blankt', navn: 'Blankt' }, { id: 'kryss', navn: 'Med svart kryss' }], standard: 'blankt',
      beskrivelse: 'Papirark i A5. Legg det under kolben når du titrerer, så ser du fargeomslaget bedre. Et kryss tegnet med tusj blir borte når løsningen over blir grumsete. Glass og stativ kan stå oppå, og flere glass får plass på samme ark.' },
    // Tingene under er bygd i kode (render/equipment-grep.ts), så de har `bygd` i stedet for `modell`.
    { id: 'tusj', navn: 'Tusj', synonymer: ['merkepenn', 'glasstusj', 'vannfast tusj', 'sprittusj', 'marker', 'merketusj'], kategori: 'Verktøy', tags: ['skrivesak'], bygd: 'tusj', radius: 0.0062, hoyde: 0.138, masse: 11, slots: [],
      beskrivelse: 'Vannfast tusj til å merke glass. Sett en strek ved væskeflata, så ser du etterpå hvor mye som har kommet til. Med flere streker får et reagensrør sin egen skala.' },
    { id: 'sandpapir', navn: 'Sandpapir', synonymer: ['smergelpapir', 'smergel', 'pussepapir', 'slipepapir', 'sandpaper', 'fint sandpapir'], kategori: 'Verktøy', tags: [], bygd: 'sandpapir', radius: 0.03, hoyde: 0.002, masse: 1.5, slots: [],
      beskrivelse: 'Fint sandpapir til å pusse metall blankt. Under oksidlaget er metallet rent, og da reagerer det med en gang.' },
    { id: 'torkepapir', navn: 'Tørkepapir', synonymer: ['papirhåndkle', 'kjøkkenpapir', 'tørk', 'papir til å tørke med', 'paper towel', 'papirserviett', 'linsepapir'], kategori: 'Verktøy', tags: [], bygd: 'torkepapir', radius: 0.036, hoyde: 0.006, masse: 2, slots: [],
      beskrivelse: 'Mykt papir til å tørke elektroder, følere og kyvetter med. Klapp på det som er nyutfelt. Gnir du, ser du om belegget smitter av.' },
    { id: 'bomullsdott', navn: 'Bomullsdott', synonymer: ['bomull', 'vatt', 'vattdott', 'dott', 'dott med bomull', 'dott av bomull', 'cotton wool'], kategori: 'Gass', tags: ['dott'], bygd: 'bomullsdott', radius: 0.012, hoyde: 0.026, masse: 0.5, slots: [],
      storrelser: [{ id: 'bomull', navn: 'Bomull' }, { id: 'glassull', navn: 'Glassull, tåler varme' }], standard: 'bomull',
      beskrivelse: 'En løs dott i åpningen slipper ut gass, men holder igjen sprut og støv. Bomull til kolber på vekta, glassull til rør som skal varmes. Bruk hansker når du tar i glassull.' },
    { id: 'verneskjold', navn: 'Verneskjold', synonymer: ['skjold', 'sikkerhetsskjold', 'sprutskjerm', 'verneskjerm', 'splintskjerm', 'safety shield'], kategori: 'Annet', tags: [], bygd: 'verneskjold_plate', radius: SKJERM.b / 2, hoyde: SKJERM.h, masse: 2600, slots: [],
      beskrivelse: 'En klar plate av polykarbonat som står på to føtter. Sett den mellom forsøket og dem som ser på, når noe kan sprute eller smelle. Den erstatter ikke vernebrillene.' },
  ];
}
