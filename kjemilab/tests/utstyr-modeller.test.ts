import { readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ANCHORS, ANCHOR_DIRS, MODELL_INFO } from '../src/lab/anchors.ts';
import { CATALOG } from '../src/lab/catalog.ts';
import { OPPFORSEL } from '../src/render/equipment-oppforsel.ts';
import { ALLE_MERKER, ALLE_TRYKK, fargeringer, RINGFARGE } from '../src/render/equipment-trykk-strom.ts';
import { MM_VINKEL, SKJERM } from '../src/render/equipment-trykk.ts';
import { SKJERM_EKSTRA } from '../src/render/equipment-trykk-ekstra.ts';

const les = (navn: string) => { const fil = new URL(`../public/assets/${navn}.glb`, import.meta.url), b = readFileSync(fil); return { fil, J: JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString('utf8')) }; };
const SETT = [{ navn: 'utstyr', ...les('utstyr'), trekanter: 250_000, mb: 9 }, { navn: 'utstyr-strom', ...les('utstyr-strom'), trekanter: 150_000, mb: 4 }, { navn: 'utstyr-ekstra', ...les('utstyr-ekstra'), trekanter: 150_000, mb: 3 }, { navn: 'utstyr-fag', ...les('utstyr-fag'), trekanter: 80_000, mb: 2 }];
const iGlb = new Set<string>(SETT.map((x) => x.J).flatMap((j) => j.nodes.filter((n: any) => n.extras?.modell).map((n: any) => n.extras.modell)));

describe('utstyr.glb', () => {
  it('har modell, ankere og mål for alt i katalogen som trenger det', () => {
    const uten = CATALOG.flatMap((d) => [d, ...(d.lokkmodell ? [{ ...d, modell: d.lokkmodell }] : [])]).filter((d) => d.modell && !(iGlb.has(d.modell) && ANCHORS[d.modell] && MODELL_INFO[d.modell])).map((d) => d.id);
    expect(uten).toEqual([]);
  });
  it('følger ankertabellen i docs/UTSTYR.md', () => {
    const tabell = readFileSync(new URL('../docs/UTSTYR.md', import.meta.url), 'utf8').split('| modell / id | navn | ankere |')[1].split('\n').filter((l) => /^\| [a-z]/.test(l) && !/^\| (modell \/ )?id \|/.test(l)), mangler: string[] = [];
    for (const l of tabell) {
      const kol = l.split('|').slice(1, -1).map((s) => s.trim()), ids = kol[0], ankere = kol.at(-1)!.replace(/ \([^)]*\)/g, ''); if (ankere === '–') continue;
      const navn = ankere.replace(/hull1 … hull6/, 'hull1, hull6').split(',').map((s) => s.trim().normalize('NFC').replace('ø', 'o'));
      for (const m of ids.split(',').map((s) => s.trim())) for (const a of navn) if (!ANCHORS[m]?.[a]) mangler.push(`${m}.${a}`);
    }
    expect(mangler).toEqual([]);
  });
  it('har enhetsvektorer som retninger', () => {
    for (const [m, r] of Object.entries(ANCHOR_DIRS)) for (const [a, d] of Object.entries(r)) expect(Math.hypot(...d), `${m}.${a}`).toBeCloseTo(1, 2);
  });
  it.each(SETT)('$navn holder budsjettet: under $trekanter trekanter og $mb MB', ({ fil, J, trekanter, mb }) => {
    let t = 0; for (const m of J.meshes) for (const p of m.primitives) t += J.accessors[p.indices].count / 3;
    expect(t).toBeLessThan(trekanter); expect(statSync(fil).size).toBeLessThan(mb * 1e6);
  });
  it.each(SETT)('$navn har tegnefunksjon for hvert trykk og display', ({ J }) => {
    const uten = (J.materials as { name: string }[]).map((m) => m.name.split(':')).filter(([t, n]) => n && ((t === 'trykk' && !ALLE_TRYKK[n]) || (t === 'merke' && !ALLE_MERKER[n]) || ((t === 'lcd' || (t === 'led' && !/^(brikke|linse)/.test(n))) && !SKJERM[n] && !SKJERM_EKSTRA[n]))).map((x) => x.join(':'));
    expect(uten).toEqual([]);
  });
  it('sier hvilken fil hver modell ligger i', () => {
    for (const { navn, J } of SETT) for (const n of J.nodes) { const m = n.extras?.modell; if (m) expect(MODELL_INFO[m]?.fil ?? 'utstyr', m).toBe(navn); }
  });
  it('har oppførsel for alt med tilstand', () => {
    const uten = CATALOG.filter((d) => d.modell && Object.keys(d.state ?? {}).length && !OPPFORSEL[d.modell]).map((d) => d.id);
    expect(uten.filter((u) => !['stativ', 'reagensrorstativ', 'trefot', 'stativring', 'saltbro', 'destillasjonsbro', 'phelektrode'].includes(u))).toEqual([]);
  });
});

describe('trykk på strømlærekomponentene', () => {
  const nr = (o: number) => fargeringer(o).map((f) => { const i = RINGFARGE.indexOf(f); return i < 0 ? f : i; });
  it.each([[1, [1, 0, 'gull', 'gull']], [4.7, [4, 7, 'gull', 'gull']], [10, [1, 0, 0, 'gull']], [47, [4, 7, 0, 'gull']], [100, [1, 0, 1, 'gull']], [330, [3, 3, 1, 'gull']], [2200, [2, 2, 2, 'gull']], [4700, [4, 7, 2, 'gull']], [10000, [1, 0, 3, 'gull']]] as [number, (number | string)[]][])('%d ohm har riktige fargeringer', (o, r) => expect(nr(o)).toEqual(r));
  it('har en stilling på dreiebryteren for hver måleart', () => { for (const m of ['V', 'mV', 'mA', 'A', 'ohm']) expect(MM_VINKEL[m], m).toBeTypeOf('number'); expect(ANCHORS.multimeter).toMatchObject({ pluss: expect.any(Array), pluss_a: expect.any(Array), pluss_ma: expect.any(Array) }); });
});
