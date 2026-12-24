/** Alle handlingstypene. Hver av dem sjekker at det går an, og gir en Driver som World.step() kjører fram. */
import { navnILab } from '../chem/parse.ts';
import { FLATE, type Mixture } from '../chem/mixture.ts';
import { fastsum, vaeskeVed } from '../chem/nivaa.ts';
import { substance } from '../chem/registry.ts';
import { hexToLinear } from '../chem/spectra.ts';
import type { Form, Reagens } from '../chem/types.ts';
import { anker, CATALOG, elektrodeMasse, erFingerklemme, erPropp, finnUtstyr, hengerFlat, hoydeAv, kapasitet, KROK, modellAv, PAA_SKRAA, profilAv, randvolum, rRand, utstyr, variant } from './catalog.ts';
import { proppTil } from './catalog-fag.ts';
import { condObjekter, oppfylt } from './conditions.ts';
import { add, klem, qFra, qMul, qY, qZ, rot, sub } from './geom.ts';
import { BRENSEL, flamme } from './heat.ts';
import { avles, nullstillFotometer, proveFor, spektrumTopp, tall, taSpektrum } from './instruments.ts';
import { fyllMedLuft, nySlange } from './gasflow.ts';
import { tenntid } from './mat.ts';
import { kapillarmengde, tattUt } from './smeltepunkt.ts';
import { flyttPapir, settPapir, skrapAv, skrapes, tomGrot } from './filterpapir.ts';
import { kapillarvei, ledigKapillar, medFlekk } from './avsetting.ts';
import { ledigPlassPaaLinja } from './kromatografi.ts';
import { fangkar, gjorPlass } from './overlop.ts';
import { finnSpor, ledigPlass, plassPaaArk } from './placement.ts';
import { farligTilsetning } from './sikkerhet.ts';
import { heltOgOppreist, ryddOpp } from './uhell.ts';
import { brennbartStov, stovuhell } from './uhell-regler.ts';
import { heightAt, volumeAt } from './profiles.ts';
import { gassandeler, kjorTest, LEL } from './prover.ts';
import { romluft } from '../chem/gases.ts';
import { leggFra } from './gripe.ts';
import { boy, loft, luft, klippBit, LANGE, medSpatel, merk, naarSpatel, puss, ristTrakt, sjekkFrost, SKJE, skyll, spatelNaa, tork } from './grep.ts';
import { medLokketAv } from './lokk.ts';
import { snuNed } from './oppsamling.ts';
import { samleGlass, taOpp } from './saltbro.ts';
import { stoppGlass, stoppLoft, tilpassKlemmer } from './nedsenk.ts';
import { erLeder, kontaktAv, ledigKontakt, nedsenket, ordneElektrode, polAv, senkElektrode, settSving, stoppMotGlass } from './strom-geometri.ts';
import { nullstillKomponent } from './strom-komponenter.ts';
import { titrer } from './titrering.ts';
import { sjekkHandling } from './validering.ts';
import { erHaug, faststoff, hellI, holdtIgjen, kranstrom, mottaker, sol, stralefarge, tomUt } from './transfer.ts';
import type { Action, Activity, LabObject, ObjId, Pose, Tube, Vec3 } from './types.ts';
import { Avbrudd, pose, slerp, stor, type World } from './world.ts';

type Beholder = LabObject & { mix: Mixture };
export interface Driver {
  varighet: number;
  /** Objekter som er i bruk (holdes i hånda) så lenge handlingen varer. */
  holder?: ObjId[];
  /** Kan ikke gjøres unna på et øyeblikk: verden må få gå. */
  trengerTid?: boolean;
  /** Driv handlingen dt sekunder. true = ferdig. Utelatt: ferdig når varigheten er gått. */
  steg?(dt: number, act: Activity): boolean;
  slutt?(): void;
}
type H<K extends Action['a']> = (w: World, a: Extract<Action, { a: K }>, act: Activity, straks: boolean) => Driver | null;

const FLYTT = 0.7;
const flytt = (straks: boolean): Driver | null => (straks ? null : { varighet: FLYTT });
const T0 = 273.15;

// ---------------------------------------------------------------- felles sjekker

function ledig(w: World, ...ider: ObjId[]): void { for (const id of ider) if (w.erOpptatt(id)) throw new Avbrudd(`Vent til du er ferdig med ${w.navnB(id)}.`); }
/** Brønnene i dryppebrettet sitter fast. */
function fritt(w: World, o: LabObject): void { ledig(w, o.id); if (w.sitterFast(o)) throw new Avbrudd(`${stor(w.navnB(o))} sitter fast i ${w.navnB(o.parent!.id)}. Flytt eller rydd bort hele brettet.`); }

/** Det som står bak ei dør eller under et lokk, kan ikke tas ut før det er åpnet. */
function bakDor(w: World, o: LabObject): void { const f = o.parent && w.objekt(o.parent.id), g = f && utstyr(f.type).slots.find((s) => s.id === o.parent!.slot)?.stengt?.(f); if (g) throw new Avbrudd(g); }
/** Et lite rør inne i en kolbe er utilgjengelig så lenge proppen står i. */
function bakPropp(w: World, o: LabObject): void {
  const kolbe = o.parent?.slot === 'ror' ? w.objekt(o.parent.id) : undefined, m = kolbe && w.barn(kolbe.id, 'munn')[0];
  if (m) throw new Avbrudd(`${stor(w.navnB(o))} står inne i ${w.navnB(kolbe!)}. Ta av ${w.navnB(m)} først.`);
}
/** Det som skal fylles på: selve glasset, eller trakten som står i åpningen. */
function pafyll(w: World, id: ObjId): Beholder {
  const o = w.krevBeholder(id);
  if (o.type === 'gassproyte') throw new Avbrudd('Gassprøyta er bare til gass. Koble den til med en slange.');
  if (o.type === 'flammetrad') throw new Avbrudd('Dypp platinatråden i saltet eller løsningen i stedet.');
  if (['pipette', 'drapeteller'].includes(o.type)) throw new Avbrudd(`${stor(w.navnB(o))} suger opp væska nedenfra. Velg pipetta, trykk «Pipettér …», og si hvor den skal suge fra og slippe ut.`);
  if (!profilAv(o) && !['tang', 'digeltang', 'spatel', 'hoffmannapparat', 'sproyteflaske', 'kapillarror'].includes(o.type) && !utstyr(o.type).tags.includes('trakt')) throw new Avbrudd(`${stor(w.navnB(o))} fylles ikke på den måten.`);
  if (o.state.invertert) throw new Avbrudd(`${stor(w.navnB(o))} står opp ned.`);
  bakPropp(w, o);
  const m = w.barn(o.id, 'munn')[0];
  if (m && erPropp(m)) throw new Avbrudd(`Ta ut proppen av ${w.navnB(o)} først.`);
  if (m?.type === 'destillasjonsbro') throw new Avbrudd(`Ta av destillasjonshodet først.`);
  if (m && utstyr(m.type).tags.includes('trakt')) return m as Beholder;
  if (m) throw new Avbrudd(`${stor(w.navnB(m))} ligger over åpningen. Ta den bort først.`);
  if (o.state.kork) o.state.kork = false;
  if (o.state.tett) o.state.tett = false;
  return o;
}

// ---------------------------------------------------------------- stillinger når noe holdes i hånda

/** Beveg `id` fra hvileplassen mot `mal` (s = 0..1) og hold den der. */
export function hold(w: World, id: ObjId, fra: Pose, mal: Pose, s: number): void {
  const x = klem(s, 0, 1), y = x * x * (3 - 2 * x), p = fra.pos.map((v, i) => v + (mal.pos[i] - v) * y) as Vec3;
  p[1] += Math.sin(Math.PI * x) * 0.05;
  w.rt(id).holdt = pose(p, slerp(fra.quat, mal.quat, y));
}
/** Stilling der punktet `spiss` (lokalt) er i `mal`, og skaftet peker mot `retning`. */
export function gripepose(spiss: Vec3, skaft: Vec3, mal: Vec3, retning: Vec3): Pose {
  const q = qFra(sub(skaft, spiss), retning);
  return pose(sub(mal, rot(q, spiss)), q);
}
/** Glasstaven væska renner langs: tuppen nesten inntil papiret der det er tre lag tykt, og toppen litt bort fra glasset det helles fra. */
interface Stav { id: ObjId; start: Pose; tipp: Vec3; retning: Vec3 }
const STAV = { r: 0.003, ut: 0.01, ned: 0.03, helning: 0.1 };
function ledetStav(w: World, fra: LabObject, til: LabObject, side: number): Stav | undefined {
  if (til.type !== 'trakt' || !til.state.filterpapir || fra.type === 'sproyteflaske') return undefined;
  const s = [...w.objects.values()].find((x) => x.type === 'glasstav' && !w.erOpptatt(x.id) && (!x.parent || x.parent.id === fra.id)); if (!s) return undefined;
  return { id: s.id, start: w.worldPose(s.id), tipp: w.verdenspunkt(til.id, [STAV.ut, hoydeAv(til) - STAV.ned, 0]), retning: [side * Math.sin(STAV.helning), Math.cos(STAV.helning), 0] };
}
/** Staven føres inn over kanten på trakta og ned mot papiret. u: 0 der den lå, 1 på plass. Ut igjen løftes den samme vei, med u fra 1 til 0,6. */
function foerStav(w: World, s: Stav, u: number): void {
  const over = add(s.tipp, s.retning.map((x) => x * 0.075) as Vec3), P = (p: Vec3) => gripepose([0, 0, 0], [0, 0.2, 0], p, s.retning); if (u < 0.6) return hold(w, s.id, s.start, P(over), u / 0.6);
  const k = klem((u - 0.6) / 0.4, 0, 1), y = k * k * (3 - 2 * k); w.rt(s.id).holdt = P(over.map((x, i) => x + (s.tipp[i] - x) * y) as Vec3);
}
/** Der væska forlater staven: på oversiden av den, nederst. */
const stavspiss = (s: Stav, side: number): Vec3 => add(s.tipp, [-side * STAV.r * Math.cos(STAV.helning), STAV.r * Math.sin(STAV.helning), 0]);

/** Helling: tuten rett over åpningen på mottakeren, vippet så væskeflaten når kanten. Med stav hviler tuten mot den. */
function hellepose(w: World, fra: LabObject, til: LabObject, side: number, mer: number, stav?: Stav): Pose {
  if (fra.type === 'sproyteflaske') { // klemmes, ikke helles: tuten peker ned i åpningen, og flaska står på siden den kom fra
    const q = qMul(qY(side > 0 ? Math.PI : 0), qZ(0.32)), t = w.verdenspunkt(til.id, [0, hoydeAv(til), 0]); return pose(sub([t[0] - side * 0.004, Math.max(0.16, t[1] + 0.012), t[2]], rot(q, anker('sproyteflaske', 'spiss'))), q);
  }
  const p = profilAv(fra), H = hoydeAv(fra), r = p ? p.inner[p.inner.length - 1][0] * 0.01 : utstyr(fra.type).radius;
  const full = randvolum(fra), f = klem(w.nivamL(fra) / Math.max(1, full), 0, 1);
  // Halvfull: flaten går fra kanten til motsatt bunnhjørne. Fullere: slakere. Tommere: brattere.
  const vinkel = (f >= 0.5 ? Math.atan(((1 - f) * 2 * H) / (2 * r)) : Math.PI / 2 - Math.atan((2 * r * Math.pow(f * 2, 0.6)) / H)) * mer + 0.05;
  const q = qMul(qY(side > 0 ? 0 : Math.PI), qZ(-Math.min(vinkel, 2.1)));
  const tp = profilAv(til), rt = tp ? tp.inner[tp.inner.length - 1][0] * 0.01 : utstyr(til.type).radius;
  const topp = w.verdenspunkt(til.id, [0, hoydeAv(til), 0]), kant: Vec3 = [topp[0] - side * Math.min(rt * 0.35, 0.012), topp[1] + 0.012, topp[2]];
  if (til.type === 'trakt') { // et fullt glass står nesten rett, og må holdes høyere for å gå klar av kanten på trakta
    const klar = utstyr(til.type).radius + 0.006, t = Math.tan(klem(vinkel, 0.3, 1.5));
    if (!stav) kant[1] = topp[1] + klem((klar + side * (kant[0] - topp[0])) / t, 0.012, 0.09);
    else { const k = Math.tan(STAV.helning), ut = side * (stav.tipp[0] - topp[0]) - STAV.r - 0.0015, h = klem((klar + ut + k * STAV.ned) / Math.max(0.1, t - k), 0.035, 0.125); kant[0] = topp[0] + side * (ut + k * (h + STAV.ned)); kant[1] = topp[1] + h; kant[2] = stav.tipp[2]; }
  }
  const tuta = (p?.spout?.out ?? 0) * 0.01;
  return pose(sub(kant, rot(q, [r + tuta, H, 0])), q);
}

// ---------------------------------------------------------------- helling og tilsetting

function hell(w: World, a: Extract<Action, { a: 'hell' }>, act: Activity): Driver {
  const fra = w.krevBeholder(a.fra), ild = w.krev(a.til);
  if (!ild.mix && ild.state.tent !== undefined) return hellGass(w, fra, ild, act);
  if (a.fra === a.til) throw new Avbrudd('Kan ikke helle over i det samme glasset.');
  if (a.medPapir) { ledig(w, a.fra, a.til); return flyttPapir(w, a); }
  if (fra.state.kran !== undefined) return tapp(w, fra, a, act);
  const til = pafyll(w, a.til);
  ledig(w, a.fra); bakPropp(w, fra);
  if (til.type === 'kapillarror') { const bit = kapillarmengde(w, til, fra.mix); act.data = { fase: 'hell', fast: true, mLs: 0 }; return { varighet: 2, slutt: () => { til.mix.merge(bit); w.endret(til.id); w.endret(fra.id); } }; }
  if (utstyr(fra.type).tags.includes('trakt') && (fra.mix.volume > Math.max(1.5, 1.2 * holdtIgjen(fra)) || !faststoff(fra).length)) throw new Avbrudd(faststoff(fra).length ? 'La trakten renne av først. Da kan du skrape det faste stoffet av papiret.' : 'Tøm trakten i stedet for å helle fra den.');
  if (fra.type === 'gassproyte') throw new Avbrudd('Koble en slange til gassprøyta for å flytte gassen.');
  const m = w.barn(fra.id, 'munn')[0];
  if (m && !erPropp(m) && m.type !== 'urglass') throw new Avbrudd(`Ta ${w.navnB(m)} av ${w.navnB(fra)} først.`);
  if (m) throw new Avbrudd(`Ta ut ${erPropp(m) ? 'proppen' : 'lokket'} av ${w.navnB(fra)} først.`);
  if (fra.state.kork) fra.state.kork = false;
  const V0 = fra.mix.volume, fast = faststoff(fra);
  if (fra.type === 'pinsett' && fast.length) return leggFra(w, fra, til, act);
  if (V0 < 1e-3 && !fast.length) throw new Avbrudd(`Det er ingenting å helle i ${w.navnB(fra)}.`);
  const start = w.worldPose(fra.id), side = start.pos[0] <= w.worldPose(til.id).pos[0] ? 1 : -1;
  const alt = a.mL === undefined && !a.dekanter, OPP = 0.8, NED = 0.4;

  if (V0 < 1e-3 || (!a.dekanter && erHaug(fra))) { // bare faste stoffer, tørre eller fuktige: de sklir ut mot slutten, eller tas med spatel
    const farge = w.visuell(fra.id).faste[0]?.farge, del = (a.mL ?? Infinity) / fra.mix.fastVolum;
    const ta = (): Mixture => { // kornene tar med seg sin del av væska som sitter mellom dem
      const bit = del < 1 ? tattUt(w, fra.mix, del) : skrapes(fra) ? skrapAv(w, fra) : tomUt(w, fra); if (del < 1 && V0 >= 1e-3) bit.merge(fra.mix.takeVolume(del * fra.mix.volume, { medFast: false }));
      w.endret(fra.id); bit.state.gas = {}; return bit;
    };
    const gi = (bit: Mixture) => { farligTilsetning(w, til, bit, act); hellI(w, til, bit); };
    if (del < 1 && a.mL! <= SKJE && spatelNaa(fra, til)) return medSpatel(w, fra, til, act, ta, gi);
    if (del < 1 && fast.every((l) => LANGE.has(l.form)) && naarSpatel(fra)) return klippBit(w, fra, til, act, ta, gi);
    act.data = { fase: 'opp', fast: true, farge, mLs: 0 };
    return { varighet: OPP + 1.2 + NED, holder: [fra.id], steg: (dt, x) => {
      hold(w, fra.id, start, hellepose(w, fra, til, side, klem((x.t - OPP) / 0.8, 0.3, 1)), x.t / OPP);
      if (x.t >= OPP) x.data.fase = 'hell';
      if (x.t >= OPP + 0.7 && !x.data.ferdig) { gi(ta()); x.data.ferdig = true; x.data.fase = 'ned'; }
      void dt; return x.t >= OPP + 1.2 + NED;
    } };
  }

  const rest = a.dekanter ? Math.min(V0 * 0.9, Math.max(0.5, 0.04 * V0) + 0.5 * fra.mix.fastVolum) : 0;
  let mal = a.mL ?? V0 - rest;
  if (a.mL !== undefined && a.mL > V0 - rest + 0.05) { w.melding('info', `Det var bare ${tall(V0, V0 < 10 ? 1 : 0)} mL i ${w.navnB(fra)}.`, fra.id); mal = V0 - rest; }
  const trangt = Math.min(profilAv(fra)?.inner.at(-1)![0] ?? 1, profilAv(til)?.inner.at(-1)![0] ?? 3) < 1.0;
  let q = klem(mal / 4, trangt ? 1.5 : 3, trangt ? 4 : 25);
  if (a.varighet) q = mal / Math.max(0.2, a.varighet - OPP - NED);
  let gjort = 0;
  if (fra.type === 'sproyteflaske' && til.state.filterpapir) til.state.fuktet = true; // papiret fuktes rundt hele, så det sitter inntil glasset
  const f0 = stralefarge(w, fra.id);
  const stav = ledetStav(w, fra, til, side); act.data = { fase: 'opp', mLs: 0, mL: mal, overfort: 0, ...f0, ...(stav && { stav: stavspiss(stav, side) }) };
  return { varighet: OPP + mal / q + NED, holder: stav ? [fra.id, stav.id] : [fra.id], steg: (dt, x) => {
    const d = x.data; if (stav) foerStav(w, stav, d.fase === 'ned' ? 1 - (x.t - d.slutt) : x.t / OPP);
    if (d.fase !== 'ned') hold(w, fra.id, start, hellepose(w, fra, til, side, d.fase === 'opp' ? 0.6 + 0.4 * (x.t / OPP) : 1, stav), x.t / OPP);
    if (x.t < OPP) return false;
    if (d.fase === 'opp') d.fase = 'hell';
    if (d.fase === 'hell') {
      const v = Math.min(q * dt, mal - gjort), siste = mal - gjort - v < 1e-6;
      Object.assign(d, stralefarge(w, fra.id), { mLs: q });
      const plass = w.ledigVolum(til);
      if (v > plass + 1e-6 && fangkar(w, til)) w.meldSjelden(`over:${til.id}`, 30, 'info', `Det renner over kanten på ${w.navnB(til)} og ned i ${w.navnB(fangkar(w, til)!)}.`, til.id);
      else if (v > plass + 1e-6) { // over kanten
        const bit = fra.mix.takeVolume(Math.min(fra.mix.volume, plass + 2), {}); w.endret(fra.id);
        farligTilsetning(w, til, bit, x);
        hellI(w, til, bit);
        throw new Avbrudd(`Det er fullt i ${w.navnB(til)}. ${tall(gjort + plass, 0)} mL fikk plass, og litt rant utover benken.`);
      }
      let bit: Mixture;
      if (siste && alt) { bit = skrapes(fra) ? skrapAv(w, fra) : tomUt(w, fra); bit.state.gas = {}; } else { bit = fra.mix.takeVolume(v, {}); w.endret(fra.id); }
      farligTilsetning(w, til, bit, x);
      hellI(w, til, bit);
      gjort += v; d.overfort = gjort;
      if (siste) { d.fase = 'ned'; d.mLs = 0; d.slutt = x.t; }
      return false;
    }
    return x.t >= d.slutt + NED;
  } };
}

/**
 * Gassen i glasset helles over en flamme. Karbondioksid er halvannen gang så tungt som luft og renner ut som vann, og flammen slukner.
 * Glasset tippes så vidt, så væsken blir igjen. Omtrent halvparten av gassen når fram, resten blandes med lufta på veien (anslag).
 */
function hellGass(w: World, fra: Beholder, ild: LabObject, act: Activity): Driver {
  ledig(w, fra.id); bakPropp(w, fra);
  if (w.barn(fra.id, 'munn').length) throw new Avbrudd(`Ta ${w.navnB(w.barn(fra.id, 'munn')[0])} av ${w.navnB(fra)} først.`);
  if (!ild.state.tent) throw new Avbrudd(`Tenn ${w.navnB(ild)} først.`);
  const start = w.worldPose(fra.id), side = start.pos[0] <= w.worldPose(ild.id).pos[0] ? 1 : -1, INN = 0.8, S = 2.5, H = hoydeAv(fra), m = fra.mix;
  const stov = brennbartStov(m); let vurdert = false;
  act.data = { fase: 'opp', mLs: 0 };
  return { varighet: INN + S, holder: [fra.id], trengerTid: true, steg: (dt, x) => {
    const f = w.verdenspunkt(ild.id, anker(utstyr(ild.type).modell ?? ild.type, 'flamme')), full = klem(w.nivamL(fra) / Math.max(1, randvolum(fra)), 0, 1);
    const q = qMul(qY(side > 0 ? 0 : Math.PI), qZ(-(1.25 - 1.0 * full))), p = profilAv(fra), r = p ? rRand(p) : 0.03;
    hold(w, fra.id, start, pose(sub([f[0] - side * 0.01, f[1] + 0.05, f[2]], rot(q, [r, H, 0])), q), x.t / INN);
    if (x.t < INN) return false;
    const g = m.state.gas, x0 = gassandeler(m), V = m.gassvolum * 1000, ut = 1 - Math.exp(-dt / 0.8);
    if (!vurdert && stov && x.t > INN + 0.4) { vurdert = true; tomUt(w, fra); stovuhell(w, ild, stov, f); act.resultat = 'Støvet tok fyr i lufta.'; return false; } // pulveret drysses ut i en sky
    if (!vurdert && x.t > INN + 0.8) {
      vurdert = true;
      const tung = ((x0.CO2 ?? 0) + (x0.SO2 ?? 0) + (x0.Ar ?? 0)) * V, co2 = (x0.CO2 ?? 0) * V > 0.8 * tung;
      const meld = (id: string[], tekst: string, forklaring?: string) => { act.resultat = tekst; for (const k of id) { w.hendelser.set(k, w.t); w.hendelser.set(`${ild.id}|${k}`, w.t); } w.kjemi(ild.id, { t: w.t, kind: 'reaksjon', id: id[0], tekst, forklaring }); };
      if (tung > 15 * (ild.type === 'bunsenbrenner' ? 20 : 1)) {
        ild.state.tent = false; ild.state.glor = false; w.lyd('sus', ild.id, 0.2);
        meld([co2 ? 'test-karbondioksid' : 'test-slukner', 'test-slukner'], `${stor(w.navnB(ild))} slukner, enda ingenting synlig renner ut av ${w.navnB(fra)}.`, `${co2 ? 'Karbondioksid' : 'Gassen'} er tyngre enn luft og renner ned over flammen som en usynlig væske. Der den fortrenger oksygenet, kan ikke flammen brenne.`);
      } else {
        const brennbar = Object.keys(x0).find((k) => k !== 'O2' && x0[k] > (LEL[k] ?? 0.03) && (LEL[k] !== undefined || substance.get(k)?.brenner));
        if (brennbar) { w.rt(fra.id).tentTil = w.t + 0.5; meld(['test-brennbar'], 'Gassen tar fyr idet den når flammen. Hell aldri en brennbar gass eller damp mot en flamme.'); }
        else meld(['test-negativ'], 'Flammen brenner som før. Det er mest vanlig luft i glasset.');
      }
    }
    // Lufta strømmer inn der gassen renner ut.
    const luft = romluft(w.Tamb, w.P);
    if (V > 1) for (const k of new Set([...Object.keys(g), ...Object.keys(luft)])) g[k] = (g[k] ?? 0) + ut * (((luft[k] ?? 0) * V) / 1000 / (0.0831446 * m.state.T) - (g[k] ?? 0));
    w.endret(fra.id);
    return x.t >= INN + S;
  } };
}

/** Helling fra noe med kran: åpne den til riktig mengde har rent ut. */
function tapp(w: World, o: Beholder, a: Extract<Action, { a: 'hell' }>, act: Activity): Driver {
  const m = mottaker(w, o), til = w.krevBeholder(a.til);
  if (o.mix.volume < 1e-3) throw new Avbrudd(`Det er tomt i ${w.navnB(o)}.`);
  if (m?.id !== til.id && w.barn(til.id, 'munn')[0]?.id !== m?.id) throw new Avbrudd(`Sett ${w.navnB(til)} under ${w.navnB(o)} først.`);
  const start = o.mix.volume, mal = Math.min(a.mL ?? start, start);
  act.data = { fase: 'hell', mL: mal, overfort: 0 };
  return { varighet: mal / 1.2 + 1, holder: [o.id], trengerTid: true, steg: (_dt, x) => {
    const gjort = start - o.mix.volume, igjen = mal - gjort;
    x.data.overfort = gjort; x.data.mLs = kranstrom(o);
    if (igjen <= 0.026 || o.mix.volume < 1e-3) return true;
    const maks = o.type === 'byrette' ? 1 : 0.9;
    o.state.kran = igjen > 1.5 ? maks : igjen > 0.35 ? 0.35 : 0.2;
    return false;
  }, slutt: () => { o.state.kran = 0; } };
}

const STYKKER = new Set<Form>(['biter', 'band', 'strimmel', 'trad', 'spiker', 'stang', 'plate', 'klump']);

/** Destillert vann som har stått i lufta, inneholder litt CO₂ og er svakt surt (pH rundt 5,7). Det demper pH-spranget rundt 7 i en titrering. */
const luftetVann = (r: Reagens): Reagens => (r.sub === 'H2O' && !r.form && (r.T ?? 20) < 60 && (r.mL ?? r.g ?? 0) > 0 ? { sub: 'CO2', M: 1.4e-5, mL: r.mL ?? r.g, T: r.T } : r);

/** Vann som har stått i lufta, er mettet med oksygen og nitrogen også. */
const luftmett = (m: Mixture, r: Reagens): void => {
  if (r.sub !== 'springvann' && (r.sub !== 'H2O' || luftetVann(r) === r)) return;
  const V = (r.mL ?? r.g ?? 0) / 1000, a = m.state.aq; a.O2 = (a.O2 ?? 0) + 2.8e-4 * V; a.N2 = (a.N2 ?? 0) + 5.4e-4 * V;
};

function tilsett(w: World, a: Extract<Action, { a: 'tilsett' }>, act: Activity): Driver {
  const r = a.hva, s = substance.get(r.sub), o0 = w.krev(a.til);
  if (o0.type === 'alkoholbrenner') return fyllBrenner(w, o0, r);
  const til = pafyll(w, a.til);
  if (r.form && !(r.form in FLATE)) throw new Avbrudd(`Ukjent form: ${r.form}.`);
  let prove: Mixture;
  try { prove = w.nyMix({ T: T0 + (r.T ?? w.Tamb - T0) }); prove.add(luftetVann({ T: w.Tamb - T0, ...r })); luftmett(prove, r); } catch (e) { throw new Avbrudd(e instanceof Error ? e.message : String(e)); }
  if (til.type === 'kapillarror') prove = kapillarmengde(w, til, prove);
  const V = prove.volume, fast = prove.state.solids.filter((x) => x.mol > 0);
  const gassI = Object.keys(prove.state.gas).length > 0;
  if (V <= 0 && !fast.length && !gassI) throw new Avbrudd('Oppgi hvor mye du vil tilsette (gram, mL, mol eller dråper).');
  const stykke = fast.length > 0 && STYKKER.has(fast[0].form);
  const metode = a.metode ?? (V <= 0 ? (gassI && !fast.length ? 'hell' : stykke ? 'pinsett' : 'skje') : r.drops !== undefined || V < 1 ? 'dråpeteller' : 'hell');
  const INN = 0.7, UT = 0.4;
  const look = V > 0 ? prove.visual(1).lag.at(-1) : undefined, f = fast.length ? prove.visual(1).faste[0] : undefined;
  act.data = {
    fase: 'inn', metode, navn: s?.navn ?? r.sub, hva: r, mLs: 0, mL: V, overfort: 0,
    farge: look ? look.sigma.map((x) => Math.exp(-x * 0.4)) : f?.farge ?? (s ? hexToLinear(s.farge) : [1, 1, 1]), sigma: look?.sigma, form: fast[0]?.form,
  };
  const logg = () => w.journal.linjer.push({ t: w.t, type: 'handling', tekst: `Tilsatte ${mengdetekst(r)} ${s ? navnILab(s, r.M !== undefined) : r.sub} i ${w.navnB(til)}.`, obj: til.id });

  if (V <= 1e-6) { // fast stoff eller gass
    const g = fast.reduce((x, l) => x + l.mol, 0), T = metode === 'pinsett' ? 0.3 : Math.max(0.6, Math.min(6, (r.g ?? 1) / 6)), HELL = a.varighet ? Math.max(0.1, a.varighet - INN - UT) : T;
    void g;
    let gitt = 0;
    return { varighet: INN + HELL + UT, steg: (_dt, x) => {
      x.data.fase = x.t < INN ? 'inn' : x.t < INN + HELL ? 'hell' : 'ut';
      const p = metode === 'pinsett' || gassI ? (x.t >= INN + 0.15 ? 1 : 0) : klem((x.t - INN) / HELL, 0, 1);
      if (p > gitt) {
        const andel = p >= 1 ? 1 : (p - gitt) / (1 - gitt);
        const bit = andel >= 1 ? prove : del(w, prove, andel);
        farligTilsetning(w, til, bit, x); if (til.state.knust || til.mix.volume > 0 && bit.state.solids.length) hellI(w, til, bit); else { til.mix.merge(bit); w.endret(til.id); }
        if (p >= 1 && gitt < 1) logg();
        gitt = p; x.data.overfort = p;
        if (metode === 'pinsett' && til.mix.volume > 1) w.lyd('plask', til.id, 0.4); else if (metode === 'pinsett') w.lyd('klirr', til.id, 0.4);
      }
      return x.t >= INN + HELL + UT;
    } };
  }
  const drypp = metode === 'dråpeteller', antall = Math.max(1, Math.round(V / 0.05));
  let q = drypp ? V / antall / Math.min(0.55, 8 / antall) : metode === 'pipette' ? klem(V / 4, 0.5, 5) : klem(V / 4, 2.5, 30);
  if (a.varighet) q = V / Math.max(0.2, a.varighet - INN - UT);
  let gjort = 0, samlet = 0;
  return { varighet: INN + V / q + UT, steg: (dt, x) => {
    const d = x.data;
    if (x.t < INN) return false;
    if (gjort < V - 1e-9) {
      d.fase = 'hell'; d.mLs = q;
      samlet += q * dt;
      const enhet = V / antall;
      let v = drypp ? Math.floor(samlet / enhet + 1e-9) * enhet : samlet;
      v = Math.min(v, V - gjort);
      if (v <= 0) return false;
      samlet -= v;
      const plass = w.ledigVolum(til);
      if (v > plass + 1e-6) { const b = prove.takeVolume(plass + 1, { medFast: true }); farligTilsetning(w, til, b, x); hellI(w, til, b); throw new Avbrudd(`Det er fullt i ${w.navnB(til)}. ${tall(gjort + plass, 0)} av ${tall(V, 0)} mL fikk plass.`); }
      const bit = V - gjort - v < 1e-6 ? prove : prove.takeVolume(v, { medFast: true });
      farligTilsetning(w, til, bit, x); hellI(w, til, bit);
      gjort += v; d.overfort = gjort;
      if (drypp) { d.drypp = (d.drypp ?? 0) + 1; w.lyd('drypp', til.id, 0.3); }
      if (gjort >= V - 1e-6) { gjort = V; d.fase = 'ut'; d.mLs = 0; d.slutt = x.t; logg(); }
      return false;
    }
    return x.t >= d.slutt + UT;
  } };
}
/** En andel av en blanding med faste stoffer. */
function del(w: World, m: Mixture, andel: number): Mixture {
  const ut = w.nyMix({ T: m.state.T });
  for (const id of new Set(m.state.solids.map((l) => l.sub))) { const g = m.analyse().solids.filter((x) => x.id === id).reduce((a, x) => a + x.g, 0); ut.merge(m.takeSolid(id, g * andel)); }
  return ut;
}
function fyllBrenner(w: World, o: LabObject, r: Reagens): Driver {
  if (!BRENSEL[r.sub] || r.M !== undefined) throw new Avbrudd('Spritbrenneren kan bare fylles med ren alkohol (metanol, etanol, propan-1-ol, butan-1-ol eller pentan-1-ol).');
  if (o.state.tent) throw new Avbrudd('Slukk brenneren før du fyller den.');
  const m = w.nyMix(); m.add(r);
  const g = m.vekt();
  return { varighet: 1.5, slutt: () => { o.state.brenselG = o.state.brensel === r.sub ? Math.min(90, o.state.brenselG + g) : g; o.state.brensel = r.sub; } };
}
export function mengdetekst(r: Reagens): string {
  const t = (v: number) => String(+v.toPrecision(4)).replace('.', ',');
  const m = r.g !== undefined ? `${t(r.g)} g` : r.mL !== undefined ? `${t(r.mL)} mL` : r.drops !== undefined ? `${r.drops} ${r.drops === 1 ? 'dråpe' : 'dråper'}` : `${t(r.mol ?? 0)} mol`;
  return r.M !== undefined ? `${m} ${t(r.M)} mol/L` : r.pst !== undefined ? `${m} ${t(r.pst)} %` : m;
}

/** Sett av en liten dråpe på startlinja. Hvert fargestoff i dråpen blir en egen flekk, og de ligger oppå hverandre til løpemidlet kommer. */
function settAv(w: World, a: Extract<Action, { a: 'pipetter' }>, act: Activity): Driver {
  const fra = w.krevBeholder(a.fra), p = w.krev(a.til);
  if (!(a.mL > 0) || a.mL > 0.06) throw new Avbrudd('Sett av en liten dråpe, høyst 0,05 mL. En stor flekk flyter ut.');
  if (fra.mix.volume < a.mL) throw new Avbrudd(`Det er for lite væske i ${w.navnB(fra)}.`);
  if (p.state.front > 0.05) throw new Avbrudd('Papiret er allerede vått av løpemidlet. Bruk en ny strimmel.');
  const x = a.x ?? ledigPlassPaaLinja(p);
  if (x === null) throw new Avbrudd('Det er ikke plass til flere flekker på startlinja.');
  const sted = klem(x, 0.08, 0.92), kap = ledigKapillar(w, fra), VAR = kap ? 2.4 : 1.6, vei = kap && kapillarvei(w, fra, p, sted, w.worldPose(kap.id));
  act.data = { fase: 'slipp', mL: a.mL, verktoy: kap?.id ?? null, ...stralefarge(w, fra.id) };
  return { varighet: VAR, holder: kap ? [kap.id] : [], steg: (_dt, d) => { if (kap && vei) w.rt(kap.id).holdt = vei(klem(d.t / VAR, 0, 1)); return d.t >= VAR; }, slutt: () => {
    const { flekker, nye: F } = medFlekk(w, p, fra, a.mL, sted), mer = (F[0]?.mL ?? 0) > a.mL * 1.001;
    fra.mix.takeVolume(a.mL); w.endret(fra.id); if (kap) kap.state.avsatt = fra.id;
    p.state.flekker = flekker;
    act.resultat = mer ? `Satte av litt mer fra ${w.navnB(fra)} på den samme flekken.` : F.length && F.every((f) => f.uv) ? `Satte av en flekk fra ${w.navnB(fra)}. Den er fargeløs og synes bare under UV-lampa.` : F.length ? `Satte av en flekk fra ${w.navnB(fra)}.` : 'Dråpen er nesten fargeløs og synes ikke på papiret.';
    w.journal.linjer.push({ t: w.t, type: 'handling', tekst: act.resultat, obj: p.id });
  } };
}

function pipetter(w: World, a: Extract<Action, { a: 'pipetter' }>, act: Activity): Driver {
  if (['kromatografipapir', 'tlcplate'].includes(w.krev(a.til).type)) return settAv(w, a, act);
  const fra = w.krevBeholder(a.fra), til = pafyll(w, a.til);
  ledig(w, a.fra); bakPropp(w, fra);
  if (!(a.mL > 0)) throw new Avbrudd('Oppgi et volum større enn 0 mL.');
  if (fra.mix.volume < a.mL - 1e-6) throw new Avbrudd(fra.mix.volume < 0.05 ? `Det er ingen væske å pipettere i ${w.navnB(fra)}.` : `Det er bare ${tall(fra.mix.volume, 1)} mL i ${w.navnB(fra)}. Du trenger ${tall(a.mL, 2)} mL.`);
  const m = w.barn(fra.id, 'munn').find((b) => erPropp(b) || b.type === 'urglass');
  if (m) throw new Avbrudd(`Ta ${erPropp(m) ? 'ut proppen' : 'bort urglasset'} av ${w.navnB(fra)} først.`);
  if (w.ledigVolum(til) < a.mL && !fangkar(w, til)) throw new Avbrudd(`Det er ikke plass til ${tall(a.mL, 2)} mL til i ${w.navnB(til)}. Skal noe renne over, må glasset stå i en skål eller et kar.`);
  // Den minste pipetta som rommer volumet, er den nøyaktigste. Er alle for små, må det pipetteres flere ganger med den største.
  const draper = a.med === 'dråpepipette' || til.type === 'kyvette' || til.type === 'dryppbronn', ledige = [...w.objects.values()].filter((o) => o.type === (draper ? 'drapeteller' : 'pipette') && !w.erOpptatt(o.id) && (!draper || (!o.parent && o.mix?.isEmpty !== false)));
  if (draper && a.mL > 3) throw new Avbrudd('En dråpepipette rommer 3 mL. Ta mindre om gangen, eller bruk en helpipette.');
  const pip = ledige.sort((p, q) => Number(kapasitet(p) < a.mL - 1e-6) - Number(kapasitet(q) < a.mL - 1e-6) || (kapasitet(p) < a.mL - 1e-6 ? kapasitet(q) - kapasitet(p) : kapasitet(p) - kapasitet(q)))[0];
  const SUG = klem(a.mL / 8, 0.8, 4), SLIPP = klem(a.mL / 5, 0.8, 6), t1 = 0.8, t2 = t1 + SUG, t3 = t2 + 1, t4 = t3 + SLIPP, start = pip && w.worldPose(pip.id);
  if (fra.state.kork) fra.state.kork = false;
  let inne: Mixture | null = null, sluppet = 0;
  act.data = { fase: 'inn', verktoy: pip?.id ?? null, draper, mL: a.mL, inne: 0, ...stralefarge(w, fra.id) };
  return { varighet: t4 + 0.6, holder: pip ? [pip.id] : [], steg: (_dt, x) => {
    const d = x.data, t = x.t;
    if (pip && start) {
      const over = (o: LabObject, y: number): Pose => pose(add(w.worldPose(o.id).pos, [0, y, 0]));
      const iFra = over(fra, 0.012), iTil = over(til, hoydeAv(til) * 0.8), opp = over(fra, 0.25);
      if (t < t1) hold(w, pip.id, start, iFra, t / t1); else if (t < t2) hold(w, pip.id, iFra, iFra, 1);
      else if (t < t3) hold(w, pip.id, opp, iTil, (t - t2) / (t3 - t2)); else hold(w, pip.id, iTil, iTil, 1);
    }
    d.fase = t < t1 ? 'inn' : t < t2 ? 'sug' : t < t3 ? 'flytt' : t < t4 ? 'slipp' : 'ut';
    if (t >= t1 && !inne) { inne = fra.mix.takeVolume(a.mL); w.endret(fra.id); }
    d.inne = t < t2 ? a.mL * klem((t - t1) / SUG, 0, 1) : a.mL - sluppet;
    if (inne && t >= t3 && sluppet < a.mL) {
      const p = klem((t - t3) / SLIPP, 0, 1), v = p >= 1 ? a.mL - sluppet : a.mL * p - sluppet, bit = p >= 1 ? inne : inne.takeVolume(v);
      gjorPlass(w, til, v); farligTilsetning(w, til, bit, x); hellI(w, til, bit); sluppet += v; d.mLs = a.mL / SLIPP;
      if (p >= 1) { sluppet = a.mL; d.mLs = 0; w.journal.linjer.push({ t: w.t, type: 'handling', tekst: `${draper ? `Hadde omtrent ${tall(a.mL, a.mL < 1 ? 1 : 0)} mL` : `Pipetterte ${tall(a.mL, 2)} mL`} fra ${w.navnB(fra)} til ${w.navnB(til)}.`, obj: til.id }); }
    }
    return t >= t4 + 0.6;
  } };
}

// ---------------------------------------------------------------- røring

function ror(w: World, a: Extract<Action, { a: 'rør' }>, act: Activity): Driver {
  const o = w.krevBeholder(a.id), s = a.s ?? 5, morter = o.type === 'morter';
  if (o.mix.isEmpty) throw new Avbrudd(`Det er ingenting å røre i ${w.navnB(o)}.`);
  if (w.barn(o.id, 'munn').some(erPropp)) throw new Avbrudd('Ta ut proppen, eller rist kolben i stedet.');
  const stav = morter ? undefined : [...w.objects.values()].find((x) => x.type === 'glasstav' && !w.erOpptatt(x.id) && (!x.parent || x.parent.id === o.id));
  const start = stav && w.worldPose(stav.id), p = profilAv(o);
  act.data = { verktoy: stav?.id ?? null, morter };
  return { varighet: s + 0.5, holder: stav ? [stav.id] : [], steg: (_dt, x) => {
    const r = w.rt(o.id);
    if (x.t < s) { r.ror = morter ? 0.3 : 0.8; r.rorTil = w.t + 0.3; r.aktivTil = w.t + 2; }
    if (stav && start && p) {
      const f = x.t * 2 * Math.PI * 1.4, rb = p.inner.find((q) => q[1] > p.height * 0.2)?.[0] ?? 1, b = w.verdenspunkt(o.id, [Math.cos(f) * rb * 0.0055, (p.inner[0][1] + 0.4) * 0.01, Math.sin(f) * rb * 0.0055]);
      const topp = w.verdenspunkt(o.id, [0.01, hoydeAv(o) + 0.06, 0.02]);
      hold(w, stav.id, start, gripepose([0, 0, 0], [0, 0.2, 0], b, sub(topp, b)), x.t / 0.6);
    }
    if (morter && x.t >= s && !x.data.knust) {
      x.data.knust = true;
      for (const l of o.mix.state.solids) if (l.form !== 'pulver' && !substance.get(l.sub)?.metallisk) { l.form = 'pulver'; l.area = Math.max(l.area, 500 * (o.mix.analyse().solids.find((q) => q.id === l.sub)?.g ?? 0)); }
      w.endret(o.id);
    }
    return x.t >= s + 0.5;
  } };
}
/** Innholdet i det lille røret renner ut i kolben det står i. */
function velt(w: World, kolbe: Beholder, ror: Beholder): void {
  if (ror.mix.volume > 0.01 || faststoff(ror).length) { const bit = tomUt(w, ror); bit.state.gas = {}; hellI(w, kolbe, bit); w.rt(kolbe.id).hastTil = w.t + 2; }
  ror.state.veltet = true;
}
function tipp(w: World, a: Extract<Action, { a: 'tipp' }>): Driver {
  const o = w.krevBeholder(a.id), ror = w.barn(o.id, 'ror')[0] as Beholder | undefined;
  ledig(w, o.id);
  if (!utstyr(o.type).slots.some((s) => s.id === 'ror')) throw new Avbrudd(`${stor(w.navnB(o))} kan ikke tippes slik. Bruk en kolbe med et lite reagensrør inni.`);
  if (!ror) throw new Avbrudd(`Det står ikke noe lite reagensrør inne i ${w.navnB(o)}. Sett et rør på 10 × 75 mm med det ene stoffet ned i kolben først.`);
  if (ror.state.veltet) throw new Avbrudd(`${stor(w.navnB(ror))} ligger allerede i ${w.navnB(o)}.`);
  if (!w.barn(o.id, 'munn').length) w.melding('info', `Det er ikke propp i ${w.navnB(o)}. Gassen som dannes, går rett ut i rommet.`, o.id);
  const start = w.worldPose(o.id), topp = hoydeAv(o), OPP = 0.9, HOLD = 0.6;
  return { varighet: 2 * OPP + HOLD, holder: [o.id], steg: (_dt, x) => {
    const s = klem(Math.min(x.t, 2 * OPP + HOLD - x.t) / OPP, 0, 1), y = s * s * (3 - 2 * s), q = qMul(start.quat, qZ(-1.15 * y));
    const r = w.rt(o.id), midt = add(start.pos, rot(start.quat, [0, topp * 0.45, 0])); // dreies om midten av kolben, så den går klar av benken
    r.holdt = pose(add(sub(midt, rot(q, [0, topp * 0.45, 0])), [0, 0.03 * y, 0]), q); r.ror = 0.5 * s; r.rorTil = w.t + 0.3; r.aktivTil = w.t + 3;
    if (x.t >= OPP && !ror.state.veltet) velt(w, o, ror);
    return x.t >= 2 * OPP + HOLD;
  } };
}
function rist(w: World, a: Extract<Action, { a: 'rist' }>): Driver {
  const o = w.krevBeholder(a.id), s = a.s ?? 4, start = w.worldPose(o.id);
  ledig(w, o.id);
  if (o.type === 'skilletrakt' && w.barn(o.id, 'munn').some(erPropp)) { if (o.state.kran > 0) throw new Avbrudd('Steng krana før du snur skilletrakten.'); return ristTrakt(w, o, s); }
  if (w.barn(o.id, 'under').length || o.type === 'byrette' || o.type === 'glasskar') throw new Avbrudd(`${stor(w.navnB(o))} kan ikke ristes slik det står nå.`);
  const apen = !w.barn(o.id, 'munn').length && !o.state.kork && !utstyr(o.type).tags.includes('kolbe') && o.type !== 'reagensror', inni = w.barn(o.id, 'ror').find((x) => !x.state.veltet) as Beholder | undefined;
  return { varighet: s + 0.3, holder: [o.id], steg: (_dt, x) => {
    const r = w.rt(o.id);
    if (inni && !inni.state.veltet && x.t > 0.4) velt(w, o, inni);
    if (x.t < s) { r.ror = apen ? 0.7 : 1; r.rorTil = w.t + 0.3; r.aktivTil = w.t + 2; r.mem.luftes = w.t + 0.35; r.mem.lufting = apen ? 0.3 : o.type === 'reagensror' ? 0.7 : 4; }
    const f = x.t * 2 * Math.PI * 2.2, amp = klem(x.t * 2, 0, 1) * klem((s - x.t) * 2, 0, 1) * 0.012;
    r.holdt = pose(add(start.pos, [Math.cos(f) * amp, Math.min(0.03, x.t * 0.1) * klem((s - x.t) * 3, 0, 1), Math.sin(f) * amp]), start.quat);
    return x.t >= s + 0.3;
  } };
}

// ---------------------------------------------------------------- kobling

const harPropp = (w: World, o: LabObject) => o.type === 'gummipropp' || o.type === 'gassproyte' || o.type === 'lighter' || w.barn(o.id, 'munn').some((b) => b.type === 'gummipropp');

function koble(w: World, a: Extract<Action, { a: 'koble' }>, act: Activity, straks: boolean): Driver | null {
  const f = w.krev(a.fra), t = w.krev(a.til);
  if (f === t && a.med !== 'ledning') throw new Avbrudd('Velg to forskjellige ting å koble sammen.');
  if (a.med === 'slange') {
    const kilde = harPropp(w, f) && t.type !== 'lighter', mal = harPropp(w, t); // lighteren er alltid der gassen kommer fra
    if (!kilde && !mal) {
      if ([f, t].some((o) => o.type === 'propp' || w.barn(o.id, 'munn').some((b) => b.type === 'propp'))) throw new Avbrudd('Den hele proppen har ikke noe rør å feste slangen til. Bytt til en gummipropp med glassrør.');
      const tarPropp = [f, t].find((o) => utstyr(o.type).slots.some((s) => s.accepts.includes('propp')));
      throw new Avbrudd(tarPropp ? `Slangen må festes til et glassrør. Sett en gummipropp i ${w.navnB(tarPropp)} først.` : 'En slange går mellom en gummipropp med glassrør, en gassprøyte eller en lighter og det gassen skal ledes ned i.');
    }
    const annen = kilde ? t : f;
    if (!annen.mix && annen.type !== 'gummipropp') throw new Avbrudd(`Slangen kan ikke kobles til ${w.navnB(annen)}.`);
    w.tubes = w.tubes.filter((s) => s.med !== 'slange' || (s.fra !== a.fra && s.til !== a.fra));
    w.tubes.push({ fra: kilde ? a.fra : a.til, til: kilde ? a.til : a.fra, med: 'slange', mLs: 0 }); nySlange(w, kilde ? f : t);
    if ([f, t].some((o) => o.type === 'gassproyte') && annen.mix && annen.type !== 'gassproyte' && !harPropp(w, annen)) w.melding('info', `Slangen henger løst ned i ${w.navnB(annen)}. Skal gassen derfra samles i sprøyta, må det sitte en gummipropp med glassrør i åpningen.`, annen.id);
  } else if (a.med === 'ledning') {
    const el = [f, t].find((o) => o.type === 'phelektrode'), app = [f, t].find((o) => o.type === 'phmeter');
    if (el && app) { app.state.sonde = el.id; w.tubes.push({ fra: el.id, til: app.id, med: 'ledning' }); return flytt(straks); }
    for (const o of [f, t]) if (!erLeder(o)) throw new Avbrudd(`${stor(w.navnB(o))} leder ikke strøm. Koble ledningen til en elektrode, et måleinstrument, en strømkilde eller en komponent.`);
    const velg = (o: LabObject, navn: string | undefined, pol: '+' | '-' | undefined): string => {
      const k = utstyr(o.type).kontakter!;
      if (navn !== undefined && !k.includes(navn)) throw new Avbrudd(`${stor(w.navnB(o))} har ikke noen kontakt som heter «${navn}». Mulige: ${k.join(', ')}.`);
      return navn ?? (pol && k.length > 1 ? kontaktAv(o, undefined, pol) : ledigKontakt(w, o));
    };
    if (f === t && utstyr(f.type).kontakter!.length < 2) throw new Avbrudd(`${stor(w.navnB(f))} har bare én kontakt. Velg noe annet å koble ledningen til.`);
    const kf = velg(f, a.kontaktFra, a.polFra), kt = f === t && a.kontaktTil === undefined && a.polTil === undefined ? utstyr(t.type).kontakter!.find((k) => k !== kf)! : velg(t, a.kontaktTil, a.polTil);
    if (f === t && kf === kt) throw new Avbrudd('Velg to forskjellige kontakter.');
    const s: Tube = { fra: a.fra, til: a.til, med: 'ledning', polFra: polAv(kf), polTil: polAv(kt), kontaktFra: kf, kontaktTil: kt, A: 0 };
    const lik = (q: Tube, x: ObjId, kx: string, y: ObjId, ky: string) => q.fra === x && q.til === y && kontaktAv(w.krev(x), q.kontaktFra, q.polFra) === kx && kontaktAv(w.krev(y), q.kontaktTil, q.polTil) === ky;
    if (w.tubes.some((q) => q.med === 'ledning' && (lik(q, a.fra, kf, a.til, kt) || lik(q, a.til, kt, a.fra, kf)))) throw new Avbrudd('Den ledningen er allerede koblet til.');
    // Begge ledningene fra en komponent på samme kontakt: da er det ikke noe mellom dem
    for (const [x, kx, y, ky] of [[f, kf, t, kt], [t, kt, f, kf]] as const) {
      const samme = w.tubes.some((q) => q.med === 'ledning' && ((q.fra === x.id && q.til === y.id && kontaktAv(x, q.kontaktFra, q.polFra) !== kx && kontaktAv(y, q.kontaktTil, q.polTil) === ky) || (q.til === x.id && q.fra === y.id && kontaktAv(x, q.kontaktTil, q.polTil) !== kx && kontaktAv(y, q.kontaktFra, q.polFra) === ky)));
      if (f !== t && samme && utstyr(y.type).kontakter!.length > 1) { w.melding('advarsel', `Begge ledningene fra ${w.navnB(x)} sitter på samme kontakt på ${w.navnB(y)}. Da er det ingen spenning mellom dem. Flytt den ene til den andre kontakten.`, x.id); break; }
    }
    w.tubes.push(s);
  } else {
    const [A, B] = [w.krevBeholder(a.fra), w.krevBeholder(a.til)];
    for (const o of [A, B]) {
      if (!['begerglass', 'erlenmeyerkolbe', 'kalorimeter', 'petriskal', 'inndampingsskal'].includes(o.type)) throw new Avbrudd(`Saltbroen passer best mellom to begerglass. Den kan ikke settes i ${w.navnB(o)}.`);
      if (o.mix.volume < 1) throw new Avbrudd(`Fyll løsning i ${w.navnB(o)} først, ellers når ikke saltbroen ned i væsken.`);
    }
    if (w.tubes.some((s) => s.med === 'saltbro' && [s.fra, s.til].sort().join() === [a.fra, a.til].sort().join())) throw new Avbrudd('Det står allerede en saltbro mellom disse glassene.');
    let bro = [...w.objects.values()].find((o) => o.type === 'saltbro' && !o.state.fra);
    samleGlass(w, A, B, straks, bro?.id);
    if (!bro) { let n = 1; while (w.objekt(`saltbro${n}`)) n++; bro = w.lag('saltbro', `saltbro${n}`, undefined, undefined); }
    if (bro.parent) w.los(bro, undefined, false);
    for (const [o, annen] of [[A, B], [B, A]] as const) { // elektrodene på yttersiden, broen i midten
      const v = Math.atan2(-(w.worldPose(annen.id).pos[2] - w.worldPose(o.id).pos[2]), w.worldPose(annen.id).pos[0] - w.worldPose(o.id).pos[0]);
      for (const e of w.barn(o.id, 'i')) if (e.type === 'elektrode') e.rotY = v + Math.PI - (hengerFlat(e) ? Math.sign(Math.cos(v) || 1) * PAA_SKRAA : 0); // litt mot bakkant av benken
    }
    if (!straks) w.rt(bro.id).anim = { fra: w.worldPose(bro.id), t: 0, T: FLYTT };
    bro.state.fra = a.fra; bro.state.til = a.til;
    w.tubes.push({ fra: a.fra, til: a.til, med: 'saltbro' });
    act.data.saltbro = bro.id;
  }
  return flytt(straks);
}

function kobleFra(w: World, a: Extract<Action, { a: 'koble-fra' }>): null {
  const ende = (s: Tube, forst: boolean) => { const o = w.objekt(forst ? s.fra : s.til); return o && (forst ? kontaktAv(o, s.kontaktFra, s.polFra) : kontaktAv(o, s.kontaktTil, s.polTil)); };
  const passer = (s: Tube, snudd: boolean) => (snudd ? s.til : s.fra) === a.fra && (!a.kontaktFra || ende(s, !snudd) === a.kontaktFra) && (!a.kontaktTil || ende(s, snudd) === a.kontaktTil);
  const iKontakt = (s: Tube) => (!a.kontaktFra && !a.kontaktTil) || passer(s, false) || passer(s, true);
  const treff = (s: Tube) => (a.til === undefined ? s.fra === a.fra || s.til === a.fra : (s.fra === a.fra && s.til === a.til) || (s.fra === a.til && s.til === a.fra)) && iKontakt(s);
  const bort = w.tubes.filter(treff);
  if (!bort.length) throw new Avbrudd(`Det er ingenting koblet til ${w.navnB(a.fra)}.`);
  w.tubes = w.tubes.filter((s) => !treff(s));
  for (const s of bort) {
    if (s.med === 'saltbro') for (const o of w.objects.values()) if (o.type === 'saltbro' && o.state.fra === s.fra && o.state.til === s.til) taOpp(w, o);
    if (s.med === 'ledning') for (const id of [s.fra, s.til]) { const o = w.objekt(id); if (o?.type === 'phmeter') o.state.sonde = null; }
  }
  return null;
}

// ---------------------------------------------------------------- tabellen

/** Drikker med så mye karbondioksid at flaska står under trykk når den er lukket. */
const erBrus = (sub: string) => (substance.get(sub)?.blanding?.deler.find((d) => d.sub === 'CO2')?.g ?? 0) > 2;
const HANDLINGER: { [K in Action['a']]: H<K> } = {
  'ta-fram': (w, a) => {
    if (w.objekt(a.id)) throw new Avbrudd(`Det finnes allerede noe som heter «${a.id}» på benken.`);
    const d = finnUtstyr(a.type);
    if (!d) throw new Avbrudd(`Kjenner ikke utstyret «${a.type}».`);
    const v = variant(a.type);
    let str = a.storrelse ?? v?.storrelse;
    if (str !== undefined && d.storrelser) {
      const n = String(str).replace(/\s*ml$/i, '').trim();
      const s = d.storrelser.find((x) => x.id === n || x.navn === str || x.id.toLowerCase() === n.toLowerCase());
      if (!s) throw new Avbrudd(`${d.navn} finnes i ${d.storrelser.map((x) => x.navn).join(', ')}, ikke ${str}.`);
      str = s.id;
    }
    if (a.innhold?.length && !d.profil && d.kapasitet === undefined) throw new Avbrudd(`${d.navn} kan ikke ha innhold.`);
    const o = w.lag(d.id, a.id, str, a.at, a.etikett, v?.state ? { ...v.state, ...a.state } : a.state);
    if (d.id === 'reagensror' && !a.at) for (const f of w.objects.values()) if (f.type === 'reagensrorstativ') { const r = finnSpor(w, o, f); if ('slot' in r) { w.fest(o, f, r.slot.id, false); break; } }
    if (o.type === 'sproyteflaske' && !a.innhold) { o.mix!.add(luftetVann({ sub: 'H2O', mL: 400, T: w.Tamb - T0 })); luftmett(o.mix!, { sub: 'H2O', mL: 400 }); }
    try { for (const r of a.innhold ?? []) { o.mix!.add(luftetVann({ T: w.Tamb - T0, ...r })); luftmett(o.mix!, r); } if (o.type === 'reagensflaske' && a.innhold?.some((r) => erBrus(r.sub))) o.state.skrukork = true; } catch (e) { w.slett(o.id); throw new Avbrudd(e instanceof Error ? e.message : String(e)); }
    if (a.innhold?.length && o.mix && w.nivamL(o) > randvolum(o) + 1e-6) { const v = o.mix.volume; const ut = o.mix.takeVolume(Math.max(0, v - vaeskeVed(randvolum(o), fastsum(o.mix)))); sol(w, o.pos, ut.volume, [1, 1, 1]); w.melding('advarsel', `${tall(v, 0)} mL er mer enn det er plass til i ${w.navnB(o)}. Resten rant over.`, o.id); }
    return null;
  },
  'fjern': (w, a) => { const o = w.krev(a.id); fritt(w, o); if (o.type === 'saltbro' && o.state.fra) kobleFra(w, { a: 'koble-fra', fra: o.state.fra, til: o.state.til }); w.slett(a.id); return null; },
  'rydd-opp': (w, a) => { if (a.id) w.krev(a.id); ryddOpp(w, a.id); return null; },
  'tøm': (w, a) => {
    const o = w.krevBeholder(a.id); ledig(w, a.id);
    return { varighet: 1.2, holder: [], slutt: () => { tomUt(w, o); if (o.type === 'gassproyte') o.state.mL = 0; delete o.state.sot; delete o.state.ioner; if (o.state.papir) o.state.papir = false; if (o.state.invertert && !o.parent) { o.state.invertert = false; o.state.tett = false; } w.rt(o.id).mem = {}; } };
  },
  'flytt': (w, a, _x, straks) => {
    const o = w.krev(a.id); fritt(w, o);
    if (o.type === 'saltbro' && o.state.fra) kobleFra(w, { a: 'koble-fra', fra: o.state.fra, til: o.state.til });
    bakDor(w, o); sjekkFrost(w, o); const fra = w.worldPose(o.id), var1 = o.parent?.slot;
    if (o.parent) w.los(o, a.til, !straks);
    delete o.state.veltet; o.pos = [klem(a.til[0], -0.93, 0.93), 0, klem(a.til[1], -0.3, 0.33)];
    const [x, z] = ledigPlass(w, o, [o.pos[0], o.pos[2]]); // skyves bort fra det som står der fra før
    if (Math.hypot(x - o.pos[0], z - o.pos[2]) > 0.02 || var1) o.pos = [x, 0, z];
    tilpassKlemmer(w, o);
    if (!straks) w.rt(o.id).anim = { fra, t: 0, T: FLYTT };
    return flytt(straks);
  },
  'plasser': (w, a, act, straks) => {
    const o = w.krev(a.id); let f = w.krev(a.i); fritt(w, o);
    if (utstyr(o.type).tags.includes('digel') && a.slot !== 'under') { const t = w.barn(f.id).find((x) => x.type === 'leirtrekant'); if (t) { f = t; a = { ...a, slot: undefined }; } } // digelen settes i trekanten som ligger på trefoten
    if (o.type === 'saltbro') {
      const F = w.worldPose(f.id).pos, vei = (b: LabObject) => { const p = w.worldPose(b.id).pos; return Math.hypot(p[0] - F[0], p[2] - F[2]); };
      const andre = w.beholdere().filter((b) => b.id !== f.id && b.type === f.type && b.mix.volume > 1).sort((p, q) => vei(p) - vei(q));
      if (!andre.length) throw new Avbrudd('Saltbroen trenger to glass med løsning ved siden av hverandre.');
      return koble(w, { a: 'koble', fra: f.id, til: andre[0].id, med: 'saltbro' }, act, straks);
    }
    const ark = a.slot ? null : plassPaaArk(w, o, f);
    if (ark) return 'i' in ark ? HANDLINGER.plasser(w, { ...a, i: ark.i, ...(o.type === 'ark' ? { slot: 'ark' } : {}) }, act, straks) : HANDLINGER.flytt(w, { a: 'flytt', id: o.id, til: ark.til }, act, straks);
    // Et rør som er fylt til randen, skal snus i karet. På skrå i badet ville det bare rent ut.
    if (!a.slot && f.type === 'glasskar' && o.mix && !o.mix.state.solids.length && o.mix.volume > 0.85 * randvolum(o) && 'slot' in finnSpor(w, o, f, 'oppsamling')) a = { ...a, slot: 'oppsamling' };
    const r = finnSpor(w, o, f, a.slot);
    if (!('slot' in r)) throw new Avbrudd(r.grunn);
    if (f.type === 'elektrode') return overElektrode(w, o as Beholder, f, act, straks);
    const byr = r.slot.id === 'fot' ? byretteUtenGlass(w, f) : undefined;
    if (byr && 'slot' in finnSpor(w, o, byr, 'under')) return HANDLINGER.plasser(w, { a: 'plasser', id: o.id, i: byr.id, slot: 'under' }, act, straks);
    if (o.parent?.id === f.id && o.parent.slot === r.slot.id) return null;
    if (r.slot.id === 'oppsamling') {
      const e = w.barn(f.id, 'i').find((x) => x.type === 'elektrode' && !w.barn(f.id, 'oppsamling').some((y) => y.state.over === x.id) && !utstyr('elektrode').slots[0].krav!(x, o));
      return e ? overElektrode(w, o as Beholder, e, act, straks) : fyllOgSnu(w, o as Beholder, f as Beholder, act, straks);
    }
    if (r.slot.id === 'ror' && w.barn(f.id, 'munn').length) throw new Avbrudd(`Ta av ${w.navnB(w.barn(f.id, 'munn')[0])} først.`);
    if (r.slot.id === 'munn' && o.type === 'reagensror') {
      if (!o.mix!.isEmpty) throw new Avbrudd(`${stor(w.navnB(o))} må være tomt når det skal holdes opp ned over et annet rør.`);
      if (w.barn(o.id).some((b) => !['klype', 'hylse'].includes(b.parent!.slot))) throw new Avbrudd(`Ta ut det som står i ${w.navnB(o)} først.`);
    }
    bakDor(w, o); bakPropp(w, o); sjekkFrost(w, o); delete o.state.veltet;
    if (o.parent?.slot === 'oppsamling') { w.loftOpp(o); o.state.tett = false; } else w.proppUt(o);
    if (erPropp(o) && r.slot.id === 'munn') delete f.state.over; // røret løftes av elektroden før proppen settes i
    const hvelv = r.slot.id === 'munn' && o.type === 'reagensror';
    if (o.state.invertert && !hvelv) o.state.tett = false; // snus med åpningen opp, og ingen holder for den
    if (hvelv || o.state.invertert) o.state.invertert = hvelv;
    if (hvelv) { fyllMedLuft(w, o as Beholder); o.state.tett = false; }
    if (o.type === 'propp' && r.slot.id === 'munn') o.storrelse = proppTil(2 * rRand(profilAv(f)!)); // de henger i samme skuff, så man tar den som passer
    if (o.state.krok) o.state.krok = false;
    if (o.storrelse === 'krok' && r.slot.id === 'i') { o.state.krok = true; o.state.krokR ??= 0.008; }
    if (r.slot.kind === 'klemme') f.state.forskyv = o.type === 'elektrode' ? 0.016 : 0; // plass til en elektrode til i glasset under
    w.fest(o, f, r.slot.id, !straks);
    if (o.type === 'elektrodeholder') o.state.maks = r.slot.id === 'munn' ? hoydeAv(f) - profilAv(f)!.inner[0][1] * 0.01 - 0.004 : 1; // elektrodene stopper mot bunnen
    const flytting = w.rt(o.id).anim;
    w.rt(o.id).anim = undefined; // høydene regnes fra der tingen skal stå, ikke fra der den kommer fra
    if (o.type === 'elektrode' && r.slot.kind === 'klemme' && f.type === 'klemme') { ordneElektrode(w, f); senkElektrode(w, f); }
    if (r.slot.kind === 'under' && !senkElektrode(w, f)) justerHoyde(w, o, f);
    if (o.type === 'byrette') { // glasset som alt står på fotplata, hører nå til byretta
      const st = f.parent && w.objekt(f.parent.id), g = st && byretteUtenGlass(w, st) === o ? w.barn(st.id, 'fot').find((x) => x.mix) : undefined;
      if (g && 'slot' in finnSpor(w, g, o, 'under')) { w.fest(g, o, 'under', !straks); justerHoyde(w, g, o); }
    }
    justerFlamme(w, f);
    tilpassKlemmer(w, o);
    w.rt(o.id).anim = flytting;
    return flytt(straks);
  },
  'løsne': (w, a, _x, straks) => {
    const o = w.krev(a.id); fritt(w, o);
    if (o.type === 'saltbro' && o.state.fra) return kobleFra(w, { a: 'koble-fra', fra: o.state.fra, til: o.state.til });
    if (!o.parent) throw new Avbrudd(`${stor(w.navnB(o))} står allerede fritt på benken.`);
    bakDor(w, o); bakPropp(w, o); sjekkFrost(w, o);
    w.los(o, a.til, !straks);
    return flytt(straks);
  },
  'tilsett': tilsett,
  'hell': hell,
  'pipetter': pipetter,
  'kran': (w, a) => {
    const o = w.krevBeholder(a.id);
    if (o.state.kran === undefined) throw new Avbrudd(`${stor(w.navnB(o))} har ingen kran.`);
    const v = klem(a.apning, 0, 1);
    if (v > 0 && o.mix.volume < 1e-3) throw new Avbrudd(`Det er tomt i ${w.navnB(o)}.`);
    if (v > 0 && !mottaker(w, o)) throw new Avbrudd(`Sett et glass under ${w.navnB(o)} før du åpner kranen.`);
    o.state.kran = v;
    return null;
  },
  'titrer': titrer,
  'rør': ror,
  'rist': rist,
  'tipp': tipp,
  'skyll': skyll,
  'tørk': tork,
  'puss': puss,
  'bøy': boy,
  'luft': luft,
  'merk': merk,
  'løft': loft,
  'sett': (w, a) => {
    const o = w.krev(a.id);
    if (a.felt === 'kran' && !Number.isFinite(Number(a.verdi))) throw new Avbrudd('Åpningen på krana må være et tall fra 0 til 1.');
    if (a.felt === 'kran') return HANDLINGER.kran(w, { a: 'kran', id: a.id, apning: Number(a.verdi) }, null!, false);
    if (a.felt === 'tent') return a.verdi ? HANDLINGER.tenn(w, { a: 'tenn', id: a.id }, null!, false) : HANDLINGER.slukk(w, { a: 'slukk', id: a.id }, null!, false);
    const k = utstyr(o.type).kontroller?.find((x) => x.type !== 'knapp' && x.felt === a.felt);
    let v = a.verdi;
    if (k?.type === 'skyver') { v = Number(v); if (!Number.isFinite(v)) throw new Avbrudd(`«${k.navn}» må være et tall.`); v = klem(v as number, k.min, k.max); }
    if (k?.type === 'valg' && !k.valg.some((x) => x.id === v)) throw new Avbrudd(typeof v === 'string' || typeof v === 'number' ? `«${v}» er ikke et gyldig valg for «${k.navn}».` : `Oppgi et gyldig valg for «${k.navn}»: ${k.valg.map((x) => x.navn).join(', ')}.`);
    if (!k) {
      const mulige = (utstyr(o.type).kontroller ?? []).flatMap((x) => (x.type === 'knapp' ? [] : [x.felt])), naa = o.state[a.felt] ?? utstyr(o.type).state?.[a.felt];
      if (naa === undefined && !(a.felt in o.state)) throw new Avbrudd(`${stor(w.navnB(o))} har ingen innstilling som heter «${a.felt}».${mulige.length ? ` Mulige: ${mulige.join(', ')}.` : ''}`);
      if (typeof naa === 'number' && (typeof v !== 'number' || !Number.isFinite(v))) throw new Avbrudd(`«${a.felt}» må være et tall.`);
    }
    if (k?.type === 'bryter') v = !!v;
    if (a.felt === 'filterpapir') delete o.state.fuktet; // nytt papir er tørt
    if (a.felt === 'papir') { ledig(w, o.id); settPapir(w, o, !!v); return null; }
    o.state[a.felt] = v;
    if (o.type === 'elektrode' && a.felt === 'sub') { o.state.belegg = {}; o.state.film = {}; o.state.masse = elektrodeMasse(String(v), o.storrelse); }
    if (erFingerklemme(o) && a.felt === 'sving') settSving(o, v as number);
    if (o.type === 'laboratorieloft' && a.felt === 'hoyde') stoppLoft(w, o);
    if (erFingerklemme(o) && (a.felt === 'hoyde' || a.felt === 'sving')) { stoppMotGlass(w, o); if (a.felt === 'hoyde') stoppGlass(w, o); }
    if (o.type === 'stativring' && a.felt === 'hoyde') stoppGlass(w, o);
    if (utstyr(o.type).kontakter) w.kretsNa = true; // regn kretsen på nytt med en gang
    if (o.type === 'alkoholbrenner' && a.felt === 'brensel') { o.state.brenselG = 60; o.state.tent = false; }
    if (o.type === 'spektrofotometer' && a.felt === 'nm') w.rt(o.id).mem.neste = 0;
    if (o.parent) w.rt(o.parent.id).aktivTil = w.t + 3;
    w.rt(o.id).aktivTil = w.t + 3;
    return null;
  },
  'tenn': (w, a, _x, straks) => {
    const o = w.krev(a.id);
    if (o.type === 'uvlampe') { o.state.pa = true; return null; }
    if (o.state.tent !== undefined) {
      if (o.state.tent) return null;
      if (o.type === 'bunsenbrenner' && o.state.gass <= 0.02) throw new Avbrudd('Skru på gassen først.');
      if (o.state.brenselG !== undefined && o.state.brenselG <= 0) throw new Avbrudd(`Det er ikke noe brensel igjen i ${w.navnB(o)}.`);
      // Maten må holdes i flammen til den brenner av seg selv.
      if (o.type === 'mat') { let brenner = straks; const T = tenntid(o); return { varighet: straks ? 0 : T, steg: (_dt, x) => { x.data.lighter = true; return (brenner ||= x.t >= T); }, slutt: () => { if (!brenner) return; o.state.tent = true; o.state.glor = false; delete w.rt(o.id).mem.tentVed; w.lyd('tenn', o.id, 0.5); } }; }
      return { varighet: straks ? 0 : 0.5, slutt: () => { o.state.tent = true; o.state.glor = false; w.lyd('tenn', o.id, 0.5); } };
    }
    if (!o.mix) throw new Avbrudd(`${stor(w.navnB(o))} kan ikke tennes på.`);
    pafyll(w, a.id);
    return { varighet: 2, steg: (_dt, x) => { const r = w.rt(o.id); r.tentTil = w.t + 0.3; r.aktivTil = w.t + 2; x.data.lighter = true; return x.t >= 2 || w.visuell(o.id).flamme !== null; } };
  },
  'slukk': (w, a) => {
    const o = w.krev(a.id);
    if (o.type === 'uvlampe') { o.state.pa = false; return null; }
    if (o.state.tent === undefined) {
      if (!o.mix) throw new Avbrudd(`${stor(w.navnB(o))} brenner ikke.`);
      // Legg et lokk over: uten ny luft kveles flammen.
      const PAA = 0.8; return { varighet: PAA + 1.5, trengerTid: true, steg: (_dt, x) => { x.data.lokk = Math.min(1, x.t / PAA); o.state.tett = x.t >= PAA; w.rt(o.id).aktivTil = w.t + 2; return x.t >= PAA + 1.5 && (w.visuell(o.id).flamme === null || x.t > 15); }, slutt: () => { o.state.tett = false; } };
    }
    if (!o.state.tent && !o.state.glor) return null;
    if (o.type === 'treflis' && o.state.tent) o.state.glor = true; else o.state.glor = false; // en utblåst flis gløder videre
    o.state.tent = false;
    return null;
  },
  'test': kjorTest,
  'filtrer': (w, a, act) => {
    const fra = w.krevBeholder(a.fra), tr = w.krevBeholder(a.trakt);
    ledig(w, a.fra);
    if (!utstyr(tr.type).tags.includes('trakt')) throw new Avbrudd(`${stor(w.navnB(tr))} er ikke en trakt.`);
    if (fra.mix.volume < 0.05) throw new Avbrudd(`Det er ingen væske å filtrere i ${w.navnB(fra)}.`);
    const under = mottaker(w, tr);
    if (!under) throw new Avbrudd('Sett trakten i en kolbe, eller sett et glass under den.');
    if (under.id === fra.id) throw new Avbrudd('Du kan ikke filtrere ned i det samme glasset.');
    if (!tr.state.filterpapir) w.melding('advarsel', 'Det er ikke filterpapir i trakten, så det faste stoffet renner rett gjennom.', tr.id);
    const start = w.worldPose(fra.id), side = start.pos[0] <= w.worldPose(tr.id).pos[0] ? 1 : -1, maks = 0.72 * randvolum(tr), V0 = fra.mix.volume;
    const stav = ledetStav(w, fra, tr, side); act.data = { fase: 'opp', mLs: 0, mL: V0, overfort: 0, ...stralefarge(w, fra.id), ...(stav && { stav: stavspiss(stav, side) }) };
    let ned = -1;
    return { varighet: 1 + V0 / 0.9 + 10, holder: stav ? [fra.id, stav.id] : [fra.id], trengerTid: true, steg: (dt, x) => {
      const d = x.data;
      if (stav) { const h = w.rt(stav.id); if (ned < 0 || x.t < ned + 1.2) foerStav(w, stav, ned < 0 ? x.t / 0.8 : Math.min(1, 1.8 - (x.t - ned))); else if (h.holdt) { h.anim = { fra: h.holdt, t: 0, T: 0.6 }; h.holdt = undefined; } } // det siste får renne av staven
      if (ned < 0) {
        hold(w, fra.id, start, hellepose(w, fra, tr, side, x.t < 0.8 ? 0.6 + 0.5 * x.t : 1, stav), x.t / 0.8);
        if (x.t < 0.8) return false;
        d.fase = 'hell';
        const V = tr.mix.volume, q = V < maks * 0.8 ? 6 : V < maks ? 1.5 : 0;
        d.mLs = q;
        if (q > 0) {
          const v = Math.min(q * dt, fra.mix.volume), siste = fra.mix.volume - v < 0.02;
          let bit: Mixture;
          if (siste) { bit = tr.state.filterpapir ? tomGrot(w, fra) : tomUt(w, fra); bit.state.gas = {}; } else { bit = fra.mix.takeVolume(v); w.endret(fra.id); }
          hellI(w, tr, bit); d.overfort += v; w.rt(tr.id).mem.neste = 0;
          if (siste) { ned = x.t; d.fase = 'renner'; d.mLs = 0; const h = w.rt(fra.id); h.anim = { fra: h.holdt!, t: 0, T: 0.6 }; h.holdt = undefined; }
        }
        return false;
      }
      return x.t > ned + 1.5 && w.rt(tr.id).strom < 0.02;
    }, slutt: () => { if (ned >= 0) w.journal.linjer.push({ t: w.t, type: 'observasjon', tekst: `Filtratet er samlet i ${w.navnB(under)}.`, obj: under.id }); } };
  },
  'koble': koble,
  'koble-fra': kobleFra,
  'nullstill': (w, a) => {
    const o = w.krev(a.id), s = o.state;
    switch (o.type) {
      case 'vekt': case 'analysevekt': s.tara = s.brutto ?? 0; s.vis = 0; if (o.type === 'analysevekt' && s.dor) w.meldSjelden('tara', 60, 'info', 'Lukk døra i vindskjoldet før du nullstiller. Trekken gjør at vekta ikke står stille.', o.id); return null;
      case 'stoppeklokke': s.tid = 0; s.gar = false; return null;
      case 'spektrofotometer':
        if (!w.barn(o.id, 'kyvette').length) w.melding('info', 'Nullstilte uten kyvette. Bruk en kyvette med rent vann som blindprøve for å trekke fra glasset og løsemiddelet.', o.id);
        nullstillFotometer(w, o); s.vis = 0; w.rt(o.id).mem.neste = 0; return null;
      case 'phmeter': case 'phelektrode': {
        const e = o.type === 'phmeter' ? s.sonde && w.objekt(s.sonde) : o, p = e && proveFor(w, e), pH = p ? w.analyse(p.id).pH : null;
        const buf = [4, 7, 10].find((x) => pH !== null && Math.abs(x - pH) < 0.35);
        if (!e || buf === undefined) throw new Avbrudd('Sett elektroden i en bufferløsning med pH 4, 7 eller 10 før du kalibrerer.');
        e.state.avvik = 0;
        w.melding('info', `pH-meteret er kalibrert mot buffer med pH ${tall(buf, 2)}.`, o.id);
        return null;
      }
      case 'gassproyte': o.mix!.state.gas = {}; s.mL = 0; return null;
      case 'hoffmannapparat':
        if (s.H2mL + s.O2mL < 0.05) throw new Avbrudd('Det er ikke samlet noen gass i armene ennå.');
        s.H2mL = s.O2mL = 0; w.lyd('sus', o.id, 0.3);
        return null;
      case 'flammetrad': delete s.ioner; tomUt(w, o as Beholder); return null;
      case 'kromatografipapir': case 'tlcplate': s.front = 0; s.flekker = []; return null;
      default: if (nullstillKomponent(w, o)) return null; throw new Avbrudd(`${stor(w.navnB(o))} har ingenting å nullstille.`);
    }
  },
  'les-av': (w, a) => {
    const o = w.krev(a.id);
    if (o.type === 'spektrofotometer' && a.navn === 'spektrum') {
      const s = taSpektrum(w, o);
      if (!s) throw new Avbrudd('Sett en fylt kyvette i spektrofotometeret først.');
      const topp = spektrumTopp(w, o, s);
      w.journal.spektre.push({ t: w.t, obj: o.id, navn: w.barn(o.id, 'kyvette')[0].etikett ?? `Spektrum ${w.journal.spektre.length + 1}`, ...s });
      o.state.spektrum = s;
      w.journal.linjer.push({ t: w.t, type: 'måling', tekst: `Tok opp spektrum. Absorpsjonstopp ved ${topp.nm} nm (A = ${tall(topp.A, 2)}).`, obj: o.id });
      return null;
    }
    if (o.type === 'hoffmannapparat' && !a.arm) { for (const arm of ['H2', 'O2'] as const) HANDLINGER['les-av'](w, { ...a, arm }, null!, false); return null; }
    const v = avles(w, o, a.arm);
    if (!v || v.verdi === null) throw new Avbrudd(`Det er ingenting å lese av på ${w.navnB(o)}.`);
    const navn = (a.navn ?? w.navn(o)) + (a.arm && !a.navn?.includes(a.arm === 'H2' ? 'H₂' : 'O₂') ? `, ${a.arm === 'H2' ? 'H₂' : 'O₂'}` : '');
    w.journal.malinger.push({ t: w.t, obj: o.id, navn, verdi: v.verdi, enhet: v.enhet });
    w.journal.linjer.push({ t: w.t, type: 'måling', tekst: `${navn}: ${v.enhet === 'pH' ? `pH ${v.tekst}` : `${v.tekst} ${v.enhet}`.trim()}`, obj: o.id });
    w.send({ type: 'maling', obj: o.id, navn, verdi: v.verdi, enhet: v.enhet });
    return null;
  },
  'vent': (w, a, act) => {
    const t0 = w.t, s = a.s ?? (a.til?.t === 'tid' ? a.til.s : undefined), maks = a.maks ?? 3600;
    if (a.til) for (const id of condObjekter(a.til)) w.krev(id);
    act.data = { fart: a.fart ?? 1 };
    return { varighet: s ?? Math.min(60, maks), trengerTid: true, steg: () => {
      const g = w.t - t0;
      if (s !== undefined && g >= s - 1e-6) return true;
      if (a.til && a.til.t !== 'tid' && oppfylt(w, a.til, { t0 })) return true;
      if (g >= maks) throw new Avbrudd(`Ventet i ${Math.round(maks / 60) || 1} min uten at det skjedde det som var ventet.`);
      return false;
    } };
  },
  'kamera': (w, a, act) => { for (const id of Array.isArray(a.mot) && typeof a.mot[0] === 'number' ? [] : [a.mot].flat()) if (typeof id === 'string') w.krev(id); act.data = { ...a }; return null; },
  'si': (_w, a, act) => { act.data = { tekst: a.tekst }; return null; },
};

/** Fyll røret helt med væske, og sett det i karet med åpningen under flata. I sanntid ser man det skje steg for steg. */
function fyllOgSnu(w: World, o: Beholder, kar: Beholder, act: Activity, straks: boolean, e?: LabObject): Driver | null {
  if (w.barn(o.id, 'munn').length) throw new Avbrudd('Ta ut proppen først.');
  if (o.parent?.slot === 'oppsamling') w.loftOpp(o);
  const plass = w.ledigVolum(o), p = profilAv(kar)!, igjen = kar.mix.volume - plass;
  if (heightAt(p.inner, igjen) - p.inner[0][1] < KROK.apning * 100 + 0.2) throw new Avbrudd(kar.type === 'glasskar' ? 'Fyll glasskaret med minst 1 L vann først, så åpningen på glasset er under vann.' : `Det er for lite væske i ${w.navnB(kar)}. Åpningen på ${w.navnB(o)} må være under vannflaten når det er fylt og snudd. Fyll på ca. ${Math.ceil((volumeAt(p.inner, p.inner[0][1] + KROK.apning * 100 + 0.5) - igjen) / 10) * 10} mL til.`);
  const fullt = () => { o.mix.state.gas = {}; o.mix.state.mem._luft = 1; w.endret(o.id); w.endret(kar.id); }; // helt fullt: ingen luftboble i toppen
  const nede = () => { o.state.invertert = true; o.state.tett = false; if (e) o.state.over = e.id; w.fest(o, kar, 'oppsamling', false); };
  if (straks) { o.mix.merge(kar.mix.takeVolume(plass)); fullt(); nede(); return null; }
  return snuNed(w, o, kar, act, plass, e, fullt, nede);
}

/** Vannfylt rør over en elektrode. Elektroden settes i en bøyd holder, så den peker opp inn i røret og all gassen fanges. */
function overElektrode(w: World, o: Beholder, e: LabObject, act: Activity, straks: boolean): Driver | null {
  const kar = (e.parent && w.objekt(e.parent.id)?.mix ? w.objekt(e.parent.id) : nedsenket(w, e)?.v) as Beholder | undefined;
  if (!kar) throw new Avbrudd('Sett elektroden ned i et glass med løsning først.');
  const r = finnSpor(w, o, kar, 'oppsamling');
  if (!('slot' in r)) throw new Avbrudd(kar.type === 'begerglass' || kar.type === 'glasskar' ? r.grunn : 'Gass over en elektrode samles i et begerglass eller et glasskar. Der er det plass til røret.');
  if (w.barn(kar.id, 'oppsamling').some((x) => x.state.over === e.id)) throw new Avbrudd('Det står allerede et rør over denne elektroden.');
  const d = fyllOgSnu(w, o, kar, act, straks, e);
  if (e.parent?.id !== kar.id) w.fest(e, kar, 'i', !straks);
  e.state.krok = true; e.state.krokR = Math.max(...profilAv(o)!.outer.map((q) => q[0])) * 0.01;
  return d;
}

/** Når noe settes under en byrette eller trakt, heves klemma så tuten går klar av kanten. */
/** Byretta i dette stativet, når det ikke står noe under den. Et glass på fotplata skal da fange opp det som drypper. */
function byretteUtenGlass(w: World, stativ: LabObject): LabObject | undefined {
  return stativ.type === 'stativ' ? w.barn(stativ.id).flatMap((k) => w.barn(k.id)).find((b) => b.type === 'byrette' && !w.barn(b.id, 'under').length) : undefined;
}
function justerHoyde(w: World, o: LabObject, f: LabObject): void {
  const kl = utstyr(f.type).tags.includes('klemme') ? f : f.parent && w.objekt(f.parent.id);
  const henger = f === kl ? w.barn(f.id).find((b) => w.spor(b)?.kind === 'klemme') : f;
  if (!kl || typeof kl.state.hoyde !== 'number' || !henger || utstyr(o.type).tags.includes('varmekilde')) return;
  const topp = Math.max(...stabel(w, o).map((x) => w.verdenspunkt(x.id, [0, hoydeAv(x), 0])[1])), tut = w.worldPose(henger.id).pos[1];
  const trang = (profilAv(o)?.inner.at(-1)?.[0] ?? 3) > 0.9; // tuten kan stikke litt ned i en kolbehals
  const mal = topp + (trang ? -0.008 : 0.006);
  if (tut < mal || tut > topp + 0.06) kl.state.hoyde = klem(kl.state.hoyde + (mal - tut), 0.05, 0.54);
}
/** Flytt klemma eller ringen så glasset henger i den varmeste delen av flammen under. */
function justerFlamme(w: World, kl: LabObject): void {
  if (typeof kl.state.hoyde !== 'number') return;
  const b = w.barn(kl.id, 'under').find((x) => utstyr(x.type).tags.includes('varmekilde')), glass = w.barn(kl.id).find((x) => w.spor(x)?.kind === 'klemme' && x.mix);
  if (!b || !glass) return;
  if (b.type === 'varmeplate' && w.barn(b.id, 'topp').length) return;
  const f = w.verdenspunkt(b.id, anker(modellAv(b), b.type === 'varmeplate' ? 'topp' : 'flamme'))[1], mal = f + (b.type === 'bunsenbrenner' ? 0.055 : b.type === 'varmeplate' ? 0.002 : 0.022);
  kl.state.hoyde = klem(kl.state.hoyde + mal - w.worldPose(glass.id).pos[1], 0.05, 0.54);
}
const stabel = (w: World, o: LabObject): LabObject[] => [o, ...w.barn(o.id).filter((b) => w.spor(b)?.kind === 'på').flatMap((b) => stabel(w, b))];

export function startHandling(w: World, a: Action, act: Activity, straks: boolean): Driver | null {
  sjekkHandling(a);
  const feil = heltOgOppreist(w, a); if (feil) throw new Avbrudd(feil);
  return medLokketAv(w, a, () => (HANDLINGER[a.a] as H<Action['a']>)(w, a as never, act, straks));
}
