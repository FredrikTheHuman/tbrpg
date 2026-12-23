/** Naturfagforsøkene N14–N25 spilt gjennom i den hodeløse labben, med alle krav i `forvent`. */
import { describe, expect, test } from 'vitest';
import { NATURFAG_B } from '../src/handbook/forsok/naturfag-b.ts';
import { feiltekst, kjorForsok } from './handbok-rigg.ts';

describe('naturfag b', () => {
  test('har de tolv forsøkene N14–N25', () => {
    expect(NATURFAG_B.map((f) => f.id)).toEqual([
      'blastein-krystallvann', 'destillasjon-rodvin', 'papirkromatografi', 'salt-og-sand', 'elefanttannkrem', 'elektrolyse-vann',
      'elektrolyse-kobberklorid', 'pavisning-stivelse-protein-fett', 'pavisning-glukose', 'eksoterm-endoterm', 'reaksjonsfart-kalkstein', 'havforsuring',
    ]);
  });
  test.each(NATURFAG_B.map((f) => [f.id, f] as const))('%s', (_, f) => {
    expect(kjorForsok(f).feil.map(feiltekst)).toEqual([]);
  }, 120_000);
});
