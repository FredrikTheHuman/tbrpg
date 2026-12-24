/** Prøver man gjør med et verktøy i hånda: gassprøve med flis, indikatorpapir, flammetest, oppvarming i flammen og magnet. */
import { molarMasse, tolkFormel } from '../chem/formula.ts';
import { psatVann, Rbar, romluft } from '../chem/gases.ts';
import { damptrykk } from '../chem/engine.ts';
import type { Mixture } from '../chem/mixture.ts';
import { substance } from '../chem/registry.ts';
import type { ChemEvent } from '../chem/types.ts';
import { gripepose, hold, type Driver } from './actions.ts';
import { anker, erPropp, hoydeAv, modellAv, profilAv, randvolum, rRand, utstyr } from './catalog.ts';
import { BRENSEL, flamme } from './heat.ts';
import { gripBiter, harBiter } from './gripe.ts';
import { bleker, blekPapir, fargPapir, lakmusNavn } from './instruments.ts';
import { klem } from './geom.ts';
import { profileRadius } from './profiles.ts';
import { apning, tomUt } from './transfer.ts';
import { merk } from './grep.ts';
import { maal, strek } from './skrive.ts';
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
  if (v.type === 'blyant') return strek(w, v, i, act, a.merker);
  if (v.type === 'tusj') return merk(w, { a: 'merk', id: i.id }, act, false)!;
  if (v.type === 'linjal') return maal(w, v, i, act);
  if (v.type === 'pinsett' && !iFlamme) { const b = krevInnhold(w, i); return harHinne(b) || !harBiter(b) && !b.mix.state.solids.length ? trekkTrad(w, v as Beholder, b, a, act) : gripBiter(w, v as Beholder, b, act); }
  if (v.type === 'magnet') return magnet(w, v as Beholder, krevInnhold(w, i), a, act);
  if (iFlamme && T.includes('flis')) return tennMed(w, v, i, act);
  if (iFlamme && v.mix && BRENSEL[i.state.brensel as string] && T.includes('beholder') && profilAv(v) && rRand(profilAv(v)!) > 0.018 && hoydeAv(v) > 0.05) return overLys(w, v as Beholder, i, a, act);
  if (iFlamme && v.mix && !['flammetrad', 'tang', 'digeltang', 'spatel', 'reagensror'].includes(v.type)) throw new Avbrudd(`${stor(w.navnB(v))} skal ikke holdes i flammen. ${T.includes('digel') ? 'Sett digelen på en trefot over brenneren.' : T.includes('kolbe') || T.includes('åpen') ? 'Sett glasset på en trefot over brenneren.' : 'Bruk tang, spatel eller reagensrør.'}`);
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
  if (pr) throw new Avbrudd(erPropp(pr) ? 'Ta ut proppen først.' : `Ta bort ${w.navnB(pr)} først.`);
  if (i.state.invertert && i.parent) throw new Avbrudd(i.parent.slot === 'munn' ? `Løft ${w.navnB(i)} av først, og hold det fortsatt opp ned.` : `Ta ${w.navnB(i)} opp av karet først. Sett i en propp under vann hvis væska skal bli i røret.`);
  if (i.type === 'hoffmannapparat') return hofmannprove(w, v, i, a, act);
  if (i.type === 'gassproyte') throw new Avbrudd('Slipp gassen over i et reagensrør før du tester den.');
  if (i.state.kork) i.state.kork = false;
  const s = a.s ?? 3, INN = 0.8, start = w.worldPose(v.id), m = utstyr(v.type).modell ?? v.type;
  const spiss = anker(m, 'flamme'), g = anker(m, 'grep'), skaft: Vec3 = Math.hypot(...g.map((x, k) => x - spiss[k])) > 0.01 ? g : [spiss[0], spiss[1] + 0.1, spiss[2]];
  act.data = { fase: 'inn', hvor: 'munning' };
  let vurdert = false, brant = false, rolig = 0, slaarNed = false;
  // Et rør som står opp ned på benken, løftes så flammen kommer til under åpningen.
  const loftes = i.state.invertert && !i.parent, P0 = w.worldPose(i.id);
  return { varighet: INN + s, holder: loftes ? [v.id, i.id] : [v.id], trengerTid: true, steg: (dt, x) => {
    if (loftes) hold(w, i.id, P0, { ...P0, pos: [P0.pos[0], P0.pos[1] + 0.11, P0.pos[2]] }, x.t / (INN * 0.8));
    const ap = apning(w, i), dypt = Math.min(0.02, hoydeAv(i) * 0.15) * (i.state.invertert ? -1 : 1);
    hold(w, v.id, start, gripepose(spiss, skaft, [ap.pos[0], ap.pos[1] - (x.t > INN ? dypt : -0.01), ap.pos[2]], [0.75, 0.6, 0.35]), x.t / INN);
    if (x.t < INN) return false;
    if (!vurdert) {
      vurdert = true; x.data.fase = 'test';
      i.state.tett = false;
      const torr = i.mix.volume < 0.02, H2 = i.mix.state.gas.H2 ?? 0, svar = vurder(w, v, i, act); if (svar === 'rolig') rolig = H2; slaarNed = svar === 'innhold'; brant = torr && (rolig > 0 || (!!w.rt(i.id).tentTil && w.rt(i.id).tentTil > w.t));
    }
    // Dampen over en brennbar væske tar fyr, og flammen slår ned i glasset. I ei grunn skål når flammen ned til det som ligger der.
    if (slaarNed) {
      // Innholdet har tatt fyr hvis det fortsetter å brenne når flammen er borte.
      const r = w.rt(i.id), t = x.t - INN;
      if (t < 1.2) { r.tentTil = w.t + 0.15; r.aktivTil = w.t + 2; }
      else if (t > 1.7 || t > s - 0.2) { slaarNed = false; if (w.visuell(i.id).flamme !== null) meld(w, act, i, ['test-brennbar'], `Det som er i ${w.navnB(i)}, tar fyr.`, { type: ['forbrenning'] }); else meld(w, act, i, ['test-negativ'], `Det som er i ${w.navnB(i)}, brenner ikke av seg selv når flammen tas bort.`); }
    }
    // Flammen står i åpningen, der lufta slipper til. Et fullt reagensrør brenner ut på et par sekunder, og omtrent halvparten av dampen blir i glasset (anslag).
    if (rolig > 0) { const g = i.mix.state.gas, dn = Math.min(g.H2 ?? 0, (rolig * dt) / 2); g.H2 = (g.H2 ?? 0) - dn; g.H2O = (g.H2O ?? 0) + dn / 2; w.rt(i.id).aktivTil = w.t + 3; }
    if (brant) brant = !dugg(w, i, act);
    return x.t >= INN + s;
  }, slutt: () => { if (!loftes) return; const r = w.rt(i.id), fra = w.worldPose(i.id); r.holdt = undefined; r.anim = { fra, t: 0, T: 0.7 }; } };
}

/** Vanndampen fra forbrenningen i et tørt glass slår seg ned på det kalde glasset. true når det er meldt. */
function dugg(w: World, i: Beholder, act: Activity): boolean {
  const g = i.mix.state.gas, over = (g.H2O ?? 0) - (psatVann(w.Tamb) * randvolum(i)) / 1000 / (Rbar * w.Tamb);
  if (over < 2e-5) return false;
  g.H2O -= over; i.mix.add({ sub: 'H2O', g: over * 18.015, T: w.Tamb - 273.15 }); i.state.dugg = 1; w.endret(i.id);
  meld(w, act, i, ['test-dugg'], `Innsiden av ${w.navnB(i)} dugger. Det er dannet vann.`, { type: ['forbrenning'], forklaring: 'Hydrogenet i gassen blir til vanndamp når det brenner, og dampen kondenserer på det kalde glasset. Hvitt, vannfritt kobbersulfat blir blått av det.' });
  return true;
}

/** Åpne krana på en arm av Hofmann-apparatet og før flisa til tuten. */
function hofmannprove(w: World, v: LabObject, i: Beholder, a: TestAction, act: Activity): Driver {
  const glor = !!v.state.glor && !v.state.tent, g = a.arm === 'H2' || a.arm === 'O2' ? a.arm : glor ? 'O2' : 'H2', felt = `${g}mL`;
  // Er polene byttet, står hydrogenet over plusskontakten.
  const iPluss = (g === 'O2') !== !!i.state.byttet, ror: Record<string, number> = i.state.rorgass?.[iPluss ? 'pluss' : 'minus'] ?? {}, klor = g === 'O2' && (ror.Cl2 ?? 0) > (ror.O2 ?? 0), navn = g === 'H2' ? 'hydrogen' : klor ? 'klor' : 'oksygen';
  if ((i.state[felt] ?? 0) < 1) throw new Avbrudd(`Det er for lite gass i armen med ${navn}. La strømmen gå til det er samlet minst 1 mL.`);
  const m = utstyr(v.type).modell ?? v.type, spiss = anker(m, 'flamme'), grep = anker(m, 'grep'), start = w.worldPose(v.id), INN = 0.8, UT = 3;
  const skaft: Vec3 = Math.hypot(...grep.map((x, k) => x - spiss[k])) > 0.01 ? grep : [spiss[0], spiss[1] + 0.1, spiss[2]];
  const tut = w.verdenspunkt(i.id, anker('hoffmannapparat', iPluss ? 'ror_o2' : 'ror_h2'));
  act.data = { fase: 'inn', hvor: 'munning', arm: g };
  let vurdert = false;
  return { varighet: INN + UT, holder: [v.id], trengerTid: true, steg: (_dt, x) => {
    hold(w, v.id, start, gripepose(spiss, skaft, [tut[0], tut[1] + 0.012, tut[2]], [0.75, 0.6, 0.35]), x.t / INN);
    if (x.t < INN) return false;
    if (!vurdert) {
      vurdert = true; x.data.fase = 'test'; i.state[felt] = 0;
      if (klor) { v.state.tent = false; v.state.glor = false; meld(w, act, i, ['test-negativ'], 'Flisa flammer ikke opp. Gassen er gulgrønn og stikkende: Det er klor, ikke oksygen.', { forklaring: 'Med kloridioner i løsningen dannes det klor ved anoden. Test klor med fuktig lakmuspapir, som blekes.' }); }
      else if (g === 'O2') {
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

/** Kan en flamme ved åpningen tenne det som ligger i glasset? Væsker over flammepunktet gjør det, og faste stoffer når skåla er så grunn at flammen når ned. */
function kanTaFyr(i: Beholder): boolean {
  const m = i.mix; let x = 0;
  if (m.volume > 0.01) for (const q of damptrykk(m, m.state.T)) if (q.i.s.brenner) x += q.p / (LEL[q.gass] ?? 0.012);
  return x > 1 || (hoydeAv(i) < 0.06 && m.state.solids.length > 0);
}
const meldLuft = (w: World, i: Beholder, act: Activity, glor: boolean) => meld(w, act, i, ['test-negativ'], glor ? 'Flisa gløder videre som før. Gassen er omtrent som vanlig luft.' : 'Flammen brenner som før. Gassen er omtrent som vanlig luft.');

/** Gir «rolig» når gassen er så ren at den bare brenner i åpningen, og «innhold» når flammen kan nå noe brennbart i glasset. */
function vurder(w: World, v: LabObject, i: Beholder, act: Activity): 'rolig' | 'innhold' | undefined {
  const x = gassandeler(i.mix), O2 = x.O2 ?? 0.21, H2 = x.H2 ?? 0, CO2 = x.CO2 ?? 0, r = w.rt(i.id);
  const V = i.mix.gassvolum * 1000, glor = !!v.state.glor && !v.state.tent;
  let brennbar = '', andel = 0;
  for (const k in x) { const l = LEL[k] ?? (substance.get(k)?.brenner && k !== 'O2' ? 0.03 : 0); if (l && x[k] > l && x[k] > andel) { andel = x[k]; brennbar = k; } }
  if (O2 > 0.33 && H2 < 0.04) {
    v.state.tent = true; v.state.glor = false; v.state.kraftig = w.t;
    meld(w, act, i, ['test-oksygen'], glor ? 'Den glødende flisa flammer opp. Gassen er oksygen.' : 'Flammen blusser kraftig opp. Gassen er rik på oksygen.', { forklaring: 'Forbrenningen går mye raskere i ren oksygen enn i luft, der bare 21 % er oksygen.' });
    w.lyd('fres', i.id, 0.6);
  } else if (brennbar) {
    r.aktivTil = w.t + 4;
    if (brennbar === 'H2') {
      // Øvre brenngrense er 75 % hydrogen i luft og 94 % i oksygen. Begge gir omtrent 5,5 % oksygen. `f` er andelen av gassen som reagerer på én gang.
      const rolig = O2 < 0.055, f = Math.min(H2, 2 * O2), stor = !rolig && f * V > 15, skarp = !rolig && f > 0.15;
      const tekst = stor ? 'Det smeller! Hydrogen blandet med oksygen er knallgass.' : skarp ? 'Det sier et skarpt pop! Hydrogenet er blandet med luft, og da brenner alt på én gang.'
        : rolig ? 'Det sier bare et svakt pop, og så brenner hydrogenet rolig med nesten usynlig flamme i åpningen. Det er nesten ikke luft i gassen.'
        : H2 > 0.5 ? 'Det sier pop! Gassen er hydrogen, blandet med litt luft.' : 'Det sier et svakt pop. Det er litt hydrogen i gassen, blandet med mye luft.';
      if (!rolig) r.tentTil = w.t + 0.5;
      meld(w, act, i, ['test-hydrogen', 'test-brennbar', ...(rolig ? ['forbrenning-H2'] : [])], tekst,
        { ligning: '2H₂(g) + O₂(g) → 2H₂O(g)', type: ['forbrenning'], forklaring: rolig ? 'Hydrogenet kan bare brenne der det møter oksygenet i lufta. Det er i åpningen på røret.' : 'Hydrogen reagerer med oksygen i lufta og danner vann. Gassen utvider seg brått, og det lager lyden.' });
      w.lyd(stor ? 'smell' : 'pop', i.id, rolig || f < 0.15 ? 0.25 : Math.min(1, 0.35 + (f * V) / 30));
      if (glor) { v.state.tent = true; v.state.glor = false; }
      return rolig ? 'rolig' : undefined;
    }
    r.tentTil = w.t + 0.5;
    const n = substance.get(brennbar)?.navn ?? brennbar; meld(w, act, i, ['test-brennbar'], `Gassen tar fyr og brenner i åpningen. Den inneholder ${n}.`, { type: ['forbrenning'] }); w.lyd('sus', i.id, 0.5);
    if (glor) { v.state.tent = true; v.state.glor = false; }
  } else if (O2 < 0.155 || CO2 > 0.12) {
    v.state.tent = false; v.state.glor = false;
    if (CO2 > 0.05) meld(w, act, i, ['test-karbondioksid', 'test-slukner'], `${glor ? 'Gløden' : 'Flammen'} slukner med en gang. Gassen er sannsynligvis karbondioksid.`, { forklaring: 'Karbondioksid brenner ikke og fortrenger oksygenet. Bekreft med kalkvann: det blir melkehvitt.' });
    else meld(w, act, i, ['test-slukner'], `${glor ? 'Gløden' : 'Flammen'} slukner. Det er for lite oksygen i gassen.`);
  } else if (!glor && kanTaFyr(i)) return 'innhold';
  else meldLuft(w, i, act, glor);
}

// ---------------------------------------------------------------- papir

function papir(w: World, v: LabObject, i: Beholder, a: TestAction, act: Activity): Driver {
  const iVaeske = a.hvor !== 'munning', s = a.s ?? 1.5, INN = 0.7, start = w.worldPose(v.id);
  if (v.state.bleket) throw new Avbrudd('Papiret er bleket og kan ikke skifte farge mer. Ta et nytt.');
  if (iVaeske && i.mix.volume < 0.05) throw new Avbrudd(`Det er ingen væske i ${w.navnB(i)}. Fukt papiret og hold det over åpningen for å teste en gass.`);
  if (w.barn(i.id, 'munn').some(erPropp)) throw new Avbrudd('Ta ut proppen først.');
  if (i.state.kork) i.state.kork = false;
  if (v.state.pH != null) { v.state.pH = null; v.state.farge = undefined; v.state.fuktet = false; w.meldSjelden('papirbit', 120, 'info', 'Du tok en ny bit papir. Hver bit brukes bare én gang.', v.id); }
  const arm = i.type !== 'u-ror' ? undefined : a.arm === 'hoyre' ? 'hoyre' : 'venstre', mix = arm && iVaeske ? w.armMix(i, arm) : i.mix;
  act.data = { fase: 'inn', hvor: iVaeske ? 'væske' : 'munning', ...(arm && { arm }) };
  let gjort = false, blek: (() => void) | null = null; // syra farger papiret først, og så ødelegger kloret fargen
  if (!iVaeske) v.state.fuktet = true; // tørt papir viser ingenting: gassen må løse seg i vannet på papiret
  const S = Math.max(s, 1.5), slutt = INN + S + 0.3;
  return { varighet: slutt, holder: [v.id], trengerTid: false, slutt: () => blek?.(), steg: (_dt, x) => {
    if (blek && x.t >= INN + 1.4) { blek(); blek = null; }
    const ap = apning(w, i); if (arm) { const q = w.verdenspunkt(i.id, [(arm === 'hoyre' ? 1 : -1) * 0.042, 0, 0]); ap.pos = [q[0], ap.pos[1], q[2]]; }
    const y = iVaeske ? w.worldPose(i.id).pos[1] + Math.max(0.004, w.niva(i) - 0.012) : ap.pos[1] + 0.008;
    hold(w, v.id, start, gripepose([0, 0, 0], [0, 0.06, 0], [ap.pos[0], y, ap.pos[2]], iVaeske ? [0.1, 1, 0.05] : [1, 0.25, 0.2]), x.t < INN + S ? x.t / INN : 1);
    if (x.t >= INN + 0.3 && !gjort) {
      gjort = true;
      if (iVaeske) {
        const pH = mix.analyse().pH;
        if (pH === null) { meld(w, act, i, ['test-indikatorpapir'], 'Papiret skifter ikke farge. Det er ikke vann i væsken, så det dannes ingen ioner som kan gi pH.'); return false; }
        if (bleker(mix)) blek = bleket(w, i, act, v, mix); else svar(w, act, v, i, pH, 'Løsningen');
      } else {
        const p = (k: string) => i.mix.conc(`g:${k}`);
        if (p('Cl2') > 2e-4) { fargPapir(v, 2.5); blek = () => { blekPapir(v); meld(w, act, i, ['test-klor', 'test-indikatorpapir'], `Papiret ${v.type === 'lakmuspapir' && (v.state.variant ?? v.storrelse) === 'rødt' ? 'blekes' : 'blir først rødt av syra, og så blekes det'}. Gassen er klor.`, { forklaring: 'Klor løser seg i vannet på papiret og danner saltsyre og hypoklorsyre. Hypoklorsyra ødelegger fargestoffet.' }); }; return false; }
        const pH = p('NH3') > 5e-5 ? 10.8 : p('HCl') > 5e-5 || p('HBr') > 5e-5 || p('HI') > 5e-5 || p('SO2') > 2e-4 || p('NO2') > 2e-4 ? 2 : p('CO2') > 0.2 ? 5.4 : 7;
        svar(w, act, v, i, pH, 'Gassen');
      }
    }
    return x.t >= slutt;
  } };
}
/** Farger papiret etter pH, og gir det som skjer like etterpå: fargen forsvinner. */
function bleket(w: World, i: Beholder, act: Activity, v: LabObject, mix: Mixture): () => void {
  const pH = mix.analyse().pH ?? 7; fargPapir(v, pH);
  return () => { blekPapir(v); meld(w, act, i, ['test-indikatorpapir'], `Papiret viser først ${pH > 8 ? 'basisk' : 'surt'}, og blekes så av ${pH > 6 ? 'hypokloritten' : 'kloret'}.`); };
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

/** Hold et glass opp ned over et lys eller en spritbrenner: dugg og karbondioksid samles, og flammen slukner når oksygenet tar slutt. */
function overLys(w: World, v: Beholder, i: LabObject, a: TestAction, act: Activity): Driver {
  if (!i.state.tent) throw new Avbrudd(`Tenn ${w.navnB(i)} først.`);
  if (v.state.dugg) { tomUt(w, v); delete v.state.dugg; } // duggen fra forrige gang tørkes av
  if (!v.mix.isEmpty) throw new Avbrudd(`Det er noe i ${w.navnB(v)}. Glasset må være tomt og tørt når det skal holdes opp ned.`);
  if (w.barn(v.id).some((b) => !['klype', 'hylse'].includes(b.parent!.slot))) throw new Avbrudd(`Ta ut det som står i ${w.navnB(v)} først.`);
  const s = a.s ?? 8, INN = 0.8, start = w.worldPose(v.id), H = hoydeAv(v), b = BRENSEL[i.state.brensel as string], at = tolkFormel(b.formel)!.atomer;
  const C = at.C ?? 0, h2o = (at.H ?? 0) / 2, o2 = C + h2o / 2 - (at.O ?? 0) / 2, m = v.mix;
  const klokke = a.klokke ? w.krev(a.klokke) : undefined;
  if (klokke && klokke.type !== 'stoppeklokke') throw new Avbrudd(`${stor(w.navnB(klokke))} kan ikke ta tida. Bruk en stoppeklokke.`);
  // Bare en del av røyken blir i glasset, resten renner over kanten. Av vannet slår omtrent 40 % seg ned på det kalde glasset med en gang.
  const FANGET = 0.6, DUGG = 0.4;
  act.data = { fase: 'inn' };
  let dugg = 0, meldtDugg = false, sluttet = false;
  const legg = () => { if (dugg > 0) { m.add({ sub: 'H2O', g: dugg * 18.015, T: m.state.T - 273.15 }); dugg = 0; w.endret(v.id); } };
  return { varighet: INN + s, holder: [v.id], trengerTid: true, steg: (dt, x) => {
    const f = w.verdenspunkt(i.id, anker(utstyr(i.type).modell ?? i.type, 'flamme'));
    hold(w, v.id, start, gripepose([0, H, 0], [0, 0, 0], [f[0], f[1] - 0.02, f[2]], [0, 1, 0]), x.t / INN);
    if (x.t < INN) return false;
    if (klokke && x.data.fase !== 'test') { klokke.state.tid = 0; klokke.state.gar = true; }
    x.data.fase = 'test';
    const r = w.rt(v.id), g = m.state.gas;
    if (!m.state.mem._luft) { const luft = romluft(w.Tamb, w.P), V = randvolum(v) / 1000; for (const k in luft) g[k] = (luft[k] * V) / (0.0831446 * w.Tamb); m.state.mem._luft = 1; }
    r.mem.hette = w.t + 0.5; r.aktivTil = w.t + 3;
    if (i.state.tent) {
      const n = (FANGET * b.W * dt) / (b.kJg * 1000) / molarMasse(b.formel);
      g.O2 = Math.max(0, (g.O2 ?? 0) - n * o2); g.CO2 = (g.CO2 ?? 0) + n * C; g.H2O = (g.H2O ?? 0) + (1 - DUGG) * n * h2o; dugg += DUGG * n * h2o;
      if (dugg > 2e-5) { legg(); v.state.dugg = 1; }
      if (!meldtDugg && x.t > INN + 1.5) { meldtDugg = true; meld(w, act, v, ['test-dugg'], `Innsiden av ${w.navnB(v)} dugger. Når ${w.navnB(i)} brenner, dannes det vann.`, { type: ['forbrenning'], forklaring: 'Hydrogenet i brenselet blir til vanndamp, som kondenserer på det kalde glasset.' }); }
      if ((gassandeler(m).O2 ?? 0) < 0.16 && !sluttet) {
        sluttet = true; i.state.tent = false; if (klokke) klokke.state.gar = false; w.lyd('sus', i.id, 0.2);
        meld(w, act, i, ['test-slukner'], `${stor(w.navnB(i))} slukner ${x.t - INN < 1.5 ? 'nesten med en gang' : `etter ${Math.round(x.t - INN)} sekunder`}. Det er ikke oksygenet som er helt brukt opp, men det er for lite igjen til at flammen kan brenne.`, { forklaring: 'En stearinflamme slukner når det er omtrent 16 % oksygen igjen i lufta rundt den.' });
      }
    }
    return x.t >= INN + s;
  }, slutt: () => { legg(); w.rt(v.id).mem.hette = -1; } };
}

/** Røret sitter i ei stativklemme: da er det brenneren som holdes under røret, i foten, og røret som står stille. */
function underKlemma(w: World, v: Beholder, i: LabObject, act: Activity, s: number): Driver {
  const start = w.worldPose(i.id), f0 = flamme(w, i)!, bunn = w.verdenspunkt(v.id, [0, 0.012, 0]), y = bunn[1] - (f0.pos[1] - start.pos[1]) - f0.h * 0.75;
  if (y < -0.05) throw new Avbrudd(`${stor(w.navnB(v))} sitter for lavt til at brenneren får plass under. Hev klemma først.`);
  const mal = { ...start, pos: [bunn[0] - (f0.pos[0] - start.pos[0]), Math.max(0, y), bunn[2] - (f0.pos[2] - start.pos[2])] as Vec3 }, INN = 0.8, under = i.parent?.id === v.parent!.id;
  act.data = { fase: 'inn' };
  return { varighet: INN + s, holder: under ? [] : [i.id], trengerTid: true, steg: (_dt, x) => {
    if (!flamme(w, i)) throw new Avbrudd('Flammen sluknet.');
    if (!under) hold(w, i.id, start, mal, x.t / INN);
    if (x.t < INN) return false;
    x.data.fase = 'test'; const r = w.rt(v.id); r.iFlamme = i.id; r.aktivTil = w.t + 2;
    return x.t >= INN + s;
  }, slutt: () => { w.rt(v.id).iFlamme = undefined; } };
}
/** Hold tråd, tang eller reagensrør i flammen. */
function iFlammen(w: World, v: Beholder, i: LabObject, a: TestAction, act: Activity): Driver {
  if (!i.state.tent) throw new Avbrudd(`Tenn ${w.navnB(i)} først.`);
  const trad = v.type === 'flammetrad', ror = !!profilAv(v), s = a.s ?? (trad ? 5 : ror ? 20 : 6), INN = 0.8, start = w.worldPose(v.id);
  if (ror && w.barn(v.id, 'munn').some((b) => erPropp(b) && !b.state.apen) && !w.tubes.some((t) => t.med === 'slange')) w.melding('advarsel', 'Varm aldri opp et tett rør. Ta ut proppen.', v.id);
  if (ror && v.mix.volume > 0.4 * (profilAv(v)!.capacity)) w.melding('advarsel', 'Røret er for fullt. Fyll høyst en tredel når du skal varme det, ellers kan væsken støtkoke og sprute ut.', v.id);
  const fast = ror && !!v.parent?.slot.startsWith('kjeft') ? underKlemma(w, v, i, act, s) : null; if (fast) return fast;
  const m = utstyr(v.type).modell ?? v.type, spiss: Vec3 = ror ? [0, 0.012, 0] : anker(m, 'spiss'), skaft: Vec3 = ror ? [0, 0.15, 0] : anker(m, 'grep');
  // Et bånd stikker 5 cm ut fra tanga. Den holdes på skrå over flammen, så det er enden av båndet som er i den.
  const baand = !ror && !trad && v.mix.state.solids.some((l) => ['band', 'strimmel', 'trad'].includes(l.form)), retning: Vec3 = ror ? [0.75, 0.66, 0.1] : baand ? [0.76, 0.63, 0.15] : [0.95, 0.3, 0.15], ut = baand ? 0.044 : 0;
  act.data = { fase: 'inn' };
  // Røret holdes i en klype. Ligger det en ledig på benken, brukes den.
  const paa = ror ? w.barn(v.id, 'klype')[0] : undefined, klype = ror && !paa && v.storrelse !== '10x75' && !v.parent?.slot.startsWith('kjeft') ? [...w.objects.values()].find((o) => o.type === 'reagensrorklype' && !o.parent && !w.erOpptatt(o.id)) : undefined, la: [number, number] | undefined = klype && [klype.pos[0], klype.pos[2]];
  if (klype) w.fest(klype, v, 'klype', true); else if (ror && !paa) w.meldSjelden('klype', 1800, 'info', 'Hold røret i en reagensrørklype like under kanten. Glasset blir varmt fort.', v.id);
  // Ellers kommer det en klype inn fra siden, for ingen holder et varmt rør med fingrene.
  const lant = ror && !paa && !klype ? { y: hoydeAv(v) - Math.min(0.035, hoydeAv(v) * 0.24) - anker('reagensrorklype', 'kjeft')[1], holdt: 2 * profileRadius(profilAv(v)!.outer.slice(1), profilAv(v)!.height * 0.7) * 0.01 } : null;
  let meldt = false;
  return { varighet: INN + s, holder: [v.id], trengerTid: true, steg: (_dt, x) => {
    const f = flamme(w, i);
    if (!f) throw new Avbrudd('Flammen sluknet.');
    const p: Vec3 = [f.pos[0], f.pos[1] + f.h * (ror ? 0.75 : 0.5), f.pos[2]], vugg = ror ? Math.sin(x.t * 2.5) * 0.004 : 0;
    hold(w, v.id, start, gripepose(spiss, skaft, [p[0] + vugg + ut * retning[0], p[1] + ut * retning[1], p[2] + ut * retning[2]], retning), x.t / INN);
    if (lant) { const P = w.worldPose(v.id); x.data.redskap = { reagensrorklype: { p: { ...P, pos: w.verdenspunkt(v.id, [0, lant.y, 0]) }, s: klem(x.t / (INN * 0.7), 0, 1), state: { holdt: lant.holdt } } }; }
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
  }, slutt: () => { w.rt(v.id).iFlamme = undefined; if (!ror && v.mix.rt.flamme) w.holdUt(v.id); if (klype?.parent?.id === v.id) w.los(klype, la, true); if (trad) { i.state.flammefarge = null; delete v.state.ioner; } } };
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
      // Et par prosent jern som sitter igjen inne i en sammensmeltet klump, er for lite til å løfte den.
      const f = i.mix.state.solids, gram = (l: (typeof f)[number]) => l.mol * i.mix.db.info(l.sub).M, klump = f.reduce((a, l) => a + (l.form === 'klump' && !MAGNETISK.has(l.sub) ? gram(l) : 0), 0);
      const jern = f.filter((l) => MAGNETISK.has(l.sub) && !l.paa && l.mol > 1e-7), fast = jern.reduce((a, l) => a + gram(l), 0) < 0.03 * klump;
      const tatt = fast ? [] : [...new Set(jern.map((l) => l.sub))];
      if (!tatt.length) { meld(w, act, i, ['test-umagnetisk'], 'Magneten trekker ikke til seg noe.'); return false; }
      for (const k of tatt) v.mix.merge(i.mix.takeSolid(k));
      w.endret(i.id); w.endret(v.id);
      meld(w, act, i, ['test-magnetisk'], `Magneten trekker til seg ${tatt.map((k) => substance.get(k)?.navn ?? k).join(' og ')}.`, { forklaring: 'Stoffene i en blanding beholder egenskapene sine og kan skilles fysisk. I en kjemisk forbindelse er egenskapene nye.' });
      w.lyd('klirr', i.id, 0.4);
    }
    return x.t >= 3;
  } };
}

// ---------------------------------------------------------------- nylontråd

/** Polymerer som dannes på grenseflaten mellom to væsker og kan trekkes opp som en tråd. Tørr masse per cm tråd er et anslag. */
const TRADSTOFF: Record<string, string> = { 'nylon-6.10': 'nylon', 'nylon-6.6': 'nylon' }, MG_PER_CM = 0.8;

const harHinne = (i: Beholder): boolean => i.mix.state.solids.some((l) => TRADSTOFF[l.sub] && l.mol > 1e-7);
/** Grip hinnen der væskene møtes, og trekk. Ny hinne dannes på den ferske grenseflaten, så tråden vokser til et av stoffene er brukt opp. */
function trekkTrad(w: World, v: Beholder, i: Beholder, a: TestAction, act: Activity): Driver {
  const hinne = () => i.mix.state.solids.filter((l) => TRADSTOFF[l.sub] && l.mol > 1e-7), sub = hinne()[0]?.sub;
  if (!sub) throw new Avbrudd(`Det er ingen hinne å gripe i ${w.navnB(i)}. Hell løsningen av syrekloridet forsiktig oppå løsningen av diaminet, så det dannes nylon der de møtes.`);
  if (!v.mix.isEmpty && !v.mix.state.solids.every((l) => l.sub === sub)) throw new Avbrudd('Legg fra deg det du holder i pinsetten først.');
  if (w.barn(i.id, 'munn').length) throw new Avbrudd(`Ta av ${w.navnB(w.barn(i.id, 'munn')[0])} først.`);
  const s = klem(a.s ?? 30, 2, 600), INN = 0.8, start = w.worldPose(v.id), spiss = anker(modellAv(v), 'spiss'), M = molarMasse(substance.get(sub)!.formula);
  const cm0: number = v.state.trad?.cm ?? 0; let cm = cm0;
  let sagt = cm0 > 0, tomt = 0;
  act.data = { fase: 'inn', hvor: 'væske', trad: 0 };
  return { varighet: INN + s, holder: [v.id], trengerTid: true, steg: (dt, x) => {
    const flate = w.verdenspunkt(i.id, [0, w.niva(i), 0]), opp = klem((x.t - INN) / 3, 0, 1) * (hoydeAv(i) + 0.06);
    hold(w, v.id, start, gripepose(spiss, [spiss[0], spiss[1] + 0.12, spiss[2]], [flate[0], flate[1] + opp, flate[2]], [0.45, 0.9, 0.1]), x.t / INN);
    if (x.t < INN) return false;
    x.data.fase = 'trekk';
    const r = w.rt(i.id); r.mem.ferskTil = w.t + 0.5; r.aktivTil = w.t + 3; // stoffene møtes like lett på den ferske grenseflaten som ved omrøring
    let igjen = 2e-5 * dt; // omtrent 5,6 mg nylon i sekundet, 7 cm tråd
    for (const l of hinne()) if (l.sub === sub && igjen > 0) { const n = Math.min(igjen, l.mol); igjen -= n; i.mix.taFast(sub, n); v.mix.leggFast({ sub, mol: n, form: 'trad', area: n * M * 40, susp: 0 }); cm += (n * M * 1000) / MG_PER_CM; }
    w.endret(i.id); w.endret(v.id); x.data.trad = cm - cm0; v.state.trad = { sub, cm };
    if (!sagt && cm > 3) { sagt = true; meld(w, act, i, ['nylon-trad'], 'En hvit, fuktig tråd følger med pinsetten opp. Ny hinne dannes med en gang der de to væskene møtes.', { type: ['organisk', 'polymerisering'], forklaring: 'Når hinnen løftes bort, møtes diaminet i vannet og syrekloridet i den upolare væsken på nytt, og det dannes mer nylon.' }); }
    tomt = igjen > 1.95e-5 * dt ? tomt + dt : 0;
    if (tomt > 5) { act.resultat = `Tråden slapp. Den ble ${lengde(cm)}. Det dannes ikke mer nylon, for ett av stoffene er brukt opp.`; return true; }
    return x.t >= INN + s;
  }, slutt: () => { if (tomt <= 5) act.resultat = `Tråden er ${lengde(cm)}.`; } };
}
const lengde = (cm: number): string => (cm < 100 ? `${Math.round(cm)} cm lang` : `${(cm / 100).toFixed(1).replace('.', ',')} m lang`);
