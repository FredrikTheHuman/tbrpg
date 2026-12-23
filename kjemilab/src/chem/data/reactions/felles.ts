/** Felles byggesteiner for de kuraterte reaksjonene. */
import type { KineticReaction, RateCtx, Ref } from '../../types.ts';
import { lagLigning } from '../../ligning.ts';
import { omfangTilLikevekt } from '../../redoxmotor.ts';

/** Reaksjon der ligningen kan utledes av støkiometrien. pil: '⇌' for likevekter. */
export type Rx = Omit<KineticReaction, 'ligning'> & { ligning?: string; pil?: string };
export function rx({ pil, ...r }: Rx): KineticReaction {
  return { ...r, rate: (x) => r.rate(x.pH === 7 ? medPH(x) : x), ligning: r.ligning ?? lagLigning(r.stoich, { pil }) };
}
/** pH er ikke definert uten vann og settes da til 7. I konsentrert syre bruker vi konsentrasjonen av H⁺ i stedet. */
export function medPH(x: RateCtx): RateCtx {
  const h = x.V > 1e-7 ? x.c('aq:H+') : 0;
  return h > 1e-6 ? { ...x, pH: -Math.log10(h) } : x;
}

export const C = (grader: number) => grader + 273.15;
export const klem = (v: number, lo = 0, hi = 1) => (v < lo ? lo : v > hi ? hi : v);
/** Metning: c/(c + K). */
export const met = (c: number, K: number) => (c <= 0 ? 0 : c / (c + K));
/** S-kurve 0→1 rundt x0 med bredde b. */
export const terskel = (v: number, x0: number, b: number) => 1 / (1 + Math.exp(klem(-(v - x0) / b, -60, 60)));

/** 1 når blandingen er tørr, 0 når det er mer enn en dråpe eller to væske. */
export const torr = (x: RateCtx) => { const v = (x.V + x.Vorg) / 4e-4; return 1 / (1 + v * v * v * v); };
export const vaat = (x: RateCtx) => x.V > 5e-5;
/** Vannets ioneprodukt øker med temperaturen: pKw er 14,0 ved 25 °C og 12,3 ved 100 °C. Med 14 fast ble varm lut regnet som 50 ganger for svak. */
export const cOH = (x: RateCtx) => Math.pow(10, x.pH - 14 - 2915 * (1 / x.T - 1 / 298.15));
/** Er noe av dette i væsken? Tekster som nevner en indikator, stivelse eller såpe, spør her først, så de ikke lover noe som ikke er der. */
export const finnes = (x: RateCtx, ...r: Ref[]) => r.some((q) => tot(x, q) > 2e-6);
/** Såpestoffer som holder på gassen som skum. */
export const saape = (x: RateCtx) => finnes(x, 'aq:dodekylsulfat-', 'aq:palmitat-', 'aq:stearat-', 'aq:oleat-');
/** Kjennes glasset varmt, minst 8 grader over rommet, når xi mol omsatt gir kJ per mol? Under 30 °C kjennes glass kaldt eller lunkent i hånden. */
export const varmer = (x: RateCtx, xi: number, kJ: number) => xi * kJ > 8 * 4.2 * (x.V + x.Vorg);
export const cH = (x: RateCtx) => Math.pow(10, -x.pH);
/** Total konsentrasjon (alle kompleks- og protoneringsformer) av en komponent. */
export const tot = (x: RateCtx, r: Ref) => (x.V > 1e-7 ? x.n(r) / x.V : 0);

const R = 8.314462e-3;
/** Førsteordens hastighet (1/s) for termisk spalting: k0 ved T0 (°C), Arrhenius med Ea i kJ/mol. */
export const spalt = (x: RateCtx, T0: number, Ea: number, k0 = 0.01) => Math.min(5, k0 * Math.exp(-(Ea / R) * (1 / x.T - 1 / C(T0))));

/**
 * Holder rede på om noe brenner, og returnerer hvor friskt: 0 = ingen flamme, 1 = som i luft, ca. 10 i rent oksygen.
 * Tennes av flamme/gnist eller når temperaturen passerer selvantennelse. Hastigheten avtar mot 0 ved o2min; holder den seg
 * nesten der i et par sekunder, slukner flammen (lys under glass, CO₂ som fortrenger lufta).
 */
export function flamme(x: RateCtx, id: string, o: { Tign: number; ok: boolean; o2min?: number }): number {
  const k = 'brann:' + id, kv = 'kvalt:' + id, min = o.o2min ?? 0.13;
  if (!o.ok) { x.mem[k] = 0; return 0; }
  const f = Math.max(0, (x.c('g:O2') - min) / (0.21 - min));
  if (f > 0.1 && (x.tent || x.T > C(o.Tign))) x.mem[k] = 1;
  if (!x.mem[k]) return 0;
  if (varighet(x, kv, f < 0.1) > 1.5) { x.mem[k] = 0; return 0; }
  return f;
}

/**
 * Sekunder siden forrige kall med samme id. Kjernen kan kalle rate() flere ganger per steg med dt = gjenstående tid, så
 * tiden som er gått er differansen når dt krymper, og hele forrige dt når et nytt steg begynner.
 */
export function forlopt(x: RateCtx, id: string): number {
  const k = 'dt:' + id, f = x.mem[k];
  x.mem[k] = x.dt;
  return f === undefined ? 0 : x.dt < f - 1e-12 ? f - x.dt : f;
}
/** Hvor lenge (s) vilkåret har vært oppfylt. */
export function varighet(x: RateCtx, id: string, vilkaar: boolean): number {
  const d = forlopt(x, id);
  return (x.mem[id] = vilkaar ? (x.mem[id] ?? 0) + d : 0);
}
/** Gjenværende aktivitet (0–1) for et enzym som denatureres over ca. T0 °C. */
export function enzym(x: RateCtx, k: string): number {
  return x.mem[k] ?? 1;
}
/** Temperaturen (°C) der enzymene begynner å denatureres, og hvor de finnes. */
export const ENZYMER: Record<string, { ref: string; T0: number }> = {
  gjaer: { ref: 's:gjaer', T0: 57 }, potetvev: { ref: 's:potetvev', T0: 58 }, levervev: { ref: 's:levervev', T0: 57 }, katalase: { ref: 'aq:katalase', T0: 57 }, amylase: { ref: 'aq:amylase', T0: 62 }, urease: { ref: 'aq:urease', T0: 65 }, pepsin: { ref: 'aq:pepsin', T0: 60 }, trypsin: { ref: 'aq:trypsin', T0: 55 }, lipase: { ref: 'aq:lipase', T0: 52 }, bromelain: { ref: 'aq:bromelain', T0: 58 },
};
/** Denaturering går i varmen enten substratet er der eller ikke, og kan ikke gjøres om. */
export function denaturer(mem: Record<string, number>, har: (ref: string) => boolean, T: number, h: number): void {
  if (T < 273.15 + 51) return;
  for (const id in ENZYMER) { const { ref, T0 } = ENZYMER[id], k = 'enz:' + id; if (T > 273.15 + T0 - 6 && (mem[k] ?? 1) > 0 && har(ref)) mem[k] = klem((mem[k] ?? 1) - h * 0.02 * Math.exp((T - 273.15 - T0) / 2.5)); }
}

/**
 * Hastighet for en reversibel reaksjon som er rask nok til å innstille seg: relakserer mot likevekt med tidskonstant tau (s).
 * K er konsentrasjonskonstanten for reaksjonen slik støkiometrien står. 0 når den vil gå andre veien.
 */
export function motLikevekt(x: RateCtx, st: Record<Ref, number>, K: number, tau: number): number {
  let lnQ = 0, tomt = Infinity;
  for (const r in st) {
    if (r === 'H2O' || r.startsWith('s:')) continue;
    lnQ += st[r] * Math.log(Math.max(r === 'aq:H+' ? cH(x) : r === 'aq:OH-' ? cOH(x) : x.c(r), 1e-12));
    if (st[r] < 0 && r !== 'aq:H+' && r !== 'aq:OH-') tomt = Math.min(tomt, x.n(r) / -st[r]);
  }
  const d = Math.log(K) - lnQ;
  if (d <= 1e-3 || !(tomt > 1e-12) || tomt === Infinity) return 0;
  return (omfangTilLikevekt(st, d, x, tomt) * (1 - Math.exp(-x.dt / tau))) / Math.max(x.dt, 1e-9);
}
