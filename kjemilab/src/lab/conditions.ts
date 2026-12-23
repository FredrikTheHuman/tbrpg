/** Betingelser for venting, titrering og sjekk av forsøk, og fargen man faktisk ser gjennom glasset. */
import { hexToLinear, linearToHex, linearToSrgb } from '../chem/spectra.ts';
import type { Mixture } from '../chem/mixture.ts';
import type { LiquidLayerVisual, RGB, VesselVisual } from '../chem/types.ts';
import { substance } from '../chem/registry.ts';
import { kryssISikte, MINSTE_KONTRAST } from './ark.ts';
import { finnUtstyr } from './catalog.ts';
import { avles } from './instruments.ts';
import { koblet } from './koblet.ts';
import type { Cond, ObjId } from './types.ts';
import type { World } from './world.ts';

export interface SettFarge {
  /** Lineær sRGB og hex. */
  rgb: RGB; hex: string;
  /** Kulørvinkel 0–360 (0 rød, 60 gul, 120 grønn, 240 blå), eller null for gråtoner. */
  hue: number | null;
  /** HSV-metning 0..1: 0 = fargeløs/grå, 1 = ren farge. */
  metning: number;
  /** Lyshet L* / 100: 0 = svart, 1 = hvit. */
  lyshet: number;
}

/** Fargen på en væske mot hvit bakgrunn gjennom `cm`. Uklare væsker sender mer og mer av lyset tilbake fra partiklene. */
export function lagfarge(l: LiquidLayerVisual, cm: number): RGB {
  const klart = Math.exp(-l.turbiditet * cm);
  // I en tett suspensjon går lyset mange ganger fram og tilbake mellom kornene, og løsningen rekker å absorbere mer (Kubelka–Munk).
  const tett = (s: number) => { const q = s / Math.max(l.turbiditet, 1e-6); return 1 / (1 + q + Math.sqrt(q * q + 2 * q)); };
  return l.sigma.map((s, i) => { const T = Math.exp(-s * cm); return Math.min(1, T * klart + l.spredfarge[i] * (klart * T + (1 - klart) * tett(s)) * (1 - klart) + l.emisjon[i] + 0.7 * (l.dagfluor?.[i] ?? 0)); }) as RGB;
}
export function beskriv(rgb: RGB): SettFarge {
  const [r, g, b] = rgb.map((v) => linearToSrgb(Math.max(0, Math.min(1, v)))), mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let hue: number | null = null;
  if (d > 0.004) { const h = mx === r ? (g - b) / d : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; hue = (h * 60 + 360) % 360; }
  const Y = 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2], L = Y > 0.008856 ? 1.16 * Math.cbrt(Y) - 0.16 : 9.033 * Y;
  return { rgb, hex: linearToHex(rgb), hue, metning: mx > 0 ? d / mx : 0, lyshet: Math.max(0, Math.min(1, L)) };
}
/** Fargen man ser: den valgte (ellers største) væskefasen, eller det faste stoffet når det ikke er væske der. */
export function sett(v: VesselVisual, cm: number, lag?: 'polar' | 'upolar'): SettFarge {
  const l = lag ? v.lag.find((x) => x.fase === lag) : [...v.lag].sort((a, b) => b.volume - a.volume)[0];
  if (l) return beskriv(lagfarge(l, cm));
  const f = v.faste.filter((x) => x.volum > 0), sum = f.reduce((a, x) => a + x.volum, 0);
  if (sum > 0) return beskriv([0, 1, 2].map((i) => f.reduce((a, x) => a + (x.belegg ? x.farge[i] * (1 - x.belegg.dekning) + x.belegg.farge[i] * x.belegg.dekning : x.farge[i]) * x.volum, 0) / sum) as RGB);
  return beskriv([0, 1, 2].map((i) => Math.exp(-v.gass.sigma[i] * cm)) as RGB);
}
/** Fargen i beholderen `id` slik den ser ut nå. */
export function fargeSett(w: World, id: ObjId, lag?: 'polar' | 'upolar'): SettFarge {
  return sett(w.visuell(id), w.lysvei(w.krevBeholder(id)), lag);
}

export interface TestValg {
  /** Starttid for {t: 'tid'}. */
  t0?: number;
  /** Erstatt innholdet i noen beholdere (prøvetitrering på en kopi). */
  mix?: Record<ObjId, Mixture>;
}

export function oppfylt(w: World, c: Cond, v: TestValg = {}): boolean {
  const mix = (id: ObjId) => v.mix?.[id] ?? w.objekt(id)?.mix;
  const op = (x: number | null | undefined, o: '>' | '<', y: number) => x !== null && x !== undefined && Number.isFinite(x) && (o === '>' ? x > y : x < y);
  switch (c.t) {
    case 'tid': return w.t - (v.t0 ?? 0) >= c.s - 1e-9;
    case 'temp': {
      const o = w.objekt(c.obj), m = mix(c.obj);
      if (m) return op(m.state.T - 273.15, c.op, c.C);
      return o?.type === 'varmeplate' ? op(o.state.T, c.op, c.C) : op(w.reading(c.obj)?.verdi, c.op, c.C);
    }
    case 'pH': { const m = v.mix?.[c.obj]; return op(m ? m.analyse().pH : w.objekt(c.obj)?.mix ? w.analyse(c.obj).pH : w.reading(c.obj)?.verdi, c.op, c.v); }
    case 'kons': return op(mix(c.obj)?.conc(c.ref), c.op, c.v);
    case 'mol': return op(mix(c.obj)?.mol(c.ref), c.op, c.v);
    case 'volum': {
      const o = w.objekt(c.obj);
      if (o && (o.type === 'gassproyte' || o.state.invertert)) return op(w.reading(c.obj)?.verdi, c.op, c.mL); // oppsamlet gass
      if (o?.type === 'alkoholbrenner') return op((o.state.brenselG ?? 0) / (substance.get(o.state.brensel)?.tetthet ?? 0.8), c.op, c.mL);
      return op(mix(c.obj)?.volume, c.op, c.mL);
    }
    case 'farge': {
      const o = w.objekt(c.obj), m = mix(c.obj);
      if (!o) return false;
      if (!m) { // indikatorpapir
        if (typeof o.state.farge !== 'string') return false;
        return fargeOk(c, beskriv(hexToLinear(o.state.farge)));
      }
      const cm = w.lysvei(o), vis = v.mix?.[c.obj] ? m.visual(cm, w.miljo(c.obj)) : w.visuell(c.obj);
      if (c.ved) { const l = vis.lag.find((x) => x.fase === 'polar'), q = vis.felt?.find((x) => x.del === c.ved); return !!l && !!q && fargeOk(c, beskriv(lagfarge({ ...l, sigma: l.sigma.map((s, i) => s + q.sigma[i]) as RGB }, cm))); }
      return fargeOk(c, sett(vis, cm, c.lag));
    }
    case 'hendelse': return w.hendelser.has(c.obj ? `${c.obj}|${c.id}` : c.id);
    case 'fast': {
      const m = mix(c.obj);
      if (!m) return false;
      const g = m.analyse().solids.filter((s) => s.id === c.sub).reduce((a, s) => a + s.g, 0);
      return g > 0 && g >= (c.minG ?? 1e-4);
    }
    case 'maler': { const o = w.objekt(c.obj), x = o && avles(w, o, c.arm)?.verdi; return x !== null && x !== undefined && x >= (c.min ?? -Infinity) && x <= (c.max ?? Infinity); }
    case 'plassert': { const p = w.objekt(c.obj)?.parent; return !!p && p.id === c.i && (c.slot === undefined || p.slot === c.slot); }
    case 'koblet': return koblet(w, c.form, c.ting);
    case 'kryss': { const o = w.objekt(c.obj), m = v.mix?.[c.obj], k = o && kryssISikte(w, c.obj, m?.visual(w.lysvei(o), w.miljo(c.obj))); return k !== null && k !== undefined && k > MINSTE_KONTRAST === c.synlig; }
    case 'finnes': { const d = finnUtstyr(c.type); let n = 0; for (const o of w.objects.values()) if (o.type === d?.id) n++; return n >= (c.antall ?? 1); }
    case 'tilstand': {
      const x = c.felt.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], w.objekt(c.obj)?.state); // 'belegg.Al2O3' er et felt i et felt
      if (c.min !== undefined || c.max !== undefined) return typeof x === 'number' && x >= (c.min ?? -Infinity) && x <= (c.max ?? Infinity);
      return JSON.stringify(x) === JSON.stringify(c.verdi);
    }
    case 'ikke': return !oppfylt(w, c.av, v);
    case 'og': return c.av.every((x) => oppfylt(w, x, v));
    case 'eller': return c.av.some((x) => oppfylt(w, x, v));
  }
}

function fargeOk(c: Extract<Cond, { t: 'farge' }>, f: SettFarge): boolean {
  if (c.metningMin !== undefined && f.metning < c.metningMin) return false;
  if (c.metningMax !== undefined && f.metning > c.metningMax) return false;
  if (c.lyshetMin !== undefined && f.lyshet < c.lyshetMin) return false;
  if (c.lyshetMax !== undefined && f.lyshet > c.lyshetMax) return false;
  if (c.hue) {
    if (f.hue === null) return false;
    const [a, b] = c.hue.map((x) => ((x % 360) + 360) % 360);
    if (a <= b ? f.hue < a || f.hue > b : f.hue < a && f.hue > b) return false; // [340, 20] går gjennom rødt
  }
  return true;
}

/** Beholderne en betingelse handler om. */
export function condObjekter(c: Cond): ObjId[] {
  if (c.t === 'og' || c.t === 'eller') return [...new Set(c.av.flatMap(condObjekter))];
  if (c.t === 'koblet') return c.ting;
  if (c.t === 'ikke') return condObjekter(c.av);
  return 'obj' in c && c.obj ? [c.obj] : [];
}
