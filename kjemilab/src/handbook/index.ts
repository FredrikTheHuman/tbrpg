/** Alle forsøkene i håndboka, i den rekkefølgen de står i heftet, med oppslag. */
import { KJEMI1 } from './forsok/kjemi1.ts';
import { KJEMI1_C } from './forsok/kjemi1-c.ts';
import { KJEMI2_A } from './forsok/kjemi2-a.ts';
import { KJEMI2_B } from './forsok/kjemi2-b.ts';
import { KJEMI2_C } from './forsok/kjemi2-c.ts';
import { MONSTER } from './forsok/_monster.ts';
import { NATURFAG_A } from './forsok/naturfag-a.ts';
import { NATURFAG_B } from './forsok/naturfag-b.ts';
import { NATURFAG_C } from './forsok/naturfag-c.ts';
import { STROM } from './forsok/strom.ts';
import type { Forsok, Niva } from './types.ts';

/** Rekkefølgen følger docs/FORSOK.md (N01–N25, K01–K19, E01–E20, U01–U06). De nye fra docs/FORSOK-NYE-*.md (N26–N32, K20–K25, E21–E30) står ved siden av det de ligner på, også de som ikke er skrevet ennå. Strømforsøkene S01–S15 (docs/FORSOK-STROM.md) kommer sist i naturfag. */
export const REKKEFOLGE: Record<Niva, string[]> = {
  naturfag: ['pavisning-hydrogen', 'pavisning-oksygen', 'pavisning-karbondioksid', 'magnesium-brenner', 'jern-og-svovel', 'alkalimetaller-i-vann', 'flammefarger',
    'stearinlys-forbrenning', 'massebevaring', 'termisk-spalting', 'rodkal-indikator', 'noytralisasjon-koksalt', 'ammoniakk-framstilling', 'fellingsreaksjoner', 'spenningsrekka', 'blastein-krystallvann',
    'destillasjon-rodvin', 'papirkromatografi', 'salt-og-sand', 'ledningsevne-stoffer', 'elefanttannkrem', 'elektrolyse-vann', 'elektrolyse-kobberklorid', 'pavisning-stivelse-protein-fett',
    'pavisning-glukose', 'eksoterm-endoterm', 'reaksjonsfart-kalkstein', 'havforsuring', 'gjaring-karbondioksid', 'amylase-stivelse', 'fotosyntese-vannplante', 'energi-i-nott',
    'enkel-krets', 'serie-og-parallell', 'ohms-lov', 'motstander-fargekoder', 'varmespiral', 'motor-og-propell', 'elektromagnet', 'orsted-kompass', 'handgenerator',
    'led-formotstand', 'sikring-kortslutning', 'sitronbatteri', 'galvanisk-celle-motor', 'elektrolyse-samle-gass', 'elektrolyse-saltvann'],
  kjemi1: ['lage-losning-malekolbe', 'titrering-sterk-syre', 'eddiksyre-i-eddik', 'totalsyre-juice', 'titrerkurve-svak-syre', 'titrering-svak-base', 'sterke-og-svake-syrer', 'noytralisasjonsentalpi',
    'hess-kobbersulfat', 'forbrenningsentalpi-alkoholer', 'reaksjonsfart-tiosulfat', 'temperatur-reaksjonsfart', 'reaksjonsfart-katalysator', 'likevekt-jerntiocyanat', 'likevekt-kobolt',
    'likevekt-kromat-dikromat', 'loselighet-kaliumnitrat', 'jod-ekstraksjon', 'klorid-i-saltvann', 'gravimetri-sulfat', 'formel-magnesiumoksid', 'kobberoksid-karbon', 'molvolum-hydrogen', 'molar-masse-butan', 'kolorimetri-kobber'],
  kjemi2: ['loselighetsprodukt-kalsiumhydroksid', 'kc-jerntiocyanat', 'entropi-endoterm-reaksjon', 'buffer', 'indikator-pka', 'fartslov-krystallfiolett', 'fosforsyre-titrering', 'saltanalyse', 'permanganat-jern', 'hydrogenperoksid-permanganat',
    'klorin-jodometri', 'oksygen-i-vann-winkler', 'c-vitamin', 'edta-vannhardhet', 'daniell-celle', 'konsentrasjonscelle-nernst', 'brenselcelle', 'blyakkumulator', 'elektroplettering', 'anodisering-aluminium', 'korrosjon', 'oksidasjon-alkoholer', 'aldehyd-keton', 'bromvann-alken',
    'estersyntese', 'aspirin', 'omkrystallisering-smeltepunkt', 'tynnsjiktkromatografi', 'sape', 'nylon'],
  utforsk: ['jodklokke', 'briggs-rauscher', 'kamelon', 'bla-flaske', 'luminol', 'gyllent-regn'],
};
const NIVAER: Niva[] = ['naturfag', 'kjemi1', 'kjemi2', 'utforsk'];
/** Plassen i heftet. Forsøk som ikke står i lista, kommer sist på nivået sitt. */
const plass = (f: Forsok) => { const i = REKKEFOLGE[f.niva].indexOf(f.id); return NIVAER.indexOf(f.niva) * 1000 + (i < 0 ? 999 : i); };

export const FORSOK: Forsok[] = [...MONSTER, ...NATURFAG_A, ...NATURFAG_B, ...NATURFAG_C, ...STROM, ...KJEMI1, ...KJEMI1_C, ...KJEMI2_A, ...KJEMI2_B, ...KJEMI2_C]
  .map((f, i) => ({ f, i })).sort((a, b) => plass(a.f) - plass(b.f) || a.i - b.i).map((x) => x.f);

const etterId = new Map(FORSOK.map((f) => [f.id, f]));
export const finnForsok = (id: string): Forsok | undefined => etterId.get(id);
export const forsokPaNiva = (n: Niva): Forsok[] => FORSOK.filter((f) => f.niva === n);
