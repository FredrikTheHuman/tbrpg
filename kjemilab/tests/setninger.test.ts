/**
 * Hele setninger slik folk skriver dem. `setninger-runde1.json` til `setninger-runde3.json` er skrevet av folk som ikke kjenner laben, og `setninger-egne.json` av den som laget
 * setningstolken, med skrivefeil, dialekt, manglende tegn og flere grep i én setning. Fasiten er i kortformen til `sjekk` i setning-hjelp.ts.
 */
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { slaaOpp } from '../src/chem/oppslag.ts';
import { randvolum } from '../src/lab/catalog.ts';
import type { LabObject } from '../src/lab/types.ts';
import { etter, finnObjekt, finnUtstyrITekst, type TolkKontekst } from '../src/ui/finn.ts';
import { tolkKommando, type Kommando } from '../src/ui/kommandotolk.ts';
import { glassMed, sammeStoff } from '../src/ui/setning.ts';
import { reagenser } from '../src/ui/setningsramme.ts';
import { sagt, sjekk } from './setning-hjelp.ts';
import { benk, kort } from './ui-fraser-hjelp.ts';

const les = (navn: string): string[][] => JSON.parse(readFileSync(new URL(`./data/setninger-${navn}.json`, import.meta.url), 'utf8'));
const RUNDE = les('runde1'), RUNDE2 = les('runde2'), RUNDE3 = les('runde3'), EGNE = les('egne'), ALLE = [...RUNDE, ...RUNDE2, ...RUNDE3, ...EGNE].map(([t]) => t);
let k: TolkKontekst; const svar = new Map<string, Kommando>();
beforeAll(() => { k = benk().k(); for (const t of ALLE) svar.set(t, tolkKommando(t, k)); }, 180000);

describe('setningene får det svaret de skal ha', () => {
  it.each([['de 250 fra første ordprøve', RUNDE], ['de 251 fra andre ordprøve', RUNDE2], ['de 250 fra tredje ordprøve', RUNDE3], ['våre egne', EGNE]])('%s', (_, l) => {
    expect(l.flatMap(([t, skal, fasit]) => { const c = svar.get(t)!, f = sjekk(c, skal); return f.length ? [`«${t}» (${fasit ?? skal}): ${f.join(' | ')}. Fikk ${kort(c)}`] : []; })).toEqual([]);
  });
});

/** Ord som ikke betyr noe for laben. Lista er med vilje uavhengig av ordlistene i setningsord.ts, så et hull der blir synlig her. */
const SMAAORD = new Set(`hatt forsøket oppgave jeg eg æ du vi han hun man oss meg deg dere dokker eleven elevene læreren pappa mamma barna ungene bestemor klassen den det dem de der dette denne disse en ei et ett ein eit to tre fire fem og å så da når hvis om som at er var har hadde blir ble bli skal skulle ska vil ville kan kunne må få får fikk gjerne lyst til på i av med ved for fra frå opp oppi oppå ned nedi ut inn over under etter etterpå deretter først slutt sist siste samme same litt noe noen noko mye masse mer helt hele hel alt alle bare også kanskje sånn slik sånne altså mener nei ja jo takk please snill hei nå igjen sammen forsiktig godt sakte hver hvert andre annet nytt nye ny stor stort store liten lita lite lille små god halv halvt ca cirka omtrent rundt sin sitt mine min mitt han hans hennes dag rett fram frem bort videre ekstra vanlig vanlige klar ferdig egen andre ene begge disse her hit dit hva hvor hvordan kva korleis tenkte lurer trenger ønsker prøve prøver prøv the and of with into some cl dl ml mg kg gram liter desiliter milliliter kopp skje skjeer teskje teskjeer teskei spiseskje spiseskjeer klype dråpe dråper bit biter pose pakke boks flaske stk stykk stykker knapp neve never klunk skvett porsjon halvt hvilken mol molar grader varmt varm kaldt kald lunkent lunka kokende iskaldt romtemperert prosent konsentrert fortynnet minutter timer natta enda eller resten pluss dråpevis kjempeliten hjemmelaget seg par halve kaffekopp glas tilsatt mor både typen typ istedenfor bitte lærer`.split(/\s+/));
/** Hvor i glasset, hvor det kommer fra, og hva det står på: «på toppen», «fra peisen», «på benken». */
const STED = /^(?:toppen|bunnen|midten|kanten|benken|bordet|peisen|skapet|kjøleskapet|springen|kjøkkenet|skjea|småbiter|haug|kantene|størrelse|ert|tak|fall|fingeren|apoteket|garasjen|stranda|nederst|øverst)$/;
/** Verb: om grepet er utført, ser fasiten etter. Her telles bare stoffer, ting og andre innholdsord. */
const VERB = /^(?:(?:opp|av|ned|over|til)?(?:ta|ha|hell|hæll|legg|putt|slipp|stikk|dypp|sett|hiv|kast|sleng|dryss|drypp|strø|bland|miks|mix|rør|rist|visp|løs|varm|kok|smelt|kjøl|tenn|antenn|brenn|fyr|knus|mos|mal|riv|skjær|klipp|kutt|krøll|del|klem|skvis|skrap|spiss|sprøyt|press|sprut|spray|hent|finn|gi|bruk|lag|få|fyll|mål|vei|test|sjekk|tilsett|pipetter|overfør|titrer|filtrer|dekanter|bobl|fortynn|spe|tøm|vask|rens|skyll|hold|blås|led|send|kjør|pøs|møt|reager|se|spis|smuldr|fjern|flytt|rydd|skru|slå|la|gjør|vent|start|stopp|lukt|smak|lur|hopp|skyv|dump|plump|stapp|bløtlegg|ligg|stå|vær|koble|vis|hjelp|angre|begynn|løft|snu|heng|puss|gni|tørk|bytt|øs|dra|trekk|sug|spyl|plasser|damp|inndamp|skje|skjer|tok|spør|fukt|dyrk|tilsatt|endr|dropp)(?:e|er|es|r|s|t|te|a|des|ar|ert|erer|ere)?)$/;
/** Det setningen handler om, og det svaret må ha i seg for at ordet er brukt. */
const BRUKT: [RegExp, RegExp][] = [
  [/^temperaturen$/, /"termometer|°C/], [/^gass(?:en)?$/, /"a":"test"|CO2/], [/^flammen$/, /"a":"tenn"|"flamme"/], [/^varmen$/, /"felt":"varme"/], [/^fullt$/, /"verdi":350/], [/^sugerør$/, /"sub":"CO2"/], [/^dobbelt$/, /"mL":100.*"mL":50/],
  [/^(?:pipette|glasstav(?:en)?|spatel)$/, /"drops"|"a":"r(?:ør|ist)"/], [/^(?:innholdet|blandingen|blanding|løsningen|løsning)$/, /"a":"(?:hell|rør|plasser|filtrer|tilsett)"/], [/^(?:begeret|begerglass?|glass|glasset|glass|kolben|flaska|bollen|kasserollen|bøtta|koppen)$/, /"(?:til|id|fra)":"(?:beger|kolbe|glasskar)\d/],
  [/^glass$/, /"mL":(?:100|200)\b/], [/^fargen?$/, /"sub":/], // «et halvt glass vann» er en mengde, og fargen viser seg når stoffene er blandet
  [/^tett$/, /propp/], [/^halvparten$/, /"a":"hell".*"mL"/], [/^saften$/, /saft|juice/], [/^høyt$/, /"mL":200/], [/^tomme?$/, /"(?:til|id)":"(?:beger2|kolbe1)"/], [/^minste$/, /beger2/], [/^overskudd$/, /overskudd/],
  // To ord for det samme, og stoffer som heter noe annet i laben
  [/^jod$/, /jodlosning/], [/^sprudlende$|^vann$/, /mineralvann/], [/^tartar$/, /KHtartrat/], [/^plenen$|^kalk$/, /hagekalk/], [/^tablett$|^oppvaskmaskinen$/, /oppvasktablett/], [/^avkalker$|^kaffetrakteren$/, /sulfaminsyre/], [/^fehlings$|^væske$/, /fehling-1.*fehling-2/], [/^(?:lim|slim)$/, /pva-losning|hobbylim/], [/^saltvann$/, /fysiologisk_saltvann/], [/^luft$/, /"a":"tenn"/], [/^gjennom$/, /"a":"filtrer"/], [/^smør$/, /"sub":"vaselin"/],
  [/^salmiakk$/, /"NH3"/], [/^telysbit$/, /parafin/], [/^sur$/, /phelektrode/], [/^shotglass$/, /"mL":40\b/], [/^kilo$/, /"g":500\b/], [/^desi$/, /"mL":(?:50|200)\b/], [/^kork$/, /"mL":15\b/], [/^ruter$/, /"g":10\b/], [/^riskorn$/, /"g":0\.02\b/],
  [/^halvfullt?$/, /"mL":(?:50|100|125)\b/], [/^like$/, /"mL":(\d+)\b.*"mL":\1\b/], [/^forholdet$/, /"mL":20\b.*"mL":60\b/], [/^vann$/, /"a":"tøm"/],
];
const ordene = (t: string): string[] => t.normalize('NFKC').replace(/(\d)(ml|dl|cl|g|mg|kg|l|m|cm)(?![\p{L}])/giu, '$1 $2 ').replace(/é/g, 'e').split(/[^\p{L}\d()+-]+/u).filter(Boolean);
const leste = new Map<string, { id: string[]; ting?: string; paa: string[] }>();
const lest = (bit: string) => {
  let x = leste.get(bit); if (x) return x; const s = slaaOpp(bit), o = finnObjekt(bit, k);
  leste.set(bit, x = { id: [s.stoff, ...s.forslag.map((y) => y.stoff), k.kjemi.tolk(bit).stoff].flatMap((y) => (y ? [y.id] : [])), ting: finnUtstyrITekst(bit)?.def.id, paa: o ? [o.id] : [] }); return x;
};
/** Innholdsordene svaret verken bruker, sier noe om eller spør om. */
function borte(t: string, c: Kommando): string[] {
  if (c.slag === 'ukjent' || c.slag === 'styring' || c.slag === 'apne') return [];
  const l = ordene(t), sies = sagt(c).toLowerCase(), spor = JSON.stringify(c.handlinger) + (c.slag === 'utstyr' ? `"${c.def.id}"` : '') + (c.slag === 'velg' ? `"id":"${c.objekt.id}" ${c.svar}` : ''), R = reagenser(c), brukt = new Set<number>(), alt = `${spor} ${JSON.stringify(R)} ${sies}`;
  // Et stoff som alt står i et glass, er brukt når glasset er det
  const inne = k.objekter.filter((o) => spor.includes(`"${o.id}"`)), harInne = (id: string) => inne.some((o) => glassMed(k, id).includes(o));
  let uten = false, lager = false;
  for (let i = 0; i < l.length; i++) {
    const x = l[i].toLowerCase(); if (/^(?:uten|ikke|ikkje|stedet)$/.test(x)) { uten = true; brukt.add(i); continue; } if (/^(?:bare|men|og|heller)$/.test(x)) uten = false;
    if (/^lage?$/.test(x)) lager = true; if (/^(?:av|med)$/.test(x) && lager) { for (let j = 0; j < i; j++) brukt.add(j); lager = false; } // «lag slim av …»: navnet på det som blir laget
    for (let n = Math.min(3, l.length - i); n > 0; n--) {
      const s = lest(l.slice(i, i + n).join(' ')), treff = s.id.some((y) => R.some((r) => sammeStoff(y, r.sub)));
      if (uten ? s.id.length > 0 && !treff : treff || s.id.some(harInne) || !!s.ting && spor.includes(`"${s.ting}"`) || s.paa.some((y) => spor.includes(`"${y}"`))) for (let j = i; j < i + n; j++) brukt.add(j);
    }
  }
  const nevnt = (x: string) => sies.includes(x.length > 4 ? x.replace(/(?:ene|en|et|er|a)$/, '') : x);
  return l.filter((ord, i) => { const x = ord.toLowerCase(); return !brukt.has(i) && x.length > 2 && !/^\d/.test(x) && !SMAAORD.has(x) && !STED.test(x) && !VERB.test(x) && !nevnt(x) && !BRUKT.some(([re, m]) => re.test(x) && m.test(alt)); });
}

describe('ingenting blir borte i det stille', () => {
  it('hvert innholdsord er brukt, nevnt i beskjeden eller spurt om', () => {
    expect(ALLE.flatMap((t) => { const b = borte(t, svar.get(t)!); return b.length ? [`«${t}»: ${b.join(', ')}. Fikk ${kort(svar.get(t)!)} ${sagt(svar.get(t)!)}`] : []; })).toEqual([]);
  }, 180000);
  it('et ord laben ikke kjenner, nevnes alltid i svaret', () => {
    const uten: string[] = [];
    for (const t of ALLE) for (const m of [`${t} og litt flogiston`, `ta 5 g flogiston, ${t}`]) { const c = tolkKommando(m, k); if (c.slag !== 'styring' && !/flogiston/i.test(sagt(c)) && c.slag !== 'ukjent') uten.push(`${m} → ${kort(c)}`); }
    expect(uten).toEqual([]);
  }, 180000);
  it('et stoff som legges til sist, kommer med', () => {
    const uten: string[] = [];
    for (const t of ALLE) { const c = tolkKommando(`${t}, og så 3 g kaliumnitrat`, k); if (c.slag !== 'ukjent' && !reagenser(c).some((r) => r.sub === 'KNO3' && r.g === 3) && !/kaliumnitrat/i.test(sagt(c))) uten.push(`${t} → ${kort(c)}`); }
    expect(uten).toEqual([]);
  }, 180000);
});

describe('glass og beskjeder', () => {
  it.each([['ha 20 ml vann i begeret og 5 ml saltsyre i kolben'], ['ha 5 g sukker i et beger og 5 g salt i et annet'], ['ha 10 ml vann i et reagensrør og 10 ml sprit i det andre'], ['salt i vann og sukker i et annet glass']])('to glass: %s', (t) => {
    const l = tolkKommando(t, k).handlinger.flatMap((a) => (a.a === 'tilsett' ? [a.til] : [])); expect(new Set(l).size).toBe(2);
  });
  it('halvparten helles fra glasset det er blandet i', () => {
    const l = tolkKommando('løs 0,5 g kaliumpermanganat i 200 ml vann og hell halvparten i kolben', k).handlinger, blandet = l.find((a) => a.a === 'tilsett'), hell = l.find((a) => a.a === 'hell');
    expect(hell).toMatchObject({ fra: blandet?.a === 'tilsett' ? blandet.til : '', til: 'kolbe1', mL: 100 });
  });
  it('glasset rommer det som skal i det, ellers sier laben fra', () => {
    const over: string[] = [];
    for (const t of ALLE) {
      const c = svar.get(t)!; if (c.slag === 'ukjent') continue; const kn = etter(k, c.handlinger);
      for (const o of kn.objekter.filter((x): x is LabObject => !!x.mix || c.handlinger.some((a) => a.a === 'tilsett' && a.til === x.id))) { const gass = c.handlinger.reduce((s, a) => s + (a.a === 'tilsett' && a.til === o.id && k.kjemi.stoff(a.hva.sub)?.fase === 'g' ? a.hva.mL ?? 0 : 0), 0), mL = (kn.innhold?.(o)?.mL ?? 0) - gass; if (c.handlinger.some((a) => a.a === 'tilsett' && a.til === o.id && k.kjemi.stoff(a.hva.sub)?.fase !== 'g') && mL > (o.type === 'alkoholbrenner' ? 110 : randvolum(o)) && !/renner over|rommer/.test(sagt(c))) over.push(`${t}: ${Math.round(mL)} mL i ${o.type} ${o.storrelse}`); }
    }
    expect(over).toEqual([]);
  });
  it('en beskjed er alltid ferdig utfylt, og bruker ikke et stoffnavn som navn på et glass', () => {
    const gale: string[] = [];
    for (const t of ALLE) for (const m of [t, t.slice(0, t.length >> 1), t.slice(0, (t.length * 3) >> 2)]) { const s = sagt(tolkKommando(m, k)); if (/undefined|NaN|\[object|null/.test(s) || /«(?:[a-zæøå]+ )*CuSO₄/.test(s) && !/CuSO/i.test(m)) gale.push(`${m} → ${s}`); }
    expect(gale).toEqual([]);
  }, 180000);
  it('en halv setning gir forslag som hører til det som står der', () => {
    const c = tolkKommando('hell xyz i vannet', k); expect(c.slag).toBe('ukjent'); expect(sagt(c)).toContain('xyz');
  });
});

it('lista oppdateres mens man skriver: en setning tolkes på under 5 ms', () => {
  // Prosessortid, og den raskeste av tre, for maskinen kan ha annet å gjøre. Halen er ny hver gang, så svaret ikke bare er husket
  const bruk = (t: string) => { const a = process.cpuUsage(); tolkKommando(t, k); const b = process.cpuUsage(a); return (b.user + b.system) / 1000; };
  const tid = ALLE.map((t) => Math.min(...[7, 8, 9].map((n) => bruk(`${t} i ${n} minutter`)))).sort((a, b) => a - b);
  expect(tid[tid.length >> 1]).toBeLessThan(5);
}, 180000);
