import { describe, expect, it } from 'vitest';
import type { Action } from '../src/lab/types.ts';
import { cellespenningAlkalisk, DIODE, leddata } from '../src/lab/strom-komponenter.ts';
import { diodestrom, gaaFram, kondensator, kilde, motstand, Nett, type Gren } from '../src/lab/strom-nett.ts';
import { World } from '../src/lab/world.ts';
import { lagLab, type Lab } from './lab-hjelp.ts';

const S = (l: Lab, id: string) => l.w.objects.get(id)!.state;
/** Ledning mellom to kontakter skrevet som 'id.kontakt'. */
const led = (l: Lab, a: string, b: string) => { const [f, kf] = a.split('.'), [t, kt] = b.split('.'); l.gjor({ a: 'koble', fra: f, til: t, med: 'ledning', kontaktFra: kf, kontaktTil: kt } as Action); };
const rekke = (l: Lab, ...p: string[]) => { for (let i = 0; i + 1 < p.length; i += 2) led(l, p[i], p[i + 1]); };
/** Strømforsyning s med spenningen U, og komponenter fra listen [type, id, størrelse?, state?]. */
function benk(U: number, deler: [string, string, string?, Record<string, unknown>?][], Imaks = 3): Lab {
  const l = lagLab(); l.ta('stromforsyning', 's', -0.7, -0.2, undefined, { state: { U, pa: true, Imaks } });
  deler.forEach(([type, id, storrelse, state], i) => l.ta(type, id, -0.45 + (i % 8) * 0.15, -0.2 + Math.floor(i / 8) * 0.13, undefined, { storrelse, state })); return l;
}
/** Uavhengig løsning av et lineært nett: full nodeanalyse med Gauss-eliminasjon. */
function fasit(n: number, R: [number, number, number][], E: [number, number, number, number][]): number[] {
  const A = Array.from({ length: n }, () => Array<number>(n + 1).fill(0)); const g = (a: number, b: number, G: number, I: number) => { A[a][a] += G; A[b][b] += G; A[a][b] -= G; A[b][a] -= G; A[a][n] += I; A[b][n] -= I; };
  for (const [a, b, r] of R) g(a, b, 1 / r, 0); for (const [a, b, e, r] of E) g(a, b, 1 / r, e / r);
  A[0].fill(0); A[0][0] = 1;
  for (let k = 0; k < n; k++) { let p = k; for (let i = k; i < n; i++) if (Math.abs(A[i][k]) > Math.abs(A[p][k])) p = i; [A[p], A[k]] = [A[k], A[p]]; for (let i = 0; i < n; i++) if (i !== k) { const q = A[i][k] / A[k][k]; for (let j = k; j <= n; j++) A[i][j] -= q * A[k][j]; } }
  return A.map((r, i) => r[n] / r[i]);
}

describe('nettløseren', () => {
  it('gir samme svar som full nodeanalyse i tilfeldige nett', () => {
    let f = 7; const rnd = () => (f = (f * 16807) % 2147483647) / 2147483647;
    for (let k = 0; k < 40; k++) {
      const n = 3 + Math.floor(rnd() * 12), R: [number, number, number][] = [], E: [number, number, number, number][] = [];
      for (let i = 1; i < n; i++) R.push([i, Math.floor(rnd() * i), 10 ** (rnd() * 4 - 1)]);
      for (let i = 0; i < n; i++) { const a = Math.floor(rnd() * n), b = Math.floor(rnd() * n); if (a !== b) R.push([a, b, 10 ** (rnd() * 4 - 1)]); }
      for (let i = 0; i < 3; i++) { const a = Math.floor(rnd() * n), b = Math.floor(rnd() * n); if (a !== b) E.push([a, b, rnd() * 10, 0.1 + rnd()]); }
      const G: Gren[] = [...R.map(([a, b, r]) => motstand(`${a}`, `${b}`, r)), ...E.map(([a, b, e, r]) => kilde(`${a}`, `${b}`, e, r))], net = new Nett(G), v = fasit(n, R, E), V = new Map<string, number>();
      expect(net.los()).toBe(true); net.lagre(V); for (let i = 1; i < n; i++) expect(V.get(`${i}`)! - V.get('0')!).toBeCloseTo(v[i], 5);
      const sum = new Map<string, number>(); for (const g of G) { sum.set(g.a, (sum.get(g.a) ?? 0) + g.I); sum.set(g.b, (sum.get(g.b) ?? 0) - g.I); } for (const [q, I] of sum) expect(Math.abs(I), `Kirchhoff i ${q}`).toBeLessThan(1e-6);
    }
  });
  it('tåler kortslutning, løse ender og parallelle kilder', () => {
    const p = [kilde('a', 'b', 9, 0.1), kilde('a', 'b', 1.5, 0.1), motstand('a', 'b', 1e-3), motstand('c', 'd', 5), motstand('d', 'd', 1)], n = new Nett(p);
    expect(n.los()).toBe(true); expect(p[2].I).toBeCloseTo((9 / 0.1 + 1.5 / 0.1) / (1 + 0.02), 1); expect(p[3].I).toBeCloseTo(0, 9);
  });
  it('RC-krets følger eksponentialkurven innen 0,2 %', () => {
    const k = kondensator('a', '0', 1e-3, 0.001, 0), n = new Nett([kilde('a', '0', 10, 1000), k]); let h = 1e-3; for (let i = 1; i <= 30; i++) { h = gaaFram(n, [k], 0.1, h, () => {}).h; expect(Math.abs(k.y - 10 * (1 - Math.exp(-i * 0.1)))).toBeLessThan(0.02); }
  });
});

describe('Ohms lov, serie og parallell', () => {
  it('U = R · I for alle motstandene', () => {
    for (const [str, R] of [['10', 10], ['47', 47], ['220', 220], ['1k', 1000], ['4k7', 4700], ['10k', 10000]] as const) { const l = benk(4, [['motstand', 'r', str]]); rekke(l, 's.pluss', 'r.a', 'r.b', 's.minus'); l.w.step(0.5); expect(S(l, 'r').I * R).toBeCloseTo(4, 1); expect(S(l, 's').I).toBeCloseTo(S(l, 'r').I, 6); }
  });
  it('serie: samme strøm, spenningene legges sammen; amperemeter og voltmeter viser det', () => {
    const l = benk(6, [['motstand', 'r1', '100'], ['motstand', 'r2', '220'], ['multimeter', 'A', undefined, { modus: 'mA' }], ['multimeter', 'V']]);
    rekke(l, 's.pluss', 'A.pluss', 'A.minus', 'r1.a', 'r1.b', 'r2.a', 'r2.b', 's.minus'); rekke(l, 'V.pluss', 'r2.a', 'V.minus', 'r2.b'); l.w.step(1);
    expect(l.w.reading('A')).toMatchObject({ enhet: 'mA' }); expect(l.w.reading('A')!.verdi!).toBeCloseTo(6000 / 321, 1); expect(l.w.reading('V')!.verdi!).toBeCloseTo((6 * 220) / 321.2, 2); expect(S(l, 'r1').U + S(l, 'r2').U).toBeCloseTo(6, 1);
  });
  it('parallell: strømmene legges sammen', () => {
    const l = benk(6, [['motstand', 'r1', '100'], ['motstand', 'r2', '220']]); rekke(l, 's.pluss', 'r1.a', 'r1.b', 's.minus', 's.pluss', 'r2.a', 'r2.b', 's.minus'); l.w.step(0.5);
    expect(S(l, 'r1').I).toBeCloseTo(0.06, 3); expect(S(l, 'r2').I).toBeCloseTo(6 / 220, 3); expect(S(l, 's').I).toBeCloseTo(S(l, 'r1').I + S(l, 'r2').I, 6);
  });
  it('skyvemotstanden er en spenningsdeler', () => {
    const l = benk(6, [['skyvemotstand', 'p'], ['multimeter', 'V']]); rekke(l, 's.pluss', 'p.a', 'p.b', 's.minus', 'V.pluss', 'p.loper', 'V.minus', 'p.b');
    for (const x of [0, 0.25, 0.5, 1]) { l.gjor({ a: 'sett', id: 'p', felt: 'andel', verdi: x }); l.w.step(0.3); expect(l.w.reading('V')!.verdi!).toBeCloseTo(6 * (1 - x), 1); }
  });
  it('multimeteret måler motstand, og viser O.L når det ikke er kontakt', () => {
    const l = lagLab(); l.ta('multimeter', 'm', 0, 0, undefined, { state: { modus: 'ohm' } }); l.w.step(0.3); expect(l.w.reading('m')!.tekst).toBe('O.L'); l.ta('motstand', 'r', 0.3, 0, undefined, { storrelse: '4k7' }); rekke(l, 'm.pluss', 'r.a', 'r.b', 'm.minus'); l.w.step(0.3);
    expect(l.w.reading('m')).toMatchObject({ enhet: 'kΩ' }); expect(l.w.reading('m')!.verdi!).toBeCloseTo(4.7, 2);
  });
  it('måling av motstand med spenning på gir beskjed', () => { const l = benk(6, [['motstand', 'r'], ['multimeter', 'm', undefined, { modus: 'ohm' }]]); rekke(l, 's.pluss', 'r.a', 'r.b', 's.minus', 'm.pluss', 'r.a', 'm.minus', 'r.b'); l.w.step(1); expect(l.meldinger().join()).toContain('uten spenning'); });
});

describe('energi', () => {
  it('P fra kildene er lik summen av P i resten av kretsen', () => {
    const l = benk(6, [['motstand', 'r1', '22'], ['lyspaere', 'p', '6'], ['led', 'd', 'rød'], ['motstand', 'r2', '220'], ['batteri', 'b', '4.5'], ['motstand', 'r3', '47']]);
    rekke(l, 's.pluss', 'r1.a', 'r1.b', 'p.pluss', 'p.minus', 's.minus', 'r1.b', 'r2.a', 'r2.b', 'd.pluss', 'd.minus', 's.minus', 'b.pluss', 'r3.a', 'r3.b', 'r1.b', 'b.minus', 's.minus'); l.w.step(4);
    const P = (id: string) => S(l, id).I * S(l, id).U, inn = S(l, 's').I * S(l, 's').Uut + P('b'), ut = ['r1', 'p', 'd', 'r2', 'r3'].reduce((s, x) => s + P(x), 0); expect(ut).toBeGreaterThan(0.3); expect(Math.abs(inn - ut) / inn).toBeLessThan(0.01); // 0,03 Ω i ledningene
  });
  it('batteriet blir tomt når ladningen er brukt opp', () => {
    const l = benk(1, []); l.ta('batteri', 'b', 0, 0, undefined, { storrelse: '9' }); l.ta('motstand', 'r', 0.2, 0, undefined, { storrelse: '47' }); S(l, 'b').rest = 0.3; rekke(l, 'b.pluss', 'r.a', 'r.b', 'b.minus'); l.w.step(1); const U0 = S(l, 'b').U; let Q = 0; const r0 = S(l, 'b').rest; for (let i = 0; i < 1000; i++) { l.w.step(1); Q += S(l, 'b').I; }
    expect((r0 - S(l, 'b').rest) * 2000).toBeCloseTo(Q, 0); expect(S(l, 'b').U).toBeLessThan(U0); expect(cellespenningAlkalisk(1)).toBeCloseTo(1.58, 2);
  });
  it('batteriet har indre motstand: klemmespenningen faller med strømmen', () => { const l = lagLab(); l.ta('batteri', 'b', 0); l.ta('motstand', 'r', 0.2, 0, undefined, { storrelse: '1' }); l.w.step(0.3); const E = S(l, 'b').U; rekke(l, 'b.pluss', 'r.a', 'r.b', 'b.minus'); l.w.step(0.3); const { U, I, Ri } = S(l, 'b'); expect(I).toBeGreaterThan(1.1); expect(E - U).toBeCloseTo(I * Ri, 2); });
});

describe('halvledere, lys og varme', () => {
  it('diodeligningen løses eksakt fra 1 pA til 10 A', () => { for (const d of [DIODE, leddata('rød'), leddata('hvit')]) for (const I of [1e-12, 1e-6, 1e-3, 0.02, 1, 10]) { const U = d.nVt * Math.log(I / d.Is + 1) + I * d.Rs, q = diodestrom(U, d); expect(q.I / I).toBeCloseTo(1, 6); const h = 1e-7; expect((diodestrom(U + h, d).I - diodestrom(U - h, d).I) / (2 * h) / q.g).toBeCloseTo(1, 3); } });
  it('LED: riktig spenning ved 20 mA, mørk under terskelen og i sperreretning', () => {
    for (const [f, V] of [['rød', 1.9], ['grønn', 2.2], ['blå', 3.0]] as const) { const l = benk(9, [['motstand', 'r', '330'], ['led', 'd', f]]); rekke(l, 's.pluss', 'r.a', 'r.b', 'd.pluss', 'd.minus', 's.minus'); l.w.step(1); expect(Math.abs(S(l, 'd').U - V), f).toBeLessThan(0.08); expect(S(l, 'd').lys).toBeGreaterThan(0.8);
      l.gjor({ a: 'sett', id: 's', felt: 'U', verdi: V - 0.7 }); l.w.step(1); expect(S(l, 'd').lys).toBeLessThan(0.05); }
    const l = benk(6, [['motstand', 'r', '330'], ['led', 'd', 'rød']]); rekke(l, 's.pluss', 'r.a', 'r.b', 'd.minus', 'd.pluss', 's.minus'); l.w.step(8); expect(S(l, 'd').lys).toBe(0); expect(l.meldinger().join()).toContain('feil vei');
  });
  it('LED uten seriemotstand brenner av med beskjed', () => { const l = benk(6, [['led', 'd', 'rød']]); rekke(l, 's.pluss', 'd.pluss', 'd.minus', 's.minus'); l.w.step(3); expect(S(l, 'd').rok).toBe(true); expect(l.meldinger().join()).toContain('motstand i serie'); l.gjor({ a: 'nullstill', id: 'd' }); expect(S(l, 'd').rok).toBe(false); });
  it('pæra lyser normalt på merkespenningen og har mye mindre motstand når den er kald', () => {
    for (const [str, U, I] of [['2.5', 2.5, 0.1], ['6', 6, 0.25], ['12', 12, 0.42]] as const) { const l = benk(U, [['lyspaere', 'p', str]]); rekke(l, 's.pluss', 'p.pluss', 'p.minus', 's.minus'); l.w.step(0.1); l.w.step(3); expect(S(l, 'p').I / I).toBeCloseTo(1, 1); expect(S(l, 'p').lyser).toBeCloseTo(1, 1);
      l.gjor({ a: 'sett', id: 's', felt: 'U', verdi: 0.05 }); l.w.step(3); expect(U / I / (S(l, 'p').U / S(l, 'p').I)).toBeGreaterThan(8); }
  });
  it('to like pærer i serie lyser svakere enn to i parallell', () => {
    const l = benk(2.5, [['lyspaere', 'a', '2.5'], ['lyspaere', 'b', '2.5']]); rekke(l, 's.pluss', 'a.pluss', 'a.minus', 'b.pluss', 'b.minus', 's.minus'); l.w.step(3); const serie = S(l, 'a').lyser; l.gjor({ a: 'koble-fra', fra: 'a' }); l.gjor({ a: 'koble-fra', fra: 'b' }); rekke(l, 's.pluss', 'a.pluss', 'a.minus', 's.minus', 's.pluss', 'b.pluss', 'b.minus', 's.minus'); l.w.step(3); expect(S(l, 'a').lyser).toBeGreaterThan(3 * serie);
  });
  it('for stor effekt brenner av motstanden, og en på 100 Ω tåler 9 V', () => { const l = benk(12, [['motstand', 'r', '10'], ['motstand', 'q', '100']]); rekke(l, 's.pluss', 'r.a', 'r.b', 's.minus', 's.pluss', 'q.a', 'q.b', 's.minus'); l.w.step(60); expect(S(l, 'r').rok).toBe(true); expect(S(l, 'q').rok).toBe(false); expect(S(l, 'q').T).toBeGreaterThan(60); });
  it('varmespiralen varmer vannet med P · t', () => {
    const l = benk(12, [], 3); l.ta('kalorimeter', 'k', 0, 0, [{ sub: 'H2O', mL: 150 }]); l.ta('varmespiral', 'h', 0.4); l.gjor({ a: 'plasser', id: 'h', i: 'k' }); rekke(l, 's.pluss', 'h.a', 'h.b', 's.minus'); const T0 = l.T('k'); l.w.step(60); const P = S(l, 'h').U * S(l, 'h').I, dT = l.T('k') - T0; expect(P).toBeCloseTo(27.9, 0); const f = (P * 60) / (dT * 150 * 4.18); expect(f).toBeGreaterThan(1); expect(f).toBeLessThan(1.15); expect(S(l, 'h').glod).toBe(0);
  });
  it('varmespiralen gløder tørr og gir beskjed', () => { const l = benk(12, [['varmespiral', 'h']]); rekke(l, 's.pluss', 'h.a', 'h.b', 's.minus'); l.w.step(60); expect(S(l, 'h').glod).toBeGreaterThan(0.1); expect(l.meldinger().join()).toContain('ikke dekket'); });
  it('LDR og termistor endrer motstand riktig vei', () => {
    const l = lagLab(); l.ta('ldr', 'l', 0); l.ta('termistor', 't', 0.3); const R = (lys: number) => { l.gjor({ a: 'sett', id: 'l', felt: 'lys', verdi: lys }); l.w.step(0.3); return S(l, 'l').R; }; expect(R(0)).toBeGreaterThan(50 * R(0.6)); expect(R(0.6)).toBeGreaterThan(5 * R(1));
    l.w.step(20); const kald = S(l, 't').R; expect(kald).toBeCloseTo(1220, -2); l.ta('begerglass', 'b', 0.3, 0.1, [{ sub: 'H2O', mL: 150, T: 80 }], { storrelse: '250' }); l.gjor({ a: 'plasser', id: 't', i: 'b' }); l.w.step(60); expect(S(l, 't').T).toBeCloseTo(l.T('b'), 0); expect(S(l, 't').R).toBeLessThan(0.2 * kald);
  });
});

describe('motor, magnetisme og kilder', () => {
  it('motoren går fortere uten propell og trekker mindre strøm; snudd polaritet snur retningen', () => {
    const l = benk(3, [['elmotor', 'm']]); rekke(l, 's.pluss', 'm.pluss', 'm.minus', 's.minus'); l.w.step(4); const f = S(l, 'm').rpm, i = S(l, 'm').I; expect(f).toBeGreaterThan(2500); expect(i).toBeLessThan(0.02);
    l.ta('propell', 'p', 0.5); l.gjor({ a: 'plasser', id: 'p', i: 'm' }); l.w.step(4); expect(S(l, 'm').rpm).toBeLessThan(0.95 * f); expect(S(l, 'm').I).toBeGreaterThan(4 * i); expect(S(l, 'p').rpm).toBe(S(l, 'm').rpm); expect(S(l, 'p').luft).toBeGreaterThan(1);
    l.gjor({ a: 'koble-fra', fra: 'm' }); l.w.step(6); expect(Math.abs(S(l, 'm').rpm)).toBeLessThan(200); rekke(l, 's.pluss', 'm.minus', 'm.pluss', 's.minus'); l.w.step(4); expect(S(l, 'm').rpm).toBeLessThan(-2000);
  });
  it('propellen sitter på akselen', () => { const l = lagLab(); l.ta('elmotor', 'm', 0); l.ta('propell', 'p', 0.3); l.gjor({ a: 'plasser', id: 'p', i: 'm' }); const a = l.w.worldPose('p').pos; expect(Math.hypot(a[0], a[2] - 0.036)).toBeLessThan(0.01); });
  it('sikringen går ved overlast og ikke ellers', () => { for (const [R, gaar] of [['10', false], ['1', true]] as const) { const l = benk(5, [['sikring', 'f', '1'], ['motstand', 'r', R]]); rekke(l, 's.pluss', 'f.a', 'f.b', 'r.a', 'r.b', 's.minus'); l.w.step(8); expect(S(l, 'f').rok).toBe(gaar); if (gaar) expect(S(l, 's').I).toBeCloseTo(0, 6); } });
  it('kondensatoren lades med τ = RC og gir strøm tilbake', () => {
    const l = benk(6, [['motstand', 'r', '1k'], ['kondensator', 'c', '1000'], ['vendebryter', 'v'], ['motstand', 'u', '1k']]); rekke(l, 's.pluss', 'v.a', 'v.felles', 'r.a', 'r.b', 'c.pluss', 'c.minus', 's.minus', 'v.b', 's.minus'); l.w.step(1); expect(S(l, 'c').U).toBeCloseTo(6 * (1 - Math.exp(-1)), 1); l.w.step(6); expect(S(l, 'c').ladning).toBeCloseTo(6e-3, 4);
    l.gjor({ a: 'sett', id: 'v', felt: 'stilling', verdi: 'b' }); l.w.step(1); expect(S(l, 'c').U).toBeCloseTo(6 * Math.exp(-1), 1); expect(S(l, 'r').I).toBeLessThan(0);
  });
  it('elektromagneten løfter binders med kjerne og slipper dem når strømmen brytes', () => {
    const l = benk(6, [['spole', 'm', '600'], ['bryter', 'b', undefined, { pa: true }]]); const p = l.w.worldPose('m').pos; l.ta('binders', 'k', p[0] + 0.12, p[2]); rekke(l, 's.pluss', 'b.a', 'b.b', 'm.a', 'm.b', 's.minus'); l.w.step(2); const n = S(l, 'm').binders; expect(n).toBeGreaterThan(15); expect(S(l, 'k').antall + n).toBe(40);
    l.gjor({ a: 'sett', id: 'm', felt: 'kjerne', verdi: false }); l.w.step(1); expect(S(l, 'm').binders).toBeLessThan(5); l.gjor({ a: 'sett', id: 'b', felt: 'pa', verdi: false }); l.w.step(1); expect(S(l, 'm').binders).toBe(0); expect(S(l, 'k').antall).toBe(40);
  });
  it('kompasset peker mot nord, slår ut under en ledning med strøm og snur med strømmen', () => {
    const l = lagLab(); l.ta('stromforsyning', 's', -0.7, -0.2, undefined, { state: { U: 3, pa: true, Imaks: 3 } }); l.ta('motstand', 'r', 0, -0.2, undefined, { storrelse: '1' }); l.ta('motstand', 'q', 0, 0.2, undefined, { storrelse: '1' }); l.ta('kompass', 'k', 0.042, 0); l.w.step(8); expect(Math.abs(S(l, 'k').vinkel)).toBeLessThan(0.02);
    rekke(l, 's.pluss', 'r.a', 'r.b', 'q.b', 'q.a', 's.minus'); l.w.step(8); const v = S(l, 'k').vinkel; expect(Math.abs(v)).toBeGreaterThan(0.3); l.gjor({ a: 'koble-fra', fra: 's' }); rekke(l, 's.minus', 'r.a', 'q.a', 's.pluss'); l.w.step(8); expect(S(l, 'k').vinkel).toBeCloseTo(-v, 1);
  });
  it('solcella driver motoren i lys, og håndgeneratoren tenner pæra', () => {
    const l = lagLab(); l.ta('solcelle', 'c', -0.4, 0, undefined, { state: { lys: 1 } }); l.ta('elmotor', 'm', 0); rekke(l, 'c.pluss', 'm.pluss', 'm.minus', 'c.minus'); l.w.step(3); expect(S(l, 'm').rpm).toBeGreaterThan(1500); l.gjor({ a: 'sett', id: 'c', felt: 'lys', verdi: 0 }); l.w.step(10); expect(S(l, 'm').rpm).toBe(0);
    l.ta('haandgenerator', 'h', 0.4); l.ta('lyspaere', 'p', 0.7); rekke(l, 'h.pluss', 'p.pluss', 'p.minus', 'h.minus'); l.gjor({ a: 'sett', id: 'h', felt: 'fart', verdi: 1.3 }); l.w.step(2); expect(S(l, 'p').lyser).toBeGreaterThan(0.5); expect(S(l, 'h').I).toBeCloseTo(S(l, 'p').I, 6);
  });
  it('batterier i serie legger sammen spenningen, og summeren piper bare riktig vei', () => {
    const l = lagLab(); for (let i = 0; i < 3; i++) l.ta('batteri', `b${i}`, -0.5 + i * 0.15); l.ta('summer', 'z', 0.2); rekke(l, 'b0.pluss', 'b1.minus', 'b1.pluss', 'b2.minus', 'b2.pluss', 'z.pluss', 'z.minus', 'b0.minus'); l.w.step(1); expect(S(l, 'z').U).toBeCloseTo(4.7, 1); expect(S(l, 'z').lyd).toBeGreaterThan(0.8);
    l.gjor({ a: 'koble-fra', fra: 'z' }); rekke(l, 'b2.pluss', 'z.minus', 'z.pluss', 'b0.minus'); l.w.step(1); expect(S(l, 'z').lyd).toBe(0);
  });
});

describe('meldinger', () => {
  it('kortslutning av batteriet', () => { const l = lagLab(); l.ta('batteri', 'b', 0); l.ta('bryter', 'k', 0.3); rekke(l, 'b.pluss', 'k.a', 'k.b', 'b.minus'); l.w.step(6); expect(l.meldinger()).toEqual([]); l.gjor({ a: 'sett', id: 'k', felt: 'pa', verdi: true }); l.w.step(1); expect(l.meldinger().join()).toContain('Kortslutning'); expect(S(l, 'b').I).toBeGreaterThan(5); });
  it('amperemeter i parallell gir beskjed og brenner sikringen', () => { const l = lagLab(); l.ta('batteri', 'b', 0, 0, undefined, { storrelse: '4.5' }); l.ta('multimeter', 'm', 0.3, 0, undefined, { state: { modus: 'mA' } }); rekke(l, 'b.pluss', 'm.pluss', 'm.minus', 'b.minus'); l.w.step(3); expect(l.meldinger().join()).toContain('rett over'); expect(S(l, 'm').rok).toBe(true); l.gjor({ a: 'nullstill', id: 'm' }); expect(S(l, 'm').rok).toBe(false); });
  it('åpen krets og voltmeter i serie', () => {
    const l = lagLab(); l.ta('batteri', 'b', 0, 0, undefined, { storrelse: '4.5' }); l.ta('lyspaere', 'p', 0.3); l.ta('multimeter', 'm', 0.6); rekke(l, 'b.pluss', 'p.pluss'); l.w.step(3); expect(l.meldinger()).toEqual([]); l.w.step(3); expect(l.meldinger().join()).toContain('ikke sluttet'); rekke(l, 'p.minus', 'm.pluss', 'm.minus', 'b.minus'); l.w.step(7); expect(l.meldinger().join()).toContain('Voltmeteret står i serie'); expect(S(l, 'p').lyser).toBe(0);
  });
  it('to vendebrytere styrer samme pære (trappelys)', () => {
    const l = benk(2.5, [['vendebryter', 'x'], ['vendebryter', 'y'], ['lyspaere', 'p']]); rekke(l, 's.pluss', 'x.felles', 'x.a', 'y.a', 'x.b', 'y.b', 'y.felles', 'p.pluss', 'p.minus', 's.minus'); const pa = () => { l.w.step(1.5); return S(l, 'p').lyser > 0.5; }; expect(pa()).toBe(true); l.gjor({ a: 'sett', id: 'x', felt: 'stilling', verdi: 'b' }); expect(pa()).toBe(false); l.gjor({ a: 'sett', id: 'y', felt: 'stilling', verdi: 'b' }); expect(pa()).toBe(true);
  });
});

describe('lagring og fart', () => {
  it('lagret benk fortsetter likt', () => {
    const l = benk(5, [['motstand', 'r', '1k'], ['kondensator', 'c', '4700'], ['elmotor', 'm'], ['lyspaere', 'p', '6']]); rekke(l, 's.pluss', 'r.a', 'r.b', 'c.pluss', 'c.minus', 's.minus', 's.pluss', 'm.pluss', 'm.minus', 'p.pluss', 'p.minus', 's.minus'); l.w.step(1); const w = new World(); w.restore(l.w.serialize()); l.w.step(1); w.step(1);
    for (const id of ['r', 'c', 'm', 'p']) for (const f of ['I', 'U', 'rpm', 'T']) if (typeof S(l, id)[f] === 'number') expect(w.objects.get(id)!.state[f], `${id}.${f}`).toBeCloseTo(S(l, id)[f], 3); expect(w.tubes[0].kontaktFra).toBe('pluss');
  });
  it('gamle koblinger med polFra/polTil virker fortsatt', () => { const l = benk(5, [['motstand', 'r', '100']]); l.w.tubes.push({ fra: 's', til: 'r', med: 'ledning', polFra: '+', polTil: '+' }, { fra: 'r', til: 's', med: 'ledning', polFra: '-', polTil: '-' }); l.w.step(0.5); expect(S(l, 'r').I).toBeCloseTo(0.05, 3); });
  /** Prosessortid i denne tråden, ms, så andre programmer på maskinen ikke teller med. */
  const cpu = () => { const c = (process as unknown as { threadCpuUsage(): { user: number; system: number } }).threadCpuUsage(); return (c.user + c.system) / 1000; };
  it('20 komponenter tar under 0,5 ms per steg', () => {
    const d: [string, string, string?][] = []; for (let i = 0; i < 5; i++) d.push(['motstand', `r${i}`, '100'], ['lyspaere', `p${i}`, '6'], ['led', `l${i}`, 'rød'], ['kondensator', `c${i}`, '1000']); const l = benk(9, d);
    for (let i = 0; i < 5; i++) rekke(l, 's.pluss', `r${i}.a`, `r${i}.b`, `l${i}.pluss`, `l${i}.minus`, `p${i}.pluss`, `p${i}.minus`, 's.minus', `c${i}.pluss`, `r${i}.b`, `c${i}.minus`, 's.minus'); let ms = Infinity; for (let k = 0; k < 8; k++) { const t = cpu(); l.w.step(15); ms = Math.min(ms, (cpu() - t) / 150); } expect(ms).toBeLessThan(0.5);
  });
});
