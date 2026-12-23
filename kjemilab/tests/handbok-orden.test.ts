/** Rekkefølgen i alle forsøkene: lokk av før noe helles, ledninger av før noe veies, og avlesninger som teksten ber om. */
import { describe, expect, it } from 'vitest';
import { FORSOK } from '../src/handbook/index.ts';
import type { Forsok } from '../src/handbook/types.ts';
import type { Action } from '../src/lab/types.ts';
import { avlesningsfeil, ordenI, ordensfeil } from './handbok-orden.ts';
import { lagLab, type Lab } from './lab-hjelp.ts';

describe('rekkefølgen i forsøkene', () => {
  it.each(FORSOK.map((f) => [f.id, f] as const))('%s: ingenting gjennom lokk, propp eller urglass, og ingenting koblet på vekta', (_id, f) => {
    expect(ordenI(f)).toEqual([]);
  }, 120_000);
  it('steg som ber om avlesninger, gjør dem', () => {
    expect(FORSOK.flatMap(avlesningsfeil)).toEqual([]);
  });
});

describe('kontrollen finner feilene', () => {
  const kopp = (): Lab => { const l = lagLab(); l.ta('kalorimeter', 'kopp', 0, 0, [{ sub: 'H2O', mL: 50 }]); l.ta('begerglass', 'b', 0.3, 0, [{ sub: 'H2O', mL: 50 }]); return l; };
  it('helling, røring, tilsetting og tømming gjennom lokk', () => {
    const l = kopp(), A: Action[] = [{ a: 'hell', fra: 'b', til: 'kopp' }, { a: 'hell', fra: 'kopp', til: 'b' }, { a: 'tilsett', til: 'kopp', hva: { sub: 'NaCl', g: 1 } }, { a: 'rør', id: 'kopp', s: 3 }, { a: 'tøm', id: 'kopp' }];
    for (const a of A) expect(ordensfeil(l.w, a), JSON.stringify(a)).toHaveLength(1);
    l.gjor({ a: 'sett', id: 'kopp', felt: 'lokk', verdi: false }); for (const a of A) expect(ordensfeil(l.w, a)).toEqual([]);
  });
  it('helling i glass med propp eller urglass i åpningen', () => {
    const l = kopp(); l.ta('erlenmeyerkolbe', 'k', -0.3, 0); l.ta('propp', 'p', -0.4, 0.2); l.ta('urglass', 'u', -0.5, 0.2); l.gjor({ a: 'plasser', id: 'p', i: 'k', slot: 'munn' });
    expect(ordensfeil(l.w, { a: 'hell', fra: 'b', til: 'k' }).join()).toMatch(/proppen/); l.gjor({ a: 'løsne', id: 'p' });
    l.gjor({ a: 'plasser', id: 'u', i: 'b', slot: 'munn' }); expect(ordensfeil(l.w, { a: 'rør', id: 'b', s: 3 }).join()).toMatch(/urglasset/);
  });
  it('veiing med ledning på, med våt stav, med føler i glasset og med tom skål', () => {
    const l = kopp(); l.ta('vekt', 'v', -0.4, 0); l.ta('stromforsyning', 's', 0.6, 0); l.ta('elektrode', 'e', -0.2, 0.2, undefined, { state: { sub: 'C' } }); l.ta('termometer', 't', 0.1, 0.3);
    const vei: Action = { a: 'plasser', id: 'e', i: 'v' }; expect(ordensfeil(l.w, vei)).toEqual([]); expect(ordensfeil(l.w, { a: 'les-av', id: 'v' }).join()).toMatch(/tom/);
    l.gjor({ a: 'koble', fra: 's', til: 'e', med: 'ledning', polFra: '+' }); expect(ordensfeil(l.w, vei).join()).toMatch(/ledningen/); l.gjor(vei); expect(ordensfeil(l.w, { a: 'les-av', id: 'v' }).join()).toMatch(/ledningen/);
    l.gjor({ a: 'koble-fra', fra: 's', til: 'e' }); expect(ordensfeil(l.w, { a: 'les-av', id: 'v' })).toEqual([]);
    l.w.krev('e').state.vaat = 1; expect(ordensfeil(l.w, { a: 'les-av', id: 'v' }).join()).toMatch(/våt/);
    l.gjor({ a: 'plasser', id: 't', i: 'b' }); expect(ordensfeil(l.w, { a: 'plasser', id: 'b', i: 'v' }).join()).toMatch(/t står i b/);
  });
  it('avlesninger som mangler', () => {
    const f = (tekst: string, n: number) => ({ id: 'x', steg: [{ tekst, handlinger: Array.from({ length: n }, () => ({ a: 'les-av', id: 'v' })) }] }) as unknown as Forsok;
    expect(avlesningsfeil(f('Les av vekta hvert 30. sekund de første to minuttene.', 2))[0]).toMatch(/minst 4 avlesninger/); expect(avlesningsfeil(f('Les av vekta hvert 30. sekund de første to minuttene.', 4))).toEqual([]);
    expect(avlesningsfeil(f('Les av hvert minutt i fem minutter.', 5))).toEqual([]); expect(avlesningsfeil(f('Les av strømmen.', 0))).toHaveLength(1); expect(avlesningsfeil(f('Les av hvert tiende minutt i 40 minutter.', 3))).toHaveLength(1);
  });
});

describe('motoren', () => {
  it('løfter lokket mens noe helles eller røres, og legger det på igjen', () => {
    const l = lagLab(); l.ta('kalorimeter', 'k', 0, 0); l.ta('begerglass', 'b', 0.3, 0, [{ sub: 'H2O', mL: 60 }]); const o = l.w.krev('k'); expect(o.state.lokk).toBe(true);
    for (const a of [{ a: 'hell', fra: 'b', til: 'k', mL: 40 }, { a: 'rør', id: 'k', s: 4 }] as Action[]) {
      const x = l.w.do(a); l.w.step(0.5); expect(o.state.lokk).toBe(false); l.w.kjor(x); expect(x.avbrutt).toBeUndefined(); expect(o.state.lokk).toBe(true);
    }
    expect(l.mix('k').volume).toBeCloseTo(40, 0);
  });
  it('lar lokket være av når eleven tar det av underveis, og når det var av fra før', () => {
    const l = lagLab(); l.ta('kalorimeter', 'k', 0, 0, [{ sub: 'H2O', mL: 40 }]); const o = l.w.krev('k');
    const x = l.w.do({ a: 'rør', id: 'k', s: 4 }); l.w.step(0.5); l.gjor({ a: 'sett', id: 'k', felt: 'lokk', verdi: false }); l.w.kjor(x); expect(o.state.lokk).toBe(false);
    l.spill({ a: 'rør', id: 'k', s: 2 }); expect(o.state.lokk).toBe(false);
  });
  it('ledningen drar i vektskåla og gir et råd, og tallet er riktig igjen når den er koblet fra', () => {
    const l = lagLab(); l.ta('vekt', 'v', -0.4, 0); l.ta('stromforsyning', 's', 0.3, 0); l.ta('elektrode', 'e', 0, 0.2, undefined, { state: { sub: 'C' } }); const les = () => { l.w.step(3); return l.w.reading('v')!.verdi!; };
    l.gjor({ a: 'plasser', id: 'e', i: 'v' }); const rett = les(); l.gjor({ a: 'koble', fra: 's', til: 'e', med: 'ledning', polFra: '+' });
    expect(les() - rett).toBeGreaterThan(3); expect(l.meldinger().join(' ')).toMatch(/Ledningen henger fortsatt/); l.gjor({ a: 'koble-fra', fra: 's', til: 'e' }); expect(les()).toBeCloseTo(rett, 1);
  });
  it('flate ting ligger på bredsiden, helt nede på benken', () => {
    for (const [type, mer] of [['elektrode', { state: { sub: 'Cu' } }], ['elektrode', { state: { sub: 'Zn' }, storrelse: 'plate' }], ['temperatursensor', {}], ['spatel', {}], ['phpapir', {}], ['tlcplate', {}], ['treflis', {}]] as const) {
      const l = lagLab(); l.ta(type, 'x', 0, 0, undefined, mer); const y = l.w.worldPose('x').pos[1]; expect(y, type).toBeGreaterThan(0); expect(y, type).toBeLessThan(0.012);
      const ut = l.w.verdenspunkt('x', [0, 0, 0.01]), P = l.w.worldPose('x').pos; expect(ut[1] - P[1], `${type} har forsiden opp`).toBeCloseTo(0.01, 3);
    }
  });
});
