import { readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ANCHORS, ANCHOR_DIRS, MODELL_INFO } from '../src/lab/anchors.ts';
import { CATALOG } from '../src/lab/catalog.ts';
import { OPPFORSEL } from '../src/render/equipment-oppforsel.ts';
import { MERKE, SKJERM, TRYKK } from '../src/render/equipment-trykk.ts';

const fil = new URL('../public/assets/utstyr.glb', import.meta.url), b = readFileSync(fil), J = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString('utf8'));
const iGlb = new Set<string>(J.nodes.filter((n: any) => n.extras?.modell).map((n: any) => n.extras.modell));

describe('utstyr.glb', () => {
  it('har modell, ankere og mål for alt i katalogen som trenger det', () => {
    const uten = CATALOG.filter((d) => d.modell && !(iGlb.has(d.modell) && ANCHORS[d.modell] && MODELL_INFO[d.modell])).map((d) => d.id);
    expect(uten).toEqual([]);
  });
  it('følger ankertabellen i docs/UTSTYR.md', () => {
    const tabell = readFileSync(new URL('../docs/UTSTYR.md', import.meta.url), 'utf8').split('| modell / id | navn | ankere |')[1].split('\n').filter((l) => /^\| [a-z]/.test(l)), mangler: string[] = [];
    for (const l of tabell) {
      const [ids, , ankere] = l.split('|').slice(1).map((s) => s.trim()); if (ankere === '–') continue;
      const navn = ankere.replace(/hull1 … hull6/, 'hull1, hull6').split(',').map((s) => s.trim().normalize('NFC').replace('ø', 'o'));
      for (const m of ids.split(',').map((s) => s.trim())) for (const a of navn) if (!ANCHORS[m]?.[a]) mangler.push(`${m}.${a}`);
    }
    expect(mangler).toEqual([]);
  });
  it('har enhetsvektorer som retninger', () => {
    for (const [m, r] of Object.entries(ANCHOR_DIRS)) for (const [a, d] of Object.entries(r)) expect(Math.hypot(...d), `${m}.${a}`).toBeCloseTo(1, 2);
  });
  it('holder budsjettet: under 250 000 trekanter og 9 MB', () => {
    let t = 0; for (const m of J.meshes) for (const p of m.primitives) t += J.accessors[p.indices].count / 3;
    expect(t).toBeLessThan(250_000); expect(statSync(fil).size).toBeLessThan(9e6);
  });
  it('har tegnefunksjon for hvert trykk og display', () => {
    const uten = (J.materials as { name: string }[]).map((m) => m.name.split(':')).filter(([t, n]) => n && ((t === 'trykk' && !TRYKK[n]) || (t === 'merke' && !MERKE[n]) || ((t === 'lcd' || t === 'led') && !SKJERM[n]))).map((x) => x.join(':'));
    expect(uten).toEqual([]);
  });
  it('har oppførsel for alt med tilstand', () => {
    const uten = CATALOG.filter((d) => d.modell && Object.keys(d.state ?? {}).length && !OPPFORSEL[d.modell]).map((d) => d.id);
    expect(uten.filter((u) => !['stativ', 'reagensrorstativ', 'trefot', 'stativring', 'saltbro', 'destillasjonsbro', 'phelektrode'].includes(u))).toEqual([]);
  });
});
