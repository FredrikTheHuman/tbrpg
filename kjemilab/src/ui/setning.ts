/**
 * Leser en hel setning i lag: først ordene, så alle omtaler i den, uansett hvor de står: stoff med mengde, styrke og temperatur, ting på
 * benken og i skapet, handlinger og preposisjoner. Rammen «ha A i B» fylles i setningsramme.ts. Uten DOM, så det kan testes i Node.
 */
import { navnFinnes, slaaOpp, slaaOppRask, type Oppslag } from '../chem/oppslag.ts';
import { skrivOmMengder } from '../chem/mengdeord.ts';
import { aqSpecies } from '../chem/registry.ts';
import { normaliser } from '../chem/search.ts';
import { CATALOG } from '../lab/catalog.ts';
import type { LabObject } from '../lab/types.ts';
import { finnAlle, finnUtstyrITekst, type TolkKontekst, type Utstyrstreff } from './finn.ts';
import { rydd, sammeStoff } from './setningsrydd.ts';
import * as o from './setningsord.ts';

export { sammeStoff };

export interface Omtale {
  /** «løst» er et sted eller et formål utenfor laben: «på salaten», «fra pappas bod». */
  slag: 'stoff' | 'ting' | 'beholder' | 'handling' | 'prep' | 'konj' | 'eller' | 'tegn' | 'pron' | 'mengde' | 'maal' | 'fyll' | 'tillegg' | 'løst' | 'nekt' | 'kjent' | 'ukjent';
  /** Ordene fra og med `fra` til `til`. */
  fra: number; til: number;
  /** Slik det står i setningen. */
  tekst: string;
  h?: o.Handling; prep?: o.Prep;
  /** Teksten mengdetolken i chem/parse.ts skal lese: «2,5 dl kokende vann». */
  les?: string;
  navn?: string; mengde?: string;
  /** «Litt», «masse»: en mengde uten tall. */
  ubestemt?: boolean;
  varme?: string; styrke?: string;
  /** «Vannet», «den saltsyra»: noe som trolig alt står framme. */
  bestemt?: boolean;
  /** «20 mL av …»: tas ut av noe. */
  av?: boolean;
  /** Det som sies om et løst tillegg, når det er noe mer å si enn at det ikke betyr noe. */
  /** Det glasset skylles med. */ rens?: boolean; beskjed?: string;
  /** Et mål laben ikke kjenner: «ruter» i «2 ruter sjokolade». */
  maalord?: string;
  /** Et ord for mange stoffer: «syre», «noe basisk». */
  klasse?: boolean;
  /** Egenskaper laben ikke har stoffet i: «rød» i «rød sprit». */
  utelatt?: string[];
  oppslag?: Oppslag;
  objekter?: LabObject[]; utstyr?: Utstyrstreff | null;
  /** «… og salt i et annet»: ikke det samme glasset som før i setningen. */
  annen?: boolean;
}
export interface Setning { ord: string[]; del: Omtale[]; /** Det brukeren rettet selv: «brus» i stedet for «bobleris». */ byttet?: string; /** Omtalene mønstrene i kommandotolk.ts har lest. */ overlatt?: Set<Omtale> }

// ---------------------------------------------------------------- ordene

const TEGN = /^(?:[,;:()]|\.+|…|→)$/;
/** Enheten kan stå klistret til tallet, og «+» til ordene. «2-propanol», «Cu2+» og «5H2O» er hele ord. */
export function ordene(tekst: string): string[] {
  const t = tekst.normalize('NFKC').replace(/⁄/g, '/').replace(/½/g, ' 1/2').replace(/¼/g, ' 1/4').replace(/¾/g, ' 3/4').replace(/[«»"“”?!]/g, ' ').replace(/(?<=[a-zæøå]{2})\+(?=\S)|(?<=\s)\+(?=\d)/gi, ' + ');
  const ut: string[] = [];
  for (const m of t.matchAll(/\((?:[ivx]{1,4}|\d|aq|s|l|g)\)(?!\d)|\([^\s()]{1,14}\)(?=[\d-])[^\s,;:()…→]*(?:\([^\s)]*\)[^\s,;:()…→]*)*|[^\s,;:()…→]+(?:[,:](?:\d|N[-'´′])[^\s,;:()…→]*)*(?:\([^\s)]*\)[^\s,;:()…→]*)*|[,;:()…→]/giu)) {
    let x = m[0], punkt = ''; const p = /\.+$/.exec(x); if (p && !/^(?:ca|ts|ss|stk|kons|nr|pk|dr|mr|cirk)\.$/i.test(x)) { x = x.slice(0, p.index); punkt = p[0]; } else if (p) x = x.slice(0, -1);
    const e = /^(\d+(?:[.,]\d+)?|\d+\/\d+)(ml|cl|dl|l|liter|g|gr|gram|mg|kg|mol|mmol|mol\/l|mmol\/l|M|mM|mm|cm|%|°c|°|ts|ss|stk|grader)$/i.exec(x);
    if (e) ut.push(e[1], e[2]); else if (x) ut.push(x);
    if (punkt) ut.push(punkt.length > 1 ? '…' : '.');
  }
  return ut;
}
const BLYET = /(?<![\p{L}])bly(?:et|a|stiften|stift)?(?![\p{L}])/iu;
/** «… bobleris... nei brus», «batterivæske, batterisyre altså»: det siste gjelder. */
function rettSegSelv(t: string): { t: string; byttet?: string } {
  const m = /([\p{L}\d-]+)\s*(?:\.{2,}|…|,|–|-)?\s*(?:å |ups,? |oi,? )?(?:nei|neida|jeg mener|mener|eller rettere sagt|unnskyld),?\s+(?:jeg mener\s+)?(?:(?:en|et|ei|litt|noe)\s+)?([\p{L}\d][\p{L}\d()-]*)/iu.exec(t) ?? /([\p{L}\d-]+)\s*(?:\.{2,}|…|,)\s*([\p{L}\d][\p{L}\d()-]*)\s+(?:altså|mener jeg|var det)(?![\p{L}])/iu.exec(t);
  if (/blyant/i.test(t) && BLYET.test(t)) return { t: t.replace(BLYET, 'grafitt'), byttet: 'Stiften i en blyant er grafitt, ikke metallet bly.' };
  return m && slaaOppRask(m[2]).slag !== 'ukjent' ? { t: t.slice(0, m.index) + m[2] + t.slice(m.index + m[0].length), byttet: `«${m[1]}» er byttet med «${m[2]}».` } : { t };
}

/** «Dobbelt så mye vann som sprit»: ett mål er 50 mL. */
const ganger = (t: string): string => t.replace(/(dobbelt|to ganger|tre ganger|tredobbelt)\s+så\s+my(?:e|kje)\s+(\S+)\s+som\s+(\S+)/iu, (_, n: string, a: string, b: string) => `bland ${/tre/i.test(n) ? 150 : 100} mL ${a} og 50 mL ${b}`);

// ---------------------------------------------------------------- omtalene

/** Navn på utstyr som er flere ord: «helpipette med pipettefyller», «test tube». */
const FLERORD = new Set(CATALOG.flatMap((d) => [d.navn, ...d.synonymer]).filter((n) => / /.test(n)).map((n) => n.toLowerCase()));
/** «Destillert vann» står på sprøyteflaska, men i en setning er det vannet som menes. */
const flerord = (l: string[], i: number): number => { for (let n = 5; n > 1; n--) { const t = l.slice(i, i + n).join(' '); if (FLERORD.has(t) && !navnFinnes(t)) return n; } return 0; };
const FORAN_TING = /^(?:den|det|en|et|ei|ett|ein|eit|store|stor|stort|største|lille|liten|lita|lite|minste|små|første|andre|tomme|tom|tomt|ny|nytt|nye|rent|ren|det|mitt|min|to|tre|fire|fem|seks|v|volt|ml|a|ohm|w|\d+)$/;
const BESTEMT = /(?:a|en|et|ene|ane|er?ne)$/;

interface Navn { til: number; oppslag: Oppslag; /** Når det ikke står slik i setningen. */ navn?: string }
/** Is og snø er vann, og mengdetolken leser selv hvor mye det er. */
/** Oppslaget sier at ordet er noe laben har i utstyrsskapet, ikke på hylla med stoffer. */
const utstyrsord = (s: Oppslag): boolean => s.slag === 'ukjent' && / ligger blant utstyret\.$/.test(s.beskjed ?? '') && !!finnUtstyrITekst(s.beskjed!.split(' ligger ')[0]);
const IS = /^(?:is(?:bit|terning|klump)(?:er|en|ene)?|snø(?:en)?)$/;
class Leser {
  readonly ord: string[]; readonly l: string[]; private readonly navn = new Map<number, Navn | null>();
  private readonly k: TolkKontekst;
  constructor(tekst: string, k: TolkKontekst) { this.k = k; this.ord = ordene(tekst); this.l = this.ord.map((x) => x.toLowerCase()); }
  bit(fra: number, til: number): string { return this.ord.slice(fra, til).join(' '); }
  private tegn(i: number): boolean { return i >= this.ord.length || TEGN.test(this.ord[i]); }

  /** Det lengste stoffnavnet som begynner her. Bare navn oppslaget er sikre på, teller. */
  navnVed(i: number): Navn | null {
    let r = this.navn.get(i); if (r !== undefined) return r; r = this.omvendt(i);
    if (!r && IS.test(this.l[i] ?? '') && !this.navnetErLengre(i)) r = { til: i + 1, oppslag: { ...slaaOppRask('vann'), via: 'is' } };
    let n = 0; while (n < 6 && !this.tegn(i + n)) n++;
    for (; n > 0 && !r; n--) {
      if (n === 1 && (o.erFyll(this.l[i]) || o.PRONOMEN.test(this.l[i]) || o.KONJ.test(this.l[i]) || (o.TALLORD.test(this.l[i]) && !(this.l[i] === 'tre' && this.slutt(i + 1))) || o.TALL.test(this.l[i]) || o.EGENSKAP_BAK.test(this.l[i]) || o.EGENSKAP.test(this.l[i]) || o.STORRELSE.test(this.l[i]) || o.HANDLING.has(this.l[i]) && !this.etterMengde(i) || o.beholder(this.l[i]) && !(/glass$/.test(this.l[i]) && navnFinnes(this.l[i])) || this.l[i].length < 2 && !/^[A-Z]$/.test(this.ord[i]) || this.l[i].length === 2 && this.ord[i] === this.l[i] && !/^(?:te|øl|is)$/.test(this.l[i]) && !this.etterMengde(i))) break; // «se på begeret» er ikke selen
      const t = this.bit(i, i + n), siste = this.l[i + n - 1]; if (n > 1 && o.TALL.test(siste) && this.styrkeVed(i + n - 1)) continue; // «eddikessens 35 prosent»
      if (n > 1 && !navnFinnes(t) && !(n < 4 && (o.EGENSKAP.test(this.l[i]) || /^\(|hydrat$|^vannfri/.test(siste) || /^(?:vannfri|aqua|aq|dest|tørr)/.test(this.l[i])))) continue;
      if (n > 1 && (o.KONJ.test(siste) || o.erFyll(siste) && !navnFinnes(t))) continue;
      const s = slaaOppRask(t); if (n > 1 && o.EGENSKAP.test(this.l[i]) && !navnFinnes(t) && this.slaaSelv(i + 1, i + n)) continue; // «kaldt vann»: egenskapen hører til mengden
      if (utstyrsord(s)) break; // «et rødt lakmuspapir» er en ting
      if ((s.slag === 'sikkert' && !s.rettet) || s.flertydig || s.beskjed) r = { til: i + n, oppslag: s };
    }
    this.navn.set(i, r); return r;
  }
  /** Her slutter det setningen sier om stoffet. «Tre» er et tall når det står noe å telle bak. */
  private slutt(i: number): boolean { return this.tegn(i) || o.KONJ.test(this.l[i]) || o.HANDLING.has(this.l[i]) || o.erFyll(this.l[i]) || o.PREPFRASER.some(([re]) => re.test(this.l.slice(i, i + 3).join(' '))); }
  private navnetErLengre(i: number): boolean { return !this.tegn(i + 1) && navnFinnes(this.bit(i, i + 2)); }
  /** «Tablett til oppvaskmaskinen» er oppvaskmaskintablett, og «salt til veien» er veisalt. */
  private omvendt(i: number): Navn | null {
    if (!/^(?:til|for|mot)$/.test(this.l[i + 1] ?? '') || this.tegn(i) || this.l[i].length < 3) return null; const j = /^(?:en|et|ei|å)$/.test(this.l[i + 2] ?? '') ? i + 3 : i + 2; if (this.tegn(j) || this.l[j].length < 3 || this.l[i + 2] === 'å' && !this.slutt(j + 1)) return null;
    const y = this.l[j], x = this.l[i], stamme = [y, y.replace(/(?:en|et|a|n|ene)$/, ''), y.replace(/(?:n|r|t)$/, '')];
    for (const s of new Set(stamme)) for (const f of ['', 's', 'e']) { const navn = s + f + x; if (s.length > 1 && navnFinnes(navn)) return { til: j + 1, oppslag: slaaOppRask(navn), navn }; }
    return null;
  }
  /** Ordet står mellom et tall og et stoff, men er ikke et mål laben kjenner: «2 plugger salt». */
  private ukjentMaal(i: number): boolean { return !this.tegn(i) && !this.kjent(i) && !o.EGENSKAPSFORM.test(this.l[i]) && !this.navnVed(i) && /^[\p{L}]{3,}$/u.test(this.l[i]) && this.sikkertStoff(/^(?:med|av)$/.test(this.l[i + 1] ?? '') ? i + 2 : i + 1); }
  private sikkertStoff(i: number): boolean { let j = i; while (j < i + 3 && !this.tegn(j) && !this.navnVed(j) && o.EGENSKAP.test(this.l[j])) j++; return this.navnVed(j)?.oppslag.slag === 'sikkert'; }
  private slaaSelv(fra: number, til: number): boolean { const s = slaaOppRask(this.bit(fra, til)); return s.slag === 'sikkert' && !s.rettet || !!s.flertydig || !!s.beskjed; }

  /** «Luft» er et verb, men ikke i «litt luft». */
  private etterMengde(i: number): boolean { const x = this.l[i - 1] ?? ''; return o.UBESTEMT.test(x) || x.length > 1 && o.ENHET.test(x); }
  private maalTekst(fra: number, til: number): string { return this.ord.slice(fra, til).filter((x) => !o.SKRYT.test(x)).join(' '); }
  /** «2,5 dl», «en god klunk», «et halvt glass» foran stoffet, «5 stykker», «noen dråper», «litt». */
  private mengdeVed(i: number): { til: number; tekst: string; ubestemt?: boolean; av?: boolean; maalord?: string } | null {
    const { l } = this; let j = i, fra = i; while (o.OMTRENT.test(l[j] ?? '')) j++;
    fra = j; const tall = o.TALL.test(l[j] ?? '') || o.TALLORD.test(l[j] ?? ''); if (tall) { j++; if (/^(?:et|en)$/.test(l[j - 1]) && /^(?:par|halv|halvt)$/.test(l[j] ?? '')) j++; }
    const etterTall = j; while (o.GRAD.test(l[j] ?? '') && (o.GRAD.test(l[j + 1] ?? '') || o.ENHET.test(l[j + 1] ?? '') || o.PAKNING.test(l[j + 1] ?? '') || o.RE_KARORD.test(l[j + 1] ?? ''))) j++;
    const enhet = l[j] ?? '', bak = (p: number): { til: number; av?: boolean } => { if (l[p] === 'med' && l[p + 1] === 'topp') p += 2; const av = /^(?:av|a|tå)$/.test(l[p] ?? '') ? 1 : /^med$/.test(l[p] ?? '') && (o.RE_KARORD.test(enhet) || o.PAKNING.test(enhet) || o.RE_MAALORD.test(enhet)) ? 1 : 0; return { til: p + av, ...(av && l[p] !== 'med' ? { av: true } : {}) }; };
    if (/^(?:en|et|ei)$/.test(l[i]) && /^(?:hel|god|masse|smule|del)$/.test(l[i + 1] ?? '') && (!/^(?:hel|god)$/.test(l[i + 1]) || /^(?:del|masse|haug|mengde)$/.test(l[i + 2] ?? ''))) { const b = bak(/^(?:hel|god)$/.test(l[i + 1]) ? i + 3 : i + 2); return { ...b, tekst: 'litt', ubestemt: true }; }
    if (o.ENHET.test(enhet) && (tall || j > fra || !/^(?:l|g|gr|m|a|dr|hel|skje|kork|spatel)$/.test(enhet))) { const b = bak(j + 1); return { ...b, tekst: this.maalTekst(fra, l[j + 1] === 'med' && l[j + 2] === 'topp' ? j + 3 : j + 1) }; }
    if (o.RE_KARORD.test(enhet) || o.PAKNING.test(enhet)) { const b = bak(j + 1); if (this.stoffKommer(b.til)) return { ...b, tekst: this.maalTekst(fra, j + 1) }; }
    if (tall && !/^(?:en|ei|ett|et|ein|eit)$/.test(l[fra]) && this.ukjentMaal(j)) return { ...bak(j + 1), tekst: this.bit(fra, j + 1), maalord: this.ord[j] };
    if (tall && etterTall > fra && !/^(?:en|ei|ett|et|ein|eit)$/.test(l[etterTall - 1]) && this.stoffKommer(etterTall)) return { til: etterTall, tekst: this.bit(fra, etterTall), ...(/^(?:noen|nokre)$/.test(l[fra]) ? { ubestemt: true } : {}) };
    if (o.UBESTEMT.test(l[i]) && !this.tegn(i + 1)) { const b = bak(i + 1); return { ...b, tekst: this.l[i] === 'overskudd' ? 'overskudd' : 'litt', ubestemt: true }; }
    return null;
  }
  /** Står det et stoff her, eventuelt med artikkel, styrke eller egenskap foran? */
  private stoffKommer(i: number): boolean {
    for (let j = i; j < i + 5 && !this.tegn(j); j++) { if (this.navnVed(j)) return true; const t = this.styrkeVed(j) ?? this.gradVed(j); if (t) { j = t.til - 1; continue; } if (!o.EGENSKAP.test(this.l[j]) && !(o.EGENSKAPSFORM.test(this.l[j]) && this.sikkertStoff(j + 1)) && !/^(?:av|med|den|det|de|denne|dette)$/.test(this.l[j])) return j === i && this.gjettVed(j) !== null; }
    return false;
  }
  private styrkeVed(i: number): { til: number; tekst: string } | null {
    if (!o.TALL.test(this.l[i] ?? '')) return null; const e = this.ord[i + 1] ?? '';
    if (/^(?:M|mM|molar|mola|molart|mol\/(?:l|dm3|liter)|mmol\/l|%|prosent|vol%|volumprosent|masseprosent|vektprosent|‰)$/.test(e) || /^(?:molar|mol\/(?:l|dm3|liter)|mmol\/l|prosent)$/i.test(e) || e === 'm' && !/^\d{3}/.test(this.l[i])) return { til: i + 2, tekst: `${this.ord[i]} ${e === 'm' ? 'M' : e}` };
    if (/^mol$/i.test(e) && /^(?:per|pr)$/i.test(this.l[i + 2] ?? '') && /^(?:l|liter)$/i.test(this.l[i + 3] ?? '')) return { til: i + 4, tekst: `${this.ord[i]} mol/L` };
    return null;
  }
  gradVed(i: number): { til: number; tekst: string } | null {
    return o.TALL.test(this.l[i] ?? '') && /^(?:grader|graders|°c|°|c|celsius)$/.test(this.l[i + 1] ?? '') && !(this.l[i + 1] === 'c' && this.navnVed(i + 1) && this.ord[i + 1] === 'c') ? { til: i + (/^(?:c|celsius)$/.test(this.l[i + 2] ?? '') ? 3 : 2), tekst: `${this.ord[i]} °C` } : null;
  }
  /** Et ord som ikke er kjent, men kan være en skrivefeil for et stoff. Dyrere enn navnVed, så det prøves bare der det ventes et stoff. */
  private gjettVed(i: number): Navn | null {
    if (this.tegn(i) || this.kjent(i)) return null;
    for (const n of [2, 1]) { if (n === 2 && (this.tegn(i + 1) || this.kjent(i + 1) && !o.EGENSKAP_BAK.test(this.l[i + 1]))) continue; const s = slaaOpp(this.bit(i, i + n)); if (utstyrsord(s)) return null; if (s.slag !== 'ukjent' || s.beskjed) return { til: i + n, oppslag: s }; }
    return null;
  }
  /** Er ordet noe annet enn et mulig stoff? */
  private kjent(i: number): boolean { const x = this.l[i]; return x.length < 3 || o.erFyll(x) || o.PRONOMEN.test(x) || o.HANDLING.has(x) || o.KONJ.test(x) || o.TALLORD.test(x) || o.TALL.test(x) || o.ENHET.test(x) || o.EGENSKAP.test(x) || o.EGENSKAP_BAK.test(x) || o.OMTRENT.test(x) || o.STORRELSE.test(x) || o.KJENT_ANNET.test(x) || o.UBESTEMT.test(x) || !!o.beholder(x) || o.PREPFRASER.some(([re]) => re.test(x)) || !!this.tingHode(i, i + 1); }

  /** Stoffet med alt som hører til det: «2,5 dl kokende vann», «litt av den grønnsåpa», «sink, 5 g». */
  omtaleVed(i: number, gjett: boolean): Omtale | null {
    let j = i, m: ReturnType<Leser['mengdeVed']> = null, styrke = '', varme = '', art = '', bestemt = false, av = false; const egen: string[] = [];
    let n: ReturnType<Leser['navnVed']> = null;
    for (;;) {
      if (this.tegn(j)) break;
      const s = this.styrkeVed(j), g = s ? null : this.gradVed(j), x = this.l[j];
      if (s && !styrke) { styrke = s.tekst; j = s.til; if (this.l[j] === 'av') j++; continue; } if (g && !varme) { varme = g.tekst; j = g.til; continue; }
      if (!m) { const q = this.mengdeVed(j); if (q) { m = q; av = !!q.av; j = q.til; continue; } }
      n = this.navnVed(j); if (n) break;
      if (/^(?:en|et|ei|ett|ein|eit)$/.test(x) && !art) { art = 'en'; j++; continue; }
      if (/^(?:den|det|de|denne|dette)$/.test(x) && !bestemt && !this.tegn(j + 1) && !o.HANDLING.has(this.l[j + 1])) { bestemt = true; j++; continue; }
      if (o.OMTRENT.test(x)) { j++; continue; }
      if (o.EGENSKAP.test(x) && !this.tegn(j + 1)) { if (/^(?:kok|glov|varm|lun|isk|kald|romt)/.test(x)) varme = this.ord[j]; else egen.push(x); j++; continue; }
      if (o.GRAD.test(x) && !this.tegn(j + 1)) { j++; continue; } // «en knapp batterisyre»
      if (o.EGENSKAPSFORM.test(x) && !this.kjent(j) && this.sikkertStoff(j + 1)) { egen.push(x); j++; continue; } // «en bit sukkerfri tyggis»
      break;
    }
    const foran = j;
    if (!n && (gjett || m || art) && !this.tegn(j)) n = this.gjettVed(j);
    if (!n) return m || styrke || /°C$/.test(varme) ? { slag: 'mengde', fra: i, til: foran, tekst: this.bit(i, foran), mengde: m?.tekst, ubestemt: m?.ubestemt, styrke, varme, av } : null;
    j = n.til; const navn = n.navn ?? this.bit(foran, j), etter: string[] = [];
    for (;;) { // «sinkpulver, 5 g», «jern pulver», «saltsyre 0,1 M», «sprit 70 %», «vann som er 50 grader varmt»
      if (this.tegn(j)) break;
      const p = /^(?:på|med|som|ved)$/.test(this.l[j]) ? j + 1 + (/^(?:er|holder|har)$/.test(this.l[j + 1] ?? '') ? 1 : 0) : 0, pg = p && !varme ? this.gradVed(p) : null; if (pg) { varme = pg.tekst; j = pg.til; if (/^(?:varmt?|kaldt?)$/.test(this.l[j] ?? '')) j++; continue; }
      const s = this.styrkeVed(j), g = this.gradVed(j), x = this.l[j];
      if (o.ETTERSTILT.test(x) && !this.navnVed(j + 1)) { etter.push(this.ord[j]); j++; continue; } // «svovelsyre konsentrert»
      if (s && !styrke && !this.navnVed(s.til)) { styrke = s.tekst; j = s.til; } else if (g && !varme) { varme = g.tekst; j = g.til; } else if (o.EGENSKAP_BAK.test(x)) { etter.push(this.ord[j]); j++; } else break;
    }
    const uten = navnFinnes(navn), del = { mengde: m?.tekst, styrke, varme }; let lest = les(del, egen, art, navn, etter), utelatt: string[] = [];
    if (egen.length && n.oppslag.slag === 'sikkert' && !this.k.kjemi.tolk(lest).stoff) { lest = les(del, [], art, navn, etter); utelatt = egen.filter((x) => !o.PYNT.test(x)); }
    return { slag: 'stoff', ...(utelatt.length ? { utelatt } : {}), fra: i, til: j, tekst: this.bit(i, j), navn, mengde: m?.tekst, ubestemt: m?.ubestemt, styrke, varme, av, ...(m?.maalord ? { maalord: m.maalord } : {}), bestemt: bestemt || !uten && !m && !art && BESTEMT.test(navn.toLowerCase()) || av && !uten && BESTEMT.test(navn.toLowerCase()), oppslag: n.oppslag, les: lest };
  }

  private tingHode(fra: number, til: number): boolean { const t = this.bit(fra, til); return !!finnUtstyrITekst(t) || finnAlle(t, this.k, true).length > 0; }
  /** «Den store kolben», «beger 2», «en porselensskål», «250 mL beger». */
  tingVed(i: number): Omtale | null {
    const { l } = this; let j = i; while (j < i + 4 && !this.tegn(j) && (FORAN_TING.test(l[j]) || o.EGENSKAP.test(l[j]) || /papir(?:et)?$/.test(l[j + 1] ?? '') && /^(?:rød|blå|gul)/.test(l[j])) && !this.tegn(j + 1) && !flerord(l, j)) j++;
    const hel = flerord(l, j); if (hel) { const tekst = this.bit(i, j + hel); return { slag: 'ting', fra: i, til: j + hel, tekst, objekter: finnAlle(tekst, this.k, true), utstyr: finnUtstyrITekst(tekst) }; }
    for (const n of [2, 1]) {
      if (this.tegn(j) || this.tegn(j + n - 1) || (n === 2 && (o.erFyll(l[j + 1]) || o.PREPFRASER.some(([re]) => re.test(l[j + 1])) || o.KONJ.test(l[j + 1]) || o.HANDLING.has(l[j + 1])))) continue;
      if (l[j].length < 3 || o.erFyll(l[j]) || o.PRONOMEN.test(l[j]) || o.EGENSKAP.test(l[j]) || !this.tingHode(j, j + n)) continue;
      let til = j + n; if (/^(?:\d{1,4}|[a-f])$/.test(l[til] ?? '') && !this.mengdeVed(til) && !this.styrkeVed(til)) til++; else if (/^\d+$/.test(l[til] ?? '') && l[til + 1] === 'ml' && !this.stoffKommer(til + 2)) til += 2;
      const tekst = this.bit(i, til), objekter = finnAlle(tekst, this.k, true), utstyr = finnUtstyrITekst(tekst) ?? finnUtstyrITekst(this.bit(j, til)); if (objekter.length || utstyr) return { slag: 'ting', fra: i, til, tekst, objekter, utstyr, bestemt: BESTEMT.test(l[til - 1]) || til > j + n };
    }
    return null;
  }
}
/** Mengde, styrke, temperatur, egenskaper og navn i den rekkefølgen mengdetolken leser sikrest. */
const les = (m: Pick<Omtale, 'mengde' | 'styrke' | 'varme'>, egen: string[], art: string, navn: string, etter: string[]): string => [/^(?:overskudd)$/.test(m.mengde ?? '') ? '' : m.mengde, m.styrke, m.varme, m.mengde ? '' : art, ...egen, navn, ...etter].filter(Boolean).join(' ');

/** Finner alle omtalene i setningen. */
export function lesSetning(tekst: string, k: TolkKontekst): Setning {
  const r = rettSegSelv(ganger(tekst.replace(/(?<!\p{L})ph\s+(?=papir|strips|strimmel|strimler)/giu, 'pH-').replace(/(?<=(?:^|\s)(?:på|av)\s+)(?:koke)?plat(?:a|en)(?!\p{L})/giu, 'varmeplata'))), L = new Leser(skrivOmMengder(r.t), k), { ord } = L, del: Omtale[] = [];
  for (let i = 0; i < ord.length;) { const e = neste(L, i, k, del); del.push(e); i = e.til; }
  return { ord, del: rydd(del), ...(r.byttet ? { byttet: r.byttet } : {}) };
}
function neste(L: Leser, i: number, k: TolkKontekst, del: Omtale[]): Omtale {
  const { l, ord } = L, x = l[i], e = (slag: Omtale['slag'], n = 1, mer: Partial<Omtale> = {}): Omtale => ({ slag, fra: i, til: i + n, tekst: L.bit(i, i + n), ...mer });
  if (TEGN.test(x)) return e('tegn');
  const rest = l.slice(i, i + 9).join(' '), teller = (m: RegExpExecArray) => m[0].trim().split(/\s+/).length, forrige = del.at(-1);
  const treff = (r: RegExp): RegExpExecArray | null => r.exec(rest);
  if ((x === 'eller' || x === 'or')) return e('eller');
  if (forrige?.prep === 'i' && treff(/^(?:(?:en|et|ei)\s+(?:annen|annet|anna)|(?:det|den)\s+andre)(?=\s|$)/)) {
    const t = L.tingVed(i + 2) ?? beholderVed(L, i + 2), sist = del.findLast((y) => y.slag === 'beholder' || y.slag === 'ting' && !!y.utstyr?.def.profil), til = t?.til ?? i + 2;
    if (t || i + 2 >= l.length || TEGN.test(l[i + 2]) || o.KONJ.test(l[i + 2])) return { slag: 'ting', utstyr: finnUtstyrITekst('begerglass'), ...(t ?? sist), objekter: [], fra: i, til, tekst: L.bit(i, til), annen: true };
  }
  if (forrige?.prep === 'i') { const b = beholderVed(L, i); if (b && o.ETTER_I.test(b.navn!)) return b; }
  // «Et vannglass» er til å drikke av, men «20 mL vannglass» er stoffet
  if (/^(?:(?:et|det|ett|stort|lite|vanlig) )*vannglass(?:et)?(?=\s|$)/.test(rest) && x !== 'vannglass') { const b = beholderVed(L, i); if (b) return b; }
  if (flerord(l, i)) return L.tingVed(i)!;
  const bruk = o.OGSAA_STOFF.get(x), hva = bruk && (!forrige || /^(?:konj|tegn|fyll)$/.test(forrige.slag)) ? L.omtaleVed(i + 1, false) : null; if (hva?.slag === 'stoff' && !(o.TALL.test(l[i + 1]) && o.TALL.test(l[hva.til] ?? '')) && (hva.mengde || hva.bestemt || /^(?:på|ut|utover|inn|over)$/.test(l[hva.til] ?? ''))) return e('handling', 1, { h: bruk });
  if (o.TALL.test(x) && o.VERDI.test(ord[i + 1] ?? '')) return e('maal', 2); // «6 V», «450 nm»
  const grad = L.gradVed(i); if (grad && (/^til$/.test(l[i - 1] ?? '') || del.some((y) => /^(?:varm|smelt|kjøl|mål|maal)$/.test(y.h ?? '')) && !L.navnVed(grad.til))) return e('maal', grad.til - i); // «varm til 60 grader»
  const hvorfor = o.HVORFOR.exec(l.slice(i, i + 16).join(' ')); if (hvorfor && del.some((y) => y.slag === 'stoff')) return e('løst', teller(hvorfor));
  for (const r of o.TILLEGG) { const m = treff(r); if (m) return e('tillegg', teller(m)); }
  const sted = treff(o.STEDER) ?? treff(o.I_LUFT); if (sted) return e(o.I_LUFT.test(rest) && del.some((y) => y.h === 'tenn') ? 'fyll' : 'løst', teller(sted));
  for (const r of o.FYLLFRASER) { const m = treff(r); if (m) return e('fyll', teller(m)); }
  let m = treff(o.NEKT); if (m) return e('nekt', teller(m));
  // «Strø sukker» er også et varenavn, men foran et stoff er «strø» en handling
  const navn = L.navnVed(i), iNavn = navn && navn.til > i + 1 && !(o.HANDLING.has(x) && (!forrige || forrige.slag !== 'mengde' && forrige.slag !== 'prep') && L.navnVed(i + 1)?.til === navn.til);
  if (!iNavn && (forrige?.slag !== 'mengde' || del.at(-2)?.slag === 'stoff' || o.TALL.test(l[i - 1]) === false && ord.length === i + 1)) {
    for (const [r, h] of o.HANDLINGSFRASER) if ((m = treff(r))) return e('handling', teller(m), { h });
    const h = o.HANDLING.get(x);
    // «en blanding», «i brann»: etter artikkel eller preposisjon er det ikke en handling
    if (h && !(/^varme?$/.test(x) && (forrige?.slag === 'prep' || forrige?.slag === 'mengde')) && !(navn && i > 0 && ord[i] !== x && /^[A-Z][a-z]?$/.test(ord[i])) && !(x === 'få' && forrige?.tekst === 'noen') && !(x === 'del' && /^\d|^en$|^ett?$/.test(l[i - 1] ?? ''))) { let n = 1; while (o.PARTIKKEL.has(l[i + n] ?? '') && !/^(?:i|på|over|til)$/.test(l[i + n + 1] ?? '')) n++; return e('handling', n, { h }); }
  }
  const deler = /^(?:like (?:deler|mengder|mye|mykje))(?: av)?(?=\s)/.exec(rest); if (deler) return e('mengde', teller(deler), { mengde: 'like' });
  // Etter en handling, en mengde eller en preposisjon ventes et stoff, og da kan ordet være skrevet feil
  const plass = !forrige || /^(?:handling|prep|konj|eller|nekt|tegn)$/.test(forrige.slag) || del.length > 1 && forrige.slag === 'fyll';
  if (/^(?:noe|noko|litt)$/.test(x)) for (const n of [4, 2]) if (i + n <= l.length && o.klasse(L.bit(i, i + n))) return e('ukjent', n, { klasse: true }); // «noe surt», «noe som er basisk»
  const a = L.omtaleVed(i, plass), t = L.tingVed(i);
  // «fra et gammelt termometer»: tingen står ikke her, og det er ikke den som skal i glasset
  if (forrige?.prep === 'fra' && t && !t.objekter?.length && !a?.mengde && a?.oppslag?.slag !== 'sikkert') return t;
  // «et glass» er noe å ha i, men «5 g glass» er stoffet
  if (t && (!a || a.slag === 'mengde' || t.til > a.til || a.oppslag?.slag === 'ukjent' && !a.mengde && t.til === a.til || (!a.mengde || /^\d+$/.test(a.mengde)) && o.HEL_TING.test(t.utstyr?.def.id ?? '') || !a.mengde && t.til === a.til && t.utstyr?.def.id === 'begerglass')) return t;
  if (a?.slag === 'stoff') {
    if (!t || t.til < a.til) return a;
    const merket = glassMed(k, a.oppslag?.stoff?.id).filter((q) => t.objekter!.includes(q)), paa = t.objekter!.filter((q) => !q.etikett);
    if (paa.length && t.bestemt && !a.mengde && !merket.length) return t;
    return { ...a, utstyr: t.utstyr, objekter: paa };
  }
  const p = o.PREPFRASER.find(([r]) => (m = treff(r))); if (p && !(p[1] === 'av' && x === 'a' && i + 1 >= l.length)) return e('prep', teller(m!), { prep: p[1] });
  if (o.KONJ.test(x)) return e('konj');
  // «… og en i varmt vann», «salt i det ene»: her er det flere glass, og laben kan ikke vite hvilket
  if (/^(?:en|et|ett|noen|to|tre)$/.test(x) && /^(?:i|oppi|til|på)$/.test(l[i + 1] ?? '') && forrige?.slag === 'konj') return e('ukjent', 2, { navn: 'flere glass' });
  if (x === 'ene') return e('ukjent', 1, { navn: 'flere glass' });
  const b = beholderVed(L, i); if (b) return b;
  if (a) return a;
  if (o.PRONOMEN.test(x)) return e('pron');
  if (o.STORRELSE.test(x)) return e('maal');
  if (o.erFyll(x) || o.OMTRENT.test(x) || /^(?:en|et|ei|ett|ein|eit)$/.test(x) || o.UBESTEMT.test(x) || x.length < 2) return e('fyll');
  if (o.KJENT_ANNET.test(x)) return e('kjent');
  return e('ukjent', 1, o.klasse(x) ? { klasse: true } : {});
}
function beholderVed(L: Leser, i: number): Omtale | null {
  let j = i; while (/^(?:en|et|ei|ett|den|det|stor|stort|store|liten|lita|lite|lille|tom|tomt|rent?|ny|nytt|gammel|gammelt)$/.test(L.l[j] ?? '')) j++;
  const n = o.beholder(L.l[j] ?? ''); return n ? { slag: 'beholder', fra: i, til: j + 1, tekst: L.bit(i, j + 1), navn: n } : null;
}
/** Glassene stoffet står i: etiketten sier det, det ligger der som fast stoff, eller ionene er der. */
export function glassMed(k: TolkKontekst, id: string | undefined, navn = ''): LabObject[] {
  const s = id ? k.kjemi.stoff(id) : undefined; if (!s) return [];
  if (/^(?:hvit|vannfri|glød)/i.test(navn)) return k.objekter.filter((o) => !!o.mix && !!k.innhold?.(o)?.stoffer?.includes(s.id)); // «det hvite kobbersulfatet» er ikke det blå i løsningen
  const h = s.blanding ? k.kjemi.stoff(s.blanding.deler.find((d) => d.sub !== 'H2O')?.sub ?? '') : s, st = h?.aq?.stoich ?? {}, ioner = Object.keys(st).filter((x) => st[x] > 0 && x !== 'H+' && x !== 'OH-').map((x) => normaliser((aqSpecies.get(x)?.navn ?? '?').replace(/ \(.*$/, '')));
  return k.objekter.filter((o) => {
    if (!o.mix) return false; const e = o.etikett ? k.kjemi.tolk(o.etikett.split(',')[0]).stoff : undefined; if (e) return sammeStoff(e.id, s.id);
    const n = k.innhold?.(o); if (!n?.stoffer) return false; if (n.stoffer.some((x) => sammeStoff(x, s.id))) return true;
    return ioner.length > 0 && s.id !== 'H2O' && ioner.every((x) => n.stoffer!.includes(x)) && (!((st['H+'] ?? 0) > 0) || (n.pH ?? 7) < 5) && (!((st['OH-'] ?? 0) > 0) || (n.pH ?? 7) > 9);
  });
}
