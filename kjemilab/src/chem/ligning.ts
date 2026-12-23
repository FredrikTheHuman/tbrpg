/** Bygger reaksjonsligninger med Unicode-formler fra en støkiometri {Ref: tall}. */
import type { Ref } from './types.ts';
import { penFormel, tolkFormel } from './formula.ts';
import { COMPONENTS_ORGANISK } from './data/components-organisk.ts';
import { AQ_SPECIES_ORGANISK } from './data/aqspecies-organisk.ts';
import { ORGANISKE } from './data/substances/organisk.ts';

const ladd = (z: number) => (z ? (z > 0 ? '+' : '-') + (Math.abs(z) > 1 ? Math.abs(z) : '') : '');
/** Syre- og baseformene av organiske stoffer: anionet av en syre får H foran (HC₈H₄O₄⁻), ellers er det sumformelen med flere eller færre H. Fargestoffer beholder navnet. */
function syrebaseformer(): Record<string, string> {
  const komp = new Map(COMPONENTS_ORGANISK.map((c) => [c.id, c])), ut: Record<string, string> = {};
  for (const a of AQ_SPECIES_ORGANISK) {
    const [k, ...andre] = Object.keys(a.stoich).filter((q) => q !== 'H+'), c = komp.get(k), n = a.stoich['H+'] ?? 0;
    if (andre.length || !c || c.bands || a.bands || a.h2o || !n || a.stoich[k] !== 1 || tolkFormel(a.id)) continue; // CH3COOH er alt en formel
    const g = n < 0 || c.charge >= 0 ? tolkFormel(c.formula)?.atomer : undefined;
    if (n > 0 && c.charge < 0) ut[a.id] = `H${n > 1 ? n : ''}${c.formula}${ladd(c.charge + n)}`;
    else if (g?.C && (g.H ?? 0) + n > 0) ut[a.id] = ['C', 'H', ...Object.keys(g).filter((e) => e !== 'C' && e !== 'H').sort()].map((e) => { const v = g[e] + (e === 'H' ? n : 0); return e + (v > 1 ? v : ''); }).join('') + ladd(c.charge + n);
  }
  return ut;
}

/** Strukturformel (ASCII) for id-er som er navn, ikke formler. Brukes til visning og til massebalansetest. */
export const FORMEL: Record<string, string> = {
  ...syrebaseformer(), 'Ni(dmgH)2': 'Ni(C4H7N2O2)2', 'Fefenolat+2': 'Fe(C6H5O)+2',
  ...Object.fromEntries(ORGANISKE.filter((s) => s.formula && !s.blanding && !s.klasse.includes('indikator') && !tolkFormel(s.id.replace(/_/g, '·'))).map((s) => [s.id, s.formula])),
  ...Object.fromEntries(COMPONENTS_ORGANISK.map((c) => [c.id, c.formula + ladd(c.charge)])),
  metan: 'CH4', etan: 'C2H6', propan: 'C3H8', butan: 'C4H10', pentan: 'C5H12', heksan: 'C6H14', heptan: 'C7H16', oktan: 'C8H18',
  sykloheksan: 'C6H12', sykloheksen: 'C6H10', eten: 'C2H4', etyn: 'C2H2', propen: 'C3H6', 'heks-1-en': 'C6H12', benzen: 'C6H6', toluen: 'C7H8',
  metanol: 'CH3OH', etanol: 'C2H5OH', 'propan-1-ol': 'C3H7OH', 'propan-2-ol': 'CH3CH(OH)CH3', 'butan-1-ol': 'C4H9OH', 'butan-2-ol': 'CH3CH(OH)C2H5',
  '2-metylpropan-2-ol': '(CH3)3COH', '2-metylpropan-1-ol': '(CH3)2CHCH2OH', 'pentan-1-ol': 'C5H11OH', '3-metylbutan-1-ol': '(CH3)2CHC2H4OH',
  'oktan-1-ol': 'C8H17OH', fenylmetanol: 'C6H5CH2OH', sykloheksanol: 'C6H11OH', glyserol: 'C3H5(OH)3', fenol: 'C6H5OH',
  metanal: 'HCHO', etanal: 'CH3CHO', propanal: 'C2H5CHO', butanal: 'C3H7CHO', benzaldehyd: 'C6H5CHO', propanon: 'CH3COCH3', butanon: 'CH3COC2H5',
  sykloheksanon: 'C6H10O', metansyre: 'HCOOH', etansyre: 'CH3COOH', propansyre: 'C2H5COOH', butansyre: 'C3H7COOH', benzosyre: 'C6H5COOH',
  glukose: 'C6H12O6', fruktose: 'C6H12O6', galaktose: 'C6H12O6', sakkarose: 'C12H22O11', maltose: 'C12H22O11', laktose: 'C12H22O11', stivelse: 'C6H10O5', cellulose: 'C6H10O5',
  dehydroaskorbinsyre: 'C6H6O6', askorbinsyre: 'C6H8O6', trijodmetan: 'CHI3', parafin: 'C25H52', oktadekansyre: 'C17H35COOH',
  'askorbat-': 'C6H7O6-', 'salisylat-2': 'C7H4O3-2', 'HCOO-': 'HCOO-', 'CH3COO-': 'CH3COO-', 'C2H5COO-': 'C2H5COO-', 'C3H7COO-': 'C3H7COO-', 'C6H5COO-': 'C6H5COO-', 'oleat-': 'C17H33COO-', 'stearat-': 'C17H35COO-',
  pentansyre: 'C4H9COOH', heksansyre: 'C5H11COOH', salisylsyre: 'C6H4(OH)COOH', 'Hsalisylat-': 'C6H4(OH)COO-', acetylsalisylsyre: 'CH3COOC6H4COOH', 'acetylsalisylat-': 'CH3COOC6H4COO-', heksandisyre: 'C4H8(COOH)2',
  heksyletanoat: 'CH3COOC6H13', oktyletanoat: 'CH3COOC8H17', pentylbutanoat: 'C3H7COOC5H11', triolein: '(C17H33COO)3C3H5', tristearin: '(C17H35COO)3C3H5',
  'glysinH+': 'H3NCH2COOH+', 'glysinat-': 'H2NCH2COO-', 'fenolat-': 'C6H5O-', 'naftolat-': 'C10H7O-', 'resorcinolat-': 'HOC6H4O-', 'hydrokinonat-': 'HOC6H4O-', 'tymolat-': 'C10H13O-', 'vanillat-': 'C8H7O3-', 'benzendiazonium+': 'C6H5N2+',
  '1,2-dibromsykloheksan': 'C6H10Br2', '1,2-dibromheksan': 'C6H12Br2', '1-bromheksan': 'C6H13Br', etanoylklorid: 'CH3COCl', dekandioyldiklorid: 'ClCO(CH2)8COCl', heksandioyldiklorid: 'ClCO(CH2)4COCl',
  'nylon-6.10': '[NH(CH2)6NHCO(CH2)8CO]', 'nylon-6.6': '[NH(CH2)6NHCO(CH2)4CO]', protein_koagulert: 'protein', protein: 'protein',
  'metanal-dnfh': 'C7H6N4O4', 'etanal-dnfh': 'C8H8N4O4', 'propanal-dnfh': 'C9H10N4O4', 'propanon-dnfh': 'C9H10N4O4', 'butanon-dnfh': 'C10H12N4O4', 'benzaldehyd-dnfh': 'C13H10N4O4',
};

/** Kjennetegn på en id som er et navn eller en forkortelse, ikke en formel. */
const ORD = /[a-zæøå]{3}|EDTA/;
/** Arter uten egen formel vises med navn: 'Hbromtymolblatt-' → 'Hbromtymolblått⁻', 'Cu(OH)2tartrat2-4' → 'Cu(OH)₂(tartrat)₂⁴⁻'. */
function pentNavn(id: string): string {
  const m = /^(.*?)(?:([+-])(\d*))?$/.exec(id.replace(/_pulver$/, ''))!;
  const kropp = m[1]
    .replace(/rodt$/, 'rødt').replace(/blatt(?=$|H)/, 'blått').replace(/gront$/, 'grønt').replace(/orod/g, 'orød').replace(/^gjaer$/, 'gjær')
    .replace(/^((?:Al|Zn|Pb|Cu|Co|Fe|Ni|Ca|Mg)(?:OH|\(OH\)2)?)([a-zæøå]{5,})(\d?)$/, '$1($2)$3').replace(/^(H?[A-Z][a-z]?)EDTA$/, '$1(EDTA)').replace(/^(stivelse|dekstrin)I3$/, '$1·I3')
    .replace(/(?<=[A-Za-z)])\d+/g, (d) => [...d].map((c) => '₀₁₂₃₄₅₆₇₈₉'[+c]).join(''));
  return kropp + (m[2] ? [...(m[3] ?? '')].map((c) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[+c]).join('') + (m[2] === '+' ? '⁺' : '⁻') : '');
}

export function pentRef(ref: Ref, medFase = true): string {
  if (ref === 'H2O') return 'H₂O' + (medFase ? '(l)' : '');
  const k = ref.indexOf(':'), fase = ref.slice(0, k), id = ref.slice(k + 1);
  const p = penFormel(FORMEL[id] ?? id);
  return (ORD.test(p) || /[+-]\d?$/.test(p) ? pentNavn(FORMEL[id] ?? id) : p) + (medFase ? `(${fase})` : '');
}

const PARNAVN = new Map<string, string>();
/** Redoksparet slik det står i tabellen, oksidert form først: 'Fe+2/Fe' → 'Fe²⁺/Fe'. */
export const parNavn = (id: string): string => { let n = PARNAVN.get(id); if (n === undefined) PARNAVN.set(id, (n = skrivPar(id))); return n; };
const skrivPar = (id: string): string =>
  (id === 'Cr+3/CrO4' ? 'Cr2O7-2/Cr+3' : id.replace(/^(.+)-3\/-4$/, '$1-3/$1-4')).split('/').map((f) => penFormel(f)).join('/');

/** Tall til tekst: desimalkomma og ordentlig minustegn. */
export const tall = (v: number, d?: number): string => (d === undefined ? String(v) : v.toFixed(d)).replace(/^-(?=0*[.]?0*$)/, '').replace('.', ',').replace('-', '−');

const gcd = (a: number, b: number): number => (b < 1e-9 ? a : gcd(b, a % b));

/** Reduserer til minste hele tall. */
export function forkort(st: Record<Ref, number>): Record<Ref, number> {
  let g = 0;
  for (const v of Object.values(st)) if (Math.abs(v) > 1e-9) g = gcd(Math.max(g, Math.abs(v)), Math.min(g, Math.abs(v)));
  const ut: Record<Ref, number> = {};
  for (const [r, v] of Object.entries(st)) if (Math.abs(v) > 1e-9) ut[r] = Math.round((v / g) * 1e6) / 1e6;
  return ut;
}

function side(l: [Ref, number][]): string {
  return l.map(([r, v]) => (v === 1 ? '' : String(v).replace('.', ',')) + pentRef(r)).join(' + ');
}

/** Støkiometri → 'Zn(s) + Cu²⁺(aq) → Zn²⁺(aq) + Cu(s)'. basisk: skriver med OH⁻ i stedet for H⁺. */
export function lagLigning(st: Record<Ref, number>, opt: { basisk?: boolean; pil?: string } = {}): string {
  const s = { ...st };
  if (opt.basisk && s['aq:H+']) {
    const h = s['aq:H+'];
    delete s['aq:H+'];
    s['aq:OH-'] = (s['aq:OH-'] ?? 0) - h;
    s['H2O'] = (s['H2O'] ?? 0) + h;
  }
  // Reaktanter i oppgitt rekkefølge, med H⁺/OH⁻/vann sist.
  const vekt = (r: Ref) => (r === 'H2O' ? 2 : r === 'aq:H+' || r === 'aq:OH-' ? 1 : 0);
  const e = Object.entries(s).filter(([, v]) => Math.abs(v) > 1e-9).sort((a, b) => vekt(a[0]) - vekt(b[0]));
  const inn = e.filter(([, v]) => v < 0).map(([r, v]) => [r, -v] as [Ref, number]);
  const ut = e.filter(([, v]) => v > 0);
  return `${side(inn)} ${opt.pil ?? '→'} ${side(ut)}`;
}

/** Halvreaksjon: 'Cu²⁺(aq) + 2e⁻ → Cu(s)'. */
export function lagHalvreaksjon(ox: Record<Ref, number>, red: Record<Ref, number>, n: number, somOksidasjon = false): string {
  const e = (n === 1 ? '' : n) + 'e⁻', o = side(Object.entries(ox)), r = side(Object.entries(red));
  return somOksidasjon ? `${r} → ${o} + ${e}` : `${o} + ${e} → ${r}`;
}
