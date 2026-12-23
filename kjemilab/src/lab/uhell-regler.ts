/**
 * Hva som gir et uhell. Reglene leser energien, gassmengden og temperaturen modellen alt har regnet ut, og størrelsen på bitene og glasset.
 * Selve uhellet (skår, søl, naboer, melding) står i uhell.ts. Kildene står i docs/ARKITEKTUR.md.
 */
import type { Mixture } from '../chem/mixture.ts';
import { substance } from '../chem/registry.ts';
import { hexToLinear } from '../chem/spectra.ts';
import type { ChemEvent } from '../chem/types.ts';
import { profilAv, randvolum, rRand, utstyr } from './catalog.ts';
import { avstandXZ, klem } from './geom.ts';
import { flammer } from './heat.ts';
import { heightAt, profileRadius } from './profiles.ts';
import { skje, styrkeAv, trangt, trangtForGass, type Uhell } from './uhell.ts';
import { apning } from './transfer.ts';
import type { Activity, LabObject, Vec3 } from './types.ts';
import type { World } from './world.ts';

type Beholder = LabObject & { mix: Mixture };

// ------------------------------------------------------------------ alkalimetaller i vann

/**
 * Side på terningen (mm) der hydrogenet tar fyr og der metallet eksploderer, i romkaldt vann i et vidt kar, og tida det tar (s).
 * ASE: natrium høyst 4 mm. RSC Education: litium 5, natrium 4 og kalium 3 mm. En ertestor natriumbit tar fyr og eksploderer ofte (Harvard).
 * kJ/mol er reaksjonen med vann, fra ΔHf (CRC). Hydrogenet brenner etterpå og langsommere, så det er ikke med. `rask` er andelen som går i selve smellet (anslag).
 */
interface Alkali { /** Ionene ett mol gir. */ ioner?: Record<string, number>; M: number; rho: number; kJ: number; fyr: number; smell: number; tFyr: number; tSmell: number; rask: number; navn: string; farge: string; flamme: string }
const ALKALI: Record<string, Alkali> = {
  Li: { M: 6.94, rho: 0.534, kJ: 222.7, fyr: 16, smell: Infinity, tFyr: 3, tSmell: 0, rask: 0.5, navn: 'litium', farge: '#ff4a4a', flamme: 'rød' },
  Na: { M: 22.99, rho: 0.968, kJ: 184.3, fyr: 5.5, smell: 6, tFyr: 1.6, tSmell: 3, rask: 0.5, navn: 'natrium', farge: '#ffb020', flamme: 'gul' },
  K: { M: 39.1, rho: 0.89, kJ: 196.6, fyr: 0, smell: 4.5, tFyr: 0.15, tSmell: 1.8, rask: 0.6, navn: 'kalium', farge: '#b57bff', flamme: 'fiolett' },
  Rb: { M: 85.47, rho: 1.53, kJ: 195.4, fyr: 0, smell: 1.5, tFyr: 0.05, tSmell: 0.35, rask: 0.9, navn: 'rubidium', farge: '#e0506a', flamme: 'rødfiolett' },
  Cs: { M: 132.9, rho: 1.93, kJ: 202.5, fyr: 0, smell: 0.5, tFyr: 0, tSmell: 0.05, rask: 0.9, navn: 'cesium', farge: '#7b8bff', flamme: 'blåfiolett' },
  NaK: { ioner: { 'Na+': 1, 'K+': 2 }, M: 101.19, rho: 0.866, kJ: 577.5, fyr: 0, smell: 3, tFyr: 0.05, tSmell: 0.4, rask: 0.8, navn: 'natrium-kalium-legering', farge: '#c48bff', flamme: 'fiolett' },
};
/** En bit som ligger i glasset. g er massen da den ble lagt i, t0 når den traff vannet, fyr når hydrogenet tok fyr. */
interface Bit { sub: string; mol: number; g: number; inn: number; t0?: number; fyr?: number }
export const side = (sub: string, g: number): number => 10 * Math.cbrt(g / ALKALI[sub].rho);
const biterI = (o: LabObject): Bit[] => (o.state._biter as Bit[] | undefined) ?? [];
const molAv = (m: Mixture, sub: string): number => { let n = 0; for (const l of m.state.solids) if (l.sub === sub) n += l.mol; return n; };
/** Er det nok vann til at metallet reagerer som i vann? I sprit og olje går det rolig. */
const vannrikt = (m: Mixture): boolean => m.state.water > 0.01 && m.state.water / Math.max(1e-9, m.Vp) > 25;

/** Hold rede på bitene. Metall som er kommet til, er en ny bit. Tas biter fra ett glass over i et annet, er de like store der. */
function tellBiter(w: World): void {
  const flyttet: Bit[] = [], mangler: { o: Beholder; sub: string; n: number }[] = [];
  for (const o of w.beholdere()) {
    let b = o.state._biter as Bit[] | undefined; const s = o.mix.state.solids;
    if (!b && !s.some((l) => ALKALI[l.sub])) continue;
    b ??= []; const vaat = vannrikt(o.mix);
    for (const sub in ALKALI) {
      const n = molAv(o.mix, sub), mine = b.filter((x) => x.sub === sub), sum = mine.reduce((a, x) => a + x.mol, 0);
      if (n > sum * 1.0001 + 1e-9) mangler.push({ o, sub, n: n - sum });
      else if (mine.length && n < sum) { const f = n / sum; if (!vaat && f < 0.999) for (const x of mine) flyttet.push({ ...x, mol: x.mol * (1 - f), t0: undefined, fyr: undefined }); for (const x of mine) x.mol *= f; }
    }
    b = b.filter((x) => x.mol > 1e-7);
    if (b.length) o.state._biter = b; else if (o.state._biter) { delete o.state._biter; for (const sub in ALKALI) delete o.mix.state.mem[`tenn:${sub}`]; }
  }
  for (const { o, sub, n } of mangler) {
    const b = ((o.state._biter as Bit[] | undefined) ?? (o.state._biter = [])) as Bit[], M = ALKALI[sub].M;
    let igjen = n; for (const x of flyttet) if (x.sub === sub && x.mol > 1e-7 && x.mol <= igjen * 1.02) { igjen -= x.mol; b.push({ ...x, g: x.mol * M, inn: w.t }); x.mol = 0; }
    if (igjen < 0.02 * n) continue;
    const siste = b.at(-1), g = igjen * M;
    if (siste?.sub === sub && siste.t0 === undefined && w.t - siste.inn < 0.3) { siste.mol += igjen; siste.g += g; } else b.push({ sub, mol: igjen, g, inn: w.t });
    // Én stor bit har mindre overflate for hvert gram enn mange små. Skolebiten på 0,05 g er målestokken.
    if (g > 0.05) for (const l of o.mix.state.solids) if (l.sub === sub && l.form !== 'pulver') { l.area *= 1 - (igjen / molAv(o.mix, sub)) * (1 - Math.cbrt(0.05 / g)); break; }
  }
}
/**
 * Hvor mye større biten virker enn den er. Varmt vann, våt papirlapp, trangt glass, lite vann og syre gjør at metallet blir varmt fortere:
 * det kan ikke bevege seg, eller vannet kjøler det dårligere. Faktorene er anslag, tilpasset at 4 mm natrium på vått filterpapir vanligvis eksploderer (ASE).
 */
function forverring(o: Beholder, g: number): { f: number; papir: boolean } {
  const m = o.mix, p = profilAv(o), T = m.state.T - 273.15, V = m.volume, papir = !!(o.state.papir || o.state.filterpapir), R = p ? profileRadius(p.inner, heightAt(p.inner, V)) : 3;
  return { papir, f: (1 + 0.6 * klem((T - 25) / 35, 0, 1.5)) * (R < 3 ? 1 + 0.3 * (3 - R) : 1) * (papir ? 1.7 : V < 60 * g ? 1.5 : 1) * ((m.state.aq['H+'] ?? 0) / Math.max(V, 1e-9) > 1e-4 ? 1.5 : 1) };
}

export function stegBiter(w: World): void {
  tellBiter(w);
  for (const o of w.beholdere()) {
    const b = biterI(o), m = o.mix; if (!b.length || !vannrikt(m)) continue;
    for (const x of b) {
      const a = ALKALI[x.sub]; x.t0 ??= w.t;
      const { f, papir } = forverring(o, x.g), d = side(x.sub, x.g) * f, alder = w.t - x.t0;
      if (x.fyr === undefined && d >= a.fyr && alder >= a.tFyr / Math.min(3, Math.max(1, d / 6))) {
        x.fyr = w.t; m.state.mem[`tenn:${x.sub}`] = 1;
        if (x.sub === 'Na' || x.sub === 'Li') w.kjemi(o.id, { t: w.t, kind: 'antennelse', id: `tenner:${x.sub}`, navn: 'Hydrogenet tar fyr', type: ['forbrenning'], tekst: `Metallet blir så varmt at hydrogenet tar fyr og brenner med ${a.flamme} flamme.`, forklaring: `Fargen kommer av ${a.navn}atomer i flammen. Nå kan metallet eksplodere når som helst.` });
      } else if (x.fyr === undefined) m.state.mem[`tenn:${x.sub}`] ??= 0;
      if (x.fyr !== undefined && d >= a.smell && w.t - x.fyr >= a.tSmell * Math.sqrt(a.smell / d) - 1e-6) { smell(w, o, x, papir); break; }
    }
  }
}
/** Flammen over metallet. Kalles etter at blandingen er regnet, for flammen dør fort ut av seg selv. */
export function metallflamme(w: World, o: Beholder): void {
  let g = 0, a: Alkali | undefined; for (const x of biterI(o)) if (x.fyr !== undefined && (x.sub === 'Na' || x.sub === 'Li')) { g += x.mol * ALKALI[x.sub].M; a = ALKALI[x.sub]; }
  if (a) { o.mix.rt.flamme = { farge: hexToLinear(a.farge), type: 'metall', styrke: klem(0.35 + 0.7 * Math.cbrt(g), 0, 1.3) }; w.rt(o.id).visT = -1; }
}
const brennerMetall = (o: LabObject): boolean => biterI(o).some((x) => x.fyr !== undefined);
/** Når metallet tar fyr eller uhellet alt er fortalt, sier ikke motoren «plopp» i tillegg. */
export const dempet = (w: World, o: LabObject, ev: ChemEvent): boolean => (/^metall-vann-.*:fare$/.test(ev.id) && ['alkalimetall', 'natrium-syre'].some((k) => w.t - (w.hendelser.get(`${o.id}|fare:${k}`) ?? -99) < 30)) || (ev.id.startsWith('forbrenning-H2') && brennerMetall(o)) || (['vann-i-varm-olje', 'slukket'].includes(ev.id) && w.uhell.some((u) => u.kilde === o.id && w.t - u.t < 5));

/** Coulomb-eksplosjonen (Mason m.fl., Nature Chemistry 2015): dråpen river seg i tynne tråder, og resten av metallet reagerer på et øyeblikk. */
function smell(w: World, o: Beholder, forst: Bit, papir: boolean): void {
  const m = o.mix, a = ALKALI[forst.sub], s = m.state; let kJ = 0, rask = 0, n0 = 0, igjen = Math.max(0, s.water), alt = 0;
  const g = biterI(o).reduce((v, x) => v + (x.sub === forst.sub ? x.g : 0), 0), C = s.T - 273.15;
  for (const x of biterI(o)) {
    const q = ALKALI[x.sub], I = q.ioner ?? { [`${x.sub}+`]: 1 }, z = Object.values(I).reduce((p, v) => p + v, 0), n = Math.min(x.mol, igjen / z); igjen -= n * z; kJ += n * q.kJ; rask += q.rask * n * q.kJ; alt += (x.g / q.M) * q.kJ; n0 += q.rask * n;
    m.taFast(x.sub, molAv(m, x.sub)); for (const i in I) s.aq[i] = (s.aq[i] ?? 0) + I[i] * q.rask * n; s.aq['H+'] = (s.aq['H+'] ?? 0) - z * q.rask * n;
  }
  delete o.state._biter; for (const sub in ALKALI) delete s.mem[`tenn:${sub}`]; delete s.mem['brann:H2'];
  if (n0 > 0) s.T = Math.min(373, s.T + (0.3 * rask * 1000) / Math.max(1, m.cp()));
  const dekket = w.barn(o.id, 'munn').length > 0, trang = trangt(o) * (dekket ? 1.5 : 1);
  skje(w, o, { slag: 'eksplosjon', arsak: 'alkalimetall', kJ, styrke: styrkeAv(rask, trang), farge: a.farge, stoff: a.navn, biter: { sub: forst.sub, antall: Math.round(klem(2 + 3 * g, 2, 12)) },
    tall: { g: +g.toPrecision(3), mm: +side(forst.sub, forst.g).toFixed(1), s: Math.max(0.1, +(w.t - (forst.t0 ?? w.t)).toFixed(1)), C: Math.round(C), kJalt: +alt.toPrecision(3), trang: trangt(o), papir: papir ? 1 : 0 } });
}

// ------------------------------------------------------------------ gass og trykk

/** Det som gikk av i siste steg: brennbar gass som var blandet med luft eller oksygen, eller faste stoffer. Gir uhellet når glasset ikke tålte det. */
export function gassuhell(w: World, o: Beholder, lukket: boolean): (() => Uhell) | null {
  const b = o.mix.rt.braa; if (!b.id || brennerMetall(o)) return null;
  const fast = b.fast > b.gass, s = styrkeAv(b.gass + b.fast, fast ? trangt(o) : trangtForGass(o, lukket));
  return s < 0.3 ? null : () => skje(w, o, { slag: 'eksplosjon', arsak: fast ? 'blanding' : b.id === 'forbrenning-H2' ? 'knallgass' : 'gassblanding', kJ: b.gass + b.fast, styrke: s, farge: '#ffe2b8', tall: { trang: trangtForGass(o, lukket) } });
}
const rRandCm = (o: LabObject): number => { const p = profilAv(o); return p ? rRand(p) * 100 : 10; };
const bredde = (o: LabObject): number => { const p = profilAv(o); return p ? Math.max(...p.outer.map((q) => q[0])) : 10; };
const erRor = (o: LabObject): boolean => utstyr(o.type).tags.includes('reagensrør');

/** Noe tok fyr i et glass med trang hals. Lufta over væska er full av damp, og alt brenner på en gang. 418 kJ per mol O₂ gjelder for nesten alt brennstoff (Thornton). */
export function dampuhell(w: World, o: Beholder, ev: ChemEvent): void {
  if (ev.kind !== 'antennelse' || !ev.id.startsWith('brann:') || erRor(o) || rRandCm(o) > 0.7 * bredde(o) || o.mix.volume < 0.5) return;
  const s = substance.get(ev.id.slice(6)), V = Math.max(0, randvolum(o) - o.mix.volume) / 1000; if (!s || s.fase !== 'l' || V < 0.03) return;
  const kJ = 418 * 0.21 * (V / 24.05);
  skje(w, o, { slag: 'stikkflamme', arsak: 'dampsmell', kJ, styrke: styrkeAv(0.3 * kJ), farge: '#ffb45e', stoff: s.navn, glass: 'holder', sted: apning(w, o).pos });
}

/** Arbeidet gassen gjør når trykket P faller til lufttrykket, kJ. V i liter. */
const trykkenergi = (w: World, V: number, P: number): number => 0.1 * V * (P * Math.log(P / w.P) - (P - w.P));
/** Proppen er skutt ut. Væske som bruser eller koker, følger med. */
export function proppuhell(w: World, o: Beholder, propp: LabObject, P: number, Vh: number): void {
  const V = o.mix.volume, varmt = o.mix.state.T > 363;
  skje(w, o, { slag: 'propp', arsak: 'propp', kJ: trykkenergi(w, Vh, P), styrke: Math.max(0.06, styrkeAv(trykkenergi(w, Vh, P))), glass: 'holder', loste: [propp.id], ut_mL: V * klem((P / w.P - 1.35) / 6 + (varmt ? 0.08 : 0), 0, 0.2), tall: { bar: +P.toFixed(1) }, sted: apning(w, o).pos });
}
/** Ei flaske med skrukork gir ikke etter. Da ryker glasset. */
export function flaskesprekk(w: World, o: Beholder, P: number, Vh: number): void {
  const kJ = trykkenergi(w, Vh, P); skje(w, o, { slag: 'eksplosjon', arsak: 'trykk', kJ, styrke: Math.max(0.45, styrkeAv(kJ, 1.5)), glass: 'knuser', tall: { bar: +P.toFixed(1) } });
}

// ------------------------------------------------------------------ noe helles i

const VANNDAMP = 0.172; // kJ per mL vann: arbeidet dampen gjør når den skyver lufta unna, p·V
const METALLER = ['Mg', 'Al', 'Na', 'K', 'Li', 'Ca', 'Zn', 'Ti', 'Fe'];
/** mol/L svovelsyre, regnet av totalmengden. */
const cSyre = (m: Mixture) => { const V = m.volume, a = m.state.aq; return V > 0.05 ? (Math.min(Math.max(0, a['SO4-2'] ?? 0), Math.max(0, a['H+'] ?? 0) / 1.5) / V) * 1000 : 0; };
/** Varmen når n mol vann blandes med ett mol svovelsyre, kJ (Thomsen). */
const thomsen = (n: number) => (74.7 * n) / (n + 1.8);
/** Tennvæskene: flammepunkt under romtemperatur eller så vidt over. Dampen over dem tar fyr av en flamme i nærheten. */
const flyktig = (m: Mixture): { navn: string; kJmL: number } | null => {
  let best: { navn: string; kJmL: number } | null = null, mest = 0; const V = m.volume; if (V < 0.01) return null;
  for (const k of [...Object.keys(m.state.org), ...Object.keys(m.state.aq)]) {
    const s = substance.get(k), n = m.state.org[k] ?? m.state.aq[k] ?? 0; if (!s?.brenner || s.brenner.flammepunkt === undefined || s.brenner.flammepunkt > 25 || !(n > 0)) continue;
    const v = (n * m.db.info(k).M) / (s.tetthet ?? 0.8); if (v > 0.55 * V && v > mest) { mest = v; best = { navn: s.navn, kJmL: 24 }; }
  }
  return best;
};
const brennerNa = (m: Mixture): boolean => Object.keys(m.state.mem).some((k) => k.startsWith('_brenner:') && m.state.mem[k]);

/** Kalles for hver porsjon `bit` før den blandes inn i `til`. Høyst ett uhell for hver handling. */
export function tilsetningsuhell(w: World, til: Beholder, bit: Mixture, act: Activity): void {
  const d = act.data, m = til.mix; if (d.uhell || til.state.knust) return;
  const g = (d.helt ??= { mL: 0, vann: 0, kJ: 0 }) as { mL: number; vann: number; kJ: number }, v = bit.volume, alt = Math.max(v, (d.mL as number | undefined) ?? v), vann = bit.state.water * 0.018015 * 1000;
  if (v <= 0) return;
  const for_ = g.mL; g.mL += v; g.vann += vann;
  const T = ((g as { T?: number }).T ??= m.state.T), C = Math.round(T - 273.15), V = m.volume, gjort = (u: unknown) => { d.uhell = u; };

  // En brennbar væske ved en åpen flamme: dampen rundt strålen tar fyr, og flammen følger den tilbake.
  const f = for_ + v >= Math.min(1.5, alt) ? flyktig(bit) : null;
  if (f) {
    const m0 = apning(w, til).pos, naer = brennerNa(m) || til.mix.rt.flamme || flammer(w).some((x) => avstandXZ(x.pos, m0) < 0.12 && x.pos[1] + x.h > m0[1] - 0.3 && x.pos[1] < m0[1] + 0.12);
    if (naer) {
      const fra = act.action.a === 'hell' || act.action.a === 'pipetter' ? w.objekt(act.action.fra) : undefined, mL = Math.min(8, 1 + 0.3 * alt), kJ = mL * f.kJmL;
      gjort(skje(w, fra ?? til, { slag: 'stikkflamme', arsak: 'flamme-i-flaska', kJ, styrke: styrkeAv(0.05 * kJ), farge: '#ffb45e', stoff: f.navn, glass: 'holder', tall: { mL, benk: fra ? 1 : 0 }, sted: m0 }));
      if (fra?.mix) { w.rt(fra.id).tentTil = w.t + 0.5; w.rt(fra.id).aktivTil = w.t + 4; } w.rt(til.id).tentTil = w.t + 0.5;
      w.avbryt(act, `${f.navn.charAt(0).toUpperCase()}${f.navn.slice(1)} tok fyr mens du helte. Legg et lokk over, og hold flammer unna.`); return;
    }
  }
  if (vann < 0.5 * v && !(vann > 0.4)) return;

  const c = cSyre(m); // vann i konsentrert svovelsyre
  if (c > 11 && cSyre(bit) < 6) {
    const nS = (c * V) / 1000, mL = Math.min(alt, w.ledigVolum(til) + v), Q = nS * thomsen((mL * 55.3) / 1000 / nS); g.kJ += (Q * v) / alt;
    if (g.vann >= 2 && g.kJ >= 2) { g.kJ = Q; gjort(skje(w, til, { slag: 'sprut', arsak: 'vann-i-syre', kJ: Q, styrke: styrkeAv(0.02 * Q), ut_mL: Math.min(0.2 * V, 0.8 * Q), glass: 'holder', tall: { mL: Math.round(mL), C } })); }
    return;
  }
  // Vann på noe som er mye varmere enn 100 °C, koker på et øyeblikk.
  const metall = METALLER.find((x) => (m.state.mem[`brann:${x}`] || m.state.mem[`tenn:${x}`]) && molAv(m, x) * m.db.info(x).M > 0.02 && (m.rt.Tglod[x] ?? 0) > 900);
  if (metall && alt >= 0.5) {
    const n = Math.min(molAv(m, metall), 0.5), kJ = n * (metall === 'Mg' ? 600 : 300), s = substance.get(metall)!;
    gjort(skje(w, til, { slag: 'stikkflamme', arsak: 'vann-paa-metall', kJ, styrke: styrkeAv(0.12 * kJ), farge: '#ffffff', stoff: s.navn, glass: 'holder', biter: { sub: metall, antall: Math.round(klem(4 + 8 * n * m.db.info(metall).M, 4, 16)) } })); return;
  }
  if (T < 273.15 + 150 || alt < 0.5) return;
  const damp = Math.min(Math.min(alt, 30) * 0.8, (m.cp() * (T - 373)) / 2600, w.ledigVolum(til) + v); if (damp < 0.05) return;
  const olje = m.Vo * 1000, lut = m.state.solids.some((l) => l.smeltet && /OH(?!\))/.test(l.sub) && l.mol > 1e-4), smelte = m.state.solids.some((l) => l.smeltet && l.mol > 1e-3), E = 0.5 * VANNDAMP * damp;
  if (olje > 1 && brennerNa(m)) {
    const g_ = Math.min(0.35 * olje, 6 + 6 * damp), kJ = 37 * g_;
    gjort(skje(w, til, { slag: 'stikkflamme', arsak: 'vann-paa-olje', kJ, styrke: styrkeAv(0.05 * kJ), farge: '#ff9d3a', ut_mL: g_, glass: 'holder', stoff: 'olje', tall: { C, g: +g_.toPrecision(2) }, sted: apning(w, til).pos }));
  } else if (olje > 1 || lut || smelte || (V > 1 && !m.harPolar)) gjort(skje(w, til, { slag: 'sprut', arsak: lut ? 'vann-i-lut' : olje > 1 ? 'vann-i-olje' : 'vann-i-varmt', kJ: 2.6 * damp, styrke: Math.max(0.12, styrkeAv(E)), ut_mL: olje > 1 ? Math.min(0.25 * olje, 6 * damp) : 0, glass: 'holder', tall: { C } }));
}

/** Glasset sprakk av kulde mot varme. Meldingen er alt gitt. */
export function kuldesprekk(w: World, o: Beholder, Tv: number, Tkald: number): void {
  skje(w, o, { slag: 'sprekk', arsak: 'varmt-glass', kJ: 0, styrke: 0.3, glass: 'sprekker', tall: { C: Math.round(Tv - 273.15), Cinn: Math.round(Tkald - 273.15) } });
}

/** Pulver som drysses over en flamme. Hvert korn har luft rundt seg, og skyen brenner av på en gang. */
export const brennbartStov = (m: Mixture): { navn: string; g: number } | null => {
  if (m.volume > 0.05) return null; const navn: string[] = []; let g = 0;
  for (const l of m.state.solids) { const s = substance.get(l.sub); if (l.form === 'pulver' && s?.brenner && !s.metallisk) { g += l.mol * m.db.info(l.sub).M; navn.push(s.navn); } }
  return g > 0.05 ? { g, navn: navn.length === 1 ? navn[0] : navn.includes('stivelse') ? 'mel' : 'pulver' } : null; // mel er regnet som flere stoffer
};
export function stovuhell(w: World, ild: LabObject, stov: { navn: string; g: number }, sted: Vec3): void {
  const g = Math.min(stov.g, 10), kJ = 16 * g;
  skje(w, ild, { slag: 'stikkflamme', arsak: 'melstov', kJ, styrke: styrkeAv(0.05 * kJ), farge: '#ffb04a', stoff: stov.navn, glass: 'holder', tall: { g: +g.toPrecision(2) }, sted: [sted[0], sted[1] + 0.05, sted[2]] });
}

// ------------------------------------------------------------------ det som bygger seg opp

/** Hendelser som gir et uhell litt etterpå. */
export function merkHendelse(w: World, o: Beholder, ev: ChemEvent): void { if (ev.id === 'termitt') w.rt(o.id).mem.termitt ??= w.t; else dampuhell(w, o, ev); }

/** Smeltet jern på 2000 °C renner ut i bunnen. Er det vann der eller under glasset, blir det til damp på et øyeblikk. */
function termitt(w: World, o: Beholder): void {
  const r = w.rt(o.id), t0 = r.mem.termitt as number | undefined; if (t0 === undefined || w.t - t0 < 1.5) return;
  delete r.mem.termitt; const n = Math.min(molAv(o.mix, 'Fe') / 2, molAv(o.mix, 'Al2O3')), kJ = 852 * n, p = w.worldPose(o.id).pos; if (kJ < 4) return;
  const kar = o.parent && w.objekt(o.parent.id), under = (kar?.mix?.volume ?? 0) > 2 || w.sol.some((s) => s.mL >= 1 && avstandXZ(s.pos, p) < 0.08); if (!under && !(o.mix.volume > 0.3)) return;
  skje(w, o, { slag: 'eksplosjon', arsak: 'termitt-vann', kJ, styrke: styrkeAv(0.15 * kJ), farge: '#fff0c8', glass: 'knuser', biter: { sub: 'Fe', antall: Math.round(klem(4 + kJ / 6, 4, 16)) }, tall: { under: under ? 1 : 0 } });
}

/**
 * Støtkoking: væska i et ganske fullt rør koker i ro over en sterk flamme. Den blir varmere enn kokepunktet før den første bobla kommer, og da
 * skyves alt ut. Kokesteiner hindrer det. Å bevege røret i flammen hjelper, men ikke når det er for fullt. Fire sekunder og en tredels rør er anslag.
 */
function stotkok(w: World, o: Beholder, dt: number): void {
  if (!erRor(o)) return;
  const r = w.rt(o.id), m = o.mix, V = m.volume, fyll = V / Math.max(1, randvolum(o)), stein = m.state.solids.some((l) => l.mol > 1e-6 && (l.sub === 'SiO2' || l.form === 'biter' || l.form === 'krystaller' || l.form === 'strimmel'));
  const koker = V > 5 && fyll > (r.stir < 0.1 ? 0.33 : 0.4) && r.stir < 0.5 && !stein && r.heatW > 60 && r.flameT !== undefined && m.rt.bobleKilde === 'koking' && m.rt.bobler > 1;
  r.mem.stot = koker ? (r.mem.stot ?? 0) + dt : 0;
  if (r.mem.stot < 4) return;
  r.mem.stot = -30; const ut = 0.6 * V, E = 0.5 * VANNDAMP * 0.4;
  skje(w, o, { slag: 'utbrudd', arsak: 'stotkoking', kJ: 2.6 * 0.4, styrke: Math.max(0.12, styrkeAv(E)), ut_mL: ut, glass: 'holder', tall: { pst: Math.round(100 * fyll), C: Math.round(m.state.T - 273.15) }, sted: apning(w, o).pos });
}

export function stegUhell(w: World, dt: number): void {
  stegBiter(w);
  for (const o of w.beholdere()) if (!o.state.knust) { termitt(w, o); stotkok(w, o, dt); }
}
