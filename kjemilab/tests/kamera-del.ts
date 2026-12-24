import { describe, expect, it } from 'vitest';
import { FORSOK } from '../src/handbook/index.ts';
import { spillMedKamera, type Kamerafeil } from './kamera-hjelp.ts';

const pent = (x: Kamerafeil): string => `steg ${x.steg}, ${x.hva}: ${x.id} er ${{ utenfor: 'utenfor bildet', liten: 'for liten', skjult: 'skjult', kant: 'sett fra kanten' }[x.hvorfor] ?? x.hvorfor} på ${x.skjerm} (${x.tall})`;
/** Hver `av`-te forsøk, så hver fil tar under et minutt. */
export function kameradel(nr: number, av: number): void {
  describe(`kameraet viser det som skjer, del ${nr} av ${av}`, () => {
    for (const f of FORSOK.filter((_, i) => i % av === nr - 1)) it(f.id, () => {
      const r = spillMedKamera(f); expect(r.grunn).toBeUndefined(); expect(r.ferdig).toBe(true); expect(r.feil.map(pent)).toEqual([]);
      expect(r.flytt / Math.max(1, r.handlinger), 'kameraet skal ikke flakke').toBeLessThan(0.75);
    }, 240_000); // to–ti sekunder på en ledig maskin
  });
}
