/** Kjører K01–K19 fra oppsett til siste steg i en ekte lab-verden og sjekker alt som skal observeres. */
import { describe, expect, test } from 'vitest';
import { MONSTER } from '../src/handbook/forsok/_monster.ts';
import { KJEMI1 } from '../src/handbook/forsok/kjemi1.ts';
import { feiltekst, kjorForsok } from './handbok-rigg.ts';

/** Rekkefølgen i docs/FORSOK.md. K02 er mønsterforsøket. */
const IDER = [
  'lage-losning-malekolbe', 'titrering-sterk-syre', 'eddiksyre-i-eddik', 'titrerkurve-svak-syre', 'sterke-og-svake-syrer',
  'noytralisasjonsentalpi', 'hess-kobbersulfat', 'forbrenningsentalpi-alkoholer', 'reaksjonsfart-tiosulfat', 'reaksjonsfart-katalysator',
  'likevekt-jerntiocyanat', 'likevekt-kobolt', 'likevekt-kromat-dikromat', 'loselighet-kaliumnitrat', 'jod-ekstraksjon',
  'klorid-i-saltvann', 'formel-magnesiumoksid', 'molvolum-hydrogen', 'kolorimetri-kobber',
];
const ALLE = [...MONSTER, ...KJEMI1];

describe('kjemi 1', () => {
  test('K01–K19 finnes, hver én gang', () => {
    expect(KJEMI1.map((f) => f.id).sort()).toEqual(IDER.filter((id) => id !== 'titrering-sterk-syre').sort());
    expect(KJEMI1.every((f) => f.niva === 'kjemi1')).toBe(true);
  });
  test.each(IDER)('%s', (id) => {
    const f = ALLE.find((x) => x.id === id);
    expect(f, `${id} mangler`).toBeDefined();
    expect(kjorForsok(f!, { maksSek: 240 }).feil.map(feiltekst)).toEqual([]);
  }, 250_000);
});
