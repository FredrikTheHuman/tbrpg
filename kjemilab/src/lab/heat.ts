/**
 * Varme: flammer, varmeplate, bad og varmetap. Regner ut heatW, UA og Cves for hver beholder. Selve temperaturen
 * følger av entalpien i Mixture.step().
 */
import type { Mixture } from '../chem/mixture.ts';
import { substance } from '../chem/registry.ts';
import { anker, hoydeAv, profilAv, tommasse, utstyr } from './catalog.ts';
import { avstandXZ, klem, qInv, rot, sub } from './geom.ts';
import { brennMat, matflamme, MATBRENSEL } from './mat.ts';
import { badRundt } from './nedsenk.ts';
import { heightAt, profileRadius, type GlassProfile } from './profiles.ts';
import { K_GLASS, rorflamme, rorvegg } from './rorvarme.ts';
import type { LabObject, ObjId, Vec3 } from './types.ts';
import { stor, type World } from './world.ts';

type Beholder = LabObject & { mix: Mixture };

/** Nedre brennverdi kJ/g, regnet fra ΔHf (CRC) med vann som damp, og veksten i effekt fra veken. */
export const BRENSEL: Record<string, { navn: string; kJg: number; W: number; formel: string }> = {
  metanol: { navn: 'metanol', kJg: 19.94, W: 110, formel: 'CH3OH' },
  etanol: { navn: 'etanol', kJg: 26.82, W: 130, formel: 'C2H5OH' },
  'propan-1-ol': { navn: 'propan-1-ol', kJg: 30.71, W: 135, formel: 'C3H7OH' },
  'butan-1-ol': { navn: 'butan-1-ol', kJg: 33.13, W: 135, formel: 'C4H9OH' },
  'pentan-1-ol': { navn: 'pentan-1-ol', kJg: 34.79, W: 135, formel: 'C5H11OH' },
  parafin: { navn: 'parafin', kJg: 43.9, W: 38, formel: 'C25H52' },
  stearin: { navn: 'stearin', kJg: 36.9, W: 70, formel: 'C18H36O2' },
  butan: { navn: 'butan', kJg: 45.7, W: 40, formel: 'C4H10' },
  ...MATBRENSEL,
};

export interface Flamme {
  id: ObjId;
  /** Effekt i W og effektiv gasstemperatur i K. */
  W: number; T: number;
  /** Bunnen av flammen i verden, og høyden i m. */
  pos: Vec3; h: number;
  /** Varmeovergangstall mot en flate i flammen, W/(m²·K). */
  k: number;
  type: 'gul' | 'blå' | 'lys' | 'sprit';
}

/** Flammen fra en brenner, et lys eller en flis, eller null når den ikke brenner. */
export function flamme(w: World, o: LabObject): Flamme | null {
  const s = o.state;
  if (!s.tent) return null;
  const m = utstyr(o.type).modell ?? o.type, pos = w.verdenspunkt(o.id, anker(m, 'flamme'));
  if (o.type === 'bunsenbrenner') {
    const gass = klem(s.gass, 0, 1), luft = klem(s.luft, 0, 1);
    if (gass <= 0.02) return null;
    return { id: o.id, W: 1000 * gass, T: 1270 + 500 * Math.min(1, luft / 0.75), pos, h: (0.05 + 0.09 * gass) * (1.25 - 0.35 * luft), k: 26 + 20 * luft, type: luft < 0.3 ? 'gul' : 'blå' };
  }
  if (o.type === 'mat') return matflamme(w, o, pos);
  const b = BRENSEL[s.brensel as string];
  if (b) return s.brenselG > 0 ? { id: o.id, W: b.W, T: 1350, pos, h: b.W > 100 ? 0.045 : 0.03, k: 26, type: b.W > 100 ? 'sprit' : 'lys' } : null;
  return { id: o.id, W: 40, T: 1300, pos, h: 0.03, k: 26, type: 'lys' };
}
export const flammer = (w: World): Flamme[] => { const ut: Flamme[] = []; for (const o of w.objects.values()) if (o.state.tent) { const f = flamme(w, o); if (f) ut.push(f); } return ut; };

/** Ytre flate i cm² og høyde i cm som er dekket av innholdet. */
export function flater(p: GlassProfile, mL: number): { hV: number; side: number; bunn: number; topp: number; R: number } {
  const y0 = p.inner[0][1], h = heightAt(p.inner, mL), R = Math.max(...p.outer.map((q) => q[0]));
  let side = 0, rf = p.inner[0][0], yf = y0;
  for (const [r, y] of p.inner) {
    if (y <= yf) { rf = r; continue; }
    const y1 = Math.min(y, h), r1 = rf + ((r - rf) * (y1 - yf)) / (y - yf);
    if (y1 > yf) side += Math.PI * (rf + r1) * Math.hypot(r1 - rf, y1 - yf);
    if (y >= h) break;
    rf = r; yf = y;
  }
  const rb = Math.max(...p.inner.filter((q) => q[1] <= y0 + 0.4).map((q) => q[0])), rt = profileRadius(p.inner, h);
  return { hV: h - y0, side, bunn: Math.PI * rb * rb, topp: Math.PI * rt * rt, R };
}

/** Tykkelsen på veggen midt på glasset, cm. */
const VEGG = new WeakMap<GlassProfile, number>();
const veggtykk = (p: GlassProfile): number => {
  let t = VEGG.get(p);
  if (t === undefined) VEGG.set(p, t = klem(profileRadius(p.outer, p.height * 0.5) - profileRadius(p.inner, p.height * 0.5), 0.08, 0.6));
  return t;
};
/** Høyden innholdet fyller, mL: væsken med det faste stoffet nedi, og for tørt pulver også lufta mellom kornene (rundt halvparten, anslag). */
const fyll = (m: Mixture): number => { const f = m.fastVolum; return f < 0.02 ? m.volume : Math.max(m.volume + f, 2 * f); };

/** Hele ytterflaten med bunn og åpning, cm². */
function hele(p: GlassProfile): number {
  const R = Math.max(...p.outer.map((q) => q[0])), b = Math.max(...p.outer.filter((q) => q[1] < 0.3).map((q) => q[0]));
  return Math.PI * (R + b) * Math.hypot(p.height, R - b) + Math.PI * (b * b + R * R);
}

/** Varmeovergang til stille luft: egenkonveksjon + stråling, W/(m²·K). */
function hLuft(T: number, Tamb: number): number {
  return 1.8 * Math.pow(Math.abs(T - Tamb) + 0.5, 0.25) + 0.9 * 5.67e-8 * (T + Tamb) * (T * T + Tamb * Tamb);
}

/**
 * Varmeovergangen inne i glasset, fra lufta og dampen til den bare veggen over innholdet, W/(m²·K). Egenkonveksjon gir rundt 4. Dampen som
 * kondenserer på veggen, gir i tillegg k·c·L·dy/dT/(1 − y), med stoffovergang etter Lewis (k = 0,0033 m/s, c = 40 mol/m³, L = 44 kJ/mol).
 */
function hInne(m: Mixture): number {
  const g = m.state.gas, T = m.state.T; let n = 0, d = 0;
  for (const k in g) { n += g[k]; if (k === 'H2O' || substance.get(k)?.fase === 'l') d += g[k]; }
  const y = n > 1e-9 ? d / n : 0; return 4 + (5800 * y * 5290) / (T * T) / Math.max(0.05, 1 - y);
}

/** Innholdets varmekapasitet i J/K, uten beholderen. */
export const varmekapasitet = (o: Beholder): number => o.mix.cp() + 0.05;
const CP_VEGG: Record<string, number> = { glass: 0.84, porselen: 1.0, plast: 1.6, metall: 0.5, isopor: 1.3 };

export const GRIPER = new Set(['digeltang', 'pinsett']);
/** Overflaten av stykkene i tanga, m². Flammen dekker høyst 12 cm² av dem. */
const iTanga = (o: Beholder): number => { let A = 0; for (const l of o.mix.state.solids) if (l.form !== 'pulver' && l.form !== 'bunnfall' && l.form !== 'belegg') A += l.area; return Math.min(A, 12) * 1e-4; };

/** Den beholderen (eller tanga) som står nærmest rett over flammen, og avstanden fra brennermunningen. */
export function overFlamme(w: World, f: Flamme): { o: LabObject; gap: number } | null {
  let best: { o: LabObject; gap: number } | null = null;
  for (const o of w.objects.values()) {
    if (!o.mix || o.id === f.id) continue;
    if (w.rt(o.id).iFlamme === f.id) return { o, gap: 0.05 };
    const s = o.parent && w.spor(o);
    if (s && (s.kind === 'i' || s.kind === 'munn')) continue; // står nedi eller oppå noe annet
    const p = profilAv(o); if (!p) continue;
    const ws = w.worldPose(o.id), bunn = w.verdenspunkt(o.id, [0, 0, 0]), gap = bunn[1] - f.pos[1];
    if (gap < -0.02 || gap > 0.22 || ws.opp[1] < -0.36) continue; // røret kan peke inntil 20° ned
    const R = Math.max(...p.outer.map((q) => q[0])) * 0.01;
    if (avstandXZ(bunn, f.pos) > R + 0.012) continue;
    if (!best || gap < best.gap) best = { o, gap };
  }
  return best;
}

/** Er det åpen flamme innen `r` meter fra dette punktet? */
export function flammeNaer(w: World, pos: Vec3, r: number, unntatt?: ObjId): Flamme | null {
  for (const f of flammer(w)) if (f.id !== unntatt && Math.hypot(f.pos[0] - pos[0], f.pos[1] - pos[1], f.pos[2] - pos[2]) < r) return f;
  return null;
}

export function varm(w: World, dt: number): void {
  const beholdere = w.beholdere() as Beholder[];
  const geo = new Map<ObjId, ReturnType<typeof flater> | null>();
  for (const o of beholdere) {
    const r = w.rt(o.id), p = profilAv(o);
    r.heatW = r.elW; r.flameT = undefined; r.lys = 0;
    const T = o.mix.state.T, h = hLuft(T, w.Tamb);
    if (!p) { // tang, tråd, trakt og andre små holdere
      geo.set(o.id, null);
      const gripe = GRIPER.has(o.type);
      r.UA = h * (utstyr(o.type).kapasitet! > 20 ? 0.008 : gripe ? Math.max(0.0003, iTanga(o)) * (r.tentTil > w.t ? 0.5 : 1) : 0.0012); // inne i flammen er det bare strålingen som tapper
      r.env.Cves = gripe ? 0.4 : Math.min(20, utstyr(o.type).kapasitet! * 0.5 + 0.5); r.env.surface = 3; // bare tuppen av tanga er i kontakt med stykket
      if (o.type === 'kapillarror') { r.env.Cves = 0.015; r.env.surface = 0.0106; r.UA = 0.001; }
      if (o.state.filterpapir) { r.env.surface = 110; r.UA = h * 0.02; } // det våte papiret tørker fra hele flaten
      continue;
    }
    const V = fyll(o.mix), sist = r.flater, g = sist && sist.p === p && Math.abs(sist.V - V) < 1e-3 * (1 + V) ? sist.g : flater(p, V);
    if (g !== sist?.g) r.flater = { p, V, g };
    geo.set(o.id, g);
    const s = o.parent && w.spor(o), iBad = s && (s.id === 'bad' || s.id === 'oppsamling' || s.id === 'ror'), henger = s?.kind === 'klemme' ? hengerI(w, o) : null;
    const lokk = !!(o.state.lokk || o.state.tett || o.state.kork || w.barn(o.id, 'munn').length);
    let UA: number;
    // Den bare veggen over innholdet er en kjøleribbe som taper varme på begge sider. Glass leder dårlig, så bare den nærmeste centimeteren følger med: √(k·t/2h).
    const tykk = veggtykk(p), naar = 100 * Math.sqrt(((p.material === 'porselen' ? 1.5 : p.material === 'metall' ? 50 : p.material === 'plast' ? 0.2 : K_GLASS) * tykk * 0.01) / (2 * h));
    const ribbe = naar * Math.tanh(Math.max(0, p.height - g.hV) / naar);
    if (p.material === 'isopor') UA = 5 * (g.side + g.bunn) * 1e-4 + (lokk ? 2.5 : 9) * g.topp * 1e-4; // k/d ≈ 11 W/(m²·K) i serie med luft
    else {
      const vegg = iBad ? 0.15 : henger ? 1 - 0.85 * klem(henger.dyp / Math.max(0.5, g.hV), 0, 1) : 1, bunn = o.parent ? 0.7 : 0.45;
      UA = h * 1e-4 * (vegg * (g.side + bunn * g.bunn) + (lokk ? 0.4 : 0.8) * g.topp + 2 * ribbe * vegg * 2 * Math.PI * g.R);
      // Over en flamme eller en varm plate stryker det varm luft opp langs glasset, og da taper den øvre delen mindre: 0,3 over en flamme, og fra 1 til 0,3 når plata går fra romtemperatur til 350 °C (anslag).
      if (o.mix.isEmpty || (lokk && o.mix.volume > 0.2)) { const hi = hInne(o.mix), v = r.mem.varmluft as { t: number; f: number } | undefined; UA += (v && w.t - v.t < 1 ? v.f : 1) * ((h * hi) / (h + hi)) * 1e-4 * vegg * 2 * Math.PI * g.R * Math.max(0, p.height - g.hV - ribbe); }
    }
    // En digel leder varmen godt og gløder like mye overalt. Da er det hele ytterflaten som stråler.
    if (o.type === 'digel') UA = h * 0.8e-4 * hele(p);
    r.UA = UA;
    r.env.surface = Math.max(0.05, g.topp);
    // Bare glasset som er i kontakt med innholdet følger temperaturen fullt ut.
    const vaat = klem(g.hV / Math.max(1, p.height - p.inner[0][1]), 0, 1);
    r.env.Cves = Math.max(0.5, tommasse(o) * CP_VEGG[p.material ?? 'glass'] * (o.type === 'digel' ? 1 : 0.3 + 0.7 * vaat));
  }
  brennere(w, dt, geo);
  for (const o of beholdere) { if (o.type === 'digel') digelvegg(w, o, dt); else { const g = geo.get(o.id); if (g) rorvegg(w, o, g, hLuft(w.rt(o.id).Tvegg ?? o.mix.state.T, w.Tamb), dt); } }
  plater(w, dt, geo);
  bad(w, dt, beholdere, geo);
  for (const o of w.objects.values()) if (o.type === 'uvlampe' && o.state.pa) {
    const l = w.worldPose(o.id), inv = qInv(l.quat);
    for (const b of beholdere) w.rt(b.id).lys += uvstyrke(rot(inv, sub(w.verdenspunkt(b.id, [0, 0.02, 0]), l.pos)));
  }
}

/**
 * Lyset fra UV-lampa i et punkt i koordinatene til lampa, 1 når glasset står 10 cm rett foran røret. Røret er en jevn strek på 20 cm, så lyset avtar som 1/r
 * tett på og 1/r² langt unna: 0,3 ved 20 cm og 0,05 ved en halv meter.
 */
export function uvstyrke(p: Vec3): number {
  const L = 0.1, r = Math.max(0.03, Math.hypot(p[1] - anker('uvlampe', 'lys')[1], p[2]));
  return Math.min(2, (0.1 / (r * (Math.PI / 2))) * (Math.atan((L - p[0]) / r) + Math.atan((L + p[0]) / r)));
}

/** Badet et klemt glass henger nede i. Slås opp på nytt hvert halve sekund. */
function hengerI(w: World, o: LabObject): { kar: Beholder; dyp: number } | null {
  const r = w.rt(o.id), m = r.mem.bad as { t: number; x: { kar: Beholder; dyp: number } | null } | undefined;
  if (m && w.t - m.t < 0.5 && w.t >= m.t && (!m.x || w.objekt(m.x.kar.id) === m.x.kar)) return m.x;
  const x = badRundt(w, o); r.mem.bad = { t: w.t, x };
  return x;
}

/** Andelen av digelen som følger innholdet med det samme, og tiden resten bruker på å ta igjen, s. */
const DIGEL = { inne: 0.25, tau: 25 };
/** Bare det innerste av porselenet varmes sammen med innholdet. Resten tar imot varme fra flammen og utveksler den med innsiden. */
function digelvegg(w: World, o: Beholder, dt: number): void {
  const r = w.rt(o.id), C = r.env.Cves!, ute = 1 - DIGEL.inne, Cv = ute * C, Ci = DIGEL.inne * C + varmekapasitet(o), T = o.mix.state.T;
  if (o.mix.isEmpty) { r.Tvegg = undefined; return; }
  let Tv = r.Tvegg ?? T;
  const Ta = r.rom?.T ?? w.Tamb, G = Cv / DIGEL.tau, Cr = (Cv * Ci) / (Cv + Ci), Q = (Cr * (1 - Math.exp((-G * dt) / Cr)) * (Tv - T)) / dt;
  Tv += ((ute * r.heatW - ute * r.UA * (Tv - Ta) - Q) * dt) / Cv;
  r.Tvegg = Tv;
  r.heatW = DIGEL.inne * r.heatW + Q; r.UA *= DIGEL.inne; r.env.Cves = DIGEL.inne * C;
  if (Math.abs(Q) > 0.05) r.aktivTil = Math.max(r.aktivTil, w.t + 1);
}

/** Sier fra når brenneren har stått en stund like ved siden av et glass som henger i stativet, så flammen går forbi. */
function vedSiden(w: World, o: LabObject, f: Flamme, dt: number): void {
  const mem = w.rt(o.id).mem;
  if (o.parent?.slot !== 'fot' || (mem.vedSiden = (mem.vedSiden ?? 0) + dt) < 8) return;
  mem.vedSiden = 0;
  for (const b of w.objects.values()) {
    if (!b.mix || b.mix.isEmpty || !b.parent || !profilAv(b) || !['klemme', 'ring'].includes(w.spor(b)?.kind ?? '')) continue;
    const q = w.verdenspunkt(b.id, [0, 0, 0]), d = avstandXZ(q, f.pos), gap = q[1] - f.pos[1];
    if (gap > -0.02 && gap < 0.22 && d < 0.1) { w.meldSjelden(`vedsiden:${b.id}`, 600, 'info', `Flammen står ${Math.round(d * 100)} cm ved siden av ${w.navnB(b)} og varmer det ikke. Sett brenneren rett under glasset.`, b.id); return; }
  }
}

function brennere(w: World, dt: number, geo: Map<ObjId, ReturnType<typeof flater> | null>): void {
  for (const o of w.objects.values()) {
    if (o.type === 'mat') brennMat(w, o, o.state.tent ? flamme(w, o) : null, dt);
    if (!o.state.tent) continue;
    const f = flamme(w, o);
    if (!f) { o.state.tent = false; if (o.state.brenselG !== undefined) w.melding('info', `${stor(w.navnB(o))} har brent ut.`, o.id); continue; }
    const kJg = BRENSEL[o.state.brensel]?.kJg;
    if (kJg && o.type !== 'mat' && o.state.brenselG !== undefined) o.state.brenselG = Math.max(0, o.state.brenselG - (f.W / kJg / 1000) * dt);
    if (o.type === 'bunsenbrenner') o.state.flammetype = f.type;
    if (o.type === 'fyrstikk' || o.type === 'treflis') {
      o.state.rest = Math.max(0, o.state.rest - dt / (o.type === 'fyrstikk' ? 15 : 60));
      if (o.state.rest <= 0) { o.state.tent = false; o.state.glor = false; o.state.rest = 1; w.melding('info', `${stor(w.navnB(o))} brant opp. Du får en ny.`, o.id); }
    }
    const treff = overFlamme(w, f);
    if (!treff) { if (o.type !== 'mat') vedSiden(w, o, f, dt); continue; }
    w.rt(o.id).mem.vedSiden = 0;
    const b = treff.o as Beholder, r = w.rt(b.id), p = profilAv(b), g = geo.get(b.id), T = b.mix.state.T;
    r.aktivTil = w.t + 3;
    if (!p || !g) { r.heatW += (GRIPER.has(b.type) ? Math.max(0.004, 80 * iTanga(b)) : 0.004) * (f.T - T) * (f.type === 'blå' ? 2 : 1.2); r.flameT = f.T; r.tentTil = w.t + 0.3; continue; } // midt i flammen
    const trefot = !!b.parent && w.objekt(b.parent.id)?.type === 'trefot', nett = trefot, mb = w.rt(o.id).mem;
    // Har flammen nådd opp til det samme glasset før, er den skrudd ned med vilje. Det gjelder også en gassflamme under en trefot, for med full gass når den opp.
    if (treff.gap <= f.h * 1.6) mb.naadde = b.id;
    else if (f.W < 300 && !(trefot && o.type === 'bunsenbrenner') && mb.naadde !== b.id) w.meldSjelden(`lavflamme:${b.id}`, 300, 'info', 'Flammen når ikke opp til glasset, så det meste av varmen går forbi. Heng glasset i en stativklemme eller stativring, og senk det til like over flammen.', b.id);
    if (nett && b.type === 'digel') w.meldSjelden(`digelnett:${b.id}`, 600, 'info', 'Trådnettet tar av for flammen, så digelen blir ikke rødglødende. Skal den bli det, legger du en leirtrekant på trefoten i stedet og setter digelen i den.', b.id);
    const R = g.R + 0.5, A = (b.type === 'digel' && !nett ? 1.3 * hele(p) : Math.PI * R * R + 0.25 * g.side) * 1e-4;
    const avst = Math.exp(-Math.max(0, treff.gap - f.h * 0.9) / 0.07) * (f.W < 60 ? 0.75 : 1);
    const spredt = Math.min(1, f.W / 700 + 0.12); // en liten flamme dekker ikke hele bunnen
    if (f.type === 'gul' && !nett) b.state.sot = Math.min(1, (b.state.sot ?? 0) + dt / 40);
    if (rorflamme(w, b, f, avst * Math.min(1, f.W / 200))) { r.flameT = f.T; continue; } // et rør er så smalt at også en liten flamme rekker rundt det
    const q = Math.min(f.k * (nett ? 0.45 : 1) * A * (f.T - T) * avst * spredt, 0.5 * f.W * avst);
    r.heatW += q; r.mem.varmluft = { t: w.t, f: 0.3 };
    r.flameT = f.T;
  }
  for (const o of w.objects.values()) if (o.state.glor && o.type !== 'mat') { o.state.rest = Math.max(0, (o.state.rest ?? 1) - dt / 90); if (o.state.rest <= 0) { o.state.glor = false; o.state.rest = 1; } }
}

/** Glass i klemme over plata, og avstanden fra flaten til bunnen, m. */
function likeOver(w: World, plate: LabObject): { b: LabObject; gap: number }[] {
  if (plate.state.T < w.Tamb - 273.15 + 1 || w.barn(plate.id, 'topp').length) return [];
  const t = w.verdenspunkt(plate.id, anker('varmeplate', 'topp')), ut: { b: LabObject; gap: number }[] = [];
  for (const b of w.objects.values()) {
    if (!b.mix || !b.parent || w.spor(b)?.kind !== 'klemme' || !profilAv(b)) continue;
    const q = w.verdenspunkt(b.id, [0, 0, 0]), gap = q[1] - t[1];
    if (gap > -0.02 && gap < 0.12 && avstandXZ(q, t) < 0.07) ut.push({ b, gap: Math.max(0, gap) });
  }
  return ut;
}
/** Varmeovergangen fra plata til et glass som henger over den, W/(m²·K): ledning gjennom et tynt sjikt av varm luft (0,04 W/(m·K)), ellers varm luft og stråling, og mindre jo lenger unna. */
const luftspalte = (gap: number): number => (12 + Math.min(23, 0.04 / Math.max(gap, 1e-3))) / (1 + (gap / 0.05) ** 2);

/** Platen har egen varmetreghet og en regulator som holder innstilt overflatetemperatur. */
const PLATE = { C: 420, maksW: 650, UA: 0.75 };
function plater(w: World, dt: number, geo: Map<ObjId, ReturnType<typeof flater> | null>): void {
  for (const o of w.objects.values()) {
    if (o.type !== 'varmeplate') continue;
    const s = o.state, Ta = w.Tamb - 273.15;
    let ut = PLATE.UA * (s.T - Ta);
    for (const { b, gap } of [...w.barn(o.id, 'topp').map((x) => ({ b: x, gap: 0 })), ...likeOver(w, o)]) {
      if (!b.mix) continue;
      const g = geo.get(b.id), p = profilAv(b); if (!g || !p) continue;
      const flat = utstyr(b.type).tags.includes('flatbunn') && gap < 1e-3, luft = 1e-4 * Math.PI * g.R * g.R;
      const U = p.material === 'isopor' ? 15 : p.material === 'porselen' ? 130 : 180, UA = flat ? U * g.bunn * 1e-4 : gap < 2.5e-3 ? Math.max(0.35 * U * g.bunn * 1e-4, 35 * luft) : luftspalte(gap) * luft; // en rund bunn får varmen gjennom luftspalten og som stråling
      const q = UA * (s.T + 273.15 - b.mix.state.T);
      if (!flat && s.varme > 100 && b.mix.harPolar && utstyr(b.type).tags.includes('kolbe') && (w.rt(b.id).mem.rundT = (w.rt(b.id).mem.rundT ?? 0) + dt) > 90) w.meldSjelden('rundbunn', 1e9, 'info', `${stor(w.navnB(b))} får bare varme gjennom lufta over plata, så det går sakte. Skru opp plata, eller bruk et varmt vannbad.`, b.id);
      if (q > 0.05) w.rt(b.id).mem.varmluft = { t: w.t, f: 1 - 0.7 * klem((s.T - Ta) / 330, 0, 1) };
      if (Math.abs(q) > 0.05) { w.rt(b.id).heatW += q; w.rt(b.id).aktivTil = Math.max(w.rt(b.id).aktivTil, w.t + 1); ut += q; }
      if (s.ror > 0) {
        const iBadet = [...w.objects.values()].filter((x) => x.mix && w.rt(x.id).mem.bad?.x?.kar === b); // magneten i en kolbe som henger i badet, blir også med rundt
        let snurrer = false;
        for (const x of [b, ...iBadet, ...w.barn(b.id, 'bad')]) if (w.barn(x.id, 'i').some((y) => y.type === 'rorermagnet')) { const r = w.rt(x.id); r.ror = klem(s.ror / 900, 0.08, 1); r.rorTil = w.t + 0.5; snurrer = true; }
        if (!snurrer) w.meldSjelden('magnet', 60, 'info', 'Legg en rørermagnet i glasset, ellers får ikke magnetrøreren tak i væsken.', b.id);
      }
    }
    const P = s.varme > Ta + 1 ? klem(25 * (s.varme - s.T) + PLATE.UA * (s.T - Ta), 0, PLATE.maksW) : 0;
    s.T += ((P - ut) * dt) / PLATE.C;
    s.paa = P > 1;
  }
}

/** Varmeutveksling mellom et bad og glassene som står nedi. */
function bad(w: World, dt: number, beholdere: Beholder[], geo: Map<ObjId, ReturnType<typeof flater> | null>): void {
  for (const b of beholdere) {
    if (!b.parent) continue;
    const iSpor = b.parent.slot === 'bad' || b.parent.slot === 'oppsamling' || b.parent.slot === 'ror', henger = iSpor ? null : (w.rt(b.id).mem.bad?.x as ReturnType<typeof hengerI>);
    if (!iSpor && (!henger || w.spor(b)?.kind !== 'klemme')) continue;
    const f = henger ? henger.kar : w.objekt(b.parent.id) as Beholder | undefined;
    if (!f?.mix) continue;
    const gf = geo.get(f.id), p = profilAv(b), g = geo.get(b.id);
    if (!gf || !p || !g) continue;
    const dyp = henger ? henger.dyp : klem(gf.hV, 0, hoydeAv(b) * 100);
    const flat = utstyr(b.type).tags.includes('flatbunn'), film = dyp < 0.1; // en tynn vannfilm under en flat bunn leder godt
    if (film && (!flat || gf.hV <= 0)) continue;
    const innh = Math.max(0.3, Math.min(dyp, g.hV)), Rm = Math.max(0.3, profileRadius(p.inner, p.inner[0][1] + innh / 2));
    const A = ((film ? 0 : 2 * Math.PI * Rm * innh) + (film ? 0.9 : flat ? 0.6 : 1) * Math.PI * Rm * Rm) * 1e-4;
    const rb = w.rt(b.id), rf = w.rt(f.id), U = (p.material === 'isopor' ? 8 : 190) * (1 + 0.8 * Math.max(rb.stir, rf.stir));
    // Bare glasset rett under bunnen er med når det er en tynn film. Resten av karet holder romtemperatur.
    if (film) { const c0 = rf.env.Cves ?? 50, c = Math.min(c0, A * 1e4 * 0.8); rf.env.Cves = c; rf.UA *= c / c0; }
    const C1 = varmekapasitet(b) + (rb.env.Cves ?? 5), C2 = varmekapasitet(f) + (rf.env.Cves ?? 50), Cr = (C1 * C2) / (C1 + C2);
    const Q = (Cr * (1 - Math.exp((-U * A * dt) / Cr)) * (f.mix.state.T - b.mix.state.T)) / dt;
    if (Math.abs(Q) < 0.02) continue;
    rb.heatW += Q; rf.heatW -= Q;
    rb.aktivTil = Math.max(rb.aktivTil, w.t + 1); rf.aktivTil = Math.max(rf.aktivTil, w.t + 1);
  }
}
