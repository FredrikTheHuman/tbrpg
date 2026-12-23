/**
 * Hele setninger slik folk skriver dem. `setninger-runde1.json` er skrevet av en som ikke kjenner laben, og `setninger-egne.json` av den som laget
 * setningstolken, med skrivefeil, dialekt, manglende tegn og flere grep i én setning. Fasiten er i kortformen til `sjekk` i setning-hjelp.ts.
 */
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { slaaOpp } from '../src/chem/oppslag.ts';
import { randvolum } from '../src/lab/catalog.ts';
import type { LabObject } from '../src/lab/types.ts';
import { etter, finnUtstyrITekst, type TolkKontekst } from '../src/ui/finn.ts';
import { tolkKommando, type Kommando } from '../src/ui/kommandotolk.ts';
import { sammeStoff } from '../src/ui/setning.ts';
import { reagenser } from '../src/ui/setningsramme.ts';
import { sagt, sjekk } from './setning-hjelp.ts';
import { benk, kort } from './ui-fraser-hjelp.ts';

const les = (navn: string): string[][] => JSON.parse(readFileSync(new URL(`./data/setninger-${navn}.json`, import.meta.url), 'utf8'));
const RUNDE = les('runde1'), EGNE = les('egne'), ALLE = [...RUNDE, ...EGNE].map(([t]) => t);
let k: TolkKontekst; const svar = new Map<string, Kommando>();
beforeAll(() => { k = benk().k(); for (const t of ALLE) svar.set(t, tolkKommando(t, k)); }, 60000);

describe('setningene får det svaret de skal ha', () => {
  it.each([['de 250 fra første ordprøve', RUNDE], ['våre egne', EGNE]])('%s', (_, l) => {
    expect(l.flatMap(([t, skal, fasit]) => { const c = svar.get(t)!, f = sjekk(c, skal); return f.length ? [`«${t}» (${fasit ?? skal}): ${f.join(' | ')}. Fikk ${kort(c)}`] : []; })).toEqual([]);
  });
});

/** Ord som ikke betyr noe for laben. Lista er med vilje uavhengig av ordlistene i setningsord.ts, så et hull der blir synlig her. */
const SMAAORD = new Set(`jeg eg æ du vi han hun man oss meg deg dere dokker eleven elevene læreren pappa mamma barna ungene bestemor klassen den det dem de der dette denne disse en ei et ett ein eit to tre fire fem og å så da når hvis om som at er var har hadde blir ble bli skal skulle ska vil ville kan kunne må få får fikk gjerne lyst til på i av med ved for fra frå opp oppi oppå ned nedi ut inn over under etter etterpå deretter først slutt sist siste samme same glass litt noe noen noko mye masse mer helt hele hel alt alle bare også kanskje sånn slik sånne altså mener nei ja jo takk please snill hei nå igjen sammen forsiktig godt sakte hver hvert andre annet nytt nye ny tom tomt stor stort store liten lita lite lille små god del halv halvt ca cirka omtrent rundt sin sitt mine min mitt han hans hennes dag rett fram frem bort videre ekstra vanlig vanlige klar ferdig egen andre ene begge disse her hit dit hva hvor hvordan kva korleis skjer møter tenkte lurer trenger ønsker prøve prøver prøv legge the and of with into some a cl dl ml mg kg gram g l liter desiliter milliliter kopp skje skjeer ts ss teskje teskjeer spiseskje spiseskjeer klype dråpe dråper bit biter pose pakke boks stk stykk stykker knapp neve never klunk skvett porsjon mol molar grader varmt varm kaldt kald lunkent lunka kokende iskaldt romtemperert prosent konsentrert fortynnet minutter timer natta`.split(/\s+/));
/** Verb: om grepet er utført, ser fasiten etter. Her telles bare stoffer, ting og andre innholdsord. */
const VERB = /^(?:(?:opp|av|ned|over|til)?(?:ta|ha|hell|legg|putt|slipp|stikk|dypp|sett|hiv|kast|sleng|dryss|drypp|strø|bland|miks|mix|rør|rist|visp|løs|varm|kok|smelt|kjøl|tenn|antenn|brenn|fyr|knus|mos|mal|riv|skjær|klipp|kutt|krøll|del|klem|press|sprut|spray|hent|finn|gi|bruk|lag|få|fyll|mål|vei|test|sjekk|sett|tilsett|pipetter|overfør|titrer|filtrer|dekantér|dekanter|fortynn|spe|tøm|vask|rens|skyll|hold|blås|led|send|kjør|pøs|møt|reager|se|spis|smuldr|fjern|flytt|rydd|skru|slå|la|gjør|vent|start|stopp|lukt|smak|lur|lyst|hopp|skyv|dump|plump|stapp|bløtlegg|ligg|stå|koble|koke?s?|vis|hjelp|angre|kan|begynn|løft|snu|heng|puss|gni|tørk|bytt|øs|dra|trekk|sug|spyl|plasser|syd|damp|inndamp)(?:e|er|es|r|s|t|te|a|des|ar|ert|erer|ere)?)$/;
const ordene = (t: string): string[] => t.normalize('NFKC').replace(/(\d)(ml|dl|cl|g|mg|kg|l|m|cm)(?![\p{L}])/giu, '$1 $2 ').split(/[^\p{L}\d()+-]+/u).filter(Boolean);
/** Innholdsordene svaret verken bruker, sier noe om eller spør om. */
function borte(t: string, c: Kommando): string[] {
  if (c.slag === 'ukjent' || c.slag === 'styring' || c.slag === 'apne' || c.slag === 'velg') return [];
  const l = ordene(t), sies = sagt(c).toLowerCase(), spor = JSON.stringify(c.handlinger) + (c.slag === 'utstyr' ? `"${c.def.id}"` : ''), R = reagenser(c), brukt = new Set<number>();
  for (let n = 5; n > 0; n--) for (let i = 0; i + n <= l.length; i++) {
    const bit = l.slice(i, i + n).join(' '), s = slaaOpp(bit), u = finnUtstyrITekst(bit), id = [s.stoff, ...s.forslag.map((x) => x.stoff)].flatMap((x) => (x ? [x.id] : []));
    const tolk = k.kjemi.tolk(bit).stoff?.id, treff = R.some((r) => [...id, ...(tolk ? [tolk] : [])].some((x) => sammeStoff(x, r.sub)));
    if (treff || u && spor.includes(`"${u.def.id}"`) || k.objekter.some((o) => spor.includes(`"${o.id}"`) && [k.navn(o), k.def(o)?.navn, k.def(o)?.bestemt, o.etikett].some((x) => x?.toLowerCase() === bit.toLowerCase()))) for (let j = i; j < i + n; j++) brukt.add(j);
  }
  return l.filter((x, i) => !brukt.has(i) && x.length > 2 && !/^\d/.test(x) && !SMAAORD.has(x.toLowerCase()) && !VERB.test(x.toLowerCase()) && !sies.includes(x.toLowerCase()));
}

describe('ingenting blir borte i det stille', () => {
  it('hvert innholdsord er brukt, nevnt i beskjeden eller spurt om', () => {
    expect(ALLE.flatMap((t) => { const b = borte(t, svar.get(t)!); return b.length ? [`«${t}»: ${b.join(', ')}. Fikk ${kort(svar.get(t)!)} ${sagt(svar.get(t)!)}`] : []; })).toEqual([]);
  });
  it('et ord laben ikke kjenner, nevnes alltid i svaret', () => {
    const uten: string[] = [];
    for (const t of ALLE) for (const m of [`${t} og litt flogiston`, `ta 5 g flogiston, ${t}`]) { const c = tolkKommando(m, k); if (c.slag !== 'styring' && !/flogiston/i.test(sagt(c)) && c.slag !== 'ukjent') uten.push(`${m} → ${kort(c)}`); }
    expect(uten).toEqual([]);
  }, 60000);
  it('et stoff som legges til sist, kommer med', () => {
    const uten: string[] = [];
    for (const t of ALLE) { const c = tolkKommando(`${t}, og så 3 g kaliumnitrat`, k); if (c.slag !== 'ukjent' && !reagenser(c).some((r) => r.sub === 'KNO3' && r.g === 3) && !/kaliumnitrat/i.test(sagt(c))) uten.push(`${t} → ${kort(c)}`); }
    expect(uten).toEqual([]);
  }, 60000);
});

describe('glass og beskjeder', () => {
  it('glasset rommer det som skal i det, ellers sier laben fra', () => {
    const over: string[] = [];
    for (const t of ALLE) {
      const c = svar.get(t)!; if (c.slag === 'ukjent') continue; const kn = etter(k, c.handlinger);
      for (const o of kn.objekter.filter((x): x is LabObject => !!x.mix || c.handlinger.some((a) => a.a === 'tilsett' && a.til === x.id))) { const mL = kn.innhold?.(o)?.mL ?? 0; if (c.handlinger.some((a) => a.a === 'tilsett' && a.til === o.id && k.kjemi.stoff(a.hva.sub)?.fase !== 'g') && mL > randvolum(o) && !/renner over|rommer/.test(sagt(c))) over.push(`${t}: ${Math.round(mL)} mL i ${o.type} ${o.storrelse}`); }
    }
    expect(over).toEqual([]);
  });
  it('en beskjed er alltid ferdig utfylt, og bruker ikke et stoffnavn som navn på et glass', () => {
    const gale: string[] = [];
    for (const t of ALLE) for (const m of [t, t.slice(0, t.length >> 1), t.slice(0, (t.length * 3) >> 2)]) { const s = sagt(tolkKommando(m, k)); if (/undefined|NaN|\[object|null/.test(s) || /«(?:[a-zæøå]+ )*CuSO₄/.test(s) && !/CuSO/i.test(m)) gale.push(`${m} → ${s}`); }
    expect(gale).toEqual([]);
  }, 60000);
  it('en halv setning gir forslag som hører til det som står der', () => {
    const c = tolkKommando('hell xyz i vannet', k); expect(c.slag).toBe('ukjent'); expect(sagt(c)).toContain('xyz');
  });
});

it('lista oppdateres mens man skriver: en setning tolkes på under 5 ms', () => {
  // Prosessortid, ikke klokketid, for maskinen kan ha annet å gjøre. Setningene er nye for mellomlagrene
  const l = ALLE.map((t) => `${t} i 7 minutter`), tid = l.map((t) => { const a = process.cpuUsage(); tolkKommando(t, k); const b = process.cpuUsage(a); return (b.user + b.system) / 1000; }).sort((a, b) => a - b);
  expect(tid[tid.length >> 1]).toBeLessThan(5);
}, 60000);
