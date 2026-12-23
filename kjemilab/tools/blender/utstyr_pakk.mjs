// Komprimerer en utstyrspakke med meshopt (EXT_meshopt_compression), på stedet: node utstyr_pakk.mjs <fil.glb>
// Rekkefølgen på trekanter og hjørner legges om for tetthet, og posisjonene rundes til 2^-18 m (0,004 mm). Noder, ankere og materialer røres ikke.
import { readFileSync, writeFileSync } from 'node:fs';
import { MeshoptEncoder as E } from 'meshoptimizer';
await E.ready;
const fil = process.argv[2], inn = readFileSync(fil), jl = inn.readUInt32LE(12), J = JSON.parse(inn.subarray(20, 20 + jl).toString()), B = inn.subarray(28 + jl);
if (J.extensionsRequired.includes('EXT_meshopt_compression')) { console.log('allerede pakket'); process.exit(0); }
const S = 2 ** 18, ut = [], V = J.bufferViews, sett = new Set(); let lengde = 0, raa = 0;
const legg = (d) => { const fra = lengde; ut.push(Buffer.from(d)); lengde += d.length; const p = (4 - (lengde % 4)) % 4; ut.push(Buffer.alloc(p)); lengde += p; return fra; };
for (const m of J.meshes) for (const p of m.primitives) {
  const a = J.accessors[p.attributes.POSITION], i = J.accessors[p.indices], vb = V[a.bufferView], ib = V[i.bufferView]; if (sett.has(vb)) continue; sett.add(vb);
  const st = vb.byteStride, n = a.count, v = Uint8Array.from(B.subarray(vb.byteOffset, vb.byteOffset + n * st)), kilde = B.subarray(ib.byteOffset, ib.byteOffset + ib.byteLength), bred = i.componentType === 5125;
  const I = Uint32Array.from({ length: i.count }, (_, k) => (bred ? kilde.readUInt32LE(k * 4) : kilde.readUInt16LE(k * 2)));
  const [om, unike] = E.reorderMesh(I, true, true); if (unike !== n) throw new Error(`${m.name}: ${n - unike} ubrukte hjørner`);
  const w = new Uint8Array(n * st), fv = new DataView(v.buffer), fw = new DataView(w.buffer);
  for (let k = 0; k < n; k++) { w.set(v.subarray(k * st, k * st + st), om[k] * st); for (let c = 0; c < 3; c++) fw.setFloat32(om[k] * st + c * 4, Math.round(fv.getFloat32(k * st + c * 4, true) * S) / S, true); }
  const ny = bred ? I : Uint16Array.from(I), is = bred ? 4 : 2, ve = E.encodeVertexBuffer(w, n, st), ie = E.encodeIndexBuffer(new Uint8Array(ny.buffer), i.count, is);
  for (const [b, d, count, byteStride, mode] of [[vb, ve, n, st, 'ATTRIBUTES'], [ib, ie, i.count, is, 'TRIANGLES']]) { b.buffer = 1; b.byteOffset = raa; b.byteLength = count * byteStride; raa += b.byteLength + ((4 - (b.byteLength % 4)) % 4); b.extensions = { EXT_meshopt_compression: { buffer: 0, byteOffset: legg(d), byteLength: d.length, byteStride, mode, count } }; }
  const mm = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]; for (let k = 0; k < n; k++) for (let c = 0; c < 3; c++) { const x = fw.getFloat32(k * st + c * 4, true); mm[c] = Math.min(mm[c], x); mm[c + 3] = Math.max(mm[c + 3], x); } a.min = mm.slice(0, 3); a.max = mm.slice(3);
}
if (V.some((b) => !b.extensions)) throw new Error('buffervisning uten meshopt');
J.extensionsUsed.push('EXT_meshopt_compression'); J.extensionsRequired.push('EXT_meshopt_compression'); J.buffers = [{ byteLength: lengde }, { byteLength: raa, extensions: { EXT_meshopt_compression: { fallback: true } } }];
let js = Buffer.from(JSON.stringify(J)); js = Buffer.concat([js, Buffer.alloc((4 - (js.length % 4)) % 4, 32)]); const bin = Buffer.concat(ut), h = Buffer.alloc(20), h2 = Buffer.alloc(8);
h.write('glTF', 0); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + js.length + bin.length, 8); h.writeUInt32LE(js.length, 12); h.write('JSON', 16); h2.writeUInt32LE(bin.length, 0); h2.write('BIN\0', 4, 'latin1');
writeFileSync(fil, Buffer.concat([h, js, h2, bin])); console.log(`${fil}: ${(inn.length / 1e6).toFixed(2)} → ${((28 + js.length + bin.length) / 1e6).toFixed(2)} MB med meshopt`);
