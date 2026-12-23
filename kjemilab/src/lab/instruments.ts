/** Måleinstrumentene: treghet, oppløsning, støy, kalibrering og avlesning slik displayet eller skalaen viser den. */
import type { Mixture } from '../chem/mixture.ts';
import { aqSpecies, component } from '../chem/registry.ts';
import { epsAt, linearToHex, hexToLinear } from '../chem/spectra.ts';
import type { RGB } from '../chem/types.ts';
import { kapasitet, profilAv, randvolum, tommasse, utstyr } from './catalog.ts';
import { oppsamlet } from './gasflow.ts';
import { klem } from './geom.ts';
import { lopemiddel, rfI, STARTLINJE, visUV, type Flekk } from './kromatografi.ts';
import { papirmasse } from './filterpapir.ts';
import { vektfeil } from './torking.ts';
import type { Avlesning, LabObject, ObjId } from './types.ts';
import type { World } from './world.ts';

type Beholder = LabObject & { mix: Mixture };
/** Tall med norsk desimalkomma. */
export const tall = (v: number, d: number): string => { const s = v.toFixed(d); return (parseFloat(s) === 0 ? s.replace('-', '') : s).replace('.', ',').replace('-', '−'); };
const les = (verdi: number | null, d: number, enhet: string): Avlesning => (verdi === null ? { verdi, tekst: '– –', enhet } : { verdi: +verdi.toFixed(d), tekst: tall(verdi, d), enhet });
const trapp = (v: number, steg: number) => Math.round(v / steg) * steg;

/** Beholderen føleren står i, hvis den når ned i væske. */
export function proveFor(w: World, o: LabObject): Beholder | null {
  const f = o.parent && w.objekt(o.parent.id);
  return f?.mix && f.mix.volume > 0.3 ? (f as Beholder) : null;
}
/** Temperaturen rundt føleren, K, og om den står i væske. */
function temperaturVed(w: World, o: LabObject): { T: number; vat: boolean } {
  const p = proveFor(w, o);
  if (p) return { T: p.mix.state.T, vat: true };
  const f = o.parent && w.objekt(o.parent.id);
  if (f?.type === 'destillasjonsbro') { const T = w.rt(f.id).mem.T ?? w.Tamb; return { T, vat: T > w.Tamb + 15 }; }
  if (f?.mix) return { T: f.mix.state.T, vat: f.mix.state.solids.length > 0 };
  return { T: w.Tamb, vat: false };
}

/** Masse av objektet med innhold og alt som står på eller i det, gram. */
export function masse(w: World, id: ObjId): number {
  const o = w.krev(id);
  let m = tommasse(o) + ((o.state.brenselG as number) ?? 0) + papirmasse(o);
  if (o.mix) m += o.mix.vekt();
  for (const b of w.barn(id)) if (w.spor(b)?.kind !== 'under') m += masse(w, b.id);
  return m;
}

/** Gram en ledning eller slange drar i vektskåla når den henger i det som veies: omtrent halve vekta av 60 cm med klemme (anslag). */
const DRAG: Record<string, number> = { ledning: 6, slange: 4 };
/** Alt som hviler på vektskåla, gram. */
function paaSkaala(w: World, o: LabObject): number {
  const paa = new Set<ObjId>(), ta = (b: LabObject): void => { paa.add(b.id); w.barn(b.id).forEach(ta); }; let m = 0;
  for (const b of w.barn(o.id, 'skal')) { m += masse(w, b.id); ta(b); }
  const t = paa.size ? w.tubes.filter((x) => x.med in DRAG && paa.has(x.fra) !== paa.has(x.til)) : [];
  if (t.length) { const ting = w.krev(paa.has(t[0].fra) ? t[0].fra : t[0].til); w.meldSjelden('drag', 60, 'advarsel', `${t[0].med === 'slange' ? 'Slangen' : 'Ledningen'} henger fortsatt i ${w.navnB(ting)} og drar i vektskåla. Koble den fra før du veier.`, o.id); }
  return t.reduce((a, x) => a + DRAG[x.med], m);
}

/** Absorbans ved en bølgelengde (nm) gjennom `cm`, medregnet lyset uklare prøver sprer bort. */
export function absorbans(mix: Mixture, nm: number, cm = 1): number {
  const a = mix.analyse();
  let A = 0;
  for (const s of a.species) { const b = component.get(s.id)?.bands ?? aqSpecies.get(s.id)?.bands; if (b && s.c > 0) A += s.c * epsAt(b, nm); }
  if (a.vPolar < 0.5) for (const s of a.org) { const k = component.get(s.id), b = k?.bandsOrg ?? k?.bands; if (b) A += s.c * epsAt(b, nm); }
  const l = mix.visual(cm).lag[0];
  return A * cm + (l ? (l.turbiditet * cm) / Math.LN10 : 0);
}
const kyvetteI = (w: World, o: LabObject) => { const k = w.barn(o.id, 'kyvette')[0]; return k?.mix && k.mix.volume > 1.5 ? (k as Beholder) : null; };
/** Strølys gjør at absorbans over ca. 3 ikke kan måles. */
const strolys = (A: number) => -Math.log10(Math.pow(10, -A) + 6e-4);

export function taSpektrum(w: World, o: LabObject): { nm: number[]; A: number[] } | null {
  const k = kyvetteI(w, o);
  if (!k) return null;
  const nm: number[] = [], A: number[] = [];
  const blank: number[] | undefined = o.state.blankSpektrum;
  for (let l = 380, i = 0; l <= 730; l += 5, i++) { nm.push(l); A.push(+(strolys(absorbans(k.mix, l)) - (blank?.[i] ?? 0) + 0.0015 * w.stoy()).toFixed(3)); }
  return { nm, A };
}
/** Toppen i et spekter, på nærmeste nanometer. Kurven har et punkt for hver femte, så apparatet leter rundt det høyeste. */
export function spektrumTopp(w: World, o: LabObject, s: { nm: number[]; A: number[] }): { nm: number; A: number } {
  const i = s.A.indexOf(Math.max(...s.A)), k = kyvetteI(w, o), b: number[] | undefined = o.state.blankSpektrum;
  let nm = s.nm[i], best = -Infinity;
  if (k) for (let l = Math.max(380, s.nm[i] - 5); l <= Math.min(730, s.nm[i] + 5); l++) {
    const x = (l - 380) / 5, j = Math.min(69, Math.floor(x)), a = strolys(absorbans(k.mix, l)) - (b ? b[j] + (b[j + 1] - b[j]) * (x - j) : 0);
    if (a > best + 1e-9) { best = a; nm = l; }
  }
  return { nm, A: s.A[i] };
}
export function nullstillFotometer(w: World, o: LabObject): void {
  const k = kyvetteI(w, o), nm = Array.from({ length: 71 }, (_, i) => 380 + 5 * i);
  o.state.blankSpektrum = nm.map((l) => (k ? strolys(absorbans(k.mix, l)) : 0));
  o.state.blank = k ? strolys(absorbans(k.mix, o.state.nm)) : 0;
  o.state.blankNm = o.state.nm;
}
function blankVed(o: LabObject): number {
  const b: number[] | undefined = o.state.blankSpektrum;
  if (!b) return 0;
  const x = klem((o.state.nm - 380) / 5, 0, b.length - 1), i = Math.min(b.length - 2, Math.floor(x));
  return b[i] + (b[i + 1] - b[i]) * (x - i);
}

/** Fargeskala for universalindikatorpapir, pH 0–14 (fargekartet på esken). */
const PH_SKALA = ['#b5122b', '#d3202e', '#e23a2c', '#ea6a2a', '#f0962c', '#f3bd33', '#e8d23d', '#b9c840', '#6fae49', '#2f8f5b', '#1f7f7a', '#22659a', '#28489a', '#3a3184', '#46246e'];
export function phpapirFarge(pH: number): string {
  const x = klem(pH, 0, 14), i = Math.min(13, Math.floor(x)), a = hexToLinear(PH_SKALA[i]), b = hexToLinear(PH_SKALA[i + 1]);
  return linearToHex(a.map((v, k) => v + (b[k] - v) * (x - i)) as RGB);
}
/** Lakmus slår om mellom pH 4,5 og 8,3. Blått papir blir rødt i syre, rødt papir (forsuret på forhånd) blir blått i base. */
export function lakmusFarge(pH: number, variant: string): string {
  const f = variant === 'rødt' ? klem((pH - 7.4) / 0.6, 0, 1) : klem((pH - 4.5) / 1.5, 0, 1);
  const r = hexToLinear('#c8475a'), b = hexToLinear('#5b72b0');
  return linearToHex(r.map((v, k) => v + (b[k] - v) * f) as RGB);
}
export const lakmusNavn = (pH: number, variant: string): string => (variant === 'rødt' ? (pH > 7.8 ? 'blått' : 'rødt') : pH < 5 ? 'rødt' : pH > 6 ? 'blått' : 'lilla');
/** Klor og hypokloritt ødelegger fargestoffet i papiret. */
export const bleker = (m: Mixture): boolean => m.conc('aq:ClO-') >= 0.02 || m.conc('aq:Cl2') >= 0.005;
export function blekPapir(o: LabObject): void { o.state.bleket = true; o.state.pH = null; o.state.farge = '#efe8da'; }
/** Papiret får farge av pH-verdien og beholder den. Et bleket papir har ikke noe fargestoff igjen. */
export function fargPapir(o: LabObject, pH: number): void {
  if (o.state.bleket) return;
  o.state.pH = o.type === 'phpapir' ? Math.round(pH) : pH;
  o.state.farge = o.type === 'phpapir' ? phpapirFarge(pH) : lakmusFarge(pH, o.state.variant ?? o.storrelse ?? 'blått');
}

const mot = (naa: number, mal: number, dt: number, tau: number) => mal + (naa - mal) * Math.exp(-dt / tau);

/** Det faste stoffet på filterpapiret: fargen, og hvor stor del av det våte papiret som er dekket. 0,6 mg/cm² fint bunnfall dekker 63 % (anslag). */
function filterrest(w: World, o: LabObject & { mix: Mixture }): void {
  const m = w.rt(o.id).mem; if ((m.nesteRest ?? -1) > w.t) return; m.nesteRest = w.t + 0.5;
  let g = 0; const farge = [0, 0, 0];
  if (o.state.filterpapir) for (const f of w.visuell(o.id).faste) { g += f.gram; for (let i = 0; i < 3; i++) farge[i] += f.farge[i] * f.gram; }
  if (g < 1e-5) { delete o.state.filterrest; return; }
  const cm2 = o.type === 'buchnertrakt' ? 38 : 25;
  o.state.filterrest = { farge: farge.map((x) => x / g), dekning: 1 - Math.exp((-g * 1000) / cm2 / 0.6), /** Det meste som har stått i trakten. Så høyt opp er papiret farget. */ mL: Math.max((o.state.filterrest as { mL: number } | undefined)?.mL ?? 0, o.mix.volume) };
}

export function oppdaterInstrumenter(w: World, dt: number): void {
  for (const o of w.objects.values()) {
    const s = o.state;
    if (s.dugg !== undefined) { const mg = (o.mix?.volume ?? 0) * 1000; if (mg < 0.05 || mg > 300) delete s.dugg; else s.dugg = Math.min(1, mg / (0.15 * randvolum(o))); }
    if (s.trad && o.mix?.isEmpty) delete s.trad;
    if (s.filterpapir !== undefined && o.mix) filterrest(w, o as LabObject & { mix: Mixture });
    switch (o.type) {
      case 'termometer': case 'temperatursensor': {
        const { T, vat } = temperaturVed(w, o), C = T - 273.15, tau = o.type === 'termometer' ? (vat ? 6 : 45) : vat ? 2 : 15;
        s.vis = mot(s.vis ?? 20, C, dt, tau);
        if (o.type === 'termometer' && s.vis > 112) { s.vis = 112; w.meldSjelden('sprekk', 120, 'advarsel', 'Temperaturen er over 110 °C, og væsketermometeret kan sprekke. Bruk en digital føler.', o.id); }
        break;
      }
      case 'phelektrode': {
        const p = proveFor(w, o), pH = p ? p.mix.pH : null;
        if (pH === null) { s.vis = null; s.raa = null; break; }
        s.raa = s.raa === null || s.raa === undefined ? pH + (7 - pH) * 0.6 : mot(s.raa, pH, dt, 2.2);
        const r = w.rt(o.id).mem;
        if ((r.neste ?? 0) <= w.t) { r.neste = w.t + 0.5; r.stoy = klem(w.stoy() * 0.005, -0.012, 0.012); }
        s.vis = klem(s.raa + (s.avvik ?? 0) + (r.stoy ?? 0), -1, 14.5);
        break;
      }
      case 'phmeter': {
        let e = s.sonde ? w.objekt(s.sonde) : undefined;
        if (!e) { // koble til en ledig elektrode av seg selv
          const brukt = new Set([...w.objects.values()].filter((x) => x.type === 'phmeter' && x !== o).map((x) => x.state.sonde));
          e = [...w.objects.values()].find((x) => x.type === 'phelektrode' && !brukt.has(x.id));
          s.sonde = e?.id ?? null;
        }
        s.vis = e?.state.vis ?? null;
        break;
      }
      case 'konduktivitetsmaler': { const p = proveFor(w, o); s.vis = mot(s.vis ?? 0, p ? w.analyse(p.id).konduktivitet : 0, dt, 0.8); break; }
      case 'vekt': {
        const m = paaSkaala(w, o);
        const mal = m - (s.tara ?? 0); s.brutto = m;
        s.vis = Math.abs(mal - (s.vis ?? 0)) < (o.storrelse === '0.001' ? 4e-4 : 0.004) ? mal : mot(s.vis ?? 0, mal, dt, 0.3);
        break;
      }
      case 'analysevekt': {
        const m = paaSkaala(w, o);
        const mal = m - (s.tara ?? 0) + vektfeil(w, o, dt); s.brutto = m;
        s.vis = Math.abs(mal - (s.vis ?? 0)) < 4e-4 ? mal : mot(s.vis ?? 0, mal, dt, 0.3);
        break;
      }
      case 'spektrofotometer': {
        const r = w.rt(o.id).mem;
        if ((r.neste ?? 0) > w.t) break;
        r.neste = w.t + 0.5;
        const k = kyvetteI(w, o);
        s.vis = k ? strolys(absorbans(k.mix, s.nm)) - blankVed(o) + 0.001 * w.stoy() : null;
        break;
      }
      case 'stoppeklokke': if (s.gar) s.tid += dt; break;
      case 'kromatografipapir': case 'tlcplate': { // Washburn: h² = K·t
        if (s.flekker?.some((f: Flekk) => f.uv)) { const l = w.worldPose(o.id).pos; visUV(s.flekker, [...w.objects.values()].some((u) => u.type === 'uvlampe' && u.state.pa && String(u.state.nm) === '254' && Math.hypot(...w.worldPose(u.id).pos.map((v, i) => v - l[i])) < 0.15)); }
        const p = proveFor(w, o), maks = utstyr(o.type).hoyde * 100 - 1;
        if (!p || s.front >= maks) break;
        if ((s.flekker ?? []).length && (w.niva(p) - (profilAv(p)?.inner[0][1] ?? 0) * 0.01) * 100 > STARTLINJE + 0.1) { s.flekker = []; w.melding('advarsel', 'Startlinja står under løpemidlet, så fargestoffene løste seg ut i glasset. Bruk mindre løpemiddel, høyst 1 cm i bunnen.', o.id); }
        const L = lopemiddel(p.mix), tlc = o.type === 'tlcplate', K = !L ? 0 : tlc ? 0.06 * L.fart : 0.062 * L.fart; // 0,09 cm²/s for vann på papir
        const fra = Math.max(STARTLINJE, s.front); s.front = Math.min(maks, Math.sqrt(s.front ** 2 + K * dt));
        if (L && s.front > STARTLINJE) for (const f of s.flekker ?? []) { f.Rf = +rfI(p.mix, f, L, tlc).toFixed(2); f.y = (f.y ?? STARTLINJE) + (s.front - fra) * f.Rf; }
        break;
      }
      case 'lakmuspapir': case 'phpapir': { const p = proveFor(w, o), pH = p ? w.analyse(p.id).pH : null; if (p && bleker(p.mix)) blekPapir(o); else if (pH !== null) fargPapir(o, pH); break; }
    }
  }
}

/** Det man leser av akkurat nå. null for ting uten skala eller display. */
export function avles(w: World, o: LabObject, arm?: 'H2' | 'O2'): Avlesning | null {
  const s = o.state;
  switch (o.type) {
    case 'termometer': return s.vis >= 111 ? { verdi: s.vis, tekst: 'over 110', enhet: '°C' } : les(trapp(s.vis, 0.5), 1, '°C');
    case 'temperatursensor': return les(s.vis, 1, '°C');
    case 'phmeter': case 'phelektrode': return les(s.vis ?? null, 2, 'pH');
    case 'konduktivitetsmaler': return les(s.vis ?? 0, s.vis < 1 ? 4 : 2, 'mS/cm');
    case 'vekt': { const mg = o.storrelse === '0.001'; return s.brutto > (mg ? 320 : 2200) ? { verdi: null, tekst: 'Overlast', enhet: 'g' } : les(s.vis ?? 0, mg ? 3 : 2, 'g'); }
    case 'analysevekt': return s.brutto > 220 ? { verdi: null, tekst: 'Overlast', enhet: 'g' } : les(s.vis ?? 0, 3, 'g');
    case 'smeltepunktapparat': return les(s.T ?? 20, 1, '°C');
    case 'torkeskap': return les(s.T ?? 20, 0, '°C');
    case 'byrette': return les(trapp(kapasitet(o) - (o.mix?.volume ?? 0), 0.05), 2, 'mL');
    case 'malesylinder': case 'reagensror': {
      const steg = kapasitet(o) <= 10 ? 0.1 : kapasitet(o) <= 50 ? 0.5 : 1;
      if (s.invertert && o.parent?.slot !== 'munn' && !(o.mix!.volume < 0.1 && s.tett)) return les(trapp(oppsamlet(o), steg), steg < 1 ? 1 : 0, 'mL');
      return o.type === 'reagensror' ? null : les(trapp(w.nivamL(o), steg), steg < 1 ? 1 : 0, 'mL');
    }
    case 'gassproyte': return les(trapp(s.mL, 0.5), 1, 'mL');
    case 'spektrofotometer':
      if (s.vis === null || s.vis === undefined) return { verdi: null, tekst: 'Sett inn kyvette', enhet: '' };
      return s.modus === 'transmittans' ? les(100 * Math.pow(10, -s.vis), 1, '%') : les(s.vis, 3, 'A');
    case 'multimeter': {
      if (s.modus === 'ohm') { const R = s.vis as number | null; return R === null || R === undefined || R > 4e7 ? { verdi: null, tekst: 'O.L', enhet: 'MΩ' } : R >= 1e6 ? les(R / 1e6, 2, 'MΩ') : R >= 1000 ? les(R / 1000, 3, 'kΩ') : les(R, 1, 'Ω'); }
      return s.modus === 'mV' || s.modus === 'mA' ? les((s.vis ?? 0) * 1000, 1, s.modus) : les(s.vis ?? 0, 3, s.modus ?? 'V');
    }
    case 'stromforsyning': return les(s.I ?? 0, 2, 'A');
    case 'varmeplate': return les(s.T, 0, '°C');
    case 'stoppeklokke': { const t = s.tid as number; return { verdi: +t.toFixed(1), tekst: `${Math.floor(t / 60)}:${tall(t % 60, 1).padStart(4, '0')}`, enhet: 's' }; }
    case 'phpapir': if (s.bleket) return { verdi: null, tekst: 'bleket', enhet: '' }; return s.farge ? { verdi: s.pH, tekst: `ca. ${s.pH}`, enhet: 'pH' } : null;
    case 'lakmuspapir': return s.farge ? { verdi: null, tekst: s.bleket ? 'bleket' : lakmusNavn(s.pH, s.variant ?? o.storrelse), enhet: '' } : null;
    case 'hoffmannapparat': return arm ? les(trapp(s[`${arm}mL`], 0.1), 1, 'mL') : { verdi: +trapp(s.H2mL, 0.1).toFixed(1), tekst: `H₂: ${tall(s.H2mL, 1)}  O₂: ${tall(s.O2mL, 1)}`, enhet: 'mL' };
    case 'kromatografipapir': case 'tlcplate': return les(trapp(s.front, 0.1), 1, 'cm');
    default: return null;
  }
}
