/** Kjører K01–K19 fra oppsett til siste steg i en ekte lab-verden og sjekker alt som skal observeres. */
import { describe, expect, test } from 'vitest';
import { MONSTER } from '../src/handbook/forsok/_monster.ts';
import { KJEMI1 } from '../src/handbook/forsok/kjemi1.ts';
import { feiltekst, kjorForsok, type Rapport } from './handbok-rigg.ts';

/** Verdien av en måling, for kontroller som ett enkelt `forvent` ikke kan uttrykke. */
const malt = (r: Rapport, navn: string): number => {
  const m = r.steg.flatMap((s) => s.malinger).find((x) => x.navn.startsWith(navn));
  if (!m) throw new Error(`Fant ingen måling som heter «${navn}»`);
  return m.verdi;
};

/**
 * Sammenhenger mellom flere målinger. Ett `forvent` kan bare se på én måler om gangen, så serier og forholdstall
 * kontrolleres her.
 */
const EKSTRA: Record<string, (r: Rapport) => void> = {
  'sterke-og-svake-syrer': (r) => {
    // Tabellverdier for 0,1 mol/L ved 20 °C, i mS/cm. Bare to av de åtte kan kontrolleres med `forvent`.
    const fasit: [string, number][] = [['Ledningsevne i HCl', 35], ['Ledningsevne i CH₃COOH', 0.47], ['Ledningsevne i NH₄Cl', 11.6],
      ['Ledningsevne i NaCl', 9.6], ['Ledningsevne i CH₃COONa', 7.0], ['Ledningsevne i NH₃', 0.33], ['Ledningsevne i NaOH', 20.6]];
    for (const [navn, v] of fasit) {
      expect(malt(r, navn), navn).toBeGreaterThan(0.85 * v);
      expect(malt(r, navn), navn).toBeLessThan(1.15 * v);
    }
    // De sterke elektrolyttene leder hundre ganger bedre enn de svake.
    expect(malt(r, 'Ledningsevne i HCl') / malt(r, 'Ledningsevne i CH₃COOH')).toBeGreaterThan(50);
  },
  'reaksjonsfart-tiosulfat': (r) => {
    // Farten er første orden i tiosulfat: 1/t delt på volumet tiosulfat skal være tilnærmet konstant.
    const k = [['50 mL', 50], ['40 mL', 40], ['30 mL', 30], ['20 mL', 20], ['10 mL', 10]].map(([n, v]) => 1 / malt(r, `Tid, ${n}`) / (v as number));
    expect(Math.max(...k) / Math.min(...k)).toBeLessThan(1.2);
    // 25 mL er halve konsentrasjonen av 50 mL. Da skal tiden bli dobbelt så lang, slik eleven spår.
    expect(malt(r, 'Tid, 25 mL') / malt(r, 'Tid, 50 mL') / 2).toBeGreaterThan(0.85);
    expect(malt(r, 'Tid, 25 mL') / malt(r, 'Tid, 50 mL') / 2).toBeLessThan(1.15);
    // Temperaturen er den samme i alle kolbene. Den undersøkes i temperatur-reaksjonsfart.
    expect(Math.abs(malt(r, 'Temperatur i kolbe 5') - malt(r, 'Temperatur i kolbe 1'))).toBeLessThan(1);
  },
};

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
    const r = kjorForsok(f!, { maksSek: 240 });
    expect(r.feil.map(feiltekst)).toEqual([]);
    EKSTRA[id]?.(r);
  }, 250_000);
});
