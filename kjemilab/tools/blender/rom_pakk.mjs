// Komprimerer rom_raa.glb (meshopt + kvantisering) til public/assets/rom.glb.
// node rom_pakk.mjs <arbeidsmappe med npm/node_modules>   (krever @gltf-transform/* og meshoptimizer der)
import { createRequire } from 'node:module';
import { statSync } from 'node:fs';
import { resolve } from 'node:path';
const ARB = process.argv[2], req = createRequire(resolve(ARB, 'npm/x.js'));
const { NodeIO } = await import(req.resolve('@gltf-transform/core')), { ALL_EXTENSIONS } = await import(req.resolve('@gltf-transform/extensions')), F = await import(req.resolve('@gltf-transform/functions'));
const { MeshoptEncoder, MeshoptDecoder } = await import(req.resolve('meshoptimizer')); await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const d = await io.read(resolve(ARB, 'rom_raa.glb')), ut = resolve(process.env.ROM_UT ?? resolve(import.meta.dirname, '../../public/assets'), 'rom.glb');
// Materialer uten bilder trenger ingen UV0; lysmap-UV (TEXCOORD_1) finnes bare på rom_A.
for (const m of d.getRoot().listMeshes()) for (const p of m.listPrimitives()) {
  const mat = p.getMaterial(), tex = mat && (mat.getBaseColorTexture() || mat.getNormalTexture() || mat.getMetallicRoughnessTexture()), navn = mat?.getName() ?? '';
  if (!tex && !navn.startsWith('benkeplate')) { const uv1 = p.getAttribute('TEXCOORD_1'); if (!uv1) p.setAttribute('TEXCOORD_0', null); }
  if (navn.startsWith('glass')) for (const s of p.listSemantics()) if (!['POSITION', 'NORMAL'].includes(s)) p.setAttribute(s, null);
}
await d.transform(F.dedup({ propertyTypes: ['Accessor', 'Mesh', 'Texture'] }), F.prune({ keepAttributes: true }), F.weld(), F.meshopt({ encoder: MeshoptEncoder, level: 'high', quantizePosition: 15, quantizeNormal: 10, quantizeTexcoord: 14, quantizeGeneric: 12 }));
await io.write(ut, d);
for (const m of d.getRoot().listMeshes()) { let t = 0, v = 0; for (const p of m.listPrimitives()) { t += p.getIndices().getCount() / 3; v += p.getAttribute('POSITION').getCount(); } console.log(m.getName(), 'primitiver', m.listPrimitives().length, 'trekanter', t, 'hjørner', v, m.listPrimitives()[0].listSemantics().join(' ')); }
console.log(d.getRoot().listTextures().map((t) => `${t.getName()} ${t.getSize()} ${(t.getImage().byteLength / 1024) | 0}k`).join('\n')); console.log(ut, (statSync(ut).size / 1024) | 0, 'kB');
