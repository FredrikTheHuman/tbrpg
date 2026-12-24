/**
 * Hvor lenge det er igjen til laben åpnes. Alt her får tida inn (sekunder) og vet ikke noe om siden, så det kan prøves med oppdiktede tidsserier.
 *
 *   Anslag      regner ut resten av tida ut fra det som er målt på denne maskinen, og det nettleseren husker fra forrige gang
 *   Nedtelling  gjør anslaget til et tall som går jevnt nedover, og til lengden på streken
 *   setninger   sier det med ord
 */
export type Del = 'hent' | 'bygg' | 'program' | 'tegn';
export type Tider = Record<Del, number> & { /** Den delen av programtida som kom etter at rommet var satt sammen. */ sene?: number };

/** Sekunder på en vanlig bærbar. Brukes til forholdet mellom delene, og vises aldri som tall før noe er målt. */
const VANLIG: Tider = { hent: 4, bygg: 1.5, program: 12, tegn: 2 };
/** Uten skjermkort er det tegningen som koster, både av lyset i rommet og av det første bildet. */
const PROGRAMVARE: Tider = { hent: 10, bygg: 35, program: 4, tegn: 45 };
/** Så stor del av programmene kan ikke lages før rommet er satt sammen. */
const SENE = 0.5;
const klem = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

interface Tilstand { andel: number; /** Sekunder det er arbeidet med dette. */ brukt: number; igang: boolean }

export class Anslag {
  private d: Record<Del, Tilstand> = { hent: ny(), bygg: ny(), program: ny(), tegn: ny() }; private t = 0; /** Sist noe ble gjort. */ private framgang = 0; /** Programtida da rommet var satt sammen. */ private forRom = 0;
  /** sist: tidene fra forrige gang på samme maskin. sikker: samme utgave av laben som også da var åpnet før, så tallene kan vises med en gang. */
  constructor(o: { programvare?: boolean; sist?: Tider | null; sikker?: boolean } = {}) { this.o = { ...o }; }
  private o: { programvare?: boolean; sist?: Tider | null; sikker?: boolean };
  set programvare(p: boolean) { this.o.programvare = p; }

  /** Andelen av en del som er gjort, 0–1, etter tid og ikke antall. igang = false når den må vente på noe annet. */
  meld(del: Del, andel: number, t: number, igang = andel < 1) { this.klokke(t); const d = this.d[del], n = klem(andel, 0, 1); if (n > d.andel + 1e-3 || (igang && !d.igang)) this.framgang = this.t; if (del === 'bygg' && n === 1 && d.andel < 1) this.forRom = this.d.program.brukt; d.andel = Math.max(d.andel, n); d.igang = igang && d.andel < 1; }
  private klokke(t: number) { const dt = Math.max(0, t - this.t); this.t = Math.max(t, this.t); for (const d of Object.values(this.d)) if (d.igang) d.brukt += dt; }
  /** Hvor lang tid hver del har tatt. Lagres til neste gang. */
  get tider(): Tider { return { hent: this.d.hent.brukt, bygg: this.d.bygg.brukt, program: this.d.program.brukt, tegn: this.d.tegn.brukt, sene: this.d.program.brukt - this.forRom }; }

  /** Hele tida en del kommer til å ta. */
  private hele(del: Del): number {
    const d = this.d[del], grunn = this.o.sist ?? (this.o.programvare ? PROGRAMVARE : VANLIG); let v = grunn[del];
    if (del === 'tegn') { const f: Del = this.o.programvare ? 'bygg' : 'program'; if (this.d[f].andel > 0.1) v *= klem(this.hele(f) / Math.max(0.05, grunn[f]), 0.1, 20); } // et skjermkort som er tregt med det ene, er tregt med det andre
    return d.andel < 0.02 ? Math.max(v, d.brukt * 1.3) : (d.brukt + 0.15 * v) / (d.andel + 0.15);
  }
  private igjen(del: Del) { return (1 - this.d[del].andel) * this.hele(del); }

  /** Sekunder igjen, og om det er målt nok til å si tallet høyt. */
  rest(t: number): { sek: number; sikker: boolean } {
    this.klokke(t); const { hent, program, tegn } = this.d, filer = this.igjen('hent') + this.igjen('bygg'), p = this.igjen('program');
    // Har ingenting skjedd på lenge, er noe i veien. Da er det lengre igjen enn det som er målt til nå, tilsier.
    const stille = Math.max(0, t - this.framgang - Math.max(4, 0.35 * this.hele('program'), 0.25 * this.hele('tegn')));
    const sist = this.o.sist, sene = sist?.sene !== undefined && sist.program > 0 ? sist.sene / sist.program : SENE;
    const sek = Math.max(filer + Math.min(p, sene * this.hele('program')), p) + this.igjen('tegn') + stille;
    const maalt = this.o.programvare ? this.d.bygg.andel === 1 || tegn.andel > 0.04 : (hent.andel >= 0.6 || (hent.andel >= 0.25 && hent.brukt > 3)) && ((program.andel >= 0.12 && program.brukt >= 1) || tegn.andel > 0);
    return { sek, sikker: maalt || !!(this.o.sikker && this.o.sist) };
  }
}
const ny = (): Tilstand => ({ andel: 0, brukt: 0, igang: false });

/** Omtrent hvor mange sekunder hver fil tar å hente og pakke ut. Lyskartene er det meste av arbeidet. */
const FILVEKT: [RegExp, number][] = [[/rom-lys-dag/, 2], [/rom-omgivelse-dag/, 1.5], [/rom\.glb/, 1.2], [/utstyr\.glb/, 0.8], [/-morkt\.exr/, 0.6], [/rom-benk-dag\.exr/, 0.35], [/^blob:/, 0.02]];
export const filvekt = (url: string): number => FILVEKT.find(([r]) => r.test(url))?.[1] ?? 0.08;
/** Alle filene det første bildet trenger. */
export const FILER = 9.7;

/** Andelen av programmene som er laget. De som er i arbeid nå, regnes som halvferdige, ellers hopper anslaget hver gang et stort program blir ferdig. Er nesten ingen ferdige, sier de i arbeid heller ingenting. */
export function programandel(L: { vekt: number; ferdig: boolean }[], ventet: number, traader = 4): number {
  let gjort = 0, halvt = 0, sum = 0, n = 0; for (const p of L) { sum += p.vekt; if (p.ferdig) gjort += p.vekt; else if (n++ < traader) halvt += p.vekt * 0.5; }
  return sum ? (gjort + Math.min(halvt, gjort)) / Math.max(sum, ventet) : 0;
}

export interface Visning { /** Lengden på streken, 0–1. */ andel: number; /** Rundet tall, eller null når det ikke er noe å bygge på. */ sekunder: number | null; tilstand: 'ukjent' | 'teller' | 'snart' | 'overtid'; /** Tallet er satt opp én gang. */ forsinket: boolean; /** Uavrundet, til å la streken gli videre mens siden er opptatt. */ rest: number }

/** Over et halvt minutt rundes det til 10 sekunder, ellers til 5. */
export const rund = (s: number) => (s > 100 ? Math.ceil(s / 60) * 60 : s > 30 ? Math.ceil(s / 10) * 10 : Math.ceil(s / 5) * 5);

/** Lengre går ikke streken før det er målt nok til å vite noe om resten. */
export const UVISST = 0.6;

export class Nedtelling {
  /** Sekundene det telles ned fra, uavrundet. */ private D = 0; private t = 0; private p = 0; private vist = Infinity; private teller = false; private hoppet = false; private over = false; private bak = 0; private tom = 0;
  /** t: sekunder siden siden ble åpnet. rest: sekunder igjen etter anslaget. sikker: tallet kan vises. */
  gi(t: number, rest: number, sikker: boolean): Visning {
    const dt = Math.max(0, t - this.t), kort = Math.min(dt, 1); this.t = t; rest = Math.max(0, rest); // kort: mens siden er opptatt med å sette sammen rommet, ser ingen på tallet
    if (!this.teller) { this.D = rest; if (sikker) { this.teller = true; this.D = rest * 1.15 + 1; } } // heller litt for langt enn litt for kort
    else {
      // Klokka går litt fortere eller saktere til den stemmer med anslaget. Er den langt bak en stund, settes tallet opp, men bare én gang.
      this.bak = rest > this.D * 1.4 + 3.5 ? this.bak + kort : 0;
      if (this.bak > 2 && !this.over) { if (this.hoppet) this.over = true; else { this.hoppet = true; this.D = rest * 1.25; this.vist = Infinity; } this.bak = 0; }
      else this.D = Math.max(0, this.D - dt * klem(this.D / Math.max(0.5, rest), 0.4, 2.2));
      this.tom = this.D < 5 ? this.tom + kort : 0; if (this.tom > 9 && rest > 1) this.over = true;
    }
    if (this.teller) this.vist = Math.min(this.vist, rund(this.D));
    // Så stor del av tida er gått. Streken går aldri tilbake; er den kommet for langt, siger den videre mens tida tar den igjen. Hoppet når det første tallet kommer, tas over et par sekunder.
    const igjen = Math.max(this.D, rest * 0.7); const tak = this.teller ? 0.985 : UVISST; const mot = Math.min(tak, t / Math.max(0.1, t + igjen)); this.p += Math.max((tak - this.p) * Math.min(0.5, 0.008 * dt), (mot - this.p) * Math.min(1, dt * 1.5));
    const tilstand = !this.teller ? 'ukjent' : this.over || (this.hoppet && this.D < 5 && rest > this.D + 2) ? 'overtid' : this.D < 5 ? 'snart' : 'teller';
    return { andel: this.p, sekunder: tilstand === 'teller' ? this.vist : null, tilstand, forsinket: this.hoppet, rest: Math.max(1, igjen) };
  }
}

export interface Omstendigheter { /** Laben er ikke åpnet i denne nettleseren før. */ forste: boolean; /** Nettleseren husker til neste gang. */ husker: boolean; /** Prosessoren tegner. */ programvare: boolean }
const iOrd = (s: number) => (s >= 120 ? `Omtrent ${s / 60} minutter igjen` : s === 60 ? 'Omtrent ett minutt igjen' : `Omtrent ${s} sekunder igjen`);
/** Setningen under streken, og en linje til når den er sann. */
export function setninger(hva: string, v: Visning, o: Omstendigheter): { hoved: string; ekstra: string } {
  const tid = v.tilstand === 'teller' ? iOrd(v.sekunder!) : v.tilstand === 'snart' ? 'Snart klar' : v.tilstand === 'overtid' ? 'Vent litt til' : o.programvare ? 'Det kan ta flere minutter' : o.forste ? 'Dette kan ta opptil et minutt første gang' : '';
  const hoved = (v.tilstand === 'teller' && v.forsinket) || v.tilstand === 'overtid' ? 'Det tar lengre tid enn ventet' : hva;
  return { hoved: `${hoved}.${tid ? ` ${tid}.` : ''}`, ekstra: o.programvare ? 'Laben får ikke brukt skjermkortet på denne maskinen. Da går alt mye saktere.' : o.forste && o.husker && v.tilstand !== 'ukjent' ? 'Første gang tar lengst. Neste gang går det raskere.' : '' };
}
