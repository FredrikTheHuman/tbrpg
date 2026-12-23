/** Naturfagforsøkene N14–N25 spilt gjennom i den hodeløse labben, med alle krav i `forvent`. */
import { describe, expect, test } from 'vitest';
import { NATURFAG_B } from '../src/handbook/forsok/naturfag-b.ts';
import type { Flekk } from '../src/lab/kromatografi.ts';
import type { World } from '../src/lab/world.ts';
import { feiltekst, kjorForsok, type Rapport } from './handbok-rigg.ts';

/** Verdien av en måling, for kontroller som ett enkelt `forvent` ikke kan uttrykke. */
const malt = (r: Rapport, navn: string): number => {
  const m = r.steg.flatMap((s) => s.malinger).find((x) => x.navn.startsWith(navn));
  if (!m) throw new Error(`Fant ingen måling som heter «${navn}»`);
  return m.verdi;
};

/** Sammenhenger mellom flere målinger, og ting som ikke står i et måleinstrument. */
const EKSTRA: Record<string, (r: Rapport, w: World) => void> = {
  'papirkromatografi': (_r, w) => {
    const flekker = (w.objekt('papir')?.state.flekker ?? []) as Flekk[];
    const navn = flekker.map((f) => f.stoff);
    // Den grønne konditorfargen skal ha delt seg i de to fargestoffene den er laget av.
    expect(navn.filter((s) => s && /briljantbl/i.test(s)).length).toBeGreaterThanOrEqual(2);
    expect(navn.filter((s) => s && /tartrazin/i.test(s)).length).toBeGreaterThanOrEqual(2);
    const bla = flekker.filter((f) => /briljantbl/i.test(f.stoff ?? '')), gul = flekker.filter((f) => /tartrazin/i.test(f.stoff ?? ''));
    // Blått går nesten sammen med fronten, gult klart kortere, og like stoffer like langt.
    expect(Math.min(...bla.map((f) => f.Rf))).toBeGreaterThan(0.9);
    expect(Math.max(...gul.map((f) => f.Rf))).toBeLessThan(0.8);
    expect(new Set(bla.map((f) => f.Rf)).size).toBe(1);
    expect(new Set(gul.map((f) => f.Rf)).size).toBe(1);
  },
  'elektrolyse-vann': (r) => {
    // Poenget med forsøket: dobbelt så mye hydrogen som oksygen. Litt over 2 fordi oksygen løser seg bedre i vannet.
    const forhold = malt(r, 'Volum hydrogen') / malt(r, 'Volum oksygen');
    expect(forhold).toBeGreaterThan(1.9);
    expect(forhold).toBeLessThan(2.3);
  },
  'elektrolyse-kobberklorid': (r) => {
    // Kobberet er forskjellen mellom to veiinger, og skal passe med Faradays lov: 300 C gir 0,099 g. Vekta viser 0,01 g.
    const ren = malt(r, 'Stav 1, ren'), belagt = malt(r, 'Stav 1 med kobber'), slutt = malt(r, 'Stav 1 til slutt');
    expect(belagt - ren).toBeGreaterThan(0.085);
    expect(belagt - ren).toBeLessThan(0.115);
    expect(slutt).toBeLessThan(belagt);
    expect(slutt).toBeGreaterThan(ren);
  },
  'reaksjonsfart-kalkstein': (r) => {
    // Dobbelt så sterk syre skal gi omtrent dobbelt så stort tap på samme tid.
    const forhold = (malt(r, 'Marmorbiter 1') - malt(r, '2 M biter, 480 s')) / (malt(r, 'Marmorbiter 2') - malt(r, '1 M biter, 480 s'));
    expect(forhold).toBeGreaterThan(1.7);
    expect(forhold).toBeLessThan(2.6);
  },
  'havforsuring': (r) => {
    // Hydrogenkarbonatet i sjøvann demper pH-fallet: minst en halv enhet forskjell mot destillert vann.
    expect(malt(r, 'Sjøvann etter CO₂') - malt(r, 'Destillert vann etter CO₂')).toBeGreaterThan(0.5);
  },
};

describe('naturfag b', () => {
  test('har de tolv forsøkene N14–N25', () => {
    expect(NATURFAG_B.map((f) => f.id)).toEqual([
      'blastein-krystallvann', 'destillasjon-rodvin', 'papirkromatografi', 'salt-og-sand', 'elefanttannkrem', 'elektrolyse-vann',
      'elektrolyse-kobberklorid', 'pavisning-stivelse-protein-fett', 'pavisning-glukose', 'eksoterm-endoterm', 'reaksjonsfart-kalkstein', 'havforsuring',
    ]);
  });
  test.each(NATURFAG_B.map((f) => [f.id, f] as const))('%s', (id, f) => {
    let verden: World | undefined;
    const r = kjorForsok(f, { etterSteg: (_, w) => { verden = w; } });
    expect(r.feil.map(feiltekst)).toEqual([]);
    EKSTRA[id]?.(r, verden!);
  }, 120_000);
});
