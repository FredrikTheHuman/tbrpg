/**
 * De elektriske komponentene: hvilke grener de er i nettet, og hva strømmen gjør med dem (varme, lys, bevegelse, slitasje, brudd).
 * Alt som må huskes ligger i state, så det følger med når benken lagres.
 */
import { Mixture } from '../chem/mixture.ts';
import { anker, elektrodeMasse, utstyr } from './catalog.ts';
import { ELEKTRODEFORM, ohm, PAERER, SAFT, SINKLAG } from './catalog-strom.ts';
import { klem, rot, sub } from './geom.ts';
import { flamme } from './heat.ts';
import { karVed } from './strom-geometri.ts';
import { diode, glodetrad, kilde, kondensator, motor, motstand, regulert, spole, type Diodedata, type Dynamisk, type Gren } from './strom-nett.ts';
import type { LabObject, Vec3 } from './types.ts';
import { stor, type World } from './world.ts';

/** Det en gren har gjort i løpet av et kretssteg: strøm og spenning til slutt, og middelverdier av strøm, I² og effekt. */
export interface Bruk { I: number; U: number; Im: number; I2: number; P: number }
export interface Del {
  o: LabObject; g: Gren[]; dyn?: Dynamisk[];
  /** Energikilde. Brukes når kretsen skal forklares. */ kilde?: boolean;
  /** Bruddet eller retningen som stopper strømmen, til forklaringen av en krets som ikke virker. */ sperre?: string;
  etter(b: Bruk[], dt: number): void;
}

const NVT = 0.02569; // kT/q ved 25 °C
const n2 = (v: number, f: number) => +v.toFixed(f);

// ---------------------------------------------------------------- data

/** Alkaliske batterier: antall celler, indre motstand (ohm) og ladning (C) for et nytt, og varmekapasitet (J/K). */
const BATTERI: Record<string, { n: number; Ri: number; Q: number; C: number }> = { '1.5': { n: 1, Ri: 0.15, Q: 9000, C: 25 }, '4.5': { n: 3, Ri: 0.45, Q: 18000, C: 160 }, '9': { n: 6, Ri: 1.7, Q: 2000, C: 45 } };
/** Tomgangsspenningen til en alkalisk celle, V, når andelen `r` av ladningen er igjen. */
export const cellespenningAlkalisk = (r: number): number => (1.05 + 0.35 * Math.pow(r, 0.6) + 0.18 * Math.pow(r, 8)) * Math.min(1, r / 0.03);
const indre = (r: number) => 1 + 2 * (1 - r) ** 2 + 0.02 / (r + 0.004);

/** Lysdioder. V: spenningen ved 20 mA. */
const LED: Record<string, { V: number; n: number; Rs: number }> = { 'rød': { V: 1.9, n: 2, Rs: 8 }, gul: { V: 2.05, n: 2, Rs: 8 }, 'grønn': { V: 2.2, n: 2.2, Rs: 9 }, 'blå': { V: 3.0, n: 2.6, Rs: 12 }, hvit: { V: 3.1, n: 2.6, Rs: 12 } };
export const leddata = (farge: string): Diodedata => { const d = LED[farge] ?? LED['rød'], nVt = d.n * NVT; return { Is: 0.02 / Math.exp((d.V - 0.02 * d.Rs) / nVt), nVt, Rs: d.Rs }; };
export const DIODE: Diodedata = { Is: 6e-9, nVt: 1.8 * NVT, Rs: 0.04 };
/** Fire silisiumceller i serie: tomgangsspenning 2,3 V og kortslutningsstrøm 150 mA i sterkt lys. */
const SOL = { Iph: 0.15, d: { Is: 0.15 / Math.exp((2.3 - 0.15 * 0.6) / (4 * 1.3 * NVT)), nVt: 4 * 1.3 * NVT, Rs: 0.6 } };

const MOTOR = { k: 0.0075, R: 7, J: 2e-7, Tc: 6e-5, b: 5e-8, c: 0 };
const PROPELL = { J: 1e-6, c: 6e-9 };
const KOND: Record<string, { C: number; V: number; Rs: number; lekk: number }> = { '1000': { C: 1e-3, V: 16, Rs: 0.08, lekk: 1e6 }, '4700': { C: 4.7e-3, V: 16, Rs: 0.04, lekk: 4e5 }, '1F': { C: 1, V: 5.5, Rs: 0.8, lekk: 5e4 } };
/** Spolene: viklingsmotstand i ohm, og induktans uten kjerne i henry. */
const SPOLE: Record<string, { N: number; R: number; L: number }> = { '200': { N: 200, R: 1, L: 6.3e-4 }, '600': { N: 600, R: 6, L: 5.7e-3 } };
const VARME = 5;
/**
 * Rask smeltesikring (F). Varmen i tråden går mot (I/In)², og den smelter ved `grense`. IEC 60127-2, ark 2 (Littelfuse 217): minst 60 min ved 1,5 · In,
 * høyst 30 min ved 2,1 · In, 0,05–2 s ved 2,75 · In, 0,01–0,3 s ved 4 · In og høyst 0,02 s ved 10 · In. Smelteintegralet grense · tau · In² blir 1,2 A²s for 1 A
 * (Littelfuse oppgir 1,07).
 */
const SIKRING = { grense: 2.9, tau: 0.4 };
const sikringsvarme = (varme: number, I2: number, In: number, dt: number): number => varmes(varme, 0, I2 / (In * In), 1, SIKRING.tau, dt);
/** Sikringene i multimeteret, A: 10 A-inngangen og mA-inngangen. */
const MULTISIKRING = [['A', 10], ['mA', 0.4]] as const;
/** Resistivitet ved 20 °C, 10⁻⁸ Ω·m (CRC Handbook). Grafitt varierer mye, 1000 er midt i området for elektrodegrafitt. */
const RESISTIVITET: Record<string, number> = { Ag: 1.59, Cu: 1.68, Al: 2.65, Mg: 4.39, Zn: 5.9, Ni: 6.93, Fe: 9.61, Pt: 10.5, Pb: 20.8, C: 1000 };
/** Overgangen i de to polskruene, Ω (anslag). */
const KLEMMER = 0.002;

/** Motstanden i en LDR ut fra belysningen i lux. */
const ldrMotstand = (lux: number) => 50 + 1e4 * Math.pow(Math.max(lux, 0.05) / 10, -0.7);
/** Innstilt lys 0–1 som lux: 0,1 i mørket, 200 på 0,6 (kveldslys inne) og 30 000 på 1 (dagslys). */
const lux = (lys: number) => 0.1 * Math.pow(10, 5.5 * lys);
/** NTC-termistor, 1 kΩ ved 25 °C, B = 3500 K. T i °C. */
const ntcMotstand = (T: number) => 1000 * Math.exp(3500 * (1 / (T + 273.15) - 1 / 298.15));

// ---------------------------------------------------------------- nytt utstyr

/** Kalles når noe tas fram: elektroden får masse, frukten får saft. `valgt` er det brukeren har bestemt selv. */
export function klargjorStrom(o: LabObject, valgt: Record<string, unknown> = {}): void {
  if (o.type === 'elektrode') {
    const f = ELEKTRODEFORM[o.storrelse ?? 'strimmel'];
    if (valgt.sub === undefined && f?.sub) o.state.sub = f.sub;
    if (o.storrelse === 'galvanisert' && valgt.belegg === undefined) o.state.belegg = { Zn: SINKLAG };
    if (o.state.masse === undefined) o.state.masse = elektrodeMasse(o.state.sub, o.storrelse) + (o.state.belegg?.Zn ?? 0) * 65.38;
  } else if (o.type === 'frukt' && o.mix?.isEmpty) {
    const s = SAFT[o.storrelse ?? 'sitron'], T = o.mix.state.T - 273.15, deler: [string, number][] = [...s.syre, ['KCl', s.KCl]];
    for (const [sub, M] of deler) o.mix.add({ sub, M: M * deler.length, mL: s.mL / deler.length, T }); // som løsninger, så det ikke ser ut som om noe løser seg i frukten
  }
}

const NY: Record<string, string> = {
  batteri: 'Nytt batteri er satt i.', motstand: 'Ny motstand er satt i.', lyspaere: 'Ny pære er skrudd i.', led: 'Ny lysdiode er satt i.', diode: 'Ny diode er satt i.', elmotor: 'Ny motor er satt i.', summer: 'Ny summer er satt i.', sikring: 'Ny sikring er satt i.',
  kondensator: 'Kondensatoren er ladet ut.', spole: 'Ny spole er satt i.', varmespiral: 'Ny varmespiral er satt i.', skyvemotstand: 'Ny skyvemotstand er satt i.', multimeter: 'Ny sikring er satt i multimeteret.',
};
/** Setter inn en ny del. false når det ikke er noe å bytte. */
export function nullstillKomponent(w: World, o: LabObject): boolean {
  if (!NY[o.type]) return false;
  const start = utstyr(o.type).state ?? {}, t = o.type === 'kondensator' && o.state.rok ? 'Ny kondensator er satt i.' : NY[o.type];
  for (const k of ['rest', 'I', 'U', 'uC', 'ladning', 'iL', 'B', 'T', 'royk', 'rok', 'varme', 'slitt', 'rpm', 'lyser', 'lys', 'lyd', 'glod', 'vis']) {
    if (k === 'lys' && o.type !== 'led') continue;
    if (k in start) o.state[k] = start[k]; else delete o.state[k];
  }
  w.kretsNa = true;
  w.melding('info', t, o.id);
  return true;
}

// ---------------------------------------------------------------- hjelpere

/** Temperatur (°C) i noe som får effekten P og gir fra seg varme over motstanden Rth (K/W), med varmekapasitet C (J/K). */
const varmes = (T: number, Ta: number, P: number, Rth: number, C: number, dt: number) => { const mal = Ta + P * Rth; return mal + (T - mal) * Math.exp(-dt / (Rth * C)); };
const romT = (w: World) => w.Tamb - 273.15;
const royk = (T: number, fra: number, til: number) => klem((T - fra) / (til - fra), 0, 1);
function ryk(w: World, o: LabObject, tekst: string, lyd = 'klirr'): void {
  o.state.rok = true; w.melding('advarsel', tekst, o.id); w.lyd(lyd, o.id, 0.3);
}

/** Lys fra pærer, lysdioder og levende lys som treffer komponenten, i lux. */
function lysFra(w: World, o: LabObject): number {
  const p = w.worldPose(o.id).pos; let E = 0;
  for (const x of w.objects.values()) {
    const lm = x.type === 'lyspaere' ? 8 * PAERER[x.storrelse ?? '2.5'].V * PAERER[x.storrelse ?? '2.5'].A * (x.state.lyser ?? 0) ** 2 : x.type === 'led' ? 2 * (x.state.lys ?? 0) ** 2 : x.state.tent && (x.type === 'telys' || x.type === 'stearinlys') ? 12 : 0;
    if (lm < 1e-4) continue;
    const d = Math.max(0.03, Math.hypot(...sub(w.worldPose(x.id).pos, p))); E += lm / (4 * Math.PI * d * d);
  }
  return E;
}
/** Temperaturen føleren på en termistor får, °C: rommet, og det varme den står inntil eller i. */
function termistorT(w: World, o: LabObject): number {
  const p = w.worldPose(o.id).pos, Ta = w.Tamb, v = karVed(w, p); let dT = v && v.mix.volume > 1 ? v.mix.state.T - Ta : 0;
  if (v) return Ta + dT - 273.15;
  for (const x of w.objects.values()) {
    if (x === o) continue;
    const varm = x.mix && !x.mix.isEmpty && x.type !== 'gassproyte' ? x.mix.state.T - Ta : x.type === 'varmeplate' ? (x.state.T as number) + 273.15 - Ta : 0, f = x.state.tent ? flamme(w, x) : null;
    const q = w.worldPose(x.id).pos, d = Math.hypot(q[0] - p[0], q[2] - p[2]);
    if (f) dT += f.W * 0.02 / Math.max(0.05, d) ** 2 / 100;
    if (Math.abs(varm) > 0.5) { const luft = Math.max(0, d - utstyr(x.type).radius - utstyr(o.type).radius), k = 0.85 * Math.exp(-luft / 0.02) * varm; if (Math.abs(k) > Math.abs(dT)) dT = k; }
  }
  return Ta + dT - 273.15;
}

/** Hvor stor del av varmespiralen som er dekket av væske, og beholderen den står i. */
function spiralI(w: World, o: LabObject): { v: LabObject & { mix: Mixture }; andel: number } | null {
  const v = karVed(w, w.verdenspunkt(o.id, anker('varmespiral', 'spiral')));
  if (!v || !v.mix.harPolar) return v && v.mix.volume > 1 ? { v, andel: 1 } : null;
  return { v, andel: klem((w.worldPose(v.id).pos[1] + w.niva(v) - w.worldPose(o.id).pos[1] - 0.004) / 0.025, 0, 1) };
}

// ---------------------------------------------------------------- komponentene

type Bygg = (w: World, o: LabObject, n: (k: string) => string) => Del;

const LAG: Record<string, Bygg> = {
  batteri(w, o, n) {
    const s = o.state, d = BATTERI[o.storrelse ?? '1.5'], E = d.n * cellespenningAlkalisk(s.rest), g = kilde(n('pluss'), n('minus'), E, d.Ri * indre(s.rest));
    s.Ri = n2(g.R, 3);
    return { o, g: [g], kilde: s.rest > 0.01, sperre: s.rest <= 0.01 ? 'er utladet' : undefined, etter([b], dt) {
      s.I = -b.I; s.U = b.U;
      const for0 = s.rest;
      if (b.Im < 0) s.rest = Math.max(0, s.rest + (b.Im * dt) / d.Q);
      if (for0 > 0.05 && s.rest <= 0.05) w.melding('info', 'Batteriet er nesten tomt. Spenningen faller raskt nå.', o.id);
      s.T = varmes(s.T, romT(w), b.I2 * g.R, 300 / d.C, d.C, dt);
      if (b.Im > 0.02 / d.n) w.meldSjelden('lader', 120, 'advarsel', 'Det presses strøm inn i batteriet baklengs. Alkaliske batterier kan ikke lades og kan lekke. Snu batteriet.', o.id);
      if (s.T > 60) w.meldSjelden('varmt', 60, 'fare', 'Batteriet er blitt svært varmt av den store strømmen. Bryt kretsen.', o.id);
    } };
  },
  motstand(w, o, n) {
    const s = o.state, R = ohm(o.storrelse ?? '100');
    if (s.rok) return { o, g: [], sperre: 'er brent av', etter() { s.I = s.U = 0; s.T = varmes(s.T, romT(w), 0, 65, 1.1, 0.1); s.royk = Math.max(0, s.royk - 0.03); } };
    return { o, g: [motstand(n('a'), n('b'), R)], etter([b], dt) {
      s.I = b.I; s.U = b.U; s.T = varmes(s.T, romT(w), b.P, 65, 1.1, dt); s.royk = royk(s.T, 230, 350);
      if (b.P > 2.2) w.meldSjelden('watt', 120, 'advarsel', `Motstanden får ${b.P.toFixed(1).replace('.', ',')} W og tåler 2 W. Den blir svært varm. Bruk en større motstand eller lavere spenning.`, o.id);
      if (s.T > 350) { s.royk = 1; ryk(w, o, 'Motstanden brant av. Effekten P = U · I ble for stor.', 'fres'); }
    } };
  },
  skyvemotstand(w, o, n) {
    const s = o.state, x = klem(s.andel, 0, 1);
    if (s.rok) return { o, g: [], sperre: 'er brent av', etter() { s.I = s.U = 0; } };
    return { o, g: [motstand(n('a'), n('loper'), 100 * x + 0.1), motstand(n('loper'), n('b'), 100 * (1 - x) + 0.1)], etter([p, q], dt) {
      s.I = Math.abs(p.I) > Math.abs(q.I) ? p.I : q.I; s.U = p.U + q.U; s.T = varmes(s.T, romT(w), Math.max(p.I2, q.I2) * 100, 1.6, 75, dt); s.royk = royk(s.T, 300, 450);
      if (Math.max(p.I2, q.I2) > 2) w.meldSjelden('stor', 60, 'advarsel', 'Skyvemotstanden tåler 1,3 A. Skyv løperen så motstanden blir større.', o.id);
      if (s.T > 450) ryk(w, o, 'Tråden i skyvemotstanden brant av. Strømmen ble for stor.', 'fres');
    } };
  },
  metallstrimmel(w, o, n) {
    const s = o.state, C = s.sub === 'C', T = (s.T as number | undefined) ?? romT(w), R = ((RESISTIVITET[s.sub] ?? 10) * 1e-8 * 0.067) / 15e-6 * (C ? 1 : 1 + 0.004 * (T - 20)) + KLEMMER;
    return { o, g: [motstand(n('a'), n('b'), R)], etter([b], dt) {
      s.I = b.I; s.U = b.U; s.T = varmes(T, romT(w), b.P, 25, 5, dt);
      if (s.T > 80) w.meldSjelden('strimmel', 120, 'advarsel', 'Den store strømmen varmer opp metallstrimmelen. Bryt kretsen før du tar på den.', o.id);
    } };
  },
  bryter: (_w, o, n) => bryter(o, n('a'), n('b')),
  trykknapp: (_w, o, n) => bryter(o, n('a'), n('b')),
  vendebryter: (_w, o, n) => ({ o, g: [motstand(n('felles'), n(o.state.stilling === 'b' ? 'b' : 'a'), 0.005)], etter([b]) { o.state.I = b.I; } }),
  lyspaere(w, o, n) {
    const s = o.state, p = PAERER[o.storrelse ?? '2.5'] ?? PAERER['2.5'], P = p.V * p.A, Tn = 2500;
    if (s.rok) return { o, g: [], sperre: 'er røket', etter() { s.I = s.U = s.lyser = 0; s.T = romT(w); } };
    const g = glodetrad(n('pluss'), n('minus'), { R0: p.V / p.A / Math.pow(Tn / 293, 1.2), s: (0.9 * P) / Tn ** 4, l: (0.1 * P) / (Tn - 293), C: (0.1 * P) / (Tn - 293), Ta: w.Tamb }, (s.T ?? 20) + 273.15);
    return { o, g: [g], dyn: [g], etter([b], dt) {
      s.I = b.I; s.U = b.U; s.T = g.y - 273.15;
      const L = Math.min(1.6, Math.exp(-12950 * (1 / g.y - 1 / Tn))); s.lyser = L < 0.004 ? 0 : L;
      // Levetiden går som spenningen i trettende potens: 10 timer på merkespenningen, sekunder på det dobbelte.
      s.slitt = Math.min(1, (s.slitt ?? 0) + (Math.pow(g.y / Tn, 34) / 36000) * dt);
      const V = o.storrelse?.replace('.', ',') ?? '2,5';
      if (Math.abs(b.U) > 1.3 * p.V && s.slitt < 1) w.meldSjelden('over', 60, 'advarsel', `Pæra er laget for ${V} V og får for høy spenning. Den lyser sterkt, men varer ikke lenge.`, o.id);
      if (s.slitt >= 1) { s.lyser = 0; ryk(w, o, `Pæra røk. Den tåler bare ${V} V, så skru ned spenningen eller sett en større motstand i serie.`); }
    } };
  },
  led(w, o, n) {
    const s = o.state;
    if (s.rok) return { o, g: [], sperre: 'er brent av', etter() { s.I = s.U = s.lys = 0; } };
    return { o, g: [diode(n('pluss'), n('minus'), leddata(o.storrelse ?? 'rød'))], etter([b], dt) {
      s.I = b.I; s.U = b.U; s.lys = b.Im > 2e-6 ? Math.min(1.5, Math.sqrt(b.Im / 0.02)) : 0;
      if (b.Im > 0.032) w.meldSjelden('ledstrom', 60, 'advarsel', `Det går ${Math.round(b.Im * 1000)} mA gjennom lysdioden, og den tåler bare 30 mA. Sett en motstand i serie, for eksempel 100–330 Ω.`, o.id);
      s.slitt = Math.max(0, (s.slitt ?? 0) + ((Math.pow(b.Im / 0.05, 4) - 1) / 60) * dt * (b.Im > 0 ? 1 : 0));
      if (b.Im <= 0.05) s.slitt = Math.max(0, s.slitt - dt / 60);
      if (s.slitt >= 1) { s.lys = 0; ryk(w, o, 'Lysdioden brant av fordi strømmen ble for stor. En lysdiode må alltid ha en motstand i serie.', 'smell'); }
    } };
  },
  diode(w, o, n) {
    const s = o.state;
    if (s.rok) return { o, g: [], sperre: 'er brent av', etter() { s.I = s.U = 0; } };
    return { o, g: [diode(n('pluss'), n('minus'), DIODE)], etter([b], dt) {
      s.I = b.I; s.U = b.U; s.T = varmes(s.T, romT(w), b.P, 60, 0.4, dt);
      if (s.T > 200) ryk(w, o, 'Dioden brant av. Den tåler 1 A.', 'smell');
    } };
  },
  elmotor(w, o, n) {
    const s = o.state, prop = w.barn(o.id, 'aksel').find((x) => x.type === 'propell');
    const stopp = () => { s.rpm *= 0.8; if (Math.abs(s.rpm) < 20) s.rpm = 0; if (prop) { prop.state.rpm = s.rpm; prop.state.luft = n2(s.rpm * 0.00125, 2); } };
    if (s.rok) return { o, g: [], sperre: 'er brent av', etter() { s.I = s.U = 0; stopp(); } };
    const g = motor(n('pluss'), n('minus'), { ...MOTOR, J: MOTOR.J + (prop ? PROPELL.J : 0), c: prop ? PROPELL.c : 0 }, (s.rpm * Math.PI) / 30);
    return { o, g: [g], dyn: [g], etter([b], dt) {
      s.I = b.I; s.U = b.U; s.rpm = n2((g.y * 30) / Math.PI, 1);
      if (prop) { prop.state.rpm = s.rpm; prop.state.luft = n2(s.rpm * 0.00125, 2); }
      s.T = varmes(s.T, romT(w), b.I2 * MOTOR.R, 40, 15, dt); s.royk = royk(s.T, 120, 150);
      if (Math.abs(b.U) > 7) w.meldSjelden('over', 60, 'advarsel', 'Motoren er laget for høyst 6 V. Den går for fort og blir varm.', o.id);
      if (s.T > 150) ryk(w, o, 'Viklingen i motoren brant av.', 'fres');
    } };
  },
  summer(w, o, n) {
    const s = o.state;
    if (s.rok) return { o, g: [], sperre: 'er ødelagt', etter() { s.I = s.U = s.lyd = s.hz = 0; } };
    return { o, g: [diode(n('pluss'), n('minus'), { Is: 1e-9, nVt: 0.07, Rs: 85 })], etter([b]) {
      s.I = b.I; s.U = b.U; s.lyd = n2(klem((b.Im - 0.001) / 0.03, 0, 1), 3); s.hz = s.lyd ? 2300 : 0;
      if (b.U > 9) ryk(w, o, 'Summeren ble ødelagt. Den tåler høyst 6 V.', 'smell');
    } };
  },
  sikring(w, o, n) {
    const s = o.state, In = parseFloat(o.storrelse ?? '1');
    if (s.rok) return { o, g: [], sperre: 'er gått', etter() { s.I = s.U = 0; } };
    return { o, g: [motstand(n('a'), n('b'), 0.1 / In)], etter([b], dt) {
      s.I = b.I; s.U = b.U; s.varme = sikringsvarme(s.varme, b.I2, In, dt);
      if (s.varme > SIKRING.grense) ryk(w, o, `Sikringen gikk. Strømmen var mye større enn ${String(In).replace('.', ',')} A. Finn feilen før du setter inn en ny.`);
    } };
  },
  kondensator(w, o, n) {
    const s = o.state, d = KOND[o.storrelse ?? '1000'];
    if (s.rok) return { o, g: [], sperre: 'er ødelagt', etter() { s.I = s.U = s.ladning = 0; } };
    const g = kondensator(n('pluss'), n('minus'), d.C, d.Rs, s.uC);
    return { o, g: [g], dyn: [g], etter([b], dt) {
      s.uC = g.y * Math.exp(-dt / (d.lekk * d.C)); s.U = s.uC; s.I = b.I; s.ladning = d.C * s.uC;
      const feil = s.uC > 1.25 * d.V || (s.uC < -1.5 && o.storrelse !== '1F');
      s.slitt = feil ? (s.slitt ?? 0) + dt / (s.uC < 0 ? 4 : 1.5) : 0;
      if (s.uC < -0.5) w.meldSjelden('polaritet', 60, 'fare', 'Kondensatoren er koblet feil vei. Elektrolyttkondensatorer kan sprekke når pluss og minus byttes.', o.id);
      if (s.slitt >= 1) { s.uC = 0; ryk(w, o, s.U < 0 ? 'Kondensatoren sprakk fordi den sto feil vei.' : `Kondensatoren sprakk. Den tåler ${String(d.V).replace('.', ',')} V.`, 'smell'); }
    } };
  },
  spole(w, o, n) {
    const s = o.state, d = SPOLE[o.storrelse ?? '600'];
    if (s.rok) return { o, g: [], sperre: 'er brent av', etter() { s.I = s.U = s.B = 0; s.iL = 0; } };
    const g = spole(n('a'), n('b'), d.L * (s.kjerne ? 8 : 1), d.R, s.iL ?? 0);
    return { o, g: [g], dyn: [g], etter([b], dt) {
      s.iL = g.y; s.I = b.I; s.U = b.U; s.B = spolefelt(d.N * g.y, s.kjerne);
      s.T = varmes(s.T, romT(w), b.I2 * d.R, 8, 60, dt); s.royk = royk(s.T, 130, 180);
      if (s.T > 90) w.meldSjelden('varm', 60, 'advarsel', 'Spolen er svært varm. Bruk mindre strøm eller bryt kretsen innimellom.', o.id);
      if (s.T > 180) ryk(w, o, 'Isolasjonen i spolen brant opp. Strømmen ble for stor.', 'fres');
    } };
  },
  solcelle(w, o, n) {
    const s = o.state, lys = Math.min(1, s.lys + lysFra(w, o) / 5e4), g = diode('', '', SOL.d, 5e-4, SOL.Iph * lys);
    g.a = n('pluss'); g.b = n('minus');
    return { o, g: [g], kilde: lys > 0.005, etter([b]) {
      s.I = -b.I; s.U = b.U;
      if (b.I > 0.2) w.meldSjelden('bak', 120, 'advarsel', 'Det presses strøm baklengs gjennom solcella fra en annen spenningskilde, og den blir varm. Sett en diode i serie, så strømmen bare kan gå ut av solcella.', o.id);
    } };
  },
  haandgenerator(w, o, n) {
    const s = o.state, E = 2.5 * s.fart;
    return { o, g: [kilde(n('pluss'), n('minus'), E, 6)], kilde: Math.abs(E) > 0.05, etter([b]) {
      s.I = -b.I; s.U = b.U;
      if (Math.abs(b.Im) > 0.25 && Math.abs(s.fart) > 0.5) w.meldSjelden('tung', 120, 'info', 'Det er tungt å sveive nå, for generatoren leverer mye strøm. Arbeidet ditt blir til elektrisk energi.', o.id);
    } };
  },
  varmespiral(w, o, n) {
    const s = o.state;
    if (s.rok) return { o, g: [], sperre: 'er brent av', etter(_b, dt) { s.I = s.U = 0; s.glod = 0; s.T = varmes(s.T, romT(w), 0, 30, 1.2, dt); } };
    return { o, g: [motstand(n('a'), n('b'), VARME)], etter([b], dt) {
      s.I = b.I; s.U = b.U;
      const v = spiralI(w, o), vat = v?.andel ?? 0, Tv = (v?.v.mix.state.T ?? w.Tamb) - 273.15;
      if (v && vat > 0) { w.rt(v.v.id).elW += b.P * vat; w.rt(v.v.id).aktivTil = Math.max(w.rt(v.v.id).aktivTil, w.t + 1); }
      // I væske holder den seg noen grader over væsken. I luft må den gløde for å bli kvitt effekten.
      const Ta = romT(w), P = b.P * (1 - vat), K = (T: number) => 0.008 * (T - Ta) + 2.7e-11 * ((T + 273.15) ** 4 - w.Tamb ** 4);
      if (vat > 0.95) s.T = varmes(s.T, Tv, b.P, 0.25, 4, dt);
      else for (let i = 0, h = dt / 4; i < 4; i++) { const k = 0.008 + 1.08e-10 * (s.T + 273.15) ** 3; s.T += ((P - K(s.T)) / k) * (1 - Math.exp((-h * k) / 1.2)); }
      s.glod = klem((s.T - 500) / 500, 0, 1);
      if (vat < 0.5 && s.T > 200) w.meldSjelden('torr', 60, 'fare', 'Varmespiralen er ikke dekket av væske og blir glødende. Skru av strømmen og sett den ned i vannet først.', o.id);
      if (s.T > 1050) ryk(w, o, 'Varmespiralen brant av fordi den sto tørt.', 'fres');
    } };
  },
  ldr(w, o, n) {
    const s = o.state; s.R = n2(ldrMotstand(lux(s.lys) + lysFra(w, o)), 1);
    return { o, g: [motstand(n('a'), n('b'), s.R)], etter([b]) { s.I = b.I; s.U = b.U; } };
  },
  termistor(w, o, n) {
    const s = o.state; s.R = n2(ntcMotstand(s.T), 1);
    return { o, g: [motstand(n('a'), n('b'), s.R)], etter([b], dt) { s.I = b.I; s.U = b.U; s.T = varmes(s.T, termistorT(w, o), b.P, 60, 0.12, dt); } };
  },
  stromforsyning(w, o, n) {
    const s = o.state;
    if (!s.pa || !(s.U > 0)) return { o, g: [], sperre: s.pa ? 'er stilt på 0 V' : 'er ikke slått på', etter() { s.I = 0; s.Uut = 0; s.begrenset = false; } };
    return { o, g: [regulert(n('pluss'), n('minus'), s.U, s.Imaks)], kilde: true, etter([b]) {
      s.I = -b.I; s.Uut = b.U; s.begrenset = -b.I > 0.97 * s.Imaks && b.U < 0.97 * s.U;
      if (s.begrenset && b.U > 0.25 * s.U) w.meldSjelden('grense', 1800, 'info', 'Strømforsyningen har nådd strømgrensen, så spenningen er lavere enn innstilt.', o.id);
    } };
  },
  multimeter(w, o, n) {
    const s = o.state, m = s.modus as string, g: Gren[] = [], i: { A?: number; mA?: number; V?: number } = {};
    const brukt = (k: string) => w.tubes.some((t) => (t.fra === o.id && t.kontaktFra === k) || (t.til === o.id && t.kontaktTil === k));
    if (m === 'ohm') { i.V = g.length; g.push(kilde(n('pluss'), n('minus'), 1.5, 1e4)); } else if (m !== 'A' && m !== 'mA') { i.V = g.length; g.push(motstand(n('pluss'), n('minus'), 1e7)); }
    if (!s.rok) { // strøminngangene er kortsluttet gjennom en liten motstand uansett hva bryteren står på
      if (m === 'A' || brukt('pluss_a')) { i.A = g.length; g.push(motstand(n('pluss_a'), n('minus'), 0.05)); }
      if (m === 'mA' || brukt('pluss_ma')) { i.mA = g.length; g.push(motstand(n('pluss_ma'), n('minus'), 1)); }
    }
    return { o, g, sperre: s.rok && i.V === undefined ? 'har brent sikring' : undefined, etter(b, dt) {
      const v = i.V === undefined ? undefined : b[i.V], a = i[m === 'A' ? 'A' : 'mA'];
      s.vis = m === 'A' || m === 'mA' ? (a === undefined ? 0 : b[a].Im) : m === 'ohm' ? (Math.abs(v!.I) < 2.5e-8 ? null : Math.abs(v!.U / v!.I)) : v!.U;
      if (m === 'ohm' && (v!.U > 1.52 || v!.U < -0.01)) { s.vis = null; w.meldSjelden('ohm', 60, 'advarsel', 'Motstand måles uten spenning på. Koble fra spenningskilden før du måler.', o.id); }
      for (const [k, In] of MULTISIKRING) {
        const j = i[k]; if (j === undefined) continue;
        const f = `varme${k}`; s[f] = sikringsvarme(s[f] ?? 0, b[j].I2, In, dt);
        if (s[f] > SIKRING.grense) { s.varmeA = s.varmemA = 0; s.vis = 0; ryk(w, o, k === 'A' ? 'Sikringen i multimeteret gikk. Et amperemeter har nesten ingen motstand og må aldri kobles rett over en spenningskilde. Koble det i serie.' : 'Sikringen i multimeteret gikk. mA-området tåler 0,4 A. Sett inn en ny sikring og bruk A-området.'); break; }
      }
    } };
  },
};
function bryter(o: LabObject, a: string, b: string): Del {
  if (!o.state.pa) return { o, g: [], sperre: 'er åpen', etter() { o.state.I = 0; } };
  return { o, g: [motstand(a, b, 0.005)], etter([x]) { o.state.I = x.I; o.state.U = x.U; } };
}
export const erKomponent = (type: string) => type in LAG;
export const komponent = (w: World, o: LabObject, node: (k: string) => string): Del => LAG[o.type](w, o, node);

// ---------------------------------------------------------------- magnetisme

/** Flukstettheten ved polen av spolen, T, for NI amperevindinger. Jernet går i metning rundt 1,2 T. */
const spolefelt = (NI: number, kjerne: boolean) => { const B0 = (4e-7 * Math.PI * NI) / 0.05; return n2(kjerne ? 1.2 * Math.tanh((15 * B0) / 1.2) : B0, 6); };

/** Bindersene kjernen løfter fra den nærmeste skåla. De faller tilbake når strømmen brytes. */
export function binders(w: World): void {
  for (const o of w.objects.values()) if (o.type === 'spole') {
    const s = o.state, NI = Math.abs(((s.iL as number) ?? 0) * SPOLE[o.storrelse ?? '600'].N), x = NI / 500, evne = Math.min(30, Math.floor((s.kjerne ? 1 : 0.05) * ((40 * x * x) / (x * x + 1))));
    let sk = s.skal ? w.objekt(s.skal) : undefined;
    if (s.binders > evne) { if (sk) sk.state.antall += s.binders - evne; if (!sk || evne === 0) s.skal = undefined; s.binders = evne; continue; }
    if (evne <= s.binders) continue;
    const p = w.verdenspunkt(o.id, anker('spole', 'kjerne'));
    if (!s.binders) sk = [...w.objects.values()].filter((b) => b.type === 'binders').map((b) => ({ b, d: Math.hypot(...sub(w.worldPose(b.id).pos, p)) })).sort((a, b) => a.d - b.d).filter((q) => q.d < 0.13)[0]?.b;
    else if (sk && Math.hypot(...sub(w.worldPose(sk.id).pos, p)) > 0.13) sk = undefined; // skåla er flyttet, men de som henger, blir hengende
    if (!sk) continue;
    const ta = Math.min(evne - s.binders, sk.state.antall); if (ta <= 0) continue;
    if (!s.binders) w.lyd('klirr', o.id, 0.15);
    s.skal = sk.id; s.binders += ta; sk.state.antall -= ta;
  }
}

const JORD = 15e-6; // vannrett komponent i Norge, T
/** Feltet fra en rett lederbit fra a til b med strømmen I, i punktet p (Biot–Savart). */
function ledningsfelt(a: Vec3, b: Vec3, I: number, p: Vec3): Vec3 {
  const l = sub(b, a), L = Math.hypot(...l); if (L < 1e-6) return [0, 0, 0];
  const e: Vec3 = [l[0] / L, l[1] / L, l[2] / L], r = sub(p, a), s = r[0] * e[0] + r[1] * e[1] + r[2] * e[2];
  const kr: Vec3 = [e[1] * r[2] - e[2] * r[1], e[2] * r[0] - e[0] * r[2], e[0] * r[1] - e[1] * r[0]], d2 = Math.max(Math.hypot(...kr) ** 2, 9e-6);
  const k = ((1e-7 * I) / d2) * (s / Math.sqrt(s * s + d2) + (L - s) / Math.sqrt((L - s) ** 2 + d2));
  return [kr[0] * k, kr[1] * k, kr[2] * k];
}
function dipolfelt(m: Vec3, r: Vec3): Vec3 {
  const R = Math.max(0.02, Math.hypot(...r)), q = (3 * (m[0] * r[0] + m[1] * r[1] + m[2] * r[2])) / R ** 5;
  return [0, 1, 2].map((i) => 1e-7 * (q * r[i] - m[i] / R ** 3)) as Vec3;
}
/** Magnetfeltet i et punkt: jorda, ledninger med strøm, spoler og stavmagneter, T. `punkt` gir kontaktpunktet til en ledning. */
export function magnetfelt(w: World, p: Vec3, punkt: (id: string, kontakt?: string) => Vec3): Vec3 {
  const B: Vec3 = [0, 0, -JORD], legg = (v: Vec3) => { B[0] += v[0]; B[1] += v[1]; B[2] += v[2]; };
  for (const t of w.tubes) if (t.med === 'ledning' && Math.abs(t.A ?? 0) > 1e-3) legg(ledningsfelt(punkt(t.fra, t.kontaktFra), punkt(t.til, t.kontaktTil), t.A!, p));
  for (const o of w.objects.values()) {
    if (o.type === 'spole' && o.state.iL) {
      const m = SPOLE[o.storrelse ?? '600'].N * o.state.iL * 5e-4 * (o.state.kjerne ? 6 : 1), P = w.worldPose(o.id), c = w.verdenspunkt(o.id, [0, anker('spole', 'kjerne')[1], anker('spole', 'kjerne')[2]]);
      legg(dipolfelt(rot(P.quat, [m, 0, 0]), sub(p, c)));
    } else if (o.type === 'magnet') {
      const n = w.verdenspunkt(o.id, anker('magnet', 'nord')), s = w.verdenspunkt(o.id, anker('magnet', 'sor')), l = sub(n, s), L = Math.hypot(...l) || 1;
      legg(dipolfelt(l.map((x) => (0.5 * x) / L) as Vec3, sub(p, [(n[0] + s[0]) / 2, (n[1] + s[1]) / 2, (n[2] + s[2]) / 2])));
    }
  }
  return B;
}
/** Kompassnåla svinger inn mot feltet som en dempet pendel. */
export function kompass(w: World, o: LabObject, punkt: (id: string, kontakt?: string) => Vec3, dt: number): void {
  const P = w.worldPose(o.id), B = magnetfelt(w, [P.pos[0], P.pos[1] + 0.008, P.pos[2]], punkt), x = rot(P.quat, [0, 0, -1]), hus = Math.atan2(-x[0], -x[2]);
  const mal = Math.atan2(-B[0], -B[2]) - hus, w0 = 3.9 * Math.sqrt(Math.min(60, Math.hypot(B[0], B[2]) / JORD)), s = o.state;
  for (let i = 0, n = Math.max(1, Math.ceil(dt / 0.01)), h = dt / n; i < n; i++) { s.vfart += (-w0 * w0 * Math.sin(s.vinkel - mal) - 1.6 * s.vfart - 0.35 * w0 * s.vfart) * h; s.vinkel += s.vfart * h; }
  if (s.vinkel > Math.PI) s.vinkel -= 2 * Math.PI; else if (s.vinkel < -Math.PI) s.vinkel += 2 * Math.PI;
}
