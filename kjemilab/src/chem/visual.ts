/** Utseendet til innholdet, regnet ut fra tilstanden: spektra → farge, partikler → grumsethet, gass → damp og bobler. */
import type { LiquidLayerVisual, MixEnv, RGB, SolidVisual, VesselVisual } from './types.ts';
import type { Mixture } from './mixture.ts';
import { FLATE, KORN_MM } from './mixture.ts';
import { hexToLinear, LAMBDA, sigmaRGB } from './spectra.ts';
import { stoffFarge } from './tekst.ts';
import { spredeflate } from './synlig.ts';
import { psatVann, Rbar, M_LUFT } from './gases.ts';
import { fargefelt } from './korrosjon.ts';
import { karbonstov, oppblast } from './karbonsoyle.ts';
import { romvolum, tettestVaeske, tettFast, tungDott } from './nivaa.ts';
import { skumfarge } from './skum.ts';

/**
 * Sølvhalogenidene mørkner i lys. Sølvet blir til nanokorn inne i saltkornene, og de absorberer omtrent 1·10⁴ L/(mol·cm). Med 39 mol sølvsalt per
 * liter fast stoff og en spredning på noen tusen per cm blir K/S rundt 150 ganger andelen sølv (anslag), så en promille er nok til å gjøre hvitt grått.
 * Grønt og gult lys tas mest i sølvklorid, og da er resten gråfiolett.
 */
const LYSFOLSOMT: Record<string, RGB> = { AgCl: [155, 200, 130], AgBr: [150, 165, 150], AgI: [160, 150, 150] };
export function lysandel(m: Mixture): number {
  let salt = 0, solv = 0;
  for (const l of m.state.solids) if (LYSFOLSOMT[l.sub]) salt += l.mol; else if (l.sub === 'Ag' && l.form === 'bunnfall' && !l.paa) solv += l.mol;
  return salt > 0 ? solv / (salt + solv) : 0;
}
function iLys(m: Mixture, sub: string, c: RGB): RGB {
  const w = LYSFOLSOMT[sub], x = w ? lysandel(m) : 0; if (!(x > 0)) return c;
  return c.map((v, k) => { const r = Math.max(0.01, v), q = (1 - r) ** 2 / (2 * r) + w[k] * x; return 1 + q - Math.sqrt(q * q + 2 * q); }) as RGB;
}

/** Dekadisk absorbans per cm for en av væskefasene. */
export function absorbans(m: Mixture, fase: 'polar' | 'upolar'): Float64Array {
  const A = new Float64Array(LAMBDA.length);
  if (fase === 'polar') {
    if (!m.harPolar) return A;
    const { sys, L } = m.losning();
    for (let j = 0; j < sys.ns; j++) {
      const e = m.db.spes.get(sys.species[j])!.eps, c = L.n[j] / L.V;
      if (e && c > 1e-9) for (let k = 0; k < A.length; k++) A[k] += c * e[k];
    }
    // Nyfelt, finfordelt stoff farger væsken så lenge det svever (kolloidalt MnO2 er gulbrunt).
    for (const l of m.state.solids) if (l.form === 'bunnfall' && l.susp > 0 && !l.paa) {
      const e = m.db.info(l.sub).epsG, c = (l.mol * l.susp) / m.Vp;
      if (e) for (let k = 0; k < A.length; k++) A[k] += c * e[k];
    }
  } else {
    const V = m.Vo;
    if (V > 0) for (const id in m.state.org) {
      const i = m.db.info(id), sp = m.db.spes.get(i.aqSpecies ?? id), c = m.state.org[id] / V;
      let e = sp?.epsOrg ?? i.epsG;
      if (!e && i.s.aq) for (const k in i.s.aq.stoich) e ??= m.db.spes.get(k)?.eps; // fargestoff som er med i alkohollaget
      if (e) for (let k = 0; k < A.length; k++) A[k] += c * e[k];
    }
  }
  return A;
}

/**
 * Stoffer som tar opp ultrafiolett lys og sender det ut igjen som synlig lys: fargen på det lyset (lineær sRGB), dekadisk absorpsjon ved 365 nm (L/(mol·cm)) og
 * hvor stor del som kommer ut igjen. Tallene for absorpsjon er avrundede verdier fra spektre, utbyttene er for den lysende formen i vann eller alkohol.
 */
const FLUOR: { art: string; farge: RGB; eps: number; utbytte: number }[] = [
  { art: 'kininH2+2', farge: [0.03, 0.12, 1], eps: 4500, utbytte: 0.55 }, { art: 'kininH+', farge: [0.1, 0.12, 1], eps: 2500, utbytte: 0.3 },
  { art: 'fluorescein-2', farge: [0.08, 1, 0.1], eps: 6000, utbytte: 0.92 }, { art: 'fluorescein-', farge: [0.08, 1, 0.1], eps: 6000, utbytte: 0.37 },
  { art: 'eosin-2', farge: [0.6, 1, 0.04], eps: 5000, utbytte: 0.2 }, { art: 'rhodamin-b+', farge: [1, 0.2, 0.02], eps: 9000, utbytte: 0.31 },
  { art: 'klorofyll', farge: [1, 0.015, 0.03], eps: 30000, utbytte: 0.25 }, { art: 'antracen', farge: [0.1, 0.12, 1], eps: 7000, utbytte: 0.27 },
];
/** Dagslys, regnet som `lys` i MixEnv. Først over dette kommer det lys fra en UV-lampe. */
const ROMLYS = 0.3;
/** Fluorescensen i et lag, 1 for et sterkt lysende stoff rett foran UV-lampa. Er løsningen så sterk at alt UV-lyset blir tatt opp, lyser den ikke sterkere om det kommer mer i. */
function fluorescens(kons: (art: string) => number, uv: number, cm: number): RGB {
  const ut: RGB = [0, 0, 0]; if (!(uv > 0)) return ut;
  const L = FLUOR.map((f) => ({ f, a: f.eps * kons(f.art) })).filter((x) => x.a > 1e-4), sum = L.reduce((s, x) => s + x.a, 0); if (!sum) return ut;
  const tatt = 1 - Math.pow(10, -sum * Math.max(1, cm));
  for (const { f, a } of L) for (let k = 0; k < 3; k++) ut[k] += 3.2 * Math.min(1, uv) * tatt * (a / sum) * f.utbytte * f.farge[k];
  return ut;
}

/** De som også tar opp blått og grønt lys, lyser i vanlig dagslys. Fargen er for et tykt lag, der det korteste av lyset er tatt opp igjen på veien ut. */
const DAGFLUOR: { art: string; farge: RGB; utbytte: number }[] = [
  { art: 'fluorescein-2', farge: [0.22, 1, 0.06], utbytte: 0.92 }, { art: 'fluorescein-', farge: [0.22, 1, 0.06], utbytte: 0.37 }, { art: 'eosin-2', farge: [0.65, 1, 0.02], utbytte: 0.2 }, { art: 'rhodamin-b+', farge: [1, 0.2, 0.02], utbytte: 0.31 },
];
/**
 * A er absorbansen per cm. Hver av de tre fargene i bildet samler lys over omtrent 100 nm, og litt under halvparten av det som sendes ut, kommer ut på den siden
 * man ser fra. Over noen få mmol/L slukker molekylene hverandre, og da er løsningen bare mørk og oransje.
 */
function dagslysfluor(m: Mixture, A: Float64Array, cm: number): RGB | undefined {
  let ut: RGB | undefined;
  for (const f of DAGFLUOR) {
    const c = m.db.spes.has(f.art) ? m.conc('aq:' + f.art) : 0, e = m.db.spes.get(f.art)?.eps; if (!(c > 1e-9) || !e) continue; let nm = 0;
    for (let k = 0; k < A.length; k++) if (A[k] > 1e-6) nm += 10 * Math.min(1, (c * e[k]) / A[k]) * (1 - 10 ** (-A[k] * Math.max(1, cm / 2)));
    const s = (0.45 * f.utbytte * nm) / 100 / (1 + c / 3e-3); ut ??= [0, 0, 0]; for (let k = 0; k < 3; k++) ut[k] += s * f.farge[k];
  }
  return ut;
}

/** Lys fra en kjemisk reaksjon slik øyet ser det: øyet venner seg til mørket, så en tidel av lyset ser litt over halvparten så sterkt ut. Fargen er den samme. */
const settLys = (lys: RGB): RGB => { const S = Math.max(...lys); return S > 0 ? (lys.map((x) => (0.37 * x * Math.pow(S, 0.25)) / S) as RGB) : [0, 0, 0]; };

/** Kokt rødkål er grålilla (lineær RGB, anslag). */
const BLEK_KAAL: RGB = [0.42, 0.33, 0.44];

/**
 * Svevende partikler. Redusert spredningskoeffisient per cm (spredeflate/volum).
 * Fargene blandes etter Kubelka og Munk: K/S = (1 − R)²/2R legges sammen, så litt svart (kvikksølv, kull) gjør hvitt grått.
 */
export function spredning(m: Mixture): { turb: number; farge: RGB } {
  const s = m.state, V = (m.Vp + m.Vo) * 1000, ks: RGB = [0, 0, 0]; let turb = 0;
  const legg = (c: RGB, t: number) => { turb += t; for (let k = 0; k < 3; k++) { const r = Math.max(0.012, c[k]); ks[k] += (t * (1 - r) ** 2) / (2 * r); } };
  if (!(V > 1e-6)) return { turb: 0, farge: [1, 1, 1] };
  for (const l of s.solids) if (l.susp > 0 && (!l.smeltet || l.form === 'bunnfall')) { // også ørsmå kvikksølvdråper
    // Pulver er sjelden grovere enn 10–20 µm når det svever. Mørke korn stopper også lyset som ellers ville blitt spredt framover.
    const i = m.db.info(l.sub), c = iLys(m, l.sub, i.s.kolloidfarge && l.form === 'bunnfall' ? hexToLinear(i.s.kolloidfarge) : stoffFarge(i.s, true)), A = l.form === 'pulver' ? Math.max(l.area, (2200 * l.mol * i.M) / (i.s.tetthet ?? 2.2)) : l.area;
    // Kolloidale korn må vokse til de er store nok til å spre lys: den første halve mmol/L er nesten usynlig.
    const vokst = l.form === 'bunnfall' && (i.s.flate?.bunnfall ?? 0) > 5e4 ? 1 - Math.exp(-(((l.mol / V) * 1e6 / 0.5) ** 2)) : 1;
    legg(c, (vokst * spredeflate(c, A) * l.susp) / V);
  }
  const stov = karbonstov(m); if (stov > 0) legg([0.012, 0.012, 0.012], stov / V);
  const Vp = m.Vp * 1000;
  if (Vp > 1e-6) for (const k in s.aq) {
    const q = m.db.comp.get(k)?.kolloid;
    if (q && s.aq[k] > 0) legg(hexToLinear(q.farge), ((q.klarOver === undefined ? 1 : 0.05 + 0.95 / (1 + 10 ** ((m.pH ?? 7) - q.klarOver))) * q.spredning * s.aq[k] * 1000) / Vp);
  }
  return { turb, farge: turb > 0 ? (ks.map((v) => { const q = v / turb; return 1 + q - Math.sqrt(q * q + 2 * q); }) as RGB) : [1, 1, 1] };
}

const n20: Record<string, number> = { etanol: 1.361, metanol: 1.329, propanon: 1.359, glyserol: 1.473, 'propan-1-ol': 1.385, 'propan-2-ol': 1.377, etansyre: 1.372 };
const nOrg: Record<string, number> = { heksan: 1.375, heptan: 1.388, sykloheksan: 1.427, sykloheksen: 1.447, etyletanoat: 1.372, toluen: 1.497, Br2: 1.66 };

export function visual(m: Mixture, cm: number, env?: Partial<MixEnv>): VesselVisual {
  const s = m.state, db = m.db, rt = m.rt, lag: LiquidLayerVisual[] = [], faste: SolidVisual[] = [];
  const Vp = m.Vp * 1000, Vo = m.Vo * 1000, V = Vp + Vo, dP = m.tetthetPolar(), dO = m.tetthetOrg();
  const vaatt = V > 1e-6, tettVaeske = tettestVaeske(m), uv = (env?.lys ?? 0) - ROMLYS, egetLys = settLys(rt.lys);

  let { turb, farge: spredfarge } = spredning(m);
  // Lyse krystaller i så lite væske at haugen tar mer enn en tredel av plassen, er en grøt: kornene ses ikke hver for seg, og det som svever, gjør væska hvit.
  const grot = new Set<typeof s.solids[number]>();
  if (V > 1e-6) for (const l of s.solids) if (l.form === 'krystaller' && !l.paa && !l.smeltet) {
    const d = db.info(l.sub), g = l.mol * d.M, c = stoffFarge(d.s, true); if (!(Math.min(...c) > 0.6) || romvolum(m, l, tettFast(m, l), g) < 0.3 * V) continue;
    grot.add(l); const t = Math.min(30, (40 * g * l.susp) / tettFast(m, l) / V); if (t > turb) spredfarge = c; turb += t;
  }
  const sett = Math.max(0.005, Math.min(cm, 1 / Math.max(turb, 1e-6))); // så langt inn i en grumsete væske ser man
  if (Vp > 1e-6) {
    let gOrg = 0, visk = 1, br = 1.333;
    let sukker = 0, etoh = 0, gel = 0;
    for (const k in s.aq) {
      const sp = db.spes.get(k)!;
      const kgel = db.comp.get(k)?.gel; if (kgel) gel += s.aq[k] / m.Vp / (kgel === true ? 2e-3 : kgel);
      if (sp.z === 0) { const g = s.aq[k] * sp.M; gOrg += g; if (n20[k]) br += ((n20[k] - 1.333) * g) / Vp; else br += (0.145 * g) / Vp; if (k === 'etanol' || k === 'metanol' || k.startsWith('propan-')) etoh += g; else if (sp.M > 80) sukker += g; }
      else if (s.aq[k] > 0) br += (0.12 * s.aq[k] * sp.M) / Vp;
    }
    const w = etoh / (etoh + s.water * 18.015 || 1);
    visk = (1 + 7.5 * w * (1 - w)) * Math.exp((3.5 * sukker) / Vp) * Math.exp(1800 * (1 / s.T - 1 / 293.15));
    const syre = (s.aq['SO4-2'] ?? 0) / Vp * 1000; if (syre > 8 && (s.aq['H+'] ?? 0) > 0) visk *= Math.exp((syre - 8) / 3.5);
    visk *= 1 + gel ** 3;
    const A = absorbans(m, 'polar'), dagfluor = dagslysfluor(m, A, sett);
    lag.push({ fase: 'polar', volume: Vp, sigma: sigmaRGB(A, sett), ...(dagfluor && { dagfluor }), turbiditet: Math.min(200, turb), spredfarge, emisjon: fluorescens((a) => (db.spes.has(a) ? m.conc('aq:' + a) : 0), uv, cm).map((x, k) => x + egetLys[k]) as RGB, n: Math.min(1.5, br), visk });
  }
  if (Vo > 1e-6) {
    let n = 0, br = 0, visk = 0.4; for (const k in s.org) { n += s.org[k]; br += s.org[k] * (nOrg[k] ?? 1.4); if (db.info(k).M > 250) visk = 30; }
    lag.push({ fase: 'upolar', volume: Vo, sigma: sigmaRGB(absorbans(m, 'upolar'), cm), turbiditet: Vp > 1e-6 ? 0 : Math.min(200, turb), spredfarge, emisjon: fluorescens((a) => (s.org[a] ?? 0) / m.Vo, uv, cm), n: br / n, visk });
  }
  if (lag.length === 2 && dO > dP) lag.reverse();

  const kulor = m.mol('s:sukkerkulor') * 306, sukkeret = kulor > 1e-6 ? kulor / (kulor + m.mol('s:sakkarose') * 342 + m.mol('s:glukose') * 180) : 0; // smeltet sukker blir gult, brunt og svart
  const syrebrunt = vaatt ? m.conc('aq:sukkerkulor') : 0;
  for (const l of s.solids) {
    if (l.paa) continue;
    const i = db.info(l.sub), d = i.s, g = l.mol * i.M;
    if (g < 1e-6 || l.sub.endsWith('_celle')) continue; // fargestoffet inne i plantecellene synes som fargen på bladene
    const fint = grot.has(l) || l.form === 'pulver' || l.form === 'bunnfall' || l.form === 'belegg';
    const isl = d.formula === 'H2O', tett = tettFast(m, l);
    const b = belegg(m, l.sub);
    const Ts = Math.max(s.T, rt.Tglod[l.sub] ?? 0);
    const felles: Pick<SolidVisual, 'sub' | 'form' | 'farge' | 'metallisk' | 'belegg' | 'glod' | 'smeltet' | 'mm' | 'flak'> = {
      sub: l.sub, form: l.form === 'folie' ? 'plate' : grot.has(l) ? 'pulver' : l.form, farge: isl ? ([0.92, 0.96, 1] as RGB) : iLys(m, l.sub, stoffFarge(d, fint)), metallisk: !!d.metallisk && l.form !== 'bunnfall',
      belegg: b, glod: Ts > 750 ? Ts : undefined, smeltet: (l.smeltet && l.form !== 'bunnfall') || (d.metallisk && d.smp !== undefined && d.smp < 130 && rt.akt.get('metall-vann-' + l.sub)?.aktiv) || undefined, // reaksjonsvarmen smelter natrium og kalium på vannet
    };
    if (felles.form === 'krystaller' && !l.smeltet && l.area > 0) { const ref = d.flate?.krystaller ?? FLATE.krystaller; felles.mm = +Math.min(5, (KORN_MM * ref * g) / l.area).toPrecision(2); if (ref > 300) felles.flak = true; }
    if (sukkeret && l.smeltet && (l.sub === 'sakkarose' || l.sub === 'glukose')) felles.farge = felles.farge.map((v, k) => v * Math.exp(-sukkeret * [2, 9, 30][k])) as RGB;
    if (syrebrunt && !l.smeltet && /^(sakkarose|glukose|fruktose)$/.test(l.sub)) felles.farge = felles.farge.map((v, k) => 0.02 + (v - 0.02) * Math.exp(-syrebrunt * [45, 125, 310][k])) as RGB; // kornene suger opp den brune syra (rundt 4 mm lysvei)
    let tung = false, mykt: number | undefined;
    if (l.sub === 'kaalblad') { // bladene blekner når fargestoffet går ut i vannet. En stor dott fyller glasset og hviler på bunnen, selv om hver bit flyter
      const igjen = Math.min(1, m.mol('s:antocyanin_celle') / (3.4e-7 * Math.max(g, 1e-6)));
      felles.farge = felles.farge.map((v, k) => BLEK_KAAL[k] + (v - BLEK_KAAL[k]) * igjen ** 0.7) as RGB; tung = tungDott(m, l, g); mykt = 1 - igjen;
    }
    const pust = oppblast(m, l.sub), vol = (q: number) => romvolum(m, l, tett, q);
    const flyter = vaatt && tett < tettVaeske && !tung;
    const sv = l.susp;
    if (l.form === 'belegg') { faste.push({ ...felles, gram: g, volum: vol(g), ekte: g / tett, hvor: 'belegg' }); continue; } // en film på innsiden av glasset: sølvspeil, svovel
    if (sv < 0.999) faste.push({ ...felles, mykt, soyle: pust ? true : undefined, gram: g * (1 - sv), volum: vol(g * (1 - sv)), ekte: (g * (1 - sv)) / tett, dykket: flyter ? tett / tettVaeske : undefined, hvor: flyter ? 'flyter' : 'bunn' });
    if (sv > 0.001) faste.push({ ...felles, gram: g * sv, volum: vol(g * sv), ekte: (g * sv) / tett, hvor: 'svevende' });
  }
  for (const l of s.solids) if (l.paa) {
    const d = db.info(l.sub).s, g = l.mol * db.info(l.sub).M;
    if (g > 1e-6) faste.push({ sub: l.sub, form: l.form, farge: stoffFarge(d, true), metallisk: !!d.metallisk, gram: g, volum: g / (d.tetthet ?? 5) / 0.4, hvor: 'belegg', paa: l.paa });
  }

  // Gassrommet
  const A = new Float64Array(LAMBDA.length), Vh = m.gassvolum; let n = 0, mg = 0, farget = false;
  for (const k in s.gas) {
    const i = db.info(k); n += s.gas[k]; mg += s.gas[k] * i.M;
    if (i.epsG && s.gas[k] > 1e-10) { farget = true; const c = s.gas[k] / Vh; for (let j = 0; j < A.length; j++) A[j] += c * i.epsG[j]; }
  }
  const pW = ((s.gas.H2O ?? 0) * Rbar * s.T) / Vh, Tamb = env?.Tamb ?? 293.15;
  // Synlig damp er små dråper: det som kondenserer når fuktig luft blandes ut i rommet.
  const damp = s.T > Tamb + 15 ? Math.min(1, Math.max(0, (pW - 1.8 * psatVann(Tamb)) / 0.5)) : 0;
  const gass = { sigma: farget ? sigmaRGB(A, cm) : ([0, 0, 0] as RGB), relTetthet: n > 0 ? mg / n / M_LUFT : 1, damp };

  let roeyk: VesselVisual['roeyk'] = null;
  if (rt.roeyk.rate > 0.02) roeyk = { rate: rt.roeyk.rate, farge: rt.roeyk.farge, tung: rt.roeyk.tung };
  else if (rt.apning > 0 && rt.bobleKilde === 'koking' && rt.bobler > 0.5) roeyk = { rate: Math.min(1.5, rt.bobler / 60), farge: [1, 1, 1], tung: false };
  else if (rt.apning > 0 && damp > 0.05) roeyk = { rate: 0.4 * damp, farge: [1, 1, 1], tung: false };
  else if (rt.apning > 0) {
    // Konsentrert saltsyre ryker; hydrogenklorid trekker til seg vanndamp fra lufta.
    const pH = ((s.gas.HCl ?? 0) * Rbar * s.T) / Vh;
    if (pH > 0.006) roeyk = { rate: Math.min(0.6, 1.5 * Math.sqrt(pH)), farge: [1, 1, 1], tung: true };
    else if (farget && gass.relTetthet > 1.05) { const t = gass.sigma; roeyk = { rate: Math.min(0.6, Math.max(...t) * 2), farge: t.map((v) => Math.exp(-v * 6)) as RGB, tung: true }; }
  }

  return {
    T: s.T - 273.15, lag, faste, gass, felt: Vp > 1e-6 ? fargefelt(m, sett) : [],
    bobler: { rate: vaatt ? rt.bobler : 0, kilde: rt.bobleKilde, mm: rt.bobleMm },
    skum: { mL: rt.skum < 0.05 ? 0 : rt.skum, farge: skumfarge(rt.skum > 0.05 && Vp > 1e-6 ? sigmaRGB(absorbans(m, 'polar'), 0.25) : [0, 0, 0], turb, spredfarge) },
    roeyk, flamme: rt.flamme ? { ...rt.flamme } : null, gnister: rt.gnister, lysglimt: rt.glimt ? { ...rt.glimt } : null,
    omroring: env?.stir ?? rt.omroring,
  };
}

/** Belegget på et fast stoff: dekning etter gjennomsnittlig tykkelse (ett mikrometer er helt dekkende). */
function belegg(m: Mixture, sub: string): SolidVisual['belegg'] {
  let best: SolidVisual['belegg'], mx = 0;
  const A = Math.max(m.areal(sub), 0.05);
  for (const l of m.state.solids) if (l.paa === sub) {
    const i = m.db.info(l.sub), um = ((l.mol * i.Vm) / A) * 1e4;
    if (um > mx) { mx = um; best = { farge: hexToLinear(i.s.farge), metallisk: !!i.s.metallisk, dekning: 1 - Math.exp(-um / 0.25), sub: l.sub, um }; }
  }
  return best && best.dekning > 0.01 ? best : undefined;
}
