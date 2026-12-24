/** Starter programmet: verden, håndboka, panelene og 3D-bildet, og løkka som driver dem. */
import { DefaultLoadingManager } from 'three';
import { config } from './chem/config.ts';
import { FORSOK } from './handbook/index.ts';
import { blikkfang, Runner } from './handbook/runner.ts';
import type { Action } from './lab/types.ts';
import { forklarUhell } from './lab/uhell.ts';
import { World } from './lab/world.ts';
import { Lyd } from './render/lyd.ts';
import type { Kvalitetsvalg } from './render/pipeline.ts';
import { LabScene } from './render/scene.ts';
import { lagTjenester, rotete } from './ui/koble.ts';
import { Lasteskjerm } from './ui/lasteskjerm.ts';
import type { Innstillinger, TidTjeneste } from './ui/tjenester.ts';
import { Ui } from './ui/ui.ts';
import { FILER, filvekt } from './ui/ventetid.ts';

const BENK = 'kjemilab.benk', sok = new URLSearchParams(location.search), $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;

/** Det som står framme første gang man åpner labben. */
const START: Action[] = [
  { a: 'ta-fram', type: 'begerglass', id: 'beger1', storrelse: '250', at: [-0.13, 0.03], etikett: 'CuSO₄', innhold: [{ sub: 'CuSO4', M: 0.4, mL: 120 }] },
  { a: 'ta-fram', type: 'erlenmeyerkolbe', id: 'kolbe1', storrelse: '250', at: [0.03, -0.07] },
  { a: 'ta-fram', type: 'begerglass', id: 'beger2', storrelse: '100', at: [0.15, 0.05] },
];

const las = new Lasteskjerm($('#lasting')), framdrift = (del: 'bygg' | 'program' | 'tegn', andel: number, igang?: boolean) => las.meld(del, andel, igang);

async function start() {
  // Når alle filene er hentet, settes rommet sammen i ett strekk.
  const hentet = new Set<string>(); DefaultLoadingManager.onProgress = (url, n, av) => { hentet.add(url); const alt = n >= Math.max(av, 25); las.meld('hent', alt ? 1 : Math.min(0.97, [...hentet].reduce((s, u) => s + filvekt(u), 0) / FILER)); if (alt) las.meld('bygg', 0, true); };

  const world = new World(), runner = new Runner(world), tid: TidTjeneste = { pause: false, fart: 1 }, lyd = new Lyd(), inn = lagret<Partial<Innstillinger>>('kjemilab.innstillinger') ?? {}, ren = sok.has('ren');
  if (ren) try { localStorage.setItem('kjemilab.omvist', 'true'); } catch { /* privat modus */ }
  const lab = await LabScene.last($<HTMLCanvasElement>('#lab'), world, { kvalitet: (sok.get('kvalitet') as Kvalitetsvalg | null) ?? inn.kvalitet ?? 'auto', modus: inn.tema === 'mørk' ? 'mørkt' : 'dag', lyd, framdrift, vedSkjermkort: (mangler) => las.uteSkjermkort(mangler) });
  las.meld('hent', 1); DefaultLoadingManager.onProgress = () => {};

  const benk = ren ? null : lagret<{ objekter?: unknown[] }>(BENK); let gjenopptatt = false;
  if (benk?.objekter?.length) try { world.restore(JSON.stringify(benk)); gjenopptatt = true; } catch { world.clear(); }
  if (!gjenopptatt && !ren) for (const a of START) world.do(a, { straks: true });

  const ui = new Ui($('#app'), lagTjenester({ world, tid, runner, forsok: () => FORSOK, uhell: { forklar: forklarUhell, rolig: (u) => lab.uhell.rolig(u), kanFilmes: (u) => lab.harFilm(u), spill: () => lab.spillFilm(), stopp: () => lab.stoppFilm(), framdrift: () => lab.film?.andel ?? null, rotete: () => rotete(world) }, benkPunkt: (x, y) => lab.benkPunkt(x, y), objektVed: (x, y) => lab.objektVed(x, y) }));
  let valgt: string | null = null;
  lab.mottaker = { velg: (id) => ui.velg(id), pek: (id, x, y) => ui.pek(id, x, y), valgt: () => valgt, mal: () => ui.mal, kanVaereMal: (id) => ui.kanVaereMal(id), laast: () => runner.modus === 'demo' && runner.spiller };
  const bruk = (i: Innstillinger, forste = false) => {
    lab.settModus(i.tema === 'mørk' ? 'mørkt' : 'dag', forste ? 0 : 1.6); if (!forste && i.kvalitet !== kvalitet) lab.settKvalitet(i.kvalitet); kvalitet = i.kvalitet; lyd.paa = i.lyd; lyd.volum = i.volum; lab.etiketter = i.etiketter; config.ideell = i.skolemodell;
  };
  let kvalitet = ui.inn.kvalitet; bruk(ui.inn, true);
  ui.on('innstilling', (i) => bruk(i)); ui.on('velgObjekt', (id) => { valgt = id; lab.visValgt(id); }); ui.on('kameraMot', (m) => lab.fokusTil(m)); ui.on('dra', (d) => lab.dra(d));
  let skjult = false; ui.on('utsnitt', (u) => { const demo = runner.modus === 'demo' && runner.spiller; lab.settFritt(u, demo); skjult = u.skjult; const b = demo ? lab.regi.tilpass() : null; if (b) lab.vis(b); });
  runner.regi = lab.regi; runner.on('bilde', (b) => lab.vis(b));
  // Det man skriver eller velger i panelene, skal også skje i bildet
  ui.on('action', (a) => { if (runner.modus !== 'demo' && !lab.peker.aktiv) lab.folg(a.a === 'ta-fram' ? [a.id] : blikkfang(world, a, 'start'), a.a === 'test'); });
  addEventListener('pointerdown', () => lyd.laasOpp(), { once: true, capture: true }); addEventListener('keydown', () => lyd.laasOpp(), { once: true, capture: true });

  // Benken huskes til neste gang, men ikke det et forsøk har satt fram.
  let lagretT = -1; const lagre = () => { if (ren || runner.modus !== null || world.t === lagretT) return; lagretT = world.t; try { localStorage.setItem(BENK, world.serialize()); } catch { /* fullt eller privat modus */ } };
  setInterval(lagre, 8000); addEventListener('pagehide', lagre); document.addEventListener('visibilitychange', () => { if (document.hidden) lagre(); });

  lab.fokusTil('benk', { straks: true }); await lab.varmOpp(sok.has('varm'), framdrift);

  // Forsøk som må ses i mørke, slukker lyset selv mens de vises, og tenner det igjen etterpå.
  let morkt = false; const rommet = () => { if (runner.morkt === morkt) return; morkt = !morkt; const m = morkt || ui.inn.tema === 'mørk'; ui.rot.dataset.tema = m ? 'mørk' : 'dag'; lab.settModus(m ? 'mørkt' : 'dag', 1.6); };

  let manuell = false;
  const bilde = (dt: number) => { rommet(); let fart = 0; if (!tid.pause && !lab.film) { fart = tid.fart; const s = runner.kjor(dt, { fart }); fart = dt > 0 ? s / dt : fart; } lab.oppdater(dt, tid.pause ? 0 : Math.max(fart, runner.venter ? Math.min(1, tid.fart) : 0.05)); ui.update(dt); lab.tegn(dt, manuell); };
  let sist = performance.now();
  const lokke = (n: number) => { if (manuell) return; requestAnimationFrame(lokke); const dt = Math.min(0.1, Math.max(0, (n - sist) / 1000)); sist = n; if (!document.hidden) bilde(dt); };
  requestAnimationFrame((n) => { sist = n; lokke(n); });
  Object.assign(window, { __lab: { world, runner, ui, lab, lyd, tid, get skjult() { return skjult; } }, /** Ett bilde om gangen, til skjermbilder og video. */ __steg: (dt: number) => { manuell = true; lab.pl.regulerer = false; bilde(dt); }, __klar: true });
  las.ferdig(); setTimeout(() => { void lab.ettertenn(); }, 900);
  const borte = $('#mistet'); lab.pl.vedKontekst = (paa) => { borte.hidden = paa; };
}
function lagret<T>(n: string): T | null { try { const s = localStorage.getItem(n); return s ? (JSON.parse(s) as T) : null; } catch { return null; } }

start().catch((e: unknown) => {
  console.error(e); const gl = !document.createElement('canvas').getContext('webgl2'), nett = !navigator.onLine || e instanceof Event || (e instanceof TypeError && /fetch|load|network/i.test(e.message)) || /: \d{3}$|fetch for ".*" responded with/.test(String(e));
  las.feil(gl ? 'Nettleseren mangler WebGL 2, som 3D-bildet trenger. Prøv en nyere nettleser, eller slå på maskinvareakselerasjon.' : nett ? 'Noen av filene kom ikke fram. Sjekk nettet og last siden på nytt.' : 'Laboratoriet kunne ikke åpnes. Last siden på nytt.');
});
