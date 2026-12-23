/**
 * Fyller rammen «ha A i B» fra omtalene setning.ts fant, og gjør den om til handlinger. Det som alt står framme, brukes før noe nytt hentes.
 * Et ord som betyr noe, blir aldri borte i det stille: enten brukes det, eller så sier svaret at det ikke ble forstått.
 */
import type { Reagens } from '../chem/types.ts';
import { randvolum, utstyr as definisjon } from '../lab/catalog.ts';
import type { Action, LabObject, ObjId } from '../lab/types.ts';
import { etter, finnUtstyrITekst, iSetning, kommende, liten, stor, type TolkKontekst } from './finn.ts';
import { mengdeTekst } from './kontekst.ts';
import type { Kommando } from './kommandotolk.ts';
import * as lag from './kommandoplan.ts';
import { sammeStoff, type Omtale, type Setning } from './setning.ts';
import type { Handling } from './setningsord.ts';
import type { Tolkning } from './tjenester.ts';

type Gammel = (tekst: string, k: TolkKontekst) => Kommando;
/** Ett grep: handlingen og alt som hører til den. */
interface Ledd { h: Handling | null; verb: Omtale | null; del: Omtale[] }
/** Hvem som gjør hva i leddet. */
interface Roller { hva: Omtale[]; i: Omtale[]; med: Omtale[]; uten: Omtale[]; ukjent: Omtale[]; maal: Omtale[]; tillegg: Omtale[]; like: boolean; hvert: boolean; iBruk: boolean; overlat: boolean }
class Avbrutt extends Error { readonly svar: Kommando; constructor(svar: Kommando) { super(); this.svar = svar; } }
const stopp = (feil: string, mente?: string[]): never => { throw new Avbrutt(lag.ukjent(feil, mente)); };

/** Å ha noe oppi noe, i motsetning til å hente det. */
const PUTTER = new Set<Handling | null>(['legg', 'hell']);
const INNHOLD = new Set(['stoff', 'ting', 'beholder', 'pron', 'mengde', 'ukjent']);
/** Verktøy som bare sier hvordan noe tilsettes. */
const VERKTOY = /^(?:pipette|drapeteller|spatel|pinsett|digeltang|sproyteflaske|glasstav|trakt|vernebriller|hansker)$/;
/** Partiklene løst kalk og kullsyre gir rent vann. */
const VANNARTER = new Set(['H2O', 'lostnitrogen', 'lostoksygen', 'lostkarbondioksid', 'hydrogenion', 'hydrogenkarbonation', 'hydroksidion', 'karbonation']);
const liste = (l: string[]): string => l.join(', ').replace(/, ([^,]*)$/, ' og $1');

// ---------------------------------------------------------------- leddene

/** Ett ledd for hvert verb. «Ta å bland» er ett grep, og et verb sist i setningen hører til det som står foran. */
function leddene(S: Setning): Ledd[] {
  const ut: Ledd[] = [{ h: null, verb: null, del: [] }];
  const innhold = (l: Ledd): boolean => l.del.some((x) => INNHOLD.has(x.slag) || x.slag === 'maal');
  S.del.forEach((e, i) => {
    const na = ut.at(-1)!; if (e.slag !== 'handling') { na.del.push(e); return; }
    const foran = S.del.slice(Math.max(0, i - 4), i), neste = S.del.slice(i + 1).find((x) => x.slag !== 'fyll'), vil = foran.some((x) => x.slag === 'fyll' && /^(?:vil|skal|ska|må|kan|kunne|ønsker|skulle|ville)$/i.test(x.tekst)) && /^ha$/i.test(e.tekst);
    const h: Handling = vil && neste?.slag !== 'prep' && !S.del.slice(i).some((x) => x.prep === 'i') ? 'hent' : e.h!, l: Ledd = { h, verb: e, del: [] };
    if (!innhold(na)) { // «ta å bland», «kan du gå og hente»: verbet foran har ikke noe eget å gjøre
      if (!na.verb || na.h === 'hent' || na.h === 'bruk' || na.h === h) { na.h = na.verb && h === 'hent' ? na.h : h; na.verb = e; return; }
    } else if (!na.verb && !/^(?:konj|tegn)$/.test(S.del[i - 1]?.slag ?? '') && !S.del.slice(i + 1).some((x) => INNHOLD.has(x.slag))) { na.h = h; na.verb = e; return; }
    ut.push(l);
  });
  return ut.filter((l) => l.verb || innhold(l));
}

function roller(l: Ledd, samlet: boolean): Roller {
  const r: Roller = { hva: [], i: [], med: [], uten: [], ukjent: [], maal: [], tillegg: [], like: false, hvert: false, iBruk: false, overlat: false };
  let p: 'i' | 'med' | 'uten' | null = null, eller = false; const D = l.del;
  D.forEach((e, n) => {
    const senere = D.slice(n + 1).find((x) => x.slag !== 'fyll');
    switch (e.slag) {
      case 'prep':
        if (e.prep === 'under' || e.prep === 'mellom' || e.prep === 'gjennom') { r.overlat = true; return; }
        if (e.prep === 'i') {
          if (!senere || !INNHOLD.has(senere.slag)) { r.iBruk = true; p = null; return; }
          // «hell i litt eddik»: her er «i» en del av verbet. «… og ha i saltsyre» viser til det som nettopp er funnet fram
          const paa = l.h === 'hell' && /^(?:på|over)$/i.test(e.tekst);
          p = senere.slag === 'ting' && senere.utstyr && !senere.oppslag || senere.slag === 'beholder' || senere.slag === 'pron' || r.hva.length || (samlet && !paa) ? 'i' : (r.iBruk = PUTTER.has(l.h) || r.iBruk, null);
        } else if (e.prep === 'med') p = 'med';
        else if (e.prep === 'av') p = l.h === 'lag' || l.h === 'bland' ? 'med' : (r.hva.at(-1) && !r.hva.at(-1)!.mengde && senere?.slag === 'stoff' ? (r.hva.pop(), null) : null);
        else if (e.prep === 'uten') p = 'uten'; else p = null;
        return;
      case 'nekt': if (/ /.test(e.tekst) || !/^(?:kan|kunne|vil|ville|skal)$/i.test(D[n - 1]?.tekst ?? '')) p = 'uten'; return;
      case 'eller': eller = true; return;
      case 'tegn': if (p === 'uten' && e.tekst !== '(') p = null; return;
      case 'mengde': if (e.mengde === 'like') r.like = true; else if (!senere || senere.slag !== 'ukjent') r.ukjent.push(e); return;
      case 'maal': case 'kjent': r.maal.push(e); return;
      case 'tillegg': r.tillegg.push(e); return;
      case 'ukjent': if (/^hvert$|^alle$|^hver$/i.test(e.tekst)) r.hvert = true; else if (p === 'uten') r.uten.push(e); else r.ukjent.push(e); return;
      case 'stoff': case 'ting': case 'beholder': case 'pron': {
        if (eller) { eller = false; const f = [...r.hva, ...r.i, ...r.med].at(-1); if (f) { if (!(f.oppslag?.stoff && e.oppslag?.stoff && sammeStoff(f.oppslag.stoff.id, e.oppslag.stoff.id))) r.tillegg.push({ ...e, slag: 'eller' }); return; } }
        if (e.slag === 'pron' && /^(?:alle|begge)$/i.test(e.tekst)) { r.hvert = true; return; }
        // Etter «i begeret» er det neste stoffet noe nytt som skal oppi
        const l2 = p === 'uten' ? r.uten : p === 'med' ? r.med : p === 'i' && !(e.slag === 'stoff' && r.i.some((x) => x.slag !== 'stoff' || D[n - 1]?.slag !== 'prep')) ? r.i : r.hva;
        l2.push(e); return;
      }
      default: return;
    }
  });
  return r;
}

// ---------------------------------------------------------------- utføringen

interface Fylt { l: Tolkning[]; mal: LabObject; ny: boolean; ror: boolean }

class Utforer {
  k: TolkKontekst; readonly H: Action[] = []; readonly T: string[] = []; readonly M: string[] = [];
  /** Det som er funnet fram, men ikke lagt noe sted ennå. */
  samlet: Omtale[] = []; flaske: Tolkning[] = [];
  glass: LabObject | null = null; fylt: Fylt[] = []; annet = false;
  private readonly k0: TolkKontekst; private readonly gammel: Gammel; private readonly S: Setning; private readonly alle: Omtale[];
  constructor(S: Setning, k: TolkKontekst, gammel: Gammel) { this.S = S; this.k0 = this.k = k; this.gammel = gammel; this.alle = S.del.filter((x) => x.slag === 'stoff'); }

  private gjor(...a: Action[]): void { this.H.push(...a); const k = etter(this.k0, this.H); this.k = this.glass ? { ...k, sist: k.objekter.find((o) => o.id === this.glass!.id) ?? k.sist } : k; }
  private merk(t: string): void { if (!this.M.includes(t)) this.M.push(t); }
  private i(o: LabObject): string { return this.H.some((a) => a.a === 'ta-fram' && a.id === o.id) ? nytt(o) : iSetning(o, this.k); }

  // ---- stoffene

  /** Stoffet med mengde. Laben sier fra når den har valgt noe selv. */
  tolk(o: Omtale, iVann = false): Tolkning {
    const s = o.oppslag!, k = this.k.kjemi;
    if (s.slag !== 'sikkert') {
      const andre = this.alle.length > 1 || this.S.del.some((x) => x.slag === 'ting'), valg = s.flertydig ? s.forslag?.[0] : undefined;
      if (!valg || !andre) { const t = k.tolk(o.les!); throw new Avbrutt(t.savnet || t.forslag?.length || s.beskjed ? { ...lag.ukjentStoff(t.feil ? t : { ...t, feil: s.beskjed ?? '', savnet: true }) } : lag.ukjent(ikkeForstatt(o.navn ?? o.tekst))); }
      const navn = valg.via ?? valg.stoff.navn; this.merk(`Med «${o.navn}» er det brukt ${navn}.`); o = { ...o, les: o.les!.replace(o.navn!, navn) };
    }
    const del = /^(\d+(?:[.,]\d+)?|\p{L}+) del(?:er)?$/iu.exec(o.mengde ?? ''); if (del) { o = { ...o, les: o.les!.replace(o.mengde!, `${(TALL[del[1].toLowerCase()] ?? lest(del[1])) * 20} mL`) }; this.merk('Én del er satt til 20 mL.'); }
    let t = k.tolk(o.les!); if (!t.reagens) t = lag.medMengde(VANN.test(o.navn ?? '') && !o.mengde ? `100 mL ${o.les}` : o.les!, this.k, iVann);
    if (!t.stoff) throw new Avbrutt(t.feil ? lag.ukjentStoff(t) : lag.ukjent(ikkeForstatt(o.navn ?? o.tekst)));
    if (!t.reagens) throw new Avbrutt(lag.ukjent(t.feil ?? `Hvor mye ${t.stoff.navn}?`));
    return t;
  }
  /** Glasset stoffet alt står i. Bare når setningen ikke ber om en ny mengde. */
  paaBenken(o: Omtale): LabObject | null {
    if (o.mengde && !o.av && !(o.ubestemt && o.bestemt)) return null;
    const id = o.oppslag?.stoff?.id, k = this.k, glass = k.objekter.filter((x) => x.mix), har = (x: LabObject) => k.innhold?.(x), vann = VANN.test(o.navn ?? '');
    if (o.varme && !o.bestemt) return null;
    if (vann) return !o.bestemt ? null : [this.glass, k.sist, ...glass].find((x) => { const n = x && har(x); return !!n && n.mL > 0.5 && (!x!.etikett || /^vann/i.test(x!.etikett)) && (n.stoffer ?? []).every((q) => VANNARTER.has(q)); }) ?? [this.glass, k.sist].find((x) => !!x?.mix && !x.etikett && (har(x)?.mL ?? 0) > 0.5 && (har(x)?.stoffer ?? ['H2O']).includes('H2O')) ?? null;
    const merket = (o.objekter ?? []).filter((x) => x.mix); if (merket.length) return k.objekter.find((x) => x.id === merket[0].id) ?? merket[0];
    return id ? glass.find((x) => har(x)?.stoffer?.some((q) => sammeStoff(q, id))) ?? null : null;
  }

  // ---- glasset

  /** Et tomt glass på benken eller et nytt, stort nok til alt som skal i. */
  nyttGlass(mL: number): LabObject {
    if (mL > 3000) stopp(`Det største karet i laben rommer 3 liter, og dette blir ${String(+(mL / 1000).toFixed(1)).replace('.', ',')} liter. Skriv en mindre mengde, for eksempel «2 liter vann».`);
    if (mL * 1.15 <= 600) { const g = lag.blandeglass(this.k, mL); return this.glass = g.mal ?? this.ny(lag.nyI(g.nytt!, this.k)); }
    return this.glass = this.ny(mL <= 650 ? { a: 'ta-fram', type: 'begerglass', id: this.k.nyId('begerglass'), storrelse: '600' } : { a: 'ta-fram', type: 'glasskar', id: this.k.nyId('glasskar'), storrelse: '3000' });
  }
  private ny(a: Extract<Action, { a: 'ta-fram' }>): LabObject { this.gjor(a); return this.k.objekter.find((o) => o.id === a.id) ?? kommende(a); }
  private maal(e: Omtale, mL: number): LabObject {
    if (e.slag === 'beholder') { if (/^(?:flaske|boks|krus|kar)$/.test(e.navn!)) { const f = this.k.objekter.find((o) => o.mix && o.type === 'reagensflaske' && !o.etikett); if (f && e.navn === 'flaske') return this.glass = f; } const g = this.nyttGlass(Math.max(mL, 60)); this.merk(`Laben har ikke noe som heter «${e.navn}», så det er brukt ${nytt(g)}.`); return g; }
    const ny = /^(?:en|et|ett|ei|nytt?|\d+\s*ml|\d+)\s/i.test(e.tekst) && !/^(?:en|et|ett) av\s/i.test(e.tekst), gammelt = !ny || !e.utstyr ? e.objekter?.find((o) => o.mix) ?? e.objekter?.[0] : undefined;
    if (gammelt) return this.glass = this.k.objekter.find((o) => o.id === gammelt.id) ?? gammelt;
    const u = e.utstyr ?? stopp(ikkeForstatt(e.tekst)); return this.glass = this.ny(lag.nyI(u as NonNullable<Omtale['utstyr']>, this.k));
  }
  /** Glasset man holder på med når setningen ikke sier hvor. */
  private iBruk(): LabObject | null { const v = this.k.valgt; return this.glass ?? (v?.mix && !/flaske/.test(v.type) ? v : lag.aktuelt(this.k, 'innhold', (o) => !/flaske/.test(o.type))); }

  /** Rammen «ha A i B». B er en ting på benken, et stoff som alt står i et glass, eller et nytt stoff som må fram først. */
  ha(hva: Omtale[], i: Omtale[], v: { ror?: boolean; nyttGlass?: boolean; minst?: number } = {}): LabObject {
    const stoffI = i.filter((x) => x.slag === 'stoff'), tingI = i.filter((x) => x.slag === 'ting' || x.slag === 'beholder'), pron = i.some((x) => x.slag === 'pron');
    const losI = tingI.filter((x) => x.slag === 'ting' && !kanFylles(x)); // «ha 5 mL aceton på en bit isopor»
    const framme = stoffI.map((x) => this.paaBenken(x)), nyI = stoffI.filter((_, n) => !framme[n]), alt = [...hva, ...i];
    const iVann = alt.some((x) => VANN.test(x.navn ?? '')), kilder: { fra: LabObject; o: Omtale }[] = [], nye: Omtale[] = [], ting: Omtale[] = [...losI];
    for (const o of hva) {
      if (o.slag === 'ting') { if (o.utstyr && VERKTOY.test(o.utstyr.def.id) && !o.oppslag) continue; const x = o.objekter?.find((q) => q.mix); if (x && !kanLegges(o)) kilder.push({ fra: x, o }); else ting.push(o); continue; }
      if (o.slag !== 'stoff') continue;
      const fra = o.bestemt || o.av ? this.paaBenken(o) : null; if (fra && fra !== framme.find(Boolean)) kilder.push({ fra, o }); else if (o.oppslag?.slag !== 'sikkert' && o.utstyr) ting.push(o); else nye.push(o);
    }
    const forst = nyI.map((x) => this.tolk(x, iVann)), sa = nye.map((x) => this.tolk(x, iVann)), l = [...forst, ...sa], mL = l.reduce((s, t) => s + lag.romfang(t.reagens!), 0) + kilder.reduce((s, x) => s + this.volum(x), 0);
    // Vann før sterk syre, uansett hvordan det er skrevet
    const vann = l.findIndex((t) => t.stoff!.id === 'H2O'), sterk = l.findIndex((t) => t.stoff!.klasse.includes('syre') && (t.reagens!.M ?? 0) > 3); if (vann > sterk && sterk >= 0 && !forst.includes(l[sterk])) l.unshift(...l.splice(vann, 1));
    let g = tingI.find((x) => !losI.includes(x)) ? this.maal(tingI.find((x) => !losI.includes(x))!, mL) : framme.find(Boolean) ?? (stoffI.length ? null : pron ? this.iBruk() : v.nyttGlass ? null : this.iBruk());
    if (g && !g.mix) stopp(`${stor(iSetning(g, this.k))} kan ikke ha innhold. Velg et glass, for eksempel «50 mL vann i begeret».`);
    if (g && !tingI.length && !framme.some(Boolean) && !this.plass(g, mL)) { this.merk(`Det er ikke plass til alt i ${iSetning(g, this.k)}, så det er tatt fram et større glass.`); g = null; }
    g ??= this.nyttGlass(Math.max(mL, v.minst ?? 0, ting.length ? 60 : 0)); this.glass = g;
    if (l.length) { this.gjor(...l.map((t): Action => ({ a: 'tilsett', til: g!.id, hva: t.reagens! }))); this.fylt.push({ l, mal: g, ny: this.H.some((a) => a.a === 'ta-fram' && a.id === g!.id), ror: false }); this.T.push(`Ha ${liste(l.map(navn))} i ${this.i(g)}`); }
    for (const x of kilder) { const V = this.volum(x), n = V && x.o.mengde ? +V.toFixed(2) : undefined; this.annet = true; this.gjor({ a: 'hell', fra: x.fra.id, til: g.id, ...(n ? { mL: n } : {}) }); this.T.push(`Hell ${n ? `${String(n).replace('.', ',')} mL` : 'alt'} fra ${iSetning(x.fra, this.k)} i ${this.i(g)}`); }
    for (const o of ting) this.leggI(o, g);
    if (v.ror) { this.gjor({ a: 'rør', id: g.id }); const f = this.fylt.at(-1); if (f && f.mal === g) f.ror = true; this.T.push('rør'); }
    return g;
  }
  private volum(x: { fra: LabObject; o: Omtale }): number { const inne = this.k.innhold?.(x.fra)?.mL ?? 0; if (!x.o.mengde) return inne; if (x.o.ubestemt) return Math.min(10, inne || 10); const r = this.k.kjemi.tolk(`${x.o.mengde} vann`).reagens; return r ? lag.romfang(r) : inne; }
  private plass(g: LabObject, mL: number): boolean { const inne = this.k.innhold?.(g); return randvolum(g) >= (inne ? Math.max(inne.mL, 0) + mL : mL); }
  /** En spiker, en elektrode eller noe annet som ikke er et stoff, ned i glasset. */
  private leggI(o: Omtale, g: LabObject): void {
    this.annet = true; const x = o.objekter?.find((q) => q.id !== g.id && !this.H.some((a) => a.a === 'plasser' && a.id === q.id)); if (x) { this.gjor({ a: 'plasser', id: x.id, i: g.id }); this.T.push(`Sett ${iSetning(x, this.k)} i ${this.i(g)}`); return; }
    const u = o.utstyr ?? stopp(ikkeForstatt(o.tekst)); for (let n = 0; n < (u as NonNullable<Omtale['utstyr']>).antall; n++) { const a = lag.nyI(u as NonNullable<Omtale['utstyr']>, this.k); this.gjor(a, { a: 'plasser', id: a.id, i: g.id }); if (!n) this.T.push(`Sett ${iSetning(kommende(a), this.k)} i ${this.i(g)}`); }
  }

  // ---- grepene

  utfor(l: Ledd, siste: boolean, flereLedd: boolean): void {
    const r = roller(l, this.samlet.length > 0), hva = [...r.hva, ...r.med], stoff = hva.filter((x) => x.slag === 'stoff'), pron = r.hva.some((x) => x.slag === 'pron');
    for (const t of r.tillegg) this.merk(t.slag === 'eller' ? `Setningen gir et valg, og «${t.tekst}» er ikke brukt.` : `«${stor(t.tekst)}» må du passe på selv. Tida kan spoles fram.`);
    if (r.hvert && this.hvert(r)) return;
    const mal = l.h === 'lag' && flereLedd && !stoff.some((x) => x.oppslag?.slag === 'sikkert') && !r.i.length;
    if (mal && (r.ukjent.length || stoff.length)) { const t = [...r.ukjent, ...stoff].map((x) => x.navn ?? x.tekst).join(' '), f = this.gammel(`forsøk ${t}`, this.k0); this.merk(f.slag === 'apne' ? `${f.tekst.replace(/^Åpne forsøket/, 'Se også forsøket')} i håndboka.` : `«${stor(t)}» lager du av stoffene som er funnet fram.`); return; }
    this.ukjente(r, l);
    switch (l.h) {
      case 'hent': case 'bruk': case null: {
        if (r.overlat) return this.overlat(l);
        if (r.i.length || r.iBruk && hva.length) { const s = this.samlet.splice(0); this.ha([...s, ...hva], r.i, {}); return; }
        // Et glass er framme med en gang, og resten av setningen handler om det
        for (const o of hva.filter((x) => x.slag === 'ting' || x.slag === 'beholder')) {
          if (o.utstyr && VERKTOY.test(o.utstyr.def.id) && (!siste || stoff.length)) continue;
          if (o.slag === 'beholder' || kanFylles(o)) { if (stoff.length) { this.ha(stoff, [o]); return; } const f = o.slag === 'ting' ? this.maal(o, 0) : this.nyttGlass(60); this.annet = true; this.T.push(`Ta fram ${nytt(f)}`); } else this.samlet.push(o);
        }
        if (pron && !this.samlet.length && !stoff.length) return this.overlat(l);
        // «Først vann, så salt, og til slutt et egg» skal i samme glass, og det skal «2 deler olje og 1 del eddik» også
        const rekke = l.h === null && stoff.length > 1 && (l.del.some((x) => x.tekst === '+' || x.slag === 'fyll' && /^(?:så|først|deretter|til slutt|til sist)$/i.test(x.tekst)) || stoff.some((x) => /del(?:er)?$/.test(x.mengde ?? '')));
        if (rekke) { this.ha(stoff, [], { nyttGlass: true }); return; }
        this.samlet.push(...stoff); return;
      }
      case 'legg': case 'hell': case 'løs': case 'rør': case 'bland': case 'lag': case 'fortynn': return this.ned(l, r, hva, stoff, pron);
      case 'fyll': return this.fyll(l, r);
      case 'varm': case 'smelt': return this.varm(l, r, stoff);
      case 'kjøl': { const g = this.finnGlass(r, stoff); if (!g) return this.overlat(l); return this.inn(lag.kjol('', { ...this.k, valgt: g })); }
      case 'tenn': return this.tenn(l, r, stoff, pron);
      case 'blås': { const g = this.finnGlass(r, []) ?? this.iBruk(); if (!g?.mix) return this.overlat(l); const t = this.k.kjemi.tolk('100 mL karbondioksid'); this.gjor({ a: 'tilsett', til: g.id, hva: t.reagens! }); this.glass = g; this.annet = true; this.T.push(`Blås pust (karbondioksid) ned i ${iSetning(g, this.k)}`); return; }
      case 'titrer': return this.titrer(l, r, stoff);
      case 'mål': {
        this.slipp(); if (!stoff.length && !r.i.some((x) => x.slag === 'stoff')) return this.overlat(l);
        const s = [...stoff, ...r.i.filter((x) => x.slag === 'stoff')], g = s.length === 1 && this.paaBenken(s[0]) || this.ha(s, [], { nyttGlass: true }); this.glass = g;
        return this.inn(lag.maal(r.maal.map((x) => x.tekst).join(' ') || 'pH', { ...this.k, valgt: g }) ?? lag.ukjent('Hva skal måles? Skriv for eksempel «mål pH».'));
      }
      default: {
        if (/^tøm/i.test(l.verb!.tekst) && stoff.length || /^(?:heng|slå|skift|velt|tipp|flytt)/i.test(l.verb!.tekst) && stoff.length + r.i.filter((x) => x.slag === 'stoff').length > 0) { this.ha([...this.samlet.splice(0), ...hva], r.i); return; }
        if (/^dekant/i.test(l.verb!.tekst) && !hva.length) { const g = this.iBruk(); if (g) { const n = this.glass, ny = this.nyttGlass(50); this.glass = n ?? g; this.annet = true; this.gjor({ a: 'hell', fra: g.id, til: ny.id, dekanter: true }); this.T.push(`Hell væsken av ${iSetning(g, this.k)} over i ${nytt(ny)}`); this.glass = g; return; } }
        this.slipp(); return this.overlat(l);
      }
    }
  }
  /** Ha i, løse, blande og fortynne. */
  private ned(l: Ledd, r: Roller, hva: Omtale[], stoff: Omtale[], pron: boolean): void {
    const ror = l.h === 'løs' || l.h === 'rør' || l.h === 'bland' || l.h === 'fortynn' || l.h === 'lag', medB = r.med.filter((x) => x.slag === 'stoff'), s = this.samlet.splice(0);
    if (r.overlat && !s.length) return this.overlat(l);
    if (l.h === 'lag' && medB.length) hva = [...r.med]; // «en saltlake av salt og vann»: det første er bare navnet på det som blir laget
    if (l.h === 'lag') hva = hva.filter((x) => !(x.slag === 'ting' && /løsning|blanding|væske/i.test(x.tekst)));
    if (!hva.some((x) => x.slag === 'stoff') && !s.length && !r.i.some((x) => x.slag === 'stoff')) {
      if (r.hva.length || r.i.length || r.med.length || !this.glass) { if (pron && !this.H.length) return this.overlat(l); if (!pron || r.i.length) return this.overlat(l); }
      if (ror && this.glass) { this.gjor({ a: 'rør', id: this.glass.id }); const f = this.fylt.at(-1); if (f?.mal.id === this.glass.id) f.ror = true; this.T.push('rør'); return; }
      if (!hva.length) return this.overlat(l);
    }
    if (r.like) { const n = hva.filter((x) => x.slag === 'stoff'); hva = n.map((x) => ({ ...x, mengde: '50 mL', les: `50 mL ${x.les}` })); this.merk('Like deler: det er brukt 50 mL av hver.'); }
    const tingHva = hva.filter((x) => x.slag === 'ting' && x.objekter?.some((o) => o.mix) && !kanLegges(x)), iListe = [...r.i];
    if ((l.h === 'bland' || l.h === 'fortynn') && tingHva.length === 1 && !iListe.length) { iListe.push(tingHva[0]); hva = hva.filter((x) => x !== tingHva[0]); }
    const alt = [...s, ...hva.filter((x) => x.slag !== 'pron')];
    if (!alt.length) return this.overlat(l);
    const ett = alt.length === 1 && !iListe.length;
    if (l.h === 'løs' && ett && !this.iBruk()) { this.ha(alt, [this.vann()], { ror }); return; }
    if (l.h === 'legg' && !iListe.length && !r.iBruk && !this.iBruk() && !s.length) { this.samlet.push(...alt); return; }
    this.ha(alt, iListe, { ror: ror && (alt.length + iListe.length > 1 || l.h !== 'lag'), nyttGlass: !iListe.length && (l.h === 'bland' && alt.length > 1 || l.h === 'lag' || l.h === 'fortynn' || s.length > 0 && !this.glass) });
  }
  private vann(): Omtale { return { slag: 'stoff', fra: 0, til: 0, tekst: 'vann', navn: 'vann', les: '100 mL vann', mengde: '100 mL', oppslag: { slag: 'sikkert', stoff: this.k.kjemi.stoff('H2O') } as Omtale['oppslag'] }; }
  private fyll(l: Ledd, r: Roller): void {
    const kar = r.hva.find((x) => x.slag === 'beholder') ?? r.i.find((x) => x.slag === 'beholder'), stoff = [...r.med, ...r.hva].filter((x) => x.slag === 'stoff');
    if (!kar || !stoff.length) { const ting = r.hva.find((x) => (x.slag === 'ting' || x.objekter?.length) && x !== stoff[0]); if (ting && r.med[0]?.slag === 'stoff' && !this.H.length) { this.tolk(r.med[0]); return this.inn(lag.fyll(`${ting.tekst} med ${r.med[0].les}`, this.k)); } return this.overlat(l); }
    const gass = stoff[0].oppslag?.stoff?.fase === 'g', o = stoff[0].mengde ? stoff[0] : { ...stoff[0], mengde: '200 mL', les: `200 mL ${stoff[0].les}` }; if (gass) this.merk('Gassen er ha i et glass, og en lett gass stiger rett ut igjen.'.replace('ha i', 'sluppet ned i')); this.ha([o, ...stoff.slice(1)], [kar]);
  }
  /** Glasset et ledd handler om: en ting på benken, det stoffet alt står i, eller det forrige glasset. */
  private finnGlass(r: Roller, stoff: Omtale[]): LabObject | null {
    const t = [...r.hva, ...r.i].find((x) => x.objekter?.some((o) => o.mix)); if (t && t.slag === 'ting') return t.objekter!.find((o) => o.mix)!;
    for (const s of [...stoff, ...r.i.filter((x) => x.slag === 'stoff')]) { const g = this.paaBenken({ ...s, bestemt: true }); if (g) return g; }
    return !stoff.length && !r.i.some((x) => x.slag !== 'pron') ? this.glass : null;
  }
  private varm(l: Ledd, r: Roller, stoff: Omtale[]): void {
    const kok = /^kok/i.test(l.verb!.tekst), grad = /til\s+(?:ca\.?\s+)?(\d+(?:[.,]\d+)?)\s*(?:grader|°\s*C?|C\b)/i.exec(this.S.ord.join(' ')), til = grad ? `til ${grad[1]} grader` : '', s = this.samlet.splice(0), nye = [...s, ...stoff].filter((x) => !this.paaBenken({ ...x, bestemt: x.bestemt || !x.mengde }));
    let g = nye.length ? null : this.finnGlass(r, [...s, ...stoff]); if (!g && !nye.length && !r.i.some((x) => x.slag === 'stoff')) return this.overlat(l);
    if (!g) {
      const L = [...nye, ...r.i.filter((x) => x.slag === 'stoff')].map((x) => this.tolk(x)), mL = L.reduce((n, t) => n + lag.romfang(t.reagens!), 0), hoy = L.length === 1 && L[0].stoff!.fase === 's' && (L[0].stoff!.smp ?? 0) > 250;
      if (mL > 650) { // for stort for varmeplata: varmt vann rett fra kokeren
        const v = r.i.map((x) => (VANN.test(x.navn ?? '') ? { ...x, varme: '98 °C', les: `${x.mengde ?? '1 liter'} 98 °C ${x.navn}` } : x)), n = nye.map((x) => (VANN.test(x.navn ?? '') ? { ...x, varme: '98 °C', les: `${x.mengde ?? '1 liter'} 98 °C ${x.navn}` } : x)); this.merk('Så mye får ikke plass på varmeplata, så vannet er kokt på forhånd og helt i et stort kar.'); this.ha(n, v, { nyttGlass: true }); return;
      }
      if (hoy) this.glass = this.ny({ a: 'ta-fram', type: 'digel', id: this.k.nyId('digel') });
      g = this.ha(nye, hoy ? [{ slag: 'pron', fra: 0, til: 0, tekst: 'den' }] : r.i, { nyttGlass: true });
    }
    this.glass = g; this.inn(lag.varm(til, { ...this.k, valgt: this.k.objekter.find((o) => o.id === g!.id) ?? g }, kok));
  }
  private tenn(l: Ledd, r: Roller, stoff: Omtale[], pron: boolean): void {
    const s = [...this.samlet.splice(0), ...stoff].filter((x) => x.slag === 'stoff'), framme = s.length === 1 ? this.paaBenken({ ...s[0], bestemt: true }) : null, g = framme ?? (!s.length ? this.glass : null);
    if (g?.mix) { this.gjor({ a: 'tenn', id: g.id }); this.annet = true; this.T.push(`${this.T.length ? 't' : 'T'}enn på innholdet i ${iSetning(g, this.k)}`); return; }
    if (s.length === 1) { this.tolk(s[0]); return this.inn(lag.brenn(s[0].les!.replace(/^litt /, ''), this.k)); }
    if (s.length) { const x = this.ha(s, [], { nyttGlass: true }); this.gjor({ a: 'tenn', id: x.id }); this.annet = true; this.T.push('tenn på'); return; }
    void pron; void r; this.overlat(l);
  }
  /** Syra i en kolbe og basen i en byrette over den. */
  private titrer(l: Ledd, r: Roller, stoff: Omtale[]): void {
    const prove = r.hva.find((x) => x.slag === 'stoff'), titrant = r.med.find((x) => x.slag === 'stoff'); if (!prove || !titrant || this.k.objekter.some((o) => o.type === 'byrette')) return stoff.length && !this.k.objekter.some((o) => o.type === 'byrette') ? stopp('Titrering trenger to løsninger. Skriv for eksempel «titrer 25 mL eddik med 0,1 M NaOH».') : this.overlat(l);
    const a = this.tolk(prove), b = this.tolk(titrant.mengde ? titrant : { ...titrant, mengde: '50 mL', les: `50 mL ${titrant.les}` });
    const kolbe = this.ny({ a: 'ta-fram', type: 'erlenmeyerkolbe', id: this.k.nyId('erlenmeyerkolbe'), storrelse: '250' }); this.gjor({ a: 'tilsett', til: kolbe.id, hva: a.reagens! });
    const byrette = this.ny({ a: 'ta-fram', type: 'byrette', id: this.k.nyId('byrette') }); this.gjor({ a: 'tilsett', til: byrette.id, hva: b.reagens! }, { a: 'plasser', id: kolbe.id, i: byrette.id });
    this.glass = kolbe; this.annet = true; this.T.push(`Ha ${navn(a)} i en kolbe under en byrette med ${navn(b)}`); this.merk('Ha i en indikator, for eksempel «3 dråper fenolftalein», og skriv så «titrer til omslag».');
  }
  /** «4 dråper indikator i hvert glass». */
  private hvert(r: Roller): boolean {
    const t = r.i.find((x) => x.objekter?.length || x.utstyr), type = t && !/glass(?:ene|et)?$/i.test(t.tekst) ? t.utstyr?.def.id : undefined, glass = this.k.objekter.filter((o) => o.mix && !/flaske|trakt/.test(o.type) && (!type || o.type === type)), stoff = [...this.samlet.splice(0), ...r.hva].filter((x) => x.slag === 'stoff');
    if (!glass.length || !stoff.length) return false;
    const l = stoff.map((x) => this.tolk(x)); this.annet = true; this.gjor(...glass.flatMap((g) => l.map((x): Action => ({ a: 'tilsett', til: g.id, hva: x.reagens! })))); this.T.push(`Ha ${liste(l.map(navn))} i hvert av de ${glass.length} glassene`); return true;
  }
  /** Ord som ikke ble forstått. Står ordet der stoffet skulle stått, må det spørres; ellers gjøres resten, og det sies fra. */
  private ukjente(r: Roller, l: Ledd): void {
    if (!r.ukjent.length) return; const navnpaa = r.ukjent.map((x) => x.tekst).join(' '), n = l.del.findIndex((x) => x === r.ukjent[0]), foran = l.del.slice(0, n).findLast((x) => x.slag !== 'fyll'), stoff = [...r.hva, ...r.med, ...r.i].some((x) => x.slag === 'stoff' || x.slag === 'ting');
    if (r.ukjent.every((x) => x.slag === 'mengde')) return void stopp(`Hva skal det være ${r.ukjent[0].mengde ?? navnpaa} av? Skriv stoffet også, for eksempel «${/\d/.test(r.ukjent[0].mengde ?? '') ? r.ukjent[0].mengde : '50 mL'} vann».`);
    if (!stoff || /^(?:mengde|prep|eller)$/.test(foran?.slag ?? '') || !foran && l.verb || r.ukjent.length > 1) return void stopp(ikkeForstatt(navnpaa));
    this.merk(`Skjønte ikke «${navnpaa}», så det er hoppet over.`);
  }
  /** Det setningstolken ikke har en egen ramme for, leses av mønstrene i kommandotolk.ts. */
  private overlat(l: Ledd): void {
    const del = [...(l.verb ? [l.verb] : []), ...l.del], fra = Math.min(...del.map((x) => x.fra)), til = Math.max(...del.map((x) => x.til)), t = this.S.ord.slice(fra, til).join(' ').replace(/\s*[,;.]$/, '').replace(/^(?:og|så)\s+/i, '');
    this.inn(this.gammel(t, this.glass ? { ...this.k, sist: this.k.objekter.find((o) => o.id === this.glass!.id) ?? this.k.sist } : this.k));
  }
  private inn(c: Kommando): void {
    if (c.slag === 'ukjent' || (c.slag === 'styring' || c.slag === 'apne') && this.H.length + this.samlet.length > 0) throw new Avbrutt(c.slag === 'ukjent' ? c : lag.ukjent('Skriv det siste for seg selv, etter at resten er gjort.'));
    if (c.slag === 'styring' || c.slag === 'apne') throw new Avbrutt(c);
    const h = c.handlinger.length ? c.handlinger : c.slag === 'tilsett' ? lag.flasker(c.flere ?? [c.tolkning], this.k) : [];
    if (c.slag === 'velg' && c.svar) this.merk(c.svar); if (c.slag === 'handling' && c.merk) this.merk(c.merk);
    this.annet = true; this.gjor(...h); this.T.push(c.slag === 'handling' ? c.tekst : c.slag === 'tilsett' ? `Ha ${liste((c.flere ?? [c.tolkning]).filter((x) => x.reagens).map(navn))} i ${c.mal ? iSetning(c.mal, this.k) : 'glasset'}` : c.slag === 'utstyr' ? `Ta fram ${liten(c.def.navn)}` : 'Se på glasset');
    const id = h.map((a) => ('til' in a && typeof a.til === 'string' ? a.til : a.a === 'ta-fram' ? a.id : '')).filter(Boolean).at(-1); const g = id ? this.k.objekter.find((o) => o.id === id && o.mix) : null; if (g) this.glass = g;
  }
  /** Stoffer som er funnet fram, men ikke brukt til noe, får hver sin flaske. */
  slipp(): void {
    const s = this.samlet.splice(0), stoff = s.filter((x) => x.slag === 'stoff' && !(x.oppslag?.slag !== 'sikkert' && x.utstyr)), ting = s.filter((x) => !stoff.includes(x));
    for (const o of ting) { const u = o.utstyr; if (!u) continue; this.annet = true; for (let n = 0; n < u.antall; n++) this.gjor(lag.nyI(u, this.k)); this.T.push(`Ta fram ${u.antall > 1 ? `${u.antall} ` : ''}${liten(u.def.navn)}`); }
    if (stoff.length) this.flaske.push(...stoff.map((x) => this.tolk(x)));
  }
  svar(): Kommando | null {
    this.slipp(); const M = this.M, F = this.flaske;
    if (F.length && !this.H.length) { const v = this.k0.valgt; if (v?.mix && !/flaske/.test(v.type)) return lag.tilsett(medMerk(F, M), { mal: null, nytt: null }, this.k0); return { slag: 'tilsett', tolkning: medMerk(F, M)[0], ...(F.length > 1 ? { flere: medMerk(F, M) } : {}), mal: null, malErValgt: false, handlinger: [] }; }
    if (F.length) { this.annet = true; this.gjor(...lag.flasker(F, this.k)); this.T.push(`Ta fram ${liste(F.map(navn))}`); }
    if (!this.H.length) return null;
    const f = this.fylt[0];
    if (!this.annet && f && this.fylt.every((x) => x.mal.id === f.mal.id)) { // alt i ett glass: da viser skrivefeltet hvert stoff for seg
      const l = medMerk(this.fylt.flatMap((x) => x.l), M), ror = this.fylt.some((x) => x.ror), def = definisjon(f.mal.type);
      return { slag: 'tilsett', tolkning: l[0], ...(l.length > 1 ? { flere: l } : {}), mal: f.ny ? null : f.mal, ...(f.ny ? { nyttMal: { def, storrelse: f.mal.storrelse } } : {}), malErValgt: false, ...(ror ? { sa: 'og rør' } : {}), handlinger: this.H };
    }
    for (const x of this.fylt) for (const t of x.l) if (t.advarsel) this.merk(t.advarsel); for (const t of F) if (t.advarsel) this.merk(t.advarsel);
    return { slag: 'handling', tekst: this.T.map((x, i) => (i ? liten(x) : stor(x))).join(', ').replace(/, ([^,]*)$/, ' og $1'), ...(M.length ? { merk: M.join(' ') } : {}), handlinger: this.H };
  }
}
const VANN = /^(?:destillert |rent |kaldt |varmt |lunkent |kokende )?(?:spring)?va(?:nn|tn)(?:et)?$/i;
const TALL: Record<string, number> = { en: 1, ett: 1, et: 1, ei: 1, to: 2, tre: 3, fire: 4, fem: 5, seks: 6, halv: 0.5 };
const lest = (s: string): number => +s.replace(',', '.') || 1;
const navn = (t: Tolkning): string => `${mengdeTekst(t.reagens!)} ${t.stoff!.navn}`;
const nytt = (o: LabObject): string => { const d = definisjon(o.type), s = d.storrelser?.find((x) => x.id === o.storrelse); return `et ${s?.mL && d.storrelser!.length > 1 ? `${s.mL} mL ` : ''}${liten(d.navn)}`.replace(/^et (?=.*(?:kolbe|flaske|digel|skål|byrette|trakt|sylinder)$)/, 'en '); };
const medMerk = (l: Tolkning[], M: string[]): Tolkning[] => (M.length ? l.map((t, i) => (i === l.length - 1 ? { ...t, advarsel: [t.advarsel, ...M].filter(Boolean).join(' ') } : t)) : l);
const kanFylles = (o: Omtale): boolean => o.slag === 'beholder' || !!o.objekter?.some((x) => x.mix) || !!o.utstyr && (!!o.utstyr.def.profil || o.utstyr.def.kapasitet !== undefined);
/** Ting man legger i et glass i stedet for å helle fra. */
const kanLegges = (o: Omtale): boolean => !!o.utstyr && !kanFylles({ ...o, objekter: undefined });
/** Sier hvilket ord det gjelder, med eksempler som passer uansett hva resten av setningen handler om. */
export const ikkeForstatt = (ord: string): string => `Skjønte ikke «${ord}». Laben har ikke noe med det navnet. Skriv et stoff med mengde, for eksempel «50 mL eddik», eller «kjemikalier» for å se alt som finnes.`;

/** Svaret på setningen, eller null når den ikke har noe å gjøre med stoffer og ting. */
export function tolkRamme(S: Setning, k: TolkKontekst, gammel: Gammel): Kommando | null {
  const l = leddene(S), u = new Utforer(S, k, gammel); if (!l.length) return null;
  try { l.forEach((x, i) => u.utfor(x, i === l.length - 1, l.length > 1)); if (S.byttet) u.M.push(S.byttet); return u.svar(); } catch (e) { if (e instanceof Avbrutt) return e.svar; throw e; }
}

// ---------------------------------------------------------------- kontrollen

/** Alle stoffene et svar tar fram eller tilsetter. */
export const reagenser = (c: Kommando): Reagens[] => {
  const l = c.handlinger.flatMap((a) => (a.a === 'tilsett' ? [a.hva] : a.a === 'ta-fram' ? a.innhold ?? [] : [])); return l.length || c.slag !== 'tilsett' ? l : (c.flere ?? [c.tolkning]).flatMap((t) => (t.reagens ? [t.reagens] : []));
};
const nar = (a: number | undefined, b: number | undefined): boolean => a === b || a !== undefined && b !== undefined && Math.abs(a - b) <= Math.abs(b) * 0.02 + 1e-6;
const HANDLINGER: Partial<Record<Handling, RegExp>> = { tenn: /"a":"tenn"/, rør: /"a":"r(?:ør|ist)"|elmotor|magnet|"felt":"ror|omroring/i, varm: /"felt":"varme"|"a":"tenn"|"hvor":"flamme"|"T":\d{2}|glasskar/, smelt: /"felt":"varme"|"a":"tenn"|"hvor":"flamme"/, blås: /CO2/ };
/** Det setningen sier som svaret ikke gjør noe med. Tom liste når alt er med. */
export function tapt(S: Setning, c: Kommando, k: TolkKontekst): Omtale[] {
  if (c.slag === 'ukjent' || c.slag === 'styring' || c.slag === 'apne') return [];
  const R = reagenser(c), brukt = new Set<Reagens>(), spor = JSON.stringify(c.handlinger) + (c.slag === 'velg' ? c.objekt.id : '') + (c.slag === 'utstyr' ? c.def.id : ''), sagt = `${c.slag === 'handling' ? `${c.tekst} ${c.merk ?? ''}` : ''}${c.slag === 'velg' ? c.svar ?? '' : ''}${c.slag === 'tilsett' ? (c.flere ?? [c.tolkning]).map((t) => t.advarsel ?? '').join(' ') : ''}`.toLowerCase();
  const ut: Omtale[] = []; let uten = false, eller = false, lager = false;
  const nevnt = (id: ObjId): boolean => spor.includes(`"${id}"`) || spor === `[]${id}`;
  S.del.forEach((e, n) => {
    if (e.slag === 'nekt' && !(/^ikk?j?e$/i.test(e.tekst) && /^(?:kan|kunne|vil|ville|skal)$/i.test(S.del[n - 1]?.tekst ?? '')) || e.prep === 'uten') { uten = true; return; } if (e.slag === 'tegn' || e.slag === 'prep' || e.slag === 'handling') uten = false;
    if (e.slag === 'eller') { eller = true; return; }
    if (e.slag === 'handling') { lager = e.h === 'lag'; const re = HANDLINGER[e.h!]; if (re && !re.test(spor) && !(c.slag === 'velg')) ut.push(e); return; }
    if (e.slag === 'ukjent' && !/^(?:hvert|hver|alle)$/i.test(e.tekst) || e.slag === 'tillegg' || e.slag === 'beholder') { if (!sagt.includes((e.navn ?? e.tekst).toLowerCase())) ut.push(e); return; }
    if (e.slag === 'ting') { const u = e.utstyr; if (!(e.objekter ?? []).some((o) => nevnt(o.id)) && !(u && (spor.includes(`"${u.def.id}"`) || spor.includes(`[]${u.def.id}`) || VERKTOY.test(u.def.id) || k.objekter.some((o) => o.type === u.def.id && nevnt(o.id)))) && !(lager && /løsning|blanding/i.test(e.tekst))) ut.push(e); return; }
    if (e.slag !== 'stoff') return; if (uten) { if (R.some((r) => e.oppslag?.stoff && sammeStoff(r.sub, e.oppslag.stoff.id))) ut.push(e); return; } if (eller) { eller = false; return; }
    const id = e.oppslag?.stoff?.id, t = e.oppslag?.slag === 'sikkert' ? k.kjemi.tolk(e.les!).reagens : undefined, r = R.find((x) => !brukt.has(x) && (id !== undefined && sammeStoff(x.sub, id) || t !== undefined && sammeStoff(x.sub, t.sub)));
    if (r) {
      brukt.add(r);
      if (t && e.mengde && !e.ubestemt && !(nar(r.mL, t.mL) && nar(r.g, t.g) && nar(r.drops, t.drops) && nar(r.mol, t.mol)) || t && e.styrke && !(nar(r.M, t.M) && nar(r.pst, t.pst)) || t && e.varme && !(nar(r.T, t.T) || (r.T ?? 0) >= 90)) ut.push(e);
      return;
    }
    // Uten mengde kan det være noe som alt står på benken, eller utstyr med samme navn
    if ((e.objekter ?? []).some((o) => nevnt(o.id)) || e.utstyr && spor.includes(`"${e.utstyr.def.id}"`) || id && (!e.mengde || e.av || e.ubestemt) && k.objekter.some((o) => o.mix && nevnt(o.id) && (k.innhold?.(o)?.stoffer?.some((q) => sammeStoff(q, id)) || VANN.test(e.navn ?? '') && !o.etikett))) return;
    if (lager && S.del.slice(n + 1).some((x) => x.slag === 'stoff')) return; // navnet på det som blir laget
    if (e.oppslag?.slag !== 'sikkert' && sagt.includes((e.navn ?? '').toLowerCase())) return;
    ut.push(e);
  });
  return ut;
}

/** Sørger for at glassene er store nok. Et nytt glass byttes med et større, og for et som alt står der, sies det fra. */
export function storeNok(c: Kommando, k: TolkKontekst): Kommando {
  if (c.slag !== 'tilsett' && c.slag !== 'handling' || !c.handlinger.some((a) => a.a === 'tilsett')) return c;
  const V = new Map<ObjId, number>(); for (const a of c.handlinger) if (a.a === 'tilsett' && a.hva.sub !== 'CO2') { const s = k.kjemi.stoff(a.hva.sub); if (s?.fase !== 'g') V.set(a.til, (V.get(a.til) ?? 0) + (a.hva.mL ?? (a.hva.drops ?? 0) * 0.05)); }
  let ut = c; const M: string[] = [];
  for (const [id, mL] of V) {
    const a = ut.handlinger.find((x) => x.a === 'ta-fram' && x.id === id) as Extract<Action, { a: 'ta-fram' }> | undefined, o = a ? kommende(a) : k.objekter.find((x) => x.id === id); if (!o) continue;
    const sum = mL + (a ? 0 : k.innhold?.(o)?.mL ?? 0), rom = randvolum(o); if (sum <= rom) continue;
    if (!a) { M.push(`${stor(iSetning(o, k))} rommer bare ${Math.round(rom)} mL, så noe renner over.`); continue; }
    const d = definisjon(a.type), storre = d.storrelser?.filter((s) => s.mL).sort((x, y) => x.mL! - y.mL!).find((s) => randvolum({ ...o, storrelse: s.id }) >= sum * 1.1), beger = lag.storNok(sum * 1.1, [100, 250, 400, 600]);
    if (!storre && sum > 3000) return lag.ukjent(`Det største karet i laben rommer 3 liter, og dette blir ${String(+(sum / 1000).toFixed(1)).replace('.', ',')} liter. Skriv en mindre mengde, for eksempel «2 liter vann».`);
    const til = storre ? { type: a.type, storrelse: storre.id } : beger ? { type: 'begerglass', storrelse: beger } : { type: 'glasskar', storrelse: '3000' };
    if (!storre || til.type !== a.type) M.push(`${stor(liten(d.navn))} rommer bare ${Math.round(rom)} mL, så det er brukt ${nytt({ ...o, ...til })}.`);
    ut = { ...ut, handlinger: ut.handlinger.map((x) => (x === a ? { ...a, ...til } : x)), ...(ut.slag === 'tilsett' ? { nyttMal: { def: definisjon(til.type), storrelse: til.storrelse } } : {}) } as typeof c;
  }
  return M.length ? sagtMed(ut, M.join(' ')) : ut;
}
/** Legger en beskjed til svaret, der skrivefeltet viser den. */
export function sagtMed(c: Kommando, merk: string): Kommando {
  if (c.slag === 'handling') return { ...c, merk: [c.merk, merk].filter(Boolean).join(' ') };
  if (c.slag === 'tilsett') { const l = medMerk(c.flere ?? [c.tolkning], [merk]); return { ...c, tolkning: l[0], ...(c.flere ? { flere: l } : {}) }; }
  if (c.slag === 'utstyr') return { slag: 'handling', tekst: `Ta fram ${c.antall > 1 ? `${c.antall} ` : ''}${liten(c.def.navn)}`, merk, handlinger: c.handlinger };
  return c;
}
void finnUtstyrITekst;
