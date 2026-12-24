/**
 * Små tilpasninger av modellene når de er lastet: hodet på en klemme skilles ut, så det kan dreies om stanga si og følge et glass på skrå,
 * og den nederste slangestussen på kjøleren pekes ned, så vannet går inn nederst og ut øverst. Allongen på kjøleren bygges her.
 */
import { BufferAttribute, BufferGeometry, Group, Matrix4, Mesh, Vector3, type InterleavedBufferAttribute, type Material, type Object3D } from 'three';
import { ALLONGE, allongebue } from '../lab/kjoling.ts';
import { erMesh } from './equipment-material.ts';
import { mot, tall, type Oppforsel } from './equipment-hjelp.ts';
import { klemAapning } from './equipment-innhold.ts';

/** Midten av klemmestanga over undersiden av modellen, m, og hvor muffa slutter og hodet begynner. */
const STANG_Y = 0.015, KUTT: Record<string, number> = { klemme: 0.058, kolbeklemme: 0.14 };
const _p = new Vector3(), _m = new Matrix4();

/** Kjøres én gang på hver lastet modell. */
export function tilpass(modell: string, rot: Object3D): void { if (KUTT[modell]) skillHodet(rot, KUTT[modell]); else if (modell === 'liebigkjoler') snuStussen(rot); }

function skillHodet(rot: Object3D, kutt: number): void {
  rot.updateMatrixWorld(true); const inv = rot.matrixWorld.clone().invert(), hode = new Group(); hode.position.set(0, STANG_Y, 0); hode.userData = { del: 'hode', akse: [0, 0, 1] };
  for (const o of [...rot.children]) {
    if (/^finger/.test(o.userData.del as string)) { o.position.y -= STANG_Y; hode.add(o); continue; } if (!erMesh(o) || o.userData.del) continue;
    const g = o.geometry, P = g.getAttribute('position'), I = g.index!, M = _m.multiplyMatrices(inv, o.matrixWorld), bak: number[] = [], foran: number[] = [];
    for (let i = 0; i < I.count; i += 3) { let z = 0; for (let k = 0; k < 3; k++) z += _p.fromBufferAttribute(P, I.getX(i + k)).applyMatrix4(M).z / 3; (z > kutt ? foran : bak).push(I.getX(i), I.getX(i + 1), I.getX(i + 2)); }
    if (!foran.length) continue; const del = (ix: number[]) => { const n = new BufferGeometry(); for (const k in g.attributes) n.setAttribute(k, g.attributes[k]); n.setIndex(ix); return n; };
    const f = new Mesh(del(foran), o.material); f.position.copy(o.position); f.quaternion.copy(o.quaternion); f.scale.copy(o.scale); f.position.y -= STANG_Y; hode.add(f); if (bak.length) o.geometry = del(bak); else rot.remove(o);
  }
  rot.add(hode);
}

/** Stussen nederst dreies en halv omdreining om aksen til kjøleren. Peker den alt den veien, røres ingenting. */
function snuStussen(rot: Object3D): void {
  rot.updateMatrixWorld(true); const inv = rot.matrixWorld.clone().invert();
  rot.traverse((o) => {
    if (!erMesh(o) || !/^glass/.test((o.material as Material).name)) return; const g = o.geometry, M = _m.multiplyMatrices(inv, o.matrixWorld).clone(), P = g.getAttribute('position') as BufferAttribute | InterleavedBufferAttribute, I = g.index!;
    // Stussen er et eget skall. Finn hjørnene som henger sammen med dem ytterst.
    const ned = Int32Array.from({ length: P.count }, (_, i) => i), finn = (i: number): number => { while (ned[i] !== i) i = ned[i] = ned[ned[i]]; return i; }; for (let i = 0; i < I.count; i += 3) { const a = finn(I.getX(i)); ned[finn(I.getX(i + 1))] = a; ned[finn(I.getX(i + 2))] = a; }
    const sted = new Map<string, number>(); for (let i = 0; i < P.count; i++) { const k = `${P.getX(i).toFixed(5)},${P.getY(i).toFixed(5)},${P.getZ(i).toFixed(5)}`, a = sted.get(k); if (a === undefined) sted.set(k, i); else ned[finn(i)] = finn(a); }
    const skall = new Set<number>(); for (let i = 0; i < P.count; i++) { _p.fromBufferAttribute(P, i).applyMatrix4(M); if (_p.x > 0.03 && Math.abs(_p.y - 0.082) < 0.01) skall.add(finn(i)); } if (!skall.size) return;
    const N = g.getAttribute('normal') as BufferAttribute, nP = new Float32Array(P.count * 3), nN = new Float32Array(P.count * 3), n = new BufferGeometry(), Mi = M.clone().invert();
    for (let i = 0; i < P.count; i++) { const snu = skall.has(finn(i)); _p.fromBufferAttribute(P, i); if (snu) { _p.applyMatrix4(M); _p.x *= -1; _p.z *= -1; _p.applyMatrix4(Mi); } _p.toArray(nP, i * 3); const s = snu ? -1 : 1; nN[i * 3] = N.getX(i) * s; nN[i * 3 + 1] = N.getY(i); nN[i * 3 + 2] = N.getZ(i) * s; }
    for (const k in g.attributes) n.setAttribute(k, g.attributes[k]); n.setAttribute('position', new BufferAttribute(nP, 3)); n.setAttribute('normal', new BufferAttribute(nN, 3)); n.setIndex(I); o.geometry = n;
  });
}

/** Kjever som følger det de holder rundt, på et hode som er dreid like mye som glasset er på skrå. */
export const fingerklemme = (modellert: number, arm: number, tom: number): Oppforsel => (r) => {
  const f = klemAapning(r, 'finger_h', 'finger_v', 'x', modellert, arm); let d = -1, v = 9;
  return (s, _a, dt, k) => { const m = k.holdt ?? tom, w = (-tall(s.vinkel) * Math.PI) / 180; if (d < 0) { d = m; v = w; } else { d = mot(d, m, dt, 0.12); v = mot(v, w, dt, 0.15); } f(d); r.drei('hode', v); };
};

// ---------------------------------------------------------------- allongen

/** [avstand langs røret fra toppen, m, ytre radius, indre radius], mm. Hylsa går rundt slipet på kjøleren. */
const HYLSE = [[0, 9.3, 7.7], [2.2, 9.4, 7.6], [4, 8.8, 7.5], [27, 8.3, 7.0], [33, 7.8, 6.5], [40, 6.4, 5.2], [47, 5.4, 4.35]] as const;
function allongegeometri(L: number, m = 20): BufferGeometry {
  const { topp, rett, ned } = ALLONGE, C: { p: number[]; t: number[]; R: number; r: number }[] = [], ny = (p: readonly number[], t: readonly number[], R: number, r: number) => C.push({ p: [...p], t: [...t], R: R * 1e-3, r: r * 1e-3 });
  for (const [s, R, r] of HYLSE) ny([0, topp - s * 1e-3], [0, -1], R, r); ny([0, -rett], [0, -1], 5.4, 4.3);
  for (let i = 1; i <= 10; i++) { const a = allongebue((i - 0.5) / 10), b = allongebue(i / 10), c = allongebue((i + 0.5) / 10), l = Math.hypot(c[0] - a[0], c[1] - a[1]); ny(b, i === 10 ? ned : [(c[0] - a[0]) / l, (c[1] - a[1]) / l], 5.4, 4.3); }
  const e = allongebue(1), til = (s: number) => [e[0] + ned[0] * s, e[1] + ned[1] * s]; ny(til(L * 0.5), ned, 5.3, 4.2); ny(til(L - 0.012), ned, 5.1, 4.1); ny(til(L - 0.0008), ned, 4.3, 3.4);
  const K = [...C.map((c) => ({ ...c, q: c.R })), ...[...C].reverse().map((c, i) => ({ ...c, q: i ? c.r : c.r + 0.0002 }))], n = K.length, P = new Float32Array(n * m * 3), idx: number[] = [];
  K.forEach((c, i) => { for (let j = 0; j < m; j++) { const w = (j / m) * 2 * Math.PI, x = Math.cos(w) * c.q, k = (i * m + j) * 3; P[k] = c.p[0] - c.t[1] * x; P[k + 1] = c.p[1] + c.t[0] * x; P[k + 2] = Math.sin(w) * c.q; } });
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * m + j, b = i * m + ((j + 1) % m), c = ((i + 1) % n) * m + j, d = ((i + 1) % n) * m + ((j + 1) % m); idx.push(a, c, b, b, c, d); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(P, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

export const liebigkjoler: Oppforsel = (r) => {
  const v = r.vaeske('vann'), glass = r.medMat('glass')[0]; let h = 1, L = 0.06; const ror = glass && new Mesh(allongegeometri(L), glass.material);
  if (ror) { ror.name = 'allonge'; ror.visible = false; ror.layers.mask = glass.layers.mask; ror.renderOrder = glass.renderOrder; r.object.add(ror); r.nyePick.push(ror); r.egne.push({ dispose: () => ror.geometry.dispose() }); }
  const allonge = (l: number | null) => { if (!ror) return; ror.visible = l !== null; if (l === null || Math.abs(l - L) < 1e-4) return; L = l; ror.geometry.dispose(); ror.geometry = allongegeometri(l); };
  return (s, _a, dt) => { h = mot(h, s.vann === false ? 0 : 1, dt, 1.2); v?.settHoyde(h > 0.995 ? 9 : 0.06 + 0.244 * h); r.vis('vann', h > 0.01); allonge(typeof s.allonge === 'number' ? s.allonge : null); };
};
