/** Det inspektøren leser av tingene selv, og at ledninger kan kobles og løsnes én om gangen. */
import { describe, expect, it } from 'vitest';
import type { LabObject } from '../src/lab/types.ts';
import { tilstandstall } from '../src/ui/inspektor.ts';
import { arsakForst, type Pagaende } from '../src/ui/kontekst.ts';
import { benk } from './ui-fraser-hjelp.ts';

const ting = (type: string, state: Record<string, unknown>) => ({ id: 'x', type, state }) as unknown as LabObject;
const rent = (o: LabObject) => tilstandstall(o).map(([n, v]) => `${n} ${v.replace(/<[^>]+>/g, '')}`);
describe('avlesning av ting uten eget vindu', () => {
  it.each([
    ['elmotor', { rpm: 3217 }, ['Turtall 3220 o/min']], ['elmotor', { rpm: -1500 }, ['Turtall 1500 o/min, baklengs']], ['propell', { rpm: 0 }, ['Turtall 0 o/min']],
    ['kompass', { vinkel: 0 }, ['Nåla peker mot nord']], ['kompass', { vinkel: Math.PI / 6 }, ['Nåla peker 30° mot vest']], ['kompass', { vinkel: -Math.PI / 4 }, ['Nåla peker 45° mot øst']],
    ['spole', { B: 0.0123, binders: 4 }, ['Magnetfelt 12,3 mT', 'Løfter 4 binders']], ['spole', { B: 0 }, ['Magnetfelt 0 mT']], ['binders', { antall: 17 }, ['I skåla 17 binders']], ['motstand', { rok: true, T: 210 }, ['Temperatur 210 °C', 'Tilstand Røket']],
  ])('%s %o', (type, state, svar) => { expect(rent(ting(type, state)).map((x) => x.replace(/[\u00a0\u202f]/g, ' '))).toEqual(svar); });
});

describe('ledninger', () => {
  const krets = () => {
    const b = benk([{ a: 'ta-fram', type: 'batteri', id: 'bat' }, { a: 'ta-fram', type: 'lyspaere', id: 'p1' }, { a: 'ta-fram', type: 'lyspaere', id: 'p2' }]);
    for (const til of ['p1', 'p2']) for (const [f, t] of [['pluss', 'pluss'], ['minus', 'minus']]) b.w.do({ a: 'koble', fra: 'bat', til, med: 'ledning', kontaktFra: f, kontaktTil: t }, { straks: true });
    return b;
  };
  it('løsner bare den ene', () => {
    const b = krets(); expect(b.T.lab.forbindelser()).toHaveLength(4);
    b.w.do({ a: 'koble-fra', fra: 'bat', til: 'p1', kontaktFra: 'pluss', kontaktTil: 'pluss' }, { straks: true });
    const l = b.T.lab.forbindelser(); expect(l).toHaveLength(3); expect(l.filter((x) => x.til === 'p2' || x.fra === 'p2')).toHaveLength(2);
    for (let i = 0; i < 20; i++) b.w.step(0.1); expect(Number(b.w.objects.get('p1')!.state.I ?? 0)).toBeCloseTo(0, 6); expect(Math.abs(Number(b.w.objects.get('p2')!.state.I ?? 0))).toBeGreaterThan(0.01);
  });
  it('samme svar når ledningen nevnes fra den andre enden', () => { const b = krets(); b.w.do({ a: 'koble-fra', fra: 'p1', til: 'bat', kontaktFra: 'pluss', kontaktTil: 'pluss' }, { straks: true }); expect(b.T.lab.forbindelser()).toHaveLength(3); });
  it('en ledning kan gå mellom to kontakter på samme ting, og løsnes igjen', () => {
    const b = benk([{ a: 'ta-fram', type: 'lyspaere', id: 'p1' }]); b.w.do({ a: 'koble', fra: 'p1', til: 'p1', med: 'ledning', kontaktFra: 'pluss', kontaktTil: 'minus' }, { straks: true }); expect(b.T.lab.forbindelser()).toHaveLength(1);
    b.w.do({ a: 'koble-fra', fra: 'p1', til: 'p1', kontaktFra: 'pluss', kontaktTil: 'minus' }, { straks: true }); expect(b.T.lab.forbindelser()).toHaveLength(0);
  });
});

describe('«Hva skjer?» har årsaken først', () => {
  const p = (kind: string, sist: number) => ({ ev: { kind, tekst: `${kind}${sist}` }, forst: sist, sist, ganger: 1 }) as unknown as Pagaende, r = (...l: Pagaende[]) => arsakForst(l).map((x) => x.ev.tekst);
  it('reaksjonen står foran fargeskiftet den ga', () => { expect(r(p('fargeendring', 12), p('noytralisasjon', 9))).toEqual(['noytralisasjon9', 'fargeendring12']); });
  it('et fargeskifte lenge etter er nyest og står først', () => { expect(r(p('fargeendring', 60), p('noytralisasjon', 9))).toEqual(['fargeendring60', 'noytralisasjon9']); });
  it('ingenting blir borte', () => { expect(r(p('felling', 30), p('fargeendring', 29), p('fargeendring', 28), p('gass', 2))).toEqual(['felling30', 'fargeendring29', 'fargeendring28', 'gass2']); expect(r()).toEqual([]); });
});
