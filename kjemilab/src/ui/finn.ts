/**
 * Finner ting på benken og utstyr i skapet ut fra det folk skriver: «begeret», «den store kolben», «saltsyra», «9 V batteri», «rød lysdiode», «kobberelektrode».
 * Uten DOM, så det kan testes i Node.
 */
import { ORDLISTE } from '../chem/ordliste.ts';
import { avstand, normaliser } from '../chem/search.ts';
import { CATALOG, norm, variant } from '../lab/catalog.ts';
import type { Action, EquipmentDef, LabObject, ObjId, Tube } from '../lab/types.ts';
import type { KjemiTjeneste, LabTjeneste, Tjenester } from './tjenester.ts';

/** Det tolken trenger å vite om innholdet i et glass. */
export interface Innhold { mL: number; T: number; pH: number | null; g: number; /** Alle stoffene i glasset, med id. */ stoffer?: string[] }
export interface ForsokInfo { id: string; tittel: string; tema: string }
export interface TolkKontekst {
  kjemi: KjemiTjeneste;
  objekter: LabObject[];
  navn(o: LabObject): string;
  def(o: LabObject): EquipmentDef | undefined;
  valgt: LabObject | null;
  /** Det siste brukeren gjorde noe med. Brukes når ingenting er valgt. */
  sist?: LabObject | null;
  pH?(o: LabObject): number | null;
  innhold?(o: LabObject): Innhold | null;
  ledninger?: readonly Tube[];
  forsok?: readonly ForsokInfo[];
  /** Glass setningen nevner ved navn. De er ikke ledige å blande i: «løs salt i vann og hell halvparten i kolben». */
  opptatt?: ReadonlySet<ObjId>;
  nyId(type: string): ObjId;
}
// Det Ui bruker for å vise til ting på benken
export function navnPaa(lab: LabTjeneste, o: LabObject | ObjId): string {
  const x = typeof o === 'string' ? lab.hent(o) : o; if (!x) return String(typeof o === 'string' ? o : o.id);
  if (x.etikett) return x.etikett;
  if (x.type === 'dryppbronn') return `Brønn ${nummer(x)}`;
  const n = elektrodenavn(x)?.[0] ?? lab.katalog().find((d) => d.id === x.type)?.navn ?? x.type, like = [...lab.objekter()].filter((y) => y.type === x.type && !y.etikett && (y.type !== 'elektrode' || elektrodenavn(y)![0] === n));
  return like.length < 2 && (!like.length || like[0].id === x.id) ? n : `${n} ${/(\d+)$/.exec(x.id)?.[1] ?? like.indexOf(x) + 1}`;
}
export function ledigId(lab: LabTjeneste, type: string): ObjId {
  const grunn = ({ begerglass: 'beger', erlenmeyerkolbe: 'kolbe', reagensror: 'ror', reagensflaske: 'flaske', bunsenbrenner: 'brenner' } as Record<string, string>)[type] ?? type;
  for (let i = 1; ; i++) if (!lab.hent(`${grunn}${i}`)) return `${grunn}${i}`;
}
/** Etiketter som ikke sier hva det er: «2», «A», «b1». */
const KORT = /^[A-ZÆØÅa-zæøå]{0,3}\d{0,2}$/;
const KORTNAVN: Record<string, string> = { reagensror: 'rør', begerglass: 'beger', erlenmeyerkolbe: 'kolbe', reagensflaske: 'flaske', kyvette: 'kyvette', dryppbronn: 'brønn' };
/** Benken slik tolken ser den. */
export function tolkKontekst(t: Tjenester, valgt: LabObject | null, sist: LabObject | null = null): TolkKontekst {
  const lab = t.lab, analyse = (o: LabObject) => (o.mix && !(o.mix as { isEmpty?: boolean }).isEmpty && 'state' in o.mix ? lab.analyse(o) : null);
  return {
    kjemi: t.kjemi, objekter: [...lab.objekter()], valgt, sist, navn: (o) => navnPaa(lab, o), def: (o) => lab.katalog().find((d) => d.id === o.type), nyId: (type) => ledigId(lab, type),
    pH: (o) => analyse(o)?.pH ?? null, ledninger: lab.forbindelser(), forsok: t.forsok(),
    innhold: (o) => { if (!o.mix) return null; const a = analyse(o); return a ? { mL: a.vPolar + a.vOrg, T: a.T, pH: a.pH ?? null, g: a.masse, stoffer: [...a.species.map((s) => normaliser(s.navn.replace(/ \(.*$/, ''))), ...a.solids.map((s) => s.id)] } : { mL: 0, T: 20, pH: null, g: 0 }; },
  };
}

export interface Utstyrstreff { def: EquipmentDef; storrelse?: string; antall: number; state?: Record<string, unknown> }

export const TALLORD: Record<string, number> = { en: 1, ett: 1, et: 1, ei: 1, a: 1, an: 1, one: 1, to: 2, two: 2, tre: 3, three: 3, fire: 4, four: 4, fem: 5, five: 5, seks: 6, begge: 2, sju: 7, åtte: 8, ni: 9, ti: 10 };
export const stor = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);

// ---------------------------------------------------------------- navn på det som står på benken

const STOFFNAVN: Record<string, string> = { Cu: 'Kobber', Zn: 'Sink', C: 'Karbon', Pt: 'Platina', Fe: 'Jern', Ag: 'Sølv', Pb: 'Bly', Ni: 'Nikkel', Mg: 'Magnesium', Al: 'Aluminium' };
/** «Kobberelektrode», «Sinkplate», «Spiker»: navnet i ubestemt og bestemt form. */
export function elektrodenavn(o: Pick<LabObject, 'type' | 'storrelse' | 'state'>): [string, string] | null {
  if (o.type !== 'elektrode') return null;
  const s = STOFFNAVN[o.state.sub as string] ?? '', [a, b] = ({ spiker: ['spiker', 'spikeren'], galvanisert: ['galvanisert spiker', 'den galvaniserte spikeren'], blyant: ['blyantstift', 'blyantstiften'], plate: ['plate', 'plata'], trad: ['tråd', 'tråden'], nokkel: ['nøkkel', 'nøkkelen'] } as Record<string, [string, string]>)[o.storrelse ?? ''] ?? ['elektrode', 'elektroden'];
  return /^(?:spiker|galvanisert|blyant|nokkel)$/.test(o.storrelse ?? '') ? [stor(a), b] : [stor(s.toLowerCase() + a), s.toLowerCase() + b];
}
/** Navnet i et eksempel: «hell begerglasset i kolben», ikke «hell CuSO₄ i kolben», som ser ut som et stoff. */
export const iEksempel = (o: LabObject, k: TolkKontekst): string => (o.etikett && !KORT.test(o.etikett) ? k.def(o)?.bestemt : undefined) ?? iSetning(o, k);
/** «begerglasset», «beger 2» eller etiketten, slik det står inne i en setning. */
export function iSetning(o: LabObject, k: TolkKontekst): string {
  const n = k.navn(o), d = k.def(o);
  if (o.etikett) return KORT.test(o.etikett) ? `${KORTNAVN[o.type] ?? (d ? liten(d.navn) : 'glass')} ${o.etikett}` : o.etikett; // «rør 2», ikke bare «2»
  const e = elektrodenavn(o); if (e && n === e[0]) return e[1];
  if (d && (n === d.navn || !k.objekter.some((x) => x.type === o.type))) return e?.[1] ?? d.bestemt ?? liten(n);
  return liten(n);
}
export const liten = (n: string) => (/^(?:pH|LED|TLC|UV|U-)/.test(n) ? n : n.charAt(0).toLowerCase() + n.slice(1));

const ARTIKKEL = /^(?:den|det|de|dette|denne|et|en|ei|mitt|min|the|a|an|dette her|valgte)\s+/i;
/** Bestemt form og flertall → ordstammen. */
const stamme = (n: string) => n.replace(/(?:ene|ane|er|re|et|en|ne|a|e)$/, '');
const FELLES: Record<string, (o: LabObject) => boolean> = {
  glass: (o) => !!o.mix && o.type !== 'dryppbronn', losning: (o) => !!o.mix, blanding: (o) => !!o.mix, vaeske: (o) => !!o.mix, innhold: (o) => !!o.mix, lyspaer: (o) => o.type === 'lyspaere', paer: (o) => o.type === 'lyspaere', lamp: (o) => o.type === 'lyspaere' || o.type === 'led',
  flamme: (o) => !!o.state.tent, brenner: (o) => /brenner$/.test(o.type), plat: (o) => o.type === 'varmeplate', kolb: (o) => /kolbe$/.test(o.type), ror: (o) => o.type === 'reagensror', propp: (o) => o.type === 'gummipropp' || o.type === 'propp',
  elektrod: (o) => o.type === 'elektrode', instrument: (o) => /maler|meter|sensor/.test(o.type), flask: (o) => o.type === 'reagensflaske', stang: (o) => o.type === 'stativ', skal: (o) => /skal$/.test(o.type), strom: (o) => o.type === 'stromforsyning' || o.type === 'batteri', dioden: (o) => o.type === 'led',
};

/** Navnene regnes ut én gang for hver benk; tolken spør om dem for hvert ord i setningen. */
const aliaser = new WeakMap<LabObject[], Map<LabObject, string[]>>();
/** Alle navn et objekt kan omtales med. */
export function alias(o: LabObject, k: TolkKontekst): string[] {
  let m = aliaser.get(k.objekter); if (!m) aliaser.set(k.objekter, m = new Map());
  let l = m.get(o); if (!l) m.set(o, l = lagAlias(o, k)); return l;
}
function lagAlias(o: LabObject, k: TolkKontekst): string[] {
  const d = k.def(o), merke = o.etikett && KORT.test(o.etikett) ? o.etikett : '', nr = merke || /(\d+)$/.exec(o.id)?.[1], vist = /(\d+)$/.exec(k.navn(o))?.[1], grunn = [d?.navn ?? o.type, ...(d?.synonymer ?? []), ...(KORTNAVN[o.type] ? [KORTNAVN[o.type]] : []), ...(d?.storrelser ?? []).filter((s) => s.id === o.storrelse && /[a-zæøå]{3}/i.test(s.navn)).map((s) => s.navn)]; // «peanøtten», «sitronen»
  const etikett = o.etikett ? [normaliser(o.etikett), normaliser(o.etikett.split(',')[0]), norm(o.etikett.normalize('NFKC')), norm(o.etikett.normalize('NFKC').split(',')[0])] : [];
  const el = elektrodenavn(o);
  return [...etikett, ...(el ? el.map(norm) : []), ...[k.navn(o), o.id, ...grunn, ...(nr ? grunn.map((g) => g + nr) : []), ...(vist && vist !== nr ? grunn.map((g) => g + vist) : []), ...(o.storrelse ? grunn.flatMap((g) => [`${o.storrelse}mL${g}`, `${g}${o.storrelse}`]) : [])].map(norm)].filter(Boolean);
}

/** Med og uten krystallvann er samme stoff for den som skriver. */
const samme = (a: string | undefined, b: string) => a !== undefined && a.replace(/_\d*H2O$/, '') === b.replace(/_\d*H2O$/, '');
const rang = (o: LabObject, k: TolkKontekst) => (o === k.valgt ? 0.4 : o === k.sist ? 0.2 : 0);
export function finnObjekt(q: string, k: TolkKontekst): LabObject | null { return finnAlle(q, k)[0] ?? null; }
/** Alt på benken som passer til beskrivelsen like godt, det valgte først. `bareNavn`: ikke skrivefeil, og ikke det som står på etiketten i en annen skrivemåte. */
export function finnAlle(q: string, k: TolkKontekst, bareNavn = false): LabObject[] {
  let t = q.trim();
  if (/^(?:det|den|dette|denne|her|der|valgt|dem|it|this)$/i.test(t)) { const o = k.valgt ?? k.sist; return o ? [o] : []; }
  let velg: ((l: LabObject[]) => LabObject[]) | null = null;
  const storr = (o: LabObject) => parseFloat(o.storrelse ?? '') || 0, med = (re: RegExp, f: (l: LabObject[]) => LabObject[]) => { const m = re.exec(t); if (m) { t = t.slice(m[0].length); velg = f; } };
  t = t.replace(ARTIKKEL, '');
  med(/^(?:store|største|stor)\s+/i, (l) => [...l].sort((a, b) => storr(b) - storr(a))); med(/^(?:lille|minste|liten|lite|vesle)\s+/i, (l) => [...l].sort((a, b) => storr(a) - storr(b)));
  med(/^(?:første)\s+/i, (l) => [...l].sort((a, b) => nummer(a) - nummer(b))); med(/^(?:andre|annet)\s+/i, (l) => { const s = [...l].sort((a, b) => nummer(a) - nummer(b)); return s[1] ? [s[1]] : s; }); med(/^(?:tomme|tomt)\s+/i, (l) => l.filter((o) => (k.innhold?.(o)?.mL ?? 0) < 0.01 && (k.innhold?.(o)?.g ?? 0) < 1e-3));
  t = t.replace(ARTIKKEL, '').replace(/\s*(?:nr\.?|nummer|#)\s*(?=\d)/i, ' ').replace(/^(?:glasset|flaska|flasken|begeret|kolben) med\s+/i, '');
  const n = norm(t.normalize('NFKC').replace(/\bmL\b/i, 'mL')); if (!n) return [];
  const s = stamme(n), felles = FELLES[s] ?? FELLES[n];
  const poeng = (o: LabObject) => {
    let b = 0;
    for (const a of alias(o, k)) {
      const v = a === n ? 4 : a === s || (s.length > 2 && stamme(a) === s) ? 3 : n.length > 2 && a.startsWith(n) ? 2 : s.length > 3 && a.startsWith(s) ? 1.5 : 0;
      if (v > b) b = v;
    }
    return b || (felles?.(o) ? 1.2 : 0);
  };
  let l = k.objekter.map((o) => ({ o, p: poeng(o) })).filter((x) => x.p > 0);
  // Skrivefeil: «begert», «kolbn»
  if (!l.length && !bareNavn && s.length >= 4 && !/\d/.test(n)) l = k.objekter.map((o) => ({ o, p: alias(o, k).some((a) => a.length > 3 && avstand(s, stamme(a), 1) <= 1) ? 1 : 0 })).filter((x) => x.p > 0);
  if (!l.length && !bareNavn && n.length > 3 && !/\d|blåstein|pulver|krystall|korn/i.test(t)) { const s0 = k.kjemi.tolk(t).stoff?.id, merket = s0 ? k.objekter.filter((o) => o.mix && o.etikett && samme(k.kjemi.tolk(o.etikett.split(',')[0]).stoff?.id, s0)) : []; l = merket.map((o) => ({ o, p: 1 })); }
  const topp = Math.max(0, ...l.map((x) => x.p)), like = l.filter((x) => x.p === topp).sort((a, b) => rang(b.o, k) - rang(a.o, k)).map((x) => x.o);
  return velg ? (velg as (l: LabObject[]) => LabObject[])(like) : like;
}
const nummer = (o: LabObject) => +(/(\d+)$/.exec(o.id)?.[1] ?? 0);

// ---------------------------------------------------------------- utstyr i skapet

const MATERIALE: [RegExp, string][] = [[/^kobber|^copper|^cu/, 'Cu'], [/^sink|^zinc|^zn/, 'Zn'], [/^(?:karbon|grafitt|kull|carbon|graphite)/, 'C'], [/^platina|^pt/, 'Pt'], [/^(?:jern|stal|iron)/, 'Fe'], [/^solv|^silver/, 'Ag'], [/^bly|^lead/, 'Pb'], [/^nikkel|^nickel/, 'Ni'], [/^magnesium/, 'Mg'], [/^aluminium/, 'Al']];
/** «kobberelektrode», «karbonstaver», «sinkplate», «elektroder»: null når det heller er et stoff («sinkbiter»). */
export function finnElektrode(tekst: string): Omit<Utstyrstreff, 'antall'> | null {
  const n = norm(tekst.replace(/^\d+\s+/, '')), m = /^(.*?)(?:elektrode(?:r|n|ne)?|electrodes?|stav(?:er|en|ene)?|rods?|plate(?:r|n|ne)?|spiker(?:en|e)?|spikre(?:ne)?)$/.exec(n);
  if (!m) return null;
  const stoff = MATERIALE.find(([re]) => re.test(m[1]))?.[1], form = /plate/.test(n) ? 'plate' : /spik/.test(n) ? (/galv|sink/.test(m[1]) ? 'galvanisert' : 'spiker') : 'strimmel';
  if (m[1] && !stoff && !/galv/.test(m[1])) return null;
  if (!m[1] && !/elektrode|electrode|spik/.test(n)) return null;
  return { def: CATALOG.find((d) => d.id === 'elektrode')!, storrelse: form, state: form === 'spiker' || form === 'galvanisert' ? undefined : { sub: stoff ?? 'C' } };
}

const LEDORD: [RegExp, string][] = [[/\brødt?\b|\bred\b/i, 'rød'], [/\bgult?\b|\byellow\b/i, 'gul'], [/\bgrønnt?\b|\bgrønt\b|\bgreen\b/i, 'grønn'], [/(?:^|\s)bl(?:å|ått)(?=\s|$)|\bblue\b/i, 'blå'], [/\bhvitt?\b|\bwhite\b/i, 'hvit']];
/** Ord folk bruker om utstyr, som ikke står i katalogen. */
const KALLENAVN: Record<string, string> = {
  reagensglass: 'reagensror', reagensglas: 'reagensror', proveglass: 'reagensror', glass: 'begerglass', glas: 'begerglass', kopp: 'begerglass', bagerglass: 'begerglass', begglas: 'begerglass', phmaler: 'phmeter', phmaaler: 'phmeter', phsensor: 'phelektrode', pearetut: 'byrette', burette: 'byrette', vannkoker: 'varmeplate', kokeplate: 'varmeplate', komfyr: 'varmeplate',
  gassbluss: 'bunsenbrenner', bluss: 'bunsenbrenner', propp: 'gummipropp', kork: 'gummipropp', ledningsevnemaler: 'konduktivitetsmaler', amperemeter: 'multimeter', temperaturmaler: 'termometer', gradestokk: 'termometer', paere: 'lyspaere', lampe: 'lyspaere', stromkilde: 'stromforsyning', spenningskilde: 'stromforsyning', nettbord: 'trefot', skalvekt: 'vekt',
  universalpapir: 'phpapir', phstrips: 'phpapir', phpapir: 'phpapir', phpaper: 'phpapir', filter: 'trakt', filterpapir: 'trakt', sug: 'pipette', stirrer: 'varmeplate', magnetrorer: 'varmeplate', holder: 'klemme', lys: 'stearinlys', fyrstikker: 'fyrstikk', fyrstikkeske: 'fyrstikk', rorstativ: 'reagensrorstativ', reagensrorholder: 'reagensrorstativ', saltbru: 'saltbro', saltbridge: 'saltbro', vannspaltingsapparat: 'hoffmannapparat',
};
const BOY = /(?:et|en|a|ne|ene)$/;

/** Alle bøyninger av navnene i katalogen → utstyret. Bygges én gang, for tolken spør mange ganger per setning. */
let navneliste: { eget: Map<string, EquipmentDef>; grunn: Map<string, EquipmentDef>; boyd: Map<string, EquipmentDef>; alle: { a: string; d: EquipmentDef }[] } | null = null;
function utstyrsnavn() {
  if (navneliste) return navneliste;
  const r = { eget: new Map<string, EquipmentDef>(), grunn: new Map<string, EquipmentDef>(), boyd: new Map<string, EquipmentDef>(), alle: [] as { a: string; d: EquipmentDef }[] }, legg = (m: Map<string, EquipmentDef>, n: string, d: EquipmentDef) => { if (!m.has(n)) m.set(n, d); };
  for (const d of CATALOG) {
    legg(r.eget, norm(d.navn), d); legg(r.eget, norm(d.id), d);
    for (const s of [d.navn, d.id, d.bestemt ?? '', ...d.synonymer]) { const a = norm(s); if (a.length < 2) continue; legg(r.grunn, a, d); for (const n of [a, a + 'er', a + 'r', a + 'e', a + 's', a.replace(/e$/, 'er'), a.replace(/e$/, 'en'), a.replace(/er$/, 're'), a.replace(/e$/, 'a')]) legg(r.boyd, n, d); }
    for (const s of [d.navn, ...d.synonymer]) { const a = norm(s); if (a.length >= 4) r.alle.push({ a, d }); }
  }
  return (navneliste = r);
}
const utstyrshusk = new Map<string, Utstyrstreff | null>();
/** «250 mL beger», «beger 250», «3 reagensrør», «stort beger», «9 V batteri», «220 ohm motstand». `slurv`: godta skrivefeil også. */
export function finnUtstyrITekst(tekst: string, slurv = false): Utstyrstreff | null {
  const nokkel = (slurv ? '~' : '') + tekst; let u = utstyrshusk.get(nokkel);
  if (u === undefined) { if (utstyrshusk.size > 2000) utstyrshusk.clear(); utstyrshusk.set(nokkel, u = lesUtstyr(tekst, slurv)); }
  return u && { ...u };
}
function lesUtstyr(tekst: string, slurv: boolean): Utstyrstreff | null {
  let t = tekst.trim().replace(/^(?:et par|a pair of)\s+/i, '2 '), antall = 1, tall: number | undefined, enhet = '', storre = 0;
  const ta = (re: RegExp) => { const m = re.exec(t); if (m) t = `${t.slice(0, m.index)} ${t.slice(m.index + m[0].length)}`.replace(/\s+/g, ' ').trim(); return m; };
  const antallsord = /^(\d+|en|ett|et|ei|to|tre|fire|fem|seks|sju|åtte|ni|ti|begge|a|an|one|two|three|four|five)\s+(?!(?:m?l|cl|dl|cm|v|volt|a|ampere?|ω|k?ohm|k?Ω|µF|vindinger)\b)/i;
  let m = antallsord.exec(t); if (m) { antall = Math.min(12, TALLORD[m[1].toLowerCase()] ?? +m[1]); t = t.slice(m[0].length); }
  m = ta(/(?:^|\s)(\d+(?:[.,]\d+)?)\s*(k)\s*(?:ohm|Ω)?(?=\s|$)/i); if (m) { tall = +m[1].replace(',', '.') * 1000; enhet = 'ohm'; }
  else if ((m = ta(/(?:^|\s)(?:på\s+)?(\d+(?:[.,]\d+)?)[\s-]*(mL|cl|dL|V|volts?|A|ampere?|ohm|Ω|vindinger|µF|liter|L)(?=\s|$)/i))) { tall = +m[1].replace(',', '.') * (/^dl$/i.test(m[2]) ? 100 : /^cl$/i.test(m[2]) ? 10 : /^l(iter)?$/i.test(m[2]) ? 1000 : 1); enhet = /l$|liter/i.test(m[2]) ? 'mL' : /^v/i.test(m[2]) && !/vind/i.test(m[2]) ? 'V' : /^a/i.test(m[2]) ? 'A' : /ohm|Ω/i.test(m[2]) ? 'ohm' : ''; }
  else if ((m = ta(/\s(?:på\s+)?(\d+)$/))) tall = +m[1];
  if ((m = antall === 1 ? antallsord.exec(t) : null)) { antall = Math.min(12, TALLORD[m[1].toLowerCase()] ?? +m[1]); t = t.slice(m[0].length); }
  if (ta(/^(?:stort|stor|store|large|big)\s+/i)) storre = 1; else if (ta(/^(?:lite|liten|små|smått|small)\s+/i)) storre = -1; else ta(/^(?:rent?|tomt?|tomme|nytt?|nye|vanlige?|new|clean|empty)\s+/i);
  const led = LEDORD.find(([re]) => re.test(t))?.[1]; if (led && /led|diode|lysdiode/i.test(t)) t = 'lysdiode';
  const papir = ta(/(?:^|\s)(rød[te]?|blått?|blåe?)(?=\s+(?:lakmus|litmus))/i); // papiret selges i to farger
  const n = norm(t); if (n.length < 2) return null;
  const v = variant(t) ?? variant(t.replace(/(?:er|r)$/, '')) ?? variant(t.replace(/(?:en|et)$/, '')), el = v ? null : finnElektrode(t);
  if (v) return { def: CATALOG.find((d) => d.id === v.type)!, storrelse: v.storrelse, antall, state: v.state };
  if (el) return { ...el, antall: /elektroder$|elektrodene$|stav(?:er|ene)$/i.test(t) && antall === 1 ? 2 : antall };
  const N = utstyrsnavn(), kort = n.replace(BOY, '');
  // «propp» alene er den med glassrør: den tåler gass, og røret er lukket til det kommer en slange på
  const kalt = KALLENAVN[n] ?? KALLENAVN[kort];
  let def = (n === 'propp' ? CATALOG.find((d) => d.id === 'gummipropp') : N.eget.get(n)) ?? N.boyd.get(n) ?? (kort.length > 1 ? N.grunn.get(kort) : undefined) ?? (kalt ? CATALOG.find((d) => d.id === kalt) : undefined);
  if (!def && slurv && n.length >= 5 && !ORDLISTE.has(t.toLowerCase())) { // «elektroner» er et riktig ord, ikke elektroder med en feil
    let best = n.length >= 9 ? 3 : 2;
    for (const { a, d } of N.alle) { if (Math.abs(a.length - n.length) >= best) continue; const av = avstand(n, a, best - 1); if (av < best) { best = av; def = d; } }
  }
  if (!def) return null;
  const str = def.storrelser;
  if (!str) return tall !== undefined && enhet === 'mL' ? null : { def, antall };
  // «100 mL destillert vann» er vann, ikke en sprøyteflaske
  const verdi = (s: { id: string; mL?: number }) => (def!.id === 'motstand' ? (s.id.includes('k') ? parseFloat(s.id.replace(/k(\d)/, '.$1').replace('k', '')) * 1000 : parseFloat(s.id)) : s.mL ?? parseFloat(s.id));
  if (def.id === 'led') return { def, storrelse: led, antall }; if (papir && str.some((s) => s.id === 'rødt')) return { def, storrelse: /^r/i.test(papir[1]) ? 'rødt' : 'blått', antall };
  if (tall !== undefined) {
    if (enhet === 'mL' && !str.some((s) => s.mL)) return null;
    const lik = str.find((s) => verdi(s) === tall || s.id === String(tall));
    return { def, antall, storrelse: (lik ?? str.reduce((a, b) => (Math.abs(verdi(b) - tall!) < Math.abs(verdi(a) - tall!) ? b : a))).id };
  }
  if (storre) return { def, antall, storrelse: (storre > 0 ? str.reduce((a, b) => (verdi(b) > verdi(a) ? b : a)) : str.reduce((a, b) => (verdi(b) < verdi(a) ? b : a))).id };
  return { def, antall };
}

// ---------------------------------------------------------------- ting som er på vei fram

/** Et objekt som finnes først når handlingen er utført, så resten av setningen kan vise til det. */
export function kommende(a: Extract<Action, { a: 'ta-fram' }>): LabObject {
  const d = CATALOG.find((x) => x.id === a.type)!;
  return { id: a.id, type: a.type, storrelse: a.storrelse ?? d.standard ?? d.storrelser?.[0].id, etikett: a.etikett, pos: [0, 0, 0], rotY: 0, state: { ...d.state, ...a.state }, ...(d.profil || d.kapasitet !== undefined ? { mix: {} as LabObject['mix'] } : {}) };
}
/** Samme benk, etter at handlingene er gjort. */
export function etter(k: TolkKontekst, handlinger: readonly Action[]): TolkKontekst {
  const nye = handlinger.flatMap((a) => (a.a === 'ta-fram' ? [kommende(a)] : [])), brukt = new Set(nye.map((o) => o.id)), tilsatt = new Map<ObjId, { mL: number; g: number; stoffer: string[] }>();
  for (const a of handlinger) {
    const inn = a.a === 'tilsett' ? [a.hva] : a.a === 'ta-fram' ? a.innhold ?? [] : [], id = a.a === 'tilsett' ? a.til : a.a === 'ta-fram' ? a.id : '';
    for (const r of inn) { const x = tilsatt.get(id) ?? { mL: 0, g: 0, stoffer: [] }; x.mL += r.mL ?? (r.drops ?? 0) * 0.05; x.g += r.g ?? 0; x.stoffer.push(r.sub); tilsatt.set(id, x); }
  }
  const objekter = [...k.objekter, ...nye], siste = [...handlinger].reverse().map((a) => ('til' in a && typeof a.til === 'string' ? a.til : 'id' in a ? a.id : '')).find((id) => objekter.some((o) => o.id === id));
  return {
    ...k, objekter, sist: objekter.find((o) => o.id === siste) ?? k.sist, valgt: nye.length ? objekter.find((o) => o.id === siste) ?? k.valgt : k.valgt,
    innhold: (o) => { const x = tilsatt.get(o.id), f = nye.includes(o) ? null : k.innhold?.(o) ?? null; return !x ? (nye.includes(o) ? { mL: 0, T: 20, pH: null, g: 0 } : f) : { mL: (f?.mL ?? 0) + x.mL, T: f?.T ?? 20, pH: f?.pH ?? null, g: (f?.g ?? 0) + x.g, stoffer: [...(f?.stoffer ?? []), ...x.stoffer] }; },
    nyId: (type) => { let id = k.nyId(type); while (brukt.has(id)) id = id.replace(/\d+$/, (n) => String(+n + 1)); return id; },
  };
}
