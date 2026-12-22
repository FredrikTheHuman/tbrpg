/** Regnehjelp uten DOM: balansering av vilkårlige ligninger og pH i enkle løsninger. */
import { tolkFormel } from '../chem/formula.ts';

export interface Balansert { venstre: [bigint, string][]; hoyre: [bigint, string][]; tekst: string; /** Rad per grunnstoff: antall på hver side. */ sjekk: { symbol: string; n: number }[] }
export type BalanseSvar = Balansert | { feil: string };

const gcd = (a: bigint, b: bigint): bigint => { a = a < 0n ? -a : a; b = b < 0n ? -b : b; while (b) [a, b] = [b, a % b]; return a; };
interface Brok { t: bigint; n: bigint }
const brok = (t: bigint, n = 1n): Brok => { const g = gcd(t, n) || 1n, s = n < 0n ? -1n : 1n; return { t: (s * t) / g, n: (s * n) / g }; };
const mul = (a: Brok, b: Brok) => brok(a.t * b.t, a.n * b.n), minus = (a: Brok, b: Brok) => brok(a.t * b.n - b.t * a.n, a.n * b.n), delt = (a: Brok, b: Brok) => brok(a.t * b.n, a.n * b.t);

/** Leser 'KMnO4 + HCl -> KCl + …', også med koeffisienter, tilstander, ladninger og elektroner. */
export function balanser(tekst: string): BalanseSvar {
  const sider = tekst.replace(/[–—]>|-+>|=>|⇌|<=>|⟶/g, '→').split(/→|=/);
  if (sider.length !== 2 || !sider[0].trim() || !sider[1].trim()) return { feil: 'Skriv stoffene på begge sider av en pil: Fe + O2 -> Fe2O3' };
  const stoffer: { navn: string; at: Record<string, number>; q: number }[] = [], antV: number[] = [];
  for (const s of sider) {
    // Pluss er skille bare når det står mellomrom rundt, ellers kan det være en ladning
    for (const raa of s.trim().split(/\s\+\s|\s\+(?=[A-Z(\d])|(?<=[a-z0-9)])\+(?=[A-Z(])/)) {
      const navn = raa.trim().replace(/^\d+\s*(?=[A-Z([e])/, '').replace(/\((aq|s|l|g)\)$/, '').trim();
      if (!navn) continue;
      if (/^e(⁻|-|−)?$/.test(navn)) { stoffer.push({ navn: 'e⁻', at: {}, q: -1 }); continue; }
      const t = tolkFormel(navn);
      if (!t) return { feil: `«${navn}» er ikke en formel jeg kjenner. Husk stor og liten bokstav: CO er ikke Co.` };
      stoffer.push({ navn, at: t.atomer, q: t.ladning });
    }
    antV.push(stoffer.length);
  }
  const nV = antV[0], N = stoffer.length;
  if (N > 24) return { feil: 'For mange stoffer.' };
  const el = [...new Set(stoffer.flatMap((s) => Object.keys(s.at)))], V = new Set(stoffer.slice(0, nV).flatMap((s) => Object.keys(s.at))), Hs = new Set(stoffer.slice(nV).flatMap((s) => Object.keys(s.at)));
  const mangler = el.find((e) => !V.has(e) || !Hs.has(e));
  if (mangler) return { feil: `${mangler} finnes bare på ${V.has(mangler) ? 'venstre' : 'høyre'} side.` };
  const heltall = (v: number) => BigInt(Math.round(v * 2)); // krystallvann kan være halve
  const M: Brok[][] = el.map((e) => stoffer.map((s, i) => brok(heltall(s.at[e] ?? 0) * (i < nV ? 1n : -1n))));
  if (stoffer.some((s) => s.q)) M.push(stoffer.map((s, i) => brok(BigInt(s.q) * (i < nV ? 1n : -1n))));
  // Gauss–Jordan
  const pivot: number[] = [];
  let r = 0;
  for (let c = 0; c < N && r < M.length; c++) {
    const p = M.findIndex((rad, i) => i >= r && rad[c].t !== 0n); if (p < 0) continue;
    [M[r], M[p]] = [M[p], M[r]];
    const d = M[r][c]; M[r] = M[r].map((x) => delt(x, d));
    for (let i = 0; i < M.length; i++) if (i !== r && M[i][c].t !== 0n) { const f = M[i][c]; M[i] = M[i].map((x, j) => minus(x, mul(f, M[r][j]))); }
    pivot.push(c); r++;
  }
  const frie = [...Array(N).keys()].filter((c) => !pivot.includes(c));
  if (!frie.length) return { feil: 'Ligningen kan ikke balanseres med disse stoffene.' };
  if (frie.length > 1) return { feil: 'Ligningen kan balanseres på flere måter. Den er trolig to reaksjoner i én; del den opp.' };
  const x: Brok[] = Array(N).fill(brok(0n)); x[frie[0]] = brok(1n);
  pivot.forEach((c, i) => { x[c] = brok(-M[i][frie[0]].t, M[i][frie[0]].n); });
  const fm = x.reduce((a, b) => (a / gcd(a, b.n)) * b.n, 1n);
  let k = x.map((b) => (b.t * fm) / b.n);
  if (k.every((v) => v <= 0n)) k = k.map((v) => -v);
  if (k.some((v) => v <= 0n)) return { feil: 'Et av stoffene står på feil side av pila, eller deltar ikke.' };
  const g = k.reduce((a, b) => gcd(a, b)); k = k.map((v) => v / g);
  const side = (a: number, b: number): [bigint, string][] => stoffer.slice(a, b).map((s, i) => [k[a + i], s.navn]);
  const v = side(0, nV), h = side(nV, N), ut = (l: [bigint, string][]) => l.map(([n, s]) => (n === 1n ? '' : String(n)) + s).join(' + ');
  return { venstre: v, hoyre: h, tekst: `${ut(v)} → ${ut(h)}`, sjekk: el.map((e) => ({ symbol: e, n: stoffer.slice(0, nV).reduce((a, s, i) => a + Number(k[i]) * (s.at[e] ?? 0), 0) })) };
}

export type Losningstype = 'sterk syre' | 'sterk base' | 'svak syre' | 'svak base' | 'buffer';
const KW = 1e-14;
/** pH ved 25 °C uten aktivitetskorreksjon, løst fra ladningsbalansen (også riktig for svært fortynnede løsninger). */
export function beregnPH(t: Losningstype, c: number, pKa = 4.76, cBase = c): number {
  const Ka = 10 ** -pKa;
  // f(h) > 0: for mye positiv ladning
  const f = (h: number): number => {
    const oh = KW / h;
    if (t === 'sterk syre') return h - oh - c;
    if (t === 'sterk base') return h + c - oh;
    if (t === 'svak syre') return h - oh - (c * Ka) / (Ka + h);
    if (t === 'svak base') return h + (c * h) / (Ka + h) - oh;
    return h + cBase - oh - ((c + cBase) * Ka) / (Ka + h);
  };
  let lo = -2, hi = 16;
  for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (f(10 ** -m) > 0) lo = m; else hi = m; }
  return (lo + hi) / 2;
}
