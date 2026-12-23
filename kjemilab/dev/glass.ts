/**
 * Testside for glass og væske.
 *   ?scene=rekke|ref|farger|…  ?kun=begerglass  ?kam=nær|topp|under|x,y,z  ?mot=x,y,z  ?fov=20  ?kv=høy  ?frys=1
 * window.__steg(dt) stegger og tegner ett bilde (video).
 */
import { DataTexture, DataUtils, EquirectangularReflectionMapping, HalfFloatType, Mesh, MeshPhysicalMaterial, PlaneGeometry, CapsuleGeometry, Group, RepeatWrapping, SRGBColorSpace, TextureLoader, Vector3, CylinderGeometry } from 'three';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { EXRLoader } from 'three/examples/jsm/loaders/EXRLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import * as P from '../src/lab/profiles.ts';
import type { LiquidLayerVisual, SolidVisual, VesselVisual } from '../src/chem/types.ts';
import { Pipeline, type Kvalitetsvalg } from '../src/render/pipeline.ts';
import { VesselView } from '../src/render/vessel/VesselView.ts';

const q = new URLSearchParams(location.search), tall = (k: string, d: number) => (q.has(k) ? +q.get(k)! : d);
const ROMMET = { opptak: new Vector3(0, 0.15, 0), boks: { min: new Vector3(-4.4, -0.9, -3.4), maks: new Vector3(4.4, 1.95, 4.6) }, benk: [-1.1, 1.1, -0.42, 0.38] as [number, number, number, number] };
const canvas = document.getElementById('c') as HTMLCanvasElement;
const pl = new Pipeline(canvas, (q.get('kv') as Kvalitetsvalg) ?? 'høy');
const { scene, kamera } = pl; kamera.fov = tall('fov', 20);

const rom = q.has('hdr') || navn0() === 'ref' ? null : q.get('rom');
function navn0() { return q.get('scene') ?? 'rekke'; }
let oppdaterRom = (_: number) => {}, oppdaterFx = (_: number) => {};
if (navn0() === 'ref' || q.has('hdr')) { // samme lys som Cycles-referansen
  const hdr = await new HDRLoader().setDataType(HalfFloatType).loadAsync(q.get('hdr') ?? './assets/lebombo_2k.hdr') as DataTexture;
  pl.setOmgivelse(hdr, { opptak: new Vector3(0, 0.3, 0), boks: { min: new Vector3(-40, -40, -40), maks: new Vector3(40, 40, 40) }, benk: [-2, 2, -2, 2], benkfarge: [0.42, 0.42, 0.41] });
  scene.background = hdr; scene.environment = hdr;
  const benk = new Mesh(new PlaneGeometry(4, 4), new MeshPhysicalMaterial({ roughness: 0.45 })); benk.material.color.setRGB(0.42, 0.42, 0.41); benk.rotation.x = -Math.PI / 2; scene.add(benk);
} else if (rom) {
  const { loadRoom } = await import('../src/render/room.ts'), r = await loadRoom(pl.renderer); if (rom === 'mørkt') r.setMode('mørkt', 0);
  scene.add(r.group, r.nokkellys); scene.environment = r.env; pl.innstilling.eksponering = r.eksponering;
  pl.setOmgivelse(r.envKilder[r.modus], ROMMET); oppdaterRom = (dt) => r.oppdater(dt);
} else { // rommets lys uten rommet: benkeplate og panorama
  const hdr = await new EXRLoader().setDataType(HalfFloatType).loadAsync('/assets/rom-omgivelse-dag.exr') as DataTexture; hdr.mapping = EquirectangularReflectionMapping;
  pl.setOmgivelse(hdr, ROMMET); scene.background = hdr; scene.environment = hdr;
  const f = (n: string, farge = false) => { const t = new TextureLoader().load('/assets/' + n); t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(5.5, 2); t.anisotropy = 8; if (farge) t.colorSpace = SRGBColorSpace; return t; };
  const benk = new Mesh(new PlaneGeometry(2.2, 0.8), new MeshPhysicalMaterial({ map: f('rom-benk-farge.webp', true), normalMap: f('rom-benk-normal.webp'), roughness: 0.42 })); benk.rotation.x = -Math.PI / 2; benk.position.z = -0.02; scene.add(benk);
  await new Promise((r) => { setTimeout(r, 1500); });
}

// ---------------------------------------------------------------- innhold
type L = Partial<LiquidLayerVisual> & { volume: number };
const lag = (o: L): LiquidLayerVisual => ({ fase: 'polar', sigma: [0.0045, 0.0009, 0.0004], turbiditet: 0, spredfarge: [1, 1, 1], emisjon: [0, 0, 0], n: 1.333, visk: 1, ...o });
const kar = (l: L[], faste: Partial<SolidVisual>[] = [], o: Partial<VesselVisual> = {}): VesselVisual => ({
  T: 20, lag: l.map(lag), faste: faste.map((f) => ({ sub: 'x', form: 'pulver', farge: [0.9, 0.9, 0.9], metallisk: false, gram: 1, volum: 1, hvor: 'bunn', ...f }) as SolidVisual), gass: { sigma: [0, 0, 0], relTetthet: 1, damp: 0 }, bobler: { rate: 0, kilde: 'bulk', mm: 1 },
  skum: { mL: 0, farge: [1, 1, 1] }, roeyk: null, flamme: null, gnister: 0, lysglimt: null, omroring: 0, ...o,
});
const CU: [number, number, number] = [0.62, 0.07, 0.02], MN: [number, number, number] = [0.9, 4.2, 0.65], JOD_ORG: [number, number, number] = [0.35, 1.9, 0.22], JOD_AQ: [number, number, number] = [0.04, 0.22, 0.9];

interface Ting { v: VesselView; vis: VesselVisual; navn: string }
const ting: Ting[] = [];
const sett = (navn: string, p: P.GlassProfile, x: number, z: number, vis: VesselVisual, o: { etikett?: string; rot?: number } = {}) => {
  if (q.has('kun') && !navn.startsWith(q.get('kun')!)) return null!;
  if (q.has('kun')) { x = 0; z = 0; }
  const v = new VesselView(p, { etikett: o.etikett }); v.group.position.set(x, 0, z); v.group.rotation.y = o.rot ?? 0; scene.add(v.group); ting.push({ v, vis, navn }); return v;
};
const V = (p: P.GlassProfile, h: number) => P.volumeAt(p.inner, h);

const navn = q.get('scene') ?? 'rekke';
let start: [number, number, number] = [0, 0.17, 0.52], mot: [number, number, number] = [0, 0.052, 0];
const stav = (x: number, z: number, vip: number, farge = 0xd8dadb, r = 0.003, l = 0.2) => { const m = new Mesh(new CylinderGeometry(r, r, l, 24), new MeshPhysicalMaterial({ color: farge, roughness: 0.3 })); m.position.set(x + Math.sin(vip) * l * 0.5, 0.004 + Math.cos(vip) * l * 0.5, z); m.rotation.z = -vip; scene.add(m); return m; };

if (navn === 'ref') {
  const b = P.beaker(250), e = P.erlenmeyer(250), plain = { ...b, marks: [], merke: undefined, felt: undefined, spout: undefined }, pe = { ...e, marks: [], merke: undefined, felt: undefined };
  sett('a', plain, -0.095, 0, kar([])); sett('b', plain, 0, 0, kar([{ volume: V(b, 5.3), sigma: [0.62, 0.07, 0.02], n: 1.335 }])); sett('c', pe, 0.1, 0, kar([{ volume: V(e, 5), sigma: [0.05, 0.5, 0.1], n: 1.335 }]));
} else if (navn === 'del2') {
  start = [0.0, 0.26, 0.95]; mot = [0, 0.07, 0]; if (!q.has('fov')) kamera.fov = 26;
  sett('kar', P.trough(), -0.3, -0.06, kar([{ volume: 1800 }]));
  sett('kalorimeter', P.calorimeter(), -0.1, 0.04, kar([{ volume: 100 }]));
  sett('kyvette', P.cuvette(), -0.02, 0.13, kar([{ volume: 3, sigma: MN.map((x) => x * 0.5) as [number, number, number] }]));
  sett('uror', P.uTube(), 0.07, -0.02, kar([{ volume: 80, sigma: [0.35, 0.1, 0.02] }]));
  sett('sproyte', P.gasSyringe(), 0.18, 0.0, kar([], [], { gass: { sigma: [0.05, 0.3, 1.2], relTetthet: 1.6, damp: 0 } }))?.setStempel(60);
  sett('morter', P.mortar(), 0.3, 0.06, kar([], [{ form: 'pulver', farge: [0.75, 0.7, 0.2], volum: 12, gram: 10 }]));
  sett('brun', P.reagentBottle(500, true), 0.4, -0.08, kar([{ volume: 400 }]), { etikett: 'AgNO3 0,1 mol/L' });
} else if (navn === 'fast') {
  start = [0.0, 0.24, 0.8]; mot = [0, 0.045, 0]; if (!q.has('fov')) kamera.fov = 26;
  const b = P.beaker(100), S = (x: number, z: number, n: string, l: L[], f: Partial<SolidVisual>, o: Partial<VesselVisual> = {}) => sett(n, b, x, z, kar(l, [f], o));
  S(-0.3, 0, 'spiker', [{ volume: 70, sigma: CU }], { sub: 'Fe', form: 'spiker', farge: [0.5, 0.49, 0.47], metallisk: true, gram: 5.4, volum: 0.69, belegg: { farge: [0.75, 0.3, 0.17], metallisk: true, dekning: 0.55, sub: 'Cu' } });
  S(-0.2, 0, 'sink', [{ volume: 60 }], { sub: 'Zn', form: 'granulat', farge: [0.6, 0.62, 0.64], metallisk: true, gram: 8, volum: 1.9 });
  S(-0.1, 0, 'marmor', [{ volume: 60 }], { sub: 'CaCO3', form: 'biter', farge: [0.8, 0.79, 0.75], gram: 12, volum: 7 });
  S(0, 0, 'kobbersulfat', [], { sub: 'CuSO4_5H2O', form: 'krystaller', farge: [0.02, 0.16, 0.6], gram: 10, volum: 6.5 });
  S(0.1, 0, 'magnesium', [{ volume: 60 }], { sub: 'Mg', form: 'band', farge: [0.7, 0.7, 0.72], metallisk: true, gram: 0.12, volum: 0.07 });
  S(0.2, 0, 'kobbertrad', [{ volume: 70, sigma: [0.35, 0.05, 0.02] }], { sub: 'Cu', form: 'trad', farge: [0.86, 0.38, 0.22], metallisk: true, gram: 3, volum: 0.34, belegg: { farge: [0.85, 0.85, 0.87], metallisk: true, dekning: 0.6, sub: 'Ag' } });
  S(0.4, 0, 'strimmel', [{ volume: +(q.get('mL') ?? 55), sigma: CU }], { sub: 'Zn', form: 'strimmel', farge: [0.6, 0.62, 0.64], metallisk: true, gram: 1.3, volum: 0.18, belegg: { farge: [0.16, 0.07, 0.05], metallisk: false, dekning: 0.9, sub: 'Cu' } });
  S(0.3, 0, 'stalull', [], { sub: 'Fe', form: 'fiber', farge: [0.4, 0.39, 0.38], metallisk: true, gram: 1, volum: 0.13 });
} else if (navn === 'fx') { // effektlaget sammen med glass: bobler i væsken, flamme bak og foran, damp over
  start = [0.0, 0.2, 0.7]; mot = [0, 0.07, 0]; if (!q.has('fov')) kamera.fov = 26;
  const F = await import('../src/render/effects/index.ts'), b = P.beaker(250), v = sett('koker', b, 0, 0, kar([{ volume: 150, sigma: CU }], [], { T: 95 }));
  if (v) {
    v.dugg = 0.4; const bo = new F.Bobler(new F.Profil(b.inner)), da = new F.Roeyk('damp', 1, { radius: 0.026 }); da.object.position.y = 0.06; v.group.add(bo.object, da.object); da.fyll();
    const fl = [-0.012, 0.075].map((x, i) => { const f = new F.Bunsenflamme(); f.object.position.set(x, 0.03, i ? 0.07 : -0.09); scene.add(f.object); return f; });
    const g = (dt: number) => { bo.update(dt, { rate: 6, kilde: 'koking', overflate: v.flate.y, sigma: CU }); da.update(dt); fl.forEach((f) => f.update(dt)); };
    v.update(ting[0].vis, 1 / 60); for (let i = 0; i < 90; i++) g(1 / 30); oppdaterFx = g;
  }
} else if (navn === 'skvulp') {
  // ?hva=beger|kolbe|ror|olje|magnet|draape|kar. Bevegelsen følger simulert tid, så den kan filmes med __steg.
  const { sving, rist, flytt, omslag } = await import('../src/render/vessel/bevegelse.ts'), hva = q.get('hva') ?? 'beger', gul: [number, number, number] = [0.004, 0.035, 0.42];
  let tt = 0; if (!q.has('fov')) kamera.fov = 24;
  if (hva === 'beger') {
    start = [0.02, 0.17, 0.5]; mot = [0, 0.042, 0]; const v = sett('beger', P.beaker(250), -0.07, 0, kar([{ volume: tall('mL', 140), sigma: CU, n: 1.34 }]));
    oppdaterFx = (dt) => { tt += dt; const p = tt < 1.6 ? flytt((tt - 0.3) / 0.43, 0.014) : flytt((tt - 2.9) / 0.4, 0.008); v.group.position.x = tt < 1.6 ? -0.07 + 0.14 * p.andel : 0.07 - 0.14 * p.andel; v.group.position.y = p.dy; v.group.rotation.z = 0.02 * Math.sin(tt * 9) * (p.dy > 0.001 ? 1 : 0); };
  } else if (hva === 'kolbe') {
    start = [0, 0.2, 0.5]; mot = [0, 0.06, 0]; const v = sett('kolbe', P.erlenmeyer(250), 0, 0, kar([{ volume: 90, sigma: [0.03, 0.42, 0.1] }]));
    oppdaterFx = (dt) => { tt += dt; const h = sving(tt, omslag(tt, tall('varer', 3.2), 0.7, 0.35)); v.group.position.set(h.dx, h.dy, h.dz); v.group.rotation.set(h.rx, 0, h.rz); };
  } else if (hva === 'ror') {
    start = [0, 0.13, 0.36]; mot = [0, 0.072, 0]; if (!q.has('fov')) kamera.fov = 26;
    const v = sett('ror', P.testTube(), 0, 0, kar([{ volume: 9, sigma: MN.map((x) => x * 0.35) as [number, number, number] }]));
    oppdaterFx = (dt) => { tt += dt; const h = rist(tt, omslag(tt, tall('varer', 1.6), 0.25, 0.2)); v.group.position.set(h.dx, 0.012 + h.dy, h.dz); v.group.rotation.set(h.rx, 0, h.rz + 0.12); };
  } else if (hva === 'olje') {
    start = [0.01, 0.14, 0.48]; mot = [0, 0.042, 0]; const v = sett('olje', P.beaker(250), 0, 0, kar([{ volume: 90, sigma: [0.42, 0.05, 0.02] }, { volume: 80, fase: 'upolar', sigma: gul, n: 1.47, visk: tall('visk', 6) }]));
    oppdaterFx = (dt) => { tt += dt; const s = omslag(tt, tall('varer', 1.8), 0.4, 0.25); v.group.position.x = 0.02 * s * Math.sin(2 * Math.PI * 1.35 * tt); v.group.rotation.z = -0.05 * s * Math.sin(2 * Math.PI * 1.35 * tt); };
  } else if (hva === 'magnet') {
    start = [0, 0.19, 0.46]; mot = [0, 0.045, 0]; const v = sett('magnet', P.beaker(250), 0, 0, kar([{ volume: 170, sigma: CU.map((x) => x * 0.5) as [number, number, number] }])), hv = new MeshPhysicalMaterial({ color: 0xf0f0ec, roughness: 0.4 });
    const m = new Mesh(new CapsuleGeometry(0.0035, 0.018, 8, 20), hv); m.rotation.z = Math.PI / 2; const gr = new Group(); gr.add(m); gr.position.y = 0.0065; v.group.add(gr); v.innhold = true;
    const maal = tall('rpm', 700); let rpm = 0; oppdaterFx = (dt) => { tt += dt; const mal = tt > 0.3 && tt < tall('varer', 6) ? maal : 0; rpm += (mal - rpm) * (1 - Math.exp(-dt / 0.6)); ting[0].vis.omroring = rpm / 900; gr.rotation.y -= (rpm / 60) * 2 * Math.PI * dt; };
  } else if (hva === 'draape') {
    start = [0, 0.17, 0.42]; mot = [0, 0.045, 0]; const F = await import('../src/render/effects/index.ts'), v = sett('draape', P.beaker(250), 0, 0, kar([{ volume: 150 }])), d = new F.Draaper(); scene.add(d.object);
    d.vedTreff = (x, y, z, mL) => { const w = new Vector3(x, y, z); v.treff(w, mL, 1.35); if (mL > 0.01) v.addPlume(w, [0.85, 0.12, 0.45], 0.7); if (mL > 0.01) d.sprut(x, y, z, 3, 0.35); };
    oppdaterFx = (dt) => { tt += dt; d.update(dt, { takt: tall('takt', 1.2), mL: 0.05, x: 0.004, y: 0.15, z: 0.002, maalY: v.flate.y }); };
  } else {
    start = [0, 0.26, 0.75]; mot = [0, 0.03, 0]; const v = sett('kar', P.trough(), 0, 0, kar([{ volume: 1600, sigma: [0.03, 0.006, 0.003] }]));
    oppdaterFx = (dt) => { tt += dt; v.group.position.x = 0.05 * flytt((tt - 0.3) / 0.5, 0).andel; };
  }
} else if (navn === 'effekt') {
  start = [0.0, 0.26, 0.85]; mot = [0, 0.055, 0]; if (!q.has('fov')) kamera.fov = 26;
  const b = P.beaker(250);
  sett('virvel', b, -0.3, 0, kar([{ volume: 170, sigma: CU }], [], { omroring: 0.9 }));
  const v = sett('vippet', b, -0.17, 0, kar([{ volume: 130, sigma: [0.02, 0.5, 1.5] }])); if (v) { v.group.rotation.z = -0.55; v.group.position.y = 0.03; }
  const f = sett('fane', b, -0.02, 0, kar([{ volume: 170 }])); if (f) (window as any).__fane = f;
  sett('solvspeil', P.testTube(), 0.08, 0.06, kar([{ volume: 9 }], [{ sub: 'Ag', form: 'belegg', hvor: 'belegg', metallisk: true, farge: [0.9, 0.9, 0.88], gram: 0.02, volum: 0.002 }]));
  sett('luminol', P.erlenmeyer(250), 0.18, 0, kar([{ volume: 120, emisjon: [0.05, 0.35, 1.6] }]));
  sett('dugg', b, 0.31, 0, kar([{ volume: 100 }], [], { T: 95 })); const d = ting.find((t) => t.navn === 'dugg'); if (d) d.v.dugg = 0.7;
  sett('no2', P.erlenmeyer(100), 0.09, -0.1, kar([{ volume: 20 }], [], { gass: { sigma: [0.03, 0.25, 0.9], relTetthet: 1.6, damp: 0 } }));
} else {
  const b = P.beaker(250), e = P.erlenmeyer(250);
  start = [0.0, 0.3, 1.05]; mot = [0, 0.085, 0]; if (!q.has('fov')) kamera.fov = 26;
  sett('begerglass', b, -0.36, 0.06, kar([{ volume: 150, sigma: CU, n: 1.34 }]), { etikett: q.get('etikett') ?? undefined, rot: 0.2 });
  sett('erlenmeyer', e, -0.24, 0.02, kar([{ volume: 120, sigma: MN }]), { rot: -0.1 });
  sett('melk', P.beaker(100), -0.15, 0.13, kar([{ volume: 60, turbiditet: 9, spredfarge: [0.97, 0.97, 0.96] }]));
  sett('reagensror', P.testTube(), -0.13, -0.03, kar([{ volume: 7, sigma: [0.01, 0.02, 0.05], n: 1.333, turbiditet: 1.6, spredfarge: [0.95, 0.72, 0.05] }], [{ sub: 'PbI2', form: 'bunnfall', farge: [0.86, 0.55, 0.02], volum: 1.6, gram: 1 }, { form: 'bunnfall', hvor: 'svevende', volum: 0.2, gram: 0.1 }]));
  sett('jod', P.separatoryFunnel(), 0.0, -0.05, kar([{ volume: 90, sigma: JOD_AQ }, { volume: 70, fase: 'upolar', sigma: JOD_ORG, n: 1.39 }]));
  sett('malekolbe', P.volumetricFlask(100), -0.055, 0.1, kar([{ volume: 100, sigma: [0.02, 0.3, 2.6] }]));
  sett('malesylinder', P.cylinder(100), 0.1, 0.02, kar([{ volume: 64 }]));
  sett('rundkolbe', P.roundFlask(250), 0.2, -0.05, kar([{ volume: 130, sigma: [0.02, 0.9, 0.35] }]));
  sett('sugekolbe', P.suctionFlask(), 0.24, 0.1, kar([{ volume: 60, sigma: [0.3, 0.02, 0.24] }]));
  sett('byrette', P.burette(), 0.33, -0.06, kar([{ volume: 38, sigma: MN }]));
  sett('urglass', P.dish('urglass'), 0.12, 0.14, kar([], [{ sub: 'CuSO4', form: 'pulver', farge: [0.05, 0.28, 0.62], volum: 1.6, gram: 2 }]));
  sett('flaske', P.reagentBottle(100), 0.4, 0.08, kar([{ volume: 80 }]), { etikett: 'HCl 1,0 M' });
  sett('digel', P.dish('digel'), 0.05, 0.18, kar([], [{ form: 'pulver', farge: [0.02, 0.02, 0.022], volum: 5, gram: 5 }]));
  sett('skaal', P.dish('inndampingsskål'), -0.29, 0.17, kar([{ volume: 30, sigma: [0.4, 0.05, 0.3] }]));
}
if (navn !== 'ref') {
  if (q.has('kun')) {
    const p = ting[0]?.v.profile, h = (p?.height ?? 10) / 100, Rm = Math.max(...(p?.outer ?? [[4, 0]]).map((o) => o[0])) / 100, D = Math.max(h, Rm * 2) * 3.4;
    const k = q.get('kam') ?? 'nær'; mot = [0, h * 0.46, 0]; start = k === 'topp' ? [0, h * 0.5 + D * 0.8, D * 0.62] : k === 'under' ? [0, 0.012, D] : k === 'side' ? [0, h * 0.5, D] : [0, h * 0.5 + D * 0.27, D];
    if (!q.has('fov')) kamera.fov = 22;
  }
}
if (q.has('stav')) stav(ting[0].v.group.position.x - 0.02, 0, 0.32);
if (q.has('mot')) mot = q.get('mot')!.split(',').map(Number) as typeof mot;
if (q.get('kam')?.includes(',')) start = q.get('kam')!.split(',').map(Number) as typeof start;
kamera.position.set(...start);
const kt = new OrbitControls(kamera, canvas); kt.target.set(...mot); kt.update();
for (const k of ['eksponering', 'korn', 'kontrast', 'metning', 'glod', 'vignett', 'dof', 'fokus', 'ao'] as const) if (q.has(k)) pl.innstilling[k] = tall(k, 0);
pl.resize();

let t = 0;
const steg = (dt: number, tegn = true) => { t += dt; oppdaterRom(dt); oppdaterFx(dt); for (const x of ting) x.v.update(x.vis, dt); if (tegn) pl.render(dt); };
Object.assign(window, { __steg: steg, __ting: ting, __pl: pl, __klar: false });
// ?t= hopper fram i tid uten å tegne
for (let i = 0, n = Math.round(tall('t', 0) * 60); i < n; i++) steg(1 / 60, false);
for (let i = 0; i < tall('runder', navn === 'skvulp' ? 1 : 8); i++) steg(1 / 60);
/** Lineære verdier i bildet før tonekurven. */
(window as unknown as { __les: unknown }).__les = (pt: [number, number][]) => pt.map(([x, y]) => { const b = new Uint16Array(4); pl.renderer.readRenderTargetPixels(pl.hdr, x, canvas.height - 1 - y, 1, 1, b); return [x, y, ...[0, 1, 2].map((i) => +DataUtils.fromHalfFloat(b[i]).toFixed(3))]; });
(window as unknown as { __klar: boolean }).__klar = true;
if (!q.has('frys')) { let f = performance.now(); const g = () => { const n = performance.now(); steg(Math.min(0.05, (n - f) / 1000)); f = n; document.getElementById('s')!.textContent = `${pl.niva} ${pl.statistikk.fps.toFixed(0)} fps · ${pl.statistikk.trinn} trinn · ${canvas.width}×${canvas.height}`; requestAnimationFrame(g); }; g(); }
addEventListener('resize', () => pl.resize());
