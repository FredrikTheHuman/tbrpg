import { BufferAttribute, BufferGeometry } from 'three';

/**
 * Deler trekanter med sider over `maks`. En trekant på et par meter som går bak kameraet, får litt unøyaktig dybde når den klippes. Skyggen under
 * et glass ligger 0,4 mm over benken og ble da borte i den ene halvdelen. Sider som deles av to trekanter, halveres likt i begge, så det blir ingen sprekker.
 */
export function delOpp(g: BufferGeometry, maks: number): BufferGeometry {
  const navn = Object.keys(g.attributes), A = navn.map((n) => g.attributes[n]), n = g.index ? g.index.count : g.attributes.position.count, start: number[] = [];
  A.reduce((s, a, i) => ((start[i] = s), s + a.itemSize), 0); const ip = start[navn.indexOf('position')];
  const hjorne = (i: number): number[] => { const k = g.index ? g.index.getX(i) : i; return A.flatMap((a) => Array.from({ length: a.itemSize }, (_, c) => a.getComponent(k, c))); };
  const ko: number[][][] = [], ut: number[][] = [], side = (a: number[], b: number[]) => Math.hypot(a[ip] - b[ip], a[ip + 1] - b[ip + 1], a[ip + 2] - b[ip + 2]);
  for (let i = 0; i < n; i += 3) ko.push([hjorne(i), hjorne(i + 1), hjorne(i + 2)]);
  while (ko.length) {
    const t = ko.pop()!, L = [0, 1, 2].map((k) => side(t[k], t[(k + 1) % 3])), k = L.indexOf(Math.max(...L)); if (L[k] <= maks) { ut.push(...t); continue; }
    const a = t[k], b = t[(k + 1) % 3], c = t[(k + 2) % 3], m = a.map((v, j) => (v + b[j]) / 2); ko.push([a, m, c], [m, b, c]);
  }
  const d = new BufferGeometry(); A.forEach((a, i) => { const s = a.itemSize, v = new Float32Array(ut.length * s); ut.forEach((h, j) => { for (let c = 0; c < s; c++) v[j * s + c] = h[start[i] + c]; }); d.setAttribute(navn[i], new BufferAttribute(v, s)); });
  return d;
}
