/**
 * Stofftolkingen i skrivefeltet skal ikke gjette. Oppslaget i src/chem finner alltid det nærmeste stoffet, også når ordet betyr noe helt annet
 * («saft» ble natriumklorid). Her slipper bare sikre treff og små skrivefeil i lange navn gjennom, og skrivefeil sies fra om.
 */
import { avstand, normaliser } from '../chem/search.ts';
import type { Substance } from '../chem/types.ts';
import type { KjemiTjeneste, Tolkning, Treff } from './tjenester.ts';

/** Endelser som skiller ett stoff fra et annet. Sulfitt er ikke en skrivefeil for sulfat, og butanal ikke for butanol. */
const ENDELSER = ['itt', 'at', 'id', 'al', 'ol', 'on', 'an', 'en', 'yn', 'amin'];
const endelse = (n: string) => ENDELSER.find((e) => n.endsWith(e));
const GRUNNSTOFF = 'litium natrium kalium rubidium cesium beryllium magnesium kalsium strontium barium radium titan vanadium krom mangan jern kobolt nikkel kobber sink yttrium zirkonium molybden rutenium rhodium palladium solv kadmium indium tinn antimon tellur lantan cerium wolfram platina gull kvikksolv tallium bly vismut thorium uran aluminium gallium germanium arsen selen silisium fosfor svovel fluor klor brom jod bor karbon nitrogen oksygen hydrogen helium neon argon ammonium'.split(' ');
const grunnstoff = (n: string) => GRUNNSTOFF.filter((g) => n.startsWith(g)).sort((a, b) => b.length - a.length)[0];

const navnene = new WeakMap<Substance, string[]>();
function navn(s: Substance): string[] {
  let l = navnene.get(s);
  if (!l) navnene.set(s, l = [...new Set([s.navn, ...s.trivial, ...s.synonymer, s.id].flatMap((x) => [x, x.replace(/\s*\([^)]*\)/g, ''), x.replace(/-?[a-zæøå]*hydrat$/i, '')]).map(normaliser))].filter((x) => x.length > 1));
  return l;
}
const stamme = (n: string) => n.replace(/(?:ene|en|et|er|a|e|n|t|s)$/, '');

const eller = (l: string[]) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} eller ${l.at(-1)}`);
export type Lesning = 'sikkert' | 'skrivefeil' | 'usikkert';
/** Hvor godt `ord` passer med stoffet det ble lest som. */
export function lesning(ord: string, s: Substance): Lesning {
  const n = normaliser(ord), alle = navn(s); let svar: Lesning = 'usikkert';
  for (const x of alle) {
    if (x === n || (n.length > 4 && stamme(x) === stamme(n))) return 'sikkert';
    // Nesten ferdig skrevet: «natriumklor», «svovelsyr»
    if (n.length >= 5 && x.startsWith(n) && n.length >= x.length * 0.6) return 'sikkert';
    const maks = n.length >= 8 ? 2 : n.length >= 5 ? 1 : 0; if (!maks) continue;
    if (avstand(n, x, maks) > maks) continue;
    if (n[0] !== x[0] && !(n[0] === x[1] && n[1] === x[0])) continue;
    const a = endelse(n), b = endelse(x); if (a && b && a !== b) continue;
    const g = grunnstoff(n); if (g && grunnstoff(x) !== g) continue;
    svar = 'skrivefeil';
  }
  return svar;
}

const MENGDE = /(?<![\p{L}\d])(?:ca\.?\s*)?(?:\d[\d\s]*(?:[.,/]\d+)?|en|ett|et|to|tre|fire|fem|noen|litt)\s*(?:mikroliter|milliliter|desiliter|centiliter|liter|milligram|kilogram|gram|mmol\/l|mol\/l|mol\/dm3|mmol|mol|molar|ml|dl|cl|µl|l|mg|kg|g|m|mm|cm|%|prosent|dråper?|dr|stk|stykker?|biter?|skjeer?|teskjeer?|spiseskjeer?|ts|ss|°\s*c|grader)(?![\p{L}])/giu;
const FYLL = /(?<![\p{L}])(?:konsentrert|kons\.?|fortynnet|mettet|fast|smeltet|varmt?|kaldt?|kokende|vannfritt?|av|en|et|ei|med|og|noe|mer)(?![\p{L}])/giu;
/** Stoffnavnet i «50 mL 0,1 M saltsyre». */
export const stoffordet = (tekst: string) => tekst.replace(MENGDE, ' ').replace(FYLL, ' ').replace(/\s+/g, ' ').trim();

/** Inntil tre stoffer som kan ha vært ment: sammensetninger med ordet i, det ordet begynner på, eller navn som ligner. */
export function mente(ord: string, k: Pick<KjemiTjeneste, 'sok' | 'stoffer'>): Treff[] {
  const n = normaliser(ord); if (n.length < 2) return [];
  const passer = (stoff: Substance) => {
    let p = 0, via: string | undefined;
    for (const x of [stoff.navn, ...stoff.trivial]) {
      const y = normaliser(x), d = avstand(n, y, 3), q = y === n ? 5 : y.endsWith(n) && n.length > 3 ? 4 : y.startsWith(n) && n.length >= y.length * 0.4 ? 3 : y[0] === n[0] && d <= Math.max(1, Math.floor(n.length / 4)) ? 2.5 - d / 2 : 0;
      if (q > p) { p = q; via = x === stoff.navn ? undefined : x; }
    }
    return { stoff, via, p };
  };
  let l = k.sok(ord, { maks: 20 }).map((t) => passer(t.stoff)).filter((x) => x.p > 0);
  if (!l.length && n.length > 3) l = k.stoffer().filter((s) => s.paaHylla).map(passer).filter((x) => x.p > 1.9);
  return l.sort((a, b) => b.p - a.p).slice(0, 3).map(({ stoff, via }) => ({ stoff, ...(via ? { via } : {}) }));
}

function vurder(t: Tolkning, tekst: string, k: KjemiTjeneste): Tolkning {
  const s = t.stoff; if (!s) return t;
  const lest = /^Leste «(.+?)» som [^«»]*?\.(?= |$)/.exec(t.advarsel ?? ''), ord = lest?.[1] ?? stoffordet(tekst.replace(/\s+(?:oppi|opp i|ned i|i|på|til)\s+.+$/i, '')), n = normaliser(ord);
  if (!lest && /^\p{Ll}$/u.test(ord)) return { feil: `Fant ikke «${ord}».` }; // «20 mL s» er noe halvskrevet, ikke svovel
  if (n.length < 2 || (!lest && (n.length < 4 || /\d|[A-Z][a-z]?[A-Z(]/.test(ord)))) return t;
  const svar = lesning(ord, s), uten = lest ? t.advarsel!.slice(lest[0].length).trim() : t.advarsel ?? '';
  if (!lest) {
    // Oppslaget var sikkert. Bare korte ord og små skrivefeil ses på en gang til; alt annet er former og bøyninger det kjenner bedre enn vi gjør her.
    if (svar === 'sikkert' || navn(s).some((x) => x.length > 2 && (n.includes(x) || x.includes(n)))) return t;
    if (svar === 'usikkert' && n.length > 5) return t;
  }
  if (svar === 'usikkert') { const f = mente(ord, k); return { feil: `Fant ikke «${ord}».${f.length ? ` Mente du ${eller(f.map((x) => x.via ?? x.stoff.navn))}?` : ''}`, forslag: f }; }
  const { advarsel: _, ...rest } = t, adv = [svar === 'skrivefeil' ? `Leste «${ord}» som ${s.navn}.` : '', uten].filter(Boolean).join(' ');
  return { ...rest, ...(adv ? { advarsel: adv } : {}) };
}

/** Den samme kjemitjenesten, uten gjetning. */
export function sikkerKjemi<T extends KjemiTjeneste>(k: T): T {
  const flere = k.tolkFlere;
  return { ...k, tolk: (t: string) => vurder(k.tolk(t), t, k), ...(flere ? { tolkFlere: (t: string) => { const l = flere(t); return l.length === 1 ? [vurder(l[0], t, k)] : l.map((x) => (/^Leste «/.test(x.advarsel ?? '') ? vurder(x, '', k) : x)); } } : {}) };
}
