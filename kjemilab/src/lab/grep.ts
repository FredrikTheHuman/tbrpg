/**
 * Det man gjør med hendene mellom reaksjonene: skylle, tørke, pusse, bøye, lufte ut, merke med tusj og løfte.
 * Redskapet er det som ligger på benken, ellers hentes det fra siden: da står stillingen i `act.data.redskap`, og grafikken tegner det.
 */
import { molarMasse } from '../chem/formula.ts';
import type { Mixture } from '../chem/mixture.ts';
import { substance } from '../chem/registry.ts';
import type { Form, VesselVisual } from '../chem/types.ts';
import { gripepose, hold, type Driver } from './actions.ts';
import { anker, erPropp, hoydeAv, modellAv, profilAv, rRand, utstyr } from './catalog.ts';
import { LOS } from './catalog-strom.ts';
import { skrapes } from './filterpapir.ts';
import { slippTrykk } from './gasflow.ts';
import { add, klem, qMul, qX, qY, qZ, rot, sub, type Quat } from './geom.ts';
import { ledigPlass } from './placement.ts';
import { profileRadius } from './profiles.ts';
import { apning, erHaug, hellI, tomUt } from './transfer.ts';
import type { Action, Activity, EquipmentId, LabObject, ObjId, Pose, Vec3 } from './types.ts';
import { Avbrudd, pose, slerp, stor, type World } from './world.ts';

type Beholder = LabObject & { mix: Mixture };
type Hva<K extends Action['a']> = Extract<Action, { a: K }>;
const tags = (o: LabObject) => utstyr(o.type).tags;
const jevn = (x: number): number => { const y = klem(x, 0, 1); return y * y * (3 - 2 * y); };
const skriv = (w: World, tekst: string, obj: ObjId, type: 'handling' | 'observasjon' = 'handling') => w.journal.linjer.push({ t: w.t, type, tekst, obj });

// ---------------------------------------------------------------- bevegelser

/** Etappe: tid, og stillingen den slutter i. */
type Etappe = [T: number, mal: Pose];
/** En vei gjennom flere stillinger. Farten er null i hver av dem, som når en hånd stopper og begynner på noe nytt. */
export function vei(start: Pose, E: Etappe[]): (t: number) => Pose {
  return (t) => {
    let fra = start, t0 = 0;
    for (const [T, mal] of E) { if (t < t0 + T) { const s = jevn((t - t0) / T); return pose(fra.pos.map((v, i) => v + (mal.pos[i] - v) * s) as Vec3, slerp(fra.quat, mal.quat, s)); } fra = mal; t0 += T; }
    return fra;
  };
}
const tid = (E: Etappe[]) => E.reduce((a, e) => a + e[0], 0);

/** Et redskap: det første av slaget som ligger ledig på benken, ellers ett som bare finnes mens det brukes. */
export interface Redskap { id?: ObjId; type: EquipmentId; start?: Pose }
export function hent(w: World, type: EquipmentId, duger: (o: LabObject) => boolean = () => true): Redskap {
  const o = [...w.objects.values()].find((x) => x.type === type && !x.parent && !w.erOpptatt(x.id) && duger(x));
  return o ? { id: o.id, type, start: w.worldPose(o.id) } : { type };
}
/** Før redskapet mot `p`. s = 0 der det kom fra, 1 på plass. */
export function bruk(w: World, act: Activity, r: Redskap, p: Pose, s: number, state: Record<string, unknown> = {}): void {
  if (r.id) { hold(w, r.id, r.start!, p, s); Object.assign(w.krev(r.id).state, state); } else (act.data.redskap ??= {})[r.type] = { p, s: klem(s, 0, 1), state };
}
const holder = (...r: (Redskap | ObjId)[]): ObjId[] => r.flatMap((x) => (typeof x === 'string' ? [x] : x.id ? [x.id] : []));

/** Løftet opp i hånda, så det synes godt: rett opp av glasset det står i, eller opp fra benken med toppen litt på skrå. */
function iHanda(w: World, o: LabObject): Pose {
  const P = w.worldPose(o.id), f = o.parent && w.objekt(o.parent.id), L = hoydeAv(o), q = qZ(-0.3);
  if (f && w.spor(o)?.kind === 'klemme' && !f.mix) return P; // det sitter godt i klemma
  const bunn = f && profilAv(f) ? apning(w, f).pos[1] + 0.03 : 0.1, midt = add(P.pos, rot(P.quat, [0, L / 2, 0]));
  return pose([midt[0] - Math.sin(0.3) * L * 0.5, Math.max(bunn, P.pos[1] + 0.02), midt[2] + 0.02], q);
}
const ledig = (w: World, id: ObjId) => { if (w.erOpptatt(id)) throw new Avbrudd(`Vent til du er ferdig med ${w.navnB(id)}.`); };

// ---------------------------------------------------------------- spatel

/** Så mye fast stoff det er plass til på spatelen, mL uten hulrom. */
export const SKJE = 2;
/** Stoff som ligger på en spatel. Bånd og biter tas med pinsett eller helles. */
export const SMATT = new Set<Form>(['pulver', 'krystaller', 'bunnfall', 'granulat', 'spon']);
/** Når spatelen ned til stoffet? Den er 18 cm, og de øverste 4 går bort til grepet. */
export const naarSpatel = (o: LabObject): boolean => { const p = profilAv(o); return !p || (rRand(p) > 0.007 && hoydeAv(o) - p.inner[0][1] * 0.01 < 0.14); };
/** Skal litt av stoffet i `fra` tas med spatel? Et tørt pulver kan drysses rett over i et vidt glass, men en våt filterkake eller et trangt rør krever spatel. */
export function spatelNaa(fra: LabObject, til: LabObject): boolean {
  if (!fra.mix || !erHaug(fra as Beholder) || !naarSpatel(fra) || utstyr(fra.type).tags.includes('verktøy') || !fra.mix.state.solids.every((l) => l.paa || l.mol < 1e-12 || SMATT.has(l.form))) return false;
  const p = profilAv(til); return fra.mix.volume >= 1e-3 || skrapes(fra) || (!!p && rRand(p) < 0.01);
}
/** Ta litt fast stoff med spatel og ha det over i et annet glass. Det som sitter mellom kornene, følger med. `ta` henter stoffet, og `gi` legger det fra seg. */
export function medSpatel(w: World, fra: Beholder, til: Beholder, act: Activity, ta: () => Mixture, gi: (m: Mixture) => void): Driver {
  const s = hent(w, 'spatel', (x) => !!x.mix?.isEmpty), egen = s.id ? w.krevBeholder(s.id) : null, p = profilAv(fra), A = apning(w, fra).pos, B = apning(w, til).pos, INN = 0.8, UT = 0.5;
  const grep = (mal: Vec3, r: Vec3) => gripepose([0, 0, 0], [0, 0.1, 0], mal, r), bunn: Vec3 = p ? w.verdenspunkt(fra.id, [0, (p.inner[0][1] + 0.3) * 0.01, 0]) : add(A, [0, -0.03, 0]);
  const over = grep(add(A, [0, 0.04, 0]), [0.7, 0.65, 0.3]), ferd = vei(over, [[0.4, grep(bunn, p && rRand(p) < 0.012 ? [0, 1, 0] : [0.45, 0.85, 0.25])], [0.5, grep(add(A, [0, 0.05, 0]), [0.9, 0.42, 0.25])], [0.8, grep(add(B, [0, 0.03, 0]), [0.9, 0.42, 0.25])], [0.4, grep(add(B, [0, -0.003, 0]), [0.35, 0.9, 0.12])]]);
  const TA = INN + 0.4, SLIPP = INN + 2.1, FERDIG = SLIPP + 0.3; let last: Mixture | null = null, vist: VesselVisual | null = null;
  act.data = { fase: 'inn', fast: true, mLs: 0 };
  return { varighet: FERDIG + UT, holder: holder(fra.id, til.id, s), steg: (_dt, x) => {
    if (x.t >= TA && x.data.fase === 'inn') { x.data.fase = 'opp'; const m = ta(); if (egen) { egen.mix = m; w.endret(egen.id); } else { last = m; vist = m.visual(1); } w.endret(fra.id); }
    if (x.t >= SLIPP + 0.15 && x.data.fase === 'opp') { x.data.fase = 'ned'; const m = egen ? tomUt(w, egen) : last!; last = null; if (vist) vist = { ...vist, faste: [] }; gi(m); }
    bruk(w, x, s, ferd(x.t - INN), x.t < INN ? x.t / INN : 1 - (x.t - FERDIG) / UT); if (vist) x.data.redskap.spatel.visuell = vist;
    return x.t >= FERDIG + UT;
  }, slutt: () => { if (last) { fra.mix.merge(last); last = null; w.endret(fra.id); } } }; // avbrutt underveis: stoffet legges tilbake
}

// ---------------------------------------------------------------- klippe

/** Lange stykker som klippes av i ønsket lengde. */
export const LANGE = new Set<Form>(['band', 'strimmel', 'trad']);
/** Klipp et stykke av et bånd eller en tråd, og løft det over i et annet glass med pinsett. `ta` klipper stykket av, og `gi` slipper det. */
export function klippBit(w: World, fra: Beholder, til: Beholder, act: Activity, ta: () => Mixture, gi: (m: Mixture) => void): Driver {
  const s = hent(w, 'pinsett', (x) => !!x.mix?.isEmpty), egen = s.id ? w.krevBeholder(s.id) : null, p = profilAv(fra), A = w.verdenspunkt(fra.id, [0, p ? (p.inner[0][1] + 0.5) * 0.01 : 0.01, 0]), B = apning(w, til).pos, INN = 0.8, UT = 0.5, side = B[0] >= A[0] ? 1 : -1;
  const spiss = s.id ? anker(modellAv(egen!), 'spiss') : [0, 0, 0] as Vec3, grep = (mal: Vec3, r: Vec3) => gripepose(spiss, [spiss[0], spiss[1] + 0.1, spiss[2]], mal, r), tatt = grep(A, [0.55 * side, 0.8, 0.2]);
  const ferd = vei(grep(add(A, [0, 0.05, 0]), [0.6 * side, 0.75, 0.25]), [[0.35, tatt], [0.95, tatt], [0.4, grep(add(A, [0, 0.07, 0]), [0.5 * side, 0.85, 0.2])], [0.9, grep(add(B, [0, 0.05, 0]), [0.35 * side, 0.9, 0.15])], [0.35, grep(add(B, [0, 0.012, 0]), [0.3 * side, 0.93, 0.12])]]);
  const LUKK = INN + 0.95, SLIPP = INN + 2.95, FERDIG = SLIPP + 0.3, saks = gripepose([0, 0, 0], [0, 0.1, 0], add(A, [-0.012 * side, 0.004, 0.002]), [-0.75 * side, 0.55, 0.45]); let last: Mixture | null = null, vist: VesselVisual | null = null;
  act.data = { fase: 'inn', fast: true, mLs: 0 };
  return { varighet: FERDIG + UT, holder: holder(fra.id, til.id, s), steg: (_dt, x) => {
    if (x.t >= LUKK && x.data.fase === 'inn') { x.data.fase = 'opp'; w.lyd('klikk', fra.id, 0.5); const m = ta(); if (egen) { egen.mix = m; w.endret(egen.id); } else { last = m; vist = m.visual(1); } w.endret(fra.id); }
    if (x.t >= SLIPP && x.data.fase === 'opp') { x.data.fase = 'ned'; const m = egen ? tomUt(w, egen) : last!; last = null; if (vist) vist = { ...vist, faste: [] }; gi(m); w.lyd('klirr', til.id, 0.3); }
    bruk(w, x, s, ferd(x.t - INN), x.t < INN ? x.t / INN : 1 - (x.t - FERDIG) / UT); if (vist) x.data.redskap.pinsett.visuell = vist;
    const u = Math.min((x.t - 0.25) / 0.7, 1 - (x.t - LUKK - 0.25) / 0.6); if (u > 0) (x.data.redskap ??= {}).saks = { p: saks, s: klem(u, 0, 1), state: { apen: klem((LUKK - x.t) / 0.22, 0, 1) } }; else if (x.data.redskap) delete x.data.redskap.saks;
    return x.t >= FERDIG + UT;
  }, slutt: () => { if (last) { fra.mix.merge(last); last = null; w.endret(fra.id); } } }; // avbrutt underveis: stykket legges tilbake
}

// ---------------------------------------------------------------- skylle

/** Papir som skal være fuktig når det holdes i en gass. */
const PAPIR = new Set(['lakmuspapir', 'phpapir']);
/** Det som skylles i hånda. Glass tømmes og skylles med «tøm». */
export const kanSkylles = (o: LabObject): boolean => !profilAv(o) && (PAPIR.has(o.type) || tags(o).some((t) => ['elektrode', 'sonde', 'propp', 'plante'].includes(t)) || ['glasstav', 'spatel', 'pinsett', 'digeltang', 'saltbro', 'pipette', 'drapeteller', 'magnet', 'rorermagnet', 'flammetrad'].includes(o.type));
/** Et vidt glass å skylle over: helst det som er merket avfall, så skyllevann, og det nærmeste først. */
function skylleglass(w: World, o: LabObject): Beholder | undefined {
  const p = w.worldPose(o.id).pos, poeng = (b: LabObject) => (/avfall/i.test(b.etikett ?? '') ? 0 : 1) + Math.hypot(w.worldPose(b.id).pos[0] - p[0], w.worldPose(b.id).pos[2] - p[2]) * 0.5;
  return w.beholdere().filter((b) => /avfall|skyll/i.test(b.etikett ?? '') && b.id !== o.parent?.id && duger(w, b) === null).sort((a, b) => poeng(a) - poeng(b))[0];
}
function duger(w: World, b: LabObject): string | null {
  const p = profilAv(b);
  if (!p || !b.mix || rRand(p) < 0.018) return `${stor(w.navnB(b))} er for trangt til å skylle over. Bruk et begerglass.`;
  if (w.barn(b.id, 'munn').length || (w.spor(b)?.kind === 'under' && w.objekt(b.parent!.id)?.type !== 'stativ')) return `Det er noe i veien over ${w.navnB(b)}. Bruk et glass som står fritt.`;
  if (w.ledigVolum(b) < 15) return `${stor(w.navnB(b))} er nesten fullt. Tøm det først.`;
  return null;
}

export function skyll(w: World, a: Hva<'skyll'>, act: Activity, straks: boolean): Driver | null {
  const o = w.krev(a.id), papir = PAPIR.has(o.type); ledig(w, o.id);
  if (!kanSkylles(o)) throw new Avbrudd(o.mix && profilAv(o) ? `${stor(w.navnB(o))} skylles når du tømmer det. Velg «Tøm og skyll».` : `${stor(w.navnB(o))} skal ikke skylles.`);
  if (o.type === 'saltbro' && o.state.fra) throw new Avbrudd('Ta saltbroen opp av glassene først.');
  if (papir && o.state.bleket) throw new Avbrudd('Papiret er brukt opp. Ta et nytt.');
  let kar = a.over ? w.krevBeholder(a.over) : skylleglass(w, o);
  if (a.over) { ledig(w, a.over); const n = duger(w, kar!); if (n) throw new Avbrudd(n); }
  const flaske = hent(w, 'sproyteflaske', (f) => (f.mix?.volume ?? 0) > 25), s = a.s ?? (papir ? 0.6 : 2.6), rate = papir ? 0.8 : 4;
  const vann = (mL: number): Mixture => { if (flaske.id) { const b = w.krevBeholder(flaske.id), ut = b.mix.takeVolume(Math.min(mL, b.mix.volume)); w.endret(b.id); return ut; } const m = w.nyMix({ T: w.Tamb }); m.add({ sub: 'H2O', mL }); return m; };
  const ferdig = () => {
    if (papir) o.state.fuktet = true; else { o.state.vaat = 1; if (o.state.belegg) smitt(o, 0.12 * beleggLost(o)); } // bare det som sitter løst, følger med vannet
    act.resultat = papir ? `Fuktet ${w.navnB(o)} med vann.` : `Skylte ${w.navnB(o)} med destillert vann${kar ? ` over ${w.navnB(kar)}` : ''}.`; skriv(w, act.resultat, o.id);
  };
  if (straks) { if (kar && !papir) { const m = vann(s * rate); hellI(w, kar, m); } ferdig(); return null; }
  if (!kar && !papir) { // uten avfallsglass tar man fram et
    const p = w.worldPose(o.id).pos, proto: LabObject = { id: '__skyll', type: 'begerglass', storrelse: '250', pos: [0, 0, 0], rotY: 0, state: {} }, [x, z] = ledigPlass(w, proto, [p[0] + 0.12, Math.min(0.12, p[2])]);
    let n = 1; while (w.objekt(`avfall${n}`)) n++;
    kar = w.lag('begerglass', `avfall${n}`, '250', [x, z], 'Avfall') as Beholder;
  }
  const L = hoydeAv(o), start = w.worldPose(o.id), topp: Vec3 = kar ? apning(w, kar).pos : [start.pos[0], 0.12, start.pos[2] + 0.02], q: Quat = papir ? qMul(qY(0), qZ(-1.1)) : qZ(-0.16);
  const over = pose([topp[0] - 0.012, topp[1] + (papir ? 0.05 : 0.02), topp[2]], q), opp = pose([start.pos[0], Math.max(over.pos[1], start.pos[1] + (o.parent ? Math.min(0.16, L + 0.02) : 0.05)), start.pos[2]], start.quat);
  const INN: Etappe[] = [[0.5, opp], [0.6, over]], T = tid(INN), ferd = vei(start, INN), spiss = anker('sproyteflaske', 'spiss'), qF = qZ(0.32);
  act.data = { fase: 'inn', over: kar?.id ?? null, mLs: 0, flaske: flaske.id ?? null };
  return { varighet: T + s + 0.6, holder: [...holder(o.id, flaske), ...(kar ? [kar.id] : [])], steg: (dt, x) => {
    const d = x.data, r = w.rt(o.id); r.holdt = ferd(x.t);
    // Strålen går fra toppen og nedover, så det skitne vannet renner av nederst.
    const u = klem((x.t - T) / s, 0, 1), h = papir ? L * 0.4 : L * klem(0.72 - 0.62 * jevn(u * 1.15), 0.08, 0.72), P = r.holdt!, treff = add(P.pos, rot(P.quat, [0, h, 0])), sprut = add(treff, [0.03, 0.016, 0]);
    d.treff = treff; d.nede = add(P.pos, [0, 0.001, 0]);
    const F = pose(sub(sprut, rot(qF, spiss)), qF); bruk(w, x, flaske, x.t < T + s ? F : pose(add(F.pos, [0.02, 0.01, 0]), qF), (x.t - 0.25) / (T - 0.25)); d.sprut = flaske.id ? w.verdenspunkt(flaske.id, spiss) : add(F.pos, rot(qF, spiss));
    const spyler = x.t >= T && x.t < T + s; d.fase = x.t < T ? 'inn' : spyler ? 'skyll' : 'drypp'; d.mLs = spyler ? rate : 0;
    if (spyler) { const m = vann(rate * dt); if (kar) hellI(w, kar, m); if (!papir) o.state.vaat = Math.max(o.state.vaat ?? 0, u); }
    return x.t >= T + s + 0.6;
  }, slutt: () => { if (act.data.fase === 'drypp') ferdig(); } };
}

// ---------------------------------------------------------------- tørke, gni og pusse

/** 0 = belegget sitter godt, 1 = det er løst og smitter av. Det som felles rett ut på et mindre edelt metall, er en løs svamp. */
export function beleggLost(o: LabObject): number {
  const b = (o.state.belegg ?? {}) as Record<string, number>; if (!Object.keys(b).some((k) => !k.startsWith('Al2O3') && b[k] > 1e-6)) return 0;
  return o.state.beleggJ === undefined ? 0.8 : klem(((o.state.beleggJ as number) / LOS - 0.5) * 2, 0, 1);
}
/** En del av belegget følger med papiret. Gir stoffet det var mest av. */
function smitt(o: LabObject, andel: number): string | null {
  const b = (o.state.belegg ?? {}) as Record<string, number>; let mest: string | null = null;
  for (const k of Object.keys(b)) {
    if (k.startsWith('Al2O3') || (o.storrelse === 'galvanisert' && k === 'Zn')) continue; // de sitter fast i metallet
    const d = b[k] * andel; if (d < 1e-9) continue; if (!mest || b[k] > b[mest]) mest = k;
    b[k] -= d; if (b[k] < 1e-8) delete b[k]; o.state.masse = Math.max(0, (o.state.masse ?? 0) - d * M(k));
  }
  return mest;
}
const M = (sub: string): number => molarMasse(substance.get(sub)?.formula ?? sub);
const navnet = (sub: string) => (substance.get(sub)?.navn ?? sub).toLowerCase();
/** Metallet en ting er laget av, eller har i seg, på norsk: «kobber». */
export const metallnavn = (o: LabObject): string[] => (o.type === 'elektrode' ? [String(o.state.sub ?? '')] : (o.mix?.state.solids ?? []).map((l) => l.sub)).filter(Boolean).map(navnet);
export const kanTorkes = (o: LabObject) => (kanSkylles(o) && !PAPIR.has(o.type)) || o.type === 'kyvette' || o.type === 'kromatografipapir';
export const kanGnis = (o: LabObject) => o.type === 'elektrode' || o.type === 'metallstrimmel';

/** Papiret ligger mot flaten og føres fram og tilbake langs den. `tett` er avstanden fra midten til flaten. */
function papirgrep(P: Pose, y: number, tett: number, side = 1): Pose { return pose(add(P.pos, rot(P.quat, [0, y, side * tett])), qMul(P.quat, qX((side * Math.PI) / 2))); }

export function tork(w: World, a: Hva<'tørk'>, act: Activity, straks: boolean): Driver | null {
  const o = w.krev(a.id); ledig(w, o.id);
  if (!kanTorkes(o)) throw new Avbrudd(`${stor(w.navnB(o))} tørkes ikke med papir.`);
  if (o.type === 'saltbro' && o.state.fra) throw new Avbrudd('Ta saltbroen opp av glassene først.');
  if (a.gni && !kanGnis(o)) throw new Avbrudd('Det er metall du gnir på med papiret, for å se om belegget sitter fast.');
  const papir = hent(w, 'torkepapir'), lost = a.gni ? beleggLost(o) : 0; let flekk: string | null = null;
  const ferdig = () => {
    delete o.state.vaat; if (o.type === 'kyvette') delete o.state.dugg;
    const b = Object.keys((o.state.belegg ?? {}) as object).filter((k) => ((o.state.belegg as Record<string, number>)[k] ?? 0) > 1e-7);
    act.resultat = !a.gni ? `Tørket ${w.navnB(o)} med papir.` : flekk && lost > 0.4 ? `Det kommer ${navnet(flekk)} av på papiret. Belegget sitter løst og smitter av.` : b.length ? (o.state.farget ? 'Fargen lar seg ikke gni av. Den sitter inne i laget.' : `Papiret er rent. Belegget sitter godt fast.`) : 'Papiret er rent.';
    if (a.gni) act.data.flekk = lost > 0.4 ? flekk : null; skriv(w, act.resultat, o.id, a.gni ? 'observasjon' : 'handling');
  };
  if (straks) { if (a.gni && lost > 0) flekk = smitt(o, 0.7 * lost); ferdig(); return null; }
  const start = w.worldPose(o.id), H = iHanda(w, o), rorlig = H !== start && H.pos !== start.pos, INN = 0.9, GNI = a.gni ? 3.2 : 2.2, L = hoydeAv(o), topp = Math.min(L * 0.62, 0.075), bunn = 0.014, n = a.gni ? 4 : 1.5, VIS = a.gni ? 1.9 : 0;
  act.data = { fase: 'inn' };
  return { varighet: INN + GNI + VIS + 0.4, holder: holder(o.id, papir), steg: (dt, x) => {
    if (rorlig) hold(w, o.id, start, H, x.t / INN);
    const P = w.worldPose(o.id), u = klem((x.t - INN) / GNI, 0, 1), y = topp + (bunn - topp) * (0.5 - 0.5 * Math.cos(u * n * 2 * Math.PI)); x.data.fase = u > 0 && u < 1 ? 'gni' : 'inn';
    if (u > 0 && u < 1) { if (o.state.vaat) o.state.vaat = Math.max(0, o.state.vaat - (dt / GNI) * 1.15); if (lost > 0) { flekk = smitt(o, (0.9 * lost * dt) / GNI) ?? flekk; } }
    let q = papirgrep(P, y, 0.0042); const v = VIS ? jevn((x.t - INN - GNI) / 0.8) : 0;
    if (v > 0) { x.data.fase = 'vis'; q = pose(add(q.pos, [0.062 * v, 0.012 * v, 0.022 * Math.sin(v * Math.PI) + 0.012 * v]), qMul(qMul(qY(v * Math.PI), qX(-0.25 * v)), q.quat)); } // papiret snus, så man ser hva som kom av
    bruk(w, x, papir, q, (x.t - 0.2) / (INN - 0.2), { flekk: flekk && lost > 0.4 ? flekk : null, mengde: u * lost });
    return x.t >= INN + GNI + VIS + 0.4;
  }, slutt: () => { if (act.t >= INN + GNI) ferdig(); } };
}

const METALLFORM = new Set(['band', 'strimmel', 'trad', 'biter', 'plate', 'stang', 'spiker', 'folie', 'klump']);
/** Metallstykker i et glass eller ei tang som kan pusses. Natrium og kalium skjæres, de pusses ikke. */
const metallI = (o: LabObject): string | undefined => o.mix?.state.solids.find((l) => METALLFORM.has(l.form) && l.mol > 1e-6 && substance.get(l.sub)?.metallisk && !['Na', 'K', 'Li', 'Hg'].includes(l.sub))?.sub;
export const kanPusses = (o: LabObject): boolean => kanGnis(o) || (!!metallI(o) && (o.mix?.volume ?? 0) < 0.5);

export function puss(w: World, a: Hva<'puss'>, act: Activity, straks: boolean): Driver | null {
  const o = w.krev(a.id), sub_ = metallI(o); ledig(w, o.id);
  if (!kanPusses(o)) throw new Avbrudd(o.mix && !o.mix.isEmpty ? (sub_ ? `Hell av væska i ${w.navnB(o)} først.` : `Det er ikke noe metall å pusse i ${w.navnB(o)}.`) : `${stor(w.navnB(o))} skal ikke pusses. Det er metall som blir blankt.`);
  if (o.type === 'elektrode' && o.state.sub === 'C') throw new Avbrudd('Karbon blir ikke blankt, det bare smitter av. Skyll staven i stedet.');
  if (a.med) { const v = w.krev(a.med); if (!['digeltang', 'tang', 'spatel', 'pinsett'].includes(v.type)) throw new Avbrudd('Skrap med kanten av ei digeltang, eller bruk sandpapir.'); ledig(w, a.med); if (v.mix && !v.mix.isEmpty) throw new Avbrudd(`Legg fra deg det du holder i ${w.navnB(v)} først.`); }
  const verk: Redskap = a.med ? { id: a.med, type: w.krev(a.med).type, start: w.worldPose(a.med) } : hent(w, 'sandpapir'), navn = navnet(sub_ ?? String(o.state.sub ?? 'metall'));
  const blank = (v: number) => { if (sub_) { o.mix!.state.mem[`blank:${sub_}`] = v; w.endret(o.id); } else { o.state.blank = v; if (o.state.etset) o.state.etset = o.state.etset * (1 - v); } };
  const ferdig = () => {
    blank(1); if (!sub_) { smitt(o, 1); const b = o.state.belegg as Record<string, number> | undefined; if (b?.Al2O3) { o.state.masse = Math.max(0, (o.state.masse ?? 0) - b.Al2O3 * 102); delete b.Al2O3; delete o.state.eloks; delete o.state.farget; } o.state.film = {}; delete o.state.beleggJ; }
    act.resultat = a.med ? `Der du skraper, blir ${navn === 'metall' ? 'metallet' : bestemt(navn)} blankt.` : `Pusset ${sub_ ? bestemt(navn) : w.navnB(o)} med sandpapir. Flaten er blank.`; skriv(w, act.resultat, o.id, 'observasjon');
  };
  if (straks) { ferdig(); return null; }
  const start = w.worldPose(o.id), stykke = !!sub_ && !!profilAv(o), H = stykke ? start : iHanda(w, o), rorlig = H.pos !== start.pos, INN = 0.9, GNI = 3, L = hoydeAv(o), topp = Math.min(L * 0.66, 0.08), bunn = 0.012, spiss: Vec3 = a.med ? anker(modellAv(w.krev(a.med)), 'spiss') : [0, 0, 0];
  act.data = { fase: 'inn', skrap: !!a.med };
  return { varighet: INN + GNI + 0.4, holder: holder(o.id, verk), steg: (dt, x) => {
    if (rorlig) hold(w, o.id, start, H, x.t / INN);
    const P = w.worldPose(o.id), u = klem((x.t - INN) / GNI, 0, 1), s = (x.t - 0.2) / (INN - 0.2), f = Math.sin((x.t - INN) * 2 * Math.PI * 1.6) * (u > 0 && u < 1 ? 1 : 0); x.data.fase = u > 0 && u < 1 ? 'gni' : 'inn';
    if (u > 0 && u < 1) { if (u * 1.02 > (sub_ ? o.mix!.state.mem[`blank:${sub_}`] ?? 0 : o.state.blank ?? 0)) blank(u); if (!sub_ && o.state.belegg) smitt(o, klem((2 * dt) / GNI, 0, 1)); if (Math.floor(x.t * 3.2) !== Math.floor((x.t - dt) * 3.2)) w.lyd('skrap', o.id, a.med ? 0.35 : 0.22); }
    const bunnI = stykke ? w.verdenspunkt(o.id, [0, profilAv(o)!.inner[0][1] * 0.01 + 0.0022, 0]) : null;
    if (a.med) { const m = bunnI ?? add(P.pos, rot(P.quat, [0, sub_ ? -0.02 : 0.03, 0.001])); bruk(w, x, verk, gripepose(spiss, [spiss[0], spiss[1] + 0.1, spiss[2]], add(m, [f * 0.009, 0.0005, 0]), [0.75, 0.55, 0.45]), s); }
    else if (bunnI) bruk(w, x, verk, pose(add(bunnI, [f * 0.012, 0.0015, 0.002]), qMul(qY(0.3), qX(0.05))), s);
    else { const y = sub_ ? -0.022 : topp + (bunn - topp) * jevn(u); bruk(w, x, verk, papirgrep(P, y + f * 0.008, 0.0034), s); }
    return x.t >= INN + GNI + 0.4;
  }, slutt: () => { if (act.t >= INN + GNI) ferdig(); } };
}
const bestemt = (navn: string) => (/(ium|um)$/.test(navn) ? `${navn}et` : /(kobber)$/.test(navn) ? 'kobberet' : navn === 'sink' ? 'sinken' : navn === 'jern' ? 'jernet' : navn === 'bly' ? 'blyet' : navn === 'sølv' ? 'sølvet' : navn === 'nikkel' ? 'nikkelen' : `${navn}`);

const BOYELIG = new Set(['band', 'strimmel', 'trad']);
export const kanBoyes = (o: LabObject): boolean => ['digeltang', 'pinsett'].includes(o.type) && !!o.mix?.state.solids.some((l) => BOYELIG.has(l.form) && l.mol > 1e-7);
export function boy(w: World, a: Hva<'bøy'>, act: Activity, straks: boolean): Driver | null {
  const o = w.krev(a.id); ledig(w, o.id);
  if (!kanBoyes(o)) throw new Avbrudd(o.mix?.state.solids.length && !profilAv(o) ? 'Stykket er for stivt og kort til å bøyes. Det går med bånd, tråd og tynne strimler.' : 'Ta båndet i digeltanga eller pinsetten først, så kan du bøye det.');
  const navn = navnet(o.mix!.state.solids.find((l) => BOYELIG.has(l.form))!.sub), ferdig = () => { o.state.boyd = 1; act.resultat = `${stor(navn)} lar seg bøye uten å brekke.`; skriv(w, act.resultat, o.id, 'observasjon'); };
  if (straks) { ferdig(); return null; }
  const start = w.worldPose(o.id), spiss = anker(modellAv(o), 'spiss'), P = w.verdenspunkt(o.id, spiss), H = gripepose(spiss, [spiss[0], spiss[1] + 0.1, spiss[2]], [P[0], Math.max(0.15, P[1]), P[2] + 0.02], [0.35, 0.9, 0.2]), INN = 0.9, B = 2.6;
  { const s0 = add(H.pos, rot(H.quat, spiss)); H.quat = qMul(H.quat, qY(0.9)); H.pos = sub(s0, rot(H.quat, spiss)); } // vrir tanga, så flatsida av båndet vender mot den som ser på
  return { varighet: INN + B, holder: [o.id], steg: (_dt, x) => {
    hold(w, o.id, start, H, x.t / INN); const u = klem((x.t - INN) / B, 0, 1);
    o.state.boyd = u < 0.55 ? 1.5 * jevn(u / 0.4) : 1.5 - 0.5 * jevn((u - 0.55) / 0.3); // fjærer litt tilbake når man slipper
    return x.t >= INN + B;
  }, slutt: ferdig };
}

// ---------------------------------------------------------------- skilletrakten i hånda

/** Trakten løftes ut av ringen og snus, så stilken peker skrått opp og bort. `mer` er vridningen. */
export function traktferd(start: Pose, i: boolean): { ut: Etappe[]; hjem: Etappe[]; snudd: Pose; midt: Vec3 } {
  const midt: Vec3 = [0, 0.19, 0], M0 = add(start.pos, rot(start.quat, midt)), opp = pose(add(start.pos, [0, i ? 0.15 : 0.12, 0]), start.quat), foran: Vec3 = [M0[0] + 0.01, Math.max(0.24, Math.min(0.36, M0[1] + 0.02)), M0[2] + (i ? 0.15 : 0.03)];
  const stilling = (v: number): Pose => { const q = qMul(qMul(qY(-0.25), qZ(-v)), start.quat); return pose(sub(foran, rot(q, midt)), q); }, snudd = stilling(2.35);
  return { ut: [[0.7, opp], [0.7, stilling(0.35)], [0.7, snudd]], hjem: [[0.7, stilling(0.35)], [0.7, opp], [0.6, start]], snudd, midt };
}
const iRing = (w: World, o: LabObject) => !!o.parent && !!w.spor(o) && w.spor(o)!.kind !== 'under';

export function luft(w: World, a: Hva<'luft'>, act: Activity, straks: boolean): Driver | null {
  const o = w.krevBeholder(a.id); ledig(w, o.id);
  if (o.type !== 'skilletrakt') throw new Avbrudd(`${stor(w.navnB(o))} luftes ut ved å ta av proppen. Det er skilletrakten som luftes gjennom krana.`);
  if (!w.barn(o.id, 'munn').some((b) => erPropp(b))) throw new Avbrudd('Sett propp i skilletrakten før du snur den. Ellers renner alt ut.');
  if ((o.state.kran ?? 0) > 0) throw new Avbrudd('Steng krana før du snur skilletrakten.');
  const slipp = () => { const P = slippTrykk(w, o); w.lyd('sus', o.id, klem(0.2 + (P - w.P) * 3, 0.2, 0.9)); act.resultat = P > 1.03 * w.P ? 'Det freser i stilken idet du åpner krana. Trykket slipper ut.' : 'Krana ble åpnet med stilken opp. Det var lite trykk i trakten.'; skriv(w, act.resultat, o.id, 'observasjon'); };
  if (straks) { slipp(); return null; }
  const start = w.worldPose(o.id), F = traktferd(start, iRing(w, o)), UT = tid(F.ut), APEN = 1.4, inn = vei(start, F.ut), hjem = vei(F.snudd, F.hjem); let sluppet = false;
  act.data = { fase: 'snu' };
  return { varighet: UT + APEN + tid(F.hjem), holder: [o.id], steg: (_dt, x) => {
    const t = x.t - UT; w.rt(o.id).holdt = t < 0 ? inn(x.t) : hjem(t - APEN); w.rt(o.id).aktivTil = w.t + 2;
    o.state.lufting = t > 0 && t < APEN ? jevn(Math.min(t, APEN - t) / 0.3) : 0; x.data.fase = t < 0 ? 'snu' : t < APEN ? 'luft' : 'hjem';
    if (t > 0.25 && !sluppet) { sluppet = true; slipp(); }
    return x.t >= UT + APEN + tid(F.hjem);
  }, slutt: () => { delete o.state.lufting; } };
}
/** Risting med propp: trakten holdes nesten vannrett med begge hender og vippes, så lagene blandes. */
export function ristTrakt(w: World, o: LabObject, s: number): Driver {
  const start = w.worldPose(o.id), F = traktferd(start, iRing(w, o)), UT = tid(F.ut), inn = vei(start, F.ut), hjem = vei(F.snudd, F.hjem);
  return { varighet: UT + s + tid(F.hjem), holder: [o.id], steg: (_dt, x) => {
    const t = x.t - UT, r = w.rt(o.id); r.aktivTil = w.t + 2;
    if (t < 0) r.holdt = inn(x.t); else if (t >= s) r.holdt = hjem(t - s);
    else {
      const amp = klem(t * 2, 0, 1) * klem((s - t) * 2, 0, 1), f = t * 2 * Math.PI * 1.7, q = qMul(qZ(Math.sin(f) * 0.42 * amp), F.snudd.quat), m = add(F.snudd.pos, rot(F.snudd.quat, F.midt));
      r.holdt = pose(add(sub(m, rot(q, F.midt)), [Math.sin(f + 0.6) * 0.018 * amp, Math.cos(f) * 0.008 * amp, 0]), q); r.ror = 1; r.rorTil = w.t + 0.3; r.mem.luftes = w.t + 0.35; r.mem.lufting = 4;
    }
    return x.t >= UT + s + tid(F.hjem);
  } };
}

// ---------------------------------------------------------------- tusj

export interface Strek { cm: number; /** Kort delstrek. */ kort?: boolean }
export const kanMerkes = (o: LabObject): boolean => !!profilAv(o) && !!o.mix && (profilAv(o)!.material ?? 'glass') === 'glass' && !['kyvette', 'gassproyte', 'urglass', 'dryppbronn', 'byrette'].includes(o.type);
const nb = (x: number, d = 1): string => x.toFixed(d).replace('.', ',');

export function merk(w: World, a: Hva<'merk'>, act: Activity, straks: boolean): Driver | null {
  const o = w.krevBeholder(a.id); ledig(w, o.id);
  if (!kanMerkes(o)) throw new Avbrudd(`Tusjen fester ikke på ${w.navnB(o)}. Merk et reagensrør, en kolbe eller et begerglass.`);
  if (o.state.invertert) throw new Avbrudd(`${stor(w.navnB(o))} står opp ned. Merk det før du snur det.`);
  const p = profilAv(o)!, S = (o.state.streker ??= []) as Strek[], y0 = p.inner[0][1], bunn = Math.max(y0, 0), hele = S.filter((q) => !q.kort).map((q) => q.cm).sort((x, y) => x - y); let ny: Strek[];
  if (a.del !== undefined) {
    if (hele.length < 2) throw new Avbrudd('Sett minst to streker på glasset først. Så kan du dele avstanden mellom dem.');
    const n = Math.round(klem(a.del, 2, 20)); ny = hele.slice(1).flatMap((y, i) => Array.from({ length: n - 1 }, (_, k): Strek => ({ cm: hele[i] + ((y - hele[i]) * (k + 1)) / n, kort: true })));
  } else if (a.cm !== undefined) ny = [a.cm].flat().map((cm) => ({ cm: bunn + cm }));
  else { if (o.mix.volume < 0.05) throw new Avbrudd(`Hell noe i ${w.navnB(o)} først, så du vet hvor streken skal være.`); ny = [{ cm: w.niva(o) * 100 }]; }
  ny = ny.filter((q) => !S.some((z) => Math.abs(z.cm - q.cm) < 0.03)); for (const q of ny) if (q.cm > p.height - 0.2) throw new Avbrudd(`${stor(w.navnB(o))} er bare ${nb(p.height)} cm høyt.`);
  if (!ny.length) throw new Avbrudd('Det er en strek der allerede.');
  const ferdig = () => { for (const q of ny) if (!S.includes(q)) S.push(q); act.resultat = a.del !== undefined ? `Delte avstanden mellom strekene i ${Math.round(a.del)} like deler.` : a.cm === undefined ? `Satte en tusjstrek ved væskeflata på ${w.navnB(o)}.` : `Satte ${ny.length > 1 ? `${ny.length} streker` : 'en strek'} på ${w.navnB(o)}.`; skriv(w, act.resultat, o.id); };
  if (straks) { ferdig(); return null; }
  const tusj = hent(w, 'tusj'), INN = 0.8, HVER = a.del !== undefined ? 0.42 : 0.9;
  act.data = { fase: 'inn' };
  return { varighet: INN + HVER * ny.length + 0.2, holder: holder(o.id, tusj), steg: (_dt, x) => {
    const u = klem((x.t - INN) / HVER, 0, ny.length - 1e-6), k = Math.floor(u), q = ny[k], f = u - k, R = profileRadius(p.outer.slice(1), q.cm) * 0.01, B = strekbue(R, q.kort), v = -B + 2 * B * klem((f - 0.2) / 0.55, 0, 1), P = w.worldPose(o.id);
    const n = rot(P.quat, [Math.sin(v), 0, Math.cos(v)]), pt = add(P.pos, rot(P.quat, [Math.sin(v) * R, q.cm * 0.01, Math.cos(v) * R])), av = 0.0006 + 0.008 * (jevn((0.2 - f) / 0.2) + jevn((f - 0.75) / 0.25));
    bruk(w, x, tusj, gripepose([0, 0, 0], [0, 0.1, 0], add(pt, [n[0] * av, n[1] * av, n[2] * av]), [n[0] * 0.8 + 0.45, 0.5, n[2] * 0.8]), x.t / INN, { apen: x.t > 0.4 });
    for (let i = 0; i < ny.length; i++) if ((i < k || (i === k && f > 0.72)) && !S.includes(ny[i])) S.push(ny[i]);
    return x.t >= INN + HVER * ny.length + 0.2;
  }, slutt: () => { if (act.t >= INN + HVER * ny.length) ferdig(); } };
}
/** Halve buen en tusjstrek dekker, rad: 11 mm lang, en delstrek 6 mm. */
export const strekbue = (R: number, kort = false): number => Math.min(1.1, (kort ? 0.003 : 0.0055) / Math.max(R, 0.003));

/** Avstandene mellom tusjstrekene på glasset, avlest til nærmeste millimeter. */
export function maalStreker(o: LabObject): { cm: number[]; mellom: number[] } {
  const cm = ((o.state.streker ?? []) as Strek[]).filter((s) => !s.kort).map((s) => s.cm).sort((a, b) => a - b), y0 = Math.max(0, profilAv(o)?.inner[0][1] ?? 0), mm = (x: number) => Math.round(x * 10) / 10;
  return { cm: cm.map((c) => mm(c - y0)), mellom: cm.slice(1).map((c, i) => mm(c - cm[i])) };
}
export function maalGlass(w: World, v: LabObject, i: LabObject, act: Activity): Driver {
  const m = maalStreker(i); if (!m.cm.length) throw new Avbrudd(`Det er ingen tusjstreker på ${w.navnB(i)} å måle mellom. Sett en strek med tusj først.`);
  const start = w.worldPose(v.id), INN = 0.9, T = 2.2, n = anker('linjal', 'null'), R = profileRadius(profilAv(i)!.outer.slice(1), 3) * 0.01; act.data = { fase: 'inn' };
  return { varighet: INN + T, holder: [v.id], steg: (_dt, x) => {
    const P = w.worldPose(i.id), opp = rot(P.quat, [0, 1, 0]), y0 = Math.max(0, profilAv(i)!.inner[0][1]) * 0.01;
    if (Math.abs(opp[1]) < 0.3) { // røret ligger: linjalen legges på benken foran det, så strekene står rett over delingen
      const q = qY(Math.atan2(-opp[2], opp[0])), m = add(add(P.pos, opp.map((c) => c * y0) as Vec3), rot(q, [-n[0], 0, R + 0.002 - n[2]]));
      hold(w, v.id, start, pose([m[0], Math.max(0, P.pos[1] - R), m[2]], q), x.t / INN); return x.t >= INN + T;
    }
    // Linjalen holdes på høykant ved siden av strekene, med nullstreken ved bunnen inni røret.
    const q = qMul(P.quat, qMul(qX(Math.PI / 2), qY(Math.PI / 2))), mal = add(P.pos, rot(P.quat, [R + 0.003, y0, 0.004]));
    hold(w, v.id, start, pose(sub(mal, rot(q, n)), q), x.t / INN);
    return x.t >= INN + T;
  }, slutt: () => {
    act.resultat = m.mellom.length ? `Avstanden mellom strekene er ${m.mellom.map((c) => `${nb(c)} cm`).join(' og ')}.` : `Streken er ${nb(m.cm[0])} cm over bunnen.`;
    m.mellom.forEach((c, k) => w.journal.malinger.push({ t: w.t, obj: i.id, navn: `Strek ${k + 1} til strek ${k + 2}`, verdi: c, enhet: 'cm' })); w.journal.linjer.push({ t: w.t, type: 'måling', tekst: act.resultat, obj: i.id });
  } };
}

// ---------------------------------------------------------------- løfte

/** Skåla som glasset er frosset fast i: en tynn film av is under et glass som er kaldere enn 0 °C. */
export function frossetFast(w: World, o: LabObject): Beholder | null {
  const f = o.parent?.slot === 'bad' ? w.objekt(o.parent.id) : undefined; if (!f?.mix || !o.mix || o.mix.state.T > 272.9) return null;
  const is = f.mix.state.solids.reduce((g, l) => g + (l.sub === 'H2O' ? l.mol * 18 : 0), 0);
  return is >= 0.5 && is + f.mix.volume < 25 && is > 0.15 * (is + f.mix.volume) ? (f as Beholder) : null;
}
export function sjekkFrost(w: World, o: LabObject): void {
  const f = frossetFast(w, o) ?? w.barn(o.id, 'bad').map((b) => (frossetFast(w, b) ? b : null)).find((b) => b); if (!f) return;
  throw new Avbrudd(`${stor(w.navnB(o))} og ${w.navnB(f)} er frosset sammen. Løft, så følger begge med. Vent til isen smelter for å få dem fra hverandre.`);
}
export function loft(w: World, a: Hva<'løft'>, act: Activity, straks: boolean): Driver | null {
  const o = w.krev(a.id); ledig(w, o.id);
  if (w.sitterFast(o)) throw new Avbrudd(`${stor(w.navnB(o))} sitter fast.`);
  const sp = w.spor(o); if (sp && !['i', 'på', 'under'].includes(sp.kind)) throw new Avbrudd(`${stor(w.navnB(o))} er festet. Ta det ut først.`);
  if (w.barn(o.id, 'under').length || tags(o).includes('stativ')) throw new Avbrudd(`${stor(w.navnB(o))} kan ikke løftes slik det står nå.`);
  const skaal = frossetFast(w, o), rot_ = skaal ?? o; ledig(w, rot_.id);
  const ferdig = () => { act.resultat = skaal ? `${stor(w.navnB(skaal))} følger med når du løfter ${w.navnB(o)}. Isen har frosset dem sammen.` : `Løftet ${w.navnB(o)} og satte det ned igjen.`; skriv(w, act.resultat, o.id, skaal ? 'observasjon' : 'handling'); };
  act.data = { frosset: skaal?.id ?? null };
  if (straks) { ferdig(); return null; }
  const start = w.worldPose(rot_.id), T = 0.9, S = a.s ?? 2.4, H = 0.09;
  return { varighet: 2 * T + S, holder: rot_ === o ? [o.id] : [rot_.id, o.id], steg: (_dt, x) => {
    const h = jevn(Math.min(x.t, 2 * T + S - x.t) / T), midt = klem((x.t - T) / S, 0, 1), v = 0.14 * Math.sin(midt * 2 * Math.PI) * h; // vippes litt, så man ser under
    w.rt(rot_.id).holdt = pose(add(start.pos, [0, H * h, 0.02 * h]), qMul(qX(v), start.quat));
    return x.t >= 2 * T + S;
  }, slutt: ferdig };
}
