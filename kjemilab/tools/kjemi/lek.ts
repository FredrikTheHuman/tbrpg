/**
 * Bland stoffer fra kommandolinja og se hva kjernen gjør med dem.
 *
 *   node tools/kjemi/lek.ts "50 mL 0,1 M saltsyre" "50 mL 0,1 M NaOH" "3 dråper fenolftalein"
 *   node tools/kjemi/lek.ts --kort --hver 10 "0,5 g magnesiumbånd" "100 mL 1 M saltsyre" vent:60
 *
 * Stoffer tilsettes i rekkefølge. Mellom dem kan det stå trinn:
 *   vent:10   la tiden gå (s)            varm:80   varm til 80 °C (plate, inntil 10 min)   kjøl:5   sett i isbad til 5 °C
 *   ror:0.8   omrøring 0..1               tenn:3    flamme ved innholdet i 3 s              lys:1    UV/sollys 0..1
 *   luft:0    sett på kork (1 = åpen)     filtrer   fjern alt fast stoff
 * Valg: --tid 30 (sekunder etter siste trinn)  --glass 250 (mL)  --hver 5 (skriv måling hvert 5. s)  --ideell  --kort  --json
 */
import { Mixture } from '../../src/chem/mixture.ts';
import { tolkFlere } from '../../src/chem/parse.ts';
import { config } from '../../src/chem/config.ts';
import { linearToSrgb, transmittedRGB } from '../../src/chem/spectra.ts';
import { absorbans } from '../../src/chem/visual.ts';
import { fargenavn, vaeskefarge } from '../../src/chem/tekst.ts';
import type { ChemEvent, MixEnv, RGB } from '../../src/chem/types.ts';

const args = process.argv.slice(2), valg: Record<string, string | true> = {}, trinn: string[] = [];
for (let i = 0; i < args.length; i++) {
  if (!args[i].startsWith('--')) { trinn.push(args[i]); continue; }
  const k = args[i].slice(2);
  valg[k] = ['tid', 'glass', 'hver'].includes(k) ? args[++i] : true;
}
if (!trinn.length) { console.log('Bruk: node tools/kjemi/lek.ts "50 mL 0,1 M saltsyre" "50 mL 0,1 M NaOH" …  (se toppen av fila)'); process.exit(1); }
config.ideell = valg.ideell === true;

const glass = +(valg.glass ?? 250), r = 0.62 * Math.cbrt(glass); // cm, begerglass
const env: Partial<MixEnv> = { Tamb: 293.15, P: 1.01325, UA: 0.12, Cves: 0.8 * 0.28 * glass, stir: 0.5, capacity: glass / 1000, opening: Math.PI * r * r, surface: Math.PI * r * r, tent: false, lys: 0.3, heatW: 0 };
const m = new Mixture(), hendt: { t: number; ev: ChemEvent }[] = [], gass: Record<string, number> = {};
let t = 0, neste = 0;

const n = (v: number, d = 3) => (v === 0 ? '0' : Math.abs(v) < 1e-3 || Math.abs(v) >= 1e5 ? v.toExponential(d - 1) : String(+v.toPrecision(d))).replace('.', ',');
const hex = (c: RGB) => '#' + c.map((v) => Math.round(255 * Math.max(0, Math.min(1, linearToSrgb(Math.max(0, v))))).toString(16).padStart(2, '0')).join('');
/** Fargen slik den ses gjennom 5 cm væske mot hvit bakgrunn, uten og med det som svever. */
function farge(): { klar: string; navn: string; sett: string; settNavn: string; turb: number } {
  const T = transmittedRGB(absorbans(m, 'polar'), 5), lag = m.visual(5, env).lag.find((l) => l.fase === 'polar');
  const u = lag?.turbiditet ?? 0, f = 1 - Math.exp(-u * 5), s = lag?.spredfarge ?? [1, 1, 1];
  const S = T.map((v, k) => v * (1 - f) + f * s[k] * Math.exp(-(lag!.sigma[k] * Math.min(5, 1 / Math.max(u, 0.2))))) as RGB;
  return { klar: hex(T), navn: vaeskefarge(absorbans(m, 'polar')), sett: hex(S), settNavn: u > 0.01 ? fargenavn(S).navn : vaeskefarge(absorbans(m, 'polar')), turb: u };
}
function linje(): string {
  const v = m.volume > 1e-6 && m.harPolar ? farge() : null, fast = m.state.solids.map((l) => `${n(l.mol * m.db.info(l.sub).M)} g ${l.sub}`).join(', ');
  return `  t=${n(t, 4)} s  T=${n(m.state.T - 273.15, 4)} °C  pH=${m.pH === null ? '–' : n(m.pH, 4)}${v ? `  ${v.sett} ${v.settNavn}` : ''}${fast ? `  fast: ${fast}` : ''}`;
}
function ga(s: number, stopp?: () => boolean): void {
  const slutt = t + s, dt = 0.1;
  while (t < slutt - 1e-9 && !stopp?.()) {
    const res = m.step(dt, env); t += dt;
    for (const ev of res.events) hendt.push({ t, ev });
    for (const k in res.gasOut) gass[k] = (gass[k] ?? 0) + res.gasOut[k];
    if (valg.hver && t >= neste - 1e-9) { console.log(linje()); neste = t + +valg.hver; }
  }
}

for (const q of trinn) {
  const [ord, a] = q.split(':'), v = Number((a ?? '').replace(',', '.'));
  if (ord === 'vent') { ga(v); continue; }
  if (ord === 'ror' || ord === 'rør') { env.stir = v; continue; }
  if (ord === 'lys') { env.lys = v; continue; }
  if (ord === 'luft') { env.opening = v ? env.surface : 0; continue; }
  if (ord === 'tenn') { env.tent = true; ga(v || 2); env.tent = false; continue; }
  if (ord === 'varm') { env.heatW = 250; ga(600, () => m.state.T >= v + 273.15); env.heatW = 0; continue; }
  if (ord === 'kjøl' || ord === 'kjol') { const u = env.UA; env.Tamb = 273.15; env.UA = 4; ga(1200, () => m.state.T <= v + 273.15); env.Tamb = 293.15; env.UA = u; continue; }
  if (ord === 'filtrer') { m.state.solids = []; m.rt.stille = false; continue; }
  for (const x of tolkFlere(q)) {
    if (!x.reagens) { console.error(`Forstår ikke «${q}»: ${x.feil ?? 'ukjent'}`); process.exit(2); }
    if (!valg.json) console.log(`+ ${x.tolkning}${x.advarsel ? `  (${x.advarsel})` : ''}`);
    try { m.add(x.reagens); } catch (e) { console.error(String((e as Error).message)); process.exit(2); }
    ga(0.5);
  }
}
ga(+(valg.tid ?? 30));

const a = m.analyse();
if (valg.json) {
  console.log(JSON.stringify({ t, ...a, farge: m.harPolar ? farge() : null, gassUt: gass, hendelser: hendt.map((h) => ({ t: +h.t.toFixed(1), ...h.ev })) }));
} else {
  const f = m.harPolar && m.Vp > 1e-9 ? farge() : null;
  console.log(`\nEtter ${n(t, 4)} s i ${glass} mL begerglass`);
  console.log(`  T = ${n(a.T, 4)} °C   pH = ${a.pH === null ? '–' : a.pH.toFixed(2).replace('.', ',')}   V = ${n(a.vPolar, 4)} mL${a.vOrg > 1e-6 ? ` + ${n(a.vOrg, 4)} mL upolar` : ''}   masse = ${n(a.masse, 5)} g   ledningsevne = ${n(a.konduktivitet)} mS/cm   Eh = ${a.Eh === null ? '–' : n(a.Eh) + ' V'}`);
  if (f) console.log(`  Farge i 5 cm: ${f.klar} (${f.navn})${f.turb > 0.01 ? `, med svevende partikler ${f.sett} (${f.settNavn}), turbiditet ${n(f.turb)} /cm` : ''}`);
  if (a.vOrg > 1e-6) { const c = transmittedRGB(absorbans(m, 'upolar'), 5); console.log(`  Upolar fase: ${hex(c)} (${vaeskefarge(absorbans(m, 'upolar'))}): ${a.org.map((o) => `${o.id} ${n(o.c)} M`).join(', ')}`); }
  console.log(`  Species (mol/L): ${a.species.filter((s) => s.c > 1e-9).slice(0, valg.kort ? 8 : 24).map((s) => `${s.id} ${n(s.c)}`).join(', ')}`);
  console.log(`  Fast stoff: ${a.solids.length ? a.solids.map((s) => `${n(s.g)} g ${s.id} (${s.form}${s.paa ? ` på ${s.paa}` : ''}, ${fargenavn(m.visual(5).faste.find((q) => q.sub === s.id)?.farge ?? [1, 1, 1]).navn})`).join(', ') : 'ingenting'}`);
  const ut = Object.entries(gass).filter(([k, v]) => v > 1e-7 && !['N2', 'O2', 'H2O'].includes(k)); if (gass.O2 > 1e-4 && hendt.some((h) => /→.*O₂\((?:g|aq)\)/.test(h.ev.ligning ?? ""))) ut.push(["O2", gass.O2]);
  if (ut.length) console.log(`  Gass ut: ${ut.map(([k, v]) => `${k} ${n(v * 1000)} mmol (${n(v * 24055)} mL)`).join(', ')}`);
  console.log(`  Hendelser:`);
  for (const { t: th, ev } of hendt) console.log(`   ${n(th, 3).padStart(6)} s  [${ev.id}] ${ev.tekst}${ev.ligning ? `  ${ev.ligning}` : ''}`);
}
