/**
 * Setter sammen det i setningen som hører sammen, men står hver for seg: mengden som kommer til slutt, det samme stoffet nevnt to ganger og
 * «20 g av hver». Her skilles også det laben kan gjøre noe med, fra steder og formål utenfor den: «på salaten», «fra pappas bod».
 */
import { slaaOppRask } from '../chem/oppslag.ts';
import type { Omtale } from './setning.ts';
import * as o from './setningsord.ts';

export const sammeStoff = (a: string, b: string): boolean => a.replace(/_\d*H2O$|_pulver$/, '') === b.replace(/_\d*H2O$|_pulver$/, '');

const sikker = (x: Omtale | undefined): boolean => x?.slag === 'stoff' && x.oppslag?.slag === 'sikkert';
/** Laben vet hva det er, også når den ikke har det. */
const kjent = (x: Omtale | undefined): boolean => sikker(x) || x?.slag === 'stoff' && !!x.oppslag?.beskjed;
const uvesentlig = (x: Omtale | undefined): boolean => x?.slag === 'fyll' || x?.slag === 'tegn' && x.tekst !== '(' && x.tekst !== ')';
const skille = (x: Omtale | undefined): boolean => !x || x.slag === 'tegn' || x.slag === 'konj';
const uten = (del: Omtale[], i: number): boolean => { let j = i - 1; while (del[j]?.slag === 'fyll') j--; return del[j]?.prep === 'uten' || del[j]?.slag === 'nekt'; };
const sted = (x: Omtale | undefined): boolean => x?.slag === 'ting' || x?.slag === 'beholder';

/** «Vann 100 ml natriumhydroksid 4 g»: her står mengden bak hvert stoff, ikke foran. */
function bakfram(del: Omtale[]): Omtale[] {
  const r = del.filter((x) => x.slag !== 'fyll' && x.slag !== 'tegn' && x.slag !== 'konj'), n = r.length - 1; if (n < 2 || r[0].slag !== 'stoff' || r[0].mengde || !r[n].mengde || r[n].slag !== 'mengde' || !r.slice(1, n).every((x) => x.slag === 'stoff' && x.mengde && !x.ubestemt)) return del;
  const m = r.map((x) => ({ mengde: x.mengde, styrke: x.styrke })), ny = new Map(r.slice(0, n).map((x, i) => [x, { ...x, ...m[i + 1], les: [m[i + 1].mengde, m[i + 1].styrke, x.varme, x.navn].filter(Boolean).join(' ') }]));
  return del.filter((x) => x !== r[n]).map((x) => ny.get(x) ?? x);
}

/** «Lesket kalk, 2 skjeer»: skjeene er en mengde når de står bak et stoff som mangler en, ikke noe å ta fram. */
function maalord(del: Omtale[]): Omtale[] {
  return del.map((e, i) => {
    if (e.slag !== 'ting' || !skille(del[i + 1]) && del[i + 1].slag !== 'fyll') return e; const l = e.tekst.toLowerCase().split(' '), siste = l.at(-1)!, kar = o.RE_KARORD.test(siste);
    if (l.length < 2 || !(o.TALLORD.test(l[0]) || o.TALL.test(l[0])) || !kar && !o.RE_MAALORD.test(siste)) return e;
    let j = i - 1; while (uvesentlig(del[j])) j--; const s = del[j]; if (s?.slag !== 'stoff' || s.mengde && !s.ubestemt || kar && s.oppslag?.stoff?.fase !== 'l') return e;
    return { slag: 'mengde', fra: e.fra, til: e.til, tekst: e.tekst, mengde: e.tekst };
  });
}

/** Parentesen forklarer stoffet foran: «magnesiumsulfat (epsomsalt)», «sukker (5 g)». */
function parenteser(del: Omtale[]): Omtale[] {
  const ut: Omtale[] = [];
  for (let i = 0; i < del.length; i++) {
    const e = del[i], slutt = e.tekst === '(' ? del.findIndex((x, j) => j > i && x.tekst === ')') : -1, foran = ut.findLast((x) => x.slag === 'stoff'); if (slutt < 0 || !foran) { ut.push({ ...e }); continue; }
    const inni = del.slice(i + 1, slutt), s = inni.find((x) => x.slag === 'stoff'), m = inni.find((x) => x.slag === 'mengde'); if (m) feste(foran, m);
    if (s && s.oppslag?.stoff && foran.oppslag?.stoff && !sammeStoff(s.oppslag.stoff.id, foran.oppslag.stoff.id)) ut.push({ ...s, slag: 'ukjent' }); ut.push(...inni.filter((x) => x.slag === 'ukjent')); i = slutt;
  }
  return ut;
}

/** «Fiskeolje, altså tran», «brus, typ Sprite», «flekkfjerner av typen Vanish»: det siste sier hva det første er. Begge er ett stoff. */
function altsa(del: Omtale[]): Omtale[] {
  const ut: Omtale[] = [];
  for (const e of del) {
    const ord = e.tekst.toLowerCase().split(' '); let j = ut.length - 1, merke = ord.length > 1 && o.ALTSA.test(ord[0]);
    for (; j >= 0; j--) if (o.ALTSA.test(ut[j].tekst.toLowerCase())) merke = true; else if (!uvesentlig(ut[j]) && !(merke && ut[j].prep === 'av')) break;
    if (e.slag !== 'stoff' || !merke) { ut.push(e); continue; }
    const fra = j; while (j >= 0 && (sted(ut[j]) || ut[j].slag === 'prep' && sted(ut[j + 1]) || uvesentlig(ut[j]))) j--; // «vann i koppen, sånn Farris»
    const s = ut[j], vagt = !!s?.klasse || s?.slag === 'ukjent' && !s.navn && sikker(e), m = vagt && ut[j - 1]?.slag === 'mengde' ? ut[j - 1] : undefined; if (s?.slag !== 'stoff' && !vagt) { // «tartar, altså vinstein»
      ut.push(e); continue; }
    const gjelder = sikker(e) || !sikker(s) ? e : s, andre = gjelder === s ? e : vagt ? m : s, ny: Omtale = { ...gjelder, fra: s.fra, bestemt: e.bestemt || s.bestemt };
    if (!ny.mengde && andre?.mengde) feste(ny, andre); ny.tekst = `${s.tekst}, ${e.tekst}`;
    ut.splice(fra + 1); ut.splice(m ? j - 1 : j, m ? 2 : 1, ny);
  }
  return ut;
}

/** «På salaten», «til plenen», «fra pappas bod», «hver gruppe henter»: stedet, formålet og den som gjør det, finnes ikke i laben. */
function lose(del: Omtale[]): Omtale[] {
  if (!del.some(kjent)) return del;
  const ut: Omtale[] = [], slaa = (fra: number, til: number, beskjed?: string): void => { const l = del.slice(fra, til); ut.push({ slag: 'løst', fra: l[0].fra, til: l.at(-1)!.til, tekst: l.map((x) => x.tekst).join(' '), ...(beskjed ? { beskjed } : {}) }); };
  for (let i = 0; i < del.length; i++) {
    const e = del[i];
    if (!i || skille(del[i - 1])) { // den som gjør det, står foran verbet
      let j = i; while (del[j]?.slag === 'fyll' || del[j]?.slag === 'ukjent' && !del[j].klasse) j++;
      const n = del.slice(i, j).filter((x) => x.slag === 'ukjent').length, v = del[j], sist = del[j - 1]?.tekst.toLowerCase() ?? '';
      if (n && (v?.slag === 'handling' && /^(?:hent|bruk|legg|hell|bland|lag|rør)$/.test(v.h!) && o.BOYD.test(v.tekst.toLowerCase().split(' ')[0]) || n > 1 && v?.slag === 'stoff' && !!v.mengde && sikker(v) && o.BOYD.test(sist))) {
        let k = i; while (del[k].slag === 'fyll' && !/^(?:en|ei|et|den|det|hver|min|alle)$/i.test(del[k].tekst)) ut.push(del[k++]); slaa(k, j); i = j - 1; continue;
      }
    }
    // «vask såret med litt pyrisept»: det som skal vaskes, er ikke her, men det det vaskes med
    if (e.slag === 'handling' && e.h === 'annet' && (/^(?:ukjent|beholder)$/.test(del[i + 1]?.slag ?? '') || del[i + 1]?.slag === 'ting' && !!o.beholder(del[i + 1].tekst.toLowerCase())) && o.BESTEMT_FORM.test(del[i + 1].tekst.toLowerCase()) && del[i + 2]?.prep === 'med' && kjent(del[i + 3])) { slaa(i, i + 2); i += 2; continue; }
    if (e.slag === 'handling' && e.h === 'lag') { // «vi lager ost»: osten er det som kommer ut av det som alt er nevnt
      let j = i + 1; while (del[j]?.slag === 'fyll') j++; const p = del[j], foran = ut.filter(sikker);
      if (p?.slag === 'stoff' && !p.mengde && skille(del[j + 1]) && !del.slice(j).some((x) => x.slag === 'prep') && foran.length > 1 && foran.some((x) => x.mengde)) { slaa(i, j + 1, `«${p.tekst[0].toUpperCase()}${p.tekst.slice(1)}» lager du av stoffene som er funnet fram.`); i = j; continue; }
    }
    // «100 ml sprit for å vaske bordet»: det er spriten som skal fram, og ingen ting på benken skal tømmes
    if (e.slag === 'prep' && /^(?:til|for)$/i.test(e.tekst) && del[i + 1]?.tekst.toLowerCase() === 'å' && o.RENS.test(del[i + 2]?.tekst ?? '') && ut.some(sikker)) { let j = i + 3; while (!skille(del[j]) && del[j].slag !== 'handling') j++; slaa(i, j); i = j - 1; continue; }
    // «Smelt stearin over et telys»: lyset er varmen, ikke noe som skal i glasset
    if (e.prep === 'i' && /^over$/i.test(e.tekst) && o.LYS.test(del[i + 1]?.tekst ?? '') && ut.some((x) => x.h === 'varm' || x.h === 'smelt')) { slaa(i, i + 2, `Laben varmer med varmeplate eller gassbrenner, ikke ${del[i + 1].tekst}.`); i++; continue; }
    if (e.slag !== 'prep' || !/^(?:i|fra|for|av)$/.test(e.prep!) || o.ALTSA.test(del[i + 1]?.tekst.toLowerCase() ?? '')) { ut.push(e); continue; }
    let j = i + 1; while (del[j]?.slag === 'fyll' || del[j]?.slag === 'ukjent' && !del[j].klasse && !del[j].navn) j++;
    while (del[j - 1]?.slag === 'fyll') j--;
    const ord = del.slice(i + 1, j).filter((x) => x.slag === 'ukjent').map((x) => x.tekst.toLowerCase()), t = del[i + 1], til = /^til$/i.test(e.tekst), putter = [...ut].reverse().find((x) => x.slag === 'handling' || x.slag === 'konj')?.h;
    // «salt til slim»: slimet er det det skal bli, ikke noe å ha det i
    if (til && t?.slag === 'stoff' && !sikker(t) && t.oppslag?.beskjed && !t.mengde && sikker(ut.findLast((x) => x.slag === 'stoff'))) { slaa(i, i + 2, `${t.oppslag.beskjed} «${e.tekst} ${t.tekst}» har ingen betydning her.`); i++; continue; }
    if (til && t?.slag === 'fyll' && /^(?:meg|oss|deg|dere|læreren|klassen|gruppa)$/i.test(t.tekst)) { ut.push({ ...e, slag: 'fyll' }); continue; } // «finn fram melk til meg»
    if (e.prep === 'fra' && (t?.slag === 'ting' && !t.objekter?.length || t?.slag === 'stoff' && !sikker(t) && !t.mengde) && ut.some(sikker)) { slaa(i, i + 2); i++; continue; }
    const ute = ord.length > 0 && (e.prep === 'fra' || e.prep === 'for' || o.BESTEMT_FORM.test(ord.at(-1)!) || ord.length > 1 && o.EIER.test(ord[0]) || til && putter !== 'legg' && putter !== 'hell');
    if (ute) { slaa(i, j); i = j - 1; continue; }
    ut.push(e);
  }
  return ut;
}

const PRESIS = /\d/, VOLUM = /(?:^|\s)(?:ml|cl|dl|l|liter|milliliter|desiliter|centiliter|desi|dråper?|dr|glass|kopp|slurk|klunk|skvett|skvis)$/i, MASSE = /(?:^|\s)(?:g|mg|kg|gram|kilo|hg|spatel|spatler|klype|neve)$/i;
/** Mengden kan stå hvor som helst: «hell vann i begeret, 20 ml», «finn natriumtiosulfat og løs 4 g i vann», «et glass rødvin, sånn 15 cl». */
function mengder(del: Omtale[]): Omtale[] {
  const ut: Omtale[] = [];
  del.forEach((e, i) => {
    // «Kaliumpermanganat i en haug» er pulver, ikke en løsning
    const h = e.slag === 'fyll' && /^i .*(?:haug|bunke|dunge)$/.test(e.tekst) ? ut.at(-1) : undefined; if (h?.slag === 'stoff' && !h.mengde && !h.styrke) h.les = `${h.les} pulver`;
    if (e.slag !== 'mengde' || e.mengde === 'like' || /^(?:ukjent|stoff)$/.test(del[i + 1]?.slag ?? '')) { ut.push(e); return; }
    const naer = ((): Omtale | undefined => {
      let j = ut.length - 1; while (j >= 0 && (ut[j].slag === 'fyll' || ut[j].tekst === ',' || ut[j].tekst === ':')) j--;
      // «natronlut 2 M oppi kobbersulfaten, 20 mL»: kobbersulfaten står der alt, så mengden gjelder det som skal oppi
      if (ut[j]?.slag === 'stoff' && ut[j].bestemt && !ut[j].mengde && ut[j - 1]?.prep === 'i') { const q = ut.slice(0, j).findLastIndex((x) => x.slag === 'stoff' && !x.mengde); if (q >= 0) j = q; }
      const s = ut[j]; return s?.slag === 'stoff' && (!s.mengde || s.ubestemt || !e.mengde || PRESIS.test(e.mengde) && !PRESIS.test(s.mengde) && j < ut.length - 1) ? s : undefined;
    })();
    if (naer) { feste(naer, e); tomt(ut, del[i + 1]); return; }
    if (!e.mengde) { ut.push({ ...e, slag: 'maal' }); return; }
    // Ellers det stoffet som mangler en mengde, og helst et som måles slik
    const fri = ut.filter((x, n) => x.slag === 'stoff' && (!x.mengde || !!x.ubestemt) && !uten(ut, n) && !(x.bestemt && ut[n - 1]?.prep === 'i')), passer = fri.filter((x) => { const f = x.oppslag?.stoff?.fase; return !f || (VOLUM.test(e.mengde!) ? f !== 's' : MASSE.test(e.mengde!) ? f === 's' : true); });
    const s = (passer.length ? passer : fri).at(-1); if (!s || /^fortynn|^fyll|^spe/i.test(ut.findLast((x) => x.slag === 'handling')?.tekst ?? '') || del[i + 1]?.prep === 'fra' || del[i + 1]?.prep === 'av') { ut.push(e); return; }
    feste(s, e); tomt(ut, del[i + 1]);
  });
  return ut;
}
/** Når mengden er flyttet, er det ikke mer igjen av «hell i 50 ml». */
function tomt(ut: Omtale[], neste: Omtale | undefined): void {
  if (!skille(neste)) return; let j = ut.length - 1; while (j >= 0 && (ut[j].slag === 'fyll' || ut[j].prep === 'i')) j--;
  if (ut[j]?.slag === 'handling' && ut.slice(0, j).some((x) => x.slag === 'stoff') && /^(?:hell|legg|hent|bruk)$/.test(ut[j].h!)) ut.splice(j);
}

/** «Sand og salt, 20 g av hver» og «5 ml hver av eddik og vann»: mengden gjelder alle stoffene som er nevnt. */
function avHver(del: Omtale[]): Omtale[] {
  const i = del.findIndex((x, n) => x.slag === 'mengde' && !!x.mengde && /^(?:hver|hvert|kvar|kvart|begge|alle)$/i.test(del[n + 1]?.tekst ?? '') && !/^(?:ting|beholder)$/.test(del[n + 2]?.slag ?? '')); if (i < 0) return del;
  const m = { ...del[i], av: false, tekst: del[i].tekst.replace(/\s+av$/i, '') }, foran = del.slice(0, i).filter((x) => x.slag === 'stoff'), alle = foran.length ? foran : del.slice(i).filter((x) => x.slag === 'stoff'), l = alle.filter((x) => !x.mengde || x.ubestemt); if (!l.length) return del;
  // «Fehlings væske, 5 ml av hver»: den står i to flasker, I og II
  const to = l.length === 1 && / \(I \+ II\)/.test(l[0].oppslag?.stoff?.navn ?? '') ? ['I', 'II'].map((n): Omtale => { const navn = `${l[0].oppslag!.stoff!.navn.split(/s? /)[0]} ${n}`; return { ...l[0], navn, les: navn, oppslag: slaaOppRask(navn) }; }) : l;
  for (const x of to) feste(x, m); const slutt = del[i + 2]?.prep === 'av' ? i + 3 : i + 2;
  return [...del.slice(0, i), ...del.slice(slutt)].flatMap((x) => (x === l[0] ? to.length > 1 && l.length === 1 ? to : [x] : [x]));
}

/** «Like mye olje og vann, 30 ml» og «like mye eddik som vann, 20 ml»: mengden til slutt gjelder begge. I «20 ml eddik og like mye vann» er det mengden foran. */
function likeMye(del: Omtale[]): Omtale[] {
  const i = del.findIndex((x) => x.mengde === 'like'), foer = del.slice(0, Math.max(i, 0)).findLast((x) => x.slag === 'stoff'), neste = del[i + 1]; if (i < 0 || foer && !(foer.mengde && !foer.ubestemt && neste.slag === 'stoff' && !neste.mengde)) return del;
  if (foer) { feste(neste, { ...foer, styrke: undefined, varme: undefined, tekst: '' }); return del.filter((_, n) => n !== i); }
  const slutt = del.findIndex((x, n) => n > i && x.slag === 'handling'), l = del.slice(i, slutt < 0 ? undefined : slutt).filter((x) => x.slag === 'stoff'), m = l.at(-1); if (l.length < 2 || !m?.mengde || !m.tekst.endsWith(`, ${m.mengde}`)) return del;
  for (const x of l) if (!x.mengde) feste(x, { ...m, styrke: undefined, varme: undefined, tekst: '' }); return del.filter((_, n) => n !== i);
}

/** «Eddik og vann i forholdet 1:3» er 1 del eddik og 3 deler vann. */
function forhold(del: Omtale[]): Omtale[] {
  const i = del.findIndex((x, n) => /^forhold(?:et)?$/i.test(x.tekst) && /^\d+(?::\d+)+$/.test(del[n + 1]?.tekst ?? '')); if (i < 0) return del;
  const tall = del[i + 1].tekst.split(':'), l = del.filter((x) => x.slag === 'stoff'); if (l.length !== tall.length || l.some((x) => x.mengde && !x.ubestemt)) return del;
  l.forEach((x, n) => feste(x, { slag: 'mengde', fra: x.fra, til: x.til, tekst: '', mengde: `${tall[n]} ${tall[n] === '1' ? 'del' : 'deler'}` })); return [...del.slice(0, del[i - 1]?.prep === 'i' ? i - 1 : i), ...del.slice(i + 2)];
}

/** «Ha i både natron og eddik, 1 ts natron og 1 dl eddik»: hvert stoff skal i én gang, og det er omtalen med en mengde som gjelder. */
function toGanger(del: Omtale[]): Omtale[] {
  const ut: Omtale[] = [];
  const eget = (l: Omtale[], i: number): boolean => { for (let j = i + 1; l[j] && !skille(l[j]) && l[j].slag !== 'handling'; j++) if (l[j].prep === 'i' && (sted(l[j + 1]) || l[j + 1]?.annen)) return true; return false; };
  del.forEach((e, i) => {
    const id = e.oppslag?.stoff?.id; if (e.slag !== 'stoff' || !id || !e.mengde || e.ubestemt || e.av || uten(del, i)) { ut.push(e); return; }
    const j = ut.findIndex((x, n) => x.slag === 'stoff' && (!x.mengde || !!x.ubestemt) && !x.bestemt && !!x.oppslag?.stoff && sammeStoff(x.oppslag.stoff.id, id) && !uten(ut, n)), mellom = ut.slice(j + 1);
    if (j < 0 || mellom.some((x) => x.slag === 'handling' && !(/^(?:legg|hell|løs|hent|bruk)$/.test(x.h!) && ut.slice(0, j).every((y) => y.slag !== 'handling' || y.h === 'hent'))) && !(ut[j - 1]?.slag !== 'prep' && mellom.every((x) => x.slag !== 'handling')) || eget(ut, j) && eget(del, i) || del[i + 1]?.prep === 'med') { ut.push(e); return; }
    ut[j] = { ...e, fra: ut[j].fra, tekst: `${ut[j].tekst}, ${e.tekst}` };
  });
  return ut;
}

/** «200 ml vann med 5 % salt» er én løsning: styrken gjelder det som er løst, og mengden er hele løsningen. */
function losning(del: Omtale[]): Omtale[] {
  const i = del.findIndex((x, n) => sikker(x) && !!x.mengde && !x.styrke && del[n + 1]?.prep === 'med' && sikker(del[n + 2]) && !!del[n + 2].styrke && !del[n + 2].mengde); if (i < 0) return del;
  const a = del[i], b = del[i + 2], A = a.oppslag!.stoff!, B = b.oppslag!.stoff!; if (A.id !== 'H2O' && A.id !== B.id && !/løsning|vann$/i.test(a.navn ?? '')) return del;
  const ny = { ...b, fra: a.fra }; feste(ny, { ...a, styrke: undefined, varme: a.varme }); ny.tekst = `${a.tekst} med ${b.tekst}`; return [...del.slice(0, i), ny, ...del.slice(i + 3)];
}

/** Alt i rekkefølge: først hva som er stoffer og hva som er utenom, så hvilken mengde som hører til hva. */
export const rydd = (del: Omtale[]): Omtale[] => toGanger(likeMye(mengder(avHver(forhold(lose(losning(altsa(parenteser(maalord(bakfram(del)))))))))));

function feste(s: Omtale, m: Omtale): void {
  const foer = s.mengde; if (m.mengde) { s.mengde = m.mengde; s.ubestemt = m.ubestemt; s.maalord = m.maalord; } if (m.styrke) s.styrke = m.styrke; if (m.varme) s.varme = m.varme;
  let les = (s.les ?? s.tekst).replace(/^litt\s+|^en\s+/, ''); if (foer && m.mengde && les.startsWith(`${foer} `)) les = les.slice(foer.length + 1);
  s.les = [m.mengde, m.styrke, m.varme, les].filter(Boolean).join(' '); if (m.tekst) s.tekst += `, ${m.tekst}`;
}
