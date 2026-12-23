/** Tørkeskap, eksikkator og analysevekt: temperatur og fuktighet rundt det som står inni, og trekk på vekta. */
import { config } from '../chem/config.ts';
import { psatVann } from '../chem/gases.ts';
import type { LabObject } from './types.ts';
import type { World } from './world.ts';

/** Skapet: 1,2 kW, rundt 9 kJ/K i vegger og luft, og 6 W/K gjennom isolasjonen og ventilen (anslag for et skap på 50 L). Med åpen dør går det mye varm luft ut. */
const SKAP = { C: 9000, maksW: 1200, UA: 6, dor: 45 };
/** Silikagelen: 300 g som tar 20 % av sin egen masse før den er mettet. */
const GEL = 60;

function alleI(w: World, o: LabObject, f: (b: LabObject) => void): void { for (const b of w.barn(o.id)) { f(b); alleI(w, b, f); } }

export function torkeskap(w: World, o: LabObject, dt: number): void {
  const s = o.state, Ta = w.Tamb - 273.15; s.T ??= Ta;
  const UA = SKAP.UA + (s.dor ? SKAP.dor : 0), P = s.pa ? Math.min(SKAP.maksW, Math.max(0, UA * (s.mal - Ta) + 400 * (s.mal - s.T))) : 0;
  const Tinf = Ta + P / UA; s.T = Tinf + (s.T - Tinf) * Math.exp((-UA * dt) / SKAP.C);
  // Lufta kommer fra rommet, så vanndampen har samme partialtrykk der inne. Den relative fuktigheten blir likevel svært lav.
  const pH2O = config.luftfuktighet * psatVann(w.Tamb), aktiv = Math.abs(s.T - Ta) > 1;
  alleI(w, o, (b) => {
    if (!b.mix) return;
    const r = w.rt(b.id); r.rom = { T: s.T + 273.15, pH2O }; r.UA *= 2.5; // vifta gir rundt 25 W/(m²·K)
    r.mem.luftes = w.t + 1; r.mem.lufting = 5;
    if (aktiv) r.aktivTil = Math.max(r.aktivTil, w.t + 1);
  });
}

export function eksikkator(w: World, o: LabObject, dt: number): void {
  const s = o.state, rh = 0.03 + (config.luftfuktighet - 0.03) * (1 - (s.torkemiddel ?? 1)) ** 2, rom = psatVann(w.Tamb);
  let g = 0;
  alleI(w, o, (b) => {
    if (!b.mix || !s.lokk) return;
    const r = w.rt(b.id); r.rom = { T: w.Tamb, pH2O: rh * rom }; g += (r.mem.ut?.H2O ?? 0) * 18.015; delete r.mem.ut;
  });
  if (!s.lokk) g += 180 * 0.3 * (config.luftfuktighet - rh) * (rom / (0.0831446 * w.Tamb)) * 1e-3 * 18.015 * dt; // 180 cm² gel, og 0,3 cm/s diffusjon og trekk (anslag)
  s.torkemiddel = Math.max(0, (s.torkemiddel ?? 1) - g / GEL);
  if (s.torkemiddel < 0.15) w.meldSjelden('gel', 1e9, 'info', 'Silikagelen er blitt grønn. Den er mettet med vann og må tørkes i tørkeskapet eller byttes.', o.id);
}

/** Det analysevekta viser i tillegg til massen, g. Varm luft fra en varm prøve løfter skåla, og med åpen dør dytter trekken på den. */
export function vektfeil(w: World, o: LabObject, dt: number): number {
  let dT = 0; for (const b of w.barn(o.id, 'skal')) { if (b.mix) dT = Math.max(dT, b.mix.state.T - w.Tamb); }
  const m = w.rt(o.id).mem; let trekk = m.trekk ?? 0;
  if ((m.neste ?? 0) <= w.t) { m.neste = w.t + 0.4; m.puff = o.state.dor ? 0.004 * w.stoy() : 0; }
  trekk += ((m.puff ?? 0) - trekk) * (1 - Math.exp(-dt / 0.3)); if (!o.state.dor && Math.abs(trekk) < 2e-4) trekk = 0;
  m.trekk = trekk;
  if (dT > 15) w.meldSjelden('varmvekt', 900, 'advarsel', 'Prøven er varm. Den varme lufta stiger og gjør at vekta viser for lite. La den kjøles i eksikkatoren først.', o.id);
  return trekk - Math.min(0.03, 2e-4 * Math.max(0, dT - 1)); // rundt 0,2 mg per grad for en digel (anslag)
}
