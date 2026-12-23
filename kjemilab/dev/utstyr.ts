/** Produktfoto av utstyrsmodellene: ?m=vekt&az=30&el=18&zoom=1&s={"T":80}  eller ?m=a,b,c  eller ?m=alle */
import * as T from 'three';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { loadEquipment, makeCable, type KabelType, type UtstyrInstans } from '../src/render/equipment.ts';
import { MODELL_INFO } from '../src/lab/anchors.ts';
import { Pipeline, type Kvalitetsvalg } from '../src/render/pipeline.ts';

const q = new URLSearchParams(location.search), num = (k: string, d: number) => (q.has(k) ? +q.get(k)! : d);
// ?pipe=middels tegner med spillets egen pipeline, så glasset bryter bildet bak seg. Uten er det rask three-tegning.
const lerret = document.createElement('canvas'); lerret.style.cssText = 'display:block;width:100vw;height:100vh'; document.body.append(lerret);
const pipe = q.has('pipe') ? new Pipeline(lerret, (q.get('pipe') || 'middels') as Kvalitetsvalg) : null, r = pipe?.renderer ?? new T.WebGLRenderer({ antialias: true, canvas: lerret });
if (pipe) { pipe.innstilling.eksponering = num('ev', 1.25) * 0.8; pipe.resize(innerWidth, innerHeight, 1); } else { r.setPixelRatio(num('dpr', 1)); r.setSize(innerWidth, innerHeight);
r.toneMapping = T.AgXToneMapping; r.toneMappingExposure = num('ev', 1.25); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; }
const sc = pipe?.scene ?? new T.Scene(), cam = pipe?.kamera ?? new T.PerspectiveCamera(); cam.fov = num('fov', 24); cam.aspect = innerWidth / innerHeight; cam.near = 0.02; cam.updateProjectionMatrix(); if (!pipe) cam.layers.enableAll();
const [hdr, kat] = await Promise.all([new HDRLoader().loadAsync(q.get('hdr') ?? '/dev/utstyr-miljo.hdr'), loadEquipment({ rot: '/assets/', renderer: r })]);
hdr.mapping = T.EquirectangularReflectionMapping; pipe?.setOmgivelse(hdr, { benk: [-4, 4, -4, 4], benkfarge: [0.25, 0.26, 0.26] }); sc.environment = hdr; sc.environmentRotation.y = num('rot', 0.6); sc.background = new T.Color(q.get('bg') ?? '#6f7274');
const benk = new T.Mesh(new T.PlaneGeometry(8, 8), new T.MeshStandardMaterial({ color: q.get('benk') ?? '#8d9092', roughness: 0.42 })); benk.rotation.x = -Math.PI / 2; benk.receiveShadow = true; sc.add(benk); sc.fog = new T.Fog(sc.background as T.Color, 2.5, 6);
const sol = new T.DirectionalLight(0xfff4e6, num('sol', 1.6)); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); sol.shadow.radius = 5; sol.shadow.bias = -0.0002; sol.shadow.normalBias = 0.0006; sc.add(sol, sol.target);

const valgt = q.get('m') === 'alle' || !q.has('m') ? kat.modeller : q.get('m')!.split(','), st = q.has('s') ? JSON.parse(q.get('s')!) : {}, inst: UtstyrInstans[] = [];
// ?v={"lag":[{"volume":3,"sigma":[2,0.4,0.05]}],"faste":[{"volum":0.5,"farge":[0,0.2,0.7],"form":"krystaller"}]} gir verktøyet innhold.
const v0 = q.has('v') ? JSON.parse(q.get('v')!) : null, visuell = v0 && { T: 20, gass: null, bobler: { rate: 0 }, ...v0, lag: (v0.lag ?? []).map((l: object) => ({ fase: 'polar', sigma: [0.004, 0.001, 0], turbiditet: 0, spredfarge: [1, 1, 1], emisjon: [0, 0, 0], ...l })), faste: (v0.faste ?? []).map((l: object) => ({ sub: 'x', form: 'pulver', farge: [0.8, 0.8, 0.8], metallisk: false, gram: 1, volum: 0.5, hvor: 'bunn', ...l })) };
const kontekst = { ...(q.has('k') ? JSON.parse(q.get('k')!) : {}), storrelse: q.get('storrelse') ?? undefined, holdt: q.has('holdt') ? num('holdt', 0) : undefined, ...(visuell ? { visuell } : {}) };
if (q.get('m') === 'alle' || valgt.some((m) => MODELL_INFO[m]?.fil)) await kat.hent('utstyr-strom');
const boks = new T.Box3(); let x = 0, z = 0, hoy = 0; const tomt = num('luft', 0.03);
for (const m of valgt) {
  if (!kat.har(m)) continue;
  const i = kat.make(m, st[m] ?? st, { ...kontekst, ...(st[m]?.k ?? {}) }), info = MODELL_INFO[m], b = info.max[0] - info.min[0]; inst.push(i);
  if (valgt.length > 1) { if (x + b > num('bredde', 1.5)) { x = 0; z -= hoy + 0.05; hoy = 0; } i.object.position.set(x - info.min[0], 0, z); x += b + tomt; hoy = Math.max(hoy, info.max[2] - info.min[2]); }
  if (!info.ligger && info.min[1] < -0.001) i.object.position.y = -info.min[1];
  if (q.has('ligg') && info.ligger) { i.object.rotation.z = -Math.PI / 2; i.object.position.y = -info.min[0]; }
  i.object.rotation.y = num('ry', 0) * Math.PI / 180; sc.add(i.object); i.object.updateMatrixWorld(true);
  boks.union(new T.Box3(new T.Vector3(...info.min), new T.Vector3(...info.max)).applyMatrix4(i.object.matrixWorld));
}
// ?kabel=stromforsyning.pluss>lyspaere.pluss:ledning:b3161a:0.3;…  modellnavn, eller nummer i lista når samme modell er med to ganger
const kabler = (q.get('kabel') ?? '').split(';').filter(Boolean).map((k) => {
  const [ab, type = 'ledning', farge, slakk = '0.3'] = k.split(':'), [a, b] = ab.split('>').map((n) => { const [m, an] = n.split('.'), i = inst.find((x, j) => x.modell === m || String(j) === m); return i?.anker(an) ?? new T.Vector3(...(n.split(',').map(Number) as [number, number, number])); });
  const kb = makeCable(a, b, +slakk, type as KabelType, farge ? { farge: '#' + farge } : {}); sc.add(kb.object); return kb;
});
const c = boks.getCenter(new T.Vector3()), R = boks.getSize(new T.Vector3()).length() / 2;
if (q.has('mot')) c.set(...(q.get('mot')!.split(',').map(Number) as [number, number, number]));
const az = (num('az', 28) * Math.PI) / 180, el = (num('el', 16) * Math.PI) / 180, v = Math.min(cam.fov, cam.fov * cam.aspect) * Math.PI / 180, d = (R / Math.sin(v / 2)) * 1.02 / num('zoom', 1);
cam.position.set(c.x + d * Math.sin(az) * Math.cos(el), c.y + d * Math.sin(el), c.z + d * Math.cos(az) * Math.cos(el)); cam.lookAt(c);
sol.position.copy(c).add(new T.Vector3(-0.5, 1.1, 0.55).multiplyScalar(2)); sol.target.position.copy(c); const S = sol.shadow.camera; S.left = S.bottom = -R * 1.5; S.right = S.top = R * 1.5; S.near = 0.1; S.far = 6;
if (!q.has('m')) document.getElementById('i')!.innerHTML = kat.modeller.map((m) => `<a href="?m=${m}">${m}</a>`).join('');
const tegn = () => (pipe ? pipe.render(1 / 60) : r.render(sc, cam));
(window as any).__steg = (dt: number) => { inst.forEach((i) => i.update(st[i.modell] ?? st, null, dt)); tegn(); };
(window as any).lab = { T, sc, cam, inst, kat, r, tegn, pipe, kabler };
if (!navigator.webdriver) { const o = new OrbitControls(cam, r.domElement); o.target.copy(c); r.setAnimationLoop(() => { o.update(); (window as any).__steg(1 / 60); }); } else { tegn(); await new Promise((f) => requestAnimationFrame(f)); tegn(); }
console.info('trekanter', r.info.render.triangles, 'kall', r.info.render.calls, 'programmer', r.info.programs?.length);
if (pipe && navigator.webdriver) { const om = () => { tegn(); setTimeout(() => requestAnimationFrame(om), 60); }; om(); } // skjermbildet trenger et ferskt bilde i lerretet
(window as any).__klar = [r.info.render.triangles, r.info.render.calls, r.info.programs?.length];
