/** Alle forsøkene i håndboka, i den rekkefølgen de står i heftet, med oppslag. */
import { KJEMI1 } from './forsok/kjemi1.ts';
import { KJEMI2_A } from './forsok/kjemi2-a.ts';
import { KJEMI2_B } from './forsok/kjemi2-b.ts';
import { MONSTER } from './forsok/_monster.ts';
import { NATURFAG_A } from './forsok/naturfag-a.ts';
import { NATURFAG_B } from './forsok/naturfag-b.ts';
import { STROM } from './forsok/strom.ts';
import type { Forsok, Niva } from './types.ts';

/** Rekkefølgen i docs/FORSOK.md: N01–N25, K01–K19, E01–E20, U01–U06. Strømforsøkene S01–S15 (docs/FORSOK-STROM.md) kommer sist i naturfag. */
export const REKKEFOLGE: Record<Niva, string[]> = {
  naturfag: ['pavisning-hydrogen', 'pavisning-oksygen', 'pavisning-karbondioksid', 'magnesium-brenner', 'jern-og-svovel', 'alkalimetaller-i-vann', 'flammefarger',
    'stearinlys-forbrenning', 'massebevaring', 'rodkal-indikator', 'noytralisasjon-koksalt', 'fellingsreaksjoner', 'spenningsrekka', 'blastein-krystallvann',
    'destillasjon-rodvin', 'papirkromatografi', 'salt-og-sand', 'elefanttannkrem', 'elektrolyse-vann', 'elektrolyse-kobberklorid', 'pavisning-stivelse-protein-fett',
    'pavisning-glukose', 'eksoterm-endoterm', 'reaksjonsfart-kalkstein', 'havforsuring',
    'enkel-krets', 'serie-og-parallell', 'ohms-lov', 'motstander-fargekoder', 'varmespiral', 'motor-og-propell', 'elektromagnet', 'orsted-kompass', 'handgenerator',
    'led-formotstand', 'sikring-kortslutning', 'sitronbatteri', 'galvanisk-celle-motor', 'elektrolyse-samle-gass', 'elektrolyse-saltvann'],
  kjemi1: ['lage-losning-malekolbe', 'titrering-sterk-syre', 'eddiksyre-i-eddik', 'titrerkurve-svak-syre', 'sterke-og-svake-syrer', 'noytralisasjonsentalpi',
    'hess-kobbersulfat', 'forbrenningsentalpi-alkoholer', 'reaksjonsfart-tiosulfat', 'reaksjonsfart-katalysator', 'likevekt-jerntiocyanat', 'likevekt-kobolt',
    'likevekt-kromat-dikromat', 'loselighet-kaliumnitrat', 'jod-ekstraksjon', 'klorid-i-saltvann', 'formel-magnesiumoksid', 'molvolum-hydrogen', 'kolorimetri-kobber'],
  kjemi2: ['loselighetsprodukt-kalsiumhydroksid', 'kc-jerntiocyanat', 'entropi-endoterm-reaksjon', 'buffer', 'fosforsyre-titrering', 'saltanalyse', 'permanganat-jern',
    'klorin-jodometri', 'c-vitamin', 'edta-vannhardhet', 'daniell-celle', 'elektroplettering', 'korrosjon', 'oksidasjon-alkoholer', 'aldehyd-keton', 'bromvann-alken',
    'estersyntese', 'aspirin', 'sape', 'nylon'],
  utforsk: ['jodklokke', 'briggs-rauscher', 'kamelon', 'bla-flaske', 'luminol', 'gyllent-regn'],
};
const NIVAER: Niva[] = ['naturfag', 'kjemi1', 'kjemi2', 'utforsk'];
/** Plassen i heftet. Forsøk som ikke står i lista, kommer sist på nivået sitt. */
const plass = (f: Forsok) => { const i = REKKEFOLGE[f.niva].indexOf(f.id); return NIVAER.indexOf(f.niva) * 1000 + (i < 0 ? 999 : i); };

export const FORSOK: Forsok[] = [...MONSTER, ...NATURFAG_A, ...NATURFAG_B, ...STROM, ...KJEMI1, ...KJEMI2_A, ...KJEMI2_B]
  .map((f, i) => ({ f, i })).sort((a, b) => plass(a.f) - plass(b.f) || a.i - b.i).map((x) => x.f);

const etterId = new Map(FORSOK.map((f) => [f.id, f]));
export const finnForsok = (id: string): Forsok | undefined => etterId.get(id);
export const forsokPaNiva = (n: Niva): Forsok[] => FORSOK.filter((f) => f.niva === n);
