/** Forsøkene N01–N13 i håndboka, spilt av fra start til slutt. N03 ligger i mønsterfila. */
import { describe, expect, test } from 'vitest';
import { MONSTER } from '../src/handbook/forsok/_monster.ts';
import { NATURFAG_A } from '../src/handbook/forsok/naturfag-a.ts';
import { feiltekst, kjorForsok } from './handbok-rigg.ts';

const N03 = MONSTER.filter((f) => f.id === 'pavisning-karbondioksid');
const ALLE = [...NATURFAG_A.slice(0, 2), ...N03, ...NATURFAG_A.slice(2)];

describe('naturfag N01–N13', () => {
  test('alle tretten er med, i samme rekkefølge som i docs/FORSOK.md', () => {
    expect(ALLE.map((f) => f.id)).toEqual(['pavisning-hydrogen', 'pavisning-oksygen', 'pavisning-karbondioksid', 'magnesium-brenner', 'jern-og-svovel',
      'alkalimetaller-i-vann', 'flammefarger', 'stearinlys-forbrenning', 'massebevaring', 'rodkal-indikator', 'noytralisasjon-koksalt', 'fellingsreaksjoner', 'spenningsrekka']);
  });
  test.each(ALLE.map((f) => [f.id, f] as const))('%s', (_, f) => { expect(kjorForsok(f).feil.map(feiltekst)).toEqual([]); }, 90_000);
});
