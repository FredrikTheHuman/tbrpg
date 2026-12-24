/**
 * Avspilleren: setter opp og viser forsøk steg for steg på World. Kjenner verken DOM eller three.
 *
 * Hovedløkka kaller enten
 *   runner.kjor(dt, { fart: tid.fart })                       – driver verden også, med tidsbudsjett per bilde (anbefalt), eller
 *   world.step(dt * tid.fart * runner.step(dt))               – når noe annet eier verdensklokka.
 * dt er ekte sekunder siden forrige bilde. step() gir simuleringsfaktoren: 0 når demoen står på pause, høy under lange «vent».
 *
 * Laben venter mens eleven leser: Hensikten, steget, observasjonen, slutningen og funnene tar ekte tid, men ingen tid i laben. Da avhenger ikke
 * tallene av hvor lang teksten er. Pausene etter handlingene (PAUSE og ETTERPA) telles i labtid, så de er like lange i alle farter og på trege maskiner.
 * Bildet skal leve mens laben venter; se `venter`.
 *
 * Hvor kameraet skal stå, kommer som runner.on('bilde'), og fortellerstemmen som runner.on('si'). Lytt ikke på kamera og si i World i tillegg.
 */
import type { Kortside, Modus, RunnerTjeneste } from '../ui/tjenester.ts';
import { hoydeAv, profilAv, utstyr } from '../lab/catalog.ts';
import { condObjekter, type SettFarge } from '../lab/conditions.ts';
import { omslagsside, startfarge } from '../lab/titrering.ts';
import type { Action, Activity, ObjId, Vec3 } from '../lab/types.ts';
import type { World } from '../lab/world.ts';
import { dom, fokus, Regi, type Bilde } from './regi.ts';
import type { Forsok, Steg } from './types.ts';

export type KameraHandling = Extract<Action, { a: 'kamera' }>;
export interface RunnerFeil {
  /** −1 = oppsettet. */
  steg: number;
  /** Nummeret på handlingen i steget (0-basert). */
  nr: number; action: Action; grunn: string;
}
export interface RunnerHendelser {
  /** Kameraet skal hit. Regnet ut av `runner.regi` for den delen av skjermen som er fri. */
  bilde: Bilde;
  /** Fortellerstemme. s er hvor lenge teksten bør stå. */
  si: { tekst: string; s: number };
  /** Et nytt steg er det gjeldende. steg = antall steg når alt er vist. */
  steg: { steg: number; forsok: Forsok };
  /** Steget er gjort, av demoen eller av brukeren. */
  utfort: { steg: number; forsok: Forsok };
  /** En handling er i gang eller ferdig. Til tekst som «Heller 25 mL …». */
  handling: { steg: number; nr: number; activity: Activity; fase: 'start' | 'slutt' };
  ferdig: { forsok: Forsok; modus: Modus };
  feil: RunnerFeil;
}

const HAKK = 0.1;
/** Største tidsraffing, simulerte sekunder per ekte sekund. */
export const MAKS_FAKTOR = 480;

/** Sekunder det tar å lese en tekst i ro og mak. */
export const lesetid = (t: string, maks = 9): number => klem(0.8 + t.trim().split(/\s+/).length / 3.3, 1.2, maks);
/** Sekundene eleven får til å tenke selv, fra observasjonen er lest til slutningen kommer. */
export const TENKEPAUSE = 2.5;
const slutningstid = (t: string): number => lesetid(t, 12);
const klem = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
/** «Vi vil …»: den første setningen i hensikten, som alltid begynner med et verb i infinitiv. */
export const hensiktstekst = (f: Forsok): string => { const t = /^.*?[.!?](?=\s|$)/.exec(f.hensikt.trim())?.[0] ?? f.hensikt.trim(); return `Vi vil ${t[0].toLowerCase()}${t.slice(1)}`; };

/** Pause etter en handling, så man rekker å se hva som skjedde. */
const PAUSE: Partial<Record<Action['a'], number>> = {
  'ta-fram': 0.35, fjern: 0.3, 'tøm': 0.5, plasser: 0.35, flytt: 0.3, 'løsne': 0.3, koble: 0.35, 'koble-fra': 0.3,
  tilsett: 0.9, hell: 0.9, pipetter: 0.9, titrer: 1.2, filtrer: 1, 'rør': 0.6, rist: 0.6, sett: 0.6, kran: 0.6, tenn: 0.6, slukk: 0.6,
  nullstill: 0.8, 'les-av': 1.1, test: 2.5, vent: 0.4, kamera: 0.8, skyll: 0.5, 'tørk': 0.8, puss: 1, 'bøy': 1.2, luft: 0.8, merk: 0.8, 'løft': 1.2,
};
const LANGE = new Set<Action['a']>(['vent', 'titrer', 'filtrer']);
/**
 * Så mange sekunder går laben videre etter den siste handlingen i et steg, så virvelen roer seg og det som nettopp ble helt i, rekker å virke.
 * Er det mer å se, skal steget slutte med en `vent` med `fart: 1`. Etter disse står laben med det samme, så måleren viser det teksten sier.
 */
export const ETTERPA = 3;
const FERDIGE = new Set<Action['a']>(['vent', 'titrer', 'les-av']);
const etterpa = (s: Steg): number => { const a = s.handlinger.findLast((x) => x.a !== 'kamera' && x.a !== 'si'); return a && !FERDIGE.has(a.a) ? ETTERPA : 0; };
const vekt = (a: Action) => (LANGE.has(a.a) ? 4 : a.a === 'kamera' || a.a === 'si' ? 0.4 : 1);

/**
 * Kamerastillingen til en kamera-handling. vinkel = [sideveis, høyde] i grader: 0 er rett forfra, positiv sideveis er fra høyre,
 * høyde er over vannrett. avstand er meter fra øyet til blikkpunktet. Utelatt: alt i `mot` får plass i bildet.
 */
export function utsnitt(w: World, k: KameraHandling, v: { fov?: number; aspekt?: number } = {}): { pos: Vec3; mot: Vec3 } {
  const [az, el] = (k.vinkel ?? [10, 13]).map((x) => (x * Math.PI) / 180), lo: Vec3 = [Infinity, Infinity, Infinity], hi: Vec3 = [-Infinity, -Infinity, -Infinity];
  let mot: Vec3, R = 0.15;
  if (typeof k.mot !== 'string' && typeof k.mot[0] === 'number') mot = k.mot as Vec3;
  else {
    for (const id of [k.mot].flat() as ObjId[]) {
      const o = w.objekt(id);
      if (!o) continue;
      const p = w.worldPose(id), H = hoydeAv(o), pr = profilAv(o), r = pr ? Math.max(...pr.outer.map((q) => q[0])) * 0.01 : utstyr(o.type).radius;
      for (const y of [0, H]) for (let i = 0; i < 3; i++) { const x = p.pos[i] + p.opp[i] * y, b = r * Math.sqrt(Math.max(0, 1 - p.opp[i] ** 2)); lo[i] = Math.min(lo[i], x - b); hi[i] = Math.max(hi[i], x + b); }
    }
    if (!Number.isFinite(lo[0])) { lo.fill(-0.3); hi.fill(0.3); }
    mot = lo.map((x, i) => (x + hi[i]) / 2) as Vec3;
    R = Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2;
  }
  const fy = ((v.fov ?? 32) * Math.PI) / 180, fx = 2 * Math.atan(Math.tan(fy / 2) * (v.aspekt ?? 1.6)), d = k.avstand ?? Math.max(0.3, (R / Math.sin(Math.min(fx, fy) / 2)) * 1.08);
  return { mot, pos: [mot[0] + d * Math.sin(az) * Math.cos(el), Math.max(0.03, mot[1] + d * Math.sin(el)), mot[2] + d * Math.cos(az) * Math.cos(el)] };
}

/** Topp og bunn av tingene, på begge sider sett fra kameraet. */
function ytterpunkter(w: World, ca: number, sa: number, ider?: readonly ObjId[]): Vec3[] {
  const P: Vec3[] = [];
  for (const o of w.objects.values()) if (!ider || ider.includes(o.id)) {
    const p = w.worldPose(o.id), pr = profilAv(o), r = pr ? Math.max(...pr.outer.map((q) => q[0])) * 0.01 : Math.min(0.12, utstyr(o.type).radius), H = hoydeAv(o);
    for (const y of [0, H]) for (const s of [-r, r]) P.push([p.pos[0] + p.opp[0] * y + s * ca, p.pos[1] + p.opp[1] * y, p.pos[2] + p.opp[2] * y - s * sa]);
  }
  return P;
}
/** Utsnittet der alt på benken, eller bare det som står i `ider`, får plass i bildet, så nær som mulig. Det som står nærmest kameraet, tar mest plass. */
export function heleBenken(w: World, [az, el]: [number, number], v: { fov: number; aspekt: number }, ider?: readonly ObjId[]): { mot: Vec3; avstand: number } {
  const g = Math.PI / 180, ca = Math.cos(az * g), sa = Math.sin(az * g), ce = Math.cos(el * g), se = Math.sin(el * g), ty = Math.tan((v.fov * g) / 2) * 0.93, tx = ty * v.aspekt;
  // Minst et stykke av selve benken, så ett glass alene ikke fyller hele bildet
  const P: Vec3[] = ider ? [] : [[-0.24, 0, 0.1], [0.24, 0, 0.1], [0, 0.24, 0], [0, -0.02, 0.14]];
  P.push(...ytterpunkter(w, ca, sa, ider));
  let h = -9, vs = -9, o = -9, n = -9;
  for (const [x, y, z] of P) { const f = z * ca + x * sa, X = (x * ca - z * sa) / tx, Y = (y * ce - f * se) / ty, D = f * ce + y * se; h = Math.max(h, X + D); vs = Math.max(vs, D - X); o = Math.max(o, Y + D); n = Math.max(n, D - Y); }
  const mx = ((h - vs) / 2) * tx, my = ((o - n) / 2) * ty;
  return { mot: [mx * ca, my / ce, -mx * sa], avstand: Math.min(2.9, Math.max(ider ? 0.2 : 0.7, Math.max(h + vs, o + n) / 2 - my * Math.tan(el * g) + 0.03)) };
}

/** Snur kameraet mot tingene uten å endre vinkelen. Avstanden er den samme når alt får plass. */
export function siktMot(w: World, ider: readonly ObjId[], u: { pos: Vec3; mot: Vec3 }, v: { fov: number; aspekt: number }): { pos: Vec3; mot: Vec3 } {
  const d = u.pos.map((x, i) => x - u.mot[i]), r = Math.hypot(...d), g = 180 / Math.PI, vinkel: [number, number] = [Math.atan2(d[0], d[2]) * g, Math.asin(klem(d[1] / r, -1, 1)) * g], n = heleBenken(w, vinkel, v, ider);
  return utsnitt(w, { a: 'kamera', mot: n.mot, avstand: Math.max(r, n.avstand), vinkel }, v);
}

/** Det man bør se når en handling begynner eller er ferdig, så visningen ikke fortsetter utenfor bildet. Måleren som legges fra seg, er ikke verdt et blikk, men glasset er det. */
export function blikkfang(w: World, a: Action, fase: 'start' | 'slutt'): ObjId[] {
  if (fase === 'slutt') return (a.a === 'løsne' || a.a === 'plasser') && w.objekt(a.id)?.mix ? [a.id] : [];
  switch (a.a) {
    case 'hell': case 'tilsett': case 'pipetter': return [a.til];
    case 'filtrer': return [a.trakt];
    case 'plasser': case 'test': return [a.i];
    case 'titrer': return [a.byrette];
    case 'koble': return [a.fra, a.til];
    case 'rør': case 'rist': case 'tipp': case 'tenn': case 'les-av': case 'tørk': case 'puss': case 'bøy': case 'luft': case 'merk': case 'løft': return [a.id];
    case 'skyll': return [a.over ?? a.id];
    default: return [];
  }
}
/** Er midten av noe av dette, eller åpningen når det er der det skjer, utenfor den frie delen av bildet eller helt ute ved kanten? */
export function utenforBildet(w: World, ider: readonly ObjId[], u: { pos: Vec3; mot: Vec3 }, v: { fov: number; aspekt: number }, apning = false): boolean {
  const d = u.pos.map((x, i) => x - u.mot[i]), r = Math.hypot(...d), az = Math.atan2(d[0], d[2]), el = Math.asin(klem(d[1] / r, -1, 1)), ca = Math.cos(az), sa = Math.sin(az), ce = Math.cos(el), se = Math.sin(el), ty = Math.tan((v.fov * Math.PI) / 360), tx = ty * v.aspekt;
  return ider.some((id) => { const o = w.objekt(id); if (!o) return false; const p = w.worldPose(id), H = hoydeAv(o) * (apning ? 1 : 0.5), [x, y, z] = p.pos.map((q, i) => q + p.opp[i] * H - u.mot[i]), f = z * ca + x * sa, dyp = r - (f * ce + y * se); return Math.abs(x * ca - z * sa) > dyp * tx * 0.75 || Math.abs(y * ce - f * se) > dyp * ty * 0.9; });
}

export class Runner implements RunnerTjeneste {
  forsok: Forsok | null = null;
  modus: Modus | null = null;
  steg = 0;
  utfort: boolean[] = [];
  spiller = false;
  fart = 1;
  /** Hva kortet viser av steget, og hvor langt man er i «Hva fant vi ut?». Etter det siste funnet kommer svaret. */
  private kort: 'hensikt' | 'steg' | 'slutning' = 'steg';
  private blad = 0;
  /** Den siste handlingen som ikke lot seg gjennomføre. Avspillingen står på pause til man trykker Spill. */
  feil: RunnerFeil | null = null;

  readonly world: World;
  /** Bestemmer hvor kameraet står. Den som tegner, forteller den hvor stor skjermen er. */
  regi: Regi;
  private nr = 0;
  private akt: Activity | null = null;
  /** Nominell tid (ekte sekunder × fart) igjen av det som skal leses, og hvor lenge handlingen har vart. */
  private pauseIgjen = 0;
  private aktTid = 0;
  /** Verdenstid da pausen etter handlingen er over. Til da går laben, også mens eleven begynner å lese. */
  private pauseTil = 0;
  /** «Gjør selv» og etter forsøket: laben står til eleven tar i noe eller går videre. */
  private hviler = false;
  /** Verdenstid da steget begynte. */
  private t0 = 0;
  /** Benken ved starten av hvert steg. */
  private bilder: (string | undefined)[] = [];
  private spolTil: number | null = null;
  /** Vi gjør noe selv; alt annet som skjer, er brukeren. */
  private egen = false;
  private rort = false;
  private oppfyltTid = 0;
  private sistT = 0;
  private lyttere: { [K in keyof RunnerHendelser]?: Set<(x: RunnerHendelser[K]) => void> } = {};
  private meldAv: () => void;

  constructor(world: World) {
    this.world = world; this.regi = new Regi(world);
    this.meldAv = world.on((e) => {
      if (e.type !== 'handling' || e.fase !== 'start' || this.egen || !this.forsok) return;
      this.rort = true; this.hviler = false;
      this.bilder.length = Math.min(this.bilder.length, this.steg + 1); // det som var lagret for senere steg, stemmer ikke lenger
    });
  }
  /** Slutt å lytte på verden. */
  frigjor(): void { this.meldAv(); this.lyttere = {}; }

  on<K extends keyof RunnerHendelser>(hva: K, f: (x: RunnerHendelser[K]) => void): () => void {
    const s = ((this.lyttere[hva] as Set<(x: RunnerHendelser[K]) => void> | undefined) ??= new Set() as never) as Set<(x: RunnerHendelser[K]) => void>;
    s.add(f);
    return () => { s.delete(f); };
  }
  private send<K extends keyof RunnerHendelser>(hva: K, x: RunnerHendelser[K]): void { for (const f of [...(this.lyttere[hva] ?? [])] as ((x: RunnerHendelser[K]) => void)[]) f(x); }

  // -------------------------------------------------------------- avlesning

  /** Forsøket spoles fram til et senere steg akkurat nå. */
  get spoler(): boolean { return this.spolTil !== null; }
  /** Steget det spoles til. */
  get spolMal(): number { return this.spolTil ?? this.steg; }
  get ferdig(): boolean { return !!this.forsok && this.modus !== null && this.steg >= this.forsok.steg.length; }
  /** Skal rommet være mørkt nå? Gjelder bare når forsøket vises. Ellers slukker brukeren selv. */
  get morkt(): boolean { const m = this.modus === 'demo' ? this.gjeldende?.mørkt : undefined; return m === true || (typeof m === 'number' && (this.nr >= m || !!this.utfort[this.steg])); }
  get kortside(): Kortside { const n = this.forsok?.oppsummering?.length; return !this.ferdig ? this.kort : !n ? 'steg' : this.blad < n ? 'funn' : 'svar'; }
  get funn(): number { return this.blad; }
  private get gjeldende(): Steg | undefined { return this.forsok?.steg[this.steg]; }
  /** 0..1 i gjeldende steg. */
  get framdrift(): number {
    const s = this.gjeldende;
    if (!s) return this.ferdig ? 1 : 0;
    if (this.utfort[this.steg] && !this.akt && this.nr >= s.handlinger.length) return 1 - 0.15 * this.uleste;
    let gjort = 0, sum = 0;
    s.handlinger.forEach((a, i) => { const v = vekt(a); sum += v; if (i < this.nr) gjort += v * (i === this.nr - 1 && this.akt && !this.akt.ferdig ? this.akt.p : 1); });
    return sum > 0 ? (gjort / sum) * (s.observer ? 0.85 : 1) : 0;
  }
  /** Simulerte sekunder per ekte sekund akkurat nå. */
  get faktor(): number {
    if (this.modus === null || this.feil) return 1;
    if (this.spolTil !== null || this.kort === 'hensikt') return 0; // ingenting skjer på benken før hensikten er lest
    const eget = this.world.activities.some((x) => x !== this.akt) ? 1 : 0; // det brukeren selv setter i gang, blir gjort også når laben står
    if (this.modus === 'demo' && !this.ferdig && !this.spiller) return eget;
    if (this.akt || this.world.t < this.pauseTil - 1e-9) return Math.min(MAKS_FAKTOR, this.f * this.raffing());
    return (this.ferdig || !this.spiller) && !this.hviler ? 1 : eget;
  }
  /** Laben venter på den som leser. Ingenting brukes opp, men flammer, bobler og bølger skal tegnes videre, så det ikke ser ut som om bildet har hengt seg opp. */
  get venter(): boolean { return this.modus !== null && !this.feil && this.spolTil === null && (this.spiller || this.hviler) && this.faktor === 0; }
  private get f(): number { return this.modus === 'veiledet' ? 1 : this.fart; }

  /** Tiden går fortere mens man bare venter. */
  private raffing(): number {
    const a = this.akt?.action, t = this.aktTid;
    if (!a || this.akt!.ferdig) return 1;
    if (a.a === 'vent') {
      if (a.fart !== undefined) return 1 + (Math.max(1, a.fart) - 1) * Math.min(1, t / 0.8);
      const s = a.s ?? (a.til?.t === 'tid' ? a.til.s : undefined);
      return s !== undefined ? Math.max(1, s / 6) : klem(2 ** ((t - 1.5) / 1.5), 1, 60);
    }
    if (a.a === 'titrer') return this.akt!.data.fase === 'raskt' ? 1 + 1.5 * klem((t - 3) / 2, 0, 1) : 1;
    if (a.a === 'filtrer') return 1 + 7 * klem((t - 5) / 4, 0, 1);
    return 1;
  }

  // -------------------------------------------------------------- styring

  /** Rydder benken og setter alt på plass på et øyeblikk. */
  settOpp(f: Forsok): void {
    this.nullstill();
    this.forsok = f;
    this.utfort = f.steg.map(() => false);
    const w = this.world;
    this.egen = true;
    w.clear();
    let kamera = false;
    f.oppsett.forEach((a, nr) => {
      if (a.a === 'si') return;
      const x = w.do(a, { straks: true });
      if (x.avbrutt) this.meldFeil({ steg: -1, nr, action: a, grunn: x.avbrutt });
      else if (a.a === 'kamera') { kamera = true; this.send('bilde', this.regi.kamera(a)); }
    });
    this.egen = false;
    if (!kamera) { const mot = this.altPaBenken(); if (mot.length) this.send('bilde', this.regi.kamera({ a: 'kamera', mot })); }
    this.feil = null; // meldt; forsøket kan likevel prøves
    this.sistT = w.t;
    this.bilder = [w.serialize()];
  }
  start(f: Forsok, modus: Modus): void {
    this.settOpp(f);
    this.modus = modus;
    this.spiller = modus === 'demo';
    this.begynnSteg(0);
    if (modus === 'demo' && f.hensikt.trim()) { this.kort = 'hensikt'; this.pauseIgjen = lesetid(hensiktstekst(f)) + 0.6; }
  }
  spill(): void {
    if (this.modus === null || (this.ferdig && this.kortside !== 'funn')) return;
    if (this.modus === 'veiledet' && !this.akt && this.nr === 0) { this.visSteg(); return; }
    this.feil = null;
    this.spiller = true;
  }
  pause(): void { this.spiller = false; }

  /** Bakover og framover går først gjennom sidene på kortet: hensikten før første steg, og funnene etter det siste. */
  neste(): void {
    if (this.modus === null || this.spolTil !== null) return;
    if (this.ferdig) { this.bla(1); return; }
    if (this.kort === 'hensikt') { this.kort = 'steg'; this.pauseIgjen = this.stegpause(); return; }
    const s = this.gjeldende!;
    if (this.modus === 'veiledet') {
      if (this.akt) this.slippAkt();
      if (!s.ferdig) this.settUtfort();
      this.hvilUt(); this.videre();
    } else if (this.utfort[this.steg] && !this.akt) { this.hvilUt(); this.videre(); }
    else this.gaTil(this.steg + 1);
  }
  forrige(): void { if (this.modus === null) return; if (this.ferdig && this.blad > 0) this.bla(-1); else if (this.steg > 0) this.gaTil(this.steg - 1); }
  /** «Hva betyr det?» når eleven gjør forsøket selv og steget er utført. */
  visSlutning(): void { if (!this.ferdig && this.utfort[this.steg] && this.gjeldende!.slutning) { this.kort = 'slutning'; this.hviler = true; } }
  private bla(d: number): void {
    const o = this.forsok!.oppsummering; if (!o?.length) return;
    this.blad = klem(this.blad + d, 0, o.length); this.pauseIgjen = this.funntid();
    if (this.blad === o.length) this.spiller = false;
  }
  private funntid(): number { const x = this.forsok?.oppsummering?.[this.blad]; return x ? lesetid(x.funn) + slutningstid(x.slutning) : 0; }
  /**
   * Hopp til et steg. Bakover (og framover, når steget er vist før) hentes benken fram slik den var. Ellers spoles det dit,
   * litt i hvert kall av step(), så bildet ikke fryser.
   */
  gaTil(n: number): void {
    const f = this.forsok;
    if (!f || this.modus === null) return;
    const mal = klem(Math.round(n), 0, f.steg.length);
    this.feil = null; this.spolTil = null; if (this.kort === 'hensikt') { this.kort = 'steg'; this.pauseIgjen = this.stegpause(); }
    let fra = mal;
    while (fra > 0 && this.bilder[fra] === undefined) fra--;
    // Står vi nærmere målet enn det lagrede bildet, spoles det videre herfra.
    if (mal <= this.steg || fra > this.steg) this.gjenopprett(fra);
    else if (this.modus === 'veiledet' && this.rort && !this.utfort[this.steg]) this.gjenopprett(this.steg);
    if (this.steg >= mal) { this.visKamera(); return; }
    this.spolTil = mal;
  }
  /** Gjør ferdig spolingen nå, uten hensyn til bildet (tester og verktøy). */
  spolFerdig(): void { while (this.spolTil !== null) this.spolLitt(Infinity); }

  /** Utfør steget for brukeren. Har hun allerede begynt på det, settes benken først tilbake til starten av steget. */
  visSteg(): void {
    if (this.modus === null || this.ferdig || this.spolTil !== null) return;
    if (this.akt && !this.akt.ferdig && this.spiller) return;
    if (this.rort || this.nr > 0) this.gjenopprett(this.steg);
    this.feil = null; this.hviler = false;
    this.pauseIgjen = 0.3;
    this.spiller = true;
  }
  /** Avslutt. Glasset står igjen på benken. */
  stopp(): void { this.slippAkt(); this.nullstill(); }

  private nullstill(): void {
    this.forsok = null; this.modus = null; this.steg = 0; this.utfort = []; this.spiller = false; this.feil = null;
    this.akt = null; this.nr = 0; this.kort = 'steg'; this.blad = 0; this.pauseIgjen = 0; this.pauseTil = 0; this.hviler = false; this.bilder = []; this.spolTil = null; this.rort = false; this.oppfyltTid = 0;
  }
  private slippAkt(): void {
    const a = this.akt;
    this.akt = null;
    if (a && !a.ferdig) { this.egen = true; this.world.avbryt(a, 'Visningen er stoppet.'); this.egen = false; }
  }

  // -------------------------------------------------------------- tid

  /** Driv avspillingen dt ekte sekunder. Gir faktoren verden skal gå med fram til neste kall. */
  step(dt: number): number {
    if (this.modus === null || !this.forsok) return 1;
    if (this.world.t < this.sistT - 1e-6) { this.nullstill(); return 1; } // benken er ryddet eller hentet fra lager av noen andre
    this.sistT = this.world.t;
    if (this.spolTil !== null) { this.spolLitt(12); return 0; }
    this.framover(dt * this.f);
    if (this.modus === 'veiledet') this.sjekkFerdig(dt);
    return this.faktor;
  }
  /** Som step(), men driver verden selv og stopper presist når ventingen er over. Returnerer simulert tid. */
  kjor(dt: number, v: { fart?: number; budsjettMs?: number } = {}): number {
    const w = this.world, start = w.t, a0 = this.akt, slutt = performance.now() + (v.budsjettMs ?? 14);
    let igjen = dt * this.step(dt) * (v.fart ?? 1);
    const a = this.akt ?? a0;
    while (igjen > 1e-9) {
      const p = this.akt ? 0 : this.pauseTil - w.t, h = Math.min(HAKK, igjen, p > 1e-9 ? p : HAKK);
      w.step(h); igjen -= h;
      if ((a && a === this.akt && a.ferdig) || (p > 1e-9 && p <= h + 1e-9) || performance.now() > slutt) break;
    }
    this.sistT = w.t;
    return w.t - start;
  }

  private spolLitt(ms: number): void {
    const slutt = performance.now() + ms, w = this.world;
    while (this.spolTil !== null) {
      if (this.steg >= this.spolTil || this.feil) {
        this.spolTil = null;
        this.visKamera();
        return;
      }
      if (this.utfort[this.steg] && !this.akt && this.modus === 'veiledet') { this.hvilUt(); this.videre(); continue; }
      const spilte = this.spiller;
      this.spiller = true; this.pauseIgjen = 0; // ingen leser mens det spoles, og laben står likevel da
      this.framover(HAKK);
      this.spiller = spilte && !this.feil && !this.ferdig;
      if (this.spolTil !== null && this.steg < this.spolTil) { if (this.akt) w.step(HAKK); else this.hvilUt(HAKK); }
      this.sistT = w.t;
      if (performance.now() > slutt) return;
    }
  }

  /** Lar laben gå ut pausen etter handlingen, eller høyst `maks` sekunder av den. */
  private hvilUt(maks = Infinity): void {
    const w = this.world, til = Math.min(this.pauseTil, w.t + maks);
    while (til - w.t > 1e-9) w.step(Math.min(HAKK, til - w.t));
    this.sistT = w.t;
  }
  private framover(dt: number): void {
    if (!this.spiller) return;
    if (this.ferdig) { this.pauseIgjen -= dt; if (this.pauseIgjen <= 1e-9) this.bla(1); return; }
    const s = this.gjeldende!;
    if (this.akt) {
      this.aktTid += dt;
      if (this.aktTid > this.blikket) { this.blikket += 0.5; const x = this.akt; this.vis(() => this.regi.underveis(x)); }
      if (!this.akt.ferdig) return;
      this.avsluttHandling(this.akt);
      if (!this.spiller) return;
    }
    this.pauseIgjen -= dt;
    if (this.pauseIgjen > 1e-9 || this.world.t < this.pauseTil - 1e-9) return;
    if (this.kort === 'hensikt') { this.kort = 'steg'; this.pauseIgjen = this.stegpause(); return; }
    if (this.nr < s.handlinger.length) { this.utforHandling(s.handlinger[this.nr], s.handlinger[this.nr + 1]); return; }
    if (!this.utfort[this.steg]) {
      this.settUtfort(); this.vis(() => this.regi.stegslutt(s)); this.pauseTil = this.world.t + etterpa(s);
      this.pauseIgjen = this.modus === 'demo' ? (s.observer ? this.observertid(s) : 0.6) : 0;
      if (this.modus === 'veiledet') { this.spiller = false; this.hviler = true; }
      return;
    }
    if (this.modus === 'demo' && s.slutning && this.kort === 'steg') { this.kort = 'slutning'; this.pauseIgjen = slutningstid(s.slutning); return; }
    if (this.modus === 'demo' || this.spolTil !== null) this.videre(); else this.spiller = false;
  }
  /** Hvor mye av observasjonen og slutningen som gjenstår å lese, 0..1. */
  private get uleste(): number {
    const s = this.gjeldende!, slutning = this.modus === 'demo' && s.slutning ? slutningstid(s.slutning) : 0, hele = (s.observer ? this.observertid(s) : 0) + slutning;
    return hele ? klem((Math.max(0, this.pauseIgjen) + (this.kort === 'steg' ? slutning : 0)) / hele, 0, 1) : 0;
  }
  private observertid(s: Steg): number { return lesetid(s.observer!) + (s.slutning ? TENKEPAUSE : 0); }
  /** Tid til å begynne å lese steget før det skjer noe. */
  private stegpause(): number { const s = this.gjeldende; return s ? klem(lesetid(s.tekst) * 0.45, 1.2, 4) : 0; }
  private utforHandling(a: Action, neste?: Action): void {
    const nr = this.nr++;
    if (a.a === 'si') {
      const s = lesetid(a.tekst);
      if (this.spolTil === null) this.send('si', { tekst: a.tekst, s });
      this.pauseIgjen = neste && LANGE.has(neste.a) ? 0.8 : s; // teksten kan leses mens man venter
      return;
    }
    this.egen = true;
    const x = this.world.do(a);
    this.egen = false;
    this.akt = x; this.aktTid = 0; this.blikket = 1;
    this.send('handling', { steg: this.steg, nr, activity: x, fase: 'start' });
    const flyttet = !x.avbrutt && this.vis(() => (a.a === 'kamera' ? this.regi.kamera(a, this.gjeldende!.handlinger.slice(nr + 1)) : this.regi.start(x)));
    if (x.ferdig) this.avsluttHandling(x);
    // Den som må flytte blikket, trenger litt tid: til å lese av måleren, eller til å se det kameraet nettopp viste, før det drar videre.
    if (flyttet && (a.a === 'les-av' || (a.a === 'kamera' && this.forlates(nr + 1)))) this.pauseIgjen = Math.max(this.pauseIgjen, 2.2);
  }
  /** Sender et nytt bilde når regissøren har et. Mens det spoles, står kameraet stille. */
  private vis(f: () => Bilde | null): boolean { const b = this.spolTil === null ? f() : null; if (b) this.send('bilde', b); return !!b; }
  /** Skjer det neste utenfor bildet? */
  private forlates(nr: number): boolean { const a = this.gjeldende!.handlinger.slice(nr).find((x) => x.a !== 'si'), D = a && a.a !== 'kamera' ? fokus(this.world, { action: a, data: {} } as unknown as Activity) : [], b = this.regi.bilde; return a?.a === 'kamera' || (!!b && D.length > 0 && !dom(this.world, D, b, this.regi.skjerm).ok); }
  /** Når det neste ses etter hvor redskapet er. */
  private blikket = 1;
  private avsluttHandling(x: Activity): void {
    this.akt = null;
    this.pauseIgjen = 0; this.pauseTil = this.world.t + (PAUSE[x.action.a] ?? 0.5);
    if (!x.avbrutt) this.vis(() => this.regi.slutt(x));
    this.send('handling', { steg: this.steg, nr: this.nr - 1, activity: x, fase: 'slutt' });
    if (x.avbrutt) this.meldFeil({ steg: this.steg, nr: this.nr - 1, action: x.action, grunn: x.avbrutt });
  }
  private meldFeil(f: RunnerFeil): void {
    this.feil = f;
    this.spiller = false;
    console.error(`Forsøket «${this.forsok?.id}», ${f.steg < 0 ? 'oppsettet' : `steg ${f.steg + 1}`}, handling ${f.nr + 1} (${f.action.a}): ${f.grunn}`);
    this.send('feil', f);
  }

  // -------------------------------------------------------------- steg

  private settUtfort(): void { if (!this.utfort[this.steg]) { this.utfort[this.steg] = true; this.send('utfort', { steg: this.steg, forsok: this.forsok! }); } }
  private videre(): void { this.begynnSteg(this.steg + 1); }
  private begynnSteg(n: number): void {
    const f = this.forsok!, w = this.world, s = f.steg[n];
    this.steg = n; this.nr = 0; this.kort = 'steg'; this.blad = 0; this.akt = null; this.rort = false; this.oppfyltTid = 0; this.t0 = this.pauseTil = w.t; this.hviler = !s; this.glemPass();
    this.bilder[n] = w.serialize();
    this.pauseIgjen = s ? this.stegpause() : this.funntid();
    this.send('steg', { steg: n, forsok: f });
    if (!s) { this.spiller &&= this.modus === 'demo' && !!f.oppsummering?.length; this.send('ferdig', { forsok: f, modus: this.modus! }); }
    else if (this.modus === 'veiledet' && this.spolTil === null) this.visKamera();
  }
  private gjenopprett(n: number): void {
    const f = this.forsok!, w = this.world, fram = n > this.steg;
    this.akt = null;
    this.egen = true;
    w.restore(this.bilder[n]!);
    this.egen = false;
    this.sistT = this.t0 = this.pauseTil = w.t;
    this.steg = n; this.nr = 0; this.kort = 'steg'; this.blad = 0; this.rort = false; this.oppfyltTid = 0; this.glemPass(); this.hviler = !this.gjeldende; this.pauseIgjen = this.gjeldende ? this.stegpause() : this.funntid();
    this.utfort = f.steg.map((_, i) => i < n && (fram || this.utfort[i]));
    this.send('steg', { steg: n, forsok: f });
  }
  /** Utsnittet som hører til gjeldende steg: stegets eget i veiledet modus, ellers det siste som ble brukt. */
  private visKamera(): void {
    const f = this.forsok!, w = this.world;
    const finnes = (k: KameraHandling) => (typeof k.mot === 'string' ? [k.mot] : k.mot.filter((x): x is ObjId => typeof x === 'string')).every((id) => w.objekt(id));
    const siste = (l: Action[]) => l.filter((a): a is KameraHandling => a.a === 'kamera' && finnes(a));
    const her = this.modus === 'veiledet' ? siste(this.gjeldende?.handlinger ?? [])[0] : undefined;
    const k = her ?? siste([...f.oppsett, ...f.steg.slice(0, this.steg).flatMap((s) => s.handlinger)]).at(-1);
    this.send('bilde', this.regi.kamera(k ?? { a: 'kamera', mot: this.altPaBenken() }, her ? this.gjeldende!.handlinger.slice(this.gjeldende!.handlinger.indexOf(her) + 1) : []));
  }
  private altPaBenken(): ObjId[] { return [...this.world.objects.values()].filter((o) => !o.parent).map((o) => o.id); }

  /** Sier fra om en vanlig feil, og om at omslaget i en titrering er passert. Det må ha vart litt, så ikke en skvett som blander seg inn, teller. */
  private passPa(s: Steg, dt: number): void {
    const w = this.world; if (!this.rort) return;
    (s.pass ?? []).forEach((p, i) => { if (this.sagt.has(i)) return; const t = w.test(p.naar, this.t0) ? (this.passTid.get(i) ?? 0) + dt : 0; this.passTid.set(i, t); if (t > 1) { this.sagt.add(i); w.melding('advarsel', p.tekst, condObjekter(p.naar)[0]); } });
    const a = s.handlinger.findLast((x) => x.a === 'titrer'), kolbe = a?.a === 'titrer' ? condObjekter(a.til)[0] : undefined; if (a?.a !== 'titrer' || !kolbe || !w.objekt(kolbe)?.mix || w.objekt(kolbe)!.parent?.id !== a.byrette || this.sagt.has(-1)) return;
    this.sideTid -= dt; if (this.sideTid > 0) return; this.sideTid = 0.5;
    this.fraFarge ??= startfarge(w, a.til, w.krevBeholder(kolbe));
    const na = omslagsside(w, a.til, kolbe, this.fraFarge);
    if (na !== 0 && this.side !== 0 && na !== this.side && !w.test(a.til, this.t0)) { if (++this.passert >= 4) { this.sagt.add(-1); w.melding('advarsel', 'Omslaget er passert, så det er tilsatt for mye. Regn dette som en prøvetitrering: Nå vet du omtrent hvor omslaget kommer. Gå til forrige steg, eller ta en ny porsjon, og gå dråpe for dråpe på slutten.', kolbe); } }
    else { this.passert = 0; if (na !== 0) this.side = na; }
  }
  private sagt = new Set<number>(); private passTid = new Map<number, number>(); private side = 0; private passert = 0; private sideTid = 0; private fraFarge: SettFarge | null = null;
  private glemPass(): void { this.sagt.clear(); this.passTid.clear(); this.side = 0; this.passert = 0; this.sideTid = 0; this.fraFarge = null; }

  /** Haker av steget når det brukeren gjør, oppfyller betingelsen. Den må holde litt, så ikke et kort utslag teller. */
  private sjekkFerdig(dt: number): void {
    const s = this.gjeldende;
    if (!s || this.utfort[this.steg] || this.spiller) return;
    this.passPa(s, dt);
    if (!s.ferdig) return;
    if (this.world.activities.length || !this.world.test(s.ferdig, this.t0)) { this.oppfyltTid = 0; return; }
    this.oppfyltTid += dt;
    if (this.oppfyltTid >= 0.4) this.settUtfort();
  }
}
