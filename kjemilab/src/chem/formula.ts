/** Formeltolk, molar masse og pen visning av kjemiske formler. */
import { ATOMMASSE } from './elements.ts';

export type Sammensetning = Record<string, number>;
export interface Tolket { atomer: Sammensetning; ladning: number }

const SUB = '₀₁₂₃₄₅₆₇₈₉', SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
const senk = (s: string) => s.replace(/\d/g, (d) => SUB[+d]);
const hev = (s: string) => s.replace(/\d/g, (d) => SUP[+d]).replace('+', '⁺').replace(/[-−]/, '⁻');
const normaliser = (s: string) =>
  s.replace(/[₀-₉]/g, (c) => String(c.charCodeAt(0) - 0x2080))
    .replace(/[⁰¹²³⁴-⁹]/g, (c) => String(SUP.indexOf(c)))
    .replace('⁺', '+').replace(/[⁻−]/g, '-').replace(/[*•∙]/g, '·').trim();

/** Deler 'SO4-2', 'Na+', 'SO4^2-', 'Fe3+' i formel og ladning. 'X2+' uten '^' leses som ladning bare for enatomige ioner. */
export function delLadning(id: string): { formel: string; ladning: number } {
  let s = normaliser(id);
  let m = /^(.*?)\^?\{?(\d*)([+-])\}?$/.exec(s);
  if (m && m[3]) {
    const caret = s.includes('^');
    // 'Fe3+' er en ladning, men 'I3-' og 'NH4+' er en indeks.
    const enatomig = m[3] === '+' ? /^[A-Z][a-z]?$/.test(m[1]) : /^(O|S|Se|N|P|C)$/.test(m[1]);
    if (m[2] && !caret && !enatomig) return { formel: m[1] + m[2], ladning: m[3] === '+' ? 1 : -1 };
    return { formel: m[1].replace('^', ''), ladning: (m[3] === '+' ? 1 : -1) * (m[2] ? +m[2] : 1) };
  }
  m = /^(.*?)([+-])(\d+)$/.exec(s);
  // Bindestrek + tall i navn (propan-1-ol) er ikke ladning; der står det alltid noe bak tallet.
  if (m) { s = m[1]; return { formel: s, ladning: (m[2] === '+' ? 1 : -1) * +m[3] }; }
  return { formel: s, ladning: 0 };
}

const cache = new Map<string, Tolket | null>();

/** Tolker formelen, også med parenteser, krystallvann og ladning. null når strengen ikke er en formel. */
export function tolkFormel(id: string): Tolket | null {
  const c = cache.get(id);
  if (c !== undefined) return c;
  const r = tolk(id);
  cache.set(id, r);
  return r;
}

function tolk(id: string): Tolket | null {
  const { formel, ladning } = delLadning(id);
  if (!formel) return null;
  const atomer: Sammensetning = {};
  // Understrek er ID-skrivemåten for krystallvann: CuSO4_5H2O
  for (const del of formel.split(/[·_]/)) {
    const m = /^(\d*(?:[.,]\d+)?)(.*)$/.exec(del)!;
    const faktor = m[1] ? parseFloat(m[1].replace(',', '.')) : 1;
    const inn = tolkDel(m[2]);
    if (!inn) return null;
    for (const [k, v] of Object.entries(inn)) atomer[k] = (atomer[k] ?? 0) + v * faktor;
  }
  return { atomer, ladning };
}

function tolkDel(s: string): Sammensetning | null {
  let i = 0;
  const tall = () => { const m = /^\d+(?:\.\d+)?/.exec(s.slice(i)); if (!m) return 1; i += m[0].length; return +m[0]; };
  const gruppe = (slutt: string): Sammensetning | null => {
    const ut: Sammensetning = {};
    while (i < s.length && s[i] !== slutt) {
      const ch = s[i];
      let inn: Sammensetning | null;
      if (ch === '(' || ch === '[') {
        i++;
        const lukk = ch === '(' ? ')' : ']';
        inn = gruppe(lukk);
        if (!inn || s[i] !== lukk) return null;
        i++;
      } else {
        const to = s.slice(i, i + 2), en = s[i];
        if (/^[A-Z][a-z]$/.test(to) && ATOMMASSE[to]) { inn = { [to]: 1 }; i += 2; }
        else if (/^[A-Z]$/.test(en) && ATOMMASSE[en] && !/[a-z]/.test(s[i + 1] ?? '')) { inn = { [en]: 1 }; i += 1; }
        else return null;
      }
      const n = tall();
      for (const [k, v] of Object.entries(inn)) ut[k] = (ut[k] ?? 0) + v * n;
    }
    return ut;
  };
  const r = gruppe('\0');
  return r && i === s.length && Object.keys(r).length ? r : null;
}

export function atomer(formel: string): Sammensetning {
  const t = tolkFormel(formel);
  if (!t) throw new Error(`Ugyldig formel: «${formel}»`);
  return t.atomer;
}

/** Molar masse i g/mol. Elektronmassen neglisjeres. */
export function molarMasse(formel: string): number {
  let m = 0;
  for (const [k, n] of Object.entries(atomer(formel))) m += ATOMMASSE[k] * n;
  return m;
}

const ladTekst = (z: number) => (z === 0 ? '' : (Math.abs(z) > 1 ? Math.abs(z) : '') + (z > 0 ? '+' : '-'));

/** 'CuSO4_5H2O' → 'CuSO₄·5H₂O', 'SO4-2' → 'SO₄²⁻'. Strenger som ikke er formler returneres uendret. */
export function penFormel(id: string, ladning?: number): string {
  const d = ladning === undefined ? delLadning(id) : { formel: normaliser(id), ladning };
  if (!d.formel || !tolkFormel(d.formel)) return ladning ? id + hev(ladTekst(ladning)) : id;
  const f = d.formel.replace(/_/g, '·');
  const kropp = f.split('·').map((del, k) => {
    const m = k > 0 ? /^(\d*(?:[.,]\d+)?)(.*)$/.exec(del)! : [del, '', del];
    return m[1] + senk(m[2]);
  }).join('·');
  return kropp + hev(ladTekst(d.ladning));
}

/** Samme som penFormel, men med <sub>/<sup>. */
export function htmlFormel(id: string, ladning?: number): string {
  return penFormel(id, ladning)
    .replace(/[₀-₉]+/g, (s) => `<sub>${[...s].map((c) => SUB.indexOf(c)).join('')}</sub>`)
    .replace(/[⁰¹²³⁴-⁹⁺⁻]+/g, (s) => `<sup>${[...s].map((c) => (c === '⁺' ? '+' : c === '⁻' ? '−' : SUP.indexOf(c))).join('')}</sup>`);
}

/** Unicode-ligning eller vilkårlig tekst med formler → HTML. */
export const htmlTekst = (s: string) => s
  .replace(/&/g, '&amp;').replace(/</g, '&lt;')
  .replace(/[₀-₉]+/g, (t) => `<sub>${[...t].map((c) => SUB.indexOf(c)).join('')}</sub>`)
  .replace(/[⁰¹²³⁴-⁹⁺⁻]+/g, (t) => `<sup>${[...t].map((c) => (c === '⁺' ? '+' : c === '⁻' ? '−' : SUP.indexOf(c))).join('')}</sup>`);
