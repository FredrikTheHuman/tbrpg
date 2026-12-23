/** Lagrede benker: navngitte øyeblikksbilder i nettleseren, og en kort tekst som kan kopieres og limes inn igjen. */
import { lager } from './dom.ts';

export interface Benk { navn: string; tid: number; data: unknown }
const NOKKEL = 'oppsett', MAKS = 30;

export const benker = (): Benk[] => lager.hent<Benk[]>(NOKKEL, []).filter((b) => b && typeof b.navn === 'string' && erBenk(b.data));
const skriv = (l: Benk[]): boolean => lager.sett(NOKKEL, l.slice(0, MAKS));

/** Et navn som ikke er i bruk: «Benk», «Benk 2» … */
export function ledigNavn(onske: string, l = benker()): string { const n = onske.trim().slice(0, 50) || 'Benk'; if (!l.some((b) => b.navn === n)) return n; let i = 2; while (l.some((b) => b.navn === `${n} ${i}`)) i++; return `${n} ${i}`; }
/** Lagrer øverst i lista. Samme navn skrives over. false: huskes bare til siden lukkes. */
export function lagreBenk(navn: string, data: unknown, tid = Date.now()): boolean { return skriv([{ navn, tid, data }, ...benker().filter((b) => b.navn !== navn)]); }
export function slettBenk(navn: string): Benk | null { const l = benker(), b = l.find((x) => x.navn === navn) ?? null; if (b) skriv(l.filter((x) => x !== b)); return b; }
/** Legger en slettet benk tilbake der den hørte hjemme i lista. */
export function angreSlett(b: Benk): void { skriv([...benker().filter((x) => x.navn !== b.navn), b].sort((x, y) => y.tid - x.tid)); }
export function dopOm(fra: string, til: string): string { const l = benker(), b = l.find((x) => x.navn === fra), n = til.trim().slice(0, 50); if (!b || !n || n === fra) return fra; b.navn = ledigNavn(n, l.filter((x) => x !== b)); skriv(l); return b.navn; }

/** Ser dette ut som en benk? Sjekkes før den gamle benken ryddes bort. */
export function erBenk(d: unknown): boolean {
  const b = d as { objekter?: unknown; tubes?: unknown; hendelser?: unknown; journal?: { linjer?: unknown; serier?: unknown } } | null;
  return !!b && typeof b === 'object' && Array.isArray(b.objekter) && Array.isArray(b.tubes) && Array.isArray(b.hendelser) && Array.isArray(b.journal?.linjer) && typeof b.journal?.serier === 'object' && b.objekter.every((o: unknown) => !!o && typeof (o as { id?: unknown }).id === 'string' && typeof (o as { type?: unknown }).type === 'string');
}
/** Teksten man kan sende til andre. Måleseriene er lange og blir ikke med. */
export function tilTekst(data: unknown): string { const d = data as { journal: object }; return JSON.stringify({ ...d, journal: { ...d.journal, serier: {}, spektre: [] } }); }
export function fraTekst(s: string): unknown | null { const t = s.trim(), i = t.indexOf('{'), j = t.lastIndexOf('}'); if (i < 0 || j < i) return null; try { const d: unknown = JSON.parse(t.slice(i, j + 1)); return erBenk(d) ? d : null; } catch { return null; } }
