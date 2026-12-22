/**
 * Elektriske kretser: elektroder, saltbroer, ledninger, multimeter, lyspære og strømforsyning.
 *
 * Hver elektrode regnes som summen av alle halvreaksjonene som er mulige på overflaten (Butler–Volmer med
 * diffusjonsgrense). Cellespenning, elektrolyseprodukter, spenningstap og korrosjon av et metall som står i en løsning
 * uten at det er koblet til noe, følger da av det samme regnestykket. chem/electro.ts gjør det samme for én celle med to
 * elektroder; her er nettet vilkårlig, så flere celler i serie, lyspærer og amperemetre virker. tests/lab-strom.test.ts
 * holder de to samstemte.
 */
import { component, substance } from '../chem/registry.ts';
import type { Mixture } from '../chem/mixture.ts';
import type { RedoxCouple, Ref } from '../chem/types.ts';
import { cellespenning, type Celle } from '../chem/electro.ts';
import { nernst, passivering } from '../chem/redoxmotor.ts';
import { molarMasse } from '../chem/formula.ts';
import { psatVann, Rbar } from '../chem/gases.ts';
import { COUPLES } from '../chem/data/redox.ts';
import { elektrodeOmkrets } from './catalog.ts';
import { klem } from './geom.ts';
import type { LabObject, ObjId } from './types.ts';
import { stor, type World } from './world.ts';

type Beholder = LabObject & { mix: Mixture };
const F = 96485.332, R = 8.314462;

/** log10 av utvekslingsstrømtettheten for hydrogen, A/cm² i sur løsning. Tafel-helningen er 118 mV per dekade. */
const H2_I0: Record<string, number> = { Pt: -3, Ni: -5.2, Fe: -5.5, Ag: -6, Cu: -6.7, C: -7, Al: -8, Zn: -10.3, Mg: -12, Pb: -12 };
/** Det samme for oksygen. Gir omtrent 0,8 V overspenning på platina ved 1 mA/cm². */
const O2_I0: Record<string, number> = { Pt: -9.6, C: -10.5, Ni: -9 };
/**
 * Metaller som alltid har et oksidlag. Potensialet man måler (V mot SHE) er mye høyere enn E°, og strømmen er liten til
 * laget brytes ned av syre, base eller klorid. Verdiene følger den praktiske spenningsrekka for metaller i saltløsning.
 */
const FILM: Record<string, { E: number; Ebase: number; i: number }> = { Al: { E: -0.65, Ebase: -1.4, i: 1e-5 }, Mg: { E: -1.4, Ebase: -1.4, i: 5e-3 } };
const DELTA = 0.04; // cm diffusjonslag uten omrøring

/** Parene som faktisk går på en elektrode. Nitrat, sulfat og organiske stoffer er for trege, og Cu⁺ disproporsjonerer. */
const AKTIVE = COUPLES.filter((c) => c.id !== 'H+/H2' && c.id !== 'O2/H2O' && c.id !== 'Al+3/Al' && c.id !== 'Mg+2/Mg' && c.id !== 'Cu+/Cu' && (/^[A-Z][a-z]?\+\d?\/[A-Z][a-z]?$/.test(c.id) ||
  ['AgCl/Ag', 'PbSO4/Pb', 'PbO2/PbSO4', 'PbO2/Pb+2', 'Fe+3/Fe+2', 'Fe(CN)6-3/-4', 'Sn+4/Sn+2', 'VO2+/VO+2', 'VO+2/V+3', 'V+3/V+2', 'MnO4-/Mn+2', 'MnO2/Mn+2', 'Cr+3/CrO4', 'Cl2/Cl-', 'Br2/Br-', 'I2/I-'].includes(c.id)));
const par = (id: string) => COUPLES.find((c) => c.id === id)!;
const H2 = par('H+/H2'), O2 = par('O2/H2O'), AL = par('Al+3/Al'), MG = par('Mg+2/Mg');

/** Én halvreaksjon på en elektrode. fa/fk er andelen av oksidasjon og reduksjon som er mulig, La/Lk største strøm. */
interface Ledd { c: RedoxCouple; E: number; i0: number; sa: number; sk: number; fa: number; fk: number; La: number; Lk: number; I: number }
interface Elektrode {
  id: ObjId; o: LabObject; v: Beholder; node: string; sol: string; sub: string; A: number; R: number; ledd: Ledd[];
  /** −1 i venstre arm av et U-rør, +1 i høyre. */
  arm: number; I: number; E: number; ror?: 'H2mL' | 'O2mL';
}
interface Motstand { a: string; b: string; R: number; I: number; tube?: World['tubes'][number]; o?: LabObject }
interface Kilde { a: string; b: string; U: number; Im: number; I: number; o: LabObject }

const strom = (l: Ledd, E: number): number => {
  const p = l.i0 * l.fa * Math.exp(Math.min(80, l.sa * (E - l.E))), q = l.i0 * l.fk * Math.exp(Math.min(80, -l.sk * (E - l.E)));
  return (p - q) / (1 + p / l.La + q / l.Lk);
};
const helning = (l: Ledd, E: number): number => {
  const p = l.i0 * l.fa * Math.exp(Math.min(80, l.sa * (E - l.E))), q = l.i0 * l.fk * Math.exp(Math.min(80, -l.sk * (E - l.E)));
  const n = 1 + p / l.La + q / l.Lk, dp = l.sa * p, dq = -l.sk * q;
  return ((dp - dq) * n - (p - q) * (dp / l.La + dq / l.Lk)) / (n * n);
};

// ---------------------------------------------------------------- halvreaksjonene på en elektrode

const erMetall = (r: string) => !!substance.get(r)?.metallisk || !!H2_I0[r];
const M = (sub: string) => molarMasse(substance.get(sub)?.formula ?? sub);
/** Molvolum i cm³ for belegg. */
const molvol = (sub: string) => M(sub) / (substance.get(sub)?.tetthet ?? 5);

/** Hvor stor del av overflaten et belegg dekker, og hvilket metall som ligger ytterst. */
function overflate(e: { o: LabObject; sub: string; A: number }): { dekket: number; ytterst: string; andel: Record<string, number> } {
  const b: Record<string, number> = e.o.state.belegg ?? {}, andel: Record<string, number> = {};
  let dekket = 0, ytterst = e.sub, mx = 0;
  for (const k in b) {
    if (!(b[k] > 0) || k === e.sub) continue;
    const um = ((b[k] * molvol(k)) / Math.max(e.A, 0.1)) * 1e4, a = 1 - Math.exp(-um / 0.25);
    andel[k] = a; dekket = Math.max(dekket, a);
    if (a > mx && erMetall(k)) { mx = a; if (a > 0.5) ytterst = k; }
  }
  return { dekket, ytterst, andel };
}

function byggLedd(w: World, e: Elektrode): Ledd[] {
  const m = e.v.mix, T = m.state.T, f = F / (R * T), pH = m.pH ?? 7, V = m.Vp, A = e.A, ut: Ledd[] = [];
  const rt = w.rt(e.v.id), d = DELTA / (1 + 6 * rt.stir + Math.min(3, (rt.mem.elBobler ?? 0) * 5)), fl = overflate(e);
  const grunn = Math.max(0.12, 1 - fl.dekket); // avsatt metall er porøst, så underlaget reagerer fortsatt litt
  const film: Record<string, number> = e.o.state.film ?? {};
  const total = (r: Ref) => { const id = r.slice(3), c = m.conc(r), n = id === 'H+' ? undefined : m.state.aq[id]; return Math.max(c, n ? n / V : 0); };
  const diff = (n: number, c: number, nu: number, D = 1e-5) => (n * F * A * D * c) / 1000 / (nu * d);
  const fast = (sub: string) => { // mol som sitter på elektroden og andel av flaten
    if (sub === e.sub && sub !== 'C' && sub !== 'Pt') return { n: e.o.state.masse / M(sub), a: grunn };
    const n = e.o.state.belegg?.[sub] ?? 0; return { n, a: fl.andel[sub] ?? 0 };
  };

  const sulfat = total('aq:SO4-2') > 0.02; // da går bly via PbSO₄
  for (const c of AKTIVE) {
    if (sulfat && (c.id === 'PbO2/Pb+2' || c.id === 'Pb+2/Pb')) continue;
    let fa = 1, fk = 1, La = Infinity, Lk = Infinity, co = 1, cr = 1;
    for (const r in c.red) {
      if (r.startsWith('s:')) { const q = fast(r.slice(2)); fa = Math.min(fa, q.n > 1e-10 ? q.a : 0); La = Math.min(La, (c.n * F * q.n) / 2); }
      else if (r !== 'H2O' && r !== 'aq:H+') { const x = total(r); if (x < 1e-8) fa = 0; La = Math.min(La, diff(c.n, x, c.red[r])); cr = Math.max(m.conc(r), 1e-7); }
    }
    for (const r in c.ox) {
      if (r.startsWith('s:')) { const q = fast(r.slice(2)); fk = Math.min(fk, q.n > 1e-10 ? q.a : 0); Lk = Math.min(Lk, (c.n * F * q.n) / 2); }
      else if (r !== 'H2O' && r !== 'aq:H+') { const x = total(r); if (x < 1e-8) fk = 0; Lk = Math.min(Lk, diff(c.n, x, c.ox[r])); co = Math.min(co === 1 ? Infinity : co, Math.max(m.conc(r), 1e-7)); }
    }
    if (c.pH && (pH < c.pH[0] || pH > c.pH[1])) fk = 0;
    if (!fa && !fk) continue;
    if (fa && c.id === 'Pb+2/Pb') fa *= passivering('Pb', { c: (r: Ref) => m.conc(r), n: (r: Ref) => m.mol(r), V, pH });
    const i0 = A * (c.eta === undefined || c.eta < 0.01 ? 1e-2 : 1e-3 * Math.pow(10, (-Math.min(c.eta, 0.07) * c.n) / 0.118)) * Math.sqrt(co * cr);
    ut.push({ c, E: nernst(c, (r) => m.conc(r), T, pH), i0, sa: (c.n / 2) * f, sk: (c.n / 2) * f, fa, fk, La: Math.max(La, 1e-15), Lk: Math.max(Lk, 1e-15), I: 0 });
  }

  let kat = 1; // et tett oksidlag leder dårlig, så lite kan reduseres på det
  for (const c of [AL, MG]) {
    const metall = c === AL ? 'Al' : 'Mg', q = fast(metall), x = FILM[metall];
    if (q.n < 1e-10 || !q.a) continue;
    const apen = c === AL ? passivering('Al', { c: (r: Ref) => m.conc(r), n: (r: Ref) => m.mol(r), V, pH }) : Math.min(1, Math.pow(10, -pH) * 5 + m.conc('aq:Cl-') * 0.02);
    const E = x.E + (x.Ebase - x.E) * klem((pH - 10) / 3, 0, 1);
    ut.push({ c, E, i0: A * (c === AL ? 1e-6 + apen * 1e-4 : 1e-5 + apen * 1e-3), sa: 2.303 / 0.06, sk: 0, fa: q.a, fk: 0, La: A * (x.i + 0.3 * apen), Lk: 1, I: 0 });
    if (metall === e.sub) kat = Math.max(fl.dekket, c === AL ? 0.01 + 0.99 * apen : 0.3 + 0.7 * apen);
  }

  const lt = 2.303 / f, inn = w.t - (rt.mem.boblerInn?.t ?? -9) < 3 ? rt.mem.boblerInn.andel ?? {} : {}, cap = 1e-6 * A;
  const pH2 = Math.min(1, Math.max(inn.H2 ?? 0, (film.H2 ?? 0) / cap));
  ut.push({ c: H2, E: -lt * pH, i0: A * kat * Math.pow(10, H2_I0[fl.ytterst] ?? -7), sa: 19.5, sk: 19.5, fa: pH2, fk: 1, La: Math.max(1e-15, A * 1e-3 * pH2), Lk: Infinity, I: 0 });
  const cO = m.conc('aq:O2'), pO2 = Math.min(1, Math.max(inn.O2 ?? 0, (film.O2 ?? 0) / cap, cO / 1.3e-3));
  ut.push({ c: O2, E: 1.229 - lt * pH, i0: A * kat * Math.pow(10, O2_I0[fl.ytterst] ?? -10), sa: 19.5, sk: 19.5, fa: 1, fk: pO2, La: Infinity, Lk: Math.max(1e-15, kat * (diff(4, cO, 1, 2e-5) + A * 1e-3 * Math.min(1, (film.O2 ?? 0) / cap))), I: 0 });
  return ut;
}

// ---------------------------------------------------------------- nettet

function samle(w: World): { el: Elektrode[]; mot: Motstand[]; kil: Kilde[] } {
  const el: Elektrode[] = [], mot: Motstand[] = [], kil: Kilde[] = [], vaate = new Set<ObjId>();
  const leg = (o: LabObject, v: Beholder, x: Partial<Elektrode>) => {
    const kappa = Math.max(1e-6, w.analyse(v.id).konduktivitet / 1000), A = x.A!, trang = v.type === 'u-ror' ? 4 : v.type === 'hoffmannapparat' ? 3 : 1;
    const e: Elektrode = { id: o.id, o, v, node: o.id, sol: `~${v.id}`, sub: 'Pt', A, R: (trang * 4) / (kappa * Math.max(A, 0.5)), ledd: [], arm: 0, I: 0, E: 0, ...x } as Elektrode;
    e.ledd = byggLedd(w, e);
    el.push(e); vaate.add(v.id);
  };
  for (const o of w.objects.values()) {
    if (o.type === 'elektrode' && o.parent) {
      const v = w.objekt(o.parent.id) as Beholder | undefined, s = w.spor(o);
      if (!v?.mix || s?.kind !== 'i' || !v.mix.harPolar) continue;
      const dyp = klem((w.worldPose(v.id).pos[1] + w.niva(v) - w.worldPose(o.id).pos[1]) * 100, 0, 9), sub = o.state.sub as string;
      if (dyp < 0.1 || (o.state.masse ?? 1) <= 0) continue;
      if (o.state.masse === undefined) o.state.masse = utstyrmasse(w, o);
      leg(o, v, { sub, A: elektrodeOmkrets(sub) * dyp, arm: v.type === 'u-ror' ? (o.parent.slot === 'venstre' ? -1 : 1) : 0 });
    } else if (o.type === 'hoffmannapparat' && o.mix?.harPolar && o.mix.volume > 60) {
      for (const p of ['+', '-'] as const) {
        const ror = p === '+' ? 'O2mL' : 'H2mL';
        if (Math.max(o.state.O2mL, o.state.H2mL) >= 50) { w.meldSjelden(`full:${o.id}`, 120, 'info', 'Den ene armen er full av gass. Slipp ut gassen for å fortsette.', o.id); continue; }
        leg(o, o as Beholder, { node: o.id + p, A: 3, arm: p === '+' ? 1 : -1, ror });
      }
    } else if (o.type === 'multimeter') mot.push({ a: `${o.id}+`, b: `${o.id}-`, R: { V: 1e7, mV: 1e7, A: 0.05, mA: 1 }[o.state.modus as 'V'] ?? 1e7, I: 0, o });
    else if (o.type === 'lyspaere') mot.push({ a: `${o.id}+`, b: `${o.id}-`, R: o.state.rok ? 1e9 : (w.rt(o.id).mem.R ??= 2.5), I: 0, o });
    else if (o.type === 'stromforsyning' && o.state.pa && o.state.U > 0) kil.push({ a: `${o.id}+`, b: `${o.id}-`, U: o.state.U, Im: o.state.Imaks, I: 0, o });
  }
  for (const t of w.tubes) {
    if (t.med === 'ledning') { if (w.objekt(t.fra)?.type !== 'phelektrode' && w.objekt(t.til)?.type !== 'phelektrode') mot.push({ a: t.fra + (t.polFra ?? ''), b: t.til + (t.polTil ?? ''), R: 0.03, I: 0, tube: t }); }
    else if (t.med === 'saltbro' && vaate.has(t.fra) && vaate.has(t.til)) mot.push({ a: `~${t.fra}`, b: `~${t.til}`, R: 80, I: 0, tube: t });
  }
  return { el, mot, kil };
}
function utstyrmasse(_w: World, o: LabObject): number { return MASSE[o.state.sub] ?? 13; }
/** g for en hel strimmel eller stang, volum · tetthet. */
const MASSE: Record<string, number> = { Cu: 13.44, Zn: 10.7, C: 5.09, Pt: 1.72, Fe: 11.8, Ag: 15.74, Pb: 17.01, Ni: 13.37, Mg: 2.61, Al: 4.05 };

/**
 * Løser spenningene. Alle greinene har strøm som bare øker med spenningen, så løsningen er bunnpunktet i en konveks
 * funksjon. Newton-retningen med linjesøk finner det uansett hvor bratte eksponentialene er.
 */
function los(n: { el: Elektrode[]; mot: Motstand[]; kil: Kilde[] }, V: Map<string, number>): boolean {
  const idx = new Map<string, number>(), node = (k: string) => { let i = idx.get(k); if (i === undefined) idx.set(k, (i = idx.size)); return i; };
  const e0 = n.el.map((e) => { node(e.node); node(e.sol); return hvile(e); });
  for (const r of n.mot) { node(r.a); node(r.b); }
  for (const k of n.kil) { node(k.a); node(k.b); }
  const N = idx.size, x = new Float64Array(N), y = new Float64Array(N), G = Array.from({ length: N }, () => new Float64Array(N)), b = new Float64Array(N), d = new Float64Array(N);
  for (const [k, i] of idx) x[i] = V.get(k) ?? 0;
  n.el.forEach((e, i) => { if (!V.has(e.node)) x[idx.get(e.node)!] = x[idx.get(e.sol)!] + e0[i]; });

  /** Strømmen inn mot hver node i r, og ledningsevnen i G når den trengs. */
  const regn = (v: Float64Array, r: Float64Array, medG: boolean) => {
    for (let i = 0; i < N; i++) { r[i] = -1e-11 * v[i]; if (medG) { G[i].fill(0); G[i][i] = 1e-11; } }
    const led = (p: number, q: number, I: number, g: number) => { r[p] -= I; r[q] += I; if (medG) { G[p][p] += g; G[q][q] += g; G[p][q] -= g; G[q][p] -= g; } };
    for (const m of n.mot) { const p = idx.get(m.a)!, q = idx.get(m.b)!; m.I = (v[p] - v[q]) / m.R; led(p, q, m.I, 1 / m.R); }
    for (const k of n.kil) { // spenningskilde med strømgrense, og ingen strøm baklengs
      const p = idx.get(k.b)!, q = idx.get(k.a)!, s = (k.U - (v[q] - v[p])) / 0.05, h = s > 0 ? Math.pow(1 + Math.pow(s / k.Im, 4), -0.25) : 0;
      k.I = s > 0 ? s * h : 0;
      led(p, q, k.I, s > 0 ? Math.max(Math.pow(h, 5) / 0.05, 1e-9) : 1e-9);
    }
    n.el.forEach((e, i) => { const p = idx.get(e.node)!, q = idx.get(e.sol)!, g = grein(e, v[p] - v[q], e0[i]); led(p, q, e.I, g); });
  };
  let ok = false;
  for (let it = 0; it < 60; it++) {
    regn(x, b, true);
    d.set(b);
    if (!gauss(G, d)) return false;
    let mx = 0, s0 = 0; for (let i = 0; i < N; i++) { mx = Math.max(mx, Math.abs(d[i])); s0 += b[i] * d[i]; }
    if (mx < 1e-6) { ok = true; break; }
    let s = Math.min(1, 6 / mx), lo = 0, hi = 0;
    for (let k = 0; k < 14; k++) { // stopp når stigningen langs retningen nesten er borte
      for (let i = 0; i < N; i++) y[i] = x[i] + s * d[i];
      regn(y, b, false);
      let t = 0; for (let i = 0; i < N; i++) t += b[i] * d[i];
      if (t >= -0.3 * s0 && (t <= 0.9 * s0 || !hi)) break;
      if (t < 0) hi = s; else lo = s;
      s = (lo + hi) / 2;
    }
    for (let i = 0; i < N; i++) x[i] += s * d[i];
  }
  if (ok) regn(x, b, false);
  for (const [k, i] of idx) V.set(k, x[i]);
  return ok;
}
/** Hvilepotensialet, der samlet strøm er null. */
function hvile(e: Elektrode): number {
  let a = -3.5, b = 3;
  for (let i = 0; i < 36; i++) { const m = (a + b) / 2; if (sum(e.ledd, m) > 0) b = m; else a = m; }
  return (a + b) / 2;
}
const sum = (l: Ledd[], E: number) => { let I = 0; for (const q of l) I += strom(q, E); return I; };
/** Strømmen når spenningen U ligger over motstanden i løsningen og overflaten i serie. Setter e.I og e.E, gir dI/dU. */
function grein(e: Elektrode, U: number, E0: number): number {
  let a = Math.min(U, E0), b = Math.max(U, E0), E = Math.abs(e.E - E0) > 0 && e.E > a && e.E < b ? e.E : (a + b) / 2;
  for (let i = 0; i < 60; i++) {
    const h = sum(e.ledd, E) - (U - E) / e.R;
    if (h > 0) b = E; else a = E;
    if (b - a < 1e-10) break;
    let g = 1 / e.R; for (const l of e.ledd) g += helning(l, E);
    const ny = E - h / g;
    if (Math.abs(ny - E) < 1e-11) { E = ny; break; }
    E = ny > a && ny < b && i % 4 !== 3 ? ny : (a + b) / 2;
  }
  let g = 1e-13; for (const l of e.ledd) { l.I = strom(l, E); g += helning(l, E); }
  e.E = E; e.I = (U - E) / e.R;
  return 1 / (e.R + 1 / g);
}
function gauss(A: Float64Array[], b: Float64Array): boolean {
  const N = b.length;
  for (let k = 0; k < N; k++) {
    let p = k; for (let i = k + 1; i < N; i++) if (Math.abs(A[i][k]) > Math.abs(A[p][k])) p = i;
    if (!(Math.abs(A[p][k]) > 1e-18)) return false;
    if (p !== k) { [A[p], A[k]] = [A[k], A[p]]; const t = b[p]; b[p] = b[k]; b[k] = t; }
    for (let i = k + 1; i < N; i++) { const q = A[i][k] / A[k][k]; if (q) { for (let j = k; j < N; j++) A[i][j] -= q * A[k][j]; b[i] -= q * b[k]; } }
  }
  for (let i = N - 1; i >= 0; i--) { let s = b[i]; for (let j = i + 1; j < N; j++) s -= A[i][j] * b[j]; b[i] = s / A[i][i]; }
  return true;
}

// ---------------------------------------------------------------- det strømmen gjør med stoffene

/** Endrer løsningen og elektroden når `mol` omganger av halvreaksjonen går som oksidasjon (negativ: reduksjon). */
function omsett(w: World, e: Elektrode, l: Ledd, xi: number): void {
  const m = e.v.mix, s = m.state;
  const legg = (r: Ref, d: number) => {
    if (r === 'H2O') { s.water = Math.max(0, s.water + d); return; }
    const id = r.slice(r.indexOf(':') + 1);
    if (r.startsWith('s:')) {
      if (id === e.sub) { e.o.state.masse = Math.max(0, e.o.state.masse + d * M(id)); return; }
      const b = (e.o.state.belegg ??= {}); b[id] = Math.max(0, (b[id] ?? 0) + d); if (b[id] < 1e-12) delete b[id];
      e.o.state.masse = Math.max(0, (e.o.state.masse ?? 0) + d * M(id));
      return;
    }
    if (r === 'aq:O2' || r === 'g:H2') { gass(w, e, id as 'O2' | 'H2', d); return; }
    if (r.startsWith('g:')) { s.gas[id] = Math.max(0, (s.gas[id] ?? 0) + d); return; }
    const sp = m.db.spes.get(id)!;
    for (const k in sp.stoich) {
      const dn = d * sp.stoich[k]; s.aq[k] = (s.aq[k] ?? 0) + dn; if (k !== 'H+' && s.aq[k] < 0) s.aq[k] = 0;
      if (k === 'H+' && !e.arm) lag(e, dn);
      if (e.arm) { const a = (e.v.state.armer ??= {}); a[k] = (a[k] ?? 0) + (e.arm * dn) / 2; }
    }
    s.water = Math.max(0, s.water + d * sp.h2o);
  };
  for (const r in l.c.red) legg(r, -xi * l.c.red[r]);
  for (const r in l.c.ox) legg(r, xi * l.c.ox[r]);
}

/** pH-endringen i de nærmeste millimeterne, samme bokføring som elektrodelag() i chem/electro.ts leser. */
function lag(e: Elektrode, dn: number): void {
  const mem = e.v.mix.state.mem, k = e.I > 0 ? 'el:anode' : 'el:katode';
  mem[k] = klem((mem[k] ?? 0) + (0.5 * dn) / ((e.A * 0.3) / 1000), -0.2, 0.2);
}

/** Gass ved elektroden: et tynt lag fester seg, litt oksygen løser seg, og resten stiger opp. */
function gass(w: World, e: Elektrode, g: 'O2' | 'H2', d: number): void {
  const s = e.v.mix.state, film = (e.o.state.film ??= {}), cap = 1e-6 * e.A;
  if (d < 0) { const f = Math.min(-d, film[g] ?? 0); film[g] = (film[g] ?? 0) - f; if (g === 'O2') s.aq.O2 = Math.max(0, (s.aq.O2 ?? 0) + d + f); else s.gas[g] = Math.max(0, (s.gas[g] ?? 0) + d + f); return; }
  const f = Math.min(d, cap - (film[g] ?? 0)) * 0.5; film[g] = (film[g] ?? 0) + f; let n = d - f;
  if (g === 'O2') { const x = n * 0.08 * klem(1 - e.v.mix.conc('aq:O2') / 1.3e-3, 0, 1); s.aq.O2 = (s.aq.O2 ?? 0) + x; n -= x; }
  stig(w, e, g, n);
}
/** Gass som slipper elektroden og stiger opp i armen eller gassrommet. */
function stig(w: World, e: Elektrode, g: 'O2' | 'H2', n: number): void {
  const s = e.v.mix.state, T = s.T, mL = ((n * Rbar * T) / (w.P - psatVann(T))) * 1000;
  if (e.ror) e.v.state[e.ror] = Math.min(50, e.v.state[e.ror] + mL); else s.gas[g] = (s.gas[g] ?? 0) + n;
  const b = (w.rt(e.v.id).mem.elGass ??= {}), k = e.node; b[k] = { sub: g, mL: (b[k]?.mL ?? 0) + mL };
}

const NAVN: Record<string, string> = { Cu: 'kobber', Zn: 'sink', Fe: 'jern', Ag: 'sølv', Pb: 'bly', Ni: 'nikkel', Mg: 'magnesium', Al: 'aluminium', Sn: 'tinn', Cl2: 'klorgass', Br2: 'brom', I2: 'jod' };
function meldHalvreaksjon(w: World, e: Elektrode, l: Ledd): void {
  const oks = l.I > 0, mem = w.rt(e.o.id).mem, k = `${l.c.id}|${oks}|${e.node}`, sett = (mem.meldt ??= {});
  if (w.t - (sett[k] ?? -1e9) < 120) { sett[k] = w.t; return; }
  sett[k] = w.t;
  const [ox, red] = l.c.id.split('/'), pH = e.v.mix.pH ?? 7, pol = oks ? 'anoden' : 'katoden', koblet = Math.abs(e.I) > 0.2 * Math.abs(l.I);
  const [v, h] = l.c.ligning.split(' → ');
  let lign = oks ? `${h} → ${v}` : l.c.ligning, tekst: string, sted = koblet ? pol : 'metallet';
  if (l.c === H2) { if (oks) tekst = `Hydrogen oksideres ved ${sted}.`; else { tekst = `Det bobler av hydrogengass ved ${sted}.`; if (pH > 5) lign = '2H₂O + 2e⁻ → H₂ + 2OH⁻'; } }
  else if (l.c === O2) { if (!oks) return; tekst = `Det bobler av oksygengass ved ${sted}.`; lign = pH > 9 ? '4OH⁻ → O₂ + 2H₂O + 4e⁻' : '2H₂O → O₂ + 4H⁺ + 4e⁻'; }
  else if (l.c.red[`s:${red}`] && l.c.ox[`aq:${ox}`]) { const n = NAVN[red] ?? substance.get(red)?.navn ?? red; tekst = oks ? `${stor(n)} løses opp${koblet ? ` ved ${pol}` : ''}.` : `${stor(n)} avsettes på ${koblet ? pol : 'metallet'}.`; }
  else if (oks && NAVN[ox]) tekst = `Det dannes ${NAVN[ox]} ved ${pol}.`;
  else { const n = (r: Record<string, number>) => { const k = Object.keys(r).find((q) => q !== 'H2O' && q !== 'aq:H+')!, i = k.slice(k.indexOf(':') + 1); return component.get(i)?.navn ?? substance.get(i)?.navn ?? i; }, a = n(l.c.ox), b = n(l.c.red); tekst = oks ? `${stor(b)} oksideres til ${a} ved ${sted}.` : `${stor(a)} reduseres til ${b} ved ${sted}.`; }
  w.kjemi(e.v.id, { t: w.t, kind: 'reaksjon', id: `elektrode:${l.c.id}:${oks ? 'oks' : 'red'}`, navn: oks ? 'Oksidasjon ved anoden' : 'Reduksjon ved katoden', ligning: lign, tekst, type: ['redoks', 'elektrolyse'],
    forklaring: oks ? 'Ved anoden avgis det elektroner. Det er oksidasjon.' : 'Ved katoden tas det opp elektroner. Det er reduksjon.' });
}

export function losKretser(w: World, h: number): void {
  if ((w.kretsAcc += h) < 0.199) return; // fem ganger i sekundet er nok, likevekten på elektrodene følger strømmen
  const dt = w.kretsAcc; w.kretsAcc = 0;
  let noe = false;
  for (const o of w.objects.values()) if (o.type === 'elektrode' ? o.parent : o.type === 'hoffmannapparat' || o.type === 'multimeter' || o.type === 'stromforsyning' || o.type === 'lyspaere') { noe = true; break; }
  for (const b of w.beholdere()) w.rt(b.id).elW = 0;
  if (!noe) return;
  const n = samle(w), V = (w.kretsV ??= new Map<string, number>());
  const ok = n.el.length + n.mot.length > 0 && los(n, V);

  for (const e of n.el) {
    const rt = w.rt(e.v.id), film = e.o.state.film;
    if (film) for (const g in film) if (film[g] > 1e-15) { const n = film[g] * (1 - Math.exp(-dt / 90)); film[g] -= n; stig(w, e, g as 'O2' | 'H2', n); }
    if (!ok) continue;
    let W = e.I * e.I * e.R, endret = false;
    for (const l of e.ledd) {
      if (Math.abs(l.I) < 1e-9) continue;
      // Ikke bruk mer enn det finnes på ett steg.
      omsett(w, e, l, (l.I * dt) / (l.c.n * F));
      W += l.I * (e.E - l.E); endret = true;
      if (Math.abs(l.I) > Math.max(4e-4, 3e-5 * e.A)) meldHalvreaksjon(w, e, l);
    }
    if (endret) { e.v.mix.rt.stille = false; rt.anaT = -1; rt.visT = -1; }
    rt.elW += Math.max(0, W);
    if (Math.abs(e.I) > 0.02) rt.aktivTil = Math.max(rt.aktivTil, w.t + 1);
    if (e.o.type === 'elektrode') { e.o.state.I = e.I; e.o.state.E = e.E; } // positiv strøm: anode
  }

  // Gassbobler ved elektrodene, mL/s
  const sett = new Set<ObjId>();
  for (const e of n.el) {
    if (e.o.type === 'elektrode') e.o.state.gass = null;
    const g = w.rt(e.v.id).mem.elGass?.[e.node];
    if (g && g.mL / dt > 2e-5) { const x = { sub: g.sub, mLs: g.mL / dt }; if (e.o.type === 'elektrode') e.o.state.gass = x; else e.o.state[e.ror === 'H2mL' ? 'H2mLs' : 'O2mLs'] = x.mLs; }
    else if (e.ror) e.o.state[e.ror === 'H2mL' ? 'H2mLs' : 'O2mLs'] = 0;
    sett.add(e.v.id);
  }
  for (const id of sett) {
    const mem = w.rt(id).mem, g = mem.elGass; let s = 0; for (const k in g) s += g[k].mL; mem.elBobler = s / dt; mem.elGass = undefined;
    const v = w.objekt(id) as Beholder, a = v.state.armer, mm = v.mix.state.mem;
    for (const k of ['el:anode', 'el:katode']) if (mm[k]) { mm[k] *= Math.exp((-dt * (1 + 40 * w.rt(id).stir)) / 90); if (Math.abs(mm[k]) < 1e-9) delete mm[k]; }
    if (a) for (const k in a) { // forskjellen mellom armene jevnes ut sakte ved diffusjon, raskt ved omrøring
      a[k] *= Math.exp(-dt / 5400 - (dt * w.rt(id).stir) / 4);
      if (k !== 'H+') { const h = (v.mix.state.aq[k] ?? 0) / 2; a[k] = klem(a[k], -h, h); }
    }
  }

  for (const r of n.mot) {
    if (r.tube) {
      r.tube.A = ok ? r.I : 0;
      if (r.tube.med === 'saltbro' && ok) { // ionene i broen holder løsningene nøytrale
        const q = (Math.abs(r.I) * dt) / F, [ut, inn] = r.I > 0 ? [r.tube.fra, r.tube.til] : [r.tube.til, r.tube.fra];
        const a = w.objekt(ut)?.mix, b = w.objekt(inn)?.mix; // strømmen går fra anodeløsningen til katodeløsningen
        if (q > 1e-13 && a && b) { a.state.aq['NO3-'] = (a.state.aq['NO3-'] ?? 0) + q; b.state.aq['K+'] = (b.state.aq['K+'] ?? 0) + q; }
      }
    } else if (r.o?.type === 'multimeter') {
      const m = r.o.state.modus; r.o.state.vis = !ok ? 0 : m === 'A' || m === 'mA' ? r.I : r.I * r.R;
      if (m === 'mA' && Math.abs(r.I) > 0.4) { r.o.state.modus = 'A'; w.melding('advarsel', 'Strømmen er for stor for mA-området. Multimeteret er stilt om til A.', r.o.id); }
    } else if (r.o) paere(w, r.o, ok ? r.I : 0, r.R, dt);
  }
  for (const o of w.objects.values()) if (o.type === 'stromforsyning') {
    const k = n.kil.find((x) => x.o === o); o.state.I = ok && k ? k.I : 0; o.state.begrenset = !!k && k.I > 0.97 * k.Im;
    if (o.state.begrenset) w.meldSjelden(`grense:${o.id}`, 120, 'info', 'Strømforsyningen har nådd strømgrensen, så spenningen er lavere enn innstilt.', o.id);
  } else if (o.type === 'elektrode' && !n.el.some((e) => e.o === o)) { o.state.I = 0; o.state.gass = null; }
}

/** Glødetråden får større motstand når den blir varm: 2,5 Ω kald, 25 Ω ved 2,5 V. */
function paere(w: World, o: LabObject, I: number, Rn: number, dt: number): void {
  const U = I * Rn, s = o.state, mem = w.rt(o.id).mem;
  s.U = U; s.I = I;
  s.lyser = s.rok ? 0 : klem(Math.pow(Math.max(0, (Math.abs(U) - 0.6) / 1.9), 1.6), 0, 1.6);
  if (s.rok) return;
  const mal = 2.5 + 22.5 * Math.min(1.5, Math.pow(Math.abs(U) / 2.5, 0.45));
  mem.R += (mal - mem.R) * Math.min(1, dt / 0.15);
  mem.over = Math.abs(U) > 5 ? (mem.over ?? 0) + dt : 0;
  if (mem.over > 0.6) { s.rok = true; s.lyser = 0; w.melding('advarsel', 'Pæra røk. Den tåler bare 2,5 V, så skru ned spenningen eller sett en større motstand i serie.', o.id); w.lyd('klirr', o.id, 0.3); }
}

/**
 * Forklaring av den galvaniske cella et multimeter eller en lyspære er koblet til: halvreaksjoner, totalreaksjon og hvorfor
 * spenningen avviker fra tabellen. null når det ikke er akkurat to elektroder i kretsen.
 */
export function celleinfo(w: World, id: ObjId): Celle | null {
  const naboer = (x: ObjId) => w.tubes.filter((t) => t.med === 'ledning' && (t.fra === x || t.til === x)).map((t) => (t.fra === x ? t.til : t.fra));
  const sett = new Set<ObjId>([id]), ko = [id], el: LabObject[] = [];
  while (ko.length) for (const n of naboer(ko.pop()!)) if (!sett.has(n)) { sett.add(n); const o = w.objekt(n); if (o?.type === 'elektrode') el.push(o); else if (o?.type === 'stromforsyning') return null; else ko.push(n); }
  if (el.length !== 2) return null;
  const [a, b] = el.map((o) => (o.parent && w.objekt(o.parent.id)?.mix ? (w.objekt(o.parent.id) as Beholder) : null));
  if (!a || !b) return null;
  const bro = w.tubes.some((t) => t.med === 'saltbro' && [t.fra, t.til].includes(a.id) && [t.fra, t.til].includes(b.id));
  const inn = (o: LabObject) => ({ sub: o.state.sub as string, belegg: { ...(o.state.belegg ?? {}) } });
  return cellespenning({ mixA: a.mix, elektrodeA: inn(el[0]), mixB: b.mix, elektrodeB: inn(el[1]), saltbro: bro });
}
