/** Forslagene under kommandofeltet, det mest sannsynlige først. Uten DOM, så rekkefølgen kan testes i Node. */
import { fullfor, slaaOpp } from '../chem/oppslag.ts';
import { avstand, normaliser } from '../chem/search.ts';
import { CATALOG, norm, sokUtstyr } from '../lab/catalog.ts';
import type { Substance } from '../chem/types.ts';
import type { EquipmentDef, LabObject } from '../lab/types.ts';
import { alias, finnObjekt, iSetning, liten, type TolkKontekst } from './finn.ts';
import { halvferdig, tolkKommando, type Kommando } from './kommandotolk.ts';
import { medMengde } from './kommandoplan.ts';
import { stoffordet } from './sikker.ts';

export interface Forslag {
  slag: 'stoff' | 'utstyr' | 'objekt' | 'handling' | 'forsok' | 'nylig';
  /** Hele teksten feltet får når forslaget velges. */
  tekst: string;
  /** Det som vises i lista. */
  vis: string;
  stoff?: Substance; def?: EquipmentDef; objekt?: LabObject;
  /** Kan utføres med en gang. */
  kjor?: boolean;
}

// Det som brukes mest i skolen, i den rekkefølgen man oftest vil ha det
const LOSNING = ['saltsyre', 'natriumhydroksid', 'svovelsyre', 'salpetersyre', 'eddiksyre', 'ammoniakk', 'natriumklorid', 'sølvnitrat', 'kobbersulfat', 'kaliumjodid', 'natriumkarbonat', 'kaliumhydroksid', 'jern(III)klorid', 'kaliumpermanganat', 'bariumklorid', 'kalsiumklorid', 'sinksulfat', 'magnesiumsulfat', 'kobber(II)klorid', 'blynitrat', 'natriumtiosulfat', 'natriumsulfat', 'fosforsyre', 'kaliumtiocyanat', 'lut', 'natriumacetat', 'ammoniumklorid', 'kaliumnitrat', 'hydrogenperoksid', 'maursyre', 'melkesyre', 'oksalsyre', 'sitronsyre'];
const VAESKE = ['vann', 'saltsyre', 'eddik', 'natriumhydroksid', 'etanol', 'destillert vann', 'svovelsyre', 'eddiksyre', 'hydrogenperoksid', 'sølvnitrat', 'kobbersulfat', 'ammoniakk', 'kalkvann', 'salpetersyre', 'natriumklorid', 'aceton', 'heksan', 'bromvann', 'rødkålsaft', 'sitronsaft', 'jodløsning', 'saltvann', 'glyserol', 'metanol', 'propan-1-ol', 'melk', 'olje', 'oksygen', 'karbondioksid', 'hydrogen', 'lut', 'kaliumjodid', 'natriumkarbonat', 'natriumtiosulfat', 'Fehlings væske'];
const FAST = ['salt', 'natron', 'natriumklorid', 'natriumhydroksid', 'sukker', 'kobbersulfat', 'sink', 'magnesium', 'kalsiumkarbonat', 'bakepulver', 'jern', 'sitronsyre', 'svovel', 'kobber', 'aluminium', 'stålull', 'brunstein', 'kobberkarbonat', 'kaliumnitrat', 'ammoniumklorid', 'kaliumjodid', 'stivelse', 'glukose', 'gjær', 'natriumkarbonat', 'marmor', 'karbon', 'is', 'blåstein', 'kaliumpermanganat', 'natriumacetat', 'jod', 'salisylsyre', 'kobberoksid', 'magnesiumoksid', 'bariumhydroksid', 'ammoniumnitrat', 'kalsiumklorid', 'kalsiumhydroksid', 'natrium', 'kalium', 'litium'];
const INDIKATOR = ['fenolftalein', 'bromtymolblått', 'metyloransje', 'universalindikator', 'metylrødt', 'rødkålsaft', 'lakmus', 'tymolblått', 'jodløsning', 'stivelse'];
const STYKKE = ['magnesiumbånd', 'sink', 'kobbertråd', 'jernspiker', 'kobber', 'spiker', 'aluminiumsfolie', 'marmor', 'isbiter', 'jern', 'aluminium', 'magnesium', 'natrium'];
/** Uten mengde: alt om hverandre. */
const VANLIG = ['saltsyre', 'vann', 'natriumhydroksid', 'salt', 'natriumklorid', 'natron', 'kobbersulfat', 'magnesiumbånd', 'magnesium', 'svovelsyre', 'sølvnitrat', 'eddik', 'eddiksyre', 'etanol', 'sukker', 'fenolftalein', 'bromtymolblått', 'bakepulver', 'sink', 'jern', 'kobber', 'kobbertråd', 'kalsiumkarbonat', 'kaliumpermanganat', 'kaliumjodid', 'kalkvann', 'hydrogenperoksid', 'ammoniakk', 'salpetersyre', 'natriumkarbonat', 'rødkålsaft', 'universalindikator', 'metyloransje', 'jod', 'svovel', 'natrium', 'kalium', 'litium', 'aluminium', 'aluminiumsfolie', 'sitronsyre', 'karbondioksid', 'oksygen', 'hydrogen', 'gjær', 'isbiter', 'kritt', 'marmor', 'stålull', 'brunstein', 'blåstein', 'blynitrat', 'jern(III)klorid', 'kobber(II)klorid', 'bariumklorid', 'natriumtiosulfat', 'glukose', 'stivelse', 'aceton', 'lut', 'bromvann', 'metylrødt'];
const UTSTYR = ['begerglass', 'erlenmeyerkolbe', 'reagensror', 'bunsenbrenner', 'byrette', 'malesylinder', 'pipette', 'termometer', 'vekt', 'varmeplate', 'phmeter', 'phelektrode', 'phpapir', 'elektrode', 'batteri', 'lyspaere', 'multimeter', 'stromforsyning', 'trakt', 'trefot', 'malekolbe', 'treflis', 'fyrstikk', 'saltbro', 'digel', 'magnet', 'motstand', 'led', 'bryter', 'stativ'];

/** Navnene i listene slås opp én gang. Tolkingen er for dyr til å gjøres om igjen for hvert tastetrykk. */
const kjent = new Map<string, Substance | undefined>();
const slaOpp = (navn: string, k: TolkKontekst) => { if (!kjent.has(navn)) kjent.set(navn, k.kjemi.tolk(navn).stoff); return kjent.get(navn); };
const mengder = new Map<string, string>();
/** «50 mL 0,1 M » foran et stoffnavn: mengden man får når ingen er skrevet. */
function vanligMengde(navn: string, k: TolkKontekst): string {
  let ut = mengder.get(navn); if (ut !== undefined) return ut;
  const m = medMengde(navn, k), r = m.reagens, tall = (x: number) => String(x).replace('.', ',');
  ut = !r ? '' : `${r.drops != null ? `${r.drops} dråper` : r.mL != null ? `${tall(r.mL)} mL` : r.g == null ? '' : /ett stykke/.test(m.advarsel ?? '') ? '1 stk' : /3 biter/.test(m.advarsel ?? '') ? '3' : `${tall(r.g)} g`}${r.M != null ? ` ${tall(r.M)} M` : ''} `.trimStart();
  mengder.set(navn, ut); return ut;
}

interface Kand extends Forslag { p: number; /** Mengden settes inn først når forslaget er blant de beste. */ mengde?: { foran: string; navn: string } }
const formelLik = (q: string) => /^[A-Z][A-Za-z0-9()·.\[\]]*$/.test(q) && (/[A-Z].*[A-Z0-9]/.test(q) || q.length <= 2);

/** Stoffene som passer til det som er skrevet, det vanligste først. */
function stoffer(q: string, enhet: string, k: TolkKontekst): { navn: string; stoff: Substance; p: number }[] {
  const n = normaliser(q), liste = enhet === 'M' ? LOSNING : enhet === 'mL' ? VAESKE : enhet === 'g' ? FAST : enhet === 'dråper' ? INDIKATOR : enhet === 'stk' ? STYKKE : VANLIG;
  const ut = new Map<string, { navn: string; stoff: Substance; p: number }>();
  const passer = (s: Substance) => (enhet === 'M' ? !!s.losning : enhet === 'dråper' ? s.klasse.includes('indikator') || s.fase === 'l' : enhet === 'g' ? s.fase === 's' || s.fase === 'l' : enhet === 'stk' ? s.fase === 's' && s.former.some((f) => !/pulver|krystaller|spon/.test(f)) : enhet === 'mL' ? s.fase !== 's' || !!s.losning : true);
  const legg = (navn: string, stoff: Substance | undefined, p: number) => { if (!stoff) return; const g = ut.get(stoff.id); if (!g || g.p < p) ut.set(stoff.id, { navn, stoff, p }); };
  liste.forEach((navn, i) => { const a = normaliser(navn); if (!n || a.startsWith(n)) legg(navn, slaOpp(navn, k), 2000 - i * 10 + (a === n ? 400 : 0)); });
  // Navn som bare ligner, vises bare når oppslaget også mener at det kan være en skrivefeil
  const o = slaaOpp(q), ment = new Set([o.stoff, ...o.forslag.map((x) => x.stoff)].map((x) => x?.id)), inneholder = (x?: string) => n.length > 2 && !!x && normaliser(x).includes(n), sikker = n.length > 2 ? k.kjemi.tolk(q).stoff : undefined, nesten = (x: string) => !sikker && n.length > 5 && [0, 1].some((d) => avstand(n, normaliser(x).slice(0, n.length + d), 1) < 2);
  const funn = n && !(n.length < 2 && ut.size > 3) ? k.kjemi.sok(q, { maks: 12 }) : [];
  // «NaCl2», «kobolt(III)klorid»: lista skal foreslå det samme som beskjeden, ikke andre stoffer med liknende navn
  const isteden = o.isteden?.length ? o.isteden : o.slag === 'spor' && formelLik(q) ? o.forslag : [];
  if (isteden.length && !ut.size && !funn.some((t) => normaliser((t as { via?: string }).via ?? t.stoff.formula ?? t.stoff.navn).startsWith(n))) return isteden.slice(0, 5).map((x, i) => ({ navn: x.stoff.navn, stoff: x.stoff, p: 1500 - i }));
  for (const t of funn) {
    const s = t.stoff, poeng = (t as { poeng?: number }).poeng ?? 700; if (!passer(s) || poeng < 545) continue;
    const navnene = [s.navn, ...s.trivial], likt = navnene.find((x) => normaliser(x) === n), beg = likt ?? [...navnene].sort((a, b) => a.length - b.length).find((x) => normaliser(x).startsWith(n)), ok = likt || beg || formelLik(q) || ment.has(s.id) || inneholder(t.via) || navnene.some((x) => inneholder(x) || nesten(x)) || s.synonymer.some((x) => normaliser(x).startsWith(n)); if (!ok) continue;
    const visNavn = formelLik(q) ? (s.trivial.includes('saltsyre') ? 'saltsyre' : s.navn) : beg ?? t.via ?? s.navn;
    legg(visNavn, s, likt || normaliser(t.via ?? '') === n ? 1900 : beg ? 1200 + poeng / 10 : normaliser(t.via ?? '').startsWith(n) ? 1100 + poeng / 10 : poeng * 0.9);
  }
  if (sikker && !ut.size && passer(sikker)) legg(q, sikker, 1000);
  const l = [...ut.values()].sort((a, b) => b.p - a.p), topp = l[0]?.p ?? 0;
  return (topp > 1100 ? l.filter((x) => x.p > 1000) : l).slice(0, 12);
}
const enhetI = (t: string): string => (/(?:\d\s*(?:mmol\/l|mol\/l|m)(?=\s|$)|molar|løsning)/i.test(t.replace(/\d\s*ml\b/gi, '')) && /\d\s*(?:M|mol\/l|mmol\/l|molar)(?=\s|$)|løsning/i.test(t) ? 'M' : /\d\s*(?:ml|l|dl|cl|milliliter|liter|desiliter)\b/i.test(t) ? 'mL' : /dråpe|dråper|\bdr\b/i.test(t) ? 'dråper' : /\d\s*(?:cm|stk)|(?:bit|biter|strimler?|plater?)\b/i.test(t) ? 'stk' : /\d\s*(?:g|mg|kg|gram)\b|\b(?:ts|ss|teskje|spiseskje|klype)/i.test(t) ? 'g' : '');

// ---------------------------------------------------------------- hele setninger

interface Mal { t: string; vekt: number; nar?: (k: TolkKontekst) => boolean; ord?: string }
const type = (re: RegExp) => (k: TolkKontekst) => k.objekter.some((o) => re.test(o.type));
function maler(k: TolkKontekst): Mal[] {
  const glass = k.objekter.filter((o) => o.mix && !/flaske|trakt/.test(o.type)), fullt = (o: LabObject) => !k.innhold || (k.innhold(o)?.mL ?? 0) > 0.01 || (k.innhold(o)?.g ?? 0) > 1e-3;
  const a = [k.valgt, k.sist, ...glass].find((o): o is LabObject => !!o && glass.includes(o) && fullt(o)) ?? glass[0], b = glass.find((o) => o !== a), n = a ? iSetning(a, k) : '', m = b ? iSetning(b, k) : '', full = !!a && fullt(a);
  const L: Mal[] = [];
  if (full) L.push({ t: `varm opp ${n}`, vekt: 95 }, { t: `mål pH i ${n}`, vekt: 94 }, { t: `mål temperaturen i ${n}`, vekt: 90 }, { t: `rør i ${n}`, vekt: 88 }, { t: `kok ${n}`, vekt: 80 }, { t: `kjøl ned ${n}`, vekt: 85 }, { t: `vei ${n}`, vekt: 80 }, { t: `tøm ${n}`, vekt: 84 }, { t: `fjern ${n}`, vekt: 55 }, { t: `filtrer ${n}`, vekt: 72 }, { t: `fortynn ${n} med 50 mL vann`, vekt: 60 }, { t: `test gassen i ${n}`, vekt: 74 }, { t: `dypp lakmuspapir i ${n}`, vekt: 73 }, { t: `mål ledningsevnen i ${n}`, vekt: 70 }, { t: `rist ${n}`, vekt: 70 }, { t: `hva er i ${n}`, vekt: 82 }, { t: `sett ${n} på varmeplata`, vekt: 76 }, { t: `sett ${n} på vekta`, vekt: 70 }, { t: `flammetest ${n}`, vekt: 60 });
  if (full && b) L.push({ t: `hell ${n} i ${m}`, vekt: 92 }, { t: `hell 20 mL fra ${n} i ${m}`, vekt: 86 }, { t: `pipetter 10 mL fra ${n} i ${m}`, vekt: 80 });
  if (!full) L.push({ t: 'kok 100 mL vann', vekt: 60 });
  L.push({ t: 'bland eddik og natron', vekt: 80 }, { t: 'bland saltsyre og natriumhydroksid', vekt: 70 }, { t: 'løs 5 g salt i 100 mL vann', vekt: 82 }, { t: 'legg magnesium i saltsyre', vekt: 60 }, { t: 'tenn brenneren', vekt: 85 }, { t: 'tenn magnesiumbånd', vekt: 70 }, { t: 'flammetest litiumklorid', vekt: 58 }, { t: 'koble batteriet til lyspæra', vekt: 80 }, { t: 'koble batteriet til elektrodene', vekt: 70 }, { t: 'sett spenningen til 6 V', vekt: 60 },
    { t: 'slukk brenneren', vekt: 86, nar: (x) => x.objekter.some((o) => o.state.tent) }, { t: 'skru av varmen', vekt: 87, nar: (x) => x.objekter.some((o) => o.type === 'varmeplate' && Number(o.state.varme) > 0) }, { t: 'koble fra alt', vekt: 60, nar: (x) => !!x.ledninger?.length }, { t: 'fyll byretta med 0,1 M natriumhydroksid', vekt: 84, nar: type(/^byrette$/) }, { t: 'titrer til omslag', vekt: 86, nar: type(/^byrette$/) }, { t: 'titrer til pH 7', vekt: 80, nar: type(/^byrette$/) }, { t: 'åpne krana', vekt: 80, nar: type(/^byrette$|trakt/) }, { t: 'lukk krana', vekt: 80, nar: type(/^byrette$|trakt/) },
    { t: 'slå på strømmen', vekt: 82, nar: type(/^stromforsyning$|^bryter$/) }, { t: 'slå av strømmen', vekt: 80, nar: type(/^stromforsyning$|^bryter$/) }, { t: 'mål spenningen', vekt: 78 }, { t: 'mål strømmen', vekt: 60 }, { t: 'mål massen', vekt: 55 }, { t: 'mål tida', vekt: 50 }, { t: 'nullstill vekta', vekt: 60, nar: type(/^vekt$/) },
    { t: 'rydd benken', vekt: 80 }, { t: 'angre', vekt: 84 }, { t: 'pause', vekt: 60 }, { t: 'fortsett', vekt: 50 }, { t: 'fortere', vekt: 50 }, { t: 'saktere', vekt: 40 }, { t: 'mørkt', vekt: 30 }, { t: 'hjelp', vekt: 70 }, { t: 'periodesystemet', vekt: 74, ord: 'periodesystem' }, { t: 'løselighetstabellen', vekt: 60 }, { t: 'spenningsrekka', vekt: 55 }, { t: 'journalen', vekt: 60 }, { t: 'vis graf', vekt: 60 }, { t: 'graf', vekt: 40 }, { t: 'håndboka', vekt: 60 });
  return L.filter((x) => !x.nar || x.nar(k));
}

/** Navnene på det som står på benken, slik de skrives i en setning. */
function paaBenken(q: string, k: TolkKontekst, ok: (o: LabObject) => boolean): Kand[] {
  const n = norm(q.normalize('NFKC'));
  return k.objekter.filter(ok).map((o): Kand => {
    const navn = iSetning(o, k), hit = !n ? 1 : norm(navn.normalize('NFKC')).startsWith(n) ? 3 : alias(o, k).some((a) => a.startsWith(n)) ? 2 : n.length > 2 && alias(o, k).some((a) => a.includes(n)) ? 1 : 0;
    return { slag: 'objekt', tekst: navn, vis: navn, objekt: o, p: hit ? hit * 100 + (o === k.valgt ? 40 : o === k.sist ? 30 : 0) + (o.mix ? 5 : 0) + (k.innhold && (k.innhold(o)?.mL ?? 0) > 0.01 ? 4 : 0) : 0 };
  }).filter((x) => x.p > 0).sort((a, b) => b.p - a.p);
}
/** Det handlingen kan brukes på. */
function passer(verb: string, k: TolkKontekst, foran: string): (o: LabObject) => boolean {
  const def = (o: LabObject) => k.def(o), etterPrep = /\s(?:i|oppi|på|under|over|til)\s+$/i.test(foran);
  switch (verb) {
    case 'plasser': return (o) => (!etterPrep ? true : /\s(?:på|under|over)\s+$/i.test(foran) ? !!def(o)?.slots.length && !/^(?:begerglass|erlenmeyerkolbe|reagensror|rundkolbe)$/.test(o.type) : !!def(o)?.slots.length);
    case 'tenn': return (o) => 'tent' in o.state;
    case 'slukk': return (o) => !!o.state.tent;
    case 'koble': case 'koble-fra': return (o) => !!def(o)?.kontakter?.length || /propp|gassproyte/.test(o.type);
    case 'på': case 'av': case 'still': return (o) => !!def(o)?.kontroller?.length || 'tent' in o.state;
    case 'fjern': case 'velg': case 'vei': case 'løsne': return (o) => verb !== 'løsne' || !!o.parent;
    case 'null': return (o) => /vekt|stoppeklokke|spektro|gassproyte/.test(o.type);
    case 'les-av': return (o) => !!def(o)?.tags.includes('måler');
    default: return (o) => !!o.mix;
  }
}

/** Tolkingen av det som står i feltet nå. Er navnet nesten skrevet ferdig og bare kan bli ett stoff, fullføres det: «15 mL saltsy». */
export function tolkMedForslag(tekst: string, k: TolkKontekst, forslag: readonly Forslag[]): Kommando {
  const c = tolkKommando(tekst, k), f = forslag[0];
  if (c.slag !== 'ukjent' && !(c.slag === 'tilsett' && !c.flere && (!c.tolkning.reagens || /^Leste «/.test(c.tolkning.advarsel ?? '')))) return c;
  if (f?.slag !== 'stoff' || !f.stoff || !f.tekst.toLowerCase().startsWith(tekst.trim().toLowerCase())) return c;
  // «Hydrogenkarbonat» er helt skrevet og kan være flere salter, ikke en halv «hydrogenkarbonatindikator»
  if (c.slag === 'ukjent' && c.mente?.length && !c.mente.some((m) => slaOpp(m, k) === f.stoff)) return c;
  const l = fullfor(stoffordet(tekst)); return l.length === 1 && slaOpp(l[0].navn, k) === slaOpp(f.stoff.navn, k) ? tolkKommando(f.tekst, k) : c;
}

/** Setningen med hvert av stoffene som kan ha vært ment, satt inn der det ukjente ordet står. */
export function menteForslag(tekst: string, mente: readonly string[], k: TolkKontekst): Forslag[] {
  const c = tolkKommando(tekst, k), bytt = c.slag === 'ukjent' ? c.bytt : undefined; if (bytt === '') return mente.map((m) => ({ slag: 'handling', tekst: m, vis: m, kjor: true }));
  const ord = bytt ?? (c.slag === 'ukjent' ? /«(.+?)»/.exec(c.feil)?.[1] : '') ?? '', i = ord ? tekst.toLowerCase().lastIndexOf(ord.toLowerCase()) : -1; if (i < 0) return [];
  return mente.map((m) => ({ slag: 'stoff', stoff: slaOpp(m, k) ?? k.kjemi.tolk(m).stoff, tekst: tekst.slice(0, i) + m + tekst.slice(i + ord.length), vis: m }));
}

export function lagForslag(tekst: string, k: TolkKontekst, historie: readonly string[] = []): Forslag[] {
  const t = tekst.replace(/^\s+/, ''), ren = t.trim(), ut: Kand[] = [];
  if (!ren) return [];
  if (/^(?:ta fram|hent|finn fram|ta frem)$/i.test(ren)) return ['begerglass', 'erlenmeyerkolbe', 'reagensror', 'bunsenbrenner', 'termometer', 'vekt'].flatMap((id): Forslag[] => { const u = CATALOG.find((d) => d.id === id); return u ? [{ slag: 'utstyr', def: u, tekst: `${ren} ${liten(u.navn)}`, vis: liten(u.navn), kjor: true }] : []; });
  const legg = (f: Kand) => { const i = ut.findIndex((x) => x.tekst.toLowerCase() === f.tekst.toLowerCase()); if (i < 0) ut.push(f); else if (ut[i].p < f.p) ut[i] = f; };
  const d = halvferdig(t, k), foran = t.slice(0, d.fra), q = d.tekst.trim(), lav = ren.toLowerCase();
  // Hele setninger som begynner slik
  for (const m of maler(k)) if (m.t.toLowerCase().startsWith(lav) && m.t.toLowerCase() !== lav) legg({ slag: 'handling', tekst: m.t, vis: m.t, kjor: true, p: 1300 + m.vekt * 5 + (lav.length > 2 ? 200 : 0) });
  historie.slice(0, 30).forEach((x, i) => { if (x.toLowerCase().startsWith(lav) && x.toLowerCase() !== lav && lav.length > 1) legg({ slag: 'nylig', tekst: x, vis: x, p: 1450 - i * 10 }); });

  if (d.venter === 'objekt') {
    const prep = /\s(i|oppi|ned i|over i|på|oppå|til|under|over|ved|med)\s+$/i.exec(foran)?.[1].toLowerCase(), kilde = prep ? finnObjekt(foran.slice(foran.search(/\s/), foran.length - prep.length - 1), k) : null;
    const fullt = (o: LabObject) => !k.innhold || (k.innhold(o)?.mL ?? 0) > 0.01 || (k.innhold(o)?.g ?? 0) > 1e-3, trenger = !prep && /^(?:varm|kjøl|mål|hell|pipetter|rør|tøm|filtrer|fortynn|dekanter|test|rist)$/.test(d.verb), ok = passer(d.verb, k, foran);
    const alle = paaBenken(q, k, (o) => o !== kilde && ok(o)), l = trenger && alle.some((x) => fullt(x.objekt!)) ? alle.filter((x) => fullt(x.objekt!)) : alle;
    // Uten noe bak verbet er en hel setning bedre hjelp enn navnet på et glass
    l.forEach((o, i) => legg({ ...o, tekst: foran + o.vis, p: (d.verb === 'mål' && !prep ? 1400 : q || prep ? 1990 : 1880) - i }));
    if (d.verb === 'løs' && prep && (!q || 'vann'.startsWith(q.toLowerCase()) || /^\d/.test(q))) legg({ slag: 'stoff', stoff: k.kjemi.stoff('H2O'), tekst: `${foran}100 mL vann`, vis: '100 mL vann', p: 1995 });
    if (prep && /^(?:tilsett|bland|løs|hell|plasser|pipetter|fyll|)$/.test(d.verb)) {
      const flate = d.verb === 'plasser' && prep !== 'i', liste = q ? utstyrsliste(q) : (flate ? (prep === 'under' ? ['byrette', 'trefot'] : ['varmeplate', 'trefot', 'vekt']) : ['begerglass', 'erlenmeyerkolbe', 'reagensror']).flatMap((id) => CATALOG.find((x) => x.id === id) ?? []);
      for (const [i, u] of liste.entries()) { if (!u.profil && d.verb !== 'plasser') continue; const n = flate ? u.bestemt ?? liten(u.navn) : `${/et$/.test(u.bestemt ?? '') ? 'et' : 'en'} ${liten(u.navn)}`; legg({ slag: 'utstyr', def: u, tekst: foran + n, vis: n, p: (flate ? 1900 : 900) - i * 5 }); }
    }
    if (q && (/^(?:tenn|fyll|test)$/.test(d.verb) || (d.verb === 'hell' && !prep && !l.length))) for (const s of stoffer(q, enhetI(t), k).slice(0, 4)) legg({ slag: 'stoff', stoff: s.stoff, tekst: foran + s.navn, vis: s.navn, p: s.p * 0.7 });
    return avslutt(ut, lav, k);
  }
  if (d.venter === 'stoff') {
    const enhet = enhetI(foran); for (const s of stoffer(q, enhet, k)) legg({ slag: 'stoff', stoff: s.stoff, tekst: foran + s.navn, vis: s.navn, p: q || /\d/.test(foran) ? s.p : s.p - 600 });
  } else if (/^\d+(?:[.,]\d+)?$/.test(q)) {
    // Bare et tall: hva slags mengde?
    const x = +q.replace(',', '.'), l = x <= 5 ? ['g natron', 'g salt', 'cm magnesiumbånd', x === 1 ? 'dråpe fenolftalein' : 'dråper fenolftalein', 'mL 0,1 M saltsyre'] : x <= 25 ? ['mL 0,1 M saltsyre', 'mL vann', 'g salt', 'dråper bromtymolblått', 'mL eddik'] : ['mL vann', 'mL 0,1 M saltsyre', 'mL eddik', ...(CATALOG[0] && [25, 50, 100, 150, 250, 400, 600, 1000].includes(x) ? ['mL begerglass'] : []), 'g salt'];
    l.forEach((b, i) => legg({ slag: 'handling', tekst: `${foran}${q} ${b}`, vis: `${q} ${b}`, p: 2000 - i }));
  } else if (q) {
    for (const s of stoffer(q, '', k).slice(0, 7)) legg({ slag: 'stoff', stoff: s.stoff, tekst: foran + s.navn, vis: s.navn, p: s.p * 0.9, mengde: { foran, navn: s.navn } });
    for (const [i, u] of utstyrsliste(q).entries()) legg({ slag: 'utstyr', def: u, tekst: foran + liten(u.navn), vis: liten(u.navn), kjor: true, p: utstyrspoeng(u, q) - i });
    for (const [i, o] of paaBenken(q, k, () => true).entries()) if (o.p >= 200 && q.length > 2) legg({ ...o, tekst: foran + o.vis, p: (o.p >= 300 ? 1300 : 1000) - i });
    const n = normaliser(q); if (n.length > 2 && !foran) for (const f of k.forsok ?? []) { const a = normaliser(f.tittel); if (a.startsWith(n) || f.id.replace(/-/g, '').startsWith(n) || f.tittel.toLowerCase().split(/[\s:,–-]+/).some((o) => normaliser(o).startsWith(n))) legg({ slag: 'forsok', tekst: `forsøk ${f.tittel}`, vis: f.tittel, kjor: true, p: a.startsWith(n) ? 1250 : 1050 }); }
  }
  // Ferdig setning uten sted: hvor skal det?
  const c = d.fra > 0 && q ? tolkKommando(ren, k) : null, hel = (s: Substance) => s.id === q || s.formula === q || [s.navn, ...s.trivial].some((x) => normaliser(x) === normaliser(q)) || LOSNING.includes(q.toLowerCase());
  if (c?.slag === 'tilsett' && c.tolkning.reagens && !c.mal && !c.nyttMal && /\d/.test(foran) && q.length > 1 && hel(c.tolkning.stoff!)) { const g = paaBenken('', k, (o) => !!o.mix && !/flaske|trakt/.test(o.type)); g.slice(0, 2).forEach((o, i) => legg({ slag: 'objekt', objekt: o.objekt, tekst: `${ren} i ${o.vis}`, vis: `${ren} i ${o.vis}`, kjor: true, p: 2600 - i })); }
  return avslutt(ut, lav, k);
}
const heter = (u: EquipmentDef, n: string) => norm(u.navn).startsWith(n) || norm(u.id).startsWith(n);
const utstyrspoeng = (u: EquipmentDef, q: string) => { const i = UTSTYR.indexOf(u.id), n = norm(q); return !norm([u.navn, u.id, ...u.synonymer].join('|')).includes(n) ? 480 : heter(u, n) ? 1890 - (i < 0 ? 25 : i) * 16 + (norm(u.navn) === n ? 400 : 0) : n.length > 2 ? 1060 - (i < 0 ? 35 : i) : 700; };
function utstyrsliste(q: string): EquipmentDef[] {
  const n = norm(q); if (!n) return ['begerglass', 'erlenmeyerkolbe', 'reagensror'].flatMap((id) => CATALOG.find((d) => d.id === id) ?? []);
  const l = sokUtstyr(q).filter((u) => [u.navn, u.id, ...u.synonymer].some((x) => norm(x).startsWith(n)));
  // «begr» og «bnusen»: nesten riktig begynnelse
  if (!l.length && n.length >= 4) return CATALOG.filter((u) => avstand(n, norm(u.navn).slice(0, n.length), 1) <= 1 || avstand(n, norm(u.navn).slice(0, n.length + 1), 1) <= 1).slice(0, 3);
  return l.sort((a, b) => utstyrspoeng(b, q) - utstyrspoeng(a, q)).slice(0, 4);
}
function avslutt(l: Kand[], lav: string, k: TolkKontekst): Forslag[] {
  return l.filter((x) => x.mengde || x.tekst.toLowerCase() !== lav).sort((a, b) => b.p - a.p).filter((x, _i, alle) => alle[0].p < 1500 || x.p > 880).slice(0, 6)
    .map(({ p: _p, mengde, ...f }) => (mengde ? { ...f, tekst: mengde.foran + vanligMengde(mengde.navn, k) + mengde.navn } : f));
}
/** Gjør klar oppslagene mens brukeren ennå ikke har begynt å skrive. */
export function varmOpp(k: TolkKontekst): void { for (const l of [VANLIG, LOSNING, VAESKE, FAST, INDIKATOR, STYKKE]) for (const n of l) slaOpp(n, k); }

/** Før noe er skrevet: det man gjorde sist, og ting som passer til det som står på benken. */
export function startforslag(k: TolkKontekst, historie: readonly string[] = [], videre: readonly string[] = []): Forslag[] {
  const glass = k.objekter.filter((o) => o.mix && !/flaske|trakt/.test(o.type)), a = [k.valgt, k.sist].find((o): o is LabObject => !!o && glass.includes(o)) ?? glass[0], sted = a ? ` i ${iSetning(a, k)}` : '';
  const l: Forslag[] = historie.slice(0, 2).map((t) => ({ slag: 'nylig', tekst: t, vis: t }));
  const full = a && (k.innhold?.(a)?.mL ?? 0) > 0.01;
  for (const t of [...videre, ...(videre.length ? [] : [`50 mL 0,1 M saltsyre${sted}`]), ...(full ? [`mål pH${sted}`, `varm opp ${iSetning(a, k)}`] : []), '2 g natron', 'bland eddik og natron', '3 dråper fenolftalein', '250 mL beger', 'tenn brenneren', 'koble batteriet til lyspæra']) if (!l.some((x) => x.tekst === t)) l.push({ slag: 'handling', tekst: t, vis: t, ...(videre.includes(t) ? { kjor: true } : {}) });
  return l.slice(0, 6);
}
