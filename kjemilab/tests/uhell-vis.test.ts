/** Uhellene på skjermen og i lyden: banene, skårene, lydstyrken og fortellingen følger modellen, og er like hver gang. */
import { Quaternion, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { Uhell } from '../src/lab/uhell.ts';
import { beaker, profileRadius, testTube, trough } from '../src/lab/profiles.ts';
import { Alkalimetall, Bane, BENK, FX_ORDEN, landing, slump, tilbake, type Plate } from '../src/render/effects/index.ts';
import { syntetiser } from '../src/render/lyd.ts';
import { Forlop, type Forlopsdata } from '../src/render/scene/forlop.ts';
import { Skaar } from '../src/render/vessel/skaar.ts';
import { Sprekk } from '../src/render/vessel/sprekk.ts';
import { tolkKommando } from '../src/ui/kommandotolk.ts';
import { lagLab } from './lab-hjelp.ts';

const v = new Vector3(), P0 = new Vector3(), Q0 = new Quaternion(), VANN = { sigma: [0.0045, 0.0009, 0.0004] as [number, number, number], turbiditet: 0, spredfarge: [1, 1, 1] as [number, number, number] };
const PLATE: Plate = { x: 0, z: 0.17, nx: 0, nz: 1, halvB: 0.17, h: 0.4 };
const uhell = (d: Partial<Uhell> = {}): Uhell => ({ id: 3, slag: 'eksplosjon', t: 0, kilde: 'a', styrke: 0.6, kJ: 4, sted: [0, 0.055, 0], knust: ['a'], veltet: [], vaeske_mL: 120, arsak: 'alkalimetall', stoff: 'natrium', brennendeBiter: { sub: 'Na', antall: 8 }, ...d });
const data = (u: Uhell, mer: Partial<Forlopsdata> = {}): Forlopsdata => { const g = { id: 'a', profil: beaker(250), p: P0, q: Q0 }; return { u, kar: { ...g, flate: 0.055, r: 0.033 }, knuste: u.knust.length ? [g] : [], plate: null, vaeske: VANN, enkel: false, ...mer }; };

describe('det som flyr', () => {
  it('havner på benken eller faller utenfor den, og går aldri gjennom plata', () => {
    const r = slump(5);
    for (let i = 0; i < 300; i++) {
      const b = new Bane([0, 0.06, 0], [(r() - 0.5) * 6, r() * 4, (r() - 0.5) * 6], 0.3, null); b.pos(99, v);
      if (b.ligger) { expect(v.y).toBeLessThan(0.002); expect(v.x).toBeGreaterThan(BENK.x0); expect(v.x).toBeLessThan(BENK.x1); expect(v.z).toBeGreaterThan(BENK.z0); expect(v.z).toBeLessThan(BENK.z1); }
      for (let t = 0; t < b.ro && b.ligger; t += 0.02) expect(b.pos(t, v).y).toBeGreaterThan(-0.001);
    }
  });
  it('verneskjoldet stanser det som kommer mot det, men ikke det som går over eller den andre veien', () => {
    expect(landing([0, 0.06, 0], [0, 0.8, 2], 0.3, PLATE).hvor).toBe(2); expect(landing([0, 0.06, 0], [0, 0.8, -1], 0.3, PLATE).hvor).toBe(1); expect(landing([0, 0.06, 0], [0, 6, 0.4], 0.3, PLATE).hvor).not.toBe(2);
    const b = new Bane([0, 0.06, 0], [0.1, 0.8, 2.5], 0.3, PLATE); for (let t = 0; t <= b.ro + 0.1; t += 0.005) expect(b.pos(t, v).z).toBeLessThan(0.171);
  });
});

describe('i et glass som holder', () => {
  const F = { x: 0, z: 0, r: 0.1, y: 0.05 };
  it('faller det som går rett opp, ned i vannet igjen, og det som går til siden, utenfor', () => { const t = tilbake([0, 0.051, 0], [0.05, 2, 0], 0.3, F); expect(t).toBeGreaterThan(0.3); expect(tilbake([0, 0.051, 0], [1.5, 2, 0], 0.3, F)).toBeNull(); });
});

describe('skårene', () => {
  it.each([['begerglass', beaker(250), 0.6], ['begerglass, hardt', beaker(250), 1], ['stort kar', trough(3000), 0.8]] as const)('%s: ligger på benken til slutt, og blir like hver gang', (_n, p, S) => {
    const lag = () => { const s = new Skaar(p, { p: P0, q: Q0 }, { styrke: S, senter: new Vector3(0, 0.05, 0), fro: 4 }); s.sett(1e3); return s; }, a = lag(), b = lag(), A = a.mesh.geometry.attributes.position.array, B = b.mesh.geometry.attributes.position.array;
    expect(a.antall).toBeGreaterThan(8); expect(a.slutt).toBeLessThan(4); expect(Array.from(A)).toEqual(Array.from(B)); expect([...A].every(Number.isFinite)).toBe(true);
    // Det som gikk utenfor kanten, er borte (langt under benken). Resten ligger oppå.
    let lav = 1, borte = 0; for (let i = 1; i < A.length; i += 3) if (A[i] < -1) borte++; else lav = Math.min(lav, A[i]); expect(lav).toBeGreaterThan(-0.004); expect(borte / (A.length / 3)).toBeLessThan(0.35);
  });
});

describe('forløpet', () => {
  it('styrken bestemmer: mer lyd, mer sprut og lengre røyk', () => {
    const f = (S: number) => new Forlop(data(uhell({ styrke: S, knust: S >= 0.6 ? ['a'] : [] }))), a = f(0.1), b = f(0.4), c = f(1), lyd = (x: Forlop) => x.lydtegn.filter((l) => l.navn === 'eksplosjon')[0]?.styrke ?? 0;
    expect(a.lydtegn[0].navn).toBe('pop'); expect(lyd(b)).toBeGreaterThan(0.4); expect(lyd(c)).toBeGreaterThan(lyd(b)); expect(c.lydtegn.map((l) => l.navn)).toContain('knus'); expect(b.lydtegn.map((l) => l.navn)).not.toContain('knus');
    expect(a.rolig).toBeLessThan(c.rolig); expect(c.slutt).toBeGreaterThan(a.slutt); expect(c.slutt).toBeLessThan(20);
  });
  it.each(['eksplosjon', 'utbrudd', 'stikkflamme', 'sprut', 'propp', 'sprekk'] as const)('%s tar slutt, og ingenting tegnes etterpå', (slag) => {
    const f = new Forlop(data(uhell({ slag, knust: [], brennendeBiter: undefined, arsak: slag }))); for (let t = 0; t < f.slutt + 0.6; t += 0.05) f.oppdater(0.05, null);
    // Bare svimerkene (3) og dråpene på benken (dråpelaget) ligger igjen, og de står stille.
    const vises: number[] = []; f.gruppe.traverseVisible((o) => { if ('geometry' in o) vises.push(o.renderOrder); }); expect(vises.filter((x) => x !== 3 && x !== FX_ORDEN.utenfor)).toEqual([]);
  });
  it('ei flaske som ryker av trykk, gir smell og skår, men ingen ild', () => {
    const lyn = (f: Forlop) => { let i = 0; const lys = { meld: (_p: unknown, _f: unknown, x: number) => { i = Math.max(i, x); }, fra() {} }; for (let k = 0; k < 20; k++) f.oppdater(0.01, lys as never); return i; };
    const f = new Forlop(data(uhell({ arsak: 'trykk', stoff: undefined, farge: undefined, brennendeBiter: undefined }))); expect(f.lydtegn.map((l) => l.navn)).toEqual(expect.arrayContaining(['eksplosjon', 'knus'])); expect(lyn(f)).toBe(0); expect(lyn(new Forlop(data(uhell())))).toBeGreaterThan(0);
  });
  it.each([['reagensrør', testTube()], ['begerglass', beaker(250)], ['glasskar', trough()]] as const)('sprekken ligger utenpå veggen hele veien rundt: %s', (_navn, p) => {
    const P = new Sprekk(p).mesh.geometry.attributes.position, v = new Vector3(), q = new Vector3(), ytre = p.outer.slice(1); let verst = 1;
    for (let i = 0; i < P.count; i += 3) { v.set(0, 0, 0); for (let k = 0; k < 3; k++) v.add(q.fromBufferAttribute(P, i + k)); v.multiplyScalar(100 / 3); verst = Math.min(verst, Math.hypot(v.x, v.z) - profileRadius(ytre, v.y)); }
    expect(verst).toBeGreaterThan(0);
  });
  it('en ny bit i det samme glasset begynner uten flamme fra den forrige, og går samme vei', () => {
    const e = new Alkalimetall('Na'), vei = () => { for (let i = 0; i < 40; i++) e.update(1 / 24, { aktiv: true, gram: 0.5, radius: 0.09, brenner: i > 20 }); return e.pos.toArray(); };
    const en = vei(); expect(e.flamme.tent).toBeGreaterThan(0.5); e.forfra(); expect(e.flamme.tent).toBeLessThan(0.01); expect(e.pos.length()).toBe(0); expect(vei()).toEqual(en);
  });
  it('enklest har færre partikler, men samme forløp', () => {
    const teller = (f: Forlop) => { let n = 0; f.gruppe.traverse((o) => { const g = (o as { geometry?: { instanceCount?: number } }).geometry; if (g?.instanceCount && Number.isFinite(g.instanceCount)) n += g.instanceCount; }); return n; };
    const a = new Forlop(data(uhell())), b = new Forlop(data(uhell(), { enkel: true })); expect(teller(b)).toBeLessThan(teller(a) * 0.6); expect(b.lydtegn).toEqual(a.lydtegn); expect(b.rolig).toBe(a.rolig);
  });
});

describe('lyden', () => {
  // Samme kjede som Lyd: summen gjennom tanh(x)/3, og så volumet, 2,4·v². Lydene kommer når forløpet sier det.
  const smell = new Forlop(data(uhell({ styrke: 1 }))).lydtegn.map((l) => ({ b: syntetiser(l.navn as never, 22050), i0: Math.round(l.t * 22050), s: l.styrke }));
  const ut = (volum: number) => { let topp = 0, e = 0, n = 0; for (let i = 0; i < 22050 * 3; i++) { const x = (Math.tanh(smell.reduce((s, l) => s + l.s * (l.b[i - l.i0] ?? 0), 0)) / 3) * 2.4 * volum * volum; topp = Math.max(topp, Math.abs(x)); if (i < 22050 * 0.5) { e += x * x; n++; } } return { topp, rms: Math.sqrt(e / n) }; };
  it('det kraftigste smellet, med glass og sprut, er aldri for høyt for hodetelefoner', () => {
    const vanlig = ut(0.6), fullt = ut(1);
    expect(vanlig.topp).toBeLessThan(0.32); expect(fullt.topp).toBeLessThan(0.81); expect(fullt.rms).toBeLessThan(0.25); expect(vanlig.topp).toBeGreaterThan(0.2);
  });
  it('smellet er kort: det meste er over etter et halvt sekund', () => { const b = syntetiser('eksplosjon', 22050); let a = 0, c = 0; b.forEach((x, i) => { if (i < 11025) a += x * x; else c += x * x; }); expect(c).toBeLessThan(a * 0.1); });
});

describe('«rydd opp»', () => {
  it('feier skårene når noe er knust, og tømmer benken ellers', () => {
    const l = lagLab(); l.ta('glasskar', 'k', 0, 0, [{ sub: 'H2O', mL: 1500 }]); l.ta('begerglass', 'b', 0.6, 0, [{ sub: 'H2O', mL: 50 }]);
    const tolk = () => tolkKommando('rydd opp', { objekter: [...l.w.objects.values()], kjemi: { tolk: () => ({}) } } as never);
    expect(tolk().slag).toBe('styring'); l.gjor({ a: 'tilsett', til: 'k', hva: { sub: 'Na', g: 5 } }); l.w.step(12); expect(l.w.objekt('k')!.state.knust).toBe(true);
    const c = tolk(); expect(c.handlinger).toEqual([{ a: 'rydd-opp' }]); l.gjor(c.handlinger[0]); expect(l.w.objekt('k')).toBeUndefined(); expect(l.w.objekt('b')).toBeDefined(); expect(l.w.sol).toHaveLength(0);
  });
  it('benken rett før metallet slippes, har ikke noe metall i vannet', () => {
    const l = lagLab(); l.ta('glasskar', 'k', 0, 0, [{ sub: 'H2O', mL: 1500 }]); let foer = ''; l.w.on((e) => { if (e.type === 'handling' && e.fase === 'start' && e.activity.action.a === 'tilsett') foer = l.w.serialize(); });
    l.gjor({ a: 'tilsett', til: 'k', hva: { sub: 'Na', g: 5 } }); l.w.step(12); expect(l.w.uhell.length).toBeGreaterThan(0); l.w.restore(foer);
    expect(l.w.uhell).toHaveLength(0); expect(l.w.objekt('k')!.state.knust).toBeFalsy(); expect(l.mix('k').volume).toBeGreaterThan(1400); expect(l.w.analyse('k').solids).toHaveLength(0); l.w.step(10); expect(l.w.uhell).toHaveLength(0);
  });
});
