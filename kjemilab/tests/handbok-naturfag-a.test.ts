/** Forsøkene N01–N13 i håndboka, spilt av fra start til slutt. N03 ligger i mønsterfila. */
import { describe, expect, test } from 'vitest';
import { MONSTER } from '../src/handbook/forsok/_monster.ts';
import { NATURFAG_A } from '../src/handbook/forsok/naturfag-a.ts';
import { feiltekst, kjorForsok, type Rapport } from './handbok-rigg.ts';

/** Verdien av en måling, for kontroller som ett enkelt `forvent` ikke kan uttrykke. */
const malt = (r: Rapport, navn: string): number => {
  const m = r.steg.flatMap((s) => s.malinger).find((x) => x.navn.startsWith(navn));
  if (!m) throw new Error(`Fant ingen måling som heter «${navn}»`);
  return m.verdi;
};

/** Sammenhenger mellom flere målinger. */
const EKSTRA: Record<string, (r: Rapport) => void> = {
  'stearinlys-forbrenning': (r) => {
    // Mer luft gir lengre brennetid, men ikke mer enn volumforholdet 2,4.
    const forhold = malt(r, 'Tid til flammen slukner, 600 mL') / malt(r, 'Tid til flammen slukner, 250 mL');
    expect(forhold).toBeGreaterThan(1.5);
    expect(forhold).toBeLessThan(2.6);
  },
  'massebevaring': (r) => {
    // Hele poenget: massen i det lukkede systemet er den samme før og etter, og synker først når gassen slipper ut.
    expect(Math.abs(malt(r, 'Lukket kolbe, etter reaksjonen') - malt(r, 'Lukket kolbe, ved start'))).toBeLessThanOrEqual(0.0101);
    expect(malt(r, 'Lukket kolbe, etter reaksjonen') - malt(r, 'Lukket kolbe, etter at den er åpnet')).toBeGreaterThan(0.04);
  },
};

const N03 = MONSTER.filter((f) => f.id === 'pavisning-karbondioksid');
const ALLE = [...NATURFAG_A.slice(0, 2), ...N03, ...NATURFAG_A.slice(2)];

describe('naturfag N01–N13', () => {
  test('alle tretten er med, i samme rekkefølge som i docs/FORSOK.md', () => {
    expect(ALLE.map((f) => f.id)).toEqual(['pavisning-hydrogen', 'pavisning-oksygen', 'pavisning-karbondioksid', 'magnesium-brenner', 'jern-og-svovel',
      'alkalimetaller-i-vann', 'flammefarger', 'stearinlys-forbrenning', 'massebevaring', 'rodkal-indikator', 'noytralisasjon-koksalt', 'fellingsreaksjoner', 'spenningsrekka']);
  });
  test.each(ALLE.map((f) => [f.id, f] as const))('%s', (id, f) => {
    const r = kjorForsok(f);
    expect(r.feil.map(feiltekst)).toEqual([]);
    EKSTRA[id]?.(r);
  }, 90_000);
});
