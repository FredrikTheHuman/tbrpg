/**
 * Stofftolkingen i skrivefeltet skal ikke gjette. Reglene for hva som er samme ord, ligger i src/chem/lesning.ts. Her slipper bare sikre treff
 * og små skrivefeil i lange navn gjennom, skrivefeil sies fra om, og det foreslås stoffer som kan ha vært ment.
 */
import { lesning, navnPaa } from '../chem/lesning.ts';
import { avstand, normaliser } from '../chem/search.ts';
import type { Substance } from '../chem/types.ts';
import type { KjemiTjeneste, Tolkning, Treff } from './tjenester.ts';
export { lesning } from '../chem/lesning.ts';

const eller = (l: string[]) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} eller ${l.at(-1)}`);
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
  const s = t.stoff, finsIkke = (ord: string): Tolkning => { const f = mente(ord, k); return { feil: `Fant ikke «${ord}».${f.length ? ` Mente du ${eller(f.map((x) => x.via ?? x.stoff.navn))}?` : ''}`, forslag: f }; };
  if (!s) return t.rest && t.forslag?.length && /^Fant ikke/.test(t.feil ?? '') ? finsIkke(t.rest) : t;
  const lest = /^Leste «(.+?)» som [^«»]*?\.(?= |$)/.exec(t.advarsel ?? ''), ord = lest?.[1] ?? stoffordet(tekst.replace(/\s+(?:oppi|opp i|ned i|i|på|til)\s+.+$/i, '')), n = normaliser(ord);
  if (!lest && /^\p{Ll}$/u.test(ord)) return { feil: `Fant ikke «${ord}».` }; // «20 mL s» er noe halvskrevet, ikke svovel
  if (n.length < 2 || (!lest && (n.length < 4 || /\d|[A-Z][a-z]?[A-Z(]/.test(ord)))) return t;
  const svar = lesning(ord, s), uten = lest ? t.advarsel!.slice(lest[0].length).trim() : t.advarsel ?? '';
  if (!lest) {
    // Oppslaget var sikkert. Bare korte ord og små skrivefeil ses på en gang til; alt annet er former og bøyninger det kjenner bedre enn vi gjør her.
    if (svar === 'sikkert' || navnPaa(s).some((x) => x.length > 2 && (n.includes(x) || x.includes(n)))) return t;
    if (svar === 'usikkert' && n.length > 5) return t;
  }
  if (svar === 'usikkert') return finsIkke(ord);
  const { advarsel: _, ...rest } = t, adv = [svar === 'skrivefeil' ? `Leste «${ord}» som ${s.navn}.` : '', uten].filter(Boolean).join(' ');
  return { ...rest, ...(adv ? { advarsel: adv } : {}) };
}

/** Den samme kjemitjenesten, uten gjetning. */
export function sikkerKjemi<T extends KjemiTjeneste>(k: T): T {
  const flere = k.tolkFlere;
  return { ...k, tolk: (t: string) => vurder(k.tolk(t), t, k), ...(flere ? { tolkFlere: (t: string) => { const l = flere(t); return l.length === 1 ? [vurder(l[0], t, k)] : l.map((x) => (/^Leste «/.test(x.advarsel ?? '') || !x.stoff ? vurder(x, '', k) : x)); } } : {}) };
}
