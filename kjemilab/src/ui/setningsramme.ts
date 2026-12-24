/**
 * Fyller rammen «ha A i B» fra omtalene setning.ts fant, og gjør den om til handlinger. Det som alt står framme, brukes før noe nytt hentes.
 * Et ord som betyr noe, blir aldri borte i det stille: enten brukes det, eller så sier svaret at det ikke ble forstått.
 */
import type { Reagens } from '../chem/types.ts';
import { randvolum, utstyr as definisjon } from '../lab/catalog.ts';
import type { Action, LabObject, ObjId } from '../lab/types.ts';
import { etter, iSetning as etiketten, kommende, liten, stor, type TolkKontekst } from './finn.ts';
import { mengdeTekst } from './kontekst.ts';
import type { Kommando } from './kommandotolk.ts';
import * as lag from './kommandoplan.ts';
import { glassMed, sammeStoff, type Omtale, type Setning } from './setning.ts';
import { BARE, FYLLGRAD, ILD, klasse, NOE_AV, RENS, type Handling } from './setningsord.ts';
import type { Tolkning } from './tjenester.ts';

type Gammel = (tekst: string, k: TolkKontekst) => Kommando;
/** Ett grep: handlingen og alt som hører til den. */
interface Ledd { h: Handling | null; verb: Omtale | null; del: Omtale[] }
/** Hvem som gjør hva i leddet. */
interface Roller { hva: Omtale[]; i: Omtale[]; med: Omtale[]; uten: Omtale[]; ukjent: Omtale[]; maal: Omtale[]; tillegg: Omtale[]; like: boolean; hvert: boolean; ild: boolean; iBruk: boolean; overlat: boolean; /** «Fortynn … til 100 mL». */ til?: Omtale; /** Det væsken skal renne gjennom: «aktivt kull». */ gjennom?: Omtale }
class Avbrutt extends Error { readonly svar: Kommando; constructor(svar: Kommando) { super(); this.svar = svar; } }
const stopp = (feil: string, mente?: string[], bytt?: string): never => { throw new Avbrutt(lag.ukjent(feil, mente, bytt)); };

/** Å ha noe oppi noe, i motsetning til å hente det. */
const PUTTER = new Set<Handling | null>(['legg', 'hell']);
const INNHOLD = new Set(['stoff', 'ting', 'beholder', 'pron', 'mengde', 'ukjent']);
/** Verktøy som bare sier hvordan noe tilsettes. */
const VERKTOY = /^(?:pipette|drapeteller|spatel|pinsett|digeltang|sproyteflaske|glasstav|trakt|vernebriller|hansker)$/;
/** Partiklene løst kalk og kullsyre gir rent vann. */
const VANNARTER = new Set(['H2O', 'lostnitrogen', 'lostoksygen', 'lostkarbondioksid', 'hydrogenion', 'hydrogenkarbonation', 'hydroksidion', 'karbonation']);
/** Her er alle slagene så like at laben kan velge ett og si fra. Rødkålsaft og sitronsaft er ikke like. */
const LIKE = /(?:olje|brus|vin|juice|jus|matfarge|konditorfarge|søtstoff)(?:r|en|a|er|et)?$/i;
/** Bare en bokstav for mye eller for lite av det samme: «colla», «suker». Med mengde foran er det ikke til å ta feil av. */
const enkle = (s: string): string => s.toLowerCase().replace(/(.)\1+/g, '$1');
/** Verbet sier omtrent hvor mye det er: man drypper noen dråper og skvetter litt. */
const ETTER = /^(?:deretter|etterpå|til slutt|til sist)$/i, DRYPP = /^drypp/i, REKKE = /^(?:så|først|deretter|etterpå|til slutt|til sist)$/i;
/** «Begerglasset med CuSO₄»: et stoffnavn alene på etiketten er ikke navnet på glasset. */
const iSetning = (o: LabObject, k: TolkKontekst): string => {
  const n = etiketten(o, k), d = k.def(o); return o.etikett && n === o.etikett && o.mix && d ? `${d.bestemt ?? 'glasset'} med ${/^[A-ZÆØÅ][a-zæøå]{2}/.test(n) ? liten(n) : n}` : n;
};
const liste = (l: string[]): string => l.join(', ').replace(/, ([^,]*)$/, ' og $1');

// ---------------------------------------------------------------- leddene

/** Ett ledd for hvert verb. «Ta å bland» er ett grep, og et verb sist i setningen hører til det som står foran. */
function leddene(S: Setning): Ledd[] {
  const ut: Ledd[] = [{ h: null, verb: null, del: [] }];
  const innhold = (l: Ledd): boolean => l.del.some((x) => INNHOLD.has(x.slag) || x.slag === 'maal');
  /** Det som står bak verbet i samme ledd: fram til neste «og», komma eller verb. */
  const bak = (i: number): Omtale[] => { const n = S.del.findIndex((x, j) => j > i && /^(?:konj|tegn|handling)$/.test(x.slag)); return S.del.slice(i + 1, n < 0 ? undefined : n); };
  const iTing = (l: Omtale[]): boolean => l.some((x, n) => x.prep === 'i' && /^(?:ting|beholder)$/.test(l.slice(n + 1).find((y) => y.slag !== 'fyll')?.slag ?? ''));
  S.del.forEach((e, i) => {
    const na = ut.at(-1)!;
    // «Ha vann i begeret og saltsyre i kolben» er to grep med samme verb
    if (/^(?:konj|tegn)$/.test(e.slag) && (iTing(na.del) || na.del.some((x) => x.prep === 'i') && bak(i).some((x) => x.annen)) && bak(i).some((x) => x.slag === 'stoff') && iTing(bak(i))) { ut.push({ h: na.h, verb: na.verb, del: [] }); return; }
    if (e.slag !== 'handling') { na.del.push(e); return; }
    const foran = S.del.slice(Math.max(0, i - 4), i), neste = S.del.slice(i + 1).find((x) => x.slag !== 'fyll'), vil = foran.some((x) => x.slag === 'fyll' && /^(?:vil|skal|ska|må|kan|kunne|ønsker|skulle|ville)$/i.test(x.tekst)) && /^ha$/i.test(e.tekst);
    const h: Handling = vil && neste?.slag !== 'prep' && !S.del.slice(i).some((x) => x.prep === 'i') ? 'hent' : e.h!, l: Ledd = { h, verb: e, del: [] };
    if (!innhold(na)) { // «ta å bland», «kan du gå og hente»: verbet foran har ikke noe eget å gjøre
      if (!na.verb || na.h === 'hent' || na.h === 'bruk' || na.h === h) { na.h = na.verb && h === 'hent' ? na.h : h; na.verb = e; return; }
    } else if (!na.verb && !/^(?:konj|tegn)$/.test(S.del[i - 1]?.slag ?? '') && !bak(i).some((x) => INNHOLD.has(x.slag))) { na.h = h; na.verb = e; return; }
    ut.push(l);
  });
  return ut.filter((l) => l.verb || innhold(l));
}

function roller(l: Ledd, samlet: boolean): Roller {
  const r: Roller = { hva: [], i: [], med: [], uten: [], ukjent: [], maal: [], tillegg: [], like: false, hvert: false, ild: false, iBruk: false, overlat: false };
  let p: 'i' | 'med' | 'uten' | null = null, eller = false; const D = l.del;
  let hopp: Omtale | null = null;
  D.forEach((e, n) => {
    if (e === hopp) return;
    const senere = D.slice(n + 1).find((x) => x.slag !== 'fyll');
    switch (e.slag) {
      case 'prep':
        if (e.prep === 'gjennom' && senere?.oppslag?.stoff?.fase === 's' && !senere.objekter?.length) { r.gjennom = hopp = senere; return; }
        // «Led karbondioksid gjennom kalkvann»: gassen skal ned i væsken
        const boble = e.prep === 'gjennom' && r.hva.at(-1)?.oppslag?.stoff?.fase === 'g' && senere?.slag === 'stoff';
        if (e.prep === 'under' || e.prep === 'mellom' || e.prep === 'gjennom' && !boble) { r.overlat = true; return; }
        if (e.prep === 'i' || boble) {
          if (!senere || !INNHOLD.has(senere.slag)) { r.iBruk = true; p = null; return; }
          // «smelt sukker til karamell»: det siste er det man venter å få
          if (/^til$/i.test(e.tekst) && (l.h === 'varm' || l.h === 'smelt') && senere.slag === 'stoff' && !senere.mengde) { hopp = senere; r.tillegg.push(senere); return; }
          // «hell i litt eddik»: her er «i» en del av verbet. «… og ha i saltsyre» viser til det som nettopp er funnet fram
          const paa = l.h === 'hell' && /^(?:på|over)$/i.test(e.tekst);
          p = senere.slag === 'ting' && senere.utstyr && !senere.oppslag || senere.slag === 'beholder' || senere.slag === 'pron' || r.hva.length || r.med.length || (samlet && !paa) ? 'i' : (r.iBruk = PUTTER.has(l.h) || r.iBruk, null);
        } else if (e.prep === 'med') p = 'med';
        else if (e.prep === 'av' || /^ut av$/i.test(e.tekst) && /^saft/i.test(r.hva.at(-1)?.navn ?? '')) p = l.h === 'lag' || l.h === 'bland' ? 'med' : (r.hva.at(-1) && !r.hva.at(-1)!.mengde && senere?.slag === 'stoff' ? (r.hva.pop(), null) : null);
        else if (e.prep === 'uten') p = 'uten'; else p = null;
        return;
      case 'nekt': if (/ /.test(e.tekst) || !/^(?:kan|kunne|vil|ville|skal)$/i.test(D[n - 1]?.tekst ?? '')) p = 'uten'; return;
      case 'eller': eller = true; return;
      case 'tegn': if (p === 'uten' && e.tekst !== '(') p = null; return;
      case 'fyll': if (p === 'uten' && BARE.test(e.tekst)) p = null; return;
      case 'mengde': if (e.mengde === 'like') r.like = true; else if (/^fortynn|^fyll|^spe/i.test(l.verb?.tekst ?? '') && /^(?:opp )?til$/i.test(D[n - 1]?.tekst ?? '')) r.til = e; else if (!senere || senere.slag !== 'ukjent') r.ukjent.push(e); return;
      case 'maal': case 'kjent': if (ILD.test(e.tekst) && D[n - 1]?.prep === 'i') r.ild = true; r.maal.push(e); return;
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
  flereLedd = false; /** Glasset skal fylles opp senere i setningen, så det må være plass igjen. */ fylles = false; /** Neste ledd sier hvor det skal: «… og ha den i bollen». */ neste = false; private vispes = false; glass: LabObject | null = null; fylt: Fylt[] = []; annet = false; /** Like glass som er tatt fram i setningen: «i hvert» er i dem. */ flere: ObjId[] = [];
  private readonly k0: TolkKontekst; private readonly gammel: Gammel; private readonly S: Setning; private readonly alle: Omtale[];
  constructor(S: Setning, k: TolkKontekst, gammel: Gammel) { this.S = S; this.k0 = this.k = NOE_AV.test(S.ord.join(' ')) ? { ...k, opptatt: new Set(S.del.flatMap((x) => (x.slag === 'ting' && x.objekter?.length === 1 && x.objekter[0].mix ? [x.objekter[0].id] : []))) } : k; this.gammel = gammel; this.alle = S.del.filter((x) => x.slag === 'stoff'); }

  /** Husker hvor langt utføringen er kommet, så et ledd som ikke lar seg gjøre, ikke etterlater noe halvgjort. */
  merke(): () => void {
    const { k, glass, annet } = this, L = [this.H, this.T, this.M, this.samlet, this.flaske, this.fylt, this.flere] as unknown[][], n = L.map((x) => [...x]);
    return () => { this.k = k; this.glass = glass; this.annet = annet; L.forEach((x, i) => x.splice(0, x.length, ...n[i])); };
  }
  private gjor(...a: Action[]): void { this.H.push(...a); const k = etter(this.k0, this.H); this.k = this.glass ? { ...k, sist: k.objekter.find((o) => o.id === this.glass!.id) ?? k.sist } : k; }
  merk(t: string): void { if (!this.M.includes(t)) this.M.push(t); }
  private i(o: LabObject): string { return this.H.some((a) => a.a === 'ta-fram' && a.id === o.id) ? nytt(o) : iSetning(o, this.k); }

  // ---- stoffene

  /** Stoffet med mengde. Laben sier fra når den har valgt noe selv. */
  tolk(o: Omtale, iVann: boolean | 'løsemiddel' = false): Tolkning {
    const s = o.oppslag!, k = this.k.kjemi;
    if (o.maalord) { const l = maalforslag(o, k); stopp(`Laben kjenner ikke målet «${o.maalord}».${l.length ? ` Mente du ${eller(l)}?` : ''}`, l, o.tekst.split(', ')[0]); }
    if (s.slag !== 'sikkert') {
      const andre = this.alle.length > 1 || this.S.del.some((x) => x.slag === 'ting'), dobbelt = !s.flertydig && s.forslag?.length === 1 && (!!o.mengde || this.alle.length > 1) && enkle(o.navn ?? '') === enkle(s.forslag[0].via ?? s.forslag[0].stoff.navn), valg = dobbelt || s.flertydig && LIKE.test(o.navn ?? '') ? s.forslag?.[0] : undefined;
      if (!valg || !andre && !dobbelt) { const helt = k.tolk(o.les!), t = helt.savnet || helt.forslag?.length || !o.navn ? helt : k.tolk(o.navn); throw new Avbrutt(t.savnet || t.forslag?.length || s.beskjed ? { ...lag.ukjentStoff(t.feil ? t : { ...t, feil: s.beskjed ?? '', savnet: true }) } : lag.ukjent(ikkeForstatt(o.navn ?? o.tekst))); }
      const navn = valg.via ?? valg.stoff.navn; this.merk(dobbelt ? `Leste «${o.navn}» som ${navn}.` : `Med «${o.navn}» er det brukt ${navn}.`); o = { ...o, les: o.les!.replace(/kunstige?\s+(?=søtstoff)/i, '').replace(o.navn!, navn) };
    }
    const del = /^(\d+(?:[.,]\d+)?|\p{L}+) del(?:er)?$/iu.exec(o.mengde ?? ''); if (del) { o = { ...o, les: o.les!.replace(o.mengde!, `${(TALL[del[1].toLowerCase()] ?? lest(del[1])) * 20} mL`) }; this.merk('Én del er satt til 20 mL.'); }
    if (/^overskudd/i.test(o.mengde ?? '')) this.merk('Laben regner ikke ut hva som er overskudd. Skriv hvor mange gram eller mL hvis du vil ha mer.');
    if (o.utelatt) this.merk(`Så bort fra ${liste(o.utelatt.map((x) => `«${x}»`))}.`);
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
    const merket = glassMed(k, id, o.navn); return merket.find((x) => x.id === this.glass?.id) ?? merket.find((x) => x === k.valgt) ?? merket[0] ?? null;
  }

  // ---- glasset

  /** Et tomt glass på benken eller et nytt, stort nok til alt som skal i. */
  nyttGlass(mL: number): LabObject {
    if (mL > 3000) stopp(forStort(mL));
    const g = glassTil(this.k, mL); return this.glass = 'a' in g ? this.ny(g.a) : g.mal;
  }
  private ny(a: Extract<Action, { a: 'ta-fram' }>): LabObject { this.gjor(a); return this.k.objekter.find((o) => o.id === a.id) ?? kommende(a); }
  private maal(e: Omtale, mL: number): LabObject {
    if (e.slag === 'beholder') { if (/^(?:flaske|boks|krus|kar)$/.test(e.navn!)) { const f = this.k.objekter.find((o) => o.mix && o.type === 'reagensflaske' && !o.etikett); if (f && e.navn === 'flaske') return this.glass = f; } const g = this.nyttGlass(Math.max(mL, 60)); this.merk(`Laben har ikke noe som heter «${e.navn}», så det er brukt ${nytt(g)}.`); return g; }
    const ny = /^(?:en|et|ett|ei|nytt?|\d+\s*ml|\d+)\s/i.test(e.tekst) && !/^(?:en|et|ett) av\s/i.test(e.tekst), gammelt = !ny || !e.utstyr ? e.objekter?.find((o) => o.mix) ?? e.objekter?.[0] : undefined;
    if (gammelt) {
      // «Glasset» kan være flere: da brukes det det er plass i
      const na = (o: LabObject): LabObject => this.k.objekter.find((x) => x.id === o.id) ?? o, l = (e.objekter ?? []).filter((o) => o.mix).map(na), valg = l.find((o) => o.id === this.glass?.id && this.plass(o, mL)) ?? l.find((o) => this.plass(o, mL));
      if (valg || l.length < 2) return this.glass = valg ?? na(gammelt);
      this.merk(`Det er ikke plass til alt i ${iSetning(l[0], this.k)}, så det er tatt fram et større glass.`); return this.nyttGlass(mL);
    }
    const u = (e.utstyr ?? stopp(ikkeForstatt(e.tekst))) as NonNullable<Omtale['utstyr']>, a = lag.nyI(u, this.k), b = mL ? stortNok(a, mL) : { a }; if (b?.merk) this.merk(b.merk);
    if (!b) stopp(forStort(mL)); return this.glass = this.ny(b!.a.type === a.type ? b!.a : { ...b!.a, id: this.k.nyId(b!.a.type) });
  }
  /** Glasset man holder på med når setningen ikke sier hvor. */
  private iBruk(): LabObject | null { const v = this.k.valgt; return this.glass ?? (v?.mix && !/flaske/.test(v.type) ? v : lag.aktuelt(this.k, 'innhold', (o) => !/flaske/.test(o.type))); }

  /** Rammen «ha A i B». B er en ting på benken, et stoff som alt står i et glass, eller et nytt stoff som må fram først. */
  ha(hva: Omtale[], i: Omtale[], v: { ror?: boolean; nyttGlass?: boolean; minst?: number } = {}): LabObject {
    const stoffI = i.filter((x) => x.slag === 'stoff'), tingI = i.filter((x) => x.slag === 'ting' || x.slag === 'beholder'), pron = i.some((x) => x.slag === 'pron');
    const losI = tingI.filter((x) => x.slag === 'ting' && !kanFylles(x)); // «ha 5 mL aceton på en bit isopor»
    const framme = stoffI.map((x) => this.paaBenken(x)), nyI = stoffI.filter((_, n) => !framme[n]), alt = [...hva, ...i];
    const iVann = alt.some((x) => VANN.test(x.navn ?? '')) || alt.some((x) => lag.losemiddel(x.oppslag?.stoff)) && 'løsemiddel', kilder: { fra: LabObject; o: Omtale }[] = [], nye: Omtale[] = [], ting: Omtale[] = [...losI];
    for (const o of hva) {
      if (o.slag === 'ting') { if (o.utstyr && VERKTOY.test(o.utstyr.def.id) && !o.oppslag) continue; const x = o.objekter?.find((q) => q.mix); if (x && !kanLegges(o)) kilder.push({ fra: x, o }); else ting.push(o); continue; }
      if (o.slag !== 'stoff') continue;
      const fra = o.bestemt || o.av ? this.paaBenken(o) : null; if (fra && fra !== framme.find(Boolean)) kilder.push({ fra, o }); else if (o.oppslag?.slag !== 'sikkert' && o.utstyr) ting.push(o); else nye.push(o);
    }
    const maalTing = tingI.find((x) => !losI.includes(x)), ledig = maalTing ? this.ledig(maalTing) : Infinity;
    const forst = nyI.map((x) => this.passe(x, this.tolk(x, iVann), ledig)), sa = nye.map((x) => this.passe(x, this.tolk(x, iVann), ledig)), l = [...forst, ...sa], mL = l.reduce((s, t) => s + lag.romfang(t.reagens!), 0) + kilder.reduce((s, x) => s + this.volum(x), 0);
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
  /** Plassen i glasset som er nevnt, også når det ikke er tatt fram ennå. */
  private ledig(e: Omtale): number { const o = e.objekter?.find((x) => x.mix), u = e.utstyr; return o ? randvolum(o) - Math.max(0, this.k.innhold?.(o)?.mL ?? 0) : u?.def.profil ? randvolum(kommende({ a: 'ta-fram', type: u.def.id, id: 'proeve', storrelse: u.storrelse })) : Infinity; }
  /** «Oksygen i reagensrøret»: når laben velger mengden selv, velger den en som får plass i glasset. */
  private passe(o: Omtale, t: Tolkning, ledig: number): Tolkning {
    return o.mengde ? t : lag.passelig(o.les!, t, ledig, this.k);
  }
  private volum(x: { fra: LabObject; o: Omtale }): number { const inne = this.k.innhold?.(x.fra)?.mL ?? 0; if (!x.o.mengde) return inne; if (x.o.ubestemt) return Math.min(10, inne || 10); const r = this.k.kjemi.tolk(`${x.o.mengde} vann`).reagens; return r ? lag.romfang(r) : inne; }
  private tilVolum(o: Omtale): number { const r = this.k.kjemi.tolk(`${o.mengde} vann`).reagens; return r ? lag.romfang(r) : 100; }
  private plass(g: LabObject, mL: number): boolean { const inne = this.k.innhold?.(g); return randvolum(g) >= (inne ? Math.max(inne.mL, 0) + mL : mL); }
  /** En spiker, en elektrode eller noe annet som ikke er et stoff, ned i glasset. */
  private leggI(o: Omtale, g: LabObject): void {
    if (/^(?:lakmus|ph)papir$/.test(o.utstyr?.def.id ?? o.objekter?.[0]?.type ?? '')) { this.annet = true; this.inn(lag.test(o.tekst, { ...this.k, valgt: this.k.objekter.find((x) => x.id === g.id) ?? g }, 'dypp')!); this.glass = g; return; }
    this.annet = true; const x = o.objekter?.find((q) => q.id !== g.id && !this.H.some((a) => a.a === 'plasser' && a.id === q.id)); if (x) { this.gjor({ a: 'plasser', id: x.id, i: g.id }); this.T.push(`Sett ${iSetning(x, this.k)} i ${this.i(g)}`); return; }
    const u = o.utstyr ?? stopp(ikkeForstatt(o.tekst)); for (let n = 0; n < (u as NonNullable<Omtale['utstyr']>).antall; n++) { const a = lag.nyI(u as NonNullable<Omtale['utstyr']>, this.k); this.gjor(a, { a: 'plasser', id: a.id, i: g.id }); if (!n) this.T.push(`Sett ${iSetning(kommende(a), this.k)} i ${this.i(g)}`); }
  }

  // ---- grepene

  utfor(l: Ledd, siste: boolean, flereLedd: boolean): void {
    // «Jeg trur det er lurt å …»: innledningen har ikke noe å gjøre med grepet, men det sies likevel fra
    if (l.h === null && flereLedd && !this.H.length && l.del.some((x) => x.slag === 'ukjent') && l.del.every((x) => /^(?:ukjent|fyll|pron|konj|tegn|nekt)$/.test(x.slag)) && /^å$/i.test(this.S.ord[l.del.at(-1)!.til - 1] ?? '')) return this.merk(`Skjønte ikke «${l.del.filter((x) => x.slag === 'ukjent').map((x) => x.tekst).join(' ')}», så det er hoppet over.`);
    const r = roller(l, this.samlet.length > 0), hva = [...r.hva, ...r.med], stoff = hva.filter((x) => x.slag === 'stoff'), pron = r.hva.some((x) => x.slag === 'pron');
    for (const t of r.tillegg) this.merk(t.slag === 'eller' ? `Setningen gir et valg, og «${t.tekst}» er ikke brukt.` : `«${stor(t.tekst)}» må du passe på selv. Tida kan spoles fram.`);
    if (r.hvert) { if (this.hvert(r)) return; if (!this.k.objekter.some((o) => o.mix && !/flaske|trakt/.test(o.type)) || r.i.some((x) => x.utstyr && !x.objekter?.length)) return this.overlat(l); }
    const mal = l.h === 'lag' && flereLedd && !stoff.some((x) => x.oppslag?.slag === 'sikkert') && !r.i.length;
    if (mal && (r.ukjent.length || stoff.length)) { this.maalet([...r.ukjent, ...stoff].map((x) => x.navn ?? x.tekst).join(' ')); return; }
    if (l.h === 'lag' && r.med.some((x) => x.slag === 'stoff')) { // bare det som står foran «av» eller «med», er det som skal lages
      const av = l.del.findIndex((x) => x.slag === 'prep'), m = [...r.ukjent, ...r.hva.filter((x) => x.slag === 'stoff' && x.oppslag?.slag !== 'sikkert')].filter((x) => l.del.indexOf(x) < av); if (m.length) this.maalet(m.map((x) => x.navn ?? x.tekst).join(' ')); r.ukjent = r.ukjent.filter((x) => !m.includes(x));
    }
    this.ukjente(r, l);
    if (r.gjennom) return this.gjennom(r);
    // «Skyll kolben med litt sprit»: glasset skal bli rent, og ikke få noe i seg
    const skitten = l.verb && RENS.test(l.verb.tekst) && !r.i.length && r.hva.length === 1 && r.hva[0].slag === 'ting' ? r.hva[0] : undefined, kar = skitten?.objekter?.find((o) => o.mix);
    if (skitten && !kar && stoff.length) return this.overlat(l);
    if (kar) {
      const etterpaa = r.med.slice(1).filter((x) => x.slag === 'stoff' && !!x.mengde && !x.ubestemt), rens = r.med.filter((x) => !etterpaa.includes(x)), annet = rens.filter((x) => x.slag === 'stoff' && !VANN.test(x.navn ?? '')); for (const x of rens) x.rens = true; this.slipp(); this.annet = true; this.gjor({ a: 'tøm', id: kar.id }); this.T.push(`Tøm og skyll ${iSetning(kar, this.k)}`); if (annet.length) this.merk(`Glasset skylles med vann, så ${liste(annet.map((x) => `«${x.tekst}»`))} er ikke brukt.`); if (etterpaa.length) { this.glass = kar; this.ha(etterpaa, []); } return;
    }
    // «Sett tre reagensrør på benken» er å ta dem fram, og «hvis jeg tar syre og base, hva blir pH» er å blande dem
    const h = l.h === 'legg' && l.del.some((x) => /^(?:benken|bordet)$/i.test(x.tekst)) && r.hva.every((x) => x.slag === 'ting' && !x.objekter?.length) ? 'hent' : l.h === 'hent' && stoff.length > 1 && /^(?:hvis|når|om|viss|dersom)/i.test(this.S.del[0].tekst) ? 'bland' : l.h; if (h === 'hent' && l.h === 'legg') r.iBruk = false;
    switch (h) {
      case 'hent': case 'bruk': case null: {
        if (r.overlat) return this.overlat(l);
        if (/^vei/i.test(l.verb?.tekst ?? '') && pron && !stoff.length) { const s = this.samlet.splice(0); const g = s.length ? this.ha(s, [], { nyttGlass: true }) : this.glass; if (g) { this.inn(lag.vei('', { ...this.k, valgt: this.k.objekter.find((o) => o.id === g.id) ?? g })); this.glass = g; return; } }
        if (r.i.length || r.iBruk && hva.length) { const s = this.samlet.splice(0); this.ha([...s, ...hva], r.i, {}); return; }
        // Et glass er framme med en gang, og resten av setningen handler om det
        for (const o of hva.filter((x) => x.slag === 'ting' || x.slag === 'beholder')) {
          if (o.utstyr && o.utstyr.antall > 1 && !o.objekter?.length && !stoff.length) { for (let n = 0; n < o.utstyr.antall; n++) this.flere.push(this.ny(lag.nyI(o.utstyr, this.k)).id); this.annet = true; this.T.push(`Ta fram ${o.utstyr.antall} ${liten(o.utstyr.def.navn)}`); continue; }
          if (o.utstyr && VERKTOY.test(o.utstyr.def.id) && (!siste || stoff.length)) continue;
          if (o.slag === 'beholder' || kanFylles(o)) { if (stoff.length) { this.ha(stoff, [o]); return; } const f = o.slag === 'ting' ? this.maal(o, 0) : this.nyttGlass(60); this.annet = true; this.T.push(`Ta fram ${nytt(f)}`); } else this.samlet.push(o);
        }
        if (pron && !this.samlet.length && !stoff.length) return this.overlat(l);
        // «Først vann, så salt, og til slutt et egg» skal i samme glass, og det skal «2 deler olje og 1 del eddik» også
        const rekke = stoff.length > 1 && l.del.some((x) => /^i .*sam[em]/i.test(x.tekst)) || stoff.length > 1 && /^(?:mos|knus|smul|rasp|riv|mal)/i.test(l.verb?.tekst ?? '') && r.med.length > 0 || l.h === 'hent' && stoff.length > 1 && l.del.some((x) => ETTER.test(x.tekst)) || l.h === null && stoff.length > 1 && (r.med.length > 1 || r.hva.some((x) => x.slag === 'stoff') && r.med.some((x) => x.slag === 'stoff') || l.del.some((x) => /^(?:\+|pluss)$/i.test(x.tekst) || x.slag === 'fyll' && /^(?:så|først|deretter|til slutt|til sist)$/i.test(x.tekst)) || stoff.some((x) => /del(?:er)?$/.test(x.mengde ?? '')));
        if (rekke) { this.ha(stoff, [], { nyttGlass: true }); return; }
        this.samlet.push(...stoff); return;
      }
      case 'legg': case 'hell': case 'løs': case 'rør': case 'bland': case 'lag': case 'fortynn': return this.ned(l, r, hva, stoff, pron);
      case 'fyll': return this.fyll(l, r);
      case 'varm': case 'smelt': return this.varm(l, r, stoff);
      case 'kjøl': { const g = this.finnGlass({ ...r, i: r.i.filter((x) => x.slag !== 'ting' || x.objekter?.some((o) => o.mix)) }, stoff); // «i isbad» er ikke glasset
        if (!g) return this.overlat(l); return this.inn(lag.kjol('', { ...this.k, valgt: g })); }
      case 'tenn': return this.tenn(l, r, stoff, pron);
      case 'blås': {
        const x = [...this.samlet.splice(0), ...hva.filter((y) => y.slag === 'stoff' && y.oppslag?.stoff?.fase !== 'g'), ...r.i.filter((y) => y.slag === 'stoff')], g = (x.length ? this.paaBenken(x[0]) ?? this.ha(x, [], { nyttGlass: true }) : this.finnGlass(r, [])) ?? this.iBruk(); if (!g?.mix) return this.overlat(l); const t = this.k.kjemi.tolk('100 mL karbondioksid'); this.gjor({ a: 'tilsett', til: g.id, hva: t.reagens! }); this.glass = g; this.annet = true; this.T.push(`Blås pust (karbondioksid) ned i ${iSetning(g, this.k)}`); return; }
      case 'titrer': return this.titrer(l, r, stoff);
      case 'mål': {
        this.slipp(); if (!stoff.length && !r.i.some((x) => x.slag === 'stoff')) return this.overlat(l);
        const s = [...stoff, ...r.i.filter((x) => x.slag === 'stoff')], g = s.length === 1 && this.paaBenken(s[0]) || this.ha(s, [], { nyttGlass: true }); this.glass = g;
        const q = r.maal.map((x) => x.tekst).join(' '); return this.inn(lag.maal(lag.storrelse(q) ? q : 'pH', { ...this.k, valgt: g }) ?? lag.ukjent('Hva skal måles? Skriv for eksempel «mål pH».'));
      }
      default: {
        if (/^tøm/i.test(l.verb!.tekst) && stoff.length || /^(?:heng|slå|skift|velt|tipp|flytt)/i.test(l.verb!.tekst) && stoff.length + r.i.filter((x) => x.slag === 'stoff').length > 0) { this.ha([...this.samlet.splice(0), ...hva], r.i); return; }
        // «Rens mynten med eddik og salt» gjøres i et glass
        if (/^(?:rens|vask|puss|fukt)/i.test(l.verb!.tekst) && r.med.some((x) => x.slag === 'stoff') && r.hva.some((x) => x.slag === 'stoff')) { this.ha(r.hva, r.med.map((x) => x), { nyttGlass: true }); return; }
        if (/^dekant/i.test(l.verb!.tekst) && !hva.length) { const g = this.iBruk(); if (g) { const n = this.glass, ny = this.nyttGlass(50); this.glass = n ?? g; this.annet = true; this.gjor({ a: 'hell', fra: g.id, til: ny.id, dekanter: true }); this.T.push(`Hell væsken av ${iSetning(g, this.k)} over i ${nytt(ny)}`); this.glass = g; return; } }
        if (/^(?:smak|spis|drikk)/i.test(l.verb!.tekst) && this.H.length + this.samlet.length) { this.merk('Smak aldri på noe i en lab.'); return; }
        this.slipp(); return this.overlat(l);
      }
    }
  }
  /** «Hell vannet gjennom aktivt kull»: kullet røres ut i væsken og filtreres av. */
  private gjennom(r: Roller): void {
    const f = r.gjennom!, hva = [...this.samlet.splice(0), ...r.hva], g = this.ha([f], hva.length ? hva : [{ slag: 'pron', fra: 0, til: 0, tekst: 'den' }], { ror: true }); this.merk(`${stor(f.navn ?? f.tekst)} røres ut i væsken og filtreres av.`);
    this.inn(lag.filtrer('', { ...this.k, valgt: this.k.objekter.find((o) => o.id === g.id) ?? g })); this.glass = g;
  }
  /** Det som skal lages, når stoffene til det står i setningen: «lag vulkan med natron og eddik». */
  private maalet(t: string): void { const f = this.gammel(`forsøk ${t}`, this.k0); this.merk(f.slag === 'apne' ? `${f.tekst.replace(/^Åpne forsøket/, 'Se også forsøket')} i håndboka.` : `«${stor(t)}» lager du av stoffene som er funnet fram.`); }
  /** Ha i, løse, blande og fortynne. */
  private ned(l: Ledd, r: Roller, hva: Omtale[], stoff: Omtale[], pron: boolean): void {
    if (r.maal.some((x) => /^gass(?:en)?$/i.test(x.tekst) && !stoff.some((y) => y.fra < x.fra))) stopp('Hvilken gass? Skriv hva den heter og hvor mye, for eksempel «50 mL karbondioksid i 100 mL kalkvann».');
    if (r.ild) { // et salt farger flammen, og et metall eller papir brenner
      const x = [...this.samlet.splice(0), ...stoff]; if (x.length !== 1) return this.overlat(l); this.tolk(x[0]); const s = x[0].oppslag?.stoff;
      return this.inn(s?.fase === 's' && (s.klasse.includes('salt') || s.flammefarge) && !s.klasse.includes('metall') ? lag.test(`${x[0].mengde ? x[0].les : x[0].navn} i flammen`, this.k, 'hold')! : lag.brenn(x[0].les!, this.k));
    }
    // Spritbrenneren er noe å fylle, ikke noe å sette ned i glasset
    if (l.h !== 'løs' && stoff.length === 1 && !this.samlet.length && stoff[0].oppslag?.stoff?.fase === 'l' && r.i.some((x) => x.slag === 'ting' && /brenner/.test(x.utstyr?.def.id ?? x.objekter?.[0]?.type ?? ''))) { this.tolk(stoff[0]); return this.inn(lag.fyll(`spritbrenneren med ${stoff[0].les}`, this.k)); }
    // «… og hell det i kolben»: står det der alt, er det ikke mer å gjøre
    if (pron && this.glass && !stoff.length && r.i.length === 1 && r.i[0].slag === 'ting' && kanFylles(r.i[0]) && (l.h === 'hell' || l.h === 'legg') && this.fylt.length) {
      const fra = this.glass, til = this.maal(r.i[0], this.k.innhold?.(fra)?.mL ?? 0); if (til.id === fra.id) return;
      this.annet = true; this.gjor({ a: 'hell', fra: fra.id, til: til.id }); this.T.push(`Hell alt fra ${iSetning(fra, this.k)} i ${this.i(til)}`); return;
    }
    if (DRYPP.test(l.verb!.tekst)) hva = hva.map((x) => this.draaper(x));
    const rekke = l.del.some((x) => REKKE.test(x.tekst)) && stoff.length > 1;
    const ror = l.h === 'løs' || l.h === 'rør' || l.h === 'bland' || l.h === 'fortynn' || l.h === 'lag', medB = r.med.filter((x) => x.slag === 'stoff'), s = this.samlet.splice(0);
    if (r.overlat && !s.length) return this.overlat(l);
    if (l.h === 'lag' && medB.length) hva = [...r.hva.filter((x) => x.slag === 'stoff' && x.mengde && !x.ubestemt), ...r.med]; // «en saltlake av salt og vann»: det første er bare navnet på det som blir laget
    if (l.h === 'lag') hva = hva.filter((x) => !(x.slag === 'ting' && /løsning|blanding|væske/i.test(x.tekst)));
    if (!hva.some((x) => x.slag === 'stoff') && !s.length && !r.i.some((x) => x.slag === 'stoff')) {
      if (l.h === 'legg' && this.glass && !r.i.length && hva.length && hva.every((x) => x.slag === 'ting' && !kanFylles(x))) { this.ha(hva, []); return; }
      if (r.hva.length || r.i.length || r.med.length || !this.glass) { if (pron && !this.H.length) return this.overlat(l); if (!pron || r.i.length) return this.overlat(l); }
      if (ror && this.glass) { this.gjor({ a: 'rør', id: this.glass.id }); const f = this.fylt.at(-1); if (f?.mal.id === this.glass.id) f.ror = true; this.T.push('rør'); return; }
      if (!hva.length) return this.overlat(l);
    }
    if (r.til) { const V = this.tilVolum(r.til), n = [...s.splice(0), ...hva].filter((x) => x.slag === 'stoff' && !VANN.test(x.navn ?? '')), w = V - n.reduce((a, x) => a + lag.romfang(this.tolk(x).reagens!), 0); if (n.length && w > 0) { this.merk(`Fortynnet til ${mL(V)}: det er brukt ${mL(w)} vann.`); this.ha([...n, this.vann(w)], r.i, { nyttGlass: !r.i.length && !this.glass, ror: true }); return; } }
    if (r.like) { const n = hva.filter((x) => x.slag === 'stoff'); hva = n.map((x) => (x.mengde && !x.ubestemt ? x : { ...x, mengde: '50 mL', les: `50 mL ${x.les}` })); this.merk('Like deler: det er brukt 50 mL av hver.'); }
    const tingHva = hva.filter((x) => x.slag === 'ting' && x.objekter?.some((o) => o.mix) && !kanLegges(x)), iListe = [...r.i];
    if ((l.h === 'bland' || l.h === 'fortynn') && tingHva.length === 1 && !iListe.length) { iListe.push(tingHva[0]); hva = hva.filter((x) => x !== tingHva[0]); }
    const alt = [...s, ...hva.filter((x) => x.slag !== 'pron')];
    if (!alt.length) return this.overlat(l);
    const ett = alt.length === 1 && !iListe.length;
    if (ett && this.neste && (l.h === 'bland' || l.h === 'rør')) { this.samlet.push(...alt); this.vispes = true; return; } // «visp en eggehvite og ha den i bollen»
    if (l.h === 'løs' && ett && !this.iBruk()) { this.ha(alt, [this.vann(this.fylles ? 50 : 100)], { ror }); return; }
    if (l.h === 'legg' && !iListe.length && !r.iBruk && !this.iBruk() && !s.length) { this.samlet.push(...alt); return; }
    const visp = this.vispes; this.vispes = false; if (visp) { this.ha(alt, iListe, { ror: true }); return; }
    this.ha(alt, iListe, { ror: ror && (alt.length + iListe.length > 1 || l.h !== 'lag'), nyttGlass: !iListe.length && (rekke && !this.glass || l.h === 'bland' && alt.length > 1 || l.h === 'lag' || l.h === 'fortynn' || s.length > 0 && !this.glass) });
  }
  /** «Drypp saltsyre på …»: ti dråper når det ikke står hvor mange. */
  private draaper(x: Omtale): Omtale {
    // Man drypper ikke krystaller: her er det jodløsningen som menes
    if (x.oppslag?.stoff?.id === 'I2' && !/\d ?m?g\b/.test(x.mengde ?? '')) x = { ...x, navn: 'jodløsning', les: (x.les ?? '').replace(x.navn!, 'jodløsning') };
    const les = `10 dråper ${(x.les ?? '').replace(/^litt /, '')}`, v = x.oppslag?.slag === 'spor' ? x.oppslag.forslag?.[0] : undefined; if (x.slag !== 'stoff' || x.mengde && !x.ubestemt || !this.k.kjemi.tolk(v ? les.replace(x.navn!, v.via ?? v.stoff.navn) : les).reagens?.drops) return x;
    this.merk('Antall dråper var ikke oppgitt. Bruker 10.'); return { ...x, les, mengde: '10 dråper', ubestemt: false };
  }
  private vann(V = 100): Omtale { return { slag: 'stoff', fra: 0, til: 0, tekst: 'vann', navn: 'vann', les: `${mL(V)} vann`, mengde: mL(V), oppslag: { slag: 'sikkert', stoff: this.k.kjemi.stoff('H2O') } as Omtale['oppslag'] }; }
  private fyll(l: Ledd, r: Roller): void {
    const kar = r.hva.find((x) => x.slag === 'beholder') ?? r.i.find((x) => x.slag === 'beholder'), stoff = [...r.med, ...r.hva].filter((x) => x.slag === 'stoff');
    if (r.til && !this.glass && this.samlet.length) { // «vei opp 5,85 g koksalt og fyll opp til 1 liter»
      const V = this.tilVolum(r.til), s = this.samlet.splice(0), w = V - s.reduce((a, x) => a + (this.tolk(x).reagens ? lag.romfang(this.tolk(x).reagens!) : 0), 0); if (w <= 0) stopp(`Det er alt ${mL(V - w)}, så det går ikke å fylle opp til ${mL(V)}.`);
      this.merk(`Fylt opp til ${mL(V)}: det er brukt ${mL(w)} ${stoff[0]?.navn ?? 'vann'}.`); this.ha([...s, stoff[0] ? { ...stoff[0], mengde: mL(w), les: `${mL(w)} ${stoff[0].navn}` } : this.vann(w)], r.i.filter((x) => x.slag !== 'mengde'), { nyttGlass: !r.i.length, ror: true }); return;
    }
    if (r.til && this.glass) { // «fyll opp til 100 mL med vann»
      const V = this.tilVolum(r.til), w = V - (this.k.innhold?.(this.glass)?.mL ?? 0); if (w <= 0) stopp(`Det er alt ${mL(V - w)} i ${iSetning(this.glass, this.k)}.`);
      const x = stoff[0] ?? this.vann(w); this.ha([{ ...x, mengde: mL(w), les: `${mL(w)} ${x.navn}` }], []); return;
    }
    if (!kar || !stoff.length) { const ting = r.hva.find((x) => (x.slag === 'ting' || x.objekter?.length) && x !== stoff[0]); if (ting && r.med[0]?.slag === 'stoff' && !this.H.length) { this.tolk(r.med[0]); return this.inn(lag.fyll(`${ting.tekst} ${l.del.find((x) => FYLLGRAD.test(x.tekst))?.tekst ?? ''} ${r.til ? `til ${r.til.mengde}` : ''} med ${r.med[0].les}`.replace(/  +/g, ' '), this.k)); } return this.overlat(l); }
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
    // «La det koke, og 5 g salt»: «det» er det som står framme, og saltet skal oppi
    const det = nye.length && !s.length && !r.i.length && r.hva[0]?.slag === 'pron' ? this.iBruk() : null; if (det) { this.glass = det; this.ha(nye, [r.hva[0]]); nye.length = 0; }
    let g = det ? this.glass : nye.length ? null : this.finnGlass(r, [...s, ...stoff]) ?? (r.hva.every((x) => x.slag === 'pron') ? this.iBruk() : null); if (!g && !nye.length && !r.i.some((x) => x.slag === 'stoff')) return this.overlat(l);
    if (!g) {
      const L = [...nye, ...r.i.filter((x) => x.slag === 'stoff')].map((x) => this.tolk(x)), mL = L.reduce((n, t) => n + lag.romfang(t.reagens!), 0), hoy = L.length === 1 && L[0].stoff!.fase === 's' && (L[0].stoff!.smp ?? 0) > 250;
      if (mL > 1050) { // for stort for varmeplata: varmt vann rett fra kokeren
        const v = r.i.map((x) => (VANN.test(x.navn ?? '') ? { ...x, varme: '98 °C', les: `${x.mengde ?? '1 liter'} 98 °C ${x.navn}` } : x)), n = nye.map((x) => (VANN.test(x.navn ?? '') ? { ...x, varme: '98 °C', les: `${x.mengde ?? '1 liter'} 98 °C ${x.navn}` } : x)); this.merk('Så mye får ikke plass på varmeplata, så vannet er kokt på forhånd og helt i et stort kar.'); this.ha(n, v, { nyttGlass: true }); return;
      }
      if (hoy) this.glass = this.ny({ a: 'ta-fram', type: 'digel', id: this.k.nyId('digel') });
      g = this.ha(nye, hoy ? [{ slag: 'pron', fra: 0, til: 0, tekst: 'den' }] : r.i, { nyttGlass: true });
    }
    // Et tomt glass som er nevnt ved navn, er det som skal varmes, ikke det som har noe i seg
    const nevnt = [...r.hva, ...r.i].find((x) => x.slag === 'ting' && x.objekter?.[0]?.id === g!.id);
    this.glass = g; this.inn(lag.varm(nevnt && !lag.fullt(g, this.k) ? `${iSetning(g, this.k)} ${til}`.trim() : til, { ...this.k, valgt: this.k.objekter.find((o) => o.id === g!.id) ?? g }, kok));
  }
  private tenn(l: Ledd, r: Roller, stoff: Omtale[], pron: boolean): void {
    const s = [...this.samlet.splice(0), ...stoff].filter((x) => x.slag === 'stoff'), framme = s.length === 1 ? this.paaBenken({ ...s[0], bestemt: true }) : null, g = framme ?? (!s.length ? this.glass : null);
    if (g?.mix) { this.gjor({ a: 'tenn', id: g.id }); this.annet = true; this.T.push(`${this.T.length ? 't' : 'T'}enn på innholdet i ${iSetning(g, this.k)}`); return; }
    if (s.length === 1) { this.tolk(s[0]); return this.inn(lag.brenn(s[0].les!, this.k)); }
    if (s.length) { const x = this.ha(s, [], { nyttGlass: true }); this.gjor({ a: 'tenn', id: x.id }); this.annet = true; this.T.push('tenn på'); return; }
    void pron; void r; this.overlat(l);
  }
  /** Syra i en kolbe og basen i en byrette over den. */
  private titrer(l: Ledd, r: Roller, stoff: Omtale[]): void {
    const prove = r.hva.find((x) => x.slag === 'stoff'), titrant = r.med.find((x) => x.slag === 'stoff');
    // Prøven og indikatoren er alt i glasset: «ha 10 mL saltsyre i kolben … og titrer med NaOH»
    const g = !prove && titrant && this.fylt.length && !this.k.objekter.some((o) => o.type === 'byrette') ? this.glass : null; if (g) {
      const t = this.tolk(titrant!.mengde ? titrant! : { ...titrant!, mengde: '50 mL', les: `50 mL ${titrant!.les}` }), by = this.ny({ a: 'ta-fram', type: 'byrette', id: this.k.nyId('byrette') });
      this.gjor({ a: 'tilsett', til: by.id, hva: t.reagens! }, { a: 'plasser', id: g.id, i: by.id }); this.glass = g; this.annet = true; this.T.push(`Sett ${this.i(g)} under en byrette med ${navn(t)}`); this.merk('Skriv «titrer til omslag» når du er klar.'); return;
    }
    if (!prove || !titrant || this.k.objekter.some((o) => o.type === 'byrette')) return stoff.length && !this.k.objekter.some((o) => o.type === 'byrette') ? stopp('Titrering trenger to løsninger. Skriv for eksempel «titrer 25 mL eddik med 0,1 M NaOH».') : this.overlat(l);
    const a = this.tolk(prove), b = this.tolk(titrant.mengde ? titrant : { ...titrant, mengde: '50 mL', les: `50 mL ${titrant.les}` });
    const kolbe = this.ny({ a: 'ta-fram', type: 'erlenmeyerkolbe', id: this.k.nyId('erlenmeyerkolbe'), storrelse: '250' }); this.gjor({ a: 'tilsett', til: kolbe.id, hva: a.reagens! });
    const byrette = this.ny({ a: 'ta-fram', type: 'byrette', id: this.k.nyId('byrette') }); this.gjor({ a: 'tilsett', til: byrette.id, hva: b.reagens! }, { a: 'plasser', id: kolbe.id, i: byrette.id });
    this.glass = kolbe; this.annet = true; this.T.push(`Ha ${navn(a)} i en kolbe under en byrette med ${navn(b)}`); this.merk('Ha i en indikator, for eksempel «3 dråper fenolftalein», og skriv så «titrer til omslag».');
  }
  /** «4 dråper indikator i hvert glass». */
  private hvert(r: Roller): boolean {
    if (r.i.some((x) => x.slag === 'stoff')) stopp('Ta ett glass om gangen, for eksempel «2 g jern i 20 mL saltsyre».');
    const t = r.i.find((x) => x.objekter?.length || x.utstyr), type = t && !/glass(?:ene|et)?$/i.test(t.tekst) ? t.utstyr?.def.id : undefined, glass = this.k.objekter.filter((o) => o.mix && !/flaske|trakt/.test(o.type) && (this.flere.length ? this.flere.includes(o.id) : !type || o.type === type)), stoff = [...this.samlet.splice(0), ...r.hva].filter((x) => x.slag === 'stoff');
    if (!glass.length || !stoff.length) return false;
    const l = stoff.map((x) => this.tolk(x)); this.annet = true; this.gjor(...glass.flatMap((g) => l.map((x): Action => ({ a: 'tilsett', til: g.id, hva: x.reagens! })))); this.T.push(`Ha ${liste(l.map(navn))} i hvert av de ${glass.length} glassene`); return true;
  }
  /** Ord som ikke ble forstått. Står ordet der stoffet skulle stått, må det spørres; ellers gjøres resten, og det sies fra. */
  private ukjente(r: Roller, l: Ledd): void {
    if (r.ukjent.some((x) => x.navn === 'flere glass')) stopp('Ta ett glass om gangen, for eksempel «5 g salt i beger 1» og så «5 g salt i beger 2».');
    if (!r.ukjent.length) return; const navnpaa = r.ukjent.map((x) => x.tekst).join(' '), n = l.del.findIndex((x) => x === r.ukjent[0]), foran = l.del.slice(0, n).findLast((x) => x.slag !== 'fyll'), stoff = [...r.hva, ...r.med, ...r.i].some((x) => x.slag === 'stoff' || x.slag === 'ting' && l.h !== null);
    // Et stoff laben kjenner, men ikke har, forklares før et ukjent ord
    const savnet = this.alle.find((x) => x.oppslag?.slag !== 'sikkert' && x.oppslag?.beskjed); if (savnet && l.del.includes(savnet)) this.tolk(savnet);
    // «Jeg trenger syre»: et ord for mange stoffer
    const mange = r.ukjent.find((x) => x.klasse); if (mange) { const q = klasse(mange.tekst)!, i = l.del.indexOf(mange), harMengde = l.del[i - 1]?.slag === 'mengde'; stopp(q.sporsmaal, harMengde ? q.mente.map((x) => x.replace(/^[\d,]+ (?:mL|g|cm|dråper) (?:[\d,]+ M )?/, '')) : q.mente, mange.tekst); }
    if (r.ukjent.every((x) => x.slag === 'mengde')) return void stopp(`Hva skal det være ${r.ukjent[0].mengde ?? navnpaa} av? Skriv stoffet også, for eksempel «${/\d/.test(r.ukjent[0].mengde ?? '') ? r.ukjent[0].mengde : '50 mL'} vann».`);
    if (!stoff || /^(?:mengde|prep|eller)$/.test(foran?.slag ?? '') || !foran && (l.verb || l.del[n + 1]?.prep === 'i') || r.ukjent.length > 1) {
      // Laben vet hva stoffet er, men ikke hva resten betyr: da er stoffet et ferdig forslag
      const kjente = this.alle.filter((x) => x.oppslag?.slag === 'sikkert' && !x.maalord), l = kjente.filter((x) => x.mengde || kjente.length === 1 && !VANN.test(x.navn ?? '')).map((x) => x.les!); if (l.length) stopp(`Fant ikke «${navnpaa}» i laben. Mente du ${liste(l.map((x) => `«${x}»`))}?`, [l.join(' og ')], '');
      return void stopp(ikkeForstatt(navnpaa));
    }
    this.merk(`Skjønte ikke «${navnpaa}», så det er hoppet over.`);
  }
  /** Det setningstolken ikke har en egen ramme for, leses av mønstrene i kommandotolk.ts. */
  private overlat(l: Ledd): void {
    for (const x of [...l.del, ...(l.verb ? [l.verb] : [])]) this.S.overlatt!.add(x);
    const del = [...(l.verb ? [l.verb] : []), ...l.del], fra = Math.min(...del.map((x) => x.fra)), til = Math.max(...del.map((x) => x.til)), t = this.S.ord.slice(fra, til).join(' ').replace(/(?:\s*[,;.]|\s+(?:og|så|samt))+$/i, '').replace(/^(?:og|så)\s+/i, '');
    this.inn(this.gammel(t, this.glass ? { ...this.k, sist: this.k.objekter.find((o) => o.id === this.glass!.id) ?? this.k.sist } : this.k));
  }
  private inn(c: Kommando): void {
    if (c.slag === 'ukjent' || (c.slag === 'styring' || c.slag === 'apne') && (this.H.length + this.samlet.length > 0 || this.flereLedd)) throw new Avbrutt(c.slag === 'ukjent' ? c : lag.ukjent('Skriv det siste for seg selv, etter at resten er gjort.'));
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
const mL = (V: number): string => `${String(+V.toFixed(2)).replace('.', ',')} mL`;
const lest = (s: string): number => +s.replace(',', '.') || 1;
const navn = (t: Tolkning): string => `${mengdeTekst(t.reagens!)} ${t.stoff!.navn}`;
const nytt = (o: LabObject): string => { const d = definisjon(o.type), s = d.storrelser?.find((x) => x.id === o.storrelse); return `et ${s?.mL && d.storrelser!.length > 1 ? `${s.mL} mL ` : ''}${liten(d.navn)}`.replace(/^et (?=.*(?:kolbe|flaske|digel|skål|byrette|trakt|sylinder)$)/, 'en '); };
const medMerk = (l: Tolkning[], M: string[]): Tolkning[] => (M.length ? l.map((t, i) => (i === l.length - 1 ? { ...t, advarsel: [t.advarsel, ...M].filter(Boolean).join(' ') } : t)) : l);
const kanFylles = (o: Omtale): boolean => o.slag === 'beholder' || !!o.objekter?.some((x) => x.mix) || !!o.utstyr && (!!o.utstyr.def.profil || o.utstyr.def.kapasitet !== undefined);
/** Ting man legger i et glass i stedet for å helle fra. */
const kanLegges = (o: Omtale): boolean => !!o.utstyr && !kanFylles({ ...o, objekter: undefined });
/** Sier hvilket ord det gjelder, med eksempler som passer uansett hva resten av setningen handler om. */
export const ikkeForstatt = (ord: string): string => `Fant ikke «${ord.replace(/[\s,]+\d[\d.,]*\s*\p{L}{1,6}$/u, '')}» i laben. Skriv et stoff med mengde, for eksempel «50 mL eddik», eller «kjemikalier» for å se alt som finnes.`;

/** Et sted eller et formål utenfor laben er lest, men endrer ikke det som gjøres. */
export const sagtLost = (x: Omtale): string => x.beskjed ?? `«${x.tekst}» har ingen betydning her.`;
const eller = (l: string[]): string => l.map((x) => `«${x}»`).join(', ').replace(/, ([^,]*)$/, ' eller $1');
/** «2 plugger sukker»: det samme antallet i vanlige mål som passer til stoffet. */
function maalforslag(o: Omtale, k: TolkKontekst['kjemi']): string[] {
  const n = /^(\S+)\s/.exec(o.mengde ?? '')?.[1] ?? '1', navn = o.navn ?? '', mange = !/^(?:en|et|ei|ett|1)$/i.test(n), maal = mange ? ['spatler', 'teskjeer', 'stykker', 'dl'] : ['spatel', 'teskje', 'bit', 'dl'];
  return maal.map((x) => `${/^ett?$/i.test(n) ? 'en' : n} ${x} ${navn}`).filter((x) => !!k.tolk(x).reagens).slice(0, 3);
}

/** Svaret på setningen, eller null når den ikke har noe å gjøre med stoffer og ting. */
export function tolkRamme(S: Setning, k: TolkKontekst, gammel: Gammel): Kommando | null {
  S.overlatt = new Set(); const l = leddene(S), u = new Utforer(S, k, gammel); if (!l.length) return null; u.flereLedd = l.length > 1;
  try {
    l.forEach((x, i) => {
      // Alt stoff er på plass, og bare en prøve til slutt kan ikke gjøres nå: da gjøres resten, og svaret sier hva som gjenstår
      u.fylles = l.slice(i + 1).some((y) => y.h === 'fyll'); const n = l[i + 1], r = n && PUTTER.has(n.h) ? roller(n, true) : null; u.neste = !!r && r.hva.some((y) => y.slag === 'pron') && !r.hva.some((y) => y.slag === 'stoff') && r.i.some((y) => y.slag === 'ting' || y.slag === 'beholder');
      const tilbake = u.merke(); try { u.utfor(x, i === l.length - 1, l.length > 1); } catch (e) { tilbake(); if (!(e instanceof Avbrutt) || e.svar.slag !== 'ukjent' || !i || !u.H.length || (x.h === 'mål' || x.h === 'annet' ? x.del.some((y) => y.slag === 'stoff' && y.mengde) : x.del.some((y) => y.slag === 'stoff'))) throw e; u.merk(`«${stor([x.verb!, ...x.del].filter((y) => y.slag !== 'tegn').map((y) => y.tekst).join(' '))}» er ikke gjort. Skriv det for seg selv når resten er klart.`); }
    });
    for (const x of S.del) if (x.slag === 'løst') u.merk(sagtLost(x)); if (S.byttet) u.M.push(S.byttet); return u.svar(); } catch (e) { if (e instanceof Avbrutt) return e.svar; throw e; }
}

// ---------------------------------------------------------------- kontrollen

/** Alle stoffene et svar tar fram eller tilsetter. */
export const reagenser = (c: Kommando): Reagens[] => {
  const l = c.handlinger.flatMap((a) => (a.a === 'tilsett' ? [a.hva] : a.a === 'ta-fram' ? a.innhold ?? [] : [])); return l.length || c.slag !== 'tilsett' ? l : (c.flere ?? [c.tolkning]).flatMap((t) => (t.reagens ? [t.reagens] : []));
};
const nar = (a: number | undefined, b: number | undefined): boolean => a === b || a !== undefined && b !== undefined && Math.abs(a - b) <= Math.abs(b) * 0.02 + 1e-6;
const HANDLINGER: Partial<Record<Handling, RegExp>> = { tenn: /"a":"tenn"/, rør: /"a":"r(?:ør|ist)"|elmotor|magnet|"felt":"ror|omroring/i, varm: /"felt":"varme"|"a":"tenn"|"hvor":"flamme"|"T":\d{2}|glasskar/, smelt: /"felt":"varme"|"a":"tenn"|"hvor":"flamme"/, blås: /CO2/ };
/** Kjente ord som ikke er noe å gjøre noe med. */
const BARE_SAGT = /^(?:rosa|fiolett|lilla|mørkt?|benken|bordet|stoff(?:et|er|ene)?|kjemikalier|utstyr|glødende|brennende|forsøk(?:et)?|eksperiment(?:et)?|grader|celsius|basisk|surt?|koking|koker|omrøring(?:en)?|mye|skjer|hva|hvor|hvorfor|hvordan|hvilke[nt]?|pluss|minus)$/i;
/** Det setningen sier som svaret ikke gjør noe med. Tom liste når alt er med. */
export function tapt(S: Setning, c: Kommando, k: TolkKontekst): Omtale[] {
  if (c.slag === 'ukjent' || c.slag === 'styring' || c.slag === 'apne') return [];
  const R = reagenser(c), brukt = new Set<Reagens>(), spor = JSON.stringify(c.handlinger) + (c.slag === 'velg' ? c.objekt.id : '') + (c.slag === 'utstyr' ? c.def.id : ''), sagt = `${c.slag === 'handling' ? `${c.tekst} ${c.merk ?? ''}` : ''}${c.slag === 'velg' ? c.svar ?? '' : ''}${c.slag === 'tilsett' ? (c.flere ?? [c.tolkning]).map((t) => t.advarsel ?? '').join(' ') : ''}`.toLowerCase();
  const ut: Omtale[] = []; let uten = false, eller = false, lager = false, drypp = false, ned = false;
  const paaFlaske = new Set(c.handlinger.flatMap((a) => (a.a === 'ta-fram' && a.type === 'reagensflaske' ? a.innhold ?? [] : [])));
  const flasker = c.slag === 'tilsett' && !c.handlinger.length, nye = c.handlinger.flatMap((a) => (a.a === 'ta-fram' && a.type === 'reagensflaske' ? [a.id] : []));
  const foran = (n: number, d: 1 | -1): Omtale | undefined => { for (let i = n + d; S.del[i]; i += d) if (S.del[i].slag !== 'fyll') return S.del[i]; return undefined; };
  const nevnt = (id: ObjId): boolean => spor.includes(`"${id}"`) || spor === `[]${id}`;
  const glass = new Set(c.handlinger.flatMap((a) => ((a.a === 'tilsett' || a.a === 'hell') ? [a.til] : [])));
  S.del.forEach((e, n) => {
    if (e.annen && glass.size < 2) { ut.push(e); return; }
    if (e.slag === 'nekt' && !(/^ikk?j?e$/i.test(e.tekst) && /^(?:kan|kunne|vil|ville|skal)$/i.test(S.del[n - 1]?.tekst ?? '')) || e.prep === 'uten') { uten = true; return; } if (e.slag === 'tegn' || e.slag === 'prep' || e.slag === 'handling' || e.slag === 'fyll' && BARE.test(e.tekst)) uten = false;
    if (e.slag === 'eller') { eller = true; return; }
    // «Spe på med vann til 100 ml»: mønstrene leser ikke at mengden er det glasset skal fylles til
    if (e.slag === 'mengde' && !S.overlatt && /^(?:opp )?til$/i.test(S.del[n - 1]?.tekst ?? '') && S.del.some((x) => x.h === 'fyll')) { ut.push(e); return; }
    // «Brus med mentos» og «først vann, deretter salt» skal i samme glass
    if (flasker && R.length > 1 && (e.prep === 'med' && foran(n, -1)?.slag === 'stoff' && foran(n, 1)?.slag === 'stoff' || e.slag === 'fyll' && ETTER.test(e.tekst) && n > 0)) { ut.push(e); return; }
    // «Legg et egg i et glass eddik» er ikke to flasker, og man tenner ikke på det som står i en lukket flaske
    if (e.prep === 'i') { const f = foran(n, 1), b = foran(n, -1); if (flasker && f && (/^(?:stoff|beholder)$/.test(f.slag) && (R.length > 1 || b?.slag === 'handling') || f.slag === 'ting' && !VERKTOY.test(f.utstyr?.def.id ?? ''))) ut.push(e); return; }
    if (e.slag === 'kjent') { if (S.overlatt && !S.overlatt.has(e) && !BARE_SAGT.test(e.tekst)) ut.push(e); return; }
    if (e.slag === 'maal') { if (/^gass(?:en)?$/i.test(e.tekst) && !S.overlatt?.has(e) && S.del.some((x) => PUTTER.has(x.h ?? null)) && !S.del.some((x) => x.h === 'mål' || x.h === 'annet')) { ut.push(e); return; } if (ILD.test(e.tekst) && S.del[n - 1]?.prep === 'i' && !/"hvor":"flamme"|"a":"tenn"|"felt":"varme"/.test(spor)) ut.push(e); return; }
    if (e.slag === 'handling') { if (e.h === 'fyll' && !S.overlatt && S.del.slice(0, n).some((x) => x.h === 'løs')) { ut.push(e); return; } ned = PUTTER.has(e.h!); lager = e.h === 'lag'; if ((e.h === 'bland' || e.h === 'løs') && flasker && R.length > 1) ut.push(e); drypp = DRYPP.test(e.tekst); const re = HANDLINGER[e.h!]; if (re && !re.test(spor) && !(c.slag === 'velg') || /^(?:rør|bland|løs)$/.test(e.h!) && c.handlinger.some((a) => a.a === 'rør' && nye.includes(a.id)) || e.h === 'tenn' && (c.handlinger.some((a) => a.a === 'tenn' && nye.includes(a.id)) || nye.length > 0 && !/"hvor":"flamme"/.test(spor) && !S.del.some((x) => x.slag === 'ting' && /brenner/i.test(x.tekst)))) ut.push(e); return; }
    // Uten et eneste kjent stoff eller en kjent ting er det mønstrene som har skjønt hele setningen: «erlemeyerkolbe», «start elektrolysen»
    if (e.slag === 'ukjent' && !S.overlatt && !S.del.some((x) => x.slag === 'stoff' || x.slag === 'ting') && !/^(?:mengde|konj|tegn)$/.test(foran(n, -1)?.slag ?? '')) return;
    if (e.slag === 'løst') { if (!sagt.includes(sagtLost(e).toLowerCase())) ut.push(e); return; }
    if (e.slag === 'ukjent' && !/^(?:hvert|hver|alle)$/i.test(e.tekst) || e.slag === 'tillegg' || e.slag === 'beholder') { if (!sagt.includes((e.navn ?? e.tekst).toLowerCase())) ut.push(e); return; }
    if (e.slag === 'ting') { if (S.overlatt?.has(e) || e.utstyr?.def.id === 'bunsenbrenner' && spor.includes('"alkoholbrenner"')) return; const u = e.utstyr; if (u && u.antall > 1 && kanFylles(e) && !e.objekter?.length && c.slag !== 'utstyr' && c.handlinger.filter((a) => a.a === 'ta-fram' && a.type === u.def.id).length < u.antall || !(e.objekter ?? []).some((o) => nevnt(o.id)) && !(u && (spor.includes(`"${u.def.id}"`) || spor.includes(`[]${u.def.id}`) || VERKTOY.test(u.def.id) || sagt.includes(u.def.navn.toLowerCase()) || k.objekter.some((o) => o.type === u.def.id && nevnt(o.id)))) && !(lager && /løsning|blanding/i.test(e.tekst))) ut.push(e); return; }
    if (e.slag !== 'stoff' || e.rens) return; if (uten) { if (R.some((r) => e.oppslag?.stoff && sammeStoff(r.sub, e.oppslag.stoff.id))) ut.push(e); return; } if (eller) { eller = false; return; }
    if (!e.mengde && foran(n, 1)?.prep === 'av' && S.del.slice(n + 2).find((x) => x.slag !== 'fyll' && x.slag !== 'prep')?.slag === 'stoff') return; // «saften av 2 lime»
    if (drypp && e.oppslag?.stoff?.id === 'I2' && R.some((x) => /^jodlosning/.test(x.sub))) { drypp = false; return; } // man drypper løsningen, ikke krystallene
    const id = e.oppslag?.stoff?.id, lest = e.oppslag?.slag === 'sikkert' ? k.kjemi.tolk(e.les!) : undefined, t = lest?.reagens, id2 = t?.sub ?? lest?.stoff?.id, finn = (...l: (string | undefined)[]) => R.find((x) => !brukt.has(x) && l.some((y) => y !== undefined && sammeStoff(x.sub, y)));
    // Uten mengde velger laben selv om det er stoffet eller løsningen av det: «saltvann», «jod i vann»
    const r = finn(id, id2) ?? (id && !t && R.length ? finn(...[false, true].map((v) => lag.medMengde(e.les!, k, v).reagens?.sub)) : undefined);
    if (r) {
      if (lager && !e.mengde && /^(?:med|av)$/.test(foran(n, 1)?.prep ?? '')) { ut.push(e); return; } // «lag en badebombe med natron og sitronsyre»: badebomben er det som skal bli til
      // «20 mL av kobbersulfaten»: den står framme og skal helles derfra
      if (e.bestemt && !e.styrke && (e.av || !e.mengde) && !VANN.test(e.navn ?? '') && !flasker && glassMed(k, id, e.navn).length && !c.handlinger.some((a) => (a.a === 'hell' || a.a === 'pipetter')) && foran(n, -1)?.prep !== 'i') ut.push(e);
      // «ta en bit brød og drypp jod på»: jodet skal oppi, ikke stå i en flaske
      if (/^overskudd/i.test(e.mengde ?? '') && !sagt.includes('overskudd')) ut.push(e);
      brukt.add(r); if (ned && paaFlaske.has(r)) { ut.push(e); return; } const dr = drypp && (!e.mengde || e.ubestemt); drypp = false;
      if (dr && ((r.mL ?? 0) > 2 || r.g !== undefined) || t && e.mengde && !e.ubestemt && !/bit|stykke|klump/.test(e.mengde) && !(nar(r.mL, t.mL) && nar(r.g, t.g) && nar(r.drops, t.drops) && nar(r.mol, t.mol)) || t && e.styrke && !(nar(r.M, t.M) && nar(r.pst, t.pst)) || t && e.varme && !(nar(r.T, t.T) || (r.T ?? 0) >= 90)) ut.push(e);
      return;
    }
    // Uten mengde kan det være noe som alt står på benken, eller utstyr med samme navn
    const framme = VANN.test(e.navn ?? '') ? k.objekter.filter((o) => o.mix && nevnt(o.id) && (!o.etikett || !c.handlinger.some((a) => a.a === 'tilsett' && a.til === o.id))) : glassMed(k, id, e.navn).filter((o) => nevnt(o.id));
    if (framme.length && (!e.mengde || e.av || e.ubestemt || c.handlinger.some((a) => (a.a === 'hell' || a.a === 'pipetter') && framme.some((o) => o.id === a.fra)))) return;
    // En frukt er noe å stikke elektroder i. «Hell peroksid på potet» handler om poteten som stoff
    if ((e.objekter ?? []).some((o) => nevnt(o.id)) || e.utstyr && spor.includes(`"${e.utstyr.def.id}"`) && !(e.utstyr.def.id === 'frukt' && ned && R.length)) return;
    if (lager && !e.mengde && S.del.slice(n + 1).some((x) => x.slag === 'stoff')) return; // navnet på det som blir laget
    if (e.oppslag?.slag !== 'sikkert' && sagt.includes((e.navn ?? '').toLowerCase())) return;
    ut.push(e);
  });
  return ut;
}

type TaFram = Extract<Action, { a: 'ta-fram' }>;
const forStort = (mL: number): string => `Det største karet i laben rommer 3 liter, og dette blir ${String(+(mL / 1000).toFixed(1)).replace('.', ',')} liter. Skriv en mindre mengde, for eksempel «2 liter vann».`;
/** Det samme utstyret i en størrelse som rommer så mye, ellers et begerglass eller et stort kar. null: laben har ikke noe så stort. */
function stortNok(a: TaFram, mL: number): { a: TaFram; merk?: string } | null {
  const o = kommende(a), rom = randvolum(o); if (mL <= rom) return { a };
  const d = definisjon(a.type), storre = d.storrelser?.filter((s) => s.mL).sort((x, y) => x.mL! - y.mL!).find((s) => randvolum({ ...o, storrelse: s.id }) >= mL * 1.1), beger = lag.storNok(mL * 1.1, [100, 250, 400, 600, 1000]);
  if (!storre && mL > 3000) return null;
  const til = storre ? { type: a.type, storrelse: storre.id } : beger ? { type: 'begerglass', storrelse: beger } : { type: 'glasskar', storrelse: '3000' };
  return { a: { ...a, ...til }, ...(til.type !== a.type || a.storrelse ? { merk: `${stor(nytt(o))} rommer bare ${Math.round(rom)} mL, så det er brukt ${nytt({ ...o, ...til })}.` } : {}) };
}
/** Et tomt glass på benken eller et nytt som rommer så mye. */
function glassTil(k: TolkKontekst, mL: number): { mal: LabObject } | { a: TaFram } {
  if (mL <= 1050) { const g = lag.blandeglass(k, mL); return g.mal ? { mal: g.mal } : { a: lag.nyI(g.nytt!, k) }; }
  return { a: { a: 'ta-fram', type: 'glasskar', id: k.nyId('glasskar'), storrelse: '3000' } };
}
/** Sørger for at glassene er store nok. Et nytt glass byttes med et større. Er det ikke plass i et som alt står der, brukes et annet, og det sies fra. */
export function storeNok(c: Kommando, k: TolkKontekst, S: Setning): Kommando {
  if (c.slag !== 'tilsett' && c.slag !== 'handling' || !c.handlinger.some((a) => a.a === 'tilsett')) return c;
  const V = new Map<ObjId, number>(); for (const a of c.handlinger) if (a.a === 'tilsett' && a.hva.sub !== 'CO2') { const s = k.kjemi.stoff(a.hva.sub); if (s?.fase !== 'g') V.set(a.til, (V.get(a.til) ?? 0) + (a.hva.mL ?? (a.hva.drops ?? 0) * 0.05)); }
  let ut = c; const M: string[] = [];
  for (const [id, mL] of V) {
    const a = ut.handlinger.find((x) => x.a === 'ta-fram' && x.id === id) as TaFram | undefined, o = a ? kommende(a) : k.objekter.find((x) => x.id === id); if (!o) continue;
    const sum = mL + (a ? 0 : k.innhold?.(o)?.mL ?? 0); if (!o.mix || sum <= randvolum(o)) continue;
    if (a) {
      const b = stortNok(a, sum); if (!b) return lag.ukjent(forStort(sum)); if (b.merk) M.push(b.merk);
      ut = { ...ut, handlinger: ut.handlinger.map((x) => (x === a ? b.a : x)), ...(ut.slag === 'tilsett' ? { nyttMal: { def: definisjon(b.a.type), storrelse: b.a.storrelse } } : {}) } as typeof c; continue;
    }
    // Er nettopp dette glasset nevnt eller valgt, er det det som skal brukes
    const nevnt = k.valgt?.id === id || S.del.some((e) => (e.objekter ?? []).filter((x) => x.mix).length === 1 && e.objekter![0].id === id);
    if (nevnt || ut.slag !== 'tilsett' || ut.handlinger.some((x) => x.a !== 'tilsett' && x.a !== 'rør')) { M.push(`${stor(iSetning(o, k))} rommer bare ${Math.round(randvolum(o))} mL, så noe renner over.`); continue; }
    if (mL > 3000) return lag.ukjent(forStort(mL));
    const g = glassTil(k, mL), nyId = 'a' in g ? g.a.id : g.mal.id; M.push(`Det er ikke plass til alt i ${iSetning(o, k)}, så det er brukt ${'a' in g ? nytt(kommende(g.a)) : iSetning(g.mal, k)}.`);
    const { mal: _, nyttMal: __, ...rest } = ut; ut = { ...rest, mal: 'a' in g ? null : g.mal, ...('a' in g ? { nyttMal: { def: definisjon(g.a.type), storrelse: g.a.storrelse } } : {}), handlinger: [...('a' in g ? [g.a] : []), ...ut.handlinger.map((x) => (x.a === 'tilsett' ? { ...x, til: nyId } : x.a === 'rør' ? { ...x, id: nyId } : x))] } as typeof c;
  }
  return M.length ? sagtMed(ut, M.join(' ')) : ut;
}
/** Legger en beskjed til svaret, der skrivefeltet viser den. */
export function sagtMed(c: Kommando, merk: string): Kommando {
  if (!merk) return c;
  if (c.slag === 'handling') return { ...c, merk: [c.merk, merk].filter(Boolean).join(' ') };
  if (c.slag === 'tilsett') { const l = medMerk(c.flere ?? [c.tolkning], [merk]); return { ...c, tolkning: l[0], ...(c.flere ? { flere: l } : {}) }; }
  if (c.slag === 'velg' && c.svar) return { ...c, svar: `${c.svar} ${merk}` };
  if (c.slag === 'utstyr') return { slag: 'handling', tekst: `Ta fram ${c.antall > 1 ? `${c.antall} ` : ''}${liten(c.def.navn)}`, merk, handlinger: c.handlinger };
  return c;
}
