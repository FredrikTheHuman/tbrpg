/**
 * Kjører et forsøk hodeløst gjennom avspilleren, akkurat slik demoen vises, og samler alt som ikke stemmer.
 * Brukes av testene og av tools/kjemi/forsok.ts. Importerer ikke vitest.
 *
 *   const r = kjorForsok(forsok);  expect(r.feil.map(feiltekst)).toEqual([]);
 */
import { plassfeil } from './handbok-benk.ts';
import { ordensfeil } from './handbok-orden.ts';
import { substance } from '../src/chem/registry.ts';
import type { Reagens } from '../src/chem/types.ts';
import { Runner } from '../src/handbook/runner.ts';
import type { Forsok } from '../src/handbook/types.ts';
import { kryssISikte } from '../src/lab/ark.ts';
import { CATALOG, finnUtstyr } from '../src/lab/catalog.ts';
import { condObjekter, fargeSett } from '../src/lab/conditions.ts';
import type { Action, Cond, ObjId, WorldEvent } from '../src/lab/types.ts';
import { World } from '../src/lab/world.ts';

export interface Feil {
  hvor: 'lister' | 'tekst' | 'oppsett' | number; // steg er 1-basert, som i heftet
  hva: string;
  /** Kravet som ikke holdt, og det som faktisk ble målt. */
  krav?: string; observert?: string;
}
export interface Handlingslinje { action: Action; t0: number; t1: number; resultat?: string; avbrutt?: string }
export interface StegRapport {
  nr: number; t0: number; t1: number; handlinger: Handlingslinje[];
  hendelser: { t: number; obj: ObjId; id: string; tekst: string; ligning?: string }[];
  meldinger: { t: number; niva: string; tekst: string }[];
  malinger: { navn: string; verdi: number; enhet: string }[];
  /** Glassene og instrumentene som er endret i steget. */
  benk: string[];
  forvent: { hva: string; ok: boolean; observert: string }[];
}
export interface Rapport {
  id: string; feil: Feil[];
  /** Ting forfatteren bør se på, men som ikke stopper testen. */
  advarsler: string[];
  oppsett: StegRapport; steg: StegRapport[];
  /** Simulert tid og regnetid i sekunder. */
  simTid: number; veggTid: number;
  /** Steget kjøringen var kommet til da regnetiden tok slutt. Resten av forsøket er ikke prøvd. */
  stoppet?: number;
}
export interface RiggValg {
  /** Stopp etter dette steget (1-basert). */
  tilSteg?: number;
  /** Kalles etter hvert steg med verden slik den er da. */
  etterSteg?: (nr: number, w: World) => void;
  /** Maks regnetid i sekunder før kjøringen gir opp. Utelatt: 60. */
  maksSek?: number;
}

const n = (v: number, d = 3): string => (v === 0 ? '0' : Math.abs(v) < 1e-3 || Math.abs(v) >= 1e5 ? v.toExponential(d - 1) : String(+v.toPrecision(d))).replace('.', ',');
const farge = (w: World, id: ObjId, lag?: 'polar' | 'upolar') => { const f = fargeSett(w, id, lag); return `${f.hex} (kulør ${f.hue === null ? '–' : Math.round(f.hue)}, metning ${f.metning.toFixed(2)}, lyshet ${f.lyshet.toFixed(2)})`; };

/** Alt man kan måle på ett objekt, på én linje. */
export function beskrivObjekt(w: World, id: ObjId): string {
  const o = w.objekt(id);
  if (!o) return `${id}: finnes ikke`;
  const ut: string[] = [], a = w.reading(id);
  if (o.mix && !o.mix.isEmpty) {
    const x = w.analyse(id);
    if (o.mix.volume > 1e-3) ut.push(`${n(o.mix.volume, 4)} mL`);
    if (x.pH !== null) ut.push(`pH ${x.pH.toFixed(2).replace('.', ',')}`);
    ut.push(`${n(o.mix.state.T - 273.15, 3)} °C`);
    if (o.mix.volume > 1e-3 || x.solids.length) ut.push(farge(w, id));
    const v = w.visuell(id), turb = Math.max(0, ...v.lag.map((l) => l.turbiditet));
    if (turb > 0.01) ut.push(`uklar ${n(turb, 2)}/cm`);
    if (x.solids.length) ut.push(`fast: ${x.solids.map((s) => `${s.id} ${n(s.g)} g`).join(', ')}`);
    const sp = x.species.filter((s) => s.c > 1e-5 && !['H2O', 'N2', 'O2'].includes(s.id)).sort((p, q) => q.c - p.c).slice(0, 7);
    if (sp.length) ut.push(`løst: ${sp.map((s) => `${s.id} ${n(s.c, 3)}`).join(', ')} M`);
    const g = o.mix.state.gas, gass = Object.keys(g).filter((k) => !['N2', 'O2', 'H2O'].includes(k) && o.mix!.conc(`g:${k}`) > 0.001);
    if (gass.length) ut.push(`gass: ${gass.map((k) => `${k} ${n(o.mix!.conc(`g:${k}`), 2)} bar`).join(', ')}`);
  }
  if (a) ut.push(`viser ${a.tekst} ${a.enhet}`.trim());
  if (o.state.tent) ut.push('brenner'); else if (o.state.glor) ut.push('gløder');
  if (typeof o.state.farge === 'string') ut.push(`farge ${o.state.farge}`);
  return `${id} [${w.navn(o)}${o.parent ? ` i ${o.parent.id}` : ''}]: ${ut.join(' | ') || 'tom'}`;
}

/** Grovt fingeravtrykk: endres når det har skjedd noe man ville merket. */
function spor(w: World, id: ObjId): string {
  const o = w.objekt(id)!, m = o.mix, x = m && !m.isEmpty ? w.analyse(id) : null;
  return JSON.stringify([w.reading(id)?.tekst, o.parent?.id, !!o.state.tent, x && [Math.round(m!.volume * 5), x.pH?.toFixed(1), Math.round(m!.state.T / 2), x.solids.map((s) => s.id + n(s.g, 2)), x.species.filter((s) => s.c > 1e-3).map((s) => s.id).sort()]]);
}

/** Betingelsen skrevet som et krav: «pH i kolbe > 6». */
export function condTekst(c: Cond): string {
  switch (c.t) {
    case 'tid': return `${c.s} s har gått`;
    case 'temp': return `T(${c.obj}) ${c.op} ${n(c.C)} °C`;
    case 'pH': return `pH(${c.obj}) ${c.op} ${n(c.v)}`;
    case 'kons': return `[${c.ref}] i ${c.obj} ${c.op} ${n(c.v)}`;
    case 'mol': return `n(${c.ref}) i ${c.obj} ${c.op} ${n(c.v)} mol`;
    case 'volum': return `V(${c.obj}) ${c.op} ${n(c.mL)} mL`;
    case 'farge': return `farge ${c.ved ? `ved ${c.ved}n ` : ''}i ${c.obj}: ${[c.hue && `kulør ${c.hue.join('–')}`, c.metningMin !== undefined && `metning ≥ ${c.metningMin}`, c.metningMax !== undefined && `metning ≤ ${c.metningMax}`, c.lyshetMin !== undefined && `lyshet ≥ ${c.lyshetMin}`, c.lyshetMax !== undefined && `lyshet ≤ ${c.lyshetMax}`].filter(Boolean).join(', ')}`;
    case 'hendelse': return `hendelsen «${c.id}»${c.obj ? ` i ${c.obj}` : ''}`;
    case 'fast': return `${c.sub}(s) i ${c.obj} ≥ ${n(c.minG ?? 1e-4)} g`;
    case 'maler': return `${c.obj} viser ${c.min !== undefined ? `≥ ${n(c.min, 4)}` : ''}${c.min !== undefined && c.max !== undefined ? ' og ' : ''}${c.max !== undefined ? `≤ ${n(c.max, 4)}` : ''}`;
    case 'plassert': return `${c.obj} sitter i ${c.i}${c.slot ? ` (${c.slot})` : ''}`;
    case 'koblet': return `${c.ting.join(', ')} koblet: ${c.form}`;
    case 'kryss': return `krysset under ${c.obj} ${c.synlig ? 'synes' : 'er borte'}`;
    case 'finnes': return `${c.antall ?? 1} × ${c.type} på benken`;
    case 'tilstand': return c.min !== undefined || c.max !== undefined ? `${c.obj}.${c.felt} ${c.min !== undefined ? `≥ ${n(c.min)}` : ''}${c.min !== undefined && c.max !== undefined ? ' og ' : ''}${c.max !== undefined ? `≤ ${n(c.max)}` : ''}` : `${c.obj}.${c.felt} = ${JSON.stringify(c.verdi)}`;
    case 'ikke': return `IKKE (${condTekst(c.av)})`;
    case 'og': return c.av.map(condTekst).join(' OG ');
    case 'eller': return `(${c.av.map(condTekst).join(' ELLER ')})`;
  }
}
/** Hva som faktisk er tilfellet for det betingelsen spør om. */
export function maltFor(w: World, c: Cond): string {
  switch (c.t) {
    case 'og': case 'eller': return c.av.map((x) => `${w.test(x) ? 'ok' : 'NEI'}: ${maltFor(w, x)}`).join('; ');
    case 'kons': { const m = w.objekt(c.obj)?.mix; return m ? `[${c.ref}] = ${n(m.conc(c.ref))}` : `${c.obj} finnes ikke eller har ikke innhold`; }
    case 'mol': { const m = w.objekt(c.obj)?.mix; return m ? `n(${c.ref}) = ${n(m.mol(c.ref))} mol` : `${c.obj} finnes ikke eller har ikke innhold`; }
    case 'temp': { const o = w.objekt(c.obj); return `T = ${n(o?.mix ? o.mix.state.T - 273.15 : w.reading(c.obj)?.verdi ?? NaN, 4)} °C`; }
    case 'farge': { const o = w.objekt(c.obj); return !o ? `${c.obj} finnes ikke` : o.mix ? farge(w, c.obj, c.lag) : String(o.state.farge); }
    case 'hendelse': return `hendelser${c.obj ? ` i ${c.obj}` : ''}: ${[...w.hendelser.keys()].filter((k) => (c.obj ? k.startsWith(`${c.obj}|`) : !k.includes('|')) && !k.startsWith('meld:')).map((k) => (c.obj ? k.slice(c.obj.length + 1) : k)).join(', ') || 'ingen'}`;
    case 'tilstand': return JSON.stringify(c.felt.split('.').reduce<any>((o, k) => o?.[k], w.objekt(c.obj)?.state)) ?? 'udefinert';
    case 'plassert': { const p = w.objekt(c.obj)?.parent; return p ? `i ${p.id} (${p.slot})` : 'står fritt'; }
    case 'kryss': { const k = kryssISikte(w, c.obj); return k === null ? `det ligger ikke noe kryss under ${c.obj}` : `kontrasten er ${n(100 * k, 2)} %`; }
    case 'tid': return `t = ${n(w.t)} s`;
    case 'finnes': return `${[...w.objects.values()].filter((o) => o.type === finnUtstyr(c.type)?.id).length} stk`;
    default: return condObjekter(c).map((id) => beskrivObjekt(w, id)).join('; ');
  }
}
export const feiltekst = (f: Feil): string => `${typeof f.hvor === 'number' ? `Steg ${f.hvor}` : f.hvor}: ${f.hva}${f.krav ? ` | krav: ${f.krav}` : ''}${f.observert ? ` | observert: ${f.observert}` : ''}`;

// ---------------------------------------------------------------- HMS

/** Ord som må stå i HMS-teksten når faren inntreffer. */
const OMTALT: [RegExp, RegExp][] = [
  [/svovelsyra?!|konsentrert svovelsyre/i, /svovelsyre/i], [/klorgass|gassen er klor/i, /klor/i], [/kloramin/i, /kloramin|ammoniakk/i], [/nitrogendioksid/i, /nitrogen|nitrøs/i],
  [/hydrogensulfid/i, /hydrogensulfid|sulfid/i], [/svoveldioksid/i, /svoveldioksid/i], [/bromdamp/i, /brom/i], [/karbonmonoksid/i, /karbonmonoksid/i],
  [/reagerer voldsomt med vann|reagerer eksplosivt/i, /litium|natrium|kalium|alkalimetall/i], [/knallgass|hydrogen siver/i, /knallgass|hydrogen/i],
  [/brennbar damp/i, /brennbar|brannfarlig|antenn/i], [/varmt glass/i, /varm/i], [/blåsyre|hydrogencyanid/i, /cyanid/i], [/proppen spretter|trykk i flaska/i, /trykk/i], [/tilbakeslag/i, /tilbakeslag|suges/i], [/kortslutning/i, /kortslut/i],
];
function omtalt(tekst: string, hms: string): boolean {
  const r = OMTALT.find(([m]) => m.test(tekst));
  return r ? r[1].test(hms) : false;
}

/** Mengder og konsentrasjoner må ha fase: 'aq:Na+', 'g:CO2', 's:CaCO3', 'org:heptan'. */
const referanser = (c: Cond): string[] => (c.t === 'og' || c.t === 'eller' ? c.av.flatMap(referanser) : c.t === 'mol' || c.t === 'kons' ? [c.ref] : []);

// ---------------------------------------------------------------- lister og tekst

const reagenser = (a: Action): Reagens[] => (a.a === 'ta-fram' ? a.innhold ?? [] : a.a === 'tilsett' ? [a.hva] : []);
function sjekkLister(f: Forsok, feil: Feil[]): void {
  const legg = (hva: string) => feil.push({ hvor: 'lister', hva }), alle = [...f.oppsett, ...f.steg.flatMap((s) => s.handlinger)];
  const typer = new Set(CATALOG.map((d) => d.id)), w = new World();
  for (const u of f.utstyr) if (!typer.has(u.type)) legg(`Utstyret «${u.type}» finnes ikke i katalogen.`);
  for (const k of f.kjemikalier) {
    if (!substance.has(k.hva.sub)) { legg(`Kjemikaliet «${k.hva.sub}» finnes ikke i stoffregisteret.`); continue; }
    try { w.nyMix().add(k.hva); } catch (e) { legg(`Kjemikaliet «${k.navn}» kan ikke lages: ${e instanceof Error ? e.message : e}`); }
  }
  const listet = new Set(f.kjemikalier.map((k) => k.hva.sub)), brukt = new Set(alle.flatMap(reagenser).map((r) => r.sub));
  for (const s of brukt) if (!listet.has(s)) legg(`${s} brukes, men står ikke i kjemikalielista.`);
  for (const s of listet) if (!brukt.has(s) && !(s === 'H2O' && alle.some((a) => a.a === 'ta-fram' && a.type === 'sproyteflaske'))) legg(`${s} står i kjemikalielista, men brukes aldri.`);
  const dobbel = f.utstyr.map((u) => u.type).filter((t, i, l) => l.indexOf(t) !== i);
  for (const t of dobbel) if (new Set(f.utstyr.filter((u) => u.type === t).map((u) => u.navn)).size === 1) legg(`${t} står to ganger i utstyrslista med samme navn. Bruk antall.`);
}
/** Setningene i en tekst. «1,0 mol/L. Altså …» er to, «ca. 5 mL» er én. */
const setninger = (t: string): number => t.trim().split(/(?<!\b(?:ca|nr|kl|f\.eks))[.!?]\s+(?=[A-ZÆØÅ«\d])/).length;
/** Andelen av ordene i den korteste teksten som også står i den andre. Bare ord på fire bokstaver eller mer, og bare de fem første bokstavene. */
export function likhet(a: string, b: string): number {
  const ord = (t: string) => new Set((t.toLowerCase().match(/[a-zæøå]{4,}/g) ?? []).map((x) => x.slice(0, 5))), A = ord(a), B = ord(b), n = Math.min(A.size, B.size);
  return n ? [...A].filter((x) => B.has(x)).length / n : 0;
}
export const MAKS_SLUTNING = 200;
/** «Hva betyr det?» og «Hva fant vi ut?»: korte nok til kortet, og mer enn det eleven alt har sett. */
export function slutningsfeil(f: Forsok): Feil[] {
  const feil: Feil[] = [], legg = (hvor: Feil['hvor'], hva: string) => feil.push({ hvor, hva });
  const kort = (hvor: Feil['hvor'], navn: string, t: string, maks: number, antall = 2) => {
    if (!t.trim()) { legg(hvor, `${navn} er tom.`); return; }
    if (t.length > maks) legg(hvor, `${navn} er på ${t.length} tegn. Det skal være høyst ${maks}, så kortet ikke dekker forsøket.`);
    if (setninger(t) > antall) legg(hvor, `${navn} har ${setninger(t)} setninger. Det skal være høyst ${antall}.`);
  };
  const ny = (hvor: Feil['hvor'], sett: string, t: string) => { if (likhet(sett, t) >= 0.6) legg(hvor, `Slutningen er nesten lik observasjonen: «${t}» Skriv hva det betyr, ikke hva man ser.`); };
  f.steg.forEach((s, i) => {
    if (s.slutning === undefined) return;
    kort(i + 1, 'Slutningen', s.slutning, MAKS_SLUTNING);
    if (!s.observer) legg(i + 1, 'Steget har en slutning, men ingen observasjon å bygge den på.'); else ny(i + 1, s.observer, s.slutning);
  });
  if (!f.oppsummering && f.svar === undefined) { if (f.steg.some((s) => s.slutning)) legg('tekst', 'Forsøket har slutninger, men mangler «oppsummering» og «svar».'); return feil; }
  const n = f.oppsummering?.length ?? 0;
  if (n < 2 || n > 4) legg('tekst', `Oppsummeringen skal ha to til fire funn, ikke ${n}.`);
  kort('tekst', 'Svaret på hensikten', f.svar ?? '', 220);
  for (const x of f.oppsummering ?? []) { kort('tekst', 'Funnet i oppsummeringen', x.funn, 120, 2); kort('tekst', 'Slutningen i oppsummeringen', x.slutning, MAKS_SLUTNING); ny('tekst', x.funn, x.slutning); }
  if (f.steg.filter((s) => s.slutning).length < 2) legg('tekst', 'Bare ett steg eller ingen har «slutning». Minst to skal ha det.');
  return feil;
}
function sjekkTekst(f: Forsok, feil: Feil[]): void {
  const legg = (hvor: Feil['hvor'], hva: string) => feil.push({ hvor, hva });
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(f.id)) legg('tekst', `Id-en «${f.id}» skal være små bokstaver a–z, tall og bindestrek.`);
  for (const k of ['tittel', 'tema', 'ingress', 'hensikt'] as const) if (!f[k].trim()) legg('tekst', `${k} mangler.`);
  if (f.bakgrunn.length < 1 || f.bakgrunn.length > 5) legg('tekst', `Bakgrunnen skal ha 1–5 avsnitt, ikke ${f.bakgrunn.length}.`);
  if (!f.hms.tekst.length || !f.hms.avfall.trim()) legg('tekst', 'HMS-tekst eller avfallshåndtering mangler.');
  if (!f.resultat.length) legg('tekst', 'Resultat mangler.');
  if (f.steg.length < 3) legg('tekst', `Bare ${f.steg.length} steg.`);
  f.steg.forEach((s, i) => {
    if (!s.tekst.trim()) legg(i + 1, 'Steget mangler tekst.');
    if (!s.observer && !s.ferdig) legg(i + 1, 'Steget har verken «observer» eller «ferdig».');
    for (const r of [s.ferdig, ...(s.forvent ?? []).map((x) => x.c)].flatMap((c) => (c ? referanser(c) : []))) if (r !== 'H2O' && !/^(aq|g|s|org):/.test(r)) legg(i + 1, `Referansen «${r}» mangler fase. Skriv aq:${r}, g:${r}, s:${r} eller org:${r}.`);
    if (!s.handlinger.length) legg(i + 1, 'Steget har ingen handlinger, så demoen viser ingenting.');
  });
  if (f.steg.every((s) => !s.forvent?.length)) legg('tekst', 'Ingen steg har «forvent». Forsøket er ikke faglig kontrollert.');
  if (f.dessuten && (!f.dessuten.length || f.dessuten.some((t) => !t.trim()))) legg('lister', '«dessuten» har en tom linje.');
  for (const x of slutningsfeil(f)) feil.push(x);
  const alt = JSON.stringify([f.tittel, f.ingress, f.hensikt, f.bakgrunn, f.dessuten, f.hms, f.steg.map((s) => [s.tekst, s.tips, s.observer, s.slutning]), f.resultat, f.oppsummering, f.svar, f.sporsmal, f.feilkilder]);
  if (/\d\.\d/.test(alt)) legg('tekst', `Bruk desimalkomma i teksten: «…${alt.match(/.{0,15}\d\.\d.{0,10}/)![0]}…»`);
  if (/\d (ml|l)\b/.test(alt)) legg('tekst', 'Skriv mL og L med stor L.');
}

// ---------------------------------------------------------------- kjøring

const tomt = (nr: number, t: number): StegRapport => ({ nr, t0: t, t1: t, handlinger: [], hendelser: [], meldinger: [], malinger: [], benk: [], forvent: [] });

export function kjorForsok(f: Forsok, valg: RiggValg = {}): Rapport {
  const feil: Feil[] = [], advarsler: string[] = [], start = performance.now(), w = new World(), r = new Runner(w), hms = f.hms.tekst.join(' ');
  sjekkTekst(f, feil); sjekkLister(f, feil);
  if (f.steg.some((s) => s.handlinger.some((a) => a.a === 'kamera' && a.vinkel && (Math.abs(a.vinkel[0]) > 90 || a.vinkel[1] < 0 || a.vinkel[1] > 85)))) feil.push({ hvor: 'tekst', hva: 'Kameravinkelen er [sideveis −90…90, høyde 0…85] i grader.' });
  const oppsett = tomt(0, 0), steg: StegRapport[] = [];
  let na = oppsett, stoppet: number | undefined;
  const hvor = (): Feil['hvor'] => (na === oppsett ? 'oppsett' : na.nr), sett = new Map<string, number>(), topp = new Map<string, number>(), sagt = new Set<string>();
  const enGang = (nokkel: string, x: Feil) => { if (!sagt.has(nokkel)) { sagt.add(nokkel); feil.push(x); } };

  w.on((e: WorldEvent) => {
    if (e.type === 'kjemi') na.hendelser.push({ t: w.t, obj: e.obj, id: e.ev.id, tekst: e.ev.tekst, ligning: e.ev.ligning });
    else if (e.type === 'maling') na.malinger.push({ navn: e.navn, verdi: e.verdi, enhet: e.enhet });
    else if (e.type === 'melding') {
      na.meldinger.push({ t: w.t, niva: e.niva, tekst: e.tekst });
      if (e.niva === 'fare' && !omtalt(e.tekst, hms)) enGang(`fare:${e.tekst.slice(0, 40)}`, { hvor: hvor(), hva: 'Farehendelse som ikke er omtalt i HMS-teksten.', observert: e.tekst });
      else if (e.niva === 'advarsel' && !r.feil) advarsler.push(`${na.nr ? `Steg ${na.nr}` : 'Oppsett'}: ${e.tekst}`);
    } else if (e.type === 'objekt') {
      const o = w.objekt(e.obj);
      if (e.hva === 'ny' && o && o.type !== 'dryppbronn') { // brønnene følger med dryppebrettet
        sett.set(o.type, (sett.get(o.type) ?? 0) + 1); topp.set(o.type, Math.max(topp.get(o.type) ?? 0, [...w.objects.values()].filter((x) => x.type === o.type).length)); }
    }
  });
  r.on('handling', ({ activity: a, fase }) => {
    if (fase === 'start') na.handlinger.push({ action: a.action, t0: w.t, t1: w.t });
    else { const l = na.handlinger.at(-1)!; l.t1 = w.t; l.resultat = a.resultat; l.avbrutt = a.avbrutt; }
  });
  r.on('feil', (x) => {
    const a = x.steg < 0 ? f.oppsett[x.nr] : f.steg[x.steg].handlinger[x.nr];
    feil.push({ hvor: x.steg < 0 ? 'oppsett' : x.steg + 1, hva: `Handling ${x.nr + 1} ble avbrutt: ${JSON.stringify(a)}`, observert: x.grunn });
  });

  const gjor = w.do.bind(w); // rett før hver handling: helles det gjennom et lokk, eller veies noe som er koblet?
  w.do = (a, v) => { if (na !== oppsett) for (const x of ordensfeil(w, a)) enGang(`orden:${na.nr}:${x}`, { hvor: hvor(), hva: x }); return gjor(a, v); };
  const sistSett = new Map<ObjId, string>();
  let solt = 0, sisteUhell = 0;
  const benk = () => {
    for (const { id, grunn } of plassfeil(w)) enGang(`plass:${id}:${grunn}`, { hvor: hvor(), hva: `Plassering: ${grunn}` });
    const sol = w.sol.reduce((a, s) => a + s.mL, 0), hele = w.sol[0]?.pos;
    const uhell = w.uhell.filter((u) => u.id > sisteUhell), medVilje = na !== oppsett && !!f.steg[na.nr - 1].bareILaben;
    sisteUhell = Math.max(sisteUhell, ...uhell.map((u) => u.id));
    if (uhell.length && !medVilje) feil.push({ hvor: hvor(), hva: `Uhell i et steg som skal gjøres på ordentlig: ${uhell.map((u) => `${u.arsak} (${u.slag}) i ${u.kilde}`).join(', ')}. Er det med vilje, skal steget merkes med bareILaben.` });
    if (medVilje && !uhell.length) feil.push({ hvor: hvor(), hva: 'Steget er merket med bareILaben, men det skjer ikke noe uhell.' });
    if (sol > solt + 0.3 && !(medVilje && uhell.length)) feil.push({ hvor: hvor(), hva: `Søl på benken: ${n(sol - solt)} mL, første gang ved x = ${n(hele[0])}, z = ${n(hele[2])}.` });
    solt = Math.max(solt, sol);
    na.benk = [...w.objects.values()].filter((o) => (o.mix && !o.mix.isEmpty) || w.reading(o.id) || o.state.tent).filter((o) => { const k = spor(w, o.id), ny = sistSett.get(o.id) !== k; sistSett.set(o.id, k); return ny; }).map((o) => beskrivObjekt(w, o.id));
    na.t1 = w.t;
  };
  const sjekk = (i: number, naar: '' | 'etter lesepausen: ') => {
    const s = f.steg[i], t0 = na.t0;
    for (const x of s.forvent ?? []) {
      const finnes = condObjekter(x.c).filter((id) => !w.objekt(id)), ok = w.test(x.c, t0), observert = finnes.length ? `${finnes.join(', ')} finnes ikke på benken` : maltFor(w, x.c);
      if (!naar) na.forvent.push({ hva: x.hva, ok, observert });
      if (!ok) enGang(`forvent:${i}:${x.hva}`, { hvor: i + 1, hva: `${naar}${x.hva}`, krav: condTekst(x.c), observert });
    }
    if (!naar && s.ferdig && !w.test(s.ferdig, t0)) feil.push({ hvor: i + 1, hva: '«ferdig» er ikke oppfylt etter at demoen har gjort steget. Da kan ikke brukeren få haket det av.', krav: condTekst(s.ferdig), observert: maltFor(w, s.ferdig) });
  };

  let forrige = -1;
  r.on('utfort', ({ steg: i }) => { benk(); sjekk(i, ''); valg.etterSteg?.(i + 1, w); });
  r.on('steg', ({ steg: i }) => {
    if (forrige >= 0) { sjekk(forrige, 'etter lesepausen: '); na.t1 = w.t; }
    else benk();
    forrige = i;
    if (i >= f.steg.length) return;
    na = tomt(i + 1, w.t); steg.push(na);
    const s = f.steg[i];
    if (s.ferdig && condObjekter(s.ferdig).every((id) => w.objekt(id)) && w.test(s.ferdig, w.t)) feil.push({ hvor: i + 1, hva: '«ferdig» er oppfylt allerede før steget er gjort. Velg noe som endrer seg i steget.', krav: condTekst(s.ferdig) });
  });

  const err = console.error; console.error = () => {}; // avbrudd står i rapporten
  try {
    r.start(f, 'demo');
    r.gaTil(valg.tilSteg ?? f.steg.length);
    const slutt = performance.now() + (valg.maksSek ?? 60) * 1000;
    while (r.spoler || r.feil) {
      if (r.feil) { r.spill(); r.gaTil(valg.tilSteg ?? f.steg.length); } // forsøket fortsetter, så alle feilene kommer med på én gang
      r.step(0.02);
      if (performance.now() > slutt) { stoppet = r.steg + 1; feil.push({ hvor: hvor(), hva: `STOPPET: Forsøket tok mer enn ${valg.maksSek ?? 60} s å regne ut. Kom til steg ${stoppet} av ${f.steg.length}, og resten er ikke prøvd. Simulert tid: ${n(w.t)} s.` }); break; }
    }
  } finally { console.error = err; }

  // Utstyret på benken mot lista
  if (valg.tilSteg === undefined && stoppet === undefined) {
    const antall = new Map<string, number>();
    for (const u of f.utstyr) antall.set(u.type, (antall.get(u.type) ?? 0) + (u.antall ?? 1));
    for (const [t, k] of topp) { const l = antall.get(t) ?? 0; if (!l) feil.push({ hvor: 'lister', hva: `${t} brukes, men står ikke i utstyrslista.` }); else if (k > l) feil.push({ hvor: 'lister', hva: `${k} × ${t} står på benken samtidig, men lista sier ${l}.` }); }
    for (const [t, l] of antall) { const k = sett.get(t) ?? 0; if (!k && t !== 'verneskjold' && t !== 'vernebriller') feil.push({ hvor: 'lister', hva: `${t} står i utstyrslista, men tas aldri fram.` }); else if (k < l) feil.push({ hvor: 'lister', hva: `Lista sier ${l} × ${t}, men bare ${k} tas fram.` }); }
  }
  r.frigjor();
  return { id: f.id, feil, advarsler: [...new Set(advarsler)], oppsett, steg, simTid: w.t, veggTid: (performance.now() - start) / 1000, stoppet };
}
