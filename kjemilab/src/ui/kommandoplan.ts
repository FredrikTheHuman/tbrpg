/** Handlingene bak ordene: «varm opp», «mål pH», «bland», «løs», «koble» … Hver funksjon gir en ferdig liste med handlinger, og en setning som sier hva som skal skje. */
import type { Reagens } from '../chem/types.ts';
import { randvolum } from '../lab/catalog.ts';
import type { Action, LabObject, ObjId } from '../lab/types.ts';
import { etter, finnAlle, finnObjekt, finnUtstyrITekst, iEksempel, iSetning, kommende, liten, stor, type TolkKontekst, type Utstyrstreff } from './finn.ts';
import type { Kommando } from './kommandotolk.ts';
import { torrvare } from '../chem/parse.ts';
import { mengdeTekst, reagensNavn } from './kontekst.ts';
import { stoffordet } from './sikker.ts';
import type { Tolkning } from './tjenester.ts';

export const ukjent = (feil: string, mente?: string[], bytt?: string): Kommando => ({ slag: 'ukjent', feil, handlinger: [], ...(mente?.length ? { mente, ...(bytt !== undefined ? { bytt } : {}) } : {}) });
/** Ordet er ikke et stoff laben er sikker på. Forslagene kan velges i lista. */
export const ukjentStoff = (t: Tolkning): Kommando => ukjent(t.savnet && t.feil || t.feil && !t.forslag?.length ? t.feil : `${t.feil ?? 'Hvilket stoff?'} Velg i lista, eller skriv navnet helt ut.`, t.forslag?.map((x) => x.via ?? x.stoff.navn));
const gjor = (tekst: string, handlinger: Action[], merk?: string): Kommando => ({ slag: 'handling', tekst, handlinger, ...(merk ? { merk } : {}) });
const har = (o: LabObject, tag: string, k: TolkKontekst) => !!k.def(o)?.tags.includes(tag as never);
const norskTall = (n: number) => String(n).replace('.', ',');
const lest = (s: string) => +s.replace(',', '.');

// ---------------------------------------------------------------- hvilket glass

const FLASKE = new Set(['reagensflaske', 'sproyteflaske']);
const rommer = (o: LabObject, k: TolkKontekst) => { const d = k.def(o); return d?.storrelser?.find((s) => s.id === (o.storrelse ?? d.standard ?? d.storrelser![0].id))?.mL ?? d?.kapasitet ?? 100; };
export const fullt = (o: LabObject, k: TolkKontekst) => { const i = k.innhold?.(o); return !i || i.mL > 0.01 || i.g > 1e-3; };

/** Glasset man mest sannsynlig mener når det ikke er nevnt: det valgte, det siste, ellers det første med noe i. */
export function aktuelt(k: TolkKontekst, slag: 'innhold' | 'glass', ok: (o: LabObject, k: TolkKontekst) => boolean = () => true): LabObject | null {
  const l = k.objekter.filter((o) => o.mix && !har(o, 'trakt', k) && ok(o, k) && (slag === 'glass' || fullt(o, k)));
  return l.find((o) => o === k.valgt) ?? l.find((o) => o === k.sist) ?? l.find((o) => fullt(o, k) && !FLASKE.has(o.type)) ?? l.find((o) => !FLASKE.has(o.type)) ?? l[0] ?? null;
}
/** Ta fram noe nytt og bruk det videre i samme setning. */
export function ny(u: Pick<Utstyrstreff, 'def' | 'storrelse' | 'state'>, k: TolkKontekst, H: Action[]): LabObject { const a = nyI(u, etter(k, H)); H.push(a); return kommende(a); }
/** Handlingen som tar det fram. */
export const nyI = (u: Pick<Utstyrstreff, 'def' | 'storrelse' | 'state'>, k: TolkKontekst): Extract<Action, { a: 'ta-fram' }> => ({ a: 'ta-fram', type: u.def.id, id: k.nyId(u.def.id), storrelse: u.storrelse, ...(u.state ? { state: u.state } : {}) });
const nyAv = (navn: string, k: TolkKontekst, H: Action[], storrelse?: string) => { const u = finnUtstyrITekst(navn)!; return ny({ ...u, storrelse: storrelse ?? u.storrelse }, k, H); };
/** Det som alt står på benken og er ledig, ellers et nytt. */
const finnEllerTa = (type: string, navn: string, k: TolkKontekst, H: Action[], ok: (o: LabObject) => boolean = () => true) => k.objekter.find((o) => o.type === type && ok(o)) ?? nyAv(navn, k, H);
const barn = (id: ObjId, k: TolkKontekst) => k.objekter.filter((o) => o.parent?.id === id);

export function utstyr(u: Utstyrstreff, k: TolkKontekst): Kommando {
  const H: Action[] = []; for (let i = 0; i < u.antall; i++) ny(u, k, H);
  return { slag: 'utstyr', def: u.def, storrelse: u.storrelse, antall: u.antall, handlinger: H };
}
/** Plassen stoffet tar i glasset (mL). Pulver og korn ligger løst, så et gram tar omtrent en milliliter. */
export const romfang = (r: Reagens): number => r.mL ?? (r.drops !== undefined ? r.drops * 0.05 : r.g ?? 0);
/** Glasset eller flaska som er stor nok: den minste som har god plass, og et glasskar når det er mer enn en liter. */
export const storNok = (mL: number, l: number[]): string | null => { const s = l.find((x) => mL <= x); return s ? String(s) : null; };
/** Hvert stoff i sin egen flaske på benken, med navn på. */
export function flasker(l: Tolkning[], k: TolkKontekst): Action[] {
  const H: Action[] = [];
  for (const { reagens: r, stoff: s } of l) if (r) {
    const st = storNok(romfang(r), [100, 250, 500, 1000]), type = st ? 'reagensflaske' : 'glasskar';
    H.push({ a: 'ta-fram', type, id: etter(k, H).nyId(type), ...(st ? { storrelse: st } : {}), innhold: [r], etikett: reagensNavn(s, r) });
  }
  return H;
}

// ---------------------------------------------------------------- mengder som ikke er oppgitt

const KJOKKEN = /(?<![\wæøå])(?:gjær|pulver|krystaller|korn|fast|marmor|vitamin c|c-vitamin)(?![\wæøå])/i;
const STYKKE = /(?:spiker|spikre|biter?|strimmel|strimler|bånd|tablett(?:er)?|isbiter?|klump(?:er)?)(?:en|et|ene)?$/i;
const LOSNING = /løsning|\d\s*m\b|mol\s?\/\s?l|molar|konsentrert|kons\.|fortynnet|mettet|\(aq\)|%/i;
/** Navn som betyr at stoffet er løst: «litt lut» er noen mL, ikke korn av natriumhydroksid. */
const LUT = /lut(?:en|a)?$/i;
/** Stoffer der et par gram i vann ville endt med en eksplosjon. */
const FARLIG = new Set(['Na', 'K', 'Li', 'Rb', 'Cs', 'NaK', 'Ca']);
/** Tolker stoffet, og velger en vanlig mengde når ingen er skrevet. */
export function medMengde(tekst: string, k: TolkKontekst, iVann: boolean | 'løsemiddel' = false): Tolkning {
  const ren = tekst.trim().replace(/^(?:mer|noen|litt mer|enda mer|resten av)\s+/i, ''), t = k.kjemi.tolk(ren), s = t.stoff;
  if (t.reagens || !s || !/^(?:Hvor mye|Oppgi)/.test(t.feil ?? '')) return t;
  // Jod løses nesten ikke i rent vann. Jodet folk har i vann, er en løsning med kaliumjodid
  if (iVann === true && s.id === 'I2' && /^jod(?:et)?$/i.test(stoffordet(ren))) return medMengde(tekst.replace(/jod(?:et)?(?=\s*$)/i, 'jodløsning'), k, iVann);
  const litt = /(?<![\wæøå])(?:litt|bittelitt|en smule|dæsj|skvett)(?![\wæøå])/i.test(tekst), navn = t.navn ?? stoffordet(ren), losning = LOSNING.test(ren) || t.losning || LUT.test(navn), fast = s.fase === 's' && !losning && (t.fast || litt && !s.klasse.includes('indikator') || s.klasse.includes('metall') || s.klasse.includes('ikke-metall') || !s.losning || iVann || KJOKKEN.test(navn) || torrvare(navn));
  const vare = s.blanding?.per === '100g', ett = /plomme|hvite/i.test(ren) || s.fase === 's' && !litt && !FARLIG.has(s.id) && !/^(?:en|et|ei)\s|(?:tråd|bånd|folie|ull|skall)$/i.test(ren) ? k.kjemi.tolk(`en ${ren}`) : undefined;
  if (ett?.reagens && ett.stoff?.id === s.id) return { ...ett, advarsel: ['Mengden var ikke oppgitt. Bruker ett stykke.', ett.advarsel].filter(Boolean).join(' ') }; // «sølvskjeen», «eggeplommen»
  const forsok = vare ? (s.stykk ? ['1 stk'] : [litt ? '0,5 g' : s.klasse.includes('indikator') ? '5 g' : '2 g']) : s.klasse.includes('indikator') ? (/saft|te$/i.test(ren) ? ['5 mL', '5 g'] : ['3 dråper', '5 mL', '5 g']) : /isbiter?$/i.test(ren) ? ['3'] : FARLIG.has(s.id) ? ['0,1 g'] : STYKKE.test(ren) ? ['1 stk', '3 cm', '2 g'] : fast ? [litt ? '0,5 g' : '2 g', '50 mL'] : [litt ? '5 mL' : '50 mL', litt ? '0,5 g' : '2 g', '1 stk'];
  for (const m of forsok) {
    const n = k.kjemi.tolk(`${m} ${ren}`); if (!n.reagens) continue;
    const M = /^Konsentrasjonen var ikke oppgitt\. Bruker (.+?)\.$/.exec(n.advarsel ?? '')?.[1], hva = m === '3' ? '3 biter' : m.replace('1 stk', 'ett stykke');
    return { ...n, advarsel: M ? `Mengden var ikke oppgitt. Bruker ${hva} med ${M}.` : `Mengden var ikke oppgitt. Bruker ${hva}.${n.advarsel ? ` ${n.advarsel}` : ''}` };
  }
  return t;
}

/** «Eddik i reagensrøret»: når laben velger mengden selv, velger den en som får plass i glasset. */
export function passelig(les: string, t: Tolkning, ledig: number, k: TolkKontekst): Tolkning {
  if ((t.reagens?.mL ?? 0) <= ledig || ledig < 2) return t; const V = [100, 50, 25, 20, 10, 5, 2, 1].find((x) => x <= ledig * 0.7) ?? 1, ny = k.kjemi.tolk(`${V} mL ${les.replace(/^(?:litt|en|et|ei)\s+/i, '')}`);
  return ny.reagens ? { ...ny, advarsel: ['Mengden var ikke oppgitt. Bruker ' + V + ' mL.', ny.advarsel].filter(Boolean).join(' ') } : t;
}
/** Løsemidler faste stoffer legges i som de er, i motsetning til to vannløsninger som blandes. */
export const losemiddel = (s: Tolkning['stoff']): boolean => s?.fase === 'l' && s.klasse.includes('løsemiddel');

interface Mal { mal: LabObject | null; nytt: Utstyrstreff | null }
type Tilsett = Extract<Kommando, { slag: 'tilsett' }>;
/** Ha stoffene i glasset som er nevnt eller valgt, ellers i en flaske. null: ukjent stoff. */
export function tilsett(deler: (string | Tolkning)[], til: Mal, k: TolkKontekst, ror = false, flaske = false): Kommando | null {
  const l = deler.map((x) => (typeof x === 'string' ? medMengde(x, k) : x)); if (l.some((x) => !x.stoff && !x.reagens)) return null;
  const feil = l.find((x) => !x.reagens), v = k.valgt, o = til.mal ?? (til.nytt || flaske || !v?.mix || FLASKE.has(v.type) || har(v, 'trakt', k) ? null : v);
  if (feil) return { slag: 'tilsett', tolkning: feil, mal: til.mal, malErValgt: false, handlinger: [] };
  if (o && !o.mix) return ukjent(`${stor(iSetning(o, k))} kan ikke ha innhold. Velg et glass, for eksempel «50 mL vann i begeret».`);
  const H: Action[] = [], g = o ?? (til.nytt ? ny(til.nytt, k, H) : null);
  if (g?.mix) deler.forEach((x, i) => { if (typeof x === 'string' && /^Mengden var ikke oppgitt/.test(l[i].advarsel ?? '')) l[i] = passelig(x, l[i], randvolum(g) - (til.mal || o ? Math.max(0, k.innhold?.(g)?.mL ?? 0) : 0), k); });
  const ut: Tilsett = { slag: 'tilsett', tolkning: l[0], ...(l.length > 1 ? { flere: l } : {}), mal: o, ...(til.nytt && !o ? { nyttMal: til.nytt } : {}), malErValgt: !!o && !til.mal, handlinger: H };
  if (!g) return ut;
  if (!g.mix) return ukjent(`${til.nytt!.def.navn} kan ikke ha innhold. Velg et glass, for eksempel «50 mL vann i et beger».`);
  H.push(...l.map((x): Action => ({ a: 'tilsett', til: g.id, hva: x.reagens! })));
  if (ror) { H.push({ a: 'rør', id: g.id }); ut.sa = 'og rør'; }
  return ut;
}
const VANN = /^(?:destillert |rent |kaldt |varmt |lunkent |kokende )?vann(?:et)?$/i;
const VAESKE = (t: Tolkning) => t.reagens?.mL ?? (t.reagens?.drops ?? 0) * 0.05;
/** Et tomt glass på benken med god nok plass, ellers et nytt beger. */
export function blandeglass(k: TolkKontekst, mL: number): Mal {
  const passer = (o: LabObject) => /^(?:begerglass|erlenmeyerkolbe)$/.test(o.type) && !!k.innhold && !fullt(o, k) && !k.opptatt?.has(o.id) && !barn(o.id, k).length && rommer(o, k) >= mL * 1.15, l = k.objekter.filter(passer);
  const o = l.find((x) => x === k.valgt) ?? l.find((x) => x.type === 'begerglass') ?? l[0]; if (o) return { mal: o, nytt: null };
  return { mal: null, nytt: finnUtstyrITekst(`${mL * 1.15 <= 100 ? 100 : mL * 1.15 <= 250 ? 250 : mL * 1.15 <= 400 ? 400 : mL * 1.15 <= 600 ? 600 : 1000} mL begerglass`) };
}
/** Flere stoffer i samme glass, i den rekkefølgen de er skrevet. Vann går før syre. */
export function bland(tekst: string, til: Mal | null, k: TolkKontekst, slag: 'bland' | 'losning' | 'i' = 'bland'): Kommando | null {
  const biter = /\+/.test(tekst) ? [] : k.kjemi.tolkFlere?.(tekst) ?? [], ferdig = biter.length > 1 && biter.every((x) => x.reagens);
  const deler = ferdig ? [] : tekst.split(/\s*\+\s*|\s*&\s*|\s*,(?!\d)\s*|\s+(?:og|med|sammen med|and|with)\s+/i).map((x) => x.trim()).filter(Boolean);
  let vaat: boolean | 'løsemiddel' | undefined; const iVann = () => (vaat ??= deler.some((x) => VANN.test(x)) || deler.some((x) => losemiddel(k.kjemi.tolk(x).stoff)) && 'løsemiddel');
  // Etter det første ordet som ikke er et stoff, er det ikke noe mer å lese
  const l: Tolkning[] = ferdig ? biter : []; for (const x of deler) { const q = VANN.test(x) ? `100 mL ${x}` : x, lest = k.kjemi.tolk(q), t = medMengde(q, k, !!lest.stoff && !lest.reagens && iVann()); l.push(t); if (!t.stoff) break; }
  const uk = l.findIndex((x) => !x.stoff); if (l[uk]?.forslag?.length) return ukjentStoff(l[uk]);
  if (uk >= 0 || !l.length) return ukjent(`Fant ikke «${deler[uk] ?? tekst}». Skriv for eksempel «bland 50 mL eddik og 2 g natron».`);
  const uten = l.find((x) => !x.reagens); if (uten) return { slag: 'tilsett', tolkning: uten, mal: til?.mal ?? null, malErValgt: false, handlinger: [] };
  const vann = l.findIndex((x) => x.stoff!.id === 'H2O'), sterk = l.findIndex((x) => x.stoff!.klasse.includes('syre') && (x.reagens!.M ?? 0) > 3);
  if (vann > sterk && sterk >= 0) l.unshift(...l.splice(vann, 1));
  return tilsett(l, til ?? blandeglass(k, l.reduce((s, x) => s + VAESKE(x), 0)), k, slag !== 'i' && l.length > 1);
}

// ---------------------------------------------------------------- fylle og fortynne

/** «Halvfullt», «tre kvart fullt»: hvor mye av glasset som skal fylles. */
const FYLLGRAD = /(?:^|\s+)((?:halv|(?:tre ?)?kvart ?)(?:veis|fullt?|fulle)|(?:opp |helt )?til (?:streken|målestreken|merket))(?=\s|$)/i;
/** «Til 150 ml»: det som skal være i glasset til slutt. */
const FYLL_TIL = /(?:^|\s+)(?:opp\s+)?til\s+(\d+(?:[.,]\d+)?\s*(?:ml|cl|dl|l|liter))(?=\s|$)/i;
export function fyll(alt: string, k: TolkKontekst): Kommando {
  const grad = FYLLGRAD.exec(alt)?.[1] ?? '', opp = FYLL_TIL.exec(alt), rest = alt.replace(FYLL_TIL, '').replace(FYLLGRAD, '').replace(/\s+(?:helt\s+)?full(?=\s+med\s|$)/i, '');
  const m = /^(.+?)\s+med\s+(.+)$/i.exec(rest), i = /^(.+?)\s+(?:i|oppi|på)\s+(.+)$/i.exec(rest), bare = /^(?:opp\s+)?med\s+(.+)$/i.exec(rest.trim()), hva = bare ? bare[1] : m ? m[2] : i ? i[1] : opp || /til/i.test(grad) ? 'vann' : '', kar = bare ? '' : m ? m[1] : i ? i[2] : rest.trim();
  const H: Action[] = []; let o = kar ? finnObjekt(kar, k) : aktuelt(k, 'glass');
  if (!o && !m && !i && !bare && hva !== 'vann') { const t = tilsett([rest], { mal: aktuelt(k, 'glass'), nytt: null }, k); if (t) return t; }
  const u = o ? null : finnUtstyrITekst(kar); if (u) o = ny(u, k, H);
  if (/brenner/i.test(kar) && hva) { // bunsenbrenneren går på gass, så det er spritbrenneren som kan fylles
    H.length = 0; const b = finnEllerTa('alkoholbrenner', 'spritbrenner', k, H), t = medMengde(hva, k); if (!t.reagens) return ukjentStoff(t);
    return { slag: 'handling', tekst: `Fyll spritbrenneren med ${mengdeTekst(t.reagens)} ${t.stoff!.navn}`, ...(t.advarsel ? { merk: t.advarsel } : {}), handlinger: [...H, { a: 'tilsett', til: b.id, hva: t.reagens }] };
  }
  if (!o?.mix) return ukjent(`Skriv hva du vil fylle, for eksempel «fyll begeret med vann» eller «fyll byretta med 0,1 M NaOH».`);
  // «Fyll glasset halvfullt»: er det første glasset alt halvfullt, er det et annet som menes
  if (grad && /^(?:et |ett )?glass(?:et)?$/i.test(kar) && (k.innhold?.(o)?.mL ?? 0) > rommer(o, k) * 0.2) o = blandeglass(k, 50).mal ?? ny(blandeglass(k, 150).nytt!, k, H);
  const byr = o.type === 'byrette', n = iSetning(o, k), andel = byr || /til/i.test(grad) ? 1 : /^tre/i.test(grad) ? 0.75 : /^kvart/i.test(grad) ? 0.25 : grad ? 0.5 : 0.7;
  if (!hva && !byr) return ukjent(`Hva skal ${n} fylles med? Skriv for eksempel «fyll ${iEksempel(o, k)} med vann».`);
  const tolket = k.kjemi.tolk(hva || '0,1 M natriumhydroksid'), plass = rommer(o, k), inne = k.innhold?.(o)?.mL ?? 0, maal = opp && k.kjemi.tolk(`${opp[1]} vann`).reagens?.mL, igjen = maal ? maal - inne : Math.max(1, plass * andel - inne), mL = maal ? +igjen.toFixed(1) : Math.round(igjen / 5) * 5 || 5;
  if (igjen <= 0) return ukjent(`Det er alt ${norskTall(+inne.toFixed(0))} mL i ${n}. Skriv et større volum, for eksempel «fyll ${iEksempel(o, k)} til ${Math.ceil(inne / 50 + 1) * 50} mL».`);
  const t = tolket.reagens ? tolket : tolket.stoff ? k.kjemi.tolk(`${mL} mL ${hva || '0,1 M natriumhydroksid'}`) : tolket;
  if (t.forslag?.length && !t.stoff) return ukjentStoff(t);
  if (!t.reagens) return t.stoff ? { slag: 'tilsett', tolkning: t, mal: o, malErValgt: false, handlinger: [] } : ukjent(`Fant ikke «${hva}». Skriv for eksempel «fyll ${iEksempel(o, k)} med vann».`);
  const til = etter(k, H).objekter.find((x) => x.id === o!.id)!;
  return { slag: 'tilsett', tolkning: t, mal: til, malErValgt: false, handlinger: [...H, { a: 'tilsett', til: til.id, hva: t.reagens }] };
}
export function fortynn(rest: string, k: TolkKontekst): Kommando {
  const til = /\btil\s+([\d.,]+)\s*mL/i.exec(rest), med = /(?:med\s+)?([\d.,]+)\s*mL(?:\s+vann)?/i.exec(rest.replace(til?.[0] ?? '§', '')), q = rest.replace(til?.[0] ?? '§', '').replace(med?.[0] ?? '§', '').replace(/\s*(?:med\s*)?vann$/i, '').replace(/\s*med$/i, '').trim();
  const o = q ? finnObjekt(q, k) : aktuelt(k, 'innhold'); if (!o?.mix) return ukjent(q ? `Fant ikke «${q}» på benken. Skriv for eksempel «fortynn begeret med 50 mL vann».` : 'Det er ikke noe å fortynne ennå. Skriv for eksempel «fortynn begeret med 50 mL vann».');
  const V = k.innhold?.(o)?.mL ?? 50, mL = til ? lest(til[1]) - V : med ? lest(med[1]) : Math.max(5, Math.min(rommer(o, k) - V, Math.round(V))); if (!(mL > 0)) return ukjent(`Det er alt ${norskTall(+V.toFixed(0))} mL i ${iSetning(o, k)}. Skriv et større volum, for eksempel «fortynn til ${Math.ceil(V / 50 + 1) * 50} mL».`);
  const t = k.kjemi.tolk(`${norskTall(+mL.toFixed(1))} mL vann`);
  return { slag: 'tilsett', tolkning: t, mal: o, malErValgt: !q, sa: 'og rør', handlinger: [{ a: 'tilsett', til: o.id, hva: t.reagens! }, { a: 'rør', id: o.id }] };
}

// ---------------------------------------------------------------- varme og kulde

/** Varmekilden glasset står på eller over. */
function varmekilde(o: LabObject, k: TolkKontekst): LabObject | null {
  let p = o.parent && k.objekter.find((x) => x.id === o.parent!.id); if (p?.type === 'leirtrekant') p = p.parent && k.objekter.find((x) => x.id === p!.parent!.id); if (!p) return null;
  return har(p, 'varmekilde', k) ? p : barn(p.id, k).find((x) => har(x, 'varmekilde', k)) ?? null;
}
const IKKE_VARME = /^(?:byrette|malekolbe|malesylinder|u-ror|reagensflaske|sproyteflaske|gassproyte|skilletrakt|kyvette|kalorimeter)$/;
export function varm(rest: string, k: TolkKontekst, kok = false): Kommando {
  const g = /(?:til|på|to)?\s*(\d+(?:[.,]\d+)?)\s*(?:°\s*C?|grader(?: celsius)?|celsius|C|degrees)\s*$/i.exec(rest), C = g ? lest(g[1]) : /kok(?:er|ing)|boil/i.test(rest) || kok ? 100 : null;
  let q = (g ? rest.slice(0, g.index) : rest).replace(/\s*(?:til (?:den|det) koker|til koking|forsiktig|i vannbad|med .+|over .+|på .+)$/i, '').replace(/^(?:på|i|opp|bort|inn)\s+/i, '').trim();
  if (/^(?:vannet|væsken|løsningen|den|det|alt|blandingen|innholdet)$/i.test(q)) q = '';
  const H: Action[] = []; let o = q ? finnObjekt(q, k) : aktuelt(k, 'innhold');
  if (!o && q) { // «kok 100 mL vann», «varm et beger med vann»
    const fast = medMengde(q, k); if (fast.reagens && fast.stoff!.fase === 's' && fast.reagens.g) { const ror = nyAv('reagensrør', k, H); H.push({ a: 'tilsett', til: ror.id, hva: fast.reagens }); const v = varm('', { ...etter(k, H), valgt: ror }); return v.slag === 'handling' ? gjor(`Ha ${fast.stoff!.navn} i et reagensrør og varm det i flammen`, [...H, ...v.handlinger], fast.advarsel) : v; }
    const t = tilsett([q.replace(/^(?:et beger med|en kolbe med)\s+/i, '')], blandeglass(k, 100), k); if (t?.slag === 'tilsett' && t.handlinger.length) { H.push(...t.handlinger); o = etter(k, H).sist ?? null; }
  }
  if (!o) return ukjent(q ? `Fant ikke «${q}» på benken. Skriv for eksempel «varm opp begeret» eller «kok 100 mL vann».` : 'Det er ikke noe å varme opp ennå. Skriv for eksempel «kok 100 mL vann».');
  if (har(o, 'varmekilde', k)) return avPa(iSetning(o, k), true, k)!;
  const n = iSetning(o, k); if (!o.mix) return ukjent(`${stor(n)} har ikke noe innhold å varme. Skriv for eksempel «varm opp begeret».`);
  if (IKKE_VARME.test(o.type)) return ukjent(`${stor(n)} tåler ikke å varmes. Hell innholdet i et beger først, for eksempel «hell ${iEksempel(o, k)} i et beger».`);
  const til = C === null ? '' : kok || C >= 100 ? ' til det koker' : ` til ${norskTall(C)} °C`;
  if (o.type === 'reagensror') {
    const b = finnEllerTa('bunsenbrenner', 'bunsenbrenner', k, H); if (!b.state.tent) H.push({ a: 'tenn', id: b.id });
    H.push({ a: 'test', verktoy: o.id, i: b.id, hvor: 'flamme', s: 20 }); return gjor(`Hold ${n} i flammen på bunsenbrenneren`, H);
  }
  const kilde = varmekilde(o, k), regul = (id: ObjId) => { H.push({ a: 'sett', id, felt: 'varme', verdi: C === null ? 200 : C >= 90 ? 300 : Math.min(300, Math.round((60 + 2.2 * C) / 5) * 5) }); if (C !== null && C < 90) H.push({ a: 'vent', til: { t: 'temp', obj: o!.id, op: '>', C }, maks: 3600 }, { a: 'sett', id, felt: 'varme', verdi: Math.round((C + 4) / 5) * 5 }); };
  if (kilde?.type === 'varmeplate') { regul(kilde.id); return gjor(`Varm ${n} på varmeplata${til}`, H); }
  if (kilde) { if (!kilde.state.tent) H.push({ a: 'tenn', id: kilde.id }); return gjor(`Varm ${n} over ${iSetning(kilde, k)}`, H); }
  const holder = o.parent && k.objekter.find((x) => x.id === o!.parent!.id);
  if (holder && (har(holder, 'klemme', k) || holder.type === 'trefot')) { const b = finnEllerTa('bunsenbrenner', 'bunsenbrenner', k, H, (x) => !x.parent); H.push({ a: 'plasser', id: b.id, i: holder.id }); if (!b.state.tent) H.push({ a: 'tenn', id: b.id }); return gjor(`Sett bunsenbrenneren under ${n} og tenn den`, H); }
  if (o.type === 'rundkolbe') return ukjent('En rundkolbe må henge i en klemme. Skriv «klemme», så «sett rundkolben i klemma» og «varm opp rundkolben».');
  // En digel skal gløde i flammen: trefot, leirtrekant og brenner med blå flamme
  if (o.type === 'digel') {
    const iTrekant = holder?.type === 'leirtrekant' ? holder : undefined, fot = (iTrekant?.parent && k.objekter.find((x) => x.id === iTrekant.parent!.id)) || finnEllerTa('trefot', 'trefot', k, H, (x) => !barn(x.id, k).some((b) => b.mix));
    const tr = iTrekant ?? barn(fot.id, k).find((x) => x.type === 'leirtrekant') ?? finnEllerTa('leirtrekant', 'leirtrekant', k, H, (x) => !x.parent); if (tr.parent?.id !== fot.id) H.push({ a: 'plasser', id: tr.id, i: fot.id }); if (!iTrekant) H.push({ a: 'plasser', id: o.id, i: tr.id });
    const b = barn(fot.id, k).find((x) => x.type === 'bunsenbrenner') ?? finnEllerTa('bunsenbrenner', 'bunsenbrenner', k, H, (x) => !x.parent); if (b.parent?.id !== fot.id) H.push({ a: 'plasser', id: b.id, i: fot.id });
    if (!b.state.tent) H.push({ a: 'tenn', id: b.id }); H.push({ a: 'sett', id: b.id, felt: 'luft', verdi: 1 }); return gjor(`Sett ${n} i en leirtrekant på trefoten og varm med blå flamme`, H);
  }
  // Trefoten med brenner brukes når den alt er rigget og ledig, ellers varmeplata
  const fot = k.objekter.find((x) => x.type === 'trefot' && barn(x.id, k).some((b) => har(b, 'varmekilde', k)) && !barn(x.id, k).some((b) => b.mix));
  if (fot) { const b = barn(fot.id, k).find((x) => har(x, 'varmekilde', k))!; H.push({ a: 'plasser', id: o.id, i: fot.id }); if (!b.state.tent) H.push({ a: 'tenn', id: b.id }); return gjor(`Sett ${n} på trefoten og tenn ${iSetning(b, k)}`, H); }
  const plate = finnEllerTa('varmeplate', 'varmeplate', k, H, (x) => !barn(x.id, k).length); H.push({ a: 'plasser', id: o.id, i: plate.id }); regul(plate.id);
  return gjor(`Sett ${n} på varmeplata og varm${til}`, H);
}
/** Glasskar med isvann, eller med varmt vann. */
function fyltBad(is: boolean, k: TolkKontekst, H: Action[]): LabObject {
  const kar = nyAv('glasskar', k, H);
  if (is) H.push({ a: 'tilsett', til: kar.id, hva: { sub: 'H2O', mL: 700, T: 5 } }, { a: 'tilsett', til: kar.id, hva: { sub: 'H2O', g: 300, form: 'biter', T: 0 } }); else H.push({ a: 'tilsett', til: kar.id, hva: { sub: 'H2O', mL: 1000, T: 60 } });
  return kar;
}
/** «isbad», «vannbad», «sett kolben i isbad». */
export function bad(is: boolean, hva: string, k: TolkKontekst): Kommando {
  const H: Action[] = [], n = is ? 'isbad' : 'varmt vannbad', o = hva ? finnObjekt(hva, k) : null; if (hva && !o) return ukjent(`Fant ikke «${hva}» på benken. Skriv for eksempel «sett kolben i isbad».`);
  const kar = fyltBad(is, k, H); if (o) H.push({ a: 'plasser', id: o.id, i: kar.id });
  return gjor(o ? `Lag et ${n} og sett ${iSetning(o, k)} i det` : `Lag et ${n}`, H);
}
export function kjol(rest: string, k: TolkKontekst): Kommando {
  const q = rest.replace(/\s*(?:til|i|med|på)\s+.*$/i, '').replace(/^(?:ned|av)\s*/i, '').trim(), o = q && !/^(?:den|det|alt|løsningen|vannet)$/i.test(q) ? finnObjekt(q, k) : aktuelt(k, 'innhold');
  if (!o?.mix) return ukjent(q ? `Fant ikke «${q}» på benken. Skriv for eksempel «kjøl ned begeret».` : 'Det er ikke noe å kjøle ned ennå. Skriv for eksempel «kjøl ned begeret».');
  const n = iSetning(o, k), kilde = varmekilde(o, k), H: Action[] = [];
  if (kilde) H.push(kilde.type === 'varmeplate' ? { a: 'sett', id: kilde.id, felt: 'varme', verdi: 0 } : { a: 'slukk', id: kilde.id });
  if (kilde && !/\bis/i.test(rest)) return gjor(`Skru av varmen under ${n}`, H);
  if (!/^(?:begerglass|erlenmeyerkolbe|rundkolbe|reagensror|sugekolbe|digel|malekolbe)$/.test(o.type)) return ukjent(`${stor(n)} kan ikke stå i isbad. Hell innholdet i et beger først.`);
  H.push({ a: 'plasser', id: o.id, i: fyltBad(true, k, H).id });
  return gjor(`Lag et isbad og sett ${n} i det`, H);
}
export function slukk(rest: string, k: TolkKontekst): Kommando {
  const q = rest.replace(/^(?:på|flammen (?:på|til|i)|brannen i)\s+/i, ''), brenner = k.objekter.filter((o) => o.state.tent), alt = /^(?:alt|alle|flammene|alt som brenner)$/i.test(q), o = q && !/^(?:flammen?|varmen|gassen)$/i.test(q) ? finnObjekt(q, k) : k.valgt?.state.tent ? k.valgt : brenner[0];
  if (alt && brenner.length) return gjor('Slukk alle flammene', brenner.map((x) => ({ a: 'slukk', id: x.id })));
  const plate = k.objekter.find((x) => x.type === 'varmeplate' && Number(x.state.varme) > 0); if (!o && plate && (!q || /^varmen$/i.test(q))) return avPa(iSetning(plate, k), false, k)!;
  if (!o) return (q && !/^(?:flammen?|varmen|gassen|brenner\w*)$/i.test(q) ? avPa(q, false, k) : null) ?? ukjent('Det er ingen flamme å slukke. Skriv for eksempel «tenn brenneren» først.');
  if (o.state.tent === undefined && !o.mix) return avPa(q, false, k) ?? ukjent(`${stor(iSetning(o, k))} brenner ikke. Skriv for eksempel «slukk brenneren».`);
  return gjor(`Slukk ${iSetning(o, k)}`, [{ a: 'slukk', id: o.id }]);
}
/** «brenn magnesiumbånd med brenneren»: båndet holdes i digeltanga inn i flammen, slik man gjør det i klasserommet. */
export function bandIFlammen(k: TolkKontekst): Kommando {
  const H: Action[] = [], b = finnEllerTa('bunsenbrenner', 'bunsenbrenner', k, H); if (!b.state.tent) H.push({ a: 'tenn', id: b.id });
  const t = k.objekter.find((o) => o.type === 'digeltang' && (k.innhold?.(o)?.mL ?? 0) === 0 && !o.parent) ?? nyAv('digeltang', k, H); H.push({ a: 'tilsett', til: t.id, hva: k.kjemi.tolk('0,05 g magnesiumbånd').reagens! }, { a: 'test', verktoy: t.id, i: b.id, hvor: 'flamme' });
  return gjor('Hold et magnesiumbånd i flammen med digeltanga', H);
}
/** «tenn magnesiumbånd»: litt av stoffet i en digel, så fyr. */
export function brenn(rest: string, k: TolkKontekst): Kommando {
  const t = medMengde(rest, k); if (!t.reagens) return t.forslag?.length ? ukjentStoff(t) : ukjent(t.feil ?? `Fant ikke «${rest}». Skriv for eksempel «tenn magnesiumbånd».`);
  const H: Action[] = [], g = nyAv(t.stoff!.fase === 's' ? 'digel' : 'porselensskål', k, H), r = !/\d/.test(rest) && t.reagens.mL ? { ...t.reagens, mL: 5 } : t.reagens; H.push({ a: 'tilsett', til: g.id, hva: r }, { a: 'tenn', id: g.id });
  return gjor(`Ha ${t.stoff!.navn} i ${t.stoff!.fase === 's' ? 'en digel' : 'en porselensskål'} og tenn på`, H, r === t.reagens ? t.advarsel : 'Mengden var ikke oppgitt. Bruker 5 mL.');
}

// ---------------------------------------------------------------- måle

/** Hva slags måling setningen handler om. */
export function storrelse(t: string): string | null {
  const l: [RegExp, string][] = [[/\bph\b|surhet|surt?\b|basisk/i, 'pH'], [/temp|varmt?\b|kaldt?\b|grader/i, 'temperatur'], [/ledning(?:sevne|s evne|evne)|konduktiv|leder/i, 'ledningsevne'], [/spenning|volt|u\b/i, 'spenning'], [/strøm|ampere|\bamp\b/i, 'strøm'], [/motstand|resistans|\bohm\b/i, 'motstand'], [/masse|vekt|gram|vei(?:er)?|tungt?/i, 'masse'], [/volum|hvor mye|milliliter/i, 'volum'], [/absorbans|spekt|bølgelengde/i, 'absorbans'], [/\btid(?:en)?\b/i, 'tid']];
  return l.find(([re]) => re.test(t))?.[1] ?? null;
}
const SONDE: Record<string, [string, string, string]> = { pH: ['phelektrode', 'pH-elektrode', 'pH-elektroden'], temperatur: ['termometer', 'termometer', 'termometeret'], ledningsevne: ['konduktivitetsmaler', 'ledningsevnemåler', 'ledningsevnemåleren'] };
export function maal(rest: string, k: TolkKontekst): Kommando | null {
  const hva = storrelse(rest), m = /\s(?:i|av|på|til|over|gjennom|in|of|mellom)\s+(.+)$/i.exec(` ${rest}`);
  if (!hva) {
    const o = finnObjekt(rest, k); if (o) return k.def(o)?.tags.some((t) => t === 'måler') || !o.mix ? gjor(`Les av ${iSetning(o, k)}`, [{ a: 'les-av', id: o.id }]) : { slag: 'velg', objekt: o, handlinger: [] };
    return ukjent(rest ? `Hva skal måles? Skriv for eksempel «mål pH i begeret», «mål temperaturen» eller «mål spenningen».` : 'Skriv hva du vil måle, for eksempel «mål pH i begeret» eller «mål temperaturen».');
  }
  if (hva === 'masse') return vei(m?.[1] ?? '', k);
  const H: Action[] = [];
  if (hva === 'tid') { const s = finnEllerTa('stoppeklokke', 'stoppeklokke', k, H); H.push({ a: 'sett', id: s.id, felt: 'gar', verdi: true }); return gjor('Start stoppeklokka', H); }
  if (hva === 'volum') { const o = m && finnObjekt(m[1], k) || aktuelt(k, 'innhold'); return o ? { slag: 'velg', objekt: o, handlinger: [], svar: k.innhold?.(o) ? `Det er ${norskTall(+k.innhold(o)!.mL.toFixed(1))} mL i ${iSetning(o, k)}.` : undefined } : ukjent('Det er ikke noe væske å måle. Skriv for eksempel «50 mL vann i begeret».'); }
  if (hva === 'spenning' || hva === 'strøm' || hva === 'motstand') {
    const q = m?.[1].split(/\s+og\s+/i) ?? [], mm = finnEllerTa('multimeter', 'multimeter', k, H, (o) => !k.ledninger?.some((l) => l.fra === o.id || l.til === o.id)), modus = hva === 'spenning' ? 'V' : hva === 'strøm' ? 'A' : 'ohm'; H.push({ a: 'sett', id: mm.id, felt: 'modus', verdi: modus });
    if (hva === 'strøm') return gjor('Ta fram et multimeter og still det på strøm (A)', H, 'Amperemeteret kobles i serie: koble fra en ledning i kretsen og sett multimeteret inn der.');
    const kilder = q.length ? q.flatMap((x) => finnAlle(x, k).slice(0, q.length > 1 ? 1 : 2)) : k.valgt && k.def(k.valgt)?.kontakter && k.valgt !== mm ? [k.valgt] : k.objekter.filter((o) => o !== mm && (hva === 'motstand' ? o.type === 'motstand' : /batteri|stromforsyning|elektrode/.test(o.type))).slice(0, 2);
    const en = kilder[0], to = kilder[1], kt = en && k.def(en)?.kontakter;
    if (en && kt && kt.length >= 2) { H.push(...ledning(mm, 'pluss', en, kt[0]), ...ledning(mm, 'minus', en, kt[1])); return gjor(`Mål ${hva === 'motstand' ? 'motstanden' : 'spenningen'} over ${iSetning(en, k)}`, H); }
    if (en && to && kt && k.def(to)?.kontakter) { H.push(...ledning(mm, 'pluss', en, kt[0]), ...ledning(mm, 'minus', to, k.def(to)!.kontakter![0])); return gjor(`Mål spenningen mellom ${iSetning(en, k)} og ${iSetning(to, k)}`, H); }
    return gjor(`Ta fram et multimeter og still det på ${hva}`, H, 'Koble de to ledningene til det du vil måle, for eksempel «koble multimeteret til batteriet».');
  }
  const o = m && !/^(?:en|et|den|det)$/i.test(m[1]) ? finnObjekt(m[1], k) : aktuelt(k, 'innhold');
  if (!o?.mix) return ukjent(m ? `Fant ikke «${m[1]}» på benken. Skriv for eksempel «mål pH i begeret».` : `Det er ikke noe å måle i ennå. Skriv for eksempel «50 mL 0,1 M saltsyre i begeret» først.`);
  if (hva === 'absorbans') {
    const s = finnEllerTa('spektrofotometer', 'spektrofotometer', k, H), ky = nyAv('kyvette', k, H); H.push({ a: 'pipetter', fra: o.id, til: ky.id, mL: 3 }, { a: 'plasser', id: ky.id, i: s.id }); return gjor(`Ha en prøve fra ${iSetning(o, k)} i en kyvette og mål absorbansen`, H);
  }
  const [type, navn, best] = SONDE[hva], inne = barn(o.id, k).find((x) => x.type === type), n = iSetning(o, k);
  if (inne) return gjor(`Les av ${iSetning(inne, k)} i ${n}`, [{ a: 'les-av', id: inne.id }]);
  const s = finnEllerTa(type, navn, k, H, (x) => !x.parent);
  H.push({ a: 'plasser', id: s.id, i: o.id }, { a: 'vent', s: 8 }, { a: 'les-av', id: s.id });
  return gjor(`Sett ${best} i ${n} og les av`, H);
}
export function vei(rest: string, k: TolkKontekst): Kommando {
  const q = rest.replace(/\s*på\s+vekt[ae]n?$/i, '').trim(), H: Action[] = [], o = q ? finnObjekt(q, k) : aktuelt(k, 'glass');
  const v = finnEllerTa('vekt', 'vekt', k, H);
  if (!o) { const t = q ? medMengde(q, k) : null; if (!t?.reagens) return ukjent(q ? `Fant ikke «${q}» på benken. Skriv for eksempel «vei begeret» eller «vei opp 5 g salt».` : 'Skriv hva du vil veie, for eksempel «vei begeret» eller «vei opp 5 g salt».'); const u = nyAv('urglass', k, H); H.push({ a: 'plasser', id: u.id, i: v.id }, { a: 'nullstill', id: v.id }, { a: 'tilsett', til: u.id, hva: t.reagens }); return gjor(`Vei ${t.stoff!.navn} på et urglass`, H); }
  if (o.parent?.id === v.id) return gjor(`Les av vekta med ${iSetning(o, k)}`, [{ a: 'les-av', id: v.id }]);
  H.push({ a: 'plasser', id: o.id, i: v.id }, { a: 'vent', s: 3 }, { a: 'les-av', id: v.id });
  return gjor(`Sett ${iSetning(o, k)} på vekta og les av`, H);
}

// ---------------------------------------------------------------- filtrere, plassere og teste

export function filtrer(rest: string, k: TolkKontekst): Kommando {
  const m = /^(.*?)\s*(?:gjennom|i|over i|ned i|til)\s+(.+)$/i.exec(rest), q = (m ? m[1] : rest).replace(/^(?:av|innholdet i)\s+/i, '').trim(), H: Action[] = [];
  const o = q && !/^(?:løsningen|blandingen|bunnfallet|den|det|dette)$/i.test(q) ? finnObjekt(q, k) : aktuelt(k, 'innhold', (x) => !har(x, 'trakt', k));
  if (!o?.mix) return ukjent(q ? `Fant ikke «${q}» på benken. Skriv for eksempel «filtrer begeret».` : 'Det er ikke noe å filtrere ennå. Skriv for eksempel «filtrer begeret».');
  const n = iSetning(o, k), mal = m ? finnObjekt(m[2], k) : null, trakt = mal && har(mal, 'trakt', k) ? mal : k.objekter.find((x) => x.type === 'trakt' && x.parent && x.parent.id !== o.id && !(mal && x.parent.id !== mal.id));
  if (trakt?.parent) return gjor(`Filtrer ${n} gjennom ${iSetning(trakt, k)}`, [{ a: 'filtrer', fra: o.id, trakt: trakt.id }]);
  const under = mal?.mix && !har(mal, 'trakt', k) && mal !== o ? mal : k.objekter.find((x) => x.type === 'erlenmeyerkolbe' && x !== o && !!k.innhold && !fullt(x, k) && !barn(x.id, k).length) ?? nyAv('erlenmeyerkolbe', k, H, '250');
  const t = trakt ?? k.objekter.find((x) => x.type === 'trakt' && !x.parent) ?? nyAv('trakt', k, H);
  H.push({ a: 'plasser', id: t.id, i: under.id }, { a: 'filtrer', fra: o.id, trakt: t.id });
  return gjor(`Sett en trakt med filterpapir i ${iSetning(under, k)} og filtrer ${n}`, H);
}

type DelMal = (rest: string, k: TolkKontekst) => { mal: LabObject | null; nytt: Utstyrstreff | null; hva: string; bak: string };
/** «sett begeret på trefoten», «termometer i kolben», «brenneren under begeret», «sinkplate i kobbersulfat», «propp i kolben». */
export function plasser(rest: string, k: TolkKontekst, delMal: DelMal, hele: string): Kommando | null {
  if (/saltbro/i.test(rest)) return saltbro(rest, k);
  if (/ledning/i.test(rest)) return koble(rest.replace(/^(?:en |to )?ledning(?:er|en)?\s*(?:mellom|fra)?\s*/i, ''), k);
  if (/\d/.test(rest) && /\b(?:til|på)\s+\d/i.test(rest)) { const st = still(rest, k, hele); if (st && st.slag !== 'ukjent') return st; }
  const inn = /^(.+?)\s+(?:oppi|ned i|i)\s+(.+)$/i.exec(rest), v = inn && finnUtstyrITekst(inn[1]), los = v && !finnObjekt(inn[2], k) && !finnUtstyrITekst(inn[2]) ? medMengde(inn[2], k) : null;
  if (v && los?.reagens && (los.reagens.mL || los.reagens.drops)) { // «sinkplate i kobbersulfat»: ha løsningen i et glass først
    const g = blandeglass(k, los.reagens.mL ?? 1), ut: Action[] = [], bg = g.mal ?? ny(g.nytt!, k, ut), nye = Array.from({ length: v.antall }, () => ny(v, k, ut));
    ut.push({ a: 'tilsett', til: bg.id, hva: los.reagens }, ...nye.map((x): Action => ({ a: 'plasser', id: x.id, i: bg.id })));
    return gjor(`Ha ${los.stoff!.navn} i ${g.mal ? iSetning(g.mal, k) : 'et beger'} og sett ${nye.length > 1 ? 'elektrodene' : iSetning(nye[0], k)} i`, ut, los.advarsel);
  }
  // «kobberplate og sinkplate i begeret»
  const par = delMal(rest, k), hver = par.hva.split(/\s+og\s+/i); if (hver.length > 1 && (par.mal || par.nytt) && hver.every((x) => finnObjekt(x, k) || finnUtstyrITekst(x))) {
    let kn = k; const alle: Action[] = [], g = par.mal ?? ny(par.nytt!, k, alle), T: string[] = []; kn = etter(k, alle);
    for (const x of hver) { const o = finnObjekt(x, kn); if (o) { alle.push({ a: 'plasser', id: o.id, i: g.id }); T.push(iSetning(o, kn)); } else { const u = finnUtstyrITekst(x)!; for (let i = 0; i < u.antall; i++) { const nytt = ny(u, kn, alle); alle.push({ a: 'plasser', id: nytt.id, i: g.id }); if (!i) T.push(iSetning(nytt, kn)); kn = etter(k, alle); } } }
    return gjor(`Sett ${T.join(' og ')} i ${iSetning(g, k)}`, alle);
  }
  const H: Action[] = [], prep = /\s(under|over)\s/i.exec(` ${rest}`)?.[1]?.toLowerCase(); let d = delMal(rest, k), mal = d.mal, hva = d.hva;
  const u = finnUtstyrITekst(hva), l = u && /^(?:en|et|ei|to|tre|\d)\s/i.test(hva) ? [] : finnAlle(hva, k), ting: LabObject[] = l.length ? (/(?:ene|ane)$/i.test(hva) ? l.slice(0, 4) : [l[0]]) : u ? Array.from({ length: /^elektroder$/i.test(hva) ? 2 : u.antall }, () => ny(u, k, H)) : [];
  if (!ting.length) return k.kjemi.tolk(hva).stoff ? null : ukjent(`Fant ikke «${hva || rest}» på benken. Skriv for eksempel «sett begeret på trefoten».`);
  const n = ting.length > 1 ? `${ting.length} ${/elektrode/.test(ting[0].type) ? (/^(?:spiker|galvanisert)$/.test(ting[0].storrelse ?? '') ? 'spikere' : 'elektroder') : 'stykker'}` : iSetning(ting[0], k);
  if (!mal && d.nytt) mal = ny(d.nytt, k, H);
  if (!mal) return ukjent(`Hvor skal ${n} stå? Skriv for eksempel «sett ${iEksempel(ting[0], k)} ${ting[0].mix ? 'på trefoten' : 'i begeret'}».`);
  // «byretta over kolben» er det samme som «kolben under byretta»
  if (prep === 'over' && ting.length === 1 && /byrette|skilletrakt|klemme|stativring/.test(ting[0].type)) { H.push({ a: 'plasser', id: mal.id, i: ting[0].id }); return gjor(`Sett ${iSetning(mal, k)} under ${n}`, H); }
  if (prep === 'under') {
    const p = mal.parent && k.objekter.find((x) => x.id === mal!.parent!.id);
    if (/byrette|skilletrakt|trakt|klemme|stativring|trefot|liebig/.test(mal.type) || !har(ting[0], 'varmekilde', k)) { H.push(...ting.map((x): Action => ({ a: 'plasser', id: x.id, i: mal!.id, ...(mal!.type === 'trefot' ? { slot: 'under' } : {}) }))); return gjor(`Sett ${n} under ${iSetning(mal, k)}`, H); }
    const fot = p && k.def(p)?.slots.some((s) => s.id === 'under') ? p : finnEllerTa('trefot', 'trefot', k, H, (x) => !barn(x.id, k).length);
    if (fot !== p) H.push({ a: 'plasser', id: mal.id, i: fot.id, slot: 'topp' }); H.push({ a: 'plasser', id: ting[0].id, i: fot.id, slot: 'under' });
    return gjor(fot === p ? `Sett ${n} under ${iSetning(mal, k)}` : `Sett ${iSetning(mal, k)} på trefoten og ${n} under`, H);
  }
  H.push(...ting.map((x): Action => ({ a: 'plasser', id: x.id, i: mal!.id })));
  return gjor(`Sett ${n} ${/^(?:trefot|varmeplate|vekt|elmotor|ark)$/.test(mal.type) ? 'på' : 'i'} ${iSetning(mal, k)}`, H);
}
function saltbro(rest: string, k: TolkKontekst): Kommando {
  const g = k.objekter.filter((o) => o.type === 'begerglass' && fullt(o, k)), m = /mellom\s+(.+?)\s+og\s+(.+)$/i.exec(rest), [a, b] = m ? [finnObjekt(m[1], k), finnObjekt(m[2], k)] : [g[0], g[1]];
  return a?.mix && b?.mix && a !== b ? gjor(`Sett en saltbro mellom ${iSetning(a, k)} og ${iSetning(b, k)}`, [{ a: 'koble', fra: a.id, til: b.id, med: 'saltbro' }]) : ukjent('Saltbroen trenger to begerglass med løsning i. Skriv for eksempel «50 mL 1 M sinksulfat i et beger» og «50 mL 1 M kobbersulfat i et beger».');
}

const PAPIR = /lakmus|ph-?\s?papir|universal(?:indikator)?papir|phpapir|ph paper|litmus/i;
export function test(rest: string, k: TolkKontekst, hele: string): Kommando | null {
  const m = /\s(?:i|oppi|ned i|over|på|ved|med|av|fra|mot|bort til)\s+(?!en\s+(?:glødende|brennende))(.+)$/i.exec(` ${rest}`), mal = m ? finnObjekt(m[1], k) : null, o = mal?.mix ? mal : aktuelt(k, 'innhold', (x) => !FLASKE.has(x.type)), H: Action[] = [];
  const hvor = (x: LabObject) => iSetning(x, k);
  if (PAPIR.test(rest) || /^(?:om|på) (?:det|den) er (?:sur|basisk)/i.test(rest)) {
    if (!o) return ukjent('Det er ikke noe å dyppe papiret i. Skriv for eksempel «50 mL eddik i et beger» først.');
    const lak = /lakmus|litmus/i.test(rest), p = k.objekter.find((x) => x.type === (lak ? 'lakmuspapir' : 'phpapir') && !x.state.bleket) ?? nyAv(lak ? 'lakmuspapir' : 'universalpapir', k, H, lak && /rødt/i.test(rest) ? 'rødt' : undefined);
    H.push({ a: 'test', verktoy: p.id, i: o.id, hvor: 'væske' }); return gjor(`Dypp ${lak ? 'lakmuspapiret' : 'pH-papiret'} i ${hvor(o)}`, H);
  }
  if (/i flammen/i.test(rest) && !/^flamme/i.test(rest)) { const q = rest.replace(/\s*i flammen.*$/i, ''), x = finnObjekt(q, k), t = x ? null : k.kjemi.tolk(q).stoff; if (x?.type === 'reagensror') return varm(q, k); if (x && !x.mix) { const b = finnEllerTa('bunsenbrenner', 'bunsenbrenner', k, H); if (!b.state.tent) H.push({ a: 'tenn', id: b.id }); H.push({ a: 'test', verktoy: x.id, i: b.id, hvor: 'flamme' }); return gjor(`Hold ${iSetning(x, k)} i flammen`, H); } if (t && t.klasse.includes('metall')) return brenn(q, k); return x || t ? flammetest(q, k) : ukjent(`Fant ikke «${q}» på benken. Skriv for eksempel «flammetest litiumklorid» eller «tenn magnesiumbånd».`); }
  if (/flamme(?:test|farge|prøve)|flammetråd/i.test(rest) || /flammetest/i.test(hele)) return flammetest(m ? m[1] : rest.replace(/^flamme\S*\s*/i, ''), k);
  if (/gass|knall|hydrogen|oksygen|flis|fyrstikk|brennende|glødende|\bh2\b|\bo2\b/i.test(rest) || /knallgass/i.test(hele)) {
    if (!o) return ukjent('Det er ikke noe glass med gass på benken. Skriv for eksempel «2 g sink i 20 mL saltsyre» først.');
    const glod = /oksygen|glødende|\bo2\b|flisprøve/i.test(rest), flis = glod || /flis|pinne/i.test(rest), t = k.objekter.find((x) => x.type === 'treflis' || x.type === 'fyrstikk' && !flis) ?? nyAv(flis ? 'treflis' : 'fyrstikk', k, H);
    if (!t.state.tent && !(glod && t.state.glor)) H.push({ a: 'tenn', id: t.id }); if (glod && !t.state.glor) H.push({ a: 'slukk', id: t.id });
    H.push({ a: 'test', verktoy: t.id, i: o.id, hvor: 'munning' });
    return gjor(`Hold en ${glod ? 'glødende treflis' : flis ? 'brennende treflis' : 'brennende fyrstikk'} over ${hvor(o)}`, H);
  }
  if (/magnet/i.test(rest) && o) { const t = k.objekter.find((x) => x.type === 'magnet') ?? nyAv('magnet', k, H); H.push({ a: 'test', verktoy: t.id, i: o.id }); return gjor(`Hold magneten bort til ${hvor(o)}`, H); }
  const hva = storrelse(rest); if (hva) return maal(rest, k);
  // «dypp termometeret i begeret», «stikk en kobberelektrode i sitronen»
  if (m) { const q = rest.slice(0, rest.length - m[0].length + 1).trim(), l = finnObjekt(q, k) ?? (finnUtstyrITekst(q) ? true : null); if (l && /^(?:dypp|stikk|hold)/i.test(hele)) return plasser(rest, k, () => ({ mal, nytt: mal ? null : finnUtstyrITekst(m[1]), hva: q, bak: m[1] }), hele); }
  return ukjent('Hva skal testes? Skriv for eksempel «test gassen i kolben», «dypp lakmuspapir i begeret» eller «mål pH».');
}
function flammetest(q: string, k: TolkKontekst): Kommando {
  const H: Action[] = [], sted = q.replace(/^(?:av|på|med|fra|i)\s+/i, ''); let o = sted ? finnObjekt(sted, k) : aktuelt(k, 'innhold');
  const t = !o && sted ? medMengde(sted.replace(/^\s*/, KJOKKEN.test(sted) || /^(?:\d|litt\s)/i.test(sted) ? '' : '1 g '), k) : null; if (t?.reagens) { o = nyAv('petriskål', k, H); H.push({ a: 'tilsett', til: o.id, hva: t.reagens }); }
  if (!o?.mix) return ukjent(`${sted ? `Fant ikke «${sted}» på benken. ` : ''}Skriv for eksempel «flammetest litiumklorid» eller «flammetest begeret».`);
  const tr = finnEllerTa('flammetrad', 'platinatråd', k, H), b = finnEllerTa('bunsenbrenner', 'bunsenbrenner', k, H);
  H.push({ a: 'test', verktoy: tr.id, i: o.id, hvor: 'væske' }); if (!b.state.tent) H.push({ a: 'tenn', id: b.id }); H.push({ a: 'test', verktoy: tr.id, i: b.id, hvor: 'flamme' });
  return gjor(`Dypp platinatråden i ${t?.stoff ? t.stoff.navn : iSetning(o, k)} og hold den i flammen`, H);
}

// ---------------------------------------------------------------- strøm

const ledning = (a: LabObject, ka: string, b: LabObject, kb: string): Action[] => [{ a: 'koble', fra: a.id, til: b.id, med: 'ledning', kontaktFra: ka, kontaktTil: kb }];
const POL = /^(?:den |the )?(pluss|positive?|\+|minus|negative?|−|-)\s*-?(?:pol(?:en)?|siden|kontakten|terminal(?:en)?)?\s*(?:på|til|fra|av|of)?\s*/i;
export function koble(rest: string, k: TolkKontekst): Kommando {
  if (/saltbro/i.test(rest)) return saltbro(rest, k);
  const H: Action[] = [], eks = 'Skriv for eksempel «koble batteriet til lyspæra».';
  const slange = /slange/i.test(rest), t = rest.replace(/^(?:en |to |sammen )?(?:ledning(?:er|en)?|slange[nr]?|gasslange[nr]?)\s*(?:mellom|fra)?\s*/i, '').replace(/\s*med (?:en |to )?(?:ledning(?:er)?|slange)$/i, '').replace(/^(?:mellom|fra)\s+/i, ''), m = /^(.+?)\s+(?:til|og|med|sammen med|mot)\s+(.+)$/i.exec(t);
  const ende = (q0: string): { l: LabObject[]; pol?: 0 | 1 } => {
    let q = q0.trim(), pol: 0 | 1 | undefined; const p = POL.exec(q) ?? null, bak = /^(.*\S)\s*(?:s|sin)?\s*(pluss|minus|\+)(?:pol(?:en)?)?$/i.exec(q);
    if (p && q.slice(p[0].length)) { pol = /^(?:pluss|pos|\+)/i.test(p[1]) ? 0 : 1; q = q.slice(p[0].length); } else if (bak) { pol = /minus/i.test(bak[2]) ? 1 : 0; q = bak[1]; }
    if (pol === undefined && /^(?:pluss|minus|\+|-)(?:pol(?:en)?)?$/i.test(q)) { const kilde = k.objekter.find((o) => o.type === 'batteri' || o.type === 'stromforsyning'); if (kilde) return { l: [kilde], pol: /^(?:minus|-)/i.test(q) ? 1 : 0 }; }
    const flere = /^(?:begge|to|de to|alle)\s/i.test(q) || /(?:ene|ane|er)$/i.test(q), l = finnAlle(q.replace(/^(?:begge|de to|to|alle)\s+/i, ''), k); if (l.length) return { l: flere ? [...l].sort((a, b) => a.pos[0] - b.pos[0]).slice(0, 2) : [l[0]], pol };
    const u = finnUtstyrITekst(q); return { l: u && u.def.kontakter ? Array.from({ length: /^elektrod/i.test(q) ? 2 : u.antall }, () => ny(u, k, H)) : [], pol };
  };
  // Uten «til»: «koble batteriet» til det som er valgt
  if (!m) { const en = t ? ende(t) : null, v = k.valgt; if (en?.l.length && v && v !== en.l[0] && k.def(v)?.kontakter) return koble(`${t} til ${k.navn(v)}`, k); return ukjent(t && !en?.l.length ? `Fant ikke «${t}» på benken. ${eks}` : `Hva skal ${en ? iSetning(en.l[0], k) : 'det'} kobles til? ${eks}`); }
  if (slange || /propp|gassprøyte/i.test(rest)) { const a = finnObjekt(m[1], k), b = finnObjekt(m[2], k); return a && b ? gjor(`Koble slange fra ${iSetning(a, k)} til ${iSetning(b, k)}`, [{ a: 'koble', fra: a.id, til: b.id, med: 'slange' }]) : ukjent('Skriv for eksempel «koble slange fra proppen til gassprøyta».'); }
  const A = ende(m[1]), B = ende(m[2]), los = [A, B].findIndex((x) => !x.l.length), s = los < 0 ? undefined : k.kjemi.tolk(m[los + 1]).stoff;
  if (s && (s.fase === 'l' || s.aq || s.blanding?.per === 'L') && !s.klasse.includes('metall')) return ukjent(`Strøm går gjennom ${m[los + 1].toLowerCase()} når to elektroder står i det. Ha det i et beger, sett to karbonelektroder i og koble batteriet til elektrodene.`, [`50 mL ${m[los + 1]} i et beger`, 'elektrolyse'], '');
  if (!A.l.length || !B.l.length) return ukjent(`Fant ikke «${A.l.length ? m[2] : m[1]}» på benken. ${eks}`);
  const kt = (o: LabObject) => k.def(o)?.kontakter ?? [], uten = [...A.l, ...B.l].find((o) => !kt(o).length); if (uten) return ukjent(`${stor(iSetning(uten, k))} har ingen kontakter til ledninger. ${eks}`);
  let [x, y] = [A, B]; if (x.l.length > 1 && y.l.length === 1) [x, y] = [B, A];
  const [a, b] = [x.l[0], y.l[0]], n = (o: LabObject) => iSetning(o, k), PN = ['pluss', 'minus'];
  if (y.l.length > 1 && kt(a).length > 1) { H.push(...ledning(a, kt(a)[0], y.l[0], kt(y.l[0])[0]), ...ledning(a, kt(a)[1], y.l[1], kt(y.l[1])[0])); return gjor(`Koble pluss på ${n(a)} til ${n(y.l[0])} og minus til ${n(y.l[1])}`, H); }
  if (a === b) return ukjent(`Velg to forskjellige ting å koble sammen. ${eks}`);
  if (x.pol !== undefined || y.pol !== undefined || kt(a).length < 2 || kt(b).length < 2) {
    H.push({ a: 'koble', fra: a.id, til: b.id, med: 'ledning', ...(x.pol !== undefined && kt(a).length > 1 ? { kontaktFra: kt(a)[x.pol] } : {}), ...(y.pol !== undefined && kt(b).length > 1 ? { kontaktTil: kt(b)[y.pol] } : {}) });
    return gjor(`Koble ${x.pol !== undefined && kt(a).length > 1 ? `${PN[x.pol]} på ` : ''}${n(a)} til ${y.pol !== undefined && kt(b).length > 1 ? `${PN[y.pol]} på ` : ''}${n(b)}`, H);
  }
  H.push(...ledning(a, kt(a)[0], b, kt(b)[0]), ...ledning(a, kt(a)[1], b, kt(b)[1]));
  return gjor(`Koble ${n(a)} til ${n(b)} med to ledninger`, H);
}
export function kobleFra(rest: string, k: TolkKontekst): Kommando {
  const m = /^(.+?)\s+fra\s+(.+)$/i.exec(rest), q = rest.replace(/^(?:alle )?ledning(?:er|ene|en)?\s*(?:fra|til)?\s*/i, ''), alle = !q || /^(?:alt|alle)/i.test(q), a = alle ? null : finnObjekt(m ? m[1] : q, k), b = m ? finnObjekt(m[2], k) : null, l = (k.ledninger ?? []).filter((x) => x.med === 'ledning');
  if (alle) { const par = [...new Map(l.map((x) => [[x.fra, x.til].sort().join(), x])).values()]; return par.length ? gjor('Koble fra alle ledningene', par.map((x) => ({ a: 'koble-fra', fra: x.fra, til: x.til }))) : ukjent('Det er ingen ledninger på benken. Skriv for eksempel «koble batteriet til lyspæra».'); }
  return a ? gjor(`Koble fra ${iSetning(a, k)}`, [{ a: 'koble-fra', fra: a.id, ...(b ? { til: b.id } : {}) }]) : ukjent(`Fant ikke «${q}» på benken. Skriv for eksempel «koble fra batteriet».`);
}

// ---------------------------------------------------------------- brytere, kraner og skrudde verdier

/** «Skru på fullt», «varmen på maks». */
export const FULLT = /(?:^|\s)(?:på\s+)?(?:fullt|full (?:styrke|varme|guffe)|maks(?:imum|imalt)?|høyeste)$/i;
/** Slå av eller på: brenner, varmeplate, kran, strøm, kjølevann, lys … null når ordet ikke er noe som kan slås på. */
export function avPa(rest: string, paa: boolean, k: TolkKontekst): Kommando | null {
  const fullt = paa && FULLT.test(rest), q0 = rest.replace(FULLT, '').trim(), q = fullt && !q0 && k.objekter.some((x) => x.type === 'varmeplate') ? 'varmen' : q0, ord = paa ? 'Slå på' : 'Slå av', sett = (o: LabObject, felt: string, verdi: unknown, tekst: string): Kommando => gjor(tekst, [{ a: 'sett', id: o.id, felt, verdi }]), finn = (re: RegExp) => (k.valgt && re.test(k.valgt.type) ? k.valgt : k.objekter.find((o) => re.test(o.type)));
  let o: LabObject | null | undefined;
  if (/^lyset$/i.test(q)) return { slag: 'styring', hva: paa ? 'lys' : 'mørkt', handlinger: [] };
  if (/kran/i.test(q)) { o = k.objekter.find((x) => x.state.kran !== undefined && (x === k.valgt || x.type === 'byrette')) ?? k.objekter.find((x) => x.state.kran !== undefined); return o ? gjor(`${paa ? 'Åpne' : 'Lukk'} krana på ${iSetning(o, k)}`, [{ a: 'kran', id: o.id, apning: paa ? 0.3 : 0 }]) : ukjent('Det er ingen kran på benken. Skriv for eksempel «byrette» for å ta fram en.'); }
  if (/^(?:strømmen|strømforsyning\w*|spenningen|strøm|elektrolysen?|kretsen)$/i.test(q)) o = finn(/^stromforsyning$/) ?? finn(/^bryter$/);
  else if (/^(?:varmen?|plata|varmeplat\w*)$/i.test(q)) o = finn(/^varmeplate$/) ?? k.objekter.find((x) => x.type === 'bunsenbrenner');
  else if (/^(?:gassen|gasskrana|flammen)$/i.test(q)) o = finn(/^bunsenbrenner$/);
  else if (/rører|omrøring|røring|magnetrør/i.test(q)) {
    o = finn(/^varmeplate$/); if (o) return sett(o, 'ror', paa ? 400 : 0, `${paa ? 'Start' : 'Stopp'} omrøringen`);
    if (!paa) return ukjent('Det er ingen magnetrører på benken. Skriv «varmeplate» for å ta fram en.');
    const H: Action[] = [], p = nyAv('varmeplate', k, H), g = aktuelt(k, 'innhold', (x) => /beger|kolbe/.test(x.type) && !x.parent); if (g) H.push({ a: 'plasser', id: g.id, i: p.id }); H.push({ a: 'sett', id: p.id, felt: 'ror', verdi: 400 });
    return gjor(g ? `Sett ${iSetning(g, k)} på magnetrøreren og start den` : 'Ta fram magnetrøreren og start den', H);
  }
  else if (/^(?:klokk|tid|stoppeklokk)/i.test(q)) { o = finn(/^stoppeklokke$/); if (!o && !paa) return ukjent('Det er ingen stoppeklokke på benken. Skriv «ta tida» for å starte en.'); if (!o) return maal('tid', k); return sett(o, 'gar', paa, `${paa ? 'Start' : 'Stopp'} stoppeklokka`); }
  else if (/kjølevann|vannet/i.test(q)) { o = finn(/^liebigkjoler$/); if (o) return sett(o, 'vann', paa, `${ord} kjølevannet`); }
  else if (/pumpe?a?|vakuum|sug/i.test(q)) { o = finn(/^buchnertrakt$/); if (o) return sett(o, 'vakuum', paa, `${ord} pumpa`); }
  o ??= q ? finnObjekt(q, k) : k.valgt;
  if (!o) {
    const u = paa ? finnUtstyrITekst(/^(?:strømmen|strøm|spenningen|elektrolysen?|kretsen)$/i.test(q) ? 'strømforsyning' : /^(?:varmen?|varme)$/i.test(q) ? 'varmeplate' : /^gassen$/i.test(q) || /^brenner/i.test(q) ? 'bunsenbrenner' : q) : null; if (!u) {
      const s = !paa && q ? finnUtstyrITekst(q, true) ?? (/brenner/i.test(q) ? finnUtstyrITekst('bunsenbrenner') : null) : null;
      return ukjent(`Fant ikke «${q || `noe å slå ${paa ? 'på' : 'av'}`}» på benken. ${s ? `Skriv «${liten(s.def.navn)}» for å ta det fram.` : 'Skriv for eksempel «tenn brenneren» eller «slå på strømforsyningen».'}`);
    }
    const H: Action[] = [], x = ny(u, k, H), r = avPa(fullt ? 'fullt' : '', true, { ...etter(k, H), valgt: x }); return r && r.slag === 'handling' ? gjor(`Ta fram ${liten(u.def.navn)} og slå på`, [...H, ...r.handlinger]) : utstyr(u, k);
  }
  const n = iSetning(o, k), s = o.state;
  if (o.type === 'varmeplate') return gjor(paa ? `Skru på varmen på ${n}` : `Skru av ${n}`, [{ a: 'sett', id: o.id, felt: 'varme', verdi: fullt ? 350 : paa ? 200 : 0 }, ...(paa ? [] : [{ a: 'sett', id: o.id, felt: 'ror', verdi: 0 } as Action])]);
  if ('tent' in s || o.type === 'uvlampe') return gjor(`${paa ? 'Tenn' : 'Slukk'} ${n}`, [{ a: paa ? 'tenn' : 'slukk', id: o.id }]);
  if (s.kran !== undefined) return gjor(`${paa ? 'Åpne' : 'Lukk'} krana på ${n}`, [{ a: 'kran', id: o.id, apning: paa ? 0.3 : 0 }]);
  const b = k.def(o)?.kontroller?.find((x) => x.type === 'bryter'); if (b?.type === 'bryter') return sett(o, b.felt, paa, `${paa && b.felt === 'pa' ? 'Slå på' : paa ? 'Slå på' : ord} ${n}`);
  if (o.type === 'haandgenerator') return sett(o, 'fart', paa ? 2 : 0, paa ? `Sveiv på ${n}` : `Stopp ${n}`);
  if (o.type === 'batteri') return ukjent('Batteriet gir strøm så snart kretsen er sluttet. Skriv for eksempel «koble batteriet til lyspæra».');
  return ukjent(`${stor(n)} kan ikke slås ${paa ? 'på' : 'av'}. ${o.mix ? `Skriv for eksempel «varm opp ${n}».` : `Klikk på ${n} for å se hva du kan gjøre.`}`);
}
const ENHET: [RegExp, string, string][] = [[/^(?:v|volt)$/i, 'U', 'stromforsyning'], [/^(?:°\s*c?|grader|c|celsius)$/i, 'varme', 'varmeplate'], [/^(?:nm|nanometer)$/i, 'nm', 'spektrofotometer'], [/^(?:rpm|o\/min|omdreininger)$/i, 'ror', 'varmeplate'], [/^(?:a|ampere?)$/i, 'Imaks', 'stromforsyning']];
const PRIMAR: Record<string, string> = { stromforsyning: 'U', varmeplate: 'varme', spektrofotometer: 'nm' };
const FELT: [RegExp, string][] = [[/spenning|volt/i, 'U'], [/strømgrense|maks(?:imal)? strøm/i, 'Imaks'], [/varme|temperatur|plat/i, 'varme'], [/rør|omrøring|fart/i, 'ror'], [/bølgelengde/i, 'nm'], [/høyde|klemm/i, 'hoyde'], [/vinkel/i, 'vinkel'], [/gass/i, 'gass'], [/luft/i, 'luft'], [/kran/i, 'kran'], [/dybde/i, 'dybde'], [/løper/i, 'andel'], [/sveiv/i, 'fart']];
export function still(rest: string, k: TolkKontekst, hele: string): Kommando | null {
  const m = /^(.*?)\s*(?:til|på|to|=)?\s*(-?\d+(?:[.,]\d+)?)\s*(\S+)?$/i.exec(rest), q = (m ? m[1] : rest).replace(/\s+(?:til|på)$/i, '').trim(), opp = /^(?:øk|skru opp|sett opp)/i.test(hele), ned = /^(?:senk|skru ned|sett ned)/i.test(hele);
  const eks = 'Skriv for eksempel «sett spenningen til 6 V» eller «sett varmeplata på 80 grader».', H: Action[] = [];
  const e = m?.[3] ? ENHET.find(([re]) => re.test(m[3])) : undefined, nevnt = q ? finnObjekt(q.replace(/^(?:\S+)\s+på\s+/i, ''), k) : null, f = FELT.find(([re]) => re.test(q))?.[1] ?? e?.[1];
  const kand = [nevnt, k.valgt, ...k.objekter].filter((o): o is LabObject => !!o);
  // Multimeteret stilles på det man vil måle
  if (nevnt?.type === 'multimeter' || /multimeter/i.test(q)) { const o = nevnt ?? finnEllerTa('multimeter', 'multimeter', k, H), hva = storrelse(rest.replace(/multimeter\w*/i, '')); if (hva) { H.push({ a: 'sett', id: o.id, felt: 'modus', verdi: hva === 'strøm' ? 'A' : hva === 'motstand' ? 'ohm' : 'V' }); return gjor(`Still multimeteret på ${hva}`, H); } }
  const skyver = (o: LabObject) => { const l = (k.def(o)?.kontroller ?? []).flatMap((c) => (c.type === 'skyver' ? [c] : [])); return l.find((c) => c.felt === f) ?? (o === nevnt && !f ? l[0] : undefined); };
  let o = kand.find(skyver); if (!o && e && m) o = finnEllerTa(e[2], e[2] === 'stromforsyning' ? 'strømforsyning' : e[2], k, H);
  const hos = ({ U: 'strømforsyning', Imaks: 'strømforsyning', varme: 'varmeplate', ror: 'varmeplate', nm: 'spektrofotometer' } as Record<string, string>)[f ?? '']; if (!o && hos && (m || opp)) o = nyAv(hos, k, H);
  if (/klokk/i.test(q)) return nullstill('stoppeklokka', k);
  const c = o && skyver(o); if (!o || !c) return m && !q ? ukjent(`Hva skal stilles inn? ${eks}`) : ukjent(`Skjønte ikke «${rest}». ${eks}`);
  const skala = c.enhet === 'm' ? 0.01 : !c.enhet && c.max === 1 ? 0.01 : 1, naa = Number(o.state[c.felt] ?? c.min), steg = (c.max - c.min) / 5, v = m ? lest(m[2]) * skala : opp ? naa + steg : ned ? naa - steg : NaN; if (!Number.isFinite(v)) return ukjent(`Hvor mye? ${eks}`);
  const klemt = Math.max(c.min, Math.min(c.max, +v.toFixed(3))), vis = `${norskTall(+(klemt / skala).toFixed(1))}${c.enhet === 'm' ? ' cm' : skala === 0.01 ? ' %' : c.enhet ? ` ${c.enhet}` : ''}`;
  H.push(c.felt === 'kran' ? { a: 'kran', id: o.id, apning: klemt } : { a: 'sett', id: o.id, felt: c.felt, verdi: klemt });
  return gjor(PRIMAR[o.type] === c.felt ? `Still ${iSetning(o, k)} på ${vis}` : c.felt === 'ror' ? `Still omrøringen på ${vis}` : `Still ${c.navn.toLowerCase()} på ${iSetning(o, k)} til ${vis}`, H, Math.abs(klemt - v) > 1e-9 ? `${stor(iSetning(o, k))} går fra ${norskTall(+(c.min / skala).toFixed(1))} til ${norskTall(+(c.max / skala).toFixed(1))}${c.enhet === 'm' ? ' cm' : c.enhet ? ` ${c.enhet}` : ''}.` : undefined);
}
export function nullstill(rest: string, k: TolkKontekst): Kommando {
  const kan = (o: LabObject) => /^(?:vekt|stoppeklokke|spektrofotometer|phmeter|phelektrode|hoffmannapparat|gassproyte|flammetrad)$/.test(o.type), o = rest ? finnObjekt(rest, k) : k.valgt && kan(k.valgt) ? k.valgt : k.objekter.find(kan);
  return o ? gjor(`Nullstill ${iSetning(o, k)}`, [{ a: 'nullstill', id: o.id }]) : ukjent(`${rest ? `Fant ikke «${rest}» på benken.` : 'Det er ikke noe å nullstille på benken.'} Skriv «vekt» eller «stoppeklokke» for å ta fram en.`);
}
