import { describe, expect, it } from 'vitest';
import { celleinfo, kontaktpunkt, krokbane } from '../src/lab/circuits.ts';
import { oppsamlet } from '../src/lab/gasflow.ts';
import { nedsenket } from '../src/lab/strom-geometri.ts';
import { World } from '../src/lab/world.ts';
import type { Action } from '../src/lab/types.ts';
import { lagLab, type Lab } from './lab-hjelp.ts';

const F = 96485.332;
const S = (l: Lab, id: string) => l.w.objects.get(id)!.state;
const led = (l: Lab, a: string, b: string) => { const [f, kf] = a.split('.'), [t, kt] = b.split('.'); l.gjor({ a: 'koble', fra: f, til: t, med: 'ledning', kontaktFra: kf, kontaktTil: kt } as Action); };
const rekke = (l: Lab, ...p: string[]) => { for (let i = 0; i + 1 < p.length; i += 2) led(l, p[i], p[i + 1]); };
const el = (l: Lab, id: string, type: string, i: string, slot?: string, state?: Record<string, unknown>) => { l.ta(type, id, undefined, undefined, undefined, { state }); l.gjor({ a: 'plasser', id, i, slot }); };
/** Stativ med to klemmer og et glass under. */
function stativ(l: Lab, klemmer: string[]) { l.ta('stativ', 'st', 0); for (const k of klemmer) { l.ta('klemme', k, 0.4); l.gjor({ a: 'plasser', id: k, i: 'st' }); } }
const avstand = (l: Lab, a: string, b: string) => { const p = l.w.worldPose(a).pos, q = l.w.worldPose(b).pos; return Math.hypot(p[0] - q[0], p[2] - q[2]); };

describe('fri galvanisk celle', { timeout: 120000 }, () => {
  function daniell(last: [string, string?]): Lab {
    const l = lagLab(); l.ta('begerglass', 'z', -0.1, 0, [{ sub: 'ZnSO4', M: 1, mL: 120 }], { storrelse: '250' }); l.ta('begerglass', 'k', 0.1, 0, [{ sub: 'CuSO4', M: 1, mL: 120 }], { storrelse: '250' });
    el(l, 'ez', 'sinkplate', 'z'); el(l, 'ek', 'kobberplate', 'k'); l.gjor({ a: 'koble', fra: 'z', til: 'k', med: 'saltbro' }); l.ta(last[0], 'x', 0.5, 0, undefined, { storrelse: last[1] }); const [a, b] = l.w.objects.get('x')!.type === 'motstand' ? ['x.a', 'x.b'] : ['x.pluss', 'x.minus']; rekke(l, 'ek.klemme', a, 'ez.klemme', b); return l;
  }
  it('Daniell gir 1,10 V uten last, og driver strøm gjennom en last', () => {
    const v = daniell(['multimeter']); v.w.step(2); expect(v.w.reading('x')!.verdi!).toBeCloseTo(1.1, 1); expect(celleinfo(v.w, 'x')!.E).toBeCloseTo(1.1, 1);
    const l = daniell(['motstand', '100']); l.w.step(2); const s = S(l, 'x'); expect(s.U).toBeLessThan(0.75); expect(s.I).toBeGreaterThan(0.003); expect(S(l, 'ez').I).toBeCloseTo(s.I, 3); // anoden
    const m0 = S(l, 'ez').masse, n0 = S(l, 'ek').masse; let Q = 0; for (let i = 0; i < 300; i++) { l.w.step(2); Q += S(l, 'x').I * 2; } expect((S(l, 'ek').masse - n0) / ((Q / 2 / F) * 63.55)).toBeCloseTo(1, 1); expect((m0 - S(l, 'ez').masse) / ((Q / 2 / F) * 65.38)).toBeCloseTo(1, 1);
  });
  it('uten saltbro er det ingen spenning', () => { const l = daniell(['multimeter']); l.w.tubes = l.w.tubes.filter((t) => t.med !== 'saltbro'); l.w.step(2); expect(Math.abs(l.w.reading('x')!.verdi!)).toBeLessThan(0.02); });
  it('papirbro med KNO₃ virker, men har større motstand', () => {
    const l = daniell(['motstand', '100']); l.w.step(2); const a = S(l, 'x').I; [...l.w.objects.values()].find((o) => o.type === 'saltbro')!.storrelse = 'papir'; l.w.step(2); expect(S(l, 'x').I).toBeLessThan(0.6 * a); expect(S(l, 'x').I).toBeGreaterThan(5e-4);
  });
  it('sitronbatteri: én sitron gir ca. 1 V, tre i serie tenner en rød lysdiode', () => {
    const l = lagLab(); l.ta('multimeter', 'v', 0.7);
    for (let i = 0; i < 3; i++) { l.ta('sitron', `s${i}`, -0.4 + i * 0.15); el(l, `z${i}`, 'galvanisert spiker', `s${i}`); el(l, `k${i}`, 'kobberplate', `s${i}`); }
    rekke(l, 'k0.klemme', 'v.pluss', 'z0.klemme', 'v.minus'); l.w.step(3); const U = l.w.reading('v')!.verdi!; expect(U).toBeGreaterThan(0.8); expect(U).toBeLessThan(1.15); l.gjor({ a: 'koble-fra', fra: 'v' });
    l.ta('led', 'd', 0.3, 0.2, undefined, { storrelse: 'rød' }); rekke(l, 'k0.klemme', 'z1.klemme', 'k1.klemme', 'z2.klemme', 'k2.klemme', 'd.pluss', 'd.minus', 'z0.klemme'); l.w.step(5); const s = S(l, 'd'); expect(s.I).toBeGreaterThan(3e-5); expect(s.I).toBeLessThan(5e-3); expect(s.lys).toBeGreaterThan(0.04);
  });
  it('jern og grafitt fra blyant og spiker i saltvann gir liten spenning og kan ikke dreie motoren', () => {
    const l = lagLab(); l.ta('begerglass', 'k', 0, 0, [{ sub: 'NaCl', M: 1, mL: 150 }], { storrelse: '250' }); el(l, 'a', 'spiker', 'k'); el(l, 'b', 'blyantstift', 'k'); expect(S(l, 'a').sub).toBe('Fe'); expect(S(l, 'b').sub).toBe('C'); l.ta('elmotor', 'm', 0.4); rekke(l, 'b.klemme', 'm.pluss', 'm.minus', 'a.klemme'); l.w.step(3); expect(S(l, 'm').rpm).toBe(0);
  });
});

describe('elektroder i stativ, lokk og glass', { timeout: 120000 }, () => {
  it('klemma senkes ned i glasset under, to elektroder holdes fra hverandre, og arealet følger høyden', () => {
    const l = lagLab(); stativ(l, ['k1', 'k2']); el(l, 'a', 'kobberplate', 'k1'); l.ta('begerglass', 'b', -0.5, 0, [{ sub: 'CuSO4', M: 0.5, mL: 180 }], { storrelse: '250' }); l.gjor({ a: 'plasser', id: 'b', i: 'k1', slot: 'under' }); el(l, 'c', 'kobberplate', 'k2'); l.w.step(0.3);
    expect(S(l, 'a').dybde, JSON.stringify(l.meldinger())).toBeGreaterThan(0.03); expect(S(l, 'c').dybde).toBeGreaterThan(0.03); expect(avstand(l, 'a', 'c')).toBeGreaterThan(0.012);
    l.ta('stromforsyning', 's', 0.6, -0.1, undefined, { state: { U: 2, pa: true } }); rekke(l, 's.pluss', 'a.klemme', 's.minus', 'c.klemme'); l.w.step(1); const I = S(l, 's').I; expect(I).toBeGreaterThan(0.05); const h = S(l, 'k2').hoyde, d = S(l, 'c').dybde;
    l.gjor({ a: 'sett', id: 'k2', felt: 'hoyde', verdi: h + d - 0.01 }); l.w.step(1); expect(S(l, 'c').dybde).toBeCloseTo(0.01, 3); expect(S(l, 's').I).toBeLessThan(0.7 * I);
    l.gjor({ a: 'sett', id: 'k2', felt: 'hoyde', verdi: h + d + 0.02 }); l.w.step(1); expect(S(l, 'c').dybde).toBe(0); expect(Math.abs(S(l, 's').I)).toBeLessThan(1e-6);
    l.gjor({ a: 'sett', id: 'k2', felt: 'hoyde', verdi: 0.05 }); const bunn = l.w.worldPose('b').pos[1]; expect(l.w.worldPose('c').pos[1]).toBeGreaterThan(bunn);
  });
  it('elektroder som berører hverandre, kortsluttes med beskjed', () => {
    const l = lagLab(); stativ(l, ['k1', 'k2']); el(l, 'a', 'kobberplate', 'k1'); l.ta('begerglass', 'b', -0.5, 0, [{ sub: 'CuSO4', M: 0.5, mL: 180 }], { storrelse: '250' }); l.gjor({ a: 'plasser', id: 'b', i: 'k1', slot: 'under' }); el(l, 'c', 'kobberplate', 'k2');
    l.gjor({ a: 'sett', id: 'k2', felt: 'sving', verdi: S(l, 'k1').sving }); if (avstand(l, 'a', 'c') < 0.004) { l.w.step(0.5); expect(l.meldinger().join()).toContain('berører'); } else expect(avstand(l, 'a', 'c')).toBeGreaterThan(0);
  });
  it('elektrodeholderen gir to elektroder i samme dybde', () => {
    const l = lagLab(); l.ta('begerglass', 'b', 0, 0, [{ sub: 'Na2SO4', M: 0.5, mL: 200 }], { storrelse: '250' }); l.ta('elektrodeholder', 'h', 0.4); el(l, 'x', 'karbonstav', 'h', 'a'); el(l, 'y', 'karbonstav', 'h', 'b'); l.gjor({ a: 'plasser', id: 'h', i: 'b' }); l.ta('batteri', 'bat', 0.6, 0, undefined, { storrelse: '9' }); rekke(l, 'bat.pluss', 'x.klemme', 'bat.minus', 'y.klemme'); l.w.step(3);
    expect(S(l, 'x').dybde).toBeCloseTo(S(l, 'y').dybde, 5); expect(S(l, 'x').dybde).toBeGreaterThan(0.02); expect(S(l, 'x').I).toBeGreaterThan(0.02); expect(S(l, 'y').gass?.sub).toBe('H2');
  });
  it('kobberavsetning følger Faradays lov', () => {
    const l = lagLab(); l.ta('begerglass', 'b', 0, 0, [{ sub: 'CuSO4', M: 0.5, mL: 200 }], { storrelse: '250' }); el(l, 'a', 'kobberplate', 'b'); el(l, 'c', 'kobberplate', 'b'); l.ta('stromforsyning', 's', 0.5, 0, undefined, { state: { U: 6, Imaks: 0.3, pa: true } }); rekke(l, 's.pluss', 'a.klemme', 's.minus', 'c.klemme'); const m0 = S(l, 'c').masse; let Q = 0; for (let i = 0; i < 600; i++) { l.w.step(1); Q += S(l, 's').I; }
    const f = (S(l, 'c').masse - m0) / ((Q / 2 / F) * 63.546); expect(f).toBeGreaterThan(0.9); expect(f).toBeLessThan(1.03);
  });
  it('blyakkumulatoren kan lades og drive en pære', () => {
    const l = lagLab(); l.ta('begerglass', 'b', 0, 0, [{ sub: 'H2SO4', M: 3, mL: 200 }], { storrelse: '250' }); el(l, 'p', 'blyplate', 'b'); el(l, 'n', 'blyplate', 'b'); l.ta('stromforsyning', 's', 0.5, 0, undefined, { state: { U: 3, Imaks: 1, pa: true } }); rekke(l, 's.pluss', 'p.klemme', 's.minus', 'n.klemme'); l.w.step(300); expect(S(l, 'p').belegg.PbO2).toBeGreaterThan(1e-5);
    l.gjor({ a: 'koble-fra', fra: 's' }); l.ta('multimeter', 'v', 0.7); l.w.step(20); rekke(l, 'p.klemme', 'v.pluss', 'n.klemme', 'v.minus'); l.w.step(2); const U = l.w.reading('v')!.verdi!; expect(U).toBeGreaterThan(1.85); expect(U).toBeLessThan(2.3); l.ta('lyspaere', 'x', -0.4); rekke(l, 'p.klemme', 'x.pluss', 'x.minus', 'n.klemme'); l.w.step(3); expect(S(l, 'x').lyser).toBeGreaterThan(0.3);
  });
});

describe('gass over elektrodene', { timeout: 120000 }, () => {
  function vann(rør: [string, string?], sub = 'C', innhold = { sub: 'Na2SO4', M: 0.5, mL: 450 }): Lab {
    const l = lagLab(); l.ta('begerglass', 'b', 0, 0, [innhold], { storrelse: '600' }); el(l, 'a', 'elektrode', 'b', undefined, { sub }); el(l, 'c', 'elektrode', 'b', undefined, { sub }); for (const [r, e] of [['ra', 'a'], ['rc', 'c']]) { l.ta(rør[0], r, 0.4, 0.1, undefined, { storrelse: rør[1] }); l.gjor({ a: 'plasser', id: r, i: e }); }
    l.ta('stromforsyning', 's', 0.6, -0.1, undefined, { state: { U: 12, Imaks: 0.5, pa: true } }); rekke(l, 's.pluss', 'a.klemme', 's.minus', 'c.klemme'); return l;
  }
  /** All H₂ (eller O₂) i røret og på elektroden, mol. */
  const alt = (l: Lab, ror: string, e: string, g: string) => (l.mix(ror).state.gas[g] ?? 0) + (l.mix(ror).state.aq[g] ?? 0) + (S(l, e).film?.[g] ?? 0);
  it('H₂ : O₂ = 2 : 1 i to omvendte reagensrør, etter Faradays lov, og gassene kan testes', () => {
    const l = vann(['reagensror']); expect(S(l, 'ra')).toMatchObject({ invertert: true, over: 'a' }); expect(S(l, 'a').krok).toBe(true); const V = () => [l.w.reading('rc')!.verdi!, l.w.reading('ra')!.verdi!]; expect(V()[0]).toBe(0); expect(oppsamlet(l.w.objects.get('rc')!)).toBeLessThan(0.02); let Q = 0; // ingen luftboble i det fylte røret
     for (let i = 0; i < 600; i++) { l.w.step(1); Q += S(l, 's').I; if (V()[0] > 9) break; }
    const [h, o] = V(); expect(h, `H2 ${h} O2 ${o} Q ${Q}`).toBeGreaterThan(8); expect(h / o).toBeGreaterThan(1.85); expect(h / o).toBeLessThan(2.3); const tort = (Q / 2 / F) * 24050; expect(h / tort).toBeGreaterThan(0.93); expect((h - 0.25) / tort).toBeLessThan(1.025);
    const v = oppsamlet(l.w.objects.get('rc')!); expect(Math.abs(h - v)).toBeLessThanOrEqual(0.25); expect(v / tort).toBeLessThan(1.025); // 2,3 % av gassen er vanndamp, og røret leses av på nærmeste 0,5 mL
    expect(alt(l, 'rc', 'c', 'H2') / (Q / 2 / F)).toBeGreaterThan(0.97); expect(alt(l, 'rc', 'c', 'H2') / (Q / 2 / F)).toBeLessThan(1.005);
    const q = [...l.w.beholdere()].reduce((s, x) => s + x.mix.analyse().species.reduce((a, y) => a + y.c * y.ladning, 0), 0); expect(Math.abs(q)).toBeLessThan(0.01);
    l.gjor({ a: 'sett', id: 's', felt: 'pa', verdi: false }); l.ta('treflis', 'f', -0.5, 0, undefined, { state: { tent: true } }); l.gjor({ a: 'løsne', id: 'rc' } as Action); expect(S(l, 'rc').over).toBeUndefined(); expect(S(l, 'c').krok).toBe(true); /* elektroden blir stående */ l.gjor({ a: 'test', verktoy: 'f', i: 'rc' } as Action); expect(l.kjemi()).toContain('test-hydrogen');
    S(l, 'f').tent = false; S(l, 'f').glor = true; l.gjor({ a: 'løsne', id: 'ra' } as Action); l.gjor({ a: 'test', verktoy: 'f', i: 'ra' } as Action); expect(l.kjemi()).toContain('test-oksygen');
    l.ta('reagensror', 'ny', 0.5); l.gjor({ a: 'plasser', id: 'ny', i: 'c' }); l.gjor({ a: 'sett', id: 's', felt: 'pa', verdi: true }); l.w.step(60); expect(l.w.reading('ny')!.verdi!).toBeGreaterThan(1);
    l.gjor({ a: 'løsne', id: 'ny' } as Action); l.gjor({ a: 'løsne', id: 'c' } as Action); expect(S(l, 'c').krok).toBe(false);
  });
  it('løsningen blir basisk i røret over katoden og sur over anoden', () => { const l = vann(['reagensror']); l.w.step(60); expect(l.w.analyse('rc').pH!).toBeGreaterThan(10); expect(l.w.analyse('ra').pH!).toBeLessThan(4); });
  it('elektroden slutter å virke når gassen har presset ut væsken', () => {
    for (const innhold of [{ sub: 'H2SO4', M: 1, mL: 450 }, { sub: 'Na2SO4', M: 0.5, mL: 450 }]) {
      const l = vann(['reagensror'], 'C', innhold); let I = 0; for (let i = 0; i < 1500 && (i < 10 || S(l, 's').I > 1e-3); i++) { l.w.step(1); I = Math.max(I, S(l, 's').I); }
      expect(I).toBeGreaterThan(0.1); expect(nedsenket(l.w, l.w.objects.get('c')!)!.dyp, innhold.sub).toBeLessThan(0.2); /* cm */ expect(l.meldinger().join()).toContain('presset væsken ut'); expect(S(l, 's').I, innhold.sub).toBeLessThan(1e-3); expect(oppsamlet(l.w.objects.get('rc')!)).toBeGreaterThan(20);
    }
  });
  it('platina med H₂ og O₂ over seg er en brenselcelle som bruker gassene etter Faradays lov', () => {
    const l = vann(['reagensror'], 'Pt', { sub: 'H2SO4', M: 1, mL: 450 }); for (let i = 0; i < 300 && l.w.reading('rc')!.verdi! < 8; i++) l.w.step(1); l.gjor({ a: 'koble-fra', fra: 's' }); l.w.step(60); l.ta('multimeter', 'v', -0.6); rekke(l, 'a.klemme', 'v.pluss', 'c.klemme', 'v.minus'); l.w.step(2); const U = l.w.reading('v')!.verdi!; expect(U).toBeGreaterThan(0.75); expect(U).toBeLessThan(1.23);
    l.ta('motstand', 'r', -0.6, 0.2, undefined, { storrelse: '100' }); rekke(l, 'a.klemme', 'r.a', 'r.b', 'c.klemme'); expect(l.w.reading('rc')!.verdi!).toBeGreaterThan(7); const h0 = alt(l, 'rc', 'c', 'H2'), o0 = alt(l, 'ra', 'a', 'O2'); let Q = 0; for (let i = 0; i < 300; i++) { l.w.step(1); Q += Math.abs(S(l, 'r').I); }
    expect(S(l, 'r').U).toBeGreaterThan(0.12); expect((h0 - alt(l, 'rc', 'c', 'H2')) / (Q / 2 / F)).toBeCloseTo(1, 1); expect((o0 - alt(l, 'ra', 'a', 'O2')) / (Q / 4 / F)).toBeCloseTo(1, 1);
  });
  it('én brenselcelle gir for lav spenning til en rød lysdiode, tre i serie tenner den', () => { // rød lysdiode trenger 1,6–2 V, og en celle kan ikke gi mer enn 1,23 V
    for (const [N, tent] of [[1, false], [3, true]] as const) {
      const l = lagLab(), ledd: string[] = [];
      for (let n = 0; n < N; n++) {
        l.ta('begerglass', `b${n}`, -0.6 + n * 0.25, 0, [{ sub: 'H2SO4', M: 1, mL: 450 }], { storrelse: '600' });
        for (const e of ['a', 'c']) { el(l, e + n, 'elektrode', `b${n}`, undefined, { sub: 'Pt' }); l.ta('reagensror', `r${e}${n}`, 0.6, 0.2); }
        for (const e of ['a', 'c']) l.gjor({ a: 'plasser', id: `r${e}${n}`, i: e + n });
        ledd.push(`a${n}.klemme`, `c${n}.klemme`);
      }
      l.ta('stromforsyning', 's', 0.7, -0.2, undefined, { state: { U: 8 * N, Imaks: 0.5, pa: true } }); rekke(l, 's.pluss', ...ledd, 's.minus'); l.w.step(150); expect(l.w.reading('rc0')!.verdi!).toBeGreaterThan(7);
      l.gjor({ a: 'koble-fra', fra: 's' }); l.w.step(30); l.ta('led', 'd', 0.5, 0.3, undefined, { storrelse: 'rød' }); rekke(l, 'a0.klemme', 'd.pluss', 'd.minus', `c${N - 1}.klemme`); l.w.step(10);
      if (tent) { expect(S(l, 'd').lys).toBeGreaterThan(0.1); expect(S(l, 'd').I).toBeGreaterThan(5e-4); expect(l.meldinger().join()).not.toContain('for lav til å tenne'); }
      else { expect(S(l, 'd').lys).toBeLessThan(0.01); expect(l.meldinger().join()).toContain('for lav til å tenne'); }
    }
  });
  it('målesylinder i glasskar virker, og for lite væske eller for bred elektrode avvises', () => {
    const l = lagLab(); l.ta('glasskar', 'k', 0, 0, [{ sub: 'Na2SO4', M: 0.5, mL: 2000 }]); el(l, 'a', 'karbonstav', 'k'); l.ta('malesylinder', 'm', 0.5, 0, undefined, { storrelse: '50' }); l.gjor({ a: 'plasser', id: 'm', i: 'k', slot: 'oppsamling' }); expect(S(l, 'm').over).toBe('a');
    const p = kontaktpunkt(l.w, 'a').pos, b = krokbane(l.w, 'a'); expect(b.length).toBeGreaterThan(4); expect(p[1]).toBeGreaterThan(0.05); const P = l.w.worldPose('m').pos, E = l.w.worldPose('a').pos; expect(Math.hypot(P[0] - E[0], P[2] - E[2])).toBeLessThan(0.002);
    const g = lagLab(); g.ta('begerglass', 'b', 0, 0, [{ sub: 'NaCl', M: 1, mL: 40 }], { storrelse: '250' }); el(g, 'a', 'karbonstav', 'b'); el(g, 'p', 'kobberplate', 'b'); g.ta('reagensror', 'r', 0.5); expect(g.nekt({ a: 'plasser', id: 'r', i: 'a' })).toContain('for lite væske'); expect(g.nekt({ a: 'plasser', id: 'r', i: 'p' })).toContain('for bred');
  });
  it('U-rør med propper leder gassen til gassprøyta, og uten slange spretter proppen', () => {
    const lag = (slange: boolean) => {
      const l = lagLab(); stativ(l, ['kl']); l.ta('u-ror', 'u', -0.4, 0, [{ sub: 'Na2SO4', M: 0.5, mL: 70 }]); l.gjor({ a: 'plasser', id: 'u', i: 'kl' }); el(l, 'a', 'karbonstav', 'u', 'venstre'); el(l, 'c', 'karbonstav', 'u', 'hoyre'); l.ta('gummipropp', 'p', 0.4); l.gjor({ a: 'plasser', id: 'p', i: 'u', slot: 'propp_hoyre' });
      if (slange) { l.ta('gassproyte', 'g', 0.6); l.gjor({ a: 'koble', fra: 'p', til: 'g', med: 'slange' }); } l.ta('stromforsyning', 's', 0.7, -0.2, undefined, { state: { U: 12, pa: true } }); rekke(l, 's.pluss', 'a.klemme', 's.minus', 'c.klemme'); let Q = 0; for (let i = 0; i < (slange ? 400 : 700); i++) /* de første 2,8 mL er lufta i slangen */ { l.w.step(1); Q += S(l, 's').I; } return { l, Q };
    };
    const { l, Q } = lag(true), mL = S(l, 'g').mL; expect(mL / ((Q / 2 / F) * 24050)).toBeGreaterThan(0.9); expect(mL / ((Q / 2 / F) * 24050)).toBeLessThan(1.06); expect(l.mix('g').state.gas.H2).toBeGreaterThan(0); expect(lag(false).l.meldinger().join()).toContain('Proppen spretter');
  });
  it('lagret elektrolyse fortsetter likt', () => { const l = vann(['reagensror']); l.w.step(20); const w = new World(); w.restore(l.w.serialize()); l.w.step(20); w.step(20); expect(w.reading('rc')!.verdi!).toBeCloseTo(l.w.reading('rc')!.verdi!, 1); expect(w.objects.get('s')!.state.I).toBeCloseTo(S(l, 's').I, 2); });
});

describe('motstand, diffusjon og gassfilm ved elektrodene', { timeout: 120000 }, () => {
  const kilde = (l: Lab, U: number, Imaks: number) => l.ta('stromforsyning', 's', -0.4, 0, undefined, { state: { U, Imaks, pa: true } });
  it('Hofmann-elektrodene har hver sin gassfilm, så all strømmen blir til gass', () => {
    const l = lagLab(); l.ta('hoffmannapparat', 'h', 0, 0, [{ sub: 'Na2SO4', M: 0.5, mL: 150 }]); kilde(l, 12, 1); rekke(l, 's.pluss', 'h.pluss', 's.minus', 'h.minus');
    let Q = 0; for (let i = 0; i < 600; i++) { l.w.step(1); Q += S(l, 's').I; }
    const n = Q / 2 / F, f = S(l, 'h').H2mL / (n * 24600); expect(f).toBeGreaterThan(0.96); expect(f).toBeLessThan(1.03);
    expect([...l.w.hendelser.keys()].join()).not.toContain('H+/H2:oks');
  });
  it('kobberklorid i åpent glass: 0,25 A ved 5 V, og nesten all strømmen gir kobber', () => {
    const l = lagLab(); l.ta('begerglass', 'b', 0, 0, [{ sub: 'CuCl2_2H2O', M: 0.5, mL: 100 }], { storrelse: '250' }); el(l, 'an', 'karbonstav', 'b'); el(l, 'ka', 'karbonstav', 'b'); kilde(l, 5, 0.25); rekke(l, 's.pluss', 'an.klemme', 's.minus', 'ka.klemme');
    let Q = 0; for (let i = 0; i < 300; i++) { l.w.step(2); Q += S(l, 's').I * 2; }
    expect(S(l, 's').I).toBeGreaterThan(0.24); expect(S(l, 'ka').belegg.Cu / (Q / 2 / F)).toBeGreaterThan(0.95);
  });
  it('nikkel er passivt i kobbersulfat, men løses som anode i nikkelbad', () => {
    const l = lagLab(); l.ta('begerglass', 'b', 0, 0, [{ sub: 'CuSO4_5H2O', M: 0.5, mL: 200 }, { sub: 'H2SO4', M: 1, mL: 10 }], { storrelse: '250' }); l.ta('elektrode', 'ni', 0.4, 0, undefined, { state: { sub: 'Ni' } }); l.gjor({ a: 'plasser', id: 'ni', i: 'b' }); l.w.step(600);
    expect(l.mix('b').mol('aq:Ni+2')).toBeLessThan(5e-6);
    const n = lagLab(); n.ta('begerglass', 'b', 0, 0, [{ sub: 'NiSO4', M: 1, mL: 80 }]); n.ta('elektrode', 'ni', 0.4, 0, undefined, { state: { sub: 'Ni' } }); n.gjor({ a: 'plasser', id: 'ni', i: 'b' }); el(n, 'cu', 'kobberplate', 'b'); kilde(n, 3, 0.05); rekke(n, 's.pluss', 'ni.klemme', 's.minus', 'cu.klemme');
    const m0 = S(n, 'ni').masse ?? 0; n.w.step(1); const m1 = S(n, 'ni').masse; n.w.step(300); expect(m0 || m1).toBeGreaterThan(S(n, 'ni').masse + 0.8 * (0.05 * 300 / 2 / F) * 58.69);
  });
});
