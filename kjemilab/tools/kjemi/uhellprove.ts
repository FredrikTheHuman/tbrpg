/** Stresstest av uhellene gjennom hele laben: node tools/kjemi/uhellprove.ts */
import { lagLab } from '../../tests/lab-hjelp.ts';
import { forklarUhell } from '../../src/lab/uhell.ts';
const P: [string, string, any[], any[][]][] = [
  ['Na 5 g i 1 mol/L saltsyre', 'begerglass', [{ sub: 'HCl', mL: 200, M: 1 }], [[{ sub: 'Na', g: 5 }]]],
  ['Na 1 g i etanol', 'begerglass', [{ sub: 'etanol', mL: 100 }], [[{ sub: 'Na', g: 1 }]]],
  ['Na 2 g i parafinolje', 'begerglass', [{ sub: 'parafinolje', mL: 100 }], [[{ sub: 'Na', g: 2 }]]],
  ['Na 1 g på 2 mL vann', 'urglass', [{ sub: 'H2O', mL: 2 }], [[{ sub: 'Na', g: 1 }]]],
  ['20 biter Na à 0,05 g', 'begerglass', [{ sub: 'H2O', mL: 200 }], Array.from({ length: 20 }, () => [{ sub: 'Na', g: 0.05 }])],
  ['K 0,5 g i isvann', 'begerglass', [{ sub: 'H2O', mL: 200, T: 2 }], [[{ sub: 'K', g: 0.5 }]]],
  ['Cs 1 g', 'begerglass', [{ sub: 'H2O', mL: 200 }], [[{ sub: 'Cs', g: 1 }]]],
  ['Na 5 g i kolbe', 'erlenmeyerkolbe', [{ sub: 'H2O', mL: 150 }], [[{ sub: 'Na', g: 5 }]]],
  ['Na 5 g i cola', 'begerglass', [{ sub: 'cola', mL: 200 }], [[{ sub: 'Na', g: 5 }]]],
  ['vann på Na (omvendt)', 'begerglass', [{ sub: 'Na', g: 3 }], [[{ sub: 'H2O', mL: 100 }]]],
  ['vann i kons. svovelsyre', 'begerglass', [{ sub: 'H2SO4', mL: 50, M: 18 }], [[{ sub: 'H2O', mL: 50 }]]],
  ['kons. svovelsyre i vann', 'begerglass', [{ sub: 'H2O', mL: 200 }], [[{ sub: 'H2SO4', mL: 10, M: 18 }]]],
  ['Ca 5 g i vann', 'begerglass', [{ sub: 'H2O', mL: 200 }], [[{ sub: 'Ca', g: 5 }]]],
  ['Mg-pulver 5 g i 6 mol/L HCl', 'begerglass', [{ sub: 'HCl', mL: 100, M: 6 }], [[{ sub: 'Mg', g: 5, form: 'pulver' }]]],
];
const bare = process.argv[2];
for (const [navn, type, i, t] of P) {
  if (bare && !navn.includes(bare)) continue;
  try {
    const l = lagLab(); l.ta(type as any, 'b', 0, 0, i as any); l.w.step(0.5);
    for (const h of t) { for (const hva of h) l.w.do({ a: 'tilsett', til: 'b', hva } as any); l.w.step(t.length > 1 ? 0.5 : 0.1); }
    l.w.step(15); const s = l.w.krev('b').state as any;
    const u = l.w.uhell.map((x) => `${x.arsak} ${x.slag} styrke ${x.styrke.toFixed(2)} ${x.kJ.toFixed(1)} kJ t=${x.t.toFixed(1)}`);
    console.log(`${navn}: ${u.length ? u.join(' + ') : 'ingen uhell'} | ${s.knust ? 'KNUST' : s.sprukket ? 'sprukket' : 'helt'}${s.knust ? '' : ` | ${(l.mix('b').state.T - 273.15).toFixed(0)} °C`}`);
    if (l.w.uhell[0] && process.argv[3]) console.log(JSON.stringify(forklarUhell(l.w.uhell[0]), null, 1));
  } catch (e) { console.log(navn, 'KRASJ', String((e as Error).message).slice(0, 200)); }
}
