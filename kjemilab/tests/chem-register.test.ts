/** Kjernen mot de ekte dataene: alle stoffer kan brukes, regnskapet går opp, og kjente forsøk gir kjent resultat. */
import { describe, expect, it } from 'vitest';
import { standardDb } from '../src/chem/db.ts';
import { Mixture } from '../src/chem/mixture.ts';
import { SUBSTANCES } from '../src/chem/registry.ts';
import type { ChemEvent, MixEnv, Reagens } from '../src/chem/types.ts';

const db = standardDb();
const ENV = { UA: 0.3, Cves: 40, capacity: 0.25, stir: 0.3 };
const forsok = (rs: (Reagens | number)[], e: Partial<MixEnv> = {}) => {
  const m = new Mixture(), ev: ChemEvent[] = [];
  let Tmaks = -300, Tmin = 1e4, skum = 0;
  const kjor = (s: number, x: Partial<MixEnv> = {}) => { for (let i = 0; i < s * 10; i++) { ev.push(...m.step(0.1, { ...ENV, ...e, ...x }).events); const T = m.state.T - 273.15; Tmaks = Math.max(Tmaks, T); Tmin = Math.min(Tmin, T); skum = Math.max(skum, m.rt.skum); } };
  for (const r of rs) if (typeof r === 'number') kjor(r); else m.add(r);
  return { m, ev, kjor, har: (id: string) => ev.some((q) => q.id === id), g: (id: string) => m.mol('s:' + id) * db.info(id).M, get Tmaks() { return Tmaks; }, get Tmin() { return Tmin; }, get skum() { return skum; } };
};

describe('data', () => {
  it('støkiometri og ladning balanserer i alt som er slått opp', () => { expect(db.valider().filter((f) => !f.includes('ukjent'))).toEqual([]); });
  it('hvert stoff kan has i vann uten at noe går galt', () => {
    const feil: string[] = [];
    for (const s of SUBSTANCES) try {
      const m = new Mixture(); m.add({ sub: 'H2O', mL: 50 }); m.add(s.fase === 's' || (s.metallisk && s.id !== 'Hg') ? { sub: s.id, g: 1 } : s.fase === 'l' ? { sub: s.id, mL: 5 } : { sub: s.id, mol: 0.001 });
      for (let i = 0; i < 30; i++) m.step(0.1, { ...ENV, stir: 0.6 });
      const a = m.analyse(), v = m.visual(6), tall = [a.T, a.pH ?? 0, a.masse, a.konduktivitet, a.vPolar, a.vOrg, ...v.lag.flatMap((l) => [...l.sigma, l.turbiditet, l.n, l.visk])];
      if (!tall.every(Number.isFinite) || a.T > 90 || a.T < 0) feil.push(`${s.id}: T ${a.T}, pH ${a.pH}`);
    } catch (e) { feil.push(`${s.id}: ${(e as Error).message}`); }
    expect(feil).toEqual([]);
  }, 120000);
  it('masse og energi bevares i tilfeldige blandinger av alt på hylla', () => {
    let s = 7; const rnd = () => ((s = (s * 48271) % 2147483647) / 2147483647), hylle = SUBSTANCES.filter((q) => q.paaHylla);
    for (let k = 0; k < 150; k++) {
      const m = new Mixture(), hva: string[] = []; let g = 0, H = 0;
      m.step(0.01, ENV);
      for (let j = 0; j < 5; j++) {
        const q = hylle[Math.floor(rnd() * hylle.length)], n = 1 + 9 * rnd(), T = 15 + 40 * rnd();
        const b = Mixture.fraReagens(q.fase === 'g' ? { sub: q.id, mL: 50 * n, T } : q.fase === 'l' ? { sub: q.id, mL: n, T } : j % 2 && q.aq && !q.blanding && (q.aq.fri || q.aq.s) ? { sub: q.id, M: 0.2 * rnd(), mL: 5 * n, T } : { sub: q.id, g: 0.3 * n, T });
        hva.push(q.id); const L = m.rt.regnskap, g0 = m.totalmasse() + L.gUt, H0 = m.entalpi() - L.Qinn + L.Hut, gb = b.totalmasse(), Hb = b.entalpi();
        m.merge(b); for (let i = 0; i < 8; i++) m.step(0.25, { ...ENV, stir: rnd(), heatW: rnd() < 0.3 ? 150 : 0, tent: rnd() < 0.1 });
        g = Math.abs(m.totalmasse() + L.gUt - g0 - gb); H = Math.abs(m.entalpi() - L.Qinn + L.Hut - H0 - Hb);
        expect(g, `masse: ${hva}`).toBeLessThan(1e-5 + 2e-6 * m.totalmasse()); expect(H, `energi: ${hva}`).toBeLessThan(0.02 + 2e-4 * Math.abs(H0 + Hb));
      }
    }
  }, 120000);
});

describe('kjente forsøk', () => {
  it('kobbersulfat + lut: blått bunnfall som løses i ammoniakk', () => {
    const f = forsok([{ sub: 'CuSO4_5H2O', M: 0.1, mL: 20 }, { sub: 'NH3', M: 0.5, mL: 2 }, 3]);
    expect(f.har('felling:Cu(OH)2')).toBe(true);
    f.m.add({ sub: 'NH3', M: 13, mL: 8 }); f.kjor(60, { stir: 0.6 });
    expect(f.har('kompleks:Cu(NH3)4+2')).toBe(true); expect(f.g('Cu(OH)2')).toBeLessThan(0.01);
    expect(f.ev.some((e) => e.kind === 'fargeendring' && e.tekst.includes('mørkeblå'))).toBe(true);
  });
  it('bly(II)nitrat + kaliumjodid: gult bunnfall', () => {
    const f = forsok([{ sub: 'Pb(NO3)2', M: 0.1, mL: 10 }, { sub: 'KI', M: 0.2, mL: 10 }, 5]), e = f.ev.find((q) => q.id === 'felling:PbI2')!;
    expect(e.tekst).toContain('gult'); expect(e.ligning).toBe('Pb²⁺(aq) + 2I⁻(aq) → PbI₂(s)'); expect(f.g('PbI2')).toBeCloseTo(0.44, 1);
  });
  it('sink i kobbersulfat', () => { const f = forsok([{ sub: 'CuSO4_5H2O', M: 0.5, mL: 50 }, { sub: 'Zn', g: 5, form: 'strimmel' }, 60]); expect(f.g('Cu')).toBeGreaterThan(0.02); expect(f.m.visual(6).faste.find((q) => q.sub === 'Zn')!.belegg?.sub).toBe('Cu'); });
  it('magnesium i saltsyre utvikler hydrogen', () => { const f = forsok([{ sub: 'HCl', M: 1, mL: 50 }, { sub: 'Mg', g: 0.1, form: 'band' }, 90]); expect(f.g('Mg')).toBeLessThan(0.01); expect(f.har('metall-syre-Mg')).toBe(true); expect(f.Tmaks).toBeGreaterThan(24); });
  it('eddik + natron bruser og blir kaldt', () => { const f = forsok([{ sub: 'eddik', mL: 50 }, { sub: 'NaHCO3', g: 5 }, 30]); expect(f.har('gass:CO2')).toBe(true); expect(f.Tmin).toBeLessThan(16); });
  it('kalkvann blakkes av CO₂ og klarner igjen med mer', () => {
    const f = forsok([{ sub: 'kalkvann', mL: 30 }, { sub: 'CO2', mL: 20 }, 30], { stir: 1, opening: 0 }), t = f.m.visual(3).lag[0].turbiditet;
    expect(f.har('felling:CaCO3')).toBe(true); f.m.add({ sub: 'CO2', mL: 1000 }); f.kjor(400); expect(t).toBeGreaterThan(1); expect(f.g('CaCO3')).toBeLessThan(0.02);
  });
  it('permanganat avfarges av jern(II) i sur løsning', () => { const f = forsok([{ sub: 'FeSO4_7H2O', M: 0.1, mL: 25 }, { sub: 'H2SO4', M: 1, mL: 10 }, { sub: 'KMnO4', M: 0.02, mL: 10 }, 5]); expect(f.m.conc('aq:MnO4-')).toBeLessThan(1e-7); expect(f.m.conc('aq:Fe+2')).toBeGreaterThan(0.01); });
  it('jern(III) + tiocyanat blir rødt', () => { const f = forsok([{ sub: 'FeCl3_6H2O', M: 0.1, mL: 1 }, { sub: 'H2O', mL: 40 }, 1, { sub: 'KSCN', M: 0.1, mL: 1 }, 3]); expect(f.har('kompleks:FeSCN+2')).toBe(true); expect(f.ev.some((e) => e.kind === 'fargeendring' && e.tekst.includes('rød'))).toBe(true); });
  it('bromtymolblått: gul i syre, blå i base', () => {
    const f = forsok([{ sub: 'H2O', mL: 50 }, { sub: 'bromtymolblatt', drops: 6 }, { sub: 'NaOH', M: 0.1, mL: 1 }, 1]); let [r, , b] = f.m.visual(6).lag[0].sigma; expect(r).toBeGreaterThan(b);
    f.m.add({ sub: 'HCl', M: 0.1, mL: 2 }); f.kjor(1); [r, , b] = f.m.visual(6).lag[0].sigma; expect(b).toBeGreaterThan(r);
  });
  it('bariumhydroksid + ammoniumklorid: under −15 °C', () => { const f = forsok([{ sub: 'Ba(OH)2_8H2O', g: 32 }, { sub: 'NH4Cl', g: 11 }, 120], { stir: 0.6, UA: 0.1 }); expect(f.Tmin).toBeLessThan(-15); expect(f.m.state.T - 273.15).toBeGreaterThan(-30); });
  it('is og salt: ned mot −21 °C', () => { const f = forsok([{ sub: 'H2O', g: 100, T: -5 }, { sub: 'NaCl', g: 33 }, 400], { stir: 0.5, UA: 0.2 }); expect(f.Tmin).toBeLessThan(-15); expect(f.Tmin).toBeGreaterThan(-22); });
  it('elefanttannkrem: varmt og skummende', () => { const f = forsok([{ sub: 'H2O2', pst: 30, mL: 50 }, { sub: 'oppvaskmiddel', mL: 5 }, { sub: 'KI', g: 3 }, 40], { capacity: 0.5 }); expect(f.skum).toBeGreaterThan(1500); expect(f.skum).toBeLessThan(9000); expect(f.Tmaks).toBeGreaterThan(70); });
  it('luminol lyser blått', () => { const f = forsok([{ sub: 'luminol', g: 0.05 }, { sub: 'NaOH', M: 0.1, mL: 50 }, { sub: 'H2O2', pst: 3, mL: 10 }, { sub: 'K3[Fe(CN)6]', g: 0.1 }, 8]), [r, g, b] = f.m.visual(6).lag[0].emisjon; expect(b).toBeGreaterThan(0.2); expect(b).toBeGreaterThan(2 * g); expect(g).toBeGreaterThan(r); });
  it('tonic og fluorescein lyser i sin egen farge under UV-lampa, og ikke i dagslys', () => {
    const t = forsok([{ sub: 'tonic', mL: 100 }, 2]).m, g = forsok([{ sub: 'NaOH', M: 0.1, mL: 100 }, { sub: 'fluorescein', g: 0.001 }, 60]).m, lys = (m: typeof t, l: number) => m.visual(6, { lys: l }).lag[0].emisjon;
    const [r1, g1, b1] = lys(t, 1.1), [r2, g2, b2] = lys(g, 1.1); expect(b1).toBeGreaterThan(0.3); expect(b1).toBeGreaterThan(3 * g1); expect(g1).toBeGreaterThan(r1); expect(g2).toBeGreaterThan(0.3); expect(g2).toBeGreaterThan(5 * Math.max(r2, b2));
    for (const m of [t, g]) { expect(lys(m, 0.15)).toEqual([0, 0, 0]); expect(lys(m, 0.3)).toEqual([0, 0, 0]); } expect(lys(t, 0.5)[2]).toBeLessThan(b1 / 2);
  });
  it('fluorescein i lut er gulgrønn i dagslys, og tonic er klar', () => {
    const f = (g: number, sub = 'NaOH') => forsok([{ sub, M: 0.1, mL: 100 }, { sub: 'fluorescein', g }, 60]).m.visual(6).lag[0].dagfluor, D = f(0.001)!, sur = f(0.001, 'HCl') ?? [0, 0, 0]; expect(D[1]).toBeGreaterThan(0.25); expect(D[1]).toBeLessThan(0.45); expect(D[1]).toBeGreaterThan(3 * D[0]); expect(D[0]).toBeGreaterThan(D[2]);
    expect(sur[1]).toBeLessThan(0.1 * D[1]); expect(f(0.00002)![1]).toBeLessThan(0.5 * D[1]); expect(forsok([{ sub: 'tonic', mL: 100 }, 2]).m.visual(6).lag[0].dagfluor).toBeUndefined();
  });
  it('blåstein blir hvit når den varmes', () => { const f = forsok([{ sub: 'CuSO4_5H2O', g: 1 }, 240], { heatW: 90, flameT: 700, stir: 0, capacity: 0.03 }); expect(f.g('CuSO4')).toBeCloseTo(0.639, 1); });
  it('jern og svovel gir jernsulfid og gløder', () => { const f = forsok([{ sub: 'Fe', g: 3.5, form: 'pulver' }, { sub: 'S', g: 2 }, 60], { heatW: 300, flameT: 1100, stir: 0, capacity: 0.03 }); expect(f.g('FeS')).toBeGreaterThan(3); expect(f.Tmaks).toBeGreaterThan(400); });
});
