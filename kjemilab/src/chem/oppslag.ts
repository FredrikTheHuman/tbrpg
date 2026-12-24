/**
 * Hva et skrevet ord betyr. Ett oppslag for hele laben, med tre mulige svar:
 *  sikkert  Ordet står i registeret, eller er en regelmessig skrivemåte av noe som står der: bøyning, særskriving, z for s, nynorsk, engelsk, eldre navn.
 *  spor     En sannsynlig skrivefeil, eller et ord for flere ting. `forslag` har ett til tre stoffer.
 *  ukjent   Alt annet. At ordet høres likt ut, eller er starten eller slutten av et navn, er aldri nok.
 */
import type { Form, Substance } from './types.ts';
import { GRUNNSTOFF } from './elements.ts';
import { atomer, tolkFormel } from './formula.ts';
import { ligner, nestenSavnet, savnet, savnetFormel } from './ikke-i-skapet.ts';
import { annetStoff, byttKation, erAnion, erSalt, erVelformet, KATION, STAMME, VANLIG_ION } from './navneregler.ts';
import { LEDD, ORDLISTE } from './ordliste.ts';
import { avstand, biter, erGruppe, formelnokkel, maske, normaliser, postene, type Post, type Treff } from './search.ts';
import { strukturnokkel } from './struktur.ts';

export interface Oppslag {
  slag: 'sikkert' | 'spor' | 'ukjent';
  stoff?: Substance;
  /** Navnet som traff, når det ikke er hovednavnet. */
  via?: string;
  /** Lest med en skrivefeil. Det skal alltid sies fra om. */
  rettet?: boolean;
  /** Ordet dekker flere ting, som «brus». Ellers er et spørsmål en mulig skrivefeil. */
  flertydig?: boolean;
  form?: Form;
  som?: 'losning' | 'gass' | 'ren';
  /** spor: det som kan være ment. sikkert: andre stoffer med samme navn. */
  forslag: Treff[];
  /** ukjent: et stoff laben kjenner, men ikke har. `beskjed` sier hvorfor, og `isteden` er det nærmeste som finnes. */
  beskjed?: string;
  isteden?: Treff[];
  /** sikkert: laben har ikke akkurat dette, og stoffet er det som ligner mest. Skal alltid sies. */
  obs?: string;
}

/** Endelser som sier hvilken form et fast stoff har: 'magnesiumbånd', 'sinkpulver'. */
export const FORMORD: [RegExp, Form][] = [
  [/(?:(?:fil)?spon|filspån)(?:en|er|a)?$/, 'spon'], [/(?<![kgb])ull(?:en)?$/, 'fiber'], [/(?:bånd|baand)(?:et)?$/, 'band'], [/(?:tråd(?:er|en)?|spiral(?:er|en)?)$/, 'trad'], [/spik(?:er|re|rer|eren)$/, 'spiker'], [/fol(?:ie|je)(?:n|r|t|biter)?$|^blad(?:gull|sølv)$/, 'folie'], [/(?:blikk|plate)(?:n|r|t|biter)?$/, 'plate'],
  [/strim(?:mel|ler)$/, 'strimmel'], [/(?:stang|stenger|stav(?:er)?|elektroder?)$/, 'stang'], [/(?:pulver(?:et)?|støv(?:et)?|pulverisert)$/, 'pulver'], [/(?:granulat(?:er|et)?|korn|granuler(?:t|te)|perler|pellets)$/, 'granulat'],
  [/krystall(?:er|en)?$/, 'krystaller'], [/klump(?:er|en)?$/, 'klump'], [/bit(?:er|en)?$/, 'biter'],
];
/** Bånd, tråd og plater lages av metall og plast. «Saltstang» er en kjeks. */
const HALVFABRIKAT = new Set<Form>(['spon', 'fiber', 'band', 'trad', 'spiker', 'folie', 'plate', 'strimmel', 'stang']);

// ---------------------------------------------------------------- registeret, slått opp på navn og formel

interface Rad { p: Post; n: string; /** slik det står i registeret, med små bokstaver */ raa: string; /** står bare som synonym, som oftest er engelsk */ engelsk: boolean; /** med samme bokstav for samme lyd: z og s, c og k */ k: string; /** uten doble bokstaver */ d: string; vis: string; via?: string; vekt: number; kort: 0 | 1 | 2; /** «MAP», «Lys»: må skrives med store bokstaver når det også er et vanlig ord */ forkortet: boolean; maske: number }
interface Register { navn: Map<string, Rad[]>; klang: Map<string, Rad[]>; ord: Map<string, Rad[]>; formel: Map<string, Rad[]>; liten: Map<string, Rad[]>; tall: Map<string, Rad[]>; struktur: Map<string, Rad[]>; sum: Map<string, Rad[]>; synlige: Rad[]; /** Navn på stoffer som ikke står på hylla, men som laben har. */ skjulte: Rad[]; /** maske og lengde for hver av de synlige, tett i minnet: nesten alle avvises på dem */ masker: Int32Array; lengder: Uint8Array }

/** De regelmessige forskjellene mellom norsk, engelsk og eldre skrivemåte. Doble konsonanter og byttede vokaler er skrivefeil. */
const klang = (n: string): string => n.replace(/ph/g, 'f').replace(/th/g, 't').replace(/ch|ck/g, 'k').replace(/qu/g, 'kv').replace(/c(?=[eiy])/g, 's').replace(/[cq]/g, 'k').replace(/z/g, 's').replace(/x/g, 'ks').replace(/w/g, 'v');
const enkle = (n: string): string => n.replace(/(.)\1+/g, '$1');
const ordnokkel = (t: string): string => { const l = t.toLowerCase().replace(/\((?![ivx,]+\))[^)]*\)/g, ' ').replace(/\(([ivx,]+)\)/g, ' $1 ').split(/[\s/–-]+/).map(normaliser).filter(Boolean); return l.length > 1 ? l.sort().join('|') : ''; };
/** Bokstaver og tall som står alene i navnet: vitamin C er ikke vitamin D, og o-xylen ikke p-xylen. */
const alene = (t: string): string => (t.toLowerCase().match(/(?<![a-zæøå\d])[a-zæøå\d](?![a-zæøå\d])/g) ?? []).sort().join('');
/** 'Ca(OH)2' → 'CaOH', så «CaOH2» og «CaOH» finner fram. */
const utenTall = (f: string): string => f.replace(/·[\d.]*H2O$/, '').replace(/[\d()[\]]/g, '');
/** Antall av hvert grunnstoff, uansett rekkefølge i formelen. */
const sumnokkel = (f: string): string => { try { const a = atomer(f); return Object.keys(a).length > 1 ? Object.keys(a).sort().map((e) => e + a[e]).join('') : ''; } catch { return ''; } };
/** «ca(ocl)2» uten store bokstaver: alle måtene å lese grunnstoffene på som gir et stoff i registeret. */
function medStoreBokstaver(f: string, sum: Map<string, Rad[]>): Rad[] {
  const ut = new Set<Rad>(); let n = 0;
  const les = (i: number, foran: string): void => {
    if (n > 200) return; if (i >= f.length) { n++; const t = tolkFormel(foran); if (t && Object.keys(t.atomer).length > 2) for (const x of sum.get(sumnokkel(foran)) ?? []) if (!x.p.s.klasse.includes('organisk')) ut.add(x); return; }
    if (!/[a-z]/.test(f[i])) return les(i + 1, foran + f[i]);
    for (const l of [1, 2]) { const s = f[i].toUpperCase() + f.slice(i + 1, i + l); if (s.length === l && /^[A-Z][a-z]?$/.test(s) && SYMBOLER.has(s)) les(i + l, foran + s); }
  };
  les(0, ''); return [...ut];
}
const SYMBOLER = new Set(GRUNNSTOFF.map((g) => g.symbol));
const FORMELAKTIG = /^[A-Z([][A-Za-z0-9()·.[\]=,-]*$/;

function lagRegister(): Register {
  const r: Register = { navn: new Map(), klang: new Map(), ord: new Map(), formel: new Map(), liten: new Map(), tall: new Map(), struktur: new Map(), sum: new Map(), synlige: [], skjulte: [], masker: new Int32Array(), lengder: new Uint8Array() };
  const legg = (m: Map<string, Rad[]>, k: string, x: Rad) => { if (!k) return; const l = m.get(k); if (!l) m.set(k, [x]); else if (!l.some((y) => y.p === x.p)) l.push(x); };
  const hydrater = new Set(postene().filter((p) => p.utenVann !== p.formel).map((p) => p.utenVann));
  for (const p of postene()) {
    const s = p.s, eget = s.blanding && s.trivial[0] && /[\d(]/.test(s.navn) ? s.trivial[0] : s.navn, polymer = s.klasse.includes('polymer');
    const rad = (n: string, vekt: number, via?: string, kort: 0 | 1 | 2 = 0): Rad => ({ p, n, k: klang(n), d: enkle(klang(n)), raa: (vekt === 20 ? s.id : via ?? s.navn).toLowerCase().replace(/\s+\([^)]*\)$/, ''), engelsk: vekt === 26, vis: eget, via, vekt: vekt + p.pop, kort, forkortet: !!via && /^[A-Z][A-Za-z]{0,2}$/.test(via), maske: maske(klang(n)) });
    for (const k of p.nokler) {
      if (k.id || (k.vis && FORMELAKTIG.test(k.vis) && /\d/.test(k.vis) && tolkFormel(formelnokkel(k.vis)))) continue; // formler slås opp for seg: Co(OH)2 er ikke (COOH)2
      const x = rad(k.n, k.w, k.vis, k.kort ?? 0); if (k.vis && k.w !== 26) x.vis = k.vis; else if (!k.vis && !k.kort && !s.blanding) x.vis = s.navn;
      const lik = k.w === 26 && !s.blanding ? s.trivial.find((t) => normaliser(t).slice(0, 5) === k.n.slice(0, 5)) : undefined; // «acetone» vises som aceton, ikke som propanon
      if (lik) x.vis = lik; else if (!s.blanding && (k.w === 26 || k.w === 20)) x.vis = s.trivial[0] && /^\(|\d,\d|^.{30}/.test(s.navn) ? s.trivial[0] : s.navn;
      legg(r.navn, x.n, x); if (!x.forkortet) legg(r.klang, x.k, x); legg(r.ord, ordnokkel(k.vis ?? s.navn), x);
      if (s.paaHylla && !x.forkortet && x.n.length > 2 && !(k.vis && FORMELAKTIG.test(k.vis) && /\d/.test(k.vis))) r.synlige.push(x);
      else if (!s.paaHylla && !x.forkortet && !x.engelsk && x.n.length > 7 && !/\d/.test(x.n)) r.skjulte.push(x);
    }
    const formel = (t: string, vekt: number, kort: 0 | 1 = 0) => { const x = rad(t.toLowerCase(), vekt, p.pen, kort); legg(r.formel, t, x); legg(r.liten, t.toLowerCase(), x); legg(r.tall, utenTall(t), x); const g = strukturnokkel(t); if (g) legg(r.struktur, g, x); if (/[[\]]/.test(t)) legg(r.formel, t.replace(/[[\]]/g, ''), x); if (!kort) legg(r.sum, sumnokkel(t), x); };
    // C4H8O2 sier ikke hvilket organisk stoff det er, så sumformelen teller som et eldre navn
    if (p.formel && !polymer) { formel(p.formel, s.klasse.includes('organisk') && !hydrater.has(p.formel) && /^C\d*H\d*(?:[A-GI-Z][a-z]?\d*)*$/.test(p.formel) && !/C.*C(?![a-z])/.test(p.formel) ? 30 : 100); if (p.utenVann !== p.formel) formel(p.utenVann, 60, 1); }
    if (/^\[?[A-Z(]/.test(s.id) && !/[a-zæøå]{3}/.test(s.id)) formel(formelnokkel(s.id), 100);
    for (const t of [...s.trivial, ...s.synonymer]) if (FORMELAKTIG.test(t) && /\d|[A-Z].*[A-Z]/.test(t) && tolkFormel(t)) formel(formelnokkel(t), 30);
  }
  for (const m of [r.navn, r.klang, r.ord, r.formel, r.liten, r.tall, r.struktur, r.sum]) for (const l of m.values()) l.sort((a, b) => +b.p.s.paaHylla - +a.p.s.paaHylla || b.vekt - a.vekt);
  r.masker = Int32Array.from(r.synlige, (x) => x.maske); r.lengder = Uint8Array.from(r.synlige, (x) => Math.min(255, x.k.length));
  return r;
}
let felles: Register | null = null;
const register = (): Register => (felles ??= lagRegister());

/** Stoff med samme formel når krystallvannet er trukket fra, regnes som ett når laben spør. */
const familie = (p: Post): string => (p.utenVann && !p.s.klasse.includes('organisk') && !p.s.klasse.includes('polymer') ? p.utenVann : p.s.id);
const treff = (x: Rad, poeng = 1000): Treff => ({ stoff: x.p.s, ...(normaliser(x.vis) !== normaliser(x.p.s.navn) ? { via: x.vis } : {}), poeng: poeng + x.vekt, likhet: poeng });
function ulike(l: Rad[]): Rad[] { const sett = new Set<string>(); return l.filter((x) => { const f = familie(x.p); if (sett.has(f)) return false; sett.add(f); return true; }); }

type Svar = Oppslag | null;
const ukjent = (): Oppslag => ({ slag: 'ukjent', forslag: [] });
const spor = (l: Rad[], flertydig = false): Oppslag => ({ slag: 'spor', forslag: ulike(l).slice(0, 3).map((x) => treff(x, 700)), ...(flertydig ? { flertydig } : {}) });
const erVanlig = (q: string): boolean => ORDLISTE.has(q.toLowerCase());
/** Det beste av stoffene som deler et navn. Er navnet bare en forkorting som passer på flere, må laben spørre: «blyoksid» er tre ulike stoffer. */
function velg(l: Rad[] | undefined, q: string): Svar {
  if (!l) return null;
  // Et vanlig ord må være skrevet akkurat som navnet: «klør» er ikke klor, «lys» ikke Lys, og «slag» ikke engelsk for slagg.
  const vanlig = erVanlig(q), k = vanlig ? l.filter((x) => (x.forkortet ? x.via === q : x.raa === q.toLowerCase()) && !x.engelsk) : l; if (!k.length) return null;
  const synlig = k[0].p.s.paaHylla, m = k.filter((x) => x.p.s.paaHylla === synlig);
  if (m[0].kort === 2) { const u = ulike(m.filter((x) => x.kort === 2)); if (u.length > 1) return spor(u, true); }
  // Indikatorer og reagenser finnes både som pulver og ferdig løsning med samme navn. Løsningen er den vanlige.
  const x = m[0].p.s.fase === 's' && !m[0].p.s.blanding && m.find((y) => y.p.s.blanding?.per === 'L' && y.vekt - y.p.pop > 60 - 25) || m[0];
  return { slag: 'sikkert', stoff: x.p.s, via: x.via, forslag: k.filter((y) => y !== x).map((y) => treff(y)) };
}

// ---------------------------------------------------------------- ord for flere ting

const SPOR: [RegExp, string[]][] = [
  [/^(?:lett)?brus(?:en)?$/, ['cola', 'sitronbrus', 'mineralvann']], [/^(?:matfarger?|konditorfarger?)$/, ['rød matfarge', 'blå matfarge', 'gul matfarge']],
  [/^(?:p?h?-?buffer(?:løsning)?(?:er)?)$/, ['buffer pH 4', 'buffer pH 7', 'buffer pH 10']], [/^saft(?:en)?$/, ['rødkålsaft', 'sitronsaft', 'solbærsaft']], [/^(?:juice|jus)(?:en)?$/, ['appelsinjuice', 'eplejuice']],
  [/^(?:oljer?|oljen|(?:plante|vegetabilsk )olje)$/, ['solsikkeolje', 'rapsolje', 'olivenolje']], [/^vin(?:en)?$/, ['rødvin', 'hvitvin']], [/^blodlutsalt$|^kaliumheksacyanoferrat$/, ['rødt blodlutsalt', 'gult blodlutsalt']],
  [/^vitamin(?:er|et|ene|pille[rn]?|tilskudd)?$/, ['C-vitamin', 'vitamin A', 'vitamin E']], [/^(?:nitrøse? gass(?:er|ene)?|nitrogenoksid(?:er|ene)|nox)$/, ['nitrogenmonoksid', 'nitrogendioksid']],
  [/^rengjøringsmid(?:del|ler)$/, ['oppvaskmiddel', 'salmi', 'skurekrem']], [/^(?:ammoniumfosfat|ammoniumfosfater)$/, ['diammoniumhydrogenfosfat', 'ammoniumdihydrogenfosfat']], [/^(?:kunstig )?søtstoff(?:er|et)?$/, ['aspartam', 'sakkarin', 'sukralose']], [/^fehlings? (?:i og ii|1 og 2)$/, ['Fehlings reagens', 'Fehling I', 'Fehling II']],
];

// ---------------------------------------------------------------- regelmessige skrivemåter

/** Uten bestemt form og flertall: 'saltsyra', 'jodet', 'sukkeret', 'kloriden' → grunnform. */
const BOYNING: [RegExp, string][] = [[/a$/, 'e'], [/a$/, ''], [/en$/, ''], [/en$/, 'e'], [/et$/, ''], [/et$/, 'e'], [/ene$/, ''], [/ene$/, 'e'], [/er$/, ''], [/er$/, 'e'], [/(?<=s[ay])lta$/, 'lt'], [/(?<=.syr)$/, 'e'], [/(?<=[aeo])n$/, ''], [/(?<=e)r$/, ''], [/e$/, ''], [/(?<=[^s]{5})s$/, '']];
/** Entall av navn som står i flertall i registeret: «rødkålblad». */
const FLERTALL: [RegExp, string][] = [[/(?<=.{6})$/, 'er'], [/(?<=.{6})$/, 'e']];
const S = '(?<![a-zæøå])', E = '(?![a-zæøå])';
const METALLNAVN = 'natrium|natron|kalium|kali|litium|kalsium|kalk|magnesium|magnesia|barium|baryt|strontium|ammonium|ammoniakk|sølv|kobber|jern|sink|bly|tinn|aluminium|mangan|nikkel|kobolt|kvikksølv';
const GRUNN: Record<string, string> = { natron: 'natrium', kali: 'kalium', kalk: 'kalsium', magnesia: 'magnesium', baryt: 'barium', ammoniakk: 'ammonium' };
/** «Vann fra Nordsjøen» er sjøvann. Innsjøer, og fjordene som er innsjøer, er ferskvann. */
export const FRA_SJOEN = '(?:salt)?vann(?:et)?\\s+fra\\s+(?!inn|rands|tyri|steins)(?:\\S*(?:havet|fjorden|sjøen|sundet)|strand(?:a|en)|havna|kysten|skagerrak|kattegat)';
const SUR: Record<string, string> = { svovel: 'sulfat', salpeter: 'nitrat', kull: 'karbonat', salt: 'klorid', fosfor: 'fosfat', eddik: 'acetat', krom: 'kromat', oksal: 'oksalat' };
const FORSTELEDD: Record<string, string> = { kupri: 'kobber(II)', kupro: 'kobber(I)', ferri: 'jern(III)', ferro: 'jern(II)', stanni: 'tinn(IV)', stanno: 'tinn(II)', merkuri: 'kvikksølv(II)', merkuro: 'kvikksølv(I)', mangano: 'mangan(II)', plumbo: 'bly(II)', kromi: 'krom(III)', kobalto: 'kobolt(II)' };
const ENGELSK: Record<string, string> = { eisen: 'jern', silber: 'sølv', sodium: 'natrium', potassium: 'kalium', calcium: 'kalsium', copper: 'kobber', cupric: 'kobber(II)', cuprous: 'kobber(I)', iron: 'jern', ferric: 'jern(III)', ferrous: 'jern(II)', lead: 'bly', silver: 'sølv', tin: 'tinn', stannous: 'tinn(II)', stannic: 'tinn(IV)', zinc: 'sink', mercury: 'kvikksølv', mercuric: 'kvikksølv(II)', manganese: 'mangan', cobalt: 'kobolt', nickel: 'nikkel', chromium: 'krom', aluminum: 'aluminium', lithium: 'litium', gold: 'gull', bismuth: 'vismut', cadmium: 'kadmium', carbon: 'karbon', sulfur: 'svovel', sulphur: 'svovel', oxygen: 'oksygen', phosphorus: 'fosfor', magnesium: 'magnesium', barium: 'barium', strontium: 'strontium', ammonium: 'ammonium', hydrogen: 'hydrogen', nitrogen: 'nitrogen', water: 'vann', chlorine: 'klor', bromine: 'brom', iodine: 'jod', fluorine: 'fluor', solution: 'løsning', powder: 'pulver', metal: '', gas: 'gass', wire: 'tråd', ribbon: 'bånd', foil: 'folie', anhydrous: 'vannfri', filings: 'spon', turnings: 'spon', shavings: 'spon', granules: 'granulat', dust: 'pulver', crystals: 'krystaller' };
const OVERSETT: [RegExp, string | ((...m: string[]) => string)][] = [
  // Systematiske navn: tallet foran i stedet for inne i navnet («1,2-etandiol», «9-oktadekensyre»), greske bokstaver og orto, meta og para helt ut
  [new RegExp(`(^|-|\\s)(\\d+(?:,\\d+)*)-((?:syklo)?${STAMME}(?:an|a(?=di|tri))?|benzen)-?((?:di|tri|tetra)?(?:(?:en|yn)(?:syre|al|ol)?|ol|on|al|amin|tiol|syre|karboksylsyre))(?=-|$)`, 'g'), '$1$3-$2-$4'],
  [/^(?:alfa|beta|[αβ])-?(?=[dl]-)/, ''], [/(^|[^a-zæøå])(o|m|p)(?:rto|eta|ara)-/g, '$1$2-'], [/^orto(?=[a-z]{4})(?!fosf|bor|kisel|silik)/, 'o-'], [/^anhydr(?:isk|ert|øs[et]?|øst)\s+/, 'vannfritt '],
  // nynorsk, svensk, dansk og eldre norsk
  [/\((l{1,3})\)/g, (_, l) => `(${'i'.repeat(l.length)})`], [/(?<=.)oppløsning/g, 'løsning'], [/va(?:s|nn)s?stoff/g, 'hydrogen'], [/kvelstoff/g, 'nitrogen'], [/surstoff/g, 'oksygen'], [/(?<=[a-zæøå]{3}|\s)gas$/, 'gass'], [/^(?:mat|kokke)salt$/, 'bordsalt'], [/^jodsalt$/, 'jodert salt'], [/^spiritus$/, 'sprit'], [/^(tiosulfat|glutamat)$/, 'natrium$1'], [/^(?:permanganat|kaliumperm)$/, 'kaliumpermanganat'], [/^van$/, 'vann'], [/^(?:kjøkken|husholdnings)-?(?=klorin|eddik|sprit)/, ''], [/svømmebasseng/g, 'basseng'],
  // Hvor vannet er hentet, sier hva som er i det, og en tepose med svart te er fortsatt en tepose
  [new RegExp(`^${FRA_SJOEN}$`), 'sjøvann'], [/^vann(?:et)?\s+fra\s+(?:krana|kranen|springen|vasken)$/, 'springvann'], [/^(tepose[r]?)\s+(?:med\s+)?(?:[a-zæøå]+\s+)?te$/, '$1'],
  // «Vitamin C-tablett» og «vitamin-c tablett» er tabletten, og «Omo Color» er Omo
  [/^vitamin[\s-]?([a-e]\d*)[\s-]?(tablett(?:er|en)?|brus\S*)$/, '$1-vitamin$2'], [/^(omo|blenda|ariel|milo|zalo|jif|sun|finish|klorin)\s+(?:colou?r|kulørt|white|hvitt|sensitive|ultra|original|ull|aktiv|lemon|sitron|all in (?:one|1))$/, '$1'],
  // Renhetsgraden på flasken, og eldre eller utskrevne måter å si det samme på
  [/\s+(?:p\.\s?a\.?|pro anal\S*|puriss\.?|purum)$/, ''], [/hyposulfitt?/, 'tiosulfat'], [/^o-(?=[a-zæøå]+benz(?:osyre|aldehyd)$)/, '2-'], [/^m-(?=[a-zæøå]+benz(?:osyre|aldehyd)$)/, '3-'], [/^n-(?=(?:prop|but|pent|heks|hept|okt)yl(?:klorid|bromid|jodid|alkohol)$)/, ''], [/(?<=gluk|frukt|galakt|rib)o(?:pyran|furan)ose/, 'ose'],
  // Hva varen brukes til: «kjeleavkalker», «skyllemiddel til oppvaskmaskin»
  [/^[a-zæøå]{3,}-?(?=(?:avkalker|kalkfjerner)$)/, ''], [/^(?:skyllemiddel|glans\S*)\s+(?:til|for|i)\s+oppvaskmaskin(?:en|a)?$/, 'glansemiddel'], [/^(?:tablett(?:er)?|såpe|pulver|middel|vaskemiddel|oppvaskmiddel)\s+(?:til|for|i)\s+oppvaskmaskin(?:en|a)?$/, 'oppvasktablett'], [/^(?:såpe|pulver|middel|vaskemiddel)\s+(?:til|for|i)\s+(?:vaskemaskin(?:en|a)?|klesvask(?:en)?)$/, 'vaskepulver'], [/jus(?:en)?$/, 'juice'], [/^(?:blått|blåe?|vannholdig) kobbersulfat(?:et)?$/, 'kobbersulfat-pentahydrat'], [/^(?:hvitt|hvite|glødet|glødede) kobbersulfat(?:et)?$/, 'vannfritt kobbersulfat'], [/^ammoniumhydroksid$/, 'ammoniakk løsning'], [/cyanido(?=ferrat|kobaltat)/g, 'cyano'],
  [/(?<=[a-zæøå]{4})(blå|gul|rød|grønn)$/, (_, f) => ({ blå: 'blått', gul: 'gult', rød: 'rødt', grønn: 'grønt' })[f]!], [/ko?u?ll?stoff/g, 'karbon'], [/kopp?ar|kobar|kopper|kupfer/g, 'kobber'], [/ättik/g, 'eddik'], [/jarn|jærn/g, 'jern'], [/sylv/g, 'sølv'], [/svavel/g, 'svovel'], [/(?:vatn|vatten|vass|vand)(?=et?$|a$|$|\s)/g, 'vann'], [/mjøl(?!k)/g, 'mel'], [/kveite/g, 'hvete'], [/mjølk|mjelk|mælk/g, 'melk'], [new RegExp(`${S}kvit`, 'g'), 'hvit'], [new RegExp(`${S}raud`, 'g'), 'rød'], [/sukar/g, 'sukker'], [/(opp)?løysing/g, 'løsning'], [/fløyte/g, 'fløte'],
  [/(?:ks|x)yd/g, 'ksid'], [/(sulf|nitr|hypoklor|fosf)it(?=$|\s)/g, '$1itt'],
  [new RegExp(`${S}(dobbelt)?(svovel|salpeter|kull|salt|fosfor|eddik|krom|oksal)sur(?:t|e)? (${METALLNAVN})${E}`, 'g'), (_, d, syre, m) => `${GRUNN[m] ?? m}${d ? 'hydrogen' : ''}${SUR[syre]}`],
  [new RegExp(`^(klor|brom|jod|fluor|cyan)-?(${METALLNAVN})$`), (_, h, m) => `${GRUNN[m] ?? m}${h}id`],
  [/^(kupri|kupro|ferri|ferro|stanni|stanno|merkuri|merkuro|mangano|plumbo|kromi|kobalto)-?(?=[a-z]+(?:id|at|itt)(?:$|-))/, (_, f) => FORSTELEDD[f]], [/kobalt/g, 'kobolt'], [/aluminum/g, 'aluminium'],
  [/(?<=[a-zæøå])bi(?=karbonat|sulfat|sulfitt)/g, 'hydrogen'], [/(?:meta|pyro)(?:bi)?sulfitt/g, 'disulfitt'], [/^(?:fluorhydrogen|hydrofluor)syre$/, 'flussyre'], [/acetoksy/g, 'acetyloksy'], [/(?<=-\d(?:,\d)+-)(di|tri)karboksylsyre$/, '$1syre'], [/^mono(?=(?:etylen|propylen)glykol$)/, ''],
  // Eldre navn på salter av syrer med flere protoner
  [/monohydrogen/g, 'hydrogen'], [/^(?=(?:kalium|ammonium)hydrogenfosfat$)/, 'di'], [/orto(?=fosf)/g, ''], [/^surt (natrium|kalium|ammonium|kalsium)(?=karbonat|sulfat|sulfitt)/, '$1hydrogen'], [/^nøytralt (?=(?:natrium|kalium|ammonium|kalsium)(?:karbonat|sulfat|sulfitt)$)/, ''], [/^primært (natrium|kalium|ammonium)fosfat$/, '$1dihydrogenfosfat'], [/^sekundært (natrium|kalium|ammonium)fosfat$/, 'di$1hydrogenfosfat'], [/^tertiært (?=(?:natrium|kalium)fosfat$)/, ''], [/^(?:hvete|ris|tapioka|erte|bygg)stivelse$/, 'stivelse'],
  // Oksidasjonstallet med bokstaver: «jern tre nitrat», «mangan fire oksid»
  [/^([a-zæøå]{3,})[\s-]+(en|ett|to|tre|fire|fem|seks|sju|syv)[\s-]+(?=[a-zæøå]+$)/, (h, m, t) => (symbol.has(klang(normaliser(m))) ? `${m}(${ROMER[({ en: 1, ett: 1, to: 2, tre: 3, fire: 4, fem: 5, seks: 6 } as Record<string, number>)[t] ?? 7]})` : h)],
  [/^(mono|di|tri|tetra)-(?=(?:natrium|kalium|litium|ammonium|kalsium|magnesium|jern|kobber|sølv)-?[a-z])/, '$1'], [new RegExp(`^((?:mono|di|tri|tetra)?(?:${METALLNAVN}))-(?=[a-z]{4})`), '$1'],
  [/^(klor|brom|jod|fluor|cyan)-?hydrogen$/, 'hydrogen$1id'],
  // Alkoholer med eldre navn: «2-propylalkohol», «normalpropanol»
  [/^(\d)-(prop|but|pent|heks)ylalkohol$/, '$2an-$1-ol'], [/^normal-?(?=(?:prop|but|pent|heks|hept|okt)(?:an|yl))/, 'n-'],
  // To kationer i navnet: ladningen gir tallet, så «dinatriumkarbonat» er natriumkarbonat. For fosfat er det tallet som sier hvilket salt det er
  [/^di-?(?=(?:natrium|kalium|litium|ammonium)(?:karbonat|sulfat|sulfitt|sulfid|oksid|peroksid|kromat|dikromat|oksalat|tiosulfat|silikat|tetraborat)$)/, ''], [/^di-?(?=(?:natrium|kalium|ammonium)fosfat$)(\w+?)fosfat$/, 'di$1hydrogenfosfat'], [/^mono-?(natrium|kalium|ammonium)fosfat$/, '$1dihydrogenfosfat'], [/^tri-?(?=(?:natrium|kalium)fosfat$)/, ''],
  [/^(kalsium|magnesium|barium|strontium|sink)di(?=(?:hydroksid|nitrat|acetat)$)/, '$1'], [/^(aluminium)tri(?=(?:hydroksid|nitrat|acetat)$)/, '$1'], [/^(kobber|jern|mangan|nikkel|kobolt|bly)di(?=(?:hydroksid|nitrat|acetat)$)/, '$1(II)'], [/^(jern|krom)tri(?=(?:hydroksid|nitrat|acetat)$)/, '$1(III)'],
  [/^(?:dehydrert|avvannet)\s+/, 'vannfritt '], [/^(.+?)\s+uten (?:krystall)?vann$/, 'vannfritt $1'], [/^(?:aqua|aq)\.?\s*dest(?:illata)?\.?$|^dest\.?\s?vann$/, 'destillert vann'], [/^alumium/, 'aluminium'], [/^(?:kull|karbon)stift$/, 'kullstav'], [/rodanid/g, 'tiocyanat'], [/persulfat/g, 'peroksodisulfat'], [/^(?:klorhydrogen|hydroklor)syre$/, 'saltsyre'],
];
/** Oksidasjonstall som bare kan være ett, og derfor ikke hører hjemme i navnet: sink(II)klorid. */
const FAST_TALL = /(litium|natrium|kalium|solv|ammonium)1|(sink|kalsium|magnesium|barium|strontium|kadmium)2|(aluminium)3/;

const oversatt = new Map<string, string>();
/** Husker svaret: de samme ordene slås opp mange ganger mens en setning leses. */
const oversett = (l: string): string => { let t = oversatt.get(l); if (t === undefined) { if (oversatt.size > 4000) oversatt.clear(); oversatt.set(l, t = oversettOrd(l)); } return t; };
const oversettOrd = (l: string): string => {
  let t = l; for (const [re, til] of OVERSETT) t = t.replace(re, til as string);
  const o = t.split(/\s+/), kation = o.map((x) => ENGELSK[x.replace(/\((?:[ivx]+|\d)\)$/, '')]);
  if (kation.some((x) => x !== undefined)) t = o.map((x, i) => (kation[i] !== undefined ? kation[i] + (/\(.*\)$/.exec(x)?.[0] ?? '') : x.replace(/ide$/, 'id').replace(/ates?$/, 'at').replace(/ite$/, 'itt').replace(/^bi(?=carb|sul)/, 'hydrogen'))).filter(Boolean).join(' ');
  return t;
};
/** Ord som ikke sier noe om hva stoffet er: «vanlig salt», «salt fra kjøkkenet», «natriummetall». */
const MERKER = new Set('hg ajax sun lano dove rexona jif zalo omo milo neutral blenda finish krystal lilleborg palmolive nivea flux colgate solidox zendium pepsodent sensodyne listerine tine q-meieriene idun møllerens freia mills toro jozo lerum nora hervik eldorado coop rema xtra änglamark mudin rentokil biltema grumme casco castrol jordan gillette'.split(' '));
/** Merket foran varen: «HG kalkfjerner» og «Lano såpe» er kalkfjerner og såpe. HG er ikke kvikksølv her. */
const MERKE = new RegExp(`^(?:${[...MERKER].join('|')}|first price|dr\\.? oetker|santa maria|mr\\.? muscle|mr\\.? proper)\\s+(?=[a-zæøå]{3})`);
const TILLEGG = /\s+sukker$|\s+(?:fra|til|på|i)\s+(?:en\s+|et\s+)?(?:apoteket?|butikken|kjøkkenet|springen|krana|freia|plantasjen|mat|baking|boks|flaske|tube|pose|pakke|naturen|hagen|naturfag\w*|laben)$|(?<![a-zæøå])(?:helt\s+)?(?:vanlige?|vanleg|alminnelig|simpelt?|hjemmelaget|kjøpt|store?|stort|liten|lita|lite|små|norsk|billig|god|fint?|grovt?|rent?|rein[ts]?|hele?|litt|mer|noe|noen|sånn|sånt|slikt?|varmt?|kaldt?|lunkent|kokende|iskaldt|absolutt|fast|ekstra|plantasjen|økologisk|naturlig|nytt|gam(?:melt?|le)|flytende rent)\s+(?=[a-zæøå]{2})/g;
function skrivemaater(q: string): string[] {
  const l = q.toLowerCase(), ut = new Set([l]);
  for (const x of new Set([l, l.replace(MERKE, ''), l.replace(TILLEGG, ' ').trim()])) { const o = oversett(x); for (const y of [x, o]) { ut.add(y); const m = y.replace(/\s*metall?(?:et)?$/, ''); if (m.length > 1) ut.add(m); } }
  return [...ut];
}
const ANTALL = '(mono|di|tri|tetra|penta|heksa|hepta|okta|nona|deka)';
/** Antallet kan stå foran begge ledd: «tinndioksid», «dikobberoksid», «divanadiumpentaoksid». */
const TALLSALT = new RegExp(`^${ANTALL}?([a-z]+?)${ANTALL}?(oksid|fluorid|klorid|bromid|jodid|sulfid|nitrid)$`);
const ANIONSYMBOL: Record<string, string> = { oksid: 'O', fluorid: 'F', klorid: 'Cl', bromid: 'Br', jodid: 'I', sulfid: 'S', nitrid: 'N' };
const ROMER = ['', 'i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii'];
const symbol = new Map(GRUNNSTOFF.map((g) => [klang(normaliser(g.navn)), g.symbol]));
/** Navnet slik det står. */
function slaaNavn(t: string, q: string): Svar {
  const r = register(), n = normaliser(t); if (n.length < 2) return null;
  const uten = n.replace(FAST_TALL, (m) => m.slice(0, -1));
  for (const x of uten === n ? [n] : [n, uten]) { const s = velg(r.navn.get(x), q) ?? velg(r.klang.get(klang(x)), q); if (s) return s; }
  // 'tinndioksid' → SnO2
  const m = TALLSALT.exec(n.replace(/(?<=mon|tetr|pent|heks|hept|dek)(?=oksid$)/, (_, i: number) => (n.slice(0, i).endsWith('mon') ? 'o' : 'a'))), e = m && (m[1] || m[3]) ? symbol.get(klang(m[2])) : undefined; if (m && e) {
    const tall = (t?: string) => Math.max(1, ['', 'mono', 'di', 'tri', 'tetra', 'penta', 'heksa', 'hepta', 'okta', 'nona', 'deka'].indexOf(t ?? '')), a = tall(m[1]), i = tall(m[3]), lad = m[1] ? '' : ROMER[i * (/^(?:oksid|sulfid)$/.test(m[4]) ? 2 : 1)], selges = lad ? velg(r.navn.get(normaliser(`${m[2]}(${lad})${m[4]}`)), q) : null; if (selges) return selges;
    const f = e + (a > 1 ? a : '') + ANIONSYMBOL[m[4]] + (i > 1 ? i : ''), s = velg(r.formel.get(f) ?? r.sum.get(sumnokkel(f)), q); if (s) return s;
  }
  const byttet = byttKation(n), b = byttet && velg(r.navn.get(byttet) ?? r.navn.get(`${byttet}heksahydrat`), q); if (b) return b;
  return velg(r.ord.get(ordnokkel(t)), q);
}
/** Navnet i bestemt form eller flertall. */
function slaaBoyd(t: string, q: string): Svar {
  const r = register(), n = normaliser(t);
  for (const [re, til] of [...BOYNING, ...FLERTALL]) { const b = re.test(n) ? n.replace(re, til) : ''; if (b.length < 3 && !/^(?:te|øl|is)$/.test(b) || b === n) continue; const flertall = b.length > n.length, s = velg(r.navn.get(b)?.filter((x) => !x.forkortet && !(flertall && (x.engelsk || alene(x.raa)))), q) ?? velg(r.klang.get(klang(b))?.filter((x) => !(flertall && x.engelsk)), q); if (s) return s; }
  return null;
}
/** Et navn på bare den ene halvdelen av et salt: «permanganat», «kromat». */
function salterMed(n: string): Svar {
  const r = register(), l = ['kalium', 'natrium', 'ammonium', 'kalsium'].flatMap((m) => r.navn.get(m + n)?.filter((x) => x.p.s.paaHylla).slice(0, 1) ?? []);
  return l.length ? spor(l, true) : null;
}
/** Er noe av dette et vanlig ord, er det ikke et stoff: «etter» er ikke eter i bestemt form. */
const vanligOrd = (l: string[]) => l.some(erVanlig);

/** Ordet uten form, løsning og gass på slutten. */
function medEndelse(l: string, q: string): Svar {
  const rest = (t: string): Svar => {
    for (const x of new Set([t, t.replace(/s$/, ''), t.replace(/e$/, '')])) { if (x.length < 2) continue; const s = SPOR.some(([re]) => re.test(x)) ? null : formel(x) ?? slaaNavn(x, x) ?? (erVanlig(x) ? null : slaaBoyd(x, x)); if (s) return s; }
    // «Permanganatløsning» og «dikromatløsning»: delen foran kan også være et eldre eller halvt navn
    const o = oversett(t), n = normaliser(o); return (o !== t ? slaaNavn(o, o) : null) ?? (erAnion(n) ? salterMed(n) : null);
  };
  let m = /^(.{2,}?)[\s-]?(?:opp)?løsning(?:en|a|er)?$/.exec(l), s = m && rest(m[1]);
  if (s) return s.slag === 'sikkert' ? { ...s, som: 'losning' } : s;
  if ((m = /^(.{2,}?)[\s-]?gass(?:en)?$/.exec(l)) && (s = rest(m[1]))) { const g = [s, ...s.forslag].find((x) => x.stoff?.fase === 'g'); return g ? { ...s, slag: 'sikkert', stoff: g.stoff, som: 'gass' } : null; }
  // «Sukkervann» er sukker løst i vann. Det gjelder bare rene stoffer.
  if ((m = /^(.{3,}?)[\s-]?vann(?:et)?$/.exec(l)) && (s = rest(m[1])) && s.stoff && !s.stoff.blanding && (s.stoff.aq || s.stoff.losning || s.stoff.id === 'O2') && s.stoff.id !== 'H2O') return { ...s, som: 'losning' };
  // Ting av metall: «kobbermynt», «stålskrue», «aluminiumsgryte»
  if ((m = /^(.{2,}?)[\s-]?(?:rør|mynt|gryte|panne|kjele|skje|gaffel|skrue|mutter|bolt|nagle|lodd|smykke|ring|kjede|boks|kanne|barre|ledning|wire|kopp)(?:en|et|er|n|r|t)?$/.exec(l)) && (s = rest(m[1])) && s.stoff && !s.rettet && s.stoff.klasse.includes('metall')) return s;
  // «Sitronskive», «osteterning», «eplestykke»
  if ((m = /^(.{3,}?)[\s-]?(?:skiv(?:e[rn]?|a)|båt(?:er|en)?|terning(?:er|en)?|stykke[rt]?|bit(?:er|en)?|ball(?:er|en)?|kul(?:e[rn]?|a))$/.exec(l)) && (s = rest(m[1])) && s.stoff && !s.rettet && s.slag === 'sikkert') return s;
  // To navn på samme vare: «Flux munnskyll», «aceton neglelakkfjerner», «rødsprit T-sprit»
  if ((m = /^(\S{3,}) (\S{3,})$/.exec(l))) { const a = rest(m[1]), b = a && rest(m[2]); if (a?.stoff && b?.stoff && !a.rettet && !b.rettet) { if (a.stoff === b.stoff || b.stoff.blanding?.deler.some((d) => d.sub === a.stoff!.id)) return b; if (a.stoff.blanding?.deler.some((d) => d.sub === b.stoff!.id && (d.g ?? 0) > (a.stoff!.blanding!.per === 'L' ? 400 : 50))) return a; } }
  // «Eddikflaske» og «melpose» er det som er i dem
  if ((m = /^(.{3,}?)[\s-]?(?:flaske|pose|pakke|eske|tube|kartong)(?:n|r)?$/.exec(l)) && (s = rest(m[1])) && s.stoff && s.stoff.fase !== 'g' && !s.rettet && !s.stoff.klasse.includes('metall')) return s;
  for (const [re, form] of FORMORD) if (re.test(l)) {
    s = rest(l.replace(re, '').replace(/[\s-]+$/, ''));
    if (s?.stoff?.fase === 's' && (!HALVFABRIKAT.has(form) || /metall|polymer|legering/.test(s.stoff.klasse.join()) || s.stoff.former.includes(form))) return { ...s, form };
    if (s?.slag === 'spor') return s;
    break;
  }
  return null;
}

// ---------------------------------------------------------------- formler

const ION = /\^?\d*[+−-]$/;
function formel(q: string): Svar {
  const f = formelnokkel(q.replace(/\s*[.,•*∙⋅×]\s*(?=\d*\s*H2O$)/i, '·')).replace(/^HC2H3O2$/, 'CH3COOH').replace(/C2H3O2(?=[)·]|$)/, 'CH3COO'), r = register(); // acetat på engelsk vis
  if (f.length < 2 && !/^[A-Z]$/.test(f) || f.length > 60 || /[æøå]/i.test(q) || !/^[A-Za-z([]/.test(f)) return null;
  const like = (l: Rad[] | undefined, rettet = false): Svar => {
    if (!l?.length) return null;
    const topp = l.filter((x) => x.p.s.paaHylla === l[0].p.s.paaHylla && Math.floor((x.vekt - x.p.pop) / 10) === Math.floor((l[0].vekt - l[0].p.pop) / 10)), u = ulike(topp);
    // C6H12O6 er tre ulike sukkerarter. Er ett av dem klart vanligst, er det ment.
    if (u.length > 1 && u[0].p.pop < u[1].p.pop + 7) return spor(u, true);
    return { slag: 'sikkert', stoff: l[0].p.s, via: l[0].p.pen, forslag: l.slice(1).map((x) => treff(x)), ...(rettet ? { rettet } : {}) };
  };
  const rett = like(r.formel.get(f)); if (rett) return rett;
  if (f.length < 2) return null;
  // Store og små bokstaver skiller Co fra CO. Er det skrevet på en tredje måte, eller betyr ordet noe på norsk, må laben spørre.
  const l = (r.liten.get(f.toLowerCase()) ?? []).filter((x) => x.p.s.paaHylla);
  if (l.length) { if (f.length === 2 && (ulike(l).length > 1 || erVanlig(q))) return spor(l, true); if (!erVanlig(q)) return like(l); }
  if (!/[A-Z]/.test(f) && /\d/.test(f) && /^[a-z\d()]{4,20}$/.test(f)) { const s = like(medStoreBokstaver(f, r.sum)); if (s) return s; }
  if (!/\d|[A-Z]/.test(f) || /[a-z]{4}/.test(f)) return null;
  // Saltet finnes, men ikke med akkurat så mye krystallvann
  const torr = /^(.+)·[\d.]*H2O$/.exec(f), uten = torr && r.formel.get(torr[1])?.filter((x) => x.p.s.paaHylla).sort((a, b) => +/H2O/.test(b.p.formel) - +/H2O/.test(a.p.formel)); if (uten?.length) return { ...like(uten)!, obs: `Laben har ikke ${q}, så det er brukt ${like(uten)!.stoff!.navn}.` };
  for (const x of [f.replace(/0/g, 'O'), f.replace(/I(?![a-z])/g, 'l'), f.replace(/I(?![a-z])/g, 'l').replace(/0/g, 'O')]) if (x !== f) { const s = like(r.formel.get(x) ?? r.liten.get(x.toLowerCase()), true); if (s) return s; }
  const g = strukturnokkel(f), s = g ? like(r.struktur.get(g)) : null; if (s) return s;
  const t = tolkFormel(f), sum = t && !ION.test(f) ? r.sum.get(sumnokkel(f)) : undefined;
  if (sum) { const uorganisk = sum.filter((x) => !x.p.s.klasse.includes('organisk')); if (uorganisk.length) { if (Object.keys(t!.atomer).length > 2) return like(uorganisk); } else if (/^C\d*H\d+(?:[A-Z][a-z]?\d*)*$/.test(f) && !/H.*H|C.*C(?![a-z])/.test(f)) return spor(sum, true); }
  // Glemt tall eller parentes: CaCO, CaOH2
  if (!t || ION.test(f) || Object.keys(t.atomer).length < 2) return null;
  const mangler = (x: Rad) => { const a = tolkFormel(x.p.utenVann)?.atomer ?? {}, ulik = Object.keys(a).filter((e) => a[e] !== t.atomer[e]); return ulik.length === 1 && (t.atomer[ulik[0]] === 1 || !/·/.test(f) && t.atomer[ulik[0]] - a[ulik[0]] === 1) || /[()]/.test(x.p.utenVann) && ulik.length < 3; };
  const naer = (r.tall.get(utenTall(f)) ?? []).filter((x) => x.p.s.paaHylla && !x.p.s.klasse.includes('organisk') && mangler(x));
  return naer.length ? spor(naer) : ukjent();
}

// ---------------------------------------------------------------- skrivefeil

/** 0 ufarlig, 3 giftig eller eksplosivt. */
const fare = (s: Substance): number => Math.max(0, ...s.ghs.map((g) => (g === 'GHS06' || g === 'GHS01' ? 3 : g === 'GHS07' || g === 'GHS09' ? 1 : 2)));
/** Feil på første bokstav er sjeldne, bortsett fra der to bokstaver høres like ut. */
const sammeStart = (a: string, b: string): boolean => a[0] === b[0] || (a[0] === b[1] && a[1] === b[0]) || /^(?:jg|gj|hj|jh|vh|hv|kg|pb|bp|dt|td)$/.test(a[0] + b[0]);
/** De som skriver etter øret, skriver «klorit» for klorid og «glukåse» for glukose. Brukes bare til å rangere navn som alt er like nok. */
const somLyd = (k: string): string => enkle(k).replace(/sk?j|sk(?=[aeio])/g, 's').replace(/[td]$/, 't').replace(/b(?=[st])/g, 'p').replace(/y/g, 'i').replace(/o/g, 'a').replace(/e$/, '');

/** Siste ledd i sammensatte ord for varer. Er det rett skrevet, skal feilen være i det som står foran. */
const SISTELEDD = /^(.{2,}?)(vann|olje|gass|glass|voks|lut|melk|saft|eddik|sprit|salt|sukker|pulver|sape|papir|fett|stal)$/;
/** «Bilvoks» er ikke bivoks og «brønnvann» ikke bromvann: når resten av ordet er likt, må det som skiller, ligne nok alene, og ikke selv være et ord. */
function annetOrd(n: string, x: string): boolean {
  const metall = METALLER.find((m) => n.startsWith(m) && x.startsWith(m)); if (metall && ledd.has(n.slice(metall.length))) return true; // tinnsoldat
  const a = SISTELEDD.exec(n), b = SISTELEDD.exec(x); if (!a || !b) return false; const [, f, s] = a, [, g, t] = b;
  if (s === t) return f !== g && enkle(f) !== enkle(g) && (erOrd(f) || avstand(f, g, 2) > (f.length < 7 ? 1 : 2));
  return f === g && erOrd(s);
}
const ledd = new Set(LEDD.map(normaliser));
const erOrd = (n: string): boolean => ledd.has(n) || ORDLISTE.has(n) || register().navn.has(n);
/** De samme bokstavene i en annen rekkefølge: «mentaol» kan være både metanol og mentol. */
const stokket = (a: string, b: string): boolean => a.length === b.length && a !== b && [...a].sort().join('') === [...b].sort().join('');

function skrivefeil(q: string, n: string): Svar {
  const r = register(), k = klang(n), d = enkle(k), L = n.length, for1 = alene(q); if (L < 3 || /^\d/.test(n)) return null;
  if (/isk[et]?$/.test(n)) return null; // «keramisk» og «metallisk» er adjektiver, ikke keramikk og metall med feil
  const maks = L < 4 ? 0 : L < 9 ? 1 : 2, tak = L === 8 ? 1.5 : Math.max(1.05, maks), let2 = Math.max(maks, L >= 7 ? 2 : 0), m = maske(k), lyd = somLyd(k), hardC = /c/.test(n), funn = new Map<string, { x: Rad; d: number; p: number; dobbel: boolean; /** én feil til når en dobbel bokstav ikke teller: «natriumnitrt» er like nær nitritt som nitrat */ nesten: boolean }>();
  for (let i = 0; i < r.synlige.length; i++) {
    if (Math.abs(r.lengder[i] - k.length) > let2 + 1 || biter(m ^ r.masker[i]) > 2 * let2) continue;
    const x = r.synlige[i];
    let a = let2 ? avstand(k, x.k, let2) : 9; if (a > 1 && let2 && hardC) a = Math.min(a, avstand(n, x.n, let2)); // «actone» har mistet e-en som gjør c-en til s
    const dobbel = x.d === d; if (dobbel) a = 1; else if (a === 2 && L > 5 && stokket(k, x.k)) a = 1.04; a = Math.max(a, 1); // stokket: like sannsynlig som én feil, men laben må spørre
   
    // Korte ord har mange naboer. Da må feilen være av dem folk gjør: dobbel eller manglende bokstav, eller samme lyd.
    if (L < 5 && k.length === x.k.length && k.slice(1) !== x.k.slice(1) && somLyd(k) !== somLyd(x.k) && !(L === 4 && a === 1 && stokket(k, x.k) && !/[æøå]/i.test(q)) || L < 6 && x.engelsk) continue;
    if (a > let2 || !(sammeStart(k, x.k) || (a === 1 && L >= 8)) || annetStoff(n, x.n) || annetOrd(n, x.n)) continue;
    if (x.k[0] !== k[0] && / /.test(x.vis) && !/ /.test(q)) continue; // «kulloks» er ikke gul løk
    if (for1 && for1 !== alene(x.via ?? x.p.s.navn)) continue;
    if (/\d/.test(n + x.n) && n.replace(/\D/g, '') !== x.n.replace(/\D/g, '')) continue;
    if (a === 2 && L === 8 && somLyd(x.k) === lyd) a = 1.5; // «eggesjal»
    const p = a - (dobbel ? 0.4 : somLyd(x.k) === lyd ? 0.3 : 0), rett = r.navn.get(x.n)?.find((y) => y.p.s.paaHylla) ?? x, f = familie(rett.p), g = funn.get(f);
    if (!g || g.p > p) funn.set(f, { x: rett.kort === 2 ? x : rett, d: a, p, dobbel, nesten: a === 2 && x.d !== x.k && L > 6 && avstand(d, x.d, 1) === 1 });
  }
  const l = [...funn.values()].sort((a, b) => a.p - b.p || b.x.vekt - a.x.vekt), best = l[0];
  // «Sidersitt» er sideritt. Den står ikke på hylla, så laben spør
  if (!best) { const s = L < 8 ? [] : ulike(r.skjulte.filter((x) => Math.abs(x.k.length - k.length) < 2 && sammeStart(k, x.k) && avstand(k, x.k, 1) === 1)); return s.length && s.length < 4 ? spor(s) : null; }
  // To feil i et langt ord: laben spør om det ene vanlige stoffet det kan være, som i «saslsyre»
  if (best.d > tak) { const vanlige = l.filter((x) => x.x.p.pop >= 20); return L >= 8 && vanlige.length === 1 && l.length < 4 ? spor([vanlige[0].x]) : null; }
  const naer = l.filter((x) => x.p <= best.p + 0.25 && x.d <= tak || x.nesten && best.d === 1 && !best.dobbel), tryggere = l.filter((x) => !naer.includes(x) && fare(x.x.p.s) < fare(best.x.p.s) && x.p <= best.p + (fare(best.x.p.s) > 2 ? 1 : 0.7));
  // Giftige og eksplosive stoffer tas aldri fram på en skrivefeil uten at laben spør
  if (best.d === 1 && naer.length === 1 && !tryggere.length && L >= 7 && fare(best.x.p.s) < 3) return { slag: 'sikkert', stoff: best.x.p.s, via: best.x.vis, rettet: true, forslag: l.slice(1, 4).map((x) => treff(x.x, 700)) };
  return spor([...naer, ...tryggere].map((x) => x.x));
}

// ---------------------------------------------------------------- halvskrevne navn

/** Stoffene et halvskrevet navn kan bli til. «Saltsy» har bare ett svar, «natriumhydr» har flere. Seks av ti bokstaver må stå der for minst ett av dem. */
export function fullfor(ord: string): Substance[] {
  const n = normaliser(ord), ut = new Map<string, Substance>(); if (ledd.has(n) || erVanlig(ord) || [...ledd].some((x) => x.length > 3 && n.endsWith(x) && ledd.has(n.slice(0, -x.length)))) return []; // «sommerfugl» er helt skrevet
  const l = n.length < 5 ? [] : register().synlige.filter((x) => !x.kort && x.n.startsWith(n)); if (!l.some((x) => n.length >= x.n.length * 0.6)) return [];
  for (const x of l) if (!ut.has(familie(x.p))) ut.set(familie(x.p), x.p.s);
  return [...ut.values()];
}

// ---------------------------------------------------------------- hele oppslaget

const GRUNNSTOFFNAVN = new Set(GRUNNSTOFF.map((g) => klang(normaliser(g.navn))));
const husk = new Map<string, Oppslag>();

/** Hva `ord` betyr. Ordet skal være uten mengde og styrke. */
export function slaaOpp(ord: string): Oppslag {
  const q = ord.normalize('NFKC').replace(/\s+/g, ' ').trim();
  let s = husk.get(q);
  if (!s) { if (husk.size > 2000) husk.clear(); husk.set(q, s = medBeskjed(medForm(finn(q), q), q)); }
  return s;
}
/** Står det sammensatte navnet i registeret? Bare tre oppslag, så det kan spørres om hver gruppe av ord i en setning. */
export function navnFinnes(t: string): boolean {
  const r = register(), n = normaliser(t), l = t.toLowerCase(), o = l.split(' '), sikkert = () => { const s = slaaOppRask(t); return s.slag === 'sikkert' && !s.rettet; };
  return n.length > 1 && (r.navn.has(n) || r.klang.has(klang(n)) || r.ord.has(ordnokkel(t)) || o.length > 1 && (!!savnet(t) || !!ligner(t) || (ENGELSK[o[0]] !== undefined || MERKE.test(l) || (symbol.has(klang(normaliser(o[0]))) || FARGE.test(o.at(-1)!)) && /(?:[iy][dt]t?|at|syre)(?=$| )/.test(l) || TIL_BRUK.test(l) || /^\S+ (?:fra \S+|(?:med )?(?:\S+ )?te)$|^vitamin|^\S+ \S+$/.test(l) && !ENGELSK[o[0]] && oversett(l) !== l && oversett(l).length < l.length || o.length === 2 && r.navn.has(normaliser(o[0])) && r.navn.has(normaliser(o[1])) && !/^(?:vann|is|salt|sukker)$/.test(o[1])) && sikkert()));
}
/** «Jernoksyd svart» og «skyllemiddel til oppvaskmaskin»: ordet bak hører til navnet. */
const FARGE = /^(?:svart|rødt?|gult?|grønt?|blått?|hvitt?|brunt?)$/, TIL_BRUK = /\s(?:til|for|i)\s(?:oppvask|vaske)maskin(?:en|a)?$/;
const raske = new Map<string, Oppslag>();
let gjett = true;
/** Det samme uten å lete etter skrivefeil, som er den dyre delen. Setningstolken prøver mange ordgrupper, og bare de sikre teller. */
export function slaaOppRask(ord: string): Oppslag {
  const q = ord.normalize('NFKC').replace(/\s+/g, ' ').trim();
  let s = raske.get(q);
  if (!s) { if (raske.size > 4000) raske.clear(); gjett = false; try { s = medBeskjed(medForm(finn(q), q), q); } finally { gjett = true; } raske.set(q, s); }
  return s;
}
/** Et stoff laben ikke har, men som folk spør etter: hvorfor det mangler, og hva som ligner. Et riktig navn går foran en gjettet skrivefeil. */
function medBeskjed(s: Oppslag, q: string): Oppslag {
  if (s.slag === 'sikkert' && !s.rettet || s.flertydig) return s;
  const r = register(), uten = q.replace(/(?:en|et|er|ene|n)$/, ''), v = savnet(q) ?? (r.navn.has(normaliser(uten)) ? undefined : savnet(uten)) ?? (gjett && s.slag === 'ukjent' ? nestenSavnet(q) : undefined), hent = (navn: string) => r.navn.get(normaliser(navn))?.filter((x) => x.p.s.paaHylla).slice(0, 1) ?? [];
  if (v) return { ...ukjent(), beskjed: v.beskjed, isteden: v.isteden.flatMap(hent).map((x) => treff(x, 700)) };
  if (s.slag !== 'ukjent') return s;
  const ion = ionet(q); if (ion) return ion;
  const g = geometri(q); if (g) { const x = finn(g.rest); if (x.slag === 'sikkert') return { ...s, beskjed: `Laben har ikke ${q}. ${stor(x.stoff!.navn)} finnes, der dobbeltbindingen står motsatt vei.`, isteden: [{ stoff: x.stoff!, poeng: 700, likhet: 700 }] }; }
  // Hydroksider brukes fordi de er baser
  if (/^(?:cesium|rubidium|francium|radium|tallium)\d?hydroksid$/.test(normaliser(oversett(q.toLowerCase())))) { const l = [...hent('kaliumhydroksid'), ...hent('natriumhydroksid')].map((x) => treff(x, 700)); return { ...s, beskjed: `Laben har ikke ${q}. Kaliumhydroksid og natriumhydroksid er like sterke baser.`, isteden: l }; }
  // Et salt laben ikke har, men ionet finnes i andre salter: sinksulfitt, blynitritt
  const n = normaliser(oversett(q.toLowerCase())), i = erSalt(n) ? [...n].findIndex((_, i) => i > 2 && erAnion(n.slice(i))) : -1, l = i > 0 ? salterMed(n.slice(i))?.forslag : undefined;
  // Samme metall med en annen ladning ligner mer enn et annet metall: kobolt(III)klorid og kobolt(II)klorid
  const metall = i > 0 ? n.slice(0, i).replace(/\d+$/, '') : '', naer = metall ? ['ii', 'iii', 'i', 'iv'].flatMap((x) => hent(`${metall}(${x})${n.slice(i)}`)).map((x) => treff(x, 700)) : []; if (naer.length) return { ...s, beskjed: `Laben har ikke ${q}, men den har ${eller(naer.map((x) => x.stoff.navn))}.`, isteden: naer };
  // «Titan(III)klorid»: klorid finnes overalt, så det er titan det spørres etter
  if (i > 0 && VANLIG_ION.test(n.slice(i))) { const m = METALLER.find((x) => n.startsWith(x)) ?? metall, andre = METALLSALT.flatMap((x) => ['', '(ii)', '(iii)', '(iv)', '(i)'].flatMap((t) => hent(`${m}${t}${x}`))).concat(hent(m)).map((x) => treff(x, 700)).filter((x, j, a) => a.findIndex((y) => y.stoff === x.stoff) === j && (a.length < 2 || x.stoff.klasse.indexOf('metall') < 0)).slice(0, 3); return { ...s, beskjed: `Laben har ikke ${q}.${andre.length ? ` ${stor(eller(andre.map((x) => x.stoff.navn)))} finnes.` : ''}`, isteden: andre }; }
  return l?.length ? { ...s, beskjed: `Laben har ikke ${q}. Det samme ionet finnes i ${eller(l.map((x) => x.stoff.navn))}.`, isteden: l } : s;
}
const METALLER = KATION.filter((x) => x.length > 2);
const METALLSALT = ['klorid', 'sulfat', 'nitrat', 'oksid', 'karbonat', 'hydroksid', 'jodid'];
const stor = (t: string): string => t[0].toUpperCase() + t.slice(1);
/** «cis-but-2-en» og «(Z)-but-2-en»: hvilken vei dobbeltbindingen står. */
function geometri(q: string): { z: boolean; rest: string } | null { const m = /^(?:(cis|z)|trans|e)-(?=.*[a-zæøå]{3})|^\(\d*(?:(z)|e)\)-/i.exec(q); return m ? { z: !!(m[1] ?? m[2]), rest: q.slice(m[0].length) } : null; }
/** Syrer og baser gir ioner som ikke står i formelen. */
const EGNE_ION: [RegExp, string[]][] = [[/^(?:h\^?\+|h3o\^?\+|hydrogenion|oksoniumion|hydroniumion|proton)(?:er|et|ene)?$/i, ['saltsyre', 'svovelsyre', 'eddiksyre']], [/^(?:oh\^?[-−–]|hydroksidion)(?:er|et|ene)?$/i, ['natriumhydroksid', 'kaliumhydroksid', 'kalkvann']]];
/** «Cu2+», «SO4^2-» og «kobberioner»: ioner finnes bare sammen med andre ioner. */
function ionet(q: string): Oppslag | null {
  const eget = EGNE_ION.find(([re]) => re.test(q.replace(/\s/g, ''))); if (eget) { const l = eget[1].flatMap((x) => register().navn.get(normaliser(x))?.slice(0, 1) ?? []); return { ...ukjent(), beskjed: `«${q}» er et ion, og ioner kan ikke tas ut alene. Det finnes i ${eller(eget[1])}.`, isteden: l.map((x) => treff(x, 700)) }; }
  const m = /^([A-Z][A-Za-z\d()]*?)\^?(\d?)([+−–-])$/.exec(q.replace(/\s/g, '')), o = /^(.{3,}?)[\s-]?(?:ion(?:er|et|ene|a)?)$/i.exec(q); if (!m && !o) return null;
  const tegn = m?.[3] === '+' ? '+' : '-', arter = m ? [`${m[1]}${tegn}${m[2]}`, `${m[1]}${m[2]}${tegn}`] : [], navn = o ? normaliser(oversett(o[1].toLowerCase())).replace(/\d+$/, '') : '';
  const l = ulike(register().synlige.filter((x) => x.p.s.paaHylla && !x.p.s.klasse.includes('organisk') && (m ? arter.some((a) => x.p.s.aq?.stoich[a]) : x.n.startsWith(navn) && erSalt(x.n)) || (!!navn && erAnion(navn) && /^(?:natrium|kalium)/.test(x.n) && x.n.endsWith(navn)))).sort((a, b) => b.p.pop - a.p.pop).slice(0, 3).map((x) => treff(x, 700));
  return l.length ? { ...ukjent(), beskjed: `«${q}» er et ion, og ioner kan ikke tas ut alene. Det finnes i ${eller(l.map((x) => x.stoff.navn))}.`, isteden: l } : null;
}
const eller = (l: string[]) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} og ${l.at(-1)}`);
/** Det navnet betyr når man skal bruke det, der det også er navnet på et mineral. */
const MENT: Record<string, string> = { gips: 'brent gips' };
const VANNTALL: Record<string, string> = { vannfri: '', vannfritt: '', hemi: '0.5', mono: '', di: '2', tri: '3', tetra: '4', penta: '5', heksa: '6', hepta: '7', okta: '8', nona: '9', deka: '10', dodeka: '12' };
/** «Kobbersulfat pentahydrat», «vannfritt natriumsulfat» og «NaCl(s)»: navnet og det som er lagt til. */
function medTilstand(q: string): Svar {
  let m = /^(.+?)\s*\((aq|s|l|g|fast|gass)\)$/i.exec(q), s = m && finn(m[1]);
  if (m && s) return s.slag === 'sikkert' ? { ...s, som: /^aq$/i.test(m[2]) ? 'losning' : /^g/i.test(m[2]) ? 'gass' : 'ren' } : s;
  if ((m = /^(.+?)\s*[-–—·.]\s*vann\s*\((?:1\/(\d+)|(\d)\/1)\)$/i.exec(q))) return finn(`${m[1]} ${m[3] ? 'hemi' : ['', 'mono', 'di', 'tri', 'tetra', 'penta', 'heksa', 'hepta', 'okta', 'nona', 'deka', '', 'dodeka'][+m[2]] ?? ''}hydrat`); // systematisk navn: kobber(II)sulfat–vann (1/5)
  const torket = /^tørr(?:e|t)?\s+(.+)$/i.exec(q); if (torket) { const v = medTilstand(`vannfritt ${torket[1]}`); return v?.slag === 'sikkert' && v.stoff!.formula && !/H2O$/.test(v.stoff!.formula) ? v : null; }
  m = /^()(vannfri(?:tt|e)?|anhydr(?:isk|ert|øse?t?|ous))\s+(.+)$/i.exec(q) ?? /^(.+?)[\s,(-]*(vannfri(?:tt)?|anhydr(?:isk|ert|øst|ous|at)|(?:hemi|mono|di|tri|tetra|penta|heksa|hepta|okta|nona|deka|dodeka)(?=hydrat))(?:hydrat)?\)?$/i.exec(q);
  s = m && finn(m[1] || m[3]); if (!m || !s?.stoff || s.rettet) return null;
  const slag = m[2].toLowerCase().replace(/^anhydr.*/, 'vannfri'), hos = postene().find((p) => p.s === s!.stoff)!, vann = slag === 'mono' ? '·H2O' : VANNTALL[slag] ? `·${VANNTALL[slag]}H2O` : '', rett = postene().filter((p) => p.s.paaHylla && p.formel && p.formel === hos.utenVann + vann);
  return rett.length ? { ...s, stoff: rett[0].s, forslag: [] } : { slag: 'spor', forslag: [{ stoff: s.stoff, poeng: 700, likhet: 700 }] };
}
/** Formen står i navnet også når hele navnet er i registeret: «magnesiumbånd». */
function medForm(s: Oppslag, q: string): Oppslag {
  if (s.slag !== 'sikkert' || s.form || s.stoff!.fase !== 's' || s.stoff!.blanding) return s;
  const form = FORMORD.find(([re]) => re.test(q.toLowerCase()))?.[1]; return form ? { ...s, form } : s;
}
function finn(q: string): Oppslag {
  const r = register(), l = q.toLowerCase(), n = normaliser(q); if (!n) return ukjent();
  if (/^\d{2,7}-\d{2}-\d$/.test(q)) { const p = postene().find((x) => x.s.cas === q); return p ? { slag: 'sikkert', stoff: p.s, via: q, forslag: [] } : ukjent(); }
  const som = SPOR.find(([re]) => re.test(l));
  const lik = ligner(l, !!som || r.navn.has(n)); if (lik) { const s = finn(lik[0]), eget = r.navn.get(n)?.[0]; if (s.slag === 'sikkert' && (!eget || eget.p.s.id === s.stoff!.id)) return { ...s, obs: `Laben har ikke ${q}, så det er brukt ${lik[0]}${lik[1]}.` }; }
  if (som) { const x = som[1].flatMap((t) => { const v = r.navn.get(normaliser(t))?.[0]; return v ? [{ ...v, vis: t }] : []; }); if (x.length) return spor(x, true); }
  const storBokstav = /[A-Z]/.test(q) && r.formel.has(formelnokkel(q)) ? formel(q) : null; if (storBokstav) return storBokstav;
  if (savnetFormel(q)) return ukjent();
  const rett = velg(r.navn.get(MENT[n] ? normaliser(MENT[n]) : n), q); if (rett) return rett;
  const antall = q.split(' ').length; if (antall > 6) return ukjent(); // en hel setning er ikke et navn med feil i
  const f = formel(q); if (f && f.slag !== 'ukjent') return f;
  const tilstand = /[\s(]|hydrat$/i.test(q) ? medTilstand(q) : null; if (tilstand) return tilstand;
  const g = geometri(q); if (g) { const x = finn(g.rest), m = /\(\d*([ZE])\)/.exec(x.stoff?.navn ?? ''); if (x.slag === 'sikkert' && m) return (m[1] === 'Z') === g.z ? x : ukjent(); }
  if (erVanlig(q) || erGruppe(q)) return ukjent(); // «syre» og «metall» er mange stoffer
  const maater = skrivemaater(q);
  for (const t of maater) { const s = slaaNavn(t, q); if (s) return s; }
  if (vanligOrd(maater)) return ukjent();
  for (const t of maater) { const s = slaaBoyd(t, q); if (s) return s; }
  for (const t of maater) { const s = medEndelse(t, q); if (s) return s; }
  for (const t of maater) { const x = normaliser(t), s = erAnion(x) ? salterMed(x) : null; if (s) return s; }
  // Et riktig navn på noe laben ikke har, er ikke en skrivefeil for noe den har
  if (f || (/\d/.test(q) && /^[A-Z([]/.test(q) && tolkFormel(formelnokkel(q))) || GRUNNSTOFFNAVN.has(klang(n)) || !gjett || antall > 4 || maater.some((t) => erVelformet(normaliser(t)))) return ukjent();
  // «å» skrives for o («glyserål»), og «oe» er ikke alltid ø («svoel»)
  for (const t of new Set([...maater, ...maater.flatMap((t) => (t.length > 8 ? [t.replace(/(?:ene|en|et|er)$/, '')] : []))])) for (const x of new Set([normaliser(t), normaliser(t.replace(/å/g, 'o')), t.replace(/[^a-z\d]/g, '')])) if (x === normaliser(t) || !/[æøå]/.test(t) || /å/.test(t) && x.length === normaliser(t).length) {
    const s = skrivefeil(t, x); if (!s) continue;
    // Er endelsen også tatt av, er det to gjetninger. Da må laben spørre.
    return s.rettet && !maater.includes(t) ? { slag: 'spor', forslag: [{ stoff: s.stoff!, ...(s.via ? { via: s.via } : {}), poeng: 700, likhet: 700 }] } : s;
  }
  return ukjent();
}
