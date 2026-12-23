/**
 * Generell redoksmotor. Setter sammen alle par av halvreaksjoner som finnes i blandingen, avgjør retningen med Nernst
 * og gir en hastighet: homogent k·V·[ox][red], heterogent k·A·[ox]. Leddet (1 − Q/K) sørger for at reaksjonen stopper
 * ved likevekt. Spesielle tilfeller ligger som kuraterte KineticReaction i data/reactions.
 */
import type { KineticReaction, Ref, RateCtx, RedoxCouple } from './types.ts';
import { BARE_LISTET, COUPLES as STANDARDPAR, FARTSLOV, PARFAKTOR } from './data/redox.ts';
import { forkort, lagLigning, parNavn, tall } from './ligning.ts';

export interface RedoksRate {
  id: string;
  /** [oksidasjonsmidlets par, reduksjonsmidlets par] */
  par: [string, string];
  stoich: Record<Ref, number>;
  /** mol/s for hele blandingen */
  rate: number;
  ligning: string;
  navn: string;
  observasjon: string;
  forklaring: string;
  effekter?: KineticReaction['effekter'];
  /** Det fargede stoffet observasjonen handler om. Meldes først når fargen synes gjennom glasset. */
  synlig?: Ref;
  /** Ingenting å se, lukte eller kjenne: meldes ikke. */
  usynlig?: boolean;
  /** Skiller meldingen om at fargen blir svakere, fra den om at den blir borte. */
  nokkel?: string;
  /** Cellespenning for reaksjonen under gjeldende forhold, V. */
  dE: number;
}
export interface RedoksDb { couples?: RedoxCouple[] }

const R = 8.314462, F = 96485.332;
/** Minste konsentrasjon som brukes i Nernst for produkter som ikke finnes ennå. */
const SPOR = 1e-7;
/** Hastighetskonstant når begge er helt villige: L/(mol·s) i løsning, mol/(cm²·s·M) på en metallflate (diffusjonskontroll). */
const K_HOM = 1000, K_FLATE = 4e-6;

/** Reduksjon til Cu(I) er bare aktuelt med kobbermetall; uedlere metaller går rett til Cu. */
const KOBBER1 = new Set(['Cu+2/Cu+', 'Cu+2/CuI', 'Cu+2/CuCl']);

const erLoest = (r: Ref) => r.startsWith('aq:');
const erProton = (r: Ref) => r === 'aq:H+';

/** Elektronoverføringer per formelenhet slått sammen: ox-paret går mot høyre, red-paret mot venstre. */
export function kombiner(ox: RedoxCouple, red: RedoxCouple): { stoich: Record<Ref, number>; n: number } {
  const g = (a: number, b: number): number => (b ? g(b, a % b) : a);
  const n = (ox.n * red.n) / g(ox.n, red.n), a = n / ox.n, b = n / red.n;
  const st: Record<Ref, number> = {};
  const legg = (d: Record<Ref, number>, f: number) => { for (const r in d) st[r] = (st[r] ?? 0) + d[r] * f; };
  // Metallet som oksideres, skrives først: Zn(s) + Cu²⁺(aq) → Zn²⁺(aq) + Cu(s)
  const metall = Object.keys(red.red).some((r) => r.startsWith('s:'));
  if (metall) { legg(red.red, -b); legg(red.ox, b); }
  legg(ox.ox, -a); legg(ox.red, a);
  if (!metall) { legg(red.red, -b); legg(red.ox, b); }
  const kort = forkort(st);
  const foerste = Object.keys(kort)[0];
  return { stoich: kort, n: foerste ? (n * kort[foerste]) / st[foerste] : n };
}

/** Reduksjonspotensial etter Nernst med gjeldende konsentrasjoner. */
export function nernst(c: RedoxCouple, conc: (r: Ref) => number, T: number, pH?: number): number {
  let lnQ = 0;
  const ln = (r: Ref) => (r === 'H2O' || r.startsWith('s:') ? 0 : erProton(r) && pH !== undefined ? -2.302585 * pH : Math.log(Math.max(conc(r), SPOR)));
  for (const r in c.red) lnQ += c.red[r] * ln(r);
  for (const r in c.ox) lnQ -= c.ox[r] * ln(r);
  return c.E0 - ((R * T) / (c.n * F)) * lnQ;
}

/** Myk pH-port for par med eget pH-område. */
function pHport(c: RedoxCouple, pH: number): number {
  if (!c.pH) return 1;
  const s = (x: number) => 1 / (1 + Math.exp(-x / 0.12));
  const f = s(pH - c.pH[0]) * s(c.pH[1] - pH);
  return f < 1e-4 ? 0 : f;
}

/** Metaller dekket av oksid eller tungtløselig salt reagerer ikke før laget er borte. */
export function passivering(metall: string, x: Pick<RateCtx, 'c' | 'n' | 'V' | 'pH'>): number {
  switch (metall) {
    // Al₂O₃ løses av klorid (groptæring), sterk syre og sterk base.
    case 'Al': return Math.min(1, x.c('aq:Cl-') / 0.3 + Math.max(0, x.pH - 11) / 2 + 1e-4);
    case 'Cr': return Math.min(1, x.c('aq:Cl-') * Math.pow(10, -x.pH) + 1e-5);
    // PbSO₄ og PbCl₂ legger seg som et tett lag.
    case 'Pb': return 1 / (1 + 200 * x.c('aq:SO4-2') + 5 * x.c('aq:Cl-'));
    // Nikkel dekkes av et tett oksidlag i løsninger uten klorid. Derfor løses det nesten ikke i et kobbersulfatbad.
    case 'Ni': return Math.min(1, 1e-3 + x.c('aq:Cl-') / 0.3);
    // HNO₃ konsentrert passiverer jern.
    case 'Fe': return x.n('aq:NO3-') > 8 * x.V && x.pH < 0 ? 1e-3 : 1;
    default: return 1;
  }
}

/** I sur løsning er krom(VI) dikromat: 2CrO₄²⁻ + 2H⁺ → Cr₂O₇²⁻ + H₂O. */
function medDikromat(st: Record<Ref, number>): string | undefined {
  const nu = st['aq:CrO4-2'];
  if (!(nu < 0)) return undefined;
  const ut: Record<Ref, number> = {};
  for (const r in st) if (r === 'aq:CrO4-2') ut['aq:Cr2O7-2'] = nu; else ut[r] = 2 * st[r];
  ut['aq:H+'] = (ut['aq:H+'] ?? 0) - 2 * nu; ut.H2O = (ut.H2O ?? 0) + nu;
  return lagLigning(forkort(ut));
}

interface Forhand { stoich: Record<Ref, number>; n: number; id: string; ligning: string; basisk: string; dikromat?: string; metall?: string; avsatt?: string; fast?: string }
const lager = new WeakMap<RedoxCouple, WeakMap<RedoxCouple, Forhand>>();

function forbered(a: RedoxCouple, b: RedoxCouple): Forhand {
  let m = lager.get(a);
  if (!m) lager.set(a, (m = new WeakMap()));
  let f = m.get(b);
  if (!f) {
    const { stoich, n } = kombiner(a, b);
    const fr = Object.keys(b.red).find((r) => r.startsWith('s:')), fo = Object.keys(a.ox).find((r) => r.startsWith('s:'));
    const av = Object.keys(a.red).find((r) => r.startsWith('s:'));
    f = {
      stoich, n, id: `redoks:${a.id}|${b.id}`, ligning: lagLigning(stoich), basisk: lagLigning(stoich, { basisk: true }),
      dikromat: medDikromat(stoich), metall: fr?.slice(2), fast: (fr ?? fo)?.slice(2), avsatt: av?.slice(2),
    };
    m.set(b, f);
  }
  return f;
}

const NAVN: Record<string, string> = {
  'Mg': 'magnesium', 'Al': 'aluminium', 'Zn': 'sink', 'Fe': 'jern', 'Cu': 'kobber', 'Ag': 'sølv', 'Pb': 'bly', 'Sn': 'tinn', 'Ni': 'nikkel', 'Co': 'kobolt', 'Mn': 'mangan', 'Cd': 'kadmium',
  'Cr': 'krom', 'Hg': 'kvikksølv', 'Bi': 'vismut', 'V': 'vanadium', 'Li': 'litium', 'Na': 'natrium', 'K': 'kalium', 'Ca': 'kalsium', 'Ba': 'barium', 'Sr': 'strontium', 'Cs': 'cesium', 'Rb': 'rubidium',
  'Cl2': 'klor', 'Cl-': 'kloridioner', 'Br2': 'brom', 'Br-': 'bromidioner', 'I2': 'jod', 'I-': 'jodidioner', 'MnO4-': 'permanganationer', 'MnO4-2': 'manganationer', 'MnO2': 'mangan(IV)oksid', 'CrO4-2': 'krom(VI)',
  'Fe+3': 'jern(III)ioner', 'Fe+2': 'jern(II)ioner', 'Cu+2': 'kobber(II)ioner', 'Cu+': 'kobber(I)ioner', 'Sn+2': 'tinn(II)ioner', 'Sn+4': 'tinn(IV)ioner', 'H2O2': 'hydrogenperoksid', 'O2': 'oksygen',
  'S2O3-2': 'tiosulfationer', 'SO3-2': 'sulfittioner', 'S2O8-2': 'peroksodisulfationer', 'ClO-': 'hypoklorittioner', 'ClO3-': 'klorationer', 'BrO3-': 'bromationer', 'IO3-': 'jodationer', 'askorbat-': 'askorbinsyre',
  'NO2-': 'nitrittioner', 'S-2': 'sulfid', 'C2O4-2': 'oksalat', 'HCOO-': 'metansyre', 'VO2+': 'vanadium(V)', 'VO+2': 'vanadium(IV)', 'V+3': 'vanadium(III)', 'V+2': 'vanadium(II)', 'Ag+': 'sølvioner',
  'Pb+2': 'blyioner', 'Ni+2': 'nikkelioner', 'Co+2': 'koboltioner', 'Co+3': 'kobolt(III)ioner', 'Zn+2': 'sinkioner', 'Cd+2': 'kadmiumioner', 'Hg+2': 'kvikksølvioner', 'Bi+3': 'vismutioner', 'Mn+2': 'manganioner',
  'AuCl4-': 'gull(III)', Au: 'gull', 'Hg2+2': 'kvikksølv(I)ioner', Hg2Cl2: 'kvikksølv(I)klorid', 'BrO-': 'hypobromittioner',
  'Fe(CN)6-3': 'heksacyanoferrat(III)', 'Fe(CN)6-4': 'heksacyanoferrat(II)', 'AgCl': 'sølvklorid', 'PbO2': 'bly(IV)oksid', 'PbSO4': 'blysulfat', 'CuI': 'kobber(I)jodid', 'CuCl': 'kobber(I)klorid', 'S': 'svovel',
  'dehydroaskorbinsyre': 'dehydroaskorbinsyre', 'S4O6-2': 'tetrationationer', 'Br3-': 'tribromidioner', 'SO4-2': 'sulfationer', 'NO3-': 'nitrationer',
};
/** Hva man ser når oksidasjonsmiddelet brukes opp, eller når et farget produkt dannes. */
const SER_OX: Record<string, string> = {
  'MnO4-': 'Den fiolette fargen forsvinner.', 'CrO4-2': 'Løsningen går fra oransje til grønn.', 'I2': 'Den brune jodfargen blekner og forsvinner.', 'Br2': 'Den oransje bromfargen forsvinner.',
  'Fe+3': 'Den gule fargen fra jern(III) blekner.', 'MnO2': 'Det brunsvarte pulveret løses.', 'VO2+': 'Løsningen går fra gul mot blå.', 'VO+2': 'Løsningen går fra blå mot grønn.', 'V+3': 'Løsningen går fra grønn mot fiolett.',
  'Cl2': 'Den svakt gulgrønne fargen og klorlukten forsvinner.', 'ClO-': 'Den svakt gule fargen og klorlukten blir borte.',
};
const SER_RED: Record<string, string> = { 'I-': 'Løsningen blir gulbrun av jod.', 'Br-': 'Løsningen blir gul til oransje av brom.', 'Fe+2': 'Løsningen blir gul av jern(III).' };
/** Teksten handler om fargen på disse stoffene, og gjelder først når det er nok av dem til at den synes. */
const SYNLIG = new Set(['MnO4-', 'MnO4-2', 'CrO4-2', 'I2', 'Br2', 'Fe+3', 'VO2+', 'VO+2', 'V+3']);
const BLIR: Record<string, string> = { 'I-': 'I2', 'Br-': 'Br2', 'Fe+2': 'Fe+3' };
/** Hele par der fargene ikke følger av ett av stoffene alene. */
const SER_PAR: Record<string, string> = {
  'AuCl4-/Au': 'Gulfargen forsvinner, og det felles brunt, finfordelt gull.', 'Hg+2/Hg2+2': 'Det dannes hvitt kvikksølv(I)klorid.', 'Hg2Cl2/Hg': 'Det hvite bunnfallet blir grått av finfordelt kvikksølv.',
  'MnO4-/MnO4-2': 'Løsningen går fra fiolett til grønn.', 'MnO4-/MnO2': 'Den fiolette fargen forsvinner, og det dannes brunt mangan(IV)oksid.', 'MnO4-2/MnO2': 'Den grønne fargen forsvinner, og det dannes brunt mangan(IV)oksid.',
  'Cu+2/CuI': 'Løsningen blir brun av jod, og det dannes et hvitt bunnfall av kobber(I)jodid.', 'Cu+2/CuCl': 'Det dannes et hvitt bunnfall av kobber(I)klorid.',
};
/** Når det er for lite av reduksjonsmiddelet til å bruke opp det fargede stoffet, blir fargen bare svakere. */
const DELVIS: Record<string, string> = {
  [SER_OX['MnO4-']]: 'Den fiolette fargen blir svakere.', [SER_OX['CrO4-2']]: 'Løsningen går fra oransje mot grønn.', [SER_OX.I2]: 'Den brune jodfargen blir lysere.', [SER_OX.Br2]: 'Den oransje bromfargen blir svakere.',
  [SER_OX.Cl2]: 'Den svakt gulgrønne fargen og klorlukten blir svakere.', [SER_OX['ClO-']]: 'Klorlukten blir svakere.', [SER_OX['Fe+3']]: SER_OX['Fe+3'], [SER_OX['VO2+']]: SER_OX['VO2+'], [SER_OX['VO+2']]: SER_OX['VO+2'], [SER_OX['V+3']]: SER_OX['V+3'],
  [SER_PAR['AuCl4-/Au']]: 'Gulfargen blir svakere, og det felles brunt, finfordelt gull.', [SER_PAR['MnO4-/MnO4-2']]: 'Løsningen går fra fiolett mot grønn.',
  [SER_PAR['MnO4-/MnO2']]: 'Den fiolette fargen blir svakere, og det dannes brunt mangan(IV)oksid.', [SER_PAR['MnO4-2/MnO2']]: 'Den grønne fargen blir svakere, og det dannes brunt mangan(IV)oksid.',
};
/** Med stivelse eller tiocyanat i glasset er det komplekset man ser, ikke jodet eller jern(III)ionet. */
const FARGE_MED: Record<string, [Ref, string]> = {
  [SER_RED['I-']]: ['aq:stivelse', 'Jodet som dannes, farger stivelsen blåsvart.'], [SER_OX.I2]: ['aq:stivelse', 'Blåfargen av jod og stivelse forsvinner.'], [DELVIS[SER_OX.I2]]: ['aq:stivelse', 'Blåfargen av jod og stivelse blir svakere.'],
  [SER_PAR['Cu+2/CuI']]: ['aq:stivelse', 'Jodet som dannes, farger stivelsen blåsvart, og det felles hvitt kobber(I)jodid.'],
  [SER_RED['Fe+2']]: ['aq:SCN-', 'Løsningen blir rød av jern(III) og tiocyanat.'], [SER_OX['Fe+3']]: ['aq:SCN-', 'Rødfargen av jern(III) og tiocyanat blekner.'],
};
function serPar(par: string, oxN: string, redN: string): string | undefined {
  if (par === 'Cu+2/CuI' && redN !== 'I-') return 'Det dannes et hvitt bunnfall av kobber(I)jodid.';
  if (SER_PAR[par]) return SER_PAR[par];
  // Permanganat og dikromat farger mer enn det som dannes av jern(II).
  if ((oxN === 'MnO4-' || oxN === 'CrO4-2') && redN === 'Fe+2') return SER_OX[oxN];
  if (redN === 'S-2') return `${SER_OX[oxN] ? SER_OX[oxN] + ' ' : ''}Løsningen blir blakk og gulhvit av svovel.`;
  return SER_RED[redN] ?? SER_OX[oxN];
}
const BELEGG: Record<string, string> = { Cu: 'Det legger seg et rødbrunt belegg av kobber', Ag: 'Det vokser grå, glitrende nåler av sølv', Pb: 'Det vokser grå blader av bly', Sn: 'Det vokser blanke nåler av tinn', Zn: 'Det legger seg et grått belegg av sink', Au: 'Det legger seg et brunt til gullfarget belegg av gull' };
const hoved = (d: Record<Ref, number>) => { const r = Object.keys(d).find((k) => !erProton(k) && k !== 'H2O')!; return r.slice(r.indexOf(':') + 1); };
const kap = (s: string) => s[0].toUpperCase() + s.slice(1);
const nf = (id: string) => NAVN[id] ?? id;

/**
 * Hvor langt reaksjonen kan gå (mol omganger) før den er i likevekt eller tom, med protonene holdt konstant (bufret).
 * lnK er ln(K/Q) nå. Hindrer at et langt tidssteg skyter over når reaksjonen er rask og reversibel.
 */
export function omfangTilLikevekt(st: Record<Ref, number>, lnK: number, x: RateCtx, tomt: number): number {
  const refs = Object.keys(st).filter((r) => (erLoest(r) && !erProton(r) && r !== 'aq:OH-') || r.startsWith('g:'));
  const gass = refs.find((r) => r.startsWith('g:') && x.n(r) > 1e-9);
  /** Konsentrasjon (eller partialtrykk) per mol, også for stoffer som ikke finnes ennå. */
  const perMol = (r: Ref) => { const n = x.n(r); return n > SPOR * x.V && n > 1e-12 ? x.c(r) / n : r.startsWith('g:') ? (gass ? x.c(gass) / x.n(gass) : 0) : 1 / Math.max(x.V, 1e-9); };
  const del = refs.map((r) => ({ nu: st[r], n0: Math.max(x.n(r), 0), k: perMol(r), c0: Math.max(x.c(r), SPOR) }));
  const f = (xi: number) => {
    let d = 0;
    for (const q of del) d += q.nu * (Math.log(Math.max(q.k * Math.max(q.n0 + q.nu * xi, 0), SPOR)) - Math.log(q.c0));
    return d - lnK;
  };
  let lo = 0, hi = tomt;
  if (f(hi) < 0) return hi;
  for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (f(m) < 0) lo = m; else hi = m; }
  return lo;
}

/** Komplekser som sitter så hardt at bare de frie ionene reagerer. */
const TREGE: Record<Ref, Ref[]> = { 'aq:Cu+': ['aq:CuS2O3-', 'aq:Cu(S2O3)2-3', 'aq:Cu(S2O3)3-5', 'aq:Cu(CN)2-', 'aq:Cu(CN)4-3'] };

/** Alle redoksreaksjoner som går av seg selv i blandingen akkurat nå, med hastighet i mol/s. */
export function redoksRater(x: RateCtx, db?: RedoksDb): RedoksRate[] {
  if (x.pH === 7 && x.V > 1e-7) { const h = x.c('aq:H+'); if (h > 1e-6) x = { ...x, pH: -Math.log10(h) }; } // uten vann er pH udefinert
  const par = db?.couples?.length ? db.couples : STANDARDPAR;
  const V = x.V;
  if (V < 1e-7) return [];
  const mc = new Map<Ref, number>();
  /** Fri konsentrasjon; komplekser teller med 20 % i hastigheten fordi de også reagerer, bare langsommere. */
  const c = (r: Ref) => { let v = mc.get(r); if (v === undefined) mc.set(r, (v = x.c(r))); return v; };
  const cr = (r: Ref) => { const fri = c(r); if (!erLoest(r)) return fri; let b = x.n(r) / V - fri; if (TREGE[r] && b > 0) for (const k of TREGE[r]) b -= x.c(k); return fri + 0.2 * Math.max(0, b); };
  const finnes = (d: Record<Ref, number>) => {
    for (const r in d) if (r !== 'H2O' && !erProton(r) && (r.startsWith('s:') ? x.area(r.slice(2)) <= 0 : x.n(r) <= 1e-12)) return false;
    return true;
  };
  const oks = par.filter((p) => p.kOx > 0 && p.id !== 'H+/H2' && finnes(p.ox));
  if (!oks.length) return [];
  const reds = par.filter((p) => p.kRed > 0 && finnes(p.red));
  if (!reds.length) return [];
  const E = new Map<RedoxCouple, number>();
  const e = (p: RedoxCouple) => { let v = E.get(p); if (v === undefined) E.set(p, (v = nernst(p, c, x.T, x.pH))); return v; };
  const cH = Math.pow(10, -x.pH), ut: RedoksRate[] = [];
  // I konsentrert svovelsyre er det nesten ikke fritt vann, og da er SO₂ for svakt til å redusere halogenene. Tvert imot oksiderer syra bromid og jodid.
  const kons = x.pH < 1 && x.n('aq:SO4-2') > 9 * V;

  for (const a of oks) {
    const portA = pHport(a, x.pH) * (a.syre ? cH / (cH + a.syre) : 1);
    if (portA < 1e-6) continue;
    for (const b of reds) {
      if (a === b || (kons && b.id === 'SO4-2/SO3-2' && (a.id === 'Br2/Br-' || a.id === 'I2/I-'))) continue;
      const f = forbered(a, b);
      if (!f.id || !Object.keys(f.stoich).length) continue;
      const noekkel = `${a.id}|${b.id}`;
      const kv = PARFAKTOR[noekkel] ?? (BARE_LISTET.has(a.id) && !f.metall ? 0 : a.kOx * b.kRed);
      // Fritt Cu⁺ er ustabilt i vann, så kobbermetall går rett til Cu²⁺ (kloridkompleksene har egne par).
      if (b.id === 'Cu+/Cu') continue;
      if (kv <= 0 || (f.metall && f.metall !== 'Cu' && KOBBER1.has(a.id))) continue;
      const portB = b.pH ? pHport(b, x.pH) : 1;
      if (portB <= 0) continue;
      const dE = e(a) - e(b);
      if (dE <= 1e-4) continue;
      const driv = 1 - Math.exp(-Math.min(50, (F * dE) / (R * x.T)));
      let rate: number;
      const cA = Object.keys(a.ox).filter((r) => !erProton(r) && r !== 'H2O'), cB = Object.keys(b.red).filter((r) => !erProton(r) && r !== 'H2O');
      if (f.fast) {
        const loest = [...cA, ...cB].filter(erLoest);
        if (!loest.length) continue; // to faste stoffer
        const cm = Math.min(...loest.map(cr));
        // Rundt små korn er diffusjonslaget ikke tykkere enn kornet: k = D/r, med r = 3/(flate per volum) og rundt 8 cm³/mol i et metall.
        // Det hjelper bare når det er diffusjonen som bremser, altså når begge er villige.
        const A = x.area(f.fast), kf = f.metall && !f.avsatt && kv > 0.05 ? K_FLATE + (Math.hypot(K_FLATE, (1e-8 * A) / (24 * x.n('s:' + f.fast))) - K_FLATE) * Math.min(1, kv * kv) : K_FLATE;
        rate = kf * kv * A * cm * (0.4 + 0.6 * x.stir) * x.arr(18);
        if (f.metall) {
          rate *= passivering(f.metall, x);
          // Offeranode: sink eller magnesium i kontakt med jernet gir fra seg elektronene i stedet.
          if (f.metall === 'Fe' && a.id === 'Fe(CN)6-3/-4' && (x.n('s:Zn') > 0 || x.n('s:Mg') > 0)) rate *= 0.02;
          // Kobberoverflaten på jern/sink er porøs: beskytter litt etter hvert, men stopper ikke reaksjonen.
          if (f.avsatt) rate /= 1 + x.n('s:' + f.avsatt) / (3e-5 * Math.max(x.area(f.metall), 0.01)) * 0.1;
        }
      } else {
        const c1 = Math.min(...cA.map(cr)), c2 = Math.min(...cB.map(cr));
        rate = K_HOM * kv * V * c1 * c2 * x.arr(35);
      }
      rate *= driv * portA * portB * ((FARTSLOV[noekkel] ?? FARTSLOV[a.id])?.(cH) ?? 1);
      if (!(rate > 1e-14)) continue;

      let tomt = Infinity;
      for (const r in f.stoich) if (f.stoich[r] < 0 && !erProton(r) && r !== 'H2O') tomt = Math.min(tomt, x.n(r) / -f.stoich[r]);
      if (!(tomt > 0)) continue;
      const dt = Math.max(x.dt, 1e-6);
      let tak = tomt;
      if (dE < 0.35) {
        let loest = Infinity;
        for (const r in f.stoich) if (f.stoich[r] < 0 && erLoest(r) && !erProton(r)) loest = Math.min(loest, x.n(r) / -f.stoich[r]);
        const omf = omfangTilLikevekt(f.stoich, (f.n * F * dE) / (R * x.T), x, tomt);
        // Likevekt praktisk talt helt til venstre: sporomsetningen er usynlig og skal ikke stå i loggen.
        if (omf < 0.02 * Math.min(loest, tomt)) continue;
        tak = 0.6 * omf; // under dette ville to par nær likevekt svinge fram og tilbake
      }
      rate = Math.min(rate, tak / dt);
      if (!(rate > 0)) continue;

      const oxN = hoved(a.ox), redN = hoved(b.red), belegg = f.metall && f.avsatt;
      const farget = f.metall ? undefined : SER_PAR[a.id] ? oxN : (oxN === 'MnO4-' || oxN === 'CrO4-2') && redN === 'Fe+2' ? oxN : BLIR[redN] ?? oxN;
      let ser = f.metall ? undefined : serPar(a.id, oxN, redN), nok = Infinity, delvis = false;
      if (ser && DELVIS[ser]) {
        const andel = (d: Record<Ref, number>) => { let v = Infinity; for (const r in d) if (!erProton(r) && r !== 'H2O' && f.stoich[r] < 0) v = Math.min(v, x.n(r) / -f.stoich[r]); return v; };
        // Er det permanganat igjen, går reduksjonsmiddelet dit og ikke til manganatet.
        nok = andel(b.red) / (andel(a.ox) + (oxN === 'MnO4-2' ? x.n('aq:MnO4-') : 0));
        if (nok < 0.97) { delvis = DELVIS[ser] !== ser; ser = DELVIS[ser]; }
      }
      const rust = ser === SER_RED['Fe+2'] && x.n('s:Fe(OH)3') > 1e-6; if (ser === SER_RED['Fe+2'] && x.pH > 4) ser = 'Blandingen blir rustbrun av jern(III)hydroksid.';
      const med = ser ? FARGE_MED[ser] : undefined; if (med && x.n(med[0]) > 1e-6) ser = med[1];
      // Tabellverdiene (E°) kan elevene slå opp. De forklarer reaksjonen så lenge konsentrasjonene ikke har snudd rekkefølgen.
      const tabell = a.E0 > b.E0, E0 = tabell ? 'E° = ' : '';
      ut.push({
        id: f.id, par: [a.id, b.id], stoich: f.stoich, rate, dE, ligning: x.pH < 6 && f.dikromat ? f.dikromat : x.pH > (f.stoich['aq:H+'] < 0 ? 6 : 9) ? f.basisk : f.ligning,
        // Er det samme stoff som oksideres og reduseres, disproporsjonerer det (2Cu⁺ → Cu + Cu²⁺).
        navn: oxN === redN ? `${kap(nf(redN))} disproporsjonerer` : `${kap(nf(redN))} oksideres av ${nf(oxN)}`,
        // Legger metallet seg på korn av seg selv, er det ikke et belegg, bare mer av det samme.
        observasjon: belegg && f.avsatt === f.metall ? `Det dannes mer ${nf(f.avsatt!)}.`
          : belegg ? `${BELEGG[f.avsatt!] ?? `Det legger seg et belegg av ${nf(f.avsatt!)}`} på overflaten av ${nf(f.metall!)}.`
          : f.metall ? (/^V/.test(oxN) ? SER_OX[oxN] : `${kap(nf(f.metall))} løses langsomt opp.`) : ser ?? (f.avsatt ? `Det dannes ${nf(f.avsatt)}.` : 'Det skjer en reaksjon, men fargen endrer seg ikke.'),
        // Løst oksygen fra lufta tar stoffet langsomt og uten at noen ser det. Et snev av et mellomprodukt som oksideres uten farge, er heller ikke noe å melde.
        usynlig: (!f.metall && !f.avsatt && !ser && (a.id === 'O2/H2O' || tomt < 1e-3 * V)) || nok < 0.15 || rust || (a.id === 'Hg2Cl2/Hg' && x.n('s:Hg') < 0.3 * x.n('s:Hg2Cl2')) || (a.id === 'MnO4-2/MnO2' && x.n('s:MnO2') < 0.3 * x.n('aq:MnO4-2')),
        nokkel: delvis ? f.id + ':delvis' : undefined,
        forklaring: `${kap(nf(oxN))} har høyere reduksjonspotensial (${E0}${tall(tabell ? a.E0 : e(a), 2)} V) enn paret ${parNavn(b.id)} (${E0}${tall(tabell ? b.E0 : e(b), 2)} V)${tabell ? '' : ' ved konsentrasjonene i glasset'} `
          + `og tar elektroner fra ${nf(redN)}. ${kap(nf(redN))} oksideres, ${nf(oxN)} reduseres.`,
        synlig: farget && SYNLIG.has(farget) ? `aq:${farget}` : undefined,
        effekter: belegg ? { paa: f.metall, form: 'belegg' } : f.avsatt ? { form: 'bunnfall' } : undefined,
      });
    }
  }
  return ut;
}
