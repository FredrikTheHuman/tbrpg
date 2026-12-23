/**
 * Hvor sikkert et skrevet ord er et bestemt stoff. Oppslaget finner alltid det nærmeste stoffet, også når ordet betyr noe helt annet.
 * parse.ts og skrivefeltet (ui/sikker.ts) bruker de samme reglene.
 */
import { avstand, normaliser } from './search.ts';
import type { Substance } from './types.ts';

/** Endelser som skiller ett stoff fra et annet. Sulfitt er ikke en skrivefeil for sulfat, og butanal ikke for butanol. */
const ENDELSER = ['itt', 'it', 'at', 'id', 'al', 'ol', 'on', 'an', 'en', 'yn', 'amin'];
/** «Klorit» med én t er klorid skrevet etter øret; kloritt, bromitt og joditt finnes ikke på en skolelab. Sulfit og nitrit er sulfitt og nitritt. */
const endelse = (n: string) => /(?:klor|brom|jod|fluor)it$/.test(n) ? 'id' : ENDELSER.find((e) => n.endsWith(e))?.replace(/^it$/, 'itt');
const GRUNNSTOFF = 'litium natrium kalium rubidium cesium beryllium magnesium kalsium strontium barium radium titan vanadium krom mangan jern kobolt nikkel kobber sink yttrium zirkonium molybden rutenium rhodium palladium solv kadmium indium tinn antimon tellur lantan cerium wolfram platina gull kvikksolv tallium bly vismut thorium uran aluminium gallium germanium arsen selen silisium fosfor svovel fluor klor brom jod bor karbon nitrogen oksygen hydrogen helium neon argon ammonium'.split(' ');
const grunnstoff = (n: string) => GRUNNSTOFF.filter((g) => n.startsWith(g)).sort((a, b) => b.length - a.length)[0];

/** Endelsen eller grunnstoffet viser at det er et annet stoff som er ment, ikke en skrivefeil. */
export const annetStoff = (a: string, b: string): boolean => { const e = endelse(a), f = endelse(b), g = grunnstoff(a); return (!!e && !!f && e !== f) || (!!g && grunnstoff(b) !== g); };

const navnene = new WeakMap<Substance, string[]>();
/** Alle navnene på stoffet, normalisert, med og uten hydrat og parentes. */
export function navnPaa(s: Substance): string[] {
  let l = navnene.get(s);
  if (!l) navnene.set(s, l = [...new Set([s.navn, ...s.trivial, ...s.synonymer, s.id].flatMap((x) => [x, x.replace(/\s*\([^)]*\)/g, ''), x.replace(/-?[a-zæøå]*hydrat$/i, '')]).map(normaliser))].filter((x) => x.length > 1));
  return l;
}
const stamme = (n: string) => n.replace(/(?:ene|en|et|er|a|e|n|t|s)$/, '');

export type Lesning = 'sikkert' | 'skrivefeil' | 'usikkert';
/** Hvor godt `ord` passer med stoffet det ble lest som. */
export function lesning(ord: string, s: Substance): Lesning {
  const n = normaliser(ord), alle = navnPaa(s); let svar: Lesning = 'usikkert';
  for (const x of alle) {
    if (x === n || (n.length > 4 && stamme(x) === stamme(n))) return 'sikkert';
    // Nesten ferdig skrevet: «natriumklor», «svovelsyr»
    if (n.length >= 5 && x.startsWith(n) && n.length >= x.length * 0.6) return 'sikkert';
    const maks = n.length >= 8 ? 2 : n.length >= 5 ? 1 : 0; if (!maks) continue;
    if (avstand(n, x, maks) > maks) continue;
    if (n[0] !== x[0] && !(n[0] === x[1] && n[1] === x[0])) continue;
    if (annetStoff(n, x)) continue;
    svar = 'skrivefeil';
  }
  return svar;
}
