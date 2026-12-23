/** Isolert testside for UI-skallet: virkelig labverden og kjemi, stillbilde i stedet for 3D. */
import { World } from '../src/lab/world.ts';
import { forklarUhell } from '../src/lab/uhell.ts';
import { lagTjenester, rotete } from '../src/ui/koble.ts';
import { Ui } from '../src/ui/ui.ts';
import { AttrappRunner, FORSOK, fyllRegister } from './ui-attrapp.ts';

const p = new URLSearchParams(location.search);
if (!p.has('omvisning')) { localStorage.clear(); localStorage.setItem('kjemilab.omvist', 'true'); }
if (p.has('natt')) localStorage.setItem('kjemilab.innstillinger', JSON.stringify({ tema: 'mørk' }));
fyllRegister();
const world = new World(), app = document.getElementById('app')!, tid = { pause: false, fart: 1 }, runner = new AttrappRunner(world);
let film = -1; /** Uhellene uten bilde: filmen er bare en klokke. */
const uhell = { forklar: forklarUhell, rolig: () => true, kanFilmes: () => true, spill: () => { film = 0; return true; }, stopp: () => { film = -1; }, framdrift: () => (film < 0 ? null : film), rotete: () => rotete(world) };
const ui = new Ui(app, lagTjenester({ world, tid, runner, uhell, forsok: () => FORSOK, benkPunkt: (x, y) => (y > innerHeight * 0.4 ? [(x / innerWidth - 0.5) * 1.4, (y / innerHeight - 0.6) * 0.8] : null) }));
app.classList.toggle('natt', ui.inn.tema === 'mørk');
ui.on('innstilling', (i) => app.classList.toggle('natt', i.tema === 'mørk'));
const kjor = (dt: number) => { if (film >= 0 && (film += dt / 3) > 1) film = -1; if (!tid.pause && film < 0) world.step(dt * tid.fart); runner.steg_(dt); ui.update(dt); };
let f = performance.now();
const lokke = (n: number) => { kjor(Math.min(0.1, (n - f) / 1000)); f = n; requestAnimationFrame(lokke); };
requestAnimationFrame(lokke);
/** Spol simuleringen fram s sekunder. */
const spol = (s: number) => { for (let t = 0; t < s; t += 0.1) world.step(0.1); ui.update(1); };
Object.assign(window, { ui, world, spol, runner, FORSOK });
