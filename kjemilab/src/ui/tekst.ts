/** Tall, enheter, formler og ligninger på norsk. Alt som settes i UI går gjennom her. */
import { penFormel } from '../chem/formula.ts';
import { esc } from './dom.ts';

const MINUS = '−';

/** 0.04512 → '0,0451'. Gjeldende siffer, uten eksponent mellom 1e-3 og 1e5. */
export function tall(v: number, siffer = 3): string {
  if (!Number.isFinite(v)) return '–';
  if (v === 0) return '0';
  const a = Math.abs(v);
  if (a < 1e-3 || a >= 1e5) {
    const e = Math.floor(Math.log10(a)), m = v / 10 ** e;
    const ms = m.toFixed(Math.max(0, siffer - 1));
    return Math.abs(+ms) >= 10 ? tallPot(v / 10 ** (e + 1), e + 1, siffer) : `${norsk(ms)} · 10${hev(String(e))}`;
  }
  const d = Math.max(0, siffer - 1 - Math.floor(Math.log10(a)));
  return norsk(trim(v.toFixed(Math.min(d, 8))));
}
const tallPot = (m: number, e: number, s: number) => `${norsk(m.toFixed(Math.max(0, s - 1)))} · 10${hev(String(e))}`;
const trim = (s: string) => (s.includes('.') ? s.replace(/\.?0+$/, '') : s);
const norsk = (s: string) => {
  const [h, d] = s.replace('-', '').split('.');
  const t = h.length > 4 ? h.replace(/\B(?=(\d{3})+$)/g, '\u202f') : h;
  return (s.startsWith('-') ? MINUS : '') + t + (d ? ',' + d : '');
};
/** Alltid like mange gjeldende siffer: 5 → '5,00'. Til utregninger, der sifrene betyr noe. */
export function sig(v: number, siffer = 3): string {
  const a = Math.abs(v);
  if (!Number.isFinite(v) || a < 1e-3 || a >= 1e5) return tall(v, siffer);
  const e = Math.floor(Math.log10(+a.toPrecision(siffer)));
  return norsk(v.toFixed(Math.max(0, siffer - 1 - e)));
}
/** Fast antall desimaler: 7 → '7,00'. */
export const fast = (v: number, d: number) => (Number.isFinite(v) ? norsk((Math.abs(v) < 0.5 / 10 ** d ? 0 : v).toFixed(d)) : '–');
/** Les norsk tallformat: '0,1', '1 000', '1,2e-3', '1/2'. */
export function lesTall(s: string): number | null {
  const t = s.trim().replace(/[\s\u202f\u00a0]/g, '').replace(MINUS, '-').replace(',', '.').replace(/[·*x]10\^?/, 'e');
  const br = t.match(/^(\d+)\/(\d+)$/);
  if (br) return +br[1] / +br[2];
  return t && /^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(t) ? +t : null;
}

const SI = [[1, ''], [1e-3, 'm'], [1e-6, 'µ'], [1e-9, 'n']] as const;
const si = (v: number, enhet: string, s = 3) => {
  const a = Math.abs(v);
  if (a === 0) return `0 ${enhet}`;
  for (const [f, p] of SI) if (a >= f * 0.9995) return `${tall(v / f, s)} ${p}${enhet}`;
  return `${tall(v, s)} ${enhet}`;
};
export const stoffmengde = (mol: number, s = 3) => si(mol, 'mol', s);
/** Med faste gjeldende siffer: '25,0 mmol'. */
export const sigEnhet = (v: number, enhet: string, s = 3) => { for (const [f, p] of SI) if (Math.abs(v) >= f * 0.9995) return `${sig(v / f, s)} ${p}${enhet}`; return `${tall(v, s)} ${enhet}`; };
export const masse = (g: number, s = 3) => (Math.abs(g) >= 1000 ? `${tall(g / 1000, s)} kg` : si(g, 'g', s));
export const volum = (mL: number, s = 3) => (Math.abs(mL) >= 1000 ? `${tall(mL / 1000, s)} L` : `${tall(mL, s)} mL`);
export const kons = (c: number, s = 3) => (c === 0 ? '0 mol/L' : c >= 1e-3 ? `${tall(c, s)} mol/L` : `${tall(c, Math.min(s, 2))} mol/L`);
export const grader = (C: number, d = 1) => `${fast(C, d)} °C`;
export function varighet(s: number): string {
  const t = Math.floor(s), m = Math.floor(t / 60), u = Math.floor(m / 60);
  return u ? `${u}:${String(m % 60).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}` : `${m}:${String(t % 60).padStart(2, '0')}`;
}
/** 10⁻⁵ i ren tekst. */
export const hev = (s: string) => s.replace(/[-−]/g, '⁻').replace(/\+/g, '⁺').replace(/\d/g, (d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[+d]);

const SUB = '₀₁₂₃₄₅₆₇₈₉', SUP: Record<string, string> = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', '⁺': '+', '⁻': '−' };

/** Piler tegnes, for skriften har dem ikke, og reservefonter gir ulik tykkelse. */
const PIL = '<svg class="pil" viewBox="0 0 26 10" aria-label="gir" role="img"><path d="M1 5h22M18.5 1.5 23.5 5l-5 3.5"/></svg>';
const LIKEVEKT = '<svg class="pil" viewBox="0 0 26 10" aria-label="i likevekt med" role="img"><path d="M2 3.4h22l-4.5-3M24 6.6H2l4.5 3"/></svg>';

/** Unicode-hevet/senket → <sup>/<sub>, piler → tegnede piler. Resten escapes. */
export function pentHtml(s: string): string {
  return esc(s)
    .replace(/[₀-₉]+/g, (m) => `<sub>${[...m].map((c) => SUB.indexOf(c)).join('')}</sub>`)
    .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]+/g, (m) => `<sup>${[...m].map((c) => SUP[c]).join('')}</sup>`)
    .replace(/\s*(⇌|&lt;=&gt;|<=>)\s*/g, ` ${LIKEVEKT} `).replace(/\s*(→|-&gt;)\s*/g, ` ${PIL} `)
    .replace(/\((aq|s|l|g)\)/g, '<span class="fase">($1)</span>');
}

/** Formel eller species-id til HTML: 'CuSO4_5H2O', 'Al2(SO4)3', 'Cu(NH3)4+2'. Navn slipper uendret gjennom. */
export const formelHtml = (f: string) => (f ? pentHtml(penFormel(f)) : '');
/** Samme som Unicode-tekst (kopiering, aria-label, canvas). */
export const formelTekst = (f: string) => penFormel(f);

/** Stor forbokstav, men pH, mA og kJ skrives som de er. */
export const stor = (s: string) => (/^[a-zæøå][A-ZÆØÅ]/.test(s) ? s : s.charAt(0).toUpperCase() + s.slice(1));
export const normaliser = (s: string) => s.toLowerCase().replace(/æ/g, 'ae').replace(/ø/g, 'o').replace(/å/g, 'a')
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '');

export const FORM_NAVN: Record<string, string> = {
  pulver: 'pulver', krystaller: 'krystaller', granulat: 'granulat', biter: 'biter', band: 'bånd', strimmel: 'strimler', trad: 'tråd',
  spon: 'spon', spiker: 'spiker', stang: 'stang', plate: 'plate', klump: 'klump', bunnfall: 'bunnfall', belegg: 'belegg', fiber: 'fiber',
};
