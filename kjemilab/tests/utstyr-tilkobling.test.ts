/** Gasslanger fra brennerne til gasskranene og nettledninger over bakkanten av benken. */
import { readFileSync } from 'node:fs';
import { Mesh, Raycaster, Vector3, type BufferAttribute } from 'three';
import { describe, expect, it } from 'vitest';
import { FORSOK } from '../src/handbook/index.ts';
import { Runner } from '../src/handbook/runner.ts';
import { ANCHORS } from '../src/lab/anchors.ts';
import { CATALOG } from '../src/lab/catalog.ts';
import { World } from '../src/lab/world.ts';
import { hindreFor } from '../src/render/scene/faste.ts';
import { KORT, kortplass } from '../src/render/scene/merkelapp.ts';
import { fordelUtlop, KRANER, legg, minsteBue, sirkel, utenfor, UTLOP } from '../src/render/scene/legging.ts';
import { lagLab } from './lab-hjelp.ts';
import { lagBenk, type Benk } from './tilkobling-hjelp.ts';

const linje = (b: Benk, id: string) => [...b.faste.linjer()].find((l) => l.id === id)! as unknown as { r: number; utlop?: number; punkter: Vector3[] };
const nett = (b: Benk) => { const L: Mesh[] = []; b.faste.gruppe.traverse((o) => { if (o instanceof Mesh) L.push(o); }); return L; };
const versjoner = (b: Benk) => nett(b).map((m) => (m.geometry.attributes.position as BufferAttribute).version).join();
/** Minste avstand fra slangen til det som står på benken, m. Under 0 går den inn i noe. De tre ytterste punktene sitter fast. */
const klaring = (b: Benk, id: string) => { const l = linje(b, id), H = [...b.ting.values()].flatMap(hindreFor).filter((h) => h.topp > 0.018); let d = Infinity; l.punkter.forEach((p, i) => { if (i > 2 && i < l.punkter.length - 3 && p.y > 0) for (const h of H) d = Math.min(d, utenfor(h, p.x, p.z) - l.r); }); return d; };

/** Høydeforskjellen i hvert kryss mellom to linjer på benken, sett ovenfra. */
const kryss = (P: readonly Vector3[], Q: readonly Vector3[]): number[] => {
  const ut: number[] = [];
  for (let i = 1; i < P.length; i++) for (let k = 1; k < Q.length; k++) {
    const a = P[i - 1], b = P[i], c = Q[k - 1], d = Q[k], D = (b.x - a.x) * (d.z - c.z) - (b.z - a.z) * (d.x - c.x); if (Math.abs(D) < 1e-12) continue;
    const t = ((c.x - a.x) * (d.z - c.z) - (c.z - a.z) * (d.x - c.x)) / D, u = ((c.x - a.x) * (b.z - a.z) - (c.z - a.z) * (b.x - a.x)) / D, y = a.y + (b.y - a.y) * t, w = c.y + (d.y - c.y) * u; if (t >= 0 && t <= 1 && u >= 0 && u <= 1 && w > 0 && y > 0) ut.push(Math.abs(y - w));
  }
  return ut;
};

describe('utløpene på gasskranene', () => {
  it('står der kranene er modellert i rommet', () => {
    const kode = readFileSync(new URL('../tools/blender/rom_modell.py', import.meta.url), 'utf8');
    for (const [x, z] of KRANER) expect(kode).toContain(`gasskran(${x < 0 ? '-' : ''}${Math.abs(x)}, ${String(z).replace('0.', '.')})`);
    expect(UTLOP).toHaveLength(4);
  });
  it('gir hver brenner det nærmeste ledige utløpet, og aldri to det samme', () => {
    const b = (id: string, x: number, z = 0.05) => ({ id, x, z, loftet: false }), en = fordelUtlop([b('a', -0.4)]), to = fordelUtlop([b('a', 0.4), b('b', 0.5)]), fem = fordelUtlop([-0.6, -0.3, 0, 0.3, 0.6].map((x, i) => b(`b${i}`, x)));
    expect(UTLOP[en.get('a')!]).toMatchObject({ side: 1 }); expect(UTLOP[en.get('a')!].x).toBeLessThan(0);
    expect(UTLOP[to.get('a')!].x).toBeGreaterThan(0.9); expect(UTLOP[to.get('b')!].x).toBeGreaterThan(0.9); expect(to.get('a')).not.toBe(to.get('b'));
    expect(new Set(fem.values()).size).toBe(4); expect(fem.size).toBe(4);
  });
  it('lar slangen sitte mens brenneren bæres, og bytter først når den står langt nærmere et annet', () => {
    const foer = fordelUtlop([{ id: 'a', x: -0.5, z: 0, loftet: false }]), baeres = fordelUtlop([{ id: 'a', x: 0.8, z: 0, loftet: true }], foer);
    expect(baeres).toEqual(foer); expect(UTLOP[fordelUtlop([{ id: 'a', x: 0.8, z: 0, loftet: false }], foer).get('a')!].x).toBeGreaterThan(0.9);
    expect(fordelUtlop([{ id: 'a', x: 0.1, z: 0, loftet: false }], foer)).toEqual(foer);
  });
});

describe('hva som har nettledning', () => {
  it('gjelder alt som går på strøm fra veggen, og ikke det som har batteri', () => {
    const med = CATALOG.filter((d) => d.modell && ANCHORS[d.modell]?.nett).map((d) => d.id).sort();
    expect(med).toEqual(['analysevekt', 'phmeter', 'plantelampe', 'smeltepunktapparat', 'spektrofotometer', 'stromforsyning', 'torkeskap', 'uvlampe', 'varmeplate', 'vekt']);
    for (const id of ['multimeter', 'temperatursensor', 'konduktivitetsmaler', 'stoppeklokke', 'batteri']) expect(med).not.toContain(id);
  });
});

describe('veien over benken', () => {
  const fra = { p: [-0.02, 0.0345, 0.05] as [number, number, number], d: [-1, 0] as [number, number] }, u = UTLOP[2], til = { p: [u.x - u.side * 0.024, u.y, u.z] as [number, number, number], d: [u.side, 0] as [number, number] }, v = { fra, til, r: 0.0065, n: 56, stivhet: 0.055, rett: 0.024, hindre: [], andre: [] };
  it('begynner og slutter i festene, ligger på benken og har buer en gummislange tåler', () => {
    const P = legg(v); expect(P).toHaveLength(56); P[0].forEach((x, i) => expect(x).toBeCloseTo(fra.p[i], 6)); P[55].forEach((x, i) => expect(x).toBeCloseTo(til.p[i], 6));
    for (const p of P) { expect(p[1]).toBeGreaterThan(0.0064); expect(p[2]).toBeGreaterThan(-0.42); } expect(P.filter((p) => p[1] < 0.007).length).toBeGreaterThan(25); expect(minsteBue(P)).toBeGreaterThan(0.025);
  });
  it('går bak det som står på benken i stedet for foran', () => { const P = legg({ ...v, hindre: [sirkel(0.4, -0.05, 0.08)] }); for (const p of P) if (Math.abs(p[0] - 0.4) < 0.08) expect(p[2]).toBeLessThan(-0.12); });
  it('legger seg over en ledning den må krysse', () => {
    const under = { r: 0.0032, punkter: Array.from({ length: 30 }, (_, i) => ({ x: 0.5, y: 0.0032, z: -0.41 + i * 0.027 })) }, P = legg({ ...v, andre: [under] }); let sett = 0;
    for (let i = 1; i < P.length; i++) { const [a, c] = [P[i - 1], P[i]]; if ((a[0] - 0.5) * (c[0] - 0.5) <= 0) { sett++; expect(a[1] + ((0.5 - a[0]) / (c[0] - a[0])) * (c[1] - a[1])).toBeGreaterThan(0.0032 * 2 + 0.0065 - 0.001); } } expect(sett).toBeGreaterThan(0); // høyden akkurat i krysset
  });
  it('henger ned bak benken når ledningen skal til gulvet', () => { const P = legg({ fra: { p: [0, 0.032, -0.2], d: [0, -1] }, r: 0.0032, n: 30, stivhet: 0.035, rett: 0.004, hindre: [], andre: [] }), s = P[P.length - 1]; expect(s[1]).toBeLessThan(-0.1); expect(P.every((p) => p[1] > 0 || p[2] < -0.42 || p[1] < -0.022)).toBe(true); });
});

describe('slangen på benken', () => {
  const brenner = (x = 0) => { const l = lagLab(); l.ta('bunsenbrenner', 'br', x, 0.05); const b = lagBenk(l.w); b.gaa(1); return { l, b }; };
  it('kan ikke velges, og finnes ikke i labverdenen', () => {
    const { l, b } = brenner(), m = nett(b)[0], p = linje(b, 'br').punkter[25], r = new Raycaster(new Vector3(p.x, 0.5, p.z), new Vector3(0, -1, 0));
    expect(m).toBeTruthy(); expect(r.intersectObject(b.scene, true)).toHaveLength(0); expect([...l.w.objects.keys()]).toEqual(['br']); expect(l.w.tubes).toHaveLength(0);
    l.ta('begerglass', 'bg', p.x, p.z); expect(Math.hypot(l.w.objekt('bg')!.pos[0] - p.x, l.w.objekt('bg')!.pos[2] - p.z)).toBeLessThan(1e-6); // glasset får stå der slangen lå
    b.gaa(1); expect(klaring(b, 'br')).toBeGreaterThan(0);
  });
  it('ligger helt stille når ingenting flyttes', () => { const { b } = brenner(); expect(b.faste.rolig).toBe(true); const n = versjoner(b); b.gaa(2); expect(versjoner(b)).toBe(n); });
  it('går ut mellom beina på trefoten', () => {
    const l = lagLab(); l.ta('trefot', 'tf', 0.1, 0); l.ta('bunsenbrenner', 'br', 0.5, 0); l.gjor({ a: 'plasser', id: 'br', i: 'tf', slot: 'under' }); const b = lagBenk(l.w); b.gaa(1); expect(klaring(b, 'br')).toBeGreaterThan(0.002);
    for (const [x, z] of [[-0.03, -0.0405], [0.1, 0.081]]) expect(Math.min(...linje(b, 'br').punkter.map((p) => Math.hypot(p.x - x, p.z - z)))).toBeGreaterThan(0.015);
  });
  it('følger brenneren når den bæres, og legger seg til ro etterpå', () => {
    const { l, b } = brenner(-0.3), t = b.ting.get('br')!, m = nett(b)[0], ende = () => { const q = m.geometry.attributes.position as BufferAttribute, p = new Vector3(); for (let i = 0; i < 12; i++) p.add(new Vector3().fromBufferAttribute(q, i)); return p.divideScalar(12); };
    for (let i = 1; i <= 30; i++) { t.styrt = { p: new Vector3(-0.3 + i * 0.01, 0.05, 0.05), q: t.object.quaternion } as never; b.gaa(0.03); expect(ende().distanceTo(new Vector3(-0.32 + i * 0.01, 0.0845, 0.05))).toBeLessThan(0.0005); }
    t.styrt = null; l.gjor({ a: 'flytt', id: 'br', til: [0, 0.05] }); b.gaa(2.5); expect(b.faste.rolig).toBe(true); expect(ende().distanceTo(new Vector3(-0.02, 0.0345, 0.05))).toBeLessThan(0.0005); expect(klaring(b, 'br')).toBeGreaterThan(-0.001);
  });
  it('åpner håndtaket på kranen mens brenneren brenner', () => {
    const { l, b } = brenner(-0.4), nr = linje(b, 'br').utlop!; expect(b.faste.kraner[nr]).toBe(0); l.gjor({ a: 'tenn', id: 'br' }); b.gaa(1); expect(b.faste.kraner[nr]).toBe(1); expect(b.kraner[nr]).toBe(1); expect(b.faste.kraner.filter((x) => x).length).toBe(1);
    l.gjor({ a: 'slukk', id: 'br' }); b.gaa(1); expect(b.faste.kraner[nr]).toBe(0);
  });
  it('går utenom et urglass, også når det ligger midt i veien', () => {
    const { l, b } = brenner(), P = linje(b, 'br').punkter, p = P[Math.round(P.length * 0.4)].clone(); l.ta('urglass', 'u', p.x, p.z); b.gaa(1);
    const naer = () => Math.min(...linje(b, 'br').punkter.map((q) => Math.hypot(q.x - p.x, q.z - p.z))); expect(naer()).toBeGreaterThan(0.045); expect(klaring(b, 'br')).toBeGreaterThan(0);
  });
  it('kommer ut av brenneren på den siden der krana er', () => {
    for (const x of [-0.4, 0.4]) { const { b } = brenner(x), l = linje(b, 'br'), side = Math.sign(UTLOP[l.utlop!].x); expect(side).toBe(Math.sign(x)); expect((l.punkter[3].x - l.punkter[0].x) * side).toBeGreaterThan(0.02); expect(b.ting.get('br')!.snudd).toBe(x > 0); }
  });
  it('løftes jevnt over ledningen til vekta, uten en kul', () => {
    const w = new World(); new Runner(w).settOpp(FORSOK.find((f) => f.id === 'blastein-krystallvann')!); const b = lagBenk(w); b.gaa(0.03, true); const P = linje(b, 'brenner').punkter.slice(8, -8).filter((p) => p.x > -0.6), topp = P.reduce((a, p, i) => (p.y > P[a].y ? i : a), 0);
    let bratt = 0; for (let i = 1; i < P.length; i++) bratt = Math.max(bratt, Math.abs(P[i].y - P[i - 1].y) / Math.hypot(P[i].x - P[i - 1].x, P[i].z - P[i - 1].z)); expect(P[topp].y).toBeGreaterThan(0.0125); expect(bratt).toBeLessThan(0.25);
  });
  it('blir borte når brenneren ryddes bort', () => { const { l, b } = brenner(); l.gjor({ a: 'fjern', id: 'br' }); b.gaa(0.5); expect(nett(b)).toHaveLength(0); });
});

it('navnekortet står foran urglasset, og ved siden av når noe er i veien', () => {
  const R = 0.04, foran = kortplass(0, 0, R, [])!; expect(foran[0]).toBe(0); expect(foran[1] - KORT.d).toBeGreaterThan(R); expect(foran[1]).toBeLessThan(R + 0.012);
  const ved = kortplass(0, 0, R, [sirkel(0, 0.06, 0.02)])!; expect(Math.abs(ved[0]) - KORT.b / 2).toBeGreaterThan(R); expect(kortplass(0, 0, R, [sirkel(0, 0, 0.3)])).toBeNull();
});

it('i oppsettet til alle forsøkene går slanger og ledninger utenom det som står på benken', () => {
  const feil: string[] = [];
  for (const f of FORSOK) {
    const w = new World(); new Runner(w).settOpp(f); const b = lagBenk(w); b.gaa(0.03, true); const utlop: number[] = [];
    for (const l of b.faste.linjer()) { if (l.utlop !== undefined) utlop.push(l.utlop); const k = klaring(b, l.id); if (k < -0.002) feil.push(`${f.id}: ${l.id} ${(k * 1000).toFixed(0)} mm`); }
    const alle = [...b.faste.linjer()] as unknown as { id: string; r: number; punkter: Vector3[] }[]; for (const [i, l] of alle.entries()) for (const m of alle.slice(0, i)) for (const h of kryss(l.punkter, m.punkter)) if (h < l.r + m.r - 0.0005) feil.push(`${f.id}: ${l.id} går gjennom ${m.id}, ${(h * 1000).toFixed(1)} mm`);
    if (new Set(utlop).size !== utlop.length) feil.push(`${f.id}: to brennere på samme utløp`);
  }
  expect(feil).toEqual([]);
}, 120_000);
