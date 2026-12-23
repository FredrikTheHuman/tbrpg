/** Felles for testene av skrivefeltet: en virkelig benk, og en kortform av svaret som er lett å lese. */
import { FORSOK } from '../src/handbook/index.ts';
import type { Action, LabObject } from '../src/lab/types.ts';
import { World } from '../src/lab/world.ts';
import { tolkKontekst, type TolkKontekst } from '../src/ui/finn.ts';
import { lagTjenester } from '../src/ui/koble.ts';
import type { Kommando } from '../src/ui/kommandotolk.ts';

/** Benken slik den står første gang man åpner labben: kobbersulfat i et beger, en tom kolbe og et tomt, lite beger. */
export const START: Action[] = [
  { a: 'ta-fram', type: 'begerglass', id: 'beger1', storrelse: '250', at: [-0.13, 0.03], etikett: 'CuSO₄', innhold: [{ sub: 'CuSO4', M: 0.4, mL: 120 }] },
  { a: 'ta-fram', type: 'erlenmeyerkolbe', id: 'kolbe1', storrelse: '250', at: [0.03, -0.07] },
  { a: 'ta-fram', type: 'begerglass', id: 'beger2', storrelse: '100', at: [0.15, 0.05] },
];
export function benk(start: Action[] = START) {
  const w = new World(), T = lagTjenester({ world: w, tid: { pause: false, fart: 1 }, forsok: () => FORSOK });
  for (const a of start) w.do(a, { straks: true });
  let valgt: string | null = null, sist: string | null = null;
  const hent = (id: string | null): LabObject | null => (id ? w.objects.get(id) ?? null : null);
  return { w, T, velg: (id: string | null) => { valgt = id; }, sist: (id: string | null) => { sist = id; }, k: (): TolkKontekst => tolkKontekst(T, hent(valgt), hent(sist)) };
}

const reagens = (r: Record<string, unknown>) => `${r.sub}${r.mL != null ? ` ${r.mL}mL` : ''}${r.g != null ? ` ${r.g}g` : ''}${r.drops != null ? ` ${r.drops}dr` : ''}${r.M != null ? ` ${r.M}M` : ''}${r.pst != null ? ` ${r.pst}%` : ''}${r.T != null ? ` ${r.T}°C` : ''}`;
function handling(a: Action): string {
  const x = a as unknown as Record<string, unknown>;
  switch (a.a) {
    case 'tilsett': return `${reagens(x.hva as never)}→${x.til}`;
    case 'ta-fram': return `fram ${x.type}${x.storrelse ? ` ${x.storrelse}` : ''}${x.state ? ` ${Object.values(x.state as object).join()}` : ''}`;
    case 'plasser': return `${x.id} i ${x.i}${x.slot ? `.${x.slot}` : ''}`;
    case 'hell': case 'pipetter': case 'filtrer': return `${a.a} ${x.fra}→${x.til ?? x.trakt}${x.mL ? ` ${x.mL}mL` : ''}`;
    case 'koble': return `${x.med} ${x.fra}${x.kontaktFra ? `.${x.kontaktFra}` : ''}–${x.til}${x.kontaktTil ? `.${x.kontaktTil}` : ''}`;
    case 'sett': return `${x.id}.${x.felt}=${x.verdi}`;
    case 'test': return `test ${x.i} med ${x.verktoy}${x.hvor ? ` (${x.hvor})` : ''}`;
    case 'vent': return `vent ${x.s ?? JSON.stringify(x.til)}`;
    case 'titrer': return `titrer ${JSON.stringify(x.til)}`;
    default: return `${a.a} ${x.id ?? x.fra ?? ''}`;
  }
}
/** «NaCl 5g→beger1 + rør beger1», «ukjent: …», «åpne oppslag losing». */
export function kort(c: Kommando): string {
  if (c.slag === 'ukjent') return `ukjent: ${c.feil}`;
  if (c.slag === 'styring') return `styring ${c.hva}`;
  if (c.slag === 'apne') return `åpne ${c.panel}${c.data ? ` ${c.data}` : ''}`;
  if (c.slag === 'velg') return `velg ${c.objekt.id}${c.svar ? `: ${c.svar}` : ''}`;
  if (c.slag === 'tilsett' && !c.handlinger.length) return `flaske: ${(c.flere ?? [c.tolkning]).map((t) => (t.reagens ? reagens(t.reagens as never) : t.feil)).join(' + ')}`;
  return c.handlinger.map(handling).join(' + ');
}
