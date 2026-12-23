/** Lagring uten nedlasting: navngitte benker i nettleseren, og en tekst som kan kopieres og limes inn. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { World } from '../src/lab/world.ts';

const data = () => { const w = new World(); w.do({ a: 'ta-fram', type: 'begerglass', id: 'b', storrelse: '250', innhold: [{ sub: 'CuSO4', M: 0.4, mL: 120 }] }, { straks: true }); return JSON.parse(w.serialize()) as unknown; };
function lagre(sperret = false): Map<string, string> {
  const m = new Map<string, string>(), s = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { if (sperret) throw new DOMException('full', 'QuotaExceededError'); m.set(k, v); }, removeItem: (k: string) => void m.delete(k) };
  vi.stubGlobal('localStorage', s); return m;
}
const last = async () => { vi.resetModules(); return { ...(await import('../src/ui/benker.ts')), ...(await import('../src/ui/dom.ts')) }; };
beforeEach(() => { vi.unstubAllGlobals(); });

describe('lagrede benker', () => {
  it('lagres, åpnes igjen etter ny innlasting, døpes om og slettes', async () => {
    lagre(); let B = await last(); expect(B.lager.varig()).toBe(true);
    expect(B.lagreBenk('Titrering', data(), 1)).toBe(true); expect(B.lagreBenk('Daniellcelle', data(), 2)).toBe(true);
    B = await last(); expect(B.benker().map((b) => b.navn)).toEqual(['Daniellcelle', 'Titrering']);
    expect(B.dopOm('Titrering', 'Syre og base')).toBe('Syre og base'); expect(B.dopOm('Syre og base', '  ')).toBe('Syre og base'); expect(B.dopOm('Syre og base', 'Daniellcelle')).toBe('Daniellcelle 2');
    const b = B.slettBenk('Daniellcelle')!; expect(B.benker()).toHaveLength(1); B.angreSlett(b); expect(B.benker().map((x) => x.navn)).toEqual(['Daniellcelle', 'Daniellcelle 2']);
  });
  it('samme navn skriver over, og et ledig navn finnes alltid', async () => { lagre(); const B = await last(); B.lagreBenk('Benk', data()); B.lagreBenk('Benk', data()); expect(B.benker()).toHaveLength(1); expect(B.ledigNavn('')).toBe('Benk 2'); });
  it('en lagret benk gir samme innhold tilbake', async () => {
    lagre(); const B = await last(); B.lagreBenk('A', data()); const w = new World(); w.restore(JSON.stringify((await last()).benker()[0].data));
    expect(w.objects.get('b')?.type).toBe('begerglass'); expect(w.analyse('b')!.vPolar).toBeCloseTo(120, 0);
  });
  it.each([['full', 0], ['borte', 1], ['sperret av siden rundt', 2]])('virker til siden lukkes når lageret er %s', async (_n, hva) => {
    if (hva === 0) lagre(true); else vi.stubGlobal('localStorage', undefined);
    if (hva === 2) Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new DOMException('Sperret', 'SecurityError'); } });
    const B = await last(); expect(B.lager.varig()).toBe(false); expect(B.lagreBenk('A', data())).toBe(false); expect(B.benker().map((b) => b.navn)).toEqual(['A']); B.slettBenk('A'); expect(B.benker()).toEqual([]);
  });
  it('ødelagte data i lageret stopper ingenting', async () => { const m = lagre(); let B = await last(); B.lagreBenk('A', data()); for (const k of m.keys()) if (/oppsett/.test(k)) m.set(k, '[{"navn":"x","data":{}},null,3]'); B = await last(); expect(B.benker()).toEqual([]); });
});
describe('kopiert benk', () => {
  it('kan limes inn igjen, også med tekst rundt', async () => { lagre(); const B = await last(), t = B.tilTekst(data()), d = B.fraTekst(`Her er benken min:\n${t}\nHilsen meg`); expect(d).not.toBeNull(); const w = new World(); w.restore(JSON.stringify(d)); expect(w.objects.size).toBe(1); });
  it.each(['', 'hei', '{}', '{"objekter":3}', '{"objekter":[]'])('«%s» avvises uten feil', async (t) => { lagre(); const B = await last(); expect(B.fraTekst(t)).toBeNull(); });
});
