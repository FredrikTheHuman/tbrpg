import { beforeEach, describe, expect, it } from 'vitest';
import { tolk, tolkFlere } from '../src/chem/parse.ts';
import { sok } from '../src/chem/search.ts';
import { SUBSTANCES, substance } from '../src/chem/registry.ts';
import { CATALOG } from '../src/lab/catalog.ts';
import type { LabObject } from '../src/lab/types.ts';
import { halvferdig, tolkKommando, type TolkKontekst } from '../src/ui/kommandotolk.ts';

const kjemi = { stoffer: () => SUBSTANCES, stoff: (id: string) => substance.get(id), sok, tolk, tolkFlere, molarMasse: () => null };
let obj: LabObject[], valgt: LabObject | null;
const ny = (type: string, id: string, storrelse?: string, etikett?: string): LabObject => ({ id, type, storrelse, etikett, pos: [0, 0, 0], rotY: 0, tilt: 0, state: type === 'bunsenbrenner' ? { tent: false } : {}, mix: ['begerglass', 'erlenmeyerkolbe', 'reagensror', 'reagensflaske', 'byrette'].includes(type) ? {} : undefined } as unknown as LabObject);
const k = (): TolkKontekst => ({
  kjemi, objekter: obj, valgt, def: (o) => CATALOG.find((d) => d.id === o.type), nyId: (t) => `${t}9`,
  navn: (o) => { if (o.etikett) return o.etikett; const n = CATALOG.find((d) => d.id === o.type)!.navn, l = obj.filter((x) => x.type === o.type); return l.length > 1 ? `${n} ${l.indexOf(o) + 1}` : n; },
});
const handling = (t: string) => { const c = tolkKommando(t, k()); return c.slag === 'ukjent' ? c.feil : c.handlinger; };
beforeEach(() => { obj = [ny('begerglass', 'beger1', '250'), ny('begerglass', 'beger2', '100'), ny('erlenmeyerkolbe', 'kolbe1', '250'), ny('byrette', 'byrette1'), ny('bunsenbrenner', 'brenner1'), ny('trefot', 'trefot1')]; valgt = null; });

describe('kommandolinja', () => {
  it('tilsetter i navngitt beholder', () => {
    expect(handling('50 mL 0,1 M saltsyre i beger 1')).toEqual([{ a: 'tilsett', til: 'beger1', hva: { sub: 'HCl', mL: 50, M: 0.1 } }]);
    expect(handling('ha 2 g natron oppi kolben')).toMatchObject([{ a: 'tilsett', til: 'kolbe1', hva: { sub: 'NaHCO3', g: 2 } }]);
    expect(handling('tilsett 3 dråper fenolftalein i erlenmeyerkolben')).toMatchObject([{ a: 'tilsett', til: 'kolbe1', hva: { sub: 'fenolftalein', drops: 3 } }]);
  });
  it('bruker det valgte glasset når mål mangler, ellers en flaske', () => {
    expect(tolkKommando('10 mL eddik', k())).toMatchObject({ slag: 'tilsett', mal: null, handlinger: [] });
    valgt = obj[1];
    expect(handling('10 mL eddik')).toMatchObject([{ a: 'tilsett', til: 'beger2' }]);
  });
  it('tar fram nytt glass når målet ikke står på benken', () => {
    expect(handling('5 mL vann i et reagensrør')).toMatchObject([{ a: 'ta-fram', type: 'reagensror', id: 'reagensror9' }, { a: 'tilsett', til: 'reagensror9' }]);
    expect(handling('100 mL vann i 400 mL beger')).toMatchObject([{ a: 'ta-fram', type: 'begerglass', storrelse: '400' }, { a: 'tilsett' }]);
  });
  it('tar fram utstyr med størrelse og antall', () => {
    expect(handling('250 mL beger')).toMatchObject([{ a: 'ta-fram', type: 'begerglass', storrelse: '250' }]);
    expect(handling('beger 600')).toMatchObject([{ a: 'ta-fram', type: 'begerglass', storrelse: '600' }]);
    expect(handling('ta fram tre reagensrør')).toHaveLength(3);
    expect(new Set((handling('3 reagensrør') as { id: string }[]).map((a) => a.id)).size).toBe(3);
  });
  it('tar flere stoffer i samme setning', () => {
    const c = tolkKommando('50 mL 1 M saltsyre og 2 g sink i beger 1', k());
    expect(c).toMatchObject({ slag: 'tilsett', flere: [{ stoff: { id: 'HCl' } }, { stoff: { id: 'Zn' } }] });
    expect(c.handlinger).toMatchObject([{ a: 'tilsett', til: 'beger1', hva: { sub: 'HCl', mL: 50, M: 1 } }, { a: 'tilsett', til: 'beger1', hva: { sub: 'Zn', g: 2 } }]);
  });
  it('heller, rører, tenner og fjerner', () => {
    expect(handling('hell beger 1 i kolben')).toEqual([{ a: 'hell', fra: 'beger1', til: 'kolbe1', mL: undefined }]);
    expect(handling('hell 20 mL fra beger 2 i byretta')).toEqual([{ a: 'hell', fra: 'beger2', til: 'byrette1', mL: 20 }]);
    expect(handling('pipettér 25 mL fra beger 1 til kolben')).toEqual([{ a: 'pipetter', fra: 'beger1', til: 'kolbe1', mL: 25 }]);
    expect(handling('rør i kolben')).toEqual([{ a: 'rør', id: 'kolbe1' }]);
    expect(handling('tenn brenneren')).toEqual([{ a: 'tenn', id: 'brenner1' }]);
    expect(handling('tenn')).toEqual([{ a: 'tenn', id: 'brenner1' }]);
    expect(handling('tøm beger 2')).toEqual([{ a: 'tøm', id: 'beger2' }]);
    expect(handling('fjern trefoten')).toEqual([{ a: 'fjern', id: 'trefot1' }]);
    expect(handling('sett beger 1 på trefoten')).toEqual([{ a: 'plasser', id: 'beger1', i: 'trefot1' }]);
  });
  it('titrerer til en pH', () => { expect(handling('titrer til pH 8,5')).toEqual([{ a: 'titrer', byrette: 'byrette1', til: { t: 'pH', obj: 'kolbe1', op: '>', v: 8.5 } }]); });
  it('velger det som alt står på benken', () => { expect(tolkKommando('beger 2', k())).toMatchObject({ slag: 'velg', objekt: { id: 'beger2' } }); });
  it('finner objekter på egen etikett', () => { obj.push(ny('reagensflaske', 'flaske1', '100', 'Saltsyre, 0,1 mol/L')); expect(handling('hell 5 mL fra saltsyre, 0,1 mol/L i beger 1')).toMatchObject([{ a: 'hell', fra: 'flaske1', til: 'beger1', mL: 5 }]); });
  it('forklarer det den ikke skjønner', () => { expect(handling('blabla')).toMatch(/blabla/); expect(handling('fjern sugerøret')).toMatch(/Fant ikke/); });
  it('vet hva som er halvskrevet', () => {
    expect(halvferdig('50 mL 0,1 M sal', k())).toMatchObject({ tekst: 'sal', venter: 'stoff' });
    expect(halvferdig('50 mL 0,1 M saltsyre i be', k())).toMatchObject({ tekst: 'be', venter: 'objekt' });
    expect(halvferdig('beg', k())).toMatchObject({ tekst: 'beg', venter: 'alt' });
    expect(halvferdig('hell kol', k())).toMatchObject({ tekst: 'kol', venter: 'objekt' });
  });
});
