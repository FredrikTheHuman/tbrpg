/**
 * Tolker fri tekst til handlinger: «50 mL 0,1 M saltsyre i beger 1», «beger 250 mL», «hell kolbe i byretta», «rør».
 * Uten DOM, så den kan testes i Node. Selve stoffnavnet og mengden tolkes av chem/parse.ts via KjemiTjeneste.
 */
import { norm, sokUtstyr } from '../lab/catalog.ts';
import type { Action, EquipmentDef, LabObject, ObjId } from '../lab/types.ts';
import type { KjemiTjeneste, Tolkning } from './tjenester.ts';

export interface TolkKontekst {
  kjemi: KjemiTjeneste;
  objekter: LabObject[];
  navn(o: LabObject): string;
  def(o: LabObject): EquipmentDef | undefined;
  valgt: LabObject | null;
  pH?(o: LabObject): number | null;
  nyId(type: string): ObjId;
}
export type Kommando =
  | { slag: 'tilsett'; tolkning: Tolkning; /** Alle stoffene når setningen har flere enn ett. */ flere?: Tolkning[]; mal: LabObject | null; nyttMal?: { def: EquipmentDef; storrelse?: string }; malErValgt: boolean; handlinger: Action[] }
  | { slag: 'utstyr'; def: EquipmentDef; storrelse?: string; antall: number; handlinger: Action[] }
  | { slag: 'handling'; tekst: string; handlinger: Action[] }
  | { slag: 'velg'; objekt: LabObject; handlinger: Action[] }
  | { slag: 'styring'; hva: 'pause' | 'start' | 'nullstill' | 'hjelp'; handlinger: Action[] }
  | { slag: 'ukjent'; feil: string; handlinger: [] };

/** Del av teksten som er skrevet halvferdig, og hva slags forslag som passer der. */
export interface Halvferdig { fra: number; tekst: string; venter: 'stoff' | 'objekt' | 'alt' }

const PREP = /\s(?:oppi|opp i|ned i|over i|i|til|på|under)\s+/gi;
const MENGDE = /^(?:(?:ca\.?|omtrent|en|ett|et|to|tre|fire|fem|noen|litt|[\d.,\/\u202f]+)\s*)?(?:(?:mL|ml|cL|cl|dL|dl|L|l|liter|milliliter|desiliter|µL|g|mg|kg|gram|milligram|mol|mmol|M|mM|mol\/L|mol\/l|molar|%|stk|biter?|strimler?|dråper?|draper?|spiker|spatelspisser?|skjeer?|teskjeer?|°C|grader)(?=\s|$)\s*)?/i;
const TALLORD: Record<string, number> = { en: 1, ett: 1, et: 1, to: 2, tre: 3, fire: 4, fem: 5, seks: 6 };

const VERB: [RegExp, string][] = [
  [/^(?:tilsett|tilsette|ha|ha i|drypp|hell oppi|legg|mål opp|vei|vei inn|vei opp|dryss)\s+/i, 'tilsett'],
  [/^(?:pipetter|pipettér)\s+/i, 'pipetter'], [/^(?:hell over|hell|helle|overfør)\s+/i, 'hell'], [/^titr[eé]r\s+/i, 'titrer'],
  [/^(?:ta fram|ta frem|sett fram|sett frem|hent|finn fram|finn frem|ny|nytt)\s+/i, 'taframm'],
  [/^(?:rør om|rør|rør i|bland)(?:\s+(?:i|om i))?(?:\s+|$)/i, 'rør'], [/^(?:rist|vend)(?:\s+|$)/i, 'rist'],
  [/^(?:fjern|rydd bort|rydd|slett|ta bort|sett bort)(?:\s+|$)/i, 'fjern'],
  [/^(?:tøm og vask|tøm|vask|skyll)(?:\s+|$)/i, 'tøm'], [/^(?:tenn)(?:\s+|$)/i, 'tenn'], [/^(?:slukk|slokk|skru av)(?:\s+|$)/i, 'slukk'],
  [/^(?:les av|mål|noter)(?:\s+|$)/i, 'les-av'], [/^(?:velg|vis|se på|finn)\s+/i, 'velg'],
  [/^(?:sett|plasser|flytt|heng)\s+/i, 'plasser'], [/^(?:ta ned|løsne|ta av|ta ut)\s+/i, 'løsne'],
];

/** Alle navn et objekt kan omtales med. */
function alias(o: LabObject, k: TolkKontekst): string[] {
  const d = k.def(o), nr = /(\d+)$/.exec(o.id)?.[1], grunn = [d?.navn ?? o.type, ...(d?.synonymer ?? [])];
  return [k.navn(o), o.etikett ?? '', o.id, ...grunn, ...(nr ? grunn.map((g) => g + nr) : []), ...(o.storrelse ? grunn.flatMap((g) => [`${o.storrelse}mL${g}`, `${g}${o.storrelse}`]) : [])].map(norm).filter(Boolean);
}
const BOY = /(?:et|en|a|ne|ene)$/;
export function finnObjekt(q: string, k: TolkKontekst): LabObject | null {
  const n = norm(q.replace(/\bmL\b/i, 'mL')); if (!n) return null;
  if (/^(det|den|dette|denne|her|valgt)$/.test(n)) return k.valgt;
  const poeng = (o: LabObject) => { let b = 0; for (const a of alias(o, k)) { const s = n.replace(BOY, ''), v = a === n ? 4 : a === s || (s.length > 3 && a.replace(/e$/, '') === s) ? 3 : n.length > 2 && a.startsWith(n) ? 2 : s.length > 3 && a.startsWith(s) ? 1.5 : 0; if (v > b) b = v; } return b && (o === k.valgt ? b + 0.4 : b); };
  let best: LabObject | null = null, p = 0;
  for (const o of k.objekter) { const v = poeng(o); if (v > p) { p = v; best = o; } }
  return best;
}

/** «250 mL beger», «beger 250», «3 reagensrør» */
export function finnUtstyrITekst(tekst: string): { def: EquipmentDef; storrelse?: string; antall: number } | null {
  let t = tekst.trim(), antall = 1, st: number | undefined;
  const m1 = /^(\d+)\s*(?:mL|ml)\s+/.exec(t); if (m1) { st = +m1[1]; t = t.slice(m1[0].length); }
  const m2 = /\s+(?:på\s+)?(\d+)\s*(?:mL|ml)?$/.exec(t); if (m2 && st === undefined) { st = +m2[1]; t = t.slice(0, m2.index); }
  const m3 = /^(\d+|en|ett|et|to|tre|fire|fem|seks)\s+/i.exec(t); if (m3) { antall = Math.min(12, TALLORD[m3[1].toLowerCase()] ?? +m3[1]); t = t.slice(m3[0].length); }
  const n = norm(t); if (n.length < 2) return null;
  const def = sokUtstyr(t).find((d) => [d.navn, d.id, ...d.synonymer].some((s) => { const a = norm(s); return a === n || a === n.replace(BOY, '') || a + 'er' === n || a + 'r' === n || a + 'e' === n; }));
  if (!def) return null;
  const stor = def.storrelser?.find((s) => s.mL === st || s.id === String(st))?.id;
  if (st !== undefined && !stor && def.storrelser) return { def, storrelse: def.storrelser.reduce((a, b) => (Math.abs((b.mL ?? 0) - st!) < Math.abs((a.mL ?? 0) - st!) ? b : a)).id, antall };
  return { def, storrelse: stor, antall };
}

/** Glasset som står under byretta, ellers det med elektrode i, ellers kolbe før beger. */
function underByretta(b: LabObject | undefined, k: TolkKontekst): LabObject | undefined {
  const glass = k.objekter.filter((o) => o.mix && o !== b && /kolbe|beger/.test(o.type)), holder = b?.parent?.id;
  return glass.find((o) => holder && o.parent?.id === holder) ?? glass.find((o) => k.objekter.some((e) => e.type === 'phelektrode' && e.parent?.id === o.id)) ?? glass.find((o) => o.type === 'erlenmeyerkolbe') ?? glass[0];
}

export function tolkKommando(tekst: string, k: TolkKontekst): Kommando {
  const inn = tekst.trim().replace(/[.!]$/, '').replace(/\s+/g, ' ');
  if (/^(pause|stopp|frys)$/i.test(inn)) return { slag: 'styring', hva: 'pause', handlinger: [] };
  if (/^(start|fortsett|spill)$/i.test(inn)) return { slag: 'styring', hva: 'start', handlinger: [] };
  if (/^(rydd benken|nullstill|tøm benken|rydd alt|start på nytt)$/i.test(inn)) return { slag: 'styring', hva: 'nullstill', handlinger: [] };
  if (/^(hjelp|\?)$/i.test(inn)) return { slag: 'styring', hva: 'hjelp', handlinger: [] };
  let verb = '', rest = inn;
  for (const [re, v] of VERB) { const m = re.exec(inn); if (m) { verb = v; rest = inn.slice(m[0].length).trim(); break; } }

  // Siste «i/til/på» der det som står bak, er noe på benken eller et glass vi kan ta fram
  let mal: LabObject | null = null, nytt: ReturnType<typeof finnUtstyrITekst> = null, hva = rest;
  for (const m of [...` ${rest}`.matchAll(PREP)].reverse()) {
    const bak = rest.slice(m.index + m[0].length - 1), foran = rest.slice(0, Math.max(0, m.index - 1)).trim();
    const o = finnObjekt(bak, k), u = o ? null : finnUtstyrITekst(bak);
    if (o || u) { mal = o; nytt = u; hva = foran; break; }
  }
  const ukjent = (feil: string): Kommando => ({ slag: 'ukjent', feil, handlinger: [] });
  const navn = (o: LabObject) => k.navn(o);

  if (['rør', 'rist', 'tøm', 'fjern', 'tenn', 'slukk', 'les-av', 'løsne', 'velg'].includes(verb)) {
    const tag = verb === 'tenn' || verb === 'slukk' ? (o: LabObject) => 'tent' in o.state : ['rør', 'rist', 'tøm'].includes(verb) ? (o: LabObject) => !!o.mix : () => true;
    const o = (rest ? finnObjekt(rest, k) : null) ?? (rest ? null : k.valgt && tag(k.valgt) ? k.valgt : k.objekter.find(tag) ?? null);
    if (!o) return ukjent(rest ? `Fant ikke «${rest}» på benken.` : 'Velg noe på benken først.');
    if (verb === 'velg') return { slag: 'velg', objekt: o, handlinger: [] };
    return { slag: 'handling', tekst: `${{ rør: 'Rør i', rist: 'Rist', tøm: 'Tøm og vask', fjern: 'Fjern', tenn: 'Tenn', slukk: 'Slukk', 'les-av': 'Les av', løsne: 'Ta ned' }[verb]} ${navn(o)}`, handlinger: [{ a: verb, id: o.id } as Action] };
  }
  if (verb === 'plasser') {
    const o = finnObjekt(hva, k); if (!o) return ukjent(`Fant ikke «${hva}» på benken.`);
    if (!mal) return ukjent(`Hvor skal ${navn(o)} stå? Skriv for eksempel «sett ${navn(o).toLowerCase()} på trefoten».`);
    return { slag: 'handling', tekst: `Sett ${navn(o)} i eller på ${navn(mal)}`, handlinger: [{ a: 'plasser', id: o.id, i: mal.id }] };
  }
  if (verb === 'titrer') {
    const m = /^(?:til\s+)?pH\s*=?\s*([\d.,]+)$/i.exec(rest), b = k.objekter.find((o) => o.type === 'byrette'), u = k.valgt?.mix && k.valgt !== b ? k.valgt : underByretta(b, k);
    if (!m) return ukjent('Skriv hvor langt du vil titrere, for eksempel «titrer til pH 8».');
    if (!b || !u) return ukjent('Titrering trenger en fylt byrette over en kolbe eller et beger.');
    const v = +m[1].replace(',', '.'), pH = k.pH?.(u) ?? 0;
    return { slag: 'handling', tekst: `Titrer til pH ${m[1].replace('.', ',')} i ${navn(u)}`, handlinger: [{ a: 'titrer', byrette: b.id, til: { t: 'pH', obj: u.id, op: pH < v ? '>' : '<', v } }] };
  }
  if (verb === 'hell' || verb === 'pipetter') {
    const m = /^([\d.,]+)\s*(?:mL|ml)\s+(?:av\s+|fra\s+)?/.exec(hva), kilde = finnObjekt(m ? hva.slice(m[0].length) : hva.replace(/^fra\s+/, ''), k);
    if (kilde?.mix) {
      if (!mal) return ukjent(`Hvor skal innholdet i ${navn(kilde)} helles?`);
      if (mal !== kilde) { const mL = m ? +m[1].replace(',', '.') : undefined; return { slag: 'handling', tekst: `${verb === 'pipetter' ? 'Pipettér' : 'Hell'} ${mL ? `${m![1]} mL` : 'alt'} fra ${navn(kilde)} i ${navn(mal)}`, handlinger: [verb === 'pipetter' && mL ? { a: 'pipetter', fra: kilde.id, til: mal.id, mL } : { a: 'hell', fra: kilde.id, til: mal.id, mL }] }; }
    }
  }
  if (!verb || verb === 'taframm') {
    const u = finnUtstyrITekst(rest);
    // Et glass som alt står der, velges i stedet for å tas fram på nytt når nummeret stemmer
    const o = !verb && /\d$/.test(rest) ? finnObjekt(rest, k) : null;
    const tallet = /\d+$/.exec(rest)?.[0], erStorrelse = u?.def.storrelser?.some((s) => s.id === tallet || String(s.mL) === tallet);
    if (o && alias(o, k).includes(norm(rest)) && !erStorrelse) return { slag: 'velg', objekt: o, handlinger: [] };
    if (u) { const ids: string[] = []; return { slag: 'utstyr', ...u, handlinger: Array.from({ length: u.antall }, () => { let id = k.nyId(u.def.id); while (ids.includes(id)) id = id.replace(/\d+$/, (n) => String(+n + 1)); ids.push(id); return { a: 'ta-fram' as const, type: u.def.id, id, storrelse: u.storrelse }; }) }; }
    if (verb) return ukjent(`Kjenner ikke utstyret «${rest}».`);
    if (o) return { slag: 'velg', objekt: o, handlinger: [] };
  }

  let t = k.kjemi.tolk(hva);
  // Målet var kanskje en del av navnet, eller så er ikke noe stoff kjent
  if (!t.reagens && !t.stoff && hva !== rest) { const hele = k.kjemi.tolk(rest); if (hele.reagens) { t = hele; mal = null; nytt = null; } }
  const alle = k.kjemi.tolkFlere?.(hva) ?? [], flere = alle.length > 1 && alle.every((x) => x.reagens) ? alle : undefined;
  if (flere) t = flere[0];
  if (!t.reagens) return t.stoff ? { slag: 'tilsett', tolkning: t, mal, malErValgt: false, handlinger: [] } : ukjent(t.feil ?? `Skjønte ikke «${hva}».`);
  const o = mal ?? (nytt ? null : k.valgt?.mix ? k.valgt : null);
  const ha = (til: ObjId): Action[] => (flere ?? [t]).map((x) => ({ a: 'tilsett', til, hva: x.reagens! }));
  if (o && !o.mix) return ukjent(`${navn(o)} kan ikke ha innhold.`);
  if (o) return { slag: 'tilsett', tolkning: t, flere, mal: o, malErValgt: !mal, handlinger: ha(o.id) };
  if (nytt) { const id = k.nyId(nytt.def.id); return { slag: 'tilsett', tolkning: t, flere, mal: null, nyttMal: nytt, malErValgt: false, handlinger: [{ a: 'ta-fram', type: nytt.def.id, id, storrelse: nytt.storrelse }, ...ha(id)] }; }
  return { slag: 'tilsett', tolkning: t, flere, mal: null, malErValgt: false, handlinger: [] };
}

/** Hvilket ord som er under arbeid ved enden av teksten. */
export function halvferdig(tekst: string, k: TolkKontekst): Halvferdig {
  let fra = 0;
  const v = VERB.find(([re]) => re.test(tekst)); if (v) fra = v[0].exec(tekst)![0].length;
  const verb = v?.[1] ?? '';
  let etterPrep: number | null = null;
  for (const m of tekst.matchAll(PREP)) etterPrep = m.index + m[0].length;
  if (etterPrep != null && etterPrep >= fra) { const foran = tekst.slice(fra, etterPrep).replace(/\s(?:oppi|opp i|ned i|over i|i|til|på|under)\s+$/i, ''); if (verb || k.kjemi.tolk(foran).stoff) return { fra: etterPrep, tekst: tekst.slice(etterPrep), venter: 'objekt' }; }
  if (['rør', 'rist', 'fjern', 'tenn', 'slukk', 'les-av', 'løsne', 'velg', 'plasser', 'hell', 'pipetter', 'tøm'].includes(verb)) return { fra, tekst: tekst.slice(fra), venter: 'objekt' };
  const start = fra;
  for (let i = 0; i < 4; i++) { const m = MENGDE.exec(tekst.slice(fra)); if (!m || !m[0]) break; fra += m[0].length; const av = /^(?:av|med)\s+/i.exec(tekst.slice(fra)); if (av) fra += av[0].length; }
  return { fra, tekst: tekst.slice(fra), venter: fra > start || verb === 'tilsett' ? 'stoff' : 'alt' };
}
