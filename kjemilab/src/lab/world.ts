/**
 * Labverdenen. Hodeløs: holder rede på hva som står på benken, driver handlinger, væske, varme, gass og strøm,
 * og sier fra om det som skjer. All endring går gjennom do(action); step(dt) driver tiden.
 */
import { Mixture } from '../chem/mixture.ts';
import { fastsum, nivaa, vaeskeVed } from '../chem/nivaa.ts';
import type { Analysis, ChemEvent, Kar, MixEnv, MixtureState, VesselVisual } from '../chem/types.ts';
import { faregasser, karslag } from '../chem/tekst.ts';
import { startHandling, type Driver } from './actions.ts';
import { erBeholder, erPropp, hengerFlat, hvile, klemmeRotY, PAA_SKRAA, profilAv, randvolum, rRand, standardStorrelse, utstyr } from './catalog.ts';
import { brennbart } from './catalog-ekstra.ts';
import { halogenbalanse, losKretser } from './circuits.ts';
import { oppfylt } from './conditions.ts';
import { flyttGass, proppet, proppvolum, rennUt, tetthet, tomtGlass } from './gasflow.ts';
import { add, ENHET, klem, qMul, qY, qZ, rot, type Quat } from './geom.ts';
import { GRIPER, varm, type flater } from './heat.ts';
import type { GlassProfile } from './profiles.ts';
import { avles, oppdaterInstrumenter } from './instruments.ts';
import { ledigPlass } from './placement.ts';
import { heightAt } from './profiles.ts';
import { stegEkstra } from './ekstra.ts';
import { overvak } from './sikkerhet.ts';
import { klargjorStrom } from './strom-komponenter.ts';
import { lekk } from './rorvarme.ts';
import { brostilling, brovakt } from './saltbro.ts';
import { ordneKjolere } from './stotte.ts';
import { startvolum } from './titrering.ts';
import { draKraner, filtrer } from './transfer.ts';
import { dempet, gassuhell, merkHendelse, metallflamme, stegUhell } from './uhell-regler.ts';
import type { Uhell } from './uhell.ts';
import type { Action, Activity, Avlesning, Cond, EquipmentId, Journal, LabObject, ObjId, Pose, SlotDef, SlotVerden, Tube, Vec3, WorldEvent } from './types.ts';

/** Lokk og propper regnes ikke med: et reagensrør med propp er fortsatt et rør, og en digel med lokk en digel. */
function karAv(o: LabObject): Kar {
  const p = profilAv(o);
  return GRIPER.has(o.type) || !p || p.material === 'porselen' ? 'apen' : karslag(randvolum(o), Math.PI * (rRand(p) * 100) ** 2);
}

/** Flyktige størrelser per objekt. Lagres ikke, men regnes ut igjen etter hvert som tiden går. */
export interface Rt {
  /** Omrøring 0..1 akkurat nå, og hva den går mot. */
  stir: number; ror: number; rorTil: number;
  /** Tennkilde ved innholdet til dette tidspunktet. */
  tentTil: number;
  /** Lys (UV/blått) inn i beholderen 0..1. */
  lys: number;
  /** Holdes i flammen på denne brenneren. */
  iFlamme?: ObjId;
  env: Partial<MixEnv>;
  /** Effekt inn (W) og varmetap (W/K) regnet ut i heat.ts. */
  heatW: number; UA: number; flameT?: number;
  /** Digelens ytre vegg, K. Porselen leder dårlig, så den henger etter innholdet. */
  Tvegg?: number;
  /** Varme fra elektrisk strøm, W. */
  elW: number;
  /** Lufta rundt når objektet står i et tørkeskap, en eksikkator eller et smeltepunktapparat: temperaturen i K og partialtrykket av vanndamp i bar. */
  rom?: { T: number; pH2O?: number };
  /** Tid som ikke er regnet ennå, og når noe sist skjedde i blandingen. */
  acc: number; aktivTil: number;
  /** Innholdet er nettopp rørt: regn tett til dette tidspunktet. */
  hastTil?: number;
  /** Dekkede flater, regnet ut på nytt når volumet endrer seg. */
  flater?: { p: GlassProfile; V: number; g: ReturnType<typeof flater> };
  /** Gass ut av beholderen, mL/s, glattet. */
  gassMLs: number;
  /** Siste beregnede gasstrykk i bar for tette beholdere. */
  trykk: number;
  ana?: Analysis; anaT: number;
  vis?: VesselVisual; visT: number;
  /** Flytteanimasjon og grep. */
  anim?: { fra: Pose; t: number; T: number; /** Hvor mye av buen over benken som er med, 0–1. Uten: hele. */ bue?: number };
  holdt?: Pose;
  /** Dråpe som henger på tuten, mL, og antall dråper sluppet. */
  drape: number; drypp: number; strom: number;
  mem: Record<string, any>;
}

interface Pagaende { act: Activity; driver: Driver }
export interface WorldValg {
  /** Lager blandinger. Byttes ut i tester. */
  nyMix?: (state?: Partial<MixtureState>) => Mixture;
  /** Romtemperatur i K og lufttrykk i bar. */
  Tamb?: number; P?: number;
  /** Frø til målestøyen. */
  fro?: number;
}

export const tomJournal = (): Journal => ({ linjer: [], malinger: [], serier: {}, spektre: [] });
const HMAKS = 0.1;
/** Vanlig tid mellom hver gang en krets med elektroder i løsninger regnes, s. */
export const KRETSTAKT = 0.199;

export class World {
  objects = new Map<ObjId, LabObject>();
  t = 0;
  activities: Activity[] = [];
  tubes: Tube[] = [];
  journal: Journal = tomJournal();
  Tamb: number;
  P: number;
  /** Søl på benken. */
  sol: { pos: Vec3; mL: number; farge: [number, number, number] }[] = [];
  /** De siste uhellene, eldst først. Lagres ikke. */
  uhell: Uhell[] = [];
  nesteUhell = 1;
  /** ChemEvent-id og test-id som har skjedd: 'id' og 'obj|id' → tidspunkt. */
  hendelser = new Map<string, number>();
  /** Sekunder mellom hver loggføring i journal.serier. 0 slår av. */
  loggHver = 1;
  /** Spenningene i kretsen fra forrige løsning (startverdier for den neste). */
  kretsV = new Map<string, number>();
  kretsAcc = 0;
  /** Regn kretsen på nytt ved neste tidssteg: noe er koblet om eller stilt på. */
  kretsNa = false;
  /** Tid mellom hver gang elektrodene regnes, s. Vokser når strøm og potensial står stille, og går tilbake når noe gjøres i laben. */
  kretsTakt = KRETSTAKT;

  readonly nyMix: (state?: Partial<MixtureState>) => Mixture;
  private rts = new Map<ObjId, Rt>();
  private pag: Pagaende[] = [];
  private lyttere = new Set<(e: WorldEvent) => void>();
  private uid = 1;
  private fro: number;
  private sisteLogg = -Infinity;

  constructor(v: WorldValg = {}) {
    this.nyMix = v.nyMix ?? ((s) => new Mixture(s));
    this.Tamb = v.Tamb ?? 293.15;
    this.P = v.P ?? 1.01325;
    this.fro = v.fro ?? 20260101;
  }

  // -------------------------------------------------------------- oppslag

  objekt(id: ObjId): LabObject | undefined { return this.objects.get(id); }
  /** Objektet, eller en feil med norsk tekst som do() gjør om til en avbrutt handling. */
  krev(id: ObjId): LabObject {
    const o = this.objects.get(id);
    if (!o) throw new Avbrudd(`Fant ikke «${id}» på benken.`);
    return o;
  }
  krevBeholder(id: ObjId): LabObject & { mix: Mixture } {
    const o = this.krev(id);
    if (!o.mix) throw new Avbrudd(`${stor(this.navnB(o))} kan ikke ha innhold.`);
    return o as LabObject & { mix: Mixture };
  }
  navn(o: LabObject | ObjId): string {
    const x = typeof o === 'string' ? this.objects.get(o) : o;
    if (!x) return String(o);
    return x.etikett ? `${utstyr(x.type).navn} (${x.etikett})` : utstyr(x.type).navn;
  }
  /** Bestemt form til bruk i setninger: 'begerglasset', 'begerglasset «A»'. */
  navnB(o: LabObject | ObjId): string {
    const x = typeof o === 'string' ? this.objects.get(o) : o;
    if (!x) return `«${o}»`;
    const b = utstyr(x.type).bestemt!;
    return x.etikett ? `${b} «${x.etikett}»` : b;
  }
  rt(id: ObjId): Rt {
    let r = this.rts.get(id);
    if (!r) this.rts.set(id, (r = { stir: 0, ror: 0, rorTil: -1, tentTil: -1, lys: 0, env: {}, heatW: 0, UA: 0, elW: 0, acc: 0, aktivTil: 0, gassMLs: 0, trykk: this.P, anaT: -1, visT: -1, drape: 0, drypp: 0, strom: 0, mem: {} }));
    return r;
  }
  barn(id: ObjId, slot?: string): LabObject[] {
    const ut: LabObject[] = [];
    for (const o of this.objects.values()) if (o.parent?.id === id && (slot === undefined || o.parent.slot === slot)) ut.push(o);
    return ut;
  }
  beholdere(): (LabObject & { mix: Mixture })[] { return [...this.objects.values()].filter((o) => o.mix) as (LabObject & { mix: Mixture })[]; }
  erOpptatt(id: ObjId): boolean { return this.pag.some((p) => !p.act.ferdig && p.driver.holder?.includes(id)); }

  /** Analyse av innholdet, regnet ut høyst én gang per tidssteg. */
  analyse(id: ObjId): Analysis {
    const r = this.rt(id);
    if (!r.ana || r.anaT !== this.t) { r.ana = this.krevBeholder(id).mix.analyse(); r.anaT = this.t; }
    return r.ana;
  }
  /** Utseendet til innholdet sett gjennom beholderen. */
  visuell(id: ObjId): VesselVisual {
    const r = this.rt(id);
    if (!r.vis || r.visT !== this.t) { const o = this.krevBeholder(id); r.vis = o.mix.visual(this.lysvei(o), r.mem.ferskTil ? { ...r.env, stir: r.stir } : r.env); r.visT = this.t;
      for (const f of r.vis.faste) { const b = o.mix.state.mem[`blank:${f.sub}`]; if (b > 0) { f.blank = b; f.farge = f.farge.map((x) => x + (0.86 - x) * 0.45 * b) as typeof f.farge; } } // pusset blankt
      const el = r.mem.elBobler ?? 0; if (el > 1e-4) r.vis.bobler = { rate: r.vis.bobler.rate + el, kilde: 'elektrode', mm: 0.3 };
      if (r.mem.mote?.til > this.t) r.vis.roeyk = { rate: Math.max(r.mem.mote.rate, r.vis.roeyk?.tung ? 0 : r.vis.roeyk?.rate ?? 0), farge: [1, 1, 1], tung: false }; } // hvit røyk der dampen møter ammoniakk
    return r.vis;
  }
  /** Utseendet i den ene armen av et U-rør eller Hofmann-apparat, der løsningen ved anoden og katoden blir ulik. */
  visuellArm(id: ObjId, arm: 'venstre' | 'hoyre'): VesselVisual {
    const o = this.krevBeholder(id), a = o.state.armer as Record<string, number> | undefined;
    if (!a || o.mix.isEmpty) return this.visuell(id);
    const r = this.rt(id), k = `vis:${arm}`, f = r.mem[k];
    if (f && this.t - f.t < 0.25 && this.t >= f.t) return f.vis;
    const vis = this.armMix(o, arm).visual(this.lysvei(o), r.env);
    r.mem[k] = { t: this.t, vis };
    return vis;
  }
  /** Løsningen i den ene armen, som en egen blanding med halve volumet. Endringer i den virker ikke tilbake på glasset. */
  armMix(o: LabObject & { mix: Mixture }, arm: 'venstre' | 'hoyre'): Mixture {
    const m = o.mix.clone(), s = m.state, a = o.state.armer as Record<string, number> | undefined, t = arm === 'hoyre' ? 1 : -1;
    s.water /= 2;
    for (const c in s.aq) s.aq[c] = s.aq[c] / 2; // forskjellen er lagret som halvparten av (høyre − venstre)
    for (const c in a ?? {}) { const v = (s.aq[c] ?? 0) + t * a![c]; s.aq[c] = c === 'H+' ? v : Math.max(0, v); }
    if (a) halogenbalanse(m);
    // Hydroksidet rundt katoden ligger bare i den armen.
    if (a && o.state.fellarm === -t) for (const k in s.mem) if (k.startsWith('skjerm:')) m.taFast(k.slice(7), s.mem[k]);
    return m;
  }
  /** Miljøet blandingen sist ble regnet med. Grafikken gir det videre til Mixture.visual(). */
  miljo(id: ObjId): Partial<MixEnv> { return this.rt(id).env; }
  /** Må kalles når innholdet er endret utenom step(). */
  endret(id: ObjId): void { const r = this.rt(id); r.anaT = -1; r.visT = -1; r.aktivTil = Math.max(r.aktivTil, this.t + 4); r.hastTil = this.t + 1; }

  /**
   * Typisk veilengde i cm gjennom væsken: diameteren midt i væskehøyden. Kyvetten er 1 cm. I skåler, urglass og digler ser man
   * ned i et tynt lag, og lyset går ned til bunnen og opp igjen.
   */
  lysvei(o: LabObject): number {
    const p = profilAv(o);
    if (!p) return 1;
    if (p.form?.type === 'kasse') return p.form.side;
    if (p.form?.type === 'u') return 2 * p.form.r;
    const v = this.nivamL(o), h = heightAt(p.inner, v / 2);
    let r = 0.1;
    for (let i = 1; i < p.inner.length; i++) { const [r0, y0] = p.inner[i - 1], [r1, y1] = p.inner[i]; if (h <= y1) { r = y1 > y0 ? r0 + ((r1 - r0) * (h - y0)) / (y1 - y0) : r1; break; } }
    const flat = p.material === 'porselen' || p.height < 1.1 * Math.max(...p.outer.map((q) => q[0]));
    return flat ? Math.max(0.1, Math.min(2 * r, 2 * (heightAt(p.inner, v) - p.inner[0][1]))) : Math.max(0.2, 2 * r);
  }
  /** Væskenivået over undersiden av beholderen, m. */
  niva(o: LabObject): number { const p = profilAv(o); return p && o.mix ? heightAt(p.inner, this.nivamL(o)) * 0.01 : 0; }
  /** Streken på skalaen flaten står ved, mL: væska og det faste stoffet som er under vann. */
  nivamL(o: LabObject): number { return o.mix ? nivaa(o.mix.volume, fastsum(o.mix)) : 0; }
  /** Så mange mL væske til er det plass til før det renner over. */
  ledigVolum(o: LabObject): number { return Math.max(0, o.mix ? vaeskeVed(randvolum(o), fastsum(o.mix)) - o.mix.volume : randvolum(o)); }

  // -------------------------------------------------------------- stilling

  readonly slotverden: SlotVerden = { pose: (id) => this.worldPose(id), objekt: (id) => this.objects.get(id), barn: (id) => this.barn(id) };
  spor(o: LabObject): SlotDef | undefined { return o.parent && utstyr(this.krev(o.parent.id).type).slots.find((s) => s.id === o.parent!.slot); }

  /** Hvordan tingen ligger. Sitter det en krokodilleklemme på elektroden, løfter den enden 5 mm fra underlaget. */
  private hvile(o: LabObject): ReturnType<typeof hvile> {
    const h = hvile(o); if (o.type !== 'elektrode' || o.storrelse === 'krok' || !this.tubes.some((t) => t.med === 'ledning' && (t.fra === o.id || t.til === o.id))) return h;
    return { ...h, quat: qMul(qZ(Math.asin(Math.max(0, 0.005 - h.loft) / (2 * h.halvlengde))), h.quat) };
  }
  /** Stilling uten animasjon og grep. */
  private hvilepose(o: LabObject): Pose {
    if (o.parent && this.objects.has(o.parent.id)) {
      const f = this.objects.get(o.parent.id)!, s = this.spor(o);
      if (s) {
        const P = this.worldPose(f.id);
        const lokal = typeof s.pos === 'function' ? s.pos(f, o, this.slotverden) : s.pos, tilt = typeof s.tilt === 'function' ? s.tilt(f, o) : s.tilt ?? 0;
        // Det som står på bordet under en tut, står rett selv om tuten er skrå.
        if (f.type === 'vekt' || f.type === 'analysevekt') { const h = this.hvile(o), R = qMul(P.quat, qY(o.rotY)); return pose(add(add(P.pos, rot(P.quat, lokal)), add([0, h.loft, 0], rot(R, h.forskyv))), qMul(R, h.quat)); }
        const q = s.quat ? qMul(P.quat, s.quat(f, o)) : s.kind === 'under' ? qY(o.rotY) : qMul(P.quat, qMul(qY(o.rotY), qZ(tilt)));
        return pose(add(P.pos, rot(P.quat, lokal)), q);
      }
    }
    if (o.type === 'saltbro' && o.state.fra) { const b = brostilling(this, o); if (b) return pose(b.pos, b.quat); }
    // Et rør med gass som er løftet av vannet, settes med åpningen mot benken, så gassen blir i det. Med propp i står det som vanlig.
    if (o.state.invertert && profilAv(o) && !this.barn(o.id, 'munn').length) return pose([o.pos[0], o.pos[1] + profilAv(o)!.height * 0.01, o.pos[2]], qMul(qY(o.rotY), qZ(Math.PI)));
    const h = this.hvile(o);
    return pose(add([o.pos[0], o.pos[1] + h.loft, o.pos[2]], rot(qY(o.rotY), h.forskyv)), qMul(qY(o.rotY), h.quat));
  }
  /** Posisjon (underside) og rotasjon i verden, gjennom hele foreldrekjeden, med flytteanimasjon. */
  worldPose(id: ObjId): Pose {
    const o = this.krev(id), r = this.rts.get(id);
    if (r?.holdt) return r.holdt;
    const mal = this.hvilepose(o);
    if (!r?.anim) return mal;
    const x = klem(r.anim.t / r.anim.T, 0, 1), s = x * x * (3 - 2 * x), a = r.anim.fra;
    const d = Math.hypot(...mal.pos.map((v, i) => v - a.pos[i]));
    const p = mal.pos.map((v, i) => a.pos[i] + (v - a.pos[i]) * s) as Vec3;
    p[1] += Math.sin(Math.PI * x) * Math.min(0.12, 0.03 + d * 0.25) * (r.anim.bue ?? 1); // løftes i en bue
    return pose(p, slerp(a.quat, mal.quat, s));
  }
  /** Et punkt på objektet (lokale koordinater) i verden. */
  verdenspunkt(id: ObjId, lokal: Vec3): Vec3 { const w = this.worldPose(id); return add(w.pos, rot(w.quat, lokal)); }

  /** Fest i spor uten sjekk (brukes av handlingene etter at alt er kontrollert). */
  fest(o: LabObject, f: LabObject, slot: string, animert: boolean): void {
    const fra = this.worldPose(o.id);
    o.parent = undefined;
    const sosken = this.barn(f.id, slot);
    let nr = 0; while (sosken.some((b) => b.state._nr === nr)) nr++;
    o.state._nr = nr;
    if (utstyr(o.type).tags.includes('klemme')) o.rotY = klemmeRotY(o.type) + (nr % 2 && nr > 2 ? Math.PI : 0) + (((o.state.sving as number) ?? 0) * Math.PI) / 180;
    else o.rotY = slot === 'i' || slot === 'bad' ? spredning(o, nr) : f.type === 'analysevekt' && hvile(o).halvlengde > 0.085 ? Math.PI / 4 : 0; // lange ting må ligge på skrå i vindskjoldet
    o.parent = { id: f.id, slot };
    if (slot === 'under' && f.state.kran !== undefined && o.mix) { delete this.rt(o.id).mem.titr; startvolum(this, f, o); }
    if (animert) this.rt(o.id).anim = { fra, t: 0, T: 0.7 };
    for (const id of [o.id, f.id]) this.rt(id).aktivTil = this.t + 4;
    this.send({ type: 'objekt', hva: 'plassert', obj: o.id });
  }
  /** Røret løftes opp av karet med åpningen ned. Uten propp renner væska tilbake i karet, og det kommer luft inn. */
  loftOpp(o: LabObject): void {
    const kar = this.objects.get(o.parent!.id), tett = proppet(this, o);
    delete o.state.over; o.state.tett = !tett;
    if (!tett && o.mix) rennUt(this, o as LabObject & { mix: Mixture }, kar as (LabObject & { mix: Mixture }) | undefined);
  }
  /** Tas proppen ut av et rør som holdes opp ned i lufta, renner væska ut. */
  proppUt(o: LabObject): void {
    const f = erPropp(o) && o.parent?.slot === 'munn' ? this.objects.get(o.parent.id) : undefined;
    if (f?.mix && f.state.invertert && f.parent?.slot !== 'oppsamling') { rennUt(this, f as LabObject & { mix: Mixture }); f.state.tett = true; }
  }
  los(o: LabObject, til: [number, number] | undefined, animert: boolean): void {
    const fra = this.worldPose(o.id), varI = o.parent?.slot;
    if (varI === 'oppsamling') this.loftOpp(o); else this.proppUt(o);
    o.parent = undefined;
    delete o.state._nr; delete o.state.veltet;
    if (varI === 'munn' && o.state.invertert) o.state.tett = true; // åpningen peker ned, så den lette gassen blir i røret
    if (o.state.krok) o.state.krok = false;
    const [x, z] = til ?? ledigPlass(this, o, [fra.pos[0], fra.pos[2]]);
    o.pos = [x, 0, z];
    o.rotY = 0;
    if (animert) this.rt(o.id).anim = { fra, t: 0, T: 0.7 };
    this.rt(o.id).aktivTil = this.t + 4;
    if (varI !== undefined) this.send({ type: 'objekt', hva: 'løsnet', obj: o.id });
  }
  /** Lager objektet og setter det på benken. Alt av kontroll er gjort i actions.ts. */
  lag(type: EquipmentId, id: ObjId, storrelse: string | undefined, at: [number, number] | undefined, etikett?: string, state: Record<string, unknown> = {}): LabObject {
    const d = utstyr(type);
    const o: LabObject = { id, type: d.id, storrelse: storrelse ?? standardStorrelse(d), pos: [0, 0, 0], rotY: 0, etikett, state: { ...structuredClone(d.state ?? {}), ...state } };
    if (erBeholder(d)) o.mix = this.nyMix({ T: this.Tamb });
    const [x, z] = at ?? ledigPlass(this, o);
    o.pos = [x, 0, z];
    this.objects.set(id, o);
    if (d.kategori === 'Elektrisitet' || d.id === 'elektrode') klargjorStrom(o, state);
    if (d.id === 'mat' && state.brenselG === undefined) { o.state.brensel ??= o.storrelse; o.state.brenselG = brennbart(o.storrelse); }
    this.send({ type: 'objekt', hva: 'ny', obj: id });
    for (let i = 1; i <= (d.bronner?.antall ?? 0); i++) this.lag(d.bronner!.type, `${id}_${i}`, undefined, [x, z]).parent = { id, slot: `bronn${i}` };
    return o;
  }
  /** Brønnene i dryppebrettet følger brettet og kan ikke tas ut. */
  sitterFast(o: LabObject): boolean { return !!o.parent && utstyr(this.krev(o.parent.id).type).bronner?.type === o.type; }
  slett(id: ObjId): void {
    for (const b of this.barn(id)) if (this.sitterFast(b)) this.slett(b.id); else this.los(b, undefined, false);
    this.tubes = this.tubes.filter((s) => s.fra !== id && s.til !== id);
    this.objects.delete(id); this.rts.delete(id);
    this.send({ type: 'objekt', hva: 'fjernet', obj: id });
  }

  // -------------------------------------------------------------- hendelser

  on(fn: (e: WorldEvent) => void): () => void { this.lyttere.add(fn); return () => this.lyttere.delete(fn); }
  send(e: WorldEvent): void {
    if (e.type === 'melding') { const lik = this.likLinje('melding', e.tekst, e.obj, 900); if (lik) lik.antall = (lik.antall ?? 1) + 1; else this.journal.linjer.push({ t: this.t, type: 'melding', tekst: e.tekst, obj: e.obj, niva: e.niva }); }
    for (const f of this.lyttere) f(e);
  }
  /** Den samme linja i journalen, om den er skrevet de siste sekundene. Den samme advarselen ti ganger drukner det som betyr noe. */
  private likLinje(type: Journal['linjer'][number]['type'], tekst: string, obj: ObjId | undefined, s: number): Journal['linjer'][number] | undefined {
    const L = this.journal.linjer; for (let i = L.length - 1; i >= 0 && this.t - L[i].t < s; i--) if (L[i].type === type && L[i].tekst === tekst && L[i].obj === obj) return L[i];
    return undefined;
  }
  melding(niva: 'info' | 'advarsel' | 'fare', tekst: string, obj?: ObjId): void { this.send({ type: 'melding', niva, tekst, obj }); }
  /** Samme melding høyst én gang per `hvert` sekund for hvert objekt. */
  meldSjelden(nokkel: string, hvert: number, niva: 'info' | 'advarsel' | 'fare', tekst: string, obj?: ObjId): boolean {
    const k = `meld:${obj ?? ''}|${nokkel}`, sist = this.hendelser.get(k);
    if (sist !== undefined && this.t - sist < hvert) return false;
    this.hendelser.set(k, this.t);
    this.melding(niva, tekst, obj);
    return true;
  }
  lyd(lyd: string, obj?: ObjId, styrke = 1): void { this.send({ type: 'lyd', lyd, obj, styrke }); }
  kjemi(obj: ObjId, ev: ChemEvent): void {
    // Sikkerhetskontrollen i laben kan alt ha advart mot det samme.
    if (ev.id.startsWith('fare:') && this.t - (this.hendelser.get(`${obj}|${ev.id}`) ?? -1e9) < 90) return;
    this.hendelser.set(ev.id, this.t);
    this.hendelser.set(`${obj}|${ev.id}`, this.t);
    if (ev.kind === 'fare') for (const g of faregasser(ev.tekst)) this.hendelser.set(`meld:${obj}|gift:${g}`, this.t); // samme fare meldes ikke av gasstrømmen også
    if (!this.likLinje('observasjon', ev.tekst, obj, 60)) this.journal.linjer.push({ t: this.t, type: 'observasjon', tekst: ev.tekst, obj, ligning: ev.ligning, forklaring: ev.forklaring });
    this.send({ type: 'kjemi', obj, ev });
  }
  /** Tilfeldig tall 0..1 fra eget frø, så to like kjøringer gir like målinger. */
  tilfeldig(): number {
    let x = (this.fro = (this.fro + 0x6d2b79f5) | 0);
    x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  }
  /** Normalfordelt støy med standardavvik 1. */
  stoy(): number { return Math.sqrt(-2 * Math.log(1 - this.tilfeldig())) * Math.cos(2 * Math.PI * this.tilfeldig()); }

  // -------------------------------------------------------------- handlinger

  /**
   * Utfør en handling. Ulovlige handlinger gir activity.avbrutt med forklaring, aldri unntak.
   * straks: hele virkningen skjer med én gang (oppsett av forsøk). Handlinger som må vente på kjemien, kjører da tiden fram.
   */
  do(action: Action, valg: { straks?: boolean } = {}): Activity {
    const act: Activity = { uid: this.uid++, action, t: 0, varighet: 0, p: 0, ferdig: false, data: {} };
    this.kretsTakt = KRETSTAKT;
    if ('id' in action && ['flytt', 'løsne', 'plasser', 'fjern', 'tøm'].includes(action.a) && this.iHanda.delete(action.id as ObjId)) this.slippTak(action.id as ObjId);
    try {
      const driver = startHandling(this, action, act, !!valg.straks);
      act.varighet = driver?.varighet ?? 0;
      if (driver) {
        this.activities.push(act);
        this.pag.push({ act, driver });
        this.send({ type: 'handling', activity: act, fase: 'start' });
        if (valg.straks) this.fullfor(act, driver);
      } else {
        act.ferdig = true; act.p = 1;
        this.send({ type: 'handling', activity: act, fase: 'start' });
        this.send({ type: 'handling', activity: act, fase: 'slutt' });
      }
    } catch (e) {
      this.avslutt({ act, driver: { varighet: 0 } }, feiltekst(e));
    }
    if (!act.avbrutt) ordneKjolere(this, action, !!valg.straks);
    return act;
  }
  private fullfor(act: Activity, driver: Driver): void {
    if (driver.trengerTid) { this.kjor(act, { maks: 7200 }); return; }
    for (let i = 0; i < 5000 && !act.ferdig; i++) this.drivEn({ act, driver }, 0.25);
    const r = driver.holder?.map((id) => this.rts.get(id)) ?? [];
    for (const x of r) if (x) x.anim = undefined;
  }
  /** Avbryt en pågående handling (brukeren trykker Stopp). */
  avbryt(act: Activity, grunn = 'Avbrutt.'): void { const p = this.pag.find((x) => x.act === act); if (p && !act.ferdig) this.avslutt(p, grunn); }

  private drivEn(p: Pagaende, dt: number): void {
    const { act, driver } = p;
    if (act.ferdig) return;
    act.t += dt;
    try {
      const ferdig = driver.steg ? driver.steg(dt, act) : act.t >= act.varighet;
      act.varighet = Math.max(act.varighet, driver.varighet);
      act.p = act.varighet > 0 ? Math.min(ferdig ? 1 : 0.995, act.t / act.varighet) : 1;
      if (ferdig) this.avslutt(p);
    } catch (e) { this.avslutt(p, feiltekst(e)); }
  }
  private avslutt(p: Pagaende, grunn?: string): void {
    const { act, driver } = p;
    if (act.ferdig) return;
    act.ferdig = true;
    if (grunn) act.avbrutt = grunn; else act.p = 1;
    driver.slutt?.();
    for (const id of driver.holder ?? []) this.slippTak(id);
    this.pag = this.pag.filter((x) => x !== p && x.act !== act);
    this.activities = this.activities.filter((x) => x !== act);
    if (grunn) this.melding('advarsel', grunn, objektFor(act.action));
    this.send({ type: 'handling', activity: act, fase: 'slutt' });
  }
  /** Et metallbånd som brenner, legges ikke fra seg. Tanga holdes der den er til båndet slukner eller brukes til noe annet. */
  private iHanda = new Set<ObjId>();
  holdUt(id: ObjId): void { this.iHanda.add(id); }
  /** Sett ned igjen det som ble holdt, med en kort bevegelse tilbake. */
  private slippTak(id: ObjId): void {
    const r = this.rts.get(id);
    if (this.iHanda.has(id)) { if (this.objects.get(id)?.mix?.rt.flamme) return; this.iHanda.delete(id); }
    if (!r?.holdt || !this.objects.has(id)) return;
    const fra = r.holdt;
    r.holdt = undefined;
    r.anim = { fra, t: 0, T: 0.6 };
  }

  // -------------------------------------------------------------- tid

  step(dt: number): void {
    let igjen = dt;
    while (igjen > 1e-9) { const h = Math.min(HMAKS, igjen); this.tikk(h); igjen -= h; }
  }
  private tikk(h: number): void {
    this.t += h;
    for (const p of [...this.pag]) this.drivEn(p, h);
    for (const [id, r] of this.rts) {
      if (r.anim && (r.anim.t += h) >= r.anim.T) r.anim = undefined;
      if (r.rorTil < this.t) r.ror = 0;
      r.stir += (r.ror - r.stir) * Math.min(1, h / (r.ror > r.stir ? 0.4 : 2.5)); // væsken roterer videre en stund
      if (r.stir < 1e-3) r.stir = 0;
      if (!this.objects.has(id)) this.rts.delete(id);
    }
    for (const id of this.iHanda) if (!this.erOpptatt(id) && !this.objects.get(id)?.mix?.rt.flamme) this.slippTak(id);
    draKraner(this, h);
    filtrer(this, h);
    lekk(this, h);
    brovakt(this);
    varm(this, h);
    stegEkstra(this, h);
    stegUhell(this, h);
    this.stegBlandinger(h);
    losKretser(this, h);
    oppdaterInstrumenter(this, h);
    overvak(this, h);
    if (this.loggHver > 0 && this.t - this.sisteLogg >= this.loggHver - 1e-9) this.logg();
  }
  private stegBlandinger(h: number): void {
    for (const o of this.beholdere()) {
      if (o.state.knust) continue;
      const r = this.rt(o.id), mix = o.mix;
      r.acc += h;
      // Beholdere der det ikke skjer noe, regnes sjeldnere.
      const aktiv = r.aktivTil > this.t || r.heatW !== 0 || r.stir > 0.02 || r.tentTil > this.t || r.gassMLs > 1e-3;
      const naa = (r.hastTil ?? 0) > this.t || r.tentTil > this.t || (r.gassMLs > 1e-3 && !!r.mem.lukket) || !!mix.rt.flamme, travel = r.heatW !== 0 || r.stir > 0.02 || mix.rt.takt < 0.3;
      if (r.acc < (!aktiv ? 0.5 : naa ? HMAKS : travel ? 2 * HMAKS : Math.min(0.5, mix.rt.takt)) - 0.001) continue;
      const dt = r.acc; r.acc = 0;
      if (mix.isEmpty && !harGass(mix)) { tomtGlass(this, o, dt); continue; }
      const T0 = mix.state.T, lukk = tetthet(this, o);
      r.env = {
        Tamb: r.rom?.T ?? this.Tamb, pH2O: r.rom?.pH2O, P: this.P, heatW: r.heatW, UA: r.UA, Cves: r.env.Cves ?? 10, stir: Math.max(r.stir, (r.mem.ferskTil ?? -1) > this.t ? 0.5 : 0), capacity: GRIPER.has(o.type) ? 0.04 : (randvolum(o) - proppvolum(this, o)) / 1000,
        opening: lukk.apning, surface: r.env.surface ?? 10, tent: r.tentTil > this.t, lys: 0.15 + r.lys, flameT: r.flameT, kar: r.env.kar ?? karAv(o),
        lufting: (r.mem.luftes ?? -1) > this.t ? r.mem.lufting : GRIPER.has(o.type) ? 60 : undefined, // gassen veksles når glasset svinges i hånda, og rundt et stykke i tanga er det alltid frisk luft
      };
      r.mem.lukket = lukk.type !== 'åpen';
      const res = mix.step(dt, r.env);
      metallflamme(this, o);
      const smell = gassuhell(this, o, lukk.type !== 'åpen');
      if (!smell) flyttGass(this, o, res.gasOut, lukk, dt);
      for (const ev of res.events) if ((ev.id !== 'gass:N2' || mix.state.T < 310) && !dempet(this, o, ev) && !(smell && /:(smell|fare)$/.test(ev.id))) { this.kjemi(o.id, ev); merkHendelse(this, o, ev); } // løst luft som koker ut er ikke noe funn
      smell?.();
      if (res.events.length || Math.abs(mix.state.T - T0) > 0.02 * dt) r.aktivTil = Math.max(r.aktivTil, this.t + 3);
      r.anaT = -1; r.visT = -1;
    }
  }
  private logg(): void {
    this.sisteLogg = this.t;
    for (const o of this.objects.values()) {
      const t = utstyr(o.type).tags;
      if (!(t.includes('måler') || t.includes('gassmåler') || o.type === 'byrette' || o.state.invertert)) continue;
      const a = avles(this, o);
      if (!a || a.verdi === null) continue;
      const s = (this.journal.serier[o.id] ??= { navn: this.navn(o), enhet: a.enhet, t: [], v: [] });
      if (s.enhet !== a.enhet) { s.enhet = a.enhet; s.t = []; s.v = []; }
      s.t.push(this.t); s.v.push(a.verdi);
      if (s.t.length > 20000) { s.t = s.t.filter((_, i) => i % 2 === 0); s.v = s.v.filter((_, i) => i % 2 === 0); }
    }
  }
  /** Tar et ekstra punkt i alle seriene nå (hver dråpe nær omslagspunktet). */
  loggNa(): void { if (this.loggHver > 0) this.logg(); }

  /** Kjør tiden fram til handlingen er ferdig (tester, håndbokas «hopp fram»). Returnerer samme aktivitet. */
  kjor(hva: Activity | number, v: { dt?: number; maks?: number } = {}): Activity | undefined {
    const dt = v.dt ?? HMAKS;
    if (typeof hva === 'number') { this.step(hva); return undefined; }
    const slutt = this.t + (v.maks ?? 3600);
    while (!hva.ferdig && this.t < slutt) this.step(dt);
    if (!hva.ferdig) this.avbryt(hva, 'Det tok for lang tid.');
    return hva;
  }

  // -------------------------------------------------------------- avlesning og sjekk

  reading(id: ObjId): Avlesning | null { const o = this.objects.get(id); return o ? avles(this, o) : null; }
  /** Er betingelsen oppfylt nå? t0 er starttidspunktet for {t: 'tid'}. */
  test(c: Cond, t0 = 0): boolean { return oppfylt(this, c, { t0 }); }

  // -------------------------------------------------------------- lagring

  clear(): void {
    for (const p of [...this.pag]) { p.act.ferdig = true; }
    this.pag = []; this.activities = []; this.tubes = []; this.sol = []; this.uhell = [];
    for (const id of [...this.objects.keys()]) { this.objects.delete(id); this.send({ type: 'objekt', hva: 'fjernet', obj: id }); }
    this.rts.clear(); this.hendelser.clear();
    this.journal = tomJournal(); this.t = 0; this.sisteLogg = -Infinity;
  }
  serialize(): string {
    const objekter = [...this.objects.values()].map((o) => ({ ...o, mix: o.mix?.state }));
    return JSON.stringify({ v: 1, t: this.t, fro: this.fro, Tamb: this.Tamb, P: this.P, objekter, tubes: this.tubes, sol: this.sol, journal: this.journal, hendelser: [...this.hendelser] });
  }
  restore(json: string): void {
    const d = JSON.parse(json);
    this.clear();
    Object.assign(this, { t: d.t, fro: d.fro, Tamb: d.Tamb, P: d.P, tubes: d.tubes, sol: d.sol ?? [], journal: d.journal, sisteLogg: d.t });
    this.hendelser = new Map(d.hendelser);
    for (const o of d.objekter) {
      this.objects.set(o.id, { ...o, mix: o.mix ? this.nyMix(o.mix) : undefined });
      this.rt(o.id).aktivTil = this.t + 4;
      this.send({ type: 'objekt', hva: 'ny', obj: o.id });
    }
  }
}

/** Stor forbokstav, men pH-meteret beholder den lille p-en. */
export const stor = (s: string) => (/^[a-zæøå][A-ZÆØÅ]/.test(s) ? s : s.charAt(0).toUpperCase() + s.slice(1));
/** Handlingen lar seg ikke gjøre. Teksten vises til brukeren. */
export class Avbrudd extends Error {}
const feiltekst = (e: unknown): string => {
  if (e instanceof Avbrudd) return e.message;
  const m = e instanceof Error ? e.message : String(e);
  console.error('Uventet feil i labverdenen:', e);
  return `Noe gikk galt: ${m}`;
};
const objektFor = (a: Action): ObjId | undefined => ('id' in a ? a.id : 'til' in a && typeof a.til === 'string' ? a.til : 'fra' in a ? a.fra : undefined);
const harGass = (m: Mixture) => { for (const k in m.state.gas) if (m.state.gas[k] > 1e-9 && k !== 'N2' && k !== 'O2' && k !== 'H2O' && k !== 'CO2') return true; return false; };

/** Staver og følere i samme glass fordeles rundt kanten; elektroder settes mot hverandre. */
function spredning(o: LabObject, nr: number): number {
  if (utstyr(o.type).tags.includes('elektrode')) return nr * Math.PI + (nr > 1 ? Math.PI / 2 : 0) + (hengerFlat(o) ? PAA_SKRAA : 0);
  // Følere med display på håndtaket står skrått til høyre foran eller bak, så tallene alltid vender mot den som ser
  if (o.type === 'temperatursensor' || o.type === 'konduktivitetsmaler') return nr % 3 ? 0.55 : -0.5;
  return -0.5 + nr * 2.1;
}

export function pose(pos: Vec3, quat: Quat = ENHET): Pose { return { pos, quat, opp: rot(quat, [0, 1, 0]) }; }
export function slerp(a: Quat, b: Quat, t: number): Quat {
  let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  const s = d < 0 ? -1 : 1; d = Math.abs(d);
  let wa = 1 - t, wb = t * s;
  if (d < 0.9995) { const th = Math.acos(d), sn = Math.sin(th); wa = Math.sin((1 - t) * th) / sn; wb = (Math.sin(t * th) / sn) * s; }
  const q: Quat = [a[0] * wa + b[0] * wb, a[1] * wa + b[1] * wb, a[2] * wa + b[2] * wb, a[3] * wa + b[3] * wb];
  const n = Math.hypot(...q);
  return [q[0] / n, q[1] / n, q[2] / n, q[3] / n];
}
