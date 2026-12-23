/**
 * Hele oppsett med strøm, i det ekte rommet: ?scene=elektrolyse|kobber|motor|galvanisk|spole|spiral|lys|filtrering  ?kv=høy  ?kam=x,y,z  ?mot=x,y,z  ?fov=24
 * window.__steg(dt) stegger og tegner ett bilde (video). window.S er scenens tilstand, så den kan endres underveis.
 */
import { DataTexture, Object3D, PointLight, Vector3 } from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import * as P from '../src/lab/profiles.ts';
import type { LiquidLayerVisual, RGB, VesselVisual } from '../src/chem/types.ts';
import { ANCHORS } from '../src/lab/anchors.ts';
import { kabelgulv, loadEquipment, makeCable, makeKrok, type Ende, type Kabel, type Kabelvalg, type Kontekst, type UtstyrInstans } from '../src/render/equipment.ts';
import { Bobler, type BobleParams } from '../src/render/effects/bobler.ts';
import { Profil } from '../src/render/effects/felles.ts';
import { Pipeline, type Kvalitetsvalg } from '../src/render/pipeline.ts';
import { loadRoom } from '../src/render/room.ts';
import { VesselView } from '../src/render/vessel/VesselView.ts';

const q = new URLSearchParams(location.search), tall = (k: string, d: number) => (q.has(k) ? +q.get(k)! : d), vek = (k: string, d: number[]) => new Vector3(...((q.has(k) ? q.get(k)!.split(',').map(Number) : d) as [number, number, number]));
const pl = new Pipeline(document.getElementById('c') as HTMLCanvasElement, (q.get('kv') as Kvalitetsvalg) ?? 'høy'), { scene, kamera } = pl; pl.resize(innerWidth, innerHeight, 1);
const [rom, kat] = await Promise.all([loadRoom(pl.renderer), loadEquipment({ rot: '/assets/', renderer: pl.renderer })]); await kat.hent('utstyr-strom');
if (q.get('rom') === 'mørkt') rom.setMode('mørkt', 0);
scene.add(rom.group, rom.nokkellys); scene.environment = rom.env; pl.innstilling.eksponering = rom.eksponering * tall('ev', 1);
pl.setOmgivelse(rom.envKilder[rom.modus] as DataTexture, { opptak: new Vector3(0, 0.15, 0), boks: { min: new Vector3(-4.4, -0.9, -3.4), maks: new Vector3(4.4, 1.95, 4.6) }, benk: [-1.1, 1.1, -0.42, 0.38] });

if (q.has('aotest')) { const g = (pl as unknown as { mGtao: { fragmentShader: string } }).mGtao; g.fragmentShader = g.fragmentShader.replace('fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))', '(float((((int(gl_FragCoord.x)+int(gl_FragCoord.y))&3)<<2)+(int(gl_FragCoord.x)&3))+.5)/16.'); }
const rad = Math.PI / 180, cm = 0.01, steg: ((dt: number) => void)[] = [], kabler: Kabel[] = [];
const S: Record<string, any> = ((window as any).S = {});
type Ting = { i: UtstyrInstans; s: Record<string, any>; k: Kontekst };
const ting: Ting[] = [];
const sett = (m: string, x: number, y: number, z: number, ry = 0, s: Record<string, any> = {}, k: Kontekst = {}, forelder?: Object3D): Ting => { const i = kat.make(m, s, k); i.object.position.set(x, y, z); i.object.rotation.y = ry * rad; (forelder ?? scene).add(i.object); if (y > 0.001) i.settKontakt(0); const t = { i, s, k }; ting.push(t); return t; };
const ledning = (a: Ende, b: Ende, farge: string, slakk = 0.3, v: Kabelvalg = {}) => { scene.updateMatrixWorld(true); const k = makeCable(a, b, slakk, 'ledning', { farge, benk: kabelgulv(ting.map((t) => t.i)), ...v }); scene.add(k.object); kabler.push(k); return k; };
const ROD = '#a5141a', SVART = '#17181a', BLA = '#17418f', GUL = '#c79a12';
const vann = (volume: number, sigma: RGB = [0.0045, 0.0009, 0.0004], o: Partial<LiquidLayerVisual> = {}): LiquidLayerVisual => ({ fase: 'polar', volume, sigma, turbiditet: 0, spredfarge: [1, 1, 1], emisjon: [0, 0, 0], n: 1.335, visk: 1, ...o });
const syn = (lag: LiquidLayerVisual[], o: Partial<VesselVisual> = {}): VesselVisual => ({ T: 20, lag, faste: [], gass: { sigma: [0, 0, 0], relTetthet: 1, damp: 0 }, bobler: { rate: 0, kilde: 'bulk', mm: 1 }, skum: { mL: 0, farge: [1, 1, 1] }, roeyk: null, flamme: null, gnister: 0, lysglimt: null, omroring: 0, ...o });
const kar = (p: P.GlassProfile, x: number, z: number, v: VesselVisual, y = 0) => { const k = new VesselView(p, { innhold: true }); k.group.position.set(x, y, z); scene.add(k.group); steg.push((dt) => k.update(v, dt)); return k; };
/** Gassbobler fra en elektrode i karet, m. */
const bobler = (p: P.GlassProfile, k: VesselView, b: () => Partial<BobleParams>, fro = 3) => { const f = new Bobler(new Profil(p.inner), { fro }); k.group.add(f.object); steg.push((dt) => f.update(dt, { kilde: 'elektrode', n: 1.335, overflate: k.flate.y, ...b() })); };
const lamper: { t: Ting; l: PointLight }[] = []; const lampe = (t: Ting) => { const l = new PointLight(0xffffff, 0, 1.2, 2); scene.add(l); lamper.push({ t, l }); };

let start = [0, 0.3, 0.75], mot = [0, 0.08, 0], fov = 26;
const navn = q.get('scene') ?? 'elektrolyse';
/** Stativ med klemmer som holder noe over punktet (x, z). */
const stativ = (x: number, z: number) => sett('stativ', x, 0, z + 0.045);
const klemme = (sx: number, sz: number, hoyde: number, tx: number, tz: number, holdt: number) => { const v = Math.atan2(tx - sx, tz - sz); return sett('klemme', sx, hoyde - ANCHORS.klemme.kjeft[1], sz, v / rad, {}, { holdt }); };

if (navn === 'elektrolyse') { // spalting av vann med natriumsulfat, gassen samles i vannfylte reagensrør
  start = [0.07, 0.215, 0.62]; mot = [0.052, 0.10, 0]; fov = 26; const p = P.beaker(250), b = kar(p, 0, 0, syn([vann(P.volumeAt(p.inner, 7.2))])), y0 = p.inner[0][1] * cm, R = p.inner[p.inner.length - 1][0] * cm, r = P.testTube(1.6, 16), dx = 0.0175, apn = y0 + 0.02; b.group.rotation.y = 2.2;
  S.I = 0.42; S.H2 = tall('h2', 9); const V = P.volumeAt(r.inner, 99), sx = -0.03, sz = -0.12; stativ(sx, sz);
  for (const [s, forhold] of [[-1, 1], [1, 0.5]] as const) {
    const x = s * dx, g = new Object3D(); g.position.set(x, y0 + 0.006 + 0.1, 0); g.rotation.z = Math.PI; scene.add(g); sett('elektrode', 0, 0, 0, 0, { sub: q.get('sub') ?? 'Pt', krok: true, dybde: 0.086, gass: { mLs: 0.05 * forhold } }, {}, g);
    const rv = syn([vann(V - S.H2 * forhold)]), k = new VesselView(r, { innhold: true, skygge: false }); k.group.position.set(x, apn + r.height * cm, 0); k.group.rotation.x = Math.PI; scene.add(k.group); steg.push((dt) => { S.H2 += (dt * (S.fart ?? 0)) / 2; rv.lag[0].volume = V - S.H2 * forhold; k.update(rv, dt); });
    // Inne i røret stiger boblene mot gassen øverst. Profilen snus, så høyden regnes fra åpningen.
    const f = new Bobler(new Profil(r.inner), { fro: 5 + s, maks: 400 }), hold = new Object3D(); hold.position.set(x, apn, 0); scene.add(hold); hold.add(f.object); steg.push((dt) => f.update(dt, { kilde: 'elektrode', rate: 0.09 * forhold, mm: 0.9, x: 0, z: 0, kildeR: 0.004, y0: 0.062, y1: 0.085, n: 1.335, overflate: (r.height - P.heightAt(r.inner, S.H2 * forhold)) * cm }));
    klemme(sx, sz, s < 0 ? 0.172 : 0.142, x, 0, 0.016);
    const vy = (y: number) => P.profileRadius(p.inner, y / cm) * cm - 0.003, H = p.height * cm; const kr = makeKrok([[x, y0 + 0.006, 0], [x, y0 + 0.004, 0], [s * (vy(y0 + 0.012) - 0.006), y0 + 0.004, 0], [s * vy(H * 0.3), y0 + 0.014, 0], [s * vy(H * 0.95), H + 0.004, 0], [s * (R + 0.006), H + 0.01, 0], [s * (R + 0.012), H - 0.006, 0]], s < 0 ? SVART : ROD); scene.add(kr.object); S['krok' + s] = kr;
  }
  const N = sett('stromforsyning', 0.30, 0, -0.17, -16, { pa: true, U: 9, Uut: 9, I: S.I, Imaks: 2 }), M = sett('multimeter', 0.155, 0, -0.045, -10, { modus: 'A', vis: S.I });
  ledning(N.i.anker('minus')!, S['krok-1'].klemme, SVART, 0.12, { endeB: 'krokodille' }); ledning(N.i.anker('pluss')!, M.i.anker('pluss')!, ROD, 0.5); ledning(M.i.anker('minus')!, S.krok1.klemme, ROD, 0.35, { endeB: 'krokodille' });
} else if (navn === 'kobber') { // CuCl2 med karbon og kobber i stativklemmer: kobber på katoden, klor på anoden
  start = [0.07, 0.20, 0.56]; mot = [0.045, 0.092, 0]; fov = 25; const p = P.beaker(250), CU: RGB = [0.42, 0.06, 0.03], y0 = p.inner[0][1] * cm, h = 7.0, b = kar(p, 0, 0, syn([vann(P.volumeAt(p.inner, h), CU)])); b.group.rotation.y = 2.3;
  const sx = 0, sz = -0.125, tip = y0 + 0.012; stativ(sx, sz); S.t = 0;
  for (const s of [-1, 1]) {
    const x = s * 0.0165, kat_ = s < 0, a = Math.atan2(x - sx, -sz), dyp = h * cm - tip + 0; const e = sett('elektrode', x, tip, 0, a / rad + (tall('vri', 0)), { sub: 'C', dybde: dyp, belegg: kat_ ? { Cu: tall('cu', 2e-3) } : {}, gass: kat_ ? null : { sub: 'Cl2', mLs: 0.03 } });
    klemme(sx, sz, tip + 0.093 + (s > 0 ? 0 : 0), x, 0, 0.006); if (!kat_) bobler(p, b, () => ({ rate: 0.06, mm: 0.9, x, z: 0, kildeR: 0.0034, y0: tip, y1: h * cm, sigma: CU })); S['e' + s] = e;
  }
  const N = sett('stromforsyning', 0.25, 0, -0.13, -14, { pa: true, U: 4, Uut: 4, I: 0.31, Imaks: 2 }); ledning(N.i.anker('minus')!, S['e-1'].i.anker('klemme')!, SVART, 0.2); ledning(N.i.anker('pluss')!, S.e1.i.anker('klemme')!, ROD, 0.2);
} else if (navn === 'motor') { // batteri, bryter, motstand og motor med propell
  start = [0.10, 0.225, 0.57]; mot = [-0.018, 0.034, 0.005]; fov = 26; S.pa = q.get('pa') !== '0'; S.rpm = 0;
  const B = sett('batteri', -0.19, 0, -0.05, 8, {}, { storrelse: '4.5' }), K = sett('bryter', -0.055, 0, -0.095, -4, { pa: S.pa, I: 0.3 }), R = sett('motstand', 0.15, 0, -0.045, -14, {}, { storrelse: q.get('ohm') ?? '10' }), M = sett('elmotor', 0.04, 0, 0.085, 2, { rpm: 0 }), pr = sett('propell', ...ANCHORS.elmotor.aksel as [number, number, number], 0, { rpm: 0 }, { montert: true }, M.i.object);
  M.i.naarKlar(() => {}); steg.push((dt) => { K.s.pa = S.pa; const mal = S.pa ? tall('rpm', 950) : 0; S.rpm += (mal - S.rpm) * (dt > 0 ? 1 - Math.exp(-dt / (S.pa ? 0.35 : 0.7)) : 1); M.s.rpm = pr.s.rpm = S.rpm; });
  ledning(B.i.anker('pluss')!, K.i.anker('a')!, ROD, 0.35); ledning(K.i.anker('b')!, R.i.anker('a')!, ROD, 0.5); ledning(R.i.anker('b')!, M.i.anker('pluss')!, ROD, 0.7); ledning(M.i.anker('minus')!, B.i.anker('minus')!, SVART, 0.22);
} else if (navn === 'galvanisk') { // Daniell-celle: strimler bøyd over kanten, saltbro og voltmeter
  start = [0.07, 0.19, 0.55]; mot = [0.04, 0.052, 0]; fov = 26; const p = P.beaker(100), h = 4.4, y0 = p.inner[0][1] * cm, Rr = (p.inner[p.inner.length - 1][0] + p.outer[p.outer.length - 1][0]) / 2 * cm, H = p.height * cm, tip = y0 + 0.008, xe = 0.62 * 0.021;
  const e = (x: number, sub: string, ut: number, sig: RGB) => { kar(p, x, 0, syn([vann(P.volumeAt(p.inner, h), sig)])).group.rotation.y = ut < 0 ? 2.6 : 2.9; const v = (ut < 0 ? 222 : -42) * rad; return sett('elektrode', x + Math.cos(v) * xe, tip, -Math.sin(v) * xe, v / rad, { sub, dybde: h * cm - tip }, { kant: { x: Rr - xe, y: H - tip } }); };
  const Z = e(-0.05, 'Zn', -1, [0.0045, 0.0009, 0.0004]), C = e(0.05, 'Cu', 1, [0.62, 0.07, 0.02]), s = sett('saltbro', 0, tip + 0.004, 0); void s;
  const M = sett('multimeter', 0.18, 0, -0.01, -12, { modus: 'V', vis: 1.1 }); ledning(M.i.anker('minus')!, Z.i.anker('klemme')!, SVART, 0.3); ledning(M.i.anker('pluss')!, C.i.anker('klemme')!, ROD, 0.3);
} else if (navn === 'spole') {
  start = [0.05, 0.19, 0.56]; mot = [-0.03, 0.042, 0.01]; fov = 27; const L = sett('spole', -0.03, 0.0, -0.01, 0, { binders: tall('n', 14), kjerne: true }, { storrelse: '600' }); sett('binders', 0.066, 0, -0.012, 0, { antall: 26 }); sett('kompass', 0.03, 0, 0.09, 0, { vinkel: -1.1 }); S.spole = L;
  const B = sett('batteri', -0.18, 0, 0.005, 12, {}, { storrelse: '4.5' }); ledning(B.i.anker('pluss')!, L.i.anker('a')!, ROD, 0.7); ledning(B.i.anker('minus')!, L.i.anker('b')!, SVART, 0.4);
} else if (navn === 'spiral') {
  start = [0.03, 0.21, 0.64]; mot = [0.065, 0.092, 0]; fov = 26; const p = P.beaker(250), h = 7, y0 = p.inner[0][1] * cm; kar(p, -0.06, 0, syn([vann(P.volumeAt(p.inner, h))], { T: 45 })); const A = sett('varmespiral', -0.06, y0 + 0.008, 0, 0, { U: 11, I: 2.2, T: 80 }, { flate: h * cm - y0 - 0.008 }), B = (stativ(0.13, -0.10), klemme(0.13, -0.10, 0.05 + 0.13, 0.08, 0, 0.024), sett('varmespiral', 0.08, 0.05, 0, 0, { U: 9, I: 1.8, T: tall('T', 880) }, { flate: null })); lampe(B);
  const N = sett('stromforsyning', 0.33, 0, -0.20, -16, { pa: true, U: 11, Uut: 11, I: 2.2, Imaks: 3 }); ledning(N.i.anker('minus')!, A.i.anker('a')!, SVART, 0.25); ledning(N.i.anker('pluss')!, A.i.anker('b')!, ROD, 0.25);
} else if (navn === 'filtrering') { // blå løsning og kobberhydroksid i filteret, og stativet og brenneren ved siden av
  start = [0.05, 0.31, 0.60]; mot = [0.05, 0.105, 0]; fov = 26; const p = P.erlenmeyer(250), CU: RGB = [0.62, 0.07, 0.02]; kar(p, 0, 0, syn([vann(60, CU.map((x) => x * 0.8) as RGB)]));
  const Rh = P.profileRadius(p.inner, p.height - 0.3) * cm, y = p.height * cm - (0.062 + (Rh - 0.004) / Math.tan(Math.PI / 6)); const V = syn([vann(24, CU)], { faste: [{ sub: 'Cu(OH)2', form: 'bunnfall', farge: [0.10, 0.36, 0.52], metallisk: false, gram: 1.4, volum: 1.6, hvor: 'bunn' }] }); sett('trakt', 0, y, 0, 40, { filterpapir: true }, { visuell: V });
  sett('reagensrorstativ', 0.19, 0, -0.10, -14); sett('bunsenbrenner', 0.17, 0, 0.06, 20, { luft: 0.7, gass: 0.5 });
} else if (navn === 'lys') { // tre pærer og fem lysdioder
  start = [0, 0.26, 0.74]; mot = [0, 0.03, -0.02]; fov = 25; for (const [i, T] of [[0, 1500], [1, 2250], [2, 2500]] as const) lampe(sett('lyspaere', -0.12 + i * 0.12, 0, -0.10, 0, { T, lyser: 1 }, { storrelse: ['2.5', '6', '12'][i] }));
  ['rød', 'gul', 'grønn', 'blå', 'hvit'].forEach((f, i) => lampe(sett('led', -0.226 + i * 0.113, 0, 0.05 - Math.abs(i - 2) * 0.012, (2 - i) * 6, { lys: tall('led', 0.9) }, { storrelse: f })));
}
if (q.has('video')) { // små forløp til filmene: ?video=1
  let t = -tall('varm', 90) / 30; const myk = (x: number) => { const y = Math.min(1, Math.max(0, x)); return y * y * (3 - 2 * y); };
  if (navn === 'motor') steg.unshift((dt) => { t += dt; S.pa = t > 0.6 && t < 3.6; });
  if (navn === 'elektrolyse') S.fart = tall('fart', 0.5);
  if (navn === 'spole') { let v = 0, w = 0; const L = S.spole.s, K = ting.find((x) => x.i.modell === 'kompass')!.s; steg.unshift((dt) => { t += dt; const pa = t > 0.6 && t < 3.0; L.binders = pa ? Math.round(14 * myk((t - 0.6) / 0.5)) : 0; const f = pa ? -70 * Math.sin(v + 1.35) : -9 * Math.sin(v); w += (f - 2.2 * w) * dt; v += w * dt; K.vinkel = v; }); }
  if (navn === 'lys') { const P = ting.filter((x) => x.i.modell === 'lyspaere'); steg.unshift((dt) => { t += dt; const l = 1.62 * myk(t / 2.6), rok = t > 2.9; P.forEach((p, i) => { const e = i === 1 ? l : Math.min(1, l); p.s.rok = i === 1 && rok; p.s.lyser = p.s.rok ? 0 : e; p.s.T = p.s.rok || e < 1e-3 ? 20 : 2300 * e ** 0.13; }); }); }
}
kamera.fov = tall('fov', fov); kamera.position.copy(vek('kam', start)); const M0 = vek('mot', mot); kamera.lookAt(M0); kamera.updateProjectionMatrix(); void GUL; void BLA;

const steg1 = ((window as any).__steg = (dt: number) => {
  steg.forEach((f) => f(dt)); for (const t of ting) t.i.update(t.s, null, dt, t.k); scene.updateMatrixWorld(); for (const k of kabler) k.update();
  for (const { t, l } of lamper) { const y = t.i.lys; l.intensity = y ? y.styrke * tall('lampe', 0.05) : 0; if (y) { l.color.copy(y.farge); t.i.object.localToWorld(l.position.set(...y.punkt)); } }
  rom.oppdater(dt); pl.render(dt);
});
for (let i = 0; i < tall('varm', 90); i++) steg.forEach((f) => f(1 / 30)); for (const k of kabler) k.update();
steg1(0); if (tall('varm', 90) > 0) for (const t of ting) for (let i = 0; i < 40; i++) t.i.update(t.s, null, 1 / 30, t.k);
(window as any).lab = { pl, kat, ting, kabler, scene, kamera };
if (!navigator.webdriver) { const o = new OrbitControls(kamera, pl.canvas); o.target.copy(M0); let t0 = performance.now(); pl.renderer.setAnimationLoop((t) => { o.update(); steg1(Math.min(0.05, (t - t0) / 1000)); t0 = t; }); } else { for (let i = 0; i < 3; i++) steg1(1 / 60); const om = () => { if (!(window as any).stopp) steg1(0); setTimeout(() => requestAnimationFrame(om), 400); }; if (!q.has('video')) om(); }
(window as any).__klar = true;
