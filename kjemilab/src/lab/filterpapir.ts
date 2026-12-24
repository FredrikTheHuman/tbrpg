/**
 * Løst filterpapir: det kan ligge på et urglass eller i en trakt, veies, løftes over med bunnfallet og tørkes.
 *
 * I trakten er papiret `state.filterpapir`, og trakten på 48 g er veid med papiret i. På et urglass er det `state.papir`, og `state.papirvann` er
 * fuktigheten i gram som papiret har trukket til seg fra lufta. Vann som er sugd opp fra en løsning, ligger i blandingen som før.
 */
import { config } from '../chem/config.ts';
import { psatVann } from '../chem/gases.ts';
import type { Mixture } from '../chem/mixture.ts';
import type { RGB } from '../chem/types.ts';
import { profilAv, randvolum, utstyr } from './catalog.ts';
import { hellI, tomUt } from './transfer.ts';
import type { Action, Activity, LabObject, Vec3 } from './types.ts';
import { Avbrudd, stor, type World } from './world.ts';

type Beholder = LabObject & { mix: Mixture };

/** Rundfilter på 12,5 cm som veier 87 g/m² (Whatman nr. 1, Cytiva): π · 6,25² cm² · 8,7 mg/cm². */
export const PAPIR_G = 1.07;
/** Vanlig, foldet papir i en glasstrakt. Papiret i büchnertrakten er mye mindre og regnes ikke med. */
const erTrakt = (o: LabObject) => o.type === 'trakt';
/** Det faste stoffet i `o` ligger på et papir og må skrapes av. Gjelder også büchnertrakten. */
export const skrapes = (o: LabObject): boolean => !!o.state.filterpapir || !!o.state.papir;
const kanHaPapir = (o: LabObject) => { const t = utstyr(o.type).tags; return t.includes('skål') && t.includes('beholder') && randvolum(o) > 10; };
export const harPapir = (o: LabObject): boolean => (erTrakt(o) ? !!o.state.filterpapir : !!o.state.papir);

/** Det papiret legger til (eller trekker fra) på vekta, g. */
export const papirmasse = (o: LabObject): number => (o.state.papir ? PAPIR_G + ((o.state.papirvann as number) ?? 0) : erTrakt(o) && o.state.filterpapir === false ? -PAPIR_G : 0);

/**
 * Likevektsfuktigheten i papir, g vann per g tørt papir: 6,4 % ved 50 % luftfuktighet og 20 °C, og 1 % ved 3 % (anslag; TAPPI oppgir 5–8 % ved 50 %).
 * Varmt papir holder på mindre.
 */
const fukt = (rh: number, C: number) => 0.1 * Math.min(1, Math.max(0, rh)) ** 0.65 * Math.exp(-0.01 * Math.max(0, C - 20));
/** Tida papiret bruker på å komme i likevekt med lufta: 10 min i rolig luft ved 20 °C, og raskere når det er varmt (anslag). */
const TAU = 600;

/** Papiret trekker til seg eller gir fra seg fuktighet. Kalles hvert steg, etter at skap og eksikkator har satt lufta rundt tingene. */
export function papirluft(w: World, dt: number): void {
  for (const o of w.objects.values()) {
    if (!o.state.papir) continue;
    const rom = w.rt(o.id).rom, T = rom?.T ?? w.Tamb, p = rom?.pH2O ?? config.luftfuktighet * psatVann(w.Tamb);
    const maal = PAPIR_G * fukt(o.mix && o.mix.volume > 0.01 ? 1 : p / psatVann(T), T - 273.15), naa = (o.state.papirvann as number) ?? maal;
    o.state.papirvann = maal + (naa - maal) * Math.exp((-dt / TAU) * Math.exp(0.02 * (T - 293.15)));
  }
}

/** Legg et nytt papir fra eska på glasset, eller ta papiret bort. Bunnfall som ligger på, blir skrapt av først. */
export function settPapir(w: World, o: LabObject, paa: boolean): void {
  if (!kanHaPapir(o)) throw new Avbrudd(`Det er ikke plass til et filterpapir i ${w.navnB(o)}. Bruk et urglass.`);
  if (paa === harPapir(o)) return;
  if (paa && o.mix && !o.mix.isEmpty) throw new Avbrudd(`Legg filterpapiret på et tomt glass. Det er noe i ${w.navnB(o)} fra før.`);
  if (!paa && o.mix && !o.mix.isEmpty) {
    if (o.mix.volume > 0.05) throw new Avbrudd('Tørk papiret først. Vått papir revner når du skraper bunnfallet av det.');
    const av = skrapAv(w, o as Beholder); tomUt(w, o as Beholder); o.mix.merge(av); // resten sitter i papiret og følger med det ut
  }
  o.state.papir = paa; o.state.papirvann = paa ? PAPIR_G * fukt(config.luftfuktighet, w.Tamb - 273.15) : 0;
  w.endret(o.id);
}

/** Så mye av et bunnfall på `g` gram som sitter igjen i fibrene når du skraper det av papiret: 4 mg og 0,8 % (anslag). */
export const papirrest = (g: number): number => Math.min(0.5 * g, 0.004 + 0.008 * g);

/**
 * Så mye av `g` gram vått, finkornet stoff som henger igjen på glassveggen eller på papiret: 5 mg og 3,5 % (anslag). To slike overføringer og det som er løst,
 * gir 80–85 % utbytte når benzosyre omkrystalliseres. Elever får 75–85 %. Skylles glasset med litt væske og helles en gang til, følger nesten alt med.
 */
export const vaatrest = (g: number): number => Math.min(0.3 * g, 0.005 + 0.035 * g);
/** Legger igjen `rest(g)` gram av det finkornede stoffet i `o`. Biter og bånd henger ikke fast. */
function henger(o: Beholder, alt: Mixture, rest: (g: number) => number): Mixture {
  const fine = new Set(alt.state.solids.filter((l) => l.form === 'pulver' || l.form === 'krystaller' || l.form === 'bunnfall').map((l) => l.sub));
  const faste = alt.analyse().solids.filter((s) => fine.has(s.id)), g = faste.reduce((a, s) => a + s.g, 0), f = g > 0 ? rest(g) / g : 0;
  if (f > 0) for (const id of fine) o.mix.merge(alt.takeSolid(id, f * faste.filter((s) => s.id === id).reduce((a, s) => a + s.g, 0)));
  return alt;
}
/** Tøm alt som kan skrapes av filterpapiret. Resten blir igjen i `o`. En kake som er rennvåt, sitter bedre fast enn en som er tørr eller sugd av. */
export function skrapAv(w: World, o: Beholder): Mixture {
  const vaatt = o.mix.volume > 0.25 * o.mix.fastVolum, ut = henger(o, tomUt(w, o), vaatt ? vaatrest : papirrest);
  w.endret(o.id);
  return ut;
}
/** Tøm en grøt av væske og korn ut av et glass. Litt av kornene blir hengende på veggen. */
export function tomGrot(w: World, o: Beholder): Mixture { return henger(o, tomUt(w, o), vaatrest); }

/** Papiret i `fra` kan løftes over i `til` slik de er nå. */
export const kanFlyttePapir = (fra: LabObject, til: LabObject): boolean =>
  harPapir(fra) && !harPapir(til) && (erTrakt(til) || kanHaPapir(til)) && (fra.mix?.volume ?? 0) <= 3 && !!til.mix?.isEmpty;

/** Der midten av papiret ligger, i verden: spissen av kjeglen i en trakt, eller bunnen av skåla. */
const papirpunkt = (w: World, o: Beholder): Vec3 => w.verdenspunkt(o.id, [0, erTrakt(o) ? 0.0635 : profilAv(o)!.inner[0][1] * 0.01 + 0.0004, 0]);
/** Papiret mens det er i lufta: hvor langt det er kommet (0–1), om det er brettet til en kjegle i hver ende, og det som ligger på det. */
export interface Papirferd { fra: Vec3; til: Vec3; u: number; kjegleFra: boolean; kjegleTil: boolean; farge: RGB | null; mL: number }
/** Løft filterpapiret, med alt som ligger på det, fra trakten til et urglass eller omvendt. */
export function flyttPapir(w: World, a: Extract<Action, { a: 'hell' }>): { varighet: number; holder: string[]; steg(dt: number, x: Activity): boolean; slutt(): void } {
  const fra = w.krevBeholder(a.fra), til = w.krevBeholder(a.til);
  if (!harPapir(fra)) throw new Avbrudd(`Det er ikke noe filterpapir i ${w.navnB(fra)}.`);
  if (harPapir(til)) throw new Avbrudd(`Det ligger et filterpapir i ${w.navnB(til)} fra før.`);
  if (!erTrakt(til) && !kanHaPapir(til)) throw new Avbrudd(`Det er ikke plass til et filterpapir i ${w.navnB(til)}. Bruk et urglass.`);
  if (!til.mix.isEmpty) throw new Avbrudd(`${stor(w.navnB(til))} må være tomt før du legger filterpapiret i.`);
  if (fra.mix.volume > 3) throw new Avbrudd('La papiret renne av først. Vått papir revner lett.');
  const GREP = 0.4, FERD = 2; let bit: Mixture | null = null, vann = 0, ferd: Papirferd | null = null;
  const loft = () => { // papiret og det som ligger på det, er i hånda
    vann = (fra.state.papirvann as number) ?? PAPIR_G * fukt(config.luftfuktighet, w.Tamb - 273.15); const f = w.visuell(fra.id).faste[0];
    ferd = { fra: papirpunkt(w, fra), til: papirpunkt(w, til), u: 0, kjegleFra: erTrakt(fra), kjegleTil: erTrakt(til), farge: f?.farge ?? null, mL: f?.volum ?? 0 };
    if (erTrakt(fra)) { fra.state.filterpapir = false; delete fra.state.filterrest; delete fra.state.fuktet; } else { fra.state.papir = false; fra.state.papirvann = 0; }
    bit = tomUt(w, fra); bit.state.gas = {}; w.endret(fra.id);
  };
  return { varighet: GREP + FERD + 0.2, holder: [], steg: (_dt, x) => {
    if (x.t >= GREP && !bit) loft();
    if (ferd) { ferd.u = Math.min(1, (x.t - GREP) / FERD); x.data.papir = ferd; }
    return x.t >= GREP + FERD + 0.2;
  }, slutt: () => { // også når den blir avbrutt: papiret kommer alltid fram
    if (!bit) loft();
    if (erTrakt(til)) til.state.filterpapir = true; else { til.state.papir = true; til.state.papirvann = vann; }
    hellI(w, til, bit!);
    w.journal.linjer.push({ t: w.t, type: 'handling', tekst: `La filterpapiret over i ${w.navnB(til)}.`, obj: til.id });
  } };
}
