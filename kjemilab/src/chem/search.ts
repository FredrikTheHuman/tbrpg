/**
 * Søk i stofflista på norsk trivialnavn, systematisk navn, engelsk navn, formel og CAS-nummer.
 * Tåler skrivefeil, æøå uten norsk tastatur, bøyning, bindestreker og oksidasjonstall skrevet på alle vanlige måter.
 */
import type { Klasse, Substance, SubstanceId } from './types.ts';
import { SUBSTANCES } from './registry.ts';
import { atomer, penFormel, tolkFormel } from './formula.ts';

export interface Treff {
  stoff: Substance;
  /** Navnet eller formelen som traff, når det ikke er hovednavnet: 'blåstein', 'NaOH'. */
  via?: string;
  /** 1000 og oppover er eksakt treff, under 600 er gjetning. */
  poeng: number;
  /** Poengene uten tillegget for vanlige stoffer. Dette sier hvor likt ordet er; under 860 er det en gjetning. */
  likhet: number;
}
export interface SokValg { klasser?: Klasse[]; maks?: number; /** Ta med stoffer som ikke står i skapet. */ alle?: boolean }

const ROMER: Record<string, number> = { i: 1, ii: 2, iii: 3, iv: 4, v: 5, vi: 6, vii: 7, viii: 8 };
const TALLORD = ['', 'mono', 'di', 'tri', 'tetra', 'penta', 'heksa', 'hepta', 'okta', 'nona', 'deka', 'undeka', 'dodeka'];
const HYDRAT = /-?(?:hemi|mono|di|tri|tetra|penta|heksa|hepta|okta|nona|deka|dodeka|oktadeka)hydrat$/;

const normalisert = new Map<string, string>();
/** 'Kobber(II)sulfat-pentahydrat', 'kobber 2+ sulfat x 5H2O' → 'kobber2sulfatpentahydrat'. */
export function normaliser(s: string): string {
  let n = normalisert.get(s); if (n === undefined) { if (normalisert.size > 5000) normalisert.clear(); normalisert.set(s, n = regnNormal(s)); }
  return n;
}
function regnNormal(s: string): string {
  return s.normalize('NFKC')
    .replace(/([a-zæøå])[\s-]*(I{1,3}|IV|V|VI{1,2})(?=[\s-]|[a-zæøå]|$)/g, (_, a, r) => a + ROMER[r.toLowerCase()])
    .toLowerCase()
    .replace(/\(\s*(viii|vii|vi|iv|v|i{1,3})\s*\)/g, (_, r) => String(ROMER[r]))
    .replace(/([a-zæøå])[\s-]+(iii|ii|iv)(?=[\s-])/g, (_, a, r) => a + ROMER[r])
    .replace(/[\s·.*x,-]*\(?(\d{1,2})\s*(?:h2o|-?hydrat|vann)\)?$/, (m, n) => (TALLORD[+n] ? TALLORD[+n] + 'hydrat' : m))
    .replace(/æ|ä/g, 'ae').replace(/ø|ö/g, 'o').replace(/å/g, 'a').replace(/é|è|ê/g, 'e').replace(/α/g, 'alfa').replace(/β/g, 'beta')
    .replace(/[^a-z0-9]/g, '').replace(/aa/g, 'a').replace(/oe/g, 'o');
}

/** Grov lydskrift, slik at engelsk og eldre stavemåte treffer: 'phenolphthalein' og 'fenolftalein' blir like. */
const lyd = (n: string): string => n
  .replace(/ph/g, 'f').replace(/th/g, 't').replace(/ch|ck|qu|q/g, 'k').replace(/c(?=[eiy])/g, 's').replace(/c/g, 'k')
  .replace(/z/g, 's').replace(/x/g, 'ks').replace(/w/g, 'v').replace(/y/g, 'i').replace(/j(?=[^aeiou]|$)/g, 'i')
  .replace(/(.)\1+/g, '$1').replace(/e$/, '');

/** Damerau–Levenshtein (ombytte av nabobokstaver teller som én feil). Returnerer maks + 1 når avstanden er større. */
export function avstand(a: string, b: string, maks: number): number {
  const n = a.length, m = b.length;
  if (Math.abs(n - m) > maks || m >= BUF) return maks + 1;
  let p2 = R[0], p = R[1], r = R[2];
  for (let j = 0; j <= m; j++) p[j] = j;
  for (let i = 1; i <= n; i++) {
    let min = r[0] = i;
    const c = a.charCodeAt(i - 1), c1 = i > 1 ? a.charCodeAt(i - 2) : -1;
    for (let j = 1; j <= m; j++) {
      const d = b.charCodeAt(j - 1);
      let v = Math.min(p[j] + 1, r[j - 1] + 1, p[j - 1] + (c === d ? 0 : 1));
      if (j > 1 && c1 === d && c === b.charCodeAt(j - 2)) v = Math.min(v, p2[j - 2] + 1);
      r[j] = v; if (v < min) min = v;
    }
    if (min > maks) return maks + 1;
    const x = p2; p2 = p; p = r; r = x;
  }
  return p[m];
}
const BUF = 128, R = [new Uint8Array(BUF), new Uint8Array(BUF), new Uint8Array(BUF)];

/** Hvilke bokstaver som finnes i ordet, som bit. En bokstav som mangler i det andre ordet, er minst én feil. */
export const maske = (n: string): number => { let m = 0; for (let i = 0; i < n.length; i++) { const c = n.charCodeAt(i); m |= 1 << (c < 58 ? 27 + (c % 4) : c - 97); } return m; };
export const biter = (x: number): number => { x -= (x >>> 1) & 0x55555555; x = (x & 0x33333333) + ((x >>> 2) & 0x33333333); return Math.imul((x + (x >>> 4)) & 0x0f0f0f0f, 0x01010101) >>> 24; };

/** Det man oftest mener. Avgjør rekkefølgen når flere stoffer passer like godt. */
const VANLIG: Record<SubstanceId, number> = Object.fromEntries((
  [[30, 'H2O NaCl HCl NaOH CuSO4_5H2O H2SO4 NH3 Zn Mg Cu Fe etanol eddik fenolftalein bromtymolblatt CaCO3 NaHCO3 KMnO4 H2O2 glukose sakkarose stivelse etansyre'],
    [22, 'HNO3 KOH AgNO3 KI I2 CaCl2 CO2 O2 H2 MnO2 Na2CO3 KCl KNO3 FeSO4_7H2O FeCl3_6H2O BaCl2_2H2O Pb(NO3)2 Ca(OH)2 kalkvann CuO S C Na K Al propanon universalindikator rodkalsaft klorin askorbinsyre sitronsyre_H2O oksalsyre_2H2O MgSO4_7H2O Na2S2O3_5H2O CoCl2_6H2O NH4Cl heptan metyloransje'],
    [14, 'NaClO Na2SO4 K2CrO4 K2Cr2O7 KSCN Zn(NO3)2_6H2O ZnSO4_7H2O AlCl3_6H2O NiSO4_6H2O Cu(NO3)2_3H2O MgCl2_6H2O SrCl2_6H2O LiCl KBr Na2CO3_10H2O Fe2O3 NH4NO3 H3PO4 propan-2-ol propan-1-ol butan-1-ol etyletanoat metansyre salisylsyre acetylsalisylsyre metylrodt metylenblatt CH3COONa_3H2O solsikkeolje oppvaskmiddel lakmus stivelseslosning Na2H2EDTA_2H2O gjaer'],
    [7, 'metanol heksan sykloheksan sykloheksen glyserol benzosyre fruktose laktose melk cola sitronsaft Pb Ag Sn CaO MgO ZnO CuSO4 FeCl3 CuCl2_2H2O CuCl2 butan propan metan propen pentan']] as [number, string][]
).flatMap(([p, l]) => l.split(' ').map((id) => [id, p])));

const GRUPPER: [string[], (s: Substance, n: string) => boolean][] = [
  ...([['syre', ['syre', 'syrer']], ['base', ['base', 'baser']], ['salt', ['salter']], ['metall', ['metall', 'metaller']], ['ikke-metall', ['ikkemetall', 'ikkemetaller']], ['oksid', ['oksid', 'oksider']],
    ['gass', ['gass', 'gasser']], ['indikator', ['indikator', 'indikatorer', 'phindikator']], ['løsemiddel', ['losemiddel', 'losemidler', 'losningsmiddel']], ['husholdning', ['husholdning', 'husholdningsstoff', 'kjokken']],
    ['biomolekyl', ['biomolekyl', 'biomolekyler']], ['polymer', ['polymer', 'polymerer']], ['organisk', ['organisk', 'organiske']], ['kompleks', ['kompleks', 'komplekser']]] as [Klasse, string[]][])
    .map(([k, o]): [string[], (s: Substance) => boolean] => [o, (s) => s.klasse.includes(k)]),
  [['plast', 'plasttype', 'plasttyper'], (s) => s.klasse.includes('polymer') && /^(?:poly|nylon|P[VTE]|ABS)/i.test(s.id)],
  [['alkohol', 'alkoholer'], (s, n) => org(s) && /ol$/.test(n) && !/indikator|fenol$/.test(n)],
  [['ester', 'estere', 'duftestere', 'fruktester'], (s, n) => org(s) && /(oat|salisylat)$/.test(n) && !s.klasse.includes('salt')],
  [['aldehyd', 'aldehyder'], (s, n) => org(s) && /(anal|aldehyd)$/.test(n)],
  [['keton', 'ketoner'], (s, n) => org(s) && /anon$/.test(n)],
  [['alkan', 'alkaner'], (s, n) => org(s) && /an$/.test(n) && /^C\d*H\d+$/.test(sumformel(s))],
  [['alken', 'alkener'], (s, n) => org(s) && /en$/.test(n) && !/benzen|toluen|naftalen|styren/.test(n) && /^C\d*H\d+$/.test(sumformel(s))],
  [['karboksylsyre', 'karboksylsyrer', 'organisksyre'], (s) => org(s) && s.klasse.includes('syre')],
  [['aminosyre', 'aminosyrer'], (s) => /^(glysin|alanin|valin|(iso)?leucin|fenylalanin|lysin|glutaminsyre|serin|treonin|metionin|tyrosin|tryptofan|prolin|arginin|histidin|asparagin(syre)?|glutamin|cystein)$/.test(s.id)],
  [['karbohydrat', 'karbohydrater', 'sukkerarter'], (s, n) => /ose$|^stivelse$/.test(n) && s.klasse.includes('biomolekyl')],
  [['enzym', 'enzymer'], (s) => /^(katalase|amylase|urease|gjaer|pepsin|trypsin|lipase)$/.test(s.id)],
];
const org = (s: Substance) => s.klasse.includes('organisk');
function sumformel(s: Substance): string {
  try { const a = atomer(s.formula); return Object.keys(a).sort((x, y) => (x === 'C' ? -1 : y === 'C' ? 1 : x === 'H' ? -1 : y === 'H' ? 1 : x < y ? -1 : 1)).map((k) => k + (a[k] === 1 ? '' : a[k])).join(''); } catch { return ''; }
}

export interface Nokkel { n: string; l: string; vis?: string; w: number; ord: string[]; /** en formel, ikke et navn */ id?: boolean; /** Navnet uten krystallvann (1), eller uten oksidasjonstall og plassiffer (2). */ kort?: 1 | 2 }
export interface Post { s: Substance; pop: number; nokler: Nokkel[]; formel: string; utenVann: string; besk: string; pen: string; tall: string[]; sum?: string }

/** Formel slik den tastes: uten hevet/senket skrift, mellomrom og ladning. */
export const formelnokkel = (s: string) => s.normalize('NFKC').trim().replace(/[\s·*._]*(?:x\s*)?(\d*(?:\.\d+)?)\s*H2O$/i, (m, n, i) => (i > 0 ? `·${n}H2O` : m)).replace(/\s+/g, '').replace(/−/g, '-');

function lagPost(s: Substance): Post {
  const nokler: Nokkel[] = [], sett = new Set<string>();
  const legg = (t: string, w: number, vis?: string, kort?: 1 | 2) => {
    const n = normaliser(t);
    if (!n || sett.has(n)) { if (!kort) delete nokler.find((x) => x.n === n)?.kort; return; } // «propanol» står også som eget navn på propan-1-ol
    sett.add(n);
    nokler.push({ n, l: lyd(n), vis, w, ...(kort ? { kort } : {}), ord: t.toLowerCase().split(/[\s()/–-]+/).map(normaliser).filter((o) => o.length > 1) });
  };
  const kortformer = (t: string, w: number, vis?: string) => {
    const utenVann = t.replace(HYDRAT, ''), utenTall = (x: string) => x.replace(/\((?:[IV]+|0)\)/g, '').replace(/(^|-)\d(?:,\d)*-/g, (_, a) => (a ? '' : ''));
    if (utenVann !== t) legg(utenVann, w - 3, vis, 1);
    for (const x of [t, utenVann]) if (utenTall(x) !== x) legg(utenTall(x), w - 6, vis, 2);
  };
  // Hyllevarens eget navn går foran samme ord brukt om innholdet: 'plumbo' er ikke ren natriumhydroksid
  const eget = s.blanding ? 75 : 40;
  legg(s.navn, eget);
  // «Kobber(II)klorid» uten noe mer er saltet slik det selges, med krystallvann når det finnes
  legg(s.navn.replace(/^\([RSEZ]\)-|\s+\([^)]*[a-zæøå%\d][^)]*\)/g, ''), /\(vannfritt\)$/.test(s.navn) && !s.trivial.includes(s.navn.slice(0, -12)) ? 20 : eget - 1);
  s.trivial.forEach((t, i) => legg(t, i ? 36 : 39, t));
  kortformer(s.navn, 34);
  s.synonymer.forEach((t) => legg(t, 26, t));
  s.trivial.forEach((t) => kortformer(t, 28, t));
  const for0 = nokler.length;
  legg(s.id, 20);
  if (nokler.length > for0 && /^\[?[A-Z(]/.test(s.id)) nokler[for0].id = true;
  const formel = formelnokkel(s.formula);
  return { s, pop: VANLIG[s.id] ?? 0, nokler, formel, utenVann: formel.replace(/·[\d.]*H2O$/, ''), besk: s.beskrivelse.toLowerCase(), pen: s.formula && penFormel(s.formula), tall: nokler.map((k) => k.n.replace(/\D/g, '')) };
}

/** Uten bestemt form og flertall: 'saltsyra', 'jodet', 'sukkeret', 'bariumkloriden' → grunnform. */
const boyd = (q: string): string[] => {
  const ut: string[] = [];
  for (const [e, r] of [['a', 'e'], ['en', 'e'], ['en', ''], ['et', ''], ['et', 'e'], ['ene', ''], ['er', ''], ['er', 'e'], ['a', ''], ['n', ''], ['t', ''], ['s', '']]) if (q.endsWith(e) && q.length - e.length >= 3) ut.push(q.slice(0, q.length - e.length) + r);
  return ut;
};
const tillatt = (n: number) => (n < 4 ? 0 : n < 7 ? 1 : n < 13 ? 2 : 3);

/** Et ord for mange stoffer: «syre», «metall». Det er et søk, ikke et stoff. */
export const erGruppe = (ord: string): boolean => { const n = normaliser(ord); return n.length >= 4 && GRUPPER.some(([o]) => o.includes(n)); };

export class Sokeindeks {
  readonly poster: Post[];
  /** Bokstavene i hvert navn og i lyden av det, etter hverandre. Nesten alle navn avvises på dette alene, uten å røre selve tekstene. */
  private readonly navn: Int32Array; private readonly lyder: Int32Array; private readonly start: number[] = [];
  private readonly paa = new Map<string, number[]>(); private readonly formler = new Set<string>();
  constructor(stoffer: readonly Substance[]) {
    this.poster = stoffer.map(lagPost);
    const navn: number[] = [], lyder: number[] = [];
    for (const p of this.poster) {
      this.start.push(navn.length); this.formler.add(p.formel.toLowerCase()).add(p.utenVann.toLowerCase());
      for (const k of p.nokler) { const l = this.paa.get(k.n); if (l) l.push(navn.length); else this.paa.set(k.n, [navn.length]); navn.push(maske(k.n)); lyder.push(maske(k.l)); }
    }
    this.navn = Int32Array.from(navn); this.lyder = Int32Array.from(lyder);
  }

  sok(q: string, valg: SokValg = {}): Treff[] {
    const n = normaliser(q), f = formelnokkel(q), norsk = /[æøå]/i.test(q);
    if (!n) return [];
    const former = new Set(boyd(n)), ln = lyd(n), ordene = q.toLowerCase().split(/[\s-]+/).map(normaliser).filter((o) => o.length > 1);
    // «svart te» er ikke starten på «svart kobberoksid»: et kort siste ord er et ord for seg, ikke en skrivefeil.
    const kort = ordene.length > 1 && ordene[ordene.length - 1].length < 3;
    const cas = /^\d{2,7}-\d{2}-\d$/.test(q.trim()) ? q.trim() : '';
    const fu = f.replace(/(?:\^?\d?[+-]|\(aq\)|\(s\)|\(l\)|\(g\))$/, ''), somFormel = /^[(A-Za-z[]/.test(f) && f.length <= 40 && !/[æøå]/i.test(f) && (!/^[a-z]|[a-z]{3}/.test(fu) || this.formler.has(fu.toLowerCase()) || this.formler.has(f.toLowerCase()));
    let sum = '';
    if (somFormel && /^[A-Z(]/.test(fu) && /\d|[A-Z].*[A-Z]/.test(fu)) { const t = tolkFormel(fu); if (t && Object.keys(t.atomer).length > 1) sum = sumformel({ formula: fu } as Substance); }
    const gruppe = n.length >= 4 ? GRUPPER.filter(([o]) => o.some((x) => x === n)) : [];

    const treff: Treff[] = [], svake: number[] = [], m = maske(n), bokstaver = m & 0x3ffffff, lydene = maske(ln), boyde = new Set([...former].flatMap((x) => this.paa.get(x) ?? []));
    for (let nr = 0; nr < this.poster.length; nr++) {
      const p = this.poster[nr], fra = this.start[nr];
      if (valg.klasser?.length && !valg.klasser.some((k) => p.s.klasse.includes(k))) continue;
      const bak = !valg.alle && !p.s.paaHylla;
      let b = 0, via: string | undefined;
      const sett = (v: number, x?: string) => { if (v > b) { b = v; via = x; } };
      if (cas && p.s.cas === cas) sett(1200, cas);
      if (somFormel && p.formel) {
        const pen = p.pen;
        if (f === p.formel || fu === p.formel) sett(1080, pen);
        else if (fu === p.utenVann) sett(1040, pen);
        else if (fu.length > 1 && fu.toLowerCase() === p.formel.toLowerCase()) sett(985, pen);
        else if (fu.length > 1 && fu.toLowerCase() === p.utenVann.toLowerCase()) sett(975, pen);
        else if (sum && sum === (p.sum ??= sumformel(p.s))) sett(900, pen);
        else if (fu.length > 1 && /^[A-Z]/.test(fu) && p.formel.startsWith(fu)) sett(560 + 100 * (fu.length / p.formel.length), pen);
      }
      for (let i = 0; i < p.nokler.length; i++) {
        const mangler = bokstaver & ~this.navn[fra + i]; if (mangler && lydene & ~this.lyder[fra + i] && !boyde.has(fra + i)) continue;
        const k = p.nokler[i], r = n.length / k.n.length;
        if (norsk && k.id) continue; // «snø» er ikke SnO
        // Mangler navnet en av bokstavene, kan det bare være en bøyning eller noe som høres likt ut
        if (mangler) {
          if (former.has(k.n)) sett(955 + k.w, k.vis);
          else if (ln.length >= 4 && k.l.startsWith(ln)) { if (k.l === ln) sett(890 + k.w, k.vis); else if (!kort) sett(600 + 100 * r + k.w, k.vis); }
        } else if (k.n === n) sett(1000 + k.w, k.vis);
        else if (former.has(k.n)) sett(955 + k.w, k.vis);
        else if (ln.length >= 4 && k.l === ln) sett(890 + k.w, k.vis); // «eddk» og «EDC» høres like ut, men er for korte til at det betyr noe
        else if (k.n.startsWith(n)) sett(690 + 150 * r + k.w, k.vis);
        else if (n.length >= 2 && k.ord.length > 1 && k.ord.some((o) => o.startsWith(n))) sett(560 + 100 * r + k.w, k.vis);
        else if (ordene.length > 1 && ordene.every((o) => k.ord.includes(o))) sett(660 + 100 * r + k.w, k.vis); // «neglelakkfjerner med aceton» er ikke den acetonfrie
        else if (n.length >= 3 && k.n.includes(n)) sett(430 + 150 * r + k.w, k.vis);
        else if (ln.length >= 4 && k.l.startsWith(ln) && !kort) sett(600 + 100 * r + k.w, k.vis);
        else if (ordene.length > 1 && ordene.every((o) => (o.length > 2 ? k.n.includes(o) : k.ord.includes(o)))) sett(520 + 100 * r + k.w, k.vis);
      }
      if (gruppe.some(([, t]) => t(p.s, normaliser(p.s.navn)))) sett(900);
      // Stoffer som ikke står framme, finnes bare når de er skrevet helt riktig. Da skal ikke «kadmiumsulfat» bli til kaliumsulfat.
      if (bak) { if (b >= 1000) treff.push({ stoff: p.s, via, poeng: b - 80, likhet: b - 80 }); continue; }
      if (b) treff.push({ stoff: p.s, via, poeng: b + p.pop, likhet: b }); else svake.push(nr);
    }
    // Stavefeil og beskrivelser bare når det ikke finnes gode treff: det er den dyre delen
    if (!treff.some((t) => t.poeng > 860)) {
      const tall = n.replace(/\D/g, ''), maks = tillatt(n.length), deler = kort ? 1 : maks, rad = q.trim().toLowerCase().replace(/lukt$/, '');
      const gamle = new Map(treff.map((t) => [t.stoff, t]));
      for (const nr of maks || rad.length > 3 ? [...svake, ...this.poster.flatMap((x, i) => ((x.s.paaHylla || valg.alle) && (gamle.get(x.s)?.poeng ?? 1e3) < 700 ? [i] : []))] : []) {
        const p = this.poster[nr], fra = this.start[nr];
        let b = 0, via: string | undefined;
        if (maks) for (let i = 0; i < p.nokler.length; i++) {
          if (biter(m & ~this.navn[fra + i]) > maks || (tall && p.tall[i] !== tall)) continue;
          const k = p.nokler[i];
          let d = avstand(n, k.n, maks), v = 0;
          if (d <= maks) v = 850 - (d * 700) / Math.max(4, n.length);
          else if (k.n.length > n.length && n.length >= 5) { d = avstand(n, k.n.slice(0, n.length), deler); if (d <= deler) v = 700 - (d * 900) / n.length; }
          if (v && k.n[0] !== n[0]) v -= d > 1 ? 160 : 60; // få bommer på første bokstav: «hardt vann» er ikke barytvann
          if (v > 0 && v + k.w > b) { b = v + k.w; via = k.vis; }
        }
        if (!b && rad.length > 3 && p.besk.includes(rad)) b = 250;
        if (!b) continue;
        const gml = gamle.get(p.s);
        if (!gml) treff.push({ stoff: p.s, via, poeng: b + p.pop, likhet: b }); else if (b + p.pop > gml.poeng) { gml.poeng = b + p.pop; gml.likhet = b; gml.via = via; }
      }
    }
    treff.sort((a, b) => b.poeng - a.poeng || a.stoff.navn.length - b.stoff.navn.length || a.stoff.navn.localeCompare(b.stoff.navn, 'nb'));
    // Når noe passer godt, er de fjerne gjetningene bare støy
    const topp = treff[0]?.poeng ?? 0, grense = topp > 900 ? 440 : topp > 700 ? 380 : 0;
    return treff.filter((t) => t.poeng >= grense).slice(0, valg.maks ?? 20);
  }
}

let felles: Sokeindeks | null = null;
const indeks = () => (felles ??= new Sokeindeks(SUBSTANCES));
/** Alle stoffene med navnene de kan slås opp på. Brukes av oppslag.ts. */
export const postene = (): readonly Post[] => indeks().poster;
/** Rangerte treff for det som er skrevet så langt. Til lista man blar i, ikke til å avgjøre hva et ferdig ord betyr (det gjør oppslag.ts). Tomt søk gir tom liste. */
export function sok(q: string, valg?: number | SokValg): Treff[] {
  return indeks().sok(q, typeof valg === 'number' ? { maks: valg } : valg);
}
