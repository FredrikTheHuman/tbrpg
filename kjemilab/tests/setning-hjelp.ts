/** Fasiten for hele setninger, i en kortform som er lett å skrive og lese: «NaCl 4-8g + H2O 100mL T>40 ; gjør:varm». */
import type { Action } from '../src/lab/types.ts';
import type { Kommando } from '../src/ui/kommandotolk.ts';
import { reagenser } from '../src/ui/setningsramme.ts';

const tall = (s: string) => +s.replace(',', '.');
/** 5 er 5 ± 3 %, 4-8 er et område, > og < er grenser. */
function innen(v: number | undefined, krav: string): boolean {
  if (v === undefined) return false; if (krav[0] === '>') return v > tall(krav.slice(1)); if (krav[0] === '<') return v < tall(krav.slice(1));
  const [a, b] = krav.split('-').map(tall); return b === undefined ? Math.abs(v - a) <= Math.abs(a) * 0.03 + 1e-9 : v >= a && v <= b;
}
const GJOR: Record<string, RegExp> = { tenn: /"a":"tenn"/, rør: /"a":"r(?:ør|ist)"/, varm: /"felt":"varme"|"a":"tenn"/, mål: /"a":"les-av"/, hell: /"a":"hell"/, kjøl: /"T":\s?-?\d|"H2O".*"g"|isbad|"felt":"varme","verdi":0|glasskar/, filtrer: /"a":"filtrer"/, plasser: /"a":"plasser"/, titrer: /"a":"titrer"/, vent: /"a":"vent"/, tøm: /"a":"tøm"/, fjern: /"a":"fjern"/ };
/** Alle beskjedene et svar gir. */
export const sagt = (c: Kommando): string => (c.slag === 'ukjent' ? c.feil : c.slag === 'handling' ? `${c.tekst} ${c.merk ?? ''}` : c.slag === 'velg' ? c.svar ?? '' : c.slag === 'tilsett' ? (c.flere ?? [c.tolkning]).map((t) => t.advarsel ?? t.feil ?? '').join(' ') : '');

/**
 * Leddene skilles med «;». «NaCl 4-8g + H2O 100mL T>40» er stoffer i samme glass, «A|B» er to like gode svar, og «*» er enhver mengde.
 * Andre ledd: «gjør:tenn», «sier:ord», «ikke:H2O», «i:beger1», «fram:vekt», «ikkefram:vekt», «først:H2O», «spør:ord», «styring:angre», «velg».
 */
export function sjekk(c: Kommando, skal: string): string[] {
  const feil: string[] = [], tekst = sagt(c), spor = JSON.stringify(c.handlinger), brukt = new Set<number>(), R = reagenser(c), til = (r: unknown): string | undefined => (c.handlinger.find((a) => a.a === 'tilsett' && a.hva === r) as Extract<Action, { a: 'tilsett' }> | undefined)?.til;
  let stoffer = false;
  for (const ledd of skal.split(/\s;\s/)) {
    const m = /^(spør|gjør|sier|ikke|ikkefram|i|fram|først|styring|velg|åpne)(?::(.+))?$/.exec(ledd.trim());
    if (m) {
      const x = m[2] ?? '';
      const ok = m[1] === 'spør' ? c.slag === 'ukjent' && tekst.toLowerCase().includes(x.toLowerCase()) : m[1] === 'gjør' ? GJOR[x].test(spor) : m[1] === 'sier' ? tekst.toLowerCase().includes(x.toLowerCase()) : m[1] === 'ikke' ? !R.some((r) => r.sub === x) : m[1] === 'i' ? R.every((r) => til(r) === x)
        : m[1] === 'fram' ? spor.includes(`"a":"ta-fram","type":"${x}"`) || c.slag === 'utstyr' && c.def.id === x : m[1] === 'ikkefram' ? !spor.includes(`"type":"${x}"`) : m[1] === 'først' ? R[0]?.sub === x : m[1] === 'styring' ? c.slag === 'styring' && c.hva === x : m[1] === 'åpne' ? c.slag === 'apne' && (!x || JSON.stringify(c).includes(x)) : c.slag === 'velg' && (!x || c.objekt.id === x);
      if (!ok) feil.push(ledd.trim()); continue;
    }
    stoffer = true; const glass = new Set<unknown>();
    for (const del of ledd.trim().split(/\s\+\s/)) {
      const [navn, ...krav] = del.trim().split(/\s+/), id = navn.split('|');
      const nr = R.findIndex((x, i) => !brukt.has(i) && id.includes(x.sub)), r = R[nr]; if (!r) { feil.push(`mangler ${del}`); continue; }
      brukt.add(nr); glass.add(til(r));
      for (const k of krav) {
        if (k === '*') continue; const p = /^T(.+)$/.exec(k), q = /^([\d.,<>-]+)(mL|g|dr|M|%|mol)$/.exec(k);
        const v = p ? (r.T ?? 20) : q ? { mL: r.mL ?? (r.drops !== undefined ? r.drops * 0.05 : undefined), g: r.g, dr: r.drops, M: r.M, mol: r.mol, '%': r.pst }[q[2] as 'mL'] : undefined;
        if (!innen(v, p ? p[1] : q?.[1] ?? '')) feil.push(`${navn}: ${k}, fikk ${v}`);
      }
    }
    if (glass.size > 1 || glass.has(undefined) && ledd.includes(' + ')) feil.push('ikke i samme glass');
  }
  if (stoffer) R.forEach((r, i) => { if (!brukt.has(i)) feil.push(`for mye: ${r.sub}`); });
  return feil;
}
