/** Feil og manglende felt i handlinger skal gi en forklaring på norsk, aldri unntak eller NaN. */
import { describe, expect, it, vi } from 'vitest';
import { CATALOG } from '../src/lab/catalog.ts';
import type { Action } from '../src/lab/types.ts';
import { World } from '../src/lab/world.ts';
import { lagLab, type Lab } from './lab-hjelp.ts';

const UGYLDIG = /Noe gikk galt|undefined|NaN|\[object|Cannot|is not/;
function benk(): Lab {
  const l = lagLab(); l.ta('begerglass', 'b', 0, 0, [{ sub: 'NaCl', M: 1, mL: 100 }]); l.ta('begerglass', 'c', 0.2); l.ta('varmeplate', 'pl', 0.5); l.ta('stromforsyning', 's', -0.5); l.ta('treflis', 'f', 0.7, 0.2); l.ta('klemme', 'kl', -0.7, 0.2); l.ta('stoppeklokke', 'k', 0.7, -0.2); return l;
}
const nekt = (l: Lab, a: unknown): string => { const x = l.w.do(a as Action, { straks: true }); expect(x.avbrutt, JSON.stringify(a)).toBeTruthy(); expect(x.avbrutt, JSON.stringify(a)).not.toMatch(UGYLDIG); return x.avbrutt!; };

describe('felt som mangler eller er feil', () => {
  it.each<[unknown, RegExp]>([
    [{ a: 'hell', fra: 'b' }, /mangler «til»/], [{ a: 'hell', fra: 'b', til: 'c', mL: NaN }, /må være et tall/], [{ a: 'hell', fra: 'b', til: 'c', mL: -5 }, /større enn 0/], [{ a: 'hell', fra: 'b', til: 'x' }, /Fant ikke «x»/],
    [{ a: 'pipetter', fra: 'b', til: 'c' }, /mangler «mL»/], [{ a: 'pipetter', fra: 'c', til: 'b', mL: 5 }, /ingen væske å pipettere/],
    [{ a: 'tilsett', til: 'b' }, /mangler «hva»/], [{ a: 'tilsett', til: 'b', hva: { sub: 'NaCl' } }, /hvor mye natriumklorid/], [{ a: 'tilsett', til: 'b', hva: { sub: 'NaCl', g: NaN } }, /må være et tall/], [{ a: 'tilsett', til: 'b', hva: { g: 1 } }, /hvilket stoff/],
    [{ a: 'tilsett', til: 'b', hva: { sub: 'NaCl', M: -1, mL: 5 } }, /Konsentrasjonen/], [{ a: 'tilsett', til: 'b', hva: { sub: 'NaCl', g: 1, T: NaN } }, /Temperaturen/], [{ a: 'tilsett', til: 'b', hva: { sub: 'finnesikke', g: 1 } }, /finnesikke/],
    [{ a: 'ta-fram', type: 'begerglass' }, /mangler «id»/], [{ a: 'ta-fram', type: 'romskip', id: 'r' }, /romskip/], [{ a: 'ta-fram', type: 'begerglass', id: 'z', at: [0, NaN] }, /to tall/], [{ a: 'ta-fram', type: 'stoppeklokke', id: 'z', innhold: [{ sub: 'H2O', mL: 1 }] }, /kan ikke ha innhold/],
    [{ a: 'flytt', id: 'b', til: 'c' }, /to tall/], [{ a: 'plasser', id: 'b' }, /mangler «i»/], [{ a: 'koble', fra: 's', til: 'b', med: 'tau' }, /«slange» eller «ledning» eller «saltbro»/], [{ a: 'koble', fra: 'pl', til: 'k', med: 'slange' }, /slange går mellom/],
    [{ a: 'sett', id: 'pl', felt: 'varme', verdi: 'mye' }, /må være et tall/], [{ a: 'sett', id: 'pl', felt: 'farge', verdi: 3 }, /ingen innstilling som heter «farge».*Mulige: .+/], [{ a: 'sett', id: 'b', felt: 'pa' }, /mangler «verdi»/], [{ a: 'kran', id: 'b', apning: NaN }, /må være et tall/],
    [{ a: 'vent', til: { t: 'pH', obj: 'b' } }, /betingelsen «pH»/], [{ a: 'vent', til: {} }, /hva det skal ventes på/], [{ a: 'vent', til: { t: 'pH', obj: 'x', op: '>', v: 7 } }, /Fant ikke/], [{ a: 'titrer', byrette: 'b', til: { t: 'finnes', type: 'romskip' } }, /Ukjent utstyr/],
    [{ a: 'fly', id: 'b' }, /Ukjent handling: «fly»/], [{}, /hvilken handling/], [{ a: 'test', verktoy: 'f', i: 'b', hvor: 'bak' }, /«munning»/], [{ a: 'kamera' }, /hva kameraet skal se på/], [{ a: 'tipp', id: 'b' }, /Bruk en kolbe/],
  ])('%j', (a, forventet) => { expect(nekt(benk(), a)).toMatch(forventet); });
  it('utstyr som ikke hører hjemme i flammen, avvises med et råd', () => { const l = lagLab(); l.ta('telys', 't', 0); l.gjor({ a: 'tenn', id: 't' }); for (const [type, svar] of [['urglass', 'på en trefot'], ['digel', 'Sett digelen på en trefot'], ['hoffmannapparat', 'Bruk tang'], ['pipette', 'Bruk tang'], ['buchnertrakt', 'Bruk tang']] as const) { l.ta(type, type, 0.4, 0); expect(nekt(l, { a: 'test', verktoy: type, i: 't' }), type).toContain(svar); l.gjor({ a: 'fjern', id: type }); } });
  it('krana må ha et tall, og formen på et stoff må være tekst', () => { const l = lagLab(); l.ta('byrette', 'k', 0, 0, [{ sub: 'H2O', mL: 20 }]); expect(nekt(l, { a: 'sett', id: 'k', felt: 'kran', verdi: 'tull' })).toContain('må være et tall'); expect(l.w.objects.get('k')!.state.kran).toBe(0); expect(nekt(l, { a: 'tilsett', til: 'k', hva: { sub: 'NaCl', g: 1, form: {} } } as unknown as Action)).toContain('Formen på stoffet'); });
  it('platinatråden dyppes, og et ugyldig valg forklares med det som er mulig', () => { const l = lagLab(); l.ta('flammetrad', 'f', 0); l.ta('vendebryter', 'v', 0.3); expect(nekt(l, { a: 'tilsett', til: 'f', hva: { sub: 'NaCl', g: 1 } })).toContain('Dypp platinatråden'); expect(nekt(l, { a: 'sett', id: 'v', felt: 'stilling', verdi: {} })).toContain('Oppgi et gyldig valg'); });
  it('pH-meteret beholder den lille p-en først i setningen', () => { const l = benk(); l.ta('phmeter', 'm', 0.3, 0.2); expect(nekt(l, { a: 'tenn', id: 'm' })).toMatch(/^pH-meteret/); });
});

it('1200 tilfeldige handlinger, hver fjerde med et ødelagt felt, gir verken unntak eller NaN', { timeout: 120000 }, () => {
  const stille = vi.spyOn(console, 'error').mockImplementation(() => {});
  let s = 20; const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }, velg = <T,>(x: readonly T[]): T => x[Math.floor(r() * x.length)];
  const reagens = () => ({ sub: velg(['H2O', 'NaCl', 'HCl', 'NaOH', 'CuSO4', 'Zn', 'Mg', 'etanol', 'heksan', 'CaCO3', 'NH3']), ...(r() < 0.5 ? { mL: r() * 60, ...(r() < 0.3 ? { M: 1 } : {}) } : { g: r() * 5 }) });
  const RART = [undefined, null, NaN, Infinity, -1, 0, '', 'tull', {}, [], [1], true, 1e9];
  const ugyldig = (x: unknown, d = 0): boolean => (typeof x === 'number' ? !Number.isFinite(x) : !!x && typeof x === 'object' && d < 6 && !ArrayBuffer.isView(x) && Object.values(x).some((y) => ugyldig(y, d + 1)));
  for (let k = 0; k < 20; k++) {
    const w = new World(); let nr = 0; for (let i = 0; i < 12; i++) w.do({ a: 'ta-fram', type: velg(CATALOG).id, id: `o${nr++}` }, { straks: true });
    for (let i = 0; i < 60; i++) {
      const id = () => velg([...w.objects.keys()]), o = w.objects.get(id()), def = CATALOG.find((c) => c.id === o?.type), q = velg((def?.kontroller ?? []).flatMap((x) => (x.type === 'knapp' ? [] : [x])));
      const a: Record<string, unknown> = velg([
        () => ({ a: 'ta-fram', type: velg(CATALOG).id, id: `o${nr++}`, ...(r() < 0.3 ? { innhold: [reagens()] } : {}) }), () => ({ a: 'plasser', id: id(), i: id() }), () => ({ a: 'plasser', id: id(), i: id() }), () => ({ a: 'flytt', id: id(), til: [r() * 2 - 1, r() * 0.6 - 0.3] }), () => ({ a: 'tilsett', til: id(), hva: reagens() }), () => ({ a: 'tilsett', til: id(), hva: reagens() }),
        () => ({ a: 'hell', fra: id(), til: id(), ...(r() < 0.6 ? { mL: r() * 40 } : {}) }), () => ({ a: 'pipetter', fra: id(), til: id(), mL: r() * 20 }), () => ({ a: 'koble', fra: id(), til: id(), med: velg(['slange', 'ledning', 'saltbro']) }), () => ({ a: 'sett', id: o?.id, felt: q?.felt ?? 'pa', verdi: q?.type === 'skyver' ? q.min + r() * (q.max - q.min) : q?.type === 'valg' ? velg(q.valg).id : r() < 0.5 }),
        () => ({ a: velg(['tenn', 'slukk', 'rør', 'rist', 'tipp', 'tøm', 'løsne', 'nullstill', 'les-av', 'fjern']), id: id() }), () => ({ a: 'test', verktoy: id(), i: id() }), () => ({ a: 'filtrer', fra: id(), trakt: id() }), () => ({ a: 'kran', id: id(), apning: r() }),
      ])();
      if (r() < 0.25) { const f = velg(Object.keys(a)), v = velg(RART); if (v === undefined) delete a[f]; else a[f] = v; }
      const x = w.do(a as unknown as Action, { straks: r() < 0.7 }); if (!x.ferdig) w.kjor(x, { maks: 60 }); if (r() < 0.2) w.step(r() * 3);
      if (x.avbrutt) expect(x.avbrutt, JSON.stringify(a)).not.toMatch(UGYLDIG);
      for (const y of w.objects.values()) if (ugyldig(y.state) || ugyldig(y.pos) || ugyldig(y.mix?.state)) expect.fail(`${y.type} har et ugyldig tall etter ${JSON.stringify(a)}`);
    }
  }
  stille.mockRestore();
});
