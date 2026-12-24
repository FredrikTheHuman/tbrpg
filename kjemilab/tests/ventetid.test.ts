/** Anslaget på hvor lenge det er igjen når laben åpnes, prøvd med oppdiktede tidsserier. */
import { describe, expect, it } from 'vitest';
import { Anslag, Nedtelling, programandel, rund, setninger, type Tider, type Visning } from '../src/ui/ventetid.ts';

interface Maskin {
  /** Filene er hentet etter så lang tid. */ hent: number; bygg: number; /** Sekunder et program av vekt 1 tar. */ fart: number; traader: number; /** Sekunder tegningen av det første bildet tar. */ tegn: number;
  /** Alt står stille fra det ene tidspunktet og så lenge. */ stans?: [number, number]; programvare?: boolean; sist?: Tider; sikker?: boolean;
}
/** Tidlige programmer kan lages mens filene hentes. Resten må vente til rommet er satt sammen. */
const TIDLIGE = [7, 5, 0.4, 0.4, 0.12, 0.12, 2, 2], SENE = [...Array(17).fill(0.7), 0.4, 0.4, 0.12, 0.12, 0.12];

interface Punkt { t: number; igjen: number; v: Visning }
/** Kjører hele oppstarten på en oppdiktet maskin og noterer det som vises fire ganger i sekundet. */
function kjor(m: Maskin): { P: Punkt[]; slutt: number; tider: Tider } {
  const a = new Anslag(m), n = new Nedtelling(), P: { t: number; v: Visning }[] = [], dt = 0.05; let virkelig = 0, arbeid = 0, bygd = 0, tegnet = 0, hentet = 0, nesteVis = 0;
  const L = TIDLIGE.map((vekt) => ({ vekt, igjen: vekt * m.fart, ferdig: false })); let lagtTil = false;
  while (virkelig < 3000) {
    virkelig += dt; const staar = m.stans && virkelig > m.stans[0] && virkelig < m.stans[0] + m.stans[1]; if (!staar) arbeid = dt; else arbeid = 0;
    if (hentet < m.hent) { hentet += arbeid; a.meld('hent', Math.floor((Math.min(hentet, m.hent) / m.hent) * 25 + 1e-6) / 25, virkelig); }
    else if (bygd < m.bygg) { bygd += arbeid; a.meld('bygg', bygd >= m.bygg ? 1 : 0, virkelig, true); }
    else if (!lagtTil) { lagtTil = true; L.push(...SENE.map((vekt) => ({ vekt, igjen: vekt * m.fart, ferdig: false }))); }
    const ute = L.filter((p) => !p.ferdig); for (const p of ute.slice(0, m.traader)) { p.igjen -= arbeid; if (p.igjen <= 0) p.ferdig = true; }
    const alle = lagtTil && L.every((p) => p.ferdig); a.meld('program', alle ? 1 : programandel(L, 30, m.traader), virkelig, L.some((p) => !p.ferdig));
    if (alle) { tegnet += arbeid; a.meld('tegn', Math.min(1, Math.floor((tegnet / m.tegn) * 25) / 25), virkelig); if (tegnet >= m.tegn) break; }
    if (virkelig >= nesteVis) { nesteVis += 0.25; const r = a.rest(virkelig); P.push({ t: virkelig, v: n.gi(virkelig, r.sek, r.sikker) }); }
  }
  return { P: P.map((p) => ({ ...p, igjen: virkelig - p.t })), slutt: virkelig, tider: a.tider };
}

const PC = { traader: 4, tegn: 1 };
const MASKINER: Record<string, Maskin> = {
  'rask PC': { ...PC, hent: 1.5, bygg: 0.5, fart: 0.25, tegn: 0.4 },
  'vanlig skole-PC': { ...PC, hent: 4, bygg: 1.5, fart: 1 },
  'treg PC': { ...PC, traader: 2, hent: 8, bygg: 4, fart: 2, tegn: 4 },
  'tregt nett': { ...PC, hent: 40, bygg: 1, fart: 0.5 },
  'stans midtveis': { ...PC, hent: 4, bygg: 1.5, fart: 1, stans: [8, 25] },
  'lang stans': { ...PC, hent: 4, bygg: 1.5, fart: 1, stans: [8, 90] },
  'uten skjermkort': { hent: 12, bygg: 45, fart: 0.2, traader: 1, tegn: 60, programvare: true },
  // Målt på en opptatt maskin, med tom benk og med tre glass
  'uten skjermkort, tom benk': { hent: 42, bygg: 165, fart: 0.2, traader: 1, tegn: 155, programvare: true },
  'uten skjermkort, tre glass': { hent: 56, bygg: 150, fart: 0.2, traader: 1, tegn: 390, programvare: true },
};

/** Ett tall om gangen, i den rekkefølgen de vises. */
const tallene = (P: Punkt[]) => P.map((p) => p.v.sekunder).filter((s, i, L): s is number => s !== null && s !== L[i - 1]);

describe('anslaget når laben åpnes', () => {
  for (const [navn, m] of Object.entries(MASKINER)) describe(navn, () => {
    const { P, slutt } = kjor(m);
    it('tallet går nedover og settes opp høyst én gang', () => { const T = tallene(P); let opp = 0; for (let i = 1; i < T.length; i++) if (T[i] > T[i - 1]) opp++; expect(opp, T.join(' ')).toBeLessThanOrEqual(1); });
    it('tallet er rundet til 5 eller 10 sekunder og blir aldri mindre enn 5', () => { for (const s of tallene(P)) { expect(s).toBeGreaterThanOrEqual(5); expect(s % (s > 30 ? 10 : 5)).toBe(0); } });
    it('streken går bare framover, uten store hopp, og er ikke full før det er ferdig', () => {
      for (let i = 1; i < P.length; i++) { const d = P[i].v.andel - P[i - 1].v.andel; expect(d).toBeGreaterThanOrEqual(0); expect(d, `ved ${P[i].t.toFixed(1)} s`).toBeLessThan(0.12); } expect(P.at(-1)!.v.andel).toBeLessThan(0.99);
    });
    it('samme tall blir ikke stående lenge', () => { let fra = 0; for (let i = 1; i < P.length; i++) { if (P[i].v.sekunder === null || P[i].v.sekunder !== P[i - 1].v.sekunder) fra = P[i].t; const s = P[i].v.sekunder ?? 0; expect(P[i].t - fra, `${s} s ved ${P[i].t.toFixed(1)}`).toBeLessThan(s > 100 ? 90 : 16); } });
    if (!m.stans) it('tallet stemmer omtrent når det først vises', () => {
      const p = P.find((q) => q.v.sekunder !== null); if (slutt < 8) return; expect(p, 'viser et tall').toBeTruthy(); expect(p!.v.sekunder!, `igjen ${p!.igjen.toFixed(0)} av ${slutt.toFixed(0)} s`).toBeGreaterThan(p!.igjen * 0.55); expect(p!.v.sekunder!).toBeLessThan(p!.igjen * 1.9 + 8);
    });
  });

  it('viser ikke noe tall før noe er målt', () => { const { P } = kjor(MASKINER['vanlig skole-PC']); expect(P[0].v.tilstand).toBe('ukjent'); expect(P.find((p) => p.v.sekunder !== null)!.t).toBeGreaterThan(1.5); });
  it('streken følger tida: halvveis i tid er den omtrent halvveis', () => { for (const n of ['vanlig skole-PC', 'treg PC']) { const { P, slutt } = kjor(MASKINER[n]), v = P.find((p) => p.t >= slutt / 2)!.v; expect(v.andel, n).toBeGreaterThan(0.28); expect(v.andel, n).toBeLessThan(0.72); } });
  it('sier fra når det tar lengre tid enn ventet', () => {
    const kort = kjor(MASKINER['stans midtveis']).P, lang = kjor(MASKINER['lang stans']).P; expect(kort.some((p) => p.v.forsinket || p.v.tilstand === 'overtid')).toBe(true); expect(lang.some((p) => p.v.tilstand === 'overtid')).toBe(true);
    const o = lang.find((p) => p.v.tilstand === 'overtid')!; expect(setninger('Varmer opp skjermkortet', o.v, { forste: true, husker: true, programvare: false }).hoved).toBe('Det tar lengre tid enn ventet. Vent litt til.');
    for (const n of ['rask PC', 'vanlig skole-PC']) expect(kjor(MASKINER[n]).P.some((p) => p.v.forsinket || p.v.tilstand === 'overtid'), n).toBe(false);
  });
  it('husker forrige gang: tallet er der med en gang og stemmer bedre', () => {
    const m = MASKINER['vanlig skole-PC'], forst = kjor(m), igjen = kjor({ ...m, sist: forst.tider, sikker: true }), p = igjen.P[0]; expect(p.v.sekunder).not.toBeNull(); expect(Math.abs(p.v.sekunder! - igjen.slutt)).toBeLessThan(6);
    const raskere = kjor({ ...m, fart: 0.1, hent: 0.5, sist: forst.tider, sikker: true }); for (const q of raskere.P) expect(q.v.forsinket).toBe(false); // gikk det fortere enn sist, er det bare hyggelig
  });
});

describe('ordene', () => {
  const v = (x: Partial<Visning>): Visning => ({ andel: 0.5, sekunder: null, tilstand: 'ukjent', forsinket: false, rest: 10, ...x }), o = { forste: true, husker: true, programvare: false };
  it('runder til 5 sekunder, over et halvt minutt til 10', () => expect([3, 5, 6, 12, 26, 31, 58, 99, 130].map(rund)).toEqual([5, 5, 10, 15, 30, 40, 60, 100, 180]));
  it('sier det med vanlige ord', () => {
    expect(setninger('Varmer opp skjermkortet', v({ tilstand: 'teller', sekunder: 20 }), o).hoved).toBe('Varmer opp skjermkortet. Omtrent 20 sekunder igjen.'); expect(setninger('Varmer opp skjermkortet', v({ tilstand: 'teller', sekunder: 180 }), o).hoved).toBe('Varmer opp skjermkortet. Omtrent 3 minutter igjen.');
    expect(setninger('Henter laboratoriet', v({}), o).hoved).toBe('Henter laboratoriet. Dette kan ta opptil et minutt første gang.'); expect(setninger('Varmer opp skjermkortet', v({ tilstand: 'snart' }), o).hoved).toBe('Varmer opp skjermkortet. Snart klar.');
  });
  it('lover bare at neste gang går raskere når nettleseren husker, og skjermkortet er med', () => {
    const n = v({ tilstand: 'teller', sekunder: 20 }); expect(setninger('x', n, o).ekstra).toBe('Første gang tar lengst. Neste gang går det raskere.'); expect(setninger('x', n, { ...o, husker: false }).ekstra).toBe(''); expect(setninger('x', n, { ...o, forste: false }).ekstra).toBe('');
    expect(setninger('x', v({}), o).ekstra, 'står alt i hovedsetningen').toBe(''); expect(setninger('x', v({}), { ...o, programvare: true }).ekstra).toMatch(/ikke brukt skjermkortet/);
  });
});
