/**
 * Holder bildet flytende ved å gå opp og ned i en fast stige av (nivå, oppløsning).
 *
 * Nettleseren viser bilder i takt med skjermen, så bildetiden sier bare om vi rekker det, ikke hvor god tid vi har. Kan
 * skjermkortet måle seg selv (EXT_disjoint_timer_query_webgl2), brukes den tiden. Ellers prøves et trinn opp når det har gått
 * glatt en stund. Går ikke det, blir det firedobbelt så lenge til neste forsøk, så bildet ikke skifter fram og tilbake.
 *
 * Hjelper det ikke å gå ned, er det prosessoren eller en strømsparegrense som bestemmer. Da går vi tilbake og godtar takten.
 */
import { NIVAER, type Kvalitetsniva } from './quality.ts';

export interface Trinn { niva: Kvalitetsniva; skala: number; kost: number }
const SKALA = [0.55, 0.68, 0.84, 1];
const lag = (n: Kvalitetsniva, skala: readonly number[]): Trinn[] => skala.map((s) => ({ niva: n, skala: s, kost: NIVAER[n].kost * (0.12 + 0.88 * s * s) }));
/** Stigen for et fast nivå: bare oppløsningen endres. */
export const fastStige = (n: Kvalitetsniva): Trinn[] => lag(n, SKALA);
/** Stigen for «auto». Oppløsningen ofres litt før nivået, og nabotrinn ligger nær hverandre i kostnad. */
export const autoStige = (): Trinn[] => [...lag('enklest', [0.55, 0.75, 1]), ...lag('lav', [0.75, 1]), ...lag('middels', [0.75, 0.87, 1]), ...lag('høy', [0.75, 0.87, 1])];

const VINDU = 40, MAAL = 1000 / 60;
const snitt = (L: number[]) => L.reduce((a, b) => a + b, 0) / L.length;

export class Regulator {
  /** Bilder per sekund i det siste vinduet. */
  fps = 60;
  private bilder: number[] = []; private gpu: number[] = []; private hopp = 12; private hoppet = 0; private lange = 0; private glatt = 0; private t = 0;
  private vent: number[]; private forsok: { fra: number; vinduer: number } | null = null; private ned: { fra: number; ms: number } | null = null;
  /** Bildetiden vi godtar. Settes opp når det ikke er skjermkortet som bremser. */
  private tak = MAAL; private takTil = 0;
  constructor(readonly stige: Trinn[], public i: number) { this.vent = stige.map(() => 5000); }
  get trinn() { return this.stige[this.i]; }

  /** Et opphold (bildet sto stille, fanen var skjult): det neste bildet sier ikke noe om farten. */
  avbrudd() { this.hopp = Math.max(this.hopp, 2); }

  /** ms siden forrige bilde og eventuelt tiden skjermkortet brukte. Gir sann når trinnet er byttet. */
  bilde(ms: number, gpu?: number): boolean {
    if (gpu !== undefined && gpu > 0) { this.gpu.push(gpu); if (this.gpu.length > 24) this.gpu.shift(); }
    if (this.hopp > 0) { this.hopp--; if ((this.hoppet += ms) > 600) this.hopp = Math.min(this.hopp, 1); if (!this.hopp) this.hoppet = 0; return false; }
    if (!(ms > 0)) return false;
    if (ms > 1000) { if (++this.lange < 3) return false; ms = 1000; } else this.lange = 0; // ett langt opphold er noe annet enn en treg maskin
    this.t += ms; this.bilder.push(ms); const n = this.bilder.length, sum = this.bilder.reduce((a, b) => a + b, 0);
    // Går det svært tregt, ventes det ikke på et helt vindu.
    if (n < VINDU && !(n >= 6 && sum > 900)) return false;
    const L = [...this.bilder].sort((a, b) => a - b), k = Math.max(1, Math.round(n * 0.05)), T = snitt(L.slice(0, n - k)); this.bilder = []; this.fps = 1000 / T;
    if (this.takTil && this.t > this.takTil) { this.tak = MAAL; this.takTil = 0; }
    return this.vurder(T, this.gpu.length >= 6 ? [...this.gpu].sort((a, b) => a - b)[this.gpu.length >> 1] : undefined);
  }

  private vurder(T: number, gpu: number | undefined): boolean {
    if (this.ned) { // hjalp det å gå ned?
      const { fra, ms } = this.ned; this.ned = null;
      if (T > ms * 0.92 && T > this.tak * 1.25 && this.stige[fra].kost > this.trinn.kost * 1.2 && !(gpu !== undefined && gpu > this.tak * 0.8)) { this.tak = T * 1.05; this.takTil = this.t + 60000; return this.bytt(fra); }
    }
    const treg = T > this.tak * 1.25;
    if (this.forsok) {
      if (treg) { const { fra } = this.forsok; this.vent[this.i] = Math.min(this.vent[this.i] * 4, 6e5); this.forsok = null; return this.bytt(fra); }
      if (++this.forsok.vinduer >= 3) this.forsok = null; return false;
    }
    if (treg) {
      this.glatt = 0; if (this.i === 0) return false;
      const maal = this.trinn.kost * Math.min(1, (this.tak * 0.85) / Math.max(T, gpu ?? 0)); let j = this.i - 1; while (j > 0 && this.stige[j].kost > maal) j--;
      this.ned = { fra: this.i, ms: T }; this.vent[this.i] = Math.max(this.vent[this.i], 20000); return this.bytt(j);
    }
    this.glatt += T * VINDU; const o = this.i + 1; if (o >= this.stige.length) return false;
    if (gpu !== undefined) { const spaadd = gpu * this.stige[o].kost / this.trinn.kost; if (spaadd > this.tak * 0.72) return false; if (this.glatt < Math.min(1500, this.vent[o])) return false; }
    else if (this.glatt < this.vent[o]) return false;
    this.forsok = { fra: this.i, vinduer: 0 }; return this.bytt(o);
  }
  private bytt(j: number): boolean { this.i = j; this.glatt = 0; this.hopp = 5; this.gpu = []; this.bilder = []; return true; }
}

/** Tiden skjermkortet bruker, der nettleseren lar oss måle den. Svaret kommer noen bilder senere. */
export class Gputid {
  private ext: { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null; private ute: WebGLQuery[] = []; private naa: WebGLQuery | null = null; private nr = 0;
  constructor(private gl: WebGL2RenderingContext) { this.ext = gl.getExtension('EXT_disjoint_timer_query_webgl2') as typeof this.ext; }
  /** Måler hvert fjerde bilde. */
  start() { if (!this.ext || this.nr++ % 4 || this.ute.length > 3) return; const q = this.gl.createQuery(); if (!q) return; this.gl.beginQuery(this.ext.TIME_ELAPSED_EXT, q); this.naa = q; }
  slutt() { if (!this.naa) return; this.gl.endQuery(this.ext!.TIME_ELAPSED_EXT); this.ute.push(this.naa); this.naa = null; }
  /** Millisekunder for et bilde som er ferdig målt siden sist. */
  les(): number | undefined {
    const g = this.gl, q = this.ute[0]; if (!q || !g.getQueryParameter(q, g.QUERY_RESULT_AVAILABLE)) return undefined;
    this.ute.shift(); const ns = g.getQueryParameter(q, g.QUERY_RESULT) as number, brutt = g.getParameter(this.ext!.GPU_DISJOINT_EXT) as boolean; g.deleteQuery(q); return brutt ? undefined : ns / 1e6;
  }
}
