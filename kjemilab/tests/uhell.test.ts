/**
 * Uhellene: størrelsen på biten og glasset avgjør, små elevforsøk går bra, og det samme oppsettet gir det samme hver gang.
 * At ingen håndbokforsøk gir uhell uten at det er meningen, sjekkes av handbok-rigg.ts i testene for hvert forsøk.
 */
import { describe, expect, it } from 'vitest';
import type { Reagens } from '../src/chem/types.ts';
import { forklarUhell, styrkeAv, type Uhell } from '../src/lab/uhell.ts';
import { mulige } from '../src/lab/placement.ts';
import { KJENTE_AARSAKER } from '../src/lab/uhell-tekst.ts';
import type { World } from '../src/lab/world.ts';
import { lagLab, type Lab } from './lab-hjelp.ts';

const KAR = { kar: ['glasskar', 1000], beger: ['begerglass', 200], ror: ['reagensror', 12] } as const;
/** Slipp biten i vann og vent til alt har skjedd. */
function slipp(kar: keyof typeof KAR, sub: string, g: number, v: { T?: number; pynt?: (l: Lab) => void; s?: number } = {}): Lab {
  const l = lagLab(), [type, mL] = KAR[kar];
  l.ta(type, 'b', 0, 0, [{ sub: 'H2O', mL, T: v.T ?? 20 }]); v.pynt?.(l);
  l.w.do({ a: 'tilsett', til: 'b', hva: { sub, g } }); l.w.step(v.s ?? 12); return l;
}
/** 'rolig' bruser, 'flamme' brenner, 'smell' eksploderer og glasset holder, 'sprekk' og 'knust' går ut over glasset. */
const utfall = (l: Lab): string => {
  const u = l.w.uhell[0], s = l.w.krev('b').state;
  return s.knust ? 'knust' : s.sprukket ? 'sprekk' : u ? 'smell' : l.kjemi().some((k) => k.startsWith('tenner:')) ? 'flamme' : 'rolig';
};
const farer = (l: Lab) => l.w.uhell.map((u) => u.arsak);
/** Noe i et glass, og så gjør vi noe med det. T settes rett på innholdet, som om det var varmet lenge. */
function varmt(type: string, innhold: Reagens[], C: number): Lab { const l = lagLab(); l.ta(type, 'b', 0, 0, innhold); l.mix('b').state.T = C + 273.15; l.mix('b').state.mem._Cves = 0.1; l.w.endret('b'); return l; }
const vann = (l: Lab, mL: number, T = 20) => { const a = l.w.do({ a: 'tilsett', til: 'b', hva: { sub: 'H2O', mL, T } }); l.w.kjor(a); l.w.step(1); };

describe('alkalimetaller i vann', () => {
  it.each([
    ['kar', 'Li', 0.05, 'rolig'], ['kar', 'Li', 1, 'rolig'], ['kar', 'Na', 0.05, 'rolig'], ['kar', 'Na', 0.2, 'flamme'], ['kar', 'Na', 0.4, 'smell'], ['kar', 'Na', 3, 'knust'], ['kar', 'K', 0.02, 'rolig'], ['kar', 'K', 0.1, 'smell'], ['kar', 'K', 2, 'sprekk'],
    ['beger', 'Na', 0.05, 'rolig'], ['beger', 'Na', 0.5, 'sprekk'], ['beger', 'Na', 5, 'knust'], ['beger', 'K', 0.1, 'smell'], ['beger', 'K', 2, 'knust'], ['beger', 'Li', 1, 'rolig'],
    ['ror', 'Li', 0.05, 'rolig'], ['ror', 'Na', 0.05, 'smell'], ['ror', 'Na', 0.2, 'sprekk'], ['ror', 'Na', 0.5, 'knust'], ['ror', 'K', 0.05, 'smell'], ['ror', 'K', 2, 'knust'],
  ] as const)('%s: %s %d g → %s', (kar, sub, g, skal) => { expect(utfall(slipp(kar, sub, g))).toBe(skal); });

  it('jo større bit, desto kraftigere, og trangere glass er verre', () => {
    const s = (kar: keyof typeof KAR, g: number) => slipp(kar, 'Na', g).w.uhell[0].styrke;
    const kar = [0.4, 1, 3].map((g) => s('kar', g)), ror = [0.4, 1, 3].map((g) => s('ror', g));
    expect(kar).toEqual([...kar].sort((a, b) => a - b)); expect(new Set(kar).size).toBe(3); kar.forEach((x, i) => expect(ror[i]).toBeGreaterThan(x));
  });
  it('natrium: bruser først, så gul flamme, så smellet', () => {
    const l = lagLab(); l.ta('glasskar', 'b', 0, 0, [{ sub: 'H2O', mL: 1000 }]); l.w.do({ a: 'tilsett', til: 'b', hva: { sub: 'Na', g: 0.5 } });
    l.w.step(1.5); expect(l.kjemi()).toContain('metall-vann-Na'); expect(l.mix('b').rt.flamme).toBeNull(); expect(l.w.uhell).toHaveLength(0);
    l.w.step(2); const f = l.mix('b').rt.flamme!; expect(f.type).toBe('metall'); expect(f.farge[0]).toBeGreaterThan(f.farge[2] * 3); expect(l.w.uhell).toHaveLength(0);
    l.w.step(3); expect(l.w.uhell).toHaveLength(1); expect(l.w.uhell[0].tall!.s).toBeGreaterThan(2.5); expect(l.mix('b').mol('s:Na')).toBeLessThan(1e-9);
    expect(l.kjemi().some((k) => k.endsWith(':smell'))).toBe(false); // ikke «plopp» i tillegg
  });
  it('kalium tar fyr med en gang, med fiolett flamme', () => {
    const l = lagLab(); l.ta('glasskar', 'b', 0, 0, [{ sub: 'H2O', mL: 1000 }]); l.w.do({ a: 'tilsett', til: 'b', hva: { sub: 'K', g: 0.05 } }); l.w.step(1.2);
    const f = l.mix('b').rt.flamme!; expect(f.farge[2]).toBeGreaterThan(f.farge[1]);
  });
  it('den samme lille biten tar fyr på varmt vann, og eksploderer på vått filterpapir', () => {
    expect(utfall(slipp('beger', 'Na', 0.05, { T: 65 }))).toBe('flamme'); expect(utfall(slipp('beger', 'Na', 0.05, { T: 85 }))).not.toBe('rolig');
    const l = lagLab(); l.ta('urglass', 'b', 0, 0, [{ sub: 'H2O', mL: 2 }]); l.w.krev('b').state.papir = true; l.w.do({ a: 'tilsett', til: 'b', hva: { sub: 'Na', g: 0.06 } }); l.w.step(12); expect(utfall(l)).not.toBe('rolig'); expect(l.w.uhell).toHaveLength(1);
  });
  it('rubidium, cesium og natrium-kalium-legering eksploderer nesten med en gang', () => {
    for (const [sub, s] of [['Rb', 1], ['Cs', 0.3], ['NaK', 1]] as const) { const u = slipp('kar', sub, 0.5).w.uhell[0]; expect(u, sub).toBeDefined(); expect(u.tall!.s, sub).toBeLessThan(s); expect(forklarUhell(u).trygt).toContain('Skolen kan aldri ha'); }
  });
  it('i sprit og i parafinolje skjer det ikke noe uhell', () => {
    for (const sub of ['etanol', 'mineralolje']) { const l = lagLab(); l.ta('begerglass', 'b', 0, 0, [{ sub, mL: 100 }]); l.w.do({ a: 'tilsett', til: 'b', hva: { sub: 'Na', g: 0.5 } }); l.w.step(8); expect(l.w.uhell, sub).toHaveLength(0); }
  });
  it('tallene stemmer: 3 g natrium gir 24 kJ', () => {
    const u = slipp('beger', 'Na', 3).w.uhell[0]; expect(u.tall!.kJalt).toBeCloseTo((3 / 22.99) * 184.3, 0); expect(forklarUhell(u).hvorfor).toContain('3 g frigjør 24 kJ'); expect(u.kJ).toBeLessThanOrEqual(u.tall!.kJalt);
  });
});

describe('det som står rundt', () => {
  const pynt = (l: Lab) => { l.ta('begerglass', 'naer', 0.12, 0, [{ sub: 'H2O', mL: 100 }]); l.ta('erlenmeyerkolbe', 'midt', 0, 0.28, [{ sub: 'H2O', mL: 100 }]); l.ta('begerglass', 'langt', -0.8, 0, [{ sub: 'H2O', mL: 100 }]); l.ta('vekt', 'vekt', -0.3, 0.1); };
  it('det nærmeste glasset knuses, det neste velter, og det som står langt unna, blir stående', () => {
    const l = slipp('beger', 'Na', 5, { pynt }), u = l.w.uhell[0], o = (id: string) => l.w.krev(id);
    expect(u.knust.sort()).toEqual(['b', 'naer']); expect(u.veltet).toEqual(['midt']); expect(o('midt').state.veltet).toBe(true); expect(l.mix('midt').volume).toBe(0); expect(l.w.worldPose('midt').opp[1]).toBeCloseTo(0);
    expect(o('langt').state).not.toHaveProperty('veltet'); expect(l.mix('langt').volume).toBeCloseTo(100, 0);
    expect(l.w.sol.reduce((a, s) => a + s.mL, 0)).toBeGreaterThan(350); expect(l.mix('b').isEmpty).toBe(true);
  });
  it('verneskjoldet tar imot', () => {
    const l = slipp('beger', 'Na', 5, { pynt: (x) => { pynt(x); x.ta('verneskjold', 's', 0, 0.12); } }), u = l.w.uhell[0];
    expect(u.skjermetAv).toEqual(['s']); expect(u.veltet).toEqual([]); expect(l.mix('midt').volume).toBeCloseTo(100, 0); expect(forklarUhell(u).hva).toContain('Verneskjoldet');
  });
  it('et knust glass holder ikke på noe og kan ikke brukes, men skårene kan ryddes bort', () => {
    const l = slipp('beger', 'Na', 5, { pynt });
    expect(l.nekt({ a: 'tilsett', til: 'b', hva: { sub: 'H2O', mL: 10 } })).toMatch(/er knust/);
    l.gjor({ a: 'rydd-opp', id: 'b' }); expect(l.w.objekt('b')).toBeUndefined(); expect(l.w.objekt('naer')).toBeDefined();
    l.gjor({ a: 'rydd-opp' }); l.w.step(1); expect(l.w.objekt('naer')).toBeUndefined(); expect(l.w.sol).toHaveLength(0); expect(l.w.krev('midt').state.veltet).toBeUndefined(); expect(l.w.worldPose('midt').opp[1]).toBeCloseTo(1);
  });
  it('menyen tilbyr bare opprydding for det som er knust, og opprydding først for det som har veltet', () => {
    const l = slipp('beger', 'Na', 5, { pynt }); expect(mulige(l.w, 'b').map((x) => x.action)).toEqual([{ a: 'rydd-opp', id: 'b' }, { a: 'rydd-opp' }]); expect(mulige(l.w, 'midt')[0].action).toEqual({ a: 'rydd-opp', id: 'midt' }); expect(mulige(l.w, 'langt').some((x) => x.action.a === 'rydd-opp')).toBe(false);
  });
  it('en for stor bit gir én advarsel, ikke to', () => { const l = slipp('kar', 'Na', 0.4); expect(l.meldinger().filter((x) => x.includes('for stor'))).toHaveLength(1); expect(l.kjemi()).not.toContain('metall-vann-Na:fare'); expect(slipp('kar', 'Na', 0.05).kjemi()).toContain('metall-vann-Na:fare'); });
  it('angre henter tilbake alt som var før smellet', () => {
    const l = lagLab(); l.ta('begerglass', 'b', 0, 0, [{ sub: 'H2O', mL: 200 }]); pynt(l); const stilling = (w: World) => [...w.objects.values()].map((o) => [o.id, w.worldPose(o.id).pos.map((x) => +x.toFixed(4)), o.mix?.volume.toFixed(2), o.state.knust, o.state.veltet]);
    const for_ = stilling(l.w), json = l.w.serialize(); l.w.do({ a: 'tilsett', til: 'b', hva: { sub: 'K', g: 3 } }); l.w.step(6); expect(l.w.krev('b').state.knust).toBe(true);
    l.w.restore(json); expect(stilling(l.w)).toEqual(for_); expect(l.w.uhell).toHaveLength(0); expect(l.w.sol).toHaveLength(0);
  });
  it('en bit som brenner når benken lagres, eksploderer likevel når den hentes fram', () => {
    const l = lagLab(); l.ta('begerglass', 'b', 0, 0, [{ sub: 'H2O', mL: 200 }]); l.w.do({ a: 'tilsett', til: 'b', hva: { sub: 'Na', g: 2 } }); l.w.step(2.6); expect(l.w.uhell).toHaveLength(0); const json = l.w.serialize();
    l.w.restore(json); l.w.step(6); expect(farer(l)).toEqual(['alkalimetall']);
  });
  it('likt to ganger på rad', () => {
    const en = () => { const l = slipp('beger', 'Na', 4, { pynt }); return JSON.stringify([l.w.uhell, l.w.sol, [...l.w.objects.values()].map((o) => [o.id, o.pos, o.state])]); };
    expect(en()).toBe(en());
  });
});

describe('gass og trykk', () => {
  const tenn = (type: string, H2: number, O2: number) => { const l = lagLab(); l.ta(type, 'b', 0, 0, [{ sub: 'H2', mL: H2 }, ...(O2 ? [{ sub: 'O2', mL: O2 }] : [])]); l.ta('treflis', 'f', 0.4); l.gjor({ a: 'tenn', id: 'f' }); l.w.kjor(l.w.do({ a: 'test', verktoy: 'f', i: 'b', hvor: 'munning' })); return l; };
  it('knallgass: et pop i reagensrøret, men en kolbe går i stykker', () => {
    expect(tenn('reagensror', 14, 7).w.uhell).toHaveLength(0);
    const l = tenn('erlenmeyerkolbe', 200, 100), u = l.w.uhell[0]; expect(u.arsak).toBe('knallgass'); expect(l.w.krev('b').state.knust).toBe(true); expect(u.kJ).toBeCloseTo((0.2 / 24.05) * 241.8, 0);
  });
  it('natron og eddik med propp i: proppen skytes ut, og glasset holder', () => {
    const l = lagLab(); l.ta('erlenmeyerkolbe', 'b', 0, 0, [{ sub: 'eddik', mL: 50 }]); l.ta('gummipropp', 'p', 0.4); l.gjor({ a: 'tilsett', til: 'b', hva: { sub: 'NaHCO3', g: 5 } }); expect(l.w.uhell).toHaveLength(0);
    l.gjor({ a: 'plasser', id: 'p', i: 'b' }); l.w.step(20); expect(farer(l)).toEqual(['propp']); expect(l.w.uhell[0].slag).toBe('propp'); expect(l.w.uhell[0].veltet).toEqual(['p']); expect(l.w.krev('b').state.knust).toBeUndefined();
  });
  it('tørris i ei flaske med korken på sprenger glasset, og uten kork går det bra', () => {
    const kjor = (kork: boolean) => { const l = lagLab(); l.ta('reagensflaske', 'b', 0, 0, [{ sub: 'H2O', mL: 50 }]); l.gjor({ a: 'tilsett', til: 'b', hva: { sub: 'CO2_fast', g: 10 } }); l.gjor({ a: 'sett', id: 'b', felt: 'kork', verdi: kork }); l.w.step(60); return l; };
    const l = kjor(true); expect(farer(l)).toEqual(['trykk']); expect(l.w.krev('b').state.knust).toBe(true); expect(kjor(false).w.uhell).toHaveLength(0);
  });
});

describe('noe helles i', () => {
  it('vann i konsentrert svovelsyre spruter, men syre i vann gjør det ikke', () => {
    const l = lagLab(); l.ta('begerglass', 'b', 0, 0, [{ sub: 'H2SO4', M: 18, mL: 50 }]); vann(l, 20); expect(farer(l)).toEqual(['vann-i-syre']); expect(l.w.uhell[0].vaeske_mL).toBeGreaterThan(2); expect(l.w.sol.length).toBeGreaterThan(0);
    const r = lagLab(); r.ta('begerglass', 'b', 0, 0, [{ sub: 'H2O', mL: 100 }]); r.spill({ a: 'tilsett', til: 'b', hva: { sub: 'H2SO4', M: 18, mL: 20 } }); expect(r.w.uhell).toHaveLength(0);
    const d = lagLab(); d.ta('begerglass', 'b', 0, 0, [{ sub: 'H2SO4', M: 18, mL: 50 }]); d.spill({ a: 'tilsett', til: 'b', hva: { sub: 'H2O', drops: 3 } }); expect(d.w.uhell).toHaveLength(0);
  });
  it('vann i smeltet lut', () => { const l = varmt('digel', [{ sub: 'NaOH', g: 10 }], 420); l.w.step(0.5); expect(l.mix('b').state.solids.some((x) => x.smeltet)).toBe(true); vann(l, 5); expect(farer(l)).toEqual(['vann-i-lut']); });
  it('vann på brennende olje gir en stikkflamme, og et lokk slukker den', () => {
    const brann = () => { const l = varmt('inndampingsskal', [{ sub: 'rapsolje', mL: 20 }], 360); l.w.kjor(l.w.do({ a: 'tenn', id: 'b' })); l.w.step(1); expect(l.mix('b').rt.flamme).not.toBeNull(); return l; };
    const l = brann(); vann(l, 10); expect(farer(l)).toEqual(['vann-paa-olje']); expect(l.w.uhell[0].slag).toBe('stikkflamme'); expect(l.w.uhell[0].styrke).toBeGreaterThan(0.6);
    const s = brann(); s.spill({ a: 'slukk', id: 'b' }); s.w.step(4); expect(s.mix('b').rt.flamme).toBeNull(); expect(s.w.uhell).toHaveLength(0);
  });
  it('olje i romtemperatur tar ikke fyr av en fyrstikk', () => { const l = lagLab(); l.ta('inndampingsskal', 'b', 0, 0, [{ sub: 'rapsolje', mL: 20 }]); l.w.kjor(l.w.do({ a: 'tenn', id: 'b' })); expect(l.mix('b').rt.flamme).toBeNull(); });
  it('vann i varm olje spruter, i lunken olje ikke', () => { const l = varmt('begerglass', [{ sub: 'rapsolje', mL: 50 }], 180); vann(l, 10); expect(farer(l)).toEqual(['vann-i-olje']); const k = varmt('begerglass', [{ sub: 'rapsolje', mL: 50 }], 90); vann(k, 10); expect(k.w.uhell).toHaveLength(0); });
  it('vann på brennende magnesium', () => { const l = lagLab(); l.ta('digel', 'b', 0, 0, [{ sub: 'Mg', g: 2, form: 'band' }]); l.w.kjor(l.w.do({ a: 'tenn', id: 'b' })); vann(l, 10); expect(farer(l)).toEqual(['vann-paa-metall']); });
  it('sprit på en flamme slår tilbake i glasset man heller fra. Er det slukket, går det bra', () => {
    const kjor = (brenner: boolean) => { const l = lagLab(); l.ta('inndampingsskal', 'b', 0, 0, [{ sub: 'etanol', mL: 10 }]); l.ta('begerglass', 'fl', 0.4, 0, [{ sub: 'etanol', mL: 50 }]); if (brenner) { l.w.kjor(l.w.do({ a: 'tenn', id: 'b' })); l.w.step(1); } l.w.kjor(l.w.do({ a: 'hell', fra: 'fl', til: 'b', mL: 15 })); l.w.step(0.5); return l; };
    const l = kjor(true); expect(farer(l)).toEqual(['flamme-i-flaska']); expect(l.w.uhell[0].kilde).toBe('fl'); expect(l.mix('fl').rt.flamme).not.toBeNull(); expect(l.mix('fl').volume).toBeGreaterThan(40); expect(kjor(false).w.uhell).toHaveLength(0);
  });
  it('kaldt vann i glovarmt glass sprekker det, men kokende vann i et kaldt gjør ikke det', () => {
    const l = varmt('begerglass', [{ sub: 'NaCl', g: 20 }], 280); vann(l, 50); expect(farer(l)).toEqual(['varmt-glass']); expect(l.w.krev('b').state.sprukket).toBe(true); l.w.step(12); expect(l.mix('b').volume).toBeLessThan(1);
    const k = lagLab(); k.ta('begerglass', 'b', 0); vann(k, 100, 100); expect(k.w.uhell).toHaveLength(0);
  });
  it('mel over en flamme blir en stikkflamme, og natron slukker ikke eller brenner ikke', () => {
    const over = (sub: string) => { const l = lagLab(); l.ta('urglass', 'b', 0, 0, [{ sub, g: 2, form: 'pulver' }]); l.ta('bunsenbrenner', 'br', 0.3); l.gjor({ a: 'tenn', id: 'br' }); l.w.kjor(l.w.do({ a: 'hell', fra: 'b', til: 'br' })); return l; };
    const l = over('hvetemel'); expect(farer(l)).toEqual(['melstov']); expect(l.w.uhell[0].slag).toBe('stikkflamme'); expect(over('NaHCO3').w.uhell).toHaveLength(0);
  });
});

describe('det som bygger seg opp', () => {
  const termitt = (vaatt: boolean) => { const l = lagLab(); l.ta('digel', 'b', 0, 0, [{ sub: 'Fe2O3', g: 6, form: 'pulver' }, { sub: 'Al', g: 2, form: 'pulver' }, { sub: 'Mg', g: 0.2, form: 'band' }]); if (vaatt) l.w.sol.push({ pos: [0, 0, 0], mL: 10, farge: [1, 1, 1] }); l.w.kjor(l.w.do({ a: 'tenn', id: 'b' })); l.w.step(4); return l; };
  it('termitt eksploderer på vått underlag, men ikke på tørt', () => { expect(farer(termitt(true))).toEqual(['termitt-vann']); expect(termitt(false).w.uhell).toHaveLength(0); });
  const kok = (mL: number, stein = false) => { const l = lagLab(); l.ta('reagensror', 'b', 0, 0, [{ sub: 'H2O', mL, T: 97 }, ...(stein ? [{ sub: 'SiO2', g: 0.5, form: 'biter' as const }] : [])]); l.ta('bunsenbrenner', 'br', 0.3); l.gjor({ a: 'sett', id: 'br', felt: 'gass', verdi: 0.8 }); l.gjor({ a: 'tenn', id: 'br' }); l.w.do({ a: 'test', verktoy: 'b', i: 'br', hvor: 'flamme', s: 25 }); l.w.step(26); return l; };
  it('et for fullt rør støtkoker. En kokestein eller et rør som er en firedel fullt, hindrer det', () => { const l = kok(12); expect(farer(l)).toEqual(['stotkoking']); expect(l.mix('b').volume).toBeLessThan(6); expect(kok(12, true).w.uhell).toHaveLength(0); expect(kok(4).w.uhell).toHaveLength(0); });
  it('sprit som tennes i en kolbe, blåser opp gjennom halsen. I en skål brenner den rolig', () => {
    const tenn = (type: string) => { const l = lagLab(); l.ta(type, 'b', 0, 0, [{ sub: 'etanol', mL: 10 }]); l.w.kjor(l.w.do({ a: 'tenn', id: 'b' })); l.w.step(1); return l; }; expect(farer(tenn('erlenmeyerkolbe'))).toEqual(['dampsmell']); expect(tenn('inndampingsskal').w.uhell).toHaveLength(0);
  });
});

describe('forklaringene', () => {
  const u = (mer: Partial<Uhell>): Uhell => ({ id: 1, slag: 'eksplosjon', t: 0, kilde: 'b', styrke: 0.7, kJ: 12, sted: [0, 0, 0], knust: ['b'], veltet: ['a'], stoff: 'natrium', glass: 'begerglasset', vaeske_mL: 120, tall: { g: 1.5, mm: 11, s: 3.2, C: 20, kJalt: 12, trang: 1, bar: 3, mL: 20, Cinn: 20, pst: 50 }, ...mer });
  it('hver årsak og hvert slag har alle svarene, i korte setninger og uten hull', () => {
    for (const x of [...KJENTE_AARSAKER.map((arsak) => u({ arsak })), ...(['eksplosjon', 'utbrudd', 'stikkflamme', 'sprut', 'sprekk', 'propp'] as const).map((slag) => u({ slag }))]) {
      const f = forklarUhell(x); for (const [k, t] of Object.entries(f)) {
        expect(t.length, `${f.id}.${k}`).toBeGreaterThan(3); expect(t, `${f.id}.${k}`).not.toMatch(/undefined|NaN|Infinity|\d\.\d|  /);
        if (k !== 'id' && k !== 'overskrift') { const s = t.split(/(?<=[.!?])\s+(?=[A-ZÆØÅ\d])/); expect(s.length, `${f.id}.${k}: ${t}`).toBeLessThanOrEqual(5); for (const z of s) expect(z.split(' ').length, `${f.id}.${k}: ${z}`).toBeLessThanOrEqual(30); }
      }
    }
  });
  it('en ukjent årsak gir en allmenn forklaring', () => { expect(forklarUhell(u({ arsak: 'noe-nytt', slag: 'sprut' })).id).toBe('sprut'); });
  it('styrken følger skalaen: 0,6 kJ sprekker et begerglass, 4 kJ splintrer det og 16 kJ rydder benken', () => { expect(styrkeAv(0.6)).toBeCloseTo(0.3, 1); expect(styrkeAv(4)).toBeCloseTo(0.6, 1); expect(styrkeAv(16)).toBeCloseTo(1, 1); expect(styrkeAv(0)).toBe(0); });
});
