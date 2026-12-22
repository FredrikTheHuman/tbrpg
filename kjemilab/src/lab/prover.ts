/** Prøver man gjør med et verktøy i hånda: gassprøve med flis, indikatorpapir, flammetest, oppvarming i flammen og magnet. */
import type { Mixture } from '../chem/mixture.ts';
import { substance } from '../chem/registry.ts';
import type { ChemEvent } from '../chem/types.ts';
import { gripepose, hold, type Driver } from './actions.ts';
import { anker, hoydeAv, profilAv, utstyr } from './catalog.ts';
import { flamme } from './heat.ts';
import { fargPapir, lakmusNavn } from './instruments.ts';
import { apning } from './transfer.ts';
import type { Action, Activity, LabObject, Vec3 } from './types.ts';
import { Avbrudd, stor, type World } from './world.ts';

type Beholder = LabObject & { mix: Mixture };
type TestAction = Extract<Action, { a: 'test' }>;

/** Flammefarger fra metallioner: sterkeste synlige linjer. `styrke` er omtrentlig synlighet per mol. */
export const FLAMMEFARGER: Record<string, { ion: string; hex: string; navn: string; styrke: number }> = {
  'Na+': { ion: 'natrium', hex: '#ffae1a', navn: 'sterkt gul', styrke: 1 },
  'Li+': { ion: 'litium', hex: '#e0123c', navn: 'karminrød', styrke: 0.3 },
  'K+': { ion: 'kalium', hex: '#b98bff', navn: 'svakt fiolett', styrke: 0.04 },
  'Rb+': { ion: 'rubidium', hex: '#c0408f', navn: 'rødfiolett', styrke: 0.04 },
  'Cs+': { ion: 'cesium', hex: '#7a6cff', navn: 'blåfiolett', styrke: 0.04 },
  'Ca+2': { ion: 'kalsium', hex: '#ff5a24', navn: 'teglrød', styrke: 0.12 },
  'Sr+2': { ion: 'strontium', hex: '#ff1a2a', navn: 'høyrød', styrke: 0.25 },
  'Ba+2': { ion: 'barium', hex: '#a6e34a', navn: 'gulgrønn', styrke: 0.1 },
  'Cu+2': { ion: 'kobber', hex: '#22d68e', navn: 'blågrønn', styrke: 0.15 },
  'Cu+': { ion: 'kobber', hex: '#22d68e', navn: 'blågrønn', styrke: 0.15 },
  'H3BO3': { ion: 'bor', hex: '#4fe04a', navn: 'grønn', styrke: 0.12 },
};

/** Ioner som farger flammen, i mol, fra løsning og faste salter. */
function flammeioner(m: Mixture): Record<string, number> {
  const ut: Record<string, number> = {};
  const legg = (k: string, n: number) => { if (FLAMMEFARGER[k] && n > 0) ut[k] = (ut[k] ?? 0) + n; };
  for (const k in m.state.aq) legg(k, m.state.aq[k]);
  for (const l of m.state.solids) {
    const st = substance.get(l.sub)?.aq?.stoich;
    if (st) for (const k in st) legg(k, l.mol * st[k]);
    else if (l.sub === 'Cu') legg('Cu+2', l.mol);
  }
  return ut;
}
/** Hva man ser i flammen. Natrium overdøver nesten alt. */
export function flammefarge(ioner: Record<string, number>): { ion: string; hex: string; navn: string; id: string; natrium: boolean } | null {
  let best: string | null = null, mx = 0, sum = 0;
  for (const k in ioner) { const s = ioner[k] * FLAMMEFARGER[k].styrke; sum += s; if (s > mx) { mx = s; best = k; } }
  if (!best || sum < 1e-9) return null;
  const { ion, hex, navn } = FLAMMEFARGER[best];
  return { ion, hex, navn, id: best, natrium: best === 'Na+' && Object.keys(ioner).length > 1 };
}

export function kjorTest(w: World, a: TestAction, act: Activity): Driver {
  const v = w.krev(a.verktoy), i = w.krev(a.i), T = utstyr(v.type).tags;
  if (v === i) throw new Avbrudd('Velg hva du vil teste.');
  if (w.erOpptatt(v.id)) throw new Avbrudd(`Vent til du er ferdig med ${w.navnB(v)}.`);
  const iFlamme = i.state.tent !== undefined && !i.mix;
  if (v.type === 'lakmuspapir' || v.type === 'phpapir') return papir(w, v, krevInnhold(w, i), a, act);
  if (v.type === 'magnet') return magnet(w, v as Beholder, krevInnhold(w, i), a, act);
  if (iFlamme && T.includes('flis')) return tennMed(w, v, i, act);
  if (iFlamme && v.mix) return iFlammen(w, v as Beholder, i, a, act);
  if (v.type === 'flammetrad') return dypp(w, v as Beholder, krevInnhold(w, i), a, act);
  if (v.state.tent !== undefined) return gassprove(w, v, krevInnhold(w, i), a, act);
  throw new Avbrudd(`${stor(w.navnB(v))} brukes ikke til å teste med. ${T.includes('sonde') ? 'Sett føleren ned i glasset og les av.' : ''}`.trim());
}
function krevInnhold(w: World, o: LabObject): Beholder {
  if (!o.mix) throw new Avbrudd(`Det er ingenting å teste i ${w.navnB(o)}.`);
  return o as Beholder;
}

/** Meld resultatet som hendelse, slik at forsøk kan sjekke det med {t: 'hendelse'}. */
function meld(w: World, act: Activity, obj: LabObject, ider: string[], tekst: string, x: Partial<ChemEvent> = {}): void {
  act.resultat = act.resultat ? `${act.resultat} ${tekst}` : tekst;
  for (const id of ider.slice(1)) { w.hendelser.set(id, w.t); w.hendelser.set(`${obj.id}|${id}`, w.t); }
  w.kjemi(obj.id, { t: w.t, kind: 'reaksjon', id: ider[0], tekst, ...x });
}

// ---------------------------------------------------------------- gass

/** Molbrøker i gassen rett innenfor åpningen. */
export function gassandeler(m: Mixture): Record<string, number> {
  let n = 0; for (const k in m.state.gas) n += Math.max(0, m.state.gas[k]);
  const ut: Record<string, number> = {};
  if (n > 0) for (const k in m.state.gas) ut[k] = Math.max(0, m.state.gas[k]) / n;
  return ut;
}
/** Nedre eksplosjonsgrense i luft, volumandel. */
export const LEL: Record<string, number> = { H2: 0.04, metan: 0.05, etan: 0.03, propan: 0.021, butan: 0.018, eten: 0.027, etyn: 0.025, CO: 0.125, H2S: 0.04, etanol: 0.033, metanol: 0.06, propanon: 0.026, NH3: 0.15 };

function gassprove(w: World, v: LabObject, i: Beholder, a: TestAction, act: Activity): Driver {
  if (!v.state.tent && !v.state.glor) throw new Avbrudd(v.type === 'treflis' ? 'Tenn flisa først. Blås den ut hvis du skal ha en glødende flis.' : `Tenn ${w.navnB(v)} først.`);
  const pr = w.barn(i.id, 'munn')[0];
  if (pr) throw new Avbrudd(pr.type === 'gummipropp' ? 'Ta ut proppen først.' : `Ta bort ${w.navnB(pr)} først.`);
  if (i.state.invertert && i.parent) throw new Avbrudd(`Ta ${w.navnB(i)} opp av karet først. Hold tommelen eller en glassplate over åpningen.`);
  if (i.type === 'hoffmannapparat') return hofmannprove(w, v, i, a, act);
  if (i.type === 'gassproyte') throw new Avbrudd('Slipp gassen over i et reagensrør før du tester den.');
  if (i.state.kork) i.state.kork = false;
  const s = a.s ?? 3, INN = 0.8, start = w.worldPose(v.id), m = utstyr(v.type).modell ?? v.type;
  const spiss = anker(m, 'flamme'), g = anker(m, 'grep'), skaft: Vec3 = Math.hypot(...g.map((x, k) => x - spiss[k])) > 0.01 ? g : [spiss[0], spiss[1] + 0.1, spiss[2]];
  act.data = { fase: 'inn', hvor: 'munning' };
  let vurdert = false;
  return { varighet: INN + s, holder: [v.id], trengerTid: true, steg: (_dt, x) => {
    const ap = apning(w, i), dypt = Math.min(0.02, hoydeAv(i) * 0.15) * (i.state.invertert ? -1 : 1);
    hold(w, v.id, start, gripepose(spiss, skaft, [ap.pos[0], ap.pos[1] - (x.t > INN ? dypt : -0.01), ap.pos[2]], [0.75, 0.6, 0.35]), x.t / INN);
    if (x.t < INN) return false;
    if (!vurdert) {
      vurdert = true; x.data.fase = 'test';
      i.state.tett = false;
      vurder(w, v, i, act);
    }
    return x.t >= INN + s;
  } };
}

/** Åpne krana på en arm av Hofmann-apparatet og før flisa til tuten. */
function hofmannprove(w: World, v: LabObject, i: Beholder, a: TestAction, act: Activity): Driver {
  const glor = !!v.state.glor && !v.state.tent, g = a.arm ?? (glor ? 'O2' : 'H2'), felt = `${g}mL`, navn = g === 'H2' ? 'hydrogen' : 'oksygen';
  if ((i.state[felt] ?? 0) < 1) throw new Avbrudd(`Det er for lite gass i armen med ${navn}. La strømmen gå til det er samlet minst 1 mL.`);
  const m = utstyr(v.type).modell ?? v.type, spiss = anker(m, 'flamme'), grep = anker(m, 'grep'), start = w.worldPose(v.id), INN = 0.8, UT = 3;
  const skaft: Vec3 = Math.hypot(...grep.map((x, k) => x - spiss[k])) > 0.01 ? grep : [spiss[0], spiss[1] + 0.1, spiss[2]];
  const tut = w.verdenspunkt(i.id, anker('hoffmannapparat', g === 'H2' ? 'ror_h2' : 'ror_o2'));
  act.data = { fase: 'inn', hvor: 'munning', arm: g };
  let vurdert = false;
  return { varighet: INN + UT, holder: [v.id], trengerTid: true, steg: (_dt, x) => {
    hold(w, v.id, start, gripepose(spiss, skaft, [tut[0], tut[1] + 0.012, tut[2]], [0.75, 0.6, 0.35]), x.t / INN);
    if (x.t < INN) return false;
    if (!vurdert) {
      vurdert = true; x.data.fase = 'test'; i.state[felt] = 0;
      if (g === 'O2') {
        v.state.tent = true; v.state.glor = false; v.state.kraftig = w.t; w.lyd('fres', i.id, 0.6);
        meld(w, act, i, ['test-oksygen'], glor ? 'Den glødende flisa flammer opp. Gassen er oksygen.' : 'Flammen blusser kraftig opp. Gassen er oksygen.', { forklaring: 'Oksygen dannes ved den positive elektroden, anoden.' });
      } else if (glor) meld(w, act, i, ['test-negativ'], 'Gløden er for kald til å tenne hydrogenet. Bruk en brennende flis.');
      else {
        w.lyd('pop', i.id, 0.5);
        meld(w, act, i, ['test-hydrogen', 'test-brennbar'], 'Det sier pop! Gassen er hydrogen.', { ligning: '2H₂(g) + O₂(g) → 2H₂O(g)', type: ['forbrenning'], forklaring: 'Hydrogen dannes ved den negative elektroden, katoden.' });
      }
    }
    return x.t >= INN + UT;
  } };
}

function vurder(w: World, v: LabObject, i: Beholder, act: Activity): void {
  const x = gassandeler(i.mix), O2 = x.O2 ?? 0.21, H2 = x.H2 ?? 0, CO2 = x.CO2 ?? 0, r = w.rt(i.id);
  const V = i.mix.gassvolum * 1000, glor = !!v.state.glor && !v.state.tent;
  let brennbar = '', andel = 0;
  for (const k in x) { const l = LEL[k] ?? (substance.get(k)?.brenner && k !== 'O2' ? 0.03 : 0); if (l && x[k] > l && x[k] > andel) { andel = x[k]; brennbar = k; } }
  if (O2 > 0.33 && H2 < 0.04) {
    v.state.tent = true; v.state.glor = false; v.state.kraftig = w.t;
    meld(w, act, i, ['test-oksygen'], glor ? 'Den glødende flisa flammer opp. Gassen er oksygen.' : 'Flammen blusser kraftig opp. Gassen er rik på oksygen.', { forklaring: 'Forbrenningen går mye raskere i ren oksygen enn i luft, der bare 21 % er oksygen.' });
    w.lyd('fres', i.id, 0.6);
  } else if (brennbar) {
    r.tentTil = w.t + 0.5; r.aktivTil = w.t + 4;
    if (brennbar === 'H2') {
      const blandet = O2 > 0.08 && O2 < 0.5, sterk = blandet && V > 60;
      meld(w, act, i, ['test-hydrogen', 'test-brennbar'], sterk ? 'Det smeller! Hydrogen blandet med oksygen er knallgass.' : blandet ? 'Det sier pop! Gassen er hydrogen, blandet med litt luft.' : 'Det sier svakt pop, og hydrogenet brenner rolig med nesten usynlig flamme i åpningen.',
        { ligning: '2H₂(g) + O₂(g) → 2H₂O(g)', type: ['forbrenning'], forklaring: 'Hydrogen reagerer med oksygen i lufta og danner vann. Gassen utvider seg brått, og det lager lyden.' });
      w.lyd(sterk ? 'smell' : 'pop', i.id, Math.min(1, 0.3 + V / 200));
    } else { const n = substance.get(brennbar)?.navn ?? brennbar; meld(w, act, i, ['test-brennbar'], `Gassen tar fyr og brenner i åpningen. Den inneholder ${n}.`, { type: ['forbrenning'] }); w.lyd('sus', i.id, 0.5); }
    if (glor) { v.state.tent = true; v.state.glor = false; }
  } else if (O2 < 0.155 || CO2 > 0.12) {
    v.state.tent = false; v.state.glor = false;
    if (CO2 > 0.05) meld(w, act, i, ['test-karbondioksid', 'test-slukner'], `${glor ? 'Gløden' : 'Flammen'} slukner med en gang. Gassen er sannsynligvis karbondioksid.`, { forklaring: 'Karbondioksid brenner ikke og fortrenger oksygenet. Bekreft med kalkvann: det blir melkehvitt.' });
    else meld(w, act, i, ['test-slukner'], `${glor ? 'Gløden' : 'Flammen'} slukner. Det er for lite oksygen i gassen.`);
  } else meld(w, act, i, ['test-negativ'], glor ? 'Flisa gløder videre som før. Gassen er omtrent som vanlig luft.' : 'Flammen brenner som før. Gassen er omtrent som vanlig luft.');
}

// ---------------------------------------------------------------- papir

function papir(w: World, v: LabObject, i: Beholder, a: TestAction, act: Activity): Driver {
  const iVaeske = a.hvor !== 'munning', s = a.s ?? 1.5, INN = 0.7, start = w.worldPose(v.id);
  if (iVaeske && i.mix.volume < 0.05) throw new Avbrudd(`Det er ingen væske i ${w.navnB(i)}. Fukt papiret og hold det over åpningen for å teste en gass.`);
  if (w.barn(i.id, 'munn').some((b) => b.type === 'gummipropp')) throw new Avbrudd('Ta ut proppen først.');
  act.data = { fase: 'inn', hvor: iVaeske ? 'væske' : 'munning' };
  let gjort = false;
  return { varighet: INN + s + 0.3, holder: [v.id], trengerTid: false, steg: (_dt, x) => {
    const ap = apning(w, i), y = iVaeske ? w.worldPose(i.id).pos[1] + Math.max(0.004, w.niva(i) - 0.012) : ap.pos[1] + 0.008;
    hold(w, v.id, start, gripepose([0, 0, 0], [0, 0.06, 0], [ap.pos[0], y, ap.pos[2]], iVaeske ? [0.1, 1, 0.05] : [1, 0.25, 0.2]), x.t < INN + s ? x.t / INN : 1);
    if (x.t >= INN + 0.3 && !gjort) {
      gjort = true;
      if (iVaeske) {
        const pH = i.mix.analyse().pH;
        if (pH === null) { meld(w, act, i, ['test-indikatorpapir'], 'Papiret skifter ikke farge. Det er ikke vann i væsken, så det dannes ingen ioner som kan gi pH.'); return false; }
        if (!bleket(w, i, act, v)) svar(w, act, v, i, pH, 'Løsningen');
      } else {
        const p = (k: string) => i.mix.conc(`g:${k}`);
        if (p('Cl2') > 5e-4) { v.state.farge = '#efe8da'; v.state.pH = null; meld(w, act, i, ['test-klor', 'test-indikatorpapir'], 'Det fuktige papiret blekes. Gassen er klor.', { forklaring: 'Klor løser seg i vannet på papiret og danner hypoklorsyre, som ødelegger fargestoffet.' }); return false; }
        const pH = p('NH3') > 5e-5 ? 10.8 : p('HCl') > 5e-5 || p('SO2') > 2e-4 || p('NO2') > 2e-4 ? 2 : p('CO2') > 0.2 ? 5.4 : 7;
        svar(w, act, v, i, pH, 'Gassen');
      }
    }
    return x.t >= INN + s + 0.3;
  } };
}
function bleket(w: World, i: Beholder, act: Activity, v: LabObject): boolean {
  if (i.mix.conc('aq:ClO-') < 0.02 && i.mix.conc('aq:Cl2') < 0.005) return false;
  const pH = i.mix.analyse().pH ?? 7;
  fargPapir(v, pH);
  meld(w, act, i, ['test-indikatorpapir'], `Papiret viser først ${pH > 8 ? 'basisk' : 'surt'}, og blekes så av hypokloritten.`);
  v.state.farge = '#f0eadc';
  return true;
}
function svar(w: World, act: Activity, v: LabObject, i: Beholder, pH: number, hva: string): void {
  fargPapir(v, pH);
  const slag = pH < 6 ? 'sur' : pH > 8 ? 'basisk' : 'omtrent nøytral';
  if (v.type === 'phpapir') meld(w, act, i, ['test-indikatorpapir'], `Papiret viser pH ca. ${v.state.pH}. ${hva} er ${slag}.`);
  else {
    const variant = v.state.variant ?? v.storrelse ?? 'blått', n = lakmusNavn(pH, variant);
    const slutning = n === variant ? (variant === 'blått' ? `${hva} er ikke sur.` : `${hva} er ikke basisk.`) : `${hva} er ${slag}.`;
    meld(w, act, i, ['test-indikatorpapir', n === 'rødt' ? 'test-lakmus-rød' : n === 'blått' ? 'test-lakmus-blå' : 'test-lakmus-lilla'], n === variant ? `Det ${variant === 'rødt' ? 'røde' : 'blå'} lakmuspapiret skifter ikke farge. ${slutning}` : `Lakmuspapiret blir ${n}. ${slutning}`);
  }
}

// ---------------------------------------------------------------- flamme

function tennMed(w: World, v: LabObject, i: LabObject, act: Activity): Driver {
  const kilde = v.state.tent ? v : i.state.tent ? i : null, mal = kilde === v ? i : v;
  if (!kilde && v.type !== 'fyrstikk' && v.type !== 'lighter') throw new Avbrudd(`Ingen av dem brenner. Tenn ${w.navnB(v)} først.`);
  if (mal.type === 'bunsenbrenner' && mal.state.gass <= 0.02) throw new Avbrudd('Skru på gassen først.');
  const start = w.worldPose(v.id), m = utstyr(v.type).modell ?? v.type, spiss = anker(m, 'flamme');
  act.data = { fase: 'inn' };
  return { varighet: 1.4, holder: [v.id], steg: (_dt, x) => {
    const p = w.verdenspunkt(i.id, anker(utstyr(i.type).modell ?? i.type, 'flamme'));
    hold(w, v.id, start, gripepose(spiss, [spiss[0], spiss[1] + 0.1, spiss[2]], [p[0] + 0.004, p[1] + 0.008, p[2]], [0.85, 0.45, 0.25]), x.t / 0.7);
    if (x.t >= 0.9 && !i.state.tent) { i.state.tent = true; w.lyd('tenn', i.id, 0.6); }
    if (x.t >= 0.9 && !v.state.tent) { v.state.tent = true; v.state.glor = false; }
    return x.t >= 1.4;
  } };
}

/** Dypp platinatråden i løsning eller pulver, så noen ioner blir med. */
function dypp(w: World, v: Beholder, i: Beholder, _a: TestAction, act: Activity): Driver {
  const start = w.worldPose(v.id), spiss = anker('flammetrad', 'spiss'), g = anker('flammetrad', 'grep');
  if (i.mix.isEmpty) throw new Avbrudd(`Det er ingenting i ${w.navnB(i)} å dyppe tråden i.`);
  act.data = { fase: 'inn' };
  return { varighet: 1.8, holder: [v.id], steg: (_dt, x) => {
    const o = w.worldPose(i.id).pos, bunn = (profilAv(i)?.inner[0][1] ?? 0) * 0.01, y = o[1] + (i.mix.volume > 0.1 ? Math.max(bunn, w.niva(i) - 0.006) : bunn + 0.002);
    hold(w, v.id, start, gripepose(spiss, g, [o[0], y, o[2]], [0.25, 1, 0.1]), x.t / 0.8);
    if (x.t >= 1.1 && !x.data.gjort) {
      x.data.gjort = true;
      const alle = flammeioner(i.mix), V = Math.max(i.mix.volume, 1), tatt: Record<string, number> = { ...(v.state.ioner ?? {}) };
      const fast = i.mix.volume < 0.1; // en dråpe løsning (5 µL) eller et par milligram salt
      let sum = 0; for (const k in alle) sum += alle[k];
      for (const k in alle) tatt[k] = (tatt[k] ?? 0) + (fast ? (alle[k] / sum) * 2e-5 : (alle[k] * 0.005) / V);
      v.state.ioner = tatt;
      act.resultat = sum > 0 ? 'Tråden er klar. Hold den i den blå flammen.' : 'Stoffet inneholder ingen metallioner som farger flammen.';
    }
    return x.t >= 1.8;
  } };
}

/** Hold tråd, tang eller reagensrør i flammen. */
function iFlammen(w: World, v: Beholder, i: LabObject, a: TestAction, act: Activity): Driver {
  if (!i.state.tent) throw new Avbrudd(`Tenn ${w.navnB(i)} først.`);
  const trad = v.type === 'flammetrad', ror = !!profilAv(v), s = a.s ?? (trad ? 5 : ror ? 20 : 6), INN = 0.8, start = w.worldPose(v.id);
  if (ror && w.barn(v.id, 'munn').some((b) => b.type === 'gummipropp' && !b.state.apen) && !w.tubes.some((t) => t.med === 'slange')) w.melding('advarsel', 'Varm aldri opp et tett rør. Ta ut proppen.', v.id);
  if (ror && v.mix.volume > 0.4 * (profilAv(v)!.capacity)) w.melding('advarsel', 'Røret er for fullt. Fyll høyst en tredel når du skal varme det, ellers kan væsken støtkoke og sprute ut.', v.id);
  const m = utstyr(v.type).modell ?? v.type, spiss: Vec3 = ror ? [0, 0.012, 0] : anker(m, 'spiss'), skaft: Vec3 = ror ? [0, 0.15, 0] : anker(m, 'grep');
  act.data = { fase: 'inn' };
  let meldt = false;
  return { varighet: INN + s, holder: [v.id], trengerTid: true, steg: (_dt, x) => {
    const f = flamme(w, i);
    if (!f) throw new Avbrudd('Flammen sluknet.');
    const p: Vec3 = [f.pos[0], f.pos[1] + f.h * (ror ? 0.75 : 0.5), f.pos[2]], vugg = ror ? Math.sin(x.t * 2.5) * 0.004 : 0;
    hold(w, v.id, start, gripepose(spiss, skaft, [p[0] + vugg, p[1], p[2]], ror ? [0.75, 0.66, 0.1] : [0.95, 0.3, 0.15]), x.t / INN);
    if (x.t < INN) return false;
    x.data.fase = 'test';
    if (trad) {
      if (!meldt) {
        meldt = true;
        const ff = flammefarge(v.state.ioner ?? {});
        if (f.type === 'gul') meld(w, act, i, ['test-flammefarge-gul-brenner'], 'Den gule flammen overdøver fargen fra metallionene. Åpne luftringen til flammen blir blå, og prøv igjen.');
        else if (!ff) meld(w, act, i, ['test-flammefarge-ingen'], 'Flammen skifter ikke farge.');
        else {
          i.state.flammefarge = { hex: ff.hex, navn: ff.navn };
          meld(w, act, i, ['test-flammefarge', `test-flammefarge-${ff.id}`], `Flammen blir ${ff.navn}. Det tyder på ${ff.ion}.${ff.natrium ? ' Natrium lyser så sterkt at det kan skjule andre metaller. Se gjennom et koboltglass.' : ''}`, { forklaring: 'Varmen løfter elektroner til høyere energinivåer. Når de faller tilbake, sendes det ut lys med bestemte bølgelengder.' });
        }
      }
    } else { const r = w.rt(v.id); r.iFlamme = i.id; r.aktivTil = w.t + 2; if (ror) { r.ror = 0.35; r.rorTil = w.t + 0.3; } }
    return x.t >= INN + s;
  }, slutt: () => { w.rt(v.id).iFlamme = undefined; if (trad) { i.state.flammefarge = null; delete v.state.ioner; } } };
}

// ---------------------------------------------------------------- magnet

const MAGNETISK = new Set(['Fe', 'Ni', 'Co', 'Fe3O4']);
function magnet(w: World, v: Beholder, i: Beholder, _a: TestAction, act: Activity): Driver {
  const start = w.worldPose(v.id);
  act.data = { fase: 'inn' };
  return { varighet: 3, holder: [v.id], steg: (_dt, x) => {
    const o = apning(w, i).pos, ned = w.worldPose(i.id).pos[1] + Math.max(0.008, w.niva(i));
    hold(w, v.id, start, { ...w.worldPose(v.id), pos: [o[0], Math.max(ned, o[1] - 0.05), o[2]], quat: start.quat, opp: start.opp }, x.t / 0.8);
    if (x.t >= 1.2 && !x.data.gjort) {
      x.data.gjort = true;
      const tatt = [...new Set(i.mix.state.solids.filter((l) => MAGNETISK.has(l.sub) && !l.paa && l.mol > 1e-7).map((l) => l.sub))];
      if (!tatt.length) { meld(w, act, i, ['test-umagnetisk'], 'Magneten trekker ikke til seg noe.'); return false; }
      for (const k of tatt) v.mix.merge(i.mix.takeSolid(k));
      w.endret(i.id); w.endret(v.id);
      meld(w, act, i, ['test-magnetisk'], `Magneten trekker til seg ${tatt.map((k) => substance.get(k)?.navn ?? k).join(' og ')}.`, { forklaring: 'Stoffene i en blanding beholder egenskapene sine og kan skilles fysisk. I en kjemisk forbindelse er egenskapene nye.' });
      w.lyd('klirr', i.id, 0.4);
    }
    return x.t >= 3;
  } };
}
