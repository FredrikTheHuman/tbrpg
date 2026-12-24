/**
 * Spiller et forsøk slik appen gjør i «Vis meg», og regner ut hvor det eleven skal se, havner på skjermen når det skjer.
 * Utenfor den frie delen, for lite eller bak noe annet er en feil. Uten grafikk, og for flere skjermer på én gang.
 */
import { dom, erInstrument, fokus, helt, mildt, Regi, tett, type Bilde, type Del, type Skjerm } from '../src/handbook/regi.ts';
import { Runner } from '../src/handbook/runner.ts';
import type { Forsok, Steg } from '../src/handbook/types.ts';
import type { Action, Activity } from '../src/lab/types.ts';
import { World } from '../src/lab/world.ts';

/** Målt i appen med stegpanelet framme. */
export const SKJERMER: Record<string, Skjerm> = {
  pc: { b: 1280, h: 720, venstre: 100, hoyre: 0, topp: 58, bunn: 200, fov: 32 },
  nettbrett: { b: 1024, h: 768, venstre: 96, hoyre: 0, topp: 58, bunn: 240, fov: 32 },
  mobil: { b: 390, h: 844, venstre: 0, hoyre: 0, topp: 54, bunn: 320, fov: 32 },
};
export interface Kamerafeil { skjerm: string; steg: number; hva: string; hvorfor: string; id: string; tall: number }
export interface Kamerarapport { id: string; feil: Kamerafeil[]; /** Hvor mange ganger kameraet flyttet seg av seg selv, utenom kamerahandlingene. */ flytt: number; handlinger: number; ferdig: boolean; grunn?: string }

/** Én regissør for hver skjerm, som alle ser det samme. Den første er den avspilleren hører på. */
class Flere extends Regi {
  alle: [string, Regi][];
  constructor(w: World, skjermer: Record<string, Skjerm>) { super(w); this.alle = Object.entries(skjermer).map(([n, s]) => { const r = new Regi(w); r.skjerm = s; return [n, r]; }); this.skjerm = this.alle[0][1].skjerm; }
  private hver(f: (r: Regi) => Bilde | null): Bilde | null { const l = this.alle.map(([, r]) => f(r)); this.bilde = this.alle[0][1].bilde; return l[0]; }
  override kamera(...a: Parameters<Regi['kamera']>): Bilde { return this.hver((r) => r.kamera(...a))!; }
  override start(x: Activity): Bilde | null { return this.hver((r) => r.start(x)); }
  override underveis(x: Activity): Bilde | null { return this.hver((r) => r.underveis(x)); }
  override slutt(x: Activity): Bilde | null { return this.hver((r) => r.slutt(x)); }
  override stegslutt(s: Steg): Bilde | null { return this.hver((r) => r.stegslutt(s)); }
}

/** Det som må synes når handlingen begynner. Ledninger, glass som bare flyttes, og avfallsglasset er ikke det steget handler om. */
function maaSes(w: World, x: Activity): Del[] {
  const a = x.action; if (['koble', 'plasser', 'rør', 'filtrer', 'tørk', 'puss', 'tenn', 'skyll', 'merk', 'bøy'].includes(a.a)) return [];
  return fokus(w, x).filter((d) => !/avfall|skyll/i.test(w.objekt(d.id)?.etikett ?? ''));
}
/** Samme forsøk uten den lange ventingen. Kjemien prøves andre steder, og tingene står på samme sted. */
export const utenVenting = (f: Forsok, s: number): Forsok => ({ ...f, steg: f.steg.map((t) => ({ ...t, handlinger: t.handlinger.map((a) => (a.a === 'vent' ? { ...a, s: Math.min(a.s ?? Infinity, a.til ? s * 15 : s), fart: 1 } : a)) })) });
export function spillMedKamera(hele: Forsok, skjermer = SKJERMER, vent = 4, dt = 0.25): Kamerarapport {
  const f = vent < Infinity ? utenVenting(hele, vent) : hele;
  const w = new World(), r = new Runner(w), regi = (r.regi = new Flere(w, skjermer)), feil: Kamerafeil[] = []; let flytt = 0, handlinger = 0, egen = false;
  const sjekk = (steg: number, hva: string, deler: Del[] | ((g: Regi) => Del[])) => { for (const [n, g] of regi.alle) { const D = typeof deler === 'function' ? deler(g) : deler, s = dom(w, g.maaMed(D), g.bilde!, g.skjerm, mildt(D) * 0.9); if (!s.ok) feil.push({ skjerm: n, steg: steg + 1, hva, hvorfor: s.hvorfor!, id: s.id!, tall: +(s.tall ?? 0).toFixed(2) }); } };
  const kort = (a: Action) => { const { a: navn, ...x } = a as { a: string; [k: string]: unknown }; return `${navn} ${['id', 'fra', 'til', 'verktoy', 'i', 'trakt', 'byrette'].map((k) => x[k]).filter((v) => typeof v === 'string').join('>')}`; };
  let sist: { steg: number; x: Activity; vent: Del[] | null } | null = null;
  /** Mens man venter, skal minst én av tingene steget handler om, være godt synlig. Kameraet skal altså være tilbake fra måleren. */
  let emne: string[] = [];
  const venter = (steg: number) => { const L = emne.filter((id) => w.objekt(id)); if (L.length) for (const [n, g] of regi.alle) { const S = L.map((id) => dom(w, g.maaMed(helt(w, id, g.skjerm.b < 600 && L.length > 1 ? 0.07 : 0.15)).map((d) => ({ ...d, bifigur: L.length > 1 && tett(w.krev(d.id)) })), g.bilde!, g.skjerm, 0.9)); if (!S.some((x) => x.ok)) feil.push({ skjerm: n, steg: steg + 1, hva: 'ventingen', hvorfor: S[0].hvorfor!, id: L[0], tall: +(S[0].tall ?? 0).toFixed(2) }); } };
  const se = () => { if (sist) { const { steg, x } = sist, D = sist.vent ?? maaSes(w, x); sist = null; if (x.action.a === 'vent' && !D.length) venter(steg); else sjekk(steg, kort(x.action), D); if (x.action.a === 'filtrer') emne.push(x.action.trakt); if (D.length && x.action.a !== 'les-av') emne.push(D[0].id, ...(x.action.a === 'test' ? [x.action.verktoy] : [])); } };
  r.on('handling', ({ steg, activity: x, fase }) => { if (fase === 'start') { se(); egen = x.action.a === 'kamera'; if (x.action.a === 'kamera') { const m = [x.action.mot].flat().filter((q): q is string => typeof q === 'string' && !!w.objekt(q) && !erInstrument(w, w.krev(q))); if (m.length) emne = m; else if (typeof [x.action.mot].flat()[0] === 'number') emne = []; } if (!egen && x.action.a !== 'si') { handlinger++; sist = { steg, x, vent: x.action.a === 'vent' ? maaSes(w, x) : null }; } } else if (sist?.x === x) se(); });
  r.on('bilde', () => { if (!egen) flytt++; egen = false; });
  r.on('utfort', ({ steg }) => { se(); etter = steg; }); let etter = -1;
  const midtveis = () => { if (sist && sist.x.varighet < 60 && sist.x.t > sist.x.varighet * 0.75) se(); };
  { // kjemien regnes en gang i sekundet, for her er det bare hvor tingene står, som teller
    const v = w as unknown as { stegBlandinger(h: number): void }, regn = v.stegBlandinger.bind(w); let spart = 0; v.stegBlandinger = (h) => { spart += h; if (spart > 0.99) { regn(spart); spart = 0; } };
  }
  r.start(f, 'demo');
  const pause = r as unknown as { pauseIgjen: number }; // lesepausene hoppes over
  for (let i = 0; i < 60000 && !r.ferdig && !r.feil; i++) { pause.pauseIgjen = Math.min(pause.pauseIgjen, 0.2); r.kjor(dt, { budsjettMs: Infinity }); midtveis(); if (etter >= 0) { sjekk(etter, 'slutten av steget', (g) => g.stegdeler(f.steg[etter])); etter = -1; } }
  if (r.feil && vent < Infinity) return spillMedKamera(hele, skjermer, Infinity, dt); // noen få forsøk trenger det som skjer mens man venter
  return { id: f.id, feil, flytt, handlinger, ferdig: r.ferdig, grunn: r.feil ? `steg ${r.feil.steg + 1}, handling ${r.feil.nr + 1}: ${r.feil.grunn}` : undefined };
}
