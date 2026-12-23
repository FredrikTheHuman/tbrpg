/**
 * Leser en sammentrukket strukturformel som «(CH3)2CHOH» som et molekyl, så den kan sammenlignes med en som er skrevet på en annen måte.
 * Summen av atomene holder ikke: CH3OCH3 og C2H5OH er to ulike stoffer.
 */
interface Atom { e: string; h: number; fri: number; til: Map<Atom, number> }
const VALENS: Record<string, number> = { C: 4, N: 3, O: 2, S: 2, F: 1, Cl: 1, Br: 1, I: 1, Ph: 1, Ar: 2 };
const BIT = /^(?:C6H5|C6H4|HOOC|OHC|HO|H2N|C(\d+)H(\d+)|(Cl|Br|[CNOSFI])(?:H(\d*))?|=|≡|-)/;

/** Samme streng for samme molekyl. Tom når teksten ikke er en strukturformel av kjent slag. */
export function strukturnokkel(f: string): string {
  if (!/C/.test(f) || f.length > 60 || /[·[\]]/.test(f)) return '';
  const alle: Atom[] = [];
  const nytt = (e: string, h = 0): Atom => { const a = { e, h, fri: VALENS[e] - h, til: new Map() }; alle.push(a); return a; };
  const bind = (a: Atom, b: Atom, n: number) => { a.til.set(b, (a.til.get(b) ?? 0) + n); b.til.set(a, (b.til.get(a) ?? 0) + n); a.fri -= n; b.fri -= n; };
  /** Leser kjeden fra `i`, og henger den på `forrige`. Gir atomene i kjeden, eller null når den ikke går opp. */
  const kjede = (t: string, start: Atom | null): Atom[] | null => {
    const K: Atom[] = start ? [start] : [], egne: Atom[] = []; let venter: string[] = [], orden = 0;
    const heng = (a: Atom, n = 1) => { const b = [...K].reverse().find((x) => x.fri > 0); if (b) bind(b, a, Math.min(n, a.fri, b.fri)); else if (K.length) return false; K.push(a); egne.push(a); return true; };
    for (let i = 0; i < t.length;) {
      if (t[i] === '(') {
        let d = 1, j = i + 1; while (j < t.length && d) { if (t[j] === '(') d++; else if (t[j] === ')') d--; j++; } if (d) return null;
        const inni = t.slice(i + 1, j - 1), m = /^\d+/.exec(t.slice(j)), n = m ? +m[0] : 1; i = j + (m?.[0].length ?? 0); if (n > 40) return null;
        if (/^CH2$/.test(inni)) { for (let k = 0; k < n; k++) if (!heng(nytt('C', 2))) return null; }
        else if (!K.length) venter = Array<string>(n).fill(inni);
        else for (let k = 0; k < n; k++) { const b = [...K].reverse().find((x) => x.fri > 0); if (!b || !kjede(inni, b)) return null; }
        continue;
      }
      const m = BIT.exec(t.slice(i)); if (!m) return null; const s = m[0]; i += s.length;
      if (s === '=' || s === '≡') { orden = s === '=' ? 2 : 3; continue; } if (s === '-') continue;
      if (s === 'HOOC' || s === 'OHC') { const c = nytt('C', s === 'OHC' ? 1 : 0); bind(c, nytt('O'), 2); if (s === 'HOOC') bind(c, nytt('O', 1), 1); if (!heng(c)) return null; }
      else if (s === 'C6H5' || s === 'C6H4') { if (!heng(nytt(s === 'C6H5' ? 'Ph' : 'Ar'))) return null; }
      else if (s === 'HO' || s === 'H2N') { if (!heng(nytt(s === 'HO' ? 'O' : 'N', s === 'HO' ? 1 : 2))) return null; }
      else if (m[1]) { const n = +m[1]; if (+m[2] !== 2 * n + 1 || n > 30) return null; const l = Array.from({ length: n }, (_, k) => nytt('C', k === (K.length ? n - 1 : 0) ? 3 : 2)); for (const a of l) if (!heng(a)) return null; }
      else {
        const h = m[4] === undefined ? 0 : m[4] ? +m[4] : 1; if (h > VALENS[m[3]]) return null; const a = nytt(m[3], h), b = [...K].reverse().find((x) => x.fri > 0);
        // «CO» uten hydrogen er en karbonylgruppe når karbonet har to ledige plasser
        if (!heng(a, orden || (m[3] === 'O' && !h && b?.e === 'C' && b.fri >= 2 ? 2 : 1))) return null; orden = 0;
      }
      if (venter.length) { const a = K[0]; for (const x of venter) if (a.fri < 1 || !kjede(x, a)) return null; venter = []; }
    }
    // (COOH)2: to like grupper bundet til hverandre
    if (venter.length === 2 && !K.length) { const a = kjede(venter[0], null), b = a?.find((x) => x.fri > 0), c = b && kjede(venter[1], b); return c ? [...a!, ...c] : null; }
    return venter.length ? null : egne;
  };
  const t = /^H(?=C[^l]|C$)/.test(f) ? f.slice(1) : f, K = kjede(t, null); if (!K?.length) return '';
  if (t !== f) { const c = K[0]; if (c.fri < 1) return ''; c.h++; c.fri--; }
  // Dobbeltbindinger som ikke er skrevet: CH2CH2
  for (const a of alle) for (const b of a.til.keys()) { const n = Math.min(a.fri, b.fri); if (n > 0) bind(a, b, n); }
  if (alle.some((a) => a.fri)) return '';
  let navn = new Map(alle.map((a) => [a, `${a.e}${a.h}`]));
  for (let i = 0; i < Math.min(alle.length, 12); i++) { const ny = new Map(alle.map((a) => [a, `${navn.get(a)}(${[...a.til].map(([b, n]) => n + navn.get(b)!).sort().join()})`])), nr = new Map([...new Set(ny.values())].sort().map((x, j) => [x, `${j}`])); if (i + 1 < Math.min(alle.length, 12)) navn = new Map(alle.map((a) => [a, `${a.e}${a.h}_${nr.get(ny.get(a)!)}`])); else navn = ny; }
  return [...navn.values()].sort().join(';');
}
